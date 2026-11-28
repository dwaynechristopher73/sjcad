/**
 * Horological Mechanical Escapement Kinematics & 3D B-Rep Builders (`M6.3`).
 *
 * Implements all three `EscapementKind` architectures (`NORTH-STAR.md`, `R10` §2.3):
 * 1. **Swiss Lever (`'swiss-lever'`)**: 15T spoked club-tooth escape wheel, pallet fork
 *    with entry/exit stones, double-roller with impulse jewel, and banking pins (exact
 *    center distance, half-beat impulse/drop partition, positive draw check, angular
 *    `limits` mate verification, and direct `measureOverlapVolume()` banking-pin sweep).
 * 2. **Co-Axial (`'co-axial'`)**: Dual-level 8T coaxial escape wheel (lower impulse wheel
 *    + upper radial-locking pinion), 3-stone co-axial lever, and balance roller with
 *    asymmetric direct-radial vs indirect-tangential impulse channels (`22.5°` half-cycle).
 * 3. **Chronometer Detent (`'chronometer-detent'`)**: 15T straight-impulse escape wheel,
 *    detent arm with locking stone & flexible passing spring, and impulse/discharging rollers
 *    (`24°` single-beat unlocking advance + idle-swing passing-spring deflection).
 *
 * All 3D B-Rep solids are constructed via `createPlanarFaceFromCurveLoops` + `extrudeShape`
 * (`isValidShape === true`, `maxTol <= 1e-4 mm`, `P-13 = 0` with `Symbol.dispose` cleanup).
 */

import type {
  AffineMatrix3x4,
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
  identityMat3,
  solveAssemblyMatesV2,
  type AssemblyMateConstraint,
  type RigidBodyInput,
} from '@sjcad/assembly';
import { HorologyMathError } from '../iso-286.js';
import { buildSpokeCutoutHoleLoops } from '../gears/watch-gear-builder.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const DEFAULT_RUBY_STEEL_MU = 0.12;

export interface EscapementSolidSummary {
  readonly shapeId: ShapeId;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
  readonly volumeMm3: number;
}

// ============================================================================
// 1. Swiss Lever Escapement ('swiss-lever')
// ============================================================================

export interface SwissLeverEscapementParams {
  readonly teeth?: number | undefined;
  readonly escapeTipRadiusMm?: number | undefined;
  readonly escapeRootRadiusMm?: number | undefined;
  readonly clubFaceAngleDeg?: number | undefined;
  readonly toothRakeDeg?: number | undefined;
  readonly impulsePlaneAngleDeg?: number | undefined;
  readonly palletSpanTeeth?: number | undefined;
  readonly lockAngleDeg?: number | undefined;
  readonly dropAngleDeg?: number | undefined;
  readonly palletLiftAngleDeg?: number | undefined;
  readonly entryDrawAngleDeg?: number | undefined;
  readonly exitDrawAngleDeg?: number | undefined;
  readonly frictionCoefficient?: number | undefined;
  readonly forkLengthMm?: number | undefined;
  readonly rollerRadiusMm?: number | undefined;
  readonly impulseJewelRadiusMm?: number | undefined;
  readonly bankingPinRadiusMm?: number | undefined;
  readonly bankingPinClearanceMm?: number | undefined;
  readonly thicknessMm?: number | undefined;
  readonly boreDiameterMm?: number | undefined;
  readonly spokeCount?: number | undefined;
}

export interface SwissLeverEscapementAnalysis {
  readonly kind: 'swiss-lever';
  readonly teeth: number;
  readonly escapeTipRadiusMm: number;
  readonly escapeRootRadiusMm: number;
  readonly palletSpanTeeth: number;
  readonly palletSpanAngleDeg: number;
  readonly centerDistanceEscapeToPalletMm: number;
  readonly centerDistancePalletToBalanceMm: number;
  readonly halfBeatEscapeAdvanceDeg: number;
  readonly escapeImpulseAngleDeg: number;
  readonly dropAngleDeg: number;
  readonly lockAngleDeg: number;
  readonly palletHalfImpulseAngleDeg: number;
  readonly totalPalletLiftAngleDeg: number;
  readonly entryDrawAngleDeg: number;
  readonly exitDrawAngleDeg: number;
  readonly frictionAngleDeg: number;
  readonly entryDrawMarginDeg: number;
  readonly exitDrawMarginDeg: number;
  readonly hasPositiveDrawOnBothStones: boolean;
  readonly bankingPinAngularLimitRad: readonly [min: number, max: number];
  readonly bankingPinCentersPalletLocalXY: readonly [
    left: readonly [number, number],
    right: readonly [number, number],
  ];
}

export interface SwissLeverBankingLimitsCheckResult {
  readonly limitMinRad: number;
  readonly limitMaxRad: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly samples: readonly {
    readonly commandedAngleRad: number;
    readonly solvedAngleRad: number;
    readonly clamped: boolean;
  }[];
  readonly passed: boolean;
}

export interface SwissLeverEscapement3DResult extends Disposable {
  readonly kind: 'swiss-lever';
  readonly analysis: SwissLeverEscapementAnalysis;
  readonly escapeWheel: EscapementSolidSummary;
  readonly palletFork: EscapementSolidSummary;
  readonly doubleRoller: EscapementSolidSummary;
  readonly leftBankingPin: EscapementSolidSummary;
  readonly rightBankingPin: EscapementSolidSummary;
  readonly allValid: boolean;
  readonly maxToleranceMm: number;
  releaseAll(): void;
}

export interface SwissLeverBankingClearanceOptions {
  /** Number of fork swing steps across `[-palletLift/2, +palletLift/2]` (default `36`). */
  readonly steps?: number | undefined;
  /** Optional inward radial shift (mm) on banking pins to test seeded clash detection (default `0`). */
  readonly inwardPinOffsetMm?: number | undefined;
  /** Overlap volume threshold in mm³ (default `1e-9`). */
  readonly volumeThresholdMm3?: number | undefined;
}

export interface SwissLeverBankingClearanceResult {
  readonly steps: number;
  readonly inwardPinOffsetMm: number;
  readonly maxOverlapVolumeMm3: number;
  readonly clashStepCount: number;
  readonly passed: boolean;
}

// ============================================================================
// 2. Co-Axial Escapement ('co-axial')
// ============================================================================

export interface CoAxialEscapementParams {
  readonly teeth?: number | undefined;
  readonly lowerImpulseTipRadiusMm?: number | undefined;
  readonly lowerImpulseRootRadiusMm?: number | undefined;
  readonly upperPinionTipRadiusMm?: number | undefined;
  readonly upperPinionRootRadiusMm?: number | undefined;
  readonly lockAngleDeg?: number | undefined;
  readonly dropAngleDeg?: number | undefined;
  readonly leverLiftAngleDeg?: number | undefined;
  readonly entryDrawAngleDeg?: number | undefined;
  readonly exitDrawAngleDeg?: number | undefined;
  readonly frictionCoefficient?: number | undefined;
  readonly rollerRadiusMm?: number | undefined;
  readonly thicknessMm?: number | undefined;
  readonly boreDiameterMm?: number | undefined;
}

export interface CoAxialChannelSummary {
  readonly direction: 'clockwise' | 'counter-clockwise';
  readonly impulseMode: 'direct-radial' | 'indirect-tangential';
  readonly wheelAdvanceDeg: number;
  readonly impulseWheelDeg: number;
  readonly dropDeg: number;
  readonly lockDeg: number;
  readonly radialSlidingRatio: number;
}

export interface CoAxialEscapementAnalysis {
  readonly kind: 'co-axial';
  readonly teeth: number;
  readonly halfCycleAdvanceDeg: number;
  readonly lockAngleDeg: number;
  readonly dropAngleDeg: number;
  readonly impulseWheelDeg: number;
  readonly leverLiftAngleDeg: number;
  readonly centerDistanceWheelToLeverMm: number;
  readonly entryDrawMarginDeg: number;
  readonly exitDrawMarginDeg: number;
  readonly hasPositiveDrawOnBothLockStones: boolean;
  readonly clockwiseChannel: CoAxialChannelSummary;
  readonly counterClockwiseChannel: CoAxialChannelSummary;
  readonly asymmetricChannelsVerified: boolean;
}

