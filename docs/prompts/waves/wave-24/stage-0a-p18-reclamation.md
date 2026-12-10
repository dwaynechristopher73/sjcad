# Wave 24 Stage 0A — `W24-STAGE0A-P18-RECLAMATION` (`chore/wave-24-seam-prep`) — Mandatory `P-18` Reclamation (`<= 484,500 B` Hard Cap / `<= 482,000–484,000 B` Target, `+0 B` Frozen WASM, `115/115` Layer 2 `01`–`26` `0.0000%` Drift, `6` Banned Tables Enforced)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/036-wave-24-v1-13-architecture.md` *(§1 Mandatory Sequential Stage 0A Gate, `W24-R1..W24-R4`, Binding Per-Stage `P-18` Hard Cap Ladder, Reconciliation #1 all `6` banned/excluded static tables, Reconciliation #6 exact line `w12-stage0-catalog-hydration.test.ts:1008` & `knowledge-pack-vite-plugin.ts:1423,2625,3113`)*
- `docs/analysis/A20-wave-24-p18-headroom-and-v1-13-metrology.md` *(§1.1–§1.3 verified `v1.12.0` `489,472 B` anatomy [only `528 B` below `490,000 B` Target!], verified `W24-R1..W24-R4` `-5,550 to -9,950 B` reclamation pool, all `6` banned/excluded static tables, single-pass `chunkCopyBlocks` ban; §4.2 Brief `H20-T1`, `H20-T2`)*
- `docs/prompts/waves/wave-24/WAVE-24-MANIFEST.md` *(Stage 0A exact allowlist & sequential Stage 0A -> Phase 24A gate)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w24-stage-0a` branched sequentially off clean post-plan `origin/main` (`v1.12.0` `77bb6d1` + `docs/plan-wave-24`).
- **Branch & Sequence:** `chore/wave-24-seam-prep` (`workspace: "share"`). Merges green onto `main` **before** Phase 24A (`Track A || Track B`) or Phase 24B (`Track C`) branches.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-stage-0a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts` *(`W24-R3` `W15_STATIC_TABLE_SPECS` `50 -> 58..64`, syncing `L1008` + `W24-R4` worker `minCount=2` at `L2625,3113` [optional `PROP_ACCESS_MIN_LEN` `L1423` spike ONLY if needed + `P-07 <= 475 ms`] + mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh!)*
  - `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,property-manager-construct,m3-construct-drafts,ribbon,cam-panel,property-manager,m34c-drafts,property-manager-m34c,assembly-panel,feature-tree,horology-panel,timeline,leather-dfm-panel,state}.ts` *(`W24-R1`)*
  - `packages/app/src/worker/cad.worker.ts`, `packages/app/src/main.ts`, `packages/app/src/sketch/sketch-overlay.ts` *(`W24-R2`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-stage-0a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `packages/app/src/styles.css`, `packages/app/src/viewport/**` *(zero WebGL disposal or `PRESET_DIRECTIONS` edits!)*, `docs/handson/goldens/**` (`26/26` historical golden dirs `01`–`26` 100% untouched!), `packages/kernel/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `wasm/**`, `package.json`, `package-lock.json`, `.github/**`, `scripts/**`, `docs/manual/**`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 036` §1, `A20` §1/§4.2, and the exact allowlist above, execute strictly zero-behavior-change `P-18` structural reclamation dropping App JS static Brotli `q=11` from `489,472 B` by **`-5,500 to -7,500 B`** to **`<= 484,500 B` (Hard Cap, `>= 15,500 B` reserve) / `<= 482,000–484,000 B` (Target, `>= 16,000–18,000 B` reserve)** across strictly **`3` `.js` assets**, preserving **`4,633,543 B` WASM (`+0 B`, `occt-wasm@5.18.6-sjcad.3` frozen)**, **`occt-wasm-*.js = 22,873 B`**, **`dist/sw.js <= 2,800 B`**, **`0` edits to `packages/{kernel,interchange,leather,horology,assembly,cam}/**` or `wasm/**`**, **`115/115` Layer 2 (`01`–`26`) PASS with `0.0000%` drift across all `26/26` historical golden dirs**, **`K-08` `3×` byte-identical parity**, **`P-13 = 0`**, **`P-17 = 0`**, `OR-14` `100%` (`708` entries / `33` prefixes, `0` orphans), `w10-configurations.test.ts:200` `0` `M*` jargon, and `Q-02` Tier-A `>= 93.0%`, passing **`H20-T1` + `H20-T2`**.

## Technical Specification

1. **Enforce ALL `6` Banned / Excluded Static Tables & Single-Pass Ban (`A20` §1.2):**
   - **NEVER add any of these `6` groups to `W15_STATIC_TABLE_SPECS`:**
     1. **`DIALECT_DESCRIPTORS`** (`packages/cam/src/posts/dialects.ts:133` — ALREADY custom-externalized via `externalizeCamDialectDescriptors` + `externalizeCamPostFactory` at `knowledge-pack-vite-plugin.ts:763-795,3332-3336`; eagerly dereferenced by `posts/index.ts:35-58`)
     2. **`ALL_ASSEMBLY_MATE_KINDS_V2`** (`packages/assembly/src/mate-schema.ts:10` — init-deref `new Set(...)` at `L170`)
     3. **`XCAF_GEOM_TOL_CODE_TO_KIND`** (`packages/kernel/src/adapter/occt-wasm-kernel.ts:164` — init-deref `.slice(1).map(...)` at `L185` + frozen WASM adapter!)
     4. **`REQUIRED_KIND_SEQUENCE_KEYS` & `OPTIONAL_KIND_SEQUENCE_KEYS`** (`packages/kernel/src/document/document-persistence.ts:124,144` — init-deref spread `[...]` at `L157-158`)
     5. **`PRESET_DIRECTIONS`** (`packages/app/src/viewport/camera-views.ts:13` — holds `new THREE.Vector3(...)` instances with `.clone()`/`.dot()`)
     6. Previously banned: **`NIHS_20_02_CLASSICAL_REFERENCE`**, **`LACING_PATTERN_PHYSICS`**, **`PRECISION_PROFILES`**.
   - **BANNED TRAP:** Never run a naive single-pass `collectChunkCopyBlocks` refresh (`+2.9 KB` index-shift regression!).

2. **`W24-R3` — Verified Zero-Init-Deref Static Table Externalization (`50 -> 58..64`, `-950 to -1,350 B`, `index` + `cad.worker`):**
   - Append `8..14` verified zero-init-deref JSON-safe tables from the `17` candidate constants audited in `A20` §1.2 to `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814-1127`, `0` edits to domain `.ts` files!):
     - `packages/app/src/ui/m34c-drafts.ts`: `UI_MOLD_COMP_QUICK_PRESETS`, `UI_ISO_METRIC_THREAD_PRESETS`, `UI_CASTING_DRAFT_PRESETS`, `AXIS_PRESET_VECS`
     - `packages/app/src/ui/studio-drawer.ts`: `SPECIALTY_DEFAULTS` (`L112`)
     - `packages/kernel/src/document/document-session.ts`: `EMPTY_BREP_EVOLUTION` (`L289`)
     - `packages/app/src/ui/ribbon.ts`: `AUTOSAVE_LABELS` (`L197`)
     - `packages/cam/src/turning/{turning-backplot,turning-2axis}.ts`: `BP_QUADRANT_SHIFT`, `QUADRANT_TIP_SHIFT`
     - `packages/interchange/src/2d/{export-2d-ir,hlr-projection,leather-cam-layers}.ts`: `LAYER_CUT_PRIORITY`, `CATEGORY_PRECEDENCE`, `ALL_LEATHER_CAM_LAYERS` (`L68`)
     - `packages/app/src/main.ts`: `INITIAL_FEATURES` (`L163`, verify strictly post-`ensureMainCatalogsHydrated()`)
     - `packages/horology/src/jewels/horology-assembly-fits.ts`: `MAT_GERMAN_SILVER`, `MAT_WATCH_BRASS`, `MAT_SYNTHETIC_RUBY`, `MAT_FASTENER_STEEL`
   - Update `packages/app/tests/w12-stage0-catalog-hydration.test.ts` (**`L1008` `expect(W15_STATIC_TABLE_SPECS).toHaveLength(...)`**!) with 1:1 runtime hydration parity assertions for every newly externalized table!

3. **`W24-R4` — Build-Time Worker Block-Packing Parity (`knowledge-pack-vite-plugin.ts:2625,3113`, `-1,000 to -2,200 B`, `cad.worker`):**
   - Lower `const minCount = role === 'worker' ? 3 : 2;` at **`L2625`** and **`L3113`** to uniform `2` (strictly preserving `isAstEagerTopLevelCallback` at `L1354`/`L1770` and `BOOTSTRAP_FN_MARKERS` at `L1280` — zero eager top-level `_P`/`_B`/`_K` derefs before `ensureWorkerCatalogsHydrated()`!).
   - **Optional Fallback Spike ONLY if `W24-R1..R3` + `minCount=2` lands `> 483,500 B`:** evaluate `PROP_ACCESS_MIN_LEN = 5 -> 4` (`L1423`), gated by mandatory uncontended desktop **`P-07 <= 475.0 ms`** & `S-05`/`S-06` regression proof (`bench-perf.ts`)!

4. **`W24-R1` & `W24-R2` — Heavy UI Panel Deduplication (`-1,800 to -3,200 B`) & App Monolith Boilerplate Factoring (`-1,800 to -3,200 B`):**
   - **`W24-R1` (`index`):** Migrate repetitive raw `createEl()` trees, `parseNum`, and repeated row/event wiring onto `panel-helpers.ts` builders (`OR-14` `POSITIONAL_TESTID_HELPERS`-aligned) across the heaviest residual panels (`studio-drawer.ts`, `machinery-panel.ts`, `property-manager-construct.ts`, `m3-construct-drafts.ts`, `ribbon.ts`, `cam-panel.ts`, `property-manager.ts`, `m34c-drafts.ts`, `property-manager-m34c.ts`, `assembly-panel.ts`, `feature-tree.ts`). Preserve `100%` of `data-testid`s, ARIA attributes, CSS classes, `OR-14` `708/33` parity, `0` `M*` jargon (`w10-configurations.test.ts:200`), Tier-A `Q-02 >= 93.0%`, and `0.0000%` drift on all `26/26` historical golden dirs `01`–`26`!
   - **`W24-R2` (`cad.worker` + `index`):** Factor repeated `workerClient.*` busy/status/error wrappers in `main.ts` onto `runValidatedTask`/`errMsg`, residual `.setAttribute(` calls in `sketch-overlay.ts` onto `setSvgAttrs`, and repeated `activeMoldComp` / catalog-guard / finite-number / typed-array boilerplate in `cad.worker.ts` (zero edits to `packages/kernel/**` or `viewport/**`; `P-13 = 0`, `P-17 = 0`, `K-08 3×`).

5. **Mandatory Two-Pass `collectUnifiedChunkCopyBlocks` Finalization (`A20` §1.2):**
   - **AFTER** finishing `W24-R1..W24-R4`, execute:
     1. Pass 1: `SJCAD_DISABLE_CHUNK_BLOCKS=1 npm run build --workspace=@sjcad/app`
     2. Two-Pass Collect: run `collectUnifiedChunkCopyBlocks` refreshing `copyTable`, `shortCopyTable`, `tinyCopyTable`, `chunkCopyBlocksWorker.{b,k,o,p}`, and `chunkCopyBlocksMain.{b,k,o,p}` in `packages/app/public/knowledge/shop-catalogs-v1.json` (preserving `isAstEagerTopLevelCallback`!).
     3. Pass 2: `npm run build --workspace=@sjcad/app` + `node scripts/check-bundle-size.mjs` + `w12-stage0-catalog-hydration.test.ts` + `node --check` on all `3` `.js` assets!

## Non-Goals
- Do not touch `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `wasm/**`, `package.json`, `package-lock.json`, `packages/app/src/styles.css`, `packages/app/src/viewport/**`, `docs/handson/goldens/**`, `docs/manual/**`, `.github/**`, `scripts/**`, or any immutable lock.
- Do not introduce any new UI features, new Worker RPCs (`52 -> 52`), or new npm dependencies.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
for f in packages/app/dist/assets/*.js; do node --check "$f"; done
npx vitest run packages/kernel/tests/bench-group-k.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts
# Mandatory if PROP_ACCESS_MIN_LEN was touched in W24-R4:
npx tsx packages/kernel/tests/bench-perf.ts
SJCAD_HANDSON_SLOWMO=40 npm run test:handson
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-stage-0a.md` recording before/after Brotli `q=11` bytes per `.js` asset, WASM size (`4,633,543 B`, `+0 B`), `dist/sw.js` size (`<= 2,800 B`), `W15_STATIC_TABLE_SPECS` count (`50 -> 58..64`), `W24-R4` `minCount=2` (and `P-07`/`S-05`/`S-06` proof if `PROP_ACCESS_MIN_LEN` was spiked), `Q-02` coverage, and Layer 2 `01`–`26` (`115/115`, `0.0000%` drift across all `26/26` historical golden dirs). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H20` `H20-T1` + `H20-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` (and independent C `libbrotlienc.so.1`) reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 484,500 B` Hard Cap** (Target **`<= 482,000–484,000 B`**, `>= 15,500 B` reserve), WASM **`4,633,543 B` (`+0 B`)**, `occt-wasm-*.js = 22,873 B`, and `dist/sw.js <= 2,800 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts` (`708` entries / `33` prefixes, `0` orphans), `K-08` determinism, `P-13 = 0`, `P-17 = 0`, uncontended `P-07 <= 475.0 ms` (if `PROP_ACCESS_MIN_LEN` touched), and Layer 2 `01`–`26` (`115/115 PASS`, `0.0000%` drift across all `26/26` historical golden dirs) all pass; certified by **both `@jay` and `@hamilton` (`H20-T1`, `H20-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Stage 0A's allowlist, `boundaries.test.ts` passes `5/5`, all `6` banned/excluded static tables are untouched in `W15_STATIC_TABLE_SPECS`, mandatory two-pass `collectUnifiedChunkCopyBlocks` was used (zero single-pass regression), and all immutable locks (`NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `three-browser-vite-plugin.ts`, `occt-wasm-vite-plugin.ts`, `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `wasm/**`, `viewport/**`, `styles.css`, `docs/handson/goldens/**`) have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` (`L1008` synced!) proves 1:1 runtime hydration parity for all `W15_STATIC_TABLE_SPECS` entries, `node --check` passes on all `3` `.js` assets, `w10-configurations.test.ts:200` proves `0` `M*` jargon in `studio-drawer.ts`, and `E-01` offline SW E2E passes under `COOP`/`COEP` with `0` console/page/WebGL errors and `P-13 = 0` on valid and error worker paths.
