# Wave 13 Phase 13B — Track D (`W13-APP-INTEGRATION`, `feat/wave-13-track-d`) — Unified Barrels, `OR-15`/`OR-16` Worker & UI, `16 -> 19` StrykerJS Shards, 100% Hover-Help Sync, E2E & Layer 2 Script `16`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; off-thread Worker zero-copy `Transferable`, deterministic undo/redo, `mm`/`µm`/`in` unit fidelity)*
- `docs/decisions/025-wave-13-v1-2-architecture.md` *(§1 `P-18 <= 495,000 B`; §2 `OR-14` live 100% gate & Script `16`; §3 `16 -> 19` StrykerJS shards / `71 -> 79` Phase 2A modules; §4 `OR-16` Double-Compensation Guard & Calibration UI)*
- `docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md` *(§2.4 Script `16` 6 steps; §3–4 Worker/UI integration & `hover-help-v1.json` sync)*
- `docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md` *(§1.4 `<= 495,000 B` hard cap + `copyTable` safety valve; §2.2–2.3 `P-01`/`P-12`/`P-13`/`P-17`; §3.1 exact `16 -> 19` shards `interchange-verify-2d`, `interchange-verify-3d-comp`, `cam-verify`; §5 Brief `H9-T1`, `H9-T5`, `H9-T6`)*
- `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` *(Phase 13B allowlist & Stage Close handoff)*

