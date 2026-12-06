# Wave 18 Stage 0 — `W18-STAGE0-P18-RECLAMATION` (`chore/wave-18-seam-prep`) — Mandatory `P-18` Reclamation (`<= 475,000 B` Target / `<= 478,000 B` Hard Cap via `W18-R1..W18-R4`, Zero Behavior Change)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/030-wave-18-v1-7-architecture.md` *(§1 Mandatory Sequential Stage 0 Gate, `W18-R1..W18-R4`, Binding `P-18` Hard Cap Ladder, zero edits to `packages/kernel/**` or immutable locks)*
- `docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md` *(§1.1–§1.3 verified `v1.6.0` `488,933 B` anatomy, untouched monolith inventory, banned single-pass `chunkCopyBlocks` trap, `W18-R1..W18-R4`; §3.2 Brief `H14-T1`, `H14-T2`)*
- `docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md` *(Stage 0 exact allowlist & sequential Stage 0 -> Phase 18A merge gate)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-18-seam-prep` (branched sequentially off clean post-plan `main` [`v1.6.0` `7c548f7` + `docs/plan-wave-18`], `workspace: "share"`). Merges green onto `main` **before** Phase 18A (`Track A || Track B || Track C`) branches.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-stage-0.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/src/ui/{panel-helpers,studio-drawer,property-manager,property-manager-construct,machinery-panel,feature-tree,horology-panel,assembly-panel,cam-panel,property-manager-m34c,calibration-panel,leather-dfm-panel,surface-analysis-panel,offline-verifier-panel}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/{main.ts,viewport/viewport.ts,sketch/sketch-session.ts}`
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json` *(mandatory two-pass unified `collectUnifiedChunkCopyBlocks` refresh!)*
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts` *(plus `packages/app/tests/w6-ui.test.ts` or `w8-ui.test.ts` ONLY if adding unit tests for new `panel-helpers.ts` builders)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-stage-0.md`
- **Strictly Forbidden:** ALL `packages/{kernel,interchange,leather,horology,assembly,cam}/**` *(zero kernel or OCCT hot-path edits, zero `@<symbol>` anchor churn!)*, `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `docs/handson/goldens/**`, `docs/manual/**`, `wasm/**`, `.github/**`, `scripts/**`, `package.json`, `package-lock.json`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 030` §1, `A14` §1/§3.2, and exact allowlist above, reclaim `P-18` App JS static Brotli `q=11` from `488,933 B` down to **`<= 475,000 B` Target (`>= 25,000 B` reserve) / `<= 478,000 B` Hard Cap (`>= 22,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, with **`4,625,179 B` WASM (`+0 B`)**, **`dist/sw.js <= 2,750 B`**, **`0` new npm deps**, **`0` edits to `packages/kernel/**` or immutable locks**, **`0` Layer 2 golden diffs across `01`–`20` (`91/91 PASS`)**, **`P-07 <= 475.0 ms` watch / `<= 500.0 ms` hard**, **`K-08` `3×` byte-identical parity**, **`P-13 = 0`**, **`P-17 = 0`**, and passing **`H14-T1` & `H14-T2`**.

## Technical Specification

1. **Skip Exhausted Dead-Ends & Banned Traps (`A14` §1.2):**
   - Do **not** touch `occt-wasm/dist/index.js`, `clipper2-ts`, `applySafeChunkAliases` in `index`, `packages/kernel/**`, or `wasm/**`.
   - **BANNED TRAP:** Never run a naive single-pass `collectChunkCopyBlocks` refresh (`+2,859 B` worker index-shift regression!). Always execute **two-pass unified `collectUnifiedChunkCopyBlocks`** (`packages/app/knowledge-pack-vite-plugin.ts:1996`).

2. **`W18-R1` — Untouched `packages/app/src/ui/` Monolith Consolidation (`-4,500 to -7,500 B`, `index`):**
   - Add 3–4 compact DOM builders in `packages/app/src/ui/panel-helpers.ts` (e.g., `createTableRow`, `createBadge`, `createFieldGroup`, `createDivRow`).
   - Migrate repetitive raw `createEl()` trees across the largest untouched panels (`studio-drawer.ts` `148`, `property-manager.ts` `78`, `property-manager-construct.ts` `58`, `machinery-panel.ts` `55`, `property-manager-m34c.ts` `30`, `feature-tree.ts` `30` [currently `0` `panel-helpers.ts` imports!], `horology-panel.ts` `27`, `assembly-panel.ts` `27`, `cam-panel.ts` `24`, `calibration-panel.ts` `19`, `leather-dfm-panel.ts` `16`, `surface-analysis-panel.ts` `13`, `offline-verifier-panel.ts` `13`).
   - Preserve 100% of `data-testid`s, ARIA attributes, CSS classes, `OR-14` `100%` static + live-DOM (`hover-help-coverage.test.ts` & `hover-help.spec.ts`), `@sjcad/app` Tier-A coverage `>= 93.0%`, and `91/91` Layer 2 (`01`–`20`) with **`0` golden file edits**.

3. **`W18-R2` — `cad.worker.ts` Monolith Handler & Buffer-Packing Dedup (`-3,500 to -6,000 B`, `cad.worker`):**
   - Factor repeated worker export-envelope builders (`textBytes` + `Transferable` dispatch), common `packMeshBuffers` / `extractTessellationTransferables` helpers across the `29` typed-array packing sites, a shared `withTempShape` (`try/finally releaseShape`, guaranteeing `P-13 = 0` on both valid and throwing error paths!) scope wrapper, and repeated `Double-Compensation Guard` / `ShopCalibration` lookup blocks inside `packages/app/src/worker/cad.worker.ts`.
   - Preserve `K-08` `3×` byte-identical STEP/SVG/DXF/PDF parity, `P-13 = 0`, `P-17 = 0`, `P-07 <= 475 ms`, and all `45/45` E2E specs.

4. **`W18-R3` — `main.ts` Callback Wiring & Light Viewport/Sketch Dedup (`-2,000 to -3,500 B`, `index`):**
   - Consolidate repeated async worker-RPC action wrappers (`dispatchWorkerAction` / `downloadExportArtifact`) across `main.ts`'s `109` panel callbacks (`L2549–3456`) and compact repetitive draft/panel wiring, plus light duplicate-helper cleanup in `viewport.ts` / `sketch-session.ts` (`0` WebGL leaks, `P-09`/`P-10`/`P-11` unaffected).

5. **`W18-R4` — Build-Time Static Table Externalization & Final Two-Pass Unified `chunkCopyBlocks` Refresh (`-1,500 to -2,500 B`, `cad.worker` + `index`):**
   - Extend `W15_STATIC_TABLE_SPECS` (`packages/app/knowledge-pack-vite-plugin.ts:814`) for remaining pure-JSON bundled tables (e.g., Wave 17 `DRAWING_SHEET_PORTRAIT_MM` / `ISO_5455_SCALES` in `technical-drawing-schema.ts` and `packages/horology/src/jewels/horology-assembly-fits.ts` material specs — strictly build-time `replaceConstDecl`, `0` edits to domain `.ts` files!).
   - **After** `W18-R1..W18-R3` finish, run strictly **two-pass unified `collectUnifiedChunkCopyBlocks`** (`Pass 1`: unified tables across BOTH `cad.worker` and `index`; `Pass 2`: encode BOTH chunks against finalized unified tables) regenerating `packages/app/public/knowledge/shop-catalogs-v1.json` (`+0 B` `dist/sw.js`, `occt-wasm-*.js` strictly `22,881 B`).
   - Verify 1:1 hydration parity in `packages/app/tests/w12-stage0-catalog-hydration.test.ts` and `E-01` offline SW E2E.

## Non-Goals
- Do not modify any file in `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `.github/**`, `scripts/**`, `docs/manual/**`, `docs/handson/goldens/**`, or `wasm/**`.
- Do not add features, change UI visuals/layouts, or add npm dependencies.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npx vitest run packages/kernel/tests/bench-group-k.test.ts packages/kernel/tests/w11-group-q-tools.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts
npm run test:handson
git diff --name-only main..HEAD
```
*(Plus uncontended desktop `P-07` spot-check verifying `<= 475.0 ms` watch / `<= 500.0 ms` hard!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-stage-0.md` recording exact before/after Brotli `q=11` bytes per `.js` asset, `dist/sw.js` size, `P-07` median, `Q-02` Tier-A coverage, and Layer 2 `01`–`20` `maxDiff`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H14` `H14-T1`, `H14-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 478,000 B`** (Target **`<= 475,000 B`**), WASM **`4,625,179 B`** (`+0 B`), and `dist/sw.js <= 2,750 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts`, `K-08` determinism, `P-13 = 0`, uncontended desktop `P-07 <= 475 ms`, and Layer 2 `01`–`20` (`91/91 PASS`, **`0` golden file diffs**) all pass; certified by **both `@jay` and `@hamilton` (`H14-T1`, `H14-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0's allowlist (`0` files touched in `packages/{kernel,interchange,leather,horology,assembly,cam}/**`, `wasm/**`, `docs/handson/goldens/**`, or any immutable lock), `boundaries.test.ts` passes `5/5`, and two-pass `W18-R4` yields strictly lower `cad.worker` + `index` bytes than `488,933 B` (zero single-pass index-shift regression).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts`, `pwa-sw.test.ts`, and `E-01` offline SW E2E prove 1:1 `shop-catalogs-v1.json` hydration under `COOP`/`COEP` with `0` console/page/WebGL errors, and worker error paths release all temp OCCT handles cleanly (`P-13 = 0`).
