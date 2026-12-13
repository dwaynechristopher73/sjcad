/**
 * Bolted-Joint Preload/Fatigue/Stripping & Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`, Wave 27 Option B).
 * Pure IEEE-754 TypeScript (`mm`, `N`, `MPa`, `N*m`, `rad`, `machining` profile):
 * `Trap M7`–`M9` + Hamilton Reconciliations #2 & #3 + K-08 3x deterministic Markdown & JSON sheets.
 */

import { MechanismError, type MechanismSourceTag } from './planar-kinematics.js';

export type BoltPropertyClassId = '4.6' | '8.8' | '10.9' | '12.9' | 'A2-70' | 'A4-80';
export type BoltLubricationPresetId =
  | 'dry-black-oxide' | 'zinc-plated-dry' | 'oiled-steel'
  | 'moly-anti-seize' | 'waxed-ptfe' | 'stainless-dry-galling-risk';
export type ClampedMemberMaterialId =
  | 'steel-1018' | 'steel-4140' | 'cast-iron-class30' | 'aluminum-6061-t6' | 'brass-c36000';
export type ShaftMaterialId =
  | 'steel-1045-cd' | 'steel-4140-ht' | 'stainless-304' | 'aluminum-6061-t6' | 'bronze-c93200';

export interface BoltPropertyClassSpec {
  readonly id: BoltPropertyClassId; readonly label: string;
  readonly proofStrengthMpa: number; readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number; readonly enduranceLimitMpa: number;
  readonly elasticModulusMpa: number; readonly sourceTag: 'reference-default';
}

export interface BoltLubricationPreset {
  readonly id: BoltLubricationPresetId; readonly label: string;
  readonly nutFactorK: number; readonly gallingWarning: boolean; readonly sourceTag: 'reference-default';
}

export interface ClampedMemberMaterialSpec {
  readonly id: ClampedMemberMaterialId; readonly label: string;
  readonly elasticModulusMpa: number; readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number; readonly sourceTag: 'reference-default';
}

export interface ClampedLayerSpec { readonly thicknessMm: number; readonly elasticModulusMpa: number; }

export interface BoltedJointInput {
  readonly nominalDiameterMm: number; readonly pitchMm: number;
  readonly propertyClass: BoltPropertyClassId; readonly gripLengthMm: number;
  readonly unthreadedGripLengthMm?: number | undefined;
  readonly washerBearingDiameterMm?: number | undefined;
  readonly memberMaterial: ClampedMemberMaterialId;
  readonly clampedLayers?: readonly ClampedLayerSpec[] | undefined;
  readonly preloadFractionOfProof?: number | undefined;
  readonly lubrication: BoltLubricationPresetId;
  readonly appliedTorqueNm?: number | undefined;
  readonly externalTensileLoadN: number;
  readonly tappedHostMaterial?: ClampedMemberMaterialId | undefined;
  readonly threadEngagementLengthMm?: number | undefined;
}

export interface BoltedJointResult {
  readonly tensileStressAreaMm2: number; readonly nominalShankAreaMm2: number;
  readonly boltStiffnessNPerMm: number; readonly memberStiffnessNPerMm: number; readonly jointStiffnessFactorC: number;
  readonly proofLoadN: number; readonly targetPreloadN: number; readonly actualPreloadN: number; readonly proofUtilizationPct: number;
  readonly recommendedTorqueNm: number; readonly appliedTorqueNm: number; readonly drySpecTorqueNm: number;
  readonly boltTensionUnderLoadN: number; readonly remainingClampForceN: number;
  readonly separationSafetyFactorN0: number; readonly proofSafetyFactorNp: number; readonly overloadFactorNl: number;
  readonly preloadStressMpa: number; readonly alternatingStressMpa: number; readonly meanStressMpa: number;
  readonly goodmanFatigueFactor: number; readonly soderbergFatigueFactor: number;
  readonly minThreadEngagementMm: number | null; readonly threadStrippingSafetyFactor: number | null;
  readonly preloadStatus: 'ok' | 'over-yield-trap' | 'under-preloaded';
  readonly separationStatus: 'clamped' | 'joint-separated';
  readonly threadStripStatus: 'not-applicable' | 'ok' | 'stripping-risk';
  readonly passed: boolean; readonly sourceTag: MechanismSourceTag; readonly warnings: readonly string[];
}

export interface ParallelKeySpec {
  readonly minShaftDiaMm: number; readonly maxShaftDiaMm: number;
  readonly widthBMm: number; readonly heightHMm: number;
  readonly shaftGrooveDepthT1Mm: number; readonly hubGrooveDepthT2Mm: number;
  readonly sourceTag: 'reference-default';
}

export interface ShaftMaterialSpec {
  readonly id: ShaftMaterialId; readonly label: string;
  readonly shearModulusMpa: number; readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number; readonly sourceTag: 'reference-default';
}

export interface ShaftKeywayInput {
  readonly outerDiameterMm: number; readonly innerDiameterMm?: number | undefined;
  readonly unsupportedLengthMm: number; readonly torqueNm: number;
  readonly bendingMomentNm?: number | undefined;
  readonly shaftMaterial: ShaftMaterialId;
  readonly hubMaterial?: ClampedMemberMaterialId | undefined;
  readonly keyYieldStrengthMpa?: number | undefined;
  readonly keyEffectiveLengthMm?: number | undefined;
  readonly hasKeyway?: boolean | undefined;
  readonly bendingKf?: number | undefined; readonly torsionKfs?: number | undefined;
  readonly stiffnessTier?: 'precision-0.25-deg-m' | 'general-1.00-deg-m' | undefined;
}

