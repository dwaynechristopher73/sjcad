/**
 * Planar Mechanism Kinematics Engine (`EQ-ASSY-006`, Wave 27 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `rad`, `s`, `machining` profile):
 * Grashof 4-bar (`Trap M4`), offset crank-slider (`Trap M5`), and radial disc cam
 * (`Trap M6` + Hamilton Reconciliation #1 decoupled fine internal extrema sub-grid).
 */

export type MechanismErrorCode =
  | 'INVALID_FOUR_BAR_PARAMS' | 'NON_ASSEMBLABLE_LINKAGE' | 'FOUR_BAR_POSITION_UNREACHABLE'
  | 'INVALID_CRANK_SLIDER_PARAMS' | 'CRANK_SLIDER_LOCKUP' | 'INVALID_CAM_PARAMS'
  | 'INVALID_BOLTED_JOINT_PARAMS' | 'INVALID_SHAFT_KEYWAY_PARAMS';

export class MechanismError extends RangeError {
  readonly code: MechanismErrorCode;
  constructor(code: MechanismErrorCode, message: string) {
    super(message);
    this.name = 'MechanismError';
    this.code = code;
  }
}

export type MechanismSourceTag = 'reference-default' | 'owner-measured';
export type GrashofLinkageClass =
  | 'crank-rocker' | 'double-crank' | 'rocker-crank'
  | 'grashof-double-rocker' | 'change-point' | 'triple-rocker';
export type FourBarAssemblyBranch = 'open' | 'crossed';
export type RadialCamMotionLaw = 'dwell' | 'cycloidal' | 'harmonic' | 'poly345';
export type PlanarMechanismPresetId = 'grashof-crank-rocker' | 'offset-crank-slider' | 'radial-disc-cam';

export interface FourBarLinkageInput {
  readonly groundMm: number; readonly crankMm: number; readonly couplerMm: number; readonly rockerMm: number;
  readonly couplerPointRadiusMm?: number | undefined;
  readonly couplerPointAngleRad?: number | undefined;
  readonly branch?: FourBarAssemblyBranch | undefined;
}

export interface FourBarClassification {
  readonly linkageClass: GrashofLinkageClass;
  readonly shortestMm: number; readonly longestMm: number; readonly grashofMarginMm: number;
  readonly inputFullRotation: boolean; readonly isChangePoint: boolean;
  readonly analyticMinTransmissionDeg: number | null;
  readonly analyticMaxTransmissionDeg: number | null;
  readonly warnings: readonly string[];
}

export interface FourBarPoseResult {
  readonly theta2Rad: number; readonly theta3Rad: number; readonly theta4Rad: number;
  readonly omega3RadPerS: number; readonly omega4RadPerS: number;
  readonly alpha3RadPerS2: number; readonly alpha4RadPerS2: number;
  readonly jointAMm: readonly [number, number];
  readonly jointBMm: readonly [number, number];
  readonly couplerPointMm: readonly [number, number];
  readonly transmissionAngleDeg: number;
  readonly mechanicalAdvantage: number | null;
  readonly closureResidualMm: number;
  readonly singular: boolean;
}

export interface FourBarCycleSweepResult {
  readonly classification: FourBarClassification;
  readonly samples: readonly FourBarPoseResult[];
  readonly couplerLocusMm: readonly (readonly [number, number])[];
  readonly minTransmissionAngleDeg: number; readonly maxTransmissionAngleDeg: number;
  readonly peakAbsOmega4RadPerS: number; readonly peakAbsAlpha4RadPerS2: number;
  readonly transmissionStatus: 'ok' | 'warning-below-40deg' | 'critical-jamming-below-25deg';
  readonly warnings: readonly string[];
}

export interface CrankSliderInput {
  readonly crankRadiusMm: number; readonly rodLengthMm: number;
  readonly offsetMm?: number | undefined;
}

export interface CrankSliderPoseResult {
  readonly theta2Rad: number; readonly sliderPositionMm: number; readonly rodAngleRad: number;
  readonly rodAngularVelocityRadPerS: number;
  readonly sliderVelocityMmPerS: number; readonly sliderAccelMmPerS2: number;
  readonly crankPinMm: readonly [number, number];
  readonly sliderPinMm: readonly [number, number];
}

export interface CrankSliderCycleSweepResult {
  readonly rodRatioLambda: number; readonly xMinMm: number; readonly xMaxMm: number;
  readonly strokeMm: number; readonly naiveInlineStrokeMm: number; readonly strokeDeltaOverInlineMm: number;
  readonly extendedDeadCenterDeg: number; readonly retractedDeadCenterDeg: number;
  readonly quickReturnRatio: number; readonly maxAbsRodAngleDeg: number;
  readonly peakAbsVelocityMmPerS: number; readonly peakAbsAccelMmPerS2: number;
  readonly samples: readonly CrankSliderPoseResult[];
  readonly warnings: readonly string[];
}

export interface RadialCamSegmentSpec {
  readonly law: RadialCamMotionLaw; readonly spanDeg: number; readonly liftDeltaMm: number;
}

export interface RadialCamInput {
  readonly baseRadiusMm: number; readonly rollerRadiusMm: number;
  readonly offsetMm?: number | undefined; readonly omegaRadPerS: number;
  readonly segments: readonly RadialCamSegmentSpec[];
  readonly sampleCount?: number | undefined;
}

