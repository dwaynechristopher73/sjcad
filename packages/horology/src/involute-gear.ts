/**
 * Pure TypeScript ISO 53 / DIN 867 Involute Gear Math Engine (`H-01`–`H-03` Foundation).
 *
 * Supports micro horology modules down to `m = 0.05 mm` through industrial modules
 * (`m = 10+ mm`), profile shift `x`, helical transverse projection, exact involute
 * & Newton-Raphson inverse involute (`<= 1e-12 rad`), operating pressure angle
 * `alpha_w`, working center distance `a_w`, transverse contact ratio `epsilon_alpha`,
 * undercut diagnostics (`z_min`, `x_min`), and exact analytic flank sampling achieving
 * `<= 1e-5 mm` deviation (`H-01` math gate).
 *
 * NOTE: Intentionally omits unverified NIHS 20-02 ogival lookup tables (gated by
 * the Pre-M6.1 FH Standards Spike in `MASTER-ROADMAP.md`).
 */

import { HorologyMathError } from './iso-286.js';

export type GearDiagnosticCode =
  | 'UNDERCUT_VIOLATION'
  | 'POINTED_TOOTH_TIP'
  | 'LOW_CONTACT_RATIO'
  | 'NEGATIVE_RADIAL_CLEARANCE';

export interface GearDiagnostic {
  readonly code: GearDiagnosticCode;
  readonly severity: 'warning' | 'error';
  readonly message: string;
}

export interface InvoluteGearInput {
  /** Normal module `m_n` in mm (supported down to `0.05 mm` and below; must be `> 0`). */
  readonly moduleMm: number;
  /** Number of teeth `z` (integer `>= 4`). */
  readonly teeth: number;
  /** Normal pressure angle in degrees (ISO 53 standard `20°`; valid `(0, 45)`). */
  readonly pressureAngleDeg?: number;
  /** Dimensionless profile shift coefficient `x` (default `0`). */
  readonly profileShift?: number;
  /** Helix angle `beta` in degrees (`0` = spur gear; valid `(-60, 60)`). */
  readonly helixAngleDeg?: number;
  /** Addendum coefficient `ha*` (ISO 53 Profile A default `1.0`). */
  readonly addendumCoeff?: number;
  /** Bottom clearance coefficient `c*` (ISO 53 Profile A default `0.25`). */
  readonly clearanceCoeff?: number;
  /** Optional tip shortening coefficient `k` (derived when analyzing a profile-shifted pair). */
  readonly tipShorteningCoeff?: number;
  /** Circumferential backlash allowance `j_t` on pitch circle in mm (default `0`). */
  readonly backlashMm?: number;
}

export interface InvoluteGearGeometry {
  readonly moduleMm: number;
  readonly transverseModuleMm: number;
  readonly teeth: number;
  readonly pressureAngleRad: number;
  readonly transversePressureAngleRad: number;
  readonly helixAngleRad: number;
  readonly profileShift: number;
  readonly addendumCoeff: number;
  readonly clearanceCoeff: number;
  readonly tipShorteningCoeff: number;
  readonly backlashMm: number;
  readonly pitchRadiusMm: number;
  readonly pitchDiameterMm: number;
  readonly baseRadiusMm: number;
  readonly baseDiameterMm: number;
  readonly tipRadiusMm: number;
  readonly tipDiameterMm: number;
  readonly rootRadiusMm: number;
  readonly rootDiameterMm: number;
  readonly circularPitchMm: number;
  readonly basePitchMm: number;
  readonly toothThicknessAtPitchMm: number;
  readonly topLandThicknessMm: number;
  /** Half-tooth angular width at base circle `psi_b` in radians. */
  readonly baseHalfToothAngleRad: number;
  /** Theoretical undercut minimum teeth `z_min = 2 * ha* / sin^2(alpha_t)` for `x = 0`. */
  readonly minTeethNoUndercut: number;
  /** Minimum profile shift `x_min = ha* - z * sin^2(alpha_t) / 2` to avoid undercut. */
  readonly minProfileShiftNoUndercut: number;
  readonly hasUndercut: boolean;
  readonly diagnostics: readonly GearDiagnostic[];
}

export interface InvoluteGearPairAnalysis {
  readonly gear1: InvoluteGearGeometry;
  readonly gear2: InvoluteGearGeometry;
  readonly gearRatio: number;
  readonly nominalCenterDistanceMm: number;
  readonly operatingCenterDistanceMm: number;
  readonly centerDistanceModificationCoeff: number;
  readonly tipShorteningCoeff: number;
  readonly workingPressureAngleRad: number;
  readonly workingPressureAngleDeg: number;
  readonly transverseContactRatio: number;
  readonly radialClearanceMm: number;
  readonly diagnostics: readonly GearDiagnostic[];
}

