/**
 * Tannery Hide-Cut Region Yield (`1 ft^2 = 92,903.04 mm^2`), Backbone Strip FFD &
 * Concentric-Arc Contoured Interlock Packing, Zero-Fabrication Production Shop BOM,
 * `20T`/`40T` Herman Schwabe Clicker Tonnage, `DFM-L04` CO2 Laser Safety Interlock,
 * and `K-08 3x` Deterministic Markdown / JSON Cut-Sheets (`EQ-LEATH-015`).
 * Pure TypeScript (0 OCCT/DOM/Three.js/storage imports), canonical IEEE-754 mm.
 */

import { signedPolygonArea } from '@sjcad/interchange';
import type { LeatherCutProcess } from '../dfm/leather-dfm.js';
import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
import {
  MM2_PER_SQ_FT, computePatternCuttingRuleMm, evaluateMultiPlyClickerTonnage,
  type MultiPlyClickerTonnageEvaluation,
} from '../patterns/specialty-cutlist.js';
import { MM_PER_INCH } from '../stitch-line.js';
import {
  LeatherProductionError, type GradedBeltSizeRunResult, type LeatherProductionWorkbenchResult,
  type ProductionSourceTag,
} from './contoured-grading-and-lacing.js';

export type HideCutRegionId = 'double-bend' | 'single-bend' | 'double-shoulder' | 'culatta' | 'full-side';

export interface HideCutRegionSpec {
  readonly id: HideCutRegionId; readonly label: string; readonly nominalLengthMm: number;
  readonly nominalWidthMm: number; readonly endTrimMarginMm: number; readonly spineTrimMarginMm: number;
  readonly bellyExclusionMarginMm: number; readonly referencePrimeUsability: number;
  readonly sourceTag: 'reference-default'; readonly citationNote: string;
}

const mkRegion = (
  id: HideCutRegionId, label: string, nominalLengthMm: number, nominalWidthMm: number,
  endTrimMarginMm: number, spineTrimMarginMm: number, bellyExclusionMarginMm: number,
  referencePrimeUsability: number, citationNote: string,
): HideCutRegionSpec => Object.freeze({
  id, label, nominalLengthMm, nominalWidthMm, endTrimMarginMm, spineTrimMarginMm,
  bellyExclusionMarginMm, referencePrimeUsability, sourceTag: 'reference-default', citationNote,
});

export const HIDE_CUT_REGION_CATALOG: Readonly<Record<HideCutRegionId, HideCutRegionSpec>> = Object.freeze({
  'double-bend': mkRegion('double-bend', 'Double Bend (Backbone-Centered Belt Cut, ~18.2 ft^2)', 1350, 1250, 50, 50, 50, 0.86, 'Reference-default tannery double-bend envelope (Horween / W&C / Tasman / WYNY); verify actual hide lot (TODO-OWNER).'),
  'single-bend': mkRegion('single-bend', 'Single Bend (Half-Backbone Cut, ~9.1 ft^2)', 1350, 625, 50, 35, 40, 0.85, 'Reference-default single-bend envelope; prime fiber density for heavy/gun belts (TODO-OWNER).'),
  'double-shoulder': mkRegion('double-shoulder', 'Double Shoulder (Wallets, Bags & Straps, ~14.1 ft^2)', 1250, 1050, 60, 50, 80, 0.76, 'Reference-default double-shoulder envelope including neck-wrinkle allowance (TODO-OWNER).'),
  culatta: mkRegion('culatta', 'Culatta (Bend + Shoulder Continuous Cut, ~18.7 ft^2)', 1450, 1200, 60, 50, 60, 0.8, 'Reference-default culatta envelope for long straps and large gusseted panels (TODO-OWNER).'),
  'full-side': mkRegion('full-side', 'Full Side (Spine + Belly Exclusion Zone, ~24.9 ft^2)', 2100, 1100, 80, 60, 220, 0.7, 'Reference-default full-side envelope enforcing 220 mm stretchy-belly exclusion for belt straps (TODO-OWNER).'),
});

export interface HideStripYieldInput {
  readonly hideCutRegionId: HideCutRegionId; readonly gradedRun: GradedBeltSizeRunResult;
  readonly stripGapMm?: number | undefined; readonly offcutSpiralDiscRadiusMm?: number | undefined;
}

export interface HideStripLanePlacement {
  readonly hideIndex: number; readonly laneIndex: number; readonly placedSizes: readonly string[];
  readonly usedLengthMm: number; readonly remainingLengthMm: number;
}

