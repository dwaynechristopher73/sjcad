import { describe, expect, it } from 'vitest';
import { signedPolygonArea } from '@sjcad/interchange';
import type { Point2D } from '../../src/stitch-line.js';
import {
  applyVariableSeamAllowance,
  hasSelfIntersections,
  LeatherPatternError,
  measurePerEdgeSeamDistance,
  type SeamAllowanceSpec,
  type SeamCornerJoin,
} from '../../src/patterns/index.js';

interface L02Case {
  readonly name: string;
  readonly polygon: readonly Point2D[];
  readonly spec: SeamAllowanceSpec;
  readonly holes?: readonly (readonly Point2D[])[];
  readonly checkEdgeIndices?: readonly number[];
}

function makeRect(w: number, h: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
}

function makeLShape(w: number, h: number, cutW: number, cutH: number): readonly Point2D[] {
  return [
    [0, 0],
    [w, 0],
    [w, h - cutH],
    [w - cutW, h - cutH],
    [w - cutW, h],
    [0, h],
  ];
}

function makeUNotchPanel(w: number, h: number, notchW: number, notchD: number): readonly Point2D[] {
  const xL = (w - notchW) * 0.5;
  const xR = (w + notchW) * 0.5;
  return [
    [0, 0],
    [w, 0],
    [w, h],
    [xR, h],
    [xR, h - notchD],
    [xL, h - notchD],
    [xL, h],
    [0, h],
  ];
}

function makeTSlot(w: number, h: number, wing: number, footH: number): readonly Point2D[] {
  return [
    [wing, 0],
    [w - wing, 0],
    [w - wing, footH],
    [w, footH],
    [w, h],
    [0, h],
    [0, footH],
    [wing, footH],
  ];
}

function makeAcuteChevron(): readonly Point2D[] {
  return [
    [0, 0],
    [80, 0],
    [100, 25],
    [80, 50],
    [0, 50],
    [18, 25],
  ];
}

function makeRegularHexagon(r: number): readonly Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (2 * Math.PI * i) / 6;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

function makeAcuteTriangle(): readonly Point2D[] {
  return [
    [0, 0],
    [120, 0],
    [60, 30],
  ];
}

function makeTrapezoid(): readonly Point2D[] {
  return [
    [0, 0],
    [110, 0],
    [95, 70],
    [15, 70],
  ];
}

