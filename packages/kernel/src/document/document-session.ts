import type {
  BoundingBox,
  BRepKernel,
  ShapeId,
  StepExportOptions,
  TessellationOptions,
} from '../port/brep-kernel.js';
import {
  getPrecisionProfile,
  PRECISION_PROFILES,
  type PrecisionProfileId,
} from '../precision/precision-profile.js';
import {
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  defaultFeatureName,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBoxParams,
  normalizeCylinderParams,
  normalizeSphereParams,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type EvaluatedFeature,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type FeatureUpdatePatch,
} from './feature-schema.js';

/** Configuration options for creating a DocumentSession. */
export interface DocumentSessionOptions {
  readonly documentName?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  readonly tessellationOptions?: TessellationOptions | undefined;
}

interface CachedBody {
  readonly signature: string;
  readonly shapeId: ShapeId;
  readonly volume: number;
  readonly boundingBox: BoundingBox;
}

function buildFeatureNode(
  input: FeatureInput,
  id: FeatureId,
  fallbackName: string,
): FeatureNode {
  const trimmedName = input.name?.trim();
  const name = trimmedName !== undefined && trimmedName.length > 0 ? trimmedName : fallbackName;
  const visible = input.visible ?? true;

  switch (input.kind) {
    case 'box':
      return {
        id,
        name,
        kind: 'box',
        params: normalizeBoxParams(input.params),
        visible,
      };
    case 'cylinder':
      return {
        id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(input.params),
        visible,
      };
    case 'sphere':
      return {
        id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(input.params),
        visible,
      };
  }
}

function applyFeaturePatch(existing: FeatureNode, patch: FeatureUpdatePatch): FeatureNode {
  if (existing.kind !== patch.kind) {
    throw new Error(
      `Cannot update feature "${existing.id}" of kind "${existing.kind}" with patch kind "${patch.kind}"`,
    );
  }
  const trimmedName = patch.name?.trim();
  const name = trimmedName !== undefined && trimmedName.length > 0 ? trimmedName : existing.name;

  switch (patch.kind) {
    case 'box':
      return {
        id: existing.id,
        name,
        kind: 'box',
        params: normalizeBoxParams(patch.params),
        visible: existing.visible,
      };
    case 'cylinder':
      return {
        id: existing.id,
        name,
        kind: 'cylinder',
        params: normalizeCylinderParams(patch.params),
        visible: existing.visible,
      };
    case 'sphere':
      return {
        id: existing.id,
        name,
        kind: 'sphere',
        params: normalizeSphereParams(patch.params),
        visible: existing.visible,
      };
  }
}

/**
 * Deterministic multi-primitive document command processor with undo/redo history
 * and automatic lifecycle management of cached B-Rep shape handles.
 */
export class DocumentSession {
  readonly #kernel: BRepKernel;
  readonly #tessellationOptions: TessellationOptions | undefined;
  readonly #bodyCache = new Map<FeatureId, CachedBody>();
  readonly #undoStack: DocumentState[] = [];
  readonly #redoStack: DocumentState[] = [];
  #state: DocumentState;
  #disposed = false;

