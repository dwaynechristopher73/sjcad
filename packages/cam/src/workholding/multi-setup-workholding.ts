/**
 * Headless Multi-Setup Workholding Engine (`EQ-CAM-012`, Wave 24 Option C).
 * Pure TypeScript (0 DOM/Three.js/OCCT imports), canonical IEEE-754 mm Z-up (`Trap W2`, `Trap W3`).
 */

import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import { BRIDGEPORT_SERIES_I_TRAVEL_MM } from '@sjcad/interchange';
import type { CamFixtureKeepOutBox, CamWcsFrame, CamWcsOffset } from '../ir/cam-ir.js';
import { CamValidationError, type CamSourceTag } from '../library/tool-library.js';

export type WorkholdingFixtureKind =
  | 'kurt-d688-vise' | 'soft-jaws' | 'step-clamps' | 'modular-fixture-plate' | 'rotary-tombstone-4ax';
export type WorkholdingMachineId = 'bridgeport-series-1' | 'haas-mini-mill' | 'tormach-1100mx';
export type WorkholdingFlipMode =
  | 'single-setup-g54' | 'flip-x-180-g55' | 'flip-y-180-g55' | 'rotary-a90-g55-g57';
export type Mat3RowMajor = readonly [number, number, number, number, number, number, number, number, number];
export type WorkholdingCollisionCode = 'WORKHOLDING_COLLISION' | 'Z_CLEAR_BELOW_CLAMP';

export interface ShopMachineEnvelopeSpec {
  readonly id: WorkholdingMachineId;
  readonly label: string;
  readonly xTravelMm: number;
  readonly yTravelMm: number;
  readonly zTravelMm: number;
  readonly isManualDroOnly: boolean;
  readonly sourceTag: CamSourceTag;
}

export interface WorkholdingSe3Transform {
  readonly rotation3x3: Mat3RowMajor;
  readonly translationMm: Vec3;
  readonly determinant: number;
  readonly maxOrthonormalityError: number;
}

export interface WorkholdingSetupRequest {
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machineId: WorkholdingMachineId;
  readonly flipMode: WorkholdingFlipMode;
  readonly stockBoundsMm: BoundingBox;
  readonly primaryWcs?: CamWcsOffset | undefined;
  readonly secondaryWcs?: CamWcsOffset | undefined;
  readonly jawStepOrParallelHeightMm?: number | undefined;
  readonly jawHeightMm?: number | undefined;
  readonly jawWidthMm?: number | undefined;
  readonly op10TopFacingAllowanceMm?: number | undefined;
  readonly op20TopFacingAllowanceMm?: number | undefined;
  readonly clearanceMarginMm?: number | undefined;
  readonly keepOutSafetyMarginMm?: number | undefined;
  readonly explicitClearanceZMm?: number | undefined;
  readonly toolDiameterMm?: number | undefined;
  readonly holderDiameterMm?: number | undefined;
  readonly toolStickoutMm?: number | undefined;
  readonly minPlannedCutZMm?: number | undefined;
  readonly allowSequentialSingleWcsReprobe?: boolean | undefined;
}

export interface WorkholdingStackupSummary {
  readonly viseBedZMm: number;
  readonly partSeatZMm: number;
  readonly partTopZMm: number;
  readonly jawTopZMm: number;
  readonly jawGripDepthMm: number;
  readonly fixtureMaxZMm: number;
  readonly recommendedClearanceZMm: number;
  readonly hasSufficientGrip: boolean;
  readonly hasJawStrikeRisk: boolean;
}

export interface WorkholdingCollisionFinding {
  readonly code: WorkholdingCollisionCode;
  readonly obstacleId: string;
  readonly obstacleLabel: string;
  readonly severity: 'error' | 'warning';
  readonly component: 'tool' | 'holder' | 'clearance-plane';
  readonly penetrationMm: number;
  readonly message: string;
}

export interface WorkholdingSetupPlanEntry {
  readonly setupId: string;
  readonly label: string;
  readonly wcsOffset: CamWcsOffset;
  readonly wcsFrame: CamWcsFrame;
  readonly rotaryADeg: number;
  readonly op10ToSetupTransform: WorkholdingSe3Transform;
  readonly transformedStockBoundsMm: BoundingBox;
  readonly keepOutBoxes: readonly CamFixtureKeepOutBox[];
  readonly stackup: WorkholdingStackupSummary;
}

export interface MultiSetupWorkholdingPlan {
  readonly schemaVersion: '1.0.0';
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machine: ShopMachineEnvelopeSpec;
  readonly flipMode: WorkholdingFlipMode;
  readonly setups: readonly WorkholdingSetupPlanEntry[];
  readonly totalKeepOutCount: number;
  readonly assemblyBoundsMm: BoundingBox;
  readonly fitsMachineEnvelope: boolean;
  readonly envelopeMarginMm: Vec3;
  readonly collisions: readonly WorkholdingCollisionFinding[];
  readonly passed: boolean;
  readonly sourceTag: CamSourceTag;
  readonly warnings: readonly string[];
}

