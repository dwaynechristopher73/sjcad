/**
 * Helical Compression & Torsion Spring Engineering Bench (`EQ-ASSY-008`, Wave 31 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `N`, `MPa`, `N*mm`, `rad`, `Hz`, `g/cm^3`, `machining` profile):
 * Wahl/Bergstrasser curvature, 4 end types, exact material-dependent Euler-Haringx buckling,
 * 1D wave longitudinal surge, Goodman/Soderberg/Gerber + Basquin finite-life fatigue,
 * torsion `'unwind'` 0.60x residual-stress knockdown, and wind-up arbor clearance binding.
 */

export type SpringBenchErrorCode =
  | 'INVALID_SPRING_GEOMETRY' | 'INVALID_SPRING_LOAD' | 'INVALID_MATERIAL_PARAMS'
  | 'INVALID_BELLEVILLE_GEOMETRY' | 'INVALID_BELLEVILLE_STACK';

/** Pure-TS domain error for Wave 31 helical spring & Belleville disc-spring validation. */
export class SpringBenchError extends RangeError {
  readonly code: SpringBenchErrorCode;
  constructor(code: SpringBenchErrorCode, message: string) {
    super(message);
    this.name = 'SpringBenchError';
    this.code = code;
  }
}

/** Matches EQ-CAM-015 / Brief H27 source provenance contract. */
export type SpringSourceTag = 'reference-default' | 'owner-calibrated';
export type SpringWireMaterialId =
  | 'music-wire-a228' | 'chrome-vanadium-a231' | 'oil-tempered-a229' | 'stainless-17-7ph' | 'stainless-302-a313';
export type HelicalSpringEndType = 'plain' | 'plain-ground' | 'squared-closed' | 'squared-ground';
export type SpringBucklingEndFixity = 'fixed-parallel-flat' | 'fixed-pivoted' | 'pivoted-both' | 'fixed-free';
export type SpringIndexStatus = 'ok' | 'tight-index-warn' | 'loose-index-warn';
export type SpringClashStatus = 'ok' | 'low-clash-warn' | 'coil-bind-fail';
export type SpringStressStatus = 'ok' | 'low-margin-warn' | 'yield-fail';
export type SpringBucklingStatus =
  | 'unconditionally-stable' | 'guided-constrained' | 'ok' | 'buckling-margin-warn' | 'buckling-fail';
export type SpringSurgeStatus = 'not-applicable' | 'ok' | 'surge-margin-warn' | 'surge-resonance-fail';
export type SpringFatigueStatus = 'ok' | 'fatigue-margin-warn' | 'fatigue-fail';
export type TorsionLoadingDirection = 'wind-up' | 'unwind';
export type TorsionWindingDirectionStatus = 'ok' | 'unwind-residual-stress-fail';
export type TorsionArborStatus = 'not-applicable' | 'ok' | 'tight-arbor-warn' | 'arbor-bind-fail';

export interface SpringWireMaterialSpec {
  readonly id: SpringWireMaterialId; readonly label: string;
  readonly sutCoeffA: number; readonly sutExpM: number;
  readonly shearModulusMpa: number; readonly elasticModulusMpa: number; readonly densityGPerCm3: number;
  readonly torsionalYieldFraction: number; readonly bendingYieldFraction: number;
  readonly unpeenedSsaMpa: number; readonly unpeenedSsmMpa: number;
  readonly peenedSsaMpa: number; readonly peenedSsmMpa: number;
  readonly unpeenedBendEnduranceFraction: number; readonly peenedBendEnduranceFraction: number;
  readonly sourceTag: SpringSourceTag;
}

export interface CustomSpringWireMaterialOverride {
  readonly sutMpa?: number | undefined; readonly shearModulusMpa?: number | undefined;
  readonly elasticModulusMpa?: number | undefined; readonly densityGPerCm3?: number | undefined;
  readonly torsionalYieldMpa?: number | undefined; readonly bendingYieldMpa?: number | undefined;
  readonly torsionalEnduranceMpa?: number | undefined; readonly bendingEnduranceMpa?: number | undefined;
}

export interface HelicalCompressionSpringInput {
  readonly wireDiameterMm: number; readonly meanCoilDiameterMm: number;
  readonly activeCoils: number; readonly freeLengthMm: number;
  readonly endType: HelicalSpringEndType; readonly endFixity: SpringBucklingEndFixity;
  readonly materialId: SpringWireMaterialId;
  readonly customMaterial?: CustomSpringWireMaterialOverride | null | undefined;
  readonly minDeflectionMm?: number | undefined; readonly maxDeflectionMm?: number | undefined;
  readonly minForceN?: number | undefined; readonly maxForceN?: number | undefined;
  readonly excitationFreqHz?: number | undefined; readonly shotPeened?: boolean | undefined;
  readonly isGuided?: boolean | undefined; readonly targetCycles?: number | undefined;
}

