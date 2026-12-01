# Wave 13 Stage 0 — `W13-STAGE0-P18-AND-HYGIENE` (`chore/wave-13-seam-prep`) — Mandatory `P-18` Headroom Reclamation & CI/Lint Hygiene

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or caps)*
- `docs/decisions/025-wave-13-v1-2-architecture.md` *(§1 mandatory Stage 0 `P-18` reclamation, `Q-04` `3 -> 4` lint split, and `INBOX` `sparse-linear-algebra.test.ts:917` V8-coverage timing hygiene)*
- `docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md` *(§1.1–1.4 ranked levers `W13-R3`/`W13-R1`/`W13-R2`/`W13-R4`/conditional `W13-R5` & `<= 475,000 B` hard cap; §3.2 `Q-04` & `INBOX` flake; §5 `H9-T1`)*
- `docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md` *(§5 `sparse-linear-algebra.test.ts:917` exact fix)*
- `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` *(Stage 0 allowlist & merge sequence)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-13-seam-prep` (branched sequentially off clean post-plan `main` [`v1.1.0` `ce248c2` + `docs/plan-wave-13`], `workspace: "share"`). Merges to `main` **before** Phase 13A tracks branch.
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-stage-0.md`) without compacting.
- **Writable Allowlist (only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/public/knowledge/leather-knowledge-v1.json` *(prefer `shop-catalogs-v1.json` for `W13-R2`)*
  - `packages/app/src/main.ts`
  - `packages/app/src/ui/{dom,panel-helpers,property-manager,property-manager-construct,property-manager-m34c,ribbon,studio-drawer,machinery-panel,feature-tree,horology-panel,assembly-panel,cam-panel,calibration-panel,surface-analysis-panel,leather-dfm-panel}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/viewport/viewport.ts` & `packages/app/three-browser-vite-plugin.ts` *(conditional `W13-R5` ONLY if `W13-R1..R4` do not clear `<= 475,000 B`; MUST preserve `179e171`'s `{ trackRenderInfo?: boolean }` contract!)*
  - `packages/leather/src/{hide-library,hide-catalog-data}.ts` & `packages/leather/src/patterns/{skiving-and-hardware,hardware-catalog-data}.ts`
  - `packages/horology/src/{iso-286,iso-286-catalog-data}.ts`, `packages/horology/src/jewels/{micro-fasteners,micro-fasteners-catalog-data,horology-assembly-fits}.ts`, `packages/horology/src/kinematics/{external-movement-specimens,external-movement-catalog-data,hg3-movement}.ts` *(fold `HG3_ENVELOPE_SPECS` into `external-movement-catalog-data.ts`)*
  - `packages/kernel/src/sheet-metal/{sheet-metal-schema,sheet-metal-catalog-data}.ts`
  - `packages/interchange/src/2d/{leather-cam-layers,leather-cam-catalog-data}.ts`
  - `packages/cam/src/posts/{dialects,dialects-catalog-data}.ts`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `scripts/run-lint.mjs` *(`3 -> 4` ESLint groups)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`LINT_GROUPS` length `3 -> 4` ONLY)*
  - `packages/kernel/tests/sparse-linear-algebra.test.ts` *(`INBOX` V8-coverage timing hygiene)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-stage-0.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `docs/handson/goldens/**`, `wasm/**`, any `OR-14`/`OR-15`/`OR-16` feature files or `/knowledge/{hover-help,virtual-machines,material-compensation}-v1.json`, `packages/*/stryker.config.json`, `.github/workflows/mutation.yml`, `packages/kernel/tests/bench-perf.ts`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `A9` §1.3/§3.2/§5, `R16` §5, and file boundaries above, execute zero-behavior-change `P-18` bundle reclamation and land the two Stage 0 CI hygiene fixes so `packages/app/dist/assets/*.js` drops from `494,768 B` to **`<= 475,000 B` (target `<= 472,000 B`, `>= 25,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, with **`+0 B` WASM (`4,620,162 B`)**, **`dist/sw.js <= 2,700 B`**, **`Q-04` ESLint `< 15 s` (`0` warnings)**, **`69/69` Layer 2 (`01`–`15`) `0.0000%` unintended pixel drift**, and **`H9-T1` PASS**.

## Technical Specification

1. **`W13-R3` — Complete Legacy `panel-helpers.ts` DOM Consolidation & `main.ts` Wiring Dedup (`-6,500 to -9,500 B`, `index`):**
   - Consolidate raw `createEl()` DOM boilerplate across `property-manager.ts`, `property-manager-construct.ts`, `ribbon.ts` (table-driven ribbon descriptors), `studio-drawer.ts`, `machinery-panel.ts`, `feature-tree.ts`, `horology-panel.ts`, `assembly-panel.ts`, and `cam-panel.ts` onto `packages/app/src/ui/panel-helpers.ts`.
   - Factor repeated panel-toggle, worker-busy/error, and file-download wrappers in `packages/app/src/main.ts`.
   - Preserve 100% of `data-testid`s, CSS classes, ARIA attributes, keyboard bindings, `@sjcad/app` Tier-A coverage (`>= 93.0%`), and `69/69` Layer 2 (`01`–`15`) `0.0000%` drift.

2. **`W13-R1` — `copyTable` Wave 12 Refresh + `uiSelectOptions` + `ICON_PATHS` Externalization (`-5,800 to -8,200 B`, `index` + `cad.worker`):**
   - Refresh `packages/app/public/knowledge/shop-catalogs-v1.json::copyTable` to capture Wave 12's uncaptured eligible strings across app & headless modules (`A9` §1.3 Rank 2).
   - Move remaining inline `{ value, label }` select option arrays (`property-manager-m34c.ts`, `cam-panel.ts`, `calibration-panel.ts`, `horology-panel.ts`, `surface-analysis-panel.ts`, `property-manager-construct.ts`, `assembly-panel.ts`, `studio-drawer.ts`) and `ribbon.ts::CONSTRAINT_BUTTON_DEFS` into `shop-catalogs-v1.json::uiSelectOptions`.
   - Move `packages/app/src/ui/dom.ts::ICON_PATHS` (`46` static SVG `d` strings) into `shop-catalogs-v1.json::uiIcons`, hydrated once in `main.ts` before workbench mount.

3. **`W13-R2` — Externalize Remaining Declarative Headless Domain Tables (`-4,500 to -6,400 B`, `cad.worker`):**
   - Extract purely declarative tables (zero executable JS, zero `node:fs`/`fetch`/DOM in headless `src/`, keeping Node Vitest synchronous and `boundaries.test.ts` `5/5`) into `*-catalog-data.ts` leaves swapped by `packages/app/knowledge-pack-vite-plugin.ts` (`SHOP_CATALOG_LEAF_STUBS`) and hydrated from `/knowledge/shop-catalogs-v1.json` in `cad.worker.ts`:
     - `hide-catalog-data.ts` (`RAW_LEATHER_SWATCHES`, `RAW_BUCKLE_FINISHES`), `hardware-catalog-data.ts` (`HARDWARE_PRESET_SPECS`), `external-movement-catalog-data.ts` (`EXTERNAL_MOVEMENT_SPECIMENS` + `HG3_ENVELOPE_SPECS`), `iso-286-catalog-data.ts` (`IT_TABLE_UM`, `SHAFT_DEV_MAIN_UM`, `SHAFT_S_SUBSTEPS_UM`), `micro-fasteners-catalog-data.ts` (`WATCH_SCREW_ROWS`, `ISO_MINI_ROWS`), `sheet-metal-catalog-data.ts` (`SHEET_METAL_MATERIAL_PRESETS`), `leather-cam-catalog-data.ts` (`LEATHER_CAM_LAYER_MAP`), and `dialects-catalog-data.ts` (`DIALECT_DESCRIPTORS`).
   - Extend `packages/app/tests/w12-stage0-catalog-hydration.test.ts` verifying 1:1 Node vs Vite-stub hydration parity across every new leaf, `uiSelectOptions`, `uiIcons`, and `copyTable`.

4. **`W13-R4` — `cad.worker.ts` & Horology Assembly Handler Deduplication (`-4,000 to -6,000 B`, `cad.worker`):**
   - Factor shared `runWithKernelCheckpoint()` `try/finally` + error-response wrapper, `packPreviewMeshes()` transferable marshaling, and shared 2D/ZIP export response builder across `cad.worker.ts` handlers (preserving exact `protocol.ts` wire shapes and strict `P-13 = 0` `checkpoint()`/`releaseSince()` pairing).
   - Compact repetitive solid placement blocks in `horology-assembly-fits.ts` and `hg3-movement.ts`.

5. **`W13-R5` — Conditional Three.js / Viewport Safe Dead-Code Trim (`-800 to -1,800 B`, ONLY IF NEEDED):**
   - Measure `node scripts/check-bundle-size.mjs` after `W13-R3`+`W13-R1`+`W13-R2`+`W13-R4`. **Skip `W13-R5` completely** if App JS is already **`<= 472,000 B`**. Apply `W13-R5` only if needed to clear **`<= 475,000 B`**, strictly preserving commit `179e171`'s `ThreeBrowserVitePluginOptions { trackRenderInfo?: boolean }` contract (`vite.perf.config.ts` `{ trackRenderInfo: true }`, production `+0 B` in `dist/`).

6. **Stage 0 CI Hygiene (`Q-04` ESLint `3 -> 4` Split + `INBOX` `sparse-linear-algebra.test.ts:917`):**
   - Split `LINT_GROUPS` in `scripts/run-lint.mjs` from `3 -> 4` balanced parallel groups (`kernel-and-scripts`, `domain-interchange-leather`, `domain-horology-asm-cam`, `app`) and update `packages/kernel/tests/w11-group-q-tools.test.ts` (`toHaveLength(4)`).
   - Update `packages/kernel/tests/sparse-linear-algebra.test.ts:880–918` per `R16` §5.2: detect `process.env['SJCAD_COVERAGE'] === '1' || Boolean(process.env['NODE_V8_COVERAGE'])` -> `250 ms` guardrail with median-of-3 warm samples; keep uninstrumented `verify` strictly `< 50 ms` and `S-06 <= 50 ms` p95 (`bench-perf.ts`) 100% immutable!

## Non-Goals
- Do not add any `OR-14`, `OR-15`, or `OR-16` feature code, dynamic `import()` chunks, npm dependencies, or `pwa-sw-plugin.ts` edits.
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `docs/handson/goldens/**`, or any numerical/benchmark tolerance.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-stage-0.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H9` `H9-T1` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 475,000 B`** (target `<= 472,000 B`), WASM **`4,620,162 B`** (`+0 B`), `dist/sw.js <= 2,700 B`; `npm run lint` (`4` groups, `0` warnings, `< 15 s`), `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), and Layer 2 `01`–`15` (`69/69 PASS`, `0.0000%` drift) all pass; certified by **both `@jay` and `@hamilton` (`H9-T1`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0's allowlist, `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports, `0` DOM/`node:fs`/`fetch` in headless `src/`), `three-browser-vite-plugin.ts` preserves `{ trackRenderInfo?: boolean }`, and `NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `bench-perf.ts`, and `docs/handson/goldens/**` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` fails loudly if any `W13-R1..R2` catalog key/icon/option is missing or malformed, `E-01` offline E2E serves `/knowledge/shop-catalogs-v1.json` cleanly, and `sparse-linear-algebra.test.ts` enforces `< 50 ms` whenever `SJCAD_COVERAGE` / `NODE_V8_COVERAGE` are unset while passing reliably under `npm run test:coverage`.