function buildFiftyL02Cases(): readonly L02Case[] {
  const cases: L02Case[] = [];
  const joins: readonly SeamCornerJoin[] = ['miter', 'bevel', 'round', 'notched-v'];

  // 1–16: Rectangles across all 4 corner joins & 4 mixed allowance profiles
  const rectProfiles: readonly (readonly [number, readonly { readonly edgeId: string; readonly allowanceMm: number }[]])[] = [
    [4, []],
    [4, [{ edgeId: 'edge-2', allowanceMm: 0 }]], // flush top edge
    [4, [{ edgeId: 'edge-0', allowanceMm: 8 }, { edgeId: 'edge-2', allowanceMm: 0 }]], // R2 §5.1 classic
    [3, [{ edgeId: 'edge-0', allowanceMm: 5 }, { edgeId: 'edge-1', allowanceMm: 0 }, { edgeId: 'edge-3', allowanceMm: 8 }]],
  ];
  for (const join of joins) {
    for (let p = 0; p < rectProfiles.length; p += 1) {
      const [def, ovs] = rectProfiles[p]!;
      cases.push({
        name: `rect-${join}-p${String(p)}`,
        polygon: makeRect(100, 60),
        spec: { defaultAllowanceMm: def, perEdgeOverrides: ovs, cornerJoin: join, miterLimit: 2.5, notchAngleDeg: 90 },
      });
    }
  }

  // 17–28: Concave L-shapes across all 4 joins & 3 allowance profiles (verifies concave cleanup)
  const lProfiles: readonly (readonly [number, readonly { readonly edgeId: string; readonly allowanceMm: number }[]])[] = [
    [5, []],
    [4, [{ edgeId: 'edge-0', allowanceMm: 8 }, { edgeId: 'edge-4', allowanceMm: 0 }]],
    [3, [{ edgeId: 'edge-2', allowanceMm: 6 }, { edgeId: 'edge-3', allowanceMm: 6 }, { edgeId: 'edge-5', allowanceMm: 0 }]],
  ];
  for (const join of joins) {
    for (let p = 0; p < lProfiles.length; p += 1) {
      const [def, ovs] = lProfiles[p]!;
      cases.push({
        name: `lshape-${join}-p${String(p)}`,
        polygon: makeLShape(120, 90, 50, 40),
        spec: { defaultAllowanceMm: def, perEdgeOverrides: ovs, cornerJoin: join, miterLimit: 2.5 },
      });
    }
  }

  // 29–36: Deep U-notch panels (concave inlets that self-intersect without Clipper2 union)
  for (const join of joins) {
    cases.push({
      name: `unotch-wide-${join}`,
      polygon: makeUNotchPanel(120, 80, 30, 25),
      spec: {
        defaultAllowanceMm: 4,
        perEdgeOverrides: [{ edgeId: 'edge-0', allowanceMm: 6 }],
        cornerJoin: join,
      },
      checkEdgeIndices: [0, 1, 7],
    });
    cases.push({
      name: `unotch-narrow-${join}`,
      polygon: makeUNotchPanel(120, 80, 6, 20), // 6 mm wide notch with 5 mm allowance completely closes notch!
      spec: {
        defaultAllowanceMm: 5,
        perEdgeOverrides: [{ edgeId: 'edge-0', allowanceMm: 0 }],
        cornerJoin: join,
      },
      checkEdgeIndices: [0, 1, 7],
    });
  }

  // 37–40: T-slot card pocket panels across all 4 joins
  for (const join of joins) {
    cases.push({
      name: `tslot-${join}`,
      polygon: makeTSlot(100, 65, 10, 18),
      spec: {
        defaultAllowanceMm: 3.5,
        perEdgeOverrides: [{ edgeId: 'edge-4', allowanceMm: 0 }],
        cornerJoin: join,
      },
      checkEdgeIndices: [0, 3, 4, 5],
    });
  }

  // 41–44: Acute-angled triangles & chevrons (tests miter clamping & sharp tips)
  for (const join of joins) {
    cases.push({
      name: `acute-tri-${join}`,
      polygon: makeAcuteTriangle(),
      spec: {
        defaultAllowanceMm: 4,
        perEdgeOverrides: [{ edgeId: 'edge-0', allowanceMm: 2 }],
        cornerJoin: join,
        miterLimit: 2.5,
      },
    });
  }

  // 45–46: Concave chevron with mixed allowances
  cases.push({
    name: 'chevron-miter-mixed',
    polygon: makeAcuteChevron(),
    spec: {
      defaultAllowanceMm: 4,
      perEdgeOverrides: [
        { edgeId: 'edge-0', allowanceMm: 0 },
        { edgeId: 'edge-3', allowanceMm: 6 },
      ],
      cornerJoin: 'miter',
    },
    checkEdgeIndices: [0, 1, 2, 3],
  });
  cases.push({
    name: 'chevron-round-mixed',
    polygon: makeAcuteChevron(),
    spec: {
      defaultAllowanceMm: 3,
      perEdgeOverrides: [{ edgeId: 'edge-0', allowanceMm: 5 }],
      cornerJoin: 'round',
    },
    checkEdgeIndices: [0, 1, 2, 3],
  });

  // 47–48: Hexagon & trapezoid with 0 / 3 / 5 / 8 mm mixed allowances
  cases.push({
    name: 'hex-mixed-bevel',
    polygon: makeRegularHexagon(50),
    spec: {
      defaultAllowanceMm: 3,
      perEdgeOverrides: [
        { edgeId: 'edge-0', allowanceMm: 0 },
        { edgeId: 'edge-2', allowanceMm: 5 },
        { edgeId: 'edge-4', allowanceMm: 8 },
      ],
      cornerJoin: 'bevel',
    },
  });
  cases.push({
    name: 'trapezoid-mixed-notched-v',
    polygon: makeTrapezoid(),
    spec: {
      defaultAllowanceMm: 5,
      perEdgeOverrides: [
        { edgeId: 'edge-0', allowanceMm: 8 },
        { edgeId: 'edge-2', allowanceMm: 0 },
      ],
      cornerJoin: 'notched-v',
      notchAngleDeg: 75,
    },
  });

  // 49–50: Panels with interior cut holes & all-zero flush case
  cases.push({
    name: 'rect-with-window-hole',
    polygon: makeRect(120, 80),
    spec: {
      defaultAllowanceMm: 4,
      perEdgeOverrides: [{ edgeId: 'edge-2', allowanceMm: 0 }],
      cornerJoin: 'miter',
      holeAllowanceMm: 3,
    },
    holes: [
      [
        [40, 25],
        [40, 55],
        [80, 55],
        [80, 25],
      ],
    ],
  });
  cases.push({
    name: 'rect-all-zero-flush',
    polygon: makeRect(90, 55),
    spec: {
      defaultAllowanceMm: 0,
      perEdgeOverrides: [],
      cornerJoin: 'miter',
    },
  });

  return cases;
}

