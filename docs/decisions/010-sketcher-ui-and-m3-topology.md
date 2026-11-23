# ADR 010: Interactive 2D Sketcher Viewport/Worker Architecture, M3.1 Persistent Topology & `Polygon2DKernel` Selection

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Milestone 2 (`M2.3a`–`M2.3b` Sketcher Workbench UI) & Milestone 3 (`M3.1` Solid Modeling / Persistent Topology, `M3.2` 2D Polygon Kernel)
- **Depends On:**
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)
  - [ADR 003: Hybrid Workbench UI, Z-Up Coordinate Convention & Multi-Primitive Feature Tree](./003-workbench-ui.md)
  - [ADR 005: 2D Parametric Constraint Solver, Unified Precision Profiles & Sketch-to-BRep Architecture](./005-sketch-solver.md)
  - [ADR 008: Tier-1 Production Interchange & Tier-2 Multi-Axis CAM Architecture](./008-manufacturing-and-cam.md)
  - [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](./009-live-browser-and-ci-verification.md)
- **Grounded In:** [R5-sketcher-ui-and-m3-brep-topology.md](../research/R5-sketcher-ui-and-m3-brep-topology.md), empirical `occt-wasm@5.18.1` verification from [2026-11-22-m2-2.md](../handoffs/sessions/2026-11-22-m2-2.md), and direct inspection of `packages/kernel/src/` and `packages/app/src/`.

---

## Context

With `M2.1` (precision profiles + headless Dogleg/LM constraint solver) and `M2.2` (DCEL closed-loop profile extraction + verified `occt-wasm` Wire/Face/Extrude/Revolve/Booleans + normalized `tessellateWithFaces`) complete and verified, SJ Cad now transitions into interactive 2D sketch authoring in `packages/app` (`M2.3a`–`M2.3b`) followed immediately by Milestone 3 solid modeling (`M3.1`) and Tier-1 production SVG/DXF interchange (`M3.2`).

Six concrete architectural decisions must be locked before implementing `M2.3a` so `packages/app` and `packages/kernel` stay cleanly decoupled, responsive at 60 FPS, deterministically testable under ADR 009, and free of downstream rewrites:

1. **Workbench Precision Profile & Display Unit Switching** without mutating canonical `mm` kernel storage.
2. **Planar Face Picking & Normalized `faceGroups` Transfer** across the Web Worker boundary.
3. **Orthographic Normal-to-Sketch Camera & Pooled HTML/SVG 2D Overlay** aligned to arbitrary `SketchPlaneFrame`s.
4. **60 FPS Latest-Wins Worker Drag-to-Solve Protocol** with two-phase atomic undo/redo.
5. **M3.1 Persistent Topological Naming (`EvolutionData.*Indexed`) & `occt-wasm@5.18.1` Solid Modeling Safety Rules**.
6. **M3.2 `Polygon2DKernel` Selection (`clipper2-ts`)** and large-coordinate numeric safety guards.

---

## Decisions

### 1. Workbench Precision Profile & Display Unit Switcher (`M2.3a`)
- Expose two first-class workbench controls in the top quick-access header / ribbon (`precision-profile-select` and `display-unit-select`):
  - **Precision Profile (`PrecisionProfileId = 'horology' | 'machining' | 'leather'`):** Default `'machining'`. Changing the profile dispatches the existing deterministic `{ type: 'SET_PRECISION_PROFILE', profile }` command via Worker RPC (`EXECUTE`), rebuilding active B-Rep bodies at the profile's tolerances and tessellation deflections (`PRECISION_PROFILES[id]`) with full document undo/redo support.
  - **Display Unit (`DisplayUnit = 'mm' | 'um' | 'in'`):** Default `'mm'`. Purely presentational UI state formatted via `@sjcad/kernel`'s `formatLength`, `fromCanonicalMm`, and `toCanonicalMm` helpers (for dimensions, cursor/grid readouts, and formatted volume/bounds displays). Canonical kernel storage, `DocumentState`, `SketchData`, and Worker RPC payloads remain strictly IEEE-754 double-precision millimeters (`mm`).
- Extend `INIT` in `packages/app/src/worker/protocol.ts` and `cad.worker.ts` to accept an optional `precisionProfile?: PrecisionProfileId | undefined` forwarded into `new DocumentSession(...)`.

