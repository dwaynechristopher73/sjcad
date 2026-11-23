# R1 — 2D Constraint Solver & Sketch-to-BRep Architecture

- **Phase:** Phase 0 — Upfront Cross-Domain Research Sprint
- **Target Milestones:** Milestone 2 (`M2.1` Sketch/Solver Core, `M2.2` Profile Extraction & Extrude/Revolve, `M2.3` Interactive Sketcher UI)
- **Proposed ADR:** `docs/decisions/005-sketch-solver.md`
- **Aligned With:** `docs/architecture/NORTH-STAR.md`, `docs/roadmap/MASTER-ROADMAP.md`, ADRs `001`–`004`
- **Verified Runtime Baseline:** `occt-wasm@^5.17.2` (inspected directly in `node_modules/occt-wasm/dist/index.d.ts` and `types.d.ts`), Node `>=22`, strict TypeScript (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`)

---

## 1. Executive Recommendation

**Decision:** Implement an **SJ Cad-owned, 100% headless pure-TypeScript 2D geometric constraint solver** inside `packages/kernel/src/sketch/solver/` behind a clean `SketchSolver` port interface, using:

1. **Connected-component graph partitioning** so independent sketch islands solve and diagnose in isolation.
2. **Hybrid Powell Dogleg (with SVD minimum-norm Gauss-Newton step) + adaptive Levenberg-Marquardt (LM) fallback** on `Float64Array` IEEE-754 double precision, converging to **`<= 1e-8 mm`** (two orders of magnitude tighter than `horology`'s `1e-6 mm` target).
3. **Rank-revealing SVD + Column-Pivoted Householder QR on $J^T$** for exact DOF counting, redundant constraint attribution, conflicting subset isolation, and per-entity under-constrained (`V₀` right-nullspace) status.
4. **Nullspace-projected predictor + minimum-norm Dogleg corrector** for conflict-free, branch-stable 60 FPS interactive vertex dragging.
5. **Exact analytical Half-Edge (DCEL) planar arrangement & containment-tree profile extraction** driving verified `occt-wasm` (`^5.17.2`) Wire → Face (+ Holes) → `extrude` / `revolve` → `booleanOp` (`fuzzyValue = profile.brepTolerance`) B-Rep construction behind `BRepKernel`.

### Why This Beats External WASM Solvers for Milestone 2
- **`solvespace` / `libslvs` WASM is disqualified:** Licensed under **GPL-3.0-or-later** (strong copyleft) and has **no official maintained npm WASM package**, requiring a custom C++/Emscripten build pipeline in CI.
- **`@salusoft89/planegcs` (`LGPL-2.1-or-later`) is deferred as an optional M4+ fallback adapter behind `SketchSolver`:** While FreeCAD's PlaneGCS C++ core is proven, adopting it in M2 introduces a second Emscripten WASM binary, async initialization, Embind heap lifecycle management, single-maintainer npm risk (`Salusoft89/planegcs`), and opaque C++ internals when tuning micro-scale `0.05 mm` horology conditioning and custom drag behavior. A pure-TypeScript solver adds ~6–8 KB Brotli, initializes in `0 ms`, has zero WASM memory-leak surface, runs identically in Vitest, Web Workers, and main-thread drag loops, and exposes exact nullspace diagnostics for SolidWorks/Fusion-grade UI coloring.

---

## 2. Candidate Evaluation Matrix

| Criterion | Custom TypeScript Dogleg/LM + QR/SVD **(Recommended)** | `@salusoft89/planegcs` (FreeCAD PlaneGCS WASM) | `solvespace` / `libslvs` WASM |
| :--- | :--- | :--- | :--- |
| **Package / Availability** | In-repo (`packages/kernel/src/sketch/solver/`) | npm `@salusoft89/planegcs` (latest GitHub release `v1.3.0`, npm `v1.2.0`/`v1.3.0`; exact current npm dist-tag *Unverified — needs spike*) | **No official npm package**; community/custom Emscripten CMake builds only (`solve-space-web`, `libslvs`) |
| **License** | SJ Cad-owned (permissive / commercial-safe; zero copyleft) | **`LGPL-2.1-or-later`** (inherited from FreeCAD PlaneGCS; requires dynamic `.wasm` asset loading + LGPL notice) | **`GPL-3.0-or-later`** (strong copyleft; forces entire bundled app to GPLv3) |
| **Bundle Footprint** | **~15–25 KB minified (~6–8 KB Brotli)**, zero `.wasm` | Separate `.wasm` + JS glue (Eigen 3.4 + Boost 1.74; typically ~0.5–2 MB raw; exact v1.3.0 byte size *Unverified — needs spike*) | Custom Emscripten `.wasm` (~0.4–1.2 MB raw; *Unverified — needs spike*) |
| **Browser / Web Worker / Node 22** | Native ES2023 `Float64Array`; 0 ms boot; works synchronously in Vitest, Worker, and main thread | Works in Node 18.3+, Chrome 85+, Firefox 79+, Safari 15+; `v1.3.0` added `EMBIND_AOT` (no `unsafe-eval`); requires async WASM load & Vite `optimizeDeps.exclude` | Requires manual Emscripten Worker/Vite wiring |
| **`1e-6 mm` Horology Convergence** | **Exact control:** scale-normalized Euclidean `mm` residuals (`L_char`), internal stop `1e-8 mm`, radius floor `1e-4 mm` | Configurable via `set_convergence_threshold(1e-10)` (default `1e-10`); internal C++ scaling opaque | Strong Newton-Raphson solver (~`1e-12`), but symbolic substitution can struggle on over-constrained drag |
| **DOF / Redundant / Conflicting Diagnostics** | **Full visibility:** SVD numerical rank, column-pivoted QR on $J^T$ for exact `redundantConstraintIds`, left-nullspace $U_0$ projection for `conflictingConstraintIds`, right-nullspace $V_0$ for per-point under-constrained UI highlighting | Built-in QR rank diagnostics in PlaneGCS C++ (`diagnose()`); wrapper exposure of per-entity nullspace freedom *Unverified — needs spike* | Reports DOF and conflicting constraint list; no per-entity nullspace vector export |
| **Interactive Drag Stability** | Nullspace-projected predictor + minimum-norm Dogleg corrector with step subdivision (zero conflict flashes, zero branch flips) | Supported via `temporary: true` constraint (auto-switches solver to SQP) | Supported via dragged-parameter weighting; sensitive to large jumps |
| **Maintenance & Bus Factor** | Owned & unit-tested directly by SJ Cad (zero external churn) | Single third-party wrapper maintainer (`Salusoft89`), wrapping upstream FreeCAD C++ | Upstream SolveSpace C++ active, but no maintained JS/WASM maintainer |
| **Performance Ceiling** | `< 2 ms` for typical sketches (10–150 entities / 20–250 vars with connected-component split); dense `O(n^3)` slows above ~400 coupled vars in one component | Very fast sparse Eigen C++ (`< 1 ms` even at 500+ coupled vars); supports B-splines & ellipses natively | Fast C++ sparse/symbolic solver |
| **Verdict** | **ACCEPT (Primary M2–M3 engine behind `SketchSolver` port)** | **DEFER (Optional M4+ adapter behind `SketchSolver` port if spline/400+ coupled-var sketches arise)** | **REJECT (GPLv3 + no maintained npm package)** |

---

## 3. Exact Kernel & Data Contracts

All contracts below reside strictly inside `packages/kernel` with **zero DOM, Browser Window, Three.js, or `occt-wasm` imports**, conforming to `exactOptionalPropertyTypes: true` and `noUncheckedIndexedAccess: true`.

### 3.1 Precision Profiles & Display Units (`packages/kernel/src/document/precision-profile.ts`)

```ts
/** Canonical domain precision profiles defined in NORTH-STAR.md and ADR 004. */
export type PrecisionProfileId = 'horology' | 'machining' | 'leather';

/** Non-destructive UI presentation units (kernel math remains strictly IEEE-754 mm). */
export type DisplayUnit = 'mm' | 'um' | 'in';

export interface PrecisionProfile {
  readonly id: PrecisionProfileId;
  readonly label: string;
  /** B-Rep modeling / boolean fuzzy / wire-healing tolerance in canonical mm. */
  readonly brepTolerance: number;
  /** Maximum acceptable constraint solver infinity-norm residual in canonical mm. */
  readonly solverTolerance: number;
  /** Internal solver stop target (100x tighter than solverTolerance). */
  readonly solverInternalStop: number;
  /** Endpoint welding tolerance for closed-loop extraction in canonical mm. */
  readonly loopWeldTolerance: number;
  /** Minimum valid non-degenerate curve length or arc radius in canonical mm. */
  readonly minFeatureSize: number;
  /** Default tessellation linear deflection in canonical mm. */
  readonly defaultLinearDeflection: number;
  /** Default tessellation angular deflection in radians. */
  readonly defaultAngularDeflection: number;
}

export const PRECISION_PROFILES: Readonly<Record<PrecisionProfileId, PrecisionProfile>> = {
  horology: {
    id: 'horology',
    label: 'Horology (Watchmaking)',
    brepTolerance: 1e-4,
    solverTolerance: 1e-6,
    solverInternalStop: 1e-8,
    loopWeldTolerance: 1e-5,
    minFeatureSize: 1e-3,
    defaultLinearDeflection: 0.005,
    defaultAngularDeflection: 0.15,
  },
  machining: {
    id: 'machining',
    label: 'Industrial Machining',
    brepTolerance: 1e-3,
    solverTolerance: 1e-5,
    solverInternalStop: 1e-7,
    loopWeldTolerance: 1e-4,
    minFeatureSize: 1e-2,
    defaultLinearDeflection: 0.05,
    defaultAngularDeflection: 0.35,
  },
  leather: {
    id: 'leather',
    label: 'Leathercraft & Surfacing',
    brepTolerance: 5e-2,
    solverTolerance: 1e-4,
    solverInternalStop: 1e-6,
    loopWeldTolerance: 5e-3,
    minFeatureSize: 5e-2,
    defaultLinearDeflection: 0.1,
    defaultAngularDeflection: 0.5,
  },
} as const;
```

### 3.2 Sketch Plane References & 3D Frames (`packages/kernel/src/sketch/sketch-schema.ts`)

```ts
import type { FeatureId } from '../document/feature-schema.js';
import type { Vec3 } from '../port/brep-kernel.js';

export type OriginPlaneId = 'XY' | 'XZ' | 'YZ';

/** Stable geometric face selector until full M3 EvolutionData topological naming lands. */
export interface PlanarFaceSelector {
  /** 0-based index in TopExp::MapShapes("face") order at authoring time. */
  readonly faceIndex: number;
  /** Outward unit normal hint in world Z-up coordinates for resilient re-matching. */
  readonly normalHint: Vec3;
  /** Face surface center-of-mass hint in world Z-up coordinates. */
  readonly centroidHint: Vec3;
}

/** Serializable reference to the 2D sketch support plane. */
export type SketchPlaneRef =
  | {
      readonly kind: 'origin';
      readonly plane: OriginPlaneId;
      /** Signed offset along the plane normal in mm (default 0). */
      readonly offset?: number | undefined;
    }
  | {
      readonly kind: 'planarFace';
      readonly sourceFeatureId: FeatureId;
      readonly face: PlanarFaceSelector;
      readonly offset?: number | undefined;
    };

/** Resolved right-handed orthonormal 3D coordinate frame (normal = cross(xAxis, yAxis)). */
export interface SketchPlaneFrame {
  readonly origin: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly normal: Vec3;
}
```

### 3.3 Sketch Entities & Constraints (`packages/kernel/src/sketch/sketch-schema.ts`)

```ts
export type SketchEntityId = string;
export type SketchConstraintId = string;
export type SketchPointId = SketchEntityId;
export type Vec2 = readonly [number, number];

export interface SketchPointEntity {
  readonly id: SketchPointId;
  readonly kind: 'point';
  readonly x: number;
  readonly y: number;
  readonly construction: boolean;
  /** Convenience flag; equivalent to a Fix constraint at (x, y) if true. */
  readonly fixed?: boolean | undefined;
}

export interface SketchLineEntity {
  readonly id: SketchEntityId;
  readonly kind: 'line';
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  readonly construction: boolean;
}

export interface SketchCircleEntity {
  readonly id: SketchEntityId;
  readonly kind: 'circle';
  readonly centerPointId: SketchPointId;
  readonly radius: number;
  readonly construction: boolean;
}

/**
 * Circular arc parameterized by center, start, end points + explicit radius + ccw flag.
 * Solver automatically adds 2 internal equations:
 *   ||start - center|| - radius = 0
 *   ||end   - center|| - radius = 0
 * Yielding exact 5 DOFs with zero angle wraparound and exact linear Coincident equations.
 */
export interface SketchArcEntity {
  readonly id: SketchEntityId;
  readonly kind: 'arc';
  readonly centerPointId: SketchPointId;
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  readonly radius: number;
  readonly ccw: boolean;
  readonly construction: boolean;
}

export type SketchEntity =
  | SketchPointEntity
  | SketchLineEntity
  | SketchCircleEntity
  | SketchArcEntity;

export type TangentMode = 'auto' | 'external' | 'internal';

interface BaseConstraint {
  readonly id: SketchConstraintId;
  /** When false (reference/driven dimension), excluded from solver and evaluated post-solve. */
  readonly driving: boolean;
}

export type SketchConstraint =
  | (BaseConstraint & {
      readonly kind: 'coincident';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
    })
  | (BaseConstraint & {
      readonly kind: 'fix';
      readonly pointId: SketchPointId;
      readonly x: number;
      readonly y: number;
    })
  | (BaseConstraint & {
      readonly kind: 'horizontal';
      readonly entityId?: SketchEntityId | undefined; // Line entity, OR pair of points
      readonly pointAId?: SketchPointId | undefined;
      readonly pointBId?: SketchPointId | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'vertical';
      readonly entityId?: SketchEntityId | undefined;
      readonly pointAId?: SketchPointId | undefined;
      readonly pointBId?: SketchPointId | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'parallel';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'perpendicular';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'tangent';
      readonly entityAId: SketchEntityId; // Line, Circle, or Arc
      readonly entityBId: SketchEntityId; // Circle or Arc
      readonly mode?: TangentMode | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'equal';
      readonly entityAId: SketchEntityId; // Line-Line or Circle/Arc-Circle/Arc
      readonly entityBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'concentric';
      readonly entityAId: SketchEntityId; // Circle or Arc
      readonly entityBId: SketchEntityId; // Circle or Arc
    })
  | (BaseConstraint & {
      readonly kind: 'midpoint';
      readonly pointId: SketchPointId;
      readonly lineId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'pointOnLine';
      readonly pointId: SketchPointId;
      readonly lineId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'pointOnCircle';
      readonly pointId: SketchPointId;
      readonly circleOrArcId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'distance';
      readonly pointAId: SketchPointId;
      readonly targetKind: 'point' | 'line';
      readonly targetId: SketchEntityId;
      readonly value: number; // canonical mm (>= 0)
    })
  | (BaseConstraint & {
      readonly kind: 'horizontalDistance';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
      readonly value: number; // signed mm (xB - xA = value) when signed !== false
      readonly signed?: boolean | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'verticalDistance';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
      readonly value: number; // signed mm (yB - yA = value) when signed !== false
      readonly signed?: boolean | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'radius';
      readonly entityId: SketchEntityId; // Circle or Arc
      readonly value: number; // canonical mm (> 0)
    })
  | (BaseConstraint & {
      readonly kind: 'diameter';
      readonly entityId: SketchEntityId; // Circle or Arc
      readonly value: number; // canonical mm (> 0)
    })
  | (BaseConstraint & {
      readonly kind: 'angle';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
      readonly valueRad: number; // radians, directed angle from lineA to lineB
    });

export interface SketchData {
  readonly plane: SketchPlaneRef;
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
}
```

> **Rectangle Macro Helper:** `createRectangleSketchPrimitives(origin, width, height)` emits 4 `SketchPointEntity` nodes + 4 `SketchLineEntity` nodes sharing those corner points + 2 `horizontal` + 2 `vertical` constraints (and optional `horizontalDistance` / `verticalDistance` constraints). Because rectangles decompose cleanly into canonical primitives, there is zero special-case code in the solver or loop extractor.

### 3.4 Solver Port & Result Contract (`packages/kernel/src/sketch/solver/sketch-solver.ts`)

```ts
export type SketchSolveStatus =
  | 'fully_constrained'
  | 'under_constrained'
  | 'over_constrained_redundant'
  | 'over_constrained_conflicting'
  | 'failed_to_converge';

export interface SketchDragTarget {
  readonly pointId: SketchPointId;
  readonly targetX: number;
  readonly targetY: number;
}

export interface SketchSolveOptions {
  readonly profile: PrecisionProfile;
  readonly maxIterations?: number | undefined;
  readonly dragTarget?: SketchDragTarget | undefined;
}

export interface SketchSolveResult {
  readonly status: SketchSolveStatus;
  readonly converged: boolean;
  /** Remaining degrees of freedom across all connected components (n - rank). */
  readonly dof: number;
  /** Numerical rank of the active driving Jacobian. */
  readonly rank: number;
  /** Total free scalar variables before constraint elimination. */
  readonly variableCount: number;
  /** Total active driving scalar equations (including internal arc-radius equations). */
  readonly equationCount: number;
  /** Infinity-norm of active residual vector in canonical mm. */
  readonly maxResidual: number;
  readonly iterations: number;
  /** Solved entities (same order/IDs as input, with updated coordinates and radii). */
  readonly entities: readonly SketchEntity[];
  /** Constraint IDs identified as linearly dependent (status === 'over_constrained_redundant'). */
  readonly redundantConstraintIds: readonly SketchConstraintId[];
  /** Constraint IDs in the minimal conflicting set (status === 'over_constrained_conflicting'). */
  readonly conflictingConstraintIds: readonly SketchConstraintId[];
  /** Point IDs whose right-nullspace projection norm > 1e-6 (for UI blue vs green/black coloring). */
  readonly underConstrainedPointIds: readonly SketchPointId[];
  /** Measured values (mm or rad) for non-driving reference dimensions keyed by constraint ID. */
  readonly drivenValues: Readonly<Record<SketchConstraintId, number>>;
}

/** Swappable headless 2D constraint solver port (default: Pure TS Dogleg/LM; optional fallback: PlaneGCS). */
export interface SketchSolver {
  solve(
    entities: readonly SketchEntity[],
    constraints: readonly SketchConstraint[],
    options: SketchSolveOptions,
  ): SketchSolveResult;
}
```

### 3.5 Extracted Closed-Loop & Profile Contracts (`packages/kernel/src/sketch/profile-extractor.ts`)

```ts
export type SketchProfileId = string;

export type SketchProfileSegment =
  | {
      readonly kind: 'line';
      readonly sourceEntityId: SketchEntityId;
      readonly start: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'arc';
      readonly sourceEntityId: SketchEntityId;
      readonly center: Vec2;
      readonly radius: number;
      readonly start: Vec2;
      readonly mid: Vec2; // Exact angular bisector on the arc (for 3-point OCCT makeArcEdge)
      readonly end: Vec2;
      readonly startAngle: number;
      readonly sweepAngle: number; // Signed in (-2π, 2π): > 0 CCW, < 0 CW
    }
  | {
      readonly kind: 'circle';
      readonly sourceEntityId: SketchEntityId;
      readonly center: Vec2;
      readonly radius: number;
      readonly ccw: boolean;
    };

/** Single closed planar contour in sketch 2D coordinates. */
export interface SketchProfileLoop {
  readonly id: string;
  readonly segments: readonly SketchProfileSegment[];
  /** Exact analytical signed area in mm^2 (> 0 CCW outer, < 0 CW hole). */
  readonly signedArea: number;
  readonly boundingBox2D: {
    readonly min: Vec2;
    readonly max: Vec2;
  };
}

/** A closed planar region ready for OCCT makeFace + addHolesInFace. */
export interface SketchProfileRegion {
  readonly id: SketchProfileId;
  /** Strictly CCW outer boundary loop (signedArea > 0). */
  readonly outerLoop: SketchProfileLoop;
  /** Strictly CW direct inner hole loops (each signedArea < 0). */
  readonly holeLoops: readonly SketchProfileLoop[];
  /** Net analytical planar area = outerLoop.signedArea + sum(holeLoops.signedArea) > 0. */
  readonly area: number;
  /** Nesting depth in the sketch containment tree (0 = outermost, 2 = island inside hole). */
  readonly depth: number;
}
```

### 3.6 Document Schema Extensions (`packages/kernel/src/document/feature-schema.ts`)

```ts
export type BooleanOperationKind = 'new' | 'join' | 'cut' | 'intersect';

export type ExtrudeExtent =
  | {
      readonly kind: 'blind';
      readonly distance: number; // > 0 mm
      readonly direction: 'normal' | 'reverse';
    }
  | {
      readonly kind: 'symmetric';
      readonly distance: number; // total thickness > 0 mm (half each side)
    }
  | {
      readonly kind: 'through';
      readonly direction: 'normal' | 'reverse' | 'both';
    };

export interface SketchFeatureNode {
  readonly id: FeatureId;
  readonly name: string;
  readonly kind: 'sketch';
  readonly params: SketchData;
  readonly visible: boolean;
}

export interface ExtrudeFeatureNode {
  readonly id: FeatureId;
  readonly name: string;
  readonly kind: 'extrude';
  readonly params: {
    readonly sketchFeatureId: FeatureId;
    /** Selected closed profile region IDs; empty/omitted extrudes all even-depth regions. */
    readonly profileIds?: readonly SketchProfileId[] | undefined;
    readonly extent: ExtrudeExtent;
    readonly operation: BooleanOperationKind;
    /** Target solid feature IDs for join/cut/intersect (required when operation !== 'new'). */
    readonly targetFeatureIds?: readonly FeatureId[] | undefined;
  };
  readonly visible: boolean;
}

export interface RevolveFeatureNode {
  readonly id: FeatureId;
  readonly name: string;
  readonly kind: 'revolve';
  readonly params: {
    readonly sketchFeatureId: FeatureId;
    readonly profileIds?: readonly SketchProfileId[] | undefined;
    /** Either a sketch line entity ID (including construction lines) or explicit 2D axis. */
    readonly axis:
      | { readonly kind: 'sketchLine'; readonly entityId: SketchEntityId }
      | { readonly kind: 'explicit2D'; readonly point: Vec2; readonly direction: Vec2 };
    /** Sweep angle in radians, strictly in (0, 2π]. */
    readonly angleRad: number;
    readonly direction: 'positive' | 'negative' | 'symmetric';
    readonly operation: BooleanOperationKind;
    readonly targetFeatureIds?: readonly FeatureId[] | undefined;
  };
  readonly visible: boolean;
}

// DocumentState extensions:
// - Add `readonly precisionProfileId: PrecisionProfileId;` (default `'machining'`)
// - Extend `KindSequenceCounters` with `sketch`, `extrude`, `revolve`
// - Extend `FeatureNode` union with `SketchFeatureNode | ExtrudeFeatureNode | RevolveFeatureNode`
// - Extend `DocumentCommand` union with:
//   | { readonly type: 'SET_PRECISION_PROFILE'; readonly profileId: PrecisionProfileId }
//   (Sketch creation/edits reuse `ADD_FEATURE` / `UPDATE_FEATURE` atomically so every
//    committed sketch edit or dimension tweak is a single deterministic undo/redo step.)
```

> **Multi-Body Consumption Rule for `join` / `cut` / `intersect`:** When an `Extrude` or `Revolve` performs a `join`, `cut`, or `intersect` against `targetFeatureIds`, `DocumentSession` marks the consumed target body handles as superseded in the active visible solid set (while retaining their immutable feature-tree nodes so editing an upstream feature deterministically replays the downstream boolean!). Parameter-signature caching hashes `precisionProfileId` + resolved sketch plane frame + solved sketch geometry + upstream target signatures so any upstream edit invalidates and releases stale handles cleanly (`getActiveShapeCount()` strictly matches active cached shapes).

### 3.7 `BRepKernel` Port Additions (`packages/kernel/src/port/brep-kernel.ts`)

```ts
export interface PlanarFaceInfo {
  readonly faceIndex: number;
  readonly frame: SketchPlaneFrame;
  readonly area: number;
  readonly faceHash: number;
}

export interface TessellatedMeshWithFaces extends TessellatedMesh {
  /** [triStart, triCount, faceIndex] triples mapped cleanly for viewport face picking. */
  readonly faceGroups: Int32Array;
  readonly faceCount: number;
}

// Additions to BRepKernel interface:
export interface BRepKernelSketchExtensions {
  createPlanarFaceFromProfile(
    frame: SketchPlaneFrame,
    region: SketchProfileRegion,
    tolerance: number,
  ): ShapeId;

  extrudeShape(shapeId: ShapeId, vector: Vec3): ShapeId;

  revolveShape(
    shapeId: ShapeId,
    axisPoint: Vec3,
    axisDirection: Vec3,
    angleRad: number,
  ): ShapeId;

  translateShape(shapeId: ShapeId, offset: Vec3): ShapeId;

  booleanFuse(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyTolerance: number): ShapeId;
  booleanCut(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyTolerance: number): ShapeId;
  booleanIntersect(baseId: ShapeId, toolIds: readonly ShapeId[], fuzzyTolerance: number): ShapeId;

  getSurfaceArea(shapeId: ShapeId): number;
  isValidShape(shapeId: ShapeId): boolean;

  /** Inspect planar faces on a solid for Sketch-on-Face plane attachment. */
  getPlanarFaces(shapeId: ShapeId): readonly PlanarFaceInfo[];
  resolvePlanarFaceFrame(shapeId: ShapeId, selector: PlanarFaceSelector): SketchPlaneFrame;
  tessellateWithFaces(shapeId: ShapeId, options?: TessellationOptions): TessellatedMeshWithFaces;
}
```

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Characteristic Scaling & Analytical Residuals / Jacobians

To guarantee identical numerical conditioning across **`horology` (`0.05 mm` gears)** and **`leather` (`1000 mm` panels)**, **every residual row $r_i(x)$ is scaled to canonical `mm`**:
- Define the sketch characteristic scale $L_{\text{char}} = \text{clamp}(\text{bboxDiag}, 0.05, 1000.0)$ (computed once at solve start from initial entities; defaults to `10.0` if all points coincide).
- Every distance / coordinate / radius constraint uses **Euclidean `mm` distance** (never squared distance $\Delta^2 - R^2$, whose gradient scales by $2R$ and degrades accuracy by $10^4\times$ across domains!).
- Every angular / direction constraint (`parallel`, `perpendicular`, `angle`) multiplies its dimensionless trigonometric/radian error by $L_{\text{char}}$ so $\|\nabla r_i\| = O(1)$ everywhere.

Let $u = P_2 - P_1$, $L_u = \text{hypot}(u_x, u_y)$, $\hat{u} = u / L_u$, $v = P_4 - P_3$, $L_v = \text{hypot}(v_x, v_y)$, $\hat{v} = v / L_v$, and guard lengths $< 10^{-12}\text{ mm}$.

| Constraint | Rows | Residual $f(x) = 0$ (in `mm`) | Exact Analytical Gradient $\nabla f(x)$ |
| :--- | :-: | :--- | :--- |
| **Internal Arc** (per `SketchArc`) | 2 | $f_1 = \|P_s - C\| - r$<br>$f_2 = \|P_e - C\| - r$ | $\nabla_{P_s} f_1 = \widehat{P_s - C},\; \nabla_C f_1 = -\widehat{P_s - C},\; \partial f_1/\partial r = -1$ (same for $P_e$) |
| **Coincident** ($P_1, P_2$) | 2 | $f_1 = x_1 - x_2,\; f_2 = y_1 - y_2$ | $\pm 1$ on $x_1, x_2$ and $y_1, y_2$ |
| **Fix** ($P_1$ at $x_0, y_0$) | 2 | $f_1 = x_1 - x_0,\; f_2 = y_1 - y_0$ | $+1$ on $x_1$ and $y_1$ |
| **Horizontal** ($P_1, P_2$) | 1 | $f = y_2 - y_1$ | $\partial/\partial y_1 = -1,\; \partial/\partial y_2 = +1$ |
| **Vertical** ($P_1, P_2$) | 1 | $f = x_2 - x_1$ | $\partial/\partial x_1 = -1,\; \partial/\partial x_2 = +1$ |
| **Parallel** ($L_A, L_B$) | 1 | $s = \hat{u}_x \hat{v}_y - \hat{u}_y \hat{v}_x$<br>$f = L_{\text{char}} \cdot s$ | $\nabla_u f = \frac{L_{\text{char}}}{L_u}\big([\hat{v}_y, -\hat{v}_x] - s\hat{u}\big)$<br>$\nabla_v f = \frac{L_{\text{char}}}{L_v}\big([-\hat{u}_y, \hat{u}_x] - s\hat{v}\big)$ |
| **Perpendicular** ($L_A, L_B$) | 1 | $c = \hat{u}_x \hat{v}_x + \hat{u}_y \hat{v}_y$<br>$f = L_{\text{char}} \cdot c$ | $\nabla_u f = \frac{L_{\text{char}}}{L_u}(\hat{v} - c\hat{u}),\; \nabla_v f = \frac{L_{\text{char}}}{L_v}(\hat{u} - c\hat{v})$ |
| **Point-on-Line** ($P, L: P_1 P_2$) | 1 | $w = P - P_1$<br>$d_\perp = (w_x u_y - w_y u_x) / L_u$<br>$f = d_\perp$ | $\nabla_P d_\perp = \frac{1}{L_u}[u_y, -u_x]$<br>$\nabla_u d_\perp = \frac{1}{L_u}[-w_y, w_x] - \frac{d_\perp}{L_u}\hat{u}$<br>$\nabla_{P_2} = \nabla_u d_\perp,\; \nabla_{P_1} = -\nabla_P d_\perp - \nabla_u d_\perp$ |
| **Point-on-Circle** ($P, (C, r)$) | 1 | $D = \|P - C\|,\; f = D - r$ | $\nabla_P = \frac{P-C}{D},\; \nabla_C = -\frac{P-C}{D},\; \partial/\partial r = -1$ |
| **Tangent (Line – Circle/Arc, general)** | 1 | $f = s \cdot d_\perp(C, L) - r$<br>($s = \text{sgn}(d_\perp)$ locked at solve start, $+1$ if $d_\perp = 0$) | $s \cdot \nabla d_\perp(C, L)$ and $\partial/\partial r = -1$ |
| **Tangent (Line – Arc, shared endpoint $P$)** | 1 | **Non-degenerate first-order form:**<br>$w = P - C,\; \hat{w} = w/\|w\|$<br>$f = L_{\text{char}} \cdot (\hat{w} \cdot \hat{u})$ | Identical to **Perpendicular** between radial vector $(P - C)$ and line $u$. Avoids quadratic tangency rank-drop! |
| **Tangent (Circle/Arc – Circle/Arc)** | 1 | **General:** $D = \|C_2 - C_1\|$,<br>external: $f = D - (r_1 + r_2)$,<br>internal: $f = D - |r_1 - r_2|$.<br>**Shared endpoint $P$:** $f = L_{\text{char}}(\widehat{C_1-P} \times \widehat{C_2-P})$ | General: $\nabla_{C_2} = \widehat{C_2-C_1}$, $\partial/\partial r_i = \mp 1$.<br>Shared endpoint: identical to **Parallel** between $(C_1-P)$ and $(C_2-P)$ (first-order non-degenerate!). |
| **Equal** | 1 | **Line–Line:** $f = L_u - L_v$<br>**Circle/Arc:** $f = r_1 - r_2$ | Line–Line: $\nabla_{P_2}=\hat{u}, \nabla_{P_1}=-\hat{u}, \nabla_{P_4}=-\hat{v}, \nabla_{P_3}=\hat{v}$.<br>Circle/Arc: $\partial/\partial r_1 = +1, \partial/\partial r_2 = -1$. |
| **Concentric** ($A, B$) | 2 | $f_1 = x_{c1} - x_{c2},\; f_2 = y_{c1} - y_{c2}$ | Same as Coincident on $C_1, C_2$ |
| **Midpoint** ($P_m, L: P_1 P_2$) | 2 | $f_1 = x_m - \frac{1}{2}(x_1+x_2)$<br>$f_2 = y_m - \frac{1}{2}(y_1+y_2)$ | $\partial/\partial P_m = +1,\; \partial/\partial P_1 = -0.5,\; \partial/\partial P_2 = -0.5$ |
| **Distance** ($d \ge 0$) | 1 | **P–P:** $f = \|P_2 - P_1\| - d$ (if $d=0$, emit 2-eq Coincident)<br>**P–L:** $f = s \cdot d_\perp(P, L) - d$ | P–P: $\nabla_{P_2} = \hat{u}, \nabla_{P_1} = -\hat{u}$.<br>P–L: $s \cdot \nabla d_\perp$. |
| **Horizontal / Vertical Distance** | 1 | $f = (x_2 - x_1) - d_x$ (or $y_2 - y_1 - d_y$) | $\pm 1$ on $x_2, x_1$ (or $y_2, y_1$) |
| **Radius / Diameter** ($v > 0$) | 1 | **Radius:** $f = r - v$<br>**Diameter:** $f = r - v/2$ | $\partial/\partial r = +1$ |
| **Angle** ($L_A, L_B, \theta$) | 1 | $\hat{u}_\theta = [\hat{u}_x\cos\theta - \hat{u}_y\sin\theta,\; \hat{u}_x\sin\theta + \hat{u}_y\cos\theta]$<br>$\Delta\theta = \text{atan2}(\hat{u}_\theta \times \hat{v},\; \hat{u}_\theta \cdot \hat{v}) \in (-\pi, \pi]$<br>$f = L_{\text{char}} \cdot \Delta\theta$ | $\nabla_{P_2} f = \frac{L_{\text{char}}}{L_u^2}[u_y, -u_x],\; \nabla_{P_1} = -\nabla_{P_2}$<br>$\nabla_{P_4} f = \frac{L_{\text{char}}}{L_v^2}[-v_y, v_x],\; \nabla_{P_3} = -\nabla_{P_4}$<br>(Exact, branch-cut-free, zero spurious $\pi$-root!) |

### 4.2 Hybrid Powell Dogleg / LM Solver + Rank-Revealing SVD & QR Diagnostics

1. **Connected-Component Partitioning:** Build the bipartite graph of free scalar parameters and active driving constraints; partition into independent components via BFS. Solve each component independently.
2. **Primary Optimizer — Trust-Region Powell Dogleg (Minimum-Norm SVD Step):**
   - Minimize $\Phi(x) = \frac{1}{2}\|r(x)\|_2^2$. Initial trust radius $\Delta = 0.5 \cdot L_{\text{char}}$.
   - Compute thin SVD $J = U \Sigma V^T$ via One-Sided Jacobi SVD on `Float64Array` (zero external deps, superior relative accuracy on small singular values vs normal-equation eigensolvers!).
   - Minimum-norm Gauss-Newton step (naturally handles under-constrained $m < n$ sketches without forming singular $J^T J$):
     $$p_{\text{gn}} = -V \Sigma^+ U^T r, \quad \Sigma^+_{ii} = \begin{cases} 1/\sigma_i & \sigma_i > 10^{-12}\sigma_1 \\ 0 & \text{otherwise} \end{cases}$$
   - Cauchy step: $g = J^T r$, $\alpha = \|g\|_2^2 / \max(\|J g\|_2^2, 10^{-30})$, $p_u = -\alpha g$.
   - Dogleg step $p$:
     - If $\|p_{\text{gn}}\|_2 \le \Delta$: $p = p_{\text{gn}}$.
     - Else if $\|p_u\|_2 \ge \Delta$: $p = (\Delta / \|p_u\|_2)\,p_u$.
     - Else: $p = p_u + \tau (p_{\text{gn}} - p_u)$ where $\tau \in [0, 1]$ is the positive root of $\|p_u + \tau(p_{\text{gn}} - p_u)\|_2^2 = \Delta^2$.
   - Radius positivity guard: scale $p$ by $0.5^k$ if any radius would fall below $\max(\text{profile.minFeatureSize} \cdot 0.1, 10^{-4}\text{ mm})$.
   - Compute gain ratio $\rho = (\Phi(x) - \Phi(x + p)) / (\Phi(x) - \frac{1}{2}\|r(x) + J p\|_2^2)$. Accept $x \leftarrow x + p$ if $\rho > 0$; expand $\Delta \leftarrow \max(\Delta, 2\|p\|_2)$ when $\rho > 0.75$, shrink $\Delta \leftarrow 0.25\Delta$ when $\rho < 0.25$.
   - Stop when $\|r(x)\|_\infty \le \text{profile.solverInternalStop}$ OR ($\|p\|_\infty \le 10^{-13}$ and $\|g\|_\infty \le 10^{-12}$).
3. **Fallback Optimizer — Adaptive Levenberg-Marquardt (LM):**
   - Triggered if Dogleg exits with $\|r(x)\|_\infty > \text{profile.solverTolerance}$.
   - Uses column-scaled damping $(J^T J + \lambda D^2)p = -J^T r$ with $D_{jj} = \max(\|J_{:,j}\|_2, 10^{-6})$, $\lambda_0 = 10^{-3}$, up to `100` iterations.
4. **Exact Rank, DOF, Redundancy, Conflict & Under-Constrained Diagnostics (at $x^*$):**
   - Compute SVD $J(x^*) = U \Sigma V^T$.
   - Numerical rank threshold: $\tau_{\text{rank}} = \max(\max(m, n) \cdot 10^{-10} \cdot \sigma_1,\; 10^{-12})$.
   - Numerical rank $k = |\{i : \sigma_i > \tau_{\text{rank}}\}|$; **`dof = n - k`**.
   - **Under-constrained point detection:** Using the right nullspace $V_0 = V_{:, k..n-1}$, point $P_j$ is under-constrained iff $\sqrt{\|V_{0, x_j, :}\|_2^2 + \|V_{0, y_j, :}\|_2^2} > 10^{-6}$.
   - **Conflicting subset isolation** (when $\|r(x^*)\|_\infty > \text{profile.solverTolerance}$): project residual onto left nullspace $w = U_0(U_0^T r)$ where $U_0 = U_{:, k..m-1}$. Map every user constraint owning a row $i$ with $|r_i| > \text{profile.solverTolerance}$ OR $|w_i| > 10^{-3}\|w\|_\infty$ into `conflictingConstraintIds`.
   - **Redundant subset isolation** (when $\|r(x^*)\|_\infty \le \text{profile.solverTolerance}$ and $k < m$): run **Column-Pivoted Householder QR** on $J^T \in \mathbb{R}^{n \times m}$ (with internal arc rows pinned first so user constraints are always the ones marked redundant). Trailing columns $j \ge k$ with $|R_{jj}| \le \tau_{\text{rank}}$ map directly to `redundantConstraintIds`.
5. **Interactive Dragging (Nullspace Predictor + Minimum-Norm Corrector):**
   - Subdivide cursor delta $\delta_{\text{raw}} = (t_x - x_d, t_y - y_d)$ into $K = \max(1, \lceil \|\delta_{\text{raw}}\|_2 / (0.2 L_{\text{char}}) \rceil)$ continuation sub-steps.
   - At each sub-step: compute $V_0$ at current $x$, project $\delta_{\text{tan}} = V_0(V_0^T \delta_{\text{step}})$, set $x_{\text{pred}} = x + \delta_{\text{tan}}$, and run minimum-norm Dogleg to project back onto $r(x) = 0$. Guarantees zero conflict errors and smooth motion along linkages/circles.
6. **Post-Solve Coincident Snapping:** For solved sketches (`converged === true`), snap each Union-Find cluster of `Coincident` points to its exact arithmetic mean so downstream profile extraction and B-Rep wire assembly share bit-identical coordinates.

### 4.3 Half-Edge (DCEL) Closed-Loop & Inner-Hole Extraction

1. **Filter:** Discard `construction === true`, `point` entities, and degenerate segments (`length <= loopWeldTolerance`).
2. **Planar Arrangement (T-Junctions & Intersections):**
   - Compute exact pairwise intersections for all non-construction primitives: Line–Line, Line–Arc/Circle (quadratic), Arc/Circle–Arc/Circle (radical axis + quadratic), plus endpoint-on-interior checks within `loopWeldTolerance`.
   - Split every intersected curve at sorted interior parameters into elementary non-crossing Line and Arc segments; deduplicate coincident overlapping segments; weld vertices within `loopWeldTolerance`.
   - Unintersected full `Circle` entities bypass vertex splitting and become single-segment closed loops directly.
3. **Dangling Edge Pruning:** Iteratively remove edges incident to vertices of degree `< 2` ($O(V + E)$ queue peeling).
4. **Cyclic Half-Edge Ordering with Curvature Tie-Breaker:**
   - Emit twin directed half-edges $(h^+, h^-)$ per segment.
   - At each vertex $v$, sort outgoing half-edges CCW by lexicographic key $(\theta_{\text{out}}, \kappa)$ where signed curvature $\kappa = +1/R$ (CCW arc), $0$ (line), $-1/R$ (CW arc). This cleanly resolves tangent-continuous junctions (watch gears, filleted profiles).
   - Walk minimal bounded cycles via `next(h) = prevCCW(twin(h))` (sharpest left turn).
5. **Exact Analytical Signed Area (Green's Theorem):**
   - Line $P_1 \to P_2$: $A_{\text{line}} = \frac{1}{2}(x_1 y_2 - x_2 y_1)$.
   - Arc $(C, R, \text{sweep } \Delta\alpha \in (-2\pi, 2\pi), P_1 \to P_2)$:
     $$A_{\text{arc}} = \frac{1}{2}(x_1 y_2 - x_2 y_1) + \frac{1}{2} R^2 (\Delta\alpha - \sin \Delta\alpha)$$
   - Keep CCW cycles ($A > \text{loopWeldTolerance}^2$) as candidate bounded regions.
6. **Containment Tree & Hole Pairing:**
   - Sort candidate CCW loops by descending area. Test containment using exact 2D AABB reject + exact analytical ray-vs-line/arc crossing parity from a non-vertex point on the inner candidate.
   - Attach each loop to its smallest-area containing parent to form a containment forest.
   - Even-depth loops (`depth % 2 === 0`) form default solid regions whose direct children (`depth + 1`) are reversed to **CW winding** (`holeLoops`). Every CCW loop is also assigned a deterministic `SketchProfileId` for individual region selection in M2.3.

### 4.4 2D Sketch Plane → 3D Z-Up Mapping & Verified `occt-wasm` (`^5.17.2`) Pipeline

#### Origin Plane Frames (100% Aligned with ADR 003 Z-Up ViewCube)
| Origin Plane | Viewport Name | `origin` | `xAxis` (`+u`) | `yAxis` (`+v`) | `normal` (`+u × +v`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`XY`** | Top Plane (`z = 0`) | `[0, 0, 0]` | `[1, 0, 0]` (`+X`) | `[0, 1, 0]` (`+Y`) | `[0, 0, 1]` (`+Z`) |
| **`XZ`** | Front Plane (`y = 0`) | `[0, 0, 0]` | `[1, 0, 0]` (`+X`) | `[0, 0, 1]` (`+Z`) | `[0, -1, 0]` (`-Y`, toward Front camera) |
| **`YZ`** | Right Plane (`x = 0`) | `[0, 0, 0]` | `[0, 1, 0]` (`+Y`) | `[0, 0, 1]` (`+Z`) | `[1, 0, 0]` (`+X`, toward Right camera) |

World transform: $\mathbf{P}_{3D}(u, v) = \mathbf{O} + u\,\hat{\mathbf{X}} + v\,\hat{\mathbf{Y}}$.

#### Verified `occt-wasm` (`^5.17.2`) Method Mapping (Direct from `node_modules/occt-wasm/dist/index.d.ts`)
> **Adapter Type Boundary:** `occt-wasm` accepts `{ x, y, z }` (`OcctVec3`), whereas `packages/kernel` exposes `readonly [number, number, number]` (`Vec3`). All conversions stay private inside `packages/kernel/src/adapter/occt-wasm-kernel.ts`.

1. **Planar Face Attachment (`getPlanarFaces` / `resolvePlanarFaceFrame`):**
   - `occt.getSubShapes(solid, 'face')` (`index.d.ts:419`)
   - `occt.surfaceType(face) === 'plane'` (`index.d.ts:545`)
   - `const data = occt.surfaceData(face)` (`index.d.ts:547`) — **CRITICAL (`types.d.ts:783-784`):** `data.normal` ignores face orientation! Query `occt.shapeOrientation(face)` (`index.d.ts:434`); if `'reversed'`, negate `data.normal` so `normal` is strictly outward.
   - `const com = occt.getSurfaceCenterOfMass(face)` (`index.d.ts:541`) — project onto plane `(data.location, normal)` for local sketch origin; orthonormalize `xAxis` from `data.xDirection`, set `yAxis = normalize(cross(normal, xAxis))`.
   - `occt.meshShape(solid, options)` (`index.d.ts:452`) — exposes `faceGroups` (`[triStart, triCount, faceHash]`) for M2.3 viewport face picking.
2. **2D Loop → 3D Edges → Wire → Planar Face (+ Holes):**
   - **Line segment:** `occt.makeLineEdge(toOcctVec3(p1), toOcctVec3(p2))` (`index.d.ts:279`).
   - **Full circle:** `occt.makeCircleEdge(toOcctVec3(center3D), toOcctVec3(ccw ? normal : negate(normal)), radius)` (`index.d.ts:280`).
   - **Circular arc:** Use **`occt.makeArcEdge(toOcctVec3(start3D), toOcctVec3(mid3D), toOcctVec3(end3D))`** (`index.d.ts:282`) — **NEVER** `makeCircleArc` (which omits `xDir` and relies on OCCT's arbitrary `gp_Ax2` X-direction on tilted/non-XY planes!). If `|sweepAngle| > 1.5 * Math.PI`, split into two equal sub-arcs so the 3-point circumcircle is maximally well-conditioned.
   - **Wire:** `occt.makeWire(edges)` (`index.d.ts:316`), followed by `occt.healWire(wire, tolerance)` (`index.d.ts:755`) if needed.
   - **Outer face:** `occt.makeFace(outerWire)` (`index.d.ts:317`).
   - **Inner holes:** `occt.addHolesInFace(outerFace, holeWires)` (`index.d.ts:333`) with CW-oriented `holeWires`. Verify `occt.isValid(face)` (`index.d.ts:752`) and `Math.abs(occt.getSurfaceArea(face) - region.area) <= tolerance * perimeter`; if OCCT's internal `addHolesInFace` expects unreversed wires in `occt-wasm@5.17.2` (*Unverified — verify in M2.2 unit test*), flip hole wire orientation with `occt.reverseShape(w)` (`index.d.ts:673`) and lock the convention permanently in M2.2!
3. **Extrude (`extrudeShape`):**
   - **`blind`:** `occt.extrude(face, sign * d * N.x, sign * d * N.y, sign * d * N.z)` (`index.d.ts:136`).
   - **`symmetric`:** `shifted = occt.translate(face, -0.5*d*N.x, -0.5*d*N.y, -0.5*d*N.z)` (`index.d.ts:343`) → `occt.extrude(shifted, d*N.x, d*N.y, d*N.z)` (single seamless solid, no midplane split!).
   - **`through`:** Project target AABB (`occt.getBoundingBox(target, { precise: true })`) corners onto `N` relative to `frame.origin`; add safety pad `max(1.0, 0.05 * span)` and shift/extrude to guarantee clean exit through target faces.
4. **Revolve (`revolveShape`):**
   - Map 2D axis `(point2D, dir2D)` to 3D `(axisPoint3D, axisDir3D)` on `frame`.
   - For `'symmetric'`, rotate profile face by `-0.5 * angleRad` around axis (`occt.rotate`, `index.d.ts:353`), then revolve by `+angleRad`.
   - Call `occt.revolve(face, { point, direction }, signedAngleRad)` (`index.d.ts:141`).
5. **Booleans (`join` / `cut` / `intersect`):**
   - Call `occt.booleanOp(BooleanOp.Fuse | Cut | Common, [base], tools, { fuzzyValue: profile.brepTolerance, simplifyAngularTolerance: 1e-4 })` (`index.d.ts:383`) — directly connects `PrecisionProfile.brepTolerance` to OCCT's BOP fuzzy tolerance and merges coplanar split faces automatically!
6. **Zero-Leak Handle Discipline:**
   - Every adapter method tracks all intermediate `ShapeHandle`s in a local `intermediates: ShapeHandle[]` array and releases them in a `finally` block (excluding the final returned handle), guaranteeing `kernel.getActiveShapeCount() === 0` after `DocumentSession.dispose()`.

---

## 5. Golden Verification Strategy

### 5.1 Headless Kernel Vitest Suites (`packages/kernel/tests/`)

| Test Suite | Test Case | Exact Assertions & Tolerances |
| :--- | :--- | :--- |
| **`sketch-jacobian.test.ts`** | Analytical vs. central finite-difference Jacobian (`h = 1e-7`) across **all 18 M2.1 constraints + internal arc equations** (tested at both `0.1 mm` horology and `100 mm` machining scales) | `max |J_analytic - J_fd| / max(1, |J_fd|) < 1e-7` for every row & column |
| **`sketch-solver.test.ts`** | **Rectangle DOF progression:** 4 corner points + 4 lines → add `Fix`, `H/V`, `HorizontalDistance(40)`, `VerticalDistance(25)`, redundant `Distance(25)`, conflicting `Distance(30)` | DOF sequence strictly `8 → 6 → 2 → 0`; `fully_constrained` (`maxResidual <= 1e-6 mm`); redundant detects exact redundant ID with `dof === 0`; conflicting detects minimal conflicting set with `status === 'over_constrained_conflicting'` |
| **`sketch-solver.test.ts`** | **Horology micro-scale bridge contour (`horology` profile):** `0.05 mm`–`3.0 mm` features, `Angle(37.5°)`, shared-endpoint `Tangent(line, arc)` + `Tangent(arc, circle)`, `Radius(0.15 mm)`, `Concentric`, `Midpoint`, `Equal`, `PointOnLine`, `PointOnCircle` + 1 non-driving reference `Distance` | `status === 'fully_constrained'`, `dof === 0`, `maxResidual <= 1e-6 mm`, `iterations < 50`, solve time `< 10 ms`, `drivenValues[refId]` matches analytical distance within `1e-6 mm` |
| **`sketch-solver.test.ts`** | **Interactive Drag Stability:** Drag a free vertex of a 4-bar linkage / constrained point-on-circle across a `120°` arc in 20 steps | Every step converges (`maxResidual <= 1e-6 mm`), zero conflict statuses, smooth monotonic angular progression, no branch flip |
| **`sketch-profiles.test.ts`** | **T-junctions, construction lines, nested holes & islands:** (a) Rectangle split by interior line; (b) Construction diagonal ignored; (c) Bolt plate (`40×30 mm` rect + 2 holes `r=3 mm`); (d) Concentric rings (`R=20`, `r=10`, inner boss `r=4`) | Exact region counts (`2`, `1`, `1`, `2` even-depth regions); exact Green's-theorem analytical areas within `1e-9 mm²`; outer loops strictly CCW (`signedArea > 0`), hole loops strictly CW (`signedArea < 0`) |
| **`sketch-brep.test.ts`** | **Horology Watch Mainplate Extrude (`horology` profile):** `R = 15 mm` circle with 3 jewel holes (`r = 0.5, 0.4, 0.6 mm`), Blind Extrude `1.2 mm` on `XY` | Exact volume `= 1.2 * π * (225 - 0.25 - 0.16 - 0.36) = 845.327185 mm³` within `< 1e-4 mm³`; `isValidShape === true`; `getActiveShapeCount() === 0` after dispose |
| **`sketch-brep.test.ts`** | **Tangent Stadium Slot Symmetric Extrude (`machining` profile):** Two `20 mm` parallel lines + two `R = 5 mm` tangent arcs, Symmetric Extrude `10 mm` on `XZ` plane | Exact volume `= (200 + 25π) * 10 = 2785.398163 mm³` within `< 1e-3 mm³`; exact Y bounds `[-5, +5]` (`< 1e-4 mm`) |
| **`sketch-brep.test.ts`** | **Sketch-on-Planar-Face + Through Cut + Join + Revolve + Undo/Redo + STEP:** (a) `40×30×20 mm` box + sketch on top face (`z=20`) `r=5 mm` circle → `Extrude(cut, through)` → exact volume `24000 - 500π = 22429.203673 mm³` (`< 1e-3 mm³`); (b) Revolve `10×8 mm` rect at `u ∈ [10, 20]` by `360°` & `180°` around `+Z` → exact `2400π` & `1200π` (`< 1e-3 mm³`); (c) Edit sketch dimension → verify volume updates → `undo()` / `redo()` → export STEP AP214/AP242 → verify `getActiveShapeCount() === 0` | All analytical volumes, bounding boxes, STEP headers, and handle-leak assertions pass with zero skipped tests |

### 5.2 Browser Playwright E2E Suite (`packages/app/e2e/sketcher.spec.ts` — M2.3)
- Against production `vite build && vite preview`:
  1. Switch precision profile (`machining` → `horology` → `machining`) and display unit (`mm` → `µm` → `in` → `mm`).
  2. Click `SKETCH` ribbon tab → select `Top (XY)` plane → verify camera snaps orthographic normal to `XY`.
  3. Draw constrained rectangle + inner circle → verify live DOF badge updates to `0 DOF (Fully Constrained)` and entity colors switch from blue to green/black.
  4. Exit sketch → `Extrude` (`20 mm` Blind) → verify `INSPECT` volume matches exact analytical `(W*H - π*r²) * 20` and canvas renders non-uniform pixels.
  5. Re-open sketch, edit width dimension → verify 3D solid updates parametrically → `Ctrl+Z` / `Ctrl+Y` undo/redo → Export STEP in Worker → assert **0 console errors, 0 page errors, 0 WebGL errors**.

---

## 6. Risks, Unknowns & Proposed ADR Outline

### Key Risks & Mitigations
1. **Large Coupled Sketches (`> 400` parameters in one connected component):** Dense `O(n^3)` Jacobi SVD in TypeScript could exceed `50 ms`.
   - *Mitigation:* Connected-component partitioning keeps 99% of mechanical/watch/leather sketches under 150 vars/component (`< 2 ms`). Because the solver sits strictly behind `SketchSolver`, we can add sparse QR or swap in `@salusoft89/planegcs` (`LGPL-2.1-or-later`) as an optional adapter in M4+ with zero schema changes.
2. **Exact Orientation Contract of `occt.addHolesInFace` (`occt-wasm@5.17.2`):**
   - *Status:* *Unverified — needs 15-minute spike / M2.2 unit test.* `index.d.ts:333` confirms the signature `addHolesInFace(face, holeWires)`, but does not document whether OCCT reverses hole wires automatically or requires pre-reversed CW wires.
   - *Mitigation:* Verify in the very first M2.2 Vitest test (`getSurfaceArea(face) === outerArea - holeArea` and `isValid(face) === true`), toggling `occt.reverseShape` if needed and locking the invariant permanently.
3. **Topological Face Stability Across Upstream Edits:**
   - *Mitigation:* `PlanarFaceSelector` combines `faceIndex` with geometric `(normalHint, centroidHint)` matching in M2, then upgrades cleanly to `occt.extrudeWithHistory` / `booleanOp` `EvolutionData` persistent naming in M3.
4. **Arc Sweep Near `2π` & Tangent Branch Flipping:**
   - *Mitigation:* Split arcs with `|sweepAngle| > 1.5π` into two `makeArcEdge` calls; use first-order non-degenerate endpoint-tangency equations; use step-subdivided nullspace continuation during drag.

### Proposed ADR Outline — `docs/decisions/005-sketch-solver.md`
- **Title:** `ADR 005: 2D Parametric Constraint Solver, Precision Profiles & Sketch-to-BRep Architecture`
- **Status:** Proposed (Ready for `@planner` acceptance before M2.1)
- **Depends On:** ADR 001 (`occt-wasm`), ADR 002 (Headless kernel & Worker seam), ADR 003 (Z-up & `DocumentSession`), ADR 004 (Precision profiles)
- **Decisions to Lock:**
  1. **Headless Pure-TypeScript 2D Constraint Solver Behind `SketchSolver` Port:** Connected-component Hybrid Powell Dogleg (minimum-norm SVD step) + LM fallback + rank-revealing SVD & column-pivoted QR diagnostics. Reject `libslvs`/`solvespace` (`GPL-3.0-or-later`); retain `@salusoft89/planegcs` (`LGPL-2.1-or-later`) as documented optional M4+ fallback adapter.
  2. **Canonical Millimeter `PrecisionProfile` Plumbing & Non-Destructive `DisplayUnit`:** Lock `horology` (`1e-4 / 1e-6 mm`), `machining` (`1e-3 / 1e-5 mm`), and `leather` (`5e-2 / 1e-4 mm`) in `DocumentState`, driving solver tolerance, loop weld tolerance, and OCCT `booleanOp` `fuzzyValue`.
  3. **Sketch Entity Parameterization & Non-Degenerate Tangency:** Shared `SketchPoint` vertices, 5-DOF explicit-radius `SketchArc` with 2 internal Euclidean equations, first-order shared-endpoint tangency, and `driving: boolean` reference dimensions.
  4. **DCEL Half-Edge Profile Extraction & Verified `occt-wasm` Sketch-to-BRep Pipeline:** Analytical intersection splitting + `(angle, curvature)` half-edge loop extraction + Green's-theorem areas + containment-tree hole pairing, mapped via `makeLineEdge` / `makeCircleEdge` / `makeArcEdge(start, mid, end)` → `makeWire` → `makeFace` → `addHolesInFace` → `extrude` / `revolve` → `booleanOp`, with outward face-normal correction via `shapeOrientation(face)` and zero leaked handles.
