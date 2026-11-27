/**
 * 3-Stage Exact B-Rep Interference & Clearance Engine (`A-05`, `P-15`, `P-13 = 0`).
 *
 * Pipeline (single-worker sequential OCCT execution — zero nested Web Workers):
 * 1. **Stage 1 (Pure-TS Broad-Phase):** Queries `kernel.getBoundingBox(protoId)` once per
 *    unique active `PartDefinitionId`, transforms all 8 local AABB corners by `worldTransform`
 *    in pure TypeScript, inflates by `max(clearanceLimitMm, contactTol) * 0.5 + 1e-6`, and
 *    runs X-axis Sweep-and-Prune (`O(N log N + K)`).
 * 2. **Stage 2 (Lazy `locateShape` + `getMinimumDistance` Fast-Reject):** Allocates O(1)
 *    `kernel.locateShape()` lazily ONLY for instances appearing in `>= 1` candidate pair
 *    (released unconditionally in an outer `try/finally` block) and rejects separated pairs
 *    via `kernel.getMinimumDistance()`.
 * 3. **Stage 3 (Exact `measureOverlapVolume`):** Only when `minDist <= contactTol`, invokes
 *    `kernel.measureOverlapVolume(locA, locB, volThreshold)` (fuzzyValue=0 `Common` inside
 *    `checkpoint()/releaseSince()`), classifying exact volumetric clashes vs zero-volume
 *    tangent contacts (`0` false clashes).
 */

import {
  getPrecisionProfile,
  type BoundingBox,
  type BRepKernel,
  type PrecisionProfileId,
  type ShapeId,
  type Vec3,
} from '@sjcad/kernel';
import type { SE3Transform } from './se3.js';
import {
  AssemblyDagError,
  type AssemblyDocument,
  type PartDefinitionId,
} from './assembly-schema.js';
import {
  flattenAssemblyInstances,
  resolvePrototypeShapeId,
  type PrototypeShapeLookup,
} from './assembly-dag.js';

/** Contact classification emitted per evaluated assembly pair. */
export type PairContactStatus =
  | 'clear'
  | 'clearance_violation'
  | 'tangent_contact'
  | 'interference';

/** Default overlap volume thresholds (mm^3) below which numerical noise is treated as tangent contact. */
export const DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS: Readonly<Record<PrecisionProfileId, number>> = {
  horology: 1e-9,
  machining: 1e-7,
  leather: 1e-5,
};

/** Options configuring `checkAssemblyInterference`. */
export interface InterferenceCheckOptions {
  /** Minimum required clearance in mm (`0` disables clearance warnings, checks hard interference only). */
  readonly clearanceLimitMm?: number | undefined;
  /** Volume threshold below which numerical noise is treated as tangent contact (defaults from PrecisionProfile). */
  readonly volumeThresholdMm3?: number | undefined;
  /** Optional explicit pair filter (e.g. skip bonded fastener pairs). Return `false` to ignore pair. */
  readonly pairFilter?: ((pathKeyA: string, pathKeyB: string) => boolean) | undefined;
  /** Include hidden (`visible === false`) instances (default `false`). */
  readonly includeHidden?: boolean | undefined;
  /** Include `'clear'` candidate pairs in `report.pairs` (default `false`). */
  readonly includeClearPairs?: boolean | undefined;
  /** Optional cached local AABBs by `PartDefinitionId` (queried once per missing prototype if omitted). */
  readonly cachedPrototypeBounds?: ReadonlyMap<PartDefinitionId, BoundingBox> | undefined;
}

/** Exact interference/clearance evaluation result for one unordered pair of assembly instances. */
export interface InterferencePairResult {
  readonly pathKeyA: string;
  readonly pathKeyB: string;
  readonly partDefinitionIdA: PartDefinitionId;
  readonly partDefinitionIdB: PartDefinitionId;
  readonly status: PairContactStatus;
  readonly minDistanceMm: number;
  readonly overlapVolumeMm3: number;
  readonly overlapCentroidMm: Vec3 | null;
  readonly overlapBoundingBoxMm: BoundingBox | null;
}

/** Complete summary and pair-level report from `checkAssemblyInterference`. */
export interface InterferenceReport {
  readonly totalInstanceCount: number;
  readonly totalPossiblePairs: number;
  readonly broadPhaseCandidatePairs: number;
  readonly broadPhaseCulledPairs: number;
  readonly exactDistanceEvaluations: number;
  readonly exactBooleanEvaluations: number;
  readonly interferenceCount: number;
  readonly clearanceViolationCount: number;
  readonly tangentContactCount: number;
  readonly minClearanceMm: number | null;
  readonly pairs: readonly InterferencePairResult[];
}