export interface ShaftKeywayResult {
  readonly polarMomentJmm4: number; readonly areaMomentImm4: number;
  readonly nominalTorsionalShearMpa: number; readonly nominalBendingStressMpa: number;
  readonly vonMisesNominalMpa: number; readonly vonMisesKeyseatMpa: number;
  readonly shaftYieldFactorNominal: number; readonly shaftYieldFactorKeyseat: number;
  readonly keywayWeakeningFactorKw: number;
  readonly twistAngleRad: number; readonly twistAngleDeg: number; readonly twistDegPerMeter: number;
  readonly stiffnessLimitDegPerMeter: number; readonly stiffnessStatus: 'ok' | 'exceeds-stiffness-limit';
  readonly keySpec: ParallelKeySpec | null; readonly keyEffectiveLengthMm: number;
  readonly tangentialForceN: number; readonly keyShearStressMpa: number; readonly keyCrushingStressMpa: number;
  readonly keyShearSafetyFactor: number; readonly keyCrushingSafetyFactor: number;
  readonly governingKeyMode: 'crushing' | 'shear' | 'none'; readonly governingCrushingYieldMpa: number;
  readonly passed: boolean; readonly sourceTag: MechanismSourceTag; readonly warnings: readonly string[];
}

export interface MachineryBenchReportInput {
  readonly title: string;
  readonly mode: 'four-bar' | 'crank-slider' | 'radial-cam' | 'bolted-joint-shaft';
  readonly boltedJoint?: BoltedJointResult | undefined;
  readonly shaftKeyway?: ShaftKeywayResult | undefined;
  readonly kinematicsSummaryLines?: readonly string[] | undefined;
}

export interface MachineryBenchReportResult {
  readonly schemaVersion: '1.0.0'; readonly title: string; readonly mode: MachineryBenchReportInput['mode'];
  readonly passed: boolean; readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string; readonly reportJson: string;
}

const TAN_30_DEG = Math.tan(Math.PI / 6), SQRT_3 = Math.sqrt(3), RAD_TO_DEG = 180 / Math.PI, REF_TAG = 'reference-default' as const;
const mkBolt = (id: BoltPropertyClassId, label: string, proofStrengthMpa: number, yieldStrengthMpa: number, ultimateStrengthMpa: number, enduranceLimitMpa: number, elasticModulusMpa: number): BoltPropertyClassSpec =>
  Object.freeze({ id, label, proofStrengthMpa, yieldStrengthMpa, ultimateStrengthMpa, enduranceLimitMpa, elasticModulusMpa, sourceTag: REF_TAG });
const mkLube = (id: BoltLubricationPresetId, label: string, nutFactorK: number, gallingWarning = false): BoltLubricationPreset =>
  Object.freeze({ id, label, nutFactorK, gallingWarning, sourceTag: REF_TAG });
const mkMember = (id: ClampedMemberMaterialId, label: string, elasticModulusMpa: number, yieldStrengthMpa: number, ultimateStrengthMpa: number): ClampedMemberMaterialSpec =>
  Object.freeze({ id, label, elasticModulusMpa, yieldStrengthMpa, ultimateStrengthMpa, sourceTag: REF_TAG });
const mkShaft = (id: ShaftMaterialId, label: string, shearModulusMpa: number, yieldStrengthMpa: number, ultimateStrengthMpa: number): ShaftMaterialSpec =>
  Object.freeze({ id, label, shearModulusMpa, yieldStrengthMpa, ultimateStrengthMpa, sourceTag: REF_TAG });
const mkKey = (minShaftDiaMm: number, maxShaftDiaMm: number, widthBMm: number, heightHMm: number, shaftGrooveDepthT1Mm: number, hubGrooveDepthT2Mm: number): ParallelKeySpec =>
  Object.freeze({ minShaftDiaMm, maxShaftDiaMm, widthBMm, heightHMm, shaftGrooveDepthT1Mm, hubGrooveDepthT2Mm, sourceTag: REF_TAG });

export const BOLT_PROPERTY_CLASS_CATALOG: Readonly<Record<BoltPropertyClassId, BoltPropertyClassSpec>> = Object.freeze({
  '4.6': mkBolt('4.6', 'Class 4.6 (Low-Carbon Metric)', 225, 240, 400, 60, 207000),
  '8.8': mkBolt('8.8', 'Class 8.8 (Medium-Carbon Q&T)', 600, 660, 830, 129, 207000),
  '10.9': mkBolt('10.9', 'Class 10.9 (Alloy Q&T)', 830, 940, 1040, 162, 207000),
  '12.9': mkBolt('12.9', 'Class 12.9 (SHCS Alloy)', 970, 1100, 1220, 190, 207000),
  'A2-70': mkBolt('A2-70', 'A2-70 (304 Stainless)', 450, 450, 700, 105, 193000),
  'A4-80': mkBolt('A4-80', 'A4-80 (316 Stainless)', 600, 600, 800, 120, 193000),
});

