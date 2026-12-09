import type { BoundingBox, PrecisionProfileId, RawFaceDescriptor, Vec2, Vec3 } from '@sjcad/kernel';
import type { DrawingDisplayUnit } from '../2d/technical-drawing-schema.js';
import {
  formatGdtToleranceValue,
  type GdtCharacteristicId,
  type GdtDatumRef,
  type GdtFeatureControlFrameSpec,
  type GdtFeatureOfSizeSpec,
  type GdtMaterialModifier,
} from '../2d/technical-drawing-gdt.js';
import {
  normalizeStepAp242PmiPayload,
  type StepAp242PmiPayload,
  type StepPmiDatumSpec,
  type StepPmiFrameSpec,
} from './step-ap242-pmi.js';

/** Canonical Unicode ISO 1101 / ASME Y14.5 characteristic glyph map (zero font-icon deps). */
export const PMI_3D_CHARACTERISTIC_GLYPHS: Readonly<Record<GdtCharacteristicId, string>> =
  Object.freeze({
    flatness: '⏥',
    perpendicularity: '⊥',
    parallelism: '∥',
    concentricity: '◎',
    position: '⌖',
    'circular-runout': '↗',
    'total-runout': '⌰',
  });

/** Canonical 3D world-space datum flag anchored deterministically to an evaluated B-Rep face. */
export interface Pmi3DDatumAnchor {
  readonly id: string;
  readonly label: string;
  readonly faceIndex: number | null;
  readonly surfaceKind: string;
  /** Exact evaluated B-Rep face centroid in Z-up canonical mm. */
  readonly anchorPointMm: Vec3;
  /** Outward unit normal (`| ||normal|| - 1 | <= 1e-9`). */
  readonly outwardNormal: Vec3;
  /** Leader termination point in Z-up canonical mm (`anchorPointMm + leaderLengthMm * outwardNormal`). */
  readonly leaderEndMm: Vec3;
  readonly leaderLengthMm: number;
}

/** Canonical 3D world-space GD&T Feature Control Frame callout anchored to a B-Rep face. */
export interface Pmi3DCalloutAnchor {
  readonly id: string;
  readonly characteristic: GdtCharacteristicId;
  readonly glyph: string;
  /** Stated geometric tolerance zone width/diameter in canonical mm (> 0). */
  readonly toleranceMm: number;
  readonly diameterZone: boolean;
  readonly modifier: GdtMaterialModifier;
  readonly datums: readonly GdtDatumRef[];
  readonly faceIndex: number | null;
  readonly surfaceKind: string;
  /** Exact evaluated B-Rep face anchor point in Z-up canonical mm. */
  readonly anchorPointMm: Vec3;
  /** Outward unit normal (`| ||normal|| - 1 | <= 1e-9`). */
  readonly outwardNormal: Vec3;
  /** Leader termination point in Z-up canonical mm. */
  readonly leaderEndMm: Vec3;
  readonly leaderLengthMm: number;
  /** Optional feature-of-size envelope carried verbatim into H-04 MMC/LMC bonus math. */
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
}

/** Serializable, K-08 lexicographically sorted 3D PMI annotation scene (`EQ-INT-015`). */
export interface Pmi3DAnnotationScene {
  readonly schemaVersion: '1.0.0';
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly boundingBoxMm: BoundingBox;
  /** Sorted strictly by `label` code-unit order for K-08 determinism. */
  readonly datums: readonly Pmi3DDatumAnchor[];
  /** Sorted strictly by `id` code-unit order for K-08 determinism. */
  readonly callouts: readonly Pmi3DCalloutAnchor[];
  /** Underlying normalized StepAp242PmiPayload for 1:1 X-04 / D-02 single-source parity. */
  readonly stepPmiPayload: StepAp242PmiPayload;
}

/** Pure-TS homogeneous screen-space point projection result. */
export interface Pmi3DPointScreenProjection {
  readonly xPx: number;
  readonly yPx: number;
  readonly ndcZ: number;
  readonly clipW: number;
  readonly inFrustum: boolean;
}

/** Pure-TS screen-space projection result for one 3D PMI anchor + leader pair. */
export interface Pmi3DScreenProjection {
  readonly visible: boolean;
  readonly backFacing: boolean;
  readonly anchorPx: Vec2;
  readonly leaderEndPx: Vec2;
  readonly ndcDepth: number;
}

