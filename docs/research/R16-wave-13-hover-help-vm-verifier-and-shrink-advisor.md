# R16 — Wave 13 (`v1.2.0`) Technical Specification: Universal Hover-Help (`OR-14`), Offline Virtual Machine Accuracy Verifier (`OR-15`), Material Shrinkage/Expansion Advisor (`OR-16`), and CI V8-Coverage Timing Hygiene (`INBOX`)

- **Author:** Benjamin Franklin (`@franklin`, Principal CAD/CAM Researcher)
- **Date:** 2026-12-01
- **Status:** Final Research Specification — Ready for `@hamilton` (`A9`) Systems/Metrology Audit & `@adams` (`ADR 025`) Wave 13 Architecture Lock
- **Grounded Baseline:** Clean `main` `ce248c2` / Wave 12 Stage Close `179e171` (annotated tag **`v1.1.0`**)
- **References:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md), [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) (`OR-14`, `OR-15`, `OR-16`), [`OR-14-toggleable-hover-help-spec.md`](./OR-14-toggleable-hover-help-spec.md), [`OR-15-offline-virtual-machine-accuracy-verifier-spec.md`](./OR-15-offline-virtual-machine-accuracy-verifier-spec.md), [`OR-16-material-shrinkage-expansion-and-mold-advisor-spec.md`](./OR-16-material-shrinkage-expansion-and-mold-advisor-spec.md), [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md), [`INBOX.md`](../prompts/INBOX.md)

---

## 1. Executive Summary & Wave 13 (`v1.2.0`) Technical Scope

### 1.1 Grounded `v1.1.0` Baseline (`ce248c2` / `179e171`)
Wave 12 (`v1.1.0`) closed 100% green across all three QA layers and established the `/knowledge/*.json` offline SW-precached static data seam (`W12-R5a`/`W12-R5b`):
- **Tests & QA:** `931/931` Vitest across `166` files (`@sjcad/kernel` `353`, `@sjcad/interchange` `77`, `@sjcad/leather` `133`, `@sjcad/horology` `61`, `@sjcad/assembly` `29`, `@sjcad/cam` `44`, `@sjcad/app` `234`); `32/32` Playwright E2E; `69/69` Layer 2 Hands-On (`01`–`15`, `maxDiff = 0.4451%`, `0` hooks); `0` ESLint warnings across `455` files.
- **Quality & Determinism Gates:** `Q-02` V8 coverage `89.05%` headless lines / `78.79%` branches / `95.36%` funcs (`@sjcad/app` Tier-A `93.89%` lines / `86.28%` branches / `88.73%` funcs); `Q-01` `16`-shard StrykerJS `68,620` mutants (`0` runtime errors, `71` Phase 2A pure-TS modules, combined `44.90%`, all `6` packages above locked floors); `E-02` 3-OS byte parity `100%` (`AP214`/`AP242`/`SVG`/`DXF`); Scorecard `106/112` (`78/80` Parity PASS + `25/25` Lead PASS + `F-02 = 93.33%` / `X-05 = 97.1%`).
- **Bundle & Offline Envelope (Critical Constraint for Wave 13):**
  - **`P-18 = 494,768 B` Brotli `q=11`** across strictly **`3` `.js` assets** (`index`, `cad.worker`, `occt-wasm`), leaving only **`5,232 B`** reserve below the immutable `500,000 B` ceiling (`scripts/check-bundle-size.mjs`).
  - **WASM:** `4,620,162 B` (`occt-wasm@5.18.6-sjcad.1`, **`+0 B` WASM rebuild** locked for Wave 13).
  - **Service Worker:** `dist/sw.js = 2,595 B` (`< 5,000 B` cap); `packages/app/pwa-sw-plugin.ts:16` ALREADY includes `'.json'` in `PRECACHE_EXTENSIONS`, so every new `/knowledge/*.json` pack is automatically offline-precached with `COOP`/`COEP` headers and **`0` edits to `pwa-sw-plugin.ts`** (`~+40 B` per JSON filename inside `dist/sw.js`).

### 1.2 Executive Recommendation (Single Clear Choice per Workstream)
1. **Mandatory Stage 0 `P-18` Headroom Reclamation (Coordinated with `@hamilton` `A9`):** Because `v1.1.0` leaves only `5,232 B` below `500,000 B`, Wave 13 MUST open with a Stage 0 reclamation pass (`chore/wave-13-seam-prep`) reclaiming `>= 15–20 KB` of Brotli JS (target `<= 478,000 B`) before landing Wave 13 features, while keeping **100%** of new static catalogs (`hover-help-v1.json`, `virtual-machines-v1.json`, `material-compensation-v1.json`) externalized at **`+0 B` JS** via the existing `knowledge-pack-vite-plugin.ts` + `public/knowledge/*.json` seam.
2. **`OR-14` Toggleable Universal Hover-Help:** Ship a single event-delegated controller (`packages/app/src/ui/hover-help.ts`, `<= 2,200 B` Br11) hydrated lazily from `/knowledge/hover-help-v1.json` (`+0 B` JS), toggled by `hover-help-toggle-btn` in `header-quick-tools` (`F1`/`Shift+?`, persisted in `sjcad:hover-help-enabled:v1`, default `ON`), with keyboard-only `:focus-visible` modality gating (so mouse clicks never trigger phantom cards), automatic native `title` stashing (`data-native-title`), a scoped atomic header re-baseline of Layer 2 `01`–`15`, new Layer 2 Script `16`, and a hard **100% static (`Vitest`) + live-DOM (`Playwright`) CI gate**.
3. **`OR-15` Offline Virtual Machine Accuracy & Preflight Verifier:** Split strictly along SJ Cad's verified DAG — 2D/3D/Die/Plotter/DRO/Tajima-`.dst` independent byte re-parsers, `OfflineAccuracyReportV1`, `OfflineVerificationCertificateV1`, 1:1 printable overlay SVG, and 1-click Calibration Coupon Generator in **`@sjcad/interchange`** (`packages/interchange/src/verify/**`); 3/4/5-axis CNC virtual machine aggregator reusing `backPlotAndVerifyPostOutput`, `ZMapSimulator`, `TriDexelSimulator`, `HolderCollisionDetector`, and `auditStepSyntax`/`verifyCaxIfValidationConsistency` in **`@sjcad/cam`** (`packages/cam/src/verify/cnc-offline-verifier.ts`); externalized presets in `/knowledge/virtual-machines-v1.json` (`+0 B` JS); and a lean `INSPECT -> Verify Machine` drawer (`packages/app/src/ui/offline-verifier-panel.ts`) running 100% off-thread via `cad.worker.ts`.
4. **`OR-16` Material-Driven Shrinkage, Expansion & Mold Sizing Advisor:** Ship exact reciprocal $S_i = 1/(1+\delta_i)$ and multi-stage compound chain math + 9-family `MaterialCompensationCatalogV1` (externalized to `/knowledge/material-compensation-v1.json`, `+0 B` JS, 100% backward-compatible with all 10 `CASTING_SHRINK_PRESETS`) in **`@sjcad/interchange`** (`packages/interchange/src/3d/material-compensation.ts`); add **Mode A** non-destructive export compensation across `exportStl`, `exportThreeMf`, `exportStepWithCaxIf`, `exportToSvg`, `exportToDxf`, and `setup-sheet.ts`; add **Mode B** parametric `FeatureKind = 'mold_compensation'` in **`@sjcad/kernel`** with an automatic **Double-Compensation Guard** (`activeMoldCompensation` lineage propagation locking Mode A to `1.0000×` unless explicitly overridden); and extend `ShopCalibrationProfileV1` additively with optional `materials.compensationOverrides`. *(Anisotropic B-Rep support via `occt.transformWithHistory` is flagged **`Unverified — needs spike`** in §4.4 with an explicit zero-WASM-churn fallback so Mode A `STL`/`3MF`/`SVG`/`DXF` always deliver exact anisotropic `[sx, sy, sz]`.)*
5. **`INBOX` `sparse-linear-algebra.test.ts:917` CI Coverage Timing Hygiene:** Preserve uninstrumented `verify` strictly `< 50 ms` and `S-06 <= 50 ms` p95 `100%` untouched; detect V8 coverage instrumentation via `process.env['SJCAD_COVERAGE'] === '1' || Boolean(process.env['NODE_V8_COVERAGE'])` (already exported by `scripts/run-coverage.mjs:304,309`) with a `250 ms` instrumented ceiling (`100×` below the `25,000+ ms` dense-SVD stall) and median-of-3 warm samples.

### 1.3 Candidate Evaluation Matrix

| Decision Area | Recommended Choice | Alternatives Rejected | Key SJ Cad Invariant Advantage |
| :--- | :--- | :--- | :--- |
| **Static Data Storage (`OR-14`/`OR-15`/`OR-16`)** | Externalized `*-catalog-data.ts` leaves swapped by `knowledge-pack-vite-plugin.ts` -> `/knowledge/*.json` (SW-precached) | (a) Inlining catalogs in TS (`+20–35 KB` Br11); (b) `node:fs` runtime reads (breaks browser + `boundaries.test.ts`); (c) CDN fetch (breaks `E-01`) | **`+0 B` `P-18` JS**, synchronous Node Vitest execution, `0` `node:fs` in `src/`, automatic SW offline precache via existing `'.json'` rule |
| **`OR-14` Tooltip Engine** | Single `document.body` delegated controller (`hover-help.ts`, `<= 2.2 KB` Br11) + `:focus-visible` keyboard gate | (a) Per-control listener binding (leak risk, `P-17` churn); (b) Floating-UI / Tippy.js npm dep (`+8–15 KB` Br11); (c) Native `title` attributes (cannot toggle OFF cleanly, poor UX) | Zero deps, `P-13 = 0`, `P-17 = 0`, WCAG 2.1 compliant, zero phantom cards on mouse click |
| **`OR-15` Package Placement** | Shared types + 2D/3DP/Die/Plotter/DRO/DST verifiers in `@sjcad/interchange`; CNC aggregator in `@sjcad/cam` | (a) Putting CNC verifier in `@sjcad/interchange` (circular dep!); (b) Creating a 7th headless package (breaks ADR `012` 6-package topology) | Preserves verified acyclic DAG (`@sjcad/cam -> @sjcad/interchange -> @sjcad/kernel`), zero DOM/Worker boundary violations |
| **`OR-15` 3MF Re-Parser** | Reuse existing `readStoredZip()` (`packages/interchange/src/3d/zip-writer.ts:205`) + deterministic pure-TS XML vertex/triangle parser | (a) Adding `fflate`/`jszip` npm dep (`+10–25 KB` Br11); (b) Trusting in-memory `TessellatedMesh` pre-export | Zero new deps, independent byte-level verification (proves tamper detection on actual ZIP bytes) |
| **`OR-16` B-Rep Scaling (`Mode B`)** | Additive `scaleShapeAnisotropic()` fast-pathing isotropic through verified `occt.scaleWithHistory`, plus Track A spike on `occt.transformWithHistory` for anisotropic | (a) Rebuilding `occt-wasm` WASM binary (violates `+0 B` WASM lock); (b) Silently averaging anisotropic `[sx, sy, sz]` to scalar (causes dimensional scrap!) | Zero WASM churn, `P-13 = 0`, zero silent geometric distortion |
| **`INBOX` `sparse-linear-algebra` Flake** | `SJCAD_COVERAGE`/`NODE_V8_COVERAGE` detection (`250 ms` instrumented / `50 ms` uninstrumented) + median-of-3 warm runs | (a) Raising uninstrumented `50 ms` limit (weakens guardrail!); (b) Skipping test under coverage (violates `01-sjcad-invariants.md`) | Uninstrumented `verify` stays `< 50 ms`, `S-06 <= 50 ms` untouched, `100×` margin vs `25,000+ ms` dense SVD stall |

---

## 2. `OR-14` Toggleable Universal Hover-Help System (Reconciled with `v1.1.0` UI)

### 2.1 Empirical Audit of Every Current `v1.1.0` UI Surface
Direct static inspection of `/tmp/sjcad-plan-wave-13` confirms **`27` TypeScript files** across `packages/app/src/ui/**` (`25` files), `packages/app/src/sketch/sketch-overlay.ts` (`1`), and `packages/app/src/main.ts` (`1`), comprising **`20` active interactive control-rendering modules** (including `panel-helpers.ts`) and **`7` pure state/draft/helper modules** (`dom.ts`, `m3-construct-drafts.ts`, `m3-dressing-drafts.ts`, `m34c-drafts.ts`, `shop-readiness.ts`, `state.ts`, `studio-state.ts`).

