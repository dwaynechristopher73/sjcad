/**
 * 3D Linear Tolerance Sensitivity Projection (`H-04`), ISO 286 Bearing-Housing Hole
 * Helper (`H-05`), Complete `MG-2` Two-Stage Gear Reducer Closer, and `HG-2`
 * Jewel/Arbor/Plate Subassembly & Tier-1 Handoff (`M6.2`, `P-13 = 0`).
 *
 * Strictly zero Track A imports: consumes only read-only `iso-286.ts`,
 * `tolerance-stack.ts`, `involute-gear.ts`, Seam Prep `createPlanarFaceFromCurveLoops`,
 * `@sjcad/kernel`, `@sjcad/assembly`, `@sjcad/interchange`, and Track B's
 * `jewel-bearings.ts` & `micro-fasteners.ts`.
 */

import {
  buildDeepGrooveBearing,
  buildIsoFastener,
  type BRepKernel,
  type PlanarCurve2DSegment,
  type ShapeId,
  type SketchPlaneFrame,
  type Vec2,
  type Vec3,
} from '@sjcad/kernel';
import {
  applySolvedPosesToAssembly,
  checkAssemblyInterference,
  computeAssemblyMassProperties,
  computeCachedPartBomMetrics,
  computeWorldBoundingBox,
  createSE3,
  DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS,
  eulerXYZToRotationMatrix,
  extractAssemblyBom,
  flattenAssemblyInstances,
  identityMat3,
  se3ToAffineMatrix3x4,
  solveAssemblyMatesV2,
  type AssemblyBom,
  type AssemblyDocument,
  type AssemblyMassProperties,
  type AssemblyMateConstraint,
  type ComponentInstance,
  type InterferencePairResult,
  type InterferenceReport,
  type MaterialSpec,
  type MateSolveResultV2,
  type PartDefinition,
  type PartMassProperties,
  type RigidBodyInput,
  type SE3Transform,
} from '@sjcad/assembly';
import {
  createManufacturingSetupSheet,
  exportAssemblyToXcafStep,
  findForbiddenCncCodeTokens,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  type AssemblyXcafExportTree,
  type AssemblyXcafNode,
  type ManufacturingSetupSheet,
  type XcafAssemblyExportResult,
} from '@sjcad/interchange';
import {
  analyzeInvoluteGearPair,
  computeInvoluteGearGeometry,
  sampleInvoluteFlank,
  type InvoluteGearInput,
  type InvoluteGearPairAnalysis,
} from '../involute-gear.js';
import {
  evaluateIso286Fit,
  getIso286StandardToleranceUm,
  getIso286ZoneLimits,
  HorologyMathError,
  type Iso286FitResult,
} from '../iso-286.js';
import {
  analyzeToleranceStack,
  type ToleranceContributor,
  type ToleranceDistribution,
  type ToleranceStackAnalysis,
} from '../tolerance-stack.js';
import {
  buildFrictionJewelSolid,
  evaluateJewelBearingFit,
  type AxialEndshakeStackInput,
  type JewelBearingFitReport,
  type JewelBearingSpec,
} from './jewel-bearings.js';
import {
  buildSteadyPinSolid,
  buildWatchMicroScrewSolid,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  type PlateScrewHoleSpec,
  type SteadyPinPatternSpec,
  type SteadyPinPatternValidationResult,
} from './micro-fasteners.js';

// ============================================================================
// 1. 3D Linear Tolerance Sensitivity Projection (H-04 <= 1e-9)
// ============================================================================

/** Single 3D vector-oriented tolerance contributor projected onto a 3D gap direction. */
export interface ToleranceContributor3D {
  readonly id: string;
  readonly label?: string | undefined;
  readonly nominalMm: number;
  /** Signed upper deviation from nominal in mm (must be `>= lowerTolMm`). */
  readonly upperTolMm: number;
  /** Signed lower deviation from nominal in mm (must be `<= upperTolMm`). */
  readonly lowerTolMm: number;
  /** 3D direction vector along which this feature acts (normalized unless `normalizeAxis: false`). */
  readonly axisVector: Vec3;
  /** Normalize `axisVector` before dot product (default `true`). */
  readonly normalizeAxis?: boolean | undefined;
  /** Optional scalar sensitivity multiplier (default `1.0`). */
  readonly scaleFactor?: number | undefined;
  readonly distribution?: ToleranceDistribution | undefined;
  readonly processSigma?: number | undefined;
}

/** Input payload for direct 3D linear tolerance stack evaluation. */
export interface ToleranceStack3DInput {
  readonly contributors: readonly ToleranceContributor3D[];
  /** 3D direction along which the closing gap is measured (normalized automatically; zero-norm rejected). */
  readonly gapUnitDirection: Vec3;
  readonly kFactor?: number | undefined;
  readonly assemblySigmaLevel?: number | undefined;
  readonly lslMm?: number | undefined;
  readonly uslMm?: number | undefined;
}

const ZERO_NORM_EPS = 1e-12;

function validateAndNormalizeVec3(vec: Vec3, label: string): Vec3 {
  if (!Number.isFinite(vec[0]) || !Number.isFinite(vec[1]) || !Number.isFinite(vec[2])) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `${label} must contain finite coordinates; received [${String(vec[0])}, ${String(vec[1])}, ${String(vec[2])}].`,
    );
  }
  const len = Math.hypot(vec[0], vec[1], vec[2]);
  if (len <= ZERO_NORM_EPS) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `${label} has zero norm (${String(len)}); a non-zero 3D direction vector is required.`,
    );
  }
  return [vec[0] / len, vec[1] / len, vec[2] / len];
}

/**
 * Project 3D axis-oriented tolerance contributors onto a 3D gap unit direction
 * (`dG/dx_i = scaleFactor_i * dot(unitAxis_i, unitGapDir)`) into canonical 1D
 * `ToleranceContributor[]` ready for read-only `analyzeToleranceStack()` (`H-04 <= 1e-9`).
 */
