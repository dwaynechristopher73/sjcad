import type {
  BRepKernel,
  FillSurfaceBoundarySpec,
  FillSurfaceParams,
  NurbsCurveSpec,
  NurbsSurfaceSpec,
  OpenLoftOptions,
  OpenSweepOptions,
  SewShapesOptions,
  ShapeId,
  Vec3,
} from '../port/brep-kernel.js';
import {
  elevateSurfaceDegree,
  evaluateNurbsCurve,
  extendNurbsSurfaceBoundary,
  insertSurfaceKnot,
  interpolateNurbsCurve3D,
  SurfacingError,
  unifyNurbsCurves,
  validateNurbsCurveSpec,
} from './nurbs-eval.js';

export interface NetworkSurfaceOptions {
  /** Optional explicit normalized V parameters for each U-curve (`[0, ..., 1]`). */
  readonly vParams?: readonly number[] | undefined;
  /** Optional explicit normalized U parameters for each V-curve (`[0, ..., 1]`). */
  readonly uParams?: readonly number[] | undefined;
  /** Maximum allowed intersection mismatch between U- and V-curves in mm (default `0.05`). */
  readonly compatibilityToleranceMm?: number | undefined;
  /** Optional interpolation degree across V for loft-U (default `min(3, uCurves.length - 1)`). */
  readonly degreeV?: number | undefined;
  /** Optional interpolation degree across U for loft-V (default `min(3, vCurves.length - 1)`). */
  readonly degreeU?: number | undefined;
}

export interface NetworkSurfaceResult {
  readonly shapeId: ShapeId;
  readonly nurbs: NurbsSurfaceSpec;
  readonly maxNetworkGapMm: number;
}

export type TrimSurfaceParams =
  | {
      readonly mode: 'split';
      readonly toolShapeIds: readonly ShapeId[];
      /** Keep the split fragment closest to `keepPoint` (default: largest-area fragment if neither provided). */
      readonly keepPoint?: Vec3 | undefined;
      readonly keepFragmentIndex?: number | undefined;
    }
  | {
      readonly mode: 'innerLoop';
      /** Closed loop of 3D points lying on (or projected onto) the target face. */
      readonly loopPoints: readonly Vec3[];
      readonly toleranceMm?: number | undefined;
    };

export type UntrimSurfaceParams =
  | {
      readonly mode?: 'fullSurface' | undefined;
    }
  | {
      readonly mode: 'removeHoles';
      readonly holeIndices: readonly number[];
    };

export type SurfaceBoundarySide = 'uMin' | 'uMax' | 'vMin' | 'vMax';

export interface ExtendSurfaceParams {
  readonly boundary: SurfaceBoundarySide;
  readonly distanceMm: number;
  readonly continuity?: 'G1' | 'G2' | undefined;
}

export interface ExtendSurfaceResult {
  readonly shapeId: ShapeId;
  readonly nurbs?: NurbsSurfaceSpec | undefined;
}

