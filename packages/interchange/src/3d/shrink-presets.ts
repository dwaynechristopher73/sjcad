import type { Vec3 } from '@sjcad/kernel';
import {
  CASTING_SHRINK_PRESETS_DATA,
  RESIN_PRINTER_CHORD_PRESETS_DATA,
} from './shrink-catalog-data.js';

/** Canonical casting alloy preset identifiers from REFERENCE-SPECS.md §6 & OWNER-INPUTS.md §3.5. */
export type CastingShrinkPresetId =
  | 'none'
  | 'C83600'
  | 'C85700'
  | 'C95400'
  | 'C65500'
  | '316L'
  | '17-4PH'
  | 'sterling-925'
  | 'pewter-britannia'
  | 'zinc-zamak';

/** Provenance tag distinguishing uncalibrated published defaults from shop-measured test bars. */
export type ShrinkScaleSource = 'reference-default' | 'shop-measured' | 'nominal';

/** Immutable casting shrink-scale preset metadata. */
export interface CastingShrinkPreset {
  readonly id: CastingShrinkPresetId;
  readonly displayName: string;
  readonly alloyGroup: 'none' | 'copper' | 'stainless' | 'silver' | 'pewter' | 'zinc';
  /** Uniform isotropic pattern scale factor (>= 1.0, e.g. 1.0156 = +1.56%). */
  readonly scaleFactor: number;
  /** Equivalent nominal linear shrinkage percentage (e.g. 1.56 for 1.56%). */
  readonly shrinkPercent: number;
  /** Published defaults are explicitly tagged 'reference-default' until shop test-bar measured. */
  readonly source: ShrinkScaleSource;
  readonly referenceCitation: string;
}

/** Resin DLP/SLA printer chordal deviation defaults from REFERENCE-SPECS.md §4.4 (<= 1/4 XY pixel). */
export type ResinPrinterPresetId =
  | 'elegoo-saturn-4-ultra'
  | 'formlabs-form-4'
  | 'casting-pattern-default';

export interface ResinPrinterChordPreset {
  readonly id: ResinPrinterPresetId;
  readonly displayName: string;
  readonly xyPixelMm: number;
  readonly chordToleranceMm: number;
  readonly source: 'reference-default';
}

export const RESIN_PRINTER_CHORD_PRESETS: Readonly<
  Record<ResinPrinterPresetId, ResinPrinterChordPreset>
> = RESIN_PRINTER_CHORD_PRESETS_DATA;

/** Validated resin chord tolerance bounds from REFERENCE-SPECS.md §4.4. */
export const RESIN_CHORD_TOLERANCE_RANGE_MM = Object.freeze({
  minMm: 0.005,
  defaultMm: 0.008,
  maxMm: 0.012,
});

/** Reference casting shrink-scale presets (OR-03, REFERENCE-SPECS.md §6). */
export const CASTING_SHRINK_PRESETS: Readonly<
  Record<CastingShrinkPresetId, CastingShrinkPreset>
> = CASTING_SHRINK_PRESETS_DATA;

/** Anchor mode for applying casting shrink / DLP calibration scaling to mesh vertices. */
export type ShrinkScaleAnchor = 'origin' | 'centroid';

/** Caller specification for casting shrink compensation or per-axis DLP calibration override. */
export interface ShrinkScaleConfig {
  readonly presetId?: CastingShrinkPresetId | undefined;
  /** Optional anisotropic per-axis scale override (sx, sy, sz) for resin DLP calibration or measured test bar. */
  readonly customScale?: Vec3 | undefined;
  /** Provenance label when `customScale` is supplied (defaults to 'shop-measured'). */
  readonly source?: ShrinkScaleSource | undefined;
  /** Point held fixed while scaling (defaults to 'origin'). */
  readonly anchor?: ShrinkScaleAnchor | undefined;
}

/** Resolved per-axis scale factors and provenance metadata attached to exported STL/3MF artifacts. */
export interface ResolvedShrinkScale {
  readonly presetId: CastingShrinkPresetId | 'custom';
  readonly scale: Vec3;
  readonly source: ShrinkScaleSource;
  readonly anchor: ShrinkScaleAnchor;
  readonly displayName: string;
}

/** Retrieve a casting shrink preset by ID. */
export function getCastingShrinkPreset(presetId: CastingShrinkPresetId): CastingShrinkPreset {
  return CASTING_SHRINK_PRESETS[presetId];
}

/** List all casting shrink presets in deterministic order. */
export function listCastingShrinkPresets(): readonly CastingShrinkPreset[] {
  return Object.values(CASTING_SHRINK_PRESETS);
}

/** Resolve a ShrinkScaleConfig into validated per-axis (sx, sy, sz) multipliers and provenance. */
export function resolveShrinkScale(config?: ShrinkScaleConfig): ResolvedShrinkScale {
  const anchor: ShrinkScaleAnchor = config?.anchor ?? 'origin';

  if (config?.customScale !== undefined) {
    const [sx, sy, sz] = config.customScale;
    if (!Number.isFinite(sx) || !Number.isFinite(sy) || !Number.isFinite(sz) || sx <= 0 || sy <= 0 || sz <= 0) {
      throw new RangeError(
        `Custom shrink scale factors must be positive finite numbers, received [${String(sx)}, ${String(sy)}, ${String(sz)}]`,
      );
    }
    const basePreset = config.presetId !== undefined ? CASTING_SHRINK_PRESETS[config.presetId] : null;
    return {
      presetId: config.presetId ?? 'custom',
      scale: [sx, sy, sz],
      source: config.source ?? 'shop-measured',
      anchor,
      displayName:
        basePreset !== null
          ? `${basePreset.displayName} (custom per-axis override)`
          : 'Custom Per-Axis Shrink / DLP Calibration',
    };
  }

  const presetId: CastingShrinkPresetId = config?.presetId ?? 'none';
  const preset = CASTING_SHRINK_PRESETS[presetId];
  return {
    presetId: preset.id,
    scale: [preset.scaleFactor, preset.scaleFactor, preset.scaleFactor],
    source: config?.source ?? preset.source,
    anchor,
    displayName: preset.displayName,
  };
}