export interface HelicalCompressionSpringResult {
  readonly springIndexC: number; readonly outerDiameterMm: number; readonly innerDiameterMm: number;
  readonly totalCoils: number; readonly solidHeightMm: number; readonly pitchMm: number;
  readonly solidDeflectionMm: number; readonly springRateNPerMm: number;
  readonly minForceN: number; readonly maxForceN: number; readonly solidForceN: number;
  readonly minDeflectionMm: number; readonly maxDeflectionMm: number;
  readonly clashGapMm: number; readonly clashAllowanceFraction: number;
  readonly directShearFactorKs: number; readonly bergstrasserFactorKb: number; readonly wahlFactorKw: number;
  readonly nominalShearStressMpa: number; readonly directShearStressMpa: number;
  readonly bergstrasserShearStressMpa: number; readonly wahlShearStressMaxMpa: number;
  readonly wahlShearStressSolidMpa: number; readonly alternatingStressMpa: number; readonly meanStressMpa: number;
  readonly sutMpa: number; readonly ssyMpa: number; readonly ssuMpa: number;
  readonly sseMpa: number; readonly targetFatigueStrengthMpa: number;
  readonly staticSafetyFactorNominal: number; readonly staticSafetyFactorDirect: number;
  readonly staticSafetyFactorWahl: number; readonly solidSafetyFactorWahl: number;
  readonly goodmanSafetyFactor: number; readonly soderbergSafetyFactor: number; readonly gerberSafetyFactor: number;
  readonly estimatedLifeCycles: number | null;
  readonly absoluteStableLengthMm: number; readonly criticalBucklingDeflectionMm: number | null;
  readonly bucklingSafetyFactor: number | null; readonly fundamentalSurgeFreqHz: number;
  readonly surgeHarmonicRatio: number | null;
  readonly indexStatus: SpringIndexStatus; readonly clashStatus: SpringClashStatus;
  readonly staticStressStatus: SpringStressStatus; readonly bucklingStatus: SpringBucklingStatus;
  readonly surgeStatus: SpringSurgeStatus; readonly fatigueStatus: SpringFatigueStatus;
  readonly passed: boolean; readonly sourceTag: SpringSourceTag; readonly warnings: readonly string[];
}

export interface HelicalTorsionSpringInput {
  readonly wireDiameterMm: number; readonly meanCoilDiameterMm: number; readonly bodyCoils: number;
  readonly leg1LengthMm?: number | undefined; readonly leg2LengthMm?: number | undefined;
  readonly materialId: SpringWireMaterialId;
  readonly customMaterial?: CustomSpringWireMaterialOverride | null | undefined;
  readonly minTorqueNmm: number; readonly maxTorqueNmm: number;
  readonly loadingDirection: TorsionLoadingDirection;
  readonly arborDiameterMm?: number | null | undefined; readonly shotPeened?: boolean | undefined;
}

export interface HelicalTorsionSpringResult {
  readonly springIndexC: number; readonly equivalentTurnsNe: number;
  readonly innerCurvatureKi: number; readonly outerCurvatureKo: number;
  readonly angularRateNmmPerRad: number; readonly angularRateNmmPerDeg: number;
  readonly maxDeflectionRad: number; readonly maxDeflectionDeg: number; readonly maxDeflectionRev: number;
  readonly innerBendingStressMaxMpa: number; readonly outerBendingStressMaxMpa: number;
  readonly alternatingStressMpa: number; readonly meanStressMpa: number;
  readonly effectiveBendingYieldMpa: number; readonly staticSafetyFactor: number;
  readonly goodmanSafetyFactor: number; readonly soderbergSafetyFactor: number; readonly gerberSafetyFactor: number;
  readonly freeInnerDiameterMm: number; readonly deflectedInnerDiameterMm: number;
  readonly arborClearanceMm: number | null;
  readonly indexStatus: SpringIndexStatus; readonly staticStressStatus: SpringStressStatus;
  readonly fatigueStatus: SpringFatigueStatus; readonly windingDirectionStatus: TorsionWindingDirectionStatus;
  readonly arborStatus: TorsionArborStatus;
  readonly passed: boolean; readonly sourceTag: SpringSourceTag; readonly warnings: readonly string[];
}

const REF_TAG: SpringSourceTag = 'reference-default';
const RAD_TO_DEG = 180 / Math.PI;
const ZERO_EPS = 1e-12;

const mkWire = (
  id: SpringWireMaterialId, label: string, sutCoeffA: number, sutExpM: number,
  shearModulusMpa: number, elasticModulusMpa: number, densityGPerCm3: number,
  torsionalYieldFraction: number, bendingYieldFraction: number,
  unpeenedSsaMpa: number, unpeenedSsmMpa: number, peenedSsaMpa: number, peenedSsmMpa: number,
  unpeenedBendEnduranceFraction: number, peenedBendEnduranceFraction: number,
): SpringWireMaterialSpec => Object.freeze({
  id, label, sutCoeffA, sutExpM, shearModulusMpa, elasticModulusMpa, densityGPerCm3,
  torsionalYieldFraction, bendingYieldFraction, unpeenedSsaMpa, unpeenedSsmMpa,
  peenedSsaMpa, peenedSsmMpa, unpeenedBendEnduranceFraction, peenedBendEnduranceFraction, sourceTag: REF_TAG,
});

export const SPRING_WIRE_MATERIAL_CATALOG: Readonly<
  Record<SpringWireMaterialId, SpringWireMaterialSpec>
