# Queued Builder Prompt — `PERF-1b` (`P-03` Rebuild & `P-07` 500-Face Boolean Remediation)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§7 Milestone Close Rule, Owner Q2), `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (`P-03`, `P-07`, `P-13`, `K-01`–`K-11`, `F-04`–`F-08`)
4. Reference baseline: `docs/benchmarks/SCORECARD.md` (`P-03` `51.852 ms` p95 / `49.243 ms` med vs `<= 50 ms`; `P-07` `1,028.14 ms` med vs `<= 500 ms`), `docs/handoffs/sessions/2026-11-23-infra-bench-1b.md` (§3), `packages/kernel/tests/bench-perf.ts` (`benchmarkP03SingleFeatureRebuild`, `benchmarkP07Boolean500FaceBodies`)
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `PERF-1b` (`P-03` Single-Feature Rebuild & `P-07` 500-Face Boolean Performance Remediation)
- **Target Git Branch:** `feat/perf-1b-rebuild-and-boolean-perf` (create from green `main` after `HARDEN-4` merges; 100% disjoint from `PERF-1a`)
- **Slice Classification:** `kernel-only` (document evaluation & OCCT adapter optimization only; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `011` / `013` Metric Exit Gates:**
  - **`P-03`** (`MUST-MATCH`, desktop `bench`): **`<= 50 ms` p95** on single-feature extrude+cut rebuild on 102-face body.
  - **`P-07`** (`MUST-MATCH`, desktop `bench`): **`<= 500 ms` median** on boolean union of two ~500-face bodies *(subject to honest-ceiling escalation rule below — never loosen target!)*.
  - Zero regression on **`K-01`–`K-11`**, **`F-03`–`F-08`**, **`P-04`–`P-08`**, **`P-13`** (`0` JS/WASM leaks), **`P-16`**, **`P-18`**, **`Q-04`** (lint).

## Goal
Based on the repository context and ADR `013` §7 above, profile the exact per-stage breakdown of **`P-03`** (`51.85 ms` p95 -> `<= 50 ms`) and **`P-07`** (`1,028.14 ms` med -> `<= 500 ms`), implement safe, leak-free optimizations in `DocumentSession` and `OcctWasmBRepKernel` that preserve 100% geometric validity and exact precision tolerances, and regenerate `docs/benchmarks/SCORECARD.md` strictly from real `npm run bench` output.

## Exact Scope & File Plan (100% Disjoint From `PERF-1a`)
### 1. Stage-Level Profiling First (Mandatory Before Code Edits)
Measure exact millisecond breakdown of `P-03` and `P-07` before changing code:
- **`P-03` Breakdown (`DocumentSession.execute(UPDATE_FEATURE)` on `feat-6` cut against 102-face `feat-4`):**
  - Measure separately: (a) sketch/profile cache lookup, (b) `extrude` tool creation, (c) `booleanCut` / `booleanOp` (including `simplifyResult`, `checkInverted`, `useOBB`, `glue`), (d) `TopologyTagTable` evolution indexing (`EvolutionData`), (e) `meshShape` tessellation of the modified 100+-face solid, (f) volume/bbox/face-descriptor inspection, and (g) any redundant recomputation on unchanged upstream features.
- **`P-07` Breakdown (`OcctWasmBRepKernel.booleanFuse(bodyA, [bodyB], fuzzyTol)` on two 502-face perforated plates):**
  - Inspect `packages/kernel/src/adapter/occt-wasm-kernel.ts` `booleanFuse` / `booleanOp` implementation and `node_modules/occt-wasm/` TypeScript definitions (`BOPAlgo` options: `simplify`, `useOBB`, `checkInverted`, `glue`, `nonDestructive`, `fuzzyValue`, redundant `isValidShape`/`toBREP` checks, or duplicate history tracking when `booleanFuse` does not request evolution history!).
  - **Honest Ceiling Rule (Zero Target Loosening):** If profiling proves that single-threaded `occt-wasm` `BOPAlgo_BOP` itself consumes `> 500 ms` even with optimal flags (e.g. `useOBB: true`, no redundant `unifySameDomain` / `checkInverted` / unused history overhead) without compromising `isValidShape`, `K-04` tolerances, or `F-04` robustness, **do NOT weaken `P-07` or fake the benchmark**: land all proven safe speedups (including `P-03` PASS and maximum safe `P-07` speedup), record the exact millisecond stage breakdown in the session handoff report, and escalate `P-07` to `@planner` / owner for an explicit ADR disposition.

### 2. Targeted Kernel Optimizations (`packages/kernel/src/`)
- `packages/kernel/src/document/document-session.ts` (EDIT):
  - Eliminate redundant work during single-feature `UPDATE_FEATURE` rebuilds (e.g., avoid re-meshing or re-inspecting untouched features, reuse unchanged cached sketch profiles/meshes/descriptors, avoid unnecessary full-tree scans).
- `packages/kernel/src/adapter/occt-wasm-kernel.ts` (EDIT — sole allowed `occt-wasm` file):
  - Optimize `booleanFuse` / `booleanCut` / `booleanIntersect` / `extrude` options (e.g. enable `useOBB` if supported & faster in `occt-wasm@5.18.1`, avoid collecting/converting unused `EvolutionData` arrays on non-history boolean calls, avoid redundant `unifySameDomain` passes where mathematically unnecessary) while preserving **100% `isValidShape`, `K-01`–`K-11`, `F-03`–`F-06`, `F-08` (warm == cold hash!), and `P-13` (`0` JS/WASM leaks)**.
- `packages/kernel/tests/`: add targeted regression tests verifying any new fast path preserves exact volume, face/edge topology tags, `F-08` warm==cold equivalence, and `P-13` zero leaks.

## Non-Goals (Anti-Scope-Drift)
- Do not touch `packages/kernel/src/sketch/solver/**` (owned by `PERF-1a`).
- Do not modify `packages/kernel/tests/bench-perf.ts` fixtures or loosen ADR `011` targets (`P-03 <= 50 ms`, `P-07 <= 500 ms`).
- Do not skip `isValidShape`, weaken tolerances, or introduce non-determinism across `F-07`/`F-08`/`K-08`.
- Do not touch `packages/app/**` or `docs/architecture/NORTH-STAR.md`.

## Zero-Compaction Context Budget Rule
- Target **45–60% context** (hard ceiling: **70% context**; never compact).

## Execution & Verification Protocol
1. Create/switch to `feat/perf-1b-rebuild-and-boolean-perf` from green `main` (post-`HARDEN-4`).
2. Profile `P-03` and `P-07` stage timings first and record exact numbers in your working notes/handoff.
3. Implement clean, deterministic optimizations in `document-session.ts` and `occt-wasm-kernel.ts`, verify `npm run bench` on desktop, and regenerate `docs/benchmarks/SCORECARD.md` + `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-desktop.json`.
4. **Layer 1 (Mandatory Headless Gate):** Run full `npm run verify` (`typecheck`, `lint`, `test:unit` incl. `K-01`–`K-11`, `F-03`–`F-08`, `HARDEN-3` property tests if merged, `build`, `check:bundle` `P-18`, headless `test:e2e`) with `0` skipped tests and `P-13` `0` leaks.
5. **Layer 2:** Record `N/A (kernel-only slice)`.
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
7. Invoke `@verifier` to audit `git diff`, unchanged `bench-perf.ts`, `F-08` warm==cold hash equality, `K-04` tolerance bounds, and real `SCORECARD.md` output; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-perf-1b.md`, and emit copy-ready next-chat prompt (lifting the ADR `013` feature hold if all 9 slices are merged & green!).

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Real Benchmark Remediation):** Real desktop `npm run bench` records **`P-03` PASS (`<= 50 ms` p95)** and **`P-07` PASS (`<= 500 ms` med)** (or, if `P-07` hits an irreducible single-threaded `occt-wasm` kernel wall, records exact per-stage empirical profile and maximum verified safe speedup for owner ADR disposition without modifying `bench-perf.ts` or loosening targets).
- **Check 2 (Correctness, Determinism & Leak Guard):** `K-01`–`K-11`, `F-03`–`F-08` (incl. `F-08` warm==cold hash), `P-13` (`0` JS/WASM leaks), `P-18`, `npm run lint`, and `boundaries.test.ts` all pass with zero weakened tolerances and `NORTH-STAR.md` byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes; session completes below 70% context with handoff report (including exact before/after stage profile) and next-chat prompt.
