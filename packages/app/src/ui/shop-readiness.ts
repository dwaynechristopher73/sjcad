/**
 * Lightweight main-thread OR-03 (Investment Casting Shrink & Resin DLP Chord) and OR-04
 * (Bridgeport Series I DRO) UI tables & validation helpers.
 *
 * Strictly zero runtime imports from `@sjcad/*` (`P-18` Single-Side Worker Import Guard).
 */

import type {
  CastingShrinkPresetId,
  ResinPrinterPresetId,
} from '@sjcad/interchange';

export type Export3DMachineMode = 'cnc-mill' | 'manual-knee-mill-dro' | 'casting-pattern';

export type ShrinkPresetChoice = CastingShrinkPresetId | 'custom';

export const REFERENCE_DEFAULT_SHRINK_WARNING =
  'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2';

export interface UiCastingShrinkPreset {
  readonly id: CastingShrinkPresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly scaleFactor: number;
  readonly source: 'nominal' | 'reference-default';
}

export const UI_CASTING_SHRINK_PRESETS: readonly UiCastingShrinkPreset[] = [
  { id: 'none', label: 'Unscaled Nominal (1:1)', shortLabel: '1:1', scaleFactor: 1.0, source: 'nominal' },
  { id: 'C83600', label: 'C83600 Red Brass (1.0156×)', shortLabel: 'C83600 1.0156×', scaleFactor: 1.0156, source: 'reference-default' },
  { id: 'C85700', label: 'C85700 Yellow Brass (1.0156×)', shortLabel: 'C85700 1.0156×', scaleFactor: 1.0156, source: 'reference-default' },
  { id: 'C95400', label: 'C95400 Al Bronze (1.0156×)', shortLabel: 'C95400 1.0156×', scaleFactor: 1.0156, source: 'reference-default' },
  { id: 'C65500', label: 'C65500 Si Bronze (1.0156×)', shortLabel: 'C65500 1.0156×', scaleFactor: 1.0156, source: 'reference-default' },
  { id: '316L', label: '316L Stainless (1.0215×)', shortLabel: '316L 1.0215×', scaleFactor: 1.0215, source: 'reference-default' },
  { id: '17-4PH', label: '17-4PH Stainless (1.0215×)', shortLabel: '17-4PH 1.0215×', scaleFactor: 1.0215, source: 'reference-default' },
  { id: 'sterling-925', label: 'Sterling Silver 925 (1.030×)', shortLabel: 'Ag925 1.030×', scaleFactor: 1.03, source: 'reference-default' },
  { id: 'pewter-britannia', label: 'Pewter / Britannia (1.0045×)', shortLabel: 'Pewter 1.0045×', scaleFactor: 1.0045, source: 'reference-default' },
  { id: 'zinc-zamak', label: 'Zinc / Zamak (1.0115×)', shortLabel: 'Zamak 1.0115×', scaleFactor: 1.0115, source: 'reference-default' },
];

export const UI_SCALE_QUICK_PRESETS: readonly UiCastingShrinkPreset[] = [
  UI_CASTING_SHRINK_PRESETS[0]!, // 1:1
  UI_CASTING_SHRINK_PRESETS[1]!, // C83600
  UI_CASTING_SHRINK_PRESETS[5]!, // 316L
  UI_CASTING_SHRINK_PRESETS[7]!, // Ag925
];

export interface UiResinChordPreset {
  readonly id: '' | ResinPrinterPresetId;
  readonly label: string;
  readonly chordToleranceMm: number | null;
}

export const UI_RESIN_CHORD_PRESETS: readonly UiResinChordPreset[] = [
  { id: '', label: 'Standard Viewport Mesh (Default)', chordToleranceMm: null },
  { id: 'elegoo-saturn-4-ultra', label: 'Elegoo Saturn 4 Ultra (0.005 mm)', chordToleranceMm: 0.005 },
  { id: 'casting-pattern-default', label: 'Resin Pattern Band (0.008 mm)', chordToleranceMm: 0.008 },
  { id: 'formlabs-form-4', label: 'Formlabs Form 4 (0.012 mm)', chordToleranceMm: 0.012 },
];

export function isReferenceDefaultShrinkPreset(choice: ShrinkPresetChoice): boolean {
  if (choice === 'none' || choice === 'custom') {
    return false;
  }
  const found = UI_CASTING_SHRINK_PRESETS.find((p) => p.id === choice);
  return found?.source === 'reference-default';
}

export type ReciprocalShrinkResult =
  | { readonly ok: true; readonly lCadMm: number; readonly lMetalMm: number; readonly sTotal: number }
  | { readonly ok: false; readonly error: string };

/**
 * Compute exact reciprocal casting shrink factor `S_total = L_cad / L_metal` per
 * `MEASUREMENT-KIT.md` Test 2 & `A1` §3.3 (never linear `1 + s` approximation).
 */
export function computeReciprocalShrinkFactor(
  lCadRaw: string,
  lMetalRaw: string,
): ReciprocalShrinkResult {
  const lCadMm = Number(lCadRaw.trim());
  const lMetalMm = Number(lMetalRaw.trim());
  if (!Number.isFinite(lCadMm) || lCadMm <= 0) {
    return { ok: false, error: 'Measured L_cad (mm) must be a positive finite number.' };
  }
  if (!Number.isFinite(lMetalMm) || lMetalMm <= 0) {
    return { ok: false, error: 'Measured L_metal (mm) must be a positive finite number.' };
  }
  const sTotal = lCadMm / lMetalMm;
  if (!Number.isFinite(sTotal) || sTotal < 0.5 || sTotal > 2.0) {
    return { ok: false, error: `Computed S_total (${sTotal.toFixed(5)}×) is outside safe casting bounds [0.5, 2.0].` };
  }
  return { ok: true, lCadMm, lMetalMm, sTotal };
}
