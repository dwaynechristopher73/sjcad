import { afterEach, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import type {
  BRepKernel,
  NurbsCurveSpec,
  NurbsSurfaceSpec,
  ShapeId,
  Vec3,
} from '../src/port/brep-kernel.js';
import {
  createBoundarySurface,
  createFillSurface,
  createLoftedSurface,
  createNetworkSurface,
  createRuledSurface,
  createSweptSurface,
  elevateCurveDegree,
  elevateSurfaceDegree,
  evaluateNurbsCurve,
  evaluateNurbsSurface,
  extendSurface,
  insertCurveKnot,
  insertSurfaceKnot,
  interpolateNurbsCurve3D,
  knitSurfaces,
  offsetSurface,
  projectPointToNurbsSurfaceUV,
  reconstructMeshUVs,
  SurfacingError,
  thickenSurface,
  trimSurface,
  untrimSurface,
} from '../src/surfacing/index.js';
import { TopologyOperationError } from '../src/topology/topology-naming.js';

function makeBicubicBumpSpec(heightMm = 6, spanMm = 30): NurbsSurfaceSpec {
  const poles: Vec3[][] = [];
  const step = spanMm / 3;
  for (let i = 0; i < 4; i++) {
    const row: Vec3[] = [];
    for (let j = 0; j < 4; j++) {
      const z = (i === 1 || i === 2) && (j === 1 || j === 2) ? heightMm : 0;
      row.push([i * step, j * step, z]);
    }
    poles.push(row);
  }
  return {
    degreeU: 3,
    degreeV: 3,
    poles,
    knotsU: [0, 1],
    knotsV: [0, 1],
    multiplicitiesU: [4, 4],
    multiplicitiesV: [4, 4],
    periodicU: false,
    periodicV: false,
  };
}

describe('M4.1 NURBS Surfacing Core, Gordon NetworkSrf & ADR 006 Offset Spike', () => {
  let kernel: BRepKernel | null = null;

  async function getKernel(): Promise<BRepKernel> {
    if (kernel === null) {
      kernel = await createOcctWasmKernel();
    }
    return kernel;
  }

  afterEach(() => {
    if (kernel !== null) {
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });

  // -------------------------------------------------------------------------
  // 1. Pure-TS Cox-de Boor Rational NURBS Curve & Surface Evaluator
  // -------------------------------------------------------------------------

  it('evaluates exact rational quarter-circle NURBS arc D0/D1/D2 and curvature to < 1e-12', () => {
    const r = 12.5;
    const wMid = Math.SQRT1_2;
    const quarterCircle: NurbsCurveSpec = {
      degree: 2,
      poles: [
        [r, 0, 0],
        [r, r, 0],
        [0, r, 0],
      ],
      weights: [1, wMid, 1],
      knots: [0, 1],
      multiplicities: [3, 3],
      periodic: false,
    };

    for (const t of [0, 0.2, 0.5, 0.8, 1]) {
      const ev = evaluateNurbsCurve(quarterCircle, t);
      const rad = Math.hypot(ev.point[0], ev.point[1]);
      expect(Math.abs(rad - r)).toBeLessThan(1e-12);
      expect(Math.abs(ev.point[2])).toBeLessThan(1e-12);
      // Tangent orthogonal to radius
      const radialDotTan = ev.point[0] * ev.tangent[0] + ev.point[1] * ev.tangent[1];
      expect(Math.abs(radialDotTan)).toBeLessThan(1e-12);
      // Exact curvature 1/R
      expect(Math.abs(ev.curvature - 1 / r)).toBeLessThan(1e-12);
      expect(Math.abs(ev.radiusOfCurvature - r)).toBeLessThan(1e-11);
    }

    // Verify knot insertion & degree elevation preserve curve geometry to machine precision.
    const inserted = insertCurveKnot(quarterCircle, 0.5, 1);
    const elevated = elevateCurveDegree(inserted, 1);
    expect(elevated.degree).toBe(3);
    for (const t of [0.1, 0.35, 0.65, 0.9]) {
      const a = evaluateNurbsCurve(quarterCircle, t);
      const b = evaluateNurbsCurve(elevated, t);
      expect(
        Math.hypot(a.point[0] - b.point[0], a.point[1] - b.point[1], a.point[2] - b.point[2]),
      ).toBeLessThan(1e-11);
      expect(Math.abs(a.curvature - b.curvature)).toBeLessThan(1e-11);
    }
  });

  it('evaluates tensor-product NURBS surface D0/D1/D2, fundamental forms, curvatures, UV projection, and mesh UV recovery', async () => {
    const k = await getKernel();
    const spec = makeBicubicBumpSpec(6, 30);

    // At center (0.5, 0.5) of symmetric bump: z = 9/16 * 6 = 3.375, normal = +Z, k1 = k2 = -0.03
    const centerEv = evaluateNurbsSurface(spec, 0.5, 0.5);
    expect(centerEv.point[0]).toBeCloseTo(15, 10);
    expect(centerEv.point[1]).toBeCloseTo(15, 10);
    expect(centerEv.point[2]).toBeCloseTo(3.375, 10);
    expect(centerEv.normal[0]).toBeCloseTo(0, 10);
    expect(centerEv.normal[1]).toBeCloseTo(0, 10);
    expect(centerEv.normal[2]).toBeCloseTo(1, 10);
    expect(centerEv.meanCurvature).toBeCloseTo(-0.03, 10);
    expect(centerEv.gaussianCurvature).toBeCloseTo(0.0009, 10);
    expect(centerEv.minCurvature).toBeCloseTo(-0.03, 10);
    expect(centerEv.maxCurvature).toBeCloseTo(-0.03, 10);

    // Check D1/D2 against central finite differences at an asymmetric interior point.
    const u0 = 0.37;
    const v0 = 0.61;
    const ev = evaluateNurbsSurface(spec, u0, v0);
    const h = 1e-6;
    const pUp = evaluateNurbsSurface(spec, u0 + h, v0).point;
    const pUm = evaluateNurbsSurface(spec, u0 - h, v0).point;
    const pVp = evaluateNurbsSurface(spec, u0, v0 + h).point;
    const pVm = evaluateNurbsSurface(spec, u0, v0 - h).point;
    for (let axis = 0; axis < 3; axis++) {
      expect(Math.abs(ev.du[axis]! - (pUp[axis]! - pUm[axis]!) / (2 * h))).toBeLessThan(1e-7);
      expect(Math.abs(ev.dv[axis]! - (pVp[axis]! - pVm[axis]!) / (2 * h))).toBeLessThan(1e-7);
    }

    // Closest-point Newton UV projection recovers exact (u0, v0).
    const proj = projectPointToNurbsSurfaceUV(spec, ev.point);
    expect(proj.converged).toBe(true);
    expect(proj.distanceMm).toBeLessThan(1e-8);
    expect(Math.abs(proj.u - u0)).toBeLessThan(1e-7);
    expect(Math.abs(proj.v - v0)).toBeLessThan(1e-7);

    // Surface knot insertion & degree elevation preserve geometry exactly.
    const refined = elevateSurfaceDegree(insertSurfaceKnot(spec, 'U', 0.5, 1), 'V', 1);
    const refEv = evaluateNurbsSurface(refined, u0, v0);
    expect(
      Math.hypot(
        ev.point[0] - refEv.point[0],
        ev.point[1] - refEv.point[1],
        ev.point[2] - refEv.point[2],
      ),
    ).toBeLessThan(1e-11);

    // Reconstruct mesh UVs on OCCT NURBS face and check every vertex maps back onto surface.
    const faceId = k.createNurbsSurfaceShape(spec);
    try {
      const mesh = k.tessellate(faceId, { linearDeflection: 0.2, angularDeflection: 0.3 });
      const uvs = reconstructMeshUVs(k, faceId, mesh, 0);
      expect(uvs.length).toBe(mesh.vertexCount * 2);
      for (let i = 0; i < mesh.vertexCount; i++) {
        const u = uvs[i * 2]!;
        const v = uvs[i * 2 + 1]!;
        expect(u).toBeGreaterThanOrEqual(-1e-4);
        expect(u).toBeLessThanOrEqual(1 + 1e-4);
        expect(v).toBeGreaterThanOrEqual(-1e-4);
        expect(v).toBeLessThanOrEqual(1 + 1e-4);
        const surfPt = evaluateNurbsSurface(spec, u, v).point;
        const d = Math.hypot(
          surfPt[0] - mesh.positions[i * 3]!,
          surfPt[1] - mesh.positions[i * 3 + 1]!,
          surfPt[2] - mesh.positions[i * 3 + 2]!,
        );
        expect(d).toBeLessThan(1e-4);
      }
    } finally {
      k.releaseShape(faceId);
    }
  });

  // -------------------------------------------------------------------------
  // 2. ADR 006 Empirical `occt.offset()` Open-Face Spike Verification
  // -------------------------------------------------------------------------

  it('ADR 006 spike: offsetOpenFaceShape succeeds on open planar, cylindrical, and freeform NURBS faces with 0 leaks and rejects collapsing offsets', async () => {
    const k = await getKernel();
    const temps: ShapeId[] = [];
    try {
      // Planar open face (20 x 10 on Z=0)
      const planeSpec: NurbsSurfaceSpec = {
        degreeU: 1,
        degreeV: 1,
        poles: [
          [
            [0, 0, 0],
            [0, 10, 0],
          ],
          [
            [20, 0, 0],
            [20, 10, 0],
          ],
        ],
        knotsU: [0, 1],
        knotsV: [0, 1],
        multiplicitiesU: [2, 2],
        multiplicitiesV: [2, 2],
      };
      const planeFace = k.createNurbsSurfaceShape(planeSpec);
      temps.push(planeFace);
      const planeOff = offsetSurface(k, planeFace, 2.5, 1e-3);
      temps.push(planeOff);
      expect(k.isValidShape(planeOff)).toBe(true);
      expect(k.getSurfaceArea(planeOff)).toBeCloseTo(200, 4);
      const planeOffBox = k.getBoundingBox(planeOff);
      expect(planeOffBox.min[2]).toBeCloseTo(2.5, 4);
      expect(planeOffBox.max[2]).toBeCloseTo(2.5, 4);

      // Cylindrical open face (R=10, H=20 -> offset +2 => R=12, area=2*pi*12*20)
      const cylSolid = k.createCylinder({ radius: 10, height: 20 });
      temps.push(cylSolid);
      const cylDescs = k.getFaceDescriptors(cylSolid);
      const cylFaceIdx = cylDescs.find((d) => d.surfaceKind === 'cylinder')!.faceIndex;
      const cylFace = k.extractFaceShape(cylSolid, cylFaceIdx);
      temps.push(cylFace);

      const cylOffPlus = offsetSurface(k, cylFace, 2.0, 1e-3);
      temps.push(cylOffPlus);
      expect(k.isValidShape(cylOffPlus)).toBe(true);
      expect(k.getSurfaceArea(cylOffPlus)).toBeCloseTo(2 * Math.PI * 12 * 20, 2);

      const cylOffMinus = offsetSurface(k, cylFace, -2.0, 1e-3);
      temps.push(cylOffMinus);
      expect(k.isValidShape(cylOffMinus)).toBe(true);
      expect(k.getSurfaceArea(cylOffMinus)).toBeCloseTo(2 * Math.PI * 8 * 20, 2);

      // Diagnostic trap: collapsing inward offset (-12 on R=10) throws structured error with 0 leaks.
      const beforeFailCount = k.getActiveShapeCount();
      expect(() => offsetSurface(k, cylFace, -12.0, 1e-3)).toThrow(TopologyOperationError);
      expect(k.getActiveShapeCount()).toBe(beforeFailCount);

      // Freeform bicubic NURBS open face (+2 mm & -2 mm)
      const nurbsFace = k.createNurbsSurfaceShape(makeBicubicBumpSpec(6, 30));
      temps.push(nurbsFace);
      const nurbsOffPlus = offsetSurface(k, nurbsFace, 2.0, 1e-3);
      temps.push(nurbsOffPlus);
      expect(k.isValidShape(nurbsOffPlus)).toBe(true);
      const nBox = k.getBoundingBox(nurbsOffPlus);
      expect(nBox.max[2]).toBeCloseTo(5.375, 2);

      const nurbsOffMinus = offsetSurface(k, nurbsFace, -2.0, 1e-3);
      temps.push(nurbsOffMinus);
      expect(k.isValidShape(nurbsOffMinus)).toBe(true);
      const nBoxM = k.getBoundingBox(nurbsOffMinus);
      expect(nBoxM.max[2]).toBeCloseTo(1.375, 2);
    } finally {
      for (const id of temps) {
        k.releaseShape(id);
      }
    }
  });

  // -------------------------------------------------------------------------
  // 3. Gordon NetworkSrf, Ruled/Loft/Sweep/Fill, Knit, Thicken, Trim/Untrim/Extend
  // -------------------------------------------------------------------------

  it('builds Gordon NetworkSrf interpolating a 3x3 curved U/V curve network to < 1e-8 mm and rejects incompatible networks', async () => {
    const k = await getKernel();

    // Exact analytic surface z(x, y) = 4*sin(pi*x/20)*sin(pi*y/20) + 0.01*x*y sampled onto 3 U-curves & 3 V-curves.
    const zFn = (u: number, v: number): number =>
      4 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + 2 * (u - 0.5) * (v - 0.5);

    const uCurveVs = [0, 0.5, 1];
    const vCurveUs = [0, 0.5, 1];
    const sampleParams = [0, 0.25, 0.5, 0.75, 1];

    const uCurves: NurbsCurveSpec[] = uCurveVs.map((v) =>
      interpolateNurbsCurve3D(
        sampleParams.map((u): Vec3 => [u * 20, v * 20, zFn(u, v)]),
        { degree: 3, parameters: sampleParams },
      ),
    );
    const vCurves: NurbsCurveSpec[] = vCurveUs.map((u) =>
      interpolateNurbsCurve3D(
        sampleParams.map((v): Vec3 => [u * 20, v * 20, zFn(u, v)]),
        { degree: 3, parameters: sampleParams },
      ),
    );

    const netRes = createNetworkSurface(k, uCurves, vCurves, {
      uParams: vCurveUs,
      vParams: uCurveVs,
      compatibilityToleranceMm: 1e-3,
    });
    try {
      expect(netRes.maxNetworkGapMm).toBeLessThan(1e-9);
      expect(k.isValidShape(netRes.shapeId)).toBe(true);
      expect(k.getSurfaceArea(netRes.shapeId)).toBeGreaterThan(400);

      // Verify the Gordon surface interpolates EVERY input U-curve and V-curve across interior points!
      for (let j = 0; j < uCurves.length; j++) {
        const vj = uCurveVs[j]!;
        for (const u of [0, 0.15, 0.35, 0.65, 0.85, 1]) {
          const pCurve = evaluateNurbsCurve(uCurves[j]!, u).point;
          const pSurf = evaluateNurbsSurface(netRes.nurbs, u, vj).point;
          const err = Math.hypot(
            pCurve[0] - pSurf[0],
            pCurve[1] - pSurf[1],
            pCurve[2] - pSurf[2],
          );
          expect(err).toBeLessThan(1e-8);
        }
      }
      for (let i = 0; i < vCurves.length; i++) {
        const ui = vCurveUs[i]!;
        for (const v of [0, 0.15, 0.35, 0.65, 0.85, 1]) {
          const pCurve = evaluateNurbsCurve(vCurves[i]!, v).point;
          const pSurf = evaluateNurbsSurface(netRes.nurbs, ui, v).point;
          const err = Math.hypot(
            pCurve[0] - pSurf[0],
            pCurve[1] - pSurf[1],
            pCurve[2] - pSurf[2],
          );
          expect(err).toBeLessThan(1e-8);
        }
      }
    } finally {
      k.releaseShape(netRes.shapeId);
    }

    // Diagnostic trap: shifting one U-curve in Z by 2 mm triggers INCOMPATIBLE_NETWORK with 0 leaks.
    const brokenUCurve: NurbsCurveSpec = {
      ...uCurves[1]!,
      poles: uCurves[1]!.poles.map((p): Vec3 => [p[0], p[1], p[2] + 2.0]),
    };
    expect(() =>
      createNetworkSurface(k, [uCurves[0]!, brokenUCurve, uCurves[2]!], vCurves, {
        compatibilityToleranceMm: 0.05,
      }),
    ).toThrow(SurfacingError);
  });

  it('builds ruled, lofted, 1-rail/2-rail swept, boundary/fill, knitted, thickened, and composed trim/untrim/extend surfaces with 0 leaks', async () => {
    const k = await getKernel();
    const temps: ShapeId[] = [];
    try {
      // Ruled & smooth lofted open surfaces
      const c0 = k.createInterpolatedCurveShape([
        [0, 0, 0],
        [10, 0, 2],
        [20, 0, 0],
      ]);
      const c1 = k.createInterpolatedCurveShape([
        [0, 10, 1],
        [10, 10, 4],
        [20, 10, 1],
      ]);
      const c2 = k.createInterpolatedCurveShape([
        [0, 20, 0],
        [10, 20, 2],
        [20, 20, 0],
      ]);
      temps.push(c0, c1, c2);

      const ruled = createRuledSurface(k, c0, c1);
      const lofted = createLoftedSurface(k, [c0, c1, c2], { isSolid: false, ruled: false });
      temps.push(ruled, lofted);
      expect(k.isValidShape(ruled)).toBe(true);
      expect(k.isValidShape(lofted)).toBe(true);
      expect(k.getSurfaceArea(lofted)).toBeGreaterThan(k.getSurfaceArea(ruled));

      // 1-rail and 2-rail swept surface
      const prof = k.createBezierEdgeShape([
        [0, 0, 0],
        [0, 5, 2],
        [0, 10, 0],
      ]);
      const rail1 = k.createInterpolatedCurveShape([
        [0, 0, 0],
        [10, 0, 0],
        [20, 0, 0],
      ]);
      const rail2 = k.createInterpolatedCurveShape([
        [0, 10, 0],
        [10, 13, 0],
        [20, 10, 0],
      ]);
      temps.push(prof, rail1, rail2);

      const sweep1 = createSweptSurface(k, prof, rail1, { mode: 'fixed' });
      temps.push(sweep1);
      const sweep2 = createSweptSurface(k, prof, rail1, {
        mode: 'auxiliary',
        auxRailWireId: rail2,
        guideContact: 'contactOnBorder',
        withContact: true,
        curvilinearEquivalence: true,
      });
      temps.push(sweep2);
      expect(k.isValidShape(sweep1)).toBe(true);
      expect(k.isValidShape(sweep2)).toBe(true);
      expect(k.getSurfaceArea(sweep2)).toBeGreaterThan(k.getSurfaceArea(sweep1));

      // 4-sided fill / boundary surface with interior point
      const b0 = k.createInterpolatedCurveShape([
        [0, 0, 0],
        [10, 0, 0],
      ]);
      const b1 = k.createInterpolatedCurveShape([
        [10, 0, 0],
        [10, 10, 0],
      ]);
      const b2 = k.createInterpolatedCurveShape([
        [10, 10, 0],
        [0, 10, 0],
      ]);
      const b3 = k.createInterpolatedCurveShape([
        [0, 10, 0],
        [0, 0, 0],
      ]);
      temps.push(b0, b1, b2, b3);
      const filled = createBoundarySurface(
        k,
        [{ edgeShapeId: b0 }, { edgeShapeId: b1 }, { edgeShapeId: b2 }, { edgeShapeId: b3 }],
        { interiorPoints: [[5, 5, 3]] },
      );
      temps.push(filled);
      expect(k.isValidShape(filled)).toBe(true);
      expect(k.getSurfaceArea(filled)).toBeGreaterThan(105);

      // Knit 6 box faces into a solidified watertight solid + thicken open NURBS face
      const refBox = k.createBox({ width: 10, depth: 10, height: 10 });
      temps.push(refBox);
      const boxFaces: ShapeId[] = [];
      for (let i = 0; i < 6; i++) {
        const f = k.extractFaceShape(refBox, i);
        boxFaces.push(f);
        temps.push(f);
      }
      const knittedSolid = knitSurfaces(k, boxFaces, { toleranceMm: 1e-3, solidify: true });
      temps.push(knittedSolid);
      expect(k.isValidShape(knittedSolid)).toBe(true);
      expect(k.getVolume(knittedSolid)).toBeCloseTo(1000, 3);

      const bumpFace = k.createNurbsSurfaceShape(makeBicubicBumpSpec(4, 30));
      temps.push(bumpFace);
      const thickened = thickenSurface(k, bumpFace, 2.0, 1e-3);
      temps.push(thickened);
      expect(k.isValidShape(thickened)).toBe(true);
      expect(k.getVolume(thickened)).toBeGreaterThan(1500);

      // Composed trim (innerLoop) + untrim (removeHoles & fullSurface) on NURBS face
      const origArea = k.getSurfaceArea(bumpFace);
      const holePts: Vec3[] = [];
      for (let idx = 0; idx < 12; idx++) {
        const ang = (2 * Math.PI * idx) / 12;
        holePts.push(
          k.getFacePointOnSurface(bumpFace, 0.5 + 0.2 * Math.cos(ang), 0.5 + 0.2 * Math.sin(ang)),
        );
      }
      const trimmedHole = trimSurface(k, bumpFace, {
        mode: 'innerLoop',
        loopPoints: holePts,
        toleranceMm: 1e-2,
      });
      temps.push(trimmedHole);
      expect(k.isValidShape(trimmedHole)).toBe(true);
      expect(k.getSurfaceArea(trimmedHole)).toBeLessThan(origArea - 50);

      const untrimmedHoles = untrimSurface(k, trimmedHole, { mode: 'removeHoles', holeIndices: [0] });
      const untrimmedFull = untrimSurface(k, trimmedHole, { mode: 'fullSurface' });
      temps.push(untrimmedHoles, untrimmedFull);
      expect(k.getSurfaceArea(untrimmedHoles)).toBeCloseTo(origArea, 2);
      expect(k.getSurfaceArea(untrimmedFull)).toBeCloseTo(origArea, 2);

      // Composed trim (split) with keepPoint on NURBS face
      const cutterSpec: NurbsSurfaceSpec = {
        degreeU: 1,
        degreeV: 1,
        poles: [
          [
            [15, -5, -5],
            [15, 35, -5],
          ],
          [
            [15, -5, 15],
            [15, 35, 15],
          ],
        ],
        knotsU: [0, 1],
        knotsV: [0, 1],
        multiplicitiesU: [2, 2],
        multiplicitiesV: [2, 2],
      };
      const cutter = k.createNurbsSurfaceShape(cutterSpec);
      temps.push(cutter);
      const trimmedSplit = trimSurface(k, bumpFace, {
        mode: 'split',
        toolShapeIds: [cutter],
        keepPoint: [5, 15, 1],
      });
      temps.push(trimmedSplit);
      expect(k.isValidShape(trimmedSplit)).toBe(true);
      expect(k.getSurfaceArea(trimmedSplit)).toBeCloseTo(origArea * 0.5, 1);
      expect(k.getBoundingBox(trimmedSplit).max[0]).toBeCloseTo(15, 2);

      // Composed extendSurface along uMax with G2 continuity
      const extRes = extendSurface(k, bumpFace, {
        boundary: 'uMax',
        distanceMm: 10,
        continuity: 'G2',
      });
      temps.push(extRes.shapeId);
      expect(k.isValidShape(extRes.shapeId)).toBe(true);
      expect(k.getSurfaceArea(extRes.shapeId)).toBeGreaterThan(origArea + 200);
      expect(k.getBoundingBox(extRes.shapeId).max[0]).toBeGreaterThan(38);
    } finally {
      for (const id of temps) {
        k.releaseShape(id);
      }
    }
  });

  it('rejects degenerate NURBS specs, mismatched pole grids, and invalid extend/trim params cleanly with 0 leaks', async () => {
    const k = await getKernel();

    // Non-monotonic knot vector
    expect(() =>
      evaluateNurbsCurve(
        {
          degree: 2,
          poles: [
            [0, 0, 0],
            [5, 5, 0],
            [10, 0, 0],
          ],
          knots: [1, 0],
          multiplicities: [3, 3],
        },
        0.5,
      ),
    ).toThrow(SurfacingError);

    // Mismatched pole grid rows
    expect(() =>
      k.createNurbsSurfaceShape({
        degreeU: 1,
        degreeV: 1,
        poles: [
          [
            [0, 0, 0],
            [0, 10, 0],
          ],
          [[10, 0, 0]],
        ],
        knotsU: [0, 1],
        knotsV: [0, 1],
        multiplicitiesU: [2, 2],
        multiplicitiesV: [2, 2],
      }),
    ).toThrow(RangeError);

    // Invalid fill surface (< 2 boundaries)
    expect(() => createFillSurface(k, { boundaries: [] })).toThrow(SurfacingError);

    // Invalid extend distance
    const face = k.createNurbsSurfaceShape(makeBicubicBumpSpec(3, 20));
    try {
      expect(() =>
        extendSurface(k, face, { boundary: 'uMax', distanceMm: -5, continuity: 'G2' }),
      ).toThrow(SurfacingError);
      expect(() =>
        trimSurface(k, face, { mode: 'innerLoop', loopPoints: [[0, 0, 0], [1, 1, 0]] }),
      ).toThrow(SurfacingError);
    } finally {
      k.releaseShape(face);
    }
  });
});
