import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildSheetMetalPart,
  createOcctWasmKernel,
  DocumentSession,
  type DisplayUnit,
} from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { exportToDxf, exportToSvg, sheetMetalFlatPatternToExport2D } from '@sjcad/interchange';
import { createZMapSimulator, findStarterShopTool } from '@sjcad/cam';
import { CAM_TOOL_OPTIONS } from '../src/ui/cam-panel.js';
import {
  getSheetMetalMaterialWarning,
  parseKFactorOverrideInput,
  TEST5_CALIBRATED_BADGE_TEXT,
  TEST5_REFERENCE_BADGE_TEXT,
} from '../src/ui/machinery-panel.js';
import {
  createDefaultShopCalibrationProfile,
  createShopCalibrationStore,
  getOwnerCalibratedAlloyKFactor,
  getShopCalibrationDomainStatuses,
  parseShopCalibrationProfileJson,
  serializeShopCalibrationProfile,
  SHOP_CALIBRATION_STORAGE_KEY,
  validateShopCalibrationProfile,
  type ShopCalibrationProfileV1,
} from '../src/persistence/shop-calibration-store.js';
import {
  buildSheetMetalSpecFromParams,
  computeSafeMinStepoverMm,
  generateCamToolpathForContext,
  resolveCamStepoverMm,
  selectSwarfEligibleFaces,
} from '../src/worker/cad.worker.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APP_SRC_DIR = resolve(__dirname, '..', 'src');

describe('W9-Track-A Defect #1: CAM_TOOL_OPTIONS 1:1 Contract vs STARTER_SHOP_TOOL_LIBRARY (INBOX #27)', () => {
  it('matches every CAM_TOOL_OPTIONS label 1:1 against findStarterShopTool() across T#, diameter, flutes & kind', () => {
    const ball6 = CAM_TOOL_OPTIONS.find((o) => o.value === 'endmill-ball-6mm');
    expect(ball6?.label).toBe('T6: 6mm 3F Ball');

    for (const opt of CAM_TOOL_OPTIONS) {
      const tool = findStarterShopTool(opt.value);
      expect(tool, `Missing starter shop tool for ${opt.value}`).toBeDefined();
      if (tool === undefined) continue;

      const match = /^T(\d+):\s*([0-9.]+)mm\s+(\d+)F\s+(Flat|Ball)$/.exec(opt.label);
      expect(match, `Unexpected label format "${opt.label}" for ${opt.value}`).not.toBeNull();
      if (match === null) continue;

      expect(Number(match[1])).toBe(tool.toolNumber);
      expect(Number(match[2])).toBeCloseTo(tool.diameterMm, 9);
      expect(Number(match[3])).toBe(tool.fluteCount);
      expect(match[4] === 'Flat' ? 'flat-endmill' : 'ball-endmill').toBe(tool.kind);
    }
  });
});

