/**
 * Watchmaking Micro-Fasteners (`S0.3`–`S2.0` & ISO `M0.6`–`M2.0`), Asymmetric
 * Steady-Pin Pattern Validator, Structural Plate-Hole Adapter, and Pure-BRepKernel
 * 3D Nominal Envelope Builders (`M6.2`, `P-13 = 0`).
 *
 * Zero copyrighted NIHS 06-10 or ISO thread tolerance tables are committed; all
 * nominal geometry envelopes carry explicit `sourceTag: 'reference-default'` metadata
 * per `OWNER-INPUTS.md` §4.
 */

import type { BRepKernel, ShapeId, Vec3 } from '@sjcad/kernel';
import {
  evaluateIso286Fit,
  HorologyMathError,
  type Iso286FitResult,
} from '../iso-286.js';

/** Nominal-envelope watchmaking miniature screws (`S0.3`..`S2.0`, tagged `reference-default` pending NIHS 06-10). */
export type WatchScrewDesignation =
  | 'S0.3'
  | 'S0.4'
  | 'S0.5'
  | 'S0.6'
  | 'S0.7'
  | 'S0.8'
  | 'S0.9'
  | 'S1.0'
  | 'S1.2'
  | 'S1.4'
  | 'S1.6'
  | 'S1.8'
  | 'S2.0';

/** Nominal-envelope ISO miniature metric screw designations (`M0.6`..`M2.0`). */
export type IsoMiniatureScrewDesignation =
  | 'M0.6'
  | 'M0.8'
  | 'M1.0'
  | 'M1.2'
  | 'M1.4'
  | 'M1.6'
  | 'M2.0';

/** Union of all supported horological and ISO miniature micro-screw designations. */
export type MicroScrewDesignation = WatchScrewDesignation | IsoMiniatureScrewDesignation;

/** Nominal watch-screw geometric envelope in canonical mm (zero licensed thread tolerance tables). */
export interface WatchScrewEnvelope {
  readonly designation: WatchScrewDesignation;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly headDiameterMm: number;
  readonly headHeightMm: number;
  readonly slotWidthMm: number;
  readonly slotDepthMm: number;
  readonly tapDrillMm: number;
  readonly clearanceHoleMm: number;
  readonly counterboreDiameterMm: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

/** Nominal ISO miniature metric screw geometric envelope in canonical mm (zero licensed tolerance tables). */
export interface IsoMiniatureScrewEnvelope {
  readonly designation: IsoMiniatureScrewDesignation;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly headDiameterMm: number;
  readonly headHeightMm: number;
  readonly slotWidthMm: number;
  readonly slotDepthMm: number;
  readonly tapDrillMm: number;
  readonly clearanceHoleMm: number;
  readonly counterboreDiameterMm: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

/**
 * Structural screw-hole descriptor matching Track A's `WatchPlateScrewHoleSpec` shape
 * without importing Track A (`∩ = ∅` Wave 6 disjointness).
 */
export interface PlateScrewHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  readonly boreDiameterMm: number;
  readonly role: 'clearance' | 'tapped';
  readonly counterboreDiameterMm?: number | undefined;
  readonly counterboreDepthMm?: number | undefined;
  readonly fastenerLabel?: string | undefined;
}

/** Single steady-pin placement and fit definition on a watch bridge or mainplate. */
export interface SteadyPinSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  /** Nominal steady-pin diameter in mm (typical `0.40 .. 1.00 mm`). */
  readonly diameterMm: number;
  readonly lengthMm: number;
  /** ISO 286 hole/shaft fit designation (default `'H7/m6'`; also supports `'H7/p6'`, etc.). */
  readonly fitDesignation?: string | undefined;
}

