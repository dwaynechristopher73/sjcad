# Queued Builder Prompt — `HARDEN-3` (Fresh-Seed Property-Based Tests for Sketch Solver & Booleans)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§4, §8, §9 `Q-03`), `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/009-live-browser-and-ci-verification.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-3` (Fresh-Seed Property-Based Tests — Strictly After `INFRA-BENCH-2` & `HARDEN-4` Merge)
- **Target Git Branch:** `feat/harden-3-property-based-tests` (create from green `main` after BOTH `INFRA-BENCH-2` and `HARDEN-4` merge)
- **Slice Classification:** `kernel-only` (property tests & `fast-check` dependency only; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `013` Metric Exit Gates:** **`Q-03`** (fresh-seed property tests passing, seed printed on failure, permanent `regressions.test.ts`), **`P-13`** (`0` leaked JS & WASM handles).

## Goal
Based on the repository context and ADR `013` §4 above, install `fast-check@^4.10.2` in `@sjcad/kernel`, reuse `INFRA-BENCH-2`'s sketch and boolean test generators, and write fresh-seed property-based tests asserting algebraic and geometric invariants that `S-07` and `F-04` do not assert — printing the failing seed/path automatically and establishing a permanent regression file for every failing seed discovered.

## Exact Scope & File Plan
### 1. Dependency & Shared Generator Reuse (`packages/kernel`)
- `packages/kernel/package.json` & `package-lock.json`: add `"fast-check": "^4.10.2"` to `devDependencies`.
- Inspect `INFRA-BENCH-2`'s sketch and boolean test generators (from merged `packages/kernel/tests/bench-group-s-robustness.test.ts` and `bench-group-f-robustness.test.ts`): extract/import reusable generator helpers cleanly into `packages/kernel/tests/property/generators.ts` (avoiding duplicate generator logic while keeping `S-07` and `F-04` tests untouched and green).

### 2. Fresh-Seed Property Suites (`packages/kernel/tests/property/`)
Every `fc.assert(...)` call MUST use a **fresh random seed on every run** (pass `seed` ONLY when `process.env['SJCAD_FC_SEED']` is explicitly set for local replay) and let `fast-check` print `{ seed, path, counterexample }` on any failure:
- `packages/kernel/tests/property/sketch-solver.prop.test.ts` (NEW — invariants `S-07` does NOT assert):
  1. **SE(2) Rigid-Body Invariance:** Translating (`dx, dy`) and rotating (`theta`) a constrained sketch + initial guess produces an identically valid solve with equivalent solved edge lengths/angles and residual `<=` profile tolerance (for rotation/translation-invariant constraints).
  2. **Constraint-Order Permutation Invariance:** Shuffling the input `constraints` array yields equivalent solved geometry and identical `status` (`solved` / `overconstrained` / `conflicting`).
  3. **Idempotency:** Feeding a converged sketch solution back into `solve()` converges in `<= 1` iteration with displacement `<= 1e-6 mm` (machining/horology) or `<= 1e-4 mm` (leather).
  4. **Uniform Scale Equivariance:** Scaling all sketch coordinates and dimensional values by `k > 0` scales the solved point coordinates by `k` within tolerance.
- `packages/kernel/tests/property/booleans.prop.test.ts` (NEW — invariants `F-04` does NOT assert; keep `numRuns` sized so runtime stays `< 20 s` in CI):
  1. **Commutativity:** `|V(A ∪ B) - V(B ∪ A)| <= tol` and `|V(A ∩ B) - V(B ∩ A)| <= tol` with `isValidShape === true`.
  2. **Inclusion-Exclusion Volume Conservation:** `|V(A ∪ B) + V(A ∩ B) - (V(A) + V(B))| <= tol` across randomly generated overlapping primitives/extrusions.
  3. **Subtraction Partition:** `|V(A \ B) + V(A ∩ B) - V(A)| <= tol` (when `A \ B` is non-empty).
  4. **Strict `P-13` Handle Leak Guard:** After every property run and in `afterAll`, assert `kernel.getActiveShapeCount() === 0 && kernel.getWasmShapeCount() === 0`.
- `packages/kernel/tests/property/regressions.test.ts` (NEW):
  - Permanent fixed-seed regression suite (`{ seed, path, endOnFailure: true }` or minimized explicit fixtures) with clear header documenting the mandatory rule: every failing seed found in local or CI runs is permanently added here alongside its fix. Include at least 2 seeded boundary fixtures proving the replay harness works deterministically.

## Non-Goals (Anti-Scope-Drift)
- Do not weaken tolerances or replace `S-07`/`F-04` fixed corpora (property tests add to them).
- Do not modify `packages/app/**` or `packages/kernel/src/**` runtime logic.
- Do not exceed `25 s` total runtime for the new property suites in Vitest on desktop so `npm run verify` remains fast on CI.

## Defect-Discovery Rule
If a fresh-seed property test exposes a real solver or boolean bug in `packages/kernel/src/`, **do not weaken the invariant or hide the seed**: record the exact failing `{ seed, path, counterexample }` in the handoff report (and as a documented reproducing test / tracked finding for `@planner` to schedule a fix slice).

## Zero-Compaction Context Budget Rule
- Target **45–60% context** (hard ceiling: **70% context**; never compact).

## Execution & Verification Protocol
1. Confirm `INFRA-BENCH-2` and `HARDEN-4` are merged on `main`, then create/switch to `feat/harden-3-property-based-tests`.
2. Install `fast-check@^4.10.2`, build `tests/property/{generators,sketch-solver.prop,booleans.prop,regressions}.test.ts`, and run them **3 consecutive times** to verify fresh seeds generate distinct inputs and pass cleanly with `0` leaks.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (including `npm run lint`) and verify `0` skipped tests, `0` lint errors, `P-13` `0` leaks, and `P-18` PASS.
4. **Layer 2:** Record `N/A (kernel-only slice)`.
5. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
6. Invoke `@verifier` to confirm fresh-seed execution (no hardcoded seed in `fc.assert`), novel invariants beyond `S-07`/`F-04`, and `P-13` zero leaks; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-3.md`, and emit copy-ready next-chat prompt for `HANDSON-1a`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Fresh-Seed & Novel Invariants):** `sketch-solver.prop.test.ts` and `booleans.prop.test.ts` run with fresh seeds on every run (printing seed/path on failure), reuse `INFRA-BENCH-2` generators, assert all listed invariants not covered by `S-07`/`F-04`, and pass 3 consecutive runs with `P-13` `0` leaks.
- **Check 2 (Regression Harness & Verify Gate):** `regressions.test.ts` proves deterministic `{ seed, path }` replay, `npm run verify` (incl. `npm run lint`) passes 100% headless inside CI budget, and `NORTH-STAR.md` is byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes; session finishes below 70% context with handoff report and next-chat prompt.
