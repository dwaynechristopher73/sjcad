import type { Vec3 } from '../port/brep-kernel.js';
import type {
  SketchProfileLoop,
  SketchProfileRegion,
  SketchProfileSegment,
} from '../sketch/profile-extractor.js';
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

export interface FusionSketchProfile {
  readonly loops?: readonly FusionProfileLoop[] | undefined;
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
  readonly region: SketchProfileRegion;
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
const ZERO_LENGTH_TOL_MM = 1e-7;
const MAX_NURBS_SUBDIV_DEPTH = 8;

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

function collectProfileSamplePoints(profile: FusionSketchProfile): Vec3[] {
  const pts: Vec3[] = [];
  for (const loop of profile.loops ?? []) {
    for (const curve of loop.profile_curves ?? []) {
      if (isFiniteVec3(curve.start_point)) pts.push(toVec3(curve.start_point));
      if (isFiniteVec3(curve.end_point)) pts.push(toVec3(curve.end_point));
      if (isFiniteVec3(curve.center_point)) pts.push(toVec3(curve.center_point));
      if (Array.isArray(curve.control_points)) {
        for (const cp of curve.control_points) {
          if (isFiniteVec3(cp)) pts.push(toVec3(cp));
        }
      }
    }
  }
  return pts;
}

function detectCoordinateMode(
  profile: FusionSketchProfile,
  resolved: ResolvedSketchFrame,
  preference: 'auto' | 'local' | 'world',
): 'local' | 'world' {
  if (preference === 'local' || preference === 'world') {
    return preference;
  }
  const pts = collectProfileSamplePoints(profile);
  if (pts.length === 0) {
    return 'local';
  }
  let maxAbsZ = 0;
  let maxPlaneDist = 0;
  for (const pt of pts) {
    const az = Math.abs(pt[2]);
    if (az > maxAbsZ) maxAbsZ = az;
    const planeDist = Math.abs(dot3(sub3(pt, resolved.rawOrigin), resolved.frame.normal));
    if (planeDist > maxPlaneDist) maxPlaneDist = planeDist;
  }
  if (maxAbsZ <= 1e-5) {
    return 'local';
  }
  if (maxPlaneDist <= 1e-4) {
    return 'world';
  }
  return 'local';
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

function discretizeEllipseCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  chordTolMm: number,
  sourceEntityId: string,
): { readonly segments: readonly SketchProfileSegment[]; readonly error?: string } {
  if (!isFiniteVec3(curve.center_point)) {
    return { segments: [], error: `Ellipse3D "${sourceEntityId}" missing center_point` };
  }
  const rawMajorR = curve.major_radius ?? curve.major_axis_radius ?? 0;
  const rawMinorR = curve.minor_radius ?? curve.minor_axis_radius ?? 0;
  const majorR = rawMajorR * unitScaleToMm;
  const minorR = rawMinorR * unitScaleToMm;
  if (!Number.isFinite(majorR) || !Number.isFinite(minorR) || majorR <= ZERO_LENGTH_TOL_MM || minorR <= ZERO_LENGTH_TOL_MM) {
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
  const ux = majorRaw[0] / majorLen;
  const uy = majorRaw[1] / majorLen;
  const normalSign = getNormalDotZ(curve.normal, resolved, coordMode) >= 0 ? 1 : -1;
  const vx = -uy * normalSign;
  const vy = ux * normalSign;

  const evalEllipse = (theta: number): Vec2 =>
    cleanVec2(
      center[0] + majorR * Math.cos(theta) * ux + minorR * Math.sin(theta) * vx,
      center[1] + majorR * Math.cos(theta) * uy + minorR * Math.sin(theta) * vy,
    );

  let startAngle = 0;
  let endAngle = TWO_PI;
  if (
    typeof curve.start_angle === 'number' &&
    typeof curve.end_angle === 'number' &&
    Number.isFinite(curve.start_angle) &&
    Number.isFinite(curve.end_angle) &&
    Math.abs(curve.end_angle - curve.start_angle) > 1e-9
  ) {
    startAngle = curve.start_angle;
    endAngle = curve.end_angle;
  } else if (isFiniteVec3(curve.start_point) && isFiniteVec3(curve.end_point)) {
    const sp = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
    const ep = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
    if (dist2(sp, ep) > ZERO_LENGTH_TOL_MM) {
      const toParam = (p: Vec2): number => {
        const rx = p[0] - center[0];
        const ry = p[1] - center[1];
        const lx = (rx * ux + ry * uy) / majorR;
        const ly = (rx * vx + ry * vy) / minorR;
        return Math.atan2(ly, lx);
      };
      startAngle = toParam(sp);
      endAngle = toParam(ep);
      if (endAngle <= startAngle) {
        endAngle += TWO_PI;
      }
    }
  }

  const sweep = endAngle - startAngle;
  const maxR = Math.max(majorR, minorR);
  const ratio = Math.max(0, Math.min(1, 1 - chordTolMm / maxR));
  const maxStepAngle = ratio < 1 ? 2 * Math.acos(ratio) : 0.1;
  const rawSteps = Math.ceil(Math.abs(sweep) / Math.max(1e-4, maxStepAngle));
  const steps = Math.max(16, Math.min(2048, rawSteps));

  const segments: SketchProfileSegment[] = [];
  let prev = evalEllipse(startAngle);
  for (let i = 1; i <= steps; i += 1) {
    const t = i === steps ? endAngle : startAngle + (sweep * i) / steps;
    const next = i === steps && Math.abs(Math.abs(sweep) - TWO_PI) <= 1e-9
      ? evalEllipse(startAngle)
      : evalEllipse(t);
    if (dist2(prev, next) > ZERO_LENGTH_TOL_MM) {
      segments.push({
        kind: 'line',
        sourceEntityId: `${sourceEntityId}_e${i}`,
        start: prev,
        end: next,
      });
      prev = next;
    }
  }

  return { segments };
}

function discretizeNurbsCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  chordTolMm: number,
  sourceEntityId: string,
): { readonly segments: readonly SketchProfileSegment[]; readonly error?: string } {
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
    weights = curve.weights;
  }

