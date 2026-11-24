import type { BRepKernel, ShapeId, Vec3 } from '../port/brep-kernel.js';
import {
  getPrecisionProfile,
  PRECISION_PROFILES,
  type PrecisionProfileId,
} from '../precision/precision-profile.js';
import type { RawEdgeDescriptor, RawFaceDescriptor } from '../topology/topology-naming.js';

/** VDA 4955 / ISO 10303-59 default PDQ minimum element / gap threshold in canonical mm. */
export const VDA_4955_DEFAULT_THRESHOLD_MM = 0.02;

/** Upper bound for true UV-parameterization pole/apex edge singularities (mm). */
const PARAMETRIC_POLE_EDGE_EPSILON_MM = 1e-12;

/** Minimum acceptable normal vector magnitude before treating a face normal as degenerate. */
const MIN_VALID_FACE_NORMAL_NORM = 1e-6;

/** Structured Product Data Quality (PDQ) defect classification codes (ADR 011 X-13). */
export type PdqViolationCode =
  | 'TINY_EDGE'
  | 'TOLERANCE_VIOLATION'
  | 'SLIVER_FACE'
  | 'INVALID_SHAPE';

/** Topological entity granularity referenced by a PDQ violation. */
export type PdqEntityKind = 'shape' | 'vertex' | 'edge' | 'face';

/** Single deterministic PDQ violation recorded against a B-Rep shape or sub-entity. */
export interface PdqViolation {
  readonly code: PdqViolationCode;
  readonly entityKind: PdqEntityKind;
  /** 0-based TopExp::MapShapes index for edge/face violations, or null for shape-wide checks. */
  readonly entityIndex: number | null;
  /** Measured scalar in canonical mm (or mm² for SLIVER_FACE), or null for boolean checks. */
  readonly measured: number | null;
  /** Active threshold in canonical mm (or mm² for SLIVER_FACE), or null for boolean checks. */
  readonly threshold: number | null;
  readonly message: string;
}

/** Complete VDA 4955 / ISO 10303-59 profile-scaled PDQ report for a single B-Rep shape. */
export interface PdqReport {
  readonly ok: boolean;
  readonly profileId: PrecisionProfileId;
  /** Profile-scaled tiny-edge length threshold in canonical mm. */
  readonly thresholdMm: number;
  /** Profile-scaled maximum allowable B-Rep vertex/edge/face tolerance in canonical mm. */
  readonly toleranceLimitMm: number;
  /** Profile-scaled sliver face area threshold (`thresholdMm * thresholdMm`) in mm². */
  readonly sliverAreaThresholdMm2: number;
  readonly violationCount: number;
  readonly violations: readonly PdqViolation[];
  readonly maxVertexTol: number;
  readonly maxEdgeTol: number;
  readonly maxFaceTol: number;
  readonly inspectedEdgeCount: number;
  readonly inspectedFaceCount: number;
}

/**
 * Resolve the VDA 4955 / ISO 10303-59 profile-scaled minimum feature threshold (mm):
 * - `horology`: `PRECISION_PROFILES.horology.minFeatureSizeMm` (`0.001 mm`)
 * - `machining` / `leather`: `0.020 mm` (VDA 4955 default)
 */
export function getPdqThresholdMm(profileId: PrecisionProfileId): number {
  getPrecisionProfile(profileId);
  return profileId === 'horology'
    ? PRECISION_PROFILES.horology.minFeatureSizeMm
    : VDA_4955_DEFAULT_THRESHOLD_MM;
}

/**
 * Resolve the maximum acceptable B-Rep vertex/edge/face tolerance (mm), enforcing both
 * the active precision profile's `brepToleranceMm` and the VDA 4955 `0.020 mm` gap limit.
 */
export function getPdqToleranceLimitMm(profileId: PrecisionProfileId): number {
  const profile = getPrecisionProfile(profileId);
  return Math.min(profile.brepToleranceMm, VDA_4955_DEFAULT_THRESHOLD_MM);
}

function isFiniteVec3(v: Vec3): boolean {
  return Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2]);
}

