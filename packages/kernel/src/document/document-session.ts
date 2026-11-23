import type {
  BoundingBox,
  BRepKernel,
  PlanarFaceInfo,
  ShapeId,
  StepExportOptions,
  TessellatedMeshWithFaces,
  TessellationOptions,
  Vec3,
} from '../port/brep-kernel.js';
import {
  getPrecisionProfile,
  PRECISION_PROFILES,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '../precision/precision-profile.js';
import {
  resolveOriginPlaneFrame,
  type SketchPlaneFrame,
  type SketchPointEntity,
  type Vec2,
} from '../sketch/sketch-schema.js';
import {
  extractSketchProfiles,
  type SketchProfileId,
  type SketchProfileRegion,
} from '../sketch/profile-extractor.js';
import { createDoglegSketchSolver } from '../sketch/solver/dogleg-solver.js';
import type { SketchSolver, SketchSolveResult } from '../sketch/solver/sketch-solver.js';
import {
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  defaultFeatureName,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBoxParams,
  normalizeCylinderParams,
  normalizeExtrudeParams,
  normalizeRevolveParams,
  normalizeSketchParams,
  normalizeSphereParams,
  type BooleanOperationKind,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type EvaluatedFeature,
  type ExtrudeFeatureParams,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type FeatureUpdatePatch,
  type RevolveFeatureParams,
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

interface CachedSketch {
  readonly signature: string;
  readonly frame: SketchPlaneFrame;
  readonly solveResult: SketchSolveResult;
  readonly profiles: readonly SketchProfileRegion[];
}

function point2DTo3D(frame: SketchPlaneFrame, pt: Vec2): Vec3 {
  return [
    frame.origin[0] + pt[0] * frame.xAxis[0] + pt[1] * frame.yAxis[0],
    frame.origin[1] + pt[0] * frame.xAxis[1] + pt[1] * frame.yAxis[1],
    frame.origin[2] + pt[0] * frame.xAxis[2] + pt[1] * frame.yAxis[2],
  ];
}

function vector2DTo3D(frame: SketchPlaneFrame, v: Vec2): Vec3 {
  const vx = v[0] * frame.xAxis[0] + v[1] * frame.yAxis[0];
  const vy = v[0] * frame.xAxis[1] + v[1] * frame.yAxis[1];
  const vz = v[0] * frame.xAxis[2] + v[1] * frame.yAxis[2];
  const len = Math.hypot(vx, vy, vz);
  if (len <= 1e-12) {
    throw new RangeError('2D direction vector must have non-zero length');
  }
  return [vx / len, vy / len, vz / len];
}

function scaleVec3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function offsetFrameAlongNormal(frame: SketchPlaneFrame, offset: number): SketchPlaneFrame {
  if (offset === 0) {
    return frame;
  }
  return {
    origin: [
      frame.origin[0] + offset * frame.normal[0],
      frame.origin[1] + offset * frame.normal[1],
      frame.origin[2] + offset * frame.normal[2],
    ],
    xAxis: [frame.xAxis[0], frame.xAxis[1], frame.xAxis[2]],
    yAxis: [frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]],
    normal: [frame.normal[0], frame.normal[1], frame.normal[2]],
  };
}

function projectBoundingBoxOntoAxis(
  bbox: BoundingBox,
  origin: Vec3,
  axis: Vec3,
): { readonly minT: number; readonly maxT: number } {
  const xs = [bbox.min[0], bbox.max[0]] as const;
  const ys = [bbox.min[1], bbox.max[1]] as const;
  const zs = [bbox.min[2], bbox.max[2]] as const;
  let minT = Number.POSITIVE_INFINITY;
  let maxT = Number.NEGATIVE_INFINITY;
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const t =
          (x - origin[0]) * axis[0] + (y - origin[1]) * axis[1] + (z - origin[2]) * axis[2];
        if (t < minT) minT = t;
        if (t > maxT) maxT = t;
      }
    }
  }
  return { minT, maxT };
}

