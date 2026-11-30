# Wave 12 Stage 0 — `W12-STAGE0-P18-RECLAMATION` (`chore/wave-12-seam-prep`) — Mandatory `P-18` Bundle Reclamation & Offline `/knowledge/*.json` Seam

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or caps)*
- `docs/decisions/022-wave-12-v1-1-architecture.md` *(§2 mandatory Stage 0 `P-18` reclamation & offline `/knowledge/*.json` architecture)*
- `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` *(§1.1–1.3 `670e598` bundle anatomy & `pwa-sw-plugin.ts:14` gap; §2.2 ranked levers `W12-R2`/`W12-R5a`/`W12-R3`/`W12-R4`/conditional `W12-R1`; §2.4 `<= 468,000 B` hard cap; §5 `H8-T1`)*
- `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` *(§3.2 offline `/knowledge/*.json` precaching)*
- `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` *(Stage 0 allowlist & merge sequence)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-12-seam-prep` (branched sequentially off clean post-plan `main`, `workspace: "share"`). Merges to `main` **before** Phase 12A tracks branch.
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-stage-0.md`) without compacting.
- **Writable Allowlist (only edit/create these paths):**
  - `packages/app/pwa-sw-plugin.ts` *(add `'.json'` to `PRECACHE_EXTENSIONS` at line 14)* & `packages/app/tests/pwa-sw.test.ts`
  - `packages/app/vite.config.ts` & `packages/app/knowledge-pack-vite-plugin.ts` *(new — Vite-only swap of `*-catalog-data.ts` leaves -> empty hydration stores)*
  - `packages/app/public/knowledge/shop-catalogs-v1.json` *(new — existing `v1.0.0` declarative static catalogs ONLY)*
  - `packages/app/src/main.ts` *(main-thread `GLYPH_TABLE` hydration from `/knowledge/shop-catalogs-v1.json`)*
  - `packages/app/src/ui/{panel-helpers,property-manager,property-manager-construct,ribbon,sketch-advanced-popover,studio-drawer,machinery-panel,horology-panel,m3-construct-drafts,m34c-drafts}.ts`
  - `packages/app/src/worker/{cad.worker,protocol,cad-client}.ts` *(worker `INIT` hydration, `W12-R3` dedup, and optional `W12-R4` one-shot `sketch-modify`/`sketch-project-text` offload)*
  - `packages/app/src/sketch/{sketch-overlay,sketch-session}.ts`
  - `packages/cam/src/library/{tool-library,tool-library-catalog-data}.ts`
  - `packages/kernel/package.json` & `packages/kernel/src/sketch/{sketch-project-text,sketch-glyph-catalog-data,sketch-spline,sketch-spline-eval}.ts`
  - `packages/interchange/src/{2d/kerf-library,2d/kerf-catalog-data,3d/shrink-presets,3d/shrink-catalog-data,3d/setup-sheet,3d/setup-sheet-template-data}.ts`
  - `packages/leather/src/{hide-library,hide-catalog-data}.ts` *(externalize existing `OWNER_HIDE_LIBRARY` & `OWNER_TANNERIES` only — zero new realism swatches)*
  - `packages/app/three-browser-vite-plugin.ts` *(conditional `W12-R1` ONLY if `W12-R2`+`W12-R5a`+`W12-R3`+`W12-R4` do not break `<= 468,000 B`)*
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts` *(new)*
  - `packages/app/e2e/pwa-offline.spec.ts` *(extend offline E2E for `/knowledge/shop-catalogs-v1.json`; or create `packages/app/e2e/w12-stage0-offline-catalog.spec.ts`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-stage-0.md`