/** Steady-pin pattern validation specification (`R9` §3.3). */
export interface SteadyPinPatternSpec {
  readonly pins: readonly SteadyPinSpec[];
  /** Reject 180°-rotationally symmetric pin layouts so watch bridges cannot be reversed. */
  readonly enforceAsymmetricFoolproof?: boolean | undefined;
  /** Optional minimum edge-to-edge web clearance between any two pins in mm (default `0.20 mm`). */
  readonly minEdgeClearanceMm?: number | undefined;
  /** Optional explicit reference center for 180° rotational symmetry testing (defaults to pin centroid). */
  readonly referenceCenterXY?: readonly [number, number] | undefined;
  /** Positional tolerance in mm for detecting 180° symmetry (default `0.05 mm`). */
  readonly asymmetryToleranceMm?: number | undefined;
}

/** Resolved ISO 286 fit entry for a single steady pin. */
export interface ResolvedSteadyPinFit {
  readonly pinId: string;
  readonly designation: string;
  readonly fit: Iso286FitResult;
}

/** Detailed validation result for a watch bridge / plate steady-pin pattern. */
export interface SteadyPinPatternValidationResult {
  readonly valid: boolean;
  readonly pinCount: number;
  readonly minCenterDistanceMm: number | null;
  readonly minEdgeClearanceMm: number | null;
  readonly centroidXY: readonly [number, number];
  readonly is180DegSymmetric: boolean;
  readonly resolvedFits: readonly ResolvedSteadyPinFit[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
}

/** Result of building a 3D B-Rep watch/miniature micro-screw solid via `BRepKernel`. */
export interface MicroScrewSolidResult {
  readonly shapeId: ShapeId;
  readonly designation: MicroScrewDesignation;
  readonly majorDiameterMm: number;
  readonly lengthMm: number;
  readonly headDiameterMm: number;
  readonly headHeightMm: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

/** Result of building a 3D B-Rep cylindrical steady-pin solid via `BRepKernel`. */
export interface SteadyPinSolidResult {
  readonly shapeId: ShapeId;
  readonly diameterMm: number;
  readonly lengthMm: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

const WATCH_SCREW_CITATION =
  'Nominal watch-screw envelope pending owner NIHS 06-10 purchase (OWNER-INPUTS.md §4)';
const ISO_MINI_CITATION =
  'Nominal ISO miniature metric screw envelope (public geometry only; zero licensed tolerance text per OWNER-INPUTS.md §4)';

type RawScrewRow<T extends string> = readonly [
  designation: T,
  majorDiameterMm: number,
  pitchMm: number,
  headDiameterMm: number,
  headHeightMm: number,
  slotWidthMm: number,
  slotDepthMm: number,
  tapDrillMm: number,
  clearanceHoleMm: number,
  counterboreDiameterMm: number,
];

const WATCH_SCREW_ROWS: readonly RawScrewRow<WatchScrewDesignation>[] = [
  ['S0.3', 0.30, 0.08, 0.60, 0.20, 0.08, 0.08, 0.22, 0.34, 0.70],
  ['S0.4', 0.40, 0.10, 0.80, 0.25, 0.10, 0.10, 0.30, 0.45, 0.90],
  ['S0.5', 0.50, 0.125, 0.95, 0.30, 0.12, 0.12, 0.38, 0.55, 1.05],
  ['S0.6', 0.60, 0.15, 1.15, 0.35, 0.15, 0.14, 0.45, 0.66, 1.25],
  ['S0.7', 0.70, 0.175, 1.30, 0.40, 0.17, 0.16, 0.53, 0.77, 1.45],
  ['S0.8', 0.80, 0.20, 1.50, 0.45, 0.20, 0.18, 0.60, 0.88, 1.65],
  ['S0.9', 0.90, 0.225, 1.65, 0.50, 0.22, 0.20, 0.68, 0.99, 1.80],
  ['S1.0', 1.00, 0.25, 1.80, 0.55, 0.25, 0.22, 0.75, 1.10, 2.00],
  ['S1.2', 1.20, 0.25, 2.15, 0.65, 0.30, 0.26, 0.95, 1.32, 2.35],
  ['S1.4', 1.40, 0.30, 2.50, 0.75, 0.35, 0.30, 1.10, 1.54, 2.75],
  ['S1.6', 1.60, 0.35, 2.80, 0.85, 0.40, 0.34, 1.25, 1.76, 3.05],
  ['S1.8', 1.80, 0.35, 3.10, 0.95, 0.45, 0.38, 1.45, 1.98, 3.40],
  ['S2.0', 2.00, 0.40, 3.40, 1.05, 0.50, 0.42, 1.60, 2.20, 3.75],
];

const ISO_MINI_ROWS: readonly RawScrewRow<IsoMiniatureScrewDesignation>[] = [
  ['M0.6', 0.60, 0.15, 1.10, 0.40, 0.15, 0.16, 0.45, 0.68, 1.25],
  ['M0.8', 0.80, 0.20, 1.45, 0.55, 0.20, 0.22, 0.60, 0.90, 1.65],
  ['M1.0', 1.00, 0.25, 1.80, 0.70, 0.25, 0.28, 0.75, 1.12, 2.05],
  ['M1.2', 1.20, 0.25, 2.15, 0.80, 0.30, 0.32, 0.95, 1.34, 2.40],
  ['M1.4', 1.40, 0.30, 2.50, 0.95, 0.35, 0.38, 1.10, 1.56, 2.80],
  ['M1.6', 1.60, 0.35, 2.90, 1.10, 0.40, 0.44, 1.25, 1.80, 3.25],
  ['M2.0', 2.00, 0.40, 3.60, 1.40, 0.50, 0.56, 1.60, 2.20, 4.00],
];

function buildEnvelopeMap<T extends string>(
  rows: readonly RawScrewRow<T>[],
  citationNote: string,
): Readonly<Record<T, WatchScrewEnvelope | IsoMiniatureScrewEnvelope>> {
  const out = {} as Record<T, WatchScrewEnvelope | IsoMiniatureScrewEnvelope>;
  for (const row of rows) {
    const [
      designation,
      majorDiameterMm,
      pitchMm,
      headDiameterMm,
      headHeightMm,
      slotWidthMm,
      slotDepthMm,
      tapDrillMm,
      clearanceHoleMm,
      counterboreDiameterMm,
    ] = row;
    out[designation] = Object.freeze({
      designation,
      majorDiameterMm,
      pitchMm,
      headDiameterMm,
      headHeightMm,
      slotWidthMm,
      slotDepthMm,
      tapDrillMm,
      clearanceHoleMm,
      counterboreDiameterMm,
      sourceTag: 'reference-default' as const,
      citationNote,
    }) as WatchScrewEnvelope | IsoMiniatureScrewEnvelope;
  }
  return Object.freeze(out);
}

/** Nominal `S0.3`–`S2.0` watch screw envelopes (`sourceTag: 'reference-default'` pending NIHS 06-10). */
export const WATCH_SCREW_ENVELOPES: Readonly<Record<WatchScrewDesignation, WatchScrewEnvelope>> =
  buildEnvelopeMap(WATCH_SCREW_ROWS, WATCH_SCREW_CITATION) as Readonly<
    Record<WatchScrewDesignation, WatchScrewEnvelope>
  >;

/** Nominal ISO metric miniature screw envelopes (`M0.6`–`M2.0`, `sourceTag: 'reference-default'`). */
export const ISO_MINIATURE_SCREW_ENVELOPES: Readonly<
  Record<IsoMiniatureScrewDesignation, IsoMiniatureScrewEnvelope>
> = buildEnvelopeMap(ISO_MINI_ROWS, ISO_MINI_CITATION) as Readonly<
  Record<IsoMiniatureScrewDesignation, IsoMiniatureScrewEnvelope>
>;

/** Look up any watch (`S0.3`–`S2.0`) or ISO miniature (`M0.6`–`M2.0`) screw envelope. */
export function getMicroScrewEnvelope(
  designation: MicroScrewDesignation,
): WatchScrewEnvelope | IsoMiniatureScrewEnvelope {
  if (Object.prototype.hasOwnProperty.call(WATCH_SCREW_ENVELOPES, designation)) {
    return WATCH_SCREW_ENVELOPES[designation as WatchScrewDesignation];
  }
  if (Object.prototype.hasOwnProperty.call(ISO_MINIATURE_SCREW_ENVELOPES, designation)) {
    return ISO_MINIATURE_SCREW_ENVELOPES[designation as IsoMiniatureScrewDesignation];
  }
  throw new HorologyMathError(
    'INVALID_JEWEL_SPEC',
    `Unsupported micro-screw designation "${String(designation)}". Expected S0.3–S2.0 or M0.6–M2.0.`,
  );
}

/** Input parameters for `toPlateScrewHoleSpec`. */
export interface ToPlateScrewHoleParams {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  readonly designation: MicroScrewDesignation;
  readonly role: 'clearance' | 'tapped';
  /** Include counterbore for `'clearance'` holes (default `true`). */
  readonly includeCounterbore?: boolean | undefined;
  /** Extra axial head clearance depth added to `headHeightMm` in mm (default `0.05 mm`). */
  readonly counterboreClearanceDepthMm?: number | undefined;
}

/**
 * Structural adapter converting any `S0.3`–`S2.0` or `M0.6`–`M2.0` screw designation into a
 * plate/bridge hole spec matching Track A's `WatchPlateScrewHoleSpec` shape with zero cross-track imports.
 */
export function toPlateScrewHoleSpec(params: ToPlateScrewHoleParams): PlateScrewHoleSpec {
  if (typeof params.id !== 'string' || params.id.trim().length === 0) {
    throw new HorologyMathError('INVALID_JEWEL_SPEC', 'PlateScrewHoleSpec id must be non-empty.');
  }
  if (!Number.isFinite(params.centerXY[0]) || !Number.isFinite(params.centerXY[1])) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `PlateScrewHoleSpec centerXY must be finite; received [${String(params.centerXY[0])}, ${String(params.centerXY[1])}].`,
    );
  }
  const env = getMicroScrewEnvelope(params.designation);
  const clearanceExtra = params.counterboreClearanceDepthMm ?? 0.05;
  if (!Number.isFinite(clearanceExtra) || clearanceExtra < 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `counterboreClearanceDepthMm must be finite and >= 0; received ${String(clearanceExtra)}.`,
    );
  }