export interface InvoluteFlankSample {
  readonly index: number;
  readonly radiusMm: number;
  readonly pressureAngleRad: number;
  readonly rollAngleRad: number;
  readonly point: readonly [x: number, y: number];
  readonly unitTangent: readonly [tx: number, ty: number];
}

export interface SampleInvoluteFlankOptions {
  /** Which tooth flank to sample (`'lower'` has negative `y` at base, `'upper'` is mirrored across `+X`). */
  readonly side?: 'lower' | 'upper';
  /** Sampling distribution across the active involute radius span (default `'uniform-radius'`). */
  readonly spacing?: 'uniform-radius' | 'chebyshev-roll' | 'uniform-roll';
  /** Optional explicit radii (overrides `nPoints` if provided). */
  readonly explicitRadiiMm?: readonly number[];
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Exact involute function `inv(alpha) = tan(alpha) - alpha` (`alpha` in radians). */
export function involute(alphaRad: number): number {
  if (!Number.isFinite(alphaRad) || alphaRad < 0 || alphaRad >= Math.PI / 2 - 1e-9) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Pressure angle alphaRad (${String(alphaRad)}) must be in [0, pi/2).`,
    );
  }
  return Math.tan(alphaRad) - alphaRad;
}

/**
 * Newton-Raphson inverse involute `inv^{-1}(y)` solving `tan(alpha) - alpha = y`
 * to `<= 1e-13 rad` (well within the `<= 1e-12 rad` specification).
 */
export function inverseInvolute(y: number, tolRad = 1e-13): number {
  if (!Number.isFinite(y) || y < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Inverse involute input y (${String(y)}) must be finite and >= 0.`,
    );
  }
  if (y === 0) {
    return 0;
  }

  // Accurate initial guess: small-angle cbrt(3y) expansion for small y, atan asymptotic for large y.
  let alpha =
    y < 1.0
      ? Math.cbrt(3 * y) / (1 + 0.2 * Math.cbrt(3 * y) ** 2)
      : Math.atan(y + Math.PI / 2);
  alpha = Math.max(1e-7, Math.min(Math.PI / 2 - 1e-7, alpha));

  for (let iter = 0; iter < 64; iter++) {
    const tanA = Math.tan(alpha);
    const f = tanA - alpha - y;
    const df = tanA * tanA;
    if (df <= 1e-20) {
      break;
    }
    const step = f / df;
    const next = Math.max(1e-12, Math.min(Math.PI / 2 - 1e-12, alpha - step));
    const delta = Math.abs(next - alpha);
    alpha = next;
    if (delta <= tolRad && Math.abs(Math.tan(alpha) - alpha - y) <= tolRad * Math.max(1, df)) {
      return alpha;
    }
  }
  return alpha;
}