function dist3(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function normalizeAxisParams(count: number, explicit?: readonly number[]): readonly number[] {
  if (explicit !== undefined) {
    if (explicit.length !== count) {
      throw new SurfacingError(
        'INVALID_PARAMETER',
        `Expected ${String(count)} axis parameters, received ${String(explicit.length)}`,
      );
    }
    for (let i = 0; i < explicit.length; i++) {
      const p = explicit[i]!;
      if (!Number.isFinite(p)) {
        throw new SurfacingError('INVALID_PARAMETER', `Axis parameter[${String(i)}] must be finite`);
      }
      if (i > 0 && p <= explicit[i - 1]!) {
        throw new SurfacingError(
          'INVALID_PARAMETER',
          'Explicit network surface parameters must be strictly increasing',
        );
      }
    }
    const p0 = explicit[0]!;
    const p1 = explicit[explicit.length - 1]!;
    const span = p1 - p0;
    return explicit.map((v, i) => (i === 0 ? 0 : i === explicit.length - 1 ? 1 : (v - p0) / span));
  }
  return Array.from({ length: count }, (_, i) => i / (count - 1));
}

/**
 * Unify two NURBS surfaces onto the exact same `(degreeU, knotsU, degreeV, knotsV)` basis
 * so control-net linear combinations (Gordon Boolean sum `L_U + L_V - T`) are algebraically exact.
 */
function unifyThreeSurfaces(
  s1: NurbsSurfaceSpec,
  s2: NurbsSurfaceSpec,
  s3: NurbsSurfaceSpec,
): readonly [NurbsSurfaceSpec, NurbsSurfaceSpec, NurbsSurfaceSpec] {
  const maxDegU = Math.max(s1.degreeU, s2.degreeU, s3.degreeU);
  const maxDegV = Math.max(s1.degreeV, s2.degreeV, s3.degreeV);

  let arr: [NurbsSurfaceSpec, NurbsSurfaceSpec, NurbsSurfaceSpec] = [
    elevateSurfaceDegree(elevateSurfaceDegree(s1, 'U', maxDegU - s1.degreeU), 'V', maxDegV - s1.degreeV),
    elevateSurfaceDegree(elevateSurfaceDegree(s2, 'U', maxDegU - s2.degreeU), 'V', maxDegV - s2.degreeV),
    elevateSurfaceDegree(elevateSurfaceDegree(s3, 'U', maxDegU - s3.degreeU), 'V', maxDegV - s3.degreeV),
  ];

  const knotEps = 1e-9;

  const mergeDirection = (
    surfaces: [NurbsSurfaceSpec, NurbsSurfaceSpec, NurbsSurfaceSpec],
    dir: 'U' | 'V',
  ): [NurbsSurfaceSpec, NurbsSurfaceSpec, NurbsSurfaceSpec] => {
    const merged: { knot: number; mult: number }[] = [];
    for (const s of surfaces) {
      const ks = dir === 'U' ? s.knotsU : s.knotsV;
      const ms = dir === 'U' ? s.multiplicitiesU : s.multiplicitiesV;
      for (let i = 0; i < ks.length; i++) {
        const kv = ks[i]!;
        const mv = ms[i]!;
        const hit = merged.find((e) => Math.abs(e.knot - kv) <= knotEps);
        if (hit !== undefined) {
          if (mv > hit.mult) hit.mult = mv;
        } else {
          merged.push({ knot: kv, mult: mv });
        }
      }
    }
    merged.sort((a, b) => a.knot - b.knot);

    return surfaces.map((s) => {
      let cur = s;
      for (const target of merged) {
        if (target.knot <= knotEps || target.knot >= 1 - knotEps) continue;
        const ks = dir === 'U' ? cur.knotsU : cur.knotsV;
        const ms = dir === 'U' ? cur.multiplicitiesU : cur.multiplicitiesV;
        let curMult = 0;
        for (let i = 0; i < ks.length; i++) {
          if (Math.abs(ks[i]! - target.knot) <= knotEps) {
            curMult = ms[i]!;
            break;
          }
        }
        const need = target.mult - curMult;
        if (need > 0) {
          cur = insertSurfaceKnot(cur, dir, target.knot, need);
        }
      }
      return cur;
    }) as [NurbsSurfaceSpec, NurbsSurfaceSpec, NurbsSurfaceSpec];
  };

  arr = mergeDirection(arr, 'U');
  arr = mergeDirection(arr, 'V');
  return arr;
}

// ---------------------------------------------------------------------------
// Surface Construction Builders
// ---------------------------------------------------------------------------

/** Create a ruled open surface between two wire/edge curves. */
export function createRuledSurface(
  kernel: BRepKernel,
  curveAId: ShapeId,
  curveBId: ShapeId,
): ShapeId {
  return kernel.loftWiresShape([curveAId, curveBId], { isSolid: false, ruled: true });
}

/** Create an open or solid lofted surface through 2 or more section wires/edges. */
export function createLoftedSurface(
  kernel: BRepKernel,
  sectionWireIds: readonly ShapeId[],
  options?: OpenLoftOptions,
): ShapeId {
  if (sectionWireIds.length < 2) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `createLoftedSurface requires at least 2 sections, received ${String(sectionWireIds.length)}`,
    );
  }
  return kernel.loftWiresShape(sectionWireIds, {
    isSolid: options?.isSolid ?? false,
    ruled: options?.ruled ?? false,
    ...(options?.startVertex !== undefined ? { startVertex: options.startVertex } : {}),
    ...(options?.endVertex !== undefined ? { endVertex: options.endVertex } : {}),
  });
}