export interface RadialCamSamplePoint {
  readonly thetaDeg: number; readonly displacementMm: number;
  readonly velocityMmPerS: number; readonly accelMmPerS2: number; readonly jerkMmPerS3: number;
  readonly pressureAngleDeg: number;
  readonly pitchRadiusOfCurvatureMm: number; readonly camRadiusOfCurvatureMm: number;
  readonly pitchPointMm: readonly [number, number];
  readonly camProfilePointMm: readonly [number, number];
}

export interface RadialCamSynthesisResult {
  readonly baseRadiusMm: number; readonly primeRadiusMm: number;
  readonly rollerRadiusMm: number; readonly offsetMm: number;
  readonly maxLiftMm: number; readonly maxAbsPressureAngleDeg: number;
  readonly minConvexPitchRadiusMm: number; readonly minConvexCamRadiusMm: number;
  readonly peakAbsVelocityMmPerS: number; readonly peakAbsAccelMmPerS2: number; readonly peakAbsJerkMmPerS3: number;
  readonly hasUndercutOrCusp: boolean; readonly exceedsPressureAngleLimit: boolean; readonly passed: boolean;
  readonly pitchCurvePointsMm: readonly (readonly [number, number])[];
  readonly camProfilePointsMm: readonly (readonly [number, number])[];
  readonly samples: readonly RadialCamSamplePoint[];
  readonly warnings: readonly string[];
}

export interface PlanarMechanismPreset {
  readonly id: PlanarMechanismPresetId; readonly label: string; readonly sourceTag: 'reference-default';
  readonly fourBar: FourBarLinkageInput; readonly crankSlider: CrankSliderInput; readonly radialCam: RadialCamInput;
}

const RAD_TO_DEG = 180 / Math.PI, DEG_TO_RAD = Math.PI / 180, TWO_PI = 2 * Math.PI;
const CHANGE_POINT_TOL_MM = 1e-9, SINGULAR_SIN_EPS = 1e-6, DEAD_CENTER_OMEGA_EPS = 1e-12;
const CAM_SCHEDULE_TOL = 1e-6, CAM_FINE_SUBSTEPS_PER_ACTIVE_SEG = 600, CAM_PRESSURE_ANGLE_LIMIT_DEG = 30;
const GOLDEN_INV_PHI = (Math.sqrt(5) - 1) * 0.5;

const DEFAULT_FOUR_BAR: FourBarLinkageInput = Object.freeze({ groundMm: 100, crankMm: 40, couplerMm: 90, rockerMm: 70, branch: 'open' });
const DEFAULT_CRANK_SLIDER: CrankSliderInput = Object.freeze({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: 20 });
const DEFAULT_RADIAL_CAM: RadialCamInput = Object.freeze({
  baseRadiusMm: 40, rollerRadiusMm: 10, offsetMm: 0, omegaRadPerS: 10, sampleCount: 180,
  segments: Object.freeze([
    Object.freeze({ law: 'cycloidal' as const, spanDeg: 120, liftDeltaMm: 20 }),
    Object.freeze({ law: 'dwell' as const, spanDeg: 60, liftDeltaMm: 0 }),
    Object.freeze({ law: 'cycloidal' as const, spanDeg: 120, liftDeltaMm: -20 }),
    Object.freeze({ law: 'dwell' as const, spanDeg: 60, liftDeltaMm: 0 }),
  ]),
});
const mkPreset = (id: PlanarMechanismPresetId, label: string): PlanarMechanismPreset =>
  Object.freeze({ id, label, sourceTag: 'reference-default', fourBar: DEFAULT_FOUR_BAR, crankSlider: DEFAULT_CRANK_SLIDER, radialCam: DEFAULT_RADIAL_CAM });

export const PLANAR_MECHANISM_PRESETS: Readonly<Record<PlanarMechanismPresetId, PlanarMechanismPreset>> = Object.freeze({
  'grashof-crank-rocker': mkPreset('grashof-crank-rocker', 'Grashof Crank-Rocker (100/40/90/70 mm)'),
  'offset-crank-slider': mkPreset('offset-crank-slider', 'Offset Crank-Slider Quick-Return (r=30, l=100, e=20 mm)'),
  'radial-disc-cam': mkPreset('radial-disc-cam', 'Radial Disc Cam Cycloidal (Rb=40, rf=10, h=20 mm)'),
});

function assertPositive(value: number, code: MechanismErrorCode, label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new MechanismError(code, `${label} must be finite and > 0.`);
}
function assertNonNegative(value: number, code: MechanismErrorCode, label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new MechanismError(code, `${label} must be finite and >= 0.`);
}
function assertFinite(value: number, code: MechanismErrorCode, label: string): void {
  if (!Number.isFinite(value)) throw new MechanismError(code, `${label} must be finite.`);
}
function assertStepCount(stepCount: number, code: MechanismErrorCode, min: number, max: number): void {
  if (!Number.isInteger(stepCount) || stepCount < min || stepCount > max) throw new MechanismError(code, `stepCount must be an integer in [${min}, ${max}].`);
}
const clampUnit = (x: number): number => (x > 1 ? 1 : x < -1 ? -1 : x);
const normalizeDeg360 = (deg: number): number => { const mod = deg % 360; return mod < 0 ? mod + 360 : mod; };