export const WORKHOLDING_MACHINE_ENVELOPES: Readonly<Record<WorkholdingMachineId, ShopMachineEnvelopeSpec>> =
  Object.freeze({
    'bridgeport-series-1': Object.freeze({
      id: 'bridgeport-series-1', label: 'Bridgeport Series I Knee Mill (2/3-Axis DRO)',
      xTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm, yTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm,
      zTravelMm: BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm, isManualDroOnly: true, sourceTag: 'owner-calibrated',
    }),
    'haas-mini-mill': Object.freeze({
      id: 'haas-mini-mill', label: 'Haas Mini Mill (NGC Class Default)',
      xTravelMm: 406, yTravelMm: 356, zTravelMm: 381, isManualDroOnly: false, sourceTag: 'reference-default',
    }),
    'tormach-1100mx': Object.freeze({
      id: 'tormach-1100mx', label: 'Tormach 1100MX (PathPilot Class Default)',
      xTravelMm: 457, yTravelMm: 279, zTravelMm: 413, isManualDroOnly: false, sourceTag: 'reference-default',
    }),
  });

export const KURT_D688_VISE_DEFAULTS_MM = Object.freeze({
  jawWidthMm: 152.4, jawHeightMm: 44.45, maxOpeningMm: 223.5, jawThicknessMm: 18.4,
  sourceTag: 'reference-default' as CamSourceTag,
});

const WCS_ORDER: readonly CamWcsOffset[] = ['G54', 'G55', 'G56', 'G57', 'G58', 'G59'];
const SE3_TOL = 1e-12;

function nz(v: number): number {
  return v === 0 ? 0 : v;
}

function mkKo(id: string, label: string, min: Vec3, max: Vec3): CamFixtureKeepOutBox {
  return { id, label, boundsMm: { min, max } };
}

function assertPos(field: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', `${field} must be > 0: ${String(value)}.`, field);
  }
}

function assertNonNeg(field: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', `${field} must be >= 0: ${String(value)}.`, field);
  }
}

function trigDeg(angleDeg: number): readonly [number, number] {
  if (!Number.isFinite(angleDeg)) {
    throw new CamValidationError('INVALID_WCS_FRAME', `Rotation angle must be finite: ${String(angleDeg)}.`, 'rotaryADeg');
  }
  const mod = ((angleDeg % 360) + 360) % 360;
  if (Math.abs(mod) < 1e-12) return [1, 0];
  if (Math.abs(mod - 90) < 1e-12) return [0, 1];
  if (Math.abs(mod - 180) < 1e-12) return [-1, 0];
  if (Math.abs(mod - 270) < 1e-12) return [0, -1];
  const rad = (angleDeg * Math.PI) / 180;
  return [Math.cos(rad), Math.sin(rad)];
}

/** Construct an exact right-handed 3x3 proper rotation about +X (`det(R) === +1`). */
export function buildProperRotationX(angleDeg: number): Mat3RowMajor {
  const [c, s] = trigDeg(angleDeg);
  return [1, 0, 0, 0, nz(c), nz(-s), 0, nz(s), nz(c)];
}

/** Construct an exact right-handed 3x3 proper rotation about +Y (`det(R) === +1`). */
export function buildProperRotationY(angleDeg: number): Mat3RowMajor {
  const [c, s] = trigDeg(angleDeg);
  return [nz(c), 0, nz(s), 0, 1, 0, nz(-s), 0, nz(c)];
}

function computeSe3Metrics(r: Mat3RowMajor) {
  const det =
    r[0] * (r[4] * r[8] - r[5] * r[7]) -
    r[1] * (r[3] * r[8] - r[5] * r[6]) +
    r[2] * (r[3] * r[7] - r[4] * r[6]);
  let maxErr = 0;
  let frobSq = 0;
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const err = Math.abs(r[i]! * r[j]! + r[3 + i]! * r[3 + j]! + r[6 + i]! * r[6 + j]! - (i === j ? 1 : 0));
      if (err > maxErr) maxErr = err;
      frobSq += err * err;
    }
  }
  return { determinant: nz(det), maxOrthonormalityError: maxErr, frobError: Math.sqrt(frobSq) };
}

/** Validate `SE(3)` proper rigid transform (`|det(R) - 1| <= 1e-12`, `||R^T R - I_3|| <= 1e-12`). */
export function validateSe3Transform(tf: WorkholdingSe3Transform): void {
  const r = tf.rotation3x3;
  for (let i = 0; i < 9; i += 1) {
    if (!Number.isFinite(r[i])) {
      throw new CamValidationError('INVALID_WCS_FRAME', `SE(3) rotation[${String(i)}] not finite.`, 'rotation3x3');
    }
  }
  if (!tf.translationMm.every(Number.isFinite)) {
    throw new CamValidationError('INVALID_WCS_FRAME', 'SE(3) translation must be finite.', 'translationMm');
  }
  const { determinant, maxOrthonormalityError, frobError } = computeSe3Metrics(r);
  if (Math.abs(determinant - 1) > SE3_TOL) {
    throw new CamValidationError('INVALID_WCS_FRAME', `SE(3) det(R) = ${determinant.toFixed(6)}, expected +1.`, 'rotation3x3');
  }
  if (maxOrthonormalityError > SE3_TOL || frobError > SE3_TOL) {
    throw new CamValidationError('INVALID_WCS_FRAME', `SE(3) non-orthonormal (${maxOrthonormalityError.toExponential(2)}).`, 'rotation3x3');
  }
}

