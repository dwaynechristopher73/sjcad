# ADR 003: Hybrid Workbench UI, Z-Up Coordinate Convention & Multi-Primitive Feature Tree

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Milestone 1 — Fusion 360 + SolidWorks Hybrid Workbench, Interactive Viewport & Multi-Primitive Feature Tree
- **Depends On:**
  - [ADR 001: WASM B-Rep CAD Kernel Selection](./001-kernel-selection.md)
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)

## Context

Milestone 1 transitions SJ Cad from the Milestone 0 tracer-bullet viewport into an interactive parametric 3D CAD workbench combining the best workflows of **Fusion 360** (tabbed Ribbon toolbar, bottom Parametric Timeline) and **SolidWorks** (left docked FeatureManager Design Tree that transitions into a PropertyManager panel when creating or editing features).

To keep `packages/kernel` 100% headless while delivering a responsive, high-contrast 3D CAD experience in `packages/app`, Milestone 1 must lock five architectural decisions before implementation:

1. Frontend UI implementation strategy for `packages/app`.
2. Coordinate system alignment between Open CASCADE (`occt-wasm`) and Three.js.
3. Multi-primitive feature tree schema and deterministic undo/redo boundary (document state vs. UI selection state).
4. PropertyManager draft/preview vs. atomic commit semantics.
5. STEP export behavior for single active solids and multi-body documents.

## Decisions

