import { afterEach, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import { buildDraftFeature } from '../src/features/index.js';
import type {
  BRepKernel,
  NurbsCurveSpec,
  NurbsSurfaceSpec,
  ShapeId,
  Vec3,
} from '../src/port/brep-kernel.js';
import { PRECISION_PROFILES } from '../src/precision/precision-profile.js';
import type { SketchPointEntity, SketchPointId } from '../src/sketch/sketch-schema.js';
import { createFitPointSplinePrimitives, type SketchSplineEntity } from '../src/sketch/sketch-spline.js';
import {
  checkNurbsPatchContinuity,
  checkPatchContinuity,
  computeCurvatureMap,
  computeCurveCurvatureComb,
  computeDraftAngleMap,
  computeEdgeCurvatureComb,
  computeNurbsCurvatureMap,
  computePointToSurfaceDeviation,
  computeSketchSplineCurvatureComb,
  computeSurfaceToSurfaceDeviation,
  computeZebraAnalysis,
  createFillSurface,
  createNetworkSurface,
  extendNurbsSurfaceBoundary,
  extendSurface,
  insertSurfaceKnot,
  interpolateNurbsCurve3D,
  offsetSurface,
} from '../src/surfacing/index.js';

/**
 * Split a clamped cubic NURBS surface (single span `[0, 1]`) at `u = 0.5` into two exact `C^2`
 * adjacent half-patches `[0, 0.5]` and `[0.5, 1]` via knot insertion (`mult = 3`).
 */
function splitCubicSurfaceAtHalfU(spec: NurbsSurfaceSpec): readonly [NurbsSurfaceSpec, NurbsSurfaceSpec] {
  const refined = insertSurfaceKnot(spec, 'U', 0.5, spec.degreeU);
  // Refined U poles: indices 0..3 belong to [0, 0.5], indices 3..6 belong to [0.5, 1].
  const leftPoles = refined.poles.slice(0, spec.degreeU + 1);
  const rightPoles = refined.poles.slice(spec.degreeU, 2 * spec.degreeU + 1);
  const left: NurbsSurfaceSpec = {
    degreeU: spec.degreeU,
    degreeV: spec.degreeV,
    poles: leftPoles,
    knotsU: [0, 0.5],
    knotsV: spec.knotsV,
    multiplicitiesU: [spec.degreeU + 1, spec.degreeU + 1],
    multiplicitiesV: spec.multiplicitiesV,
    periodicU: false,
    periodicV: false,
  };
  const right: NurbsSurfaceSpec = {
    degreeU: spec.degreeU,
    degreeV: spec.degreeV,
    poles: rightPoles,
    knotsU: [0.5, 1],
    knotsV: spec.knotsV,
    multiplicitiesU: [spec.degreeU + 1, spec.degreeU + 1],
    multiplicitiesV: spec.multiplicitiesV,
    periodicU: false,
    periodicV: false,
  };
  return [left, right];
}

function makeCurvedDomeSpec(): NurbsSurfaceSpec {
  const poles: Vec3[][] = [];
  for (let i = 0; i < 4; i++) {
    const row: Vec3[] = [];
    for (let j = 0; j < 4; j++) {
      const x = i * 10;
      const y = j * 10;
      const dx = (x - 15) / 15;
      const dy = (y - 15) / 15;
      const z = 5 * (1 - 0.5 * (dx * dx + dy * dy));
      row.push([x, y, z]);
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

describe('M4.1 Patch Continuity (U-01) & All 5 Surface Analysis Tools (U-02 / OR-03)', () => {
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
  // U-01: Patch Continuity Benchmark & Diagnostic Traps
  // -------------------------------------------------------------------------

  it('U-01: patch continuity G0/G1/G2 across joined NURBS and extended patches [value=0.05]', async () => {
    const k = await getKernel();
    const dome = makeCurvedDomeSpec();
    const [leftSpec, rightSpec] = splitCubicSurfaceAtHalfU(dome);

    // 1. Pure-TS NURBS patch continuity across C^2 seam
    const pureReport = checkNurbsPatchContinuity(leftSpec, 'uMax', rightSpec, 'uMin', {
      profile: PRECISION_PROFILES.machining,
      sampleCount: 25,
    });
    expect(pureReport.g0Pass).toBe(true);
    expect(pureReport.g1Pass).toBe(true);
    expect(pureReport.g2Pass).toBe(true);
    expect(pureReport.achievedLevel).toBe('G2');
    expect(pureReport.maxG0Mm).toBeLessThanOrEqual(PRECISION_PROFILES.horology.brepToleranceMm);
    expect(pureReport.maxG1Deg).toBeLessThanOrEqual(0.05);
    expect(pureReport.maxG2Pct).toBeLessThanOrEqual(0.05);

    // 2. Kernel-backed B-Rep patch continuity on OCCT faces (including extended G2 patch seam)
    const leftId = k.createNurbsSurfaceShape(leftSpec);
    const rightId = k.createNurbsSurfaceShape(rightSpec);
    const extRes = extendSurface(k, leftId, { boundary: 'uMax', distanceMm: 10, continuity: 'G2' });
    const extSpec = extendNurbsSurfaceBoundary(leftSpec, 'uMax', 10, 'G2');
    // Extract the appended G2 span `[0.5, 0.5 + h]` as its own patch to verify G2 seam against leftSpec.
    const appendedPatch: NurbsSurfaceSpec = {
      degreeU: extSpec.degreeU,
      degreeV: extSpec.degreeV,
      poles: extSpec.poles.slice(leftSpec.degreeU),
      knotsU: extSpec.knotsU.slice(1),
      knotsV: extSpec.knotsV,
      multiplicitiesU: [extSpec.degreeU + 1, extSpec.degreeU + 1],
      multiplicitiesV: extSpec.multiplicitiesV,
      periodicU: false,
      periodicV: false,
    };
    const appendedId = k.createNurbsSurfaceShape(appendedPatch);

    try {
      const brepReport = checkPatchContinuity(k, leftId, rightId, {
        profile: PRECISION_PROFILES.machining,
        sampleCount: 25,
      });
      expect(brepReport.g0Pass).toBe(true);
      expect(brepReport.g1Pass).toBe(true);
      expect(brepReport.g2Pass).toBe(true);
      expect(brepReport.achievedLevel).toBe('G2');
      expect(brepReport.maxG0Mm).toBeLessThanOrEqual(PRECISION_PROFILES.machining.brepToleranceMm);
      expect(brepReport.maxG1Deg).toBeLessThanOrEqual(0.05);
      expect(brepReport.maxG2Pct).toBeLessThanOrEqual(0.05);

      const extSeamReport = checkPatchContinuity(k, leftId, appendedId, {
        profile: PRECISION_PROFILES.machining,
        sampleCount: 21,
      });
      expect(extSeamReport.g0Pass).toBe(true);
      expect(extSeamReport.g1Pass).toBe(true);
      expect(extSeamReport.g2Pass).toBe(true);
      expect(extSeamReport.achievedLevel).toBe('G2');
      expect(extSeamReport.maxG1Deg).toBeLessThanOrEqual(0.05);
      expect(extSeamReport.maxG2Pct).toBeLessThanOrEqual(0.05);

      // 3. Gordon NetworkSrf split-patch G2 continuity & fillSurface G2-supported boundary continuity
      const sampleT = [0, 0.25, 0.5, 0.75, 1];
      const uCurves = [0, 0.5, 1].map((v) =>
        interpolateNurbsCurve3D(
          sampleT.map((u): Vec3 => [u * 20, v * 20, 2 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]),
          { degree: 3, parameters: sampleT },
        ),
      );
      const vCurves = [0, 0.5, 1].map((u) =>
        interpolateNurbsCurve3D(
          sampleT.map((v): Vec3 => [u * 20, v * 20, 2 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]),
          { degree: 3, parameters: sampleT },
        ),
      );
      const net = createNetworkSurface(k, uCurves, vCurves, {
        uParams: [0, 0.5, 1],
        vParams: [0, 0.5, 1],
      });
      const netExt = extendNurbsSurfaceBoundary(net.nurbs, 'uMax', 8, 'G2');
      const netExtPatch: NurbsSurfaceSpec = {
        degreeU: netExt.degreeU,
        degreeV: netExt.degreeV,
        poles: netExt.poles.slice(netExt.poles.length - (netExt.degreeU + 1)),
        knotsU: netExt.knotsU.slice(-2),
        knotsV: netExt.knotsV,
        multiplicitiesU: [netExt.degreeU + 1, netExt.degreeU + 1],
        multiplicitiesV: netExt.multiplicitiesV,
        periodicU: false,
        periodicV: false,
      };
      const netCont = checkNurbsPatchContinuity(net.nurbs, 'uMax', netExtPatch, 'uMin', {
        profile: PRECISION_PROFILES.machining,
        sampleCount: 17,
      });
      expect(netCont.g2Pass).toBe(true);
      expect(netCont.maxG2Pct).toBeLessThanOrEqual(0.05);
      k.releaseShape(net.shapeId);

      // fillSurface meeting leftId along its uMax boundary edge (with pcurve via createEdgeOnSurfaceShape)
      const fillTemps: ShapeId[] = [];
      try {
        const eSeam = k.createEdgeOnSurfaceShape(
          leftId,
          [0, 0.25, 0.5, 0.75, 1].map((v) => k.getFacePointOnSurface(leftId, 0.5, v)),
          1e-4,
          false,
        );
        fillTemps.push(eSeam);
        const eTop = k.createInterpolatedCurveShape(
          [0.5, 0.75, 1].map((u) => k.getFacePointOnSurface(rightId, u, 1)),
        );
        fillTemps.push(eTop);
        const eFar = k.createInterpolatedCurveShape(
          [1, 0.75, 0.5, 0.25, 0].map((v) => k.getFacePointOnSurface(rightId, 1, v)),
        );
        fillTemps.push(eFar);
        const eBot = k.createInterpolatedCurveShape(
          [1, 0.75, 0.5].map((u) => k.getFacePointOnSurface(rightId, u, 0)),
        );
        fillTemps.push(eBot);
        const filledId = createFillSurface(k, {
          boundaries: [
            { edgeShapeId: eSeam, supportFaceShapeId: leftId, continuity: 'G1' },
            { edgeShapeId: eTop },
            { edgeShapeId: eFar },
            { edgeShapeId: eBot },
          ],
          tolerance3dMm: 1e-4,
          toleranceAngularRad: 1e-4,
        });
        fillTemps.push(filledId);
        const fillReport = checkPatchContinuity(k, leftId, filledId, {
          profile: PRECISION_PROFILES.machining,
          sampleCount: 15,
          seamPoints: [0.1, 0.25, 0.5, 0.75, 0.9].map((v) =>
            k.getFacePointOnSurface(leftId, 0.5, v),
          ),
        });
        expect(fillReport.g0Pass).toBe(true);
        expect(fillReport.g1Pass).toBe(true);
        expect(fillReport.maxG1Deg).toBeLessThanOrEqual(0.05);
      } finally {
        for (const id of fillTemps) {
          k.releaseShape(id);
        }
      }
    } finally {
      k.releaseShape(appendedId);
      k.releaseShape(extRes.shapeId);
      k.releaseShape(rightId);
      k.releaseShape(leftId);
    }
  });

  it('U-01 diagnostic traps: detects intentional G0 gap, G1 kink (> 0.05 deg), and G2 curvature jump (> 1%) without silent passes', () => {
    const dome = makeCurvedDomeSpec();
    const [leftSpec, rightSpec] = splitCubicSurfaceAtHalfU(dome);

    // 1. Intentional G0 gap (shift right patch +0.5 mm in Z)
    const g0Broken: NurbsSurfaceSpec = {
      ...rightSpec,
      poles: rightSpec.poles.map((row) => row.map((p): Vec3 => [p[0], p[1], p[2] + 0.5])),
    };
    const g0Report = checkNurbsPatchContinuity(leftSpec, 'uMax', g0Broken, 'uMin', {
      profile: PRECISION_PROFILES.machining,
    });
    expect(g0Report.g0Pass).toBe(false);
    expect(g0Report.g1Pass).toBe(false);
    expect(g0Report.g2Pass).toBe(false);
    expect(g0Report.achievedLevel).toBe('none');
    expect(g0Report.maxG0Mm).toBeCloseTo(0.5, 4);

    // 2. Intentional G1 kink (keep seam poles row 0 identical, tilt row 1 by +2 mm in Z -> > 5 deg kink)
    const kinkPoles = rightSpec.poles.map((row, i) =>
      row.map((p): Vec3 => (i === 1 ? [p[0], p[1], p[2] + 2.0] : p)),
    );
    const kinkReport = checkNurbsPatchContinuity(
      leftSpec,
      'uMax',
      { ...rightSpec, poles: kinkPoles },
      'uMin',
      { profile: PRECISION_PROFILES.machining },
    );
    expect(kinkReport.g0Pass).toBe(true);
    expect(kinkReport.g1Pass).toBe(false);
    expect(kinkReport.g2Pass).toBe(false);
    expect(kinkReport.achievedLevel).toBe('G0');
    expect(kinkReport.maxG1Deg).toBeGreaterThan(5);

    // 3. Intentional G2-only break (keep seam row 0 & tangent row 1 identical so G0=0 & G1=0 deg,
    //    perturb row 2 in Z by +2 mm so cross-seam second derivative / curvature jumps >> 1%!)
    const g2BrokenPoles = rightSpec.poles.map((row, i) =>
      row.map((p): Vec3 => (i === 2 ? [p[0], p[1], p[2] + 2.0] : p)),
    );
    const g2Report = checkNurbsPatchContinuity(
      leftSpec,
      'uMax',
      { ...rightSpec, poles: g2BrokenPoles },
      'uMin',
      { profile: PRECISION_PROFILES.machining },
    );
    expect(g2Report.g0Pass).toBe(true);
    expect(g2Report.g1Pass).toBe(true);
    expect(g2Report.g2Pass).toBe(false);
    expect(g2Report.achievedLevel).toBe('G1');
    expect(g2Report.maxG1Deg).toBeLessThan(1e-6);
    expect(g2Report.maxG2Pct).toBeGreaterThan(20);
  });

  // -------------------------------------------------------------------------
  // U-02: All 5 Surface Analysis Tools (incl. OR-03 Draft-Angle Undercut Map)
  // -------------------------------------------------------------------------

  it('U-02: all 5 headless surface analysis tools verified (zebra, curvature map, comb, OR-03 draft map, deviation) [value=5]', async () => {
    const k = await getKernel();
    const temps: ShapeId[] = [];
    let verifiedToolCount = 0;

    try {
      // --- Tool 1: Zebra reflection stripe field ---
      const domeFace = k.createNurbsSurfaceShape(makeCurvedDomeSpec());
      temps.push(domeFace);
      const zebra = computeZebraAnalysis(k, domeFace, {
        viewDirection: [0, 0, 1],
        stripeAxis: [0, 1, 0],
        stripeCount: 12,
      });
      expect(zebra.sampleCount).toBeGreaterThan(20);
      expect(zebra.stripeValues.length).toBe(zebra.sampleCount);
      expect(zebra.stripeBands.length).toBe(zebra.sampleCount);
      let hasLight = false;
      let hasDark = false;
      for (let i = 0; i < zebra.sampleCount; i++) {
        expect(zebra.stripeValues[i]!).toBeGreaterThanOrEqual(0);
        expect(zebra.stripeValues[i]!).toBeLessThanOrEqual(1);
        if (zebra.stripeBands[i] === 1) hasLight = true;
        if (zebra.stripeBands[i] === 0) hasDark = true;
      }
      expect(hasLight && hasDark).toBe(true);
      verifiedToolCount += 1;

      // --- Tool 2: Curvature map vs closed-form sphere (R=10) & cylinder (R=10) ---
      const sphere = k.createSphere({ radius: 10 });
      const cyl = k.createCylinder({ radius: 10, height: 20 });
      temps.push(sphere, cyl);

      const sphereCurv = computeCurvatureMap(k, sphere, { faceIndex: 0, uSamples: 7, vSamples: 7 });
      expect(sphereCurv.sampleCount).toBeGreaterThan(20);
      expect(Math.abs(sphereCurv.minGaussian - 0.01)).toBeLessThan(1e-7);
      expect(Math.abs(sphereCurv.maxGaussian - 0.01)).toBeLessThan(1e-7);
      expect(Math.abs(Math.abs(sphereCurv.minMean) - 0.1)).toBeLessThan(1e-7);
      expect(Math.abs(Math.abs(sphereCurv.maxMean) - 0.1)).toBeLessThan(1e-7);

      const cylFaceIdx = k
        .getFaceDescriptors(cyl)
        .find((d) => d.surfaceKind === 'cylinder')!.faceIndex;
      const cylCurv = computeCurvatureMap(k, cyl, { faceIndex: cylFaceIdx, uSamples: 7, vSamples: 5 });
      expect(Math.abs(cylCurv.minGaussian)).toBeLessThan(1e-7);
      expect(Math.abs(cylCurv.maxGaussian)).toBeLessThan(1e-7);
      expect(Math.abs(Math.abs(cylCurv.minMean) - 0.05)).toBeLessThan(1e-7);

      const nurbsCurv = computeNurbsCurvatureMap(makeCurvedDomeSpec(), { uSamples: 7, vSamples: 7 });
      expect(nurbsCurv.sampleCount).toBe(49);
      expect(nurbsCurv.maxGaussian).toBeGreaterThan(0);
      verifiedToolCount += 1;

      // --- Tool 3: Curvature comb vs analytic circle, 3D helix, & S-shaped 2D sketch spline ---
      const r = 10;
      const circleNurbs: NurbsCurveSpec = {
        degree: 2,
        poles: [
          [r, 0, 0],
          [r, r, 0],
          [0, r, 0],
        ],
        weights: [1, Math.SQRT1_2, 1],
        knots: [0, 1],
        multiplicities: [3, 3],
      };
      const circleComb = computeCurveCurvatureComb(circleNurbs, { sampleCount: 17, scale: 5 });
      expect(circleComb.sampleCount).toBe(17);
      expect(Math.abs(circleComb.minCurvature - 0.1)).toBeLessThan(1e-10);
      expect(Math.abs(circleComb.maxCurvature - 0.1)).toBeLessThan(1e-10);

      // Helix edge: R = 10, pitch = 20 -> exact κ = R / (R^2 + (pitch/(2π))^2)
      const helix = k.createHelixWireShape([0, 0, 0], [0, 0, 1], 20, 20, 10);
      temps.push(helix);
      const helixComb = computeEdgeCurvatureComb(k, helix, 0, { sampleCount: 17, scale: 5 });
      const b = 20 / (2 * Math.PI);
      const expectedHelixKappa = 10 / (100 + b * b);
      expect(Math.abs(helixComb.minCurvature - expectedHelixKappa)).toBeLessThan(1e-3);
      expect(Math.abs(helixComb.maxCurvature - expectedHelixKappa)).toBeLessThan(1e-3);

      // S-shaped 2D fit-point sketch spline has an inflection point (curvature changes sign)
      const sBundle = createFitPointSplinePrimitives(
        [
          [0, 0],
          [10, 6],
          [20, 0],
          [30, -6],
          [40, 0],
        ],
        { idPrefix: 'comb-s' },
      );
      const sPtMap = new Map<SketchPointId, SketchPointEntity>();
      let sSpline!: SketchSplineEntity;
      for (const e of sBundle.entities) {
        if (e.kind === 'point') sPtMap.set(e.id, e);
        else sSpline = e;
      }
      const splineComb = computeSketchSplineCurvatureComb(sSpline, sPtMap, {
        sampleCount: 33,
        scale: 10,
      });
      expect(splineComb.inflectionCount).toBeGreaterThanOrEqual(1);
      expect(splineComb.minSignedCurvature).toBeLessThan(0);
      expect(splineComb.maxSignedCurvature).toBeGreaterThan(0);
      verifiedToolCount += 1;

      // --- Tool 4: Draft-angle map (`OR-03` / `MG-4` / `HG-1` undercut detection) ---
      // (a) Positively drafted truncated cone (wide bottom R=20, narrow top R=15, H=20 -> +14.04 deg draft along +Z)
      const goodDraftCone = k.createCone({ bottomRadius: 20, topRadius: 15, height: 20 });
      temps.push(goodDraftCone);
      const goodConicalFace = k
        .getFaceDescriptors(goodDraftCone)
        .find((d) => d.surfaceKind === 'cone')!.faceIndex;
      const goodDraft = computeDraftAngleMap(k, goodDraftCone, {
        pullDirection: [0, 0, 1],
        minDraftAngleRad: (2 * Math.PI) / 180,
        faceIndices: [goodConicalFace],
        samplesPerAxis: 5,
      });
      expect(goodDraft.hasUndercut).toBe(false);
      expect(goodDraft.undercutCount).toBe(0);
      expect(goodDraft.positiveCount).toBe(goodDraft.sampleCount);
      expect(goodDraft.faceSummaries[0]!.classification).toBe('positive');
      expect(goodDraft.faceSummaries[0]!.meetsMinDraft).toBe(true);
      expect(goodDraft.minDraftAngleObservedRad).toBeCloseTo(Math.atan2(5, 20), 4);

      // (b) Inverted cone (narrow bottom R=15, wide top R=20, H=20 -> -14.04 deg UNDERCUT along +Z!)
      const undercutCone = k.createCone({ bottomRadius: 15, topRadius: 20, height: 20 });
      temps.push(undercutCone);
      const badConicalFace = k
        .getFaceDescriptors(undercutCone)
        .find((d) => d.surfaceKind === 'cone')!.faceIndex;
      const badDraft = computeDraftAngleMap(k, undercutCone, {
        pullDirection: [0, 0, 1],
        minDraftAngleRad: (2 * Math.PI) / 180,
        faceIndices: [badConicalFace],
        samplesPerAxis: 5,
      });
      expect(badDraft.hasUndercut).toBe(true);
      expect(badDraft.undercutCount).toBe(badDraft.sampleCount);
      expect(badDraft.undercutFaceIndices).toEqual([badConicalFace]);
      expect(badDraft.worstUndercutAngleRad).not.toBeNull();
      expect(badDraft.worstUndercutAngleRad!).toBeCloseTo(-Math.atan2(5, 20), 4);
      expect(badDraft.faceSummaries[0]!.classification).toBe('undercut');
      expect(badDraft.faceSummaries[0]!.meetsMinDraft).toBe(false);

      // (c) Vertical box side faces (0 deg draft) flagged neutral (< 2 deg minDraft)
      const box = k.createBox({ width: 10, depth: 10, height: 10 });
      temps.push(box);
      const sideFaces = k
        .getFaceDescriptors(box)
        .filter((d) => Math.abs(d.normal[2]) < 0.1)
        .map((d) => d.faceIndex);
      const boxDraft = computeDraftAngleMap(k, box, {
        pullDirection: [0, 0, 1],
        minDraftAngleRad: (2 * Math.PI) / 180,
        faceIndices: sideFaces,
        samplesPerAxis: 3,
      });
      expect(boxDraft.hasUndercut).toBe(false);
      expect(boxDraft.neutralCount).toBe(boxDraft.sampleCount);
      expect(boxDraft.faceSummaries.every((f) => !f.meetsMinDraft)).toBe(true);
      verifiedToolCount += 1;

      // --- Tool 5: Point-to-surface & surface-to-surface deviation map ---
      const offsetDome = offsetSurface(k, domeFace, 2.5, 1e-3);
      temps.push(offsetDome);
      const surfDev = computeSurfaceToSurfaceDeviation(k, offsetDome, domeFace, {
        uSamples: 7,
        vSamples: 7,
      });
      expect(surfDev.sampleCount).toBeGreaterThan(20);
      expect(surfDev.meanMm).toBeCloseTo(2.5, 2);
      expect(surfDev.rmsMm).toBeCloseTo(2.5, 2);
      expect(surfDev.maxMm).toBeCloseTo(2.5, 2);
      expect(surfDev.signedMinMm).toBeCloseTo(2.5, 2);

      // Point-to-surface signed deviation on planar face (Z=0, normal=+Z)
      const planeFace = k.extractFaceShape(
        box,
        k.getFaceDescriptors(box).find((d) => d.normal[2] > 0.9)!.faceIndex,
      );
      temps.push(planeFace);
      const ptDev = computePointToSurfaceDeviation(
        k,
        [
          [5, 5, 13.5],
          [5, 5, 7.5],
        ],
        planeFace,
      );
      expect(ptDev.samples[0]!.signedDistanceMm).toBeCloseTo(3.5, 5);
      expect(ptDev.samples[1]!.signedDistanceMm).toBeCloseTo(-2.5, 5);
      expect(ptDev.maxMm).toBeCloseTo(3.5, 5);
      expect(ptDev.minMm).toBeCloseTo(2.5, 5);
      verifiedToolCount += 1;

      expect(verifiedToolCount).toBe(5);
    } finally {
      for (const id of temps) {
        k.releaseShape(id);
      }
    }
  });

  it('U-02 regression: getFaceSurfaceNormal & getFaceDescriptors honor TopAbs_REVERSED without double-flip (box, pipe bore, +2.5 deg drafted box)', async () => {
    const k = await getKernel();
    const temps: ShapeId[] = [];
    try {
      // 1. All 6 faces of a box: getFaceSurfaceNormal must match outward descriptor normals
      const box = k.createBox({ width: 20, depth: 20, height: 10 });
      temps.push(box);
      const boxDescs = k.getFaceDescriptors(box);
      expect(boxDescs).toHaveLength(6);
      for (const desc of boxDescs) {
        const uv = k.getFaceUvBounds(box, desc.faceIndex);
        const uMid = 0.5 * (uv.uMin + uv.uMax);
        const vMid = 0.5 * (uv.vMin + uv.vMax);
        const n = k.getFaceSurfaceNormal(box, uMid, vMid, desc.faceIndex);
        const dot =
          n[0] * desc.normal[0] + n[1] * desc.normal[1] + n[2] * desc.normal[2];
        expect(dot).toBeGreaterThan(0.999999);
        // Outward from box center (10, 10, 5)
        const toFace: Vec3 = [desc.centroid[0] - 10, desc.centroid[1] - 10, desc.centroid[2] - 5];
        expect(n[0] * toFace[0] + n[1] * toFace[1] + n[2] * toFace[2]).toBeGreaterThan(0);
      }

      // 2. Hollow pipe inner bore (TopAbs_REVERSED cylinder): outward normal points TOWARD axis (0,0,z)
      const outer = k.createCylinder({ radius: 10, height: 20 });
      const inner = k.createCylinder({ radius: 4, height: 20 });
      temps.push(outer, inner);
      const pipe = k.booleanCut(outer, [inner], 1e-4);
      temps.push(pipe);
      const cylFaces = k.getFaceDescriptors(pipe).filter((d) => d.surfaceKind === 'cylinder');
      expect(cylFaces).toHaveLength(2);
      const innerFace = cylFaces.find((d) => d.area < Math.PI * 2 * 7 * 20)!;
      expect(innerFace).toBeDefined();
      const boreUv = k.getFaceUvBounds(pipe, innerFace.faceIndex);
      const uMid = 0.5 * (boreUv.uMin + boreUv.uMax);
      const vMid = 0.5 * (boreUv.vMin + boreUv.vMax);
      const borePt = k.getFacePointOnSurface(pipe, uMid, vMid, innerFace.faceIndex);
      const boreNormal = k.getFaceSurfaceNormal(pipe, uMid, vMid, innerFace.faceIndex);
      // Radial vector from Z-axis to bore point is (borePt.x, borePt.y, 0); outward normal from solid points inward (-radial)
      const radialDot = boreNormal[0] * borePt[0] + boreNormal[1] * borePt[1];
      expect(radialDot).toBeLessThan(-3.9);

      // 3. +2.5 deg drafted box (pull +Z, neutral Z=0): 0 undercuts across all 4 side walls
      const sideFaceIndices = boxDescs
        .filter((d) => Math.abs(d.normal[2]) < 0.1)
        .map((d) => d.faceIndex);
      const drafted = buildDraftFeature(k, box, {
        faceIndices: sideFaceIndices,
        pullDirection: [0, 0, 1],
        neutralPlane: { origin: [0, 0, 0], normal: [0, 0, 1] },
        angleRad: (2.5 * Math.PI) / 180,
      });
      temps.push(drafted.shapeId);
      const draftedSideIndices = k
        .getFaceDescriptors(drafted.shapeId)
        .filter((d) => Math.abs(d.normal[2]) < 0.5)
        .map((d) => d.faceIndex);
      expect(draftedSideIndices).toHaveLength(4);

      const draftMap = computeDraftAngleMap(k, drafted.shapeId, {
        pullDirection: [0, 0, 1],
        minDraftAngleRad: (2.0 * Math.PI) / 180,
        faceIndices: draftedSideIndices,
        samplesPerAxis: 5,
      });
      expect(draftMap.hasUndercut).toBe(false);
      expect(draftMap.undercutCount).toBe(0);
      expect(draftMap.undercutFaceIndices).toEqual([]);
      expect(draftMap.faceSummaries.every((f) => f.classification === 'positive' && f.meetsMinDraft)).toBe(true);
    } finally {
      for (const id of temps) {
        k.releaseShape(id);
      }
    }
  });
});