function vec3Norm(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

/**
 * Analytical spheres and pointed cones carry zero-length UV-boundary pole/apex edges in B-Rep
 * topology (`BRep_Tool::Degenerated`). These parameterization singularities are expected on
 * valid analytical primitives and are distinct from geometric tiny-edge defects.
 */
function isParametricPoleOrApexEdge(
  edge: RawEdgeDescriptor,
  facesByIndex: ReadonlyMap<number, RawFaceDescriptor>,
): boolean {
  if (
    !Number.isFinite(edge.length) ||
    edge.length < 0 ||
    edge.length > PARAMETRIC_POLE_EDGE_EPSILON_MM
  ) {
    return false;
  }
  if (edge.adjacentFaceIndices.length !== 1) {
    return false;
  }
  const adjFaceIndex = edge.adjacentFaceIndices[0];
  if (adjFaceIndex === undefined) {
    return false;
  }
  const adjFace = facesByIndex.get(adjFaceIndex);
  if (adjFace === undefined) {
    return false;
  }
  return adjFace.surfaceKind === 'sphere' || adjFace.surfaceKind === 'cone';
}

/**
 * Evaluate VDA 4955 / ISO 10303-59 profile-scaled Product Data Quality (PDQ) checks on a B-Rep
 * shape strictly through the read-only `BRepKernel` port (leaks zero JS or WASM shape handles).
 */
export function checkShapePdq(
  kernel: BRepKernel,
  shapeId: ShapeId,
  profileId: PrecisionProfileId,
): PdqReport {
  const thresholdMm = getPdqThresholdMm(profileId);
  const toleranceLimitMm = getPdqToleranceLimitMm(profileId);
  const sliverAreaThresholdMm2 = thresholdMm * thresholdMm;

  const violations: PdqViolation[] = [];

  // 1. Shape validity / self-intersection / closed-topology check
  if (!kernel.isValidShape(shapeId)) {
    violations.push({
      code: 'INVALID_SHAPE',
      entityKind: 'shape',
      entityIndex: null,
      measured: null,
      threshold: null,
      message:
        'B-Rep shape failed kernel validity check (self-intersection, open shell, or invalid topology).',
    });
  }

  // 2. Vertex, edge, and face tolerance gap check against profile brepToleranceMm & VDA 4955 limit
  const tolerances = kernel.getShapeMaxTolerances(shapeId);
  const maxVertexTol = tolerances.maxVertexToleranceMm;
  const maxEdgeTol = tolerances.maxEdgeToleranceMm;
  const maxFaceTol = tolerances.maxFaceToleranceMm;

  const toleranceChecks: readonly (readonly ['vertex' | 'edge' | 'face', number])[] = [
    ['vertex', maxVertexTol],
    ['edge', maxEdgeTol],
    ['face', maxFaceTol],
  ];

  let recordedToleranceViolation = false;
  for (const [entityKind, measured] of toleranceChecks) {
    if (!Number.isFinite(measured) || measured < 0 || measured > toleranceLimitMm) {
      recordedToleranceViolation = true;
      violations.push({
        code: 'TOLERANCE_VIOLATION',
        entityKind,
        entityIndex: null,
        measured,
        threshold: toleranceLimitMm,
        message: `Max ${entityKind} tolerance ${String(measured)} mm exceeds ${profileId} PDQ limit ${String(toleranceLimitMm)} mm.`,
      });
    }
  }

  if (
    !recordedToleranceViolation &&
    (!Number.isFinite(tolerances.maxToleranceMm) ||
      tolerances.maxToleranceMm < 0 ||
      tolerances.maxToleranceMm > toleranceLimitMm)
  ) {
    violations.push({
      code: 'TOLERANCE_VIOLATION',
      entityKind: 'shape',
      entityIndex: null,
      measured: tolerances.maxToleranceMm,
      threshold: toleranceLimitMm,
      message: `Max shape tolerance ${String(tolerances.maxToleranceMm)} mm exceeds ${profileId} PDQ limit ${String(toleranceLimitMm)} mm.`,
    });
  }

  // 3. Sliver / degenerate face check
  const faces = kernel.getFaceDescriptors(shapeId);
  const facesByIndex = new Map<number, RawFaceDescriptor>();
  for (const face of faces) {
    facesByIndex.set(face.faceIndex, face);

    const hasInvalidArea = !Number.isFinite(face.area) || face.area < sliverAreaThresholdMm2;
    const hasInvalidCentroid = !isFiniteVec3(face.centroid);
    const hasInvalidNormal =
      !isFiniteVec3(face.normal) || vec3Norm(face.normal) < MIN_VALID_FACE_NORMAL_NORM;

    if (hasInvalidArea || hasInvalidCentroid || hasInvalidNormal) {
      const reasons: string[] = [];
      if (hasInvalidArea) {
        reasons.push(
          `area ${String(face.area)} mm² < threshold ${String(sliverAreaThresholdMm2)} mm²`,
        );
      }
      if (hasInvalidCentroid) {
        reasons.push('non-finite face centroid');
      }
      if (hasInvalidNormal) {
        reasons.push('degenerate or non-finite face normal');
      }
      violations.push({
        code: 'SLIVER_FACE',
        entityKind: 'face',
        entityIndex: face.faceIndex,
        measured: face.area,
        threshold: sliverAreaThresholdMm2,
        message: `Face #${String(face.faceIndex)} (${face.surfaceKind}) failed ${profileId} PDQ face check: ${reasons.join('; ')}.`,
      });
    }
  }

  // 4. Tiny / degenerate edge check
  const edges = kernel.getEdgeDescriptors(shapeId);
  for (const edge of edges) {
    if (isParametricPoleOrApexEdge(edge, facesByIndex)) {
      continue;
    }
    if (!Number.isFinite(edge.length) || edge.length < thresholdMm) {
      violations.push({
        code: 'TINY_EDGE',
        entityKind: 'edge',
        entityIndex: edge.edgeIndex,
        measured: edge.length,
        threshold: thresholdMm,
        message: `Edge #${String(edge.edgeIndex)} (${edge.curveKind}) length ${String(edge.length)} mm is below ${profileId} PDQ threshold ${String(thresholdMm)} mm.`,
      });
    }
  }

  return {
    ok: violations.length === 0,
    profileId,
    thresholdMm,
    toleranceLimitMm,
    sliverAreaThresholdMm2,
    violationCount: violations.length,
    violations,
    maxVertexTol,
    maxEdgeTol,
    maxFaceTol,
    inspectedEdgeCount: edges.length,
    inspectedFaceCount: faces.length,
  };
}
