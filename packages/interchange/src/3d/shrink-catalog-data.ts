import type {
  CastingShrinkPreset,
  CastingShrinkPresetId,
  ResinPrinterChordPreset,
  ResinPrinterPresetId,
} from './shrink-presets.js';

export const RESIN_PRINTER_CHORD_PRESETS_DATA: Readonly<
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

export const CASTING_SHRINK_PRESETS_DATA: Readonly<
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
