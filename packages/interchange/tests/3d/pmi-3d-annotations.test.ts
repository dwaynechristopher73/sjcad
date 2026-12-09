import { describe, expect, it } from 'vitest';
import type { BoundingBox, RawFaceDescriptor, Vec3 } from '@sjcad/kernel';
import type { GdtFeatureControlFrameSpec, GdtFeatureOfSizeSpec } from '../../src/2d/technical-drawing-gdt.js';
import type { StepAp242PmiPayload } from '../../src/3d/step-ap242-pmi.js';
import {
  buildPmi3DAnnotationSceneFromFaces,
  computeDeterministicLeaderLengthMm,
  formatPmi3DCalloutText,
  normalizeUnitVec3Strict,
  PMI_3D_CHARACTERISTIC_GLYPHS,
  projectPmi3DCalloutToScreen,
  projectPmi3DPointToScreen,
  verifyMbdSingleSourceParity,
  type Pmi3DCalloutAnchor,
} from '../../src/3d/pmi-3d-annotations.js';

const BOX_80X50X12: BoundingBox = {
  min: [0, 0, 0],
  max: [80, 50, 12],
};

const SAMPLE_FACES: readonly RawFaceDescriptor[] = [
  { faceIndex: 0, surfaceKind: 'plane', normal: [0, 0, -1], centroid: [40, 25, 0], area: 4000 },
  { faceIndex: 1, surfaceKind: 'plane', normal: [0, -1, 0], centroid: [40, 0, 6], area: 960 },
  { faceIndex: 2, surfaceKind: 'plane', normal: [-1, 0, 0], centroid: [0, 25, 6], area: 600 },
  { faceIndex: 3, surfaceKind: 'plane', normal: [0, 0, 1], centroid: [40, 25, 12], area: 3887 },
  { faceIndex: 4, surfaceKind: 'cylinder', normal: [3, 4, 0], centroid: [40, 25, 6], area: 452.39 },
];

const IDENTITY_4X4: readonly number[] = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
  0, 0, 0, 1,
];

/** Build a standard right-handed OpenGL/Three.js perspective projection matrix (column-major). */
function makePerspectiveColMajor(
  fovYRad: number,
  aspect: number,
  near: number,
  far: number,
): number[] {
  const f = 1 / Math.tan(fovYRad / 2);
  const nf = 1 / (near - far);
  return [
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ];
}

/** Build a standard orthographic projection matrix (column-major). */
function makeOrthoColMajor(
  left: number,
  right: number,
  bottom: number,
  top: number,
  near: number,
  far: number,
): number[] {
  const rl = right - left;
  const tb = top - bottom;
  const fn = far - near;
  return [
    2 / rl, 0, 0, 0,
    0, 2 / tb, 0, 0,
    0, 0, -2 / fn, 0,
    -(right + left) / rl, -(top + bottom) / tb, -(far + near) / fn, 1,
  ];
}

/** Multiply two column-major 4×4 matrices `a * b`. */
function mulMat4ColMajor(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(16).fill(0);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[0 * 4 + row]! * b[col * 4 + 0]! +
        a[1 * 4 + row]! * b[col * 4 + 1]! +
        a[2 * 4 + row]! * b[col * 4 + 2]! +
        a[3 * 4 + row]! * b[col * 4 + 3]!;
    }
  }
  return out;
}

/** Translation matrix (column-major). */
function makeTranslateColMajor(tx: number, ty: number, tz: number): number[] {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    tx, ty, tz, 1,
  ];
}