**Key Reconciliations vs Earlier `OR-14` Draft:**
1. **9 Ribbon Tabs + Studio Drawer `params` Tab:** `RIBBON_TAB_SPECS` in `packages/app/src/ui/ribbon.ts:20-30` mounts **9 ribbon tabs**: `solid`, `sketch`, `leather`, `assembly`, `machinery`, `horology`, `cam`, `inspect`, and `export` (locked by `w9-ribbon-ux.test.ts:17-40`). `Parameters` (`params`) is a Studio Drawer tab opened via `inspect-open-params-btn` on `INSPECT`, not a 10th ribbon tab.
2. **Post-Wave 10 & Wave 12 Controls Absorbed:** Includes Wave 10 Configurations / Design Tables (`config-row-*`, CSV import/export, batch export in `studio-drawer.ts`), Wave 12 Leather DFM & Multi-Layer Physics (`leather-dfm-panel.ts`, `19` static IDs + `dfm-issue-*`), Wave 12 Product Realism swatch/buckle/watch controls (`studio-drawer.ts`, `horology-panel.ts`), and Shop Calibration (`calibration-panel.ts`, `19` static IDs).
3. **Platform Manual (`/manual.html`, `ADR 024`/`OR-18`) Audit:** Grep across `packages/app/src/` confirms `0` existing UI buttons or `<a>` links pointing to `/manual.html` today (only `pwa-sw-plugin.ts` precache/route exists). If Wave 13 adds a `Platform Manual` link button inside `INSPECT` (`inspect-open-manual-btn`, opening `/manual.html` in a new tab), it MUST carry an entry in `hover-help-v1.json`; otherwise zero phantom manual entries may exist in the catalog.
4. **Exact Control & Native `title` Inventory (`v1.1.0` Live Count):** **`479` unique static `data-testid` / `testId` identifiers**, **`43` dynamic template ID patterns**, **`340` interactive element factory calls**, and **`68` existing native `title` attributes** across the `20` UI files:

| # | UI Surface | Verified Source File(s) (`packages/app/src/`) | Static IDs | Dynamic Patterns | Native `title` Attrs |
| :-: | :--- | :--- | ---: | ---: | ---: |
| 1 | **Header, Workspace & Alert Banner** | `main.ts`, `ui/ribbon.ts` (top bar) | `15` | `0` | `8` |
| 2 | **9-Tab Workbench Ribbon** | `ui/ribbon.ts` | `73` | `2` (`ribbon-tab-*`, `sketch-constraint-*`) | `15` |
| 3 | **2D Sketcher & Advanced Popover** | `sketch/sketch-overlay.ts`, `ui/sketch-advanced-popover.ts` | `15` | `1` (`sketch-dim-label-*`) | `6` |
| 4 | **PropertyManagers (3D Primitives, Dressing, Construct, M3.4c + Wave 13 MoldComp)** | `ui/property-manager.ts`, `ui/property-manager-construct.ts`, `ui/property-manager-m34c.ts` | `42` | `16` (`pm-*`, `${prefix}-face-*`) | `12` |
| 5 | **Studio Drawer (Params, Configs/Design Tables, Unroll/Squish, Leather Realism, Tier-1 Export)** | `ui/studio-drawer.ts` | `117` | `7` (`studio-tab-*`, `param-*`, `binding-*`, `config-row-*`) | `3` |
| 6 | **Leather DFM & Stitch/Lace Panel (Wave 12 `OR-17`)** | `ui/leather-dfm-panel.ts` | `19` | `1` (`dfm-issue-*`) | `0` |
| 7 | **Assembly Panel** | `ui/assembly-panel.ts` | `11` | `5` (`asm-row-*`, `asm-vis-*`, `asm-sup-*`, `asm-expand-*`, `asm-bom-row-*`) | `5` |
| 8 | **Machinery, Mates, Sheet Metal & HLR Panel** | `ui/machinery-panel.ts` | `48` | `5` (`mach-mate-*`, `mach-sm-bend-*`, `mach-clash-row-*`, `mach-hlr-view-*`) | `2` |
| 9 | **Horology Panel (Gears, Escapements, ISO 286, Watch Case/HG-3)** | `ui/horology-panel.ts` | `50` | `0` | `0` |
| 10 | **Multi-Axis CAM & Post-Processor Panel** | `ui/cam-panel.ts` | `32` | `0` | `0` |
| 11 | **Surface Analysis & Shop Calibration Panels** | `ui/surface-analysis-panel.ts`, `ui/calibration-panel.ts` | `38` | `0` | `0` |
| 12 | **Feature Tree, Timeline, View Cube & Viewport Controls** | `ui/feature-tree.ts`, `ui/timeline.ts`, `ui/view-cube.ts`, `ui/viewport-controls.ts`, `ui/panel-helpers.ts` | `19` | `8` (`tree-feature-*`, `tree-suppress-*`, `origin-plane-*`, `timeline-chip-*`, `timeline-rollback-target-*`) | `17` |
| 13 | **Wave 13 Additions (`OR-14` Toggle + `OR-15` Verifier + `OR-16` Advisor/MoldComp)** | `ui/ribbon.ts`, `ui/offline-verifier-panel.ts`, `ui/property-manager-m34c.ts`, `ui/studio-drawer.ts` | `~35–45` | `~3` (`vm-check-*`, `vm-dim-*`, `comp-stage-*`) | `0` |
| | **Total (`v1.1.0` Verified / Wave 13 Projected)** | **`20` existing + `2` new interactive modules** | **`479` (`~520` w/ W13)** | **`43` (`~46` w/ W13)** | **`68`** |

### 2.2 Externalized Catalog (`/knowledge/hover-help-v1.json`) & Data Contract
- **Canonical Asset Path:** `packages/app/public/knowledge/hover-help-v1.json` (served at `/knowledge/hover-help-v1.json`), unifying under the Wave 12 `/knowledge/` convention (`shop-catalogs-v1.json`, `leather-knowledge-v1.json`).
- **Bundle & Offline Invariants:** **`+0 B` `P-18` JS** (JSON is not under `dist/assets/*.js`, preserving strictly `3` `.js` assets). Because `packages/app/pwa-sw-plugin.ts:16` ALREADY has `PRECACHE_EXTENSIONS = new Set(['.js', '.css', '.wasm', '.png', '.json'])`, `/knowledge/hover-help-v1.json` is automatically precached with `COOP`/`COEP` headers (`E-01` offline compliant, `~+32 B` in `dist/sw.js`).
- **Deterministic Schema (`packages/app/src/ui/hover-help.ts`):**
```ts
export type HelpCategory =
  | 'File & Workspace'
  | 'Modeling'
  | 'Sketching'
  | 'Surfacing & Leather'
  | 'Assembly'
  | 'Machinery & Sheet Metal'
  | 'Horology'
  | 'CAM & Toolpaths'
  | 'Inspection & Analysis'
  | 'Setup & Calibration'
  | 'Customization & Config'
  | 'Export & Shop Output'
  | 'Tree & Timeline'
  | 'Viewport & Navigation';

export interface HelpEntry {
  readonly title: string;          // 2..56 chars
  readonly category: HelpCategory;
  readonly summary: string;        // >= 15 chars, 1-2 plain-English sentences
  readonly shortcut?: string | undefined;
  readonly tip?: string | undefined;
}

export interface HelpCatalogV1 {
  readonly schemaVersion: 1;
  readonly entries: Readonly<Record<string, HelpEntry>>;   // exact data-help-id or data-testid
  readonly prefixes: Readonly<Record<string, HelpEntry>>;  // longest-prefix match for dynamic rows
}

export interface HoverHelpController {
  isEnabled(): boolean;
  setEnabled(enabled: boolean): void;
  toggle(): boolean;
  hide(): void;
  getCatalog(): HelpCatalogV1 | null;
  dispose(): void;
}
```

### 2.3 Delegated Runtime Controller (`packages/app/src/ui/hover-help.ts`, `<= 2,200 B` Br11)
1. **Persistence & Default:** Key `sjcad:hover-help-enabled:v1` in `localStorage`. Default **`true` (`ON`)** when unset or when `localStorage` throws (private/restricted context); `'0'` / `'false'` => `OFF`, `'1'` / `'true'` => `ON`.
2. **Header Toggle & Shortcuts:**
   - Button `data-testid="hover-help-toggle-btn"` mounted inside `.header-quick-tools` (`packages/app/src/ui/ribbon.ts:381`), displaying a compact `?` glyph (`28×26 px`, `className: 'icon-btn hover-help-toggle-btn'`, `aria-pressed="true|false"`, `aria-label="Toggle Hover-Help (F1)"`, `data-active="true|false"`).
   - Keyboard shortcuts on `window` `keydown`:
     - **`F1`**: always calls `event.preventDefault()` and toggles `Hover-Help` ON/OFF.
     - **`Shift+?`** (`event.key === '?'`): toggles ON/OFF **ONLY** when `document.activeElement` is NOT `INPUT`, `TEXTAREA`, `SELECT`, or `isContentEditable`.
     - **`Escape`**: immediately hides the floating card without moving focus (if visible).
3. **Target Resolution Precedence (`resolveHelpEntry(el, catalog)`):**
   - Walk up via `el.closest('[data-help-id], button, select, input, textarea, a[href], [role="tab"], [role="menuitem"], [role="switch"]')`.
   - Lookup order: (1) exact `data-help-id` in `catalog.entries`; (2) exact `data-testid` in `catalog.entries`; (3) **longest matching key** in `catalog.prefixes` against `data-testid` (tie-break lexicographically for determinism).
4. **Native `title` Non-Stacking Guarantee (All `68` Existing Sites):**
   - On `pointerover` / `focusin` of any resolved interactive control (whether Hover-Help is `ON` OR `OFF`!): if `control.hasAttribute('title')`, move its value into `control.dataset['nativeTitle']` and call `control.removeAttribute('title')`. This guarantees zero double-stacked browser tooltips while `ON` AND zero stray native tooltips when toggled `OFF` — with `+0 B` manual edits across the `68` existing `title:` call sites!
5. **Timing, Modality & WCAG 2.1 Ergonomics:**
   - **Cold hover delay:** `220 ms`; **warm scrub delay:** `40 ms` (if another card closed within `500 ms`); **instant dismiss (`0 ms`):** `pointerdown`, `pointerout` (leaving control), `focusout`, `Escape`, `scroll` (capture phase), or toggling `OFF`.
   - **Critical Mouse-Click Non-Popup Guard (Prevents Layer 2 & Operator Phantom Popups):** Track `lastInputModality: 'pointer' | 'keyboard'` (`keydown` sets `'keyboard'`, `pointerdown` sets `'pointer'`). On `focusin`, open the Hover-Help card **ONLY** when `lastInputModality === 'keyboard'` (or `control.matches(':focus-visible')` fallback). This fulfills WCAG 2.1 1.4.13 keyboard focus accessibility while ensuring clicking any button/select/input with a mouse NEVER flashes a Hover-Help card!
   - **Card DOM & Viewport Clamping:** Single reused `<div role="tooltip" data-testid="hover-help-card">` appended to `document.body` with `pointer-events: none`, `z-index: 9999`, `max-width: 300px`. Placement algorithm computes `getBoundingClientRect()` of target and card: prefers `below` (`rect.bottom + 8`), flips `above` (`rect.top - cardH - 8`) if `below` overflows `window.innerHeight - 8`, and clamps `left` into `[8, window.innerWidth - cardW - 8]`. Links `aria-describedby="sjcad-hover-help-card"` on the active target while visible and removes it on hide.
   - **Lazy Fetch & Teardown:** Fetches `/knowledge/hover-help-v1.json` once on first enable; silent retry on transient failure (0 uncaught errors); `dispose()` removes all 7 delegated listeners, clears timers, removes card DOM node (`P-13 = 0`, `P-17 = 0`).

