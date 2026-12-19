import { describe, expect, it } from 'vitest';
import {
  BEARING_CATALOG_PRESETS,
  BEARING_CONTAMINATION_PRESETS,
  BEARING_LUBRICANT_CATALOG,
  BearingBenchError,
  buildBearingLifeOverlay3D,
  buildBearingLifeSchematic2D,
  computeIso281LifeFactorAIso,
  computeIso281ReferenceViscosityNu1,
  computeIso281ReliabilityFactorA1,
  computeWaltherViscosityMm2PerS,
  evaluateBearingLifeIso281,
  type BearingLifeIso281Input,
  type BearingPresetId,
  type BearingSchematicGeometry2D,
} from '../../src/bearings/bearing-life-iso281.js';

function expectRelClose(actual: number, expected: number, relTol = 1e-5): void {
  const scale = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected) / scale).toBeLessThanOrEqual(relTol);
}

function computeSchematicBounds(geom: BearingSchematicGeometry2D): {
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
} {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const poly of [...geom.cutPolylines, ...geom.penPolylines, ...geom.constrPolylines]) {
    for (const [x, y] of poly.points) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  for (const c of geom.penCircles) {
    minX = Math.min(minX, c.center[0] - c.radiusMm);
    maxX = Math.max(maxX, c.center[0] + c.radiusMm);
    minY = Math.min(minY, c.center[1] - c.radiusMm);
    maxY = Math.max(maxY, c.center[1] + c.radiusMm);
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

const BASE_B1: BearingLifeIso281Input = {
  bearingId: '7008-C-15deg',
  radialLoadN: 2200,
  axialLoadN: 800,
  speedRpm: 6000,
  lubricantId: 'iso-vg-32',
  operatingTempC: 65,
  lubricationMethod: 'oil',
  contaminationClass: 'normal-cleanliness',
  reliabilityPct: 90,
  targetLifeHours: 10000,
};

describe('Wave 35 EQ-ASSY-010: ISO 281:2007 Bearing Fatigue Life, Lubrication & Speed Envelope', () => {
  it('locks frozen static catalogs, non-empty labels, axialLoadCapable flags, and exact Hamilton Rec. #1 CN clearances', () => {
    expect(Object.isFrozen(BEARING_CATALOG_PRESETS)).toBe(true);
    expect(Object.isFrozen(BEARING_LUBRICANT_CATALOG)).toBe(true);
    expect(Object.isFrozen(BEARING_CONTAMINATION_PRESETS)).toBe(true);

    const expectedCn: Readonly<Record<BearingPresetId, number>> = {
      '6204-2RS': 0.012,
      '6008': 0.018,
      '7206-B-40deg': 0.015,
      '7008-C-15deg': 0.018,
      '30206': 0.025,
      'NU206': 0.030,
    };
    for (const [id, cn] of Object.entries(expectedCn) as [BearingPresetId, number][]) {
      const spec = BEARING_CATALOG_PRESETS[id];
      expect(Object.isFrozen(spec)).toBe(true);
      expect(spec.label.length).toBeGreaterThan(5);
      expect(spec.defaultRadialClearanceCNMm).toBe(cn);
      expect(spec.axialLoadCapable).toBe(id !== 'NU206');
      expect(spec.sourceTag).toBe('reference-default');
      expect(JSON.parse(JSON.stringify(spec))).toEqual(spec);
    }
    for (const lube of Object.values(BEARING_LUBRICANT_CATALOG)) {
      expect(Object.isFrozen(lube)).toBe(true);
      expect(lube.label.length).toBeGreaterThan(5);
      expect(lube.sourceTag).toBe('reference-default');
    }
    for (const contam of Object.values(BEARING_CONTAMINATION_PRESETS)) {
      expect(Object.isFrozen(contam)).toBe(true);
      expect(contam.label.length).toBeGreaterThan(5);
      expect(contam.sourceTag).toBe('reference-default');
    }
  });

  it('matches all 9 continuous Weibull reliability checkpoints a1(R) to <= 1e-8', () => {
    const checkpoints: readonly (readonly [number, number])[] = [
      [90, 1.000000000],
      [95, 0.637911663],
      [96, 0.554895105],
      [97, 0.465353059],
      [98, 0.365896438],
      [99, 0.248331668],
      [99.5, 0.174731751],
      [99.9, 0.092600677],
      [99.95, 0.076832270],
    ];
    for (const [r, expected] of checkpoints) {
      expect(Math.abs(computeIso281ReliabilityFactorA1(r) - expected)).toBeLessThanOrEqual(1e-8);
    }
  });

  it('verifies Walther viscosity (incl. -50 & 250 C bounds), nu1 (<1000 vs >=1000), and all 3 a_ISO regimes + exact boundaries', () => {
    expectRelClose(computeWaltherViscosityMm2PerS(32.0, 5.4, 40), 32.0, 1e-12);
    expectRelClose(computeWaltherViscosityMm2PerS(32.0, 5.4, 100), 5.4, 1e-12);
    expectRelClose(computeWaltherViscosityMm2PerS(32.0, 5.4, 65), 12.971533, 1e-6);
    expect(computeWaltherViscosityMm2PerS(32.0, 5.4, -50)).toBeGreaterThan(32.0);
    expect(computeWaltherViscosityMm2PerS(32.0, 5.4, 250)).toBeGreaterThan(0);

    const nu1Low = computeIso281ReferenceViscosityNu1(54.0, 150);
    expectRelClose(nu1Low, 95.688531, 1e-6);
    const nu1Boundary = computeIso281ReferenceViscosityNu1(54.0, 1000);
    expectRelClose(nu1Boundary, 4500 * Math.pow(1000, -0.5) * Math.pow(54, -0.5), 1e-12);
    expect(computeIso281ReferenceViscosityNu1(54.0, 999)).toBeGreaterThan(nu1Boundary);

    // Exact regime checks for ball & roller at k=0.2, k=0.4, k=0.6, k=1.0, k=2.0
    const b02 = computeIso281LifeFactorAIso('radial-ball', 0.2, 0.15);
    const b04 = computeIso281LifeFactorAIso('radial-ball', 0.4, 0.15);
    const b06 = computeIso281LifeFactorAIso('radial-ball', 0.6, 0.15);
    const b10 = computeIso281LifeFactorAIso('radial-ball', 1.0, 0.15);
    const b20 = computeIso281LifeFactorAIso('radial-ball', 2.0, 0.15);
    expect(b04).toBeGreaterThan(b02);
    expect(b06).toBeGreaterThan(b04);
    expect(b10).toBeGreaterThan(b06);
    expect(b20).toBeGreaterThan(b10);
    expectRelClose(b04, 0.1 * Math.pow(1 - Math.pow(2.5671 - 1.9987 * Math.pow(0.4, -0.19087), 0.83) * Math.pow(0.15, 1 / 3), -9.3), 1e-12);
    expectRelClose(b10, 0.1 * Math.pow(1 - Math.pow(2.5671 - 1.9987, 0.83) * Math.pow(0.15, 1 / 3), -9.3), 1e-12);
    expect(computeIso281LifeFactorAIso('radial-ball', 0.01, 0.1)).toBeCloseTo(computeIso281LifeFactorAIso('radial-ball', 0.1, 0.1), 12);
    expect(computeIso281LifeFactorAIso('radial-ball', 10.0, 0.1)).toBeCloseTo(computeIso281LifeFactorAIso('radial-ball', 4.0, 0.1), 12);
    // Exact u === 1.0 boundary for ball & roller -> 50.0 (not Infinity!)
    const ballU1Ec = Math.pow(1 / Math.pow(2.5671 - 1.9987, 0.83), 3);
    expect(computeIso281LifeFactorAIso('radial-ball', 1.0, ballU1Ec)).toBe(50.0);
    expect(computeIso281LifeFactorAIso('radial-ball', 0.1, 0.0)).toBe(0.1);

    const r02 = computeIso281LifeFactorAIso('radial-roller', 0.2, 0.2);
    const r04 = computeIso281LifeFactorAIso('radial-roller', 0.4, 0.2);
    const r06 = computeIso281LifeFactorAIso('radial-roller', 0.6, 0.2);
    const r10 = computeIso281LifeFactorAIso('radial-roller', 1.0, 0.2);
    const r20 = computeIso281LifeFactorAIso('radial-roller', 2.0, 0.2);
    expect(r04).toBeGreaterThan(r02);
    expect(r06).toBeGreaterThan(r04);
    expect(r10).toBeGreaterThan(r06);
    expect(r20).toBeGreaterThan(r10);
    expectRelClose(r02, 0.1 * Math.pow(1 - (1.5859 - 1.3993 * Math.pow(0.2, -0.054381)) * Math.pow(0.2, 0.4), -9.185), 1e-12);
    expectRelClose(r04, 0.1 * Math.pow(1 - (1.5859 - 1.2348 * Math.pow(0.4, -0.19087)) * Math.pow(0.2, 0.4), -9.185), 1e-12);
    expectRelClose(r06, 0.1 * Math.pow(1 - (1.5859 - 1.2348 * Math.pow(0.6, -0.19087)) * Math.pow(0.2, 0.4), -9.185), 1e-12);
    expectRelClose(r10, 0.1 * Math.pow(1 - (1.5859 - 1.2348) * Math.pow(0.2, 0.4), -9.185), 1e-12);
    const rollerU1Ec = Math.pow(1 / (1.5859 - 1.2348), 2.5);
    expect(computeIso281LifeFactorAIso('radial-roller', 1.0, rollerU1Ec)).toBe(50.0);
    expect(computeIso281LifeFactorAIso('radial-roller', 0.1, 0.0)).toBe(0.1);
  });

  it('matches all 12 canonical IEEE-754 M1 fixtures (BaseB1..Trap B3c) to <= 1e-6', () => {
    const b1 = evaluateBearingLifeIso281(BASE_B1);
    expect(b1.passed).toBe(true);
    expect(b1.sourceTag).toBe('reference-default');
    expect(b1.warnings).toEqual([]);
    expect(b1.lifeExponentP).toBe(3);
    expectRelClose(b1.equivalentDynamicLoadPN, 2200.0, 1e-9);
    expectRelClose(b1.basicRatingLifeL10hHours, 2347.5749, 1e-6);
    expectRelClose(b1.modifiedRatingLifeLnmMrev, b1.reliabilityFactorA1 * b1.lifeModificationFactorAIso * b1.basicRatingLifeL10Mrev, 1e-12);
    expectRelClose(b1.operatingViscosityNuMm2PerS, 12.971533, 1e-6);
    expectRelClose(b1.referenceViscosityNu1Mm2PerS, 7.905694, 1e-6);
    expectRelClose(b1.viscosityRatioKappaRaw, 1.640784, 1e-6);
    expectRelClose(b1.viscosityRatioKappaEff, 1.640784, 1e-6);
    expectRelClose(b1.lifeModificationFactorAIso, 9.609473, 1e-6);
    expectRelClose(b1.modifiedRatingLifeLnmhHours, 22558.9580, 1e-6);
    expectRelClose(b1.staticSafetyFactorS0, 7.090909, 1e-6);
    expectRelClose(b1.speedRatio, 0.230769, 1e-5);
    expect(b1.dmNFactorMmRpm).toBe(54 * 6000);
    expect(b1.minRadialLoadN).toBe(208);

    const b1Roller = evaluateBearingLifeIso281({
      bearingId: '30206', radialLoadN: 4500, axialLoadN: 1200, speedRpm: 1200,
      lubricantId: 'iso-vg-68', operatingTempC: 65, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 95, targetLifeHours: 20000,
    });
    expect(b1Roller.passed).toBe(true);
    expectRelClose(b1Roller.lifeExponentP, 10 / 3, 1e-12);
    expectRelClose(b1Roller.equivalentDynamicLoadPN, 4500.0, 1e-9);
    expectRelClose(b1Roller.basicRatingLifeL10hHours, 25516.2451, 1e-6);
    expectRelClose(b1Roller.reliabilityFactorA1, 0.637912, 1e-5);
    expectRelClose(b1Roller.modifiedRatingLifeLnmMrev, b1Roller.reliabilityFactorA1 * b1Roller.lifeModificationFactorAIso * b1Roller.basicRatingLifeL10Mrev, 1e-12);
    expectRelClose(b1Roller.operatingViscosityNuMm2PerS, 23.880627, 1e-6);
    expectRelClose(b1Roller.referenceViscosityNu1Mm2PerS, 19.153272, 1e-6);
    expectRelClose(b1Roller.viscosityRatioKappaRaw, 1.246817, 1e-6);
    expectRelClose(b1Roller.lifeModificationFactorAIso, 3.017798, 1e-6);
    expectRelClose(b1Roller.modifiedRatingLifeLnmhHours, 49121.0325, 1e-6);
    expectRelClose(b1Roller.staticSafetyFactorS0, 9.777778, 1e-6);
    expectRelClose(b1Roller.speedRatio, 0.109091, 1e-5);
    expect(b1Roller.minRadialLoadN).toBe(858);

    const b1Cal = evaluateBearingLifeIso281({ ...BASE_B1, measuredViscosityMm2PerS: 24.0 });
    expect(b1Cal.passed).toBe(true);
    expect(b1Cal.sourceTag).toBe('owner-measured');
    expectRelClose(b1Cal.operatingViscosityNuMm2PerS, 24.0, 1e-12);
    expectRelClose(b1Cal.viscosityRatioKappaRaw, 3.035787, 1e-6);
    expectRelClose(b1Cal.lifeModificationFactorAIso, 18.486123, 1e-6);
    expectRelClose(b1Cal.modifiedRatingLifeLnmhHours, 43397.5589, 1e-6);

    const b1a = evaluateBearingLifeIso281({
      bearingId: '6008', radialLoadN: 1800, axialLoadN: 200, speedRpm: 150,
      lubricantId: 'lithium-spindle-grease', operatingTempC: 110,
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 10000,
    });
    expect(b1a.passed).toBe(false);
    expect(b1a.lubricationStatus).toBe('starved-boundary-fail');
    expect(b1a.warnings.some((w) => w.includes('Starved boundary'))).toBe(true);
    expect(b1a.warnings.some((w) => w.includes('< 25% margin'))).toBe(true);
    expectRelClose(b1a.basicRatingLifeL10hHours, 107448.4073, 1e-6);
    expectRelClose(b1a.operatingViscosityNuMm2PerS, 3.859236, 1e-6);
    expectRelClose(b1a.referenceViscosityNu1Mm2PerS, 95.688531, 1e-6);
    expectRelClose(b1a.viscosityRatioKappaRaw, 0.040331, 1e-5);
    expect(b1a.viscosityRatioKappaEff).toBe(0.1);
    expectRelClose(b1a.lifeModificationFactorAIso, 0.100193, 1e-5);
    expectRelClose(b1a.modifiedRatingLifeLnmhHours, 10765.5432, 1e-6);
    expect(b1a.lifeStatus).toBe('life-marginal-warn');

    const b1b = evaluateBearingLifeIso281({
      bearingId: '6204-2RS', radialLoadN: 1800, axialLoadN: 0, speedRpm: 1800,
      lubricantId: 'iso-vg-32', operatingTempC: 85, lubricationMethod: 'oil',
      contaminationClass: 'severe-contamination', reliabilityPct: 95, targetLifeHours: 10000,
    });
    expect(b1b.passed).toBe(false);
    expect(b1b.lifeStatus).toBe('life-below-target-fail');
    expect(b1b.lubricationStatus).toBe('mixed-film-warn');
    expect(b1b.warnings.some((w) => w.includes('Sub-full EHD film'))).toBe(true);
    expect(b1b.warnings.some((w) => w.includes('below target'))).toBe(true);
    expectRelClose(b1b.basicRatingLifeL10hHours, 3906.25, 1e-9);
    expectRelClose(b1b.viscosityRatioKappaRaw, 0.411340, 1e-5);
    expectRelClose(b1b.lifeModificationFactorAIso, 0.187553, 1e-5);
    expectRelClose(b1b.modifiedRatingLifeLnmhHours, 467.3525, 1e-6);

    const b1c = evaluateBearingLifeIso281({
      bearingId: '6204-2RS', radialLoadN: 1800, axialLoadN: 0, speedRpm: 1800,
      lubricantId: 'iso-vg-68', operatingTempC: 55, lubricationMethod: 'oil',
      contaminationClass: 'high-cleanliness', reliabilityPct: 95, targetLifeHours: 10000,
    });
    expect(b1c.passed).toBe(true);
    expectRelClose(b1c.viscosityRatioKappaRaw, 1.899887, 1e-6);
    expectRelClose(b1c.lifeModificationFactorAIso, 5.726553, 1e-6);
    expectRelClose(b1c.modifiedRatingLifeLnmhHours, 14269.6677, 1e-6);
    expect(b1c.modifiedRatingLifeLnmhHours / b1b.modifiedRatingLifeLnmhHours).toBeGreaterThan(30.5);

    const b2a = evaluateBearingLifeIso281({
      bearingId: '6204-2RS', radialLoadN: 7200, axialLoadN: 1200, speedRpm: 600,
      lubricantId: 'iso-vg-68', operatingTempC: 50, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 1000,
    });
    expect(b2a.passed).toBe(false);
    expect(b2a.staticSafetyStatus).toBe('brinelling-fail');
    expect(b2a.warnings.some((w) => w.includes('Static brinelling'))).toBe(true);
    expectRelClose(b2a.staticSafetyFactorS0, 0.909722, 1e-6);
    expectRelClose(b2a.modifiedRatingLifeLnmhHours, 119.7503, 1e-6);

    const b2b = evaluateBearingLifeIso281({
      bearingId: 'NU206', radialLoadN: 4000, axialLoadN: 500, speedRpm: 1500,
      lubricantId: 'iso-vg-68', operatingTempC: 60, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 20000,
    });
    expect(b2b.passed).toBe(false);
    expect(b2b.axialCapacityStatus).toBe('non-locating-axial-fail');
    expect(b2b.warnings.some((w) => w.includes('Non-locating bearing'))).toBe(true);
    expectRelClose(b2b.equivalentDynamicLoadPN, 4000.0, 1e-9);
    expectRelClose(b2b.modifiedRatingLifeLnmhHours, 148971.4383, 1e-6);
    expectRelClose(b2b.staticSafetyFactorS0, 9.125, 1e-9);

    const b2c = evaluateBearingLifeIso281({
      bearingId: '6204-2RS', radialLoadN: 1200, axialLoadN: 1500, speedRpm: 1800,
      lubricantId: 'iso-vg-68', operatingTempC: 55, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 15000,
    });
    expect(b2c.passed).toBe(false);
    expect(b2c.lifeStatus).toBe('life-below-target-fail');
    expectRelClose(b2c.equivalentDynamicLoadPN, 3657.0, 1e-9);
    expectRelClose(b2c.basicRatingLifeL10hHours, 465.8034, 1e-6);
    expectRelClose(b2c.lifeModificationFactorAIso, 1.509788, 1e-6);
    expectRelClose(b2c.modifiedRatingLifeLnmhHours, 703.2642, 1e-6);
    expectRelClose(b2c.staticSafetyFactorS0, 4.455782, 1e-6);

    const b3a = evaluateBearingLifeIso281({
      bearingId: '7008-C-15deg', radialLoadN: 900, axialLoadN: 300, speedRpm: 20000,
      lubricantId: 'lithium-spindle-grease', operatingTempC: 60,
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 10000,
    });
    expect(b3a.passed).toBe(false);
    expect(b3a.speedStatus).toBe('overspeed-fail');
    expect(b3a.warnings.some((w) => w.includes('Bearing overspeed'))).toBe(true);
    expect(b3a.lifeModificationFactorAIso).toBe(50.0);
    expectRelClose(b3a.speedRatio, 1.111111, 1e-6);
    expectRelClose(b3a.modifiedRatingLifeLnmhHours, 514341.1065, 1e-6);

    const b3b = evaluateBearingLifeIso281({
      bearingId: '7008-C-15deg', radialLoadN: 80, axialLoadN: 50, speedRpm: 12000,
      lubricantId: 'iso-vg-32', operatingTempC: 50, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 10000,
    });
    expect(b3b.passed).toBe(false);
    expect(b3b.skidStatus).toBe('skidding-risk-fail');
    expect(b3b.warnings.some((w) => w.includes('skidding risk'))).toBe(true);
    expectRelClose(b3b.equivalentDynamicLoadPN, 99.2, 1e-9);
    expect(b3b.lifeModificationFactorAIso).toBe(50.0);
    expectRelClose(b3b.speedRatio, 0.461538, 1e-5);
    expectRelClose(b3b.minLoadRatio, 80 / 208, 1e-9);

    const b3c = evaluateBearingLifeIso281({
      bearingId: '7008-C-15deg', radialLoadN: 900, axialLoadN: 300, speedRpm: 20000,
      lubricantId: 'iso-vg-32', operatingTempC: 50, lubricationMethod: 'oil',
      contaminationClass: 'normal-cleanliness', reliabilityPct: 90, targetLifeHours: 10000,
    });
    expect(b3c.passed).toBe(true);
    expect(b3c.speedStatus).toBe('ok');
    expect(b3c.viscosityRatioKappaEff).toBe(4.0);
    expectRelClose(b3c.viscosityRatioKappaRaw, 4.964360, 1e-6);
    expectRelClose(b3c.speedRatio, 0.769231, 1e-6);
  });

  it('covers pure-axial Fr===0 guard, exact boundary thresholds, all warn messages & individual owner-measured flips', () => {
    const pureAxial = evaluateBearingLifeIso281({
      bearingId: '7008-C-15deg', radialLoadN: 0, axialLoadN: 1000, speedRpm: 1500,
      lubricantId: 'iso-vg-32', operatingTempC: 60,
    });
    expectRelClose(pureAxial.equivalentDynamicLoadPN, 1280.0, 1e-9);
    expect(pureAxial.skidStatus).toBe('light-load-warn');
    expect(pureAxial.warnings.some((w) => w.includes('Light radial load'))).toBe(true);
    expect(pureAxial.reliabilityPct).toBe(90);
    expect(pureAxial.targetLifeHours).toBe(10000);
    expect(pureAxial.contaminationFactorEc).toBe(0.6);

    // Exact boundary values for every status ladder
    const nu1Base = computeIso281ReferenceViscosityNu1(54.0, 6000);
    const eqK01 = evaluateBearingLifeIso281({ ...BASE_B1, measuredViscosityMm2PerS: 0.1 * nu1Base, targetLifeHours: 1 });
    expect(eqK01.lubricationStatus).toBe('boundary-film-warn');
    const eqK04 = evaluateBearingLifeIso281({ ...BASE_B1, measuredViscosityMm2PerS: 0.4 * nu1Base, targetLifeHours: 1 });
    expect(eqK04.lubricationStatus).toBe('mixed-film-warn');
    const eqK10 = evaluateBearingLifeIso281({ ...BASE_B1, measuredViscosityMm2PerS: 1.0 * nu1Base, targetLifeHours: 1 });
    expect(eqK10.lubricationStatus).toBe('ok');

    // Exact Fa/Fr === e -> P = Fr (not X*Fr + Y*Fa)
    const eqE = evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 1000, axialLoadN: 440 });
    expect(eqE.equivalentDynamicLoadPN).toBe(1000);

    // Exact S0 = 1.0 (low-static-margin-warn, not brinelling) & S0 = 1.5 (ok)
    const eqS10 = evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 15600, axialLoadN: 0, targetLifeHours: 0.1 });
    expect(eqS10.staticSafetyStatus).toBe('low-static-margin-warn');
    expect(eqS10.warnings.some((w) => w.includes('Low static safety margin'))).toBe(true);
    const eqS15 = evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 10400, axialLoadN: 0, targetLifeHours: 0.1 });
    expect(eqS15.staticSafetyStatus).toBe('ok');

    // Exact speedRatio = 1.0 (near-speed-limit-warn) & 0.85 (ok) & 0.30 (light-load-warn when Fr < FrMin)
    const eqSp10 = evaluateBearingLifeIso281({ ...BASE_B1, speedRpm: 26000, targetLifeHours: 1 });
    expect(eqSp10.speedStatus).toBe('near-speed-limit-warn');
    expect(eqSp10.warnings.some((w) => w.includes('Near limiting speed'))).toBe(true);
    const eqSp085 = evaluateBearingLifeIso281({ ...BASE_B1, speedRpm: 22100, targetLifeHours: 1 });
    expect(eqSp085.speedStatus).toBe('ok');
    const eqSp030 = evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 100, axialLoadN: 0, speedRpm: 7800, targetLifeHours: 1 });
    expect(eqSp030.skidStatus).toBe('light-load-warn');
    const eqMinLoad = evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 208, axialLoadN: 0, speedRpm: 12000, targetLifeHours: 1 });
    expect(eqMinLoad.skidStatus).toBe('ok');

    // Exact lifeStatus boundaries: Lnmh === targetLifeHours (marginal) & Lnmh === 1.25 * targetLifeHours (ok)
    const baseRes = evaluateBearingLifeIso281(BASE_B1);
    expect(evaluateBearingLifeIso281({ ...BASE_B1, targetLifeHours: baseRes.modifiedRatingLifeLnmhHours }).lifeStatus).toBe('life-marginal-warn');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, targetLifeHours: baseRes.modifiedRatingLifeLnmhHours / 1.25 }).lifeStatus).toBe('ok');

    // NU206 with Fa === 0 -> ok axialCapacityStatus
    const nuOk = evaluateBearingLifeIso281({
      bearingId: 'NU206', radialLoadN: 4000, axialLoadN: 0, speedRpm: 1500,
      lubricantId: 'iso-vg-68', operatingTempC: 60,
    });
    expect(nuOk.axialCapacityStatus).toBe('ok');
    expect(nuOk.passed).toBe(true);

    // Individual customBearing & contamination overrides (including exact ec=0 and ec=1.0)
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customContaminationFactorEc: 0 }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customContaminationFactorEc: 1.0 }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { dynamicRatingCN: 22000 } }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { staticRatingC0N: 16500 } }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { fatigueLimitCuN: 700 } }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, lubricationMethod: 'grease', customBearing: { limitingSpeedGreaseRpm: 17000 } }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { limitingSpeedOilRpm: 28000 } }).sourceTag).toBe('owner-measured');
    expect(evaluateBearingLifeIso281({ ...BASE_B1, customBearing: {} }).sourceTag).toBe('reference-default');
  });

  it('builds exact 1:1 mm 2D schematics (15x68 mm, exact coords/ids/radii/LOA) and exact 3D overlay coordinates', () => {
    const b1Res = evaluateBearingLifeIso281(BASE_B1);
    const geomBall = buildBearingLifeSchematic2D(BASE_B1, b1Res);
    expect(geomBall.title).toContain('7008-C-15deg');
    expect(geomBall.widthMm).toBe(15);
    expect(geomBall.heightMm).toBe(68);
    expect(geomBall.cutPolylines).toHaveLength(1);
    expect(geomBall.cutPolylines[0]?.id).toBe('brg-outer-envelope');
    expect(geomBall.cutPolylines[0]?.closed).toBe(true);
    expect(geomBall.cutPolylines[0]?.points).toEqual([[0, -34], [15, -34], [15, 34], [0, 34]]);
    expect(geomBall.penPolylines.map((p) => p.id)).toEqual([
      'brg-inner-ring-top', 'brg-inner-ring-bot', 'brg-outer-ring-top', 'brg-outer-ring-bot',
    ]);
    // Verify exact inner/outer raceway radii: rIn=20, rOut=34, rIr=24.2, rOr=29.8
    expect(geomBall.penPolylines[0]?.points[2]).toEqual([15, 24.2]);
    expect(geomBall.penPolylines[1]?.points[0]).toEqual([0, -24.2]);
    expect(geomBall.penPolylines[1]?.points[2]).toEqual([15, -20]);
    expect(geomBall.penPolylines[2]?.points[0]).toEqual([0, 29.8]);
    expect(geomBall.penPolylines[3]?.points[0]).toEqual([0, -34]);
    expect(geomBall.penPolylines[3]?.points[2]).toEqual([15, -29.8]);
    expect(geomBall.penCircles).toHaveLength(2);
    expect(geomBall.penCircles[0]?.id).toBe('brg-ball-top');
    expect(geomBall.penCircles[0]?.center).toEqual([7.5, 27]);
    expect(geomBall.penCircles[0]?.radiusMm).toBeCloseTo(2.8, 12);
    expect(geomBall.penCircles[1]?.id).toBe('brg-ball-bot');
    expect(geomBall.penCircles[1]?.center).toEqual([7.5, -27]);
    expect(geomBall.penCircles[1]?.radiusMm).toBeCloseTo(2.8, 12);
    expect(geomBall.constrPolylines.map((p) => p.id)).toEqual([
      'brg-axis', 'brg-pitch-top', 'brg-pitch-bot', 'brg-contact-top', 'brg-contact-bot',
    ]);
    for (const cp of geomBall.constrPolylines) expect(cp.closed).toBe(false);
    expect(geomBall.constrPolylines[0]?.points).toEqual([[0, 0], [15, 0]]);
    expect(geomBall.constrPolylines[1]?.points).toEqual([[0, 27], [15, 27]]);
    expect(geomBall.constrPolylines[2]?.points).toEqual([[0, -27], [15, -27]]);
    const expectedDx = 2.8 * Math.tan((15 * Math.PI) / 180);
    expect(geomBall.constrPolylines[3]?.points[0]?.[0]).toBeCloseTo(7.5 - expectedDx, 10);
    expect(geomBall.constrPolylines[3]?.points[0]?.[1]).toBeCloseTo(27 - 2.8, 10);
    expect(geomBall.constrPolylines[3]?.points[1]?.[0]).toBeCloseTo(7.5 + expectedDx, 10);
    expect(geomBall.constrPolylines[3]?.points[1]?.[1]).toBeCloseTo(27 + 2.8, 10);
    expect(geomBall.constrPolylines[4]?.points[0]?.[0]).toBeCloseTo(7.5 - expectedDx, 10);
    expect(geomBall.constrPolylines[4]?.points[0]?.[1]).toBeCloseTo(-27 + 2.8, 10);
    expect(geomBall.constrPolylines[4]?.points[1]?.[0]).toBeCloseTo(7.5 + expectedDx, 10);
    expect(geomBall.constrPolylines[4]?.points[1]?.[1]).toBeCloseTo(-27 - 2.8, 10);
    const boundsBall = computeSchematicBounds(geomBall);
    expect(Math.abs(boundsBall.width - 15.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boundsBall.height - 68.0)).toBeLessThanOrEqual(1e-9);

    const rollerInput: BearingLifeIso281Input = {
      bearingId: 'NU206', radialLoadN: 4000, axialLoadN: 0, speedRpm: 1500,
      lubricantId: 'iso-vg-68', operatingTempC: 60,
    };
    const rollerRes = evaluateBearingLifeIso281(rollerInput);
    const geomRoller = buildBearingLifeSchematic2D(rollerInput, rollerRes);
    expect(geomRoller.widthMm).toBe(16);
    expect(geomRoller.heightMm).toBe(62);
    expect(geomRoller.penCircles).toHaveLength(0);
    expect(geomRoller.penPolylines[4]?.id).toBe('brg-roller-top');
    expect(geomRoller.penPolylines[5]?.id).toBe('brg-roller-bot');
    expect(geomRoller.penPolylines[5]?.points[0]?.[1]).toBeCloseTo(-26.2, 10);
    expect(geomRoller.penPolylines[5]?.points[2]?.[1]).toBeCloseTo(-19.8, 10);
    expect(geomRoller.constrPolylines).toHaveLength(3);
    const boundsRoller = computeSchematicBounds(geomRoller);
    expect(Math.abs(boundsRoller.width - 16.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boundsRoller.height - 62.0)).toBeLessThanOrEqual(1e-9);

    // 3D overlay exact segment count (5 circles * 24 + 4 * 2 axial ties = 128 segs -> 768 floats) & exact vertex coords
    const ov3d = buildBearingLifeOverlay3D(BASE_B1, b1Res);
    expect(ov3d).toBeInstanceOf(Float32Array);
    expect(ov3d.length).toBe((5 * 24 + 4 * 2) * 6);
    for (let i = 0; i < ov3d.length; i++) expect(Number.isFinite(ov3d[i])).toBe(true);
    // First segment of outer front circle (x=0, r=34): (0,34,0) -> (0, 34*cos(pi/12), 34*sin(pi/12))
    expect(ov3d[0]).toBe(0);
    expect(ov3d[1]).toBeCloseTo(34, 5);
    expect(ov3d[2]).toBeCloseTo(0, 5);
    expect(ov3d[4]).toBeCloseTo(34 * Math.cos(Math.PI / 12), 5);
    expect(ov3d[5]).toBeCloseTo(34 * Math.sin(Math.PI / 12), 5);
    // Back outer circle starts at 24*6=144 (x=15), inner front at 48*6=288 (r=20), inner back at 72*6=432, pitch at 96*6=576 (x=7.5, r=27)
    expect(ov3d[144]).toBe(15);
    expect(ov3d[289]).toBeCloseTo(20, 5);
    expect(ov3d[432]).toBe(15);
    expect(ov3d[576]).toBe(7.5);
    expect(ov3d[577]).toBeCloseTo(27, 5);
    // Axial ties start at 120*6=720: i=0 (a=0 -> cy=1,cz=0), i=1 (a=pi/2 -> cy=0,cz=1)
    expect(ov3d[720]).toBe(0);
    expect(ov3d[721]).toBeCloseTo(34, 5);
    expect(ov3d[723]).toBe(15);
    expect(ov3d[727]).toBeCloseTo(20, 5);
    expect(ov3d[734]).toBeCloseTo(34, 5);
    expect(ov3d[737]).toBeCloseTo(34, 5);
    expect(ov3d[740]).toBeCloseTo(20, 5);
    expect(ov3d[743]).toBeCloseTo(20, 5);
  });

  it('throws BearingBenchError with exact codes and messages on invalid inputs and singularities', () => {
    const expectErr = (fn: () => unknown, code: string): void => {
      try {
        fn();
        expect.fail(`Expected BearingBenchError(${code})`);
      } catch (err) {
        expect(err).toBeInstanceOf(BearingBenchError);
        expect(err).toBeInstanceOf(RangeError);
        expect((err as BearingBenchError).name).toBe('BearingBenchError');
        expect((err as BearingBenchError).code).toBe(code);
        expect((err as BearingBenchError).message.length).toBeGreaterThan(5);
      }
    };

    expectErr(() => computeWaltherViscosityMm2PerS(Number.NaN, 5.4, 50), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(32, Number.POSITIVE_INFINITY, 50), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(5, 10, 50), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(0.3, 0.2, 50), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(10, 0.3, 50), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(32, 5.4, -50.1), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeWaltherViscosityMm2PerS(32, 5.4, 250.1), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => computeIso281ReliabilityFactorA1(89.9), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => computeIso281ReliabilityFactorA1(99.96), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => computeIso281ReferenceViscosityNu1(0, 1000), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => computeIso281ReferenceViscosityNu1(50, -1), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => computeIso281LifeFactorAIso('radial-ball', 0, 0.1), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => computeIso281LifeFactorAIso('radial-ball', 1, -0.1), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, bearingId: 'BAD' as BearingPresetId }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, lubricantId: 'bad' as 'iso-vg-32' }), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, contaminationClass: 'bad' as 'normal-cleanliness' }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: 0, axialLoadN: 0 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, radialLoadN: -10 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, axialLoadN: -10 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, speedRpm: 0 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, targetLifeHours: 0 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, bearingId: 'NU206', radialLoadN: 0, axialLoadN: 100 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, measuredViscosityMm2PerS: 0 }), 'INVALID_LUBRICANT_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customContaminationFactorEc: Number.NaN }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customContaminationFactorEc: -0.01 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customContaminationFactorEc: 1.01 }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { dynamicRatingCN: -5 } }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { staticRatingC0N: 0 } }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { fatigueLimitCuN: 0 } }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { limitingSpeedGreaseRpm: 0 } }), 'INVALID_BEARING_LIFE_PARAMS');
    expectErr(() => evaluateBearingLifeIso281({ ...BASE_B1, customBearing: { limitingSpeedOilRpm: 0 } }), 'INVALID_BEARING_LIFE_PARAMS');
  });
});