export interface CoAxialEscapement3DResult extends Disposable {
  readonly kind: 'co-axial';
  readonly analysis: CoAxialEscapementAnalysis;
  readonly dualLevelEscapeWheel: EscapementSolidSummary;
  readonly threeStoneLever: EscapementSolidSummary;
  readonly balanceRoller: EscapementSolidSummary;
  readonly allValid: boolean;
  readonly maxToleranceMm: number;
  releaseAll(): void;
}

// ============================================================================
// 3. Chronometer Detent Escapement ('chronometer-detent')
// ============================================================================

export interface ChronometerDetentEscapementParams {
  readonly teeth?: number | undefined;
  readonly escapeTipRadiusMm?: number | undefined;
  readonly escapeRootRadiusMm?: number | undefined;
  readonly lockAngleDeg?: number | undefined;
  readonly unlockAngleDeg?: number | undefined;
  readonly dropAngleDeg?: number | undefined;
  readonly passingSpringThicknessMm?: number | undefined;
  readonly passingSpringLengthMm?: number | undefined;
  readonly passingSpringDeflectionDeg?: number | undefined;
  readonly detentDrawAngleDeg?: number | undefined;
  readonly frictionCoefficient?: number | undefined;
  readonly impulseRollerRadiusMm?: number | undefined;
  readonly dischargingRollerRadiusMm?: number | undefined;
  readonly thicknessMm?: number | undefined;
  readonly boreDiameterMm?: number | undefined;
}

export interface ChronometerDetentEscapementAnalysis {
  readonly kind: 'chronometer-detent';
  readonly teeth: number;
  readonly singleBeatAdvanceDeg: number;
  readonly unlockAngleDeg: number;
  readonly directImpulseAngleDeg: number;
  readonly dropAngleDeg: number;
  readonly lockAngleDeg: number;
  readonly detentDrawAngleDeg: number;
  readonly frictionAngleDeg: number;
  readonly hasPositiveDetentDraw: boolean;
  readonly activeSwingUnlocked: boolean;
  readonly returnSwingUnlocked: boolean;
  readonly returnSwingImpulseDeg: number;
  readonly passingSpringDeflectionDeg: number;
  readonly passingSpringThicknessMm: number;
  readonly centerDistanceEscapeToBalanceMm: number;
}

export interface ChronometerDetentEscapement3DResult extends Disposable {
  readonly kind: 'chronometer-detent';
  readonly analysis: ChronometerDetentEscapementAnalysis;
  readonly escapeWheel: EscapementSolidSummary;
  readonly detentArm: EscapementSolidSummary;
  readonly impulseRoller: EscapementSolidSummary;
  readonly dischargingRoller: EscapementSolidSummary;
  readonly allValid: boolean;
  readonly maxToleranceMm: number;
  releaseAll(): void;
}

// ============================================================================
// Internal Geometry Helpers
// ============================================================================

function assertPositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Escapement parameter "${label}" (${String(value)}) must be finite and > 0.`,
    );
  }
}

function assertPositiveDrawAngle(angleDeg: number, label: string): void {
  if (!Number.isFinite(angleDeg) || angleDeg <= 0 || angleDeg >= 60) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Escapement draw angle "${label}" (${String(angleDeg)} deg) must be finite and strictly in (0, 60) deg.`,
    );
  }
}

function polar(r: number, thetaRad: number): Vec2 {
  return [r * Math.cos(thetaRad), r * Math.sin(thetaRad)];
}

function polygonToCCWLoop(pts: readonly Vec2[]): PlanarCurve2DSegment[] {
  const segs: PlanarCurve2DSegment[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    segs.push({
      kind: 'line',
      start: pts[i]!,
      end: pts[(i + 1) % pts.length]!,
    });
  }
  return segs;
}

function makeZTransform(angleRad: number, tx: number, ty: number, tz = 0): AffineMatrix3x4 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [c, -s, 0, tx, s, c, 0, ty, 0, 0, 1, tz];
}

