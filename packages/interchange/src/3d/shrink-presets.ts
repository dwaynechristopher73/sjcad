import type { Vec3 } from '@sjcad/kernel';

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
> = Object.freeze({
  'elegoo-saturn-4-ultra': Object.freeze({
    id: 'elegoo-saturn-4-ultra',
    displayName: 'Elegoo Saturn 4 Ultra (19 µm XY class)',
    xyPixelMm: 0.019,
    chordToleranceMm: 0.005,
    source: 'reference-default',
  }),
  'formlabs-form-4': Object.freeze({
    id: 'formlabs-form-4',
    displayName: 'Formlabs Form 4 (50 µm XY class)',
    xyPixelMm: 0.05,
    chordToleranceMm: 0.012,
    source: 'reference-default',
  }),
  'casting-pattern-default': Object.freeze({
    id: 'casting-pattern-default',
    displayName: 'General Resin Casting Pattern (0.005–0.012 mm band)',
    xyPixelMm: 0.032,
    chordToleranceMm: 0.008,
    source: 'reference-default',
  }),
});

/** Validated resin chord tolerance bounds from REFERENCE-SPECS.md §4.4. */
export const RESIN_CHORD_TOLERANCE_RANGE_MM = Object.freeze({
  minMm: 0.005,
  defaultMm: 0.008,
  maxMm: 0.012,
});

/** Reference casting shrink-scale presets (OR-03, REFERENCE-SPECS.md §6). */
export const CASTING_SHRINK_PRESETS: Readonly<
  Record<CastingShrinkPresetId, CastingShrinkPreset>
> = Object.freeze({
  none: Object.freeze({
    id: 'none',
    displayName: 'Unscaled Nominal (1:1)',
    alloyGroup: 'none',
    scaleFactor: 1.0,
    shrinkPercent: 0.0,
    source: 'nominal',
    referenceCitation: 'Nominal 1:1 CAD dimensions (no shrink compensation)',
  }),
  C83600: Object.freeze({
    id: 'C83600',
    displayName: 'C83600 Leaded Red Brass (Ounce Metal)',
    alloyGroup: 'copper',
    scaleFactor: 1.0156,
    shrinkPercent: 1.56,
    source: 'reference-default',
    referenceCitation: 'CDA C83600 3/16 in/ft (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  C85700: Object.freeze({
    id: 'C85700',
    displayName: 'C85700 Leaded Yellow Casting Brass',
    alloyGroup: 'copper',
    scaleFactor: 1.0156,
    shrinkPercent: 1.56,
    source: 'reference-default',
    referenceCitation: 'CDA C85700 3/16 in/ft (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  C95400: Object.freeze({
    id: 'C95400',
    displayName: 'C95400 Aluminum Bronze',
    alloyGroup: 'copper',
    scaleFactor: 1.0156,
    shrinkPercent: 1.56,
    source: 'reference-default',
    referenceCitation: 'CDA C95400 3/16 in/ft (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  C65500: Object.freeze({
    id: 'C65500',
    displayName: 'C65500 Silicon Bronze',
    alloyGroup: 'copper',
    scaleFactor: 1.0156,
    shrinkPercent: 1.56,
    source: 'reference-default',
    referenceCitation:
      'Foundry practice ~3/16 in/ft (REFERENCE-SPECS.md §6; verify with shop test bar)',
  }),
  '316L': Object.freeze({
    id: '316L',
    displayName: 'Stainless Steel 316L',
    alloyGroup: 'stainless',
    scaleFactor: 1.0215,
    shrinkPercent: 2.15,
    source: 'reference-default',
    referenceCitation:
      'Investment casting foundry reference 2.0–2.3% (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  '17-4PH': Object.freeze({
    id: '17-4PH',
    displayName: 'Stainless Steel 17-4PH',
    alloyGroup: 'stainless',
    scaleFactor: 1.0215,
    shrinkPercent: 2.15,
    source: 'reference-default',
    referenceCitation:
      'Investment casting foundry reference 2.0–2.3% (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  'sterling-925': Object.freeze({
    id: 'sterling-925',
    displayName: 'Sterling Silver 925',
    alloyGroup: 'silver',
    scaleFactor: 1.03,
    shrinkPercent: 3.0,
    source: 'reference-default',
    referenceCitation:
      'Jewelry investment casting resin-to-polished reference 2–3% (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  'pewter-britannia': Object.freeze({
    id: 'pewter-britannia',
    displayName: 'Pewter / Britannia Metal (92–95% Sn)',
    alloyGroup: 'pewter',
    scaleFactor: 1.0045,
    shrinkPercent: 0.45,
    source: 'reference-default',
    referenceCitation:
      'Patternmaker tin-alloy reference 0.3–0.6% (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
  'zinc-zamak': Object.freeze({
    id: 'zinc-zamak',
    displayName: 'Zinc / Zamak (2, 3, 5)',
    alloyGroup: 'zinc',
    scaleFactor: 1.0115,
    shrinkPercent: 1.15,
    source: 'reference-default',
    referenceCitation:
      'Die-casting/patternmaker reference 0.6–1.3% (REFERENCE-SPECS.md §6; override with shop test bar)',
  }),
});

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
