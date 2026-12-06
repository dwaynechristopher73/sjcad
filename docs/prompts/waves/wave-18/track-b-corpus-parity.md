# Wave 18 Phase 18A — Track B (`W18-CORPUS-PARITY`, `feat/wave-18-track-b`) — Honest External Corpus Parity Remediation (`F-02` & `X-05` at `+0 B` WASM, `INFRA-WASM-3` Deferred, Zero Tolerance Weakening)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances)*
- `docs/decisions/030-wave-18-v1-7-architecture.md` *(§1 `P-18 <= 478,500 B` cap & `P-07 <= 475 ms` hot-path guard; §3 strict `+0 B` WASM freeze / `INFRA-WASM-3` deferral, Step 0 forensic spikes, `F-02` Clusters `F18-A/B/C`, `X-05` bounded Stage 5b per-shell healing `<= 1e-3 mm`)*
- `docs/research/R21-wave-18-v1-7-scope.md` *(§5.1 `F-02` 11-actionable-design breakdown & §5.2 `X-05` 17-invalid-solid breakdown)*
- `docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md` *(§1.3 `<= 478,500 B` cap; §2.3 `P-07` hot-path freeze & `+0 B` WASM verdict; §3.2 Brief `H14-T1`, `H14-T3`)*
- `docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md` *(Phase 18A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Mandatory Stage 0 (`chore/wave-18-seam-prep`) MUST be merged green onto `main` (`P-18 <= 478,000 B`) before branching. Runs in parallel with Tracks A and C (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-18-track-b` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(unexported `F-02` fixes: PCA coplanar plane fallback `Cluster F18-A`, Step 0 multi-op fixes `Cluster F18-C`)*
  - `packages/kernel/scripts/replay-corpora-worker.mjs` *(unexported `F-02` inward-offset ruled-loft fallback `Cluster F18-B` & Step 0 recovery — `1e-5` locked!)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(STRICTLY opt-in Stage 5b per-shell healing `<= 1e-3 mm` inside `healImportedShape` ONLY — ZERO edits to `booleanFuse`, `#runBooleanOp`, `makeFillet`, or any `P-07` hot path!)*
  - `packages/kernel/tests/bench-fusion-remediation.test.ts` *(offline synthetic `F-02` cluster unit & negative-control tests — ALREADY excluded from `vitest.stryker.config.ts`!)*
  - `packages/kernel/tests/step-healing.test.ts` *(offline synthetic `X-05` Stage 5b per-shell healing `<= 1e-3 mm` + `(0, 1e-3]` `RangeError` negative control & `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/{document/**,index.ts,bench/metric-registry.ts,bench/scorecard.ts}`, `packages/kernel/scripts/run-benchmarks.mjs`, `packages/kernel/{stryker.config.json,vitest.stryker*.config.ts}`, `packages/kernel/tests/{w11-group-q-tools,bench-registry,infra-wasm-2-direct-edit}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 030` §1/§3, `R21` §5, `A14` §2.3/§3.2, and disjoint allowlist above, execute Step 0 desktop read-only forensic spikes on the cached corpora and land general, zero-tolerance-weakening **`F-02`** (`>= 97.74%` [`>= 1,686/1,725`] committed / `>= 97.97%` [`>= 1,690/1,725`] stretch at locked `F02_MAX_VOL_REL_ERROR = 1e-5`) and **`X-05`** (`>= 97.60%` [`>= 976/1,000`] committed / `>= 97.80%` [`>= 978/1,000`] stretch at strictly `+0 B` WASM and locked `(0, 1e-3]` healing, `0` WASM crashes, `00000754` `1e12 mm` guard intact) fixes with offline synthetic unit & negative-control tests, `P-13 = 0`, **`P-18 <= 478,500 B`**, **`0` `.corpus-cache/` files in Git**, and pass **`H14-T1` & `H14-T3`**.

## Technical Specification

1. **Mandatory Step 0 Desktop Read-Only Forensic Spikes (Execute FIRST Before Editing Code):**
   - Inspect `.corpus-cache/` read-only on desktop (NEVER commit or copy any corpus CAD file into Git!):
     - **`F-02` Spike:** Profile the `11` remaining actionable misses: `Cluster F18-A` (`92354`, `120872` — check exact 3-point/PCA plane coplanarity residual on raw 3D curve points), `Cluster F18-B` (`57032`, `115524`, `132907`, `143869`, `23364`, `61007` — verify why `draftPrismShape` throws/inverts and whether inward-offset ruled `loftWiresShape` reproduces valid volume within `<= 1e-5`), and `Cluster F18-C` (`146721`, `27029`, `134473` — op-by-op volume diff isolating extent/join mismatch).
     - **`X-05` Spike:** Profile the `17` remaining invalid solids (`00000533`, `00000997` V-param exceptions + `15` post-Stage-5 invalid solids) to verify whether bounded per-shell wire/pcurve/small-edge repair at `<= 1e-3 mm` repairs any subset cleanly with `P-13 = 0`.
   - Record all empirical Step 0 spike findings honestly in `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-b.md` — NEVER hardcode design IDs, fabricate passes, or weaken tolerances (`1e-5` / `1e-3 mm` / `60 s` / `1e12 mm`).

2. **Targeted `F-02` Remediation (`fusion-gallery-translator.ts` & `replay-corpora-worker.mjs` — Unexported, `+0 B` `P-18`):**
   - **Cluster F18-A (PCA / 3-Point Coplanar Plane Fallback):** In `fusion-gallery-translator.ts`, when sketch 3D curve points fail `sketch.transform` plane projection (`spread > 1e-3 mm`), fit a 3D plane via PCA / maximal-area triangle; ONLY if `maxPlaneResidual <= 1e-4 mm` across ALL curve points, build a right-handed orthonormal local frame on the fitted plane (`0` regressions on properly aligned sketches!).
   - **Cluster F18-B (Ruled-Loft / Frustum Inward-Taper Fallback):** In `replay-corpora-worker.mjs`, strictly when `draftPrismShape` throws or yields `!isValid` / inverted face area on a tapered extrude, compute a pure-TS 2D inward-offset top contour (`d * tan(taper)` or scaled ellipse) and build a ruled solid via `loftWiresShape`, accepting the result ONLY if `isValidShape === true` & positive finite volume, releasing ALL temporary handles in `try/finally` (`P-13 = 0`).
   - **Cluster F18-C (General Step 0 Multi-Op Fixes):** Apply strictly general, non-ID-hardcoded fixes for verified Step 0 extent/join mismatches (`0` regressions on the `1,683` passing designs!).

3. **Targeted `X-05` Remediation (`occt-wasm-kernel.ts::healImportedShape` ONLY — `+0 B` WASM):**
   - **Bounded Opt-In Stage 5b Per-Shell Healing (`<= 1e-3 mm` Locked):** Preserve the strict `(0, 1e-3]` `RangeError` guard! ONLY if Step 0 proves safe recovery without regressions, add a bounded Stage 5b pass inside `healImportedShape` for remaining invalid solids (`faceCount <= maxFacesForDeepHeal`): inspect sub-shells / wire pcurves / small edges at `<= 1e-3 mm`, accept ONLY when `isValidShape === true` and solid count is strictly preserved (**NEVER drop `Piston` on `00000436` or any solid in any compound!**), releasing ALL temporary handles in `try/finally` (`P-13 = 0`).
   - **Strict `P-07 <= 475 ms` Hot-Path Freeze:** ZERO edits inside `OcctWasmBRepKernel::booleanFuse`, `#runBooleanOp`, `makeFillet`, or `wasm/**`.

4. **Offline Synthetic Unit & Negative-Control Tests (Zero Network Calls, `P-13 = 0`):**
   - Expand `packages/kernel/tests/bench-fusion-remediation.test.ts` with offline synthetic fixtures for off-normal coplanar PCA sketch recovery (`Cluster F18-A`), inward-taper ruled-loft fallback (`Cluster F18-B`, `volRel <= 1e-8`), non-coplanar rejection negative control, and `P-13 = 0`.
   - Expand `packages/kernel/tests/step-healing.test.ts` with offline synthetic Stage 5b healing tests (`<= 1e-3 mm`), negative-control `RangeError` checks (`tol > 1e-3` or `<= 0`), solid-count preservation, and `P-13 = 0`.
   - Confirm `packages/kernel/tests/infra-wasm-2-direct-edit.test.ts` passes untouched (proving `00000754`'s `1e12 mm` C++ `BRepMesh` guard remains 100% intact!).

## Non-Goals
- Do not touch `wasm/**`, `booleanFuse`, `#runBooleanOp`, `makeFillet`, `packages/kernel/src/{document/**,index.ts,bench/metric-registry.ts}`, `packages/kernel/stryker.config.json`, `.github/**`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, or Coordinator-Only docs.
- Never weaken `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` cap, `60 s` model timeout, or `1e12 mm` `BRepMesh` guard, and never commit any `.corpus-cache/` file into Git.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/bench-fusion-remediation.test.ts packages/kernel/tests/step-healing.test.ts packages/kernel/tests/infra-wasm-2-direct-edit.test.ts
node packages/kernel/scripts/replay-corpora.mjs --corpus=nist-mbe-pmi
node packages/kernel/scripts/replay-corpora.mjs --corpus=fusion360-gallery
node packages/kernel/scripts/replay-corpora.mjs --corpus=abc-step-1000
npm run verify
node scripts/check-bundle-size.mjs
git ls-files .corpus-cache/
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-b.md` with full Step 0 spike findings and exact before/after corpus counts (`peakRSS`, zero-regression diff vs `v1.6.0`). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H14` `H14-T1`, `H14-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Desktop cached corpus replay achieves `X-03 = 5/5 PASS (<= 1e-6)`, `F-02 >= 1,686/1,725 (97.74%+)` committed (`>= 1,690` stretch) with `0` regressions on the `1,683` passing designs and `0` crashes (`1e-5` locked), and `X-05 >= 976/1,000 (97.60%+)` committed (`>= 978` stretch) with `0` regressions and `0` WASM crashes, all with `P-13 = 0` & `peakRSS <= 2.5 GB`; `npm run verify` passes; `node scripts/check-bundle-size.mjs` reports **`<= 478,500 B`** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,750 B`); certified by **both `@jay` and `@hamilton` (`H14-T1`, `H14-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `git ls-files .corpus-cache/` returns `0` files, `packages/kernel/src/index.ts`, `booleanFuse`, `#runBooleanOp`, `makeFillet`, and `wasm/**` have zero diffs, and `0` PR CI network calls occur.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `infra-wasm-2-direct-edit.test.ts` proves `00000754`'s `1e12 mm` C++ `BRepMesh` guard remains 100% active, `step-healing.test.ts` proves `healImportedShape` rejects `tolerance > 1e-3 mm` / `<= 0` with `RangeError` and never drops a solid (`00000436` `Piston` preserved!), and every error/fallback path closes with `getActiveShapeCount() === 0` (`P-13 = 0`).