export interface HideStripYieldResult {
  readonly hideCutRegion: HideCutRegionSpec; readonly grossHideAreaMm2: number; readonly grossHideAreaSqFt: number;
  readonly usableLengthMm: number; readonly usableWidthMm: number; readonly stripsPerHideCapacity: number;
  readonly naiveAabbStripsPerHide: number; readonly interlockCapacityGainRatio: number; readonly hidesRequired: number;
  readonly totalGrossAreaSqFt: number; readonly totalNetPatternAreaSqFt: number; readonly netYieldPct: number;
  readonly scrapPct: number; readonly recoverableOffcutSpiralDiscs: number;
  readonly lanes: readonly HideStripLanePlacement[]; readonly unplaceableSizes: readonly string[];
  readonly warnings: readonly string[];
}

export interface LeatherProductionBomInput {
  readonly workbench: LeatherProductionWorkbenchResult; readonly hideYield?: HideStripYieldResult | undefined;
  readonly cutProcess?: LeatherCutProcess | undefined; readonly hidePricePerSqFtUsd?: number | null | undefined;
  readonly hardwareUnitCostUsd?: number | null | undefined; readonly tonnageFactorTonsPerInch?: number | null | undefined;
  readonly priceSourceTag?: ProductionSourceTag | undefined;
}

export interface LeatherProductionBomLine {
  readonly skuCategory: 'hide' | 'hardware' | 'fastener' | 'lacing-or-thread' | 'tooling';
  readonly description: string; readonly quantity: number; readonly unit: string;
  readonly extendedCostUsd: number | null;
}

export interface LeatherProductionBomReport {
  readonly schemaVersion: '1.0.0'; readonly mode: LeatherProductionWorkbenchResult['mode'];
  readonly cutProcess: LeatherCutProcess; readonly costStatus: 'priced' | 'unpriced_todo_owner';
  readonly priceSourceTag: ProductionSourceTag | 'unpriced'; readonly totalPatternCount: number;
  readonly totalCuttingRuleMm: number; readonly totalCuttingRuleIn: number;
  readonly clickerTonnage: MultiPlyClickerTonnageEvaluation; readonly totalGrossHideSqFt: number;
  readonly hidesRequired: number; readonly netYieldPct: number;
  readonly totalMaterialCostUsd: number | null; readonly unitMaterialCostUsd: number | null;
  readonly lines: readonly LeatherProductionBomLine[]; readonly warnings: readonly string[];
  readonly productionSheetMarkdown: string; readonly reportJson: string;
}

const EPS = 1e-9;

/** Exact canonical `mm^2` -> imperial tannery `ft^2` (`1 ft^2 = 92,903.04 mm^2`). */
export function mm2ToSqFt(areaMm2: number): number {
  if (!Number.isFinite(areaMm2) || areaMm2 < 0) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', `areaMm2 must be finite >= 0; got ${String(areaMm2)}.`);
  }
  return areaMm2 / MM2_PER_SQ_FT;
}

/** Exact imperial tannery `ft^2` -> canonical `mm^2` (`1 ft^2 = 92,903.04 mm^2`). */
export function sqFtToMm2(areaSqFt: number): number {
  if (!Number.isFinite(areaSqFt) || areaSqFt < 0) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', `areaSqFt must be finite >= 0; got ${String(areaSqFt)}.`);
  }
  return areaSqFt * MM2_PER_SQ_FT;
}

/** Look up a tannery hide-cut region specification by ID. */
export function getHideCutRegion(id: HideCutRegionId): HideCutRegionSpec {
  if (!Object.prototype.hasOwnProperty.call(HIDE_CUT_REGION_CATALOG, id)) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', `Unknown hideCutRegionId "${String(id)}".`);
  }
  return HIDE_CUT_REGION_CATALOG[id];
}

/**
 * Plan deterministic backbone strip-cut FFD yield (straight runs) or concentric-arc
 * interlock hide yield (contoured runs) with anatomical belly exclusion, unplaceable
 * strap reporting, and offcut spiral lace-disc recovery (`Trap L8`, `Trap L9`).
 */
