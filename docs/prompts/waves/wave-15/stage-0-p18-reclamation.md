# Wave 15 Stage 0 — `W15-STAGE0-P18-RECLAMATION` (`chore/wave-15-seam-prep`) — Mandatory `P-18` Headroom Reclamation (`<= 480,000 B` Hard Cap / `<= 475,000 B` Target)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/027-wave-15-v1-4-architecture.md` *(§1 Mandatory Stage 0 `P-18` Reclamation Gate, `W15-R2`/`W15-R3`/`W15-R1`/`W15-R4`, Binding Per-Stage `P-18` Hard Cap Ladder)*
- `docs/analysis/A11-wave-15-p18-reclamation-and-v1-4-metrology.md` *(§1.1–1.4 verified `v1.3.0` `494,882 B` anatomy, disproved dead-ends to SKIP, ranked levers `W15-R1..W15-R4`; §2.3 `P-07 <= 500 ms` hot-loop guard; §4 Brief `H11-T1`)*
- `docs/prompts/waves/wave-15/WAVE-15-MANIFEST.md` *(Stage 0 allowlist & merge sequence)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-15-seam-prep` (branched sequentially off clean post-plan `main` [`v1.3.0` `4b72b6a` + `docs/plan-wave-15`], `workspace: "share"`). Merges green onto `main` **before** Phase 15A Tracks A, B, and C branch.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-stage-0.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`
  - `packages/app/src/main.ts`
  - `packages/app/src/ui/{panel-helpers,property-manager,property-manager-construct,property-manager-m34c,ribbon,studio-drawer,machinery-panel,feature-tree,horology-panel,assembly-panel,cam-panel,calibration-panel,sketch-advanced-popover,state,m3-construct-drafts,shop-readiness}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/viewport/{viewport,surface-analysis-overlay,surface-analysis-palette}.ts` *(`surface-analysis-palette.ts` optional pure-TS split for `W15-R4`)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(helper dedup ONLY — zero hot-loop overhead in `booleanOp`/`makeFillet`, preserving `P-07 <= 500 ms`!)*
  - `packages/kernel/src/surfacing/nurbs-eval.ts`, `packages/kernel/src/sketch/sketch-spline-eval.ts`, `packages/kernel/src/precision/precision-profile.ts` *(`W15-R4` cross-chunk dedup ONLY — preserve all public exports & precision constants)*
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-stage-0.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `docs/handson/goldens/**`, `wasm/**`, any `sketch3d` feature files, `packages/*/stryker.config.json`, `packages/*/vitest.stryker.config.ts`, `.github/workflows/mutation.yml`, `scripts/run-lint.mjs`, `scripts/run-mutation-summary.mjs`, `docs/manual/**`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 027` §1, `A11` §1/§2.3/§4, and file boundaries above, reclaim `P-18` App JS static Brotli `q=11` from `494,882 B` down to **`<= 480,000 B` (Hard Cap, `>= 20,000 B` reserve) / Target `<= 475,000 B` (`>= 25,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, with **`4,620,162 B` WASM (`+0 B`)**, **`dist/sw.js <= 2,750 B`**, **`0` immutable lock edits**, **`K-08` byte-identical STEP/SVG/DXF parity**, **`P-07 <= 500 ms`**, **`P-13 = 0`**, **`P-17 = 0`**, **`79/79` Layer 2 (`01`–`17`) `0.0000%` unintended pixel drift**, and **`H11-T1` PASS**.

## Technical Specification

1. **Skip Disproved Dead-Ends (`A11` §1.3):**
   - Do **not** spend context on `clipper2-ts` pruning (`0 B`), `occt-wasm/dist/index.js` pruning (`0 B`), `#private` field mangling (`-79 B`), moving `sketch-modify.ts` to worker (`-358 B`), or stripping `console.*` (`-200 B`).

