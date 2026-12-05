import type { SketchPlaneRef } from '../sketch/sketch-schema.js';
import { cloneFeatureNode, type FeatureId, type FeatureNode } from './feature-schema.js';

/** Structured error codes for illegal timeline feature reorder operations. */
export type TimelineReorderErrorCode =
  | 'UNKNOWN_FEATURE'
  | 'INVALID_TARGET_INDEX'
  | 'DEPENDENCY_ORDER_VIOLATION';

/** Optional metadata attached to a TimelineReorderError. */
export interface TimelineReorderErrorOptions {
  readonly featureId?: FeatureId | undefined;
  readonly targetIndex?: number | undefined;
  readonly blockingFeatureIds?: readonly FeatureId[] | undefined;
  readonly validRange?: readonly [number, number] | undefined;
}

/** Structured error raised when a requested timeline feature reorder violates tree bounds or dependencies. */
export class TimelineReorderError extends Error {
  readonly code: TimelineReorderErrorCode;
  readonly featureId?: FeatureId | undefined;
  readonly targetIndex?: number | undefined;
  readonly blockingFeatureIds: readonly FeatureId[];
  readonly validRange?: readonly [number, number] | undefined;

  constructor(
    code: TimelineReorderErrorCode,
    message: string,
    options?: TimelineReorderErrorOptions,
  ) {
    super(message);
    this.name = 'TimelineReorderError';
    this.code = code;
    this.featureId = options?.featureId;
    this.targetIndex = options?.targetIndex;
    this.blockingFeatureIds =
      options?.blockingFeatureIds !== undefined ? [...options.blockingFeatureIds] : [];
    this.validRange =
      options?.validRange !== undefined
        ? [options.validRange[0], options.validRange[1]]
        : undefined;
  }
}

/** Result returned by validateFeatureReorder for a dependency-safe timeline reorder. */
export interface FeatureReorderValidation {
  readonly featureId: FeatureId;
  readonly currentIndex: number;
  readonly targetIndex: number;
  readonly minTargetIndex: number;
  readonly maxTargetIndex: number;
  readonly reorderedFeatures: readonly FeatureNode[];
}

function collectPlaneRefDependencies(plane: SketchPlaneRef): readonly FeatureId[] {
  if (plane.kind === 'datumPlane') {
    return [plane.datumFeatureId];
  }
  if (plane.kind === 'planarFace') {
    return [plane.sourceFeatureId];
  }
  return [];
}

function getDatumPlaneDependencies(
  def: Extract<FeatureNode, { readonly kind: 'datumPlane' }>['params']['definition'],
): readonly FeatureId[] {
  switch (def.kind) {
    case 'offsetFromPlane':
      return collectPlaneRefDependencies(def.basePlane);
    case 'throughThreePoints':
      return [];
    case 'normalToEdgeAtParam':
      return [def.sourceFeatureId];
    case 'midPlane':
      return [
        ...collectPlaneRefDependencies(def.planeA),
        ...collectPlaneRefDependencies(def.planeB),
      ];
  }
}

function getDatumAxisDependencies(
  def: Extract<FeatureNode, { readonly kind: 'datumAxis' }>['params']['definition'],
): readonly FeatureId[] {
  switch (def.kind) {
    case 'twoPoints':
      return [];
    case 'cylinderFaceAxis':
      return [def.sourceFeatureId];
    case 'planeIntersection':
      return [
        ...collectPlaneRefDependencies(def.planeA),
        ...collectPlaneRefDependencies(def.planeB),
      ];
  }
}

/**
 * Return all direct upstream feature IDs referenced by `feature` across all 23 feature kinds.
 */
