/**
 * `OR-13` Hide Material -> Flatten Elasticity Preset Hook (`OWNER-INPUTS.md` §3.1, §7).
 *
 * Reads `HideMaterialProfile` entries from `../hide-library.js` (read-only) to select
 * default ADR 006 `Squish` elasticity presets and attach optional measured directional
 * stretch and wet-molding warning thresholds.
 *
 * ZERO-FABRICATION RULE: Never invent numeric stretch or wet-molding percentages when
 * `hideProfile.stretchAlongBackbonePct`, `stretchAcrossBackbonePct`, or
 * `wetMoldingStretchLimitPct` are `undefined`. Keep them explicitly `undefined` unless
 * supplied via caller overrides, and emit a non-fatal diagnostic note when strain-limit
 * validation is requested against an unmeasured hide.
 */

import {
  getHideMaterialById,
  type HideMaterialProfile,
  type LeatherTannageClass,
} from '../hide-library.js';
import {
  SQUISH_ELASTICITY_PRESETS,
  UnrollError,
  type SquishElasticityPreset,
  type SquishElasticityWeights,
  type UnrollStrainMetrics,
} from './unroll-schema.js';

/** Optional owner-measured stretch/molding overrides (`MEASUREMENT-KIT.md` Tests 3–4). */
export interface MeasuredHideStretchOverrides {
  readonly stretchAlongBackbonePct?: number | undefined;
  readonly stretchAcrossBackbonePct?: number | undefined;
  readonly wetMoldingStretchLimitPct?: number | undefined;
  /** Optional explicit elasticity preset override (e.g. `'leather-chrome'` or `'rigid'`). */
  readonly elasticityPresetOverride?: Exclude<SquishElasticityPreset, 'custom'> | undefined;
}

/** Resolved hide-to-flatten preset binding with explicit Zero-Fabrication limit tracking. */
export interface ResolvedHideFlattenPreset {
  readonly hideId: string;
  readonly hideName: string;
  readonly tannage: LeatherTannageClass;
  readonly elasticityPreset: Exclude<SquishElasticityPreset, 'custom'>;
  readonly elasticityWeights: SquishElasticityWeights;
  /** Measured working-load stretch along backbone (%) — `undefined` until measured or supplied. */
  readonly stretchAlongBackbonePct: number | undefined;
  /** Measured working-load stretch across backbone (%) — `undefined` until measured or supplied. */
  readonly stretchAcrossBackbonePct: number | undefined;
  /** Measured wet-molding stretch limit (%) — `undefined` until measured or supplied. */
  readonly wetMoldingStretchLimitPct: number | undefined;
  readonly hasMeasuredStretchLimits: boolean;
  readonly diagnostics: readonly string[];
}

/** Result of checking flattened surface strain against a resolved hide preset. */
export interface HideStrainValidationResult {
  /** `undefined` when the hide profile has no measured stretch limits (Zero-Fabrication). */
  readonly withinLimits: boolean | undefined;
  readonly exceedsAlongBackboneLimit: boolean | undefined;
  readonly exceedsAcrossBackboneLimit: boolean | undefined;
  readonly exceedsWetMoldingLimit: boolean | undefined;
  readonly diagnostics: readonly string[];
}

function validateOptionalStretchPct(label: string, value: number | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      `${label} must be a finite percentage in [0, 100]; received ${String(value)}.`,
    );
  }
  return value;
}

function selectPresetForTannage(
  tannage: LeatherTannageClass,
): Exclude<SquishElasticityPreset, 'custom'> {
  switch (tannage) {
    case 'veg-tan':
    case 'veg-retan':
      return 'leather-vegtan';
  }
}

/**
 * Resolve ADR 006 `Squish` elasticity preset and optional measured stretch limits from
 * an owner `HideMaterialProfile` (or library ID) without fabricating unmeasured numbers.
 */
