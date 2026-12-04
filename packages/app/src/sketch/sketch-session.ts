import { toCanonicalMm } from '@sjcad/kernel/precision';
import {
  addArcSlotToSketch,
  addEllipseToSketch,
  addRegularPolygonToSketch,
  addStraightSlotToSketch,
  circularPatternSketchEntities,
  extendSketchEntity,
  filletSketchCorner,
  linearPatternSketchEntities,
  mirrorSketchEntities,
  offsetSketchEntities,
  SketchModifyError,
  trimSketchEntity,
} from '@sjcad/kernel/sketch-modify';
import type {
  DisplayUnit,
  ExtendedSketchConstraint,
  ExtendedSketchData,
  ExtendedSketchEntity,
  FeatureId,
  PrecisionProfileId,
  RegularPolygonMode,
  SketchArcEntity,
  SketchCircleEntity,
  SketchConstraint,
  SketchConstraintId,
  SketchData,
  SketchEllipseEntity,
  SketchEntity,
  SketchEntityId,
  SketchLineEntity,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchPointEntity,
  SketchPointId,
  SketchProfileRegion,
  SketchSolveResult,
  Vec2,
} from '@sjcad/kernel';
import {
  createSketchVectorText,
  projectEdgesToSketch,
  SketchProjectTextError,
  type ProjectableEdgeInput,
  type ProjectEdgesToSketchOptions,
  type SketchVectorTextParams,
} from '@sjcad/kernel/sketch-project-text';
import {
  createControlPointSplinePrimitives,
  createFitPointSplinePrimitives,
  discretizeSketchSpline2D,
  getSplinePointIds,
  type M4SketchConstraint,
  type M4SketchData,
  type M4SketchEntity,
  type SketchSplineEntity,
  type SketchSplineMode,
} from '@sjcad/kernel/sketch-spline-eval';
import type { CadWorkerClient, SketchSolvePreviewResult } from '../worker/cad-client.js';
import { resolveSketchSnap, type SnapResult } from './sketch-snapping.js';

export type SketchToolId =
  | 'select'
  | 'line'
  | 'rectangle'
  | 'circle'
  | 'arc'
  | 'point'
  | 'dimension'
  | 'ellipse'
  | 'straightSlot'
  | 'arcSlot'
  | 'regularPolygon'
  | 'spline-control'
  | 'spline-fit'
  | 'trim'
  | 'extend'
  | 'fillet';

export type DimensionalConstraint = Extract<
  SketchConstraint,
  {
    readonly kind:
      | 'distance'
      | 'horizontalDistance'
      | 'verticalDistance'
      | 'radius'
      | 'diameter'
      | 'angle';
  }
>;

export function isDimensionalConstraint(
  c: M4SketchConstraint,
): c is DimensionalConstraint {
  return (
    c.kind === 'distance' ||
    c.kind === 'horizontalDistance' ||
    c.kind === 'verticalDistance' ||
    c.kind === 'radius' ||
    c.kind === 'diameter' ||
    c.kind === 'angle'
  );
}

export type GeometricConstraintKind =
  | 'coincident'
  | 'horizontal'
  | 'vertical'
  | 'parallel'
  | 'perpendicular'
  | 'tangent'
  | 'equal'
  | 'concentric'
  | 'midpoint'
  | 'fix'
  | 'symmetric'
  | 'collinear'
  | 'g2';

export interface SketchStatusMessage {
  readonly kind: 'info' | 'warning' | 'error';
  readonly text: string;
}

export type SketchRubberBand =
  | { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 }
  | { readonly kind: 'rectangle'; readonly corner0: Vec2; readonly corner1: Vec2 }
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number }
  | {
      readonly kind: 'arc-chord';
      readonly start: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'arc-preview';
      readonly center: Vec2;
      readonly start: Vec2;
      readonly end: Vec2;
      readonly radius: number;
      readonly ccw: boolean;
    }
  | {
      readonly kind: 'ellipse';
      readonly center: Vec2;
      readonly majorRadius: number;
      readonly minorRadius: number;
      readonly rotationRad: number;
    }
  | {
      readonly kind: 'polygon';
      readonly vertices: readonly Vec2[];
    }
  | {
      readonly kind: 'spline';
      readonly mode: SketchSplineMode;
      readonly points: readonly Vec2[];
      readonly previewPoint: Vec2 | null;
    };

export interface SketchSessionSnapshot {
  readonly active: boolean;
  readonly editingFeatureId: FeatureId | null;
  readonly planeRef: SketchPlaneRef | null;
  readonly frame: SketchPlaneFrame | null;
  readonly entities: readonly M4SketchEntity[];
  readonly constraints: readonly M4SketchConstraint[];
  readonly solveResult: SketchSolveResult<M4SketchEntity> | null;
  readonly profiles: readonly SketchProfileRegion[];
  readonly activeTool: SketchToolId;
  readonly constructionMode: boolean;
  readonly selectedEntityIds: ReadonlySet<SketchEntityId>;
  readonly selectedConstraintIds: ReadonlySet<SketchConstraintId>;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly rubberBand: SketchRubberBand | null;
  readonly snap: SnapResult;
  readonly cursorCoords: Vec2 | null;
  readonly isDragging: boolean;
  readonly editingDimensionId: SketchConstraintId | null;
  readonly dimensionPickHint: string | null;
  readonly statusMessage: SketchStatusMessage | null;
  readonly polygonSides: number;
  readonly polygonMode: RegularPolygonMode;
  readonly filletRadiusMm: number;
  readonly arcSlotWidthMm: number;
}

interface HistoryEntry {
  readonly entities: readonly M4SketchEntity[];
  readonly constraints: readonly M4SketchConstraint[];
}

interface PendingDragState {
  readonly pointId: SketchPointId;
  readonly preDragHistory: HistoryEntry;
  readonly startCoords: Vec2;
  moved: boolean;
  lastTarget: Vec2;
}

type ToolStrokeState =
  | { readonly kind: 'idle' }
  | {
      readonly kind: 'line-chain';
      readonly currentPointId: SketchPointId;
      readonly currentPos: Vec2;
      readonly previousLine: { readonly id: SketchEntityId; readonly dir: Vec2 } | null;
    }
  | {
      readonly kind: 'rect-first';
      readonly corner0: Vec2;
      readonly snap0: SnapResult;
    }
  | {
      readonly kind: 'circle-center';
      readonly centerPointId: SketchPointId;
      readonly center: Vec2;
      readonly createdCenter: boolean;
    }
  | {
      readonly kind: 'arc-start';
      readonly startPointId: SketchPointId;
      readonly start: Vec2;
      readonly createdStart: boolean;
    }
  | {
      readonly kind: 'arc-end';
      readonly startPointId: SketchPointId;
      readonly start: Vec2;
      readonly endPointId: SketchPointId;
      readonly end: Vec2;
      readonly createdStart: boolean;
      readonly createdEnd: boolean;
    }
  | {
      readonly kind: 'ellipse-center';
      readonly center: Vec2;
    }
  | {
      readonly kind: 'ellipse-major';
      readonly center: Vec2;
      readonly majorRadius: number;
      readonly rotationRad: number;
    }
  | {
      readonly kind: 'slot-start';
      readonly startCenter: Vec2;
    }
  | {
      readonly kind: 'slot-end';
      readonly startCenter: Vec2;
      readonly endCenter: Vec2;
    }
  | {
      readonly kind: 'arc-slot-center';
      readonly center: Vec2;
    }
  | {
      readonly kind: 'arc-slot-start';
      readonly center: Vec2;
      readonly radius: number;
      readonly startAngleRad: number;
      readonly startPt: Vec2;
    }
  | {
      readonly kind: 'polygon-center';
      readonly center: Vec2;
    }
  | {
      readonly kind: 'fillet-line';
      readonly lineAId: SketchEntityId;
    }
  | {
      readonly kind: 'dim-point';
      readonly pointAId: SketchPointId;
    }
  | {
      readonly kind: 'dim-line';
      readonly lineAId: SketchEntityId;
    }
  | {
      readonly kind: 'spline-draw';
      readonly mode: SketchSplineMode;
      readonly points: readonly Vec2[];
      readonly snapStartPointId?: SketchPointId | undefined;
      readonly snapEndPointId?: SketchPointId | undefined;
    };

const EMPTY_SNAP: SnapResult = { x: 0, y: 0, kind: 'none', label: '' };

function cloneEntity(entity: M4SketchEntity): M4SketchEntity {
  return { ...entity };
}

function cloneConstraint(constraint: M4SketchConstraint): M4SketchConstraint {
  return { ...constraint };
}

function cloneHistoryEntry(
  entities: readonly M4SketchEntity[],
  constraints: readonly M4SketchConstraint[],
): HistoryEntry {
  return {
    entities: entities.map(cloneEntity),
    constraints: constraints.map(cloneConstraint),
  };
}

function computePolygonVertices(
  center: Vec2,
  sides: number,
  radius: number,
  rotationRad: number,
  mode: RegularPolygonMode,
): Vec2[] {
  const safeSides = Math.max(3, Math.min(64, Math.round(sides)));
  const vertexRadius =
    mode === 'circumscribed' ? radius / Math.cos(Math.PI / safeSides) : radius;
  const verts: Vec2[] = [];
  for (let i = 0; i < safeSides; i++) {
    const a = rotationRad + (i * 2 * Math.PI) / safeSides;
    verts.push([center[0] + vertexRadius * Math.cos(a), center[1] + vertexRadius * Math.sin(a)]);
  }
  return verts;
}

/**
 * Lower extended M3.4a sketch data to canonical `SketchData<SketchEntity, SketchConstraint>`
 * for `DocumentSession` commit and `.sjcad.json` persistence:
 * - Each `SketchEllipseEntity` lowers cleanly into a sagitta-bounded closed `point` + `line` loop
 *   within `PRECISION_PROFILES[precisionProfile].loopWeldToleranceMm`.
 * - Solved `symmetric`/`collinear` geometry keeps its solved coordinates while filtering extended
 *   constraint kinds at the `SketchFeatureParams` commit boundary.
 */
