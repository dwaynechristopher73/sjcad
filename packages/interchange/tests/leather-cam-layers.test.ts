import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Vec2 } from '@sjcad/kernel';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLICKER_PRESSES,
  exportClickerDie,
  tonnageFactorTonsPerInchToLbfPerMm,
} from '../src/2d/clicker-die.js';
import type { Contour2D, Export2DDocument } from '../src/2d/export-2d-ir.js';
import {
  ALL_LEATHER_CAM_LAYERS,
  LEATHER_CAM_LAYER_MAP,
  buildLeatherCamExport2DDocument,
  computeLaserStitchSlitMm,
  computeMeasuredKerfMm,
  evaluateLeatherCamSafety,
  exportLeatherCamDocument,
  type LeatherCamDocumentInput,
  type LeatherCamPlyDescriptor,
} from '../src/2d/leather-cam-layers.js';
import {
  DEFAULT_CLAMP_JIG_HALF_WIDTH_MM,
  DST_HEADER_BYTES,
  DST_MAX_STEP_UNITS,
  buildClampJigDxf,
  encodeTajimaDstRecord,
  exportTajimaDst,
  parseTajimaDst,
} from '../src/2d/tajima-dst-exporter.js';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const SRC_2D_DIR = path.resolve(TEST_DIR, '..', 'src', '2d');

function makeRectContour(id: string, x0: number, y0: number, w: number, h: number): Contour2D {
  const x1 = x0 + w;
  const y1 = y0 + h;
  return {
    id,
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [x0, y0], end: [x1, y0] },
      { kind: 'line', start: [x1, y0], end: [x1, y1] },
      { kind: 'line', start: [x1, y1], end: [x0, y1] },
      { kind: 'line', start: [x0, y1], end: [x0, y0] },
    ],
  };
}

function makeVegTanPly(id = 'face-veg'): LeatherCamPlyDescriptor {
  return {
    plyId: id,
    materialId: 'wickett-and-craig-veg-tan-bridle',
    label: 'W&C Veg-Tan Bridle',
    laserCutSafe: true,
    tannage: 'bridle',
  };
}

function makeSampleEightLayerInput(plies: readonly LeatherCamPlyDescriptor[]): LeatherCamDocumentInput {
  return {
    name: 'lg1-dress-belt-cam',
    precisionProfile: 'leather',
    plies,
    layers: [
      {
        layer: 'cut',
        contours: [
          makeRectContour('outer-1', 0, 0, 120, 35),
          // Intentional exact duplicate cut segment to verify 0 duplicate cut vectors
          {
            id: 'dup-edge',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [120, 0], end: [0, 0] }],
          },
        ],
      },
      {
        layer: 'overcut',
        contours: [makeRectContour('overcut-1', -3, -3, 126, 41)],
      },
      {
        layer: 'stitch',
        contours: [
          {
            id: 'slit-1',
            role: 'mark',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [10, 3.5], end: [12.0, 3.5] }],
          },
          {
            id: 'lace-hole-1',
            role: 'hole',
            closed: true,
            nestingDepth: 1,
            curves: [{ kind: 'circle', center: [20, 3.5], radius: 0.75 }],
          },
        ],
      },
      {
        layer: 'skive',
        contours: [
          {
            id: 'skive-ramp',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [0, 8], end: [120, 8] }],
          },
        ],
      },
      {
        layer: 'crease',
        contours: [
          {
            id: 'buckle-fold',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [50.8, 0], end: [50.8, 35] }],
          },
        ],
      },
      {
        layer: 'core-placement',
        contours: [makeRectContour('core-reg', 60, 6, 40, 23)],
      },
      {
        layer: 'dry-hinge',
        contours: [makeRectContour('hinge-mask', 46, 0, 9.6, 35)],
      },
      {
        layer: 'hardware-backer',
        contours: [
          {
            id: 'salpa-disc',
            role: 'outer',
            closed: true,
            nestingDepth: 0,
            curves: [{ kind: 'circle', center: [25, 17.5], radius: 6.0 }],
          },
        ],
      },
    ],
    annotations: [
      { text: 'SKIVE 2.4 -> 0.8 mm', position: [10, 10], heightMm: 2.5, operation: 'engrave' },
    ],
  };
}