function validateFourBarInput(input: FourBarLinkageInput): readonly [number, number, number, number] {
  const { groundMm: l1, crankMm: l2, couplerMm: l3, rockerMm: l4 } = input;
  assertPositive(l1, 'INVALID_FOUR_BAR_PARAMS', 'groundMm');
  assertPositive(l2, 'INVALID_FOUR_BAR_PARAMS', 'crankMm');
  assertPositive(l3, 'INVALID_FOUR_BAR_PARAMS', 'couplerMm');
  assertPositive(l4, 'INVALID_FOUR_BAR_PARAMS', 'rockerMm');
  if (input.couplerPointRadiusMm !== undefined) assertNonNegative(input.couplerPointRadiusMm, 'INVALID_FOUR_BAR_PARAMS', 'couplerPointRadiusMm');
  if (input.couplerPointAngleRad !== undefined) assertFinite(input.couplerPointAngleRad, 'INVALID_FOUR_BAR_PARAMS', 'couplerPointAngleRad');
  const [s, p, q, l] = [l1, l2, l3, l4].sort((a, b) => a - b) as [number, number, number, number];
  if (l >= s + p + q - CHANGE_POINT_TOL_MM) {
    throw new MechanismError('NON_ASSEMBLABLE_LINKAGE', `Longest link (${l} mm) >= sum of others (${s + p + q} mm).`);
  }
  return [s, p, q, l];
}

export function classifyGrashofFourBar(input: FourBarLinkageInput): FourBarClassification {
  const [shortestMm, p, q, longestMm] = validateFourBarInput(input);
  const { groundMm: l1, crankMm: l2, couplerMm: l3, rockerMm: l4 } = input;
  const grashofMarginMm = p + q - (shortestMm + longestMm);
  const isChangePoint = Math.abs(grashofMarginMm) <= CHANGE_POINT_TOL_MM;

  let linkageClass: GrashofLinkageClass;
  if (grashofMarginMm < -CHANGE_POINT_TOL_MM) linkageClass = 'triple-rocker';
  else if (isChangePoint) linkageClass = 'change-point';
  else if (l1 === shortestMm) linkageClass = 'double-crank';
  else if (l2 === shortestMm) linkageClass = 'crank-rocker';
  else if (l4 === shortestMm) linkageClass = 'rocker-crank';
  else linkageClass = 'grashof-double-rocker';

  const inputFullRotation =
    l1 + l2 <= l3 + l4 + CHANGE_POINT_TOL_MM &&
    Math.abs(l1 - l2) >= Math.abs(l3 - l4) - CHANGE_POINT_TOL_MM;

  let analyticMinTransmissionDeg: number | null = null;
  let analyticMaxTransmissionDeg: number | null = null;
  const warnings: string[] = [];

  if (inputFullRotation) {
    const denom = 2 * l3 * l4;
    const c0 = clampUnit((l3 * l3 + l4 * l4 - (l1 - l2) * (l1 - l2)) / denom);
    const cPi = clampUnit((l3 * l3 + l4 * l4 - (l1 + l2) * (l1 + l2)) / denom);
    const mu0 = Math.acos(Math.abs(c0)) * RAD_TO_DEG;
    const muPi = Math.acos(Math.abs(cPi)) * RAD_TO_DEG;
    analyticMinTransmissionDeg = Math.min(mu0, muPi);
    analyticMaxTransmissionDeg = cPi <= 0 && c0 >= 0 ? 90 : Math.max(mu0, muPi);
    if (analyticMinTransmissionDeg < 25) {
      warnings.push(`Critical jamming risk: min transmission angle ${analyticMinTransmissionDeg.toFixed(2)} deg < 25 deg.`);
    } else if (analyticMinTransmissionDeg < 40) {
      warnings.push(`Low transmission angle warning: min transmission angle ${analyticMinTransmissionDeg.toFixed(2)} deg < 40 deg.`);
    }
  } else {
    warnings.push(`Linkage class '${linkageClass}' does not allow full 360 deg input rotation.`);
  }
  if (isChangePoint) warnings.push('Change-point linkage (S + L = P + Q): collinear toggle can flip assembly branch.');

  return {
    linkageClass, shortestMm, longestMm, grashofMarginMm, inputFullRotation,
    isChangePoint, analyticMinTransmissionDeg, analyticMaxTransmissionDeg, warnings,
  };
}

