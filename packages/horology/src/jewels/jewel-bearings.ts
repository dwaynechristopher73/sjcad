/**
 * Horological Friction-Jewel Bearings, Press-Fit / Sideshake / Endshake Tolerance
 * Engine, and Pure-BRepKernel 3D Jewel & Pocket Builders (`M6.2`, `H-04`, `P-13 = 0`).
 *
 * Reuses read-only `computeFrictionJewelPressFit()` (`0.010 mm` default per
 * `OWNER-INPUTS.md` §3.6) and `analyzeToleranceStack()` (`tolerance-stack.ts`).
 *
 * Zero copyrighted NIHS 04-04 or Seitz per-diameter tables are committed; all
 * unverified defaults are explicitly tagged `sourceTag: 'reference-default'` with
 * runtime overrides (`sourceTag: 'owner-verified-nihs'`).
 */

import type {
  BRepKernel,
  PlanarCurve2DSegment,
  ShapeId,
  SketchPlaneFrame,
  Vec3,
} from '@sjcad/kernel';
import {
  computeFrictionJewelPressFit,
  DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
  HorologyMathError,
  type FrictionJewelPressFitResult,
} from '../iso-286.js';
import {
  analyzeToleranceStack,
  type ToleranceContributor,
  type ToleranceStackAnalysis,
} from '../tolerance-stack.js';

/** Provenance tag distinguishing unverified reference defaults from owner-verified NIHS data. */
export type HorologyReferenceTag = 'reference-default' | 'owner-verified-nihs';

/** Reference-default radial sideshake (diametral clearance `jewelHole - pivotDia`) bounds in mm (pending NIHS 04-04). */
export const DEFAULT_JEWEL_SIDESHAKE_BOUNDS_MM: readonly [min: number, max: number] = Object.freeze(
  [0.005, 0.015] as const,
);

/** Reference-default axial endshake bounds in mm (pending NIHS 04-04). */
export const DEFAULT_JEWEL_ENDSHAKE_BOUNDS_MM: readonly [min: number, max: number] = Object.freeze(
  [0.010, 0.030] as const,
);

/** Default horology shop bilateral tolerances in mm (`±1 µm` ruby OD/bore, `±2 µm` reamed pocket, `±1.5 µm` burnished pivot). */
export const DEFAULT_JEWEL_OD_TOL_MM: readonly [lower: number, upper: number] = Object.freeze([
  -0.001, 0.001,
] as const);
export const DEFAULT_REAMED_HOLE_TOL_MM: readonly [lower: number, upper: number] = Object.freeze([
  -0.002, 0.002,
] as const);
export const DEFAULT_JEWEL_HOLE_TOL_MM: readonly [lower: number, upper: number] = Object.freeze([
  -0.001, 0.001,
] as const);
export const DEFAULT_PIVOT_DIA_TOL_MM: readonly [lower: number, upper: number] = Object.freeze([
  -0.0015, 0.0015,
] as const);

const DEFAULT_CITATION_NOTE =
  'Reference-default friction-jewel press-fit (0.010 mm per OWNER-INPUTS.md §3.6) and sideshake [0.005, 0.015] mm / endshake [0.010, 0.030] mm bands pending owner NIHS 04-04 / Seitz table procurement (OWNER-INPUTS.md §4).';

const OWNER_VERIFIED_DEFAULT_CITATION =
  'Owner-verified NIHS 04-04 / Seitz friction-jewel press-fit and shake parameters supplied at runtime.';