export function toCommitSketchData(
  data: ExtendedSketchData | M4SketchData,
  precisionProfile: PrecisionProfileId,
): SketchData {
  // Exact equivalent of Math.max(PRECISION_PROFILES[precisionProfile].loopWeldToleranceMm, 1e-4)
  // without pulling the full PRECISION_PROFILES runtime table into the main-thread UI chunk.
  const tolMm = precisionProfile === 'leather' ? 5e-3 : 1e-4;

  const pointsById = new Map<SketchPointId, SketchPointEntity>();
  const usedIds = new Set<SketchEntityId>();
  for (const e of data.entities) {
    usedIds.add(e.id);
    if (e.kind === 'point') {
      pointsById.set(e.id, e);
    }
  }

  const allocId = (base: string): SketchEntityId => {
    let idx = 0;
    while (true) {
      const candidate = `${base}-${String(idx++)}`;
      if (!usedIds.has(candidate)) {
        usedIds.add(candidate);
        return candidate;
      }
    }
  };

  const canonicalEntities: SketchEntity[] = [];
  const loweredCurveIds = new Set<SketchEntityId>();

  for (const entity of data.entities) {
    if (entity.kind === 'spline') {
      loweredCurveIds.add(entity.id);
      const pts = discretizeSketchSpline2D(entity, pointsById, tolMm);
      if (pts.length < 2) {
        continue;
      }
      const chainPtIds: SketchPointId[] = [];
      for (let i = 0; i < pts.length; i++) {
        if (i === 0 && pointsById.has(entity.startPointId)) {
          chainPtIds.push(entity.startPointId);
          continue;
        }
        if (i === pts.length - 1 && !entity.closed && pointsById.has(entity.endPointId)) {
          chainPtIds.push(entity.endPointId);
          continue;
        }
        const ptId = allocId(`${entity.id}-p`);
        const [x, y] = pts[i]!;
        canonicalEntities.push({
          id: ptId,
          kind: 'point',
          x: Object.is(x, -0) ? 0 : x,
          y: Object.is(y, -0) ? 0 : y,
          construction: entity.construction,
          fixed: true,
        });
        chainPtIds.push(ptId);
      }
      for (let i = 0; i < chainPtIds.length - 1; i++) {
        canonicalEntities.push({
          id: allocId(`${entity.id}-l`),
          kind: 'line',
          startPointId: chainPtIds[i]!,
          endPointId: chainPtIds[i + 1]!,
          construction: entity.construction,
        });
      }
      continue;
    }

    if (entity.kind !== 'ellipse') {
      canonicalEntities.push({ ...entity });
      continue;
    }

    loweredCurveIds.add(entity.id);
    const center = pointsById.get(entity.centerPointId);
    if (center === undefined) {
      continue;
    }
    const maxAxis = Math.max(entity.majorRadius, entity.minorRadius);
    const ratio = Math.min(0.5, tolMm / Math.max(maxAxis, tolMm * 10));
    const halfStep = Math.acos(Math.max(-1, Math.min(1, 1 - ratio)));
    const segCount = Math.max(
      24,
      Math.min(256, Math.ceil(Math.PI / Math.max(halfStep, 1e-4))),
    );
    const cosR = Math.cos(entity.rotationRad);
    const sinR = Math.sin(entity.rotationRad);

    const loopPtIds: SketchPointId[] = [];
    for (let i = 0; i < segCount; i++) {
      const theta = (i * 2 * Math.PI) / segCount;
      const lx = entity.majorRadius * Math.cos(theta);
      const ly = entity.minorRadius * Math.sin(theta);
      const x = center.x + lx * cosR - ly * sinR;
      const y = center.y + lx * sinR + ly * cosR;
      const ptId = allocId(`${entity.id}-p`);
      canonicalEntities.push({
        id: ptId,
        kind: 'point',
        x: Object.is(x, -0) ? 0 : x,
        y: Object.is(y, -0) ? 0 : y,
        construction: entity.construction,
        fixed: true,
      });
      loopPtIds.push(ptId);
    }

    for (let i = 0; i < segCount; i++) {
      canonicalEntities.push({
        id: allocId(`${entity.id}-l`),
        kind: 'line',
        startPointId: loopPtIds[i]!,
        endPointId: loopPtIds[(i + 1) % segCount]!,
        construction: entity.construction,
      });
    }
  }

  const canonicalConstraints: SketchConstraint[] = [];
  for (const c of data.constraints) {
    if (c.kind === 'symmetric' || c.kind === 'collinear' || c.kind === 'g2') {
      continue;
    }
    if (loweredCurveIds.size > 0 && constraintReferencesAny(c, loweredCurveIds)) {
      continue;
    }
    canonicalConstraints.push({ ...c });
  }

  return {
    plane: data.plane,
    entities: canonicalEntities,
    constraints: canonicalConstraints,
  };
}

function computeCircumcircle(
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
): { readonly center: Vec2; readonly radius: number; readonly ccw: boolean } | null {
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  const [x3, y3] = p3;
  const d = 2 * (x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2));
  if (Math.abs(d) < 1e-9) {
    return null;
  }
  const s1 = x1 * x1 + y1 * y1;
  const s2 = x2 * x2 + y2 * y2;
  const s3 = x3 * x3 + y3 * y3;
  const cx = (s1 * (y2 - y3) + s2 * (y3 - y1) + s3 * (y1 - y2)) / d;
  const cy = (s1 * (x3 - x2) + s2 * (x1 - x3) + s3 * (x2 - x1)) / d;
  const radius = Math.hypot(x1 - cx, y1 - cy);
  if (!Number.isFinite(radius) || radius < 1e-6) {
    return null;
  }
  // Arc passes from start (p1) through (p3) to end (p2):
  // CCW iff cross(through - start, end - start) > 0.
  const cross = (x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1);
  return {
    center: [cx, cy],
    radius,
    ccw: cross > 0,
  };
}

function extractMaxNumericSuffix(ids: readonly string[]): number {
  let maxVal = 0;
  for (const id of ids) {
    const match = /(\d+)$/.exec(id);
    if (match !== null) {
      const parsed = Number.parseInt(match[1]!, 10);
      if (Number.isFinite(parsed) && parsed > maxVal) {
        maxVal = parsed;
      }
    }
  }
  return maxVal;
}

function constraintReferencesAny(
  constraint: M4SketchConstraint,
  removedIds: ReadonlySet<SketchEntityId>,
): boolean {
  switch (constraint.kind) {
    case 'coincident':
      return removedIds.has(constraint.pointAId) || removedIds.has(constraint.pointBId);
    case 'fix':
      return removedIds.has(constraint.pointId);
    case 'horizontal':
    case 'vertical':
      return (
        (constraint.entityId !== undefined && removedIds.has(constraint.entityId)) ||
        (constraint.pointAId !== undefined && removedIds.has(constraint.pointAId)) ||
        (constraint.pointBId !== undefined && removedIds.has(constraint.pointBId))
      );
    case 'parallel':
    case 'perpendicular':
    case 'angle':
    case 'collinear':
      return removedIds.has(constraint.lineAId) || removedIds.has(constraint.lineBId);
    case 'tangent':
    case 'equal':
    case 'concentric':
    case 'g2':
      return removedIds.has(constraint.entityAId) || removedIds.has(constraint.entityBId);
    case 'midpoint':
    case 'pointOnLine':
      return removedIds.has(constraint.pointId) || removedIds.has(constraint.lineId);
    case 'pointOnCircle':
      return removedIds.has(constraint.pointId) || removedIds.has(constraint.circleOrArcId);
    case 'distance':
      return removedIds.has(constraint.pointAId) || removedIds.has(constraint.targetId);
    case 'horizontalDistance':
    case 'verticalDistance':
      return removedIds.has(constraint.pointAId) || removedIds.has(constraint.pointBId);
    case 'radius':
    case 'diameter':
      return removedIds.has(constraint.entityId);
    case 'symmetric':
      return (
        removedIds.has(constraint.pointAId) ||
        removedIds.has(constraint.pointBId) ||
        removedIds.has(constraint.mirrorLineId)
      );
  }
}

/**
 * Interactive 2D parametric sketch authoring controller managing tool state machines,
 * priority snapping, 60 FPS Worker drag-to-solve previewing, and sketch-local undo/redo.
 */
export class SketchSessionController {
  readonly #workerClient: CadWorkerClient;
  readonly #onChange: (snapshot: SketchSessionSnapshot) => void;

  #active = false;
  #editingFeatureId: FeatureId | null = null;
  #planeRef: SketchPlaneRef | null = null;
  #frame: SketchPlaneFrame | null = null;
  #precisionProfile: PrecisionProfileId = 'machining';
  #displayUnit: DisplayUnit = 'mm';

  #entities: M4SketchEntity[] = [];
  #constraints: M4SketchConstraint[] = [];
  #solveResult: SketchSolveResult<M4SketchEntity> | null = null;
  #profiles: readonly SketchProfileRegion[] = [];

  #activeTool: SketchToolId = 'select';
  #constructionMode = false;
  #selectedEntityIds = new Set<SketchEntityId>();
  #selectedConstraintIds = new Set<SketchConstraintId>();
  #undoStack: HistoryEntry[] = [];
  #redoStack: HistoryEntry[] = [];

  #stroke: ToolStrokeState = { kind: 'idle' };
  #drag: PendingDragState | null = null;
  #editingDimensionId: SketchConstraintId | null = null;
  #snap: SnapResult = EMPTY_SNAP;
  #cursorCoords: Vec2 | null = null;
  #statusMessage: SketchStatusMessage | null = null;

  #polygonSides = 6;
  #polygonMode: RegularPolygonMode = 'inscribed';
  #filletRadiusMm = 3;
  #arcSlotWidthMm = 6;

  #nextEntitySeq = 1;
  #nextConstraintSeq = 1;
  #solveGeneration = 0;
  #commitGeneration = 0;
  #lastSolvePromise: Promise<void> = Promise.resolve();

  constructor(
    workerClient: CadWorkerClient,
    onChange: (snapshot: SketchSessionSnapshot) => void,
  ) {
    this.#workerClient = workerClient;
    this.#onChange = onChange;
  }