describe('@sjcad/leather variable per-edge seam allowance engine (L-02)', () => {
  it('L-02 variable per-edge seam allowance achieves <= 1e-3 mm accuracy and 0 self-intersections across 50 diverse cases', () => {
    const cases = buildFiftyL02Cases();
    expect(cases).toHaveLength(50);

    let maxObservedErrorMm = 0;

    for (const tc of cases) {
      const res = applyVariableSeamAllowance(tc.polygon, tc.spec, {
        ...(tc.holes !== undefined ? { cutHoles: tc.holes } : {}),
      });

      // 100% simple CCW output with 0 self-intersections
      expect(res.isSimple, `${tc.name}: isSimple`).toBe(true);
      expect(hasSelfIntersections(res.cutContour), `${tc.name}: self-intersection check`).toBe(false);
      expect(signedPolygonArea(res.cutContour), `${tc.name}: positive CCW area`).toBeGreaterThan(0);

      const netArea = signedPolygonArea(tc.polygon);
      expect(signedPolygonArea(res.cutContour), `${tc.name}: cutArea >= netArea`).toBeGreaterThanOrEqual(
        netArea - 1e-6,
      );

      // Verify exact perpendicular edge offset distance <= 1e-3 mm on unobstructed edges
      const indicesToCheck =
        tc.checkEdgeIndices ?? tc.polygon.map((_, idx) => idx);
      for (const edgeIdx of indicesToCheck) {
        const p0 = tc.polygon[edgeIdx]!;
        const p1 = tc.polygon[(edgeIdx + 1) % tc.polygon.length]!;
        const expectedAllowance = res.appliedEdgeAllowancesMm[edgeIdx]!;
        const measured = measurePerEdgeSeamDistance(p0, p1, res.cutContour);
        const err = Math.abs(measured - expectedAllowance);
        maxObservedErrorMm = Math.max(maxObservedErrorMm, err);
        expect(
          err,
          `${tc.name} edge-${String(edgeIdx)} expected ${String(expectedAllowance)} mm, got ${String(measured)} mm`,
        ).toBeLessThanOrEqual(1e-3);
      }

      if (tc.holes !== undefined) {
        expect(res.cutHoles).toHaveLength(tc.holes.length);
        // CW hole shrunk by 3 mm from 40 x 30 -> 34 x 24 = -816 mm²
        expect(signedPolygonArea(res.cutHoles[0]!)).toBeCloseTo(-34 * 24, 2);
      }
    }

    expect(maxObservedErrorMm).toBeLessThanOrEqual(1e-3);
  });

  it('emits HOLE_COLLAPSED warning for collapsing interior holes and rejects negative/invalid allowances', () => {
    const res = applyVariableSeamAllowance(
      makeRect(80, 60),
      {
        defaultAllowanceMm: 4,
        perEdgeOverrides: [],
        cornerJoin: 'miter',
        holeAllowanceMm: 6,
      },
      {
        cutHoles: [
          [
            [35, 25],
            [35, 35],
            [45, 35],
            [45, 25],
          ], // 10x10 hole collapses under 6 mm inward offset (12 mm > 10 mm)
        ],
      },
    );

    expect(res.isSimple).toBe(true);
    expect(res.cutHoles).toHaveLength(0);
    expect(res.diagnostics.some((d) => d.code === 'HOLE_COLLAPSED')).toBe(true);

    expect(() =>
      applyVariableSeamAllowance(makeRect(50, 50), {
        defaultAllowanceMm: -1,
        perEdgeOverrides: [],
        cornerJoin: 'miter',
      }),
    ).toThrow(LeatherPatternError);

    expect(() =>
      applyVariableSeamAllowance(makeRect(50, 50), {
        defaultAllowanceMm: 4,
        perEdgeOverrides: [{ edgeId: 'edge-0', allowanceMm: -0.5 }],
        cornerJoin: 'miter',
      }),
    ).toThrow(LeatherPatternError);

    expect(() =>
      applyVariableSeamAllowance(makeRect(50, 50), {
        defaultAllowanceMm: Number.NaN,
        perEdgeOverrides: [],
        cornerJoin: 'miter',
      }),
    ).toThrow(LeatherPatternError);
  });
});