export function solveFourBarPose(
  input: FourBarLinkageInput, theta2Rad: number, omega2RadPerS = 1, alpha2RadPerS2 = 0,
): FourBarPoseResult {
  validateFourBarInput(input);
  assertFinite(theta2Rad, 'INVALID_FOUR_BAR_PARAMS', 'theta2Rad');
  assertFinite(omega2RadPerS, 'INVALID_FOUR_BAR_PARAMS', 'omega2RadPerS');
  assertFinite(alpha2RadPerS2, 'INVALID_FOUR_BAR_PARAMS', 'alpha2RadPerS2');

  const { groundMm: l1, crankMm: l2, couplerMm: l3, rockerMm: l4 } = input;
  const ax = l2 * Math.cos(theta2Rad);
  const ay = l2 * Math.sin(theta2Rad);
  const dx = l1 - ax;
  const dy = -ay;
  const s = Math.hypot(dx, dy);
  if (s <= 1e-12 || s > l3 + l4 + CHANGE_POINT_TOL_MM || s < Math.abs(l3 - l4) - CHANGE_POINT_TOL_MM) {
    throw new MechanismError('FOUR_BAR_POSITION_UNREACHABLE', `Four-bar cannot close at theta2=${(theta2Rad * RAD_TO_DEG).toFixed(3)} deg.`);
  }

  const gamma = Math.atan2(dy, dx);
  const psi = Math.acos(clampUnit((s * s + l3 * l3 - l4 * l4) / (2 * s * l3)));
  const theta3Rad = gamma + (input.branch === 'crossed' ? -1 : 1) * psi;
  const bx = ax + l3 * Math.cos(theta3Rad);
  const by = ay + l3 * Math.sin(theta3Rad);
  const theta4Rad = Math.atan2(by, bx - l1);
  const closureResidualMm = Math.hypot(bx - (l1 + l4 * Math.cos(theta4Rad)), by - l4 * Math.sin(theta4Rad));

  const rCp = input.couplerPointRadiusMm ?? l3 * 0.5;
  const aCp = input.couplerPointAngleRad ?? 0;
  const couplerPointMm: readonly [number, number] = [ax + rCp * Math.cos(theta3Rad + aCp), ay + rCp * Math.sin(theta3Rad + aCp)];
  const transmissionAngleDeg = Math.acos(Math.abs(clampUnit((l3 * l3 + l4 * l4 - s * s) / (2 * l3 * l4)))) * RAD_TO_DEG;
  const sin34 = Math.sin(theta3Rad - theta4Rad);
  const singular = Math.abs(sin34) < SINGULAR_SIN_EPS;

  let omega3RadPerS = 0, omega4RadPerS = 0, alpha3RadPerS2 = 0, alpha4RadPerS2 = 0;
  let mechanicalAdvantage: number | null = null;
  if (!singular) {
    omega3RadPerS = (l2 * omega2RadPerS * Math.sin(theta4Rad - theta2Rad)) / (l3 * sin34);
    omega4RadPerS = (l2 * omega2RadPerS * Math.sin(theta3Rad - theta2Rad)) / (l4 * sin34);
    const w2Sq = omega2RadPerS * omega2RadPerS, w3Sq = omega3RadPerS * omega3RadPerS, w4Sq = omega4RadPerS * omega4RadPerS;
    const rx = l2 * alpha2RadPerS2 * Math.sin(theta2Rad) + l2 * w2Sq * Math.cos(theta2Rad) + l3 * w3Sq * Math.cos(theta3Rad) - l4 * w4Sq * Math.cos(theta4Rad);
    const ry = -l2 * alpha2RadPerS2 * Math.cos(theta2Rad) + l2 * w2Sq * Math.sin(theta2Rad) + l3 * w3Sq * Math.sin(theta3Rad) - l4 * w4Sq * Math.sin(theta4Rad);
    alpha3RadPerS2 = (rx * Math.cos(theta4Rad) + ry * Math.sin(theta4Rad)) / (l3 * -sin34);
    alpha4RadPerS2 = (rx * Math.cos(theta3Rad) + ry * Math.sin(theta3Rad)) / (l4 * -sin34);
    mechanicalAdvantage = Math.abs(omega4RadPerS) < DEAD_CENTER_OMEGA_EPS ? null : omega2RadPerS / omega4RadPerS;
  }

  return {
    theta2Rad, theta3Rad, theta4Rad, omega3RadPerS, omega4RadPerS, alpha3RadPerS2, alpha4RadPerS2,
    jointAMm: [ax, ay], jointBMm: [bx, by], couplerPointMm,
    transmissionAngleDeg, mechanicalAdvantage, closureResidualMm, singular,
  };
}

