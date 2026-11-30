import type { KerfPreset } from './kerf-library.js';

export const DEFAULT_KERF_PRESETS_DATA: readonly KerfPreset[] = Object.freeze([
  Object.freeze({
    id: 'co2-laser-leather-1.4mm',
    machine: 'CO2 Laser (Trotec Speedy 400 Class)',
    material: 'Veg-Tan / Buffalo Leather',
    thicknessMm: 1.4,
    powerSpeedLabel: '20-30W / 10-30 m/min',
    kerfWidthMm: 0.14,
    source: 'reference_default' as const,
    notes: 'Published CO2 laser baseline on 1.4 mm hide (REFERENCE-SPECS.md §5); replace with shop coupon measurement.',
  }),
  Object.freeze({
    id: 'fiber-laser-steel-1.0mm',
    machine: 'Fiber Laser (Sheet Metal Class)',
    material: 'Thin Steel Sheet',
    thicknessMm: 1.0,
    powerSpeedLabel: 'Standard Thin-Sheet Cut',
    kerfWidthMm: 0.15,
    source: 'reference_default' as const,
    notes: 'Published fiber laser mid-range baseline for 0.5-3.0 mm thin steel (REFERENCE-SPECS.md §5).',
  }),
  Object.freeze({
    id: 'clicker-die-zero-kerf',
    machine: 'Clicker Press (Steel-Rule Die)',
    material: 'Leather (Any Weight)',
    thicknessMm: 0,
    powerSpeedLabel: 'Zero-Kerf Steel Rule Die',
    kerfWidthMm: 0.0,
    source: 'process_zero' as const,
    notes: 'Steel-rule clicker die requires strictly 0.00 mm kerf compensation (OR-02, OR-11).',
  }),
]);
