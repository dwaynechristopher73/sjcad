import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  BALL_PRELOAD_LIFTOFF_MULTIPLIER,
  BEARING_HOUSING_MATERIAL_CATALOG,
  BEARING_WORKBENCH_PRESETS,
  BearingBenchError,
  ROLLER_PRELOAD_LIFTOFF_MULTIPLIER,
  buildBearingWorkbench,
  buildShaftPreloadOverlay3D,
  buildShaftPreloadSchematic2D,
  computeLameInnerRingExpansionFactor,
  computeLameOuterRingContractionFactor,
  evaluateShaftPreloadThermal,
  renderBearingsBenchMarkdown,
  serializeBearingsBenchJson,
  type BearingHousingMaterialId,
  type BearingSchematicGeometry2D,
  type BearingWorkbenchMode,
  type DuplexBearingArrangement,
  type ShaftPreloadThermalInput,
} from '../../src/bearings/index.js';

const CNC_CODE_RE = /\b(?:G(?:0?[0-9]|[1-9]\d)|M(?:0[0-9]|19|30|48|49|98|99)|M([0-9]))\b/g;

function expectRelClose(actual: number, expected: number, relTol = 2e-5): void {
  const scale = Math.max(1, Math.abs(expected));
  expect(Math.abs(actual - expected) / scale).toBeLessThanOrEqual(relTol);
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function computeSchematicBounds(geom: BearingSchematicGeometry2D): { readonly width: number; readonly height: number } {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const poly of [...geom.cutPolylines, ...geom.penPolylines, ...geom.constrPolylines]) {
    for (const [x, y] of poly.points) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  for (const c of geom.penCircles) {
    minX = Math.min(minX, c.center[0] - c.radiusMm); maxX = Math.max(maxX, c.center[0] + c.radiusMm);
    minY = Math.min(minY, c.center[1] - c.radiusMm); maxY = Math.max(maxY, c.center[1] + c.radiusMm);
  }
  return { width: maxX - minX, height: maxY - minY };
}

const BASE_B2: ShaftPreloadThermalInput = {
  bearingId: '7008-C-15deg',
  arrangement: 'DB',
  bearingSpanMm: 100,
  overhangMm: 40,
  shaftMaterialId: 'steel-52100-4140',
  housingMaterialId: 'steel-52100-4140',
  shaftInterferenceMm: 0.010,
  housingInterferenceMm: 0,
  initialRadialClearanceMm: 0.018,
  ambientTempC: 20,
  innerRingTempC: 50,
  outerRingTempC: 44,
  shaftTempC: 48,
  housingTempC: 44,
  initialPreloadN: 450,
  externalRadialLoadN: 900,
  externalAxialLoadN: 600,
};

describe('Wave 35 EQ-ASSY-011: Duplex Shaft Preload, Lame Press-Fit Clearance & Differential Thermal Growth', () => {
  it('locks frozen material/preset catalogs, non-empty labels, and exact IEEE-754 Hertzian lift-off multipliers', () => {
    expect(Object.isFrozen(BEARING_HOUSING_MATERIAL_CATALOG)).toBe(true);
    expect(Object.isFrozen(BEARING_WORKBENCH_PRESETS)).toBe(true);
    for (const mat of Object.values(BEARING_HOUSING_MATERIAL_CATALOG)) {
      expect(Object.isFrozen(mat)).toBe(true);
      expect(mat.label.length).toBeGreaterThan(5);
      expect(mat.sourceTag).toBe('reference-default');
      expect(mat.label.match(CNC_CODE_RE)).toBeNull();
    }
    expect(BEARING_HOUSING_MATERIAL_CATALOG['cast-iron-gg25'].label).toContain('GG25');
    expect(BALL_PRELOAD_LIFTOFF_MULTIPLIER).toBe(Math.pow(2, 3 / 2));
    expect(ROLLER_PRELOAD_LIFTOFF_MULTIPLIER).toBe(Math.pow(2, 10 / 9));
    expect(BALL_PRELOAD_LIFTOFF_MULTIPLIER).toBeCloseTo(2.8284271247461903, 15);
    expect(ROLLER_PRELOAD_LIFTOFF_MULTIPLIER).toBeCloseTo(2.160119477784612, 15);
  });

  it('matches all 13 canonical IEEE-754 M2 fixtures (BaseB2..Trap B6c) with Hamilton Rec. #1 exact inputs', () => {
    const b2 = evaluateShaftPreloadThermal(BASE_B2);
    expect(b2.passed).toBe(true);
    expect(b2.sourceTag).toBe('reference-default');
    expect(b2.warnings).toEqual([]);
    expectRelClose(b2.effectiveSpreadMm, 129.46, 1e-6);
    expectRelClose(b2.bearingARadialReactionN ?? 0, 1178.0782, 1e-6);
    expectRelClose(b2.bearingBRadialReactionN ?? 0, -278.0782, 1e-6);
    expectRelClose(b2.lameInnerExpansionFactor, 0.826446, 1e-6);
    expectRelClose(b2.lameOuterContractionFactor, 0.763084, 1e-6);
    expectRelClose(b2.operatingRadialClearanceMm * 1000, 6.0095, 1e-5);
    expect(b2.effectiveHousingInterferenceMm).toBe(0);
    expectRelClose(b2.thermalPreloadForceN, 576.8689, 1e-6);
    expectRelClose(b2.preloadLiftoffForceN, 1631.6317, 1e-6);
    expectRelClose(b2.bearingAAxialLoadN, 903.3499, 1e-6);
    expectRelClose(b2.bearingBAxialLoadN, 303.3499, 1e-6);
    expect(Math.abs(b2.bearingAAxialLoadN - b2.bearingBAxialLoadN - 600)).toBeLessThan(1e-12);
    expectRelClose(b2.axialStiffnessNPerMm, 55861.40, 1e-6);

    const b2Df = evaluateShaftPreloadThermal({
      ...BASE_B2, arrangement: 'DF', innerRingTempC: 44, outerRingTempC: 42, shaftTempC: 43, housingTempC: 42,
    });
    expect(b2Df.passed).toBe(true);
    expectRelClose(b2Df.effectiveSpreadMm, 70.54, 1e-6);
    expectRelClose(b2Df.bearingARadialReactionN ?? 0, 1410.3487, 1e-6);
    expectRelClose(b2Df.bearingBRadialReactionN ?? 0, -510.3487, 1e-6);
    expectRelClose(b2Df.operatingRadialClearanceMm * 1000, 8.4935, 1e-5);
    expectRelClose(b2Df.thermalPreloadForceN, 527.6440, 1e-6);
    expectRelClose(b2Df.preloadLiftoffForceN, 1492.4025, 1e-6);
    expectRelClose(b2Df.bearingAAxialLoadN, 856.7038, 1e-6);
    expectRelClose(b2Df.bearingBAxialLoadN, 256.7038, 1e-6);
    expectRelClose(b2Df.axialStiffnessNPerMm, 54044.11, 1e-6);

    const b2Al = evaluateShaftPreloadThermal({
      ...BASE_B2, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: 0.025,
      initialRadialClearanceMm: 0.025, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42,
    });
    expect(b2Al.passed).toBe(true);
    expect(b2Al.thermalPreloadStatus).toBe('thermal-preload-high-warn');
    expect(b2Al.warnings.some((w) => w.includes('Elevated thermal preload'))).toBe(true);
    expectRelClose(b2Al.lameOuterContractionFactor, 0.498319, 1e-6);
    expectRelClose(b2Al.operatingRadialClearanceMm * 1000, 11.4349, 1e-5);
    expectRelClose(b2Al.effectiveHousingInterferenceMm * 1000, 6.8984, 1e-5);
    expectRelClose(b2Al.thermalPreloadForceN, 915.1520, 1e-6);
    expectRelClose(b2Al.preloadLiftoffForceN, 2588.4407, 1e-6);
    expectRelClose(b2Al.bearingAAxialLoadN, 1231.6590, 1e-6);
    expectRelClose(b2Al.bearingBAxialLoadN, 631.6590, 1e-6);
    expectRelClose(b2Al.axialStiffnessNPerMm, 65793.29, 1e-6);

    const b2Cal = evaluateShaftPreloadThermal({
      ...BASE_B2, housingMaterialId: 'cast-iron-gg25', customMaterial: { housingAlphaPerK: 11.0e-6 },
    });
    expect(b2Cal.passed).toBe(true);
    expect(b2Cal.sourceTag).toBe('owner-measured');
    expectRelClose(b2Cal.lameOuterContractionFactor, 0.624375, 1e-6);
    expectRelClose(b2Cal.effectiveHousingInterferenceMm * 1000, 0.8160, 1e-5);
    expectRelClose(b2Cal.operatingRadialClearanceMm * 1000, 5.5000, 1e-5);
    expectRelClose(b2Cal.thermalPreloadForceN, 559.9255, 1e-6);
    expectRelClose(b2Cal.preloadLiftoffForceN, 1583.7086, 1e-6);
    expectRelClose(b2Cal.bearingAAxialLoadN, 887.2397, 1e-6);
    expectRelClose(b2Cal.bearingBAxialLoadN, 287.2397, 1e-6);
    expectRelClose(b2Cal.axialStiffnessNPerMm, 55251.43, 1e-6);

    const b4a = evaluateShaftPreloadThermal({
      bearingId: '6008', arrangement: 'DB', bearingSpanMm: 100, overhangMm: 30,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.024, housingInterferenceMm: 0.012, initialRadialClearanceMm: 0.018,
      ambientTempC: 20, innerRingTempC: 68, outerRingTempC: 50, shaftTempC: 66, housingTempC: 50,
      initialPreloadN: 0, externalRadialLoadN: 1500, externalAxialLoadN: 0,
    });
    expect(b4a.passed).toBe(false);
    expect(b4a.clearanceStatus).toBe('radial-clearance-crush-fail');
    expect(b4a.warnings.some((w) => w.includes('Radial internal clearance crush') && w.includes('-22.17 um'))).toBe(true);
    expect(b4a.radialToAxialShiftMm).toBe(0);
    expect(b4a.thermalPreloadStatus).toBe('not-applicable');
    expect(b4a.liftoffStatus).toBe('not-applicable');
    expectRelClose(b4a.effectiveSpreadMm, 100.0, 1e-9);
    expectRelClose(b4a.bearingARadialReactionN ?? 0, 1950.0, 1e-9);
    expectRelClose(b4a.bearingBRadialReactionN ?? 0, -450.0, 1e-9);
    expectRelClose(b4a.operatingRadialClearanceMm * 1000, -22.1697, 1e-5);
    expect(b4a.thermalPreloadForceN).toBe(0);

    const b4b = evaluateShaftPreloadThermal({
      bearingId: '7008-C-15deg', arrangement: 'DB', bearingSpanMm: 100, overhangMm: 40,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'aluminum-6061-t6',
      shaftInterferenceMm: 0.010, housingInterferenceMm: 0.015, initialRadialClearanceMm: 0.020,
      ambientTempC: 20, innerRingTempC: 80, outerRingTempC: 75, shaftTempC: 78, housingTempC: 75,
      initialPreloadN: 450, externalRadialLoadN: 900, externalAxialLoadN: 400,
    });
    expect(b4b.passed).toBe(false);
    expect(b4b.housingFitStatus).toBe('housing-fit-loss-fail');
    expect(b4b.thermalPreloadStatus).toBe('thermal-seizure-fail');
    expect(b4b.warnings.some((w) => w.includes('Severe housing fit loss') && w.includes('-30.25 um'))).toBe(true);
    expect(b4b.warnings.some((w) => w.includes('Thermal preload seizure risk'))).toBe(true);
    expectRelClose(b4b.operatingRadialClearanceMm * 1000, 8.6305, 1e-5);
    expectRelClose(b4b.effectiveHousingInterferenceMm * 1000, -30.2540, 1e-5);
    expectRelClose(b4b.thermalPreloadForceN, 1720.7288, 1e-6);
    expectRelClose(b4b.preloadLiftoffForceN, 4866.9561, 1e-6);
    expectRelClose(b4b.bearingAAxialLoadN, 1924.6066, 1e-6);
    expectRelClose(b4b.bearingBAxialLoadN, 1524.6066, 1e-6);
    expectRelClose(b4b.axialStiffnessNPerMm, 81641.79, 1e-6);

    const b4c = evaluateShaftPreloadThermal({
      bearingId: '6008', arrangement: 'DB', bearingSpanMm: 100, overhangMm: 30,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.024, housingInterferenceMm: 0.012, initialRadialClearanceMm: 0.042,
      ambientTempC: 20, innerRingTempC: 68, outerRingTempC: 50, shaftTempC: 66, housingTempC: 50,
      initialPreloadN: 0, externalRadialLoadN: 1500, externalAxialLoadN: 0,
    });
    expect(b4c.passed).toBe(true);
    expect(b4c.clearanceStatus).toBe('ok');
    expectRelClose(b4c.operatingRadialClearanceMm * 1000, 1.8303, 2e-5);

    const b5a = evaluateShaftPreloadThermal({
      ...BASE_B2, arrangement: 'DF', bearingSpanMm: 120,
      innerRingTempC: 76, outerRingTempC: 54, shaftTempC: 74, housingTempC: 54, externalAxialLoadN: 400,
    });
    expect(b5a.passed).toBe(false);
    expect(b5a.thermalPreloadStatus).toBe('thermal-seizure-fail');
    expect(b5a.clearanceStatus).toBe('negative-clearance-warn');
    expect(b5a.warnings.some((w) => w.includes('Negative operating radial clearance') && w.includes('-3.93 um'))).toBe(true);
    expectRelClose(b5a.effectiveSpreadMm, 90.54, 1e-6);
    expectRelClose(b5a.operatingRadialClearanceMm * 1000, -3.9265, 1e-5);
    expectRelClose(b5a.thermalPreloadForceN, 1800.9857, 1e-6);
    expectRelClose(b5a.preloadLiftoffForceN, 5093.9568, 1e-6);
    expectRelClose(b5a.bearingAAxialLoadN, 2004.6903, 1e-6);
    expectRelClose(b5a.bearingBAxialLoadN, 1604.6903, 1e-6);
    expectRelClose(b5a.axialStiffnessNPerMm, 82897.30, 1e-6);

    const b5b = evaluateShaftPreloadThermal({
      ...BASE_B2, arrangement: 'DB', bearingSpanMm: 120,
      innerRingTempC: 76, outerRingTempC: 54, shaftTempC: 74, housingTempC: 54, externalAxialLoadN: 400,
    });
    expect(b5b.passed).toBe(true);
    expect(b5b.thermalPreloadStatus).toBe('ok');
    expect(b5b.clearanceStatus).toBe('negative-clearance-warn');
    expectRelClose(b5b.effectiveSpreadMm, 149.46, 1e-6);
    expectRelClose(b5b.thermalPreloadForceN, 787.8063, 1e-6);
    expectRelClose(b5b.preloadLiftoffForceN, 2228.2528, 1e-6);
    expectRelClose(b5b.bearingAAxialLoadN, 996.3044, 1e-6);
    expectRelClose(b5b.bearingBAxialLoadN, 596.3044, 1e-6);
    expectRelClose(b5b.axialStiffnessNPerMm, 62743.09, 1e-6);
    expect(b5a.thermalPreloadForceN / b5b.thermalPreloadForceN).toBeGreaterThan(2.28);

    const b5c = evaluateShaftPreloadThermal({
      bearingId: '7206-B-40deg', arrangement: 'DF', bearingSpanMm: 45, overhangMm: 40,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.008, housingInterferenceMm: 0, initialRadialClearanceMm: 0.015,
      ambientTempC: 20, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42,
      initialPreloadN: 400, externalRadialLoadN: 900, externalAxialLoadN: 300,
    });
    expect(b5c.passed).toBe(false);
    expect(b5c.spreadStatus).toBe('df-spread-collapse-fail');
    expect(b5c.warnings.some((w) => w.includes('DF spread collapse'))).toBe(true);
    expectRelClose(b5c.effectiveSpreadMm, -9.60, 1e-9);
    expect(b5c.bearingARadialReactionN).toBeNull();
    expect(b5c.bearingBRadialReactionN).toBeNull();
    expectRelClose(b5c.lameInnerExpansionFactor, 0.757576, 1e-6);
    expectRelClose(b5c.lameOuterContractionFactor, 0.714336, 1e-6);
    expectRelClose(b5c.operatingRadialClearanceMm * 1000, 7.3524, 1e-5);
    expectRelClose(b5c.thermalPreloadForceN, 443.3010, 1e-6);
    expectRelClose(b5c.preloadLiftoffForceN, 1253.8445, 1e-6);
    expectRelClose(b5c.bearingAAxialLoadN, 601.8243, 1e-6);
    expectRelClose(b5c.bearingBAxialLoadN, 301.8243, 1e-6);
    expectRelClose(b5c.axialStiffnessNPerMm, 59805.54, 1e-6);

    const b6a = evaluateShaftPreloadThermal({ ...BASE_B2, externalAxialLoadN: 2400 });
    expect(b6a.passed).toBe(false);
    expect(b6a.liftoffStatus).toBe('preload-liftoff-fail');
    expect(b6a.warnings.some((w) => w.includes('Bearing B preload lift-off'))).toBe(true);
    expect(b6a.bearingAAxialLoadN).toBe(2400);
    expect(b6a.bearingBAxialLoadN).toBe(0);
    expectRelClose(b6a.externalAxialDeflectionMm, 0.00044 * Math.pow(2400, 2 / 3) - b6a.thermalPreloadDeflectionMm, 1e-12);
    expectRelClose(b6a.axialStiffnessNPerMm, 45643.16, 1e-6);

    const b6b = evaluateShaftPreloadThermal({
      bearingId: '30206', arrangement: 'DB', bearingSpanMm: 100, overhangMm: 40,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.010, housingInterferenceMm: 0, initialRadialClearanceMm: 0.025,
      ambientTempC: 20, innerRingTempC: 50, outerRingTempC: 45, shaftTempC: 48, housingTempC: 45,
      initialPreloadN: 1400, externalRadialLoadN: 2000, externalAxialLoadN: 2400,
    });
    expect(b6b.passed).toBe(true);
    expect(b6b.liftoffStatus).toBe('ok');
    expectRelClose(b6b.effectiveSpreadMm, 127.60, 1e-6);
    expectRelClose(b6b.bearingARadialReactionN ?? 0, 2626.9592, 1e-6);
    expectRelClose(b6b.bearingBRadialReactionN ?? 0, -626.9592, 1e-6);
    expectRelClose(b6b.operatingRadialClearanceMm * 1000, 14.7792, 1e-5);
    expectRelClose(b6b.thermalPreloadForceN, 1558.5929, 1e-6);
    expectRelClose(b6b.preloadLiftoffForceN, 3366.7468, 1e-6);
    expectRelClose(b6b.bearingAAxialLoadN, 2809.7051, 1e-6);
    expectRelClose(b6b.bearingBAxialLoadN, 409.7051, 1e-6);
    expectRelClose(b6b.axialStiffnessNPerMm, 81562.55, 1e-6);

    const b6c = evaluateShaftPreloadThermal({
      bearingId: '7008-C-15deg', arrangement: 'DT', bearingSpanMm: 40, overhangMm: 20,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.008, housingInterferenceMm: 0, initialRadialClearanceMm: 0.018,
      ambientTempC: 20, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42,
      initialPreloadN: 0, externalRadialLoadN: 900, externalAxialLoadN: -300,
    });
    expect(b6c.passed).toBe(false);
    expect(b6c.liftoffStatus).toBe('dt-reverse-thrust-fail');
    expect(b6c.warnings.some((w) => w.includes('DT tandem pair cannot react reverse'))).toBe(true);
    expectRelClose(b6c.effectiveSpreadMm, 40.0, 1e-9);
    expectRelClose(b6c.bearingARadialReactionN ?? 0, 1350.0, 1e-9);
    expectRelClose(b6c.bearingBRadialReactionN ?? 0, -450.0, 1e-9);
    expectRelClose(b6c.operatingRadialClearanceMm * 1000, 9.5254, 1e-5);
    expect(b6c.thermalPreloadForceN).toBe(0);
    expect(b6c.axialStiffnessNPerMm).toBe(0);
  });

  it('covers defaults, Lame boundaries, every exact status boundary, warnings & individual customMaterial flips', () => {
    const defaulted = evaluateShaftPreloadThermal({
      bearingId: '7008-C-15deg', arrangement: 'DB', bearingSpanMm: 100,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140',
      shaftInterferenceMm: 0.010, housingInterferenceMm: 0, innerRingTempC: 50, outerRingTempC: 44,
      initialPreloadN: 450, externalRadialLoadN: 900, externalAxialLoadN: 0,
    });
    expect(defaulted.initialRadialClearanceMm).toBe(0.018);
    expect(defaulted.bearingARadialReactionN).toBe(900);
    expect(defaulted.bearingBRadialReactionN).toBe(0);
    expect(Object.is(defaulted.bearingBRadialReactionN, -0)).toBe(false);
    expect(defaulted.bearingAAxialLoadN).toBeCloseTo(defaulted.thermalPreloadForceN, 12);
    expect(defaulted.bearingBAxialLoadN).toBeCloseTo(defaulted.thermalPreloadForceN, 12);
    expect(defaulted.externalAxialDeflectionMm).toBe(0);
    // Exact zero-thrust pair axial stiffness = 2 * (1.5 / K^1.5) * delta_th^0.5
    const expectedK0 = (1.5 / Math.pow(0.00044, 1.5)) * (2 * Math.pow(defaulted.thermalPreloadDeflectionMm, 0.5));
    expectRelClose(defaulted.axialStiffnessNPerMm, expectedK0, 1e-12);

    // Lame with poisson === 0 valid + hollow/thin-wall reductions
    expect(computeLameInnerRingExpansionFactor(40, 48.4, 0, 207000, 0)).toBeGreaterThan(0);
    expect(computeLameOuterRingContractionFactor(59.6, 68, 108.8, 207000, 0)).toBeGreaterThan(0);
    expect(computeLameInnerRingExpansionFactor(40, 48.4, 24, 207000, 0.30)).toBeLessThan(
      computeLameInnerRingExpansionFactor(40, 48.4, 0, 207000, 0.30),
    );
    expect(computeLameOuterRingContractionFactor(59.6, 68, 78, 207000, 0.30)).toBeLessThan(
      computeLameOuterRingContractionFactor(59.6, 68, 108.8, 207000, 0.30),
    );

    // Exact spread boundaries: Leff === 0 (collapse fail), DF Leff === 0.5*span (ok), DF Leff < 0.5*span (warn)
    const leffZero = evaluateShaftPreloadThermal({ ...BASE_B2, arrangement: 'DF', bearingSpanMm: 2 * 14.73 });
    expect(leffZero.spreadStatus).toBe('df-spread-collapse-fail');
    expect(leffZero.bearingARadialReactionN).toBeNull();
    expect(leffZero.bearingBRadialReactionN).toBeNull();
    const dfHalfSpan = evaluateShaftPreloadThermal({ ...BASE_B2, arrangement: 'DF', bearingSpanMm: 4 * 14.73 });
    expect(dfHalfSpan.spreadStatus).toBe('ok');

    // Warning branches: df-narrow-spread-warn, housing-loose-warn, hot Al with housingInterferenceMm===0 stays ok
    const narrowAndLoose = evaluateShaftPreloadThermal({
      bearingId: '7206-B-40deg', arrangement: 'DF', bearingSpanMm: 80,
      shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'aluminum-6061-t6',
      shaftInterferenceMm: 0.008, housingInterferenceMm: 0.010,
      innerRingTempC: 40, outerRingTempC: 38, shaftTempC: 39, housingTempC: 38,
      initialPreloadN: 400, externalRadialLoadN: 900, externalAxialLoadN: 100,
    });
    expect(narrowAndLoose.spreadStatus).toBe('df-narrow-spread-warn');
    expect(narrowAndLoose.housingFitStatus).toBe('housing-loose-warn');
    expect(narrowAndLoose.warnings.some((w) => w.includes('Narrow DF effective spread'))).toBe(true);
    expect(narrowAndLoose.warnings.some((w) => w.includes('Housing press fit loosens') && w.includes('um'))).toBe(true);
    expect(narrowAndLoose.passed).toBe(true);

    // Zero initial housing interference on hot Al stays housingFitStatus === 'ok' (not warn/fail!)
    const alZeroFit = evaluateShaftPreloadThermal({
      ...BASE_B2, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: 0,
      innerRingTempC: 80, outerRingTempC: 75, shaftTempC: 78, housingTempC: 75,
    });
    expect(alZeroFit.housingFitStatus).toBe('ok');
    expect(alZeroFit.effectiveHousingInterferenceMm).toBeLessThan(-0.02);

    // Exact housingFitStatus boundaries: dh_op === -0.010 -> housing-loose-warn, dh_op === 0 -> ok
    const lossAt75 = (23.6e-6 - 11.5e-6) * 68 * (75 - 20);
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: 0.010, innerRingTempC: 22, outerRingTempC: 22, shaftTempC: 22, housingTempC: 22, initialPreloadN: 0, customMaterial: { housingAlphaPerK: 11.5e-6 + 0.010 / 68 } }).housingFitStatus).toBe('housing-loose-warn');
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: lossAt75, innerRingTempC: 75, outerRingTempC: 75, shaftTempC: 75, housingTempC: 75, initialPreloadN: 0 }).housingFitStatus).toBe('ok');

    // Exact clearance boundaries: Cop === -0.005 (negative-clearance-warn) & Cop === 0 (ok)
    const lossAtZeroT = 0.010 * computeLameInnerRingExpansionFactor(40, 48.4, 0, 207000, 0.30);
    const eqClrWarn = evaluateShaftPreloadThermal({ ...BASE_B2, innerRingTempC: 20, outerRingTempC: 20, shaftTempC: 20, housingTempC: 20, initialRadialClearanceMm: lossAtZeroT - 0.005 });
    expect(eqClrWarn.clearanceStatus).toBe('negative-clearance-warn');
    const eqClrOk = evaluateShaftPreloadThermal({ ...BASE_B2, innerRingTempC: 20, outerRingTempC: 20, shaftTempC: 20, housingTempC: 20, initialRadialClearanceMm: lossAtZeroT });
    expect(eqClrOk.clearanceStatus).toBe('ok');

    // Exact lift-off boundaries: |Fa| === Flift (fail), |Fa| === 0.8 * Flift (near-liftoff-warn), |Fa| < 0.8 * Flift (ok)
    const b2 = evaluateShaftPreloadThermal(BASE_B2);
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, externalAxialLoadN: b2.preloadLiftoffForceN }).liftoffStatus).toBe('preload-liftoff-fail');
    const nearEq = evaluateShaftPreloadThermal({ ...BASE_B2, externalAxialLoadN: -0.8 * b2.preloadLiftoffForceN });
    expect(nearEq.liftoffStatus).toBe('near-liftoff-warn');
    expect(nearEq.warnings.some((w) => w.includes('Approaching preload lift-off'))).toBe(true);
    expect(nearEq.passed).toBe(true);

    // Thermal preload loss warn (< 0.5 * Fpr0) including full unloading to 0 AND partial loss (0 < Fpr_th < 0.5 * Fpr0)
    const preloadZero = evaluateShaftPreloadThermal({
      ...BASE_B2, arrangement: 'DB', bearingSpanMm: 220, shaftMaterialId: 'stainless-316l', housingMaterialId: 'cast-iron-gg25',
      innerRingTempC: 50, outerRingTempC: 50, shaftTempC: 80, housingTempC: 25, initialPreloadN: 450, externalAxialLoadN: 0,
    });
    expect(preloadZero.thermalPreloadStatus).toBe('thermal-preload-loss-warn');
    expect(preloadZero.warnings.some((w) => w.includes('Thermal preload loss'))).toBe(true);
    expect(preloadZero.thermalPreloadForceN).toBe(0);
    expect(preloadZero.axialStiffnessNPerMm).toBe(0);

    // Thermal preload boundary: 3.5*Fpr0 < 0.08*C0 (Fpr0=200 -> 3.5*200=700 < 0.08*15600=1248) vs 3.5*Fpr0 > 0.08*C0 (Fpr0=450 -> 1575)
    const lowPreloadHighTh = evaluateShaftPreloadThermal({
      ...BASE_B2, arrangement: 'DF', bearingSpanMm: 120,
      innerRingTempC: 70, outerRingTempC: 54, shaftTempC: 68, housingTempC: 54, initialPreloadN: 200, externalAxialLoadN: 100,
    });
    expect(lowPreloadHighTh.thermalPreloadForceN).toBeGreaterThan(700);
    expect(lowPreloadHighTh.thermalPreloadForceN).toBeLessThan(1248);
    expect(lowPreloadHighTh.thermalPreloadStatus).toBe('thermal-preload-high-warn');

    // DT with Fa === 0 -> dt-unidirectional-warn (not reverse-thrust fail) + DT with initialPreloadN > 0 stays not-applicable
    const dtZero = evaluateShaftPreloadThermal({ ...BASE_B2, arrangement: 'DT', initialPreloadN: 450, externalAxialLoadN: 0 });
    expect(dtZero.liftoffStatus).toBe('dt-unidirectional-warn');
    expect(dtZero.thermalPreloadStatus).toBe('not-applicable');
    expect(dtZero.thermalPreloadForceN).toBe(0);
    expect(dtZero.warnings.some((w) => w.includes('unidirectional axial thrust'))).toBe(true);
    expect(dtZero.passed).toBe(true);

    // Individual customMaterial overrides each flip provenance to owner-measured
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { shaftAlphaPerK: 12.0e-6 } }).sourceTag).toBe('owner-measured');
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { housingAlphaPerK: 11.2e-6 } }).sourceTag).toBe('owner-measured');
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { shaftElasticModulusMpa: 205000 } }).sourceTag).toBe('owner-measured');
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { housingElasticModulusMpa: 195000 } }).sourceTag).toBe('owner-measured');
    expect(evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: {} }).sourceTag).toBe('reference-default');
  });

  it('builds exact 1:1 mm duplex 2D schematics (115x68 & 117.25x62 mm), exact 3D overlay coords & K-08 3x LF zero-G-code workbench', () => {
    const b2 = evaluateShaftPreloadThermal(BASE_B2);
    const geomB2 = buildShaftPreloadSchematic2D(BASE_B2, b2);
    expect(geomB2.title).toContain('7008-C-15deg');
    expect(geomB2.title).toContain('DB');
    expect(geomB2.widthMm).toBe(115);
    expect(geomB2.heightMm).toBe(68);
    expect(geomB2.cutPolylines).toHaveLength(1);
    expect(geomB2.cutPolylines[0]).toEqual({ id: 'duplex-outer-envelope', points: [[0, -34], [115, -34], [115, 34], [0, 34]], closed: true });
    expect(geomB2.penPolylines).toHaveLength(9);
    expect(geomB2.penPolylines[0]?.id).toBe('duplex-shaft');
    expect(geomB2.penPolylines[5]?.points[0]).toEqual([100, 20]);
    expect(geomB2.penPolylines[8]?.points[2]).toEqual([115, -29.8]);
    expect(geomB2.penCircles).toHaveLength(4);
    expect(geomB2.penCircles[0]?.center).toEqual([7.5, 27]);
    expect(geomB2.penCircles[2]?.center).toEqual([107.5, 27]);
    expect(geomB2.penCircles[3]?.center).toEqual([107.5, -27]);
    expect(geomB2.penCircles[0]?.radiusMm).toBeCloseTo(2.8, 12);
    expect(geomB2.constrPolylines.map((p) => p.id)).toEqual([
      'duplex-axis', 'duplex-pitch-top', 'duplex-pitch-bot',
      'duplex-a-loa-top', 'duplex-a-loa-bot', 'duplex-b-loa-top', 'duplex-b-loa-bot',
    ]);
    for (const cp of geomB2.constrPolylines) expect(cp.closed).toBe(false);
    expect(geomB2.constrPolylines[0]?.points).toEqual([[0, 0], [115, 0]]);
    expect(geomB2.constrPolylines[1]?.points).toEqual([[0, 27], [115, 27]]);
    expect(geomB2.constrPolylines[2]?.points).toEqual([[0, -27], [115, -27]]);
    // DB: sA=-1 (cxA+dx -> cxA-dx), sB=+1 (cxB-dx -> cxB+dx)
    const dxB2 = 2.8 * Math.tan((15 * Math.PI) / 180);
    expect(geomB2.constrPolylines[3]?.points[0]?.[0]).toBeCloseTo(7.5 + dxB2, 10);
    expect(geomB2.constrPolylines[3]?.points[1]?.[0]).toBeCloseTo(7.5 - dxB2, 10);
    expect(geomB2.constrPolylines[3]?.points[0]?.[1]).toBeCloseTo(27 - 2.8, 10);
    expect(geomB2.constrPolylines[4]?.points[0]?.[0]).toBeCloseTo(7.5 + dxB2, 10);
    expect(geomB2.constrPolylines[4]?.points[1]?.[1]).toBeCloseTo(-27 - 2.8, 10);
    expect(geomB2.constrPolylines[5]?.points[0]?.[0]).toBeCloseTo(107.5 - dxB2, 10);
    expect(geomB2.constrPolylines[5]?.points[1]?.[0]).toBeCloseTo(107.5 + dxB2, 10);
    expect(geomB2.constrPolylines[6]?.points[0]?.[0]).toBeCloseTo(107.5 - dxB2, 10);
    expect(geomB2.constrPolylines[6]?.points[1]?.[1]).toBeCloseTo(-27 - 2.8, 10);
    const boundsB2 = computeSchematicBounds(geomB2);
    expect(Math.abs(boundsB2.width - 115.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boundsB2.height - 68.0)).toBeLessThanOrEqual(1e-9);

    // DF reverses sA (+1) and sB (-1); DT makes both sA=-1, sB=-1
    const dfIn: ShaftPreloadThermalInput = { ...BASE_B2, arrangement: 'DF' };
    const geomDf = buildShaftPreloadSchematic2D(dfIn, evaluateShaftPreloadThermal(dfIn));
    expect(geomDf.constrPolylines[3]?.points[0]?.[0]).toBeCloseTo(7.5 - dxB2, 10);
    expect(geomDf.constrPolylines[5]?.points[0]?.[0]).toBeCloseTo(107.5 + dxB2, 10);

    // Trap B6b 30206: (100 + 17.25) x 62 = 117.250000 x 62.000000 mm
    const b6bIn: ShaftPreloadThermalInput = {
      ...BASE_B2, bearingId: '30206', bearingSpanMm: 100, initialRadialClearanceMm: 0.025,
      initialPreloadN: 1400, externalRadialLoadN: 2000, externalAxialLoadN: 2400,
    };
    const b6b = evaluateShaftPreloadThermal(b6bIn);
    const geom30206 = buildShaftPreloadSchematic2D(b6bIn, b6b);
    expect(geom30206.widthMm).toBe(117.25);
    expect(geom30206.heightMm).toBe(62);
    expect(geom30206.penCircles).toHaveLength(0);
    expect(geom30206.penPolylines[9]?.id).toBe('duplex-a-roller-top');
    expect(geom30206.penPolylines[11]?.id).toBe('duplex-b-roller-top');
    expect(geom30206.penPolylines[11]?.points[0]?.[0]).toBeCloseTo(100 + 17.25 * 0.15, 10);
    expect(geom30206.penPolylines[11]?.points[1]?.[0]).toBeCloseTo(100 + 17.25 * 0.85, 10);
    expect(geom30206.penPolylines[12]?.id).toBe('duplex-b-roller-bot');
    expect(geom30206.penPolylines[12]?.points[0]?.[1]).toBeCloseTo(-26.2, 10);
    const bounds30206 = computeSchematicBounds(geom30206);
    expect(Math.abs(bounds30206.width - 117.25)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bounds30206.height - 62.0)).toBeLessThanOrEqual(1e-9);

    const zeroAlphaIn: ShaftPreloadThermalInput = { ...BASE_B2, bearingId: '6008', initialPreloadN: 0 };
    const geom6008 = buildShaftPreloadSchematic2D(zeroAlphaIn, evaluateShaftPreloadThermal(zeroAlphaIn));
    expect(geom6008.constrPolylines).toHaveLength(3);

    // 3D overlay exact segment count: (4 x-planes * 2 rings * 24 segs + 4 * 3 axial ties) * 6 = 1224 floats
    const ov3d = buildShaftPreloadOverlay3D(BASE_B2, b2);
    expect(ov3d).toBeInstanceOf(Float32Array);
    expect(ov3d.length).toBe((4 * 2 * 24 + 4 * 3) * 6);
    for (let i = 0; i < ov3d.length; i++) expect(Number.isFinite(ov3d[i])).toBe(true);
    expect(ov3d[0]).toBe(0);
    expect(ov3d[1]).toBeCloseTo(34, 5);
    expect(ov3d[4]).toBeCloseTo(34 * Math.cos(Math.PI / 12), 5);
    expect(ov3d[5]).toBeCloseTo(34 * Math.sin(Math.PI / 12), 5);
    // x=15 outer at 48*6=288, x=100 outer at 96*6=576, x=115 outer at 144*6=864
    expect(ov3d[288]).toBe(15);
    expect(ov3d[576]).toBe(100);
    expect(ov3d[864]).toBe(115);
    // Axial ties at 192*6=1152: i=0 (cy=1,cz=0), i=1 (cy=0,cz=1)
    expect(ov3d[1152]).toBe(0);
    expect(ov3d[1153]).toBeCloseTo(20, 5);
    expect(ov3d[1155]).toBe(115);
    expect(ov3d[1159]).toBeCloseTo(34, 5);
    expect(ov3d[1161]).toBe(15);
    expect(ov3d[1164]).toBe(100);
    expect(ov3d[1167]).toBe(115);
    expect(ov3d[1172]).toBeCloseTo(20, 5);
    expect(ov3d[1178]).toBeCloseTo(34, 5);
    expect(ov3d[1184]).toBeCloseTo(34, 5);

    // All 3 workbench modes: exact nullity, K-08 3x SHA-256, LF-only, Markdown content & zero CNC G/M tokens
    const modes: readonly BearingWorkbenchMode[] = [
      'bearing-life-iso281', 'duplex-preload-thermal', 'full-bearing-workbench',
    ];
    for (const mode of modes) {
      const r1 = buildBearingWorkbench({ mode, title: '   ' });
      const r2 = buildBearingWorkbench({ mode, title: '   ' });
      const r3 = buildBearingWorkbench({ mode, title: '   ' });
      expect(r1.schemaVersion).toBe('1.0.0');
      expect(r1.title).toBe('Rolling-Element Bearing ISO 281 & Duplex Preload / Thermal Workbench');
      expect(r1.passed).toBe(true);
      expect(r1.sourceTag).toBe('reference-default');
      expect(r1.life !== null).toBe(mode !== 'duplex-preload-thermal');
      expect(r1.preload !== null).toBe(mode !== 'bearing-life-iso281');
      expect(sha256(r1.calculationSheetMarkdown)).toBe(sha256(r2.calculationSheetMarkdown));
      expect(sha256(r2.calculationSheetMarkdown)).toBe(sha256(r3.calculationSheetMarkdown));
      expect(sha256(r1.reportJson)).toBe(sha256(r2.reportJson));
      expect(sha256(r2.reportJson)).toBe(sha256(r3.reportJson));
      expect(r1.calculationSheetMarkdown).not.toContain('\r');
      expect(r1.reportJson).not.toContain('\r');
      expect(r1.calculationSheetMarkdown.endsWith('\n')).toBe(true);
      expect(r1.reportJson.endsWith('\n')).toBe(true);
      expect(r1.calculationSheetMarkdown).toContain('nominal reference-default catalog');
      expect(r1.calculationSheetMarkdown).toContain('- Schema Version: `1.0.0`');
      expect(r1.calculationSheetMarkdown).toContain(`- Mode: \`${mode}\``);
      expect(r1.calculationSheetMarkdown).toContain('- Overall Status: `PASS`');
      expect(r1.calculationSheetMarkdown).not.toContain('## Warnings');
      if (mode !== 'duplex-preload-thermal') {
        expect(r1.calculationSheetMarkdown).toContain('EQ-ASSY-010');
        expect(r1.calculationSheetMarkdown).toContain('Equivalent Dynamic Load P');
        expect(r1.calculationSheetMarkdown).toContain('Lubrication Ratio kappa_raw');
        expect(r1.calculationSheetMarkdown).toContain('Static Safety S0');
      }
      if (mode !== 'bearing-life-iso281') {
        expect(r1.calculationSheetMarkdown).toContain('EQ-ASSY-011');
        expect(r1.calculationSheetMarkdown).toContain('6.010 um');
        expect(r1.calculationSheetMarkdown).toContain('Lame Factors k_inner');
        expect(r1.calculationSheetMarkdown).toContain('Thermal Preload F_pr,th');
      }
      expect(r1.calculationSheetMarkdown.match(CNC_CODE_RE)).toBeNull();
      expect(JSON.parse(r1.reportJson).mode).toBe(mode);
    }

    // Trimmed custom title, life-only fail, preload-only fail, life-only owner-measured, preload-only owner-measured
    const lifeFailOnly = buildBearingWorkbench({
      title: '  GG25 Spindle Audit  ',
      mode: 'full-bearing-workbench',
      life: { ...BEARING_WORKBENCH_PRESETS.lifeBaseline, measuredViscosityMm2PerS: 0.2 },
    });
    expect(lifeFailOnly.title).toBe('GG25 Spindle Audit');
    expect(lifeFailOnly.passed).toBe(false);
    expect(lifeFailOnly.sourceTag).toBe('owner-measured');
    expect(lifeFailOnly.calculationSheetMarkdown).toContain('# GG25 Spindle Audit');
    expect(lifeFailOnly.calculationSheetMarkdown).toContain('- Overall Status: `FAIL`');
    expect(lifeFailOnly.calculationSheetMarkdown).toContain('owner-measured physical override');
    expect(lifeFailOnly.calculationSheetMarkdown).toContain('## Warnings');
    expect(lifeFailOnly.calculationSheetMarkdown.match(CNC_CODE_RE)).toBeNull();

    const preloadFailOnly = buildBearingWorkbench({
      mode: 'full-bearing-workbench',
      preload: {
        ...BASE_B2, bearingId: '7206-B-40deg', arrangement: 'DF', bearingSpanMm: 45,
        housingMaterialId: 'cast-iron-gg25', customMaterial: { housingAlphaPerK: 11.0e-6 },
      },
    });
    expect(preloadFailOnly.passed).toBe(false);
    expect(preloadFailOnly.sourceTag).toBe('owner-measured');
    expect(preloadFailOnly.calculationSheetMarkdown).toContain('n/a');
    expect(preloadFailOnly.calculationSheetMarkdown.match(CNC_CODE_RE)).toBeNull();

    const mdDirect = renderBearingsBenchMarkdown('Direct Check', 'bearing-life-iso281', null, null);
    const jsonDirect = serializeBearingsBenchJson('Direct Check', 'bearing-life-iso281', null, null);
    expect(mdDirect.match(CNC_CODE_RE)).toBeNull();
    expect(JSON.parse(jsonDirect).passed).toBe(true);
  });

  it('throws BearingBenchError with exact codes and messages on invalid Lame, preload, and workbench inputs', () => {
    const expectErr = (fn: () => unknown, code: string): void => {
      try {
        fn();
        expect.fail(`Expected BearingBenchError(${code})`);
      } catch (err) {
        expect(err).toBeInstanceOf(BearingBenchError);
        expect((err as BearingBenchError).code).toBe(code);
        expect((err as BearingBenchError).message.length).toBeGreaterThan(5);
      }
    };

    expectErr(() => computeLameInnerRingExpansionFactor(0, 48, 0, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 0, 0, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, -1, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, 0, 0, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 40, 0, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, 40, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, 0, 207000, Number.NaN), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, 0, 207000, -0.01), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameInnerRingExpansionFactor(40, 48, 0, 207000, 0.5), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(0, 68, 100, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 0, 100, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 0, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 100, 0, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 60, 100, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 68, 207000, 0.3), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 100, 207000, Number.NaN), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 100, 207000, -0.1), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => computeLameOuterRingContractionFactor(60, 68, 100, 207000, 0.5), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, bearingId: 'BAD' as '6008' }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, arrangement: 'XX' as DuplexBearingArrangement }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, shaftMaterialId: 'bad' as BearingHousingMaterialId }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, housingMaterialId: 'bad' as BearingHousingMaterialId }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, bearingSpanMm: 0 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, overhangMm: -1 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, hollowShaftBoreMm: -1 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, housingOuterDiaMm: 0 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, shaftInterferenceMm: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, housingInterferenceMm: Number.POSITIVE_INFINITY }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, initialRadialClearanceMm: -0.001 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, ambientTempC: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, innerRingTempC: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, outerRingTempC: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, shaftTempC: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, housingTempC: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, initialPreloadN: -10 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, externalRadialLoadN: -1 }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, externalAxialLoadN: Number.NaN }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { shaftAlphaPerK: 0 } }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { housingAlphaPerK: 0 } }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { shaftElasticModulusMpa: 0 } }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => evaluateShaftPreloadThermal({ ...BASE_B2, customMaterial: { housingElasticModulusMpa: 0 } }), 'INVALID_PRELOAD_THERMAL_PARAMS');
    expectErr(() => buildBearingWorkbench({ mode: 'bad' as BearingWorkbenchMode }), 'INVALID_BEARING_WORKBENCH_PARAMS');
  });
});
