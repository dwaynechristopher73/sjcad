# Active Builder Prompt — `M3.1c-2` (Verified Base `main` `f0d7739`)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad** (running in **continuous Swarm mode**: Coordinator + parallel disjoint-file `builder-*` workers in `workspace: "share"` worktrees + `verifier`).
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/010-sketcher-ui-and-m3-topology.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
4. Relevant Handoffs: `docs/handoffs/sessions/2026-11-23-m3-1b.md`, `docs/handoffs/sessions/2026-11-23-m3-1c-1.md`, `docs/handoffs/sessions/2026-11-23-infra-persist-1.md`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `M3.1c-2` (completes Milestone 3.1 workbench UI coverage for all `M3.1b` kernel features)
- **Target Git Branch:** `feat/m3-1c-2-datums-patterns-loft-sweep-ui` (create from green `main` `f0d7739`)
- **Slice Classification:** `UI-touching` (requires ADR `009` Layer 1 headless `npm run verify`, Layer 2 live visual `browser` subagent playtest with host-verified `BROWSER_HOST_FACTS`, and Layer 3 GitHub Actions CI merge)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `011` Metric Exit Gates:** `K-11`, `E-05`, `P-13`, `P-18` (Brotli `q=11` `<= 0.500 MB` App JS — currently `0.242 MB` with `258 KB` headroom)

## Goal
Expose the full `M3.1b` parametric feature set (`DatumPlane`, `DatumAxis`, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, `Sweep`) end-to-end in the SJ Cad 3D viewport and workbench UI: render interactive 3D translucent Datum Planes and infinite-style Datum Axes, wire **Sketch-on-DatumPlane** and **Revolve-on-DatumAxis**, add `SOLID -> CONSTRUCT / PATTERN / SWEEP & LOFT` ribbon controls and create/edit PropertyManagers reusing `M3.1c-1`'s `TopologyPickerController`, fold in the two deferred `M3.1b` `sweepShape` kernel polish items, and verify everything via golden Playwright E2E (`datums-patterns-loft-sweep.spec.ts`) and ADR `009` Layer 2 live visual browser QA.

## Exact Scope & File Plan (Disjoint Ownership Ready for Parallel Swarm)

### 1. Minor Kernel Hardening (Folded from `M3.1b` Verifier Notes — Optional Disjoint Worker or Quick Pre-Step)
- `packages/kernel/src/adapter/occt-wasm-kernel.ts` & `packages/kernel/tests/loft-and-sweep.test.ts`:
  - Normalize `OcctError` thrown inside `sweepShape` into structured `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` (matching `filletShape`/`chamferShape`/`shellShape` discipline) without weakening any tolerances or leaking WASM handles.
  - Plumb `booleanSimplifyAngularTolRad` through holed-profile sweep boolean subtraction so profile-specific angular tolerances are honored consistently.
  - Keep `packages/kernel` 100% headless (`boundaries.test.ts` clean) and `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.

### 2. 3D Datum Visualization & Picking (`packages/app/src/viewport/`)
- `packages/app/src/viewport/datum-renderer.ts` (new):
  - Render active, visible, non-suppressed, non-rolled-back `EvaluatedFeature` nodes of kind `'datumPlane'` and `'datumAxis'` using Three.js:
    - **DatumPlane:** Translucent tinted quad (`#38bdf8` / `#22d3ee` default, `#fbbf24` when selected or hovered in pick mode) with crisp border outline, subtle axis indicator, and clean auto-scaling relative to scene bounds (minimum `60 × 60 mm`).
    - **DatumAxis:** Crisp dashed/solid directional line with arrowhead cones extending cleanly across scene bounds (minimum `80 mm` span), highlighted when selected/hovered.
  - Support raycast hit-testing for:
    - Clicking a DatumPlane in **Sketch Plane Pick Mode** (`SketchPlaneRef = { kind: 'datumPlane', datumFeatureId }`) and in **Mirror** plane selection.
    - Clicking a DatumAxis or DatumPlane in normal 3D mode to select the feature in FeatureManager & Timeline.
  - Cleanly dispose all GPU geometries/materials on update & `dispose()` with `0` WebGL errors.
