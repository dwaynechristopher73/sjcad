import { describe, expect, it } from 'vitest';
import { dist2D, type Curve2D } from '../../src/2d/export-2d-ir.js';
import {
  CENTERMARK_LAYER_NAME,
  GDT_CHARACTERISTIC_IDS,
  GDT_DATUM_TRIANGLE_BASE_MM,
  GDT_DATUM_TRIANGLE_HEIGHT_MM,
  GDT_FCF_HEIGHT_MM,
  GDT_LAYER_NAME,
  HOLE_TABLE_LAYER_NAME,
  buildDatumTrianglePolygon,
  buildDiameterSymbolCurves,
  buildGdtCharacteristicIconCurves,
  buildGdtSheetOverlay,
  buildMaterialModifierCurves,
  computeGdtBonusToleranceMm,
  computeGdtVirtualCondition,
  formatGdtToleranceValue,
  renderBridgeportDroHoleTable,
  validateDroHoleTableSpec,
  validateGdtDatumFeature,
  validateGdtDatumLetter,
  validateGdtFeatureControlFrame,
  type DrawingDroHoleTableSpec,
  type GdtDatumFeatureSpec,
  type GdtFeatureControlFrameSpec,
} from '../../src/2d/technical-drawing-gdt.js';
import {
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  buildBridgeportDroTable,
  findForbiddenCncCodeTokens,
} from '../../src/3d/setup-sheet.js';

function roundVal(n: number): number {
  const r = Number(n.toFixed(4));
  return Object.is(r, -0) ? 0 : r;
}

function roundCurve(c: Curve2D): unknown {
  switch (c.kind) {
    case 'line':
      return { kind: 'line', start: [roundVal(c.start[0]), roundVal(c.start[1])], end: [roundVal(c.end[0]), roundVal(c.end[1])] };
    case 'circle':
      return { kind: 'circle', center: [roundVal(c.center[0]), roundVal(c.center[1])], radius: roundVal(c.radius) };
    case 'polyline':
      return { kind: 'polyline', points: c.points.map(([x, y]) => [roundVal(x), roundVal(y)]), closed: c.closed };
    default:
      return c;
  }
}