/**
 * Transform a prototype's local `BoundingBox` into a conservative world-space AABB by
 * transforming all 8 corners via `worldTransform` in pure TypeScript (zero WASM calls).
 */
export function computeWorldBoundingBox(
  localBox: BoundingBox,
  worldTransform: SE3Transform,
): BoundingBox {
  const r = worldTransform.rotation;
  const t = worldTransform.translation;
  const r00 = r[0]!;
  const r01 = r[1]!;
  const r02 = r[2]!;
  const r10 = r[3]!;
  const r11 = r[4]!;
  const r12 = r[5]!;
  const r20 = r[6]!;
  const r21 = r[7]!;
  const r22 = r[8]!;
  const tx = t[0]!;
  const ty = t[1]!;
  const tz = t[2]!;

  const lx0 = localBox.min[0];
  const ly0 = localBox.min[1];
  const lz0 = localBox.min[2];
  const lx1 = localBox.max[0];
  const ly1 = localBox.max[1];
  const lz1 = localBox.max[2];

  // Exact extreme values of R * [x, y, z] + t over [lx0, lx1] x [ly0, ly1] x [lz0, lz1]
  // equals the tightest AABB over all 8 transformed corners (identical to 8-corner loop, O(1) ops).
  const minX =
    tx +
    (r00 >= 0 ? r00 * lx0 : r00 * lx1) +
    (r01 >= 0 ? r01 * ly0 : r01 * ly1) +
    (r02 >= 0 ? r02 * lz0 : r02 * lz1);
  const maxX =
    tx +
    (r00 >= 0 ? r00 * lx1 : r00 * lx0) +
    (r01 >= 0 ? r01 * ly1 : r01 * ly0) +
    (r02 >= 0 ? r02 * lz1 : r02 * lz0);

  const minY =
    ty +
    (r10 >= 0 ? r10 * lx0 : r10 * lx1) +
    (r11 >= 0 ? r11 * ly0 : r11 * ly1) +
    (r12 >= 0 ? r12 * lz0 : r12 * lz1);
  const maxY =
    ty +
    (r10 >= 0 ? r10 * lx1 : r10 * lx0) +
    (r11 >= 0 ? r11 * ly1 : r11 * ly0) +
    (r12 >= 0 ? r12 * lz1 : r12 * lz0);

  const minZ =
    tz +
    (r20 >= 0 ? r20 * lx0 : r20 * lx1) +
    (r21 >= 0 ? r21 * ly0 : r21 * ly1) +
    (r22 >= 0 ? r22 * lz0 : r22 * lz1);
  const maxZ =
    tz +
    (r20 >= 0 ? r20 * lx1 : r20 * lx0) +
    (r21 >= 0 ? r21 * ly1 : r21 * ly0) +
    (r22 >= 0 ? r22 * lz1 : r22 * lz0);

  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}

/**
 * Pure-TS X-axis Sweep-and-Prune (`O(N log N + K)`) returning canonical `(idxA < idxB)`
 * overlapping AABB pairs after uniform inflation by `padMm` on all 6 faces.
 */
export function sweepAndPrunePairs(
  boxes: readonly BoundingBox[],
  padMm: number,
): readonly (readonly [number, number])[] {
  const n = boxes.length;
  if (n < 2) return [];

  const minX = new Float64Array(n);
  const maxX = new Float64Array(n);
  const minY = new Float64Array(n);
  const maxY = new Float64Array(n);
  const minZ = new Float64Array(n);
  const maxZ = new Float64Array(n);
  const order = new Int32Array(n);

  for (let i = 0; i < n; i += 1) {
    const b = boxes[i]!;
    minX[i] = b.min[0] - padMm;
    maxX[i] = b.max[0] + padMm;
    minY[i] = b.min[1] - padMm;
    maxY[i] = b.max[1] + padMm;
    minZ[i] = b.min[2] - padMm;
    maxZ[i] = b.max[2] + padMm;
    order[i] = i;
  }

  order.sort((a, b) => {
    const diff = minX[a]! - minX[b]!;
    return diff !== 0 ? diff : a - b;
  });

  const pairs: [number, number][] = [];
  for (let p = 0; p < n; p += 1) {
    const i = order[p]!;
    const iMaxX = maxX[i]!;
    const iMinY = minY[i]!;
    const iMaxY = maxY[i]!;
    const iMinZ = minZ[i]!;
    const iMaxZ = maxZ[i]!;

    for (let q = p + 1; q < n; q += 1) {
      const j = order[q]!;
      if (minX[j]! > iMaxX) {
        break;
      }
      if (
        minY[j]! <= iMaxY &&
        maxY[j]! >= iMinY &&
        minZ[j]! <= iMaxZ &&
        maxZ[j]! >= iMinZ
      ) {
        if (i < j) {
          pairs.push([i, j]);
        } else {
          pairs.push([j, i]);
        }
      }
    }
  }

  pairs.sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  return pairs;
}

