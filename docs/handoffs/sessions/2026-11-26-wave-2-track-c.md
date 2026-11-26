# Session Handoff Report — `2026-11-26-wave-2-track-c`

- **Slice ID & Branch:** `Wave 2 Track C (M3.4a-UI)` (`feat/wave-2-track-c`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~52%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **Base `main` Commit:** `e2899c9`
- **Code & Golden Commits:** `4cef23d` (code/tests/scripts) + `a673847` (approved `06-sketcher-m3-4a` goldens) + docs/handoff commit
- **North Star Alignment Check:** `PASS` (canonical Z-up `mm`, 100% headless `@sjcad/kernel` separation `boundaries.test.ts` `5/5`, off-thread Worker solving, atomic sketch & document undo/redo, zero weakened tolerances or skipped tests)

---

## 1. Completed Deliverables

### Headless Kernel (`@sjcad/kernel`, zero DOM/Three/`occt-wasm` imports)
- `packages/kernel/package.json` — Added strictly additive `"./sketch-project-text"` subpath export (zero new dependencies).
- `packages/kernel/src/sketch/sketch-project-text.ts` — Pure-TS 3D-edge orthogonal projection & compact vector text engine:
  - `projectEdgesToSketch(sketch, frame, edges, options)`: orthogonally projects `RawEdgeDescriptor`/`EdgeDescriptor`/endpoint descriptors onto `SketchPlaneFrame`, collapses collinear multi-sample edges into single lines, detects projected circles into `SketchCircleEntity`, welds shared corner vertices for extrudable profile closure, marks points `fixed: true` (zero redundant `fix` constraints), and skips edges perpendicular to the sketch plane with structured warnings.
  - `createSketchVectorText(sketch, params)`: pure-TS compact printable ASCII glyph table (`A–Z`, `a–z`, `0–9`, space, `-`, `_`, `.`, `/`, `+`, `:`, `(`, `)`, `,`, `!`, `=`, `?`), supporting `'stroke'` and `'outline'` modes (continuous miter-clamped non-self-intersecting ribbon loops + outer/inner ring loops for closed glyphs, 100% compatible with `extractSketchProfiles` and OCCT 3D extrusion), throwing typed `SketchProjectTextError` on invalid parameters, empty/whitespace-only strings, or unsupported-only strings.
- `packages/kernel/tests/sketch-project-text.test.ts` — `+6` unit & OCCT integration tests covering 3D-edge projection, real OCCT Box/Cylinder rim projection, perpendicular-edge warning guards, printable ASCII stroke mode, closed-outline text `extractSketchProfiles` + real OCCT 3D Extrude (`getActiveShapeCount() === 0`), and error traps.

### Workbench UI, Worker & Overlay (`@sjcad/app`)
- `packages/app/src/worker/protocol.ts` & `packages/app/src/worker/cad-client.ts` — Widened `SOLVE_SKETCH_PREVIEW` / `SKETCH_SOLVED` to `ExtendedSketchEntity` (`ellipse`) and `ExtendedSketchConstraint` (`symmetric`, `collinear`).
- `packages/app/src/sketch/sketch-snapping.ts` — Widened `SnapResolveOptions.entities` to `readonly ExtendedSketchEntity[]`.
- `packages/app/src/sketch/sketch-session.ts` — Upgraded `SketchSessionController` to `ExtendedSketchEntity`/`ExtendedSketchConstraint`, added `toCommitSketchData(data, precisionProfile)` lowering `SketchEllipseEntity` into sagitta-bounded closed canonical `point`+`line` loops within `PRECISION_PROFILES[profile].loopWeldToleranceMm` and filtering extended constraint kinds at the `SketchFeatureParams` boundary, wired interactive pointer flows with live rubber-band preview & atomic undo/redo (`ellipse`, `straightSlot`, `arcSlot`, `regularPolygon`, `trim`, `extend`, `fillet`), wired direct modify/create ops (`applyOffset`, `applyMirror`, `applyLinearPattern`, `applyCircularPattern`, `applyFilletSelected`, `projectEdges`, `addVectorText`), added `symmetric`/`collinear` constraint support, and added non-crashing `statusMessage` diagnostics for `SketchModifyError`, `SketchProjectTextError`, perpendicular-edge warnings, and solver conflicts.
- `packages/app/src/sketch/sketch-overlay.ts` — Added pooled `<ellipse>` rendering/hit-testing/selection highlight, `rubberEllipse` & `rubberPolygon` live previews, `⇄` (`symmetric`) & `═` (`collinear`) constraint glyphs, and hidden-by-default `sketch-status-toast` HUD element.
- `packages/app/src/ui/sketch-advanced-popover.ts`, `packages/app/src/ui/ribbon.ts`, `packages/app/src/main.ts`, `packages/app/src/styles.css` — Added compact collapsed `More ▾` trigger button (`data-testid="sketch-advanced-tools-btn"`) in the empty right margin of the `SKETCH` ribbon (preserving `01`–`05` goldens at `0.0000%`–`0.0113%` diff with zero reflow) and floating `ADVANCED SKETCH TOOLS (M3.4a)` popover (`CREATE+`, `MODIFY`, `PROJECT & TEXT`, `CONSTRAINTS+`).
- `packages/app/tests/sketch-session.test.ts` — Extended with `+3` comprehensive M3.4a test suites covering all interactive create tools, modify ops, `symmetric`/`collinear`, `toCommitSketchData`, `projectEdges`, `addVectorText`, and error/diagnostic guards without mutating state or corrupting undo/redo.
- `packages/app/e2e/sketch-m3-4a.spec.ts` — Added Playwright E2E spec exercising 3D-edge project, outline text, ellipse, polygon, straight slot, fillet (oversized error guard + valid R=2), and 3D Extrude with `E-05` `0` console/page/WebGL errors.

### Layer 2 Hands-On Visual Verification (`06-sketcher-m3-4a`)
- `docs/handson/scripts/06-sketcher-m3-4a.md` & `packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts` — 5-step real-input script (`0` `window.__*` hooks, verified by `assertNoForbiddenHooks`).
- `docs/handson/goldens/06-sketcher-m3-4a/06-0[1-5].png` — Dedicated golden approval commit `a673847` after `5/5 PROVED_FAIL` blank-draw control and full-size primary-model visual inspection of all 5 PNGs.
- `docs/handson/reports/2026-11-26-wave-2-track-c-4cef23d.md` — Full `01`–`06` (`32/32 PASS`) desktop visual verification report.

---

## 2. Verification Gate Results (ADR 009 / 011 / 012 / 013)

- **Layer 1 (Automated Headless Gate):**
  - `npm run typecheck`: **`PASS`** (`7/7` workspaces, all tsconfigs incl. worker/test/e2e/handson/perf)
  - `npm run lint`: **`PASS`** (`0` errors, `0` warnings)
  - `npm run test:unit`: **`PASS`** (`68/68` test files, **`428/428`** passed, `0` failed, `0` skipped — `@sjcad/kernel` `212`, `@sjcad/interchange` `37`, `@sjcad/leather` `13`, `@sjcad/horology` `14`, `@sjcad/assembly` `12`, `@sjcad/cam` `3`, `@sjcad/app` `137`; `boundaries.test.ts` `5/5`)
  - `npm run build && npm run check:bundle`: **`PASS`** (`P-18` App JS Brotli q=11 **`0.283 MB` (`282,771 B`) `<= 0.500 MB`**; Kernel WASM **`4.739 MB` `<= 5.000 MB`**)
  - `npm run test:e2e`: **`PASS`** (`14/14` passed, incl. `E-01` PWA offline, `E-03` 50-kill crash recovery, and new `sketch-m3-4a.spec.ts` with `E-05` `0` console/page/WebGL errors)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0`): **`PASS`**
- **Layer 2 (Desktop Headed Chromium Hands-On Visual QA):**
  - Blank-draw negative control (`npm run test:handson:prove-failure -- --script=06`): **`5/5 PROVED_FAIL`** (`2.2108%`–`7.4978%`)
  - Full `01`–`06` regression (`npm run test:handson`): **`32/32 PASS` (`100%`)**, `0` console/page/WebGL errors, `01`–`05` goldens `100%` byte-identical (`0` edits)
  - Static zero-hook guard (`assertNoForbiddenHooks`): **`PASS`** (`6` script files, `0` forbidden hooks)
- **Disjoint File Ownership Audit (`git diff --name-only main..HEAD`):** **`PASS`** — 100% strictly inside Track C's Owned Allowlist; zero forbidden files touched.

---

## 3. Architectural Notes & Coordinator Close-Out Hooks
- In `chore/wave-2-close`, Coordinator should re-export `./sketch/sketch-project-text.js` from `packages/kernel/src/index.ts` and (optionally) widen `SketchFeatureParams` / `document-persistence.ts` to persist native `SketchEllipseEntity` and `symmetric`/`collinear` constraints directly once Track A's document schema changes are merged. Until then, `toCommitSketchData(data, precisionProfile)` guarantees 100% end-to-end Finish Sketch -> Extrude/Revolve and `.sjcad.json` round-trip compatibility with zero cross-track schema edits.