describe('Zero-Circular-Dependency Boundary (@sjcad/interchange -> @sjcad/leather)', () => {
  it('never imports @sjcad/leather in leather-cam-layers.ts, tajima-dst-exporter.ts, or clicker-die.ts', () => {
    for (const file of ['leather-cam-layers.ts', 'tajima-dst-exporter.ts', 'clicker-die.ts']) {
      const src = readFileSync(path.join(SRC_2D_DIR, file), 'utf8');
      expect(src).not.toMatch(/from\s+['"]@sjcad\/leather/);
      expect(src).not.toMatch(/import\s*\(\s*['"]@sjcad\/leather/);
    }
  });
});

describe('H8-T5: 8-Layer Multi-Ply Leather CAM & Hard DFM-L04 Safety Interlock', () => {
  it('maps all 8 standardized leather CAM layers to 1:1 mm SVG and DXF ($INSUNITS=4) with 0 duplicate cut vectors and measured kerf', () => {
    expect(ALL_LEATHER_CAM_LAYERS).toHaveLength(8);
    for (const layerName of ALL_LEATHER_CAM_LAYERS) {
      expect(LEATHER_CAM_LAYER_MAP[layerName].dxfLayerName.length).toBeGreaterThan(0);
    }

    // Measured kerf K = (H - P) / 2
    const kerf = computeMeasuredKerfMm(20.32, 19.96);
    expect(kerf).toBeCloseTo(0.18, 12);
    expect(computeLaserStitchSlitMm(2.0, 0.18)).toBeCloseTo(1.82, 12);
    expect(computeLaserStitchSlitMm(0.15, 0.25)).toBe(0.1);
    expect(() => computeMeasuredKerfMm(0, 10)).toThrow(RangeError);
    expect(() => computeMeasuredKerfMm(10, 0)).toThrow(RangeError);
    expect(() => computeMeasuredKerfMm(9.8, 10.0)).toThrow(RangeError);
    expect(() => computeLaserStitchSlitMm(0, 0.1)).toThrow(RangeError);
    expect(() => computeLaserStitchSlitMm(2.0, -0.1)).toThrow(RangeError);

    const input = makeSampleEightLayerInput([makeVegTanPly()]);
    const built = buildLeatherCamExport2DDocument(input, {
      targetProcess: 'co2-laser',
      kerfWidthMm: kerf,
    });
    expect(built.deduplicatedCutVectorCount).toBe(1);
    expect(built.document.layers).toHaveLength(8);

    // Verify stitch slit contraction & round lace hole -kerf/2 inset
    const stitchLayer = built.document.layers.find((l) => l.name === 'STITCH');
    expect(stitchLayer).toBeDefined();
    const slitCurve = stitchLayer!.contours[0]!.curves[0]!;
    expect(slitCurve.kind).toBe('line');
    if (slitCurve.kind === 'line') {
      const slitLen = Math.hypot(slitCurve.end[0] - slitCurve.start[0], slitCurve.end[1] - slitCurve.start[1]);
      expect(slitLen).toBeCloseTo(1.82, 9);
    }
    const holeCurve = stitchLayer!.contours[1]!.curves[0]!;
    expect(holeCurve.kind).toBe('circle');
    if (holeCurve.kind === 'circle') {
      expect(holeCurve.radius).toBeCloseTo(0.75 - 0.09, 9);
    }

    // Export 1:1 mm SVG and re-parse width/height/viewBox (<= 1e-4 mm bounds error, 0 96/72 DPI drift)
    const svgRes = exportLeatherCamDocument(input, {
      targetProcess: 'co2-laser',
      format: 'svg',
      kerfCalibration: { measuredHoleMm: 20.32, measuredPlugMm: 19.96 },
    });
    expect(svgRes.ok).toBe(true);
    expect(svgRes.payload).not.toBeNull();
    expect(svgRes.mimeType).toBe('image/svg+xml');
    expect(svgRes.appliedKerfMm).toBeCloseTo(0.18, 12);
    expect(svgRes.deduplicatedCutVectorCount).toBe(1);
    expect(svgRes.advisories).toEqual([]);

    const widthMatch = /width="([0-9.]+)mm"/.exec(svgRes.payload!);
    const heightMatch = /height="([0-9.]+)mm"/.exec(svgRes.payload!);
    const vbMatch = /viewBox="([0-9.-]+) ([0-9.-]+) ([0-9.]+) ([0-9.]+)"/.exec(svgRes.payload!);
    expect(widthMatch).not.toBeNull();
    expect(heightMatch).not.toBeNull();
    expect(vbMatch).not.toBeNull();
    const svgW = Number(widthMatch![1]);
    const svgH = Number(heightMatch![1]);
    const vbW = Number(vbMatch![3]);
    const vbH = Number(vbMatch![4]);
    expect(Math.abs(svgW - vbW)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(svgH - vbH)).toBeLessThanOrEqual(1e-4);
    // Overcut rect is 126 x 41 mm (+ 0.18 mm outward cut kerf = 126.18 x 41.18 mm)
    expect(svgW).toBeGreaterThanOrEqual(126.0 - 1e-4);
    expect(svgH).toBeGreaterThanOrEqual(41.0 - 1e-4);

    // Export 1:1 mm DXF (AC1015) and verify $INSUNITS = 4 (mm) & all 8 layer names
    const dxfRes = exportLeatherCamDocument(input, {
      targetProcess: 'co2-laser',
      format: 'dxf',
      kerfWidthMm: 0.18,
    });
    expect(dxfRes.ok).toBe(true);
    expect(dxfRes.payload).not.toBeNull();
    expect(dxfRes.mimeType).toBe('application/dxf');
    expect(dxfRes.payload!).toContain('$INSUNITS\n70\n4\n');
    expect(dxfRes.payload!).toContain('OVERCUT');
    expect(dxfRes.payload!).toContain('CORE_PLACEMENT');
    expect(dxfRes.payload!).toContain('DRY_HINGE');
    expect(dxfRes.payload!).toContain('HARDWARE_BACKER');
  });

  it('HARD REFUSES (ok: false, payload: null, 0 bytes emitted) CO2 laser export for EVERY banned material (PVC, Kydex, FKM, ePTFE, Neoprene, G10, Poron, spring steel)', () => {
    const bannedMaterials: readonly { readonly id: string; readonly label: string }[] = [
      { id: 'pvc-vinyl-sheet', label: 'PVC Vinyl Sheet' },
      { id: 'kydex-thermoplastic', label: 'Kydex Acrylic-PVC' },
      { id: 'fkm-fluoroelastomer', label: 'FKM Fluoroelastomer' },
      { id: 'gore-tex-eptfe', label: 'Gore-Tex ePTFE' },
      { id: 'silicone-grip-neoprene', label: 'Neoprene Grip Liner' },
      { id: 'g10-fr4', label: 'G10 / FR4 Fiberglass' },
      { id: 'poron-xrd-foam', label: 'Poron XRD Urethane Foam' },
      { id: 'steel-301-spring', label: '301 Spring Steel Core' },
      { id: 'steel-1095-spring', label: '1095 Spring Steel Core' },
    ];

    for (const banned of bannedMaterials) {
      const plies: LeatherCamPlyDescriptor[] = [
        makeVegTanPly(),
        {
          plyId: `core-${banned.id}`,
          materialId: banned.id,
          label: banned.label,
          laserCutSafe: false,
        },
      ];

      const safety = evaluateLeatherCamSafety('co2-laser', plies);
      expect(safety.allowed).toBe(false);
      expect(safety.blockedPlyIds).toEqual([`core-${banned.id}`]);
      expect(safety.blockedMaterialIds).toEqual([banned.id]);
      expect(safety.reason).toContain('DFM-L04');

      // Both SVG and DXF CO2 laser exports MUST emit 0 bytes (payload: null)
      for (const format of ['svg', 'dxf'] as const) {
        const res = exportLeatherCamDocument(makeSampleEightLayerInput(plies), {
          targetProcess: 'co2-laser',
          format,
          kerfWidthMm: 0.18,
        });
        expect(res.ok).toBe(false);
        expect(res.payload).toBeNull();
        expect(res.mimeType).toBeNull();
        expect(res.export2D).toBeNull();
        expect(res.blockedPlyIds).toEqual([`core-${banned.id}`]);
        expect(res.blockedMaterialIds).toEqual([banned.id]);
      }

      // Routing the exact same banned stack to clicker-die or cnc-router is permitted!
      const cncRes = exportLeatherCamDocument(makeSampleEightLayerInput(plies), {
        targetProcess: 'cnc-router',
        format: 'dxf',
      });
      expect(cncRes.ok).toBe(true);
      expect(cncRes.payload).not.toBeNull();
      expect(cncRes.appliedKerfMm).toBe(0);
    }
  });

  it('attaches mandatory HEPA + activated-carbon extraction advisory for chrome-tan CO2 laser export', () => {
    const chromePly: LeatherCamPlyDescriptor = {
      plyId: 'face-box-calf',
      materialId: 'box-calf-chrome-fg',
      label: 'Box Calf Chrome-Tan',
      laserCutSafe: true,
      tannage: 'chrome-tan',
    };

    const res = exportLeatherCamDocument(makeSampleEightLayerInput([chromePly]), {
      targetProcess: 'co2-laser',
      format: 'svg',
      kerfWidthMm: 0.15,
    });
    expect(res.ok).toBe(true);
    expect(res.payload).not.toBeNull();
    expect(res.advisories).toHaveLength(1);
    expect(res.advisories[0]).toMatch(/HEPA/i);
    expect(res.advisories[0]).toMatch(/activated-carbon/i);
    expect(res.advisories[0]).toMatch(/chrome-tan/i);
  });

  it('exports 0-kerf closed R12/AC1015 clicker-die DXF and enforces exact <= 1e-9 tons clicker tonnage unit bridge parity', () => {
    // Exact unit bridge formula: (tonsPerInch * 2000) / 25.4
    expect(tonnageFactorTonsPerInchToLbfPerMm(1.0)).toBeCloseTo(2000 / 25.4, 12);
    expect(tonnageFactorTonsPerInchToLbfPerMm(0.5)).toBeCloseTo(1000 / 25.4, 12);
    expect(() => tonnageFactorTonsPerInchToLbfPerMm(0)).toThrow(RangeError);
    expect(() => tonnageFactorTonsPerInchToLbfPerMm(-0.2)).toThrow(RangeError);
    expect(() => tonnageFactorTonsPerInchToLbfPerMm(Number.NaN)).toThrow(RangeError);

    const closedDieDoc: Export2DDocument = {
      name: 'belt-clicker-die',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [1200, 38.1] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          contours: [makeRectContour('strap', 0, 0, 1200, 38.1)],
        },
      ],
    };

    // Omitting tonnageFactorTonsPerInch strictly preserves 'unknown_factor' (Zero-Fabrication)
    const unknownRes = exportClickerDie(closedDieDoc);
    expect(unknownRes.ok).toBe(true);
    expect(unknownRes.report.tonnageStatus).toBe('unknown_factor');
    expect(unknownRes.report.requiredTons).toBeNull();
    expect(unknownRes.report.kerfEnforcedMm).toBe(0);

    // Exact <= 1e-9 tons parity between exportClickerDie() and DFM-L12 shearFactor formula
    const tonsPerInch = 0.25;
    const shearFactorLbfPerMm = tonnageFactorTonsPerInchToLbfPerMm(tonsPerInch);
    const dieRes = exportClickerDie(closedDieDoc, {
      dxfVersion: 'AC1009',
      tonnageFactorTonsPerInch: tonsPerInch,
      presses: DEFAULT_CLICKER_PRESSES,
    });
    expect(dieRes.ok).toBe(true);
    expect(dieRes.report.openContourIds).toEqual([]);
    expect(dieRes.report.requiredTons).not.toBeNull();

    // DFM-L12 formula with rubberFactor = 1.0 (bare rule parity)
    const dfmL12BareTons = (dieRes.report.totalRuleLengthMm * shearFactorLbfPerMm * 1.0) / 2000;
    expect(Math.abs(dieRes.report.requiredTons! - dfmL12BareTons)).toBeLessThanOrEqual(1e-9);

    // 20T vs 40T Herman Schwabe press routing check via exportLeatherCamDocument clicker-die format
    const camDie = exportLeatherCamDocument(
      {
        name: 'heavy-die',
        plies: [makeVegTanPly()],
        layers: [{ layer: 'cut', contours: [makeRectContour('heavy-strap', 0, 0, 1200, 38.1)] }],
      },
      {
        targetProcess: 'clicker-die',
        format: 'clicker-die',
        clickerDieOptions: {
          dxfVersion: 'AC1009',
          tonnageFactorTonsPerInch: 0.25,
          presses: DEFAULT_CLICKER_PRESSES,
        },
      },
    );
    expect(camDie.ok).toBe(true);
    expect(camDie.payload).not.toBeNull();
    expect(camDie.appliedKerfMm).toBe(0);
    expect(camDie.clickerDieReport?.kerfEnforcedMm).toBe(0);
    expect(camDie.clickerDieReport?.pressChecks).toHaveLength(2);
    // 2476.2 mm = 97.488 in * 0.25 tons/in = 24.372 tons -> exceeds 20T, fits 40T Herman Schwabe!
    expect(camDie.clickerDieReport?.pressChecks[0]?.fits).toBe(false);
    expect(camDie.clickerDieReport?.pressChecks[1]?.fits).toBe(true);
  });
});

describe('H8-T5: Binary Tajima .DST Exporter, Multi-Jump Splitting, Residual Error Diffusion & CNC Clamp-Jig DXF', () => {
  it('encodes & decodes every balanced-ternary delta in [-121, +121] with exact bit-level round-trip', () => {
    for (const d of [-121, -81, -40, -27, -13, -9, -4, -3, -1, 0, 1, 3, 4, 9, 13, 27, 40, 81, 121]) {
      const [b0, b1, b2] = encodeTajimaDstRecord(d, -d, 'stitch');
      const header = new Uint8Array(DST_HEADER_BYTES).fill(0x20);
      header[0] = 0x1a;
      const buf = new Uint8Array(DST_HEADER_BYTES + 6);
      buf.set(header, 0);
      buf.set([b0, b1, b2, 0x00, 0x00, 0xf3], DST_HEADER_BYTES);
      const parsed = parseTajimaDst(buf);
      expect(parsed.hasValidEof).toBe(true);
      expect(parsed.records[0]?.dxUnits).toBe(d);
      expect(parsed.records[0]?.dyUnits).toBe(d === 0 ? 0 : -d);
      expect(parsed.records[0]?.kind).toBe('stitch');
    }
    expect(() => encodeTajimaDstRecord(DST_MAX_STEP_UNITS + 1, 0, 'stitch')).toThrow(RangeError);
    expect(() => encodeTajimaDstRecord(0, -DST_MAX_STEP_UNITS - 1, 'stitch')).toThrow(RangeError);
  });

  it('emits exact 512-byte header, 0x00 0x00 0xF3 EOF, <= 0.10 mm per-stitch & cumulative drift via residual error diffusion over 200 sub-quantum stitches', () => {
    // 200 stitches at irrational/non-0.1mm pitch (3.3333 mm X, 0.3717 mm Y) — naive delta rounding drifts > 5 mm!
    const pointsMm: Vec2[] = [];
    for (let i = 0; i < 200; i += 1) {
      pointsMm.push([10.0 + i * 3.3333, 5.0 + i * 0.3717]);
    }

    const exported = exportTajimaDst([{ pointsMm, backTackStitches: 0 }], {
      label: 'BELT_SEAM_200',
    });

    expect(exported.headerBytes).toBe(512);
    expect(exported.bytes.length).toBeGreaterThan(512);
    // Exact EOF terminator 0x00 0x00 0xF3
    const n = exported.bytes.length;
    expect(exported.bytes[n - 3]).toBe(0x00);
    expect(exported.bytes[n - 2]).toBe(0x00);
    expect(exported.bytes[n - 1]).toBe(0xf3);
    expect(exported.maxPerStitchQuantizationErrorMm).toBeLessThanOrEqual(0.1);

    const parsed = parseTajimaDst(exported.bytes);
    expect(parsed.hasValidEof).toBe(true);
    expect(parsed.header.hasEofHeaderMarker).toBe(true);
    expect(parsed.header.label).toBe('BELT_SEAM_200');
    expect(parsed.header.stitchCount).toBe(exported.stitchCount);
    expect(parsed.stitchCount).toBe(200);
    expect(parsed.needleDropsMm).toHaveLength(200);

    // Every single stitch AND the final 200th cumulative stitch must be within <= 0.10 mm!
    let maxDrift = 0;
    for (let i = 0; i < 200; i += 1) {
      const target = pointsMm[i]!;
      const actual = parsed.needleDropsMm[i]!;
      const err = Math.hypot(actual[0] - target[0], actual[1] - target[1]);
      if (err > maxDrift) maxDrift = err;
      expect(err).toBeLessThanOrEqual(0.1);
    }
    expect(maxDrift).toBeLessThanOrEqual(0.08);
    // Check final cumulative coordinate error explicitly
    const lastTarget = pointsMm[199]!;
    const lastActual = parsed.needleDropsMm[199]!;
    expect(Math.hypot(lastActual[0] - lastTarget[0], lastActual[1] - lastTarget[1])).toBeLessThanOrEqual(0.1);
  });

  it('splits > 12.1 mm hops into multi-jump 0x83 records, adds 3-stitch start/end back-tacks, supports color stops, and generates ±6.0 mm CNC clamp-jig DXF', () => {
    const run1: readonly Vec2[] = [
      [0, 0],
      [4, 0],
      [8, 0],
      [12, 0],
      [16, 0],
    ];
    // 50 mm hop (> 12.1 mm max single step -> requires multiple 0x83 jump records!)
    const run2: readonly Vec2[] = [
      [66, 30],
      [70, 30],
      [74, 30],
      [78, 30],
    ];

    const exported = exportTajimaDst(
      [
        { pointsMm: run1, backTackStitches: 3 },
        { pointsMm: run2, backTackStitches: 3, colorChangeBefore: true },
      ],
      {
        label: 'HOLSTER_JIG',
        generateClampJigDxf: true,
        clampJigHalfWidthMm: DEFAULT_CLAMP_JIG_HALF_WIDTH_MM,
      },
    );

    const parsed = parseTajimaDst(exported.bytes);
    expect(parsed.hasValidEof).toBe(true);
    expect(parsed.colorStopCount).toBe(1);
    expect(parsed.header.colorChanges).toBe(1);
    // 50 mm X hop needs at least ceil(500 / 121) = 5 jump records!
    expect(parsed.jumpCount).toBeGreaterThanOrEqual(5);
    // Every individual decoded record must respect |dx|, |dy| <= 121
    for (const rec of parsed.records) {
      expect(Math.abs(rec.dxUnits)).toBeLessThanOrEqual(DST_MAX_STEP_UNITS);
      expect(Math.abs(rec.dyUnits)).toBeLessThanOrEqual(DST_MAX_STEP_UNITS);
    }
    // Verify 3-stitch back-tacks expanded run1 (5 pts -> 14 stitches) and run2 (4 pts -> 13 stitches) = 27 total
    expect(parsed.stitchCount).toBe(27);
    // Verify start of run2 lands accurately at (66, 30) mm after multi-jump
    expect(parsed.needleDropsMm[14]?.[0]).toBeCloseTo(66, 6);
    expect(parsed.needleDropsMm[14]?.[1]).toBeCloseTo(30, 6);

    // Verify CNC Delrin/Acrylic clamp-jig DXF (±6.0 mm channel via Clipper2)
    expect(exported.clampJigDxf).not.toBeNull();
    expect(exported.clampJigDxf!.mimeType).toBe('application/dxf');
    expect(exported.clampJigDxf!.content).toContain('$INSUNITS\n70\n4\n');
    expect(exported.clampJigDxf!.content).toContain('CLAMP_JIG_CUT');
    // Outer plate + 2 stitch-run channels = 3 closed contours
    expect(exported.clampJigDxf!.stats.closedContourCount).toBe(3);

    // Standalone buildClampJigDxf input validation
    expect(() => buildClampJigDxf([{ pointsMm: run1 }], { halfWidthMm: 0 })).toThrow(RangeError);
    expect(() => buildClampJigDxf([{ pointsMm: run1 }], { plateMarginMm: -5 })).toThrow(RangeError);
  });

  it('rejects malformed Tajima .dst inputs and corrupted binary payloads', () => {
    expect(() => exportTajimaDst([])).toThrow(RangeError);
    expect(() => exportTajimaDst([{ pointsMm: [] }])).toThrow(RangeError);
    expect(() => exportTajimaDst([{ pointsMm: [[Number.NaN, 0]] }])).toThrow(RangeError);
    expect(() => exportTajimaDst([{ pointsMm: [[0, 0]] }], { defaultBackTackStitches: -1 })).toThrow(RangeError);
    expect(() => parseTajimaDst(new Uint8Array(100))).toThrow(RangeError);
    expect(() => parseTajimaDst(new Uint8Array(DST_HEADER_BYTES + 4))).toThrow(RangeError);
  });
});
