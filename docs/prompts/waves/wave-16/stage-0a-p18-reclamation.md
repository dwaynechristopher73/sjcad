# Wave 16 Stage 0A — `W16-STAGE0A-P18-RECLAMATION` (`chore/wave-16-seam-prep`) — Mandatory `P-18` Reclamation (`<= 478,000 B` Hard Cap / `<= 474,000 B` Target), `#syncSingleFeature` Seam & `@anchor` Mutation-Range Resolver

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/028-wave-16-v1-5-architecture.md` *(§1 Mandatory Sequential Stage 0A Gate, 2-pass `W16-R1` + `W16-R2..R4`, `#syncSingleFeature` extraction, `scripts/resolve-mutation-ranges.mjs` `@anchor` seam, Binding Ladder A `P-18` Caps)*
- `docs/analysis/A12-wave-16-p18-headroom-and-v1-5-metrology.md` *(§1.1–1.5 verified `v1.4.0` `489,206 B` anatomy, exhausted levers to SKIP, single-pass `chunkCopyBlocks` `+2,859 B` regression trap, ranked levers `W16-R1..W16-R4`; §4 Brief `H12-T1`)*
- `docs/prompts/waves/wave-16/WAVE-16-MANIFEST.md` *(Stage 0A exact allowlist & Stage 0A -> Stage 0B sequence)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-16-seam-prep` (branched sequentially off clean post-plan `main` [`v1.4.0` `66a711d` + `docs/plan-wave-16`], `workspace: "share"`). Merges green onto `main` **before** Stage 0B (`feat/wave-16-infra-wasm-2`) branches.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json` *(mandatory 2-pass `W16-R1` unified `chunkCopyBlocks` refresh!)*
  - `packages/app/src/main.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,property-manager,property-manager-construct,m3-construct-drafts,machinery-panel,feature-tree,assembly-panel,horology-panel,cam-panel,property-manager-m34c,calibration-panel,leather-dfm-panel,offline-verifier-panel,surface-analysis-panel}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/viewport/viewport.ts`, `packages/app/src/sketch/{sketch-overlay,sketch-session}.ts`
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(helper dedup ONLY — ZERO hot-loop edits inside `booleanOp`/`makeFillet`, preserving `P-07 <= 500 ms`!)*
  - `packages/kernel/src/document/document-session.ts` *(`W16-R3` dedup + mandatory `#syncSingleFeature(...)` extraction out of `#syncCache()`)*
  - `packages/kernel/src/surfacing/nurbs-eval.ts`, `packages/kernel/src/sketch/{sketch-spline-eval,sketch-spline,sketch-schema}.ts`, `packages/kernel/src/precision/precision-profile.ts` *(`W16-R4` cross-chunk dedup ONLY — preserve all public exports & precision constants)*
  - `scripts/resolve-mutation-ranges.mjs` *(new — zero-dep `@<symbol>` declaration-anchor resolver)*
  - `.github/workflows/mutation.yml` *(wire `resolve-mutation-ranges.mjs` on the `4` existing split files; keep `40` shards intact for Track A!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(support `@<symbol>` resolution in the existing `40`-shard partition validator)*
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0a.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `docs/handson/goldens/**`, `wasm/**`, `package.json`, `package-lock.json`, `scripts/run-lint.mjs`, `scripts/run-mutation-summary.mjs`, `packages/*/stryker.config.json`, `packages/*/vitest.stryker*.config.ts`, `docs/manual/**`, any `directEdit` feature files, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 028` §1, `A12` §1/§4, and exact allowlist above, reclaim `P-18` App JS static Brotli `q=11` from `489,206 B` down to **`<= 478,000 B` (Hard Cap, `>= 22,000 B` reserve) / Target `<= 474,000 B` (`>= 26,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, with **`4,620,162 B` WASM (`+0 B`)**, **`dist/sw.js <= 2,750 B`**, **`0` immutable lock touches**, **`K-08` byte-identical STEP/SVG/DXF parity**, **`P-07 <= 500 ms`**, **`P-13 = 0`**, **`P-17 = 0`**, **`83/83` Layer 2 (`01`–`18`) `0.0000%` unintended pixel drift**, AND install the `#syncSingleFeature` + `scripts/resolve-mutation-ranges.mjs` `@<symbol>` anchor seam so Phase 16A Track A and Track B execute in parallel with `A ∩ B = ∅` and passing **`H12-T1`**.

## Technical Specification

1. **Skip Exhausted Dead-Ends (`A12` §1.3):**
   - Do **not** spend context on JSON static table externalization (`0 B`), expanding `applySafeChunkAliases` (`-140 B`), or third-party pruning (`clipper2-ts`, `occt-wasm`, `three.*`, `#private` — `0 B`).
   - **BANNED TRAP:** Never run a naive single-pass `collectChunkCopyBlocks` refresh (`+2,859 B` regression because `main` appends to `copyTable`, shifting `shortCopyTable`/`tinyCopyTable` indices inside `worker`!).

2. **`W16-R1` — Mandatory Two-Pass Unified `chunkCopyBlocks` Refresh (`-3,308 B` Exact Measured, `index` + `cad.worker`):**
   - Update `packages/app/knowledge-pack-vite-plugin.ts` (if generator/helper needs two-pass orchestration) and regenerate `packages/app/public/knowledge/shop-catalogs-v1.json` strictly via **two passes**:
     - Pass 1: Collect finalized unified `copyTable`, `shortCopyTable`, and `tinyCopyTable` across BOTH `cad.worker` and `index`.
     - Pass 2: Encode BOTH `chunkCopyBlocksWorker` and `chunkCopyBlocksMain` against those finalized tables (`+0 B` `sw.js`, `occt-wasm-*.js` 100% untouched).
   - Verify 1:1 parity in `packages/app/tests/w12-stage0-catalog-hydration.test.ts` and `E-01` offline SW E2E.

3. **`W16-R2` — Untouched `packages/app/src/ui/` Monolith Consolidation (`615` Remaining Raw `createEl()` Calls) & `main.ts` Dedup (`-4,500 to -7,500 B`, `index`):**
   - Migrate repetitive raw `createEl()` section/field/row/button boilerplate onto declarative `panel-helpers.ts` builders across `studio-drawer.ts` (`148`), `property-manager.ts` (`78`), `property-manager-construct.ts` (`58`), `m3-construct-drafts.ts`, `machinery-panel.ts` (`45`), `feature-tree.ts` (`30`), `assembly-panel.ts` (`27`), `horology-panel.ts` (`27`), `cam-panel.ts` (`24`), `property-manager-m34c.ts` (`21`), `calibration-panel.ts` (`19`), `leather-dfm-panel.ts` (`16`), `offline-verifier-panel.ts` (`13`), and `surface-analysis-panel.ts` (`13`), plus compact panel/command-dispatch wrappers in `main.ts` (`103.7 KB`).
   - Preserve 100% of `data-testid`s, ARIA attrs, `OR-14` `633`-entry `hover-help-coverage.test.ts`, `@sjcad/app` Tier-A coverage `>= 93.0%`, and `83/83` Layer 2 (`01`–`18`) `0.0000%` unintended pixel drift.

4. **`W16-R3` — `cad.worker.ts`, `occt-wasm-kernel.ts` & `document-session.ts` Structural Dedup + Mandatory `#syncSingleFeature()` Extraction (`-3,500 to -6,000 B`, `cad.worker`):**
   - Factor repeated geometry-extraction, mesh-packing, setup-sheet, and validation boilerplate across `cad.worker.ts`, `occt-wasm-kernel.ts`, and `document-session.ts`.
   - **Mandatory `#syncSingleFeature()` Method Seam (`document-session.ts`):** Extract per-feature evaluation out of the `1,369`-line `#syncCache()` monolith into a clean private `#syncSingleFeature(...)` class method sitting at a top-level class-member blank-line boundary (~midpoint of the former `#syncCache()`), so Phase 16A Track A can split the `50.28 min` `kernel-document-c` range into two balanced `~25 min` shards (`@#syncCache-@#syncSingleFeature` and `@#syncSingleFeature-@#releaseAllCachedShapes`).
   - **Strict `P-07 <= 500 ms` Hot-Loop Guard:** Zero edits or added per-iteration indirection inside `booleanOp` or `makeFillet` hot loops. Verify desktop `P-07 <= 500 ms`, `K-08` parity, `P-13 = 0`, and `F-07`/`F-08`.

5. **`W16-R4` — Cross-Chunk Duplication (`6` Runtime Modules) & Sketch/Viewport Consolidation (`-2,000 to -3,500 B`, `index` + `cad.worker`):**
   - Trim unnecessary main-thread runtime overlap across `nurbs-eval.ts`, `sketch-spline-eval.ts`, `sketch-spline.ts`, `precision-profile.ts`, and `sketch-schema.ts` while preserving all public exports & `boundaries.test.ts 5/5`; factor compact SVG-node attribute (`242` `.setAttribute()` calls) & gizmo/line helpers in `sketch-overlay.ts`, `sketch-session.ts`, and `viewport.ts` (`0` WebGL leaks, `P-09`/`P-10` unaffected).
   - Run a final two-pass `W16-R1` refresh **after** `W16-R2..R4` so all final strings/blocks compress cleanly!

6. **Zero-Bloat Symbolic `@<symbol>` Mutation-Range Resolver (`scripts/resolve-mutation-ranges.mjs`, `+0 B` `P-18`):**
   - Author pure-Node `scripts/resolve-mutation-ranges.mjs` exporting `resolveShardMutatePattern(pkgDir, pattern)` and `resolveShardMutatePatterns(pkgDir, patterns)`:
     - Plain file paths and numeric `file:start-end` pass through unchanged.
     - Symbolic patterns `file:startSpec-endSpec` where `startSpec` or `endSpec` is `@<symbol>` (e.g., `@#buildChamferShape`, `@cloneExtrudeExtent`, `@nestLeatherPatterns`, `@pointInPolygonRayCast`) locate the **unique** top-level/class-member declaration matching `<symbol>` (indent `0` or `2` spaces), walk back over any contiguous immediately-attached JSDoc `/** ... */` block to the blank line immediately preceding it, assert that line is blank AND the previous non-blank line matches `/^ {0,2}\}$/`, and resolve `end = blankLine` (when `@<symbol>` is the end bound) and `start = blankLine + 1` (when `@<symbol>` is the start bound), preserving `999999` EOF sentinels.
   - Wire `scripts/resolve-mutation-ranges.mjs` into `.github/workflows/mutation.yml` (converting ONLY the `4` existing split files — `document-session.ts` `@#buildChamferShape`/`@#syncCache`/`@#releaseAllCachedShapes`, `feature-schema.ts` `@cloneExtrudeExtent`, `nester.ts` `@nestLeatherPatterns`, `milling-25d.ts` `@pointInPolygonRayCast` — keeping all `40` shards intact for Track A!) and update `packages/kernel/tests/w11-group-q-tools.test.ts` to validate resolved `@<symbol>` boundaries with exact `0` gap / `0` overlap / blank-line checks plus unit tests for `resolveShardMutatePattern` (including unknown/ambiguous symbol rejection!).

## Non-Goals
- Do not touch `wasm/**`, `packages/kernel/package.json`, `package-lock.json`, `occt-wasm-vite-plugin.ts`, `scripts/run-lint.mjs`, `scripts/run-mutation-summary.mjs`, `packages/*/stryker.config.json`, or `docs/manual/**`.
- Do not expand `.github/workflows/mutation.yml` beyond `40` shards (Track A owns `40 -> 61` shards & `vitest.stryker-pure.config.ts`).
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `docs/handson/goldens/**`, `pwa-sw-plugin.ts`, or `three-browser-vite-plugin.ts`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
*(Plus desktop `P-07` spot-check verifying `<= 500 ms` med.)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0a.md` recording before/after Br11 bytes per `.js` asset, `dist/sw.js` size, `P-07` latency, hydration parity, and Layer 2 `01`–`18` `maxDiff`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H12` `H12-T1` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 478,000 B`** (Target **`<= 474,000 B`**), WASM **`4,620,162 B`** (`+0 B`), and `dist/sw.js <= 2,750 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts`, `K-08` determinism, desktop `P-07 <= 500 ms`, and Layer 2 `01`–`18` (`83/83 PASS`, `0.0000%` unintended drift) all pass; `#syncSingleFeature` exists at a clean class-member blank-line boundary in `document-session.ts`; certified by **both `@jay` and `@hamilton` (`H12-T1`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0A's allowlist, `boundaries.test.ts` passes `5/5`, `NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `three-browser-vite-plugin.ts`, `wasm/**`, and `docs/handson/goldens/**` have zero diffs, and two-pass `W16-R1` yields strictly lower `cad.worker` & `index` bytes than `489,206 B` (zero single-pass index-shift regression).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves `resolveShardMutatePattern()` resolves all `4` existing split files cleanly AND throws loudly on an unknown or duplicate `@<symbol>` anchor, while `w12-stage0-catalog-hydration.test.ts` and `E-01` offline E2E confirm 1:1 `shop-catalogs-v1.json` hydration under `COOP`/`COEP` with `0` console/page errors.
