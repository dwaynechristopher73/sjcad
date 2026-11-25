# ADR 013: Test-Strength Gates, Objective Coverage & Scripted Hands-On Visual Verification

> **ADR Numbering Note:** The outside read-only review audited `main` at `e7f931a` (before PR #16 `f8308ad` merged `docs/decisions/012-multi-team-wave-architecture.md`). This ADR is numbered **`013`** to preserve ADR `012` intact on `main` (`f8308ad`).

- **Status:** Accepted
- **Date:** 2026-11-24
- **Milestone:** Cross-Cutting Test-Hardening & Performance Remediation Hold (`HARDEN-0`, `HARDEN-1`, `HARDEN-2`, `HARDEN-4`, `HARDEN-3`, `HANDSON-1a`, `HANDSON-1b`, `PERF-1a`, `PERF-1b`) — blocking `M3.2` and Wave 1 feature tracks (`Track A`, `Track B`, `Track D`, `Track E`) until all 9 slices merge; `INFRA-BENCH-2` and `INFRA-BENCH-3` continue as measurement work.
- **Amends:** [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](./009-live-browser-and-ci-verification.md) (§1 Layer 2, §3 Builder vs. `@verifier` Execution Boundary) and [ADR 011: Competitive Benchmark Registry, Parity Tiers & Milestone Metric Gates](./011-competitive-benchmarks-and-parity-gates.md) (§1 Milestone Close Rule, §8 Metric Registry — adds `Group Q`).
- **Depends On:**
  - [NORTH-STAR.md](../architecture/NORTH-STAR.md) *(Immutable Charter — byte-identical)*
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)
  - [ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture](./004-autonomous-workflow-and-domain-architecture.md)
  - [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](./009-live-browser-and-ci-verification.md)
  - [ADR 011: Competitive Benchmark Registry, Parity Tiers & Milestone Metric Gates](./011-competitive-benchmarks-and-parity-gates.md)
  - [ADR 012: Multi-Team Parallel Wave Architecture & Modular Domain Workspace Topology](./012-multi-team-wave-architecture.md)
- **Grounded In:** Independent read-only audit findings `F1`–`F8` verified directly against `main` (`f8308ad`), `docs/benchmarks/SCORECARD.md` (`febd5d5`), `docs/handoffs/sessions/2026-11-23-infra-bench-1b.md`, `docs/handoffs/sessions/2026-11-24-m3-1c-2.md`, and settled owner decisions `Q1`–`Q5` (2026-11-24).

---

## Context

Because SJ Cad's `@builder` and `@verifier` agents share the same underlying model family, passing self-authored tests alone does not independently prove that the suite detects real regressions. A read-only audit of `main` (`e7f931a`, verified against `main` `f8308ad`) established eight concrete gaps:

| ID | Audit Claim | Verdict on `main` (`f8308ad`) | Settling Evidence |
| :--- | :--- | :---: | :--- |
| `F1` | No mutation testing or coverage measurement | `confirmed` | `package.json:12-29`, `packages/*/package.json`, `package-lock.json` (`@stryker-mutator/core` & `@vitest/coverage-v8` absent), `.github/workflows/ci.yml:36` (runs only `npm run verify`) |
| `F2` | `packages/app/src` (24 files, 20,193 lines) has no unit tests; only 12 Playwright tests in 7 specs | `confirmed` | `packages/app/src/` = 24 `.ts` files / `20,193` lines (`wc -l`); `0` `*.test.ts` files; `packages/app/package.json:19-23` lacks `vitest`; `packages/app/e2e/` = 7 specs / 12 tests |
| `F3` | Three `MUST-MATCH` metrics fail on `desktop` (`S-05`, `P-07`, `P-03`) with no fix slice queued despite ADR 011 milestone-block rule | `confirmed` | `docs/benchmarks/SCORECARD.md:9,46,52,56` (`S-05` `22,939.4 ms` p95 / `1,791.3 ms` @ 150 vars; `P-03` `51.852 ms` p95; `P-07` `1,028.14 ms`); ADR `011:29`; `MASTER-ROADMAP.md:43-45` marks `INFRA-BENCH-1b` complete; `2026-11-23-infra-bench-1b.md:43` cites dense Jacobi SVD |
| `F4` | Randomized tests replay fixed seeds only; no fresh-input property testing | `confirmed` | `packages/kernel/tests/bench-group-s.test.ts:16,470,1018` (`0x5040_2026`, `0x5080_2026`) and `bench-group-f.test.ts:23,302,770` (`0xf060_2026`, `0xf070_2026`); `0` `Math.random` calls; `fast-check` absent in `package-lock.json` |
| `F5` | No linter; static checking is `tsc` strict only | `confirmed` | `package.json:12-29`, `package-lock.json` (`eslint`, `@biomejs/biome` absent), no linter config file in repo root |
| `F6` | Test code is ~14,550 lines vs 40,390 lines of source (0.36:1) | `stale` | PR #16 (`f8308ad`) scaffolded 5 domain packages + `feature-registry` + `wave-worktrees`; exact `main` (`f8308ad`) counts are `15,355` test lines (34 `*.test.ts`/`*.spec.ts`) vs `41,127` source lines (49 `packages/*/src/**/*.ts`) = **`0.373` ratio** (counts stale, low-ratio gap holds) |
| `F7` | Lock file pins EOL `vitest@3.2.7`; new test tooling may need a newer version | `confirmed` | `package-lock.json:1737-1738` pins `vitest@3.2.7` (`packages/*/package.json:20` requests `^3.1.0`); Vitest support policy places `3.2.x` past active maintenance |
| `F8` | Hands-on testing is unscripted, leaves no repo record, compares 0 screenshots, reads `window.__` hooks (15 lines), ran Layer 2 on `flash` in `M3.1c-2`, and never reruns earlier milestones | `confirmed` | `packages/app/e2e/*.spec.ts`: `60` `page.mouse`, `22` `page.keyboard`, `0` `toHaveScreenshot`, `15` `window.__` lines (`datums-patterns-loft-sweep.spec.ts:63-85`, `persistence-and-timeline.spec.ts:71-93`, `solid-dressing.spec.ts:28-34`); ADR `009:33`; `2026-11-24-m3-1c-2.md:5,36` |

