# Wave 22 Stage 0A — `W22-STAGE0A-P18-RECLAMATION` (`chore/wave-22-seam-prep`) — Mandatory `P-18` Reclamation (`<= 482,500 B` Hard Cap / `<= 481,000 B` Target, `+0 B` Frozen WASM, `107/107` Layer 2 `01`–`24` `0` Diffs, `P-07 <= 475 ms`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/034-wave-22-v1-11-architecture.md` *(§1 Mandatory Sequential Stage 0A Gate, `W22-R1..W22-R3`, Binding Per-Stage `P-18` Hard Cap Ladder, Reconciliation #4 `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS` init-deref catch)*
- `docs/analysis/A18-wave-22-p18-headroom-and-v1-11-metrology.md` *(§1.1–§1.3 verified `v1.10.0` `487,380 B` anatomy, exhausted levers to SKIP, verified untouched `W22-R1..W22-R3` `-4,850 to -8,900 B` reclamation pool, single-pass `chunkCopyBlocks` ban; §4 Brief `H18-T1`, `H18-T2`)*
- `docs/prompts/waves/wave-22/WAVE-22-MANIFEST.md` *(Stage 0A exact allowlist & sequential Stage 0A -> Phase 22A gate)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w22-stage-0a` branched sequentially off clean post-plan `origin/main` (`v1.10.0` `813cb9f` + `docs/plan-wave-22`).
- **Branch & Sequence:** `chore/wave-22-seam-prep` (`workspace: "share"`). Merges green onto `main` **before** Phase 22A (`Track A || Track B`) or Phase 22B (`Track C`) branches.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-stage-0a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts` *(`W22-R3` `W15_STATIC_TABLE_SPECS` `41 -> 45` [`46` ONLY w/ `ALL_TOLERANCE_KEYWORDS` init-deref guard] + mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh!)*
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,feature-tree,cam-panel,property-manager,timeline,assembly-panel,ribbon,leather-dfm-panel,property-manager-construct,m3-construct-drafts,m34c-drafts,state}.ts` *(`W22-R1`)*
  - `packages/app/src/main.ts`, `packages/app/src/sketch/sketch-overlay.ts`, `packages/app/src/worker/cad.worker.ts` *(`W22-R2`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-stage-0a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `packages/app/src/styles.css`, `packages/app/src/viewport/viewport.ts` *(zero WebGL disposal edits!)*, `docs/handson/goldens/**` (`24/24` historical golden dirs `01`–`24` 100% untouched!), `packages/kernel/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `wasm/**`, `package.json`, `package-lock.json`, `.github/**`, `scripts/**`, `docs/manual/**`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 034` §1, `A18` §1/§4, and the exact allowlist above, execute strictly zero-behavior-change `P-18` structural reclamation dropping App JS static Brotli `q=11` from `487,380 B` to **`<= 482,500 B` (Hard Cap, `>= 17,500 B` reserve) / `<= 481,000 B` (Target, `>= 19,000 B` reserve; Stretch `<= 479,500 B`)** across strictly **`3` `.js` assets**, preserving **`4,633,543 B` WASM (`+0 B`, `occt-wasm@5.18.6-sjcad.3` frozen)**, **`occt-wasm-*.js = 22,873 B`**, **`dist/sw.js <= 2,750 B`**, **`0` edits to `packages/kernel/**` or `wasm/**`**, **`107/107` Layer 2 (`01`–`24`) PASS with `0` golden edits**, **`P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard)**, **`K-08` `3×` byte-identical parity**, **`P-13 = 0`**, **`P-17 = 0`**, `OR-14` `100%` (`695` entries, `0` orphans), and `Q-02` Tier-A `>= 93.0%`, passing **`H18-T1` + `H18-T2`**.

## Technical Specification

1. **Skip Exhausted Dead-Ends (`A18` §1.2):**
   - Do not spend context on `occt-wasm/dist/index.js` unused method pruning (`0` uncalled wrappers left), `clipper2-ts` pruning (`0` dead classes), `three-browser-vite-plugin.ts` (immutable `179e171`), or non-JSON/import-time tables (`NIHS_20_02_CLASSICAL_REFERENCE`, `PRECISION_PROFILES`, `LACING_PATTERN_PHYSICS`).
   - **BANNED TRAP:** Never run a naive single-pass `collectChunkCopyBlocks` refresh (`+2.9 KB` index-shift regression!).

2. **`W22-R3` — Build-Time Static Table Externalization (`41 -> 45` [or `46`], `-650 to -1,100 B`, `cad.worker` + `index`):**
   - Append the `4` verified zero-module-init-dereference tables to `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814-1068`, `41 -> 45`, `0` edits to `packages/cam/**` or `packages/interchange/**`!):
     1. `MILLTURN_MACHINE_PRESETS` (`/packages/cam/src/turning/millturn-schema.ts:195`, `kind: 'object'`)
     2. `LIVE_TOOL_PRESETS` (`/packages/cam/src/turning/millturn-schema.ts:221`, `kind: 'array'`)
     3. `GDT_TO_XCAF_TOLERANCE_KIND` (`/packages/interchange/src/3d/step-ap242-pmi.ts:88`, `kind: 'object'`)
     4. `XCAF_TO_GDT_CHARACTERISTIC` (`/packages/interchange/src/3d/step-ap242-pmi.ts:101`, `kind: 'object'`)
   - **CRITICAL ANTI-DEFECT CATCH (`step-ap242-pmi.ts:131-133`):** `const ALL_TOLERANCE_KEYWORDS = Object.freeze(Object.values(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS))` executes at module import time! Only include `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS` (`45 -> 46`) if paired with `extraEmptyArrays: ['ALL_TOLERANCE_KEYWORDS']` + `postHydrateCode` populating `ALL_TOLERANCE_KEYWORDS` (mirroring `UI_SCALE_QUICK_PRESETS` at `knowledge-pack-vite-plugin.ts:875-877`) AND asserting `ALL_TOLERANCE_KEYWORDS.length === 7` post-hydration — otherwise leave `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS` inline at `45`!
   - Add 1:1 runtime hydration parity assertions for all newly externalized tables in `packages/app/tests/w12-stage0-catalog-hydration.test.ts` (`L722` canonical map & `L975` `rawPack` parity assertions).

3. **`W22-R1` — Residual UI Panel `createEl()` Consolidation & Untouched PropertyManager Draft Dedup (`-2,000 to -3,800 B`, `index`):**
   - Migrate residual repetitive raw `createEl()` DOM trees onto existing `panel-helpers.ts` builders (`OR-14` `POSITIONAL_TESTID_HELPERS` compatible) across the heaviest residual panels (`studio-drawer.ts`, `machinery-panel.ts`, `feature-tree.ts`, `cam-panel.ts`, `property-manager.ts`, `timeline.ts`, `assembly-panel.ts`, `ribbon.ts`, `leather-dfm-panel.ts`, `property-manager-construct.ts`).
   - Factor duplicated numeric-clamp / draft-update / field-binding boilerplate across the `4` PropertyManager draft monoliths untouched by Wave 20 Stage 0A (`property-manager-construct.ts`, `m3-construct-drafts.ts`, `m34c-drafts.ts`, `state.ts`).
   - Preserve `100%` of existing `data-testid`s, ARIA attributes, CSS classes, DOM nesting order, `OR-14` `695`-entry static + live-DOM parity, `@sjcad/app` Tier-A coverage `>= 93.0%`, and `107/107` Layer 2 (`01`–`24`) visual identity (`0` golden edits).

4. **`W22-R2` — Residual Monolith Boilerplate (`main.ts`, `sketch-overlay.ts`, `cad.worker.ts`) (`-2,200 to -4,000 B`, `cad.worker` + `index`):**
   - Migrate remaining `workerClient.*` try/busy/status wrappers in `packages/app/src/main.ts` (`56` calls vs `6` `runValidatedTask`) onto `runValidatedTask`.
   - Migrate remaining `31` `.setAttribute(` calls in `packages/app/src/sketch/sketch-overlay.ts` onto `setSvgAttrs`.
   - Migrate the `4` remaining raw `releaseShape(` sites in `packages/app/src/worker/cad.worker.ts` onto `withTempShape`/`withTempShapes`, and factor repeated `activeMoldComp`, typed-array packing (`33` sites), and turning/mill-turn overlay/error-envelope boilerplate.
   - Make **zero edits** to `packages/kernel/**` or `packages/app/src/viewport/viewport.ts`; verify `P-13 = 0`, `K-08 3×` byte-identical parity, `P-07 <= 475.0 ms` watch, and `P-17 = 0`.

5. **Mandatory Two-Pass `collectUnifiedChunkCopyBlocks` Finalization (`A18` §1.2):**
   - **AFTER** finishing `W22-R1..W22-R3`, run:
     1. Pass 1: `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`
     2. Two-Pass Collect: run `collectUnifiedChunkCopyBlocks` refreshing `copyTable`, `shortCopyTable`, `tinyCopyTable`, `chunkCopyBlocksWorker.{b,k,o,p}`, and `chunkCopyBlocksMain.{b,k,o,p}` in `packages/app/public/knowledge/shop-catalogs-v1.json` (preserving `isAstEagerTopLevelCallback` — `0` eager top-level `_P`/`_B`/`_K` dereferences!).
     3. Pass 2: `npm run build --workspace=@sjcad/app` + `node scripts/check-bundle-size.mjs` + `w12-stage0-catalog-hydration.test.ts` + `node --check` on all `3` `.js` assets!

## Non-Goals
- Do not touch `packages/kernel/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `wasm/**`, `package.json`, `package-lock.json`, `packages/app/src/styles.css`, `packages/app/src/viewport/viewport.ts`, `docs/handson/goldens/**`, `docs/manual/**`, `.github/**`, `scripts/**`, or any immutable lock.
- Do not introduce any new UI features, new Worker RPCs (`52 -> 52`), or new npm dependencies.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
for f in packages/app/dist/assets/*.js; do node --check "$f"; done
npx vitest run packages/kernel/tests/bench-group-k.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts
npx tsx packages/kernel/tests/bench-perf.ts
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-stage-0a.md` recording before/after Brotli `q=11` bytes per `.js` asset, WASM size (`4,633,543 B`, `+0 B`), `dist/sw.js` size (`<= 2,750 B`), uncontended desktop `P-07` latency, `Q-02` coverage, `W15_STATIC_TABLE_SPECS` count (`45` or `46` + `ALL_TOLERANCE_KEYWORDS` proof), and Layer 2 `01`–`24` (`107/107`, `0` golden diffs). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H18` `H18-T1` + `H18-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` (and independent C `libbrotlienc.so.1`) reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 482,500 B` Hard Cap** (Target **`<= 481,000 B`**, Stretch `<= 479,500 B`), WASM **`4,633,543 B` (`+0 B`)**, `occt-wasm-*.js = 22,873 B`, and `dist/sw.js <= 2,750 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts` (`695` entries, `0` orphans), `K-08` determinism, uncontended desktop `P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard), `P-13 = 0`, `P-17 = 0`, and Layer 2 `01`–`24` (`107/107 PASS`, `0` golden diffs) all pass; certified by **both `@jay` and `@hamilton` (`H18-T1`, `H18-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Stage 0A's allowlist, `boundaries.test.ts` passes `5/5`, `NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `three-browser-vite-plugin.ts`, `occt-wasm-vite-plugin.ts`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `wasm/**`, `viewport.ts`, `styles.css`, and `docs/handson/goldens/**` have zero diffs, and mandatory two-pass `collectUnifiedChunkCopyBlocks` was used with zero single-pass regression.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` proves 1:1 runtime hydration parity for all `W15_STATIC_TABLE_SPECS` (including `MILLTURN_MACHINE_PRESETS`, `LIVE_TOOL_PRESETS`, `GDT_TO_XCAF_TOLERANCE_KIND`, `XCAF_TO_GDT_CHARACTERISTIC`, and `ALL_TOLERANCE_KEYWORDS.length === 7` if `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS` was externalized), `node --check` passes on all `3` `.js` assets, and `E-01` offline SW E2E passes under `COOP`/`COEP` with `0` console/page/WebGL errors and `P-13 = 0` on valid and error worker paths.