export function sweepFourBarCycle(
  input: FourBarLinkageInput,
  options?: { readonly omega2RadPerS?: number; readonly alpha2RadPerS2?: number; readonly stepCount?: number },
): FourBarCycleSweepResult {
  const classification = classifyGrashofFourBar(input);
  const omega2 = options?.omega2RadPerS ?? 1;
  const alpha2 = options?.alpha2RadPerS2 ?? 0;
  const stepCount = options?.stepCount ?? 72;
  assertFinite(omega2, 'INVALID_FOUR_BAR_PARAMS', 'omega2RadPerS');
  assertFinite(alpha2, 'INVALID_FOUR_BAR_PARAMS', 'alpha2RadPerS2');
  assertStepCount(stepCount, 'INVALID_FOUR_BAR_PARAMS', 12, 720);
  if (!classification.inputFullRotation) {
    throw new MechanismError('FOUR_BAR_POSITION_UNREACHABLE', `Full 360 deg sweep unavailable for '${classification.linkageClass}'.`);
  }

  const samples: FourBarPoseResult[] = [];
  const couplerLocusMm: (readonly [number, number])[] = [];
  let minMu = classification.analyticMinTransmissionDeg ?? 90, maxMu = classification.analyticMaxTransmissionDeg ?? 0;
  let peakAbsOmega4RadPerS = 0, peakAbsAlpha4RadPerS2 = 0, hitSingular = false;
  for (let i = 0; i < stepCount; i++) {
    const pose = solveFourBarPose(input, (TWO_PI * i) / stepCount, omega2, alpha2);
    samples.push(pose);
    couplerLocusMm.push(pose.couplerPointMm);
    if (pose.transmissionAngleDeg < minMu) minMu = pose.transmissionAngleDeg;
    if (pose.transmissionAngleDeg > maxMu) maxMu = pose.transmissionAngleDeg;
    peakAbsOmega4RadPerS = Math.max(peakAbsOmega4RadPerS, Math.abs(pose.omega4RadPerS));
    peakAbsAlpha4RadPerS2 = Math.max(peakAbsAlpha4RadPerS2, Math.abs(pose.alpha4RadPerS2));
    if (pose.singular) hitSingular = true;
  }

  const transmissionStatus: FourBarCycleSweepResult['transmissionStatus'] =
    minMu < 25 ? 'critical-jamming-below-25deg' : minMu < 40 ? 'warning-below-40deg' : 'ok';
  const warnings = hitSingular
    ? [...classification.warnings, 'Singular toggle pose encountered during 360 deg cycle sweep.']
    : [...classification.warnings];

  return {
    classification, samples, couplerLocusMm, minTransmissionAngleDeg: minMu, maxTransmissionAngleDeg: maxMu,
    peakAbsOmega4RadPerS, peakAbsAlpha4RadPerS2, transmissionStatus, warnings,
  };
}

function validateCrankSliderInput(input: CrankSliderInput): { readonly r: number; readonly l: number; readonly e: number } {
  const r = input.crankRadiusMm;
  const l = input.rodLengthMm;
  const e = input.offsetMm ?? 0;
  assertPositive(r, 'INVALID_CRANK_SLIDER_PARAMS', 'crankRadiusMm');
  assertPositive(l, 'INVALID_CRANK_SLIDER_PARAMS', 'rodLengthMm');
  assertFinite(e, 'INVALID_CRANK_SLIDER_PARAMS', 'offsetMm');
  if (Math.abs(e) + r >= l) {
    throw new MechanismError('CRANK_SLIDER_LOCKUP', `Crank-slider lockup: |e| + r (${Math.abs(e) + r} mm) >= l (${l} mm).`);
  }
  return { r, l, e };
}

export function solveCrankSliderPose(
  input: CrankSliderInput, theta2Rad: number, omega2RadPerS = 1, alpha2RadPerS2 = 0,
): CrankSliderPoseResult {
  const { r, l, e } = validateCrankSliderInput(input);
  assertFinite(theta2Rad, 'INVALID_CRANK_SLIDER_PARAMS', 'theta2Rad');
  assertFinite(omega2RadPerS, 'INVALID_CRANK_SLIDER_PARAMS', 'omega2RadPerS');
  assertFinite(alpha2RadPerS2, 'INVALID_CRANK_SLIDER_PARAMS', 'alpha2RadPerS2');

  const sinT = Math.sin(theta2Rad);
  const cosT = Math.cos(theta2Rad);
  const sinB = (r * sinT - e) / l;
  const cosB = Math.sqrt(1 - sinB * sinB);
  const rodAngleRad = Math.asin(sinB);
  const sliderPositionMm = r * cosT + l * cosB;
  const betaDot = (r * omega2RadPerS * cosT) / (l * cosB);
  const betaDDot = (r * alpha2RadPerS2 * cosT - r * omega2RadPerS * omega2RadPerS * sinT + l * betaDot * betaDot * sinB) / (l * cosB);
  const sliderVelocityMmPerS = -r * omega2RadPerS * sinT - l * betaDot * sinB;
  const sliderAccelMmPerS2 = -r * alpha2RadPerS2 * sinT - r * omega2RadPerS * omega2RadPerS * cosT - l * betaDDot * sinB - l * betaDot * betaDot * cosB;

  return {
    theta2Rad, sliderPositionMm, rodAngleRad, rodAngularVelocityRadPerS: betaDot,
    sliderVelocityMmPerS, sliderAccelMmPerS2,
    crankPinMm: [r * cosT, r * sinT], sliderPinMm: [sliderPositionMm, e],
  };
}

