import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  ExtendedSketchEntity,
  M4SketchEntity,
  SketchConstraint,
  SketchData,
  SketchEntity,
  SketchPlaneFrame,
  SketchPlaneRef,
  SketchProfileRegion,
  SketchSolveResult,
} from '@sjcad/kernel';
import {
  isDimensionalConstraint,
  SketchSessionController,
  toCommitSketchData,
  type GeometricConstraintKind,
  type SketchSessionSnapshot,
} from '../src/sketch/sketch-session.js';
import type {
  CadWorkerClient,
  SketchSolvePreviewPayload,
  SketchSolvePreviewResult,
} from '../src/worker/cad-client.js';

const XY_PLANE: SketchPlaneRef = { kind: 'origin', plane: 'XY' };
const XY_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  normal: [0, 0, 1],
};
const NO_MOD = { shiftKey: false, altKey: false } as const;
const SHIFT_MOD = { shiftKey: true, altKey: false } as const;
const ALT_MOD = { shiftKey: false, altKey: true } as const;
const NO_HIT = { pointId: null, entityId: null, constraintId: null } as const;

interface DeferredSolve {
  readonly payload: SketchSolvePreviewPayload;
  readonly resolve: (result: SketchSolvePreviewResult | null) => void;
  readonly reject: (error: Error) => void;
}

function makeSolveResult<TEntity extends M4SketchEntity = M4SketchEntity>(
  entities: readonly TEntity[],
  overrides?: Partial<SketchSolveResult<TEntity>>,
): SketchSolveResult<TEntity> {
  return {
    status: 'under_constrained',
    converged: true,
    dof: Math.max(0, entities.filter((e) => e.kind === 'point').length * 2),
    rank: 0,
    variableCount: entities.filter((e) => e.kind === 'point').length * 2,
    equationCount: 0,
    maxResidual: 0,
    iterations: 1,
    entities: entities.map((e) => ({ ...e })),
    redundantConstraintIds: [],
    conflictingConstraintIds: [],
    underConstrainedPointIds: [],
    drivenValues: {},
    ...overrides,
  };
}

function createMockWorkerClient(options?: { readonly deferred?: boolean }): {
  readonly client: CadWorkerClient;
  readonly calls: SketchSolvePreviewPayload[];
  readonly pending: DeferredSolve[];
  readonly failNext: (err: Error) => void;
} {
  const calls: SketchSolvePreviewPayload[] = [];
  const pending: DeferredSolve[] = [];
  let nextError: Error | null = null;

  const solveSketchPreview = vi.fn(
    (payload: SketchSolvePreviewPayload): Promise<SketchSolvePreviewResult | null> => {
      calls.push(payload);
      if (nextError !== null) {
        const err = nextError;
        nextError = null;
        return Promise.reject(err);
      }
      if (options?.deferred === true) {
        return new Promise<SketchSolvePreviewResult | null>((resolve, reject) => {
          pending.push({ payload, resolve, reject });
        });
      }
      return Promise.resolve({
        solveResult: makeSolveResult(payload.entities),
        profiles: payload.extractProfiles ? [] : null,
        durationMs: 0.4,
      });
    },
  );

  return {
    client: { solveSketchPreview } as unknown as CadWorkerClient,
    calls,
    pending,
    failNext: (err: Error) => {
      nextError = err;
    },
  };
}

function createSession(options?: { readonly deferred?: boolean }) {
  const mock = createMockWorkerClient(options);
  const snapshots: SketchSessionSnapshot[] = [];
  const controller = new SketchSessionController(mock.client, (snap) => {
    snapshots.push(snap);
  });
  return { controller, snapshots, ...mock };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isDimensionalConstraint', () => {
  it('returns true for all 6 dimensional constraint kinds and false for geometric kinds', () => {
    const dimensional: readonly SketchConstraint[] = [
      { id: 'c1', kind: 'distance', pointAId: 'p1', targetKind: 'point', targetId: 'p2', value: 10, driving: true },
      { id: 'c2', kind: 'horizontalDistance', pointAId: 'p1', pointBId: 'p2', value: 10, driving: true },
      { id: 'c3', kind: 'verticalDistance', pointAId: 'p1', pointBId: 'p2', value: 10, driving: true },
      { id: 'c4', kind: 'radius', entityId: 'circ-1', value: 5, driving: true },
      { id: 'c5', kind: 'diameter', entityId: 'circ-1', value: 10, driving: true },
      { id: 'c6', kind: 'angle', lineAId: 'l1', lineBId: 'l2', valueRad: Math.PI / 4, driving: true },
    ];
    for (const c of dimensional) {
      expect(isDimensionalConstraint(c)).toBe(true);
    }

    const geometric: readonly SketchConstraint[] = [
      { id: 'g1', kind: 'coincident', pointAId: 'p1', pointBId: 'p2', driving: true },
      { id: 'g2', kind: 'fix', pointId: 'p1', x: 0, y: 0, driving: true },
      { id: 'g3', kind: 'horizontal', entityId: 'l1', driving: true },
      { id: 'g4', kind: 'vertical', entityId: 'l1', driving: true },
      { id: 'g5', kind: 'parallel', lineAId: 'l1', lineBId: 'l2', driving: true },
      { id: 'g6', kind: 'perpendicular', lineAId: 'l1', lineBId: 'l2', driving: true },
      { id: 'g7', kind: 'tangent', entityAId: 'l1', entityBId: 'circ-1', mode: 'auto', driving: true },
      { id: 'g8', kind: 'equal', entityAId: 'l1', entityBId: 'l2', driving: true },
      { id: 'g9', kind: 'concentric', entityAId: 'circ-1', entityBId: 'circ-2', driving: true },
      { id: 'g10', kind: 'midpoint', pointId: 'p1', lineId: 'l1', driving: true },
      { id: 'g11', kind: 'pointOnLine', pointId: 'p1', lineId: 'l1', driving: true },
      { id: 'g12', kind: 'pointOnCircle', pointId: 'p1', circleOrArcId: 'circ-1', driving: true },
    ];
    for (const c of geometric) {
      expect(isDimensionalConstraint(c)).toBe(false);
    }
  });
});