/** Create a 1-rail or 2-rail swept freeform surface. */
export function createSweptSurface(
  kernel: BRepKernel,
  profileWireId: ShapeId,
  spineWireId: ShapeId,
  options?: OpenSweepOptions,
): ShapeId {
  return kernel.sweepWireShape(profileWireId, spineWireId, options);
}

/** Create an N-sided smooth filling surface with optional `G0`/`G1`/`G2` boundary support. */
export function createFillSurface(kernel: BRepKernel, params: FillSurfaceParams): ShapeId {
  if (params.boundaries.length < 2) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `createFillSurface requires at least 2 boundaries, received ${String(params.boundaries.length)}`,
    );
  }
  return kernel.fillSurfaceShape(params);
}

/** Convenience boundary-patch builder wrapping `createFillSurface` with boundary continuity constraints. */
export function createBoundarySurface(
  kernel: BRepKernel,
  boundaries: readonly FillSurfaceBoundarySpec[],
  options?: Omit<FillSurfaceParams, 'boundaries'>,
): ShapeId {
  return createFillSurface(kernel, {
    boundaries,
    ...options,
  });
}

/**
 * Pure-TS **Gordon `NetworkSrf`** builder (ADR 006): synthesizes the exact Boolean-sum NURBS
 * surface `S(u, v) = L_U(u, v) + L_V(u, v) - T(u, v)` interpolating a compatible network of
 * U-curves and V-curves, then instantiates the exact B-Rep face via `kernel.createNurbsSurfaceShape`.
 */