export function project3DToleranceContributors(
  contributors3D: readonly ToleranceContributor3D[],
  gapUnitDirection: Vec3,
): ToleranceContributor[] {
  const unitGap = validateAndNormalizeVec3(gapUnitDirection, 'gapUnitDirection');
  if (contributors3D.length === 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'project3DToleranceContributors requires at least one 3D contributor.',
    );
  }

  return contributors3D.map((c, index) => {
    const scale = c.scaleFactor ?? 1.0;
    if (!Number.isFinite(scale) || scale < 0) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Contributor[${String(index)}] "${c.id}" scaleFactor must be finite and >= 0; received ${String(scale)}.`,
      );
    }
    const axis =
      c.normalizeAxis === false
        ? (() => {
            if (
              !Number.isFinite(c.axisVector[0]) ||
              !Number.isFinite(c.axisVector[1]) ||
              !Number.isFinite(c.axisVector[2])
            ) {
              throw new HorologyMathError(
                'INVALID_TOLERANCE_STACK',
                `Contributor "${c.id}" axisVector contains non-finite coordinates.`,
              );
            }
            return c.axisVector;
          })()
        : validateAndNormalizeVec3(c.axisVector, `contributors[${String(index)}].axisVector`);

    const signedProj =
      scale * (axis[0] * unitGap[0] + axis[1] * unitGap[1] + axis[2] * unitGap[2]);
    const direction: 1 | -1 = signedProj < 0 ? -1 : 1;
    const sensitivityMagnitude = Math.abs(signedProj);

    return {
      id: c.id,
      ...(c.label !== undefined ? { label: c.label } : {}),
      nominalMm: c.nominalMm,
      upperTolMm: c.upperTolMm,
      lowerTolMm: c.lowerTolMm,
      direction,
      sensitivityMagnitude,
      ...(c.distribution !== undefined ? { distribution: c.distribution } : {}),
      ...(c.processSigma !== undefined ? { processSigma: c.processSigma } : {}),
    };
  });
}

/** Project 3D contributors onto `gapUnitDirection` and run read-only `analyzeToleranceStack()`. */
export function analyze3DToleranceStack(input: ToleranceStack3DInput): ToleranceStackAnalysis {
  const projected = project3DToleranceContributors(input.contributors, input.gapUnitDirection);
  return analyzeToleranceStack({
    contributors: projected,
    ...(input.kFactor !== undefined ? { kFactor: input.kFactor } : {}),
    ...(input.assemblySigmaLevel !== undefined
      ? { assemblySigmaLevel: input.assemblySigmaLevel }
      : {}),
    ...(input.lslMm !== undefined ? { lslMm: input.lslMm } : {}),
    ...(input.uslMm !== undefined ? { uslMm: input.uslMm } : {}),
  });
}

// ============================================================================
// 2. ISO 286 Bearing-Housing Hole Limits Helper (H7 / JS7 / K7 / M7, H-05)
// ============================================================================

/** Supported ISO 286-1/-2 bearing-housing outer-ring hole tolerance zones. */
export type BearingHousingHoleZone = 'H7' | 'JS7' | 'K7' | 'M7';

/** Exact ISO 286-1/-2 limits for a bearing-housing hole zone in µm and mm. */
export interface BearingHousingHoleLimits {
  readonly nominalDiameterMm: number;
  readonly zone: BearingHousingHoleZone;
  readonly grade: 7;
  readonly toleranceUm: number;
  readonly toleranceMm: number;
  readonly upperDeviationUm: number;
  readonly lowerDeviationUm: number;
  readonly upperDeviationMm: number;
  readonly lowerDeviationMm: number;
  readonly maxDiameterMm: number;
  readonly minDiameterMm: number;
}

/**
 * Evaluate exact ISO 286-1/-2 bearing-housing hole limits (`H7`, `JS7`, `K7`, `M7`)
 * across `(0, 500]` mm by wrapping read-only `getIso286StandardToleranceUm()` and
 * `getIso286ZoneLimits()` using the exact ISO 286-1 Table 3 `Delta = IT7 - IT6` mirror rule.
 */
export function evaluateBearingHousingHoleLimits(
  nominalDiameterMm: number,
  zone: BearingHousingHoleZone,
): BearingHousingHoleLimits {
  const it7Um = getIso286StandardToleranceUm(nominalDiameterMm, 7);

  let upperDeviationUm: number;
  let lowerDeviationUm: number;

  if (zone === 'H7') {
    const h7 = getIso286ZoneLimits(nominalDiameterMm, 'H7');
    upperDeviationUm = h7.upperDeviationUm;
    lowerDeviationUm = h7.lowerDeviationUm;
  } else if (zone === 'JS7') {
    const js7 = getIso286ZoneLimits(nominalDiameterMm, 'js7');
    upperDeviationUm = js7.upperDeviationUm;
    lowerDeviationUm = js7.lowerDeviationUm;
  } else if (zone === 'K7' || zone === 'M7') {
    const shaftLetter = zone === 'K7' ? 'k' : 'm';
    const shaftLimits = getIso286ZoneLimits(nominalDiameterMm, `${shaftLetter}7`);
    const it6Um = getIso286StandardToleranceUm(nominalDiameterMm, 6);
    // ISO 286-1:2010 Table 3: for K/M holes at IT <= 8, ES = -ei_shaft + Delta for D > 3 mm;
    // for D <= 3 mm, Delta is not applied (ES = -ei_shaft).
    const deltaUm = nominalDiameterMm <= 3 ? 0 : it7Um - it6Um;
    upperDeviationUm = -shaftLimits.lowerDeviationUm + deltaUm;
    lowerDeviationUm = upperDeviationUm - it7Um;
  } else {
    throw new HorologyMathError(
      'ISO286_INVALID_CLASS',
      `Unsupported bearing-housing hole zone "${String(zone)}". Expected H7, JS7, K7, or M7.`,
    );
  }

  const upperDeviationMm = upperDeviationUm * 1e-3;
  const lowerDeviationMm = lowerDeviationUm * 1e-3;
  return {
    nominalDiameterMm,
    zone,
    grade: 7,
    toleranceUm: it7Um,
    toleranceMm: it7Um * 1e-3,
    upperDeviationUm,
    lowerDeviationUm,
    upperDeviationMm,
    lowerDeviationMm,
    maxDiameterMm: nominalDiameterMm + upperDeviationMm,
    minDiameterMm: nominalDiameterMm + lowerDeviationMm,
  };
}

// ============================================================================
// 3. Internal Local Involute Spur Gear & Stepped Shaft Helpers (Zero Track A)
// ============================================================================

function rotate2D(pt: Vec2, cosA: number, sinA: number): Vec2 {
  return [pt[0] * cosA - pt[1] * sinA, pt[0] * sinA + pt[1] * cosA];
}

function polar2D(r: number, theta: number): Vec2 {
  return [r * Math.cos(theta), r * Math.sin(theta)];
}

/**
 * Construct a valid extruded 3D ISO 53 involute spur gear solid strictly from read-only
 * `involute-gear.ts` + Seam Prep `createPlanarFaceFromCurveLoops` (`N = 25` Chebyshev-roll
 * `interpolated` flanks, zero Track A imports, `P-13 = 0`).
 */
function buildInvoluteSpurGearSolidLocal(
  kernel: BRepKernel,
  input: InvoluteGearInput,
  faceWidthMm: number,
  boreDiameterMm: number,
  flankSamples = 25,
): ShapeId {
  const geom = computeInvoluteGearGeometry(input);
  const lowerBase = sampleInvoluteFlank(geom, flankSamples, {
    side: 'lower',
    spacing: 'chebyshev-roll',
  }).map((s) => s.point);
  const upperBase = [
    ...sampleInvoluteFlank(geom, flankSamples, {
      side: 'upper',
      spacing: 'chebyshev-roll',
    }),
  ]
    .reverse()
    .map((s) => s.point);

  const z = geom.teeth;
  const pitchStep = (2 * Math.PI) / z;
  const rf = geom.rootRadiusMm;
  const rb = geom.baseRadiusMm;
  const ra = geom.tipRadiusMm;
  const needsRadialLine = rf < rb - 1e-9;
  const rStart = Math.max(rb, rf);

  const lowerStartAngle0 = Math.atan2(lowerBase[0]![1], lowerBase[0]![0]);
  const upperEndAngle0 = Math.atan2(
    upperBase[upperBase.length - 1]![1],
    upperBase[upperBase.length - 1]![0],
  );
  const rootStartPt0 = needsRadialLine ? polar2D(rf, lowerStartAngle0) : lowerBase[0]!;
  const rootEndPt0 = needsRadialLine ? polar2D(rf, upperEndAngle0) : upperBase[upperBase.length - 1]!;
  const pointedTip = geom.topLandThicknessMm < 1e-3;
  const apexPt0: Vec2 = [ra, 0];

  const segments: PlanarCurve2DSegment[] = [];
  for (let i = 0; i < z; i += 1) {
    const theta = i * pitchStep;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    const nextTheta = ((i + 1) % z) * pitchStep;
    const nextCos = Math.cos(nextTheta);
    const nextSin = Math.sin(nextTheta);

    const lowerPts: Vec2[] = lowerBase.map((p) => rotate2D(p, cosT, sinT));
    const upperPts: Vec2[] = upperBase.map((p) => rotate2D(p, cosT, sinT));

    const rootStartPt = rotate2D(rootStartPt0, cosT, sinT);
    const rootEndPt = rotate2D(rootEndPt0, cosT, sinT);
    const nextRootStartPt = rotate2D(rootStartPt0, nextCos, nextSin);

    if (needsRadialLine) {
      segments.push({ kind: 'line', start: rootStartPt, end: lowerPts[0]! });
    }

    if (pointedTip) {
      const lowerToApex = [...lowerPts.slice(0, -1), rotate2D(apexPt0, cosT, sinT)];
      const upperFromApex = [rotate2D(apexPt0, cosT, sinT), ...upperPts.slice(1)];
      segments.push({ kind: 'interpolated', points: lowerToApex });
      segments.push({ kind: 'interpolated', points: upperFromApex });
    } else {
      segments.push({ kind: 'interpolated', points: lowerPts });
      segments.push({
        kind: 'arc',
        start: lowerPts[lowerPts.length - 1]!,
        mid: rotate2D(apexPt0, cosT, sinT),
        end: upperPts[0]!,
      });
      segments.push({ kind: 'interpolated', points: upperPts });
    }

    if (needsRadialLine) {
      segments.push({ kind: 'line', start: upperPts[upperPts.length - 1]!, end: rootEndPt });
    }

    let rootSweep = nextTheta + lowerStartAngle0 - (theta + upperEndAngle0);
    while (rootSweep <= 0) rootSweep += 2 * Math.PI;
    const rootMidAngle = theta + upperEndAngle0 + 0.5 * rootSweep;
    const rootRadiusActual = needsRadialLine ? rf : rStart;
    segments.push({
      kind: 'arc',
      start: rootEndPt,
      mid: polar2D(rootRadiusActual, rootMidAngle),
      end: nextRootStartPt,
    });
  }

  const frame: SketchPlaneFrame = {
    origin: [0, 0, 0],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
  const holeLoops: readonly (readonly PlanarCurve2DSegment[])[] =
    boreDiameterMm > 0
      ? [[{ kind: 'circle', center: [0, 0], radius: 0.5 * boreDiameterMm, ccw: false }]]
      : [];

  const wireHealTol = Math.min(1e-5, input.moduleMm * 1e-3);
  let faceId: ShapeId | null = null;
  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, segments, holeLoops, wireHealTol);
    const solidId = kernel.extrudeShape(faceId, [0, 0, faceWidthMm]);
    return solidId;
  } finally {
    if (faceId !== null) {
      kernel.releaseShape(faceId);
    }
  }
}

/** Build a coaxial stepped cylinder shaft along `+Z` via overlapping cylinder fuses (`P-13 = 0`). */
function buildSteppedShaftSolidLocal(
  kernel: BRepKernel,
  steps: readonly { readonly diameterMm: number; readonly zStartMm: number; readonly zEndMm: number }[],
): ShapeId {
  let accId: ShapeId | null = null;
  let nextCylId: ShapeId | null = null;
  try {
    for (let i = 0; i < steps.length; i += 1) {
      const s = steps[i]!;
      const overlap = i === 0 ? 0 : Math.min(0.02, 0.2 * (s.zEndMm - s.zStartMm));
      nextCylId = kernel.createCylinder({
        radius: 0.5 * s.diameterMm,
        height: s.zEndMm - s.zStartMm + overlap,
        origin: [0, 0, s.zStartMm - overlap],
      });
      if (accId === null) {
        accId = nextCylId;
        nextCylId = null;
      } else {
        const fused = kernel.booleanFuse(accId, [nextCylId], 1e-5);
        kernel.releaseShape(accId);
        kernel.releaseShape(nextCylId);
        nextCylId = null;
        accId = fused;
      }
    }
    if (accId === null) {
      throw new HorologyMathError('INVALID_JEWEL_SPEC', 'Stepped shaft requires at least one step.');
    }
    const result = accId;
    accId = null;
    return result;
  } finally {
    if (nextCylId !== null) kernel.releaseShape(nextCylId);
    if (accId !== null) kernel.releaseShape(accId);
  }
}

/** Build a rectangular planar plate with circular holes via `createPlanarFaceFromCurveLoops` (`P-13 = 0`). */
function buildRectPlateWithHoles(
  kernel: BRepKernel,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  thicknessMm: number,
  holes: readonly { readonly x: number; readonly y: number; readonly diameterMm: number }[],
): ShapeId {
  const frame: SketchPlaneFrame = {
    origin: [0, 0, 0],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
  const outerLoop: readonly PlanarCurve2DSegment[] = [
    { kind: 'line', start: [xMin, yMin], end: [xMax, yMin] },
    { kind: 'line', start: [xMax, yMin], end: [xMax, yMax] },
    { kind: 'line', start: [xMax, yMax], end: [xMin, yMax] },
    { kind: 'line', start: [xMin, yMax], end: [xMin, yMin] },
  ];
  const holeLoops: readonly (readonly PlanarCurve2DSegment[])[] = holes.map((h) => [
    { kind: 'circle', center: [h.x, h.y], radius: 0.5 * h.diameterMm, ccw: false },
  ]);

  let faceId: ShapeId | null = null;
  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, 1e-5);
    return kernel.extrudeShape(faceId, [0, 0, thicknessMm]);
  } finally {
    if (faceId !== null) kernel.releaseShape(faceId);
  }
}

/** Build a circular planar plate with circular holes via `createPlanarFaceFromCurveLoops` (`P-13 = 0`). */
function buildCircularPlateWithHoles(
  kernel: BRepKernel,
  centerXY: readonly [number, number],
  outerDiameterMm: number,
  thicknessMm: number,
  holes: readonly { readonly x: number; readonly y: number; readonly diameterMm: number }[],
): ShapeId {
  const frame: SketchPlaneFrame = {
    origin: [0, 0, 0],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
  const outerLoop: readonly PlanarCurve2DSegment[] = [
    {
      kind: 'circle',
      center: [centerXY[0], centerXY[1]],
      radius: 0.5 * outerDiameterMm,
      ccw: true,
    },
  ];
  const holeLoops: readonly (readonly PlanarCurve2DSegment[])[] = holes.map((h) => [
    { kind: 'circle', center: [h.x, h.y], radius: 0.5 * h.diameterMm, ccw: false },
  ]);

  let faceId: ShapeId | null = null;
  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, 1e-5);
    return kernel.extrudeShape(faceId, [0, 0, thicknessMm]);
  } finally {
    if (faceId !== null) kernel.releaseShape(faceId);
  }
}

/**
 * Exact 3D B-Rep interference check combining `checkAssemblyInterference` for all non-gear
 * pairs with direct AABB + `measureOverlapVolume` (`Common(fuzzy=0)`) for BSpline gear pairs
 * (per R9 Finding B / A2 §3.2 Trap 2: avoids O(F1*F2) `BRepExtrema` blowup on BSpline teeth
 * while checking 100% of assembly pairs with zero leaks `P-13 = 0`).
 */
function checkGearAssemblyInterferenceFast(
  kernel: BRepKernel,
  doc: AssemblyDocument,
  prototypeShapes: ReadonlyMap<string, ShapeId>,
  gearPathKeys: ReadonlySet<string>,
): InterferenceReport {
  const baseReport = checkAssemblyInterference(kernel, doc, prototypeShapes, {
    clearanceLimitMm: 0,
    pairFilter: (a, b) => !gearPathKeys.has(a) && !gearPathKeys.has(b),
  });

  const instances = flattenAssemblyInstances(doc, { includeHidden: false });
  const localBoxes = new Map<string, ReturnType<BRepKernel['getBoundingBox']>>();
  for (const inst of instances) {
    if (!localBoxes.has(inst.partDefinitionId)) {
      const proto = prototypeShapes.get(inst.partDefinitionId);
      if (proto !== undefined) {
        localBoxes.set(inst.partDefinitionId, kernel.getBoundingBox(proto));
      }
    }
  }
  const worldBoxes = instances.map((inst) =>
    computeWorldBoundingBox(localBoxes.get(inst.partDefinitionId)!, inst.worldTransform),
  );

  const volTol = DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS[doc.precisionProfile];
  const aabbEps = 1e-4;
  const located = new Map<number, ShapeId>();
  const getOrLocate = (idx: number): ShapeId => {
    const existing = located.get(idx);
    if (existing !== undefined) return existing;
    const inst = instances[idx]!;
    const id = kernel.locateShape(
      prototypeShapes.get(inst.partDefinitionId)!,
      inst.worldMatrix3x4,
    );
    located.set(idx, id);
    return id;
  };

  let extraCandidates = 0;
  let extraBooleans = 0;
  let extraInterferences = 0;
  const mergedPairs: InterferencePairResult[] = [...baseReport.pairs];

  try {
    for (let i = 0; i < instances.length; i += 1) {
      for (let j = i + 1; j < instances.length; j += 1) {
        const instA = instances[i]!;
        const instB = instances[j]!;
        if (!gearPathKeys.has(instA.pathKey) && !gearPathKeys.has(instB.pathKey)) {
          continue;
        }
        const bA = worldBoxes[i]!;
        const bB = worldBoxes[j]!;
        const overlaps =
          bA.min[0] <= bB.max[0] + aabbEps &&
          bB.min[0] <= bA.max[0] + aabbEps &&
          bA.min[1] <= bB.max[1] + aabbEps &&
          bB.min[1] <= bA.max[1] + aabbEps &&
          bA.min[2] <= bB.max[2] + aabbEps &&
          bB.min[2] <= bA.max[2] + aabbEps;
        if (!overlaps) {
          continue;
        }
        extraCandidates += 1;
        const locA = getOrLocate(i);
        const locB = getOrLocate(j);
        const ov = kernel.measureOverlapVolume(locA, locB, volTol);
        extraBooleans += 1;
        if (ov.hasOverlap) {
          extraInterferences += 1;
          mergedPairs.push({
            pathKeyA: instA.pathKey,
            pathKeyB: instB.pathKey,
            partDefinitionIdA: instA.partDefinitionId,
            partDefinitionIdB: instB.partDefinitionId,
            status: 'interference',
            minDistanceMm: 0,
            overlapVolumeMm3: ov.volumeMm3,
            overlapCentroidMm: ov.centroidMm,
            overlapBoundingBoxMm: ov.boundingBoxMm,
          });
        }
      }
    }
  } finally {
    const handles = Array.from(located.values());
    for (let k = handles.length - 1; k >= 0; k -= 1) {
      kernel.releaseShape(handles[k]!);
    }
  }

  const totalCandidates = baseReport.broadPhaseCandidatePairs + extraCandidates;
  return {
    totalInstanceCount: baseReport.totalInstanceCount,
    totalPossiblePairs: baseReport.totalPossiblePairs,
    broadPhaseCandidatePairs: totalCandidates,
    broadPhaseCulledPairs: Math.max(0, baseReport.totalPossiblePairs - totalCandidates),
    exactDistanceEvaluations: baseReport.exactDistanceEvaluations,
    exactBooleanEvaluations: baseReport.exactBooleanEvaluations + extraBooleans,
    interferenceCount: baseReport.interferenceCount + extraInterferences,
    clearanceViolationCount: baseReport.clearanceViolationCount,
    tangentContactCount: baseReport.tangentContactCount,
    minClearanceMm: baseReport.minClearanceMm,
    pairs: mergedPairs,
  };
}

/** Build an `AssemblyXcafExportTree` directly from an `AssemblyDocument` and prototype shapes map. */
function buildXcafTreeFromAssembly(
  doc: AssemblyDocument,
  prototypeShapes: ReadonlyMap<string, ShapeId>,
): AssemblyXcafExportTree {
  const flattened = flattenAssemblyInstances(doc);
  const children: AssemblyXcafNode[] = flattened.map((inst) => {
    const shapeId = prototypeShapes.get(inst.partDefinitionId);
    if (shapeId === undefined) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Missing prototype shape for "${inst.partDefinitionId}".`,
      );
    }
    return {
      name: inst.name,
      shapeId,
      matrix3x4: se3ToAffineMatrix3x4(inst.worldTransform),
      ...(inst.colorSrgb !== undefined ? { color: inst.colorSrgb } : {}),
    };
  });
  return {
    roots: [
      {
        name: doc.name,
        assembly: true,
        children,
      },
    ],
  };
}