2. **`W15-R2` — Legacy `panel-helpers.ts` DOM Consolidation & `main.ts` Wiring Dedup (`-5,500 to -8,500 B`, `index`):**
   - Consolidate repetitive raw `createEl()` section/row/input/button boilerplate onto `packages/app/src/ui/panel-helpers.ts` across the largest un-consolidated UI panels: `studio-drawer.ts` (`148` calls), `property-manager.ts` (`78`), `ribbon.ts` (`76` — table-driven ribbon groups/tools), `property-manager-construct.ts` (`49`), `machinery-panel.ts` (`45`), `feature-tree.ts` (`30`), `assembly-panel.ts` (`27`), `horology-panel.ts` (`27`), `cam-panel.ts` (`24`), `property-manager-m34c.ts` (`21`), and `calibration-panel.ts` (`19`).
   - Factor repeated panel-open/toggle, worker-busy/error catch, and file-download wrappers in `packages/app/src/main.ts` (`3,619 LOC`, `28` `catch` blocks).
   - Preserve 100% of `data-testid`s, ARIA attributes, `OR-14` `614`-entry `hover-help-coverage.test.ts` parity, `@sjcad/app` Tier-A coverage (`>= 93.0%`), and `79/79` Layer 2 (`01`–`17`) `0.0000%` unintended pixel drift.

3. **`W15-R3` — `cad.worker.ts` & `occt-wasm-kernel.ts` Structural Dedup (`-4,500 to -7,500 B`, `cad.worker`):**
   - Factor a shared `runWorkerOp()` error/checkpoint/reply wrapper + unified binary artifact response helper (`STEP`/`SVG`/`DXF`/`ZIP` transferables) across the largest `cad.worker.ts` handlers (`handleVerifyMachineArtifact`, `handleBuildHorologyPart`, `generateCamToolpathForContext`, `handleRunSurfaceAnalysis`, `handleExportTier13D`, `handleBuildHg2Pair`, `handleEvaluateLeatherDfm`, `handleBuildLeatherPattern`, `REQUEST_HANDLERS`).
   - Factor repeated handle-resolve, `TopologyOperationError` construction, and `try/finally` `.releaseShape()` cleanup helpers in `packages/kernel/src/adapter/occt-wasm-kernel.ts`.
   - **`P-07 <= 500 ms` Hot-Loop Guard (`A11` §2.3):** At `v1.3.0`, `P-07 = 457.5 ms / 500 ms` (`42.5 ms` margin). Do **not** add per-iteration allocations, closure wrappers, or extra indirection inside `booleanOp` or `makeFillet` hot loops; verify desktop `P-07 <= 500 ms` (or benchmark `bench-perf.ts` `P-07` check) before closing Stage 0. Preserve exact `protocol.ts` wire shapes, `K-08` determinism, and `P-13 = 0`.

