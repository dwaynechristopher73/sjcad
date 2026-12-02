import type { MaterialCompensationPresetV1 } from './material-compensation.js';

// Exact reciprocal deltas for the 10 legacy CASTING_SHRINK_PRESETS so 1 / (1 + delta) === legacyScaleFactor (<= 1e-15).
const D_10156 = 1 / 1.0156 - 1;
const D_10215 = 1 / 1.0215 - 1;
const D_10300 = 1 / 1.03 - 1;
const D_10045 = 1 / 1.0045 - 1;
const D_10115 = 1 / 1.0115 - 1;

type Row = readonly [
  id: string,
  displayName: string,
  family: MaterialCompensationPresetV1['family'],
  delta: number | readonly [number, number, number],
  role: MaterialCompensationPresetV1['recommendedRole'],
  notes: string,
  citation: string,
];

const C_REF6 = 'REFERENCE-SPECS.md §6';
const C_MOLD = 'Plastics Mold Handbook';
const C_FDM = '3DP metrology ref';
const C_CER = 'Ceramic firing table';
const C_BIL = 'Nominal 1:1 stock';

const ROWS: readonly Row[] = [
  // 1. Casting Metals — Shrinking (14)
  ['C83600', 'C83600 Red Brass', 'casting-metal', D_10156, 'positive-pattern', 'Red brass casting shrink.', C_REF6],
  ['C85700', 'C85700 Yellow Brass', 'casting-metal', D_10156, 'positive-pattern', 'Yellow brass casting shrink.', C_REF6],
  ['C95400', 'C95400 Aluminum Bronze', 'casting-metal', D_10156, 'positive-pattern', 'Al bronze casting shrink.', C_REF6],
  ['C65500', 'C65500 Silicon Bronze', 'casting-metal', D_10156, 'positive-pattern', 'Si bronze casting shrink.', C_REF6],
  ['316L', 'Stainless Steel 316L', 'casting-metal', D_10215, 'positive-pattern', '316L investment shrink.', C_REF6],
  ['17-4PH', 'Stainless Steel 17-4PH', 'casting-metal', D_10215, 'positive-pattern', '17-4PH investment shrink.', C_REF6],
  ['sterling-925', 'Sterling Silver 925', 'casting-metal', D_10300, 'positive-pattern', 'Ag925 investment shrink.', C_REF6],
  ['pewter-britannia', 'Pewter / Britannia Metal', 'casting-metal', D_10045, 'positive-pattern', 'Tin-alloy casting shrink.', C_REF6],
  ['zinc-zamak', 'Zinc / Zamak (2,3,5)', 'casting-metal', D_10115, 'positive-pattern', 'Zamak die/spin shrink.', C_REF6],
  ['gold-14k', '14K Gold', 'casting-metal', -0.017, 'positive-pattern', '14K Au lost-wax shrink.', 'Jewelry casting ref'],
  ['gold-18k', '18K Gold', 'casting-metal', -0.019, 'positive-pattern', '18K Au lost-wax shrink.', 'Jewelry casting ref'],
  ['aluminum-a356', 'Aluminum A356-T6', 'casting-metal', -0.013, 'positive-pattern', 'A356 casting shrink.', 'AFS Handbook'],
  ['gray-cast-iron', 'Gray Cast Iron', 'casting-metal', -0.01, 'positive-pattern', 'Gray iron shrink.', 'AFS Handbook'],
  ['ductile-cast-iron', 'Ductile Cast Iron', 'casting-metal', -0.011, 'positive-pattern', 'Ductile iron shrink.', 'AFS Handbook'],

  // 2. Expanding & Low-Melt Alloys (4)
  ['bismuth-pure', 'Pure Bismuth (Bi)', 'expanding-alloy', 0.011, 'mold-cavity', 'Expands +1.10%; scale DOWN.', 'ASM Metals Handbook'],
  ['cerrotru-bi58-sn42', 'Cerrotru (Bi58-Sn42)', 'expanding-alloy', 0.0008, 'mold-cavity', 'Slight +0.08% expansion.', 'Cerro datasheet'],
  ['cerrobend-bi-pb-sn-cd', 'Cerrobend Low-Melt', 'expanding-alloy', 0.004, 'mold-cavity', 'Expands +0.40%; scale DOWN.', 'Cerro datasheet'],
  ['type-metal-pb-sb-sn', 'Type Metal (Pb-Sb-Sn)', 'expanding-alloy', 0.002, 'mold-cavity', 'Expands +0.20%; scale DOWN.', 'Foundry metallurgy'],

  // 3. Plasters, Gypsum & Investment (4)
  ['plaster-of-paris', 'Plaster of Paris', 'plaster-gypsum', 0.002, 'mold-cavity', 'Setting expansion +0.20%.', 'USG Gypsum'],
  ['hydrocal-fgr95', 'Hydrocal FGR-95 Plaster', 'plaster-gypsum', 0.0015, 'mold-cavity', 'Setting expansion +0.15%.', 'USG Hydrocal'],
  ['dental-die-stone', 'Type IV Dental Die Stone', 'plaster-gypsum', 0.001, 'mold-cavity', 'Setting expansion +0.10%.', 'ISO 6873'],
  ['jewelry-gypsum-investment', 'Jewelry Gypsum Investment', 'plaster-gypsum', 0.011, 'mold-cavity', 'Thermal+set expansion +1.10%.', 'Kerr/R&R ref'],

  // 4. Mold Rubbers & Silicones (4)
  ['platinum-cure-silicone', 'Platinum-Cure Silicone', 'mold-rubber-silicone', 0.0, 'mold-cavity', 'Negligible shrink (1:1).', 'Smooth-On'],
  ['tin-cure-silicone', 'Tin-Cure Silicone', 'mold-rubber-silicone', -0.005, 'mold-cavity', 'Condensation shrink -0.50%.', 'Smooth-On'],
  ['polyurethane-mold-rubber', 'Polyurethane Mold Rubber', 'mold-rubber-silicone', -0.002, 'mold-cavity', 'Cure shrink -0.20%.', 'Smooth-On'],
  ['liquid-latex', 'Liquid Latex Rubber', 'mold-rubber-silicone', -0.04, 'mold-cavity', 'Drying shrink -4.00%.', 'Industrial latex ref'],

  // 5. Casting Resins & Waxes (4)
  ['epoxy-casting-resin', 'Epoxy Casting Resin', 'casting-resin-wax', -0.001, 'mold-cavity', 'Low-exotherm shrink -0.10%.', 'Epoxy datasheet'],
  ['polyurethane-casting-resin', 'Polyurethane Casting Resin', 'casting-resin-wax', -0.0035, 'mold-cavity', 'Fast-cast shrink -0.35%.', 'Smooth-Cast'],
  ['polyester-casting-resin', 'Polyester Casting Resin', 'casting-resin-wax', -0.02, 'mold-cavity', 'Exothermic shrink -2.00%.', 'Polyester ref'],
  ['injection-lost-wax', 'Lost-Wax Pattern Wax', 'casting-resin-wax', -0.011, 'mold-cavity', 'Injected wax shrink -1.10%.', 'Ferris/Freeman'],

  // 6. Injection Thermoplastics (10, including anisotropic inj-pa66-gf30)
  ['inj-abs', 'Injection ABS', 'injection-thermoplastic', -0.005, 'mold-cavity', 'Amorphous ABS -0.50%.', C_MOLD],
  ['inj-pla', 'Injection PLA', 'injection-thermoplastic', -0.003, 'mold-cavity', 'Injection PLA -0.30%.', C_MOLD],
  ['inj-pc', 'Injection Polycarbonate', 'injection-thermoplastic', -0.006, 'mold-cavity', 'Amorphous PC -0.60%.', C_MOLD],
  ['inj-pmma', 'Injection Acrylic (PMMA)', 'injection-thermoplastic', -0.005, 'mold-cavity', 'Optical PMMA -0.50%.', C_MOLD],
  ['inj-pom-delrin', 'Injection POM (Delrin)', 'injection-thermoplastic', -0.02, 'mold-cavity', 'Semi-crystalline POM -2.00%.', C_MOLD],
  ['inj-pa66-nylon', 'Injection PA66 Nylon', 'injection-thermoplastic', -0.015, 'mold-cavity', 'Unfilled PA66 -1.50%.', C_MOLD],
  ['inj-pp', 'Injection Polypropylene', 'injection-thermoplastic', -0.018, 'mold-cavity', 'Semi-crystalline PP -1.80%.', C_MOLD],
  ['inj-hdpe', 'Injection HDPE', 'injection-thermoplastic', -0.025, 'mold-cavity', 'Crystalline HDPE -2.50%.', C_MOLD],
  ['inj-tpu', 'Injection TPU', 'injection-thermoplastic', -0.01, 'mold-cavity', 'Elastomer TPU -1.00%.', C_MOLD],
  ['inj-pa66-gf30', 'Injection PA66-GF30 (Anisotropic)', 'injection-thermoplastic', [-0.004, -0.01, -0.01], 'mold-cavity', 'Flow X -0.40%, transverse Y/Z -1.00%; Mode A mesh/2D.', 'Zytel 70G30'],

  // 7. 3D Printing Materials (7)
  ['dlp-castable-resin', 'DLP Castable Resin', '3dp-material', -0.005, 'positive-pattern', 'UV cure shrink -0.50%.', C_FDM],
  ['dlp-standard-tough-resin', 'DLP Standard/Tough Resin', '3dp-material', -0.004, 'direct-part', 'UV cure shrink -0.40%.', C_FDM],
  ['fdm-pla', 'FDM PLA', '3dp-material', -0.002, 'direct-part', 'Thermal shrink -0.20%.', C_FDM],
  ['fdm-petg', 'FDM PETG', '3dp-material', -0.003, 'direct-part', 'Thermal shrink -0.30%.', C_FDM],
  ['fdm-abs-asa', 'FDM ABS / ASA', '3dp-material', -0.007, 'direct-part', 'Thermal shrink -0.70%.', C_FDM],
  ['fdm-nylon', 'FDM PA / Nylon', '3dp-material', -0.012, 'direct-part', 'Thermal shrink -1.20%.', C_FDM],
  ['sls-pa12', 'SLS / MJF PA12', '3dp-material', -0.022, 'direct-part', 'Powder-bed shrink -2.20%.', 'EOS/HP PA12'],

  // 8. Ceramics, Clay & Metal Clay (4)
  ['ceramic-earthenware', 'Earthenware Clay', 'ceramic-clay', -0.06, 'mold-cavity', 'Drying+firing -6.00%.', C_CER],
  ['ceramic-stoneware', 'Stoneware Clay', 'ceramic-clay', -0.11, 'mold-cavity', 'Firing shrink -11.00%.', C_CER],
  ['ceramic-porcelain', 'Porcelain Clay', 'ceramic-clay', -0.135, 'mold-cavity', 'Vitrification -13.50%.', C_CER],
  ['silver-metal-clay', 'Fine Silver Metal Clay', 'ceramic-clay', -0.1, 'mold-cavity', 'Sintering shrink -10.00%.', 'PMC3'],

  // 9. Zero-Change / Stable Stock (9)
  ['none', 'Unscaled Nominal (1:1)', 'stable-stock', 0.0, 'direct-part', 'Nominal 1:1 CAD.', C_REF6],
  ['billet-6061-t6', 'Billet Aluminum 6061-T6', 'stable-stock', 0.0, 'direct-part', 'Subtractive billet 1:1.', C_BIL],
  ['billet-316l-ss', 'Billet Stainless 316L', 'stable-stock', 0.0, 'direct-part', 'Subtractive billet 1:1.', C_BIL],
  ['billet-c36000-brass', 'Billet C36000 Brass', 'stable-stock', 0.0, 'direct-part', 'Wrought brass 1:1.', C_BIL],
  ['billet-4140-steel', 'Billet 4140 Alloy Steel', 'stable-stock', 0.0, 'direct-part', 'Machined steel 1:1.', C_BIL],
  ['billet-cuni18zn20', 'German Silver (CuNi18Zn20)', 'stable-stock', 0.0, 'direct-part', 'Horology plate 1:1.', C_BIL],
  ['sheet-metal-bulk', 'Sheet Metal Stock', 'stable-stock', 0.0, 'direct-part', 'Bulk 1:1; bends use K-factor.', C_BIL],
  ['cast-acrylic-sheet', 'Cast Acrylic Laser Sheet', 'stable-stock', 0.0, 'direct-part', 'Bulk 1:1; laser uses kerf.', C_BIL],
  ['leather-hide-bulk', 'Leather Hide (Flat/Wet-Mold)', 'stable-stock', 0.0, 'direct-part', 'Bulk 1:1; stretch uses OR-13.', 'OR-13/OR-17'],
];

