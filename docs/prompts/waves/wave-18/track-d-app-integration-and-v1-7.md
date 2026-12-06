# Wave 18 Phase 18B — Track D (`W18-APP-INTEGRATION-AND-V1-7`, `feat/wave-18-track-d`) — `@sjcad/cam` Barrel & `91`-Shard `Q-01` Wiring, `H-07` `81/25/6 -> 82/25/5` Promotion, `CamPanel` Turning UI (`52 -> 52` RPCs), `OR-14` `100%`, Two-Pass `W18-R4`, `OR-18` `EQ-CAM-008/009` (`v1.7.0`), E2E & Layer 2 Script `21`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; off-thread Worker zero-copy `Transferable`, deterministic undo/redo, `mm`/`µm`/`in` unit fidelity)*
- `docs/decisions/030-wave-18-v1-7-architecture.md` *(§1 `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap, standby trim trigger `> 490,500 B`, `Q-04` hold `6` groups unless `> 11.8 s`; §4.2 exact barrel, `89 -> 91` shard / `104` pure-module wiring, `H-07` `81/25/6 -> 82/25/5` promotion, `52 -> 52` RPCs, collapsed `<details data-testid="cam-turning-details">` keeping existing milling `CAM_STRATEGY_OPTIONS`/`CAM_DIALECT_OPTIONS` intact & `12-01.png` bounded footer proof, `OR-18` `60 -> 62` `"1.7.0"`)*
- `docs/research/R21-wave-18-v1-7-scope.md` *(§3.3 Worker RPC & UI contract, §7 `EQ-CAM-008` & `EQ-CAM-009` manual sync, §8 Golden Verification Strategy)*
- `docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md` *(§1.3 Per-Stage Cap Ladder & standby guard `> 490,500 B`; §2.2 `Q-04` `11.8 s` trigger; §3.2 Brief `H14-T1`, `H14-T4A`, `H14-T5`)*
- `docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md` *(Phase 18B exact allowlist & Stage Close handoff)*

### File Ownership Boundaries
- **Prerequisites:** Mandatory Stage 0 AND ALL three Phase 18A Tracks (`Track A`, `Track B`, `Track C`) MUST be merged green onto `main` before branching `feat/wave-18-track-d`.
- **Branch & Worktree:** `feat/wave-18-track-d` (branched sequentially off post-18A `main`, `workspace: "share"`).
- **Context Budget & Mandatory `18B-a` / `18B-b` 70% Hard Checkpoint Valve:** Target `55–65%` context; hard stop at **`70%`** with zero compaction. If context approaches `65%` after finishing Sub-Phase `18B-a` (barrel + `89 -> 91` StrykerJS + `H-07` `81/25/6 -> 82/25/5` promotion + `OR-18` `60 -> 62` `"1.7.0"` + Worker/UI + `OR-14` `100%` + two-pass `W18-R4` refresh + unit tests + `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap), commit cleanly on `feat/wave-18-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-d-18ba.md`, and hand off Sub-Phase `18B-b` (Playwright E2E + Layer 2 Script `21` + `PROVED_FAIL` + atomic golden commit + final verify) cleanly to the next session.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `@sjcad/cam` barrel & `Q-01` `89 -> 91` shards / `100 -> 104` pure modules: `packages/cam/src/index.ts`, `packages/cam/stryker.config.json` *(append 4 pure turning modules; preserve `break: 28`!)*, `packages/cam/vitest.stryker.config.ts` *(append ONLY pure-TS `'tests/turning/turning-pure.test.ts'` & `'tests/turning/turning-post-backplot.test.ts'` — NEVER `turning-brep.test.ts`!)*, `.github/workflows/mutation.yml` *(append `cam-turning-core` & `cam-turning-post-backplot` -> `91` shards + `"Merge 91 Shards"`)*, `scripts/run-mutation-summary.mjs` *(`91` shards)*, `packages/kernel/tests/w11-group-q-tools.test.ts` *(`91` shards, `104` total pure modules, Phase 2A `87`, `17` split files)*
  - `H-07` `DECLARED-GAP -> MUST-MATCH` promotion (`81/25/6 -> 82/25/5`): `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/tests/bench-registry.test.ts`, `packages/kernel/scripts/run-benchmarks.mjs` *(append `'H-07'` after `'H-06'` in `HIGHLIGHTED_SUMMARY_METRICS`)*
  - `OR-18` Manual Sync (`60 -> 62` `EQ-*`, `"1.7.0"`): `docs/manual/{README,01-platform-architecture-and-precision,05-horology-gears-fits-and-kinematics,07-cam-toolpaths-simulation-and-posts,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json`, `packages/app/tests/manual-science-audit.test.ts`
  - Worker (`52 -> 52` unchanged RPCs) & `CamPanel` Turning UI: `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/ui/{cam-panel,panel-helpers}.ts`, `packages/app/src/{main.ts,styles.css}`
  - `OR-14` Hover-Help `100%` sync & mandatory 2-pass `W18-R4` refresh: `packages/app/public/knowledge/{hover-help,shop-catalogs}-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts` *(ONLY if 2-pass refresh or static turning table spec requires adjustment; single-pass BANNED!)*
  - Optional standby `Q-04` split (`ONLY` if uncontended `npm run lint > 11.8 s`): `scripts/run-lint.mjs`
  - Unit, E2E & Layer 2 Script `21`: `packages/app/tests/{w8-ui,worker-protocol,w12-stage0-catalog-hydration,w18-turning-cam}.test.ts` *(`w18-turning-cam.test.ts` new)*, `packages/app/e2e/{hover-help,w18-turning-cam}.spec.ts` *(`w18-turning-cam.spec.ts` new)*, `packages/app/handson/scripts/21-w18-turning-cam.handson.ts` *(new — `0` `window.__*` hooks)*, `docs/handson/scripts/21-w18-turning-cam.md` *(new — ADR `013` §6 spec)*, `docs/handson/goldens/21-w18-turning-cam/**` *(dedicated atomic commit)*, `docs/handson/goldens/12-w8-cam-workbench/12-01.png` *(ONLY if needed for collapsed `cam-turning-summary` bar, strictly in its own dedicated atomic commit proving `0.0000%` [`0 px`] drift outside `x ∈ [292, 708], y ∈ [440, 515]`; `12-02..12-04.png` and ALL `19` other golden dirs `01`–`11`, `13`–`20` 100% untouched!)*, `docs/handson/reports/<YYYY-MM-DD>-wave-18-track-d-*.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-d*.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `wasm/**`, `docs/handson/goldens/{01,02,03,04,05,06,07,08,09,10,11,13,14,15,16,17,18,19,20}-*/**`, `docs/handson/goldens/12-w8-cam-workbench/12-0{2,3,4}.png`, `package.json` `"version"` fields (`1.6.0 -> 1.7.0` belongs to Stage Close), Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 030` §1/§4.2, `R21`, `A14`, and Phase 18B allowlist above, integrate Wave 18 end-to-end: export `./turning/index.js` in `@sjcad/cam`, activate `cam-turning-core` & `cam-turning-post-backplot` (`89 -> 91` shards, `100 -> 104` pure modules, `"Merge 91 Shards"`), promote **`H-07` `DECLARED-GAP -> MUST-MATCH`** (`81/25/6 -> 82/25/5`, `108/112` measured), wire `H-07` turning generation & lathe NC posting over existing **`52 -> 52` Worker RPCs** inside `CamPanel`'s collapsed `<details data-testid="cam-turning-details">` (`sourceTag: 'reference-default'` badge, `0.000 µm` `mm`/`µm`/`in` parity, `100%` `OR-14` hover-help), execute mandatory **two-pass `W18-R4` refresh** holding **`P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,900 B`), sync **`OR-18` (`60 -> 62` `EQ-*`, `"1.7.0"`, `17/17` `manual:audit`)**, and ship Playwright E2E + Layer 2 Script `21` (`PROVED_FAIL`, `0` hooks, atomic goldens) passing **`H14-T1`, `H14-T4A`, & `H14-T5`**.

