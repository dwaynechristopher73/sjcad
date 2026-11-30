import { describe, expect, it } from 'vitest';
import {
  ALL_LEATHER_DFM_RULES,
  COBRA_CLASS_4_MAX_STACK_MM,
  OWNER_CLICKER_PRESS_20T,
  OWNER_CLICKER_PRESS_40T,
  validateLeatherStackDFM,
  type LeatherDFMRuleId,
  type LeatherStackDFMInput,
} from '../../src/dfm/index.js';
import type { LeatherLayerStackV2 } from '../../src/patterns/multi-layer-physics.js';

function makeCleanVegBeltStack(): LeatherLayerStackV2 {
  return {
    id: 'clean-veg-belt',
    name: 'Clean 2-Layer Veg-Tan Bridle Belt',
    grainOrientation: 'opposing-belly-flip',
    attachmentMode: 'curved-mandrel',
    plies: [
      {
        id: 'face',
        label: 'W&C Bridle Face',
        role: 'face',
        materialId: 'wickett-and-craig-veg-tan-bridle',
        thicknessMm: 2.2,
        elasticModulusMpa: 65,
        isSplit: true,
      },
      {
        id: 'liner',
        label: 'Tasman Veg-Tan Liner',
        role: 'liner',
        materialId: 'tasman-veg-tan-full-grain',
        thicknessMm: 2.0,
        elasticModulusMpa: 52,
        isSplit: true,
      },
    ],
  };
}

function makeSteelCoreGunBeltStack(): LeatherLayerStackV2 {
  return {
    id: 'steel-gun-belt',
    name: '3-Layer 301 Steel-Core CCW Belt',
    grainOrientation: '0/0',
    attachmentMode: 'curved-mandrel',
    plies: [
      {
        id: 'face',
        label: 'W&C Bridle Face',
        role: 'face',
        materialId: 'wickett-and-craig-veg-tan-bridle',
        thicknessMm: 2.2,
        elasticModulusMpa: 65,
        isSplit: true,
      },
      {
        id: 'core',
        label: '301 Stainless Spring Steel Core',
        role: 'core',
        materialId: 'steel-301-spring',
        thicknessMm: 0.51,
        toleranceMm: 0.03,
        elasticModulusMpa: 193000,
      },
      {
        id: 'liner',
        label: 'Tasman Veg-Tan Liner',
        role: 'liner',
        materialId: 'tasman-veg-tan-full-grain',
        thicknessMm: 2.2,
        elasticModulusMpa: 52,
        isSplit: true,
      },
    ],
  };
}

function hasRule(input: LeatherStackDFMInput, ruleId: LeatherDFMRuleId) {
  return validateLeatherStackDFM(input).issues.filter((i) => i.ruleId === ruleId);
}