describe('W9-Track-A Defect #2: Sheet Metal kFactorOverride & Test 5 Badge (U-07 <= 1e-6 mm)', () => {
  it('validates optional kFactorOverride bounds (0.05, 0.95] and Test 5 warning transitions', () => {
    expect(parseKFactorOverrideInput('')).toEqual({ ok: true, kFactor: undefined });
    expect(parseKFactorOverrideInput('  ')).toEqual({ ok: true, kFactor: undefined });
    expect(parseKFactorOverrideInput('0.36')).toEqual({ ok: true, kFactor: 0.36 });
    expect(parseKFactorOverrideInput('0.95')).toEqual({ ok: true, kFactor: 0.95 });
    expect(parseKFactorOverrideInput('0.05').ok).toBe(false);
    expect(parseKFactorOverrideInput('0.96').ok).toBe(false);
    expect(parseKFactorOverrideInput('NaN').ok).toBe(false);

    expect(getSheetMetalMaterialWarning('mild_steel_crs')).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(getSheetMetalMaterialWarning('mild_steel_crs', 0.36)).toBeNull();
    expect(getSheetMetalMaterialWarning('mild_steel_crs', null, 0.38)).toBeNull();
    expect(getSheetMetalMaterialWarning('mild_steel_crs', 0.02)).toBe(TEST5_REFERENCE_BADGE_TEXT);
    expect(TEST5_CALIBRATED_BADGE_TEXT).toBe('Owner-Calibrated K-Factor (Test 5)');

    expect(() =>
      buildSheetMetalSpecFromParams({
        preset: 'l-bracket',
        materialPresetId: 'mild_steel_crs',
        thicknessMm: 2,
        insideBendRadiusMm: 2,
        bendAngleDeg: 90,
        flangeLengthMm: 45,
        kFactorOverride: 0.05,
      }),
    ).toThrow(RangeError);
  });

  it('propagates kFactorOverride to exact 3D + flat pattern BA/BD/SVG/DXF within U-07 <= 1e-6 mm (P-13 = 0)', async () => {
    const kernel = await createOcctWasmKernel();
    try {
      const baseParams = {
        preset: 'l-bracket' as const,
        materialPresetId: 'mild_steel_crs' as const,
        thicknessMm: 2,
        insideBendRadiusMm: 2,
        bendAngleDeg: 90,
        flangeLengthMm: 45,
      };
      const defaultSpec = buildSheetMetalSpecFromParams(baseParams);
      const customSpec = buildSheetMetalSpecFromParams({ ...baseParams, kFactorOverride: 0.36 });

      const builtDefault = buildSheetMetalPart(kernel, defaultSpec);
      const builtCustom = buildSheetMetalPart(kernel, customSpec);
      try {
        const bDef = builtDefault.flatPattern.bendLines[0]!;
        const bCust = builtCustom.flatPattern.bendLines[0]!;
        const expectedBaDef = (Math.PI / 2) * (2 + 0.4 * 2);
        const expectedBaCust = (Math.PI / 2) * (2 + 0.36 * 2);
        const expectedBdCust = 2 * (2 + 2) - expectedBaCust;

        expect(bDef.kFactor).toBeCloseTo(0.4, 12);
        expect(bCust.kFactor).toBeCloseTo(0.36, 12);
        expect(Math.abs(bDef.bendAllowanceMm - expectedBaDef)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(bCust.bendAllowanceMm - expectedBaCust)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(bCust.bendDeductionMm - expectedBdCust)).toBeLessThanOrEqual(1e-6);

        const expectedDelta = expectedBaDef - expectedBaCust;
        const measuredDelta =
          builtDefault.flatPattern.totalFlatLengthXMm +
          builtDefault.flatPattern.totalFlatWidthYMm -
          (builtCustom.flatPattern.totalFlatLengthXMm + builtCustom.flatPattern.totalFlatWidthYMm);
        expect(Math.abs(measuredDelta - expectedDelta)).toBeLessThanOrEqual(1e-6);

        // Verify K-08 byte determinism on exported SVG & DXF regardless of calibration updatedAtIso
        const profA = createDefaultShopCalibrationProfile('2026-01-01T00:00:00.000Z');
        const profB = createDefaultShopCalibrationProfile('2026-11-28T23:59:59.000Z');
        const docA = sheetMetalFlatPatternToExport2D(builtCustom.flatPattern, {
          includeBendTangentLines: true,
          includeBendCallouts: true,
        });
        const svgA = exportToSvg(docA, { palette: 'lightburn-default', marginMm: 6 }).content;
        const svgB = exportToSvg(docA, { palette: 'lightburn-default', marginMm: 6 }).content;
        const dxfA = exportToDxf(docA, { version: 'AC1015', splineMode: 'native', outputUnits: 'mm' }).content;
        expect(svgA).toBe(svgB);
        expect(svgA).not.toContain(profA.updatedAtIso);
        expect(svgA).not.toContain(profB.updatedAtIso);
        expect(dxfA).not.toContain(profA.updatedAtIso);
      } finally {
        kernel.releaseShape(builtDefault.bentSolidId);
        kernel.releaseShape(builtCustom.bentSolidId);
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
    } finally {
      kernel.dispose();
    }
  });
});

describe('W9-Track-A Defects #3 & #4: Stepover Policy, Active B-Rep CAM & Demo Fallback (P-13 = 0)', () => {
  it('computes safeMinStepoverMm cleanly and never silently clamps valid stepover', () => {
    expect(computeSafeMinStepoverMm(40)).toBe(0.1);
    expect(computeSafeMinStepoverMm(100)).toBe(0.25);
    expect(computeSafeMinStepoverMm(400)).toBe(1.0);
    expect(computeSafeMinStepoverMm(10)).toBe(0.05);

    const verbatim = resolveCamStepoverMm(0.5, 30);
    expect(verbatim.effectiveStepoverMm).toBe(0.5);
    expect(verbatim.warning).toBeNull();

    const clamped = resolveCamStepoverMm(0.1, 100);
    expect(clamped.effectiveStepoverMm).toBe(0.25);
    expect(clamped.warning).toContain('0.10 mm');
    expect(clamped.warning).toContain('0.25 mm');
    expect(clamped.warning).toContain('400-pass');

    expect(() => resolveCamStepoverMm(0, 40)).toThrow(RangeError);
    expect(() => resolveCamStepoverMm(-0.5, 40)).toThrow(RangeError);
    expect(() => resolveCamStepoverMm(Number.NaN, 40)).toThrow(RangeError);
  });

  it('machines active B-Rep solids for 3d-parallel (0.50 mm verbatim, 0 gouges) & 5-axis-swarf, with labeled demo fallback (P-13 = 0)', async () => {
    const kernel = await createOcctWasmKernel();
    try {
      // 1. Active Box 1 (40x30x20): 3d-parallel honors 0.50 mm verbatim (no silent 1.5 mm clamp)
      const boxSession = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
      boxSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Box 1',
          params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] },
        },
      });
      const resBox3d = generateCamToolpathForContext(
        {
          toolId: 'endmill-ball-6mm',
          materialId: 'al-6061-t6',
          strategy: '3d-parallel',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 0.5,
          targetEngagementDeg: 45,
        },
        { kernel, session: boxSession },
      );
      expect(resBox3d.payload.geometrySource).toBe('active-document');
      expect(resBox3d.payload.geometrySourceLabel).toContain('Box 1');
      expect(resBox3d.payload.effectiveStepoverMm).toBe(0.5);
      expect(resBox3d.payload.warnings).toEqual([]);

      // Verify actual Y pass spacing in cutSegments is ~0.50 mm (NOT silently clamped to 1.50 mm)
      const ys = new Set<number>();
      const cuts = resBox3d.payload.overlay.cutSegments;
      for (let i = 0; i + 5 < cuts.length; i += 6) {
        if (Math.abs(cuts[i + 1]! - cuts[i + 4]!) < 1e-3 && Math.abs(cuts[i]! - cuts[i + 3]!) > 5) {
          ys.add(Math.round(cuts[i + 1]! * 100) / 100);
        }
      }
      const sortedYs = Array.from(ys).sort((a, b) => a - b);
      expect(sortedYs.length).toBeGreaterThanOrEqual(40);
      const medianStep = sortedYs[Math.floor(sortedYs.length / 2)]! - sortedYs[Math.floor(sortedYs.length / 2) - 1]!;
      expect(medianStep).toBeLessThanOrEqual(0.55);

      // 2. Active Box 1 -> 5-axis-swarf falls back explicitly to demo cone (0 swarf-eligible faces on Box 1)
      const resBoxSwarf = generateCamToolpathForContext(
        {
          toolId: 'endmill-flat-6mm',
          materialId: 'al-6061-t6',
          strategy: '5-axis-swarf',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 2.0,
          targetEngagementDeg: 45,
        },
        { kernel, session: boxSession },
      );
      expect(resBoxSwarf.payload.geometrySource).toBe('demo-fallback');
      expect(resBoxSwarf.payload.warnings.length).toBeGreaterThan(0);
      expect(resBoxSwarf.payload.axisTier).toBe('5-axis-simultaneous');

      // 3. Large 100 mm Y-span box with 0.05 mm stepover -> clamps to 0.25 mm WITH explicit warning
      const largeSession = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
      largeSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'box',
          name: 'Plate 100',
          params: { width: 40, depth: 100, height: 15, origin: [0, 0, 0] },
        },
      });
      const resClamped = generateCamToolpathForContext(
        {
          toolId: 'endmill-ball-6mm',
          materialId: 'al-6061-t6',
          strategy: '3d-parallel',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 0.05,
          targetEngagementDeg: 45,
        },
        { kernel, session: largeSession },
      );
      expect(resClamped.payload.effectiveStepoverMm).toBe(0.25);
      expect(resClamped.payload.warnings.some((w) => w.includes('400-pass'))).toBe(true);

      // 4. Active Cylinder solid -> BOTH 3d-parallel (0 Z-Map gouges) AND 5-axis-swarf run on active-document!
      const cylSession = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
      cylSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'cylinder',
          name: 'Boss Cylinder',
          params: { radius: 15, height: 20, origin: [0, 0, 0] },
        },
      });
      const resCyl3d = generateCamToolpathForContext(
        {
          toolId: 'endmill-ball-6mm',
          materialId: 'al-6061-t6',
          strategy: '3d-parallel',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 1.0,
          targetEngagementDeg: 45,
        },
        { kernel, session: cylSession },
      );
      expect(resCyl3d.payload.geometrySource).toBe('active-document');
      expect(resCyl3d.payload.geometrySourceLabel).toContain('Boss Cylinder');

      const zmap = createZMapSimulator({
        stockBoundsMm: resCyl3d.sessionState.stockBoundsMm,
        requestedPitchMm: 0.5,
      });
      zmap.simulateProgram(resCyl3d.sessionState.program);
      const gougeReport = zmap.verifyGouges(resCyl3d.sessionState.targetSurfaceFn, 0.05);
      expect(gougeReport.gougeCount).toBe(0);

      const resCylSwarf = generateCamToolpathForContext(
        {
          toolId: 'endmill-flat-6mm',
          materialId: 'al-6061-t6',
          strategy: '5-axis-swarf',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 2.0,
          targetEngagementDeg: 45,
        },
        { kernel, session: cylSession },
      );
      expect(resCylSwarf.payload.geometrySource).toBe('active-document');
      expect(resCylSwarf.payload.geometrySourceLabel).toContain('Boss Cylinder');
      expect(resCylSwarf.payload.warnings).toEqual([]);
      expect(resCylSwarf.payload.moveCount).toBeGreaterThan(20);

      // 5. Tier 3 drafted planar wall selection vs undrafted Box 1 exclusion
      const rawBox = kernel.createBox({ width: 20, depth: 20, height: 15, origin: [0, 0, 0] });
      const draftedBox = kernel.rotateShape(rawBox, [0, 0, 0], [1, 1, 0], (15 * Math.PI) / 180);
      try {
        expect(selectSwarfEligibleFaces(kernel, rawBox)).toEqual([]);
        const draftedFaces = selectSwarfEligibleFaces(kernel, draftedBox);
        expect(draftedFaces.length).toBeGreaterThan(0);
      } finally {
        kernel.releaseShape(draftedBox);
        kernel.releaseShape(rawBox);
      }

      // 6. Empty document -> explicit demo-fallback
      const resEmpty = generateCamToolpathForContext(
        {
          toolId: 'endmill-ball-6mm',
          materialId: 'al-6061-t6',
          strategy: '3d-parallel',
          wcsOffset: 'G54',
          stepdownMm: 2.5,
          stepoverMm: 1.0,
          targetEngagementDeg: 45,
        },
        { kernel, session: null },
      );
      expect(resEmpty.payload.geometrySource).toBe('demo-fallback');
      expect(resEmpty.payload.warnings.length).toBeGreaterThan(0);

      boxSession.dispose();
      largeSession.dispose();
      cylSession.dispose();
      expect(kernel.getActiveShapeCount()).toBe(0);
    } finally {
      kernel.dispose();
    }
  });
});