  const withCounterbore = params.role === 'clearance' && params.includeCounterbore !== false;
  return {
    id: params.id,
    centerXY: [params.centerXY[0], params.centerXY[1]],
    boreDiameterMm: params.role === 'clearance' ? env.clearanceHoleMm : env.tapDrillMm,
    role: params.role,
    ...(withCounterbore
      ? {
          counterboreDiameterMm: env.counterboreDiameterMm,
          counterboreDepthMm: env.headHeightMm + clearanceExtra,
        }
      : {}),
    fastenerLabel: env.designation,
  };
}

function parseFitPair(fitDesignation: string): readonly [holeZone: string, shaftZone: string] {
  const parts = fitDesignation.trim().split('/');
  if (parts.length !== 2 || parts[0]!.length === 0 || parts[1]!.length === 0) {
    throw new HorologyMathError(
      'ISO286_INVALID_CLASS',
      `Invalid ISO 286 fit designation "${fitDesignation}". Expected "<Hole>/<Shaft>" such as "H7/m6" or "H7/p6".`,
    );
  }
  return [parts[0]!, parts[1]!];
}

/**
 * Determine whether a 2D pin set is invariant under 180° rotation about `pivotXY`
 * (matching both positions within `posTolMm` and pin diameters within `diaTolMm`).
 */
