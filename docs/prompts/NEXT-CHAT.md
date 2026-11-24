# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #26 `HANDSON-1b` `3e5c384`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `PERF-1a` — `S-05` Sparse Sketch Linear Solver Remediation

You are operating as the **SJ Cad Primary Coordinator** executing **`PERF-1a`** from clean `main` (`3e5c384` + close-out docs commit — `7/9` ADR `013` hardening slices merged!):

- **Slice Brief:** `docs/prompts/queued-perf-1a.md`
- **Target Git Branch:** `feat/perf-1a-sparse-sketch-solver`
- **Classification:** `kernel-only` (pure-TS headless sketch solver internals under `packages/kernel/src/sketch/solver/`; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **ADR `011` / `013` Metric Exit Gates:**
  - **`S-05`** (`MUST-MATCH`, desktop `bench`): **`<= 4 ms` p95 at 150 coupled variables** AND **`<= 16 ms` p95 at 400 coupled variables** (currently `1,791.3 ms` / `22,939.4 ms` due to `O(mn²)` dense Jacobi SVD — zero target loosening!).
  - Zero regression on **`S-01`** (`<= 1e-6 / 1e-6 / 1e-4 mm`), **`S-04`** (100% exact 30-case fault/redundancy/conflict IDs), **`S-07`** (200-sketch convergence + `0` drag branch flips), **`S-08`**, **`Q-01`** (StrykerJS Phase 1 mutation score `>= 58.50%`, `thresholds.break: 58`), **`Q-03`** (fresh-seed property tests), **`Q-04`** (`0` ESLint errors/warnings), **`P-13`** (`0` JS/WASM leaks), and **`P-18`** (`<= 0.5 MB` App JS).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(open Defects #1–#4 remain queued for `@planner` triage before ADR `013` feature hold lift — do NOT fold unrelated defect fixes into `PERF-1a`)*
4. `docs/decisions/013-test-strength-gates.md` (§7 Milestone Close Rule, Owner Q2) & `docs/decisions/005-sketch-solver.md`
5. `docs/benchmarks/SCORECARD.md` & `packages/kernel/tests/bench-perf.ts` (`benchmarkS05DragSolve`)
6. `docs/prompts/queued-perf-1a.md`

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/perf-1a-sparse-sketch-solver`.
2. Stay strictly within `PERF-1a` file bounds (100% disjoint from `PERF-1b` — do NOT touch `document-session.ts`, `occt-wasm-kernel.ts`, `packages/app/**`, or `packages/kernel/tests/bench-perf.ts`):
   - Add pure-TS `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` (zero new runtime dependencies): sparse CSC/CSR representation, sparse normal-equation assembly (`J^T J + λI` / `J J^T + λI`) using `CompiledEquation.varIndices`, fill-reducing ordering (RCM / AMD), and symbolic/numeric sparse LDL^T / Cholesky factorization & solve.
   - Route coupled/large solver & drag steps in `packages/kernel/src/sketch/solver/dogleg-solver.ts` through the sparse LM/Dogleg solver while keeping dense SVD/QR intact for tiny/singular systems and exact `S-04` redundancy/conflict ID attribution.
   - Add `packages/kernel/tests/sparse-linear-algebra.test.ts` verifying sparse vs dense equivalence (`<= 1e-12`), singular/indefinite handling, RCM permutation round-trip, and zero NaN/Infinity leaks.
3. Run `npm run bench` on desktop confirming **`S-05` PASS** (`150-var p95 <= 4 ms` AND `400-var p95 <= 16 ms`) and regenerate `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-desktop.json` and `docs/benchmarks/SCORECARD.md` strictly from real run output.
4. **Layer 1 & Mutation Guard:** Run full `npm run verify` (`typecheck`, `lint`, `test:unit` incl. `HARDEN-3` fresh-seed property tests, `build`, `check:bundle` `P-18`, headless `test:e2e`) AND `npm run test:mutation` (confirming Phase 1 mutation score does not regress below `58%` break threshold).
5. **Layer 2:** Record `N/A (kernel-only slice)`.
6. **Layer 3 & Audit:** Certify with independent `@verifier`, open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
7. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-perf-1a.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`PERF-1b`** (`docs/prompts/queued-perf-1b.md`), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