function makeValidatedSe3(rotation3x3: Mat3RowMajor, translationMm: Vec3): WorkholdingSe3Transform {
  const { determinant, maxOrthonormalityError } = computeSe3Metrics(rotation3x3);
  const tf: WorkholdingSe3Transform = {
    rotation3x3,
    translationMm: [nz(translationMm[0]), nz(translationMm[1]), nz(translationMm[2])],
    determinant,
    maxOrthonormalityError,
  };
  validateSe3Transform(tf);
  return tf;
}

/** Apply a proper `SE(3)` rigid transform `p_dst = R * p_src + t`. */
export function applySe3Point(tf: WorkholdingSe3Transform, p: Vec3): Vec3 {
  if (!p.every(Number.isFinite)) {
    throw new CamValidationError('INVALID_WCS_FRAME', 'Point coordinates must be finite.', 'point');
  }
  const r = tf.rotation3x3;
  const t = tf.translationMm;
  return [
    nz(r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + t[0]),
    nz(r[3] * p[0] + r[4] * p[1] + r[5] * p[2] + t[1]),
    nz(r[6] * p[0] + r[7] * p[1] + r[8] * p[2] + t[2]),
  ];
}

/** Compute the exact inverse `SE(3)` rigid transform `(R^T, -R^T t)`. */
export function invertSe3Transform(tf: WorkholdingSe3Transform): WorkholdingSe3Transform {
  validateSe3Transform(tf);
  const r = tf.rotation3x3;
  const t = tf.translationMm;
  const rt: Mat3RowMajor = [r[0], r[3], r[6], r[1], r[4], r[7], r[2], r[5], r[8]];
  return makeValidatedSe3(rt, [
    nz(-(rt[0] * t[0] + rt[1] * t[1] + rt[2] * t[2])),
    nz(-(rt[3] * t[0] + rt[4] * t[1] + rt[5] * t[2])),
    nz(-(rt[6] * t[0] + rt[7] * t[1] + rt[8] * t[2])),
  ]);
}

function validateStockBounds(bounds: BoundingBox) {
  const { min, max } = bounds;
  if (!min.every(Number.isFinite) || !max.every(Number.isFinite)) {
    throw new CamValidationError('INVALID_STOCK', 'Stock bounding box must be finite.', 'stockBoundsMm');
  }
  const dx = max[0] - min[0], dy = max[1] - min[1], dz = max[2] - min[2];
  if (dx <= 0 || dy <= 0 || dz <= 0) {
    throw new CamValidationError('INVALID_STOCK', 'Stock bounding box must have positive X, Y, Z spans.', 'stockBoundsMm');
  }
  return { dx, dy, dz };
}

/** Compute exact right-handed `SE(3)` `Op10 -> Op20` flip-op / rotary datum transfer (`Trap W2`). */
export function computeFlipOpSe3Transform(
  stockBoundsMm: BoundingBox,
  flipMode: WorkholdingFlipMode,
  rotaryADeg: number,
  op10TopAllowanceMm = 0,
  op20TopAllowanceMm = 0,
): WorkholdingSe3Transform {
  const { dz } = validateStockBounds(stockBoundsMm);
  assertNonNeg('op10TopAllowanceMm', op10TopAllowanceMm);
  assertNonNeg('op20TopAllowanceMm', op20TopAllowanceMm);
  if (op10TopAllowanceMm + op20TopAllowanceMm >= dz) {
    throw new CamValidationError('INVALID_STOCK', `Facing allowances exceed stock height (${String(dz)} mm).`, 'op10TopFacingAllowanceMm');
  }
  const { min, max } = stockBoundsMm;
  if (flipMode === 'single-setup-g54') return makeValidatedSe3([1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0]);
  if (flipMode === 'flip-x-180-g55') {
    return makeValidatedSe3(buildProperRotationX(180), [0, min[1] + max[1], min[2] + max[2] - op10TopAllowanceMm]);
  }
  if (flipMode === 'flip-y-180-g55') {
    return makeValidatedSe3(buildProperRotationY(180), [min[0] + max[0], 0, min[2] + max[2] - op10TopAllowanceMm]);
  }
  const r = buildProperRotationX(rotaryADeg);
  const cy = 0.5 * (min[1] + max[1]), cz = 0.5 * (min[2] + max[2]);
  return makeValidatedSe3(r, [0, cy - (r[4] * cy + r[5] * cz), cz - (r[7] * cy + r[8] * cz)]);
}

