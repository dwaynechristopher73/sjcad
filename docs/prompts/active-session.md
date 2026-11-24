## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
4. Relevant Research & Audit: `docs/research/R6-competitive-benchmarks-and-parity-targets.md`, `docs/benchmarks/R6-AUDIT.md`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `INFRA-BENCH-1a` (first half of `INFRA-BENCH-1`, split into `1a` + `1b` per ADR `011` for the 40–65% context budget)
- **Target Git Branch:** `feat/infra-bench-1a-harness-and-group-k` (create from current green `main`)
- **Slice Classification:** `kernel-only` (ADR `009` Layer 2 is explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`

## Goal
Based on the repository context, ADR `011`, and `R6-AUDIT.md` above, build SJ Cad's headless competitive benchmark harness core (107-metric registry, report/host-fingerprint schema, real-run `SCORECARD.md` generator, and `npm run bench` script), add the minimal `BRepKernel` read/primitive/determinism port extensions approved in ADR `011` §7, and implement and pass all 10 `INFRA-BENCH-1a` Group `K` accuracy/validity/determinism gates (`K-01`–`K-06`, `K-08` STEP, `K-09`–`K-11`) plus hardened `P-13` WASM arena handle-leak enforcement, publishing SJ Cad's first non-fabricated JSON report and `docs/benchmarks/SCORECARD.md`.

## Mandatory 15-Minute Opening Spikes (Execute First)
1. **Spike 1 (`K-04` `toBREP()` Tolerance Parser):** Verify on a real `occt-wasm@5.18.1` chained-boolean solid that `occt.toBREP(handle)` returns exact `Ve` / `Ed` / `Fa` tolerance fields inside `checkpoint()`/`releaseSince(mark)` with zero handle leaks (`occt.shapeCount` unchanged), and lock the parser unit test.
2. **Spike 2 (`vitest bench` CLI Integration):** Verify `./node_modules/.bin/vitest bench --run` (installed `vitest@3.2.7` / `tinybench@2.9.0`) executes cleanly inside `@sjcad/kernel` and wire the root `npm run bench` script cleanly (falling back to a plain timed Vitest runner only if `vitest bench` JSON output lacks raw samples).

## Exact Scope & File Plan (Disjoint Ownership Ready for Parallel Swarm)

### 1. Headless Benchmark Harness Core (`packages/kernel/src/bench/` + root `package.json`)
- `packages/kernel/src/bench/metric-registry.ts` (new, 100% headless, zero DOM/Three.js/`occt-wasm` imports):
  - Export `MetricGroup`, `MetricTier`, `MetricGate`, `SourceConfidence`, `HostClass`, `MetricSpec`, `METRIC_REGISTRY` (exact **107** unique entries matching ADR `011` §8: `75 MUST_MATCH`, `24 BEAT`, `8 DECLARED_GAP`, every `DECLARED_GAP` carrying non-empty `gapReason`, every `[B]`/`[C]` baseline preserving its tag & `Unverified — needs spike`), plus lookup helpers (`getMetricSpec`, `getMetricsByMilestone`, `getMetricsByGroup`).
- `packages/kernel/src/bench/report-schema.ts` (new, headless):
  - Export `HostFingerprint`, `MetricResult`, `BenchmarkReport` (`schemaVersion: '1.0.0'`), `computeBenchmarkSummary(registry, results)`, `buildHostFingerprint(...)`, and deterministic JSON serialization. Unmeasured metrics must populate `summary.notYetMeasured` and never count as passed.
- `packages/kernel/src/bench/scorecard.ts` (new, headless):
  - Export `renderScorecardMarkdown(report, registry)` generating `docs/benchmarks/SCORECARD.md` strictly from real `BenchmarkReport` data (Parity Score, Lead Score, Declared Gaps, Not Yet Measured count/list, and per-group measured rows). Never allow hand-written metric values.
- `packages/kernel/scripts/run-benchmarks.mjs` (or `.ts` executed via workspace script) + root `package.json` `"bench"` script:
  - Executes Vitest benchmark/metric JSON output, captures `HostFingerprint` (`os`, CPU model, logical cores, memory GB, Node version, `hostClass` via `CI=true` -> `'ci'` else `'desktop'`), writes `docs/benchmarks/results/<YYYY-MM-DD>-<shortCommit>-<hostClass>.json`, and regenerates `docs/benchmarks/SCORECARD.md`.

### 2. Minimal `BRepKernel` Port Extensions & Hardening (`packages/kernel/src/`)
- `packages/kernel/src/port/brep-kernel.ts`:
  - Add pure headless input/result types (`ConeParams`, `TorusParams`, `ShapeMaxTolerances`, `MassProperties` / `InertiaTensor3x3`) and port methods: `createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `importStep`, `getShapeMaxTolerances`, and `getWasmShapeCount` (keep all existing signatures backwards-compatible).
- `packages/kernel/src/adapter/occt-wasm-kernel.ts`:
  - Implement `createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `importStep`, and `getShapeMaxTolerances` (via `occt.toBREP(handle)` strictly inside `checkpoint()`/`releaseSince(mark)` with zero leaked handles).
  - Canonicalize `exportStep()` output to eliminate non-deterministic wall-clock `FILE_NAME` timestamps and monotonic `PRODUCT('Open CASCADE STEP translator ...')` counters so identical shapes produce 100% byte-identical STEP output across runs (`K-08`) while preserving valid ISO-10303-21 syntax across `AP203`, `AP214`, and `AP242`.
  - Harden `P-13`: expose `getWasmShapeCount()` returning `this.#occt.shapeCount` and ensure `getActiveShapeCount()` catches any divergence between `this.#handles.size` and `this.#occt.shapeCount` (or fails loud if native WASM handles leak past `releaseShape`/`dispose`).
- `packages/kernel/src/index.ts`:
  - Re-export the new `bench/` modules and `BRepKernel` port types.

### 3. Verification & Group K Metric Tests (`packages/kernel/tests/`)
- `packages/kernel/tests/bench-registry.test.ts` (new):
  - Asserts `METRIC_REGISTRY.length === 107`, unique IDs, exact tier totals (`75 MUST_MATCH`, `24 BEAT`, `8 DECLARED_GAP`), non-empty `gapReason` on every `DECLARED_GAP`, zero `[B]`/`[C]` presented without tag, and `renderScorecardMarkdown` marks unmeasured metrics as `not yet measured` and never inflates Parity/Lead pass counts.
- `packages/kernel/tests/bench-group-k.test.ts` (new — every Vitest test title starts with its metric ID per ADR `011` §2):
  - `K-01`: Smallest feature (`1e-3 / 1e-2 / 5e-2 mm` step) survives extrude -> cut -> fillet -> `exportStep` -> `importStep` round trip with dimension error `<= 1e-5 / 1e-4 / 1e-3 mm` (`Q1`).
  - `K-02`: Volume, surface area, and centroid of box, cylinder, cone, sphere, torus at `0.05 / 50 / 5,000 mm` vs closed form — respecting ratcheted limits (`<= 1e-10` planar / `<= 1e-9` curved on elementary `>= 50 mm`; `<= 1e-8 / 1e-7` full sweep).
  - `K-03`: 20-operation known-answer parametric part (extrudes, cuts, patterns, fillets) vs closed-form volume (`<= 1e-7` rel) & dimensions (`<= 1e-5 / 1e-4 / 1e-3 mm`, `Q1`).
  - `K-04`: Max vertex/edge/face tolerance via `getShapeMaxTolerances` after 50 chained booleans (`<= 1e-5 / 1e-4 / 1e-3 mm`, `Q1`).
  - `K-05`: Angular closure of 360-instance circular pattern & datum axis direction error (`<= 1e-11 rad`).
  - `K-06`: Repeat `K-03` translated `0`, `1 m`, and `10 m` from origin with identical pass limits.
  - `K-08`: Canonical STEP export bytes 100% identical across 3 independent runs (`AP203`, `AP214`, `AP242`).
  - `K-09`: Tessellation max chordal deviation on sphere, torus, and smooth-loft B-spline face `<=` profile `linearDeflectionMm` (`horology`/`machining`/`leather`).
  - `K-10`: Center of mass and 3×3 inertia tensor vs closed form (`<= 1e-6` rel).
  - `K-11`: `isValidShape` returns `true` for 100% of solid outputs across all 14 solid `FeatureKind`s in `DocumentSession`.
  - `P-13`: Explicit teardown assertion verifying `getActiveShapeCount() === 0` **and** `getWasmShapeCount() === 0`.
- Generate real baseline output via `npm run bench`: `docs/benchmarks/results/<YYYY-MM-DD>-<shortCommit>-desktop.json` and `docs/benchmarks/SCORECARD.md`.

## Non-Goals (Anti-Scope-Drift)
- Do not modify `packages/app/` (keep this slice 100% `kernel-only` + root `package.json` `bench` script).
- Do not implement Groups `S`, `F`, or timed Group `P` / post-build `P-18` (all belong to queued `INFRA-BENCH-1b`).
- Do not add corpus downloaders (`INFRA-BENCH-2`) or Playwright FPS tests (`INFRA-BENCH-3`).
- Do not add new runtime dependencies, modify `docs/architecture/NORTH-STAR.md`, or weaken any existing test tolerance or `PrecisionProfile` constant.
- Do not import `occt-wasm` outside `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`boundaries.test.ts` enforces this).

## Zero-Compaction Context Budget Rule
- Target completing `INFRA-BENCH-1a` within **40–65% context** (ideal for 3 parallel disjoint-file Swarm workers `builder-harness`, `builder-kernel-port`, `builder-group-k` in `workspace: "share"` worktrees + `verifier`).
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction. If approaching 70%, commit clean WIP on `feat/infra-bench-1a-harness-and-group-k`, write a handoff report using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Execution & Verification Protocol
1. Create and switch to `feat/infra-bench-1a-harness-and-group-k` from latest green `main`.
2. Run Spike 1 (`toBREP()` tolerance read-back) and Spike 2 (`vitest bench`), then implement the 3 modules above.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, `test:unit`, `build`, headless `test:e2e`) and `npm run bench` — confirm 100% pass, zero skipped tests, zero weakened tolerances, `getActiveShapeCount() === 0`, `getWasmShapeCount() === 0`, and generated `docs/benchmarks/SCORECARD.md` matching real run output.
4. **Layer 2 (Live Visual Browser Playtest):** Explicitly record `Layer 2 Live Browser Playtest: N/A (kernel-only slice)`.
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` and record preflight readiness (push/PR/CI merge handled in Coordinator wrap-up or before merge).
6. Invoke `@verifier` to independently audit `git diff` against ADR `009`, ADR `011`, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
7. Commit verified changes on `feat/infra-bench-1a-harness-and-group-k`, update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-infra-bench-1a.md`, and finish with a copy-ready `## Next Chat Prompt (Copy & Paste)` per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Accuracy):** `npm run verify` and `npm run bench` pass 100% headless with all 10 Group `K` tests (`K-01`–`K-06`, `K-08` STEP, `K-09`–`K-11`), registry integrity test (`107` unique IDs), and `P-13` (`getActiveShapeCount() === 0` AND `getWasmShapeCount() === 0`) passing at exact ADR `011` / `Q1` / ratcheted tolerances.
- **Check 2 (Boundary & Scope Guard):** `boundaries.test.ts` passes (zero DOM/Three.js imports in `packages/kernel`, zero `occt-wasm` imports outside `occt-wasm-kernel.ts`); `packages/app/` and `docs/architecture/NORTH-STAR.md` have zero diff; zero new runtime dependencies added.
- **Check 3 (Honesty & Handoff Guard):** `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/*.json` are generated strictly from real test output with `HostFingerprint` populated and all unmeasured metrics explicitly listed under `notYetMeasured` (never counted as pass); session finishes under 70% context with `@verifier` PASS and a complete handoff report.