function selectProfileRegions(
  profiles: readonly SketchProfileRegion[],
  requestedIds: readonly SketchProfileId[] | undefined,
  featureId: FeatureId,
): readonly SketchProfileRegion[] {
  if (requestedIds === undefined || requestedIds.length === 0) {
    if (profiles.length === 0) {
      throw new Error(`Feature "${featureId}" references a sketch with no closed profiles`);
    }
    return profiles;
  }
  const selected: SketchProfileRegion[] = [];
  for (const pid of requestedIds) {
    const match = profiles.find((p) => p.id === pid);
    if (match === undefined) {
      throw new Error(`Feature "${featureId}" references unknown sketch profile "${pid}"`);
    }
    selected.push(match);
  }
  return selected;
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
    case 'sketch':
      return {
        id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(input.params),
        visible,
      };
    case 'extrude':
      return {
        id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(input.params),
        visible,
      };
    case 'revolve':
      return {
        id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(input.params),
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
    case 'sketch':
      return {
        id: existing.id,
        name,
        kind: 'sketch',
        params: normalizeSketchParams(patch.params),
        visible: existing.visible,
      };
    case 'extrude':
      return {
        id: existing.id,
        name,
        kind: 'extrude',
        params: normalizeExtrudeParams(patch.params),
        visible: existing.visible,
      };
    case 'revolve':
      return {
        id: existing.id,
        name,
        kind: 'revolve',
        params: normalizeRevolveParams(patch.params),
        visible: existing.visible,
      };
  }
}

/**
 * Deterministic parametric document command processor with undo/redo history,
 * dependency-propagated caching, multi-body boolean consumption, and leak-free
 * B-Rep shape handle lifecycle management.
 */
export class DocumentSession {
  readonly #kernel: BRepKernel;
  readonly #sketchSolver: SketchSolver;
  readonly #tessellationOptions: TessellationOptions | undefined;
  readonly #bodyCache = new Map<FeatureId, CachedBody>();
  readonly #sketchCache = new Map<FeatureId, CachedSketch>();
  #consumedTargets = new Set<FeatureId>();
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
    this.#sketchSolver = createDoglegSketchSolver();
    this.#tessellationOptions = options?.tessellationOptions;

    const documentName = options?.documentName?.trim();
    const precisionProfile: PrecisionProfileId =
      options?.precisionProfile !== undefined
        ? getPrecisionProfile(options.precisionProfile).id
        : 'machining';
    let nextFeatureSequence = 1;
    const nextKindSequence = {
      box: 1,
      cylinder: 1,
      sphere: 1,
      sketch: 1,
      extrude: 1,
      revolve: 1,
    };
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