export function resolveHideFlattenPreset(
  hideOrId: HideMaterialProfile | string,
  optionalMeasuredOverrides?: MeasuredHideStretchOverrides,
): ResolvedHideFlattenPreset {
  const hideProfile =
    typeof hideOrId === 'string' ? getHideMaterialById(hideOrId) : hideOrId;
  if (hideProfile === undefined) {
    throw new UnrollError(
      'INVALID_SURFACE',
      `Unknown hide material profile id: "${String(hideOrId)}".`,
    );
  }

  const elasticityPreset =
    optionalMeasuredOverrides?.elasticityPresetOverride ??
    selectPresetForTannage(hideProfile.tannage);
  const elasticityWeights = SQUISH_ELASTICITY_PRESETS[elasticityPreset];

  const stretchAlongBackbonePct = validateOptionalStretchPct(
    'stretchAlongBackbonePct',
    optionalMeasuredOverrides?.stretchAlongBackbonePct ?? hideProfile.stretchAlongBackbonePct,
  );
  const stretchAcrossBackbonePct = validateOptionalStretchPct(
    'stretchAcrossBackbonePct',
    optionalMeasuredOverrides?.stretchAcrossBackbonePct ?? hideProfile.stretchAcrossBackbonePct,
  );
  const wetMoldingStretchLimitPct = validateOptionalStretchPct(
    'wetMoldingStretchLimitPct',
    optionalMeasuredOverrides?.wetMoldingStretchLimitPct ?? hideProfile.wetMoldingStretchLimitPct,
  );

  const hasMeasuredStretchLimits =
    stretchAlongBackbonePct !== undefined ||
    stretchAcrossBackbonePct !== undefined ||
    wetMoldingStretchLimitPct !== undefined;

  const diagnostics: string[] = [];
  if (!hasMeasuredStretchLimits) {
    diagnostics.push(
      `Hide "${hideProfile.name}" has unmeasured directional stretch and wet-molding limits (awaiting MEASUREMENT-KIT.md Tests 3-4); using ADR 006 "${elasticityPreset}" elasticity preset without fabricated stretch limits.`,
    );
  }

  return {
    hideId: hideProfile.id,
    hideName: hideProfile.name,
    tannage: hideProfile.tannage,
    elasticityPreset,
    elasticityWeights,
    stretchAlongBackbonePct,
    stretchAcrossBackbonePct,
    wetMoldingStretchLimitPct,
    hasMeasuredStretchLimits,
    diagnostics,
  };
}

/**
 * Validate flattened `UnrollStrainMetrics` against a resolved `HideMaterialProfile` preset.
 * Emits a non-fatal diagnostic note (and `withinLimits: undefined`) if no limits are measured.
 */
export function validateStrainAgainstHidePreset(
  strain: UnrollStrainMetrics,
  preset: ResolvedHideFlattenPreset,
  mode: 'working-load' | 'wet-molding' = 'working-load',
): HideStrainValidationResult {
  const diagnostics: string[] = [];

  if (!preset.hasMeasuredStretchLimits) {
    diagnostics.push(
      `Strain-limit validation skipped for "${preset.hideName}": directional stretch and wet-molding limits are unmeasured (undefined). Supply measured overrides from MEASUREMENT-KIT.md Tests 3-4 to enable limit checks.`,
    );
    return {
      withinLimits: undefined,
      exceedsAlongBackboneLimit: undefined,
      exceedsAcrossBackboneLimit: undefined,
      exceedsWetMoldingLimit: undefined,
      diagnostics,
    };
  }

  const maxStretch = strain.maxLinearStretchPct;
  const exceedsAlong =
    preset.stretchAlongBackbonePct !== undefined
      ? maxStretch > preset.stretchAlongBackbonePct
      : undefined;
  const exceedsAcross =
    preset.stretchAcrossBackbonePct !== undefined
      ? maxStretch > preset.stretchAcrossBackbonePct
      : undefined;
  const exceedsWet =
    preset.wetMoldingStretchLimitPct !== undefined
      ? maxStretch > preset.wetMoldingStretchLimitPct
      : undefined;

  if (exceedsAlong === true) {
    diagnostics.push(
      `Max linear stretch (${maxStretch.toFixed(2)}%) exceeds measured along-backbone limit (${preset.stretchAlongBackbonePct!.toFixed(2)}%) for "${preset.hideName}".`,
    );
  }
  if (exceedsAcross === true) {
    diagnostics.push(
      `Max linear stretch (${maxStretch.toFixed(2)}%) exceeds measured across-backbone limit (${preset.stretchAcrossBackbonePct!.toFixed(2)}%) for "${preset.hideName}".`,
    );
  }
  if (exceedsWet === true) {
    diagnostics.push(
      `Max linear stretch (${maxStretch.toFixed(2)}%) exceeds measured wet-molding limit (${preset.wetMoldingStretchLimitPct!.toFixed(2)}%) for "${preset.hideName}".`,
    );
  }

  let withinLimits: boolean | undefined;
  if (mode === 'wet-molding') {
    if (exceedsWet === undefined) {
      diagnostics.push(
        `Wet-molding limit is unmeasured (undefined) for "${preset.hideName}".`,
      );
      withinLimits = undefined;
    } else {
      withinLimits = !exceedsWet;
    }
  } else {
    const activeFlags = [exceedsAlong, exceedsAcross, exceedsWet].filter(
      (f): f is boolean => f !== undefined,
    );
    withinLimits = activeFlags.length > 0 ? activeFlags.every((f) => !f) : undefined;
  }

  return {
    withinLimits,
    exceedsAlongBackboneLimit: exceedsAlong,
    exceedsAcrossBackboneLimit: exceedsAcross,
    exceedsWetMoldingLimit: exceedsWet,
    diagnostics,
  };
}