/** Parametric synthetic-ruby friction-jewel bearing + mating pivot/plate stack specification (canonical mm). */
export interface JewelBearingSpec {
  readonly id: string;
  /** Nominal jewel outer diameter OD (e.g. 0.70 .. 2.20 mm, Seitz/NIHS 94-10 class). */
  readonly jewelOdMm: number;
  /** Jewel thickness along axis (e.g. 0.20 .. 0.45 mm). */
  readonly jewelThicknessMm: number;
  /** Jewel olive/straight bore diameter (pivot hole, e.g. 0.08 .. 0.30 mm). */
  readonly jewelHoleDiameterMm: number;
  /** Mating arbor pivot diameter (e.g. 0.07 .. 0.29 mm). */
  readonly pivotDiameterMm: number;
  /** Optional bilateral tolerances (mm); defaults to horology 1–2 µm shop class when omitted. */
  readonly jewelOdTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly reamedHoleTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly jewelHoleTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly pivotDiaTolMm?: readonly [lower: number, upper: number] | undefined;
  /**
   * Press-fit nominal radial-diameter interference (default 0.010 mm per OWNER-INPUTS.md §3.6,
   * explicitly tagged `reference-default` until NIHS 04-04 / Seitz per-diameter spike closes).
   */
  readonly pressFitInterferenceMm?: number | undefined;
  /** Target radial sideshake (diametral clearance = jewelHole - pivotDia) bounds [min, max] mm (default [0.005, 0.015]). */
  readonly targetSideshakeMm?: readonly [min: number, max: number] | undefined;
  /** Target axial endshake bounds [min, max] mm (default [0.010, 0.030]). */
  readonly targetEndshakeMm?: readonly [min: number, max: number] | undefined;
  readonly hasOilSink?: boolean | undefined;
  readonly hasEndstone?: boolean | undefined;
  /** Optional provenance override (`'owner-verified-nihs'` when backed by owner-procured standard values). */
  readonly sourceTag?: HorologyReferenceTag | undefined;
  /** Optional citation note overriding the default reference-default provenance message. */
  readonly citationNote?: string | undefined;
}

/** Axial arbor/plate/bridge/jewel stack inputs for computing endshake (`H-04`). */
export interface AxialEndshakeStackInput {
  readonly mainplateSeatZMm: number;
  readonly mainplateSeatTolMm: readonly [lower: number, upper: number];
  readonly bridgeStandHeightMm: number;
  readonly bridgeStandTolMm: readonly [lower: number, upper: number];
  readonly arborShoulderToShoulderMm: number;
  readonly arborShoulderTolMm: readonly [lower: number, upper: number];
  readonly lowerJewelProtrusionMm: number;
  readonly lowerJewelTolMm: readonly [lower: number, upper: number];
  readonly upperJewelProtrusionMm: number;
  readonly upperJewelTolMm: readonly [lower: number, upper: number];
  readonly targetEndshakeMm?: readonly [min: number, max: number] | undefined;
}

/** Complete press-fit, radial sideshake, and optional axial endshake evaluation report. */
export interface JewelBearingFitReport {
  readonly specId: string;
  readonly sourceTag: HorologyReferenceTag;
  readonly citationNote: string;
  readonly pressFit: FrictionJewelPressFitResult;
  /** Press-fit interference tolerance stack (`jewelOd - reamedHole`), must stay > 0 in worst-case/RSS. */
  readonly pressFitStack: ToleranceStackAnalysis;
  /** Radial sideshake diametral clearance stack (`jewelHole - pivotDia`). */
  readonly sideshakeStack: ToleranceStackAnalysis;
  /** Optional axial endshake stack when plate/bridge/arbor heights are supplied. */
  readonly endshakeStack?: ToleranceStackAnalysis | undefined;
  readonly allWithinSpecRss: boolean;
  readonly allWithinSpecWorstCase: boolean;
  readonly warnings: readonly string[];
}

/** Result of building a 3D B-Rep friction-jewel solid via `BRepKernel`. */
export interface JewelSolidBuildResult {
  readonly shapeId: ShapeId;
  readonly specId: string;
  readonly outerDiameterMm: number;
  readonly boreDiameterMm: number;
  readonly thicknessMm: number;
  readonly hasOilSink: boolean;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

/** Result of building a 3D B-Rep reamed jewel pocket subtraction cylinder tool via `BRepKernel`. */
export interface JewelPocketToolResult {
  readonly shapeId: ShapeId;
  readonly specId: string;
  readonly reamedHoleDiameterMm: number;
  readonly interferenceMm: number;
  readonly depthMm: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `${label} must be finite and > 0 mm; received ${String(value)}.`,
    );
  }
}

function assertFiniteNumber(value: number, label: string): void {
  if (!Number.isFinite(value)) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `${label} must be a finite number; received ${String(value)}.`,
    );
  }
}

function assertValidTolerancePair(
  pair: readonly [lower: number, upper: number],
  label: string,
): void {
  if (!Number.isFinite(pair[0]) || !Number.isFinite(pair[1]) || pair[0] > pair[1]) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `${label} must satisfy finite lower <= upper; received [${String(pair[0])}, ${String(pair[1])}].`,
    );
  }
}

