import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import { analyzeToleranceStack } from '../src/tolerance-stack.js';
import {
  analyze3DToleranceStack,
  buildHg2JewelArborSubassembly,
  buildMg2GearReducerAssembly,
  evaluateBearingHousingHoleLimits,
  project3DToleranceContributors,
  type ToleranceContributor3D,
} from '../src/jewels/horology-assembly-fits.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.2 3D Tolerance Projection (H-04), Bearing-Housing ISO 286 (H-05), MG-2 Reducer & HG-2 Subassembly', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('H-04 projects 3D vector tolerance contributors into analyzeToleranceStack() matching closed-form to <= 1e-9 and rejects zero-norm vectors', () => {
    // 3D inclined bracket/arbor stack projected onto unit Z gap direction [0, 0, 1]
    const angleRad = Math.PI / 6; // 30 deg off Z -> cos(30°) = sqrt(3)/2
    const cos30 = Math.cos(angleRad);
    const sin30 = Math.sin(angleRad);

    const contributors3D: readonly ToleranceContributor3D[] = Object.freeze([
      Object.freeze({
        id: 'housing-z',
        nominalMm: 20.0,
        upperTolMm: 0.020,
        lowerTolMm: -0.010,
        axisVector: [0, 0, 1] as const,
      }),
      Object.freeze({
        id: 'inclined-strut',
        nominalMm: 10.0,
        upperTolMm: 0.012,
        lowerTolMm: -0.012,
        axisVector: [sin30, 0, -cos30] as const,
      }),
      Object.freeze({
        id: 'orthogonal-pin',
        nominalMm: 5.0,
        upperTolMm: 0.050,
        lowerTolMm: -0.050,
        axisVector: [0, 1, 0] as const, // orthogonal to Z -> zero sensitivity
      }),
      Object.freeze({
        id: 'lever-scaled',
        nominalMm: 4.0,
        upperTolMm: 0.006,
        lowerTolMm: -0.006,
        axisVector: [0, 0, -2] as const, // normalized -> [0,0,-1], scaled by 2.0 -> sensitivity = -2.0
        scaleFactor: 2.0,
      }),
    ]);

    const projected = project3DToleranceContributors(contributors3D, [0, 0, 5]);
    expect(projected).toHaveLength(4);
    expect(projected[0]!.direction).toBe(1);
    expect(Math.abs(projected[0]!.sensitivityMagnitude! - 1.0)).toBeLessThanOrEqual(1e-12);
    expect(projected[1]!.direction).toBe(-1);
    expect(Math.abs(projected[1]!.sensitivityMagnitude! - cos30)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(projected[2]!.sensitivityMagnitude!)).toBeLessThanOrEqual(1e-12);
    expect(projected[3]!.direction).toBe(-1);
    expect(Math.abs(projected[3]!.sensitivityMagnitude! - 2.0)).toBeLessThanOrEqual(1e-12);

    const stack = analyze3DToleranceStack({
      contributors: contributors3D,
      gapUnitDirection: [0, 0, 1],
      lslMm: 3.2,
      uslMm: 3.5,
    });
    const direct = analyzeToleranceStack({
      contributors: projected,
      lslMm: 3.2,
      uslMm: 3.5,
    });

    // Closed-form verification <= 1e-9:
    // nominal = 20 - 10*cos(30°) - 2*4 = 12 - 10*cos(30°)
    // mean = nominal + 0.005 (from asymmetric housing-z [+0.020, -0.010])
    const expectedNominal = 20.0 - 10.0 * cos30 - 8.0;
    const expectedMean = expectedNominal + 0.005;
    const expectedWcHalf = 0.015 + cos30 * 0.012 + 2.0 * 0.006;
    const expectedSigma = Math.sqrt(
      (0.015 / 3) ** 2 + ((cos30 * 0.012) / 3) ** 2 + ((2.0 * 0.006) / 3) ** 2,
    );

    expect(Math.abs(stack.nominalMm - expectedNominal)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(stack.meanMm - expectedMean)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(stack.worstCase.symmetricHalfBandMm - expectedWcHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(stack.rss.sigmaMm - expectedSigma)).toBeLessThanOrEqual(1e-9);
    expect(stack.varianceContributionsPct['orthogonal-pin']).toBe(0);
    expect(Math.abs(stack.meanMm - direct.meanMm)).toBeLessThanOrEqual(1e-12);

    // Zero-norm gap direction or zero-norm contributor axis -> HorologyMathError
    expect(() => project3DToleranceContributors(contributors3D, [0, 0, 0])).toThrow(
      HorologyMathError,
    );
    expect(() =>
      project3DToleranceContributors(
        [{ id: 'bad', nominalMm: 1, upperTolMm: 0.01, lowerTolMm: -0.01, axisVector: [0, 0, 0] }],
        [0, 0, 1],
      ),
    ).toThrow(HorologyMathError);
  });

  it('H-05 evaluates ISO 286 bearing-housing hole zones H7, JS7, K7, and M7 across (0, 500] mm with 100% table accuracy', () => {
    // Representative diameters covering ISO 286-1/-2 steps (incl. <=3 mm Delta=0 rule and Ø22 mm 608 bearing)
    const table: readonly {
      readonly d: number;
      readonly H7: readonly [es: number, ei: number];
      readonly JS7: readonly [es: number, ei: number];
      readonly K7: readonly [es: number, ei: number];
      readonly M7: readonly [es: number, ei: number];
    }[] = [
      { d: 2, H7: [10, 0], JS7: [5, -5], K7: [0, -10], M7: [-2, -12] },
      { d: 5, H7: [12, 0], JS7: [6, -6], K7: [3, -9], M7: [0, -12] },
      { d: 10, H7: [15, 0], JS7: [7, -7], K7: [5, -10], M7: [0, -15] },
      { d: 16, H7: [18, 0], JS7: [9, -9], K7: [6, -12], M7: [0, -18] },
      { d: 22, H7: [21, 0], JS7: [10, -10], K7: [6, -15], M7: [0, -21] },
      { d: 40, H7: [25, 0], JS7: [12, -12], K7: [7, -18], M7: [0, -25] },
      { d: 60, H7: [30, 0], JS7: [15, -15], K7: [9, -21], M7: [0, -30] },
      { d: 100, H7: [35, 0], JS7: [17, -17], K7: [10, -25], M7: [0, -35] },
      { d: 150, H7: [40, 0], JS7: [20, -20], K7: [12, -28], M7: [0, -40] },
      { d: 200, H7: [46, 0], JS7: [23, -23], K7: [13, -33], M7: [0, -46] },
      { d: 280, H7: [52, 0], JS7: [26, -26], K7: [16, -36], M7: [0, -52] },
      { d: 350, H7: [57, 0], JS7: [28, -28], K7: [17, -40], M7: [0, -57] },
      { d: 500, H7: [63, 0], JS7: [31, -31], K7: [18, -45], M7: [0, -63] },
    ];

    for (const row of table) {
      for (const zone of ['H7', 'JS7', 'K7', 'M7'] as const) {
        const res = evaluateBearingHousingHoleLimits(row.d, zone);
        expect([res.upperDeviationUm, res.lowerDeviationUm]).toEqual(row[zone]);
        expect(res.maxDiameterMm).toBeCloseTo(row.d + row[zone][0] * 1e-3, 12);
        expect(res.minDiameterMm).toBeCloseTo(row.d + row[zone][1] * 1e-3, 12);
      }
    }

    // Out-of-range diameters throw structured HorologyMathError
    expect(() => evaluateBearingHousingHoleLimits(0, 'H7')).toThrow(HorologyMathError);
    expect(() => evaluateBearingHousingHoleLimits(-10, 'K7')).toThrow(HorologyMathError);
    expect(() => evaluateBearingHousingHoleLimits(501, 'M7')).toThrow(HorologyMathError);
  });

  it(
    'MG-2 closes end-to-end two-stage industrial spur gear reducer (M5.2 A-02 <= 1e-6, H7/g6 & H7/p6, 0 clashes, BOM, AP242 STEP, 0 G-code DRO sheet, P-13 = 0)',
    () => {
      const mg2 = buildMg2GearReducerAssembly(kernel, {
        inputAngleRad: 0.12,
        perturbInitialPoses: true,
      });
      try {
        // Gear stages & overall reduction ratio: (42/18) * (48/20) = 5.6
        expect(mg2.stage1Analysis.operatingCenterDistanceMm).toBeCloseTo(45.0, 9);
        expect(mg2.stage2Analysis.operatingCenterDistanceMm).toBeCloseTo(51.0, 9);
        expect(mg2.overallGearRatio).toBeCloseTo(5.6, 12);

        // H-05 ISO 286 fits (H7/g6 sliding, H7/p6 gear-hub press, 608 bearing housing H7/JS7)
        expect(mg2.fits.shaftBearingJournalH7g6.designation).toBe('H7/g6');
        expect(mg2.fits.shaftBearingJournalH7g6.classification).toBe('clearance');
        expect(mg2.fits.slidingShaftBoreH7g6.designation).toBe('H7/g6');
        expect(mg2.fits.slidingShaftBoreH7g6.classification).toBe('clearance');
        expect(mg2.fits.slidingShaftBoreH7g6.minClearanceUm).toBe(6);
        expect(mg2.fits.slidingShaftBoreH7g6.maxClearanceUm).toBe(35);
        expect(mg2.fits.gearHubPressH7p6.designation).toBe('H7/p6');
        expect(mg2.fits.gearHubPressH7p6.classification).toBe('interference');
        expect(mg2.fits.bearingHousingH7.upperDeviationUm).toBe(21);
        expect(mg2.fits.bearingHousingJS7.upperDeviationUm).toBe(10);

        // H-04 axial shaft endplay tolerance stack
        expect(mg2.axialEndplayStack.nominalMm).toBeCloseTo(0.15, 9);
        expect(mg2.axialEndplayStack.capability?.withinSpecRss).toBe(true);
        expect(mg2.axialEndplayStack.capability?.withinSpecWorstCase).toBe(true);

        // M5.2 SE(3) mate solver convergence (A-02 <= 1e-6)
        expect(mg2.mateSolveResult.converged).toBe(true);
        expect(mg2.mateSolveResult.status).toBe('converged');
        expect(mg2.mateSolveResult.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
        expect(mg2.mateSolveResult.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);
        expect(mg2.mateSolveResult.conflictingMateIds).toHaveLength(0);

        // Exact 3-stage B-Rep interference check: 0 clashes
        expect(mg2.interferenceReport.interferenceCount).toBe(0);
        expect(mg2.interferenceReport.totalInstanceCount).toBe(23);

        // Deterministic BOM & physical mass properties
        expect(mg2.bom.totalUniqueParts).toBe(9);
        expect(mg2.bom.totalInstanceCount).toBe(23);
        const qtyByPart = new Map(mg2.bom.rows.map((r) => [r.partDefinitionId, r.quantity]));
        expect(qtyByPart.get('part-housing-plate')).toBe(2);
        expect(qtyByPart.get('part-bearing-608')).toBe(6);
        expect(qtyByPart.get('part-stepped-shaft')).toBe(3);
        expect(qtyByPart.get('part-fastener-m5')).toBe(4);
        expect(qtyByPart.get('part-housing-spacer')).toBe(4);
        expect(mg2.massProperties.massGrams).toBeGreaterThan(100);
        expect(mg2.massProperties.volumeMm3).toBeGreaterThan(10000);

        // AP242 XCAF STEP export
        expect(mg2.stepExport.schema).toBe('AP242');
        expect(mg2.stepExport.audit.valid).toBe(true);
        expect(mg2.stepExport.leafCount).toBe(23);
        expect(mg2.stepExport.stepText).toContain('ISO-10303-21;');

        // Bridgeport Series I DRO setup sheet with H7 reamer/boring-head note & 0 G-code tokens
        expect(mg2.setupSheet.machineMode).toBe('manual-knee-mill-dro');
        expect(mg2.setupSheet.manualDroSection).not.toBeNull();
        expect(mg2.setupSheet.manualDroSection!.holes).toHaveLength(7);
        expect(mg2.setupSheetMarkdown).toContain('H7 chucking reamer');
        expect(mg2.setupSheetMarkdown).toContain('boring head');
        expect(mg2.forbiddenCncTokens).toHaveLength(0);
        expect(() => JSON.parse(mg2.setupSheetJson)).not.toThrow();
      } finally {
        mg2.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    45_000,
  );

  it(
    'HG-2 builds micro-scale m=0.05 mm wheel/pinion, arbors, plates, friction jewels, asymmetric steady pins & S0.8 screws with 0 clashes, AP242 STEP & H-07 setup sheet (P-13 = 0)',
    () => {
      const hg2 = buildHg2JewelArborSubassembly(kernel);
      try {
        // All 11 unique micro-scale solids valid and <= 1e-4 mm tolerance
        expect(hg2.allSolidsValid).toBe(true);
        expect(hg2.maxBRepToleranceMm).toBeLessThanOrEqual(1e-4);
        expect(hg2.gearPairAnalysis.gear1.moduleMm).toBe(0.05);
        expect(hg2.gearPairAnalysis.gear1.teeth).toBe(60);
        expect(hg2.gearPairAnalysis.gear2.teeth).toBe(10);
        expect(hg2.gearPairAnalysis.radialClearanceMm).toBeGreaterThan(0);

        // Friction-jewel press-fit, sideshake, and axial endshake within spec & reference-default tagged
        expect(hg2.wheelJewelFit.sourceTag).toBe('reference-default');
        expect(hg2.wheelJewelFit.pressFit.interferenceMm).toBeCloseTo(0.010, 12);
        expect(hg2.wheelJewelFit.allWithinSpecWorstCase).toBe(true);
        expect(hg2.wheelJewelFit.allWithinSpecRss).toBe(true);
        expect(hg2.pinionJewelFit.sourceTag).toBe('reference-default');
        expect(hg2.pinionJewelFit.allWithinSpecWorstCase).toBe(true);
        expect(hg2.pinionJewelFit.allWithinSpecRss).toBe(true);

        // Asymmetric foolproof steady pins pass
        expect(hg2.steadyPinValidation.valid).toBe(true);
        expect(hg2.steadyPinValidation.is180DegSymmetric).toBe(false);
        expect(hg2.plateScrewHoles).toHaveLength(2);
        expect(hg2.plateScrewHoles[0]!.fastenerLabel).toBe('S0.8');

        // Exact 3-stage B-Rep interference check: 0 clashes
        expect(hg2.interferenceReport.interferenceCount).toBe(0);
        expect(hg2.interferenceReport.totalInstanceCount).toBe(14);

        // BOM & mass properties
        expect(hg2.bom.totalUniqueParts).toBe(11);
        expect(hg2.bom.totalInstanceCount).toBe(14);
        expect(hg2.massProperties.massGrams).toBeGreaterThan(0);

        // AP242 XCAF STEP & H-07 turning-handoff setup sheet (0 G-code tokens)
        expect(hg2.stepExport.schema).toBe('AP242');
        expect(hg2.stepExport.audit.valid).toBe(true);
        expect(hg2.stepExport.leafCount).toBe(14);
        expect(hg2.setupSheet.machineMode).toBe('turning-handoff');
        expect(hg2.setupSheetMarkdown).toContain('H-07 DECLARED-GAP');
        expect(hg2.setupSheetMarkdown).toContain('reference-default');
        expect(hg2.forbiddenCncTokens).toHaveLength(0);
        expect(() => JSON.parse(hg2.setupSheetJson)).not.toThrow();
      } finally {
        hg2.releaseAll();
      }
      assertZeroLeaks(kernel);
    },
    45_000,
  );
});