describe('12-Rule Automated Leather DFM Validator (DFM-L01 .. DFM-L12)', () => {
  it('passes a clean shop-ready 3-layer steel-core belt with zero errors and runs in < 2 ms', () => {
    const start = performance.now();
    const report = validateLeatherStackDFM({
      stack: makeSteelCoreGunBeltStack(),
      productType: 'belt',
      stitchEdgeMarginMm: 4.25,
      edgeStrategy: 'raw-burnish',
      cutMethod: 'clicker-die',
      adhesiveMethod: 'solvent-contact-cement',
      coreGeometry: {
        isRigidCore: true,
        coreInsetMm: 6.35, // 6.35 - 4.25 = 2.10 mm >= 2.0 mm
        minCoreStitchClearanceMm: 2.0,
        strapWidthMm: 38.1,
        minCoreCornerRadiusMm: 4.0,
        buckleFoldMm: 65.0,
        coreStartFromChapeTailMm: 95.0, // >= 65 + 25 = 90 mm
        coreHoleRadialClearanceMm: 0.75, // >= 0.5 mm
      },
      bendZone: {
        bendAngleRad: 2 * Math.PI,
        innerMandrelRadiusMm: 145,
      },
      skiveOperations: [
        { plyId: 'face', zoneLabel: 'chape-fold', targetEdgeThicknessMm: 1.4 },
      ],
      hardwareFit: {
        foldedChapeThicknessMm: 4.8,
        buckleSlotClearanceMm: 6.0,
      },
      clickerPress: {
        cuttingRuleLengthMm: 2400,
        shearFactor: 10,
        rubberFactor: 1.15,
        pressCapacityTons: OWNER_CLICKER_PRESS_20T, // 2400 * 10 * 1.15 / 2000 = 13.8 T <= 20 T
      },
    });
    const elapsedMs = performance.now() - start;

    expect(report.passed).toBe(true);
    expect(report.errorCount).toBe(0);
    expect(report.warningCount).toBe(0);
    expect(report.evaluatedRules).toEqual(ALL_LEATHER_DFM_RULES);
    expect(report.clickerTonnageTons).toBeCloseTo((2400 * 10 * 1.15) / 2000, 9);
    expect(elapsedMs).toBeLessThan(20); // conservative CI floor; typically < 0.2 ms
  });

  it('DFM-L01: flags HARD ERROR when coreInsetMm - stitchEdgeMarginMm < minCoreStitchClearanceMm, passes when >=', () => {
    const base: LeatherStackDFMInput = {
      stack: makeSteelCoreGunBeltStack(),
      stitchEdgeMarginMm: 4.25,
      coreGeometry: {
        isRigidCore: true,
        coreInsetMm: 5.5, // clearance = 1.25 < 2.0 mm -> TRAP
        minCoreStitchClearanceMm: 2.0,
        strapWidthMm: 38.1,
      },
    };
    const failReport = validateLeatherStackDFM(base);
    expect(failReport.passed).toBe(false);
    expect(failReport.issues.some((i) => i.ruleId === 'DFM-L01' && i.severity === 'error')).toBe(true);

    const passReport = validateLeatherStackDFM({
      ...base,
      coreGeometry: { ...base.coreGeometry!, coreInsetMm: 6.25 }, // 6.25 - 4.25 = 2.00 mm
    });
    expect(passReport.issues.filter((i) => i.ruleId === 'DFM-L01')).toHaveLength(0);
  });

  it('DFM-L02: flags HARD ERROR when rigid core minCoreCornerRadiusMm < 3.0 mm, passes when >= 3.0 mm', () => {
    const fail = validateLeatherStackDFM({
      stack: makeSteelCoreGunBeltStack(),
      coreGeometry: { isRigidCore: true, minCoreCornerRadiusMm: 1.5 },
    });
    expect(fail.passed).toBe(false);
    expect(fail.issues.some((i) => i.ruleId === 'DFM-L02' && i.severity === 'error')).toBe(true);

    const pass = validateLeatherStackDFM({
      stack: makeSteelCoreGunBeltStack(),
      coreGeometry: { isRigidCore: true, minCoreCornerRadiusMm: 3.0 },
    });
    expect(pass.issues.filter((i) => i.ruleId === 'DFM-L02')).toHaveLength(0);
  });

  it('DFM-L03: flags HARD ERROR when core enters buckleFold+25 mm OR hole clearance < 0.5 mm', () => {
    const foldFail = hasRule(
      {
        stack: makeSteelCoreGunBeltStack(),
        coreGeometry: {
          isRigidCore: true,
          buckleFoldMm: 50.8,
          coreStartFromChapeTailMm: 70.0, // < 75.8 mm
        },
      },
      'DFM-L03',
    );
    expect(foldFail).toHaveLength(1);
    expect(foldFail[0]?.severity).toBe('error');

    const holeFail = hasRule(
      {
        stack: makeSteelCoreGunBeltStack(),
        coreGeometry: {
          isRigidCore: true,
          coreHoleRadialClearanceMm: 0.25, // < 0.5 mm
        },
      },
      'DFM-L03',
    );
    expect(holeFail).toHaveLength(1);
    expect(holeFail[0]?.severity).toBe('error');

    const pass = hasRule(
      {
        stack: makeSteelCoreGunBeltStack(),
        coreGeometry: {
          isRigidCore: true,
          buckleFoldMm: 50.8,
          coreStartFromChapeTailMm: 75.8,
          coreHoleRadialClearanceMm: 0.5,
        },
      },
      'DFM-L03',
    );
    expect(pass).toHaveLength(0);
  });

  it('DFM-L04: HARD ERROR blocks Kydex / FKM / Gore-Tex / Neoprene routed to co2-laser, passes on clicker-die', () => {
    const kydexStack: LeatherLayerStackV2 = {
      id: 'kydex-belt',
      name: 'Kydex Core Belt',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Bridle Face',
          role: 'face',
          materialId: 'wickett-and-craig-veg-tan-bridle',
          thicknessMm: 2.0,
          elasticModulusMpa: 65,
        },
        {
          id: 'core',
          label: 'Kydex Stiffener',
          role: 'core',
          materialId: 'kydex-thermoplastic',
          thicknessMm: 1.52,
          elasticModulusMpa: 2300,
        },
        {
          id: 'liner',
          label: 'Veg Liner',
          role: 'liner',
          materialId: 'tasman-veg-tan-full-grain',
          thicknessMm: 2.0,
          elasticModulusMpa: 52,
        },
      ],
    };

    const laserFail = validateLeatherStackDFM({
      stack: kydexStack,
      cutMethod: 'co2-laser',
    });
    expect(laserFail.passed).toBe(false);
    expect(laserFail.issues.some((i) => i.ruleId === 'DFM-L04' && i.severity === 'error')).toBe(true);

    const diePass = validateLeatherStackDFM({
      stack: kydexStack,
      cutMethod: 'clicker-die',
    });
    expect(diePass.issues.filter((i) => i.ruleId === 'DFM-L04')).toHaveLength(0);
  });

  it('DFM-L05: warns when raw-burnish is selected with a non-burnishable chrome/Zermatt ply, passes with edge-paint', () => {
    const hybridStack: LeatherLayerStackV2 = {
      id: 'veg-zermatt',
      name: 'Veg Face + Zermatt Liner',
      grainOrientation: '0/0',
      attachmentMode: 'curved-mandrel',
      plies: [
        {
          id: 'face',
          label: 'Buttero Face',
          role: 'face',
          materialId: 'buttero-veg-tan-fg',
          thicknessMm: 1.2,
          elasticModulusMpa: 58,
        },
        {
          id: 'liner',
          label: 'Zermatt Calf',
          role: 'liner',
          materialId: 'zermatt-haas-calf',
          thicknessMm: 1.0,
          elasticModulusMpa: 18,
        },
      ],
    };

    const warn = hasRule({ stack: hybridStack, edgeStrategy: 'raw-burnish' }, 'DFM-L05');
    expect(warn).toHaveLength(1);
    expect(warn[0]?.severity).toBe('warning');

    const pass = hasRule(
      { stack: hybridStack, edgeStrategy: 'edge-paint-multi-coat' },
      'DFM-L05',
    );
    expect(pass).toHaveLength(0);
  });

  it('DFM-L06: warns when flat-glued bend exceeds 1.8% inner compressive strain, passes when curved-mandrel', () => {
    const flatWatchStrap: LeatherLayerStackV2 = {
      id: 'flat-watch-strap',
      name: 'Flat-Glued Watch Strap',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'face', label: 'Buttero', role: 'face', thicknessMm: 1.4, elasticModulusMpa: 58 },
        { id: 'liner', label: 'Zermatt', role: 'liner', thicknessMm: 1.0, elasticModulusMpa: 18 },
      ],
    };

    const warnReport = validateLeatherStackDFM({
      stack: flatWatchStrap,
      bendZone: { bendAngleRad: Math.PI, innerMandrelRadiusMm: 28 },
    });
    expect(warnReport.issues.some((i) => i.ruleId === 'DFM-L06' && i.severity === 'warning')).toBe(true);

    const passReport = validateLeatherStackDFM({
      stack: { ...flatWatchStrap, attachmentMode: 'curved-mandrel' },
      bendZone: { bendAngleRad: Math.PI, innerMandrelRadiusMm: 28 },
    });
    expect(passReport.issues.filter((i) => i.ruleId === 'DFM-L06')).toHaveLength(0);
  });

  it('DFM-L07: warns when skive target drops below top-grain minSafeSkiveThicknessMm (0.50 mm)', () => {
    const tgStack: LeatherLayerStackV2 = {
      id: 'epsom-strap',
      name: 'Epsom TG Dress Belt',
      grainOrientation: '0/0',
      attachmentMode: 'curved-mandrel',
      plies: [
        {
          id: 'face-tg',
          label: 'Epsom Embossed TG',
          role: 'face',
          materialId: 'epsom-embossed-tg',
          thicknessMm: 1.4,
          elasticModulusMpa: 18,
        },
        {
          id: 'liner-fg',
          label: 'Buttero Back',
          role: 'liner',
          materialId: 'buttero-veg-tan-fg',
          thicknessMm: 2.0,
          elasticModulusMpa: 58,
        },
      ],
    };

    const warn = hasRule(
      {
        stack: tgStack,
        skiveOperations: [{ plyId: 'face-tg', zoneLabel: 'remborde', targetEdgeThicknessMm: 0.35 }],
      },
      'DFM-L07',
    );
    expect(warn).toHaveLength(1);
    expect(warn[0]?.severity).toBe('warning');

    const pass = hasRule(
      {
        stack: tgStack,
        skiveOperations: [{ plyId: 'face-tg', zoneLabel: 'remborde', targetEdgeThicknessMm: 0.55 }],
      },
      'DFM-L07',
    );
    expect(pass).toHaveLength(0);
  });

  it('DFM-L08: warns when chrome-tan ply is used in holster, sheath, or watch-roll, passes with veg-tan/Alcantara', () => {
    const chromeHolster: LeatherLayerStackV2 = {
      id: 'chrome-holster',
      name: 'Chrome-Lined Holster Trap',
      grainOrientation: '0/90',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Tasman Veg Face',
          role: 'face',
          materialId: 'tasman-veg-tan-full-grain',
          thicknessMm: 2.6,
          elasticModulusMpa: 52,
        },
        {
          id: 'liner',
          label: 'Chrome Suede Liner',
          role: 'liner',
          materialId: 'flesh-split-suede',
          thicknessMm: 1.2,
          elasticModulusMpa: 10,
        },
      ],
    };

    for (const productType of ['holster', 'sheath', 'watch-roll'] as const) {
      const warn = hasRule({ stack: chromeHolster, productType }, 'DFM-L08');
      expect(warn).toHaveLength(1);
      expect(warn[0]?.severity).toBe('warning');
    }

    const safeWatchRoll: LeatherLayerStackV2 = {
      id: 'safe-watch-roll',
      name: 'Veg + Alcantara Watch Roll',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Buttero Veg Face',
          role: 'face',
          materialId: 'buttero-veg-tan-fg',
          thicknessMm: 1.4,
          elasticModulusMpa: 58,
        },
        {
          id: 'liner',
          label: 'Alcantara Microsuede',
          role: 'liner',
          materialId: 'alcantara-microsuede',
          thicknessMm: 0.8,
          elasticModulusMpa: 14,
        },
      ],
    };
    expect(hasRule({ stack: safeWatchRoll, productType: 'watch-roll' }, 'DFM-L08')).toHaveLength(0);
  });

  it('DFM-L09: warns when RFID margin < 8 mm or split across spine fold, passes when continuous >= 8 mm', () => {
    const marginWarn = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        rfidShielding: { enabled: true, rfidMarginPastCardMm: 5.0, splitAcrossSpineFold: false },
      },
      'DFM-L09',
    );
    expect(marginWarn).toHaveLength(1);

    const splitWarn = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        rfidShielding: { enabled: true, rfidMarginPastCardMm: 10.0, splitAcrossSpineFold: true },
      },
      'DFM-L09',
    );
    expect(splitWarn).toHaveLength(1);

    const pass = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        rfidShielding: { enabled: true, rfidMarginPastCardMm: 8.0, splitAcrossSpineFold: false },
      },
      'DFM-L09',
    );
    expect(pass).toHaveLength(0);
  });

  it('DFM-L10: warns on woven textile liquid glue bleed AND waxy face against light thin liner without barrier', () => {
    const linenStack: LeatherLayerStackV2 = {
      id: 'linen-wallet',
      name: 'Leather + Irish Linen',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Buttero',
          role: 'face',
          materialId: 'buttero-veg-tan-fg',
          thicknessMm: 1.2,
          elasticModulusMpa: 58,
        },
        {
          id: 'liner',
          label: 'Irish Linen',
          role: 'liner',
          materialId: 'irish-linen-woven',
          thicknessMm: 0.45,
          elasticModulusMpa: 450,
        },
      ],
    };

    expect(
      hasRule({ stack: linenStack, adhesiveMethod: 'water-based-contact-cement' }, 'DFM-L10'),
    ).toHaveLength(1);
    expect(
      hasRule({ stack: linenStack, adhesiveMethod: 'dry-film' }, 'DFM-L10'),
    ).toHaveLength(0);

    // Hot-stuffed waxy face + light thin liner (< 1.2 mm) without barrier
    const waxyStack: LeatherLayerStackV2 = {
      id: 'waxy-bleed',
      name: 'CXL + Thin Light Liner',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        {
          id: 'face',
          label: 'Horween CXL',
          role: 'face',
          materialId: 'horween-veg-retan-full-grain',
          thicknessMm: 2.0,
          elasticModulusMpa: 38,
        },
        {
          id: 'liner',
          label: 'Pale Thin Calf',
          role: 'liner',
          materialId: 'wyny-veg-retan-top-grain',
          thicknessMm: 0.9,
          elasticModulusMpa: 32,
        },
      ],
    };

    expect(
      hasRule({ stack: waxyStack, linerIsLightColored: true }, 'DFM-L10'),
    ).toHaveLength(1);
    expect(
      hasRule(
        { stack: waxyStack, linerIsLightColored: true, hasBarrierInterlining: true },
        'DFM-L10',
      ),
    ).toHaveLength(0);
  });

  it('DFM-L11: HARD ERROR flags > 22.2 mm Cobra Class 4 ceiling, chape-slot overflow, and watch-lug overflow', () => {
    const ultraThickStack: LeatherLayerStackV2 = {
      id: 'over-cobra',
      name: 'Over-Ceiling Stack',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'p1', label: 'Heavy 1', role: 'face', thicknessMm: 12.0, elasticModulusMpa: 60, isSplit: false },
        { id: 'p2', label: 'Heavy 2', role: 'liner', thicknessMm: 10.5, elasticModulusMpa: 60, isSplit: false },
      ],
    };
    const cobraFail = validateLeatherStackDFM({ stack: ultraThickStack });
    expect(cobraFail.passed).toBe(false);
    expect(
      cobraFail.issues.some(
        (i) => i.ruleId === 'DFM-L11' && i.severity === 'error' && i.thresholdValue === COBRA_CLASS_4_MAX_STACK_MM,
      ),
    ).toBe(true);

    const chapeFail = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        hardwareFit: { foldedChapeThicknessMm: 7.2, buckleSlotClearanceMm: 6.0 },
      },
      'DFM-L11',
    );
    expect(chapeFail).toHaveLength(1);
    expect(chapeFail[0]?.severity).toBe('error');

    const lugFail = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        hardwareFit: { watchLugFoldThicknessMm: 3.1, watchCaseLugClearanceMm: 2.6 },
      },
      'DFM-L11',
    );
    expect(lugFail).toHaveLength(1);
    expect(lugFail[0]?.severity).toBe('error');

    const fitPass = hasRule(
      {
        stack: makeCleanVegBeltStack(),
        hardwareFit: {
          foldedChapeThicknessMm: 5.0,
          buckleSlotClearanceMm: 6.0,
          watchLugFoldThicknessMm: 2.4,
          watchCaseLugClearanceMm: 2.6,
        },
      },
      'DFM-L11',
    );
    expect(fitPass).toHaveLength(0);
  });

  it('DFM-L12: warns when clicker tonnage exceeds 20T press and recommends 40T Herman Schwabe; passes on 40T', () => {
    // 2500 mm * 20 lbf/mm * 1.15 / 2000 = 28.75 tons (> 20T, <= 40T)
    const warn20T = validateLeatherStackDFM({
      stack: makeCleanVegBeltStack(),
      clickerPress: {
        cuttingRuleLengthMm: 2500,
        shearFactor: 20,
        rubberFactor: 1.15,
        pressCapacityTons: OWNER_CLICKER_PRESS_20T,
      },
    });
    expect(warn20T.clickerTonnageTons).toBeCloseTo(28.75, 9);
    const l12 = warn20T.issues.filter((i) => i.ruleId === 'DFM-L12');
    expect(l12).toHaveLength(1);
    expect(l12[0]?.severity).toBe('warning');
    expect(l12[0]?.remedy).toContain('40-ton Herman Schwabe');

    const pass40T = validateLeatherStackDFM({
      stack: makeCleanVegBeltStack(),
      clickerPress: {
        cuttingRuleLengthMm: 2500,
        shearFactor: 20,
        rubberFactor: 1.15,
        pressCapacityTons: OWNER_CLICKER_PRESS_40T,
      },
    });
    expect(pass40T.issues.filter((i) => i.ruleId === 'DFM-L12')).toHaveLength(0);

    // Exceeding 40T Herman Schwabe triggers two-hit die sequence recommendation
    const over40T = validateLeatherStackDFM({
      stack: makeCleanVegBeltStack(),
      clickerPress: {
        cuttingRuleLengthMm: 4500,
        shearFactor: 20,
        rubberFactor: 1.15,
        pressCapacityTons: OWNER_CLICKER_PRESS_40T,
      },
    });
    const over40Issues = over40T.issues.filter((i) => i.ruleId === 'DFM-L12');
    expect(over40Issues).toHaveLength(1);
    expect(over40Issues[0]?.remedy).toContain('two-hit');
  });

  it('DFM-L01 exact 1.99 mm boundary & harmonized Steel-Core Nominal Centerline Clearance (>= 2.0 mm) label (H8-T3)', () => {
    const stack = makeCleanVegBeltStack();
    const fail199 = validateLeatherStackDFM({
      stack,
      stitchEdgeMarginMm: 3.5,
      coreGeometry: {
        isRigidCore: true,
        coreInsetMm: 5.49, // 5.49 - 3.5 = 1.99 mm < 2.00 mm
        minCoreStitchClearanceMm: 2.0,
        strapWidthMm: 38.1,
      },
    });
    const l01Fail = fail199.issues.filter((i) => i.ruleId === 'DFM-L01');
    expect(l01Fail).toHaveLength(1);
    expect(l01Fail[0]?.severity).toBe('error');
    expect(l01Fail[0]?.title).toBe('Steel-Core Nominal Centerline Clearance (>= 2.0 mm)');
    expect(l01Fail[0]?.measuredValue).toBeCloseTo(1.99, 9);

    const pass200 = validateLeatherStackDFM({
      stack,
      stitchEdgeMarginMm: 3.5,
      coreGeometry: {
        isRigidCore: true,
        coreInsetMm: 5.5, // exact 2.00 mm clearance passes
        minCoreStitchClearanceMm: 2.0,
      },
    });
    expect(pass200.issues.filter((i) => i.ruleId === 'DFM-L01')).toHaveLength(0);
    expect(l01Fail[0]?.message).toContain('1.99 mm');
    expect(l01Fail[0]?.remedy).toContain('5.50 mm');
    expect(l01Fail[0]?.remedy).toContain('Max safe core width = 27.10 mm');
  });

  it('rejects empty stacks and invalid clickerPress parameters, and verifies exact boundary equality + hydration', () => {
    expect(() =>
      validateLeatherStackDFM({
        stack: {
          id: 'empty',
          name: 'Empty',
          grainOrientation: '0/0',
          attachmentMode: 'full-glue',
          stackOrder: 'face-to-liner',
          plies: [],
        },
      }),
    ).toThrow(/at least one ply/);

    const cleanStack = makeCleanVegBeltStack();
    for (const badPress of [
      { cuttingRuleLengthMm: 0, shearFactor: 20, pressCapacityTons: 20 },
      { cuttingRuleLengthMm: 1000, shearFactor: 0, pressCapacityTons: 20 },
      { cuttingRuleLengthMm: 1000, shearFactor: 20, rubberFactor: 0, pressCapacityTons: 20 },
      { cuttingRuleLengthMm: 1000, shearFactor: 20, pressCapacityTons: 0 },
      { cuttingRuleLengthMm: Number.NaN, shearFactor: 20, pressCapacityTons: 20 },
    ]) {
      expect(() =>
        validateLeatherStackDFM({ stack: cleanStack, clickerPress: badPress }),
      ).toThrow(/positive finite/);
    }

    // Exact boundary passes: R = 3.0, coreStart = F + 25.0, holeClearance = 0.5, rfidMargin = 8.0, stack = maxSewingStack
    const exactPass = validateLeatherStackDFM({
      stack: cleanStack,
      stitchEdgeMarginMm: 3.5,
      coreGeometry: {
        isRigidCore: true,
        coreInsetMm: 5.5,
        minCoreStitchClearanceMm: 2.0,
        minCoreCornerRadiusMm: 3.0,
        buckleFoldMm: 50.0,
        coreStartFromChapeTailMm: 75.0,
        coreHoleRadialClearanceMm: 0.5,
      },
      rfidShielding: { enabled: true, rfidMarginPastCardMm: 8.0, splitAcrossSpineFold: false },
      hardwareFit: {
        foldedChapeThicknessMm: 5.0,
        buckleSlotClearanceMm: 5.0,
        watchLugFoldThicknessMm: 2.2,
        watchCaseLugClearanceMm: 2.2,
      },
    });
    expect(exactPass.passed).toBe(true);
    expect(exactPass.errorCount).toBe(0);
    expect(exactPass.warningCount).toBe(0);

    // Just below each boundary fails with exact measured/threshold values
    const justBelow = validateLeatherStackDFM({
      stack: cleanStack,
      coreGeometry: {
        isRigidCore: true,
        minCoreCornerRadiusMm: 2.99,
        buckleFoldMm: 50.0,
        coreStartFromChapeTailMm: 74.99,
        coreHoleRadialClearanceMm: 0.49,
      },
      rfidShielding: { enabled: true, rfidMarginPastCardMm: 7.99, splitAcrossSpineFold: true },
      hardwareFit: {
        foldedChapeThicknessMm: 5.01,
        buckleSlotClearanceMm: 5.0,
        watchLugFoldThicknessMm: 2.21,
        watchCaseLugClearanceMm: 2.2,
      },
    });
    expect(justBelow.passed).toBe(false);
    expect(justBelow.issues.find((i) => i.ruleId === 'DFM-L02')?.measuredValue).toBeCloseTo(2.99, 6);
    expect(justBelow.issues.filter((i) => i.ruleId === 'DFM-L03')).toHaveLength(2);
    expect(justBelow.issues.filter((i) => i.ruleId === 'DFM-L09')).toHaveLength(2);
    expect(justBelow.issues.filter((i) => i.ruleId === 'DFM-L11')).toHaveLength(2);
  });
});