function check180DegRotationalSymmetry(
  pins: readonly SteadyPinSpec[],
  pivotXY: readonly [number, number],
  posTolMm: number,
): boolean {
  if (pins.length === 0) {
    return false;
  }
  const diaTolMm = Math.min(posTolMm, 0.02);
  const used = new Array<boolean>(pins.length).fill(false);

  const matchFrom = (idx: number): boolean => {
    if (idx === pins.length) {
      return true;
    }
    const p = pins[idx]!;
    const rotX = 2 * pivotXY[0] - p.centerXY[0];
    const rotY = 2 * pivotXY[1] - p.centerXY[1];
    for (let j = 0; j < pins.length; j += 1) {
      if (used[j]) continue;
      const q = pins[j]!;
      const dist = Math.hypot(rotX - q.centerXY[0], rotY - q.centerXY[1]);
      if (dist <= posTolMm && Math.abs(p.diameterMm - q.diameterMm) <= diaTolMm) {
        used[j] = true;
        if (matchFrom(idx + 1)) {
          return true;
        }
        used[j] = false;
      }
    }
    return false;
  };

  return matchFrom(0);
}

/**
 * Validate a horological steady-pin pattern: minimum edge-to-edge web clearance,
 * ISO 286 fit resolution (`H7/m6` or `H7/p6` via `evaluateIso286Fit`), and optional
 * 180° rotational asymmetry foolproofing (`enforceAsymmetricFoolproof`).
 */