### 2.4 Layer 2 Visual-Gate Compatibility Analysis (`01`–`15` + New Script `16`)
Verified directly against `packages/app/handson/harness.ts:16-20` and `packages/app/src/styles.css:86-143`:
- `HANDSON_VIEWPORT = 1280 × 720` (`921,600` total pixels); immutable `MAX_DIFF_PIXEL_RATIO = 0.005` (`4,608 px` max diff per step).
- `.header-top-bar` (`height: 36px`, `display: flex; justify-content: space-between;`) anchors `header-left-group` on the left and `.header-quick-tools` on the right (`gap: 6px`).
- **Exact Quantitative Impact of Mounting `hover-help-toggle-btn` in `.header-quick-tools`:**
  - Inserting a `28×26 px` button (`+ 6 px` gap = `34 px`) inside right-aligned `.header-quick-tools` shifts the entire existing `~560 × 26 px` quick-tools strip (`Profile`, `Units`, `Undo`, `Redo`, `Export STEP`, `status-badge`) **left by `34 px`**.
  - Across `594 × 26 = 15,444` bounding pixels, foreground text/icon/border differences affect **`~5,400–8,500 px` (`0.59%–0.92% > 0.50%`)**, which WILL trigger honest `FAIL` across all `69/69` steps of existing Scripts `01`–`15`!
  - Furthermore, `ribbon.ts` also adds `Verify Machine` (`OR-15`) under `INSPECT` (only visible when `INSPECT` tab is active — affects Scripts `07`, `13`, `15` where `INSPECT` is clicked) and `Mold Comp` (`OR-16`) under `SOLID -> MODIFY` (visible on default `SOLID` tab!).
- **Recommended Visual-Gate Plan (No Compromises, Zero Weakening of `harness.ts`):**
  1. **Keep `OR-14` §5.4 Exact Placement:** Mount `hover-help-toggle-btn` cleanly inside `.header-quick-tools` (between `Export STEP` and `status-badge`, where operators expect global workspace toggles).
  2. **Scoped Atomic Header Re-Baseline in Phase 13B:** In the Phase 13B UI integration track, run desktop Layer 2 `01`–`15` BEFORE updating goldens and programmatically verify that **100% of pixel diffs across all `69` steps occur strictly inside the top ribbon/header band (`y <= 110 px`)** with **`0.0000%` (`0 px`) drift in the 3D viewport, Feature Tree, Studio Drawer, and Timeline (`y > 110 px`)**! Inspect representative full-size PNGs on the primary model, then commit the refreshed `01`–`15` goldens in one dedicated atomic golden commit.
  3. **Zero Phantom Hover Cards During `01`–`15`:** Because `harness.ts` uses `DEFAULT_SLOWMO_MS = 250`, the mouse-click modality guard (§2.3 item 5) + `pointerdown` `0 ms` cancel guarantees that clicking buttons in Scripts `01`–`15` NEVER opens a stray `hover-help-card`. (In any step where the pointer parks on a button during a deliberate wait, `harness.ts` does not hover-linger before screenshots; verify `0` cards appear in all `69` PNGs!)
  4. **New Layer 2 Script `16` (`packages/app/handson/scripts/16-w13-hover-help-verifier-shrink.handson.ts`, `6` steps):**
     - `16-01`: Real pointer hover (`waitForTimeout(300)`) over `create-extrude-btn` with Hover-Help `ON` -> proves crisp visible `hover-help-card` (`title`, `category`, `summary`, `tip`, clamped inside `1280×720`).
     - `16-02`: Click `hover-help-toggle-btn` -> Hover-Help `OFF` (`aria-pressed="false"`), re-hover `create-extrude-btn` (`300 ms`) -> proves `0.0000%` clean suppression (zero card, zero native tooltip).
     - `16-03`: Toggle Hover-Help back `ON` via `F1`; open `SOLID -> Mold Comp` PropertyManager -> apply `C83600` (`1.0156×`) parametric `mold_compensation` feature on a `50×50×50 mm` box and confirm live viewport update (`50.780 mm` solid).
     - `16-04`: Open `EXPORT` / `Studio Drawer -> Export` with active `mold_compensation` body -> proves **Double-Compensation Guard** banner locking Mode A export scale to `1.0000×` (preventing $S^2$ scrap).
     - `16-05`: Select an expanding material (`Hydrocal FGR-95 Plaster`, `+0.15%`, `0.9985×`) in Mode A Advisor -> proves bidirectional expansion suggestion banner (`Scale DOWN`).
     - `16-06`: Open `INSPECT -> Verify Machine` (`offline-verifier-panel.ts`), run offline STL/3MF & Laser SVG verification against `Elegoo Saturn 4 Ultra` / `Trotec Speedy 400` -> proves green `PASS` accuracy certificate & `maxDimensionalErrorMm` readout.
     - Mandatory `--prove-failure` blank-draw negative control (`6/6 PROVED_FAIL`).

### 2.5 Strict 100% Automated Coverage CI Gate
1. **Vitest Static Catalog & Source Audit (`packages/app/tests/hover-help-coverage.test.ts`):**
   - Loads `packages/app/public/knowledge/hover-help-v1.json` and validates: `schemaVersion === 1`, sorted keys, valid `HelpCategory`, `title.length` in `[2, 56]`, `summary.length >= 15`, zero placeholder tokens (`/TODO|TBD|FIXME|Lorem|placeholder/i`).
   - Scans all interactive UI files (`packages/app/src/ui/*.ts`, `packages/app/src/sketch/sketch-overlay.ts`, `packages/app/src/main.ts`) extracting every static `testId`/`data-testid`/`data-help-id` attached to an interactive element (`button`, `select`, `input`, `textarea`, `a`, `[role=tab|menuitem|switch]`) AND every dynamic template pattern -> asserts **100% resolve via `entries` or `prefixes`** (0 undocumented interactive controls) AND **0 orphaned `entries`/`prefixes`** that match nothing in source!
   - Unit-tests controller state machine: default `ON`, `localStorage` persistence & fallback when storage throws, `F1`/`Shift+?` (ignored inside `<input>`), `Escape`, `pointerdown` `0 ms` cancel, keyboard vs pointer `focusin` modality gate, `title` -> `data-native-title` stashing, longest-prefix tie-breaking, viewport edge clamping (`x/y` near all 4 screen edges), and `dispose()` zero-leak teardown.
2. **Playwright Live-DOM Sweep & E2E (`packages/app/e2e/hover-help.spec.ts`):**
   - Walks all **9 ribbon tabs** (`solid`, `sketch`, `leather`, `assembly`, `machinery`, `horology`, `cam`, `inspect`, `export`), opens every drawer/panel/popover/PropertyManager (`Studio Drawer` all tabs incl. `params`, `Leather DFM`, `Assembly`, `Machinery`, `Horology`, `CAM`, `Surface Analysis`, `Shop Calibration`, `Offline Machine Verifier`, `Sketch Advanced Popover`, active Sketcher toolbar, and representative PropertyManagers including `MoldComp`).
   - At each state, runs `page.evaluate(...)` querying `button, select, input:not([type="hidden"]), textarea, a[href], [role="tab"], [role="menuitem"], [role="switch"]` (visible controls) and asserts **100%** carry a `data-help-id` or `data-testid` resolving to a valid `HelpEntry` in `/knowledge/hover-help-v1.json`! Any future PR adding a single undocumented button immediately fails CI.
   - Verifies live hover renders `hover-help-card` inside viewport bounds (`pointer-events: none`, zero native `title` attribute remaining), toggle `OFF` + `page.reload()` persists `OFF` and suppresses hover cards, `F1` toggles back `ON`, offline SW precache serves `/knowledge/hover-help-v1.json` under `context.setOffline(true)`, and `0` console/page/WebGL errors.

---

## 3. `OR-15` Offline Virtual Machine Accuracy & Preflight Verifier

### 3.1 Verified Workspace Dependency Graph (Zero Circular Dependencies)
Verified directly from `packages/*/package.json` on `ce248c2`:
- `@sjcad/kernel` -> `[]`
- `@sjcad/interchange` -> `['@sjcad/kernel']`
- `@sjcad/assembly` -> `['@sjcad/kernel']`
- `@sjcad/leather` -> `['@sjcad/interchange', '@sjcad/kernel']`
- `@sjcad/cam` -> **`['@sjcad/interchange', '@sjcad/kernel']`** *(already depends on `@sjcad/interchange`!)*
- `@sjcad/horology` -> `['@sjcad/assembly', '@sjcad/interchange', '@sjcad/kernel']`
- `@sjcad/app` -> all `6` headless packages (strictly via `cad.worker.ts` per Single-Side Worker Guard).

**Architectural Consequence:**
- **`@sjcad/interchange`** owns all shared `OR-15` types, Virtual Machine Preset catalog (`virtual-machine-catalog-data.ts`), Class 1 (Laser/Engraver), Class 3 (3D Printer DLP/FDM/SLS), Class 4 (Clicker Die, Knife/Pen Plotter, Manual DRO, plus Wave 12 Tajima `.dst`), STEP syntax/CAx-IF audit, deterministic `OfflineVerificationCertificate`, 1:1 Printable Reference Overlay SVG, and 1-Click Calibration Coupon Generator. It **NEVER** imports `@sjcad/cam` or `@sjcad/leather`.
- **`@sjcad/cam`** owns Class 2 (3/4/5-axis CNC virtual machine verifier `packages/cam/src/verify/cnc-offline-verifier.ts`), cleanly importing `OfflineAccuracyReportV1`, `VirtualMachinePresetV1`, `auditStepSyntax`, `verifyCaxIfValidationConsistency`, and `buildOfflineVerificationCertificate` from `@sjcad/interchange` with **zero circular dependencies**.

### 3.2 Exact Headless Module Boundaries & TypeScript Data Contracts
New modules (100% pure headless TS, zero DOM/Three.js/browser-storage/`node:fs` imports):
- `packages/interchange/src/verify/offline-verifier-types.ts` — Core contracts
- `packages/interchange/src/verify/virtual-machine-catalog-data.ts` — Declarative preset leaf swapped by `knowledge-pack-vite-plugin.ts` -> `/knowledge/virtual-machines-v1.json` (`+0 B` JS)
- `packages/interchange/src/verify/virtual-machine-catalog.ts` — Preset lookup + hydration (`hydrateVirtualMachineCatalog`) + `ShopCalibrationProfile` overlay merge
- `packages/interchange/src/verify/laser-2d-verifier.ts` — Independent SVG & DXF re-parser + `VM-LASER-01..06` (including `DFM-L04` toxic-fume interlock verification)
- `packages/interchange/src/verify/mesh-3dp-verifier.ts` — Independent Binary/ASCII STL & 3MF OPC ZIP XML re-parser (`readStoredZip`) + `VM-3DP-01..05`
- `packages/interchange/src/verify/die-plotter-dro-dst-verifier.ts` — `VM-DIE-01`, `VM-PLT-01`, `VM-DRO-01`, and `VM-DST-01` (Tajima `.dst` via `parseTajimaDst`)
- `packages/interchange/src/verify/certificate.ts` — Pure-TS SHA-256 (`K-08` deterministic, zero timestamps) + JSON/Markdown/HTML `OfflineVerificationCertificate` + 1:1 Printable Reference Overlay SVG (`50.00 / 100.00 mm` calibration scale bars)
- `packages/interchange/src/verify/coupon-generator.ts` — 1-Click Calibration Coupon Generator (`MEASUREMENT-KIT.md` Tests 1, 2, 3DP XYZ Cube, Test 6)
- `packages/interchange/src/verify/index.ts` — Barrel re-exported from `packages/interchange/src/index.ts`
- `packages/cam/src/verify/cnc-offline-verifier.ts` — `VM-CNC-01..06` orchestrator re-exported from `packages/cam/src/index.ts`