export function planHideStripYield(input: HideStripYieldInput): HideStripYieldResult {
  const hideCutRegion = getHideCutRegion(input.hideCutRegionId);
  const stripGapMm = input.stripGapMm ?? 4.0;
  if (!Number.isFinite(stripGapMm) || stripGapMm < 0) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', `stripGapMm must be >= 0; got ${String(stripGapMm)}.`);
  }
  if (input.offcutSpiralDiscRadiusMm !== undefined && (!Number.isFinite(input.offcutSpiralDiscRadiusMm) || input.offcutSpiralDiscRadiusMm <= 0)) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', `offcutSpiralDiscRadiusMm must be > 0.`);
  }
  const { gradedRun } = input;
  if (gradedRun.entries.length === 0 || !Number.isFinite(gradedRun.widthMm) || gradedRun.widthMm <= 0) {
    throw new LeatherProductionError('INVALID_HIDE_YIELD_PARAMS', 'gradedRun must have >= 1 entry and positive widthMm.');
  }

  const grossHideAreaMm2 = hideCutRegion.nominalLengthMm * hideCutRegion.nominalWidthMm;
  const grossHideAreaSqFt = mm2ToSqFt(grossHideAreaMm2);
  const usableLengthMm = hideCutRegion.nominalLengthMm - 2 * hideCutRegion.endTrimMarginMm;
  const usableWidthMm = hideCutRegion.nominalWidthMm - hideCutRegion.spineTrimMarginMm - hideCutRegion.bellyExclusionMarginMm;

  const isContoured = gradedRun.geometryKind === 'contoured';
  const maxAabbHeightMm = gradedRun.entries.reduce((m, e) => Math.max(m, e.aabbHeightMm), gradedRun.widthMm);
  const pitchW = gradedRun.widthMm + stripGapMm;
  const naiveAabbStripsPerHide = isContoured
    ? Math.floor((usableWidthMm + stripGapMm + EPS) / (maxAabbHeightMm + stripGapMm))
    : Math.floor((usableWidthMm + stripGapMm + EPS) / pitchW);
  const stripsPerHideCapacity = isContoured
    ? usableWidthMm + EPS < maxAabbHeightMm
      ? 0
      : 1 + Math.floor((usableWidthMm - maxAabbHeightMm + EPS) / pitchW)
    : naiveAabbStripsPerHide;
  const interlockCapacityGainRatio =
    naiveAabbStripsPerHide > 0 ? stripsPerHideCapacity / naiveAabbStripsPerHide : stripsPerHideCapacity;

  const placeable: { readonly label: string; readonly spanMm: number; readonly netAreaMm2: number }[] = [];
  const unplaceableSet = new Set<string>();
  const warnings: string[] = [];

  for (const entry of gradedRun.entries) {
    const spanMm = isContoured ? entry.chordSpanMm : entry.cutLengthMm;
    if (spanMm > usableLengthMm + EPS || stripsPerHideCapacity <= 0) {
      unplaceableSet.add(entry.label);
      continue;
    }
    const netAreaMm2 = entry.cutLengthMm * gradedRun.widthMm;
    for (let q = 0; q < entry.quantity; q++) placeable.push({ label: entry.label, spanMm, netAreaMm2 });
  }

  const unplaceableSizes = Array.from(unplaceableSet);
  if (unplaceableSizes.length > 0) {
    warnings.push(`Unplaceable sizes on ${hideCutRegion.id} (usable ${usableLengthMm.toFixed(0)}x${usableWidthMm.toFixed(0)} mm): ${unplaceableSizes.join(', ')}.`);
  }

  // Deterministic First-Fit-Decreasing (FFD) along backbone spine lanes
  placeable.sort((a, b) => (b.spanMm !== a.spanMm ? b.spanMm - a.spanMm : a.label.localeCompare(b.label)));
  const mutableLanes: { readonly hideIndex: number; readonly laneIndex: number; readonly placedSizes: string[]; usedLengthMm: number }[] = [];
  let totalNetAreaMm2 = 0;

  for (const job of placeable) {
    let placed = false;
    for (const lane of mutableLanes) {
      const needed = lane.usedLengthMm === 0 ? job.spanMm : job.spanMm + stripGapMm;
      if (lane.usedLengthMm + needed <= usableLengthMm + EPS) {
        lane.placedSizes.push(job.label);
        lane.usedLengthMm += needed;
        placed = true;
        break;
      }
    }
    if (!placed) {
      const idx = mutableLanes.length;
      mutableLanes.push({ hideIndex: Math.floor(idx / stripsPerHideCapacity), laneIndex: idx % stripsPerHideCapacity, placedSizes: [job.label], usedLengthMm: job.spanMm });
    }
    totalNetAreaMm2 += job.netAreaMm2;
  }

  const lanes: HideStripLanePlacement[] = mutableLanes.map((l) => ({
    hideIndex: l.hideIndex, laneIndex: l.laneIndex, placedSizes: l.placedSizes,
    usedLengthMm: l.usedLengthMm, remainingLengthMm: Math.max(0, usableLengthMm - l.usedLengthMm),
  }));
  const hidesRequired = lanes.length === 0 ? 0 : lanes[lanes.length - 1]!.hideIndex + 1;
  const totalGrossAreaSqFt = hidesRequired * grossHideAreaSqFt;
  const totalNetPatternAreaSqFt = mm2ToSqFt(totalNetAreaMm2);
  const netYieldPct = totalGrossAreaSqFt > 0 ? Math.min(100, (totalNetPatternAreaSqFt / totalGrossAreaSqFt) * 100) : 0;
  const scrapPct = totalGrossAreaSqFt > 0 ? Math.max(0, 100 - netYieldPct) : 0;

  let recoverableOffcutSpiralDiscs = 0;
  if (input.offcutSpiralDiscRadiusMm !== undefined && hidesRequired > 0) {
    const discPitch = 2 * input.offcutSpiralDiscRadiusMm + stripGapMm;
    for (let h = 0; h < hidesRequired; h++) {
      const hideLanes = lanes.filter((l) => l.hideIndex === h);
      const usedW = isContoured
        ? maxAabbHeightMm + Math.max(0, hideLanes.length - 1) * pitchW
        : hideLanes.length * pitchW - stripGapMm;
      const residualW = Math.max(0, usableWidthMm - usedW);
      recoverableOffcutSpiralDiscs += Math.floor(residualW / discPitch) * Math.floor(usableLengthMm / discPitch);
      const minRem = hideLanes.reduce((m, l) => Math.min(m, l.remainingLengthMm), usableLengthMm);
      recoverableOffcutSpiralDiscs += Math.floor(minRem / discPitch) * Math.floor(usedW / discPitch);
    }
  }
  if (hideCutRegion.bellyExclusionMarginMm >= 150) {
    warnings.push(`Anatomical belly exclusion active (${hideCutRegion.bellyExclusionMarginMm.toFixed(0)} mm excluded; usable width ${usableWidthMm.toFixed(0)} mm).`);
  }

  return {
    hideCutRegion, grossHideAreaMm2, grossHideAreaSqFt, usableLengthMm, usableWidthMm, stripsPerHideCapacity,
    naiveAabbStripsPerHide, interlockCapacityGainRatio, hidesRequired, totalGrossAreaSqFt, totalNetPatternAreaSqFt,
    netYieldPct, scrapPct, recoverableOffcutSpiralDiscs, lanes, unplaceableSizes, warnings,
  };
}

