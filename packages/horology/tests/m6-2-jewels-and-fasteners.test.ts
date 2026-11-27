import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import { HorologyMathError } from '../src/iso-286.js';
import {
  buildFrictionJewelSolid,
  buildJewelPocketHoleTool,
  DEFAULT_JEWEL_ENDSHAKE_BOUNDS_MM,
  DEFAULT_JEWEL_SIDESHAKE_BOUNDS_MM,
  evaluateJewelBearingFit,
  type AxialEndshakeStackInput,
  type JewelBearingSpec,
} from '../src/jewels/jewel-bearings.js';
import {
  buildSteadyPinSolid,
  buildWatchMicroScrewSolid,
  getMicroScrewEnvelope,
  ISO_MINIATURE_SCREW_ENVELOPES,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  WATCH_SCREW_ENVELOPES,
  type IsoMiniatureScrewDesignation,
  type WatchScrewDesignation,
} from '../src/jewels/micro-fasteners.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M6.2 Friction-Jewel Bearings, Sideshake/Endshake & Watch Micro-Fasteners', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('H-04 evaluates friction-jewel press-fit (0.010 mm default), radial sideshake, and axial endshake to <= 1e-9 with reference-default & owner-verified-nihs tags', () => {
    const spec: JewelBearingSpec = Object.freeze({
      id: 'escape-wheel-lower',
      jewelOdMm: 1.00,
      jewelThicknessMm: 0.24,
      jewelHoleDiameterMm: 0.140,
      pivotDiameterMm: 0.130,
      jewelOdTolMm: [-0.001, 0.001] as const,
      reamedHoleTolMm: [-0.002, 0.002] as const,
      jewelHoleTolMm: [-0.001, 0.001] as const,
      pivotDiaTolMm: [-0.0015, 0.0015] as const,
      hasOilSink: true,
    });
    const endshakeInput: AxialEndshakeStackInput = Object.freeze({
      mainplateSeatZMm: 0.60,
      mainplateSeatTolMm: [-0.002, 0.002] as const,
      bridgeStandHeightMm: 1.20,
      bridgeStandTolMm: [-0.002, 0.002] as const,
      arborShoulderToShoulderMm: 1.30,
      arborShoulderTolMm: [-0.002, 0.002] as const,
      lowerJewelProtrusionMm: 0.24,
      lowerJewelTolMm: [-0.001, 0.001] as const,
      upperJewelProtrusionMm: 0.24,
      upperJewelTolMm: [-0.001, 0.001] as const,
    });

    const report = evaluateJewelBearingFit(spec, endshakeInput);

    expect(report.specId).toBe('escape-wheel-lower');
    expect(report.sourceTag).toBe('reference-default');
    expect(report.citationNote).toContain('OWNER-INPUTS.md');
    expect(report.citationNote).toContain('NIHS 04-04');

    // Press-fit closed form: nominal = 1.00 - 0.99 = 0.010 mm, WC half-band = 0.001 + 0.002 = 0.003 mm
    expect(report.pressFit.holeDiameterMm).toBeCloseTo(0.99, 12);
    expect(report.pressFit.isDefaultRule).toBe(true);
    expect(Math.abs(report.pressFitStack.nominalMm - 0.010)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report.pressFitStack.worstCase.symmetricHalfBandMm - 0.003)).toBeLessThanOrEqual(
      1e-9,
    );
    const expectedPressSigma = Math.hypot(0.001 / 3, 0.002 / 3);
    expect(Math.abs(report.pressFitStack.rss.sigmaMm - expectedPressSigma)).toBeLessThanOrEqual(1e-9);
    expect(report.pressFitStack.worstCase.minMm).toBeGreaterThan(0);

    // Sideshake closed form: nominal = 0.140 - 0.130 = 0.010 mm, WC = [0.0075, 0.0125] inside [0.005, 0.015]
    expect(DEFAULT_JEWEL_SIDESHAKE_BOUNDS_MM).toEqual([0.005, 0.015]);
    expect(Math.abs(report.sideshakeStack.nominalMm - 0.010)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report.sideshakeStack.worstCase.minMm - 0.0075)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report.sideshakeStack.worstCase.maxMm - 0.0125)).toBeLessThanOrEqual(1e-9);
    expect(report.sideshakeStack.capability?.withinSpecWorstCase).toBe(true);
    expect(report.sideshakeStack.capability?.withinSpecRss).toBe(true);

    // Endshake closed form: nominal = 0.60 + 1.20 - 1.30 - 0.24 - 0.24 = 0.020 mm, WC half = 0.008 -> [0.012, 0.028] inside [0.010, 0.030]
    expect(DEFAULT_JEWEL_ENDSHAKE_BOUNDS_MM).toEqual([0.010, 0.030]);
    expect(report.endshakeStack).toBeDefined();
    expect(Math.abs(report.endshakeStack!.nominalMm - 0.020)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(report.endshakeStack!.worstCase.symmetricHalfBandMm - 0.008)).toBeLessThanOrEqual(
      1e-9,
    );
    const expectedEndSigma = Math.sqrt(3 * (0.002 / 3) ** 2 + 2 * (0.001 / 3) ** 2);
    expect(Math.abs(report.endshakeStack!.rss.sigmaMm - expectedEndSigma)).toBeLessThanOrEqual(1e-9);
    expect(report.allWithinSpecWorstCase).toBe(true);
    expect(report.allWithinSpecRss).toBe(true);
    expect(report.warnings).toHaveLength(0);

    // Runtime owner-verified NIHS override preserves caller tag and custom press-fit interference
    const ownerReport = evaluateJewelBearingFit({
      ...spec,
      pressFitInterferenceMm: 0.012,
      sourceTag: 'owner-verified-nihs',
      citationNote: 'Owner-verified NIHS 04-04 / Seitz table entry',
    });
    expect(ownerReport.sourceTag).toBe('owner-verified-nihs');
    expect(ownerReport.pressFit.interferenceMm).toBeCloseTo(0.012, 12);
    expect(ownerReport.pressFit.isDefaultRule).toBe(false);
  });

  it('rejects invalid jewel specs (pivot >= hole, negative/zero interference) and flags loose/binding stacks without mutating inputs', () => {
    const validSpec: JewelBearingSpec = Object.freeze({
      id: 'balance-cap',
      jewelOdMm: 1.20,
      jewelThicknessMm: 0.26,
      jewelHoleDiameterMm: 0.10,
      pivotDiameterMm: 0.09,
    });

    // Zero or negative nominal sideshake (pivot >= jewelHole) -> structured HorologyMathError
    expect(() =>
      evaluateJewelBearingFit({ ...validSpec, pivotDiameterMm: 0.10 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluateJewelBearingFit({ ...validSpec, pivotDiameterMm: 0.11 }),
    ).toThrow(HorologyMathError);

    // Negative or zero press-fit interference -> structured HorologyMathError
    expect(() =>
      evaluateJewelBearingFit({ ...validSpec, pressFitInterferenceMm: 0 }),
    ).toThrow(HorologyMathError);
    expect(() =>
      evaluateJewelBearingFit({ ...validSpec, pressFitInterferenceMm: -0.005 }),
    ).toThrow(HorologyMathError);

    // Bore >= OD -> structured HorologyMathError
    expect(() =>
      evaluateJewelBearingFit({ ...validSpec, jewelHoleDiameterMm: 1.20 }),
    ).toThrow(HorologyMathError);

    // Wide tolerance causing worst-case press-fit <= 0 & endshake binding <= 0 emits explicit warnings
    const looseReport = evaluateJewelBearingFit(
      {
        ...validSpec,
        jewelOdTolMm: [-0.006, 0.006],
        reamedHoleTolMm: [-0.006, 0.006],
      },
      {
        mainplateSeatZMm: 0.60,
        mainplateSeatTolMm: [-0.010, 0.010],
        bridgeStandHeightMm: 1.20,
        bridgeStandTolMm: [-0.010, 0.010],
        arborShoulderToShoulderMm: 1.31,
        arborShoulderTolMm: [-0.010, 0.010],
        lowerJewelProtrusionMm: 0.24,
        lowerJewelTolMm: [-0.002, 0.002],
        upperJewelProtrusionMm: 0.24,
        upperJewelTolMm: [-0.002, 0.002],
      },
    );
    expect(looseReport.allWithinSpecWorstCase).toBe(false);
    expect(looseReport.warnings.length).toBeGreaterThanOrEqual(2);
    expect(looseReport.warnings.some((w) => w.includes('Press-fit'))).toBe(true);
    expect(looseReport.warnings.some((w) => w.includes('Axial endshake'))).toBe(true);
  });

  it('builds valid 3D friction-jewel solids (plain & oil-sink) and reamed pocket tools with P-13 = 0', () => {
    const specPlain: JewelBearingSpec = {
      id: 'jewel-plain',
      jewelOdMm: 1.00,
      jewelThicknessMm: 0.25,
      jewelHoleDiameterMm: 0.16,
      pivotDiameterMm: 0.15,
      hasOilSink: false,
    };
    const plain = buildFrictionJewelSolid(kernel, specPlain, [1, 2, 0]);
    expect(plain.isValid).toBe(true);
    expect(plain.hasOilSink).toBe(false);
    expect(plain.maxToleranceMm).toBeLessThanOrEqual(1e-4);
    const expectedPlainVol = Math.PI * (0.5 ** 2 - 0.08 ** 2) * 0.25;
    expect(plain.volumeMm3).toBeCloseTo(expectedPlainVol, 5);

    const oilSink = buildFrictionJewelSolid(kernel, { ...specPlain, id: 'jewel-sink', hasOilSink: true });
    expect(oilSink.isValid).toBe(true);
    expect(oilSink.hasOilSink).toBe(true);
    expect(oilSink.maxToleranceMm).toBeLessThanOrEqual(1e-4);
    // Oil sink removes volume cleanly relative to plain annular jewel
    expect(oilSink.volumeMm3).toBeGreaterThan(0);
    expect(oilSink.volumeMm3).toBeLessThan(plain.volumeMm3);

    const pocket = buildJewelPocketHoleTool(kernel, specPlain, 0.30, [1, 2, 0]);
    expect(pocket.isValid).toBe(true);
    expect(pocket.reamedHoleDiameterMm).toBeCloseTo(0.99, 12);
    expect(pocket.volumeMm3).toBeCloseTo(Math.PI * (0.99 / 2) ** 2 * 0.30, 5);

    kernel.releaseShape(plain.shapeId);
    kernel.releaseShape(oilSink.shapeId);
    kernel.releaseShape(pocket.shapeId);

    // Invalid spec throws before leaking handles
    expect(() =>
      buildFrictionJewelSolid(kernel, { ...specPlain, pivotDiameterMm: 0.20 }),
    ).toThrow(HorologyMathError);
    assertZeroLeaks(kernel);
  }, 30_000);

  it('covers all S0.3–S2.0 watch & M0.6–M2.0 ISO miniature screw envelopes, structural plate adapter, and asymmetric steady-pin validation', () => {
    const watchKeys: readonly WatchScrewDesignation[] = [
      'S0.3', 'S0.4', 'S0.5', 'S0.6', 'S0.7', 'S0.8', 'S0.9',
      'S1.0', 'S1.2', 'S1.4', 'S1.6', 'S1.8', 'S2.0',
    ];
    for (const key of watchKeys) {
      const env = WATCH_SCREW_ENVELOPES[key];
      expect(getMicroScrewEnvelope(key)).toBe(env);
      expect(env.sourceTag).toBe('reference-default');
      expect(env.citationNote).toContain('NIHS 06-10');
      expect(env.tapDrillMm).toBeLessThan(env.majorDiameterMm);
      expect(env.clearanceHoleMm).toBeGreaterThan(env.majorDiameterMm);
      expect(env.headDiameterMm).toBeGreaterThan(env.majorDiameterMm);
      expect(env.counterboreDiameterMm).toBeGreaterThan(env.headDiameterMm);
      expect(env.slotDepthMm).toBeLessThan(env.headHeightMm);
      expect(env.slotWidthMm).toBeLessThan(env.headDiameterMm);
    }

    const isoKeys: readonly IsoMiniatureScrewDesignation[] = [
      'M0.6', 'M0.8', 'M1.0', 'M1.2', 'M1.4', 'M1.6', 'M2.0',
    ];
    for (const key of isoKeys) {
      const env = ISO_MINIATURE_SCREW_ENVELOPES[key];
      expect(getMicroScrewEnvelope(key)).toBe(env);
      expect(env.sourceTag).toBe('reference-default');
      expect(env.tapDrillMm).toBeLessThan(env.majorDiameterMm);
      expect(env.clearanceHoleMm).toBeGreaterThan(env.majorDiameterMm);
    }

    // Structural plate-hole adapter matches Track A WatchPlateScrewHoleSpec without importing Track A
    const clrHole = toPlateScrewHoleSpec({
      id: 'bridge-s1',
      centerXY: [4.2, -1.5],
      designation: 'S1.0',
      role: 'clearance',
    });
    expect(clrHole).toEqual({
      id: 'bridge-s1',
      centerXY: [4.2, -1.5],
      boreDiameterMm: WATCH_SCREW_ENVELOPES['S1.0'].clearanceHoleMm,
      role: 'clearance',
      counterboreDiameterMm: WATCH_SCREW_ENVELOPES['S1.0'].counterboreDiameterMm,
      counterboreDepthMm: WATCH_SCREW_ENVELOPES['S1.0'].headHeightMm + 0.05,
      fastenerLabel: 'S1.0',
    });

    const tapHole = toPlateScrewHoleSpec({
      id: 'plate-s1',
      centerXY: [4.2, -1.5],
      designation: 'S1.0',
      role: 'tapped',
    });
    expect(tapHole.boreDiameterMm).toBe(WATCH_SCREW_ENVELOPES['S1.0'].tapDrillMm);
    expect(tapHole.counterboreDiameterMm).toBeUndefined();

    // Symmetric 2-pin equal-diameter bridge pattern MUST be rejected when enforceAsymmetricFoolproof: true
    const symResult = validateSteadyPinPattern({
      pins: [
        { id: 'p1', centerXY: [-3, 0], diameterMm: 0.6, lengthMm: 1.8, fitDesignation: 'H7/m6' },
        { id: 'p2', centerXY: [3, 0], diameterMm: 0.6, lengthMm: 1.8, fitDesignation: 'H7/m6' },
      ],
      enforceAsymmetricFoolproof: true,
    });
    expect(symResult.is180DegSymmetric).toBe(true);
    expect(symResult.valid).toBe(false);
    expect(symResult.errors.some((e) => e.includes('180°'))).toBe(true);
    expect(symResult.resolvedFits).toHaveLength(2);
    expect(symResult.resolvedFits[0]!.designation).toBe('H7/m6');

    // Asymmetric 2-pin unequal-diameter pattern PASSES foolproof check
    const asymDiaResult = validateSteadyPinPattern({
      pins: [
        { id: 'p1', centerXY: [-3, 0], diameterMm: 0.5, lengthMm: 1.8, fitDesignation: 'H7/m6' },
        { id: 'p2', centerXY: [3, 0], diameterMm: 0.7, lengthMm: 1.8, fitDesignation: 'H7/p6' },
      ],
      enforceAsymmetricFoolproof: true,
    });
    expect(asymDiaResult.is180DegSymmetric).toBe(false);
    expect(asymDiaResult.valid).toBe(true);
    expect(asymDiaResult.errors).toHaveLength(0);

    // Non-centrosymmetric 3-pin layout PASSES foolproof check
    const asymTriResult = validateSteadyPinPattern({
      pins: [
        { id: 'a', centerXY: [0, 0], diameterMm: 0.5, lengthMm: 1.8 },
        { id: 'b', centerXY: [5, 0], diameterMm: 0.5, lengthMm: 1.8 },
        { id: 'c', centerXY: [1.5, 3], diameterMm: 0.5, lengthMm: 1.8 },
      ],
      enforceAsymmetricFoolproof: true,
    });
    expect(asymTriResult.is180DegSymmetric).toBe(false);
    expect(asymTriResult.valid).toBe(true);

    // Too-close pins fail edge-to-edge clearance check
    const tooClose = validateSteadyPinPattern({
      pins: [
        { id: 'x1', centerXY: [0, 0], diameterMm: 0.6, lengthMm: 1.5 },
        { id: 'x2', centerXY: [0.7, 0], diameterMm: 0.6, lengthMm: 1.5 },
      ],
      minEdgeClearanceMm: 0.2,
    });
    expect(tooClose.valid).toBe(false);
    expect(tooClose.minEdgeClearanceMm).toBeCloseTo(0.1, 12);
  });

  it('builds valid 3D watch micro-screw and steady-pin solids across S0.3–S2.0 & M0.6–M2.0 with P-13 = 0', () => {
    const samples: readonly (readonly [WatchScrewDesignation | IsoMiniatureScrewDesignation, number])[] = [
      ['S0.3', 0.8],
      ['S0.8', 2.0],
      ['S2.0', 4.0],
      ['M0.6', 1.5],
      ['M2.0', 5.0],
    ];
    for (const [des, len] of samples) {
      const screw = buildWatchMicroScrewSolid(kernel, des, len, [0, 0, 2]);
      expect(screw.isValid).toBe(true);
      expect(screw.maxToleranceMm).toBeLessThanOrEqual(1e-4);
      expect(screw.volumeMm3).toBeGreaterThan(0);
      kernel.releaseShape(screw.shapeId);
    }

    const pin = buildSteadyPinSolid(kernel, 0.5, 1.8, [1, -1, 0]);
    expect(pin.isValid).toBe(true);
    expect(pin.maxToleranceMm).toBeLessThanOrEqual(1e-4);
    expect(pin.volumeMm3).toBeCloseTo(Math.PI * 0.25 ** 2 * 1.8, 6);
    kernel.releaseShape(pin.shapeId);

    // Invalid inputs throw cleanly with 0 leaked handles
    expect(() => buildWatchMicroScrewSolid(kernel, 'S0.8', -1)).toThrow(HorologyMathError);
    expect(() => buildSteadyPinSolid(kernel, 0, 1.5)).toThrow(HorologyMathError);
    assertZeroLeaks(kernel);
  }, 30_000);
});
