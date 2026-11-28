# Stage 0 Seam Prep (`chore/wave-9-seam-prep`) — Immutable `P-18` Reclamation (`<= 475,000 B` via Levers P3/`1R`, P1 & P2)

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or `P-18` caps)*
- `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md` *(§1 Stage 0 contract & §3 `P-18 <= 475,000 B` gate)*
- `docs/analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md` *(§2.1–§2.3 exact raw/gz9/Br11 breakdown, `Lever 1R` 7 dead `three.core.js` classes `60,381 B` raw, Lever P1 `panel-helpers.ts` UI consolidation across `546.6 KB` raw, Lever P2 `cad.worker.ts` deduplication across `203.5 KB` raw, §5.1 Brief `H5` gate)*
- `docs/research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md` *(§3.2 shared `withActiveDocumentSolidShape` signature)*
- `docs/prompts/waves/wave-9/WAVE-9-MANIFEST.md`
- Live target files: `packages/app/three-browser-vite-plugin.ts`, `packages/app/src/ui/panel-helpers.ts` + UI modules (`A5` §2.2), and `packages/app/src/worker/cad.worker.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-9-seam-prep` (off clean post-`docs/plan-wave-9` `main`, `workspace: "share"`).
- **Slice Class:** Refactor-only `UI-touching` (`0` UX/behavior changes; mandatory Layer 2 `58/58` `01`–`12` at **`0.0000%` golden diff**).
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-9-seam-prep.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/three-browser-vite-plugin.ts`
  - `packages/app/src/ui/{panel-helpers,studio-drawer,property-manager,property-manager-construct,property-manager-m34c,ribbon,machinery-panel,horology-panel,surface-analysis-panel,assembly-panel,cam-panel,m3-construct-drafts,m34c-drafts,m3-dressing-drafts}.ts`
  - `packages/app/src/worker/cad.worker.ts`
  - `packages/app/tests/w9-seam-prep.test.ts` *(optional helper tests)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-9-seam-prep.md`
  - *(Optional `P3b` ONLY if Levers `1R` + P1 + P2 stay above `475,000 B`: lean display-only spline helper split in `packages/kernel/src/sketch/sketch-spline.ts`.)*