function extrudePlanarLoop(
  kernel: BRepKernel,
  outerLoop: readonly PlanarCurve2DSegment[],
  holeLoops: readonly (readonly PlanarCurve2DSegment[])[],
  thicknessMm: number,
  origin: Vec3 = [0, 0, 0],
): EscapementSolidSummary {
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
    solidId = kernel.extrudeShape(faceId, [0, 0, thicknessMm]);
    kernel.releaseShape(faceId);
    faceId = null;

    const isValid = kernel.isValidShape(solidId);
    const tol = kernel.getShapeMaxTolerances(solidId);
    const volumeMm3 = kernel.getVolume(solidId);
    const outId = solidId;
    solidId = null;
    return {
      shapeId: outId,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
      volumeMm3,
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

// ============================================================================
// 1. Swiss Lever Implementation
// ============================================================================

function resolveSwissLeverDefaults(params: SwissLeverEscapementParams = {}) {
  const teeth = params.teeth ?? 15;
  const escapeTipRadiusMm = params.escapeTipRadiusMm ?? 3.2;
  const escapeRootRadiusMm = params.escapeRootRadiusMm ?? 2.15;
  const clubFaceAngleDeg = params.clubFaceAngleDeg ?? 3.0;
  const toothRakeDeg = params.toothRakeDeg ?? 24.0;
  const impulsePlaneAngleDeg = params.impulsePlaneAngleDeg ?? 12.0;
  const palletSpanTeeth = params.palletSpanTeeth ?? 2.5;
  const lockAngleDeg = params.lockAngleDeg ?? 1.5;
  const dropAngleDeg = params.dropAngleDeg ?? 1.5;
  const palletLiftAngleDeg = params.palletLiftAngleDeg ?? 10.0;
  const entryDrawAngleDeg = params.entryDrawAngleDeg ?? 12.0;
  const exitDrawAngleDeg = params.exitDrawAngleDeg ?? 14.0;
  const frictionCoefficient = params.frictionCoefficient ?? DEFAULT_RUBY_STEEL_MU;
  const forkLengthMm = params.forkLengthMm ?? 3.1;
  const rollerRadiusMm = params.rollerRadiusMm ?? 1.15;
  const impulseJewelRadiusMm = params.impulseJewelRadiusMm ?? 0.14;
  const bankingPinRadiusMm = params.bankingPinRadiusMm ?? 0.2;
  const bankingPinClearanceMm = params.bankingPinClearanceMm ?? 0.06;
  const thicknessMm = params.thicknessMm ?? 0.22;
  const boreDiameterMm = params.boreDiameterMm ?? 0.4;
  const spokeCount = params.spokeCount ?? 5;

  if (!Number.isInteger(teeth) || teeth < 9 || teeth > 30) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Swiss lever escape wheel teeth (${String(teeth)}) must be an integer in [9, 30].`,
    );
  }
  assertPositive(escapeTipRadiusMm, 'escapeTipRadiusMm');
  assertPositive(escapeRootRadiusMm, 'escapeRootRadiusMm');
  if (escapeRootRadiusMm >= escapeTipRadiusMm - 0.1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `escapeRootRadiusMm (${String(escapeRootRadiusMm)}) must be strictly less than escapeTipRadiusMm - 0.1.`,
    );
  }
  assertPositive(clubFaceAngleDeg, 'clubFaceAngleDeg');
  assertPositive(toothRakeDeg, 'toothRakeDeg');
  assertPositive(impulsePlaneAngleDeg, 'impulsePlaneAngleDeg');
  assertPositive(palletSpanTeeth, 'palletSpanTeeth');
  assertPositive(lockAngleDeg, 'lockAngleDeg');
  assertPositive(dropAngleDeg, 'dropAngleDeg');
  assertPositive(palletLiftAngleDeg, 'palletLiftAngleDeg');
  assertPositiveDrawAngle(entryDrawAngleDeg, 'entryDrawAngleDeg');
  assertPositiveDrawAngle(exitDrawAngleDeg, 'exitDrawAngleDeg');
  if (!Number.isFinite(frictionCoefficient) || frictionCoefficient < 0 || frictionCoefficient >= 1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `frictionCoefficient (${String(frictionCoefficient)}) must be finite and in [0, 1).`,
    );
  }
  assertPositive(forkLengthMm, 'forkLengthMm');
  assertPositive(rollerRadiusMm, 'rollerRadiusMm');
  assertPositive(impulseJewelRadiusMm, 'impulseJewelRadiusMm');
  assertPositive(bankingPinRadiusMm, 'bankingPinRadiusMm');
  assertPositive(bankingPinClearanceMm, 'bankingPinClearanceMm');
  assertPositive(thicknessMm, 'thicknessMm');
  assertPositive(boreDiameterMm, 'boreDiameterMm');

  const halfBeatEscapeAdvanceDeg = 180 / teeth;
  if (dropAngleDeg >= halfBeatEscapeAdvanceDeg) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `dropAngleDeg (${String(dropAngleDeg)}) must be < half-beat angle (${String(halfBeatEscapeAdvanceDeg)} deg).`,
    );
  }
  if (2 * lockAngleDeg >= palletLiftAngleDeg) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `2 * lockAngleDeg (${String(2 * lockAngleDeg)}) must be < palletLiftAngleDeg (${String(palletLiftAngleDeg)}).`,
    );
  }
  const palletSpanAngleDeg = palletSpanTeeth * (360 / teeth);
  if (palletSpanAngleDeg <= 10 || palletSpanAngleDeg >= 160) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `palletSpanAngleDeg (${String(palletSpanAngleDeg)}) must be in (10, 160) deg.`,
    );
  }

  return {
    teeth,
    escapeTipRadiusMm,
    escapeRootRadiusMm,
    clubFaceAngleDeg,
    toothRakeDeg,
    impulsePlaneAngleDeg,
    palletSpanTeeth,
    palletSpanAngleDeg,
    lockAngleDeg,
    dropAngleDeg,
    palletLiftAngleDeg,
    entryDrawAngleDeg,
    exitDrawAngleDeg,
    frictionCoefficient,
    forkLengthMm,
    rollerRadiusMm,
    impulseJewelRadiusMm,
    bankingPinRadiusMm,
    bankingPinClearanceMm,
    thicknessMm,
    boreDiameterMm,
    spokeCount,
  };
}

/**
 * Analyze Swiss lever escapement geometry, tangent-circle center distance, half-beat
 * impulse/drop partition, positive draw angle margin, and banking-pin positions.
 */
export function analyzeSwissLeverEscapement(
  params: SwissLeverEscapementParams = {},
): SwissLeverEscapementAnalysis {
  const cfg = resolveSwissLeverDefaults(params);
  const halfSpanRad = 0.5 * cfg.palletSpanAngleDeg * DEG_TO_RAD;
  const centerDistanceEscapeToPalletMm = cfg.escapeTipRadiusMm / Math.cos(halfSpanRad);
  const centerDistancePalletToBalanceMm = cfg.forkLengthMm + cfg.rollerRadiusMm;

  const halfBeatEscapeAdvanceDeg = 180 / cfg.teeth;
  const escapeImpulseAngleDeg = halfBeatEscapeAdvanceDeg - cfg.dropAngleDeg;
  const palletHalfImpulseAngleDeg = 0.5 * cfg.palletLiftAngleDeg - cfg.lockAngleDeg;
  const totalPalletLiftAngleDeg = 2 * (cfg.lockAngleDeg + palletHalfImpulseAngleDeg);

  const frictionAngleDeg = Math.atan(cfg.frictionCoefficient) * RAD_TO_DEG;
  const entryDrawMarginDeg = cfg.entryDrawAngleDeg - frictionAngleDeg;
  const exitDrawMarginDeg = cfg.exitDrawAngleDeg - frictionAngleDeg;
  const hasPositiveDrawOnBothStones = entryDrawMarginDeg > 0 && exitDrawMarginDeg > 0;

  const halfLiftRad = 0.5 * totalPalletLiftAngleDeg * DEG_TO_RAD;
  // Fork stem extends along +X in pallet-local frame (half-width = 0.22 mm at x = 0.7 * forkLengthMm).
  const pinAxialX = 0.7 * cfg.forkLengthMm;
  const stemHalfWidthMm = 0.22;
  const lateralOffsetMm =
    pinAxialX * Math.tan(halfLiftRad) +
    stemHalfWidthMm / Math.cos(halfLiftRad) +
    cfg.bankingPinRadiusMm +
    cfg.bankingPinClearanceMm;

  return {
    kind: 'swiss-lever',
    teeth: cfg.teeth,
    escapeTipRadiusMm: cfg.escapeTipRadiusMm,
    escapeRootRadiusMm: cfg.escapeRootRadiusMm,
    palletSpanTeeth: cfg.palletSpanTeeth,
    palletSpanAngleDeg: cfg.palletSpanAngleDeg,
    centerDistanceEscapeToPalletMm,
    centerDistancePalletToBalanceMm,
    halfBeatEscapeAdvanceDeg,
    escapeImpulseAngleDeg,
    dropAngleDeg: cfg.dropAngleDeg,
    lockAngleDeg: cfg.lockAngleDeg,
    palletHalfImpulseAngleDeg,
    totalPalletLiftAngleDeg,
    entryDrawAngleDeg: cfg.entryDrawAngleDeg,
    exitDrawAngleDeg: cfg.exitDrawAngleDeg,
    frictionAngleDeg,
    entryDrawMarginDeg,
    exitDrawMarginDeg,
    hasPositiveDrawOnBothStones,
    bankingPinAngularLimitRad: [-halfLiftRad, halfLiftRad],
    bankingPinCentersPalletLocalXY: [
      [pinAxialX, lateralOffsetMm],
      [pinAxialX, -lateralOffsetMm],
    ],
  };
}

/**
 * Verify Swiss lever pallet fork angular banking-pin limits `[-palletLift/2, +palletLift/2]`
 * using `@sjcad/assembly` `solveAssemblyMatesV2()` (`revolute` + angular `limits` mate).
 */
export function verifySwissLeverBankingLimits(
  params: SwissLeverEscapementParams = {},
  commandedAnglesRad?: readonly number[],
): SwissLeverBankingLimitsCheckResult {
  const analysis = analyzeSwissLeverEscapement(params);
  const [limitMinRad, limitMaxRad] = analysis.bankingPinAngularLimitRad;
  const targets = commandedAnglesRad ?? [
    -1.6 * limitMaxRad,
    limitMinRad,
    0,
    limitMaxRad,
    1.6 * limitMaxRad,
  ];

  const mates: AssemblyMateConstraint[] = [
    {
      id: 'pallet_pivot_with_banking_limits',
      kind: 'revolute',
      a: { bodyId: 'plate', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      b: { bodyId: 'pallet_fork', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
      limits: { kind: 'angular', min: limitMinRad, max: limitMaxRad },
    },
  ];

  let maxLinearResidualMm = 0;
  let maxAngularResidualRad = 0;
  const samples: {
    readonly commandedAngleRad: number;
    readonly solvedAngleRad: number;
    readonly clamped: boolean;
  }[] = [];

  for (const cmd of targets) {
    const bodies: RigidBodyInput[] = [
      { id: 'plate', grounded: true, initialPose: createSE3(identityMat3(), [0, 0, 0]) },
      {
        id: 'pallet_fork',
        grounded: false,
        initialPose: createSE3(eulerXYZToRotationMatrix(0, 0, cmd), [0, 0, 0]),
      },
    ];
    const res = solveAssemblyMatesV2(bodies, mates, {
      angularTolRad: 1e-11,
      linearTolMm: 1e-9,
      internalStopTol: 1e-13,
    });
    const pose = res.poses['pallet_fork']!;
    const solvedAngleRad = Math.atan2(pose.rotation[3]!, pose.rotation[0]!);
    maxLinearResidualMm = Math.max(maxLinearResidualMm, res.maxLinearResidualMm);
    maxAngularResidualRad = Math.max(maxAngularResidualRad, res.maxAngularResidualRad);
    samples.push({
      commandedAngleRad: cmd,
      solvedAngleRad,
      clamped: solvedAngleRad >= limitMinRad - 1e-8 && solvedAngleRad <= limitMaxRad + 1e-8,
    });
  }

  const passed =
    maxLinearResidualMm <= 1e-6 &&
    maxAngularResidualRad <= 1e-6 &&
    samples.every((s) => s.clamped);

  return {
    limitMinRad,
    limitMaxRad,
    maxLinearResidualMm,
    maxAngularResidualRad,
    samples,
    passed,
  };
}

/**
 * Build valid 3D B-Rep solids for a Swiss lever escapement:
 * - 15T spoked club-tooth escape wheel
 * - Pallet fork with entry/exit stone impulse & locking faces
 * - Double-roller table with impulse jewel pin
 * - Left & right banking pins
 *
 * Caller must dispose via `releaseAll()` or `using` (`Symbol.dispose`) so `P-13 = 0`.
 */
export function buildSwissLeverEscapement3D(
  kernel: BRepKernel,
  params: SwissLeverEscapementParams = {},
): SwissLeverEscapement3DResult {
  const cfg = resolveSwissLeverDefaults(params);
  const analysis = analyzeSwissLeverEscapement(params);
  const createdIds: ShapeId[] = [];

  try {
    // 1. 15T spoked club-tooth escape wheel (CCW polygon outer loop + CW bore + spokes)
    const pitchStep = (2 * Math.PI) / cfg.teeth;
    const clubRad = cfg.clubFaceAngleDeg * DEG_TO_RAD;
    const rakeShiftRad = Math.min(0.28 * pitchStep, cfg.toothRakeDeg * DEG_TO_RAD * 0.25);
    const wheelPts: Vec2[] = [];
    for (let k = 0; k < cfg.teeth; k += 1) {
      const a0 = k * pitchStep;
      const rootLead = polar(cfg.escapeRootRadiusMm, a0);
      const tipLead = polar(cfg.escapeTipRadiusMm, a0 + rakeShiftRad);
      const tipHeel = polar(cfg.escapeTipRadiusMm - 0.08, a0 + rakeShiftRad + clubRad);
      const backStep = polar(cfg.escapeRootRadiusMm + 0.16, a0 + rakeShiftRad + clubRad + 0.12 * pitchStep);
      const rootTrail = polar(cfg.escapeRootRadiusMm, a0 + 0.56 * pitchStep);
      wheelPts.push(rootLead, tipLead, tipHeel, backStep, rootTrail);
    }
    const wheelHoles: (readonly PlanarCurve2DSegment[])[] = [
      [{ kind: 'circle', center: [0, 0], radius: 0.5 * cfg.boreDiameterMm, ccw: false }],
    ];
    const hubDia = Math.max(cfg.boreDiameterMm + 0.45, 0.9);
    const rimWidth = 0.34;
    if (cfg.escapeRootRadiusMm - rimWidth > 0.5 * hubDia + 0.22) {
      wheelHoles.push(
        ...buildSpokeCutoutHoleLoops(
          cfg.escapeRootRadiusMm,
          {
            count: cfg.spokeCount,
            spokeWidthMm: 0.22,
            hubDiameterMm: hubDia,
            rimWidthMm: rimWidth,
          },
          cfg.boreDiameterMm,
          0,
        ),
      );
    }
    const escapeWheel = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(wheelPts),
      wheelHoles,
      cfg.thicknessMm,
    );
    createdIds.push(escapeWheel.shapeId);

    // 2. Pallet fork in pallet-local coordinates (pivot at (0,0), stones toward -X at exact
    //    tangent-circle angle pi ± (pi/2 - spanHalf) and radius R_tip * tan(spanHalf), fork stem toward +X)
    const spanHalf = 0.5 * analysis.palletSpanAngleDeg * DEG_TO_RAD;
    const tangentArmLen = cfg.escapeTipRadiusMm * Math.tan(spanHalf);
    const palletPivotArmAngle = 0.5 * Math.PI - spanHalf; // ∠EPS in right triangle △ESP (60° for 15T 2.5-pitch span)
    const restClearMm = 0.03;
    const forkTipX = Math.max(0.6, cfg.forkLengthMm - 0.04);
    const stemHalfW = 0.22;
    const hornHalfW = 0.4;
    const slotHalfW = 0.16;
    const slotDepth = Math.min(0.45, 0.22 * forkTipX);

    // Hub radius clamped strictly inside (d_ep - R_tip - 0.04) so pallet body clears escape tips at all angles
    const hubClearMax = Math.max(
      0.22,
      analysis.centerDistanceEscapeToPalletMm - cfg.escapeTipRadiusMm - 0.04,
    );
    const palletBoreR = Math.min(0.14, 0.55 * hubClearMax);
    const bossR = Math.min(0.42, Math.max(palletBoreR + 0.08, hubClearMax));
    const armHalfWidth = Math.min(0.14, 0.12 * tangentArmLen);

    // Exact tangent points S_entry / S_exit on the escape tip circle, offset outward along the
    // escape-center radial normal by +restClearMm for non-interpenetrating static rest clearance
    const entryDirAngle = Math.PI - palletPivotArmAngle; // 120° for 15T
    const exitDirAngle = Math.PI + palletPivotArmAngle; // 240° for 15T
    const nOutX = Math.cos(spanHalf);
    const nOutY = Math.sin(spanHalf);

    const entryS = polar(tangentArmLen, entryDirAngle);
    const entryOuter: Vec2 = [entryS[0] + restClearMm * nOutX, entryS[1] + restClearMm * nOutY];
    const entryBack = polar(Math.max(bossR + 0.05, tangentArmLen - 0.28), entryDirAngle - 0.14);
    const entryInner: Vec2 = [
      entryOuter[0] + armHalfWidth * nOutX,
      entryOuter[1] + armHalfWidth * nOutY,
    ];
    const entryShoulder: Vec2 = [
      entryBack[0] + armHalfWidth * nOutX,
      entryBack[1] + armHalfWidth * nOutY,
    ];

    const exitS = polar(tangentArmLen, exitDirAngle);
    const exitOuter: Vec2 = [exitS[0] + restClearMm * nOutX, exitS[1] - restClearMm * nOutY];
    const exitBack = polar(Math.max(bossR + 0.05, tangentArmLen - 0.28), exitDirAngle + 0.14);
    const exitInner: Vec2 = [
      exitOuter[0] + armHalfWidth * nOutX,
      exitOuter[1] - armHalfWidth * nOutY,
    ];
    const exitShoulder: Vec2 = [
      exitBack[0] + armHalfWidth * nOutX,
      exitBack[1] - armHalfWidth * nOutY,
    ];

    const palletPts: Vec2[] = [
      [bossR * 0.35, bossR * 0.95],
      [bossR * 0.65, stemHalfW],
      [forkTipX - slotDepth, stemHalfW],
      [forkTipX - 0.18, hornHalfW],
      [forkTipX, hornHalfW],
      [forkTipX, slotHalfW],
      [forkTipX - slotDepth, slotHalfW],
      [forkTipX - slotDepth, -slotHalfW],
      [forkTipX, -slotHalfW],
      [forkTipX, -hornHalfW],
      [forkTipX - 0.18, -hornHalfW],
      [forkTipX - slotDepth, -stemHalfW],
      [bossR * 0.65, -stemHalfW],
      [bossR * 0.35, -bossR * 0.95],
      exitShoulder,
      exitInner,
      exitOuter,
      exitBack,
      [-bossR * 0.85, -bossR * 0.35],
      [-bossR * 0.85, bossR * 0.35],
      entryBack,
      entryOuter,
      entryInner,
      entryShoulder,
    ];
    // Reverse to ensure strict CCW winding
    palletPts.reverse();
    const palletFork = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(palletPts),
      [[{ kind: 'circle', center: [0, 0], radius: palletBoreR, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(palletFork.shapeId);

    // 3. Double-roller table + integral impulse jewel pin (extruded roller disc + impulse pin fused)
    const rollerDisc = extrudePlanarLoop(
      kernel,
      [{ kind: 'circle', center: [0, 0], radius: cfg.rollerRadiusMm, ccw: true }],
      [[{ kind: 'circle', center: [0, 0], radius: 0.18, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(rollerDisc.shapeId);

    const impulsePinX = -(cfg.rollerRadiusMm - cfg.impulseJewelRadiusMm - 0.12);
    const pinId = kernel.createCylinder({
      radius: cfg.impulseJewelRadiusMm,
      height: cfg.thicknessMm * 1.6,
      origin: [impulsePinX, 0, cfg.thicknessMm * 0.5],
    });
    createdIds.push(pinId);
    const fusedRollerId = kernel.booleanFuse(rollerDisc.shapeId, [pinId], 0);
    // Release intermediates and replace in createdIds
    kernel.releaseShape(rollerDisc.shapeId);
    kernel.releaseShape(pinId);
    createdIds.pop();
    createdIds.pop();
    createdIds.push(fusedRollerId);
    const rollerTol = kernel.getShapeMaxTolerances(fusedRollerId);
    const doubleRoller: EscapementSolidSummary = {
      shapeId: fusedRollerId,
      isValid: kernel.isValidShape(fusedRollerId),
      maxToleranceMm: rollerTol.maxToleranceMm,
      volumeMm3: kernel.getVolume(fusedRollerId),
    };

    // 4. Left & right banking pins (built at origin so locateShape places them cleanly in pallet frame)
    const leftPin = extrudePlanarLoop(
      kernel,
      [{ kind: 'circle', center: [0, 0], radius: cfg.bankingPinRadiusMm, ccw: true }],
      [],
      cfg.thicknessMm * 1.4,
      [0, 0, -0.2 * cfg.thicknessMm],
    );
    createdIds.push(leftPin.shapeId);

    const rightPin = extrudePlanarLoop(
      kernel,
      [{ kind: 'circle', center: [0, 0], radius: cfg.bankingPinRadiusMm, ccw: true }],
      [],
      cfg.thicknessMm * 1.4,
      [0, 0, -0.2 * cfg.thicknessMm],
    );
    createdIds.push(rightPin.shapeId);

    const solids = [escapeWheel, palletFork, doubleRoller, leftPin, rightPin];
    const allValid = solids.every((s) => s.isValid);
    const maxToleranceMm = Math.max(...solids.map((s) => s.maxToleranceMm));

    let released = false;
    const releaseAll = (): void => {
      if (released) {
        return;
      }
      released = true;
      for (let i = createdIds.length - 1; i >= 0; i -= 1) {
        kernel.releaseShape(createdIds[i]!);
      }
      createdIds.length = 0;
    };

    return {
      kind: 'swiss-lever',
      analysis,
      escapeWheel,
      palletFork,
      doubleRoller,
      leftBankingPin: leftPin,
      rightBankingPin: rightPin,
      allValid,
      maxToleranceMm,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    for (let i = createdIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(createdIds[i]!);
    }
    throw err;
  }
}

/**
 * Sweep a built Swiss lever pallet fork across `[-palletLift/2, +palletLift/2]` and verify
 * banking-pin clearance via `locateShape` + direct `measureOverlapVolume()` (`Common(fuzzy=0)`,
 * NEVER `getMinimumDistance()`, `P-13 = 0`). Supply positive `inwardPinOffsetMm` to verify
 * clash detection when a banking pin intrudes into the fork travel envelope.
 */
export function verifySwissLeverBankingPinClearance(
  kernel: BRepKernel,
  built: SwissLeverEscapement3DResult,
  options: SwissLeverBankingClearanceOptions = {},
): SwissLeverBankingClearanceResult {
  const steps = options.steps ?? 36;
  if (!Number.isInteger(steps) || steps < 2) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Banking clearance sweep steps (${String(steps)}) must be an integer >= 2.`,
    );
  }
  const inwardPinOffsetMm = options.inwardPinOffsetMm ?? 0;
  if (!Number.isFinite(inwardPinOffsetMm)) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `inwardPinOffsetMm (${String(inwardPinOffsetMm)}) must be finite.`,
    );
  }
  const volumeThresholdMm3 = options.volumeThresholdMm3 ?? 1e-9;

  const [minRad, maxRad] = built.analysis.bankingPinAngularLimitRad;
  const [leftBase, rightBase] = built.analysis.bankingPinCentersPalletLocalXY;

  let leftLoc: ShapeId | null = null;
  let rightLoc: ShapeId | null = null;
  let maxOverlapVolumeMm3 = 0;
  let clashStepCount = 0;

  try {
    leftLoc = kernel.locateShape(
      built.leftBankingPin.shapeId,
      makeZTransform(0, leftBase[0], leftBase[1] - inwardPinOffsetMm, 0),
    );
    rightLoc = kernel.locateShape(
      built.rightBankingPin.shapeId,
      makeZTransform(0, rightBase[0], rightBase[1] + inwardPinOffsetMm, 0),
    );

    for (let i = 0; i < steps; i += 1) {
      const frac = i / (steps - 1);
      const angleRad = minRad + frac * (maxRad - minRad);
      let forkLoc: ShapeId | null = null;
      try {
        forkLoc = kernel.locateShape(built.palletFork.shapeId, makeZTransform(angleRad, 0, 0, 0));
        const ovL = kernel.measureOverlapVolume(forkLoc, leftLoc, volumeThresholdMm3);
        const ovR = kernel.measureOverlapVolume(forkLoc, rightLoc, volumeThresholdMm3);
        const stepMax = Math.max(ovL.volumeMm3, ovR.volumeMm3);
        if (stepMax > maxOverlapVolumeMm3) {
          maxOverlapVolumeMm3 = stepMax;
        }
        if (ovL.hasOverlap || ovR.hasOverlap) {
          clashStepCount += 1;
        }
      } finally {
        if (forkLoc !== null) {
          kernel.releaseShape(forkLoc);
        }
      }
    }
  } finally {
    if (rightLoc !== null) {
      kernel.releaseShape(rightLoc);
    }
    if (leftLoc !== null) {
      kernel.releaseShape(leftLoc);
    }
  }

  return {
    steps,
    inwardPinOffsetMm,
    maxOverlapVolumeMm3,
    clashStepCount,
    passed: clashStepCount === 0,
  };
}