/**
 * Execute the 3-stage exact B-Rep interference & clearance pipeline over an `AssemblyDocument`
 * inside a single OCCT kernel instance with guaranteed zero leaked handles (`P-13 = 0`).
 */
export function checkAssemblyInterference(
  kernel: BRepKernel,
  doc: AssemblyDocument,
  prototypeShapes: PrototypeShapeLookup,
  options: InterferenceCheckOptions = {},
): InterferenceReport {
  const clearanceLimitMm = options.clearanceLimitMm ?? 0;
  if (!Number.isFinite(clearanceLimitMm) || clearanceLimitMm < 0) {
    throw new RangeError(
      `clearanceLimitMm must be a non-negative finite number; received ${String(clearanceLimitMm)}.`,
    );
  }

  const profile = getPrecisionProfile(doc.precisionProfile);
  const volumeThresholdMm3 =
    options.volumeThresholdMm3 ?? DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS[doc.precisionProfile];
  if (!Number.isFinite(volumeThresholdMm3) || volumeThresholdMm3 < 0) {
    throw new RangeError(
      `volumeThresholdMm3 must be a non-negative finite number; received ${String(volumeThresholdMm3)}.`,
    );
  }

  const instances = flattenAssemblyInstances(doc, {
    includeSuppressed: false,
    includeHidden: options.includeHidden ?? false,
  });
  const totalInstanceCount = instances.length;
  const totalPossiblePairs = (totalInstanceCount * (totalInstanceCount - 1)) / 2;

  // Stage 1: Query local prototype AABB once per unique active PartDefinitionId,
  // transform to world AABBs in pure TypeScript, and run X-axis Sweep-and-Prune.
  const localBoundsByPart = new Map<PartDefinitionId, BoundingBox>();
  const protoIdByPart = new Map<PartDefinitionId, ShapeId>();

  for (const inst of instances) {
    const partId = inst.partDefinitionId;
    if (!protoIdByPart.has(partId)) {
      const protoShapeId = resolvePrototypeShapeId(prototypeShapes, partId);
      if (protoShapeId === undefined) {
        throw new AssemblyDagError(
          'MISSING_REFERENCE',
          `Missing prototype ShapeId for PartDefinition "${partId}" (instance path "${inst.pathKey}").`,
          { partDefinitionId: partId, pathKey: inst.pathKey },
        );
      }
      protoIdByPart.set(partId, protoShapeId);
    }
    if (!localBoundsByPart.has(partId)) {
      const cached = options.cachedPrototypeBounds?.get(partId);
      if (cached !== undefined) {
        localBoundsByPart.set(partId, cached);
      } else {
        const protoShapeId = protoIdByPart.get(partId)!;
        localBoundsByPart.set(partId, kernel.getBoundingBox(protoShapeId));
      }
    }
  }

  const worldBoxes: BoundingBox[] = new Array<BoundingBox>(totalInstanceCount);
  for (let i = 0; i < totalInstanceCount; i += 1) {
    const inst = instances[i]!;
    worldBoxes[i] = computeWorldBoundingBox(
      localBoundsByPart.get(inst.partDefinitionId)!,
      inst.worldTransform,
    );
  }

  // Contact distance threshold tight enough to capture exact/mate-solved tangent contact
  // while skipping booleans on small real clearance gaps (e.g. 0.05 mm).
  const contactTolMm = Math.min(profile.brepToleranceMm, 1e-5);
  const padMm = Math.max(clearanceLimitMm, contactTolMm) * 0.5 + 1e-6;
  const rawSapPairs = sweepAndPrunePairs(worldBoxes, padMm);

  const pairFilter = options.pairFilter;
  const candidatePairs: (readonly [number, number])[] = [];
  for (const pair of rawSapPairs) {
    const instA = instances[pair[0]]!;
    const instB = instances[pair[1]]!;
    if (pairFilter !== undefined && !pairFilter(instA.pathKey, instB.pathKey)) {
      continue;
    }
    candidatePairs.push(pair);
  }

  const broadPhaseCandidatePairs = candidatePairs.length;
  const broadPhaseCulledPairs = Math.max(0, totalPossiblePairs - broadPhaseCandidatePairs);

  // Stage 2 & Stage 3: Lazy O(1) locateShape + exact getMinimumDistance + exact measureOverlapVolume.
  const locatedByIndex = new Map<number, ShapeId>();
  const getOrLocate = (index: number): ShapeId => {
    const existing = locatedByIndex.get(index);
    if (existing !== undefined) {
      return existing;
    }
    const inst = instances[index]!;
    const protoId = protoIdByPart.get(inst.partDefinitionId)!;
    const locatedId = kernel.locateShape(protoId, inst.worldMatrix3x4);
    locatedByIndex.set(index, locatedId);
    return locatedId;
  };

  let exactDistanceEvaluations = 0;
  let exactBooleanEvaluations = 0;
  let interferenceCount = 0;
  let clearanceViolationCount = 0;
  let tangentContactCount = 0;
  let minClearanceMm: number | null = null;
  const pairs: InterferencePairResult[] = [];
  const includeClearPairs = options.includeClearPairs === true;

  try {
    for (const [idxA, idxB] of candidatePairs) {
      const instA = instances[idxA]!;
      const instB = instances[idxB]!;
      const locA = getOrLocate(idxA);
      const locB = getOrLocate(idxB);

      const minDist = kernel.getMinimumDistance(locA, locB);
      exactDistanceEvaluations += 1;
      minClearanceMm = minClearanceMm === null ? minDist : Math.min(minClearanceMm, minDist);

      if (minDist > contactTolMm) {
        if (clearanceLimitMm > 0 && minDist <= clearanceLimitMm) {
          clearanceViolationCount += 1;
          pairs.push({
            pathKeyA: instA.pathKey,
            pathKeyB: instB.pathKey,
            partDefinitionIdA: instA.partDefinitionId,
            partDefinitionIdB: instB.partDefinitionId,
            status: 'clearance_violation',
            minDistanceMm: minDist,
            overlapVolumeMm3: 0,
            overlapCentroidMm: null,
            overlapBoundingBoxMm: null,
          });
        } else if (includeClearPairs) {
          pairs.push({
            pathKeyA: instA.pathKey,
            pathKeyB: instB.pathKey,
            partDefinitionIdA: instA.partDefinitionId,
            partDefinitionIdB: instB.partDefinitionId,
            status: 'clear',
            minDistanceMm: minDist,
            overlapVolumeMm3: 0,
            overlapCentroidMm: null,
            overlapBoundingBoxMm: null,
          });
        }
        continue;
      }

      // Stage 3: Exact B-Rep solid overlap volume (fuzzyValue=0 Common inside arena checkpoint).
      const overlap = kernel.measureOverlapVolume(locA, locB, volumeThresholdMm3);
      exactBooleanEvaluations += 1;

      if (overlap.hasOverlap) {
        interferenceCount += 1;
        pairs.push({
          pathKeyA: instA.pathKey,
          pathKeyB: instB.pathKey,
          partDefinitionIdA: instA.partDefinitionId,
          partDefinitionIdB: instB.partDefinitionId,
          status: 'interference',
          minDistanceMm: 0,
          overlapVolumeMm3: overlap.volumeMm3,
          overlapCentroidMm: overlap.centroidMm,
          overlapBoundingBoxMm: overlap.boundingBoxMm,
        });
      } else {
        tangentContactCount += 1;
        pairs.push({
          pathKeyA: instA.pathKey,
          pathKeyB: instB.pathKey,
          partDefinitionIdA: instA.partDefinitionId,
          partDefinitionIdB: instB.partDefinitionId,
          status: 'tangent_contact',
          minDistanceMm: minDist,
          overlapVolumeMm3: 0,
          overlapCentroidMm: null,
          overlapBoundingBoxMm: null,
        });
      }
    }
  } finally {
    const handles = Array.from(locatedByIndex.values());
    for (let i = handles.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(handles[i]!);
    }
  }

  pairs.sort((a, b) => {
    const cmpA = a.pathKeyA.localeCompare(b.pathKeyA);
    return cmpA !== 0 ? cmpA : a.pathKeyB.localeCompare(b.pathKeyB);
  });

  return {
    totalInstanceCount,
    totalPossiblePairs,
    broadPhaseCandidatePairs,
    broadPhaseCulledPairs,
    exactDistanceEvaluations,
    exactBooleanEvaluations,
    interferenceCount,
    clearanceViolationCount,
    tangentContactCount,
    minClearanceMm,
    pairs,
  };
}