function assertValidTargetBounds(
  bounds: readonly [min: number, max: number],
  label: string,
): void {
  if (
    !Number.isFinite(bounds[0]) ||
    !Number.isFinite(bounds[1]) ||
    bounds[0] < 0 ||
    bounds[1] <= bounds[0]
  ) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `${label} must satisfy finite 0 <= min < max; received [${String(bounds[0])}, ${String(bounds[1])}].`,
    );
  }
}

function assertValidOrigin(origin: Vec3, label: string): void {
  if (
    !Number.isFinite(origin[0]) ||
    !Number.isFinite(origin[1]) ||
    !Number.isFinite(origin[2])
  ) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `${label} must contain finite coordinates; received [${String(origin[0])}, ${String(origin[1])}, ${String(origin[2])}].`,
    );
  }
}

function validateJewelBearingSpec(spec: JewelBearingSpec): void {
  if (typeof spec.id !== 'string' || spec.id.trim().length === 0) {
    throw new HorologyMathError('INVALID_JEWEL_SPEC', 'JewelBearingSpec.id must be a non-empty string.');
  }
  assertPositiveFinite(spec.jewelOdMm, 'jewelOdMm');
  assertPositiveFinite(spec.jewelThicknessMm, 'jewelThicknessMm');
  assertPositiveFinite(spec.jewelHoleDiameterMm, 'jewelHoleDiameterMm');
  assertPositiveFinite(spec.pivotDiameterMm, 'pivotDiameterMm');

  if (spec.jewelHoleDiameterMm >= spec.jewelOdMm) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `jewelHoleDiameterMm (${String(spec.jewelHoleDiameterMm)} mm) must be strictly less than jewelOdMm (${String(spec.jewelOdMm)} mm).`,
    );
  }
  if (spec.pivotDiameterMm >= spec.jewelHoleDiameterMm) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `pivotDiameterMm (${String(spec.pivotDiameterMm)} mm) must be strictly less than jewelHoleDiameterMm (${String(spec.jewelHoleDiameterMm)} mm) to maintain positive radial sideshake.`,
    );
  }

  if (spec.jewelOdTolMm !== undefined) {
    assertValidTolerancePair(spec.jewelOdTolMm, 'jewelOdTolMm');
  }
  if (spec.reamedHoleTolMm !== undefined) {
    assertValidTolerancePair(spec.reamedHoleTolMm, 'reamedHoleTolMm');
  }
  if (spec.jewelHoleTolMm !== undefined) {
    assertValidTolerancePair(spec.jewelHoleTolMm, 'jewelHoleTolMm');
  }
  if (spec.pivotDiaTolMm !== undefined) {
    assertValidTolerancePair(spec.pivotDiaTolMm, 'pivotDiaTolMm');
  }
  if (spec.targetSideshakeMm !== undefined) {
    assertValidTargetBounds(spec.targetSideshakeMm, 'targetSideshakeMm');
  }
  if (spec.targetEndshakeMm !== undefined) {
    assertValidTargetBounds(spec.targetEndshakeMm, 'targetEndshakeMm');
  }
}

function validateEndshakeInput(input: AxialEndshakeStackInput): void {
  assertFiniteNumber(input.mainplateSeatZMm, 'endshakeInput.mainplateSeatZMm');
  assertFiniteNumber(input.bridgeStandHeightMm, 'endshakeInput.bridgeStandHeightMm');
  assertPositiveFinite(input.arborShoulderToShoulderMm, 'endshakeInput.arborShoulderToShoulderMm');
  assertFiniteNumber(input.lowerJewelProtrusionMm, 'endshakeInput.lowerJewelProtrusionMm');
  assertFiniteNumber(input.upperJewelProtrusionMm, 'endshakeInput.upperJewelProtrusionMm');

  assertValidTolerancePair(input.mainplateSeatTolMm, 'endshakeInput.mainplateSeatTolMm');
  assertValidTolerancePair(input.bridgeStandTolMm, 'endshakeInput.bridgeStandTolMm');
  assertValidTolerancePair(input.arborShoulderTolMm, 'endshakeInput.arborShoulderTolMm');
  assertValidTolerancePair(input.lowerJewelTolMm, 'endshakeInput.lowerJewelTolMm');
  assertValidTolerancePair(input.upperJewelTolMm, 'endshakeInput.upperJewelTolMm');

  if (input.targetEndshakeMm !== undefined) {
    assertValidTargetBounds(input.targetEndshakeMm, 'endshakeInput.targetEndshakeMm');
  }
}

