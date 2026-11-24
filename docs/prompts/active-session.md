# Active Builder Prompt — `INFRA-PERSIST-1` (Verified Base `main` `a94ee9d`)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad** (running in **continuous Swarm mode**: Coordinator + parallel disjoint-file `builder-*` workers in `workspace: "share"` worktrees + `verifier`).
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
4. Relevant Audit: `docs/benchmarks/R6-AUDIT.md` (specifically `G-04`, `G-12`, `E-03`, `E-04`)
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `INFRA-PERSIST-1` (sequenced immediately after `INFRA-BENCH-1b` PR #13 `a94ee9d`, ahead of `M3.1c-2`)
- **Target Git Branch:** `feat/infra-persist-1-save-open-autosave-and-timeline` (create from green `main` `a94ee9d`)
- **Slice Classification:** `UI-touching` (requires ADR `009` Layer 1 headless `npm run verify`, Layer 2 live visual browser playtest with host-verified `BROWSER_HOST_FACTS`, and Layer 3 GitHub Actions CI preflight/gate)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `011` Metric Exit Gates:** `E-03`, `E-04`, `E-05`, `P-13`, `P-18` (plus `G-12` part 1: suppress & rollback)

## Goal
Based on the repository context, ADR `011`, and `R6-AUDIT.md` above, eliminate reload data loss (`G-04`) and deliver timeline suppression/rollback (`G-12` part 1) end-to-end: add versioned, deterministic `.sjcad.json` serialization and forward schema migration in `packages/kernel`, add deterministic undo/redo commands for feature `suppress` and timeline `rollback`, wire Worker document load/serialize RPCs, implement crash-safe IndexedDB + synchronous `localStorage` autosave recovery and `New`/`Open`/`Save` UI in `packages/app`, and pass `E-03` (50 killed-tab crash-recovery tests, `0` data loss), `E-04` (schema migration), `E-05`, `P-13`, and `P-18`.

## Exact Scope & File Plan (Disjoint Ownership Ready for Parallel Swarm)

### 1. Headless Kernel Schema, Persistence & Suppress/Rollback (`packages/kernel` — Zero DOM / Storage / Three.js)
- `packages/kernel/src/document/feature-schema.ts`:
  - Export `CURRENT_DOCUMENT_SCHEMA_VERSION = 1`.
  - Extend `DocumentState` with `readonly schemaVersion: number` (default `CURRENT_DOCUMENT_SCHEMA_VERSION`) and `readonly rollbackFeatureId: FeatureId | null` (`null` = End of Part).
  - Add `readonly suppressed?: boolean | undefined` (normalized to `boolean`, default `false`) on every `FeatureNode` variant; mirror `readonly suppressed: boolean`, `readonly suppressedByDependency: boolean`, and `readonly rolledBack: boolean` on `EvaluatedFeature` variants so UI renders inactive states cleanly.
  - Extend `DocumentCommand` with two deterministic undoable commands:
    - `{ readonly type: 'SET_FEATURE_SUPPRESSED'; readonly featureId: FeatureId; readonly suppressed?: boolean | undefined }` (toggles when omitted).
    - `{ readonly type: 'SET_ROLLBACK'; readonly featureId: FeatureId | null }` (`null` restores End of Part).
  - Update `cloneDocumentState`, `cloneFeatureNode`, and `getFeatureSignature` to preserve `schemaVersion`, `suppressed`, and `rollbackFeatureId` without breaking existing callers.
- `packages/kernel/src/document/document-persistence.ts` (new, 100% headless):
  - Define `SerializedDocumentEnvelope` (`format: 'sjcad-document'`, `schemaVersion: number`, `document: DocumentState`) — omit volatile wall-clock timestamps from canonical serialization so round-trip output is 100% deterministic.
  - Export `DocumentMigrationError` with structured codes (`INVALID_JSON`, `INVALID_SCHEMA`, `UNSUPPORTED_FUTURE_VERSION`, `MIGRATION_FAILED`).
  - Export a pure forward-migration pipeline (`migrateDocumentPayload(raw, migrators?)`) including the built-in `v0 -> v1` migrator (upgrades legacy unversioned `DocumentState` objects missing `schemaVersion`, `suppressed`, or `rollbackFeatureId` cleanly into `v1`) and strict rejection of future versions (`schemaVersion > CURRENT_DOCUMENT_SCHEMA_VERSION`).
  - Export `serializeDocument(state: DocumentState): string` and `deserializeDocument(json: string): DocumentState` validating all feature params through existing `normalize*Params` / `cloneDocumentState` guards so corrupted files fail loudly before mutating session state.
- `packages/kernel/src/document/document-session.ts`:
  - Add `DocumentSession.fromJSON(kernel, json, options?)`, `session.toJSON(): string`, and `session.loadState(state: DocumentState): DocumentEvaluation` — always releasing all cached WASM shape handles prior to hydration so zero handles leak across document switches (`P-13`).
  - Implement `SET_FEATURE_SUPPRESSED` and `SET_ROLLBACK` with deterministic undo/redo:
    - **Suppress:** Skip B-Rep/sketch/datum evaluation for explicitly suppressed features (`mesh: null`, `volume: 0`, `boundingBox: null`). Cascade-suppress downstream features referencing a suppressed upstream feature (`suppressedByDependency: true`) rather than throwing, and revive them cleanly on unsuppress. Exclude suppressed features from `totalVisibleVolume`, `totalTriangleCount`, and STEP export.
    - **Rollback:** When `rollbackFeatureId !== null`, skip evaluation of features strictly after `rollbackFeatureId` (`rolledBack: true`, `mesh: null`, `volume: 0`) and exclude them from viewport output and STEP export. Executing `ADD_FEATURE` while rolled back inserts immediately after `rollbackFeatureId` and advances `rollbackFeatureId` to the new feature; deleting `rollbackFeatureId` steps it to the preceding feature (or `null` if none).
- `packages/kernel/src/index.ts`:
  - Re-export persistence APIs, `CURRENT_DOCUMENT_SCHEMA_VERSION`, `DocumentMigrationError`, and updated types.

### 2. Worker RPC, Crash-Safe Autosave Store & Workbench UI (`packages/app`)
- `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts`, `packages/app/src/worker/cad-client.ts`:
  - Extend `INIT` with optional `initialDocumentJson?: string | undefined` so autosave recovery hydrates in a single boot RPC without flashing `INITIAL_FEATURES`.
  - Add `SERIALIZE_DOCUMENT` -> `DOCUMENT_SERIALIZED` (`{ json: string; schemaVersion: number }`) and `LOAD_DOCUMENT` (`{ json: string }`) -> `EVALUATED` RPCs. Preserve zero-copy `Transferable` geometry buffers and leak-free disposal.
- `packages/app/src/persistence/autosave-store.ts` (new, browser-only):
  - Implement crash-safe local persistence backed by **IndexedDB** (`sjcad-autosave-v1`, store `documents`, key `'active'`) paired with a **synchronous `localStorage` recovery shadow** written immediately on every committed `EVALUATED` snapshot (falling back cleanly to IndexedDB alone if `localStorage` quota is exceeded). Rationale: sudden tab kills (`page.close()` / OS crash) can abort an async IndexedDB commit mid-flight; the synchronous mirror guarantees `0` data loss across 50 killed-tab cycles (`E-03`).
  - Handle corrupted storage gracefully (surface a non-crashing recovery warning and fall back to a clean default document) and keep empty browser contexts booting `INITIAL_FEATURES` so all existing E2E specs remain untouched and green.
- `packages/app/src/ui/ribbon.ts`, `feature-tree.ts`, `timeline.ts`, `state.ts`, `main.ts`, `styles.css`:
  - **File controls (`ribbon.ts` + `main.ts`):** Add `New`, `Open` (`.sjcad.json` file input), and `Save` (`.sjcad.json` Blob download + `Ctrl+S`/`Cmd+S` shortcut) actions in the Quick Access Toolbar / header, plus a compact autosave status pill (`Saved` / `Saving…` / `Recovered` / error). Display a clear, non-crashing error banner if an invalid or future-version file is opened without losing the currently open document.
  - **Suppress control (`feature-tree.ts`):** Add per-feature suppress/unsuppress toggle (`data-testid="tree-suppress-<featureId>"`) with distinct muted/strikethrough styling (`tree-item-suppressed`) separate from eye visibility.
  - **Interactive Rollback Bar (`timeline.ts`):** Upgrade `.timeline-end-marker` into an interactive rollback bar (`data-testid="timeline-rollback-bar"`) supporting drag-and-drop and click-to-rollback targets after each chip plus an End-of-Part reset control (`data-testid="timeline-rollback-end"`). Style suppressed (`timeline-chip-suppressed`) and rolled-back (`timeline-chip-rolled-back`, `data-rolled-back="true"`) chips distinctly.

### 3. Verification Tests & Scorecard Update
- **Vitest (`packages/kernel/tests/bench-group-e-persist.test.ts` — test titles start with metric IDs per ADR `011` §2):**
  - `E-04`: `schemaVersion === 1` present; legacy unversioned `v0` fixture (primitives + sketch + extrude + fillet + datum + pattern) migrates cleanly to `v1` with exact geometry; custom multi-hop `v0 -> v1 -> v2` migration succeeds; future version (`999`) and malformed JSON throw `DocumentMigrationError` with exact error codes.
  - Round-trip & timeline integrity: `serializeDocument -> deserializeDocument -> DocumentSession.fromJSON` preserves IDs, sequence counters, `precisionProfile`, `suppressed`, `rollbackFeatureId`, and evaluated volume/bounds (`<= 1e-12`); upstream suppress cascades safely and revives on unsuppress; rollback excludes downstream features from volume & STEP export and supports mid-tree insertion; undo/redo determinism holds across all new commands; `P-13` teardown asserts `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.
- **Playwright (`packages/app/e2e/persistence-and-timeline.spec.ts`):**
  - `E-03` **50 Killed-Tab Crash Recovery Gate:** Run 50 sequential mutation -> abrupt `page.close()` -> reopen cycles in a persistent browser context (covering primitive/sketch/extrude/fillet edits, suppress, and rollback), asserting **50/50 exact recovery (`0` data loss)** and `0` console/page/WebGL errors.
  - **Save/Open Round-Trip & Error Handling:** Mutate -> `Save` (verify downloaded `.sjcad.json` has `schemaVersion: 1`) -> `New` -> `Open` downloaded file -> verify restored tree/volume/viewport; upload corrupt and future-version JSON files and verify non-crashing error banner with current document preserved.
  - **Suppress & Rollback UI Flow:** Toggle suppress in FeatureManager, verify volume/tree/timeline state, unsuppress, move Rollback Bar before a downstream feature, verify dimmed chip & reduced volume, restore End of Part, and verify Undo/Redo restores rollback position.
- Regenerate `docs/benchmarks/results/*.json` and `docs/benchmarks/SCORECARD.md` via `npm run bench` so real `E-03`, `E-04`, `E-05`, `P-13`, and `P-18` results are recorded.

## Non-Goals (Anti-Scope-Drift)
- Do not implement timeline feature **reorder** (`G-12` part 2 belongs to `M3.4b`), user parameters/equations (`M3.4b`), or `M3.1c-2` Datum/Pattern/Loft/Sweep UI.
- Do not add cloud sync, authentication, PWA Service Worker (`E-01` belongs to `INFRA-BENCH-3`), or new runtime npm dependencies.
- Do not import `localStorage`, `indexedDB`, DOM, or Three.js inside `packages/kernel` (`boundaries.test.ts` enforces this).
- Do not modify `docs/architecture/NORTH-STAR.md`, weaken numeric tolerances, or skip any test.

## Zero-Compaction Context Budget Rule
- Target completing `INFRA-PERSIST-1` within **40–65% context** (well-suited for parallel disjoint-file Swarm workers: `builder-kernel-persist`, `builder-app-persist-ui`, `builder-e2e-persist` in `workspace: "share"` worktrees + `verifier`).
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction. If approaching 70%, commit clean WIP on `feat/infra-persist-1-save-open-autosave-and-timeline`, write a handoff report using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Execution & Verification Protocol
1. Create and switch to `feat/infra-persist-1-save-open-autosave-and-timeline` from green `main` (`a94ee9d`).
2. Implement kernel schema/migration/suppress/rollback first, run targeted `npm run typecheck` and `npm run test:unit`, then wire Worker RPCs, autosave store, and workbench UI.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, `test:unit`, `build`, post-build `P-18` Brotli `q=11` gate, headless `test:e2e` including `E-03` 50-kill test) and `npm run bench` — confirm 100% pass, zero skipped tests, zero weakened tolerances, `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`, and updated `docs/benchmarks/SCORECARD.md`.
4. **Layer 2 (Mandatory Live Visual Browser Playtest — `UI-touching`):** Start `npm run preview --workspace=@sjcad/app` as a background daemon (`http://127.0.0.1:4173`), run the built-in `browser` subagent through `Save`, `New`, `Open`, page reload recovery, feature `Suppress`, and `Timeline Rollback Bar` interaction, verify 3D viewport rendering, `0` console/page/WebGL errors, and host-verified `BROWSER_HOST_FACTS` screenshot evidence, then stop the preview daemon cleanly.
5. **Layer 3 (GitHub Actions CI Preflight / PR Merge):** Push PR, watch `.github/workflows/ci.yml` pass, and merge to `main`.
6. Spawn `verifier` onto the Swarm board to independently audit `git diff` against ADR `009`, ADR `011`, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
7. Commit verified changes on `feat/infra-persist-1-save-open-autosave-and-timeline`, update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-infra-persist-1.md`, and end with a copy-ready `## Next Chat Prompt (Copy & Paste)` per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Metric Gates):** `npm run verify` and `npm run bench` pass 100% headless with `E-03` (`50/50` killed-tab crash recovery, `0` data loss), `E-04` (`schemaVersion: 1` + `v0 -> v1` & multi-hop forward migration + future-version rejection), `E-05` (`0` console/page/WebGL errors), `P-13` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`), and `P-18` (Brotli `q=11` `<= 0.5 MB` JS + `<= 5 MB` WASM) all passing.
- **Check 2 (Layer 2 & Boundary Guard):** Host-verified `browser` subagent playtest confirms `Save`/`Open`/`New`, reload recovery, feature suppress, and timeline rollback render and behave cleanly with `0` errors; `boundaries.test.ts` passes with zero DOM/storage/Three.js imports in `packages/kernel`; all existing E2E specs pass untouched; zero new runtime dependencies added.
- **Check 3 (Honesty & Handoff Guard):** Opening malformed or future-version `.sjcad.json` files fails safely without crashing or wiping the active document; `docs/benchmarks/SCORECARD.md` reflects real measured output only; `@verifier` certifies `PASS`; session completes below 70% context with a full handoff report.