  #releaseTempShapes(shapeIds: readonly ShapeId[], keep?: ShapeId): void {
    for (const shapeId of shapeIds) {
      if (shapeId === keep) {
        continue;
      }
      try {
        this.#kernel.releaseShape(shapeId);
      } catch {
        // Best-effort cleanup of temporary shapes.
      }
    }
  }

  #applyBooleanOperation(
    operation: BooleanOperationKind,
    toolSolids: readonly ShapeId[],
    targetFeatureIds: readonly FeatureId[],
    profile: PrecisionProfile,
    tempShapeIds: ShapeId[],
  ): ShapeId {
    if (operation === 'new') {
      if (toolSolids.length === 1) {
        return toolSolids[0]!;
      }
      const compound = this.#kernel.makeCompound(toolSolids);
      tempShapeIds.push(compound);
      return compound;
    }

    const targetShapeIds: ShapeId[] = [];
    for (const tid of targetFeatureIds) {
      const targetBody = this.#bodyCache.get(tid);
      if (targetBody === undefined) {
        throw new Error(`Boolean target feature "${tid}" does not resolve to an upstream solid`);
      }
      targetShapeIds.push(targetBody.shapeId);
    }

    let baseShapeId: ShapeId;
    if (targetShapeIds.length === 1) {
      baseShapeId = targetShapeIds[0]!;
    } else {
      baseShapeId = this.#kernel.makeCompound(targetShapeIds);
      tempShapeIds.push(baseShapeId);
    }

    let resultId: ShapeId;
    switch (operation) {
      case 'join':
        resultId = this.#kernel.booleanFuse(
          baseShapeId,
          toolSolids,
          profile.booleanFuzzyToleranceMm,
        );
        break;
      case 'cut':
        resultId = this.#kernel.booleanCut(
          baseShapeId,
          toolSolids,
          profile.booleanFuzzyToleranceMm,
        );
        break;
      case 'intersect':
        resultId = this.#kernel.booleanIntersect(
          baseShapeId,
          toolSolids,
          profile.booleanFuzzyToleranceMm,
        );
        break;
    }
    tempShapeIds.push(resultId);
    return resultId;
  }

  #buildExtrudeShape(
    featureId: FeatureId,
    params: ExtrudeFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): ShapeId {
    const regions = selectProfileRegions(sketch.profiles, params.profileIds, featureId);
    const targetIds = params.targetFeatureIds ?? [];
    const normal = sketch.frame.normal;

    let startShift = 0;
    let extrudeDist = 0;

    switch (params.extent.kind) {
      case 'blind': {
        const sign = params.extent.direction === 'normal' ? 1 : -1;
        startShift = 0;
        extrudeDist = sign * params.extent.distance;
        break;
      }
      case 'symmetric': {
        startShift = -0.5 * params.extent.distance;
        extrudeDist = params.extent.distance;
        break;
      }
      case 'through': {
        const targetBoxes: BoundingBox[] = [];
        for (const tid of targetIds) {
          const targetBody = this.#bodyCache.get(tid);
          if (targetBody === undefined) {
            throw new Error(
              `Extrude "${featureId}" through-extent target "${tid}" is not an upstream solid`,
            );
          }
          targetBoxes.push(targetBody.boundingBox);
        }
        const mergedTarget = mergeBoundingBoxes(targetBoxes);
        if (mergedTarget === null) {
          throw new Error(`Extrude "${featureId}" through-extent requires at least one target`);
        }
        const { minT, maxT } = projectBoundingBoxOntoAxis(
          mergedTarget,
          sketch.frame.origin,
          normal,
        );
        const span = Math.max(0, maxT - minT);
        const pad = Math.max(1.0, 0.05 * span);
        const entryPad = params.operation === 'cut' || params.operation === 'intersect' ? pad : 0;

        if (params.extent.direction === 'normal') {
          startShift = -entryPad;
          const endT = Math.max(0, maxT) + pad;
          extrudeDist = endT - startShift;
        } else if (params.extent.direction === 'reverse') {
          startShift = entryPad;
          const endT = Math.min(0, minT) - pad;
          extrudeDist = endT - startShift;
        } else {
          startShift = Math.min(0, minT) - pad;
          const endT = Math.max(0, maxT) + pad;
          extrudeDist = endT - startShift;
        }
        break;
      }
    }

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const toolSolids: ShapeId[] = [];
      const extrudeVec = scaleVec3(normal, extrudeDist);

      for (const region of regions) {
        const faceId = this.#kernel.createPlanarFaceFromProfile(
          sketch.frame,
          region,
          profile.wireHealingToleranceMm,
        );
        tempShapeIds.push(faceId);

        let activeFaceId = faceId;
        if (Math.abs(startShift) > 1e-12) {
          const shiftedFaceId = this.#kernel.translateShape(faceId, scaleVec3(normal, startShift));
          tempShapeIds.push(shiftedFaceId);
          activeFaceId = shiftedFaceId;
        }

        const extrudedId = this.#kernel.extrudeShape(activeFaceId, extrudeVec);
        tempShapeIds.push(extrudedId);
        toolSolids.push(extrudedId);
      }

      finalShapeId = this.#applyBooleanOperation(
        params.operation,
        toolSolids,
        targetIds,
        profile,
        tempShapeIds,
      );
      return finalShapeId;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #buildRevolveShape(
    featureId: FeatureId,
    params: RevolveFeatureParams,
    sketch: CachedSketch,
    profile: PrecisionProfile,
  ): ShapeId {
    const regions = selectProfileRegions(sketch.profiles, params.profileIds, featureId);
    const targetIds = params.targetFeatureIds ?? [];

    let axisPt2D: Vec2;
    let axisDir2D: Vec2;
    if (params.axis.kind === 'explicit2D') {
      axisPt2D = params.axis.point;
      axisDir2D = params.axis.direction;
    } else {
      const axisEntityId = params.axis.entityId;
      const axisLine = sketch.solveResult.entities.find(
        (e) => e.id === axisEntityId && e.kind === 'line',
      );
      if (axisLine === undefined || axisLine.kind !== 'line') {
        throw new Error(
          `Revolve "${featureId}" references unknown sketch line axis "${axisEntityId}"`,
        );
      }
      const pStart = sketch.solveResult.entities.find(
        (e): e is SketchPointEntity => e.id === axisLine.startPointId && e.kind === 'point',
      );
      const pEnd = sketch.solveResult.entities.find(
        (e): e is SketchPointEntity => e.id === axisLine.endPointId && e.kind === 'point',
      );
      if (pStart === undefined || pEnd === undefined) {
        throw new Error(
          `Revolve "${featureId}" sketch line axis "${axisEntityId}" has missing endpoints`,
        );
      }
      axisPt2D = [pStart.x, pStart.y];
      axisDir2D = [pEnd.x - pStart.x, pEnd.y - pStart.y];
    }

    const axisPoint3D = point2DTo3D(sketch.frame, axisPt2D);
    const axisDirection3D = vector2DTo3D(sketch.frame, axisDir2D);

    const tempShapeIds: ShapeId[] = [];
    let finalShapeId: ShapeId | undefined;
    try {
      const toolSolids: ShapeId[] = [];

      for (const region of regions) {
        const faceId = this.#kernel.createPlanarFaceFromProfile(
          sketch.frame,
          region,
          profile.wireHealingToleranceMm,
        );
        tempShapeIds.push(faceId);

        let activeFaceId = faceId;
        let signedAngle = params.angleRad;
        if (params.direction === 'negative') {
          signedAngle = -params.angleRad;
        } else if (params.direction === 'symmetric') {
          const rotatedFaceId = this.#kernel.rotateShape(
            faceId,
            axisPoint3D,
            axisDirection3D,
            -0.5 * params.angleRad,
          );
          tempShapeIds.push(rotatedFaceId);
          activeFaceId = rotatedFaceId;
          signedAngle = params.angleRad;
        }

        const revolvedId = this.#kernel.revolveShape(
          activeFaceId,
          axisPoint3D,
          axisDirection3D,
          signedAngle,
        );
        tempShapeIds.push(revolvedId);
        toolSolids.push(revolvedId);
      }

      finalShapeId = this.#applyBooleanOperation(
        params.operation,
        toolSolids,
        targetIds,
        profile,
        tempShapeIds,
      );
      return finalShapeId;
    } finally {
      this.#releaseTempShapes(tempShapeIds, finalShapeId);
    }
  }

  #syncCache(): void {
    const profile = PRECISION_PROFILES[this.#state.precisionProfile];
    const activeIds = new Set<FeatureId>();
    for (const feature of this.#state.features) {
      activeIds.add(feature.id);
    }

    // Release handles & sketch cache entries for features removed by delete/undo/redo.
    for (const [featureId, cached] of this.#bodyCache.entries()) {
      if (!activeIds.has(featureId)) {
        this.#kernel.releaseShape(cached.shapeId);
        this.#bodyCache.delete(featureId);
      }
    }
    for (const featureId of this.#sketchCache.keys()) {
      if (!activeIds.has(featureId)) {
        this.#sketchCache.delete(featureId);
      }
    }

    const computedSignatures = new Map<FeatureId, string>();
    const consumedTargets = new Set<FeatureId>();

    for (const feature of this.#state.features) {
      if (feature.kind === 'box' || feature.kind === 'cylinder' || feature.kind === 'sphere') {
        const signature = `${profile.id}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existing = this.#bodyCache.get(feature.id);
        if (existing !== undefined && existing.signature === signature) {
          continue;
        }
        if (existing !== undefined) {
          this.#kernel.releaseShape(existing.shapeId);
          this.#bodyCache.delete(feature.id);
        }

        const shapeId =
          feature.kind === 'box'
            ? this.#kernel.createBox(feature.params)
            : feature.kind === 'cylinder'
              ? this.#kernel.createCylinder(feature.params)
              : this.#kernel.createSphere(feature.params);

        try {
          const volume = this.#kernel.getVolume(shapeId);
          const boundingBox = this.#kernel.getBoundingBox(shapeId);
          this.#bodyCache.set(feature.id, { signature, shapeId, volume, boundingBox });
        } catch (error: unknown) {
          this.#kernel.releaseShape(shapeId);
          throw error;
        }
        continue;
      }

      if (feature.kind === 'sketch') {
        let frame: SketchPlaneFrame;
        let planeDepSig: string;
        const planeRef = feature.params.plane;

        if (planeRef.kind === 'origin') {
          frame = resolveOriginPlaneFrame(planeRef.plane, planeRef.offset ?? 0);
          planeDepSig = 'origin';
        } else {
          const sourceBody = this.#bodyCache.get(planeRef.sourceFeatureId);
          const sourceSig = computedSignatures.get(planeRef.sourceFeatureId);
          if (sourceBody === undefined || sourceSig === undefined) {
            throw new Error(
              `Sketch "${feature.id}" references missing upstream solid "${planeRef.sourceFeatureId}"`,
            );
          }
          const baseFrame = this.#kernel.resolvePlanarFaceFrame(sourceBody.shapeId, planeRef.face);
          frame = offsetFrameAlongNormal(baseFrame, planeRef.offset ?? 0);
          planeDepSig = `${planeRef.sourceFeatureId}@${sourceSig}|${JSON.stringify(frame)}`;
        }

        const signature = `${profile.id}|${planeDepSig}|${getFeatureSignature(feature)}`;
        computedSignatures.set(feature.id, signature);
        const existingSketch = this.#sketchCache.get(feature.id);
        if (existingSketch !== undefined && existingSketch.signature === signature) {
          continue;
        }

        const solveResult = this.#sketchSolver.solve(
          feature.params.entities,
          feature.params.constraints,
          { profile },
        );
        const profiles = extractSketchProfiles(solveResult.entities, profile.loopWeldToleranceMm);
        this.#sketchCache.set(feature.id, {
          signature,
          frame,
          solveResult,
          profiles,
        });
        continue;
      }

      // Solid feature derived from an upstream sketch: 'extrude' | 'revolve'.
      const sketchId = feature.params.sketchFeatureId;
      const sketchCached = this.#sketchCache.get(sketchId);
      const sketchSig = computedSignatures.get(sketchId);
      if (sketchCached === undefined || sketchSig === undefined) {
        throw new Error(
          `Feature "${feature.id}" references missing upstream sketch "${sketchId}"`,
        );
      }

      const targetIds = feature.params.targetFeatureIds ?? [];
      const targetSigs: string[] = [];
      for (const tid of targetIds) {
        const targetSig = computedSignatures.get(tid);
        if (targetSig === undefined || !this.#bodyCache.has(tid)) {
          throw new Error(
            `Feature "${feature.id}" references missing upstream solid target "${tid}"`,
          );
        }
        targetSigs.push(`${tid}@${targetSig}`);
        if (feature.params.operation !== 'new') {
          consumedTargets.add(tid);
        }
      }

      const signature = `${profile.id}|${getFeatureSignature(feature)}|sk:${sketchSig}|tgt:${targetSigs.join(',')}`;
      computedSignatures.set(feature.id, signature);

      const existing = this.#bodyCache.get(feature.id);
      if (existing !== undefined && existing.signature === signature) {
        continue;
      }
      if (existing !== undefined) {
        this.#kernel.releaseShape(existing.shapeId);
        this.#bodyCache.delete(feature.id);
      }

      const shapeId =
        feature.kind === 'extrude'
          ? this.#buildExtrudeShape(feature.id, feature.params, sketchCached, profile)
          : this.#buildRevolveShape(feature.id, feature.params, sketchCached, profile);

      try {
        const volume = this.#kernel.getVolume(shapeId);
        const boundingBox = this.#kernel.getBoundingBox(shapeId);
        this.#bodyCache.set(feature.id, { signature, shapeId, volume, boundingBox });
      } catch (error: unknown) {
        this.#kernel.releaseShape(shapeId);
        throw error;
      }
    }

    this.#consumedTargets = consumedTargets;
  }

  #releaseAllCachedShapes(): void {
    for (const cached of this.#bodyCache.values()) {
      this.#kernel.releaseShape(cached.shapeId);
    }
    this.#bodyCache.clear();
    this.#sketchCache.clear();
    this.#consumedTargets.clear();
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
      const cloned = cloneFeatureNode(feature);

      if (cloned.kind === 'sketch') {
        const cachedSketch = this.#sketchCache.get(cloned.id);
        if (cachedSketch === undefined) {
          throw new Error(`Internal error: missing cached sketch for feature "${cloned.id}"`);
        }
        evaluatedFeatures.push({
          id: cloned.id,
          name: cloned.name,
          kind: 'sketch',
          params: cloned.params,
          visible: cloned.visible,
          frame: cachedSketch.frame,
          solveResult: cachedSketch.solveResult,
          profiles: cachedSketch.profiles,
          volume: 0,
          boundingBox: null,
          mesh: null,
          vertexCount: 0,
          triangleCount: 0,
        });
        continue;
      }

      const cached = this.#bodyCache.get(cloned.id);
      if (cached === undefined) {
        throw new Error(`Internal error: missing cached B-Rep body for feature "${cloned.id}"`);
      }

      const isConsumed = this.#consumedTargets.has(cloned.id);
      const isActiveVisibleSolid = cloned.visible && !isConsumed;
      const mesh = isActiveVisibleSolid
        ? this.#kernel.tessellateWithFaces(cached.shapeId, tessellationOptions)
        : null;
      const vertexCount = mesh?.vertexCount ?? 0;
      const triangleCount = mesh?.triangleCount ?? 0;

      if (isActiveVisibleSolid) {
        visibleFeatureCount += 1;
        totalVisibleVolume += cached.volume;
        totalVertexCount += vertexCount;
        totalTriangleCount += triangleCount;
        visibleBoundingBoxes.push(cached.boundingBox);
      }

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
        case 'extrude':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'extrude',
            params: cloned.params,
            visible: cloned.visible,
            volume: cached.volume,
            boundingBox: bbox,
            mesh,
            vertexCount,
            triangleCount,
          });
          break;
        case 'revolve':
          evaluatedFeatures.push({
            id: cloned.id,
            name: cloned.name,
            kind: 'revolve',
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

  /** Inspect planar faces on a solid feature (with outward normals) for sketch-on-face attachment. */
  getFeaturePlanarFaces(featureId: FeatureId): readonly PlanarFaceInfo[] {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for planar face inspection: "${featureId}"`);
    }
    return this.#kernel.getPlanarFaces(cached.shapeId);
  }

  /** Tessellate a solid feature with canonical normalized [triStart, triCount, faceIndex] faceGroups. */
  tessellateFeatureWithFaces(
    featureId: FeatureId,
    options?: TessellationOptions,
  ): TessellatedMeshWithFaces {
    this.#assertActive();
    this.#syncCache();
    const cached = this.#bodyCache.get(featureId);
    if (cached === undefined) {
      throw new Error(`Unknown solid feature id for face-grouped tessellation: "${featureId}"`);
    }
    return this.#kernel.tessellateWithFaces(
      cached.shapeId,
      options ?? this.#resolveTessellationOptions(),
    );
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
          sketch: this.#state.nextKindSequence.sketch + (kind === 'sketch' ? 1 : 0),
          extrude: this.#state.nextKindSequence.extrude + (kind === 'extrude' ? 1 : 0),
          revolve: this.#state.nextKindSequence.revolve + (kind === 'revolve' ? 1 : 0),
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
   * or all currently active visible solid features (excluding boolean-consumed targets)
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
        throw new Error(`Unknown solid feature id for STEP export: "${options.featureId}"`);
      }
      return this.#kernel.exportStep(cached.shapeId, stepOptions);
    }

    const visibleShapeIds: ShapeId[] = [];
    for (const feature of this.#state.features) {
      if (!feature.visible || feature.kind === 'sketch' || this.#consumedTargets.has(feature.id)) {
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
