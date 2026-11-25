import {
  toCanonicalMm,
  type DisplayUnit,
  type FeatureId,
  type PrecisionProfileId,
  type SketchArcEntity,
  type SketchCircleEntity,
  type SketchConstraint,
  type SketchConstraintId,
  type SketchData,
  type SketchEntity,
  type SketchEntityId,
  type SketchLineEntity,
  type SketchPlaneFrame,
  type SketchPlaneRef,
  type SketchPointEntity,
  type SketchPointId,
  type SketchProfileRegion,
  type SketchSolveResult,
  type Vec2,
} from '@sjcad/kernel';
import type { CadWorkerClient, SketchSolvePreviewResult } from '../worker/cad-client.js';
import { resolveSketchSnap, type SnapResult } from './sketch-snapping.js';

export type SketchToolId = 'select' | 'line' | 'rectangle' | 'circle' | 'arc' | 'point' | 'dimension';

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

export function isDimensionalConstraint(c: SketchConstraint): c is DimensionalConstraint {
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
  | 'fix';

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
    };

export interface SketchSessionSnapshot {
  readonly active: boolean;
  readonly editingFeatureId: FeatureId | null;
  readonly planeRef: SketchPlaneRef | null;
  readonly frame: SketchPlaneFrame | null;
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly solveResult: SketchSolveResult | null;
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
}

interface HistoryEntry {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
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
      readonly kind: 'dim-point';
      readonly pointAId: SketchPointId;
    }
  | {
      readonly kind: 'dim-line';
      readonly lineAId: SketchEntityId;
    };

const EMPTY_SNAP: SnapResult = { x: 0, y: 0, kind: 'none', label: '' };

function cloneEntity(entity: SketchEntity): SketchEntity {
  return { ...entity };
}

function cloneConstraint(constraint: SketchConstraint): SketchConstraint {
  return { ...constraint };
}

function cloneHistoryEntry(
  entities: readonly SketchEntity[],
  constraints: readonly SketchConstraint[],
): HistoryEntry {
  return {
    entities: entities.map(cloneEntity),
    constraints: constraints.map(cloneConstraint),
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
  constraint: SketchConstraint,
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
      return removedIds.has(constraint.lineAId) || removedIds.has(constraint.lineBId);
    case 'tangent':
    case 'equal':
    case 'concentric':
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

  #entities: SketchEntity[] = [];
  #constraints: SketchConstraint[] = [];
  #solveResult: SketchSolveResult | null = null;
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
    };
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
    this.#nextEntitySeq = 1;
    this.#nextConstraintSeq = 1;
    this.#commitGeneration += 1;
    this.#solveGeneration += 1;
    this.#emit();
    this.#requestSolve(true);
  }

  startEditSketch(
    featureId: FeatureId,
    data: SketchData,
    frame: SketchPlaneFrame,
    initialSolve: SketchSolveResult,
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
    this.#solveResult = initialSolve;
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
    this.#commitGeneration += 1;
    this.#solveGeneration += 1;
    this.#emit();
  }

  async getFinalSketchData(): Promise<SketchData | null> {
    if (!this.#active || this.#planeRef === null) {
      return null;
    }
    await this.#lastSolvePromise;
    return {
      plane: this.#planeRef,
      entities: this.#entities.map(cloneEntity),
      constraints: this.#constraints.map(cloneConstraint),
    };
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
          (e.kind === 'circle' && allRemoved.has(e.centerPointId)) ||
          (e.kind === 'arc' &&
            (allRemoved.has(e.centerPointId) ||
              allRemoved.has(e.startPointId) ||
              allRemoved.has(e.endPointId)))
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

    switch (kind) {
      case 'fix':
        return points.length >= 1 || circlesOrArcs.length >= 1;
      case 'coincident':
        return points.length === 2;
      case 'horizontal':
      case 'vertical':
        return lines.length >= 1 || points.length === 2;
      case 'parallel':
      case 'perpendicular':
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
    }
  }

  applyConstraint(kind: GeometricConstraintKind): boolean {
    if (!this.canApplyConstraint(kind)) {
      return false;
    }
    const selected = this.#entities.filter((e) => this.#selectedEntityIds.has(e.id));
    const points = selected.filter((e): e is SketchPointEntity => e.kind === 'point');
    const lines = selected.filter((e): e is SketchLineEntity => e.kind === 'line');
    const circlesOrArcs = selected.filter(
      (e): e is SketchCircleEntity | SketchArcEntity => e.kind === 'circle' || e.kind === 'arc',
    );

    this.#pushUndo();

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
          for (const ca of circlesOrArcs) {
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
      case 'perpendicular': {
        this.#constraints.push({
          id: this.#allocConstraintId(kind === 'parallel' ? 'c-par' : 'c-perp'),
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
    }

    this.#emit();
    this.#requestSolve(true);
    return true;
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
