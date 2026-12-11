import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { BRIDGEPORT_SERIES_I_TRAVEL_MM } from '@sjcad/interchange';
import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import type { CamWcsOffset } from '../../src/ir/cam-ir.js';
import { CamValidationError } from '../../src/library/tool-library.js';
import {
  applySe3Point,
  buildFixtureKeepOutBoxes,
  buildMultiSetupWorkholdingPlan,
  buildProperRotationX,
  buildProperRotationY,
  checkToolEnvelopeAgainstKeepOuts,
  computeFlipOpSe3Transform,
  invertSe3Transform,
  KURT_D688_VISE_DEFAULTS_MM,
  validateSe3Transform,
  WORKHOLDING_MACHINE_ENVELOPES,
  type WorkholdingFixtureKind,
  type WorkholdingSe3Transform,
} from '../../src/workholding/index.js';

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

const BILLET_100X60X25: BoundingBox = { min: [0, 0, 0], max: [100, 60, 25] };

function maxVec3Err(a: Vec3, b: Vec3): number {
  return Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
}

function expectBoxClose(actual: BoundingBox, expMin: Vec3, expMax: Vec3): void {
  expect(maxVec3Err(actual.min, expMin)).toBeLessThanOrEqual(1e-10);
  expect(maxVec3Err(actual.max, expMax)).toBeLessThanOrEqual(1e-10);
}

function expectKoClose(
  actual: { readonly id: string; readonly label: string; readonly boundsMm: BoundingBox },
  id: string,
  label: string,
  expMin: Vec3,
  expMax: Vec3,
): void {
  expect(actual.id).toBe(id);
  expect(actual.label).toBe(label);
  expectBoxClose(actual.boundsMm, expMin, expMax);
}

function expectCamErr(fn: () => unknown, code: string, field?: string): void {
  let caught: unknown;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught).toBeInstanceOf(CamValidationError);
  const err = caught as CamValidationError;
  expect(err.code).toBe(code);
  expect(err.message.length).toBeGreaterThan(5);
  if (field !== undefined) expect(err.field).toBe(field);
}

