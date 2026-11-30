/**
 * Declarative static catalog data for belt specialty presets and global size conversion
 * matrices (`W12-R5b`).
 *
 * Imported synchronously by Node/Vitest (zero `node:fs`, zero `fetch`, zero `@sjcad/app`).
 * Swapped for an empty hydration store in Vite browser/worker builds and populated once
 * from SW-precached `/knowledge/leather-knowledge-v1.json`.
 */

import type {
  BeltAlphaSize,
  BeltSizeCategory,
  BeltSpecialtyPresetId,
  BeltSpecialtyPresetSpec,
} from './belt-sizing-engine.js';

const MM_PER_INCH = 25.4;

export interface BeltGlobalSizeRow {
  readonly alpha: BeltAlphaSize;
  readonly usInches: number;
  readonly euCm: number;
}

export interface BeltSizingNotesCatalog {
  readonly baseTemplate: string;
  readonly womensNote: string;
  readonly longHideNote: string;
}

const DEFAULT_US_BUCKLE_FOLD_MM = 2.0 * MM_PER_INCH;
const DEFAULT_US_TIP_LENGTH_MM = 5.5 * MM_PER_INCH;
const DEFAULT_EU_TIP_LENGTH_MM = 150.0;
const DEFAULT_IWB_HOLSTER_ALLOWANCE_MM = 2.0 * MM_PER_INCH;

export const BELT_SPECIALTY_PRESETS_DATA: Record<BeltSpecialtyPresetId, BeltSpecialtyPresetSpec> = {
  dress: {
    id: 'dress',
    label: 'Classic Dress Belt',
    defaultWidthMm: 31.75,
    defaultThicknessMm: 3.4,
    defaultBuckleFoldMm: DEFAULT_US_BUCKLE_FOLD_MM,
    defaultTipLengthMm: DEFAULT_US_TIP_LENGTH_MM,
    defaultHoleCount: 5,
    defaultHolePitchMm: MM_PER_INCH,
    iwbHolsterAllowanceMm: 0,
    defaultStitchMarginMm: 3.25,
    notes: '1.25 in dress strap; 5 holes @ 1.0 in (US) or 25 mm (EU); sleek chape skive.',
  },
  'heavy-gun-iwb': {
    id: 'heavy-gun-iwb',
    label: 'Heavy Concealed Carry Gun Belt (IWB)',
    defaultWidthMm: 38.1,
    defaultThicknessMm: 6.4,
    defaultBuckleFoldMm: 65.0,
    defaultTipLengthMm: DEFAULT_US_TIP_LENGTH_MM,
    defaultHoleCount: 7,
    defaultHolePitchMm: 19.05,
    iwbHolsterAllowanceMm: DEFAULT_IWB_HOLSTER_ALLOWANCE_MM,
    defaultStitchMarginMm: 4.25,
    notes:
      '1.50 in dual/tri-layer CCW gun belt; includes +50.8 mm (+2 in) IWB holster allowance & 7 micro-step 3/4 in holes.',
  },
  'heavy-gun-owb': {
    id: 'heavy-gun-owb',
    label: 'Heavy Carry Gun Belt (OWB)',
    defaultWidthMm: 38.1,
    defaultThicknessMm: 6.0,
    defaultBuckleFoldMm: 65.0,
    defaultTipLengthMm: DEFAULT_US_TIP_LENGTH_MM,
    defaultHoleCount: 7,
    defaultHolePitchMm: 19.05,
    iwbHolsterAllowanceMm: MM_PER_INCH,
    defaultStitchMarginMm: 4.25,
    notes: '1.50 in OWB carry belt; +25.4 mm (+1 in) pancake-loop allowance & 7 holes @ 3/4 in.',
  },
  'sam-browne': {
    id: 'sam-browne',
    label: 'Sam Browne Outer Duty Belt',
    defaultWidthMm: 50.8,
    defaultThicknessMm: 6.4,
    defaultBuckleFoldMm: 70.0,
    defaultTipLengthMm: 152.4,
    defaultHoleCount: 7,
    defaultHolePitchMm: MM_PER_INCH,
    iwbHolsterAllowanceMm: 4.0 * MM_PER_INCH,
    defaultStitchMarginMm: 4.5,
    notes:
      '2.0 in law-enforcement outer duty rig worn over uniform + inner garrison underbelt (Safariland +4 in rule).',
  },
  ranger: {
    id: 'ranger',
    label: 'Western / Ranger Tapered Billet Belt',
    defaultWidthMm: 38.1,
    defaultThicknessMm: 5.0,
    defaultBuckleFoldMm: 60.0,
    defaultTipLengthMm: DEFAULT_US_TIP_LENGTH_MM,
    defaultHoleCount: 5,
    defaultHolePitchMm: MM_PER_INCH,
    iwbHolsterAllowanceMm: 0,
    defaultStitchMarginMm: 4.0,
    taperedBilletWidthMm: 25.4,
    notes: '1.50 in main body with stitched-on 1.00 in narrow buckle chape & billet end.',
  },
  'h-buckle': {
    id: 'h-buckle',
    label: 'Reversible H-Buckle / Plaque Stud Belt',
    defaultWidthMm: 32.0,
    defaultThicknessMm: 3.2,
    defaultBuckleFoldMm: 0,
    defaultTipLengthMm: DEFAULT_EU_TIP_LENGTH_MM,
    defaultHoleCount: 5,
    defaultHolePitchMm: 25.0,
    iwbHolsterAllowanceMm: 0,
    defaultStitchMarginMm: 3.0,
    notes:
      'Zero sewn chape fold (F = 0); attaches to rear plaque stud/peg with EU 25 mm hole pitch.',
  },
  ratchet: {
    id: 'ratchet',
    label: 'Micro-Adjust Ratchet Track Belt',
    defaultWidthMm: 35.0,
    defaultThicknessMm: 4.0,
    defaultBuckleFoldMm: 25.0,
    defaultTipLengthMm: 152.4,
    defaultHoleCount: 0,
    defaultHolePitchMm: 6.35,
    iwbHolsterAllowanceMm: 0,
    defaultStitchMarginMm: 3.5,
    ratchetTrackLengthMm: 254.0,
    ratchetIncrementMm: 6.35,
    notes:
      'Zero punched holes; hidden 10 in (254 mm) track providing 40 positions @ 1/4 in (6.35 mm) increments.',
  },
  contoured: {
    id: 'contoured',
    label: 'Contoured Curved-Waist Belt',
    defaultWidthMm: 45.0,
    defaultThicknessMm: 4.2,
    defaultBuckleFoldMm: DEFAULT_US_BUCKLE_FOLD_MM,
    defaultTipLengthMm: DEFAULT_US_TIP_LENGTH_MM,
    defaultHoleCount: 5,
    defaultHolePitchMm: MM_PER_INCH,
    iwbHolsterAllowanceMm: 0,
    defaultStitchMarginMm: 3.5,
    defaultTorsoTaperAngleDeg: 10.0,
    notes:
      'Concentric circular-arc strap matching human waist-to-hip frustum cone to eliminate upper-edge back gaping.',
  },
};

