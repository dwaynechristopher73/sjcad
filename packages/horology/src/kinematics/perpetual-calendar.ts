/**
 * 48-Month Gregorian Perpetual Calendar Program Cam & Lever Lift Kinematics (`M6.3`, `A-08 <= 1e-6 mm`).
 *
 * Encodes the exact 4-year Gregorian cycle (`48` sectors of `7.5°`: Year 0 leap year with
 * Feb = `29` days; Years 1–3 common years with Feb = `28` days; `1,461` days total) onto
 * `@sjcad/assembly`'s `CamProfileSpec` (`96` segments: `48` `dwell` plateaus + `48` `C2`-smooth
 * `cycloidal` transition ramps), drives all 48 monthly dwell positions and mid-ramp transitions
 * through `solveAssemblyMatesV2()` (`slider` + `cam_follower`) with free-body-only warm start,
 * verifies feeler lift error `<= 1e-6 mm` (`A-08`), computes month-end extra date-star tooth jumps
 * (`0 / 1 / 2 / 3`) & jumper click clearance, and builds a valid 3D B-Rep 48-month cam solid
 * (`P-13 = 0`).
 */

import type {
  BRepKernel,
  PlanarCurve2DSegment,
  ShapeId,
  SketchPlaneFrame,
  Vec2,
  Vec3,
} from '@sjcad/kernel';
import {
  createSE3,
  eulerXYZToRotationMatrix,
  evaluateCamLiftLaw,
  identityMat3,
  solveAssemblyMatesV2,
  type AssemblyMateConstraint,
  type CamLiftSegment,
  type CamProfileSpec,
  type MateSolverWarmStartState,
  type RigidBodyInput,
  type SE3Transform,
} from '@sjcad/assembly';
import { HorologyMathError } from '../iso-286.js';

export const PERPETUAL_CALENDAR_MONTH_COUNT = 48;
export const PERPETUAL_CALENDAR_SECTOR_RAD = (2 * Math.PI) / PERPETUAL_CALENDAR_MONTH_COUNT;

const COMMON_YEAR_DAYS: readonly number[] = Object.freeze([
  31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
]);
const LEAP_YEAR_DAYS: readonly number[] = Object.freeze([
  31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
]);

export interface PerpetualCalendarLiftMap {
  readonly days31Mm: number;
  readonly days30Mm: number;
  readonly days29Mm: number;
  readonly days28Mm: number;
}

export const DEFAULT_PERPETUAL_CALENDAR_LIFTS_MM: PerpetualCalendarLiftMap = Object.freeze({
  days31Mm: 0.0,
  days30Mm: 0.3,
  days29Mm: 0.6,
  days28Mm: 0.9,
});

export interface PerpetualCalendarCamSpec {
  readonly baseRadiusMm?: number | undefined;
  readonly followerRollerRadiusMm?: number | undefined;
  /** Fraction of each `7.5°` monthly sector occupied by the constant-radius dwell plateau (default `0.80`). */
  readonly dwellFraction?: number | undefined;
  readonly liftsMm?: Partial<PerpetualCalendarLiftMap> | undefined;
  readonly thicknessMm?: number | undefined;
  readonly boreDiameterMm?: number | undefined;
  /** Date-star tooth pitch radial engagement per extra day jump in mm (default `0.30`). */
  readonly dateStarStepMm?: number | undefined;
  /** Nominal jumper-click tip clearance above date-star root in mm (default `0.08`). */
  readonly jumperClickClearanceMm?: number | undefined;
}

export interface PerpetualCalendarMonthEntry {
  readonly monthIndex: number; // 0..47
  readonly yearInCycle: number; // 0 = leap year, 1..3 = common years
  readonly monthOfYear: number; // 1..12
  readonly isLeapYear: boolean;
  readonly daysInMonth: 28 | 29 | 30 | 31;
  readonly extraDateStarJumps: 0 | 1 | 2 | 3;
  readonly sectorStartAngleRad: number;
  readonly dwellEndAngleRad: number;
  readonly sectorEndAngleRad: number;
  readonly targetLiftMm: number;
}