describe('ISO 1101 / ASME Y14.5 GD&T, Datum Triangles & Bridgeport DRO Vector Engine (EQ-INT-012, H15-T4)', () => {
  it('computes exact Virtual Condition & MMC/LMC/RFS bonus tolerances <= 1e-12 mm (EQ-INT-012)', () => {
    const holeMmc: GdtFeatureControlFrameSpec = {
      id: 'fcf-h7-mmc',
      viewId: 'top',
      characteristic: 'position',
      toleranceMm: 0.05,
      diameterZone: true,
      modifier: 'MMC',
      datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      anchorModelMm: [20, 20],
      featureOfSize: {
        kind: 'internal-hole',
        nominalMm: 10.0,
        upperDevMm: 0.015,
        lowerDevMm: 0.0,
        actualMm: 10.01,
      },
    };
    const resHoleMmc = computeGdtVirtualCondition(holeMmc);
    expect(Math.abs(resHoleMmc.mmcSizeMm - 10.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleMmc.lmcSizeMm - 10.015)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleMmc.virtualConditionMm - 9.95)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleMmc.maxBonusToleranceMm - 0.015)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleMmc.effectiveToleranceAtActualMm! - 0.06)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeGdtBonusToleranceMm(holeMmc) - 0.01)).toBeLessThanOrEqual(1e-12);

    // Boundary actualMm === dMin and dMax
    const holeAtMin = computeGdtVirtualCondition({
      ...holeMmc,
      featureOfSize: { ...holeMmc.featureOfSize!, actualMm: 10.0 },
    });
    expect(Math.abs(holeAtMin.effectiveToleranceAtActualMm! - 0.05)).toBeLessThanOrEqual(1e-12);
    const holeAtMax = computeGdtVirtualCondition({
      ...holeMmc,
      featureOfSize: { ...holeMmc.featureOfSize!, actualMm: 10.015 },
    });
    expect(Math.abs(holeAtMax.effectiveToleranceAtActualMm! - 0.065)).toBeLessThanOrEqual(1e-12);

    // Internal hole at LMC
    const holeLmc: GdtFeatureControlFrameSpec = {
      ...holeMmc,
      id: 'fcf-h7-lmc',
      modifier: 'LMC',
      featureOfSize: { ...holeMmc.featureOfSize!, actualMm: 10.005 },
    };
    const resHoleLmc = computeGdtVirtualCondition(holeLmc);
    expect(Math.abs(resHoleLmc.virtualConditionMm - 10.065)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleLmc.effectiveToleranceAtActualMm! - 0.06)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeGdtBonusToleranceMm(holeLmc) - 0.01)).toBeLessThanOrEqual(1e-12);

    // Internal hole at RFS (default modifier omitted -> 'RFS')
    const holeRfs: GdtFeatureControlFrameSpec = {
      ...holeMmc,
      id: 'fcf-h7-rfs',
      modifier: undefined,
    };
    const resHoleRfs = computeGdtVirtualCondition(holeRfs);
    expect(resHoleRfs.maxBonusToleranceMm).toBe(0);
    expect(Math.abs(resHoleRfs.virtualConditionMm - 9.95)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resHoleRfs.effectiveToleranceAtActualMm! - 0.05)).toBeLessThanOrEqual(1e-12);
    expect(computeGdtBonusToleranceMm(holeRfs)).toBe(0);

    // External g6 shaft: Ø10.000 -0.005/-0.014 w/ position Ø0.050 MMC
    const shaftMmc: GdtFeatureControlFrameSpec = {
      id: 'fcf-g6-mmc',
      viewId: 'front',
      characteristic: 'position',
      toleranceMm: 0.05,
      diameterZone: true,
      modifier: 'MMC',
      datums: [{ label: 'A' }],
      anchorModelMm: [10, 10],
      featureOfSize: {
        kind: 'external-shaft',
        nominalMm: 10.0,
        upperDevMm: -0.005,
        lowerDevMm: -0.014,
        actualMm: 9.99,
      },
    };
    const resShaftMmc = computeGdtVirtualCondition(shaftMmc);
    expect(Math.abs(resShaftMmc.mmcSizeMm - 9.995)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resShaftMmc.lmcSizeMm - 9.986)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resShaftMmc.virtualConditionMm - 10.045)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resShaftMmc.maxBonusToleranceMm - 0.009)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(resShaftMmc.effectiveToleranceAtActualMm! - 0.055)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeGdtBonusToleranceMm(shaftMmc) - 0.005)).toBeLessThanOrEqual(1e-12);

    // External shaft at RFS & LMC
    const resShaftRfs = computeGdtVirtualCondition({ ...shaftMmc, modifier: 'RFS' });
    expect(Math.abs(resShaftRfs.virtualConditionMm - 10.045)).toBeLessThanOrEqual(1e-12);
    expect(resShaftRfs.maxBonusToleranceMm).toBe(0);

    const shaftLmcNoActual: GdtFeatureControlFrameSpec = {
      ...shaftMmc,
      id: 'fcf-g6-lmc',
      modifier: 'LMC',
      featureOfSize: {
        kind: 'external-shaft',
        nominalMm: 10.0,
        upperDevMm: -0.005,
        lowerDevMm: -0.014,
      },
    };
    const resShaftLmc = computeGdtVirtualCondition(shaftLmcNoActual);
    expect(Math.abs(resShaftLmc.virtualConditionMm - 9.936)).toBeLessThanOrEqual(1e-12);
    expect(resShaftLmc.effectiveToleranceAtActualMm).toBeNull();
    expect(() => computeGdtBonusToleranceMm(shaftLmcNoActual)).toThrow(/actualMm/);
    expect(() =>
      computeGdtVirtualCondition({ ...shaftMmc, featureOfSize: undefined }),
    ).toThrow(/featureOfSize/);
  });

  it('H15-T4 Trap #2: rejects every invalid ISO 1101 / ASME Y14.5 GD&T grammar case with RangeError', () => {
    for (const badLetter of ['I', 'O', 'Q', 'a', 'AA', '', '1']) {
      expect(() => validateGdtDatumLetter(badLetter)).toThrow(/Invalid ISO 1101 datum letter/);
    }
    for (const okLetter of ['A', 'H', 'J', 'N', 'P', 'R', 'Z']) {
      expect(validateGdtDatumLetter(okLetter)).toBe(okLetter);
    }

    const goodDatum: GdtDatumFeatureSpec = {
      id: 'd-A',
      label: 'A',
      viewId: 'front',
      anchorModelMm: [10, 0],
      stemDirection: [0, -1],
      stemLengthSheetMm: 8,
    };
    expect(() => validateGdtDatumFeature(goodDatum)).not.toThrow();
    expect(() => validateGdtDatumFeature({ ...goodDatum, id: ' ' })).toThrow(/id and viewId/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, viewId: ' ' })).toThrow(/id and viewId/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, label: 'I' })).toThrow(/Invalid ISO 1101/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, anchorModelMm: [Number.NaN, 0] })).toThrow(/finite 2D/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, anchorModelMm: [0, Number.POSITIVE_INFINITY] })).toThrow(/finite 2D/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, stemDirection: [0, 0] })).toThrow(/non-zero/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, stemDirection: [Number.NaN, 1] })).toThrow(/finite 2D/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, stemLengthSheetMm: 0 })).toThrow(/stemLengthSheetMm/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, stemLengthSheetMm: -2 })).toThrow(/stemLengthSheetMm/);
    expect(() => validateGdtDatumFeature({ ...goodDatum, stemLengthSheetMm: Number.NaN })).toThrow(/stemLengthSheetMm/);

    const basePos: GdtFeatureControlFrameSpec = {
      id: 'fcf-1',
      viewId: 'top',
      characteristic: 'position',
      toleranceMm: 0.05,
      diameterZone: true,
      modifier: 'MMC',
      datums: [{ label: 'A' }, { label: 'B' }],
      anchorModelMm: [25, 25],
    };
    expect(() => validateGdtFeatureControlFrame(basePos, new Set(['A', 'B']))).not.toThrow();

    // Flatness forbids datums, Ø diameter zone, and MMC/LMC
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        characteristic: 'flatness',
        diameterZone: false,
        modifier: 'RFS',
        datums: [{ label: 'A' }],
      }),
    ).toThrow(/forbids datum/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        characteristic: 'flatness',
        diameterZone: true,
        modifier: 'RFS',
        datums: [],
      }),
    ).toThrow(/cylindrical/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        characteristic: 'flatness',
        diameterZone: false,
        modifier: 'MMC',
        datums: [],
      }),
    ).toThrow(/MMC\/LMC/);

    for (const ch of [
      'perpendicularity',
      'parallelism',
      'concentricity',
      'position',
      'circular-runout',
      'total-runout',
    ] as const) {
      expect(() =>
        validateGdtFeatureControlFrame({
          ...basePos,
          characteristic: ch,
          modifier: 'RFS',
          datums: [],
        }),
      ).toThrow(/at least one datum/);
    }

    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        characteristic: 'concentricity',
        diameterZone: false,
        modifier: 'RFS',
        datums: [{ label: 'A' }],
      }),
    ).toThrow(/cylindrical/);

    for (const runout of ['circular-runout', 'total-runout'] as const) {
      for (const mod of ['MMC', 'LMC'] as const) {
        expect(() =>
          validateGdtFeatureControlFrame({
            ...basePos,
            characteristic: runout,
            modifier: mod,
            datums: [{ label: 'A' }],
          }),
        ).toThrow(/forbids MMC\/LMC/);
      }
    }

    expect(() =>
      validateGdtFeatureControlFrame({ ...basePos, datums: [{ label: 'A' }, { label: 'A' }] }),
    ).toThrow(/duplicate/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }],
      }),
    ).toThrow(/at most 3/);
    expect(() =>
      validateGdtFeatureControlFrame({ ...basePos, datums: [{ label: 'O' }] }),
    ).toThrow(/Invalid ISO 1101 datum/);
    expect(() =>
      validateGdtFeatureControlFrame({ ...basePos, datums: [{ label: 'Q' }] }),
    ).toThrow(/Invalid ISO 1101 datum/);
    expect(() =>
      validateGdtFeatureControlFrame(basePos, new Set(['A'])),
    ).toThrow(/undefined datum "B"/);

    expect(() => validateGdtFeatureControlFrame({ ...basePos, toleranceMm: 0 })).toThrow(/toleranceMm/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, toleranceMm: -0.01 })).toThrow(/toleranceMm/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, toleranceMm: Number.NaN })).toThrow(/toleranceMm/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, id: ' ' })).toThrow(/id and viewId/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, viewId: ' ' })).toThrow(/id and viewId/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, characteristic: 'bogus' as never })).toThrow(/Unsupported GD&T/);
    expect(() => validateGdtFeatureControlFrame({ ...basePos, modifier: 'BAD' as never })).toThrow(/must be 'RFS'/);
    expect(() =>
      validateGdtFeatureControlFrame({ ...basePos, datums: [{ label: 'A', modifier: 'BAD' as never }] }),
    ).toThrow(/must be 'RFS'/);
    expect(() =>
      validateGdtFeatureControlFrame({ ...basePos, offsetSheetMm: [Number.POSITIVE_INFINITY, 0] }),
    ).toThrow(/finite 2D/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'invalid' as never, nominalMm: 10, upperDevMm: 0.01, lowerDevMm: 0 },
      }),
    ).toThrow(/featureOfSize kind/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'internal-hole', nominalMm: 0, upperDevMm: 0.01, lowerDevMm: 0 },
      }),
    ).toThrow(/invalid size limits/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'internal-hole', nominalMm: 10, upperDevMm: -0.02, lowerDevMm: 0.01 },
      }),
    ).toThrow(/invalid size limits/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'internal-hole', nominalMm: 0.005, upperDevMm: 0, lowerDevMm: -0.01 },
      }),
    ).toThrow(/minimum size must be > 0/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'internal-hole', nominalMm: 10, upperDevMm: 0.015, lowerDevMm: 0, actualMm: 10.02 },
      }),
    ).toThrow(/outside limits/);
    expect(() =>
      validateGdtFeatureControlFrame({
        ...basePos,
        featureOfSize: { kind: 'internal-hole', nominalMm: 10, upperDevMm: 0.015, lowerDevMm: 0, actualMm: 9.99 },
      }),
    ).toThrow(/outside limits/);
  });

  it('formats horology (0.1 um), machining (1 um) and leather (0.05 mm) precision across mm/um/in with exact 25.4 parity', () => {
    expect(formatGdtToleranceValue(0.002, 'horology', 'mm')).toBe('0.0020');
    expect(formatGdtToleranceValue(0.002, 'horology', 'um')).toBe('2.0 µm');
    expect(formatGdtToleranceValue(25.4, 'horology', 'in')).toBe('1.00000"');

    expect(formatGdtToleranceValue(0.025, 'machining', 'mm')).toBe('0.025');
    expect(formatGdtToleranceValue(0.025, 'machining', 'um')).toBe('25 µm');
    expect(formatGdtToleranceValue(25.4, 'machining', 'in')).toBe('1.0000"');

    expect(formatGdtToleranceValue(0.25, 'leather', 'mm')).toBe('0.25');
    expect(formatGdtToleranceValue(0.25, 'leather', 'um')).toBe('250 µm');
    expect(formatGdtToleranceValue(25.4, 'leather', 'in')).toBe('1.000"');

    expect(() => formatGdtToleranceValue(Number.NaN, 'machining', 'mm')).toThrow(/finite number/);
  });

  it('builds exact pure-vector ISO 1101 icons, Ø, Ⓜ/Ⓛ and equilateral Datum Feature Triangles', () => {
    expect(GDT_CHARACTERISTIC_IDS).toEqual([
      'flatness',
      'perpendicularity',
      'parallelism',
      'concentricity',
      'position',
      'circular-runout',
      'total-runout',
    ]);
    expect(GDT_FCF_HEIGHT_MM).toBe(6.0);

    // Exact coordinate assertions for all 7 characteristic icons at (50, 50), cellSize = 6.0 (r = 1.68)
    expect(buildGdtCharacteristicIconCurves('flatness', [50, 50]).map(roundCurve)).toEqual([
      {
        kind: 'polyline',
        points: [
          [47.72, 49.04],
          [51.56, 49.04],
          [52.28, 50.96],
          [48.44, 50.96],
        ],
        closed: true,
      },
    ]);
    expect(buildGdtCharacteristicIconCurves('perpendicularity', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'line', start: [48.32, 48.572], end: [51.68, 48.572] },
      { kind: 'line', start: [50, 48.572], end: [50, 51.512] },
    ]);
    expect(buildGdtCharacteristicIconCurves('parallelism', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'line', start: [48.488, 48.572], end: [50, 51.428] },
      { kind: 'line', start: [50, 48.572], end: [51.512, 51.428] },
    ]);
    expect(buildGdtCharacteristicIconCurves('concentricity', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'circle', center: [50, 50], radius: 1.68 },
      { kind: 'circle', center: [50, 50], radius: 0.84 },
    ]);
    expect(buildGdtCharacteristicIconCurves('position', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'circle', center: [50, 50], radius: 1.2096 },
      { kind: 'line', start: [48.068, 50], end: [51.932, 50] },
      { kind: 'line', start: [50, 48.068], end: [50, 51.932] },
    ]);
    expect(buildGdtCharacteristicIconCurves('circular-runout', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'line', start: [48.74, 48.572], end: [51.26, 51.428] },
      { kind: 'line', start: [51.26, 51.428], end: [50.42, 51.2264] },
      { kind: 'line', start: [51.26, 51.428], end: [51.0584, 50.504] },
    ]);
    expect(buildGdtCharacteristicIconCurves('total-runout', [50, 50]).map(roundCurve)).toEqual([
      { kind: 'line', start: [48.32, 48.656], end: [50, 48.656] },
      { kind: 'line', start: [48.32, 48.656], end: [50, 51.344] },
      { kind: 'line', start: [50, 51.344], end: [49.328, 51.1424] },
      { kind: 'line', start: [50, 51.344], end: [49.832, 50.588] },
      { kind: 'line', start: [50, 48.656], end: [51.68, 51.344] },
      { kind: 'line', start: [51.68, 51.344], end: [51.008, 51.1424] },
      { kind: 'line', start: [51.68, 51.344], end: [51.512, 50.588] },
    ]);

    expect(buildDiameterSymbolCurves([10, 10]).map(roundCurve)).toEqual([
      { kind: 'circle', center: [10, 10], radius: 0.988 },
      { kind: 'line', start: [9.2615, 8.8638], end: [10.7385, 11.1362] },
    ]);
    expect(buildMaterialModifierCurves('RFS', [10, 10])).toEqual([]);
    expect(buildMaterialModifierCurves('MMC', [10, 10]).map(roundCurve)).toEqual([
      { kind: 'circle', center: [10, 10], radius: 1.44 },
      {
        kind: 'polyline',
        points: [
          [9.2512, 9.2512],
          [9.2512, 10.7488],
          [10, 9.8877],
          [10.7488, 10.7488],
          [10.7488, 9.2512],
        ],
        closed: false,
      },
    ]);
    expect(buildMaterialModifierCurves('LMC', [10, 10]).map(roundCurve)).toEqual([
      { kind: 'circle', center: [10, 10], radius: 1.44 },
      {
        kind: 'polyline',
        points: [
          [9.4758, 10.7488],
          [9.4758, 9.2512],
          [10.6365, 9.2512],
        ],
        closed: false,
      },
    ]);

    // Exact equilateral triangle check (all 3 edges === 3.2 mm <= 1e-12 mm)
    const tri = buildDatumTrianglePolygon([100, 50], [0, -1]);
    expect(Math.abs(dist2D(tri[0], tri[1]) - GDT_DATUM_TRIANGLE_BASE_MM)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(dist2D(tri[1], tri[2]) - GDT_DATUM_TRIANGLE_BASE_MM)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(dist2D(tri[2], tri[0]) - GDT_DATUM_TRIANGLE_BASE_MM)).toBeLessThanOrEqual(1e-12);
    expect(tri[0][0]).toBeCloseTo(98.4, 9);
    expect(tri[1][0]).toBeCloseTo(101.6, 9);
    expect(Math.abs(tri[2][1] - (50 - GDT_DATUM_TRIANGLE_HEIGHT_MM))).toBeLessThanOrEqual(1e-12);
  });

  it('H15-T4 Traps #3 & #4: enforces exact GD&T geometry, zero-G-code Bridgeport DRO, 762x305x406 travel check, concentric centermarks <= 1e-4 mm & strict construction-only layer isolation', () => {
    const dro = buildBridgeportDroTable(
      [
        { holeId: 'H1', worldPositionMm: [80, 40], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU', notes: 'Spot first' },
        { holeId: 'H2', worldPositionMm: [60, 60], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
        { holeId: 'H3', worldPositionMm: [40, 40], diameterMm: 6.0, depthMm: 15, through: true, callout: 'Drill Ø6.0 mm THRU' },
        { holeId: 'H4', worldPositionMm: [60, 20], diameterMm: 6.0, depthMm: 10, through: false, callout: 'Tap M6x1.0' },
      ],
      [0, 0, 0],
    );
    expect(dro.boltCircles).toHaveLength(1);
    expect(Math.abs(dro.boltCircles[0]!.boltCircleDiameterMm - 40)).toBeLessThanOrEqual(1e-6);

    const droSpec: DrawingDroHoleTableSpec = {
      enabled: true,
      datumLabel: 'DATUM A/B ZERO',
      datumOriginMm: dro.datumOriginMm,
      machineClass: dro.machineClass,
      displayUnit: 'mm',
      holes: dro.holes,
      boltCircles: dro.boltCircles,
      travelWarnings: dro.travelWarnings,
      tagViewId: 'top',
    };

    const viewScale = 1.0;
    const viewOrigin: readonly [number, number] = [50, 60];
    const overlay = buildGdtSheetOverlay({
      precisionProfile: 'machining',
      displayUnit: 'mm',
      datums: [
        { id: 'dA', label: 'A', viewId: 'front', anchorModelMm: [60, 0], stemDirection: [0, -2], stemLengthSheetMm: 8 },
        { id: 'dB', label: 'B', viewId: 'top', anchorModelMm: [60, 0], stemDirection: [0, -1] },
        { id: 'dC', label: 'C', viewId: 'top', anchorModelMm: [0, 40], stemDirection: [-1, 0] },
      ],
      featureControlFrames: [
        { id: 'f1', viewId: 'front', characteristic: 'flatness', toleranceMm: 0.01, anchorModelMm: [120, 0] },
        {
          id: 'f2',
          viewId: 'top',
          characteristic: 'position',
          toleranceMm: 0.05,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A' }, { label: 'B', modifier: 'MMC' }, { label: 'C' }],
          anchorModelMm: [80, 40],
          offsetSheetMm: [-25, 14],
        },
        {
          id: 'f3',
          viewId: 'top',
          characteristic: 'concentricity',
          toleranceMm: 0.015,
          datums: [{ label: 'A' }],
          anchorModelMm: [60, 40],
        },
      ],
      droHoleTable: droSpec,
      viewTransforms: {
        top: { originSheetMm: viewOrigin, viewScale },
        front: { originSheetMm: [50, 20], viewScale },
      },
    });

    // H15-T4 Trap #4: STRICT LightBurn CUT / VISIBLE isolation & exact construction styles
    expect(overlay.layers.map((l) => l.name)).toEqual([GDT_LAYER_NAME, CENTERMARK_LAYER_NAME, HOLE_TABLE_LAYER_NAME]);
    expect(overlay.layers[0]!.strokeHexOverride).toBe('#14408C');
    expect(overlay.layers[0]!.dxfAciOverride).toBe(5);
    expect(overlay.layers[1]!.strokeHexOverride).toBe('#A61F1F');
    expect(overlay.layers[1]!.dxfAciOverride).toBe(1);
    expect(overlay.layers[2]!.strokeHexOverride).toBe('#0D0D0D');
    expect(overlay.layers[2]!.dxfAciOverride).toBe(7);
    for (const layer of overlay.layers) {
      expect(layer.operation).toBe('construction');
    }

    // Exact Datum Feature [A] box, stem & label verification (anchor at [50+60, 20+0] = [110, 20], stem down 8mm)
    const gdtLayer = overlay.layers[0]!;
    const datumAStem = gdtLayer.contours.find((c) => c.id.startsWith('datum-stem-A:'))!;
    expect(roundCurve(datumAStem.curves[0]!)).toEqual({
      kind: 'line',
      start: [110, roundVal(20 - GDT_DATUM_TRIANGLE_HEIGHT_MM)],
      end: [110, roundVal(20 - GDT_DATUM_TRIANGLE_HEIGHT_MM - 8)],
    });
    const datumALabel = overlay.pdfTexts.find((t) => t.text === 'A' && t.fontSizeMm === 3.0)!;
    expect(datumALabel.bold).toBe(true);
    expect(datumALabel.align).toBe('center');
    expect(datumALabel.positionMm[0]).toBeCloseTo(110, 4);
    expect(datumALabel.positionMm[1]).toBeCloseTo(20 - GDT_DATUM_TRIANGLE_HEIGHT_MM - 8 - 3 - 1.1, 4);

    // Exact FCF #1 (flatness, default offset [10, 10]) & FCF #2 (negative offset [-25, 14], Ø, MMC, datum B MMC)
    const f1BoxEdges = gdtLayer.contours.filter((c) => c.id.startsWith('fcf-box-f1:'));
    expect(f1BoxEdges).toHaveLength(4);
    // anchor = [170, 20], boxX0 = 180, boxY0 = 30, boxY1 = 36
    const f1Bottom = f1BoxEdges[0]!.curves[0]!;
    expect(f1Bottom.kind).toBe('line');
    if (f1Bottom.kind === 'line') {
      expect(f1Bottom.start[0]).toBeCloseTo(180, 4);
      expect(f1Bottom.start[1]).toBeCloseTo(30, 4);
      expect(f1Bottom.end[0]).toBeGreaterThan(196);
    }
    expect(gdtLayer.contours.some((c) => c.id.startsWith('fcf-dia-f2:'))).toBe(true);
    expect(gdtLayer.contours.some((c) => c.id.startsWith('fcf-mod-f2:'))).toBe(true);
    expect(gdtLayer.contours.some((c) => c.id.startsWith('fcf-dmod-f2:'))).toBe(true);
    expect(gdtLayer.contours.some((c) => c.id.startsWith('fcf-dia-f3:'))).toBe(true); // concentricity defaults diameterZone=true
    expect(overlay.pdfTexts.some((t) => t.text === '0.010')).toBe(true);
    expect(overlay.pdfTexts.some((t) => t.text === '0.050')).toBe(true);
    expect(overlay.pdfTexts.some((t) => t.text === '0.015')).toBe(true);
    // 3 datum triangles + 3 FCF arrowheads = 6 filled polygons
    expect(overlay.pdfFills).toHaveLength(6);

    // Exact PCD circle & concentric centermarks <= 1e-4 mm vs true (110, 100)
    const cmLayer = overlay.layers[1]!;
    const pcdContour = cmLayer.contours.find((c) => c.id.startsWith('pcd-ring-'))!;
    expect(roundCurve(pcdContour.curves[0]!)).toEqual({
      kind: 'circle',
      center: [110, 100],
      radius: 20,
    });
    const pcdArms = cmLayer.contours.filter((c) => c.id.startsWith('pcd-cm-'));
    expect(pcdArms).toHaveLength(2);
    expect(roundCurve(pcdArms[0]!.curves[0]!)).toEqual({
      kind: 'line',
      start: [105, 100],
      end: [115, 100],
    });
    expect(roundCurve(pcdArms[1]!.curves[0]!)).toEqual({
      kind: 'line',
      start: [110, 95],
      end: [110, 105],
    });

    // Exact numbered hole-tag balloons H1..H4 on HOLE_TABLE layer
    const htLayer = overlay.layers[2]!;
    expect(htLayer.contours.filter((c) => c.id.startsWith('hole-tag-'))).toHaveLength(8); // 4 * (leader + circle)
    expect(overlay.tableText).toContain('H1');
    expect(overlay.tableText).toContain('H4');
    expect(overlay.forbiddenCncTokens).toEqual([]);

    // Fallback overlay when viewTransforms is empty (maps model coords 1:1, empty layers omitted)
    const emptyOverlay = buildGdtSheetOverlay({
      precisionProfile: 'machining',
      displayUnit: 'mm',
      viewTransforms: {},
    });
    expect(emptyOverlay.layers).toEqual([]);
    const unmappedOverlay = buildGdtSheetOverlay({
      precisionProfile: 'machining',
      displayUnit: 'mm',
      featureControlFrames: [{ id: 'f0', viewId: 'missing', characteristic: 'flatness', toleranceMm: 0.02, anchorModelMm: [10, 10] }],
      droHoleTable: { ...droSpec, tagViewId: undefined },
      viewTransforms: {},
    });
    expect(unmappedOverlay.layers.length).toBe(3);

    // Exact Bridgeport DRO Hole Table geometry & dual-unit text verification
    const tblMm = renderBridgeportDroHoleTable(droSpec, [20, 260], 360, 'machining');
    expect(tblMm.forbiddenCncTokens).toEqual([]);
    expect(findForbiddenCncCodeTokens(tblMm.tableText)).toEqual([]);
    expect(tblMm.travelWarnings).toEqual([]);
    expect(tblMm.layers).toHaveLength(1);
    expect(tblMm.layers[0]!.name).toBe(HOLE_TABLE_LAYER_NAME);
    expect(tblMm.layers[0]!.operation).toBe('construction');
    // 4 outer box + 7 col dividers + 1 hdr line + 3 row dividers = 15 lines
    expect(tblMm.layers[0]!.contours).toHaveLength(15);
    expect(tblMm.tableText).toContain('BRIDGEPORT SERIES I MANUAL DRO HOLE COORDINATE TABLE — DATUM A/B ZERO');
    expect(tblMm.tableText).toContain('ORIGIN (0.000, 0.000, 0.000) mm | TRAVEL LIMIT 762x305x406 mm');
    expect(tblMm.tableText).toContain('ID | X (mm) | Y (mm) | X (in) | Y (in) | Ø (mm) | DEPTH | CALLOUT');
    expect(tblMm.tableText).toContain('THRU');
    expect(tblMm.tableText).toContain('10.000'); // blind hole H4 depth
    expect(tblMm.tableText).toContain('BOLT CIRCLE BCD-1: PCD Ø40.000 mm (1.5748 in), 4x Ø6.000 mm @ (60.000, 40.000) mm');
    expect(tblMm.tableText).toContain('BRIDGEPORT SERIES I TRAVEL CHECK (762x305x406 mm): WITHIN ENVELOPE');
    expect(tblMm.tableText).toContain((80 / 25.4).toFixed(4));

    // Exact outer rect coordinates of DRO table: x=[20..380], top=249, bot=249 - 5*5.4 = 222
    const droBox = tblMm.layers[0]!.contours.filter((c) => c.id.startsWith('dro-box:'));
    expect(droBox).toHaveLength(4);
    expect(roundCurve(droBox[0]!.curves[0]!)).toEqual({ kind: 'line', start: [20, 222], end: [380, 222] });
    expect(roundCurve(droBox[2]!.curves[0]!)).toEqual({ kind: 'line', start: [380, 249], end: [20, 249] });

    const tblIn = renderBridgeportDroHoleTable({ ...droSpec, displayUnit: 'in' }, [20, 260], 360, 'machining');
    expect(tblIn.tableText).toContain('ID | X (in) | Y (in) | X (mm) | Y (mm) | Ø (in) | DEPTH | CALLOUT');
    expect(tblIn.tableText).toContain('80.000');
    expect(tblIn.tableText).toContain((80 / 25.4).toFixed(4));
    expect(tblIn.forbiddenCncTokens).toEqual([]);

    const tblUm = renderBridgeportDroHoleTable({ ...droSpec, displayUnit: 'um' }, [20, 260], 360, 'horology');
    expect(tblUm.tableText).toContain('ID | X (µm) | Y (µm) | X (in) | Y (in) | Ø (µm) | DEPTH | CALLOUT');
    expect(tblUm.tableText).toContain('80000.0');
    expect(tblUm.forbiddenCncTokens).toEqual([]);

    // H15-T4 Trap #3 Negative Controls: X/Y/Z travel warnings & G/M-code rejection
    const oversizeSpec: DrawingDroHoleTableSpec = {
      ...droSpec,
      travelWarnings: ['Existing Y-travel warning'],
      holes: [
        {
          ...dro.holes[0]!,
          xMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm + 25,
          yMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm + 10,
          depthMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm + 5,
          through: false,
        },
        {
          ...dro.holes[1]!,
          xMm: -10,
          yMm: -5,
          depthMm: 10,
          through: true,
        },
      ],
    };
    const warnings = validateDroHoleTableSpec(oversizeSpec);
    expect(warnings.filter((w) => w.includes('Y-travel'))).toHaveLength(1); // deduplicated!
    expect(warnings.some((w) => w.includes('X-travel') && w.includes('762 mm'))).toBe(true);
    expect(warnings.some((w) => w.includes('Z-travel') && w.includes('406 mm'))).toBe(true);
    const tblWarn = renderBridgeportDroHoleTable(oversizeSpec, [20, 260], 360, 'machining');
    expect(tblWarn.tableText).toContain('TRAVEL WARNING:');
    expect(tblWarn.pdfTexts.some((t) => t.text.startsWith('TRAVEL WARNING:') && t.color?.r === 0.72)).toBe(true);
    expect(tblWarn.forbiddenCncTokens).toEqual([]);

    // Injecting CNC G/M-code tokens in datumLabel, machineClass, callout, notes, or travelWarnings throws RangeError!
    expect(() => validateDroHoleTableSpec({ ...droSpec, datumLabel: 'G54 WORK ZERO' })).toThrow(/forbids CNC G\/M-code/);
    expect(() => validateDroHoleTableSpec({ ...droSpec, machineClass: 'Bridgeport G00' })).toThrow(/forbids CNC G\/M-code/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, travelWarnings: ['Check M05 spindle'] }),
    ).toThrow(/forbids CNC G\/M-code/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, holes: [{ ...dro.holes[0]!, callout: 'G01 Drill M03 S1200' }] }),
    ).toThrow(/forbids CNC G\/M-code/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, holes: [{ ...dro.holes[0]!, notes: 'Run G55 offset' }] }),
    ).toThrow(/forbids CNC G\/M-code/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, holes: [{ ...dro.holes[0]!, holeId: ' ' }] }),
    ).toThrow(/holeId/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, holes: [{ ...dro.holes[0]!, xMm: Number.NaN }] }),
    ).toThrow(/invalid numeric/);
    expect(() =>
      validateDroHoleTableSpec({ ...droSpec, holes: [{ ...dro.holes[0]!, diameterMm: 0 }] }),
    ).toThrow(/invalid numeric/);
  });
});
