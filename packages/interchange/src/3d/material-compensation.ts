import type { EvaluatedFeature, Vec3 } from '@sjcad/kernel';

/** Re-derived active Mode B lineage metadata from `@sjcad/kernel` `EvaluatedFeature` (barrel unified in 13B). */
export type ActiveMoldCompensationMeta = NonNullable<EvaluatedFeature['activeMoldCompensation']>;
import { MATERIAL_COMPENSATION_PRESETS_DATA } from './material-compensation-catalog-data.js';
import {
  CASTING_SHRINK_PRESETS,
  resolveShrinkScale,
  type CastingShrinkPresetId,
  type ResolvedShrinkScale,
  type ShrinkScaleConfig,
} from './shrink-presets.js';

export type MaterialFamilyId =
  | 'casting-metal'
  | 'expanding-alloy'
  | 'plaster-gypsum'
  | 'mold-rubber-silicone'
  | 'casting-resin-wax'
  | 'injection-thermoplastic'
  | '3dp-material'
  | 'ceramic-clay'
  | 'stable-stock';

export type DimensionalBehaviorClass = 'shrinkage' | 'expansion' | 'stable';
export type CompensationRole = 'mold-cavity' | 'positive-pattern' | 'direct-part';
export type MaterialCompensationProvenance = 'reference-default' | 'owner-calibrated' | 'nominal';

export const MATERIAL_STAGE_DELTA_MIN = -0.3;
export const MATERIAL_STAGE_DELTA_MAX = 0.2;
export const MATERIAL_NET_SCALE_MIN = 0.5;
export const MATERIAL_NET_SCALE_MAX = 2.0;
export const MATERIAL_AUTO_SUGGEST_THRESHOLD = 0.001; // 0.10%

export interface MaterialCompensationPresetV1 {
  readonly id: string;
  readonly displayName: string;
  readonly family: MaterialFamilyId;
  readonly behavior: DimensionalBehaviorClass;
  /** Signed fractional linear change [dx, dy, dz]: negative = shrinkage, positive = expansion, 0 = stable. */
  readonly linearChangeFraction: readonly [number, number, number];
  readonly anisotropic: boolean;
  readonly recommendedRole: CompensationRole;
  readonly provenance: 'reference-default' | 'nominal';
  readonly notes: string;
  readonly referenceCitation: string;
}

export interface MaterialCompensationCatalogV1 {
  readonly schemaVersion: 1;
  readonly presets: readonly MaterialCompensationPresetV1[];
}

export interface MaterialCompensationCalibrationOverride {
  readonly scale: number | readonly [number, number, number];
  readonly provenance?: 'reference-default' | 'owner-calibrated' | undefined;
}

export interface MaterialCompensationConfig {
  readonly enabled: boolean;
  readonly materialId?: string | undefined;
  readonly stageIds?: readonly string[] | undefined;
  readonly role?: CompensationRole | undefined;
  readonly customScale?: Vec3 | undefined;
  readonly anchor?: 'origin' | 'centroid' | undefined;
  readonly provenance?: MaterialCompensationProvenance | undefined;
  /** Populated by DocumentSession lineage (Double-Compensation Guard, R16 §4.5). */
  readonly alreadyCompensatedInTree?: ActiveMoldCompensationMeta | undefined;
  /** Must be explicitly true to stack Mode A scaling on top of an active Mode B feature. */
  readonly allowDoubleCompensationOverride?: boolean | undefined;
}

export interface ResolvedMaterialCompensation {
  readonly enabled: boolean;
  readonly materialId: string;
  readonly displayName: string;
  readonly behavior: DimensionalBehaviorClass;
  readonly role: CompensationRole;
  readonly scale: Vec3;
  /** Signed net linear change percentage [dx%, dy%, dz%] (- shrink, + expand). */
  readonly netLinearChangePct: Vec3;
  readonly anchor: 'origin' | 'centroid';
  readonly provenance: MaterialCompensationProvenance;
  readonly doubleCompensationBlocked: boolean;
  readonly warning?: string | undefined;
}

export interface CompoundCompensationChainResult {
  readonly stageIds: readonly string[];
  readonly netLinearChangeFraction: Vec3;
  readonly netLinearChangePct: Vec3;
  readonly netScale: Vec3;
  readonly behavior: DimensionalBehaviorClass;
  readonly shouldSuggest: boolean;
  readonly provenance: MaterialCompensationProvenance;
}