describe('SketchSessionController lifecycle & guards', () => {
  it('starts inactive and safely no-ops all mutations while inactive', async () => {
    const { controller, snapshots, calls } = createSession();

    const snap = controller.getSnapshot();
    expect(snap.active).toBe(false);
    expect(snap.editingFeatureId).toBeNull();
    expect(snap.planeRef).toBeNull();
    expect(snap.frame).toBeNull();
    expect(snap.activeTool).toBe('select');
    expect(snap.canUndo).toBe(false);
    expect(snap.canRedo).toBe(false);
    expect(snap.rubberBand).toBeNull();
    expect(snap.cursorCoords).toBeNull();
    expect(snap.isDragging).toBe(false);
    expect(snap.editingDimensionId).toBeNull();
    expect(snap.dimensionPickHint).toBeNull();

    controller.setTool('line');
    controller.beginEditDimension('c-1');
    controller.cancelEditDimension();
    expect(controller.commitDimensionValue('c-1', 10)).toBe(false);
    expect(controller.toggleDimensionDriving('c-1')).toBe(false);
    controller.handleEscape();
    controller.toggleConstruction();
    controller.deleteSelected();
    controller.undo();
    controller.redo();
    expect(controller.canApplyConstraint('fix')).toBe(false);
    expect(controller.applyConstraint('fix')).toBe(false);
    controller.handlePointerMove(10, 10, 0.25, false);
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, NO_HIT);
    controller.handlePointerUp();
    controller.setPrecisionAndUnit('horology', 'um');
    expect(await controller.getFinalSketchData()).toBeNull();

    expect(snapshots).toHaveLength(0);
    expect(calls).toHaveLength(0);
  });

  it('startNewSketch activates session, selects line tool, runs initial solve, and getFinalSketchData awaits solve', async () => {
    const { controller, calls, pending } = createSession({ deferred: true });
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'horology', 'um');

    expect(controller.getSnapshot().active).toBe(true);
    expect(controller.getSnapshot().activeTool).toBe('line');
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ precisionProfile: 'horology', extractProfiles: true });

    let finalResolved = false;
    const finalPromise = controller.getFinalSketchData().then((d) => {
      finalResolved = true;
      return d;
    });
    await flushMicrotasks();
    expect(finalResolved).toBe(false);

    const solvedProfiles: readonly SketchProfileRegion[] = [];
    pending[0]!.resolve({
      solveResult: makeSolveResult([]),
      profiles: solvedProfiles,
      durationMs: 0.2,
    });

    const data = await finalPromise;
    expect(data).toEqual({ plane: XY_PLANE, entities: [], constraints: [] });
    expect(controller.getSnapshot().solveResult).not.toBeNull();
    expect(controller.getSnapshot().profiles).toEqual(solvedProfiles);
  });

  it('startEditSketch loads existing entities/constraints, computes max numeric suffixes, and setPrecisionAndUnit solves only when profile changes', () => {
    const { controller, calls } = createSession();
    const initialEntities: readonly SketchEntity[] = [
      { id: 'pt-12', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'custom-alpha', kind: 'point', x: 20, y: 0, construction: false },
    ];
    const initialConstraints: readonly SketchConstraint[] = [
      { id: 'c-fix-7', kind: 'fix', pointId: 'pt-12', x: 0, y: 0, driving: true },
    ];
    const data: SketchData = {
      plane: XY_PLANE,
      entities: initialEntities,
      constraints: initialConstraints,
    };

    controller.startEditSketch(
      'sketch-1',
      data,
      XY_FRAME,
      makeSolveResult(initialEntities),
      [],
      'machining',
      'mm',
    );

    expect(controller.getSnapshot().editingFeatureId).toBe('sketch-1');
    expect(controller.getSnapshot().activeTool).toBe('select');
    expect(calls).toHaveLength(0);

    // Changing only displayUnit does not re-solve
    controller.setPrecisionAndUnit('machining', 'in');
    expect(calls).toHaveLength(0);

    // Changing precisionProfile triggers a solve
    controller.setPrecisionAndUnit('leather', 'in');
    expect(calls).toHaveLength(1);
    expect(calls[0]!.precisionProfile).toBe('leather');

    // New point gets sequence > 12 (pt-13)
    controller.setTool('point');
    controller.handlePointerDown(50, 50, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.at(-1)?.id).toBe('pt-13');
  });

  it('closeSession resets state and ignores late non-drag solves from the closed session', async () => {
    const { controller, pending } = createSession({ deferred: true });
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    const firstSolve = pending[0]!;

    controller.closeSession();
    expect(controller.getSnapshot().active).toBe(false);

    firstSolve.resolve({
      solveResult: makeSolveResult([{ id: 'pt-stale', kind: 'point', x: 99, y: 99, construction: false }]),
      profiles: [],
      durationMs: 1,
    });
    await flushMicrotasks();

    expect(controller.getSnapshot().entities).toHaveLength(0);
    expect(controller.getSnapshot().solveResult).toBeNull();
  });

  it('rejects stale drag solve from a closed session across startEditSketch and startNewSketch transitions', async () => {
    const { controller, pending } = createSession({ deferred: true });
    const s1Pt: SketchEntity = { id: 'pt-s1', kind: 'point', x: 10, y: 10, construction: false };
    controller.startEditSketch(
      'sketch-1',
      { plane: XY_PLANE, entities: [s1Pt], constraints: [] },
      XY_FRAME,
      makeSolveResult([s1Pt]),
      [],
      'machining',
      'mm',
    );

    // Begin drag on pt-s1 -> dispatches drag solve (dragTarget !== undefined)
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: 'pt-s1', entityId: null, constraintId: null });
    controller.handlePointerMove(15, 15, 0.25, true);
    expect(pending).toHaveLength(1);
    const staleDragSolve = pending[0]!;

    // Close Session 1 and immediately open Session 2 via startEditSketch
    controller.closeSession();
    const s2Pt: SketchEntity = { id: 'pt-s2', kind: 'point', x: 80, y: 80, construction: false };
    controller.startEditSketch(
      'sketch-2',
      { plane: XY_PLANE, entities: [s2Pt], constraints: [] },
      XY_FRAME,
      makeSolveResult([s2Pt]),
      [],
      'machining',
      'mm',
    );
    expect(controller.getSnapshot().entities.map((e) => e.id)).toEqual(['pt-s2']);

    // Stale drag solve from Session 1 resolves now: Session 2's entities must stay untouched.
    staleDragSolve.resolve({
      solveResult: makeSolveResult([{ id: 'pt-s1', kind: 'point', x: 15, y: 15, construction: false }]),
      profiles: null,
      durationMs: 0.5,
    });
    await flushMicrotasks();

    expect(controller.getSnapshot().entities.map((e) => e.id)).toEqual(['pt-s2']);

    // Repeat across closeSession() -> startNewSketch()
    controller.handlePointerDown(80, 80, 0.25, NO_MOD, { pointId: 'pt-s2', entityId: null, constraintId: null });
    controller.handlePointerMove(85, 85, 0.25, true);
    expect(pending).toHaveLength(2);
    const staleDragSolve2 = pending[1]!;

    controller.closeSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    expect(controller.getSnapshot().entities).toHaveLength(0);

    staleDragSolve2.resolve({
      solveResult: makeSolveResult([{ id: 'pt-s2', kind: 'point', x: 85, y: 85, construction: false }]),
      profiles: null,
      durationMs: 0.5,
    });
    await flushMicrotasks();

    expect(controller.getSnapshot().entities).toHaveLength(0);
  });
});

