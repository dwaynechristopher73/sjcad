import type { AffineMatrix3x4, BoundingBox, Vec3 } from '@sjcad/kernel';
import { flattenAssemblyInstances } from './assembly-dag.js';
import type {
  AssemblyDocument,
  FlattenedPartInstance,
  PartDefinitionId,
} from './assembly-schema.js';

/** Schema version for canonical parametric assembly exploded view specifications. */
export const EXPLODED_VIEW_SCHEMA_VERSION = '1.0.0' as const;

/** Hard upper bound on single-step exploded displacement magnitude in canonical mm. */
export const MAX_EXPLODE_STEP_DISTANCE_MM = 5000;

const RADIAL_AXIS_EPSILON = 1e-9;
const DEFAULT_SPREAD_FACTOR = 0.35;
const MAX_SPREAD_FACTOR = 5;
const FALLBACK_DIAGONAL_MM = 10;

/** Direction mode for a single parametric explosion step. */
export type ExplodedViewStepMode = 'linear' | 'radial';

/** Heuristic strategy for deterministic auto-exploded view generation. */
export type AutoExplodeStrategy = 'auto' | 'axial-z' | 'radial';

/** Single parametric displacement step within an `ExplodedViewSpecV1`. */
export interface ExplodedViewStepV1 {
  readonly id: string;
  readonly label: string;
  /** Target leaf `pathKey`s (e.g. `'root/sub/inst'`) moved in this step. */
  readonly targetPathKeys: readonly string[];
  readonly mode: ExplodedViewStepMode;
  /** Direction vector in world mm for `'linear'`, or radial axis normal for `'radial'`. */
  readonly axis: Vec3;
  /** Displacement magnitude in canonical mm (`>= 0`, `<= 5000`). */
  readonly distanceMm: number;
  /** Optional radial origin in world mm (defaults to assembly centroid). */
  readonly radialOriginMm?: Vec3 | undefined;
}

/** Non-destructive parametric exploded view overlay specification (canonical mm). */
export interface ExplodedViewSpecV1 {
  readonly schemaVersion: typeof EXPLODED_VIEW_SCHEMA_VERSION;
  readonly id: string;
  readonly name: string;
  /** Normalized playback factor `t in [0, 1]` (`0` = canonical collapsed, `1` = full explosion). */
  readonly factor: number;
  /** When true, pack canonical-to-exploded centroid trace segments into `Float32Array`. */
  readonly showTraceLines: boolean;
  readonly steps: readonly ExplodedViewStepV1[];
}

/** Evaluated display pose for a single flattened leaf instance (strictly non-destructive). */
export interface ExplodedInstancePose {
  readonly pathKey: string;
  readonly canonicalMatrix3x4: AffineMatrix3x4;
  readonly explodedMatrix3x4: AffineMatrix3x4;
  readonly deltaTranslationMm: Vec3;
  readonly traceStartMm: Vec3;
  readonly traceEndMm: Vec3;
}

/** Complete evaluated exploded view output for GPU instanced matrix updates and trace lines. */
export interface EvaluatedExplodedView {
  readonly factor: number;
  readonly poses: readonly ExplodedInstancePose[];
  /** Packed `[x0,y0,z0, x1,y1,z1, ...]` canonical->exploded centroid segments (`6 * movedCount`). */
  readonly traceSegmentsMm: Float32Array;
  readonly maxDisplacementMm: number;
}

/** Options controlling deterministic automatic exploded view generation. */
export interface AutoExplodeOptions {
  /** Spacing factor applied to assembly bounding-box diagonal (default `0.35`, in `(0, 5]`). */
  readonly spreadFactor?: number | undefined;
  /** Keep grounded leaf instances anchored at `[0, 0, 0]` (default `true`). */
  readonly anchorGrounded?: boolean | undefined;
  /** Explosion layout strategy: `'auto'` (default), `'axial-z'`, or `'radial'`. */
  readonly strategy?: AutoExplodeStrategy | undefined;
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function compareCodePoints(a: string, b: string): number {
  return a < b ? -1 : 1;
}

function assertFiniteVec3(vec: unknown, label: string): Vec3 {
  if (!Array.isArray(vec) || vec.length !== 3) {
    throw new RangeError(`${label} must be a 3-element vector.`);
  }
  const x = vec[0] as unknown;
  const y = vec[1] as unknown;
  const z = vec[2] as unknown;
  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    typeof z !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(z)
  ) {
    throw new RangeError(`${label} must contain 3 finite numbers.`);
  }
  return [normalizeZero(x), normalizeZero(y), normalizeZero(z)];
}