  constructor(
    kernel: BRepKernel,
    initialFeatures: readonly FeatureInput[] = [],
    options?: DocumentSessionOptions,
  ) {
    this.#kernel = kernel;
    this.#tessellationOptions = options?.tessellationOptions;

    const documentName = options?.documentName?.trim();
    const precisionProfile: PrecisionProfileId =
      options?.precisionProfile !== undefined
        ? getPrecisionProfile(options.precisionProfile).id
        : 'machining';
    let nextFeatureSequence = 1;
    const nextKindSequence = { box: 1, cylinder: 1, sphere: 1 };
    const features: FeatureNode[] = [];

    for (const input of initialFeatures) {
      const id = `feat-${String(nextFeatureSequence++)}`;
      const kindIndex = nextKindSequence[input.kind]++;
      const node = buildFeatureNode(input, id, defaultFeatureName(input.kind, kindIndex));
      features.push(node);
    }

    this.#state = {
      name: documentName !== undefined && documentName.length > 0 ? documentName : 'Part1',
      precisionProfile,
      features,
      nextFeatureSequence,
      nextKindSequence,
    };
  }

  #assertActive(): void {
    if (this.#disposed) {
      throw new Error('DocumentSession has been disposed');
    }
  }

  #createShapeForNode(node: FeatureNode): ShapeId {
    switch (node.kind) {
      case 'box':
        return this.#kernel.createBox(node.params);
      case 'cylinder':
        return this.#kernel.createCylinder(node.params);
      case 'sphere':
        return this.#kernel.createSphere(node.params);
    }
  }

  #syncCache(): void {
    const activeIds = new Set<FeatureId>();
    for (const feature of this.#state.features) {
      activeIds.add(feature.id);
    }

    // Release handles for features removed by delete/undo/redo.
    for (const [featureId, cached] of this.#bodyCache.entries()) {
      if (!activeIds.has(featureId)) {
        this.#kernel.releaseShape(cached.shapeId);
        this.#bodyCache.delete(featureId);
      }
    }

    // Build or update handles for new/modified features (including precision profile changes).
    for (const feature of this.#state.features) {
      const signature = `${this.#state.precisionProfile}|${getFeatureSignature(feature)}`;
      const existing = this.#bodyCache.get(feature.id);
      if (existing !== undefined && existing.signature === signature) {
        continue;
      }

      if (existing !== undefined) {
        this.#kernel.releaseShape(existing.shapeId);
        this.#bodyCache.delete(feature.id);
      }

      const shapeId = this.#createShapeForNode(feature);
      try {
        const volume = this.#kernel.getVolume(shapeId);
        const boundingBox = this.#kernel.getBoundingBox(shapeId);
        this.#bodyCache.set(feature.id, {
          signature,
          shapeId,
          volume,
          boundingBox,
        });
      } catch (error: unknown) {
        this.#kernel.releaseShape(shapeId);
        throw error;
      }
    }
  }

  #releaseAllCachedShapes(): void {
    for (const cached of this.#bodyCache.values()) {
      this.#kernel.releaseShape(cached.shapeId);
    }
    this.#bodyCache.clear();
  }

  #resolveTessellationOptions(): TessellationOptions {
    if (this.#tessellationOptions !== undefined) {
      return this.#tessellationOptions;
    }
    const { linearDeflectionMm, angularDeflectionRad } =
      PRECISION_PROFILES[this.#state.precisionProfile].defaultTessellation;
    return {
      linearDeflection: linearDeflectionMm,
      angularDeflection: angularDeflectionRad,
    };
  }

  #buildEvaluation(lastAddedFeatureId: FeatureId | null): DocumentEvaluation {
    this.#syncCache();

    const tessellationOptions = this.#resolveTessellationOptions();
    const evaluatedFeatures: EvaluatedFeature[] = [];
    const visibleBoundingBoxes: BoundingBox[] = [];
    let visibleFeatureCount = 0;
    let totalVisibleVolume = 0;
    let totalVertexCount = 0;
    let totalTriangleCount = 0;

    for (const feature of this.#state.features) {
      const cached = this.#bodyCache.get(feature.id);
      if (cached === undefined) {
        throw new Error(`Internal error: missing cached B-Rep body for feature "${feature.id}"`);
      }

      const mesh = feature.visible
        ? this.#kernel.tessellate(cached.shapeId, tessellationOptions)
        : null;
      const vertexCount = mesh?.vertexCount ?? 0;
      const triangleCount = mesh?.triangleCount ?? 0;

      if (feature.visible) {
        visibleFeatureCount += 1;
        totalVisibleVolume += cached.volume;
        totalVertexCount += vertexCount;
        totalTriangleCount += triangleCount;
        visibleBoundingBoxes.push(cached.boundingBox);
      }

      const cloned = cloneFeatureNode(feature);
      const bbox = cloneBoundingBox(cached.boundingBox);
      switch (cloned.kind) {
        case 'box':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'box',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'cylinder':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'cylinder',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'sphere':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'sphere',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
      }
    }

    return {
      state: cloneDocumentState(this.#state),
      features: evaluatedFeatures,
      featureCount: evaluatedFeatures.length,
      visibleFeatureCount,
      totalVisibleVolume,
      boundingBox: mergeBoundingBoxes(visibleBoundingBoxes),
      totalVertexCount,
      totalTriangleCount,
      canUndo: this.#undoStack.length > 0,
      canRedo: this.#redoStack.length > 0,
      lastAddedFeatureId,
    };
  }

  /** Build (or rebuild) the current document state and return geometry + mesh metrics. */
  evaluate(): DocumentEvaluation {
    this.#assertActive();
    return this.#buildEvaluation(null);
  }

  /** Apply a serializable document command, pushing the previous state onto the undo stack. */
  execute(command: DocumentCommand): DocumentEvaluation {
    this.#assertActive();

    switch (command.type) {
      case 'ADD_FEATURE': {
        const nextFeatureSequence = this.#state.nextFeatureSequence;
        const explicitId = command.id?.trim();
        const id =
          explicitId !== undefined && explicitId.length > 0
            ? explicitId
            : `feat-${String(nextFeatureSequence)}`;

        if (this.#state.features.some((f) => f.id === id)) {
          throw new Error(`Duplicate feature id: "${id}"`);
        }

        const kind = command.feature.kind;
        const kindIndex = this.#state.nextKindSequence[kind];
        const newNode = buildFeatureNode(command.feature, id, defaultFeatureName(kind, kindIndex));

        const nextKindSequence = {
          box: this.#state.nextKindSequence.box + (kind === 'box' ? 1 : 0),
          cylinder: this.#state.nextKindSequence.cylinder + (kind === 'cylinder' ? 1 : 0),
          sphere: this.#state.nextKindSequence.sphere + (kind === 'sphere' ? 1 : 0),
        };

        this.#undoStack.push(cloneDocumentState(this.#state));
        this.#redoStack.length = 0;
        this.#state = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: [...this.#state.features.map(cloneFeatureNode), newNode],
          nextFeatureSequence:
            explicitId !== undefined && explicitId.length > 0
              ? nextFeatureSequence
              : nextFeatureSequence + 1,
          nextKindSequence,
        };
        return this.#buildEvaluation(id);
      }

      case 'UPDATE_FEATURE': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }
        const existing = this.#state.features[index]!;
        const updatedNode = applyFeaturePatch(existing, command.patch);

        this.#undoStack.push(cloneDocumentState(this.#state));
        this.#redoStack.length = 0;
        const nextFeatures = this.#state.features.map((feature, i) =>
          i === index ? updatedNode : cloneFeatureNode(feature),
        );
        this.#state = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        return this.#buildEvaluation(null);
      }

      case 'DELETE_FEATURE': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }

        this.#undoStack.push(cloneDocumentState(this.#state));
        this.#redoStack.length = 0;
        const nextFeatures = this.#state.features
          .filter((feature) => feature.id !== command.featureId)
          .map(cloneFeatureNode);
        this.#state = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        return this.#buildEvaluation(null);
      }

      case 'TOGGLE_FEATURE_VISIBILITY': {
        const index = this.#state.features.findIndex((f) => f.id === command.featureId);
        if (index === -1) {
          throw new Error(`Unknown feature id: "${command.featureId}"`);
        }
        const existing = this.#state.features[index]!;
        const targetVisible = command.visible ?? !existing.visible;

        this.#undoStack.push(cloneDocumentState(this.#state));
        this.#redoStack.length = 0;
        const nextFeatures = this.#state.features.map((feature, i) => {
          const cloned = cloneFeatureNode(feature);
          if (i !== index) {
            return cloned;
          }
          return { ...cloned, visible: targetVisible };
        });
        this.#state = {
          name: this.#state.name,
          precisionProfile: this.#state.precisionProfile,
          features: nextFeatures,
          nextFeatureSequence: this.#state.nextFeatureSequence,
          nextKindSequence: { ...this.#state.nextKindSequence },
        };
        return this.#buildEvaluation(null);
      }

      case 'SET_PRECISION_PROFILE': {
        const targetProfile = getPrecisionProfile(command.profile).id;
        this.#undoStack.push(cloneDocumentState(this.#state));
        this.#redoStack.length = 0;
        this.#state = {
          ...cloneDocumentState(this.#state),
          precisionProfile: targetProfile,
        };
        return this.#buildEvaluation(null);
      }
    }
  }

  /** Revert the most recent document command deterministically. */
  undo(): DocumentEvaluation {
    this.#assertActive();
    const previous = this.#undoStack.pop();
    if (previous === undefined) {
      return this.#buildEvaluation(null);
    }
    this.#redoStack.push(cloneDocumentState(this.#state));
    this.#state = cloneDocumentState(previous);
    return this.#buildEvaluation(null);
  }

  /** Re-apply the most recently undone document command deterministically. */
  redo(): DocumentEvaluation {
    this.#assertActive();
    const next = this.#redoStack.pop();
    if (next === undefined) {
      return this.#buildEvaluation(null);
    }
    this.#undoStack.push(cloneDocumentState(this.#state));
    this.#state = cloneDocumentState(next);
    return this.#buildEvaluation(null);
  }

  /**
   * Export either a specific feature solid (when `featureId` is provided)
   * or all currently visible solid features (single solid or temporary compound)
   * as an ISO-10303-21 STEP string.
   */
  exportStep(options?: DocumentStepExportOptions): string {
    this.#assertActive();
    this.#syncCache();

    const stepOptions: StepExportOptions | undefined =
      options?.schema !== undefined ? { schema: options.schema } : undefined;

    if (options?.featureId !== undefined) {
      const cached = this.#bodyCache.get(options.featureId);
      if (cached === undefined) {
        throw new Error(`Unknown feature id for STEP export: "${options.featureId}"`);
      }
      return this.#kernel.exportStep(cached.shapeId, stepOptions);
    }

    const visibleShapeIds: ShapeId[] = [];
    for (const feature of this.#state.features) {
      if (!feature.visible) {
        continue;
      }
      const cached = this.#bodyCache.get(feature.id);
      if (cached !== undefined) {
        visibleShapeIds.push(cached.shapeId);
      }
    }

    if (visibleShapeIds.length === 0) {
      throw new Error('No visible solid features to export');
    }

    if (visibleShapeIds.length === 1) {
      return this.#kernel.exportStep(visibleShapeIds[0]!, stepOptions);
    }

    const compoundId = this.#kernel.makeCompound(visibleShapeIds);
    try {
      return this.#kernel.exportStep(compoundId, stepOptions);
    } finally {
      this.#kernel.releaseShape(compoundId);
    }
  }

  /** Release all cached shape handles. Pass `disposeKernel: true` to also dispose the underlying kernel. */
  dispose(disposeKernel = false): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#releaseAllCachedShapes();
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
    if (disposeKernel) {
      this.#kernel.dispose();
    }
  }
}