describe('SketchSessionController tool creation flows', () => {
  it('point tool creates points with origin/midpoint/onCurve snap constraints and reuses existing points', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    controller.setTool('point');

    // 1) Origin snap -> fix constraint at (0, 0)
    controller.handlePointerDown(0.5, 0.5, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().entities).toHaveLength(1);
    expect(controller.getSnapshot().constraints).toHaveLength(1);
    expect(controller.getSnapshot().constraints[0]).toMatchObject({
      kind: 'fix',
      pointId: 'pt-1',
      x: 0,
      y: 0,
    });

    // 2) Clicking near origin again reuses pt-1 (no duplicate point or constraint)
    controller.handlePointerDown(0.2, 0.2, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().entities).toHaveLength(1);
    expect(controller.getSnapshot().constraints).toHaveLength(1);

    // Build a line, circle, and arc to test midpoint, pointOnLine, pointOnCircle snaps
    const baseEntities: readonly SketchEntity[] = [
      { id: 'p1', kind: 'point', x: 20, y: 20, construction: false },
      { id: 'p2', kind: 'point', x: 60, y: 20, construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'c1', kind: 'point', x: 100, y: 100, construction: false },
      { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 15, construction: false },
      { id: 'ac1', kind: 'point', x: 200, y: 200, construction: false },
      { id: 'as1', kind: 'point', x: 215, y: 200, construction: false },
      { id: 'ae1', kind: 'point', x: 200, y: 215, construction: false },
      {
        id: 'arc1',
        kind: 'arc',
        centerPointId: 'ac1',
        startPointId: 'as1',
        endPointId: 'ae1',
        radius: 15,
        ccw: true,
        construction: false,
      },
    ];
    controller.startEditSketch(
      'sk-snap',
      { plane: XY_PLANE, entities: baseEntities, constraints: [] },
      XY_FRAME,
      makeSolveResult(baseEntities),
      [],
      'machining',
      'mm',
    );
    controller.setTool('point');

    // Midpoint of l1 is (40, 20)
    controller.handlePointerDown(40.1, 20.1, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'midpoint',
      lineId: 'l1',
    });

    // On-line at (30, 20)
    controller.handlePointerDown(30, 20.4, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'pointOnLine',
      lineId: 'l1',
    });

    // On-circle at (115, 100)
    controller.handlePointerDown(115.2, 100, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'pointOnCircle',
      circleOrArcId: 'circ1',
    });

    // On-arc at 45 deg on arc1
    const d45 = 15 * Math.SQRT1_2;
    controller.handlePointerDown(200 + d45 + 0.2, 200 + d45 + 0.2, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'pointOnCircle',
      circleOrArcId: 'arc1',
    });
  });

  it('line tool supports polyline chaining, rubber-band, H/V/perpendicular/tangent auto-constraints, and closing loop', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    // Default tool is 'line'

    // Click 1 at (20, 20) with Alt (no snap)
    controller.handlePointerDown(20, 20, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(50, 20.3, 0.25, false);
    expect(controller.getSnapshot().rubberBand).toEqual({
      kind: 'line',
      start: [20, 20],
      end: [50, 20],
    });

    // Click 2 too close (< 1e-4) is ignored
    controller.handlePointerDown(20.00001, 20, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line')).toHaveLength(0);

    // Click 2 horizontal -> adds line + horizontal constraint
    controller.handlePointerDown(50, 20.3, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line')).toHaveLength(1);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'horizontal')).toBe(true);

    // Click 3 vertical -> adds line + vertical constraint
    controller.handlePointerDown(50.2, 50, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line')).toHaveLength(2);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'vertical')).toBe(true);

    // Click 4 closing back onto first point (20, 20) ends chain (rubberBand becomes null)
    controller.handlePointerDown(20.2, 20.1, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line')).toHaveLength(3);
    expect(controller.getSnapshot().rubberBand).toBeNull();

    // Diagonal chain -> perpendicular auto-constraint
    controller.handlePointerDown(100, 100, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(120, 120, 0.25, ALT_MOD, NO_HIT); // +45 deg
    // Move perpendicular (-1, +1) from (120, 120) -> (105, 135)
    controller.handlePointerDown(105, 135.2, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'perpendicular')).toBe(true);

    // Escape finishes polyline chain
    controller.handleEscape();
    expect(controller.getSnapshot().rubberBand).toBeNull();

    // Start from an arc endpoint -> tangent auto-constraint
    const d45 = 10 * Math.SQRT1_2;
    const ax = 200 + d45;
    const ay = 200 + d45;
    const arcEntities: readonly SketchEntity[] = [
      { id: 'c', kind: 'point', x: 200, y: 200, construction: false },
      { id: 's', kind: 'point', x: 210, y: 200, construction: false },
      { id: 'e', kind: 'point', x: ax, y: ay, construction: false },
      {
        id: 'arc-1',
        kind: 'arc',
        centerPointId: 'c',
        startPointId: 's',
        endPointId: 'e',
        radius: 10,
        ccw: true,
        construction: false,
      },
    ];
    controller.startEditSketch(
      'sk-tan',
      { plane: XY_PLANE, entities: arcEntities, constraints: [] },
      XY_FRAME,
      makeSolveResult(arcEntities),
      [],
      'machining',
      'mm',
    );
    controller.setTool('line');
    // Snap to arc endpoint 'e'
    controller.handlePointerDown(ax, ay, 0.25, NO_MOD, NO_HIT);
    // Draw tangent (-1, +1) direction from 'e'
    controller.handlePointerDown(ax - 15, ay + 15.1, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'tangent')).toBe(true);
  });

  it('rectangle tool shows rubber-band, ignores degenerate corners, and creates 4 points + 4 lines + 4 H/V constraints atomically', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    controller.setTool('rectangle');

    controller.handlePointerDown(10, 10, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(40, 30, 0.25, true);
    expect(controller.getSnapshot().rubberBand).toEqual({
      kind: 'rectangle',
      corner0: [10, 10],
      corner1: [40, 30],
    });

    // Degenerate zero-height second corner is ignored
    controller.handlePointerDown(40, 10, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Valid opposite corner
    controller.handlePointerDown(40, 30, 0.25, ALT_MOD, NO_HIT);
    const snap = controller.getSnapshot();
    expect(snap.entities.filter((e) => e.kind === 'point')).toHaveLength(4);
    expect(snap.entities.filter((e) => e.kind === 'line')).toHaveLength(4);
    expect(snap.constraints.filter((c) => c.kind === 'horizontal')).toHaveLength(2);
    expect(snap.constraints.filter((c) => c.kind === 'vertical')).toHaveLength(2);
    expect(snap.rubberBand).toBeNull();

    // Single atomic undo removes the entire rectangle
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(0);
    expect(controller.getSnapshot().constraints).toHaveLength(0);
  });

  it('circle tool cleans orphan center on cancel, preserves reused center, ignores tiny radius, and undoes atomically', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    controller.setTool('circle');

    // Click 1 creates center point at (20, 20)
    controller.handlePointerDown(20, 20, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(30, 20, 0.25, true);
    expect(controller.getSnapshot().rubberBand).toEqual({
      kind: 'circle',
      center: [20, 20],
      radius: 10,
    });
    expect(controller.getSnapshot().entities).toHaveLength(1);

    // Cancel via Escape removes orphan center
    controller.handleEscape();
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Draw circle for real: ignore radius < 1e-4, then accept radius = 15
    controller.handlePointerDown(20, 20, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(20.00001, 20, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'circle')).toHaveLength(0);

    controller.handlePointerDown(35, 20, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'circle')).toHaveLength(1);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'point')).toHaveLength(1);

    // Atomic undo removes both the circle AND the center point created on click 1
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Circle centered on origin creates fix constraint on click 1; atomic undo removes circle, center, AND fix constraint
    controller.handlePointerDown(0.1, 0.1, 0.25, NO_MOD, NO_HIT);
    controller.handlePointerDown(12, 0, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'fix')).toBe(true);
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(0);
    expect(controller.getSnapshot().constraints).toHaveLength(0);

    // Reusing an existing center point: cancel preserves it, and undo keeps it
    controller.setTool('point');
    controller.handlePointerDown(40, 40, 0.25, ALT_MOD, NO_HIT);
    const existingPtId = controller.getSnapshot().entities[0]!.id;

    controller.setTool('circle');
    controller.handlePointerDown(40.1, 40.1, 0.25, NO_MOD, NO_HIT); // snaps to existing pt
    controller.handleEscape(); // cancel stroke
    expect(controller.getSnapshot().entities.map((e) => e.id)).toEqual([existingPtId]);

    // Now finish circle on existing point -> undo removes only the circle, keeping existingPtId
    controller.handlePointerDown(40.1, 40.1, 0.25, NO_MOD, NO_HIT);
    controller.handlePointerDown(52, 40, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities).toHaveLength(2);
    controller.undo();
    expect(controller.getSnapshot().entities.map((e) => e.id)).toEqual([existingPtId]);
  });

  it('arc tool runs 3-point arc flow (chord/preview rubber-band, collinear guard, CCW/CW, cancel cleanup, atomic undo)', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    controller.setTool('arc');

    // Click 1 -> arc-start, cancel removes orphan start point
    controller.handlePointerDown(10, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(0, 10, 0.25, true);
    expect(controller.getSnapshot().rubberBand).toEqual({
      kind: 'arc-chord',
      start: [10, 0],
      end: [0, 10],
    });
    controller.handleEscape();
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Click 1 + Click 2 -> arc-end, cancel removes both created points
    controller.handlePointerDown(10, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(10.00001, 0, 0.25, ALT_MOD, NO_HIT); // too close, ignored
    controller.handlePointerDown(0, 10, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities).toHaveLength(2);

    // Collinear hover falls back to arc-chord rubber-band
    controller.handlePointerMove(5, 5, 0.25, true);
    expect(controller.getSnapshot().rubberBand).toEqual({
      kind: 'arc-chord',
      start: [10, 0],
      end: [0, 10],
    });

    // Collinear click 3 is ignored
    controller.handlePointerDown(5, 5, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'arc')).toHaveLength(0);

    // Non-collinear hover shows arc-preview (through (7.071, 7.071) => center (0, 0), r=10, ccw=true)
    const d45 = 10 * Math.SQRT1_2;
    controller.handlePointerMove(d45, d45, 0.25, true);
    const rb = controller.getSnapshot().rubberBand;
    expect(rb?.kind).toBe('arc-preview');
    if (rb?.kind === 'arc-preview') {
      expect(rb.center[0]).toBeCloseTo(0, 5);
      expect(rb.center[1]).toBeCloseTo(0, 5);
      expect(rb.radius).toBeCloseTo(10, 5);
      expect(rb.ccw).toBe(true);
    }

    // Cancel at arc-end removes both created points
    controller.setTool('select');
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Complete full arc (CW: start (10, 0), end (0, 10), through (-10, 0) => ccw = false)
    controller.setTool('arc');
    controller.handlePointerDown(10, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(0, 10, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(-10, 0, 0.25, ALT_MOD, NO_HIT);

    const arcs = controller.getSnapshot().entities.filter((e) => e.kind === 'arc');
    expect(arcs).toHaveLength(1);
    expect(arcs[0]!.ccw).toBe(false);
    expect(arcs[0]!.radius).toBeCloseTo(10, 5);

    // Atomic undo removes arc + center + created start & end points
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(0);

    // Arc starting at origin adds fix constraint on click 1; atomic undo removes arc, points, AND fix constraint
    controller.handlePointerDown(0.1, 0.1, 0.25, NO_MOD, NO_HIT);
    controller.handlePointerDown(10, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(5, 5, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'fix')).toBe(true);
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(0);
    expect(controller.getSnapshot().constraints).toHaveLength(0);
  });
});