**Core Data Contracts (`packages/interchange/src/verify/offline-verifier-types.ts`):**
```ts
import type { PrecisionProfileId, Vec3 } from '@sjcad/kernel';

export type VirtualMachineClass =
  | 'laser-engraver'
  | 'cnc-3axis'
  | 'cnc-4axis'
  | 'cnc-5axis'
  | 'printer-dlp'
  | 'printer-fdm'
  | 'printer-sls'
  | 'clicker-die'
  | 'knife-plotter'
  | 'manual-dro'
  | 'embroidery-dst';

export type OfflineArtifactFormat =
  | 'svg'
  | 'dxf'
  | 'hpgl'
  | 'dst'
  | 'gcode'
  | 'step'
  | 'stl'
  | '3mf'
  | 'dro-sheet';

export type OfflineCheckStatus = 'PASS' | 'WARN' | 'FAIL';

export interface VirtualMachinePresetV1 {
  readonly id: string;
  readonly displayName: string;
  readonly machineClass: VirtualMachineClass;
  readonly sourceTag: 'reference-default' | 'owner-calibrated';
  readonly envelopeMm: readonly [number, number, number]; // [X, Y, Z] (Z=0 for 2D beds)
  readonly rotaryLimitsDeg?: {
    readonly aMin?: number; readonly aMax?: number;
    readonly bMin?: number; readonly bMax?: number;
    readonly cMin?: number; readonly cMax?: number;
  } | undefined;
  readonly maxSpindleRpm?: number | undefined;
  readonly maxFeedMmPerMin?: number | undefined;
  readonly defaultKerfMm?: number | undefined;
  readonly xyResolutionMm?: number | undefined;      // DLP pixel or FDM nozzle
  readonly minWallMm?: number | undefined;
  readonly maxOverhangDeg?: number | undefined;
  readonly layerHeightMm?: number | undefined;
  readonly pressCapacityTons?: number | undefined;   // 20T / 40T Herman Schwabe
  readonly defaultDialect?: string | undefined;
  readonly notes: string;
}

export interface OfflineAccuracyCheck {
  readonly id: string;                 // e.g. 'VM-LASER-01', 'VM-CNC-02', 'VM-3DP-01', 'VM-DST-01'
  readonly label: string;
  readonly status: OfflineCheckStatus;
  readonly measuredValueMm?: number | undefined;
  readonly toleranceMm?: number | undefined;
  readonly measuredSummary: string;
  readonly remediation?: string | undefined;
}

export interface OfflineDimensionComparison {
  readonly axis: 'X' | 'Y' | 'Z' | 'Diameter' | 'Volume';
  readonly nominalCadValue: number;            // canonical mm (or mm^3)
  readonly expectedOutputValue: number;        // after OR-16 compensation / kerf
  readonly reconstructedOutputValue: number;   // independently re-parsed from output bytes
  readonly absoluteError: number;              // |reconstructed - expected|
  readonly tolerance: number;
  readonly passed: boolean;
}

export interface OfflineAccuracyReportV1 {
  readonly schemaVersion: '1.0.0';
  readonly machineClass: VirtualMachineClass;
  readonly machineProfileId: string;
  readonly machineDisplayName: string;
  readonly calibrationProvenance: 'virtual-reference-default' | 'owner-calibrated';
  readonly precisionProfile: PrecisionProfileId;
  readonly artifactFormat: OfflineArtifactFormat;
  readonly overallStatus: OfflineCheckStatus;  // FAIL if any check FAIL; else WARN if any WARN; else PASS
  readonly maxDimensionalErrorMm: number;
  readonly compensationApplied?: {
    readonly materialId: string;
    readonly scale: Vec3;
    readonly mode: 'shrinkage' | 'expansion' | 'stable';
    readonly source: 'export-mode-a' | 'feature-tree-mode-b';
  } | undefined;
  readonly dimensions: readonly OfflineDimensionComparison[];
  readonly checks: readonly OfflineAccuracyCheck[];
  /** Lowercase hex SHA-256 of the verified output artifact bytes (K-08 deterministic, zero timestamps). */
  readonly artifactSha256: string;
}

export interface OfflineVerificationCertificateV1 {
  readonly schemaVersion: '1.0.0';
  readonly report: OfflineAccuracyReportV1;
  readonly json: string;
  readonly markdown: string;
  readonly html: string;
}
```

### 3.3 Independent Re-Parsers & Check Specifications (All 4 Shop Classes + Tajima `.dst`)
Every verifier takes **raw emitted artifact bytes/string** alongside canonical CAD nominal bounds/geometry and **NEVER** trusts pre-serialization vertex arrays or path structs:

1. **Class 1 — Laser Cutter / Engraver (`packages/interchange/src/verify/laser-2d-verifier.ts`):**
   - **Independent SVG Parser (`parseSvgGeometry`):** Parses root `<svg width="...mm" height="...mm" viewBox="x y w h">` (rejecting missing/non-`mm` units or mismatched aspect ratio), `<g id="..." data-operation="...">` layers, and all `<path d="M/L/A/C/Q/Z">`, `<line>`, `<polyline>`, `<polygon>`, `<circle>`, `<rect>` primitives into canonical `mm` polylines/loops.
   - **Independent DXF Parser:** Reuses verified `auditDxf()` (`dxf-exporter.ts:1172`) + `importDxfToSketch()` (`dxf-importer.ts:226`) to reconstruct `$INSUNITS`, layers, closed loops, and extents directly from emitted DXF text.
   - **Checks:**
     - `VM-LASER-01`: True 1:1 scale & unit integrity (`maxAbsErrorMm <= 1e-3 mm` SVG/DXF; `<= 0.03 mm` HPGL). Compares against `nominal * OR-16 scale ± kerf`.
     - `VM-LASER-02`: Kerf compensation audit (reconstructed outer `+K/2` and inner `-K/2` bounds vs nominal + configured `kerfMm`, error `<= 1e-3 mm`; `0.00 mm` exact for clicker-die mode).
     - `VM-LASER-03`: Graph-stitched closed-path (`openGaps === 0`, gap threshold `<= 1e-4 mm`), self-intersection, and duplicate coincident cut-segment audit (`duplicateCutSegments === 0` — prevents double-burn char/fire).
     - `VM-LASER-04`: Kerf-collapse & thin-web ligament check between adjacent cut loops (`WARN` if `minWebMm < 2.5 * kerfMm`, `FAIL` if `<= kerfMm`).
     - `VM-LASER-05`: Operation layer validity + inner-holes-before-outer-perimeter emit order + **`DFM-L04` Toxic-Fume Interlock Audit** (when `plies` metadata is supplied and `machineClass === 'laser-engraver'`, delegates to `evaluateLeatherCamSafety()` in `packages/interchange/src/2d/leather-cam-layers.ts:248`: **hard `FAIL`** if any ply has `laserCutSafe === false` [PVC, Kydex, FKM, ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel]; mandatory **`WARN`** HEPA + activated-carbon fume extraction advisory on `chrome-tan`).
     - `VM-LASER-06`: Virtual bed envelope fit (`0°` or `90°`, e.g., Trotec Speedy 400 `1016 × 610 mm`) with actionable `OR-10` pass-through tiling recommendation when exceeded.

2. **Class 2 — 3/4/5-Axis CNC (`packages/cam/src/verify/cnc-offline-verifier.ts`):**
   - `VM-CNC-01`: Calls verified `backPlotAndVerifyPostOutput()` (`packages/cam/src/posts/backplot-verifier.ts:223`) across all 7 CNC controller dialects (`haas-ngc`, `linuxcnc-pathpilot`, `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`). Pass: tip error `<= 1e-3 mm` (`machining`) / `<= 1e-4 mm` (`horology`), axis error `<= 0.01 deg`, `0` syntax errors.
   - `VM-CNC-02`: Runs `ZMapSimulator` (`packages/cam/src/sim/zmap-simulator.ts:345`, 2.5D/3-axis) or `TriDexelSimulator` (`packages/cam/src/sim/tridexel-collision.ts:228`, 3+2/5-axis) against target surface/mesh. Pass: `gougeVolumeMm3 === 0` (`maxGougeDepthMm <= 1e-3 mm`), reports max/mean rest stock.
   - `VM-CNC-03`: Runs `HolderCollisionDetector` (`tridexel-collision.ts:795`) + explicit `G0` rapid-engagement audit against stock/fixture. Pass: `holderCollisions === 0`, `rapidCrashes === 0`, valid safe Z-retract planes.
   - `VM-CNC-04`: Enforces `X/Y/Z` travel, `A/B/C` rotary soft limits, `maxSpindleRpm`, and `maxFeedMmPerMin` from selected `VirtualMachinePresetV1` (or `ShopCalibrationProfileV1.cnc` overrides).
   - `VM-CNC-05`: When STEP artifact is provided, runs `auditStepSyntax()` (`packages/interchange/src/3d/step-roundtrip.ts:107`) + `verifyCaxIfValidationConsistency()` (`cax-if-postprocessor.ts`). Pass: `valid === true`, `hasMillimeterLengthUnit === true`, vol/area rel error `<= 1e-4`, centroid error `<= 1e-3 mm`.
   - `VM-CNC-06`: Inspects `ShopCalibrationProfileV1.cnc.sourceTag` + `airCutVerified`; emits non-blocking `WARN` (`virtual-offline`) reminding operator to execute Stage B air-cut before first live metal cut whenever unverified.

3. **Class 3 — 3D Printers: DLP/MSLA, FDM/FFF, SLS/MJF (`packages/interchange/src/verify/mesh-3dp-verifier.ts`):**
   - **Independent STL Parser (`parseStlBytes`):** Auto-detects binary (`80`-byte header + `uint32` triangle count + exact `84 + 50 * triCount` byte-length check, IEEE-754 little-endian `float32` vertices) vs ASCII (`solid ... facet normal ... vertex ... endsolid`) and reconstructs a `TessellatedMesh` solely from raw bytes.
   - **Independent 3MF Parser (`parseThreeMfBytes`):** Reuses verified `readStoredZip()` (`packages/interchange/src/3d/zip-writer.ts:205`) to extract `[Content_Types].xml`, `_rels/.rels`, and `3D/3dmodel.model`; verifies `unit="millimeter"` and parses `<vertex x="..." y="..." z="..."/>` + `<triangle v1="..." v2="..." v3="..."/>` into a `TessellatedMesh`.
   - **Checks:**
     - `VM-3DP-01`: Runs `auditMeshWatertightness()` (`packages/interchange/src/3d/mesh-watertight.ts`). Pass: `isWatertight === true`, `openBoundaryEdgeCount === 0`, `nonManifoldEdgeCount === 0`, `inconsistentWindingEdgeCount === 0`, `degenerateTriangleCount === 0`, `signedVolumeMm3 > 0`.
     - `VM-3DP-02`: Diffs re-parsed mesh X/Y/Z bounds, signed volume, and centroid against nominal B-Rep solid × active `OR-16` compensation `[sx, sy, sz]` (bounds delta `<= max(1e-4 mm, 2 * chordTolMm)`, volume delta within chord bound, exact expected `OR-16` scale verified).
     - `VM-3DP-03`: Compares mesh chordal tolerance vs printer XY resolution (`<= xyResolutionMm / 4`: `<= 0.005 mm` Elegoo Saturn 4 Ultra `19 µm`, `<= 0.012 mm` Formlabs Form 4 `50 µm`, `<= nozzleMm / 4` FDM).
     - `VM-3DP-04`: Checks scaled mesh bounds against Virtual Printer build volume (`X × Y × Z`) AND (when cast-pattern mode active) against owner's `PERFORATED_INVESTMENT_FLASKS` (`2.5×4 in`, `3×5 in`, `4×6 in` in `packages/interchange/src/3d/setup-sheet.ts:54`) with mandatory `>= 10 mm` sprue/wall clearance (`MG-4` invariant).
     - `VM-3DP-05`: Printability DFM — (a) ray/opposing-face slab thickness estimator computing `minWallMm` vs machine `minWallMm` (`>= 0.5 mm` DLP, `>= 2 * nozzleMm` FDM, `>= 0.8 mm` SLS), (b) downward-facing triangle overhang ratio (`normal.z < -cos(maxOverhangDeg)` with default `35°` DLP / `45°` FDM, ignoring `z <= minZ + 0.05 mm` build-plate contact faces), and (c) Z-staircase step-error estimate `layerHeightMm * cos(theta)` on shallow sloped faces (`5° < slope < 30°`).