### 2. Planar Face Picking via Normalized `tessellateWithFaces` & Zero-Copy `faceGroups` (`M2.3a`)
- **Kernel Mesh Contract:** Extend `TessellatedMesh` (`packages/kernel/src/port/brep-kernel.ts`) with optional `readonly faceGroups?: Int32Array | undefined` and `readonly faceCount?: number | undefined` (narrowed to required on `TessellatedMeshWithFaces`), and update `DocumentSession.#buildEvaluation()` to invoke `this.#kernel.tessellateWithFaces(...)` for visible solids so every evaluated solid carries face-grouped topology with zero double tessellation.
- **Verified `occt-wasm@5.18.1` Normalization Rule (Empirically Locked in `M2.2` `0163672`):**
  - Raw `occt.meshShape().faceGroups` emits `[indexStart, indexCount, faceHash]` where counts are in **index-buffer elements** (`3 × triangle` units summing to `indices.length`) and `faceHash` uses `hashUpperBound = 2147483647` (`INT32_MAX`).
  - `OcctWasmBRepKernel.tessellateWithFaces()` copies all buffers into standalone `ArrayBuffer`s, divides index-element offsets/counts by `3`, and resolves each `faceHash` via `occt.subShapeHashes(handle, 'face', 2147483647)` to canonical 0-based `TopExp::MapShapes('face')` `faceIndex`, outputting monotonic `[triStart, triCount, faceIndex]` triples.
- **Zero-Copy Worker Transfer (`cad.worker.ts`):** Include `feature.mesh.faceGroups.buffer` in `collectMeshTransferables(evaluation)` alongside `positions`, `normals`, and `indices`.
- **Viewport Raycast, Hover Highlight & Exact `PlanarFaceSelector`:**
  - Retain `faceGroups: Int32Array | null` on each `BodyRenderGroup` in `CadViewport` (`packages/app/src/viewport/viewport.ts`).
  - Resolve Three.js `Raycaster` `firstHit.faceIndex` (triangle index) to `{ triStart, triCount, faceIndex }` via $O(\log F)$ binary search (`lookupFaceGroup`).
  - Inspect exact planar faces lazily per `(featureId, documentRevision)` via Worker RPC `INSPECT_PLANAR_FACES` -> `DocumentSession.getFeaturePlanarFaces(featureId)`, returning `@sjcad/kernel`'s canonical `PlanarFaceInfo[]` directly (reusing `PlanarFaceInfo` without redeclaring a duplicate Worker type).
  - Construct `PlanarFaceSelector` strictly from exact OCCT inspection (`faceIndex: info.faceIndex`, `normalHint: info.frame.normal`, `centroidHint: info.frame.origin`) — **never** from `Float32Array` tessellated triangle normals.
  - Render planar-face hover/selection highlights via a single pooled `THREE.Mesh` (`polygonOffsetFactor: -2, polygonOffsetUnits: -2`, `depthWrite: false`) sharing the solid's `position`/`normal` attributes and a pooled triangle-slice index buffer.
  - **Origin Plane Picking & Mapping:** Support picking both planar B-Rep faces and the 3 Origin reference planes (`packages/app/src/viewport/reference-geometry.ts`) when starting a new sketch, explicitly mapping viewport `OriginPlaneId` (`'top' | 'front' | 'right'`) to kernel `OriginPlaneId` (`'XY' | 'XZ' | 'YZ'`: `top -> XY`, `front -> XZ`, `right -> YZ`).

