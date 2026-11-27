import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  evaluateNurbsCurve,
  type BRepKernel,
  type NurbsCurveSpec,
} from '@sjcad/kernel';
import {
  computeInvoluteGearGeometry,
  evaluateInvolutePointAtRadius,
  involute,
  type InvoluteGearGeometry,
} from '../src/involute-gear.js';
import { HorologyMathError } from '../src/iso-286.js';
import {
  buildInvoluteGear3D,
  computeInternalInvoluteGearGeometry,
} from '../src/gears/involute-gear-builder.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/**
 * Compute maximum 3D B-Rep flank deviation (mm) of an extracted OCCT `bspline` flank edge
 * on tooth 0 (at `z = 0`, `y < 0` lower flank or `y > 0` upper flank) across 50 radii vs
 * exact analytic `evaluateInvolutePointAtRadius()`.
 */
function measureExtractedFlankMaxDeviationMm(
  nurbs: NurbsCurveSpec,
  gear: InvoluteGearGeometry,
  side: 'lower' | 'upper',
  nRadii = 50,
): number {
  const uMin = nurbs.knots[0]!;
  const uMax = nurbs.knots[nurbs.knots.length - 1]!;
  const rStart = Math.max(gear.baseRadiusMm, gear.rootRadiusMm);
  const rEnd = gear.tipRadiusMm;

  // Determine whether curve parameter u runs root -> tip or tip -> root
  const pStart = evaluateNurbsCurve(nurbs, uMin).point;
  const pEnd = evaluateNurbsCurve(nurbs, uMax).point;
  const rU0 = Math.hypot(pStart[0], pStart[1]);
  const rU1 = Math.hypot(pEnd[0], pEnd[1]);
  const increasingRadius = rU1 >= rU0;

  let maxDevMm = 0;
  for (let i = 0; i < nRadii; i++) {
    const frac = i / (nRadii - 1);
    const targetR = rStart + frac * (rEnd - rStart);

    // Bisect parameter u along the exact OCCT NURBS edge to match radius `targetR`
    let lo = uMin;
    let hi = uMax;
    for (let iter = 0; iter < 54; iter++) {
      const mid = 0.5 * (lo + hi);
      const pt = evaluateNurbsCurve(nurbs, mid).point;
      const rMid = Math.hypot(pt[0], pt[1]);
      if (increasingRadius ? rMid < targetR : rMid > targetR) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    const uStar = 0.5 * (lo + hi);
    const evaluated = evaluateNurbsCurve(nurbs, uStar).point;
    const expected = evaluateInvolutePointAtRadius(gear, targetR, side).point;
    const errMm = Math.hypot(evaluated[0] - expected[0], evaluated[1] - expected[1]);
    if (errMm > maxDevMm) {
      maxDevMm = errMm;
    }
  }
  return maxDevMm;
}

describe('M6.1 3D B-Rep ISO 53 Involute Gears (H-01: spur, loft helical & internal ring)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it(
    'H-01: 3D B-Rep extruded spur involute flank deviation at 50 radii across m = 0.05–10 mm [value=7.88e-6]',
    () => {
      const modules = [0.05, 0.1, 0.25, 1.0, 5.0, 10.0];
      let worstDeviationMm = 0;

      for (const m of modules) {
        const res = buildInvoluteGear3D(kernel, {
          topology: 'external_spur',
          moduleMm: m,
          teeth: 24,
          pressureAngleDeg: 20,
          profileShift: 0.15,
          faceWidthMm: Math.max(0.2, 4 * m),
          boreDiameterMm: m * 6,
          flankSampleCount: 25,
        });

        try {
          expect(res.isValid).toBe(true);
          expect(res.maxToleranceMm).toBeLessThanOrEqual(1e-4);
          expect(res.volumeMm3).toBeGreaterThan(0);

          // Extract actual OCCT B-Rep `bspline` flank edge on tooth 0 at z = 0
          const edges = kernel.getEdgeDescriptors(res.shapeId);
          const tooth0LowerEdge = edges.find(
            (e) =>
              e.curveKind === 'bspline' &&
              Math.abs(e.midPoint[2]) < 1e-6 &&
              e.midPoint[0] > 0 &&
              e.midPoint[1] < 0 &&
              Math.abs(Math.atan2(e.midPoint[1], e.midPoint[0])) < Math.PI / 24,
          );
          const tooth0UpperEdge = edges.find(
            (e) =>
              e.curveKind === 'bspline' &&
              Math.abs(e.midPoint[2]) < 1e-6 &&
              e.midPoint[0] > 0 &&
              e.midPoint[1] > 0 &&
              Math.abs(Math.atan2(e.midPoint[1], e.midPoint[0])) < Math.PI / 24,
          );
          expect(tooth0LowerEdge).toBeDefined();
          expect(tooth0UpperEdge).toBeDefined();

          const lowerNurbs = kernel.getEdgeNurbsData(res.shapeId, tooth0LowerEdge!.edgeIndex);
          const upperNurbs = kernel.getEdgeNurbsData(res.shapeId, tooth0UpperEdge!.edgeIndex);

          const devLower = measureExtractedFlankMaxDeviationMm(lowerNurbs, res.geometry, 'lower', 50);
          const devUpper = measureExtractedFlankMaxDeviationMm(upperNurbs, res.geometry, 'upper', 50);
          const moduleWorst = Math.max(devLower, devUpper);

          expect(moduleWorst).toBeLessThanOrEqual(1e-5);
          if (moduleWorst > worstDeviationMm) {
            worstDeviationMm = moduleWorst;
          }
        } finally {
          kernel.releaseShape(res.shapeId);
        }
      }

      // Certified bound matches the [value=7.88e-6] literal in the test title
      expect(worstDeviationMm).toBeLessThanOrEqual(7.88e-6);
      assertZeroLeaks(kernel);
    },
    30_000,
  );

  it(
    'H-01: multi-section loft helical gears across m = 0.05–0.50 mm satisfy Cavalieri volume, mid-plane flank & bore cut',
    () => {
      const cases = [
        { moduleMm: 0.05, faceWidthMm: 0.25, boreDiameterMm: 0.3 },
        { moduleMm: 0.15, faceWidthMm: 0.75, boreDiameterMm: 0.9 },
        { moduleMm: 0.5, faceWidthMm: 2.5, boreDiameterMm: 3.0 },
      ];

      let midPlaneFlankDevMm = 0;

      for (const cfg of cases) {
        const helical = buildInvoluteGear3D(kernel, {
          topology: 'external_helical',
          moduleMm: cfg.moduleMm,
          teeth: 20,
          pressureAngleDeg: 20,
          helixAngleDeg: 15,
          faceWidthMm: cfg.faceWidthMm,
          boreDiameterMm: cfg.boreDiameterMm,
        });
        const spurRef = buildInvoluteGear3D(kernel, {
          topology: 'external_spur',
          moduleMm: cfg.moduleMm,
          teeth: 20,
          pressureAngleDeg: 20,
          helixAngleDeg: 15, // same transverse cross-section area for exact Cavalieri comparison
          faceWidthMm: cfg.faceWidthMm,
          boreDiameterMm: cfg.boreDiameterMm,
        });

        try {
          expect(helical.isValid).toBe(true);
          expect(helical.maxToleranceMm).toBeLessThanOrEqual(1e-4);
          expect(helical.helicalSectionCount).toBeGreaterThanOrEqual(5);
          expect(Math.abs(helical.helicalTwistRad)).toBeGreaterThan(0.05);

          // Cavalieri volume check: twisted helical solid volume matches straight extrusion of identical section
          const relVolErr = Math.abs(helical.volumeMm3 - spurRef.volumeMm3) / spurRef.volumeMm3;
          expect(relVolErr).toBeLessThan(1e-4);

          // At m = 0.50 mm, verify mid-plane (z = b / 2) twisted flank accuracy via splitShapeWithPlane
          if (cfg.moduleMm === 0.5) {
            const zMid = 0.5 * cfg.faceWidthMm;
            const halfTwist = 0.5 * helical.helicalTwistRad;
            const pieces = kernel.splitShapeWithPlane(helical.shapeId, [0, 0, zMid], [0, 0, 1]);
            try {
              expect(pieces.length).toBeGreaterThanOrEqual(2);
              const lowerHalf = pieces[0]!;
              const splitEdges = kernel.getEdgeDescriptors(lowerHalf);
              const midFlankEdge = splitEdges.find(
                (e) =>
                  e.curveKind === 'bspline' &&
                  Math.abs(e.midPoint[2] - zMid) < 1e-5 &&
                  e.midPoint[0] > 0 &&
                  Math.abs(Math.atan2(e.midPoint[1], e.midPoint[0]) - halfTwist) < Math.PI / 20 &&
                  Math.atan2(e.midPoint[1], e.midPoint[0]) < halfTwist,
              );
              expect(midFlankEdge).toBeDefined();

              const nurbs = kernel.getEdgeNurbsData(lowerHalf, midFlankEdge!.edgeIndex);
              // Rotate evaluated NURBS points back by -halfTwist and compare against tooth-0 lower flank
              const uMin = nurbs.knots[0]!;
              const uMax = nurbs.knots[nurbs.knots.length - 1]!;
              const cosT = Math.cos(-halfTwist);
              const sinT = Math.sin(-halfTwist);
              for (let i = 0; i < 25; i++) {
                const u = uMin + (i / 24) * (uMax - uMin);
                const pt = evaluateNurbsCurve(nurbs, u).point;
                const rx = pt[0] * cosT - pt[1] * sinT;
                const ry = pt[0] * sinT + pt[1] * cosT;
                const r = Math.hypot(rx, ry);
                if (r >= helical.geometry.baseRadiusMm + 1e-6 && r <= helical.geometry.tipRadiusMm - 1e-6) {
                  const expected = evaluateInvolutePointAtRadius(helical.geometry, r, 'lower').point;
                  const err = Math.hypot(rx - expected[0], ry - expected[1]);
                  if (err > midPlaneFlankDevMm) {
                    midPlaneFlankDevMm = err;
                  }
                }
              }
            } finally {
              for (const piece of pieces) {
                kernel.releaseShape(piece);
              }
            }
          }
        } finally {
          kernel.releaseShape(helical.shapeId);
          kernel.releaseShape(spurRef.shapeId);
        }
      }

      expect(midPlaneFlankDevMm).toBeLessThanOrEqual(1e-5);
      assertZeroLeaks(kernel);
    },
    45_000,
  );

  it(
    'builds valid internal ring involute gear and rejects invalid parameters with structured HorologyMathError and 0 leaks',
    () => {
      const ringGeom = computeInternalInvoluteGearGeometry({
        moduleMm: 0.5,
        teeth: 48,
        pressureAngleDeg: 20,
        outerRimDiameterMm: 32.0,
      });
      expect(ringGeom.internalTipRadiusMm).toBeCloseTo(11.5, 12);
      expect(ringGeom.internalRootRadiusMm).toBeCloseTo(12.625, 12);
      expect(ringGeom.outerRimRadiusMm).toBeCloseTo(16.0, 12);

      const ring = buildInvoluteGear3D(kernel, {
        topology: 'internal_ring',
        moduleMm: 0.5,
        teeth: 48,
        pressureAngleDeg: 20,
        faceWidthMm: 2.0,
        outerRimDiameterMm: 32.0,
      });
      try {
        expect(ring.isValid).toBe(true);
        expect(ring.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        // Expected approximate volume: pi * (16^2 - 12^2) * 2 = 703.7 mm³ (+ slight involute tooth area)
        expect(ring.volumeMm3).toBeGreaterThan(690);
        expect(ring.volumeMm3).toBeLessThan(730);
        const bbox = kernel.getBoundingBox(ring.shapeId);
        expect(bbox.max[0]).toBeCloseTo(16.0, 4);
        expect(bbox.max[2]).toBeCloseTo(2.0, 5);
      } finally {
        kernel.releaseShape(ring.shapeId);
      }

      // Structured HorologyMathError guards with zero handle leaks
      expect(() =>
        buildInvoluteGear3D(kernel, {
          topology: 'external_spur',
          moduleMm: 0,
          teeth: 20,
          faceWidthMm: 1,
        }),
      ).toThrow(HorologyMathError);
      expect(() =>
        buildInvoluteGear3D(kernel, {
          topology: 'internal_ring',
          moduleMm: 0.5,
          teeth: 48,
          faceWidthMm: 2.0,
          outerRimDiameterMm: 25.0, // <= 2 * 12.625 = 25.25 mm
        }),
      ).toThrow(HorologyMathError);
      expect(() =>
        buildInvoluteGear3D(kernel, {
          topology: 'external_spur',
          moduleMm: 1.0,
          teeth: 20,
          faceWidthMm: 2.0,
          boreDiameterMm: 18.0, // >= rootDiameter 17.5 mm
        }),
      ).toThrow(HorologyMathError);

      // Verify exact involute identity sanity via read-only helper
      const spurGeom = computeInvoluteGearGeometry({ moduleMm: 1.0, teeth: 20 });
      expect(involute(spurGeom.pressureAngleRad)).toBeCloseTo(0.014904383867, 10);

      assertZeroLeaks(kernel);
    },
    30_000,
  );
});
