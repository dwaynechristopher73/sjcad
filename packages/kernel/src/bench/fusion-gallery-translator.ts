import type { Vec3 } from '../port/brep-kernel.js';
import type {
  BRepProfileSegment,
  SketchProfileLoop,
  SketchProfileRegion,
} from '../sketch/profile-extractor.js';

type FusionLoop = SketchProfileLoop<BRepProfileSegment>;
type FusionRegion = SketchProfileRegion<BRepProfileSegment>;
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';

/**
 * Pure-TypeScript Autodesk Fusion 360 Gallery Reconstruction (`r1.0.1`) JSON translator
 * (R14 §3.4, ADR 021 §4).
 *
 * Strictly zero DOM, Node, or `occt-wasm` imports, and NEVER re-exported from
 * `packages/kernel/src/index.ts` so `packages/app/dist/` incurs strictly `+0 B` runtime cost.
 */

export interface FusionVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface FusionTransform {
  readonly origin?: FusionVec3 | undefined;
  readonly x_axis?: FusionVec3 | undefined;
  readonly y_axis?: FusionVec3 | undefined;
  readonly z_axis?: FusionVec3 | undefined;
}

export interface FusionNumericParam {
  readonly value?: number | undefined;
  readonly type?: string | undefined;
  readonly role?: string | undefined;
}

export interface FusionProfileCurve {
  readonly type: 'Line3D' | 'Arc3D' | 'Circle3D' | 'Ellipse3D' | 'EllipticalArc3D' | 'NurbsCurve3D' | string;
  readonly curve?: string | undefined;
  readonly start_point?: FusionVec3 | undefined;
  readonly end_point?: FusionVec3 | undefined;
  readonly center_point?: FusionVec3 | undefined;
  readonly radius?: number | undefined;
  readonly major_radius?: number | undefined;
  readonly minor_radius?: number | undefined;
  readonly major_axis_radius?: number | undefined;
  readonly minor_axis_radius?: number | undefined;
  readonly major_axis?: FusionVec3 | undefined;
  readonly start_angle?: number | undefined;
  readonly end_angle?: number | undefined;
  readonly reference_vector?: FusionVec3 | undefined;
  readonly normal?: FusionVec3 | undefined;
  readonly degree?: number | undefined;
  readonly control_points?: readonly FusionVec3[] | undefined;
  readonly knots?: readonly number[] | undefined;
  readonly weights?: readonly number[] | undefined;
  readonly rational?: boolean | undefined;
  readonly periodic?: boolean | undefined;
}

export interface FusionProfileLoop {
  readonly is_outer?: boolean | undefined;
  readonly profile_curves?: readonly FusionProfileCurve[] | undefined;
}

export interface FusionProfileProperties {
  readonly area?: number | undefined;
  readonly centroid?: FusionVec3 | undefined;
  readonly perimeter?: number | undefined;
}

export interface FusionSketchProfile {
  readonly loops?: readonly FusionProfileLoop[] | undefined;
  readonly properties?: FusionProfileProperties | undefined;
}

export interface FusionExtentDefinition {
  readonly type?: string | undefined;
  readonly distance?: FusionNumericParam | number | undefined;
  readonly taper_angle?: FusionNumericParam | number | undefined;
  readonly is_whole_length?: boolean | undefined;
  readonly is_full_length?: boolean | undefined;
  readonly measurement?: string | undefined;
}

export interface FusionStartExtentDefinition {
  readonly type?: string | undefined;
  readonly offset?: FusionNumericParam | number | undefined;
}

export interface FusionExtrudeProfileRef {
  readonly sketch: string;
  readonly profile: string;
}

export interface FusionBodyMeta {
  readonly index?: number | undefined;
  readonly name?: string | undefined;
  readonly faces?: readonly string[] | undefined;
}

export interface FusionFaceMeta {
  readonly index?: number | undefined;
  readonly surface_type?: string | undefined;
  readonly point_on_face?: FusionVec3 | undefined;
}

export interface FusionEntity {
  readonly type: string;
  readonly name?: string | undefined;
  readonly transform?: FusionTransform | undefined;
  readonly profiles?: Readonly<Record<string, FusionSketchProfile>> | readonly FusionExtrudeProfileRef[] | undefined;
  readonly operation?: string | undefined;
  readonly extent_type?: string | undefined;
  readonly extent_one?: FusionExtentDefinition | undefined;
  readonly extent_two?: FusionExtentDefinition | undefined;
  readonly start_extent?: FusionStartExtentDefinition | undefined;
  readonly symmetric_measurement?: string | undefined;
  readonly extrude_bodies?: readonly string[] | undefined;
  readonly bodies?: Readonly<Record<string, FusionBodyMeta>> | undefined;
  readonly faces?: Readonly<Record<string, FusionFaceMeta>> | undefined;
}

export interface FusionSequenceItem {
  readonly index?: number | undefined;
  readonly type: string;
  readonly entity: string;
}

export interface FusionGalleryDesignJson {
  readonly entities: Readonly<Record<string, FusionEntity>>;
  readonly sequence: readonly FusionSequenceItem[];
  readonly properties?: {
    readonly bounding_box?: {
      readonly min_point?: FusionVec3 | undefined;
      readonly max_point?: FusionVec3 | undefined;
    } | undefined;
  } | undefined;
}

export type FusionBooleanOperation = 'newBody' | 'join' | 'cut' | 'intersect';
export type FusionExtentType = 'oneSide' | 'twoSides' | 'symmetric';
export type FusionExtentKind = 'distance' | 'throughAll';

export interface TranslatedFusionProfile {
  readonly sketchId: string;
  readonly profileId: string;
  readonly frame: SketchPlaneFrame;
  readonly region: FusionRegion;
}

export interface TranslatedFusionExtrudeOp {
  readonly index: number;
  readonly entityId: string;
  readonly profiles: readonly TranslatedFusionProfile[];
  readonly operation: FusionBooleanOperation;
  readonly extentType: FusionExtentType;
  readonly extentOneKind: FusionExtentKind;
  readonly extentTwoKind: FusionExtentKind;
  readonly distanceOneMm: number;
  readonly distanceTwoMm: number;
  /** True when `extentType === 'symmetric'` and `distanceOneMm` represents full total length rather than half-length. */
  readonly symmetricWholeLength: boolean;
  readonly taperOneRad: number;
  readonly taperTwoRad: number;
  readonly startOffsetMm: number;
  /** Exact Fusion body UUIDs participating in / affected by this ExtrudeFeature (`entity.extrude_bodies`). */
  readonly affectedBodyIds: readonly string[];
  /** Surviving body UUIDs declared on this ExtrudeFeature (`entity.bodies`, sorted by `index`). */
  readonly resultBodyIds: readonly string[];
  /** Optional world-mm reference points on each declared body UUID (from `entity.bodies[*].faces` -> `entity.faces[*].point_on_face`). */
  readonly bodyReferencePoints?: Readonly<Record<string, readonly Vec3[]>> | undefined;
}

export interface FusionTranslationOptions {
  /**
   * Multiplier converting Fusion 360 JSON linear units into canonical SJ Cad millimeters.
   * Defaults to `10` (Fusion 360 API stores sketch & extrude numbers in centimeters).
   */
  readonly unitScaleToMm?: number | undefined;
  /**
   * Maximum chord deviation in mm when discretizing `Ellipse3D` / `NurbsCurve3D` segments.
   * Defaults to `1e-4` mm.
   */
  readonly curveChordTolMm?: number | undefined;
  /**
   * Whether Fusion `Sketch.profiles.*.loops.*.profile_curves` coordinates are interpreted as
   * sketch-local (`z ≈ 0`), world-space, or auto-detected (`'auto'`, default).
   */
  readonly coordinateSpace?: 'auto' | 'local' | 'world' | undefined;
  /**
   * Default interpretation of Fusion `SymmetricFeatureExtentType` distance when the feature does
   * not specify `WholeLength`: `'halfLength'` (Fusion 360 API default: `[-d, +d]`) or `'wholeLength'`.
   */
  readonly symmetricDistanceMode?: 'halfLength' | 'wholeLength' | undefined;
}

export interface FusionTranslationResult {
  readonly ok: boolean;
  readonly ops: readonly TranslatedFusionExtrudeOp[];
  readonly unitScaleToMm: number;
  readonly unsupportedReasons: readonly string[];
}

const TWO_PI = 2 * Math.PI;
const DEFAULT_UNIT_SCALE_TO_MM = 10;
const DEFAULT_CURVE_CHORD_TOL_MM = 5e-4;
const LOOP_CONNECT_TOL_MM = 1e-2;
const EXTENDED_CONNECT_TOL_MM = 5e-2;
const MAX_BRIDGE_PERIMETER_RATIO = 0.005;
const SLIT_BRIDGE_TOL_MM = 1e-4;
const ZERO_LENGTH_TOL_MM = 1e-7;
const MAX_NURBS_SUBDIV_DEPTH = 8;
const MAX_OCCT_BSPLINE_DEGREE = 25;

/** Type guard identifying real Autodesk Fusion 360 Gallery `{ sequence, entities }` JSON. */
export function isFusionGalleryDesignJson(value: unknown): value is FusionGalleryDesignJson {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    Array.isArray(obj['sequence']) &&
    obj['entities'] !== null &&
    typeof obj['entities'] === 'object' &&
    !Array.isArray(obj['entities'])
  );
}

function isFiniteVec3(v: FusionVec3 | undefined): v is FusionVec3 {
  return (
    v !== undefined &&
    typeof v.x === 'number' &&
    typeof v.y === 'number' &&
    typeof v.z === 'number' &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

function toVec3(v: FusionVec3): Vec3 {
  return [v.x, v.y, v.z];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function norm3(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]);
}

function normalize3(v: Vec3): Vec3 | null {
  const n = norm3(v);
  if (!Number.isFinite(n) || n <= 1e-12) {
    return null;
  }
  return [v[0] / n, v[1] / n, v[2] / n];
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function cleanVec2(u: number, v: number): Vec2 {
  return [normalizeZero(u), normalizeZero(v)];
}

function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  if (a >= TWO_PI - 1e-12) a = 0;
  return a;
}

function readNumericParam(param: FusionNumericParam | number | undefined): number | null {
  if (typeof param === 'number') {
    return Number.isFinite(param) ? param : null;
  }
  if (param !== undefined && typeof param === 'object' && typeof param.value === 'number') {
    return Number.isFinite(param.value) ? param.value : null;
  }
  return null;
}

interface ResolvedSketchFrame {
  readonly frame: SketchPlaneFrame;
  /** Raw unscaled origin in Fusion JSON units (for world-space projection). */
  readonly rawOrigin: Vec3;
  /** `+1` if transform is right-handed (`dot(x × y, z) >= 0`), `-1` if left-handed. */
  readonly handednessSign: 1 | -1;
}

function resolveSketchFrame(
  transform: FusionTransform | undefined,
  unitScaleToMm: number,
): ResolvedSketchFrame | null {
  const rawOrigin: Vec3 = isFiniteVec3(transform?.origin) ? toVec3(transform.origin) : [0, 0, 0];
  const rawX: Vec3 = isFiniteVec3(transform?.x_axis) ? toVec3(transform.x_axis) : [1, 0, 0];
  const rawY: Vec3 = isFiniteVec3(transform?.y_axis) ? toVec3(transform.y_axis) : [0, 1, 0];
  const rawZ: Vec3 | null = isFiniteVec3(transform?.z_axis) ? toVec3(transform.z_axis) : null;

  const xAxis = normalize3(rawX);
  if (xAxis === null) {
    return null;
  }
  const yProj = dot3(rawY, xAxis);
  const yOrth: Vec3 = [
    rawY[0] - yProj * xAxis[0],
    rawY[1] - yProj * xAxis[1],
    rawY[2] - yProj * xAxis[2],
  ];
  const yAxis = normalize3(yOrth);
  if (yAxis === null) {
    return null;
  }
  const normal = normalize3(cross3(xAxis, yAxis));
  if (normal === null) {
    return null;
  }

  let handednessSign: 1 | -1 = 1;
  if (rawZ !== null) {
    const zNorm = normalize3(rawZ);
    if (zNorm !== null && dot3(normal, zNorm) < 0) {
      handednessSign = -1;
    }
  }

  return {
    frame: {
      origin: scale3(rawOrigin, unitScaleToMm),
      xAxis,
      yAxis,
      normal,
    },
    rawOrigin,
    handednessSign,
  };
}

function collectSketchSamplePointsAndNormals(
  sketchProfiles: Readonly<Record<string, FusionSketchProfile>> | null,
  fallbackProfile: FusionSketchProfile,
): { readonly pts: readonly Vec3[]; readonly normals: readonly Vec3[] } {
  const pts: Vec3[] = [];
  const normals: Vec3[] = [];
  const profiles: readonly FusionSketchProfile[] =
    sketchProfiles !== null ? Object.values(sketchProfiles) : [fallbackProfile];
  for (const profile of profiles) {
    for (const loop of profile.loops ?? []) {
      for (const curve of loop.profile_curves ?? []) {
        if (isFiniteVec3(curve.start_point)) pts.push(toVec3(curve.start_point));
        if (isFiniteVec3(curve.end_point)) pts.push(toVec3(curve.end_point));
        if (isFiniteVec3(curve.center_point)) pts.push(toVec3(curve.center_point));
        if (isFiniteVec3(curve.normal)) normals.push(toVec3(curve.normal));
        if (Array.isArray(curve.control_points)) {
          for (const cp of curve.control_points) {
            if (isFiniteVec3(cp)) pts.push(toVec3(cp));
          }
        }
      }
    }
  }
  return { pts, normals };
}

function detectCoordinateMode(
  sketchProfiles: Readonly<Record<string, FusionSketchProfile>> | null,
  fallbackProfile: FusionSketchProfile,
  resolved: ResolvedSketchFrame,
  preference: 'auto' | 'local' | 'world',
): {
  readonly mode: 'local' | 'world';
  readonly worldPlaneOffsetRaw: number;
  readonly localPlaneOffsetRaw: number;
  readonly localZSpreadRaw: number;
} {
  if (preference === 'local' || preference === 'world') {
    return { mode: preference, worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw: 0 };
  }
  const { pts, normals } = collectSketchSamplePointsAndNormals(sketchProfiles, fallbackProfile);
  if (pts.length === 0) {
    return { mode: 'local', worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw: 0 };
  }
  let maxAbsZ = 0;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  let maxPlaneDist = 0;
  let minPlaneDot = Number.POSITIVE_INFINITY;
  let maxPlaneDot = Number.NEGATIVE_INFINITY;
  for (const pt of pts) {
    const z = pt[2];
    const az = Math.abs(z);
    if (az > maxAbsZ) maxAbsZ = az;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
    const planeDot = dot3(sub3(pt, resolved.rawOrigin), resolved.frame.normal);
    if (planeDot < minPlaneDot) minPlaneDot = planeDot;
    if (planeDot > maxPlaneDot) maxPlaneDot = planeDot;
    const planeDist = Math.abs(planeDot);
    if (planeDist > maxPlaneDist) maxPlaneDist = planeDist;
  }
  const localZSpreadRaw = maxZ - minZ;
  if (maxAbsZ > 1e-5 && maxPlaneDist <= 1e-4) {
    return { mode: 'world', worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw };
  }
  // World-space sketch whose points lie on a single parallel plane offset along sketch normal
  // (e.g. origin=(0,0,0), normal=(0,1,0), all points at constant y=91.44 -> spread <= 1e-4).
  if (maxAbsZ > 1e-5 && maxPlaneDot - minPlaneDot <= 1e-4) {
    const avgOffset = 0.5 * (minPlaneDot + maxPlaneDot);
    return {
      mode: 'world',
      worldPlaneOffsetRaw: Math.abs(avgOffset) > 1e-4 ? avgOffset : 0,
      localPlaneOffsetRaw: 0,
      localZSpreadRaw,
    };
  }
  if (maxAbsZ <= 1e-5) {
    // Disambiguate sketches whose plane intersects z=0 with non-Z normal using curve normals across the sketch
    if (maxPlaneDist <= 1e-4 && Math.abs(resolved.frame.normal[2]) < 0.99 && normals.length > 0) {
      let localAlign = 0;
      let worldAlign = 0;
      for (const nv of normals) {
        const u = normalize3(nv);
        if (u === null) continue;
        localAlign += Math.abs(u[2]);
        worldAlign += Math.abs(dot3(u, resolved.frame.normal));
      }
      if (worldAlign > localAlign + 0.1 * normals.length) {
        return { mode: 'world', worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw };
      }
    }
    return { mode: 'local', worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw };
  }
  // Sketch-local points lying on a single constant-z parallel plane (e.g. z = -1.9 cm != 0, spread <= 1e-4)
  if (localZSpreadRaw <= 1e-4) {
    const avgZ = 0.5 * (minZ + maxZ);
    return {
      mode: 'local',
      worldPlaneOffsetRaw: 0,
      localPlaneOffsetRaw: Math.abs(avgZ) > 1e-4 ? avgZ : 0,
      localZSpreadRaw,
    };
  }
  return { mode: 'local', worldPlaneOffsetRaw: 0, localPlaneOffsetRaw: 0, localZSpreadRaw };
}

interface FittedCoplanarPlane {
  readonly centroid: Vec3;
  readonly normal: Vec3;
  readonly maxResidualRaw: number;
}

/**
 * Fit an exact 3D plane to a point set using the maximal-area triangle from the farthest vertex pair.
 * Returns `null` when points are collinear/degenerate.
 */
function fitCoplanarPlane3D(pts: readonly Vec3[]): FittedCoplanarPlane | null {
  if (pts.length < 3) {
    return null;
  }
  let cx = 0;
  let cy = 0;
  let cz = 0;
  for (const p of pts) {
    cx += p[0];
    cy += p[1];
    cz += p[2];
  }
  const centroid: Vec3 = [cx / pts.length, cy / pts.length, cz / pts.length];

  const p0 = pts[0]!;
  let p1 = p0;
  let maxDistSq = 0;
  for (const p of pts) {
    const d = sub3(p, p0);
    const dSq = dot3(d, d);
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      p1 = p;
    }
  }
  if (maxDistSq <= 1e-18) {
    return null;
  }
  const v1 = sub3(p1, p0);
  let bestCross: Vec3 | null = null;
  let bestAreaSq = 0;
  for (const p of pts) {
    const cr = cross3(v1, sub3(p, p0));
    const aSq = dot3(cr, cr);
    if (aSq > bestAreaSq) {
      bestAreaSq = aSq;
      bestCross = cr;
    }
  }
  if (bestCross === null || bestAreaSq <= 1e-18) {
    return null;
  }
  const rawN = normalize3(bestCross);
  if (rawN === null) {
    return null;
  }
  // Canonical deterministic sign before optional feature-face orientation refinement
  const flipSign =
    Math.abs(rawN[0]) > 1e-6
      ? rawN[0] < 0
      : Math.abs(rawN[1]) > 1e-6
        ? rawN[1] < 0
        : rawN[2] < 0;
  const normal: Vec3 = flipSign ? [-rawN[0], -rawN[1], -rawN[2]] : rawN;

  let maxResidualRaw = 0;
  for (const p of pts) {
    const res = Math.abs(dot3(sub3(p, centroid), normal));
    if (res > maxResidualRaw) {
      maxResidualRaw = res;
    }
  }
  return { centroid, normal, maxResidualRaw };
}