export function validateSteadyPinPattern(
  spec: SteadyPinPatternSpec,
): SteadyPinPatternValidationResult {
  if (spec.pins.length === 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      'SteadyPinPatternSpec.pins must contain at least one steady pin.',
    );
  }

  const minEdgeClearanceReq = spec.minEdgeClearanceMm ?? 0.20;
  if (!Number.isFinite(minEdgeClearanceReq) || minEdgeClearanceReq < 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `minEdgeClearanceMm must be finite and >= 0; received ${String(minEdgeClearanceReq)}.`,
    );
  }
  const asymmetryTol = spec.asymmetryToleranceMm ?? 0.05;
  if (!Number.isFinite(asymmetryTol) || asymmetryTol <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `asymmetryToleranceMm must be finite and > 0; received ${String(asymmetryTol)}.`,
    );
  }
  if (
    spec.referenceCenterXY !== undefined &&
    (!Number.isFinite(spec.referenceCenterXY[0]) || !Number.isFinite(spec.referenceCenterXY[1]))
  ) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      'SteadyPinPatternSpec.referenceCenterXY must contain finite coordinates.',
    );
  }

  const seenIds = new Set<string>();
  const resolvedFits: ResolvedSteadyPinFit[] = [];
  let sumX = 0;
  let sumY = 0;

  for (let i = 0; i < spec.pins.length; i += 1) {
    const pin = spec.pins[i]!;
    if (typeof pin.id !== 'string' || pin.id.trim().length === 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Steady pin [${String(i)}] must have a non-empty id.`,
      );
    }
    if (seenIds.has(pin.id)) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Duplicate steady-pin id "${pin.id}".`,
      );
    }
    seenIds.add(pin.id);

    if (!Number.isFinite(pin.centerXY[0]) || !Number.isFinite(pin.centerXY[1])) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Steady pin "${pin.id}" centerXY must contain finite coordinates.`,
      );
    }
    if (!Number.isFinite(pin.diameterMm) || pin.diameterMm <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Steady pin "${pin.id}" diameterMm must be finite and > 0; received ${String(pin.diameterMm)}.`,
      );
    }
    if (!Number.isFinite(pin.lengthMm) || pin.lengthMm <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Steady pin "${pin.id}" lengthMm must be finite and > 0; received ${String(pin.lengthMm)}.`,
      );
    }

    const fitStr = pin.fitDesignation ?? 'H7/m6';
    const [holeZone, shaftZone] = parseFitPair(fitStr);
    const fit = evaluateIso286Fit(pin.diameterMm, holeZone, shaftZone);
    resolvedFits.push({
      pinId: pin.id,
      designation: fit.designation,
      fit,
    });

    sumX += pin.centerXY[0];
    sumY += pin.centerXY[1];
  }

  const centroidXY: readonly [number, number] = [sumX / spec.pins.length, sumY / spec.pins.length];
  const pivotXY = spec.referenceCenterXY ?? centroidXY;
  const is180DegSymmetric = check180DegRotationalSymmetry(spec.pins, pivotXY, asymmetryTol);

  let minCenterDistanceMm: number | null = null;
  let minEdgeClearanceMm: number | null = null;
  const errors: string[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < spec.pins.length; i += 1) {
    const a = spec.pins[i]!;
    for (let j = i + 1; j < spec.pins.length; j += 1) {
      const b = spec.pins[j]!;
      const centerDist = Math.hypot(
        a.centerXY[0] - b.centerXY[0],
        a.centerXY[1] - b.centerXY[1],
      );
      const edgeClearance = centerDist - 0.5 * (a.diameterMm + b.diameterMm);

      minCenterDistanceMm =
        minCenterDistanceMm === null ? centerDist : Math.min(minCenterDistanceMm, centerDist);
      minEdgeClearanceMm =
        minEdgeClearanceMm === null ? edgeClearance : Math.min(minEdgeClearanceMm, edgeClearance);

      if (edgeClearance < minEdgeClearanceReq) {
        errors.push(
          `Steady pins "${a.id}" and "${b.id}" have edge-to-edge clearance ${edgeClearance.toFixed(4)} mm < minimum ${minEdgeClearanceReq.toFixed(4)} mm.`,
        );
      }
    }
  }

  if (spec.pins.length < 2) {
    warnings.push('Single steady pin does not constrain bridge rotation; at least 2 pins are recommended.');
  }

  if (spec.enforceAsymmetricFoolproof === true && is180DegSymmetric) {
    errors.push(
      `Steady-pin pattern is 180° rotationally symmetric about (${pivotXY[0].toFixed(3)}, ${pivotXY[1].toFixed(3)}) mm: bridge can be assembled reversed. Use unequal pin diameters, a non-centrosymmetric 3-pin layout, or offset pins relative to movement datum.`,
    );
  }

  for (const rf of resolvedFits) {
    if (rf.fit.classification === 'clearance') {
      warnings.push(
        `Steady pin "${rf.pinId}" uses clearance fit ${rf.designation}; transition/press fit (H7/m6 or H7/p6) is recommended for locating pins.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    pinCount: spec.pins.length,
    minCenterDistanceMm,
    minEdgeClearanceMm,
    centroidXY,
    is180DegSymmetric,
    resolvedFits,
    errors,
    warnings,
  };
}

