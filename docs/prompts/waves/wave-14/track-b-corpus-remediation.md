# Wave 14 Phase 14A — Track B (`W14-CORPUS-REMEDIATION`, `feat/wave-14-track-b`) — Next-Tier `F-02` Slit-Bridge / Multi-Hole Translator & `X-05` Bounded Healing Remediation (`+0 B` WASM)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict tolerances never weakened; `P-13 = 0` leak-free WASM handles)*
- `docs/decisions/026-wave-14-v1-3-architecture.md` *(§1 `<= 493,750 B` cap & `<= +1,000 B` `occt-wasm-kernel.ts` budget; §4 `F-02`/`X-05` zero-WASM-churn remediation)*
- `docs/research/R17-wave-14-v1-3-scope.md` *(§4.2 exact Buckets F1/F2/F3 solitary slit-bridge & Tarjan bridge-line multi-hole decomposition, `X-05` face-count-bounded healing + Stage 4 `sew()` + tiered `tessellateRelative`, honest upstream ceiling accounting)*
- `docs/analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md` *(§1.4 `<= 493,750 B` cap; §2.3 `<= 2.5 GB` RSS / `1.5 GB` recycle; §3.2 strict opt-in healing & `toleranceMm <= 1e-3` clamp; §4 Brief `H10-T1`, `H10-T3`)*
- `docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md` *(Phase 14A Disjoint File Ownership Matrix: `A ∩ B = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Clean `v1.2.0` `main` (`d2cb024`). Runs in parallel with Tracks A and C (100% independent CI).
- **Branch & Worktree:** `feat/wave-14-track-b` (branched off `main`, `workspace: "share"`).
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(MUST stay unexported from `packages/kernel/src/index.ts` -> `+0 B` `P-18`!)*
  - `packages/kernel/src/port/brep-kernel.ts` *(additive `maxFacesForDeepHeal?: number` on `HealImportedShapeOptions` ONLY)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(bounded `<= +1,000 B` Br11; strictly opt-in `healImportedShape` only)*
  - `packages/kernel/scripts/{replay-corpora-worker,replay-corpora}.mjs` *(zero tolerance weakening, zero network calls)*
  - `packages/kernel/tests/{bench-fusion-remediation,bench-fusion-translator,step-healing}.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/index.ts`, `packages/kernel/{stryker.config.json,vitest.stryker.config.ts}`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `docs/manual/**`, `docs/handson/**`, `scripts/**`, `.github/**`, `wasm/**`, `.corpus-cache/**` (read-only desktop replay ONLY — NEVER `git add`), Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 026` §4, `R17` §4.2, `A10` §3.2/§4, and disjoint allowlist above, deliver next-tier pure-TS `F-02` translator remediation (degree-1 + Tarjan bridge-line `Line3D` slit peeling & exact cycle extraction) and opt-in `X-05` face-count-bounded healing + Stage 4 `sew()` + tiered `tessellateRelative`, prove real non-regressing corpus lifts on the cached desktop corpora without weakening a single tolerance (`F02_MAX_VOL_REL_ERROR = 1e-5`, `X-03 <= 1e-6`, `K-01..K-11`, `P-07 <= 500 ms`), and hold **`P-18 <= 493,750 B`**, **`+0 B` WASM**, **`P-13 = 0`**, **`0` CAD files in Git**, and **`H10-T1` & `H10-T3` PASS**.

## Technical Specification

1. **Mandatory Step 0 Read-Only Desktop Diagnostic Spike (5-Minute Cap):**
   - If `.corpus-cache/` is present on the desktop host (NEVER download or commit anything), run a fast read-only diagnostic check on the `115` failing `F-02` designs (`29` tapered + `95` NURBS) and `29` failing `X-05` ABC models to confirm exact `taper_angle` sign conventions on negative extrusion directions and classify the `6` crashing/timing-out ABC models. Record the exact before/after failure-bucket breakdown in your session handoff report.

2. **`F-02` Graph Slit-Bridge Peeling & Multi-Hole Cycle Extraction (`packages/kernel/src/bench/fusion-gallery-translator.ts` — `+0 B` `P-18`):**
   - Preserve `unitScaleToMm = 10` exact and keep `fusion-gallery-translator.ts` **unexported** from `packages/kernel/src/index.ts`.
   - Upgrade `tryDecomposeMixedClosedAndOpenLoops` / `extractClosedSubLoopsFromOpenSegments` (`fusion-gallery-translator.ts:1928-1935`):
     1. Build a 2D endpoint adjacency multigraph over `cleanedOpen` (`LOOP_CONNECT_TOL_MM = 1e-2 mm`, staged to `EXTENDED_CONNECT_TOL_MM = 5e-2 mm` only on fallback).
     2. **Iterative Degree-1 `Line3D` Slit Peeling:** Repeatedly peel any `kind === 'line'` segment incident to a degree-1 vertex (never removing `Arc3D`/`Ellipse3D`/`NurbsCurve3D`), recording `peeledSlitLines`.
     3. **Tarjan Bridge-Edge `Line3D` Peeling (`O(V + E)`):** Identify bridge edges in the remaining multigraph and peel strictly `kind === 'line'` bridges separating chained multi-hole `Circle3D + Arc3D + Line3D` loops (e.g., `112376_edba6451_0004`) — polygon edges lie on cycles and are never bridges.
     4. **Exact Simple-Cycle Extraction & Targeted Slit Verification:** Walk closed cycles deterministically (preferring degree-2 vertices / non-slit turns) and replace `allCleanedAreLines` with verifying that *every remaining unconsumed segment is a `Line3D` whose endpoints both lie on extracted closed loops or `closedRingSegs` circumferences within `EXTENDED_CONNECT_TOL_MM`*.
   - Apply any Step 0 verified `draftPrismShape` taper-sign fix in `replay-corpora-worker.mjs` strictly without dropping bodies or relaxing `F02_MAX_VOL_REL_ERROR = 1e-5`.

3. **`X-05` Opt-In Face-Count-Bounded Healing, Stage 4 `sew()` & Tiered Deflection (`<= +1,000 B` Br11, `+0 B` WASM):**
   - In `packages/kernel/src/port/brep-kernel.ts`: add optional `readonly maxFacesForDeepHeal?: number | undefined` (default `2000`) to `HealImportedShapeOptions`.
   - In `packages/kernel/src/adapter/occt-wasm-kernel.ts::healImportedShape`:
     - Enforce strict tolerance bounds: throw `RangeError` if `!Number.isFinite(primaryTol) || primaryTol <= 0 || primaryTol > 1e-3` (never allow over-relaxed tolerances `> 1e-3 mm` `machining` floor!).
     - Enforce `maxFacesForDeepHeal` (validate finite positive integer; default `2000`): when `getSubShapeCount(shapeId, 'face') > maxFacesForDeepHeal`, execute Stage 1 `fixShape` ONLY (skipping heavy multi-pass `healSolid` timeout bombs on `10k–30k`-face assemblies).
     - For compact invalid shapes (`faceCount <= 500`) still invalid after Stage 3, add **Stage 4**: `sew([bestOrCurrent], Math.min(1e-3, Math.max(primaryTol, 1e-4)))` -> `fixShape`, preserving `0 ms` fast-path on already-valid shapes and releasing **100% of temporary `ShapeHandle`s inside `try/finally` (`P-13 = 0`)**.
     - Keep `healImportedShape` **strictly opt-in** (never called silently during user parametric modeling or `exportStep`/`exportStl`/`export3mf`).
   - In `packages/kernel/scripts/replay-corpora-worker.mjs`: apply tiered relative deflection for `X-05` (`faceCount <= 500 && diag <= 500 -> abs 0.05`; `faceCount <= 5000 -> rel 0.002`; `faceCount > 5000 -> rel 0.01, angDefl 0.8`) while preserving exact `isValidShape`, non-empty tessellation, `30 s`/`60 s` watchdogs, `1.5 GB` RSS recycle (`<= 2.5 GB` peak), and `P-13 = 0`.
   - Log honest upstream ceiling buckets (the `3` true `0`-face wireframes `00000092`/`00000431`/`00000901` and any `70–204 MB` `wasm32` OOB/timeout assemblies) without excluding them or weakening `>= 99%`.

4. **Deterministic Offline Unit & Regression Tests (Zero Network Calls in CI):**
   - Expand `packages/kernel/tests/bench-fusion-remediation.test.ts` with offline synthetic specimens mirroring `45359_1768ab3f_0027` (solitary one-way `Line3D` slit joining outer `Arc3D`/`Line3D` + inner `Circle3D`), `112376_edba6451_0004` (multi-hole `Circle3D + Arc3D + Line3D` Tarjan bridge-line chain), and negative-control non-slit open curve rejection (`volRel <= 1e-8`, `P-13 = 0`).
   - Expand `packages/kernel/tests/step-healing.test.ts` testing `maxFacesForDeepHeal`, Stage 4 `sew()` recovery on disconnected shell faces, `RangeError` rejection on `toleranceMm > 1e-3` / `<= 0` / `NaN`, and `getActiveShapeCount() === 0` (`P-13 = 0`) across both healed and unhealable shapes.

## Non-Goals
- Do not touch `packages/kernel/src/index.ts`, `packages/kernel/vitest.stryker.config.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `wasm/**`, or any files outside `packages/kernel/**`.
- Do not commit any `.corpus-cache/` CAD files or alter `F02_MAX_VOL_REL_ERROR = 1e-5` / `X-03 <= 1e-6` / `P-07 <= 500 ms`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git ls-files .corpus-cache/
git diff --name-only main..HEAD
```
*(Plus read-only desktop corpus replay of `X-03`, `F-02`, and `X-05` if `.corpus-cache/` is present on host, logging exact counts, crashes, peak RSS, and `P-13 = 0` in your session report.)*
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H10` `H10-T1`, `H10-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All offline Vitest suites (`bench-fusion-remediation.test.ts`, `bench-fusion-translator.test.ts`, `step-healing.test.ts`, `K-01..K-11`, `P-13`) and `npm run verify` + `npm run test:coverage` pass; `node scripts/check-bundle-size.mjs` holds **`<= 493,750 B`** (`occt-wasm-kernel.ts <= +1,000 B`, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js <= 2,750 B`); desktop replay (when cached) proves non-regressing `F-02 >= 93.33%` (`0` crashes, `<= 2.5 GB` RSS) and `X-05 >= 97.1%` (`<= 6` crashes, `0` leaks, `<= 2.5 GB` RSS); and **both `@jay` and `@hamilton` (`H10-T1`, `H10-T3`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `fusion-gallery-translator.ts` remains unexported from `packages/kernel/src/index.ts`, `git ls-files .corpus-cache/` returns `0` files, `F02_MAX_VOL_REL_ERROR = 1e-5` & `X-03 <= 1e-6` are unchanged, and `boundaries.test.ts` passes `5/5`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Adversarial unit tests prove (a) `healImportedShape(id, { toleranceMm: 0.05 })` (`> 1e-3 mm`), `toleranceMm: 0`, and `toleranceMm: NaN` throw `RangeError` with `getActiveShapeCount() === 0`; (b) a broken non-slit open `Arc3D` loop is cleanly rejected rather than silently stripped; and (c) both valid and unhealable shapes leave `P-13 = 0` live WASM handles.
