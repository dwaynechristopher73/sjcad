# Wave 20 Stage 0A — `W20-STAGE0A-P18-RECLAMATION` (`chore/wave-20-seam-prep`) — Mandatory `P-18` Reclamation (`<= 478,500 B` Hard Cap / `<= 476,000 B` Target, `+0 B` WASM, `99/99` Layer 2 `0` Diffs, `P-07 <= 475 ms`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, caps, or precision floors)*
- `docs/decisions/032-wave-20-v1-9-architecture.md` *(§1 Mandatory Sequential Stage 0A Gate, `W20-R1..W20-R4`, Binding Per-Stage `P-18` Hard Cap Ladder)*
- `docs/analysis/A16-wave-20-p18-wasm-and-v1-9-metrology.md` *(§1.1–1.3 verified `v1.8.0` `488,133 B` anatomy, exhausted levers to SKIP, verified untouched `W20-R1..W20-R4` `-6,600 to -12,700 B` reclamation pool, single-pass `chunkCopyBlocks` ban; §5 Brief `H16-T1`, `H16-T2`)*
- `docs/prompts/waves/wave-20/WAVE-20-MANIFEST.md` *(Stage 0A exact allowlist & sequential Stage 0A -> Stage 0B gate)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w20-stage-0a` branched sequentially off clean post-plan `origin/main` (`v1.8.0` `3c3f3f1` + `docs/plan-wave-20`).
- **Branch & Sequence:** `chore/wave-20-seam-prep` (`workspace: "share"`). Merges green onto `main` **before** Stage 0B (`feat/wave-20-infra-wasm-3`) or Phase 20A/20B branches.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json` *(append `TURNING_MACHINE_PRESETS` `42 -> 43` + mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh!)*
  - `packages/app/src/main.ts`
  - `packages/app/src/ui/{panel-helpers,ribbon,calibration-panel,viewport-controls,sketch-advanced-popover,studio-drawer,property-manager-m34c,machinery-panel,feature-tree,assembly-panel,property-manager,timeline,cam-panel}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/src/sketch/{sketch-overlay,sketch-session}.ts`
  - `packages/app/tests/w12-stage0-catalog-hydration.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `packages/app/occt-wasm-vite-plugin.ts`, `packages/app/src/styles.css` *(Wave 20 Track C owns `styles.css:3556-3558`!)*, `packages/app/src/viewport/viewport.ts`, `docs/handson/goldens/**` (`0` golden edits in Stage 0A!), `packages/kernel/**`, `packages/cam/**`, `packages/interchange/**`, `wasm/**`, `package.json`, `package-lock.json`, `.github/**`, `scripts/**`, `docs/manual/**`, Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 032` §1, `A16` §1/§5, and the exact allowlist above, execute strictly zero-behavior-change `P-18` structural reclamation dropping App JS static Brotli `q=11` from `488,133 B` to **`<= 478,500 B` (Hard Cap, `>= 21,500 B` reserve) / `<= 476,000 B` (Target, `>= 24,000 B` reserve below immutable `500,000 B`)** across strictly **`3` `.js` assets**, preserving **`4,625,179 B` WASM (`+0 B`)**, **`dist/sw.js <= 2,750 B`**, **`0` edits to `packages/kernel/**` or `wasm/**`**, **`99/99` Layer 2 (`01`–`22`) PASS with `0` golden edits**, **`P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard)**, **`K-08` `3×` byte-identical parity**, **`P-13 = 0`**, **`P-17 = 0`**, `OR-14` `100%` (`687` entries, `0` orphans), and `Q-02` Tier-A `>= 93.0%`, passing **`H16-T1` + `H16-T2`**.

## Technical Specification

1. **Skip Exhausted Dead-Ends (`A16` §1.2):**
   - Do not spend context on `occt-wasm/dist/index.js` unused method pruning (`0` uncalled wrappers left), `clipper2-ts` pruning (`0` dead classes), `three-browser-vite-plugin.ts` (immutable `179e171`), or non-JSON/import-time tables (`NIHS_20_02_CLASSICAL_REFERENCE`, `PRECISION_PROFILES`, `LACING_PATTERN_PHYSICS`).
   - **BANNED TRAP:** Never run a naive single-pass `collectChunkCopyBlocks` refresh (`+2.9 KB` index-shift regression!).

2. **`W20-R1` — Untouched & Residual UI Panel Consolidation (`-1,800 to -3,400 B`, `index`):**
   - Migrate repetitive raw `createEl()` DOM trees onto existing `panel-helpers.ts` builders (`createDivRow`, `createFieldGroup`, `createStudioRow`, `createBadge`, `createActionButton`) across the `4` panels `100%` untouched by `W18-R1`/`W19-R1` (`ribbon.ts` [`49`], `calibration-panel.ts` [`19`], `viewport-controls.ts` [`18`], `sketch-advanced-popover.ts` [`9`]) plus the top residual heavy panels (`studio-drawer.ts` [`37`], `property-manager-m34c.ts` [`22`], `machinery-panel.ts` [`22`], `feature-tree.ts` [`12`], and if needed `assembly-panel.ts`, `property-manager.ts`, `timeline.ts`, `cam-panel.ts`).
   - Preserve `100%` of existing `data-testid`s, ARIA attributes, CSS classes, DOM nesting order, `OR-14` `687`-entry static + live-DOM parity, `@sjcad/app` Tier-A coverage `>= 93.0%`, and `99/99` Layer 2 (`01`–`22`) visual identity (`0` golden edits).

3. **`W20-R2` — `cad.worker.ts` Monolith Dedup (`-2,200 to -4,200 B`, `cad.worker`):**
   - Migrate the `9` remaining raw `releaseShape(` try/finally sites in `packages/app/src/worker/cad.worker.ts` onto `withTempShape` / `withTempShapes`.
   - Consolidate repeated typed-array mesh packing (`33` sites), `activeMoldComp` lookup/compensation guards (`37` sites), and repeated STEP/DXF/SVG/JSON transfer & error envelopes across top worker handlers (`handleExportTier13D`, `handleBuildHorologyPart`, `handleVerifyMachineArtifact`, `handleRunSurfaceAnalysis`, `handleEvaluateLeatherDfm`).
   - Make **zero edits** to `packages/kernel/**`; verify `P-13 = 0` on valid and error paths, `K-08` `3×` byte-identical STEP/SVG/DXF/PDF parity, `P-07 <= 475.0 ms` watch, and `P-17 = 0`.

4. **`W20-R3` — `main.ts`, `sketch-overlay.ts` & `sketch-session.ts` Structural Dedup (`-2,200 to -4,000 B`, `index`):**
   - Factor repetitive `workerClient.*` try/busy/status/download wrappers in `packages/app/src/main.ts` (`70` calls vs `4` `runValidatedTask`) onto `runValidatedTask` and a shared `downloadBinaryArtifact` helper.
   - Migrate the remaining `40` `.setAttribute(` chains in `packages/app/src/sketch/sketch-overlay.ts` onto `setSvgAttrs`, and factor repeated constraint/tool dispatch boilerplate in `packages/app/src/sketch/sketch-session.ts`.
   - Leave `packages/app/src/viewport/viewport.ts` untouched (`0` WebGL leaks, `P-09`/`P-10`/`P-11` unaffected).

5. **`W20-R4` — `TURNING_MACHINE_PRESETS` Build-Time Externalization (`42 -> 43`) & Final Two-Pass `collectUnifiedChunkCopyBlocks` (`-400 to -1,100 B`, `cad.worker` + `index`):**
   - Append `TURNING_MACHINE_PRESETS` (`packages/cam/src/turning/turning-schema.ts:256`) to `W15_STATIC_TABLE_SPECS` (`42 -> 43`) in `packages/app/knowledge-pack-vite-plugin.ts` (`0` edits to `packages/cam/**`), and verify 1:1 stub hydration parity in `packages/app/tests/w12-stage0-catalog-hydration.test.ts`.
   - Run **mandatory two-pass `collectUnifiedChunkCopyBlocks`** **AFTER** finishing `W20-R1..W20-R3` so `shop-catalogs-v1.json` encodes both `cad.worker` and `index` against the finalized unified tables (`occt-wasm-*.js` stays `22,881 B`, `dist/sw.js <= 2,750 B`).

## Non-Goals
- Do not touch `packages/kernel/**`, `packages/cam/**`, `packages/interchange/**`, `wasm/**`, `package.json`, `package-lock.json`, `packages/app/src/styles.css`, `docs/handson/goldens/**`, `docs/manual/**`, `.github/**`, `scripts/**`, or any immutable lock.
- Do not introduce any new UI features, new Worker RPCs (`52 -> 52`), or new npm dependencies.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npx vitest run packages/kernel/tests/bench-group-k.test.ts packages/app/tests/hover-help-coverage.test.ts packages/app/tests/w12-stage0-catalog-hydration.test.ts
npx tsx packages/kernel/tests/bench-perf.ts
npm run test:handson
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0a.md` recording before/after Brotli `q=11` bytes per `.js` asset, WASM size (`+0 B`), `dist/sw.js` size, uncontended desktop `P-07` latency, `Q-02` coverage, and Layer 2 `01`–`22` (`99/99`, `0` golden diffs). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H16` `H16-T1` + `H16-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `node scripts/check-bundle-size.mjs` (and independent C `libbrotlienc.so.1`) reports strictly **`3` `.js` assets** with App JS Brotli `q=11` **`<= 478,500 B` Hard Cap** (Target **`<= 476,000 B`**), WASM **`4,625,179 B` (`+0 B`)**, and `dist/sw.js <= 2,750 B`; `npm run verify`, `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), `hover-help-coverage.test.ts` (`687` entries, `0` orphans), `K-08` determinism, uncontended desktop `P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard), `P-13 = 0`, `P-17 = 0`, and Layer 2 `01`–`22` (`99/99 PASS`, `0` golden diffs) all pass; certified by **both `@jay` and `@hamilton` (`H16-T1`, `H16-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Stage 0A's allowlist, `boundaries.test.ts` passes `5/5`, `NORTH-STAR.md`, `check-bundle-size.mjs`, `harness.ts`, `pwa-sw-plugin.ts`, `three-browser-vite-plugin.ts`, `packages/kernel/**`, `wasm/**`, `styles.css`, and `docs/handson/goldens/**` have zero diffs, and two-pass `W20-R4` yields strictly lower App JS than `488,133 B` (zero single-pass index-shift regression).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w12-stage0-catalog-hydration.test.ts` proves 1:1 runtime hydration parity for all `43` `W15_STATIC_TABLE_SPECS` (including newly externalized `TURNING_MACHINE_PRESETS`) and `E-01` offline SW E2E passes under `COOP`/`COEP` with `0` console/page/WebGL errors and `P-13 = 0` on both valid and error worker paths.