/** Single-source-of-truth MBD parity report across 3D PMI, D-02 2D GD&T, and X-04 STEP AP242 PMI. */
export interface MbdSingleSourceParityReport {
  readonly passed: boolean;
  readonly maxToleranceDriftMm: number;
  readonly datumCount: number;
  readonly frameCount: number;
  readonly mismatches: readonly string[];
}

const MIN_VEC_LENGTH = 1e-12;
const CLIP_W_EPSILON = 1e-9;
const BACKFACE_DOT_THRESHOLD = -0.15;
const LEADER_DIAG_SCALE = 0.18;
const LEADER_MIN_MM = 0.4;
const LEADER_MAX_MM = 45.0;
const LEADER_TIER_STEP = 0.22;

function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function assertFiniteVec3(vec: Vec3, label: string): void {
  if (!Number.isFinite(vec[0]) || !Number.isFinite(vec[1]) || !Number.isFinite(vec[2])) {
    throw new RangeError(`${label} must contain finite 3D coordinates.`);
  }
}

function assertValidBoundingBox(bbox: BoundingBox): void {
  assertFiniteVec3(bbox.min, 'boundingBox.min');
  assertFiniteVec3(bbox.max, 'boundingBox.max');
  if (bbox.max[0] < bbox.min[0] || bbox.max[1] < bbox.min[1] || bbox.max[2] < bbox.min[2]) {
    throw new RangeError('boundingBox.max must be >= boundingBox.min on all axes.');
  }
}

function resolveCanonicalRootNormal(datumLabel?: string): Vec3 {
  if (datumLabel === 'A') return [0, 0, -1];
  if (datumLabel === 'B') return [0, -1, 0];
  if (datumLabel === 'C') return [-1, 0, 0];
  return [0, 0, 1];
}

function formatModifierGlyph(modifier: GdtMaterialModifier): string {
  if (modifier === 'MMC') return 'Ⓜ';
  if (modifier === 'LMC') return 'Ⓛ';
  return '';
}

function datumRefListsEqual(a: readonly GdtDatumRef[], b: readonly GdtDatumRef[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    const refA = a[i]!;
    const refB = b[i]!;
    if (refA.label !== refB.label || (refA.modifier ?? 'RFS') !== (refB.modifier ?? 'RFS')) {
      return false;
    }
  }
  return true;
}

/**
 * Strictly normalize a 3D vector to unit length (`| ||n|| - 1 | <= 1e-12 <= 1e-9`).
 * Throws `RangeError` on non-finite components or degenerate length (`<= 1e-12`).
 */
export function normalizeUnitVec3Strict(vec: Vec3, label: string): Vec3 {
  assertFiniteVec3(vec, label);
  const len = Math.hypot(vec[0], vec[1], vec[2]);
  if (!Number.isFinite(len) || len <= MIN_VEC_LENGTH) {
    throw new RangeError(`${label} must have non-zero length (> ${String(MIN_VEC_LENGTH)}).`);
  }
  return [vec[0] / len, vec[1] / len, vec[2] / len];
}

/**
 * Compute deterministic 3D leader length in canonical mm (`EQ-INT-015`):
 * `clamp(0.18 * D_bbox, 0.4, 45.0) * (1 + 0.22 * tierIndex)`.
 */
export function computeDeterministicLeaderLengthMm(bbox: BoundingBox, tierIndex: number): number {
  assertValidBoundingBox(bbox);
  if (!Number.isInteger(tierIndex) || tierIndex < 0) {
    throw new RangeError(
      `tierIndex must be a non-negative integer, received ${String(tierIndex)}.`,
    );
  }
  const diagMm = Math.hypot(
    bbox.max[0] - bbox.min[0],
    bbox.max[1] - bbox.min[1],
    bbox.max[2] - bbox.min[2],
  );
  const baseLengthMm = Math.min(LEADER_MAX_MM, Math.max(LEADER_MIN_MM, LEADER_DIAG_SCALE * diagMm));
  return baseLengthMm * (1 + LEADER_TIER_STEP * tierIndex);
}

