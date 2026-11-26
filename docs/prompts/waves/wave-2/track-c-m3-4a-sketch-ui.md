# Wave 2 — Track C (`M3.4a-UI`): 3D-Edge Project, Vector Stroke Text & Advanced Sketcher Workbench UI

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, off-thread Web Worker, strict headless kernel separation)
- `docs/decisions/009-live-browser-and-ci-verification.md` & `docs/decisions/013-test-strength-gates.md` (§6 Layer 2 Scripted Hands-On Visual Verification, `Q-05`, zero `window.__*` hooks, blank-draw `PROVED_FAIL`, primary-model full-size PNG inspection)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `S-02`, `S-03`, `E-01`, `E-05`, `P-17`, `P-18`, Gap `G-01`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md`
- Verified codebase seams:
  - `packages/kernel/package.json` (`exports` map — currently `"."` only)
  - `packages/kernel/src/sketch/sketch-schema.ts` (`ExtendedSketchEntity`, `ExtendedSketchConstraint`, `ExtendedSketchData`, `SketchEllipseEntity`, `SketchSymmetricConstraint`, `SketchCollinearConstraint`, `createEllipseSketchPrimitives`)
  - `packages/kernel/src/sketch/sketch-modify.ts` (`addEllipseToSketch`, `addStraightSlotToSketch`, `addArcSlotToSketch`, `addRegularPolygonToSketch`, `offsetSketchEntities`, `trimSketchEntity`, `extendSketchEntity`, `mirrorSketchEntities`, `linearPatternSketchEntities`, `circularPatternSketchEntities`, `filletSketchCorner`, `SketchModifyError` — all already re-exported from `@sjcad/kernel`)
  - `packages/kernel/src/topology/topology-naming.ts` (`RawEdgeDescriptor`, `EdgeDescriptor` with `samplePoints`)
  - `packages/app/src/sketch/{sketch-session.ts, sketch-overlay.ts, sketch-snapping.ts}`
  - `packages/app/src/ui/{ribbon.ts, state.ts, dom.ts}` & `packages/app/src/main.ts`
  - `packages/app/src/worker/{protocol.ts, cad.worker.ts, cad-client.ts}`
  - `packages/app/handson/harness.ts` (`assertNoForbiddenHooks`, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`) & `packages/app/handson/scripts/02-sketcher-m2.handson.ts` & `docs/handson/scripts/02-sketcher-m2.md`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-2-track-c` (inside Swarm `workspace: "share"` or `../sjcad-wave-2-track-c`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/**` and `docs/handson/**` in Wave 2; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/sketch/sketch-project-text.ts` *(new file — pure headless TS, zero `occt-wasm`/DOM imports)*
  - `packages/kernel/package.json` *(sole owner: additive `"./sketch-project-text"` subpath export only; zero new deps)*
  - `packages/app/src/**`
  - `packages/kernel/tests/sketch-project-text.test.ts`
  - `packages/app/tests/**`
  - `packages/app/e2e/sketch-m3-4a.spec.ts`
  - `packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts`
  - `docs/handson/scripts/06-sketcher-m3-4a.md`
  - `docs/handson/goldens/06-sketcher-m3-4a/**`
  - `docs/handson/reports/*-wave-2-track-c-*.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-c.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 2 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/leather/src/index.ts` *(import `sketch-project-text` via `@sjcad/kernel/sketch-project-text`)*
  - `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/sketch/sketch-modify.ts`, `packages/kernel/src/sketch/profile-extractor.ts`, `packages/kernel/src/sketch/solver/**` *(frozen on `main` during Wave 2)*
  - `packages/kernel/src/document/**`, `packages/kernel/src/parameters/**`, `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, `packages/kernel/src/features/**`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/05-*/**` *(locked Ubuntu 24.04.5 LTS baselines from `f0b7e60` — must remain byte-identical)*
  - Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, complete `S-03` (`M3.4a-UI`) by implementing headless 3D-edge projection and pure-TS vector stroke/outline text in `packages/kernel/src/sketch/sketch-project-text.ts`, wiring interactive workbench UI in `packages/app` for all Wave 1 Track E advanced sketch entities/modify tools (`ellipse`, `slot`, `regularPolygon`, `offset`, `trim`, `extend`, `mirror`, `linearPattern`, `circularPattern`, `fillet`), `project`, `text`, and `symmetric`/`collinear` constraints — and certifying `E-05`, `P-18`, and ADR `013` Layer 2 `Q-05` (`06-sketcher-m3-4a` blank-draw `PROVED_FAIL` + full-size primary-model golden approval + full `01`–`06` `PASS` with `01`–`05` goldens untouched).

## Technical Specification

1. **Headless 3D-Edge Project & Vector Stroke/Outline Text (`packages/kernel/src/sketch/sketch-project-text.ts` — `S-03` completion):**
   - Expose via additive `"./sketch-project-text"` entry in `packages/kernel/package.json` (`types` & `import` -> `./src/sketch/sketch-project-text.ts`). Keep 100% pure TypeScript (zero DOM, Three.js, `occt-wasm`, or new npm dependencies; `boundaries.test.ts` must stay `5/5` PASS).
   - **`projectEdgesToSketch(sketch, frame, edges, options)`:**
     - Accept `RawEdgeDescriptor[]` (or `EdgeDescriptor[]` with `startPoint`, `endPoint`, `curveType`, `samplePoints`) and project orthogonally into the sketch's `SketchPlaneFrame` `(origin, xAxis, yAxis, normal)`.
     - Emit immutable deterministic `SketchPointEntity` + `SketchLineEntity` (for straight edges) or polyline/arc segments (for circular/curved `samplePoints`) with `fixed: true` (or `fix` constraints) and optional `construction` flag (default `false` so projected loops can form extrudable profiles).
     - Degenerate edges strictly perpendicular to the sketch plane (projected length `<= toleranceMm`) are skipped with a structured warning instead of emitting zero-length lines.
   - **`createSketchVectorText(sketch, params)`:**
     - Pure-TS compact vector glyph table covering printable ASCII (`A–Z`, `a–z`, `0–9`, space, `-`, `_`, `.`, `/`, `+`, `:`, `(`, `)`) in a normalized `[0, 1]` height box, keeping total module size `< 15 KB` raw JS to protect `P-18`.
     - Support `origin: Vec2`, `heightMm > 0`, `rotationRad`, `letterSpacingRatio`, `construction`, and `mode: 'stroke' | 'outline'` (where `'outline'` generates closed, non-self-intersecting rectangular/stroke-offset glyph contours compatible with `extractSketchProfiles` for embossed/engraved 3D text extrusion).
     - Never mutate input `SketchData`; reject empty/unsupported-only strings or non-positive `heightMm` with a typed error.

2. **Advanced Sketcher Workbench UI (`packages/app/src/**` — `S-03`, `E-05`, `P-18`, `P-17`):**
   - **Worker & Session Seam (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`, `sketch-session.ts`):**
     - Upgrade `SOLVE_SKETCH_PREVIEW` and `SketchSession` to operate on `ExtendedSketchEntity` (`ellipse`) and `ExtendedSketchConstraint` (`symmetric`, `collinear`) natively — both `createDoglegSketchSolver().solve(...)` and `extractSketchProfiles(...)` in `@sjcad/kernel` already accept `ExtendedSketchEntity` and `ExtendedSketchConstraint`.
     - **Wave 2 Disjoint Document-Commit Seam:** Because `packages/kernel/src/document/**` is owned by Track A during Wave 2 (where `SketchFeatureParams` is currently `SketchData<SketchEntity, SketchConstraint>` and `document-persistence.ts` restricts `SKETCH_ENTITY_KINDS` to `point|line|circle|arc`), implement a clean `toCommitSketchData(profile)` boundary in `SketchSession`:
       - `slot`, `regularPolygon`, `offset`, `trim`, `extend`, `linearPattern`, `circularPattern`, `fillet`, `project`, and `text` already produce canonical `point`/`line`/`circle`/`arc` primitives and commit directly.
       - Any `SketchEllipseEntity` lowers cleanly on commit into a closed canonical `point`+`line` loop within `PRECISION_PROFILES[profile].loopWeldToleranceMm` (matching `document-session.ts` -> `extractSketchProfiles`), and solved `symmetric`/`collinear` geometry commits with its solved point positions (filtering extended constraint kinds only at the `SketchFeatureParams` boundary until Coordinator widens `SketchFeatureParams` in `chore/wave-2-close`), so Finish Sketch -> Extrude/Revolve and `.sjcad.json` save/open work 100% end-to-end with zero cross-track schema edits.
   - **Interactive Tools, Constraints & SVG Rendering (`sketch-session.ts`, `sketch-overlay.ts`, `ribbon.ts`, `main.ts`):**
     - Wire interactive flows (with clean atomic sketch undo/redo, live rubber-band preview, and keyboard Esc cancel) for:
       - **Create:** `ellipse`, `straightSlot`, `arcSlot`, `regularPolygon`, `project` (projects edges of an active solid body onto the sketch plane via existing `INSPECT_EDGES` RPC), and `text` (inline text/height/mode input popover).
       - **Modify:** `offset`, `trim`, `extend`, `mirror`, `linearPattern`, `circularPattern`, and `fillet` (invoking the Wave 1 Track E headless operations from `@sjcad/kernel` and surfacing `SketchModifyError` / warnings cleanly in the sketch status toast without crashing or corrupting state).
       - **Constraints:** `symmetric` (2 points + 1 mirror line) and `collinear` (2 lines), with SVG constraint badges and `SketchOverlay` rendering for `SketchEllipseEntity` (`<ellipse>` element with hit-testing & selection highlight).
     - **CRITICAL `01`–`05` Golden Preservation Rule:** Existing script `02-sketcher-m2` screenshots the `SKETCH` ribbon tab directly! To keep all `27/27` existing goldens (`01`–`05`) strictly within `maxDiffPixelRatio <= 0.005` (`0` edits to `01`–`05` goldens), place the new `M3.4a` tools/constraints behind a compact toggle popover/drawer button (`data-testid="sketch-advanced-tools-btn"`, or subtle compact menu inside the `SKETCH` tab that does not reflow existing tool/constraint buttons or shift viewport geometry when collapsed), and verify `01`–`05` pixel diff immediately!
   - **Bundle & Performance Preservation:** Keep `P-18` static Brotli `q=11` JS strictly `<= 0.500 MB` (currently `0.265 MB`), `E-01` PWA offline reload green (`pwa-offline.spec.ts`), and `P-17` `0` main-thread long tasks.

3. **Automated Unit, E2E & Layer 2 Hands-On Visual Verification (`Q-05`, `E-05`):**
   - **Unit Tests:** Add `packages/kernel/tests/sketch-project-text.test.ts` (`S-03` project & text tests, including `extractSketchProfiles` closed-outline extrusion check) and extend `packages/app/tests/sketch-session.test.ts` (and related Tier-A tests) covering every new tool, modify op, `symmetric`/`collinear` constraint, and `SketchModifyError` guard.
   - **Playwright E2E:** Add `packages/app/e2e/sketch-m3-4a.spec.ts` exercising advanced sketch tools, modify ops, project, text, and Extrude with `0` console, page, and WebGL errors (`E-05`).
   - **ADR `013` Layer 2 Hands-On Script (`06-sketcher-m3-4a`):**
     - Author spec `docs/handson/scripts/06-sketcher-m3-4a.md` and driver `packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts` (4–6 focused steps covering: ellipse/slot/polygon creation, modify ops trim/fillet/mirror/offset + `symmetric`/`collinear` constraints, 3D-edge project + vector text, and Finish Sketch -> Extrude solid verification).
     - **Zero Test-Hook Rule:** Use real pointer & keyboard events only (`smoothMoveAndClick`, `page.mouse`, `page.keyboard`, visible DOM controls). Zero `window.__*`, `globalThis.__*`, `__sjcad*`, `postMessage(`, or `dispatchEvent(` calls (verified by `assertNoForbiddenHooks` in `harness.ts`).
     - **Mandatory Blank-Draw Proof + Primary-Model Inspection + Full `01`–`06` Regression:**
       1. Run `npm run test:handson:prove-failure -- --script=06` and verify **every** `06-*` step reports `PROVED_FAIL` (`diffRatio > 0.005`).
       2. Run `npm run test:handson -- --script=06`, inspect **every** new `packages/app/handson-artifacts/06-sketcher-m3-4a/*.png` at **full size** via `read_file` (on the primary high-reasoning model — never `flash`/`flash_lite`), copy approved PNGs to `docs/handson/goldens/06-sketcher-m3-4a/`, and commit them with commit message `golden(06-sketcher-m3-4a): approve <step-ids> — <reason>`.
       3. Run full regression `npm run test:handson` across **`01`–`06`** on desktop headed Chromium confirming **100% PASS** (`0` console/page/WebGL errors, `01`–`05` goldens untouched) and write the per-step visual verdict report to `docs/handson/reports/<YYYY-MM-DD>-wave-2-track-c-<commit>.md`.

## Non-Goals
- Do not modify `docs/handson/goldens/01-*/**` through `docs/handson/goldens/05-*/**` under any circumstance.
- Do not edit `packages/kernel/src/sketch/{sketch-schema,sketch-modify,profile-extractor}.ts`, `packages/kernel/src/sketch/solver/**`, `packages/kernel/src/document/**`, or `packages/kernel/src/index.ts`.
- Do not implement NURBS splines or `G2` constraints (scheduled for `M4.1`), nor bundle external TTF/WOFF font files.

## Verification Protocol
- Run full Layer 1 automated suite:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e
  ```
- Run Layer 2 desktop hands-on verification (outside sandbox / with Wayland/X11 display):
  ```bash
  npm run test:handson:prove-failure -- --script=06
  npm run test:handson
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** Track C's Owned Allowlist (and zero files under `docs/handson/goldens/01-*`..`05-*`).
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-2-track-c`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-c.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e` pass with `0` errors, `0` warnings, `0` skipped tests, and `P-18` JS Brotli `<= 0.500 MB`; `sketch-project-text.ts` (`@sjcad/kernel/sketch-project-text`) projects 3D edges and generates closed-outline vector text compatible with `extractSketchProfiles`; and the `packages/app` sketcher UI drives all `S-03` entities/modify ops + `symmetric`/`collinear` constraints cleanly through to 3D Extrude with `E-05` `0` console/page/WebGL errors.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Layer 2 `npm run test:handson` passes **100%** across scripts `01`–`06` on desktop headed Chromium with `0` forbidden hooks (`assertNoForbiddenHooks`), `06-*` blank-draw `PROVED_FAIL` recorded, every `06-*` golden inspected at full size on the primary model and recorded in `docs/handson/reports/*-wave-2-track-c-*.md`, `01`–`05` goldens byte-identical, `boundaries.test.ts` `5/5` PASS, and `git diff --name-only main..HEAD` touches only Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Projecting an edge perpendicular to the sketch plane, entering empty/zero-height sketch text, applying `filletSketchCorner` with a radius larger than an adjacent segment, or adding a conflicting `symmetric`/`collinear` constraint surfaces a clear user-facing diagnostic/warning without throwing an uncaught error, mutating valid sketch state, or corrupting sketch undo/redo history.
