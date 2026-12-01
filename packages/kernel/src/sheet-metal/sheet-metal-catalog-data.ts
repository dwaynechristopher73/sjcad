import type { SheetMetalMaterialPreset, SheetMetalMaterialPresetId } from './sheet-metal-schema.js';

/** Pure declarative sheet-metal air-bending alloy presets (swapped by Vite knowledge-pack plugin). */
export const SHEET_METAL_MATERIAL_PRESETS_DATA: Readonly<
  Record<SheetMetalMaterialPresetId, SheetMetalMaterialPreset>
> = Object.freeze({
  mild_steel_crs: Object.freeze({
    id: 'mild_steel_crs',
    label: 'Mild Steel (CRS 1008/1018 / A36)',
    defaultKFactor: 0.4,
    sharpBendKFactor: 0.33,
    largeRadiusKFactor: 0.44,
    minInsideRadiusMultipleT: 1.0,
    recommendedVDieMultipleT: 8.0,
    source: 'reference-default',
    notes: 'Baseline 1.0x bend force air-bending reference; override with shop 90 deg coupon.',
  }),
  stainless_304: Object.freeze({
    id: 'stainless_304',
    label: '304 Stainless Steel',
    defaultKFactor: 0.44,
    sharpBendKFactor: 0.42,
    largeRadiusKFactor: 0.45,
    minInsideRadiusMultipleT: 1.5,
    recommendedVDieMultipleT: 10.0,
    source: 'reference-default',
    notes: '~1.5x mild-steel press tonnage, 2-4 deg springback; avoid Ri < 1.5T.',
  }),
  aluminum_5052_h32: Object.freeze({
    id: 'aluminum_5052_h32',
    label: '5052-H32 Aluminum',
    defaultKFactor: 0.4,
    sharpBendKFactor: 0.38,
    largeRadiusKFactor: 0.42,
    minInsideRadiusMultipleT: 1.0,
    recommendedVDieMultipleT: 8.0,
    source: 'reference-default',
    notes: 'Formable aluminum alloy suited for bent hoppers and enclosures.',
  }),
  aluminum_6061_t6: Object.freeze({
    id: 'aluminum_6061_t6',
    label: '6061-T6 Aluminum',
    defaultKFactor: 0.45,
    sharpBendKFactor: 0.44,
    largeRadiusKFactor: 0.48,
    minInsideRadiusMultipleT: 2.0,
    recommendedVDieMultipleT: 10.0,
    source: 'reference-default',
    notes: 'High cracking risk if Ri < 2.0T; bend perpendicular to rolling grain.',
  }),
});
