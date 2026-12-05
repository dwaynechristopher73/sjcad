# Wave 17 Phase 17A — Track B (`W17-CORPUS-PARITY`, `feat/wave-17-track-b`) — External Corpus Parity Remediation (`F-02` & `X-05` Forensic Fixes at `+0 B` WASM, Zero Tolerance Weakening)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances)*
- `docs/decisions/029-wave-17-v1-6-architecture.md` *(§1 `P-18 <= 482,500 B` cap & `P-07 <= 500 ms` hot-path guard; §3 honest `F-02` & `X-05` forensic ceilings, Step 0 spikes, Clusters F-A..F-D, `00000436` per-solid BBox recovery, and bounded Stage 5 per-solid healing `<= 1e-3 mm`)*
- `docs/research/R20-wave-17-v1-6-scope.md` *(§3.2 exact `F-02` 23-actionable-miss breakdown and `X-05` `00000436` / `00000432` / Stage 5 per-solid contracts)*
- `docs/analysis/A13-wave-17-p18-headroom-and-v1-6-metrology.md` *(§1.3 unexported `+0 B` `P-18` proof; §1.4 `<= 482,500 B` cap; §2.3 `P-07` hot-path freeze; §4 Brief `H13-T1`, `H13-T3`)*
- `docs/prompts/waves/wave-17/WAVE-17-MANIFEST.md` *(Phase 17A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Wave 17 plan (`docs/plan-wave-17`) merged onto `main` (`Stage 0 NOT REQUIRED` per `A13` §1). Runs in parallel with Tracks A and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-17-track-b` (branched off post-plan `main`, `workspace: "share"`).
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(unexported `F-02` translator fixes: `EllipticalArc3D`+`NurbsCurve3D` endpoints, `TwoSides`/apex taper, body-tracking)*
  - `packages/kernel/scripts/replay-corpora-worker.mjs` *(unexported `F-02` coplanar pre-extrude 2D face fusion & `X-05` `00000436` solid-only BBox / Step 0 recovery — `1e-5` locked!)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(STRICTLY opt-in Stage 5 per-solid healing `<= 1e-3 mm` inside `healImportedShape` — ZERO edits to `booleanFuse`, `#runBooleanOp`, or any `P-07` hot path!)*
  - `packages/kernel/tests/bench-fusion-remediation.test.ts` *(offline synthetic `F-02` cluster unit & negative-control tests — ALREADY excluded from `vitest.stryker.config.ts`!)*
  - `packages/kernel/tests/step-healing.test.ts` *(offline synthetic `X-05` Stage 5 per-solid healing `<= 1e-3 mm` + `RangeError` negative control & `P-13 = 0` — ALREADY excluded from `vitest.stryker.config.ts`!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/{document/**,index.ts,bench/metric-registry.ts,bench/scorecard.ts}`, `packages/kernel/scripts/run-benchmarks.mjs`, `packages/kernel/{stryker.config.json,vitest.stryker.config.ts,vitest.stryker-pure.config.ts}`, `packages/kernel/tests/{w11-group-q-tools,bench-registry,infra-wasm-2-direct-edit}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 029` §1/§3, `R20` §3.2, `A13` §1.3/§2.3/§4, and disjoint allowlist above, execute Step 0 forensic desktop spikes on the cached corpora and land targeted, zero-tolerance-weakening **`F-02`** (`>= 97.50%` committed / `>= 98.0%` stretch at locked `F02_MAX_VOL_REL_ERROR = 1e-5`) and **`X-05`** (`>= 97.40%` committed / `>= 97.70%` stretch at `+0 B` WASM and locked `<= 1e-3 mm` healing, `0` WASM crashes, `00000754` `1e12 mm` guard intact) fixes with offline synthetic unit & negative-control suites, `P-13 = 0`, **`P-18 <= 482,500 B`** (`+0 B` preferred), **`0` corpus files in Git**, and pass **`H13-T1` & `H13-T3`**.

## Technical Specification

1. **Mandatory Step 0 Desktop Read-Only Forensic Spikes (Execute FIRST Before Writing Fixes):**
   - Inspect `.corpus-cache/` read-only on desktop (never commit or copy any corpus CAD file into Git!):
     - **`F-02` Spike:** Classify the `23` actionable misses (`8` `bigMiss`, `2` `bodyCountOnly`, `2` `invalid`, `6` `transFail`, `5` `execFail`) — confirming exact failure causes on `43562`, `27029`, `132148`, `57032`, `82614`, `146721`, `36445`, `132271`, `134473`, `34568`, `31360`, `38198`, `23247`, `39389`.
     - **`X-05` Spike:** Inspect `00000436_7ed996a0bd84455bb89c2e63_step_002.step` via `kernel.unwrapSolids(shapeId)` + `kernel.getBoundingBox(solidId)` on each of the `6` solids (testing whether a loose non-solid entity vs an individual solid's `TOROIDAL_SURFACE`/`VERTEX_LOOP` triggers `BRepBndLib::Add::IsOpen()`), profile `00000432` (`STEPControl_Reader` vs heal/tessellate timeout), and sample the `20` post-Stage-4 invalid solids to quantify Stage 5 per-solid recovery at `<= 1e-3 mm`.
   - Record all empirical Step 0 spike findings honestly in your session report (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-b.md`) — NEVER fabricate passes or weaken tolerances (`1e-5` / `1e-3 mm` / `60 s` / `1e12 mm`).

2. **Targeted `F-02` Remediation (`fusion-gallery-translator.ts` & `replay-corpora-worker.mjs` — Unexported, `+0 B` `P-18`):**
   - **Cluster F-A (Coplanar Multi-Profile Pre-Extrude 2D Face Fusion):** In `replay-corpora-worker.mjs`, when an untapered extrude op has `profiles.length > 1` and `expectedSolidCount < profiles.length`, group coplanar profiles sharing a sketch plane and pre-fuse touching planar faces (`booleanFuse(..., 1e-4)`), accepting the fused face ONLY if area error `<= 1e-6` and falling back cleanly to per-profile extrude + `robustBooleanFuse` otherwise (releasing all temp handles in `try/finally`, `P-13 = 0`).
   - **Cluster F-B (`TwoSides` Taper & Extreme Inward-Taper Apex Handling):** Fix `TwoSides` tapered direction/side-2 face-normal orientation (`57032`) with clean `fuzzy = 0 -> 1e-4` union; on extreme inward-taper collapse (`82614`), apply apex-height clamping / `loftWiresShape` with `endVertexId` ONLY if Step 0 proves `volRel <= 1e-5` & `isValidShape === true` with `P-13 = 0`.
   - **Cluster F-C (`EllipticalArc3D` + `NurbsCurve3D` Endpoint Inference):** In `fusion-gallery-translator.ts::buildUntrimmedEllipticalArcCandidates`, read `control_points[0]` and `control_points[control_points.length - 1]` when an adjacent curve is `NurbsCurve3D` (`146721`, `36445`).
   - **Cluster F-D (Verified Step 0 Tail Fixes):** Apply strictly general, non-hardcoded fixes for `start_extent` / `Symmetric` / `Join` target-body tracking or opt-in post-boolean `healImportedShape(<= 1e-3)` on `invalid` solids uncovered in Step 0 (`0` regressions on the `1,674` passing designs!).

3. **Targeted `X-05` Remediation (`replay-corpora-worker.mjs` & `occt-wasm-kernel.ts::healImportedShape` — `+0 B` WASM):**
   - **`00000436` Solid-Only BBox Recovery (Conditional on Step 0 Proof):** ONLY if Step 0 proves all `6/6` unwrapped solids have finite `diag <= 1e12 mm` (loose non-solid entity tripped `BRepBndLib::Add`), re-compound strictly the unwrapped solids via `makeCompound(solids)` asserting `solids.length === expectedStepSolidCount` (**NEVER drop a solid!**) and tessellate cleanly. If any individual solid trips `bbox.IsOpen()` inside `5.18.6-sjcad.2`'s C++ guard, leave `00000436` cleanly caught and document `INFRA-WASM-3` (`BRepBndLib::AddOptimal`) honestly in the handoff report!
   - **Bounded Opt-In Stage 5 Per-Solid Healing (`occt-wasm-kernel.ts::healImportedShape`):** Preserve the strict `(0, 1e-3]` `RangeError` lock! When a multi-solid compound (`solidCount >= 2`, `faceCount <= maxFacesForDeepHeal`) remains `!isValid` after Stages 1–4, unwrap sub-solids via internal `this.#occt.getSubShapes(handle, 'solid')`, apply bounded `<= 1e-3 mm` `fixShape`/`healSolid`/`sew` ONLY to invalid sub-solids (leaving valid sub-solids untouched!), re-compound via `makeCompound` ONLY if `newSolidCount === origSolidCount` and `isValid(recompounded) === true`, releasing ALL temporary handles in `try/finally` (`P-13 = 0`).
   - **Strict `P-07 <= 500 ms` Hot-Path Freeze:** ZERO edits inside `OcctWasmBRepKernel::booleanFuse`, `#runBooleanOp`, `makeFillet`, or `wasm/**`.

4. **Offline Synthetic Unit & Negative-Control Tests (Zero Network Calls, `P-13 = 0`):**
   - Expand `packages/kernel/tests/bench-fusion-remediation.test.ts` with offline synthetic fixtures covering coplanar multi-profile pre-extrude fusion (`volRel <= 1e-8`, exact `bodyCount`), `TwoSides` tapered extrude, untrimmed `EllipticalArc3D` adjacent to `NurbsCurve3D`, and `P-13 = 0` cleanup.
   - Expand `packages/kernel/tests/step-healing.test.ts` with offline synthetic multi-solid Stage 5 per-solid healing tests (`<= 1e-3 mm`), negative-control `RangeError` check (`tol > 1e-3` or `<= 0` rejected!), and `P-13 = 0` handle-leak proof.
   - Confirm `packages/kernel/tests/infra-wasm-2-direct-edit.test.ts` passes untouched (proving `00000754`'s `1e12 mm` C++ `BRepMesh` guard remains 100% intact!).

## Non-Goals
- Do not modify `wasm/**`, `booleanFuse`, `#runBooleanOp`, `document-session.ts`, `document-persistence.ts`, `packages/kernel/src/index.ts`, `packages/kernel/vitest.stryker.config.ts`, `.github/**`, `packages/interchange/**`, `packages/app/**`, or Coordinator-Only docs.
- Never weaken `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `1e-3 mm` cap, `60 s` model timeout, or `1e12 mm` `BRepMesh` guard, and never commit any `.corpus-cache/` file into Git.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npx vitest run packages/kernel/tests/bench-fusion-remediation.test.ts packages/kernel/tests/step-healing.test.ts packages/kernel/tests/infra-wasm-2-direct-edit.test.ts
node packages/kernel/scripts/replay-corpora.mjs --corpus=nist-mbe-pmi
node packages/kernel/scripts/replay-corpora.mjs --corpus=fusion360-gallery
node packages/kernel/scripts/replay-corpora.mjs --corpus=abc-step-1000
npm run verify
node scripts/check-bundle-size.mjs
git ls-files .corpus-cache/
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-17-track-b.md` with full Step 0 spike findings and exact before/after corpus counts. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H13` `H13-T1`, `H13-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Desktop cached corpus replay achieves `X-03 = 5/5 PASS (<= 1e-6)`, `F-02 >= 1,682/1,725 (97.50%+)` with `0` regressions on the `1,674` previously passing designs and `0` crashes (`F02_MAX_VOL_REL_ERROR = 1e-5` locked), and `X-05 >= 974/1,000 (97.40%+)` (or honest documented `00000436` `BRepBndLib::AddOptimal` deferral if C++ `IsOpen()` fires on an individual solid, while still `>= 973/1,000` with `0` regressions & `0` WASM crashes), all with `P-13 = 0` & `peakRSS <= 2.5 GB`; `npm run verify` passes; `node scripts/check-bundle-size.mjs` reports **`<= 482,500 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); certified by **both `@jay` and `@hamilton` (`H13-T1`, `H13-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `git ls-files .corpus-cache/` returns `0` files, `packages/kernel/src/index.ts`, `booleanFuse`, `#runBooleanOp`, and `wasm/**` have zero diffs, and `0` PR CI network calls occur.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `infra-wasm-2-direct-edit.test.ts` proves `00000754`'s `1e12 mm` C++ `BRepMesh` OOB guard remains 100% active, `step-healing.test.ts` proves `healImportedShape` rejects `tolerance > 1e-3 mm` with `RangeError` and never drops a solid during Stage 5 re-compounding, and every failure path closes with `getActiveShapeCount() === 0` (`P-13 = 0`).