/** Compute exact ISO 53 / DIN 867 parametric geometry for a single external involute gear. */
export function computeInvoluteGearGeometry(input: InvoluteGearInput): InvoluteGearGeometry {
  const { moduleMm, teeth } = input;
  if (!Number.isFinite(moduleMm) || moduleMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Gear moduleMm (${String(moduleMm)}) must be finite and > 0 mm.`,
    );
  }
  if (!Number.isInteger(teeth) || teeth < 4) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Gear tooth count (${String(teeth)}) must be an integer >= 4.`,
    );
  }

  const pressureAngleDeg = input.pressureAngleDeg ?? 20;
  if (!Number.isFinite(pressureAngleDeg) || pressureAngleDeg <= 0 || pressureAngleDeg >= 45) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `pressureAngleDeg (${String(pressureAngleDeg)}) must be finite and in (0, 45).`,
    );
  }

  const helixAngleDeg = input.helixAngleDeg ?? 0;
  if (!Number.isFinite(helixAngleDeg) || Math.abs(helixAngleDeg) >= 60) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `helixAngleDeg (${String(helixAngleDeg)}) must be finite and in (-60, 60).`,
    );
  }

  const profileShift = input.profileShift ?? 0;
  const addendumCoeff = input.addendumCoeff ?? 1.0;
  const clearanceCoeff = input.clearanceCoeff ?? 0.25;
  const tipShorteningCoeff = input.tipShorteningCoeff ?? 0;
  const backlashMm = input.backlashMm ?? 0;

  if (
    !Number.isFinite(profileShift) ||
    !Number.isFinite(addendumCoeff) ||
    addendumCoeff <= 0 ||
    !Number.isFinite(clearanceCoeff) ||
    clearanceCoeff < 0 ||
    !Number.isFinite(tipShorteningCoeff) ||
    !Number.isFinite(backlashMm) ||
    backlashMm < 0
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Profile shift, addendum, clearance, tip shortening, and backlash must be finite valid values.',
    );
  }

  const pressureAngleRad = pressureAngleDeg * DEG_TO_RAD;
  const helixAngleRad = helixAngleDeg * DEG_TO_RAD;
  const cosBeta = Math.cos(helixAngleRad);
  const transverseModuleMm = moduleMm / cosBeta;
  const transversePressureAngleRad = Math.atan(Math.tan(pressureAngleRad) / cosBeta);

  const pitchRadiusMm = 0.5 * transverseModuleMm * teeth;
  const pitchDiameterMm = 2 * pitchRadiusMm;
  const baseRadiusMm = pitchRadiusMm * Math.cos(transversePressureAngleRad);
  const baseDiameterMm = 2 * baseRadiusMm;

  const tipRadiusMm =
    pitchRadiusMm + moduleMm * (addendumCoeff + profileShift - tipShorteningCoeff);
  const rootRadiusMm =
    pitchRadiusMm - moduleMm * (addendumCoeff + clearanceCoeff - profileShift);

  if (rootRadiusMm <= 0 || tipRadiusMm <= baseRadiusMm) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Degenerate gear radii (root=${rootRadiusMm.toFixed(6)} mm, base=${baseRadiusMm.toFixed(6)} mm, tip=${tipRadiusMm.toFixed(6)} mm).`,
    );
  }

  const circularPitchMm = Math.PI * transverseModuleMm;
  const basePitchMm = circularPitchMm * Math.cos(transversePressureAngleRad);
  const toothThicknessAtPitchMm =
    transverseModuleMm * (Math.PI / 2 + 2 * profileShift * Math.tan(pressureAngleRad)) -
    backlashMm;
  const baseHalfToothAngleRad =
    toothThicknessAtPitchMm / (2 * pitchRadiusMm) + involute(transversePressureAngleRad);

  const tipPressureAngleRad = Math.acos(Math.min(1, baseRadiusMm / tipRadiusMm));
  const halfToothAngleAtTipRad = baseHalfToothAngleRad - involute(tipPressureAngleRad);
  const topLandThicknessMm = 2 * tipRadiusMm * halfToothAngleAtTipRad;

  const sinAlphaT = Math.sin(transversePressureAngleRad);
  // ISO 53 undercut limit: z_min = 2 * ha* * cos(beta) / sin^2(alpha_t)
  const minTeethNoUndercut = (2 * addendumCoeff * cosBeta) / (sinAlphaT * sinAlphaT);
  const minProfileShiftNoUndercut =
    addendumCoeff - (teeth * sinAlphaT * sinAlphaT) / (2 * cosBeta);
  const hasUndercut = profileShift < minProfileShiftNoUndercut - 1e-12;

  const diagnostics: GearDiagnostic[] = [];
  if (hasUndercut) {
    diagnostics.push({
      code: 'UNDERCUT_VIOLATION',
      severity: 'warning',
      message: `Undercut detected: z=${teeth} requires profile shift x >= ${minProfileShiftNoUndercut.toFixed(4)} (current x=${profileShift.toFixed(4)}; z_min=${minTeethNoUndercut.toFixed(2)}).`,
    });
  }
  if (topLandThicknessMm <= 0) {
    diagnostics.push({
      code: 'POINTED_TOOTH_TIP',
      severity: 'error',
      message: `Tooth tip is pointed or self-intersecting (topLand=${topLandThicknessMm.toFixed(6)} mm <= 0).`,
    });
  }

  return {
    moduleMm,
    transverseModuleMm,
    teeth,
    pressureAngleRad,
    transversePressureAngleRad,
    helixAngleRad,
    profileShift,
    addendumCoeff,
    clearanceCoeff,
    tipShorteningCoeff,
    backlashMm,
    pitchRadiusMm,
    pitchDiameterMm,
    baseRadiusMm,
    baseDiameterMm,
    tipRadiusMm,
    tipDiameterMm: 2 * tipRadiusMm,
    rootRadiusMm,
    rootDiameterMm: 2 * rootRadiusMm,
    circularPitchMm,
    basePitchMm,
    toothThicknessAtPitchMm,
    topLandThicknessMm,
    baseHalfToothAngleRad,
    minTeethNoUndercut,
    minProfileShiftNoUndercut,
    hasUndercut,
    diagnostics,
  };
}

/**
 * Analyze an external meshing ISO 53 involute gear pair: operating pressure angle `alpha_w`,
 * working center distance `a_w`, tip shortening `k`, and transverse contact ratio `epsilon_alpha`.
 */
export function analyzeInvoluteGearPair(
  input1: InvoluteGearInput,
  input2: InvoluteGearInput,
): InvoluteGearPairAnalysis {
  const g1Base = computeInvoluteGearGeometry(input1);
  const g2Base = computeInvoluteGearGeometry(input2);

  if (Math.abs(g1Base.moduleMm - g2Base.moduleMm) > 1e-12) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Mating gears must share normal moduleMm (${g1Base.moduleMm} vs ${g2Base.moduleMm}).`,
    );
  }
  if (Math.abs(g1Base.pressureAngleRad - g2Base.pressureAngleRad) > 1e-12) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Mating gears must share normal pressure angle.',
    );
  }
  if (Math.abs(g1Base.helixAngleRad + g2Base.helixAngleRad) > 1e-12 && g1Base.helixAngleRad !== 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'External helical gear pairs must have opposite helix hands (beta1 = -beta2).',
    );
  }

  const m = g1Base.moduleMm;
  const mt = g1Base.transverseModuleMm;
  const zSum = g1Base.teeth + g2Base.teeth;
  const xSum = g1Base.profileShift + g2Base.profileShift;
  const alphaT = g1Base.transversePressureAngleRad;

  const invAlphaW = involute(alphaT) + (2 * xSum * Math.tan(g1Base.pressureAngleRad)) / zSum;
  if (invAlphaW < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Negative inv(alpha_w) (${invAlphaW}): combined profile shift x1+x2=${xSum} is too negative for z1+z2=${zSum}.`,
    );
  }

  const workingPressureAngleRad = inverseInvolute(invAlphaW);
  const nominalCenterDistanceMm = 0.5 * mt * zSum;
  const operatingCenterDistanceMm =
    (nominalCenterDistanceMm * Math.cos(alphaT)) / Math.cos(workingPressureAngleRad);
  const centerDistanceModificationCoeff =
    (operatingCenterDistanceMm - nominalCenterDistanceMm) / m;
  const tipShorteningCoeff = Math.max(0, xSum - centerDistanceModificationCoeff);

  const gear1 = computeInvoluteGearGeometry({
    ...input1,
    tipShorteningCoeff: input1.tipShorteningCoeff ?? tipShorteningCoeff,
  });
  const gear2 = computeInvoluteGearGeometry({
    ...input2,
    tipShorteningCoeff: input2.tipShorteningCoeff ?? tipShorteningCoeff,
  });

  const activeTip1 = Math.sqrt(
    Math.max(0, gear1.tipRadiusMm * gear1.tipRadiusMm - gear1.baseRadiusMm * gear1.baseRadiusMm),
  );
  const activeTip2 = Math.sqrt(
    Math.max(0, gear2.tipRadiusMm * gear2.tipRadiusMm - gear2.baseRadiusMm * gear2.baseRadiusMm),
  );
  const transverseContactRatio =
    (activeTip1 + activeTip2 - operatingCenterDistanceMm * Math.sin(workingPressureAngleRad)) /
    gear1.basePitchMm;

  const radialClearance1 = operatingCenterDistanceMm - gear1.tipRadiusMm - gear2.rootRadiusMm;
  const radialClearance2 = operatingCenterDistanceMm - gear2.tipRadiusMm - gear1.rootRadiusMm;
  const radialClearanceMm = Math.min(radialClearance1, radialClearance2);

  const diagnostics: GearDiagnostic[] = [...gear1.diagnostics, ...gear2.diagnostics];
  if (transverseContactRatio < 1.2) {
    diagnostics.push({
      code: 'LOW_CONTACT_RATIO',
      severity: 'warning',
      message: `Transverse contact ratio epsilon_alpha=${transverseContactRatio.toFixed(4)} is below recommended 1.2.`,
    });
  }
  if (radialClearanceMm <= 0) {
    diagnostics.push({
      code: 'NEGATIVE_RADIAL_CLEARANCE',
      severity: 'error',
      message: `Tip-to-root interference detected: radial clearance=${radialClearanceMm.toFixed(6)} mm <= 0.`,
    });
  }

  return {
    gear1,
    gear2,
    gearRatio: gear2.teeth / gear1.teeth,
    nominalCenterDistanceMm,
    operatingCenterDistanceMm,
    centerDistanceModificationCoeff,
    tipShorteningCoeff,
    workingPressureAngleRad,
    workingPressureAngleDeg: workingPressureAngleRad * RAD_TO_DEG,
    transverseContactRatio,
    radialClearanceMm,
    diagnostics,
  };
}

/**
 * Evaluate the exact analytic involute flank point and unit tangent at a given radius `r`
 * (`r >= baseRadiusMm`).
 */
export function evaluateInvolutePointAtRadius(
  gear: InvoluteGearGeometry,
  radiusMm: number,
  side: 'lower' | 'upper' = 'lower',
): InvoluteFlankSample {
  if (!Number.isFinite(radiusMm) || radiusMm < gear.baseRadiusMm - 1e-12) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Evaluation radius (${String(radiusMm)} mm) must be >= baseRadiusMm (${gear.baseRadiusMm} mm).`,
    );
  }
  const r = Math.max(gear.baseRadiusMm, radiusMm);
  const rb = gear.baseRadiusMm;
  const ratio = r / rb;
  const t = Math.sqrt(Math.max(0, ratio * ratio - 1));
  const pressureAngleRad = Math.acos(Math.min(1, rb / r));
  const phi = t - gear.baseHalfToothAngleRad;
  const cosPhi = Math.cos(phi);
  const sinPhi = Math.sin(phi);

  const xLower = rb * (cosPhi + t * sinPhi);
  const yLower = rb * (sinPhi - t * cosPhi);
  const txLower = cosPhi;
  const tyLower = sinPhi;

  if (side === 'lower') {
    return {
      index: 0,
      radiusMm: r,
      pressureAngleRad,
      rollAngleRad: t,
      point: [xLower, yLower],
      unitTangent: [txLower, tyLower],
    };
  }
  return {
    index: 0,
    radiusMm: r,
    pressureAngleRad,
    rollAngleRad: t,
    point: [xLower, -yLower],
    unitTangent: [txLower, -tyLower],
  };
}