describe('SketchSessionController selection, drag coalescing & error recovery', () => {
  it('handles select/multi-select, drag with zero intermediate undo pushes, atomic pointerUp commit, and Escape restore', async () => {
    const { controller, calls } = createSession();
    const entities: readonly SketchEntity[] = [
      { id: 'p1', kind: 'point', x: 10, y: 10, construction: false },
      { id: 'p2', kind: 'point', x: 30, y: 10, construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    ];
    const constraints: readonly SketchConstraint[] = [
      { id: 'c1', kind: 'horizontal', entityId: 'l1', driving: true },
    ];

    controller.startEditSketch(
      'sk-sel',
      { plane: XY_PLANE, entities, constraints },
      XY_FRAME,
      makeSolveResult(entities),
      [],
      'machining',
      'mm',
    );

    // Select constraint + shift toggle off/on
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: null, constraintId: 'c1' });
    expect([...controller.getSnapshot().selectedConstraintIds]).toEqual(['c1']);
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: null, constraintId: 'c1' });
    expect([...controller.getSnapshot().selectedConstraintIds]).toEqual([]);
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: null, constraintId: 'c1' });
    expect([...controller.getSnapshot().selectedConstraintIds]).toEqual(['c1']);

    // Select entity + shift toggle
    controller.handlePointerDown(20, 10, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual(['l1']);
    expect([...controller.getSnapshot().selectedConstraintIds]).toEqual([]);
    controller.handlePointerDown(20, 10, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual([]);

    // Non-existent pointId is ignored
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'missing', entityId: null, constraintId: null });
    expect(controller.getSnapshot().isDragging).toBe(false);

    // Shift+click point selects without starting drag, second Shift+click toggles it off
    controller.handlePointerDown(10, 10, 0.25, SHIFT_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual(['p1']);
    expect(controller.getSnapshot().isDragging).toBe(false);
    controller.handlePointerDown(10, 10, 0.25, SHIFT_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual([]);
    controller.handlePointerDown(10, 10, 0.25, SHIFT_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual(['p1']);
    // Shift+click empty canvas preserves selection
    controller.handlePointerDown(99, 99, 0.25, SHIFT_MOD, NO_HIT);
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual(['p1']);
    // Plain click empty canvas clears selection
    controller.handlePointerDown(99, 99, 0.25, NO_MOD, NO_HIT);
    expect([...controller.getSnapshot().selectedEntityIds]).toEqual([]);

    // Plain click point without moving -> pointerUp pushes NO undo and NO solve
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    expect(controller.getSnapshot().isDragging).toBe(true);
    controller.handlePointerUp();
    expect(controller.getSnapshot().isDragging).toBe(false);
    expect(controller.getSnapshot().canUndo).toBe(false);
    expect(calls).toHaveLength(0);

    // Drag point through multiple frames -> zero undo pushes during move, 1 atomic undo on pointerUp
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    controller.handlePointerMove(12, 14, 0.25, true);
    controller.handlePointerMove(16, 18, 0.25, true);
    // Snap near origin during drag should snap target to (0, 0)
    controller.handlePointerMove(0.5, 0.5, 0.25, false);

    expect(controller.getSnapshot().canUndo).toBe(false);
    expect(calls).toHaveLength(3);
    expect(calls[0]).toMatchObject({ extractProfiles: false, dragTarget: { pointId: 'p1', targetX: 12, targetY: 14 } });
    expect(calls[2]).toMatchObject({ extractProfiles: false, dragTarget: { pointId: 'p1', targetX: 0, targetY: 0 } });

    controller.handlePointerUp();
    expect(controller.getSnapshot().isDragging).toBe(false);
    expect(controller.getSnapshot().canUndo).toBe(true);
    expect(calls).toHaveLength(4);
    expect(calls[3]).toMatchObject({ extractProfiles: true, dragTarget: { pointId: 'p1', targetX: 0, targetY: 0 } });

    // Drag + Escape restores pre-drag coordinates without pushing undo
    controller.undo(); // back to clean state
    await flushMicrotasks();
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    controller.handlePointerMove(55, 55, 0.25, true);
    controller.handleEscape();
    expect(controller.getSnapshot().isDragging).toBe(false);
    expect(controller.getSnapshot().canUndo).toBe(false);
    const p1 = controller.getSnapshot().entities.find((e) => e.id === 'p1');
    expect(p1?.kind === 'point' ? [p1.x, p1.y] : null).toEqual([10, 10]);
  });

  it('ignores null coalesced solves, stale non-drag generations, stale commitGenerations, and recovers from solver errors', async () => {
    const { controller, pending, failNext } = createSession({ deferred: true });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');
    const solve0 = pending[0]!; // initial solve (gen 2, commitGen 1)

    // Add a point -> bumps commitGen to 2 and requests solve1 (gen 3, commitGen 2)
    controller.setTool('point');
    controller.handlePointerDown(25, 25, 0.25, ALT_MOD, NO_HIT);
    const solve1 = pending[1]!;

    // Add second point -> bumps commitGen to 3 and requests solve2 (gen 4, commitGen 3)
    controller.handlePointerDown(45, 45, 0.25, ALT_MOD, NO_HIT);
    const solve2 = pending[2]!;

    // Null coalesced result is ignored cleanly
    solve1.resolve(null);
    await flushMicrotasks();
    expect(controller.getSnapshot().entities).toHaveLength(2);

    // Stale solve0 resolving late (older commitGen) must NOT clobber the 2 points
    solve0.resolve({
      solveResult: makeSolveResult([]),
      profiles: [],
      durationMs: 0.1,
    });
    await flushMicrotasks();
    expect(controller.getSnapshot().entities).toHaveLength(2);

    // Latest solve2 applies cleanly
    solve2.resolve({
      solveResult: makeSolveResult([
        { id: 'pt-1', kind: 'point', x: 25, y: 25, construction: false },
        { id: 'pt-2', kind: 'point', x: 45, y: 45, construction: false },
      ]),
      profiles: [],
      durationMs: 0.5,
    });
    await flushMicrotasks();
    expect(controller.getSnapshot().solveResult?.entities).toHaveLength(2);

    // Worker rejection is caught, logged, and does not break future operations
    failNext(new Error('WASM solver boom'));
    controller.handlePointerDown(65, 65, 0.25, ALT_MOD, NO_HIT);
    await flushMicrotasks();
    expect(errSpy).toHaveBeenCalledWith('Sketch preview solve error:', expect.any(Error));
    expect(controller.getSnapshot().entities).toHaveLength(3);
  });
});