function lookupPartBounds(
  partBounds: Readonly<Record<PartDefinitionId, BoundingBox>> | undefined,
  partDefinitionId: PartDefinitionId,
): BoundingBox | undefined {
  if (partBounds === undefined) {
    return undefined;
  }
  return Object.prototype.hasOwnProperty.call(partBounds, partDefinitionId)
    ? partBounds[partDefinitionId]
    : undefined;
}

function computeWorldCentroid(
  instance: FlattenedPartInstance,
  partBounds: Readonly<Record<PartDefinitionId, BoundingBox>> | undefined,
): Vec3 {
  const m = instance.worldMatrix3x4;
  const box = lookupPartBounds(partBounds, instance.partDefinitionId);
  if (box === undefined) {
    return [m[3], m[7], m[11]];
  }
  const lx = 0.5 * (box.min[0] + box.max[0]);
  const ly = 0.5 * (box.min[1] + box.max[1]);
  const lz = 0.5 * (box.min[2] + box.max[2]);
  return [
    m[0] * lx + m[1] * ly + m[2] * lz + m[3],
    m[4] * lx + m[5] * ly + m[6] * lz + m[7],
    m[8] * lx + m[9] * ly + m[10] * lz + m[11],
  ];
}

function computeWorldHalfExtents(
  instance: FlattenedPartInstance,
  partBounds: Readonly<Record<PartDefinitionId, BoundingBox>> | undefined,
): Vec3 {
  const box = lookupPartBounds(partBounds, instance.partDefinitionId);
  if (box === undefined) {
    return [0, 0, 0];
  }
  const m = instance.worldMatrix3x4;
  const hx = 0.5 * Math.abs(box.max[0] - box.min[0]);
  const hy = 0.5 * Math.abs(box.max[1] - box.min[1]);
  const hz = 0.5 * Math.abs(box.max[2] - box.min[2]);
  return [
    Math.abs(m[0]) * hx + Math.abs(m[1]) * hy + Math.abs(m[2]) * hz,
    Math.abs(m[4]) * hx + Math.abs(m[5]) * hy + Math.abs(m[6]) * hz,
    Math.abs(m[8]) * hx + Math.abs(m[9]) * hy + Math.abs(m[10]) * hz,
  ];
}

function copyAffineMatrix3x4(m: AffineMatrix3x4): AffineMatrix3x4 {
  return [
    m[0],
    m[1],
    m[2],
    m[3],
    m[4],
    m[5],
    m[6],
    m[7],
    m[8],
    m[9],
    m[10],
    m[11],
  ];
}

/**
 * Validate an `ExplodedViewSpecV1`, throwing a structured `RangeError` on any invalid
 * schema version, factor, identifier, duplicate step ID, distance, axis, radial origin,
 * or target path list.
 */
