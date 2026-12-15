/**
 * Almen & Laszlo (1936) Belleville Conical Disc Spring Engine & Unified Spring Bench Reporter (`EQ-ASSY-009`, Wave 31 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `N`, `MPa`, `machining` profile):
 * Algebraically consistent (M_AL, C1, C2) 15-digit rigid-section stress identity, h0/t snap-through &
 * bistable regimes, parallel/series stack friction hysteresis, kinematic OD/ID radial guide seizure,
 * and K-08 3x deterministic LF-only zero-timestamp Markdown/JSON calculation sheets (0 Bridgeport DRO sheets).
 */

import {
  SpringBenchError,
  type HelicalCompressionSpringInput,
  type HelicalCompressionSpringResult,
  type HelicalTorsionSpringInput,
  type HelicalTorsionSpringResult,
  type SpringBenchErrorCode,
  type SpringFatigueStatus,
  type SpringSourceTag,
  type SpringStressStatus,
} from './helical-springs-fatigue-buckling.js';

export type BellevilleMaterialId =
  | '51CrV4-spring-steel' | '1075-carbon-spring-steel' | '17-7ph-stainless' | 'inconel-718' | 'phosphor-bronze-c510';
export type BellevilleCharacteristicRegime =
  | 'near-linear' | 'regressive-monotonic' | 'zero-stiffness-plateau' | 'snap-through-negative-rate' | 'bistable-inversion';
export type BellevilleSnapThroughStatus =
  | 'monotonic-ok' | 'zero-rate-plateau-warn' | 'snap-through-risk-warn' | 'snap-through-unstable-fail' | 'bistable-inversion-fail';
export type BellevilleDeflectionStatus =
  | 'ok' | 'high-deflection-warn' | 'bottoming-overload-fail' | 'flattened-bottomed-fail';
export type BellevilleFrictionStatus = 'ok' | 'high-friction-warn' | 'excessive-hysteresis-fail';
export type BellevilleGuideStatus = 'ok' | 'guide-bind-fail' | 'stack-buckling-fail';

export interface BellevilleMaterialSpec {
  readonly id: BellevilleMaterialId; readonly label: string;
  readonly elasticModulusMpa: number; readonly poissonRatio: number;
  readonly yieldStrengthMpa: number; readonly ultimateStrengthMpa: number; readonly enduranceLimitMpa: number;
  readonly sourceTag: SpringSourceTag;
}

export interface CustomBellevilleMaterialOverride {
  readonly elasticModulusMpa?: number | undefined; readonly poissonRatio?: number | undefined;
  readonly yieldStrengthMpa?: number | undefined; readonly ultimateStrengthMpa?: number | undefined;
  readonly enduranceLimitMpa?: number | undefined;
}

export interface BellevilleDiscSpringInput {
  readonly outerDiameterMm: number; readonly innerDiameterMm: number;
  readonly thicknessMm: number; readonly freeConeHeightMm: number;
  readonly minDiscDeflectionMm: number; readonly maxDiscDeflectionMm: number;
  readonly materialId: BellevilleMaterialId;
  readonly customMaterial?: CustomBellevilleMaterialOverride | null | undefined;
  readonly parallelCount?: number | undefined; readonly seriesCount?: number | undefined;
  readonly coneFrictionMuM?: number | undefined; readonly edgeFrictionMuR?: number | undefined;
  readonly guideRodDiameterMm?: number | null | undefined; readonly housingBoreDiameterMm?: number | null | undefined;
  readonly curveSampleCount?: number | undefined;
}

export interface BellevilleCurveSample {
  readonly deflectionMm: number; readonly forceIdealN: number;
  readonly forceLoadingN: number; readonly forceUnloadingN: number; readonly tangentStiffnessNPerMm: number;
}

export interface BellevilleStressSet {
  readonly sigmaOmMpa: number; readonly sigmaIMpa: number; readonly sigmaIIMpa: number; readonly sigmaIIIMpa: number;
}

export interface BellevilleDiscSpringResult {
  readonly diameterRatioDelta: number; readonly coneRatioH0OverT: number; readonly deflectionRatioSMaxOverH0: number;
  readonly almenM: number; readonly almenC1: number; readonly almenC2: number;
  readonly regime: BellevilleCharacteristicRegime;
  readonly discForceAtMaxN: number; readonly discForceFlatN: number;
  readonly discTangentStiffnessAtMaxNPerMm: number; readonly discMinTangentStiffnessNPerMm: number;
  readonly snapPeakDeflectionMm: number | null; readonly snapPeakForceN: number | null;
  readonly snapValleyDeflectionMm: number | null; readonly snapValleyForceN: number | null;
  readonly stressesAtMin: BellevilleStressSet; readonly stressesAtMax: BellevilleStressSet;
  readonly staticOmSafetyFactor: number;
  readonly fatigueGoodmanPointII: number; readonly fatigueGoodmanPointIII: number;
  readonly governingFatiguePoint: 'II' | 'III'; readonly governingFatigueFactor: number;
  readonly parallelCount: number; readonly seriesCount: number;
  readonly stackFreeHeightMm: number; readonly stackSolidHeightMm: number;
  readonly stackDeflectionAtMaxMm: number; readonly stackSlendernessRatio: number;
  readonly frictionFactorTotal: number; readonly stackForceIdealN: number;
  readonly stackForceLoadingN: number; readonly stackForceUnloadingN: number; readonly hysteresisBandwidthPct: number;
  readonly radialOuterExpansionMm: number; readonly radialInnerContractionMm: number;
  readonly loadedOuterDiameterMm: number; readonly loadedInnerDiameterMm: number;
  readonly guideRodClearanceMm: number | null; readonly housingBoreClearanceMm: number | null;
  readonly curveSamples: readonly BellevilleCurveSample[];
  readonly snapThroughStatus: BellevilleSnapThroughStatus; readonly deflectionStatus: BellevilleDeflectionStatus;
  readonly frictionStatus: BellevilleFrictionStatus; readonly guideStatus: BellevilleGuideStatus;
  readonly staticStressStatus: SpringStressStatus; readonly fatigueStatus: SpringFatigueStatus;
  readonly passed: boolean; readonly sourceTag: SpringSourceTag; readonly warnings: readonly string[];
}