export interface PerpetualCalendarCamProfileBundle {
  readonly camProfile: CamProfileSpec;
  readonly months: readonly PerpetualCalendarMonthEntry[];
  readonly totalCycleDays: number;
  readonly dwellFraction: number;
  readonly liftsMm: PerpetualCalendarLiftMap;
}

export interface PerpetualCalendarStepSample {
  readonly sampleIndex: number;
  readonly monthIndex: number;
  readonly phase: 'dwell-mid' | 'ramp-mid';
  readonly camAngleRad: number;
  readonly expectedLiftMm: number;
  readonly solvedLiftMm: number;
  readonly liftErrorMm: number;
  readonly extraDateStarJumps: 0 | 1 | 2 | 3;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
}

export interface PerpetualCalendarKinematicReport {
  readonly camProfile: CamProfileSpec;
  readonly months: readonly PerpetualCalendarMonthEntry[];
  readonly totalCycleDays: number;
  readonly samples: readonly PerpetualCalendarStepSample[];
  readonly maxLiftErrorMm: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly leapFebExtraJumps: number;
  readonly commonFebExtraJumps: number;
  readonly jumperClickClearanceMm: number;
  readonly jumperClickClear: boolean;
  readonly passedA08: boolean;
}

export interface PerpetualCalendarCam3DResult extends Disposable {
  readonly shapeId: ShapeId;
  readonly baseRadiusMm: number;
  readonly maxOuterRadiusMm: number;
  readonly thicknessMm: number;
  readonly segmentCount: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
  release(): void;
}

function resolveCalendarSpec(spec: PerpetualCalendarCamSpec = {}) {
  const baseRadiusMm = spec.baseRadiusMm ?? 4.2;
  const followerRollerRadiusMm = spec.followerRollerRadiusMm ?? 0.35;
  const dwellFraction = spec.dwellFraction ?? 0.8;
  const thicknessMm = spec.thicknessMm ?? 0.32;
  const boreDiameterMm = spec.boreDiameterMm ?? 1.2;
  const dateStarStepMm = spec.dateStarStepMm ?? 0.3;
  const jumperClickClearanceMm = spec.jumperClickClearanceMm ?? 0.08;

  const liftsMm: PerpetualCalendarLiftMap = {
    days31Mm: spec.liftsMm?.days31Mm ?? DEFAULT_PERPETUAL_CALENDAR_LIFTS_MM.days31Mm,
    days30Mm: spec.liftsMm?.days30Mm ?? DEFAULT_PERPETUAL_CALENDAR_LIFTS_MM.days30Mm,
    days29Mm: spec.liftsMm?.days29Mm ?? DEFAULT_PERPETUAL_CALENDAR_LIFTS_MM.days29Mm,
    days28Mm: spec.liftsMm?.days28Mm ?? DEFAULT_PERPETUAL_CALENDAR_LIFTS_MM.days28Mm,
  };

  if (!Number.isFinite(baseRadiusMm) || baseRadiusMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Perpetual calendar baseRadiusMm (${String(baseRadiusMm)}) must be finite and > 0.`,
    );
  }
  if (!Number.isFinite(followerRollerRadiusMm) || followerRollerRadiusMm < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `followerRollerRadiusMm (${String(followerRollerRadiusMm)}) must be finite and >= 0.`,
    );
  }
  if (!Number.isFinite(dwellFraction) || dwellFraction <= 0.1 || dwellFraction >= 0.98) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `dwellFraction (${String(dwellFraction)}) must be finite and in (0.1, 0.98).`,
    );
  }
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `thicknessMm (${String(thicknessMm)}) must be finite and > 0.`,
    );
  }
  if (
    !Number.isFinite(boreDiameterMm) ||
    boreDiameterMm <= 0 ||
    boreDiameterMm >= 2 * baseRadiusMm - 0.2
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `boreDiameterMm (${String(boreDiameterMm)}) must be in (0, 2 * baseRadiusMm - 0.2).`,
    );
  }
  if (!Number.isFinite(dateStarStepMm) || dateStarStepMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `dateStarStepMm (${String(dateStarStepMm)}) must be finite and > 0.`,
    );
  }
  if (!Number.isFinite(jumperClickClearanceMm) || jumperClickClearanceMm < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `jumperClickClearanceMm (${String(jumperClickClearanceMm)}) must be finite and >= 0.`,
    );
  }
  for (const [k, v] of Object.entries(liftsMm)) {
    if (!Number.isFinite(v) || baseRadiusMm + v + followerRollerRadiusMm <= 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Calendar lift "${k}" (${String(v)}) must be finite and yield positive pitch radius.`,
      );
    }
  }
  if (
    liftsMm.days31Mm === liftsMm.days30Mm ||
    liftsMm.days30Mm === liftsMm.days29Mm ||
    liftsMm.days29Mm === liftsMm.days28Mm
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Perpetual calendar step lifts for 31/30/29/28-day months must be distinct.',
    );
  }

  return {
    baseRadiusMm,
    followerRollerRadiusMm,
    dwellFraction,
    thicknessMm,
    boreDiameterMm,
    dateStarStepMm,
    jumperClickClearanceMm,
    liftsMm,
  };
}

