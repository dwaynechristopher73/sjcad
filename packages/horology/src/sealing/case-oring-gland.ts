/**
 * Headless Watch-Case O-Ring Gland Squeeze, Poisson Stretch Thinning,
 * Hot/Cold Thermal-Swell Fill & Hydrostatic/Extrusion Sealing Engine (`EQ-HORO-012`, `Trap H7`–`Trap H9`).
 * Pure IEEE-754 TypeScript (`mm`, `N`, `MPa`, `°C`, `horology` profile, zero OCCT/DOM/kernel runtime imports).
 */

import { STANDARD_GRAVITY_M_PER_S2 } from '../chronometry/mainspring-barrel.js';

export type HorologySealingErrorCode =
  | 'INVALID_ORING_GEOMETRY' | 'INVALID_ELASTOMER_PARAMS' | 'INVALID_GLAND_PARAMS'
  | 'INVALID_STRETCH_RANGE' | 'INVALID_HYDROSTATIC_PARAMS';

/** Dedicated pure-TS domain error for Wave 28 watch-case sealing (keeps `iso-286.ts` untouched). */
export class HorologySealingError extends RangeError {
  readonly code: HorologySealingErrorCode;

  constructor(code: HorologySealingErrorCode, message: string) {
    super(message);
    this.name = 'HorologySealingError';
    this.code = code;
  }
}

export type SealingSourceTag = 'reference-default' | 'owner-measured';
export type ORingGlandOrientation = 'axial-caseback' | 'radial-crown-stem' | 'radial-crystal';
export type ElastomerCompoundId = 'fkm-70a' | 'nbr-70a' | 'nbr-60a' | 'epdm-70a' | 'silicone-70a';
export type WatchCaseAlloyId = 'steel-316l' | 'titanium-gr5' | 'brass-c360' | 'bronze-cusn8' | 'gold-18k';
export type WaterResistanceScreeningTier =
  | 'unrated' | '3-atm-30m' | '5-atm-50m' | '10-atm-100m' | '20-atm-200m' | '30-atm-300m-plus';
export type ORingSqueezeStatus = 'ok' | 'under-squeezed' | 'over-squeezed' | 'no-contact-leak';
export type ORingFillStatus =
  | 'ok' | 'overfill-above-85pct' | 'severe-overfill-above-90pct' | 'hydraulic-lock-collision';
export type ORingColdStatus =
  | 'ok' | 'low-cold-squeeze' | 'below-elastomer-tmin' | 'below-elastomer-tmin-and-low-squeeze';
export type ORingExtrusionStatus = 'ok' | 'warning-low-margin' | 'extrusion-blowout-fail';

export const CASE_SEALING_NON_CERTIFICATION_DISCLAIMER =
  'Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing.';
export const REFERENCE_AMBIENT_TEMP_C = 23.0;
export const SEAWATER_DENSITY_KG_PER_M3 = 1025.0;
export const FRESHWATER_DENSITY_KG_PER_M3 = 1000.0;
export const DEFAULT_EXTRUSION_LIP_INDEX_LIMIT = 0.12;

export interface ElastomerCompoundSpec {
  readonly id: ElastomerCompoundId; readonly label: string;
  readonly nominalShoreA: number; readonly poissonRatio: number; readonly linearCtePerK: number;
  readonly minServiceTempC: number; readonly maxServiceTempC: number;
  readonly defaultFluidSwellFraction: number;
  readonly sourceTag: 'reference-default'; readonly citationNote: string;
}

export interface WatchCaseAlloySpec {
  readonly id: WatchCaseAlloyId; readonly label: string;
  readonly linearCtePerK: number; readonly elasticModulusMpa: number;
  readonly sourceTag: 'reference-default';
}

export interface WatchCaseORingGlandInput {
  readonly orientation: ORingGlandOrientation;
  readonly cordDiameterMm: number; readonly ringInnerDiameterMm: number; readonly installedInnerDiameterMm: number;
  readonly glandDepthMm: number; readonly glandWidthMm: number; readonly cornerFilletRadiusMm?: number | undefined;
  readonly elastomerId: ElastomerCompoundId; readonly caseAlloyId: WatchCaseAlloyId;
  readonly measuredShoreA?: number | undefined; readonly measuredElasticModulusMpa?: number | undefined;
  readonly measuredPoissonRatio?: number | undefined; readonly measuredFluidSwellFraction?: number | undefined;
  readonly hotServiceTempC?: number | undefined; readonly coldServiceTempC?: number | undefined;
  readonly targetDepthM: number; readonly fluidKind?: 'seawater' | 'freshwater' | undefined;
  readonly testPressureMultiplier?: number | undefined;
  readonly extrusionGapMm: number; readonly extrusionIndexLimit?: number | undefined;
  readonly casebackScrewCount?: number | undefined; readonly casebackScrewNominalDiaMm?: number | undefined;
  readonly nutFactorK?: number | undefined; readonly internalDryTestBar?: number | undefined;
  readonly dynamicFrictionCoeff?: number | undefined;
}

