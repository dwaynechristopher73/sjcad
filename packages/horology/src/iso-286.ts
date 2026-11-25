/**
 * Normative ISO 286-1 / ISO 286-2 Limits & Fits Engine (`H-05`) and
 * Horological Friction-Jewel Press-Fit Helper (`OWNER-INPUTS.md` §3.6).
 *
 * Covers nominal diameters `(0, 500]` mm (ISO 286-1 step `<= 3` through
 * `400–500 mm`), standard tolerance grades `IT5`–`IT18`, hole class `H`
 * (`H6`, `H7`, `H8`, etc.), and shaft classes `f`, `g`, `h`, `js`, `k`, `m`,
 * `n`, `p`, `s` (e.g. `H7/g6`, `H7/f7`, `H7/h6`, `H7/js6`, `H7/k6`, `H7/m6`,
 * `H7/n6`, `H7/p6`, `H7/s6`).
 */

export type HorologyMathErrorCode =
  | 'ISO286_DIAMETER_OUT_OF_RANGE'
  | 'ISO286_INVALID_GRADE'
  | 'ISO286_INVALID_CLASS'
  | 'INVALID_JEWEL_SPEC'
  | 'INVALID_TOLERANCE_STACK'
  | 'INVALID_GEAR_PARAMS';

/** Structured domain error for horology pure-math validation failures. */
export class HorologyMathError extends RangeError {
  readonly code: HorologyMathErrorCode;

  constructor(code: HorologyMathErrorCode, message: string) {
    super(message);
    this.name = 'HorologyMathError';
    this.code = code;
  }
}

export type Iso286Grade =
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18;

export type Iso286HoleLetter = 'H';
export type Iso286ShaftLetter = 'f' | 'g' | 'h' | 'js' | 'k' | 'm' | 'n' | 'p' | 's';
export type Iso286FitClassification = 'clearance' | 'transition' | 'interference';

export interface Iso286DiameterStep {
  readonly minExclusiveMm: number;
  readonly maxInclusiveMm: number;
  readonly geometricMeanMm: number;
  readonly standardToleranceFactorUm: number;
}

export interface Iso286ZoneLimits {
  readonly nominalDiameterMm: number;
  readonly zone: string;
  readonly kind: 'hole' | 'shaft';
  readonly letter: Iso286HoleLetter | Iso286ShaftLetter;
  readonly grade: Iso286Grade;
  readonly toleranceUm: number;
  readonly toleranceMm: number;
  /** Upper deviation (`ES` for hole, `es` for shaft) in micrometers. */
  readonly upperDeviationUm: number;
  /** Lower deviation (`EI` for hole, `ei` for shaft) in micrometers. */
  readonly lowerDeviationUm: number;
  /** Upper deviation (`ES` / `es`) in millimeters. */
  readonly upperDeviationMm: number;
  /** Lower deviation (`EI` / `ei`) in millimeters. */
  readonly lowerDeviationMm: number;
  readonly maxDiameterMm: number;
  readonly minDiameterMm: number;
}

export interface Iso286FitResult {
  readonly nominalDiameterMm: number;
  readonly designation: string;
  readonly hole: Iso286ZoneLimits;
  readonly shaft: Iso286ZoneLimits;
  /** Maximum clearance (`holeMax - shaftMin`) in µm (negative means guaranteed interference). */
  readonly maxClearanceUm: number;
  /** Minimum clearance (`holeMin - shaftMax`) in µm (negative means interference). */
  readonly minClearanceUm: number;
  readonly maxClearanceMm: number;
  readonly minClearanceMm: number;
  /** Maximum interference (`shaftMax - holeMin`) in µm (`0` if clearance fit). */
  readonly maxInterferenceUm: number;
  /** Minimum interference (`shaftMin - holeMax`) in µm (`0` if clearance or transition fit). */
  readonly minInterferenceUm: number;
  readonly maxInterferenceMm: number;
  readonly minInterferenceMm: number;
  readonly classification: Iso286FitClassification;
}

export interface FrictionJewelPressFitResult {
  readonly jewelOdMm: number;
  readonly holeDiameterMm: number;
  readonly interferenceMm: number;
  readonly interferenceUm: number;
  /** Explicitly flagged as the default rule until per-diameter Seitz/NIHS-92-11 table is verified. */
  readonly isDefaultRule: boolean;
  readonly note: string;
}