export const BOLT_LUBRICATION_CATALOG: Readonly<Record<BoltLubricationPresetId, BoltLubricationPreset>> = Object.freeze({
  'dry-black-oxide': mkLube('dry-black-oxide', 'Dry Black Oxide (K=0.20)', 0.2),
  'zinc-plated-dry': mkLube('zinc-plated-dry', 'Zinc-Plated Dry (K=0.22)', 0.22),
  'oiled-steel': mkLube('oiled-steel', 'Machine-Oiled Steel (K=0.16)', 0.16),
  'moly-anti-seize': mkLube('moly-anti-seize', 'Moly / Anti-Seize (K=0.12)', 0.12),
  'waxed-ptfe': mkLube('waxed-ptfe', 'Waxed / PTFE-Coated (K=0.10)', 0.1),
  'stainless-dry-galling-risk': mkLube('stainless-dry-galling-risk', 'Stainless Dry — Galling Risk (K=0.30)', 0.3, true),
});

export const CLAMPED_MEMBER_MATERIAL_CATALOG: Readonly<Record<ClampedMemberMaterialId, ClampedMemberMaterialSpec>> = Object.freeze({
  'steel-1018': mkMember('steel-1018', '1018 Cold-Drawn Steel', 207000, 370, 440),
  'steel-4140': mkMember('steel-4140', '4140 Heat-Treated Alloy Steel', 207000, 655, 850),
  'cast-iron-class30': mkMember('cast-iron-class30', 'ASTM Class 30 Gray Cast Iron', 100000, 200, 214),
  'aluminum-6061-t6': mkMember('aluminum-6061-t6', '6061-T6 Aluminum Plate / Housing', 68900, 240, 310),
  'brass-c36000': mkMember('brass-c36000', 'C36000 Free-Machining Brass', 97000, 310, 400),
});

export const PARALLEL_KEY_CATALOG: readonly ParallelKeySpec[] = Object.freeze([
  mkKey(6, 8, 2, 2, 1.2, 1.0), mkKey(8, 10, 3, 3, 1.8, 1.4), mkKey(10, 12, 4, 4, 2.5, 1.8),
  mkKey(12, 17, 5, 5, 3.0, 2.3), mkKey(17, 22, 6, 6, 3.5, 2.8), mkKey(22, 30, 8, 7, 4.0, 3.3),
  mkKey(30, 38, 10, 8, 5.0, 3.3), mkKey(38, 44, 12, 8, 5.0, 3.3), mkKey(44, 50, 14, 9, 5.5, 3.8),
  mkKey(50, 58, 16, 10, 6.0, 4.3), mkKey(58, 65, 18, 11, 7.0, 4.4), mkKey(65, 75, 20, 12, 7.5, 4.9),
  mkKey(75, 85, 22, 14, 9.0, 5.4), mkKey(85, 95, 25, 14, 9.0, 5.4), mkKey(95, 110, 28, 16, 10.0, 6.4),
]);

export const SHAFT_MATERIAL_CATALOG: Readonly<Record<ShaftMaterialId, ShaftMaterialSpec>> = Object.freeze({
  'steel-1045-cd': mkShaft('steel-1045-cd', '1045 Cold-Drawn Shafting Steel', 79300, 530, 625),
  'steel-4140-ht': mkShaft('steel-4140-ht', '4140 Heat-Treated Alloy Shaft Steel', 79300, 655, 850),
  'stainless-304': mkShaft('stainless-304', '304 Stainless Shafting', 77200, 215, 505),
  'aluminum-6061-t6': mkShaft('aluminum-6061-t6', '6061-T6 Aluminum Shaft', 26000, 240, 310),
  'bronze-c93200': mkShaft('bronze-c93200', 'C93200 Bearing Bronze', 40000, 125, 240),
});

function assertPos(value: number, code: 'INVALID_BOLTED_JOINT_PARAMS' | 'INVALID_SHAFT_KEYWAY_PARAMS', label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new MechanismError(code, `${label} must be finite and > 0.`);
}

function assertNonNeg(value: number, code: 'INVALID_BOLTED_JOINT_PARAMS' | 'INVALID_SHAFT_KEYWAY_PARAMS', label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new MechanismError(code, `${label} must be finite and >= 0.`);
}

export function computeMetricTensileStressAreaMm2(nominalDiameterMm: number, pitchMm: number): number {
  assertPos(nominalDiameterMm, 'INVALID_BOLTED_JOINT_PARAMS', 'nominalDiameterMm');
  assertPos(pitchMm, 'INVALID_BOLTED_JOINT_PARAMS', 'pitchMm');
  const dEff = nominalDiameterMm - 0.938194 * pitchMm;
  if (dEff <= 0) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', `Pitch ${pitchMm} mm exceeds nominal diameter ${nominalDiameterMm} mm.`);
  return (Math.PI / 4) * dEff * dEff;
}

export function computeFrustumMemberStiffnessNPerMm(
  elasticModulusMpa: number, boltDiameterMm: number, bearingDiameterMm: number, thicknessMm: number,
): number {
  assertPos(elasticModulusMpa, 'INVALID_BOLTED_JOINT_PARAMS', 'elasticModulusMpa');
  assertPos(boltDiameterMm, 'INVALID_BOLTED_JOINT_PARAMS', 'boltDiameterMm');
  assertPos(bearingDiameterMm, 'INVALID_BOLTED_JOINT_PARAMS', 'bearingDiameterMm');
  assertPos(thicknessMm, 'INVALID_BOLTED_JOINT_PARAMS', 'thicknessMm');
  if (bearingDiameterMm <= boltDiameterMm) {
    throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', `bearingDiameterMm (${bearingDiameterMm}) must be > boltDiameterMm (${boltDiameterMm}).`);
  }
  const t2 = 2 * thicknessMm * TAN_30_DEG;
  const num = (t2 + bearingDiameterMm - boltDiameterMm) * (bearingDiameterMm + boltDiameterMm);
  const den = (t2 + bearingDiameterMm + boltDiameterMm) * (bearingDiameterMm - boltDiameterMm);
  return (Math.PI * elasticModulusMpa * boltDiameterMm * TAN_30_DEG) / Math.log(num / den);
}

