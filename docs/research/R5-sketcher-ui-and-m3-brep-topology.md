# R5: Interactive 2D Sketcher Viewport/Worker UX (`M2.3a`/`M2.3b`), Verified `occt-wasm@5.18.1` Solid Modeling & Persistent Topology (`M3.1`), and `Polygon2DKernel` Selection (`M3.2`)

- **Author:** `@researcher` (Principal CAD/CAM Research Architect)
- **Date:** 2026-11-22
- **Status:** Complete — Ready for `@planner` ADR `010` & Slice Briefs (`M2.3a`, `M2.3b`, `M3.1`, `M3.2`)
- **Depends On:**
  - [NORTH-STAR.md](../architecture/NORTH-STAR.md) (Immutable Charter)
  - [MASTER-ROADMAP.md](../roadmap/MASTER-ROADMAP.md)
  - [ADR 002](../decisions/002-app-stack.md), [ADR 003](../decisions/003-workbench-ui.md), [ADR 005](../decisions/005-sketch-solver.md), [ADR 008](../decisions/008-manufacturing-and-cam.md), [ADR 009](../decisions/009-live-browser-and-ci-verification.md)
- **Directly Inspected Sources:**
  - `packages/app/src/viewport/viewport.ts`, `camera-views.ts`, `reference-geometry.ts`
  - `packages/app/src/worker/protocol.ts`, `cad.worker.ts`, `cad-client.ts`
  - `packages/kernel/src/port/brep-kernel.ts`, `adapter/occt-wasm-kernel.ts`, `precision/precision-profile.ts`, `sketch/sketch-schema.ts`, `sketch/solver/sketch-solver.ts`, `document/feature-schema.ts`, `document/document-session.ts`
  - Installed `occt-wasm@5.18.1`: `node_modules/occt-wasm/dist/index.d.ts`, `types.d.ts`, `raw-types.d.ts`, `index.js`, `README.md`

---

## Executive Summary

This specification removes the remaining pre-implementation unknowns across four consecutive slices:

1. **`M2.3a` & `M2.3b` (Interactive 2D Sketcher Workbench & Extrude/Revolve UI):**
   - **Planar Face Picking:** Switch solid tessellation inside `OcctWasmBRepKernel` from `occt.tessellate()` to `occt.meshShape()` (`index.d.ts:452`, `types.d.ts:21-24`). **Critical catch:** `occt-wasm`'s raw `faceGroups` stores `[triStart, triCount, faceHash]` triples—NOT `faceIndex`. The kernel adapter must map each `faceHash` (via `occt.subShapeHashes(shape, 'face', HASH_UPPER_BOUND)`) to a canonical 0-based `TopExp::MapShapes('face')` `faceIndex` and transfer `faceGroups: Int32Array` zero-copy alongside `positions`/`normals`/`indices`. Three.js `Raycaster` resolves `firstHit.faceIndex` (triangle index) in $O(\log F)$ via binary search and queries exact planar-face frames from the kernel (`surfaceData` + `shapeOrientation` normal negation + `getSurfaceCenterOfMass`).
   - **Normal-to-Sketch Camera:** Use a dedicated `THREE.OrthographicCamera` paired with `CadViewport`'s `PerspectiveCamera`, setting `camera.up = frame.yAxis` (eliminating the `XY` Top-plane polar singularity cleanly without the `1e-4` hack) and locking `OrbitControls` rotation during sketch authoring while preserving `ViewCube` sync and exact 3D camera restore on Exit Sketch.
   - **2D Overlay & 60 FPS Drag-to-Solve:** Render active sketch geometry, constraint glyphs, snap indicators, and inline dimensions on a **pooled, keyed HTML/SVG screen-space overlay** projected from the 3D sketch plane (zoom-invariant strokes, bypasses WebGL's `1px` line-width clamp, native DOM `data-testid` Playwright testability). Pair it with a **single-slot latest-wins coalescer** in `CadWorkerClient` calling a lightweight `SOLVE_SKETCH_PREVIEW` Worker RPC (pure-TS `DoglegSketchSolver`, `< 2 ms`, zero OCCT rebuilds, zero undo-stack entries until `pointerup`).
2. **`M3.1` (Core Solid Modeling & Persistent Topological Naming):**
   - Verified **22 history-producing methods** in `occt-wasm@5.18.1` (`booleanOp` + 21 `*WithHistory` methods) returning `EvolutionData` (`types.d.ts:607-656`). Adopt **collision-free `*Indexed` positional arrays** (`modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edgeGeneratedIndexed`, `firstShapeIndexed`, `lastShapeIndexed`, `spineGeneratedIndexed`) as the primary Persistent Topological Naming engine (`TopoRef`), backed by geometric-fingerprint fallback.
   - Documented critical `occt-wasm@5.18.1` runtime traps: **boolean outputs are `TopoDS_Compound` and must be unwrapped to solids before `fillet`/`chamfer`/`shell`/`healSolid`** (`README.md:87-95`), `OcctError.faultyEdges` exposes failing fillet/chamfer contours (`types.d.ts:897-901`), `JoinType.Tangent` is unsupported on 3D `shell`/`offset` (`index.d.ts:202-205`), `linearPattern`/`circularPattern` lack `*WithHistory` variants, and `checkpoint()`/`releaseSince(mark)` frees ALL post-mark handles including outputs (`index.d.ts:776-782`), so it must be restricted to read-only inspection/export routines.
3. **`M3.2` (`Polygon2DKernel` Selection):**
   - Recommend **`clipper2-ts`** (`countertype/clipper2-ts`, `BSL-1.0`, ESM-only, native TypeScript, zero DOM/WASM dependencies) over `clipper2-js` behind `packages/kernel/src/port/polygon-kernel.ts`, with `clipper2-wasm` reserved as a drop-in M7 performance swap.
   - Identified a critical numeric boundary at `1e6` (`1 nm`) scaling: single coordinates support up to `9.007 × 10^9 mm` in JS `number`, but unguarded cross-products would overflow `Number.MAX_SAFE_INTEGER` above **`94.9 mm`** (`sqrt(2^53) / 1e6`). Adapter-level centroid normalization + an explicit 15-minute M3.2 install spike verifying `clipper2-ts`'s internal `BigInt` determinant guards and `MinkowskiDiff` exports on `2000 mm` leather panels and `0.05 mm` horology gears are specified below.

---

## Part 1 — Interactive 2D Sketcher Viewport, Face Picking & Worker Drag Architecture (`M2.3a` & `M2.3b`)

### 1.1 Planar Face Picking via `occt.meshShape()` & `faceGroups`

#### Verified `occt-wasm@5.18.1` `meshShape` Contract
Direct inspection of `node_modules/occt-wasm/dist/index.d.ts:451-452`, `types.d.ts:10-25`, and `index.js:968-974, 2062-2074` reveals four facts that shape the M2.3a adapter:

1. **Triples Format (`types.d.ts:21-24`):**
   ```ts
   /** Per-face triangle groups: [triStart, triCount, faceHash] triples. Present when using meshShape(). */
   faceGroups?: Int32Array | undefined;
   /** Number of face groups. Present when using meshShape(). */
   faceCount?: number | undefined;
   ```
   The 3rd element in raw `occt-wasm` `faceGroups` is **`faceHash`**, NOT `faceIndex`.
2. **Absolute Deflection Only (`index.js:968-974`):** Unlike `tessellate()` (`index.js:930-938`), `meshShape(shape, options)` forwards only `linearDeflection` (default `0.1`) and `angularDeflection` (default `0.5`)—it ignores `options.relative`. This aligns cleanly with SJ Cad's `PrecisionProfile.defaultTessellation` (`packages/kernel/src/precision/precision-profile.ts:56-96`), which always specifies absolute `linearDeflectionMm` and `angularDeflectionRad`.
3. **Buffer Isolation (`index.js:2054-2069`):** `meshShape()` slices `HEAPF32`/`HEAPU32`/`HEAP32` into standalone `ArrayBuffer`s before freeing the raw Embind `RawMeshData`. Copying into fresh typed arrays inside `OcctWasmBRepKernel.tessellate()` remains cheap and guarantees zero aliasing with WASM linear memory even across future `occt-wasm` upgrades.
4. **Mapping Raw `faceGroups` to Canonical `faceIndex`:**
   `PlanarFaceSelector.faceIndex` (`packages/kernel/src/sketch/sketch-schema.ts:11-18`) is defined as the **0-based index in `TopExp::MapShapes("face")` order** (`occt.getSubShapes(shape, 'face')`). Because `meshShape()` emits face groups in face-iteration order while potentially skipping zero-triangle degenerate faces, `OcctWasmBRepKernel` should resolve each group's canonical `faceIndex` inside the adapter and expose normalized **`[triStart, triCount, faceIndex]`** triples on `TessellatedMesh`:

```ts
// packages/kernel/src/port/brep-kernel.ts (M2.3a additive fields on TessellatedMesh)
export interface TessellatedMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  /**
   * Optional per-face triangle ranges: [triStart, triCount, faceIndex] triples,
   * where triStart/triCount are triangle indices (index buffer offset = triStart * 3)
   * and faceIndex is the 0-based TopExp::MapShapes("face") index.
   * Monotonically ordered by triStart for O(log F) raycast lookup.
   */
  readonly faceGroups?: Int32Array | undefined;
  readonly faceCount?: number | undefined;
}
```

> **`Unverified — verify in first M2.3a Vitest unit test`:** Confirm the exact `hashUpperBound` internal constant `occt-wasm`'s C++ `meshShape` uses when emitting `faceHash` in `faceGroups[g * 3 + 2]`, and confirm whether `meshShape` iterates `TopExp::MapShapes(shape, TopAbs_FACE)` in identical order to `getSubShapes(shape, 'face')`.
> **Safe Adapter Resolution Strategy:**
> 1. Call `occt.meshShape(handle, { linearDeflection, angularDeflection })`.
> 2. If `rawMesh.faceGroups` exists and `rawMesh.faceCount === occt.subShapeCount(handle, 'face')`, validate in M2.3a unit tests (box, cylinder, holed extrusion, boolean cut) that group ordinal `g` matches `TopExp::MapShapes('face')` index `g` directly (i.e., `faceIndex = g`).
> 3. If `rawMesh.faceCount !== subShapeCount` (a degenerate zero-triangle face was skipped), resolve `faceIndex` via `faceHash` lookup against `occt.subShapeHashes(handle, 'face', MESH_SHAPE_HASH_BOUND)` (or by matching a triangle midpoint via `projectPointOnFace` during inspection) so `faceGroups[g * 3 + 2]` is *always* the exact canonical `faceIndex` expected by `PlanarFaceSelector`.

#### Zero-Copy `Transferable` Plumbing (`cad.worker.ts`)
Currently `packages/app/src/worker/cad.worker.ts:23-43` only transfers `positions`, `normals`, and `indices`. In M2.3a, update `collectMeshTransferables` to include `faceGroups`:

```ts
function collectMeshTransferables(evaluation: DocumentEvaluation): Transferable[] {
  const seen = new Set<ArrayBuffer>();
  const transferables: Transferable[] = [];
  for (const feature of evaluation.features) {
    if (feature.mesh === null) {
      continue;
    }
    const buffers: ArrayBufferLike[] = [
      feature.mesh.positions.buffer,
      feature.mesh.normals.buffer,
      feature.mesh.indices.buffer,
    ];
    if (feature.mesh.faceGroups !== undefined) {
      buffers.push(feature.mesh.faceGroups.buffer);
    }
    for (const buffer of buffers) {
      if (buffer instanceof ArrayBuffer && !seen.has(buffer)) {
        seen.add(buffer);
        transferables.push(buffer);
      }
    }
  }
  return transferables;
}
```
This preserves zero-copy transfer across the Worker boundary, avoids `DataCloneError` on shared buffers, and guarantees `packages/app/tsconfig.worker.json` strict typecheck compliance.

#### Three.js Raycast -> `faceGroups` Lookup -> Hover Highlight -> `PlanarFaceSelector`
In `packages/app/src/viewport/viewport.ts`, extend `BodyRenderGroup` (`viewport.ts:35-39`) to retain `readonly faceGroups: Int32Array | null` (from `feature.mesh.faceGroups ?? null`).

1. **Triangle-to-Face Lookup ($O(\log F)$ Binary Search):**
   Three.js `Raycaster.intersectObjects(meshes, false)` returns `Intersection.faceIndex` (the **0-based triangle index** into `geometry.index`, where vertices are at `indices[t * 3 .. t * 3 + 2]`).
   ```ts
   export interface FaceGroupSlice {
     readonly faceIndex: number;
     readonly triStart: number;
     readonly triCount: number;
   }

   export function lookupFaceGroup(
     faceGroups: Int32Array,
     hitTriangleIndex: number,
   ): FaceGroupSlice | null {
     let lo = 0;
     let hi = Math.floor(faceGroups.length / 3) - 1;
     while (lo <= hi) {
       const mid = (lo + hi) >>> 1;
       const base = mid * 3;
       const triStart = faceGroups[base]!;
       const triCount = faceGroups[base + 1]!;
       if (hitTriangleIndex < triStart) {
         hi = mid - 1;
       } else if (hitTriangleIndex >= triStart + triCount) {
         lo = mid + 1;
       } else {
         return {
           triStart,
           triCount,
           faceIndex: faceGroups[base + 2]!,
         };
       }
     }
     return null;
   }
   ```
   *(If a future operation ever produces non-monotonic `triStart`, fallback linearly; `meshShape` always appends triangles sequentially per face so `triStart` is strictly increasing.)*

2. **Planar-Face Hover & Selection Highlight Mesh:**
   Maintain a single reusable highlight `THREE.Mesh` (`#faceHighlightMesh`) in `CadViewport` (avoiding per-frame allocations and disposal churn):
   - On pointermove in **Plane/Face Pick Mode** (triggered by "New Sketch" before choosing a plane, or while hovering origin planes / solid faces):
     - Raycast visible solid meshes AND visible Origin planes (`#reference` `front`/`top`/`right` meshes tagged with `userData['originPlaneId']`).
     - If hitting a solid face, resolve `{ triStart, triCount, faceIndex } = lookupFaceGroup(body.faceGroups, hit.faceIndex)`.
     - Check cached `PlanarFaceInfo` metadata for `(featureId, faceIndex)` (fetched lazily once per feature revision via `INSPECT_PLANAR_FACES` RPC, cached in `Map<FeatureId, Map<number, PlanarFaceInfo>>` invalidated when `DocumentEvaluation` updates).
     - **If planar:** Build/update `#faceHighlightMesh.geometry` sharing `body.solidMesh.geometry.getAttribute('position')` and `'normal'`, and setting its index to a lightweight view `indices.subarray(triStart * 3, (triStart + triCount) * 3)` (copied into a pooled `Uint32Array` only if larger than current capacity). Style with `MeshBasicMaterial`:
       - Hover (valid planar face): `#38bdf8`, `opacity: 0.30`, `transparent: true`, `depthWrite: false`, `side: THREE.DoubleSide`, `polygonOffset: true`, `polygonOffsetFactor: -2`, `polygonOffsetUnits: -2` (prevents Z-fighting with the solid face).
       - Selected planar face: `#fbbf24`, `opacity: 0.36`.
     - **If non-planar** (cylinder/sphere/fillet face): either suppress highlight or show a muted red-tinted non-planar cursor badge (`not-allowed`) explaining *"Select a planar face or origin plane"*.

3. **Exact `PlanarFaceSelector` Construction (Never From Mesh Triangles!):**
   When the user clicks a valid planar face, construct `SketchPlaneRef`:
   ```ts
   const planeRef: SketchPlaneRef = {
     kind: 'planarFace',
     sourceFeatureId: featureId,
     face: {
       faceIndex: faceInfo.faceIndex,
       normalHint: faceInfo.frame.normal,       // Exact OCCT surfaceData + shapeOrientation
       centroidHint: faceInfo.centroid,          // Exact OCCT getSurfaceCenterOfMass
     },
   };
   ```
   **Why kernel inspection is mandatory:** `occt-wasm`'s `getSurfaceCenterOfMass` (`index.d.ts:541`) uses `BRepGProp::SurfaceProperties` (area-weighted exact center of mass even on holed planes), and `surfaceData(face)` + `shapeOrientation(face)` (`index.d.ts:547, 434`) yields exact IEEE-754 double unit normals without `Float32Array` tessellation drift (`1e-7` error would violate `horology` `1e-6 mm` tolerance).

---

### 1.2 Orthographic Normal-to-Sketch Camera & Z-Up Frame Alignment

#### Architectural Decision: Dual-Camera Viewport (`PerspectiveCamera` + `OrthographicCamera`)
Do **not** approximate 2D sketching with a narrow-FOV perspective camera. Perspective parallax distorts screen-to-plane picking when viewing 3D bodies behind/in front of the sketch plane and creates numerical zoom instability at horology scale (`0.05 mm` watch teeth).

Extend `CadViewport` (`packages/app/src/viewport/viewport.ts`) to hold:
- `#perspectiveCamera: THREE.PerspectiveCamera` (existing 3D modeling camera)
- `#orthoCamera: THREE.OrthographicCamera` (2D sketch & optional orthographic view camera)
- `#activeCamera: THREE.PerspectiveCamera | THREE.OrthographicCamera`
- `#saved3DCamera: Saved3DCameraState | null` (captured upon entering Sketch mode)

#### Exact Camera Placement Math for Arbitrary `SketchPlaneFrame`
Given any right-handed orthonormal `SketchPlaneFrame` (`origin`, `xAxis`, `yAxis`, `normal`, where $\hat{x} \times \hat{y} = \hat{n}$):

1. **Basis Verification:**
   - Camera target: $\mathbf{T} = \mathbf{o}_{\text{sketch}}$ (or the bounding-box center of existing sketch entities projected onto the plane if editing an existing sketch).
   - Camera standoff distance: $D = \max(4 \cdot R_{\text{scene}}, 200\text{ mm})$, where $R_{\text{scene}}$ is the scene bounding radius.
   - Camera position: $\mathbf{P} = \mathbf{T} + D \cdot \hat{n}$ (looking along $-\hat{n}$ toward the sketch plane from its outward normal side).
   - Camera up vector: $\mathbf{U} = \hat{y}$ (**NOT** `(0, 0, 1)`!).
   - **Algebraic proof of exact screen alignment:**
     - Three.js camera forward vector (from camera to target): $\hat{f} = -\hat{n}$.
     - Screen-right axis computed by `camera.lookAt(T)`:
       $$\hat{r}_{\text{screen}} = \text{normalize}(\hat{f} \times \mathbf{U}) = (-\hat{n}) \times \hat{y} = \hat{y} \times \hat{n} = \hat{x}$$
     - Screen-up axis:
       $$\hat{u}_{\text{screen}} = \hat{r}_{\text{screen}} \times \hat{f} = \hat{x} \times (-\hat{n}) = \hat{n} \times \hat{x} = \hat{y}$$
   - **Verification on all 3 canonical Z-up Origin Planes (`packages/kernel/src/sketch/sketch-schema.ts:56-78`):**
     | Origin Plane | `xAxis` (Screen Right) | `yAxis` (Screen Up) | `normal` (Toward Viewer) | Singularity? |
     | :--- | :---: | :---: | :---: | :--- |
     | **`XY` (Top)** | `[1, 0, 0]` (`+X`) | `[0, 1, 0]` (`+Y`) | `[0, 0, 1]` (`+Z`) | **None** (`up = +Y`, orthogonal to `normal = +Z`!) |
     | **`XZ` (Front)** | `[1, 0, 0]` (`+X`) | `[0, 0, 1]` (`+Z`) | `[0, -1, 0]` (`-Y`) | **None** (`up = +Z`, matches Front view in ADR 003) |
     | **`YZ` (Right)** | `[0, 1, 0]` (`+Y`) | `[0, 0, 1]` (`+Z`) | `[1, 0, 0]` (`+X`) | **None** (`up = +Z`, matches Right view in ADR 003) |
   - **Arbitrary Tilted Planar Face:** Because `occt-wasm-kernel.ts` constructs `xAxis` and `yAxis = normalize(cross(normal, xAxis))` right-handedly, setting `camera.up.set(...frame.yAxis)` guarantees sketch `+X` is always strictly screen-right and sketch `+Y` is always strictly screen-up with zero roll ambiguity.

2. **Seamless Perspective -> Orthographic Frustum & Precision-Profile Zoom Mapping:**
   Compute initial orthographic half-height (`halfH`) to match either the sketch extent or the current perspective camera's visible half-height at the target plane:
   $$d_{\text{persp}} = \|\mathbf{P}_{\text{persp}} - \mathbf{T}_{\text{persp}}\|, \quad H_{\text{half}} = d_{\text{persp}} \cdot \tan\left(\frac{\text{fov}_{\text{rad}}}{2}\right)$$
   Clamp $H_{\text{half}}$ by active `PrecisionProfileId` on empty sketches so horology sketches open at watch scale instead of 200 mm:
   - `horology`: initial `halfH = 10 mm` (min zoom halfH `0.02 mm`, max `500 mm`)
   - `machining`: initial `halfH = 50 mm` (min zoom halfH `0.1 mm`, max `5000 mm`)
   - `leather`: initial `halfH = 150 mm` (min zoom halfH `0.5 mm`, max `10000 mm`)

   Set orthographic camera frustum & clipping:
   ```ts
   orthoCamera.left = -baseHalfH * aspect;
   orthoCamera.right = baseHalfH * aspect;
   orthoCamera.top = baseHalfH;
   orthoCamera.bottom = -baseHalfH;
   orthoCamera.zoom = 1;
   orthoCamera.near = -Math.max(D * 4, 5_000); // Orthographic supports negative near — never clips foreground bodies!
   orthoCamera.far = Math.max(D * 4, 5_000);
   orthoCamera.up.set(frame.yAxis[0], frame.yAxis[1], frame.yAxis[2]);
   orthoCamera.position.set(
     target.x + frame.normal[0] * D,
     target.y + frame.normal[1] * D,
     target.z + frame.normal[2] * D,
   );
   orthoCamera.lookAt(target);
   orthoCamera.updateProjectionMatrix();
   orthoCamera.updateMatrixWorld();
   ```
   **Note on `OrbitControls` Camera Switch:** Three.js `OrbitControls` caches a quaternion derived from `camera.up` inside its constructor (`_quat = new Quaternion().setFromUnitVectors(camera.up, new Vector3(0, 1, 0))`). Therefore, do **not** simply mutate `controls.object` when `up` changes—either construct a dedicated `#sketchControls: OrbitControls` bound to `#orthoCamera` (enabled only in sketch mode, with `enableRotate = false`, `enablePan = true`, `enableZoom = true`, `screenSpacePanning = true`, `mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN }`) and disable `#controls` (`#controls.enabled = false`) while sketching!
   - **Why dedicated `#sketchControls` is vastly cleaner:**
     1. Left-click/drag is 100% free for 2D sketch drawing, box-select, and vertex dragging—zero pointer-event fights with `OrbitControls`.
     2. Middle-drag or Right-drag pans the 2D sketch smoothly; mouse wheel zooms toward/around the sketch plane.
     3. Re-entering 3D modeling simply disables `#sketchControls`, restores `#saved3DCamera` (`position`, `target`, `up=(0,0,1)`), re-enables `#controls`, and re-renders.
     4. Optional **3D Peek**: if the user wants to inspect depth while sketching, toggling "Unlock 3D Orbit" (or clicking a ViewCube face) temporarily enables rotation on `#sketchControls` and surfaces a **"Normal To Sketch"** button (`N` hotkey) to snap cleanly back.

3. **`ViewCube` Sync Verification (`camera-views.ts:68-126`):**
   - `computeViewCubeCssMatrix(activeCamera)` (`camera-views.ts:68-95`) reads only the upper-left $3 \times 3$ rotation block of `camera.matrixWorldInverse.elements`, which is identical for `PerspectiveCamera` and `OrthographicCamera`.
   - `computeCameraPose(activeCamera, target)` (`camera-views.ts:97-126`) computes `dir = normalize(camera.position - target)`. On exact `XY` Top view (`dir = (0, 0, 1)`), `dir.dot(PRESET_DIRECTIONS.top)` is `0.999999995 >= cos(3°)`, so `ViewCube` accurately displays `TOP · 0° / 90°` with zero changes needed to `PRESET_DIRECTIONS`!

---

### 1.3 2D Sketch Overlay Rendering: HTML/SVG Screen-Space Overlay vs. Three.js 3D Lines

#### Architectural Evaluation

| Criterion | **Option A: HTML/SVG 2D Screen-Space Overlay Projected From 3D Plane (Recommended)** | Option B: HTML5 Canvas 2D Overlay | Option C: Three.js 3D Lines + CSS2D Sprites |
| :--- | :--- | :--- | :--- |
| **Stroke Width & Crispness** | Exact zoom-invariant `1.5–2.5 px` crisp vector strokes, clean `stroke-dasharray` for construction lines, high-DPI Retina crispness automatically | Crisp on HiDPI (requires manual DPR scaling & redraw loop) | **Broken on Chromium/ANGLE/SwiftShader:** WebGL `gl.lineWidth` is clamped to `1.0 px` (`Line2` adds heavy shader/geometry churn on every drag frame) |
| **Hit Testing (Points, Lines, Arcs, Glyphs)** | Native DOM hit halos (`stroke-width="12"` transparent hit stroke) + deterministic coordinate math | Requires duplicating geometric hit-test math in JS | Unreliable 3D line raycasting threshold scaling across zoom levels |
| **Constraint Glyphs & Inline Dimensions** | First-class vector badges (`H`, `V`, `⊥`, `∥`, `T`, `=`, `◎`, `M`) + HTML `<input>` overlay positioned at exact projected midpoint | Requires hybrid HTML overlay anyway for editable `<input>` dimensions | Requires separate HTML overlay (`CSS2DRenderer`) anyway |
| **Playwright E2E Testability (`ADR 009`)** | **Best-in-class:** Every entity, point, constraint glyph, snap indicator, and dimension has stable `data-testid`, `data-dof-state`, `data-x-mm`, `data-y-mm` DOM attributes! | Opaque bitmap — requires pixel hacks or custom debug globals | Opaque WebGL canvas — cannot query entity states directly via Playwright locators |
| **Zero-Framework Alignment (`ADR 003`)** | 100% strict TypeScript `document.createElementNS('http://www.w3.org/2000/svg', ...)` — zero dependencies | 100% strict TypeScript | Already in bundle, but high complexity for 2D CAD UI |
| **60 FPS Performance** | Fast (`< 1 ms` per frame) up to ~600–800 sketch entities when **pooling & mutating SVG attributes in place** (never rebuilding `innerHTML`) | Fast up to 10,000+ entities | Fast for geometry, poor for dynamic labels |

#### Decision: Pooled HTML/SVG 2D Screen-Space Overlay (`SketchOverlayLayer`)
Mount an `<svg class="sketch-overlay-svg" data-testid="sketch-overlay">` and a sibling `<div class="sketch-dimension-layer" data-testid="sketch-dimension-layer">` directly over `<canvas class="viewport-canvas">` inside `.viewport-stage` (`packages/app/src/main.ts:405-411`).

- **Projection Math (Plane 2D `mm` <-> Screen `px`):**
  For any sketch point $(u, v)$ in canonical `mm` on `SketchPlaneFrame`:
  1. **2D Sketch -> 3D World:** $\mathbf{w}(u, v) = \mathbf{o} + u\,\hat{x} + v\,\hat{y}$.
  2. **3D World -> Screen CSS Pixels:** Project $\mathbf{w}$ via `v3.project(activeCamera)` into NDC $(x_{\text{ndc}}, y_{\text{ndc}}) \in [-1, 1]^2$:
     $$s_x = \frac{x_{\text{ndc}} + 1}{2} \cdot W_{\text{px}}, \qquad s_y = \frac{1 - y_{\text{ndc}}}{2} \cdot H_{\text{px}}$$
  3. **Screen CSS Pixels -> 2D Sketch `mm` (Exact Ray-Plane Intersection):**
     Unproject NDC $(x_{\text{ndc}}, y_{\text{ndc}})$ through `activeCamera` using `raycaster.setFromCamera(ndc, activeCamera)` and intersect with `THREE.Plane().setFromNormalAndCoplanarPoint(n, o)` -> hit point $\mathbf{h}$ -> local coordinates:
     $$u = (\mathbf{h} - \mathbf{o}) \cdot \hat{x}, \qquad v = (\mathbf{h} - \mathbf{o}) \cdot \hat{y}$$
     *Why ray-plane intersection works both normal-to-sketch AND during 3D Peek:* even if the user tilts the camera slightly to see a 3D boss behind the sketch, ray-plane intersection projects the cursor onto the exact 2D sketch plane without distortion (guard against grazing rays where $|\hat{d}_{\text{ray}} \cdot \hat{n}| < 10^{-3}$).
  4. **Zoom-Invariant Millimeters-per-Pixel (`mmPerPx`):**
     When viewing normal-to-sketch in orthographic mode:
     $$\text{mmPerPx} = \frac{\text{ortho.top} - \text{ortho.bottom}}{\text{ortho.zoom} \cdot H_{\text{px}}}$$
     (For tilted/3D peek fallback, evaluate `screenToSketch(cx + 1, cy) - screenToSketch(cx, cy)` norm.)
  5. **Closed Profile Shaded Fill Regions:**
     When `M2.2`'s `extractSketchProfiles()` returns closed `SketchProfileRegion[]`, render translucent SVG `<path fill-rule="evenodd" class="sketch-profile-fill">` polygons (outer loop + hole loops) behind the entity strokes (`fill: rgba(56, 189, 248, 0.14)`, hovered `rgba(251, 191, 36, 0.24)`). This gives instant Fusion 360 / SolidWorks visual feedback the exact moment a sketch loop closes, and makes `M2.3b` Extrude/Revolve profile picking a single click on `[data-testid="sketch-profile-<id>"]`!
  6. **SVG Arc Path Winding (`sweep-flag`):**
     Because SVG screen `+Y` points **down** while sketch `+Y` points **up**, a CCW sketch arc (`arc.ccw === true`) renders in SVG with `sweepFlag = 0` (unless camera is viewing from behind the plane, detected cleanly by checking the 2D signed cross product of projected `(xAxis, yAxis)` screen vectors: `screenDet = sx_x * sy_y - sx_y * sy_x`; if `screenDet < 0`—normal CAD-up view—`svgSweep = arc.ccw ? 0 : 1`, else `arc.ccw ? 1 : 0`). For `|sweep| >= 2π - 1e-6`, render a `<circle>`. For `|sweep| > π`, set `largeArcFlag = 1`.
  7. **SVG DOM Pooling & Mutation Invariant:**
     Index SVG elements in `Map<SketchEntityId, SVGElement>` inside `SketchOverlayLayer`. On every 60 FPS drag frame or pan/zoom camera change, mutate only geometric attributes (`x1`, `y1`, `x2`, `y2`, `cx`, `cy`, `r`, `d`, `transform`) and `class`/`data-dof-state` — **never tear down and recreate DOM nodes during drag**. (If M4+ spline/gear sketches exceed 1,000 entities in one sketch, non-interactive curves can offload to a sibling `<canvas>` layer behind the SVG without changing the interaction contract.)

---

### 1.4 High-Frequency 60 FPS Worker Drag-to-Solve Protocol

#### The Queue-Buildup Failure Mode
Currently `packages/app/src/worker/cad.worker.ts:14, 137-140` chains every request sequentially onto `operationQueue`, and `CadWorkerClient` (`cad-client.ts:66-74`) sends every call unconditionally. During pointer dragging (`pointermove` at 60–240 Hz), dispatching naive RPCs creates two fatal bugs:
1. Unbounded latency lag as queued solves pile up behind older pointer positions.
2. Calling `DocumentSession.execute(UPDATE_FEATURE)` on every drag pixel would trigger full OCCT B-Rep rebuilds + tessellations AND flood the undo stack with hundreds of micro-steps.

#### Architecture: Single-Slot Latest-Wins Coalescer + Two-Phase Commit
1. **Main-Thread Latest-Wins Coalescer (`CadWorkerClient.solveSketchPreview`):**
   Keep a dedicated coalescing slot inside `CadWorkerClient` completely separate from transactional document RPCs (`execute`, `undo`, `redo`, `exportStep`):
   ```ts
   interface CoalescedSolveSlot {
     request: Omit<SolveSketchPreviewRequest, 'id'>;
     resolve: (res: SketchSolvePreviewResponse | null) => void;
     reject: (err: Error) => void;
   }
   ```
   - `inFlightSketchSolve: boolean = false`
   - `queuedSketchSolve: CoalescedSolveSlot | null = null`
   - When `solveSketchPreview(payload)` is called:
     - If `inFlightSketchSolve === false`: dispatch immediately (`inFlightSketchSolve = true`).
     - If `inFlightSketchSolve === true`: if `queuedSketchSolve !== null`, resolve the superseded slot immediately with `null` (caller ignores `null`—zero unhandled rejections!) and overwrite `queuedSketchSolve` with the newest pointer position.
     - When the in-flight response arrives: clear `inFlightSketchSolve`, deliver result to its caller (only if no newer generation superseded it), and if `queuedSketchSolve !== null`, pop it and immediately fire the next single request!
   - **Result:** At most **1 solve in flight + 1 pending slot** regardless of whether the mouse polls at 60 Hz or 1,000 Hz. Main thread stays completely responsive and drag tracks the cursor with $\le 1$ frame latency.

2. **Worker-Side Fast Path (`cad.worker.ts`):**
   - `SOLVE_SKETCH_PREVIEW` invokes `new DoglegSketchSolver().solve(entities, constraints, { profile, dragTarget })` directly inside the Worker without touching `DocumentSession` or `occt-wasm`!
   - Optionally runs `extractSketchProfiles(solvedEntities, profile)` when `extractProfiles: true` (typically on `pointerup`, tool commit, or throttled every ~100 ms during drag if desired; cheap `< 0.5 ms` for typical sketches).
   - **Important Concurrency Rule:** Because `SOLVE_SKETCH_PREVIEW` is pure TypeScript and stateless (never reads or mutates `session` or `occt`), `cad.worker.ts` does **NOT** need to block it behind slow OCCT B-Rep `operationQueue` items—it can run immediately in the `message` handler as long as `session` is not being read! (Keep transactional `EXECUTE`/`UNDO`/`REDO` serialized on `operationQueue`.)

3. **Drag Gesture Lifecycle & Atomic Undo/Redo (`01-sjcad-invariants.md`):**
   - **Inside an Active Sketch Session (Draft Mode):**
     - `SketchEditorSession` maintains a local **sketch-level undo/redo stack** (or commits atomic draft snapshots) so `Ctrl+Z` inside Sketch Mode undoes the last drawn line, constraint, or drag gesture without exiting the sketch!
     - On `pointerdown` on a draggable point: record `preDragEntities = structuredClone(activeSketch.entities)`.
     - On `pointermove`: call `workerClient.solveSketchPreview({ entities: workingEntities, constraints, profile, dragTarget })`; update `workingEntities` and SVG overlay smoothly at 60 FPS (zero undo pushes!).
     - On `pointerup`: push ONE atomic sketch-history entry (`preDragEntities -> workingEntities`) and trigger `extractProfiles: true`.
   - **Exiting Sketch ("Finish Sketch" / OK):**
     - Dispatches ONE atomic `DocumentCommand` (`ADD_FEATURE` for new sketch or `UPDATE_FEATURE` for edited sketch) to `DocumentSession`, triggering downstream OCCT rebuilds (`Extrude`/`Revolve`) and adding ONE clean entry to the document-level undo stack.
     - Clicking **"Cancel Sketch"** discards all draft edits and restores the previous 3D camera cleanly with zero document mutations.

---

### 1.5 Interactive Drawing & Auto-Constraint Inference State Machine

#### Tool Modes & Hotkeys
```ts
export type SketchToolId =
  | 'select'      // Esc / S — pick, box-select, drag points/entities, double-click dimension
  | 'line'        // L — chained polyline segments; Esc or close-loop ends chain
  | 'rectangle'   // R — 2-point corner rectangle (decomposes via createRectangleSketchPrimitives pattern)
  | 'circle'      // C — center point -> circumference point
  | 'arc'         // A — 3-point arc (start -> end -> through-point, computes center/radius/ccw)
  | 'dimension';  // D — click line (length), 2 points (dist/H/V), circle/arc (radius/diameter), 2 lines (angle)
```
Global sketch modifiers:
- **`X`:** Toggle `constructionMode` (new entities get `construction: true`, or toggles selected entities).
- **`Alt` (held):** Temporarily suppress auto-snap & auto-constraint inference for free placement.
- **`Delete` / `Backspace`:** Delete selected entity (cascading removal of constraints referencing it) or selected constraint.
- **`Enter`:** Confirm active inline dimension input.
- **`Escape`:** Cancel active rubber-band tool stroke -> if idle in drawing tool, return to `'select'` -> never silently discard the whole sketch on accidental single Escape (require explicit "Finish Sketch" or "Cancel Sketch" button, matching SolidWorks/Fusion safety).

#### Deterministic Priority-Ordered Snap & Auto-Constraint Inference Engine
All snap thresholds are defined in **screen pixels** and converted dynamically via `mmPerPx` so snapping feels identical at `0.05 mm` horology zoom and `1000 mm` leather zoom:

| Priority | Snap Target | Screen Radius / Angle | Visual Cursor Glyph | Auto-Constraint Added on Click (unless `Alt` held) |
| :---: | :--- | :---: | :--- | :--- |
| **1** | **Sketch Origin `(0, 0)`** | `10 px` (`10 * mmPerPx`) | Amber bullseye `⊕` | `fix` at `(0, 0)` (or coincident with implicit fixed origin point `origin-pt`) |
| **2** | **Existing Point** (endpoint, arc/circle center) | `10 px` | Green square `□` | Reuse existing `SketchPointId` directly (preferred for closed loop chains!) OR add `coincident` when snapping an existing dragged point onto another |
| **3** | **Line Midpoint** | `8 px` | Cyan triangle `△` | `midpoint` (`pointId`, `lineId`) |
| **4** | **On-Curve** (Line segment or Circle/Arc boundary) | `8 px` | Cyan cross `×` | `pointOnLine` or `pointOnCircle` |
| **5** | **Geometric Alignment / Orientation Inference** (during Line/Arc rubber-band) | `±3.5°` (`0.061 rad`) | Dashed guide line + badge: `H`, `V`, `⊥`, `T` | `horizontal`, `vertical`, `perpendicular` (to previous chained line), `tangent` (when starting a line/arc from an existing arc/line endpoint with matching tangent within `3.5°`) |
| **6** | **Adaptive Grid Snap** (optional toggle, default ON) | `6 px` | Grid dot highlight | Pure coordinate quantization (no constraint added) |

- **Adaptive 1–2–5 Grid Spacing:** Compute target grid spacing in active `DisplayUnit` (`mm`, `µm`, `in`) so minor grid lines stay `24–60 px` apart:
  `rawStep = (35 * mmPerPx)` converted to `DisplayUnit` -> snap to `{1, 2, 5} × 10^k` -> convert back to canonical `mm`. Major grid lines every `5` minor steps.
- **Rectangle Tool Deconstruction:** Creating a 2-corner rectangle from `(x0, y0)` to `(x1, y1)` emits 4 shared CCW `SketchPointEntity`s + 4 `SketchLineEntity`s + 2 `horizontal` + 2 `vertical` constraints (identical topology to `createRectangleSketchPrimitives` in `packages/kernel/src/sketch/sketch-schema.ts:270-358`), plus a `coincident`/`fix` if corner 0 snapped to origin or an existing point.

#### Live DOF & Constraint Status Color Coding (Dark Workbench Palette)
Derived directly from `SketchSolveResult` (`packages/kernel/src/sketch/solver/sketch-solver.ts:28-52`):

| Entity / Constraint State | Condition from `SketchSolveResult` | Stroke / Fill Color | `data-dof-state` Attribute |
| :--- | :--- | :---: | :--- |
| **Under-Constrained** | Point in `underConstrainedPointIds` (or line/circle/arc referencing one, or circle/arc with free radius when `dof > 0`) | **`#38bdf8`** (CAD Blue) | `under_constrained` |
| **Fully Constrained** | `converged && status === 'fully_constrained'`, or point/entity not in `underConstrainedPointIds` and not in any conflicting/redundant set | **`#34d399`** (Emerald Green — high contrast on `#13171e` canvas) | `fully_constrained` |
| **Over-Constrained / Conflicting** | Constraint in `conflictingConstraintIds` or entity attached to one (`status === 'over_constrained_conflicting'` or `'failed_to_converge'`) | **`#f87171`** (Alert Red) | `conflicting` |
| **Redundant** | Constraint in `redundantConstraintIds` (`status === 'over_constrained_redundant'`) | **`#fbbf24`** (Warning Amber) | `redundant` |
| **Construction Geometry** | `entity.construction === true` | **`#94a3b8`** (`stroke-dasharray: 6 4`, tinted `#34d399` when fixed) | `construction` |
| **Selected / Hovered** | Active UI selection | **`#facc15`** halo (`4 px`, `opacity: 0.45`) behind primary stroke | `data-selected="true"` |

- **DOF Status Pill (`data-testid="sketch-dof-badge"`):**
  - `fully_constrained`: Green pill — `Fully Constrained · 0 DOF` (`data-status="fully_constrained"`, `data-dof="0"`)
  - `under_constrained`: Blue pill — `Under-Constrained · N DOF` (`data-status="under_constrained"`, `data-dof="<N>"`)
  - `over_constrained_redundant`: Amber pill — `Redundant Constraints (K)` (`data-status="over_constrained_redundant"`)
  - `over_constrained_conflicting` / `failed_to_converge`: Red pill — `Over-Constrained / Conflicting (K)` (`data-status="over_constrained_conflicting"`)

---

### 1.6 Exact TypeScript Worker Protocol (`protocol.ts`) & Playwright Testability Contracts (`M2.3a` & `M2.3b`)

#### Exact Strict-TS Additions to `packages/app/src/worker/protocol.ts`
Designed for `exactOptionalPropertyTypes: true`, `verbatimModuleSyntax: true`, and `packages/app/tsconfig.worker.json` (`lib: ["ES2023", "ESNext.Disposable", "WebWorker"]`):

```ts
import type {
  DocumentCommand,
  DocumentEvaluation,
  FeatureId,
  FeatureInput,
  PrecisionProfileId,
  SketchConstraint,
  SketchDragTarget,
  SketchEntity,
  SketchPlaneFrame,
  SketchProfileRegion, // Landed in M2.2 (packages/kernel/src/sketch/profile-extractor.ts)
  SketchSolveResult,
  StepSchema,
  Vec3,
} from '@sjcad/kernel';

/** Metadata for a single planar face on an evaluated solid, used for face picking & sketch attachment. */
export interface PlanarFaceInfo {
  readonly faceIndex: number;
  readonly frame: SketchPlaneFrame;
  readonly centroid: Vec3;
  readonly area: number;
}

export type WorkerRequest =
  | {
      readonly id: number;
      readonly type: 'INIT';
      readonly initialFeatures?: readonly FeatureInput[] | undefined;
      readonly documentName?: string | undefined;
      readonly precisionProfile?: PrecisionProfileId | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EXECUTE';
      readonly command: DocumentCommand;
    }
  | {
      readonly id: number;
      readonly type: 'UNDO';
    }
  | {
      readonly id: number;
      readonly type: 'REDO';
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_STEP';
      readonly featureId?: FeatureId | undefined;
      readonly schema?: StepSchema | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_PLANAR_FACES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'SOLVE_SKETCH_PREVIEW';
      readonly entities: readonly SketchEntity[];
      readonly constraints: readonly SketchConstraint[];
      readonly precisionProfile: PrecisionProfileId;
      readonly dragTarget?: SketchDragTarget | undefined;
      readonly extractProfiles?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'DISPOSE';
    };

export type WorkerSuccessResponse =
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'EVALUATED';
      readonly evaluation: DocumentEvaluation;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'STEP_EXPORTED';
      readonly stepText: string;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'PLANAR_FACES_INSPECTED';
      readonly featureId: FeatureId;
      readonly faces: readonly PlanarFaceInfo[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SKETCH_SOLVED';
      readonly solveResult: SketchSolveResult;
      readonly profiles: readonly SketchProfileRegion[] | null;
      readonly durationMs: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DISPOSED';
    };
```

> **Note for `M2.3b` Extrude/Revolve Live Ghost Preview:**
> Because `SketchProfileRegion` loops (outer + holes) are already present in main-thread state from `SKETCH_SOLVED` / `DocumentEvaluation`, the Extrude & Revolve PropertyManagers in `M2.3b` can render instant translucent Three.js ghost previews (`THREE.ExtrudeGeometry` / `THREE.LatheGeometry` transformed by `SketchPlaneFrame`) on the main thread with **zero Web Worker traffic** while typing depth/angle—matching ADR 003 §4's PropertyManager ghost-preview contract—and dispatch a single atomic `ADD_FEATURE` / `UPDATE_FEATURE` command on OK!

#### Playwright E2E Testability Contract (`M2.3a` & `M2.3b`)
To keep Playwright tests 100% deterministic across headless CI SwiftShader (`1280×720`) and live visual QA (`ADR 009`), lock these stable DOM attributes and projection helpers:

1. **Canonical `data-testid` Surface:**
   - **Ribbon & Precision/Unit Bar (`M2.3a`):**
     - `ribbon-tab-sketch` (unlocked from disabled M1 state!), `ribbon-panel-sketch`
     - `precision-profile-select` (`horology` | `machining` | `leather`)
     - `display-unit-select` (`mm` | `um` | `in`)
     - `sketch-new-btn`, `sketch-finish-btn`, `sketch-cancel-btn`, `sketch-normal-to-btn`
     - `sketch-tool-select`, `sketch-tool-line`, `sketch-tool-rectangle`, `sketch-tool-circle`, `sketch-tool-arc`, `sketch-tool-dimension`, `sketch-toggle-construction`
     - Constraint action buttons: `sketch-constraint-coincident`, `sketch-constraint-horizontal`, `sketch-constraint-vertical`, `sketch-constraint-parallel`, `sketch-constraint-perpendicular`, `sketch-constraint-tangent`, `sketch-constraint-equal`, `sketch-constraint-concentric`, `sketch-constraint-midpoint`, `sketch-constraint-fix`
   - **Sketch Viewport Overlay (`M2.3a`):**
     - `sketch-overlay` (`<svg>` root; carries `data-active="true|false"`, `data-plane-origin`, `data-mm-per-px`, `data-tool="<tool>"`)
     - `sketch-dof-badge` (`data-status`, `data-dof`, `data-entity-count`, `data-constraint-count`, `data-profile-count`)
     - `sketch-entity-<entityId>` (`data-kind`, `data-dof-state`, `data-construction`, `data-selected`)
     - `sketch-point-<pointId>` (`data-x-mm`, `data-y-mm`, `data-dof-state`)
     - `sketch-constraint-<constraintId>` (`data-kind`, `data-state="active|redundant|conflicting|driven"`)
     - `sketch-profile-<profileId>` (`data-area-mm2`, `data-hole-count`, `data-selected`)
     - `sketch-snap-indicator` (`data-snap-kind="origin|point|midpoint|onCurve|horizontal|vertical|tangent|grid"`)
   - **Inline Dimension Editor & Extrude/Revolve PropertyManagers (`M2.3b`):**
     - `sketch-dim-label-<constraintId>` (button/badge showing formatted length/angle in active `DisplayUnit`)
     - `sketch-dim-input` (active inline `<input>` when editing a dimension value)
     - `create-extrude-btn`, `create-revolve-btn` (in `SOLID` ribbon tab)
     - `pm-extrude-sketch-select`, `pm-extrude-profile-list`, `pm-extrude-operation` (`new|join|cut|intersect`), `pm-extrude-extent` (`blind|symmetric|through`), `pm-extrude-depth`
     - `pm-revolve-sketch-select`, `pm-revolve-axis-select`, `pm-revolve-angle`, `pm-revolve-operation`
2. **Deterministic Screen-Coordinate Projection Helper for Playwright:**
   Expose a read-only `dataset` projection summary on `[data-testid="sketch-overlay"]` (or a strictly read-only `window.__sjcadSketchProject?: (xMm: number, yMm: number) => { clientX: number; clientY: number } | null` attached only while a sketch is active) so Playwright tests can move the real mouse to exact sketch millimeter coordinates (`page.mouse.click(p.clientX, p.clientY)`) instead of guessing fragile pixel offsets—preserving genuine end-to-end pointer/raycast/snap/solver verification!

---

## Part 2 — Verified `occt-wasm@5.18.1` Solid Modeling & Persistent Topology Audit (`M3.1`)

All method signatures, parameter orders, return types, and caveats below were verified directly against the installed `occt-wasm@5.18.1` package (`node_modules/occt-wasm/dist/index.d.ts`, `types.d.ts`, `raw-types.d.ts`, `index.js`, and `README.md`).

> **Adapter Type Reminder (ADR 005):** `occt-wasm` uses `{ x: number; y: number; z: number }` (`types.d.ts:52-56`), whereas `@sjcad/kernel` uses `readonly [number, number, number]` (`Vec3`). Every conversion stays private inside `packages/kernel/src/adapter/occt-wasm-kernel.ts`.

### 2.1 Persistent Topological Naming (`EvolutionData`)

#### Verified `EvolutionData` Layout (`types.d.ts:575-656`)
`occt-wasm@5.18.1` provides **two parallel encodings** on every `EvolutionData` return value:
1. **Hash-based arrays** (`modified`, `generated`, `deleted`, `edgeModified`, `edgeGenerated`, `edgeDeleted`, `firstShape`, `lastShape`, `spineGenerated`) — run-length encoded `[inputHash, count, resultHash, ...]`. **Limitation (`types.d.ts:597-598`):** OCCT hashes are modulo `hashUpperBound`, so distinct faces/edges can collide.
2. **Collision-free positional `*Indexed` arrays (`types.d.ts:597-656`) — RECOMMENDED PRIMARY SOURCE:**
   - `inputShapes: number[]` — `[hash, faceCount, edgeCount]` triples per input in argument order (`types.d.ts:632`).
   - `resultCounts: number[]` — `[faceCount, edgeCount]` of `result` (`types.d.ts:634`).
   - `modifiedIndexed` / `generatedIndexed` — `[inputIdx, facePos, count, kind, resultPos, ...]` (`types.d.ts:636, 638`).
   - `deletedIndexed` — `[inputIdx, facePos]` pairs (`types.d.ts:640`).
   - `edgeModifiedIndexed` / `edgeGeneratedIndexed` — `[inputIdx, edgePos, count, kind, resultPos, ...]` (`types.d.ts:642, 644`).
   - `edgeDeletedIndexed` — `[inputIdx, edgePos]` pairs (`types.d.ts:646`).
   - `firstShapeIndexed` / `lastShapeIndexed` — result face positions capping the start/end of sweeps (`types.d.ts:648, 650`).
   - `spineGeneratedIndexed` — `[spineEdgePos, profileEdgePos, count, resultFacePos, ...]` where profile is input `0` (`types.d.ts:652-655`).
   - `kind` values follow `TopAbs_ShapeEnum` (`types.d.ts:604-605`): `0=compound, 1=compsolid, 2=solid, 3=shell, 4=face, 5=wire, 6=edge, 7=vertex`.
   - Positions are **0-based `TopExp::MapShapes` ordinals**—matching `occt.getSubShapes(shape, 'face' | 'edge')` AND `PlanarFaceSelector.faceIndex`!

#### Complete Inventory of History-Tracking Operations in `occt-wasm@5.18.1`
Every operation below returns `EvolutionData` (with `result: ShapeHandle` as the newly allocated output handle):

| Category | Verified Method | Exact Citation | History Coverage & Caveats |
| :--- | :--- | :--- | :--- |
| **Booleans (Unified)** | `booleanOp(op, args, tools, options?)` | `index.d.ts:383`, `types.d.ts:530-545` | **Pass `hashUpperBound: 1_000_003` + `inputFaceHashes` to enable history** (`types.d.ts:539-544`; if `hashUpperBound` is `0`/omitted, NO history is collected!). Supports `glue`, `fuzzyValue`, `simplifyAngularTolerance`. |
| **Booleans (Binary)** | `fuseWithHistory`, `cutWithHistory`, `intersectWithHistory` | `index.d.ts:716, 717, 726` | Prefer `booleanOp(...)` instead so `fuzzyValue` & `simplifyAngularTolerance` from `PrecisionProfile` are applied simultaneously! |
| **Extrude / Revolve** | `extrudeWithHistory`, `revolveWithHistory` | `index.d.ts:679, 684-687` | Reports profile edge -> wall faces in `edgeGeneratedIndexed`, start/end caps in `firstShapeIndexed`/`lastShapeIndexed` (full $2\pi$ revolve has empty caps). |
| **Sweep / Pipe / Loft** | `pipeWithHistory`, `sweepWithHistory`, `loftWithHistory` | `index.d.ts:693, 701, 707-710` | `sweepWithHistory` covers the full `SweepFullOptions` surface (`index.d.ts:695-701`); `loftWithHistory` accepts optional `{ start?, end? }` vertices. |
| **Fillet / Chamfer** | `filletWithHistory`, `chamferWithHistory`, `chamferDistAngleWithHistory` | `index.d.ts:719, 728, 733` | Fillet/chamfer faces replacing an input edge appear in **`edgeGeneratedIndexed`** (`kind === 4`, face) keyed by the input edge position (`types.d.ts:585-586`)! |
| **Shell / Offset / Thicken / Draft** | `shellWithHistory`, `offsetWithHistory`, `thickenWithHistory`, `draftWithHistory` | `index.d.ts:735, 737, 739, 740` | Tracks face evolution through wall creation and removed faces in `deletedIndexed`. |
| **Transforms & Cleanup** | `translateWithHistory`, `rotateWithHistory`, `mirrorWithHistory`, `scaleWithHistory`, `transformWithHistory`, `unifySameDomainWithHistory` | `index.d.ts:712, 714, 715, 720-725` | `unifySameDomainWithHistory` tracks merged coplanar/co-cylindrical faces/edges (`index.d.ts:711-712`). |
| **NO `*WithHistory` Available** | `linearPattern`, `circularPattern`, `draftPrism`, `split`, `filletVariable` | `index.d.ts:276, 370, 371, 124, 675` | See §2.2 workarounds (`filletWithHistory` already supports `{ start, end }` variable radii, superseding `filletVariable`!). |

#### Critical Edge-Indexing Gotcha (`types.d.ts:593-595`)
> *"Hash a wire's edges as `OcctKernel.getSubShapes` returns them, not the edges given to `OcctKernel.makeWire`, which can copy an edge to share a vertex."*

When tagging extruded/revolved walls with their originating `SketchEntityId`, build the planar face first (`makeWire -> healWire -> makeFace -> addHolesInFace`), then query `getSubShapes(face, 'edge')` and match each edge midpoint/curve back to its `SketchEntityId` (via 2D inverse projection) **before** invoking `extrudeWithHistory` / `revolveWithHistory`. That gives 100% deterministic `profileEdgePos -> SketchEntityId` mapping!

#### Hybrid Persistent Topological Naming Design (`TopoRef`) for M3.1
Store a per-body **`TopologyTagTable`** alongside each cached `ShapeId` in `DocumentSession`:
- `faceTags: readonly string[]` (indexed by 0-based `TopExp::MapShapes('face')` position)
- `edgeTags: readonly string[]` (indexed by 0-based `TopExp::MapShapes('edge')` position)

1. **Deterministic Semantic Tag Generation:**
   - Primitives: `feat-1:box:xMin`, `:xMax`, `:yMin`, `:yMax`, `:zMin`, `:zMax` (classified once by outward normal); Cylinder: `:bottom`, `:top`, `:lateral`; Sphere: `:surface`.
   - Extrude/Revolve: `feat-k:capStart`, `feat-k:capEnd`, `feat-k:wall:<sketchId>:<entityId>` (via `firstShapeIndexed`, `lastShapeIndexed`, `edgeGeneratedIndexed`).
   - Fillet/Chamfer: `feat-k:blend:<parentEdgeTag>` (via `edgeGeneratedIndexed`).
   - Propagation through downstream `modifiedIndexed` / `generatedIndexed`:
     - Unmodified face: inherits exact parent tag.
     - Single modified face: inherits parent tag (`parentTag`).
     - Split into $m > 1$ faces: `parentTag#split0`, `parentTag#split1` (ordered deterministically by lexicographic `(centroid.x, centroid.y, centroid.z)` so OCCT internal split order never flips tags!).
     - Edge tags: derived from `edgeModifiedIndexed` OR canonically from the sorted pair of adjacent face tags (`edge(tagA, tagB)#k` via `occt.edgeToFaceMap`, `index.d.ts:439`)! Adjacent-face-pair naming is the industry-standard Kripac/SolidWorks method because edges created by boolean intersections have no single parent edge, whereas both bounding faces DO have persistent tags.
2. **Serializable `TopoRef` Selector (Upgrading M2's `PlanarFaceSelector`):**
   ```ts
   export interface TopoFaceSelector {
     readonly topoTag?: string | undefined;    // Primary: exact persistent EvolutionData tag
     readonly faceIndex: number;               // Hint: last-known 0-based index
     readonly normalHint: Vec3;                // Fallback: outward normal
     readonly centroidHint: Vec3;              // Fallback: exact surface CoM
     readonly areaHint?: number | undefined;   // Fallback tie-breaker
   }

   export interface TopoEdgeSelector {
     readonly topoTag?: string | undefined;    // Primary: persistent edge tag / adjacent-face pair
     readonly edgeIndex: number;               // Hint: last-known 0-based edge index
     readonly midPointHint: Vec3;              // Fallback: curvePointAtParam((first+last)/2)
     readonly tangentHint: Vec3;               // Fallback: unit tangent at midpoint
     readonly lengthHint?: number | undefined;
   }
   ```
   Resolution order: (1) Exact `topoTag` match -> (2) Split-prefix `topoTag#split*` scored by `(normalHint, centroidHint)` -> (3) Geometric fingerprint scoring across all faces/edges of the target shape -> (4) Structured `MISSING_TOPOLOGY_REF` feature warning (never silent wrong-face corruption).

---

### 2.2 Core M3.1 Solid Modeling API Audit

#### Mandatory Compound-Unwrapping Rule (`README.md:87-95`)
> **CRITICAL VERIFIED TRAP:** OCCT `BRepAlgoAPI` booleans (`booleanOp`, `fuse`, `cut`, `common`, `split`) return a `TopoDS_Compound`, even when there is only 1 solid inside. Methods that downcast to `TopoDS_Solid` — specifically **`fillet`, `filletWithHistory`, `filletVariable`, `filletBatch`, `chamfer`, `chamferWithHistory`, `chamferDistAngle`, `chamferDistAngleWithHistory`, `chamferAsymmetric`, `shell`, `shellWithHistory`, and `healSolid`** — **throw `OcctError` if passed a compound!**
>
> **Adapter Rule:** Inside `OcctWasmBRepKernel`, add `#extractSolids(shape: ShapeHandle): ShapeHandle[]`:
> - If `occt.isSolid(shape)` (`index.d.ts:408`): operate directly on `shape`.
> - If `occt.isCompound(shape)` (`index.d.ts:404`): call `const solids = occt.getSubShapes(shape, 'solid')` (`index.d.ts:419`). If `solids.length === 1`, operate on `solids[0]` and release `solids[0]` in `finally`! If `solids.length > 1`, map targeted edges/faces to their owning solid, apply the operation per affected solid, re-wrap unchanged + modified solids via `makeCompound`, and release all temporary handles in `finally`.

#### Per-Feature Verified Signatures, Handle Rules & Gotchas

| M3.1 Feature | Verified `occt-wasm@5.18.1` Methods & Line Citations | Key Arguments & Return Types | Handle Rules & Verified Gotchas |
| :--- | :--- | :--- | :--- |
| **Fillet (Constant & Variable)** | `fillet(solid, edges, radius)` (`index.d.ts:159`)<br>`filletWithHistory(solid, edges, radius, inputFaceHashes, hashUpperBound)` (`index.d.ts:719`)<br>`filletVariable(solid, edge, startR, endR)` (`index.d.ts:675`)<br>`FilletRadius = number \| { readonly start: number; readonly end: number }` (`types.d.ts:63-66`) | `edges: ShapeHandle[]` resolved from `getSubShapes(solid, 'edge')`. `radius`: scalar or per-edge array supporting linear `{ start, end }` taper. Returns `ShapeHandle` or `EvolutionData`. | 1. **Prefer `filletWithHistory`** (supports both constant and per-edge variable `{ start, end }` via `filletRadiiWithHistory`, `index.js:1644`).<br>2. **Filter out seam/degenerate edges** (`README.md:97-100`): check `edgeToFaceMap` (seam edge has identical adjacent face on both sides) and `curveLength(edge) > profile.minFeatureSizeMm`.<br>3. Tangent chains must agree on radius at shared vertices; `0` radius allowed only at open chain end (`index.d.ts:150-155`).<br>4. Catch `OcctError` and surface **`error.faultyEdges`** (`types.d.ts:897-901`) mapped back to `TopoEdgeSelector` so the UI highlights failing edges.<br>5. Release all temporary `edge` sub-shape handles in `finally`. |
| **Chamfer (Symmetric, 2-Dist, Dist-Angle)** | `chamfer(solid, edges, distance)` (`index.d.ts:168`)<br>`chamferWithHistory(...)` (`index.d.ts:728`)<br>`chamferDistAngle(solid, edges, distance, angleDeg, referenceFaces?)` (`index.d.ts:182`)<br>`chamferDistAngleWithHistory(...)` (`index.d.ts:733`)<br>`ChamferDistance = number \| { distance1, distance2, referenceFace? }` (`types.d.ts:76-80`) | `angleDeg` is in **degrees**, strictly `0 < angleDeg < 90` (`index.d.ts:174`)! `referenceFace` must be adjacent to its edge (`index.d.ts:187-188`). | 1. **Unit trap:** `chamferDistAngle` takes **degrees**, whereas `revolve`, `rotate`, and `draft` take **radians**! Convert SJ Cad's canonical angle storage cleanly inside the adapter.<br>2. Release all `edges` AND `referenceFaces` sub-shape handles in `finally`.<br>3. Surfaces `OcctError.faultyEdges` on contour failure (`types.d.ts:897-901`). |
| **Shell / Offset / Thicken** | `shell(solid, facesToRemove, thickness, tolerance, joinType?)` (`index.d.ts:205`)<br>`shellWithHistory(...)` (`index.d.ts:737`)<br>`offset(solid, distance, tolerance, joinType?)` (`index.d.ts:216`)<br>`offsetWithHistory(...)` (`index.d.ts:739`)<br>`thicken(shape, thickness, tolerance)` (`index.d.ts:663`)<br>`thickenWithHistory(...)` (`index.d.ts:740`) | `joinType?: JoinType.Arc \| JoinType.Intersection` (`types.d.ts:499-506`). `JoinType.Tangent` is **excluded** (unsupported in OCCT 3D offsets, `index.d.ts:202-203`). | 1. **Sign convention (`Unverified — verify in first M3.1 Vitest test`):** `shell` JSDoc (`index.d.ts:192-193`) specifies positive `thickness` offsets remaining faces **inward**; verify whether passing `-thickness` reliably produces an **outward** shell and whether `facesToRemove = []` creates a closed hollow cavity.<br>2. `JoinType.Intersection` keeps sharp inner corners on mechanical housings; `JoinType.Arc` rounds exterior offset corners with radius `= thickness` (`README.md:225-227`).<br>3. Release `facesToRemove` sub-shape handles in `finally`. |
| **Draft (Bonus M3.1/M5)** | `draft` (`index.d.ts:231`), `draftWithHistory` (`index.d.ts:735`), `NeutralPlane` (`types.d.ts:82-85`) | `angleRad` in **radians**; planar, cylindrical, and conical faces only (`index.d.ts:219-220`). | Draft all faces of one feature in a single call (drafting faces from an earlier draft is rejected, `index.d.ts:222-223`). |
| **Mirror** | `mirror(shape, point, normal)` (`index.d.ts:358`)<br>`mirrorWithHistory(shape, point, normal, inputFaceHashes, hashUpperBound)` (`index.d.ts:724`) | `point: Vec3`, `normal: Vec3` defining the mirror plane. | 1. Verify `occt.isValid(result)` (`index.d.ts:752`) and `occt.getVolume(result) > 0`; if inverted/invalid, pass through `fixFaceOrientations` (`index.d.ts:756`).<br>2. Support `keepOriginal` + `operation: 'new' \| 'join'` (via `booleanOp(BooleanOp.Fuse, [original], [mirrored], { fuzzyValue })` when `join` is requested). |
| **Linear & Circular Patterns** | `linearPattern(shape, direction, spacing, count)` (`index.d.ts:370`)<br>`circularPattern(shape, center, axis, angle, count)` (`index.d.ts:371`)<br>`translateWithHistory` (`index.d.ts:715`), `rotateWithHistory` (`index.d.ts:720-723`), `located` (`index.d.ts:367`) | `linearPattern`/`circularPattern` return a compound `ShapeHandle` with **no `EvolutionData`**. | 1. **`Unverified — verify in first M3.1 Vitest test`:** Confirm whether `circularPattern`'s `angle` parameter is **per-step angle in radians** or **total span angle** (and whether `count` includes the seed instance at `i=0`).<br>2. **Pattern-with-History Recommendation:** For M3.1 parametric patterns (`count <= 200`), generate instance $i \in [1, \text{count}-1]$ via `translateWithHistory` / `rotateWithHistory` (or `located` for O(1) non-fused display compounds, `index.d.ts:362-367`), then either `makeCompound([seed, ...copies])` (`mode: 'bodies'`) or `booleanOp(BooleanOp.Fuse, [seed], copies, { fuzzyValue, hashUpperBound })` (`mode: 'fuse'`). Always release intermediate copy handles in `finally` when fusing! |
| **Loft** | `loft(wires, isSolid, ruled)` (`index.d.ts:241`)<br>`loftWithVertices(wires, isSolid, ruled, startV, endV)` (`index.d.ts:242`)<br>`loftWithHistory(wires, isSolid, ruled, inputFaceHashes, hashUpperBound, vertices?)` (`index.d.ts:707-710`) | `wires: ShapeHandle[]` (2+ ordered section wires); `isSolid: boolean`; `ruled: boolean` (linear vs smooth B-spline skinning). | 1. **Wire orientation alignment:** Before calling `loftWithHistory`, verify all section wires share consistent winding around the loft progression direction (`dot(wireNormal_i, loftDir) > 0`), calling `reverseShape(wire)` (`index.d.ts:673`) if flipped to prevent twisted hourglass self-intersections.<br>2. Release all section wire & optional apex vertex handles in `finally`. |
| **Sweep / Pipe** | `sweepFull(profile, spine, options?)` (`index.d.ts:275`)<br>`sweepWithHistory(profile, spine, inputFaceHashes, hashUpperBound, options?)` (`index.d.ts:701`)<br>`SweepFullOptions` (`types.d.ts:449-470`), `SweepMode` (`types.d.ts:302-313`), `TransitionMode` (`types.d.ts:278-285`), `SweepLaw` (`types.d.ts:436-443`) | **Always prefer `sweepWithHistory` / `sweepFull`** (`index.d.ts:272-273`). Profile may be a closed planar face (produces a solid) or wire (produces a shell). | 1. **Default Mode:** `SweepMode.Fixed` (corrected Frenet / minimal torsion, `types.d.ts:303`) + `TransitionMode.Transformed` (`types.d.ts:280`) — avoids Frenet inflection flips on planar S-curves.<br>2. **Auxiliary Guide Warning (`types.d.ts:477-492`):** Keep `curvilinearEquivalence: false` (default); `true` forces B-spline approximation and silently under-computes volume by up to 46% on partial guides!<br>3. If `law !== SweepLaw.None`, **`lawLength` is mandatory** (`index.js:511-513, 1580-1582`)—compute exact spine length via `occt.getLength(spine)` (`index.d.ts:524`).<br>4. Pass `withContact` / `withCorrection` explicitly if the profile sketch does not lie directly on the spine start point (`types.d.ts:424-433`). |
| **Datum Planes & Datum Axes** | Pure analytic frames in `packages/kernel` + read-only OCCT geometry queries (`surfaceData` `index.d.ts:547`, `curveData` `index.d.ts:615`, `getSurfaceCenterOfMass` `index.d.ts:541`) | Zero persistent OCCT shape handles needed! | Represent `DatumPlaneFeature` (`offsetFromPlane`, `throughThreePoints`, `normalToEdgeAtParam`, `midPlane`) and `DatumAxisFeature` (`twoPoints`, `cylinderFaceAxis` via `surfaceData(face).axis`, `planeIntersection`) as lightweight `FeatureNode`s resolved to `SketchPlaneFrame` / `{ origin: Vec3; direction: Vec3 }`. Zero WASM arena footprint, instant rebuild, directly usable as `SketchPlaneRef`, `Revolve` axis, `Mirror` plane, and `CircularPattern` axis. |

#### WASM Arena Handle-Release Discipline (`checkpoint()` vs. Explicit `finally`)
Direct inspection of `index.d.ts:767-783` reveals an essential arena-lifecycle rule:
> **`releaseSince(mark)` (`index.d.ts:776-782`):** *"Release every handle allocated at or after `mark`. Handles the caller wants to keep must be produced before the checkpoint, or copied out; ids created after the mark become invalid once this returns."*

Therefore, lock two strict rules inside `packages/kernel/src/adapter/occt-wasm-kernel.ts`:
1. **Read-Only Query & Export Methods** (no returned `ShapeHandle` — e.g., `inspectPlanarFaces`, `getEdgeDescriptors`, `projectEdges` HLR extraction, compound STEP export): **MUST bracket with `const mark = this.#occt.checkpoint(); try { ... } finally { this.#occt.releaseSince(mark); }`** for guaranteed O(1) zero-leak cleanup.
2. **Shape-Producing Modeling Methods** (`fillet`, `chamfer`, `shell`, `booleanOp`, `loft`, `sweep`, `pattern`): **MUST NOT use `releaseSince(mark)`** (which would immediately destroy the newly returned `result` handle!). Instead, track all temporary handles (sub-shape edge/face arrays, unwrapped solids, healed wires, pattern copies) in a local `const temps: ShapeHandle[] = []` and release every entry in `finally { for (const h of temps) this.#occt.release(h); }`, registering ONLY the surviving output handle in `#handles`. Every Vitest suite continues asserting `kernel.getActiveShapeCount() === 0` after teardown.

---

### 2.3 Precision Profile Tolerance Plumbing Matrix (`M3.1`)

Every M3.1 operation must pull tolerances strictly from `PRECISION_PROFILES[state.precisionProfile]` (`packages/kernel/src/precision/precision-profile.ts:44-99`)—never hardcoded constants:

| M3.1 Operation / Method | Tolerance Parameter(s) in `occt-wasm@5.18.1` | `horology` (`1e-4 mm`) | `machining` (`1e-3 mm`) | `leather` (`5e-2 mm`) | Notes & Scaling Guidance |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **`booleanOp`** (`Fuse`/`Cut`/`Common`) | `options.fuzzyValue`<br>`options.simplifyAngularTolerance` | `1e-5 mm`<br>`1e-4 rad` | `1e-4 mm`<br>`1e-4 rad` | `1e-3 mm`<br>`5e-4 rad` | Use `fuzzyValue: 0` strictly for interference/clearance `Common` checks (ADR 005 §2). |
| **`shellWithHistory` / `offsetWithHistory` / `thickenWithHistory`** | `tolerance` (4th / 3rd arg, required) | `1e-5 mm` (`min(brepToleranceMm / 10, 1e-5)`) | `1e-4 mm` (`brepToleranceMm / 10`) | `1e-3 mm` (`min(brepToleranceMm / 50, 1e-3)`) | `occt-wasm` JSDoc (`index.d.ts:195-198`) recommends `1e-6`–`1e-3`; `1e-5` balances micron watch walls without OCCT over-subdivision, `1e-3` survives complex leather curves. |
| **`sweepWithHistory` / `sweepFull`** | `options.tol3d`<br>`options.boundTol`<br>`options.tolAngular` | `1e-5 mm`<br>`1e-5 mm`<br>`1e-3 rad` | `1e-4 mm`<br>`1e-4 mm`<br>`1e-2 rad` | `1e-2 mm`<br>`1e-2 mm`<br>`2e-2 rad` | **Critical (`types.d.ts:329-343`):** `tol3d` is **absolute**; keeping `leather` at `1e-2 mm` prevents `MakePipeShell` from exhausting B-spline spans on `1000 mm` bag straps, while `horology` `1e-5 mm` achieves sub-micron volume accuracy on watch-scale sweeps! |
| **`unifySameDomainWithin`** (`index.d.ts:751`) | `linear`, `angular` | `1e-5 mm`, `1e-4 rad` | `1e-4 mm`, `1e-4 rad` | `1e-3 mm`, `5e-4 rad` | Used optionally after coplanar boolean merges (`unifySameDomainWithHistory` uses OCCT defaults `1e-7`/`1e-4`). |
| **`healWire` / `healFace` / `healSolid`** (`index.d.ts:753-755`) | `tolerance` | `1e-5 mm` | `1e-4 mm` | `1e-3 mm` | Maps directly to `profile.wireHealingToleranceMm`. |
| **`filletWithHistory` / `chamferWithHistory` / `loftWithHistory`** | No explicit tolerance parameter exposed | Validate `radius >= profile.minFeatureSizeMm` (`1e-3 mm`) | Validate `radius >= profile.minFeatureSizeMm` (`1e-2 mm`) | Validate `radius >= profile.minFeatureSizeMm` (`5e-2 mm`) | OCCT derives internal tolerances from shape vertex/edge tolerances; pre-validate minimum feature size and post-check `isValid(result)` (`index.d.ts:752`) + optional `healSolid(result, profile.wireHealingToleranceMm)` if invalid. |
| **`meshShape` (Tessellation)** | `linearDeflection`, `angularDeflection` | `5e-4 mm`, `0.15 rad` | `1e-2 mm`, `0.25 rad` | `5e-2 mm`, `0.35 rad` | Already locked in `PrecisionProfile.defaultTessellation` (ADR 005 §2). |

---

## Part 3 — `Polygon2DKernel` Package Selection Spike (`M3.2` Tier-1 Kerf SVG/DXF & `M4.3` Leather Nesting)

### 3.1 Candidate Comparison: `clipper2-ts` vs. `clipper2-js` (vs. `clipper2-wasm` Future Swap)

| Evaluation Axis | **`clipper2-ts`** (`countertype/clipper2-ts`) — **RECOMMENDED** | **`clipper2-js`** (earlier community port) | **`clipper2-wasm`** (future M7 drop-in) |
| :--- | :--- | :--- | :--- |
| **License** | **`BSL-1.0`** (Boost Software License 1.0 — permissive, commercial-safe, matches upstream Clipper2) | **`BSL-1.0`** | **`BSL-1.0`** (C++ Clipper2 compiled via Emscripten) |
| **Maintenance & Upstream Parity** | Actively maintained native TypeScript port tracking Angus Johnson's C# Clipper2 (`Clipper2Lib`) | Earlier community port largely machine-translated; slower upstream tracking | Official C++ source parity, extra WASM asset/loader maintenance |
| **ESM & Node 22 / Vite 6 ES Worker** | **ESM-only** (`"type": "module"`), clean tree-shaking, zero DOM/WASM deps in Node Vitest & Vite ES Web Worker | Older CJS/ESM interop friction depending on bundler setup | Requires `.wasm` URL resolution & async init (second WASM binary alongside `occt-wasm`) |
| **Strict TypeScript Compatibility (`tsconfig.base.json`)** | Native `.d.ts` authored in TypeScript. Note: SJ Cad's `tsconfig.base.json:9` enables `"skipLibCheck": true`, shielding internal library `.d.ts` files, while our thin adapter (`packages/kernel/src/adapter/clipper2-polygon-kernel.ts`) enforces strict `exactOptionalPropertyTypes: true` and `verbatimModuleSyntax: true` at all call boundaries. | Machine-translated types have higher risk of loose/inconsistent optionals and `any` leakage | Wrapper `.d.ts` requires manual WASM memory `.delete()` lifecycle management |
| **Required Operations (`M3.2` & `M4.3`)** | Booleans (`union`, `difference`, `intersect`, `xor`), `inflatePaths` (`JoinType.Miter \| Round \| Square`, `EndType.Polygon \| Joined \| Butt \| Round \| Square`), `minkowskiSum` / `minkowskiDiff`, Constrained Delaunay Triangulation *(exact exported helper names marked for 15-min M3.2 install verification)* | Core booleans & offsetting present; Minkowski/auxiliary module parity less consistently verified | Full C++ Clipper2 API (`InflatePaths`, `BooleanOp`, `MinkowskiSum`, `MinkowskiDiff`) |
| **Zero-Startup / Bundle Impact** | **0 ms startup**, pure JS/TS (~30–50 KB gzipped), zero WASM memory leaks | 0 ms startup | Adds second WASM fetch + linear memory arena |

### 3.2 Deep Numeric Analysis: `1e6` (`1 nm`) Integer Scaling & Overflow Limits (`number` vs. `BigInt`)

`clipper2-ts` intentionally stores public `Point64` coordinates as **JavaScript `number`** (IEEE-754 double) rather than `BigInt` for execution speed and minifier compatibility, using `BigInt` selectively inside critical 64-bit/128-bit intermediate products (determinants / cross-products / intersection rounding).

Let's verify the exact quantitative bounds at SJ Cad's ADR 008 canonical scale **`S = 1e6` (`1 nm = 10^-6 mm` per integer unit)**:

1. **Single-Coordinate Exact Integer Range (`Number.MAX_SAFE_INTEGER = 2^53 - 1 = 9,007,199,254,740,991`):**
   $$|x_{\text{mm}}| \le \frac{2^{53} - 1}{10^6} \approx 9.007 \times 10^{9}\text{ mm} \approx 9{,}007\text{ km}$$
   Even with Clipper2's conservative safety margin ($\text{MAX\_COORD} \approx \lfloor \text{MAX\_SAFE\_INTEGER} / 4 \rfloor \approx 2.25 \times 10^{15}$), single coordinates remain exact up to **`±2.25 × 10^9 mm` (`2,250 km`)**.
2. **The Critical Hidden Hazard — Cross-Product / Area Intermediate Overflow (`94.9 mm` Cliff!):**
   Every polygon clipping orientation test (`crossProduct(p1, p2, p3)`) computes:
   $$D = (x_2 - x_1)(y_3 - y_2) - (y_2 - y_1)(x_3 - x_2)$$
   If a JS port computes $(x_2 - x_1)(y_3 - y_2)$ in standard IEEE-754 `number` **without** promoting to `BigInt`, integer exactness breaks whenever:
   $$|\Delta_{\text{int}}|^2 > 2^{53} - 1 \implies |\Delta_{\text{int}}| > \sqrt{2^{53}} \approx 9.49 \times 10^7 \implies |\Delta_{\text{mm}}| > \frac{9.49 \times 10^7}{10^6} = \mathbf{94.9\text{ mm}}$$
   **Why this matters directly to SJ Cad:**
   - **Horology (`0.05–40 mm` watch movements):** Entirely below `94.9 mm` even without `BigInt`!
   - **Industrial Machinery (`100–5,000 mm`) & Leathercraft (`300–2,500 mm` hides/patterns):** Crosses `94.9 mm` immediately! If any library path skips `BigInt` in cross-products or area integrals, self-intersection classification or `MinkowskiDiff` NFP generation could silently lose low-order bits on a `1,500 mm` hide panel.

3. **Adapter Defense-in-Depth (`packages/kernel/src/adapter/clipper2-polygon-kernel.ts`):**
   Regardless of library internals, enforce three deterministic invariants inside the `Polygon2DKernel` adapter:
   - **Local Centroid Shifting:** Before scaling to integers, compute the shared AABB center $(c_x, c_y)$ of all input paths, shift every vertex by $(-c_x, -c_y)$, quantize via `Math.round((v - c) * scale)`, execute Clipper2, and shift back `v / scale + c`. This prevents far-from-origin coordinates (e.g. a component at $x = 50{,}000\text{ mm}$) from wasting integer headroom.
   - **Explicit Scale Guard & Profile Resolution:** Keep canonical `scale = 1e6` (`1 nm`) as default (`ADR 008`). Assert `maxAbsScaled <= MAX_SAFE_SCALED_COORD` (`1e14`, well below `MAX_SAFE_INTEGER / 4`) before invoking Clipper2; if a macro-scale geometry exceeds `1e8 mm` (`100 km`), fail loudly with a typed `RangeError` rather than silently rounding.
   - **Pure-Port Isolation (`packages/kernel/src/port/polygon-kernel.ts`):** Keep `clipper2-ts` imported **exclusively** inside `packages/kernel/src/adapter/clipper2-polygon-kernel.ts` (mirroring `occt-wasm-kernel.ts` from ADR 002 §3), so swapping to `clipper2-wasm` in M7 (or if the M3.2 spike reveals any `BigInt`/NFP bug) requires zero changes to `export/`, `leather/`, or `cam/`.

#### Concrete Recommendation & Mandatory 15-Minute M3.2 Install Spike
- **Primary Choice:** Adopt **`clipper2-ts`** (`BSL-1.0`) behind `Polygon2DKernel` for `M3.2` (Tier-1 Kerf SVG/DXF) and `M4.3` (Leather Seam Allowance & NFP Nesting).
- **Mandatory `Unverified — needs 15-minute install spike in M3.2` Checklist (execute as the very first step of Slice `M3.2`):**
  1. `npm install clipper2-ts --workspace=@sjcad/kernel` and verify `npm run typecheck` passes cleanly across all 5 tsconfigs (`strict`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, zero DOM globals in `packages/kernel`).
  2. Verify exact ESM exports in installed version: `union`, `difference`, `intersect`, `xor`, `inflatePaths`, `minkowskiSum`, `minkowskiDiff`, `FillRule`, `JoinType`, `EndType`, and check its internal `MAX_COORD` limit.
  3. Run a 4-case Vitest precision & overflow gate at `scale = 1e6`:
     - **Horology micro-feature:** `0.05 mm` gear-tooth pocket with `-0.01 mm` half-kerf (`InflatePaths`) -> exact area & zero vertex drift (`<= 1e-6 mm`).
     - **Large leather hide panel (`2000 mm × 1500 mm`)** with near-collinear diagonal seam (`0.001 mm` deviation) + `InflatePaths(+4.0 mm)` + `BooleanOp` -> verify internal `BigInt` cross-products prevent overflow above `94.9 mm`.
     - **Kerf collapse diagnostic:** `0.15 mm` slot with `0.20 mm` laser kerf (`-0.10 mm` inset) -> cleanly returns empty path triggering `KERF_FEATURE_COLLAPSED` without crashing.
     - **`MinkowskiDiff` NFP smoke test:** Non-convex L-shaped leather panel around a second L-shaped panel -> verify exact outer NFP contour (or flag if `clipper2-ts` omits `minkowskiDiff` so a tiny ~40-line `minkowskiSum(A, negate(B))` helper is wrapped in the adapter).
  4. Verify Vite 6 production build (`npm run build`) bundles `clipper2-ts` inside `cad.worker.ts` with zero CJS/Node-builtin warnings.
  - **Fallback Trigger:** If `clipper2-ts` fails large-coordinate (`2000 mm` at `1e6`) exactness due to missing `BigInt` guards or ESM packaging errors during the 15-minute spike, immediately pivot the single adapter file to **`clipper2-wasm`** (`BSL-1.0`) behind the identical `Polygon2DKernel` port without altering any upper kernel code.

---

## Part 4 — Proposed ADR `010` Outline (For `@planner` Lock Before `M2.3a`)

- **Proposed File:** `docs/decisions/010-sketcher-ui-persistent-topology-and-polygon-kernel.md`
- **Status:** Proposed (to be locked by `@planner` prior to `M2.3a`)
- **Depends On:** ADR `002`, ADR `003`, ADR `005`, ADR `008`, ADR `009`
- **Decisions to Lock:**
  1. **D1 — Planar Face Picking via `meshShape` & Normalized `faceGroups` (`M2.3a`):**
     - `OcctWasmBRepKernel.tessellate()` uses `occt.meshShape()` and normalizes raw `[triStart, triCount, faceHash]` into canonical `[triStart, triCount, faceIndex]` (`TopExp::MapShapes('face')` order), transferred zero-copy via `cad.worker.ts`.
     - `CadViewport` resolves hits via $O(\log F)$ binary search, highlights valid planar faces via a pooled polygon-offset overlay mesh, and obtains exact `PlanarFaceSelector` frames from `INSPECT_PLANAR_FACES` (never from tessellated triangle normals).
  2. **D2 — Dual-Camera Normal-to-Sketch Orthographic Viewport & Pooled SVG Overlay (`M2.3a`–`M2.3b`):**
     - Pair `CadViewport`'s `PerspectiveCamera` with a dedicated `OrthographicCamera` (`camera.up = frame.yAxis`, dedicated `#sketchControls` with `enableRotate = false`, exact 3D camera restore on Exit Sketch).
     - Render active 2D sketch geometry, closed-profile fills, constraint glyphs, snap indicators, and inline dimensions via a pooled strict-TS HTML/SVG screen-space overlay with deterministic `data-testid` and `mm`-projection test hooks.
  3. **D3 — Single-Slot Latest-Wins Worker Drag Coalescer & Two-Phase Sketch Commit (`M2.3a`–`M2.3b`):**
     - Coalesce 60 FPS pointer drags in `CadWorkerClient.solveSketchPreview()` (at most 1 in-flight + 1 queued latest slot) against pure-TS `SOLVE_SKETCH_PREVIEW` in `cad.worker.ts` (zero OCCT rebuilds and zero document undo pollution during drag; atomic commit on `pointerup` / Finish Sketch).
  4. **D4 — `EvolutionData.*Indexed` Hybrid Persistent Topological Naming & M3.1 OCCT Adapter Safety Rules (`M3.1`):**
     - Standardize on collision-free `EvolutionData.*Indexed` positional arrays + adjacent-face-pair edge tags + geometric-fingerprint fallback (`TopoFaceSelector` / `TopoEdgeSelector`).
     - Enforce mandatory `TopoDS_Compound` unwrapping before solid-only operations (`fillet`, `chamfer`, `shell`, `healSolid`), `OcctError.faultyEdges` propagation, `sweepWithHistory` (`SweepMode.Fixed`, `curvilinearEquivalence: false`) as canonical sweep entry point, `checkpoint()`/`releaseSince()` restriction to read-only routines, and full `PrecisionProfile` tolerance plumbing.
  5. **D5 — `Polygon2DKernel` Backed by `clipper2-ts` (`BSL-1.0`) with Centroid-Shifted `1e6` Scaling (`M3.2` & `M4.3`):**
     - Encapsulate `clipper2-ts` strictly inside `packages/kernel/src/adapter/clipper2-polygon-kernel.ts` with local centroid shifting, `1e6` (`1 nm`) scaling, and the mandatory 15-minute M3.2 install/precision spike (with `clipper2-wasm` pre-approved as zero-refactor fallback if the `2000 mm` cross-product test fails).

---

## Summary of Remaining `Unverified` Items (Explicitly Registered Spikes)

1. **`M2.3a` Kernel Test #1 (`meshShape` `faceGroups` ordering & hash bound):** Confirm whether `occt-wasm@5.18.1` `meshShape()` emits face groups in exact 0-based `TopExp::MapShapes('face')` order and what `hashUpperBound` it uses for `faceGroups[g * 3 + 2]` when degenerate faces exist.
2. **`M3.1` Kernel Test #1 (`shell` outward sign & `circularPattern` `angle` semantics):** Verify in Vitest whether `occt.shell(..., -thickness, ...)` offsets outward cleanly, and whether `occt.circularPattern(..., angle, count)` interprets `angle` as per-step vs. total sweep in radians.
3. **`M3.2` 15-Minute Install Spike (`clipper2-ts` runtime verification):** Verify `clipper2-ts` ESM/Worker bundling, strict-TS adapter compilation, `minkowskiDiff` export availability, internal `MAX_COORD` constant, and exactness on `2000 mm × 1500 mm` polygons at `1e6` scaling (above the `94.9 mm` non-`BigInt` cross-product threshold).