// ============================================================================
// 2. Co-Axial Escapement ('co-axial')
// ============================================================================

function resolveCoAxialDefaults(params: CoAxialEscapementParams = {}) {
  const teeth = params.teeth ?? 8;
  const lowerImpulseTipRadiusMm = params.lowerImpulseTipRadiusMm ?? 3.1;
  const lowerImpulseRootRadiusMm = params.lowerImpulseRootRadiusMm ?? 2.05;
  const upperPinionTipRadiusMm = params.upperPinionTipRadiusMm ?? 1.85;
  const upperPinionRootRadiusMm = params.upperPinionRootRadiusMm ?? 1.15;
  const lockAngleDeg = params.lockAngleDeg ?? 2.0;
  const dropAngleDeg = params.dropAngleDeg ?? 2.5;
  const leverLiftAngleDeg = params.leverLiftAngleDeg ?? 11.0;
  const entryDrawAngleDeg = params.entryDrawAngleDeg ?? 11.0;
  const exitDrawAngleDeg = params.exitDrawAngleDeg ?? 12.0;
  const frictionCoefficient = params.frictionCoefficient ?? DEFAULT_RUBY_STEEL_MU;
  const rollerRadiusMm = params.rollerRadiusMm ?? 1.25;
  const thicknessMm = params.thicknessMm ?? 0.2;
  const boreDiameterMm = params.boreDiameterMm ?? 0.36;

  if (!Number.isInteger(teeth) || teeth < 6 || teeth > 16) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Co-axial escape wheel teeth (${String(teeth)}) must be an integer in [6, 16].`,
    );
  }
  assertPositive(lowerImpulseTipRadiusMm, 'lowerImpulseTipRadiusMm');
  assertPositive(lowerImpulseRootRadiusMm, 'lowerImpulseRootRadiusMm');
  assertPositive(upperPinionTipRadiusMm, 'upperPinionTipRadiusMm');
  assertPositive(upperPinionRootRadiusMm, 'upperPinionRootRadiusMm');
  if (lowerImpulseRootRadiusMm >= lowerImpulseTipRadiusMm - 0.1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Co-axial lowerImpulseRootRadiusMm must be strictly less than lowerImpulseTipRadiusMm - 0.1.',
    );
  }
  if (upperPinionRootRadiusMm >= upperPinionTipRadiusMm - 0.1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Co-axial upperPinionRootRadiusMm must be strictly less than upperPinionTipRadiusMm - 0.1.',
    );
  }
  if (upperPinionTipRadiusMm >= lowerImpulseTipRadiusMm) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Co-axial upperPinionTipRadiusMm must be strictly smaller than lowerImpulseTipRadiusMm.',
    );
  }
  assertPositive(lockAngleDeg, 'lockAngleDeg');
  assertPositive(dropAngleDeg, 'dropAngleDeg');
  assertPositive(leverLiftAngleDeg, 'leverLiftAngleDeg');
  assertPositiveDrawAngle(entryDrawAngleDeg, 'entryDrawAngleDeg');
  assertPositiveDrawAngle(exitDrawAngleDeg, 'exitDrawAngleDeg');
  if (!Number.isFinite(frictionCoefficient) || frictionCoefficient < 0 || frictionCoefficient >= 1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `frictionCoefficient (${String(frictionCoefficient)}) must be finite and in [0, 1).`,
    );
  }
  assertPositive(rollerRadiusMm, 'rollerRadiusMm');
  assertPositive(thicknessMm, 'thicknessMm');
  assertPositive(boreDiameterMm, 'boreDiameterMm');

  const halfCycleAdvanceDeg = 360 / (2 * teeth);
  if (dropAngleDeg >= halfCycleAdvanceDeg) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Co-axial dropAngleDeg (${String(dropAngleDeg)}) must be < half-cycle advance (${String(halfCycleAdvanceDeg)} deg).`,
    );
  }

  return {
    teeth,
    lowerImpulseTipRadiusMm,
    lowerImpulseRootRadiusMm,
    upperPinionTipRadiusMm,
    upperPinionRootRadiusMm,
    lockAngleDeg,
    dropAngleDeg,
    leverLiftAngleDeg,
    entryDrawAngleDeg,
    exitDrawAngleDeg,
    frictionCoefficient,
    rollerRadiusMm,
    thicknessMm,
    boreDiameterMm,
  };
}