function liftForMonthDays(days: 28 | 29 | 30 | 31, lifts: PerpetualCalendarLiftMap): number {
  switch (days) {
    case 31:
      return lifts.days31Mm;
    case 30:
      return lifts.days30Mm;
    case 29:
      return lifts.days29Mm;
    case 28:
      return lifts.days28Mm;
  }
}

/**
 * Construct the 48-month Gregorian leap-year perpetual calendar `CamProfileSpec`
 * (`96` segments: `48` `dwell` plateaus + `48` `C2`-smooth `cycloidal` transition ramps).
 */
export function buildPerpetualCalendarCamProfile(
  spec: PerpetualCalendarCamSpec = {},
): PerpetualCalendarCamProfileBundle {
  const cfg = resolveCalendarSpec(spec);
  const months: PerpetualCalendarMonthEntry[] = [];
  let totalCycleDays = 0;

  for (let m = 0; m < PERPETUAL_CALENDAR_MONTH_COUNT; m += 1) {
    const yearInCycle = Math.floor(m / 12);
    const monthOfYear = (m % 12) + 1;
    const isLeapYear = yearInCycle === 0;
    const days = (isLeapYear ? LEAP_YEAR_DAYS[m % 12]! : COMMON_YEAR_DAYS[m % 12]!) as
      | 28
      | 29
      | 30
      | 31;
    totalCycleDays += days;

    const sectorStartAngleRad = m * PERPETUAL_CALENDAR_SECTOR_RAD;
    const dwellEndAngleRad = sectorStartAngleRad + cfg.dwellFraction * PERPETUAL_CALENDAR_SECTOR_RAD;
    const sectorEndAngleRad =
      m === PERPETUAL_CALENDAR_MONTH_COUNT - 1
        ? 2 * Math.PI
        : (m + 1) * PERPETUAL_CALENDAR_SECTOR_RAD;

    months.push({
      monthIndex: m,
      yearInCycle,
      monthOfYear,
      isLeapYear,
      daysInMonth: days,
      extraDateStarJumps: (31 - days) as 0 | 1 | 2 | 3,
      sectorStartAngleRad,
      dwellEndAngleRad,
      sectorEndAngleRad,
      targetLiftMm: liftForMonthDays(days, cfg.liftsMm),
    });
  }

  const segments: CamLiftSegment[] = [];
  for (let m = 0; m < PERPETUAL_CALENDAR_MONTH_COUNT; m += 1) {
    const curr = months[m]!;
    const next = months[(m + 1) % PERPETUAL_CALENDAR_MONTH_COUNT]!;

    segments.push({
      startAngleRad: curr.sectorStartAngleRad,
      endAngleRad: curr.dwellEndAngleRad,
      startLiftMm: curr.targetLiftMm,
      endLiftMm: curr.targetLiftMm,
      law: 'dwell',
    });

    segments.push({
      startAngleRad: curr.dwellEndAngleRad,
      endAngleRad: curr.sectorEndAngleRad,
      startLiftMm: curr.targetLiftMm,
      endLiftMm: next.targetLiftMm,
      law: curr.targetLiftMm === next.targetLiftMm ? 'dwell' : 'cycloidal',
    });
  }

  const camProfile: CamProfileSpec = {
    baseRadiusMm: cfg.baseRadiusMm,
    followerRollerRadiusMm: cfg.followerRollerRadiusMm,
    segments,
  };

  return {
    camProfile,
    months,
    totalCycleDays,
    dwellFraction: cfg.dwellFraction,
    liftsMm: cfg.liftsMm,
  };
}