  const uMin = knots[degree]!;
  const uMax = knots[n]!;
  if (!(uMax > uMin)) {
    return { segments: [], error: `NurbsCurve3D "${sourceEntityId}" has degenerate parameter domain` };
  }

  // Collect unique knot spans inside [uMin, uMax]
  const uniqueKnots: number[] = [uMin];
  for (let i = degree + 1; i <= n; i += 1) {
    const kv = knots[i]!;
    if (kv > uniqueKnots[uniqueKnots.length - 1]! + 1e-12 && kv <= uMax + 1e-12) {
      uniqueKnots.push(Math.min(kv, uMax));
    }
  }
  if (uniqueKnots[uniqueKnots.length - 1]! < uMax - 1e-12) {
    uniqueKnots.push(uMax);
  }

  const sampledPoints: Vec2[] = [evaluateNurbs2D(degree, controlPoints, knots, weights, uMin)];

  const subdivide = (u0: number, p0: Vec2, u1: number, p1: Vec2, depth: number): void => {
    const um = 0.5 * (u0 + u1);
    const pm = evaluateNurbs2D(degree, controlPoints, knots, weights, um);
    const q1 = evaluateNurbs2D(degree, controlPoints, knots, weights, 0.25 * u0 + 0.75 * u1);
    const q3 = evaluateNurbs2D(degree, controlPoints, knots, weights, 0.75 * u0 + 0.25 * u1);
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
    const pb = evaluateNurbs2D(degree, controlPoints, knots, weights, ub);
    subdivide(ua, pa, ub, pb, 0);
  }

  // Snap start/end exactly to start_point/end_point when provided and within tolerance
  if (isFiniteVec3(curve.start_point)) {
    const sp = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
    if (dist2(sampledPoints[0]!, sp) <= LOOP_CONNECT_TOL_MM) {
      sampledPoints[0] = sp;
    }
  }
  if (isFiniteVec3(curve.end_point)) {
    const ep = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
    if (dist2(sampledPoints[sampledPoints.length - 1]!, ep) <= LOOP_CONNECT_TOL_MM) {
      sampledPoints[sampledPoints.length - 1] = ep;
    }
  }

