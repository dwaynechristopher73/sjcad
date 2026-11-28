import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import { flattenAssemblyInstances, se3ToAffineMatrix3x4 } from '@sjcad/assembly';
import { exportAssemblyToXcafStep } from '@sjcad/interchange';
import {
  buildHg3MovementAssembly,
  HG3_ENVELOPE_SPECS,
  type Hg3MovementAssemblyResult,
} from '../src/kinematics/hg3-movement.js';
import {
  EXTERNAL_MOVEMENT_SPECIMENS,
  getExternalMovementSpecimen,
  verifyExternalMovementSpecimen,
  type ExternalSpecimenCacheReader,
  type ExternalSpecimenLicenseAck,
} from '../src/kinematics/external-movement-specimens.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.3 Clean-Room HG-3 Hand-Wound Movement & Out-of-Git OM10/ML01 Specimens', () => {
  let kernel: BRepKernel;
  let hg3: Hg3MovementAssemblyResult;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
    hg3 = buildHg3MovementAssembly(kernel, {
      kinematicSteps: 36,
      includeStepExport: false,
    });
  }, 60_000);

  afterAll(() => {
    hg3.releaseAll();
    // Idempotent Symbol.dispose check
    hg3[Symbol.dispose]();
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'HG-3 envelope, 17 jewels, H-04 stacks, asymmetric steady pins, 0 static clashes, BOM & mass properties',
    () => {
      expect(hg3.caliberName).toBe(HG3_ENVELOPE_SPECS.caliberName);
      expect(hg3.mainplateDiameterMm).toBeCloseTo(36.6, 9);
      expect(hg3.totalHeightMm).toBeCloseTo(4.5, 9);
      expect(hg3.jewelCount).toBe(17);
      expect(hg3.beatRateVph).toBeCloseTo(18000, 9);
      expect(hg3.powerReserveHours).toBeGreaterThan(46.0);
      expect(hg3.goingTrainKinematics.passedA08).toBe(true);
      expect(hg3.goingTrainKinematics.maxRatioRelativeError).toBeLessThanOrEqual(1e-9);

      // All B-Rep prototypes valid with horology maxTol <= 1e-4 mm
      expect(hg3.allPrototypesValid).toBe(true);
      expect(hg3.maxPrototypeToleranceMm).toBeLessThanOrEqual(1e-4);

      // 17 jewel instances verified in BOM & H-04 tolerance stacks within spec
      const jewelInstances = hg3.bom.rows
        .filter((r) => r.partDefinitionId.startsWith('hg3-jewel-'))
        .reduce((acc, r) => acc + r.quantity, 0);
      expect(jewelInstances).toBe(17);
      expect(hg3.jewelFitReports).toHaveLength(6);
      for (const report of hg3.jewelFitReports) {
        expect(report.sourceTag).toBe('reference-default');
        expect(report.pressFit.interferenceMm).toBeCloseTo(0.01, 12);
        expect(report.allWithinSpecWorstCase).toBe(true);
        expect(report.allWithinSpecRss).toBe(true);
      }
      expect(hg3.axialStack3D.nominalMm).toBeCloseTo(0.02, 12);
      expect(hg3.axialStack3D.capability?.withinSpecWorstCase).toBe(true);

      // All 3 bridge steady-pin layouts pass 180-degree asymmetric foolproof validation
      expect(hg3.steadyPinValidations).toHaveLength(3);
      for (const v of hg3.steadyPinValidations) {
        expect(v.valid).toBe(true);
        expect(v.is180DegSymmetric).toBe(false);
      }

      // Zero static B-Rep clashes across mainplate, 3 bridges, arbors, 17 jewels, pins, screws, escape wheel, pallet fork, roller & banking pins
      expect(hg3.staticInterference.interferenceCount).toBe(0);
      expect(hg3.bom.totalInstanceCount).toBeGreaterThanOrEqual(50);
      expect(hg3.massProperties.volumeMm3).toBeGreaterThan(0);
      expect(hg3.massProperties.massGrams).toBeGreaterThan(0);

      // Direct world-space Common(fuzzy=0) overlap check on all 4 placed HG-3 gear-train stages & escapement
      // (certifying the exact placed transforms exported in AP242 STEP have 0.000000 mm³ overlap!)
      const flatByPath = new Map(
        flattenAssemblyInstances(hg3.document).map((inst) => [inst.pathKey, inst]),
      );
      const worldPairs: readonly [string, string][] = [
        ['sub-train/barrel-80t', 'sub-train/center-pinion-12t'],
        ['sub-train/center-wheel-64t', 'sub-train/third-pinion-8t'],
        ['sub-train/third-wheel-75t', 'sub-train/fourth-pinion-10t'],
        ['sub-train/fourth-wheel-80t', 'sub-train/escape-pinion-8t'],
        ['sub-escapement/escape-wheel-15t', 'sub-escapement/pallet-fork'],
        ['sub-escapement/pallet-fork', 'sub-escapement/double-roller'],
      ];
      for (const [pathA, pathB] of worldPairs) {
        const instA = flatByPath.get(pathA)!;
        const instB = flatByPath.get(pathB)!;
        const locA = kernel.locateShape(
          hg3.prototypeShapes.get(instA.partDefinitionId)!,
          se3ToAffineMatrix3x4(instA.worldTransform),
        );
        const locB = kernel.locateShape(
          hg3.prototypeShapes.get(instB.partDefinitionId)!,
          se3ToAffineMatrix3x4(instB.worldTransform),
        );
        try {
          const ov = kernel.measureOverlapVolume(locA, locB, 1e-9);
          expect(ov.hasOverlap, `World-space overlap on ${pathA} vs ${pathB}`).toBe(false);
          expect(ov.volumeMm3, `World-space volume on ${pathA} vs ${pathB}`).toBe(0);
        } finally {
          kernel.releaseShape(locB);
          kernel.releaseShape(locA);
        }
      }
    },
    45_000,
  );

  it(
    'HG-3 H-06 VDA 4955 sub-0.020 mm warning (> 0 on m = 0.05 fourth wheel), AP242 XCAF STEP & H-07 0 G-code setup sheet',
    () => {
      // H-06 VDA 4955 (< 0.020 mm) advisory on m = 0.05 mm 80T fourth wheel
      expect(hg3.fourthWheelVda4955.hasWarnings).toBe(true);
      expect(hg3.fourthWheelVda4955.subThresholdEdgeCount).toBeGreaterThan(0);
      expect(hg3.fourthWheelVda4955.subThresholdEdgeCount).toBe(160);

      // Hierarchical AP242 XCAF STEP export (executed in its own 45s test block for CI 2-core V8 safety)
      const stepExport = hg3.exportAp242Step();
      expect(stepExport.schema).toBe('AP242');
      expect(stepExport.audit.valid).toBe(true);
      expect(stepExport.leafCount).toBe(hg3.bom.totalInstanceCount);
      expect(stepExport.stepText).toContain('ISO-10303-21;');

      // H-07 DECLARED-GAP turning setup sheet with 0 forbidden G-code tokens
      expect(hg3.setupSheetMarkdown).toContain('H-07 DECLARED-GAP');
      expect(hg3.setupSheetMarkdown).toContain('VDA 4955');
      expect(hg3.setupSheetJson).toContain('SJ-HG3-16.5L');
      expect(hg3.forbiddenGcodeTokens).toEqual([]);
    },
    45_000,
  );

  it(
    'HG-3 Stages 1 & 2 12-step direct Common(fuzzy=0) B-Rep mesh sweeps pass with 0 overlap',
    () => {
      const sweep = hg3.verifyStageMeshes({
        stageIds: ['stage1_barrel_to_center', 'stage2_center_to_third'],
        stepsPerStage: 12,
      });
      expect(sweep.passed).toBe(true);
      expect(sweep.totalStepsChecked).toBe(24);
      expect(sweep.totalInterferenceSteps).toBe(0);
      expect(sweep.maxOverlapVolumeMm3).toBe(0);
    },
    45_000,
  );

  it(
    'HG-3 Stages 3 & 4 (down to m = 0.05 mm) 12-step direct Common(fuzzy=0) B-Rep mesh sweeps pass with 0 overlap',
    () => {
      const sweep = hg3.verifyStageMeshes({
        stageIds: ['stage3_third_to_fourth', 'stage4_fourth_to_escape'],
        stepsPerStage: 12,
      });
      expect(sweep.passed).toBe(true);
      expect(sweep.totalStepsChecked).toBe(24);
      expect(sweep.totalInterferenceSteps).toBe(0);
      expect(sweep.maxOverlapVolumeMm3).toBe(0);
    },
    45_000,
  );

  it(
    'enforces license hygiene & Zero-Fabrication skipped_uncached on OM10 (CC-BY-SA-3.0) and ML01, and verifies local cached STEP with P-13 = 0',
    () => {
      expect(EXTERNAL_MOVEMENT_SPECIMENS).toHaveLength(2);
      const om10 = getExternalMovementSpecimen('openmovement-om10');
      const ml01 = getExternalMovementSpecimen('marco-lang-ml01');

      expect(om10.license).toBe('CC-BY-SA-3.0');
      expect(om10.redistributionAllowed).toBe(false);
      expect(om10.ebaucheMarkingNotice).toContain('ébauche');
      expect(ml01.license).toContain('SPDX Unverified');
      expect(ml01.redistributionAllowed).toBe(false);
      expect(ml01.ciAutomationAllowed).toBe(false);

      // 1. Uncached reader (CI default) -> honest skipped_uncached with zero fabricated metrics
      const emptyReader: ExternalSpecimenCacheReader = {
        readLicenseAck: () => null,
        listStepFiles: () => [],
        readStepFile: () => null,
      };
      const om10Skip = verifyExternalMovementSpecimen(kernel, 'openmovement-om10', emptyReader);
      const ml01Skip = verifyExternalMovementSpecimen(kernel, 'marco-lang-ml01', emptyReader);
      expect(om10Skip.status).toBe('skipped_uncached');
      expect(om10Skip.allValid).toBeNull();
      expect(om10Skip.fileMetrics).toEqual([]);
      expect(ml01Skip.status).toBe('skipped_uncached');
      expect(ml01Skip.allValid).toBeNull();

      // 2. Cached STEP without ébauche notice ack -> license_unacknowledged
      const sampleBox = kernel.createBox({ width: 5, depth: 5, height: 1, origin: [0, 0, 0] });
      let syntheticStep: string;
      try {
        syntheticStep = exportAssemblyToXcafStep(
          kernel,
          { roots: [{ name: 'MockPart', shapeId: sampleBox }] },
          { schema: 'AP242' },
        ).stepText;
      } finally {
        kernel.releaseShape(sampleBox);
      }

      const missingEbaucheAck: ExternalSpecimenLicenseAck = {
        specimenId: 'openmovement-om10',
        license: om10.license,
        accepted: true,
        acceptedAtIso: '2026-11-27T00:00:00Z',
        ebaucheNoticeAcknowledged: false,
      };
      const unackedReader: ExternalSpecimenCacheReader = {
        readLicenseAck: () => missingEbaucheAck,
        listStepFiles: () => ['local-test.step'],
        readStepFile: () => syntheticStep,
      };
      const unacked = verifyExternalMovementSpecimen(kernel, 'openmovement-om10', unackedReader);
      expect(unacked.status).toBe('license_unacknowledged');

      // 3. Properly license-acknowledged local mock cache -> verified + P-13 = 0 handle cleanup
      const beforeActive = kernel.getActiveShapeCount();
      const beforeWasm = kernel.getWasmShapeCount();
      const validAck: ExternalSpecimenLicenseAck = {
        specimenId: 'openmovement-om10',
        license: om10.license,
        accepted: true,
        acceptedAtIso: '2026-11-27T00:00:00Z',
        ebaucheNoticeAcknowledged: true,
      };
      const validReader: ExternalSpecimenCacheReader = {
        readLicenseAck: () => validAck,
        listStepFiles: () => ['local-test.step'],
        readStepFile: () => syntheticStep,
      };
      const verified = verifyExternalMovementSpecimen(kernel, 'openmovement-om10', validReader);
      expect(verified.status).toBe('verified');
      expect(verified.allValid).toBe(true);
      expect(verified.totalImportedShapes).toBeGreaterThan(0);
      expect(verified.fileMetrics).toHaveLength(1);
      expect(verified.activeShapeCountAfterCleanup).toBe(beforeActive);
      expect(verified.wasmShapeCountAfterCleanup).toBe(beforeWasm);
    },
    30_000,
  );
});