export function validateExplodedViewSpec(spec: ExplodedViewSpecV1): void {
  if (!isPlainRecord(spec)) {
    throw new RangeError('ExplodedViewSpecV1 must be an object.');
  }
  if (spec.schemaVersion !== EXPLODED_VIEW_SCHEMA_VERSION) {
    throw new RangeError(
      `Unsupported ExplodedViewSpecV1 schemaVersion "${String(spec.schemaVersion)}"; expected "${EXPLODED_VIEW_SCHEMA_VERSION}".`,
    );
  }
  if (typeof spec.id !== 'string' || spec.id.trim().length === 0) {
    throw new RangeError('ExplodedViewSpecV1.id must be a non-empty string.');
  }
  if (typeof spec.name !== 'string' || spec.name.trim().length === 0) {
    throw new RangeError('ExplodedViewSpecV1.name must be a non-empty string.');
  }
  if (
    typeof spec.factor !== 'number' ||
    !Number.isFinite(spec.factor) ||
    spec.factor < 0 ||
    spec.factor > 1
  ) {
    throw new RangeError(
      `ExplodedViewSpecV1.factor must be finite in [0, 1]; received ${String(spec.factor)}.`,
    );
  }
  if (typeof spec.showTraceLines !== 'boolean') {
    throw new RangeError('ExplodedViewSpecV1.showTraceLines must be a boolean.');
  }
  if (!Array.isArray(spec.steps)) {
    throw new RangeError('ExplodedViewSpecV1.steps must be an array.');
  }

  const seenStepIds = new Set<string>();
  for (let i = 0; i < spec.steps.length; i += 1) {
    const step = spec.steps[i] as unknown;
    const prefix = `steps[${String(i)}]`;
    if (!isPlainRecord(step)) {
      throw new RangeError(`${prefix} must be an object.`);
    }
    const stepId = step['id'];
    if (typeof stepId !== 'string' || stepId.trim().length === 0) {
      throw new RangeError(`${prefix}.id must be a non-empty string.`);
    }
    if (seenStepIds.has(stepId)) {
      throw new RangeError(`Duplicate ExplodedViewStepV1 id "${stepId}".`);
    }
    seenStepIds.add(stepId);

    const label = step['label'];
    if (typeof label !== 'string' || label.trim().length === 0) {
      throw new RangeError(`${prefix}.label must be a non-empty string.`);
    }

    const mode = step['mode'];
    if (mode !== 'linear' && mode !== 'radial') {
      throw new RangeError(
        `${prefix}.mode must be "linear" or "radial"; received "${String(mode)}".`,
      );
    }

    const targetPathKeys = step['targetPathKeys'];
    if (!Array.isArray(targetPathKeys) || targetPathKeys.length === 0) {
      throw new RangeError(`${prefix}.targetPathKeys must be a non-empty array.`);
    }
    for (let j = 0; j < targetPathKeys.length; j += 1) {
      const pk = targetPathKeys[j] as unknown;
      if (typeof pk !== 'string' || pk.trim().length === 0) {
        throw new RangeError(
          `${prefix}.targetPathKeys[${String(j)}] must be a non-empty string.`,
        );
      }
    }

    const distanceMm = step['distanceMm'];
    if (
      typeof distanceMm !== 'number' ||
      !Number.isFinite(distanceMm) ||
      distanceMm < 0 ||
      distanceMm > MAX_EXPLODE_STEP_DISTANCE_MM
    ) {
      throw new RangeError(
        `${prefix}.distanceMm must be finite in [0, ${String(MAX_EXPLODE_STEP_DISTANCE_MM)}]; received ${String(distanceMm)}.`,
      );
    }

    const axis = assertFiniteVec3(step['axis'], `${prefix}.axis`);
    const axisNorm = Math.hypot(axis[0], axis[1], axis[2]);
    if (axisNorm <= RADIAL_AXIS_EPSILON) {
      throw new RangeError(`${prefix}.axis must have non-zero length.`);
    }

    if (step['radialOriginMm'] !== undefined) {
      assertFiniteVec3(step['radialOriginMm'], `${prefix}.radialOriginMm`);
    }
  }
}

interface PositionedLeaf {
  readonly instance: FlattenedPartInstance;
  readonly centroid: Vec3;
}

/**
 * Deterministically generate an `ExplodedViewSpecV1` over the visible active leaves of
 * `doc` without mutating `doc`. Supports `'axial-z'`, `'radial'`, and `'auto'` strategies
 * with optional grounding anchor and deterministic `pathKey` tie-breaking.
 */