4. **Class 4 — Clicker Die, Knife/Pen Plotter, Manual DRO & Tajima `.dst` (`packages/interchange/src/verify/die-plotter-dro-dst-verifier.ts`):**
   - `VM-DIE-01`: Re-parses clicker-die DXF via `auditDxf()` + `importDxfToSketch()`; verifies `kerf === 0`, `0` open contours, minimum steel-rule bend radius (`WARN` if `< 1.5 mm`), exact total cutting-rule length (`mm`/`in`), bed envelope (`0°`/`90°`), and tonnage via `tonnageFactorTonsPerInchToLbfPerMm()` (`clicker-die.ts:27`) against owner's `20-ton` and `40-ton` Herman Schwabe presses (`FAIL` if exceeds selected press capacity).
   - `VM-PLT-01`: Re-parses HPGL/PLT via `parseHpgl()` (`hpgl-exporter.ts:441`), reconstructs blade tip path via `simulateDragKnifeTip()` (`knife-kinematics.ts:778`), and diffs against nominal 2D curves (max tip error `<= 0.03 mm`, swivel error `<= 0.015 mm`).
   - `VM-DRO-01`: Audits `ManufacturingSetupSheet` + rendered Markdown/HTML DRO text: cross-checks every hole `(X, Y, D, depth)` against source B-Rep hole list (`<= 1e-4 mm`), checks `BRIDGEPORT_SERIES_I_TRAVEL_MM` (`762 × 305 × 406 mm`, `setup-sheet.ts:35`), and enforces strict zero stray G/M-code tokens (`FAIL` on any `G00`–`G99` or `M00`–`M99` token outside metric thread specs like `M6×1.0`).
   - **`VM-DST-01` (Wave 12 Tajima `.dst` Extension):** Re-parses emitted `.dst` bytes via `parseTajimaDst()` (`packages/interchange/src/2d/tajima-dst-exporter.ts:558`), verifies exact `512`-byte ASCII header (`LA:`/`ST:`/`CO:`/`+X:`/`-X:`/`+Y:`/`-Y:` + `0x1A`), `0x00 0x00 0xF3` EOF marker, every step `|dx|, |dy| <= 12.1 mm` (`±121` units), and reconstructed stitch-point deviation vs nominal stitch polyline `<= 0.10 mm` per stitch AND `<= 0.10 mm` cumulative drift.

### 3.4 Externalized Virtual Machine Catalog (`/knowledge/virtual-machines-v1.json`)
Declarative presets live in `packages/interchange/src/verify/virtual-machine-catalog-data.ts` (synchronous in Node Vitest; swapped to an empty hydration store by `knowledge-pack-vite-plugin.ts` during Vite builds -> **`+0 B` `P-18` JS**; hydrated from `/knowledge/virtual-machines-v1.json` in `cad.worker.ts`):
- **Laser (`2`):** `trotec-speedy-400` (`1016×610 mm`, `0.14 mm` CO₂ default kerf), `co2-desktop-600x400` (`600×400 mm`, `0.12 mm`).
- **CNC (`4`):** `haas-mini-mill` (`406×356×381 mm`, `6000 RPM`, `haas-ngc`), `tormach-1100mx` (`457×279×413 mm`, `10000 RPM`, `linuxcnc-pathpilot`), `cnc-4axis-indexed` (`406×356×381 mm`, `A: [-360, 360]°`), `cnc-5axis-trunnion-ac` (`406×356×381 mm`, `A: [-110, 110]°`, `C: [-360, 360]°`).
- **3D Printers (`4`):** `elegoo-saturn-4-ultra` (`218.88×122.88×220 mm`, `0.019 mm` XY, `0.5 mm` min wall, `35°` overhang, `0.05 mm` Z), `formlabs-form-4` (`200×125×210 mm`, `0.050 mm` XY, `0.5 mm` min wall, `35°` overhang, `0.05 mm` Z), `voron-2-4-fdm` (`350×350×350 mm`, `0.40 mm` nozzle, `0.8 mm` min wall, `45°` overhang, `0.20 mm` Z), `sls-pa12-industrial` (`340×340×600 mm`, `0.10 mm` XY, `0.8 mm` min wall, `90°` self-supporting, `0.10 mm` Z).
- **Die / Plotter / DRO / Embroidery (`5`):** `clicker-press-20t` (`20 tons`), `herman-schwabe-40t` (`40 tons`), `drag-knife-plotter-1200` (`1200×900 mm`, `40 plu/mm`), `bridgeport-series-i-dro` (`762×305×406 mm`), `tajima-dst-industrial` (`450×360 mm`, `0.1 mm` step).

### 3.5 Deterministic Certificate, 1:1 Printable Reference Overlay & 1-Click Calibration Coupons
1. **Deterministic Certificate (`certificate.ts`):** Pure-TS FIPS-180-4 SHA-256 (`sha256Hex(Uint8Array | string)`, zero Node `crypto` import so it runs identically in Web Worker & Node, `~450 B` Br11). Emits canonical LF-only JSON, Markdown, and self-contained printable HTML with **zero wall-clock timestamps** (`K-08` byte-identical across OSes).
2. **1:1 Printable Reference Overlay (`buildPrintableReferenceOverlaySvg`):** Emits a true-scale `mm` SVG containing the 2D pattern contours plus precision **`50.00 mm`** and **`100.00 mm`** X/Y calibration scale bars with `10 mm` ticks and origin crosshairs (`stroke-width: 0.15 mm`) so a maker can print on any desktop printer and verify 1:1 ruler/caliper fidelity with zero connected shop hardware.
3. **1-Click Calibration Coupon Generator (`coupon-generator.ts`):** Pure headless builders emitting ready-to-export shop coupons aligned 1:1 with `docs/architecture/MEASUREMENT-KIT.md`:
   - `'laser-kerf-test-1'`: `50.00 × 50.00 mm` plug + `50.00 × 50.00 mm` window (`Export2DDocument` -> `SVG`/`DXF`, `0.00 mm` kerf).
   - `'mold-cast-bar-test-2'`: `50.00 × 12.00 × 3.00/6.00 mm` stepped bar with `Ø6.00 mm` bore & `2.0°` draft (`1.0000×` unscaled B-Rep/mesh -> `STL`/`3MF`).
   - `'printer-xyz-cube-3dp'`: `20.00 × 20.00 × 20.00 mm` calibration cube with `Ø10.00 mm` Z-bore, `Ø10.00 mm` X-bore, and `45°` overhang notch (`STL`/`3MF`).
   - `'cnc-pocket-boss-test-6'`: `50.00 × 50.00 × 12.00 mm` CNC pocket/boss test coupon (`STEP` + 2.5D G-code).

### 3.6 Mandatory Adversarial Tamper-Detection Negative-Control Test Matrix
Every single check class MUST have a dedicated Vitest negative-control test injecting a real defect into the emitted artifact bytes/text and asserting deterministic `FAIL`:

| Check ID | Injected Synthetic Defect (On Emitted Artifact) | Expected Verdict |
| :--- | :--- | :--- |
| `VM-LASER-01` | Multiply emitted SVG `width`/`height` or DXF vertex X coords by `1.005` (`+0.5%` scale drift) | `FAIL` (`absoluteError > 1e-3 mm`) |
| `VM-LASER-02` | Strip kerf offset from outer loop when `kerfMm = 0.14` was requested | `FAIL` (`kerf delta 0.140 mm > 1e-3 mm`) |
| `VM-LASER-03` | Perturb one DXF closing vertex by `0.05 mm` (open gap) AND inject a duplicate overlapping `LINE` | `FAIL` (`openGaps >= 1`, `duplicateCutSegments >= 1`) |
| `VM-LASER-04` | Place two parallel cut loops `0.10 mm` apart with `kerfMm = 0.14` | `FAIL` (`minWebMm <= kerfMm`) |
| `VM-LASER-05` | Pass `ply.materialId = 'kydex'` (`laserCutSafe: false`) to laser check | `FAIL` (`DFM-L04` hard refusal) |
| `VM-LASER-06` | Emit `1400 × 40 mm` belt on `1016 × 610 mm` Trotec bed without tiling | `FAIL` (recommends `OR-10` tiling) |
| `VM-CNC-01` | Inject `0.05 mm` Z offset into one `G01` block in emitted Haas NGC text | `FAIL` (`tipError 0.050 mm > 1e-3 mm`) |
| `VM-CNC-02` | Lower Z-cut depth `0.05 mm` below finished pocket floor in emitted G-code | `FAIL` (`maxGougeDepthMm >= 0.05 mm`) |
| `VM-CNC-03` | Change safe Z-retract `G0 Z25` to rapid crash `G0 Z-2` through stock | `FAIL` (`rapidCrashes >= 1`) |
| `VM-CNC-04` | Inject `X500.0` (exceeds `406 mm` Haas Mini Mill) or `A135.0` (exceeds `±110°`) | `FAIL` (`travel/rotary limit violation`) |
| `VM-CNC-05` | Corrupt `SI_UNIT(.MILLI.,.METRE.)` or perturb CAx-IF GVP volume by `+1%` in STEP text | `FAIL` (`invalid unit / GVP mismatch`) |
| `VM-3DP-01` | Delete `1` triangle (`50` bytes) from binary STL and decrement `uint32` count | `FAIL` (`openBoundaryEdgeCount === 3`) |
| `VM-3DP-02` | Export `1.0000×` STL/3MF when `OR-16` `C83600` (`1.0156×`) was expected | `FAIL` (`0.780 mm` delta on `50 mm`) |
| `VM-3DP-03` | Pass `chordToleranceMm = 0.030 mm` for Saturn 4 Ultra (`0.019 / 4 = 0.00475 mm`) | `WARN` / `FAIL` per threshold |
| `VM-3DP-04` | Scale solid to `250 × 150 × 240 mm` on Saturn 4 Ultra (`218.88×122.88×220 mm`) or oversized `4×6 in` flask | `FAIL` (`exceeds build/flask envelope`) |
| `VM-3DP-05` | Thin `0.25 mm` plate on DLP (`minWall = 0.50 mm`) + `60°` unsupported overhang | `FAIL` (`wall < 0.50 mm`) / `WARN` (`overhang`) |
| `VM-DIE-01` | Apply `0.14 mm` kerf to die DXF OR exceed `40-ton` press tonnage (`> 40 tons`) | `FAIL` (`non-zero kerf` / `tonnage > 40T`) |
| `VM-PLT-01` | Perturb HPGL `PD` coordinate by `+4` plu (`+0.10 mm`) | `FAIL` (`tipError 0.10 mm > 0.03 mm`) |
| `VM-DRO-01` | Inject stray `G01 X10.0 F200` or `M03 S1200` into Bridgeport DRO sheet | `FAIL` (`stray CNC G/M token`) |
| `VM-DST-01` | Flip one ternary byte (`+0.3 mm` jump) or truncate `0x00 0x00 0xF3` EOF in `.dst` | `FAIL` (`drift > 0.10 mm` / `missing EOF`) |

---

## 4. `OR-16` Material-Driven Shrinkage, Expansion & Mold Sizing Advisor

### 4.1 Exact Bidirectional & Multi-Stage Mathematics
For signed linear dimensional change fraction $\delta_i$ along axis $i \in \{x, y, z\}$ ($\delta_i < 0$ shrinkage, $\delta_i > 0$ expansion, $\delta_i = 0$ stable):
$$L_{\text{final},i} = L_{\text{mold},i} \cdot (1 + \delta_i) \quad \Longrightarrow \quad S_i = \frac{1}{1 + \delta_i}$$
For an $m$-stage process chain (e.g., Stage 1 `Castable DLP Resin` $\delta_1 = -0.004$, Stage 2 `Jewelry Investment Plaster` $\delta_2 = +0.011$, Stage 3 `C83600 Brass` $\delta_3 = -0.022$):
$$S_{\text{net},i} = \prod_{k=1}^{m} \frac{1}{1 + \delta_{k,i}}, \qquad \delta_{\text{net},i} = \left(\prod_{k=1}^{m} (1 + \delta_{k,i})\right) - 1$$
- **Hard Validator Bounds:** Every individual stage MUST satisfy $\delta_{k,i} \in [-0.30, +0.20]$ (rejecting `NaN`, `±Infinity`, or out-of-range values with `RangeError`), and compounded net scale MUST satisfy $S_{\text{net},i} \in [0.50, 2.00]$ (matching `ShopCalibrationProfileV1` bounds at `shop-calibration-store.ts:324`).
- **Auto-Suggestion Threshold:** `shouldSuggest = max(|delta_net_x|, |delta_net_y|, |delta_net_z|) >= 0.001` (`0.10%`).
  - `delta_net < -0.001` => `behavior: 'shrinkage'`, recommends **Scale UP** ($S > 1.0$).
  - `delta_net > +0.001` => `behavior: 'expansion'`, recommends **Scale DOWN** ($S < 1.0$).
  - `|delta_net| < 0.001` => `behavior: 'stable'`, `recommendedScale = [1, 1, 1]`, `shouldSuggest = false`.