  const segments: SketchProfileSegment[] = [];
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

  return { segments };
}

function translateArcCurve(
  curve: FusionProfileCurve,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  isOuter: boolean,
  sourceEntityId: string,
): { readonly segment?: SketchProfileSegment; readonly error?: string } {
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
        const matchesDirect =
          dist2(pStartEval, start) <= evalTol && dist2(pEndEval, end) <= evalTol;
        const matchesReversed =
          dist2(pStartEval, end) <= evalTol && dist2(pEndEval, start) <= evalTol;

        if (matchesDirect || matchesReversed) {
          const normalDotZ = getNormalDotZ(curve.normal, resolved, coordMode);
          const ccwDir = (rawDelta >= 0 ? 1 : -1) * (normalDotZ >= 0 ? 1 : -1) * (matchesReversed ? -1 : 1);
          const absSweep = Math.abs(rawDelta);
          if (absSweep >= TWO_PI - 1e-6) {
            return {
              segment: { kind: 'circle', sourceEntityId, center, radius, ccw: isOuter },
            };
          }
          sweepAngle = ccwDir >= 0 ? (ccwSweep > 1e-9 ? ccwSweep : absSweep) : (cwSweep < -1e-9 ? cwSweep : -absSweep);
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

function reverseSegment(seg: SketchProfileSegment): SketchProfileSegment {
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

function segmentStart(seg: SketchProfileSegment): Vec2 | null {
  return seg.kind === 'circle' ? null : seg.start;
}

function segmentEnd(seg: SketchProfileSegment): Vec2 | null {
  return seg.kind === 'circle' ? null : seg.end;
}

/**
 * Chain open segments (`line`/`arc`) into a single continuous head-to-tail closed loop,
 * orienting individual reversed segments cleanly when needed.
 */
function chainSegmentsIntoClosedLoop(
  segments: readonly SketchProfileSegment[],
): { readonly ordered: readonly SketchProfileSegment[]; readonly error?: string } {
  if (segments.length === 0) {
    return { ordered: [], error: 'Empty profile loop' };
  }
  if (segments.length === 1 && segments[0]!.kind === 'circle') {
    return { ordered: segments };
  }
  if (segments.some((s) => s.kind === 'circle')) {
    return { ordered: [], error: 'Circle segment mixed with open curve segments in one loop' };
  }

  const remaining = [...segments];
  const ordered: SketchProfileSegment[] = [remaining.shift()!];

  // If the first segment needs to be flipped to connect to the second segment, check after chaining or upfront
  if (remaining.length > 0) {
    const first = ordered[0]!;
    const fStart = segmentStart(first)!;
    const fEnd = segmentEnd(first)!;
    const endMatchesAny = remaining.some(
      (s) => dist2(fEnd, segmentStart(s)!) <= LOOP_CONNECT_TOL_MM || dist2(fEnd, segmentEnd(s)!) <= LOOP_CONNECT_TOL_MM,
    );
    const startMatchesAny = remaining.some(
      (s) => dist2(fStart, segmentStart(s)!) <= LOOP_CONNECT_TOL_MM || dist2(fStart, segmentEnd(s)!) <= LOOP_CONNECT_TOL_MM,
    );
    if (!endMatchesAny && startMatchesAny) {
      ordered[0] = reverseSegment(first);
    }
  }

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

    if (bestIdx === -1 || bestDist > LOOP_CONNECT_TOL_MM) {
      return {
        ordered: [],
        error: `Profile loop gap ${bestDist.toExponential(2)} mm exceeds ${LOOP_CONNECT_TOL_MM} mm tolerance`,
      };
    }

    const picked = remaining.splice(bestIdx, 1)[0]!;
    ordered.push(bestReverse ? reverseSegment(picked) : picked);
  }

  const loopStart = segmentStart(ordered[0]!)!;
  const loopEnd = segmentEnd(ordered[ordered.length - 1]!)!;
  const closureDist = dist2(loopStart, loopEnd);
  if (closureDist > LOOP_CONNECT_TOL_MM) {
    return {
      ordered: [],
      error: `Profile loop is open by ${closureDist.toExponential(2)} mm`,
    };
  }

  return { ordered };
}

/**
 * Exact analytical signed area of a closed 2D loop using Green's theorem:
 *   - Lines: `0.5 * (x0*y1 - x1*y0)`
 *   - Arcs: chord term `0.5 * (x0*y1 - x1*y0)` + exact circular segment `0.5 * r^2 * (sweep - sin(sweep))`
 *   - Circles: `ccw ? +π*r^2 : -π*r^2`
 */
export function computeAnalyticalLoopSignedArea(segments: readonly SketchProfileSegment[]): number {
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

function computeLoopBoundingBox2D(segments: readonly SketchProfileSegment[]): {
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

function translateProfileLoop(
  loop: FusionProfileLoop,
  loopId: string,
  resolved: ResolvedSketchFrame,
  coordMode: 'local' | 'world',
  unitScaleToMm: number,
  chordTolMm: number,
  unsupportedReasons: string[],
): {
  readonly loop?: SketchProfileLoop;
  readonly extraHoleLoops?: readonly SketchProfileLoop[];
  readonly isOuter: boolean;
} {
  const isOuter = loop.is_outer !== false;
  const curves = loop.profile_curves;
  if (!Array.isArray(curves) || curves.length === 0) {
    unsupportedReasons.push(`Profile loop "${loopId}" has no profile_curves`);
    return { isOuter };
  }

  const rawSegments: SketchProfileSegment[] = [];
  for (let i = 0; i < curves.length; i += 1) {
    const curve = curves[i]!;
    const sourceId = curve.curve ?? `${loopId}_c${i}`;

    if (curve.type === 'Line3D') {
      if (!isFiniteVec3(curve.start_point) || !isFiniteVec3(curve.end_point)) {
        unsupportedReasons.push(`Line3D "${sourceId}" missing start_point or end_point`);
        return { isOuter };
      }
      const start = projectPointTo2dMm(toVec3(curve.start_point), resolved, coordMode, unitScaleToMm);
      const end = projectPointTo2dMm(toVec3(curve.end_point), resolved, coordMode, unitScaleToMm);
      if (dist2(start, end) > ZERO_LENGTH_TOL_MM) {
        rawSegments.push({ kind: 'line', sourceEntityId: sourceId, start, end });
      }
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
      rawSegments.push({
        kind: 'circle',
        sourceEntityId: sourceId,
        center,
        radius,
        ccw: isOuter,
      });
    } else if (curve.type === 'Arc3D') {
      const arcRes = translateArcCurve(curve, resolved, coordMode, unitScaleToMm, isOuter, sourceId);
      if (arcRes.error !== undefined || arcRes.segment === undefined) {
        unsupportedReasons.push(arcRes.error ?? `Arc3D "${sourceId}" failed to translate`);
        return { isOuter };
      }
      rawSegments.push(arcRes.segment);
    } else if (curve.type === 'Ellipse3D' || curve.type === 'EllipticalArc3D') {
      const ellRes = discretizeEllipseCurve(
        curve,
        resolved,
        coordMode,
        unitScaleToMm,
        chordTolMm,
        sourceId,
      );
      if (ellRes.error !== undefined || ellRes.segments.length === 0) {
        unsupportedReasons.push(ellRes.error ?? `Ellipse3D "${sourceId}" failed to discretize`);
        return { isOuter };
      }
      rawSegments.push(...ellRes.segments);
    } else if (curve.type === 'NurbsCurve3D') {
      const nurbsRes = discretizeNurbsCurve(
        curve,
        resolved,
        coordMode,
        unitScaleToMm,
        chordTolMm,
        sourceId,
      );
      if (nurbsRes.error !== undefined || nurbsRes.segments.length === 0) {
        unsupportedReasons.push(nurbsRes.error ?? `NurbsCurve3D "${sourceId}" failed to discretize`);
        return { isOuter };
      }
      rawSegments.push(...nurbsRes.segments);
    } else {
      unsupportedReasons.push(`Unsupported Fusion profile curve type "${String(curve.type)}" in "${loopId}"`);
      return { isOuter };
    }
  }

  // Fusion 360 represents annular ring profiles cut by a radial slit line as a single loop
  // containing 2 nested Circle3D curves plus slit Line3D connector(s). Decompose into exact
  // CCW outer circle + CW inner hole circle.
  const circleSegs = rawSegments.filter((s) => s.kind === 'circle');
  const nonCircleSegs = rawSegments.filter((s) => s.kind !== 'circle');
  if (
    isOuter &&
    circleSegs.length === 2 &&
    nonCircleSegs.length >= 1 &&
    nonCircleSegs.every((s) => s.kind === 'line')
  ) {
    const sortedCircles = [...circleSegs].sort((a, b) => b.radius - a.radius);
    const outerCircle = sortedCircles[0]!;
    const innerCircle = sortedCircles[1]!;
    const centerDist = dist2(outerCircle.center, innerCircle.center);
    if (centerDist + innerCircle.radius < outerCircle.radius - ZERO_LENGTH_TOL_MM) {
      const outerSeg: SketchProfileSegment = { ...outerCircle, ccw: true };
      const innerSeg: SketchProfileSegment = { ...innerCircle, ccw: false };
      return {
        isOuter: true,
        loop: {
          id: loopId,
          segments: [outerSeg],
          signedArea: Math.PI * outerSeg.radius * outerSeg.radius,
          boundingBox2D: computeLoopBoundingBox2D([outerSeg]),
        },
        extraHoleLoops: [
          {
            id: `${loopId}_annular_hole`,
            segments: [innerSeg],
            signedArea: -Math.PI * innerSeg.radius * innerSeg.radius,
            boundingBox2D: computeLoopBoundingBox2D([innerSeg]),
          },
        ],
      };
    }
  }

  const chained = chainSegmentsIntoClosedLoop(rawSegments);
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

      const coordMode = detectCoordinateMode(rawProfile, resolvedFrame, coordPref);
      const rawLoops = rawProfile.loops ?? [];
      if (rawLoops.length === 0) {
        unsupportedReasons.push(`Profile "${ref.profile}" in sketch "${ref.sketch}" has no loops`);
        profileFailed = true;
        break;
      }

      const outerLoops: SketchProfileLoop[] = [];
      const holeLoops: SketchProfileLoop[] = [];

      for (let lIdx = 0; lIdx < rawLoops.length; lIdx += 1) {
        const rawLoop = rawLoops[lIdx]!;
        const loopId = `${ref.sketch}_${ref.profile}_loop_${lIdx}`;
        const translatedLoop = translateProfileLoop(
          rawLoop,
          loopId,
          resolvedFrame,
          coordMode,
          unitScaleToMm,
          chordTolMm,
          unsupportedReasons,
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

      if (outerLoops.length !== 1) {
        unsupportedReasons.push(
          `Profile "${ref.profile}" in sketch "${ref.sketch}" has ${outerLoops.length} outer loops (expected 1)`,
        );
        profileFailed = true;
        break;
      }

      const outerLoop = outerLoops[0]!;
      const netArea =
        outerLoop.signedArea + holeLoops.reduce((acc, h) => acc + h.signedArea, 0);
      if (netArea <= 1e-9) {
        unsupportedReasons.push(
          `Profile "${ref.profile}" in sketch "${ref.sketch}" has non-positive net area (${netArea})`,
        );
        profileFailed = true;
        break;
      }

      const region: SketchProfileRegion = {
        id: `${ref.sketch}_${ref.profile}`,
        outerLoop,
        holeLoops,
        area: netArea,
        depth: 0,
      };

      translatedProfiles.push({
        sketchId: ref.sketch,
        profileId: ref.profile,
        frame: resolvedFrame.frame,
        region,
      });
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