// ============================================================================
// 4. Complete MG-2 Two-Stage Industrial Spur Gear Reducer (OWNER-INPUTS.md §5.2)
// ============================================================================

/** Optional overrides for `buildMg2GearReducerAssembly`. */
export interface Mg2GearReducerOptions {
  /** Initial input pinion angle in radians (default `0`). */
  readonly inputAngleRad?: number | undefined;
  /** Perturb initial free-body guesses before `solveAssemblyMatesV2()` (default `true`). */
  readonly perturbInitialPoses?: boolean | undefined;
}

/** Complete verified `MG-2` two-stage industrial spur gear reducer deliverable (`P-13 = 0`). */
export interface Mg2GearReducerResult extends Disposable {
  readonly document: AssemblyDocument;
  readonly prototypeShapes: ReadonlyMap<string, ShapeId>;
  readonly stage1Analysis: InvoluteGearPairAnalysis;
  readonly stage2Analysis: InvoluteGearPairAnalysis;
  readonly overallGearRatio: number;
  readonly fits: {
    readonly shaftBearingJournalH7g6: Iso286FitResult;
    readonly slidingShaftBoreH7g6: Iso286FitResult;
    readonly gearHubPressH7p6: Iso286FitResult;
    readonly bearingHousingH7: BearingHousingHoleLimits;
    readonly bearingHousingJS7: BearingHousingHoleLimits;
  };
  readonly axialEndplayStack: ToleranceStackAnalysis;
  readonly mateSolveResult: MateSolveResultV2;
  readonly interferenceReport: InterferenceReport;
  readonly bom: AssemblyBom;
  readonly massProperties: AssemblyMassProperties;
  readonly stepExport: XcafAssemblyExportResult;
  readonly setupSheet: ManufacturingSetupSheet;
  readonly setupSheetMarkdown: string;
  readonly setupSheetJson: string;
  readonly forbiddenCncTokens: readonly string[];
  releaseAll(): void;
}

const MAT_STEEL_4140: MaterialSpec = Object.freeze({
  id: 'steel-4140',
  name: '4140 Alloy Steel',
  densityGPerCm3: 7.85,
  colorSrgb: [0.58, 0.61, 0.65] as const,
});

const MAT_BEARING_STEEL: MaterialSpec = Object.freeze({
  id: 'steel-52100',
  name: '52100 Bearing Steel',
  densityGPerCm3: 7.81,
  colorSrgb: [0.76, 0.78, 0.80] as const,
});

const MAT_ALUMINUM_6061: MaterialSpec = Object.freeze({
  id: 'al-6061-t6',
  name: '6061-T6 Aluminum',
  densityGPerCm3: 2.70,
  colorSrgb: [0.80, 0.83, 0.86] as const,
});

const MAT_FASTENER_STEEL: MaterialSpec = Object.freeze({
  id: 'steel-12-9',
  name: 'Class 12.9 Socket Cap Steel',
  densityGPerCm3: 7.85,
  colorSrgb: [0.22, 0.24, 0.27] as const,
});

/**
 * Build and verify the complete **`MG-2` Two-Stage Industrial Spur Gear Reducer**
 * (`Stage 1: m = 1.5 mm, Z = 18 -> 42`; `Stage 2: m = 1.5 mm, Z = 20 -> 48`),
 * connecting ISO 53 involute solids, ISO 15 `608` bearings, ISO 4762 `M5` screws,
 * ISO 286 `H7/g6` & `H7/p6` fits (`H-05`), 3D axial endplay stack (`H-04`),
 * `M5.2` `solveAssemblyMatesV2()` (`A-02 <= 1e-6`), `checkAssemblyInterference()` (`0` clashes),
 * BOM, mass properties, AP242 XCAF STEP, and a Bridgeport Series I DRO setup sheet
 * (`0` G-code tokens, `H7` reamer/boring-head shop guidance per `A2` §4.3).
 */