/**
 * Evaluate friction-jewel press-fit interference, radial sideshake clearance, and optional
 * axial endshake tolerance stacks by delegating directly to read-only `computeFrictionJewelPressFit()`
 * and `analyzeToleranceStack()`.
 */
export function evaluateJewelBearingFit(
  spec: JewelBearingSpec,
  endshakeInput?: AxialEndshakeStackInput,
): JewelBearingFitReport {
  validateJewelBearingSpec(spec);
  if (endshakeInput !== undefined) {
    validateEndshakeInput(endshakeInput);
  }

  const interferenceMm = spec.pressFitInterferenceMm ?? DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM;
  const pressFit = computeFrictionJewelPressFit(spec.jewelOdMm, interferenceMm);

  const jewelOdTol = spec.jewelOdTolMm ?? DEFAULT_JEWEL_OD_TOL_MM;
  const reamedHoleTol = spec.reamedHoleTolMm ?? DEFAULT_REAMED_HOLE_TOL_MM;
  const jewelHoleTol = spec.jewelHoleTolMm ?? DEFAULT_JEWEL_HOLE_TOL_MM;
  const pivotDiaTol = spec.pivotDiaTolMm ?? DEFAULT_PIVOT_DIA_TOL_MM;
  const targetSideshake = spec.targetSideshakeMm ?? DEFAULT_JEWEL_SIDESHAKE_BOUNDS_MM;

  // 1. Press-fit interference stack: I = +jewelOd - reamedHole
  const pressFitLslMm = Math.min(0.002, pressFit.interferenceMm * 0.25);
  const pressFitUslMm = Math.max(pressFit.interferenceMm * 2.5, pressFitLslMm + 0.01);
  const pressFitContributors: readonly ToleranceContributor[] = [
    {
      id: `${spec.id}:jewel-od`,
      label: 'Jewel outer diameter (OD)',
      nominalMm: spec.jewelOdMm,
      lowerTolMm: jewelOdTol[0],
      upperTolMm: jewelOdTol[1],
      direction: 1,
    },
    {
      id: `${spec.id}:reamed-hole`,
      label: 'Reamed plate jewel pocket diameter',
      nominalMm: pressFit.holeDiameterMm,
      lowerTolMm: reamedHoleTol[0],
      upperTolMm: reamedHoleTol[1],
      direction: -1,
    },
  ];
  const pressFitStack = analyzeToleranceStack({
    contributors: pressFitContributors,
    lslMm: pressFitLslMm,
    uslMm: pressFitUslMm,
  });

  // 2. Radial sideshake stack: S = +jewelHole - pivotDia
  const sideshakeContributors: readonly ToleranceContributor[] = [
    {
      id: `${spec.id}:jewel-hole`,
      label: 'Jewel bore diameter',
      nominalMm: spec.jewelHoleDiameterMm,
      lowerTolMm: jewelHoleTol[0],
      upperTolMm: jewelHoleTol[1],
      direction: 1,
    },
    {
      id: `${spec.id}:pivot-dia`,
      label: 'Arbor pivot diameter',
      nominalMm: spec.pivotDiameterMm,
      lowerTolMm: pivotDiaTol[0],
      upperTolMm: pivotDiaTol[1],
      direction: -1,
    },
  ];
  const sideshakeStack = analyzeToleranceStack({
    contributors: sideshakeContributors,
    lslMm: targetSideshake[0],
    uslMm: targetSideshake[1],
  });

  // 3. Optional axial endshake stack:
  //    E = +mainplateSeatZ + bridgeStandHeight - arborShoulderToShoulder - lowerJewelProtrusion - upperJewelProtrusion
  let endshakeStack: ToleranceStackAnalysis | undefined;
  if (endshakeInput !== undefined) {
    const targetEndshake =
      endshakeInput.targetEndshakeMm ?? spec.targetEndshakeMm ?? DEFAULT_JEWEL_ENDSHAKE_BOUNDS_MM;
    const endshakeContributors: readonly ToleranceContributor[] = [
      {
        id: `${spec.id}:mainplate-seat`,
        label: 'Mainplate jewel seat height',
        nominalMm: endshakeInput.mainplateSeatZMm,
        lowerTolMm: endshakeInput.mainplateSeatTolMm[0],
        upperTolMm: endshakeInput.mainplateSeatTolMm[1],
        direction: 1,
      },
      {
        id: `${spec.id}:bridge-stand`,
        label: 'Bridge stand height',
        nominalMm: endshakeInput.bridgeStandHeightMm,
        lowerTolMm: endshakeInput.bridgeStandTolMm[0],
        upperTolMm: endshakeInput.bridgeStandTolMm[1],
        direction: 1,
      },
      {
        id: `${spec.id}:arbor-shoulder`,
        label: 'Arbor shoulder-to-shoulder length',
        nominalMm: endshakeInput.arborShoulderToShoulderMm,
        lowerTolMm: endshakeInput.arborShoulderTolMm[0],
        upperTolMm: endshakeInput.arborShoulderTolMm[1],
        direction: -1,
      },
      {
        id: `${spec.id}:lower-jewel-protrusion`,
        label: 'Lower jewel axial protrusion',
        nominalMm: endshakeInput.lowerJewelProtrusionMm,
        lowerTolMm: endshakeInput.lowerJewelTolMm[0],
        upperTolMm: endshakeInput.lowerJewelTolMm[1],
        direction: -1,
      },
      {
        id: `${spec.id}:upper-jewel-protrusion`,
        label: 'Upper jewel axial protrusion',
        nominalMm: endshakeInput.upperJewelProtrusionMm,
        lowerTolMm: endshakeInput.upperJewelTolMm[0],
        upperTolMm: endshakeInput.upperJewelTolMm[1],
        direction: -1,
      },
    ];
    endshakeStack = analyzeToleranceStack({
      contributors: endshakeContributors,
      lslMm: targetEndshake[0],
      uslMm: targetEndshake[1],
    });
  }

  const warnings: string[] = [];
  if (pressFitStack.worstCase.minMm <= 0) {
    warnings.push(
      `Press-fit worst-case interference drops to ${(pressFitStack.worstCase.minMm * 1e3).toFixed(2)} µm (<= 0 µm): jewel may loosen in plate.`,
    );
  } else if (pressFitStack.capability?.withinSpecWorstCase === false) {
    warnings.push(
      `Press-fit worst-case band [${(pressFitStack.worstCase.minMm * 1e3).toFixed(2)}, ${(pressFitStack.worstCase.maxMm * 1e3).toFixed(2)}] µm exceeds target [${(pressFitLslMm * 1e3).toFixed(2)}, ${(pressFitUslMm * 1e3).toFixed(2)}] µm.`,
    );
  }
  if (pressFitStack.rss.minMm <= 0 || pressFitStack.capability?.withinSpecRss === false) {
    warnings.push(
      `Press-fit RSS band [${(pressFitStack.rss.minMm * 1e3).toFixed(2)}, ${(pressFitStack.rss.maxMm * 1e3).toFixed(2)}] µm is out of specification.`,
    );
  }

  if (sideshakeStack.worstCase.minMm <= 0) {
    warnings.push(
      `Radial sideshake worst-case clearance drops to ${(sideshakeStack.worstCase.minMm * 1e3).toFixed(2)} µm (<= 0 µm): pivot seizure risk.`,
    );
  } else if (sideshakeStack.capability?.withinSpecWorstCase === false) {
    warnings.push(
      `Radial sideshake worst-case band [${(sideshakeStack.worstCase.minMm * 1e3).toFixed(2)}, ${(sideshakeStack.worstCase.maxMm * 1e3).toFixed(2)}] µm lies outside target [${(targetSideshake[0] * 1e3).toFixed(2)}, ${(targetSideshake[1] * 1e3).toFixed(2)}] µm.`,
    );
  }
  if (sideshakeStack.capability?.withinSpecRss === false) {
    warnings.push(
      `Radial sideshake RSS band [${(sideshakeStack.rss.minMm * 1e3).toFixed(2)}, ${(sideshakeStack.rss.maxMm * 1e3).toFixed(2)}] µm is out of specification.`,
    );
  }

  if (endshakeStack !== undefined) {
    const cap = endshakeStack.capability;
    if (endshakeStack.worstCase.minMm <= 0) {
      warnings.push(
        `Axial endshake worst-case drops to ${(endshakeStack.worstCase.minMm * 1e3).toFixed(2)} µm (<= 0 µm): axial binding risk.`,
      );
    } else if (cap?.withinSpecWorstCase === false) {
      warnings.push(
        `Axial endshake worst-case band [${(endshakeStack.worstCase.minMm * 1e3).toFixed(2)}, ${(endshakeStack.worstCase.maxMm * 1e3).toFixed(2)}] µm lies outside target [${(cap.lslMm * 1e3).toFixed(2)}, ${(cap.uslMm * 1e3).toFixed(2)}] µm.`,
      );
    }
    if (cap?.withinSpecRss === false) {
      warnings.push(
        `Axial endshake RSS band [${(endshakeStack.rss.minMm * 1e3).toFixed(2)}, ${(endshakeStack.rss.maxMm * 1e3).toFixed(2)}] µm is out of specification.`,
      );
    }
  }

  const pressOkWc =
    pressFitStack.worstCase.minMm > 0 && pressFitStack.capability?.withinSpecWorstCase === true;
  const pressOkRss =
    pressFitStack.rss.minMm > 0 && pressFitStack.capability?.withinSpecRss === true;
  const sideOkWc =
    sideshakeStack.worstCase.minMm > 0 && sideshakeStack.capability?.withinSpecWorstCase === true;
  const sideOkRss =
    sideshakeStack.rss.minMm > 0 && sideshakeStack.capability?.withinSpecRss === true;
  const endOkWc =
    endshakeStack === undefined
      ? true
      : endshakeStack.worstCase.minMm > 0 &&
        endshakeStack.capability?.withinSpecWorstCase === true;
  const endOkRss =
    endshakeStack === undefined
      ? true
      : endshakeStack.rss.minMm > 0 && endshakeStack.capability?.withinSpecRss === true;

  const sourceTag: HorologyReferenceTag =
    spec.sourceTag === 'owner-verified-nihs' ? 'owner-verified-nihs' : 'reference-default';
  const citationNote =
    spec.citationNote ??
    (sourceTag === 'owner-verified-nihs'
      ? OWNER_VERIFIED_DEFAULT_CITATION
      : DEFAULT_CITATION_NOTE);

  return {
    specId: spec.id,
    sourceTag,
    citationNote,
    pressFit,
    pressFitStack,
    sideshakeStack,
    ...(endshakeStack !== undefined ? { endshakeStack } : {}),
    allWithinSpecRss: pressOkRss && sideOkRss && endOkRss,
    allWithinSpecWorstCase: pressOkWc && sideOkWc && endOkWc,
    warnings,
  };
}