export type SpringsBenchMode = 'helical-compression' | 'helical-torsion' | 'belleville-disc-stack';

export interface SpringsBenchReportInput {
  readonly title: string; readonly mode: SpringsBenchMode;
  readonly compression?: HelicalCompressionSpringResult | undefined;
  readonly torsion?: HelicalTorsionSpringResult | undefined;
  readonly belleville?: BellevilleDiscSpringResult | undefined;
}

export interface SpringsBenchReportResult {
  readonly schemaVersion: '1.0.0'; readonly title: string; readonly mode: SpringsBenchMode;
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const REF_TAG: SpringSourceTag = 'reference-default';
const ZERO_EPS = 1e-12;
const SQRT_2 = Math.SQRT2;
const TWO_SQRT_2 = 2 * Math.SQRT2;

const mkDiscMat = (
  id: BellevilleMaterialId, label: string, elasticModulusMpa: number, poissonRatio: number,
  yieldStrengthMpa: number, ultimateStrengthMpa: number, enduranceLimitMpa: number,
): BellevilleMaterialSpec => Object.freeze({
  id, label, elasticModulusMpa, poissonRatio, yieldStrengthMpa, ultimateStrengthMpa, enduranceLimitMpa, sourceTag: REF_TAG,
});

export const BELLEVILLE_MATERIAL_CATALOG: Readonly<
  Record<BellevilleMaterialId, BellevilleMaterialSpec>
> = Object.freeze({
  '51CrV4-spring-steel': mkDiscMat('51CrV4-spring-steel', '51CrV4 / 6150 Chrome-Vanadium', 206000, 0.30, 1400, 1650, 620),
  '1075-carbon-spring-steel': mkDiscMat('1075-carbon-spring-steel', 'AISI 1075 High-Carbon Spring Steel', 206000, 0.30, 1250, 1500, 540),
  '17-7ph-stainless': mkDiscMat('17-7ph-stainless', '17-7 PH Cond. CH900 Stainless', 203000, 0.30, 1310, 1450, 520),
  'inconel-718': mkDiscMat('inconel-718', 'Inconel 718 High-Temp Superalloy', 200000, 0.29, 1035, 1240, 460),
  'phosphor-bronze-c510': mkDiscMat('phosphor-bronze-c510', 'C51000 Spring-Temper Phosphor Bronze', 110000, 0.34, 550, 680, 220),
});

export const BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO = 0.75;

export const SPRING_BENCH_PRESETS: Readonly<{
  readonly compressionBaseline: HelicalCompressionSpringInput;
  readonly torsionBaseline: HelicalTorsionSpringInput;
  readonly bellevilleBaseline: BellevilleDiscSpringInput;
}> = Object.freeze({
  compressionBaseline: Object.freeze({
    wireDiameterMm: 2.5, meanCoilDiameterMm: 20.0, activeCoils: 8, freeLengthMm: 60.0,
    endType: 'squared-ground' as const, endFixity: 'fixed-parallel-flat' as const,
    materialId: 'music-wire-a228' as const, minDeflectionMm: 4.0, maxDeflectionMm: 16.0,
    excitationFreqHz: 10.0, isGuided: false,
  }),
  torsionBaseline: Object.freeze({
    wireDiameterMm: 2.0, meanCoilDiameterMm: 12.0, bodyCoils: 8, leg1LengthMm: 20.0, leg2LengthMm: 20.0,
    materialId: 'music-wire-a228' as const, minTorqueNmm: 100.0, maxTorqueNmm: 700.0,
    loadingDirection: 'wind-up' as const, arborDiameterMm: 8.5,
  }),
  bellevilleBaseline: Object.freeze({
    outerDiameterMm: 50.0, innerDiameterMm: 25.4, thicknessMm: 2.0, freeConeHeightMm: 1.2,
    minDiscDeflectionMm: 0.2, maxDiscDeflectionMm: 0.8, materialId: '51CrV4-spring-steel' as const,
    parallelCount: 1, seriesCount: 4, coneFrictionMuM: 0.05, edgeFrictionMuR: 0.03,
    guideRodDiameterMm: 24.8, housingBoreDiameterMm: 50.6,
  }),
});

function assertPos(value: number, code: SpringBenchErrorCode, label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new SpringBenchError(code, `${label} must be finite and > 0.`);
}

function assertNonNeg(value: number, code: SpringBenchErrorCode, label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new SpringBenchError(code, `${label} must be finite and >= 0.`);
}

export function computeAlmenLaszloConstants(
  outerDiameterMm: number, innerDiameterMm: number,
): { readonly delta: number; readonly almenM: number; readonly almenC1: number; readonly almenC2: number } {
  assertPos(outerDiameterMm, 'INVALID_BELLEVILLE_GEOMETRY', 'outerDiameterMm');
  assertPos(innerDiameterMm, 'INVALID_BELLEVILLE_GEOMETRY', 'innerDiameterMm');
  const delta = outerDiameterMm / innerDiameterMm;
  if (delta <= 1.1 || delta > 5.0) {
    throw new SpringBenchError('INVALID_BELLEVILLE_GEOMETRY', `Diameter ratio delta = ${delta.toFixed(4)} must lie in (1.1, 5.0].`);
  }
  const lnDelta = Math.log(delta), k = 6 / (Math.PI * lnDelta);
  return {
    delta,
    almenM: k * (((delta - 1) / delta) ** 2),
    almenC1: k * ((delta - 1) / lnDelta - 1),
    almenC2: k * ((delta - 1) * 0.5),
  };
}

export function evaluateBellevilleDiscPoint(
  outerDiameterMm: number, innerDiameterMm: number, thicknessMm: number, freeConeHeightMm: number,
  deflectionMm: number, elasticModulusMpa: number, poissonRatio: number,
): { readonly forceN: number; readonly tangentStiffnessNPerMm: number; readonly stresses: BellevilleStressSet } {
  const { delta, almenM, almenC1, almenC2 } = computeAlmenLaszloConstants(outerDiameterMm, innerDiameterMm);
  assertPos(thicknessMm, 'INVALID_BELLEVILLE_GEOMETRY', 'thicknessMm');
  assertPos(freeConeHeightMm, 'INVALID_BELLEVILLE_GEOMETRY', 'freeConeHeightMm');
  assertNonNeg(deflectionMm, 'INVALID_BELLEVILLE_GEOMETRY', 'deflectionMm');
  assertPos(elasticModulusMpa, 'INVALID_MATERIAL_PARAMS', 'elasticModulusMpa');
  if (!Number.isFinite(poissonRatio) || poissonRatio <= 0 || poissonRatio >= 0.5) {
    throw new SpringBenchError('INVALID_MATERIAL_PARAMS', `poissonRatio (${poissonRatio}) must lie in (0, 0.5).`);
  }
  const gamma = freeConeHeightMm / thicknessMm, u = deflectionMm / thicknessMm;
  const pref = (4 * elasticModulusMpa) / ((1 - poissonRatio * poissonRatio) * almenM * outerDiameterMm * outerDiameterMm);
  const forceN = pref * (thicknessMm ** 4) * u * ((gamma - u) * (gamma - 0.5 * u) + 1);
  const tangentStiffnessNPerMm = pref * (thicknessMm ** 3) * (1.5 * ((u - gamma) ** 2) + 1 - 0.5 * gamma * gamma);
  const pSigma = pref * (thicknessMm ** 2) * u, gHalfU = gamma - 0.5 * u;
  return {
    forceN, tangentStiffnessNPerMm,
    stresses: {
      sigmaOmMpa: -pSigma * (3 / Math.PI),
      sigmaIMpa: -pSigma * (almenC1 * gHalfU + almenC2),
      sigmaIIMpa: -pSigma * (almenC1 * gHalfU - almenC2),
      sigmaIIIMpa: (pSigma / delta) * ((2 * almenC2 - almenC1) * gHalfU + almenC2),
    },
  };
}

function goodmanTensileFactor(minStressMpa: number, maxStressMpa: number, seMpa: number, sutMpa: number): number {
  const alt = Math.abs(maxStressMpa - minStressMpa) * 0.5;
  const meanPos = Math.max(0, (maxStressMpa + minStressMpa) * 0.5);
  if (alt <= ZERO_EPS) return meanPos <= ZERO_EPS ? Number.POSITIVE_INFINITY : sutMpa / meanPos;
  if (meanPos <= ZERO_EPS) return seMpa / alt;
  return 1 / (alt / seMpa + meanPos / sutMpa);
}

export function evaluateBellevilleDiscSpring(input: BellevilleDiscSpringInput): BellevilleDiscSpringResult {
  const base = BELLEVILLE_MATERIAL_CATALOG[input.materialId];
  if (!base) throw new SpringBenchError('INVALID_MATERIAL_PARAMS', `Unknown Belleville materialId: ${String(input.materialId)}.`);

  const c = input.customMaterial;
  const hasCustom = c != null && (
    c.elasticModulusMpa !== undefined || c.poissonRatio !== undefined ||
    c.yieldStrengthMpa !== undefined || c.ultimateStrengthMpa !== undefined || c.enduranceLimitMpa !== undefined
  );
  const E = c?.elasticModulusMpa ?? base.elasticModulusMpa, nu = c?.poissonRatio ?? base.poissonRatio;
  const sy = c?.yieldStrengthMpa ?? base.yieldStrengthMpa, sut = c?.ultimateStrengthMpa ?? base.ultimateStrengthMpa;
  const se = c?.enduranceLimitMpa ?? base.enduranceLimitMpa;
  assertPos(E, 'INVALID_MATERIAL_PARAMS', 'elasticModulusMpa');
  if (!Number.isFinite(nu) || nu <= 0 || nu >= 0.5) throw new SpringBenchError('INVALID_MATERIAL_PARAMS', `poissonRatio (${nu}) must lie in (0, 0.5).`);
  assertPos(sy, 'INVALID_MATERIAL_PARAMS', 'yieldStrengthMpa');
  assertPos(sut, 'INVALID_MATERIAL_PARAMS', 'ultimateStrengthMpa');
  assertPos(se, 'INVALID_MATERIAL_PARAMS', 'enduranceLimitMpa');

  const { outerDiameterMm: de, innerDiameterMm: di, thicknessMm: t, freeConeHeightMm: h0 } = input;
  const { delta, almenM, almenC1, almenC2 } = computeAlmenLaszloConstants(de, di);
  assertPos(t, 'INVALID_BELLEVILLE_GEOMETRY', 'thicknessMm');
  assertPos(h0, 'INVALID_BELLEVILLE_GEOMETRY', 'freeConeHeightMm');
  assertNonNeg(input.minDiscDeflectionMm, 'INVALID_BELLEVILLE_GEOMETRY', 'minDiscDeflectionMm');
  assertNonNeg(input.maxDiscDeflectionMm, 'INVALID_BELLEVILLE_GEOMETRY', 'maxDiscDeflectionMm');
  if (input.minDiscDeflectionMm > input.maxDiscDeflectionMm) {
    throw new SpringBenchError('INVALID_BELLEVILLE_GEOMETRY', 'minDiscDeflectionMm must be <= maxDiscDeflectionMm.');
  }

  const parallelCount = input.parallelCount ?? 1, seriesCount = input.seriesCount ?? 1;
  if (!Number.isInteger(parallelCount) || parallelCount < 1) throw new SpringBenchError('INVALID_BELLEVILLE_STACK', 'parallelCount must be a positive integer.');
  if (!Number.isInteger(seriesCount) || seriesCount < 1) throw new SpringBenchError('INVALID_BELLEVILLE_STACK', 'seriesCount must be a positive integer.');
  const muM = input.coneFrictionMuM ?? 0.05, muR = input.edgeFrictionMuR ?? 0.03;
  assertNonNeg(muM, 'INVALID_BELLEVILLE_STACK', 'coneFrictionMuM');
  assertNonNeg(muR, 'INVALID_BELLEVILLE_STACK', 'edgeFrictionMuR');
  const frictionFactorTotal = muM * (parallelCount - 1) + muR;
  if (frictionFactorTotal >= 0.95) throw new SpringBenchError('INVALID_BELLEVILLE_STACK', `Total stack friction factor ${frictionFactorTotal.toFixed(4)} >= 0.95.`);
  const curveSampleCount = input.curveSampleCount ?? 25;
  if (!Number.isInteger(curveSampleCount) || curveSampleCount < 2 || curveSampleCount > 201) {
    throw new SpringBenchError('INVALID_BELLEVILLE_GEOMETRY', 'curveSampleCount must be an integer in [2, 201].');
  }

  const sMin = input.minDiscDeflectionMm, sMax = input.maxDiscDeflectionMm;
  const coneRatioH0OverT = h0 / t, deflectionRatioSMaxOverH0 = sMax / h0;
  const minPt = evaluateBellevilleDiscPoint(de, di, t, h0, sMin, E, nu);
  const maxPt = evaluateBellevilleDiscPoint(de, di, t, h0, sMax, E, nu);
  const flatPt = evaluateBellevilleDiscPoint(de, di, t, h0, h0, E, nu);

  let snapPeakDeflectionMm: number | null = null, snapPeakForceN: number | null = null;
  let snapValleyDeflectionMm: number | null = null, snapValleyForceN: number | null = null;
  if (coneRatioH0OverT > SQRT_2) {
    const dU = Math.sqrt((coneRatioH0OverT * coneRatioH0OverT - 2) / 3);
    snapPeakDeflectionMm = t * (coneRatioH0OverT - dU);
    snapValleyDeflectionMm = t * (coneRatioH0OverT + dU);
    snapPeakForceN = evaluateBellevilleDiscPoint(de, di, t, h0, snapPeakDeflectionMm, E, nu).forceN;
    snapValleyForceN = evaluateBellevilleDiscPoint(de, di, t, h0, snapValleyDeflectionMm, E, nu).forceN;
  }

  let regime: BellevilleCharacteristicRegime, snapThroughStatus: BellevilleSnapThroughStatus;
  if (coneRatioH0OverT <= 0.40) { regime = 'near-linear'; snapThroughStatus = 'monotonic-ok'; }
  else if (coneRatioH0OverT < SQRT_2 - 0.02) { regime = 'regressive-monotonic'; snapThroughStatus = 'monotonic-ok'; }
  else if (Math.abs(coneRatioH0OverT - SQRT_2) <= 0.02) { regime = 'zero-stiffness-plateau'; snapThroughStatus = 'zero-rate-plateau-warn'; }
  else if (coneRatioH0OverT <= TWO_SQRT_2) {
    regime = 'snap-through-negative-rate';
    snapThroughStatus = snapPeakDeflectionMm !== null && sMax >= snapPeakDeflectionMm ? 'snap-through-unstable-fail' : 'snap-through-risk-warn';
  } else { regime = 'bistable-inversion'; snapThroughStatus = 'bistable-inversion-fail'; }

  const staticOmSafetyFactor = Math.abs(maxPt.stresses.sigmaOmMpa) > ZERO_EPS ? sy / Math.abs(maxPt.stresses.sigmaOmMpa) : Number.POSITIVE_INFINITY;
  const fatigueGoodmanPointII = goodmanTensileFactor(minPt.stresses.sigmaIIMpa, maxPt.stresses.sigmaIIMpa, se, sut);
  const fatigueGoodmanPointIII = goodmanTensileFactor(minPt.stresses.sigmaIIIMpa, maxPt.stresses.sigmaIIIMpa, se, sut);
  const governingFatiguePoint: 'II' | 'III' = fatigueGoodmanPointIII <= fatigueGoodmanPointII ? 'III' : 'II';
  const governingFatigueFactor = Math.min(fatigueGoodmanPointII, fatigueGoodmanPointIII);

  const stackFreeHeightMm = seriesCount * (h0 + parallelCount * t);
  const stackSolidHeightMm = seriesCount * parallelCount * t;
  const stackDeflectionAtMaxMm = seriesCount * sMax;
  const stackSlendernessRatio = stackFreeHeightMm / de;
  const stackForceIdealN = parallelCount * maxPt.forceN;
  const stackForceLoadingN = stackForceIdealN / (1 - frictionFactorTotal);
  const stackForceUnloadingN = stackForceIdealN / (1 + frictionFactorTotal);
  const hysteresisBandwidthPct = ((2 * frictionFactorTotal) / (1 - frictionFactorTotal * frictionFactorTotal)) * 100;

  const a = de * 0.5, b = di * 0.5, r0 = (a - b) / Math.log(delta);
  const phi = sMax / (a - b), beta = h0 / (a - b);
  const radialOuterExpansionMm = 2 * ((a - r0) * phi * (beta - 0.5 * phi) + 0.5 * t * phi);
  const radialInnerContractionMm = 2 * ((r0 - b) * phi * (beta - 0.5 * phi) + 0.5 * t * phi);
  const loadedOuterDiameterMm = de + radialOuterExpansionMm, loadedInnerDiameterMm = di - radialInnerContractionMm;

  let guideRodClearanceMm: number | null = null, housingBoreClearanceMm: number | null = null;
  if (input.guideRodDiameterMm != null) {
    assertPos(input.guideRodDiameterMm, 'INVALID_BELLEVILLE_GEOMETRY', 'guideRodDiameterMm');
    guideRodClearanceMm = loadedInnerDiameterMm - input.guideRodDiameterMm;
  }
  if (input.housingBoreDiameterMm != null) {
    assertPos(input.housingBoreDiameterMm, 'INVALID_BELLEVILLE_GEOMETRY', 'housingBoreDiameterMm');
    housingBoreClearanceMm = input.housingBoreDiameterMm - loadedOuterDiameterMm;
  }

  // Binding Hamilton Reconciliation #1c: inferred isGuided & radial guide-bind precedence before slenderness
  const isGuided = input.guideRodDiameterMm != null || input.housingBoreDiameterMm != null;
  const isRadiallyBound = (guideRodClearanceMm !== null && guideRodClearanceMm <= 0) ||
    (housingBoreClearanceMm !== null && housingBoreClearanceMm <= 0);
  const guideStatus: BellevilleGuideStatus = isRadiallyBound
    ? 'guide-bind-fail'
    : stackSlendernessRatio > (isGuided ? 3.0 : 1.5) ? 'stack-buckling-fail' : 'ok';

  const deflectionStatus: BellevilleDeflectionStatus = sMax >= h0
    ? 'flattened-bottomed-fail'
    : sMax > BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO * h0
      ? (sMin < sMax ? 'bottoming-overload-fail' : 'high-deflection-warn')
      : 'ok';
  const frictionStatus: BellevilleFrictionStatus = frictionFactorTotal >= 0.35 || parallelCount > 4
    ? 'excessive-hysteresis-fail'
    : frictionFactorTotal >= 0.20 || parallelCount > 3 ? 'high-friction-warn' : 'ok';
  const staticStressStatus: SpringStressStatus = staticOmSafetyFactor < 1.0 ? 'yield-fail' : staticOmSafetyFactor < 1.25 ? 'low-margin-warn' : 'ok';
  const fatigueStatus: SpringFatigueStatus = governingFatigueFactor < 1.0 ? 'fatigue-fail' : governingFatigueFactor < 1.25 ? 'fatigue-margin-warn' : 'ok';

  const maxCurveS = Math.max(h0, sMax);
  const curveSamples: BellevilleCurveSample[] = [];
  for (let i = 0; i < curveSampleCount; i++) {
    const s = (i / (curveSampleCount - 1)) * maxCurveS;
    const pt = evaluateBellevilleDiscPoint(de, di, t, h0, s, E, nu);
    const fIdeal = parallelCount * pt.forceN;
    curveSamples.push({
      deflectionMm: seriesCount * s, forceIdealN: fIdeal,
      forceLoadingN: fIdeal / (1 - frictionFactorTotal), forceUnloadingN: fIdeal / (1 + frictionFactorTotal),
      tangentStiffnessNPerMm: (parallelCount / seriesCount) * pt.tangentStiffnessNPerMm,
    });
  }

  const warnings: string[] = [];
  if (snapThroughStatus === 'bistable-inversion-fail') warnings.push(`Bistable inversion regime (h0/t = ${coneRatioH0OverT.toFixed(3)} > 2*sqrt(2)); F_valley = ${snapValleyForceN?.toFixed(2)} N < 0.`);
  else if (snapThroughStatus === 'snap-through-unstable-fail') warnings.push(`Snap-through instability: s_max = ${sMax.toFixed(3)} mm >= s_peak = ${snapPeakDeflectionMm?.toFixed(3)} mm.`);
  else if (snapThroughStatus === 'snap-through-risk-warn') warnings.push(`Snap-through cone ratio h0/t = ${coneRatioH0OverT.toFixed(3)} (> sqrt(2)); keep travel below s_peak = ${snapPeakDeflectionMm?.toFixed(3)} mm.`);
  else if (snapThroughStatus === 'zero-rate-plateau-warn') warnings.push(`Zero-stiffness plateau regime (h0/t = ${coneRatioH0OverT.toFixed(3)} ~= sqrt(2)).`);
  if (deflectionStatus === 'flattened-bottomed-fail') warnings.push(`Disc flattened/bottomed: s_max = ${sMax.toFixed(3)} mm >= h0 = ${h0.toFixed(3)} mm.`);
  else if (deflectionStatus === 'bottoming-overload-fail') warnings.push(`Cyclic deflection ratio ${(deflectionRatioSMaxOverH0 * 100).toFixed(2)}% exceeds 75% fatigue limit.`);
  else if (deflectionStatus === 'high-deflection-warn') warnings.push(`High static deflection ratio ${(deflectionRatioSMaxOverH0 * 100).toFixed(2)}% (> 75% h0).`);
  if (frictionStatus === 'excessive-hysteresis-fail') warnings.push(`Excessive parallel-stack friction hysteresis (${hysteresisBandwidthPct.toFixed(2)}%, f_fric = ${frictionFactorTotal.toFixed(3)}, n_p = ${parallelCount}).`);
  else if (frictionStatus === 'high-friction-warn') warnings.push(`Elevated stack friction hysteresis (${hysteresisBandwidthPct.toFixed(2)}%, f_fric = ${frictionFactorTotal.toFixed(3)}).`);
  if (guideStatus === 'guide-bind-fail') warnings.push(`Radial guide seizure at s_max: loaded OD = ${loadedOuterDiameterMm.toFixed(3)} mm, loaded ID = ${loadedInnerDiameterMm.toFixed(3)} mm.`);
  else if (guideStatus === 'stack-buckling-fail') warnings.push(`Stack slenderness L0/De = ${stackSlendernessRatio.toFixed(3)} exceeds ${isGuided ? '3.0 (guided)' : '1.5 (unguided)'} limit.`);
  if (staticStressStatus === 'yield-fail') warnings.push(`Static stress failure at OM: n_s,OM = ${staticOmSafetyFactor.toFixed(3)} (< 1.0).`);
  else if (staticStressStatus === 'low-margin-warn') warnings.push(`Low static stress margin at OM: n_s,OM = ${staticOmSafetyFactor.toFixed(3)} (< 1.25).`);
  if (fatigueStatus === 'fatigue-fail') warnings.push(`Cyclic tensile Goodman fatigue failure at Point ${governingFatiguePoint}: n_f = ${governingFatigueFactor.toFixed(3)} (< 1.0).`);
  else if (fatigueStatus === 'fatigue-margin-warn') warnings.push(`Narrow cyclic tensile Goodman fatigue margin at Point ${governingFatiguePoint}: n_f = ${governingFatigueFactor.toFixed(3)} (< 1.25).`);

  const passed = snapThroughStatus !== 'snap-through-unstable-fail' && snapThroughStatus !== 'bistable-inversion-fail' &&
    deflectionStatus !== 'flattened-bottomed-fail' && deflectionStatus !== 'bottoming-overload-fail' &&
    frictionStatus !== 'excessive-hysteresis-fail' && guideStatus === 'ok' &&
    staticStressStatus !== 'yield-fail' && fatigueStatus !== 'fatigue-fail';

  return {
    diameterRatioDelta: delta, coneRatioH0OverT, deflectionRatioSMaxOverH0, almenM, almenC1, almenC2, regime,
    discForceAtMaxN: maxPt.forceN, discForceFlatN: flatPt.forceN,
    discTangentStiffnessAtMaxNPerMm: maxPt.tangentStiffnessNPerMm, discMinTangentStiffnessNPerMm: flatPt.tangentStiffnessNPerMm,
    snapPeakDeflectionMm, snapPeakForceN, snapValleyDeflectionMm, snapValleyForceN,
    stressesAtMin: minPt.stresses, stressesAtMax: maxPt.stresses, staticOmSafetyFactor,
    fatigueGoodmanPointII, fatigueGoodmanPointIII, governingFatiguePoint, governingFatigueFactor,
    parallelCount, seriesCount, stackFreeHeightMm, stackSolidHeightMm, stackDeflectionAtMaxMm, stackSlendernessRatio,
    frictionFactorTotal, stackForceIdealN, stackForceLoadingN, stackForceUnloadingN, hysteresisBandwidthPct,
    radialOuterExpansionMm, radialInnerContractionMm, loadedOuterDiameterMm, loadedInnerDiameterMm,
    guideRodClearanceMm, housingBoreClearanceMm, curveSamples, snapThroughStatus, deflectionStatus,
    frictionStatus, guideStatus, staticStressStatus, fatigueStatus, passed,
    sourceTag: hasCustom ? 'owner-calibrated' : REF_TAG, warnings,
  };
}

const fmt = (value: number | null, digits = 4): string =>
  value === null ? 'n/a' : Number.isFinite(value) ? value.toFixed(digits) : 'Infinity';

function resolveReportMeta(input: SpringsBenchReportInput): {
  readonly passed: boolean; readonly warnings: readonly string[]; readonly sourceTag: SpringSourceTag;
} {
  const warnings = [...(input.compression?.warnings ?? []), ...(input.torsion?.warnings ?? []), ...(input.belleville?.warnings ?? [])];
  const passed = (input.compression?.passed ?? true) && (input.torsion?.passed ?? true) && (input.belleville?.passed ?? true);
  const tags = [input.compression?.sourceTag, input.torsion?.sourceTag, input.belleville?.sourceTag].filter(
    (t): t is SpringSourceTag => t !== undefined,
  );
  const sourceTag: SpringSourceTag = tags.length > 0 && tags.every((t) => t === 'owner-calibrated') ? 'owner-calibrated' : REF_TAG;
  return { passed, warnings, sourceTag };
}

export function renderSpringsBenchMarkdown(input: SpringsBenchReportInput): string {
  const { passed, warnings, sourceTag } = resolveReportMeta(input);
  const provenanceNote = sourceTag === 'reference-default'
    ? 'nominal reference-default catalog — verify against physical mill-lot tensile and heat-treat certificates before shop release'
    : 'owner-calibrated custom material parameters supplied';
  const lines: string[] = [
    `# ${input.title}`, '', '- Schema Version: `1.0.0`', `- Mode: \`${input.mode}\``,
    `- Overall Status: \`${passed ? 'PASS' : 'FAIL'}\``, `- Material Provenance: \`${sourceTag}\` (${provenanceNote})`,
  ];
  if (input.compression) {
    const c = input.compression;
    lines.push(
      '', '## Helical Compression Spring Engineering (EQ-ASSY-008)', '',
      `- Index C / Rate k / Solid Height L_s: ${fmt(c.springIndexC)} / ${fmt(c.springRateNPerMm)} N/mm / ${fmt(c.solidHeightMm)} mm (${c.indexStatus}, ${c.clashStatus})`,
      `- Curvature Factors K_s / K_B / K_W: ${fmt(c.directShearFactorKs)} / ${fmt(c.bergstrasserFactorKb)} / ${fmt(c.wahlFactorKw)}`,
      `- Wahl Shear Stress Max / Solid: ${fmt(c.wahlShearStressMaxMpa, 3)} / ${fmt(c.wahlShearStressSolidMpa, 3)} MPa (n_s,W = ${fmt(c.staticSafetyFactorWahl)}, ${c.staticStressStatus})`,
      `- Fatigue Soderberg / Goodman / Gerber: ${fmt(c.soderbergSafetyFactor)} / ${fmt(c.goodmanSafetyFactor)} / ${fmt(c.gerberSafetyFactor)} (N_est = ${fmt(c.estimatedLifeCycles, 1)}, ${c.fatigueStatus})`,
      `- Euler-Haringx L_0,abs / y_cr / n_buck: ${fmt(c.absoluteStableLengthMm)} mm / ${fmt(c.criticalBucklingDeflectionMm)} mm / ${fmt(c.bucklingSafetyFactor)} (${c.bucklingStatus})`,
      `- Longitudinal Surge f_n / Ratio: ${fmt(c.fundamentalSurgeFreqHz, 3)} Hz / ${fmt(c.surgeHarmonicRatio)} (${c.surgeStatus})`,
    );
  }
  if (input.torsion) {
    const tr = input.torsion;
    lines.push(
      '', '## Helical Torsion Spring Engineering (EQ-ASSY-008)', '',
      `- Index C / Equivalent Turns N_e / Rate: ${fmt(tr.springIndexC)} / ${fmt(tr.equivalentTurnsNe)} / ${fmt(tr.angularRateNmmPerRad, 3)} N*mm/rad (${fmt(tr.angularRateNmmPerDeg, 4)} N*mm/deg)`,
      `- Curvature Factors K_i / K_o: ${fmt(tr.innerCurvatureKi)} / ${fmt(tr.outerCurvatureKo)}`,
      `- Deflection Max: ${fmt(tr.maxDeflectionDeg, 3)} deg (${fmt(tr.maxDeflectionRev, 4)} rev)`,
      `- Inner Bending Stress / S_y,eff / n_y: ${fmt(tr.innerBendingStressMaxMpa, 3)} / ${fmt(tr.effectiveBendingYieldMpa, 3)} MPa / ${fmt(tr.staticSafetyFactor)} (${tr.windingDirectionStatus}, ${tr.staticStressStatus})`,
      `- Fatigue Soderberg / Goodman / Gerber: ${fmt(tr.soderbergSafetyFactor)} / ${fmt(tr.goodmanSafetyFactor)} / ${fmt(tr.gerberSafetyFactor)} (${tr.fatigueStatus})`,
      `- Deflected ID / Arbor Clearance: ${fmt(tr.deflectedInnerDiameterMm)} mm / ${fmt(tr.arborClearanceMm)} mm (${tr.arborStatus})`,
    );
  }
  if (input.belleville) {
    const b = input.belleville;
    lines.push(
      '', '## Almen-Laszlo Belleville Conical Disc Spring Engineering (EQ-ASSY-009)', '',
      `- Geometry delta / h0/t / s_max/h0: ${fmt(b.diameterRatioDelta)} / ${fmt(b.coneRatioH0OverT)} / ${fmt(b.deflectionRatioSMaxOverH0)} (${b.regime}, ${b.snapThroughStatus}, ${b.deflectionStatus})`,
      `- Almen-Laszlo Constants M_AL / C1 / C2: ${fmt(b.almenM, 6)} / ${fmt(b.almenC1, 6)} / ${fmt(b.almenC2, 6)}`,
      `- Single Disc Force / Flat Force / Tangent Rate: ${fmt(b.discForceAtMaxN, 3)} / ${fmt(b.discForceFlatN, 3)} N / ${fmt(b.discTangentStiffnessAtMaxNPerMm, 3)} N/mm`,
      `- Rim Stresses (OM / I / II / III): ${fmt(b.stressesAtMax.sigmaOmMpa, 3)} / ${fmt(b.stressesAtMax.sigmaIMpa, 3)} / ${fmt(b.stressesAtMax.sigmaIIMpa, 3)} / ${fmt(b.stressesAtMax.sigmaIIIMpa, 3)} MPa`,
      `- Static n_s,OM / Governing Fatigue (${b.governingFatiguePoint}): ${fmt(b.staticOmSafetyFactor)} (${b.staticStressStatus}) / ${fmt(b.governingFatigueFactor)} (${b.fatigueStatus})`,
      `- Stack (${b.parallelCount}P x ${b.seriesCount}S) Ideal / Loading / Unloading: ${fmt(b.stackForceIdealN, 3)} / ${fmt(b.stackForceLoadingN, 3)} / ${fmt(b.stackForceUnloadingN, 3)} N (hysteresis ${fmt(b.hysteresisBandwidthPct, 3)}%, ${b.frictionStatus})`,
      `- Loaded OD / ID / Bore Clr / Rod Clr: ${fmt(b.loadedOuterDiameterMm)} / ${fmt(b.loadedInnerDiameterMm)} / ${fmt(b.housingBoreClearanceMm)} / ${fmt(b.guideRodClearanceMm)} mm (${b.guideStatus})`,
    );
  }
  if (warnings.length > 0) {
    lines.push('', '## Warnings', '');
    for (const w of warnings) lines.push(`- ${w}`);
  }
  return `${lines.join('\n')}\n`;
}

const sanitizeJsonNumber = (_key: string, value: unknown): unknown =>
  typeof value === 'number' && !Number.isFinite(value) ? (value > 0 ? 'Infinity' : '-Infinity') : value;

export function serializeSpringsBenchJson(input: SpringsBenchReportInput): string {
  const { passed, warnings, sourceTag } = resolveReportMeta(input);
  return `${JSON.stringify({
    schemaVersion: '1.0.0', title: input.title, mode: input.mode, passed, sourceTag, warnings,
    compression: input.compression ?? null, torsion: input.torsion ?? null, belleville: input.belleville ?? null,
  }, sanitizeJsonNumber, 2)}\n`;
}

export function buildSpringsBenchReport(input: SpringsBenchReportInput): SpringsBenchReportResult {
  const { passed, warnings } = resolveReportMeta(input);
  return {
    schemaVersion: '1.0.0', title: input.title, mode: input.mode, passed, warnings,
    calculationSheetMarkdown: renderSpringsBenchMarkdown(input),
    reportJson: serializeSpringsBenchJson(input),
  };
}
