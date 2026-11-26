import { describe, expect, it } from 'vitest';
import { getPrecisionProfile, type PrecisionProfileId, type Vec3 } from '@sjcad/kernel';
import {
  classifyDevelopability,
  createConeFrustumInput,
  unrollAnalyticSurface,
  unrollRuledSurface,
  unrollSurface,
  type AnalyticCylinderInput,
  type AnalyticPlaneInput,
  type RuledSurfaceInput,
  type SurfaceFrame3D,
} from '../../src/unroll/index.js';

const WORLD_FRAME: SurfaceFrame3D = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  zAxis: [0, 0, 1],
};

describe('M4.2 Tier 0–2 Analytic & Developable Ruled Unrolling (U-03)', () => {
  it('U-03 analytic plane unroll preserves exact lengths, area, and trimmed interior hole', () => {
    // Tilted plane in 3D (45 deg around X)
    const invSqrt2 = Math.SQRT1_2;
    const plane: AnalyticPlaneInput = {
      kind: 'plane',
      patternId: 'tilted-panel',
      origin: [10, 20, 30],
      xAxis: [1, 0, 0],
      yAxis: [0, invSqrt2, invSqrt2],
      outerBoundaryUV: [
        { edgeId: 'e-bottom', pointsUV: [[0, 0], [120, 0]] },
        { edgeId: 'e-right', pointsUV: [[120, 0], [120, 60]] },
        { edgeId: 'e-top', pointsUV: [[120, 60], [0, 60]] },
        { edgeId: 'e-left', pointsUV: [[0, 60], [0, 0]] },
      ],
      innerHolesUV: [
        [
          { edgeId: 'h-bottom', pointsUV: [[40, 20], [80, 20]] },
          { edgeId: 'h-right', pointsUV: [[80, 20], [80, 40]] },
          { edgeId: 'h-top', pointsUV: [[80, 40], [40, 40]] },
          { edgeId: 'h-left', pointsUV: [[40, 40], [40, 20]] },
        ],
      ],
    };

    const res = unrollSurface(plane);
    expect(res.strain.developabilityClass).toBe('exact-analytic');
    expect(res.strain.algorithmUsed).toBe('analytic-plane');
    expect(res.strain.maxGaussianCurvatureDimensionless).toBe(0);
    expect(res.strain.invertedTriangleCount).toBe(0);
    // 120*60 - 40*20 = 7200 - 800 = 6400 mm^2
    expect(res.strain.area3DMm2).toBeCloseTo(6400, 9);
    expect(res.strain.area2DMm2).toBeCloseTo(6400, 9);
    expect(res.strain.areaDeltaPct).toBeLessThanOrEqual(1e-6);
    expect(res.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-6);
    expect(res.outerBoundary).toHaveLength(4);
    expect(res.innerHoles).toHaveLength(1);
    expect(res.innerHoles[0]).toHaveLength(4);
  });

  it('U-03 analytic 180 deg and 360 deg cylinder unroll (R=25, H=80 mm) vs closed form', () => {
    const R = 25;
    const H = 80;

    // 180 deg open half-cylinder
    const halfCyl: AnalyticCylinderInput = {
      kind: 'cylinder',
      radius: R,
      frame: WORLD_FRAME,
      uMin: 0,
      uMax: Math.PI,
      vMin: 0,
      vMax: H,
    };
    const halfRes = unrollSurface(halfCyl);
    const expectedHalfWidth = Math.PI * R; // 78.5398163397...
    const expectedHalfArea = expectedHalfWidth * H;

    expect(halfRes.strain.developabilityClass).toBe('exact-analytic');
    expect(halfRes.strain.algorithmUsed).toBe('analytic-cylinder');
    expect(halfRes.boundingBox2D.max[0] - halfRes.boundingBox2D.min[0]).toBeCloseTo(
      expectedHalfWidth,
      9,
    );
    expect(halfRes.boundingBox2D.max[1] - halfRes.boundingBox2D.min[1]).toBeCloseTo(H, 9);
    expect(halfRes.strain.area2DMm2).toBeCloseTo(expectedHalfArea, 9);
    expect(Math.abs(halfRes.strain.area2DMm2 - expectedHalfArea) / expectedHalfArea).toBeLessThanOrEqual(
      1e-6,
    );
    expect(halfRes.strain.areaDeltaPct).toBeLessThanOrEqual(1e-6);
    expect(halfRes.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-6);
    expect(halfRes.strain.invertedTriangleCount).toBe(0);
    expect(halfRes.outerBoundary.every((e) => !e.isSeamCut)).toBe(true);

    // 360 deg closed cylinder sleeve with deterministic twin seam pairing
    const fullCyl: AnalyticCylinderInput = {
      kind: 'cylinder',
      radius: R,
      frame: WORLD_FRAME,
      uMin: 0,
      uMax: 2 * Math.PI,
      vMin: 0,
      vMax: H,
    };
    const fullRes = unrollAnalyticSurface(fullCyl);
    const seamEdges = fullRes.outerBoundary.filter((e) => e.isSeamCut);
    expect(seamEdges).toHaveLength(2);
    expect(seamEdges[0]!.twinEdgeId).toBe(seamEdges[1]!.edgeId);
    expect(seamEdges[1]!.twinEdgeId).toBe(seamEdges[0]!.edgeId);
    expect(Math.abs(seamEdges[0]!.length2DMm - seamEdges[1]!.length2DMm)).toBeLessThanOrEqual(1e-6);
    expect(fullRes.correspondence.seamVertexPairs.length).toBeGreaterThan(0);
    expect(fullRes.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-6);
  });

  it('U-03 analytic truncated cone frustum unroll (R1=40, R2=20, H=60 mm) vs closed form', () => {
    const R1 = 40;
    const R2 = 20;
    const H = 60;
    const slantL = Math.hypot(H, R1 - R2); // 63.245553203367585 mm
    const expectedArea = Math.PI * (R1 + R2) * slantL;
    const expectedSectorAngle = 2 * Math.PI * Math.sin(Math.atan2(R1 - R2, H));

    const frustum = createConeFrustumInput({
      bottomRadiusMm: R1,
      topRadiusMm: R2,
      heightMm: H,
    });
    const res = unrollSurface(frustum);

    expect(res.strain.developabilityClass).toBe('exact-analytic');
    expect(res.strain.algorithmUsed).toBe('analytic-cone');
    expect(res.strain.invertedTriangleCount).toBe(0);
    expect(Math.abs(res.strain.area2DMm2 - expectedArea) / expectedArea).toBeLessThanOrEqual(1e-6);
    expect(res.strain.areaDeltaPct).toBeLessThanOrEqual(1e-6);
    expect(res.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-6);

    // Check twin seam cut generator lengths equal exact slant height
    const seams = res.outerBoundary.filter((e) => e.isSeamCut);
    expect(seams).toHaveLength(2);
    expect(seams[0]!.twinEdgeId).toBe(seams[1]!.edgeId);
    expect(seams[1]!.twinEdgeId).toBe(seams[0]!.edgeId);
    expect(Math.abs(seams[0]!.length2DMm - slantL)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(seams[0]!.length2DMm - seams[1]!.length2DMm)).toBeLessThanOrEqual(1e-6);

    // Verify sector angle from seam-left (theta=0) to seam-right (theta=expectedSectorAngle)
    const seamRight = res.outerBoundary.find((e) => e.edgeId === 'seam-right')!;
    const pEnd = seamRight.points[seamRight.points.length - 1]!;
    const measuredSectorAngle = Math.atan2(pEnd[1], pEnd[0]);
    expect(Math.abs(measuredSectorAngle - expectedSectorAngle)).toBeLessThanOrEqual(1e-6);
  });

  it('U-03 developable non-parallel ruled loft strip meets areaRel <= 1e-6 and edge error across horology/machining/leather profiles', () => {
    // Obliquely trimmed generalized cone strip: non-parallel 3D rails AND non-parallel rulings,
    // yet exact K === 0 (all rulings pass through apex (0, 0, 120)).
    const apex: Vec3 = [0, 0, 120];
    const alpha = Math.atan2(35, 100);
    const sinA = Math.sin(alpha);
    const cosA = Math.cos(alpha);
    const generator = (u: number): Vec3 => [sinA * Math.cos(u), sinA * Math.sin(u), -cosA];
    const sA = (u: number): number => 45 + 6 * Math.sin(u);
    const sB = (u: number): number => 95 + 10 * Math.cos(u);

    const ruledInput: RuledSurfaceInput = {
      kind: 'ruled',
      patternId: 'oblique-cone-strap',
      uMin: 0,
      uMax: Math.PI,
      railA: (u) => {
        const g = generator(u);
        const s = sA(u);
        return [apex[0] + s * g[0], apex[1] + s * g[1], apex[2] + s * g[2]];
      },
      railB: (u) => {
        const g = generator(u);
        const s = sB(u);
        return [apex[0] + s * g[0], apex[1] + s * g[1], apex[2] + s * g[2]];
      },
    };

    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];
    for (const profileId of profiles) {
      const profile = getPrecisionProfile(profileId);
      const res = unrollSurface(ruledInput, { precisionProfile: profileId });

      expect(res.strain.developabilityClass).toBe('developable-ruled');
      expect(res.strain.algorithmUsed).toBe('ruling-hinge');
      expect(res.strain.maxGaussianCurvatureDimensionless).toBeLessThan(1e-3);
      expect(res.strain.invertedTriangleCount).toBe(0);

      // Exact areaRel <= 1e-6 (areaDeltaPct <= 1e-4%)
      const areaRel =
        Math.abs(res.strain.area2DMm2 - res.strain.area3DMm2) / res.strain.area3DMm2;
      expect(areaRel).toBeLessThanOrEqual(1e-6);

      // Profile-specific edge error gate (5e-3 / 2e-2 / 5e-2 mm)
      expect(res.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(profile.unrollMaxEdgeErrorMm);

      // Per-edge report completeness
      expect(res.outerBoundary).toHaveLength(4);
      for (const edge of res.outerBoundary) {
        expect(edge.length3DMm).toBeGreaterThan(0);
        expect(edge.length2DMm).toBeGreaterThan(0);
        expect(edge.lengthErrorMm).toBeLessThanOrEqual(profile.unrollMaxEdgeErrorMm);
      }
    }
  });

  it('U-03 closed 360 deg ruled sleeve cuts deterministic twin seam with |L_a - L_b| <= 1e-6 mm', () => {
    const R = 30;
    const H = 75;
    const closedRuled: RuledSurfaceInput = {
      kind: 'ruled',
      uMin: 0,
      uMax: 2 * Math.PI,
      isClosedU: true,
      railA: (u) => [R * Math.cos(u), R * Math.sin(u), 0],
      railB: (u) => [R * Math.cos(u), R * Math.sin(u), H + 8 * Math.cos(u)],
    };

    const res = unrollRuledSurface(closedRuled, { precisionProfile: 'horology' });
    const seams = res.outerBoundary.filter((e) => e.isSeamCut);
    expect(seams).toHaveLength(2);
    expect(seams[0]!.twinEdgeId).toBe(seams[1]!.edgeId);
    expect(seams[1]!.twinEdgeId).toBe(seams[0]!.edgeId);
    expect(Math.abs(seams[0]!.length2DMm - seams[1]!.length2DMm)).toBeLessThanOrEqual(1e-6);
    expect(res.correspondence.seamVertexPairs).toHaveLength(2);
    expect(res.strain.invertedTriangleCount).toBe(0);
    expect(res.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(5e-3);
  });

  it('Tier 0 classifier distinguishes twisted doubly-curved ruled surface from developable ruled surface', () => {
    // Hyperbolic paraboloid (warped saddle ruled surface: K < 0 everywhere)
    const warped: RuledSurfaceInput = {
      kind: 'ruled',
      uMin: -40,
      uMax: 40,
      railA: (u) => [u, -40, -0.01 * u * 40],
      railB: (u) => [u, 40, 0.01 * u * 40],
    };
    const cls = classifyDevelopability(warped);
    expect(cls.developabilityClass).toBe('doubly-curved');
    expect(cls.maxGaussianCurvatureDimensionless).toBeGreaterThan(1e-3);
  });
});