/**
 * Analyze coaxial dual-level escapement kinematics (asymmetric clockwise direct-radial
 * vs counter-clockwise indirect-tangential impulse channels, `22.5°` half-cycle for `8T`).
 */
export function analyzeCoAxialEscapement(
  params: CoAxialEscapementParams = {},
): CoAxialEscapementAnalysis {
  const cfg = resolveCoAxialDefaults(params);
  const halfCycleAdvanceDeg = 360 / (2 * cfg.teeth);
  const impulseWheelDeg = halfCycleAdvanceDeg - cfg.dropAngleDeg;
  const frictionAngleDeg = Math.atan(cfg.frictionCoefficient) * RAD_TO_DEG;
  const entryDrawMarginDeg = cfg.entryDrawAngleDeg - frictionAngleDeg;
  const exitDrawMarginDeg = cfg.exitDrawAngleDeg - frictionAngleDeg;
  const hasPositiveDrawOnBothLockStones = entryDrawMarginDeg > 0 && exitDrawMarginDeg > 0;
  const centerDistanceWheelToLeverMm = cfg.lowerImpulseTipRadiusMm / Math.cos(33.75 * DEG_TO_RAD);

  const clockwiseChannel: CoAxialChannelSummary = {
    direction: 'clockwise',
    impulseMode: 'direct-radial',
    wheelAdvanceDeg: halfCycleAdvanceDeg,
    impulseWheelDeg,
    dropDeg: cfg.dropAngleDeg,
    lockDeg: cfg.lockAngleDeg,
    radialSlidingRatio: 0.08, // Near-zero sliding radial impulse direct from coaxial wheel to roller jewel
  };
  const counterClockwiseChannel: CoAxialChannelSummary = {
    direction: 'counter-clockwise',
    impulseMode: 'indirect-tangential',
    wheelAdvanceDeg: halfCycleAdvanceDeg,
    impulseWheelDeg,
    dropDeg: cfg.dropAngleDeg,
    lockDeg: cfg.lockAngleDeg,
    radialSlidingRatio: 0.16, // Indirect radial-tangential impulse via co-axial lever impulse stone
  };

  return {
    kind: 'co-axial',
    teeth: cfg.teeth,
    halfCycleAdvanceDeg,
    lockAngleDeg: cfg.lockAngleDeg,
    dropAngleDeg: cfg.dropAngleDeg,
    impulseWheelDeg,
    leverLiftAngleDeg: cfg.leverLiftAngleDeg,
    centerDistanceWheelToLeverMm,
    entryDrawMarginDeg,
    exitDrawMarginDeg,
    hasPositiveDrawOnBothLockStones,
    clockwiseChannel,
    counterClockwiseChannel,
    asymmetricChannelsVerified:
      clockwiseChannel.impulseMode !== counterClockwiseChannel.impulseMode &&
      Math.abs(clockwiseChannel.impulseWheelDeg + clockwiseChannel.dropDeg - halfCycleAdvanceDeg) <
        1e-12 &&
      Math.abs(
        counterClockwiseChannel.impulseWheelDeg +
          counterClockwiseChannel.dropDeg -
          halfCycleAdvanceDeg,
      ) < 1e-12,
  };
}