/**
 * Build a deterministic, `K-08` code-unit-sorted `Pmi3DAnnotationScene` from a semantic
 * `StepAp242PmiPayload` and evaluated B-Rep face descriptors (`EQ-INT-015`).
 */
export function buildPmi3DAnnotationSceneFromFaces(
  payload: StepAp242PmiPayload,
  faces: readonly RawFaceDescriptor[],
  bbox: BoundingBox,
  featureOfSizeByFrameId?: Readonly<Record<string, GdtFeatureOfSizeSpec>>,
): Pmi3DAnnotationScene {
  assertValidBoundingBox(bbox);
  const normalizedBundle = normalizeStepAp242PmiPayload(payload);

  const faceByIndex = new Map<number, RawFaceDescriptor>();
  for (const face of faces) {
    faceByIndex.set(face.faceIndex, face);
  }

  const bboxCentroid: Vec3 = [
    0.5 * (bbox.min[0] + bbox.max[0]),
    0.5 * (bbox.min[1] + bbox.max[1]),
    0.5 * (bbox.min[2] + bbox.max[2]),
  ];

  const sortedDatums: StepPmiDatumSpec[] = [...payload.datums]
    .map((d) => ({ ...d }))
    .sort((a, b) => compareCodeUnits(a.label, b.label));

  const sortedFrames: StepPmiFrameSpec[] = [...payload.frames]
    .map((f) => ({
      ...f,
      id: f.id.trim(),
      ...(f.datums !== undefined ? { datums: f.datums.map((dr) => ({ ...dr })) } : {}),
    }))
    .sort((a, b) => compareCodeUnits(a.id, b.id));

  const tierByFaceKey = new Map<string, number>();
  const nextTier = (faceIndex: number | null): number => {
    const key = faceIndex === null ? 'part-root' : String(faceIndex);
    const tier = tierByFaceKey.get(key) ?? 0;
    tierByFaceKey.set(key, tier + 1);
    return tier;
  };

  const resolveAnchorWithLeader = (
    ownerLabel: string,
    faceIndex: number | undefined,
    fallbackDatumLabel?: string,
  ): {
    readonly faceIndex: number | null;
    readonly surfaceKind: string;
    readonly anchorPointMm: Vec3;
    readonly outwardNormal: Vec3;
    readonly leaderEndMm: Vec3;
    readonly leaderLengthMm: number;
  } => {
    let resolvedFaceIndex: number | null;
    let surfaceKind: string;
    let anchorPointMm: Vec3;
    let outwardNormal: Vec3;
    if (faceIndex === undefined) {
      resolvedFaceIndex = null;
      surfaceKind = 'part-root';
      anchorPointMm = bboxCentroid;
      outwardNormal = resolveCanonicalRootNormal(fallbackDatumLabel);
    } else {
      if (faceIndex >= faces.length) {
        throw new RangeError(
          `${ownerLabel} faceIndex ${String(faceIndex)} is out of range for ${String(faces.length)} faces.`,
        );
      }
      const face = faceByIndex.get(faceIndex) ?? faces[faceIndex]!;
      assertFiniteVec3(face.centroid, `${ownerLabel}.centroid`);
      resolvedFaceIndex = faceIndex;
      surfaceKind = face.surfaceKind;
      anchorPointMm = [face.centroid[0], face.centroid[1], face.centroid[2]];
      outwardNormal = normalizeUnitVec3Strict(face.normal, `${ownerLabel}.normal`);
    }
    const leaderLengthMm = computeDeterministicLeaderLengthMm(bbox, nextTier(resolvedFaceIndex));
    const leaderEndMm: Vec3 = [
      anchorPointMm[0] + leaderLengthMm * outwardNormal[0],
      anchorPointMm[1] + leaderLengthMm * outwardNormal[1],
      anchorPointMm[2] + leaderLengthMm * outwardNormal[2],
    ];
    return {
      faceIndex: resolvedFaceIndex,
      surfaceKind,
      anchorPointMm,
      outwardNormal,
      leaderEndMm,
      leaderLengthMm,
    };
  };

  const datums: Pmi3DDatumAnchor[] = sortedDatums.map((datum) => ({
    id: `datum-${datum.label}`,
    label: datum.label,
    ...resolveAnchorWithLeader(`datum(${datum.label})`, datum.faceIndex, datum.label),
  }));

  const callouts: Pmi3DCalloutAnchor[] = sortedFrames.map((frame) => {
    const geom = resolveAnchorWithLeader(`frame(${frame.id})`, frame.faceIndex);
    const diameterZone = frame.characteristic === 'concentricity' ? true : frame.diameterZone === true;
    const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
    const datumRefs: readonly GdtDatumRef[] = (frame.datums ?? []).map((dr) => ({
      label: dr.label,
      modifier: dr.modifier ?? 'RFS',
    }));
    const fos = featureOfSizeByFrameId?.[frame.id];
    return {
      id: frame.id,
      characteristic: frame.characteristic,
      glyph: PMI_3D_CHARACTERISTIC_GLYPHS[frame.characteristic],
      toleranceMm: frame.toleranceMm,
      diameterZone,
      modifier,
      datums: datumRefs,
      ...geom,
      ...(fos !== undefined ? { featureOfSize: { ...fos } } : {}),
    };
  });

  const stepPmiPayload: StepAp242PmiPayload = {
    partName: normalizedBundle.partName,
    precisionProfile: payload.precisionProfile,
    datums: sortedDatums,
    frames: sortedFrames,
  };

  return {
    schemaVersion: '1.0.0',
    partName: normalizedBundle.partName,
    precisionProfile: payload.precisionProfile,
    boundingBoxMm: {
      min: [bbox.min[0], bbox.min[1], bbox.min[2]],
      max: [bbox.max[0], bbox.max[1], bbox.max[2]],
    },
    datums,
    callouts,
    stepPmiPayload,
  };
}