- **Read-Only Reference:** `packages/app/handson/harness.ts`, `scripts/check-bundle-size.mjs`, `packages/kernel/tests/boundaries.test.ts`.
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `docs/handson/goldens/**`, `packages/app/public/knowledge/leather-knowledge-v1.json`, any `43eafd7` or `3386a30` feature files, `wasm/**`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/**`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/decisions/**`.

---

## Goal
Based on the architecture, bundle anatomy, and file boundaries above, execute zero-behavior-change `P-18` bundle reclamation and install SJ Cad's offline Service Worker `/knowledge/*.json` catalog seam so `packages/app/dist/assets/*.js` drops from `491,492 B` to **`<= 468,000 B` (target `<= 465,000 B`, `>= 32,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, with **`+0 B` WASM (`4,620,162 B`)**, **`dist/sw.js <= 3,000 B`**, **`64/64` Layer 2 (`01`–`14`) `0.0000%` unintended pixel drift**, and **`H8-T1` PASS**.

## Technical Specification

1. **`W12-R2` — `panel-helpers.ts` Declarative DOM Consolidation (`-7,500 to -10,500 B`, `index`):**
   - Consolidate raw `createEl()` DOM construction across `property-manager.ts`, `property-manager-construct.ts`, `ribbon.ts`, `sketch-advanced-popover.ts`, `studio-drawer.ts`, `machinery-panel.ts`, and `horology-panel.ts` onto reusable helpers in `packages/app/src/ui/panel-helpers.ts`.
   - Extract a shared numeric-draft parser/validator helper across `m3-construct-drafts.ts` and `m34c-drafts.ts`.
   - Preserve every `data-testid`, CSS class, ARIA attribute, keyboard handler, and visual layout identically so `64/64` Layer 2 (`01`–`14`) remains `0.0000%` untouched and `@sjcad/app` Tier-A V8 coverage remains **`>= 93.0%`**.

2. **`W12-R5a` — Offline SW-Precached Static Catalog Seam (`-6,150 to -6,800 B`, `cad.worker` + `index`):**
   - Add **`'.json'`** to `PRECACHE_EXTENSIONS` in `packages/app/pwa-sw-plugin.ts:14` (keeping `/sw.js` and `*.map` excluded and `dist/sw.js <= 3,000 B`). Update `packages/app/tests/pwa-sw.test.ts` to assert `/knowledge/shop-catalogs-v1.json` is precached deterministically.
   - Move strictly declarative `v1.0.0` reference tables (zero executable code, zero `eval`) into `packages/app/public/knowledge/shop-catalogs-v1.json`:
     - `STARTER_SHOP_TOOL_LIBRARY` (`packages/cam/src/library/tool-library.ts`)
     - `GLYPH_TABLE` (`packages/kernel/src/sketch/sketch-project-text.ts`)
     - `shrink-presets.ts` (`packages/interchange/src/3d/shrink-presets.ts`)
     - `OWNER_HIDE_LIBRARY` & `OWNER_TANNERIES` (`packages/leather/src/hide-library.ts`)
     - `DEFAULT_KERF_PRESETS` (`packages/interchange/src/2d/kerf-library.ts`)
     - Static HTML/CSS report stylesheet template (`packages/interchange/src/3d/setup-sheet.ts`)
   - **Build-Safe Vite Externalization Seam (Zero `node:fs`, Zero `packages/app` Imports in Headless `src/`):** Store each static catalog in its own pure-TS leaf file (`*-catalog-data.ts`) imported directly and synchronously by Node Vitest (keeping all 6 headless packages 100% DOM/`node:fs`/`fetch`-free and `boundaries.test.ts` green). Add `packages/app/knowledge-pack-vite-plugin.ts` (registered in `packages/app/vite.config.ts`) that intercepts those `*-catalog-data.ts` leaves **only during Vite browser/worker builds** and replaces them with empty runtime hydration stores so **`0 B`** of static catalog data enters `dist/assets/*.js`.
   - Hydrate `/knowledge/shop-catalogs-v1.json` once in **both** `cad.worker.ts` (during `INIT`, for all Worker catalogs) AND main-thread `packages/app/src/main.ts` (for `GLYPH_TABLE` used by `sketch-session.ts` vector text!) via SW-cached `fetch('/knowledge/shop-catalogs-v1.json')` (with COOP/COEP headers); add `packages/app/tests/w12-stage0-catalog-hydration.test.ts` verifying 1:1 parity against Node `*-catalog-data.ts` leaves and zero missing/NaN entries, plus an offline Playwright E2E check in `packages/app/e2e/pwa-offline.spec.ts` verifying `/knowledge/shop-catalogs-v1.json` loads with `offline: true` (`E-01`).

3. **`W12-R3` — `cad.worker.ts` Deduplication (`-6,500 to -8,500 B`, `cad.worker`):**
   - Replace `resolveUiCamTool` (`cad.worker.ts:4946`, `443` LOC) with direct lookup against hydrated `STARTER_SHOP_TOOL_LIBRARY`.
   - Factor shared `withCheckpointAndMeshReply(...)`, `packMultiSolidPayload(...)`, and `validateFiniteSpec(...)` helpers across `handleRunSurfaceAnalysis`, `handleBuildHorologyPart`, `handleBuildHg2Pair`, `handleExportTier13D`, `handleRunAssemblyInterference`, `respondPayloadResult`, and `buildAssemblyPresetDocAndShapes`.
   - Preserve exact `protocol.ts` wire payloads and strict `P-13 = 0` `checkpoint()`/`releaseSince()` handle discipline on every normal and throw path.

4. **`W12-R4` — Display-Only `@sjcad/kernel/sketch-spline-eval` Subpath (`-1,100 to -2,571 B`, `index`):**
   - Split display-only spline evaluation/discretization into `packages/kernel/src/sketch/sketch-spline-eval.ts` and export `"./sketch-spline-eval"` in `packages/kernel/package.json`.
   - Rewire **both** `packages/app/src/sketch/sketch-overlay.ts` and `packages/app/src/sketch/sketch-session.ts` (routing any spline-creation helpers cleanly through `sketch-spline-eval` or Worker RPC, plus optional one-shot button-triggered Worker offload of `sketch-modify` / `sketch-project-text` via `protocol.ts`/`cad-client.ts`) so `index` no longer duplicates full `sketch-spline.ts` (`-1,097 B` exact). Keep interactive sketch drag/snap 100% on the main thread (`P-11` unaffected).

5. **`W12-R1` — Conditional Three.js Residual Trim (`-1,200 to -2,400 B`, ONLY IF NEEDED):**
   - Measure `node scripts/check-bundle-size.mjs` after Levers `W12-R2` + `W12-R5a` + `W12-R3` + `W12-R4`.
   - **Skip `W12-R1` completely** if App JS is already **`<= 465,000 B`**. Apply `W12-R1` (`three-browser-vite-plugin.ts`: unused `SpotLight`/`PointLight`/`RectAreaLight` & `Clearcoat`/`Anisotropy` PBR uniform branches) **only** if needed to clear the `<= 468,000 B` hard gate, and immediately confirm `64/64` Layer 2 `<= 0.005` (`0.0000%` drift).

## Non-Goals
- Do not add any Product Realism (`43eafd7`), Leather Knowledge (`OR-17`), or Corpus (`F-02`/`X-05`) feature code.
- Do not add dynamic `import()` chunks (strictly `3` `.js` assets), add npm dependencies, alter `scripts/check-bundle-size.mjs`, modify Layer 2 golden PNGs, or change any numerical tolerance.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-stage-0.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H8` `H8-T1` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 468,000 B`** (target `<= 465,000 B`), WASM **`4,620,162 B`** (`+0 B`), `dist/sw.js <= 3,000 B` precaching `/knowledge/shop-catalogs-v1.json`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), and Layer 2 `01`–`14` (`64/64 PASS`, `0.0000%` drift) all pass with zero skipped tests and zero warnings; certified by **both `@jay` and `@hamilton` (`H8-T1`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0's allowlist, `boundaries.test.ts` confirms zero DOM/Three/fetch imports in headless packages and zero main-thread `@sjcad/{interchange,leather,horology,assembly,cam}` runtime imports, and `scripts/check-bundle-size.mjs`, `NORTH-STAR.md`, `harness.ts`, and `docs/handson/goldens/**` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` fails loudly if any catalog ID is missing or contains `NaN`, and the offline Playwright E2E test proves `/knowledge/shop-catalogs-v1.json` loads with `offline: true` (`0` network errors) after SW install.