/**
 * Build a valid 3D nominal-envelope watch/miniature slotted cylindrical-head screw solid
 * (`origin` at under-head bearing face; head extends along `+Z`, nominal shank along `-Z`)
 * via pure `BRepKernel` calls (`P-13 = 0` on both success and error paths).
 */
export function buildWatchMicroScrewSolid(
  kernel: BRepKernel,
  designation: MicroScrewDesignation,
  lengthMm: number,
  origin: Vec3 = [0, 0, 0],
): MicroScrewSolidResult {
  const env = getMicroScrewEnvelope(designation);
  if (!Number.isFinite(lengthMm) || lengthMm <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Micro-screw lengthMm must be finite and > 0; received ${String(lengthMm)}.`,
    );
  }
  if (
    !Number.isFinite(origin[0]) ||
    !Number.isFinite(origin[1]) ||
    !Number.isFinite(origin[2])
  ) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Micro-screw origin must contain finite coordinates.`,
    );
  }

  let headId: ShapeId | null = null;
  let shankId: ShapeId | null = null;
  let fusedId: ShapeId | null = null;
  let slotId: ShapeId | null = null;
  let finalId: ShapeId | null = null;

  try {
    const headOverlap = Math.min(env.headHeightMm * 0.25, lengthMm * 0.25);
    headId = kernel.createCylinder({
      radius: 0.5 * env.headDiameterMm,
      height: env.headHeightMm,
      origin: [origin[0], origin[1], origin[2]],
    });
    shankId = kernel.createCylinder({
      radius: 0.5 * env.majorDiameterMm,
      height: lengthMm + headOverlap,
      origin: [origin[0], origin[1], origin[2] - lengthMm],
    });
    fusedId = kernel.booleanFuse(headId, [shankId], 1e-5);
    kernel.releaseShape(headId);
    headId = null;
    kernel.releaseShape(shankId);
    shankId = null;

    const slotLength = env.headDiameterMm + 0.2;
    const slotExitMargin = Math.max(0.05, env.slotDepthMm * 0.5);
    slotId = kernel.createBox({
      width: slotLength,
      depth: env.slotWidthMm,
      height: env.slotDepthMm + slotExitMargin,
      origin: [
        origin[0] - 0.5 * slotLength,
        origin[1] - 0.5 * env.slotWidthMm,
        origin[2] + env.headHeightMm - env.slotDepthMm,
      ],
    });
    finalId = kernel.booleanCut(fusedId, [slotId], 1e-5);
    kernel.releaseShape(slotId);
    slotId = null;
    kernel.releaseShape(fusedId);
    fusedId = null;

    const isValid = kernel.isValidShape(finalId);
    const tol = kernel.getShapeMaxTolerances(finalId);
    const volumeMm3 = kernel.getVolume(finalId);
    if (!isValid || !Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        `Failed to build valid 3D micro-screw solid for "${designation}".`,
      );
    }

    const result: MicroScrewSolidResult = {
      shapeId: finalId,
      designation,
      majorDiameterMm: env.majorDiameterMm,
      lengthMm,
      headDiameterMm: env.headDiameterMm,
      headHeightMm: env.headHeightMm,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
    finalId = null;
    return result;
  } finally {
    if (headId !== null) kernel.releaseShape(headId);
    if (shankId !== null) kernel.releaseShape(shankId);
    if (fusedId !== null) kernel.releaseShape(fusedId);
    if (slotId !== null) kernel.releaseShape(slotId);
    if (finalId !== null) kernel.releaseShape(finalId);
  }
}