/**
 * Project a 3D world-space point (mm) through a column-major 4×4 view-projection matrix
 * into viewport pixel coordinates (`EQ-INT-015`, zero DOM / zero Three.js dependency).
 */
export function projectPmi3DPointToScreen(
  pointMm: Vec3,
  viewProjColMajor16: ArrayLike<number>,
  widthPx: number,
  heightPx: number,
): Pmi3DPointScreenProjection {
  assertFiniteVec3(pointMm, 'pointMm');
  if (viewProjColMajor16.length < 16) {
    throw new RangeError('viewProjColMajor16 must contain at least 16 elements.');
  }
  for (let i = 0; i < 16; i += 1) {
    if (!Number.isFinite(viewProjColMajor16[i])) {
      throw new RangeError(`viewProjColMajor16[${String(i)}] must be finite.`);
    }
  }
  if (!Number.isFinite(widthPx) || widthPx <= 0 || !Number.isFinite(heightPx) || heightPx <= 0) {
    throw new RangeError('Viewport widthPx and heightPx must be positive finite numbers.');
  }

  const x = pointMm[0];
  const y = pointMm[1];
  const z = pointMm[2];
  const m = viewProjColMajor16;

  const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  const cz = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
  const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;

  if (cw <= CLIP_W_EPSILON) {
    return {
      xPx: 0,
      yPx: 0,
      ndcZ: 2,
      clipW: cw,
      inFrustum: false,
    };
  }

  const u = cx / cw;
  const v = cy / cw;
  const ndcZ = cz / cw;
  const xPx = 0.5 * (u + 1) * widthPx;
  const yPx = 0.5 * (1 - v) * heightPx;
  const inFrustum = Math.abs(u) <= 1 && Math.abs(v) <= 1 && Math.abs(ndcZ) <= 1;

  return { xPx, yPx, ndcZ, clipW: cw, inFrustum };
}

/**
 * Project a 3D PMI anchor and its leader end point into screen space with frustum visibility
 * (`clipW > 1e-9 && |ndcZ| <= 1`) and backface culling hint (`dot(n, dirToCam) < -0.15`).
 */