- **Forbidden Files:** `scripts/check-bundle-size.mjs` *(100% immutable!)*, `docs/handson/goldens/**` *(0 golden changes!)*, `packages/app/src/{main,styles}.*`, `packages/app/src/ui/state.ts`, `packages/app/src/persistence/**`, `packages/app/public/**`, `packages/app/pwa-sw-plugin.ts`, `package.json`, `package-lock.json`, `packages/{interchange,leather,horology,assembly,cam}/**`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`, `wasm/**`, `.github/**`.

---

## Goal
Based on the architecture, empirical measurements, and file boundaries above, execute Stage 0 Seam Prep (`chore/wave-9-seam-prep`) reclaiming **`>= 20,883 B`** of App JS Brotli `q=11` inside the immutable `500,000 B` cap — landing at **`<= 475,000 B`** across strictly **`3` `.js` assets** (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`) with **zero UX or visual changes** (`58/58` Layer 2 `01`–`12` at **`0.0000%` golden diff**), while laying Stage 0's shared `panel-helpers.ts` and `withActiveDocumentSolidShape()` seams for Phase 9A/9B.

## Technical Specification

1. **Lever P3 — `Lever 1R` Dead `three.core.js` Stubs (`packages/app/three-browser-vite-plugin.ts`, `A5` §2.2, `-5.5 to -8.5 KB` Br11):**
   - Stub all 7 empirically verified unused `three.core.js` classes (`BatchedMesh`, `SkinnedMesh`, `Data3DTexture`, `DepthTexture`, `DataTexture`, `VideoTexture`, `CubeTexture` — `60,381 B` raw) using exact-contract stubs (`A5` §2.2 table) guarded by build-time assertions (`assertSingleMatch`, `minOriginalChars`) so any future Three.js upgrade fails loudly.
   - Leave all 36 active `THREE.*` symbols untouched (`0` visual drift).

2. **Lever P1 — Declarative Schema-Driven UI Consolidation (`packages/app/src/ui/`, `A5` §2.2, `-8.0 to -14.0 KB` Br11):**
   - Extend `packages/app/src/ui/panel-helpers.ts` with compact shared builders (`createLabeledField`, `createSelectField`, `createButtonRow`, `createStatusBanner`, `parsePositiveLengthMm`) and migrate duplicated imperative `createEl`/`addEventListener`/validation boilerplate across the highest-yield UI files (`studio-drawer.ts`, `property-manager.ts`, `property-manager-construct.ts`, `property-manager-m34c.ts`, `machinery-panel.ts`, `horology-panel.ts`, `m3-*-drafts.ts`, `ribbon.ts`).
   - Preserve **100%** of existing `data-testid`s, CSS class names, DOM structure, keyboard behavior, and visual pixels (`0.0000%` Layer 2 diff; do NOT rename labels or add new ribbon tabs yet — that belongs to Track C!).

3. **Lever P2 — `cad.worker.ts` Deduplication & Shared Solid Extractor (`packages/app/src/worker/cad.worker.ts`, `A5` §2.2 & `R12` §3.2, `-6.0 to -10.0 KB` Br11):**
   - Extract `requireKernel()`, `withTempShapes(kernel, fn)` (`P-13 = 0` guaranteed `finally` cleanup), `packTessellatedMeshPayload(mesh)`, `respondTransferable(id, type, result, buffers)`, and a compact request-handler dispatch map preserving all structured error codes (`TopologyOperationError`, `DocumentMigrationError`, `ParameterError`, `CamValidationError`) 1:1.
   - Extract and reuse `withActiveDocumentSolidShape(fn)` (`R12` §3.2) unifying existing lines `1727` (Tier-1 3D export) and `3323` (HLR) so Track A can call it cleanly for CAM.
   - Deduplicate hardcoded `CAM_TOOLS` tuple (`L4875–4881`) by reading starter tool definitions from `@sjcad/cam` (`STARTER_SHOP_TOOL_LIBRARY`), preserving 6-package Single-Side Worker Guard (`0` violations).

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs` or weaken any `P-18` limit.
- Do not change ribbon tabs, UI copy, `cam-panel.ts:38`, `kFactorOverride`, `3d-parallel`/`5-axis-swarf` behavior, or any golden PNG.
- Do not add `ShopCalibrationProfile`, FSA API, PWA icons, or root release docs (those belong to Tracks A/B/C).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-9-seam-prep.md` (`SESSION-REPORT-TEMPLATE.md`) recording before/after `check-bundle-size.mjs` bytes per `.js` asset (`cad.worker`, `index`, `occt-wasm`, `sw.js`) and `58/58` Layer 2 `01`–`12` `0.0000%` diff proof.

**Mandatory Dual Merge Gate (ADR `019` §4):** PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H5` `A5` §5.1 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`689+` Vitest, `27/27` E2E, `0` lint warnings, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations); `node scripts/check-bundle-size.mjs` reports strictly `3` `.js` assets totaling **`<= 475,000 B`** App JS Brotli `q=11` (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`); and desktop `npm run test:handson` passes **`58/58 PASS` on `01`–`12` at `0.0000%` golden diff**, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` touches exclusively the Stage 0 Owned Allowlist (`0` edits to `scripts/check-bundle-size.mjs`, `docs/handson/goldens/**`, `main.ts`, or `styles.css`), and `P-13 = 0` / `P-17 = 0` hold across all unit/E2E suites.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Every new `Lever 1R` transform in `three-browser-vite-plugin.ts` throws an explicit build error if its target Three.js class match count mismatches, and `withActiveDocumentSolidShape()` cleanly releases temporary OCCT handles (`getActiveShapeCount() === 0`) even when its callback throws.