describe('SketchSessionController geometric constraints', () => {
  const baseEntities: readonly SketchEntity[] = [
    { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
    { id: 'p2', kind: 'point', x: 20, y: 5, construction: false },
    { id: 'p3', kind: 'point', x: 0, y: 20, construction: false },
    { id: 'p4', kind: 'point', x: 20, y: 25, construction: false },
    { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    { id: 'l2', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
    { id: 'c1', kind: 'point', x: 50, y: 50, construction: false },
    { id: 'c2', kind: 'point', x: 80, y: 50, construction: false },
    { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 10, construction: false },
    { id: 'circ2', kind: 'circle', centerPointId: 'c2', radius: 12, construction: false },
  ];

  function setupEdit() {
    const ctx = createSession();
    ctx.controller.startEditSketch(
      'sk-c',
      { plane: XY_PLANE, entities: baseEntities, constraints: [] },
      XY_FRAME,
      makeSolveResult(baseEntities),
      [],
      'machining',
      'mm',
    );
    return ctx.controller;
  }

  function selectIds(controller: SketchSessionController, ids: readonly string[]) {
    // Clear first
    controller.handlePointerDown(999, 999, 0.25, NO_MOD, NO_HIT);
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]!;
      const isPoint = baseEntities.some((e) => e.id === id && e.kind === 'point');
      controller.handlePointerDown(
        0,
        0,
        0.25,
        SHIFT_MOD,
        isPoint
          ? { pointId: id, entityId: null, constraintId: null }
          : { pointId: null, entityId: id, constraintId: null },
      );
    }
  }

  it('validates and applies all 10 GeometricConstraintKinds with proper entity payloads', () => {
    const controller = setupEdit();

    const allKinds: readonly GeometricConstraintKind[] = [
      'fix',
      'coincident',
      'horizontal',
      'vertical',
      'parallel',
      'perpendicular',
      'tangent',
      'equal',
      'concentric',
      'midpoint',
    ];
    // With nothing selected, all 10 are disallowed
    for (const k of allKinds) {
      expect(controller.canApplyConstraint(k)).toBe(false);
      expect(controller.applyConstraint(k)).toBe(false);
    }

    // fix on point
    selectIds(controller, ['p1']);
    expect(controller.applyConstraint('fix')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({ kind: 'fix', pointId: 'p1' });

    // fix on circle (fixes its centerPointId)
    selectIds(controller, ['circ1']);
    expect(controller.applyConstraint('fix')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({ kind: 'fix', pointId: 'c1' });

    // coincident on 2 points
    selectIds(controller, ['p1', 'p2']);
    expect(controller.applyConstraint('coincident')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'coincident',
      pointAId: 'p1',
      pointBId: 'p2',
    });

    // horizontal & vertical on 2 points
    expect(controller.applyConstraint('horizontal')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'horizontal',
      pointAId: 'p1',
      pointBId: 'p2',
    });
    expect(controller.applyConstraint('vertical')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'vertical',
      pointAId: 'p1',
      pointBId: 'p2',
    });

    // horizontal & vertical on lines
    selectIds(controller, ['l1', 'l2']);
    expect(controller.applyConstraint('horizontal')).toBe(true);
    expect(controller.getSnapshot().constraints.slice(-2)).toMatchObject([
      { kind: 'horizontal', entityId: 'l1' },
      { kind: 'horizontal', entityId: 'l2' },
    ]);
    expect(controller.applyConstraint('vertical')).toBe(true);

    // parallel, perpendicular, equal on 2 lines
    expect(controller.applyConstraint('parallel')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'parallel',
      lineAId: 'l1',
      lineBId: 'l2',
    });
    expect(controller.applyConstraint('perpendicular')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'perpendicular',
      lineAId: 'l1',
      lineBId: 'l2',
    });
    expect(controller.applyConstraint('equal')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'equal',
      entityAId: 'l1',
      entityBId: 'l2',
    });

    // equal, concentric, tangent on 2 circles
    selectIds(controller, ['circ1', 'circ2']);
    expect(controller.applyConstraint('equal')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'equal',
      entityAId: 'circ1',
      entityBId: 'circ2',
    });
    expect(controller.applyConstraint('concentric')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'concentric',
      entityAId: 'circ1',
      entityBId: 'circ2',
    });
    expect(controller.applyConstraint('tangent')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'tangent',
      entityAId: 'circ1',
      entityBId: 'circ2',
      mode: 'auto',
    });

    // tangent on line + circle
    selectIds(controller, ['l1', 'circ1']);
    expect(controller.applyConstraint('tangent')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'tangent',
      entityAId: 'l1',
      entityBId: 'circ1',
    });

    // midpoint on 1 point + 1 line
    selectIds(controller, ['p3', 'l1']);
    expect(controller.applyConstraint('midpoint')).toBe(true);
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'midpoint',
      pointId: 'p3',
      lineId: 'l1',
    });
  });
});