export interface MaterialCompensationEvaluation {
  readonly materialId: string;
  readonly displayName: string;
  readonly family: MaterialFamilyId | 'compound-chain';
  readonly behavior: DimensionalBehaviorClass;
  readonly shouldSuggest: boolean;
  readonly actionLabel: 'Scale UP (Shrinkage)' | 'Scale DOWN (Expansion)' | 'Keep 1:1 (Stable)';
  readonly recommendedScale: Vec3;
  readonly netLinearChangePct: Vec3;
  readonly provenance: MaterialCompensationProvenance;
  readonly anisotropic: boolean;
  readonly stageIds: readonly string[];
  readonly notes: string;
}

let activePresets: readonly MaterialCompensationPresetV1[] = MATERIAL_COMPENSATION_PRESETS_DATA;
let activePresetMap: ReadonlyMap<string, MaterialCompensationPresetV1> = buildPresetMap(activePresets);

function buildPresetMap(
  presets: readonly MaterialCompensationPresetV1[],
): ReadonlyMap<string, MaterialCompensationPresetV1> {
  const map = new Map<string, MaterialCompensationPresetV1>();
  for (const p of presets) {
    map.set(p.id, p);
  }
  return map;
}

/** Hydrate the catalog from external `/knowledge/material-compensation-v1.json` in browser builds. */
export function hydrateMaterialCompensationCatalog(catalog: MaterialCompensationCatalogV1): void {
  if (catalog.schemaVersion !== 1 || !Array.isArray(catalog.presets) || catalog.presets.length === 0) {
    throw new RangeError('Invalid MaterialCompensationCatalogV1 payload');
  }
  activePresets = catalog.presets;
  activePresetMap = buildPresetMap(activePresets);
}

/** Restore the built-in Node declarative catalog (used by tests). */
export function resetMaterialCompensationCatalog(): void {
  activePresets = MATERIAL_COMPENSATION_PRESETS_DATA;
  activePresetMap = buildPresetMap(activePresets);
}

export function getMaterialCompensationPreset(
  materialId: string,
): MaterialCompensationPresetV1 | undefined {
  return activePresetMap.get(materialId);
}

export function listMaterialCompensationPresets(
  family?: MaterialFamilyId,
): readonly MaterialCompensationPresetV1[] {
  if (family === undefined) {
    return activePresets;
  }
  return activePresets.filter((preset) => preset.family === family);
}

export function isIdentityCompensationScale(scale: Vec3): boolean {
  return (
    Math.abs(scale[0] - 1) <= 1e-12 &&
    Math.abs(scale[1] - 1) <= 1e-12 &&
    Math.abs(scale[2] - 1) <= 1e-12
  );
}

/** Validate a single stage signed linear fraction delta in [-0.30, +0.20] and return exact S = 1 / (1 + delta). */
export function computeReciprocalScaleAxis(delta: number): number {
  if (
    !Number.isFinite(delta) ||
    delta < MATERIAL_STAGE_DELTA_MIN ||
    delta > MATERIAL_STAGE_DELTA_MAX
  ) {
    throw new RangeError(
      `Stage linear change fraction delta must be finite in [${String(MATERIAL_STAGE_DELTA_MIN)}, ${String(MATERIAL_STAGE_DELTA_MAX)}], received ${String(delta)}`,
    );
  }
  const scale = 1 / (1 + delta);
  if (scale < MATERIAL_NET_SCALE_MIN || scale > MATERIAL_NET_SCALE_MAX) {
    throw new RangeError(
      `Computed reciprocal scale ${String(scale)} exceeds allowed bounds [${String(MATERIAL_NET_SCALE_MIN)}, ${String(MATERIAL_NET_SCALE_MAX)}]`,
    );
  }
  return scale;
}

function validateNetScaleTuple(label: string, scale: readonly [number, number, number]): Vec3 {
  const [sx, sy, sz] = scale;
  if (
    !Number.isFinite(sx) ||
    !Number.isFinite(sy) ||
    !Number.isFinite(sz) ||
    sx < MATERIAL_NET_SCALE_MIN ||
    sx > MATERIAL_NET_SCALE_MAX ||
    sy < MATERIAL_NET_SCALE_MIN ||
    sy > MATERIAL_NET_SCALE_MAX ||
    sz < MATERIAL_NET_SCALE_MIN ||
    sz > MATERIAL_NET_SCALE_MAX
  ) {
    throw new RangeError(
      `${label} must have finite components in [${String(MATERIAL_NET_SCALE_MIN)}, ${String(MATERIAL_NET_SCALE_MAX)}], received [${String(sx)}, ${String(sy)}, ${String(sz)}]`,
    );
  }
  return [sx, sy, sz];
}