export function sweepCrankSliderCycle(
  input: CrankSliderInput,
  options?: { readonly omega2RadPerS?: number; readonly alpha2RadPerS2?: number; readonly stepCount?: number },
): CrankSliderCycleSweepResult {
  const { r, l, e } = validateCrankSliderInput(input);
  const omega2 = options?.omega2RadPerS ?? 1;
  const alpha2 = options?.alpha2RadPerS2 ?? 0;
  const stepCount = options?.stepCount ?? 72;
  assertFinite(omega2, 'INVALID_CRANK_SLIDER_PARAMS', 'omega2RadPerS');
  assertFinite(alpha2, 'INVALID_CRANK_SLIDER_PARAMS', 'alpha2RadPerS2');
  assertStepCount(stepCount, 'INVALID_CRANK_SLIDER_PARAMS', 12, 720);

  const rodRatioLambda = r / l;
  const xMaxMm = Math.sqrt((l + r) * (l + r) - e * e);
  const xMinMm = Math.sqrt((l - r) * (l - r) - e * e);
  const strokeMm = xMaxMm - xMinMm;
  const naiveInlineStrokeMm = 2 * r;
  const strokeDeltaOverInlineMm = strokeMm - naiveInlineStrokeMm;
  const thetaExtRad = Math.asin(e / (l + r));
  const thetaRetRad = Math.PI + Math.asin(e / (l - r));
  const span1 = thetaRetRad - thetaExtRad;
  const span2 = TWO_PI - span1;
  const quickReturnRatio = Math.max(span1, span2) / Math.min(span1, span2);
  const maxAbsRodAngleDeg = Math.asin((r + Math.abs(e)) / l) * RAD_TO_DEG;

  const samples: CrankSliderPoseResult[] = [];
  let peakAbsVelocityMmPerS = 0;
  let peakAbsAccelMmPerS2 = 0;
  for (let i = 0; i < stepCount; i++) {
    const pose = solveCrankSliderPose(input, (TWO_PI * i) / stepCount, omega2, alpha2);
    samples.push(pose);
    peakAbsVelocityMmPerS = Math.max(peakAbsVelocityMmPerS, Math.abs(pose.sliderVelocityMmPerS));
    peakAbsAccelMmPerS2 = Math.max(peakAbsAccelMmPerS2, Math.abs(pose.sliderAccelMmPerS2));
  }

  const warnings: string[] = [];
  if (Math.abs(e) > 0) warnings.push(`Offset slider (e=${e} mm) adds +${strokeDeltaOverInlineMm.toFixed(3)} mm stroke over 2r (Q_R=${quickReturnRatio.toFixed(4)}).`);
  if (rodRatioLambda > 0.35) warnings.push(`High rod ratio lambda=${rodRatioLambda.toFixed(3)} (> 0.35): check slider guide side-thrust.`);

  return {
    rodRatioLambda, xMinMm, xMaxMm, strokeMm, naiveInlineStrokeMm, strokeDeltaOverInlineMm,
    extendedDeadCenterDeg: normalizeDeg360(thetaExtRad * RAD_TO_DEG),
    retractedDeadCenterDeg: normalizeDeg360(thetaRetRad * RAD_TO_DEG),
    quickReturnRatio, maxAbsRodAngleDeg, peakAbsVelocityMmPerS, peakAbsAccelMmPerS2, samples, warnings,
  };
}

export function evaluateRadialCamMotionLaw(
  law: RadialCamMotionLaw, u: number, liftDeltaMm: number, spanRad: number,
): { readonly s: number; readonly dsDTheta: number; readonly d2sDTheta2: number; readonly d3sDTheta3: number } {
  if (!Number.isFinite(u) || u < 0 || u > 1) throw new MechanismError('INVALID_CAM_PARAMS', 'u must be in [0, 1].');
  assertFinite(liftDeltaMm, 'INVALID_CAM_PARAMS', 'liftDeltaMm');
  assertPositive(spanRad, 'INVALID_CAM_PARAMS', 'spanRad');

  const invB = 1 / spanRad;
  const invB2 = invB * invB;
  const invB3 = invB2 * invB;
  switch (law) {
    case 'dwell':
      return { s: 0, dsDTheta: 0, d2sDTheta2: 0, d3sDTheta3: 0 };
    case 'cycloidal': {
      const a = TWO_PI * u;
      return {
        s: liftDeltaMm * (u - Math.sin(a) / TWO_PI),
        dsDTheta: liftDeltaMm * invB * (1 - Math.cos(a)),
        d2sDTheta2: liftDeltaMm * TWO_PI * invB2 * Math.sin(a),
        d3sDTheta3: liftDeltaMm * TWO_PI * TWO_PI * invB3 * Math.cos(a),
      };
    }
    case 'harmonic': {
      const a = Math.PI * u;
      return {
        s: 0.5 * liftDeltaMm * (1 - Math.cos(a)),
        dsDTheta: 0.5 * Math.PI * liftDeltaMm * invB * Math.sin(a),
        d2sDTheta2: 0.5 * Math.PI * Math.PI * liftDeltaMm * invB2 * Math.cos(a),
        d3sDTheta3: -0.5 * Math.PI * Math.PI * Math.PI * liftDeltaMm * invB3 * Math.sin(a),
      };
    }
    case 'poly345': {
      const u2 = u * u;
      const u3 = u2 * u;
      const u4 = u3 * u;
      return {
        s: liftDeltaMm * (10 * u3 - 15 * u4 + 6 * u4 * u),
        dsDTheta: liftDeltaMm * invB * (30 * u2 - 60 * u3 + 30 * u4),
        d2sDTheta2: liftDeltaMm * invB2 * (60 * u - 180 * u2 + 120 * u3),
        d3sDTheta3: liftDeltaMm * invB3 * (60 - 360 * u + 360 * u2),
      };
    }
  }
}

interface CamSegmentLayout {
  readonly spec: RadialCamSegmentSpec; readonly startDeg: number; readonly endDeg: number;
  readonly spanRad: number; readonly startLiftMm: number;
}

