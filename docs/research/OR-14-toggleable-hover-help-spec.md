# OR-14 — Toggleable Universal Hover-Help System Specification

- **Status:** `OWNER-LOCKED` (`2026-11-28`, Side-Track Intake -> queued for Wave 10 Planning / `ADR 020`)
- **Owner Requirement ID:** `OR-14` (`docs/architecture/OWNER-INPUTS.md` §7)
- **Target Packages:** `@sjcad/app` only (strictly 0 DOM/UI changes in the 6 headless domain packages; preserves ADR `012` boundaries)
- **Bundle & Offline Constraints:** Immutable `P-18 <= 500,000 B` Brotli App JS across strictly `3` `.js` assets (`483,325 B` post-Wave 9 -> `16,675 B` reserve); `E-01` 100% offline PWA precache (`dist/sw.js < 5,000 B`).

---

## 1. Product Requirement (`OWNER`, 2026-11-28)

SJ Cad must include a **first-class, toggleable Hover-Help ("Tool Tips / What's This?") system** that can be switched **ON** and **OFF** at any time:

1. **Universal 100% Control Coverage:** When **ON**, hovering (or keyboard-focusing) over **every interactive control** in SJ Cad — every button, ribbon tab, menu selection, drawing/modeling tool, constraint button, PropertyManager field/dropdown/checkbox/picker, setup & Shop Calibration control, customization/preferences control, FeatureManager tree action, timeline/rollback control, view cube face, and viewport display control — explains clearly what that control does.
2. **Rich Floating Hover Card:** Displays the control's title, domain/category badge, plain-English description, keyboard shortcut (when applicable), and a concise practical workflow or shop-safety tip.
3. **Always-Accessible Persistent Toggle (Default `ON`):**
   - Toggle button mounted in the top header quick-tools bar (`header-quick-tools` in `packages/app/src/ui/ribbon.ts`), visually distinct between `ON` and `OFF` (`aria-pressed="true|false"`), plus keyboard shortcut **`F1`** (and `Shift+?` when focus is not inside an editable text/number input).
   - Defaults to **`ON`** for new sessions and persists the user's choice across sessions in `localStorage` (`sjcad:hover-help-enabled:v1`).
   - When switched **`OFF`**, hovering suppresses the floating Hover-Help Card cleanly (zero clutter for veteran operators).
4. **Strict 100% Automated Coverage CI Gate:** Both static (`Vitest`) and rendered live-DOM (`Playwright`) tests MUST fail CI if any current or newly added interactive control lacks a registered, non-empty help entry.

---

## 2. Zero-Bloat Architecture (`P-18` & `E-01` Safe)

Post-Wave 9 (`v1.0.0-rc.1`), App JS stands at **`483,325 B`** Brotli (`16,675 B` below the immutable `500,000 B` `P-18` ceiling across strictly `3` `.js` assets). Inlining prose for 400+ controls directly into TypeScript would consume `8–15 KB` of Brotli JS unnecessarily. Instead, `OR-14` uses a **split Static-Catalog + Tiny Delegated Engine** design:

| Component | Location | `P-18` App JS Cost | Offline (`E-01`) |
| :--- | :--- | :--- | :--- |
| **Help Catalog Asset (`HelpCatalogV1`)** | `packages/app/public/help-catalog.json` | **`0 B` JS** (`.json` asset, not in `dist/assets/*.js`; `3` `.js` assets preserved) | Precached via `CORE_PRECACHE_URLS` in `packages/app/pwa-sw-plugin.ts` (`'/help-catalog.json'`) |
| **Delegated Hover-Help Controller** | `packages/app/src/ui/hover-help.ts` | **`<= 2,500 B` Brotli JS** target | Bundled in main app entry |
| **Header Toggle Button + Wiring** | `packages/app/src/ui/ribbon.ts`, `packages/app/src/main.ts` | **`<= 400 B` Brotli JS** | Bundled in main app entry |
| **Hover Card Styles** | `packages/app/src/styles.css` | **`0 B` JS** (`.css` asset) | Precached automatically via `.css` rule |

### 2.1 Runtime Engine (`packages/app/src/ui/hover-help.ts`)
- **Single Event-Delegated Controller:** Attaches one set of listeners (`pointerover`, `pointerout`, `pointerdown`, `focusin`, `focusout`, `keydown`, `scroll`) on `document.body` / `window` with clean `dispose()` teardown (`P-13 = 0` leaks, `P-17 = 0` long tasks, zero per-button listeners).
- **Lazy Catalog Fetch + In-Memory Cache:**
  - When enabled (`ON` by default), initiates a single non-blocking `fetch('/help-catalog.json')` after mount and caches the parsed `HelpCatalogV1` map in memory.
  - When persisted as `OFF`, skips fetching until the user toggles Hover-Help `ON`.
  - If fetch fails transiently, fails silently with zero uncaught errors and retries cleanly on the next toggle/hover.