export function getDirectFeatureDependencies(feature: FeatureNode): readonly FeatureId[] {
  switch (feature.kind) {
    case 'box':
    case 'cylinder':
    case 'sphere':
      return [];
    case 'datumPlane':
      return getDatumPlaneDependencies(feature.params.definition);
    case 'datumAxis':
      return getDatumAxisDependencies(feature.params.definition);
    case 'sketch':
      return collectPlaneRefDependencies(feature.params.plane);
    case 'sketch3d': {
      const deps: FeatureId[] = [];
      for (const entity of feature.params.entities) {
        if (entity.kind === 'curveOnSurface3d') {
          deps.push(entity.targetFeatureId);
        }
      }
      return deps;
    }
    case 'extrude': {
      const extentDeps: FeatureId[] = [];
      if (
        feature.params.extent.kind === 'upToFace' ||
        feature.params.extent.kind === 'offsetFromFace'
      ) {
        extentDeps.push(feature.params.extent.targetFeatureId);
      } else if (
        feature.params.extent.kind === 'upToNext' &&
        feature.params.extent.targetFeatureId !== undefined
      ) {
        extentDeps.push(feature.params.extent.targetFeatureId);
      }
      return [
        feature.params.sketchFeatureId,
        ...extentDeps,
        ...(feature.params.targetFeatureIds ?? []),
      ];
    }
    case 'revolve':
      return [
        feature.params.sketchFeatureId,
        ...(feature.params.axis.kind === 'datumAxis' ? [feature.params.axis.datumFeatureId] : []),
        ...(feature.params.targetFeatureIds ?? []),
      ];
    case 'fillet':
    case 'chamfer':
    case 'shell':
    case 'linearPattern':
    case 'scaleBody':
    case 'moveCopyBody':
    case 'mold_compensation':
    case 'directEdit':
      return [feature.params.targetFeatureId];
    case 'boolean':
      return [feature.params.baseFeatureId, ...feature.params.toolFeatureIds];
    case 'mirror':
      return [feature.params.targetFeatureId, ...collectPlaneRefDependencies(feature.params.plane)];
    case 'circularPattern':
      return [
        feature.params.targetFeatureId,
        ...(feature.params.axis.kind === 'datumAxis' ? [feature.params.axis.datumFeatureId] : []),
      ];
    case 'loft':
      return [
        ...feature.params.sections.map((sec) => sec.sketchFeatureId),
        ...(feature.params.targetFeatureIds ?? []),
      ];
    case 'sweep': {
      const resolveSpineDep = (
        ref: Extract<FeatureNode, { readonly kind: 'sweep' }>['params']['spine'],
      ): FeatureId =>
        ref.kind === 'sketchEntities'
          ? ref.sketchFeatureId
          : ref.kind === 'sketch3d'
            ? ref.sketch3dFeatureId
            : ref.sourceFeatureId;
      const auxDep =
        feature.params.auxSpine !== undefined ? [resolveSpineDep(feature.params.auxSpine)] : [];
      return [
        feature.params.profileSketchFeatureId,
        resolveSpineDep(feature.params.spine),
        ...auxDep,
        ...(feature.params.targetFeatureIds ?? []),
      ];
    }
    case 'hole':
      return [
        feature.params.targetFeatureId,
        ...(feature.params.placement.kind === 'plane2D'
          ? collectPlaneRefDependencies(feature.params.placement.plane)
          : []),
      ];
    case 'draft':
      return [
        feature.params.targetFeatureId,
        ...(feature.params.neutralPlane.kind !== 'explicit'
          ? collectPlaneRefDependencies(feature.params.neutralPlane)
          : []),
      ];
    case 'rib':
      return [feature.params.targetFeatureId, feature.params.sketchFeatureId];
    case 'splitBody': {
      const toolDeps =
        feature.params.tool.kind === 'planeRef'
          ? collectPlaneRefDependencies(feature.params.tool.plane)
          : feature.params.tool.kind === 'toolFeatures'
            ? feature.params.tool.toolFeatureIds
            : [];
      return [feature.params.targetFeatureId, ...toolDeps];
    }
  }
}

interface DependencyGraph {
  readonly parents: ReadonlyMap<FeatureId, readonly FeatureId[]>;
  readonly children: ReadonlyMap<FeatureId, readonly FeatureId[]>;
}

function buildDependencyGraph(features: readonly FeatureNode[]): DependencyGraph {
  const knownIds = new Set<FeatureId>(features.map((f) => f.id));
  const parents = new Map<FeatureId, FeatureId[]>();
  const children = new Map<FeatureId, FeatureId[]>();

  for (const feature of features) {
    parents.set(feature.id, []);
    children.set(feature.id, []);
  }

  for (const feature of features) {
    const directDeps = getDirectFeatureDependencies(feature);
    const parentList = parents.get(feature.id)!;
    const seen = new Set<FeatureId>();
    for (const depId of directDeps) {
      if (!knownIds.has(depId) || depId === feature.id || seen.has(depId)) {
        continue;
      }
      seen.add(depId);
      parentList.push(depId);
      children.get(depId)!.push(feature.id);
    }
  }

  return { parents, children };
}