  #allocEntityId(prefix: string): SketchEntityId {
    return `${prefix}-${String(this.#nextEntitySeq++)}`;
  }

  #allocConstraintId(prefix: string): SketchConstraintId {
    return `${prefix}-${String(this.#nextConstraintSeq++)}`;
  }

  #findPoint(id: SketchPointId): SketchPointEntity | undefined {
    const found = this.#entities.find((e) => e.id === id && e.kind === 'point');
    return found?.kind === 'point' ? found : undefined;
  }

  #pushUndo(entry?: HistoryEntry): void {
    this.#undoStack.push(entry ?? cloneHistoryEntry(this.#entities, this.#constraints));
    this.#redoStack.length = 0;
  }

  #computeRubberBand(): SketchRubberBand | null {
    if (this.#cursorCoords === null) {
      return null;
    }
    const target: Vec2 = [this.#snap.x, this.#snap.y];
    switch (this.#stroke.kind) {
      case 'idle':
      case 'dim-point':
      case 'dim-line':
      case 'fillet-line':
        return null;
      case 'line-chain':
        return { kind: 'line', start: this.#stroke.currentPos, end: target };
      case 'rect-first':
        return { kind: 'rectangle', corner0: this.#stroke.corner0, corner1: target };
      case 'circle-center': {
        const radius = Math.hypot(
          target[0] - this.#stroke.center[0],
          target[1] - this.#stroke.center[1],
        );
        return { kind: 'circle', center: this.#stroke.center, radius };
      }
      case 'arc-start':
        return { kind: 'arc-chord', start: this.#stroke.start, end: target };
      case 'arc-end': {
        const circle = computeCircumcircle(this.#stroke.start, this.#stroke.end, target);
        if (circle === null) {
          return { kind: 'arc-chord', start: this.#stroke.start, end: this.#stroke.end };
        }
        return {
          kind: 'arc-preview',
          center: circle.center,
          start: this.#stroke.start,
          end: this.#stroke.end,
          radius: circle.radius,
          ccw: circle.ccw,
        };
      }
      case 'ellipse-center':
        return { kind: 'line', start: this.#stroke.center, end: target };
      case 'ellipse-major': {
        const dx = target[0] - this.#stroke.center[0];
        const dy = target[1] - this.#stroke.center[1];
        const perp = Math.abs(
          -dx * Math.sin(this.#stroke.rotationRad) + dy * Math.cos(this.#stroke.rotationRad),
        );
        const minorRadius = Math.max(perp, Math.hypot(dx, dy) * 0.2, 0.5);
        return {
          kind: 'ellipse',
          center: this.#stroke.center,
          majorRadius: this.#stroke.majorRadius,
          minorRadius,
          rotationRad: this.#stroke.rotationRad,
        };
      }
      case 'slot-start':
        return { kind: 'line', start: this.#stroke.startCenter, end: target };
      case 'slot-end':
        return { kind: 'line', start: this.#stroke.startCenter, end: this.#stroke.endCenter };
      case 'arc-slot-center': {
        const radius = Math.hypot(
          target[0] - this.#stroke.center[0],
          target[1] - this.#stroke.center[1],
        );
        return { kind: 'circle', center: this.#stroke.center, radius };
      }
      case 'arc-slot-start':
        return {
          kind: 'arc-preview',
          center: this.#stroke.center,
          start: this.#stroke.startPt,
          end: [
            this.#stroke.center[0] +
              this.#stroke.radius *
                Math.cos(
                  Math.atan2(
                    target[1] - this.#stroke.center[1],
                    target[0] - this.#stroke.center[0],
                  ),
                ),
            this.#stroke.center[1] +
              this.#stroke.radius *
                Math.sin(
                  Math.atan2(
                    target[1] - this.#stroke.center[1],
                    target[0] - this.#stroke.center[0],
                  ),
                ),
          ],
          radius: this.#stroke.radius,
          ccw: true,
        };
      case 'polygon-center': {
        const dx = target[0] - this.#stroke.center[0];
        const dy = target[1] - this.#stroke.center[1];
        const radius = Math.hypot(dx, dy);
        if (radius < 1e-4) {
          return null;
        }
        return {
          kind: 'polygon',
          vertices: computePolygonVertices(
            this.#stroke.center,
            this.#polygonSides,
            radius,
            Math.atan2(dy, dx),
            this.#polygonMode,
          ),
        };
      }
      case 'spline-draw':
        return {
          kind: 'spline',
          mode: this.#stroke.mode,
          points: this.#stroke.points,
          previewPoint: target,
        };
    }
  }

  #emit(): void {
    this.#onChange(this.getSnapshot());
  }

  #requestSolve(
    extractProfiles: boolean,
    dragTarget?: { readonly pointId: SketchPointId; readonly targetX: number; readonly targetY: number },
  ): void {
    if (!this.#active) {
      return;
    }
    if (dragTarget === undefined) {
      this.#commitGeneration += 1;
    }
    const gen = ++this.#solveGeneration;
    const commitGen = this.#commitGeneration;
    const entitiesCopy = this.#entities.map(cloneEntity);
    const constraintsCopy = this.#constraints.map(cloneConstraint);
    const promise = this.#workerClient
      .solveSketchPreview({
        entities: entitiesCopy,
        constraints: constraintsCopy,
        precisionProfile: this.#precisionProfile,
        ...(dragTarget !== undefined ? { dragTarget } : {}),
        extractProfiles,
      })
      .then((result: SketchSolvePreviewResult | null) => {
        if (result === null || !this.#active) {
          return;
        }
        if (commitGen !== this.#commitGeneration) {
          return;
        }
        if (gen < this.#solveGeneration && dragTarget === undefined) {
          return;
        }
        this.#entities = result.solveResult.entities.map(cloneEntity);
        this.#solveResult = result.solveResult;
        if (result.profiles !== null) {
          this.#profiles = result.profiles;
        }
        if (
          result.solveResult.status === 'over_constrained_conflicting' ||
          result.solveResult.status === 'failed_to_converge'
        ) {
          this.#statusMessage = {
            kind: 'warning',
            text: `Conflicting sketch constraints (${String(result.solveResult.conflictingConstraintIds.length)}). Undo (Ctrl+Z) or remove a conflicting constraint.`,
          };
        } else if (
          this.#statusMessage !== null &&
          this.#statusMessage.text.startsWith('Conflicting sketch constraints')
        ) {
          this.#statusMessage = null;
        }
        this.#emit();
      })
      .catch((error: unknown) => {
        console.error('Sketch preview solve error:', error);
      });
    this.#lastSolvePromise = promise;
  }

  #addPointOrReuse(snap: SnapResult, construction: boolean): {
    readonly pointId: SketchPointId;
    readonly created: boolean;
    readonly pos: Vec2;
  } {
    if (snap.kind === 'point' && snap.targetPointId !== undefined) {
      const existing = this.#findPoint(snap.targetPointId);
      if (existing !== undefined) {
        return { pointId: existing.id, created: false, pos: [existing.x, existing.y] };
      }
    }
    const id = this.#allocEntityId('pt');
    const pt: SketchPointEntity = {
      id,
      kind: 'point',
      x: snap.x,
      y: snap.y,
      construction,
    };
    // Prevent any in-flight async solve from the previous gesture from overwriting this newly created point.
    this.#commitGeneration += 1;
    this.#entities.push(pt);
    this.#applySnapConstraintsForPoint(id, snap);
    return { pointId: id, created: true, pos: [snap.x, snap.y] };
  }

  #applySnapConstraintsForPoint(pointId: SketchPointId, snap: SnapResult): void {
    if (snap.kind === 'origin') {
      this.#constraints.push({
        id: this.#allocConstraintId('c-fix'),
        kind: 'fix',
        pointId,
        x: 0,
        y: 0,
        driving: true,
      });
      return;
    }
    if (snap.kind === 'midpoint' && snap.targetEntityId !== undefined) {
      this.#constraints.push({
        id: this.#allocConstraintId('c-mid'),
        kind: 'midpoint',
        pointId,
        lineId: snap.targetEntityId,
        driving: true,
      });
      return;
    }
    if (snap.kind === 'onCurve' && snap.targetEntityId !== undefined) {
      const target = this.#entities.find((e) => e.id === snap.targetEntityId);
      if (target?.kind === 'line') {
        this.#constraints.push({
          id: this.#allocConstraintId('c-pol'),
          kind: 'pointOnLine',
          pointId,
          lineId: target.id,
          driving: true,
        });
      } else if (target?.kind === 'circle' || target?.kind === 'arc') {
        this.#constraints.push({
          id: this.#allocConstraintId('c-poc'),
          kind: 'pointOnCircle',
          pointId,
          circleOrArcId: target.id,
          driving: true,
        });
      }
    }
  }

  #computeDimensionPickHint(): string | null {
    if (this.#activeTool !== 'dimension') {
      return null;
    }
    if (this.#stroke.kind === 'dim-point') {
      return 'Click second point or line to measure distance';
    }
    if (this.#stroke.kind === 'dim-line') {
      return 'Click second line to measure angle';
    }
    return 'Click line (length), circle/arc (radius), 2 points (distance), or Shift+2 lines (angle)';
  }

  getSnapshot(): SketchSessionSnapshot {
    return {
      active: this.#active,
      editingFeatureId: this.#editingFeatureId,
      planeRef: this.#planeRef,
      frame: this.#frame,
      entities: this.#entities,
      constraints: this.#constraints,
      solveResult: this.#solveResult,
      profiles: this.#profiles,
      activeTool: this.#activeTool,
      constructionMode: this.#constructionMode,
      selectedEntityIds: this.#selectedEntityIds,
      selectedConstraintIds: this.#selectedConstraintIds,
      canUndo: this.#undoStack.length > 0,
      canRedo: this.#redoStack.length > 0,
      rubberBand: this.#computeRubberBand(),
      snap: this.#snap,
      cursorCoords: this.#cursorCoords,
      isDragging: this.#drag !== null,
      editingDimensionId: this.#editingDimensionId,
      dimensionPickHint: this.#computeDimensionPickHint(),
      statusMessage: this.#statusMessage,
      polygonSides: this.#polygonSides,
      polygonMode: this.#polygonMode,
      filletRadiusMm: this.#filletRadiusMm,
      arcSlotWidthMm: this.#arcSlotWidthMm,
    };
  }

  setPolygonOptions(sides: number, mode: RegularPolygonMode): void {
    if (Number.isFinite(sides)) {
      this.#polygonSides = Math.max(3, Math.min(64, Math.round(sides)));
    }
    this.#polygonMode = mode;
    if (this.#active) {
      this.#emit();
    }
  }

  setFilletRadiusMm(radiusMm: number): void {
    if (Number.isFinite(radiusMm) && radiusMm > 0) {
      this.#filletRadiusMm = radiusMm;
      if (this.#active) {
        this.#emit();
      }
    }
  }

  setArcSlotWidthMm(widthMm: number): void {
    if (Number.isFinite(widthMm) && widthMm > 0) {
      this.#arcSlotWidthMm = widthMm;
      if (this.#active) {
        this.#emit();
      }
    }
  }

  clearStatusMessage(): void {
    if (!this.#active || this.#statusMessage === null) {
      return;
    }
    this.#statusMessage = null;
    this.#emit();
  }

  setPrecisionAndUnit(profile: PrecisionProfileId, unit: DisplayUnit): void {
    const profileChanged = this.#precisionProfile !== profile;
    this.#precisionProfile = profile;
    this.#displayUnit = unit;
    if (this.#active && profileChanged) {
      this.#requestSolve(true);
    }
  }

  startNewSketch(
    planeRef: SketchPlaneRef,
    frame: SketchPlaneFrame,
    profile: PrecisionProfileId,
    unit: DisplayUnit,
  ): void {
    this.#active = true;
    this.#editingFeatureId = null;
    this.#planeRef = planeRef;
    this.#frame = frame;
    this.#precisionProfile = profile;
    this.#displayUnit = unit;
    this.#entities = [];
    this.#constraints = [];
    this.#solveResult = null;
    this.#profiles = [];
    this.#activeTool = 'line';
    this.#constructionMode = false;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    this.#undoStack = [];
    this.#redoStack = [];
    this.#stroke = { kind: 'idle' };
    this.#drag = null;
    this.#editingDimensionId = null;
    this.#snap = EMPTY_SNAP;
    this.#cursorCoords = null;
    this.#statusMessage = null;
    this.#nextEntitySeq = 1;
    this.#nextConstraintSeq = 1;
    this.#commitGeneration += 1;
    this.#solveGeneration += 1;
    this.#emit();
    this.#requestSolve(true);
  }

  startEditSketch(
    featureId: FeatureId,
    data: SketchData | ExtendedSketchData | M4SketchData,
    frame: SketchPlaneFrame,
    initialSolve: SketchSolveResult<M4SketchEntity> | SketchSolveResult<ExtendedSketchEntity> | SketchSolveResult,
    initialProfiles: readonly SketchProfileRegion[],
    profile: PrecisionProfileId,
    unit: DisplayUnit,
  ): void {
    this.#active = true;
    this.#editingFeatureId = featureId;
    this.#planeRef = data.plane;
    this.#frame = frame;
    this.#precisionProfile = profile;
    this.#displayUnit = unit;
    this.#entities = initialSolve.entities.map(cloneEntity);
    this.#constraints = data.constraints.map(cloneConstraint);
    this.#solveResult = initialSolve as SketchSolveResult<M4SketchEntity>;
    this.#profiles = initialProfiles;
    this.#activeTool = 'select';
    this.#constructionMode = false;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    this.#undoStack = [];
    this.#redoStack = [];
    this.#stroke = { kind: 'idle' };
    this.#drag = null;
    this.#editingDimensionId = null;
    this.#snap = EMPTY_SNAP;
    this.#cursorCoords = null;
    this.#statusMessage = null;
    this.#nextEntitySeq = extractMaxNumericSuffix(this.#entities.map((e) => e.id)) + 1;
    this.#nextConstraintSeq = extractMaxNumericSuffix(this.#constraints.map((c) => c.id)) + 1;
    this.#commitGeneration += 1;
    this.#solveGeneration += 1;
    this.#emit();
  }

  closeSession(): void {
    this.#active = false;
    this.#editingFeatureId = null;
    this.#planeRef = null;
    this.#frame = null;
    this.#entities = [];
    this.#constraints = [];
    this.#solveResult = null;
    this.#profiles = [];
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    this.#undoStack = [];
    this.#redoStack = [];
    this.#stroke = { kind: 'idle' };
    this.#drag = null;
    this.#editingDimensionId = null;
    this.#snap = EMPTY_SNAP;
    this.#cursorCoords = null;
    this.#statusMessage = null;
    this.#commitGeneration += 1;
    this.#solveGeneration += 1;
    this.#emit();
  }

  async getFinalSketchData(): Promise<SketchData | null> {
    if (!this.#active || this.#planeRef === null) {
      return null;
    }
    await this.#lastSolvePromise;
    return toCommitSketchData(
      {
        plane: this.#planeRef,
        entities: this.#entities.map(cloneEntity),
        constraints: this.#constraints.map(cloneConstraint),
      },
      this.#precisionProfile,
    );
  }

  setTool(tool: SketchToolId): void {
    if (!this.#active) {
      return;
    }
    this.#cancelInProgressStroke();
    this.#editingDimensionId = null;
    this.#activeTool = tool;
    if (tool === 'dimension' && this.#selectedEntityIds.size > 0) {
      this.#tryCreateDimensionFromSelection();
    }
    this.#emit();
  }

  beginEditDimension(constraintId: SketchConstraintId): void {
    if (!this.#active) {
      return;
    }
    const found = this.#constraints.find((c) => c.id === constraintId);
    if (found === undefined || !isDimensionalConstraint(found)) {
      return;
    }
    this.#cancelInProgressStroke();
    this.#editingDimensionId = constraintId;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([constraintId]);
    this.#emit();
  }

  cancelEditDimension(): void {
    if (!this.#active || this.#editingDimensionId === null) {
      return;
    }
    this.#editingDimensionId = null;
    this.#emit();
  }

  commitDimensionValue(constraintId: SketchConstraintId, rawDisplayValue: number): boolean {
    if (!this.#active || !Number.isFinite(rawDisplayValue)) {
      return false;
    }
    const idx = this.#constraints.findIndex((c) => c.id === constraintId);
    if (idx < 0) {
      return false;
    }
    const target = this.#constraints[idx]!;
    if (!isDimensionalConstraint(target)) {
      return false;
    }

    let updated: DimensionalConstraint;
    if (target.kind === 'angle') {
      if (rawDisplayValue <= 0 || rawDisplayValue >= 180) {
        return false;
      }
      updated = { ...target, valueRad: (rawDisplayValue * Math.PI) / 180 };
    } else {
      const canonicalMm = toCanonicalMm(rawDisplayValue, this.#displayUnit);
      const allowSigned =
        (target.kind === 'horizontalDistance' || target.kind === 'verticalDistance') &&
        target.signed === true;
      if (!allowSigned && canonicalMm <= 1e-6) {
        return false;
      }
      updated = { ...target, value: canonicalMm };
    }

    this.#pushUndo();
    const next = this.#constraints.slice();
    next[idx] = updated;
    this.#constraints = next;
    this.#editingDimensionId = null;
    this.#emit();
    this.#requestSolve(true);
    return true;
  }

  toggleDimensionDriving(constraintId: SketchConstraintId): boolean {
    if (!this.#active) {
      return false;
    }
    const idx = this.#constraints.findIndex((c) => c.id === constraintId);
    if (idx < 0) {
      return false;
    }
    const target = this.#constraints[idx]!;
    if (!isDimensionalConstraint(target)) {
      return false;
    }
    this.#pushUndo();
    const next = this.#constraints.slice();
    next[idx] = { ...target, driving: !target.driving };
    this.#constraints = next;
    this.#emit();
    this.#requestSolve(true);
    return true;
  }

  #cancelInProgressStroke(): void {
    if (this.#stroke.kind === 'circle-center' && this.#stroke.createdCenter) {
      // Undo orphan center point created on first click
      this.#commitGeneration += 1;
      this.#removeEntitiesById(new Set([this.#stroke.centerPointId]));
    } else if (this.#stroke.kind === 'arc-start' && this.#stroke.createdStart) {
      this.#commitGeneration += 1;
      this.#removeEntitiesById(new Set([this.#stroke.startPointId]));
    } else if (this.#stroke.kind === 'arc-end') {
      const toRemove = new Set<SketchEntityId>();
      if (this.#stroke.createdStart) toRemove.add(this.#stroke.startPointId);
      if (this.#stroke.createdEnd) toRemove.add(this.#stroke.endPointId);
      if (toRemove.size > 0) {
        this.#commitGeneration += 1;
        this.#removeEntitiesById(toRemove);
      }
    }
    this.#stroke = { kind: 'idle' };
  }

  #removeEntitiesById(ids: ReadonlySet<SketchEntityId>): void {
    const allRemoved = new Set<SketchEntityId>(ids);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const e of this.#entities) {
        if (allRemoved.has(e.id)) {
          continue;
        }
        if (
          (e.kind === 'line' && (allRemoved.has(e.startPointId) || allRemoved.has(e.endPointId))) ||
          ((e.kind === 'circle' || e.kind === 'ellipse') && allRemoved.has(e.centerPointId)) ||
          (e.kind === 'arc' &&
            (allRemoved.has(e.centerPointId) ||
              allRemoved.has(e.startPointId) ||
              allRemoved.has(e.endPointId))) ||
          (e.kind === 'spline' && getSplinePointIds(e).some((pid) => allRemoved.has(pid)))
        ) {
          allRemoved.add(e.id);
          expanded = true;
        }
      }
    }
    this.#entities = this.#entities.filter((e) => !allRemoved.has(e.id));
    this.#constraints = this.#constraints.filter((c) => !constraintReferencesAny(c, allRemoved));
    if (
      this.#editingDimensionId !== null &&
      !this.#constraints.some((c) => c.id === this.#editingDimensionId)
    ) {
      this.#editingDimensionId = null;
    }
    for (const id of allRemoved) {
      this.#selectedEntityIds.delete(id);
    }
  }

  handleEscape(): void {
    if (!this.#active) {
      return;
    }
    if (this.#editingDimensionId !== null) {
      this.#editingDimensionId = null;
      this.#emit();
      return;
    }
    if (this.#drag !== null) {
      // Restore pre-drag state cleanly
      this.#entities = this.#drag.preDragHistory.entities.map(cloneEntity);
      this.#constraints = this.#drag.preDragHistory.constraints.map(cloneConstraint);
      this.#drag = null;
      this.#emit();
      this.#requestSolve(true);
      return;
    }
    if (this.#stroke.kind !== 'idle') {
      this.#cancelInProgressStroke();
      this.#emit();
      this.#requestSolve(true);
      return;
    }
    if (this.#activeTool !== 'select') {
      this.#activeTool = 'select';
      this.#emit();
      return;
    }
    if (this.#selectedEntityIds.size > 0 || this.#selectedConstraintIds.size > 0) {
      this.#selectedEntityIds = new Set();
      this.#selectedConstraintIds = new Set();
      this.#emit();
    }
  }

  toggleConstruction(): void {
    if (!this.#active) {
      return;
    }
    if (this.#selectedEntityIds.size > 0) {
      this.#pushUndo();
      let anyNonConstruction = false;
      for (const e of this.#entities) {
        if (this.#selectedEntityIds.has(e.id) && !e.construction) {
          anyNonConstruction = true;
          break;
        }
      }
      const nextValue = anyNonConstruction;
      this.#entities = this.#entities.map((e) =>
        this.#selectedEntityIds.has(e.id) ? { ...e, construction: nextValue } : e,
      );
      this.#emit();
      this.#requestSolve(true);
      return;
    }
    this.#constructionMode = !this.#constructionMode;
    this.#emit();
  }

  deleteSelected(): void {
    if (!this.#active) {
      return;
    }
    if (this.#selectedEntityIds.size === 0 && this.#selectedConstraintIds.size === 0) {
      return;
    }
    this.#pushUndo();
    if (this.#selectedConstraintIds.size > 0) {
      if (this.#editingDimensionId !== null && this.#selectedConstraintIds.has(this.#editingDimensionId)) {
        this.#editingDimensionId = null;
      }
      this.#constraints = this.#constraints.filter((c) => !this.#selectedConstraintIds.has(c.id));
      this.#selectedConstraintIds = new Set();
    }
    if (this.#selectedEntityIds.size > 0) {
      this.#removeEntitiesById(new Set(this.#selectedEntityIds));
    }
    this.#emit();
    this.#requestSolve(true);
  }

  undo(): void {
    if (!this.#active || this.#undoStack.length === 0) {
      return;
    }
    this.#cancelInProgressStroke();
    this.#drag = null;
    this.#editingDimensionId = null;
    const prev = this.#undoStack.pop()!;
    this.#redoStack.push(cloneHistoryEntry(this.#entities, this.#constraints));
    this.#entities = prev.entities.map(cloneEntity);
    this.#constraints = prev.constraints.map(cloneConstraint);
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    this.#emit();
    this.#requestSolve(true);
  }

  redo(): void {
    if (!this.#active || this.#redoStack.length === 0) {
      return;
    }
    this.#cancelInProgressStroke();
    this.#drag = null;
    this.#editingDimensionId = null;
    const next = this.#redoStack.pop()!;
    this.#undoStack.push(cloneHistoryEntry(this.#entities, this.#constraints));
    this.#entities = next.entities.map(cloneEntity);
    this.#constraints = next.constraints.map(cloneConstraint);
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    this.#emit();
    this.#requestSolve(true);
  }

  canApplyConstraint(kind: GeometricConstraintKind): boolean {
    if (!this.#active) {
      return false;
    }
    const selected = this.#entities.filter((e) => this.#selectedEntityIds.has(e.id));
    const points = selected.filter((e): e is SketchPointEntity => e.kind === 'point');
    const lines = selected.filter((e): e is SketchLineEntity => e.kind === 'line');
    const circlesOrArcs = selected.filter(
      (e): e is SketchCircleEntity | SketchArcEntity => e.kind === 'circle' || e.kind === 'arc',
    );
    const ellipses = selected.filter((e): e is SketchEllipseEntity => e.kind === 'ellipse');
    const splines = selected.filter((e): e is SketchSplineEntity => e.kind === 'spline');
    const arcs = selected.filter((e): e is SketchArcEntity => e.kind === 'arc');

    switch (kind) {
      case 'fix':
        return points.length >= 1 || circlesOrArcs.length >= 1 || ellipses.length >= 1;
      case 'coincident':
        return points.length === 2;
      case 'horizontal':
      case 'vertical':
        return lines.length >= 1 || points.length === 2;
      case 'parallel':
      case 'perpendicular':
      case 'collinear':
        return lines.length === 2;
      case 'equal':
        return lines.length === 2 || circlesOrArcs.length === 2;
      case 'concentric':
        return circlesOrArcs.length === 2;
      case 'tangent':
        return (
          (lines.length === 1 && circlesOrArcs.length === 1) || circlesOrArcs.length === 2
        );
      case 'midpoint':
        return points.length === 1 && lines.length === 1;
      case 'symmetric':
        return points.length === 2 && lines.length === 1;
      case 'g2': {
        const nonPointCount = selected.filter((e) => e.kind !== 'point').length;
        return (
          nonPointCount === 2 &&
          (splines.length === 2 || (splines.length === 1 && (lines.length === 1 || arcs.length === 1)))
        );
      }
    }
  }

  applyConstraint(kind: GeometricConstraintKind): boolean {
    if (!this.canApplyConstraint(kind)) {
      if (kind === 'g2' && this.#active) {
        this.#statusMessage = {
          kind: 'warning',
          text: 'G2 curvature continuity requires selecting 1 spline + 1 spline, arc, or line.',
        };
        this.#emit();
      }
      return false;
    }
    const selected = this.#entities.filter((e) => this.#selectedEntityIds.has(e.id));
    const points = selected.filter((e): e is SketchPointEntity => e.kind === 'point');
    const lines = selected.filter((e): e is SketchLineEntity => e.kind === 'line');
    const circlesOrArcs = selected.filter(
      (e): e is SketchCircleEntity | SketchArcEntity => e.kind === 'circle' || e.kind === 'arc',
    );
    const ellipses = selected.filter((e): e is SketchEllipseEntity => e.kind === 'ellipse');
    const splines = selected.filter((e): e is SketchSplineEntity => e.kind === 'spline');
    const arcs = selected.filter((e): e is SketchArcEntity => e.kind === 'arc');

    this.#pushUndo();
    this.#statusMessage = null;

    switch (kind) {
      case 'fix': {
        if (points.length >= 1) {
          for (const pt of points) {
            this.#constraints.push({
              id: this.#allocConstraintId('c-fix'),
              kind: 'fix',
              pointId: pt.id,
              x: pt.x,
              y: pt.y,
              driving: true,
            });
          }
        } else {
          for (const ca of [...circlesOrArcs, ...ellipses]) {
            const center = this.#findPoint(ca.centerPointId);
            if (center !== undefined) {
              this.#constraints.push({
                id: this.#allocConstraintId('c-fix'),
                kind: 'fix',
                pointId: center.id,
                x: center.x,
                y: center.y,
                driving: true,
              });
            }
          }
        }
        break;
      }
      case 'coincident': {
        this.#constraints.push({
          id: this.#allocConstraintId('c-coinc'),
          kind: 'coincident',
          pointAId: points[0]!.id,
          pointBId: points[1]!.id,
          driving: true,
        });
        break;
      }
      case 'horizontal':
      case 'vertical': {
        if (lines.length >= 1) {
          for (const line of lines) {
            this.#constraints.push({
              id: this.#allocConstraintId(kind === 'horizontal' ? 'c-h' : 'c-v'),
              kind,
              entityId: line.id,
              driving: true,
            });
          }
        } else {
          this.#constraints.push({
            id: this.#allocConstraintId(kind === 'horizontal' ? 'c-h' : 'c-v'),
            kind,
            pointAId: points[0]!.id,
            pointBId: points[1]!.id,
            driving: true,
          });
        }
        break;
      }
      case 'parallel':
      case 'perpendicular':
      case 'collinear': {
        this.#constraints.push({
          id: this.#allocConstraintId(
            kind === 'parallel' ? 'c-par' : kind === 'perpendicular' ? 'c-perp' : 'c-coll',
          ),
          kind,
          lineAId: lines[0]!.id,
          lineBId: lines[1]!.id,
          driving: true,
        });
        break;
      }
      case 'equal': {
        const pair = lines.length === 2 ? [lines[0]!.id, lines[1]!.id] : [circlesOrArcs[0]!.id, circlesOrArcs[1]!.id];
        this.#constraints.push({
          id: this.#allocConstraintId('c-eq'),
          kind: 'equal',
          entityAId: pair[0]!,
          entityBId: pair[1]!,
          driving: true,
        });
        break;
      }
      case 'concentric': {
        this.#constraints.push({
          id: this.#allocConstraintId('c-conc'),
          kind: 'concentric',
          entityAId: circlesOrArcs[0]!.id,
          entityBId: circlesOrArcs[1]!.id,
          driving: true,
        });
        break;
      }
      case 'tangent': {
        const [aId, bId] =
          lines.length === 1
            ? [lines[0]!.id, circlesOrArcs[0]!.id]
            : [circlesOrArcs[0]!.id, circlesOrArcs[1]!.id];
        this.#constraints.push({
          id: this.#allocConstraintId('c-tan'),
          kind: 'tangent',
          entityAId: aId,
          entityBId: bId,
          mode: 'auto',
          driving: true,
        });
        break;
      }
      case 'midpoint': {
        this.#constraints.push({
          id: this.#allocConstraintId('c-mid'),
          kind: 'midpoint',
          pointId: points[0]!.id,
          lineId: lines[0]!.id,
          driving: true,
        });
        break;
      }
      case 'symmetric': {
        this.#constraints.push({
          id: this.#allocConstraintId('c-sym'),
          kind: 'symmetric',
          pointAId: points[0]!.id,
          pointBId: points[1]!.id,
          mirrorLineId: lines[0]!.id,
          driving: true,
        });
        break;
      }
      case 'g2': {
        const entityA = splines[0]!;
        const entityB = splines.length === 2 ? splines[1]! : (lines[0] ?? arcs[0])!;
        this.#constraints.push({
          id: this.#allocConstraintId('c-g2'),
          kind: 'g2',
          entityAId: entityA.id,
          entityBId: entityB.id,
          driving: true,
        });
        break;
      }
    }

    this.#emit();
    this.#requestSolve(true);
    return true;
  }

  commitActiveSpline(): boolean {
    if (!this.#active || this.#stroke.kind !== 'spline-draw') {
      return false;
    }
    const { mode, points, snapStartPointId, snapEndPointId } = this.#stroke;
    if (points.length < 3) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Spline requires at least 3 points (click additional points or press Esc to cancel).',
      };
      this.#emit();
      return false;
    }
    const prefix = `${mode === 'fitPoint' ? 'fspline' : 'spline'}-${String(this.#nextEntitySeq++)}`;
    const prims =
      mode === 'fitPoint'
        ? createFitPointSplinePrimitives(points, {
            idPrefix: prefix,
            construction: this.#constructionMode,
          })
        : createControlPointSplinePrimitives(points, {
            idPrefix: prefix,
            construction: this.#constructionMode,
          });

    this.#pushUndo();
    this.#stroke = { kind: 'idle' };
    this.#statusMessage = null;

    const firstId = prims.pointIds[0]!;
    const lastId = prims.pointIds[prims.pointIds.length - 1]!;
    const reuseStart =
      snapStartPointId !== undefined && this.#findPoint(snapStartPointId) !== undefined
        ? snapStartPointId
        : null;
    const reuseEnd =
      snapEndPointId !== undefined &&
      snapEndPointId !== reuseStart &&
      this.#findPoint(snapEndPointId) !== undefined
        ? snapEndPointId
        : null;

    const mappedPointIds = prims.pointIds.map((pid, idx) => {
      if (idx === 0 && reuseStart !== null) return reuseStart;
      if (idx === prims.pointIds.length - 1 && reuseEnd !== null) return reuseEnd;
      return pid;
    });

    for (const ent of prims.entities) {
      if (ent.kind === 'point') {
        if ((ent.id === firstId && reuseStart !== null) || (ent.id === lastId && reuseEnd !== null)) {
          continue;
        }
        this.#entities.push(ent);
      } else {
        const splineEnt: SketchSplineEntity = {
          ...ent,
          startPointId: mappedPointIds[0]!,
          endPointId: mappedPointIds[mappedPointIds.length - 1]!,
          ...(ent.mode === 'controlPoint'
            ? { controlPointIds: mappedPointIds }
            : { fitPointIds: mappedPointIds }),
        };
        this.#entities.push(splineEnt);
      }
    }

    this.#selectedEntityIds = new Set([prims.splineId]);
    this.#selectedConstraintIds = new Set();
    this.#emit();
    this.#requestSolve(true);
    return true;
  }

  #currentExtendedSketch(): ExtendedSketchData {
    return {
      plane: this.#planeRef ?? { kind: 'origin', plane: 'XY' },
      entities: this.#entities
        .filter((e): e is ExtendedSketchEntity => e.kind !== 'spline')
        .map((e) => ({ ...e })),
      constraints: this.#constraints
        .filter((c): c is ExtendedSketchConstraint => c.kind !== 'g2')
        .map((c) => ({ ...c })),
    };
  }

  #commitModifiedSketch(
    nextSketch: ExtendedSketchData,
    warnings: readonly string[],
    infoMessage?: string,
  ): void {
    this.#pushUndo();
    this.#entities = nextSketch.entities.map(cloneEntity);
    this.#constraints = nextSketch.constraints.map(cloneConstraint);
    this.#nextEntitySeq = Math.max(
      this.#nextEntitySeq,
      extractMaxNumericSuffix(this.#entities.map((e) => e.id)) + 1,
    );
    this.#nextConstraintSeq = Math.max(
      this.#nextConstraintSeq,
      extractMaxNumericSuffix(this.#constraints.map((c) => c.id)) + 1,
    );
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set();
    if (warnings.length > 0) {
      this.#statusMessage = { kind: 'warning', text: warnings[0]! };
    } else if (infoMessage !== undefined) {
      this.#statusMessage = { kind: 'info', text: infoMessage };
    } else {
      this.#statusMessage = null;
    }
    this.#emit();
    this.#requestSolve(true);
  }

  #handleOperationError(error: unknown): false {
    const text =
      error instanceof SketchModifyError || error instanceof SketchProjectTextError
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
    this.#statusMessage = { kind: 'error', text };
    this.#emit();
    return false;
  }

  applyOffset(distanceMm: number): boolean {
    if (!this.#active) {
      return false;
    }
    const entityIds = this.#entities
      .filter((e) => this.#selectedEntityIds.has(e.id) && e.kind !== 'point')
      .map((e) => e.id);
    if (entityIds.length === 0) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select one or more lines, arcs, or circles before applying Offset.',
      };
      this.#emit();
      return false;
    }
    try {
      const res = offsetSketchEntities(this.#currentExtendedSketch(), {
        entityIds,
        distance: distanceMm,
        construction: this.#constructionMode,
        idPrefix: `offset-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(res.sketch, res.warnings);
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  applyMirror(explicitMirrorLineId?: SketchEntityId): boolean {
    if (!this.#active) {
      return false;
    }
    const orderedIds = Array.from(this.#selectedEntityIds);
    const entityById = new Map(this.#entities.map((e) => [e.id, e] as const));
    let mirrorLineId: SketchEntityId | undefined = explicitMirrorLineId;

    if (mirrorLineId === undefined) {
      const selectedLines = orderedIds
        .map((id) => entityById.get(id))
        .filter((e): e is SketchLineEntity => e?.kind === 'line');
      const constructionLine = selectedLines.find((l) => l.construction);
      if (constructionLine !== undefined) {
        mirrorLineId = constructionLine.id;
      } else if (selectedLines.length >= 1) {
        mirrorLineId = selectedLines[selectedLines.length - 1]!.id;
      }
    }

    if (mirrorLineId === undefined) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select entities to mirror plus a mirror line (construction line or last selected line).',
      };
      this.#emit();
      return false;
    }

    const entityIds = orderedIds.filter((id) => id !== mirrorLineId);
    if (entityIds.length === 0) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select at least one entity to mirror in addition to the mirror line.',
      };
      this.#emit();
      return false;
    }

    try {
      const res = mirrorSketchEntities(this.#currentExtendedSketch(), {
        entityIds,
        mirrorLineId,
        constrainSymmetric: true,
        idPrefix: `mirror-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(res.sketch, res.warnings);
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  applyLinearPattern(params: {
    readonly count: number;
    readonly spacingMm: number;
    readonly direction?: Vec2 | undefined;
    readonly count2?: number | undefined;
    readonly spacing2Mm?: number | undefined;
    readonly direction2?: Vec2 | undefined;
  }): boolean {
    if (!this.#active) {
      return false;
    }
    const entityIds = this.#entities
      .filter((e) => this.#selectedEntityIds.has(e.id) && e.kind !== 'point')
      .map((e) => e.id);
    if (entityIds.length === 0) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select one or more sketch entities before applying Linear Pattern.',
      };
      this.#emit();
      return false;
    }
    try {
      const res = linearPatternSketchEntities(this.#currentExtendedSketch(), {
        entityIds,
        direction: params.direction ?? [1, 0],
        spacing: params.spacingMm,
        count: params.count,
        ...(params.count2 !== undefined ? { count2: params.count2 } : {}),
        ...(params.spacing2Mm !== undefined ? { spacing2: params.spacing2Mm } : {}),
        ...(params.direction2 !== undefined ? { direction2: params.direction2 } : {}),
        idPrefix: `lpat-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(res.sketch, res.warnings);
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  applyCircularPattern(params: {
    readonly count: number;
    readonly center: Vec2;
    readonly totalAngleRad?: number | undefined;
  }): boolean {
    if (!this.#active) {
      return false;
    }
    const entityIds = this.#entities
      .filter((e) => this.#selectedEntityIds.has(e.id) && e.kind !== 'point')
      .map((e) => e.id);
    if (entityIds.length === 0) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select one or more sketch entities before applying Circular Pattern.',
      };
      this.#emit();
      return false;
    }
    try {
      const res = circularPatternSketchEntities(this.#currentExtendedSketch(), {
        entityIds,
        center: params.center,
        count: params.count,
        ...(params.totalAngleRad !== undefined
          ? { spacing: { kind: 'totalSpan', totalAngleRad: params.totalAngleRad } }
          : { spacing: { kind: 'equalFullCircle' } }),
        idPrefix: `cpat-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(res.sketch, res.warnings);
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  applyFilletSelected(radiusMm?: number): boolean {
    if (!this.#active) {
      return false;
    }
    const radius = radiusMm ?? this.#filletRadiusMm;
    if (Number.isFinite(radius) && radius > 0) {
      this.#filletRadiusMm = radius;
    }
    const selectedLines = this.#entities.filter(
      (e): e is SketchLineEntity => this.#selectedEntityIds.has(e.id) && e.kind === 'line',
    );
    if (selectedLines.length !== 2) {
      this.#statusMessage = {
        kind: 'warning',
        text: 'Select 2 lines sharing a corner (or use the Fillet tool and click two lines).',
      };
      this.#emit();
      return false;
    }
    try {
      const res = filletSketchCorner(this.#currentExtendedSketch(), {
        lineAId: selectedLines[0]!.id,
        lineBId: selectedLines[1]!.id,
        radius,
        constrain: true,
        idPrefix: `fillet-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(res.sketch, res.warnings);
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  projectEdges(
    edges: readonly ProjectableEdgeInput[],
    options?: ProjectEdgesToSketchOptions,
  ): boolean {
    if (!this.#active || this.#frame === null) {
      return false;
    }
    try {
      const res = projectEdgesToSketch(this.#currentExtendedSketch(), this.#frame, edges, {
        construction: this.#constructionMode,
        idPrefix: `proj-${String(this.#nextEntitySeq++)}`,
        ...options,
      });
      if (res.createdEntityIds.length === 0) {
        this.#statusMessage = {
          kind: 'warning',
          text:
            res.warnings[0] ??
            'No edges projected onto the active sketch plane (all edges were perpendicular or empty).',
        };
        this.#emit();
        return false;
      }
      const summary =
        res.skippedEdgeCount > 0
          ? `Projected ${String(res.projectedEdgeCount)} edge(s); skipped ${String(res.skippedEdgeCount)} perpendicular/duplicate edge(s).`
          : `Projected ${String(res.projectedEdgeCount)} edge(s) onto sketch plane.`;
      this.#commitModifiedSketch(
        res.sketch,
        res.skippedEdgeCount > 0 ? [summary] : [],
        res.skippedEdgeCount === 0 ? summary : undefined,
      );
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  addVectorText(
    params: Omit<SketchVectorTextParams, 'construction' | 'idPrefix'> & {
      readonly construction?: boolean | undefined;
    },
  ): boolean {
    if (!this.#active) {
      return false;
    }
    try {
      const res = createSketchVectorText(this.#currentExtendedSketch(), {
        ...params,
        construction: params.construction ?? this.#constructionMode,
        idPrefix: `text-${String(this.#nextEntitySeq++)}`,
      });
      this.#commitModifiedSketch(
        res.sketch,
        res.warnings,
        `Added ${params.mode === 'outline' ? 'outline' : 'stroke'} text "${params.text}" (${String(res.glyphCount)} glyph(s)).`,
      );
      return true;
    } catch (error: unknown) {
      return this.#handleOperationError(error);
    }
  }

  #computeSnapForPointer(
    rawU: number,
    rawV: number,
    mmPerPx: number,
    altKey: boolean,
  ): SnapResult {
    const excludePointIds = new Set<SketchPointId>();
    let anchorPoint: Vec2 | undefined;
    let previousLine: { readonly id: SketchEntityId; readonly dir: Vec2 } | undefined;
    let startPointId: SketchPointId | undefined;

    if (this.#drag !== null) {
      excludePointIds.add(this.#drag.pointId);
    } else if (this.#stroke.kind === 'line-chain') {
      anchorPoint = this.#stroke.currentPos;
      startPointId = this.#stroke.currentPointId;
      if (this.#stroke.previousLine !== null) {
        previousLine = this.#stroke.previousLine;
      }
    }

    return resolveSketchSnap(rawU, rawV, {
      entities: this.#entities,
      mmPerPx,
      displayUnit: this.#displayUnit,
      suppressSnap: altKey,
      gridSnapEnabled: this.#drag === null,
      ...(excludePointIds.size > 0 ? { excludePointIds } : {}),
      ...(anchorPoint !== undefined ? { anchorPoint } : {}),
      ...(previousLine !== undefined ? { previousLine } : {}),
      ...(startPointId !== undefined ? { startPointId } : {}),
    });
  }

  handlePointerMove(rawU: number, rawV: number, mmPerPx: number, altKey: boolean): void {
    if (!this.#active) {
      return;
    }
    this.#cursorCoords = [rawU, rawV];
    this.#snap = this.#computeSnapForPointer(rawU, rawV, mmPerPx, altKey);

    if (this.#drag !== null) {
      const targetX = this.#snap.kind !== 'none' && this.#snap.kind !== 'grid' ? this.#snap.x : rawU;
      const targetY = this.#snap.kind !== 'none' && this.#snap.kind !== 'grid' ? this.#snap.y : rawV;
      const dist = Math.hypot(
        targetX - this.#drag.startCoords[0],
        targetY - this.#drag.startCoords[1],
      );
      if (dist > 1e-4) {
        this.#drag.moved = true;
      }
      this.#drag.lastTarget = [targetX, targetY];
      // Dispatch 60 FPS single-slot coalesced preview solve with ZERO undo pushes
      this.#requestSolve(false, {
        pointId: this.#drag.pointId,
        targetX,
        targetY,
      });
      this.#emit();
      return;
    }

    this.#emit();
  }

  handlePointerDown(
    rawU: number,
    rawV: number,
    mmPerPx: number,
    modifiers: { readonly shiftKey: boolean; readonly altKey: boolean },
    hit: {
      readonly pointId: SketchPointId | null;
      readonly entityId: SketchEntityId | null;
      readonly constraintId: SketchConstraintId | null;
    },
  ): void {
    if (!this.#active) {
      return;
    }
    this.#cursorCoords = [rawU, rawV];
    this.#snap = this.#computeSnapForPointer(rawU, rawV, mmPerPx, modifiers.altKey);

    if (this.#activeTool === 'select') {
      this.#handleSelectPointerDown(modifiers.shiftKey, hit);
      return;
    }

    if (this.#activeTool === 'dimension') {
      this.#handleDimensionPointerDown(modifiers.shiftKey, hit);
      return;
    }

    const snap = this.#snap;
    switch (this.#activeTool) {
      case 'point': {
        this.#pushUndo();
        this.#addPointOrReuse(snap, this.#constructionMode);
        this.#emit();
        this.#requestSolve(true);
        break;
      }

      case 'line': {
        if (this.#stroke.kind !== 'line-chain') {
          this.#pushUndo();
          const started = this.#addPointOrReuse(snap, this.#constructionMode);
          this.#stroke = {
            kind: 'line-chain',
            currentPointId: started.pointId,
            currentPos: started.pos,
            previousLine: null,
          };
          this.#emit();
          return;
        }

        const startId = this.#stroke.currentPointId;
        const startPos = this.#stroke.currentPos;
        if (Math.hypot(snap.x - startPos[0], snap.y - startPos[1]) < 1e-4) {
          return;
        }
        this.#pushUndo();
        const ended = this.#addPointOrReuse(snap, this.#constructionMode);
        if (ended.pointId === startId) {
          this.#stroke = { kind: 'idle' };
          this.#emit();
          return;
        }

        const lineId = this.#allocEntityId('line');
        this.#entities.push({
          id: lineId,
          kind: 'line',
          startPointId: startId,
          endPointId: ended.pointId,
          construction: this.#constructionMode,
        });

        // Auto-inferred orientation constraints
        if (snap.kind === 'horizontal') {
          this.#constraints.push({
            id: this.#allocConstraintId('c-h'),
            kind: 'horizontal',
            entityId: lineId,
            driving: true,
          });
        } else if (snap.kind === 'vertical') {
          this.#constraints.push({
            id: this.#allocConstraintId('c-v'),
            kind: 'vertical',
            entityId: lineId,
            driving: true,
          });
        } else if (snap.kind === 'perpendicular' && snap.targetEntityId !== undefined) {
          this.#constraints.push({
            id: this.#allocConstraintId('c-perp'),
            kind: 'perpendicular',
            lineAId: snap.targetEntityId,
            lineBId: lineId,
            driving: true,
          });
        } else if (snap.kind === 'tangent' && snap.targetEntityId !== undefined) {
          this.#constraints.push({
            id: this.#allocConstraintId('c-tan'),
            kind: 'tangent',
            entityAId: snap.targetEntityId,
            entityBId: lineId,
            mode: 'auto',
            driving: true,
          });
        }

        // End chain cleanly when closing onto an existing point; otherwise continue polyline.
        if (!ended.created) {
          this.#stroke = { kind: 'idle' };
        } else {
          this.#stroke = {
            kind: 'line-chain',
            currentPointId: ended.pointId,
            currentPos: ended.pos,
            previousLine: {
              id: lineId,
              dir: [ended.pos[0] - startPos[0], ended.pos[1] - startPos[1]],
            },
          };
        }
        this.#emit();
        this.#requestSolve(true);
        break;
      }

      case 'rectangle': {
        if (this.#stroke.kind !== 'rect-first') {
          this.#stroke = {
            kind: 'rect-first',
            corner0: [snap.x, snap.y],
            snap0: snap,
          };
          this.#emit();
          return;
        }

        const [x0, y0] = this.#stroke.corner0;
        const x1 = snap.x;
        const y1 = snap.y;
        if (Math.abs(x1 - x0) < 1e-4 || Math.abs(y1 - y0) < 1e-4) {
          return;
        }
        const snap0 = this.#stroke.snap0;
        this.#stroke = { kind: 'idle' };
        this.#pushUndo();

        const c = this.#constructionMode;
        const p0 = this.#addPointOrReuse(snap0, c);
        const p1Id = this.#allocEntityId('pt');
        const p2Id = this.#allocEntityId('pt');
        const p3Id = this.#allocEntityId('pt');
        this.#entities.push(
          { id: p1Id, kind: 'point', x: x1, y: y0, construction: c },
          { id: p2Id, kind: 'point', x: x1, y: y1, construction: c },
          { id: p3Id, kind: 'point', x: x0, y: y1, construction: c },
        );

        const l0 = this.#allocEntityId('line');
        const l1 = this.#allocEntityId('line');
        const l2 = this.#allocEntityId('line');
        const l3 = this.#allocEntityId('line');
        this.#entities.push(
          { id: l0, kind: 'line', startPointId: p0.pointId, endPointId: p1Id, construction: c },
          { id: l1, kind: 'line', startPointId: p1Id, endPointId: p2Id, construction: c },
          { id: l2, kind: 'line', startPointId: p2Id, endPointId: p3Id, construction: c },
          { id: l3, kind: 'line', startPointId: p3Id, endPointId: p0.pointId, construction: c },
        );

        this.#constraints.push(
          { id: this.#allocConstraintId('c-h'), kind: 'horizontal', entityId: l0, driving: true },
          { id: this.#allocConstraintId('c-h'), kind: 'horizontal', entityId: l2, driving: true },
          { id: this.#allocConstraintId('c-v'), kind: 'vertical', entityId: l1, driving: true },
          { id: this.#allocConstraintId('c-v'), kind: 'vertical', entityId: l3, driving: true },
        );

        this.#emit();
        this.#requestSolve(true);
        break;
      }

      case 'circle': {
        if (this.#stroke.kind !== 'circle-center') {
          const center = this.#addPointOrReuse(snap, this.#constructionMode);
          this.#stroke = {
            kind: 'circle-center',
            centerPointId: center.pointId,
            center: center.pos,
            createdCenter: center.created,
          };
          this.#emit();
          return;
        }

        const radius = Math.hypot(
          snap.x - this.#stroke.center[0],
          snap.y - this.#stroke.center[1],
        );
        if (radius < 1e-4) {
          return;
        }
        const centerPointId = this.#stroke.centerPointId;
        const createdCenter = this.#stroke.createdCenter;
        this.#stroke = { kind: 'idle' };

        // Capture pre-circle snapshot excluding the newly created center point if we added it on click 1.
        const preSnapshot = createdCenter
          ? {
              entities: this.#entities.filter((e) => e.id !== centerPointId).map(cloneEntity),
              constraints: this.#constraints
                .filter((c) => !constraintReferencesAny(c, new Set([centerPointId])))
                .map(cloneConstraint),
            }
          : cloneHistoryEntry(this.#entities, this.#constraints);
        this.#pushUndo(preSnapshot);

        const circleId = this.#allocEntityId('circle');
        this.#entities.push({
          id: circleId,
          kind: 'circle',
          centerPointId,
          radius,
          construction: this.#constructionMode,
        });
        this.#emit();
        this.#requestSolve(true);
        break;
      }

      case 'arc': {
        if (this.#stroke.kind === 'idle') {
          const start = this.#addPointOrReuse(snap, this.#constructionMode);
          this.#stroke = {
            kind: 'arc-start',
            startPointId: start.pointId,
            start: start.pos,
            createdStart: start.created,
          };
          this.#emit();
          return;
        }

        if (this.#stroke.kind === 'arc-start') {
          if (Math.hypot(snap.x - this.#stroke.start[0], snap.y - this.#stroke.start[1]) < 1e-4) {
            return;
          }
          const end = this.#addPointOrReuse(snap, this.#constructionMode);
          this.#stroke = {
            kind: 'arc-end',
            startPointId: this.#stroke.startPointId,
            start: this.#stroke.start,
            endPointId: end.pointId,
            end: end.pos,
            createdStart: this.#stroke.createdStart,
            createdEnd: end.created,
          };
          this.#emit();
          return;
        }

        if (this.#stroke.kind === 'arc-end') {
          const circum = computeCircumcircle(this.#stroke.start, this.#stroke.end, [snap.x, snap.y]);
          if (circum === null) {
            return;
          }
          const { startPointId, endPointId, createdStart, createdEnd } = this.#stroke;
          this.#stroke = { kind: 'idle' };

          const transient = new Set<SketchEntityId>();
          if (createdStart) transient.add(startPointId);
          if (createdEnd) transient.add(endPointId);
          const preSnapshot: HistoryEntry = {
            entities: this.#entities.filter((e) => !transient.has(e.id)).map(cloneEntity),
            constraints: this.#constraints
              .filter((c) => !constraintReferencesAny(c, transient))
              .map(cloneConstraint),
          };
          this.#pushUndo(preSnapshot);

          const centerId = this.#allocEntityId('pt');
          this.#entities.push({
            id: centerId,
            kind: 'point',
            x: circum.center[0],
            y: circum.center[1],
            construction: this.#constructionMode,
          });
          const arcId = this.#allocEntityId('arc');
          this.#entities.push({
            id: arcId,
            kind: 'arc',
            centerPointId: centerId,
            startPointId,
            endPointId,
            radius: circum.radius,
            ccw: circum.ccw,
            construction: this.#constructionMode,
          });
          this.#emit();
          this.#requestSolve(true);
        }
        break;
      }

      case 'ellipse': {
        if (this.#stroke.kind !== 'ellipse-center' && this.#stroke.kind !== 'ellipse-major') {
          this.#stroke = { kind: 'ellipse-center', center: [snap.x, snap.y] };
          this.#statusMessage = null;
          this.#emit();
          return;
        }
        if (this.#stroke.kind === 'ellipse-center') {
          const dx = snap.x - this.#stroke.center[0];
          const dy = snap.y - this.#stroke.center[1];
          const majorRadius = Math.hypot(dx, dy);
          if (majorRadius < 1e-4) {
            return;
          }
          this.#stroke = {
            kind: 'ellipse-major',
            center: this.#stroke.center,
            majorRadius,
            rotationRad: Math.atan2(dy, dx),
          };
          this.#emit();
          return;
        }
        const { center, majorRadius, rotationRad } = this.#stroke;
        const dx = snap.x - center[0];
        const dy = snap.y - center[1];
        const perp = Math.abs(-dx * Math.sin(rotationRad) + dy * Math.cos(rotationRad));
        const minorRadius = Math.max(perp, Math.hypot(dx, dy) * 0.25, 0.5);
        this.#stroke = { kind: 'idle' };
        try {
          const res = addEllipseToSketch(this.#currentExtendedSketch(), {
            center,
            majorRadius,
            minorRadius,
            rotationRad,
            construction: this.#constructionMode,
            idPrefix: `ellipse-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'straightSlot': {
        if (this.#stroke.kind !== 'slot-start' && this.#stroke.kind !== 'slot-end') {
          this.#stroke = { kind: 'slot-start', startCenter: [snap.x, snap.y] };
          this.#statusMessage = null;
          this.#emit();
          return;
        }
        if (this.#stroke.kind === 'slot-start') {
          const dist = Math.hypot(
            snap.x - this.#stroke.startCenter[0],
            snap.y - this.#stroke.startCenter[1],
          );
          if (dist < 1e-4) {
            return;
          }
          this.#stroke = {
            kind: 'slot-end',
            startCenter: this.#stroke.startCenter,
            endCenter: [snap.x, snap.y],
          };
          this.#emit();
          return;
        }
        const { startCenter, endCenter } = this.#stroke;
        const dx = endCenter[0] - startCenter[0];
        const dy = endCenter[1] - startCenter[1];
        const len = Math.hypot(dx, dy);
        const perp =
          len > 1e-9
            ? Math.abs((snap.x - startCenter[0]) * dy - (snap.y - startCenter[1]) * dx) / len
            : 2;
        const width = Math.max(2 * perp, 2 * Math.hypot(snap.x - endCenter[0], snap.y - endCenter[1]) * 0.2, 1);
        this.#stroke = { kind: 'idle' };
        try {
          const res = addStraightSlotToSketch(this.#currentExtendedSketch(), {
            startCenter,
            endCenter,
            width,
            construction: this.#constructionMode,
            idPrefix: `slot-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'arcSlot': {
        if (this.#stroke.kind !== 'arc-slot-center' && this.#stroke.kind !== 'arc-slot-start') {
          this.#stroke = { kind: 'arc-slot-center', center: [snap.x, snap.y] };
          this.#statusMessage = null;
          this.#emit();
          return;
        }
        if (this.#stroke.kind === 'arc-slot-center') {
          const dx = snap.x - this.#stroke.center[0];
          const dy = snap.y - this.#stroke.center[1];
          const radius = Math.hypot(dx, dy);
          if (radius < 1) {
            return;
          }
          this.#stroke = {
            kind: 'arc-slot-start',
            center: this.#stroke.center,
            radius,
            startAngleRad: Math.atan2(dy, dx),
            startPt: [snap.x, snap.y],
          };
          this.#emit();
          return;
        }
        const { center, radius, startAngleRad } = this.#stroke;
        const endAngleRad = Math.atan2(snap.y - center[1], snap.x - center[0]);
        let sweepAngleRad = endAngleRad - startAngleRad;
        while (sweepAngleRad <= 0) sweepAngleRad += 2 * Math.PI;
        if (sweepAngleRad < 0.05 || sweepAngleRad > 2 * Math.PI - 0.05) {
          sweepAngleRad = Math.PI * 0.5;
        }
        const width = Math.min(this.#arcSlotWidthMm, Math.max(radius * 0.8, 0.5));
        this.#stroke = { kind: 'idle' };
        try {
          const res = addArcSlotToSketch(this.#currentExtendedSketch(), {
            arcCenter: center,
            centerlineRadius: radius,
            startAngleRad,
            sweepAngleRad,
            width,
            construction: this.#constructionMode,
            idPrefix: `arcslot-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'regularPolygon': {
        if (this.#stroke.kind !== 'polygon-center') {
          this.#stroke = { kind: 'polygon-center', center: [snap.x, snap.y] };
          this.#statusMessage = null;
          this.#emit();
          return;
        }
        const dx = snap.x - this.#stroke.center[0];
        const dy = snap.y - this.#stroke.center[1];
        const radius = Math.hypot(dx, dy);
        if (radius < 1e-4) {
          return;
        }
        const center = this.#stroke.center;
        this.#stroke = { kind: 'idle' };
        try {
          const res = addRegularPolygonToSketch(this.#currentExtendedSketch(), {
            center,
            sides: this.#polygonSides,
            radius,
            mode: this.#polygonMode,
            rotationRad: Math.atan2(dy, dx),
            construction: this.#constructionMode,
            idPrefix: `poly-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'spline-control':
      case 'spline-fit': {
        const mode: SketchSplineMode =
          this.#activeTool === 'spline-fit' ? 'fitPoint' : 'controlPoint';
        const pt: Vec2 = [snap.x, snap.y];
        const snapPtId = snap.kind === 'point' ? snap.targetPointId : undefined;
        if (this.#stroke.kind !== 'spline-draw' || this.#stroke.mode !== mode) {
          this.#stroke = {
            kind: 'spline-draw',
            mode,
            points: [pt],
            ...(snapPtId !== undefined ? { snapStartPointId: snapPtId } : {}),
          };
          this.#statusMessage = {
            kind: 'info',
            text: `${mode === 'fitPoint' ? 'Fit-Point' : 'Control-Point'} Spline: click >= 3 points, Enter or double-click to finish, Esc to cancel.`,
          };
          this.#emit();
          return;
        }
        const prev = this.#stroke.points[this.#stroke.points.length - 1]!;
        if (Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) <= Math.max(mmPerPx * 4, 1e-3)) {
          if (this.#stroke.points.length >= 3) {
            this.commitActiveSpline();
          }
          return;
        }
        this.#stroke = {
          ...this.#stroke,
          points: [...this.#stroke.points, pt],
          ...(snapPtId !== undefined ? { snapEndPointId: snapPtId } : { snapEndPointId: undefined }),
        };
        this.#emit();
        break;
      }

      case 'trim': {
        if (hit.entityId === null) {
          return;
        }
        try {
          const res = trimSketchEntity(this.#currentExtendedSketch(), {
            entityId: hit.entityId,
            pickPoint: [rawU, rawV],
            idPrefix: `trim-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'extend': {
        if (hit.entityId === null) {
          return;
        }
        const target = this.#entities.find((e) => e.id === hit.entityId);
        if (target === undefined || (target.kind !== 'line' && target.kind !== 'arc')) {
          this.#statusMessage = {
            kind: 'warning',
            text: 'Extend requires clicking a line or arc near its start or end.',
          };
          this.#emit();
          return;
        }
        const ps = this.#findPoint(target.startPointId);
        const pe = this.#findPoint(target.endPointId);
        const end: 'start' | 'end' =
          ps !== undefined && pe !== undefined
            ? Math.hypot(rawU - ps.x, rawV - ps.y) <= Math.hypot(rawU - pe.x, rawV - pe.y)
              ? 'start'
              : 'end'
            : 'end';
        try {
          const res = extendSketchEntity(this.#currentExtendedSketch(), {
            entityId: hit.entityId,
            end,
            idPrefix: `extend-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }

      case 'fillet': {
        if (hit.entityId === null) {
          return;
        }
        const clicked = this.#entities.find((e) => e.id === hit.entityId);
        if (clicked?.kind !== 'line') {
          this.#statusMessage = {
            kind: 'warning',
            text: 'Fillet requires clicking two lines that share a corner.',
          };
          this.#emit();
          return;
        }
        if (this.#stroke.kind !== 'fillet-line') {
          this.#stroke = { kind: 'fillet-line', lineAId: clicked.id };
          this.#selectedEntityIds = new Set([clicked.id]);
          this.#statusMessage = {
            kind: 'info',
            text: `Click second line to apply R ${this.#filletRadiusMm.toFixed(1)} mm corner fillet.`,
          };
          this.#emit();
          return;
        }
        const lineAId = this.#stroke.lineAId;
        this.#stroke = { kind: 'idle' };
        if (lineAId === clicked.id) {
          this.#emit();
          return;
        }
        try {
          const res = filletSketchCorner(this.#currentExtendedSketch(), {
            lineAId,
            lineBId: clicked.id,
            radius: this.#filletRadiusMm,
            constrain: true,
            idPrefix: `fillet-${String(this.#nextEntitySeq++)}`,
          });
          this.#commitModifiedSketch(res.sketch, res.warnings);
        } catch (error: unknown) {
          this.#handleOperationError(error);
        }
        break;
      }
    }
  }

  #handleSelectPointerDown(
    shiftKey: boolean,
    hit: {
      readonly pointId: SketchPointId | null;
      readonly entityId: SketchEntityId | null;
      readonly constraintId: SketchConstraintId | null;
    },
  ): void {
    if (hit.constraintId !== null) {
      if (!shiftKey) {
        this.#selectedEntityIds = new Set();
        this.#selectedConstraintIds = new Set([hit.constraintId]);
      } else {
        const next = new Set(this.#selectedConstraintIds);
        if (next.has(hit.constraintId)) {
          next.delete(hit.constraintId);
        } else {
          next.add(hit.constraintId);
        }
        this.#selectedConstraintIds = next;
      }
      this.#emit();
      return;
    }

    if (hit.pointId !== null) {
      const pt = this.#findPoint(hit.pointId);
      if (pt === undefined) {
        return;
      }
      if (!shiftKey) {
        this.#selectedConstraintIds = new Set();
        this.#selectedEntityIds = new Set([hit.pointId]);
      } else {
        const next = new Set(this.#selectedEntityIds);
        if (next.has(hit.pointId)) {
          next.delete(hit.pointId);
        } else {
          next.add(hit.pointId);
        }
        this.#selectedEntityIds = next;
      }

      if (!shiftKey) {
        this.#drag = {
          pointId: pt.id,
          preDragHistory: cloneHistoryEntry(this.#entities, this.#constraints),
          startCoords: [pt.x, pt.y],
          moved: false,
          lastTarget: [pt.x, pt.y],
        };
      }
      this.#emit();
      return;
    }

    if (hit.entityId !== null) {
      if (!shiftKey) {
        this.#selectedConstraintIds = new Set();
        this.#selectedEntityIds = new Set([hit.entityId]);
      } else {
        const next = new Set(this.#selectedEntityIds);
        if (next.has(hit.entityId)) {
          next.delete(hit.entityId);
        } else {
          next.add(hit.entityId);
        }
        this.#selectedEntityIds = next;
      }
      this.#emit();
      return;
    }

    if (!shiftKey) {
      this.#selectedEntityIds = new Set();
      this.#selectedConstraintIds = new Set();
      this.#emit();
    }
  }

  handlePointerUp(): void {
    if (!this.#active || this.#drag === null) {
      return;
    }
    const finishedDrag = this.#drag;
    this.#drag = null;

    if (finishedDrag.moved) {
      // Commit ONE atomic undo entry for the entire 60 FPS drag gesture!
      this.#pushUndo(finishedDrag.preDragHistory);
      this.#requestSolve(true, {
        pointId: finishedDrag.pointId,
        targetX: finishedDrag.lastTarget[0],
        targetY: finishedDrag.lastTarget[1],
      });
    }
    this.#emit();
  }

  #tryCreateDimensionFromSelection(): void {
    const selected = this.#entities.filter((e) => this.#selectedEntityIds.has(e.id));
    const points = selected.filter((e): e is SketchPointEntity => e.kind === 'point');
    const lines = selected.filter((e): e is SketchLineEntity => e.kind === 'line');
    const circlesOrArcs = selected.filter(
      (e): e is SketchCircleEntity | SketchArcEntity => e.kind === 'circle' || e.kind === 'arc',
    );

    if (lines.length === 2 && points.length === 0 && circlesOrArcs.length === 0) {
      this.#createOrEditAngleDimension(lines[0]!, lines[1]!);
    } else if (points.length === 2 && lines.length === 0 && circlesOrArcs.length === 0) {
      this.#createOrEditPointDistanceDimension(points[0]!.id, points[1]!.id);
    } else if (points.length === 1 && lines.length === 1 && circlesOrArcs.length === 0) {
      this.#createOrEditPointToLineDistanceDimension(points[0]!.id, lines[0]!);
    } else if (lines.length === 1 && points.length === 0 && circlesOrArcs.length === 0) {
      this.#createOrEditLineLengthDimension(lines[0]!);
    } else if (circlesOrArcs.length === 1 && lines.length === 0 && points.length === 0) {
      this.#createOrEditRadiusDimension(circlesOrArcs[0]!);
    }
  }

  #handleDimensionPointerDown(
    shiftKey: boolean,
    hit: {
      readonly pointId: SketchPointId | null;
      readonly entityId: SketchEntityId | null;
      readonly constraintId: SketchConstraintId | null;
    },
  ): void {
    if (hit.constraintId !== null) {
      const existing = this.#constraints.find((c) => c.id === hit.constraintId);
      if (existing !== undefined && isDimensionalConstraint(existing)) {
        this.beginEditDimension(existing.id);
        return;
      }
    }

    if (this.#stroke.kind === 'dim-point') {
      const pointAId = this.#stroke.pointAId;
      if (hit.pointId !== null && hit.pointId !== pointAId) {
        this.#stroke = { kind: 'idle' };
        this.#createOrEditPointDistanceDimension(pointAId, hit.pointId);
        return;
      }
      if (hit.entityId !== null) {
        const entity = this.#entities.find((e) => e.id === hit.entityId);
        if (entity?.kind === 'line') {
          this.#stroke = { kind: 'idle' };
          this.#createOrEditPointToLineDistanceDimension(pointAId, entity);
          return;
        }
      }
      this.#stroke = { kind: 'idle' };
      this.#emit();
      return;
    }

    if (this.#stroke.kind === 'dim-line') {
      const lineAId = this.#stroke.lineAId;
      if (hit.entityId !== null && hit.entityId !== lineAId) {
        const lineA = this.#entities.find((e): e is SketchLineEntity => e.id === lineAId && e.kind === 'line');
        const lineB = this.#entities.find((e): e is SketchLineEntity => e.id === hit.entityId && e.kind === 'line');
        if (lineA !== undefined && lineB !== undefined) {
          this.#stroke = { kind: 'idle' };
          this.#createOrEditAngleDimension(lineA, lineB);
          return;
        }
      }
      this.#stroke = { kind: 'idle' };
      this.#emit();
      return;
    }

    if (hit.pointId !== null) {
      this.#editingDimensionId = null;
      this.#stroke = { kind: 'dim-point', pointAId: hit.pointId };
      this.#selectedEntityIds = new Set([hit.pointId]);
      this.#selectedConstraintIds = new Set();
      this.#emit();
      return;
    }

    if (hit.entityId !== null) {
      const entity = this.#entities.find((e) => e.id === hit.entityId);
      if (entity === undefined) {
        return;
      }
      if (entity.kind === 'line') {
        if (shiftKey) {
          this.#editingDimensionId = null;
          this.#stroke = { kind: 'dim-line', lineAId: entity.id };
          this.#selectedEntityIds = new Set([entity.id]);
          this.#selectedConstraintIds = new Set();
          this.#emit();
          return;
        }
        this.#createOrEditLineLengthDimension(entity);
        return;
      }
      if (entity.kind === 'circle' || entity.kind === 'arc') {
        this.#createOrEditRadiusDimension(entity);
        return;
      }
    }

    // Clicked empty canvas: close active dimension popover if open
    if (this.#editingDimensionId !== null) {
      this.#editingDimensionId = null;
      this.#emit();
    }
  }

  #createOrEditLineLengthDimension(line: SketchLineEntity): void {
    const existing = this.#constraints.find(
      (c) =>
        (c.kind === 'distance' &&
          c.targetKind === 'point' &&
          ((c.pointAId === line.startPointId && c.targetId === line.endPointId) ||
            (c.pointAId === line.endPointId && c.targetId === line.startPointId))) ||
        ((c.kind === 'horizontalDistance' || c.kind === 'verticalDistance') &&
          ((c.pointAId === line.startPointId && c.pointBId === line.endPointId) ||
            (c.pointAId === line.endPointId && c.pointBId === line.startPointId))),
    );
    if (existing !== undefined) {
      this.beginEditDimension(existing.id);
      return;
    }
    const pA = this.#findPoint(line.startPointId);
    const pB = this.#findPoint(line.endPointId);
    if (pA === undefined || pB === undefined) {
      return;
    }
    const value = Math.max(Math.hypot(pB.x - pA.x, pB.y - pA.y), 1e-3);
    const id = this.#allocConstraintId('c-dim');
    this.#pushUndo();
    this.#constraints.push({
      id,
      kind: 'distance',
      pointAId: line.startPointId,
      targetKind: 'point',
      targetId: line.endPointId,
      value,
      driving: true,
    });
    this.#editingDimensionId = id;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([id]);
    this.#emit();
    this.#requestSolve(true);
  }

  #createOrEditPointDistanceDimension(pointAId: SketchPointId, pointBId: SketchPointId): void {
    const existing = this.#constraints.find(
      (c) =>
        c.kind === 'distance' &&
        c.targetKind === 'point' &&
        ((c.pointAId === pointAId && c.targetId === pointBId) ||
          (c.pointAId === pointBId && c.targetId === pointAId)),
    );
    if (existing !== undefined) {
      this.beginEditDimension(existing.id);
      return;
    }
    const pA = this.#findPoint(pointAId);
    const pB = this.#findPoint(pointBId);
    if (pA === undefined || pB === undefined) {
      return;
    }
    const value = Math.max(Math.hypot(pB.x - pA.x, pB.y - pA.y), 1e-3);
    const id = this.#allocConstraintId('c-dim');
    this.#pushUndo();
    this.#constraints.push({
      id,
      kind: 'distance',
      pointAId,
      targetKind: 'point',
      targetId: pointBId,
      value,
      driving: true,
    });
    this.#editingDimensionId = id;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([id]);
    this.#emit();
    this.#requestSolve(true);
  }

  #createOrEditPointToLineDistanceDimension(
    pointId: SketchPointId,
    line: SketchLineEntity,
  ): void {
    const existing = this.#constraints.find(
      (c) =>
        c.kind === 'distance' &&
        c.targetKind === 'line' &&
        c.pointAId === pointId &&
        c.targetId === line.id,
    );
    if (existing !== undefined) {
      this.beginEditDimension(existing.id);
      return;
    }
    const pt = this.#findPoint(pointId);
    const a = this.#findPoint(line.startPointId);
    const b = this.#findPoint(line.endPointId);
    if (pt === undefined || a === undefined || b === undefined) {
      return;
    }
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const perpDist = len > 1e-9 ? Math.abs((pt.x - a.x) * dy - (pt.y - a.y) * dx) / len : 1;
    const value = Math.max(perpDist, 1e-3);
    const id = this.#allocConstraintId('c-dim');
    this.#pushUndo();
    this.#constraints.push({
      id,
      kind: 'distance',
      pointAId: pointId,
      targetKind: 'line',
      targetId: line.id,
      value,
      driving: true,
    });
    this.#editingDimensionId = id;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([id]);
    this.#emit();
    this.#requestSolve(true);
  }

  #createOrEditRadiusDimension(entity: SketchCircleEntity | SketchArcEntity): void {
    const existing = this.#constraints.find(
      (c) => (c.kind === 'radius' || c.kind === 'diameter') && c.entityId === entity.id,
    );
    if (existing !== undefined) {
      this.beginEditDimension(existing.id);
      return;
    }
    const value = Math.max(entity.radius, 1e-3);
    const id = this.#allocConstraintId('c-rad');
    this.#pushUndo();
    this.#constraints.push({
      id,
      kind: 'radius',
      entityId: entity.id,
      value,
      driving: true,
    });
    this.#editingDimensionId = id;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([id]);
    this.#emit();
    this.#requestSolve(true);
  }

  #createOrEditAngleDimension(lineA: SketchLineEntity, lineB: SketchLineEntity): void {
    const existing = this.#constraints.find(
      (c) =>
        c.kind === 'angle' &&
        ((c.lineAId === lineA.id && c.lineBId === lineB.id) ||
          (c.lineAId === lineB.id && c.lineBId === lineA.id)),
    );
    if (existing !== undefined) {
      this.beginEditDimension(existing.id);
      return;
    }
    const a1 = this.#findPoint(lineA.startPointId);
    const a2 = this.#findPoint(lineA.endPointId);
    const b1 = this.#findPoint(lineB.startPointId);
    const b2 = this.#findPoint(lineB.endPointId);
    if (a1 === undefined || a2 === undefined || b1 === undefined || b2 === undefined) {
      return;
    }
    const ux = a2.x - a1.x;
    const uy = a2.y - a1.y;
    const vx = b2.x - b1.x;
    const vy = b2.y - b1.y;
    const uLen = Math.hypot(ux, uy);
    const vLen = Math.hypot(vx, vy);
    let valueRad = Math.PI / 2;
    if (uLen > 1e-9 && vLen > 1e-9) {
      const cos = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / (uLen * vLen)));
      valueRad = Math.acos(cos);
      if (valueRad < 1e-3 || valueRad > Math.PI - 1e-3) {
        valueRad = Math.PI / 2;
      }
    }
    const id = this.#allocConstraintId('c-ang');
    this.#pushUndo();
    this.#constraints.push({
      id,
      kind: 'angle',
      lineAId: lineA.id,
      lineBId: lineB.id,
      valueRad,
      driving: true,
    });
    this.#editingDimensionId = id;
    this.#selectedEntityIds = new Set();
    this.#selectedConstraintIds = new Set([id]);
    this.#emit();
    this.#requestSolve(true);
  }
}