export const BELT_SIZE_ROWS_DATA: Record<BeltSizeCategory, BeltGlobalSizeRow[]> = {
  mens: [
    { alpha: 'XXS', usInches: 24, euCm: 60 },
    { alpha: 'XS', usInches: 26, euCm: 65 },
    { alpha: 'S', usInches: 30, euCm: 75 },
    { alpha: 'M', usInches: 34, euCm: 85 },
    { alpha: 'L', usInches: 38, euCm: 95 },
    { alpha: 'XL', usInches: 42, euCm: 105 },
    { alpha: '2XL', usInches: 46, euCm: 115 },
    { alpha: '3XL', usInches: 50, euCm: 125 },
    { alpha: '4XL', usInches: 54, euCm: 135 },
  ],
  womens: [
    { alpha: 'XXS', usInches: 24, euCm: 60 },
    { alpha: 'XS', usInches: 26, euCm: 65 },
    { alpha: 'S', usInches: 29, euCm: 75 },
    { alpha: 'M', usInches: 32, euCm: 80 },
    { alpha: 'L', usInches: 35, euCm: 90 },
    { alpha: 'XL', usInches: 39, euCm: 100 },
    { alpha: '2XL', usInches: 43, euCm: 110 },
    { alpha: '3XL', usInches: 47, euCm: 120 },
    { alpha: '4XL', usInches: 51, euCm: 130 },
  ],
  youth: [
    { alpha: 'XXS', usInches: 20, euCm: 50 },
    { alpha: 'XS', usInches: 22, euCm: 55 },
    { alpha: 'S', usInches: 24, euCm: 60 },
    { alpha: 'M', usInches: 26, euCm: 65 },
    { alpha: 'L', usInches: 28, euCm: 70 },
    { alpha: 'XL', usInches: 30, euCm: 75 },
  ],
  'big-and-tall': [
    { alpha: '2XL', usInches: 46, euCm: 115 },
    { alpha: '3XL', usInches: 50, euCm: 125 },
    { alpha: '4XL', usInches: 54, euCm: 135 },
  ],
};

export const BELT_SIZING_NOTES_DATA: BeltSizingNotesCatalog = {
  baseTemplate:
    'Canonical D1 = {canonicalDatumMm} mm ({usInches}" US/UK, {euCm} cm EU/JP, Alpha {alpha}).',
  womensNote: ' Account for wear rise: high-waist is 1-2 sizes smaller than low-hip.',
  longHideNote:
    ' Exceeds standard 50-60 in double-bend length: cut parallel to spine from full side/back or 3-piece spliced shell.',
};