- `packages/app/src/viewport/viewport.ts`:
  - Integrate `DatumRenderer` inside `setEvaluation()` (ignoring suppressed/rolled-back datums where `frame === null` or `axis === null`).
  - Extend Plane Pick Mode so hovering/clicking a 3D `DatumPlane` (or clicking it in the FeatureManager tree during Plane Pick Mode) enters the 2D Sketcher on that `DatumPlane` frame!
  - Reuse `M3.1c-1`'s `TopologyPickerController` for 3D edge picking (`DatumPlane` `normalToEdgeAtParam`, `Sweep` `solidEdges` spine) and 3D face picking (`DatumPlane` `offset` planar face, `DatumAxis` `cylinderFace`).

### 3. Ribbon, Immutable Drafts & PropertyManagers (`packages/app/src/ui/` & `packages/app/src/main.ts`)
- `packages/app/src/ui/m3-construct-drafts.ts` (new, modular companion to `m3-dressing-drafts.ts`):
  - Immutable draft types, default draft builders, `createConstructDraftFromFeature()`, and `validateConstructDraft()` (display-unit aware via `toCanonicalMm`/`fromCanonicalMm`) for all 7 `M3.1b` kinds:
    - **`DatumPlaneDraft`:** `offset` (origin plane, planar face, or upstream DatumPlane + signed offset), `threePoints` (3 finite 3D points), `midPlane` (2 planar refs), `normalToEdgeAtParam` (solid edge selector + normalized `t` in `[0, 1]`).
    - **`DatumAxisDraft`:** `twoPoints`, `cylinderFace` (3D picked cylindrical face selector), `planeIntersection` (2 planar refs).
    - **`MirrorDraft`:** target active solid + mirror plane (`originPlane` / `datumPlane` / `planarFace`), `keepOriginal`, `operation` (`new` | `join`).
    - **`LinearPatternDraft`:** target active solid + `direction1` (`X`/`Y`/`Z` preset or custom Vec3), `spacing1`, `count1`, optional 2nd axis (`direction2`, `spacing2`, `count2`), `mode` (`bodies` | `join`), `includeSeed`.
    - **`CircularPatternDraft`:** target active solid + axis (`datumAxis` feature selector OR explicit 3D origin/direction preset `Z`/`X`/`Y`), `count`, `spacing` (`equalFullCircle` | `totalSpan` deg->rad | `stepAngle` deg->rad), `mode` (`bodies` | `join`), `includeSeed`.
    - **`LoftDraft`:** ordered list of `>= 2` sketch section refs (`sketchFeatureId` + optional `profileId`), `ruled`, `isSolid`, `operation`, targets.
    - **`SweepDraft`:** profile sketch (+ optional `profileId`), spine (`sketchEntities` from another sketch OR 3D-picked `solidEdges`), `mode` (`fixed` | `frenet` | `fixedUp` | `parallel`), `transitionMode`, optional `law` (`constant` | `linear` | `sCurve`), `operation`, targets.
- `packages/app/src/ui/state.ts`:
  - Extend `FeatureDraft` union with all 7 construct/pattern/loft/sweep drafts, wire `createDraftFromFeature()` and `validateDraft()` cleanly, extend `RevolveAxisChoice` to include `datumAxis:<featureId>` so **Revolve-on-DatumAxis** works cleanly in the Revolve PropertyManager, and filter out suppressed/rolled-back features in all datum/sketch/solid selectors!
- `packages/app/src/ui/ribbon.ts`, `property-manager.ts`, `feature-tree.ts`, `dom.ts`, `main.ts`, `styles.css`:
  - Add `SOLID` ribbon controls (keeping `.ribbon-panel` narrow-width horizontal scroll clean):
    - **CONSTRUCT:** `Datum Plane` (`create-datum-plane-btn`), `Datum Axis` (`create-datum-axis-btn`)
    - **PATTERN & MIRROR:** `Mirror` (`create-mirror-btn`), `Linear Pattern` (`create-linear-pattern-btn`), `Circular Pattern` (`create-circular-pattern-btn`)
    - **SWEEP & LOFT:** `Loft` (`create-loft-btn`), `Sweep` (`create-sweep-btn`)
  - Render full create/edit PropertyManagers for all 7 kinds with clear `data-testid`s, unit-converted labels, structured `pm-error[data-error-code]` handling (zero `console.error` on expected validation/topology errors), and FeatureManager support for clicking an active `DatumPlane` row to pick it during Sketch Plane Pick Mode.
  - Ensure all 7 new feature kinds integrate seamlessly with `INFRA-PERSIST-1` (Save/Open `.sjcad.json`, autosave recovery, suppress/unsuppress, and timeline rollback).