describe('SketchSessionController dimensions, editing & unit conversion', () => {
  const entities: readonly SketchEntity[] = [
    { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
    { id: 'p2', kind: 'point', x: 30, y: 0, construction: false },
    { id: 'p3', kind: 'point', x: 0, y: 40, construction: false },
    { id: 'p4', kind: 'point', x: 30, y: 40, construction: false },
    { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
    { id: 'l2', kind: 'line', startPointId: 'p1', endPointId: 'p3', construction: false },
    { id: 'l3', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
    { id: 'c1', kind: 'point', x: 80, y: 80, construction: false },
    { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 15, construction: false },
  ];

  function setupDimSession(
    extraConstraints: readonly SketchConstraint[] = [],
    unit: 'mm' | 'um' | 'in' = 'mm',
  ) {
    const ctx = createSession();
    ctx.controller.startEditSketch(
      'sk-dim',
      { plane: XY_PLANE, entities, constraints: extraConstraints },
      XY_FRAME,
      makeSolveResult(entities),
      [],
      'machining',
      unit,
    );
    return ctx.controller;
  }

  it('creates and re-edits line length, point-point, point-line, radius, and angle dimensions via pointer & selection', () => {
    const controller = setupDimSession();
    expect(controller.getSnapshot().dimensionPickHint).toBeNull();

    // 1) Pre-select line l1 and switch to dimension tool -> creates line length distance
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    controller.setTool('dimension');
    expect(controller.getSnapshot().dimensionPickHint).toContain('Click line');
    const lineDimId = controller.getSnapshot().editingDimensionId;
    expect(lineDimId).not.toBeNull();
    expect(controller.getSnapshot().constraints.find((c) => c.id === lineDimId)).toMatchObject({
      kind: 'distance',
      targetKind: 'point',
      value: 30,
    });

    // Clicking l1 again edits the existing constraint instead of duplicating it
    const countBefore = controller.getSnapshot().constraints.length;
    controller.cancelEditDimension();
    expect(controller.getSnapshot().editingDimensionId).toBeNull();
    controller.handlePointerDown(15, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect(controller.getSnapshot().constraints).toHaveLength(countBefore);
    expect(controller.getSnapshot().editingDimensionId).toBe(lineDimId);

    // Clicking empty canvas closes editingDimensionId
    controller.handlePointerDown(200, 200, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().editingDimensionId).toBeNull();

    // Clicking existing dimensional constraint re-opens edit
    controller.handlePointerDown(15, 0, 0.25, NO_MOD, { pointId: null, entityId: null, constraintId: lineDimId });
    expect(controller.getSnapshot().editingDimensionId).toBe(lineDimId);

    // 2) Point -> Point distance
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p2', entityId: null, constraintId: null });
    expect(controller.getSnapshot().dimensionPickHint).toContain('second point or line');
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p3', entityId: null, constraintId: null });
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'distance',
      pointAId: 'p2',
      targetKind: 'point',
      targetId: 'p3',
      value: 50, // 3-4-5 triangle
    });

    // Re-triggering p3->p2 edits existing instead of creating duplicate
    const ptDistId = controller.getSnapshot().editingDimensionId;
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p3', entityId: null, constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p2', entityId: null, constraintId: null });
    expect(controller.getSnapshot().editingDimensionId).toBe(ptDistId);

    // 3) Point -> Line distance (p4 to l1 is 40 mm), re-click edits existing
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p4', entityId: null, constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    const ptLineDimId = controller.getSnapshot().editingDimensionId;
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'distance',
      pointAId: 'p4',
      targetKind: 'line',
      targetId: 'l1',
      value: 40,
    });
    controller.cancelEditDimension();
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p4', entityId: null, constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect(controller.getSnapshot().editingDimensionId).toBe(ptLineDimId);

    // Point -> empty resets dim-point stroke
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: 'p4', entityId: null, constraintId: null });
    controller.handlePointerDown(200, 200, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().dimensionPickHint).toContain('Click line');

    // 4) Circle radius dimension + re-click edits existing
    controller.handlePointerDown(80, 80, 0.25, NO_MOD, { pointId: null, entityId: 'circ1', constraintId: null });
    const radDimId = controller.getSnapshot().editingDimensionId;
    expect(controller.getSnapshot().constraints.at(-1)).toMatchObject({
      kind: 'radius',
      entityId: 'circ1',
      value: 15,
    });
    controller.cancelEditDimension();
    controller.handlePointerDown(80, 80, 0.25, NO_MOD, { pointId: null, entityId: 'circ1', constraintId: null });
    expect(controller.getSnapshot().editingDimensionId).toBe(radDimId);

    // Non-existent entityId in dimension tool is ignored cleanly
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'does-not-exist', constraintId: null });

    // 5) Shift+line -> second line angle dimension (l1 & l2 are 90 deg) + re-click edits existing
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect(controller.getSnapshot().dimensionPickHint).toContain('second line');
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l2', constraintId: null });
    const angDimId = controller.getSnapshot().editingDimensionId;
    const ang = controller.getSnapshot().constraints.at(-1);
    expect(ang?.kind).toBe('angle');
    if (ang?.kind === 'angle') {
      expect(ang.valueRad).toBeCloseTo(Math.PI / 2, 9);
    }
    controller.cancelEditDimension();
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l2', constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    expect(controller.getSnapshot().editingDimensionId).toBe(angDimId);

    // Parallel lines l1 & l3 fall back to PI/2 angle
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l3', constraintId: null });
    const parAng = controller.getSnapshot().constraints.at(-1);
    expect(parAng?.kind).toBe('angle');
    if (parAng?.kind === 'angle') {
      expect(parAng.valueRad).toBeCloseTo(Math.PI / 2, 9);
    }

    // dim-line followed by empty canvas resets stroke
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    controller.handlePointerDown(200, 200, 0.25, NO_MOD, NO_HIT);
    expect(controller.getSnapshot().dimensionPickHint).toContain('Click line');
  });

  it('creates dimensions from pre-selection for 2 lines, 2 points, point+line, and circle', () => {
    const c1 = setupDimSession();
    c1.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    c1.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l2', constraintId: null });
    c1.setTool('dimension');
    expect(c1.getSnapshot().constraints.at(-1)?.kind).toBe('angle');

    const c2 = setupDimSession();
    c2.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    c2.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: 'p4', entityId: null, constraintId: null });
    c2.setTool('dimension');
    expect(c2.getSnapshot().constraints.at(-1)).toMatchObject({ kind: 'distance', targetKind: 'point' });

    const c3 = setupDimSession();
    c3.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: 'p4', entityId: null, constraintId: null });
    c3.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    c3.setTool('dimension');
    expect(c3.getSnapshot().constraints.at(-1)).toMatchObject({ kind: 'distance', targetKind: 'line' });

    const c4 = setupDimSession();
    c4.handlePointerDown(0, 0, 0.25, NO_MOD, { pointId: null, entityId: 'circ1', constraintId: null });
    c4.setTool('dimension');
    expect(c4.getSnapshot().constraints.at(-1)?.kind).toBe('radius');
  });

  it('validates commitDimensionValue (units, angle bounds, signed distances) and toggleDimensionDriving', () => {
    const constraints: readonly SketchConstraint[] = [
      { id: 'c-dist', kind: 'distance', pointAId: 'p1', targetKind: 'point', targetId: 'p2', value: 30, driving: true },
      { id: 'c-ang', kind: 'angle', lineAId: 'l1', lineBId: 'l2', valueRad: Math.PI / 2, driving: true },
      { id: 'c-signed', kind: 'horizontalDistance', pointAId: 'p1', pointBId: 'p2', value: 10, signed: true, driving: true },
      { id: 'c-geo', kind: 'horizontal', entityId: 'l1', driving: true },
    ];
    const controller = setupDimSession(constraints, 'in');

    // beginEditDimension rejects geometric or missing constraints
    controller.beginEditDimension('c-geo');
    expect(controller.getSnapshot().editingDimensionId).toBeNull();
    controller.beginEditDimension('missing');
    expect(controller.getSnapshot().editingDimensionId).toBeNull();

    // Invalid commits
    expect(controller.commitDimensionValue('c-dist', Number.NaN)).toBe(false);
    expect(controller.commitDimensionValue('missing', 10)).toBe(false);
    expect(controller.commitDimensionValue('c-geo', 10)).toBe(false);
    expect(controller.commitDimensionValue('c-dist', 0)).toBe(false);
    expect(controller.commitDimensionValue('c-dist', -5)).toBe(false);
    expect(controller.commitDimensionValue('c-ang', 0)).toBe(false);
    expect(controller.commitDimensionValue('c-ang', 180)).toBe(false);

    // Valid commit in inches: 2 in = 50.8 mm
    expect(controller.commitDimensionValue('c-dist', 2)).toBe(true);
    const updatedDist = controller.getSnapshot().constraints.find((c) => c.id === 'c-dist');
    expect(updatedDist?.kind === 'distance' ? updatedDist.value : 0).toBeCloseTo(50.8, 9);

    // Valid angle commit: 60 deg = PI/3 rad
    expect(controller.commitDimensionValue('c-ang', 60)).toBe(true);
    const updatedAng = controller.getSnapshot().constraints.find((c) => c.id === 'c-ang');
    expect(updatedAng?.kind === 'angle' ? updatedAng.valueRad : 0).toBeCloseTo(Math.PI / 3, 9);

    // Signed horizontalDistance allows negative and zero values
    expect(controller.commitDimensionValue('c-signed', -1)).toBe(true);
    const updatedSigned = controller.getSnapshot().constraints.find((c) => c.id === 'c-signed');
    expect(updatedSigned?.kind === 'horizontalDistance' ? updatedSigned.value : 0).toBeCloseTo(-25.4, 9);

    // toggleDimensionDriving
    expect(controller.toggleDimensionDriving('missing')).toBe(false);
    expect(controller.toggleDimensionDriving('c-geo')).toBe(false);
    expect(controller.toggleDimensionDriving('c-dist')).toBe(true);
    expect(controller.getSnapshot().constraints.find((c) => c.id === 'c-dist')?.driving).toBe(false);
    expect(controller.toggleDimensionDriving('c-dist')).toBe(true);
    expect(controller.getSnapshot().constraints.find((c) => c.id === 'c-dist')?.driving).toBe(true);
  });
});