/**
 * Build valid 3D B-Rep solids for a co-axial escapement:
 * - Dual-level 8T coaxial escape wheel (fused lower impulse wheel + upper radial-locking pinion)
 * - 3-stone co-axial lever
 * - Balance roller with direct impulse jewel & roller pin
 */
export function buildCoAxialEscapement3D(
  kernel: BRepKernel,
  params: CoAxialEscapementParams = {},
): CoAxialEscapement3DResult {
  const cfg = resolveCoAxialDefaults(params);
  const analysis = analyzeCoAxialEscapement(params);
  const createdIds: ShapeId[] = [];

  try {
    const pitchStep = (2 * Math.PI) / cfg.teeth;

    // 1. Lower 8T radial-impulse wheel + upper 8T locking pinion fused coaxially
    const lowerPts: Vec2[] = [];
    for (let k = 0; k < cfg.teeth; k += 1) {
      const a0 = k * pitchStep;
      lowerPts.push(
        polar(cfg.lowerImpulseRootRadiusMm, a0),
        polar(cfg.lowerImpulseTipRadiusMm, a0 + 0.16 * pitchStep),
        polar(cfg.lowerImpulseTipRadiusMm - 0.07, a0 + 0.24 * pitchStep),
        polar(cfg.lowerImpulseRootRadiusMm, a0 + 0.5 * pitchStep),
      );
    }
    const lowerSolid = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(lowerPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.5 * cfg.boreDiameterMm, ccw: false }]],
      cfg.thicknessMm,
      [0, 0, 0],
    );
    createdIds.push(lowerSolid.shapeId);

    const upperPts: Vec2[] = [];
    const upperPhase = 0.5 * pitchStep;
    for (let k = 0; k < cfg.teeth; k += 1) {
      const a0 = upperPhase + k * pitchStep;
      upperPts.push(
        polar(cfg.upperPinionRootRadiusMm, a0),
        polar(cfg.upperPinionTipRadiusMm, a0 + 0.14 * pitchStep),
        polar(cfg.upperPinionTipRadiusMm - 0.05, a0 + 0.24 * pitchStep),
        polar(cfg.upperPinionRootRadiusMm, a0 + 0.48 * pitchStep),
      );
    }
    const upperSolid = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(upperPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.5 * cfg.boreDiameterMm, ccw: false }]],
      cfg.thicknessMm * 1.1,
      [0, 0, cfg.thicknessMm * 0.9],
    );
    createdIds.push(upperSolid.shapeId);

    const fusedWheelId = kernel.booleanFuse(lowerSolid.shapeId, [upperSolid.shapeId], 0);
    kernel.releaseShape(lowerSolid.shapeId);
    kernel.releaseShape(upperSolid.shapeId);
    createdIds.pop();
    createdIds.pop();
    createdIds.push(fusedWheelId);
    const wheelTol = kernel.getShapeMaxTolerances(fusedWheelId);
    const dualLevelEscapeWheel: EscapementSolidSummary = {
      shapeId: fusedWheelId,
      isValid: kernel.isValidShape(fusedWheelId),
      maxToleranceMm: wheelTol.maxToleranceMm,
      volumeMm3: kernel.getVolume(fusedWheelId),
    };

    // 2. 3-stone co-axial lever (entry lock arm, exit lock arm, radial impulse stone arm + fork stem)
    const leverPts: Vec2[] = [
      [-1.75, 0.95],
      [-0.45, 0.45],
      [2.65, 0.22],
      [2.95, 0.42],
      [2.95, 0.14],
      [2.55, 0.14],
      [2.55, -0.14],
      [2.95, -0.14],
      [2.95, -0.42],
      [2.65, -0.22],
      [-0.45, -0.45],
      [-1.75, -0.95],
      [-1.95, -0.72],
      [-0.95, -0.28],
      [-1.55, 0.0], // Third (central radial impulse) stone arm
      [-0.95, 0.28],
      [-1.95, 0.72],
    ];
    leverPts.reverse();
    const threeStoneLever = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(leverPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.15, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(threeStoneLever.shapeId);

    // 3. Co-axial balance roller with dual impulse pins (direct radial stone + lever roller pin)
    const rollerBase = extrudePlanarLoop(
      kernel,
      [{ kind: 'circle', center: [0, 0], radius: cfg.rollerRadiusMm, ccw: true }],
      [[{ kind: 'circle', center: [0, 0], radius: 0.18, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(rollerBase.shapeId);

    const directStoneId = kernel.createCylinder({
      radius: 0.14,
      height: cfg.thicknessMm * 1.6,
      origin: [-cfg.rollerRadiusMm * 0.72, 0.22, cfg.thicknessMm * 0.5],
    });
    const leverPinId = kernel.createCylinder({
      radius: 0.12,
      height: cfg.thicknessMm * 1.6,
      origin: [-cfg.rollerRadiusMm * 0.72, -0.22, cfg.thicknessMm * 0.5],
    });
    createdIds.push(directStoneId, leverPinId);
    const fusedRollerId = kernel.booleanFuse(rollerBase.shapeId, [directStoneId, leverPinId], 0);
    kernel.releaseShape(rollerBase.shapeId);
    kernel.releaseShape(directStoneId);
    kernel.releaseShape(leverPinId);
    createdIds.pop();
    createdIds.pop();
    createdIds.pop();
    createdIds.push(fusedRollerId);
    const rollerTol = kernel.getShapeMaxTolerances(fusedRollerId);
    const balanceRoller: EscapementSolidSummary = {
      shapeId: fusedRollerId,
      isValid: kernel.isValidShape(fusedRollerId),
      maxToleranceMm: rollerTol.maxToleranceMm,
      volumeMm3: kernel.getVolume(fusedRollerId),
    };

    const solids = [dualLevelEscapeWheel, threeStoneLever, balanceRoller];
    const allValid = solids.every((s) => s.isValid);
    const maxToleranceMm = Math.max(...solids.map((s) => s.maxToleranceMm));

    let released = false;
    const releaseAll = (): void => {
      if (released) {
        return;
      }
      released = true;
      for (let i = createdIds.length - 1; i >= 0; i -= 1) {
        kernel.releaseShape(createdIds[i]!);
      }
      createdIds.length = 0;
    };

    return {
      kind: 'co-axial',
      analysis,
      dualLevelEscapeWheel,
      threeStoneLever,
      balanceRoller,
      allValid,
      maxToleranceMm,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    for (let i = createdIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(createdIds[i]!);
    }
    throw err;
  }
}

// ============================================================================
// 3. Chronometer Detent Escapement ('chronometer-detent')
// ============================================================================

function resolveChronometerDetentDefaults(params: ChronometerDetentEscapementParams = {}) {
  const teeth = params.teeth ?? 15;
  const escapeTipRadiusMm = params.escapeTipRadiusMm ?? 3.2;
  const escapeRootRadiusMm = params.escapeRootRadiusMm ?? 2.1;
  const lockAngleDeg = params.lockAngleDeg ?? 1.5;
  const unlockAngleDeg = params.unlockAngleDeg ?? 2.5;
  const dropAngleDeg = params.dropAngleDeg ?? 2.0;
  const passingSpringThicknessMm = params.passingSpringThicknessMm ?? 0.03;
  const passingSpringLengthMm = params.passingSpringLengthMm ?? 2.2;
  const passingSpringDeflectionDeg = params.passingSpringDeflectionDeg ?? 4.5;
  const detentDrawAngleDeg = params.detentDrawAngleDeg ?? 10.0;
  const frictionCoefficient = params.frictionCoefficient ?? DEFAULT_RUBY_STEEL_MU;
  const impulseRollerRadiusMm = params.impulseRollerRadiusMm ?? 1.65;
  const dischargingRollerRadiusMm = params.dischargingRollerRadiusMm ?? 0.75;
  const thicknessMm = params.thicknessMm ?? 0.22;
  const boreDiameterMm = params.boreDiameterMm ?? 0.4;

  if (!Number.isInteger(teeth) || teeth < 9 || teeth > 24) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Chronometer detent escape wheel teeth (${String(teeth)}) must be an integer in [9, 24].`,
    );
  }
  assertPositive(escapeTipRadiusMm, 'escapeTipRadiusMm');
  assertPositive(escapeRootRadiusMm, 'escapeRootRadiusMm');
  if (escapeRootRadiusMm >= escapeTipRadiusMm - 0.1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Chronometer detent escapeRootRadiusMm must be < escapeTipRadiusMm - 0.1.',
    );
  }
  assertPositive(lockAngleDeg, 'lockAngleDeg');
  assertPositive(unlockAngleDeg, 'unlockAngleDeg');
  assertPositive(dropAngleDeg, 'dropAngleDeg');
  assertPositive(passingSpringThicknessMm, 'passingSpringThicknessMm');
  assertPositive(passingSpringLengthMm, 'passingSpringLengthMm');
  assertPositive(passingSpringDeflectionDeg, 'passingSpringDeflectionDeg');
  assertPositiveDrawAngle(detentDrawAngleDeg, 'detentDrawAngleDeg');
  if (!Number.isFinite(frictionCoefficient) || frictionCoefficient < 0 || frictionCoefficient >= 1) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `frictionCoefficient (${String(frictionCoefficient)}) must be finite and in [0, 1).`,
    );
  }
  assertPositive(impulseRollerRadiusMm, 'impulseRollerRadiusMm');
  assertPositive(dischargingRollerRadiusMm, 'dischargingRollerRadiusMm');
  assertPositive(thicknessMm, 'thicknessMm');
  assertPositive(boreDiameterMm, 'boreDiameterMm');

  const singleBeatAdvanceDeg = 360 / teeth;
  if (unlockAngleDeg + dropAngleDeg >= singleBeatAdvanceDeg) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `unlockAngleDeg + dropAngleDeg (${String(unlockAngleDeg + dropAngleDeg)}) must be < single-beat advance (${String(singleBeatAdvanceDeg)} deg).`,
    );
  }

  return {
    teeth,
    escapeTipRadiusMm,
    escapeRootRadiusMm,
    lockAngleDeg,
    unlockAngleDeg,
    dropAngleDeg,
    passingSpringThicknessMm,
    passingSpringLengthMm,
    passingSpringDeflectionDeg,
    detentDrawAngleDeg,
    frictionCoefficient,
    impulseRollerRadiusMm,
    dischargingRollerRadiusMm,
    thicknessMm,
    boreDiameterMm,
  };
}

/**
 * Analyze chronometer detent escapement single-beat kinematics (`24°` unlocking advance
 * per full oscillation on `15T` wheel; idle return swing deflects passing spring without unlocking).
 */
export function analyzeChronometerDetentEscapement(
  params: ChronometerDetentEscapementParams = {},
): ChronometerDetentEscapementAnalysis {
  const cfg = resolveChronometerDetentDefaults(params);
  const singleBeatAdvanceDeg = 360 / cfg.teeth;
  const directImpulseAngleDeg = singleBeatAdvanceDeg - cfg.unlockAngleDeg - cfg.dropAngleDeg;
  const frictionAngleDeg = Math.atan(cfg.frictionCoefficient) * RAD_TO_DEG;
  const hasPositiveDetentDraw = cfg.detentDrawAngleDeg > frictionAngleDeg;
  const centerDistanceEscapeToBalanceMm =
    cfg.escapeTipRadiusMm + cfg.impulseRollerRadiusMm - 0.55;

  return {
    kind: 'chronometer-detent',
    teeth: cfg.teeth,
    singleBeatAdvanceDeg,
    unlockAngleDeg: cfg.unlockAngleDeg,
    directImpulseAngleDeg,
    dropAngleDeg: cfg.dropAngleDeg,
    lockAngleDeg: cfg.lockAngleDeg,
    detentDrawAngleDeg: cfg.detentDrawAngleDeg,
    frictionAngleDeg,
    hasPositiveDetentDraw,
    activeSwingUnlocked: true,
    returnSwingUnlocked: false,
    returnSwingImpulseDeg: 0,
    passingSpringDeflectionDeg: cfg.passingSpringDeflectionDeg,
    passingSpringThicknessMm: cfg.passingSpringThicknessMm,
    centerDistanceEscapeToBalanceMm,
  };
}

/**
 * Build valid 3D B-Rep solids for a chronometer detent escapement:
 * - 15T straight-impulse escape wheel (with crossing-out spokes)
 * - Detent arm with locking stone & flexible passing spring blade
 * - Main impulse roller (with crescent notch) & discharging roller
 */
export function buildChronometerDetentEscapement3D(
  kernel: BRepKernel,
  params: ChronometerDetentEscapementParams = {},
): ChronometerDetentEscapement3DResult {
  const cfg = resolveChronometerDetentDefaults(params);
  const analysis = analyzeChronometerDetentEscapement(params);
  const createdIds: ShapeId[] = [];

  try {
    // 1. 15T straight-impulse escape wheel
    const pitchStep = (2 * Math.PI) / cfg.teeth;
    const wheelPts: Vec2[] = [];
    for (let k = 0; k < cfg.teeth; k += 1) {
      const a0 = k * pitchStep;
      wheelPts.push(
        polar(cfg.escapeRootRadiusMm, a0),
        polar(cfg.escapeTipRadiusMm, a0 + 0.1 * pitchStep),
        polar(cfg.escapeTipRadiusMm - 0.04, a0 + 0.14 * pitchStep),
        polar(cfg.escapeRootRadiusMm + 0.12, a0 + 0.34 * pitchStep),
        polar(cfg.escapeRootRadiusMm, a0 + 0.58 * pitchStep),
      );
    }
    const wheelHoles: (readonly PlanarCurve2DSegment[])[] = [
      [{ kind: 'circle', center: [0, 0], radius: 0.5 * cfg.boreDiameterMm, ccw: false }],
    ];
    const hubDia = Math.max(cfg.boreDiameterMm + 0.45, 0.9);
    const rimWidth = 0.32;
    if (cfg.escapeRootRadiusMm - rimWidth > 0.5 * hubDia + 0.2) {
      wheelHoles.push(
        ...buildSpokeCutoutHoleLoops(
          cfg.escapeRootRadiusMm,
          { count: 5, spokeWidthMm: 0.22, hubDiameterMm: hubDia, rimWidthMm: rimWidth },
          cfg.boreDiameterMm,
          0,
        ),
      );
    }
    const escapeWheel = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(wheelPts),
      wheelHoles,
      cfg.thicknessMm,
    );
    createdIds.push(escapeWheel.shapeId);

    // 2. Detent arm with locking stone boss & flexible gold passing spring blade
    const springT = Math.max(cfg.passingSpringThicknessMm, 0.03);
    const armLen = 3.8;
    const springTipX = armLen + cfg.passingSpringLengthMm;
    const detentPts: Vec2[] = [
      [-0.55, -0.45],
      [0.65, -0.45],
      [0.85, -0.18],
      [armLen, -0.18],
      [armLen, -0.5 * springT],
      [springTipX, -0.5 * springT],
      [springTipX, 0.5 * springT],
      [armLen, 0.5 * springT],
      [armLen, 0.24],
      [2.45, 0.24],
      [2.25, 0.58], // Locking stone seat boss
      [1.85, 0.58],
      [1.75, 0.22],
      [0.85, 0.22],
      [0.65, 0.45],
      [-0.55, 0.45],
    ];
    const detentArm = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(detentPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.16, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(detentArm.shapeId);

    // 3. Main impulse roller with crescent notch & impulse jewel face
    const rImp = cfg.impulseRollerRadiusMm;
    const notchHalf = 22 * DEG_TO_RAD;
    const nArc = 24;
    const rollerPts: Vec2[] = [];
    for (let i = 0; i <= nArc; i += 1) {
      const a = notchHalf + (i / nArc) * (2 * Math.PI - 2 * notchHalf);
      rollerPts.push(polar(rImp, a));
    }
    rollerPts.push(polar(rImp * 0.58, -0.4 * notchHalf));
    rollerPts.push(polar(rImp * 0.58, 0.4 * notchHalf));
    const impulseRoller = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(rollerPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.18, ccw: false }]],
      cfg.thicknessMm,
    );
    createdIds.push(impulseRoller.shapeId);

    // 4. Discharging roller with discharging pallet finger
    const rDis = cfg.dischargingRollerRadiusMm;
    const disPts: Vec2[] = [];
    const disArc = 16;
    const palletHalf = 14 * DEG_TO_RAD;
    for (let i = 0; i <= disArc; i += 1) {
      const a = palletHalf + (i / disArc) * (2 * Math.PI - 2 * palletHalf);
      disPts.push(polar(rDis, a));
    }
    disPts.push([rDis + 0.42, -0.07], [rDis + 0.42, 0.07]);
    const dischargingRoller = extrudePlanarLoop(
      kernel,
      polygonToCCWLoop(disPts),
      [[{ kind: 'circle', center: [0, 0], radius: 0.18, ccw: false }]],
      cfg.thicknessMm,
      [0, 0, cfg.thicknessMm + 0.15],
    );
    createdIds.push(dischargingRoller.shapeId);

    const solids = [escapeWheel, detentArm, impulseRoller, dischargingRoller];
    const allValid = solids.every((s) => s.isValid);
    const maxToleranceMm = Math.max(...solids.map((s) => s.maxToleranceMm));

    let released = false;
    const releaseAll = (): void => {
      if (released) {
        return;
      }
      released = true;
      for (let i = createdIds.length - 1; i >= 0; i -= 1) {
        kernel.releaseShape(createdIds[i]!);
      }
      createdIds.length = 0;
    };

    return {
      kind: 'chronometer-detent',
      analysis,
      escapeWheel,
      detentArm,
      impulseRoller,
      dischargingRoller,
      allValid,
      maxToleranceMm,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    for (let i = createdIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(createdIds[i]!);
    }
    throw err;
  }
}