### 4.2 9-Family Material Catalog (`/knowledge/material-compensation-v1.json`) & `OR-03` Backward Compatibility
- **Declarative Leaf:** `packages/interchange/src/3d/material-compensation-catalog-data.ts` -> swapped by `knowledge-pack-vite-plugin.ts` -> `/knowledge/material-compensation-v1.json` (**`+0 B` `P-18` JS**).
- **Logic & Advisor Module:** `packages/interchange/src/3d/material-compensation.ts` (`hydrateMaterialCompensationCatalog`, `getMaterialCompensationPreset`, `listMaterialCompensationPresets`, `computeCompoundCompensationChain`, `evaluateMaterialCompensation`, `resolveMaterialCompensationConfig`).
- **All 9 Material Families (`60` curated presets):**
  1. **Casting Metals (Shrinking, `14`):** All `9` non-`none` legacy `CastingShrinkPresetId` alloys (`C83600`, `C85700`, `C95400`, `C65500`, `316L`, `17-4PH`, `sterling-925`, `pewter-britannia`, `zinc-zamak`) + `gold-14k` (`-1.70%`), `gold-18k` (`-1.90%`), `aluminum-a356` (`-1.30%`), `gray-cast-iron` (`-1.00%`), `ductile-cast-iron` (`-1.10%`).
  2. **Expanding & Low-Melt Alloys (`4`):** `bismuth-pure` (`+1.10%`), `cerrotru-bi58-sn42` (`+0.08%`), `cerrobend-bi-pb-sn-cd` (`+0.40%`), `type-metal-pb-sb-sn` (`+0.20%`).
  3. **Plasters, Gypsum & Investment (`4`):** `plaster-of-paris` (`+0.20%`), `hydrocal-fgr95` (`+0.15%`), `dental-die-stone` (`+0.10%`), `jewelry-gypsum-investment` (`+1.10%`).
  4. **Mold Rubbers & Silicones (`4`):** `platinum-cure-silicone` (`0.00%`, `stable`), `tin-cure-silicone` (`-0.50%`), `polyurethane-mold-rubber` (`-0.20%`), `liquid-latex` (`-4.00%`).
  5. **Casting Resins & Waxes (`4`):** `epoxy-casting-resin` (`-0.10%`), `polyurethane-casting-resin` (`-0.35%`), `polyester-casting-resin` (`-2.00%`), `injection-lost-wax` (`-1.10%`).
  6. **Injection Thermoplastics (`10`, incl. anisotropic):** `inj-abs` (`-0.50%`), `inj-pla` (`-0.30%`), `inj-pc` (`-0.60%`), `inj-pmma` (`-0.50%`), `inj-pom-delrin` (`-2.00%`), `inj-pa66-nylon` (`-1.50%`), `inj-pp` (`-1.80%`), `inj-hdpe` (`-2.50%`), `inj-tpu` (`-1.00%`), **`inj-pa66-gf30`** (anisotropic `[-0.40%, -1.00%, -1.00%]` flow vs transverse!).
  7. **3D Printing Materials (`7`):** `dlp-castable-resin` (`-0.50%`), `dlp-standard-tough-resin` (`-0.40%`), `fdm-pla` (`-0.20%`), `fdm-petg` (`-0.30%`), `fdm-abs-asa` (`-0.70%`), `fdm-nylon` (`-1.20%`), `sls-pa12` (`-2.20%`).
  8. **Ceramics, Clay & Metal Clay (`4`):** `ceramic-earthenware` (`-6.00%`), `ceramic-stoneware` (`-11.00%`), `ceramic-porcelain` (`-13.50%`), `silver-metal-clay` (`-10.00%`).
  9. **Zero-Change / Stable Stock (`9`):** `none` (`0.00%`), `billet-6061-t6`, `billet-316l-ss`, `billet-c36000-brass`, `billet-4140-steel`, `billet-cuni18zn20`, `sheet-metal-bulk`, `cast-acrylic-sheet`, `leather-hide-bulk` (`0.00%`, `stable`, notes kerf/`OR-13` wet-mold domain rules).
- **100% Exact `OR-03` Backward Compatibility:** `CASTING_SHRINK_PRESETS` (`shrink-presets.ts`) and `resolveShrinkScale()` remain 100% intact. For all 10 legacy IDs (`none`, `C83600`, `C85700`, `C95400`, `C65500`, `316L`, `17-4PH`, `sterling-925`, `pewter-britannia`, `zinc-zamak`), the `MaterialCompensationCatalogV1` entry stores exact `delta = (1 / legacyScaleFactor) - 1`, so `1 / (1 + delta)` recovers `1.0156`, `1.0215`, `1.03`, `1.0045`, `1.0115` to `<= 1e-15` relative error!

### 4.3 Mode A — Non-Destructive Export-Time Compensation (`@sjcad/interchange`)
Canonical `DocumentSession` B-Rep solids remain `1:1` nominal. Add an optional, backward-compatible `compensation?: MaterialCompensationConfig` field across every production exporter (keeping legacy `shrink?: ShrinkScaleConfig` 100% supported; if both are supplied, `compensation` takes precedence and throws if conflicting non-unit scales are passed):
```ts
export type DimensionalBehaviorClass = 'shrinkage' | 'expansion' | 'stable';
export type CompensationRole = 'mold-cavity' | 'positive-pattern' | 'direct-part';

export interface MaterialCompensationConfig {
  readonly enabled: boolean;
  readonly materialId?: string | undefined;
  readonly stageIds?: readonly string[] | undefined;
  readonly role?: CompensationRole | undefined;
  readonly customScale?: Vec3 | undefined;
  readonly anchor?: 'origin' | 'centroid' | undefined;
  readonly provenance?: 'reference-default' | 'owner-calibrated' | 'nominal' | undefined;
  /** Populated by DocumentSession lineage (Double-Compensation Guard §4.5). */
  readonly alreadyCompensatedInTree?: ActiveMoldCompensationMeta | undefined;
  /** Must be explicitly true to stack Mode A on top of an active Mode B feature. */
  readonly allowDoubleCompensationOverride?: boolean | undefined;
}

export interface ResolvedMaterialCompensation {
  readonly enabled: boolean;
  readonly materialId: string;
  readonly displayName: string;
  readonly behavior: DimensionalBehaviorClass;
  readonly role: CompensationRole;
  readonly scale: Vec3;                              // [sx, sy, sz]
  readonly netLinearChangePct: Vec3;                 // signed % (- shrink, + expand)
  readonly anchor: 'origin' | 'centroid';
  readonly provenance: 'reference-default' | 'owner-calibrated' | 'nominal';
  readonly doubleCompensationBlocked: boolean;
  readonly warning?: string | undefined;
}
```
- **`exportStl` (`stl-exporter.ts:109`) & `exportThreeMf` (`threemf-exporter.ts:104`):** `weldAndScaleMesh()` (`mesh-watertight.ts:106`) ALREADY supports exact per-axis `scale: Vec3 = [sx, sy, sz]` around `'origin'` or `'centroid'`! Wire `resolveMaterialCompensationConfig(options?.compensation)` -> `ResolvedShrinkScale` bridge, attach `compensation: ResolvedMaterialCompensation` on result objects, and embed `sjcad:compensation` metadata in `3D/3dmodel.model` `<metadata>` (and binary STL `80`-byte header summary) so `OR-15` can verify exact expected dimensions!
- **`exportStepWithCaxIf` (`step-roundtrip.ts:314`):** Accept optional `compensation?: MaterialCompensationConfig`. When `resolved.enabled && !isIdentityScale(resolved.scale)`, open a `kernel.checkpoint()`, create a temporary scaled handle via `kernel.scaleShape(...)` (or `scaleShapeAnisotropic(...)`), export STEP + inject CAx-IF GVP v4.6 properties on the compensated solid, and release in `finally { kernel.releaseSince(mark); }` guaranteeing **`P-13 = 0` leaks**!
- **`exportToSvg` (`svg-exporter.ts:297`) & `exportToDxf` (`dxf-exporter.ts:679`):** Accept optional `compensation?: MaterialCompensationConfig`. When active, apply exact 2D `[sx, sy]` scaling around document centroid or origin BEFORE kerf offset (`export-2d-ir.ts` pure helper `scaleExport2DDocument(doc, sx, sy, anchor)`), preserving arc/circle -> ellipse/biarc accuracy when `sx !== sy`, and record `data-sjcad-compensation` SVG metadata / DXF `$COMMENT` header note.
- **`ManufacturingSetupSheet` (`setup-sheet.ts:192,211`):** Add optional `materialCompensation?: ResolvedMaterialCompensation | null` to `ManufacturingSetupSheetInput` & `ManufacturingSetupSheet`, rendered in Markdown/HTML setup sheets (showing Nominal vs Compensated sizes, sign direction, and `reference-default` vs `owner-calibrated` badge) and consumed directly by `OR-15`.

### 4.4 Mode B — Parametric `mold_compensation` Feature in `@sjcad/kernel` & `scaleShape` Verification
1. **Verified Live Kernel Audit (`packages/kernel/src/port/brep-kernel.ts:931` & `occt-wasm-kernel.ts:4891`):**
   - `BRepKernel.scaleShape(shapeId: ShapeId, center: Vec3, factor: number): ShapeWithEvolution` currently accepts ONLY a scalar `factor: number` (`this.#occt.scaleWithHistory(...)`).
   - `BRepKernel.transformShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeWithEvolution` (`occt-wasm-kernel.ts:4937`) accepts a 12-element affine matrix (`this.#occt.transformWithHistory(...)`).
   - **`Unverified — needs spike` (Honesty Guard):** Because `/tmp/sjcad-plan-wave-13` is a bare git worktree without installed `node_modules/occt-wasm`, whether `occt-wasm@5.18.6-sjcad.1::transformWithHistory` constructs `gp_GTrsf` + `BRepBuilderAPI_GTransform` (supporting anisotropic diagonal `[sx, sy, sz]`) OR `gp_Trsf::SetValues` (rejecting non-uniform scale in OCCT) MUST be verified as **Step 0 of Wave 13 Phase 13A Track B** (per `ADR 025` §4; a 5-line Node Vitest spike on a `50×50×50 mm` box with `[1.0040, 1.0101, 1.0101]`).
   - **Clean Zero-Trap Additive Kernel API (`packages/kernel/src/port/brep-kernel.ts`):**
     ```ts
     scaleShapeAnisotropic(
       shapeId: ShapeId,
       center: Vec3,
       scale: readonly [number, number, number],
     ): ShapeWithEvolution;
     ```
     - **Isotropic Fast-Path (`|sx - sy| <= 1e-12 && |sy - sz| <= 1e-12` — 95%+ of materials):** Delegates directly to verified `this.scaleShape(shapeId, center, sx)` (`scaleWithHistory`, analytical surfaces preserved, `P-13 = 0`).
     - **Anisotropic Path (`sx !== sy || sy !== sz`):**
       - *If Track A Step 0 spike confirms `transformWithHistory` supports `gp_GTrsf`:* Calls `this.transformShape(shapeId, [sx, 0, 0, cx * (1 - sx), 0, sy, 0, cy * (1 - sy), 0, 0, sz, cz * (1 - sz)])`, validating `isValidShape`, `getVolume ≈ V0 * sx * sy * sz` (`<= 1e-6` rel err), and `P-13 = 0`.
       - *If Track A Step 0 spike shows `transformWithHistory` uses rigid/uniform `gp_Trsf` (rejects diagonal anisotropic):* Keeps **`+0 B` WASM rebuild** locked (`occt-wasm@5.18.6-sjcad.1`), throws typed `TopologyOperationError('ANISOTROPIC_BREP_UNSUPPORTED', ...)` on anisotropic B-Rep (`mold_compensation` Mode B & `exportStepWithCaxIf`) — **never silently averaging `[sx, sy, sz]`!** — while **Mode A `STL`/`3MF`/`SVG`/`DXF`** deliver full exact anisotropic `[sx, sy, sz]` scaling in pure TypeScript (`weldAndScaleMesh` + `scaleExport2DDocument`)!