- **Native `title` Non-Stacking Rule:**
  - Controls covered by `OR-14` MUST NOT trigger overlapping browser-native tooltips while Hover-Help is active, and MUST NOT show stray native tooltips when Hover-Help is toggled `OFF`.
  - During `hover-help.ts` activation (or via `createEl` convention in `packages/app/src/ui/dom.ts`), interactive controls use `data-help-id` (or `data-testid`) + `aria-label` instead of raw `title`, or the controller temporarily stashes/removes `title` into `data-native-title` on covered elements so browser tooltips never double-stack.

---

## 3. Catalog Schema (`HelpCatalogV1`) & Dynamic-Control Binding

`packages/app/public/help-catalog.json` uses a deterministic, sorted JSON schema validated by CI:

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
  readonly title: string;          // Short control name (2-50 chars)
  readonly category: HelpCategory; // Domain badge
  readonly summary: string;        // Plain-English explanation (>= 15 chars, 1-2 sentences)
  readonly shortcut?: string;      // Optional keyboard shortcut (e.g., "Ctrl+Z", "F1", "Enter")
  readonly tip?: string;           // Optional workflow prerequisite, unit note, or shop-safety cue
}

export interface HelpCatalogV1 {
  readonly schemaVersion: 1;
  readonly entries: Readonly<Record<string, HelpEntry>>;  // Exact match on data-help-id or data-testid
  readonly prefixes: Readonly<Record<string, HelpEntry>>; // Prefix match for dynamic per-row IDs
}
```

### 3.1 Element-to-Help Resolution Precedence
Given a hovered/focused target `el`, walk up via `el.closest(...)` to the nearest interactive control (`button, select, input, textarea, [role="tab"], [role="menuitem"], [role="switch"], [data-help-id]`) and resolve in deterministic order:
1. **Explicit `data-help-id`:** Exact lookup in `catalog.entries[helpId]` (preferred for dynamically rendered rows sharing one semantic action, e.g., `data-help-id="tree-suppress"` on `tree-suppress-<featureId>`).
2. **Exact `data-testid`:** Lookup in `catalog.entries[testId]` (maps all ~389+ existing `testId`-tagged controls in `packages/app/src/` with zero DOM attribute bloat).
3. **Longest Prefix Match:** Longest matching key in `catalog.prefixes` against `data-testid` (safety net for parameterized IDs such as `ribbon-tab-*`, `tree-eye-*`, `asm-vis-*`, `mach-mate-suppress-*`, `timeline-rollback-target-*`, `param-del-*`, `config-row-*`).

---

## 4. Complete UI Surface Coverage Matrix (100% Scope)

Every interactive control across **all 12 UI surfaces** (currently spanning 19 source files in `packages/app/src/`, plus all new Wave 10+ UI panels such as Configurations / Design Tables) MUST be covered:

| # | UI Surface | Primary Source Files (`packages/app/src/`) | Controls Covered |
| :-: | :--- | :--- | :--- |
| 1 | **Header & Workspace Bar** | `ui/ribbon.ts`, `main.ts` | `New`, `Open`, `Save`, `Shop Output Folder`, `Profile` (`horology`/`machining`/`leather`), `Units` (`mm`/`µm`/`in`), `Undo`, `Redo`, `Quick Export STEP`, **Hover-Help Toggle (`?`)**, `Autosave / Status` badges, Alert Banner dismiss |
| 2 | **9-Tab Workbench Ribbon** | `ui/ribbon.ts` | All 9 tabs (`SOLID`, `SKETCH`, `LEATHER`, `ASSEMBLY`, `MACHINERY`, `HOROLOGY`, `CAM`, `INSPECT`, `EXPORT`) + every ribbon tool button, mode toggle, and dropdown across every tab |
| 3 | **2D Sketcher & Advanced Popover** | `sketch/sketch-overlay.ts`, `ui/sketch-advanced-popover.ts`, `ui/ribbon.ts` | Line, Rectangle, Circle, Arc, Point, Construction toggle, Smart Dimension, all geometric constraints, Normal-To, Finish/Cancel Sketch, Spline/Slot/Sketch Fillet/Offset/Mirror/Pattern controls |
| 4 | **PropertyManagers (3D Modeling)** | `ui/property-manager.ts`, `ui/property-manager-construct.ts`, `ui/property-manager-m34c.ts` | Every numeric input, direction/end-condition selector, face/edge/axis picker slot, clear-selection button, symmetric/cut/draft checkboxes, Confirm (`Enter`), Cancel (`Escape`) |
| 5 | **Studio Drawer (Params, Unroll, Leather, 2D Export)** | `ui/studio-drawer.ts` | Parameter table (add/edit/delete/expressions), Surface Unroll/Flatten & strain controls, Leathercraft builders (Belts `OR-09`, Wallets/Straps `OR-12`, Hides `OR-13`, Laminated `OR-06`, Nesting), 2D Export (SVG/DXF/HPGL, kerf `OR-07`, tiled pass-through `OR-10`, clicker-die `OR-02`/`OR-11`, casting shrink `OR-03`, Bridgeport DRO `OR-04`) |
| 6 | **Assembly Panel** | `ui/assembly-panel.ts` | Insert/instantiate parts, subassembly expand/collapse, instance visibility/suppression, material assignment, BOM table & export, interference check |
| 7 | **Machinery, Mates & Sheet Metal Panel** | `ui/machinery-panel.ts` | 3D Mate types/suppression/solver actions, Sheet-Metal bend/flange/K-factor/flat-pattern controls, HLR 2D drawing projection controls |
| 8 | **Horology Panel** | `ui/horology-panel.ts` | NIHS/involute watch gear & pinion generators, barrel/escapement/jewel seat tools, ISO 286 limits/fits, tolerance stack-up, kinematic motion/collision controls |
| 9 | **CAM & Post-Processor Panel** | `ui/cam-panel.ts` | Tool library selector, stock setup, WCS/datum, 2.5D/3/4/5-axis strategies, stepover/stepdown/feeds/speeds, simulation playback, G-code post-processor selection & export |
| 10 | **Surface Analysis Panel** | `ui/surface-analysis-panel.ts` | Zebra stripes, Gaussian/Mean curvature combs, draft-angle casting check, NURBS diagnostic toggles |
| 11 | **Setup, Shop Calibration & Customization** | `ui/calibration-panel.ts`, `ui/panel-helpers.ts`, + Wave 10 Configurations/Preferences UI | `ShopCalibrationProfileV1` machine envelopes, measured laser kerf, casting alloy shrink, leather stretch, sheet-metal K-factor (Test 5), CNC safety limits (Test 6), save/import/export/reset calibration, and all future Customization, Settings, and Configuration / Design Table controls |
| 12 | **Feature Tree, Timeline & Viewport** | `ui/feature-tree.ts`, `ui/timeline.ts`, `ui/view-cube.ts`, `ui/viewport-controls.ts` | Feature tree selection/visibility/edit/suppress/delete, Timeline rollback bar & target slots, View Cube orientation faces (`Front`/`Top`/`Right`/`Iso`/etc.), Fit View, Shaded with Edges, Wireframe |

---

## 5. UX Ergonomics, Accessibility & Visual-Gate Compatibility

1. **Floating Card Anatomy (`data-testid="hover-help-card"`):**
   - Header row: bold **Title** + compact **Category pill** + right-aligned **Shortcut badge** (only when `shortcut` is defined).
   - Body: readable plain-English **Summary** (`max-width: 300px`, high-contrast dark surface matching `packages/app/src/styles.css` tokens, `z-index` above drawers/popovers).
   - Footer (optional): subtle accented **Tip** row (e.g., *"Tip: Use 0 mm kerf for steel-rule clicker-die DXF."*).
2. **Hover Timing & Scrubbing:**
   - **Cold open delay:** `220 ms` after `pointerover` (prevents flicker when crossing buttons en route to the 3D viewport).
   - **Warm scrub delay:** `40 ms` when moving directly from one documented control to another within `500 ms` of the previous card closing (makes exploring a ribbon tab feel effortless and instantaneous).
   - **Instant dismiss (`0 ms`):** On `pointerdown`, `click`, `Escape`, scroll, or pointer leaving the control (and when toggled `OFF`).
   - **Non-blocking:** Card sets `pointer-events: none` so it can never intercept clicks, drags, or 3D viewport orbits.
3. **Viewport Clamping:**
   - Computes target `getBoundingClientRect()` and places card cleanly below (or above if near bottom edge), clamped horizontally with `8 px` viewport margins so cards on the top header, far-right quick tools, or bottom timeline never clip off-screen.
4. **Toggle Control & Shortcut:**
   - Header button `data-testid="hover-help-toggle-btn"` in `header-quick-tools` (`packages/app/src/ui/ribbon.ts`) displaying a clear `?` / `Help` indicator with active styling when `ON`, `aria-pressed="true|false"`, and its own entry in `help-catalog.json` explaining how to toggle Hover-Help ON/OFF (`F1`).
   - Keyboard toggle: `F1` (calls `event.preventDefault()` to avoid browser help tab) and `Shift+?` when `document.activeElement` is not an `INPUT`/`TEXTAREA`/`SELECT`/`contentEditable`.
5. **Accessibility (`WCAG 2.1` Hover/Focus):**
   - Triggered on keyboard `focusin` as well as pointer hover (`role="tooltip"`, `aria-describedby` linked while visible, `Escape` dismisses without moving focus).
6. **Layer 2 Hands-On Compatibility (`01`–`13`):**
   - Because `220 ms` hover delay + `0 ms` click-dismiss keeps normal click steps clean, existing Layer 2 scripts will only reflect the new compact `?` toggle button in the top header (handled via a single atomic golden re-baseline in the Wave 10 UI track, plus a new Layer 2 hands-on verification step proving the floating Hover-Help card renders crisply on hover and disappears cleanly when toggled `OFF`).

---

## 6. Mandatory Verification & Dual Sign-Off Gates

No slice implementing `OR-14` (nor any future UI PR once `OR-14` lands) is complete without passing **all four** checks:

1. **Vitest Static Catalog & Coverage Audit (`packages/app/tests/hover-help-coverage.test.ts`):**
   - Validates `help-catalog.json` structure (`schemaVersion === 1`), non-empty `title`/`category`/`summary` (`>= 15` chars), zero placeholder tokens (`TODO`, `TBD`, `FIXME`, `Lorem`).
   - Scans interactive UI sources in `packages/app/src/` and asserts **100% static control coverage** (zero undocumented `testId`/`helpId` controls, zero orphaned catalog entries).
   - Unit-tests toggle state default (`ON`), `localStorage` persistence (`ON`/`OFF`), `F1`/`Escape` handling, prefix fallback resolution, viewport clamping math, and clean `dispose()` teardown.
2. **Playwright Live DOM Sweep & E2E (`packages/app/e2e/hover-help.spec.ts`):**
   - Walks **every** ribbon tab (`SOLID` -> `EXPORT`) and opens **every** panel, drawer tab, popover, and PropertyManager state; queries every rendered interactive element (`button, select, input, textarea, [role="tab"], [role="menuitem"], [role="switch"]`) and asserts **100% resolve to a valid help catalog entry** (hard CI failure on any missing control!).
   - Verifies live pointer hover displays `hover-help-card` within viewport bounds with non-empty title + summary, `pointer-events: none`, and zero double-stacked native tooltips.
   - Verifies clicking `hover-help-toggle-btn` (and pressing `F1`) switches Hover-Help `OFF`, suppresses cards on hover, persists `OFF` across full page reload, and toggles cleanly back `ON`.
   - Asserts `0` console errors, `0` uncaught page errors, `0` WebGL errors.
3. **`@jay` Independent QA Gate (ADR `009`/`011`/`012`/`013`):**
   - `npm run verify` green (`typecheck`, `lint` 0 warnings, `Vitest`, Vite build, `P-18 <= 500,000 B` across `3` `.js` assets, `dist/sw.js < 5,000 B`, Playwright E2E), `E-01` offline test confirming `/help-catalog.json` loads offline from SW precache, and Layer 2 hands-on visual check.
4. **`@hamilton` Pillar 3 Technical & Shop-Accuracy Gate:**
   - Audits `P-18` delta (`hover-help.ts` `<= 2.5 KB` Brotli JS; `help-catalog.json` `0 B` JS) and verifies every technical tooltip across leather, horology, machining, calibration, export, and CAM accurately reflects canonical kernel units (`mm` / `µm` / `in`), kerf rules (`0 mm` clicker die vs measured laser kerf), casting shrink, Bridgeport DRO datum origin, and CNC safety limits (`METROLOGY & CONVERSION CERTIFIED PASS`).

---

## 7. Wave 10 Planning Integration Guidance (`@franklin` / `@hamilton` / `@adams`)

- **Recommended Placement:** Schedule `OR-14` in **Wave 10** alongside the Wave 10 UI track (so the new Configurations / Design Tables UI `G-11` #1 / `OR-05` ships with `OR-14` help entries from day one rather than needing a retrofit).
- **Disjoint Ownership Hint (ADR `012`):** `packages/app/public/help-catalog.json`, `packages/app/src/ui/hover-help.ts`, `packages/app/tests/hover-help-coverage.test.ts`, and `packages/app/e2e/hover-help.spec.ts` can be authored cleanly in a dedicated UI/UX track (or Phase 10B UI integration track) with tiny targeted wiring in `packages/app/src/ui/ribbon.ts`, `packages/app/src/main.ts`, `packages/app/src/styles.css`, and `packages/app/pwa-sw-plugin.ts`.
