/**
 * Declarative static DFM message & remediation catalog for `DFM-L01`..`DFM-L12` (`W12-R5b`).
 *
 * Imported synchronously by Node/Vitest (zero `node:fs`, zero `fetch`, zero `@sjcad/app`).
 * Swapped for an empty hydration store in Vite browser/worker builds and populated once
 * from SW-precached `/knowledge/leather-knowledge-v1.json`.
 */

export type LeatherDFMMessageKey =
  | 'DFM-L01'
  | 'DFM-L02'
  | 'DFM-L03-fold'
  | 'DFM-L03-hole'
  | 'DFM-L04'
  | 'DFM-L05'
  | 'DFM-L06'
  | 'DFM-L07'
  | 'DFM-L08'
  | 'DFM-L09-margin'
  | 'DFM-L09-spine'
  | 'DFM-L10-textile'
  | 'DFM-L10-wax'
  | 'DFM-L11-stack'
  | 'DFM-L11-chape'
  | 'DFM-L11-lug'
  | 'DFM-L12-route-40t'
  | 'DFM-L12-two-hit';

export interface LeatherDFMMessageEntry {
  readonly title: string;
  readonly message: string;
  readonly remedy: string;
}

export const LEATHER_DFM_MESSAGES_DATA: Record<LeatherDFMMessageKey, LeatherDFMMessageEntry> = {
  'DFM-L01': {
    title: 'Steel-Core Nominal Centerline Clearance (>= 2.0 mm)',
    message:
      'Core inset ({coreInsetMm} mm) minus stitch margin ({stitchEdgeMarginMm} mm) yields {actualClearance} mm clearance, below mandatory {minClearance} mm needle clearance.',
    remedy:
      'Increase coreInsetMm to at least {minInsetMm} mm to prevent Cobra Class 4 needle strike.{maxCoreWidthNote}',
  },
  'DFM-L02': {
    title: 'Rigid Core Corner-Radius Guard',
    message:
      'Rigid core minimum corner radius ({radiusMm} mm) is below mandatory {minRadiusMm} mm minimum; sharp corners slice through leather under flex.',
    remedy: 'Fillet all rigid core corners to R >= {minRadiusMm} mm and deburr edges.',
  },
  'DFM-L03-fold': {
    title: 'Core Enters Buckle-Fold Clearance Zone',
    message:
      'Rigid core starts at {coreStartMm} mm, entering the buckle-fold exclusion zone (< F + 25 mm = {minStartMm} mm).',
    remedy: 'Truncate rigid core so it starts at >= {minStartMm} mm past the chape tail.',
  },
  'DFM-L03-hole': {
    title: 'Insufficient Concentric Core-Hole Radial Clearance',
    message:
      'Core hole radial clearance ({clearanceMm} mm) is below mandatory {minClearanceMm} mm clearance around leather holes.',
    remedy:
      'Terminate core before sizing holes or enlarge concentric core cutouts by >= +{minClearanceMm} mm radially.',
  },
  'DFM-L04': {
    title: 'CO2 Laser Toxic-Fume Safety Interlock',
    message: 'Ply "{plyLabel}" ({materialRef}) is BANNED from CO2 laser cutting.{banReasonNote}',
    remedy:
      'Remove ply from CO2 laser SVG export and route strictly to Clicker Die DXF, CNC/waterjet, or mechanical shear.',
  },
  'DFM-L05': {
    title: 'Raw Burnish Conflict With Non-Burnishable Ply',
    message:
      'Edge strategy "raw-burnish" conflicts with non-burnishable ply "{plyLabel}"; raw burnishing produces fuzzy stepped edges.',
    remedy: 'Switch to "edge-paint-multi-coat", "remborde-turned", or "recessed-step-liner".',
  },
  'DFM-L06': {
    title: 'Curved-Lamination Inner Liner Buckle Risk',
    message:
      'Flat-glued stack bent to R={mandrelMm} mm develops {absPct}% inner compressive strain (> {thresholdPct}% ripple threshold; k_eff={kEff}).',
    remedy:
      'Glue over a curved mandrel (R={recommendedMandrelMm} mm) or mask a {dryHingeMm} mm dry-hinge slip zone.',
  },
  'DFM-L07': {
    title: 'Skive Target Violates Minimum Safe Thickness Floor',
    message:
      'Skive on ply "{plyLabel}"{zoneNote} targets {targetMm} mm, below safe floor {floorMm} mm.',
    remedy:
      'Clamp skive targetEdgeThicknessMm to >= {floorMm} mm to prevent grain crack or stitch tear-out.',
  },
  'DFM-L08': {
    title: 'Chrome-Tan Galvanic Metal Corrosion Hazard',
    message:
      'Ply "{plyLabel}" carries chrome-salt corrosion risk on "{productType}" in contact with blued/carbon steel or watch cases.',
    remedy:
      'Replace with 100% pure vegetable-tanned leather (grain-in), Alcantara, or Pacific Silvercloth.',
  },
  'DFM-L09-margin': {
    title: 'Insufficient RFID Faraday Shadow Margin',
    message:
      'RFID shielding extends only {marginMm} mm past ISO ID-1 card perimeter (need >= {minMarginMm} mm to prevent RF aperture leak).',
    remedy:
      'Expand Cryptalloy/Faraday shielding contour to >= {minMarginMm} mm beyond all 4 card edges.',
  },
  'DFM-L09-spine': {
    title: 'RFID Faraday Shielding Split Across Spine Fold',
    message:
      'RFID shielding is split across the center spine fold, creating an electromagnetic leakage seam.',
    remedy: 'Run one continuous Cryptalloy sheet uninterrupted across the spine fold.',
  },
  'DFM-L10-textile': {
    title: 'Woven Textile / Silvercloth Liquid Adhesive Bleed Risk',
    message:
      'Ply "{plyLabel}" requires dry-film transfer adhesive, fusible backing, or floating drop-in construction; liquid cement will strike through fibers.',
    remedy:
      'Switch adhesiveMethod to "dry-film", pre-laminate fusible backing, or convert liner to "floating-drop-in".',
  },
  'DFM-L10-wax': {
    title: 'Hot-Stuffed Wax/Oil Migration Staining Risk',
    message:
      'High-wax/oil face "{faceLabel}" bonded directly to light thin liner "{linerLabel}" ({linerThicknessMm} mm < 1.20 mm) without a barrier interlining risks oil-blotch bleed-through.',
    remedy:
      'Insert a 0.15-0.20 mm Velodon barrier interlining, solvent-deglaze the waxy flesh, or select a darker/thicker liner.',
  },
  'DFM-L11-stack': {
    title: 'Total Stack Exceeds Cobra Class 4 Sewing Ceiling',
    message:
      'Worst-case total stack thickness ({worstCaseMaxMm} mm) exceeds machine clearance ceiling ({maxSewingStackMm} mm).',
    remedy:
      'Skive stitch perimeter by at least {excessMm} mm or reduce ply weights.',
  },
  'DFM-L11-chape': {
    title: 'Folded Buckle Chape Exceeds Buckle Slot Clearance',
    message:
      'Folded chape thickness ({foldedMm} mm) exceeds buckle frame clearance ({clearanceMm} mm).',
    remedy: 'Skive chape turnback by at least {excessMm} mm total across fold zone.',
  },
  'DFM-L11-lug': {
    title: 'Watch-Strap Lug Fold Exceeds Watch-Case Clearance',
    message:
      'Watch lug fold thickness ({lugFoldMm} mm) exceeds spring-bar-to-case clearance ({clearanceMm} mm).',
    remedy:
      'Terminate ame core 2-3 mm behind lug fold and skive lug turnback by >= {excessMm} mm.',
  },
  'DFM-L12-route-40t': {
    title: 'Clicker Press Tonnage Capacity Exceeded',
    message:
      'Estimated strike load ({tonnageTons} tons) exceeds assigned {pressCapacityTons}-ton clicker press rating.',
    remedy:
      'Move strike from {pressCapacityRaw}T press to the 40-ton Herman Schwabe clicker press (required {tonnageTons} tons).',
  },
  'DFM-L12-two-hit': {
    title: 'Clicker Press Tonnage Capacity Exceeded',
    message:
      'Estimated strike load ({tonnageTons} tons) exceeds assigned {pressCapacityTons}-ton clicker press rating.',
    remedy:
      'Required tonnage ({tonnageTons} tons) exceeds {pressCapacityRaw}T capacity; split into a two-hit die sequence or cut plies separately.',
  },
};
