import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkShapePdq,
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import {
  computeCachedPartBomMetrics,
  extractAssemblyBom,
  type AssemblyBom,
} from '@sjcad/assembly';
import {
  compareShapeGeometryMetrics,
  exportStepWithCaxIf,
  importAssemblyFromXcafStep,
  measureShapeGeometry,
} from '@sjcad/interchange';
import {
  analyze3DToleranceStack,
  analyzeVda4955SubThresholdFeatures,
  analyzeWatchGearPairDepthing,
  buildHg2JewelArborSubassembly,
  buildHg3MovementAssembly,
  buildMg2GearReducerAssembly,
  buildWatchGear3D,
  evaluateBearingHousingHoleLimits,
  HG3_ENVELOPE_SPECS,
  verifyWatchGearPairMeshCycle,
  type Hg3MovementAssemblyResult,
  type ToleranceContributor3D,
} from '../../src/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function serializeBomJson(bom: AssemblyBom): string {
  return JSON.stringify(
    {
      assemblyId: bom.assemblyId,
      assemblyName: bom.assemblyName,
      totalUniqueParts: bom.totalUniqueParts,
      totalInstanceCount: bom.totalInstanceCount,
      totalMassGrams: Number(bom.totalMassGrams.toFixed(6)),
      rows: bom.rows.map((r) => ({
        partDefinitionId: r.partDefinitionId,
        partNumber: r.partNumber,
        name: r.name,
        quantity: r.quantity,
        unitMassGrams: Number(r.unitMassGrams.toFixed(6)),
        totalMassGrams: Number(r.totalMassGrams.toFixed(6)),
      })),
    },
    null,
    2,
  );
}

function serializeBomCsv(bom: AssemblyBom): string {
  const header = 'partDefinitionId,partNumber,name,quantity,unitMassGrams,totalMassGrams';
  const lines = bom.rows.map((r) =>
    [
      r.partDefinitionId,
      r.partNumber,
      `"${r.name.replaceAll('"', '""')}"`,
      String(r.quantity),
      r.unitMassGrams.toFixed(6),
      r.totalMassGrams.toFixed(6),
    ].join(','),
  );
  return `${header}\n${lines.join('\n')}\n`;
}

