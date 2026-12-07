# Wave 19 Phase 19A — Track B (`W19-S05-AND-CORPUS-PARITY`, `feat/wave-19-track-b`) — Zero-Weakening `S-05`/`S-06` `(5, 21)` Sampling Fix & Honest `+0 B` WASM External Corpus Parity (`F-02` & `X-05`, `INFRA-WASM-3` Deferred)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or benchmarks)*
- `docs/decisions/031-wave-19-v1-8-architecture.md` *(§1 `P-18 <= 485,500 B` cap & `P-07 <= 475 ms` hot-path freeze; §3 reconciled Track B ownership of `bench-perf.ts` `(1, 5) -> (5, 21)` upgrade, strict `+0 B` WASM freeze / `INFRA-WASM-3` deferral to Wave 20, Step 0 forensic spikes on `F-02` `132907`/`115524`/`57032` & `X-05` `> 2,000`-face assemblies)*
- `docs/research/R22-wave-19-v1-8-scope.md` *(§4.3 exact `F-02` 36-miss ceiling map, `X-05` 22-miss map, and `S-05`/`S-06` `(5, 21)` order-statistic math)*
- `docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md` *(§1.3 `<= 485,500 B` cap; §1.5B 11-release `P-07` & `S-05` telemetry; §1.6 `+0 B` WASM freeze verdict; §3 Brief `H15-T1`, `H15-T3`)*
- `docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md` *(Phase 19A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside an isolated worktree `/tmp/sjcad-w19-track-b` branched off post-plan `origin/main`. Runs concurrently with Tracks A and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch:** `feat/wave-19-track-b` (`workspace: "share"`).
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/tests/bench-perf.ts` *(upgrade `S-05` `L281-282` and `S-06` `L302-303` from `measureDragSolve(..., 1, 5, ...)` to `measureDragSolve(..., 5, 21, ...)` ONLY; keep `<= 4/16/50 ms` targets and `computePercentile` 100% immutable!)*
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(unexported `+0 B` `F-02` taper fixes if Step 0 proves general zero-regression lift on `132907`/`115524`/`57032`)*
  - `packages/kernel/scripts/replay-corpora-worker.mjs` *(unexported `+0 B` `F-02` stepped-offset / per-profile taper fallback & `X-05` `<= 15 s` selective invalid-solid-only heal invocation — `F02_MAX_VOL_REL_ERROR = 1e-5` & `60 s` timeout locked!)*
  - `packages/kernel/src/port/brep-kernel.ts` *(STRICTLY optional field(s) on `HealImportedShapeOptions` ONLY if Step 0 proves opt-in Stage 5b lift)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(STRICTLY opt-in bounded selective invalid-solid Stage 5b heal inside `healImportedShape` ONLY at `<= 1e-3 mm` with `<= 15 s` wall-clock cap — ZERO edits to `booleanFuse`, `#runBooleanOp`, `filletShape`, or any `P-07` hot path!)*
  - `packages/kernel/tests/bench-fusion-remediation.test.ts` *(offline synthetic `F-02` taper unit & negative-control tests, `P-13 = 0`)*
  - `packages/kernel/tests/step-healing.test.ts` *(offline synthetic `X-05` selective invalid-solid healing tests + `(0, 1e-3]` `RangeError` negative control & solid-count preservation, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-b.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/kernel/src/{document/**,index.ts,bench/metric-registry.ts,bench/scorecard.ts,bench/regression.ts}`, `packages/kernel/scripts/run-benchmarks.mjs`, `packages/kernel/{stryker.config.json,vitest.stryker*.config.ts}`, `packages/kernel/tests/{w11-group-q-tools,bench-registry,infra-wasm-2-direct-edit}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 031` §1/§3, `R22` §4.3, `A15` §1.5–§1.6/§3, and disjoint allowlist above, eliminate `S-05`/`S-06` 5-sample V8 JIT/GC p95 false alarms via a zero-weakening `(1, 5) -> (5, 21)` sampling upgrade in `bench-perf.ts`, execute Step 0 desktop read-only forensic spikes on the cached corpora, and land general, zero-tolerance-weakening **`F-02`** (`>= 97.91%` [`>= 1,689/1,725`] committed / `>= 98.03%` [`>= 1,691/1,725`] stretch at locked `1e-5`) and **`X-05`** (`>= 97.80%` [`>= 978/1,000`] committed / `>= 98.00%` [`>= 980/1,000`] stretch at strictly `+0 B` WASM and locked `(0, 1e-3]` healing, `0` WASM crashes, `00000754` `1e12 mm` guard intact) improvements with offline synthetic unit tests, `P-13 = 0`, **`P-18 <= 485,500 B`**, **`0` `.corpus-cache/` files in Git**, and pass **`H15-T1` & `H15-T3`**.

## Technical Specification

1. **Zero-Weakening `S-05` & `S-06` Statistical Sampling Upgrade (`packages/kernel/tests/bench-perf.ts:280-324`):**
   - Update `benchmarkS05DragSolve()` (`L281-282`) from `measureDragSolve(150/400, 1, 5, 'machining')` to **`measureDragSolve(150/400, 5, 21, 'machining')`**.
   - Update `benchmarkS06LargeSketch()` (`L302-303`) from `measureDragSolve(1000, 1, 5, ...)` to **`measureDragSolve(1000, 5, 21, ...)`**.
   - Keep `S-05` (`<= 4 ms` / `<= 16 ms`), `S-06` (`<= 50 ms`, residual `<= 1e-6 mm`, `0` branch flips), `computePercentile(samples, 0.95)`, and `packages/kernel/src/bench/regression.ts::DEFAULT_MAX_REGRESSION_RATIO = 0.25` **100% untouched**.
   - Run uncontended `bench-perf.ts` verifying steady-state 21-sample `S-05` & `S-06` pass cleanly AND `P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard).

2. **Mandatory Step 0 Desktop Read-Only Forensic Spikes (Execute FIRST Before Corpus Edits):**
   - Inspect `.corpus-cache/` read-only on desktop (NEVER commit or copy any corpus CAD file into Git!):
     - **`F-02` Spike:** Profile the `3` plausibly actionable taper designs (`132907` coplanar pre-fused tapered face w/ `r = 0.5 mm` fillet collapse; `115524` 21-edge non-convex C-polygon inward-taper waist-split; `57032` reflex arc-line `+10°` conical blend) to verify whether general per-profile taper + `booleanFuse` fallback (`132907`) or Clipper2 stepped multi-slice inward offset (`115524`) recovers valid volume within locked `<= 1e-5` with `0` regressions on the `1,689` passing designs.
     - **`X-05` Spike:** Profile the `4` `> 2,000`-face assemblies (`00000189`, `00000194`, `00000753`, `00000978`) currently bypassed by `maxFacesForDeepHeal = 2000` to verify whether selective healing of *only* invalid sub-solids under a strict `<= 15 s` wall-clock cap at locked `<= 1e-3 mm` repairs any subset with `0` WASM crashes and `P-13 = 0`.
   - Record all empirical Step 0 spike findings honestly in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-b.md`. Never hardcode design IDs, fabricate passes, or weaken tolerances (`1e-5` / `(0, 1e-3]` / `60 s` / `1e12 mm`).

3. **Bounded General `F-02` & `X-05` Improvements (`+0 B` WASM, Zero Hot-Path Touch):**
   - **If Step 0 proves general zero-regression `F-02` lift:** Implement clean, non-ID-hardcoded taper fallbacks in `fusion-gallery-translator.ts` / `replay-corpora-worker.mjs` releasing all temporary handles in `try/finally` (`P-13 = 0`).
   - **If Step 0 proves safe zero-regression `X-05` lift:** Implement strictly opt-in selective invalid-solid-only Stage 5b healing inside `occt-wasm-kernel.ts::healImportedShape` ONLY (`<= 1e-3 mm` `RangeError` lock intact, `<= 15 s` wall-clock cap, solid count strictly preserved — NEVER drop `Piston` on `00000436` or any solid in any compound!, `P-13 = 0`). If Step 0 proves none of the `4` assemblies recover cleanly within `<= 15 s` at `<= 1e-3 mm`, report honestly and keep `occt-wasm-kernel.ts` untouched (`Committed >= 97.80%` passes with `0` regressions!).
   - **Strict `P-07 <= 475 ms` Hot-Path Freeze:** ZERO edits inside `OcctWasmBRepKernel::{booleanFuse,#runBooleanOp,filletShape}` or `wasm/**`.

4. **Offline Synthetic Unit & Negative-Control Tests (Zero Network Calls, `P-13 = 0`):**
   - Expand `packages/kernel/tests/bench-fusion-remediation.test.ts` with offline synthetic taper fallback tests (if `F-02` code changes land) & `P-13 = 0`.
   - Expand `packages/kernel/tests/step-healing.test.ts` with offline synthetic selective invalid-solid healing tests, `(0, 1e-3]` `RangeError` negative controls (`tol <= 0` or `> 1e-3`), solid-count preservation, and `P-13 = 0`.
   - Verify `packages/kernel/tests/infra-wasm-2-direct-edit.test.ts` passes untouched (`00000754` `1e12 mm` C++ guard intact).

## Non-Goals
- Do not touch `wasm/**`, `booleanFuse`, `#runBooleanOp`, `filletShape`, `packages/kernel/src/{document/**,index.ts,bench/metric-registry.ts,bench/regression.ts}`, `packages/kernel/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `.github/**`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, or Coordinator-Only docs.
- Never weaken `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` cap, `60 s` model timeout, `S-05`/`S-06` latency bounds, or `1e12 mm` `BRepMesh` guard, and never commit any `.corpus-cache/` file into Git.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/bench-fusion-remediation.test.ts packages/kernel/tests/step-healing.test.ts packages/kernel/tests/infra-wasm-2-direct-edit.test.ts
npx vitest run packages/kernel/tests/bench-perf.ts
node packages/kernel/scripts/replay-corpora.mjs --corpus=nist-mbe-pmi
node packages/kernel/scripts/replay-corpora.mjs --corpus=fusion360-gallery
node packages/kernel/scripts/replay-corpora.mjs --corpus=abc-step-1000
npm run verify
node scripts/check-bundle-size.mjs
git ls-files .corpus-cache/
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-b.md` with full Step 0 spike results, `S-05`/`S-06` 21-sample steady-state p95/median numbers, `P-07` median, and exact before/after corpus counts (`peakRSS`, zero-regression diff vs `v1.7.0`). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H15` `H15-T1`, `H15-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Uncontended `bench-perf.ts` runs `S-05` & `S-06` with `(warmup=5, measured=21)` passing `<= 4 ms / <= 16 ms / <= 50 ms` and `P-07 <= 475 ms`; desktop cached corpus replay achieves `X-03 = 5/5 PASS (<= 1e-6)`, `F-02 >= 1,689/1,725 (97.91%+)` committed (`>= 1,691` stretch) with `0` regressions and `0` crashes (`1e-5` locked), and `X-05 >= 978/1,000 (97.80%+)` committed (`>= 980` stretch) with `0` regressions and `0` WASM crashes, all with `P-13 = 0` & `peakRSS <= 2.5 GB`; `npm run verify` passes; `node scripts/check-bundle-size.mjs` reports **`<= 485,500 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); certified by **both `@jay` and `@hamilton` (`H15-T1`, `H15-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `git ls-files .corpus-cache/` returns `0` files, `packages/kernel/src/{index.ts,bench/regression.ts}`, `booleanFuse`, `#runBooleanOp`, `filletShape`, and `wasm/**` have zero diffs, and `0` PR CI network calls occur.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `infra-wasm-2-direct-edit.test.ts` proves `00000754`'s `1e12 mm` C++ `BRepMesh` guard remains active, `step-healing.test.ts` proves `healImportedShape` rejects `tolerance > 1e-3 mm` / `<= 0` with `RangeError` and preserves solid count (`00000436` `Piston` never dropped), and every error/fallback path closes with `getActiveShapeCount() === 0` (`P-13 = 0`).