> = Object.freeze({
  'music-wire-a228': mkWire('music-wire-a228', 'Music Wire (ASTM A228 class)', 2211, 0.145, 81000, 207000, 7.85, 0.45, 0.78, 241, 379, 398, 534, 0.35, 0.45),
  'chrome-vanadium-a231': mkWire('chrome-vanadium-a231', 'Chrome-Vanadium (ASTM A231/A232 class)', 2005, 0.168, 77200, 203000, 7.85, 0.50, 0.88, 241, 379, 398, 534, 0.35, 0.45),
  'oil-tempered-a229': mkWire('oil-tempered-a229', 'Oil-Tempered Carbon (ASTM A229 class)', 1855, 0.187, 77200, 197000, 7.85, 0.50, 0.85, 241, 379, 398, 534, 0.35, 0.45),
  'stainless-17-7ph': mkWire('stainless-17-7ph', '17-7 PH Stainless (Cond. CH900 class)', 2120, 0.145, 75800, 203000, 7.80, 0.45, 0.75, 241, 379, 398, 534, 0.35, 0.45),
  'stainless-302-a313': mkWire('stainless-302-a313', '302 Stainless (ASTM A313 class)', 1867, 0.146, 69000, 193000, 7.92, 0.35, 0.55, 195, 305, 310, 420, 0.30, 0.40),
});

export const SPRING_BUCKLING_FIXITY_ALPHA: Readonly<Record<SpringBucklingEndFixity, number>> = Object.freeze({
  'fixed-parallel-flat': 0.5, 'fixed-pivoted': Math.SQRT1_2, 'pivoted-both': 1.0, 'fixed-free': 2.0,
});

export const TORSION_UNWIND_YIELD_KNOCKDOWN = 0.60;

function assertPositive(value: number, code: SpringBenchErrorCode, label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new SpringBenchError(code, `${label} must be finite and > 0.`);
}

function assertNonNegative(value: number, code: SpringBenchErrorCode, label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new SpringBenchError(code, `${label} must be finite and >= 0.`);
}

function assertValidIndex(springIndexC: number): void {
  if (!Number.isFinite(springIndexC) || springIndexC <= 1.5) {
    throw new SpringBenchError('INVALID_SPRING_GEOMETRY', `springIndexC (${springIndexC}) must be finite and > 1.5.`);
  }
}

export function computeWahlFactor(springIndexC: number): number {
  assertValidIndex(springIndexC);
  return (4 * springIndexC - 1) / (4 * springIndexC - 4) + 0.615 / springIndexC;
}

export function computeBergstrasserFactor(springIndexC: number): number {
  assertValidIndex(springIndexC);
  return (4 * springIndexC + 2) / (4 * springIndexC - 3);
}

export function computeTorsionCurvatureFactors(springIndexC: number): { readonly innerKi: number; readonly outerKo: number } {
  assertValidIndex(springIndexC);
  const c2 = 4 * springIndexC * springIndexC;
  return { innerKi: (c2 - springIndexC - 1) / (4 * springIndexC * (springIndexC - 1)), outerKo: (c2 + springIndexC - 1) / (4 * springIndexC * (springIndexC + 1)) };
}

interface ResolvedWireMaterial {
  readonly sutMpa: number; readonly shearModulusMpa: number; readonly elasticModulusMpa: number;
  readonly densityGPerCm3: number; readonly ssyMpa: number; readonly ssuMpa: number;
  readonly sseMpa: number; readonly sbyMpa: number; readonly sbeMpa: number;
  readonly sourceTag: SpringSourceTag; readonly diameterExtrapolated: boolean;
}

function resolveWireMaterial(
  materialId: SpringWireMaterialId, wireDiameterMm: number, shotPeened: boolean,
  custom: CustomSpringWireMaterialOverride | null | undefined,
): ResolvedWireMaterial {
  const base = SPRING_WIRE_MATERIAL_CATALOG[materialId];
  if (!base) throw new SpringBenchError('INVALID_MATERIAL_PARAMS', `Unknown spring wire materialId: ${String(materialId)}.`);

  const customVals = custom != null
    ? [custom.sutMpa, custom.shearModulusMpa, custom.elasticModulusMpa, custom.densityGPerCm3,
       custom.torsionalYieldMpa, custom.bendingYieldMpa, custom.torsionalEnduranceMpa, custom.bendingEnduranceMpa]
    : [];
  const hasCustom = customVals.some((v) => v !== undefined);
  for (const v of customVals) {
    if (v !== undefined) assertPositive(v, 'INVALID_MATERIAL_PARAMS', 'customMaterial override');
  }

  const sutMpa = custom?.sutMpa ?? base.sutCoeffA / (wireDiameterMm ** base.sutExpM);
  const shearModulusMpa = custom?.shearModulusMpa ?? base.shearModulusMpa;
  const elasticModulusMpa = custom?.elasticModulusMpa ?? base.elasticModulusMpa;
  if (elasticModulusMpa <= shearModulusMpa) {
    throw new SpringBenchError('INVALID_MATERIAL_PARAMS', 'elasticModulusMpa must exceed shearModulusMpa for Euler-Haringx stability.');
  }
  const densityGPerCm3 = custom?.densityGPerCm3 ?? base.densityGPerCm3;
  const ssuMpa = 0.67 * sutMpa;
  const ssyMpa = custom?.torsionalYieldMpa ?? base.torsionalYieldFraction * sutMpa;
  const sbyMpa = custom?.bendingYieldMpa ?? base.bendingYieldFraction * sutMpa;

  let sseMpa: number;
  if (custom?.torsionalEnduranceMpa !== undefined) {
    sseMpa = custom.torsionalEnduranceMpa;
  } else {
    const ssa = shotPeened ? base.peenedSsaMpa : base.unpeenedSsaMpa;
    const ssm = shotPeened ? base.peenedSsmMpa : base.unpeenedSsmMpa;
    if (ssm >= 0.95 * ssuMpa) {
      throw new SpringBenchError('INVALID_MATERIAL_PARAMS', `Zimmerli mean strength (${ssm} MPa) >= 0.95 * Ssu.`);
    }
    sseMpa = ssa / (1 - ssm / ssuMpa);
  }
  const sbeMpa = custom?.bendingEnduranceMpa ??
    (shotPeened ? base.peenedBendEnduranceFraction : base.unpeenedBendEnduranceFraction) * sutMpa;

  return {
    sutMpa, shearModulusMpa, elasticModulusMpa, densityGPerCm3, ssyMpa, ssuMpa, sseMpa, sbyMpa, sbeMpa,
    sourceTag: hasCustom ? 'owner-calibrated' : REF_TAG,
    diameterExtrapolated: custom?.sutMpa === undefined && (wireDiameterMm < 0.1 || wireDiameterMm > 16.0),
  };
}