export function projectPmi3DCalloutToScreen(
  anchorPointMm: Vec3,
  leaderEndMm: Vec3,
  outwardNormal: Vec3,
  viewProjColMajor16: ArrayLike<number>,
  cameraPosMm: Vec3,
  widthPx: number,
  heightPx: number,
): Pmi3DScreenProjection {
  assertFiniteVec3(cameraPosMm, 'cameraPosMm');
  const unitNormal = normalizeUnitVec3Strict(outwardNormal, 'outwardNormal');
  const anchorProj = projectPmi3DPointToScreen(anchorPointMm, viewProjColMajor16, widthPx, heightPx);
  const leaderProj = projectPmi3DPointToScreen(leaderEndMm, viewProjColMajor16, widthPx, heightPx);

  const toCamX = cameraPosMm[0] - anchorPointMm[0];
  const toCamY = cameraPosMm[1] - anchorPointMm[1];
  const toCamZ = cameraPosMm[2] - anchorPointMm[2];
  const toCamLen = Math.hypot(toCamX, toCamY, toCamZ);

  let backFacing = false;
  if (toCamLen > MIN_VEC_LENGTH) {
    const dot =
      (unitNormal[0] * toCamX + unitNormal[1] * toCamY + unitNormal[2] * toCamZ) / toCamLen;
    backFacing = dot < BACKFACE_DOT_THRESHOLD;
  }

  const visible =
    anchorProj.clipW > CLIP_W_EPSILON &&
    Math.abs(anchorProj.ndcZ) <= 1 &&
    leaderProj.clipW > CLIP_W_EPSILON &&
    Math.abs(leaderProj.ndcZ) <= 1;

  return {
    visible,
    backFacing,
    anchorPx: [anchorProj.xPx, anchorProj.yPx],
    leaderEndPx: [leaderProj.xPx, leaderProj.yPx],
    ndcDepth: anchorProj.ndcZ,
  };
}

/**
 * Format a 3D PMI Feature Control Frame callout label matching `D-02` 2D drawing display
 * precision across `mm` / `µm` / `in` (`0.000 µm` parity via `formatGdtToleranceValue`).
 */
export function formatPmi3DCalloutText(
  callout: Pmi3DCalloutAnchor,
  profile: PrecisionProfileId,
  unit: DrawingDisplayUnit,
): string {
  if (unit !== 'mm' && unit !== 'um' && unit !== 'in') {
    throw new RangeError(`Unsupported display unit "${String(unit)}" (expected mm | um | in).`);
  }
  const tolFormatted = formatGdtToleranceValue(callout.toleranceMm, profile, unit);
  const modGlyph = formatModifierGlyph(callout.modifier);
  const tolParts: string[] = [];
  if (callout.diameterZone) {
    tolParts.push('Ø');
  }
  tolParts.push(tolFormatted);
  if (modGlyph.length > 0) {
    tolParts.push(modGlyph);
  }

  const compartments: string[] = [callout.glyph, tolParts.join(' ')];
  for (const dr of callout.datums) {
    const refModGlyph = formatModifierGlyph(dr.modifier ?? 'RFS');
    compartments.push(refModGlyph.length > 0 ? `${dr.label} ${refModGlyph}` : dr.label);
  }
  return compartments.join(' | ');
}

function compareCalloutAgainstFrame(
  callout: Pmi3DCalloutAnchor,
  frame: {
    readonly characteristic: GdtCharacteristicId;
    readonly toleranceMm: number;
    readonly diameterZone?: boolean | undefined;
    readonly modifier?: GdtMaterialModifier | undefined;
    readonly datums?: readonly GdtDatumRef[] | undefined;
  },
  sourceLabel: 'D-02' | 'STEP',
  maxDriftMm: number,
  mismatches: string[],
): number {
  const frameDiameterZone =
    frame.characteristic === 'concentricity' ? true : frame.diameterZone === true;
  const frameModifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  if (frame.characteristic !== callout.characteristic) {
    mismatches.push(
      `Frame "${callout.id}" ${sourceLabel} characteristic mismatch (${frame.characteristic} vs ${callout.characteristic}).`,
    );
  }
  if (frameDiameterZone !== callout.diameterZone) {
    mismatches.push(`Frame "${callout.id}" ${sourceLabel} diameterZone mismatch.`);
  }
  if (frameModifier !== callout.modifier) {
    mismatches.push(
      `Frame "${callout.id}" ${sourceLabel} modifier mismatch (${frameModifier} vs ${callout.modifier}).`,
    );
  }
  if (!datumRefListsEqual(callout.datums, frame.datums ?? [])) {
    mismatches.push(`Frame "${callout.id}" ${sourceLabel} datum reference sequence mismatch.`);
  }
  const drift = Math.abs(callout.toleranceMm - frame.toleranceMm);
  if (drift > maxDriftMm) {
    mismatches.push(
      `Frame "${callout.id}" ${sourceLabel} tolerance drift ${String(drift)} mm exceeds ${String(maxDriftMm)} mm.`,
    );
  }
  return drift;
}