function computeMultiLayerMemberStiffnessNPerMm(
  layers: readonly ClampedLayerSpec[], boltDiameterMm: number, bearingDiameterMm: number,
): { readonly totalGripMm: number; readonly memberStiffnessNPerMm: number } {
  let totalGripMm = 0;
  for (const layer of layers) {
    assertPos(layer.thicknessMm, 'INVALID_BOLTED_JOINT_PARAMS', 'clampedLayer.thicknessMm');
    assertPos(layer.elasticModulusMpa, 'INVALID_BOLTED_JOINT_PARAMS', 'clampedLayer.elasticModulusMpa');
    totalGripMm += layer.thicknessMm;
  }
  const mid = totalGripMm * 0.5;
  let invKm = 0, z = 0;
  for (const layer of layers) {
    const zNext = z + layer.thicknessMm;
    if (z < mid && zNext > mid) {
      invKm += 1 / computeFrustumMemberStiffnessNPerMm(layer.elasticModulusMpa, boltDiameterMm, bearingDiameterMm + 2 * z * TAN_30_DEG, mid - z);
      invKm += 1 / computeFrustumMemberStiffnessNPerMm(layer.elasticModulusMpa, boltDiameterMm, bearingDiameterMm + 2 * (totalGripMm - zNext) * TAN_30_DEG, zNext - mid);
    } else {
      invKm += 1 / computeFrustumMemberStiffnessNPerMm(layer.elasticModulusMpa, boltDiameterMm, bearingDiameterMm + 2 * (zNext <= mid ? z : totalGripMm - zNext) * TAN_30_DEG, layer.thicknessMm);
    }
    z = zNext;
  }
  return { totalGripMm, memberStiffnessNPerMm: 1 / invKm };
}

