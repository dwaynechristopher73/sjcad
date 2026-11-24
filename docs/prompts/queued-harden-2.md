# Queued Builder Prompt — `HARDEN-2` (`packages/app` Vitest Unit-Test Tier)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§2, §3 Tier-A Module List), `docs/decisions/009-live-browser-and-ci-verification.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-2` (`packages/app` Vitest Unit-Test Tier — 9 Tier-A Pure/Mockable Modules)
- **Target Git Branch:** `feat/harden-2-app-unit-tests` (create from green `main` after `HARDEN-1` merges)
- **Slice Classification:** `kernel-only` *(app unit tests & Vitest harness only; zero runtime UI/rendering behavior change; ADR `009` Layer 2 explicitly `N/A (no UI behavior change)`)*
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `013` Metric Exit Gates:** **`Q-02`** (`@sjcad/app` unit coverage baseline recorded), `E-05`, `P-18` (zero bundle-size regression).

## Goal
Based on the repository context and ADR `013` §3 above, add Vitest `^4` and V8 coverage to `@sjcad/app`, wire `@sjcad/app` unit tests into root `npm run test:unit` and `npm run test:coverage`, write thorough unit tests covering all 9 Tier-A pure/mockable modules in `packages/app/src/`, and record the first `@sjcad/app` unit coverage baseline under `docs/benchmarks/coverage/`.

## Exact Scope & File Plan
### 1. `@sjcad/app` Vitest Harness & Root Scripts
- `packages/app/package.json` & `package-lock.json`:
  - Add `"vitest": "^4.0.0"` and `"@vitest/coverage-v8": "^4.0.0"` to `devDependencies`.
  - Add `"test": "vitest run"`, `"test:coverage": "vitest run --coverage"`, and include `tsconfig.test.json` in `"typecheck"`.
- `packages/app/vitest.config.ts` (NEW): `environment: 'node'`, `include: ['tests/**/*.test.ts']`, V8 coverage scoped explicitly to Tier-A unit-testable modules (and reporting total app coverage honestly).
- `packages/app/tsconfig.test.json` (NEW): strict TS check for `tests/**/*.test.ts`.
- Root `package.json`: append `&& npm run test --workspace=@sjcad/app` to `"test:unit"` and wire `@sjcad/app` into `"test:coverage"`.

### 2. Tier-A Unit Test Suites (`packages/app/tests/` — All 9 Modules)
Write focused, high-signal tests (covering happy paths, edge cases, error paths, unit conversion, and state invariants) for:
1. `packages/app/tests/ui-state.test.ts` -> `src/ui/state.ts` (initial state, draft open/update/cancel, selection/hover, unit switching `mm`/`µm`/`in`, undo/redo state flags, timeline rollback/suppress flags).
2. `packages/app/tests/sketch-session.test.ts` -> `src/sketch/sketch-session.ts` (tool switching, line/rect/circle/arc creation sequences, constraint application, latest-wins drag coalescing with mock `CadWorkerClient`, error/cancel recovery).
3. `packages/app/tests/sketch-snapping.test.ts` -> `src/sketch/sketch-snapping.ts` (snap priority ordering, endpoint/midpoint/center/grid snapping, zoom-scaled snap radius tolerances, no-snap fallback).
4. `packages/app/tests/worker-protocol.test.ts` -> `src/worker/protocol.ts` (type guards / protocol message invariants, structured topology & migration error payloads).
5. `packages/app/tests/cad-client.test.ts` -> `src/worker/cad-client.ts` (request/response correlation IDs, `CadWorkerError` wrapping with `topologyError` & `migrationError`, concurrent/latest-wins drag RPC cancellation, worker error/termination rejection via mock `Worker`).
6. `packages/app/tests/autosave-store.test.ts` -> `src/persistence/autosave-store.ts` (sync `localStorage` shadow write-first semantics, IndexedDB read/write fallback, `localStorage` quota-exceeded stale-key eviction, clear/recover precedence using injected/mocked storage fakes — zero real browser needed).
7. `packages/app/tests/camera-views.test.ts` -> `src/viewport/camera-views.ts` (Z-up named views Front/Back/Left/Right/Top/Bottom/Iso, orthonormal up vectors without gimbal singularity, bounding-box framing distance math).
8. `packages/app/tests/m3-construct-drafts.test.ts` -> `src/ui/m3-construct-drafts.ts` (all 7 `M3.1b` kinds: `datumPlane`, `datumAxis`, `mirror`, `linearPattern`, `circularPattern`, `loft`, `sweep`; filtering `suppressed || suppressedByDependency || rolledBack` upstream features; display-unit conversion & validation error codes).
9. `packages/app/tests/m3-dressing-drafts.test.ts` -> `src/ui/m3-dressing-drafts.ts` (`fillet`, `chamfer`, `shell`, `boolean` draft defaults, unit conversion, invalid/empty-selection/negative-radius validation).

### 3. Recorded Coverage Baseline
- `docs/benchmarks/coverage/<YYYY-MM-DD>-<commit>-app.json` + update `docs/benchmarks/coverage/README.md` with real measured `@sjcad/app` Tier-A coverage figures.

## Non-Goals (Anti-Scope-Drift)
- Do not modify `packages/app/src/**` runtime logic unless a tiny pure DI hook (e.g. optional storage parameter defaulting to global `localStorage`/`indexedDB`) is strictly needed for testability — and even then, keep behavior 100% identical.
- Do not add `jsdom` or `happy-dom` unless strictly required; prefer pure Node unit tests with clean minimal mocks.
- Do not edit `packages/kernel/**`, `packages/app/e2e/**`, or `docs/architecture/NORTH-STAR.md`.

## Defect-Discovery Rule
If a new unit test uncovers a real bug in `packages/app/src/`, do not silently weaken the test or hide a behavior change in this slice: document the failing case and root cause in the session handoff report so `@planner` queues a dedicated fix slice.

## Zero-Compaction Context Budget Rule
- Target **50–65% context** (hard ceiling: **70% context**; parallel disjoint-file Swarm builders recommended: e.g., `builder-app-harness`, `builder-tests-sketch-worker`, `builder-tests-state-drafts`, plus `verifier`).

## Execution & Verification Protocol
1. Create/switch to branch `feat/harden-2-app-unit-tests` from green `main`.
2. Add Vitest `^4` harness to `@sjcad/app`, implement all 9 test suites, and record the real V8 coverage baseline.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` and `npm run test:coverage` — verify all 7 packages typecheck, all 7 packages' unit tests pass with `0` skipped tests, `P-18` Brotli `q=11` stays within budget (`0 B` bundle regression), and Playwright E2E passes (`0` console/page/WebGL errors).
4. **Layer 2:** Record `N/A (no UI behavior change)`.
5. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
6. Invoke `@verifier` to audit `git diff` and real coverage numbers, update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-2.md`, and emit copy-ready next-chat prompt for `HARDEN-4`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Coverage & Unit Tier):** All 9 Tier-A `packages/app/src/` modules have passing Vitest suites wired into root `npm run test:unit` and `npm run verify`, and a real `@sjcad/app` V8 coverage baseline is recorded under `docs/benchmarks/coverage/`.
- **Check 2 (Zero Behavior Drift & Bundle Guard):** `npm run check:bundle` (`P-18`) shows `0` production bundle bloat from test dependencies, `boundaries.test.ts` passes, `0` skipped tests, and `NORTH-STAR.md` is byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes; session completes below 70% context with handoff report and next-chat prompt.