/**
 * Verify single-source-of-truth MBD parity (`<= maxDriftMm`, default `1e-9 mm`) across:
 * 1. 3D PMI `Pmi3DAnnotationScene`
 * 2. `D-02` 2D Technical Drawing `GdtFeatureControlFrameSpec[]`
 * 3. `X-04` ISO 10303-242 `StepAp242PmiPayload`
 */
export function verifyMbdSingleSourceParity(
  scene: Pmi3DAnnotationScene,
  drawingFrames: readonly GdtFeatureControlFrameSpec[],
  stepPayload: StepAp242PmiPayload,
  maxDriftMm = 1e-9,
): MbdSingleSourceParityReport {
  if (!Number.isFinite(maxDriftMm) || maxDriftMm < 0) {
    throw new RangeError(
      `maxDriftMm must be a non-negative finite number, received ${String(maxDriftMm)}.`,
    );
  }
  normalizeStepAp242PmiPayload(stepPayload);

  const mismatches: string[] = [];
  let maxToleranceDriftMm = 0;

  const sceneDatumSet = new Set(scene.datums.map((d) => d.label));
  const stepDatumSet = new Set(stepPayload.datums.map((d) => d.label));
  for (const label of sceneDatumSet) {
    if (!stepDatumSet.has(label)) {
      mismatches.push(`Datum "${label}" present in 3D PMI scene is missing from STEP AP242 payload.`);
    }
  }
  for (const label of stepDatumSet) {
    if (!sceneDatumSet.has(label)) {
      mismatches.push(`Datum "${label}" present in STEP AP242 payload is missing from 3D PMI scene.`);
    }
  }

  const drawingById = new Map<string, GdtFeatureControlFrameSpec>();
  for (const df of drawingFrames) {
    const id = df.id.trim();
    if (drawingById.has(id)) {
      mismatches.push(`Duplicate D-02 drawing frame id "${id}".`);
    } else {
      drawingById.set(id, df);
    }
  }

  const stepById = new Map<string, StepPmiFrameSpec>();
  for (const sf of stepPayload.frames) {
    stepById.set(sf.id.trim(), sf);
  }

  const sceneById = new Map<string, Pmi3DCalloutAnchor>();
  for (const callout of scene.callouts) {
    sceneById.set(callout.id, callout);
    const df = drawingById.get(callout.id);
    if (df === undefined) {
      mismatches.push(`3D PMI callout "${callout.id}" missing from D-02 drawing frames.`);
    } else {
      const drift = compareCalloutAgainstFrame(callout, df, 'D-02', maxDriftMm, mismatches);
      if (drift > maxToleranceDriftMm) {
        maxToleranceDriftMm = drift;
      }
    }

    const sf = stepById.get(callout.id);
    if (sf === undefined) {
      mismatches.push(`3D PMI callout "${callout.id}" missing from STEP AP242 PMI payload.`);
    } else {
      const drift = compareCalloutAgainstFrame(callout, sf, 'STEP', maxDriftMm, mismatches);
      if (drift > maxToleranceDriftMm) {
        maxToleranceDriftMm = drift;
      }
    }
  }

  for (const id of drawingById.keys()) {
    if (!sceneById.has(id)) {
      mismatches.push(`Extra D-02 drawing frame "${id}" absent from 3D PMI scene.`);
    }
  }
  for (const id of stepById.keys()) {
    if (!sceneById.has(id)) {
      mismatches.push(`Extra STEP AP242 frame "${id}" absent from 3D PMI scene.`);
    }
  }

  return {
    passed: mismatches.length === 0 && maxToleranceDriftMm <= maxDriftMm,
    maxToleranceDriftMm,
    datumCount: scene.datums.length,
    frameCount: scene.callouts.length,
    mismatches,
  };
}
