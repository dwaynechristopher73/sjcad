# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #27 `PERF-1a` `9755bf1`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `PERF-1b` — `P-03` Single-Feature Rebuild & `P-07` 500-Face Boolean Remediation

You are operating as the **SJ Cad Primary Coordinator** executing **`PERF-1b`** — the **final (`9/9`) ADR `013` hardening & performance-remediation slice** — from clean `main` (`9755bf1` + close-out docs commit):

- **Slice Brief:** `docs/prompts/queued-perf-1b.md`
- **Target Git Branch:** `feat/perf-1b-rebuild-and-boolean-perf`
- **Classification:** `kernel-only` (document evaluation & OCCT adapter optimization only; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **ADR `011` / `013` Metric Exit Gates:**
  - **`P-03`** (`MUST-MATCH`, desktop `bench`): **`<= 50 ms` p95** on single-feature extrude+cut rebuild on 102-face body (currently `50.394 ms` p95 / `48.338 ms` med — only `0.4 ms` over target!).
  - **`P-07`** (`MUST-MATCH`, desktop `bench`): **`<= 500 ms` median** on boolean union of two ~500-face bodies (currently `1,045.19 ms` med / `1,058.98 ms` p95 — subject to the Honest Ceiling Rule in `queued-perf-1b.md`: never weaken `P-07` or alter `bench-perf.ts`; land all verified safe speedups and record exact stage profile for owner ADR disposition if single-threaded `occt-wasm` `BOPAlgo_BOP` hits an irreducible wall).
  - Zero regression on **`K-01`–`K-11`**, **`S-01`**, **`S-04`**, **`S-05`** (`3.002 ms` / `3.433 ms`), **`S-07`**, **`S-08`**, **`F-03`–`F-08`** (incl. `F-08` warm==cold hash equality), **`P-04`–`P-08`**, **`P-13`** (`0` JS/WASM leaks), **`P-16`**, **`P-18`** (`<= 0.5 MB` JS + `<= 5.0 MB` WASM), **`Q-03`**, and **`Q-04`** (`0` ESLint errors/warnings).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(open Defects #1–#4 remain queued for `@planner` triage before lifting the ADR `013` feature hold — do NOT silently fold unrelated defect fixes into `PERF-1b`, though note Defect #4 touches `occt-wasm-kernel.ts` boolean `simplifyAngularTolerance` so keep changes clean and well-isolated)*
4. `docs/decisions/013-test-strength-gates.md` (§7 Milestone Close Rule, Owner Q2) & `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
5. `docs/benchmarks/SCORECARD.md` & `packages/kernel/tests/bench-perf.ts` (`benchmarkP03SingleFeatureRebuild`, `benchmarkP07Boolean500FaceBodies`)
6. `docs/prompts/queued-perf-1b.md`

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/perf-1b-rebuild-and-boolean-perf`.
2. **Stage-Level Profiling First (Mandatory Before Code Edits):** Measure exact millisecond stage breakdowns of `P-03` (`DocumentSession.execute(UPDATE_FEATURE)` on `feat-6` cut against 102-face `feat-4`) and `P-07` (`OcctWasmBRepKernel.booleanFuse` on two 502-face plates, inspecting `node_modules/occt-wasm/` `BOPAlgo` options) and record exact before/after numbers in the handoff report.
3. Stay strictly within `PERF-1b` file bounds (do NOT touch `packages/kernel/src/sketch/solver/**`, `packages/app/**`, `packages/kernel/tests/bench-perf.ts`, or `docs/architecture/NORTH-STAR.md`):
   - `packages/kernel/src/document/document-session.ts`
   - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
   - Targeted regression tests under `packages/kernel/tests/` proving exact volume, topology tags, `F-08` warm==cold hash equality, and `P-13` `0` JS/WASM leaks.
4. Run real desktop `npm run bench` and regenerate `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-desktop.json` and `docs/benchmarks/SCORECARD.md` strictly from real run output.
5. **Layer 1 Gate:** Run full `npm run verify` (`typecheck`, `lint`, `test:unit` incl. `K-01`–`K-11`, `F-03`–`F-08`, `HARDEN-3` fresh-seed property tests, `build`, `check:bundle` `P-18`, headless `test:e2e`) with `0` skipped tests and `P-13` `0` leaks.
6. **Layer 2:** Record `N/A (kernel-only slice)`.
7. **Layer 3 & Audit:** Certify with independent `@verifier`, open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
8. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** until `@planner` triages open Defects #1–#4 in `docs/prompts/INBOX.md` (and any `P-07` ceiling disposition if needed) and explicitly lifts the ADR `013` feature hold.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-perf-1b.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to the `@planner` defect-triage / hold-lift planning session (or dedicated Defects #1–#4 fix slice), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