export function generateAutoExplodedView(
  doc: AssemblyDocument,
  partBounds?: Readonly<Record<PartDefinitionId, BoundingBox>>,
  options?: AutoExplodeOptions,
): ExplodedViewSpecV1 {
  const spreadFactor = options?.spreadFactor ?? DEFAULT_SPREAD_FACTOR;
  if (
    typeof spreadFactor !== 'number' ||
    !Number.isFinite(spreadFactor) ||
    spreadFactor <= 0 ||
    spreadFactor > MAX_SPREAD_FACTOR
  ) {
    throw new RangeError(
      `AutoExplodeOptions.spreadFactor must be finite in (0, ${String(MAX_SPREAD_FACTOR)}]; received ${String(spreadFactor)}.`,
    );
  }
  const anchorGrounded = options?.anchorGrounded ?? true;
  const strategy: AutoExplodeStrategy = options?.strategy ?? 'auto';
  if (strategy !== 'auto' && strategy !== 'axial-z' && strategy !== 'radial') {
    throw new RangeError(
      `AutoExplodeOptions.strategy must be "auto", "axial-z", or "radial"; received "${String(strategy)}".`,
    );
  }

  const visibleInstances = flattenAssemblyInstances(doc, { includeHidden: false });
  if (visibleInstances.length <= 1) {
    return {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: `auto-${strategy}`,
      name: `Auto Explode (${strategy})`,
      factor: 1,
      showTraceLines: true,
      steps: [],
    };
  }

  const leaves: PositionedLeaf[] = [];
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  let minCx = Infinity;
  let maxCx = -Infinity;
  let minCy = Infinity;
  let maxCy = -Infinity;
  let minCz = Infinity;
  let maxCz = -Infinity;
  let minBx = Infinity;
  let maxBx = -Infinity;
  let minBy = Infinity;
  let maxBy = -Infinity;
  let minBz = Infinity;
  let maxBz = -Infinity;

  let groundedSumX = 0;
  let groundedSumY = 0;
  let groundedSumZ = 0;
  let groundedCount = 0;

  for (const instance of visibleInstances) {
    const c = computeWorldCentroid(instance, partBounds);
    const h = computeWorldHalfExtents(instance, partBounds);
    leaves.push({ instance, centroid: c });

    sumX += c[0];
    sumY += c[1];
    sumZ += c[2];

    if (c[0] < minCx) minCx = c[0];
    if (c[0] > maxCx) maxCx = c[0];
    if (c[1] < minCy) minCy = c[1];
    if (c[1] > maxCy) maxCy = c[1];
    if (c[2] < minCz) minCz = c[2];
    if (c[2] > maxCz) maxCz = c[2];

    if (c[0] - h[0] < minBx) minBx = c[0] - h[0];
    if (c[0] + h[0] > maxBx) maxBx = c[0] + h[0];
    if (c[1] - h[1] < minBy) minBy = c[1] - h[1];
    if (c[1] + h[1] > maxBy) maxBy = c[1] + h[1];
    if (c[2] - h[2] < minBz) minBz = c[2] - h[2];
    if (c[2] + h[2] > maxBz) maxBz = c[2] + h[2];

    if (instance.grounded) {
      groundedSumX += c[0];
      groundedSumY += c[1];
      groundedSumZ += c[2];
      groundedCount += 1;
    }
  }

  const invCount = 1 / leaves.length;
  const assemblyCenter: Vec3 = [
    normalizeZero(sumX * invCount),
    normalizeZero(sumY * invCount),
    normalizeZero(sumZ * invCount),
  ];

  const anchorOrigin: Vec3 =
    anchorGrounded && groundedCount > 0
      ? [
          normalizeZero(groundedSumX / groundedCount),
          normalizeZero(groundedSumY / groundedCount),
          normalizeZero(groundedSumZ / groundedCount),
        ]
      : assemblyCenter;

  const spanX = maxCx - minCx;
  const spanY = maxCy - minCy;
  const spanZ = maxCz - minCz;
  const xySpread = Math.hypot(spanX, spanY);

  const diagMm = Math.hypot(maxBx - minBx, maxBy - minBy, maxBz - minBz);
  const refScaleMm = diagMm > RADIAL_AXIS_EPSILON ? diagMm : FALLBACK_DIAGONAL_MM;
  const baseSpacingMm = Math.min(MAX_EXPLODE_STEP_DISTANCE_MM, refScaleMm * spreadFactor);

  const resolvedStrategy: 'axial-z' | 'radial' =
    strategy === 'auto'
      ? spanZ > RADIAL_AXIS_EPSILON && spanZ >= xySpread
        ? 'axial-z'
        : 'radial'
      : strategy;

  const movable = anchorGrounded
    ? leaves.filter((leaf) => !leaf.instance.grounded)
    : [...leaves];

  if (movable.length === 0) {
    return {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: `auto-${resolvedStrategy}`,
      name: `Auto Explode (${resolvedStrategy})`,
      factor: 1,
      showTraceLines: true,
      steps: [],
    };
  }

  const steps: ExplodedViewStepV1[] = [];

  if (resolvedStrategy === 'axial-z') {
    const anchorZ = anchorOrigin[2];
    const above: PositionedLeaf[] = [];
    const below: PositionedLeaf[] = [];
    for (const leaf of movable) {
      if (leaf.centroid[2] < anchorZ - RADIAL_AXIS_EPSILON) {
        below.push(leaf);
      } else {
        above.push(leaf);
      }
    }

    above.sort((a, b) => {
      const dz = a.centroid[2] - b.centroid[2];
      if (Math.abs(dz) > RADIAL_AXIS_EPSILON) {
        return dz;
      }
      return compareCodePoints(a.instance.pathKey, b.instance.pathKey);
    });
    below.sort((a, b) => {
      const dz = b.centroid[2] - a.centroid[2];
      if (Math.abs(dz) > RADIAL_AXIS_EPSILON) {
        return dz;
      }
      return compareCodePoints(a.instance.pathKey, b.instance.pathKey);
    });

    let stepIndex = 1;
    for (let i = 0; i < above.length; i += 1) {
      const leaf = above[i]!;
      const distanceMm = Math.min(MAX_EXPLODE_STEP_DISTANCE_MM, (i + 1) * baseSpacingMm);
      steps.push({
        id: `step-${String(stepIndex)}`,
        label: leaf.instance.name,
        targetPathKeys: [leaf.instance.pathKey],
        mode: 'linear',
        axis: [0, 0, 1],
        distanceMm,
      });
      stepIndex += 1;
    }
    for (let i = 0; i < below.length; i += 1) {
      const leaf = below[i]!;
      const distanceMm = Math.min(MAX_EXPLODE_STEP_DISTANCE_MM, (i + 1) * baseSpacingMm);
      steps.push({
        id: `step-${String(stepIndex)}`,
        label: leaf.instance.name,
        targetPathKeys: [leaf.instance.pathKey],
        mode: 'linear',
        axis: [0, 0, -1],
        distanceMm,
      });
      stepIndex += 1;
    }
  } else {
    const ranked = movable.map((leaf) => {
      const rx = leaf.centroid[0] - anchorOrigin[0];
      const ry = leaf.centroid[1] - anchorOrigin[1];
      const radialDist = Math.hypot(rx, ry);
      return { leaf, radialDist };
    });

    ranked.sort((a, b) => {
      const dr = a.radialDist - b.radialDist;
      if (Math.abs(dr) > RADIAL_AXIS_EPSILON) {
        return dr;
      }
      return compareCodePoints(a.leaf.instance.pathKey, b.leaf.instance.pathKey);
    });

    let onAxisRank = 0;
    for (let i = 0; i < ranked.length; i += 1) {
      const entry = ranked[i]!;
      let distanceMm: number;
      if (entry.radialDist <= RADIAL_AXIS_EPSILON) {
        onAxisRank += 1;
        distanceMm = Math.min(MAX_EXPLODE_STEP_DISTANCE_MM, onAxisRank * baseSpacingMm);
      } else {
        distanceMm = Math.min(
          MAX_EXPLODE_STEP_DISTANCE_MM,
          baseSpacingMm * (1 + entry.radialDist / refScaleMm),
        );
      }
      steps.push({
        id: `step-${String(i + 1)}`,
        label: entry.leaf.instance.name,
        targetPathKeys: [entry.leaf.instance.pathKey],
        mode: 'radial',
        axis: [0, 0, 1],
        distanceMm,
        radialOriginMm: anchorOrigin,
      });
    }
  }

  return {
    schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
    id: `auto-${resolvedStrategy}`,
    name: `Auto Explode (${resolvedStrategy})`,
    factor: 1,
    showTraceLines: true,
    steps,
  };
}