function classifyDeltaTuple(deltas: Vec3): DimensionalBehaviorClass {
  const maxAbs = Math.max(Math.abs(deltas[0]), Math.abs(deltas[1]), Math.abs(deltas[2]));
  if (maxAbs <= 1e-12) {
    return 'stable';
  }
  const avg = (deltas[0] + deltas[1] + deltas[2]) / 3;
  if (avg < 0) return 'shrinkage';
  if (avg > 0) return 'expansion';
  return deltas[0] < 0 || deltas[1] < 0 || deltas[2] < 0 ? 'shrinkage' : 'expansion';
}

function normalizeOverrideScale(override: MaterialCompensationCalibrationOverride): Vec3 {
  const raw = override.scale;
  const tuple: readonly [number, number, number] =
    typeof raw === 'number' ? [raw, raw, raw] : [raw[0], raw[1], raw[2]];
  return validateNetScaleTuple('Calibration override scale', tuple);
}

/**
 * Compute exact compound multi-stage compensation:
 *   S_net,i = prod_k (1 / (1 + delta_{k,i})),  delta_net,i = (prod_k (1 + delta_{k,i})) - 1.
 */
export function computeCompoundCompensationChain(
  stageIds: readonly string[],
  calibrationOverrides?: Readonly<Record<string, MaterialCompensationCalibrationOverride>>,
): CompoundCompensationChainResult {
  if (stageIds.length === 0) {
    throw new RangeError('Compound compensation chain requires at least one stageId');
  }

  // If a single stage has an owner-calibrated end-to-end override, apply it directly.
  if (stageIds.length === 1 && calibrationOverrides !== undefined) {
    const onlyId = stageIds[0]!;
    const ov = calibrationOverrides[onlyId];
    if (ov !== undefined && ov.provenance === 'owner-calibrated') {
      const scale = normalizeOverrideScale(ov);
      const deltas: Vec3 = [1 / scale[0] - 1, 1 / scale[1] - 1, 1 / scale[2] - 1];
      const maxAbs = Math.max(Math.abs(deltas[0]), Math.abs(deltas[1]), Math.abs(deltas[2]));
      return {
        stageIds: [...stageIds],
        netLinearChangeFraction: deltas,
        netLinearChangePct: [deltas[0] * 100, deltas[1] * 100, deltas[2] * 100],
        netScale: scale,
        behavior: classifyDeltaTuple(deltas),
        shouldSuggest: maxAbs >= MATERIAL_AUTO_SUGGEST_THRESHOLD,
        provenance: 'owner-calibrated',
      };
    }
  }

  let prodX = 1;
  let prodY = 1;
  let prodZ = 1;
  let anyNonZero = false;
  let anyCalibrated = false;

  for (const stageId of stageIds) {
    const ov = calibrationOverrides?.[stageId];
    if (ov !== undefined && ov.provenance === 'owner-calibrated') {
      const s = normalizeOverrideScale(ov);
      const dx = 1 / s[0] - 1;
      const dy = 1 / s[1] - 1;
      const dz = 1 / s[2] - 1;
      computeReciprocalScaleAxis(dx);
      computeReciprocalScaleAxis(dy);
      computeReciprocalScaleAxis(dz);
      prodX *= 1 + dx;
      prodY *= 1 + dy;
      prodZ *= 1 + dz;
      if (Math.abs(dx) > 1e-12 || Math.abs(dy) > 1e-12 || Math.abs(dz) > 1e-12) {
        anyNonZero = true;
      }
      anyCalibrated = true;
      continue;
    }

    const preset = activePresetMap.get(stageId);
    if (preset === undefined) {
      throw new RangeError(`Unknown material compensation preset "${stageId}"`);
    }
    const [dx, dy, dz] = preset.linearChangeFraction;
    computeReciprocalScaleAxis(dx);
    computeReciprocalScaleAxis(dy);
    computeReciprocalScaleAxis(dz);
    prodX *= 1 + dx;
    prodY *= 1 + dy;
    prodZ *= 1 + dz;
    if (Math.abs(dx) > 1e-12 || Math.abs(dy) > 1e-12 || Math.abs(dz) > 1e-12) {
      anyNonZero = true;
    }
  }

  const netScale = validateNetScaleTuple('Compound net scale', [
    1 / prodX,
    1 / prodY,
    1 / prodZ,
  ]);
  const netDeltas: Vec3 = [prodX - 1, prodY - 1, prodZ - 1];
  const maxAbs = Math.max(Math.abs(netDeltas[0]), Math.abs(netDeltas[1]), Math.abs(netDeltas[2]));

  return {
    stageIds: [...stageIds],
    netLinearChangeFraction: netDeltas,
    netLinearChangePct: [netDeltas[0] * 100, netDeltas[1] * 100, netDeltas[2] * 100],
    netScale,
    behavior: classifyDeltaTuple(netDeltas),
    shouldSuggest: maxAbs >= MATERIAL_AUTO_SUGGEST_THRESHOLD,
    provenance: anyCalibrated ? 'owner-calibrated' : anyNonZero ? 'reference-default' : 'nominal',
  };
}