/** Render `K-08 3x` byte-identical LF-only zero-timestamp Markdown production sheet. */
export function renderLeatherProductionMarkdown(
  report: Omit<LeatherProductionBomReport, 'productionSheetMarkdown' | 'reportJson'>,
): string {
  const costLabel =
    report.costStatus === 'priced' && report.totalMaterialCostUsd !== null
      ? `$${report.totalMaterialCostUsd.toFixed(2)} (unit: $${(report.unitMaterialCostUsd ?? 0).toFixed(2)}, source: ${report.priceSourceTag})`
      : 'UNPRICED (TODO-OWNER: supply hidePricePerSqFtUsd)';
  const tonLabel =
    report.clickerTonnage.requiredTonnageTons !== null
      ? `${report.clickerTonnage.tonnageStatus} (${report.clickerTonnage.requiredTonnageTons.toFixed(2)} tons)`
      : `${report.clickerTonnage.tonnageStatus} (TODO-OWNER: supply tonnageFactorTonsPerInch)`;
  const md: string[] = [
    `# Leather Production Cut-Sheet & BOM (${report.mode})`, '',
    `- Schema: \`${report.schemaVersion}\` | Cut Process: \`${report.cutProcess}\` | Patterns: \`${String(report.totalPatternCount)}\``,
    `- Hide Order: \`${report.totalGrossHideSqFt.toFixed(4)} ft^2\` across \`${String(report.hidesRequired)}\` hide(s) | Net Yield: \`${report.netYieldPct.toFixed(2)}%\``,
    `- Cutting Rule: \`${report.totalCuttingRuleMm.toFixed(2)} mm\` (\`${report.totalCuttingRuleIn.toFixed(4)} in\`) | Clicker Tonnage: \`${tonLabel}\``,
    `- Recommended Press: ${report.clickerTonnage.recommendedPress}`,
    `- Material Cost: ${costLabel}`, '',
    '| Category | Description | Quantity | Unit | Extended USD |',
    '| :--- | :--- | ---: | :--- | ---: |',
    ...report.lines.map((l) => `| ${l.skuCategory} | ${l.description} | ${l.quantity.toFixed(3)} | ${l.unit} | ${l.extendedCostUsd !== null ? `$${l.extendedCostUsd.toFixed(2)}` : 'TODO-OWNER'} |`),
  ];
  if (report.warnings.length > 0) md.push('', '## Production Warnings & Safety Interlocks', ...report.warnings.map((w) => `- ${w}`));
  return `${md.join('\n')}\n`;
}

