import { describe, expect, it } from 'vitest';
import {
  computeBombeDrapeExpansion,
  computeCurvedLaminationKinematics,
  computeDissimilarNeutralAxis,
  computeDropInLinerNegativeEase,
  computeHardwareBackerPatch,
  computeRembordeCornerNotch,
  CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD,
  generateBombeLongitudinalProfile,
  type LeatherLayerStackV2,
} from '../../src/patterns/multi-layer-physics.js';

describe('multi-layer-physics solvers', () => {
  it('matches Volume 6 §3.1 dissimilar-modulus neutral-axis worked example exactly (y_NA=2.20 mm, k_eff=0.611111111)', () => {
    const hybridBeltStack: LeatherLayerStackV2 = {
      id: 'hybrid-dress-belt',
      name: 'FG Bridle + TG Chrome Calf Hybrid Belt',
      grainOrientation: '0/0',
      attachmentMode: 'curved-mandrel',
      stackOrder: 'face-to-liner',
      plies: [
        {
          id: 'face-fg',
          label: 'Full-Grain Bridle Face',
          role: 'face',
          thicknessMm: 2.4,
          elasticModulusMpa: 60,
          isSplit: true,
          isHygroscopic: true,
        },
        {
          id: 'liner-tg',
          label: 'Top-Grain Chrome Calf Liner',
          role: 'liner',
          thicknessMm: 1.2,
          elasticModulusMpa: 15,
          isSplit: true,
          isHygroscopic: false,
        },
      ],
    };

    const result = computeDissimilarNeutralAxis(hybridBeltStack);
    // y_NA = (15*1.2*0.6 + 60*2.4*2.4) / (15*1.2 + 60*2.4) = 356.4 / 162 = 2.20 mm
    expect(result.totalThicknessMm).toBeCloseTo(3.6, 9);
    expect(result.neutralAxisFromInnerMm).toBeCloseTo(2.2, 9);
    expect(result.effectiveNeutralAxisFactorK).toBeCloseTo(2.2 / 3.6, 9);
    expect(result.neutralAxisShiftMm).toBeCloseTo(0.4, 9);
    expect(result.modulusRatio).toBeCloseTo(4.0, 9);
    expect(result.bimetallicCurlTendency).toBe('toward-face');
    expect(result.curlRiskLevel).toBe('high');
  });

  it('keeps symmetric matched-modulus FG+FG neutral axis centered at k_eff = 0.50 with zero curl', () => {
    const symmetricStack: LeatherLayerStackV2 = {
      id: 'sym-fg-fg',
      name: 'Symmetric 2x 2.4 mm Bridle Belt',
      grainOrientation: 'opposing-belly-flip',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Bridle Face',
          role: 'face',
          thicknessMm: 2.4,
          elasticModulusMpa: 60,
          isHygroscopic: true,
        },
        {
          id: 'liner',
          label: 'Bridle Liner',
          role: 'liner',
          thicknessMm: 2.4,
          elasticModulusMpa: 60,
          isHygroscopic: true,
        },
      ],
    };

    const res = computeDissimilarNeutralAxis(symmetricStack);
    expect(res.neutralAxisFromInnerMm).toBeCloseTo(2.4, 9);
    expect(res.effectiveNeutralAxisFactorK).toBeCloseTo(0.5, 9);
    expect(res.neutralAxisShiftMm).toBeCloseTo(0, 9);
    expect(res.bimetallicCurlTendency).toBe('none');
    expect(res.curlRiskLevel).toBe('low');
  });

  it('computes exact curved-lamination pre-bend differential, strains, and 1.8% buckle threshold', () => {
    // Watch strap on wrist: theta = pi, R_inner = 28 mm, face 1.4 mm + liner 1.0 mm = 2.4 mm (k = 0.5)
    const watchStrap = computeCurvedLaminationKinematics({
      bendAngleRad: Math.PI,
      innerMandrelRadiusMm: 28,
      faceThicknessMm: 1.4,
      linerThicknessMm: 1.0,
    });

    const expectedOuterR = 30.4;
    const expectedNaR = 29.2;
    expect(watchStrap.outerRadiusMm).toBeCloseTo(expectedOuterR, 9);
    expect(watchStrap.neutralAxisRadiusMm).toBeCloseTo(expectedNaR, 9);
    // Delta L = theta * (R_outer - R_inner) = pi * 2.4
    expect(watchStrap.deltaLengthMm).toBeCloseTo(Math.PI * 2.4, 9);
    expect(watchStrap.deltaLengthMidplaneMm).toBeCloseTo(Math.PI * 1.2, 9);
    expect(watchStrap.outerTensileStrain).toBeCloseTo((30.4 - 29.2) / 29.2, 9);
    expect(watchStrap.innerCompressiveStrain).toBeCloseTo((28 - 29.2) / 29.2, 9);
    expect(Math.abs(watchStrap.innerCompressiveStrain)).toBeGreaterThan(
      CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD,
    );
    expect(watchStrap.hasBuckleRisk).toBe(true);
    expect(watchStrap.buckleRiskLevel).toBe('critical');
    expect(watchStrap.recommendedAttachmentMode).toBe('curved-mandrel');
    expect(watchStrap.recommendedDryHingeWidthMm).toBeGreaterThanOrEqual(6);
    expect(watchStrap.recommendedDryHingeWidthMm).toBeLessThanOrEqual(10);

    // Gentle belt loop: R_inner = 145 mm, total 4.0 mm, k = 0.5 -> |eps_in| = 2 / 147 = 0.0136 < 0.018
    const gentleBelt = computeCurvedLaminationKinematics({
      bendAngleRad: 2 * Math.PI,
      innerMandrelRadiusMm: 145,
      totalThicknessMm: 4.0,
    });
    expect(gentleBelt.hasBuckleRisk).toBe(false);
    expect(gentleBelt.buckleRiskLevel).toBe('moderate');
    expect(gentleBelt.recommendedAttachmentMode).toBe('full-glue');

    // Sharp bifold spine (R = 4 mm) recommends dry-hinge
    const bifold = computeCurvedLaminationKinematics({
      bendAngleRad: Math.PI,
      innerMandrelRadiusMm: 4.0,
      totalThicknessMm: 2.2,
    });
    expect(bifold.hasBuckleRisk).toBe(true);
    expect(bifold.recommendedAttachmentMode).toBe('dry-hinge');
  });

  it('computes exact analytical bombe crown drape expansions for trapezoidal, circular-dome, and parabolic-dome fillers', () => {
    // Volume 7 §4.1 Watch strap trapezoid: c=12, h=2.5, b=2.0 -> 2*(sqrt(2.5^2+2^2)-2)
    const trap = computeBombeDrapeExpansion({
      profile: 'trapezoidal',
      coreWidthMm: 12,
      crownHeightMm: 2.5,
      shoulderRunMm: 2.0,
      finishedStrapWidthMm: 20,
      trimAllowancePerSideMm: 1.5,
    });
    const expectedTrap = 2 * (Math.hypot(2.5, 2.0) - 2.0);
    expect(trap.deltaWidthMm).toBeCloseTo(expectedTrap, 9);
    expect(trap.plateauWidthMm).toBeCloseTo(8.0, 9);
    expect(trap.requiredFaceCutWidthMm).toBeCloseTo(20 + expectedTrap + 3.0, 9);

    // Volume 7 §4.1 Dress belt circular dome: c=20, h=2.0
    const dome = computeBombeDrapeExpansion({
      profile: 'circular-dome',
      coreWidthMm: 20,
      crownHeightMm: 2.0,
    });
    const rd = (20 * 20 + 4 * 2 * 2) / (8 * 2); // 26 mm
    const expectedDome = 2 * rd * Math.asin(20 / (2 * rd)) - 20;
    expect(dome.domeRadiusMm).toBeCloseTo(26, 9);
    expect(dome.deltaWidthMm).toBeCloseTo(expectedDome, 9);

    // Exact closed-form parabolic dome: c=20, h=2.0 -> a = 4*2/20 = 0.4
    const parab = computeBombeDrapeExpansion({
      profile: 'parabolic-dome',
      coreWidthMm: 20,
      crownHeightMm: 2.0,
    });
    const a = (4 * 2.0) / 20;
    const expectedParab = (20 / 2) * (Math.hypot(1, a) + Math.asinh(a) / a) - 20;
    expect(parab.deltaWidthMm).toBeCloseTo(expectedParab, 9);

    // Longitudinal taper profile for 115 mm watch strap
    const longProfile = generateBombeLongitudinalProfile({
      profile: 'trapezoidal',
      coreWidthMm: 12,
      shoulderRunMm: 2.0,
      totalLengthMm: 115,
      startClearanceMm: 10,
      rampUpLengthMm: 5,
      plateauLengthMm: 20,
      taperEndXMm: 65,
      maxCrownHeightMm: 2.5,
      minTipHeightMm: 0,
      sampleStepMm: 5,
      taperCurve: 's-curve',
    });
    expect(longProfile.stations[0]?.crownHeightMm).toBe(0); // lug fold clear
    expect(longProfile.stations.find((s) => s.xMm === 20)?.crownHeightMm).toBeCloseTo(2.5, 9);
    expect(longProfile.stations.find((s) => s.xMm === 70)?.crownHeightMm).toBeCloseTo(0, 9);
    expect(longProfile.maxDeltaWidthMm).toBeCloseTo(expectedTrap, 9);
  });

  it('computes exact floating drop-in vs. double-colle bag liner negative ease', () => {
    // Volume 7 §6.2 Dopp kit U-gusset: t_wall = 2.0 + 0.6 + 0.6 = 3.2 mm, theta = pi
    const dropIn = computeDropInLinerNegativeEase({
      attachmentMode: 'floating-drop-in',
      shellWidthMm: 240,
      shellHeightMm: 140,
      gussetDepthMm: 100,
      shellThicknessMm: 2.0,
      coreThicknessMm: 0.6,
      linerThicknessMm: 0.6,
      cornerBendTotalAngleRad: Math.PI,
      widthEaseMm: 3.0,
      heightEaseMm: 4.0,
      seamAllowanceMm: 6.0,
    });

    expect(dropIn.totalWallThicknessMm).toBeCloseTo(3.2, 9);
    expect(dropIn.linerWidthMm).toBeCloseTo(240 - 2 * 3.2 - 3.0, 9);
    expect(dropIn.linerHeightMm).toBeCloseTo(140 - 3.2 - 4.0, 9);
    expect(dropIn.linerGussetDepthMm).toBeCloseTo(100 - 2 * 3.2, 9);
    expect(dropIn.gussetPerimeterReductionMm).toBeCloseTo(Math.PI * 3.2, 9);
    expect(dropIn.stiffenerEdgeInsetMm).toBeCloseTo(7.5, 9);

    const glued = computeDropInLinerNegativeEase({
      attachmentMode: 'full-glue-double-colle',
      shellWidthMm: 240,
      shellHeightMm: 140,
      gussetDepthMm: 100,
      shellThicknessMm: 2.0,
      linerThicknessMm: 0.8,
      overcutTrimAllowanceMm: 3.5,
    });
    expect(glued.linerWidthMm).toBeCloseTo(247, 9);
    expect(glued.gussetPerimeterReductionMm).toBe(0);
  });

  it('generates anti-telegraphing hardware backer discs and remborde corner notches', () => {
    const backer = computeHardwareBackerPatch({
      hardwareType: 'magnetic-snap',
      washerDiameterMm: 18.0,
      radialMarginMm: 7.0,
      backerThicknessMm: 1.0,
      bevelEdgeThicknessMm: 0.3,
      material: 'bontex',
    });
    expect(backer.outerDiameterMm).toBeCloseTo(32.0, 9);
    expect(backer.cushionCapDiameterMm).toBeCloseTo(22.0, 9);
    expect(backer.outerContour2D).toHaveLength(32);
    expect(backer.meetsAntiTelegraphingRule).toBe(true);

    const thinBadBacker = computeHardwareBackerPatch({
      hardwareType: 'magnetic-snap',
      washerDiameterMm: 18.0,
      radialMarginMm: 3.0,
      bevelEdgeThicknessMm: 0.6,
    });
    expect(thinBadBacker.meetsAntiTelegraphingRule).toBe(false);

    const convexNotch = computeRembordeCornerNotch({
      cornerType: 'convex-radius',
      cornerRadiusMm: 8.0,
      turnAllowanceMm: 6.0,
      skivedThicknessMm: 0.5,
      foldClearanceMm: 1.0,
    });
    expect(convexNotch.excessArcLengthMm).toBeCloseTo((Math.PI / 2) * 6.0, 9);
    expect(convexNotch.notchDepthMm).toBeCloseTo(5.0, 9);
    expect(convexNotch.notchCount).toBeGreaterThanOrEqual(3);
    expect(convexNotch.notchCount).toBeLessThanOrEqual(5);
    expect(convexNotch.notchWidthAtOuterEdgeMm).toBeCloseTo(
      convexNotch.excessArcLengthMm / convexNotch.notchCount,
      9,
    );

    const miter = computeRembordeCornerNotch({
      cornerType: 'sharp-90-miter',
      cornerRadiusMm: 0,
      turnAllowanceMm: 6.0,
      skivedThicknessMm: 0.6,
    });
    expect(miter.notchCount).toBe(1);
    expect(miter.miterVertexClearanceMm).toBeCloseTo(0.9, 9);
  });

  it('exercises moderate curl, explicit ply toleranceMm, concave notch, domed bombe, and strict input validation guards', () => {
    // Explicit toleranceMm + moderate curl risk (modulusRatio between 1.5 and 3.0)
    const moderateStack: LeatherLayerStackV2 = {
      id: 'mod-curl',
      name: 'Moderate Curl Stack',
      grainOrientation: '0/0',
      attachmentMode: 'dry-hinge',
      stackOrder: 'face-to-liner',
      plies: [
        {
          id: 'f1',
          label: 'Face',
          role: 'face',
          thicknessMm: 2.0,
          elasticModulusMpa: 40,
          toleranceMm: 0.15,
        },
        {
          id: 'l1',
          label: 'Liner',
          role: 'liner',
          thicknessMm: 1.5,
          elasticModulusMpa: 20,
          toleranceMm: 0.1,
        },
      ],
    };
    const modRes = computeDissimilarNeutralAxis(moderateStack);
    expect(modRes.modulusRatio).toBeCloseTo(2.0, 9);
    expect(modRes.curlRiskLevel).toBe('moderate');
    expect(modRes.bimetallicCurlTendency).toBe('toward-face');
    expect(modRes.thicknessBand.worstCaseHalfBandMm).toBeCloseTo(0.25, 9);
    expect(modRes.thicknessBand.rssHalfBandMm).toBeCloseTo(Math.hypot(0.15, 0.1), 9);

    // Liner-stiffer curl direction ('toward-liner')
    const linerStiffer = computeDissimilarNeutralAxis({
      ...moderateStack,
      plies: [
        { id: 'f', label: 'Soft Face', role: 'face', thicknessMm: 1.2, elasticModulusMpa: 12 },
        { id: 'l', label: 'Stiff Liner', role: 'liner', thicknessMm: 2.4, elasticModulusMpa: 60 },
      ],
    });
    expect(linerStiffer.bimetallicCurlTendency).toBe('toward-liner');

    // Invalid inputs throw deterministically
    expect(() =>
      computeDissimilarNeutralAxis({ ...moderateStack, plies: [] }),
    ).toThrow();
    expect(() =>
      computeDissimilarNeutralAxis({
        ...moderateStack,
        plies: [{ id: 'bad', label: 'Bad', role: 'face', thicknessMm: 0, elasticModulusMpa: 50 }],
      }),
    ).toThrow();
    expect(() =>
      computeDissimilarNeutralAxis({
        ...moderateStack,
        plies: [{ id: 'bad', label: 'Bad', role: 'face', thicknessMm: 2, elasticModulusMpa: 0 }],
      }),
    ).toThrow();

    expect(() =>
      computeCurvedLaminationKinematics({
        bendAngleRad: 0,
        innerMandrelRadiusMm: 20,
        stack: moderateStack,
      }),
    ).toThrow();
    expect(() =>
      computeCurvedLaminationKinematics({
        bendAngleRad: Math.PI / 2,
        innerMandrelRadiusMm: -1,
        stack: moderateStack,
      }),
    ).toThrow();
    expect(() =>
      computeCurvedLaminationKinematics({
        bendAngleRad: Math.PI / 2,
        innerMandrelRadiusMm: 20,
        stack: moderateStack,
        neutralAxisFactorK: 1.0,
      }),
    ).toThrow();

    // Dry-hinge attachment kinematics & radii invariants
    const dryHingeCurve = computeCurvedLaminationKinematics({
      bendAngleRad: Math.PI,
      innerMandrelRadiusMm: 10,
      stack: moderateStack,
      attachmentMode: 'dry-hinge',
    });
    expect(dryHingeCurve.outerRadiusMm).toBeCloseTo(13.5, 9);
    expect(dryHingeCurve.neutralAxisRadiusMm).toBeGreaterThan(dryHingeCurve.innerMandrelRadiusMm);
    expect(dryHingeCurve.outerRadiusMm).toBeGreaterThan(dryHingeCurve.neutralAxisRadiusMm);
    expect(dryHingeCurve.deltaLengthMm).toBeCloseTo(Math.PI * 3.5, 9);

    // Bombe circular-dome & parabolic-dome + longitudinal profile validation + invalid throws
    const dome = computeBombeDrapeExpansion({
      profile: 'circular-dome',
      coreWidthMm: 12.0,
      crownHeightMm: 2.0,
      finishedStrapWidthMm: 20.0,
      trimAllowancePerSideMm: 2.0,
    });
    expect(dome.deltaWidthMm).toBeGreaterThan(0);
    expect(dome.drapedCorePathLengthMm).toBeCloseTo(12.0 + dome.deltaWidthMm, 9);
    expect(dome.domeRadiusMm).toBeCloseTo((144 + 16) / 16, 9);
    expect(dome.requiredFaceCutWidthMm).toBeCloseTo(20.0 + dome.deltaWidthMm + 4.0, 9);

    const para = computeBombeDrapeExpansion({
      profile: 'parabolic-dome',
      coreWidthMm: 12.0,
      crownHeightMm: 2.0,
    });
    expect(para.deltaWidthMm).toBeGreaterThan(0);

    expect(() =>
      computeBombeDrapeExpansion({
        profile: 'trapezoidal',
        coreWidthMm: 0,
        crownHeightMm: 2.0,
        shoulderRunMm: 3.0,
      }),
    ).toThrow();

    const profile = generateBombeLongitudinalProfile({
      profile: 'circular-dome',
      coreWidthMm: 12.0,
      totalLengthMm: 120,
      startClearanceMm: 10,
      rampUpLengthMm: 15,
      plateauLengthMm: 35,
      taperEndXMm: 95,
      maxCrownHeightMm: 2.2,
      minTipHeightMm: 0,
      sampleStepMm: 5.0,
      taperCurve: 'linear',
    });
    expect(profile.stations.length).toBeGreaterThan(10);
    expect(profile.stations[0]?.crownHeightMm).toBe(0);
    expect(profile.maxCrownHeightMm).toBeCloseTo(2.2, 6);
    expect(() =>
      generateBombeLongitudinalProfile({
        profile: 'circular-dome',
        coreWidthMm: 12.0,
        totalLengthMm: 0,
        startClearanceMm: 10,
        rampUpLengthMm: 15,
        plateauLengthMm: 35,
        taperEndXMm: 95,
        maxCrownHeightMm: 2.2,
      }),
    ).toThrow();

    // Drop-in liner invalid throws
    expect(() =>
      computeDropInLinerNegativeEase({
        attachmentMode: 'floating-drop-in',
        shellWidthMm: 0,
        shellHeightMm: 200,
        gussetDepthMm: 60,
        shellThicknessMm: 2.0,
        linerThicknessMm: 0.8,
      }),
    ).toThrow();

    // Concave remborde relief cuts
    const concave = computeRembordeCornerNotch({
      cornerType: 'concave-radius',
      cornerRadiusMm: 10.0,
      turnAllowanceMm: 6.0,
      skivedThicknessMm: 0.5,
      foldClearanceMm: 1.0,
    });
    expect(concave.notchCount).toBeGreaterThanOrEqual(2);
    expect(concave.notchDepthMm).toBeCloseTo(5.0, 9);

    // Exact trapezoidal bombe shoulderBevelAngleDeg, plateauWidthMm & error bounds
    const trap = computeBombeDrapeExpansion({
      profile: 'trapezoidal',
      coreWidthMm: 12.0,
      crownHeightMm: 3.0,
      shoulderRunMm: 3.0,
    });
    expect(trap.plateauWidthMm).toBeCloseTo(6.0, 9);
    expect(trap.shoulderBevelAngleDeg).toBeCloseTo(45.0, 9);
    expect(trap.deltaWidthMm).toBeCloseTo(2 * (Math.hypot(3, 3) - 3), 9);

    // 2*b > c on trapezoidal throws; h > c/2 on circular-dome throws
    expect(() =>
      computeBombeDrapeExpansion({
        profile: 'trapezoidal',
        coreWidthMm: 10.0,
        crownHeightMm: 2.0,
        shoulderRunMm: 6.0,
      }),
    ).toThrow();
    expect(() =>
      computeBombeDrapeExpansion({
        profile: 'circular-dome',
        coreWidthMm: 10.0,
        crownHeightMm: 6.0,
      }),
    ).toThrow();
    expect(() =>
      computeBombeDrapeExpansion({
        profile: 'circular-dome',
        coreWidthMm: 10.0,
        crownHeightMm: -1.0,
      }),
    ).toThrow();

    // liner-to-face stackOrder reversal & totalThicknessMm direct mode on curved kinematics
    const reversed = computeDissimilarNeutralAxis({
      ...moderateStack,
      stackOrder: 'liner-to-face',
    });
    expect(reversed.totalThicknessMm).toBeCloseTo(3.5, 9);
    expect(reversed.neutralAxisFromInnerMm).toBeCloseTo(
      3.5 - modRes.neutralAxisFromInnerMm,
      6,
    );

    const directCurved = computeCurvedLaminationKinematics({
      bendAngleRad: Math.PI,
      innerMandrelRadiusMm: 25,
      totalThicknessMm: 4.0,
      neutralAxisFactorK: 0.5,
    });
    expect(directCurved.deltaLengthMm).toBeCloseTo(Math.PI * 4.0, 9);
    expect(directCurved.deltaLengthMidplaneMm).toBeCloseTo(Math.PI * 2.0, 9);
    expect(directCurved.faceLengthAdjustmentMm).toBeCloseTo(Math.PI * 2.0, 9);
    expect(directCurved.linerLengthAdjustmentMm).toBeCloseTo(-Math.PI * 2.0, 9);
    expect(directCurved.recommendedAttachmentMode).toBeDefined();

    // full-glue-double-colle mode on computeDropInLinerNegativeEase
    const doubleColle = computeDropInLinerNegativeEase({
      attachmentMode: 'full-glue-double-colle',
      shellWidthMm: 240,
      shellHeightMm: 180,
      gussetDepthMm: 60,
      shellThicknessMm: 2.2,
      linerThicknessMm: 0.9,
      coreThicknessMm: 0.6,
      seamAllowanceMm: 6.0,
      overcutTrimAllowanceMm: 3.0,
    });
    expect(doubleColle.attachmentMode).toBe('full-glue-double-colle');
    expect(doubleColle.linerWidthMm).toBeCloseTo(246, 6);
    expect(doubleColle.linerHeightMm).toBeCloseTo(186, 6);
  });
});
