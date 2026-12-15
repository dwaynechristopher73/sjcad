# Wave 31 Phase 31A — Track B (`W31-HEADLESS-ASSEMBLY-SPRINGS`, `feat/wave-31-track-b`) — Headless Option B `@sjcad/assembly` Helical Compression/Torsion Springs (`EQ-ASSY-008`) & Almen–Laszlo Belleville Disc Springs (`EQ-ASSY-009`, `12/12` IEEE-754 Fixtures + Hamilton Reconciliations `#1`–`#2`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 31A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 043](../../../decisions/043-wave-31-v1-20-architecture.md) §3 · [R34](../../../research/R34-wave-31-v1-20-scope.md) §3.2, §4.1–§4.2, §5 · [A27](../../../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) §5 & Brief `H27-T3` / `H27-T5` · [WAVE-31-MANIFEST.md](./WAVE-31-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`machining`** (`1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up, `N`, `MPa = N/mm²`, `N·mm`, `rad`, `Hz`, `g/cm³`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Explicit `vitest.stryker.config.ts` Registration:**
  - `packages/assembly/src/index.ts` and `packages/assembly/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/assembly/src/springs/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - **CRITICAL CONFIG REQUIREMENT:** `packages/assembly/vitest.stryker.config.ts:11-20` uses an **EXPLICIT 8-element `include: [...]` array** (NOT a glob!). Track B MUST append `'tests/springs/helical-springs-fatigue-buckling.test.ts'` and `'tests/springs/belleville-disc-springs.test.ts'` right after `L19` (`8 -> 10`) so local Stryker and CI shards execute both new suites (`0` overlap with Track A -> **`Track A ∩ Track B = ∅`**!).
  - Verified **`0` `TS2308` collisions** across all `53` exported symbols (`29` helical + `24` Belleville) against all `206` existing exports in `packages/assembly/src/**` (`259` total).

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w31-track-b` on `feat/wave-31-track-b` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 7 files ONLY):**
  1. `packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-ASSY-008`, `29` exports)*
  2. `packages/assembly/src/springs/belleville-disc-springs.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-ASSY-009`, `24` exports)*
  3. `packages/assembly/src/springs/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/assembly/tests/springs/helical-springs-fatigue-buckling.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/assembly/tests/springs/belleville-disc-springs.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `packages/assembly/vitest.stryker.config.ts` *(`L19-20`: append both new `tests/springs/*.test.ts` paths to explicit 8-element `include: [...]` array -> `8 -> 10`!)*
  7. `docs/handoffs/sessions/2026-12-15-wave-31-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/assembly/src/index.ts` *(Track C ONLY!)*, `packages/assembly/stryker.config.json` *(Track C ONLY!)*, all existing files under `packages/assembly/src/`, `packages/cam/**` *(Track A owns `packages/cam/stryker.config.json`!)*, `packages/leather/**`, `packages/horology/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 31A!)*, `scripts/**` *(Track A owns `run-mutation-summary.mjs`!)*, `.github/workflows/**` *(Track A owns `mutation.yml`!)*, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option B `@sjcad/assembly` spring & Belleville disc-spring engine (`springs/helical-springs-fatigue-buckling.ts` `EQ-ASSY-008` + `springs/belleville-disc-springs.ts` `EQ-ASSY-009`) matching all `12/12` verified IEEE-754 fixtures (`BaseS1`–`BaseS3`, `Trap S1`–`Trap S6`, Zero-Rate Plateau) to `<= 1e-6`, satisfying ALL code-level binding Hamilton Reconciliations (`#1`–`#2` from `A27` §5.3), `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only zero-timestamp Markdown/JSON determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, and governing physics in `R34` §3.2 & §4.1–§4.2, strictly enforcing Binding Hamilton Reconciliations `#1`–`#2` (`A27` §5.3):

1. **Module 1 — `packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` (`<= 520 LOC`, `EQ-ASSY-008`, `29` Exports):**
   - Export all `29` zero-`TS2308` symbols from `R34` §3.2 (`SpringBenchErrorCode`, `SpringBenchError extends RangeError`, `SpringSourceTag`, `SpringWireMaterialId`, `HelicalSpringEndType`, `SpringBucklingEndFixity`, `SpringIndexStatus`, `SpringClashStatus`, `SpringStressStatus`, `SpringBucklingStatus`, `SpringSurgeStatus`, `SpringFatigueStatus`, `TorsionLoadingDirection`, `TorsionWindingDirectionStatus`, `TorsionArborStatus`, `SpringWireMaterialSpec`, `CustomSpringWireMaterialOverride`, `SPRING_WIRE_MATERIAL_CATALOG`, `SPRING_BUCKLING_FIXITY_ALPHA`, `TORSION_UNWIND_YIELD_KNOCKDOWN = 0.60`, `HelicalCompressionSpringInput`, `HelicalCompressionSpringResult`, `HelicalTorsionSpringInput`, `HelicalTorsionSpringResult`, `computeWahlFactor()`, `computeBergstrasserFactor()`, `computeTorsionCurvatureFactors()`, `evaluateHelicalCompressionSpring()`, `evaluateHelicalTorsionSpring()`).
   - **Binding Hamilton Reconciliation #1 Guards (Mandatory):**
     - **(1a) Exact Material-Dependent Euler–Haringx (`V7`):** Compute $L_{0,\text{abs}} = \frac{\pi D}{\alpha}\sqrt{\frac{2(E-G)}{2G+E}}$ across all `5` wire alloys (`music-wire-a228`, `chrome-vanadium-a231`, `oil-tempered-a229`, `stainless-17-7ph`, `stainless-302-a313`) — never use the `2.63/α` shortcut!
     - **(1b) Zero-Branch Gerber/Goodman `NaN` Guards:** Clamp compressive mean stress via `Math.max(0, meanStress)`. When $\tau_a \le 10^{-12}$ (or $\sigma_a \le 10^{-12}$), return $n_{\text{Good}} = n_{\text{Gerb}} = S_{su}/\tau_m^+$ (or $S_{ut}/\sigma_m^+$), $n_{\text{Sod}} = S_{sy}/\tau_m^+$ (or $S_{y,\text{eff}}/\sigma_m^+$), `estimatedLifeCycles = null` (or `Infinity` if mean $\le 10^{-12}$). When $|\tau_m| \le 10^{-12}$ (or $|\sigma_m| \le 10^{-12}$), return $n_{\text{Good}} = n_{\text{Sod}} = n_{\text{Gerb}} = S_{sf}/\tau_a$ (or $S_{be}/\sigma_a$).
     - **(1c) `BaseS2` Status Lock:** `BaseS2` yields `nGood = 1.094222 ∈ [1.0, 1.25)` -> MUST assert **`passed: true` AND `fatigueStatus: 'fatigue-margin-warn'`** (all other statuses `'ok'`).
   - **Verified `<= 1e-6` Fixtures (`R34` §5.1–§5.2):**
     - **`BaseS1`:** `k = 6.179810`, `Ls = 25.0`, `clash = 19.0 mm (1.1875)`, `Ks = 1.0625`, `Kb = 1.172414`, `Kw = 1.184018`, `tauW = 381.595647`, `n_s,W = 2.282951`, `nSod = 1.440840 < nGood = 1.655230 < nGerb = 2.043482` (`Nest = null`), `L0abs = 103.847717`, `fn = 282.424810 Hz` (`ratio = 28.242481`), `passed: true`, all `'ok'`/`'unconditionally-stable'`.
     - **`BaseS2`:** `Ki = 1.141667`, `Ko = 0.886905`, `Ne = 8.353678`, `k_rad = 516.239695`, `theta = 77.690743°`, `sigma_i = 1017.530603`, `n_y = 1.532804`, `nSod = 1.004109 < nGood = 1.094222 < nGerb = 1.355520`, `Di' = 9.684792`, `arborClr = +1.184792 mm`, `passed: true`, **`fatigueStatus: 'fatigue-margin-warn'`**.
     - **`Trap S1`:** `k = 250`, `Kw = 1.58`, `n_nom = 1.549418`, `n_dir = 1.328072`, `n_static_W = 0.980644 < 1.0`, `nGood(inf) = 0.728487`, `Nest = 193,059.564984`, `@1e5 nGood = 1.048581`, `@5e5 nGood = 0.931077`, `passed: false`, `tight-index-warn`, `yield-fail`, `fatigue-fail`.
     - **`Trap S2`:** `L0abs = 62.308630`, `yCr = 18.866787 < 28.0`, `nBuck = 0.673814`, `passed: false`, `buckling-fail` (flips to `'guided-constrained'` & `passed: true` when `isGuided = true`).
     - **`Trap S3`:** `fn = 147.050909 Hz`, `surgeRatio = 6.002078 < 10.0`, `passed: false`, `surge-resonance-fail`.
     - **`Trap S4a` / `S4b`:** `S4a` (`unwind` `0.60×`, `Sy_eff = 935.804752`, `n_y = 0.757385`, `passed: false`, `unwind-residual-stress-fail`, `yield-fail`, `fatigue-fail`); `S4b` (`Di' = 9.662909 < 9.75`, `arborClr = -0.087091 mm`, `passed: false`, `arbor-bind-fail`, `fatigueStatus: 'fatigue-margin-warn'`).
   - Test all `5` wire presets, all `4` end types, zero-branch static & purely-reversed cases, `customMaterial` (`sourceTag -> 'owner-calibrated'`), and `SpringBenchError` invalid input paths.

2. **Module 2 — `packages/assembly/src/springs/belleville-disc-springs.ts` (`<= 520 LOC`, `EQ-ASSY-009`, `24` Exports):**
   - Export all `24` zero-`TS2308` symbols from `R34` §3.2 (`BellevilleMaterialId`, `BellevilleCharacteristicRegime`, `BellevilleSnapThroughStatus`, `BellevilleDeflectionStatus`, `BellevilleFrictionStatus`, `BellevilleGuideStatus`, `BellevilleMaterialSpec`, `CustomBellevilleMaterialOverride`, `BELLEVILLE_MATERIAL_CATALOG`, `BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO = 0.75`, `BellevilleDiscSpringInput`, `BellevilleCurveSample`, `BellevilleStressSet`, `BellevilleDiscSpringResult`, `SpringsBenchMode`, `SpringsBenchReportInput`, `SpringsBenchReportResult`, `SPRING_BENCH_PRESETS`, `computeAlmenLaszloConstants()`, `evaluateBellevilleDiscPoint()`, `evaluateBellevilleDiscSpring()`, `buildSpringsBenchReport()`, `renderSpringsBenchMarkdown()`, `serializeSpringsBenchJson()`).
   - **Binding Hamilton Reconciliations `#1c` & `#2`:**
     - Lock algebraically self-consistent Almen–Laszlo (1936) trio $(M_{\text{AL}}, C_1, C_2)$ verified to **`<= 1e-12 MPa`** against rigid-section elasticity $\sigma_t(r, z)$.
     - Lock `staticStressStatus` (`< 1.0 -> 'yield-fail'`, `< 1.25 -> 'low-margin-warn'`, else `'ok'`), `fatigueStatus` (`< 1.0 -> 'fatigue-fail'`, `< 1.25 -> 'fatigue-margin-warn'`, else `'ok'`), inferred `isGuided = guideRodDiameterMm != null || housingBoreDiameterMm != null`, and `guideStatus` precedence (radial `'guide-bind-fail'` checked BEFORE stack slenderness `'stack-buckling-fail'`).
     - **`BaseS3` Status Lock:** `BaseS3` yields `nfIII = 1.212695 ∈ [1.0, 1.25)` -> MUST assert **`passed: true` AND `fatigueStatus: 'fatigue-margin-warn'`** (`regime: 'regressive-monotonic'`, all other statuses `'ok'`/`'monotonic-ok'`).
     - All `5` built-in presets emit `sourceTag: 'reference-default'` + explicit mill-cert verification disclaimer in rendered Markdown sheets (flipping to `'owner-calibrated'` on `customMaterial`); `0` Bridgeport DRO sheets (`V8`); `K-08 3×` LF-only zero-timestamp Markdown & JSON determinism across all `3` bench modes (`helical-compression`, `helical-torsion`, `belleville-disc-stack`).
   - **Verified `<= 1e-6` Fixtures (`R34` §5.1–§5.2):**
     - **`BaseS3`:** `delta = 1.968504`, `M_AL = 0.682602`, `C1 = 1.212576`, `C2 = 1.365553`, `F_disc = 3667.602436`, `F_flat = 5093.892273`, `k(s_max) = 3735.521000`, `sigma_OM = -810.718135`, `sigma_I = -1571.111938`, `sigma_II = +747.547573`, `sigma_III = +850.905780`, `nfIII = 1.212695` (`'III'`), `F_load = 3781.033440`, `hyst = 6.005405%`, `OD' = 50.187943 (+0.412057)`, `ID' = 25.223715 (+0.423715)`, `passed: true`, **`fatigueStatus: 'fatigue-margin-warn'`**.
     - **`Trap S5a` / `S5b` / Zero-Rate:** `S5a` (`sPeak = 1.479379 < 1.80`, `FPeak = 3296.037876`, `k = -548.853627`, `FValley = +1885.737304 > 0`, `snap-through-unstable-fail`, `passed: false`); `S5b` (`FValley = -717.426991 < 0`, `bistable-inversion-fail`, `yield-fail`, `fatigue-fail`, `passed: false`); Zero-Rate (`h0 = 2*sqrt(2)` -> **`|k(h0)| <= 1e-12 N/mm`**, `zero-stiffness-plateau`, `zero-rate-plateau-warn`).
     - **`Trap S6`:** `fFric = 0.45`, `F_ideal = 27301.737067`, `F_load = 49639.521940` (`1.8182×`), `F_unload = 18828.784184`, `hyst = 112.852665%`, `OD' = 50.290835 (-0.090835)`, `ID' = 25.126811 (-0.073189)`, `excessive-hysteresis-fail`, `bottoming-overload-fail`, `fatigue-fail`, `guide-bind-fail`, `passed: false`.

3. **Subfolder Barrel & Explicit `vitest.stryker.config.ts` Registration:**
   - Export cleanly from `packages/assembly/src/springs/index.ts`; leave `packages/assembly/src/index.ts` and `packages/assembly/stryker.config.json` untouched!
   - Append `'tests/springs/helical-springs-fatigue-buckling.test.ts'` and `'tests/springs/belleville-disc-springs.test.ts'` right after `packages/assembly/vitest.stryker.config.ts:19` (`8 -> 10`).

## Non-Goals

- Do not touch `packages/assembly/src/index.ts`, `packages/assembly/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/assembly/src/springs/**` or `packages/assembly/tests/springs/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-15-wave-31-track-b.md`:

```bash
npx vitest run packages/assembly/tests/springs/helical-springs-fatigue-buckling.test.ts packages/assembly/tests/springs/belleville-disc-springs.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (discovered via packages/assembly/vitest.stryker.config.ts:19-20!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/assembly stryker run --mutate "src/springs/helical-springs-fatigue-buckling.ts" --concurrency 4
npx --workspace=@sjcad/assembly stryker run --mutate "src/springs/belleville-disc-springs.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H27-T3` + `H27-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H27-T3` + `H27-T5`):** Both pure-TS test suites pass `100%` proving `EQ-ASSY-008` (`BaseS1`, `BaseS2` [`fatigue-margin-warn`], `Trap S1`–`Trap S4b`, all `5` wire presets w/ exact material-dependent Euler–Haringx, Gerber zero-branch `NaN` guards, Basquin finite-life `@1e5`/`@5e5`, `customMaterial` `'owner-calibrated'`) and `EQ-ASSY-009` (`BaseS3` [`fatigue-margin-warn`], `Trap S5a`/`S5b`, Zero-Rate `|k(h0)| <= 1e-12 N/mm`, `Trap S6`, 15-digit rigid-section stress identity `<= 1e-12 MPa`, all `5` Belleville presets, `isGuided` inference & `guideStatus` precedence, mill-cert disclaimer, `K-08 3×` LF-only determinism across all `3` modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `7` allowlisted files (`packages/assembly/src/index.ts` and `packages/assembly/stryker.config.json` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H27-T3`/`H27-T5` CERTIFIED PASS are recorded.