describe('EQ-CAM-012: Multi-Setup Workholding, SE(3) Flip-Op Transfer & Keep-Out Envelopes (Trap W2 / W3)', () => {
  it('reuses BRIDGEPORT_SERIES_I_TRAVEL_MM and exposes exact shop machine envelopes & Kurt D688 defaults', () => {
    expect(WORKHOLDING_MACHINE_ENVELOPES['bridgeport-series-1']).toEqual({
      id: 'bridgeport-series-1',
      label: 'Bridgeport Series I Knee Mill (2/3-Axis DRO)',
      xTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm,
      yTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm,
      zTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm,
      isManualDroOnly: true,
      sourceTag: 'owner-calibrated',
    });
    expect(WORKHOLDING_MACHINE_ENVELOPES['haas-mini-mill']).toEqual({
      id: 'haas-mini-mill',
      label: 'Haas Mini Mill (NGC Class Default)',
      xTravelMm: 406,
      yTravelMm: 356,
      zTravelMm: 381,
      isManualDroOnly: false,
      sourceTag: 'reference-default',
    });
    expect(WORKHOLDING_MACHINE_ENVELOPES['tormach-1100mx']).toEqual({
      id: 'tormach-1100mx',
      label: 'Tormach 1100MX (PathPilot Class Default)',
      xTravelMm: 457,
      yTravelMm: 279,
      zTravelMm: 413,
      isManualDroOnly: false,
      sourceTag: 'reference-default',
    });
    expect(KURT_D688_VISE_DEFAULTS_MM).toEqual({
      jawWidthMm: 152.4,
      jawHeightMm: 44.45,
      maxOpeningMm: 223.5,
      jawThicknessMm: 18.4,
      sourceTag: 'reference-default',
    });
  });

  it('Trap W2: builds exact cardinal & oblique SO(3) rotations with det(R)=+1 and <= 1e-12 SE(3) inverse round-trip', () => {
    expect(buildProperRotationX(0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(buildProperRotationX(90)).toEqual([1, 0, 0, 0, 0, -1, 0, 1, 0]);
    expect(buildProperRotationX(180)).toEqual([1, 0, 0, 0, -1, 0, 0, 0, -1]);
    expect(buildProperRotationX(270)).toEqual([1, 0, 0, 0, 0, 1, 0, -1, 0]);
    expect(buildProperRotationX(-90)).toEqual([1, 0, 0, 0, 0, 1, 0, -1, 0]);
    expect(buildProperRotationX(360)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(buildProperRotationY(0)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(buildProperRotationY(90)).toEqual([0, 0, 1, 0, 1, 0, -1, 0, 0]);
    expect(buildProperRotationY(180)).toEqual([-1, 0, 0, 0, 1, 0, 0, 0, -1]);
    expect(buildProperRotationY(270)).toEqual([0, 0, -1, 0, 1, 0, 1, 0, 0]);

    const r37 = buildProperRotationX(37.5);
    expect(r37[4]).toBeCloseTo(Math.cos((37.5 * Math.PI) / 180), 12);
    expect(r37[5]).toBeCloseTo(-Math.sin((37.5 * Math.PI) / 180), 12);
    expect(r37[7]).toBeCloseTo(Math.sin((37.5 * Math.PI) / 180), 12);
    const obliqueTf: WorkholdingSe3Transform = {
      rotation3x3: r37,
      translationMm: [12.345, -67.89, 23.456],
      determinant: 1,
      maxOrthonormalityError: 0,
    };
    expect(() => validateSe3Transform(obliqueTf)).not.toThrow();
    const inv = invertSe3Transform(obliqueTf);
    expect(Math.abs(inv.determinant - 1)).toBeLessThanOrEqual(1e-12);
    expect(inv.maxOrthonormalityError).toBeLessThanOrEqual(1e-12);
    const probe: Vec3 = [22, 18, 25];
    const mapped = applySe3Point(obliqueTf, probe);
    expect(maxVec3Err(applySe3Point(inv, mapped), probe)).toBeLessThanOrEqual(1e-12);

    const ry = buildProperRotationY(-123.25);
    expect(ry[0]).toBeCloseTo(Math.cos((-123.25 * Math.PI) / 180), 12);
    expect(ry[2]).toBeCloseTo(Math.sin((-123.25 * Math.PI) / 180), 12);
    expect(ry[6]).toBeCloseTo(-Math.sin((-123.25 * Math.PI) / 180), 12);
    expect(() =>
      validateSe3Transform({ rotation3x3: ry, translationMm: [1, 2, 3], determinant: 1, maxOrthonormalityError: 0 }),
    ).not.toThrow();
  });

  it('Trap W2 (Adversarial): strictly rejects reflections (det=-1), non-orthonormal matrices, and non-finite inputs', () => {
    expectCamErr(
      () => validateSe3Transform({ rotation3x3: [-1, 0, 0, 0, 1, 0, 0, 0, 1], translationMm: [0, 0, 0], determinant: -1, maxOrthonormalityError: 0 }),
      'INVALID_WCS_FRAME',
      'rotation3x3',
    );
    expectCamErr(
      () => validateSe3Transform({ rotation3x3: [1, 0.2, 0, 0, 1, 0, 0, 0, 1], translationMm: [0, 0, 0], determinant: 1, maxOrthonormalityError: 0.2 }),
      'INVALID_WCS_FRAME',
      'rotation3x3',
    );
    expectCamErr(
      () => validateSe3Transform({ rotation3x3: [1, 0, 0, 0, 1, 0, 0, 0, 1.0001], translationMm: [0, 0, 0], determinant: 1, maxOrthonormalityError: 0 }),
      'INVALID_WCS_FRAME',
      'rotation3x3',
    );
    expectCamErr(
      () => validateSe3Transform({ rotation3x3: [Number.NaN, 0, 0, 0, 1, 0, 0, 0, 1], translationMm: [0, 0, 0], determinant: 1, maxOrthonormalityError: 0 }),
      'INVALID_WCS_FRAME',
      'rotation3x3',
    );
    expectCamErr(
      () => validateSe3Transform({ rotation3x3: [1, 0, 0, 0, 1, 0, 0, 0, 1], translationMm: [0, Number.POSITIVE_INFINITY, 0], determinant: 1, maxOrthonormalityError: 0 }),
      'INVALID_WCS_FRAME',
      'translationMm',
    );
    expectCamErr(() => buildProperRotationX(Number.NaN), 'INVALID_WCS_FRAME', 'rotaryADeg');
    expectCamErr(() => buildProperRotationY(Number.POSITIVE_INFINITY), 'INVALID_WCS_FRAME', 'rotaryADeg');
    const idTf = computeFlipOpSe3Transform(BILLET_100X60X25, 'single-setup-g54', 0);
    expectCamErr(() => applySe3Point(idTf, [Number.NaN, 0, 0]), 'INVALID_WCS_FRAME', 'point');
    expectCamErr(() => applySe3Point(idTf, [0, Number.POSITIVE_INFINITY, 0]), 'INVALID_WCS_FRAME', 'point');
    expectCamErr(() => applySe3Point(idTf, [0, 0, Number.NEGATIVE_INFINITY]), 'INVALID_WCS_FRAME', 'point');
  });

  it('Trap W2: computes exact Op10 -> Op20 flip-x, flip-y, single-setup, and 4-axis rotary SE(3) transfers (<= 1e-12 mm)', () => {
    const datumBore: Vec3 = [22, 18, 25];
    const singleTf = computeFlipOpSe3Transform(BILLET_100X60X25, 'single-setup-g54', 0);
    expect(applySe3Point(singleTf, datumBore)).toEqual([22, 18, 25]);
    expect(singleTf.translationMm).toEqual([0, 0, 0]);

    const flipXTf = computeFlipOpSe3Transform(BILLET_100X60X25, 'flip-x-180-g55', 180, 1.0, 1.0);
    expect(flipXTf.translationMm).toEqual([0, 60, 24]);
    const pX = applySe3Point(flipXTf, [22, 18, 24]);
    expect(maxVec3Err(pX, [22, 42, 0])).toBeLessThanOrEqual(1e-12);
    expect(maxVec3Err(applySe3Point(invertSe3Transform(flipXTf), pX), [22, 18, 24])).toBeLessThanOrEqual(1e-12);

    const flipYTf = computeFlipOpSe3Transform(BILLET_100X60X25, 'flip-y-180-g55', 180, 1.5, 0.5);
    expect(flipYTf.translationMm).toEqual([100, 0, 23.5]);
    const pY = applySe3Point(flipYTf, [22, 18, 23.5]);
    expect(maxVec3Err(pY, [78, 18, 0])).toBeLessThanOrEqual(1e-12);
    expect(maxVec3Err(applySe3Point(invertSe3Transform(flipYTf), pY), [22, 18, 23.5])).toBeLessThanOrEqual(1e-12);

    for (const aDeg of [0, 90, 180, 270] as const) {
      const rotTf = computeFlipOpSe3Transform(BILLET_100X60X25, 'rotary-a90-g55-g57', aDeg, 0, 0);
      expect(Math.abs(rotTf.determinant - 1)).toBeLessThanOrEqual(1e-12);
      expect(rotTf.maxOrthonormalityError).toBeLessThanOrEqual(1e-12);
      expect(maxVec3Err(applySe3Point(rotTf, [50, 30, 12.5]), [50, 30, 12.5])).toBeLessThanOrEqual(1e-12);
      const pRot = applySe3Point(rotTf, datumBore);
      expect(Math.abs(pRot[0] - 22)).toBeLessThanOrEqual(1e-12);
      expect(maxVec3Err(applySe3Point(invertSe3Transform(rotTf), pRot), datumBore)).toBeLessThanOrEqual(1e-12);
    }
    // Check explicit 90-degree point mapping: [50, 30+10, 12.5] -> [50, 30, 12.5+10]
    const rot90 = computeFlipOpSe3Transform(BILLET_100X60X25, 'rotary-a90-g55-g57', 90);
    expect(maxVec3Err(applySe3Point(rot90, [50, 40, 12.5]), [50, 30, 22.5])).toBeLessThanOrEqual(1e-12);

    expectCamErr(() => computeFlipOpSe3Transform(BILLET_100X60X25, 'flip-x-180-g55', 180, 15, 10), 'INVALID_STOCK', 'op10TopFacingAllowanceMm');
    expectCamErr(() => computeFlipOpSe3Transform(BILLET_100X60X25, 'flip-x-180-g55', 180, -1, 0), 'INVALID_STEP_PARAMETER', 'op10TopAllowanceMm');
    expectCamErr(() => computeFlipOpSe3Transform(BILLET_100X60X25, 'flip-x-180-g55', 180, 0, -1), 'INVALID_STEP_PARAMETER', 'op20TopAllowanceMm');
  });

  it('Trap W3: verifies exact deterministic 3D keep-out box bounds, IDs, and labels for all 5 shop fixtures', () => {
    // 1. Kurt D688 vise (cx=50, halfJawW=76.2 -> x in [-26.2, 126.2], bedZ=-25.4, topZ=19.05)
    const viseKo = buildFixtureKeepOutBoxes('kurt-d688-vise', BILLET_100X60X25, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 25.4,
    });
    expect(viseKo).toHaveLength(5);
    expectKoClose(viseKo[0]!, 'kurt-d688-fixed-jaw', 'Kurt D688 Fixed Jaw', [-26.2, 60, -25.4], [126.2, 78.4, 19.05]);
    expectKoClose(viseKo[1]!, 'kurt-d688-movable-jaw', 'Kurt D688 Movable Jaw', [-26.2, -18.4, -25.4], [126.2, 0, 19.05]);
    expectKoClose(viseKo[2]!, 'kurt-d688-vise-base', 'Kurt D688 Vise Bed', [-26.2, -18.4, -65.4], [126.2, 78.4, -25.4]);
    expectKoClose(viseKo[3]!, 'kurt-d688-parallel-front', 'Precision Parallel (Front)', [-26.2, 0, -25.4], [126.2, 6.35, 0]);
    expectKoClose(viseKo[4]!, 'kurt-d688-parallel-back', 'Precision Parallel (Back)', [-26.2, 53.65, -25.4], [126.2, 60, 0]);

    // Narrow Y stock (dy=12 -> parT = 0.25*12 = 3.0 < 6.35) & wide X stock (dx=200 > 152.4 -> halfJawW=100)
    const customVise = buildFixtureKeepOutBoxes('kurt-d688-vise', { min: [0, 0, 0], max: [200, 12, 20] }, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 20,
    });
    expect(customVise[0]!.boundsMm.min[0]).toBe(0);
    expect(customVise[0]!.boundsMm.max[0]).toBe(200);
    expect(customVise[3]!.boundsMm.max[1]).toBe(3);
    expect(customVise[4]!.boundsMm.min[1]).toBe(9);

    // Zero parallel height -> 3 boxes
    expect(
      buildFixtureKeepOutBoxes('kurt-d688-vise', BILLET_100X60X25, { jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 0 }),
    ).toHaveLength(3);

    // 2. Soft jaws (step=6.35 -> bedZ=-(44.45-6.35)=-38.1, topZ=6.35)
    const softKo = buildFixtureKeepOutBoxes('soft-jaws', BILLET_100X60X25, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 6.35,
    });
    expect(softKo).toHaveLength(3);
    expectKoClose(softKo[0]!, 'soft-jaw-fixed', 'Machinable Soft Jaw (Fixed)', [-26.2, 60, -38.1], [126.2, 85.4, 6.35]);
    expectKoClose(softKo[1]!, 'soft-jaw-movable', 'Machinable Soft Jaw (Movable)', [-26.2, -25.4, -38.1], [126.2, 0, 6.35]);
    expectKoClose(softKo[2]!, 'soft-jaw-step-floor', 'Soft Jaw Machined Step Floor', [-26.2, 0, -68.1], [126.2, 60, 0]);

    // 3. Step clamps (dx=100 -> clampW=30, clampTopZ=25+18=43)
    const clampKo = buildFixtureKeepOutBoxes('step-clamps', BILLET_100X60X25, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 0,
    });
    expect(clampKo).toHaveLength(3);
    expect(clampKo[0]).toEqual({
      id: 'step-clamp-front', label: 'Step / Toe Clamp (Front -Y)',
      boundsMm: { min: [35, -50, 0], max: [65, -10, 43] },
    });
    expect(clampKo[1]).toEqual({
      id: 'step-clamp-back', label: 'Step / Toe Clamp (Back +Y)',
      boundsMm: { min: [35, 70, 0], max: [65, 110, 43] },
    });
    expect(clampKo[2]).toEqual({
      id: 'step-clamp-table-bed', label: 'Mill Table / Subplate Surface',
      boundsMm: { min: [-25, -50, -25.4], max: [125, 110, 0] },
    });
    // Clamp width min/max bounds: dx=40 -> 16, dx=200 -> 32
    const smallClamp = buildFixtureKeepOutBoxes('step-clamps', { min: [0, 0, 0], max: [40, 40, 20] }, { jawWidthMm: 100, jawHeightMm: 40, jawStepOrParallelHeightMm: 0 });
    expect(smallClamp[0]!.boundsMm.max[0] - smallClamp[0]!.boundsMm.min[0]).toBe(16);
    const wideClamp = buildFixtureKeepOutBoxes('step-clamps', { min: [0, 0, 0], max: [200, 40, 20] }, { jawWidthMm: 100, jawHeightMm: 40, jawStepOrParallelHeightMm: 0 });
    expect(wideClamp[0]!.boundsMm.max[0] - wideClamp[0]!.boundsMm.min[0]).toBe(32);

    // 4. Modular fixture plate (dz=25 -> locH=12, cy=30)
    const plateKo = buildFixtureKeepOutBoxes('modular-fixture-plate', BILLET_100X60X25, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 0,
    });
    expect(plateKo).toEqual([
      { id: 'fixture-plate-subplate', label: 'Modular Fixture Subplate', boundsMm: { min: [-30, -30, -25.4], max: [130, 90, 0] } },
      { id: 'fixture-plate-locator-left', label: 'Modular Edge Clamp (Left -X)', boundsMm: { min: [-28, 18, 0], max: [-10, 42, 12] } },
      { id: 'fixture-plate-locator-right', label: 'Modular Edge Clamp (Right +X)', boundsMm: { min: [110, 18, 0], max: [128, 42, 12] } },
    ]);

    // 5. Rotary tombstone (dz=25 -> clampH=13.75)
    const tombKo = buildFixtureKeepOutBoxes('rotary-tombstone-4ax', BILLET_100X60X25, {
      jawWidthMm: 152.4, jawHeightMm: 44.45, jawStepOrParallelHeightMm: 0,
    });
    expect(tombKo).toHaveLength(3);
    expectKoClose(tombKo[0]!, 'tombstone-column', '4-Axis Rotary Tombstone Column', [-25, -20, -60], [125, 80, 0]);
    expectKoClose(tombKo[1]!, 'tombstone-clamp-left', 'Tombstone Work Clamp (Left -X)', [-26, 18, 0], [-10, 42, 13.75]);
    expectKoClose(tombKo[2]!, 'tombstone-clamp-right', 'Tombstone Work Clamp (Right +X)', [110, 18, 0], [126, 42, 13.75]);
  });

  it('Trap W2 & W3: validates clean passing plans, exact WCS frames, Z-stackup closure, and configurable safety margins', () => {
    const fixtures: readonly WorkholdingFixtureKind[] = [
      'kurt-d688-vise', 'soft-jaws', 'step-clamps', 'modular-fixture-plate', 'rotary-tombstone-4ax',
    ];
    for (const fixtureKind of fixtures) {
      const plan = buildMultiSetupWorkholdingPlan({
        fixtureKind,
        machineId: 'haas-mini-mill',
        flipMode: fixtureKind === 'rotary-tombstone-4ax' ? 'rotary-a90-g55-g57' : 'flip-x-180-g55',
        stockBoundsMm: BILLET_100X60X25,
        op10TopFacingAllowanceMm: 1.0,
        op20TopFacingAllowanceMm: 1.0,
      });
      expect(plan.schemaVersion).toBe('1.0.0');
      expect(plan.fixtureKind).toBe(fixtureKind);
      expect(plan.fitsMachineEnvelope).toBe(true);
      expect(plan.collisions).toEqual([]);
      expect(plan.passed).toBe(true);
      expect(plan.warnings).toEqual([]);
      expect(plan.totalKeepOutCount).toBe(plan.setups.reduce((acc, s) => acc + s.keepOutBoxes.length, 0));
      expect(plan.envelopeMarginMm[0]).toBeGreaterThan(0);
      expect(plan.envelopeMarginMm[1]).toBeGreaterThan(0);
      expect(plan.envelopeMarginMm[2]).toBeGreaterThan(0);
    }

    // Exact Kurt D688 flip-y-180 plan & WCS frames & labels & assembly bounds
    const visePlan = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise',
      machineId: 'tormach-1100mx',
      flipMode: 'flip-y-180-g55',
      stockBoundsMm: BILLET_100X60X25,
      jawStepOrParallelHeightMm: 25.4,
      jawHeightMm: 44.45,
      op10TopFacingAllowanceMm: 1.25,
      op20TopFacingAllowanceMm: 0.75,
      clearanceMarginMm: 12.0,
    });
    const [op10, op20] = visePlan.setups;
    expect(op10!.setupId).toBe('op10');
    expect(op10!.label).toBe('Op10 Primary Setup');
    expect(op10!.wcsOffset).toBe('G54');
    expect(op10!.wcsFrame).toEqual({
      gCodeOffset: 'G54', originMm: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, 1],
    });
    expect(op20!.setupId).toBe('op20');
    expect(op20!.label).toBe('Op20 Flip (Y-180°)');
    expect(op20!.wcsOffset).toBe('G55');
    expect(op20!.rotaryADeg).toBe(180);
    expect(op20!.wcsFrame).toEqual({
      gCodeOffset: 'G55', originMm: [100, 0, 23.75], xAxis: [-1, 0, 0], yAxis: [0, 1, 0], zAxis: [0, 0, -1],
    });
    expect(Math.abs(op10!.stackup.partSeatZMm - op10!.stackup.viseBedZMm - 25.4)).toBeLessThanOrEqual(1e-6);
    expect(op10!.stackup.jawTopZMm).toBeCloseTo(19.05, 6);
    expect(op10!.stackup.jawGripDepthMm).toBeCloseTo(19.05, 6);
    expect(op10!.stackup.partTopZMm).toBeCloseTo(25.0, 6);
    expect(op10!.stackup.recommendedClearanceZMm).toBeCloseTo(37.0, 6);
    expect(op20!.stackup.partTopZMm).toBeCloseTo(23.75, 6);
    expectBoxClose(visePlan.assemblyBoundsMm, [-26.2, -18.4, -65.4], [126.2, 78.4, 25]);
    expect(visePlan.envelopeMarginMm[0]).toBeCloseTo(457 - 152.4, 6);
    expect(visePlan.envelopeMarginMm[1]).toBeCloseTo(279 - 96.8, 6);
    expect(visePlan.envelopeMarginMm[2]).toBeCloseTo(413 - 90.4, 6);

    // Rotary setup IDs, labels, WCS progression G56..G59
    const rotaryPlan = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'rotary-tombstone-4ax',
      machineId: 'haas-mini-mill',
      flipMode: 'rotary-a90-g55-g57',
      stockBoundsMm: BILLET_100X60X25,
      primaryWcs: 'G56',
    });
    expect(rotaryPlan.setups.map((s) => s.setupId)).toEqual(['op10', 'op20', 'op30', 'op40']);
    expect(rotaryPlan.setups.map((s) => s.wcsOffset)).toEqual(['G56', 'G57', 'G58', 'G59']);
    expect(rotaryPlan.setups.map((s) => s.rotaryADeg)).toEqual([0, 90, 180, 270]);
    expect(rotaryPlan.setups[1]!.label).toBe('Op20 Rotary Index A90°');

    // Thin stock grip boundary: H=8 -> min(3.0, 0.25*8) = 2.0 mm
    const thinOk = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'bridgeport-series-1', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [60, 40, 8] }, jawStepOrParallelHeightMm: 2.0,
    });
    expect(thinOk.sourceTag).toBe('owner-calibrated');
    expect(thinOk.setups[0]!.stackup.hasSufficientGrip).toBe(true);
    expect(thinOk.passed).toBe(true);

    const thinFail = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'bridgeport-series-1', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [60, 40, 8] }, jawStepOrParallelHeightMm: 1.9,
    });
    expect(thinFail.setups[0]!.stackup.hasSufficientGrip).toBe(false);
    expect(thinFail.passed).toBe(false);
  });

  it('Trap W2 & W3 (Adversarial): flags zero/thin grip, exact jaw/seat strike boundaries, Z_clear, holder/tool collision, WCS collision & XYZ envelope overflows', () => {
    // 1. Zero / negative grip (parallel height > jawHeight)
    const zeroGrip = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 45.0, jawHeightMm: 44.45,
    });
    expect(zeroGrip.setups[0]!.stackup.jawGripDepthMm).toBeCloseTo(-0.55, 6);
    expect(zeroGrip.setups[0]!.stackup.hasSufficientGrip).toBe(false);
    expect(zeroGrip.passed).toBe(false);
    expect(zeroGrip.warnings[0]).toContain('op10: insufficient grip');

    // 2. Jaw-strike exact boundary on soft jaws (jawTop = 6.35; < 7.35 risks strike; >= 8.35 clears 2.0 mm margin)
    const jawStrike = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 6.35, minPlannedCutZMm: 6.0, keepOutSafetyMarginMm: 2.0,
    });
    expect(jawStrike.setups[0]!.stackup.hasJawStrikeRisk).toBe(true);
    expect(jawStrike.warnings.some((w) => w.includes('risks jaw/seat strike'))).toBe(true);
    const fixedHit = jawStrike.collisions.find((c) => c.obstacleId === 'soft-jaw-fixed' && c.component === 'tool');
    expect(fixedHit).toBeDefined();
    expect(fixedHit!.code).toBe('WORKHOLDING_COLLISION');
    expect(fixedHit!.severity).toBe('error');
    expect(fixedHit!.obstacleLabel).toBe('Machinable Soft Jaw (Fixed)');
    expect(fixedHit!.penetrationMm).toBeCloseTo(2.35, 6); // (6.35 + 2.0) - 6.0
    expect(fixedHit!.message).toContain('WORKHOLDING_COLLISION: tool intersects');

    // Exact boundary check with margin=0: cut at 7.35 clears jawStrike (>= 6.35+1.0), cut at 7.34 flags jawStrike
    const jawClearMargin0 = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 6.35, minPlannedCutZMm: 7.35, keepOutSafetyMarginMm: 0,
    });
    expect(jawClearMargin0.setups[0]!.stackup.hasJawStrikeRisk).toBe(false);
    expect(jawClearMargin0.collisions).toEqual([]);
    expect(jawClearMargin0.passed).toBe(true);

    const jawJustUnder = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 6.35, minPlannedCutZMm: 7.34, keepOutSafetyMarginMm: 0,
    });
    expect(jawJustUnder.setups[0]!.stackup.hasJawStrikeRisk).toBe(true);
    expect(jawJustUnder.passed).toBe(false);

    // 3. Floor penetration exact boundary on modular plate (< 0.5 fails, >= 0.5 passes with margin=0)
    const floorHit = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'modular-fixture-plate', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, minPlannedCutZMm: 0.4, keepOutSafetyMarginMm: 0,
    });
    expect(floorHit.setups[0]!.stackup.hasJawStrikeRisk).toBe(true);
    expect(floorHit.passed).toBe(false);

    // 4. Z_CLEAR_BELOW_CLAMP exact boundary on step clamps (clampTop=43, margin=2 -> req=45)
    const clearEq = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, explicitClearanceZMm: 45.0, keepOutSafetyMarginMm: 2.0,
    });
    expect(clearEq.passed).toBe(false);
    const clearFinding = clearEq.collisions.find((c) => c.code === 'Z_CLEAR_BELOW_CLAMP');
    expect(clearFinding!.component).toBe('clearance-plane');
    expect(clearFinding!.penetrationMm).toBe(0);
    expect(clearFinding!.message).toContain('Z_CLEAR_BELOW_CLAMP');

    const clearLow = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, explicitClearanceZMm: 43.5, keepOutSafetyMarginMm: 2.0,
    });
    expect(clearLow.collisions.find((c) => c.code === 'Z_CLEAR_BELOW_CLAMP')!.penetrationMm).toBeCloseTo(1.5, 6);

    // 5. Holder collision with exact penetrationMm & message
    const holderCrash = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: BILLET_100X60X25, toolDiameterMm: 8, holderDiameterMm: 50, toolStickoutMm: 8, minPlannedCutZMm: 20, keepOutSafetyMarginMm: 2.0,
    });
    const holderHit = holderCrash.collisions.find((c) => c.component === 'holder');
    expect(holderHit).toBeDefined();
    expect(holderHit!.code).toBe('WORKHOLDING_COLLISION');
    expect(holderHit!.penetrationMm).toBeCloseTo(17.0, 6); // min(ox, oy=25-(10-2)=17, oz=45-28=17)
    expect(holderHit!.message).toContain('holder intersects');

    // 6. Silent WCS collision rejected; explicit sequential re-probe allowed with warning
    expectCamErr(
      () => buildMultiSetupWorkholdingPlan({ fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'flip-x-180-g55', stockBoundsMm: BILLET_100X60X25, primaryWcs: 'G54', secondaryWcs: 'G54' }),
      'INVALID_WCS_FRAME',
      'secondaryWcs',
    );
    const explicitReprobe = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'flip-x-180-g55', stockBoundsMm: BILLET_100X60X25,
      primaryWcs: 'G54', secondaryWcs: 'G54', allowSequentialSingleWcsReprobe: true,
    });
    expect(explicitReprobe.passed).toBe(true);
    expect(explicitReprobe.warnings[0]).toContain('mandatory re-pickup interlock');

    expectCamErr(
      () => buildMultiSetupWorkholdingPlan({ fixtureKind: 'rotary-tombstone-4ax', machineId: 'haas-mini-mill', flipMode: 'rotary-a90-g55-g57', stockBoundsMm: BILLET_100X60X25, primaryWcs: 'G57' }),
      'INVALID_WCS_FRAME',
      'primaryWcs',
    );
    expectCamErr(
      () => buildMultiSetupWorkholdingPlan({ fixtureKind: 'rotary-tombstone-4ax', machineId: 'haas-mini-mill', flipMode: 'rotary-a90-g55-g57', stockBoundsMm: BILLET_100X60X25, primaryWcs: 'G99' as CamWcsOffset }),
      'INVALID_WCS_FRAME',
      'primaryWcs',
    );
    const rotaryReuse = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'rotary-tombstone-4ax', machineId: 'haas-mini-mill', flipMode: 'rotary-a90-g55-g57', stockBoundsMm: BILLET_100X60X25,
      primaryWcs: 'G57', allowSequentialSingleWcsReprobe: true,
    });
    expect(rotaryReuse.setups.map((s) => s.wcsOffset)).toEqual(['G57', 'G58', 'G59', 'G57']);
    expect(rotaryReuse.warnings[0]).toContain('Sequential WCS reuse');

    // 7. X, Y, and Z machine envelope overflows
    const xOver = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [500, 60, 25] },
    });
    expect(xOver.fitsMachineEnvelope).toBe(false);
    expect(xOver.envelopeMarginMm[0]).toBeCloseTo(406 - 500, 6);
    expect(xOver.warnings.some((w) => w.includes('ENVELOPE_EXCEEDED'))).toBe(true);
    expect(xOver.passed).toBe(false);

    const yOver = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps', machineId: 'tormach-1100mx', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [100, 200, 25] }, // +100 mm clamps -> 300 > 279 Y travel
    });
    expect(yOver.fitsMachineEnvelope).toBe(false);
    expect(yOver.envelopeMarginMm[1]).toBeLessThan(0);

    const zOver = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'modular-fixture-plate', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [100, 60, 370] }, // +25.4 subplate -> 395.4 > 381 Z travel
    });
    expect(zOver.fitsMachineEnvelope).toBe(false);
    expect(zOver.envelopeMarginMm[2]).toBeLessThan(0);

    const bpLong = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'kurt-d688-vise', machineId: 'bridgeport-series-1', flipMode: 'single-setup-g54',
      stockBoundsMm: { min: [0, 0, 0], max: [500, 60, 25] },
    });
    expect(bpLong.fitsMachineEnvelope).toBe(true);
    expect(bpLong.passed).toBe(true);
  });

  it('rejects all invalid stock/parameter edge cases and proves K-08 3x SHA-256 determinism', () => {
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [0, 60, 25] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [100, 0, 25] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [100, 60, 0] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, Number.NaN], max: [100, 60, 25] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [100, 60, Number.POSITIVE_INFINITY] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'bridgeport-series-1', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [100, 230, 25] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'soft-jaws', machineId: 'bridgeport-series-1', flipMode: 'single-setup-g54', stockBoundsMm: { min: [0, 0, 0], max: [100, 230, 25] } }), 'INVALID_STOCK', 'stockBoundsMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 44.45, jawHeightMm: 44.45 }), 'INVALID_STEP_PARAMETER', 'jawStepOrParallelHeightMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'flip-x-180-g55', stockBoundsMm: BILLET_100X60X25, op10TopFacingAllowanceMm: 15, op20TopFacingAllowanceMm: 10 }), 'INVALID_STOCK', 'op10TopFacingAllowanceMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: BILLET_100X60X25, jawWidthMm: 0 }), 'INVALID_STEP_PARAMETER', 'jawWidthMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: BILLET_100X60X25, jawHeightMm: -1 }), 'INVALID_STEP_PARAMETER', 'jawHeightMm');
    expectCamErr(() => buildMultiSetupWorkholdingPlan({ fixtureKind: 'kurt-d688-vise', machineId: 'haas-mini-mill', flipMode: 'single-setup-g54', stockBoundsMm: BILLET_100X60X25, clearanceMarginMm: 0 }), 'INVALID_STEP_PARAMETER', 'clearanceMarginMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 10, holderDiameterMm: 44, toolStickoutMm: 35, minPlannedCutZMm: Number.NaN, clearanceZMm: 40 }), 'INVALID_STEP_PARAMETER', 'clearanceZMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 10, holderDiameterMm: 44, toolStickoutMm: 35, minPlannedCutZMm: 20, clearanceZMm: Number.NaN }), 'INVALID_STEP_PARAMETER', 'clearanceZMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 0, holderDiameterMm: 44, toolStickoutMm: 35, minPlannedCutZMm: 20, clearanceZMm: 40 }), 'INVALID_STEP_PARAMETER', 'toolDiameterMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 10, holderDiameterMm: 0, toolStickoutMm: 35, minPlannedCutZMm: 20, clearanceZMm: 40 }), 'INVALID_STEP_PARAMETER', 'holderDiameterMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 10, holderDiameterMm: 44, toolStickoutMm: 0, minPlannedCutZMm: 20, clearanceZMm: 40 }), 'INVALID_STEP_PARAMETER', 'toolStickoutMm');
    expectCamErr(() => checkToolEnvelopeAgainstKeepOuts(BILLET_100X60X25, [], { toolDiameterMm: 10, holderDiameterMm: 44, toolStickoutMm: 35, minPlannedCutZMm: 20, clearanceZMm: 40, safetyMarginMm: -0.1 }), 'INVALID_STEP_PARAMETER', 'safetyMarginMm');

    // K-08 3x SHA-256 determinism
    const hashes = [0, 1, 2].map(() =>
      sha256(JSON.stringify(buildMultiSetupWorkholdingPlan({
        fixtureKind: 'soft-jaws', machineId: 'haas-mini-mill', flipMode: 'flip-x-180-g55',
        stockBoundsMm: BILLET_100X60X25, jawStepOrParallelHeightMm: 6.35,
      }))),
    );
    expect(hashes[0]).toBe(hashes[1]);
    expect(hashes[1]).toBe(hashes[2]);
  });
});