function transformBoundingBox(bounds: BoundingBox, tf: WorkholdingSe3Transform): BoundingBox {
  const pts: Vec3[] = [];
  for (const x of [bounds.min[0], bounds.max[0]]) {
    for (const y of [bounds.min[1], bounds.max[1]]) {
      for (const z of [bounds.min[2], bounds.max[2]]) pts.push(applySe3Point(tf, [x, y, z]));
    }
  }
  return {
    min: [nz(Math.min(...pts.map((p) => p[0]))), nz(Math.min(...pts.map((p) => p[1]))), nz(Math.min(...pts.map((p) => p[2])))],
    max: [nz(Math.max(...pts.map((p) => p[0]))), nz(Math.max(...pts.map((p) => p[1]))), nz(Math.max(...pts.map((p) => p[2])))],
  };
}

function unionBoxes(boxes: readonly BoundingBox[]): BoundingBox {
  return {
    min: [nz(Math.min(...boxes.map((b) => b.min[0]))), nz(Math.min(...boxes.map((b) => b.min[1]))), nz(Math.min(...boxes.map((b) => b.min[2])))],
    max: [nz(Math.max(...boxes.map((b) => b.max[0]))), nz(Math.max(...boxes.map((b) => b.max[1]))), nz(Math.max(...boxes.map((b) => b.max[2])))],
  };
}

/** Generate deterministic 3D fixture keep-out boxes for all 5 shop fixtures (`Trap W3`). */
export function buildFixtureKeepOutBoxes(
  fixtureKind: WorkholdingFixtureKind,
  stockBoundsMm: BoundingBox,
  opts: { readonly jawWidthMm: number; readonly jawHeightMm: number; readonly jawStepOrParallelHeightMm: number },
): readonly CamFixtureKeepOutBox[] {
  const { dx, dy, dz } = validateStockBounds(stockBoundsMm);
  assertPos('jawWidthMm', opts.jawWidthMm);
  assertPos('jawHeightMm', opts.jawHeightMm);
  assertNonNeg('jawStepOrParallelHeightMm', opts.jawStepOrParallelHeightMm);

  const { min, max } = stockBoundsMm;
  const cx = 0.5 * (min[0] + max[0]), cy = 0.5 * (min[1] + max[1]);
  const halfJawW = Math.max(0.5 * opts.jawWidthMm, 0.5 * dx);
  const jawThick = KURT_D688_VISE_DEFAULTS_MM.jawThicknessMm;

  if (fixtureKind === 'kurt-d688-vise') {
    const hPar = opts.jawStepOrParallelHeightMm, bedZ = min[2] - hPar, topZ = bedZ + opts.jawHeightMm;
    const parT = Math.min(6.35, 0.25 * dy);
    const boxes = [
      mkKo('kurt-d688-fixed-jaw', 'Kurt D688 Fixed Jaw', [cx - halfJawW, max[1], bedZ], [cx + halfJawW, max[1] + jawThick, topZ]),
      mkKo('kurt-d688-movable-jaw', 'Kurt D688 Movable Jaw', [cx - halfJawW, min[1] - jawThick, bedZ], [cx + halfJawW, min[1], topZ]),
      mkKo('kurt-d688-vise-base', 'Kurt D688 Vise Bed', [cx - halfJawW, min[1] - jawThick, bedZ - 40], [cx + halfJawW, max[1] + jawThick, bedZ]),
    ];
    if (hPar > 0) {
      boxes.push(
        mkKo('kurt-d688-parallel-front', 'Precision Parallel (Front)', [cx - halfJawW, min[1], bedZ], [cx + halfJawW, min[1] + parT, min[2]]),
        mkKo('kurt-d688-parallel-back', 'Precision Parallel (Back)', [cx - halfJawW, max[1] - parT, bedZ], [cx + halfJawW, max[1], min[2]]),
      );
    }
    return boxes;
  }
  if (fixtureKind === 'soft-jaws') {
    const bedZ = min[2] - Math.max(0, opts.jawHeightMm - opts.jawStepOrParallelHeightMm), topZ = bedZ + opts.jawHeightMm;
    return [
      mkKo('soft-jaw-fixed', 'Machinable Soft Jaw (Fixed)', [cx - halfJawW, max[1], bedZ], [cx + halfJawW, max[1] + 25.4, topZ]),
      mkKo('soft-jaw-movable', 'Machinable Soft Jaw (Movable)', [cx - halfJawW, min[1] - 25.4, bedZ], [cx + halfJawW, min[1], topZ]),
      mkKo('soft-jaw-step-floor', 'Soft Jaw Machined Step Floor', [cx - halfJawW, min[1], bedZ - 30], [cx + halfJawW, max[1], min[2]]),
    ];
  }
  if (fixtureKind === 'step-clamps') {
    const clampW = Math.min(32, Math.max(16, 0.3 * dx)), clampTopZ = max[2] + 18;
    return [
      mkKo('step-clamp-front', 'Step / Toe Clamp (Front -Y)', [cx - 0.5 * clampW, min[1] - 50, min[2]], [cx + 0.5 * clampW, min[1] - 10, clampTopZ]),
      mkKo('step-clamp-back', 'Step / Toe Clamp (Back +Y)', [cx - 0.5 * clampW, max[1] + 10, min[2]], [cx + 0.5 * clampW, max[1] + 50, clampTopZ]),
      mkKo('step-clamp-table-bed', 'Mill Table / Subplate Surface', [min[0] - 25, min[1] - 50, min[2] - 25.4], [max[0] + 25, max[1] + 50, min[2]]),
    ];
  }
  if (fixtureKind === 'modular-fixture-plate') {
    const locH = Math.min(12, 0.5 * dz);
    return [
      mkKo('fixture-plate-subplate', 'Modular Fixture Subplate', [min[0] - 30, min[1] - 30, min[2] - 25.4], [max[0] + 30, max[1] + 30, min[2]]),
      mkKo('fixture-plate-locator-left', 'Modular Edge Clamp (Left -X)', [min[0] - 28, cy - 12, min[2]], [min[0] - 10, cy + 12, min[2] + locH]),
      mkKo('fixture-plate-locator-right', 'Modular Edge Clamp (Right +X)', [max[0] + 10, cy - 12, min[2]], [max[0] + 28, cy + 12, min[2] + locH]),
    ];
  }
  const clampH = Math.min(14, 0.55 * dz);
  return [
    mkKo('tombstone-column', '4-Axis Rotary Tombstone Column', [min[0] - 25, min[1] - 20, min[2] - 60], [max[0] + 25, max[1] + 20, min[2]]),
    mkKo('tombstone-clamp-left', 'Tombstone Work Clamp (Left -X)', [min[0] - 26, cy - 12, min[2]], [min[0] - 10, cy + 12, min[2] + clampH]),
    mkKo('tombstone-clamp-right', 'Tombstone Work Clamp (Right +X)', [max[0] + 10, cy - 12, min[2]], [max[0] + 26, cy + 12, min[2] + clampH]),
  ];
}