function evaluateCamPoint(
  thetaDeg: number, seg: CamSegmentLayout, u: number, s0: number, e: number, rf: number, omega: number,
): RadialCamSamplePoint {
  const lawVal = evaluateRadialCamMotionLaw(seg.spec.law, u, seg.spec.liftDeltaMm, seg.spanRad);
  const displacementMm = seg.startLiftMm + lawVal.s;
  const ds = lawVal.dsDTheta;
  const rRad = s0 + displacementMm;
  const dsMinusE = ds - e;
  const pressureAngleDeg = Math.atan2(dsMinusE, rRad) * RAD_TO_DEG;

  const numBase = rRad * rRad + dsMinusE * dsMinusE;
  const denom = rRad * rRad + dsMinusE * (2 * ds - e) - rRad * lawVal.d2sDTheta2;
  const pitchRadiusOfCurvatureMm =
    Math.abs(denom) < 1e-12
      ? denom >= 0 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY
      : (numBase * Math.sqrt(numBase)) / denom;

  const theta = thetaDeg * DEG_TO_RAD, sinT = Math.sin(theta), cosT = Math.cos(theta);
  const xp = e * cosT + rRad * sinT, yp = -e * sinT + rRad * cosT, norm = Math.sqrt(numBase);
  const dxp = dsMinusE * sinT + rRad * cosT, dyp = dsMinusE * cosT - rRad * sinT;

  return {
    thetaDeg, displacementMm,
    velocityMmPerS: ds * omega, accelMmPerS2: lawVal.d2sDTheta2 * omega * omega, jerkMmPerS3: lawVal.d3sDTheta3 * omega * omega * omega,
    pressureAngleDeg, pitchRadiusOfCurvatureMm, camRadiusOfCurvatureMm: pitchRadiusOfCurvatureMm - rf,
    pitchPointMm: [xp, yp], camProfilePointMm: [xp + rf * (dyp / norm), yp + rf * (-dxp / norm)],
  };
}

function refineMin1D(fn: (u: number) => number, lo: number, hi: number): number {
  let a = Math.max(0, lo), b = Math.min(1, hi);
  for (let i = 0; i < 18; i++) {
    const c = b - GOLDEN_INV_PHI * (b - a), d = a + GOLDEN_INV_PHI * (b - a);
    if (fn(c) < fn(d)) b = d; else a = c;
  }
  return fn(0.5 * (a + b));
}

