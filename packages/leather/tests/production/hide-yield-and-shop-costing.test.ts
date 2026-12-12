import { describe, expect, it } from 'vitest';
import { MM2_PER_SQ_FT } from '../../src/patterns/specialty-cutlist.js';
import {
  HIDE_CUT_REGION_CATALOG,
  LeatherProductionError,
  buildGradedBeltSizeRun,
  buildLeatherProductionBom,
  buildLeatherProductionWorkbench,
  getHideCutRegion,
  mm2ToSqFt,
  planHideStripYield,
  renderLeatherProductionMarkdown,
  serializeLeatherProductionJson,
  sqFtToMm2,
  type HideCutRegionId,
} from '../../src/production/index.js';

function expectYieldError(fn: () => unknown, code: 'INVALID_HIDE_YIELD_PARAMS' | 'INVALID_BOM_PARAMS', msgSubstr: string): void {
  try {
    fn();
    expect.unreachable(`Expected LeatherProductionError(${code})`);
  } catch (err) {
    expect(err).toBeInstanceOf(LeatherProductionError);
    const e = err as LeatherProductionError;
    expect(e.code).toBe(code);
    expect(e.message).toContain(msgSubstr);
  }
}

describe('Wave 26 Track B — Tannery Hide-Region Yield, Interlock Packing & Zero-Fabrication BOM (EQ-LEATH-015)', () => {
  describe('Trap L8 — Exact ft^2 Unit Identity (92,903.04 mm^2) & Hamilton Reconciliations #2 & #3', () => {
    it('preserves exact MM2_PER_SQ_FT = 92,903.04 round-trip <= 1e-12, verifies all 5 regions, and documents 100,000 mm^2 error directions (Reconciliation #2)', () => {
      expect(MM2_PER_SQ_FT).toBe(92903.04);
      expect(sqFtToMm2(0)).toBe(0);
      expect(mm2ToSqFt(0)).toBe(0);
      expect(sqFtToMm2(1)).toBe(92903.04);
      expect(mm2ToSqFt(92903.04)).toBe(1);
      expect(Math.abs(mm2ToSqFt(sqFtToMm2(18.164099)) - 18.164099)).toBeLessThanOrEqual(1e-12);
      expect(Math.abs(sqFtToMm2(mm2ToSqFt(1_687_500)) - 1_687_500)).toBeLessThanOrEqual(1e-9);

      const expectedLabels: Record<HideCutRegionId, string> = {
        'double-bend': 'Double Bend (Backbone-Centered Belt Cut, ~18.2 ft^2)',
        'single-bend': 'Single Bend (Half-Backbone Cut, ~9.1 ft^2)',
        'double-shoulder': 'Double Shoulder (Wallets, Bags & Straps, ~14.1 ft^2)',
        culatta: 'Culatta (Bend + Shoulder Continuous Cut, ~18.7 ft^2)',
        'full-side': 'Full Side (Spine + Belly Exclusion Zone, ~24.9 ft^2)',
      };
      const ids = Object.keys(expectedLabels) as HideCutRegionId[];
      expect(Object.keys(HIDE_CUT_REGION_CATALOG)).toEqual(ids);
      for (const id of ids) {
        const spec = getHideCutRegion(id);
        expect(spec.id).toBe(id);
        expect(spec.label).toBe(expectedLabels[id]);
        expect(spec.sourceTag).toBe('reference-default');
        expect(spec.citationNote).toContain('TODO-OWNER');
      }

      const db = getHideCutRegion('double-bend');
      const fs = getHideCutRegion('full-side');
      expect(mm2ToSqFt(db.nominalLengthMm * db.nominalWidthMm)).toBeCloseTo(18.164099, 6);
      expect(mm2ToSqFt(fs.nominalLengthMm * fs.nominalWidthMm)).toBeCloseTo(24.864633, 6);
      expect(mm2ToSqFt(1_000_000)).toBeCloseTo(10.76391, 5);

      // Hamilton Reconciliation #2: 100,000 mm^2/ft^2 direction clarity
      expect((100_000 / MM2_PER_SQ_FT - 1) * 100).toBeCloseTo(7.6391, 3);
      expect((1 - MM2_PER_SQ_FT / 100_000) * 100).toBeCloseTo(7.097, 3);
      expect((db.nominalLengthMm * db.nominalWidthMm) / 100_000).toBeCloseTo(16.875, 6);

      expectYieldError(() => mm2ToSqFt(-1), 'INVALID_HIDE_YIELD_PARAMS', 'areaMm2');
      expectYieldError(() => sqFtToMm2(Number.NaN), 'INVALID_HIDE_YIELD_PARAMS', 'areaSqFt');
      expectYieldError(() => sqFtToMm2(-0.1), 'INVALID_HIDE_YIELD_PARAMS', 'areaSqFt');
      expectYieldError(() => getHideCutRegion('unknown-cut' as HideCutRegionId), 'INVALID_HIDE_YIELD_PARAMS', 'hideCutRegionId');
    });

    it('enforces full-side 220 mm belly exclusion (Hamilton Reconciliation #3: 26.83% width inflation, 5 rows @ 38.1 mm & 7 rows @ 25.4 mm)', () => {
      const fullSide = getHideCutRegion('full-side');
      const unexcludedWidthMm = fullSide.nominalWidthMm - fullSide.spineTrimMarginMm; // 1040 mm
      const usableWidthMm = unexcludedWidthMm - fullSide.bellyExclusionMarginMm; // 820 mm
      expect(usableWidthMm).toBe(820);
      expect((fullSide.bellyExclusionMarginMm / usableWidthMm) * 100).toBeCloseTo(26.8293, 3);

      // 38.1 mm (1.5") belts + 4.0 mm gap -> 24 -> 19 (5 prevented rows)
      const run38 = buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 36, maxSize: 36, quantityPerSize: 10, geometryKind: 'straight', widthMm: 38.1 });
      const yield38 = planHideStripYield({ hideCutRegionId: 'full-side', gradedRun: run38, stripGapMm: 4.0 });
      const unexcluded38 = Math.floor((unexcludedWidthMm + 4.0) / (38.1 + 4.0));
      expect(unexcluded38).toBe(24);
      expect(yield38.usableWidthMm).toBe(820);
      expect(yield38.stripsPerHideCapacity).toBe(19);
      expect(unexcluded38 - yield38.stripsPerHideCapacity).toBe(5);
      expect(yield38.warnings).toEqual(['Anatomical belly exclusion active (220 mm excluded; usable width 820 mm).']);

      // 25.4 mm (1.0") dress straps + 4.0 mm gap -> 35 -> 28 (7 prevented rows); zero gap boundary check
      const run25 = buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 36, maxSize: 36, quantityPerSize: 10, geometryKind: 'straight', widthMm: 25.4 });
      const yield25 = planHideStripYield({ hideCutRegionId: 'full-side', gradedRun: run25, stripGapMm: 4.0 });
      const unexcluded25 = Math.floor((unexcludedWidthMm + 4.0) / (25.4 + 4.0));
      expect(unexcluded25).toBe(35);
      expect(yield25.stripsPerHideCapacity).toBe(28);
      expect(unexcluded25 - yield25.stripsPerHideCapacity).toBe(7);

      const zeroGap = planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: run25, stripGapMm: 0 });
      expect(zeroGap.stripsPerHideCapacity).toBe(Math.floor(1150 / 25.4));
      expect(zeroGap.warnings).toEqual([]); // double-bend has 50 mm belly exclusion (< 150 mm)
    });
  });

  describe('Trap L9 — Concentric-Arc Interlock Packing (23 vs 5 = 4.600x), FFD Ordering, Unplaceable Flag & Exact Offcut Disc Recovery', () => {
    it('proves 23 vs 5 (4.600000x) Double Bend contoured interlock gain and exact offcut spiral disc recovery', () => {
      const contouredUs36 = buildGradedBeltSizeRun({
        sizeSystem: 'US',
        minSize: 36,
        maxSize: 36,
        quantityPerSize: 23,
        geometryKind: 'contoured',
        widthMm: 38.1,
        torsoTaperAngleDeg: 10,
      });
      const res = planHideStripYield({
        hideCutRegionId: 'double-bend',
        gradedRun: contouredUs36,
        stripGapMm: 4.0,
        offcutSpiralDiscRadiusMm: 62.812919,
      });
      expect(res.grossHideAreaMm2).toBe(1_687_500);
      expect(res.grossHideAreaSqFt).toBeCloseTo(18.164099, 6);
      expect(res.usableLengthMm).toBe(1250);
      expect(res.usableWidthMm).toBe(1150);
      expect(res.naiveAabbStripsPerHide).toBe(5);
      expect(res.stripsPerHideCapacity).toBe(23);
      expect(res.interlockCapacityGainRatio).toBeCloseTo(4.6, 6);
      expect(res.hidesRequired).toBe(1);
      expect(res.lanes).toHaveLength(23);
      expect(res.lanes[0]!.hideIndex).toBe(0);
      expect(res.lanes[0]!.laneIndex).toBe(0);
      expect(res.lanes[22]!.laneIndex).toBe(22);
      expect(res.lanes[0]!.usedLengthMm).toBeCloseTo(1049.938208, 4);
      expect(res.lanes[0]!.remainingLengthMm).toBeCloseTo(1250 - 1049.938208, 4);
      expect(res.unplaceableSizes).toEqual([]);
      expect(res.warnings).toEqual([]);

      const expectedNetSqFt = mm2ToSqFt(23 * 1104.9 * 38.1);
      expect(res.totalNetPatternAreaSqFt).toBeCloseTo(expectedNetSqFt, 6);
      const expectedYieldPct = (expectedNetSqFt / res.totalGrossAreaSqFt) * 100;
      expect(res.netYieldPct).toBeCloseTo(expectedYieldPct, 6);
      expect(res.scrapPct).toBeCloseTo(100 - expectedYieldPct, 6);

      // Exact disc count on full 23-lane hide: discPitch = 2*62.812919 + 4 = 129.625838 mm
      // usedW = 209.693528 + 22*42.1 = 1135.893528 -> residualW = 14.11 mm (0 discs)
      // minRem = 200.061792 -> floor(200.06/129.63) * floor(1135.89/129.63) = 1 * 8 = 8 discs!
      expect(res.recoverableOffcutSpiralDiscs).toBe(8);

      // Multi-hide overflow (25 belts -> 23 on hide 0 + 2 on hide 1)
      const run25Belts = buildGradedBeltSizeRun({
        sizeSystem: 'US',
        minSize: 36,
        maxSize: 36,
        quantityPerSize: 25,
        geometryKind: 'contoured',
        widthMm: 38.1,
        torsoTaperAngleDeg: 10,
      });
      const twoHide = planHideStripYield({
        hideCutRegionId: 'double-bend',
        gradedRun: run25Belts,
        stripGapMm: 4.0,
        offcutSpiralDiscRadiusMm: 60,
      });
      expect(twoHide.hidesRequired).toBe(2);
      expect(twoHide.lanes[23]!.hideIndex).toBe(1);
      expect(twoHide.lanes[23]!.laneIndex).toBe(0);
      expect(twoHide.lanes[24]!.hideIndex).toBe(1);
      expect(twoHide.lanes[24]!.laneIndex).toBe(1);
      expect(twoHide.totalGrossAreaSqFt).toBeCloseTo(2 * 18.164099, 5);
      // Hide 0: usedW = 1135.89, discPitch = 124 -> 0 + floor(200.06/124)*floor(1135.89/124) = 1*9 = 9
      // Hide 1: 2 lanes -> usedW = 209.69 + 42.1 = 251.79 -> residualW = 898.21 -> floor(898.21/124)*floor(1250/124) = 7*10 = 70
      //         + end-of-lane: floor(200.06/124)*floor(251.79/124) = 1*2 = 2 -> total = 9 + 72 = 81!
      expect(twoHide.recoverableOffcutSpiralDiscs).toBe(81);
    });

    it('packs straight straps via descending FFD and flags both oversized-length and oversized-height straps in unplaceableSizes', () => {
      // Mixed US 26 (850.9 mm) & US 28 (901.7 mm) on full-side (usableLength 1940 mm):
      // FFD sorts US 28 first -> lane 0 gets [US 28, US 28] (901.7 + 4 + 901.7 = 1807.4 <= 1940), lane 1 gets [US 26, US 26] (1705.8)
      const shortRun = buildGradedBeltSizeRun({
        sizeSystem: 'US',
        minSize: 26,
        maxSize: 28,
        stepSize: 2,
        quantityPerSize: 2,
        geometryKind: 'straight',
        widthMm: 38.1,
      });
      const ffd = planHideStripYield({
        hideCutRegionId: 'full-side',
        gradedRun: shortRun,
        stripGapMm: 4.0,
        offcutSpiralDiscRadiusMm: 50,
      });
      expect(ffd.lanes).toHaveLength(2);
      expect(ffd.lanes[0]!.placedSizes).toEqual(['US 28', 'US 28']);
      expect(ffd.lanes[0]!.usedLengthMm).toBeCloseTo(901.7 * 2 + 4.0, 6);
      expect(ffd.lanes[0]!.remainingLengthMm).toBeCloseTo(1940 - (901.7 * 2 + 4.0), 6);
      expect(ffd.lanes[1]!.placedSizes).toEqual(['US 26', 'US 26']);
      expect(ffd.lanes[1]!.usedLengthMm).toBeCloseTo(850.9 * 2 + 4.0, 6);
      expect(ffd.hidesRequired).toBe(1);
      expect(ffd.interlockCapacityGainRatio).toBe(1);
      // Straight offcut discs: discPitch = 104; usedW = 2*42.1 - 4 = 80.2; residualW = 820 - 80.2 = 739.8
      // floor(739.8/104) * floor(1940/104) = 7 * 18 = 126; minRem = 132.6 -> floor(132.6/104)*floor(80.2/104) = 1*0 = 0
      expect(ffd.recoverableOffcutSpiralDiscs).toBe(126);

      // Oversized length: US 56 straight (1612.9 mm) > Double Bend usableLength (1250 mm)
      const longRun = buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 56, maxSize: 56, geometryKind: 'straight', widthMm: 38.1 });
      const unplaceableLen = planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: longRun, offcutSpiralDiscRadiusMm: 50 });
      expect(unplaceableLen.unplaceableSizes).toEqual(['US 56']);
      expect(unplaceableLen.hidesRequired).toBe(0);
      expect(unplaceableLen.netYieldPct).toBe(0);
      expect(unplaceableLen.scrapPct).toBe(0);
      expect(unplaceableLen.recoverableOffcutSpiralDiscs).toBe(0);
      expect(unplaceableLen.warnings[0]).toContain('Unplaceable sizes on double-bend');

      // Oversized contoured AABB height > single-bend usableWidth (550 mm) -> stripsPerHideCapacity = 0
      const tallRun = {
        ...longRun,
        geometryKind: 'contoured' as const,
        entries: [{ ...longRun.entries[0]!, label: 'TALL-ARC', chordSpanMm: 500, aabbHeightMm: 600 }],
      };
      const unplaceableHeight = planHideStripYield({ hideCutRegionId: 'single-bend', gradedRun: tallRun });
      expect(unplaceableHeight.stripsPerHideCapacity).toBe(0);
      expect(unplaceableHeight.naiveAabbStripsPerHide).toBe(0);
      expect(unplaceableHeight.interlockCapacityGainRatio).toBe(0);
      expect(unplaceableHeight.unplaceableSizes).toEqual(['TALL-ARC']);

      // Bad yield inputs
      expectYieldError(() => planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: longRun, stripGapMm: -1 }), 'INVALID_HIDE_YIELD_PARAMS', 'stripGapMm');
      expectYieldError(() => planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: longRun, offcutSpiralDiscRadiusMm: 0 }), 'INVALID_HIDE_YIELD_PARAMS', 'offcutSpiralDiscRadiusMm');
      expectYieldError(() => planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: { ...longRun, entries: [] } }), 'INVALID_HIDE_YIELD_PARAMS', 'gradedRun');
      expectYieldError(() => planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: { ...longRun, widthMm: 0 } }), 'INVALID_HIDE_YIELD_PARAMS', 'gradedRun');
    });
  });

  describe('Trap L10 — Zero-Fabrication Shop BOM, Clicker Tonnage, DFM-L04 Laser Interlock & K-08 3x Determinism', () => {
    it('enforces unpriced_todo_owner & unknown_factor when omitted, exact priced BOM & clean warning-free Markdown when supplied, and K-08 3x determinism', () => {
      const wb = buildLeatherProductionWorkbench({
        mode: 'graded-size-run',
        gradedRun: {
          sizeSystem: 'US',
          minSize: 32,
          maxSize: 38,
          stepSize: 2,
          quantityPerSize: 2,
          geometryKind: 'contoured',
          widthMm: 38.1,
          torsoTaperAngleDeg: 10,
          fastener: {
            fastenerKind: 'chicago-screw',
            layerThicknessesMm: [3.2, 3.2],
            endDistanceMm: 12.0,
          },
        },
      });
      const hy = planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: wb.gradedRun! });

      // Zero Fabrication when prices & tonnage factor omitted
      const unpriced = buildLeatherProductionBom({ workbench: wb, hideYield: hy });
      expect(unpriced.schemaVersion).toBe('1.0.0');
      expect(unpriced.costStatus).toBe('unpriced_todo_owner');
      expect(unpriced.priceSourceTag).toBe('unpriced');
      expect(unpriced.totalMaterialCostUsd).toBeNull();
      expect(unpriced.unitMaterialCostUsd).toBeNull();
      expect(unpriced.totalCuttingRuleIn).toBeCloseTo(unpriced.totalCuttingRuleMm / 25.4, 9);
      expect(unpriced.clickerTonnage.tonnageStatus).toBe('unknown_factor');
      expect(unpriced.clickerTonnage.requiredTonnageTons).toBeNull();
      expect(unpriced.warnings.some((w) => w.includes('unpriced_todo_owner'))).toBe(true);
      expect(unpriced.warnings.some((w) => w.includes('unknown_factor'))).toBe(true);
      expect(unpriced.productionSheetMarkdown).toContain('UNPRICED (TODO-OWNER: supply hidePricePerSqFtUsd)');
      expect(unpriced.productionSheetMarkdown).toContain('unknown_factor (TODO-OWNER: supply tonnageFactorTonsPerInch)');
      expect(unpriced.productionSheetMarkdown).toContain('## Production Warnings & Safety Interlocks');

      // Priced & owner-measured clicker die factor
      const priced = buildLeatherProductionBom({
        workbench: wb,
        hideYield: hy,
        cutProcess: 'clicker-die',
        hidePricePerSqFtUsd: 11.5,
        hardwareUnitCostUsd: 4.25,
        tonnageFactorTonsPerInch: 0.05,
        priceSourceTag: 'owner-measured',
      });
      expect(priced.costStatus).toBe('priced');
      expect(priced.priceSourceTag).toBe('owner-measured');
      const expectedTotal = hy.totalGrossAreaSqFt * 11.5 + 8 * 4.25;
      expect(priced.totalMaterialCostUsd).toBeCloseTo(expectedTotal, 6);
      expect(priced.unitMaterialCostUsd).toBeCloseTo(expectedTotal / 8, 6);
      expect(priced.clickerTonnage.tonnageStatus).toBe('fits-20t');
      expect(priced.clickerTonnage.requiredTonnageTons).toBeCloseTo(priced.totalCuttingRuleIn * 0.05, 6);
      expect(priced.warnings.some((w) => w.includes('unpriced_todo_owner'))).toBe(false);
      expect(priced.warnings.some((w) => w.includes('unknown_factor'))).toBe(false);

      // Exact BOM lines check
      expect(priced.lines).toHaveLength(3); // hide, fastener, tooling
      expect(priced.lines[0]!.skuCategory).toBe('hide');
      expect(priced.lines[0]!.description).toContain('Double Bend');
      expect(priced.lines[0]!.unit).toBe('ft^2');
      expect(priced.lines[0]!.extendedCostUsd).toBeCloseTo(hy.totalGrossAreaSqFt * 11.5, 6);
      expect(priced.lines[1]!.skuCategory).toBe('fastener');
      expect(priced.lines[1]!.quantity).toBe(16); // unitCount 8 * 2
      expect(priced.lines[1]!.unit).toBe('pcs');
      expect(priced.lines[1]!.extendedCostUsd).toBeCloseTo(34.0, 6);
      expect(priced.lines[2]!.skuCategory).toBe('tooling');
      expect(priced.lines[2]!.quantity).toBeCloseTo(priced.totalCuttingRuleIn, 6);
      expect(priced.lines[2]!.unit).toBe('in');
      expect(priced.lines[2]!.extendedCostUsd).toBeNull();

      // Exact Markdown formatting assertions
      expect(priced.productionSheetMarkdown).toContain('# Leather Production Cut-Sheet & BOM (graded-size-run)');
      expect(priced.productionSheetMarkdown).toContain('- Schema: `1.0.0` | Cut Process: `clicker-die` | Patterns: `3`');
      expect(priced.productionSheetMarkdown).toContain('- Hide Order: `18.1641 ft^2` across `1` hide(s)');
      expect(priced.productionSheetMarkdown).toContain('- Recommended Press: Shop 20-Ton Clicker Press');
      expect(priced.productionSheetMarkdown).toContain(`$${expectedTotal.toFixed(2)} (unit: $${(expectedTotal / 8).toFixed(2)}, source: owner-measured)`);
      expect(priced.productionSheetMarkdown).toContain('| Category | Description | Quantity | Unit | Extended USD |');
      expect(priced.productionSheetMarkdown).toContain('| hide |');
      expect(priced.productionSheetMarkdown).toContain('| tooling |');

      // K-08 3x byte-identical LF-only determinism
      const { productionSheetMarkdown: _m, reportJson: _j, ...coreOnly } = priced;
      void _m;
      void _j;
      const md1 = renderLeatherProductionMarkdown(coreOnly);
      const md2 = renderLeatherProductionMarkdown(coreOnly);
      const md3 = renderLeatherProductionMarkdown(coreOnly);
      expect(md1).toBe(md2);
      expect(md2).toBe(md3);
      expect(md1).not.toContain('\r');
      expect(md1.endsWith('\n')).toBe(true);

      const js1 = serializeLeatherProductionJson(coreOnly);
      const js2 = serializeLeatherProductionJson(coreOnly);
      const js3 = serializeLeatherProductionJson(coreOnly);
      expect(js1).toBe(js2);
      expect(js2).toBe(js3);
      expect(js1).not.toContain('\r');
      expect(JSON.parse(js1).costStatus).toBe('priced');
    });

    it('propagates DFM-L04 toxic-ply CO2 laser interlock accurately, omits warnings on clean priced CO2 runs, and validates BOM inputs', () => {
      // Chrome lace on CO2 laser -> DFM-L04 blocked!
      const chromeWb = buildLeatherProductionWorkbench({
        mode: 'lacing-spiral-disc',
        lacingDisc: {
          panelWidthMm: 160,
          panelHeightMm: 100,
          patternKind: 'lace-double-loop',
          laceSpecId: 'kangaroo-chrome-1-8',
          stackThicknessMm: 3.2,
        },
      });
      const laserBlocked = buildLeatherProductionBom({ workbench: chromeWb, cutProcess: 'co2-laser' });
      expect(laserBlocked.warnings.some((w) => w.includes('DFM-L04') && w.includes('spiral-lace-disc-kangaroo-chrome-1-8'))).toBe(true);
      const laceLine = laserBlocked.lines.find((l) => l.skuCategory === 'lacing-or-thread')!;
      expect(laceLine.unit).toBe('m');
      expect(laceLine.quantity).toBeCloseTo(chromeWb.lacingDisc!.grossLaceLengthMm / 1000, 6);
      expect(laserBlocked.hidesRequired).toBe(1);
      expect(laserBlocked.netYieldPct).toBe(100);

      // Same chrome lace on clicker-die -> NOT DFM-L04 blocked!
      const clickerSafe = buildLeatherProductionBom({ workbench: chromeWb, cutProcess: 'clicker-die', hidePricePerSqFtUsd: 0, hardwareUnitCostUsd: 0, tonnageFactorTonsPerInch: 0.05 });
      expect(clickerSafe.warnings.some((w) => w.includes('DFM-L04'))).toBe(false);
      expect(clickerSafe.costStatus).toBe('priced');
      expect(clickerSafe.totalMaterialCostUsd).toBe(0);

      // Clean veg-tan short belt on CO2 laser + priced + tonnage -> ZERO warnings & NO warnings section in Markdown!
      const cleanShortWb = buildLeatherProductionWorkbench({
        mode: 'contoured-belt',
        contoured: { sizeSystem: 'US', nominalSize: 26, widthMm: 38.1, torsoTaperAngleDeg: 10 },
      });
      const cleanBom = buildLeatherProductionBom({
        workbench: cleanShortWb,
        cutProcess: 'co2-laser',
        hidePricePerSqFtUsd: 10,
        tonnageFactorTonsPerInch: 0.05,
      });
      expect(cleanBom.warnings).toEqual([]);
      expect(cleanBom.productionSheetMarkdown).not.toContain('## Production Warnings & Safety Interlocks');
      expect(cleanBom.lines.some((l) => l.skuCategory === 'hardware' && l.unit === 'sets')).toBe(true);
      expect(cleanBom.lines[0]!.description).toContain('Single-Unit Pattern Leather Estimate');

      // Empty patterns edge case -> hidesRequired = 0, netYieldPct = 0
      const emptyBom = buildLeatherProductionBom({
        workbench: { ...cleanShortWb, patterns: [], contoured: undefined },
        cutProcess: 'clicker-die',
      });
      expect(emptyBom.hidesRequired).toBe(0);
      expect(emptyBom.netYieldPct).toBe(0);
      expect(emptyBom.lines.some((l) => l.skuCategory === 'hardware')).toBe(false);

      // Toxic keyword in materialName triggers DFM-L04 even if laserCutSafe is not explicitly false
      const toxicMatWb = {
        ...cleanShortWb,
        patterns: [{ ...cleanShortWb.patterns[0]!, metadata: { materialName: 'Kydex 2.0 mm' } }],
      };
      const toxicBom = buildLeatherProductionBom({ workbench: toxicMatWb, cutProcess: 'co2-laser' });
      expect(toxicBom.warnings.some((w) => w.includes('DFM-L04'))).toBe(true);

      // BOM validation errors
      expectYieldError(() => buildLeatherProductionBom({ workbench: cleanShortWb, hidePricePerSqFtUsd: -5 }), 'INVALID_BOM_PARAMS', 'hidePricePerSqFtUsd');
      expectYieldError(() => buildLeatherProductionBom({ workbench: cleanShortWb, hardwareUnitCostUsd: -1 }), 'INVALID_BOM_PARAMS', 'hardwareUnitCostUsd');
      expectYieldError(() => buildLeatherProductionBom({ workbench: cleanShortWb, tonnageFactorTonsPerInch: 0 }), 'INVALID_BOM_PARAMS', 'tonnageFactorTonsPerInch');
    });
  });
});