export function evaluateBoltedJoint(input: BoltedJointInput): BoltedJointResult {
  const boltClass = BOLT_PROPERTY_CLASS_CATALOG[input.propertyClass];
  const lube = BOLT_LUBRICATION_CATALOG[input.lubrication];
  const memberMat = CLAMPED_MEMBER_MATERIAL_CATALOG[input.memberMaterial];
  if (!boltClass || !lube || !memberMat) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', 'Unknown bolt class, lubrication, or member material.');
  const d = input.nominalDiameterMm, tensileStressAreaMm2 = computeMetricTensileStressAreaMm2(d, input.pitchMm);
  assertNonNeg(input.externalTensileLoadN, 'INVALID_BOLTED_JOINT_PARAMS', 'externalTensileLoadN');
  const washerDia = input.washerBearingDiameterMm ?? 1.5 * d;
  if (!Number.isFinite(washerDia) || washerDia <= d) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', 'washerBearingDiameterMm must exceed nominalDiameterMm.');

  let totalGripMm: number, memberStiffnessNPerMm: number;
  if (input.clampedLayers !== undefined && input.clampedLayers.length > 0) {
    ({ totalGripMm, memberStiffnessNPerMm } = computeMultiLayerMemberStiffnessNPerMm(input.clampedLayers, d, washerDia));
  } else {
    assertPos(input.gripLengthMm, 'INVALID_BOLTED_JOINT_PARAMS', 'gripLengthMm');
    totalGripMm = input.gripLengthMm;
    // Binding Hamilton Reconciliation #2: two back-to-back frusta in series
    memberStiffnessNPerMm = computeFrustumMemberStiffnessNPerMm(memberMat.elasticModulusMpa, d, washerDia, totalGripMm * 0.5) * 0.5;
  }
  const ld = input.unthreadedGripLengthMm ?? totalGripMm * 0.5;
  if (!Number.isFinite(ld) || ld < 0 || ld > totalGripMm) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', 'unthreadedGripLengthMm must be in [0, gripLengthMm].');
  const preloadFrac = input.preloadFractionOfProof ?? 0.75;
  if (!Number.isFinite(preloadFrac) || preloadFrac <= 0 || preloadFrac > 1) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', 'preloadFractionOfProof must be in (0, 1].');

  const nominalShankAreaMm2 = (Math.PI / 4) * d * d;
  const boltStiffnessNPerMm =
    (nominalShankAreaMm2 * tensileStressAreaMm2 * boltClass.elasticModulusMpa) /
    (nominalShankAreaMm2 * (totalGripMm - ld) + tensileStressAreaMm2 * ld);
  const jointStiffnessFactorC = boltStiffnessNPerMm / (boltStiffnessNPerMm + memberStiffnessNPerMm);

  const proofLoadN = boltClass.proofStrengthMpa * tensileStressAreaMm2;
  const targetPreloadN = preloadFrac * proofLoadN;
  const recommendedTorqueNm = (lube.nutFactorK * targetPreloadN * d) / 1000;
  const drySpecTorqueNm = (BOLT_LUBRICATION_CATALOG['dry-black-oxide'].nutFactorK * targetPreloadN * d) / 1000;
  let appliedTorqueNm = recommendedTorqueNm, actualPreloadN = targetPreloadN;
  if (input.appliedTorqueNm !== undefined) {
    assertPos(input.appliedTorqueNm, 'INVALID_BOLTED_JOINT_PARAMS', 'appliedTorqueNm');
    appliedTorqueNm = input.appliedTorqueNm;
    actualPreloadN = (appliedTorqueNm * 1000) / (lube.nutFactorK * d);
  }
  const proofUtilizationPct = (actualPreloadN / proofLoadN) * 100;
  const pLoad = input.externalTensileLoadN;
  const boltTensionUnderLoadN = actualPreloadN + jointStiffnessFactorC * pLoad;
  const remainingClampForceN = actualPreloadN - (1 - jointStiffnessFactorC) * pLoad;
  const proofSafetyFactorNp = proofLoadN / boltTensionUnderLoadN;
  const preloadStressMpa = actualPreloadN / tensileStressAreaMm2;
  const alternatingStressMpa = (jointStiffnessFactorC * pLoad) / (2 * tensileStressAreaMm2);
  const meanStressMpa = preloadStressMpa + alternatingStressMpa;

  // Binding Hamilton Reconciliation #2: P === 0 safe guard & non-negative Goodman/Soderberg clamp
  const separationSafetyFactorN0 = pLoad === 0 ? Number.POSITIVE_INFINITY : actualPreloadN / ((1 - jointStiffnessFactorC) * pLoad);
  const overloadFactorNl = pLoad === 0
    ? (actualPreloadN >= proofLoadN ? 0 : Number.POSITIVE_INFINITY)
    : Math.max(0, (proofLoadN - actualPreloadN) / (jointStiffnessFactorC * pLoad));
  const goodmanFatigueFactor = pLoad === 0
    ? (preloadStressMpa >= boltClass.ultimateStrengthMpa ? 0 : Number.POSITIVE_INFINITY)
    : Math.max(0, (boltClass.enduranceLimitMpa * (boltClass.ultimateStrengthMpa - preloadStressMpa)) /
        (alternatingStressMpa * (boltClass.ultimateStrengthMpa + boltClass.enduranceLimitMpa)));
  const soderbergFatigueFactor = pLoad === 0
    ? (preloadStressMpa >= boltClass.yieldStrengthMpa ? 0 : Number.POSITIVE_INFINITY)
    : Math.max(0, (boltClass.enduranceLimitMpa * (boltClass.yieldStrengthMpa - preloadStressMpa)) /
        (alternatingStressMpa * (boltClass.yieldStrengthMpa + boltClass.enduranceLimitMpa)));

  let minThreadEngagementMm: number | null = null;
  let threadStrippingSafetyFactor: number | null = null;
  let threadStripStatus: BoltedJointResult['threadStripStatus'] = 'not-applicable';
  if (input.tappedHostMaterial !== undefined) {
    const hostMat = CLAMPED_MEMBER_MATERIAL_CATALOG[input.tappedHostMaterial];
    if (!hostMat) throw new MechanismError('INVALID_BOLTED_JOINT_PARAMS', 'Unknown tappedHostMaterial.');
    minThreadEngagementMm = (SQRT_3 * boltClass.ultimateStrengthMpa * tensileStressAreaMm2) / (0.75 * Math.PI * d * hostMat.ultimateStrengthMpa);
    if (input.threadEngagementLengthMm !== undefined) {
      assertPos(input.threadEngagementLengthMm, 'INVALID_BOLTED_JOINT_PARAMS', 'threadEngagementLengthMm');
      threadStrippingSafetyFactor = input.threadEngagementLengthMm / minThreadEngagementMm;
      threadStripStatus = threadStrippingSafetyFactor < 1 ? 'stripping-risk' : 'ok';
    }
  }

  const preloadStatus: BoltedJointResult['preloadStatus'] =
    proofUtilizationPct > 100 ? 'over-yield-trap' : proofUtilizationPct < 50 ? 'under-preloaded' : 'ok';
  const separationStatus: BoltedJointResult['separationStatus'] =
    remainingClampForceN <= 0 ? 'joint-separated' : 'clamped';

  const warnings: string[] = [];
  if (lube.gallingWarning) warnings.push('Stainless dry assembly carries severe thread galling risk; apply anti-seize.');
  if (preloadStatus === 'over-yield-trap') warnings.push(`Over-yield torque-preload trap: preload ${proofUtilizationPct.toFixed(2)}% F_p (> 100%).`);
  else if (preloadStatus === 'under-preloaded') warnings.push(`Under-preloaded bolt: ${proofUtilizationPct.toFixed(2)}% F_p (< 50%).`);
  if (separationStatus === 'joint-separated') warnings.push('Joint separates under external tensile load (clamp force <= 0 N).');
  if (proofSafetyFactorNp < 1) warnings.push(`Bolt tension exceeds proof strength (n_p = ${proofSafetyFactorNp.toFixed(3)} < 1.0).`);
  if (goodmanFatigueFactor < 1) warnings.push(`Modified Goodman fatigue factor ${goodmanFatigueFactor.toFixed(3)} < 1.0.`);
  if (threadStripStatus === 'stripping-risk' && minThreadEngagementMm !== null) {
    warnings.push(`Thread stripping risk: engagement below minimum ${minThreadEngagementMm.toFixed(2)} mm (SF = ${threadStrippingSafetyFactor?.toFixed(3)}).`);
  }

  return {
    tensileStressAreaMm2, nominalShankAreaMm2, boltStiffnessNPerMm, memberStiffnessNPerMm, jointStiffnessFactorC,
    proofLoadN, targetPreloadN, actualPreloadN, proofUtilizationPct, recommendedTorqueNm, appliedTorqueNm, drySpecTorqueNm,
    boltTensionUnderLoadN, remainingClampForceN, separationSafetyFactorN0, proofSafetyFactorNp, overloadFactorNl,
    preloadStressMpa, alternatingStressMpa, meanStressMpa, goodmanFatigueFactor, soderbergFatigueFactor,
    minThreadEngagementMm, threadStrippingSafetyFactor, preloadStatus, separationStatus, threadStripStatus,
    passed: preloadStatus === 'ok' && separationStatus === 'clamped' && proofSafetyFactorNp >= 1 && goodmanFatigueFactor >= 1 && threadStripStatus !== 'stripping-risk',
    sourceTag: REF_TAG, warnings,
  };
}