### Owner Decisions Locked (`Q1`–`Q5`, 2026-11-24)
- **Q1 (Feature Hold Boundary):** Hold `M3.2` and Wave 1 feature tracks (`Track A`, `Track B`, `Track D`, `Track E`) until **every planned hardening and performance-remediation slice merges** (`HARDEN-0`, `HARDEN-1`, `HARDEN-2`, `HARDEN-4`, `HARDEN-3`, `HANDSON-1a`, `HANDSON-1b`, `PERF-1a`, `PERF-1b`). Measurement slices **`INFRA-BENCH-2`** and **`INFRA-BENCH-3`** continue unaffected.
- **Q2 (`S-05`, `P-07`, `P-03` Remediation):** Fix **now** before lifting the feature hold (`PERF-1a` for `S-05` sparse/WASM linear solver; `PERF-1b` for `P-03` single-feature rebuild & `P-07` 500-face boolean). ADR `011` targets are never loosened.
- **Q3 (Mutation Testing Cadence):** Run on **nightly schedule + `workflow_dispatch` + every milestone close** (`.github/workflows/mutation.yml`), keeping PR `npm run verify` well inside the 15-minute job limit.
- **Q4 (Threshold Governance):** Record the **first real run as baseline** and enforce **ratchet-upward-only** thereafter (matching ADR `011` §3). Never fabricate baseline percentages prior to execution.
- **Q5 (Hands-On Input Mechanism):** Drive hands-on tests with **real pointer and keyboard events in a headed Chromium window on desktop** (preserving ADR `009` §4's explicit non-goal against OS-level input synthesis such as `ydotool` / `wtype` so user desktop focus is never hijacked).

---

## Decisions

### 1. Kernel Mutation Testing (`Q-01`)
- **Tool:** StrykerJS (`@stryker-mutator/core@^10`, `@stryker-mutator/vitest-runner@^10`; optional `@stryker-mutator/typescript-checker@^10` verified during `HARDEN-1` install spike).
- **Two-Phase Mutation Scope:**
  - **Phase 1 (`HARDEN-1` — Mandatory Immediate Baseline):** All pure-TypeScript non-`occt-wasm` kernel modules:
    - `packages/kernel/src/sketch/solver/**`
    - `packages/kernel/src/sketch/profile-extractor.ts`
    - `packages/kernel/src/topology/topology-naming.ts`
    - `packages/kernel/src/datum/datum-geometry.ts`
    - `packages/kernel/src/document/**`
    - `packages/kernel/src/precision/**`
  - **Phase 2 (Post-Phase-1 Expansion):** `packages/kernel/src/adapter/occt-wasm-kernel.ts` (isolated Stryker profile with per-test coverage analysis and timeout tuning for WASM teardown) plus new headless domain packages (`@sjcad/interchange`, `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`, `@sjcad/cam`) as each gains non-smoke domain logic.
- **Surviving Mutant Governance:** Every surviving mutant in a targeted module must be resolved by one of two actions before a milestone closes:
  1. **Killed** by adding a focused deterministic test that catches the mutant, OR
  2. **Dispositioned** in `docs/benchmarks/mutation/surviving-mutants.md` with exact `file:line`, mutator name, mutant diff, and a written engineering rationale (e.g., equivalent mutant, unreachable defensive invariant guard, or non-observable optimization branch).
- **Execution Cadence & CI Budget (Owner Q3):** Mutation testing runs via `npm run test:mutation` (not inside PR `npm run verify`, preserving the 15-minute CI job cap) and executes automatically in `.github/workflows/mutation.yml` on:
  1. Nightly `schedule` cron (`0 6 * * *` UTC),
  2. Manual `workflow_dispatch`, and
  3. Every milestone close-out verification pass.
- **Threshold Policy (Owner Q4):** Initial baseline is `Unverified — needs spike` until `HARDEN-1` runs StrykerJS and writes `docs/benchmarks/mutation/<YYYY-MM-DD>-<commit>.json` + summary markdown. After that first recorded run, `thresholds.break` is locked to the recorded baseline (rounded down to the nearest integer percent) and may only ratchet upward.

### 2. Automated Coverage Reporting in CI (`Q-02`)
- **Tool:** Vitest V8 coverage provider (`@vitest/coverage-v8@^4`, matching `vitest@^4`).
- **Scope:** Reports line, branch, function, and statement coverage for:
  1. All 6 headless domain packages (`@sjcad/kernel`, `@sjcad/interchange`, `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`, `@sjcad/cam`), and
  2. `@sjcad/app` unit-testable modules (`HARDEN-2`).
- **Execution & CI Integration:** Expose root `npm run test:coverage` generating text summary + JSON summary (`coverage/coverage-summary.json`). `.github/workflows/ci.yml` executes coverage reporting (either within the `verify` job if total runtime stays `<= 10 min`, or as a parallel `coverage` job on `ubuntu-latest`) and publishes the summary to `$GITHUB_STEP_SUMMARY` plus downloadable artifact.
- **Threshold Policy (Owner Q4):** Initial figures are `Unverified — needs spike` until `HARDEN-1` (headless packages) and `HARDEN-2` (`@sjcad/app`) record their first real runs in `docs/benchmarks/coverage/`. Thereafter, coverage floors ratchet upward only.

### 3. Unit-Test Tier for `packages/app` (`HARDEN-2`)
- Add `vitest@^4` and `@vitest/coverage-v8@^4` to `packages/app/package.json` (`"test": "vitest run"`), with `packages/app/vitest.config.ts` (`environment: 'node'`, `include: ['tests/**/*.test.ts']`) and `packages/app/tsconfig.test.json`.
- Wire `npm run test --workspace=@sjcad/app` into root `package.json` `test:unit` (so every `npm run verify` runs `packages/app` unit tests automatically).
- **Module Classification (`packages/app/src/`, all 24 files audited on `main` `f8308ad`):**
  - **Tier A — Mandatory Headless Unit-Testable Modules (`HARDEN-2`, 9 modules):**
    1. `src/ui/state.ts` — app state transitions, selection/draft/unit/mode state machine
    2. `src/sketch/sketch-session.ts` — interactive 2D sketch state machine, tool flows, latest-wins drag throttling (mock `CadWorkerClient`)
    3. `src/sketch/sketch-snapping.ts` — snap candidate priority, threshold scaling, geometric inference
    4. `src/worker/protocol.ts` — typed RPC request/response guards & structured error payload contracts
    5. `src/worker/cad-client.ts` — request correlation, `CadWorkerError` wrapping (`topologyError` / `migrationError`), cancellation/error cleanup (mock `Worker`)
    6. `src/persistence/autosave-store.ts` — synchronous `localStorage` shadow + IndexedDB fallback, quota exhaustion handling, crash-recovery read precedence (injected/mocked storage adapters)
    7. `src/viewport/camera-views.ts` — Z-up orthographic/isometric camera vectors & bounding-box framing math (pure `three` math objects, zero WebGL context)
    8. `src/ui/m3-construct-drafts.ts` — draft defaults, active non-suppressed/non-rolled-back feature filtering, display-unit conversion & validation for all 7 construct/pattern/loft/sweep kinds
    9. `src/ui/m3-dressing-drafts.ts` — draft defaults, unit conversion & validation for fillet, chamfer, shell, boolean
  - **Tier B — Secondary Pure-Logic / Mockable Expansion (future slices):** `src/ui/dom.ts`, `src/viewport/topology-picker.ts` (projection/hit-distance math), `src/worker/cad.worker.ts` (RPC dispatch with mock `BRepKernel`).
  - **Tier C — Browser/WebGL/DOM-Bound (Verified by Playwright E2E + Layer 2 Hands-On Visual Scripts):** `src/main.ts`, `src/viewport/viewport.ts`, `src/viewport/datum-renderer.ts`, `src/viewport/reference-geometry.ts`, `src/sketch/sketch-overlay.ts`, `src/ui/feature-tree.ts`, `src/ui/property-manager.ts`, `src/ui/property-manager-construct.ts`, `src/ui/ribbon.ts`, `src/ui/timeline.ts`, `src/ui/view-cube.ts`, `src/ui/viewport-controls.ts`.

### 4. Fresh-Seed Property-Based Testing (`HARDEN-3`, `Q-03`)
- **Tool:** `fast-check@^4.10.2` (ESM + TypeScript 5.9 + Node 22 compatible; built-in `seed`, `path`, and `endOnFailure` replay).
- **Mandatory Fresh-Seed & Regression Contract:**
  1. Every property test runs with a **fresh seed on every execution** (omitting a fixed seed in `fc.assert`, unless `SJCAD_FC_SEED` is explicitly provided for local reproduction).
  2. On failure, `fast-check` prints the failing `seed`, `path`, and shrunk counterexample.
  3. Any real counterexample discovered must be added permanently as a **fixed deterministic regression test** (`{ seed, path, endOnFailure: true }` or minimized explicit fixture) in `packages/kernel/tests/property/regressions.test.ts` before the bug fix merges.
- **Generator Reuse & Novel Invariants:** `HARDEN-3` executes strictly **after `INFRA-BENCH-2` merges**, reusing its sketch and boolean generators and asserting algebraic/geometric invariants that `S-07` and `F-04` do not check:
  - **Sketch Solver (`packages/kernel/tests/property/sketch-solver.prop.test.ts`):** SE(2) rigid-body translation/rotation invariance of solved constraint residuals, constraint-order permutation invariance, solve idempotency (`solve(solve(x)) ≈ solve(x)`), uniform scale equivariance, and DOF/diagnostic monotonicity.
  - **B-Rep Booleans (`packages/kernel/tests/property/booleans.prop.test.ts`):** Commutativity of `booleanFuse` and `booleanIntersect` volumes (`|V(A∪B) - V(B∪A)| <= tol`), inclusion-exclusion conservation (`|V(A∪B) + V(A∩B) - V(A) - V(B)| <= tol`), subtraction bounds (`V(A \ B) + V(A ∩ B) = V(A)`), disjoint identity, `isValidShape === true`, and `P-13` zero JS/WASM handle leaks (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).

### 5. Static Linting in `npm run verify` (`HARDEN-4`, `Q-04`)
- **Tool:** ESLint (`eslint@^9`) + `typescript-eslint@^8` (`@eslint/js@^9`) using modern Flat Config (`eslint.config.mjs` at repo root).
- **Scope & Pipeline Placement:** Covers all 7 workspace packages (`packages/*/src/**`, `packages/*/tests/**`, `packages/app/e2e/**`, `packages/app/handson/**`, `scripts/**`). Added as `npm run lint` in root `package.json` and wired into `npm run verify` immediately after `typecheck`:
  ```
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e
  ```
- **Zero-Behavior-Change Baseline Rule:** `HARDEN-4` changes tests/lint config only (zero runtime behavior changes). Pre-existing lint findings on untouched legacy files are captured in an explicit tracked baseline/allowlist (e.g., `eslint.baseline.mjs` or scoped rule overrides with file paths and counts), while all new/modified code must pass with `0` errors and `0` warnings. Target execution time for `npm run lint` is `< 15 s` so CI stays comfortably inside the 15-minute cap.

### 6. Scripted Hands-On Visual Verification — Amending ADR 009 Layer 2 (`HANDSON-1a` & `HANDSON-1b`, `Q-05`)

This section **amends ADR 009 §1 (Layer 2) and §3**, replacing free-form unrecorded `/browser` playtests on UI-touching slices with committed, pixel-verified, hands-on visual scripts in the owner's reference manner:

1. **Committed Numbered Scripts (Specification + Executable Driver):**
   - Human-readable script specifications live at `docs/handson/scripts/<NN>-<slug>.md` (e.g., `01-workbench-m1.md`, `02-sketcher-m2.md`, `03-dressing-m3-1c1.md`, `04-persistence-timeline.md`, `05-construct-patterns-loft-sweep-m3-1c2.md`).
   - Every script consists of numbered steps; each step declares:
     - **Step ID** (e.g., `01-03`),
     - **Action** (exact real mouse clicks/drags, keystrokes, and visible UI controls),
     - **Expected On-Screen View** (concrete visual elements, 3D geometry, HUD/ribbon/tree state), and
     - **State Check** (observable UI readout such as volume, feature tree items, status badge, or error count — never internal private state).
   - Executable drivers live at `packages/app/handson/scripts/<NN>-<slug>.handson.ts`, invoked via root `npm run test:handson` (and per-script filter `-- --script=01`).
2. **Real Pointer & Keyboard Input Only (Owner Q5 — Preserving ADR 009 §4 Non-Goal):**
   - Hands-on scripts run against the real production-built app (`vite preview` on `http://127.0.0.1:4173`) in a **headed Chromium window** (`1280×720`, `deviceScaleFactor: 1`, `--ozone-platform-hint=auto` on Wayland) driven strictly via real pointer/mouse and keyboard events (`page.mouse`, `page.keyboard`, visible DOM clicks/typing).
   - **Zero Test-Hook / API Bypass Rule:** Hands-on scripts **MUST NEVER** call `window.__sjcadProject3D`, `window.__sjcadSketchProject`, internal Worker RPCs, or synthetic DOM state mutations. Every 3D pick, camera orbit, sketch click, and parameter edit happens through real mouse coordinates, ViewCube/orbit controls, and keyboard input on screen.
   - OS-level input synthesis (`ydotool`, `wtype`) remains an explicit non-goal (ADR `009` §4 stands).
   - **Live-Watchable Desktop Pacing & Remote Visibility (Owner Amendment 2026-11-24):**
     - **At the Desktop (Wayland/X11):** The harness defaults to human-watchable pacing (`SJCAD_HANDSON_SLOWMO`, default `250` ms; `--fast` or `SJCAD_HANDSON_SLOWMO=0` for full-speed runs), uses smooth multi-step pointer travel (`page.mouse.move(x, y, { steps: 12 })`), streams live step narration to stdout, updates the browser window titlebar (`document.title` only — **zero** viewport/DOM pixel mutation), and supports optional checkpoint dwell (`SJCAD_HANDSON_PAUSE_MS`, default `0`). Because default terminal sandboxes hide `/run/user/<uid>/wayland-1`, agent-invoked headed runs execute outside the sandbox (`BypassSandbox: true`) or in a desktop terminal.
     - **Working Remotely (Away From Physical Monitor):** Every run writes per-step full-size PNGs in real time under `packages/app/handson-artifacts/<script-id>/<step-id>.png` (gitignored) and supports zero-extra-dependency Playwright Trace capture (`--trace` -> `trace.zip` with screenshot filmstrip & DOM timeline) plus optional `--video` (`recordVideo`, guarded by a Playwright `ffmpeg` presence check so missing `ffmpeg` never crashes a run). During Swarm or remote sessions, agents also surface full-size step screenshots in chat artifacts or via the Swarm UI `Screenshot: <path> | <caption>` timeline, and Antigravity's built-in `/browser` subagent remains available for ad-hoc live remote playtesting.
3. **Pixel-Diff Verdict, Goldens & Change Control:**
   - **Goldens Directory:** `docs/handson/goldens/<script-id>/<step-id>.png`.
   - **Reports Directory:** `docs/handson/reports/<YYYY-MM-DD>-<slice>-<commit>.md` (committed per UI-touching PR).
   - **Comparison Engine & Tolerance:** Pixel comparison via `pixelmatch` / Playwright screenshot comparison (`@playwright/test@1.65.1`) with initial desktop tolerance **`threshold: 0.15`** (YIQ per-pixel color tolerance for font/WebGL anti-aliasing) and **`maxDiffPixelRatio: 0.005`** (`0.5%` differing pixels max, fixed `1280×720` viewport, settled frame wait). Tolerance may only ratchet tighter after `HANDSON-1a` empirical calibration and may never be loosened without an owner-approved ADR amendment.
   - **New vs. Changed Goldens:** Any step lacking a committed golden is reported as **`NEW`** (never silently passed). A golden PNG may only be added or updated in an explicit commit whose commit message states `golden(<script-id>): approve|update <step-id> — <reason>` after full-size visual inspection.
4. **Mandatory Negative-Control Failure Proof (`--prove-failure`):**
   - Every pixel check must first be proved able to fail before its golden is accepted.
   - The harness provides a `--prove-failure` negative-control mode (e.g., blanking/hiding the target WebGL canvas or UI region, or comparing against an empty initial viewport frame) and records proof in the report that the pixel comparator **FAILS** on the blanked/missing view (`diffRatio > maxDiffPixelRatio`).
5. **Full-Size Model Visual Inspection & Per-Step Report:**
   - Every **`NEW`** or **`FAIL`** screenshot MUST be read at **full size** (via `read_file` on the PNG) by the **primary high-reasoning model** (Coordinator / `@verifier` — **never `flash` or `flash_lite`**!).
   - Each step receives an explicit per-step row and visual verdict in `docs/handson/reports/<YYYY-MM-DD>-<slice>-<commit>.md` naming concrete rendered details (3D solid silhouette, color/shading, ribbon/tree state, numeric readout, pixel diff ratio). Summary totals alone are never valid evidence.
6. **Mandatory Regression Rerun on Every UI-Touching Slice:**
   - Every UI-touching slice adds numbered hands-on steps for its new UI flows as it is built, proves each new pixel check can fail, approves new goldens via full-size primary-model reading, and **reruns every earlier milestone script (`01` through current)** at close-out.
   - A UI-touching PR merges only when **every step across every script reads `PASS`** with `0` console/page/WebGL errors.
   - Pure `kernel-only` slices record `Layer 2 Hands-On Visual QA: N/A (kernel-only slice)` unchanged from ADR `009`.
7. **`ci` Host Handling (Headless Runner Without Display):**
   - Hands-on runs require a desktop display (Wayland/X11 + GPU). When executed on host class `ci` (headless GitHub Actions `ubuntu-latest` with neither `WAYLAND_DISPLAY` nor `DISPLAY`), the harness exits cleanly with recorded status **`BLOCKED (ci host: no desktop display)`** rather than fabricating a pass or breaking `npm run verify`.
   - Deterministic Vitest and headless Playwright E2E remain mandatory in `ci` (`npm run verify`), while desktop Layer 2 hands-on execution + committed report (`docs/handson/reports/...`) is mandatory before PR merge for every UI-touching slice.

### 7. Hard Milestone Close Rule (Amending ADR 011 §1)
- **Zero-Failure Gate:** No milestone or slice owning ADR `011` `MUST-MATCH` metrics may be marked `COMPLETE` while **any** `MUST-MATCH` metric owned by that milestone (or an earlier milestone) is in `FAIL` status, **unless** an explicit owner-approved disposition is recorded in an ADR naming a blocking remediation slice and target deadline.
- **Immediate Disposition for `INFRA-BENCH-1b` Failures (`F3`):** Per Owner Q2, the three failing `INFRA-BENCH-1b` `MUST-MATCH` metrics recorded in `docs/benchmarks/SCORECARD.md` (`febd5d5`) — **`S-05`** (`22,939.4 ms` p95 @ 400 vars / `1,791.3 ms` @ 150 vars vs `<= 16 ms` / `<= 4 ms`), **`P-03`** (`51.852 ms` p95 vs `<= 50 ms`), and **`P-07`** (`1,028.14 ms` vs `<= 500 ms`) — are **NOT waived** during the hardening hold; they were scheduled immediately inside this hold as **`PERF-1a`** (`S-05` -> **PASS** `3.002 ms` / `3.433 ms` p95 in PR #27 `9755bf1`) and **`PERF-1b`** (`P-03` -> **PASS** `27.687 ms` p95 in PR #28 `22e1f55`; `P-07` empirically escalated under the Honest Ceiling Rule). No `ADR 011` target is loosened.

#### 7.1 Owner-Approved `P-07` Disposition on Stock `occt-wasm@5.18.1` (Locked `2026-11-24`)
- **Empirical Evidence (`PERF-1b`, `docs/handoffs/sessions/2026-11-24-perf-1b.md` §1B):** Desktop profiling (`AMD Ryzen 9 3950X`, `Node v26.13.1`, commit `d3cb675`) established that single-threaded `occt-wasm@5.18.1` exposes **no** `SetUseOBB` or `SetRunParallel` bindings (`node_modules/occt-wasm/dist/raw-types.d.ts:186-196`), that `occt.split` (`BOPAlgo_PaveFiller`) alone consumes `932.79 ms` (`~97.6%` of bare `occt.fuse` `955.46–1,168.44 ms`; official `npm run bench` `1,032.22 ms` med), and that `BooleanGlue.Shift`/`Full` corrupts crossing-plate volume by `+24.2%` (strictly forbidden).
- **Owner Decision (`2026-11-24`):**
  1. **Zero Target Weakening:** `P-07` remains **`MUST-MATCH`** with target **`<= 500 ms` med** in `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `packages/kernel/src/bench/metric-registry.ts`, and `packages/kernel/tests/bench-perf.ts`. `SCORECARD.md` continues reporting `P-07`'s real measured latency honestly.
  2. **Scoped Waiver for Stock `occt-wasm@5.18.1`:** `P-07` is explicitly waived from blocking the ADR `013` feature-hold lift and Milestone `M3`–`M4` closes while SJ Cad ships on stock single-threaded `occt-wasm@5.18.1`, **conditioned on** desktop `P-07` remaining **`<= 1,100 ms` med** (in addition to the existing `<= +25%` regression gate in `regression.ts`). Any desktop regression above `1,100 ms` med blocks PR merge immediately.
  3. **Blocking Remediation Slice & Target Deadline (`INFRA-WASM-1` -> `M5.1`):** Reaching `P-07 <= 500 ms` med is assigned to **`INFRA-WASM-1`** — a dedicated custom Emscripten `occt-wasm` build slice enabling OCCT `BOPAlgo_Options::SetUseOBB(Standard_True)` and evaluating `wasm32` pthreads (`SetRunParallel(Standard_True)` under COOP/COEP) plus optional `XCAFDoc_DimTolTool` bindings (`X-04`). **`INFRA-WASM-1` is a blocking exit prerequisite for closing Milestone `M5.1`** (prior to 500-part assembly clash benchmarking `P-15` in `M5.2`).

#### 7.2 ADR `013` Feature-Hold Lift Gate & Post-Hold Sequence (Locked `2026-11-24`)
- All **9/9** planned hardening & performance slices (`HARDEN-0`..`PERF-1b`) have merged green (`main` `22e1f55`), and `P-07` now has an explicit owner-approved ADR disposition (§7.1).
- The **sole remaining gate** before lifting the ADR `013` feature hold is merging **`HARDEN-FIX-1`** (`docs/prompts/queued-harden-fix-1.md`) green across all 3 ADR `009`/`013` layers (resolving Defects #1–#4 discovered under the Defect-Discovery Rule).
- **Owner-Approved Post-Hold Execution Sequence:** Immediately upon `HARDEN-FIX-1` green merge to `main`, the ADR `013` feature hold lifts and execution launches **Wave 1 Multi-Team Mode** (ADR `012`: Tracks **A `M3.2`**, **B `M3.3`**, **D `AOT-MATH-1`**, **E `M3.4a-CORE`** in parallel — Track C `INFRA-BENCH-2` is already merged on `main` `b21d1e3`), followed by **`INFRA-BENCH-3`** (PWA offline SW `E-01` + desktop viewport/Worker perf).

### 8. Verified Tooling & Compatibility Matrix

All existing versions are verified directly from `package-lock.json` (`f8308ad`); all new tooling versions are verified against current upstream documentation or explicitly marked `Unverified — needs spike`:

| Tool / Package | Role | Version / Target | Verified Compatibility (Node `>=22`, TS `5.9.3`, Vite `6.4.6`) | Upgrade / Spike Notes |
| :--- | :--- | :--- | :--- | :--- |
| `vitest` | Unit & benchmark runner | Upgrade `3.2.7` (EOL) -> **`^4`** | Verified: Vitest 4 requires Node `>=22.12.0` and aligns natively with `vite@^6` (`6.4.6` pinned) | Planned as isolated **`HARDEN-0`** slice across all 6 headless packages (`Vitest 5 + Stryker` = `Unverified — needs spike`, so target `^4`) |
| `@vitest/coverage-v8` | V8 code coverage | **`^4`** (matched to `vitest@^4`) | Verified: must match `vitest` major version (`^4`) | Installed in `HARDEN-1` (`kernel`/domain packages) & `HARDEN-2` (`@sjcad/app`) |
| `@stryker-mutator/core` + `@stryker-mutator/vitest-runner` | Kernel mutation testing | **`^10`** (latest cited `v10.1.1`) | Verified: `@stryker-mutator/vitest-runner` declares `peerDependencies.vitest: >=2.0.0` (supports Vitest 3 & 4) | `@stryker-mutator/typescript-checker@^10` & exact ESM workspace config = `Unverified — needs spike` (verified in `HARDEN-1` install spike) |
| `fast-check` | Property-based testing | **`^4.10.2`** (latest cited `v4.10.2`) | Verified: ESM + TypeScript + Node 22; native `seed`/`path`/`endOnFailure` replay | Installed in `HARDEN-3` (after `INFRA-BENCH-2` merges) |
| `eslint` + `@eslint/js` + `typescript-eslint` | Static linter in `verify` | `eslint@^9` + `typescript-eslint@^8` (latest cited `v8.74.0+`) | Verified: ESLint 9 supports Node `>=22.0.0`; `typescript-eslint` v8 natively supports ESLint 9 Flat Config & TypeScript 5.9 | Installed in `HARDEN-4`; `projectService` vs non-type-checked speed budget (`< 15 s`) validated during `HARDEN-4` spike |
| `@playwright/test` | Headless E2E & headed hands-on visual diff | **`1.65.1`** *(already pinned)* | Verified: built-in `toHaveScreenshot` / `pixelmatch` (`threshold`, `maxDiffPixelRatio`) | Standalone `pixelmatch`/`pngjs` helper (if used by hands-on CLI outside `playwright test`) = `Unverified — needs spike` (verified in `HANDSON-1a`) |

### 9. Extension of ADR 011 Metric Registry (`Group Q` — Test-Strength & Quality Gates)

Mutation score, coverage, property-based testing, linting, and hands-on visual verification **join the ADR 011 metric registry** as **`Group Q` (5 metrics: `Q-01`–`Q-05`)**, expanding the registry from `107` to **`112` metrics** (`79 MUST-MATCH` | `25 BEAT` | `8 DECLARED-GAP`) when `HARDEN-1` updates `packages/kernel/src/bench/metric-registry.ts`:

| ID | Metric | Target | Tier | Gate | Host | Owner Slice | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `Q-01` | Pure-TS kernel mutation score (StrykerJS; Phase 2 adds adapter) | Record baseline in `HARDEN-1`, then ratchet upward only; every survivor killed or dispositioned | `MUST-MATCH` | `bench` *(nightly / close)* | `any` | `HARDEN-1` | `[C]` Unverified — needs spike |
| `Q-02` | Headless domain + `@sjcad/app` unit line/branch coverage (V8) | Record baseline in `HARDEN-1`/`HARDEN-2`, then ratchet upward only | `MUST-MATCH` | `verify` *(CI coverage report)* | `any` | `HARDEN-1` / `HARDEN-2` | `[C]` Unverified — needs spike |
| `Q-03` | Fresh-seed property-based invariants (solver + booleans) & permanent regression log | `100%` pass on fresh seed every run; `0` unfixed failing seeds | `BEAT` | `verify` | `any` | `HARDEN-3` | `[C]` Unverified — needs spike |
| `Q-04` | Workspace ESLint + `typescript-eslint` static gate | `0` new errors/warnings above tracked baseline; `< 15 s` runtime | `MUST-MATCH` | `verify` | `any` | `HARDEN-4` | `[C]` Unverified — needs spike |
| `Q-05` | Scripted hands-on visual verification (`01`..current milestone, zero `window.__` hooks, blank-draw failure-proved) | `100%` steps `PASS` within `maxDiffPixelRatio <= 0.005` / `threshold 0.15`; `0` unapproved `NEW` views | `MUST-MATCH` | `bench` *(Layer 2 desktop; `BLOCKED` on headless `ci`)* | `desktop` | `HANDSON-1a` / `HANDSON-1b` | `[C]` Unverified — needs spike |

---

## Sequenced Hardening & Remediation Slice Plan (9 Bounded Slices)

Every slice is bounded to **25–65% context** (hard 70% ceiling) with disjoint file ownership and binary exit gates. Splitting and reordering justifications vs. the initial 6-item list:
1. **Added `HARDEN-0` (`Vitest 4 Upgrade`):** `F7` confirmed `vitest@3.2.7` is EOL; separating the major Vitest upgrade across all 6 headless packages isolates lockfile/runner migration risk from `HARDEN-1` and `HARDEN-2`.
2. **Reordered `HARDEN-4` (`Linter`) ahead of `HARDEN-3`, `HANDSON-1a/b`, and `PERF-1a/b`:** Enforcing ESLint in `npm run verify` immediately after `HARDEN-2` ensures all new property tests, hands-on harness code, and sparse-solver code are linted from line 1.
3. **Split `HANDSON-1` -> `HANDSON-1a` + `HANDSON-1b`:** Writing the headed-Chromium runner + blank-draw proof + inspecting 20+ full-size golden PNGs across 5 milestones in a single session would exceed the 70% context ceiling. Splitting `M1`–`M2` (`HANDSON-1a`) from `M3.1c-1`/`INFRA-PERSIST-1`/`M3.1c-2` + full `01`–`05` regression (`HANDSON-1b`) keeps both sessions at 50–65% context.
4. **Split `PERF-1` -> `PERF-1a` (`S-05` Sparse/WASM Solver) + `PERF-1b` (`P-03` & `P-07` Rebuild/Boolean Perf):** Gives 100% disjoint file ownership (`sketch/solver/*` vs `document-session.ts` + `occt-wasm-kernel.ts`), allows parallel execution after `HARDEN-3`/`HARDEN-4`, and isolates algorithmic solver work from OCCT profiling.

| Seq | Slice ID | Branch | Class | Prerequisite | Queued Prompt |
| :---: | :--- | :--- | :---: | :--- | :--- |
| *(active)* | `INFRA-BENCH-2` | `feat/infra-bench-2-corpora-pdq-and-robustness` | `kernel-only` | `main` (`083ed2c`/`f8308ad`) | `docs/prompts/active-session.md` *(untouched)* |
| *(meas.)* | `INFRA-BENCH-3` | `feat/infra-bench-3-pwa-and-viewport-perf` | `UI-touching` | `INFRA-BENCH-2` | Existing measurement work (continues) |
| **1** | **`HARDEN-0`** | `feat/harden-0-vitest-4-upgrade` | `kernel-only` | `INFRA-BENCH-2` merged | `docs/prompts/queued-harden-0.md` |
| **2** | **`HARDEN-1`** | `feat/harden-1-coverage-and-mutation` | `kernel-only` | `HARDEN-0` | `docs/prompts/queued-harden-1.md` |
| **3** | **`HARDEN-2`** | `feat/harden-2-app-unit-tests` | `kernel-only`* | `HARDEN-0` (after `HARDEN-1` lockfile) | `docs/prompts/queued-harden-2.md` |
| **4** | **`HARDEN-4`** | `feat/harden-4-eslint-verify-gate` | `kernel-only` | `HARDEN-2` | `docs/prompts/queued-harden-4.md` |
| **5** | **`HARDEN-3`** | `feat/harden-3-property-based-tests` | `kernel-only` | `INFRA-BENCH-2` + `HARDEN-4` | `docs/prompts/queued-harden-3.md` |
| **6** | **`HANDSON-1a`** | `feat/handson-1a-harness-and-m1-m2` | `UI-touching` | `HARDEN-4` | `docs/prompts/queued-handson-1a.md` |
| **7** | **`HANDSON-1b`** | `feat/handson-1b-m3-scripts-and-regression` | `UI-touching` | `HANDSON-1a` | `docs/prompts/queued-handson-1b.md` |
| **8** | **`PERF-1a`** | `feat/perf-1a-sparse-sketch-solver` | `kernel-only` | `HARDEN-3` | `docs/prompts/queued-perf-1a.md` |
| **9** | **`PERF-1b`** | `feat/perf-1b-rebuild-and-boolean-perf` | `kernel-only` | `HARDEN-4` *(parallelizable w/ `PERF-1a`)* | `docs/prompts/queued-perf-1b.md` |

*\*`HARDEN-2` adds unit tests and Vitest config to `packages/app` with zero UI/rendering behavior change; Layer 2 is explicitly `N/A (no UI behavior change)`.*

---

## Defect-Discovery Rule During Hardening
Hardening slices (`HARDEN-0`..`HARDEN-4`, `HANDSON-1a`, `HANDSON-1b`) change **tests, harness, and tooling only**. Whenever a newly added unit test, property test, mutation-killing test, or hands-on visual step exposes a real product defect in existing code, the Builder **does not silently weaken the assertion or sneak an unreviewed fix into the hardening slice**: it records the defect in its handoff report with a concrete reproducing failing test (or marked `FAIL` step), and `@planner` queues a dedicated fix slice.

---

## Consequences
- **Positive:** Replaces self-graded test confidence with objective mutation testing, V8 coverage, fresh-seed property checking, strict linting, and pixel-verified hands-on visual verification with blank-draw failure proofs; eliminates all open `INFRA-BENCH-1b` `MUST-MATCH` failures before `M3.2` and Wave 1 feature tracks begin.
- **Trade-offs:** Pauses new feature development (`M3.2` and Wave 1 feature tracks) for 9 focused hardening/perf slices (`HARDEN-0`..`PERF-1b`); adds ~1.5–3 MB of committed `1280×720` golden PNGs under `docs/handson/goldens/` as milestone scripts grow; requires desktop headed Chromium execution for UI-touching PR close-out (honestly recorded as `BLOCKED` on headless `ci`).