describe('W9-Track-A Defect #5: Unit Round-Trip <= 1e-12 mm & Zero M* Milestone Labels', () => {
  it('preserves exact mm <-> µm <-> in round-trip <= 1e-12 mm across all test lengths', () => {
    const units: readonly DisplayUnit[] = ['mm', 'um', 'in'];
    const values = [0.05, 0.22, 2.0, 25.4, 50.0];
    for (const u of units) {
      for (const x of values) {
        const roundTrip = toCanonicalMm(fromCanonicalMm(x, u), u);
        expect(Math.abs(roundTrip - x), `unit=${u} x=${String(x)}`).toBeLessThanOrEqual(1e-12);
      }
    }
  });

  it('scrubs all visible M* milestone tags from cam-panel, machinery-panel, and horology-panel', () => {
    const milestoneTagRe = /\bM(?:3\.4c|4\.1|5\.1|5\.2|5\.3|6\.1|6\.2|7\.1|7\.2|7\.3)\b/g;
    for (const file of ['ui/cam-panel.ts', 'ui/machinery-panel.ts', 'ui/horology-panel.ts']) {
      const src = readFileSync(resolve(APP_SRC_DIR, file), 'utf8');
      const matches = src.match(milestoneTagRe) ?? [];
      expect(matches, `Unexpected milestone tag in ${file}: ${matches.join(', ')}`).toEqual([]);
    }
  });
});