/** ISO 286-1 main nominal size steps `(0, 500]` mm (13 steps). */
export const ISO_286_MAIN_STEPS: readonly (readonly [minMm: number, maxMm: number])[] =
  Object.freeze([
    [0, 3],
    [3, 6],
    [6, 10],
    [10, 18],
    [18, 30],
    [30, 50],
    [50, 80],
    [80, 120],
    [120, 180],
    [180, 250],
    [250, 315],
    [315, 400],
    [400, 500],
  ] as const);

/**
 * Normative ISO 286-1:2010 Table 1 standard tolerances `IT5`–`IT11` in µm
 * across the 13 main nominal size steps (`IT12`–`IT18` equal `10 × IT(grade - 5)`).
 */
const IT_TABLE_UM: Readonly<Record<5 | 6 | 7 | 8 | 9 | 10 | 11, readonly number[]>> = Object.freeze({
  5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27],
  6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40],
  7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63],
  8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97],
  9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155],
  10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250],
  11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400],
});

/**
 * Normative ISO 286-1:2010 Table 2 shaft fundamental deviations in µm across
 * the 13 main nominal size steps (`f`, `g` = upper `es`; `k` (IT4..7), `m`, `n`, `p` = lower `ei`).
 */
const SHAFT_DEV_MAIN_UM = Object.freeze({
  f: [-6, -10, -13, -16, -20, -25, -30, -36, -43, -50, -56, -62, -68],
  g: [-2, -4, -5, -6, -7, -9, -10, -12, -14, -15, -17, -18, -20],
  h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  k4to7: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5],
  m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23],
  n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40],
  p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68],
} as const);

/** Normative ISO 286-1:2010 Table 2 sub-stepped fundamental lower deviation `ei` (µm) for shaft `s`. */
const SHAFT_S_SUBSTEPS_UM: readonly (readonly [maxMm: number, eiUm: number])[] = Object.freeze([
  [3, 14],
  [6, 19],
  [10, 23],
  [18, 28],
  [30, 35],
  [50, 43],
  [65, 53],
  [80, 59],
  [100, 71],
  [120, 79],
  [140, 92],
  [160, 100],
  [180, 108],
  [200, 122],
  [225, 130],
  [250, 140],
  [280, 158],
  [315, 170],
  [355, 190],
  [400, 208],
  [450, 232],
  [500, 252],
] as const);

function assertValidDiameter(nominalDiameterMm: number): number {
  if (!Number.isFinite(nominalDiameterMm) || nominalDiameterMm <= 0 || nominalDiameterMm > 500) {
    throw new HorologyMathError(
      'ISO286_DIAMETER_OUT_OF_RANGE',
      `ISO 286 nominal diameter (${String(nominalDiameterMm)} mm) must be finite and in (0, 500] mm.`,
    );
  }
  return nominalDiameterMm;
}

function getMainStepIndex(nominalDiameterMm: number): number {
  assertValidDiameter(nominalDiameterMm);
  for (let idx = 0; idx < ISO_286_MAIN_STEPS.length; idx++) {
    const [, maxMm] = ISO_286_MAIN_STEPS[idx]!;
    if (nominalDiameterMm <= maxMm) {
      return idx;
    }
  }
  throw new HorologyMathError(
    'ISO286_DIAMETER_OUT_OF_RANGE',
    `ISO 286 nominal diameter (${nominalDiameterMm} mm) exceeds 500 mm.`,
  );
}

/**
 * Compute the ISO 286-1 nominal diameter step, geometric mean `D = sqrt(D_min * D_max)`,
 * and standard tolerance factor `i = 0.45 * cbrt(D) + 0.001 * D` (µm).
 */
export function getIso286DiameterStep(nominalDiameterMm: number): Iso286DiameterStep {
  const idx = getMainStepIndex(nominalDiameterMm);
  const [minMm, maxMm] = ISO_286_MAIN_STEPS[idx]!;
  // Per ISO 286-1 Annex A, the first range (<= 3 mm) uses D_min = 1 mm -> D = sqrt(1 * 3).
  const dMinForMean = minMm === 0 ? 1 : minMm;
  const geometricMeanMm = Math.sqrt(dMinForMean * maxMm);
  const standardToleranceFactorUm =
    0.45 * Math.cbrt(geometricMeanMm) + 0.001 * geometricMeanMm;
  return {
    minExclusiveMm: minMm,
    maxInclusiveMm: maxMm,
    geometricMeanMm,
    standardToleranceFactorUm,
  };
}