/** Binding Hamilton Reconciliation #1b: zero-branch Gerber/Goodman NaN guards + compressive mean clamp. */
function computeTriCriteriaFatigue(
  altStressMpa: number, meanStressMpa: number, fatigueStrengthMpa: number,
  yieldStrengthMpa: number, ultimateStrengthMpa: number,
): { readonly goodman: number; readonly soderberg: number; readonly gerber: number } {
  const meanPos = Math.max(0, meanStressMpa);
  if (altStressMpa <= ZERO_EPS) {
    if (meanPos <= ZERO_EPS) {
      return { goodman: Number.POSITIVE_INFINITY, soderberg: Number.POSITIVE_INFINITY, gerber: Number.POSITIVE_INFINITY };
    }
    return { goodman: ultimateStrengthMpa / meanPos, soderberg: yieldStrengthMpa / meanPos, gerber: ultimateStrengthMpa / meanPos };
  }
  if (meanPos <= ZERO_EPS) {
    const pureRev = fatigueStrengthMpa / altStressMpa;
    return { goodman: pureRev, soderberg: pureRev, gerber: pureRev };
  }
  const goodman = 1 / (altStressMpa / fatigueStrengthMpa + meanPos / ultimateStrengthMpa);
  const soderberg = 1 / (altStressMpa / fatigueStrengthMpa + meanPos / yieldStrengthMpa);
  const ratio = (2 * meanPos * fatigueStrengthMpa) / (ultimateStrengthMpa * altStressMpa);
  const gerber = 0.5 * ((ultimateStrengthMpa / meanPos) ** 2) * (altStressMpa / fatigueStrengthMpa) *
    (-1 + Math.sqrt(1 + ratio * ratio));
  return { goodman, soderberg, gerber };
}

function resolveEndGeometry(
  endType: HelicalSpringEndType, d: number, na: number, l0: number,
): { readonly totalCoils: number; readonly solidHeightMm: number; readonly pitchMm: number } {
  switch (endType) {
    case 'plain': return { totalCoils: na, solidHeightMm: d * (na + 1), pitchMm: (l0 - d) / na };
    case 'plain-ground': return { totalCoils: na + 1, solidHeightMm: d * (na + 1), pitchMm: l0 / na };
    case 'squared-closed': return { totalCoils: na + 2, solidHeightMm: d * (na + 3), pitchMm: (l0 - 3 * d) / na };
    case 'squared-ground': return { totalCoils: na + 2, solidHeightMm: d * (na + 2), pitchMm: (l0 - 2 * d) / na };
    default: throw new SpringBenchError('INVALID_SPRING_GEOMETRY', `Unknown endType: ${String(endType)}.`);
  }
}