/**
 * Pure declarative 9-family, 60-preset bidirectional material compensation catalog (`OR-16`, `R16` §4.2).
 * Swapped in browser builds by `knowledge-pack-vite-plugin.ts` -> `/knowledge/material-compensation-v1.json` (+0 B JS).
 */
export const MATERIAL_COMPENSATION_PRESETS_DATA: readonly MaterialCompensationPresetV1[] = Object.freeze(
  ROWS.map(([id, displayName, family, d, recommendedRole, notes, referenceCitation]) => {
    const frac: readonly [number, number, number] =
      typeof d === 'number' ? Object.freeze([d, d, d] as const) : Object.freeze([d[0], d[1], d[2]] as const);
    const anisotropic = Math.abs(frac[0] - frac[1]) > 1e-12 || Math.abs(frac[1] - frac[2]) > 1e-12;
    const avg = (frac[0] + frac[1] + frac[2]) / 3;
    const behavior: MaterialCompensationPresetV1['behavior'] =
      avg < 0 ? 'shrinkage' : avg > 0 ? 'expansion' : 'stable';
    return Object.freeze({
      id,
      displayName,
      family,
      behavior,
      linearChangeFraction: frac,
      anisotropic,
      recommendedRole,
      provenance: behavior === 'stable' ? 'nominal' : 'reference-default',
      notes,
      referenceCitation,
    });
  }),
);
