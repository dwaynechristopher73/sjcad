# Wave 19 Phase 19B — Track D (`W19-APP-INTEGRATION-AND-V1-8`, `feat/wave-19-track-d`) — `@sjcad/interchange` Barrel & `93`-Shard `Q-01` Wiring, `MachineryPanel` `D-02` Phase 2 UI (`52 -> 52` RPCs), `OR-14` `100%`, Mandatory `W19-R4` (+ Automatic `> 490 KB` Standby Trim), `OR-18` `EQ-INT-012/013` (`v1.8.0`), E2E & Layer 2 Script `22`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; off-thread Worker zero-copy `Transferable`, deterministic undo/redo, `mm`/`µm`/`in` unit fidelity)*
- `docs/decisions/031-wave-19-v1-8-architecture.md` *(§1 `P-18 <= 490,000 B` Target [`<= 488,500 B` Stretch] / `<= 495,000 B` Hard Cap, mandatory `W19-R4` + automatic `> 490,000 B` standby trim valve `W19-R1..W19-R3` gated by `H15-T2`, `Q-04` hold `6` groups unless `> 11.8 s`; §4.2 exact barrel, `92 -> 93` shard / `106` pure-module wiring, `52 -> 52` RPCs, collapsed sibling `<details data-testid="mach-d02-gdt-details">` preserving all `21/21` historical golden dirs `01`–`21` untouched, `OR-18` `62 -> 64` `"1.8.0"`)*
- `docs/research/R22-wave-19-v1-8-scope.md` *(§3.3 Worker RPC & UI contract, §5 Golden Verification Strategy)*
- `docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md` *(§1.2 `W19-R1..W19-R4` untouched reclamation pool; §1.3 Hard Cap Ladder; §1.5 `Q-04` `11.8 s` trigger; §3 Brief `H15-T1`, `H15-T2` [if standby trim triggered], `H15-T4`, `H15-T5`)*
- `docs/prompts/waves/wave-19/WAVE-19-MANIFEST.md` *(Phase 19B exact allowlist & Stage Close handoff)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside an isolated worktree `/tmp/sjcad-w19-track-d` branched sequentially off post-19A `origin/main` (ONLY after ALL three Phase 19A Tracks `A`, `B`, and `C` are merged green onto `main`).
- **Branch:** `feat/wave-19-track-d` (`workspace: "share"`).
- **Context Budget & Mandatory `19B-a` / `19B-b` 70% Hard Checkpoint Valve:** Target `55–65%` context; hard stop at **`70%`** with zero compaction. If context approaches `65%` after finishing Sub-Phase `19B-a` (barrel + `92 -> 93` StrykerJS + `OR-18` `62 -> 64` `"1.8.0"` + Worker/UI + `OR-14` `100%` + mandatory `W19-R4` [+ standby `W19-R1..R3` if `> 490,000 B`] + unit tests + `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap), commit cleanly on `feat/wave-19-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-d-19ba.md`, and hand off Sub-Phase `19B-b` (Playwright E2E + Layer 2 Script `22` + `PROVED_FAIL` + atomic golden commit + final verify) cleanly to the next session.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `@sjcad/interchange` barrel & `Q-01` `92 -> 93` shards / `104 -> 106` pure modules: `packages/interchange/src/2d/index.ts` *(re-export `./technical-drawing-{gdt,multisheet,gdt-brep}.js`; `packages/interchange/src/index.ts` only if an explicit top-level alias is needed, `0` `TS2308`)*, `packages/interchange/stryker.config.json` *(append `"src/2d/technical-drawing-gdt.ts"` & `"src/2d/technical-drawing-multisheet.ts"`; preserve Track A's `thresholds.break: 46`!)*, `packages/interchange/vitest.stryker.config.ts` *(append ONLY pure-TS `'tests/2d/technical-drawing-gdt.test.ts'` & `'tests/2d/technical-drawing-multisheet.test.ts'` — NEVER `technical-drawing-gdt-brep.test.ts`!)*, `.github/workflows/mutation.yml` *(append `interchange-2d-drawing-gdt` -> `93` shards + `Merge 93 Shards & Enforce Package Thresholds`)*, `scripts/run-mutation-summary.mjs` *(`93` shards)*, `packages/kernel/tests/w11-group-q-tools.test.ts` *(`93` shards, `106` total pure modules, `89` Phase 2A, `18` split files)*
  - `OR-18` Manual Sync (`62 -> 64` `EQ-*`, `"1.8.0"`): `docs/manual/{README,01-platform-architecture-and-precision,04-assemblies-machinery-and-sheet-metal,06-interchange-and-physical-manufacturing,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json`, `packages/app/tests/manual-science-audit.test.ts`
  - Worker (`52 -> 52` unchanged RPCs) & `MachineryPanel` `D-02` Phase 2 UI: `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/ui/{machinery-panel,panel-helpers}.ts`, `packages/app/src/{main.ts,styles.css}`
  - `OR-14` Hover-Help `100%` sync & Mandatory `W19-R4` Static Externalization + Two-Pass `collectUnifiedChunkCopyBlocks`: `packages/app/public/knowledge/{hover-help,shop-catalogs}-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts` *(append `TURNING_TOOL_PRESETS`, `TURNING_DIALECT_DESCRIPTORS`, and new Wave 19 GD&T static tables to `W15_STATIC_TABLE_SPECS`; single-pass refresh BANNED!)*
  - **Pre-Authorized Automatic Standby Trim Valve (`ONLY` if post-`W19-R4` `P-18 > 490,000 B`, gated by `H15-T2`):** `W19-R1` (`packages/app/src/ui/{ribbon,calibration-panel,leather-dfm-panel,viewport-controls,timeline,surface-analysis-panel,offline-verifier-panel,view-cube,sketch-advanced-popover}.ts`), `W19-R2` (`cad.worker.ts`), `W19-R3` (`main.ts`, `packages/app/src/sketch/{sketch-overlay,sketch-session}.ts`)
  - Pre-Authorized Standby `Q-04` Split (`ONLY` if uncontended `npm run lint > 11.8 s`): `scripts/run-lint.mjs`
  - Unit, E2E & Layer 2 Script `22`: `packages/app/tests/{w17-technical-drawings,worker-protocol,w12-stage0-catalog-hydration,w19-gdt-multisheet-dro}.test.ts` *(`w19-gdt-multisheet-dro.test.ts` `[NEW]`)*, `packages/app/e2e/{hover-help,w19-gdt-multisheet-dro}.spec.ts` *(`w19-gdt-multisheet-dro.spec.ts` `[NEW]`)*, `packages/app/handson/scripts/22-w19-gdt-multisheet-dro.handson.ts` *(`[NEW]` — `0` `window.__*` hooks)*, `docs/handson/scripts/22-w19-gdt-multisheet-dro.md` *(`[NEW]` — ADR `013` §6 spec)*, `docs/handson/goldens/22-w19-gdt-multisheet-dro/**` *(`[NEW]` — dedicated atomic commit! ALL `21/21` historical golden dirs `01`–`21` 100% untouched!)*, `docs/handson/reports/<YYYY-MM-DD>-wave-19-track-d-*.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-d*.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `wasm/**`, **`docs/handson/goldens/{01..21}-*/**` (`21/21` historical golden directories 100% untouched!)**, `packages/interchange/src/2d/technical-drawing-layout.ts`, `packages/kernel/src/**`, `package.json` `"version"` fields (`1.7.0 -> 1.8.0` belongs to Stage Close), Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 031` §1/§4.2, `R22`, `A15`, and Phase 19B allowlist above, integrate Wave 19 end-to-end: export the 3 new `D-02` Phase 2 modules from `packages/interchange/src/2d/index.ts`, activate `interchange-2d-drawing-gdt` (`92 -> 93` shards, `104 -> 106` pure modules, `Merge 93 Shards`), wire `D-02` Phase 2 GD&T FCFs, Datum Triangles, Multi-Sheet PDF 1.4, and Bridgeport DRO Hole Tables over existing **`52 -> 52` Worker RPCs** inside `MachineryPanel`'s collapsed sibling `<details data-testid="mach-d02-gdt-details">` (`0.000 µm` `mm`/`µm`/`in` parity, `100%` `OR-14` hover-help), execute mandatory **`W19-R4`** (+ automatic **`W19-R1..W19-R3`** standby trim valve if `> 490,000 B`) holding **`P-18 <= 490,000 B` Target (`<= 488,500 B` Stretch) / `<= 495,000 B` Hard Cap** (`3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,900 B`), sync **`OR-18` (`62 -> 64` `EQ-*`, `"1.8.0"`, `18/18` `manual:audit`)**, and ship Playwright E2E + Layer 2 Script `22` (`PROVED_FAIL`, `0` hooks, atomic goldens, **`21/21` historical golden dirs `01`–`21` `0.0000%` untouched**) passing **`H15-T1`, `H15-T4`, `H15-T5`** (plus **`H15-T2`** if standby trim is invoked).

## Technical Specification

### Sub-Phase `19B-a` — Barrel, `93`-Shard `Q-01`, `OR-18` Manual Sync, Worker/UI, `OR-14`, Mandatory `W19-R4` (+ Standby Valve) & Unit Tests

1. **`@sjcad/interchange` Barrel & `Q-01` `92 -> 93` Shards / `104 -> 106` Pure Modules:**
   - Re-export `./technical-drawing-gdt.js`, `./technical-drawing-multisheet.js`, and `./technical-drawing-gdt-brep.js` from `packages/interchange/src/2d/index.ts` (`0` `TS2308`).
   - Append `"src/2d/technical-drawing-gdt.ts"` and `"src/2d/technical-drawing-multisheet.ts"` to `packages/interchange/stryker.config.json::mutate` (preserving Track A's `thresholds.break: 46`!).
   - Append ONLY `'tests/2d/technical-drawing-gdt.test.ts'` and `'tests/2d/technical-drawing-multisheet.test.ts'` to `packages/interchange/vitest.stryker.config.ts::include` (**NEVER** add OCCT-importing `technical-drawing-gdt-brep.test.ts`!).
   - Append 1 shard **`interchange-2d-drawing-gdt`** (`src/2d/technical-drawing-gdt.ts,src/2d/technical-drawing-multisheet.ts`) to `.github/workflows/mutation.yml` (`93-Shard Phase 1 + 2A`, `all 93 parallel shards`, `Merge 93 Shards & Enforce Package Thresholds`), `scripts/run-mutation-summary.mjs` (`93` shards), and `packages/kernel/tests/w11-group-q-tools.test.ts` (`93` shards, `106` total pure modules, `89` Phase 2A, `18` split files).
   - Run local Stryker on `interchange-2d-drawing-gdt` confirming `>= 65%` kill rate & `0` `RuntimeError`s.

2. **`OR-18` Platform & Science Manual Sync (`62 -> 64` `EQ-*`, `platformVersion: "1.8.0"`, `+0 B` `P-18`):**
   - Update `docs/manual/formula-registry.json`: bump `platformVersion: "1.7.0" -> "1.8.0"`, append **`EQ-INT-012`** (ISO 1101 / ASME Y14.5 GD&T virtual condition / MMC bonus tolerance & Bridgeport Series I DRO datum hole-table transform) and **`EQ-INT-013`** (Multi-Sheet PDF 1.4 `/Kids` page tree, `5 + 2N` object indexing, `6 + 2N` `xref` invariant & `'tiled-1to1'` crosshair alignment) (`64` total `EQ-*`).
   - Update `docs/manual/{README,01-platform-architecture-and-precision,04-assemblies-machinery-and-sheet-metal,06-interchange-and-physical-manufacturing,08-calibration-accuracy-audit-and-diagnostics}.md`.
   - Expand `packages/app/tests/manual-science-audit.test.ts`: update `L248` (`'1.8.0'`) & `L251` (`64`), and add Test **`18/18`** proving `EQ-INT-012` (`<= 1e-12 mm` virtual condition/bonus + Bridgeport DRO `25.4` & zero-G-code) & `EQ-INT-013` (multi-sheet PDF `/Count N`, `/MediaBox <= 1e-9 mm`, `xrefValid`, `'SJ Cad 1.8.0'`, `K-08` `3×` SHA-256), verifying deterministic zero-CDN `dist/manual.html`.

3. **Worker (`52 -> 52` Unchanged RPCs), `MachineryPanel` Collapsed Sibling UI & `OR-14` `100%`:**
   - **Worker (`protocol.ts`, `cad.worker.ts`, `cad-client.ts` — ZERO New RPC Pairs!):**
     - Extend `TechnicalDrawingRequestParams` (`protocol.ts:670-689`) with strictly optional Phase 2 fields (`gdtEnabled`, `gdtCharacteristic`, `gdtToleranceMm`, `gdtModifier`, `gdtIncludeDatums`, `droHoleTableEnabled`, `multiSheetMode`, `previewSheetIndex`) and `TechnicalDrawingMetaPayload` (`protocol.ts:706-714`) with optional `sheetCount`, `gdtFrameCount`, `datumFeatureCount`, `droHoleCount`.
     - When all Phase 2 toggles are `false`/omitted, `GENERATE_HLR_PREVIEW` and `EXPORT_HLR_OR_SETUP_PACKAGE` run Wave 17 `generateTechnicalDrawing(...)` unchanged (`0` drift on Scripts `10` & `20`!). When enabled, `cad.worker.ts` calls `generateMultiSheetTechnicalDrawing(...)`, renders the selected `previewSheetIndex` SVG, and transfers `multiPagePdfBytes` via zero-copy `[bytes.buffer]` (`P-13 = 0`, `P-17 = 0`, `0` main-thread domain imports!).
   - **`MachineryPanel` UI (`machinery-panel.ts`, `main.ts`, `styles.css` — `21/21` Historical Golden Dirs Untouched!):**
     - Mount a **collapsed-by-default sibling `<details data-testid="mach-d02-gdt-details">`** (`<summary data-testid="mach-d02-gdt-summary">GD&amp;T Feature Control Frames, Multi-Sheet PDF &amp; DRO Hole Table (D-02 Ph. 2)</summary>`) immediately **below `d02Details`** inside `this.#hlrPane` (`machinery-panel.ts:707`).
     - Use compact `.studio-row` 2-column layout with catalog-backed `<select>` options in `shop-catalogs-v1.json::uiSelectOptions` (`+0 B` JS!):
       - Row 1: Checkboxes `mach-d02-gdt-enabled`, `mach-d02-dro-table-enabled`
       - Row 2: Selects `mach-d02-gdt-char`, `mach-d02-gdt-modifier`
       - Row 3: Unit-aware canonical-`mm` tolerance input `mach-d02-gdt-tol` (`0.000 µm` `mm`/`µm`/`in` round-trip parity via `#applyDisplayUnit`!) + `mach-d02-sheet-mode` select
       - Row 4: `mach-d02-preview-sheet` select + `mach-d02-gdt-generate-btn` button
       - Row 5: `mach-d02-gdt-export-pdf-btn` button + `mach-d02-gdt-status` badge
   - **`OR-14` Hover-Help (`hover-help-v1.json`, `+0 B` JS):** Register ONLY new interactive `INTERACTIVE_TAGS` `data-testid`s lexicographically (`hover-help-coverage.test.ts` `100%`, `0` orphans, `0` `M*` jargon).

4. **Mandatory `W19-R4` + Automatic Phase 19B `> 490,000 B` Standby Trim Valve (`W19-R1..W19-R3`) & `Q-04` Check:**
   - **Mandatory `W19-R4`:** Append `TURNING_TOOL_PRESETS` (`turning-schema.ts:296`), `TURNING_DIALECT_DESCRIPTORS` (`turning-post.ts:45`), and any new Wave 19 GD&T static lookup tables to `W15_STATIC_TABLE_SPECS` in `packages/app/knowledge-pack-vite-plugin.ts` (build-time rewrite, `0` domain `.ts` edits!), add parity assertions in `w12-stage0-catalog-hydration.test.ts`, and run **mandatory two-pass `collectUnifiedChunkCopyBlocks`** on `shop-catalogs-v1.json` (**single-pass refresh STRICTLY BANNED**).
   - **Automatic Standby Trim Valve (`> 490,000 B`):** Run `node scripts/check-bundle-size.mjs`. If post-`W19-R4` App JS exceeds **`490,000 B`**, pull zero-behavior-change levers from Track D's pre-authorized pool — `W19-R1` (`9` untouched UI panels onto `panel-helpers.ts`), `W19-R2` (`cad.worker.ts` `withTempShape` / typed-array mesh-pack dedup), and/or `W19-R3` (`main.ts` `runValidatedTask` / `sketch-overlay.ts` `setSvgAttrs`) — re-run two-pass `W19-R4`, and verify full **`H15-T2`** (`0` visual drift across `01`–`21`, `P-07 <= 475 ms`, `P-13 = 0`) to lock **`<= 490,000 B` Target** (hard veto above **`495,000 B`**, strictly `3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,900 B`).
   - **Pre-Authorized `Q-04` Split (`> 11.8 s`):** Run `time npm run lint`; hold `6` groups unless uncontended desktop runtime exceeds **`11.8 s`** (if `> 11.8 s`, split `domain-interchange-leather` or `app-suites` into `7` groups in `scripts/run-lint.mjs` + `w11-group-q-tools.test.ts`).
   - **Unit Tests:** Author `packages/app/tests/w19-gdt-multisheet-dro.test.ts` (and update `w17-technical-drawings.test.ts` / `worker-protocol.test.ts` / `w12-stage0-catalog-hydration.test.ts`) proving `0.000 µm` `mm`/`µm`/`in` round-trip parity, `52 -> 52` RPC compatibility, and `OR-14` catalog sync (`@sjcad/app` Tier-A `>= 93.0%`).

*(**70% Hard Checkpoint Valve:** If context reaches `65–70%` here, commit clean `19B-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-d-19ba.md`, and exit cleanly for `19B-b`.)*

### Sub-Phase `19B-b` — Playwright E2E & Layer 2 Script `22` (`PROVED_FAIL` + Atomic Golden Commit)

5. **Playwright E2E (`packages/app/e2e/w19-gdt-multisheet-dro.spec.ts` + `hover-help.spec.ts`):**
   - Author `packages/app/e2e/w19-gdt-multisheet-dro.spec.ts` (`<= 25 s`) proving:
     1. Open `MachineryPanel -> HLR 2D Drawing`, expand `mach-d02-gdt-details`, verify `OR-14` hover-help, switch `mm -> in -> um -> mm` proving **`0.000 µm` round-trip drift** on `mach-d02-gdt-tol`, enable GD&T FCF + Datums `[A][B][C]` and Bridgeport DRO Hole Table in `2-Sheet` mode, and generate the multi-sheet pack off-thread.
     2. Switch `mach-d02-preview-sheet` between Sheet 1 (GD&T + Datums) and Sheet 2 (DRO Hole Table + BOM), then download live multi-sheet `.pdf` verifying `%PDF-1.4`, `/Count 2`, `'SJ Cad 1.8.0'`, exact `/MediaBox <= 1e-4 mm`, `xref`, and `0` forbidden G-code tokens!
     3. Verify `context.setOffline(true)` (`E-01`) under `COOP`/`COEP` with `0` console/page/WebGL errors.
   - Update `packages/app/e2e/hover-help.spec.ts:160-166` to expand `mach-d02-gdt-details` immediately after `mach-d02-details` when `mtab === 'mach-tab-hlr'` so live-DOM coverage inspects 100% of Phase 2 controls.

6. **Layer 2 Hands-On Script `22` (`packages/app/handson/scripts/22-w19-gdt-multisheet-dro.handson.ts` + `docs/handson/scripts/22-w19-gdt-multisheet-dro.md`):**
   - Real pointer clicks & keyboard input ONLY (**`0` `window.__*` hooks**), `4` steps:
     - `22-01`: Open `MachineryPanel -> HLR`, expand `mach-d02-gdt-details`, enable GD&T FCF + Datums `[A][B][C]` & DRO Hole Table (`2-Sheet`), generate Sheet 1 preview showing GD&T frames + Datum triangles.
     - `22-02`: Switch `Preview Sheet` to Sheet 2 showing Bridgeport Series I DRO Hole Coordinate Table + BOM.
     - `22-03`: Switch UI unit `mm -> in -> um -> mm` proving `0.000 µm` round-trip parity on `mach-d02-gdt-tol` and export 1:1 Multi-Sheet PDF (`'SJ Cad 1.8.0'`, verified byte count).
     - `22-04`: Generate active assembly multi-sheet GD&T + BOM pack and close `MachineryPanel` cleanly (`0` console/page/WebGL errors).
   - Run mandatory `--prove-failure` blank-draw negative control (**`4/4 PROVED_FAIL`**), visually inspect every full-size Script `22` PNG on the primary model, and commit `docs/handson/goldens/22-w19-gdt-multisheet-dro/**` in a **dedicated atomic commit**.
   - **Historical Golden Integrity Check (`01`–`21`):** ALL `21 / 21` historical golden directories (`01`–`21`) MUST remain **`100%` untouched (`0.0000%` drift)**!

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, `packages/app/occt-wasm-vite-plugin.ts`, `wasm/**`, `docs/handson/goldens/01..21/**`, `packages/interchange/src/2d/technical-drawing-layout.ts`, `packages/kernel/src/**`, `"version"` fields (`1.7.0 -> 1.8.0` belongs to Stage Close), or Coordinator-Only docs.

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
git diff --name-only origin/main..HEAD
```
*(If standby `W19-R1..W19-R3` trim was invoked, also run uncontended `bench-perf.ts` verifying `P-07 <= 475 ms` and `bench-group-k.test.ts` verifying `K-08`/`P-13 = 0` per `H15-T2`!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-19-track-d.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H15` `H15-T1`, `H15-T4`, `H15-T5`, plus `H15-T2` if standby trim invoked — `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run manual:audit` (`18/18`, `64` `EQ-*`, `"1.8.0"`), `npm run manual:build` (zero-CDN deterministic `dist/manual.html`), `npm run verify` (`w11-group-q-tools.test.ts` `93` shards / `106` pure modules / `Merge 93 Shards`, `w19-gdt-multisheet-dro.spec.ts` + `hover-help.spec.ts` E2E), `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `npm run lint` (`< 12.0 s`, `0` warnings), and Layer 2 `01`–`22` (Script `22` `4/4 PROVED_FAIL`, `0` hooks, **`21/21` historical golden dirs `01`–`21` 100% untouched**) all pass; `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS **`<= 495,000 B`** (Target **`<= 490,000 B`**), **`4,625,179 B` WASM `+0 B`**, and `dist/sw.js <= 2,900 B < 5,000 B`; local Stryker on `interchange-2d-drawing-gdt` clears `>= 65%` with `0` `RuntimeError`s; certified by **both `@jay` and `@hamilton` (`H15-T1`, `H15-T4`, `H15-T5`, + `H15-T2` if triggered)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports), Worker RPC count stays `52 -> 52` (`P-13 = 0`, `P-17 = 0`), `hover-help-coverage.test.ts` & `hover-help.spec.ts` prove `100%` coverage with `0` orphaned keys, `packages/interchange/vitest.stryker.config.ts` remains `100%` OCCT-free (`technical-drawing-gdt-brep.test.ts` excluded), `packages/interchange/stryker.config.json::thresholds.break` remains `46`, `technical-drawing-layout.ts` has zero diffs, mandatory two-pass `W19-R4` was used (zero single-pass regression), and all immutable locks + `21/21` historical golden dirs (`01`–`21`) have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Live Playwright E2E and unit tests prove (a) downloaded live multi-sheet `.pdf` contains `%PDF-1.4`, `/Count 2`, `'SJ Cad 1.8.0'`, exact `/MediaBox <= 1e-4 mm`, valid `xref`, and `0` forbidden CNC G/M-code tokens; (b) switching `mm`/`µm`/`in` across `mach-d02-gdt-tol` yields `0.000 µm` round-trip drift; (c) existing `D-02` Phase 1 single-sheet tests (`w17-technical-drawings.test.ts`) pass `100%` unchanged; and (d) `context.setOffline(true)` loads cleanly under `COOP`/`COEP` with `0` WebGL/console errors.
