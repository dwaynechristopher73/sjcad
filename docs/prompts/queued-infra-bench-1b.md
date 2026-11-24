# Queued Builder Prompt — `INFRA-BENCH-1b` (Promote to `active-session.md` After `INFRA-BENCH-1a` Merges)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
4. Relevant Research & Audit: `docs/research/R6-competitive-benchmarks-and-parity-targets.md`, `docs/benchmarks/R6-AUDIT.md`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `INFRA-BENCH-1b` (second half of `INFRA-BENCH-1`, sequenced immediately after `INFRA-BENCH-1a` merges to `main`)
- **Target Git Branch:** `feat/infra-bench-1b-groups-s-f-p-and-bundle-gate` (create from green `main` containing `INFRA-BENCH-1a`)
- **Slice Classification:** `kernel-only` (touches `packages/kernel` + root `package.json` post-`build` size gate; zero `packages/app` UI changes; ADR `009` Layer 2 is explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`

## Goal
Based on the repository context, ADR `011`, and the harness built in `INFRA-BENCH-1a`, implement all remaining `IB1` benchmark suites across Groups `S`, `F`, and `P` (including deterministic accuracy/robustness suites in `npm run verify`, 5-run median timed benchmarks in `npm run bench` with the `> 25%` CI regression comparator, and the post-`build` Brotli `q=11` `P-18` download-size gate), then regenerate `docs/benchmarks/SCORECARD.md` and commit the verified baseline report.

## Exact Scope & File Plan
### 1. Group S & Group F Deterministic Suites (`packages/kernel/tests/`)
- `packages/kernel/tests/bench-group-s.test.ts`:
  - `S-01`: Fully constrained solver residual tagged across all 3 profiles at ratcheted targets (`<= 1e-6 / 1e-6 / 1e-4 mm`).
  - `S-04`: 30 deterministically seeded redundant and conflicting sketch faults verifying 100% exact `redundantConstraintIds` and minimal `conflictingConstraintIds`.
  - `S-08`: 100 nested/intersecting closed-loop sketches verifying 100% region match and Green's-theorem area error `<= 1e-9 mm²`.
- `packages/kernel/tests/bench-group-f.test.ts`:
  - `F-06`: 100 scripted upstream edits adding/removing edges under downstream fillets verifying `0` silent wrong-face rebinds (valid rebind or explicit `MISSING_TOPOLOGY_REF`).
  - `F-07`: 1,000 seeded random command sequences asserting 100% identical document & geometry state hash after undo-all followed by redo-all.
  - `F-08`: Cached incremental evaluation vs fresh clean rebuild asserting 100% identical state and geometry hashes.

### 2. Group S & Group P Timed Benchmarks (`packages/kernel/tests/bench-perf.bench.ts` or `.test.ts` wired into `npm run bench`)
- Implement 1 warm-up + `>= 5` measured runs (storing all samples + median) for:
  - `S-05`: Drag-solve p95 latency at 150 and 400 coupled variables (`<= 4 ms` / `<= 16 ms` desktop; record honestly if dense SVD exceeds target at 400).
  - `P-02` (Node): Kernel WASM cold initialization latency in Node (`<= 800 ms`; browser Worker half lives in `INFRA-BENCH-3`).
  - `P-03`: Single feature rebuild (extrude + cut on 100-face body, p95 `<= 50 ms`).
  - `P-04`: Full rebuild of 100-feature parametric part (`<= 3 s`).
  - `P-05`: Edit last feature with warm evaluation cache (`<= 100 ms`).
  - `P-06`: Fillet 50 edges on 200-face solid (`<= 1 s`).
  - `P-07`: Boolean between two ~500-face bodies (`<= 500 ms`).
  - `P-08`: Tessellation throughput (triangles/sec; record baseline and apply ratchet).
  - `P-16`: Warm-cache undo/redo latency (`<= 50 ms`).
- Add `> 25%` CI median regression comparator in `packages/kernel/src/bench/regression.ts` comparing current `ci` run against stored `ci` baseline JSON (skipping regression failure cleanly only when no prior baseline exists for that host class).
- Assert `getActiveShapeCount() === 0` and `getWasmShapeCount() === 0` at teardown of every suite (`P-13`).

### 3. Post-Build `P-18` Brotli `q=11` Download-Size Gate (`scripts/check-bundle-size.mjs` + root `package.json`)
- Add a zero-dependency Node `zlib` Brotli `q=11` post-`build` verifier (`scripts/check-bundle-size.mjs`) checking `packages/app/dist/assets/` totals against ADR `011` `P-18`: App JS `<= 0.5 MB` (`500,000 B`) and Kernel WASM `<= 5.0 MB` (`5,000,000 B`).
- Wire `check:bundle` into root `package.json` `verify` immediately **after** `npm run build` and feed its real measured result into `BenchmarkReport` / `docs/benchmarks/SCORECARD.md`.

## Non-Goals (Anti-Scope-Drift)
- Do not modify `packages/app/src/` or `packages/app/e2e/`.
- Do not implement corpus downloaders (`INFRA-BENCH-2`), Playwright FPS metrics (`INFRA-BENCH-3`), or document persistence (`INFRA-PERSIST-1`).
- Do not weaken tolerances, skip tests, add runtime deps, or touch `docs/architecture/NORTH-STAR.md`.

## Zero-Compaction Context Budget Rule
- Target **40–65% context**; hard ceiling **70% context**. Never compact; hand off cleanly via `SESSION-REPORT-TEMPLATE.md` if approaching 70%.

## Execution & Verification Protocol
1. Create/switch to `feat/infra-bench-1b-groups-s-f-p-and-bundle-gate` from green `main`.
2. Implement Groups `S`, `F`, `P`, regression comparator, and post-build `P-18` check.
3. Run `npm run verify` (including post-`build` `P-18`) and `npm run bench`, regenerating `docs/benchmarks/results/*.json` and `docs/benchmarks/SCORECARD.md`.
4. Record `Layer 2 Live Browser Playtest: N/A (kernel-only slice)` and Layer 3 `gh auth status` preflight.
5. Invoke `@verifier`, commit verified changes, update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-infra-bench-1b.md`, and emit copy-ready `## Next Chat Prompt (Copy & Paste)`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Accuracy):** `npm run verify` (including `S-01`, `S-04`, `S-08`, `F-06`–`F-08`, `P-13`, and post-`build` `P-18` Brotli `q=11`) and `npm run bench` (`S-05`, `P-02` Node, `P-03`–`P-08`, `P-16`) pass 100% with 5-run median samples recorded and `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.
- **Check 2 (Boundary & Scope Guard):** Zero edits to `packages/app/src/`, `packages/app/e2e/`, or `docs/architecture/NORTH-STAR.md`; zero new runtime dependencies; zero tolerances loosened.
- **Check 3 (Honesty & Handoff Guard):** `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/*.json` reflect real measured output only (honestly reporting any missed provisional timing budget such as `S-05` 400-var if dense SVD exceeds `16 ms`, rather than weakening targets); `@verifier` PASS; session under 70% context.