export function createNetworkSurface(
  kernel: BRepKernel,
  uCurves: readonly NurbsCurveSpec[],
  vCurves: readonly NurbsCurveSpec[],
  options?: NetworkSurfaceOptions,
): NetworkSurfaceResult {
  if (uCurves.length < 2) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NetworkSrf requires at least 2 U-curves, received ${String(uCurves.length)}`,
    );
  }
  if (vCurves.length < 2) {
    throw new SurfacingError(
      'INVALID_NURBS_SPEC',
      `NetworkSrf requires at least 2 V-curves, received ${String(vCurves.length)}`,
    );
  }

  for (const c of uCurves) {
    validateNurbsCurveSpec(c);
    if (c.weights !== undefined) {
      throw new SurfacingError(
        'INVALID_NURBS_SPEC',
        'Gordon NetworkSrf currently requires non-rational U-curves',
      );
    }
  }
  for (const c of vCurves) {
    validateNurbsCurveSpec(c);
    if (c.weights !== undefined) {
      throw new SurfacingError(
        'INVALID_NURBS_SPEC',
        'Gordon NetworkSrf currently requires non-rational V-curves',
      );
    }
  }

  const unifiedU = unifyNurbsCurves(uCurves);
  const unifiedV = unifyNurbsCurves(vCurves);
  const uParams = normalizeAxisParams(vCurves.length, options?.uParams);
  const vParams = normalizeAxisParams(uCurves.length, options?.vParams);
  const compatTol = options?.compatibilityToleranceMm ?? 0.05;
  if (!Number.isFinite(compatTol) || compatTol <= 0) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `compatibilityToleranceMm must be positive finite, received ${String(compatTol)}`,
    );
  }

  // 1. Validate network compatibility at every (u_i, v_j) intersection and build intersection grid Q[i][j].
  let maxGap = 0;
  const gridQ: Vec3[][] = Array.from({ length: vCurves.length }, () =>
    new Array<Vec3>(uCurves.length),
  );
  for (let i = 0; i < vCurves.length; i++) {
    const ui = uParams[i]!;
    const vCurve = unifiedV[i]!;
    for (let j = 0; j < uCurves.length; j++) {
      const vj = vParams[j]!;
      const uCurve = unifiedU[j]!;
      const pFromU = evaluateNurbsCurve(uCurve, ui).point;
      const pFromV = evaluateNurbsCurve(vCurve, vj).point;
      const gap = dist3(pFromU, pFromV);
      if (gap > maxGap) maxGap = gap;
      if (gap > compatTol) {
        throw new SurfacingError(
          'INCOMPATIBLE_NETWORK',
          `NetworkSrf intersection (${String(i)}, ${String(j)}) at (u=${ui.toFixed(4)}, v=${vj.toFixed(4)}) has gap ${gap.toFixed(6)} mm > tolerance ${String(compatTol)} mm`,
        );
      }
      gridQ[i]![j] = [
        0.5 * (pFromU[0] + pFromV[0]),
        0.5 * (pFromU[1] + pFromV[1]),
        0.5 * (pFromU[2] + pFromV[2]),
      ];
    }
  }

  // 2. Build Loft-U surface L_U(u, v) by interpolating unified U-curve poles across V.
  const degVLoft = Math.min(options?.degreeV ?? 3, uCurves.length - 1);
  const nbPolesU = unifiedU[0]!.poles.length;
  const loftUPoles: Vec3[][] = [];
  let loftVKnots: readonly number[] = [];
  let loftVMults: readonly number[] = [];
  for (let a = 0; a < nbPolesU; a++) {
    const colPts = unifiedU.map((c) => c.poles[a]!);
    const interp = interpolateNurbsCurve3D(colPts, { degree: degVLoft, parameters: vParams });
    loftUPoles.push([...interp.poles]);
    loftVKnots = interp.knots;
    loftVMults = interp.multiplicities;
  }
  const surfLU: NurbsSurfaceSpec = {
    degreeU: unifiedU[0]!.degree,
    degreeV: degVLoft,
    poles: loftUPoles,
    knotsU: unifiedU[0]!.knots,
    knotsV: loftVKnots,
    multiplicitiesU: unifiedU[0]!.multiplicities,
    multiplicitiesV: loftVMults,
    periodicU: false,
    periodicV: false,
  };

  // 3. Build Loft-V surface L_V(u, v) by interpolating unified V-curve poles across U.
  const degULoft = Math.min(options?.degreeU ?? 3, vCurves.length - 1);
  const nbPolesV = unifiedV[0]!.poles.length;
  const loftVCols: NurbsCurveSpec[] = [];
  for (let b = 0; b < nbPolesV; b++) {
    const rowPts = unifiedV.map((c) => c.poles[b]!);
    loftVCols.push(interpolateNurbsCurve3D(rowPts, { degree: degULoft, parameters: uParams }));
  }
  const nbULoftV = loftVCols[0]!.poles.length;
  const loftVPoles: Vec3[][] = Array.from({ length: nbULoftV }, (_, a) =>
    Array.from({ length: nbPolesV }, (_, b) => loftVCols[b]!.poles[a]!),
  );
  const surfLV: NurbsSurfaceSpec = {
    degreeU: degULoft,
    degreeV: unifiedV[0]!.degree,
    poles: loftVPoles,
    knotsU: loftVCols[0]!.knots,
    knotsV: unifiedV[0]!.knots,
    multiplicitiesU: loftVCols[0]!.multiplicities,
    multiplicitiesV: unifiedV[0]!.multiplicities,
    periodicU: false,
    periodicV: false,
  };

  // 4. Build Tensor-product intersection surface T(u, v) interpolating Q[i][j] across U then V.
  const interU: NurbsCurveSpec[] = [];
  for (let j = 0; j < uCurves.length; j++) {
    const uPts = Array.from({ length: vCurves.length }, (_, i) => gridQ[i]![j]!);
    interU.push(interpolateNurbsCurve3D(uPts, { degree: degULoft, parameters: uParams }));
  }
  const nbTU = interU[0]!.poles.length;
  const tensorPoles: Vec3[][] = [];
  let tensorVKnots: readonly number[] = [];
  let tensorVMults: readonly number[] = [];
  for (let a = 0; a < nbTU; a++) {
    const vPts = interU.map((c) => c.poles[a]!);
    const iv = interpolateNurbsCurve3D(vPts, { degree: degVLoft, parameters: vParams });
    tensorPoles.push([...iv.poles]);
    tensorVKnots = iv.knots;
    tensorVMults = iv.multiplicities;
  }
  const surfT: NurbsSurfaceSpec = {
    degreeU: degULoft,
    degreeV: degVLoft,
    poles: tensorPoles,
    knotsU: interU[0]!.knots,
    knotsV: tensorVKnots,
    multiplicitiesU: interU[0]!.multiplicities,
    multiplicitiesV: tensorVMults,
    periodicU: false,
    periodicV: false,
  };

  // 5. Unify (L_U, L_V, T) onto identical degree and knot vectors and compute exact Boolean sum.
  const [uLU, uLV, uT] = unifyThreeSurfaces(surfLU, surfLV, surfT);
  const gNbU = uLU.poles.length;
  const gNbV = uLU.poles[0]!.length;
  const gordonPoles: Vec3[][] = Array.from({ length: gNbU }, (_, a) =>
    Array.from({ length: gNbV }, (_, b) => {
      const pu = uLU.poles[a]![b]!;
      const pv = uLV.poles[a]![b]!;
      const pt = uT.poles[a]![b]!;
      return [pu[0] + pv[0] - pt[0], pu[1] + pv[1] - pt[1], pu[2] + pv[2] - pt[2]] as Vec3;
    }),
  );

  const gordonSpec: NurbsSurfaceSpec = {
    degreeU: uLU.degreeU,
    degreeV: uLU.degreeV,
    poles: gordonPoles,
    knotsU: uLU.knotsU,
    knotsV: uLU.knotsV,
    multiplicitiesU: uLU.multiplicitiesU,
    multiplicitiesV: uLU.multiplicitiesV,
    periodicU: false,
    periodicV: false,
  };

  const shapeId = kernel.createNurbsSurfaceShape(gordonSpec);
  return {
    shapeId,
    nurbs: gordonSpec,
    maxNetworkGapMm: maxGap,
  };
}

// ---------------------------------------------------------------------------
// Surface Editing Operations (Offset, Knit, Thicken, Composed Trim/Untrim/Extend)
// ---------------------------------------------------------------------------

/** Offset an open surface face or shell along its oriented normal. */
export function offsetSurface(
  kernel: BRepKernel,
  faceOrShellId: ShapeId,
  distanceMm: number,
  toleranceMm = 1e-3,
): ShapeId {
  if (!Number.isFinite(distanceMm)) {
    throw new SurfacingError(
      'OFFSET_ERROR',
      `offsetSurface distanceMm must be finite, received ${String(distanceMm)}`,
    );
  }
  if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) {
    throw new SurfacingError(
      'OFFSET_ERROR',
      `offsetSurface toleranceMm must be positive finite, received ${String(toleranceMm)}`,
    );
  }
  return kernel.offsetOpenFaceShape(faceOrShellId, distanceMm, toleranceMm);
}

/** Sew/knit multiple faces or shells into a connected shell or closed solid. */
export function knitSurfaces(
  kernel: BRepKernel,
  shapeIds: readonly ShapeId[],
  options?: SewShapesOptions,
): ShapeId {
  if (shapeIds.length === 0) {
    throw new SurfacingError('INVALID_PARAMETER', 'knitSurfaces requires at least one shape');
  }
  return kernel.sewShapes(shapeIds, options);
}

/** Thicken an open surface face or shell into a watertight B-Rep solid. */
export function thickenSurface(
  kernel: BRepKernel,
  faceOrShellId: ShapeId,
  thicknessMm: number,
  toleranceMm = 1e-3,
): ShapeId {
  if (!Number.isFinite(thicknessMm) || Math.abs(thicknessMm) <= 1e-12) {
    throw new SurfacingError(
      'INVALID_PARAMETER',
      `thickenSurface thicknessMm must be non-zero finite, received ${String(thicknessMm)}`,
    );
  }
  return kernel.thickenShape(faceOrShellId, thicknessMm, toleranceMm);
}

/**
 * Composed `trimSurface` built strictly from verified `occt-wasm@5.18.1` primitives:
 * - `'split'` mode: splits the face via `splitFaceShape` and selects the fragment containing /
 *   closest to `keepPoint` (or `keepFragmentIndex`), releasing all discarded fragments cleanly.
 * - `'innerLoop'` mode: projects a closed loop onto the face (`createEdgeOnSurfaceShape`), wraps
 *   it into a wire, and trims an interior hole via `addFaceHolesShape` (zero handle leaks).
 */
export function trimSurface(
  kernel: BRepKernel,
  faceShapeId: ShapeId,
  params: TrimSurfaceParams,
): ShapeId {
  if (params.mode === 'innerLoop') {
    if (params.loopPoints.length < 3) {
      throw new SurfacingError(
        'TRIM_ERROR',
        `trimSurface innerLoop requires at least 3 points, received ${String(params.loopPoints.length)}`,
      );
    }
    const tol = params.toleranceMm ?? 1e-3;
    let edgeId: ShapeId | undefined;
    let wireId: ShapeId | undefined;
    try {
      edgeId = kernel.createEdgeOnSurfaceShape(faceShapeId, params.loopPoints, tol, true);
      wireId = kernel.createWireFromEdgesShape([edgeId]);
      return kernel.addFaceHolesShape(faceShapeId, [wireId]);
    } finally {
      if (wireId !== undefined) kernel.releaseShape(wireId);
      if (edgeId !== undefined) kernel.releaseShape(edgeId);
    }
  }

  if (params.toolShapeIds.length === 0) {
    throw new SurfacingError('TRIM_ERROR', 'trimSurface split mode requires at least one tool shape');
  }
  const fragments = kernel.splitFaceShape(faceShapeId, params.toolShapeIds);
  if (fragments.length === 0) {
    throw new SurfacingError('TRIM_ERROR', 'trimSurface split produced zero fragments');
  }

  let keptIndex = 0;
  try {
    if (params.keepFragmentIndex !== undefined) {
      if (
        !Number.isInteger(params.keepFragmentIndex) ||
        params.keepFragmentIndex < 0 ||
        params.keepFragmentIndex >= fragments.length
      ) {
        throw new SurfacingError(
          'TRIM_ERROR',
          `keepFragmentIndex ${String(params.keepFragmentIndex)} out of bounds (${String(fragments.length)} fragments)`,
        );
      }
      keptIndex = params.keepFragmentIndex;
    } else if (params.keepPoint !== undefined) {
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < fragments.length; i++) {
        const fragId = fragments[i]!;
        const proj = kernel.projectPointOnFace(fragId, params.keepPoint);
        const d = dist3(proj, params.keepPoint);
        if (d < bestDist) {
          bestDist = d;
          keptIndex = i;
        }
      }
    } else {
      let bestArea = -1;
      for (let i = 0; i < fragments.length; i++) {
        const area = kernel.getSurfaceArea(fragments[i]!);
        if (area > bestArea) {
          bestArea = area;
          keptIndex = i;
        }
      }
    }
  } catch (error) {
    for (const id of fragments) {
      kernel.releaseShape(id);
    }
    throw error;
  }

  const kept = fragments[keptIndex]!;
  for (let i = 0; i < fragments.length; i++) {
    if (i !== keptIndex) {
      kernel.releaseShape(fragments[i]!);
    }
  }
  return kept;
}

/**
 * Composed `untrimSurface` built strictly from verified `occt-wasm@5.18.1` primitives:
 * - `'removeHoles'`: removes specified interior trim loops via `removeFaceHolesShape`.
 * - `'fullSurface'` (default): reconstructs the complete untrimmed surface face from
 *   `getFaceSurfaceData` (`createNurbsSurfaceShape` for NURBS/B-spline surfaces, or UV-rect
 *   boundary reconstruction via `makeFaceOnSurfaceShape` for analytic faces).
 */
export function untrimSurface(
  kernel: BRepKernel,
  faceShapeId: ShapeId,
  params?: UntrimSurfaceParams,
): ShapeId {
  if (params?.mode === 'removeHoles') {
    if (params.holeIndices.length === 0) {
      throw new SurfacingError(
        'UNTRIM_ERROR',
        'untrimSurface removeHoles mode requires at least one hole index',
      );
    }
    return kernel.removeFaceHolesShape(faceShapeId, params.holeIndices);
  }

  const geom = kernel.getFaceSurfaceData(faceShapeId, 0);
  if (geom.kind === 'bspline') {
    return kernel.createNurbsSurfaceShape(geom.nurbs);
  }
  if (geom.kind === 'other' && geom.nurbs !== undefined) {
    return kernel.createNurbsSurfaceShape(geom.nurbs);
  }

  // Analytic face (plane, cylinder, cone, sphere, torus): rebuild clean rectangular UV outer face.
  const bounds = kernel.getFaceUvBounds(faceShapeId, 0);
  const p00 = kernel.getFacePointOnSurface(faceShapeId, bounds.uMin, bounds.vMin, 0);
  const p10 = kernel.getFacePointOnSurface(faceShapeId, bounds.uMax, bounds.vMin, 0);
  const p11 = kernel.getFacePointOnSurface(faceShapeId, bounds.uMax, bounds.vMax, 0);
  const p01 = kernel.getFacePointOnSurface(faceShapeId, bounds.uMin, bounds.vMax, 0);

  const temps: ShapeId[] = [];
  try {
    const e0 = kernel.createInterpolatedCurveShape([p00, p10]);
    temps.push(e0);
    const e1 = kernel.createInterpolatedCurveShape([p10, p11]);
    temps.push(e1);
    const e2 = kernel.createInterpolatedCurveShape([p11, p01]);
    temps.push(e2);
    const e3 = kernel.createInterpolatedCurveShape([p01, p00]);
    temps.push(e3);
    const wire = kernel.createWireFromEdgesShape([e0, e1, e2, e3]);
    temps.push(wire);
    return kernel.makeFaceOnSurfaceShape(faceShapeId, wire);
  } finally {
    for (const id of temps) {
      kernel.releaseShape(id);
    }
  }
}

/**
 * Composed `extendSurface` built strictly in pure TS + `createNurbsSurfaceShape` /
 * `makeFaceOnSurfaceShape` (because `occt-wasm@5.18.1` lacks a standalone `extendSurface` binding).
 * Extends along `'uMin' | 'uMax' | 'vMin' | 'vMax'` by `distanceMm > 0` preserving `G1` or `G2`
 * continuity across the original boundary.
 */
export function extendSurface(
  kernel: BRepKernel,
  faceShapeId: ShapeId,
  params: ExtendSurfaceParams,
): ExtendSurfaceResult {
  if (!Number.isFinite(params.distanceMm) || params.distanceMm <= 0) {
    throw new SurfacingError(
      'EXTEND_ERROR',
      `extendSurface distanceMm must be positive finite, received ${String(params.distanceMm)}`,
    );
  }
  const continuity = params.continuity ?? 'G2';
  const geom = kernel.getFaceSurfaceData(faceShapeId, 0);

  if (geom.kind === 'bspline' || (geom.kind === 'other' && geom.nurbs !== undefined)) {
    const baseNurbs = geom.kind === 'bspline' ? geom.nurbs : geom.nurbs!;
    const extendedNurbs = extendNurbsSurfaceBoundary(
      baseNurbs,
      params.boundary,
      params.distanceMm,
      continuity,
    );
    const shapeId = kernel.createNurbsSurfaceShape(extendedNurbs);
    return { shapeId, nurbs: extendedNurbs };
  }

  if (geom.kind === 'plane') {
    const bounds = kernel.getFaceUvBounds(faceShapeId, 0);
    const uMin = params.boundary === 'uMin' ? bounds.uMin - params.distanceMm : bounds.uMin;
    const uMax = params.boundary === 'uMax' ? bounds.uMax + params.distanceMm : bounds.uMax;
    const vMin = params.boundary === 'vMin' ? bounds.vMin - params.distanceMm : bounds.vMin;
    const vMax = params.boundary === 'vMax' ? bounds.vMax + params.distanceMm : bounds.vMax;

    const p00 = kernel.getFacePointOnSurface(faceShapeId, uMin, vMin, 0);
    const p10 = kernel.getFacePointOnSurface(faceShapeId, uMax, vMin, 0);
    const p11 = kernel.getFacePointOnSurface(faceShapeId, uMax, vMax, 0);
    const p01 = kernel.getFacePointOnSurface(faceShapeId, uMin, vMax, 0);

    const planeNurbs: NurbsSurfaceSpec = {
      degreeU: 1,
      degreeV: 1,
      poles: [
        [p00, p01],
        [p10, p11],
      ],
      knotsU: [uMin, uMax],
      knotsV: [vMin, vMax],
      multiplicitiesU: [2, 2],
      multiplicitiesV: [2, 2],
      periodicU: false,
      periodicV: false,
    };
    const shapeId = kernel.createNurbsSurfaceShape(planeNurbs);
    return { shapeId, nurbs: planeNurbs };
  }

  throw new SurfacingError(
    'EXTEND_ERROR',
    `extendSurface does not support analytic surface kind "${geom.kind}" directly without NURBS representation`,
  );
}