function boxOverlapDepth(a: BoundingBox, b: BoundingBox): number {
  const ox = Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]);
  const oy = Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]);
  const oz = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]);
  return ox <= 0 || oy <= 0 || oz <= 0 ? 0 : Math.min(ox, oy, oz);
}

/** Analytical cylinder-vs-AABB collision & `Z_clear` guard against fixture keep-outs (`Trap W3`). */
export function checkToolEnvelopeAgainstKeepOuts(
  stockBoundsMm: BoundingBox,
  keepOutBoxes: readonly CamFixtureKeepOutBox[],
  opts: {
    readonly toolDiameterMm: number;
    readonly holderDiameterMm: number;
    readonly toolStickoutMm: number;
    readonly minPlannedCutZMm: number;
    readonly clearanceZMm: number;
    readonly safetyMarginMm?: number | undefined;
  },
): readonly WorkholdingCollisionFinding[] {
  validateStockBounds(stockBoundsMm);
  assertPos('toolDiameterMm', opts.toolDiameterMm);
  assertPos('holderDiameterMm', opts.holderDiameterMm);
  assertPos('toolStickoutMm', opts.toolStickoutMm);
  if (!Number.isFinite(opts.minPlannedCutZMm) || !Number.isFinite(opts.clearanceZMm)) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'minPlannedCutZMm and clearanceZMm must be finite.', 'clearanceZMm');
  }
  const margin = opts.safetyMarginMm ?? 2.0;
  assertNonNeg('safetyMarginMm', margin);

  const rT = 0.5 * opts.toolDiameterMm, rH = 0.5 * opts.holderDiameterMm;
  const toolEnv: BoundingBox = {
    min: [stockBoundsMm.min[0] - rT, stockBoundsMm.min[1] - rT, opts.minPlannedCutZMm],
    max: [stockBoundsMm.max[0] + rT, stockBoundsMm.max[1] + rT, opts.minPlannedCutZMm + opts.toolStickoutMm],
  };
  const holderEnv: BoundingBox = {
    min: [stockBoundsMm.min[0] - rH, stockBoundsMm.min[1] - rH, opts.minPlannedCutZMm + opts.toolStickoutMm],
    max: [stockBoundsMm.max[0] + rH, stockBoundsMm.max[1] + rH, opts.minPlannedCutZMm + opts.toolStickoutMm + 60],
  };
  const findings: WorkholdingCollisionFinding[] = [];
  const pushFinding = (
    code: WorkholdingCollisionCode, box: CamFixtureKeepOutBox, component: 'tool' | 'holder' | 'clearance-plane',
    penetrationMm: number, message: string,
  ): void => {
    findings.push({ code, obstacleId: box.id, obstacleLabel: box.label, severity: 'error', component, penetrationMm: nz(penetrationMm), message });
  };

  for (const box of keepOutBoxes) {
    const reqClearZ = box.boundsMm.max[2] + margin;
    if (opts.clearanceZMm <= reqClearZ) {
      pushFinding('Z_CLEAR_BELOW_CLAMP', box, 'clearance-plane', Math.max(0, reqClearZ - opts.clearanceZMm),
        `Z_CLEAR_BELOW_CLAMP: rapid Z (${opts.clearanceZMm.toFixed(3)} mm) <= "${box.label}" + margin (${reqClearZ.toFixed(3)} mm).`);
    }
    const inf: BoundingBox = {
      min: [box.boundsMm.min[0] - margin, box.boundsMm.min[1] - margin, box.boundsMm.min[2] - margin],
      max: [box.boundsMm.max[0] + margin, box.boundsMm.max[1] + margin, box.boundsMm.max[2] + margin],
    };
    const toolPen = boxOverlapDepth(toolEnv, inf);
    if (toolPen > 1e-9) {
      pushFinding('WORKHOLDING_COLLISION', box, 'tool', toolPen, `WORKHOLDING_COLLISION: tool intersects "${box.label}" by ${toolPen.toFixed(3)} mm.`);
    }
    const holderPen = boxOverlapDepth(holderEnv, inf);
    if (holderPen > 1e-9) {
      pushFinding('WORKHOLDING_COLLISION', box, 'holder', holderPen, `WORKHOLDING_COLLISION: holder intersects "${box.label}" by ${holderPen.toFixed(3)} mm.`);
    }
  }
  return findings;
}