/** Validate and return a normative ISO 286 standard tolerance `IT5`–`IT18` in µm. */
export function getIso286StandardToleranceUm(
  nominalDiameterMm: number,
  grade: number,
): number {
  if (!Number.isInteger(grade) || grade < 5 || grade > 18) {
    throw new HorologyMathError(
      'ISO286_INVALID_GRADE',
      `ISO 286 tolerance grade (${String(grade)}) must be an integer in [5, 18].`,
    );
  }
  const idx = getMainStepIndex(nominalDiameterMm);
  if (grade <= 11) {
    return IT_TABLE_UM[grade as 5 | 6 | 7 | 8 | 9 | 10 | 11][idx]!;
  }
  // ISO 286-1 exact decade scaling: IT12..IT18 = 10 * IT(grade - 5) (recursive for IT17..IT18).
  return 10 * getIso286StandardToleranceUm(nominalDiameterMm, grade - 5);
}

function getShaftSDeviationUm(nominalDiameterMm: number): number {
  assertValidDiameter(nominalDiameterMm);
  for (const [maxMm, eiUm] of SHAFT_S_SUBSTEPS_UM) {
    if (nominalDiameterMm <= maxMm) {
      return eiUm;
    }
  }
  throw new HorologyMathError(
    'ISO286_DIAMETER_OUT_OF_RANGE',
    `ISO 286 diameter ${nominalDiameterMm} mm exceeds 500 mm.`,
  );
}

/** Parse an ISO 286 tolerance zone string such as `'H7'`, `'g6'`, `'js6'`, `'p6'`. */
export function parseIso286Zone(zone: string): {
  readonly kind: 'hole' | 'shaft';
  readonly letter: Iso286HoleLetter | Iso286ShaftLetter;
  readonly grade: Iso286Grade;
} {
  const trimmed = zone.trim();
  const match = /^(H|f|g|h|js|k|m|n|p|s)(\d+)$/.exec(trimmed);
  if (!match) {
    throw new HorologyMathError(
      'ISO286_INVALID_CLASS',
      `Unsupported ISO 286 tolerance zone "${zone}". Supported holes: H5–H18; shafts: f, g, h, js, k, m, n, p, s with grades 5–18.`,
    );
  }
  const letter = match[1] as Iso286HoleLetter | Iso286ShaftLetter;
  const gradeNum = Number(match[2]);
  if (!Number.isInteger(gradeNum) || gradeNum < 5 || gradeNum > 18) {
    throw new HorologyMathError(
      'ISO286_INVALID_GRADE',
      `ISO 286 tolerance grade in "${zone}" must be between IT5 and IT18.`,
    );
  }
  const kind: 'hole' | 'shaft' = letter === 'H' ? 'hole' : 'shaft';
  return { kind, letter, grade: gradeNum as Iso286Grade };
}

/**
 * Resolve exact ISO 286-1 / ISO 286-2 upper and lower deviations (`ES`/`EI` for holes,
 * `es`/`ei` for shafts) in both `µm` and `mm`.
 */
export function getIso286ZoneLimits(
  nominalDiameterMm: number,
  zone: string,
): Iso286ZoneLimits {
  const idx = getMainStepIndex(nominalDiameterMm);
  const { kind, letter, grade } = parseIso286Zone(zone);
  const itUm = getIso286StandardToleranceUm(nominalDiameterMm, grade);

  let upperDeviationUm: number;
  let lowerDeviationUm: number;

  if (kind === 'hole') {
    // Hole H: EI = 0, ES = +IT
    lowerDeviationUm = 0;
    upperDeviationUm = itUm;
  } else {
    switch (letter) {
      case 'f':
      case 'g':
      case 'h': {
        upperDeviationUm = SHAFT_DEV_MAIN_UM[letter][idx]!;
        lowerDeviationUm = upperDeviationUm - itUm;
        break;
      }
      case 'js': {
        // ISO 286-1: for grades IT7..IT11 with odd IT, round half-tolerance down to integer µm.
        const half =
          grade >= 7 && grade <= 11 && itUm % 2 === 1 ? Math.floor(itUm / 2) : itUm / 2;
        upperDeviationUm = half;
        lowerDeviationUm = -half;
        break;
      }
      case 'k': {
        lowerDeviationUm = grade <= 7 ? SHAFT_DEV_MAIN_UM.k4to7[idx]! : 0;
        upperDeviationUm = lowerDeviationUm + itUm;
        break;
      }
      case 'm':
      case 'n':
      case 'p': {
        lowerDeviationUm = SHAFT_DEV_MAIN_UM[letter][idx]!;
        upperDeviationUm = lowerDeviationUm + itUm;
        break;
      }
      case 's': {
        lowerDeviationUm = getShaftSDeviationUm(nominalDiameterMm);
        upperDeviationUm = lowerDeviationUm + itUm;
        break;
      }
      default: {
        throw new HorologyMathError(
          'ISO286_INVALID_CLASS',
          `Unsupported shaft class "${String(letter)}".`,
        );
      }
    }
  }

  const upperDeviationMm = upperDeviationUm * 1e-3;
  const lowerDeviationMm = lowerDeviationUm * 1e-3;
  return {
    nominalDiameterMm,
    zone: `${letter}${grade}`,
    kind,
    letter,
    grade,
    toleranceUm: itUm,
    toleranceMm: itUm * 1e-3,
    upperDeviationUm,
    lowerDeviationUm,
    upperDeviationMm,
    lowerDeviationMm,
    maxDiameterMm: nominalDiameterMm + upperDeviationMm,
    minDiameterMm: nominalDiameterMm + lowerDeviationMm,
  };
}