/** Evaluate a material or multi-stage chain into an actionable advisor suggestion. */
export function evaluateMaterialCompensation(options: {
  readonly materialId?: string | undefined;
  readonly stageIds?: readonly string[] | undefined;
  readonly calibrationOverrides?:
    | Readonly<Record<string, MaterialCompensationCalibrationOverride>>
    | undefined;
}): MaterialCompensationEvaluation {
  const stages =
    options.stageIds !== undefined && options.stageIds.length > 0
      ? options.stageIds
      : [options.materialId ?? 'none'];
  const chain = computeCompoundCompensationChain(stages, options.calibrationOverrides);
  const firstPreset = activePresetMap.get(stages[0]!);
  const isCompound = stages.length > 1;
  const materialId = isCompound ? stages.join('+') : stages[0]!;
  const displayName = isCompound
    ? stages.map((id) => activePresetMap.get(id)?.displayName ?? id).join(' -> ')
    : (firstPreset?.displayName ?? materialId);
  const anisotropic =
    Math.abs(chain.netScale[0] - chain.netScale[1]) > 1e-12 ||
    Math.abs(chain.netScale[1] - chain.netScale[2]) > 1e-12;
  const actionLabel: MaterialCompensationEvaluation['actionLabel'] =
    chain.behavior === 'shrinkage'
      ? 'Scale UP (Shrinkage)'
      : chain.behavior === 'expansion'
        ? 'Scale DOWN (Expansion)'
        : 'Keep 1:1 (Stable)';

  return {
    materialId,
    displayName,
    family: isCompound ? 'compound-chain' : (firstPreset?.family ?? 'stable-stock'),
    behavior: chain.behavior,
    shouldSuggest: chain.shouldSuggest,
    actionLabel,
    recommendedScale: chain.netScale,
    netLinearChangePct: chain.netLinearChangePct,
    provenance: chain.provenance,
    anisotropic,
    stageIds: chain.stageIds,
    notes: isCompound
      ? `Compounded ${String(stages.length)}-stage exact reciprocal product.`
      : (firstPreset?.notes ?? 'Custom calibrated material compensation.'),
  };
}

/**
 * Resolve a Mode A `MaterialCompensationConfig` into validated per-axis scale factors,
 * enforcing the Double-Compensation Guard whenever `alreadyCompensatedInTree` is active.
 */