### 1. UI Stack: Modular Strict TypeScript DOM Components + CSS Design Tokens
- Continue with **zero frontend UI framework dependencies** in Milestone 1, structuring `packages/app/src/ui/` as focused, strict TypeScript DOM component modules (`ribbon.ts`, `feature-tree.ts`, `property-manager.ts`, `timeline.ts`, `view-cube.ts`, `viewport-controls.ts`) driven by a unidirectional `WorkbenchState` store (`state.ts`) and dark CAD CSS custom properties (`styles.css`).
- **Rationale:**
  - Zero extra build/JSX/TSX complexity across the five strict workspace `tsconfig` files (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`).
  - Minimal bundle size and synchronous, deterministic DOM updates for fast, flake-free Playwright E2E verification.
  - Preserves a clean component/callback seam so Preact or React can be introduced incrementally in Milestone 2+ if the 2D sketcher or CAM inspector requires heavier reactive state trees.

### 2. Unified Right-Handed Z-Up Coordinate Convention (OCCT + Three.js)
- Adopt standard mechanical CAD **Z-up right-handed coordinates** across both `packages/kernel` and `packages/app`:
  - **`+X`:** Right (red axis)
  - **`+Y`:** Depth / Back (green axis; `-Y` faces the viewer in the Front view)
  - **`+Z`:** Up / Height (blue axis)
- **Origin Planes:**
  - **Top Plane:** `XY` (`z = 0`)
  - **Front Plane:** `XZ` (`y = 0`)
  - **Right Plane:** `YZ` (`x = 0`)
- **Primitive Axis Semantics:**
  - `BoxParams`: `{ width (X), depth (Y), height (Z), origin?: Vec3 }` mapped to `occt.makeBox(width, depth, height)` translated by `origin`. Aligning `height` to `+Z` keeps Box consistent with Cylinder's native OCCT `+Z` extrusion axis.
  - `CylinderParams`: `{ radius, height (+Z), origin?: Vec3 }` mapped to `occt.makeCylinder(radius, height)` translated by `origin` (base center at `origin`, spanning `z ∈ [oz, oz + height]`).
  - `SphereParams`: `{ radius, origin?: Vec3 }` mapped to `occt.makeSphere(radius)` translated by `origin` (center at `origin`).
- **Three.js Viewport Alignment:**
  - Configure `camera.up.set(0, 0, 1)` **before** constructing `OrbitControls` so orbiting rotates cleanly around `+Z`.
  - Orient the ground reference grid onto the `XY` plane (`z = 0`).
  - **ViewCube Presets (Z-Up):**
    - `front`: `(0, -d, 0)` | `back`: `(0, +d, 0)` | `right`: `(+d, 0, 0)` | `left`: `(-d, 0, 0)`
    - `top`: `(0, -1e-4 * d, +d)` | `bottom`: `(0, +1e-4 * d, -d)` (small Y offset avoids `OrbitControls` polar singularity while keeping `+X` screen-right and `+Y` screen-up)
    - `iso`: `normalize(1, -1, 0.85) * d` (simultaneously reveals Front `-Y`, Right `+X`, and Top `+Z`).

### 3. Multi-Primitive Feature Tree & Deterministic History Seam
- `packages/kernel` owns an ordered `FeatureNode[]` list inside `DocumentState` (`name`, `features`, `nextFeatureSequence`).
- Every document mutation executes through serializable `DocumentCommand` messages in `DocumentSession`:
  - `ADD_FEATURE`
  - `UPDATE_FEATURE`
  - `DELETE_FEATURE`
  - `TOGGLE_FEATURE_VISIBILITY`
- **Selection is UI State, Not Undo History:** Selecting a body or origin plane updates `WorkbenchState` in `packages/app` without polluting the kernel undo/redo stack. After `ADD_FEATURE`, the UI auto-selects `evaluation.lastAddedFeatureId`; after `DELETE_FEATURE` / `UNDO` / `REDO`, the UI preserves the selection if the feature still exists or falls back to the last feature.
- **Handle Caching & Leak Prevention:** `DocumentSession` caches evaluated B-Rep `ShapeId`s per `FeatureId` keyed by a deterministic parameter signature, automatically calling `kernel.releaseShape()` whenever a feature is edited, removed, undone, redone, or disposed. Hidden features retain their analytical metadata (`volume`, `boundingBox`) while returning `mesh: null` to avoid wasted tessellation and Worker transfer overhead.

### 4. PropertyManager Draft / Preview vs. Atomic Commit
- Clicking **Create Box / Cylinder / Sphere** or **Edit** transitions the left panel from the SolidWorks-style **FeatureManager Design Tree** into a **PropertyManager** form with numeric millimeter inputs and **OK** / **Cancel** actions (`Enter` confirms, `Escape` cancels).
- Editing inputs mutates only local UI draft state and drives a lightweight Three.js wireframe ghost preview in the viewport with zero Web Worker traffic and zero undo-stack entries.
- Confirming **OK** validates inputs and dispatches a single atomic `ADD_FEATURE` or `UPDATE_FEATURE` command to the Worker; clicking **Cancel** discards the draft and clears the ghost preview without mutating the document.

### 5. STEP Export Semantics (Single Active Solid & Multi-Body Compound)
- `DocumentSession.exportStep({ featureId?, schema? })` supports both single-body and multi-body exports:
  - When `featureId` is specified, exports that exact B-Rep solid.
  - When `featureId` is omitted (default), collects all currently **visible** solids:
    - `0` visible solids: throws a clear domain error (`No visible solid features to export`).
    - `1` visible solid: exports that solid directly.
    - `>= 2` visible solids: builds a temporary OCCT compound (`kernel.makeCompound(visibleShapeIds)`), exports ISO-10303-21 STEP (`AP214` default, `AP203`/`AP242` selectable), and immediately releases the temporary compound handle in `finally`.

## Consequences

- **Positive:** Native Z-up alignment eliminates awkward coordinate conversions between OCCT B-Rep coordinates and Three.js rendering; keeping UI framework-free preserves fast typechecks, minimal bundle footprint, and crisp Playwright determinism; handle caching prevents WASM memory leaks during interactive undo/redo.
- **Trade-offs:** Changing Milestone 0's `BoxParams` axis order from `(width, height, depth)` to Z-up `(width, depth, height)` updates the Milestone 0 box bounding box Y/Z labels (`20 × 30 × 40 mm` remains `24,000 mm³` with `width=20, depth=30, height=40`), which is cleaner for all future M2+ sketch extrusion along `+Z`.