/**
 * Evaluate a mated ISO 286 hole/shaft fit (e.g., `H7/g6`, `H7/f7`, `H7/p6`) across
 * nominal diameters `(0, 500]` mm, returning exact clearances, interferences, and fit type.
 */
export function evaluateIso286Fit(
  nominalDiameterMm: number,
  holeZone: string,
  shaftZone: string,
): Iso286FitResult {
  const hole = getIso286ZoneLimits(nominalDiameterMm, holeZone);
  if (hole.kind !== 'hole') {
    throw new HorologyMathError(
      'ISO286_INVALID_CLASS',
      `Expected uppercase hole tolerance zone (e.g. "H7"); received "${holeZone}".`,
    );
  }
  const shaft = getIso286ZoneLimits(nominalDiameterMm, shaftZone);
  if (shaft.kind !== 'shaft') {
    throw new HorologyMathError(
      'ISO286_INVALID_CLASS',
      `Expected lowercase shaft tolerance zone (e.g. "g6"); received "${shaftZone}".`,
    );
  }

  const maxClearanceUm = hole.upperDeviationUm - shaft.lowerDeviationUm;
  const minClearanceUm = hole.lowerDeviationUm - shaft.upperDeviationUm;
  const maxInterferenceUm = Math.max(0, -minClearanceUm);
  const minInterferenceUm = Math.max(0, -maxClearanceUm);

  let classification: Iso286FitClassification;
  if (minClearanceUm >= 0) {
    classification = 'clearance';
  } else if (maxClearanceUm <= 0) {
    classification = 'interference';
  } else {
    classification = 'transition';
  }

  return {
    nominalDiameterMm,
    designation: `${hole.zone}/${shaft.zone}`,
    hole,
    shaft,
    maxClearanceUm,
    minClearanceUm,
    maxClearanceMm: maxClearanceUm * 1e-3,
    minClearanceMm: minClearanceUm * 1e-3,
    maxInterferenceUm,
    minInterferenceUm,
    maxInterferenceMm: maxInterferenceUm * 1e-3,
    minInterferenceMm: minInterferenceUm * 1e-3,
    classification,
  };
}

/** Default horological friction-jewel press-fit interference in mm (`OWNER-INPUTS.md` §3.6). */
export const DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM = 0.01;

/**
 * Compute default horological friction-jewel press-fit hole diameter
 * (`holeDiameterMm = jewelOdMm - 0.01 mm` per `OWNER-INPUTS.md` §3.6).
 * Explicitly flagged as default rule until a per-diameter Seitz/NIHS-92-11 table is verified.
 */
export function computeFrictionJewelPressFit(
  jewelOdMm: number,
  interferenceMm = DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
): FrictionJewelPressFitResult {
  if (!Number.isFinite(jewelOdMm) || jewelOdMm <= 0) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Jewel outside diameter must be finite and > 0 mm; received ${String(jewelOdMm)}.`,
    );
  }
  if (!Number.isFinite(interferenceMm) || interferenceMm <= 0 || interferenceMm >= jewelOdMm) {
    throw new HorologyMathError(
      'INVALID_JEWEL_SPEC',
      `Jewel press-fit interference (${String(interferenceMm)} mm) must be finite, > 0, and < jewelOdMm.`,
    );
  }
  const holeDiameterMm = jewelOdMm - interferenceMm;
  return {
    jewelOdMm,
    holeDiameterMm,
    interferenceMm,
    interferenceUm: interferenceMm * 1e3,
    isDefaultRule: interferenceMm === DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
    note: 'Default friction-jewel reaming rule (OD - 0.01 mm per OWNER-INPUTS.md §3.6) pending verified per-diameter Seitz/NIHS-92-11 table.',
  };
}