### File Ownership Boundaries
- **Prerequisite:** Stage 0 AND Phase 13A Tracks A, B, and C MUST all be merged green onto `main` before branching `feat/wave-13-track-d`.
- **Branch & Worktree:** `feat/wave-13-track-d` (branched sequentially off post-13A `main`, `workspace: "share"`).
- **Context Budget & Mandatory `13B-a` / `13B-b` 70% Checkpoint Valve:** Target `55–65%` context; hard stop at **`70%`** with zero compaction. If context approaches `65%` after finishing Sub-Phase `13B-a` (unified barrels + `knowledge-pack-vite-plugin.ts` + Worker/Protocol/Client + UI panels + `hover-help-v1.json` sync + `16 -> 19` StrykerJS configs + unit tests), commit cleanly on `feat/wave-13-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-d-13ba.md`, and hand off Sub-Phase `13B-b` (Playwright E2E + Layer 2 Script `16` + `PROVED_FAIL` + atomic golden commit + final verify) to the next session.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - Unified root barrels: `packages/kernel/src/index.ts`, `packages/interchange/src/{index,2d/index,3d/index}.ts`, `packages/cam/src/index.ts`
  - Vite knowledge-pack plugin & `copyTable` sync: `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`
  - Worker / Protocol / Client: `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - App UI & `hover-help-v1.json` `OR-15`/`OR-16` sync: `packages/app/src/ui/{offline-verifier-panel,ribbon,property-manager,property-manager-m34c,m34c-drafts,studio-drawer,calibration-panel,state}.ts`, `packages/app/src/{main.ts,styles.css}`, `packages/app/public/knowledge/hover-help-v1.json`
  - `Q-01` `16 -> 19` StrykerJS shard configs: `packages/{interchange,cam}/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`
  - Unit, E2E & Layer 2 Script `16`: `packages/app/tests/{w13-or15-or16-ui,w12-stage0-catalog-hydration}.test.ts` *(`w13-or15-or16-ui.test.ts` new)*, `packages/app/e2e/{hover-help,w13-vm-verifier-and-shrink}.spec.ts`, `packages/app/handson/scripts/16-w13-hover-help-verifier-shrink.handson.ts` *(new — `0` `window.__*` hooks)*, `docs/handson/scripts/16-w13-hover-help-verifier-shrink.md` *(new — ADR `013` §6 script spec)*, `docs/handson/goldens/16-w13-hover-help-verifier-shrink/**`, `docs/handson/goldens/01-*`..`15-*` *(ONLY if adding `Mold Comp`/`Verify Machine` ribbon buttons shifts `y <= 110 px` > `0.005`, proving `0.0000%` drift below `y = 110 px`)*, `docs/handson/reports/<YYYY-MM-DD>-wave-13-track-d-*.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-d*.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `packages/app/pwa-sw-plugin.ts`, `wasm/**`, `package.json` `"version"` fields (Stage Close owns `1.1.0 -> 1.2.0`), Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `R16`, `A9`, and Phase 13B allowlist above, integrate Tracks A, B, and C end-to-end: unify root barrels, wire `OR-15`/`OR-16` externalized catalog stubs, Worker RPCs, `OfflineVerifierPanel`, `mold_compensation` PropertyManager, `OR-16` bidirectional advisor/Double-Compensation Guard banner, and Calibration UI overrides; append all new `OR-15`/`OR-16` entries into `hover-help-v1.json` (keeping Track C's 100% static + live-DOM CI gate green); expand `Q-01` StrykerJS from `16 -> 19` shards (`71 -> 79` pure modules); and ship Playwright E2E plus Layer 2 Script `16` (`6/6 PROVED_FAIL`) — holding **`P-18 <= 495,000 B`** (target `<= 493,000 B`, **`>= 5,000 B` reserve**, strictly **`3` `.js` assets**, `+0 B` WASM, `dist/sw.js <= 2,900 B < 5,000 B`, `0` main-thread domain imports) and passing **`H9-T1`, `H9-T5`, `H9-T6`**.

## Technical Specification

### Sub-Phase `13B-a` — Barrels, Vite Stubs, Worker RPCs, Lean UI, Hover-Help Sync & `16 -> 19` StrykerJS Shards

1. **Unified Root Barrels & `knowledge-pack-vite-plugin.ts` (`+0 B` JS Catalog Externalization):**
   - Re-export Track B's `mold_compensation` symbols from `packages/kernel/src/index.ts`, `scaleExport2DDocument` from `packages/interchange/src/2d/index.ts`, `material-compensation.ts` from `packages/interchange/src/3d/index.ts`, `export * from './verify/index.js'` from `packages/interchange/src/index.ts`, and `export * from './verify/index.js'` from `packages/cam/src/index.ts` (zero `TS2308` duplicate-export errors).
   - Register `virtual-machine-catalog-data.ts` (`/knowledge/virtual-machines-v1.json`) and `material-compensation-catalog-data.ts` (`/knowledge/material-compensation-v1.json`) leaf stubs in a separate exported array `WAVE13_KNOWLEDGE_LEAF_STUBS` inside `packages/app/knowledge-pack-vite-plugin.ts` (mirroring `LEATHER_KNOWLEDGE_LEAF_STUBS` so `SHOP_CATALOG_LEAF_STUBS.length` stays intact and **`0 B`** of `OR-15`/`OR-16` catalog data enters `dist/assets/*.js`).

2. **Off-Thread Worker / Protocol / Client Wiring (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`):**
   - Lazy-hydrate `/knowledge/virtual-machines-v1.json` on first `VERIFY_MACHINE_ARTIFACT` / `GENERATE_CALIBRATION_COUPON` RPC and `/knowledge/material-compensation-v1.json` on first `OR-16` RPC (or parallel with WASM init at `< 5 ms`, `+0 ms` on `P-01`).
   - Add typed RPCs (`VERIFY_MACHINE_ARTIFACT`, `GENERATE_CALIBRATION_COUPON`, `EVALUATE_MATERIAL_COMPENSATION`) and `mold_compensation` feature dispatch (`ADD_FEATURE` / `UPDATE_FEATURE`, undo/redo through `DocumentSession`) with zero-copy `Transferable` buffers and strict `try/finally` `checkpoint()`/`releaseSince()` (`P-13 = 0`, `P-17 = 0`).
   - Automatically propagate `EvaluatedFeature.activeMoldCompensation` into `EXPORT_STEP`, `EXPORT_TIER1_3D`, `EXPORT_TIER1_2D`, and `EXPORT_HLR_OR_SETUP_PACKAGE` to enforce the **Double-Compensation Guard** (`1.0000×` lock unless explicitly overridden) AND forward it to `OR-15` verification.
   - Import only tree-shakeable symbols in `cad.worker.ts`; preserve **`0` main-thread runtime imports** of `@sjcad/{interchange,leather,horology,assembly,cam}` (Single-Side Worker Guard).

3. **Shop-Clean UI, Unit Parity & 100% Hover-Help Sync:**
   - **`packages/app/src/ui/offline-verifier-panel.ts` (`INSPECT -> Verify Machine`):** Built with `panel-helpers.ts`; machine-class & preset selector, calibration provenance badge (`virtual-reference-default` vs `owner-calibrated`), Stage B `+50 mm` CNC air-cut safety banner when uncalibrated, `mm`/`µm`/`in` readout with **`0.000 µm` drift**, check breakdown table, certificate export (`JSON`/`Markdown`/`HTML`), 1:1 printable reference overlay SVG download, and 1-click Calibration Coupon generator buttons.
   - **`property-manager.ts` + `property-manager-m34c.ts` + `m34c-drafts.ts` (`SOLID -> MODIFY -> Mold Comp`):** Update exhaustive `kindLabel(kind)` and `#buildFields`/`render` dispatch in `property-manager.ts` and implement the parametric `mold_compensation` PropertyManager in `property-manager-m34c.ts` / `m34c-drafts.ts` (material family/preset or multi-stage chain, role, `enabled`, `keepNominalBody`, `anchor`, isotropic/custom scale, `0.000 µm` unit-switch parity, undo/redo).
   - **`studio-drawer.ts` & `calibration-panel.ts`:** Mode A bidirectional suggestion banner (shrink -> `Scale UP`, expand -> `Scale DOWN`, `stable` -> hidden), **Double-Compensation Guard lock banner** when active `mold_compensation` exists on the exported body, and `ShopCalibrationProfileV1.materials.compensationOverrides` editor (`[0.50, 2.00]` shrink `> 1.0` & expand `< 1.0`).
   - **`packages/app/public/knowledge/hover-help-v1.json`:** Append every new `OR-15`/`OR-16` static `data-testid` and dynamic prefix (`vm-check-*`, `vm-dim-*`, `comp-stage-*`, `inspect-verify-machine-btn`, `create-mold-comp-btn`, etc.) with Hamilton-audited shop-accurate prose (`A9` §4.5) so Track C's 100% static + live-DOM CI gate stays `100%` green!
   - Add `packages/app/tests/w13-or15-or16-ui.test.ts` testing drafts, unit parity (`0.000 µm`), Double-Compensation Guard banner, `virtual-machines-v1.json` & `material-compensation-v1.json` Vite stub hydration parity, and protecting `@sjcad/app` Tier-A coverage (`>= 93.0%`).

4. **`Q-01` `16 -> 19` StrykerJS Shard Expansion (`A9` §3.1):**
   - Update `packages/interchange/stryker.config.json` (+`7` pure-TS modules: `src/verify/{laser-2d-verifier,die-plotter-dro-dst-verifier,virtual-machine-catalog,mesh-3dp-verifier,certificate,coupon-generator}.ts`, `src/3d/material-compensation.ts`) and `packages/interchange/vitest.stryker.config.ts` (append pure-TS `tests/verify/*.test.ts` & `tests/material-compensation.test.ts` ONLY — keep OCCT `material-compensation-exports.test.ts` excluded!).
   - Update `packages/cam/stryker.config.json` (+`src/verify/cnc-offline-verifier.ts`) and `packages/cam/vitest.stryker.config.ts` (+`tests/verify/cnc-offline-verifier.test.ts`).
   - Update `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, and `packages/kernel/tests/w11-group-q-tools.test.ts` to exactly **`19` shards** (`+interchange-verify-2d`, `+interchange-verify-3d-comp`, `+cam-verify`) and **`79` Phase 2A pure-TS modules** (`71 -> 79`).

5. **Bundle Headroom Gate (`P-18 <= 495,000 B`):**
   - Run `node scripts/check-bundle-size.mjs` immediately after `13B-a` compiles. If App JS exceeds **`493,000 B`** (or approaches **`495,000 B`**), refresh `shop-catalogs-v1.json::copyTable` across newly added `OR-15`/`OR-16` UI/worker prose (`-1,500 to -2,500 B` safety valve) — never exceed **`495,000 B`** (`>= 5,000 B` reserve below `500,000 B`) and never add a 4th `.js` asset.

*(**70% Context Checkpoint Valve:** If context reaches `65–70%` here, commit clean `13B-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-d-13ba.md`, and exit cleanly for `13B-b`.)*

### Sub-Phase `13B-b` — Playwright E2E & Layer 2 Script `16` (`6/6 PROVED_FAIL` + Atomic Golden Commit)

6. **Playwright E2E (`hover-help.spec.ts` extended + `w13-vm-verifier-and-shrink.spec.ts`):**
   - Extend `hover-help.spec.ts` live-DOM sweep to open `Offline Machine Verifier` and `Mold Comp` PropertyManager proving `100%` coverage.
   - Author `packages/app/e2e/w13-vm-verifier-and-shrink.spec.ts`: (a) `OR-15` offline STL/3MF & Laser SVG verification returning green `PASS` certificate + SHA-256 + 1:1 overlay + coupon download; (b) `OR-16` Mode B `mold_compensation` (`C83600` `1.0156×` -> `50.780 mm`) + `Ctrl+Z`/`Ctrl+Y` undo/redo + Double-Compensation Guard locking Mode A to `1.0000×`; (c) expanding material (`hydrocal-fgr95`, `+0.15%`, `Scale DOWN`) suggestion banner + `ShopCalibrationProfileV1` override round-trip; (d) `E-01` offline reload (`context.setOffline(true)`) proving all **3 new `/knowledge/{hover-help,virtual-machines,material-compensation}-v1.json`** packs load cleanly with `COOP`/`COEP` headers (`0` console/page/WebGL errors).

7. **Layer 2 Hands-On Script `16` (`packages/app/handson/scripts/16-w13-hover-help-verifier-shrink.handson.ts`, `6` steps):**
   - Real pointer clicks & keyboard input ONLY (**`0` `window.__*` hooks**), implementing all `6` steps from `R16` §2.4 (`16-01` Hover-Help ON card, `16-02` Hover-Help OFF clean suppression, `16-03` `F1` ON + `Mold Comp` `C83600` `1.0156×` live solid, `16-04` Double-Compensation Guard `1.0000×` lock banner, `16-05` `Hydrocal FGR-95` expansion `Scale DOWN` suggestion banner, `16-06` `INSPECT -> Verify Machine` green `PASS` accuracy certificate).
   - Execute mandatory `--prove-failure` blank-draw negative control (**`6/6 PROVED_FAIL`**), inspect every full-size Script `16` PNG visually on the primary model, commit Script `16` baselines in a **dedicated atomic commit**, verify `01`–`15` regression (if new `Mold Comp`/`Verify Machine` ribbon buttons shift `y <= 110 px` > `0.005` on any `01`–`15` step, run the mandatory **`0.0000%` drift below `y = 110 px`** proof before refreshing those specific ribbon-band goldens), and verify full **`01`–`16` (`75/75 PASS`, `maxDiff <= 0.005`, `0` hooks)**.

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `"version"` fields (`1.1.0 -> 1.2.0` belongs to Stage Close), or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-d.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H9` `H9-T1`, `H9-T5`, `H9-T6` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` (all Vitest + `hover-help.spec.ts` + `w13-vm-verifier-and-shrink.spec.ts` E2E), `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), and Layer 2 `01`–`16` (`75/75 PASS`, Script `16` `6/6 PROVED_FAIL`, `0` hooks) all pass; `check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS **`<= 495,000 B`** (`>= 5,000 B` reserve), `4,620,162 B` WASM (`+0 B`), and `dist/sw.js <= 2,900 B < 5,000 B`; `w11-group-q-tools.test.ts` confirms `19` shards / `79` pure modules; certified by **both `@jay` and `@hamilton` (`H9-T1`, `H9-T5`, `H9-T6`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports, `0` leaked catalog bytes in `dist/assets/*.js`), `cad.worker.ts` uses zero-copy `Transferable`s with `P-13 = 0` & `P-17 = 0`, `hover-help-coverage.test.ts` & `hover-help.spec.ts` prove `100%` coverage across all `9` ribbon tabs & every drawer/panel including `OR-15`/`OR-16`, and `harness.ts`, `check-bundle-size.mjs`, and `pwa-sw-plugin.ts` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Live E2E proves (a) Double-Compensation Guard blocks $S^2$ scaling when exporting an active Mode B `mold_compensation` body (`1.0000×` lock banner); (b) `Hydrocal FGR-95` (`+0.15%`) recommends `Scale DOWN` (`< 1.0×`) with `0.000 µm` `mm`/`µm`/`in` unit-switch parity; (c) `context.setOffline(true)` loads all `3` `/knowledge/{hover-help,virtual-machines,material-compensation}-v1.json` packs cleanly under `COOP`/`COEP`; and (d) `Ctrl+Z`/`Ctrl+Y` deterministically restores `mold_compensation` state.