2. **Parametric `FeatureKind = 'mold_compensation'` Contract (`packages/kernel/src/document/`):**
   - **Exact 5 Kernel Document Files Updated** (mirroring every verified `case 'scaleBody'` site):
     1. `packages/kernel/src/document/feature-schema.ts`: Add `'mold_compensation'` to `FeatureKind`, `FeatureNode`, `AddFeatureInput`, `FeatureUpdatePatch`, `DocumentKindSequence` (`mold_compensation?: number`), `EvaluatedFeature` (`activeMoldCompensation?: ActiveMoldCompensationMeta`), parameter validation (`scale` in `[0.50, 2.00]`), clone, and deterministic signature.
     2. `packages/kernel/src/document/timeline-reorder.ts`: Extract `params.targetFeatureId` dependency for `REORDER_FEATURE` & `SET_FEATURE_SUPPRESSED` cascade.
     3. `packages/kernel/src/document/document-session.ts`: Evaluate `'mold_compensation'`:
        - When `params.enabled === false` OR `resolvedScale` is `[1, 1, 1]`: zero-handle passthrough (no unnecessary OCCT copy, `keepNominalBody` respected, `activeMoldCompensation = undefined`).
        - When `params.enabled === true`: resolves `anchor` (`'origin'` `[0,0,0]` or `'centroid'` `kernel.getCenterOfMass(targetShapeId)`), calls `kernel.scaleShapeAnisotropic(targetShapeId, center, params.resolvedScale)`, validates `isValidShape` & positive volume, sets `activeMoldCompensation` metadata, and if `params.keepNominalBody === true`, keeps the upstream nominal target body visible/unconsumed alongside the new compensated body!
     4. `packages/kernel/src/document/parameter-bindings.ts`: Bindable numeric paths `customScaleX`, `customScaleY`, `customScaleZ`, `customScaleUniform` (so Design Tables / Expressions `OR-05` can drive mold compensation!).
     5. `packages/kernel/src/document/document-persistence.ts`: Add `'mold_compensation'` to `VALID_FEATURE_KINDS` and strict JSON validator. **Does NOT bump `CURRENT_DOCUMENT_SCHEMA_VERSION = 1`** (additive feature kind -> `100%` backward-compatible with all `E-04` `v0` & `v1` documents!).
   - **Exact `MoldCompensationFeatureParams` & `ActiveMoldCompensationMeta`:**
     ```ts
     export interface MoldCompensationFeatureParams {
       readonly targetFeatureId: FeatureId;
       readonly materialId: string;
       readonly role: 'mold-cavity' | 'positive-pattern' | 'direct-part';
       readonly stageIds?: readonly string[] | undefined;
       readonly enabled: boolean;
       readonly scaleMode: 'auto-material' | 'custom-isotropic' | 'custom-anisotropic';
       /** Resolved positive scale factors [sx, sy, sz] in [0.50, 2.00] persisted for deterministic offline kernel eval. */
       readonly resolvedScale: readonly [number, number, number];
       readonly customScale?: readonly [number, number, number] | undefined;
       readonly anchor: 'origin' | 'centroid';
       readonly keepNominalBody: boolean;
     }

     export interface ActiveMoldCompensationMeta {
       readonly featureId: FeatureId;
       readonly featureName: string;
       readonly materialId: string;
       readonly role: 'mold-cavity' | 'positive-pattern' | 'direct-part';
       readonly scale: readonly [number, number, number];
     }
     ```
     *Why persist `resolvedScale` on the feature node:* Keeps `@sjcad/kernel` **100% independent of `@sjcad/interchange`** (zero circular dependency!) and guarantees `K-08` deterministic document replay even if a reference catalog is updated later!

### 4.5 Double-Compensation Guard (Critical Anti-Scrap Safety Invariant)
- **Lineage Propagation (`DocumentSession`):** Whenever an unsuppressed, non-rolled-back `'mold_compensation'` feature with `enabled: true` and non-unit scale produces a body, `EvaluatedFeature.activeMoldCompensation` records `{ featureId, featureName, materialId, role, scale }`. Any downstream modifying feature (`fillet`, `chamfer`, `draft`, `shell`, `boolean`, `hole`, `splitBody`, `moveCopyBody`) whose target inherits `activeMoldCompensation` propagates that metadata onto its `EvaluatedFeature`! (If the `mold_compensation` feature is suppressed, disabled, or rolled back, `activeMoldCompensation` clears automatically!)
- **Export Enforcement (`cad.worker.ts` + `@sjcad/interchange`):** Every Mode A export (`EXPORT_STEP`, `EXPORT_TIER1_3D`, `EXPORT_TIER1_2D`, `EXPORT_HLR_OR_SETUP_PACKAGE`) inspects `evaluatedFeature.activeMoldCompensation` and passes it into `MaterialCompensationConfig.alreadyCompensatedInTree`.
- **Automatic Lock Rule:** In `resolveMaterialCompensationConfig()`, if `alreadyCompensatedInTree !== undefined` and `allowDoubleCompensationOverride !== true`:
  - Forces output export scale strictly to **`[1, 1, 1]`** (`doubleCompensationBlocked: true`),
  - Emits explicit warning: `"Body already compensated in Feature Tree by ${meta.featureName} (${meta.scale[0].toFixed(4)}×) — export scaling locked to 1:1 to prevent double scaling."`,
  - Passes `alreadyCompensatedInTree` into `OR-15` so the Virtual Machine Verifier still verifies the exported geometry against `nominal * meta.scale` (`source: 'feature-tree-mode-b'`)!

### 4.6 `ShopCalibrationProfileV1` Extension & Cross-Vertical Integration
Additive, 100% backward-compatible optional field on `ShopCalibrationProfileV1` (`packages/app/src/persistence/shop-calibration-store.ts:65`):
```ts
export interface MaterialCompensationCalibrationEntry {
  /** Measured end-to-end scale factor(s): scalar sTotal OR anisotropic [sx, sy, sz], each in [0.50, 2.00]. */
  readonly scale: number | readonly [number, number, number];
  readonly lCadMm?: number | undefined;
  readonly lMeasuredMm?: number | undefined;
  readonly behavior: 'shrinkage' | 'expansion' | 'stable';
  readonly measuredDate?: string | undefined;
  readonly sourceTag: CalibrationSourceTag;
}

// Added optionally onto ShopCalibrationProfileV1:
readonly materials?:
  | {
      readonly compensationOverrides: Readonly<Record<string, MaterialCompensationCalibrationEntry>>;
    }
  | undefined;
```
- **Bounds & Validation:** `validateShopCalibrationProfile()` validates every `scale` component in `[0.50, 2.00]` (naturally accepting BOTH shrinking `> 1.0` and expanding `< 1.0`!). Existing profiles without `materials` remain 100% valid.
- **Seamless Legacy Sync:** Resolution helper checks `materials.compensationOverrides[materialId]` first, falling back to `casting.alloyScaleFactors[materialId]` for legacy `OR-03` alloys so zero existing shop calibrations are lost.
- **Cross-Vertical Linkages:**
  - *Investment Casting (`OR-03`/`MG-4`/`HG-1`):* 3-stage default chain (`dlp-castable-resin` + `jewelry-gypsum-investment` + alloy) or single shop-calibrated `S_total = L_cad / L_measured` override.
  - *DLP Resin Cure Shrink:* `dlp-standard-tough-resin` / `dlp-castable-resin` per-axis XY/Z calibration feeding `OR-15` `VM-3DP-02`.
  - *Wet-Molded Leather (`OR-13`/`LG-4`):* `leather-hide-bulk` stays `stable (1.0000×)` for flat cut bulk (routing stretch/wet-mold allowances cleanly to `OR-13` `Squish` / `hide-library.ts` rather than bulk XYZ scaling).
  - *CNC Billet / Horology:* `billet-*` stays `stable (1.0000×)` with optional user-entered thermal/fit allowance override when needed.

---

## 5. `INBOX` `packages/kernel/tests/sparse-linear-algebra.test.ts:917` CI V8-Coverage Timing Hygiene

### 5.1 Root-Cause Diagnosis (Verified Directly in Code)
1. **What fails:** In `.github/workflows/ci.yml:46-65`, the `coverage` job runs `npm run test:coverage` -> `scripts/run-coverage.mjs:300-311`, which spawns `vitest run --coverage` with V8 bytecode block-coverage instrumentation enabled AND **already injects `env: { ...process.env, SJCAD_COVERAGE: '1' }`** (`scripts/run-coverage.mjs:304,309`).
2. **Why it flakes (`51–85 ms` vs `50 ms`):** `packages/kernel/tests/sparse-linear-algebra.test.ts:892` currently computes:
   ```ts
   const guardrailLimitMs = '__stryker__' in globalThis ? 2000 : 50;
   ```
   It accounts for StrykerJS mutant instrumentation (`2000 ms`), but does **NOT** account for V8 coverage instrumentation (`SJCAD_COVERAGE=1`), AND it measures only a **single sample** (`redMs`, `confMs` at lines `883–885` and `909–911`) on shared 2-vCPU GitHub Actions `ubuntu-latest` runners where V8 coverage counters + a single GC/scheduler tick push a `~12 ms` solve intermittently to `51–85 ms`!
3. **What the test actually guards:** The regression being guarded is an accidental fallback to $O(n^3)$ dense SVD on `1,000`-variable redundant/conflicting sketches, which stalls for **`25,000+ ms`** (`> 500×` slower).

### 5.2 Clean, Non-Weakening Specification (`0` Benchmark Weakening)
- **Immutable Benchmarks Untouched:** `benchmarkS06LargeSketch()` in `packages/kernel/tests/bench-perf.ts:301` (`S-06 <= 50 ms` p95) and uninstrumented `npm run verify` (`< 50 ms`) remain **100% unchanged and unweakened**.
- **Exact Hygiene Fix in `packages/kernel/tests/sparse-linear-algebra.test.ts:880-918`:**
  1. Detect V8 coverage instrumentation explicitly without touching uninstrumented runs:
     ```ts
     const isStryker = '__stryker__' in globalThis;
     const isV8Coverage =
       process.env['SJCAD_COVERAGE'] === '1' ||
       (typeof process.env['NODE_V8_COVERAGE'] === 'string' &&
         process.env['NODE_V8_COVERAGE'].length > 0);
     // Uninstrumented verify/desktop stays strictly < 50 ms (matching S-06).
     // Under V8 block-coverage instrumentation on shared 2-vCPU CI runners, 250 ms remains
     // >= 100x faster than the 25,000+ ms O(n^3) dense SVD regression being guarded.
     const guardrailLimitMs = isStryker ? 2000 : isV8Coverage ? 250 : 50;
     ```
  2. Replace the single timed sample on both `(a) redundant1000` and `(b) conflicting1000` with a **median-of-3 warm-sample helper** (after the existing 1 warm-up call):
     ```ts
     const measureMedian3 = (fn: () => SketchSolveResult) => {
       const times: number[] = [];
       let last!: SketchSolveResult;
       for (let i = 0; i < 3; i += 1) {
         const t0 = performance.now();
         last = fn();
         times.push(performance.now() - t0);
       }
       times.sort((a, b) => a - b);
       return { res: last, medianMs: times[1]! };
     };
     ```
  3. Keep every convergence, status (`over_constrained_redundant` / `over_constrained_conflicting`), and conflicting-ID assertion 100% intact.

---

## 6. Workspace Dependency Graph, `Q-01` StrykerJS Shards, `Q-02` Coverage, Risks & Proposed `ADR 025` Outline

### 6.1 Verified Acyclic Workspace Dependency Graph
```text
@sjcad/kernel  (no workspace deps; owns mold_compensation feature + scaleShapeAnisotropic)
   ├── @sjcad/assembly
   ├── @sjcad/interchange  (owns OR-16 material-compensation engine + OR-15 2D/3DP/Die/Plotter/DRO/DST verifiers + certs + coupons)
   │      ├── @sjcad/leather  (unchanged in Wave 13)
   │      ├── @sjcad/cam      (owns OR-15 CNC 3/4/5-axis offline verifier; imports @sjcad/interchange types/STEP checks)
   │      └── @sjcad/horology (unchanged in Wave 13)
   └── @sjcad/app  (owns OR-14 hover-help.ts + /knowledge/{hover-help,virtual-machines,material-compensation}-v1.json + OR-15/16 UI & worker RPCs)
```
**Zero circular dependencies; zero DOM/Three.js/browser-storage imports in all 6 headless packages; `occt-wasm` strictly confined to `packages/kernel/src/adapter/occt-wasm-kernel.ts`; Single-Side Worker Guard 100% preserved.**

