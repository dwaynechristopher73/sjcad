# Queued Builder Prompt — `PERF-1a` (`S-05` Sparse/WASM Sketch Linear Solver Remediation)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§7 Milestone Close Rule, Owner Q2), `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (`S-01`, `S-04`, `S-05`, `S-07`), `docs/decisions/005-sketch-solver.md`
4. Reference baseline: `docs/benchmarks/SCORECARD.md` (`S-05` `150-var` p95 `1,791.3 ms` vs `<= 4 ms`; `400-var` p95 `22,939.4 ms` vs `<= 16 ms`), `docs/handoffs/sessions/2026-11-23-infra-bench-1b.md` (§3), `packages/kernel/tests/bench-perf.ts` (`benchmarkS05DragSolve`)
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `PERF-1a` (`S-05` Sketch Drag-Solve Latency Remediation — Sparse Linear Solve)
- **Target Git Branch:** `feat/perf-1a-sparse-sketch-solver` (create from green `main` after `HARDEN-3` merges; parallelizable with `PERF-1b` due to 100% disjoint file ownership)
- **Slice Classification:** `kernel-only` (pure-TS headless sketch solver internals; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology` (`<= 1e-6 mm`), `machining` (`<= 1e-6 mm` ratcheted), `leather` (`<= 1e-4 mm`)
- **ADR `011` / `013` Metric Exit Gates:**
  - **`S-05`** (`MUST-MATCH`, desktop `bench`): **`<= 4 ms` p95 at 150 coupled variables** AND **`<= 16 ms` p95 at 400 coupled variables** (zero target loosening!).
  - Zero regression on **`S-01`** (residuals), **`S-04`** (30 seeded fault diagnostics), **`S-07`** (200-sketch convergence + 0 drag branch flips), **`S-08`**, **`Q-01`** (mutation floor), **`Q-03`** (fresh-seed property tests), **`Q-04`** (lint), **`P-13`** (`0` leaks), **`P-18`** (bundle size `<= 0.5 MB` JS).

## Goal
Based on the repository context and ADR `013` §7 above, replace the `O(mn²)` dense Jacobi SVD bottleneck inside `packages/kernel/src/sketch/solver/` on coupled sketch solves and drags with a fast **sparse linear solver** (pure-TS CSR/CSC sparse Jacobian assembly + fill-reducing ordering e.g. Reverse Cuthill-McKee / Minimum Degree + sparse LDL^T / Cholesky damped Levenberg-Marquardt / Dogleg normal-equation solve — preserving exact dense SVD/QR fallback exclusively for tiny/singular rank-deficiency diagnostics when `S-04` redundancy/conflict attribution is requested), so **`S-05`** passes both **`<= 4 ms` p95 @ 150 vars** and **`<= 16 ms` p95 @ 400 vars** on desktop with zero accuracy or diagnostic regression.

## Exact Scope & File Plan (100% Disjoint From `PERF-1b`)
### `packages/kernel/src/sketch/solver/` (100% Headless — Zero DOM / Three.js / `occt-wasm`)
- `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` (NEW):
  - Pure TypeScript sparse CSC/CSR matrix representation (`Float64Array` / `Int32Array`), sparse $J^T J + \lambda I$ / $J J^T + \lambda I$ normal-equation builder using exact sparsity from `CompiledEquation.varIndices`, fill-reducing permutation (RCM / AMD), symbolic + numeric sparse Cholesky / LDL^T factorization & triangular solve (`O(n · bw²)` — sub-millisecond on 400-var trusses!).
  - Zero external runtime dependencies (keeps `P-18` App JS bundle bloat near `0 B`). *(Only evaluate a WASM linear solver if pure-TS sparse LDL^T cannot hit `<= 4 ms` / `<= 16 ms`, and confirm `P-18` headroom first.)*
- `packages/kernel/src/sketch/solver/dogleg-solver.ts` (EDIT):
  - Route well-conditioned / large component steps (e.g. `n >= 24`, including interactive `dragTarget` solves) through the sparse LM/Dogleg step without allocating `O(n²)` dense matrices or invoking `O(mn²)` Jacobi SVD on every Newton/Dogleg iteration.
  - Skip full dense `computeColumnPivotedQr` / `computeSvd` rank-deficiency analysis during converged non-diagnostic drag solves (`dragTarget` fast path when residual `<= solverToleranceMm`), while preserving 100% exact `S-04` redundant/conflicting constraint ID attribution whenever over-constrained/conflicting or diagnostics are required.
- `packages/kernel/src/sketch/solver/linear-algebra.ts` (EDIT only if shared helper needed; keep dense SVD/QR intact for small systems and exact `S-04` diagnostics).

### Verification Tests
- `packages/kernel/tests/sparse-linear-algebra.test.ts` (NEW): unit tests verifying sparse vs dense $A x = b$ equivalence (`<= 1e-12` error), singular/indefinite handling, RCM permutation round-trip, and zero NaN/Infinity leaks.
- Run full existing solver suites (`sketch-solver.test.ts`, `sketch-jacobian.test.ts`, `bench-group-s.test.ts`, `bench-group-s-robustness.test.ts`, `tests/property/sketch-solver.prop.test.ts`) AND `npm run bench` verifying **`S-05` PASS** on desktop (`<= 4 ms` @ 150 vars, `<= 16 ms` @ 400 vars).
- Regenerate `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-desktop.json` and `docs/benchmarks/SCORECARD.md` strictly from real `npm run bench` output.

## Non-Goals (Anti-Scope-Drift)
- Do not touch `packages/kernel/src/document/document-session.ts` or `packages/kernel/src/adapter/occt-wasm-kernel.ts` (owned by `PERF-1b`).
- Do not touch `packages/app/**` or `packages/kernel/tests/bench-perf.ts` benchmark definitions or ADR `011` targets.
- Do not weaken any solver residual tolerance (`<= 1e-6 / 1e-6 / 1e-4 mm`), skip any test, or degrade `S-04` conflict/redundancy IDs.

## Zero-Compaction Context Budget Rule
- Target **50–65% context** (hard ceiling: **70% context**; never compact).

## Execution & Verification Protocol
1. Create/switch to `feat/perf-1a-sparse-sketch-solver` from green `main` (post-`HARDEN-3`).
2. Implement `sparse-linear-algebra.ts` + sparse Dogleg/LM path in `dogleg-solver.ts` + unit tests.
3. Run `npm run bench` on desktop and confirm **`S-05` PASS** (`150-var p95 <= 4 ms`, `400-var p95 <= 16 ms`), regenerating `SCORECARD.md` from real output.
4. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `lint`, `test:unit` incl. `HARDEN-3` fresh-seed property tests, `build`, `check:bundle` `P-18`, headless `test:e2e`) AND `npm run test:mutation` (verify mutation score does not regress below baseline!).
5. **Layer 2:** Record `N/A (kernel-only slice)`.
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
7. Invoke `@verifier` to audit `git diff`, real `S-05` timings, unchanged benchmark harness, and zero regressions; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-perf-1a.md`, and emit copy-ready next-chat prompt for `PERF-1b` (or Wave 1 / `M3.2` resume if `PERF-1b` already merged).

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (`S-05` Real Pass):** Real desktop `npm run bench` run records **`S-05` PASS** (`150-var p95 <= 4 ms` AND `400-var p95 <= 16 ms`) in `docs/benchmarks/SCORECARD.md` with `bench-perf.ts` and ADR `011` targets untouched.
- **Check 2 (Accuracy, Diagnostics & Property Guard):** `S-01`, `S-04` (100% exact fault IDs), `S-07` (`>= 99.5%` convergence, `0` branch flips), `HARDEN-3` fresh-seed property tests, `npm run lint`, `P-13` (`0` leaks), and `P-18` (`<= 0.5 MB` JS) all pass with zero weakened tolerances.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes; `NORTH-STAR.md` is byte-identical; session completes below 70% context with handoff report and next-chat prompt.