export function resolveMaterialCompensationConfig(
  config?: MaterialCompensationConfig,
  calibrationOverrides?: Readonly<Record<string, MaterialCompensationCalibrationOverride>>,
): ResolvedMaterialCompensation {
  const anchor: 'origin' | 'centroid' = config?.anchor ?? 'origin';
  const role: CompensationRole = config?.role ?? 'positive-pattern';

  // Double-Compensation Guard (R16 §4.5, A9 §4.3 #4): lock Mode A export scale to [1,1,1]
  // whenever an unsuppressed Mode B `mold_compensation` feature is already active on the body.
  if (
    config?.alreadyCompensatedInTree !== undefined &&
    config.allowDoubleCompensationOverride !== true
  ) {
    const meta = config.alreadyCompensatedInTree;
    return {
      enabled: false,
      materialId: meta.materialId,
      displayName: activePresetMap.get(meta.materialId)?.displayName ?? meta.materialId,
      behavior: 'stable',
      role: meta.role,
      scale: [1, 1, 1],
      netLinearChangePct: [0, 0, 0],
      anchor,
      provenance: 'nominal',
      doubleCompensationBlocked: true,
      warning: `Body already compensated in Feature Tree by ${meta.featureName} (${meta.scale[0].toFixed(4)}×) — export scaling locked to 1:1 to prevent double scaling.`,
    };
  }

  if (config === undefined || !config.enabled) {
    const matId = config?.materialId ?? 'none';
    const preset = activePresetMap.get(matId);
    return {
      enabled: false,
      materialId: matId,
      displayName: preset?.displayName ?? 'Unscaled Nominal (1:1)',
      behavior: 'stable',
      role,
      scale: [1, 1, 1],
      netLinearChangePct: [0, 0, 0],
      anchor,
      provenance: 'nominal',
      doubleCompensationBlocked: false,
    };
  }

  if (config.customScale !== undefined) {
    const scale = validateNetScaleTuple('MaterialCompensationConfig.customScale', config.customScale);
    const deltas: Vec3 = [1 / scale[0] - 1, 1 / scale[1] - 1, 1 / scale[2] - 1];
    const matId = config.materialId ?? 'custom';
    const preset = activePresetMap.get(matId);
    return {
      enabled: !isIdentityCompensationScale(scale),
      materialId: matId,
      displayName: preset !== undefined ? `${preset.displayName} (custom)` : 'Custom Material Compensation',
      behavior: classifyDeltaTuple(deltas),
      role,
      scale,
      netLinearChangePct: [deltas[0] * 100, deltas[1] * 100, deltas[2] * 100],
      anchor,
      provenance: config.provenance ?? 'owner-calibrated',
      doubleCompensationBlocked: false,
    };
  }

  const evaluation = evaluateMaterialCompensation({
    materialId: config.materialId ?? 'none',
    stageIds: config.stageIds,
    calibrationOverrides,
  });
  return {
    enabled: !isIdentityCompensationScale(evaluation.recommendedScale),
    materialId: evaluation.materialId,
    displayName: evaluation.displayName,
    behavior: evaluation.behavior,
    role,
    scale: evaluation.recommendedScale,
    netLinearChangePct: evaluation.netLinearChangePct,
    anchor,
    provenance: config.provenance ?? evaluation.provenance,
    doubleCompensationBlocked: false,
  };
}

/**
 * Bridge legacy `shrink?: ShrinkScaleConfig` and Wave 13 `compensation?: MaterialCompensationConfig`
 * for Mode A 3D mesh exporters (`exportStl`, `exportThreeMf`), rejecting conflicting non-unit scales.
 */
export function resolveExportScaleBridge(
  shrinkConfig?: ShrinkScaleConfig,
  compensationConfig?: MaterialCompensationConfig,
): {
  readonly shrink: ResolvedShrinkScale;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
} {
  if (compensationConfig === undefined) {
    return { shrink: resolveShrinkScale(shrinkConfig) };
  }

  const resolvedComp = resolveMaterialCompensationConfig(compensationConfig);

  if (shrinkConfig !== undefined) {
    const legacy = resolveShrinkScale(shrinkConfig);
    const legacyActive = !isIdentityCompensationScale(legacy.scale);
    const compActive = !isIdentityCompensationScale(resolvedComp.scale);
    if (legacyActive && compActive) {
      const diff = Math.max(
        Math.abs(legacy.scale[0] - resolvedComp.scale[0]),
        Math.abs(legacy.scale[1] - resolvedComp.scale[1]),
        Math.abs(legacy.scale[2] - resolvedComp.scale[2]),
      );
      if (diff > 1e-9) {
        throw new RangeError(
          `Conflicting non-unit shrink [${legacy.scale.join(', ')}] and compensation [${resolvedComp.scale.join(', ')}] options supplied`,
        );
      }
    }
  }

  const isLegacyPresetId = Object.prototype.hasOwnProperty.call(
    CASTING_SHRINK_PRESETS,
    resolvedComp.materialId,
  );
  const bridgedShrink: ResolvedShrinkScale = {
    presetId: isLegacyPresetId ? (resolvedComp.materialId as CastingShrinkPresetId) : 'custom',
    scale: resolvedComp.scale,
    source:
      resolvedComp.provenance === 'owner-calibrated'
        ? 'shop-measured'
        : resolvedComp.provenance,
    anchor: resolvedComp.anchor,
    displayName: resolvedComp.displayName,
  };

  return { shrink: bridgedShrink, compensation: resolvedComp };
}