describe('W10 Track B — MG-2 & HG-2 Golden Acceptance (X-04, H-05, A-05, H-01, H-03, H-06)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, 60_000);

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'MG-2 two-stage gear reducer: X-04 vendor 608 bearing STEP round-trip, AP242 XCAF assembly, deterministic BOM JSON/CSV, H-05 H7/g6 & H7/p6 fits, A-02 <= 1e-6, A-05 0 clashes, 0 G-code DRO (P-13 = 0)',
    () => {
      const mg2 = buildMg2GearReducerAssembly(kernel, {
        inputAngleRad: 0.12,
        perturbInitialPoses: true,
      });
      try {
        // 1. X-04 vendor bearing STEP round-trip (608 bearing prototype -> AP242 STEP -> re-import -> volume/bbox parity)
        const bearingId = mg2.prototypeShapes.get('part-bearing-608');
        expect(bearingId).toBeDefined();
        const bearingPre = measureShapeGeometry(kernel, bearingId!);
        const bearingCax = exportStepWithCaxIf(kernel, bearingId!, {
          schema: 'AP242',
          bodyName: 'Vendor_608_Bearing',
        });
        expect(bearingCax.consistency.passed).toBe(true);
        expect(bearingCax.consistency.volumeRelativeError).toBeLessThanOrEqual(1e-6);

        let bearingReimp: ShapeId | null = null;
        try {
          bearingReimp = kernel.importStep(bearingCax.stepText);
          expect(kernel.isValidShape(bearingReimp)).toBe(true);
          expect(checkShapePdq(kernel, bearingReimp, 'machining').ok).toBe(true);
          const bearingPost = measureShapeGeometry(kernel, bearingReimp);
          const cmp = compareShapeGeometryMetrics(bearingPre, bearingPost, 1e-6);
          expect(cmp.passed).toBe(true);
          expect(cmp.volumeRelError).toBeLessThanOrEqual(1e-6);
          expect(cmp.boundsMaxErrorMm).toBeLessThanOrEqual(1e-6);
        } finally {
          if (bearingReimp !== null) kernel.releaseShape(bearingReimp);
        }

        // 2. AP242 XCAF assembly export + round-trip leaf count verification
        expect(mg2.stepExport.schema).toBe('AP242');
        expect(mg2.stepExport.audit.valid).toBe(true);
        expect(mg2.stepExport.leafCount).toBe(23);
        const importedAsm = importAssemblyFromXcafStep(kernel, mg2.stepExport.stepText);
        try {
          expect(importedAsm.leaves).toHaveLength(23);
        } finally {
          importedAsm.releaseAll();
        }

        // 3. Deterministic BOM JSON & CSV
        const bom2 = extractAssemblyBom(
          mg2.document,
          computeCachedPartBomMetrics(kernel, mg2.document, mg2.prototypeShapes),
        );
        const json1 = serializeBomJson(mg2.bom);
        const json2 = serializeBomJson(bom2);
        const csv1 = serializeBomCsv(mg2.bom);
        const csv2 = serializeBomCsv(bom2);
        expect(json1).toBe(json2);
        expect(csv1).toBe(csv2);
        expect(() => JSON.parse(json1)).not.toThrow();
        expect(mg2.bom.totalUniqueParts).toBe(9);
        expect(mg2.bom.totalInstanceCount).toBe(23);
        expect(csv1).toContain('part-bearing-608');

        // 4. H-05 ISO 286 H7/g6 sliding, H7/p6 press, and 608 Ø22 mm H7/JS7 housing bore limits
        expect(mg2.fits.shaftBearingJournalH7g6.designation).toBe('H7/g6');
        expect(mg2.fits.shaftBearingJournalH7g6.classification).toBe('clearance');
        expect(mg2.fits.slidingShaftBoreH7g6.designation).toBe('H7/g6');
        expect(mg2.fits.slidingShaftBoreH7g6.classification).toBe('clearance');
        expect(mg2.fits.gearHubPressH7p6.designation).toBe('H7/p6');
        expect(mg2.fits.gearHubPressH7p6.classification).toBe('interference');
        const h7Bearing22 = evaluateBearingHousingHoleLimits(22, 'H7');
        expect(h7Bearing22.upperDeviationUm).toBe(21);
        expect(h7Bearing22.lowerDeviationUm).toBe(0);

        // 5. A-02 SE(3) mate solver convergence <= 1e-6 & A-05 0 B-Rep clashes & 0 G-code DRO
        expect(mg2.mateSolveResult.converged).toBe(true);
        expect(mg2.mateSolveResult.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
        expect(mg2.mateSolveResult.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);
        expect(mg2.interferenceReport.interferenceCount).toBe(0);
        expect(mg2.interferenceReport.totalInstanceCount).toBe(23);
        expect(mg2.forbiddenCncTokens).toHaveLength(0);
      } finally {
        mg2.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    90_000,
  );

  it(
    'HG-2 horology wheel-pinion pair & jeweled subassembly: H-01 flank/PDQ, H-03 0-overlap full mesh cycle + STEP delta <= 1e-5 mm^3, -0.010 mm jewel press-fit, H-06 VDA 4955, 0 clashes (P-13 = 0)',
    () => {
      const hg2 = buildHg2JewelArborSubassembly(kernel);
      let wheelId: ShapeId | null = null;
      let pinionId: ShapeId | null = null;
      let wheelRtId: ShapeId | null = null;
      try {
        // Subassembly checks: horology tolerance <= 1e-4, -0.010 mm jewel press-fit, 0 clashes, AP242 STEP, 0 G-code
        expect(hg2.allSolidsValid).toBe(true);
        expect(hg2.maxBRepToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(hg2.wheelJewelFit.pressFit.interferenceMm).toBeCloseTo(0.01, 12);
        expect(hg2.wheelJewelFit.allWithinSpecWorstCase).toBe(true);
        expect(hg2.wheelJewelFit.allWithinSpecRss).toBe(true);
        expect(hg2.pinionJewelFit.pressFit.interferenceMm).toBeCloseTo(0.01, 12);
        expect(hg2.pinionJewelFit.allWithinSpecWorstCase).toBe(true);
        expect(hg2.interferenceReport.interferenceCount).toBe(0);
        expect(hg2.stepExport.schema).toBe('AP242');
        expect(hg2.stepExport.audit.valid).toBe(true);
        expect(hg2.forbiddenCncTokens).toHaveLength(0);

        // H-01 / H-03 / H-06 on m = 0.05 mm 60T epicycloidal wheel x 10T pinion
        const depthing = analyzeWatchGearPairDepthing({
          moduleMm: 0.05,
          wheelTeeth: 60,
          pinionTeeth: 10,
        });
        const wheel = buildWatchGear3D(kernel, {
          mode: 'epicycloid',
          role: 'wheel',
          moduleMm: 0.05,
          teeth: 60,
          matingTeeth: 10,
          thicknessMm: 0.2,
          boreDiameterMm: 0.5,
          spokes: { count: 5, hubDiameterMm: 0.84, rimWidthMm: 0.24, spokeWidthMm: 0.16 },
        });
        wheelId = wheel.shapeId;
        const pinion = buildWatchGear3D(kernel, {
          mode: 'epicycloid',
          role: 'pinion',
          moduleMm: 0.05,
          teeth: 10,
          matingTeeth: 60,
          thicknessMm: 0.2,
          boreDiameterMm: 0.16,
        });
        pinionId = pinion.shapeId;

        expect(wheel.isValid).toBe(true);
        expect(pinion.isValid).toBe(true);
        expect(wheel.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(pinion.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(checkShapePdq(kernel, wheelId, 'horology').ok).toBe(true);
        expect(checkShapePdq(kernel, pinionId, 'horology').ok).toBe(true);

        // H-03 full mesh cycle 0 overlap + STEP volume round-trip delta <= 1e-5 mm^3
        const meshCycle = verifyWatchGearPairMeshCycle(kernel, wheelId, pinionId, {
          wheelTeeth: 60,
          pinionTeeth: 10,
          centerDistanceMm: depthing.operatingCenterDistanceMm,
          steps: 12,
          pinionInitialPhaseRad: depthing.meshingPinionPhaseRad,
        });
        expect(meshCycle.passed).toBe(true);
        expect(meshCycle.interferenceStepCount).toBe(0);
        expect(meshCycle.maxOverlapVolumeMm3).toBe(0);

        const preVol = kernel.getVolume(wheelId);
        const step = kernel.exportStep(wheelId, { schema: 'AP242' });
        wheelRtId = kernel.importStep(step);
        const postVol = kernel.getVolume(wheelRtId);
        expect(Math.abs(postVol - preVol)).toBeLessThanOrEqual(1e-5);

        // H-06 VDA 4955 (< 0.020 mm) sub-threshold edge advisory
        const vda = analyzeVda4955SubThresholdFeatures(kernel, wheelId);
        expect(vda.hasWarnings).toBe(true);
        expect(vda.subThresholdEdgeCount).toBeGreaterThan(0);
      } finally {
        if (wheelRtId !== null) kernel.releaseShape(wheelRtId);
        if (pinionId !== null) kernel.releaseShape(pinionId);
        if (wheelId !== null) kernel.releaseShape(wheelId);
        hg2.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    90_000,
  );
});

describe('W10 Track B — HG-3 6497-Class Hand-Wound Movement Golden Acceptance (A-08 4x36 Sweep, H-04 <= 1e-9, AP242 XCAF + BOM)', () => {
  let kernel: BRepKernel;
  let hg3: Hg3MovementAssemblyResult;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
    hg3 = buildHg3MovementAssembly(kernel, {
      kinematicSteps: 36,
      includeStepExport: false,
    });
  }, 90_000);

  afterAll(() => {
    hg3.releaseAll();
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'HG-3 envelope Ø36.60x4.50 mm, 17 jewels, AP242 XCAF STEP (K-08 deterministic), deterministic BOM JSON/CSV, H-04 <= 1e-9, A-08 ratio <= 1e-9, 0 static clashes',
    () => {
      expect(hg3.caliberName).toBe(HG3_ENVELOPE_SPECS.caliberName);
      expect(hg3.mainplateDiameterMm).toBeCloseTo(36.6, 9);
      expect(hg3.totalHeightMm).toBeCloseTo(4.5, 9);
      expect(hg3.jewelCount).toBe(17);
      expect(hg3.beatRateVph).toBeCloseTo(18000, 9);
      expect(hg3.allPrototypesValid).toBe(true);
      expect(hg3.maxPrototypeToleranceMm).toBeLessThanOrEqual(1e-4);

      // A-08 going-train ratio <= 1e-9 & 0 static clashes
      expect(hg3.goingTrainKinematics.passedA08).toBe(true);
      expect(hg3.goingTrainKinematics.maxRatioRelativeError).toBeLessThanOrEqual(1e-9);
      expect(hg3.staticInterference.interferenceCount).toBe(0);

      // H-04 <= 1e-9 tolerance stack-up verification (both movement axial stack & closed-form 3D projection)
      expect(hg3.axialStack3D.nominalMm).toBeCloseTo(0.02, 12);
      expect(hg3.axialStack3D.capability?.withinSpecWorstCase).toBe(true);
      const cos30 = Math.cos(Math.PI / 6);
      const contributors: readonly ToleranceContributor3D[] = [
        { id: 'mainplate-seat', nominalMm: 1.8, upperTolMm: 0.004, lowerTolMm: -0.004, axisVector: [0, 0, 1] },
        { id: 'inclined-cock', nominalMm: 1.0, upperTolMm: 0.003, lowerTolMm: -0.003, axisVector: [0.5, 0, -cos30] },
      ];
      const stack = analyze3DToleranceStack({
        contributors,
        gapUnitDirection: [0, 0, 1],
        lslMm: 0.9,
        uslMm: 0.97,
      });
      const expectedNominal = 1.8 - 1.0 * cos30;
      const expectedWcHalf = 0.004 + cos30 * 0.003;
      expect(Math.abs(stack.nominalMm - expectedNominal)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(stack.worstCase.symmetricHalfBandMm - expectedWcHalf)).toBeLessThanOrEqual(1e-9);

      // Deterministic BOM JSON & CSV with 17 jewel instances
      const jewelInstances = hg3.bom.rows
        .filter((r) => r.partDefinitionId.startsWith('hg3-jewel-'))
        .reduce((acc, r) => acc + r.quantity, 0);
      expect(jewelInstances).toBe(17);
      const bom2 = extractAssemblyBom(
        hg3.document,
        computeCachedPartBomMetrics(kernel, hg3.document, hg3.prototypeShapes),
      );
      expect(serializeBomJson(hg3.bom)).toBe(serializeBomJson(bom2));
      expect(serializeBomCsv(hg3.bom)).toBe(serializeBomCsv(bom2));

      // AP242 XCAF STEP export (X-01 audit valid + K-08 byte determinism)
      const step1 = hg3.exportAp242Step();
      const step2 = hg3.exportAp242Step();
      expect(step1.schema).toBe('AP242');
      expect(step1.audit.valid).toBe(true);
      expect(step1.leafCount).toBe(hg3.bom.totalInstanceCount);
      expect(step1.stepText).toBe(step2.stepText);
      expect(hg3.forbiddenGcodeTokens).toEqual([]);
    },
    90_000,
  );

  it(
    'HG-3 A-08 full 36-step direct Common(fuzzy=0) B-Rep mesh sweep on Stages 1 & 2 (72 steps, 0 overlap)',
    () => {
      const sweep = hg3.verifyStageMeshes({
        stageIds: ['stage1_barrel_to_center', 'stage2_center_to_third'],
        stepsPerStage: 36,
      });
      expect(sweep.passed).toBe(true);
      expect(sweep.totalStepsChecked).toBe(72);
      expect(sweep.totalInterferenceSteps).toBe(0);
      expect(sweep.maxOverlapVolumeMm3).toBe(0);
    },
    120_000,
  );

  it(
    'HG-3 A-08 full 36-step direct Common(fuzzy=0) B-Rep mesh sweep on Stages 3 & 4 down to m=0.05 mm (72 steps, 0 overlap)',
    () => {
      const sweep = hg3.verifyStageMeshes({
        stageIds: ['stage3_third_to_fourth', 'stage4_fourth_to_escape'],
        stepsPerStage: 36,
      });
      expect(sweep.passed).toBe(true);
      expect(sweep.totalStepsChecked).toBe(72);
      expect(sweep.totalInterferenceSteps).toBe(0);
      expect(sweep.maxOverlapVolumeMm3).toBe(0);
    },
    120_000,
  );
});