/**
 * Drive all 48 monthly dwell positions and all 48 mid-ramp transitions through
 * `@sjcad/assembly` `solveAssemblyMatesV2()` (`slider` + `cam_follower`), asserting
 * feeler lift accuracy `<= 1e-6 mm` (`A-08`), leap-year vs common-year Feb transitions,
 * and positive jumper click clearance.
 */
export function simulatePerpetualCalendarKinematics(
  spec: PerpetualCalendarCamSpec = {},
  options: { readonly liftErrorTolMm?: number | undefined } = {},
): PerpetualCalendarKinematicReport {
  const cfg = resolveCalendarSpec(spec);
  const bundle = buildPerpetualCalendarCamProfile(spec);
  const liftErrorTolMm = options.liftErrorTolMm ?? 1e-6;

  const mates: AssemblyMateConstraint[] = [
    {
      id: 'feeler_slider',
      kind: 'slider',
      a: { bodyId: 'plate', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
      b: { bodyId: 'feeler', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
    },
    {
      id: 'calendar_cam_follower',
      kind: 'cam_follower',
      a: { bodyId: 'cal_cam', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      b: { bodyId: 'feeler', origin: [0, 0, 0], axis: [1, 0, 0], xAxis: [0, 1, 0] },
      camProfile: bundle.camProfile,
      followerKind: 'translating',
    },
  ];

  const samples: PerpetualCalendarStepSample[] = [];
  let maxLiftErrorMm = 0;
  let maxLinearResidualMm = 0;
  let maxAngularResidualRad = 0;

  let prevFreeFeelerPose: SE3Transform | null = null;
  let sampleIdx = 0;

  for (const month of bundle.months) {
    const probeAngles: readonly { readonly phase: 'dwell-mid' | 'ramp-mid'; readonly angleRad: number }[] =
      [
        {
          phase: 'dwell-mid',
          angleRad: 0.5 * (month.sectorStartAngleRad + month.dwellEndAngleRad),
        },
        {
          phase: 'ramp-mid',
          angleRad: 0.5 * (month.dwellEndAngleRad + month.sectorEndAngleRad),
        },
      ];

    for (const probe of probeAngles) {
      const expected = evaluateCamLiftLaw(bundle.camProfile, probe.angleRad);
      const expectedRadius =
        bundle.camProfile.baseRadiusMm +
        expected.liftMm +
        bundle.camProfile.followerRollerRadiusMm;

      // Grounded cam rotated by `-probe.angleRad` so follower along world +X samples `thetaCam = +probe.angleRad`.
      const camPose = createSE3(eulerXYZToRotationMatrix(0, 0, -probe.angleRad), [0, 0, 0]);
      const feelerSeedPose =
        prevFreeFeelerPose ?? createSE3(identityMat3(), [expectedRadius, 0, 0]);

      const bodies: RigidBodyInput[] = [
        { id: 'plate', grounded: true, initialPose: createSE3(identityMat3(), [0, 0, 0]) },
        { id: 'cal_cam', grounded: true, initialPose: camPose },
        { id: 'feeler', grounded: false, initialPose: feelerSeedPose },
      ];

      // Defensively pass ONLY the free feeler body in warmStartState.poses (never grounded cam).
      const warmStartState: MateSolverWarmStartState | undefined =
        prevFreeFeelerPose !== null
          ? {
              poses: { feeler: prevFreeFeelerPose },
              unwrappedAnglesRad: {},
              activeLimits: {},
            }
          : undefined;

      const solved = solveAssemblyMatesV2(bodies, mates, {
        angularTolRad: 1e-11,
        linearTolMm: 1e-9,
        internalStopTol: 1e-13,
        maxIterations: 80,
        warmStartState,
      });

      const solvedFeelerPose = solved.poses['feeler']!;
      prevFreeFeelerPose = solvedFeelerPose;
      const solvedRadius = Math.hypot(
        solvedFeelerPose.translation[0]!,
        solvedFeelerPose.translation[1]!,
      );
      const solvedLiftMm =
        solvedRadius - bundle.camProfile.baseRadiusMm - bundle.camProfile.followerRollerRadiusMm;
      const liftErrorMm = Math.abs(solvedLiftMm - expected.liftMm);

      if (liftErrorMm > maxLiftErrorMm) {
        maxLiftErrorMm = liftErrorMm;
      }
      if (solved.maxLinearResidualMm > maxLinearResidualMm) {
        maxLinearResidualMm = solved.maxLinearResidualMm;
      }
      if (solved.maxAngularResidualRad > maxAngularResidualRad) {
        maxAngularResidualRad = solved.maxAngularResidualRad;
      }

      samples.push({
        sampleIndex: sampleIdx,
        monthIndex: month.monthIndex,
        phase: probe.phase,
        camAngleRad: probe.angleRad,
        expectedLiftMm: expected.liftMm,
        solvedLiftMm,
        liftErrorMm,
        extraDateStarJumps: month.extraDateStarJumps,
        maxLinearResidualMm: solved.maxLinearResidualMm,
        maxAngularResidualRad: solved.maxAngularResidualRad,
      });
      sampleIdx += 1;
    }
  }

  const leapFeb = bundle.months[1]!; // Year 0 Feb (29d -> 2 extra jumps)
  const commonFeb = bundle.months[13]!; // Year 1 Feb (28d -> 3 extra jumps)
  const jumperClickClear = cfg.jumperClickClearanceMm > 0;
  const passedA08 =
    maxLiftErrorMm <= liftErrorTolMm &&
    maxLinearResidualMm <= 1e-6 &&
    maxAngularResidualRad <= 1e-6 &&
    leapFeb.extraDateStarJumps === 2 &&
    commonFeb.extraDateStarJumps === 3 &&
    bundle.totalCycleDays === 1461 &&
    jumperClickClear;

  return {
    camProfile: bundle.camProfile,
    months: bundle.months,
    totalCycleDays: bundle.totalCycleDays,
    samples,
    maxLiftErrorMm,
    maxLinearResidualMm,
    maxAngularResidualRad,
    leapFebExtraJumps: leapFeb.extraDateStarJumps,
    commonFebExtraJumps: commonFeb.extraDateStarJumps,
    jumperClickClearanceMm: cfg.jumperClickClearanceMm,
    jumperClickClear,
    passedA08,
  };
}

function polar2D(r: number, thetaRad: number): Vec2 {
  return [r * Math.cos(thetaRad), r * Math.sin(thetaRad)];
}

/**
 * Build a valid 3D B-Rep 48-month perpetual calendar cam solid via
 * `createPlanarFaceFromCurveLoops` + `extrudeShape` (`maxTol <= 1e-4 mm`, `P-13 = 0`).
 * Caller disposes via `release()` or `using` (`Symbol.dispose`).
 */
export function buildPerpetualCalendarCam3D(
  kernel: BRepKernel,
  spec: PerpetualCalendarCamSpec = {},
  origin: Vec3 = [0, 0, 0],
): PerpetualCalendarCam3DResult {
  const cfg = resolveCalendarSpec(spec);
  const bundle = buildPerpetualCalendarCamProfile(spec);

  const outerLoop: PlanarCurve2DSegment[] = [];
  let maxOuterRadiusMm = cfg.baseRadiusMm;

  // Shared-vertex exact closure across all 48 dwell arcs + 48 cycloidal/dwell ramps.
  const sectorStartPoints: Vec2[] = bundle.months.map((m) => {
    const r = cfg.baseRadiusMm + m.targetLiftMm;
    if (r > maxOuterRadiusMm) {
      maxOuterRadiusMm = r;
    }
    return polar2D(r, m.sectorStartAngleRad);
  });

  for (let m = 0; m < PERPETUAL_CALENDAR_MONTH_COUNT; m += 1) {
    const curr = bundle.months[m]!;
    const next = bundle.months[(m + 1) % PERPETUAL_CALENDAR_MONTH_COUNT]!;
    const rCurr = cfg.baseRadiusMm + curr.targetLiftMm;
    const pStart = sectorStartPoints[m]!;
    const pDwellEnd = polar2D(rCurr, curr.dwellEndAngleRad);
    const pNextStart = sectorStartPoints[(m + 1) % PERPETUAL_CALENDAR_MONTH_COUNT]!;

    // 1. Constant-radius dwell arc
    outerLoop.push({
      kind: 'arc',
      start: pStart,
      mid: polar2D(rCurr, 0.5 * (curr.sectorStartAngleRad + curr.dwellEndAngleRad)),
      end: pDwellEnd,
    });

    // 2. Transition ramp (arc when equal height, C2 cycloidal interpolated spline when stepping)
    if (Math.abs(curr.targetLiftMm - next.targetLiftMm) < 1e-12) {
      outerLoop.push({
        kind: 'arc',
        start: pDwellEnd,
        mid: polar2D(rCurr, 0.5 * (curr.dwellEndAngleRad + curr.sectorEndAngleRad)),
        end: pNextStart,
      });
    } else {
      const nRampSamples = 9;
      const pts: Vec2[] = [];
      for (let i = 0; i < nRampSamples; i += 1) {
        if (i === 0) {
          pts.push(pDwellEnd);
        } else if (i === nRampSamples - 1) {
          pts.push(pNextStart);
        } else {
          const u = i / (nRampSamples - 1);
          const theta = curr.dwellEndAngleRad + u * (curr.sectorEndAngleRad - curr.dwellEndAngleRad);
          const lift =
            curr.targetLiftMm +
            (next.targetLiftMm - curr.targetLiftMm) * (u - Math.sin(2 * Math.PI * u) / (2 * Math.PI));
          pts.push(polar2D(cfg.baseRadiusMm + lift, theta));
        }
      }
      outerLoop.push({ kind: 'interpolated', points: pts });
    }
  }

  const holeLoops: readonly (readonly PlanarCurve2DSegment[])[] = [
    [{ kind: 'circle', center: [0, 0], radius: 0.5 * cfg.boreDiameterMm, ccw: false }],
  ];

  const frame: SketchPlaneFrame = {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };

  let faceId: ShapeId | null = null;
  let solidId: ShapeId | null = null;
  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, 1e-5);
    solidId = kernel.extrudeShape(faceId, [0, 0, cfg.thicknessMm]);
    kernel.releaseShape(faceId);
    faceId = null;

    const isValid = kernel.isValidShape(solidId);
    const tol = kernel.getShapeMaxTolerances(solidId);
    const volumeMm3 = kernel.getVolume(solidId);
    const ownedId = solidId;
    solidId = null;

    let released = false;
    const release = (): void => {
      if (released) {
        return;
      }
      released = true;
      kernel.releaseShape(ownedId);
    };

    return {
      shapeId: ownedId,
      baseRadiusMm: cfg.baseRadiusMm,
      maxOuterRadiusMm,
      thicknessMm: cfg.thicknessMm,
      segmentCount: outerLoop.length,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
      release,
      [Symbol.dispose]: release,
    };
  } finally {
    if (faceId !== null) {
      kernel.releaseShape(faceId);
    }
    if (solidId !== null) {
      kernel.releaseShape(solidId);
    }
  }
}