export function evaluateHelicalCompressionSpring(
  input: HelicalCompressionSpringInput,
): HelicalCompressionSpringResult {
  const { wireDiameterMm: d, meanCoilDiameterMm: D, activeCoils: na, freeLengthMm: l0 } = input;
  assertPositive(d, 'INVALID_SPRING_GEOMETRY', 'wireDiameterMm');
  assertPositive(D, 'INVALID_SPRING_GEOMETRY', 'meanCoilDiameterMm');
  assertPositive(na, 'INVALID_SPRING_GEOMETRY', 'activeCoils');
  assertPositive(l0, 'INVALID_SPRING_GEOMETRY', 'freeLengthMm');
  const springIndexC = D / d;
  assertValidIndex(springIndexC);

  const alpha = SPRING_BUCKLING_FIXITY_ALPHA[input.endFixity];
  if (alpha === undefined) throw new SpringBenchError('INVALID_SPRING_GEOMETRY', `Unknown endFixity: ${String(input.endFixity)}.`);
  const { totalCoils, solidHeightMm, pitchMm } = resolveEndGeometry(input.endType, d, na, l0);
  const solidDeflectionMm = l0 - solidHeightMm;
  if (solidDeflectionMm <= 0) {
    throw new SpringBenchError('INVALID_SPRING_GEOMETRY', `freeLengthMm (${l0}) must exceed solidHeightMm (${solidHeightMm}).`);
  }

  const mat = resolveWireMaterial(input.materialId, d, input.shotPeened ?? false, input.customMaterial);
  const springRateNPerMm = (mat.shearModulusMpa * (d ** 4)) / (8 * (D ** 3) * na);

  let minDeflectionMm: number, maxDeflectionMm: number, minForceN: number, maxForceN: number;
  if (input.maxForceN !== undefined) {
    maxForceN = input.maxForceN; minForceN = input.minForceN ?? 0;
    if (!Number.isFinite(minForceN) || !Number.isFinite(maxForceN) || maxForceN < 0 || minForceN > maxForceN) {
      throw new SpringBenchError('INVALID_SPRING_LOAD', 'Force bounds must be finite with maxForceN >= 0 and minForceN <= maxForceN.');
    }
    minDeflectionMm = minForceN / springRateNPerMm; maxDeflectionMm = maxForceN / springRateNPerMm;
  } else if (input.maxDeflectionMm !== undefined) {
    maxDeflectionMm = input.maxDeflectionMm; minDeflectionMm = input.minDeflectionMm ?? 0;
    if (!Number.isFinite(minDeflectionMm) || !Number.isFinite(maxDeflectionMm) || maxDeflectionMm < 0 || minDeflectionMm > maxDeflectionMm) {
      throw new SpringBenchError('INVALID_SPRING_LOAD', 'Deflection bounds must be finite with maxDeflectionMm >= 0 and minDeflectionMm <= maxDeflectionMm.');
    }
    minForceN = springRateNPerMm * minDeflectionMm; maxForceN = springRateNPerMm * maxDeflectionMm;
  } else {
    throw new SpringBenchError('INVALID_SPRING_LOAD', 'Provide either maxDeflectionMm or maxForceN.');
  }

  const excitationFreqHz = input.excitationFreqHz ?? 0;
  assertNonNegative(excitationFreqHz, 'INVALID_SPRING_LOAD', 'excitationFreqHz');
  const targetCycles = input.targetCycles ?? 1e7;
  assertPositive(targetCycles, 'INVALID_SPRING_LOAD', 'targetCycles');

  const solidForceN = springRateNPerMm * solidDeflectionMm;
  const clashGapMm = solidDeflectionMm - maxDeflectionMm;
  const clashAllowanceFraction = maxDeflectionMm > ZERO_EPS ? clashGapMm / maxDeflectionMm : Number.POSITIVE_INFINITY;

  const directShearFactorKs = 1 + 0.5 / springIndexC;
  const bergstrasserFactorKb = computeBergstrasserFactor(springIndexC);
  const wahlFactorKw = computeWahlFactor(springIndexC);
  const stressCoeff = (8 * D) / (Math.PI * (d ** 3));
  const nominalShearStressMpa = maxForceN * stressCoeff;
  const directShearStressMpa = directShearFactorKs * nominalShearStressMpa;
  const bergstrasserShearStressMpa = bergstrasserFactorKb * nominalShearStressMpa;
  const wahlShearStressMaxMpa = wahlFactorKw * nominalShearStressMpa;
  const wahlShearStressSolidMpa = wahlFactorKw * solidForceN * stressCoeff;
  const alternatingStressMpa = wahlFactorKw * ((maxForceN - minForceN) * 0.5) * stressCoeff;
  const meanStressMpa = wahlFactorKw * ((maxForceN + minForceN) * 0.5) * stressCoeff;

  const staticSafetyFactorNominal = nominalShearStressMpa > ZERO_EPS ? mat.ssyMpa / nominalShearStressMpa : Number.POSITIVE_INFINITY;
  const staticSafetyFactorDirect = directShearStressMpa > ZERO_EPS ? mat.ssyMpa / directShearStressMpa : Number.POSITIVE_INFINITY;
  const staticSafetyFactorWahl = wahlShearStressMaxMpa > ZERO_EPS ? mat.ssyMpa / wahlShearStressMaxMpa : Number.POSITIVE_INFINITY;
  const solidSafetyFactorWahl = mat.ssyMpa / wahlShearStressSolidMpa;

  const s1000 = 0.90 * mat.ssuMpa;
  const bSn = 0.25 * Math.log10(mat.sseMpa / s1000);
  const aSn = s1000 * (10 ** (-3 * bSn));
  const targetFatigueStrengthMpa = targetCycles >= 1e7 ? mat.sseMpa : targetCycles <= 1e3 ? s1000 : aSn * (targetCycles ** bSn);
  const fatigue = computeTriCriteriaFatigue(alternatingStressMpa, meanStressMpa, targetFatigueStrengthMpa, mat.ssyMpa, mat.ssuMpa);

  const meanPos = Math.max(0, meanStressMpa);
  let estimatedLifeCycles: number | null = null;
  if (alternatingStressMpa > ZERO_EPS && bSn < 0) {
    if (meanPos >= mat.ssuMpa) {
      estimatedLifeCycles = 0;
    } else {
      const tauRev = alternatingStressMpa / (1 - meanPos / mat.ssuMpa);
      if (tauRev > mat.sseMpa) estimatedLifeCycles = (tauRev / aSn) ** (1 / bSn);
    }
  }

  // Binding Hamilton Reconciliation #1a: exact material-dependent Euler-Haringx stability
  const c1 = mat.elasticModulusMpa / (2 * (mat.elasticModulusMpa - mat.shearModulusMpa));
  const c2 = (2 * Math.PI * Math.PI * (mat.elasticModulusMpa - mat.shearModulusMpa)) / (2 * mat.shearModulusMpa + mat.elasticModulusMpa);
  const absoluteStableLengthMm = (Math.PI * D / alpha) *
    Math.sqrt((2 * (mat.elasticModulusMpa - mat.shearModulusMpa)) / (2 * mat.shearModulusMpa + mat.elasticModulusMpa));
  const lambdaEff = (alpha * l0) / D;
  const criticalBucklingDeflectionMm = lambdaEff * lambdaEff <= c2
    ? null
    : l0 * c1 * (1 - Math.sqrt(1 - c2 / (lambdaEff * lambdaEff)));
  const bucklingSafetyFactor = criticalBucklingDeflectionMm === null
    ? null
    : maxDeflectionMm > ZERO_EPS ? criticalBucklingDeflectionMm / maxDeflectionMm : Number.POSITIVE_INFINITY;

  const fnFixed = ((1000 * d) / (2 * Math.PI * D * D * na)) * Math.sqrt((500 * mat.shearModulusMpa) / mat.densityGPerCm3);
  const fundamentalSurgeFreqHz = input.endFixity === 'fixed-free' ? 0.5 * fnFixed : fnFixed;
  const surgeHarmonicRatio = excitationFreqHz > 0 ? fundamentalSurgeFreqHz / excitationFreqHz : null;

  const indexStatus: SpringIndexStatus = springIndexC < 4.0 ? 'tight-index-warn' : springIndexC > 12.0 ? 'loose-index-warn' : 'ok';
  const clashStatus: SpringClashStatus = maxDeflectionMm >= solidDeflectionMm ? 'coil-bind-fail' : clashAllowanceFraction < 0.10 ? 'low-clash-warn' : 'ok';
  const staticStressStatus: SpringStressStatus = staticSafetyFactorWahl < 1.0 ? 'yield-fail' : staticSafetyFactorWahl < 1.25 ? 'low-margin-warn' : 'ok';
  const bucklingStatus: SpringBucklingStatus = input.isGuided
    ? 'guided-constrained'
    : bucklingSafetyFactor === null
      ? 'unconditionally-stable'
      : bucklingSafetyFactor < 1.0 ? 'buckling-fail' : bucklingSafetyFactor < 1.25 ? 'buckling-margin-warn' : 'ok';
  const surgeStatus: SpringSurgeStatus = surgeHarmonicRatio === null
    ? 'not-applicable'
    : surgeHarmonicRatio < 10.0 ? 'surge-resonance-fail' : surgeHarmonicRatio < 15.0 ? 'surge-margin-warn' : 'ok';
  const fatigueStatus: SpringFatigueStatus = fatigue.goodman < 1.0 ? 'fatigue-fail' : fatigue.goodman < 1.25 ? 'fatigue-margin-warn' : 'ok';

  const warnings: string[] = [];
  if (mat.diameterExtrapolated) warnings.push(`Wire diameter ${d.toFixed(3)} mm outside nominal [0.10, 16.0] mm correlation range; verify mill cert.`);
  if (indexStatus === 'tight-index-warn') warnings.push(`Tight spring index C = ${springIndexC.toFixed(3)} (< 4.0); severe Wahl curvature concentration (K_W = ${wahlFactorKw.toFixed(3)}).`);
  else if (indexStatus === 'loose-index-warn') warnings.push(`Loose spring index C = ${springIndexC.toFixed(3)} (> 12.0); tangling and buckling susceptibility.`);
  if (clashStatus === 'coil-bind-fail') warnings.push(`Coil bind failure: max deflection ${maxDeflectionMm.toFixed(3)} mm >= solid deflection ${solidDeflectionMm.toFixed(3)} mm.`);
  else if (clashStatus === 'low-clash-warn') warnings.push(`Low clash allowance ${(clashAllowanceFraction * 100).toFixed(2)}% (< 10%).`);
  if (staticStressStatus === 'yield-fail') warnings.push(`Wahl static shear stress ${wahlShearStressMaxMpa.toFixed(2)} MPa exceeds S_sy ${mat.ssyMpa.toFixed(2)} MPa (n_s,W = ${staticSafetyFactorWahl.toFixed(3)}).`);
  else if (staticStressStatus === 'low-margin-warn') warnings.push(`Low Wahl static yield margin (n_s,W = ${staticSafetyFactorWahl.toFixed(3)} < 1.25).`);
  if (bucklingStatus === 'buckling-fail' && bucklingSafetyFactor !== null) warnings.push(`Euler-Haringx buckling failure: y_cr = ${criticalBucklingDeflectionMm?.toFixed(3)} mm < y_max = ${maxDeflectionMm.toFixed(3)} mm (n_buck = ${bucklingSafetyFactor.toFixed(3)}).`);
  else if (bucklingStatus === 'buckling-margin-warn' && bucklingSafetyFactor !== null) warnings.push(`Low buckling margin (n_buck = ${bucklingSafetyFactor.toFixed(3)} < 1.25).`);
  if (surgeStatus === 'surge-resonance-fail' && surgeHarmonicRatio !== null) warnings.push(`Longitudinal surge resonance failure: f_n / f_exc = ${surgeHarmonicRatio.toFixed(3)} (< 10.0).`);
  else if (surgeStatus === 'surge-margin-warn' && surgeHarmonicRatio !== null) warnings.push(`Narrow surge separation margin: f_n / f_exc = ${surgeHarmonicRatio.toFixed(3)} (< 15.0).`);
  if (fatigueStatus === 'fatigue-fail') warnings.push(`Goodman fatigue failure: n_Goodman = ${fatigue.goodman.toFixed(3)} (< 1.0).`);
  else if (fatigueStatus === 'fatigue-margin-warn') warnings.push(`Narrow Goodman fatigue margin: n_Goodman = ${fatigue.goodman.toFixed(3)} (< 1.25).`);

  const passed = clashStatus !== 'coil-bind-fail' && staticStressStatus !== 'yield-fail' &&
    bucklingStatus !== 'buckling-fail' && surgeStatus !== 'surge-resonance-fail' && fatigueStatus !== 'fatigue-fail';

  return {
    springIndexC, outerDiameterMm: D + d, innerDiameterMm: D - d,
    totalCoils, solidHeightMm, pitchMm, solidDeflectionMm, springRateNPerMm,
    minForceN, maxForceN, solidForceN, minDeflectionMm, maxDeflectionMm, clashGapMm, clashAllowanceFraction,
    directShearFactorKs, bergstrasserFactorKb, wahlFactorKw,
    nominalShearStressMpa, directShearStressMpa, bergstrasserShearStressMpa, wahlShearStressMaxMpa, wahlShearStressSolidMpa,
    alternatingStressMpa, meanStressMpa, sutMpa: mat.sutMpa, ssyMpa: mat.ssyMpa, ssuMpa: mat.ssuMpa, sseMpa: mat.sseMpa,
    targetFatigueStrengthMpa, staticSafetyFactorNominal, staticSafetyFactorDirect, staticSafetyFactorWahl, solidSafetyFactorWahl,
    goodmanSafetyFactor: fatigue.goodman, soderbergSafetyFactor: fatigue.soderberg, gerberSafetyFactor: fatigue.gerber,
    estimatedLifeCycles, absoluteStableLengthMm, criticalBucklingDeflectionMm, bucklingSafetyFactor,
    fundamentalSurgeFreqHz, surgeHarmonicRatio, indexStatus, clashStatus, staticStressStatus, bucklingStatus,
    surgeStatus, fatigueStatus, passed, sourceTag: mat.sourceTag, warnings,
  };
}

