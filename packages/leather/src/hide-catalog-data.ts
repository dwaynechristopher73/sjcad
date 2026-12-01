import type {
  BuckleHardwareFinish,
  BuckleHardwareFinishId,
  HideMaterialProfile,
  LeatherColorId,
  LeatherColorSwatch,
  LeatherTanneryId,
} from './hide-library.js';

export const OWNER_TANNERIES_DATA: Readonly<Record<LeatherTanneryId, string>> = Object.freeze({
  horween: 'Horween Leathers',
  'wickett-and-craig': 'Wickett & Craig',
  tasman: 'Tasman',
  wyny: 'WYNY',
});

export const OWNER_HIDE_LIBRARY_DATA: readonly HideMaterialProfile[] = Object.freeze([
  Object.freeze({
    id: 'horween-veg-retan-full-grain',
    tannery: 'horween',
    tanneryDisplayName: OWNER_TANNERIES_DATA.horween,
    name: 'Horween Veg-Retan Full-Grain',
    tannage: 'veg-retan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([3.5, 9.0] as const),
    defaultIsSplit: false,
    temper: 'medium-firm',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Awaiting MEASUREMENT-KIT.md Tests 3-4 for directional stretch & wet-molding limits.',
  }),
  Object.freeze({
    id: 'wickett-and-craig-veg-tan-bridle',
    tannery: 'wickett-and-craig',
    tanneryDisplayName: OWNER_TANNERIES_DATA['wickett-and-craig'],
    name: 'Wickett & Craig Veg-Tan Bridle / Harness',
    tannage: 'veg-tan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([4.0, 12.0] as const),
    defaultIsSplit: false,
    temper: 'firm',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Primary belt, holster, and structured goods veg-tan stock; stretch limits unmeasured.',
  }),
  Object.freeze({
    id: 'tasman-veg-tan-full-grain',
    tannery: 'tasman',
    tanneryDisplayName: OWNER_TANNERIES_DATA.tasman,
    name: 'Tasman Veg-Tan Full-Grain',
    tannage: 'veg-tan',
    grain: 'full-grain',
    typicalWeightRangeOz: Object.freeze([3.0, 10.0] as const),
    defaultIsSplit: false,
    temper: 'medium',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Owner stocked Tasman veg-tan; directional stretch & wet-molding unmeasured.',
  }),
  Object.freeze({
    id: 'wyny-veg-retan-top-grain',
    tannery: 'wyny',
    tanneryDisplayName: OWNER_TANNERIES_DATA.wyny,
    name: 'WYNY Veg-Retan Top-Grain',
    tannage: 'veg-retan',
    grain: 'top-grain',
    typicalWeightRangeOz: Object.freeze([2.5, 8.0] as const),
    defaultIsSplit: true,
    temper: 'medium',
    stretchAlongBackbonePct: undefined,
    stretchAcrossBackbonePct: undefined,
    wetMoldingStretchLimitPct: undefined,
    measurementStatus: 'unmeasured',
    notes: 'Owner stocked WYNY veg-retan; directional stretch & wet-molding unmeasured.',
  }),
]);

export type RawLeatherSwatchTuple = readonly [
  id: LeatherColorId,
  name: string,
  tannery: string,
  physicsProfileId: string,
  colorHex: string,
  edgeHex: string,
  stitchThreadHex: string,
  roughness: number,
  metalness: number,
];