### 3. Dual-Camera Normal-to-Sketch Orthographic Viewport & Pooled HTML/SVG 2D Overlay (`M2.3a`–`M2.3b`)
- **Dual Camera Architecture (`CadViewport`):**
  - Pair the existing perspective camera (`#camera` / `#perspectiveCamera`, `THREE.PerspectiveCamera`, 3D modeling) with a dedicated `#orthoCamera` (`THREE.OrthographicCamera`, 2D sketching) and dedicated `#sketchControls` (`OrbitControls` bound to `#orthoCamera` with `enableRotate = false`, `enablePan = true`, `enableZoom = true`, `screenSpacePanning = true`, `mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN }`).
  - Why dedicated `#sketchControls`: Three.js `OrbitControls` caches a quaternion from `camera.up` in its constructor and leaves left-click/drag 100% free for 2D sketch drawing and vertex dragging without pointer-event contention.
  - **Exact `SketchPlaneFrame` Alignment:** Place `#orthoCamera` at `T + D * frame.normal`, looking at `T` with **`camera.up = frame.yAxis`** (`near = -max(4D, 5000)`, `far = max(4D, 5000)`). This guarantees sketch `+X` is screen-right and `+Y` is screen-up on `XY`, `XZ`, `YZ`, and arbitrary tilted planar faces with zero polar singularity, while keeping `ViewCube` sync intact (`computeViewCubeCssMatrix`).
  - **Precision-Profile Initial Frustum Scale:** Empty sketches open with profile-calibrated `baseHalfH` (`horology: 10 mm`, `machining: 50 mm`, `leather: 150 mm`) so micro-scale watch plates and macro-scale leather panels frame cleanly.
  - **Clean Exit:** Exiting Sketch Mode disables `#sketchControls`, restores saved 3D camera `(position, target, up = (0, 0, 1))`, and re-enables `#controls`. Provide a "Normal To Sketch" action (`N`) to re-align the orthographic view.
- **Pooled HTML/SVG Screen-Space Overlay (`SketchOverlayLayer`):**
  - Mount a keyed, pooled `<svg class="sketch-overlay-svg" data-testid="sketch-overlay">` over `<canvas class="viewport-canvas">` inside `.viewport-stage`.
  - Why SVG over Three.js 3D lines or Canvas2D: Chromium/ANGLE/SwiftShader clamps WebGL `gl.lineWidth` to `1.0 px`; SVG provides crisp zoom-invariant strokes, dashed construction geometry, native hit halos, closed-profile `fill-rule="evenodd"` shaded regions, constraint glyphs, and stable `data-testid` / `data-dof-state` DOM locators for ADR 009 Playwright E2E tests.
  - **Zero Per-Frame DOM Allocation Rule:** Pool SVG elements in `Map<string, SVGElement>` keyed by entity/point/constraint/profile ID; mutate only geometric attributes and state classes/datasets during 60 FPS drag or pan/zoom (never rebuild `innerHTML`).
  - **Projection & Arc Winding:** Project 2D `(u, v)` -> 3D `origin + u*xAxis + v*yAxis` -> screen CSS pixels via `activeCamera`; unproject screen pixels via `Raycaster` ray-plane intersection against `THREE.Plane(frame.normal, frame.origin)` (guarding `|rayDir · normal| < 1e-3`). Determine SVG arc `sweep-flag` from the 2D screen-space cross-product determinant of projected `(xAxis, yAxis)` so CCW arcs render identically from front or mirrored views.
  - **DOF & Constraint Color Encoding:** Map `SketchSolveResult` directly to dark-canvas high-contrast states: Under-Constrained `#38bdf8`, Fully Constrained `#34d399`, Over-Constrained / Conflicting `#f87171`, Redundant `#fbbf24`, Construction `#94a3b8` dashed, Selected `#facc15` halo.
  - **Deterministic Playwright Testability Hook:** Expose a strictly read-only `window.__sjcadSketchProject?: (xMm: number, yMm: number) => { clientX: number; clientY: number } | null` while a sketch is active so E2E tests drive genuine mouse events at exact millimeter coordinates without brittle pixel guesses.

### 4. Single-Slot Latest-Wins 60 FPS Worker Drag-to-Solve & Two-Phase Atomic Undo/Redo (`M2.3a`–`M2.3b`)
- **Worker Fast Path (`SOLVE_SKETCH_PREVIEW`):** Add a stateless `SOLVE_SKETCH_PREVIEW` request to `packages/app/src/worker/protocol.ts` and `cad.worker.ts` that runs `createDoglegSketchSolver().solve(...)` (and optional `extractSketchProfiles(...)`) directly in pure TypeScript without touching `DocumentSession`, `occt-wasm`, or blocking behind slow B-Rep `operationQueue` rebuilds.
- **Single-Slot Latest-Wins Coalescer (`CadWorkerClient.solveSketchPreview`):** Maintain at most **1 in-flight** solve and **1 pending latest slot** separate from transactional document RPCs (`EXECUTE`, `UNDO`, `REDO`, `EXPORT_STEP`). Superseded queued slots resolve immediately to `null` (zero unhandled rejections, zero queue backlog at 60–240 Hz pointer input).
- **Two-Phase Atomic Undo/Redo (`01-sjcad-invariants.md`):**
  - **Inside Active Sketch Session:** `SketchSessionController` maintains a local sketch-level undo/redo stack (supporting `Ctrl+Z` / `Ctrl+Y` while editing a sketch). Pointer drags update transient preview state at 60 FPS with zero undo pushes and commit **one atomic sketch-history entry** on `pointerup` (with `extractProfiles: true`).
  - **Document Commit / Cancel:** Clicking **"Finish Sketch"** dispatches **one atomic** `ADD_FEATURE` (new sketch) or `UPDATE_FEATURE` (editing existing sketch) command to `DocumentSession`, triggering downstream rebuilds and adding one clean document undo step. Clicking **"Cancel Sketch"** discards draft edits and restores the 3D camera with zero document mutations.

