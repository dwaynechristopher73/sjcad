import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '../src/index.js';
import {
  buildSheetMetalPart,
  computeBendParameters,
  computeHemParameters,
  computeSheetMetalFlatPattern,
  computeTwoFlangeFlatLength,
  SHEET_METAL_MATERIAL_PRESETS,
  SheetMetalError,
  type SheetMetalPartSpec,
} from '../src/sheet-metal/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M5.3 Parametric Sheet Metal Engine (U-07, MG-1)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('U-07: sheet-metal flat pattern length vs closed-form BA/BD across 12 bend configs, hems, and MG-1 hopper [value=1e-12]', () => {
    // 12 bend configurations spanning angles 30/45/60/90/120/135 deg, K in {0.33, 0.40, 0.44, 0.50},
    // t in {0.8, 1.5, 2.0, 3.0 mm}, Ri in {0.5t, 1t, 2t}, plus direct BA & BD overrides.
    const configs: readonly {
      readonly label: string;
      readonly t: number;
      readonly ri: number;
      readonly angleDeg: number;
      readonly mode: 'k_factor' | 'bend_allowance' | 'bend_deduction';
      readonly k?: number;
      readonly ba?: number;
      readonly bd?: number;
      readonly l1: number;
      readonly l2: number;
      readonly direction: 'up' | 'down';
    }[] = [
      { label: '30deg-thin-0.8', t: 0.8, ri: 0.4, angleDeg: 30, mode: 'k_factor', k: 0.33, l1: 50, l2: 25, direction: 'up' },
      { label: '45deg-1.5', t: 1.5, ri: 1.5, angleDeg: 45, mode: 'k_factor', k: 0.40, l1: 60, l2: 30, direction: 'up' },
      { label: '60deg-2.0', t: 2.0, ri: 2.0, angleDeg: 60, mode: 'k_factor', k: 0.44, l1: 80, l2: 35, direction: 'down' },
      { label: '90deg-sharp-0.5T', t: 2.0, ri: 1.0, angleDeg: 90, mode: 'k_factor', k: 0.33, l1: 60, l2: 40, direction: 'up' },
      { label: '90deg-1T-mild', t: 1.5, ri: 1.5, angleDeg: 90, mode: 'k_factor', k: 0.40, l1: 75, l2: 30, direction: 'up' },
      { label: '90deg-2T-6061', t: 2.0, ri: 4.0, angleDeg: 90, mode: 'k_factor', k: 0.44, l1: 90, l2: 45, direction: 'down' },
      { label: '90deg-3mm-thick', t: 3.0, ri: 6.0, angleDeg: 90, mode: 'k_factor', k: 0.50, l1: 100, l2: 50, direction: 'up' },
      { label: '120deg-obtuse', t: 1.5, ri: 1.5, angleDeg: 120, mode: 'k_factor', k: 0.40, l1: 70, l2: 35, direction: 'up' },
      { label: '135deg-acute-included', t: 2.0, ri: 2.0, angleDeg: 135, mode: 'k_factor', k: 0.44, l1: 85, l2: 40, direction: 'down' },
      { label: '90deg-explicit-BA', t: 2.0, ri: 2.0, angleDeg: 90, mode: 'bend_allowance', ba: 4.45, l1: 60, l2: 30, direction: 'up' },
      { label: '90deg-explicit-BD', t: 1.5, ri: 1.5, angleDeg: 90, mode: 'bend_deduction', bd: 2.65, l1: 60, l2: 30, direction: 'up' },
      { label: '60deg-explicit-BD', t: 3.0, ri: 3.0, angleDeg: 60, mode: 'bend_deduction', bd: 2.15, l1: 90, l2: 45, direction: 'up' },
    ];

    let maxErrMm = 0;

    for (const cfg of configs) {
      const theta = (cfg.angleDeg * Math.PI) / 180;
      const bend = computeBendParameters({
        thicknessMm: cfg.t,
        insideRadiusMm: cfg.ri,
        bendAngleRad: theta,
        mode: cfg.mode,
        kFactor: cfg.k,
        bendAllowanceMm: cfg.ba,
        bendDeductionMm: cfg.bd,
      });

      const exactOssb = Math.tan(0.5 * theta) * (cfg.ri + cfg.t);
      const exactBa =
        cfg.mode === 'k_factor'
          ? theta * (cfg.ri + cfg.k! * cfg.t)
          : cfg.mode === 'bend_allowance'
            ? cfg.ba!
            : 2 * exactOssb - cfg.bd!;
      const exactBd = 2 * exactOssb - exactBa;
      const exactFlat = cfg.l1 + cfg.l2 - exactBd;

      const closedFormFlat = computeTwoFlangeFlatLength(cfg.l1, cfg.l2, bend);
      maxErrMm = Math.max(maxErrMm, Math.abs(closedFormFlat - exactFlat));

      const spec: SheetMetalPartSpec = {
        id: `sm-${cfg.label}`,
        name: cfg.label,
        precisionProfile: 'machining',
        bendRule: {
          thicknessMm: cfg.t,
          defaultInsideRadiusMm: cfg.ri,
          mode: cfg.mode,
          kFactor: cfg.k,
          bendAllowanceMm: cfg.ba,
          bendDeductionMm: cfg.bd,
          reliefKind: 'rectangular',
        },
        basePolygon: [
          [0, 0],
          [40, 0],
          [40, cfg.l1],
          [0, cfg.l1],
        ],
        edgeFlanges: [
          {
            id: 'flange-1',
            parentFlangeId: 'base',
            parentEdgeIndex: 0,
            lengthMm: cfg.l2,
            bendAngleRad: theta,
            direction: cfg.direction,
            positionMode: 'material_inside',
          },
        ],
      };

      const built = buildSheetMetalPart(kernel, spec);
      try {
        expect(kernel.isValidShape(built.bentSolidId), cfg.label).toBe(true);
        expect(kernel.getVolume(built.bentSolidId)).toBeGreaterThan(0);
        const flatErr = Math.abs(built.flatPattern.totalFlatWidthYMm - exactFlat);
        maxErrMm = Math.max(maxErrMm, flatErr);
        expect(flatErr, cfg.label).toBeLessThanOrEqual(1e-12);
        expect(built.flatPattern.bendLines.length).toBe(1);
      } finally {
        kernel.releaseShape(built.bentSolidId);
      }
    }

    // Verify open, closed, teardrop, and rolled hems against closed-form BA + return leg
    const hemStyles = [
      { style: 'open' as const, gapMm: 2.0, expectedBa: Math.PI * (1.0 + 0.4 * 1.5) },
      { style: 'closed' as const, gapMm: 0, expectedBa: Math.PI * (0.33 * 1.5) },
      {
        style: 'teardrop' as const,
        insideRadiusMm: 1.5,
        rollAngleRad: (195 * Math.PI) / 180,
        expectedBa: ((195 * Math.PI) / 180) * (1.5 + 0.4 * 1.5),
      },
      {
        style: 'rolled' as const,
        insideRadiusMm: 2.0,
        rollAngleRad: 1.25 * Math.PI,
        expectedBa: 1.25 * Math.PI * (2.0 + 0.4 * 1.5),
      },
    ];

    for (const hs of hemStyles) {
      const hemSpec: SheetMetalPartSpec = {
        id: `hem-${hs.style}`,
        name: `Hem ${hs.style}`,
        precisionProfile: 'machining',
        bendRule: {
          thicknessMm: 1.5,
          defaultInsideRadiusMm: 1.5,
          mode: 'k_factor',
          kFactor: 0.4,
          reliefKind: 'none',
        },
        basePolygon: [
          [0, 0],
          [50, 0],
          [50, 40],
          [0, 40],
        ],
        edgeFlanges: [],
        hems: [
          {
            id: `h-${hs.style}`,
            parentFlangeId: 'base',
            parentEdgeIndex: 0,
            style: hs.style,
            direction: 'up',
            legLengthMm: 10,
            gapMm: hs.gapMm,
            insideRadiusMm: hs.insideRadiusMm,
            rollAngleRad: hs.rollAngleRad,
          },
        ],
      };
      const built = buildSheetMetalPart(kernel, hemSpec);
      try {
        expect(kernel.isValidShape(built.bentSolidId), hs.style).toBe(true);
        const exactY = 40 + hs.expectedBa + 10;
        const err = Math.abs(built.flatPattern.totalFlatWidthYMm - exactY);
        maxErrMm = Math.max(maxErrMm, err);
        expect(err, hs.style).toBeLessThanOrEqual(1e-12);
      } finally {
        kernel.releaseShape(built.bentSolidId);
      }
    }

    // Verify MG-1 Golden Project: 4-wall trapezoid sheet-metal hopper + top bolt flange + 8 bolt holes + corner reliefs
    const hopperBendAngle = (65 * Math.PI) / 180; // walls flare outward 25 deg from vertical
    const topFlangeAngle = (25 * Math.PI) / 180; // bends back to horizontal mounting flange
    const wallMiterRad = (15 * Math.PI) / 180; // trapezoidal flare along wall sides
    const hopperSpec: SheetMetalPartSpec = {
      id: 'mg-1-hopper',
      name: 'MG-1 Sheet-Metal Hopper',
      precisionProfile: 'machining',
      bendRule: {
        thicknessMm: 2.0,
        defaultInsideRadiusMm: 2.0,
        mode: 'k_factor',
        materialPresetId: 'mild_steel_crs',
        kFactor: 0.4,
        reliefKind: 'obround',
      },
      basePolygon: [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
      edgeFlanges: [
        {
          id: 'wall-south',
          parentFlangeId: 'base',
          parentEdgeIndex: 0,
          lengthMm: 70,
          bendAngleRad: hopperBendAngle,
          direction: 'up',
          positionMode: 'material_inside',
          startMiterAngleRad: wallMiterRad,
          endMiterAngleRad: wallMiterRad,
        },
        {
          id: 'wall-east',
          parentFlangeId: 'base',
          parentEdgeIndex: 1,
          lengthMm: 70,
          bendAngleRad: hopperBendAngle,
          direction: 'up',
          positionMode: 'material_inside',
          startMiterAngleRad: wallMiterRad,
          endMiterAngleRad: wallMiterRad,
        },
        {
          id: 'wall-north',
          parentFlangeId: 'base',
          parentEdgeIndex: 2,
          lengthMm: 70,
          bendAngleRad: hopperBendAngle,
          direction: 'up',
          positionMode: 'material_inside',
          startMiterAngleRad: wallMiterRad,
          endMiterAngleRad: wallMiterRad,
        },
        {
          id: 'wall-west',
          parentFlangeId: 'base',
          parentEdgeIndex: 3,
          lengthMm: 70,
          bendAngleRad: hopperBendAngle,
          direction: 'up',
          positionMode: 'material_inside',
          startMiterAngleRad: wallMiterRad,
          endMiterAngleRad: wallMiterRad,
        },
        // Top horizontal bolt mounting flanges on all 4 walls (edgeIndex 2 = outer tip of each trapezoid wall)
        {
          id: 'lip-south',
          parentFlangeId: 'wall-south',
          parentEdgeIndex: 2,
          lengthMm: 25,
          bendAngleRad: topFlangeAngle,
          direction: 'down',
          positionMode: 'material_inside',
        },
        {
          id: 'lip-east',
          parentFlangeId: 'wall-east',
          parentEdgeIndex: 2,
          lengthMm: 25,
          bendAngleRad: topFlangeAngle,
          direction: 'down',
          positionMode: 'material_inside',
        },
        {
          id: 'lip-north',
          parentFlangeId: 'wall-north',
          parentEdgeIndex: 2,
          lengthMm: 25,
          bendAngleRad: topFlangeAngle,
          direction: 'down',
          positionMode: 'material_inside',
        },
        {
          id: 'lip-west',
          parentFlangeId: 'wall-west',
          parentEdgeIndex: 2,
          lengthMm: 25,
          bendAngleRad: topFlangeAngle,
          direction: 'down',
          positionMode: 'material_inside',
        },
      ],
      cutouts: [
        // Center discharge chute opening in base
        { id: 'chute-opening', targetFlangeId: 'base', shape: { kind: 'rect', center: [50, 50], widthMm: 50, heightMm: 50, cornerRadiusMm: 5 } },
        // 8 bolt mounting holes (2 per top bolt flange)
        { id: 'bolt-s1', targetFlangeId: 'lip-south', shape: { kind: 'circle', center: [35, 13], radiusMm: 3.3 } },
        { id: 'bolt-s2', targetFlangeId: 'lip-south', shape: { kind: 'circle', center: [95, 13], radiusMm: 3.3 } },
        { id: 'bolt-e1', targetFlangeId: 'lip-east', shape: { kind: 'circle', center: [35, 13], radiusMm: 3.3 } },
        { id: 'bolt-e2', targetFlangeId: 'lip-east', shape: { kind: 'circle', center: [95, 13], radiusMm: 3.3 } },
        { id: 'bolt-n1', targetFlangeId: 'lip-north', shape: { kind: 'circle', center: [35, 13], radiusMm: 3.3 } },
        { id: 'bolt-n2', targetFlangeId: 'lip-north', shape: { kind: 'circle', center: [95, 13], radiusMm: 3.3 } },
        { id: 'bolt-w1', targetFlangeId: 'lip-west', shape: { kind: 'circle', center: [35, 13], radiusMm: 3.3 } },
        { id: 'bolt-w2', targetFlangeId: 'lip-west', shape: { kind: 'circle', center: [95, 13], radiusMm: 3.3 } },
      ],
      cornerRelief: { kind: 'circular', sizeMm: 4.0 },
    };

    const hopper = buildSheetMetalPart(kernel, hopperSpec);
    try {
      expect(kernel.isValidShape(hopper.bentSolidId)).toBe(true);
      expect(kernel.getVolume(hopper.bentSolidId)).toBeGreaterThan(10000);
      expect(hopper.flatPattern.bendLines.length).toBe(8);
      expect(hopper.flatPattern.holeContours.length).toBe(9); // 1 chute + 8 bolts
      expect(hopper.flatPattern.flatAreaMm2).toBeGreaterThan(20000);

      // Analytical flat-span across opposite hopper walls + lips:
      const wallBend = computeBendParameters({
        thicknessMm: 2.0,
        insideRadiusMm: 2.0,
        bendAngleRad: hopperBendAngle,
        mode: 'k_factor',
        kFactor: 0.4,
      });
      const lipBend = computeBendParameters({
        thicknessMm: 2.0,
        insideRadiusMm: 2.0,
        bendAngleRad: topFlangeAngle,
        mode: 'k_factor',
        kFactor: 0.4,
      });
      // Along Y (south wall + south lip + base + north wall + north lip):
      // Base trimmed span = 100 - 2*wallBend.ossbMm
      // Each side adds: wallBend.ba + (70 - wallBend.ossbMm - lipBend.ossbMm) + lipBend.ba + (25 - lipBend.ossbMm)
      // Total = 100 + 2*70 + 2*25 - 2*wallBend.bd - 2*lipBend.bd
      const expectedHopperSpan =
        100 + 2 * 70 + 2 * 25 - 2 * wallBend.bendDeductionMm - 2 * lipBend.bendDeductionMm;
      const hopperErrX = Math.abs(hopper.flatPattern.totalFlatLengthXMm - expectedHopperSpan);
      const hopperErrY = Math.abs(hopper.flatPattern.totalFlatWidthYMm - expectedHopperSpan);
      maxErrMm = Math.max(maxErrMm, hopperErrX, hopperErrY);
      expect(hopperErrX).toBeLessThanOrEqual(1e-12);
      expect(hopperErrY).toBeLessThanOrEqual(1e-12);
    } finally {
      kernel.releaseShape(hopper.bentSolidId);
    }

    expect(maxErrMm).toBeLessThanOrEqual(1e-12);
    expect(maxErrMm).toBeLessThanOrEqual(1e-6);
    assertZeroLeaks(kernel);
  }, 30_000);

  it('supports flange position modes (material_inside, material_outside, bend_outside) and emits DFM warnings for 6061-T6 tight radius & short legs', () => {
    // Verify material presets carry explicit reference-default provenance
    for (const preset of Object.values(SHEET_METAL_MATERIAL_PRESETS)) {
      expect(preset.source).toBe('reference-default');
    }

    const baseRect = [
      [0, 0],
      [60, 0],
      [60, 50],
      [0, 50],
    ] as const;

    const bend90 = computeBendParameters({
      thicknessMm: 2.0,
      insideRadiusMm: 2.0,
      bendAngleRad: Math.PI / 2,
      mode: 'k_factor',
      kFactor: 0.45,
    });

    const modes = ['material_inside', 'material_outside', 'bend_outside'] as const;
    const flatLengths = modes.map((mode) => {
      const fp = computeSheetMetalFlatPattern({
        id: `mode-${mode}`,
        name: mode,
        precisionProfile: 'machining',
        bendRule: {
          thicknessMm: 2.0,
          defaultInsideRadiusMm: 2.0,
          mode: 'k_factor',
          materialPresetId: 'aluminum_6061_t6',
          kFactor: 0.45,
          reliefKind: 'rectangular',
        },
        basePolygon: baseRect,
        edgeFlanges: [
          {
            id: 'f1',
            parentFlangeId: 'base',
            parentEdgeIndex: 0,
            lengthMm: 30,
            bendAngleRad: Math.PI / 2,
            direction: 'up',
            positionMode: mode,
          },
        ],
      });
      return fp;
    });

    // material_inside: 50 + 30 - BD
    expect(flatLengths[0]!.totalFlatWidthYMm).toBeCloseTo(50 + 30 - bend90.bendDeductionMm, 12);
    // material_outside: (50 + t) + 30 - BD
    expect(flatLengths[1]!.totalFlatWidthYMm).toBeCloseTo(50 + 2.0 + 30 - bend90.bendDeductionMm, 12);
    // bend_outside: (50 + Ri + t) + 30 - BD
    expect(flatLengths[2]!.totalFlatWidthYMm).toBeCloseTo(50 + 4.0 + 30 - bend90.bendDeductionMm, 12);

    // 6061-T6 with Ri = 2.0 mm < 2.0 * T = 4.0 mm MUST emit TIGHT_INSIDE_RADIUS warning!
    const warnings = flatLengths[0]!.dfmWarnings;
    expect(warnings.some((w) => w.code === 'TIGHT_INSIDE_RADIUS' && w.severity === 'warning')).toBe(
      true,
    );
    expect(warnings.some((w) => w.code === 'REFERENCE_K_FACTOR_UNMEASURED')).toBe(true);

    // Short flange leg (< 4T + Ri) and hole near bend (< 2T + Ri) trigger DFM warnings
    const dfmFp = computeSheetMetalFlatPattern({
      id: 'dfm-check',
      name: 'DFM Check',
      precisionProfile: 'machining',
      bendRule: {
        thicknessMm: 2.0,
        defaultInsideRadiusMm: 2.0,
        mode: 'k_factor',
        materialPresetId: 'mild_steel_crs',
        kFactor: 0.4,
        reliefKind: 'none',
      },
      basePolygon: baseRect,
      edgeFlanges: [
        {
          id: 'short-flange',
          parentFlangeId: 'base',
          parentEdgeIndex: 0,
          lengthMm: 8.0, // < 4*2 + 2 = 10 mm
          bendAngleRad: Math.PI / 2,
          direction: 'up',
        },
        {
          id: 'adj-flange',
          parentFlangeId: 'base',
          parentEdgeIndex: 1,
          lengthMm: 20.0,
          bendAngleRad: Math.PI / 2,
          direction: 'up',
        },
      ],
      cutouts: [
        {
          id: 'near-hole',
          targetFlangeId: 'adj-flange',
          shape: { kind: 'circle', center: [20, 3.0], radiusMm: 2.0 }, // 1.0 mm from bend < 2*2 + 2 = 6 mm
        },
      ],
    });
    expect(dfmFp.dfmWarnings.some((w) => w.code === 'SHORT_FLANGE_LEG')).toBe(true);
    expect(dfmFp.dfmWarnings.some((w) => w.code === 'HOLE_NEAR_BEND')).toBe(true);
    expect(dfmFp.dfmWarnings.some((w) => w.code === 'MISSING_CORNER_RELIEF')).toBe(true);
  });

  it('rejects cyclic bend trees, impossible flange legs, invalid parent edges, and invalid parameters cleanly with 0 leaks', () => {
    const basePoly = [
      [0, 0],
      [50, 0],
      [50, 50],
      [0, 50],
    ] as const;
    const baseRule = {
      thicknessMm: 2.0,
      defaultInsideRadiusMm: 2.0,
      mode: 'k_factor' as const,
      kFactor: 0.4,
      reliefKind: 'none' as const,
    };

    // Cyclic bend tree: f1 -> f2 -> f1
    expect(() =>
      buildSheetMetalPart(kernel, {
        id: 'cyclic',
        name: 'Cyclic',
        precisionProfile: 'machining',
        bendRule: baseRule,
        basePolygon: basePoly,
        edgeFlanges: [
          {
            id: 'f1',
            parentFlangeId: 'f2',
            parentEdgeIndex: 2,
            lengthMm: 20,
            bendAngleRad: Math.PI / 2,
            direction: 'up',
          },
          {
            id: 'f2',
            parentFlangeId: 'f1',
            parentEdgeIndex: 2,
            lengthMm: 20,
            bendAngleRad: Math.PI / 2,
            direction: 'up',
          },
        ],
      }),
    ).toThrow(SheetMetalError);

    // Impossible flange leg: lengthMm (3.5) <= OSSB (4.0)
    expect(() =>
      computeSheetMetalFlatPattern({
        id: 'short',
        name: 'Short',
        precisionProfile: 'machining',
        bendRule: baseRule,
        basePolygon: basePoly,
        edgeFlanges: [
          {
            id: 'f1',
            parentFlangeId: 'base',
            parentEdgeIndex: 0,
            lengthMm: 3.5,
            bendAngleRad: Math.PI / 2,
            direction: 'up',
          },
        ],
      }),
    ).toThrow(/OSSB/);

    // Invalid parent edge index
    expect(() =>
      computeSheetMetalFlatPattern({
        id: 'bad-edge',
        name: 'Bad Edge',
        precisionProfile: 'machining',
        bendRule: baseRule,
        basePolygon: basePoly,
        edgeFlanges: [
          {
            id: 'f1',
            parentFlangeId: 'base',
            parentEdgeIndex: 9,
            lengthMm: 20,
            bendAngleRad: Math.PI / 2,
            direction: 'up',
          },
        ],
      }),
    ).toThrow(SheetMetalError);

    // Closed hem with non-zero gap rejected
    expect(() =>
      computeHemParameters(baseRule, {
        id: 'bad-hem',
        parentFlangeId: 'base',
        parentEdgeIndex: 0,
        style: 'closed',
        direction: 'up',
        legLengthMm: 10,
        gapMm: 1.0,
      }),
    ).toThrow(SheetMetalError);

    assertZeroLeaks(kernel);
  });
});