export function synthesizeRadialDiscCam(input: RadialCamInput): RadialCamSynthesisResult {
  assertPositive(input.baseRadiusMm, 'INVALID_CAM_PARAMS', 'baseRadiusMm');
  assertNonNegative(input.rollerRadiusMm, 'INVALID_CAM_PARAMS', 'rollerRadiusMm');
  assertPositive(input.omegaRadPerS, 'INVALID_CAM_PARAMS', 'omegaRadPerS');
  const offsetMm = input.offsetMm ?? 0;
  assertFinite(offsetMm, 'INVALID_CAM_PARAMS', 'offsetMm');
  const primeRadiusMm = input.baseRadiusMm + input.rollerRadiusMm;
  if (Math.abs(offsetMm) >= primeRadiusMm) throw new MechanismError('INVALID_CAM_PARAMS', `|offsetMm| must be < primeRadiusMm (${primeRadiusMm} mm).`);
  const sampleCount = input.sampleCount ?? 180;
  assertStepCount(sampleCount, 'INVALID_CAM_PARAMS', 36, 720);
  if (input.segments.length === 0) throw new MechanismError('INVALID_CAM_PARAMS', 'segments must not be empty.');

  const layout: CamSegmentLayout[] = [];
  let cursorDeg = 0, liftMm = 0;
  for (const spec of input.segments) {
    assertPositive(spec.spanDeg, 'INVALID_CAM_PARAMS', 'segment.spanDeg');
    assertFinite(spec.liftDeltaMm, 'INVALID_CAM_PARAMS', 'segment.liftDeltaMm');
    if (spec.law === 'dwell' && Math.abs(spec.liftDeltaMm) > CAM_SCHEDULE_TOL) throw new MechanismError('INVALID_CAM_PARAMS', 'Dwell segment must have zero liftDeltaMm.');
    const endDeg = cursorDeg + spec.spanDeg;
    layout.push({ spec, startDeg: cursorDeg, endDeg, spanRad: spec.spanDeg * DEG_TO_RAD, startLiftMm: liftMm });
    cursorDeg = endDeg;
    liftMm += spec.liftDeltaMm;
    if (liftMm < -CAM_SCHEDULE_TOL) throw new MechanismError('INVALID_CAM_PARAMS', 'Cumulative cam displacement cannot go below 0 mm.');
  }
  if (Math.abs(cursorDeg - 360) > CAM_SCHEDULE_TOL) throw new MechanismError('INVALID_CAM_PARAMS', `Cam spans must sum to 360 deg (got ${cursorDeg.toFixed(6)}).`);
  if (Math.abs(liftMm) > CAM_SCHEDULE_TOL) throw new MechanismError('INVALID_CAM_PARAMS', `Cam net lift must return to 0 mm (got ${liftMm.toFixed(6)}).`);

  const s0 = Math.sqrt(primeRadiusMm * primeRadiusMm - offsetMm * offsetMm);
  const samples: RadialCamSamplePoint[] = [], pitchCurvePointsMm: (readonly [number, number])[] = [], camProfilePointsMm: (readonly [number, number])[] = [];
  let segIdx = 0;
  for (let i = 0; i < sampleCount; i++) {
    const thetaDeg = (360 * i) / sampleCount;
    while (segIdx < layout.length - 1 && thetaDeg >= layout[segIdx]!.endDeg) segIdx++;
    const seg = layout[segIdx]!;
    const pt = evaluateCamPoint(thetaDeg, seg, Math.max(0, Math.min(1, (thetaDeg - seg.startDeg) / seg.spec.spanDeg)), s0, offsetMm, input.rollerRadiusMm, input.omegaRadPerS);
    samples.push(pt); pitchCurvePointsMm.push(pt.pitchPointMm); camProfilePointsMm.push(pt.camProfilePointMm);
  }

  // Binding Hamilton Reconciliation #1: decoupled fine sub-grid (>= 500 sub-steps/active seg) + golden-section polish
  let maxLiftMm = 0, maxAbsPressureAngleDeg = 0, minConvexPitchRadiusMm = Number.POSITIVE_INFINITY;
  let peakAbsVelocityMmPerS = 0, peakAbsAccelMmPerS2 = 0, peakAbsJerkMmPerS3 = 0;
  const evalAt = (seg: CamSegmentLayout, u: number) =>
    evaluateCamPoint(seg.startDeg + u * seg.spec.spanDeg, seg, u, s0, offsetMm, input.rollerRadiusMm, input.omegaRadPerS);
  for (const seg of layout) {
    if (seg.spec.law === 'dwell') { if (seg.startLiftMm > maxLiftMm) maxLiftMm = seg.startLiftMm; continue; }
    let bestAlphaU = 0, bestAlpha = -1, bestRhoU = -1, bestRho = Number.POSITIVE_INFINITY;
    const du = 1 / CAM_FINE_SUBSTEPS_PER_ACTIVE_SEG;
    for (let k = 0; k <= CAM_FINE_SUBSTEPS_PER_ACTIVE_SEG; k++) {
      const u = k * du, pt = evalAt(seg, u), absA = Math.abs(pt.pressureAngleDeg);
      if (pt.displacementMm > maxLiftMm) maxLiftMm = pt.displacementMm;
      if (absA > bestAlpha) { bestAlpha = absA; bestAlphaU = u; }
      if (pt.pitchRadiusOfCurvatureMm > 0 && pt.pitchRadiusOfCurvatureMm < bestRho) { bestRho = pt.pitchRadiusOfCurvatureMm; bestRhoU = u; }
      peakAbsVelocityMmPerS = Math.max(peakAbsVelocityMmPerS, Math.abs(pt.velocityMmPerS));
      peakAbsAccelMmPerS2 = Math.max(peakAbsAccelMmPerS2, Math.abs(pt.accelMmPerS2));
      peakAbsJerkMmPerS3 = Math.max(peakAbsJerkMmPerS3, Math.abs(pt.jerkMmPerS3));
    }
    maxAbsPressureAngleDeg = Math.max(maxAbsPressureAngleDeg, bestAlpha, -refineMin1D((u) => -Math.abs(evalAt(seg, u).pressureAngleDeg), bestAlphaU - du, bestAlphaU + du));
    if (bestRhoU >= 0) {
      const rRef = refineMin1D((u) => { const r = evalAt(seg, u).pitchRadiusOfCurvatureMm; return r > 0 ? r : Number.POSITIVE_INFINITY; }, bestRhoU - du, bestRhoU + du);
      minConvexPitchRadiusMm = Math.min(minConvexPitchRadiusMm, bestRho, rRef);
    }
  }
  if (!Number.isFinite(minConvexPitchRadiusMm)) minConvexPitchRadiusMm = primeRadiusMm;

  const minConvexCamRadiusMm = minConvexPitchRadiusMm - input.rollerRadiusMm;
  const hasUndercutOrCusp = minConvexPitchRadiusMm <= input.rollerRadiusMm;
  const exceedsPressureAngleLimit = maxAbsPressureAngleDeg > CAM_PRESSURE_ANGLE_LIMIT_DEG;
  const warnings: string[] = [];
  if (hasUndercutOrCusp) warnings.push(`Cam undercut/cusp: rho_pitch=${minConvexPitchRadiusMm.toFixed(3)} mm <= rf=${input.rollerRadiusMm.toFixed(3)} mm.`);
  if (exceedsPressureAngleLimit) warnings.push(`Cam pressure angle ${maxAbsPressureAngleDeg.toFixed(2)} deg exceeds 30 deg translating limit.`);

  return {
    baseRadiusMm: input.baseRadiusMm, primeRadiusMm, rollerRadiusMm: input.rollerRadiusMm, offsetMm,
    maxLiftMm, maxAbsPressureAngleDeg, minConvexPitchRadiusMm, minConvexCamRadiusMm,
    peakAbsVelocityMmPerS, peakAbsAccelMmPerS2, peakAbsJerkMmPerS3,
    hasUndercutOrCusp, exceedsPressureAngleLimit, passed: !hasUndercutOrCusp && !exceedsPressureAngleLimit,
    pitchCurvePointsMm, camProfilePointsMm, samples, warnings,
  };
}