export function selectParallelKeyForShaft(outerDiameterMm: number): ParallelKeySpec {
  assertPos(outerDiameterMm, 'INVALID_SHAFT_KEYWAY_PARAMS', 'outerDiameterMm');
  for (let i = 0; i < PARALLEL_KEY_CATALOG.length; i++) {
    const spec = PARALLEL_KEY_CATALOG[i]!;
    if ((i === 0 ? outerDiameterMm >= spec.minShaftDiaMm : outerDiameterMm > spec.minShaftDiaMm) && outerDiameterMm <= spec.maxShaftDiaMm) {
      return spec;
    }
  }
  throw new MechanismError('INVALID_SHAFT_KEYWAY_PARAMS', `Shaft diameter ${outerDiameterMm} mm outside key catalog range [6, 110] mm.`);
}

export function evaluateShaftKeyway(input: ShaftKeywayInput): ShaftKeywayResult {
  const shaftMat = SHAFT_MATERIAL_CATALOG[input.shaftMaterial];
  if (!shaftMat) throw new MechanismError('INVALID_SHAFT_KEYWAY_PARAMS', 'Unknown shaftMaterial.');
  const hubMat = input.hubMaterial !== undefined ? CLAMPED_MEMBER_MATERIAL_CATALOG[input.hubMaterial] : undefined;
  if (input.hubMaterial !== undefined && !hubMat) throw new MechanismError('INVALID_SHAFT_KEYWAY_PARAMS', 'Unknown hubMaterial.');

  const dO = input.outerDiameterMm, dI = input.innerDiameterMm ?? 0;
  assertPos(dO, 'INVALID_SHAFT_KEYWAY_PARAMS', 'outerDiameterMm');
  assertNonNeg(dI, 'INVALID_SHAFT_KEYWAY_PARAMS', 'innerDiameterMm');
  if (dI >= dO) throw new MechanismError('INVALID_SHAFT_KEYWAY_PARAMS', 'innerDiameterMm must be < outerDiameterMm.');
  assertPos(input.unsupportedLengthMm, 'INVALID_SHAFT_KEYWAY_PARAMS', 'unsupportedLengthMm');
  assertNonNeg(input.torqueNm, 'INVALID_SHAFT_KEYWAY_PARAMS', 'torqueNm');
  const bendingMomentNm = input.bendingMomentNm ?? 0;
  assertNonNeg(bendingMomentNm, 'INVALID_SHAFT_KEYWAY_PARAMS', 'bendingMomentNm');
  const keyYieldStrengthMpa = input.keyYieldStrengthMpa ?? 370, keyEffectiveLengthMm = input.keyEffectiveLengthMm ?? 1.25 * dO;
  const bendingKf = input.bendingKf ?? 2.14, torsionKfs = input.torsionKfs ?? 3.0;
  assertPos(keyYieldStrengthMpa, 'INVALID_SHAFT_KEYWAY_PARAMS', 'keyYieldStrengthMpa');
  assertPos(keyEffectiveLengthMm, 'INVALID_SHAFT_KEYWAY_PARAMS', 'keyEffectiveLengthMm');
  if (!Number.isFinite(bendingKf) || bendingKf < 1 || !Number.isFinite(torsionKfs) || torsionKfs < 1) {
    throw new MechanismError('INVALID_SHAFT_KEYWAY_PARAMS', 'Kf and Kfs must be finite and >= 1.');
  }

  const hasKeyway = input.hasKeyway ?? true;
  const stiffnessLimitDegPerMeter = input.stiffnessTier === 'precision-0.25-deg-m' ? 0.25 : 1.0;
  const d4Diff = dO ** 4 - dI ** 4, polarMomentJmm4 = (Math.PI / 32) * d4Diff, areaMomentImm4 = (Math.PI / 64) * d4Diff;
  const torqueNmm = input.torqueNm * 1000;
  const nominalTorsionalShearMpa = (16 * torqueNmm * dO) / (Math.PI * d4Diff);
  const nominalBendingStressMpa = (32 * bendingMomentNm * 1000 * dO) / (Math.PI * d4Diff);
  const vonMisesNominalMpa = Math.sqrt(nominalBendingStressMpa ** 2 + 3 * nominalTorsionalShearMpa ** 2);
  const kfEff = hasKeyway ? bendingKf : 1, kfsEff = hasKeyway ? torsionKfs : 1;
  const vonMisesKeyseatMpa = Math.sqrt((kfEff * nominalBendingStressMpa) ** 2 + 3 * (kfsEff * nominalTorsionalShearMpa) ** 2);
  const shaftYieldFactorNominal = vonMisesNominalMpa > 0 ? shaftMat.yieldStrengthMpa / vonMisesNominalMpa : Number.POSITIVE_INFINITY;
  const shaftYieldFactorKeyseat = vonMisesKeyseatMpa > 0 ? shaftMat.yieldStrengthMpa / vonMisesKeyseatMpa : Number.POSITIVE_INFINITY;
  const twistAngleRad = (torqueNmm * input.unsupportedLengthMm) / (shaftMat.shearModulusMpa * polarMomentJmm4);
  const twistAngleDeg = twistAngleRad * RAD_TO_DEG, twistDegPerMeter = twistAngleDeg * (1000 / input.unsupportedLengthMm);
  const stiffnessStatus: ShaftKeywayResult['stiffnessStatus'] = twistDegPerMeter > stiffnessLimitDegPerMeter ? 'exceeds-stiffness-limit' : 'ok';

  const tangentialForceN = (2 * torqueNmm) / dO;
  let keySpec: ParallelKeySpec | null = null, keywayWeakeningFactorKw = 1, keyShearStressMpa = 0, keyCrushingStressMpa = 0;
  let keyShearSafetyFactor = Number.POSITIVE_INFINITY, keyCrushingSafetyFactor = Number.POSITIVE_INFINITY;
  let governingKeyMode: ShaftKeywayResult['governingKeyMode'] = 'none', governingCrushingYieldMpa = shaftMat.yieldStrengthMpa;

  if (hasKeyway) {
    keySpec = selectParallelKeyForShaft(dO);
    keywayWeakeningFactorKw = 1 - 0.2 * (keySpec.widthBMm / dO) - 1.1 * (keySpec.shaftGrooveDepthT1Mm / dO);
    keyShearStressMpa = tangentialForceN / (keySpec.widthBMm * keyEffectiveLengthMm);
    // Binding Hamilton Reconciliation #3: h_eff = min(t1, h - t1) (NEVER min(t1, t2)!)
    const hEff = Math.min(keySpec.shaftGrooveDepthT1Mm, keySpec.heightHMm - keySpec.shaftGrooveDepthT1Mm);
    keyCrushingStressMpa = tangentialForceN / (hEff * keyEffectiveLengthMm);
    governingCrushingYieldMpa = Math.min(
      keyYieldStrengthMpa, shaftMat.yieldStrengthMpa, hubMat ? hubMat.yieldStrengthMpa : Number.POSITIVE_INFINITY,
    );
    keyShearSafetyFactor = keyShearStressMpa > 0 ? keyYieldStrengthMpa / SQRT_3 / keyShearStressMpa : Number.POSITIVE_INFINITY;
    keyCrushingSafetyFactor = keyCrushingStressMpa > 0 ? governingCrushingYieldMpa / keyCrushingStressMpa : Number.POSITIVE_INFINITY;
    governingKeyMode = keyCrushingSafetyFactor <= keyShearSafetyFactor ? 'crushing' : 'shear';
  }

  const warnings: string[] = [];
  if (stiffnessStatus === 'exceeds-stiffness-limit') {
    warnings.push(`Shaft wind-up ${twistDegPerMeter.toFixed(3)} deg/m exceeds ${stiffnessLimitDegPerMeter.toFixed(2)} deg/m limit.`);
  }
  if (shaftYieldFactorKeyseat < 1) warnings.push(`Keyseat von Mises exceeds shaft yield (SF = ${shaftYieldFactorKeyseat.toFixed(3)}).`);
  if (hasKeyway && governingKeyMode === 'crushing') {
    warnings.push(`Keyway bearing crushing governs over shear (n_crush=${keyCrushingSafetyFactor.toFixed(3)} vs n_shear=${keyShearSafetyFactor.toFixed(3)}).`);
  }
  if (hasKeyway && (keyShearSafetyFactor < 1 || keyCrushingSafetyFactor < 1)) warnings.push('Parallel key capacity exceeded (SF < 1.0).');

  return {
    polarMomentJmm4, areaMomentImm4, nominalTorsionalShearMpa, nominalBendingStressMpa,
    vonMisesNominalMpa, vonMisesKeyseatMpa, shaftYieldFactorNominal, shaftYieldFactorKeyseat,
    keywayWeakeningFactorKw, twistAngleRad, twistAngleDeg, twistDegPerMeter, stiffnessLimitDegPerMeter,
    stiffnessStatus, keySpec, keyEffectiveLengthMm, tangentialForceN, keyShearStressMpa, keyCrushingStressMpa,
    keyShearSafetyFactor, keyCrushingSafetyFactor, governingKeyMode, governingCrushingYieldMpa,
    passed: stiffnessStatus === 'ok' && shaftYieldFactorKeyseat >= 1 && (!hasKeyway || (keyShearSafetyFactor >= 1 && keyCrushingSafetyFactor >= 1)),
    sourceTag: REF_TAG, warnings,
  };
}

