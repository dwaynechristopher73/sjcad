# Wave 32 Phase 32A — Track B (`W32-HEADLESS-LEATHER-CLOSURES`, `feat/wave-32-track-b`) — Headless Option A `@sjcad/leather` Zipper-Channel & Curved-Corner Tape Mechanics (`EQ-LEATH-018`) & Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-019`, `16/16` IEEE-754 Fixtures + `4/4` `sliderWindowClearanceMm` + Hamilton Reconciliations `#1`–`#3`, `+0 B` App JS, `Track A ∩ Track B = ∅`)

## Context

- **Role:** `@continental-builder` (Phase 32A Track B — runs **in parallel** with Track A off post-Stage-0A `main`, `Track A ∩ Track B = ∅`).
- **Authority:** [ADR 044](../../../decisions/044-wave-32-v1-21-architecture.md) §3 · [R35](../../../research/R35-wave-32-v1-21-scope.md) §3.2–§3.4, §4.1–§4.2, §5 · [A28](../../../analysis/A28-wave-32-p18-headroom-and-v1-21-metrology.md) §5 & Brief `H28-T3` / `H28-T5` · [WAVE-32-MANIFEST.md](./WAVE-32-MANIFEST.md).
- **Precision Profile (`NORTH-STAR.md`):** **`leather`** (`5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up, `N`, `MPa = N/mm²`, `°`, `%`; `100%` pure TypeScript, `0` OCCT WASM imports, `0` DOM/Three.js/storage imports per `ADR 012` & `boundaries.test.ts`).
- **Zero-`P-18`, Zero-`TS2308` & Auto-Glob `vitest.stryker.config.ts` Discovery:**
  - `packages/leather/src/index.ts` and `packages/leather/stryker.config.json` are owned exclusively by Track C -> Track B exports ONLY from `packages/leather/src/closures/index.ts` -> **strictly `+0 B` App JS** in Track B!
  - `packages/leather/vitest.stryker.config.ts:12` already uses auto-glob `include: ['tests/**/*.test.ts']` -> **`0` config edits needed** (`tests/closures/*.test.ts` are discovered automatically by Vitest and StrykerJS!).
  - **CRITICAL LIVE `TS2308` GUARD:** `COBRA_CLASS_4_MAX_STACK_MM = 22.2` ALREADY exists at `packages/leather/src/dfm/leather-dfm.ts:79` (re-exported via `dfm/index.ts:40`). Engine 2 MUST import it directly from `'../dfm/leather-dfm.js'` and **NOT re-export it** -> proven **`0` `TS2308` collisions** across all `44` new symbols (`20` + `24`) vs all `552` root-barreled (`596` total) and `611` all-src (`655` total) `@sjcad/leather` exports!

### File Ownership Boundaries & Workspace Isolation

- **Worktree & Branch:** `/tmp/sjcad-w32-track-b` on `feat/wave-32-track-b` off post-Stage-0A `main` (**NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`**).
- **Writable Allowlist (EXACT — 6 files ONLY):**
  1. `packages/leather/src/closures/zipper-channel-and-corners.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-018`, `20` exports)*
  2. `packages/leather/src/closures/rolled-handle-and-anchor.ts` *(`[NEW]`, `<= 520 LOC`, `EQ-LEATH-019`, `24` exports)*
  3. `packages/leather/src/closures/index.ts` *(`[NEW]` subfolder barrel ONLY)*
  4. `packages/leather/tests/closures/zipper-channel-and-corners.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  5. `packages/leather/tests/closures/rolled-handle-and-anchor.test.ts` *(`[NEW]` pure-TS, `0` OCCT)*
  6. `docs/handoffs/sessions/2026-12-15-wave-32-track-b.md` *(`[NEW]`)*
- **Forbidden (Strict Disjointness `Track A ∩ Track B = ∅`):** `packages/leather/src/index.ts` *(Track C ONLY!)*, `packages/leather/stryker.config.json` *(Track C ONLY!)*, `packages/leather/vitest.stryker.config.ts` *(`L12` auto-glob already covers `tests/closures/*.test.ts`!)*, all existing files under `packages/leather/src/`, `packages/assembly/**` *(Track A owns `packages/assembly/stryker.config.json`!)*, `packages/cam/**`, `packages/horology/**`, `packages/kernel/**` *(Track A owns `w11-group-q-tools.test.ts` in Phase 32A!)*, `scripts/**`, `.github/workflows/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

## Goal

Based on the context above, deliver the complete pure-TS headless Option A `@sjcad/leather` hardware-closure & carry-handle engine (`closures/zipper-channel-and-corners.ts` `EQ-LEATH-018` + `closures/rolled-handle-and-anchor.ts` `EQ-LEATH-019`) matching all `16/16` verified IEEE-754 fixtures (`BaseL1`–`BaseL3`, `Trap L17`–`Trap L22`) and `4/4` `sliderWindowClearanceMm` defaults to `<= 1e-6`, satisfying ALL code-level binding Hamilton Reconciliations (`#1`–`#3` from `A28` §5.3), CCW/CW winding & `DFM-L04` / `OR-02` / `OR-11` shop metrology, `>= 92%` V8 line coverage, **`>= 80%` local Stryker mutation kill rate** with `0` `RuntimeError`s on BOTH modules, `K-08 3×` byte-identical LF-only zero-timestamp Markdown/JSON determinism, `P-13 = 0`, and strictly `+0 B` App JS.

## Technical Specification

Follow the exact exported types, constants, functions, validation guards, `LeatherPattern2D` schemas, and governing physics in `R35` §3.2–§3.4 & §4.1–§4.2, strictly enforcing Binding Hamilton Reconciliations `#1`–`#3` (`A28` §5.3):

1. **Module 1 — `packages/leather/src/closures/zipper-channel-and-corners.ts` (`<= 520 LOC`, `EQ-LEATH-018`, `20` Exports):**
   - Export all `20` zero-`TS2308` symbols from `R35` §3.2 (`LeatherClosureErrorCode`, `LeatherClosureError extends RangeError`, `ClosureSourceTag`, `ZipperGaugeClass`, `ZipperElementKind`, `ZipperTapeEngagementStatus`, `ZipperCornerStatus`, `ZipperSliderParkStatus`, `ZipperGaugeReferenceSpec`, `ZIPPER_GAUGE_REFERENCE_CATALOG`, `MIN_ZIPPER_TAPE_ENGAGEMENT_MM = 3.0`, `WARN_ZIPPER_TAPE_ENGAGEMENT_MM = 4.5`, `DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM = 3.2`, `ZipperChannelCornerInput`, `ZipperChannelCornerResult`, `ZipperChannelPatternSetResult`, `evaluateZipperChannelAndCorners()`, `buildZipperChannelPatternSet()`, `renderZipperChannelMarkdown()`, `serializeZipperChannelJson()`).
   - **Binding Hamilton Reconciliations `#1` & `#3` (Mandatory):**
     - Expose `readonly sliderWindowClearanceMm: number` (`h_win - w_slider`); validate `sliderWidthMm > 0`; flip `sourceTag -> 'owner-measured'` on any geometry/foot/slider override; emit a **non-blocking advisory warning** whenever `sliderWindowClearanceMm < 0` (`#3`: `+1.00 mm`, `#5`: `+0.30 mm`, `#8`: `-0.40 mm`, `#10`: `-1.50 mm` at default `c_win = 2.5 mm`) strictly preserving `Trap L18(b)` `passed: true`.
     - Enforce every domain singularity throw (`LeatherClosureError('INVALID_ZIPPER_CHANNEL_PARAMS', ...)`: `L_tooth >= p_t`, `minToothGapMm >= g_0`, `tapeWidthMm <= teethWidthMm`, `R_z != null && R_z <= w_t / 2`, `k_tab ∉ [0.35, 0.55]`, `theta_c ∉ (0, 180]`, `c_win < 0`, `m_win <= 0`, `w_foot <= 0`, `L_open <= 0`) and emit an explicit empty-corridor warning when `y_stitch_min > y_stitch_max`.
     - Emit `2` schema-conforming `LeatherPattern2D` patterns (`recessedZipperPanel` with CCW outer `cutContour` & **CW interior cutout window `cutHoles[0]`** via `ensurePolygonWinding`, plus `zipperEndTabChape` with CCW outer, fold creases, step-lap skive zone, stitch box), exact `computePatternCuttingRuleMm()` (`OR-02`/`OR-11`), non-falsifying `DFM-L04` (`classifyNonLaserableMaterial`), and `K-08 3×` LF-only zero-timestamp Markdown/JSON.
   - **Verified `<= 1e-6` Fixtures (`R35` §5.1, `A28` §5.2):**
     - **`BaseL1` (`#5`, `R_z=25`):** `h_win=10.8`, `sliderClr=+0.3`, `y_st=8.4` (`[6.6, 12.0]`), `e_tape=6.6`, `c_foot=5.5 >= 3.7`, `g_in=0.5216`, `R_hard=8.7`, `R_safe=10.707692`, `R_col=15.0`, `R_smooth=22.5`, `eps=-60%`, `dL_tape=23.561945`, `L_park=18.0`, `L_usable=162.0`, `dL_fold=5.780530`, `L_tab=35.780530`, `passed: true`.
     - **`Trap L17(a)` (`w_foot=5.0`, `R_z=null`):** `h_win=9.8`, `sliderClr=-0.7` (warn), `c_foot=5.0 < 5.5`, `footCol=true`, `corner='straight-ok'`, `passed: false`.
     - **`Trap L17(b)` (`c_win=6.0`, `m_win=4.5`):** `e_tape=1.6 < 3.0`, `tape='tape-tearout-fail'`, `passed: false`.
     - **`Trap L18(a)` (`#8`, `R_z=12.0`):** `sliderClr=-0.4`, `g_in=0.081667 < 0.15`, `corner='teeth-jam-fail'`, `passed: false`.
     - **`Trap L18(a-coil)` (`#3`, `R_z=11.0`):** `sliderClr=+1.0`, `g_in=0.244545 >= 0.08`, `R_z=11.0 <= R_col=13.0`, `corner='inner-tape-collapse-fail'`, `passed: false`.
     - **`Trap L18(b)` (`#8`, `R_z=18.0`):** `sliderClr=-0.4` (non-blocking warn), `g_in=0.387778 >= 0.15`, `corner='tape-ripple-warn'`, **`passed: true`**.
     - **`Trap L19` (`#8`, `L_open=28`, `t_tab_fold=1.6`):** `L_park=21.0`, `L_usable=7.0 < 10.0`, `dL_fold=7.288495`, `L_tab=37.288495`, `park='slider-park-fail'`, `passed: false`.

2. **Module 2 — `packages/leather/src/closures/rolled-handle-and-anchor.ts` (`<= 520 LOC`, `EQ-LEATH-019`, `24` Exports):**
   - Import canonical `COBRA_CLASS_4_MAX_STACK_MM` directly from `'../dfm/leather-dfm.js'` (**do NOT re-export!**) and export all `24` zero-`TS2308` symbols from `R35` §3.2 (`LeatherClosureWorkbenchMode`, `HandleWrapGrainStatus`, `HandleArchBendStatus`, `ChapeBarFitStatus`, `AnchorStitchPatternKind`, `AnchorGoverningMode`, `AnchorStructuralStatus`, `DEFAULT_HANDLE_CORD_FOOT_MM = 2.5`, `DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA = 10.0`, `DEFAULT_ANCHOR_KNOT_EFFICIENCY = 0.7`, `DEFAULT_ANCHOR_LOAD_SHARE_FACTOR = 0.65`, `RolledHandleWrapInput`, `RolledHandleWrapResult`, `DRingChapeAnchorInput`, `DRingChapeAnchorResult`, `HandleAndAnchorPatternSetResult`, `LeatherClosureWorkbenchInput`, `LeatherClosureWorkbenchResult`, `evaluateRolledHandleWrap()`, `evaluateDRingChapeAnchor()`, `buildHandleAndAnchorPatternSet()`, `buildLeatherClosureWorkbench()`, `renderLeatherClosureWorkbenchMarkdown()`, `serializeLeatherClosureWorkbenchJson()`).
   - **Binding Hamilton Reconciliations `#2` & `#3` (Mandatory):**
     - Lock `flangeEdgeMarginMm > 0` hard throw; composed two-tier `boxHeightMm` guard (hard throw `> Math.min(anchorFrontLengthMm, anchorReturnLengthMm)` + advisory warn `> Math.min(anchorFrontLengthMm, anchorReturnLengthMm) - 2.0`); clamped `topRowPerforationRatio = Math.min(1.0, (n_row * d_hole) / W_chape)`; native ECMAScript `Math.round` stitch counts across `'box-x'`/`'box-only'`/`'double-bar'`; eccentric loaded-face-ply peel tear-out $F_{\text{cap,leather}} = W_{\text{net}} t_{\text{chape}} \sigma_{u,\text{leather}}$; deterministic strict-`<` `AnchorGoverningMode` tie-break (`'d-ring-bearing-governed'` -> `'leather-perforation-governed'` -> `'thread-shear-governed'` -> `'fold-crest-tensile-governed'`); Cobra Class 4 sewn-stack warning when `t_chape + t_fold > COBRA_CLASS_4_MAX_STACK_MM` (`22.2 mm`); non-falsifying `DFM-L04` (`co2LaserBlocked = true` without falsifying geometric `passed`); CCW `LeatherPattern2D` (`rolledHandleWrapBlank`, `dRingAnchorChape`), unified `buildLeatherClosureWorkbench()` (`2`/`2`/`4` patterns across the `3` modes), and `K-08 3×` LF-only zero-timestamp Markdown/JSON.
   - **Verified `<= 1e-6` Fixtures (`R35` §5.1, `A28` §5.2):**
     - **`BaseL2` (`d_c=10`, `t_w=1.6`, `R_arch=75`):** `W_core=35.939820`, `W_blank=48.939820`, `dW_na=+4.523893`, `eps_grain=15.384615%`, `D_out=13.2`, `eps_arch=-8.8%`, `dL_arch=27.646015`, `passed: true`.
     - **`Trap L20(a)` (`d_c=6`, `t_w=3.2`):** `W_blank=40.897343`, `dW_na=+9.047787`, `eps_grain=39.639640% > 22%`, `grain='wrap-grain-crack-fail'`, `passed: false`.
     - **`Trap L20(b)` (`R_arch=30`):** `eps_arch=-22.0%`, `arch='underside-buckle-fail'`, `passed: false`.
     - **`BaseL3` (`25 mm` Box-X, `400 N`):** `dW_bar=0.5`, `L_wrap=10.461504`, `L_blank=70.461504`, `sig_bear=3.555556`, `F_bear=1125.0`, `F_fold=2640.0`, `N_st=34`, `F_thr_cap=4115.02`, `phi_perf=0.28`, `W_net=18.0`, `F_leath=1267.2`, `F_gov=1125.0`, `SF=2.8125`, `gov='d-ring-bearing-governed'`, `passed: true` (`0` warnings).
     - **`Trap L21(a)` (`d_bar=2.5`, `600 N`):** `sig_bear=15.0`, `F_bear=400.0`, `SF=0.666667 < 1.5`, `st='structural-overload-fail'`, `passed: false`.
     - **`Trap L21(b)` (`W_chape=26.5`, `W_bar_in=25.0`):** `dW_bar=-1.5 < 0`, `fit='chape-jam-fail'`, `passed: false`.
     - **`Trap L22(a)` (`12 SPI`, `d_hole=1.8`):** `n_row=10`, `N_st=68`, `phi_perf=0.72 >= 0.45`, `W_net=7.0`, `F_leath=369.6`, `SF=0.616`, `gov='leather-perforation-governed'`, `st='postage-stamp-perforation-fail'`, `passed: false`.
     - **`Trap L22(b-1)` (`t_fold=0.4`):** `F_fold=440.0`, `SF=1.1 < 1.5`, `gov='fold-crest-tensile-governed'`, `passed: false`.
     - **`Trap L22(b-2)` (`double-bar`, `F_thr=44`):** `N_st=4`, `F_thr_cap=160.16`, `SF=0.4004 < 1.5`, `gov='thread-shear-governed'`, `passed: false`.

3. **Subfolder Barrel Only (`+0 B` App JS):**
   - Export cleanly from `packages/leather/src/closures/index.ts`; leave `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, AND `packages/leather/vitest.stryker.config.ts` untouched!

## Non-Goals

- Do not touch `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `packages/leather/vitest.stryker.config.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/app/**`, or `docs/manual/**`.
- Do not import OCCT WASM, Three.js, DOM, or browser APIs anywhere in `packages/leather/src/closures/**` or `packages/leather/tests/closures/**`.

## Verification Protocol & Dual Build-Gate Sign-Off

Record full evidence in `docs/handoffs/sessions/2026-12-15-wave-32-track-b.md`:

```bash
npx vitest run packages/leather/tests/closures/zipper-channel-and-corners.test.ts packages/leather/tests/closures/rolled-handle-and-anchor.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run test:coverage  # verify >= 92% V8 line coverage on both new modules
# Run local Stryker against BOTH new modules (auto-discovered via packages/leather/vitest.stryker.config.ts:12!)
# Confirm >= 80% mutation kill rate & 0 RuntimeErrors on EACH module:
npx --workspace=@sjcad/leather stryker run --mutate "src/closures/zipper-channel-and-corners.ts" --concurrency 4
npx --workspace=@sjcad/leather stryker run --mutate "src/closures/rolled-handle-and-anchor.ts" --concurrency 4
npm run verify
node scripts/check-bundle-size.mjs  # must be +0 B vs Stage 0A (<= 484,000 B hard cap), 4,633,543 B WASM
```

Obtain **Dual Independent Sign-Off** from `@jay` (3-layer QA) and `@hamilton` (**Brief `H28-T3` + `H28-T5`**) before merging to `main`.

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Metrology & Physics Pass (`H28-T3` + `H28-T5`):** Both pure-TS test suites pass `100%` proving `EQ-LEATH-018` (`BaseL1`, `Trap L17(a/b)`, `Trap L18(a)`, `Trap L18(a-coil)`, `Trap L18(b)` [`passed: true`], `Trap L19`, `4/4` `sliderWindowClearanceMm`, all singularity throws, empty-corridor warn, CCW outer / CW window hole) and `EQ-LEATH-019` (`BaseL2`, `Trap L20(a/b)`, `BaseL3`, `Trap L21(a/b)`, `Trap L22(a)`, `Trap L22(b-1)`, `Trap L22(b-2)`, `flangeEdgeMarginMm > 0`, two-tier `boxHeightMm`, `phi_perf <= 1.0`, JS `Math.round`, Cobra `> 22.2 mm` sewn-stack warn, `DFM-L04` non-falsifying `passed`, `OR-02`/`OR-11` zero-kerf clicker rule, `'owner-measured'` overrides, `K-08 3×` LF-only determinism across all `3` modes, `P-13 = 0`) to `<= 1e-6`.
2. **Coverage, Mutation & Boundary Pass:** Both new modules (`<= 520 LOC` each) achieve **`>= 92%` V8 line coverage** and **`>= 80%` local Stryker mutation score** with **`0` `RuntimeError`s**, `boundaries.test.ts` passes `5/5`, `npm run verify` passes (`0` warnings), and App JS `P-18` is strictly `+0 B` vs Stage 0A (`<= Stage 0A`, max `484,000 B`, `4,633,543 B` `+0 B` WASM).
3. **Disjointness & Dual Certification Pass:** `git diff --name-only` touches strictly the `6` allowlisted files (`packages/leather/src/index.ts`, `stryker.config.json`, and `vitest.stryker.config.ts` untouched, `Track A ∩ Track B = ∅`), and both `@jay` CERTIFIED PASS and `@hamilton` Brief `H28-T3`/`H28-T5` CERTIFIED PASS are recorded.