function collectTransitiveClosure(
  startId: FeatureId,
  adjacency: ReadonlyMap<FeatureId, readonly FeatureId[]>,
): Set<FeatureId> {
  const visited = new Set<FeatureId>();
  const queue: FeatureId[] = [...(adjacency.get(startId) ?? [])];
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current)) {
      continue;
    }
    visited.add(current);
    const next = adjacency.get(current);
    if (next !== undefined) {
      for (const neighbor of next) {
        if (!visited.has(neighbor)) {
          queue.push(neighbor);
        }
      }
    }
  }
  return visited;
}

/**
 * Compute the closed `[minTargetIndex, maxTargetIndex]` range of valid target indices
 * to which `featureId` can be reordered without violating any upstream or downstream dependency.
 */
export function getValidFeatureReorderRange(
  features: readonly FeatureNode[],
  featureId: FeatureId,
): readonly [number, number] {
  const currentIndex = features.findIndex((f) => f.id === featureId);
  if (currentIndex === -1) {
    throw new TimelineReorderError(
      'UNKNOWN_FEATURE',
      `Cannot reorder unknown feature "${featureId}"`,
      { featureId },
    );
  }

  const graph = buildDependencyGraph(features);
  const upstream = collectTransitiveClosure(featureId, graph.parents);
  const downstream = collectTransitiveClosure(featureId, graph.children);

  let maxUpstreamPos = -1;
  let minDownstreamPos = features.length - 1;
  let posInWithout = 0;

  for (let i = 0; i < features.length; i++) {
    if (i === currentIndex) {
      continue;
    }
    const id = features[i]!.id;
    if (upstream.has(id) && posInWithout > maxUpstreamPos) {
      maxUpstreamPos = posInWithout;
    }
    if (downstream.has(id) && posInWithout < minDownstreamPos) {
      minDownstreamPos = posInWithout;
    }
    posInWithout += 1;
  }

  return [maxUpstreamPos + 1, minDownstreamPos];
}

/**
 * Pure validation & reordering helper enforcing strict upstream/downstream dependency order.
 * Never mutates the input `features` array; throws typed `TimelineReorderError` on invalid moves.
 */
export function validateFeatureReorder(
  features: readonly FeatureNode[],
  featureId: FeatureId,
  targetIndex: number,
): FeatureReorderValidation {
  const currentIndex = features.findIndex((f) => f.id === featureId);
  if (currentIndex === -1) {
    throw new TimelineReorderError(
      'UNKNOWN_FEATURE',
      `Cannot reorder unknown feature "${featureId}"`,
      { featureId, targetIndex },
    );
  }

  if (!Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= features.length) {
    throw new TimelineReorderError(
      'INVALID_TARGET_INDEX',
      `Reorder targetIndex (${String(targetIndex)}) is out of bounds for feature tree of length ${String(features.length)}`,
      { featureId, targetIndex },
    );
  }

  const graph = buildDependencyGraph(features);
  const upstream = collectTransitiveClosure(featureId, graph.parents);
  const downstream = collectTransitiveClosure(featureId, graph.children);
  const [minTargetIndex, maxTargetIndex] = getValidFeatureReorderRange(features, featureId);

  const reordered = features.map(cloneFeatureNode);
  const [moved] = reordered.splice(currentIndex, 1);
  reordered.splice(targetIndex, 0, moved!);

  const newIndexById = new Map<FeatureId, number>();
  for (let i = 0; i < reordered.length; i++) {
    newIndexById.set(reordered[i]!.id, i);
  }

  const blockingFeatureIds: FeatureId[] = [];
  for (const feat of reordered) {
    const idx = newIndexById.get(feat.id)!;
    if (upstream.has(feat.id) && idx >= targetIndex) {
      blockingFeatureIds.push(feat.id);
    } else if (downstream.has(feat.id) && idx <= targetIndex) {
      blockingFeatureIds.push(feat.id);
    }
  }

  if (blockingFeatureIds.length > 0) {
    throw new TimelineReorderError(
      'DEPENDENCY_ORDER_VIOLATION',
      `Cannot move feature "${featureId}" to index ${String(targetIndex)} (valid range [${String(minTargetIndex)}, ${String(maxTargetIndex)}]); blocked by: ${blockingFeatureIds.join(', ')}`,
      {
        featureId,
        targetIndex,
        blockingFeatureIds,
        validRange: [minTargetIndex, maxTargetIndex],
      },
    );
  }

  return {
    featureId,
    currentIndex,
    targetIndex,
    minTargetIndex,
    maxTargetIndex,
    reorderedFeatures: reordered,
  };
}