describe('SketchSessionController construction, cascading delete, Escape cascade & undo/redo', () => {
  it('toggles constructionMode when nothing selected, or toggles selected entities with undo', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');

    expect(controller.getSnapshot().constructionMode).toBe(false);
    controller.toggleConstruction();
    expect(controller.getSnapshot().constructionMode).toBe(true);
    expect(controller.getSnapshot().canUndo).toBe(false);

    // Create point while constructionMode = true
    controller.setTool('point');
    controller.handlePointerDown(20, 20, 0.25, ALT_MOD, NO_HIT);
    const pt1Id = controller.getSnapshot().entities[0]!.id;
    expect(controller.getSnapshot().entities[0]!.construction).toBe(true);

    // Create second point while constructionMode = false
    controller.toggleConstruction();
    controller.handlePointerDown(40, 20, 0.25, ALT_MOD, NO_HIT);
    const pt2Id = controller.getSnapshot().entities[1]!.id;
    expect(controller.getSnapshot().entities[1]!.construction).toBe(false);

    // Select both (mixed construction) -> toggleConstruction sets BOTH to true
    controller.setTool('select');
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: pt1Id, entityId: null, constraintId: null });
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: pt2Id, entityId: null, constraintId: null });
    controller.toggleConstruction();
    expect(controller.getSnapshot().entities.every((e) => e.construction)).toBe(true);

    // Now all selected are construction -> toggleConstruction sets BOTH to false
    controller.toggleConstruction();
    expect(controller.getSnapshot().entities.every((e) => !e.construction)).toBe(true);
  });

  it('cascades entity deletion across dependent lines/circles/arcs and all constraint kinds, with undo/redo', () => {
    const entities: readonly SketchEntity[] = [
      { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'p2', kind: 'point', x: 20, y: 0, construction: false },
      { id: 'p3', kind: 'point', x: 20, y: 20, construction: false },
      { id: 'p4', kind: 'point', x: 40, y: 20, construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      { id: 'l2', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
      { id: 'circ1', kind: 'circle', centerPointId: 'p1', radius: 10, construction: false },
      { id: 'arc1', kind: 'arc', centerPointId: 'p4', startPointId: 'p1', endPointId: 'p3', radius: 15, ccw: true, construction: false },
    ];
    const constraints: readonly SketchConstraint[] = [
      { id: 'c-coinc', kind: 'coincident', pointAId: 'p1', pointBId: 'p4', driving: true },
      { id: 'c-fix', kind: 'fix', pointId: 'p1', x: 0, y: 0, driving: true },
      { id: 'c-h', kind: 'horizontal', entityId: 'l1', driving: true },
      { id: 'c-v', kind: 'vertical', pointAId: 'p1', pointBId: 'p3', driving: true },
      { id: 'c-par', kind: 'parallel', lineAId: 'l1', lineBId: 'l2', driving: true },
      { id: 'c-perp', kind: 'perpendicular', lineAId: 'l1', lineBId: 'l2', driving: true },
      { id: 'c-ang', kind: 'angle', lineAId: 'l1', lineBId: 'l2', valueRad: 1, driving: true },
      { id: 'c-tan', kind: 'tangent', entityAId: 'l1', entityBId: 'circ1', mode: 'auto', driving: true },
      { id: 'c-eq', kind: 'equal', entityAId: 'l1', entityBId: 'l2', driving: true },
      { id: 'c-conc', kind: 'concentric', entityAId: 'circ1', entityBId: 'arc1', driving: true },
      { id: 'c-mid', kind: 'midpoint', pointId: 'p4', lineId: 'l1', driving: true },
      { id: 'c-pol', kind: 'pointOnLine', pointId: 'p4', lineId: 'l1', driving: true },
      { id: 'c-poc', kind: 'pointOnCircle', pointId: 'p4', circleOrArcId: 'circ1', driving: true },
      { id: 'c-dist', kind: 'distance', pointAId: 'p1', targetKind: 'point', targetId: 'p4', value: 10, driving: true },
      { id: 'c-hd', kind: 'horizontalDistance', pointAId: 'p1', pointBId: 'p4', value: 10, driving: true },
      { id: 'c-vd', kind: 'verticalDistance', pointAId: 'p1', pointBId: 'p4', value: 10, driving: true },
      { id: 'c-rad', kind: 'radius', entityId: 'circ1', value: 10, driving: true },
      { id: 'c-dia', kind: 'diameter', entityId: 'arc1', value: 30, driving: true },
      // Independent constraint that should survive deleting p1:
      { id: 'c-keep', kind: 'fix', pointId: 'p4', x: 40, y: 20, driving: true },
    ];

    const { controller } = createSession();
    controller.startEditSketch(
      'sk-del',
      { plane: XY_PLANE, entities, constraints },
      XY_FRAME,
      makeSolveResult(entities),
      [],
      'machining',
      'mm',
    );

    // No-op delete when nothing selected
    controller.deleteSelected();
    expect(controller.getSnapshot().canUndo).toBe(false);

    // Open editingDimensionId on c-rad, deselect c-rad via Shift+click so it is cleared by entity cascade,
    // then select p1 and delete -> cascades l1, circ1, arc1 and all 18 constraints
    controller.beginEditDimension('c-rad');
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: null, entityId: null, constraintId: 'c-rad' });
    controller.handlePointerDown(0, 0, 0.25, SHIFT_MOD, { pointId: 'p1', entityId: null, constraintId: null });
    controller.deleteSelected();

    const afterDel = controller.getSnapshot();
    expect(afterDel.editingDimensionId).toBeNull();
    expect(afterDel.entities.map((e) => e.id)).toEqual(['p2', 'p3', 'p4', 'l2']);
    expect(afterDel.constraints.map((c) => c.id)).toEqual(['c-keep']);
    expect(afterDel.canUndo).toBe(true);
    expect(afterDel.canRedo).toBe(false);

    // Undo restores all 8 entities and 19 constraints
    controller.undo();
    expect(controller.getSnapshot().entities).toHaveLength(8);
    expect(controller.getSnapshot().constraints).toHaveLength(19);
    expect(controller.getSnapshot().canUndo).toBe(false);
    expect(controller.getSnapshot().canRedo).toBe(true);

    // Redo re-applies the cascade delete
    controller.redo();
    expect(controller.getSnapshot().entities.map((e) => e.id)).toEqual(['p2', 'p3', 'p4', 'l2']);
    expect(controller.getSnapshot().constraints.map((c) => c.id)).toEqual(['c-keep']);
    expect(controller.getSnapshot().canRedo).toBe(false);
  });

  it('follows the exact handleEscape priority cascade: dimension edit -> drag -> stroke -> tool -> selection', () => {
    const entities: readonly SketchEntity[] = [
      { id: 'p1', kind: 'point', x: 10, y: 10, construction: false },
      { id: 'c1', kind: 'point', x: 50, y: 50, construction: false },
      { id: 'circ1', kind: 'circle', centerPointId: 'c1', radius: 10, construction: false },
    ];
    const constraints: readonly SketchConstraint[] = [
      { id: 'c-rad', kind: 'radius', entityId: 'circ1', value: 10, driving: true },
    ];

    const { controller } = createSession();
    controller.startEditSketch(
      'sk-esc',
      { plane: XY_PLANE, entities, constraints },
      XY_FRAME,
      makeSolveResult(entities),
      [],
      'machining',
      'mm',
    );

    // 1) Escape closes editingDimensionId first
    controller.setTool('dimension');
    controller.beginEditDimension('c-rad');
    expect(controller.getSnapshot().editingDimensionId).toBe('c-rad');
    controller.handleEscape();
    expect(controller.getSnapshot().editingDimensionId).toBeNull();
    expect(controller.getSnapshot().activeTool).toBe('dimension');

    // 2) Escape switches non-select tool back to select
    controller.handleEscape();
    expect(controller.getSnapshot().activeTool).toBe('select');

    // 3) Escape clears remaining selection (c-rad was selected by beginEditDimension)
    expect(controller.getSnapshot().selectedConstraintIds.has('c-rad')).toBe(true);
    controller.handleEscape();
    expect(controller.getSnapshot().selectedConstraintIds.size).toBe(0);

    // 4) Escape when idle in select tool with nothing selected is a clean no-op
    controller.handleEscape();
    expect(controller.getSnapshot().activeTool).toBe('select');
  });
});

