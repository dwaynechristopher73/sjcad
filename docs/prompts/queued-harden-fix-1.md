# Queued Builder Prompt — `HARDEN-FIX-1` (Defects #1–#4 Remediation & ADR `013` Feature-Hold Lift)

## Context
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — keep byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/decisions/013-test-strength-gates.md` *(§6 Hands-On Visual QA, §7.1 `P-07` disposition, §7.2 Hold-Lift Gate, Defect-Discovery Rule)*
4. `docs/prompts/INBOX.md` *(Defects #1–#4 details & exact repro paths)*
5. `docs/benchmarks/mutation/surviving-mutants.md` *(§2 Defect #1 repro)*
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-FIX-1` (Dedicated remediation slice for Defects #1–#4 uncovered during `HARDEN-1`, `HARDEN-2`, and `HARDEN-3`)
- **Target Git Branch:** `feat/harden-fix-1-defects-1-to-4` (branch from clean `main`)
- **Slice Classification:** `UI-touching` (`autosave-store.ts` and `sketch-session.ts` are `@sjcad/app` runtime modules -> ADR `013` §6.6 requires full desktop Layer 2 hands-on visual regression `01`–`05` + committed report, with **zero** golden PNG modifications)
- **Active Precision Profiles Tested:** `horology`, `machining`, `leather`
- **Exit Gates:** `Q-03` (fresh-seed property suite with `sphere` re-enabled in simplified booleans), `Q-04` (ESLint `0` errors / `0` warnings), `Q-05` (`27/27 PASS` at `0.0000%` diff across scripts `01`–`05`), `P-03 <= 50 ms` p95, `P-07 <= 1,100 ms` med (ADR `013` §7.1 desktop ceiling), `P-13` (`0` JS/WASM leaks), `P-18` (Brotli bundle gate), `E-03`/`E-04`/`E-05`, `F-04`/`F-06`/`F-07`/`F-08`.

---

## Goal
Based on the context and ADR `013` rules above, fix all four real product defects (**Defects #1–#4**), flip their four reproducing tests to assert the corrected behavior (re-enabling `sphere` in simplified boolean property tests), verify zero performance or visual regressions across all three ADR `009`/`013` QA layers, merge green to `main`, and lift the ADR `013` feature hold so **Wave 1 Multi-Team Mode** (`Tracks A, B, D, E`) launches cleanly next.

---

## Exact Scope & File Ownership (Bounded to Defects #1–#4 Only)

### 1. Defect #1 — Sparse-Array `.map()` Drops Untagged Face Fallback Tags (`@sjcad/kernel`)
- **Source:** `packages/kernel/src/topology/topology-naming.ts`
  - Replace sparse `new Array<string | undefined>(len)` with dense `new Array<string | undefined>(len).fill(undefined)` at all 4 builder allocation sites so `.map((tag, idx) => tag ?? ...)` always visits untagged slots:
    1. `buildSweepTopologyTags` (~L350)
    2. `buildLoftTopologyTags` (~L448)
    3. `buildPathSweepTopologyTags` (~L508)
    4. `propagateTopologyTags` (~L597)
  - *Why:* `Array.prototype.map` skips sparse holes, leaving `undefined` (1 untagged face) or `'undefined#split0'` (2+ untagged faces) in `TopologyTagTable.faceTags`.
- **Tests & Docs:**
  - Add focused regression tests in `packages/kernel/tests/topology-naming.test.ts` covering both **1 untagged face** and **2+ untagged faces** for all 4 builders (`buildSweepTopologyTags`, `buildLoftTopologyTags`, `buildPathSweepTopologyTags`, `propagateTopologyTags`), asserting exact fallback tags and zero `undefined` / `'undefined#split*'` entries.
  - Note Defect #1 resolved in `docs/benchmarks/mutation/surviving-mutants.md` §2 (do not rewrite baseline tables).

### 2. Defect #2 — Sync `indexedDB.open()` Throw Permanently Poisons `dbPromise` (`@sjcad/app`)
- **Source:** `packages/app/src/persistence/autosave-store.ts` (`openDatabase`, ~L85–138)
  - Call `factory.open(AUTOSAVE_DB_NAME, 1)` **before** assigning `dbPromise = new Promise(...)` (or assign via a local `const pending = new Promise(...)` and clear `dbPromise = null` only when `dbPromise === pending` after failure / return `Promise.resolve(null)` synchronously on throw without caching it in `dbPromise`).
  - *Why:* Inside `dbPromise = new Promise((resolve) => { try { factory.open(...) } catch { dbPromise = null; resolve(null); } })`, a sync throw clears `dbPromise` *before* the outer assignment writes the resolved-null promise into `dbPromise`, permanently blocking future retries.
- **Tests:**
  - Flip `packages/app/tests/autosave-store.test.ts` (~L415–430) to assert `expect(idb.openSpy).toHaveBeenCalledTimes(3)` (retrying cleanly on subsequent calls, and also add/verify recovery when a subsequent `open()` succeeds after an initial sync throw).

### 3. Defect #3 — Session Transitions Miss `#commitGeneration` Bump (`@sjcad/app`)
- **Source:** `packages/app/src/sketch/sketch-session.ts` (`startNewSketch` ~L565, `startEditSketch` ~L602, `closeSession` ~L624)
  - Increment `this.#commitGeneration += 1` alongside `this.#solveGeneration += 1` in **`closeSession()`**, **`startEditSketch()`**, and **`startNewSketch()`** (before `#requestSolve(true)` in `startNewSketch()`).
  - *Why:* `#requestSolve` intentionally skips the `#solveGeneration` guard for drag previews (`dragTarget !== undefined`), relying on `#commitGeneration` to reject stale results after structural or session changes. Without bumping `#commitGeneration` on session transitions, an in-flight drag preview solve from Session 1 overwrites Session 2's entities.
- **Tests:**
  - Flip `packages/app/tests/sketch-session.test.ts` (~L289–338) so Session 2's entities remain `['pt-s2']` after the stale drag solve from Session 1 resolves, and verify the same isolation across `closeSession() -> startNewSketch()`.

### 4. Defect #4 — `ShapeUpgrade_UnifySameDomain` Corrupts Spherical-Cap Booleans (`@sjcad/kernel`)
- **Source:** `packages/kernel/src/adapter/occt-wasm-kernel.ts` (sole file allowed to import `occt-wasm`)
  - Add a clean private helper (e.g., `#runBooleanWithSimplifyFallback`) used by `#runBooleanOp` (~L949), `booleanOpWithHistory` (~L1406), and the other `this.#occt.booleanOp(..., { simplifyAngularTolerance })` sites (~L2138 shell offset-cut, ~L2684 linear pattern fuse, ~L2819 circular pattern fuse, ~L3232 holed-profile sweep cut):
    - When `simplifyAngularTolerance > 0`, verify the simplified result is valid (`this.#occt.isValid(evo.result)`). If invalid, **immediately release `evo.result` (`this.#occt.release(evo.result)`)** (zero WASM handle leaks!) and re-run `this.#occt.booleanOp` with `simplifyAngularTolerance: 0` (preserving `fuzzyValue`, `hashUpperBound`, and `inputFaceHashes`).
    - **Performance Guard (Mandatory Check):** Measure the wall-clock cost of `this.#occt.isValid(evo.result)` on `P-03` (107-face body, budget `<= 50 ms` p95) and `P-07` (1,252-face union, ADR `013` §7.1 desktop ceiling `<= 1,100 ms` med). If unconditional `isValid()` pushes `P-03` near/over `50 ms` or `P-07` over `1,100 ms`, gate the post-simplify `isValid()` check on whether any input shape contains a non-planar / curved periodic surface (or reuse/extend the existing handle-cached `#hasSphericalFace` / curved-surface check with strict `releaseShape`/`dispose` invalidation) — **never** skip validation on spherical/curved inputs and **never** weaken tolerances.
- **Tests:**
  - Flip `packages/kernel/tests/property/regressions.test.ts` (~L202–303) to assert `isValidShape === true` and volume parity with `vUnionOk` / `vSphDiffOk` across `horology`, `machining`, and `leather` for both `booleanFuse`/`booleanCut` and `booleanOpWithHistory` (with `P-13` `0` JS/WASM leaks).
  - Re-enable `'sphere'` in `packages/kernel/tests/property/generators.ts` (`overlappingHistorySimplifyPairArb`, ~L727–748) — or unify it cleanly with `overlappingSolidPairArb` — so `booleans.prop.test.ts` exercises spheres on every fresh-seed simplified boolean run. Run `packages/kernel/tests/property/booleans.prop.test.ts` **3 consecutive fresh-seed times** to confirm zero failures and zero leaks.

---

## Non-Goals (Anti-Scope-Drift)
- Do not modify `docs/architecture/NORTH-STAR.md`, `packages/kernel/tests/bench-perf.ts`, `packages/kernel/src/bench/metric-registry.ts`, or any committed golden PNG under `docs/handson/goldens/**`.
- Do not add npm dependencies or refactor unrelated modules outside the 4 defect source files and their corresponding test/report files.
- Do not loosen any ADR `011`/`013` target, ESLint rule, or numeric tolerance.

---

## Execution & 3-Layer Verification Protocol
1. Create branch `feat/harden-fix-1-defects-1-to-4` from clean `main`.
2. Implement Defects #1–#4 cleanly and flip/add all regression tests.
3. **Perf & Fresh-Seed Verification:**
   - Run `packages/kernel/tests/property/booleans.prop.test.ts` 3 consecutive fresh-seed times (`0` failures, `0` leaks).
   - Run `npm run bench -- --no-write --skip-e2e` (or full `npm run bench` if updating scorecard) on desktop to verify **`P-03 <= 50 ms` p95** and **`P-07 <= 1,100 ms` med** (ADR `013` §7.1 ceiling) with `regression: PASS`.
4. **Layer 1 (Mandatory Headless Gate):** Run full `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle` `P-18`, headless `test:e2e`) — `0` errors, `0` warnings, `0` skipped tests, `P-13` `0` leaks.
5. **Layer 2 (Mandatory Desktop Hands-On Visual Regression per ADR `013` §6.6):**
   - Because `autosave-store.ts` and `sketch-session.ts` are `@sjcad/app` runtime files, run `npm run test:handson -- --trace` on desktop (outside sandbox if needed for Wayland) across all 5 milestone scripts (`01`–`05`).
   - Confirm **`27/27 PASS` at `0.0000%` (`0 px`) diff**, `0` golden PNG edits, and `0` console/page/WebGL errors.
   - Commit the dated report at `docs/handson/reports/<YYYY-MM-DD>-harden-fix-1-<shortsha>.md` citing real per-step diffs and UI verifications.
6. **Layer 3 (GitHub Actions CI) & Independent `@verifier` Audit:**
   - Push PR (`gh pr create`), watch `.github/workflows/ci.yml` (`coverage` + `verify`) pass green, and have `@verifier` independently certify `PASS`.
7. **Merge & Close-Out (Lift ADR `013` Feature Hold):**
   - Merge PR to `main`.
   - Write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-fix-1.md`.
   - Move all 5 triaged entries (Defects #1–#4 and `P-07`) to `## Processed Injected Notes` in `docs/prompts/INBOX.md`.
   - Update `docs/handoffs/CURRENT-STATE.md` and `docs/roadmap/MASTER-ROADMAP.md` marking the **ADR `013` Feature Hold LIFTED**.
   - Advance **`docs/prompts/NEXT-CHAT.md`** to launch **Wave 1 Multi-Team Mode** (`docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`: Tracks **A `M3.2`**, **B `M3.3`**, **D `AOT-MATH-1`**, **E `M3.4a-CORE`** in parallel; Track C `INFRA-BENCH-2` already merged), followed by `INFRA-BENCH-3`.

---

## Zero-Compaction Context Budget Rule
Target **45–60% context** (hard handoff ceiling: **70% context**; never compact).

---

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (All 4 Defects Fixed & Repros Flipped):** All 4 defect fixes land in their exact scoped files; all 4 flipped regression tests pass; `overlappingHistorySimplifyPairArb` re-enables `'sphere'` and passes 3 consecutive fresh-seed `booleans.prop.test.ts` runs with `P-13` `0` JS/WASM leaks.
- **Check 2 (Zero Perf, Lint, Bundle, or Visual Regression):** Desktop `P-03 <= 50 ms` p95 & `P-07 <= 1,100 ms` med; `npm run verify` passes (`Q-04` `0` warnings, `P-18` PASS); Layer 2 desktop `npm run test:handson` passes `27/27` (`0.0000%` diff, `0` golden changes) with committed report; `NORTH-STAR.md` and `bench-perf.ts` remain untouched.
- **Check 3 (CI, Audit & Clean Hold Lift):** `@verifier` certifies `PASS`; GitHub Actions CI passes on PR & `main`; `INBOX.md`, `CURRENT-STATE.md`, `MASTER-ROADMAP.md`, session handoff, and `NEXT-CHAT.md` cleanly lift the ADR `013` feature hold and queue Wave 1 (`Tracks A, B, D, E`).