function buildOrthonormalBasisFromNormal(normal: Vec3): { readonly xAxis: Vec3; readonly yAxis: Vec3 } | null {
  const ref: Vec3 = Math.abs(normal[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const xAxis = normalize3(cross3(ref, normal));
  if (xAxis === null) {
    return null;
  }
  const yAxis = normalize3(cross3(normal, xAxis));
  if (yAxis === null) {
    return null;
  }
  return { xAxis, yAxis };
}

function transformLocalPointToWorld(
  localPt: Vec3,
  resolved: ResolvedSketchFrame,
): Vec3 {
  const { rawOrigin, frame, handednessSign } = resolved;
  const zAxis = scale3(frame.normal, handednessSign);
  return [
    rawOrigin[0] + localPt[0] * frame.xAxis[0] + localPt[1] * frame.yAxis[0] + localPt[2] * zAxis[0],
    rawOrigin[1] + localPt[0] * frame.xAxis[1] + localPt[1] * frame.yAxis[1] + localPt[2] * zAxis[1],
    rawOrigin[2] + localPt[0] * frame.xAxis[2] + localPt[1] * frame.yAxis[2] + localPt[2] * zAxis[2],
  ];
}

function transformLocalVectorToWorld(
  localVec: Vec3,
  resolved: ResolvedSketchFrame,
): Vec3 {
  const { frame, handednessSign } = resolved;
  const zAxis = scale3(frame.normal, handednessSign);
  return [
    localVec[0] * frame.xAxis[0] + localVec[1] * frame.yAxis[0] + localVec[2] * zAxis[0],
    localVec[0] * frame.xAxis[1] + localVec[1] * frame.yAxis[1] + localVec[2] * zAxis[1],
    localVec[0] * frame.xAxis[2] + localVec[1] * frame.yAxis[2] + localVec[2] * zAxis[2],
  ];
}

function projectPointTo2dMm(
  pt: Vec3,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
): Vec2 {
  if (coordMode === 'local') {
    return cleanVec2(pt[0] * unitScaleToMm, pt[1] * unitScaleToMm);
  }
  const rel = sub3(pt, resolved.rawOrigin);
  return cleanVec2(
    dot3(rel, resolved.frame.xAxis) * unitScaleToMm,
    dot3(rel, resolved.frame.yAxis) * unitScaleToMm,
  );
}

function projectVectorTo2d(
  vec: Vec3,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
): Vec2 {
  if (coordMode === 'local') {
    return cleanVec2(vec[0], vec[1]);
  }
  return cleanVec2(dot3(vec, resolved.frame.xAxis), dot3(vec, resolved.frame.yAxis));
}

function getNormalDotZ(
  normal: FusionVec3 | undefined,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
): number {
  if (!isFiniteVec3(normal)) {
    return 1;
  }
  const n = toVec3(normal);
  if (coordMode === 'local') {
    return n[2];
  }
  return dot3(n, resolved.frame.normal);
}

/**
 * Evaluate a 2D (rational or non-rational) B-spline curve at parameter `u` via Cox-de Boor.
 */
function evaluateNurbs2D(
  degree: number,
  controlPoints: readonly Vec2[],
  knots: readonly number[],
  weights: readonly number[] | null,
  u: number,
): Vec2 {
  const n = controlPoints.length - 1;
  const p = degree;
  const uMin = knots[p]!;
  const uMax = knots[n + 1]!;
  const uc = Math.max(uMin, Math.min(uMax, u));

  // Find knot span
  let span = p;
  if (uc >= uMax) {
    span = n;
  } else {
    let low = p;
    let high = n + 1;
    let mid = Math.floor((low + high) / 2);
    while (uc < knots[mid]! || uc >= knots[mid + 1]!) {
      if (uc < knots[mid]!) {
        high = mid;
      } else {
        low = mid;
      }
      mid = Math.floor((low + high) / 2);
      if (high - low <= 1) {
        mid = low;
        break;
      }
    }
    span = mid;
  }

  // Basis functions N_{i,p}(u)
  const basis = new Array<number>(p + 1).fill(0);
  const left = new Array<number>(p + 1).fill(0);
  const right = new Array<number>(p + 1).fill(0);
  basis[0] = 1;
  for (let j = 1; j <= p; j += 1) {
    left[j] = uc - knots[span + 1 - j]!;
    right[j] = knots[span + j]! - uc;
    let saved = 0;
    for (let r = 0; r < j; r += 1) {
      const denom = right[r + 1]! + left[j - r]!;
      const temp = Math.abs(denom) > 1e-15 ? basis[r]! / denom : 0;
      basis[r] = saved + right[r + 1]! * temp;
      saved = left[j - r]! * temp;
    }
    basis[j] = saved;
  }

  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let j = 0; j <= p; j += 1) {
    const idx = span - p + j;
    const pt = controlPoints[idx]!;
    const w = weights !== null ? weights[idx]! : 1;
    const bw = basis[j]! * w;
    sx += bw * pt[0];
    sy += bw * pt[1];
    sw += bw;
  }
  if (Math.abs(sw) <= 1e-15) {
    return controlPoints[Math.min(n, Math.max(0, span))]!;
  }
  return cleanVec2(sx / sw, sy / sw);
}

function pointToSegmentDistance(pt: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-18) {
    return dist2(pt, a);
  }
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

function expandKnotsFromUnique(
  uniqueKnots: readonly number[],
  multiplicities: readonly number[],
): number[] {
  const flat: number[] = [];
  for (let i = 0; i < uniqueKnots.length; i += 1) {
    const k = uniqueKnots[i]!;
    const m = multiplicities[i]!;
    for (let j = 0; j < m; j += 1) {
      flat.push(k);
    }
  }
  return flat;
}

function collapseKnotsToUnique(flatKnots: readonly number[]): {
  readonly uniqueKnots: number[];
  readonly multiplicities: number[];
} {
  const uniqueKnots: number[] = [];
  const multiplicities: number[] = [];
  for (const kv of flatKnots) {
    if (
      uniqueKnots.length === 0 ||
      kv > uniqueKnots[uniqueKnots.length - 1]! + 1e-12
    ) {
      uniqueKnots.push(kv);
      multiplicities.push(1);
    } else {
      multiplicities[multiplicities.length - 1] = multiplicities[multiplicities.length - 1]! + 1;
    }
  }
  return { uniqueKnots, multiplicities };
}

function translateEllipseCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  isOuter: boolean,
  sourceEntityId: string,
): { readonly segments: readonly BRepProfileSegment[]; readonly error?: string } {
  if (!isFiniteVec3(curve.center_point)) {
    return { segments: [], error: `Ellipse3D "${sourceEntityId}" missing center_point` };
  }
  const rawMajorR = curve.major_radius ?? curve.major_axis_radius ?? 0;
  const rawMinorR = curve.minor_radius ?? curve.minor_axis_radius ?? 0;
  let majorR = rawMajorR * unitScaleToMm;
  let minorR = rawMinorR * unitScaleToMm;
  if (
    !Number.isFinite(majorR) ||
    !Number.isFinite(minorR) ||
    majorR <= ZERO_LENGTH_TOL_MM ||
    minorR <= ZERO_LENGTH_TOL_MM
  ) {
    return { segments: [], error: `Ellipse3D "${sourceEntityId}" has non-positive radii` };
  }

  const center = projectPointTo2dMm(toVec3(curve.center_point), resolved, coordMode, unitScaleToMm);
  const majorRaw = isFiniteVec3(curve.major_axis)
    ? projectVectorTo2d(toVec3(curve.major_axis), resolved, coordMode)
    : ([1, 0] as const);
  const majorLen = Math.hypot(majorRaw[0], majorRaw[1]);
  if (majorLen <= 1e-12) {
    return { segments: [], error: `Ellipse3D "${sourceEntityId}" has degenerate major_axis` };
  }
  let ux = majorRaw[0] / majorLen;
  let uy = majorRaw[1] / majorLen;
  const normalSign = getNormalDotZ(curve.normal, resolved, coordMode) >= 0 ? 1 : -1;
  let ccw = normalSign >= 0;

  const makeEval = (
    uDir: Vec2,
    isCcw: boolean,
    a: number,
    b: number,
  ): ((theta: number) => Vec2) => {
    const vx = isCcw ? -uDir[1] : uDir[1];
    const vy = isCcw ? uDir[0] : -uDir[0];
    return (theta: number): Vec2 =>
      cleanVec2(
        center[0] + a * Math.cos(theta) * uDir[0] + b * Math.sin(theta) * vx,
        center[1] + a * Math.cos(theta) * uDir[1] + b * Math.sin(theta) * vy,
      );
  };

  let startAngle = 0;
  let endAngle = TWO_PI;
  let isFull = true;

  if (
    typeof curve.start_angle === 'number' &&
    typeof curve.end_angle === 'number' &&
    Number.isFinite(curve.start_angle) &&
    Number.isFinite(curve.end_angle) &&
    Math.abs(curve.end_angle - curve.start_angle) > 1e-9
  ) {
    startAngle = curve.start_angle;
    endAngle = curve.end_angle;
    isFull = Math.abs(endAngle - startAngle) >= TWO_PI - 1e-6;
  } else if (isFiniteVec3(curve.start_point) && isFiniteVec3(curve.end_point)) {
    const sp = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
    const ep = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
    if (dist2(sp, ep) > ZERO_LENGTH_TOL_MM) {
      const vx = ccw ? -uy : uy;
      const vy = ccw ? ux : -ux;
      const toParam = (p: Vec2): number => {
        const rx = p[0] - center[0];
        const ry = p[1] - center[1];
        return Math.atan2((rx * vx + ry * vy) / minorR, (rx * ux + ry * uy) / majorR);
      };
      startAngle = toParam(sp);
      endAngle = toParam(ep);
      if (endAngle <= startAngle) {
        endAngle += TWO_PI;
      }
      isFull = Math.abs(endAngle - startAngle) >= TWO_PI - 1e-6;
    }
  }

  // Canonicalize sweep to strictly positive (endAngle > startAngle) by flipping ccw if negative
  if (endAngle < startAngle) {
    const absSweep = startAngle - endAngle;
    ccw = !ccw;
    startAngle = mod2Pi(-startAngle);
    endAngle = startAngle + absSweep;
  }

  // Enforce majorR >= minorR in canonical frame (exact 90° axis swap, identical curve)
  if (minorR > majorR) {
    const tmp = majorR;
    majorR = minorR;
    minorR = tmp;
    const prevUx = ux;
    ux = ccw ? -uy : uy;
    uy = ccw ? prevUx : -prevUx;
    startAngle -= 0.5 * Math.PI;
    endAngle -= 0.5 * Math.PI;
  }

  if (isFull) {
    ccw = isOuter;
    startAngle = 0;
    endAngle = TWO_PI;
  } else {
    const sweep = endAngle - startAngle;
    startAngle = mod2Pi(startAngle);
    endAngle = startAngle + sweep;
  }

  const evalEllipse = makeEval([ux, uy], ccw, majorR, minorR);
  let start = evalEllipse(startAngle);
  let end = isFull ? start : evalEllipse(endAngle);

  // If explicit start_point/end_point exist on a partial elliptical arc, verify handedness & orientation
  if (!isFull && isFiniteVec3(curve.start_point) && isFiniteVec3(curve.end_point)) {
    const sp = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
    const ep = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
    const directErr = dist2(start, sp) + dist2(end, ep);
    const revErr = dist2(start, ep) + dist2(end, sp);
    if (revErr + 1e-4 < directErr && revErr <= 2 * EXTENDED_CONNECT_TOL_MM) {
      const sweep = endAngle - startAngle;
      ccw = !ccw;
      startAngle = mod2Pi(-endAngle);
      endAngle = startAngle + sweep;
      const evalRev = makeEval([ux, uy], ccw, majorR, minorR);
      start = evalRev(startAngle);
      end = evalRev(endAngle);
    } else if (directErr > 2 * EXTENDED_CONNECT_TOL_MM && revErr > 2 * EXTENDED_CONNECT_TOL_MM) {
      // Check opposite normal handedness (e.g., flipped/omitted curve.normal vs major_axis/reference_vector)
      const flippedCcw = !ccw;
      const evalFlip = makeEval([ux, uy], flippedCcw, majorR, minorR);
      const fStart = evalFlip(startAngle);
      const fEnd = evalFlip(endAngle);
      const fDirectErr = dist2(fStart, sp) + dist2(fEnd, ep);
      const fRevErr = dist2(fStart, ep) + dist2(fEnd, sp);
      if (fDirectErr <= 2 * EXTENDED_CONNECT_TOL_MM && fDirectErr <= fRevErr) {
        ccw = flippedCcw;
        start = fStart;
        end = fEnd;
      } else if (fRevErr <= 2 * EXTENDED_CONNECT_TOL_MM) {
        const sweep = endAngle - startAngle;
        ccw = !flippedCcw;
        startAngle = mod2Pi(-endAngle);
        endAngle = startAngle + sweep;
        const evalFlipRev = makeEval([ux, uy], ccw, majorR, minorR);
        start = evalFlipRev(startAngle);
        end = evalFlipRev(endAngle);
      }
    }
  }

  return {
    segments: [
      {
        kind: 'ellipse',
        sourceEntityId,
        center,
        majorAxisDir: cleanVec2(ux, uy),
        majorRadius: majorR,
        minorRadius: minorR,
        startAngle,
        endAngle,
        ccw,
        start,
        end,
      },
    ],
  };
}

function isUntrimmedEllipticalArcCurve(curve: FusionProfileCurve): boolean {
  if (curve.type !== 'EllipticalArc3D') {
    return false;
  }
  const hasAngles =
    typeof curve.start_angle === 'number' &&
    typeof curve.end_angle === 'number' &&
    Number.isFinite(curve.start_angle) &&
    Number.isFinite(curve.end_angle) &&
    Math.abs(curve.end_angle - curve.start_angle) > 1e-9;
  const hasEndpoints = isFiniteVec3(curve.start_point) && isFiniteVec3(curve.end_point);
  return !hasAngles && !hasEndpoints;
}

interface CanonicalEllipse2D {
  readonly center: Vec2;
  readonly ux: number;
  readonly uy: number;
  readonly vx: number;
  readonly vy: number;
  readonly majorR: number;
  readonly minorR: number;
}

function resolveCanonicalEllipse2D(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
): CanonicalEllipse2D | null {
  if (!isFiniteVec3(curve.center_point)) {
    return null;
  }
  const rawMajorR = curve.major_radius ?? curve.major_axis_radius ?? 0;
  const rawMinorR = curve.minor_radius ?? curve.minor_axis_radius ?? 0;
  let majorR = rawMajorR * unitScaleToMm;
  let minorR = rawMinorR * unitScaleToMm;
  if (
    !Number.isFinite(majorR) ||
    !Number.isFinite(minorR) ||
    majorR <= ZERO_LENGTH_TOL_MM ||
    minorR <= ZERO_LENGTH_TOL_MM
  ) {
    return null;
  }
  const center = projectPointTo2dMm(toVec3(curve.center_point), resolved, coordMode, unitScaleToMm);
  const majorRaw = isFiniteVec3(curve.major_axis)
    ? projectVectorTo2d(toVec3(curve.major_axis), resolved, coordMode)
    : ([1, 0] as const);
  const majorLen = Math.hypot(majorRaw[0], majorRaw[1]);
  if (majorLen <= 1e-12) {
    return null;
  }
  let ux = majorRaw[0] / majorLen;
  let uy = majorRaw[1] / majorLen;
  if (minorR > majorR) {
    const tmp = majorR;
    majorR = minorR;
    minorR = tmp;
    const prevUx = ux;
    ux = -uy;
    uy = prevUx;
  }
  return { center, ux, uy, vx: -uy, vy: ux, majorR, minorR };
}

function areIdenticalCanonicalEllipses2D(a: CanonicalEllipse2D, b: CanonicalEllipse2D): boolean {
  if (dist2(a.center, b.center) > 1e-4) return false;
  if (Math.abs(a.majorR - b.majorR) > 1e-4 || Math.abs(a.minorR - b.minorR) > 1e-4) return false;
  if (Math.abs(a.majorR - a.minorR) <= 1e-4) return true;
  const axisDot = Math.abs(a.ux * b.ux + a.uy * b.uy);
  return axisDot >= 1 - 1e-5;
}