/** Render `K-08 3x` byte-identical LF-only JSON production report. */
export function serializeLeatherProductionJson(
  report: Omit<LeatherProductionBomReport, 'productionSheetMarkdown' | 'reportJson'>,
): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}

/**
 * Build Zero-Fabrication shop production BOM, clicker tonnage evaluation (`20T`/`40T`),
 * `DFM-L04` CO2 laser interlock check, and `K-08 3x` deterministic Markdown/JSON sheets (`Trap L10`).
 */
export function buildLeatherProductionBom(input: LeatherProductionBomInput): LeatherProductionBomReport {
  const code = 'INVALID_BOM_PARAMS' as const;
  if (input.hidePricePerSqFtUsd !== undefined && input.hidePricePerSqFtUsd !== null && (!Number.isFinite(input.hidePricePerSqFtUsd) || input.hidePricePerSqFtUsd < 0)) {
    throw new LeatherProductionError(code, `hidePricePerSqFtUsd must be >= 0; got ${String(input.hidePricePerSqFtUsd)}.`);
  }
  if (input.hardwareUnitCostUsd !== undefined && input.hardwareUnitCostUsd !== null && (!Number.isFinite(input.hardwareUnitCostUsd) || input.hardwareUnitCostUsd < 0)) {
    throw new LeatherProductionError(code, `hardwareUnitCostUsd must be >= 0; got ${String(input.hardwareUnitCostUsd)}.`);
  }
  if (input.tonnageFactorTonsPerInch !== undefined && input.tonnageFactorTonsPerInch !== null && (!Number.isFinite(input.tonnageFactorTonsPerInch) || input.tonnageFactorTonsPerInch <= 0)) {
    throw new LeatherProductionError(code, `tonnageFactorTonsPerInch must be > 0; got ${String(input.tonnageFactorTonsPerInch)}.`);
  }

  const cutProcess: LeatherCutProcess = input.cutProcess ?? 'clicker-die';
  const { workbench, hideYield } = input;
  const patterns = workbench.patterns;
  let totalCuttingRuleMm = 0;
  let rawPatternAreaMm2 = 0;
  const blockedLaserPlies: string[] = [];

  for (const p of patterns) {
    totalCuttingRuleMm += computePatternCuttingRuleMm(p);
    rawPatternAreaMm2 += Math.abs(signedPolygonArea(p.cutContour));
    const matName = typeof p.metadata?.['materialName'] === 'string' ? p.metadata['materialName'] : '';
    if (p.metadata?.['laserCutSafe'] === false || classifyNonLaserableMaterial(`${p.id} ${p.name} ${matName}`) !== null) {
      blockedLaserPlies.push(p.id);
    }
  }

  const totalCuttingRuleIn = totalCuttingRuleMm / MM_PER_INCH;
  const clickerTonnage = evaluateMultiPlyClickerTonnage(totalCuttingRuleMm, input.tonnageFactorTonsPerInch);
  const totalGrossHideSqFt = hideYield !== undefined ? hideYield.totalGrossAreaSqFt : mm2ToSqFt(rawPatternAreaMm2);
  const hidesRequired = hideYield !== undefined ? hideYield.hidesRequired : patterns.length > 0 ? 1 : 0;
  const netYieldPct = hideYield !== undefined ? hideYield.netYieldPct : patterns.length > 0 ? 100 : 0;

  const hasHidePrice = input.hidePricePerSqFtUsd !== undefined && input.hidePricePerSqFtUsd !== null;
  const costStatus: LeatherProductionBomReport['costStatus'] = hasHidePrice ? 'priced' : 'unpriced_todo_owner';
  const priceSourceTag: LeatherProductionBomReport['priceSourceTag'] = hasHidePrice ? (input.priceSourceTag ?? 'owner-measured') : 'unpriced';
  const unitCount = workbench.gradedRun?.totalBeltCount ?? 1;
  const hideExtendedUsd = hasHidePrice ? totalGrossHideSqFt * input.hidePricePerSqFtUsd! : null;
  const hardwareExtendedUsd = input.hardwareUnitCostUsd !== undefined && input.hardwareUnitCostUsd !== null ? unitCount * input.hardwareUnitCostUsd : null;

  const lines: LeatherProductionBomLine[] = [
    {
      skuCategory: 'hide',
      description: hideYield !== undefined ? `${hideYield.hideCutRegion.label} (${String(hidesRequired)} hide(s))` : `Single-Unit Pattern Leather Estimate (${workbench.title})`,
      quantity: totalGrossHideSqFt, unit: 'ft^2', extendedCostUsd: hideExtendedUsd,
    },
  ];
  if (workbench.fastenerAudit !== undefined) {
    const fa = workbench.fastenerAudit;
    lines.push({ skuCategory: 'fastener', description: `${fa.fastener.label} (post ${fa.selectedPostLengthMm.toFixed(3)} mm, ${fa.postFitStatus})`, quantity: unitCount * 2, unit: 'pcs', extendedCostUsd: hardwareExtendedUsd });
  } else if (workbench.gradedRun !== undefined || workbench.contoured !== undefined) {
    lines.push({ skuCategory: 'hardware', description: 'Belt Buckle & Keeper Hardware Set (verify stocked SKU; TODO-OWNER)', quantity: unitCount, unit: 'sets', extendedCostUsd: hardwareExtendedUsd });
  }
  if (workbench.lacingDisc !== undefined) {
    const ld = workbench.lacingDisc;
    lines.push({ skuCategory: 'lacing-or-thread', description: `${ld.lacingPath.laceSpec.label} (${String(ld.workingStrandCount)} strand(s), ${String(ld.spliceCount)} splice(s), disc OD ${ld.spiralDisc.outerDiameterMm.toFixed(1)} mm)`, quantity: ld.grossLaceLengthMm / 1000, unit: 'm', extendedCostUsd: null });
  }
  lines.push({ skuCategory: 'tooling', description: `Steel Cutting Rule (${clickerTonnage.recommendedPress})`, quantity: totalCuttingRuleIn, unit: 'in', extendedCostUsd: null });

  const totalMaterialCostUsd = hasHidePrice ? hideExtendedUsd! + (hardwareExtendedUsd ?? 0) : null;
  const unitMaterialCostUsd = totalMaterialCostUsd !== null ? totalMaterialCostUsd / Math.max(1, unitCount) : null;

  const warnings: string[] = [...workbench.warnings, ...(hideYield?.warnings ?? [])];
  if (cutProcess === 'co2-laser' && blockedLaserPlies.length > 0) {
    warnings.push(`DFM-L04 / UNSAFE_LASER_MATERIAL: CO2 laser blocked for [${blockedLaserPlies.join(', ')}]; switch to clicker-die or drag-knife.`);
  }
  if (!hasHidePrice) warnings.push('Hide unit price omitted (TODO-OWNER): costStatus=unpriced_todo_owner with null USD totals (Zero Fabrication).');
  if (clickerTonnage.tonnageStatus === 'unknown_factor') warnings.push('Clicker tonnageFactorTonsPerInch omitted (TODO-OWNER): tonnageStatus=unknown_factor (Zero Fabrication).');

  const core: Omit<LeatherProductionBomReport, 'productionSheetMarkdown' | 'reportJson'> = {
    schemaVersion: '1.0.0', mode: workbench.mode, cutProcess, costStatus, priceSourceTag,
    totalPatternCount: patterns.length, totalCuttingRuleMm, totalCuttingRuleIn, clickerTonnage,
    totalGrossHideSqFt, hidesRequired, netYieldPct, totalMaterialCostUsd, unitMaterialCostUsd, lines, warnings,
  };
  return { ...core, productionSheetMarkdown: renderLeatherProductionMarkdown(core), reportJson: serializeLeatherProductionJson(core) };
}