### 6.2 `Q-01` StrykerJS Shard Mapping & `Q-02` Coverage Plan *(Note: Shard topology below was superseded by `ADR 025` §3 & `A9` §3.1 — canonical Wave 13 uses `16 -> 19` shards [`interchange-verify-2d`, `interchange-verify-3d-comp`, `cam-verify`] and `+7 interchange + 1 cam = +8` modules [`71 -> 79`])*
- **Existing `v1.1.0` `Q-01` Baseline:** `16` shards across `6` packages, `71` Phase 2A pure-TS modules (`packages/kernel/tests/w11-group-q-tools.test.ts:378,399,407` asserts exact module count `71` and shard count `16`).
- **Wave 13 Additions to Pure-TS StrykerJS (All New Pure-TS Logic Covered, Zero OCCT-WASM Spawns):**
  - **`@sjcad/interchange` (`2 -> 4` shards; `+8` pure-TS modules, excluding `*-catalog-data.ts` declarative leaves):**
    - Existing `interchange-2d` (`14` modules) and `interchange-3d` (`7` -> `8` modules, adding `src/3d/material-compensation.ts`).
    - **New Shard `interchange-verify-2d-3dp`** (`src/verify/laser-2d-verifier.ts`, `src/verify/mesh-3dp-verifier.ts`, `src/verify/virtual-machine-catalog.ts`).
    - **New Shard `interchange-verify-shop`** (`src/verify/die-plotter-dro-dst-verifier.ts`, `src/verify/certificate.ts`, `src/verify/coupon-generator.ts`).
    - Append new pure-TS verifier/compensation test files to `packages/interchange/vitest.stryker.config.ts` `include` list (keeping STEP/B-Rep OCCT tests excluded from Stryker!).
  - **`@sjcad/cam` (`3` shards unchanged; `+1` pure-TS module):**
    - Add `src/verify/cnc-offline-verifier.ts` to `cam-pure` shard (`packages/cam/stryker.config.json` + `.github/workflows/mutation.yml:104`) and its pure-TS unit test to `packages/cam/vitest.stryker.config.ts`.
  - **`@sjcad/kernel` (`3` shards unchanged):**
    - `mold_compensation` edits in `feature-schema.ts`, `document-session.ts`, `document-persistence.ts`, `parameter-bindings.ts`, and `timeline-reorder.ts` are ALREADY covered automatically by `kernel-document` and `kernel-document-schema`!
  - **Synchronized Tooling Updates:** Update `.github/workflows/mutation.yml` (`16 -> 18` shards), `scripts/run-mutation-summary.mjs` (`MUTATION_PACKAGES` interchange shards), and `packages/kernel/tests/w11-group-q-tools.test.ts` (`71 -> 79` Phase 2A pure-TS modules, `16 -> 18` shards). Enforce **`>= 55%` per-file mutation kill rate** on all `8` new pure-TS modules so `@sjcad/interchange` (`39.36% >= 36%`) and `@sjcad/cam` (`25.35% >= 25%`) stay comfortably above their locked break floors!
- **`Q-02` V8 Coverage Plan (`scripts/run-coverage.mjs`):**
  - Keep all locked `COVERAGE_FLOORS` (`>= 87%` headless lines, `>= 90%` interchange, `>= 91%` cam, `>= 84%` kernel, `>= 93%` `@sjcad/app` Tier-A) unweakened.
  - Every new module in `@sjcad/kernel`, `@sjcad/interchange`, and `@sjcad/cam` targets **`>= 92%` line coverage** (including all adversarial tamper-detection & validation error branches).
  - Pure controller/logic unit tests in `packages/app/tests/hover-help-coverage.test.ts` and `packages/app/tests/w13-or15-or16-ui.test.ts` protect `@sjcad/app` Tier-A (`state.ts`, `m34c-drafts.ts`, `shop-calibration-store.ts`).

### 6.3 Golden Verification Strategy
- **Exact Analytical Checks (`OR-16`):**
  - Reciprocal identity $S \cdot (1 + \delta) === 1$ to `<= 1e-12` across all `60` catalog presets, `-13.5%` porcelain (`1.15606936×`), `+1.10%` pure bismuth (`0.98911968×`), and 3-stage mixed shrink+expand chains.
  - `50.000000 mm` reference cube scaled with `C83600` (`1.0156×` -> `50.780000 mm`, volume `130,942.063192 mm³`) and `hydrocal-fgr95` (`0.99850225×` -> `49.925112 mm`): Mode B B-Rep & Mode A STEP error `<= 1e-6 mm`; Mode A binary STL & 3MF error `<= 1e-4 mm`; Mode A SVG/DXF error `<= 1e-4 mm`.
  - Double-Compensation Guard: active `mold_compensation` (`1.0156×`) exported with Mode A `C83600` requested -> output strictly `50.780000 mm` (`1.0156×`, NOT `51.572168 mm` = $1.0156^2$), `doubleCompensationBlocked === true`, `P-13 = 0` WASM leaks across all operations.
- **Exact Adversarial & Round-Trip Checks (`OR-15`):**
  - Clean `PASS` round-trips for all `10` machine classes (`Laser SVG/DXF`, `CNC 3/4/5-axis G-code + STEP`, `DLP/FDM/SLS STL & 3MF`, `Clicker Die DXF`, `Knife Plotter HPGL`, `Bridgeport DRO`, `Tajima .DST`) with `K-08` byte-identical SHA-256 certificates (`2×` consecutive runs identical).
  - Full `20/20` Adversarial Tamper-Detection Negative-Control Matrix (§3.6) deterministically producing `FAIL`.
- **100% Hover-Help Gate (`OR-14`):**
  - Static Vitest coverage `100%` (`0` undocumented controls, `0` orphaned catalog keys); Playwright live-DOM sweep across all `9` ribbon tabs & every panel/drawer/PropertyManager (including Studio Drawer `params` tab) `100%`; Layer 2 Script `16` (`6/6 PASS`, `6/6 PROVED_FAIL`) + atomic header re-baseline of `01`–`15` (`75/75 PASS`).

### 6.4 Risks, Unknowns & Proposed `ADR 025` Outline for `@adams` *(Note: Pre-ADR draft track/shard hints below are superseded by canonical `ADR 025` §5 & `WAVE-13-MANIFEST.md` — builders MUST follow `WAVE-13-MANIFEST.md` and `track-*.md` exclusively!)*
- **Key Risks & Mitigations:**
  1. **`P-18` Headroom (`5,232 B` at `v1.1.0`):** *Mitigation:* Mandatory Stage 0 reclamation (`A9`, target `<= 478,000 B`) + `+0 B` JS externalization of all 3 Wave 13 JSON catalogs (`hover-help-v1.json`, `virtual-machines-v1.json`, `material-compensation-v1.json`) + `copyTable` literal folding via `knowledge-pack-vite-plugin.ts`.
  2. **`Unverified — needs spike` Anisotropic B-Rep (`occt.transformWithHistory`):** *Mitigation:* Mandatory 5-line Track A Step 0 spike before implementing `scaleShapeAnisotropic`; clean zero-WASM-churn fallback preserves exact anisotropic Mode A `STL`/`3MF`/`SVG`/`DXF` and rejects anisotropic B-Rep cleanly with zero silent averaging.
  3. **Layer 2 `01`–`15` Header Pixel Shift (`0.59%–0.92% > 0.50%`):** *Mitigation:* Mouse-click `:focus-visible` modality guard eliminates phantom popups; scoped atomic golden re-baseline in Phase 13B verified to have `0.0000%` diff for `y > 110 px`.
  4. **StrykerJS `@sjcad/cam` (`25.35%` vs `25%` floor):** *Mitigation:* New `cnc-offline-verifier.ts` must hit `>= 60%` mutation kill rate in `cam-pure` so `@sjcad/cam` rises safely above `25%`.
- **Disjoint Wave 13 Track Architecture Hints for `@adams` (`ADR 025`):**
  - **Stage 0 (`W13-STAGE0-P18-RECLAMATION`, `chore/wave-13-seam-prep`):** `P-18` reclamation levers from `@hamilton`'s `A9` + `knowledge-pack-vite-plugin.ts` stubs for `virtual-machines-v1.json` & `material-compensation-v1.json` + `INBOX` `sparse-linear-algebra.test.ts:917` V8-coverage timing hygiene.
  - **Phase 13A (3 Pairwise-Disjoint Parallel Tracks off post-Stage-0 `main`, `A ∩ B = A ∩ C = B ∩ C = ∅`):**
    - *Track A (`W13-KERNEL-MOLD-COMP`, `packages/kernel/**`):* Step 0 `transformWithHistory` spike, `scaleShapeAnisotropic`, `mold_compensation` feature (`feature-schema`, `timeline-reorder`, `document-session`, `parameter-bindings`, `document-persistence`), `activeMoldCompensation` lineage, `E-04`/`F-07`/`F-08`/`P-13` tests.
    - *Track B (`W13-INTERCHANGE-COMP-AND-VM`, `packages/interchange/**` + `packages/app/public/knowledge/{material-compensation,virtual-machines}-v1.json`):* `OR-16` 9-family catalog + bidirectional advisor + Mode A export extensions (`stl`, `threemf`, `step-roundtrip`, `svg`, `dxf`, `setup-sheet`) + Double-Compensation Guard; `OR-15` 2D/3DP/Die/Plotter/DRO/DST verifiers + SHA-256 certificate + 1:1 printable overlay + 1-click coupons + adversarial tamper tests + `@sjcad/interchange` Stryker config.
    - *Track C (`W13-CAM-VM-AND-HOVER-CATALOG`, `packages/cam/**` + `packages/app/public/knowledge/hover-help-v1.json` + `packages/app/src/ui/hover-help.ts` + `packages/app/tests/hover-help-coverage.test.ts` [unit portion]):* `OR-15` `cnc-offline-verifier.ts` + adversarial CNC tamper tests + `@sjcad/cam` Stryker config; `OR-14` standalone `hover-help.ts` controller + complete `hover-help-v1.json` catalog. *(Note: Track C does NOT edit `ribbon.ts`, `main.ts`, `styles.css`, or shared barrels — keeping `A ∩ B ∩ C = ∅`!)*
  - **Phase 13B (`W13-APP-INTEGRATION`, `feat/wave-13-track-d`, off post-13A `main`):** Unified root barrels (`interchange/src/index.ts`, `cam/src/index.ts`, `kernel/src/index.ts`), `.github/workflows/mutation.yml` + `scripts/run-mutation-summary.mjs` (`16 -> 19` shards per `ADR 025`) + `w11-group-q-tools.test.ts`, `cad.worker.ts` + `protocol.ts` + `cad-client.ts`, `shop-calibration-store.ts` (`materials.compensationOverrides`), `ribbon.ts` (`hover-help-toggle-btn`, `Verify Machine`, `Mold Comp`), `main.ts`, `styles.css`, `offline-verifier-panel.ts`, `property-manager-m34c.ts` (`mold_compensation`), `studio-drawer.ts` (Mode A advisor + Double-Compensation Guard banner), `hover-help-coverage.test.ts` full 100% static audit, `hover-help.spec.ts` live DOM sweep, `w13-vm-verifier-and-shrink.spec.ts`, Layer 2 atomic `01`–`15` header re-baseline + Script `16`.
  - **Stage Close (`chore/wave-13-close` -> tag `v1.2.0`):** Uncontended desktop `npm run verify`, `Q-02`, `18`-shard `Q-01`, 3-OS `E-02`, Layer 2 `01`–`16` (`75/75 PASS`), `npm run bench -- --check-regression` vs `v1.1.0`, uniform `1.1.0 -> 1.2.0` bump, Dual `@jay` + `@hamilton` Brief `H9` Sign-Off, and annotated tag `v1.2.0`.
- **Proposed `ADR 025` Sections for `@adams`:**
  1. Context (`v1.1.0` `ce248c2` baseline, `5,232 B` `P-18` wall, `OR-14`/`OR-15`/`OR-16`/`INBOX` scope)
  2. Decision 1: Mandatory Stage 0 `P-18` Reclamation (`A9` hard cap ladder) & Zero-JS `/knowledge/*.json` Pack Expansion
  3. Decision 2: `OR-14` Delegated Universal Hover-Help, WCAG 2.1 Modality Gate, Atomic Layer 2 `01`–`15` Header Re-Baseline + Script `16`, and 100% Coverage CI Gate
  4. Decision 3: `OR-15` Acyclic Multi-Package Virtual Machine Verifier (`@sjcad/interchange` + `@sjcad/cam`), Independent Re-Parsers, Deterministic SHA-256 Certificates, Coupons & Adversarial Negative-Control Gate
  5. Decision 4: `OR-16` Bidirectional Shrink/Expansion Engine, Dual Mode A + Mode B (`mold_compensation` + Track A `transformWithHistory` spike), Double-Compensation Guard & `ShopCalibrationProfileV1` Extension
  6. Decision 5: `INBOX` `sparse-linear-algebra.test.ts:917` Non-Weakening V8-Coverage Hygiene & `Q-01` `16 -> 18` Shard Expansion
  7. Decision 6: Disjoint Wave 13 Track Matrix & Mandatory Dual `@jay` + `@hamilton` Brief `H9` Build-Gate Sign-Off.