function computeStackup(
  fixtureKind: WorkholdingFixtureKind, setupStock: BoundingBox, keepOuts: readonly CamFixtureKeepOutBox[],
  jawHeightMm: number, jawStepOrParallelHeightMm: number, clearanceMarginMm: number, minPlannedCutZMm: number | undefined,
): WorkholdingStackupSummary {
  const partSeatZMm = setupStock.min[2], partTopZMm = setupStock.max[2], stockH = partTopZMm - partSeatZMm;
  const isVise = fixtureKind === 'kurt-d688-vise' || fixtureKind === 'soft-jaws';
  const viseBedZMm = fixtureKind === 'kurt-d688-vise'
    ? partSeatZMm - jawStepOrParallelHeightMm
    : fixtureKind === 'soft-jaws'
      ? partSeatZMm - (jawHeightMm - jawStepOrParallelHeightMm)
      : partSeatZMm - 25.4;
  const jawTopZMm = isVise ? viseBedZMm + jawHeightMm : partSeatZMm;
  const jawGripDepthMm = isVise ? Math.min(jawTopZMm, partTopZMm) - partSeatZMm : stockH;
  const fixtureMaxZMm = Math.max(partSeatZMm, ...keepOuts.map((b) => b.boundsMm.max[2]));
  const recommendedClearanceZMm = Math.max(partTopZMm, fixtureMaxZMm) + clearanceMarginMm;
  const hasSufficientGrip = isVise ? jawGripDepthMm > 0 && jawGripDepthMm >= Math.min(3.0, 0.25 * stockH) - 1e-9 : stockH > 0;
  const hasJawStrikeRisk =
    minPlannedCutZMm !== undefined &&
    (isVise
      ? minPlannedCutZMm < jawTopZMm + 1.0 - 1e-9 || minPlannedCutZMm < partSeatZMm + 0.5 - 1e-9
      : minPlannedCutZMm < partSeatZMm + 0.5 - 1e-9);
  return {
    viseBedZMm: nz(viseBedZMm), partSeatZMm: nz(partSeatZMm), partTopZMm: nz(partTopZMm),
    jawTopZMm: nz(jawTopZMm), jawGripDepthMm: nz(jawGripDepthMm), fixtureMaxZMm: nz(fixtureMaxZMm),
    recommendedClearanceZMm: nz(recommendedClearanceZMm), hasSufficientGrip, hasJawStrikeRisk,
  };
}

