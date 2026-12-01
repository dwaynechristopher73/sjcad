# Wave 13 Phase 13A — Track C (`W13-OR14-HOVER-HELP`, `feat/wave-13-track-c`) — `OR-14` Toggleable Universal Hover-Help, 100% Coverage CI Gate & Atomic Header Re-Baseline

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm/µm/in units, zero weakened test/visual tolerances)*
- `docs/decisions/025-wave-13-v1-2-architecture.md` *(§2 `OR-14` delegated controller, `/knowledge/hover-help-v1.json`, WCAG 2.1 `:focus-visible` modality guard, 100% static + live-DOM CI gate, and authorized scoped atomic header re-baseline of Scripts `01`–`15`)*
- `docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md` *(§2.1–2.5 complete `v1.1.0` `9`-tab / `479`-ID / `43`-pattern / `68`-`title` audit, exact `HelpCatalogV1` & `HoverHelpController` contracts, timing/modality/clamping rules, Layer 2 analysis, and 100% CI gate)*
- `docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md` *(§1.4 `<= 481,500 B` cap; §2.2 non-blocking `P-01` lazy fetch; §4.5 Hamilton shop-copy technical accuracy rules; §5 Brief `H9-T1`, `H9-T5`)*
- `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` *(Phase 13A Disjoint File Ownership Matrix: `A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Stage 0 (`chore/wave-13-seam-prep`, `P-18 <= 475,000 B`) MUST be merged green onto `main` before branching. Runs in parallel with Tracks A and B.
- **Branch & Worktree:** `feat/wave-13-track-c` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `50–60%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/app/public/knowledge/hover-help-v1.json` *(new — `+0 B` `P-18` JS, 100% of all `v1.1.0` + `OR-14` controls)*
  - `packages/app/src/ui/{hover-help,ribbon}.ts`
  - `packages/app/src/{main.ts,styles.css}`
  - `packages/app/tests/hover-help-coverage.test.ts` *(new)*
  - `packages/app/e2e/hover-help.spec.ts` *(new)*
  - `docs/handson/goldens/01-*`..`15-*` *(scoped atomic header re-baseline ONLY with mandatory automated proof of **`0.0000%` (`0 px`) drift below `y = 110 px`** across all `69/69` steps!)*
  - `docs/handson/reports/<YYYY-MM-DD>-wave-13-track-c-*.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-c.md`
- **Strictly Forbidden:** **ANYTHING in `packages/{kernel,interchange,leather,horology,assembly,cam}/**`**, `packages/app/src/{persistence/**,worker/**,viewport/**,sketch/**}`, `packages/app/src/ui/{offline-verifier-panel,property-manager-m34c,studio-drawer,calibration-panel}.ts`, `packages/app/public/knowledge/{virtual-machines,material-compensation,shop-catalogs,leather-knowledge}-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `.github/**`, `scripts/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `R16` §2, `A9` §2.2/§4.5/§5, and disjoint allowlist above, ship SJ Cad's **`OR-14` Toggleable Universal Hover-Help System** covering **100%** of all `v1.1.0` + `OR-14` interactive controls across all **`9` ribbon tabs** and `12` UI surfaces (including Studio Drawer `params` tab) with Hamilton-verified shop-accurate prose in `/knowledge/hover-help-v1.json` (`+0 B` JS), a `<= 2,200 B` Br11 zero-dependency delegated controller (`hover-help.ts`) with keyboard-only `:focus-visible` modality gating and native `title` stashing, a hard 100% static + live-DOM CI gate, and a verified scoped atomic header re-baseline of Layer 2 `01`–`15` (`0.0000%` drift below `y = 110 px`) — holding **`P-18 <= 481,500 B`**, **`+0 B` WASM**, **`dist/sw.js <= 2,850 B`**, **`+0 ms` on `P-01`**, **`P-17 = 0`**, and passing **`H9-T1`, `H9-T5`**.

## Technical Specification

1. **Externalized Shop-Accurate Hover-Help Catalog (`packages/app/public/knowledge/hover-help-v1.json`, `+0 B` JS):**
   - Schema: `HelpCatalogV1` (`schemaVersion: 1`, sorted `entries` + `prefixes` keys, valid `HelpCategory`, `title` `2..56` chars, `summary` `>= 15` chars plain-English 1–2 sentences, optional `shortcut`/`tip`).
   - Cover **100%** of all interactive controls across all `9` ribbon tabs (`solid`, `sketch`, `leather`, `assembly`, `machinery`, `horology`, `cam`, `inspect`, `export`) and all `12` existing UI surfaces (including Studio Drawer `params` tab & Wave 10 Configurations, Wave 12 Leather DFM `leather-dfm-panel.ts`, Product Realism controls, Shop Calibration, and the new `hover-help-toggle-btn`) with **0 orphaned keys** (do NOT pre-add unmounted `OR-15`/`OR-16` entries — Track D appends those when mounting those panels).
   - **Mandatory Hamilton Shop-Copy Accuracy (`A9` §4.5):** Accurately describe canonical `mm` & `mm`/`µm`/`in` (`25.4` exact), `0 mm` zero-kerf clicker-die DXF vs measured CO₂ laser kerf `K = (H - P)/2`, `DFM-L04` PVC/Kydex/FKM/ePTFE zero-byte CO₂ laser refusal + chrome-tan HEPA advisory, distinct `DFM-L01` (`>= 2.0 mm` nominal centerline) vs `DFM-ST-04` (`>= 3.0 mm` 2D hole-edge envelope), Bridgeport DRO zero-G-code coordinate sheet, and CNC Stage B `+50 mm` air-cut safety notice. **Zero** `M*` milestone jargon (`M3.4c`, `M7.3`, etc.) and **zero** `TODO`/`TBD`/`FIXME`/`Lorem` placeholders.

2. **Delegated Controller & Header Toggle (`hover-help.ts`, `ribbon.ts`, `main.ts`, `styles.css`):**
   - **`packages/app/src/ui/hover-help.ts` (`<= 2,200 B` Br11):** Single `document.body`/`window` delegated controller (`P-17 = 0`, `P-13 = 0`):
     - Persistence key `sjcad:hover-help-enabled:v1`, default **`true` (`ON`)** with try/catch fallback when `localStorage` throws.
     - Non-blocking post-ready-frame fetch of `/knowledge/hover-help-v1.json` (`queueMicrotask`/`requestIdleCallback`, **`+0 ms` on `P-01`**; skip fetch when persisted `OFF` until toggled `ON`; silent retry on transient failure).
     - Shortcuts: `F1` (global `preventDefault()` + toggle), `Shift+?` (toggle ONLY outside `INPUT`/`TEXTAREA`/`SELECT`/`isContentEditable`), `Escape` (instant hide without moving focus).
     - Target lookup: `data-help-id` -> exact `data-testid` -> longest prefix in `catalog.prefixes` (lexicographic tie-break).
     - **Native `title` Stashing:** On `pointerover`/`focusin` of any interactive control (whether `ON` or `OFF`), move `title` -> `dataset.nativeTitle` and `removeAttribute('title')` across all `68` existing sites so zero double-stacked or stray native tooltips appear.
     - **Timing & Mouse-Click Modality Guard:** `220 ms` cold / `40 ms` warm / `0 ms` cancel on `pointerdown`/`pointerout`/`focusout`/`Escape`/`scroll`/toggle `OFF`. Track `lastInputModality: 'pointer' | 'keyboard'` so `focusin` opens the card **ONLY** on keyboard navigation (`lastInputModality === 'keyboard'` or `:focus-visible`) — mouse clicks NEVER flash phantom cards!
     - Reused `<div id="sjcad-hover-help-card" role="tooltip" data-testid="hover-help-card">` (`pointer-events: none; z-index: 9999; max-width: 300px`), `aria-describedby` linked while visible, viewport-clamped (`below`, flip `above`, `left` clamped within `8 px` margins), clean `dispose()`.
   - **`ribbon.ts`, `main.ts`, `styles.css`:** Mount `hover-help-toggle-btn` (`?`, `28×26 px`, `aria-pressed`, `data-active`, `aria-label="Toggle Hover-Help (F1)"`) inside `.header-quick-tools` between `Export STEP` and `status-badge`; mount controller after ready frame in `main.ts`.

3. **Hard 100% Automated Coverage CI Gate (`hover-help-coverage.test.ts` + `hover-help.spec.ts`):**
   - **Vitest (`packages/app/tests/hover-help-coverage.test.ts`):** Validates JSON schema, sorted keys, shop-clean prose (0 placeholders, 0 `M*` labels), scans all interactive UI files verifying **100% static control coverage (`0` undocumented controls, `0` orphaned keys)**, and unit-tests the full controller state machine (persistence/throw fallback, `F1`/`Shift+?`/`Escape`, keyboard vs pointer `focusin` modality gate, `title` stashing, longest-prefix tie-break, 4-edge viewport clamping, `dispose()`).
   - **Playwright (`packages/app/e2e/hover-help.spec.ts`):** Sweeps all **`9` ribbon tabs** and opens every panel/drawer/popover/PropertyManager (including Studio Drawer `params` tab) asserting **100% of visible interactive controls** resolve to a valid `HelpEntry`; verifies live hover card visibility & clamping (`pointer-events: none`, zero native `title`), toggle `OFF` + `page.reload()` persistence & clean suppression, `F1` toggle back `ON`, offline SW load (`context.setOffline(true)` -> `/knowledge/hover-help-v1.json` `E-01`), and `0` console/page/WebGL errors.

4. **Scoped Atomic Layer 2 Header Re-Baseline (`01`–`15`, `harness.ts` 100% Immutable):**
   - Run desktop `npm run test:handson` (`01`–`15`) BEFORE updating goldens and run an automated pixel-band check comparing current captures vs existing `01`–`15` goldens, proving **`0.0000%` (`0 px`) pixel drift strictly below `y = 110 px`** across all **`69/69` steps** (confirming zero viewport/tree/drawer/timeline regression and zero phantom hover cards!).
   - Inspect representative full-size PNGs visually on the primary model, commit refreshed `docs/handson/goldens/01-*`..`15-*` in **one dedicated atomic commit**, re-run `npm run test:handson` (`69/69 PASS`, `maxDiff <= 0.005`), and write `docs/handson/reports/<YYYY-MM-DD>-wave-13-track-c-*.md` recording the `y > 110 px` `0.0000%` proof.

## Non-Goals
- Do not add `OR-15` (`Verify Machine`) or `OR-16` (`Mold Comp`) buttons/panels or edit any headless package (`packages/{kernel,interchange,leather,horology,assembly,cam}/**`), `harness.ts`, `pwa-sw-plugin.ts`, or `shop-calibration-store.ts`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H9` `H9-T1`, `H9-T5` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Both `hover-help-coverage.test.ts` (static) and `hover-help.spec.ts` (live-DOM across all `9` ribbon tabs & every panel/drawer/popover/PM) prove **`100%` coverage (`0` undocumented controls, `0` orphaned keys)**, `0` placeholders/`M*` jargon, Hamilton shop-copy accuracy PASS, `check-bundle-size.mjs` holds **`<= 481,500 B`** (`3` `.js` assets, `+0 B` WASM, `dist/sw.js <= 2,850 B`), `npm run verify` & `npm run test:coverage` pass, and **both `@jay` and `@hamilton` (`H9-T1`, `H9-T5`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Automated pixel-band proof confirms **`0.0000%` (`0 px`) drift below `y = 110 px`** on all `69/69` steps of Scripts `01`–`15` prior to the atomic header golden commit (with `0` stray hover cards in any PNG and `harness.ts` 100% untouched), `git diff --name-only main..HEAD` stays strictly inside Track C's allowlist (`A ∩ C = B ∩ C = ∅`), and `boundaries.test.ts` passes `5/5`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Unit & E2E tests prove (a) clicking a control with a mouse never flashes a Hover-Help card (`pointer` modality guard), while keyboard `Tab` (`:focus-visible`) opens it; (b) toggling `OFF` persists across `page.reload()` and suppresses both Hover-Help cards AND native `title` tooltips; (c) `Shift+?` inside an `<input>` types `?` without toggling Hover-Help; and (d) `/knowledge/hover-help-v1.json` loads cleanly under `context.setOffline(true)` (`E-01`).
