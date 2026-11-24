# Queued Builder Prompt — `HARDEN-1` (Headless V8 Coverage & Kernel Mutation Testing)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§1, §2, §8, §9), `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/009-live-browser-and-ci-verification.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-1` (Headless V8 Coverage, StrykerJS Kernel Mutation Harness & ADR `011` `Group Q` Registry)
- **Target Git Branch:** `feat/harden-1-coverage-and-mutation` (create from green `main` after `HARDEN-0` merges)
- **Slice Classification:** `kernel-only` (tooling, tests, CI workflows, and benchmark registry only; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `013` Metric Exit Gates:** **`Q-01`** (pure-TS kernel mutation baseline recorded), **`Q-02`** (headless coverage baseline recorded), plus `Group Q` (`Q-01`–`Q-05`) added to `metric-registry.ts`.

## Goal
Based on the repository context and ADR `013` above, install and configure Vitest V8 coverage (`@vitest/coverage-v8@^4`) across all 6 headless packages and StrykerJS (`@stryker-mutator/core@^10`, `@stryker-mutator/vitest-runner@^10`) targeting all non-`occt-wasm` kernel modules, wire nightly + `workflow_dispatch` mutation CI (`.github/workflows/mutation.yml`) and CI coverage reporting (`.github/workflows/ci.yml`), register `Group Q` (`Q-01`–`Q-05`) in `metric-registry.ts`, and record the first real coverage and mutation baselines under `docs/benchmarks/`.

## Exact Scope & File Plan
### 1. Coverage & Mutation Tooling (Disjoint Ownership)
- Root `package.json` & `package-lock.json`:
  - Add devDependencies: `@vitest/coverage-v8@^4`, `@stryker-mutator/core@^10`, `@stryker-mutator/vitest-runner@^10` (evaluate `@stryker-mutator/typescript-checker@^10` in a 10-min install spike; include only if clean and fast with TS 5.9 ESM).
  - Add scripts: `"test:coverage"` (runs V8 coverage across all 6 headless packages with JSON + text summary) and `"test:mutation"` (runs StrykerJS on `packages/kernel`). Keep `npm run verify` fast and well inside the 15-minute CI timeout.
- `packages/*/vitest.config.ts` (6 headless packages): enable V8 coverage configuration (`provider: 'v8'`, `reporter: ['text', 'json-summary']`, `include: ['src/**/*.ts']`, excluding type-only/index barrel noise only if justified).
- `packages/kernel/stryker.config.json` (NEW):
  - `testRunner: 'vitest'`, `coverageAnalysis: 'perTest'`, `reporters: ['json', 'clear-text', 'progress']`.
  - Phase 1 `mutate` list strictly covering pure-TS non-`occt-wasm` kernel modules:
    - `src/sketch/solver/**/*.ts`
    - `src/sketch/profile-extractor.ts`
    - `src/topology/topology-naming.ts`
    - `src/datum/datum-geometry.ts`
    - `src/document/**/*.ts`
    - `src/precision/**/*.ts`
  - Exclude `src/adapter/occt-wasm-kernel.ts` (Phase 2) and `src/bench/**` from Phase 1.
  - Lock `thresholds.break` to the first real measured baseline rounded down to integer percent (ratchet-upward-only per ADR `013` Q4).
- `.github/workflows/mutation.yml` (NEW):
  - Triggers: `schedule` (nightly `0 6 * * *` UTC) + `workflow_dispatch`.
  - Runs `npm ci` -> `npm run test:mutation`, uploads JSON/text report artifact, prints score to `$GITHUB_STEP_SUMMARY`.
- `.github/workflows/ci.yml`:
  - Add coverage reporting (either as a dedicated parallel `coverage` job or step inside `verify` only if total job runtime stays `< 10 min`) posting V8 coverage summary to `$GITHUB_STEP_SUMMARY` and uploading `coverage-summary.json`.

### 2. ADR 011 Registry Extension & Recorded Baselines
- `packages/kernel/src/bench/metric-registry.ts` + `packages/kernel/tests/bench-registry.test.ts`:
  - Register `Group Q` (`Q-01`–`Q-05` per ADR `013` §9; total `112` metrics: `79 MUST-MATCH`, `25 BEAT`, `8 DECLARED-GAP`). Update existing registry count assertions cleanly.
- `docs/benchmarks/coverage/<YYYY-MM-DD>-<commit>-headless.json` & `docs/benchmarks/coverage/README.md` (NEW): record real first-run V8 coverage numbers across all 6 headless packages (zero fabricated figures).
- `docs/benchmarks/mutation/<YYYY-MM-DD>-<commit>-kernel-pure.json` & `docs/benchmarks/mutation/surviving-mutants.md` (NEW): record real first-run StrykerJS mutation score and triage top surviving mutants (kill high-value survivors with new deterministic kernel tests in `packages/kernel/tests/`, or list remaining survivors in `surviving-mutants.md` with file:line + written rationale).

## Non-Goals (Anti-Scope-Drift)
- Do not modify `packages/app/**` (app Vitest unit tier is `HARDEN-2`).
- Do not mutate `packages/kernel/src/adapter/occt-wasm-kernel.ts` in Phase 1 (deferred to Phase 2 after pure-TS baseline lands).
- Do not run StrykerJS inside PR `npm run verify` (nightly + `workflow_dispatch` + milestone close per Owner Q3).
- Do not modify `packages/kernel/src/` geometry/solver behavior to chase coverage or kill mutants (follow Defect-Discovery Rule below).

## Defect-Discovery Rule
Hardening slices change tests and tooling only. If a mutation-killing test exposes a real product defect in `packages/kernel/src/`, record the finding with a reproducing test in the handoff report for `@planner` to queue a fix slice; never weaken assertions.

## Zero-Compaction Context Budget Rule
- Target **45–60% context** (hard ceiling: **70% context**; never compact). If Stryker runtime is long, use `--concurrency` and summarize mutation output cleanly rather than dumping raw logs into context.

## Execution & Verification Protocol
1. Create/switch to branch `feat/harden-1-coverage-and-mutation` from green `main` (post-`HARDEN-0`).
2. Install `@vitest/coverage-v8@^4` and StrykerJS `^10`, configure V8 coverage + `stryker.config.json`, run real baseline measurements, and record outputs under `docs/benchmarks/{coverage,mutation}/`.
3. Register `Group Q` (`Q-01`–`Q-05`) in `metric-registry.ts` and add `.github/workflows/mutation.yml` + CI coverage reporting.
4. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify`, `npm run test:coverage`, and `npm run test:mutation` — verify `0` skipped tests, `0` weakened tolerances, `boundaries.test.ts` PASS, `P-13` `0` leaks, and `P-18` PASS.
5. **Layer 2:** Record `N/A (kernel-only slice)`.
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass, and verify `.github/workflows/mutation.yml` syntax/dispatch if appropriate.
7. Invoke `@verifier` to audit `git diff` and recorded real baselines, then update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-1.md`, and emit copy-ready next-chat prompt for `HARDEN-2`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Real Baselines Recorded):** `npm run test:coverage` and `npm run test:mutation` execute cleanly and persist real, non-fabricated baseline artifacts in `docs/benchmarks/coverage/` and `docs/benchmarks/mutation/` with `thresholds.break` locked to the real mutation floor and `Group Q` (`Q-01`–`Q-05`) registered in `metric-registry.ts`.
- **Check 2 (CI & Boundary Guard):** `npm run verify` passes 100% headless inside the 15-min CI budget (Stryker runs only in `.github/workflows/mutation.yml`), `packages/app/**` has zero diff, `boundaries.test.ts` passes, and `NORTH-STAR.md` is byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 CI is green; session finishes below 70% context with `surviving-mutants.md`, handoff report, and next-chat prompt.