/**
 * Build a valid 3D synthetic-ruby annular friction-jewel solid (with optional conical oil-sink
 * recess on the `+Z` face) via pure `BRepKernel` calls (`P-13 = 0` on both success and error paths).
 *
 * The jewel occupies `z ∈ [origin.z, origin.z + spec.jewelThicknessMm]` centered on `(origin.x, origin.y)`.
 */
export function buildFrictionJewelSolid(
  kernel: BRepKernel,
  spec: JewelBearingSpec,
  origin: Vec3 = [0, 0, 0],
): JewelSolidBuildResult {
  validateJewelBearingSpec(spec);
  assertValidOrigin(origin, 'origin');

  const rOuter = 0.5 * spec.jewelOdMm;
  const rInner = 0.5 * spec.jewelHoleDiameterMm;
  const frame: SketchPlaneFrame = {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
  const outerLoop: readonly PlanarCurve2DSegment[] = [
    { kind: 'circle', center: [0, 0], radius: rOuter, ccw: true },
  ];
  const holeLoop: readonly PlanarCurve2DSegment[] = [
    { kind: 'circle', center: [0, 0], radius: rInner, ccw: false },
  ];

  let faceId: ShapeId | null = null;
  let baseRingId: ShapeId | null = null;
  let sinkToolId: ShapeId | null = null;
  let finalSolidId: ShapeId | null = null;

  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, [holeLoop], 1e-5);
    baseRingId = kernel.extrudeShape(faceId, [0, 0, spec.jewelThicknessMm]);
    kernel.releaseShape(faceId);
    faceId = null;

    const wantOilSink = spec.hasOilSink === true;
    const radialWall = rOuter - rInner;
    if (wantOilSink && radialWall > 0.04 && spec.jewelThicknessMm > 0.06) {
      const sinkDepth = Math.min(spec.jewelThicknessMm * 0.30, radialWall * 0.40);
      const sinkBottomR = rInner + radialWall * 0.12;
      const sinkTopR = Math.min(rInner + radialWall * 0.55, rOuter - radialWall * 0.15);
      // Extend the frustum cleanly past the top planar face to eliminate coplanar boolean seams.
      const exitMargin = sinkDepth * 0.25;
      const slope = (sinkTopR - sinkBottomR) / sinkDepth;
      const extendedTopR = Math.min(rOuter - radialWall * 0.05, sinkTopR + slope * exitMargin);
      const coneHeight = sinkDepth + exitMargin;
      const coneBaseZ = origin[2] + spec.jewelThicknessMm - sinkDepth;

      sinkToolId = kernel.createCone({
        bottomRadius: sinkBottomR,
        topRadius: extendedTopR,
        height: coneHeight,
        origin: [origin[0], origin[1], coneBaseZ],
      });
      finalSolidId = kernel.booleanCut(baseRingId, [sinkToolId], 1e-5);
      kernel.releaseShape(sinkToolId);
      sinkToolId = null;
      kernel.releaseShape(baseRingId);
      baseRingId = null;
    } else {
      finalSolidId = baseRingId;
      baseRingId = null;
    }

    const isValid = kernel.isValidShape(finalSolidId);
    const tol = kernel.getShapeMaxTolerances(finalSolidId);
    const volumeMm3 = kernel.getVolume(finalSolidId);
    if (!isValid || !Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Failed to build valid 3D friction-jewel solid for "${spec.id}".`,
      );
    }

    const result: JewelSolidBuildResult = {
      shapeId: finalSolidId,
      specId: spec.id,
      outerDiameterMm: spec.jewelOdMm,
      boreDiameterMm: spec.jewelHoleDiameterMm,
      thicknessMm: spec.jewelThicknessMm,
      hasOilSink: wantOilSink,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
    finalSolidId = null;
    return result;
  } finally {
    if (faceId !== null) kernel.releaseShape(faceId);
    if (baseRingId !== null) kernel.releaseShape(baseRingId);
    if (sinkToolId !== null) kernel.releaseShape(sinkToolId);
    if (finalSolidId !== null) kernel.releaseShape(finalSolidId);
  }
}

/**
 * Build a valid 3D cylindrical reamed jewel-pocket subtraction tool sized to
 * `computeFrictionJewelPressFit(spec.jewelOdMm, spec.pressFitInterferenceMm).holeDiameterMm`
 * via pure `BRepKernel` calls (`P-13 = 0` on error paths).
 */
export function buildJewelPocketHoleTool(
  kernel: BRepKernel,
  spec: JewelBearingSpec,
  depthMm?: number,
  origin: Vec3 = [0, 0, 0],
): JewelPocketToolResult {
  validateJewelBearingSpec(spec);
  assertValidOrigin(origin, 'origin');

  const actualDepthMm = depthMm ?? spec.jewelThicknessMm;
  assertPositiveFinite(actualDepthMm, 'depthMm');

  const pressFit = computeFrictionJewelPressFit(spec.jewelOdMm, spec.pressFitInterferenceMm);

  let toolId: ShapeId | null = null;
  try {
    toolId = kernel.createCylinder({
      radius: 0.5 * pressFit.holeDiameterMm,
      height: actualDepthMm,
      origin,
    });
    const isValid = kernel.isValidShape(toolId);
    const tol = kernel.getShapeMaxTolerances(toolId);
    const volumeMm3 = kernel.getVolume(toolId);
    if (!isValid || !Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Failed to build valid jewel pocket cylinder tool for "${spec.id}".`,
      );
    }
    const result: JewelPocketToolResult = {
      shapeId: toolId,
      specId: spec.id,
      reamedHoleDiameterMm: pressFit.holeDiameterMm,
      interferenceMm: pressFit.interferenceMm,
      depthMm: actualDepthMm,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
    toolId = null;
    return result;
  } finally {
    if (toolId !== null) kernel.releaseShape(toolId);
  }
}