/**
 * Evaluate a non-destructive `ExplodedViewSpecV1` against `doc` (read-only).
 *
 * - Never mutates `doc` or canonical `SE(3)` transforms.
 * - At `spec.factor === 0`, returns exact canonical `worldMatrix3x4` (`delta = [0, 0, 0]`,
 *   `traceSegmentsMm.length === 0`, `maxDisplacementMm === 0`).
 * - At `spec.factor in (0, 1]`, preserves exact `SO(3)` rotation entries untouched and adds
 *   pure cumulative step translations to `[m3, m7, m11]`.
 */
export function evaluateExplodedView(
  doc: AssemblyDocument,
  spec: ExplodedViewSpecV1,
  partBounds?: Readonly<Record<PartDefinitionId, BoundingBox>>,
): EvaluatedExplodedView {
  validateExplodedViewSpec(spec);

  const instances = flattenAssemblyInstances(doc);
  const count = instances.length;
  const centroids: Vec3[] = new Array<Vec3>(count);
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;

  for (let i = 0; i < count; i += 1) {
    const c = computeWorldCentroid(instances[i]!, partBounds);
    centroids[i] = c;
    sumX += c[0];
    sumY += c[1];
    sumZ += c[2];
  }

  if (spec.factor === 0) {
    const poses: ExplodedInstancePose[] = new Array<ExplodedInstancePose>(count);
    for (let i = 0; i < count; i += 1) {
      const inst = instances[i]!;
      const c = centroids[i]!;
      poses[i] = {
        pathKey: inst.pathKey,
        canonicalMatrix3x4: copyAffineMatrix3x4(inst.worldMatrix3x4),
        explodedMatrix3x4: copyAffineMatrix3x4(inst.worldMatrix3x4),
        deltaTranslationMm: [0, 0, 0],
        traceStartMm: [c[0], c[1], c[2]],
        traceEndMm: [c[0], c[1], c[2]],
      };
    }
    return {
      factor: 0,
      poses,
      traceSegmentsMm: new Float32Array(0),
      maxDisplacementMm: 0,
    };
  }

  const assemblyCentroid: Vec3 =
    count > 0 ? [sumX / count, sumY / count, sumZ / count] : [0, 0, 0];

  const indexByPathKey = new Map<string, number>();
  for (let i = 0; i < count; i += 1) {
    indexByPathKey.set(instances[i]!.pathKey, i);
  }

  const deltaX = new Float64Array(count);
  const deltaY = new Float64Array(count);
  const deltaZ = new Float64Array(count);

  for (const step of spec.steps) {
    const scaledDist = spec.factor * step.distanceMm;
    if (scaledDist === 0) {
      continue;
    }
    const ax = step.axis[0];
    const ay = step.axis[1];
    const az = step.axis[2];
    const axisLen = Math.hypot(ax, ay, az);
    const ux = ax / axisLen;
    const uy = ay / axisLen;
    const uz = az / axisLen;
    const origin = step.radialOriginMm ?? assemblyCentroid;

    for (const pathKey of step.targetPathKeys) {
      const idx = indexByPathKey.get(pathKey);
      if (idx === undefined) {
        continue;
      }

      if (step.mode === 'linear') {
        deltaX[idx] = deltaX[idx]! + scaledDist * ux;
        deltaY[idx] = deltaY[idx]! + scaledDist * uy;
        deltaZ[idx] = deltaZ[idx]! + scaledDist * uz;
      } else {
        const c = centroids[idx]!;
        const rx = c[0] - origin[0];
        const ry = c[1] - origin[1];
        const rz = c[2] - origin[2];
        const proj = rx * ux + ry * uy + rz * uz;
        const px = rx - proj * ux;
        const py = ry - proj * uy;
        const pz = rz - proj * uz;
        const perpNorm = Math.hypot(px, py, pz);

        if (perpNorm > RADIAL_AXIS_EPSILON) {
          deltaX[idx] = deltaX[idx]! + scaledDist * (px / perpNorm);
          deltaY[idx] = deltaY[idx]! + scaledDist * (py / perpNorm);
          deltaZ[idx] = deltaZ[idx]! + scaledDist * (pz / perpNorm);
        } else {
          deltaX[idx] = deltaX[idx]! + scaledDist * ux;
          deltaY[idx] = deltaY[idx]! + scaledDist * uy;
          deltaZ[idx] = deltaZ[idx]! + scaledDist * uz;
        }
      }
    }
  }

  const poses: ExplodedInstancePose[] = new Array<ExplodedInstancePose>(count);
  const movedTraceIndices: number[] = [];
  let maxDisplacementMm = 0;

  for (let i = 0; i < count; i += 1) {
    const inst = instances[i]!;
    const m = inst.worldMatrix3x4;
    const c = centroids[i]!;
    const dx = normalizeZero(deltaX[i]!);
    const dy = normalizeZero(deltaY[i]!);
    const dz = normalizeZero(deltaZ[i]!);
    const disp = Math.hypot(dx, dy, dz);
    if (disp > maxDisplacementMm) {
      maxDisplacementMm = disp;
    }

    const explodedMatrix3x4: AffineMatrix3x4 = [
      m[0],
      m[1],
      m[2],
      m[3] + dx,
      m[4],
      m[5],
      m[6],
      m[7] + dy,
      m[8],
      m[9],
      m[10],
      m[11] + dz,
    ];

    poses[i] = {
      pathKey: inst.pathKey,
      canonicalMatrix3x4: copyAffineMatrix3x4(m),
      explodedMatrix3x4,
      deltaTranslationMm: [dx, dy, dz],
      traceStartMm: [c[0], c[1], c[2]],
      traceEndMm: [c[0] + dx, c[1] + dy, c[2] + dz],
    };

    if (spec.showTraceLines && disp > 0) {
      movedTraceIndices.push(i);
    }
  }

  const traceSegmentsMm = new Float32Array(movedTraceIndices.length * 6);
  for (let t = 0; t < movedTraceIndices.length; t += 1) {
    const pose = poses[movedTraceIndices[t]!]!;
    const offset = t * 6;
    traceSegmentsMm[offset] = pose.traceStartMm[0];
    traceSegmentsMm[offset + 1] = pose.traceStartMm[1];
    traceSegmentsMm[offset + 2] = pose.traceStartMm[2];
    traceSegmentsMm[offset + 3] = pose.traceEndMm[0];
    traceSegmentsMm[offset + 4] = pose.traceEndMm[1];
    traceSegmentsMm[offset + 5] = pose.traceEndMm[2];
  }

  return {
    factor: normalizeZero(spec.factor),
    poses,
    traceSegmentsMm,
    maxDisplacementMm,
  };
}