4. **`W15-R1` — Expanded `knowledge-pack-vite-plugin.ts` Static Tables (`10` Provably Safe JSON Tables) + `copyTable` Refresh + Multi-Class & `34` Select Options (`-2,900 to -4,100 B`, `index` + `cad.worker`):**
   - Refresh `packages/app/public/knowledge/shop-catalogs-v1.json::copyTable` and `shortCopyTable` (preserving `BOOTSTRAP_COPY_SKIP` in `knowledge-pack-vite-plugin.ts:263-274`).
   - Allow safe non-bootstrap multi-token CSS class strings (`>= 12` chars) in `copyTable` (`-543 B` exact measured).
   - Move the `34` remaining inline `{ value, label }` select arrays (`cam-panel.ts`, `m3-construct-drafts.ts`, `sketch-advanced-popover.ts`, `state.ts`, `studio-drawer.ts`, `property-manager-m34c.ts`) into `shop-catalogs-v1.json::uiSelectOptions`.
   - Externalize strictly the **`10` provably safe JSON static tables** at **Vite build time** inside `packages/app/knowledge-pack-vite-plugin.ts` (using the same safe in-place `transform` pattern as `W14-S1::externalizeUiDraftPresets` at `L800`, keeping Node/Vitest exports synchronously populated and all `95` StrykerJS modules untouched!):
     - `9` pure JSON tables: `ISO_FASTENER_ENVELOPES` (`packages/kernel/src/machinery/fasteners.ts`), `ISO_DEEP_GROOVE_BEARINGS` (`packages/kernel/src/machinery/bearings.ts`), `MACHINE_SPI_PRESETS` (`packages/leather/src/stitch-line.ts`), `SQUISH_ELASTICITY_PRESETS` (`packages/leather/src/unroll/unroll-schema.ts`), `DXF_LAYER_SPECS` (`packages/interchange/src/2d/dxf-exporter.ts`), `ISO_METRIC_THREADS` (`packages/kernel/src/features/hole-thread-builder.ts`), `CASE_FINISH_PALETTE` (`packages/horology/src/horology-parts/watch-case-builder.ts`), `CAM_DIALECT_OPTIONS` (`packages/app/src/ui/cam-panel.ts`), and `DEFAULT_HPGL_TOOL_SLOTS` (`packages/interchange/src/2d/hpgl-exporter.ts`).
     - Plus `UI_CASTING_SHRINK_PRESETS` (`packages/app/src/ui/shop-readiness.ts`), paired with **explicit hydration / lazy derivation of `UI_SCALE_QUICK_PRESETS`** (`packages/app/src/ui/shop-readiness.ts:41-46`) so module-init indexing never reads undefined entries before catalog hydration!
     - **Explicitly EXCLUDE from Vite JSON table externalization:** `LACING_PATTERN_PHYSICS` (`packages/leather/src/stitching/generators.ts` — embeds arrow functions `defaultMarginFn`) and `NIHS_20_02_CLASSICAL_REFERENCE` (`packages/horology/src/gears/watch-gear-profiles.ts` — embeds `resolveFactors` method + import-time `profileTableRegistry` indexing); their static strings still compress cleanly via `copyTable`.
   - Extend `packages/app/tests/w12-stage0-catalog-hydration.test.ts` verifying 1:1 Node vs Vite-stub hydration parity for all `10` externalized tables, hydrated `UI_SCALE_QUICK_PRESETS`, `uiSelectOptions`, and `copyTable`.

5. **`W15-R4` — Cross-Chunk Duplication Elimination & `viewport.ts` Disposal Dedup (`-1,500 to -2,800 B`, `index` + `cad.worker`):**
   - Split pure types/palettes from Three.js mesh code in `packages/app/src/viewport/surface-analysis-overlay.ts` (e.g., `surface-analysis-palette.ts`), trim unnecessary main-thread/worker overlap across `nurbs-eval.ts`, `sketch-spline-eval.ts`, and `precision-profile.ts` without breaking any public exports or `boundaries.test.ts 5/5`, and consolidate repeated Three.js material/line/buffer disposal boilerplate in `packages/app/src/viewport/viewport.ts` (`0` WebGL leaks, `P-09`/`P-10` unaffected).

## Non-Goals
- Do not add any `sketch3d` code, `Q-01` StrykerJS edits, `F-02` corpus edits, `docs/manual/**` edits, npm dependencies, dynamic `import()` chunks, or `pwa-sw-plugin.ts` / `three-browser-vite-plugin.ts` edits.
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `docs/handson/goldens/**`, or any numerical/benchmark tolerance.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-stage-0.md` (recording before/after Brotli `q=11` bytes per `.js` asset, `dist/sw.js` size, `w12-stage0-catalog-hydration.test.ts`, `P-07` check, and Layer 2 `01`–`17` `maxDiff`). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H11` `H11-T1` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 480,000 B`** (Target **`<= 475,000 B`**), WASM **`4,620,162 B`** (`+0 B`), and `dist/sw.js <= 2,750 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts`, `K-08` determinism tests, and desktop Layer 2 `01`–`17` (`79/79 PASS`, `0.0000%` unintended drift) all pass; `P-07 <= 500 ms` holds; certified by **both `@jay` and `@hamilton` (`H11-T1`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0's allowlist, `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports, `0` DOM/`node:fs`/`fetch` in headless `src/`), and `NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `three-browser-vite-plugin.ts`, `wasm/**`, and `docs/handson/goldens/**` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` fails loudly if any of the `10` externalized JSON tables, `UI_SCALE_QUICK_PRESETS`, `uiSelectOptions`, or `copyTable` keys is missing or diverges from its synchronous Node export, and `E-01` offline Playwright E2E serves `/knowledge/shop-catalogs-v1.json` cleanly under `COOP`/`COEP` with `0` console/page errors.
