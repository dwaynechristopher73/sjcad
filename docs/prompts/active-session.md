## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these repository files first before editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/decisions/009-live-browser-and-ci-verification.md`
4. `docs/decisions/010-sketcher-ui-and-m3-topology.md` (§5)
5. `docs/handoffs/sessions/2026-11-23-m3-1b.md`
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `M3.1c-1` (Part 1 of 2 for `M3.1c` Workbench UI)
- **Target Git Branch:** `feat/m3-1c-1-topology-picking-and-dressing-ui` (create from current green `main` after PR #5 `fd724f5` + planning docs commit)
- **Slice Classification:** `UI-touching` (requires ADR 009 Layer 1 headless gate, Layer 2 live visual browser playtest, and Layer 3 `gh` preflight)
- **Active Precision Profile(s) Tested:** `machining` (primary interactive solid-dressing workflow) + unit display conversion (`mm` / `µm` / `in`)

## Goal
Based on the repository context, ADRs, and session reports above, implement interactive **3D Edge & Multi-Face Topology Picking**, structured **`TopologyOperationError` diagnostics**, **`.ribbon-panel` narrow-width scroll polish**, and full create/edit **Solid Dressing & Boolean PropertyManagers (`Fillet`, `Chamfer`, `Shell`, `Boolean`)** end-to-end with deterministic undo/redo, strict headless kernel isolation, and zero test regressions.

## Exact Scope & File Plan

### 1. `packages/kernel` (100% Headless — Zero DOM / Three.js, Minimal Additive Opt-In Seam)
Why: `EdgeDescriptor` currently exposes `midPoint`, `tangent`, and `length` without curve polyline samples, which cannot accurately render or raycast curved B-Rep edges (circles, arcs, fillet blends) in 3D. Making sampling opt-in preserves zero rebuild overhead during internal `DocumentSession` evaluations.
- `packages/kernel/src/topology/topology-naming.ts`
  - Add optional `readonly samplePoints?: readonly Vec3[] | undefined` to `EdgeDescriptor` (`RawEdgeDescriptor` inherits via `Omit<EdgeDescriptor, 'topoTag'>`).
- `packages/kernel/src/port/brep-kernel.ts`
  - Add `export interface EdgeDescriptorOptions { readonly includeSamples?: boolean | undefined; }`.
  - Extend `BRepKernel.getEdgeDescriptors(shapeId: ShapeId, options?: EdgeDescriptorOptions): readonly RawEdgeDescriptor[]`.
- `packages/kernel/src/adapter/occt-wasm-kernel.ts`
  - Update `getEdgeDescriptors(shapeId, options)` inside its existing read-only `checkpoint()`/`releaseSince(mark)` block: when `options?.includeSamples === true` and `length > 1e-12`, sample `[first, last]` into `samplePoints` (2 endpoints for `curveKind === 'line'`, 17 uniformly parameterized points `0..16` for non-line curves, respecting `shapeOrientation(edge) === 'reversed'` so point order matches edge tangent). Keep default (`includeSamples !== true`) identical with `samplePoints` omitted.
- `packages/kernel/src/document/document-session.ts`
  - Extend `getFeatureEdges(featureId: FeatureId, options?: EdgeDescriptorOptions): readonly EdgeDescriptor[]` forwarding `options` to `this.#kernel.getEdgeDescriptors(cached.shapeId, options)`.
- `packages/kernel/src/index.ts`
  - Export `type EdgeDescriptorOptions`.

### 2. `packages/app/src/worker` (Topology Inspection RPCs & Structured Error Propagation)
Why: `cad.worker.ts` currently collapses all errors to plain strings, dropping `TopologyOperationError.code`, `faultyEdgeIndices`, and `faultyEdgeTags`. Preserving structured error metadata enables targeted `FAULTY_EDGES` highlighting and diagnostic badges in the PropertyManager.
- `packages/app/src/worker/protocol.ts`
  - Add `INSPECT_EDGES` (`{ id, type: 'INSPECT_EDGES', featureId }`) -> `EDGES_INSPECTED` (`{ id, ok: true, type: 'EDGES_INSPECTED', featureId, edges: readonly EdgeDescriptor[] }`).
  - Add `INSPECT_FACES` (`{ id, type: 'INSPECT_FACES', featureId }`) -> `FACES_INSPECTED` (`{ id, ok: true, type: 'FACES_INSPECTED', featureId, faces: readonly FaceDescriptor[] }`).
  - Add `WorkerTopologyErrorDetails` (`code: TopologyErrorCode`, optional `faultyEdgeIndices`, `faultyEdgeTags`, `featureId`) and optional `topologyError?: WorkerTopologyErrorDetails | undefined` on `WorkerErrorResponse`.
- `packages/app/src/worker/cad.worker.ts`
  - Handle `INSPECT_EDGES` via `requireSession().getFeatureEdges(request.featureId, { includeSamples: true })` and `INSPECT_FACES` via `requireSession().getFeatureFaces(request.featureId)`.
  - In `handleRequest` `catch`, detect `error instanceof TopologyOperationError` and attach `topologyError` to `WorkerErrorResponse`.
- `packages/app/src/worker/cad-client.ts`
  - Add `export class CadWorkerError extends Error` carrying `readonly topologyError?: WorkerTopologyErrorDetails | undefined`.
  - Reject pending requests with `CadWorkerError` when `response.topologyError` is present.
  - Add `inspectEdges(featureId: FeatureId): Promise<readonly EdgeDescriptor[]>` and `inspectFaces(featureId: FeatureId): Promise<readonly FaceDescriptor[]>`.

### 3. `packages/app/src/viewport` (3D Edge & Multi-Face Picking + Read-Only 3D Projection Helper)
Why: Extracting topology picking into a dedicated module keeps `viewport.ts` maintainable and gives `M3.1c-2` direct reuse for DatumPlane `normalToEdgeAtParam`, DatumAxis `cylinderFaceAxis`, and Sweep `solidEdges`.
- **New:** `packages/app/src/viewport/topology-picker.ts`
  - Encapsulate 3D edge overlay rendering & screen-space polyline hit-testing (`EdgeDescriptor[]`, filtering out degenerate/seam edges `edge.isSeam || edge.length <= 1e-6`), hover highlight (`#38bdf8`), multi-selected edges highlight (`#fbbf24`), and faulty-edge diagnostic highlight (`#f87171`) with clean GPU geometry/material disposal.
  - Encapsulate multi-face selection highlight mesh (pooled index buffer over a body's `position`/`normal` attributes using `faceGroups` slices) alongside single-face hover highlight (`#38bdf8`) so Shell (`facesToRemove`) and Chamfer (`referenceFace`) show crisp selected faces (`#fbbf24`).
  - Provide pure helper builders `edgeDescriptorToSelector(edge: EdgeDescriptor): TopoEdgeSelector` and `faceDescriptorToSelector(face: FaceDescriptor): TopoFaceSelector`.
- `packages/app/src/viewport/viewport.ts`
  - Add `TopologyPickMode` configuration (`'edge'` for Fillet/Chamfer, `'face'` for Shell multi-face or Chamfer single reference face) wired cleanly into `#onPointerMove`, `#onPointerUp`, `#onPointerLeave` without interfering with active Sketch Mode or Sketch Plane Pick Mode.
  - Cache `INSPECT_EDGES` and `INSPECT_FACES` per `(featureId, #evaluationRevision)` with `.catch` promise eviction (matching `#planarFacesPromises`).
  - Support `setFaultyEdgeHighlights(featureId: FeatureId | null, faultyEdgeIndices: readonly number[])` so failed Fillet/Chamfer attempts visibly highlight offending edges in red until the draft changes or PropertyManager closes.
  - Expose a strictly read-only `projectWorldToScreen(point: Vec3): { readonly clientX: number; readonly clientY: number } | null` method and mount read-only `window.__sjcadProject3D` (cleaned up on `dispose()`) so Playwright E2E drives genuine mouse clicks on exact 3D edge midpoints and face centroids without brittle pixel guesses.

### 4. `packages/app/src/ui`, `packages/app/src/main.ts`, `packages/app/src/styles.css` (SOLID → MODIFY Ribbon & 4 PropertyManagers)
- **New:** `packages/app/src/ui/m3-dressing-drafts.ts`
  - Define immutable draft types (`FilletDraft`, `ChamferDraft`, `ShellDraft`, `BooleanDraft`), default draft constructors (`computeDefaultFilletDraft`, `computeDefaultChamferDraft`, `computeDefaultShellDraft`, `computeDefaultBooleanDraft`), `createDressingDraftFromFeature`, and `validateDressingDraft` (converting display units `mm`/`µm`/`in` via `toCanonicalMm`, converting Chamfer `distanceAngle` degrees to radians strictly in `(0, 90)`, validating non-empty target/edges/tools, allowing 0 `facesToRemove` on Shell for closed-hollow shells).
- `packages/app/src/ui/state.ts`
  - Extend `FeatureDraft` union with `FilletDraft | ChamferDraft | ShellDraft | BooleanDraft`, delegate validation and `createDraftFromFeature` cleanly to `m3-dressing-drafts.ts`, and preserve `errorCode?: TopologyErrorCode | null` on `LeftPanelMode` (`property-manager` variant).
  - Add `listActiveSolidFeatures(evaluation, beforeFeatureId)` helper (excluding `sketch`, `datumPlane`, `datumAxis`, and preferring non-consumed solids with meshes as default targets while still allowing upstream targets during edit).
- `packages/app/src/ui/ribbon.ts`
  - Add **`MODIFY`** group to `SOLID` ribbon (using existing icons in `dom.ts`: `'fillet'`, `'chamfer'`, `'shell'`, `'boolean'`) with exact `data-testid`s:
    - `create-fillet-btn`, `create-chamfer-btn`, `create-shell-btn`, `create-boolean-btn`
  - Disable all 4 buttons when not ready or while Sketch Mode is active.
- `packages/app/src/ui/property-manager.ts`
  - Render `data-error-code` on `pm-error` when a structured `TopologyErrorCode` (`MISSING_TOPOLOGY_REF`, `FAULTY_EDGES`, `INVALID_SOLID_OPERATION`) is present.
  - Build and sync PropertyManager UI for all 4 features (create + Feature Tree/Timeline edit re-entry):
    - **Fillet (`data-kind="fillet"`):** target solid select (`pm-fillet-target-select`), 3D edge pick status + selected edge chips list (`pm-fillet-edge-list`, `pm-edge-chip-*`, clear/remove), radius mode (`constant` / `variable`, `pm-fillet-radius-mode`), constant radius (`pm-fillet-radius`) or start/end radii (`pm-fillet-radius-start`, `pm-fillet-radius-end`), display-unit aware.
    - **Chamfer (`data-kind="chamfer"`):** target solid select (`pm-chamfer-target-select`), selected edge chips (`pm-chamfer-edge-list`), mode select (`pm-chamfer-mode`: `symmetric` / `twoDistance` / `distanceAngle`), distance inputs (`pm-chamfer-distance`, `pm-chamfer-distance2`), angle in degrees (`pm-chamfer-angle`), optional 3D reference face pick toggle & chip (`pm-chamfer-pick-ref-face-btn`, `pm-chamfer-ref-face`) for asymmetric modes.
    - **Shell (`data-kind="shell"`):** target solid select (`pm-shell-target-select`), 3D multi-face selection chips (`pm-shell-face-list`, `pm-face-chip-*`, supporting 0 faces for closed hollow), wall thickness (`pm-shell-thickness`), direction (`pm-shell-direction`: `inward` / `outward`), corner join (`pm-shell-join-type`: `intersection` / `arc`).
    - **Boolean (`data-kind="boolean"`):** operation select (`pm-boolean-operation`: `union` / `subtract` / `intersect`), base body select (`pm-boolean-base-select`), multi-select tool body checkboxes/chips (`pm-boolean-tool-list`, `pm-boolean-tool-*`), keep tools checkbox (`pm-boolean-keep-tools`).
  - Handle consumed-parent edit cleanly: when editing an existing Fillet/Chamfer/Shell whose upstream target solid was consumed by the active feature, keep existing edge/face chips editable/removable and still display the target body's inspected edge overlay (`INSPECT_EDGES(targetFeatureId)`) in 3D so users can adjust parameters or modify selections without errors.
- `packages/app/src/main.ts`
  - Wire the 4 ribbon callbacks, viewport `TopologyPickMode` lifecycle (activating edge pick on Fillet/Chamfer, face pick on Shell and Chamfer ref-face toggle, clearing pick mode & faulty-edge highlights on confirm/cancel/draft change), and `CadWorkerError.topologyError` handling in `runWorkerEvaluation`.
  - Keep `feature-tree.ts` / `timeline.ts` edit re-entry working seamlessly for Fillet, Chamfer, Shell, and Boolean.
- `packages/app/src/styles.css`
  - Apply narrow-width `.ribbon-panel` responsiveness polish (`overflow-x: auto; overflow-y: hidden; scrollbar-width: thin;`) with `.ribbon-group { flex-shrink: 0; }` so expanded `SOLID` ribbon panels never clip or overflow on 1024px–1280px viewports.
  - Style topology selection chips (`pm-edge-chip`, `pm-face-chip`), pick-mode status badge, and structured `pm-error[data-error-code]` highlight cleanly in the existing dark workbench theme.

### 5. Verification Tests
- **Vitest (`packages/kernel`):**
  - Add a focused test in `packages/kernel/tests/solid-dressing.test.ts` (or `packages/kernel/tests/topology-naming.test.ts`) verifying `getFeatureEdges(id, { includeSamples: true })` returns 2-point `samplePoints` on Box straight edges, 17-point `samplePoints` on Cylinder circular edges & Filleted arc/blend edges, respects edge orientation/length, leaves `samplePoints === undefined` when `includeSamples` is omitted, and exits with `getActiveShapeCount() === 0`.
- **Playwright (`packages/app/e2e/solid-dressing.spec.ts` — New Golden E2E):**
  - Starting from default `Box 1` (`20×30×40`, `24000.00 mm³`):
    1. Open `Fillet`, project a top edge midpoint (`[10, 0, 40]`) via read-only `window.__sjcadProject3D`, move & click on canvas to pick the edge in 3D, assert edge chip added, set radius `2` mm, confirm OK -> verify `Fillet 1` in tree & timeline, exact volume `24000 - (4 - π) * 20 ≈ 23982.83 mm³`, and `Ctrl+Z` / `Ctrl+Y` deterministic undo/redo.
    2. Test `FAULTY_EDGES` / error recovery: edit `Fillet 1` to an impossible radius (`50` mm), click OK -> verify `pm-error` is visible with a non-empty `data-error-code` (`FAULTY_EDGES` or `INVALID_SOLID_OPERATION`), PropertyManager remains open, cancelling leaves `Fillet 1` intact at its valid volume, and zero unhandled page errors occur.
    3. Open `Chamfer`, pick an unfilleted edge (e.g. `[10, 30, 40]`) via `__sjcadProject3D` + mouse click, apply `2` mm symmetric chamfer -> verify exact volume reduction (`-0.5 * 2 * 2 * 20 = -40 mm³`), then edit Chamfer in Feature Tree to `1.5` mm -> verify live rebuild.
    4. Open `Shell`, pick the top face (`[10, 15, 40]`) via `__sjcadProject3D` + mouse click, apply `2` mm inward shell -> verify hollowed volume drops substantially and matches analytical shell bounds.
    5. Create a second overlapping primitive (`Cylinder` or `Box`), open `Boolean`, run `subtract` or `union` -> verify resulting solid feature & exact volume, undo/redo cleanly, and export valid ISO-10303-21 STEP (`AP242`).
    6. Assert narrow-width (`1024px`) `.ribbon-panel` does not overflow the document viewport, `webgl-status === 'OK (0)'`, and `consoleErrors === []`, `pageErrors === []`.

## Non-Goals (Anti-Scope-Drift)
- Do **not** implement `M3.1c-2` UI (`DatumPlane`, `DatumAxis`, 3D datum renderer, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, `Sweep` ribbon buttons or PropertyManagers) — leave clean `createDraftFromFeature` `null` returns for those 7 kinds until `M3.1c-2`.
- Do **not** modify `sweepShape` or fold in the 2 deferred `M3.1b` sweep polish notes (those stay deferred to `M3.1c-2` / `M4.1`).
- Do **not** refactor `SketchOverlayLayer`, `SketchSessionController`, or Milestone 0/1/2 modules outside the listed seams.
- Do **not** add external npm dependencies, weaken numeric tolerances, or skip any test.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–62% context**.
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding new features immediately, ensure the branch compiles cleanly (`npm run typecheck`), commit WIP as `wip(m3.1c-1): checkpoint`, write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1c-1.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and exit cleanly for `@planner`.

## Execution & Verification Protocol
1. Create and switch to branch `feat/m3-1c-1-topology-picking-and-dressing-ui` from current `main`.
2. Implement in tight vertical increments (`kernel` `samplePoints` + Vitest -> `worker` RPCs & error details -> `viewport/topology-picker.ts` & `viewport.ts` -> `m3-dressing-drafts.ts` + ribbon + PropertyManager + `main.ts` + CSS -> `solid-dressing.spec.ts`), running `npm run typecheck` and `npm run test:unit` as you go.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `test:unit`, `build`, headless `test:e2e`) and confirm 100% pass with zero skipped tests, zero weakened tolerances, and zero console/page/WebGL errors.
4. **Layer 2 (Mandatory Live Visual Browser Playtest — UI-Touching Slice):**
   - Start `npm run preview --workspace=@sjcad/app` in the background (`http://127.0.0.1:4173`).
   - Invoke Antigravity's `browser` subagent (`/browser`) with a visible cursor to playtest: (a) 3D edge hover/pick + Fillet creation, (b) invalid radius `FAULTY_EDGES` error alert + red edge highlight + recovery, (c) Chamfer & 3D top-face pick Shell, (d) Boolean operation + undo/redo, and (e) narrow viewport `.ribbon-panel` horizontal scroll without clipping. Capture host-verified `BROWSER_HOST_FACTS` screenshot evidence and verify 0 console/page/WebGL errors.
   - Stop the preview server cleanly.
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` (or record exact host preflight status honestly). Do **not** push or merge unless explicitly requested; leave the verified branch ready for Coordinator PR/CI/merge.
6. Invoke `@verifier` to independently audit `git diff`, headless kernel isolation, undo/redo coverage, handle-leak assertions, and Layer 1–3 evidence.
7. Commit verified changes on `feat/m3-1c-1-topology-picking-and-dressing-ui`, update `docs/handoffs/CURRENT-STATE.md` to reflect `M3.1c-1` ready for PR/CI/merge, and write `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1c-1.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Accuracy):** `npm run verify` passes 100% headless (`5/5` tsconfigs, all Vitest suites including new `samplePoints` polyline & `getActiveShapeCount() === 0` assertions, Vite production build, and all Playwright E2E specs including `solid-dressing.spec.ts` covering 3D edge/face picking, Fillet, `FAULTY_EDGES` diagnostic & rollback, Chamfer, Shell, Boolean, undo/redo, edit re-entry, and STEP AP242 with 0 console/page/WebGL errors).
- **Check 2 (Layer 2 & Boundary Guard):** Host-verified `browser` subagent live visual playtest passes on `http://127.0.0.1:4173` with `BROWSER_HOST_FACTS` screenshot proof and 0 console/page/WebGL errors; `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, deterministic undo/redo for all 4 dressing/boolean commands, and zero `M3.1c-2` scope drift.
- **Check 3 (Layer 3 Honesty & Handoff Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1c-1.md`, records verified Layer 3 `gh` preflight status without fabricating CI passes, and documents any edge cases or follow-ups transparently.