export const RAW_LEATHER_SWATCHES_DATA: readonly RawLeatherSwatchTuple[] = Object.freeze([
  ['horween-english-tan-dublin', 'Horween English Tan Dublin', 'Horween', 'horween-veg-retan-full-grain', '#A56336', '#6E3C1D', '#E5CFA8', 0.62, 0.04],
  ['horween-natural-cxl', 'Horween Natural Chromexcel', 'Horween', 'horween-veg-retan-full-grain', '#B98B5A', '#7D5833', '#EFE2C8', 0.56, 0.05],
  ['horween-color8-cordovan', 'Horween Color #8 Shell Cordovan', 'Horween', 'shell-cordovan-fg', '#4A1D24', '#2B0F14', '#8C4E4E', 0.34, 0.08],
  ['horween-brown-latigo', 'Horween Brown Illini Latigo', 'Horween', 'horween-veg-retan-full-grain', '#5B3624', '#382014', '#C7A982', 0.58, 0.04],
  ['horween-black-latigo', 'Horween Black Illini Latigo', 'Horween', 'horween-veg-retan-full-grain', '#1F1D1C', '#121110', '#4A4846', 0.52, 0.06],
  ['wc-chestnut-bridle', 'Wickett & Craig Chestnut', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#7B3F22', '#4F2613', '#DFC79F', 0.52, 0.05],
  ['wc-tan-bridle', 'Wickett & Craig Tan', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#C48A47', '#8B5E2A', '#F2E5C9', 0.55, 0.04],
  ['wc-burgundy-bridle', 'Wickett & Craig Burgundy', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#5E1D24', '#3A1015', '#C99E8C', 0.48, 0.06],
  ['wc-dark-brown-bridle', 'Wickett & Craig Dark Brown', 'W&C', 'wickett-and-craig-veg-tan-bridle', '#3C251B', '#23140E', '#B69572', 0.52, 0.05],
  ['baker-australian-nut', 'J&FJ Baker Australian Nut', 'Baker', 'oak-bark-bridle-fg', '#6B442A', '#432917', '#D8BE94', 0.54, 0.05],
  ['baker-london-colour', 'J&FJ Baker London Colour', 'Baker', 'oak-bark-bridle-fg', '#C68E4E', '#8C6030', '#F3E7CC', 0.56, 0.04],
  ['baker-russet', 'J&FJ Baker Russet', 'Baker', 'oak-bark-bridle-fg', '#8B4527', '#592914', '#E0C7A0', 0.56, 0.04],
  ['hermes-gold', 'Heritage Gold Calf', 'Calf', 'box-calf-chrome-fg', '#C18845', '#895B26', '#F5EFE2', 0.5, 0.04],
  ['hermes-etoupe', 'Heritage Etoupe Calf', 'Calf', 'box-calf-chrome-fg', '#8C7E71', '#5E5349', '#F2ECE4', 0.55, 0.04],
  ['oxblood-hornback', 'Oxblood Hornback Croc', 'Exotic', 'buttero-veg-tan-fg', '#4A181A', '#2B0D0F', '#7A2A2D', 0.36, 0.08],
  ['navy-alligator', 'Indigo Navy Alligator', 'Exotic', 'buttero-veg-tan-fg', '#273B63', '#182540', '#536A94', 0.44, 0.06],
  ['chocolate-lizard', 'Espresso Teju Lizard', 'Exotic', 'buttero-veg-tan-fg', '#362018', '#21130D', '#634334', 0.4, 0.07],
] as const);

export const LEATHER_COLOR_SWATCHES_DATA: readonly LeatherColorSwatch[] = Object.freeze(
  RAW_LEATHER_SWATCHES_DATA.map(
    ([
      id,
      name,
      tannery,
      physicsProfileId,
      colorHex,
      edgeHex,
      stitchThreadHex,
      roughness,
      metalness,
    ]) =>
      Object.freeze({
        id,
        name,
        tannery,
        tannageLabel: tannery,
        physicsProfileId,
        colorHex,
        edgeHex,
        stitchThreadHex,
        roughness,
        metalness,
      }),
  ),
);

export type RawBuckleFinishTuple = readonly [
  id: BuckleHardwareFinishId,
  name: string,
  colorHex: string,
  roughness: number,
  metalness: number,
];

export const RAW_BUCKLE_FINISHES_DATA: readonly RawBuckleFinishTuple[] = Object.freeze([
  ['natural-brass', 'Solid Natural Brass', '#D4B45A', 0.28, 0.85],
  ['antique-brass', 'Antique Cast Brass', '#9C7E3D', 0.42, 0.78],
  ['polished-nickel', 'Polished Nickel Plate', '#D6D9DE', 0.18, 0.9],
  ['brushed-stainless', 'Brushed 316L Stainless', '#A8B0BA', 0.34, 0.85],
  ['pvd-black', 'PVD Matte Black', '#2A2D32', 0.42, 0.68],
  ['rose-gold', '18k Rose Gold Plate', '#D49A7A', 0.22, 0.88],
] as const);

export const BUCKLE_HARDWARE_FINISHES_DATA: readonly BuckleHardwareFinish[] = Object.freeze(
  RAW_BUCKLE_FINISHES_DATA.map(([id, name, colorHex, roughness, metalness]) =>
    Object.freeze({ id, name, colorHex, roughness, metalness }),
  ),
);