function intersectCanonicalEllipses2D(a: CanonicalEllipse2D, b: CanonicalEllipse2D): Vec2[] {
  const evalA = (theta: number): Vec2 =>
    cleanVec2(
      a.center[0] + a.majorR * Math.cos(theta) * a.ux + a.minorR * Math.sin(theta) * a.vx,
      a.center[1] + a.majorR * Math.cos(theta) * a.uy + a.minorR * Math.sin(theta) * a.vy,
    );
  const implicitB = (pt: Vec2): number => {
    const rx = pt[0] - b.center[0];
    const ry = pt[1] - b.center[1];
    const u = (rx * b.ux + ry * b.uy) / b.majorR;
    const v = (rx * b.vx + ry * b.vy) / b.minorR;
    return u * u + v * v - 1;
  };

  const samples = 360;
  const step = TWO_PI / samples;
  const vals = new Array<number>(samples + 1);
  for (let i = 0; i <= samples; i += 1) {
    vals[i] = implicitB(evalA(i * step));
  }

  const hits: Vec2[] = [];
  const pushUnique = (pt: Vec2): void => {
    if (!hits.some((h) => dist2(h, pt) <= 1e-3)) {
      hits.push(pt);
    }
  };

  for (let i = 0; i < samples; i += 1) {
    const f0 = vals[i]!;
    const f1 = vals[i + 1]!;
    let t0 = i * step;
    let t1 = (i + 1) * step;
    if (Math.abs(f0) <= 1e-9) {
      pushUnique(evalA(t0));
      continue;
    }
    if ((f0 < 0 && f1 > 0) || (f0 > 0 && f1 < 0)) {
      let aVal = f0;
      for (let it = 0; it < 40; it += 1) {
        const tm = 0.5 * (t0 + t1);
        const fm = implicitB(evalA(tm));
        if (Math.abs(fm) <= 1e-12) {
          t0 = tm;
          t1 = tm;
          break;
        }
        if ((aVal < 0 && fm < 0) || (aVal > 0 && fm > 0)) {
          t0 = tm;
          aVal = fm;
        } else {
          t1 = tm;
        }
      }
      const pt = evalA(0.5 * (t0 + t1));
      if (Math.abs(implicitB(pt)) <= 1e-4) {
        pushUnique(pt);
      }
    } else if (i > 0) {
      // Near-tangency local extremum check
      const fPrev = vals[i - 1]!;
      if (Math.abs(f0) < 5e-3 && Math.abs(f0) <= Math.abs(fPrev) && Math.abs(f0) <= Math.abs(f1)) {
        let lo = (i - 1) * step;
        let hi = (i + 1) * step;
        for (let it = 0; it < 30; it += 1) {
          const m1 = lo + (hi - lo) / 3;
          const m2 = hi - (hi - lo) / 3;
          if (Math.abs(implicitB(evalA(m1))) < Math.abs(implicitB(evalA(m2)))) {
            hi = m2;
          } else {
            lo = m1;
          }
        }
        const pt = evalA(0.5 * (lo + hi));
        if (Math.abs(implicitB(pt)) <= 5e-4) {
          pushUnique(pt);
        }
      }
    }
  }
  return hits;
}

function buildUntrimmedEllipticalArcCandidates(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  candidatePoints2D: readonly Vec2[],
  sourceEntityId: string,
): readonly Extract<BRepProfileSegment, { readonly kind: 'ellipse' }>[] | null {
  const ell = resolveCanonicalEllipse2D(curve, resolved, coordMode, unitScaleToMm);
  if (ell === null) {
    return null;
  }
  const { center, ux, uy, vx, vy, majorR, minorR } = ell;

  // Find distinct candidate points lying on this ellipse
  const onEllipse: Vec2[] = [];
  for (const pt of candidatePoints2D) {
    const rx = pt[0] - center[0];
    const ry = pt[1] - center[1];
    const u = rx * ux + ry * uy;
    const v = rx * vx + ry * vy;
    const implicit = (u / majorR) * (u / majorR) + (v / minorR) * (v / minorR);
    if (Math.abs(implicit - 1) <= 5e-3) {
      if (!onEllipse.some((existing) => dist2(existing, pt) <= 1e-3)) {
        onEllipse.push(pt);
      }
    }
  }
  if (onEllipse.length < 2 || onEllipse.length > 6) {
    return null;
  }

  const toTheta = (p: Vec2): number => {
    const rx = p[0] - center[0];
    const ry = p[1] - center[1];
    return mod2Pi(Math.atan2((rx * vx + ry * vy) / minorR, (rx * ux + ry * uy) / majorR));
  };
  const evalCcw = (theta: number): Vec2 =>
    cleanVec2(
      center[0] + majorR * Math.cos(theta) * ux + minorR * Math.sin(theta) * vx,
      center[1] + majorR * Math.cos(theta) * uy + minorR * Math.sin(theta) * vy,
    );
  const majorAxisDir = cleanVec2(ux, uy);

  const candidates: Extract<BRepProfileSegment, { readonly kind: 'ellipse' }>[] = [];
  for (let i = 0; i < onEllipse.length; i += 1) {
    const thetaA = toTheta(onEllipse[i]!);
    for (let j = i + 1; j < onEllipse.length; j += 1) {
      const thetaB = toTheta(onEllipse[j]!);
      const sweepAB = mod2Pi(thetaB - thetaA);
      const sweepBA = TWO_PI - sweepAB;
      if (sweepAB <= 1e-6 || sweepBA <= 1e-6) {
        continue;
      }
      candidates.push(
        {
          kind: 'ellipse',
          sourceEntityId,
          center,
          majorAxisDir,
          majorRadius: majorR,
          minorRadius: minorR,
          startAngle: thetaA,
          endAngle: thetaA + sweepAB,
          ccw: true,
          start: evalCcw(thetaA),
          end: evalCcw(thetaA + sweepAB),
        },
        {
          kind: 'ellipse',
          sourceEntityId,
          center,
          majorAxisDir,
          majorRadius: majorR,
          minorRadius: minorR,
          startAngle: thetaB,
          endAngle: thetaB + sweepBA,
          ccw: true,
          start: evalCcw(thetaB),
          end: evalCcw(thetaB + sweepBA),
        },
      );
    }
  }

  return candidates.length >= 2 ? candidates : null;
}

function discretizeNurbsPointsToLines(
  degree: number,
  controlPoints: readonly Vec2[],
  flatKnots: readonly number[],
  weights: readonly number[] | null,
  chordTolMm: number,
  sourceEntityId: string,
  snapStart?: Vec2,
  snapEnd?: Vec2,
): readonly BRepProfileSegment[] {
  const n = controlPoints.length;
  const uMin = flatKnots[degree]!;
  const uMax = flatKnots[n]!;
  if (!(uMax > uMin)) {
    return [];
  }

  const uniqueKnots: number[] = [uMin];
  for (let i = degree + 1; i <= n; i += 1) {
    const kv = flatKnots[i]!;
    if (kv > uniqueKnots[uniqueKnots.length - 1]! + 1e-12 && kv <= uMax + 1e-12) {
      uniqueKnots.push(Math.min(kv, uMax));
    }
  }
  if (uniqueKnots[uniqueKnots.length - 1]! < uMax - 1e-12) {
    uniqueKnots.push(uMax);
  }

  const sampledPoints: Vec2[] = [evaluateNurbs2D(degree, controlPoints, flatKnots, weights, uMin)];

  const subdivide = (u0: number, p0: Vec2, u1: number, p1: Vec2, depth: number): void => {
    const um = 0.5 * (u0 + u1);
    const pm = evaluateNurbs2D(degree, controlPoints, flatKnots, weights, um);
    const q1 = evaluateNurbs2D(degree, controlPoints, flatKnots, weights, 0.25 * u0 + 0.75 * u1);
    const q3 = evaluateNurbs2D(degree, controlPoints, flatKnots, weights, 0.75 * u0 + 0.25 * u1);
    const maxDev = Math.max(
      pointToSegmentDistance(pm, p0, p1),
      pointToSegmentDistance(q1, p0, p1),
      pointToSegmentDistance(q3, p0, p1),
    );
    if (depth < MAX_NURBS_SUBDIV_DEPTH && (maxDev > chordTolMm || depth === 0)) {
      subdivide(u0, p0, um, pm, depth + 1);
      subdivide(um, pm, u1, p1, depth + 1);
    } else {
      sampledPoints.push(p1);
    }
  };

  for (let i = 0; i < uniqueKnots.length - 1; i += 1) {
    const ua = uniqueKnots[i]!;
    const ub = uniqueKnots[i + 1]!;
    const pa = sampledPoints[sampledPoints.length - 1]!;
    const pb = evaluateNurbs2D(degree, controlPoints, flatKnots, weights, ub);
    subdivide(ua, pa, ub, pb, 0);
  }

  if (snapStart !== undefined && dist2(sampledPoints[0]!, snapStart) <= EXTENDED_CONNECT_TOL_MM) {
    sampledPoints[0] = snapStart;
  }
  if (
    snapEnd !== undefined &&
    dist2(sampledPoints[sampledPoints.length - 1]!, snapEnd) <= EXTENDED_CONNECT_TOL_MM
  ) {
    sampledPoints[sampledPoints.length - 1] = snapEnd;
  }

  const segments: BRepProfileSegment[] = [];
  for (let i = 0; i < sampledPoints.length - 1; i += 1) {
    const a = sampledPoints[i]!;
    const b = sampledPoints[i + 1]!;
    if (dist2(a, b) > ZERO_LENGTH_TOL_MM) {
      segments.push({
        kind: 'line',
        sourceEntityId: `${sourceEntityId}_n${i}`,
        start: a,
        end: b,
      });
    }
  }
  return segments;
}

/**
 * Fallback helper converting a `'bspline'` segment to an adaptive Cox-de Boor polyline
 * if OCCT rejects an upstream malformed/cusped spline during wire/face construction.
 */
export function discretizeBSplineSegmentToLines(
  seg: Extract<BRepProfileSegment, { readonly kind: 'bspline' }>,
  chordTolMm = DEFAULT_CURVE_CHORD_TOL_MM,
): readonly BRepProfileSegment[] {
  const flatKnots = expandKnotsFromUnique(seg.knots, seg.multiplicities);
  if (flatKnots.length !== seg.controlPoints.length + seg.degree + 1) {
    // Periodic or non-standard knot layout: sample control polygon fallback cleanly
    const lines: BRepProfileSegment[] = [];
    for (let i = 0; i < seg.controlPoints.length - 1; i += 1) {
      const a = seg.controlPoints[i]!;
      const b = seg.controlPoints[i + 1]!;
      if (dist2(a, b) > ZERO_LENGTH_TOL_MM) {
        lines.push({ kind: 'line', sourceEntityId: `${seg.sourceEntityId}_cp${i}`, start: a, end: b });
      }
    }
    return lines;
  }
  return discretizeNurbsPointsToLines(
    seg.degree,
    seg.controlPoints,
    flatKnots,
    seg.weights,
    chordTolMm,
    seg.sourceEntityId,
    seg.start,
    seg.end,
  );
}

/** Replace any `'bspline'` segments in a `SketchProfileRegion` with adaptive polylines (fallback only). */
export function discretizeRegionBSplinesFallback(
  region: FusionRegion,
  chordTolMm = DEFAULT_CURVE_CHORD_TOL_MM,
): FusionRegion {
  const convertLoop = (loop: FusionLoop): FusionLoop => {
    const segs: BRepProfileSegment[] = [];
    for (const seg of loop.segments) {
      if (seg.kind === 'bspline') {
        segs.push(...discretizeBSplineSegmentToLines(seg, chordTolMm));
      } else {
        segs.push(seg);
      }
    }
    return {
      ...loop,
      segments: segs,
    };
  };
  return {
    ...region,
    outerLoop: convertLoop(region.outerLoop),
    holeLoops: region.holeLoops.map(convertLoop),
  };
}

/**
 * Convert an analytical `'ellipse'` segment into exact rational quadratic Bézier (`degree = 2`)
 * `'bspline'` arcs (`weights = [1, cos(Δθ/2), 1]`, splitting sweeps `> π/2` into `<= 4` exact arcs).
 * Geometrically identical to the exact ellipse to IEEE-754 machine precision while preserving exact
 * shared endpoints between consecutive elliptical/BSpline segments when OCCT `makeEllipseArc` wire
 * assembly produces an invalid face.
 */
export function convertRegionEllipsesToRationalBSplines(region: FusionRegion): FusionRegion {
  const convertEllipse = (
    seg: Extract<BRepProfileSegment, { readonly kind: 'ellipse' }>,
  ): readonly BRepProfileSegment[] => {
    const sweep = seg.endAngle - seg.startAngle;
    const isFull = Math.abs(sweep) >= TWO_PI - 1e-6;
    const nSub = Math.max(isFull ? 4 : 1, Math.ceil(Math.abs(sweep) / (0.5 * Math.PI)));
    const [ux, uy] = seg.majorAxisDir;
    const vx = seg.ccw ? -uy : uy;
    const vy = seg.ccw ? ux : -ux;
    const evalPt = (theta: number): Vec2 =>
      cleanVec2(
        seg.center[0] + seg.majorRadius * Math.cos(theta) * ux + seg.minorRadius * Math.sin(theta) * vx,
        seg.center[1] + seg.majorRadius * Math.cos(theta) * uy + seg.minorRadius * Math.sin(theta) * vy,
      );
    const out: BRepProfileSegment[] = [];
    for (let k = 0; k < nSub; k += 1) {
      const t0 = seg.startAngle + (sweep * k) / nSub;
      const t1 = seg.startAngle + (sweep * (k + 1)) / nSub;
      const tm = 0.5 * (t0 + t1);
      const w1 = Math.cos(0.5 * (t1 - t0));
      const p0 = !isFull && k === 0 ? seg.start : evalPt(t0);
      const p2 = !isFull && k === nSub - 1 ? seg.end : evalPt(t1);
      const p1 = cleanVec2(
        seg.center[0] +
          (seg.majorRadius * Math.cos(tm) * ux + seg.minorRadius * Math.sin(tm) * vx) / w1,
        seg.center[1] +
          (seg.majorRadius * Math.cos(tm) * uy + seg.minorRadius * Math.sin(tm) * vy) / w1,
      );
      out.push({
        kind: 'bspline',
        sourceEntityId: `${seg.sourceEntityId}_rb${k}`,
        degree: 2,
        controlPoints: [p0, p1, p2],
        weights: [1, w1, 1],
        knots: [0, 1],
        multiplicities: [3, 3],
        periodic: false,
        start: p0,
        end: p2,
      });
    }
    return out;
  };
  const convertLoop = (loop: FusionLoop): FusionLoop => {
    const segs: BRepProfileSegment[] = [];
    for (const seg of loop.segments) {
      if (seg.kind === 'ellipse') {
        segs.push(...convertEllipse(seg));
      } else {
        segs.push(seg);
      }
    }
    return { ...loop, segments: segs };
  };
  return {
    ...region,
    outerLoop: convertLoop(region.outerLoop),
    holeLoops: region.holeLoops.map(convertLoop),
  };
}

function isValidOcctBSpline(
  n: number,
  degree: number,
  uniqueKnots: readonly number[],
  multiplicities: readonly number[],
  periodic: boolean,
): boolean {
  if (degree < 1 || degree > MAX_OCCT_BSPLINE_DEGREE || n < degree + 1 || uniqueKnots.length < 2) {
    return false;
  }
  for (let i = 1; i < uniqueKnots.length; i += 1) {
    if (!(uniqueKnots[i]! > uniqueKnots[i - 1]! + 1e-12)) {
      return false;
    }
  }
  let multSum = 0;
  for (let i = 0; i < multiplicities.length; i += 1) {
    const m = multiplicities[i]!;
    if (!Number.isInteger(m) || m < 1) return false;
    const isEnd = i === 0 || i === multiplicities.length - 1;
    if (periodic) {
      if (m > degree) return false;
    } else if (isEnd ? m > degree + 1 : m > degree) {
      return false;
    }
    multSum += m;
  }
  if (periodic) {
    return (
      multiplicities[0] === multiplicities[multiplicities.length - 1] &&
      multSum - multiplicities[0]! === n
    );
  }
  return multSum === n + degree + 1;
}

function translateNurbsCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  chordTolMm: number,
  sourceEntityId: string,
): { readonly segments: readonly BRepProfileSegment[]; readonly error?: string } {
  if (!Array.isArray(curve.control_points) || curve.control_points.length < 2) {
    return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" missing control_points` };
  }
  const controlPoints: Vec2[] = [];
  for (const cp of curve.control_points) {
    if (!isFiniteVec3(cp)) {
      return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has non-finite control point` };
    }
    controlPoints.push(projectPointTo2dMm(toVec3(cp), resolved, coordMode, unitScaleToMm));
  }

  const n = controlPoints.length;
  const degree =
    typeof curve.degree === 'number' && Number.isInteger(curve.degree) && curve.degree >= 1
      ? Math.min(curve.degree, n - 1)
      : Math.min(3, n - 1);

  let knots: number[];
  if (Array.isArray(curve.knots) && curve.knots.length === n + degree + 1) {
    if (!curve.knots.every((k) => typeof k === 'number' && Number.isFinite(k))) {
      return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has non-finite knots` };
    }
    knots = [...curve.knots];
  } else if (Array.isArray(curve.knots) && curve.knots.length === n + degree - 1) {
    // Some CAD exporters omit the redundant first/last clamped knot values (IGES/Fusion variant)
    if (!curve.knots.every((k) => typeof k === 'number' && Number.isFinite(k))) {
      return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has non-finite knots` };
    }
    knots = [curve.knots[0]!, ...curve.knots, curve.knots[curve.knots.length - 1]!];
  } else if (curve.knots === undefined || curve.knots.length === 0) {
    // Build clamped uniform knot vector
    knots = [];
    const interiorCount = n - degree - 1;
    for (let i = 0; i <= degree; i += 1) knots.push(0);
    for (let i = 1; i <= interiorCount; i += 1) knots.push(i / (interiorCount + 1));
    for (let i = 0; i <= degree; i += 1) knots.push(1);
  } else {
    return {
      segments: [],
      error: `NurbsCurve3D "${sourceEntityId}" has incompatible knot count (${curve.knots.length} for n=${n}, p=${degree})`,
    };
  }

  let weights: readonly number[] | null = null;
  if (Array.isArray(curve.weights) && curve.weights.length === n) {
    if (!curve.weights.every((w) => typeof w === 'number' && Number.isFinite(w) && w > 0)) {
      return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has invalid weights` };
    }
    // Keep null when all weights are uniform (non-rational)
    const w0 = curve.weights[0]!;
    if (curve.weights.some((w) => Math.abs(w - w0) > 1e-12)) {
      weights = [...curve.weights];
    }
  }

  const uMin = knots[degree]!;
  const uMax = knots[n]!;
  if (!(uMax > uMin)) {
    return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has degenerate parameter domain` };
  }

  const startEval = evaluateNurbs2D(degree, controlPoints, knots, weights, uMin);
  const endEval = evaluateNurbs2D(degree, controlPoints, knots, weights, uMax);

  // Check curve has non-zero extent (avoid zero-length degenerate splines)
  let maxSpread = dist2(startEval, endEval);
  for (const cp of controlPoints) {
    const d = dist2(startEval, cp);
    if (d > maxSpread) maxSpread = d;
  }
  if (maxSpread <= ZERO_LENGTH_TOL_MM) {
    return { segments: [] };
  }

  const { uniqueKnots, multiplicities } = collapseKnotsToUnique(knots);
  // Fusion exports clamped knots of length n+p+1 even on closed/periodic splines;
  // pass periodic=true ONLY when knots strictly follow OCCT periodic multiplicity convention.
  const isOcctPeriodic =
    curve.periodic === true &&
    isValidOcctBSpline(n, degree, uniqueKnots, multiplicities, true);
  const isOcctNonPeriodic =
    !isOcctPeriodic &&
    isValidOcctBSpline(n, degree, uniqueKnots, multiplicities, false);

  if (isOcctPeriodic || isOcctNonPeriodic) {
    const sp = isFiniteVec3(curve.start_point)
      ? projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm)
      : undefined;
    const ep = isFiniteVec3(curve.end_point)
      ? projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm)
      : undefined;
    const start = sp !== undefined && dist2(startEval, sp) <= LOOP_CONNECT_TOL_MM ? sp : startEval;
    const end = ep !== undefined && dist2(endEval, ep) <= LOOP_CONNECT_TOL_MM ? ep : endEval;

    // Emit exact native OCCT BSpline segment
    return {
      segments: [
        {
          kind: 'bspline',
          sourceEntityId,
          degree,
          controlPoints,
          weights,
          knots: uniqueKnots,
          multiplicities,
          periodic: isOcctPeriodic,
          start,
          end,
        },
      ],
    };
  }

  // Malformed upstream spline: retain adaptive polyline fallback
  const sp = isFiniteVec3(curve.start_point)
    ? projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm)
    : undefined;
  const ep = isFiniteVec3(curve.end_point)
    ? projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm)
    : undefined;
  return {
    segments: discretizeNurbsPointsToLines(
      degree,
      controlPoints,
      knots,
      weights,
      chordTolMm,
      sourceEntityId,
      sp,
      ep,
    ),
  };
}

function translateArcCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  isOuter: boolean,
  sourceEntityId: string,
): { readonly segment?: BRepProfileSegment; readonly error?: string } {
  if (!isFiniteVec3(curve.center_point)) {
    return { error: `Arc3D "${sourceEntityId}" missing center_point` };
  }
  const rawRadius = curve.radius;
  if (typeof rawRadius !== 'number' || !Number.isFinite(rawRadius) || rawRadius * unitScaleToMm <= ZERO_LENGTH_TOL_MM) {
    return { error: `Arc3D "${sourceEntityId}" has invalid radius` };
  }
  const radius = rawRadius * unitScaleToMm;
  const center = projectPointTo2dMm(toVec3(curve.center_point), resolved, coordMode, unitScaleToMm);

  if (!isFiniteVec3(curve.start_point) || !isFiniteVec3(curve.end_point)) {
    return { error: `Arc3D "${sourceEntityId}" missing start_point or end_point` };
  }
  const start = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
  const end = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);

  const hasAngles =
    typeof curve.start_angle === 'number' &&
    typeof curve.end_angle === 'number' &&
    Number.isFinite(curve.start_angle) &&
    Number.isFinite(curve.end_angle);

  if (
    dist2(start, end) <= ZERO_LENGTH_TOL_MM &&
    (!hasAngles || Math.abs(curve.end_angle! - curve.start_angle!) >= TWO_PI - 1e-5)
  ) {
    return {
      segment: {
        kind: 'circle',
        sourceEntityId,
        center,
        radius,
        ccw: isOuter,
      },
    };
  }

  const startAngle2D = Math.atan2(start[1] - center[1], start[0] - center[0]);
  const endAngle2D = Math.atan2(end[1] - center[1], end[0] - center[0]);
  const ccwSweep = mod2Pi(endAngle2D - startAngle2D);
  const cwSweep = -mod2Pi(startAngle2D - endAngle2D);

  let sweepAngle: number;
  let mid: Vec2;

  // Prefer exact 3D parametric midpoint when reference_vector, normal, start_angle & end_angle are present.
  if (hasAngles && isFiniteVec3(curve.reference_vector) && isFiniteVec3(curve.normal)) {
    const uVec = normalize3(toVec3(curve.reference_vector));
    const nVec = normalize3(toVec3(curve.normal));
    if (uVec !== null && nVec !== null) {
      const vVec = normalize3(cross3(nVec, uVec));
      if (vVec !== null) {
        const rawDelta = curve.end_angle! - curve.start_angle!;
        const thetaMid = 0.5 * (curve.start_angle! + curve.end_angle!);
        const eval3D = (theta: number): Vec3 => {
          const c = Math.cos(theta);
          const s = Math.sin(theta);
          const cp = curve.center_point!;
          return [
            cp.x + rawRadius * (c * uVec[0] + s * vVec[0]),
            cp.y + rawRadius * (c * uVec[1] + s * vVec[1]),
            cp.z + rawRadius * (c * uVec[2] + s * vVec[2]),
          ];
        };
        const pStartEval = projectPointTo2dMm(eval3D(curve.start_angle!), resolved, coordMode, unitScaleToMm);
        const pEndEval = projectPointTo2dMm(eval3D(curve.end_angle!), resolved, coordMode, unitScaleToMm);
        const pMidEval = projectPointTo2dMm(eval3D(thetaMid), resolved, coordMode, unitScaleToMm);
        const evalTol = Math.max(1e-2, 1e-3 * radius);
        const directErr = dist2(pStartEval, start) + dist2(pEndEval, end);
        const reversedErr = dist2(pStartEval, end) + dist2(pEndEval, start);
        const matchesDirect =
          dist2(pStartEval, start) <= evalTol && dist2(pEndEval, end) <= evalTol;
        const matchesReversed =
          dist2(pStartEval, end) <= evalTol && dist2(pEndEval, start) <= evalTol;

        if (matchesDirect || matchesReversed) {
          const isReversed = matchesReversed && (!matchesDirect || reversedErr + 1e-9 < directErr);
          const normalDotZ = getNormalDotZ(curve.normal, resolved, coordMode);
          const ccwDir = (rawDelta >= 0 ? 1 : -1) * (normalDotZ >= 0 ? 1 : -1) * (isReversed ? -1 : 1);
          const absSweep = Math.abs(rawDelta);
          if (absSweep >= TWO_PI - 1e-6) {
            return {
              segment: { kind: 'circle', sourceEntityId, center, radius, ccw: isOuter },
            };
          }
          const candCcw = ccwSweep > 1e-9 ? ccwSweep : absSweep;
          const candCw = cwSweep < -1e-9 ? cwSweep : -absSweep;
          const ccwAngleErr = Math.abs(candCcw - absSweep);
          const cwAngleErr = Math.abs(Math.abs(candCw) - absSweep);
          const ccwMid: Vec2 = [
            center[0] + radius * Math.cos(startAngle2D + 0.5 * candCcw),
            center[1] + radius * Math.sin(startAngle2D + 0.5 * candCcw),
          ];
          const cwMid: Vec2 = [
            center[0] + radius * Math.cos(startAngle2D + 0.5 * candCw),
            center[1] + radius * Math.sin(startAngle2D + 0.5 * candCw),
          ];
          const ccwMidErr = dist2(ccwMid, pMidEval);
          const cwMidErr = dist2(cwMid, pMidEval);

          if (Math.abs(ccwAngleErr - cwAngleErr) > 1e-2) {
            // Unambiguous non-semicircle arc: choose the sweep matching |end_angle - start_angle|
            sweepAngle = ccwAngleErr < cwAngleErr ? candCcw : candCw;
          } else if (Math.abs(ccwMidErr - cwMidErr) > 1e-5) {
            // Near-semicircle tie-break using exact 3D parametric midpoint
            sweepAngle = ccwMidErr < cwMidErr ? candCcw : candCw;
          } else {
            sweepAngle = ccwDir >= 0 ? candCcw : candCw;
          }
          mid = pMidEval;
          return {
            segment: {
              kind: 'arc',
              sourceEntityId,
              center,
              radius,
              start,
              mid,
              end,
              startAngle: startAngle2D,
              sweepAngle,
            },
          };
        }
      }
    }
  }

  // Fallback using normal orientation relative to sketch frame
  const normalDotZ = getNormalDotZ(curve.normal, resolved, coordMode);
  const rawDeltaSign = hasAngles && curve.end_angle! < curve.start_angle! ? -1 : 1;
  const isCcw = normalDotZ * rawDeltaSign >= 0;
  sweepAngle = isCcw ? ccwSweep : cwSweep;
  if (Math.abs(sweepAngle) <= 1e-9) {
    return {
      segment: { kind: 'circle', sourceEntityId, center, radius, ccw: isOuter },
    };
  }
  const midAngle = startAngle2D + 0.5 * sweepAngle;
  mid = cleanVec2(
    center[0] + radius * Math.cos(midAngle),
    center[1] + radius * Math.sin(midAngle),
  );
  return {
    segment: {
      kind: 'arc',
      sourceEntityId,
      center,
      radius,
      start,
      mid,
      end,
      startAngle: startAngle2D,
      sweepAngle,
    },
  };
}

function reverseSegment(seg: BRepProfileSegment): BRepProfileSegment {
  if (seg.kind === 'circle') {
    return { ...seg, ccw: !seg.ccw };
  }
  if (seg.kind === 'line') {
    return {
      kind: 'line',
      sourceEntityId: seg.sourceEntityId,
      start: seg.end,
      end: seg.start,
    };
  }
  if (seg.kind === 'ellipse') {
    const sweep = seg.endAngle - seg.startAngle;
    const isFull = Math.abs(sweep) >= TWO_PI - 1e-6;
    const newStart = isFull ? 0 : mod2Pi(-seg.endAngle);
    return {
      ...seg,
      ccw: !seg.ccw,
      startAngle: newStart,
      endAngle: newStart + sweep,
      start: seg.end,
      end: seg.start,
    };
  }
  if (seg.kind === 'bspline') {
    const kMin = seg.knots[0] ?? 0;
    const kMax = seg.knots[seg.knots.length - 1] ?? 1;
    return {
      ...seg,
      controlPoints: [...seg.controlPoints].reverse(),
      weights: seg.weights !== null ? [...seg.weights].reverse() : null,
      knots: [...seg.knots].reverse().map((k) => kMin + kMax - k),
      multiplicities: [...seg.multiplicities].reverse(),
      start: seg.end,
      end: seg.start,
    };
  }
  const newStartAngle = Math.atan2(seg.end[1] - seg.center[1], seg.end[0] - seg.center[0]);
  return {
    kind: 'arc',
    sourceEntityId: seg.sourceEntityId,
    center: seg.center,
    radius: seg.radius,
    start: seg.end,
    mid: seg.mid,
    end: seg.start,
    startAngle: newStartAngle,
    sweepAngle: -seg.sweepAngle,
  };
}

function isFullEllipseSegment(seg: BRepProfileSegment): boolean {
  return seg.kind === 'ellipse' && Math.abs(seg.endAngle - seg.startAngle) >= TWO_PI - 1e-6;
}

function isClosedSingleSegment(seg: BRepProfileSegment): boolean {
  if (seg.kind === 'circle' || isFullEllipseSegment(seg)) {
    return true;
  }
  if (seg.kind === 'bspline') {
    return seg.periodic || dist2(seg.start, seg.end) <= LOOP_CONNECT_TOL_MM;
  }
  return false;
}

function segmentStart(seg: BRepProfileSegment): Vec2 | null {
  return seg.kind === 'circle' || isFullEllipseSegment(seg) ? null : seg.start;
}

function segmentEnd(seg: BRepProfileSegment): Vec2 | null {
  return seg.kind === 'circle' || isFullEllipseSegment(seg) ? null : seg.end;
}

function estimateSegmentLength(seg: BRepProfileSegment): number {
  if (seg.kind === 'circle') {
    return TWO_PI * seg.radius;
  }
  if (seg.kind === 'line') {
    return dist2(seg.start, seg.end);
  }
  if (seg.kind === 'arc') {
    return seg.radius * Math.abs(seg.sweepAngle);
  }
  if (seg.kind === 'ellipse') {
    const sweep = Math.abs(seg.endAngle - seg.startAngle);
    return 0.5 * (seg.majorRadius + seg.minorRadius) * sweep;
  }
  let len = 0;
  for (let i = 0; i < seg.controlPoints.length - 1; i += 1) {
    len += dist2(seg.controlPoints[i]!, seg.controlPoints[i + 1]!);
  }
  return Math.max(len, dist2(seg.start, seg.end));
}

function estimateLoopPerimeter(segments: readonly BRepProfileSegment[]): number {
  let sum = 0;
  for (const s of segments) {
    sum += estimateSegmentLength(s);
  }
  return sum;
}

function tryChainSegmentsAtTolerance(
  segments: readonly BRepProfileSegment[],
  connectTolMm: number,
  maxBridgeGapMm: number,
  bridgePrefix: string,
): { readonly ordered: readonly BRepProfileSegment[]; readonly error?: string } {
  const remaining = [...segments];
  const ordered: BRepProfileSegment[] = [remaining.shift()!];

  if (remaining.length > 0) {
    const first = ordered[0]!;
    const fStart = segmentStart(first)!;
    const fEnd = segmentEnd(first)!;
    const endMatchesAny = remaining.some(
      (s) =>
        dist2(fEnd, segmentStart(s)!) <= connectTolMm ||
        dist2(fEnd, segmentEnd(s)!) <= connectTolMm,
    );
    const startMatchesAny = remaining.some(
      (s) =>
        dist2(fStart, segmentStart(s)!) <= connectTolMm ||
        dist2(fStart, segmentEnd(s)!) <= connectTolMm,
    );
    if (!endMatchesAny && startMatchesAny) {
      ordered[0] = reverseSegment(first);
    }
  }

  let bridgeIdx = 0;
  while (remaining.length > 0) {
    const tip = segmentEnd(ordered[ordered.length - 1]!)!;
    let bestIdx = -1;
    let bestDist = Number.POSITIVE_INFINITY;
    let bestReverse = false;

    for (let i = 0; i < remaining.length; i += 1) {
      const cand = remaining[i]!;
      const dStart = dist2(tip, segmentStart(cand)!);
      if (dStart < bestDist) {
        bestDist = dStart;
        bestIdx = i;
        bestReverse = false;
      }
      const dEnd = dist2(tip, segmentEnd(cand)!);
      if (dEnd < bestDist) {
        bestDist = dEnd;
        bestIdx = i;
        bestReverse = true;
      }
    }

    if (bestIdx === -1 || bestDist > connectTolMm) {
      return {
        ordered: [],
        error: `Profile loop gap ${bestDist.toExponential(2)} mm exceeds ${connectTolMm} mm tolerance`,
      };
    }

    const picked = remaining.splice(bestIdx, 1)[0]!;
    const oriented = bestReverse ? reverseSegment(picked) : picked;
    if (bestDist > LOOP_CONNECT_TOL_MM) {
      if (bestDist > maxBridgeGapMm) {
        return {
          ordered: [],
          error: `Profile loop gap ${bestDist.toExponential(2)} mm exceeds 0.5% perimeter micro-bridge bound`,
        };
      }
      ordered.push({
        kind: 'line',
        sourceEntityId: `${bridgePrefix}_bridge_${bridgeIdx++}`,
        start: tip,
        end: segmentStart(oriented)!,
      });
    }
    ordered.push(oriented);
  }

  const loopStart = segmentStart(ordered[0]!)!;
  const loopEnd = segmentEnd(ordered[ordered.length - 1]!)!;
  const closureDist = dist2(loopStart, loopEnd);
  if (closureDist > connectTolMm) {
    return {
      ordered: [],
      error: `Profile loop is open by ${closureDist.toExponential(2)} mm`,
    };
  }
  if (closureDist > LOOP_CONNECT_TOL_MM) {
    if (closureDist > maxBridgeGapMm) {
      return {
        ordered: [],
        error: `Profile loop closure gap ${closureDist.toExponential(2)} mm exceeds 0.5% perimeter micro-bridge bound`,
      };
    }
    ordered.push({
      kind: 'line',
      sourceEntityId: `${bridgePrefix}_bridge_${bridgeIdx}`,
      start: loopEnd,
      end: loopStart,
    });
  }

  return { ordered: snapClosedLoopSegments(ordered) };
}

function setSegmentStart(seg: BRepProfileSegment, pt: Vec2): BRepProfileSegment {
  if (seg.kind === 'line') {
    return { ...seg, start: pt };
  }
  if (seg.kind === 'arc') {
    return { ...seg, start: pt };
  }
  if (seg.kind === 'ellipse') {
    return { ...seg, start: pt };
  }
  if (seg.kind === 'bspline') {
    return {
      ...seg,
      start: pt,
      controlPoints: seg.controlPoints.length > 0 ? [pt, ...seg.controlPoints.slice(1)] : seg.controlPoints,
    };
  }
  return seg;
}

function setSegmentEnd(seg: BRepProfileSegment, pt: Vec2): BRepProfileSegment {
  if (seg.kind === 'line') {
    return { ...seg, end: pt };
  }
  if (seg.kind === 'arc') {
    return { ...seg, end: pt };
  }
  if (seg.kind === 'ellipse') {
    return { ...seg, end: pt };
  }
  if (seg.kind === 'bspline') {
    return {
      ...seg,
      end: pt,
      controlPoints:
        seg.controlPoints.length > 0 ? [...seg.controlPoints.slice(0, -1), pt] : seg.controlPoints,
    };
  }
  return seg;
}

/**
 * Snap adjacent segment endpoints in an already-chained closed loop so vertices are bit-identical
 * (`0.0 mm` gap) before OCCT `BRepBuilderAPI_MakeWire` / `ShapeFix_Wire`. Prevents sub-`1e-2 mm`
 * micro-gaps above OCCT `Precision::Confusion() = 1e-7 mm` from flipping edge orientation.
 */
function snapClosedLoopSegments(segments: readonly BRepProfileSegment[]): readonly BRepProfileSegment[] {
  if (segments.length < 2) {
    return segments;
  }
  const snapped = [...segments];
  for (let i = 0; i < snapped.length; i += 1) {
    const nextIdx = (i + 1) % snapped.length;
    const a = snapped[i]!;
    const b = snapped[nextIdx]!;
    const aEnd = segmentEnd(a);
    const bStart = segmentStart(b);
    if (aEnd === null || bStart === null) {
      continue;
    }
    const gap = dist2(aEnd, bStart);
    if (gap > 0 && gap <= EXTENDED_CONNECT_TOL_MM) {
      if (a.kind === 'line' && b.kind !== 'line') {
        snapped[i] = setSegmentEnd(a, bStart);
      } else if (b.kind === 'line' && a.kind !== 'line') {
        snapped[nextIdx] = setSegmentStart(b, aEnd);
      } else {
        const mid: Vec2 = [0.5 * (aEnd[0] + bStart[0]), 0.5 * (aEnd[1] + bStart[1])];
        snapped[i] = setSegmentEnd(a, mid);
        snapped[nextIdx] = setSegmentStart(b, mid);
      }
    }
  }
  return snapped;
}

/**
 * Chain segments into a single continuous head-to-tail closed loop with staged
 * `1e-2 -> 5e-2 mm` endpoint snap + micro-bridge (`< 0.5%` loop perimeter).
 */
function chainSegmentsIntoClosedLoop(
  segments: readonly BRepProfileSegment[],
  loopId = 'loop',
): { readonly ordered: readonly BRepProfileSegment[]; readonly error?: string } {
  if (segments.length === 0) {
    return { ordered: [], error: 'Empty profile loop' };
  }
  if (segments.length === 1) {
    const only = segments[0]!;
    if (isClosedSingleSegment(only)) {
      return { ordered: segments };
    }
    if (only.kind === 'bspline') {
      const gap = dist2(only.start, only.end);
      const perim = estimateSegmentLength(only);
      if (gap <= EXTENDED_CONNECT_TOL_MM && gap < MAX_BRIDGE_PERIMETER_RATIO * perim) {
        return {
          ordered: [
            only,
            {
              kind: 'line',
              sourceEntityId: `${loopId}_bridge_0`,
              start: only.end,
              end: only.start,
            },
          ],
        };
      }
    }
    return { ordered: [], error: 'Single non-closed segment cannot form a profile loop' };
  }
  if (segments.some((s) => s.kind === 'circle' || isFullEllipseSegment(s))) {
    return { ordered: [], error: 'Closed circle/ellipse segment mixed with open curve segments in one loop' };
  }

  // Stage 1: strict 1e-2 mm tolerance (leaves all existing valid loops 100% unchanged)
  const strict = tryChainSegmentsAtTolerance(segments, LOOP_CONNECT_TOL_MM, LOOP_CONNECT_TOL_MM, loopId);
  if (strict.error === undefined && strict.ordered.length > 0) {
    return strict;
  }

  // Stage 2: staged 5e-2 mm snap + explicit micro-bridge ONLY when gap < 0.5% loop perimeter
  const perimeterMm = estimateLoopPerimeter(segments);
  const maxBridgeGapMm = Math.min(EXTENDED_CONNECT_TOL_MM, MAX_BRIDGE_PERIMETER_RATIO * perimeterMm);
  if (maxBridgeGapMm <= LOOP_CONNECT_TOL_MM) {
    return strict;
  }
  const bridged = tryChainSegmentsAtTolerance(segments, maxBridgeGapMm, maxBridgeGapMm, loopId);
  return bridged.error === undefined && bridged.ordered.length > 0 ? bridged : strict;
}

function sampleBSplineSegmentPoints(
  seg: Extract<BRepProfileSegment, { readonly kind: 'bspline' }>,
  samplesPerSpan = 32,
): Vec2[] {
  const flatKnots = expandKnotsFromUnique(seg.knots, seg.multiplicities);
  if (flatKnots.length !== seg.controlPoints.length + seg.degree + 1) {
    return [...seg.controlPoints];
  }
  const pts: Vec2[] = [];
  for (let i = 0; i < seg.knots.length - 1; i += 1) {
    const ua = seg.knots[i]!;
    const ub = seg.knots[i + 1]!;
    if (!(ub > ua + 1e-12)) continue;
    const steps = Math.max(8, samplesPerSpan);
    for (let j = 0; j < steps; j += 1) {
      const u = ua + ((ub - ua) * j) / steps;
      pts.push(evaluateNurbs2D(seg.degree, seg.controlPoints, flatKnots, seg.weights, u));
    }
  }
  pts.push(seg.end);
  return pts;
}

/**
 * Exact analytical signed area of a closed 2D loop using Green's theorem:
 *   - Lines: `0.5 * (x0*y1 - x1*y0)`
 *   - Arcs: chord term `0.5 * (x0*y1 - x1*y0)` + exact circular segment `0.5 * r^2 * (sweep - sin(sweep))`
 *   - Circles: `ccw ? +π*r^2 : -π*r^2`
 *   - Ellipses: exact Green's theorem `0.5 * (sign * a * b * sweep + cx*(y1-y0) - cy*(x1-x0))`
 *   - BSplines: high-order Cox-de Boor Green's theorem line integral
 */
export function computeAnalyticalLoopSignedArea(segments: readonly BRepProfileSegment[]): number {
  if (segments.length === 1 && segments[0]!.kind === 'circle') {
    const c = segments[0]!;
    const area = Math.PI * c.radius * c.radius;
    return c.ccw ? area : -area;
  }

  let area = 0;
  for (const seg of segments) {
    if (seg.kind === 'line') {
      area += 0.5 * (seg.start[0] * seg.end[1] - seg.end[0] * seg.start[1]);
    } else if (seg.kind === 'arc') {
      const chordTerm = 0.5 * (seg.start[0] * seg.end[1] - seg.end[0] * seg.start[1]);
      const segmentTerm = 0.5 * seg.radius * seg.radius * (seg.sweepAngle - Math.sin(seg.sweepAngle));
      area += chordTerm + segmentTerm;
    } else if (seg.kind === 'circle') {
      const cArea = Math.PI * seg.radius * seg.radius;
      area += seg.ccw ? cArea : -cArea;
    } else if (seg.kind === 'ellipse') {
      const sweep = seg.endAngle - seg.startAngle;
      const sign = seg.ccw ? 1 : -1;
      area +=
        0.5 *
        (sign * seg.majorRadius * seg.minorRadius * sweep +
          seg.center[0] * (seg.end[1] - seg.start[1]) -
          seg.center[1] * (seg.end[0] - seg.start[0]));
    } else if (seg.kind === 'bspline') {
      const pts = sampleBSplineSegmentPoints(seg, 32);
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        area += 0.5 * (a[0] * b[1] - b[0] * a[1]);
      }
    }
  }
  return area;
}

function isAngleInsideSweep(angle: number, startAngle: number, sweepAngle: number): boolean {
  if (sweepAngle >= 0) {
    const delta = mod2Pi(angle - startAngle);
    return delta <= sweepAngle + 1e-9;
  }
  const delta = mod2Pi(startAngle - angle);
  return delta <= -sweepAngle + 1e-9;
}

function evalEllipsePoint(
  seg: Extract<BRepProfileSegment, { readonly kind: 'ellipse' }>,
  theta: number,
): Vec2 {
  const [ux, uy] = seg.majorAxisDir;
  const vx = seg.ccw ? -uy : uy;
  const vy = seg.ccw ? ux : -ux;
  return cleanVec2(
    seg.center[0] + seg.majorRadius * Math.cos(theta) * ux + seg.minorRadius * Math.sin(theta) * vx,
    seg.center[1] + seg.majorRadius * Math.cos(theta) * uy + seg.minorRadius * Math.sin(theta) * vy,
  );
}

function computeLoopBoundingBox2D(segments: readonly BRepProfileSegment[]): {
  readonly min: Vec2;
  readonly max: Vec2;
} {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const includePt = (p: Vec2): void => {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  };

  for (const seg of segments) {
    if (seg.kind === 'line') {
      includePt(seg.start);
      includePt(seg.end);
    } else if (seg.kind === 'circle') {
      includePt([seg.center[0] - seg.radius, seg.center[1] - seg.radius]);
      includePt([seg.center[0] + seg.radius, seg.center[1] + seg.radius]);
    } else if (seg.kind === 'ellipse') {
      includePt(seg.start);
      includePt(seg.end);
      const [ux, uy] = seg.majorAxisDir;
      const vx = seg.ccw ? -uy : uy;
      const vy = seg.ccw ? ux : -ux;
      const sweep = seg.endAngle - seg.startAngle;
      const tx = Math.atan2(seg.minorRadius * vx, seg.majorRadius * ux);
      const ty = Math.atan2(seg.minorRadius * vy, seg.majorRadius * uy);
      for (const base of [tx, tx + Math.PI, ty, ty + Math.PI]) {
        if (isFullEllipseSegment(seg) || isAngleInsideSweep(mod2Pi(base), seg.startAngle, sweep)) {
          includePt(evalEllipsePoint(seg, base));
        }
      }
    } else if (seg.kind === 'bspline') {
      for (const p of sampleBSplineSegmentPoints(seg, 16)) {
        includePt(p);
      }
    } else {
      includePt(seg.start);
      includePt(seg.mid);
      includePt(seg.end);
      for (const cardinal of [0, 0.5 * Math.PI, Math.PI, 1.5 * Math.PI]) {
        if (isAngleInsideSweep(cardinal, seg.startAngle, seg.sweepAngle)) {
          includePt([
            seg.center[0] + seg.radius * Math.cos(cardinal),
            seg.center[1] + seg.radius * Math.sin(cardinal),
          ]);
        }
      }
    }
  }

  return {
    min: [minX, minY],
    max: [maxX, maxY],
  };
}

/** Sample a closed loop into a 2D polygon for robust point-in-loop containment tests. */
function sampleLoopPolygon2D(loop: FusionLoop): Vec2[] {
  const pts: Vec2[] = [];
  for (const seg of loop.segments) {
    if (seg.kind === 'line') {
      pts.push(seg.start);
    } else if (seg.kind === 'circle') {
      const steps = 64;
      for (let i = 0; i < steps; i += 1) {
        const a = (TWO_PI * i) / steps;
        pts.push([
          seg.center[0] + seg.radius * Math.cos(a),
          seg.center[1] + seg.radius * Math.sin(a),
        ]);
      }
    } else if (seg.kind === 'arc') {
      const steps = Math.max(8, Math.ceil(Math.abs(seg.sweepAngle) / (Math.PI / 16)));
      for (let i = 0; i < steps; i += 1) {
        const a = seg.startAngle + (seg.sweepAngle * i) / steps;
        pts.push([
          seg.center[0] + seg.radius * Math.cos(a),
          seg.center[1] + seg.radius * Math.sin(a),
        ]);
      }
    } else if (seg.kind === 'ellipse') {
      const sweep = seg.endAngle - seg.startAngle;
      const steps = Math.max(16, Math.ceil(Math.abs(sweep) / (Math.PI / 16)));
      for (let i = 0; i < steps; i += 1) {
        pts.push(evalEllipsePoint(seg, seg.startAngle + (sweep * i) / steps));
      }
    } else if (seg.kind === 'bspline') {
      const sp = sampleBSplineSegmentPoints(seg, 16);
      for (let i = 0; i < sp.length - 1; i += 1) {
        pts.push(sp[i]!);
      }
    }
  }
  return pts;
}

function isPointInsideLoop2D(pt: Vec2, outer: FusionLoop): boolean {
  const [px, py] = pt;
  if (
    px < outer.boundingBox2D.min[0] - 1e-4 ||
    px > outer.boundingBox2D.max[0] + 1e-4 ||
    py < outer.boundingBox2D.min[1] - 1e-4 ||
    py > outer.boundingBox2D.max[1] + 1e-4
  ) {
    return false;
  }
  if (outer.segments.length === 1 && outer.segments[0]!.kind === 'circle') {
    const c = outer.segments[0]!;
    return dist2(pt, c.center) < c.radius;
  }
  const poly = sampleLoopPolygon2D(outer);
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i]![0];
    const yi = poly[i]![1];
    const xj = poly[j]![0];
    const yj = poly[j]![1];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pickLoopSamplePoint2D(loop: FusionLoop): Vec2 {
  const first = loop.segments[0];
  if (first !== undefined) {
    if (first.kind === 'circle') return first.center;
    if (first.kind === 'ellipse' && isFullEllipseSegment(first)) return first.center;
  }
  const poly = sampleLoopPolygon2D(loop);
  if (poly.length > 0) {
    return poly[0]!;
  }
  return [
    0.5 * (loop.boundingBox2D.min[0] + loop.boundingBox2D.max[0]),
    0.5 * (loop.boundingBox2D.min[1] + loop.boundingBox2D.max[1]),
  ];
}

function orientProfileLoop(lp: FusionLoop, wantCcw: boolean): FusionLoop {
  const needsRev = (wantCcw && lp.signedArea < 0) || (!wantCcw && lp.signedArea > 0);
  const rawSegs = needsRev ? [...lp.segments].reverse().map(reverseSegment) : lp.segments;
  const snappedSegs = snapClosedLoopSegments(rawSegs);
  return {
    ...lp,
    segments: snappedSegs,
    signedArea: needsRev ? -lp.signedArea : lp.signedArea,
  };
}

function distPointToSegment2D(pt: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-24) {
    return dist2(pt, a);
  }
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / lenSq));
  return Math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dy));
}

function isPointOnSegment2D(pt: Vec2, seg: BRepProfileSegment, tolMm: number): boolean {
  if (seg.kind === 'circle') {
    return Math.abs(dist2(pt, seg.center) - seg.radius) <= tolMm;
  }
  if (seg.kind === 'line') {
    return distPointToSegment2D(pt, seg.start, seg.end) <= tolMm;
  }
  if (seg.kind === 'arc') {
    if (dist2(pt, seg.start) <= tolMm || dist2(pt, seg.end) <= tolMm) {
      return true;
    }
    if (Math.abs(dist2(pt, seg.center) - seg.radius) > tolMm) {
      return false;
    }
    const ang = Math.atan2(pt[1] - seg.center[1], pt[0] - seg.center[0]);
    const angTol = tolMm / Math.max(seg.radius, 1e-6);
    if (seg.sweepAngle >= 0) {
      const delta = mod2Pi(ang - seg.startAngle);
      return delta <= seg.sweepAngle + angTol || TWO_PI - delta <= angTol;
    }
    const delta = mod2Pi(seg.startAngle - ang);
    return delta <= -seg.sweepAngle + angTol || TWO_PI - delta <= angTol;
  }
  if (seg.kind === 'ellipse') {
    if (!isFullEllipseSegment(seg) && (dist2(pt, seg.start) <= tolMm || dist2(pt, seg.end) <= tolMm)) {
      return true;
    }
    const dx = pt[0] - seg.center[0];
    const dy = pt[1] - seg.center[1];
    const [ux, uy] = seg.majorAxisDir;
    const vx = seg.ccw ? -uy : uy;
    const vy = seg.ccw ? ux : -ux;
    const uLocal = dx * ux + dy * uy;
    const vLocal = dx * vx + dy * vy;
    const theta = Math.atan2(
      vLocal / Math.max(seg.minorRadius, 1e-12),
      uLocal / Math.max(seg.majorRadius, 1e-12),
    );
    const sweep = seg.endAngle - seg.startAngle;
    if (isFullEllipseSegment(seg) || isAngleInsideSweep(mod2Pi(theta), seg.startAngle, sweep)) {
      if (dist2(pt, evalEllipsePoint(seg, theta)) <= tolMm) {
        return true;
      }
    }
    const steps = 64;
    let prev = evalEllipsePoint(seg, seg.startAngle);
    for (let i = 1; i <= steps; i += 1) {
      const cur = evalEllipsePoint(seg, seg.startAngle + (sweep * i) / steps);
      if (distPointToSegment2D(pt, prev, cur) <= tolMm) {
        return true;
      }
      prev = cur;
    }
    return false;
  }
  if (dist2(pt, seg.start) <= tolMm || dist2(pt, seg.end) <= tolMm) {
    return true;
  }
  const pts = sampleBSplineSegmentPoints(seg, 16);
  for (let i = 0; i < pts.length - 1; i += 1) {
    if (distPointToSegment2D(pt, pts[i]!, pts[i + 1]!) <= tolMm) {
      return true;
    }
  }
  return false;
}

function isPointOnAnyLoopOrRing(
  pt: Vec2,
  loops: readonly FusionLoop[],
  closedRingSegs: readonly BRepProfileSegment[],
  tolMm: number,
): boolean {
  for (const ring of closedRingSegs) {
    if (isPointOnSegment2D(pt, ring, tolMm)) {
      return true;
    }
  }
  for (const loop of loops) {
    for (const seg of loop.segments) {
      if (isPointOnSegment2D(pt, seg, tolMm)) {
        return true;
      }
    }
  }
  return false;
}

interface OpenGraphEdge {
  readonly origIdx: number;
  readonly seg: BRepProfileSegment;
  readonly u: number;
  readonly v: number;
  active: boolean;
}

function tryExtractGraphSubLoopsAtTolerance(
  openSegs: readonly BRepProfileSegment[],
  loopId: string,
  connectTolMm: number,
  closedRingSegs: readonly BRepProfileSegment[],
): { readonly subLoops: FusionLoop[]; readonly peeledLineCount: number } | null {
  const subLoops: FusionLoop[] = [];
  const consumedOrig = new Set<number>();
  const rawOpen: { readonly origIdx: number; readonly seg: BRepProfileSegment; readonly s: Vec2; readonly e: Vec2 }[] =
    [];
  let subIdx = 0;

  for (let i = 0; i < openSegs.length; i += 1) {
    const seg = openSegs[i]!;
    if (isClosedSingleSegment(seg)) {
      const area = computeAnalyticalLoopSignedArea([seg]);
      if (Math.abs(area) > 1e-9) {
        subLoops.push({
          id: `${loopId}_sub_${subIdx++}`,
          segments: [seg],
          signedArea: area,
          boundingBox2D: computeLoopBoundingBox2D([seg]),
        });
        consumedOrig.add(i);
      }
      continue;
    }
    const s = segmentStart(seg);
    const e = segmentEnd(seg);
    if (s === null || e === null) {
      return null;
    }
    rawOpen.push({ origIdx: i, seg, s, e });
  }

  let peeledLineCount = 0;

  if (rawOpen.length > 0) {
    // 1. Build 2D endpoint adjacency multigraph via Union-Find clustering at connectTolMm
    const endpointCount = rawOpen.length * 2;
    const pts: Vec2[] = [];
    for (const item of rawOpen) {
      pts.push(item.s, item.e);
    }
    const parent = new Int32Array(endpointCount);
    for (let i = 0; i < endpointCount; i += 1) {
      parent[i] = i;
    }
    const findRoot = (x: number): number => {
      let r = x;
      while (parent[r] !== r) {
        r = parent[r]!;
      }
      let cur = x;
      while (parent[cur] !== r) {
        const next = parent[cur]!;
        parent[cur] = r;
        cur = next;
      }
      return r;
    };
    const unionPts = (a: number, b: number): void => {
      const ra = findRoot(a);
      const rb = findRoot(b);
      if (ra !== rb) {
        parent[rb] = ra;
      }
    };
    for (let i = 0; i < endpointCount; i += 1) {
      const pi = pts[i]!;
      for (let j = i + 1; j < endpointCount; j += 1) {
        if (dist2(pi, pts[j]!) <= connectTolMm) {
          unionPts(i, j);
        }
      }
    }

    const rootToVert = new Map<number, number>();
    let numVerts = 0;
    const vertOf = (epIdx: number): number => {
      const r = findRoot(epIdx);
      const existing = rootToVert.get(r);
      if (existing !== undefined) return existing;
      const id = numVerts++;
      rootToVert.set(r, id);
      return id;
    };

    const edges: OpenGraphEdge[] = rawOpen.map((item, idx) => ({
      origIdx: item.origIdx,
      seg: item.seg,
      u: vertOf(2 * idx),
      v: vertOf(2 * idx + 1),
      active: true,
    }));

    // 2. Alternating Iterative Degree-1 Line3D Peeling + O(V + E) Tarjan Bridge-Edge Line3D Peeling
    let peeledAny = true;
    while (peeledAny) {
      peeledAny = false;

      // 2a. Iterative Degree-1 Line3D peeling (never removes Arc3D/Ellipse3D/NurbsCurve3D)
      let deg1Changed = true;
      while (deg1Changed) {
        deg1Changed = false;
        const deg = new Int32Array(numVerts);
        for (const e of edges) {
          if (!e.active) continue;
          deg[e.u] = (deg[e.u] ?? 0) + 1;
          deg[e.v] = (deg[e.v] ?? 0) + 1;
        }
        for (const e of edges) {
          if (!e.active || e.seg.kind !== 'line' || e.u === e.v) continue;
          if (deg[e.u] === 1 || deg[e.v] === 1) {
            e.active = false;
            peeledLineCount += 1;
            deg1Changed = true;
            peeledAny = true;
          }
        }
      }

      // 2b. Tarjan Bridge-Edge Line3D peeling (multigraph-safe via parentEdgeIdx)
      const adj: { readonly to: number; readonly edgeIdx: number }[][] = Array.from(
        { length: numVerts },
        () => [],
      );
      for (let ei = 0; ei < edges.length; ei += 1) {
        const e = edges[ei]!;
        if (!e.active || e.u === e.v) continue;
        adj[e.u]!.push({ to: e.v, edgeIdx: ei });
        adj[e.v]!.push({ to: e.u, edgeIdx: ei });
      }
      const disc = new Int32Array(numVerts);
      const low = new Int32Array(numVerts);
      let timer = 0;
      const bridgeEdgeIndices: number[] = [];

      for (let root = 0; root < numVerts; root += 1) {
        if (disc[root] !== 0 || adj[root]!.length === 0) continue;
        disc[root] = low[root] = ++timer;
        const stack: { readonly u: number; readonly parentEdgeIdx: number; iter: number }[] = [
          { u: root, parentEdgeIdx: -1, iter: 0 },
        ];
        while (stack.length > 0) {
          const frame = stack[stack.length - 1]!;
          const list = adj[frame.u]!;
          if (frame.iter < list.length) {
            const { to, edgeIdx } = list[frame.iter++]!;
            if (edgeIdx === frame.parentEdgeIdx) continue;
            if (disc[to] === 0) {
              disc[to] = low[to] = ++timer;
              stack.push({ u: to, parentEdgeIdx: edgeIdx, iter: 0 });
            } else if (disc[to]! < low[frame.u]!) {
              low[frame.u] = disc[to]!;
            }
          } else {
            stack.pop();
            if (stack.length > 0) {
              const parentFrame = stack[stack.length - 1]!;
              if (low[frame.u]! < low[parentFrame.u]!) {
                low[parentFrame.u] = low[frame.u]!;
              }
              if (low[frame.u]! > disc[parentFrame.u]!) {
                bridgeEdgeIndices.push(frame.parentEdgeIdx);
              }
            }
          }
        }
      }

      for (const ei of bridgeEdgeIndices) {
        const e = edges[ei]!;
        if (e.active && e.seg.kind === 'line') {
          e.active = false;
          peeledLineCount += 1;
          peeledAny = true;
        }
      }
    }

    // 3. Exact Simple-Cycle Extraction on Remaining Active Edges
    for (const e of edges) {
      if (!e.active || e.u !== e.v) continue;
      e.active = false;
      const chained = chainSegmentsIntoClosedLoop([e.seg], `${loopId}_sub_${subIdx}`);
      if (chained.error === undefined && chained.ordered.length > 0) {
        const area = computeAnalyticalLoopSignedArea(chained.ordered);
        if (Math.abs(area) > 1e-9) {
          subLoops.push({
            id: `${loopId}_sub_${subIdx++}`,
            segments: chained.ordered,
            signedArea: area,
            boundingBox2D: computeLoopBoundingBox2D(chained.ordered),
          });
          consumedOrig.add(e.origIdx);
        }
      }
    }

    while (true) {
      const deg = new Int32Array(numVerts);
      const activeAdj: { readonly to: number; readonly edgeIdx: number }[][] = Array.from(
        { length: numVerts },
        () => [],
      );
      for (let ei = 0; ei < edges.length; ei += 1) {
        const e = edges[ei]!;
        if (!e.active || e.u === e.v) continue;
        deg[e.u] = (deg[e.u] ?? 0) + 1;
        deg[e.v] = (deg[e.v] ?? 0) + 1;
        activeAdj[e.u]!.push({ to: e.v, edgeIdx: ei });
        activeAdj[e.v]!.push({ to: e.u, edgeIdx: ei });
      }

      // Prefer a vertex of degree 2 as cycle seed; fall back to any vertex with degree >= 2
      let seedVert = -1;
      for (let v = 0; v < numVerts; v += 1) {
        if (deg[v] === 2) {
          seedVert = v;
          break;
        }
      }
      if (seedVert === -1) {
        for (let v = 0; v < numVerts; v += 1) {
          if ((deg[v] ?? 0) >= 2) {
            seedVert = v;
            break;
          }
        }
      }
      if (seedVert === -1) {
        break;
      }

      const walkEdges: { readonly edgeIdx: number; readonly fromV: number; readonly toV: number }[] = [];
      const usedInWalk = new Set<number>();
      const visitedAtStep = new Map<number, number>();
      let currV = seedVert;
      visitedAtStep.set(currV, 0);
      let cycleStartStep = -1;

      while (true) {
        const candidates = activeAdj[currV]!.filter((item) => !usedInWalk.has(item.edgeIdx));
        if (candidates.length === 0) {
          break;
        }
        let chosen = candidates.find((c) => c.to === seedVert && walkEdges.length >= 1);
        if (chosen === undefined) {
          chosen = candidates.find((c) => visitedAtStep.has(c.to));
        }
        if (chosen === undefined) {
          candidates.sort((a, b) => {
            const da = deg[a.to] ?? 0;
            const db = deg[b.to] ?? 0;
            const scoreA = da === 2 ? 0 : da > 2 ? 1 : 2;
            const scoreB = db === 2 ? 0 : db > 2 ? 1 : 2;
            return scoreA !== scoreB ? scoreA - scoreB : a.edgeIdx - b.edgeIdx;
          });
          chosen = candidates[0]!;
        }
        usedInWalk.add(chosen.edgeIdx);
        walkEdges.push({ edgeIdx: chosen.edgeIdx, fromV: currV, toV: chosen.to });
        currV = chosen.to;
        const prevStep = visitedAtStep.get(currV);
        if (prevStep !== undefined) {
          cycleStartStep = prevStep;
          break;
        }
        visitedAtStep.set(currV, walkEdges.length);
      }

      if (cycleStartStep === -1) {
        // Dead-end component: deactivate seed's incident edges without marking consumed
        for (const item of activeAdj[seedVert]!) {
          edges[item.edgeIdx]!.active = false;
        }
        continue;
      }

      const cycleSlice = walkEdges.slice(cycleStartStep);
      const cycleSegs: BRepProfileSegment[] = [];
      for (const step of cycleSlice) {
        const edge = edges[step.edgeIdx]!;
        edge.active = false;
        cycleSegs.push(edge.u === step.fromV ? edge.seg : reverseSegment(edge.seg));
      }

      const chained = chainSegmentsIntoClosedLoop(cycleSegs, `${loopId}_sub_${subIdx}`);
      if (chained.error === undefined && chained.ordered.length > 0) {
        const area = computeAnalyticalLoopSignedArea(chained.ordered);
        if (Math.abs(area) > 1e-9) {
          subLoops.push({
            id: `${loopId}_sub_${subIdx++}`,
            segments: chained.ordered,
            signedArea: area,
            boundingBox2D: computeLoopBoundingBox2D(chained.ordered),
          });
          for (const step of cycleSlice) {
            consumedOrig.add(edges[step.edgeIdx]!.origIdx);
          }
        }
      }
    }
  }

  // 4. Targeted Slit Verification: every unconsumed segment MUST be a Line3D whose endpoints
  // both lie on extracted closed loops or closedRingSegs circumferences within EXTENDED_CONNECT_TOL_MM.
  for (let i = 0; i < openSegs.length; i += 1) {
    if (consumedOrig.has(i)) continue;
    const seg = openSegs[i]!;
    if (seg.kind !== 'line') {
      return null;
    }
    if (
      !isPointOnAnyLoopOrRing(seg.start, subLoops, closedRingSegs, EXTENDED_CONNECT_TOL_MM) ||
      !isPointOnAnyLoopOrRing(seg.end, subLoops, closedRingSegs, EXTENDED_CONNECT_TOL_MM)
    ) {
      return null;
    }
  }

  return { subLoops, peeledLineCount };
}

/**
 * Extract one or more closed connected sub-loops from open segments (`line`/`arc`/partial `ellipse`/`bspline`)
 * using 2D endpoint multigraph construction, iterative degree-1 `Line3D` slit peeling,
 * `O(V + E)` Tarjan bridge-edge `Line3D` peeling, exact simple-cycle extraction, and
 * targeted slit-endpoint verification (staged `LOOP_CONNECT_TOL_MM -> EXTENDED_CONNECT_TOL_MM`).
 */
function extractClosedSubLoopsFromOpenSegments(
  openSegs: readonly BRepProfileSegment[],
  loopId: string,
  closedRingSegs: readonly BRepProfileSegment[] = [],
): { readonly subLoops: FusionLoop[]; readonly peeledLineCount: number } | null {
  const strict = tryExtractGraphSubLoopsAtTolerance(
    openSegs,
    loopId,
    LOOP_CONNECT_TOL_MM,
    closedRingSegs,
  );
  if (strict !== null) {
    return strict;
  }
  return tryExtractGraphSubLoopsAtTolerance(
    openSegs,
    loopId,
    EXTENDED_CONNECT_TOL_MM,
    closedRingSegs,
  );
}

/**
 * Strip back-and-forth zero-area slit-bridge Line3D pairs (`A->B` and `B->A` within `1e-4 mm`)
 * and/or peel solitary degree-1 / Tarjan bridge-edge `Line3D` slits to partition arbitrary-curve
 * segments into `>= 2` closed sub-loops.
 */
function trySplitArbitraryCurveSlitLoop(
  rawSegments: readonly BRepProfileSegment[],
  loopId: string,
  isOuter: boolean,
): { readonly outerLoop: FusionLoop; readonly holeLoops: readonly FusionLoop[] } | null {
  const removed = new Set<number>();
  for (let i = 0; i < rawSegments.length; i += 1) {
    if (removed.has(i)) continue;
    const a = rawSegments[i]!;
    if (a.kind !== 'line') continue;
    for (let j = i + 1; j < rawSegments.length; j += 1) {
      if (removed.has(j)) continue;
      const b = rawSegments[j]!;
      if (b.kind !== 'line') continue;
      const isReversedPair =
        dist2(a.start, b.end) <= SLIT_BRIDGE_TOL_MM && dist2(a.end, b.start) <= SLIT_BRIDGE_TOL_MM;
      const isDuplicatePair =
        dist2(a.start, b.start) <= SLIT_BRIDGE_TOL_MM && dist2(a.end, b.end) <= SLIT_BRIDGE_TOL_MM;
      if (isReversedPair || isDuplicatePair) {
        removed.add(i);
        removed.add(j);
        break;
      }
    }
  }

  const remaining = rawSegments.filter((_, idx) => !removed.has(idx));
  if (remaining.length < 2) {
    return null;
  }

  const extracted = extractClosedSubLoopsFromOpenSegments(remaining, `${loopId}_slit`, []);
  if (extracted === null || extracted.subLoops.length < 2) {
    return null;
  }
  if (removed.size === 0 && extracted.peeledLineCount === 0) {
    return null;
  }

  if (!isOuter) {
    const cwLoops = extracted.subLoops.map((h) => orientProfileLoop(h, false));
    return { outerLoop: cwLoops[0]!, holeLoops: cwLoops.slice(1) };
  }

  const sorted = [...extracted.subLoops].sort((a, b) => Math.abs(b.signedArea) - Math.abs(a.signedArea));
  const outerLoop = orientProfileLoop(sorted[0]!, true);
  const holeLoops = sorted.slice(1).map((h) => orientProfileLoop(h, false));
  return { outerLoop, holeLoops };
}

/**
 * Decompose a FusionProfileLoop that packs closed single-curve segments (`Circle3D` / full `Ellipse3D`)
 * alongside other closed rings or open-curve loops (e.g., `HOLE { Circle3D: 2, Line3D: 4, Arc3D: 6 }`
 * or `OUTER` annular ring with radial slit connector).
 */
function tryDecomposeMixedClosedAndOpenLoops(
  rawSegments: readonly BRepProfileSegment[],
  loopId: string,
  isOuter: boolean,
): { readonly loop: FusionLoop; readonly extraHoleLoops: readonly FusionLoop[] } | null {
  const closedRingSegs = rawSegments.filter((s) => s.kind === 'circle' || isFullEllipseSegment(s));
  const openSegs = rawSegments.filter((s) => !(s.kind === 'circle' || isFullEllipseSegment(s)));
  if (closedRingSegs.length === 0) {
    return null;
  }
  if (closedRingSegs.length === 1 && openSegs.length === 0) {
    return null;
  }

  const allLoops: FusionLoop[] = [];
  for (let i = 0; i < closedRingSegs.length; i += 1) {
    const seg = closedRingSegs[i]!;
    const area = computeAnalyticalLoopSignedArea([seg]);
    if (Math.abs(area) <= 1e-9) return null;
    allLoops.push({
      id: `${loopId}_ring_${i}`,
      segments: [seg],
      signedArea: area,
      boundingBox2D: computeLoopBoundingBox2D([seg]),
    });
  }

  if (openSegs.length > 0) {
    // Strip any reversed/duplicate slit-bridge line pairs before graph slit peeling & cycle extraction
    const stripSet = new Set<number>();
    for (let i = 0; i < openSegs.length; i += 1) {
      if (stripSet.has(i)) continue;
      const a = openSegs[i]!;
      if (a.kind !== 'line') continue;
      for (let j = i + 1; j < openSegs.length; j += 1) {
        if (stripSet.has(j)) continue;
        const b = openSegs[j]!;
        if (b.kind !== 'line') continue;
        if (
          (dist2(a.start, b.end) <= SLIT_BRIDGE_TOL_MM && dist2(a.end, b.start) <= SLIT_BRIDGE_TOL_MM) ||
          (dist2(a.start, b.start) <= SLIT_BRIDGE_TOL_MM && dist2(a.end, b.end) <= SLIT_BRIDGE_TOL_MM)
        ) {
          stripSet.add(i);
          stripSet.add(j);
          break;
        }
      }
    }
    const cleanedOpen = openSegs.filter((_, idx) => !stripSet.has(idx));
    if (cleanedOpen.length > 0) {
      const extracted = extractClosedSubLoopsFromOpenSegments(
        cleanedOpen,
        `${loopId}_open`,
        closedRingSegs,
      );
      if (extracted === null) {
        return null;
      }
      allLoops.push(...extracted.subLoops);
    }
  }

  if (allLoops.length === 0) {
    return null;
  }

  if (!isOuter) {
    const cwLoops = allLoops.map((lp) => orientProfileLoop(lp, false));
    return {
      loop: cwLoops[0]!,
      extraHoleLoops: cwLoops.slice(1),
    };
  }

  if (allLoops.length < 2) {
    return null;
  }

  allLoops.sort((a, b) => Math.abs(b.signedArea) - Math.abs(a.signedArea));
  return {
    loop: orientProfileLoop(allLoops[0]!, true),
    extraHoleLoops: allLoops.slice(1).map((lp) => orientProfileLoop(lp, false)),
  };
}

function translateProfileLoop(
  loop: FusionProfileLoop,
  loopId: string,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  chordTolMm: number,
  unsupportedReasons: string[],
  profileProps?: FusionProfileProperties,
): {
  readonly loop?: FusionLoop;
  readonly extraHoleLoops?: readonly FusionLoop[];
  readonly isOuter: boolean;
} {
  const isOuter = loop.is_outer !== false;
  const curves = loop.profile_curves;
  if (!Array.isArray(curves) || curves.length === 0) {
    unsupportedReasons.push(`Profile loop "${loopId}" has no profile_curves`);
    return { isOuter };
  }

  // Handle Fusion Gallery EllipticalArc3D entries that omit both start_angle/end_angle and
  // start_point/end_point (e.g. crescent rings bounded by adjacent curves): infer exact endpoints
  // from neighboring curves and select the arc combination matching profile properties (or minor arc).
  const untrimmedEllIndices: number[] = [];
  if (curves.length >= 2) {
    for (let i = 0; i < curves.length; i += 1) {
      if (isUntrimmedEllipticalArcCurve(curves[i]!)) {
        untrimmedEllIndices.push(i);
      }
    }
  }

  const fixedSegmentsByCurve: (readonly BRepProfileSegment[] | null)[] = new Array(curves.length).fill(null);
  for (let i = 0; i < curves.length; i += 1) {
    if (untrimmedEllIndices.includes(i)) {
      continue;
    }
    const curve = curves[i]!;
    const sourceId = curve.curve ?? `${loopId}_c${i}`;

    if (curve.type === 'Line3D') {
      if (!isFiniteVec3(curve.start_point) || !isFiniteVec3(curve.end_point)) {
        unsupportedReasons.push(`Line3D "${sourceId}" missing start_point or end_point`);
        return { isOuter };
      }
      const start = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
      const end = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
      fixedSegmentsByCurve[i] =
        dist2(start, end) > ZERO_LENGTH_TOL_MM
          ? [{ kind: 'line', sourceEntityId: sourceId, start, end }]
          : [];
    } else if (curve.type === 'Circle3D') {
      if (!isFiniteVec3(curve.center_point) || typeof curve.radius !== 'number' || !Number.isFinite(curve.radius)) {
        unsupportedReasons.push(`Circle3D "${sourceId}" missing center_point or radius`);
        return { isOuter };
      }
      const radius = curve.radius * unitScaleToMm;
      if (radius <= ZERO_LENGTH_TOL_MM) {
        unsupportedReasons.push(`Circle3D "${sourceId}" has non-positive radius`);
        return { isOuter };
      }
      const center = projectPointTo2dMm(toVec3(curve.center_point), resolved, coordMode, unitScaleToMm);
      fixedSegmentsByCurve[i] = [
        {
          kind: 'circle',
          sourceEntityId: sourceId,
          center,
          radius,
          ccw: isOuter,
        },
      ];
    } else if (curve.type === 'Arc3D') {
      const arcRes = translateArcCurve(curve, resolved, coordMode, unitScaleToMm, isOuter, sourceId);
      if (arcRes.error !== undefined || arcRes.segment === undefined) {
        unsupportedReasons.push(arcRes.error ?? `Arc3D "${sourceId}" failed to translate`);
        return { isOuter };
      }
      fixedSegmentsByCurve[i] = [arcRes.segment];
    } else if (curve.type === 'Ellipse3D' || curve.type === 'EllipticalArc3D') {
      const ellRes = translateEllipseCurve(
        curve,
        resolved,
        coordMode,
        unitScaleToMm,
        isOuter,
        sourceId,
      );
      if (ellRes.error !== undefined || ellRes.segments.length === 0) {
        unsupportedReasons.push(ellRes.error ?? `Ellipse3D "${sourceId}" failed to translate`);
        return { isOuter };
      }
      fixedSegmentsByCurve[i] = ellRes.segments;
    } else if (curve.type === 'NurbsCurve3D') {
      const nurbsRes = translateNurbsCurve(
        curve,
        resolved,
        coordMode,
        unitScaleToMm,
        chordTolMm,
        sourceId,
      );
      if (nurbsRes.error !== undefined) {
        unsupportedReasons.push(nurbsRes.error);
        return { isOuter };
      }
      fixedSegmentsByCurve[i] = nurbsRes.segments;
    } else {
      unsupportedReasons.push(`Unsupported Fusion profile curve type "${String(curve.type)}" in "${loopId}"`);
      return { isOuter };
    }
  }

  const rawSegments: BRepProfileSegment[] = [];
  let collapsedDuplicateUntrimmedEllipse = false;
  if (untrimmedEllIndices.length === curves.length && curves.length >= 2) {
    // Fusion Gallery occasionally splits a full ellipse loop into N identical untrimmed
    // EllipticalArc3D entries sharing the exact same ellipse geometry (e.g. 4 quarters of one hole).
    // Collapse them into a single full ellipse rather than N overlapping closed loops.
    const firstEll = resolveCanonicalEllipse2D(curves[0]!, resolved, coordMode, unitScaleToMm);
    if (firstEll !== null) {
      let allIdentical = true;
      for (let i = 1; i < curves.length; i += 1) {
        const nextEll = resolveCanonicalEllipse2D(curves[i]!, resolved, coordMode, unitScaleToMm);
        if (nextEll === null || !areIdenticalCanonicalEllipses2D(firstEll, nextEll)) {
          allIdentical = false;
          break;
        }
      }
      if (allIdentical) {
        const sourceId = curves[0]!.curve ?? `${loopId}_c0`;
        const ellRes = translateEllipseCurve(
          curves[0]!,
          resolved,
          coordMode,
          unitScaleToMm,
          isOuter,
          sourceId,
        );
        if (ellRes.error !== undefined || ellRes.segments.length === 0) {
          unsupportedReasons.push(ellRes.error ?? `Ellipse3D "${sourceId}" failed to translate`);
          return { isOuter };
        }
        rawSegments.push(...ellRes.segments);
        collapsedDuplicateUntrimmedEllipse = true;
      }
    }
  }

  if (!collapsedDuplicateUntrimmedEllipse && untrimmedEllIndices.length > 0 && untrimmedEllIndices.length <= 4) {
    // Collect endpoints from all fixed curves in this loop (including raw NurbsCurve3D control_points endpoints)
    const allFixedPts: Vec2[] = [];
    const appendRawCurveEndpoints = (c: FusionProfileCurve, target: Vec2[]): void => {
      if (c.type === 'NurbsCurve3D' && Array.isArray(c.control_points) && c.control_points.length >= 2) {
        const cp0 = c.control_points[0];
        const cpEnd = c.control_points[c.control_points.length - 1];
        if (isFiniteVec3(cp0)) {
          target.push(projectPointTo2dMm(toVec3(cp0), resolved, coordMode, unitScaleToMm));
        }
        if (isFiniteVec3(cpEnd)) {
          target.push(projectPointTo2dMm(toVec3(cpEnd), resolved, coordMode, unitScaleToMm));
        }
      }
    };
    for (let i = 0; i < fixedSegmentsByCurve.length; i += 1) {
      const segs = fixedSegmentsByCurve[i];
      if (segs === null || segs === undefined) continue;
      for (const s of segs) {
        const sp = segmentStart(s);
        const ep = segmentEnd(s);
        if (sp !== null) allFixedPts.push(sp);
        if (ep !== null) allFixedPts.push(ep);
      }
      appendRawCurveEndpoints(curves[i]!, allFixedPts);
    }

    const candidateLists: (readonly Extract<BRepProfileSegment, { readonly kind: 'ellipse' }>[] | null)[] = [];
    for (const idx of untrimmedEllIndices) {
      const curve = curves[idx]!;
      const sourceId = curve.curve ?? `${loopId}_c${idx}`;
      const neighborPts: Vec2[] = [];
      const curEll = resolveCanonicalEllipse2D(curve, resolved, coordMode, unitScaleToMm);
      for (const nbIdx of [(idx - 1 + curves.length) % curves.length, (idx + 1) % curves.length]) {
        const nbSegs = fixedSegmentsByCurve[nbIdx];
        if (nbSegs !== null && nbSegs !== undefined) {
          for (const s of nbSegs) {
            const sp = segmentStart(s);
            const ep = segmentEnd(s);
            if (sp !== null) neighborPts.push(sp);
            if (ep !== null) neighborPts.push(ep);
          }
          appendRawCurveEndpoints(curves[nbIdx]!, neighborPts);
        } else if (curEll !== null && untrimmedEllIndices.includes(nbIdx)) {
          // Two consecutive untrimmed EllipticalArc3D curves: intersect the two ellipses analytically
          const nbEll = resolveCanonicalEllipse2D(curves[nbIdx]!, resolved, coordMode, unitScaleToMm);
          if (nbEll !== null && !areIdenticalCanonicalEllipses2D(curEll, nbEll)) {
            neighborPts.push(...intersectCanonicalEllipses2D(curEll, nbEll));
          }
        }
      }
      const list =
        buildUntrimmedEllipticalArcCandidates(curve, resolved, coordMode, unitScaleToMm, neighborPts, sourceId) ??
        buildUntrimmedEllipticalArcCandidates(
          curve,
          resolved,
          coordMode,
          unitScaleToMm,
          [...neighborPts, ...allFixedPts],
          sourceId,
        );
      candidateLists.push(list);
    }

    if (candidateLists.every((p) => p !== null && p.length > 0)) {
      const expectedAreaMm2 =
        typeof profileProps?.area === 'number' && Number.isFinite(profileProps.area) && profileProps.area > 0
          ? profileProps.area * unitScaleToMm * unitScaleToMm
          : undefined;
      const expectedCentroid2D =
        profileProps?.centroid !== undefined && isFiniteVec3(profileProps.centroid)
          ? projectPointTo2dMm(toVec3(profileProps.centroid), resolved, coordMode, unitScaleToMm)
          : undefined;

      let totalCombos = 1;
      for (const list of candidateLists) {
        totalCombos *= list!.length;
      }

      if (totalCombos > 0 && totalCombos <= 1024) {
        let bestChoice: number[] | null = null;
        let bestAreaErr = Number.POSITIVE_INFINITY;
        let bestCentroidErr = Number.POSITIVE_INFINITY;
        let bestTotalSweep = Number.POSITIVE_INFINITY;

        for (let comboIdx = 0; comboIdx < totalCombos; comboIdx += 1) {
          const choice: number[] = [];
          let rem = comboIdx;
          for (let uPos = 0; uPos < candidateLists.length; uPos += 1) {
            const len = candidateLists[uPos]!.length;
            choice.push(rem % len);
            rem = Math.floor(rem / len);
          }

          let totalSweep = 0;
          const trialSegs: BRepProfileSegment[] = [];
          for (let i = 0; i < curves.length; i += 1) {
            const uPos = untrimmedEllIndices.indexOf(i);
            if (uPos !== -1) {
              const chosen = candidateLists[uPos]![choice[uPos]!]!;
              totalSweep += Math.abs(chosen.endAngle - chosen.startAngle);
              trialSegs.push(chosen);
            } else {
              const segs = fixedSegmentsByCurve[i];
              if (segs !== null && segs !== undefined) {
                trialSegs.push(...segs);
              }
            }
          }
          const chainedTrial = chainSegmentsIntoClosedLoop(trialSegs, loopId);
          if (chainedTrial.error !== undefined || chainedTrial.ordered.length === 0) {
            continue;
          }
          const absArea = Math.abs(computeAnalyticalLoopSignedArea(chainedTrial.ordered));
          if (absArea <= 1e-9) {
            continue;
          }
          if (expectedAreaMm2 !== undefined) {
            const areaErr = Math.abs(absArea - expectedAreaMm2) / expectedAreaMm2;
            let centroidErr = 0;
            if (expectedCentroid2D !== undefined) {
              const bb = computeLoopBoundingBox2D(chainedTrial.ordered);
              const approxCenter: Vec2 = [0.5 * (bb.min[0] + bb.max[0]), 0.5 * (bb.min[1] + bb.max[1])];
              centroidErr = dist2(approxCenter, expectedCentroid2D);
            }
            const isBetter =
              areaErr + 1e-4 < bestAreaErr ||
              (Math.abs(areaErr - bestAreaErr) <= 1e-4 && centroidErr < bestCentroidErr);
            if (isBetter) {
              bestAreaErr = areaErr;
              bestCentroidErr = centroidErr;
              bestTotalSweep = totalSweep;
              bestChoice = choice;
            }
          } else if (totalSweep < bestTotalSweep) {
            bestTotalSweep = totalSweep;
            bestChoice = choice;
          }
        }

        if (bestChoice !== null) {
          for (let uPos = 0; uPos < untrimmedEllIndices.length; uPos += 1) {
            fixedSegmentsByCurve[untrimmedEllIndices[uPos]!] = [candidateLists[uPos]![bestChoice[uPos]!]!];
          }
        }
      }
    }
  }

  if (!collapsedDuplicateUntrimmedEllipse) {
    for (let i = 0; i < curves.length; i += 1) {
      const segs = fixedSegmentsByCurve[i];
      if (segs !== null && segs !== undefined) {
        rawSegments.push(...segs);
      } else {
        const curve = curves[i]!;
        const sourceId = curve.curve ?? `${loopId}_c${i}`;
        const ellRes = translateEllipseCurve(curve, resolved, coordMode, unitScaleToMm, isOuter, sourceId);
        if (ellRes.error !== undefined || ellRes.segments.length === 0) {
          unsupportedReasons.push(ellRes.error ?? `Ellipse3D "${sourceId}" failed to translate`);
          return { isOuter };
        }
        rawSegments.push(...ellRes.segments);
      }
    }
  }

  // Decompose mixed closed-ring (Circle3D / full Ellipse3D) + open-curve or multi-ring loops
  // (covers annular slit rings, packed multi-hole loops, and outer+inner mixed loops).
  const mixedDecomp = tryDecomposeMixedClosedAndOpenLoops(rawSegments, loopId, isOuter);
  if (mixedDecomp !== null) {
    return {
      isOuter,
      loop: mixedDecomp.loop,
      ...(mixedDecomp.extraHoleLoops.length > 0 ? { extraHoleLoops: mixedDecomp.extraHoleLoops } : {}),
    };
  }

  // Generalize back-and-forth and solitary/bridge slit-bridge splitting to arbitrary-curve loops
  if (rawSegments.length >= 4) {
    const splitSlit = trySplitArbitraryCurveSlitLoop(rawSegments, loopId, isOuter);
    if (splitSlit !== null) {
      return {
        isOuter,
        loop: splitSlit.outerLoop,
        extraHoleLoops: splitSlit.holeLoops,
      };
    }
  }

  const chained = chainSegmentsIntoClosedLoop(rawSegments, loopId);
  if (chained.error !== undefined || chained.ordered.length === 0) {
    unsupportedReasons.push(chained.error ?? `Failed to chain loop "${loopId}"`);
    return { isOuter };
  }

  let finalSegments = chained.ordered;
  let signedArea = computeAnalyticalLoopSignedArea(finalSegments);

  if (Math.abs(signedArea) <= 1e-9) {
    unsupportedReasons.push(`Profile loop "${loopId}" has zero analytical area`);
    return { isOuter };
  }

  // Enforce CCW (signedArea > 0) for outer loops and CW (signedArea < 0) for hole loops.
  const needsReverse = (isOuter && signedArea < 0) || (!isOuter && signedArea > 0);
  if (needsReverse) {
    finalSegments = [...finalSegments].reverse().map(reverseSegment);
    signedArea = -signedArea;
  }

  return {
    isOuter,
    loop: {
      id: loopId,
      segments: finalSegments,
      signedArea,
      boundingBox2D: computeLoopBoundingBox2D(finalSegments),
    },
  };
}

function mapFusionOperation(rawOp: string | undefined): FusionBooleanOperation | null {
  switch (rawOp) {
    case 'NewBodyFeatureOperation':
    case 'NewComponentFeatureOperation':
      return 'newBody';
    case 'JoinFeatureOperation':
      return 'join';
    case 'CutFeatureOperation':
      return 'cut';
    case 'IntersectFeatureOperation':
      return 'intersect';
    default:
      return null;
  }
}

function mapFusionExtentType(rawExtentType: string | undefined): FusionExtentType | null {
  switch (rawExtentType) {
    case 'OneSideFeatureExtentType':
      return 'oneSide';
    case 'SymmetricFeatureExtentType':
      return 'symmetric';
    case 'TwoSidesFeatureExtentType':
      return 'twoSides';
    default:
      return null;
  }
}

function parseExtentDefinition(
  ext: FusionExtentDefinition | undefined,
  label: string,
  unitScaleToMm: number,
  unsupportedReasons: string[],
): { readonly kind: FusionExtentKind; readonly distanceMm: number; readonly taperRad: number } | null {
  if (ext === undefined || typeof ext !== 'object') {
    unsupportedReasons.push(`Missing ${label} extent definition`);
    return null;
  }
  const taperRad = readNumericParam(ext.taper_angle) ?? 0;

  if (ext.type === 'ThroughAllExtentDefinition') {
    return { kind: 'throughAll', distanceMm: 0, taperRad };
  }
  if (
    ext.type === undefined ||
    ext.type === 'DistanceExtentDefinition' ||
    ext.type === 'SymmetricExtentDefinition'
  ) {
    const distRaw = readNumericParam(ext.distance);
    if (distRaw === null) {
      unsupportedReasons.push(`Invalid or missing numeric distance on ${label}`);
      return null;
    }
    return { kind: 'distance', distanceMm: distRaw * unitScaleToMm, taperRad };
  }

  unsupportedReasons.push(`Unsupported extent definition type "${ext.type}" on ${label}`);
  return null;
}

/**
 * Translate a real Autodesk Fusion 360 Gallery Reconstruction (`r1.0.1`) `{ sequence, entities }`
 * JSON design into SJ Cad `SketchPlaneFrame` + `SketchProfileRegion` + `TranslatedFusionExtrudeOp[]`.
 *
 * Strictly honest: any unsupported sequence operation, curve type, extent type, or malformed profile
 * is recorded in `unsupportedReasons` and sets `ok: false` — never silently skipped.
 */
export function translateFusionGalleryDesign(
  designJson: unknown,
  options?: FusionTranslationOptions,
): FusionTranslationResult {
  const unitScaleToMm = options?.unitScaleToMm ?? DEFAULT_UNIT_SCALE_TO_MM;
  const chordTolMm = options?.curveChordTolMm ?? DEFAULT_CURVE_CHORD_TOL_MM;
  const coordPref = options?.coordinateSpace ?? 'auto';
  const defaultSymMode = options?.symmetricDistanceMode ?? 'halfLength';
  const unsupportedReasons: string[] = [];

  if (!Number.isFinite(unitScaleToMm) || unitScaleToMm <= 0) {
    return {
      ok: false,
      ops: [],
      unitScaleToMm: DEFAULT_UNIT_SCALE_TO_MM,
      unsupportedReasons: [`Invalid unitScaleToMm: ${String(unitScaleToMm)}`],
    };
  }

  if (!isFusionGalleryDesignJson(designJson)) {
    return {
      ok: false,
      ops: [],
      unitScaleToMm,
      unsupportedReasons: ['Input JSON does not match Fusion 360 Gallery { sequence, entities } schema'],
    };
  }

  const sortedSequence = designJson.sequence
    .map((item, pos) => ({ item, pos }))
    .sort((a, b) => {
      const idxA = typeof a.item.index === 'number' ? a.item.index : a.pos;
      const idxB = typeof b.item.index === 'number' ? b.item.index : b.pos;
      return idxA !== idxB ? idxA - idxB : a.pos - b.pos;
    });

  const ops: TranslatedFusionExtrudeOp[] = [];

  for (const { item, pos } of sortedSequence) {
    const seqIndex = typeof item.index === 'number' ? item.index : pos;
    const entity = designJson.entities[item.entity];
    if (entity === undefined) {
      unsupportedReasons.push(`Sequence item #${seqIndex} references missing entity "${item.entity}"`);
      continue;
    }

    if (item.type === 'Sketch' || entity.type === 'Sketch') {
      continue;
    }

    if (item.type !== 'ExtrudeFeature' && entity.type !== 'ExtrudeFeature') {
      unsupportedReasons.push(
        `Unsupported Fusion sequence feature type "${item.type}" (entity "${item.entity}")`,
      );
      continue;
    }

    const operation = mapFusionOperation(entity.operation);
    if (operation === null) {
      unsupportedReasons.push(
        `Unsupported ExtrudeFeature operation "${String(entity.operation)}" on "${item.entity}"`,
      );
      continue;
    }

    const extentType = mapFusionExtentType(entity.extent_type);
    if (extentType === null) {
      unsupportedReasons.push(
        `Unsupported ExtrudeFeature extent_type "${String(entity.extent_type)}" on "${item.entity}"`,
      );
      continue;
    }

    // Start extent offset
    let startOffsetMm = 0;
    const startExt = entity.start_extent;
    if (startExt !== undefined && startExt.type !== undefined && startExt.type !== 'ProfilePlaneStartDefinition') {
      if (startExt.type === 'OffsetStartDefinition') {
        const offVal = readNumericParam(startExt.offset);
        if (offVal === null) {
          unsupportedReasons.push(`Missing numeric offset on OffsetStartDefinition for "${item.entity}"`);
          continue;
        }
        startOffsetMm = offVal * unitScaleToMm;
      } else {
        unsupportedReasons.push(
          `Unsupported start_extent type "${startExt.type}" on "${item.entity}"`,
        );
        continue;
      }
    }

    const extOne = parseExtentDefinition(
      entity.extent_one,
      `${item.entity}.extent_one`,
      unitScaleToMm,
      unsupportedReasons,
    );
    if (extOne === null) {
      continue;
    }

    let extTwo: { readonly kind: FusionExtentKind; readonly distanceMm: number; readonly taperRad: number } = {
      kind: 'distance',
      distanceMm: 0,
      taperRad: 0,
    };
    if (extentType === 'twoSides') {
      const parsedTwo = parseExtentDefinition(
        entity.extent_two,
        `${item.entity}.extent_two`,
        unitScaleToMm,
        unsupportedReasons,
      );
      if (parsedTwo === null) {
        continue;
      }
      extTwo = parsedTwo;
    }

    const profileRefs = Array.isArray(entity.profiles) ? entity.profiles : [];
    if (profileRefs.length === 0) {
      unsupportedReasons.push(`ExtrudeFeature "${item.entity}" references no profiles`);
      continue;
    }

    const translatedProfiles: TranslatedFusionProfile[] = [];
    let handednessSign: 1 | -1 = 1;
    let profileFailed = false;

    for (let pIdx = 0; pIdx < profileRefs.length; pIdx += 1) {
      const ref = profileRefs[pIdx]!;
      const sketchEntity = designJson.entities[ref.sketch];
      if (sketchEntity === undefined || sketchEntity.type !== 'Sketch') {
        unsupportedReasons.push(
          `ExtrudeFeature "${item.entity}" references missing Sketch "${ref.sketch}"`,
        );
        profileFailed = true;
        break;
      }

      const resolvedFrame = resolveSketchFrame(sketchEntity.transform, unitScaleToMm);
      if (resolvedFrame === null) {
        unsupportedReasons.push(`Sketch "${ref.sketch}" has degenerate transform basis`);
        profileFailed = true;
        break;
      }
      handednessSign = resolvedFrame.handednessSign;

      const sketchProfiles =
        sketchEntity.profiles !== undefined && !Array.isArray(sketchEntity.profiles)
          ? (sketchEntity.profiles as Readonly<Record<string, FusionSketchProfile>>)
          : null;
      const rawProfile = sketchProfiles?.[ref.profile];
      if (rawProfile === undefined) {
        unsupportedReasons.push(
          `ExtrudeFeature "${item.entity}" references missing profile "${ref.profile}" in sketch "${ref.sketch}"`,
        );
        profileFailed = true;
        break;
      }

      const {
        mode: coordMode,
        worldPlaneOffsetRaw,
        localPlaneOffsetRaw,
        localZSpreadRaw,
      } = detectCoordinateMode(sketchProfiles, rawProfile, resolvedFrame, coordPref);
      let translateResolved: ResolvedSketchFrame = resolvedFrame;
      let translateCoordMode: 'local' | 'world' = coordMode;
      let effectiveFrame: SketchPlaneFrame = resolvedFrame.frame;

      const planeOffsetRaw =
        coordMode === 'world' ? worldPlaneOffsetRaw : localPlaneOffsetRaw * resolvedFrame.handednessSign;
      if (Math.abs(planeOffsetRaw) > 1e-4) {
        effectiveFrame = {
          origin: [
            resolvedFrame.frame.origin[0] +
              resolvedFrame.frame.normal[0] * planeOffsetRaw * unitScaleToMm,
            resolvedFrame.frame.origin[1] +
              resolvedFrame.frame.normal[1] * planeOffsetRaw * unitScaleToMm,
            resolvedFrame.frame.origin[2] +
              resolvedFrame.frame.normal[2] * planeOffsetRaw * unitScaleToMm,
          ],
          xAxis: resolvedFrame.frame.xAxis,
          yAxis: resolvedFrame.frame.yAxis,
          normal: resolvedFrame.frame.normal,
        };
      } else if (coordMode === 'local' && localZSpreadRaw > 1e-4) {
        // Cluster F18-A: Coplanar 3D sketch-local profile whose plane is perpendicular/off-normal
        // relative to sketch XY (`maxResidual <= 1e-4 mm`). Project onto fitted local 3D plane and
        // map that plane cleanly into world space via `sketch.transform` (strictly rejecting non-coplanar loops).
        const { pts: profPts } = collectSketchSamplePointsAndNormals(null, rawProfile);
        const fitted = fitCoplanarPlane3D(profPts);
        if (
          fitted !== null &&
          fitted.maxResidualRaw * unitScaleToMm <= 1e-4 &&
          Math.abs(fitted.normal[2]) <= 1e-3
        ) {
          let localN = fitted.normal;
          const worldOriginRaw = transformLocalPointToWorld(fitted.centroid, resolvedFrame);
          const worldOriginMm = scale3(worldOriginRaw, unitScaleToMm);
          let worldN = normalize3(transformLocalVectorToWorld(localN, resolvedFrame));
          if (worldN !== null) {
            // Refine normal sign using ExtrudeFeature face reference points when available
            if (
              extOne.kind === 'distance' &&
              Math.abs(extOne.distanceMm) > 1e-6 &&
              entity.faces !== undefined &&
              entity.faces !== null &&
              typeof entity.faces === 'object'
            ) {
              const targetSign = Math.sign(extOne.distanceMm * resolvedFrame.handednessSign);
              let posVotes = 0;
              let negVotes = 0;
              for (const meta of Object.values(entity.faces)) {
                if (!isFiniteVec3(meta?.point_on_face)) continue;
                const pMm = scale3(toVec3(meta.point_on_face), unitScaleToMm);
                const proj = dot3(sub3(pMm, worldOriginMm), worldN);
                if (Math.abs(proj) <= Math.abs(extOne.distanceMm) + 1e-2 && Math.abs(proj) > 1e-3) {
                  if (Math.sign(proj) === targetSign) posVotes += 1;
                  else negVotes += 1;
                }
              }
              if (negVotes > posVotes) {
                localN = [-localN[0], -localN[1], -localN[2]];
                worldN = [-worldN[0], -worldN[1], -worldN[2]];
              }
            }
            const localBasis = buildOrthonormalBasisFromNormal(localN);
            if (localBasis !== null) {
              const worldX = normalize3(transformLocalVectorToWorld(localBasis.xAxis, resolvedFrame));
              const worldY = normalize3(transformLocalVectorToWorld(localBasis.yAxis, resolvedFrame));
              if (worldX !== null && worldY !== null) {
                const worldCross = normalize3(cross3(worldX, worldY));
                const rightHandedY: Vec3 =
                  worldCross !== null && dot3(worldCross, worldN) < 0
                    ? [-worldY[0], -worldY[1], -worldY[2]]
                    : worldY;
                const localYForProj: Vec3 =
                  worldCross !== null && dot3(worldCross, worldN) < 0
                    ? [-localBasis.yAxis[0], -localBasis.yAxis[1], -localBasis.yAxis[2]]
                    : localBasis.yAxis;
                effectiveFrame = {
                  origin: worldOriginMm,
                  xAxis: worldX,
                  yAxis: rightHandedY,
                  normal: worldN,
                };
                translateResolved = {
                  frame: {
                    origin: scale3(fitted.centroid, unitScaleToMm),
                    xAxis: localBasis.xAxis,
                    yAxis: localYForProj,
                    normal: localN,
                  },
                  rawOrigin: fitted.centroid,
                  handednessSign: 1,
                };
                translateCoordMode = 'world';
              }
            }
          }
        }
      }
      const rawLoops = rawProfile.loops ?? [];
      if (rawLoops.length === 0) {
        unsupportedReasons.push(`Profile "${ref.profile}" in sketch "${ref.sketch}" has no loops`);
        profileFailed = true;
        break;
      }

      const outerLoops: FusionLoop[] = [];
      const holeLoops: FusionLoop[] = [];

      for (let lIdx = 0; lIdx < rawLoops.length; lIdx += 1) {
        const rawLoop = rawLoops[lIdx]!;
        const loopId = `${ref.sketch}_${ref.profile}_loop_${lIdx}`;
        const translatedLoop = translateProfileLoop(
          rawLoop,
          loopId,
          translateResolved,
          translateCoordMode,
          unitScaleToMm,
          chordTolMm,
          unsupportedReasons,
          rawLoops.length === 1 && rawLoop.is_outer !== false ? rawProfile.properties : undefined,
        );
        if (translatedLoop.loop === undefined) {
          profileFailed = true;
          break;
        }
        if (translatedLoop.isOuter) {
          outerLoops.push(translatedLoop.loop);
        } else {
          holeLoops.push(translatedLoop.loop);
        }
        if (translatedLoop.extraHoleLoops !== undefined) {
          holeLoops.push(...translatedLoop.extraHoleLoops);
        }
      }

      if (profileFailed) {
        break;
      }

      if (outerLoops.length === 0) {
        unsupportedReasons.push(
          `Profile "${ref.profile}" in sketch "${ref.sketch}" has 0 outer loops (expected >= 1)`,
        );
        profileFailed = true;
        break;
      }

      // Support outerLoops.length >= 1: emit one SketchProfileRegion per outer loop,
      // assigning each hole loop to its smallest-area containing outer loop via 2D containment.
      const holesByOuter: FusionLoop[][] = outerLoops.map(() => []);
      if (outerLoops.length === 1) {
        holesByOuter[0]!.push(...holeLoops);
      } else {
        for (const hole of holeLoops) {
          const samplePt = pickLoopSamplePoint2D(hole);
          let bestOuterIdx = -1;
          let bestOuterArea = Number.POSITIVE_INFINITY;
          for (let oi = 0; oi < outerLoops.length; oi += 1) {
            const cand = outerLoops[oi]!;
            if (
              cand.signedArea > Math.abs(hole.signedArea) &&
              isPointInsideLoop2D(samplePt, cand) &&
              cand.signedArea < bestOuterArea
            ) {
              bestOuterArea = cand.signedArea;
              bestOuterIdx = oi;
            }
          }
          if (bestOuterIdx !== -1) {
            holesByOuter[bestOuterIdx]!.push(hole);
          } else {
            // Fallback: assign to outer loop with closest bbox center
            let nearestIdx = 0;
            let nearestDist = Number.POSITIVE_INFINITY;
            for (let oi = 0; oi < outerLoops.length; oi += 1) {
              const ob = outerLoops[oi]!.boundingBox2D;
              const oc: Vec2 = [0.5 * (ob.min[0] + ob.max[0]), 0.5 * (ob.min[1] + ob.max[1])];
              const d = dist2(samplePt, oc);
              if (d < nearestDist) {
                nearestDist = d;
                nearestIdx = oi;
              }
            }
            holesByOuter[nearestIdx]!.push(hole);
          }
        }
      }

      for (let oi = 0; oi < outerLoops.length; oi += 1) {
        const outerLoop = outerLoops[oi]!;
        const assignedHoles = holesByOuter[oi]!;
        const netArea =
          outerLoop.signedArea + assignedHoles.reduce((acc, h) => acc + h.signedArea, 0);
        if (netArea <= 1e-9) {
          unsupportedReasons.push(
            `Profile "${ref.profile}" in sketch "${ref.sketch}" region ${oi} has non-positive net area (${netArea})`,
          );
          profileFailed = true;
          break;
        }

        const region: FusionRegion = {
          id: outerLoops.length === 1 ? `${ref.sketch}_${ref.profile}` : `${ref.sketch}_${ref.profile}_r${oi}`,
          outerLoop,
          holeLoops: assignedHoles,
          area: netArea,
          depth: 0,
        };

        translatedProfiles.push({
          sketchId: ref.sketch,
          profileId: outerLoops.length === 1 ? ref.profile : `${ref.profile}_r${oi}`,
          frame: effectiveFrame,
          region,
        });
      }
      if (profileFailed) {
        break;
      }
    }

    if (profileFailed || translatedProfiles.length === 0) {
      continue;
    }

    const symmetricWholeLength =
      extentType === 'symmetric' &&
      (entity.symmetric_measurement === 'WholeLength' ||
        entity.extent_one?.is_whole_length === true ||
        entity.extent_one?.is_full_length === true ||
        entity.extent_one?.measurement === 'WholeLengthFeatureExtentMeasurement' ||
        entity.extent_one?.measurement === 'WholeLength' ||
        defaultSymMode === 'wholeLength');

    const affectedBodyIds: string[] = Array.isArray(entity.extrude_bodies)
      ? entity.extrude_bodies.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    const resultBodyIds: string[] =
      entity.bodies !== undefined && entity.bodies !== null && typeof entity.bodies === 'object'
        ? Object.entries(entity.bodies)
            .sort(([idA, metaA], [idB, metaB]) => {
              const iA = typeof metaA?.index === 'number' ? metaA.index : Number.POSITIVE_INFINITY;
              const iB = typeof metaB?.index === 'number' ? metaB.index : Number.POSITIVE_INFINITY;
              return iA !== iB ? iA - iB : idA.localeCompare(idB);
            })
            .map(([id]) => id)
        : [];

    const bodyReferencePoints: Record<string, Vec3[]> = {};
    if (
      entity.bodies !== undefined &&
      entity.bodies !== null &&
      typeof entity.bodies === 'object' &&
      entity.faces !== undefined &&
      entity.faces !== null &&
      typeof entity.faces === 'object'
    ) {
      for (const [bodyId, meta] of Object.entries(entity.bodies)) {
        if (!Array.isArray(meta?.faces) || meta.faces.length === 0) continue;
        const pts: Vec3[] = [];
        for (const faceId of meta.faces) {
          const pof = entity.faces[faceId]?.point_on_face;
          if (isFiniteVec3(pof)) {
            pts.push([pof.x * unitScaleToMm, pof.y * unitScaleToMm, pof.z * unitScaleToMm]);
          }
        }
        if (pts.length > 0) {
          bodyReferencePoints[bodyId] = pts;
        }
      }
    }

    ops.push({
      index: seqIndex,
      entityId: item.entity,
      profiles: translatedProfiles,
      operation,
      extentType,
      extentOneKind: extOne.kind,
      extentTwoKind: extTwo.kind,
      distanceOneMm: extOne.distanceMm * handednessSign,
      distanceTwoMm: extTwo.distanceMm * handednessSign,
      symmetricWholeLength,
      taperOneRad: extOne.taperRad,
      taperTwoRad: extTwo.taperRad,
      startOffsetMm: startOffsetMm * handednessSign,
      affectedBodyIds,
      resultBodyIds,
      ...(Object.keys(bodyReferencePoints).length > 0 ? { bodyReferencePoints } : {}),
    });
  }

  if (ops.length === 0 && unsupportedReasons.length === 0) {
    unsupportedReasons.push('Fusion design sequence contains zero ExtrudeFeature operations');
  }

  return {
    ok: unsupportedReasons.length === 0 && ops.length > 0,
    ops,
    unitScaleToMm,
    unsupportedReasons,
  };
}