### 5. M3.1 Persistent Topological Naming (`EvolutionData.*Indexed`) & Solid Modeling Adapter Rules (`M3.1`)
- **Primary Naming Engine (`EvolutionData.*Indexed`):** Standardize on `occt-wasm@5.18.1`'s collision-free positional `*Indexed` arrays (`modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edgeModifiedIndexed`, `edgeGeneratedIndexed`, `edgeDeletedIndexed`, `firstShapeIndexed`, `lastShapeIndexed`, `spineGeneratedIndexed`) across all 22 history-producing OCCT operations (`booleanOp` with explicit `hashUpperBound: 1_000_003` + `inputFaceHashes`, and `*WithHistory` variants).
- **Hybrid `TopoRef` (`TopoFaceSelector` / `TopoEdgeSelector`):** Maintain a per-body `TopologyTagTable` (`faceTags`, `edgeTags`) alongside each cached `ShapeId` in `DocumentSession`:
  - Semantic origin tags for primitives, extrude/revolve caps and walls (matching `getSubShapes(face, 'edge')` *after* `makeFace` back to `SketchEntityId`, avoiding `makeWire` edge-copy hash drift), and fillet/chamfer blends.
  - Deterministic split ordering (`parentTag#split0`, `#split1`, sorted lexicographically by `(centroid.x, centroid.y, centroid.z)`).
  - Canonical adjacent-face-pair edge tags (`edge(tagA, tagB)#k` via `occt.edgeToFaceMap`) for boolean intersection edges.
  - Fallback resolution chain: exact `topoTag` -> split-prefix geometric score -> full geometric fingerprint `(normalHint, centroidHint, areaHint)` -> explicit `MISSING_TOPOLOGY_REF` diagnostic (never silent wrong-face corruption).
- **Verified `occt-wasm@5.18.1` Adapter Safety Rules:**
  1. **Mandatory `TopoDS_Compound` Unwrapping:** Boolean outputs are `TopoDS_Compound`; unwrap single/multi solids via `isCompound` + `getSubShapes(shape, 'solid')` before calling solid-only operations (`fillet*`, `chamfer*`, `shell*`, `healSolid`), re-wrapping multi-solid outputs with `makeCompound` and releasing temporary handles in `finally`.
  2. **Fillet/Chamfer Safety & Diagnostics:** Prefer `filletWithHistory` (supports scalar and `{ start, end }` variable radii); filter seam/degenerate edges (`edgeToFaceMap` + `curveLength > profile.minFeatureSizeMm`); convert SJ Cad radians to degrees for `chamferDistAngle*` (`0 < angleDeg < 90`); surface `OcctError.faultyEdges` as typed edge diagnostics.
  3. **Shell / Offset / Sweep Rules:** Exclude unsupported `JoinType.Tangent` on 3D `shell`/`offset`; prefer `sweepWithHistory` defaulting to `SweepMode.Fixed` + `TransitionMode.Transformed` + `curvilinearEquivalence: false`; supply `lawLength = getLength(spine)` whenever `law !== SweepLaw.None`; align section wire orientations before `loftWithHistory`.
  4. **Patterns & Datums:** Implement parametric patterns with `translateWithHistory` / `rotateWithHistory` (or `located` for non-fused compounds) to retain topology history; represent `DatumPlaneFeature` and `DatumAxisFeature` as zero-handle analytical frames in `packages/kernel`.
  5. **WASM Arena Discipline:** Restrict `occt.checkpoint()` / `releaseSince(mark)` strictly to **read-only query & export methods** (which return no `ShapeHandle`); shape-producing modeling methods must release temporary handles explicitly in `finally` blocks so the surviving output handle is never invalidated and `getActiveShapeCount() === 0` after teardown.
  6. **Full `PrecisionProfile` Plumbing:** Pull `booleanOp`, `shellWithHistory`, `sweepWithHistory` (`tol3d`, `boundTol`, `tolAngular`), `heal*`, and `minFeatureSizeMm` tolerances exclusively from `PRECISION_PROFILES[state.precisionProfile]` (R5 §2.3 matrix).