### 4. Golden Playwright E2E (`packages/app/e2e/datums-patterns-loft-sweep.spec.ts`)
- Create `packages/app/e2e/datums-patterns-loft-sweep.spec.ts` exercising:
  1. Create offset `DatumPlane` (`z = 50 mm` above Top Plane) -> start a **Sketch on DatumPlane** (picking the datum plane) -> draw rectangle -> finish -> **Loft** between Top-plane sketch and DatumPlane sketch (verify volume & valid solid).
  2. Create `DatumAxis` -> **Revolve on DatumAxis** + **CircularPattern** around `DatumAxis` (verify exact volume multiplication & `Undo`/`Redo`).
  3. **LinearPattern** (1D/2D) and **Mirror** across Origin/DatumPlane (verify volume & `Undo`/`Redo`).
  4. **Sweep** along a sketch path (verify solid creation, edit parameter rebuild, Save/Open `.sjcad.json` round-trip, and STEP `AP242` export).
  5. Assert `0` console errors, `0` page errors, `WebGL OK (0)`, and narrow `1024×720` ribbon scroll cleanliness.

## Non-Goals (Anti-Scope-Drift)
- Do not add `M3.4` features (guide curves / `SweepMode.Auxiliary` twist UI, hole/thread, draft, user parameters, feature reorder) or `M3.2` SVG/DXF exporters.
- Do not add new runtime npm dependencies (protect `P-18` `<= 0.500 MB` JS Brotli `q=11` budget).
- Do not modify `docs/architecture/NORTH-STAR.md`, weaken numeric tolerances, or skip any test.

## Zero-Compaction Context Budget Rule
- Target completing `M3.1c-2` within **40–65% context** using parallel disjoint-file Swarm workers (e.g., `builder-kernel-sweep-polish`, `builder-viewport-datums`, `builder-ui-construct`, `builder-e2e-construct` in `workspace: "share"` worktrees + `verifier`).
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.

## Execution & Verification Protocol
1. Create and switch to `feat/m3-1c-2-datums-patterns-loft-sweep-ui` from green `main` (`f0d7739`).
2. Implement kernel sweep hardening (if separated) + 3D datum renderer + UI drafts/ribbon/PropertyManagers + golden Playwright E2E.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, `test:unit`, `build`, `check:bundle` `P-18` Brotli `q=11`, `test:e2e` across all 7 Playwright specs) — confirm 100% pass, `0` skipped tests, `0` console/page/WebGL errors, `P-13` `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.
4. **Layer 2 (Mandatory Live Visual Browser Playtest — `UI-touching`):** Start `npm run preview --workspace=@sjcad/app` daemon (`http://127.0.0.1:4173`), run built-in `browser` subagent (`Model: "flash"`) through 3D DatumPlane/DatumAxis visualization, Sketch-on-DatumPlane, Loft, Mirror, Linear/Circular Pattern, and Sweep UI, inspect host-verified `BROWSER_HOST_FACTS` screenshot evidence, then stop the preview daemon cleanly.
5. Spawn `verifier` onto the Swarm board to independently audit `git diff main..HEAD` against ADR `009`, ADR `011`, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
6. **Layer 3 (GitHub Actions CI & Merge):** Push PR, watch `.github/workflows/ci.yml` pass, merge to `main`, update `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1c-2.md`, promote `INFRA-BENCH-2` to `docs/prompts/active-session.md`, and end with a copy-ready `## Next Chat Prompt (Copy & Paste)` per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 & Invariants):** `npm run verify` passes 100% headless (`5/5` tsconfigs, all Vitest suites, Vite build, `P-18` Brotli `q=11` `<= 0.5 MB` JS + `<= 5 MB` WASM, all Playwright specs including `datums-patterns-loft-sweep.spec.ts` and existing 6 specs untouched) with `0` skipped tests and `P-13` `0` leaked JS/WASM handles.
- **Check 2 (Layer 2 Visual QA & Boundaries):** Host-verified `browser` subagent playtest confirms 3D DatumPlane/DatumAxis rendering, Sketch-on-DatumPlane, Revolve-on-DatumAxis, Pattern/Mirror/Loft/Sweep UI, narrow-width ribbon scroll, and `0` console/page/WebGL errors; `boundaries.test.ts` passes; `0` new runtime npm dependencies.
- **Check 3 (Audit, CI & Handoff):** Independent Swarm `verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes and PR merges cleanly to `main`; `NORTH-STAR.md` remains byte-identical; session completes below 70% context with full handoff report and copy-ready next-chat prompt.