/**
 * Build a valid 3D cylindrical steady-pin solid extending along `+Z` from `origin`
 * via pure `BRepKernel` calls (`P-13 = 0` on error paths).
 */
export function buildSteadyPinSolid(
  kernel: BRepKernel,
  diameterMm: number,
  lengthMm: number,
  origin: Vec3 = [0, 0, 0],
): SteadyPinSolidResult {
  if (!Number.isFinite(diameterMm) || diameterMm <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Steady-pin diameterMm must be finite and > 0; received ${String(diameterMm)}.`,
    );
  }
  if (!Number.isFinite(lengthMm) || lengthMm <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Steady-pin lengthMm must be finite and > 0; received ${String(lengthMm)}.`,
    );
  }
  if (
    !Number.isFinite(origin[0]) ||
    !Number.isFinite(origin[1]) ||
    !Number.isFinite(origin[2])
  ) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      'Steady-pin origin must contain finite coordinates.',
    );
  }

  let pinId: ShapeId | null = null;
  try {
    pinId = kernel.createCylinder({
      radius: 0.5 * diameterMm,
      height: lengthMm,
      origin,
    });
    const isValid = kernel.isValidShape(pinId);
    const tol = kernel.getShapeMaxTolerances(pinId);
    const volumeMm3 = kernel.getVolume(pinId);
    if (!isValid || !Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new HorologyMathError(
        'INVALID_JEWEL_SPEC',
        'Failed to build valid 3D steady-pin solid.',
      );
    }
    const result: SteadyPinSolidResult = {
      shapeId: pinId,
      diameterMm,
      lengthMm,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
    pinId = null;
    return result;
  } finally {
    if (pinId !== null) kernel.releaseShape(pinId);
  }
}