function resolveSetupSpecs(
  flipMode: WorkholdingFlipMode, primaryWcs: CamWcsOffset, secondaryWcs: CamWcsOffset, allowSingleWcsReprobe: boolean,
) {
  const warnings: string[] = [];
  if (flipMode === 'single-setup-g54') {
    return { specs: [{ setupId: 'op10', label: 'Op10 Primary Setup', wcsOffset: primaryWcs, rotaryADeg: 0, isFlipOp: false }], warnings };
  }
  if (flipMode === 'flip-x-180-g55' || flipMode === 'flip-y-180-g55') {
    if (primaryWcs === secondaryWcs) {
      if (!allowSingleWcsReprobe) {
        throw new CamValidationError('INVALID_WCS_FRAME', `Op10/Op20 cannot silently share ${primaryWcs}.`, 'secondaryWcs');
      }
      warnings.push(`Sequential single-WCS ${primaryWcs} reuse declared: mandatory re-pickup interlock before Op20.`);
    }
    const axisTag = flipMode === 'flip-x-180-g55' ? 'X-180°' : 'Y-180°';
    return {
      specs: [
        { setupId: 'op10', label: 'Op10 Primary Setup', wcsOffset: primaryWcs, rotaryADeg: 0, isFlipOp: false },
        { setupId: 'op20', label: `Op20 Flip (${axisTag})`, wcsOffset: secondaryWcs, rotaryADeg: 180, isFlipOp: true },
      ],
      warnings,
    };
  }
  const startIdx = WCS_ORDER.indexOf(primaryWcs);
  if (startIdx < 0) throw new CamValidationError('INVALID_WCS_FRAME', `Unsupported WCS "${String(primaryWcs)}".`, 'primaryWcs');
  const angles = [0, 90, 180, 270] as const;
  if (startIdx + angles.length > WCS_ORDER.length && !allowSingleWcsReprobe) {
    throw new CamValidationError('INVALID_WCS_FRAME', `4-axis rotary from ${primaryWcs} requires 4 distinct G54..G59 slots.`, 'primaryWcs');
  }
  if (startIdx + angles.length > WCS_ORDER.length) warnings.push(`Sequential WCS reuse on 4-axis rotary starting at ${primaryWcs}.`);
  return {
    specs: angles.map((aDeg, idx) => ({
      setupId: `op${String((idx + 1) * 10)}`,
      label: `Op${String((idx + 1) * 10)} Rotary Index A${String(aDeg)}°`,
      wcsOffset: startIdx + idx < WCS_ORDER.length ? WCS_ORDER[startIdx + idx]! : primaryWcs,
      rotaryADeg: aDeg,
      isFlipOp: idx > 0,
    })),
    warnings,
  };
}