/**
 * Sample the exact analytic involute flank across `[max(r_b, r_f), r_a]` with `nPoints` samples
 * (achieving `<= 1e-5 mm` deviation at 50 radii across `m = 0.05–10 mm` for `H-01`).
 */
export function sampleInvoluteFlank(
  params: InvoluteGearInput | InvoluteGearGeometry,
  nPoints: number,
  options: SampleInvoluteFlankOptions = {},
): readonly InvoluteFlankSample[] {
  const gear: InvoluteGearGeometry =
    'baseRadiusMm' in params ? params : computeInvoluteGearGeometry(params);
  const side = options.side ?? 'lower';

  if (options.explicitRadiiMm !== undefined) {
    return options.explicitRadiiMm.map((r, index) => {
      const sample = evaluateInvolutePointAtRadius(gear, r, side);
      return { ...sample, index };
    });
  }

  if (!Number.isInteger(nPoints) || nPoints < 2) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `nPoints (${String(nPoints)}) must be an integer >= 2.`,
    );
  }

  const rStart = Math.max(gear.baseRadiusMm, gear.rootRadiusMm);
  const rEnd = gear.tipRadiusMm;
  const spacing = options.spacing ?? 'uniform-radius';
  const samples: InvoluteFlankSample[] = [];

  if (spacing === 'uniform-radius') {
    for (let i = 0; i < nPoints; i++) {
      const u = i / (nPoints - 1);
      const r = rStart + u * (rEnd - rStart);
      const sample = evaluateInvolutePointAtRadius(gear, r, side);
      samples.push({ ...sample, index: i });
    }
    return samples;
  }

  const rb = gear.baseRadiusMm;
  const tStart = Math.sqrt(Math.max(0, (rStart / rb) ** 2 - 1));
  const tEnd = Math.sqrt(Math.max(0, (rEnd / rb) ** 2 - 1));

  for (let i = 0; i < nPoints; i++) {
    let t: number;
    if (spacing === 'chebyshev-roll') {
      const u = 0.5 * (1 - Math.cos((Math.PI * i) / (nPoints - 1)));
      t = tStart + u * (tEnd - tStart);
    } else {
      const u = i / (nPoints - 1);
      t = tStart + u * (tEnd - tStart);
    }
    const r = rb * Math.sqrt(1 + t * t);
    const sample = evaluateInvolutePointAtRadius(gear, r, side);
    samples.push({ ...sample, index: i });
  }
  return samples;
}
