import { describe, expect, it } from 'vitest';
import type {
  GdtFeatureOfSizeSpec,
  StepAp242PmiPayload,
  StepPmiFrameSpec,
} from '@sjcad/interchange';
import { HorologyMathError } from '../src/iso-286.js';
import {
  buildDefaultMbdStackBindingsFromScene,
  convertPmiFrameToH04Contributor,
  evaluatePmiLinkedToleranceStack,
  type Pmi3DAnnotationSceneLike,
} from '../src/pmi-tolerance-link.js';

const DATUMS_ABC = new Set<string>(['A', 'B', 'C']);

describe('EQ-HORO-009 Pure-TS 3D PMI -> H-04 Tolerance Stack-Up Link (Trap C1 – Trap C4)', () => {
  it('Trap C1: exact factor-of-2 Ø radial ±t/2 and MMC/LMC bonus for internal holes & external shafts across horology, machining, and leather (<= 1e-9 mm)', () => {
    // 1. Machining: POSITION Ø 0.020 [M] [A][B][C] on Ø10.000 +0.020/-0.000 hole at D_actual = 10.012 mm
    const machFrame: StepPmiFrameSpec = {
      id: 'FCF_MACH_HOLE',
      characteristic: 'position',
      toleranceMm: 0.02,
      diameterZone: true,
      modifier: 'MMC',
      datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
    };
    const machConv = convertPmiFrameToH04Contributor(
      machFrame,
      {
        frameId: 'FCF_MACH_HOLE',
        label: 'Bore Position',
        nominalMm: 25.0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'internal-hole',
          nominalMm: 10.0,
          upperDevMm: 0.02,
          lowerDevMm: 0.0,
          actualMm: 10.012,
        },
        bonusMode: 'at-actual',
      },
      DATUMS_ABC,
    );
    expect(machConv.provenance.conversionKind).toBe('diametral-radial-half');
    expect(machConv.provenance.statedToleranceMm).toBe(0.02);
    expect(Math.abs(machConv.provenance.baseHalfBandMm - 0.01)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(machConv.provenance.bonusMm - 0.006)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(machConv.provenance.bilateralHalfBandMm - 0.016)).toBeLessThanOrEqual(1e-9);
    // Hole MMC = 10.000, VC = 10.000 - 0.020 = 9.980
    expect(Math.abs((machConv.provenance.virtualConditionMm ?? 0) - 9.98)).toBeLessThanOrEqual(1e-9);
    expect(machConv.contributor.upperTolMm).toBeCloseTo(0.016, 12);
    expect(machConv.contributor.lowerTolMm).toBeCloseTo(-0.016, 12);
    expect(machConv.contributor.label).toBe('Bore Position');
    expect(machConv.contributor.direction).toBe(1);

    // 2. Horology (0.1 µm): POSITION Ø 0.0020 [M] on Ø1.0000 +0.0040/-0.0000 jewel hole at D_actual = 1.0024 mm
    const horoConv = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_HORO_JEWEL',
        characteristic: 'position',
        toleranceMm: 0.002,
        diameterZone: true,
        modifier: 'MMC',
        datums: [{ label: 'A' }, { label: 'B' }],
      },
      {
        frameId: 'FCF_HORO_JEWEL',
        nominalMm: 4.5,
        sensitivitySign: -1,
        featureOfSize: {
          kind: 'internal-hole',
          nominalMm: 1.0,
          upperDevMm: 0.004,
          lowerDevMm: 0.0,
          actualMm: 1.0024,
        },
        // Omit bonusMode -> defaults to 'at-actual' because actualMm is supplied!
      },
      DATUMS_ABC,
    );
    expect(Math.abs(horoConv.provenance.baseHalfBandMm - 0.001)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(horoConv.provenance.bonusMm - 0.0012)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(horoConv.provenance.bilateralHalfBandMm - 0.0022)).toBeLessThanOrEqual(1e-9);
    expect(horoConv.provenance.effectiveSensitivity).toBe(-1);

    // 3. Leather (0.05 mm): POSITION Ø 0.20 [M] on Ø4.80 +0.10/-0.00 rivet hole at D_actual = 4.86 mm
    const leatherConv = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_LEATHER_RIVET',
        characteristic: 'position',
        toleranceMm: 0.2,
        diameterZone: true,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
      },
      {
        frameId: 'FCF_LEATHER_RIVET',
        nominalMm: 18.0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'internal-hole',
          nominalMm: 4.8,
          upperDevMm: 0.1,
          lowerDevMm: 0.0,
          actualMm: 4.86,
        },
      },
      DATUMS_ABC,
    );
    expect(Math.abs(leatherConv.provenance.baseHalfBandMm - 0.1)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(leatherConv.provenance.bonusMm - 0.03)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(leatherConv.provenance.bilateralHalfBandMm - 0.13)).toBeLessThanOrEqual(1e-9);

    // 4. External shaft at MMC & LMC (at-actual AND worst-case-max)
    // Shaft Ø10.000 +0.000/-0.020 => MMC = 10.000, LMC = 9.980; actual = 9.992 -> MMC bonus = |9.992 - 10.000|/2 = 0.004
    const shaftMmc = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_SHAFT_MMC',
        characteristic: 'perpendicularity',
        toleranceMm: 0.014,
        diameterZone: true,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
      },
      {
        frameId: 'FCF_SHAFT_MMC',
        nominalMm: 0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'external-shaft',
          nominalMm: 10.0,
          upperDevMm: 0.0,
          lowerDevMm: -0.02,
          actualMm: 9.992,
        },
        bonusMode: 'at-actual',
      },
      DATUMS_ABC,
    );
    expect(Math.abs(shaftMmc.provenance.baseHalfBandMm - 0.007)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(shaftMmc.provenance.bonusMm - 0.004)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(shaftMmc.provenance.bilateralHalfBandMm - 0.011)).toBeLessThanOrEqual(1e-9);
    // Shaft MMC VC = 10.000 + 0.014 = 10.014
    expect(Math.abs((shaftMmc.provenance.virtualConditionMm ?? 0) - 10.014)).toBeLessThanOrEqual(1e-9);

    // Shaft LMC at actual = 9.992 -> LMC bonus = |9.992 - 9.980|/2 = 0.006
    const shaftLmc = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_SHAFT_LMC',
        characteristic: 'position',
        toleranceMm: 0.014,
        diameterZone: true,
        modifier: 'LMC',
        datums: [{ label: 'A' }],
      },
      {
        frameId: 'FCF_SHAFT_LMC',
        nominalMm: 0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'external-shaft',
          nominalMm: 10.0,
          upperDevMm: 0.0,
          lowerDevMm: -0.02,
          actualMm: 9.992,
        },
        bonusMode: 'at-actual',
      },
      DATUMS_ABC,
    );
    expect(Math.abs(shaftLmc.provenance.bonusMm - 0.006)).toBeLessThanOrEqual(1e-9);

    // worst-case-max bonusMode: (D_max - D_min) / 2 = 0.020 / 2 = 0.010 even without actualMm
    const worstCaseMax = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_WC_MAX',
        characteristic: 'parallelism',
        toleranceMm: 0.012,
        diameterZone: false,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
      },
      {
        frameId: 'FCF_WC_MAX',
        nominalMm: 0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'internal-hole',
          nominalMm: 10.0,
          upperDevMm: 0.02,
          lowerDevMm: 0.0,
        },
        bonusMode: 'worst-case-max',
      },
      DATUMS_ABC,
    );
    expect(worstCaseMax.provenance.conversionKind).toBe('planar-bilateral-half');
    expect(Math.abs(worstCaseMax.provenance.baseHalfBandMm - 0.006)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(worstCaseMax.provenance.bonusMm - 0.01)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(worstCaseMax.provenance.bilateralHalfBandMm - 0.016)).toBeLessThanOrEqual(1e-9);

    // Default bonusMode when actualMm is omitted => 'none' => bonusMm === 0
    const noActualDefault = convertPmiFrameToH04Contributor(
      machFrame,
      {
        frameId: 'FCF_MACH_HOLE',
        nominalMm: 0,
        sensitivitySign: 1,
        featureOfSize: {
          kind: 'internal-hole',
          nominalMm: 10.0,
          upperDevMm: 0.02,
          lowerDevMm: 0.0,
        },
      },
      DATUMS_ABC,
    );
    expect(noActualDefault.provenance.bonusMm).toBe(0);
    expect(noActualDefault.provenance.bilateralHalfBandMm).toBeCloseTo(0.01, 12);
  });

  it('Trap C1 negative control: enforces bonusMm === 0 strictly on RFS, flatness, circular-runout, total-runout, concentricity (ASME Y14.5-2009 §7.6.4), and bonusMode=none', () => {
    const fos: GdtFeatureOfSizeSpec = {
      kind: 'internal-hole',
      nominalMm: 10.0,
      upperDevMm: 0.02,
      lowerDevMm: 0.0,
      actualMm: 10.018,
    };

    // 1. RFS position with actualMm supplied -> bonusMm === 0
    const rfs = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_RFS',
        characteristic: 'position',
        toleranceMm: 0.02,
        diameterZone: true,
        modifier: 'RFS',
        datums: [{ label: 'A' }],
      },
      { frameId: 'FCF_RFS', nominalMm: 0, sensitivitySign: 1, featureOfSize: fos, bonusMode: 'at-actual' },
      DATUMS_ABC,
    );
    expect(rfs.provenance.bonusMm).toBe(0);
    expect(rfs.provenance.bilateralHalfBandMm).toBeCloseTo(0.01, 12);

    // 2. Flatness (planar bilateral ±t/2, bonusMm === 0)
    const flat = convertPmiFrameToH04Contributor(
      { id: 'FCF_FLAT', characteristic: 'flatness', toleranceMm: 0.01, modifier: 'RFS' },
      { frameId: 'FCF_FLAT', nominalMm: 0, sensitivitySign: 1, featureOfSize: fos, bonusMode: 'worst-case-max' },
      DATUMS_ABC,
    );
    expect(flat.provenance.conversionKind).toBe('planar-bilateral-half');
    expect(flat.provenance.baseHalfBandMm).toBeCloseTo(0.005, 12);
    expect(flat.provenance.bonusMm).toBe(0);

    // 3. Circular runout & total runout -> bonusMm === 0
    for (const ch of ['circular-runout', 'total-runout'] as const) {
      const runout = convertPmiFrameToH04Contributor(
        { id: `FCF_${ch}`, characteristic: ch, toleranceMm: 0.016, datums: [{ label: 'A' }] },
        { frameId: `FCF_${ch}`, nominalMm: 0, sensitivitySign: 1, featureOfSize: fos, bonusMode: 'at-actual' },
        DATUMS_ABC,
      );
      expect(runout.provenance.bonusMm).toBe(0);
      expect(runout.provenance.bilateralHalfBandMm).toBeCloseTo(0.008, 12);
    }

    // 4. Concentricity EVEN WITH modifier='MMC' & featureOfSize (ASME Y14.5-2009 §7.6.4 explicit guard!)
    const concMmc = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_CONC_MMC',
        characteristic: 'concentricity',
        toleranceMm: 0.008,
        diameterZone: true,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
      },
      { frameId: 'FCF_CONC_MMC', nominalMm: 0, sensitivitySign: 1, featureOfSize: fos, bonusMode: 'at-actual' },
      DATUMS_ABC,
    );
    expect(concMmc.provenance.diameterZone).toBe(true);
    expect(concMmc.provenance.baseHalfBandMm).toBeCloseTo(0.004, 12);
    expect(concMmc.provenance.bonusMm).toBe(0);
    expect(concMmc.provenance.bilateralHalfBandMm).toBeCloseTo(0.004, 12);

    // 5. Explicit bonusMode: 'none' zeroes bonus on MMC position
    const modeNone = convertPmiFrameToH04Contributor(
      {
        id: 'FCF_POS_NONE',
        characteristic: 'position',
        toleranceMm: 0.02,
        diameterZone: true,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
      },
      { frameId: 'FCF_POS_NONE', nominalMm: 0, sensitivitySign: 1, featureOfSize: fos, bonusMode: 'none' },
      DATUMS_ABC,
    );
    expect(modeNone.provenance.bonusMm).toBe(0);
  });

  it('Trap C4: exact closed-form H-04 Worst-Case, RSS, Modified RSS (k=1.5), Cp/Cpu/Cpl/Cpk, sum(variancePct)=100 AND live PASS -> FAIL flip negative control', () => {
    const buildPayload = (posTolMm: number): StepAp242PmiPayload => ({
      partName: 'MG3_FixturePlate',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      frames: [
        { id: 'FCF_FLAT_A', characteristic: 'flatness', toleranceMm: 0.01, modifier: 'RFS' },
        {
          id: 'FCF_POS_BORE',
          characteristic: 'position',
          toleranceMm: posTolMm,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
        },
      ],
    });

    const evalWithPosTol = (posTolMm: number) =>
      evaluatePmiLinkedToleranceStack({
        pmi: buildPayload(posTolMm),
        bindings: [
          {
            frameId: 'FCF_FLAT_A',
            nominalMm: 10.0,
            sensitivitySign: 1,
            distribution: 'normal',
            processSigma: 3.0,
          },
          {
            frameId: 'FCF_POS_BORE',
            nominalMm: 9.8,
            sensitivitySign: -1,
            featureOfSize: {
              kind: 'internal-hole',
              nominalMm: 12.0,
              upperDevMm: 0.018,
              lowerDevMm: 0.0,
              actualMm: 12.01,
            },
            bonusMode: 'at-actual',
            distribution: 'normal',
            processSigma: 3.0,
          },
        ],
        extraContributors: [
          {
            id: 'SHIM_LINEAR',
            nominalMm: 0.05,
            upperTolMm: 0.005,
            lowerTolMm: -0.005,
            direction: 1,
          },
        ],
        kFactor: 1.5,
        assemblySigmaLevel: 3.0,
        lslMm: 0.2,
        uslMm: 0.3,
      });

    // 1. Tight tolerance (0.025 mm) -> PASS with closed-form <= 1e-9 match
    const passRes = evalWithPosTol(0.025);
    expect(passRes.partName).toBe('MG3_FixturePlate');
    expect(passRes.precisionProfile).toBe('machining');
    expect(passRes.contributors).toHaveLength(3);
    expect(passRes.provenance).toHaveLength(2);

    // Closed-form:
    // nominal = 10.0 - 9.8 + 0.05 = 0.250 mm
    // half-bands: flat = 0.005, pos = 0.025/2 + |12.010-12.000|/2 = 0.0125 + 0.005 = 0.0175, shim = 0.005
    // WC halfBand = 0.005 + 0.0175 + 0.005 = 0.0275 => [0.2225, 0.2775] inside [0.200, 0.300]
    const b1 = 0.005;
    const b2 = 0.0175;
    const b3 = 0.005;
    const wcHalf = b1 + b2 + b3;
    const sigmaG = Math.hypot(b1 / 3, b2 / 3, b3 / 3);
    const rssHalf = 3 * sigmaG;
    const modRssHalf = 1.5 * rssHalf;
    const expectedCp = (0.3 - 0.2) / (6 * sigmaG);
    const expectedCpu = (0.3 - 0.25) / (3 * sigmaG);
    const expectedCpl = (0.25 - 0.2) / (3 * sigmaG);
    const expectedCpk = Math.min(expectedCpu, expectedCpl);

    expect(Math.abs(passRes.analysis.nominalMm - 0.25)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.meanMm - 0.25)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.worstCase.symmetricHalfBandMm - wcHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.worstCase.minMm - (0.25 - wcHalf))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.worstCase.maxMm - (0.25 + wcHalf))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.rss.sigmaMm - sigmaG)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.rss.halfBandMm - rssHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(passRes.analysis.modifiedRss.halfBandMm - modRssHalf)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs((passRes.analysis.capability?.cp ?? 0) - expectedCp)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs((passRes.analysis.capability?.cpu ?? 0) - expectedCpu)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs((passRes.analysis.capability?.cpl ?? 0) - expectedCpl)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs((passRes.analysis.capability?.cpk ?? 0) - expectedCpk)).toBeLessThanOrEqual(1e-9);

    const varSum = Object.values(passRes.analysis.varianceContributionsPct).reduce((a, b) => a + b, 0);
    expect(Math.abs(varSum - 100)).toBeLessThanOrEqual(1e-9);
    expect(passRes.provenance[0]!.varianceContributionPct).toBeCloseTo(
      passRes.analysis.varianceContributionsPct['FCF_FLAT_A']!,
      12,
    );
    expect(passRes.provenance[1]!.varianceContributionPct).toBeCloseTo(
      passRes.analysis.varianceContributionsPct['FCF_POS_BORE']!,
      12,
    );

    expect(passRes.analysis.capability?.withinSpecWorstCase).toBe(true);
    expect(passRes.analysis.capability?.withinSpecRss).toBe(true);
    expect(passRes.passedSpec).toBe(true);

    // 2. Adversarial negative control: widen FCF_POS_BORE 0.025 -> 0.250 mm => immediate PASS -> FAIL flip!
    const failRes = evalWithPosTol(0.25);
    expect(failRes.analysis.capability?.withinSpecWorstCase).toBe(false);
    expect(failRes.analysis.capability?.withinSpecRss).toBe(false);
    expect(failRes.passedSpec).toBe(false);
    expect((failRes.analysis.capability?.cpk ?? 99)).toBeLessThan(1.0);

    // 3. No LSL/USL supplied -> capability undefined, passedSpec === true
    const noSpecRes = evaluatePmiLinkedToleranceStack({
      pmi: buildPayload(0.025),
      bindings: [{ frameId: 'FCF_FLAT_A', nominalMm: 10.0, sensitivitySign: 1 }],
    });
    expect(noSpecRes.analysis.capability).toBeUndefined();
    expect(noSpecRes.passedSpec).toBe(true);
  });

  it('supports 3D gapAxis3D normal projection weighting and buildDefaultMbdStackBindingsFromScene on Pmi3DAnnotationSceneLike', () => {
    const stepPayload: StepAp242PmiPayload = {
      partName: 'MG3_Plate',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      frames: [
        { id: 'FCF_FLAT_A', characteristic: 'flatness', toleranceMm: 0.01, modifier: 'RFS' },
        {
          id: 'FCF_PERP_C',
          characteristic: 'perpendicularity',
          toleranceMm: 0.02,
          modifier: 'RFS',
          datums: [{ label: 'A' }],
        },
        {
          id: 'FCF_POS_BORE',
          characteristic: 'position',
          toleranceMm: 0.03,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
        },
      ],
    };

    const sceneLike: Pmi3DAnnotationSceneLike = {
      partName: 'MG3_Plate',
      precisionProfile: 'machining',
      boundingBoxMm: { min: [0, 0, 0], max: [80, 50, 12] },
      callouts: [
        {
          id: 'FCF_FLAT_A',
          characteristic: 'flatness',
          toleranceMm: 0.01,
          diameterZone: false,
          modifier: 'RFS',
          outwardNormal: [0, 0, -1],
        },
        {
          id: 'FCF_PERP_C',
          characteristic: 'perpendicularity',
          toleranceMm: 0.02,
          diameterZone: false,
          modifier: 'RFS',
          outwardNormal: [-1, 0, 0],
        },
        {
          id: 'FCF_POS_BORE',
          characteristic: 'position',
          toleranceMm: 0.03,
          diameterZone: true,
          modifier: 'MMC',
          outwardNormal: [0, 1, 0],
          featureOfSize: {
            kind: 'internal-hole',
            nominalMm: 12.0,
            upperDevMm: 0.02,
            lowerDevMm: 0.0,
            actualMm: 12.008,
          },
        },
      ],
      stepPmiPayload: stepPayload,
    };

    // Direct 3D gapAxis3D projection along angled axis (3, 0, 4) -> unit [0.6, 0, 0.8]
    const projected = evaluatePmiLinkedToleranceStack({
      pmi: sceneLike,
      gapAxis3D: [3, 0, 4],
      bindings: [
        { frameId: 'FCF_FLAT_A', nominalMm: 12, sensitivitySign: 1 }, // |dot([0,0,-1], [0.6,0,0.8])| = 0.8
        { frameId: 'FCF_PERP_C', nominalMm: 0, sensitivitySign: 1 }, // |dot([-1,0,0], [0.6,0,0.8])| = 0.6
        { frameId: 'FCF_POS_BORE', nominalMm: 0, sensitivitySign: 1, sensitivityMagnitude: 1.0 }, // explicit override + scene featureOfSize inheritance!
      ],
    });
    expect(projected.provenance[0]!.effectiveSensitivity).toBeCloseTo(0.8, 12);
    expect(projected.provenance[1]!.effectiveSensitivity).toBeCloseTo(0.6, 12);
    expect(projected.provenance[2]!.effectiveSensitivity).toBeCloseTo(1.0, 12);
    // Inherited featureOfSize actualMm=12.008 -> bonus = 0.004
    expect(projected.provenance[2]!.bonusMm).toBeCloseTo(0.004, 12);

    // One-click builder along X, Y, Z axes with live fosActualMm override & LSL/USL
    const inputX = buildDefaultMbdStackBindingsFromScene(sceneLike, {
      gapAxis: 'X',
      fosActualMm: 12.016,
      lslMm: 79.9,
      uslMm: 80.1,
    });
    const resX = evaluatePmiLinkedToleranceStack(inputX);
    expect(resX.analysis.nominalMm).toBeCloseTo(80.0, 12);
    // FCF_FLAT_A normal [0,0,-1] projected on X = 0; FCF_PERP_C normal [-1,0,0] = 1; FCF_POS_BORE diameterZone => explicit 1.0 + bonus |12.016-12.000|/2 = 0.008
    expect(resX.provenance[0]!.effectiveSensitivity).toBeCloseTo(0, 12);
    expect(resX.provenance[1]!.effectiveSensitivity).toBeCloseTo(1, 12);
    expect(resX.provenance[2]!.effectiveSensitivity).toBeCloseTo(1, 12);
    expect(resX.provenance[2]!.bonusMm).toBeCloseTo(0.008, 12);
    expect(resX.passedSpec).toBe(true);

    // Y axis & Z axis span
    const resY = evaluatePmiLinkedToleranceStack(
      buildDefaultMbdStackBindingsFromScene(sceneLike, { gapAxis: 'Y' }),
    );
    expect(resY.analysis.nominalMm).toBeCloseTo(50.0, 12);
    // Without fosActualMm override, retains scene callout's actualMm = 12.008 -> bonus 0.004
    expect(resY.provenance[2]!.bonusMm).toBeCloseTo(0.004, 12);

    const resZ = evaluatePmiLinkedToleranceStack(
      buildDefaultMbdStackBindingsFromScene(sceneLike, { gapAxis: 'Z' }),
    );
    expect(resZ.analysis.nominalMm).toBeCloseTo(12.0, 12);

    // Fallback when NO callout aligns with gapAxis (planar-only scene with Z normal evaluated along X)
    const planarOnlyScene: Pmi3DAnnotationSceneLike = {
      partName: 'FlatPlate',
      precisionProfile: 'machining',
      boundingBoxMm: { min: [0, 0, 0], max: [40, 20, 5] },
      callouts: [
        {
          id: 'FCF_FLAT_A',
          characteristic: 'flatness',
          toleranceMm: 0.01,
          diameterZone: false,
          modifier: 'RFS',
          outwardNormal: [0, 0, -1],
        },
      ],
      stepPmiPayload: {
        partName: 'FlatPlate',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [{ id: 'FCF_FLAT_A', characteristic: 'flatness', toleranceMm: 0.01 }],
      },
    };
    const fallbackRes = evaluatePmiLinkedToleranceStack(
      buildDefaultMbdStackBindingsFromScene(planarOnlyScene, { gapAxis: 'X' }),
    );
    expect(fallbackRes.provenance[0]!.effectiveSensitivity).toBeCloseTo(1.0, 12);
    expect(fallbackRes.analysis.worstCase.symmetricHalfBandMm).toBeCloseTo(0.005, 12);
    expect(fallbackRes.contributors[0]!.label).toBe('FCF_FLAT_A (flatness)');

    // Angled planar face (non-unit projection 0.6 along X) + featureOfSize without actualMm -> bonusMode='none'
    const angledScene: Pmi3DAnnotationSceneLike = {
      partName: 'AngledBlock',
      precisionProfile: 'machining',
      boundingBoxMm: { min: [0, 0, 0], max: [30, 20, 10] },
      callouts: [
        {
          id: 'FCF_WEAK',
          characteristic: 'flatness',
          toleranceMm: 0.01,
          diameterZone: false,
          modifier: 'RFS',
          outwardNormal: [0.2, 0.9797958971132712, 0],
        },
        {
          id: 'FCF_ANGLED',
          characteristic: 'perpendicularity',
          toleranceMm: 0.02,
          diameterZone: false,
          modifier: 'MMC',
          outwardNormal: [0.6, 0.8, 0],
          featureOfSize: {
            kind: 'internal-hole',
            nominalMm: 10,
            upperDevMm: 0.02,
            lowerDevMm: 0,
          },
        },
      ],
      stepPmiPayload: {
        partName: 'AngledBlock',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          { id: 'FCF_WEAK', characteristic: 'flatness', toleranceMm: 0.01 },
          {
            id: 'FCF_ANGLED',
            characteristic: 'perpendicularity',
            toleranceMm: 0.02,
            modifier: 'MMC',
            datums: [{ label: 'A' }],
          },
        ],
      },
    };
    const angledInput = buildDefaultMbdStackBindingsFromScene(angledScene, { gapAxis: 'X' });
    expect(angledInput.bindings[1]!.nominalMm).toBeCloseTo(30 / 0.6, 12);
    expect(angledInput.bindings[1]!.bonusMode).toBe('none');
    const angledRes = evaluatePmiLinkedToleranceStack(angledInput);
    expect(angledRes.analysis.nominalMm).toBeCloseTo(30.0, 12);
    expect(angledRes.provenance[1]!.bonusMm).toBe(0);

    // Zero sensitivityMagnitude boundary (>= 0 allowed) & uniform distribution & whitespace-trimmed id
    const zeroSensRes = evaluatePmiLinkedToleranceStack({
      pmi: planarOnlyScene.stepPmiPayload,
      bindings: [
        {
          frameId: '  FCF_FLAT_A  ',
          nominalMm: 10,
          sensitivitySign: 1,
          sensitivityMagnitude: 0,
          distribution: 'uniform',
        },
      ],
    });
    expect(zeroSensRes.provenance[0]!.effectiveSensitivity).toBe(0);
    expect(zeroSensRes.analysis.worstCase.symmetricHalfBandMm).toBe(0);
  });

  it('rejects every invalid-input error path with structured RangeError / HorologyMathError', () => {
    const validFrame: StepPmiFrameSpec = {
      id: 'FCF_POS',
      characteristic: 'position',
      toleranceMm: 0.02,
      diameterZone: true,
      modifier: 'MMC',
      datums: [{ label: 'A' }],
    };
    const validPayload: StepAp242PmiPayload = {
      partName: 'Part',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }],
      frames: [validFrame],
    };

    // Frame ID mismatch / empty
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'OTHER', nominalMm: 0, sensitivitySign: 1 },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // Non-finite nominalMm
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: Number.NaN, sensitivitySign: 1 },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // Invalid sensitivitySign
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 0 as unknown as 1 },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // Negative / non-finite sensitivityMagnitude
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1, sensitivityMagnitude: -0.5 },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1, sensitivityMagnitude: Number.NaN },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // Invalid bonusMode
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1, bonusMode: 'bogus' as 'none' },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // MMC bonusMode='at-actual' without featureOfSize or without actualMm
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1, bonusMode: 'at-actual' },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        {
          frameId: 'FCF_POS',
          nominalMm: 0,
          sensitivitySign: 1,
          bonusMode: 'at-actual',
          featureOfSize: { kind: 'internal-hole', nominalMm: 10, upperDevMm: 0.02, lowerDevMm: 0 },
        },
        DATUMS_ABC,
      ),
    ).toThrow(HorologyMathError);

    // Non-positive tolerance, undefined datum ref, out-of-envelope actualMm
    expect(() =>
      convertPmiFrameToH04Contributor(
        { ...validFrame, toleranceMm: 0 },
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 },
        DATUMS_ABC,
      ),
    ).toThrow(RangeError);
    expect(() =>
      convertPmiFrameToH04Contributor(
        { ...validFrame, datums: [{ label: 'Z' }] },
        { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 },
        new Set(['A']),
      ),
    ).toThrow(RangeError);
    expect(() =>
      convertPmiFrameToH04Contributor(
        validFrame,
        {
          frameId: 'FCF_POS',
          nominalMm: 0,
          sensitivitySign: 1,
          featureOfSize: {
            kind: 'internal-hole',
            nominalMm: 10,
            upperDevMm: 0.02,
            lowerDevMm: 0,
            actualMm: 10.05, // out of envelope [10.00, 10.02]
          },
        },
        DATUMS_ABC,
      ),
    ).toThrow(RangeError);

    // evaluatePmiLinkedToleranceStack error paths
    expect(() =>
      evaluatePmiLinkedToleranceStack({ pmi: validPayload, bindings: [] }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        bindings: [{ frameId: 'UNKNOWN', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        bindings: [
          { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 },
          { frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: -1 },
        ],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        gapAxis3D: [0, 0, 0],
        bindings: [{ frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        gapAxis3D: [Number.NaN, 0, 1],
        bindings: [{ frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        gapAxis3D: [1, Number.POSITIVE_INFINITY, 0],
        bindings: [{ frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        gapAxis3D: [1, 0, Number.NEGATIVE_INFINITY],
        bindings: [{ frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluatePmiLinkedToleranceStack({
        pmi: validPayload,
        gapAxis3D: [1e-12, 0, 0],
        bindings: [{ frameId: 'FCF_POS', nominalMm: 0, sensitivitySign: 1 }],
      }),
    ).toThrow(HorologyMathError);

    // buildDefaultMbdStackBindingsFromScene error paths
    const emptyScene: Pmi3DAnnotationSceneLike = {
      partName: 'Empty',
      precisionProfile: 'machining',
      boundingBoxMm: { min: [0, 0, 0], max: [10, 10, 10] },
      callouts: [],
      stepPmiPayload: { partName: 'Empty', precisionProfile: 'machining', datums: [], frames: [] },
    };
    expect(() => buildDefaultMbdStackBindingsFromScene(emptyScene, { gapAxis: 'X' })).toThrow(
      HorologyMathError,
    );

    const oneScene: Pmi3DAnnotationSceneLike = {
      ...emptyScene,
      callouts: [
        {
          id: 'FCF_POS',
          characteristic: 'position',
          toleranceMm: 0.02,
          diameterZone: true,
          modifier: 'MMC',
          outwardNormal: [1, 0, 0],
        },
      ],
      stepPmiPayload: validPayload,
    };
    expect(() =>
      buildDefaultMbdStackBindingsFromScene(oneScene, { gapAxis: 'W' as 'X' }),
    ).toThrow(HorologyMathError);
    expect(() =>
      buildDefaultMbdStackBindingsFromScene(oneScene, { gapAxis: 'X', fosActualMm: 0 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      buildDefaultMbdStackBindingsFromScene(oneScene, { gapAxis: 'X', fosActualMm: Number.NaN }),
    ).toThrow(HorologyMathError);
    const badBboxes = [
      { min: [10, 0, 0] as const, max: [5, 10, 10] as const },
      { min: [0, 10, 0] as const, max: [10, 5, 10] as const },
      { min: [0, 0, 10] as const, max: [10, 10, 5] as const },
      { min: [Number.NaN, 0, 0] as const, max: [10, 10, 10] as const },
      { min: [0, Number.NaN, 0] as const, max: [10, 10, 10] as const },
      { min: [0, 0, Number.NaN] as const, max: [10, 10, 10] as const },
      { min: [0, 0, 0] as const, max: [Number.POSITIVE_INFINITY, 10, 10] as const },
      { min: [0, 0, 0] as const, max: [10, Number.POSITIVE_INFINITY, 10] as const },
      { min: [0, 0, 0] as const, max: [10, 10, Number.POSITIVE_INFINITY] as const },
    ];
    for (const badBox of badBboxes) {
      expect(() =>
        buildDefaultMbdStackBindingsFromScene({ ...oneScene, boundingBoxMm: badBox }, { gapAxis: 'X' }),
      ).toThrow(HorologyMathError);
    }
  });
});