describe('SketchSessionController M3.4a advanced entities, modify ops, project, text & diagnostics', () => {
  it('creates ellipse, straightSlot, arcSlot, and regularPolygon interactively with live rubber-band and atomic undo/redo', async () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');

    // 1) Ellipse (3 clicks: center -> major -> minor)
    controller.setTool('ellipse');
    controller.handlePointerDown(0, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(20, 0, 0.25, true);
    expect(controller.getSnapshot().rubberBand?.kind).toBe('line');
    controller.handlePointerDown(20, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(0, 10, 0.25, true);
    expect(controller.getSnapshot().rubberBand?.kind).toBe('ellipse');
    controller.handlePointerDown(0, 10, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.some((e) => e.kind === 'ellipse')).toBe(true);

    // Lowering to canonical commit SketchData converts ellipse into a closed line loop
    const commitData = await controller.getFinalSketchData();
    expect(commitData).not.toBeNull();
    expect(commitData!.entities.every((e) => (e as ExtendedSketchEntity).kind !== 'ellipse')).toBe(
      true,
    );
    expect(commitData!.entities.filter((e) => e.kind === 'line').length).toBeGreaterThanOrEqual(24);

    // Atomic undo removes the ellipse cleanly
    controller.undo();
    expect(controller.getSnapshot().entities.some((e) => e.kind === 'ellipse')).toBe(false);
    controller.redo();
    expect(controller.getSnapshot().entities.some((e) => e.kind === 'ellipse')).toBe(true);

    // 2) Straight slot (3 clicks)
    controller.setTool('straightSlot');
    controller.handlePointerDown(30, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(60, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(45, 5, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'arc').length).toBeGreaterThanOrEqual(2);

    // 3) Arc slot (3 clicks)
    controller.setArcSlotWidthMm(5);
    controller.setTool('arcSlot');
    controller.handlePointerDown(-40, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(-25, 0, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerDown(-40, 15, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'arc').length).toBeGreaterThanOrEqual(6);

    // 4) Regular polygon (2 clicks with configurable sides)
    controller.setPolygonOptions(6, 'inscribed');
    controller.setTool('regularPolygon');
    controller.handlePointerDown(0, -40, 0.25, ALT_MOD, NO_HIT);
    controller.handlePointerMove(12, -40, 0.25, true);
    expect(controller.getSnapshot().rubberBand?.kind).toBe('polygon');
    controller.handlePointerDown(12, -40, 0.25, ALT_MOD, NO_HIT);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line').length).toBeGreaterThanOrEqual(8);
  });

  it('executes offset, trim, extend, mirror, linearPattern, circularPattern, fillet, and symmetric/collinear constraints', async () => {
    const { controller } = createSession();
    // Two perpendicular lines sharing corner p1=(20,0) plus an extra line for collinear & mirror
    const baseEntities: readonly SketchEntity[] = [
      { id: 'p0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'p1', kind: 'point', x: 20, y: 0, construction: false },
      { id: 'p2', kind: 'point', x: 20, y: 20, construction: false },
      { id: 'l0', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      // Crossing cutter line for trim
      { id: 'p3', kind: 'point', x: 10, y: -5, construction: false },
      { id: 'p4', kind: 'point', x: 10, y: 25, construction: false },
      { id: 'lcut', kind: 'line', startPointId: 'p3', endPointId: 'p4', construction: false },
      // Construction mirror line
      { id: 'pm0', kind: 'point', x: -10, y: -10, construction: true },
      { id: 'pm1', kind: 'point', x: -10, y: 30, construction: true },
      { id: 'lmir', kind: 'line', startPointId: 'pm0', endPointId: 'pm1', construction: true },
    ];
    controller.startEditSketch(
      'sk-mod',
      { plane: XY_PLANE, entities: baseEntities, constraints: [] },
      XY_FRAME,
      makeSolveResult(baseEntities),
      [],
      'machining',
      'mm',
    );

    // 1) Fillet with too-large radius -> surfaces error without mutating state or undo stack
    controller.setTool('select');
    controller.handlePointerDown(5, 0, 0.25, NO_MOD, { pointId: null, entityId: 'l0', constraintId: null });
    controller.handlePointerDown(20, 10, 0.25, SHIFT_MOD, { pointId: null, entityId: 'l1', constraintId: null });
    const countBeforeError = controller.getSnapshot().entities.length;
    expect(controller.applyFilletSelected(50)).toBe(false);
    expect(controller.getSnapshot().statusMessage?.kind).toBe('error');
    expect(controller.getSnapshot().entities.length).toBe(countBeforeError);
    expect(controller.getSnapshot().canUndo).toBe(false);

    // 2) Valid fillet R=4 succeeds
    expect(controller.applyFilletSelected(4)).toBe(true);
    expect(controller.getSnapshot().entities.some((e) => e.kind === 'arc')).toBe(true);
    expect(controller.getSnapshot().canUndo).toBe(true);

    // 3) Offset lcut by +3 mm
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: null, entityId: 'lcut', constraintId: null });
    expect(controller.applyOffset(3)).toBe(true);
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line').length).toBeGreaterThanOrEqual(5);

    // 4) Mirror lcut across construction line lmir -> creates mirrored line + symmetric constraints
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: null, entityId: 'lcut', constraintId: null });
    controller.handlePointerDown(-10, 10, 0.25, SHIFT_MOD, { pointId: null, entityId: 'lmir', constraintId: null });
    expect(controller.applyMirror()).toBe(true);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'symmetric')).toBe(true);

    // 5) Linear Pattern & Circular Pattern on lcut
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: null, entityId: 'lcut', constraintId: null });
    expect(controller.applyLinearPattern({ count: 2, spacingMm: 5, direction: [1, 0] })).toBe(true);
    controller.handlePointerDown(10, 10, 0.25, NO_MOD, { pointId: null, entityId: 'lcut', constraintId: null });
    expect(controller.applyCircularPattern({ count: 3, center: [0, 0] })).toBe(true);

    // 6) Trim and Extend tools
    controller.setTool('trim');
    controller.handlePointerDown(2, 0, 0.25, ALT_MOD, { pointId: null, entityId: 'l0', constraintId: null });
    expect(controller.getSnapshot().statusMessage?.kind).not.toBe('error');

    // Extend on a line that reaches lcut
    const extendBase: readonly SketchEntity[] = [
      { id: 'ep0', kind: 'point', x: 0, y: 5, construction: false },
      { id: 'ep1', kind: 'point', x: 5, y: 5, construction: false },
      { id: 'el0', kind: 'line', startPointId: 'ep0', endPointId: 'ep1', construction: false },
      { id: 'ep2', kind: 'point', x: 15, y: 0, construction: false },
      { id: 'ep3', kind: 'point', x: 15, y: 15, construction: false },
      { id: 'el1', kind: 'line', startPointId: 'ep2', endPointId: 'ep3', construction: false },
    ];
    controller.startEditSketch(
      'sk-ext',
      { plane: XY_PLANE, entities: extendBase, constraints: [] },
      XY_FRAME,
      makeSolveResult(extendBase),
      [],
      'machining',
      'mm',
    );
    controller.setTool('extend');
    controller.handlePointerDown(4.9, 5, 0.25, ALT_MOD, { pointId: null, entityId: 'el0', constraintId: null });
    const extendedEnd = controller.getSnapshot().entities.find((e) => e.id === 'ep1');
    expect(extendedEnd?.kind === 'point' ? extendedEnd.x : 0).toBeCloseTo(15, 3);

    // 7) Symmetric (2 points + 1 line) & Collinear (2 lines) constraints
    controller.setTool('select');
    controller.handlePointerDown(0, 5, 0.25, NO_MOD, { pointId: 'ep0', entityId: null, constraintId: null });
    controller.handlePointerDown(15, 0, 0.25, SHIFT_MOD, { pointId: 'ep2', entityId: null, constraintId: null });
    controller.handlePointerDown(15, 10, 0.25, SHIFT_MOD, { pointId: null, entityId: 'el1', constraintId: null });
    expect(controller.canApplyConstraint('symmetric')).toBe(true);
    expect(controller.applyConstraint('symmetric')).toBe(true);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'symmetric')).toBe(true);

    controller.handlePointerDown(2, 5, 0.25, NO_MOD, { pointId: null, entityId: 'el0', constraintId: null });
    controller.handlePointerDown(15, 10, 0.25, SHIFT_MOD, { pointId: null, entityId: 'el1', constraintId: null });
    expect(controller.canApplyConstraint('collinear')).toBe(true);
    expect(controller.applyConstraint('collinear')).toBe(true);
    expect(controller.getSnapshot().constraints.some((c) => c.kind === 'collinear')).toBe(true);

    // Commit boundary filters extended constraints cleanly while preserving geometry
    const committed = toCommitSketchData(
      {
        plane: XY_PLANE,
        entities: controller.getSnapshot().entities,
        constraints: controller.getSnapshot().constraints,
      },
      'machining',
    );
    expect(
      committed.constraints.every(
        (c) => (c as { readonly kind: string }).kind !== 'symmetric' && (c as { readonly kind: string }).kind !== 'collinear',
      ),
    ).toBe(true);
  });

  it('projects 3D edges with perpendicular-edge warning guard and creates/validates sketch vector text without corrupting state', () => {
    const { controller } = createSession();
    controller.startNewSketch(XY_PLANE, XY_FRAME, 'machining', 'mm');

    // Only a perpendicular edge -> warning, returns false, no undo push
    expect(
      controller.projectEdges([
        { edgeIndex: 0, curveKind: 'line', startPoint: [0, 0, 0], endPoint: [0, 0, 20] },
      ]),
    ).toBe(false);
    expect(controller.getSnapshot().statusMessage?.kind).toBe('warning');
    expect(controller.getSnapshot().canUndo).toBe(false);

    // Valid + perpendicular edge -> projects valid edge, warns about skipped edge
    expect(
      controller.projectEdges([
        { edgeIndex: 0, curveKind: 'line', startPoint: [0, 0, 10], endPoint: [20, 0, 10] },
        { edgeIndex: 1, curveKind: 'line', startPoint: [0, 0, 0], endPoint: [0, 0, 10] },
      ]),
    ).toBe(true);
    expect(controller.getSnapshot().statusMessage?.kind).toBe('warning');
    expect(controller.getSnapshot().entities.filter((e) => e.kind === 'line')).toHaveLength(1);

    // Empty text and zero-height text -> error toast without mutating entities or undo stack
    const prevCount = controller.getSnapshot().entities.length;
    expect(controller.addVectorText({ text: '   ', origin: [0, 0], heightMm: 10, mode: 'outline' })).toBe(false);
    expect(controller.getSnapshot().statusMessage?.kind).toBe('error');
    expect(controller.getSnapshot().entities.length).toBe(prevCount);

    expect(controller.addVectorText({ text: 'SJ', origin: [0, 0], heightMm: 0, mode: 'outline' })).toBe(false);
    expect(controller.getSnapshot().statusMessage?.kind).toBe('error');
    expect(controller.getSnapshot().entities.length).toBe(prevCount);

    // Valid outline text succeeds and undo removes it atomically
    expect(controller.addVectorText({ text: 'SJ', origin: [0, 0], heightMm: 10, mode: 'outline' })).toBe(true);
    expect(controller.getSnapshot().entities.length).toBeGreaterThan(prevCount);
    controller.undo();
    expect(controller.getSnapshot().entities.length).toBe(prevCount);
  });
});