const fmtNum = (value: number | null, digits = 4): string =>
  value === null ? 'n/a' : Number.isFinite(value) ? value.toFixed(digits) : 'Infinity';

export function renderMachineryBenchMarkdown(
  report: Omit<MachineryBenchReportResult, 'calculationSheetMarkdown' | 'reportJson'>,
  details: MachineryBenchReportInput,
): string {
  const lines: string[] = [
    `# ${report.title}`, '',
    `- Schema Version: \`${report.schemaVersion}\``, `- Mode: \`${report.mode}\``,
    `- Overall Status: \`${report.passed ? 'PASS' : 'FAIL'}\``,
    '- Reference Catalogs: `reference-default` (verify physical shop stock & lubricants)',
  ];
  if (details.kinematicsSummaryLines && details.kinematicsSummaryLines.length > 0) {
    lines.push('', '## Planar Mechanism Kinematics (EQ-ASSY-006)', '');
    for (const line of details.kinematicsSummaryLines) lines.push(`- ${line}`);
  }
  if (details.boltedJoint) {
    const bj = details.boltedJoint;
    lines.push(
      '', '## Bolted Joint Engineering (EQ-ASSY-007)', '',
      `- Tensile Stress Area A_t: ${fmtNum(bj.tensileStressAreaMm2)} mm^2`,
      `- Stiffness k_b / k_m / C: ${fmtNum(bj.boltStiffnessNPerMm, 2)} / ${fmtNum(bj.memberStiffnessNPerMm, 2)} N/mm (C = ${fmtNum(bj.jointStiffnessFactorC, 6)})`,
      `- Preload Actual / Proof Utilization: ${fmtNum(bj.actualPreloadN, 2)} N (${fmtNum(bj.proofUtilizationPct, 2)}% F_p, ${bj.preloadStatus})`,
      `- Torque Recommended / Applied / Dry: ${fmtNum(bj.recommendedTorqueNm, 3)} / ${fmtNum(bj.appliedTorqueNm, 3)} / ${fmtNum(bj.drySpecTorqueNm, 3)} N*m`,
      `- Separation n_0 / Proof n_p / Overload n_L: ${fmtNum(bj.separationSafetyFactorN0)} / ${fmtNum(bj.proofSafetyFactorNp)} / ${fmtNum(bj.overloadFactorNl)}`,
      `- Fatigue Goodman / Soderberg: ${fmtNum(bj.goodmanFatigueFactor)} / ${fmtNum(bj.soderbergFatigueFactor)}`,
      `- Min Thread Engagement / Stripping SF: ${fmtNum(bj.minThreadEngagementMm)} mm / ${fmtNum(bj.threadStrippingSafetyFactor)} (${bj.threadStripStatus})`,
    );
  }
  if (details.shaftKeyway) {
    const sk = details.shaftKeyway;
    lines.push(
      '', '## Shaft & Parallel Keyway Engineering (EQ-ASSY-007)', '',
      `- Polar Moment J / Bending Moment I: ${fmtNum(sk.polarMomentJmm4, 3)} / ${fmtNum(sk.areaMomentImm4, 3)} mm^4`,
      `- Von Mises Nominal / Keyseat: ${fmtNum(sk.vonMisesNominalMpa, 3)} / ${fmtNum(sk.vonMisesKeyseatMpa, 3)} MPa (k_w = ${fmtNum(sk.keywayWeakeningFactorKw, 4)})`,
      `- Wind-Up Twist: ${fmtNum(sk.twistDegPerMeter, 4)} deg/m (limit ${fmtNum(sk.stiffnessLimitDegPerMeter, 2)} deg/m, ${sk.stiffnessStatus})`,
      `- Key Shear / Crushing SF: ${fmtNum(sk.keyShearSafetyFactor)} / ${fmtNum(sk.keyCrushingSafetyFactor)} (governing: ${sk.governingKeyMode})`,
    );
  }
  if (report.warnings.length > 0) {
    lines.push('', '## Warnings', '');
    for (const w of report.warnings) lines.push(`- ${w}`);
  }
  return `${lines.join('\n')}\n`;
}