describe('EQ-INT-015 Pure-TS 3D PMI Annotations, Screen Projection & MBD Parity', () => {
  it('exposes frozen Unicode glyphs for all 7 ISO 1101 / ASME Y14.5 characteristics', () => {
    expect(Object.isFrozen(PMI_3D_CHARACTERISTIC_GLYPHS)).toBe(true);
    expect(PMI_3D_CHARACTERISTIC_GLYPHS).toEqual({
      flatness: '⏥',
      perpendicularity: '⊥',
      parallelism: '∥',
      concentricity: '◎',
      position: '⌖',
      'circular-runout': '↗',
      'total-runout': '⌰',
    });
  });

  it('normalizeUnitVec3Strict normalizes arbitrary vectors to |‖n‖ - 1| <= 1e-12 and rejects degenerate/non-finite inputs', () => {
    const u = normalizeUnitVec3Strict([3, 4, 12], 'testVec');
    expect(u[0]).toBeCloseTo(3 / 13, 12);
    expect(u[1]).toBeCloseTo(4 / 13, 12);
    expect(u[2]).toBeCloseTo(12 / 13, 12);
    expect(Math.abs(Math.hypot(u[0], u[1], u[2]) - 1)).toBeLessThanOrEqual(1e-12);

    const neg = normalizeUnitVec3Strict([-2, 0, 0], 'negX');
    expect(neg).toEqual([-1, 0, 0]);

    expect(() => normalizeUnitVec3Strict([0, 0, 0], 'zero')).toThrow(RangeError);
    expect(() => normalizeUnitVec3Strict([1e-13, 0, 0], 'tiny')).toThrow(RangeError);
    expect(() => normalizeUnitVec3Strict([1e-12, 0, 0], 'boundaryTiny')).toThrow(RangeError);
    expect(() => normalizeUnitVec3Strict([Number.NaN, 1, 0], 'nanX')).toThrow(RangeError);
    expect(() => normalizeUnitVec3Strict([1, Number.POSITIVE_INFINITY, 0], 'infY')).toThrow(RangeError);
    expect(() => normalizeUnitVec3Strict([0, 1, Number.NEGATIVE_INFINITY], 'infZ')).toThrow(RangeError);
  });

  it('computeDeterministicLeaderLengthMm clamps accurately across horology, machining, and large machinery envelopes', () => {
    // Horology Ø3 mm watch pinion -> diag = hypot(3, 3, 1) = 4.3589 -> 0.18*diag = 0.7846 mm (above 0.4 clamp)
    const horoBox: BoundingBox = { min: [0, 0, 0], max: [3, 3, 1] };
    const horoDiag = Math.hypot(3, 3, 1);
    expect(computeDeterministicLeaderLengthMm(horoBox, 0)).toBeCloseTo(0.18 * horoDiag, 12);
    expect(computeDeterministicLeaderLengthMm(horoBox, 1)).toBeCloseTo(0.18 * horoDiag * 1.22, 12);
    expect(computeDeterministicLeaderLengthMm(horoBox, 2)).toBeCloseTo(0.18 * horoDiag * 1.44, 12);

    // Tiny micro-jewel (0.5×0.5×0.2 mm) -> 0.18*diag = 0.132 mm -> clamped to 0.4 mm
    const microBox: BoundingBox = { min: [0, 0, 0], max: [0.5, 0.5, 0.2] };
    expect(computeDeterministicLeaderLengthMm(microBox, 0)).toBeCloseTo(0.4, 12);
    expect(computeDeterministicLeaderLengthMm(microBox, 1)).toBeCloseTo(0.4 * 1.22, 12);

    // Large industrial frame (500×400×200 mm) -> 0.18*diag = 120.7 mm -> clamped to 45.0 mm
    const largeBox: BoundingBox = { min: [-10, -20, -5], max: [490, 380, 195] };
    expect(computeDeterministicLeaderLengthMm(largeBox, 0)).toBeCloseTo(45.0, 12);
    expect(computeDeterministicLeaderLengthMm(largeBox, 2)).toBeCloseTo(45.0 * 1.44, 12);

    // Degenerate zero-size bbox still yields min clamp 0.4
    expect(computeDeterministicLeaderLengthMm({ min: [5, 5, 5], max: [5, 5, 5] }, 0)).toBeCloseTo(0.4, 12);

    // Error paths
    expect(() => computeDeterministicLeaderLengthMm(BOX_80X50X12, -1)).toThrow(RangeError);
    expect(() => computeDeterministicLeaderLengthMm(BOX_80X50X12, 1.5)).toThrow(RangeError);
    expect(() => computeDeterministicLeaderLengthMm(BOX_80X50X12, Number.NaN)).toThrow(RangeError);
    expect(() =>
      computeDeterministicLeaderLengthMm({ min: [10, 0, 0], max: [5, 10, 10] }, 0),
    ).toThrow(RangeError);
    expect(() =>
      computeDeterministicLeaderLengthMm({ min: [0, 10, 0], max: [10, 5, 10] }, 0),
    ).toThrow(RangeError);
    expect(() =>
      computeDeterministicLeaderLengthMm({ min: [0, 0, 10], max: [10, 10, 5] }, 0),
    ).toThrow(RangeError);
    expect(() =>
      computeDeterministicLeaderLengthMm({ min: [Number.NaN, 0, 0], max: [10, 10, 10] }, 0),
    ).toThrow(RangeError);
    expect(() =>
      computeDeterministicLeaderLengthMm({ min: [0, 0, 0], max: [10, Number.POSITIVE_INFINITY, 10] }, 0),
    ).toThrow(RangeError);
  });

  it('buildPmi3DAnnotationSceneFromFaces resolves exact face anchors, K-08 code-unit sorting, co-located leader staggering, part-root fallback, and featureOfSize forwarding', () => {
    const boreFos: GdtFeatureOfSizeSpec = {
      kind: 'internal-hole',
      nominalMm: 12.0,
      upperDevMm: 0.018,
      lowerDevMm: 0.0,
      actualMm: 12.01,
    };

    // Intentionally supply datums & frames in reverse / unsorted order to prove K-08 invariance
    const unsortedPayload: StepAp242PmiPayload = {
      partName: '  MG3_FixturePlate  ',
      precisionProfile: 'machining',
      datums: [
        { label: 'C', faceIndex: 2 },
        { label: 'A', faceIndex: 0 },
        { label: 'B', faceIndex: 1 },
        { label: 'D' }, // part-root fallback (faceIndex === undefined)
      ],
      frames: [
        {
          id: 'FCF_POS_BORE',
          characteristic: 'position',
          toleranceMm: 0.025,
          diameterZone: true,
          modifier: 'MMC',
          datums: [
            { label: 'A' },
            { label: 'B', modifier: 'MMC' },
            { label: 'C' },
          ],
          faceIndex: 4,
        },
        {
          id: 'FCF_FLAT_A',
          characteristic: 'flatness',
          toleranceMm: 0.01,
          faceIndex: 0, // co-located with Datum A!
        },
        {
          id: 'FCF_CONC_ROOT',
          characteristic: 'concentricity',
          toleranceMm: 0.004,
          datums: [{ label: 'A' }],
          // faceIndex omitted -> part-root fallback
        },
      ],
    };

    const sortedPayload: StepAp242PmiPayload = {
      partName: 'MG3_FixturePlate',
      precisionProfile: 'machining',
      datums: [...unsortedPayload.datums].reverse(),
      frames: [...unsortedPayload.frames].reverse(),
    };

    const scene1 = buildPmi3DAnnotationSceneFromFaces(unsortedPayload, SAMPLE_FACES, BOX_80X50X12, {
      FCF_POS_BORE: boreFos,
    });
    const scene2 = buildPmi3DAnnotationSceneFromFaces(sortedPayload, SAMPLE_FACES, BOX_80X50X12, {
      FCF_POS_BORE: boreFos,
    });

    // K-08 strict input-order invariance
    expect(JSON.stringify(scene1)).toBe(JSON.stringify(scene2));
    expect(scene1.schemaVersion).toBe('1.0.0');
    expect(scene1.partName).toBe('MG3_FixturePlate');
    expect(scene1.precisionProfile).toBe('machining');
    expect(scene1.boundingBoxMm).toEqual(BOX_80X50X12);

    // Datums sorted strictly by label A, B, C, D
    expect(scene1.datums.map((d) => d.label)).toEqual(['A', 'B', 'C', 'D']);
    expect(scene1.datums.map((d) => d.id)).toEqual(['datum-A', 'datum-B', 'datum-C', 'datum-D']);

    // Callouts sorted strictly by id code-unit order
    expect(scene1.callouts.map((c) => c.id)).toEqual([
      'FCF_CONC_ROOT',
      'FCF_FLAT_A',
      'FCF_POS_BORE',
    ]);

    // Exact face centroid + unit normal + co-located tier stagger on face 0 (Datum A tier 0, FCF_FLAT_A tier 1)
    const baseLen = computeDeterministicLeaderLengthMm(BOX_80X50X12, 0);
    const tier1Len = computeDeterministicLeaderLengthMm(BOX_80X50X12, 1);

    const datumA = scene1.datums[0]!;
    expect(datumA.faceIndex).toBe(0);
    expect(datumA.surfaceKind).toBe('plane');
    expect(datumA.anchorPointMm).toEqual([40, 25, 0]);
    expect(datumA.outwardNormal).toEqual([0, 0, -1]);
    expect(datumA.leaderLengthMm).toBeCloseTo(baseLen, 12);
    expect(datumA.leaderEndMm).toEqual([40, 25, -baseLen]);

    const flatA = scene1.callouts[1]!;
    expect(flatA.id).toBe('FCF_FLAT_A');
    expect(flatA.glyph).toBe('⏥');
    expect(flatA.faceIndex).toBe(0);
    expect(flatA.diameterZone).toBe(false);
    expect(flatA.modifier).toBe('RFS');
    expect(flatA.leaderLengthMm).toBeCloseTo(tier1Len, 12);
    expect(flatA.leaderEndMm[2]).toBeCloseTo(-tier1Len, 12);

    // Cylindrical bore face 4 had non-unit normal [3, 4, 0] -> strictly normalized to [0.6, 0.8, 0]
    const posBore = scene1.callouts[2]!;
    expect(posBore.faceIndex).toBe(4);
    expect(posBore.surfaceKind).toBe('cylinder');
    expect(posBore.anchorPointMm).toEqual([40, 25, 6]);
    expect(posBore.outwardNormal[0]).toBeCloseTo(0.6, 12);
    expect(posBore.outwardNormal[1]).toBeCloseTo(0.8, 12);
    expect(posBore.outwardNormal[2]).toBeCloseTo(0, 12);
    expect(Math.abs(Math.hypot(...posBore.outwardNormal) - 1)).toBeLessThanOrEqual(1e-12);
    expect(posBore.leaderEndMm[0]).toBeCloseTo(40 + baseLen * 0.6, 12);
    expect(posBore.leaderEndMm[1]).toBeCloseTo(25 + baseLen * 0.8, 12);
    expect(posBore.leaderEndMm[2]).toBeCloseTo(6, 12);
    expect(posBore.diameterZone).toBe(true);
    expect(posBore.modifier).toBe('MMC');
    expect(posBore.datums).toEqual([
      { label: 'A', modifier: 'RFS' },
      { label: 'B', modifier: 'MMC' },
      { label: 'C', modifier: 'RFS' },
    ]);
    expect(posBore.featureOfSize).toEqual(boreFos);

    // Part-root fallback (Datum D tier 0 on part-root, FCF_CONC_ROOT tier 1 on part-root)
    const datumD = scene1.datums[3]!;
    expect(datumD.faceIndex).toBeNull();
    expect(datumD.surfaceKind).toBe('part-root');
    expect(datumD.anchorPointMm).toEqual([40, 25, 6]);
    expect(datumD.outwardNormal).toEqual([0, 0, 1]);
    expect(datumD.leaderLengthMm).toBeCloseTo(baseLen, 12);

    const concRoot = scene1.callouts[0]!;
    expect(concRoot.faceIndex).toBeNull();
    expect(concRoot.surfaceKind).toBe('part-root');
    expect(concRoot.diameterZone).toBe(true); // forced true for concentricity
    expect(concRoot.outwardNormal).toEqual([0, 0, 1]);
    expect(concRoot.leaderLengthMm).toBeCloseTo(tier1Len, 12);
    expect(concRoot.featureOfSize).toBeUndefined();

    // Canonical root normals for A/B/C when faceIndex omitted
    const rootOnly = buildPmi3DAnnotationSceneFromFaces(
      {
        partName: 'RootOnly',
        precisionProfile: 'horology',
        datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
        frames: [],
      },
      [],
      BOX_80X50X12,
    );
    expect(rootOnly.datums[0]!.outwardNormal).toEqual([0, 0, -1]);
    expect(rootOnly.datums[1]!.outwardNormal).toEqual([0, -1, 0]);
    expect(rootOnly.datums[2]!.outwardNormal).toEqual([-1, 0, 0]);
  });

  it('buildPmi3DAnnotationSceneFromFaces rejects out-of-range faceIndex, degenerate face normals, and invalid PMI', () => {
    expect(() =>
      buildPmi3DAnnotationSceneFromFaces(
        {
          partName: 'BadFace',
          precisionProfile: 'machining',
          datums: [{ label: 'A', faceIndex: 5 }], // SAMPLE_FACES.length === 5 -> out of range!
          frames: [],
        },
        SAMPLE_FACES,
        BOX_80X50X12,
      ),
    ).toThrow(RangeError);

    expect(() =>
      buildPmi3DAnnotationSceneFromFaces(
        {
          partName: 'BadFrameFace',
          precisionProfile: 'machining',
          datums: [{ label: 'A', faceIndex: 0 }],
          frames: [
            {
              id: 'F1',
              characteristic: 'flatness',
              toleranceMm: 0.01,
              faceIndex: 99,
            },
          ],
        },
        SAMPLE_FACES,
        BOX_80X50X12,
      ),
    ).toThrow(RangeError);

    const badFaces: readonly RawFaceDescriptor[] = [
      { faceIndex: 0, surfaceKind: 'plane', normal: [0, 0, 0], centroid: [0, 0, 0], area: 10 },
    ];
    expect(() =>
      buildPmi3DAnnotationSceneFromFaces(
        {
          partName: 'ZeroNormal',
          precisionProfile: 'machining',
          datums: [{ label: 'A', faceIndex: 0 }],
          frames: [],
        },
        badFaces,
        BOX_80X50X12,
      ),
    ).toThrow(RangeError);

    const nanCentroidFaces: readonly RawFaceDescriptor[] = [
      { faceIndex: 0, surfaceKind: 'plane', normal: [0, 0, 1], centroid: [Number.NaN, 0, 0], area: 10 },
    ];
    expect(() =>
      buildPmi3DAnnotationSceneFromFaces(
        {
          partName: 'NanCentroid',
          precisionProfile: 'machining',
          datums: [{ label: 'A', faceIndex: 0 }],
          frames: [],
        },
        nanCentroidFaces,
        BOX_80X50X12,
      ),
    ).toThrow(RangeError);
  });

  it('projectPmi3DPointToScreen & projectPmi3DCalloutToScreen match exact perspective and orthographic projections (<= 1e-12 px) and cull behind-camera / backfacing anchors', () => {
    const W = 1280;
    const H = 720;

    // 1. Identity NDC mapping
    const origin = projectPmi3DPointToScreen([0, 0, 0], IDENTITY_4X4, W, H);
    expect(origin.xPx).toBeCloseTo(640, 12);
    expect(origin.yPx).toBeCloseTo(360, 12);
    expect(origin.ndcZ).toBeCloseTo(0, 12);
    expect(origin.clipW).toBeCloseTo(1, 12);
    expect(origin.inFrustum).toBe(true);

    const topRight = projectPmi3DPointToScreen([1, 1, -1], IDENTITY_4X4, W, H);
    expect(topRight.xPx).toBeCloseTo(1280, 12);
    expect(topRight.yPx).toBeCloseTo(0, 12);
    expect(topRight.ndcZ).toBeCloseTo(-1, 12);
    expect(topRight.inFrustum).toBe(true);

    const outsideX = projectPmi3DPointToScreen([1.2, 0, 0], IDENTITY_4X4, W, H);
    expect(outsideX.inFrustum).toBe(false);

    // 2. Orthographic projection looking down -Z from z=100
    const ortho = makeOrthoColMajor(-100, 100, -50, 50, 1, 500);
    const view = makeTranslateColMajor(0, 0, -100);
    const orthoVP = mulMat4ColMajor(ortho, view);

    const ptOrtho = projectPmi3DPointToScreen([50, 25, 0], orthoVP, W, H);
    // u = 50/100 = 0.5 -> xPx = 0.75 * 1280 = 960; v = 25/50 = 0.5 -> yPx = 0.25 * 720 = 180
    expect(ptOrtho.xPx).toBeCloseTo(960, 12);
    expect(ptOrtho.yPx).toBeCloseTo(180, 12);
    expect(ptOrtho.inFrustum).toBe(true);

    // 3. Perspective projection (camera at (0, 0, 100) looking toward -Z)
    const persp = makePerspectiveColMajor(Math.PI / 2, W / H, 1, 500);
    const perspVP = mulMat4ColMajor(persp, view);
    const anchor: Vec3 = [10, 20, 0];
    const leaderEnd: Vec3 = [10, 20, 15];
    const projFront = projectPmi3DCalloutToScreen(
      anchor,
      leaderEnd,
      [0, 0, 1],
      perspVP,
      [0, 0, 100],
      W,
      H,
    );
    expect(projFront.visible).toBe(true);
    expect(projFront.backFacing).toBe(false);
    // Analytically at z_eye = -100, fovY = 90deg => f = 1, aspect = 1280/720
    // u = (10 / (1280/720)) / 100 = 0.05625 -> xPx = 0.5*(1.05625)*1280 = 676
    // v = 20 / 100 = 0.2 -> yPx = 0.5*(0.8)*720 = 288
    expect(projFront.anchorPx[0]).toBeCloseTo(676, 12);
    expect(projFront.anchorPx[1]).toBeCloseTo(288, 12);
    // Leader at z_eye = -85: u = (10/(1280/720))/85, v = 20/85
    const expectedLeaderX = 0.5 * ((10 / (W / H)) / 85 + 1) * W;
    const expectedLeaderY = 0.5 * (1 - 20 / 85) * H;
    expect(projFront.leaderEndPx[0]).toBeCloseTo(expectedLeaderX, 12);
    expect(projFront.leaderEndPx[1]).toBeCloseTo(expectedLeaderY, 12);
    expect(Math.abs(projFront.ndcDepth)).toBeLessThanOrEqual(1);

    // 4. Backface hint threshold (`dot < -0.15`)
    const projBack = projectPmi3DCalloutToScreen(
      [0, 0, 0],
      [0, 0, -10],
      [0, 0, -1], // pointing directly away from camera at (0,0,100) -> dot = -1 < -0.15
      perspVP,
      [0, 0, 100],
      W,
      H,
    );
    expect(projBack.visible).toBe(true);
    expect(projBack.backFacing).toBe(true);

    // Grazing face at dot = -0.10 (> -0.15) is NOT marked backFacing
    const projGrazing = projectPmi3DCalloutToScreen(
      [0, 0, 0],
      [10, 0, -1],
      [Math.sqrt(0.99), 0, -0.1],
      perspVP,
      [0, 0, 100],
      W,
      H,
    );
    expect(projGrazing.backFacing).toBe(false);

    // Coincident camera & anchor does not divide by zero
    const projCoincident = projectPmi3DCalloutToScreen(
      [0, 0, 100],
      [0, 0, 110],
      [0, 0, 1],
      IDENTITY_4X4,
      [0, 0, 100],
      W,
      H,
    );
    expect(projCoincident.backFacing).toBe(false);

    // 5. Behind camera (`clipW <= 1e-9`) & beyond far plane (`|ndcZ| > 1`) culling
    const behindCam = projectPmi3DPointToScreen([0, 0, 150], perspVP, W, H);
    expect(behindCam.clipW).toBeLessThan(0);
    expect(behindCam.inFrustum).toBe(false);
    expect(behindCam.xPx).toBe(0);
    expect(behindCam.yPx).toBe(0);

    const projBehind = projectPmi3DCalloutToScreen(
      [0, 0, 150],
      [0, 0, 160],
      [0, 0, 1],
      perspVP,
      [0, 0, 100],
      W,
      H,
    );
    expect(projBehind.visible).toBe(false);

    const projBeyondFar = projectPmi3DCalloutToScreen(
      [0, 0, -600],
      [0, 0, -590],
      [0, 0, 1],
      perspVP,
      [0, 0, 100],
      W,
      H,
    );
    expect(projBeyondFar.visible).toBe(false);

    // Error paths
    expect(() => projectPmi3DPointToScreen([0, 0, 0], [1, 0, 0], W, H)).toThrow(RangeError);
    expect(() =>
      projectPmi3DPointToScreen(
        [0, 0, 0],
        [1, 0, 0, 0, 0, Number.NaN, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
        W,
        H,
      ),
    ).toThrow(RangeError);
    expect(() => projectPmi3DPointToScreen([0, 0, 0], IDENTITY_4X4, 0, H)).toThrow(RangeError);
    expect(() => projectPmi3DPointToScreen([0, 0, 0], IDENTITY_4X4, W, -10)).toThrow(RangeError);
    expect(() => projectPmi3DPointToScreen([0, 0, 0], IDENTITY_4X4, Number.NaN, H)).toThrow(RangeError);
  });

  it('formatPmi3DCalloutText maintains exact 0.000 µm display parity across mm / µm / in and all 3 precision profiles', () => {
    const posCallout: Pmi3DCalloutAnchor = {
      id: 'FCF_POS_BORE',
      characteristic: 'position',
      glyph: PMI_3D_CHARACTERISTIC_GLYPHS.position,
      toleranceMm: 0.025,
      diameterZone: true,
      modifier: 'MMC',
      datums: [
        { label: 'A', modifier: 'RFS' },
        { label: 'B', modifier: 'MMC' },
        { label: 'C', modifier: 'LMC' },
      ],
      faceIndex: 4,
      surfaceKind: 'cylinder',
      anchorPointMm: [40, 25, 6],
      outwardNormal: [1, 0, 0],
      leaderEndMm: [50, 25, 6],
      leaderLengthMm: 10,
    };

    expect(formatPmi3DCalloutText(posCallout, 'machining', 'mm')).toBe(
      '⌖ | Ø 0.025 Ⓜ | A | B Ⓜ | C Ⓛ',
    );
    expect(formatPmi3DCalloutText(posCallout, 'machining', 'um')).toBe(
      '⌖ | Ø 25 µm Ⓜ | A | B Ⓜ | C Ⓛ',
    );
    expect(formatPmi3DCalloutText(posCallout, 'machining', 'in')).toBe(
      '⌖ | Ø 0.0010" Ⓜ | A | B Ⓜ | C Ⓛ',
    );

    // Horology 0.1 µm floor (4 decimals mm, 1 decimal µm, 5 decimals in)
    const horoCallout: Pmi3DCalloutAnchor = {
      ...posCallout,
      id: 'FCF_HORO_LMC',
      toleranceMm: 0.0025,
      modifier: 'LMC',
      datums: [{ label: 'A' }],
    };
    expect(formatPmi3DCalloutText(horoCallout, 'horology', 'mm')).toBe('⌖ | Ø 0.0025 Ⓛ | A');
    expect(formatPmi3DCalloutText(horoCallout, 'horology', 'um')).toBe('⌖ | Ø 2.5 µm Ⓛ | A');
    expect(formatPmi3DCalloutText(horoCallout, 'horology', 'in')).toBe('⌖ | Ø 0.00010" Ⓛ | A');

    // Planar flatness (no Ø, no modifier glyph, no datums) in leather profile
    const flatCallout: Pmi3DCalloutAnchor = {
      ...posCallout,
      id: 'FCF_FLAT',
      characteristic: 'flatness',
      glyph: PMI_3D_CHARACTERISTIC_GLYPHS.flatness,
      toleranceMm: 0.15,
      diameterZone: false,
      modifier: 'RFS',
      datums: [],
    };
    expect(formatPmi3DCalloutText(flatCallout, 'leather', 'mm')).toBe('⏥ | 0.15');

    // Invalid unit throws RangeError
    expect(() =>
      formatPmi3DCalloutText(flatCallout, 'machining', 'cm' as unknown as 'mm'),
    ).toThrow(RangeError);
  });

  it('verifyMbdSingleSourceParity certifies <= 1e-9 mm exact parity and detects every mismatch class', () => {
    const payload: StepAp242PmiPayload = {
      partName: 'MG3_Plate',
      precisionProfile: 'machining',
      datums: [
        { label: 'A', faceIndex: 0 },
        { label: 'B', faceIndex: 1 },
      ],
      frames: [
        {
          id: 'FCF_FLAT_A',
          characteristic: 'flatness',
          toleranceMm: 0.01,
          diameterZone: false,
          modifier: 'RFS',
          faceIndex: 0,
        },
        {
          id: 'FCF_POS_BORE',
          characteristic: 'position',
          toleranceMm: 0.025,
          diameterZone: true,
          modifier: 'MMC',
          datums: [
            { label: 'A', modifier: 'RFS' },
            { label: 'B', modifier: 'MMC' },
          ],
          faceIndex: 4,
        },
      ],
    };

    const scene = buildPmi3DAnnotationSceneFromFaces(payload, SAMPLE_FACES, BOX_80X50X12);
    const drawingFrames: readonly GdtFeatureControlFrameSpec[] = [
      {
        id: 'FCF_FLAT_A',
        viewId: 'front',
        characteristic: 'flatness',
        toleranceMm: 0.01,
        diameterZone: false,
        modifier: 'RFS',
        anchorModelMm: [0, 0],
      },
      {
        id: 'FCF_POS_BORE',
        viewId: 'top',
        characteristic: 'position',
        toleranceMm: 0.025,
        diameterZone: true,
        modifier: 'MMC',
        datums: [
          { label: 'A', modifier: 'RFS' },
          { label: 'B', modifier: 'MMC' },
        ],
        anchorModelMm: [40, 25],
      },
    ];

    const ok = verifyMbdSingleSourceParity(scene, drawingFrames, payload);
    expect(ok.passed).toBe(true);
    expect(ok.maxToleranceDriftMm).toBe(0);
    expect(ok.datumCount).toBe(2);
    expect(ok.frameCount).toBe(2);
    expect(ok.mismatches).toEqual([]);

    // 1. Tolerance drift > 1e-9 mm in D-02
    const driftedDrawing: readonly GdtFeatureControlFrameSpec[] = [
      drawingFrames[0]!,
      { ...drawingFrames[1]!, toleranceMm: 0.02500001 },
    ];
    const driftReport = verifyMbdSingleSourceParity(scene, driftedDrawing, payload, 1e-9);
    expect(driftReport.passed).toBe(false);
    expect(driftReport.maxToleranceDriftMm).toBeCloseTo(1e-8, 12);
    expect(driftReport.mismatches.some((m) => m.includes('D-02 tolerance drift'))).toBe(true);

    // 2. Tolerance drift & modifier/datum/characteristic/diameterZone mismatches in STEP & D-02
    const driftedStep: StepAp242PmiPayload = {
      ...payload,
      datums: [...payload.datums, { label: 'C', faceIndex: 2 }],
      frames: [
        payload.frames[0]!,
        {
          ...payload.frames[1]!,
          characteristic: 'perpendicularity',
          toleranceMm: 0.03,
          diameterZone: false,
          modifier: 'LMC',
          datums: [{ label: 'A', modifier: 'RFS' }],
        },
        {
          id: 'FCF_EXTRA_STEP',
          characteristic: 'parallelism',
          toleranceMm: 0.02,
          datums: [{ label: 'A' }],
        },
      ],
    };
    const badDrawing: readonly GdtFeatureControlFrameSpec[] = [
      drawingFrames[0]!,
      drawingFrames[0]!, // duplicate id
      {
        ...drawingFrames[1]!,
        characteristic: 'perpendicularity',
        diameterZone: false,
        modifier: 'RFS',
        datums: [{ label: 'B', modifier: 'RFS' }, { label: 'A', modifier: 'RFS' }],
      },
      {
        id: 'FCF_EXTRA_D02',
        viewId: 'top',
        characteristic: 'flatness',
        toleranceMm: 0.01,
        anchorModelMm: [0, 0],
      },
    ];
    const multiBad = verifyMbdSingleSourceParity(scene, badDrawing, driftedStep);
    expect(multiBad.passed).toBe(false);
    expect(multiBad.mismatches.some((m) => m.includes('Datum "C"'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('Duplicate D-02'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('D-02 characteristic mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('D-02 diameterZone mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('D-02 modifier mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('D-02 datum reference sequence mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('STEP characteristic mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('STEP diameterZone mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('STEP modifier mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('STEP datum reference sequence mismatch'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('STEP tolerance drift'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('Extra D-02 drawing frame'))).toBe(true);
    expect(multiBad.mismatches.some((m) => m.includes('Extra STEP AP242 frame'))).toBe(true);

    // 3. Missing frames & missing datum in STEP
    const emptyStep: StepAp242PmiPayload = {
      partName: 'MG3_Plate',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }],
      frames: [],
    };
    const missingReport = verifyMbdSingleSourceParity(scene, [], emptyStep);
    expect(missingReport.passed).toBe(false);
    expect(missingReport.mismatches.some((m) => m.includes('Datum "B"'))).toBe(true);
    expect(missingReport.mismatches.some((m) => m.includes('missing from D-02'))).toBe(true);
    expect(missingReport.mismatches.some((m) => m.includes('missing from STEP'))).toBe(true);

    // 4. Invalid maxDriftMm throws RangeError
    expect(() => verifyMbdSingleSourceParity(scene, drawingFrames, payload, -1e-9)).toThrow(RangeError);
    expect(() => verifyMbdSingleSourceParity(scene, drawingFrames, payload, Number.NaN)).toThrow(RangeError);
  });
});