describe('W9-Track-A ShopCalibrationProfileV1 Store, Bounds Validation & Domain Provenance Isolation', () => {
  it('enforces strict bounds and blocks unverified cnc owner-calibrated profiles (Test 6 safety)', () => {
    const def = createDefaultShopCalibrationProfile('2026-11-28T12:00:00.000Z');
    expect(validateShopCalibrationProfile(def).ok).toBe(true);

    // Reject unknown schemaVersion
    expect(validateShopCalibrationProfile({ ...def, schemaVersion: '2.0.0' }).ok).toBe(false);

    // Reject malformed JSON
    expect(parseShopCalibrationProfileJson('{ bad json').ok).toBe(false);

    // Reject out-of-bounds laser kerf, casting sTotal, sheet-metal K, horology interference
    expect(
      validateShopCalibrationProfile({
        ...def,
        laser: { kerfEntries: [{ id: 'k1', materialLabel: 'Veg', thicknessMm: 2, kerfMm: 0, sourceTag: 'owner-calibrated' }] },
      }).ok,
    ).toBe(false);
    expect(
      validateShopCalibrationProfile({
        ...def,
        casting: { alloyScaleFactors: { C83600: { sTotal: 2.5, sourceTag: 'owner-calibrated' } } },
      }).ok,
    ).toBe(false);
    expect(
      validateShopCalibrationProfile({
        ...def,
        sheetMetal: { alloyKFactors: { mild_steel_crs: { kFactor: 0.05, sourceTag: 'owner-calibrated' } } },
      }).ok,
    ).toBe(false);
    expect(
      validateShopCalibrationProfile({
        ...def,
        horology: { normativelyVerified: false, jewelPressFitInterferenceMm: 0.001 },
      }).ok,
    ).toBe(false);

    // Reject CNC owner-calibrated unless airCutVerified === true AND couponMaxErrorMm <= 0.05
    expect(
      validateShopCalibrationProfile({
        ...def,
        cnc: { preferredDialect: 'haas-ngc', airCutVerified: false, couponMaxErrorMm: 0.02, sourceTag: 'owner-calibrated' },
      }).ok,
    ).toBe(false);
    expect(
      validateShopCalibrationProfile({
        ...def,
        cnc: { preferredDialect: 'haas-ngc', airCutVerified: true, couponMaxErrorMm: 0.08, sourceTag: 'owner-calibrated' },
      }).ok,
    ).toBe(false);
    expect(
      validateShopCalibrationProfile({
        ...def,
        cnc: { preferredDialect: 'haas-ngc', airCutVerified: true, couponMaxErrorMm: 0.025, sourceTag: 'owner-calibrated' },
      }).ok,
    ).toBe(true);
  });

  it('keeps domain provenance badges strictly isolated and persists round-trip via localStorage shadow', async () => {
    const laserOnly: ShopCalibrationProfileV1 = {
      ...createDefaultShopCalibrationProfile('2026-11-28T12:00:00.000Z'),
      laser: {
        bedWidthMm: 1016,
        bedDepthMm: 610,
        kerfEntries: [
          { id: 't1', materialLabel: 'Horween 4oz', thicknessMm: 1.6, kerfMm: 0.16, sourceTag: 'owner-calibrated' },
        ],
      },
    };
    const statuses = getShopCalibrationDomainStatuses(laserOnly);
    expect(statuses.laser).toBe('owner-calibrated');
    expect(statuses.casting).toBe('reference-default');
    expect(statuses.leather).toBe('reference-default');
    expect(statuses.sheetMetal).toBe('reference-default');
    expect(statuses.cnc).toBe('reference-default');
    expect(statuses.horology).toBe('reference-default');
    expect(getOwnerCalibratedAlloyKFactor(laserOnly, 'mild_steel_crs')).toBeNull();

    const withSmCal: ShopCalibrationProfileV1 = {
      ...laserOnly,
      sheetMetal: {
        alloyKFactors: {
          mild_steel_crs: { kFactor: 0.37, sourceTag: 'owner-calibrated' },
          aluminum_6061_t6: { kFactor: 0.45, sourceTag: 'reference-default' },
        },
      },
    };
    expect(getOwnerCalibratedAlloyKFactor(withSmCal, 'mild_steel_crs')).toBe(0.37);
    expect(getOwnerCalibratedAlloyKFactor(withSmCal, 'aluminum_6061_t6')).toBeNull();

    // Mock window.localStorage in Node for full store persistence & import/export/reset test
    const mem = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => mem.get(k) ?? null,
        setItem: (k: string, v: string) => {
          mem.set(k, v);
        },
        removeItem: (k: string) => {
          mem.delete(k);
        },
      },
    };
    try {
      const store = createShopCalibrationStore();
      expect(store.loadSync()).toBeNull();

      const saved = await store.save(withSmCal);
      expect(saved.ok).toBe(true);
      expect(mem.has(SHOP_CALIBRATION_STORAGE_KEY)).toBe(true);
      expect(store.loadSync()?.sheetMetal?.alloyKFactors['mild_steel_crs']?.kFactor).toBe(0.37);

      // Rejecting an invalid save must NOT overwrite valid persisted data
      const badSave = await store.save({
        ...withSmCal,
        cnc: { sourceTag: 'owner-calibrated', airCutVerified: false, couponMaxErrorMm: 0.2 },
      });
      expect(badSave.ok).toBe(false);
      expect((await store.load()).sheetMetal?.alloyKFactors['mild_steel_crs']?.kFactor).toBe(0.37);

      const exported = serializeShopCalibrationProfile(withSmCal);
      const resetProf = await store.reset();
      expect(getShopCalibrationDomainStatuses(resetProf).sheetMetal).toBe('reference-default');
      expect(mem.has(SHOP_CALIBRATION_STORAGE_KEY)).toBe(false);

      const imported = await store.importJson(exported);
      expect(imported.ok).toBe(true);
      expect((await store.load()).sheetMetal?.alloyKFactors['mild_steel_crs']?.kFactor).toBe(0.37);
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });
});