export function buildMg2GearReducerAssembly(
  kernel: BRepKernel,
  options: Mg2GearReducerOptions = {},
): Mg2GearReducerResult {
  const inputAngleRad = options.inputAngleRad ?? 0;
  if (!Number.isFinite(inputAngleRad)) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', 'inputAngleRad must be finite.');
  }
  const perturb = options.perturbInitialPoses !== false;

  // Stage 1: m = 1.5, Z = 18 -> 42 (a1 = 45.0 mm); Stage 2: m = 1.5, Z = 20 -> 48 (a2 = 51.0 mm).
  const gear1Input: InvoluteGearInput = { moduleMm: 1.5, teeth: 18, backlashMm: 0.04 };
  const gear2Input: InvoluteGearInput = { moduleMm: 1.5, teeth: 42, backlashMm: 0.04 };
  const gear3Input: InvoluteGearInput = { moduleMm: 1.5, teeth: 20, backlashMm: 0.04 };
  const gear4Input: InvoluteGearInput = { moduleMm: 1.5, teeth: 48, backlashMm: 0.04 };

  const stage1Analysis = analyzeInvoluteGearPair(gear1Input, gear2Input);
  const stage2Analysis = analyzeInvoluteGearPair(gear3Input, gear4Input);
  const a1 = stage1Analysis.operatingCenterDistanceMm; // 45.0 mm
  const a2 = stage2Analysis.operatingCenterDistanceMm; // 51.0 mm
  const xShaft1 = 0;
  const xShaft2 = a1;
  const xShaft3 = a1 + a2; // 96.0 mm

  // ISO 286 fits (H-05) & 3D axial endplay tolerance stack (H-04).
  const shaftBearingJournalH7g6 = evaluateIso286Fit(8, 'H7', 'g6');
  const slidingShaftBoreH7g6 = evaluateIso286Fit(12, 'H7', 'g6');
  const gearHubPressH7p6 = evaluateIso286Fit(12, 'H7', 'p6');
  const bearingHousingH7 = evaluateBearingHousingHoleLimits(22, 'H7');
  const bearingHousingJS7 = evaluateBearingHousingHoleLimits(22, 'JS7');

  const axialEndplayStack = analyze3DToleranceStack({
    gapUnitDirection: [0, 0, 1],
    contributors: [
      {
        id: 'housing-cavity-height',
        label: 'Interior housing cavity between bottom & top plates',
        nominalMm: 30.0,
        upperTolMm: 0.025,
        lowerTolMm: -0.025,
        axisVector: [0, 0, 1],
      },
      {
        id: 'shaft-shoulder-span',
        label: 'Stepped shaft gear-shoulder span',
        nominalMm: 27.0,
        upperTolMm: 0.015,
        lowerTolMm: -0.015,
        axisVector: [0, 0, -1],
      },
      {
        id: 'thrust-shim-pack',
        label: 'Dual precision axial spacing washers',
        nominalMm: 2.85,
        upperTolMm: 0.010,
        lowerTolMm: -0.010,
        axisVector: [0, 0, -1],
      },
    ],
    lslMm: 0.05,
    uslMm: 0.25,
  });

  // Housing corner bolt coordinates (well clear of all 4 gears; inside Bridgeport 762x305 mm).
  const boltCorners: readonly (readonly [number, number])[] = [
    [-24, -42],
    [140, -42],
    [140, 42],
    [-24, 42],
  ];

  const prototypeShapes = new Map<string, ShapeId>();
  let released = false;
  const releaseAll = (): void => {
    if (released) return;
    released = true;
    for (const id of Array.from(prototypeShapes.values()).reverse()) {
      kernel.releaseShape(id);
    }
    prototypeShapes.clear();
  };

  try {
    // 1. Housing plate prototype (180 x 100 x 10 mm) with 3x Ø22.02 bearing bores & 4x Ø5.5 M5 holes.
    const plateHoles = [
      { x: xShaft1, y: 0, diameterMm: 22.02 },
      { x: xShaft2, y: 0, diameterMm: 22.02 },
      { x: xShaft3, y: 0, diameterMm: 22.02 },
      ...boltCorners.map(([bx, by]) => ({ x: bx, y: by, diameterMm: 5.5 })),
    ];
    prototypeShapes.set(
      'part-housing-plate',
      buildRectPlateWithHoles(kernel, -32, 148, -50, 50, 10, plateHoles),
    );

    // 2. ISO 15 608 deep-groove ball bearing (bore 8, OD 22, width 7 mm).
    const brg608 = buildDeepGrooveBearing(kernel, {
      designation: '608',
      detailLevel: 'simplified_rings',
    });
    prototypeShapes.set('part-bearing-608', brg608.shapeId);

    // 3. Stepped steel shaft (Ø7.98 journals in Ø8 bearings, Ø11.98 hub seat in Ø12.02 gear bores).
    prototypeShapes.set(
      'part-stepped-shaft',
      buildSteppedShaftSolidLocal(kernel, [
        { diameterMm: 7.98, zStartMm: 0.5, zEndMm: 11.5 },
        { diameterMm: 11.98, zStartMm: 11.5, zEndMm: 38.5 },
        { diameterMm: 7.98, zStartMm: 38.5, zEndMm: 49.5 },
      ]),
    );

    // 4. Four ISO 53 involute spur gears (b = 10 mm, bore = 12.02 mm).
    prototypeShapes.set(
      'part-gear-s1-pinion',
      buildInvoluteSpurGearSolidLocal(kernel, gear1Input, 10, 12.02),
    );
    prototypeShapes.set(
      'part-gear-s1-wheel',
      buildInvoluteSpurGearSolidLocal(kernel, gear2Input, 10, 12.02),
    );
    prototypeShapes.set(
      'part-gear-s2-pinion',
      buildInvoluteSpurGearSolidLocal(kernel, gear3Input, 10, 12.02),
    );
    prototypeShapes.set(
      'part-gear-s2-wheel',
      buildInvoluteSpurGearSolidLocal(kernel, gear4Input, 10, 12.02),
    );

    // 5. ISO 4762 M5 x 50 SHCS housing bolts (head above +Z, shank along -Z).
    const m5Bolt = buildIsoFastener(kernel, {
      kind: 'iso4762_shcs',
      designation: 'M5',
      lengthMm: 50,
      threadMode: 'cosmetic',
    });
    prototypeShapes.set('part-fastener-m5', m5Bolt.shapeId);

    // 6. Corner housing standoff spacer (OD 12 mm, ID 5.6 mm, H 29.9 mm).
    prototypeShapes.set(
      'part-housing-spacer',
      buildCircularPlateWithHoles(kernel, [0, 0], 12.0, 29.9, [{ x: 0, y: 0, diameterMm: 5.6 }]),
    );

    // Validate all prototype solids.
    for (const [partId, shapeId] of prototypeShapes.entries()) {
      if (!kernel.isValidShape(shapeId)) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `MG-2 prototype solid "${partId}" failed B-Rep validity check.`,
        );
      }
    }

    // Exact target gear angles for clean mesh at inputAngleRad.
    const ratio1 = -gear1Input.teeth / gear2Input.teeth; // -18/42
    const phase2 = gear2Input.teeth % 2 === 0 ? Math.PI / gear2Input.teeth : 0;
    const theta1 = inputAngleRad;
    const theta2 = phase2 + ratio1 * theta1;
    const theta3 = theta2; // rigidly keyed to layshaft with gear 2
    const ratio2 = -gear3Input.teeth / gear4Input.teeth; // -20/48
    const phase4 = gear4Input.teeth % 2 === 0 ? Math.PI / gear4Input.teeth : 0;
    const theta4 = phase4 + ratio2 * theta3;

    const makePose = (x: number, y: number, z: number, rz = 0): SE3Transform =>
      createSE3(rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(0, 0, rz), [x, y, z]);

    const makeGuess = (x: number, y: number, z: number, rz = 0, idx = 1): SE3Transform => {
      if (!perturb) {
        return makePose(x, y, z, rz);
      }
      const dx = 0.25 * Math.sin(idx * 1.1);
      const dy = 0.25 * Math.cos(idx * 0.9);
      const dz = 0.2 * Math.sin(idx * 0.7);
      const drz = 0.02 * Math.cos(idx * 0.5);
      return createSE3(eulerXYZToRotationMatrix(0, 0, rz + drz), [x + dx, y + dy, z + dz]);
    };

    const parts: Record<string, PartDefinition> = {
      'part-housing-plate': {
        id: 'part-housing-plate',
        name: 'Reducer Housing Plate',
        partNumber: 'MG2-HSG-001',
        material: MAT_ALUMINUM_6061,
      },
      'part-bearing-608': {
        id: 'part-bearing-608',
        name: 'ISO 15 608 Deep-Groove Ball Bearing',
        partNumber: 'ISO15-608',
        material: MAT_BEARING_STEEL,
      },
      'part-stepped-shaft': {
        id: 'part-stepped-shaft',
        name: 'Stepped Steel Gear Shaft (Ø8g6/Ø12p6)',
        partNumber: 'MG2-SHF-001',
        material: MAT_STEEL_4140,
      },
      'part-gear-s1-pinion': {
        id: 'part-gear-s1-pinion',
        name: 'Stage 1 Pinion (m1.5 Z18)',
        partNumber: 'MG2-GR-18T',
        material: MAT_STEEL_4140,
      },
      'part-gear-s1-wheel': {
        id: 'part-gear-s1-wheel',
        name: 'Stage 1 Wheel (m1.5 Z42)',
        partNumber: 'MG2-GR-42T',
        material: MAT_STEEL_4140,
      },
      'part-gear-s2-pinion': {
        id: 'part-gear-s2-pinion',
        name: 'Stage 2 Pinion (m1.5 Z20)',
        partNumber: 'MG2-GR-20T',
        material: MAT_STEEL_4140,
      },
      'part-gear-s2-wheel': {
        id: 'part-gear-s2-wheel',
        name: 'Stage 2 Output Gear (m1.5 Z48)',
        partNumber: 'MG2-GR-48T',
        material: MAT_STEEL_4140,
      },
      'part-fastener-m5': {
        id: 'part-fastener-m5',
        name: 'ISO 4762 M5x50 SHCS',
        partNumber: 'ISO4762-M5x50',
        material: MAT_FASTENER_STEEL,
      },
      'part-housing-spacer': {
        id: 'part-housing-spacer',
        name: 'Housing Standoff Spacer (Ø12xØ5.6x29.9)',
        partNumber: 'MG2-SPC-001',
        material: MAT_ALUMINUM_6061,
      },
    };

    const children: ComponentInstance[] = [
      {
        id: 'housing-bottom',
        name: 'Housing Base Plate',
        targetKind: 'part',
        targetId: 'part-housing-plate',
        transform: makePose(0, 0, 0),
        grounded: true,
        suppressed: false,
        visible: true,
      },
      {
        id: 'housing-top',
        name: 'Housing Top Plate',
        targetKind: 'part',
        targetId: 'part-housing-plate',
        transform: makeGuess(0, 0, 40, 0, 1),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'shaft-1',
        name: 'Input Shaft',
        targetKind: 'part',
        targetId: 'part-stepped-shaft',
        transform: makeGuess(xShaft1, 0, 0, theta1, 2),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'shaft-2',
        name: 'Intermediate Layshaft',
        targetKind: 'part',
        targetId: 'part-stepped-shaft',
        transform: makeGuess(xShaft2, 0, 0, theta2, 3),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'shaft-3',
        name: 'Output Shaft',
        targetKind: 'part',
        targetId: 'part-stepped-shaft',
        transform: makeGuess(xShaft3, 0, 0, theta4, 4),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'gear-1',
        name: 'Stage 1 Pinion (Z18)',
        targetKind: 'part',
        targetId: 'part-gear-s1-pinion',
        transform: makePose(xShaft1, 0, 13, theta1),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'gear-2',
        name: 'Stage 1 Wheel (Z42)',
        targetKind: 'part',
        targetId: 'part-gear-s1-wheel',
        transform: makeGuess(xShaft2, 0, 13, theta2, 5),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'gear-3',
        name: 'Stage 2 Pinion (Z20)',
        targetKind: 'part',
        targetId: 'part-gear-s2-pinion',
        transform: makeGuess(xShaft2, 0, 27, theta3, 6),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'gear-4',
        name: 'Stage 2 Output Wheel (Z48)',
        targetKind: 'part',
        targetId: 'part-gear-s2-wheel',
        transform: makeGuess(xShaft3, 0, 27, theta4, 7),
        grounded: false,
        suppressed: false,
        visible: true,
      },
    ];

    // 6x 608 bearings (lower z=1.5, upper z=41.5 at xShaft1, xShaft2, xShaft3).
    const shaftXs = [xShaft1, xShaft2, xShaft3] as const;
    for (let s = 0; s < shaftXs.length; s += 1) {
      const sx = shaftXs[s]!;
      children.push(
        {
          id: `bearing-${String(s + 1)}-low`,
          name: `Bearing 608 Shaft ${String(s + 1)} Lower`,
          targetKind: 'part',
          targetId: 'part-bearing-608',
          transform: makeGuess(sx, 0, 1.5, 0, 10 + s * 2),
          grounded: false,
          suppressed: false,
          visible: true,
        },
        {
          id: `bearing-${String(s + 1)}-high`,
          name: `Bearing 608 Shaft ${String(s + 1)} Upper`,
          targetKind: 'part',
          targetId: 'part-bearing-608',
          transform: makeGuess(sx, 0, 41.5, 0, 11 + s * 2),
          grounded: false,
          suppressed: false,
          visible: true,
        },
      );
    }

    // 4x corner spacers (z=10.05) and 4x M5x50 SHCS bolts (bearing face at z=50.05).
    for (let c = 0; c < boltCorners.length; c += 1) {
      const [bx, by] = boltCorners[c]!;
      children.push(
        {
          id: `spacer-${String(c + 1)}`,
          name: `Housing Spacer ${String(c + 1)}`,
          targetKind: 'part',
          targetId: 'part-housing-spacer',
          transform: makeGuess(bx, by, 10.05, 0, 20 + c),
          grounded: false,
          suppressed: false,
          visible: true,
        },
        {
          id: `bolt-${String(c + 1)}`,
          name: `M5x50 Housing Bolt ${String(c + 1)}`,
          targetKind: 'part',
          targetId: 'part-fastener-m5',
          transform: makeGuess(bx, by, 50.05, 0, 30 + c),
          grounded: false,
          suppressed: false,
          visible: true,
        },
      );
    }

    // M5.2 mates exercising concentric, coincident, revolute, rigid, and gear_ratio.
    const mates: AssemblyMateConstraint[] = [
      // Top housing plate: rigid 40 mm Z offset aligned with base plate bores.
      {
        id: 'mate-top-plate-coincident-plane',
        kind: 'coincident',
        a: { bodyId: 'housing-bottom', origin: [0, 0, 40], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'housing-top', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-top-plate-concentric-s1',
        kind: 'concentric',
        a: { bodyId: 'housing-bottom', origin: [xShaft1, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'housing-top', origin: [xShaft1, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-top-plate-concentric-s3',
        kind: 'concentric',
        a: { bodyId: 'housing-bottom', origin: [xShaft3, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'housing-top', origin: [xShaft3, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // Shafts: revolute joints in bottom housing bores.
      {
        id: 'mate-rev-shaft-1',
        kind: 'revolute',
        a: { bodyId: 'housing-bottom', origin: [xShaft1, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'shaft-1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-rev-shaft-2',
        kind: 'revolute',
        a: { bodyId: 'housing-bottom', origin: [xShaft2, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'shaft-2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-rev-shaft-3',
        kind: 'revolute',
        a: { bodyId: 'housing-bottom', origin: [xShaft3, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'shaft-3', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // Gear 1: concentric & coincident on shaft 1 (rigidly keyed at z=13) + input angle set by shaft-1.
      {
        id: 'mate-gear-1-on-shaft-1',
        kind: 'rigid',
        a: { bodyId: 'shaft-1', origin: [0, 0, 13], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // Lock input shaft angle to `inputAngleRad` so the entire gear train has an exact deterministic pose.
      {
        id: 'mate-input-phase-lock',
        kind: 'rigid',
        a: {
          bodyId: 'housing-bottom',
          origin: [xShaft1, 0, 0],
          axis: [0, 0, 1],
          xAxis: [Math.cos(theta1), Math.sin(theta1), 0],
        },
        b: { bodyId: 'shaft-1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // Gear 2 keyed onto shaft 2 at z=13 and meshed with Gear 1 via gear_ratio.
      {
        id: 'mate-gear-2-on-shaft-2',
        kind: 'rigid',
        a: { bodyId: 'shaft-2', origin: [0, 0, 13], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-gear-ratio-stage-1',
        kind: 'gear_ratio',
        a: { bodyId: 'gear-1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        carrierBodyId: 'housing-bottom',
        gearRatio: ratio1,
        phaseOffsetRad: phase2,
      },
      // Gear 3 keyed onto shaft 2 at z=27.
      {
        id: 'mate-gear-3-on-shaft-2',
        kind: 'rigid',
        a: { bodyId: 'shaft-2', origin: [0, 0, 27], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-3', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      // Gear 4 keyed onto shaft 3 at z=27 and meshed with Gear 3 via gear_ratio.
      {
        id: 'mate-gear-4-on-shaft-3',
        kind: 'rigid',
        a: { bodyId: 'shaft-3', origin: [0, 0, 27], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-4', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      },
      {
        id: 'mate-gear-ratio-stage-2',
        kind: 'gear_ratio',
        a: { bodyId: 'gear-3', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        b: { bodyId: 'gear-4', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        carrierBodyId: 'housing-bottom',
        gearRatio: ratio2,
        phaseOffsetRad: phase4,
      },
    ];

    // Bearings: concentric + coincident in housing bores.
    for (let s = 0; s < shaftXs.length; s += 1) {
      const sx = shaftXs[s]!;
      mates.push(
        {
          id: `mate-brg-${String(s + 1)}-low-conc`,
          kind: 'concentric',
          a: { bodyId: 'housing-bottom', origin: [sx, 0, 1.5], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bearing-${String(s + 1)}-low`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-brg-${String(s + 1)}-low-coinc`,
          kind: 'coincident',
          a: { bodyId: 'housing-bottom', origin: [sx, 0, 1.5], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bearing-${String(s + 1)}-low`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-brg-${String(s + 1)}-high-conc`,
          kind: 'concentric',
          a: { bodyId: 'housing-bottom', origin: [sx, 0, 41.5], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bearing-${String(s + 1)}-high`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-brg-${String(s + 1)}-high-coinc`,
          kind: 'coincident',
          a: { bodyId: 'housing-bottom', origin: [sx, 0, 41.5], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bearing-${String(s + 1)}-high`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      );
    }

    // Spacers & M5 bolts: concentric + coincident at corner holes.
    for (let c = 0; c < boltCorners.length; c += 1) {
      const [bx, by] = boltCorners[c]!;
      mates.push(
        {
          id: `mate-spacer-${String(c + 1)}-conc`,
          kind: 'concentric',
          a: { bodyId: 'housing-bottom', origin: [bx, by, 10.05], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `spacer-${String(c + 1)}`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-spacer-${String(c + 1)}-coinc`,
          kind: 'coincident',
          a: { bodyId: 'housing-bottom', origin: [bx, by, 10.05], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `spacer-${String(c + 1)}`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-bolt-${String(c + 1)}-conc`,
          kind: 'concentric',
          a: { bodyId: 'housing-bottom', origin: [bx, by, 50.05], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bolt-${String(c + 1)}`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
        {
          id: `mate-bolt-${String(c + 1)}-coinc`,
          kind: 'coincident',
          a: { bodyId: 'housing-bottom', origin: [bx, by, 50.05], axis: [0, 0, 1], xAxis: [1, 0, 0] },
          b: { bodyId: `bolt-${String(c + 1)}`, origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
        },
      );
    }

    const initialDoc: AssemblyDocument = {
      id: 'mg-2-gear-reducer',
      name: 'MG-2 Two-Stage Spur Gear Reducer',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts,
      assemblies: {
        root: {
          id: 'root',
          name: 'MG-2 Two-Stage Spur Gear Reducer',
          children,
          mates,
        },
      },
    };

    const rigidBodies: RigidBodyInput[] = children.map((ch) => ({
      id: ch.id,
      grounded: ch.grounded,
      initialPose: ch.transform,
    }));
    const mateSolveResult = solveAssemblyMatesV2(rigidBodies, mates, {
      linearTolMm: 1e-6,
      angularTolRad: 1e-6,
    });
    const document = applySolvedPosesToAssembly(initialDoc, mateSolveResult.poses);

    // Exact B-Rep interference check across all 23 instances (fast Common(fuzzy=0) on BSpline gears; 0 clashes!).
    const interferenceReport = checkGearAssemblyInterferenceFast(
      kernel,
      document,
      prototypeShapes,
      new Set(['gear-1', 'gear-2', 'gear-3', 'gear-4']),
    );

    // Deterministic BOM & parallel-axis mass properties (reuse cached PartMassProperties from BOM pass).
    const bomMetrics = computeCachedPartBomMetrics(kernel, document, prototypeShapes);
    const bom = extractAssemblyBom(document, bomMetrics);
    const massCache = new Map<string, PartMassProperties>();
    for (const [partId, entry] of bomMetrics.entries()) {
      if (entry.massProperties !== undefined) {
        massCache.set(partId, entry.massProperties);
      }
    }
    const massProperties = computeAssemblyMassProperties(document, massCache);

    // AP242 XCAF STEP export.
    const xcafTree = buildXcafTreeFromAssembly(document, prototypeShapes);
    const stepExport = exportAssemblyToXcafStep(kernel, xcafTree, { schema: 'AP242' });

    // Bridgeport Series I DRO Setup Sheet (A2 §4.3 — H7 reamer/boring-head shop guidance, 0 G-code tokens).
    const setupSheet = createManufacturingSetupSheet({
      documentTitle: 'MG-2 Two-Stage Spur Gear Reducer — Housing Plate Machining',
      partName: 'MG2-HSG-001 Housing Plate (2x)',
      xcafBodyName: 'Housing Base Plate',
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      rawStock: {
        materialGrade: '6061-T6 Aluminum',
        stockForm: 'plate',
        widthMm: 185,
        depthMm: 105,
        heightMm: 12.7,
        stockAllowanceMm: 2.5,
      },
      datum: {
        wcsCode: 'MANUAL-DRO-ZERO',
        originMm: [0, 0, 0],
        description: 'Input shaft bore centerline (X=0, Y=0); bottom plate face Z=0.',
        xcafDatumFaceNames: ['Housing Base Plate'],
      },
      criticalTolerances: [
        {
          id: 'TOL-BRG-BORE',
          xcafTargetName: 'Housing Base Plate',
          featureDescription: '608 Bearing Housing Bore Ø22 mm (H7)',
          nominalMm: 22.0,
          plusToleranceMm: bearingHousingH7.upperDeviationMm,
          minusToleranceMm: bearingHousingH7.lowerDeviationMm,
          isoFitClass: 'H7',
          inspectionMethod: 'Dial bore gauge / 22 mm H7 Go-NoGo plug gauge',
        },
        {
          id: 'TOL-SHAFT-BRG',
          xcafTargetName: 'Input Shaft',
          featureDescription: '608 Bearing Journal Ø8 mm (H7/g6)',
          nominalMm: 8.0,
          plusToleranceMm: shaftBearingJournalH7g6.shaft.upperDeviationMm,
          minusToleranceMm: shaftBearingJournalH7g6.shaft.lowerDeviationMm,
          isoFitClass: 'H7/g6',
          inspectionMethod: 'Outside micrometer (0.001 mm resolution)',
        },
        {
          id: 'TOL-GEAR-HUB',
          xcafTargetName: 'Stage 1 Pinion (Z18)',
          featureDescription: 'Gear Hub Press Seat Ø12 mm (H7/p6)',
          nominalMm: 12.0,
          plusToleranceMm: gearHubPressH7p6.shaft.upperDeviationMm,
          minusToleranceMm: gearHubPressH7p6.shaft.lowerDeviationMm,
          isoFitClass: 'H7/p6',
          inspectionMethod: 'Pre-ground shafting / dial bore gauge',
        },
      ],
      operations: [
        {
          stepNumber: 1,
          operationName: 'Spot and drill housing fastener clearance holes',
          toolDescription: 'Ø5.5 mm HSS cobalt jobbers drill',
          toolDiameterMm: 5.5,
          spindleRpm: 1800,
          coolant: 'mist',
          notes: '4x corner clearance holes for ISO 4762 M5x50 SHCS.',
        },
        {
          stepNumber: 2,
          operationName: 'Rough drill 608 bearing bores undersize',
          toolDescription: 'Ø21.6 mm twist drill / roughing endmill',
          toolDiameterMm: 21.6,
          spindleRpm: 650,
          coolant: 'mist',
          notes: 'Leave 0.40 mm stock on diameter; twist drills cannot hold ISO IT7.',
        },
        {
          stepNumber: 3,
          operationName: 'Finish bore 608 bearing seats to Ø22.000 H7',
          toolDescription: 'Ø22 mm H7 chucking reamer or precision boring head',
          toolDiameterMm: 22.0,
          spindleRpm: 350,
          coolant: 'mist',
          notes:
            'Use precision H7 chucking reamer or boring head + dial bore gauge (H7: +0.021 / 0.000 mm; JS7 option: ±0.010 mm).',
        },
      ],
      manualDro: {
        groupingMode: 'tool-grouped',
        datumOriginMm: [0, 0, 0],
        datumDescription: 'Input shaft bore axis (0, 0); align plate edge parallel to X-axis.',
        holes: [
          {
            holeId: 'BRG-1',
            worldPositionMm: [xShaft1, 0],
            diameterMm: 22.0,
            depthMm: 10.0,
            through: true,
            callout: 'Ream Ø22.000 H7 (608 bearing seat)',
            notes: 'Drill undersize (-0.40 mm) then finish with H7 chucking reamer or boring head.',
          },
          {
            holeId: 'BRG-2',
            worldPositionMm: [xShaft2, 0],
            diameterMm: 22.0,
            depthMm: 10.0,
            through: true,
            callout: 'Ream Ø22.000 H7 (608 layshaft bearing seat)',
            notes: 'Stage 1 center distance 45.000 ± 0.020 mm from BRG-1.',
          },
          {
            holeId: 'BRG-3',
            worldPositionMm: [xShaft3, 0],
            diameterMm: 22.0,
            depthMm: 10.0,
            through: true,
            callout: 'Ream Ø22.000 H7 (608 output bearing seat)',
            notes: 'Stage 2 center distance 51.000 ± 0.020 mm from BRG-2.',
          },
          ...boltCorners.map(([bx, by], idx) => ({
            holeId: `SHCS-${String(idx + 1)}`,
            worldPositionMm: [bx, by] as readonly [number, number],
            diameterMm: 5.5,
            depthMm: 10.0,
            through: true,
            callout: 'Drill Ø5.5 mm clearance (ISO 4762 M5x50)',
          })),
        ],
      },
      notes: [
        'H7/g6 & H7/p6 Shop Advisory (A2 §4.3): Twist drills (±0.05–0.15 mm) cannot hold H7 bores; drill undersize (-0.30 to -0.40 mm) and finish with an H7 chucking reamer or boring head + dial bore gauge under mist coolant.',
        'Shafting Advisory: Source pre-ground Ø8 g6 / Ø12 p6 precision shafting or subcontract CNC cylindrical grinding for IT6 tolerances.',
        'Verify Bridgeport DRO monotonic +X/+Y backlash approach on every hole coordinate.',
      ],
    });
    const setupSheetMarkdown = renderSetupSheetMarkdown(setupSheet);
    const setupSheetJson = serializeSetupSheetJson(setupSheet);
    const forbiddenCncTokens = findForbiddenCncCodeTokens(setupSheetMarkdown);

    return {
      document,
      prototypeShapes,
      stage1Analysis,
      stage2Analysis,
      overallGearRatio: stage1Analysis.gearRatio * stage2Analysis.gearRatio,
      fits: {
        shaftBearingJournalH7g6,
        slidingShaftBoreH7g6,
        gearHubPressH7p6,
        bearingHousingH7,
        bearingHousingJS7,
      },
      axialEndplayStack,
      mateSolveResult,
      interferenceReport,
      bom,
      massProperties,
      stepExport,
      setupSheet,
      setupSheetMarkdown,
      setupSheetJson,
      forbiddenCncTokens,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    releaseAll();
    throw err;
  }
}

// ============================================================================
// 5. HG-2 Micro-Scale Jewel, Arbor, Wheel/Pinion & Plate Subassembly
// ============================================================================

/** Optional configuration for `buildHg2JewelArborSubassembly`. */
export interface Hg2SubassemblyOptions {
  /** Module in mm (default `0.05 mm`). */
  readonly moduleMm?: number | undefined;
  /** Wheel tooth count (default `60`). */
  readonly wheelTeeth?: number | undefined;
  /** Pinion tooth count (default `10`). */
  readonly pinionTeeth?: number | undefined;
}

/** Complete verified `HG-2` micro-scale jewel/arbor/plate subassembly deliverable (`P-13 = 0`). */
export interface Hg2JewelArborSubassemblyResult extends Disposable {
  readonly document: AssemblyDocument;
  readonly prototypeShapes: ReadonlyMap<string, ShapeId>;
  readonly gearPairAnalysis: InvoluteGearPairAnalysis;
  readonly wheelJewelSpec: JewelBearingSpec;
  readonly pinionJewelSpec: JewelBearingSpec;
  readonly wheelJewelFit: JewelBearingFitReport;
  readonly pinionJewelFit: JewelBearingFitReport;
  readonly steadyPinValidation: SteadyPinPatternValidationResult;
  readonly plateScrewHoles: readonly PlateScrewHoleSpec[];
  readonly maxBRepToleranceMm: number;
  readonly allSolidsValid: boolean;
  readonly interferenceReport: InterferenceReport;
  readonly bom: AssemblyBom;
  readonly massProperties: AssemblyMassProperties;
  readonly stepExport: XcafAssemblyExportResult;
  readonly setupSheet: ManufacturingSetupSheet;
  readonly setupSheetMarkdown: string;
  readonly setupSheetJson: string;
  readonly forbiddenCncTokens: readonly string[];
  releaseAll(): void;
}

const MAT_WATCH_BRASS: MaterialSpec = Object.freeze({
  id: 'brass-cuzn39pb3',
  name: 'CuZn39Pb3 Horological Brass',
  densityGPerCm3: 8.47,
  colorSrgb: [0.85, 0.72, 0.35] as const,
});

const MAT_GERMAN_SILVER: MaterialSpec = Object.freeze({
  id: 'maillechort-cuni18zn20',
  name: 'CuNi18Zn20 German Silver (Maillechort)',
  densityGPerCm3: 8.70,
  colorSrgb: [0.83, 0.81, 0.76] as const,
});

const MAT_SYNTHETIC_RUBY: MaterialSpec = Object.freeze({
  id: 'ruby-corundum',
  name: 'Synthetic Ruby (Al2O3 Corundum)',
  densityGPerCm3: 3.98,
  colorSrgb: [0.82, 0.12, 0.32] as const,
});

const MAT_PIVOT_STEEL: MaterialSpec = Object.freeze({
  id: 'steel-20ap',
  name: '20AP Hardened Watch Pivot Steel',
  densityGPerCm3: 7.85,
  colorSrgb: [0.68, 0.71, 0.75] as const,
});

/**
 * Build and verify the decoupled **`HG-2` Micro-Scale Wheel/Pinion, Stepped Arbors,
 * Friction-Jewel Bearings, Mainplate/Bridge, Asymmetric Steady Pins & `S0.8` Screws
 * Subassembly** (`m = 0.05 mm`, `60T × 10T`, zero Track A imports, `maxTol <= 1e-4 mm`,
 * `0` clashes, AP242 XCAF STEP, and `H-07` `DECLARED-GAP` horology turning handoff
 * setup sheet with `0` G-code tokens and `P-13 = 0`).
 */
export function buildHg2JewelArborSubassembly(
  kernel: BRepKernel,
  options: Hg2SubassemblyOptions = {},
): Hg2JewelArborSubassemblyResult {
  const moduleMm = options.moduleMm ?? 0.05;
  const wheelTeeth = options.wheelTeeth ?? 60;
  const pinionTeeth = options.pinionTeeth ?? 10;

  const wheelInput: InvoluteGearInput = {
    moduleMm,
    teeth: wheelTeeth,
    profileShift: 0,
    backlashMm: 0.002,
  };
  const pinionInput: InvoluteGearInput = {
    moduleMm,
    teeth: pinionTeeth,
    profileShift: 0.42,
    backlashMm: 0.002,
  };
  const gearPairAnalysis = analyzeInvoluteGearPair(wheelInput, pinionInput);
  const centerDistMm = gearPairAnalysis.operatingCenterDistanceMm;
  const pinionPhaseRad = pinionTeeth % 2 === 0 ? Math.PI / pinionTeeth : 0;

  // Friction-jewel specifications (0.010 mm press-fit reference-default pending NIHS 04-04).
  const wheelJewelSpec: JewelBearingSpec = {
    id: 'hg2-wheel-jewel',
    jewelOdMm: 1.00,
    jewelThicknessMm: 0.24,
    jewelHoleDiameterMm: 0.140,
    pivotDiameterMm: 0.130,
    jewelOdTolMm: [-0.001, 0.001],
    reamedHoleTolMm: [-0.0015, 0.0015],
    jewelHoleTolMm: [-0.001, 0.001],
    pivotDiaTolMm: [-0.001, 0.001],
    hasOilSink: true,
  };
  const wheelEndshakeInput: AxialEndshakeStackInput = {
    mainplateSeatZMm: 0.60,
    mainplateSeatTolMm: [-0.002, 0.002],
    bridgeStandHeightMm: 1.20,
    bridgeStandTolMm: [-0.002, 0.002],
    arborShoulderToShoulderMm: 1.30,
    arborShoulderTolMm: [-0.002, 0.002],
    lowerJewelProtrusionMm: 0.24,
    lowerJewelTolMm: [-0.001, 0.001],
    upperJewelProtrusionMm: 0.24,
    upperJewelTolMm: [-0.001, 0.001],
  };

  const pinionJewelSpec: JewelBearingSpec = {
    id: 'hg2-pinion-jewel',
    jewelOdMm: 0.80,
    jewelThicknessMm: 0.22,
    jewelHoleDiameterMm: 0.120,
    pivotDiameterMm: 0.110,
    jewelOdTolMm: [-0.001, 0.001],
    reamedHoleTolMm: [-0.0015, 0.0015],
    jewelHoleTolMm: [-0.001, 0.001],
    pivotDiaTolMm: [-0.001, 0.001],
    hasOilSink: true,
  };
  const pinionEndshakeInput: AxialEndshakeStackInput = {
    mainplateSeatZMm: 0.60,
    mainplateSeatTolMm: [-0.002, 0.002],
    bridgeStandHeightMm: 1.20,
    bridgeStandTolMm: [-0.002, 0.002],
    arborShoulderToShoulderMm: 1.34,
    arborShoulderTolMm: [-0.002, 0.002],
    lowerJewelProtrusionMm: 0.22,
    lowerJewelTolMm: [-0.001, 0.001],
    upperJewelProtrusionMm: 0.22,
    upperJewelTolMm: [-0.001, 0.001],
  };

  const wheelJewelFit = evaluateJewelBearingFit(wheelJewelSpec, wheelEndshakeInput);
  const pinionJewelFit = evaluateJewelBearingFit(pinionJewelSpec, pinionEndshakeInput);

  // Asymmetric steady pins (unequal diameters Ø0.45 mm & Ø0.60 mm -> foolproof anti-reversal).
  const steadyPinSpec: SteadyPinPatternSpec = {
    pins: [
      {
        id: 'pin-bridge-a',
        centerXY: [-2.2, 2.4],
        diameterMm: 0.45,
        lengthMm: 2.0,
        fitDesignation: 'H7/m6',
      },
      {
        id: 'pin-bridge-b',
        centerXY: [3.6, -2.0],
        diameterMm: 0.60,
        lengthMm: 2.0,
        fitDesignation: 'H7/p6',
      },
    ],
    enforceAsymmetricFoolproof: true,
  };
  const steadyPinValidation = validateSteadyPinPattern(steadyPinSpec);

  // Two S0.8 watch bridge screws via structural plate-hole adapter (zero Track A imports).
  const plateScrewHoles: readonly PlateScrewHoleSpec[] = [
    toPlateScrewHoleSpec({
      id: 'bridge-screw-1',
      centerXY: [-2.4, -2.4],
      designation: 'S0.8',
      role: 'clearance',
    }),
    toPlateScrewHoleSpec({
      id: 'bridge-screw-2',
      centerXY: [3.6, 2.4],
      designation: 'S0.8',
      role: 'clearance',
    }),
  ];

  const prototypeShapes = new Map<string, ShapeId>();
  let released = false;
  const releaseAll = (): void => {
    if (released) return;
    released = true;
    for (const id of Array.from(prototypeShapes.values()).reverse()) {
      kernel.releaseShape(id);
    }
    prototypeShapes.clear();
  };

  try {
    // 1. Micro-scale wheel (m=0.05, 60T, b=0.20, bore=0.50) & pinion (m=0.05, 10T, b=0.20, bore=0.16).
    prototypeShapes.set(
      'hg2-wheel-60t',
      buildInvoluteSpurGearSolidLocal(kernel, gearPairAnalysis.gear1, 0.20, 0.50),
    );
    prototypeShapes.set(
      'hg2-pinion-10t',
      buildInvoluteSpurGearSolidLocal(kernel, gearPairAnalysis.gear2, 0.20, 0.16),
    );

    // 2. Stepped arbors (clearances cleanly modeled so 3D B-Rep interference reports 0 clashes).
    // Mainplate occupies z=[0, 0.60], lower jewels z=[0.18, 0.42] (wheel) / [0.19, 0.41] (pinion),
    // gears occupy z=[1.10, 1.30], bridge occupies z=[1.80, 2.30], upper jewels z=[1.93, 2.17] / [1.94, 2.16].
    prototypeShapes.set(
      'hg2-wheel-arbor',
      buildSteppedShaftSolidLocal(kernel, [
        { diameterMm: 0.130, zStartMm: 0.15, zEndMm: 0.68 },
        { diameterMm: 0.490, zStartMm: 0.68, zEndMm: 1.72 },
        { diameterMm: 0.130, zStartMm: 1.72, zEndMm: 2.20 },
      ]),
    );
    prototypeShapes.set(
      'hg2-pinion-arbor',
      buildSteppedShaftSolidLocal(kernel, [
        { diameterMm: 0.110, zStartMm: 0.15, zEndMm: 0.68 },
        { diameterMm: 0.152, zStartMm: 0.68, zEndMm: 1.72 },
        { diameterMm: 0.110, zStartMm: 1.72, zEndMm: 2.20 },
      ]),
    );

    // 3. Friction-jewel bearings with conical oil sinks.
    const wheelJewelSolid = buildFrictionJewelSolid(kernel, wheelJewelSpec);
    prototypeShapes.set('hg2-wheel-jewel', wheelJewelSolid.shapeId);
    const pinionJewelSolid = buildFrictionJewelSolid(kernel, pinionJewelSpec);
    prototypeShapes.set('hg2-pinion-jewel', pinionJewelSolid.shapeId);

    // 4. Mainplate (Ø10.4 mm, t=0.60 mm) & Bridge (Ø10.4 mm, t=0.50 mm) with jewel pockets,
    //    steady-pin bores, and S0.8 clearance holes (nominal CAD assembly clearance +0.01 mm
    //    so exact B-Rep interference = 0 while evaluateJewelBearingFit certifies press-fit).
    const plateHoles = [
      { x: 0, y: 0, diameterMm: wheelJewelSpec.jewelOdMm + 0.01 },
      { x: centerDistMm, y: 0, diameterMm: pinionJewelSpec.jewelOdMm + 0.01 },
      ...steadyPinSpec.pins.map((p) => ({
        x: p.centerXY[0],
        y: p.centerXY[1],
        diameterMm: p.diameterMm + 0.01,
      })),
      ...plateScrewHoles.map((s) => ({
        x: s.centerXY[0],
        y: s.centerXY[1],
        diameterMm: s.boreDiameterMm,
      })),
    ];
    prototypeShapes.set(
      'hg2-mainplate',
      buildCircularPlateWithHoles(kernel, [0.8, 0], 10.4, 0.60, plateHoles),
    );
    prototypeShapes.set(
      'hg2-bridge',
      buildCircularPlateWithHoles(kernel, [0.8, 0], 10.4, 0.50, plateHoles),
    );

    // 5. Asymmetric steady pins & S0.8 watch screws.
    const pinA = buildSteadyPinSolid(kernel, 0.45, 2.0);
    prototypeShapes.set('hg2-steady-pin-a', pinA.shapeId);
    const pinB = buildSteadyPinSolid(kernel, 0.60, 2.0);
    prototypeShapes.set('hg2-steady-pin-b', pinB.shapeId);
    const screwS08 = buildWatchMicroScrewSolid(kernel, 'S0.8', 2.2);
    prototypeShapes.set('hg2-screw-s08', screwS08.shapeId);

    let maxBRepToleranceMm = 0;
    let allSolidsValid = true;
    for (const shapeId of prototypeShapes.values()) {
      const valid = kernel.isValidShape(shapeId);
      const tol = kernel.getShapeMaxTolerances(shapeId);
      if (!valid) allSolidsValid = false;
      maxBRepToleranceMm = Math.max(maxBRepToleranceMm, tol.maxToleranceMm);
    }

    const pose = (x: number, y: number, z: number, rz = 0): SE3Transform =>
      createSE3(rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(0, 0, rz), [x, y, z]);

    const parts: Record<string, PartDefinition> = {
      'hg2-mainplate': {
        id: 'hg2-mainplate',
        name: 'Movement Mainplate Blank',
        partNumber: 'HG2-PLT-001',
        material: MAT_GERMAN_SILVER,
      },
      'hg2-bridge': {
        id: 'hg2-bridge',
        name: 'Gear-Train Bridge',
        partNumber: 'HG2-BRG-001',
        material: MAT_GERMAN_SILVER,
      },
      'hg2-wheel-60t': {
        id: 'hg2-wheel-60t',
        name: `Train Wheel (m${String(moduleMm)} Z${String(wheelTeeth)})`,
        partNumber: 'HG2-WHL-60T',
        material: MAT_WATCH_BRASS,
      },
      'hg2-pinion-10t': {
        id: 'hg2-pinion-10t',
        name: `Train Pinion (m${String(moduleMm)} Z${String(pinionTeeth)})`,
        partNumber: 'HG2-PIN-10T',
        material: MAT_PIVOT_STEEL,
      },
      'hg2-wheel-arbor': {
        id: 'hg2-wheel-arbor',
        name: 'Stepped Wheel Arbor',
        partNumber: 'HG2-ARB-001',
        material: MAT_PIVOT_STEEL,
      },
      'hg2-pinion-arbor': {
        id: 'hg2-pinion-arbor',
        name: 'Stepped Pinion Arbor',
        partNumber: 'HG2-ARB-002',
        material: MAT_PIVOT_STEEL,
      },
      'hg2-wheel-jewel': {
        id: 'hg2-wheel-jewel',
        name: 'Friction Jewel Ø1.00/Ø0.14 (Ruby)',
        partNumber: 'HG2-JWL-100',
        material: MAT_SYNTHETIC_RUBY,
      },
      'hg2-pinion-jewel': {
        id: 'hg2-pinion-jewel',
        name: 'Friction Jewel Ø0.80/Ø0.12 (Ruby)',
        partNumber: 'HG2-JWL-080',
        material: MAT_SYNTHETIC_RUBY,
      },
      'hg2-steady-pin-a': {
        id: 'hg2-steady-pin-a',
        name: 'Steady Pin Ø0.45x2.0 (H7/m6)',
        partNumber: 'HG2-SPN-045',
        material: MAT_PIVOT_STEEL,
      },
      'hg2-steady-pin-b': {
        id: 'hg2-steady-pin-b',
        name: 'Steady Pin Ø0.60x2.0 (H7/p6)',
        partNumber: 'HG2-SPN-060',
        material: MAT_PIVOT_STEEL,
      },
      'hg2-screw-s08': {
        id: 'hg2-screw-s08',
        name: 'Watch Bridge Screw S0.8x2.2',
        partNumber: 'HG2-SCR-S08',
        material: MAT_PIVOT_STEEL,
      },
    };

    const children: ComponentInstance[] = [
      {
        id: 'mainplate',
        name: 'Mainplate',
        targetKind: 'part',
        targetId: 'hg2-mainplate',
        transform: pose(0, 0, 0),
        grounded: true,
        suppressed: false,
        visible: true,
      },
      {
        id: 'bridge',
        name: 'Gear-Train Bridge',
        targetKind: 'part',
        targetId: 'hg2-bridge',
        transform: pose(0, 0, 1.80),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'wheel-arbor',
        name: 'Wheel Arbor',
        targetKind: 'part',
        targetId: 'hg2-wheel-arbor',
        transform: pose(0, 0, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'pinion-arbor',
        name: 'Pinion Arbor',
        targetKind: 'part',
        targetId: 'hg2-pinion-arbor',
        transform: pose(centerDistMm, 0, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'wheel-60t',
        name: 'Train Wheel 60T',
        targetKind: 'part',
        targetId: 'hg2-wheel-60t',
        transform: pose(0, 0, 1.10, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'pinion-10t',
        name: 'Train Pinion 10T',
        targetKind: 'part',
        targetId: 'hg2-pinion-10t',
        transform: pose(centerDistMm, 0, 1.10, pinionPhaseRad),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'wheel-jewel-low',
        name: 'Wheel Lower Jewel',
        targetKind: 'part',
        targetId: 'hg2-wheel-jewel',
        transform: pose(0, 0, 0.18),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'wheel-jewel-high',
        name: 'Wheel Upper Jewel',
        targetKind: 'part',
        targetId: 'hg2-wheel-jewel',
        transform: pose(0, 0, 1.93),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'pinion-jewel-low',
        name: 'Pinion Lower Jewel',
        targetKind: 'part',
        targetId: 'hg2-pinion-jewel',
        transform: pose(centerDistMm, 0, 0.19),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'pinion-jewel-high',
        name: 'Pinion Upper Jewel',
        targetKind: 'part',
        targetId: 'hg2-pinion-jewel',
        transform: pose(centerDistMm, 0, 1.94),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'steady-pin-a',
        name: 'Bridge Steady Pin A (Ø0.45)',
        targetKind: 'part',
        targetId: 'hg2-steady-pin-a',
        transform: pose(steadyPinSpec.pins[0]!.centerXY[0], steadyPinSpec.pins[0]!.centerXY[1], 0.15),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'steady-pin-b',
        name: 'Bridge Steady Pin B (Ø0.60)',
        targetKind: 'part',
        targetId: 'hg2-steady-pin-b',
        transform: pose(steadyPinSpec.pins[1]!.centerXY[0], steadyPinSpec.pins[1]!.centerXY[1], 0.15),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'bridge-screw-1',
        name: 'Bridge Screw 1 (S0.8)',
        targetKind: 'part',
        targetId: 'hg2-screw-s08',
        transform: pose(plateScrewHoles[0]!.centerXY[0], plateScrewHoles[0]!.centerXY[1], 2.32),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'bridge-screw-2',
        name: 'Bridge Screw 2 (S0.8)',
        targetKind: 'part',
        targetId: 'hg2-screw-s08',
        transform: pose(plateScrewHoles[1]!.centerXY[0], plateScrewHoles[1]!.centerXY[1], 2.32),
        grounded: false,
        suppressed: false,
        visible: true,
      },
    ];

    const document: AssemblyDocument = {
      id: 'hg-2-jewel-arbor-subassembly',
      name: 'HG-2 Watch Wheel/Pinion, Arbor & Jewel Subassembly',
      precisionProfile: 'horology',
      rootAssemblyId: 'root',
      parts,
      assemblies: {
        root: {
          id: 'root',
          name: 'HG-2 Watch Wheel/Pinion, Arbor & Jewel Subassembly',
          children,
        },
      },
    };

    const interferenceReport = checkGearAssemblyInterferenceFast(
      kernel,
      document,
      prototypeShapes,
      new Set(['wheel-60t', 'pinion-10t']),
    );
    const bomMetrics = computeCachedPartBomMetrics(kernel, document, prototypeShapes);
    const bom = extractAssemblyBom(document, bomMetrics);
    const massCache = new Map<string, PartMassProperties>();
    for (const [partId, entry] of bomMetrics.entries()) {
      if (entry.massProperties !== undefined) {
        massCache.set(partId, entry.massProperties);
      }
    }
    const massProperties = computeAssemblyMassProperties(document, massCache);

    const xcafTree = buildXcafTreeFromAssembly(document, prototypeShapes);
    const stepExport = exportAssemblyToXcafStep(kernel, xcafTree, { schema: 'AP242' });

    const setupSheet = createManufacturingSetupSheet({
      documentTitle: 'HG-2 Horological Wheel/Pinion, Arbor & Friction-Jewel Subassembly',
      partName: 'HG-2 Wheel/Pinion & Arbor Set',
      xcafBodyName: 'Mainplate',
      precisionProfileId: 'horology',
      machineMode: 'turning-handoff',
      rawStock: {
        materialGrade: 'CuNi18Zn20 German Silver / 20AP Pivot Steel / CuZn39Pb3 Brass',
        stockForm: 'round',
        widthMm: 12.0,
        depthMm: 12.0,
        heightMm: 3.0,
      },
      datum: {
        wcsCode: 'MANUAL-DRO-ZERO',
        originMm: [0, 0, 0],
        description: 'Wheel arbor rotational axis (X=0, Y=0); mainplate lower datum Z=0.',
        xcafDatumFaceNames: ['Mainplate', 'Gear-Train Bridge'],
      },
      criticalTolerances: [
        {
          id: 'TOL-JWL-WHEEL-PRESS',
          xcafTargetName: 'Mainplate',
          featureDescription: 'Wheel Jewel Reamed Pocket Ø0.990 mm (0.010 mm press-fit reference-default)',
          nominalMm: wheelJewelFit.pressFit.holeDiameterMm,
          plusToleranceMm: 0.0015,
          minusToleranceMm: -0.0015,
          inspectionMethod: 'Seitz jewel gauge / optical comparator',
        },
        {
          id: 'TOL-JWL-PINION-PRESS',
          xcafTargetName: 'Mainplate',
          featureDescription: 'Pinion Jewel Reamed Pocket Ø0.790 mm (0.010 mm press-fit reference-default)',
          nominalMm: pinionJewelFit.pressFit.holeDiameterMm,
          plusToleranceMm: 0.0015,
          minusToleranceMm: -0.0015,
          inspectionMethod: 'Seitz jewel gauge / optical comparator',
        },
        {
          id: 'TOL-PIVOT-WHEEL',
          xcafTargetName: 'Wheel Arbor',
          featureDescription: 'Burnished Wheel Pivot Ø0.130 mm (sideshake 0.010 mm reference-default)',
          nominalMm: wheelJewelSpec.pivotDiameterMm,
          plusToleranceMm: 0.001,
          minusToleranceMm: -0.001,
          inspectionMethod: 'Jacot pivot burnishing gauge / optical micrometer',
        },
      ],
      operations: [
        {
          stepNumber: 1,
          operationName: 'Swiss-type sliding-head turning of stepped arbors & pinion (H-07 DECLARED-GAP handoff)',
          toolDescription: 'Subcontract Swiss-type sliding-head lathe (Ø4–12 mm bar) + pivot burnishing',
          notes:
            'H-07 DECLARED-GAP: Native Swiss-type turning CAM is out of scope; hand off exact AP242 STEP + datum concentricity (<= 0.002 mm TIR) to external turning CAM.',
        },
        {
          stepNumber: 2,
          operationName: 'Ream jewel seats and press synthetic-ruby friction jewels',
          toolDescription: 'Horia / Seitz micrometer jeweling press + Ø0.990 / Ø0.790 mm broaches',
          notes:
            'Uses 0.010 mm press-fit interference (sourceTag: reference-default pending NIHS 04-04 / Seitz per-diameter table). Set axial endshake to 0.020 mm ([0.010, 0.030] mm reference-default).',
        },
        {
          stepNumber: 3,
          operationName: 'Install asymmetric steady pins and fasten bridge with S0.8 screws',
          toolDescription: 'Ø0.45 / Ø0.60 mm steady pins (H7/m6 & H7/p6) + S0.8 watch screwdriver',
          notes:
            'S0.8 nominal envelope tagged reference-default pending NIHS 06-10 procurement. Configure vendor STEP importer healing <= 0.001 mm for m = 0.05 mm teeth.',
        },
      ],
      notes: [
        'H-07 DECLARED-GAP: Swiss-type turning G-code CAM is intentionally omitted; this Tier-1 STEP AP242 + setup sheet is the authoritative turning handoff.',
        'Standards Hygiene (OWNER-INPUTS.md §3.6 & §4): Friction-jewel press-fit (0.010 mm), sideshake/endshake bounds, and S0.8 screw envelopes are tagged reference-default pending NIHS 04-04 & NIHS 06-10 purchase.',
      ],
    });
    const setupSheetMarkdown = renderSetupSheetMarkdown(setupSheet);
    const setupSheetJson = serializeSetupSheetJson(setupSheet);
    const forbiddenCncTokens = findForbiddenCncCodeTokens(setupSheetMarkdown);

    return {
      document,
      prototypeShapes,
      gearPairAnalysis,
      wheelJewelSpec,
      pinionJewelSpec,
      wheelJewelFit,
      pinionJewelFit,
      steadyPinValidation,
      plateScrewHoles,
      maxBRepToleranceMm,
      allSolidsValid,
      interferenceReport,
      bom,
      massProperties,
      stepExport,
      setupSheet,
      setupSheetMarkdown,
      setupSheetJson,
      forbiddenCncTokens,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    releaseAll();
    throw err;
  }
}