const sanitizeJsonValue = (_key: string, value: unknown): unknown =>
  typeof value === 'number' && !Number.isFinite(value) ? (value > 0 ? 'Infinity' : '-Infinity') : value;

export function serializeMachineryBenchJson(
  report: Omit<MachineryBenchReportResult, 'calculationSheetMarkdown' | 'reportJson'>,
  details: MachineryBenchReportInput,
): string {
  return `${JSON.stringify({
    schemaVersion: report.schemaVersion, title: report.title, mode: report.mode,
    passed: report.passed, warnings: report.warnings,
    kinematicsSummaryLines: details.kinematicsSummaryLines ?? [],
    boltedJoint: details.boltedJoint ?? null, shaftKeyway: details.shaftKeyway ?? null,
  }, sanitizeJsonValue, 2)}\n`;
}

export function buildMachineryMechanismsBenchReport(input: MachineryBenchReportInput): MachineryBenchReportResult {
  const warnings = [...(input.boltedJoint?.warnings ?? []), ...(input.shaftKeyway?.warnings ?? [])];
  const baseReport = {
    schemaVersion: '1.0.0' as const, title: input.title, mode: input.mode,
    passed: (input.boltedJoint?.passed ?? true) && (input.shaftKeyway?.passed ?? true), warnings,
  };
  return {
    ...baseReport,
    calculationSheetMarkdown: renderMachineryBenchMarkdown(baseReport, input),
    reportJson: serializeMachineryBenchJson(baseReport, input),
  };
}