## Technical Specification

### Sub-Phase `18B-a` — Barrel, `91`-Shard `Q-01`, `H-07` Promotion, `OR-18` Manual Sync, Worker/UI, `OR-14`, Two-Pass `W18-R4` & Unit Tests

1. **`@sjcad/cam` Barrel & `Q-01` `89 -> 91` Shards / `100 -> 104` Pure Modules:**
   - Export `export * from './turning/index.js';` from `packages/cam/src/index.ts` (`0` `TS2308`).
   - Append `"src/turning/turning-2axis.ts"`, `"src/turning/turning-backplot.ts"`, `"src/turning/turning-post.ts"`, and `"src/turning/turning-schema.ts"` to `packages/cam/stryker.config.json::mutate` (preserving Track A's `thresholds.break: 28`!).
   - Append ONLY `'tests/turning/turning-pure.test.ts'` and `'tests/turning/turning-post-backplot.test.ts'` to `packages/cam/vitest.stryker.config.ts::include` (**NEVER** add OCCT-importing `turning-brep.test.ts`!).
   - Append 2 shards to `.github/workflows/mutation.yml` (`91-Shard Phase 1 + 2A`, `all 91 parallel shards`, **`Merge 91 Shards & Enforce Package Thresholds`**), `scripts/run-mutation-summary.mjs` (`91` shards), and `packages/kernel/tests/w11-group-q-tools.test.ts` (`91` shards, `104` total pure modules, Phase 2A `87`, `17` split files):
     - **`cam-turning-core`**: `src/turning/turning-schema.ts,src/turning/turning-2axis.ts`
     - **`cam-turning-post-backplot`**: `src/turning/turning-post.ts,src/turning/turning-backplot.ts`
   - Run local Stryker on BOTH new turning shards confirming `>= 65%` kill rate & `0` `RuntimeError`s!

2. **Promote `H-07` (`DECLARED-GAP -> MUST-MATCH`, `81/25/6 -> 82/25/5`, `75/26/11 -> 76/26/10`):**
   - `packages/kernel/src/bench/metric-registry.ts`: update header comment (`L63-64`) and `H-07` (`L947-961`: `tier: 'MUST_MATCH'`, `gate: 'verify'`, `unit: 'mm'`, `comparator: 'lte'`, `target: 1e-4`, `targetSummary: 'OD/ID rough (G71), finish (G70), groove/part (G75), single-point thread (G76/G32), Swiss Z-zone; FK back-plot tip error <= 1e-4 mm (horology) / 1e-3 mm (machining), 0 gouges, 6/6 chuck safety, K-08 identical'`, `milestone: 'Wave 18'`, remove `gapReason`; keep `Q-01.target: 58` unchanged!).
   - `packages/kernel/tests/bench-registry.test.ts`: update `L37-44` (`mustMatch: 82`, `beat: 25`, `declaredGap: 5`, `verify: 76`, `bench: 26`, `report_only: 10`), `L64-72` (5 declared gaps removing `'H-07'`, plus `getMetricSpec('H-07')` assertion mirroring `D-02`), `L227-233`, `L238`, `L260`, `L269`, `L272`.
   - `packages/kernel/scripts/run-benchmarks.mjs`: append `'H-07'` immediately after `'H-06'` in `HIGHLIGHTED_SUMMARY_METRICS` (`L138`).

3. **`OR-18` Platform & Science Manual Sync (`60 -> 62` `EQ-*`, `platformVersion: "1.7.0"`, `+0 B` `P-18`):**
   - Update `docs/manual/formula-registry.json`: bump `platformVersion: "1.6.0" -> "1.7.0"`, append **`EQ-CAM-008`** and **`EQ-CAM-009`** (`62` total `EQ-*`, referencing exact split turning test files per `R21` §7).
   - Update `docs/manual/{README,01-platform-architecture-and-precision,05-horology-gears-fits-and-kinematics,07-cam-toolpaths-simulation-and-posts,08-calibration-accuracy-audit-and-diagnostics}.md` (`R21` §7 exact sections).
   - Expand `packages/app/tests/manual-science-audit.test.ts`: update `L237` (`'1.7.0'`) & `L240` (`62`), and add Test `17/17` proving `EQ-CAM-008` (`computeCssSpindleRpm`, `computeTnrOffset` `45°` `<= 1e-12 mm`, constant-chip-area equality `<= 1e-12 mm²`) & `EQ-CAM-009` (all 3 lathe dialects back-plot `<= 1e-5 mm`, `6/6` safety, `K-08` `3×` SHA-256 parity), verifying deterministic zero-CDN `dist/manual.html`.

4. **Worker (`52 -> 52` Unchanged RPCs), `CamPanel` Turning UI, `OR-14` `100%` & Mandatory Two-Pass `W18-R4`:**
   - **Worker (`protocol.ts`, `cad.worker.ts`, `cad-client.ts` — ZERO New RPC Pairs!):**
     - Add optional `readonly turning?: CamTurningGenerateParams | undefined` on `CamGenerateRequestParams` (`protocol.ts:1023`, `GENERATE_CAM_TOOLPATH` `L1418`) and optional `readonly turningDialect?: TurningDialectId | undefined` on `CamPostRequestParams` (`protocol.ts:1084`, `POST_PROCESS_CAM_PROGRAM` `L1428`), widening `CamPostResultPayload.dialect` to accept `TurningDialectId`. When omitted, existing milling strategies & dialects behave `100%` identically!
     - In `cad.worker.ts`, when `params.turning?.enabled === true`: extract `TurningProfile2D` from active solid (or deterministic stepped-arbor fallback when demoing) via `extractTurningProfileFromBRep`, run `generateTurningProgram`, project moves `(R, Z) -> (X=R, Y=0, Z=Z)` into zero-copy `Float32Array` `CamToolpathOverlayPayload`, and cache the `TurningProgram` off-thread so `POST_PROCESS_CAM_PROGRAM` with `turningDialect` runs `postProcessTurningProgram` + `verifyTurningBackPlot` (`P-13 = 0`, `P-17 = 0`, `0` main-thread domain imports!).
   - **`CamPanel` UI (`cam-panel.ts`, `main.ts`, `styles.css` — Preserve Existing Milling Arrays!):**
     - Leave `CAM_STRATEGY_OPTIONS` (5 milling strategies) and `CAM_DIALECT_OPTIONS` (8 milling dialects) **100% unchanged** (`w8-ui.test.ts` & `W15_STATIC_TABLE_SPECS` intact!).
     - Mount a **collapsed-by-default `<details data-testid="cam-turning-details">`** (`<summary data-testid="cam-turning-summary">2-Axis Turning &amp; Swiss-Type Lathe (H-07)</summary>`) below `this.#warningsEl` inside `tpPane`, containing:
       - Prominent `sourceTag: 'reference-default'` safety badge (`TODO-OWNER: No physical lathe configured — verify chuck clearance & dry-run before cutting`)
       - Catalog-backed `<select>` controls (`shop-catalogs-v1.json::uiSelectOptions`, `+0 B` JS!): Operation (`cam-turning-op-select`), Machine Style (`cam-turning-machine-style`: `Conventional Chuck` / `Swiss Guide-Bushing`), Lathe Dialect (`cam-turning-dialect-select`: `haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe`)
       - Unit-aware length inputs honoring `mm`/`µm`/`in` with **`0.000 µm` round-trip drift** via `#applyDisplayUnit`: `stockOdMm`, `chuckClearanceZMm`, `threadPitchMm`, `grooveBladeWidthMm`, plus `cssMPerMin` and `maxRpmG50`
       - Action buttons: **`Generate Turning Program (H-07)`** (`cam-turning-generate-btn`) and **`Post & Back-Plot Turning NC`** (`cam-turning-post-btn`) displaying `6/6` back-plot status & enabling download.
   - **`OR-14` Hover-Help (`hover-help-v1.json`, `+0 B` JS):** Register ONLY new interactive `INTERACTIVE_TAGS` `data-testid`s lexicographically (`hover-help-coverage.test.ts` `100%`, `0` orphans, `0` `M*` jargon).
   - **Mandatory Two-Pass `W18-R4` Refresh (+ Standby Guard `> 490,500 B`) & `Q-04` (`> 11.8 s`) Check:**
     - Run strictly **two-pass unified `collectUnifiedChunkCopyBlocks`** on `shop-catalogs-v1.json` (single-pass BANNED!).
     - Run `node scripts/check-bundle-size.mjs`: if App JS exceeds **`490,500 B`**, externalize any remaining Wave 18 turning/UI lookup tables into `shop-catalogs-v1.json` and compact raw `createEl()` calls in `cam-panel.ts` to land **`<= 490,000 B` Target** (hard veto above **`495,000 B`**, strictly `3` `.js` assets, `4,625,179 B` WASM `+0 B`, `dist/sw.js <= 2,900 B`).
     - Run `time npm run lint`: hold `6` groups unless uncontended desktop runtime exceeds **`11.8 s`** (if `> 11.8 s`, split `app-suites` into `app-unit-tests` + `app-e2e-handson-perf` in `scripts/run-lint.mjs` + `w11-group-q-tools.test.ts`).
   - **Unit Tests:** Author `packages/app/tests/w18-turning-cam.test.ts` (and update `w8-ui.test.ts` / `worker-protocol.test.ts` / `w12-stage0-catalog-hydration.test.ts` as needed) proving `0.000 µm` `mm`/`µm`/`in` round-trip parity, `sourceTag: 'reference-default'` badge, validation guards, and `52 -> 52` RPC compatibility (`@sjcad/app` Tier-A `>= 93.0%`).

*(**70% Hard Checkpoint Valve:** If context reaches `65–70%` here, commit clean `18B-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-d-18ba.md`, and exit cleanly for `18B-b`.)*

### Sub-Phase `18B-b` — Playwright E2E & Layer 2 Script `21` (`PROVED_FAIL` + Atomic Golden Commit)

5. **Playwright E2E (`packages/app/e2e/w18-turning-cam.spec.ts` + `hover-help.spec.ts`):**
   - Author `packages/app/e2e/w18-turning-cam.spec.ts` (`<= 20 s`) proving:
     1. Open `CAM Workbench -> Setup & Toolpaths`, expand `cam-turning-details`, verify `reference-default` badge, switch `mm -> in -> um -> mm` proving **`0.000 µm` round-trip drift**, select `Swiss Guide-Bushing`, and generate `H-07` turning program off-thread in the Web Worker.
     2. Post & download live `haas-lathe`, `fanuc-lathe`, and `linuxcnc-lathe` NC code verifying `G18`, `G50`, `G96`, `G97`, `M30`, and `6/6` back-plot PASS!
     3. Verify `OR-14` Hover-Help on turning controls AND `context.setOffline(true)` (`E-01`) under `COOP`/`COEP` with `0` console/page/WebGL errors.
   - Update `packages/app/e2e/hover-help.spec.ts:188-191` to expand `cam-turning-details` when `ctab === 'cam-tab-toolpaths'` (mirroring `mach-d02-details` at `L160-165`) so live-DOM coverage inspects 100% of turning controls.

6. **Layer 2 Hands-On Script `21` (`packages/app/handson/scripts/21-w18-turning-cam.handson.ts` + `docs/handson/scripts/21-w18-turning-cam.md`):**
   - Real pointer clicks & keyboard input ONLY (**`0` `window.__*` hooks**), `4` steps:
     - `21-01`: Open `CAM Workbench`, expand `2-Axis Turning & Swiss-Type Lathe (H-07)`, verify `reference-default` badge, select `Swiss Guide-Bushing`, generate `H-07` turning toolpath showing live 3D XZ turning overlay.
     - `21-02`: Switch UI unit `mm -> in -> mm` proving `0.000 µm` round-trip parity and adjust thread pitch & blade width.
     - `21-03`: Post `Haas ST-10 Lathe` & `LinuxCNC 15L Lathe` (`G7`, `G18`, `G50`, `G96`, `G97`, `6/6` back-plot PASS) showing verified G-code preview.
     - `21-04`: Clear overlay & close `CAM Workbench` cleanly (`0` console/page/WebGL errors).
   - Run mandatory `--prove-failure` blank-draw negative control (**`4/4 PROVED_FAIL`**), visually inspect every full-size Script `21` PNG on the primary model, and commit `docs/handson/goldens/21-w18-turning-cam/**` in a **dedicated atomic commit**.
   - **Historical Golden Integrity Check (`01`–`20`):** ALL `19` other golden directories (`01`–`11`, `13`–`20`) AND `12-02..12-04.png` MUST remain **`100%` untouched (`0.0000%` drift)**. Keep `docs/handson/goldens/12-w8-cam-workbench/12-01.png` untouched if it passes `<= 0.50%`; ONLY if the collapsed `<summary>` bar requires refreshing `12-01.png`, commit strictly `12-01.png` in its own dedicated atomic commit proving **`0.0000%` (`0 px`) drift everywhere outside `x ∈ [292, 708], y ∈ [440, 515]`**!

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, `packages/app/occt-wasm-vite-plugin.ts`, `wasm/**`, `docs/handson/goldens/{01..11,13..20}-*/**`, `docs/handson/goldens/12-w8-cam-workbench/12-0{2,3,4}.png`, `"version"` fields (`1.6.0 -> 1.7.0` belongs to Stage Close), or Coordinator-Only docs (incl. `ADR 011` amendment).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
time npm run lint
npm run manual:audit
npm run manual:build
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-d.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H14` `H14-T1`, `H14-T4A`, `H14-T5` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run manual:audit` (`17/17`, `62` `EQ-*`, `"1.7.0"`), `npm run manual:build` (zero-CDN deterministic `dist/manual.html`), `npm run verify` (`bench-registry.test.ts` `82/25/5`, `w11-group-q-tools.test.ts` `91` shards / `104` pure modules / `"Merge 91 Shards"`, `w18-turning-cam.spec.ts` + `hover-help.spec.ts` E2E), `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `npm run lint` (`< 12.0 s`, `0` warnings), and Layer 2 `01`–`21` (Script `21` `4/4 PROVED_FAIL`, `0` hooks, `19/20` historical dirs + `12-02..12-04.png` 100% untouched) all pass; `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS **`<= 495,000 B`** (Target **`<= 490,000 B`**), **`4,625,179 B` WASM `+0 B`**, and `dist/sw.js <= 2,900 B < 5,000 B`; local Stryker on `cam-turning-core` & `cam-turning-post-backplot` clears `>= 65%` with `0` `RuntimeError`s; certified by **both `@jay` and `@hamilton` (`H14-T1`, `H14-T4A`, `H14-T5`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports), Worker RPC count stays `52 -> 52` (`P-13 = 0`, `P-17 = 0`), `hover-help-coverage.test.ts` & `hover-help.spec.ts` prove `100%` coverage with `0` orphaned keys, `packages/cam/vitest.stryker.config.ts` remains `100%` OCCT-free (`turning-brep.test.ts` excluded), `packages/cam/stryker.config.json::thresholds.break` remains `28`, two-pass `W18-R4` was used (zero single-pass regression), and all immutable lock files + `19` non-`12-01` golden dirs have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Live Playwright E2E and unit tests prove (a) posted live `haas-lathe`, `fanuc-lathe`, and `linuxcnc-lathe` NC code contains `G18`, `G50`, `G96`, `G97`, `M30`, `reference-default` warnings, and passes `6/6` back-plot; (b) switching `mm`/`µm`/`in` across turning inputs yields `0.000 µm` round-trip drift; (c) existing milling strategies/dialects in `w8-ui.test.ts` remain `100%` unchanged; and (d) `context.setOffline(true)` loads cleanly under `COOP`/`COEP` with `0` WebGL/console errors.