export interface WatchCaseORingGlandResult {
  readonly orientation: ORingGlandOrientation; readonly elastomerId: ElastomerCompoundId;
  readonly caseAlloyId: WatchCaseAlloyId; readonly sourceTag: SealingSourceTag; readonly disclaimer: string;
  readonly circumferentialStretchFraction: number; readonly effectiveCordDiameterMm: number;
  readonly incompressibleCordDiameterMm: number; readonly naiveSqueezeFraction: number;
  readonly effectiveSqueezeFraction: number; readonly coldEffectiveSqueezeFraction: number;
  readonly ringVolumeAmbientMm3: number; readonly ringVolumeInstalledMm3: number; readonly ringVolumeHotMm3: number;
  readonly glandVolumeAmbientMm3: number; readonly glandVolumeHotMm3: number;
  readonly dryGlandFillFraction: number; readonly hotGlandFillFraction: number;
  readonly elasticModulusMpa: number; readonly shearModulusMpa: number;
  readonly compressionLineLoadNPerMm: number; readonly contactBandWidthMm: number; readonly dryContactStressMpa: number;
  readonly hydrostaticPressureMpa: number; readonly hydrostaticPressureBar: number;
  readonly selfEnergizedContactStressMpa: number; readonly contactSealingMarginMpa: number;
  readonly extrusionLipIndex: number; readonly criticalExtrusionPressureMpa: number; readonly extrusionSafetyFactor: number;
  readonly maxAnalyticalSafeBar: number; readonly analyticalRatingTier: WaterResistanceScreeningTier;
  readonly gasketSeatingForceN: number; readonly internalSeparationForceN: number;
  readonly totalCasebackClampForceN: number; readonly perScrewPreloadN: number;
  readonly perScrewTorqueNmm: number; readonly crownStemDragTorqueNmm: number;
  readonly squeezeStatus: ORingSqueezeStatus; readonly fillStatus: ORingFillStatus;
  readonly coldStatus: ORingColdStatus; readonly extrusionStatus: ORingExtrusionStatus;
  readonly stretchWarning: boolean; readonly stretchCritical: boolean; readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

export interface WatchCaseORingSweepPoint {
  readonly depthM: number; readonly hydrostaticPressureMpa: number;
  readonly contactSealingMarginMpa: number; readonly extrusionSafetyFactor: number; readonly passed: boolean;
}

export interface WatchCaseORingSweepResult {
  readonly baseResult: WatchCaseORingGlandResult;
  readonly samples: readonly WatchCaseORingSweepPoint[];
  readonly maxPassingDepthM: number;
}

const REF_TAG = 'reference-default' as const;
const CITATION_NOTE =
  'Reference-default continuum elastomer properties; TODO-OWNER: verify lot durometer/swell and dry/wet watch-case pressure test.';
const mkElastomer = (
  id: ElastomerCompoundId, label: string, nominalShoreA: number, linearCtePerK: number,
  minServiceTempC: number, maxServiceTempC: number, defaultFluidSwellFraction: number,
): ElastomerCompoundSpec =>
  Object.freeze({
    id, label, nominalShoreA, poissonRatio: 0.495, linearCtePerK,
    minServiceTempC, maxServiceTempC, defaultFluidSwellFraction, sourceTag: REF_TAG, citationNote: CITATION_NOTE,
  });
const mkCaseAlloy = (
  id: WatchCaseAlloyId, label: string, linearCtePerK: number, elasticModulusMpa: number,
): WatchCaseAlloySpec => Object.freeze({ id, label, linearCtePerK, elasticModulusMpa, sourceTag: REF_TAG });

export const ELASTOMER_COMPOUND_CATALOG: Readonly<Record<ElastomerCompoundId, ElastomerCompoundSpec>> = Object.freeze({
  'fkm-70a': mkElastomer('fkm-70a', 'FKM Fluoroelastomer 70 Shore A', 70, 1.6e-4, -20, 200, 0.04),
  'nbr-70a': mkElastomer('nbr-70a', 'NBR Nitrile 70 Shore A', 70, 1.8e-4, -30, 100, 0.06),
  'nbr-60a': mkElastomer('nbr-60a', 'NBR Nitrile 60 Shore A', 60, 1.8e-4, -30, 100, 0.06),
  'epdm-70a': mkElastomer('epdm-70a', 'EPDM Peroxide-Cured 70 Shore A', 70, 1.6e-4, -45, 130, 0.03),
  'silicone-70a': mkElastomer('silicone-70a', 'VMQ Silicone 70 Shore A', 70, 2.5e-4, -55, 200, 0.05),
});

export const WATCH_CASE_ALLOY_CATALOG: Readonly<Record<WatchCaseAlloyId, WatchCaseAlloySpec>> = Object.freeze({
  'steel-316l': mkCaseAlloy('steel-316l', '316L Austenitic Stainless Steel', 1.6e-5, 193_000),
  'titanium-gr5': mkCaseAlloy('titanium-gr5', 'Grade 5 Titanium (Ti-6Al-4V)', 8.6e-6, 114_000),
  'brass-c360': mkCaseAlloy('brass-c360', 'Free-Machining Brass (C360)', 2.05e-5, 97_000),
  'bronze-cusn8': mkCaseAlloy('bronze-cusn8', 'Marine Phosphor Bronze (CuSn8)', 1.8e-5, 115_000),
  'gold-18k': mkCaseAlloy('gold-18k', '18k Case Gold (Au 750)', 1.42e-5, 95_000),
});

const DEFAULT_SWEEP_DEPTHS_M: readonly number[] = Object.freeze([0, 30, 50, 100, 200, 300]);

function assertPos(value: number, label: string, code: HorologySealingErrorCode): void {
  if (!Number.isFinite(value) || value <= 0) throw new HorologySealingError(code, `${label} (${String(value)}) must be finite and > 0.`);
}

function assertNonNeg(value: number, label: string, code: HorologySealingErrorCode): void {
  if (!Number.isFinite(value) || value < 0) throw new HorologySealingError(code, `${label} (${String(value)}) must be finite and >= 0.`);
}

function fmtNum(value: number, decimals: number): string {
  return Number.isFinite(value) ? value.toFixed(decimals) : 'Infinity';
}

/** Gent (1958) classical continuum relation mapping Shore A hardness to Young's modulus (MPa). */
export function computeGentYoungsModulusMpa(shoreA: number): number {
  if (!Number.isFinite(shoreA) || shoreA < 20 || shoreA > 95) {
    throw new HorologySealingError('INVALID_ELASTOMER_PARAMS', `shoreA (${String(shoreA)}) must be finite and within [20, 95].`);
  }
  return (0.0981 * (56 + 7.62336 * shoreA)) / (0.137505 * (254 - 2.54 * shoreA));
}

/** Hydrostatic head pressure deltaP = k_test * rho * g_0 * H / 1e6 (MPa). */
export function computeHydrostaticPressureMpa(
  depthM: number,
  fluidKind: 'seawater' | 'freshwater' = 'seawater',
  testPressureMultiplier = 1.0,
): number {
  assertNonNeg(depthM, 'depthM', 'INVALID_HYDROSTATIC_PARAMS');
  if (fluidKind !== 'seawater' && fluidKind !== 'freshwater') {
    throw new HorologySealingError('INVALID_HYDROSTATIC_PARAMS', `Unknown fluidKind "${String(fluidKind)}".`);
  }
  if (!Number.isFinite(testPressureMultiplier) || testPressureMultiplier < 1.0) {
    throw new HorologySealingError('INVALID_HYDROSTATIC_PARAMS', `testPressureMultiplier (${String(testPressureMultiplier)}) must be >= 1.0.`);
  }
  const rho = fluidKind === 'seawater' ? SEAWATER_DENSITY_KG_PER_M3 : FRESHWATER_DENSITY_KG_PER_M3;
  return (testPressureMultiplier * rho * STANDARD_GRAVITY_M_PER_S2 * depthM) / 1e6;
}

/** Classify analytical bar capacity into watch-case pre-screening tiers (decoupled from target depth). */
export function classifyWaterResistanceScreeningTier(
  maxAnalyticalSafeBar: number,
  gatesPassed: boolean,
): WaterResistanceScreeningTier {
  if (!gatesPassed || !Number.isFinite(maxAnalyticalSafeBar) || maxAnalyticalSafeBar < 3) return 'unrated';
  if (maxAnalyticalSafeBar < 5) return '3-atm-30m';
  if (maxAnalyticalSafeBar < 10) return '5-atm-50m';
  if (maxAnalyticalSafeBar < 20) return '10-atm-100m';
  if (maxAnalyticalSafeBar < 30) return '20-atm-200m';
  return '30-atm-300m-plus';
}

/** Deterministic K-08 3x byte-identical LF-only zero-timestamp Markdown sheet for EQ-HORO-012. */
export function renderCaseORingGlandMarkdown(
  result: Omit<WatchCaseORingGlandResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string {
  const lines: string[] = [
    '# SJ Cad Watch-Case O-Ring Gland Analysis (`EQ-HORO-012`)',
    '',
    `> ${result.disclaimer}`,
    '',
    `- **Orientation:** \`${result.orientation}\` | **Elastomer:** \`${result.elastomerId}\` | **Case Alloy:** \`${result.caseAlloyId}\` | **Provenance:** \`${result.sourceTag}\``,
    `- **Overall Status:** ${result.passed ? 'PASS' : 'FAIL'} | **Analytical Screening Tier:** \`${result.analyticalRatingTier}\` (max safe ${fmtNum(result.maxAnalyticalSafeBar, 2)} bar)`,
    '',
    '| Parameter | Value | Status / Notes |',
    '| :--- | ---: | :--- |',
    `| Circumferential Stretch | ${(result.circumferentialStretchFraction * 100).toFixed(3)} % | warn=${String(result.stretchWarning)}, crit=${String(result.stretchCritical)} |`,
    `| Effective Cord Diameter (d_eff / d_incomp) | ${result.effectiveCordDiameterMm.toFixed(6)} mm | incomp ${result.incompressibleCordDiameterMm.toFixed(6)} mm |`,
    `| Squeeze (Effective / Naive / Cold) | ${(result.effectiveSqueezeFraction * 100).toFixed(3)} % | naive ${(result.naiveSqueezeFraction * 100).toFixed(3)} %, cold ${(result.coldEffectiveSqueezeFraction * 100).toFixed(3)} % (\`${result.squeezeStatus}\` / \`${result.coldStatus}\`) |`,
    `| Gland Fill (Dry / Hot) | ${(result.hotGlandFillFraction * 100).toFixed(3)} % | dry ${(result.dryGlandFillFraction * 100).toFixed(3)} % (\`${result.fillStatus}\`) |`,
    `| Gent Modulus (E / G) | ${result.elasticModulusMpa.toFixed(4)} MPa | G = ${result.shearModulusMpa.toFixed(4)} MPa |`,
    `| Hertzian Contact (p_c0 / width) | ${result.dryContactStressMpa.toFixed(4)} MPa | width ${result.contactBandWidthMm.toFixed(4)} mm, f_line ${result.compressionLineLoadNPerMm.toFixed(4)} N/mm |`,
    `| Hydrostatic Head & Margin | ${result.hydrostaticPressureMpa.toFixed(4)} MPa (${result.hydrostaticPressureBar.toFixed(2)} bar) | margin ${result.contactSealingMarginMpa.toFixed(4)} MPa |`,
    `| Extrusion (SF_ext / P_crit) | ${fmtNum(result.extrusionSafetyFactor, 4)} | P_crit ${result.criticalExtrusionPressureMpa.toFixed(4)} MPa, Pi ${result.extrusionLipIndex.toFixed(4)} (\`${result.extrusionStatus}\`) |`,
    `| Caseback Clamp / Screw Torque | ${result.totalCasebackClampForceN.toFixed(3)} N | ${result.perScrewPreloadN.toFixed(3)} N/screw, ${result.perScrewTorqueNmm.toFixed(3)} N·mm |`,
    `| Crown-Stem Rotational Drag | ${result.crownStemDragTorqueNmm.toFixed(4)} N·mm | dynamic seal drag |`,
    '',
    '### Warnings',
    '',
    ...(result.warnings.length === 0 ? ['- None'] : result.warnings.map((w) => `- ${w}`)),
  ];
  return `${lines.join('\n')}\n`;
}

/** Deterministic K-08 3x byte-identical JSON report for EQ-HORO-012. */
export function serializeCaseORingGlandJson(
  result: Omit<WatchCaseORingGlandResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string {
  return JSON.stringify(result, null, 2);
}

/** Analyze watch-case O-ring gland squeeze, thermal/swell fill, Hertzian contact & extrusion (`EQ-HORO-012`). */
export function analyzeWatchCaseORingGland(input: WatchCaseORingGlandInput): WatchCaseORingGlandResult {
  if (input.orientation !== 'axial-caseback' && input.orientation !== 'radial-crown-stem' && input.orientation !== 'radial-crystal') {
    throw new HorologySealingError('INVALID_GLAND_PARAMS', `Unknown orientation "${String(input.orientation)}".`);
  }
  const elastomer = ELASTOMER_COMPOUND_CATALOG[input.elastomerId];
  if (elastomer === undefined) throw new HorologySealingError('INVALID_ELASTOMER_PARAMS', `Unknown elastomerId "${String(input.elastomerId)}".`);
  const caseAlloy = WATCH_CASE_ALLOY_CATALOG[input.caseAlloyId];
  if (caseAlloy === undefined) throw new HorologySealingError('INVALID_GLAND_PARAMS', `Unknown caseAlloyId "${String(input.caseAlloyId)}".`);

  assertPos(input.cordDiameterMm, 'cordDiameterMm', 'INVALID_ORING_GEOMETRY');
  assertPos(input.ringInnerDiameterMm, 'ringInnerDiameterMm', 'INVALID_ORING_GEOMETRY');
  assertPos(input.installedInnerDiameterMm, 'installedInnerDiameterMm', 'INVALID_ORING_GEOMETRY');
  assertPos(input.glandDepthMm, 'glandDepthMm', 'INVALID_GLAND_PARAMS');
  assertPos(input.glandWidthMm, 'glandWidthMm', 'INVALID_GLAND_PARAMS');

  const cornerFilletRadiusMm = input.cornerFilletRadiusMm ?? 0;
  assertNonNeg(cornerFilletRadiusMm, 'cornerFilletRadiusMm', 'INVALID_GLAND_PARAMS');
  if (2 * cornerFilletRadiusMm >= Math.min(input.glandWidthMm, input.glandDepthMm)) {
    throw new HorologySealingError('INVALID_GLAND_PARAMS', 'cornerFilletRadiusMm violates 2*r_f < min(glandWidthMm, glandDepthMm).');
  }

  const circumferentialStretchFraction = (input.installedInnerDiameterMm - input.ringInnerDiameterMm) / input.ringInnerDiameterMm;
  if (circumferentialStretchFraction < -0.03 - 1e-12 || circumferentialStretchFraction > 0.35 + 1e-12) {
    throw new HorologySealingError('INVALID_STRETCH_RANGE', `Stretch (${(circumferentialStretchFraction * 100).toFixed(2)}%) must be within [-3%, 35%].`);
  }

  const nu = input.measuredPoissonRatio ?? elastomer.poissonRatio;
  if (!Number.isFinite(nu) || nu <= 0 || nu > 0.5) {
    throw new HorologySealingError('INVALID_ELASTOMER_PARAMS', `poissonRatio (${String(nu)}) must be in (0, 0.5].`);
  }
  const shoreA = input.measuredShoreA ?? elastomer.nominalShoreA;
  const elasticModulusMpa = input.measuredElasticModulusMpa ?? computeGentYoungsModulusMpa(shoreA);
  assertPos(elasticModulusMpa, 'elasticModulusMpa', 'INVALID_ELASTOMER_PARAMS');

  const fluidSwell = input.measuredFluidSwellFraction ?? elastomer.defaultFluidSwellFraction;
  if (!Number.isFinite(fluidSwell) || fluidSwell < 0 || fluidSwell > 1.0) {
    throw new HorologySealingError('INVALID_ELASTOMER_PARAMS', `fluidSwellFraction (${String(fluidSwell)}) must be in [0, 1].`);
  }

  const hotServiceTempC = input.hotServiceTempC ?? 60;
  const coldServiceTempC = input.coldServiceTempC ?? -10;
  if (!Number.isFinite(hotServiceTempC) || !Number.isFinite(coldServiceTempC) || coldServiceTempC > hotServiceTempC) {
    throw new HorologySealingError('INVALID_ELASTOMER_PARAMS', 'Temperatures must be finite with coldServiceTempC <= hotServiceTempC.');
  }

  assertPos(input.extrusionGapMm, 'extrusionGapMm', 'INVALID_HYDROSTATIC_PARAMS');
  const extrusionIndexLimit = input.extrusionIndexLimit ?? DEFAULT_EXTRUSION_LIP_INDEX_LIMIT;
  assertPos(extrusionIndexLimit, 'extrusionIndexLimit', 'INVALID_HYDROSTATIC_PARAMS');

  const casebackScrewCount = input.casebackScrewCount ?? 6;
  if (!Number.isInteger(casebackScrewCount) || casebackScrewCount < 1) {
    throw new HorologySealingError('INVALID_GLAND_PARAMS', `casebackScrewCount (${String(casebackScrewCount)}) must be an integer >= 1.`);
  }
  const casebackScrewNominalDiaMm = input.casebackScrewNominalDiaMm ?? 1.2;
  assertPos(casebackScrewNominalDiaMm, 'casebackScrewNominalDiaMm', 'INVALID_GLAND_PARAMS');
  const nutFactorK = input.nutFactorK ?? 0.2;
  assertPos(nutFactorK, 'nutFactorK', 'INVALID_GLAND_PARAMS');
  const internalDryTestBar = input.internalDryTestBar ?? 5.0;
  assertNonNeg(internalDryTestBar, 'internalDryTestBar', 'INVALID_HYDROSTATIC_PARAMS');
  const dynamicFrictionCoeff = input.dynamicFrictionCoeff ?? 0.18;
  assertNonNeg(dynamicFrictionCoeff, 'dynamicFrictionCoeff', 'INVALID_ELASTOMER_PARAMS');

  const sourceTag: SealingSourceTag =
    input.measuredShoreA !== undefined || input.measuredElasticModulusMpa !== undefined ||
    input.measuredPoissonRatio !== undefined || input.measuredFluidSwellFraction !== undefined
      ? 'owner-measured' : 'reference-default';

  const stretchFactor = 1 + circumferentialStretchFraction;
  const effectiveCordDiameterMm = input.cordDiameterMm * Math.pow(stretchFactor, -nu);
  const incompressibleCordDiameterMm = input.cordDiameterMm / Math.sqrt(stretchFactor);
  const naiveSqueezeFraction = (input.cordDiameterMm - input.glandDepthMm) / input.cordDiameterMm;
  const effectiveSqueezeFraction = (effectiveCordDiameterMm - input.glandDepthMm) / effectiveCordDiameterMm;

  const ringVolumeAmbientMm3 =
    ((Math.PI * Math.PI) / 4) * input.cordDiameterMm * input.cordDiameterMm * (input.ringInnerDiameterMm + input.cordDiameterMm);
  const ringVolumeInstalledMm3 = ringVolumeAmbientMm3 * Math.pow(stretchFactor, 1 - 2 * nu);
  const deltaTHot = hotServiceTempC - REFERENCE_AMBIENT_TEMP_C;
  const ringVolumeHotMm3 = ringVolumeInstalledMm3 * (1 + 3 * elastomer.linearCtePerK * deltaTHot + fluidSwell);

  const glandArea0 = input.glandWidthMm * input.glandDepthMm - (2 - Math.PI / 2) * cornerFilletRadiusMm * cornerFilletRadiusMm;
  const glandMeanDiaMm =
    input.orientation === 'axial-caseback'
      ? input.installedInnerDiameterMm + input.glandWidthMm
      : input.installedInnerDiameterMm + input.glandDepthMm;
  const glandVolumeAmbientMm3 = Math.PI * glandMeanDiaMm * glandArea0;
  const glandVolumeHotMm3 = glandVolumeAmbientMm3 * (1 + 3 * caseAlloy.linearCtePerK * deltaTHot);
  const dryGlandFillFraction = ringVolumeInstalledMm3 / glandVolumeAmbientMm3;
  const hotGlandFillFraction = ringVolumeHotMm3 / glandVolumeHotMm3;

  const deltaTCold = coldServiceTempC - REFERENCE_AMBIENT_TEMP_C;
  const coldCordDia = effectiveCordDiameterMm * (1 + elastomer.linearCtePerK * deltaTCold);
  const coldGlandDepth = input.glandDepthMm * (1 + caseAlloy.linearCtePerK * deltaTCold);
  const coldEffectiveSqueezeFraction = (coldCordDia - coldGlandDepth) / coldCordDia;

  const isDynamic = input.orientation === 'radial-crown-stem';
  const minSqueeze = isDynamic ? 0.08 : 0.15;
  const maxSqueeze = isDynamic ? 0.18 : 0.3;
  const squeezeStatus: ORingSqueezeStatus =
    effectiveSqueezeFraction <= 0 ? 'no-contact-leak'
      : effectiveSqueezeFraction < minSqueeze ? 'under-squeezed'
        : effectiveSqueezeFraction > maxSqueeze ? 'over-squeezed' : 'ok';
  const fillStatus: ORingFillStatus =
    hotGlandFillFraction >= 1.0 ? 'hydraulic-lock-collision'
      : hotGlandFillFraction > 0.9 ? 'severe-overfill-above-90pct'
        : hotGlandFillFraction > 0.85 ? 'overfill-above-85pct' : 'ok';
  const belowTmin = coldServiceTempC < elastomer.minServiceTempC;
  const lowColdSqueeze = coldEffectiveSqueezeFraction < minSqueeze;
  const coldStatus: ORingColdStatus =
    belowTmin && lowColdSqueeze ? 'below-elastomer-tmin-and-low-squeeze'
      : belowTmin ? 'below-elastomer-tmin'
        : lowColdSqueeze ? 'low-cold-squeeze' : 'ok';
  const stretchWarning = circumferentialStretchFraction > 0.05;
  const stretchCritical = circumferentialStretchFraction > 0.08;

  const shearModulusMpa = elasticModulusMpa / (2 * (1 + nu));
  let compressionLineLoadNPerMm = 0;
  let contactBandWidthMm = 0;
  let dryContactStressMpa = 0;
  if (effectiveSqueezeFraction > 0) {
    compressionLineLoadNPerMm =
      elasticModulusMpa * effectiveCordDiameterMm * (1.25 * Math.pow(effectiveSqueezeFraction, 1.5) + 50 * Math.pow(effectiveSqueezeFraction, 6));
    const halfContactWidthMm = Math.sqrt((2 * compressionLineLoadNPerMm * effectiveCordDiameterMm * (1 - nu * nu)) / (Math.PI * elasticModulusMpa));
    contactBandWidthMm = 2 * halfContactWidthMm;
    dryContactStressMpa = (2 * compressionLineLoadNPerMm) / (Math.PI * halfContactWidthMm);
  }

  const hydrostaticPressureMpa = computeHydrostaticPressureMpa(input.targetDepthM, input.fluidKind ?? 'seawater', input.testPressureMultiplier ?? 1.0);
  const hydrostaticPressureBar = hydrostaticPressureMpa * 10;
  const selfEnergizedContactStressMpa =
    dryContactStressMpa > 0 ? dryContactStressMpa + (nu / (1 - nu)) * hydrostaticPressureMpa : 0;
  const contactSealingMarginMpa = selfEnergizedContactStressMpa - hydrostaticPressureMpa;

  const extrusionLipIndex = (hydrostaticPressureMpa / elasticModulusMpa) * (input.extrusionGapMm / effectiveCordDiameterMm);
  const criticalExtrusionPressureMpa = extrusionIndexLimit * elasticModulusMpa * (effectiveCordDiameterMm / input.extrusionGapMm);
  const extrusionSafetyFactor = hydrostaticPressureMpa === 0 ? Number.POSITIVE_INFINITY : criticalExtrusionPressureMpa / hydrostaticPressureMpa;
  const extrusionStatus: ORingExtrusionStatus =
    extrusionSafetyFactor < 1.0 ? 'extrusion-blowout-fail'
      : extrusionSafetyFactor < 1.5 ? 'warning-low-margin' : 'ok';

  let maxAnalyticalSafeBar = 0;
  if (effectiveSqueezeFraction > 0 && dryContactStressMpa > 0) {
    const contactLimitMpa = nu >= 0.5 - 1e-12 ? Number.POSITIVE_INFINITY : (dryContactStressMpa * (1 - nu)) / (1 - 2 * nu);
    maxAnalyticalSafeBar = Math.min(criticalExtrusionPressureMpa / 1.5, contactLimitMpa) * 10;
  }

  const geometricGatesPassed = squeezeStatus === 'ok' && fillStatus === 'ok' && coldStatus === 'ok' && !stretchCritical && dryContactStressMpa > 0;
  const analyticalRatingTier = classifyWaterResistanceScreeningTier(maxAnalyticalSafeBar, geometricGatesPassed);
  const passed = geometricGatesPassed && extrusionStatus === 'ok' && contactSealingMarginMpa > 0;

  const seatingMeanDiaMm = input.installedInnerDiameterMm + effectiveCordDiameterMm;
  const gasketSeatingForceN = compressionLineLoadNPerMm * Math.PI * seatingMeanDiaMm;
  const internalSeparationForceN = internalDryTestBar * 0.1 * (Math.PI / 4) * seatingMeanDiaMm * seatingMeanDiaMm;
  const totalCasebackClampForceN = gasketSeatingForceN + internalSeparationForceN;
  const perScrewPreloadN = totalCasebackClampForceN / casebackScrewCount;
  const perScrewTorqueNmm = nutFactorK * casebackScrewNominalDiaMm * perScrewPreloadN;
  const crownStemDragTorqueNmm =
    dynamicFrictionCoeff * (compressionLineLoadNPerMm * Math.PI * input.installedInnerDiameterMm) * (input.installedInnerDiameterMm / 2);

  const warnings: string[] = [];
  if (squeezeStatus !== 'ok') warnings.push(`Squeeze gate failed (${squeezeStatus}): effective ${(effectiveSqueezeFraction * 100).toFixed(2)}% vs [${(minSqueeze * 100).toFixed(0)}%, ${(maxSqueeze * 100).toFixed(0)}%].`);
  if (stretchCritical) warnings.push(`Critical circumferential stretch (${(circumferentialStretchFraction * 100).toFixed(2)}% > 8%).`);
  else if (stretchWarning) warnings.push(`Elevated circumferential stretch (${(circumferentialStretchFraction * 100).toFixed(2)}% > 5%).`);
  if (fillStatus !== 'ok') warnings.push(`Hot thermal+swell gland overfill (${fillStatus}): ${(hotGlandFillFraction * 100).toFixed(2)}% > 85%.`);
  if (coldStatus !== 'ok') warnings.push(`Cold service warning (${coldStatus}): T_cold=${coldServiceTempC.toFixed(1)} C, cold squeeze ${(coldEffectiveSqueezeFraction * 100).toFixed(2)}%.`);
  if (extrusionStatus !== 'ok') warnings.push(`Extrusion margin violation (${extrusionStatus}): SF_ext=${fmtNum(extrusionSafetyFactor, 3)}, P_crit=${criticalExtrusionPressureMpa.toFixed(3)} MPa.`);
  if (contactSealingMarginMpa <= 0) warnings.push(`Non-positive self-energized contact margin (${contactSealingMarginMpa.toFixed(4)} MPa).`);

  const core: Omit<WatchCaseORingGlandResult, 'calculationSheetMarkdown' | 'reportJson'> = {
    orientation: input.orientation, elastomerId: input.elastomerId, caseAlloyId: input.caseAlloyId,
    sourceTag, disclaimer: CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
    circumferentialStretchFraction, effectiveCordDiameterMm, incompressibleCordDiameterMm,
    naiveSqueezeFraction, effectiveSqueezeFraction, coldEffectiveSqueezeFraction,
    ringVolumeAmbientMm3, ringVolumeInstalledMm3, ringVolumeHotMm3, glandVolumeAmbientMm3, glandVolumeHotMm3,
    dryGlandFillFraction, hotGlandFillFraction, elasticModulusMpa, shearModulusMpa,
    compressionLineLoadNPerMm, contactBandWidthMm, dryContactStressMpa,
    hydrostaticPressureMpa, hydrostaticPressureBar, selfEnergizedContactStressMpa, contactSealingMarginMpa,
    extrusionLipIndex, criticalExtrusionPressureMpa, extrusionSafetyFactor,
    maxAnalyticalSafeBar, analyticalRatingTier,
    gasketSeatingForceN, internalSeparationForceN, totalCasebackClampForceN,
    perScrewPreloadN, perScrewTorqueNmm, crownStemDragTorqueNmm,
    squeezeStatus, fillStatus, coldStatus, extrusionStatus,
    stretchWarning, stretchCritical, passed, warnings: Object.freeze(warnings),
  };

  return { ...core, calculationSheetMarkdown: renderCaseORingGlandMarkdown(core), reportJson: serializeCaseORingGlandJson(core) };
}

/** Evaluate watch-case O-ring sealing margin across a depth sweep (default [0, 30, 50, 100, 200, 300] m). */
export function evaluateWatchCaseORingDepthSweep(
  input: WatchCaseORingGlandInput,
  depthsM: readonly number[] = DEFAULT_SWEEP_DEPTHS_M,
): WatchCaseORingSweepResult {
  if (depthsM.length === 0) throw new HorologySealingError('INVALID_HYDROSTATIC_PARAMS', 'depthsM must contain at least one depth value.');
  const baseResult = analyzeWatchCaseORingGland(input);
  const samples: WatchCaseORingSweepPoint[] = [];
  let maxPassingDepthM = 0;
  for (const depthM of depthsM) {
    assertNonNeg(depthM, 'depthM', 'INVALID_HYDROSTATIC_PARAMS');
    const step = analyzeWatchCaseORingGland({ ...input, targetDepthM: depthM });
    samples.push({
      depthM, hydrostaticPressureMpa: step.hydrostaticPressureMpa,
      contactSealingMarginMpa: step.contactSealingMarginMpa,
      extrusionSafetyFactor: step.extrusionSafetyFactor, passed: step.passed,
    });
    if (step.passed && depthM > maxPassingDepthM) maxPassingDepthM = depthM;
  }
  return { baseResult, samples: Object.freeze(samples), maxPassingDepthM };
}