/**
 * Deterministically serialize an `ExplodedViewSpecV1` to canonical `K-08` sorted-key,
 * `-0`-normalized JSON after validating via `validateExplodedViewSpec`.
 */
export function serializeExplodedViewSpec(spec: ExplodedViewSpecV1): string {
  validateExplodedViewSpec(spec);

  const stepsOut = spec.steps.map((step) => {
    const base: Record<string, unknown> = {
      axis: [normalizeZero(step.axis[0]), normalizeZero(step.axis[1]), normalizeZero(step.axis[2])],
      distanceMm: normalizeZero(step.distanceMm),
      id: step.id,
      label: step.label,
      mode: step.mode,
    };
    if (step.radialOriginMm !== undefined) {
      base['radialOriginMm'] = [
        normalizeZero(step.radialOriginMm[0]),
        normalizeZero(step.radialOriginMm[1]),
        normalizeZero(step.radialOriginMm[2]),
      ];
    }
    base['targetPathKeys'] = [...step.targetPathKeys];
    return base;
  });

  const payload = {
    factor: normalizeZero(spec.factor),
    id: spec.id,
    name: spec.name,
    schemaVersion: spec.schemaVersion,
    showTraceLines: spec.showTraceLines,
    steps: stepsOut,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parse and validate canonical JSON back into an `ExplodedViewSpecV1`.
 * Throws `RangeError` on malformed JSON or invalid specification fields.
 */
export function deserializeExplodedViewSpec(json: string): ExplodedViewSpecV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch (error: unknown) {
    throw new RangeError(
      `Failed to parse ExplodedViewSpecV1 JSON: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (!isPlainRecord(parsed)) {
    throw new RangeError('ExplodedViewSpecV1 JSON root must be an object.');
  }

  const candidate = parsed as unknown as ExplodedViewSpecV1;
  validateExplodedViewSpec(candidate);

  const steps: ExplodedViewStepV1[] = candidate.steps.map((step) => ({
    id: step.id,
    label: step.label,
    targetPathKeys: [...step.targetPathKeys],
    mode: step.mode,
    axis: [normalizeZero(step.axis[0]), normalizeZero(step.axis[1]), normalizeZero(step.axis[2])],
    distanceMm: normalizeZero(step.distanceMm),
    ...(step.radialOriginMm !== undefined
      ? {
          radialOriginMm: [
            normalizeZero(step.radialOriginMm[0]),
            normalizeZero(step.radialOriginMm[1]),
            normalizeZero(step.radialOriginMm[2]),
          ] as Vec3,
        }
      : {}),
  }));

  return {
    schemaVersion: candidate.schemaVersion,
    id: candidate.id,
    name: candidate.name,
    factor: normalizeZero(candidate.factor),
    showTraceLines: candidate.showTraceLines,
    steps,
  };
}
