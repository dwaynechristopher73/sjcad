import {
  validateVec3,
  type AffineMatrix3x4,
  type BRepKernel,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Standard ISO metric coarse thread designation (ISO 261 / ISO 724). */
export type IsoMetricThreadDesignation =
  | 'M1.6'
  | 'M2'
  | 'M2.5'
  | 'M3'
  | 'M4'
  | 'M5'
  | 'M6'
  | 'M8'
  | 'M10'
  | 'M12'
  | 'M14'
  | 'M16'
  | 'M18'
  | 'M20'
  | 'M22'
  | 'M24';

/** Canonical ISO 68-1 / ISO 724 metric thread dimensions in millimeters. */
export interface IsoMetricThreadEntry {
  readonly designation: IsoMetricThreadDesignation;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly pitchDiameterMm: number;
  readonly minorDiameterMm: number;
  readonly tapDrillDiameterMm: number;
}

const SQRT3 = Math.sqrt(3);
const H_OVER_P = SQRT3 / 2;

function makeIsoMetricEntry(
  designation: IsoMetricThreadDesignation,
  majorDiameterMm: number,
  pitchMm: number,
  tapDrillDiameterMm: number,
): IsoMetricThreadEntry {
  const h = H_OVER_P * pitchMm;
  const pitchDiameterMm = Number((majorDiameterMm - 0.75 * h).toFixed(4));
  const minorDiameterMm = Number((majorDiameterMm - 1.25 * h).toFixed(4));
  return {
    designation,
    majorDiameterMm,
    pitchMm,
    pitchDiameterMm,
    minorDiameterMm,
    tapDrillDiameterMm,
  };
}

/** Standard ISO metric coarse thread lookup table (`M1.6`–`M24`). */
export const ISO_METRIC_THREADS: Readonly<
  Record<IsoMetricThreadDesignation, IsoMetricThreadEntry>
> = {
  'M1.6': makeIsoMetricEntry('M1.6', 1.6, 0.35, 1.25),
  M2: makeIsoMetricEntry('M2', 2.0, 0.4, 1.6),
  'M2.5': makeIsoMetricEntry('M2.5', 2.5, 0.45, 2.05),
  M3: makeIsoMetricEntry('M3', 3.0, 0.5, 2.5),
  M4: makeIsoMetricEntry('M4', 4.0, 0.7, 3.3),
  M5: makeIsoMetricEntry('M5', 5.0, 0.8, 4.2),
  M6: makeIsoMetricEntry('M6', 6.0, 1.0, 5.0),
  M8: makeIsoMetricEntry('M8', 8.0, 1.25, 6.8),
  M10: makeIsoMetricEntry('M10', 10.0, 1.5, 8.5),
  M12: makeIsoMetricEntry('M12', 12.0, 1.75, 10.2),
  M14: makeIsoMetricEntry('M14', 14.0, 2.0, 12.0),
  M16: makeIsoMetricEntry('M16', 16.0, 2.0, 14.0),
  M18: makeIsoMetricEntry('M18', 18.0, 2.5, 15.5),
  M20: makeIsoMetricEntry('M20', 20.0, 2.5, 17.5),
  M22: makeIsoMetricEntry('M22', 22.0, 2.5, 19.5),
  M24: makeIsoMetricEntry('M24', 24.0, 3.0, 21.0),
};

/** Thread representation mode: cosmetic metadata + tap-drill bore, or full 3D helical groove geometry. */
export type HoleThreadMode = 'cosmetic' | 'modeled';

/** Optional thread specification attached to a Hole feature. */
export interface HoleThreadSpec {
  readonly mode: HoleThreadMode;
  readonly designation?: IsoMetricThreadDesignation | undefined;
  readonly majorDiameterMm?: number | undefined;
  readonly pitchMm?: number | undefined;
  readonly threadDepthMm?: number | undefined;
  readonly leftHanded?: boolean | undefined;
  readonly calloutOverride?: string | undefined;
}

/** Counterbore pocket geometry at the entry end of a hole. */
export interface CounterboreSpec {
  readonly diameterMm: number;
  readonly depthMm: number;
}

/** Countersink conical seat geometry at the entry end of a hole. */
export interface CountersinkSpec {
  readonly diameterMm: number;
  /** Included cone angle in canonical SJ Cad radians (e.g. `Math.PI / 2` for 90°). */
  readonly angleRad: number;
}

/** Supported Hole feature profiles. */
export type HoleFeatureKind = 'simple' | 'counterbore' | 'countersink';

/** Full specification for a parametric Hole/Thread feature. */
export interface HoleFeatureSpec {
  readonly kind: HoleFeatureKind;
  /** Entry center point on the target face in canonical world mm. */
  readonly origin: Vec3;
  /** Drilling direction pointing INTO the target body. */
  readonly axis: Vec3;
  /** Nominal bore diameter in mm (or tap-drill diameter for tapped holes). */
  readonly diameterMm: number;
  /** Blind hole depth in mm (required when `through !== true`). */
  readonly depthMm?: number | undefined;
  /** When true, cuts completely through the target solid along `axis`. */
  readonly through?: boolean | undefined;
  readonly counterbore?: CounterboreSpec | undefined;
  readonly countersink?: CountersinkSpec | undefined;
  readonly threadSpec?: HoleThreadSpec | undefined;
  readonly xcafFaceName?: string | undefined;
  readonly notes?: string | undefined;
}

/** Resolved thread metadata attached to a built Hole feature. */
export interface ResolvedHoleThreadMetadata {
  readonly mode: HoleThreadMode;
  readonly designation: string;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly pitchDiameterMm: number;
  readonly minorDiameterMm: number;
  readonly tapDrillDiameterMm: number;
  readonly threadDepthMm: number;
  readonly leftHanded: boolean;
}

/**
 * Plain DRO hole metadata structurally aligned with `@sjcad/interchange`'s `DroHoleInput`
 * so `MG-3` manual knee-mill DRO setup sheets (`OR-04`) consume Hole features directly.
 */
export interface HoleDroMetadata {
  readonly holeId: string;
  readonly worldPositionMm: readonly [number, number];
  readonly diameterMm: number;
  readonly depthMm: number;
  readonly through: boolean;
  readonly callout: string;
  readonly xcafFaceName?: string | undefined;
  readonly notes?: string | undefined;
}

/** Output of `buildHoleFeature`. */
export interface HoleFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly effectiveBoreDiameterMm: number;
  readonly effectiveDepthMm: number;
  readonly through: boolean;
  readonly threadMetadata: ResolvedHoleThreadMetadata | null;
}

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number, received ${String(value)}`);
  }
}

function normalizeAxis(label: string, v: Vec3): Vec3 {
  validateVec3(label, v);
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-12) {
    throw new RangeError(`${label} must have non-zero length`);
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

function buildLocalZToAxisMatrix(origin: Vec3, unitAxis: Vec3): AffineMatrix3x4 {
  const ref: Vec3 = Math.abs(unitAxis[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const ux = ref[1] * unitAxis[2] - ref[2] * unitAxis[1];
  const uy = ref[2] * unitAxis[0] - ref[0] * unitAxis[2];
  const uz = ref[0] * unitAxis[1] - ref[1] * unitAxis[0];
  const uLen = Math.hypot(ux, uy, uz);
  const xAxis: Vec3 = [ux / uLen, uy / uLen, uz / uLen];
  const yAxis: Vec3 = [
    unitAxis[1] * xAxis[2] - unitAxis[2] * xAxis[1],
    unitAxis[2] * xAxis[0] - unitAxis[0] * xAxis[2],
    unitAxis[0] * xAxis[1] - unitAxis[1] * xAxis[0],
  ];
  return [
    xAxis[0],
    yAxis[0],
    unitAxis[0],
    origin[0],
    xAxis[1],
    yAxis[1],
    unitAxis[1],
    origin[1],
    xAxis[2],
    yAxis[2],
    unitAxis[2],
    origin[2],
  ];
}

function resolveThreadSpec(
  threadSpec: HoleThreadSpec,
  fallbackDepthMm: number,
): ResolvedHoleThreadMetadata {
  const tableEntry =
    threadSpec.designation !== undefined ? ISO_METRIC_THREADS[threadSpec.designation] : undefined;
  if (threadSpec.designation !== undefined && tableEntry === undefined) {
    throw new RangeError(`Unknown ISO metric thread designation: "${String(threadSpec.designation)}"`);
  }

  const majorDiameterMm = threadSpec.majorDiameterMm ?? tableEntry?.majorDiameterMm;
  const pitchMm = threadSpec.pitchMm ?? tableEntry?.pitchMm;
  if (majorDiameterMm === undefined || pitchMm === undefined) {
    throw new RangeError(
      'Hole threadSpec requires either a standard ISO designation or both majorDiameterMm and pitchMm',
    );
  }
  assertPositiveFinite('threadSpec.majorDiameterMm', majorDiameterMm);
  assertPositiveFinite('threadSpec.pitchMm', pitchMm);

  const h = H_OVER_P * pitchMm;
  const minorDiameterMm =
    tableEntry !== undefined &&
    threadSpec.majorDiameterMm === undefined &&
    threadSpec.pitchMm === undefined
      ? tableEntry.minorDiameterMm
      : majorDiameterMm - 1.25 * h;
  const pitchDiameterMm =
    tableEntry !== undefined &&
    threadSpec.majorDiameterMm === undefined &&
    threadSpec.pitchMm === undefined
      ? tableEntry.pitchDiameterMm
      : majorDiameterMm - 0.75 * h;

  if (minorDiameterMm <= 0 || minorDiameterMm >= majorDiameterMm) {
    throw new RangeError(
      `Thread pitch (${String(pitchMm)} mm) is too large for majorDiameterMm (${String(majorDiameterMm)} mm)`,
    );
  }

  const tapDrillDiameterMm =
    tableEntry !== undefined &&
    threadSpec.majorDiameterMm === undefined &&
    threadSpec.pitchMm === undefined
      ? tableEntry.tapDrillDiameterMm
      : Number((majorDiameterMm - pitchMm).toFixed(3));

  const threadDepthMm = threadSpec.threadDepthMm ?? fallbackDepthMm;
  assertPositiveFinite('threadSpec.threadDepthMm', threadDepthMm);

  const designation =
    threadSpec.designation !== undefined
      ? `${threadSpec.designation}x${String(pitchMm)}`
      : `M${String(majorDiameterMm)}x${String(pitchMm)}`;

  return {
    mode: threadSpec.mode,
    designation,
    majorDiameterMm,
    pitchMm,
    pitchDiameterMm,
    minorDiameterMm,
    tapDrillDiameterMm,
    threadDepthMm,
    leftHanded: threadSpec.leftHanded === true,
  };
}

function fmtDim(v: number): string {
  const rounded = Number(v.toFixed(3));
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}

/**
 * Extract plain Bridgeport Series I DRO hole metadata structurally compatible with
 * `@sjcad/interchange`'s `DroHoleInput` (`OR-04`, zero G-code tokens).
 */
export function extractHoleDroMetadata(
  spec: HoleFeatureSpec,
  holeId: string,
  resolvedDepthMm?: number,
): HoleDroMetadata {
  if (holeId.trim().length === 0) {
    throw new RangeError('extractHoleDroMetadata requires a non-empty holeId');
  }
  validateVec3('hole.origin', spec.origin);
  assertPositiveFinite('hole.diameterMm', spec.diameterMm);

  const through = spec.through === true;
  const depthMm = resolvedDepthMm ?? spec.depthMm;
  if (depthMm === undefined) {
    throw new RangeError(
      'extractHoleDroMetadata requires depthMm on spec or an explicit resolvedDepthMm',
    );
  }
  assertPositiveFinite('hole.depthMm', depthMm);

  const threadMeta =
    spec.threadSpec !== undefined ? resolveThreadSpec(spec.threadSpec, depthMm) : null;
  const effectiveDia = threadMeta !== null ? threadMeta.tapDrillDiameterMm : spec.diameterMm;

  let callout: string;
  if (spec.threadSpec?.calloutOverride !== undefined && spec.threadSpec.calloutOverride.trim().length > 0) {
    callout = spec.threadSpec.calloutOverride.trim();
  } else {
    const parts: string[] = [`Drill Ø${fmtDim(effectiveDia)} mm`];
    if (threadMeta !== null) {
      parts.push(`Tap ${threadMeta.designation}${threadMeta.leftHanded ? ' LH' : ''}`);
    }
    if (spec.kind === 'counterbore' && spec.counterbore !== undefined) {
      parts.push(
        `CBore Ø${fmtDim(spec.counterbore.diameterMm)} mm x ${fmtDim(spec.counterbore.depthMm)} mm`,
      );
    } else if (spec.kind === 'countersink' && spec.countersink !== undefined) {
      const deg = Math.round((spec.countersink.angleRad * 180) / Math.PI);
      parts.push(`CSink Ø${fmtDim(spec.countersink.diameterMm)} mm x ${String(deg)}°`);
    }
    callout = parts.join(' + ');
  }

  return {
    holeId: holeId.trim(),
    worldPositionMm: [spec.origin[0], spec.origin[1]],
    diameterMm: effectiveDia,
    depthMm,
    through,
    callout,
    ...(spec.xcafFaceName !== undefined ? { xcafFaceName: spec.xcafFaceName } : {}),
    ...(spec.notes !== undefined ? { notes: spec.notes } : {}),
  };
}

/**
 * Build a parametric Hole/Thread feature (`simple`, `counterbore`, `countersink`,
 * optional `cosmetic` or `modeled` ISO metric/custom threads) strictly through `BRepKernel`.
 */
export function buildHoleFeature(
  kernel: BRepKernel,
  targetShapeId: ShapeId,
  spec: HoleFeatureSpec,
  profileId: PrecisionProfileId = 'machining',
): HoleFeatureResult {
  const profile = getPrecisionProfile(profileId);
  validateVec3('hole.origin', spec.origin);
  const unitAxis = normalizeAxis('hole.axis', spec.axis);
  assertPositiveFinite('hole.diameterMm', spec.diameterMm);

  const through = spec.through === true;
  if (!through) {
    if (spec.depthMm === undefined) {
      throw new RangeError('Blind hole requires a positive finite depthMm');
    }
    assertPositiveFinite('hole.depthMm', spec.depthMm);
  } else if (spec.depthMm !== undefined) {
    assertPositiveFinite('hole.depthMm', spec.depthMm);
  }

  // Compute target bounding-box span along drilling axis for through-all depth.
  const bbox = kernel.getBoundingBox(targetShapeId);
  let maxAlongAxis = Number.NEGATIVE_INFINITY;
  let minAlongAxis = Number.POSITIVE_INFINITY;
  for (const x of [bbox.min[0], bbox.max[0]]) {
    for (const y of [bbox.min[1], bbox.max[1]]) {
      for (const z of [bbox.min[2], bbox.max[2]]) {
        const proj =
          (x - spec.origin[0]) * unitAxis[0] +
          (y - spec.origin[1]) * unitAxis[1] +
          (z - spec.origin[2]) * unitAxis[2];
        if (proj > maxAlongAxis) maxAlongAxis = proj;
        if (proj < minAlongAxis) minAlongAxis = proj;
      }
    }
  }
  const effectiveDepthMm = through
    ? Math.max(maxAlongAxis, spec.depthMm ?? 0)
    : spec.depthMm!;
  if (!Number.isFinite(effectiveDepthMm) || effectiveDepthMm <= 1e-6) {
    throw new TopologyOperationError(
      'INVALID_SOLID_OPERATION',
      'Hole axis does not enter target solid bounding box',
    );
  }

  const threadMeta =
    spec.threadSpec !== undefined ? resolveThreadSpec(spec.threadSpec, effectiveDepthMm) : null;
  const effectiveBoreDiameterMm =
    threadMeta !== null && spec.threadSpec?.mode === 'modeled'
      ? Math.min(spec.diameterMm, threadMeta.tapDrillDiameterMm)
      : threadMeta !== null
        ? threadMeta.tapDrillDiameterMm
        : spec.diameterMm;

  if (spec.kind === 'counterbore') {
    if (spec.counterbore === undefined) {
      throw new RangeError('Counterbore hole requires counterbore specification');
    }
    assertPositiveFinite('hole.counterbore.diameterMm', spec.counterbore.diameterMm);
    assertPositiveFinite('hole.counterbore.depthMm', spec.counterbore.depthMm);
    if (spec.counterbore.diameterMm <= effectiveBoreDiameterMm) {
      throw new RangeError(
        `Counterbore diameter (${String(spec.counterbore.diameterMm)} mm) must be strictly greater than bore diameter (${String(effectiveBoreDiameterMm)} mm)`,
      );
    }
    if (!through && spec.counterbore.depthMm >= effectiveDepthMm) {
      throw new RangeError(
        `Counterbore depth (${String(spec.counterbore.depthMm)} mm) must be less than hole depth (${String(effectiveDepthMm)} mm)`,
      );
    }
  } else if (spec.kind === 'countersink') {
    if (spec.countersink === undefined) {
      throw new RangeError('Countersink hole requires countersink specification');
    }
    assertPositiveFinite('hole.countersink.diameterMm', spec.countersink.diameterMm);
    if (
      !Number.isFinite(spec.countersink.angleRad) ||
      spec.countersink.angleRad <= 1e-6 ||
      spec.countersink.angleRad >= Math.PI - 1e-6
    ) {
      throw new RangeError(
        `Countersink angleRad must lie strictly in (0, π), received ${String(spec.countersink.angleRad)}`,
      );
    }
    if (spec.countersink.diameterMm <= effectiveBoreDiameterMm) {
      throw new RangeError(
        `Countersink diameter (${String(spec.countersink.diameterMm)} mm) must be strictly greater than bore diameter (${String(effectiveBoreDiameterMm)} mm)`,
      );
    }
  }

  const temps: ShapeId[] = [];
  let resultShapeId: ShapeId | undefined;
  try {
    const leadIn = Math.max(0.25, 4 * profile.brepToleranceMm);
    const leadOut = through ? Math.max(0.5, 4 * profile.brepToleranceMm) : 0;
    const xform = buildLocalZToAxisMatrix(spec.origin, unitAxis);
    const toolIds: ShapeId[] = [];

    // 1. Primary bore cylinder along local +Z from -leadIn to effectiveDepthMm + leadOut.
    const boreRaw = kernel.createCylinder({
      radius: 0.5 * effectiveBoreDiameterMm,
      height: effectiveDepthMm + leadIn + leadOut,
      origin: [0, 0, -leadIn],
    });
    temps.push(boreRaw);
    const borePlaced = kernel.transformShape(boreRaw, xform).shapeId;
    temps.push(borePlaced);
    toolIds.push(borePlaced);

    // 2. Optional counterbore pocket.
    if (spec.kind === 'counterbore' && spec.counterbore !== undefined) {
      const cbRaw = kernel.createCylinder({
        radius: 0.5 * spec.counterbore.diameterMm,
        height: spec.counterbore.depthMm + leadIn,
        origin: [0, 0, -leadIn],
      });
      temps.push(cbRaw);
      const cbPlaced = kernel.transformShape(cbRaw, xform).shapeId;
      temps.push(cbPlaced);
      toolIds.push(cbPlaced);
    }

    // 3. Optional countersink cone + entry clearance cap.
    if (spec.kind === 'countersink' && spec.countersink !== undefined) {
      const halfAngle = 0.5 * spec.countersink.angleRad;
      const csDepth =
        (spec.countersink.diameterMm - effectiveBoreDiameterMm) / (2 * Math.tan(halfAngle));
      const coneRaw = kernel.createCone({
        bottomRadius: 0.5 * spec.countersink.diameterMm,
        topRadius: 0.5 * effectiveBoreDiameterMm,
        height: csDepth,
        origin: [0, 0, 0],
      });
      temps.push(coneRaw);
      const conePlaced = kernel.transformShape(coneRaw, xform).shapeId;
      temps.push(conePlaced);
      toolIds.push(conePlaced);

      const csCapRaw = kernel.createCylinder({
        radius: 0.5 * spec.countersink.diameterMm,
        height: leadIn + 1e-3,
        origin: [0, 0, -leadIn],
      });
      temps.push(csCapRaw);
      const csCapPlaced = kernel.transformShape(csCapRaw, xform).shapeId;
      temps.push(csCapPlaced);
      toolIds.push(csCapPlaced);
    }

    // 4. First subtract bore + head pocket(s) from target solid.
    const boreCut = kernel.booleanOpWithHistory('subtract', targetShapeId, toolIds, {
      fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
      simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
    });
    temps.push(boreCut.shapeId);

    let finalShapeId = boreCut.shapeId;
    let finalEvolution = boreCut.evolution;

    // 5. Optional modeled 3D helical thread groove cut (ISO 68-1 internal thread).
    if (threadMeta !== null && threadMeta.mode === 'modeled') {
      const coverRadiusMm = 0.5 * effectiveBoreDiameterMm;
      const rootRadiusMm = 0.5 * threadMeta.majorDiameterMm;
      if (rootRadiusMm <= coverRadiusMm + 1e-4) {
        throw new RangeError(
          `Modeled thread major diameter (${String(threadMeta.majorDiameterMm)} mm) must exceed bore diameter (${String(effectiveBoreDiameterMm)} mm)`,
        );
      }
      const threadStartOffset =
        spec.kind === 'counterbore' && spec.counterbore !== undefined
          ? spec.counterbore.depthMm
          : 0;
      const maxAvailableDepth = effectiveDepthMm - threadStartOffset;
      const threadLen = Math.min(threadMeta.threadDepthMm, maxAvailableDepth);
      if (threadLen <= 0.25 * threadMeta.pitchMm) {
        throw new RangeError(
          `Modeled thread length (${String(threadLen)} mm) is too short for pitch ${String(threadMeta.pitchMm)} mm`,
        );
      }

      const pitch = threadMeta.pitchMm;
      const radialDepth = rootRadiusMm - coverRadiusMm;
      // 60° flank angle (tan 30° = 1/sqrt(3)); clamp strictly inside (0, pitch/2) with flat crest at root.
      const rootHalfWidthMm = Math.max(0.05 * pitch, Math.min(0.125 * pitch, 0.0625 * pitch));
      const idealCoverHalf = rootHalfWidthMm + radialDepth / SQRT3;
      const coverHalfWidthMm = Math.min(0.45 * pitch, Math.max(rootHalfWidthMm + 0.05 * pitch, idealCoverHalf));

      const grooveOrigin: Vec3 = [
        spec.origin[0] + threadStartOffset * unitAxis[0],
        spec.origin[1] + threadStartOffset * unitAxis[1],
        spec.origin[2] + threadStartOffset * unitAxis[2],
      ];

      const grooveId = kernel.createThreadGrooveShape(grooveOrigin, unitAxis, {
        pitchMm: pitch,
        lengthMm: threadLen,
        coverRadiusMm,
        rootRadiusMm,
        coverHalfWidthMm,
        rootHalfWidthMm,
        leftHanded: threadMeta.leftHanded,
      });
      temps.push(grooveId);

      const threadedCut = kernel.booleanOpWithHistory('subtract', finalShapeId, [grooveId], {
        fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
        simplifyAngularToleranceRad: 0,
      });
      temps.push(threadedCut.shapeId);
      finalShapeId = threadedCut.shapeId;
      finalEvolution = threadedCut.evolution;
    }

    if (!kernel.isValidShape(finalShapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Hole feature boolean cut produced an invalid solid',
      );
    }

    resultShapeId = finalShapeId;
    return {
      shapeId: resultShapeId,
      evolution: finalEvolution,
      effectiveBoreDiameterMm,
      effectiveDepthMm,
      through,
      threadMetadata: threadMeta,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultShapeId) {
        kernel.releaseShape(id);
      }
    }
  }
}