/** Build and validate a complete multi-setup workholding plan (`EQ-CAM-012`, `Trap W2` & `Trap W3`). */
export function buildMultiSetupWorkholdingPlan(req: WorkholdingSetupRequest): MultiSetupWorkholdingPlan {
  const { dy, dz } = validateStockBounds(req.stockBoundsMm);
  const machine = WORKHOLDING_MACHINE_ENVELOPES[req.machineId];
  const jawWidthMm = req.jawWidthMm ?? KURT_D688_VISE_DEFAULTS_MM.jawWidthMm;
  const jawHeightMm = req.jawHeightMm ?? KURT_D688_VISE_DEFAULTS_MM.jawHeightMm;
  const jawStepOrParallelHeightMm = req.jawStepOrParallelHeightMm ?? (req.fixtureKind === 'soft-jaws' ? 6.35 : 25.4);
  const op10Allowance = req.op10TopFacingAllowanceMm ?? 1.0;
  const op20Allowance = req.op20TopFacingAllowanceMm ?? 1.0;
  const clearanceMarginMm = req.clearanceMarginMm ?? 10.0;
  const safetyMarginMm = req.keepOutSafetyMarginMm ?? 2.0;
  const toolDiameterMm = req.toolDiameterMm ?? 10.0;
  const holderDiameterMm = req.holderDiameterMm ?? 44.0;
  const toolStickoutMm = req.toolStickoutMm ?? 35.0;

  assertPos('jawWidthMm', jawWidthMm);
  assertPos('jawHeightMm', jawHeightMm);
  assertNonNeg('jawStepOrParallelHeightMm', jawStepOrParallelHeightMm);
  assertNonNeg('op10TopFacingAllowanceMm', op10Allowance);
  assertNonNeg('op20TopFacingAllowanceMm', op20Allowance);
  assertPos('clearanceMarginMm', clearanceMarginMm);
  assertNonNeg('keepOutSafetyMarginMm', safetyMarginMm);
  assertPos('toolDiameterMm', toolDiameterMm);
  assertPos('holderDiameterMm', holderDiameterMm);
  assertPos('toolStickoutMm', toolStickoutMm);

  if (op10Allowance + op20Allowance >= dz) {
    throw new CamValidationError('INVALID_STOCK', `Facing allowances exceed stock height (${String(dz)} mm).`, 'op10TopFacingAllowanceMm');
  }
  if ((req.fixtureKind === 'kurt-d688-vise' || req.fixtureKind === 'soft-jaws') && dy > KURT_D688_VISE_DEFAULTS_MM.maxOpeningMm) {
    throw new CamValidationError('INVALID_STOCK', `Stock Y (${dy.toFixed(2)} mm) exceeds Kurt D688 max opening.`, 'stockBoundsMm');
  }
  if (req.fixtureKind === 'soft-jaws' && jawStepOrParallelHeightMm >= jawHeightMm) {
    throw new CamValidationError('INVALID_STEP_PARAMETER', 'Soft-jaw step depth must be < jaw height.', 'jawStepOrParallelHeightMm');
  }

  const { specs, warnings: wcsWarnings } = resolveSetupSpecs(
    req.flipMode, req.primaryWcs ?? 'G54', req.secondaryWcs ?? 'G55', req.allowSequentialSingleWcsReprobe ?? false,
  );
  const warnings: string[] = [...wcsWarnings];
  const collisions: WorkholdingCollisionFinding[] = [];
  const setups: WorkholdingSetupPlanEntry[] = [];
  const allBoxes: BoundingBox[] = [];
  let totalKeepOutCount = 0;

  for (const spec of specs) {
    const tf = spec.isFlipOp
      ? computeFlipOpSe3Transform(req.stockBoundsMm, req.flipMode, spec.rotaryADeg, op10Allowance, op20Allowance)
      : makeValidatedSe3([1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0]);
    const rawTf = transformBoundingBox(req.stockBoundsMm, tf);
    const setupStock: BoundingBox =
      spec.isFlipOp && (req.flipMode === 'flip-x-180-g55' || req.flipMode === 'flip-y-180-g55')
        ? { min: [rawTf.min[0], rawTf.min[1], req.stockBoundsMm.min[2]], max: [rawTf.max[0], rawTf.max[1], nz(req.stockBoundsMm.max[2] - op10Allowance)] }
        : rawTf;
    const keepOutBoxes = buildFixtureKeepOutBoxes(req.fixtureKind, setupStock, { jawWidthMm, jawHeightMm, jawStepOrParallelHeightMm });
    const stackup = computeStackup(req.fixtureKind, setupStock, keepOutBoxes, jawHeightMm, jawStepOrParallelHeightMm, clearanceMarginMm, req.minPlannedCutZMm);
    const isVise = req.fixtureKind === 'kurt-d688-vise' || req.fixtureKind === 'soft-jaws';
    const defaultCutZ = isVise
      ? Math.min(setupStock.max[2], Math.max(stackup.jawTopZMm + safetyMarginMm + 0.5, stackup.partSeatZMm + safetyMarginMm + 0.5))
      : Math.max(stackup.partSeatZMm + safetyMarginMm + 0.5, setupStock.max[2] - 5.0);
    const checkCutZ = req.minPlannedCutZMm ?? defaultCutZ;
    const checkClearZ = req.explicitClearanceZMm ?? stackup.recommendedClearanceZMm;
    collisions.push(...checkToolEnvelopeAgainstKeepOuts(setupStock, keepOutBoxes, {
      toolDiameterMm, holderDiameterMm, toolStickoutMm, minPlannedCutZMm: checkCutZ, clearanceZMm: checkClearZ, safetyMarginMm,
    }));
    if (!stackup.hasSufficientGrip) warnings.push(`${spec.setupId}: insufficient grip (${stackup.jawGripDepthMm.toFixed(2)} mm).`);
    if (stackup.hasJawStrikeRisk) warnings.push(`${spec.setupId}: planned cut Z (${String(req.minPlannedCutZMm)} mm) risks jaw/seat strike.`);

    totalKeepOutCount += keepOutBoxes.length;
    allBoxes.push(setupStock, ...keepOutBoxes.map((k) => k.boundsMm));
    const r = tf.rotation3x3;
    setups.push({
      setupId: spec.setupId, label: spec.label, wcsOffset: spec.wcsOffset,
      wcsFrame: { gCodeOffset: spec.wcsOffset, originMm: tf.translationMm, xAxis: [r[0], r[3], r[6]], yAxis: [r[1], r[4], r[7]], zAxis: [r[2], r[5], r[8]] },
      rotaryADeg: spec.rotaryADeg, op10ToSetupTransform: tf, transformedStockBoundsMm: setupStock, keepOutBoxes, stackup,
    });
  }

  const assemblyBoundsMm = unionBoxes(allBoxes);
  const spanX = assemblyBoundsMm.max[0] - assemblyBoundsMm.min[0];
  const spanY = assemblyBoundsMm.max[1] - assemblyBoundsMm.min[1];
  const spanZ = assemblyBoundsMm.max[2] - assemblyBoundsMm.min[2];
  const marginX = nz(machine.xTravelMm - spanX), marginY = nz(machine.yTravelMm - spanY), marginZ = nz(machine.zTravelMm - spanZ);
  const fitsMachineEnvelope = marginX >= -1e-9 && marginY >= -1e-9 && marginZ >= -1e-9;
  if (!fitsMachineEnvelope) {
    warnings.push(`ENVELOPE_EXCEEDED: assembly (${spanX.toFixed(1)}×${spanY.toFixed(1)}×${spanZ.toFixed(1)} mm) exceeds ${machine.label}.`);
  }
  const passed =
    fitsMachineEnvelope && collisions.length === 0 && setups.every((s) => s.stackup.hasSufficientGrip) && !setups.some((s) => s.stackup.hasJawStrikeRisk);

  return {
    schemaVersion: '1.0.0', fixtureKind: req.fixtureKind, machine, flipMode: req.flipMode, setups,
    totalKeepOutCount, assemblyBoundsMm, fitsMachineEnvelope, envelopeMarginMm: [marginX, marginY, marginZ],
    collisions, passed, sourceTag: machine.sourceTag, warnings,
  };
}