### 6. M3.2 `Polygon2DKernel` Selection (`clipper2-ts`) & Numeric Safety Guards (`M3.2`, `M4.3`)
- **Primary Adapter:** Select **`clipper2-ts`** (`countertype/clipper2-ts`, license `BSL-1.0`, ESM-only native TypeScript, zero DOM/WASM deps) strictly isolated behind `packages/kernel/src/port/polygon-kernel.ts` inside `packages/kernel/src/adapter/clipper2-polygon-kernel.ts` for `M3.2` (Tier-1 kerf SVG/DXF offsetting & booleans) and `M4.3` (leather seam allowances & NFP nesting).
- **Centroid-Shifted `1e6` (`1 nm`) Scaling & Overflow Guard:**
  - Because unguarded IEEE-754 `number` cross-products at `1e6` scaling lose integer exactness above **`94.9 mm`** (`sqrt(2^53) / 1e6`), the adapter must shift all input paths by their shared AABB centroid `(-cx, -cy)` before `Math.round((v - c) * 1e6)` quantization, assert `maxAbsScaled <= 1e14`, and shift results back by `+c`.
- **Mandatory 15-Minute M3.2 Install Spike & Pre-Approved Fallback:**
  - Execute the 4-case M3.2 install spike first (strict-TS 5/5 compilation, Vite ES worker bundling, `0.05 mm` horology micro-kerf `<= 1e-6 mm`, `2000 mm × 1500 mm` leather panel near-collinear diagonal exactness above `94.9 mm`, `0.15 mm` kerf-collapse diagnostic, and non-convex `MinkowskiDiff` NFP check).
  - If `clipper2-ts` fails `2000 mm` cross-product exactness or ESM worker bundling during the spike, immediately swap the single adapter file to **`clipper2-wasm`** (`BSL-1.0`) behind the unchanged `Polygon2DKernel` port without touching any upper kernel module.

---

## Consequences

- **Positive:**
  - Eliminates double tessellation and delivers `O(log F)` planar-face picking over zero-copy Worker buffers in `M2.3a`.
  - Guarantees crisp, zoom-invariant 2D sketch rendering across `0.05 mm` horology and `1000 mm` leather scales with first-class Playwright DOM locators and smooth 60 FPS drag-to-solve.
  - Prevents major M3.1 OCCT runtime failures (`TopoDS_Compound` crashes, `releaseSince` handle invalidation, `curvilinearEquivalence` volume loss, degree/radian unit traps) and M3.2 `94.9 mm` cross-product overflow before a single line of M3 code is written.
- **Registered Pre-Implementation Spikes (Tracked Open Items):**
  - *Resolved in `M2.2` (`0163672`):* `occt.meshShape` `faceGroups` unit scaling (`/ 3`) and `2147483647` hash mapping are already verified and locked in `occt-wasm-kernel.ts`.
  - *Resolved in `M3.1a` (`4e27da0`, `m3-1-spike.test.ts`):* `occt.shellWithHistory` uses `+thickness` inward / `-thickness` outward (`facesToRemove = []` falls back to solid offset, requiring `offsetWithHistory + Cut` for closed hollow cavities), and `occt.circularPattern(shape, center, axis, angle, count)` places `count` instances (seed at `i = 0`) spaced by `angle / count` radians.
  - *Open for `M3.2` Spike #1:* Run the 15-minute `clipper2-ts` install, ESM worker bundling, `minkowskiDiff`, and `2000 mm` (`1e6`) precision gate (pivoting only the adapter to `clipper2-wasm` if triggered).
