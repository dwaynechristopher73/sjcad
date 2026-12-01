import type { HardwarePresetKind } from './pattern-schema.js';
import type { HardwarePresetDefaults } from './skiving-and-hardware.js';

/** Pure declarative leathercraft hardware preset table (swapped by Vite knowledge-pack plugin). */
export const HARDWARE_PRESET_SPECS_DATA: Readonly<
  Record<HardwarePresetKind, HardwarePresetDefaults>
> = Object.freeze({
  'rivet-double-cap': Object.freeze({
    preset: 'rivet-double-cap',
    label: 'Double-Cap Rivet',
    primaryDiameterMm: 3.0,
    capOuterDiameterMm: 9.0,
  }),
  'rivet-copper': Object.freeze({
    preset: 'rivet-copper',
    label: '#9 Copper Rivet & Burr',
    primaryDiameterMm: 3.6,
    capOuterDiameterMm: 12.0,
  }),
  'chicago-screw': Object.freeze({
    preset: 'chicago-screw',
    label: 'Chicago Screw (3/16 in Post)',
    primaryDiameterMm: 5.0,
    capOuterDiameterMm: 10.0,
  }),
  'snap-line-20': Object.freeze({
    preset: 'snap-line-20',
    label: 'Line 20 Snap Fastener',
    primaryDiameterMm: 3.2,
    capOuterDiameterMm: 12.7,
  }),
  'snap-line-24': Object.freeze({
    preset: 'snap-line-24',
    label: 'Line 24 Heavy Snap Fastener',
    primaryDiameterMm: 3.8,
    capOuterDiameterMm: 15.0,
  }),
  'snap-magnetic': Object.freeze({
    preset: 'snap-magnetic',
    label: 'Magnetic Snap (Twin Prong Slots)',
    primaryDiameterMm: 2.0,
    slotLengthMm: 4.5,
    prongSpacingMm: 12.0,
    prongSlotWidthMm: 2.0,
    capOuterDiameterMm: 18.0,
  }),
  'buckle-prong-slot': Object.freeze({
    preset: 'buckle-prong-slot',
    label: 'Buckle Prong Oblong Slot',
    primaryDiameterMm: 4.5,
    slotLengthMm: 22.0,
  }),
  'sam-browne-stud': Object.freeze({
    preset: 'sam-browne-stud',
    label: 'Sam Browne Stud',
    primaryDiameterMm: 4.0,
    capOuterDiameterMm: 10.0,
  }),
  'grommet-eyelet': Object.freeze({
    preset: 'grommet-eyelet',
    label: '#0 Grommet / Eyelet',
    primaryDiameterMm: 6.35,
    capOuterDiameterMm: 12.7,
  }),
  'custom-round': Object.freeze({
    preset: 'custom-round',
    label: 'Custom Round Hole',
    primaryDiameterMm: 4.0,
  }),
  'custom-oblong': Object.freeze({
    preset: 'custom-oblong',
    label: 'Custom Oblong Slot',
    primaryDiameterMm: 3.5,
    slotLengthMm: 10.0,
  }),
});