export function evaluateHelicalTorsionSpring(input: HelicalTorsionSpringInput): HelicalTorsionSpringResult {
  const { wireDiameterMm: d, meanCoilDiameterMm: D, bodyCoils: nb } = input;
  assertPositive(d, 'INVALID_SPRING_GEOMETRY', 'wireDiameterMm');
  assertPositive(D, 'INVALID_SPRING_GEOMETRY', 'meanCoilDiameterMm');
  assertPositive(nb, 'INVALID_SPRING_GEOMETRY', 'bodyCoils');
  const springIndexC = D / d;
  assertValidIndex(springIndexC);

  const leg1 = input.leg1LengthMm ?? 0, leg2 = input.leg2LengthMm ?? 0;
  assertNonNegative(leg1, 'INVALID_SPRING_GEOMETRY', 'leg1LengthMm');
  assertNonNegative(leg2, 'INVALID_SPRING_GEOMETRY', 'leg2LengthMm');
  if (input.loadingDirection !== 'wind-up' && input.loadingDirection !== 'unwind') {
    throw new SpringBenchError('INVALID_SPRING_LOAD', `Unknown loadingDirection: ${String(input.loadingDirection)}.`);
  }
  if (!Number.isFinite(input.minTorqueNmm) || !Number.isFinite(input.maxTorqueNmm) ||
      input.maxTorqueNmm < 0 || input.minTorqueNmm > input.maxTorqueNmm) {
    throw new SpringBenchError('INVALID_SPRING_LOAD', 'Torque bounds must be finite with maxTorqueNmm >= 0 and minTorqueNmm <= maxTorqueNmm.');
  }

  const mat = resolveWireMaterial(input.materialId, d, input.shotPeened ?? false, input.customMaterial);
  const { innerKi, outerKo } = computeTorsionCurvatureFactors(springIndexC);
  const equivalentTurnsNe = nb + (leg1 + leg2) / (3 * Math.PI * D);
  const angularRateNmmPerRad = (mat.elasticModulusMpa * (d ** 4)) / (64 * D * equivalentTurnsNe);
  const angularRateNmmPerDeg = angularRateNmmPerRad * (Math.PI / 180);
  const maxDeflectionRad = input.maxTorqueNmm / angularRateNmmPerRad;
  const maxDeflectionDeg = maxDeflectionRad * RAD_TO_DEG;
  const maxDeflectionRev = maxDeflectionRad / (2 * Math.PI);

  const bendCoeff = 32 / (Math.PI * (d ** 3));
  const innerBendingStressMaxMpa = innerKi * input.maxTorqueNmm * bendCoeff;
  const outerBendingStressMaxMpa = outerKo * input.maxTorqueNmm * bendCoeff;
  const innerBendingStressMinMpa = innerKi * input.minTorqueNmm * bendCoeff;
  const alternatingStressMpa = (innerBendingStressMaxMpa - innerBendingStressMinMpa) * 0.5;
  const meanStressMpa = (innerBendingStressMaxMpa + innerBendingStressMinMpa) * 0.5;

  const isUnwind = input.loadingDirection === 'unwind';
  const effectiveBendingYieldMpa = isUnwind ? TORSION_UNWIND_YIELD_KNOCKDOWN * mat.sbyMpa : mat.sbyMpa;
  const staticSafetyFactor = innerBendingStressMaxMpa > ZERO_EPS ? effectiveBendingYieldMpa / innerBendingStressMaxMpa : Number.POSITIVE_INFINITY;
  const fatigue = computeTriCriteriaFatigue(alternatingStressMpa, meanStressMpa, mat.sbeMpa, effectiveBendingYieldMpa, mat.sutMpa);

  const freeInnerDiameterMm = D - d;
  if (isUnwind && maxDeflectionRev >= nb) {
    throw new SpringBenchError('INVALID_SPRING_LOAD', 'Unwind angular deflection equals or exceeds body coil count.');
  }
  const deflectedInnerDiameterMm = (isUnwind ? (nb / (nb - maxDeflectionRev)) * D : (nb / (nb + maxDeflectionRev)) * D) - d;

  let arborClearanceMm: number | null = null;
  let arborStatus: TorsionArborStatus = 'not-applicable';
  if (input.arborDiameterMm != null) {
    assertPositive(input.arborDiameterMm, 'INVALID_SPRING_GEOMETRY', 'arborDiameterMm');
    arborClearanceMm = deflectedInnerDiameterMm - input.arborDiameterMm;
    arborStatus = arborClearanceMm <= 0 ? 'arbor-bind-fail' : arborClearanceMm < 0.05 * freeInnerDiameterMm ? 'tight-arbor-warn' : 'ok';
  }

  const indexStatus: SpringIndexStatus = springIndexC < 4.0 ? 'tight-index-warn' : springIndexC > 12.0 ? 'loose-index-warn' : 'ok';
  const staticStressStatus: SpringStressStatus = staticSafetyFactor < 1.0 ? 'yield-fail' : staticSafetyFactor < 1.25 ? 'low-margin-warn' : 'ok';
  const fatigueStatus: SpringFatigueStatus = fatigue.goodman < 1.0 ? 'fatigue-fail' : fatigue.goodman < 1.25 ? 'fatigue-margin-warn' : 'ok';
  const windingDirectionStatus: TorsionWindingDirectionStatus = isUnwind ? 'unwind-residual-stress-fail' : 'ok';

  const warnings: string[] = [];
  if (mat.diameterExtrapolated) warnings.push(`Wire diameter ${d.toFixed(3)} mm outside nominal [0.10, 16.0] mm correlation range; verify mill cert.`);
  if (indexStatus === 'tight-index-warn') warnings.push(`Tight spring index C = ${springIndexC.toFixed(3)} (< 4.0); elevated inner-fiber bending factor K_i = ${innerKi.toFixed(3)}.`);
  else if (indexStatus === 'loose-index-warn') warnings.push(`Loose spring index C = ${springIndexC.toFixed(3)} (> 12.0).`);
  if (isUnwind) warnings.push('Wrong-way unwind loading opposes cold-coiling residual stress (0.60x effective bending yield knockdown).');
  if (staticStressStatus === 'yield-fail') warnings.push(`Inner-fiber bending stress ${innerBendingStressMaxMpa.toFixed(2)} MPa exceeds S_y,eff ${effectiveBendingYieldMpa.toFixed(2)} MPa (n_y = ${staticSafetyFactor.toFixed(3)}).`);
  else if (staticStressStatus === 'low-margin-warn') warnings.push(`Low static bending yield margin (n_y = ${staticSafetyFactor.toFixed(3)} < 1.25).`);
  if (fatigueStatus === 'fatigue-fail') warnings.push(`Bending Goodman fatigue failure: n_Goodman = ${fatigue.goodman.toFixed(3)} (< 1.0).`);
  else if (fatigueStatus === 'fatigue-margin-warn') warnings.push(`Narrow bending Goodman fatigue margin: n_Goodman = ${fatigue.goodman.toFixed(3)} (< 1.25).`);
  if (arborStatus === 'arbor-bind-fail' && arborClearanceMm !== null) warnings.push(`Wind-up arbor binding: deflected ID ${deflectedInnerDiameterMm.toFixed(3)} mm <= arbor diameter ${input.arborDiameterMm?.toFixed(3)} mm (clearance ${arborClearanceMm.toFixed(3)} mm).`);
  else if (arborStatus === 'tight-arbor-warn' && arborClearanceMm !== null) warnings.push(`Tight arbor clearance ${arborClearanceMm.toFixed(3)} mm (< 5% of free ID).`);

  const passed = staticStressStatus !== 'yield-fail' && fatigueStatus !== 'fatigue-fail' &&
    windingDirectionStatus !== 'unwind-residual-stress-fail' && arborStatus !== 'arbor-bind-fail';

  return {
    springIndexC, equivalentTurnsNe, innerCurvatureKi: innerKi, outerCurvatureKo: outerKo,
    angularRateNmmPerRad, angularRateNmmPerDeg, maxDeflectionRad, maxDeflectionDeg, maxDeflectionRev,
    innerBendingStressMaxMpa, outerBendingStressMaxMpa, alternatingStressMpa, meanStressMpa,
    effectiveBendingYieldMpa, staticSafetyFactor, goodmanSafetyFactor: fatigue.goodman,
    soderbergSafetyFactor: fatigue.soderberg, gerberSafetyFactor: fatigue.gerber,
    freeInnerDiameterMm, deflectedInnerDiameterMm, arborClearanceMm, indexStatus, staticStressStatus,
    fatigueStatus, windingDirectionStatus, arborStatus, passed, sourceTag: mat.sourceTag, warnings,
  };
}
