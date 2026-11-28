# R12 — Wave 9 Architecture Research: First-Class Ribbon Workbench UX, Active Document B-Rep CAM Wiring, Progressive File System Access & Hardened PWA Distribution, and `v1.0.0-rc.1` Release Docs

- **Author:** Benjamin Franklin (`@franklin-researcher`, SJ Cad Principal CAD/CAM Researcher)
- **Status:** Wave 9 Planning Research Specification (Authoritative Input to Hamilton `A5` Bundle/Metrology Cross-Check & Adams `ADR 019` / `WAVE-9-MANIFEST.md`)
- **Branch / Base:** `docs/plan-wave-9` (off clean `main` `3bfa14d` — Milestones `M0`–`M7` `100%` complete green, `97/112` scorecard `97/97 PASS`, `58/58` Layer 2 `01`–`12`, `P-18 = 495,883 B / 500,000 B` across strictly `3` `.js` assets, `4,620,162 B / 5,000,000 B` WASM)
- **Aligned With:** `docs/architecture/NORTH-STAR.md` *(100% immutable)*, `docs/architecture/OWNER-INPUTS.md` (§1 vertical priority: `#1 Leather`, `#2 Industrial Machinery`, `#3 Horology`; §2–§8), `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md`, `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md`, `docs/prompts/INBOX.md`, ADRs `008`, `009`, `011`, `012`, `013`, `014`, `018`
- **Owner Wave 9 Locks (Board `#9`):**
  1. `P-18` stays **strictly immutable** (`<= 500,000 B` total app JS across `3` `.js` assets; `<= 5,000,000 B` WASM; zero weakening of `scripts/check-bundle-size.mjs`). Headroom (`20–40 KB`) is reclaimed first via Hamilton Levers P1–P3 in Stage 0 Seam Prep.
  2. Promote all flagship verticals to first-class top-level Ribbon Workbench tabs, remove all internal `M*` labels and off-screen `left: 1120–1320px` overflow strips, and execute an atomic Layer 2 golden re-baseline.
  3. Wire active document B-Rep geometry into CAM `3d-parallel` and `5-axis-swarf` with explicit labeled demo fallback when the document is empty or has no swarf-eligible ruled face.
  4. Ship progressive File System Access (FSA) API + drag-and-drop open + hardened PWA manifest (`192×192` / `512×512` PNG + `file_handlers`) + zero-dependency `scripts/serve-dist.mjs` (`npm run start`) COOP/COEP local server + `v1.0.0-rc.1` user docs.

---

## 1. Executive Recommendation

1. **First-Class 9-Tab Ribbon Workbench (`SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`):**
   - Widen `RibbonTab` (`packages/app/src/ui/state.ts:160`) from `4` tabs to `9` first-class workbench tabs in owner-priority / workflow order: **`SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`**.
   - Delete all 4 off-screen absolute-positioned overflow strips inside `ribbon-panel-inspect` (`.ribbon-group-inspect-overflow` `left: 1320px`, `.ribbon-group-machinery-overflow` `left: 1120px; top: 96px`, `.ribbon-group-horology-overflow` `left: 1120px; top: 184px`, `.ribbon-group-cam-overflow` `left: 1120px; top: 280px` in `packages/app/src/styles.css:3238–3571`) and remove `.ribbon-group-sketch-overflow { margin-left: 340px; }` (`styles.css:3235–3237`) so 2D Spline & G2 tools sit inline inside `SKETCH`.
   - Scrub every internal milestone tag (`(M3.4c)`, `SURFACE & M5.1`, `(M4)`, `(M4.1)`, `(M5.1)`, `(M5.2/M5.3)`, `(M6.1/M6.2)`, `(M7.1–M7.3)`, `(M7.2)`) from user-visible ribbon titles, tooltips, and panel labels (`ribbon.ts:570–1122`, `cam-panel.ts:52–53`).
   - **Zero-Breakage `data-testid` Strategy:** Keep every existing panel-launch `data-testid` (`open-assembly-panel-btn`, `open-machinery-panel-btn`, `open-horology-panel-btn`, `open-cam-panel-btn`, `inspect-open-params-btn`, `inspect-open-unroll-btn`, `inspect-open-leather-btn`, `inspect-open-export2d-btn`) intact inside its newly promoted visible tab panel, and make clicking a dedicated vertical tab (`LEATHER`, `ASSEMBLY`, `MACHINERY`, `HOROLOGY`, `CAM`) both activate that ribbon strip AND auto-open the corresponding workbench panel if closed (with explicit close/reopen button right in the strip). This gives instant 1-click daily-shop access while minimizing test churn to clean tab-navigation updates (`~10` lines across `e2e/` + `handson/scripts/`) plus an atomic Layer 2 golden re-baseline (`docs/handson/goldens/01..12` + new `13` if added).

2. **Shared Leak-Free Active Document B-Rep Extractor for CAM (`withActiveDocumentSolidShape`):**
   - Replace the hardcoded `k.createBox(...)` in `3d-parallel` (`cad.worker.ts:4976–4994`) and hardcoded tilted cone in `5-axis-swarf` (`cad.worker.ts:5024–5053`) with a single shared `withActiveDocumentSolidShape(fn)` helper inside `cad.worker.ts` (consolidating the duplicate `exportStep` -> `importStep` pattern already at lines `1727` and `3323`, saving worker JS bytes under Hamilton Lever P2).
   - **`3d-parallel`:** Evaluates the active visible solid(s) into `createHybridSurfaceModelFromBRep(k, shapeId, { linearDeflectionMm: 0.1 })`, derives `targetSurfaceFn` from the actual hybrid surface model mesh (instead of a flat box plane), honors the user's `stepoverMm` without silent `Math.max(1.5, ...)` clamping, and falls back to a clearly labeled demo block (`geometrySource: 'demo-fallback'`) ONLY when the document contains zero visible solids.
   - **`5-axis-swarf`:** Scans the active document solid's faces for swarf-eligible ruled flank faces (`cone`, `cylinder`, ruled `bspline` with straightness `<= 0.02 mm`, or drafted non-horizontal planar walls `0.02 < |nz| < 0.98`), runs `generate5AxisSwarfToolpath(k, shapeId, faceIndices, ...)` directly on the user's solid, and falls back to the labeled tilted-cone demo (`geometrySource: 'demo-fallback'` + explicit user warning banner) ONLY when the document has zero visible solids or zero ruled/drafted flank faces (e.g., an undrafted starter box). Guarantees `P-13 = 0` (`finally { k.releaseShape(tempShapeId); }`) and `P-17 = 0`.

3. **Progressive File System Access (FSA) API + Hardened PWA + Zero-Dep Local Server (`npm run start`):**
   - Add a lean (`~1.2 KB` Brotli) `packages/app/src/persistence/file-io.ts` module wrapping Chromium's native `showOpenFilePicker`, `showSaveFilePicker` (in-place `Ctrl+S` overwrite with remembered `FileSystemFileHandle`), `showDirectoryPicker` ("Shop Output Folder" target for SVG/DXF/STEP/STL/3MF/NC/Setup exports with permission re-check), and viewport drag-and-drop `.sjcad.json` open — with 100% transparent fallback to existing `<input type="file">` and `<a download>` Blob paths on Firefox/Safari/Playwright headless.
   - Upgrade `packages/app/public/` with deterministic `192×192` and `512×512` PNG icons (rasterized from `icon.svg`) plus `file_handlers` (`.sjcad.json`) in `manifest.json` (`pwa-sw-plugin.ts` automatically precaches `.png` by adding `'.png'` to `PRECACHE_EXTENSIONS`).
   - Ship a zero-dependency Node built-in static server `scripts/serve-dist.mjs` wired as root `"start": "node scripts/serve-dist.mjs"` (`127.0.0.1:4173` default, `--port`, `--host`, `--open`, exact `COOP: same-origin` + `COEP: require-corp` + `application/wasm` MIME + immutable asset caching + graceful `SIGINT`/`SIGTERM` shutdown).

4. **`v1.0.0-rc.1` User Documentation & Honest License Handling:**
   - Verified via live repository scan: **zero `LICENSE*` files and zero `"license"` fields** exist anywhere in root `package.json` or `packages/*/package.json`. **Do NOT invent or assume MIT/Apache/GPL!** Wave 9 release docs (`README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`) MUST state `"License: All rights reserved (unlicensed until owner selects an SPDX license)"` (or link a `TODO-OWNER` note) and bump all 8 workspace `package.json` files uniformly from `"0.0.1"` to `"1.0.0-rc.1"`.

---

## 2. Candidate Evaluation Matrix

### 2.1 Ribbon Workbench Promotion Strategy (`packages/app/src/ui/ribbon.ts`, `styles.css`)

| Candidate | Discoverability (Daily Shop UX) | `P-18` Brotli Cost | Test & Layer 2 Churn | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **9 First-Class Tabs (`SOLID \| SKETCH \| LEATHER \| ASSEMBLY \| MACHINERY \| HOROLOGY \| CAM \| INSPECT \| EXPORT`), preserving existing panel-button `data-testid`s + auto-open panel on dedicated vertical tab click** | **Instant 1-click** for every vertical (`Leather` promoted right after `Sketch` matching `OWNER-INPUTS.md §1` #1 rank); zero hidden overflow strips | **`~+0.4–0.7 KB` net** (reuses existing button instances & deletes ~90 lines of overflow CSS!) | Minimal (`~10` lines in `w5..w8` E2E/handson + atomic Layer 2 golden re-baseline) | **RECOMMENDED** |
| Keep 4 tabs and cram Assembly/Machinery/Horology/CAM into a single `INSPECT` dropdown menu | Still 2 clicks + hides flagship verticals behind generic `INSPECT` | `~+0.3 KB` | Medium (breaks existing button locators) | **Rejected** (poor daily-shop discoverability) |
| Replace all 5 floating drawers with docked full-width ribbon mega-panels | Good visibility, but shrinks 3D canvas height on `1280×720` | `+6–10 KB` rewrite | Breaks all `studio-drawer`/`mach-panel`/`horo-panel`/`cam-panel` tests | **Rejected** (violates `P-18` and viewport ergonomics) |

### 2.2 Active Document B-Rep Extraction in `cad.worker.ts` (for `3d-parallel` & `5-axis-swarf`)

| Candidate | `P-13 = 0` Handle Safety | Multi-Body Support | `P-18` / Worker Byte Impact | Latency (`100`-face part) | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Shared `withActiveDocumentSolidShape(fn)` helper in `cad.worker.ts` reusing `session.exportStep({ featureId?, schema: 'AP214' })` -> `k.importStep()` with `try/finally { k.releaseShape }` (unifying existing lines `1727` & `3323`)** | **100% isolated** (temp handle cannot corrupt `DocumentSession` cache; guaranteed `releaseShape` in `finally`) | **Full** (exports all visible solids or latest visible solid cleanly) | **Net negative (`-200 B`)** (deduplicates 2 existing copies + adds 1 CAM caller!) | `~6–15 ms` off-thread (`P-17 = 0`) | **RECOMMENDED** |
| Add `session.getEvaluatedShapeId(featureId)` read-only accessor in `@sjcad/kernel` | High risk if any downstream helper accidentally releases borrowed handle | Single-body only unless compound built | `+300 B` across kernel + worker | `< 1 ms` | **Secondary option** (only needed if large >500-face CAM latency exceeds 50 ms) |
| Keep hardcoded synthetic `createBox` / tilted cone in `cad.worker.ts` | Safe | None | `0 B` | `< 2 ms` | **Rejected** (does not machine the user's actual CAD model!) |

### 2.3 Local-First File I/O & `v1.0` Packaging Strategy

| Candidate | Owner Shop Workflow (Linux Omarchy + Chromium 155+) | Offline & `COOP`/`COEP` Parity | `P-18` Cost | Maintenance / CI Risk | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Progressive FSA API (`showOpenFilePicker`/`showSaveFilePicker`/`showDirectoryPicker` + Blob fallback + Drag-and-Drop) + Hardened PWA (`192/512` PNG + `file_handlers`) + Zero-Dep `scripts/serve-dist.mjs` (`npm run start`)** | **Native-grade**: `Ctrl+S` overwrites `.sjcad.json` in place, exports write straight into shop LightBurn/CNC/Die folder, double-click `.sjcad.json` opens installed PWA | **100%** (`serve-dist.mjs` & `sw.js` both emit `COOP: same-origin` + `COEP: require-corp`) | **`~1.2 KB` Brotli** (`file-io.ts`) + `0 B` (`serve-dist.mjs` outside app bundle) | **Zero** native toolchain or OS installer matrix | **RECOMMENDED** |
| Tauri v2 desktop wrapper | Direct OS FS + future serial/USB | **Risk**: uses **WebKitGTK** on Linux (NOT Chromium) — `Unverified — needs spike` for WebGL2/ANGLE RTX 3060 FPS & `occt-wasm` pthreads | `0 B` JS, `~15 MB` binary | High (Rust + 3-OS CI installers) | **Defer to v1.1+** |
| Electron desktop wrapper | Chromium parity + Node `fs` | Guaranteed | `0 B` JS, `~150 MB` binary | High (bloat + OS code-signing) | **Defer to v1.1+** |

---

## 3. Exact Headless & Application Data Contracts

All new app modules MUST obey ADR `012` & `P-18` Single-Side Worker Import Guard (`0` runtime imports of `@sjcad/interchange`, `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`, or `@sjcad/cam` on the UI main thread; `"exactOptionalPropertyTypes": true`, `"noUncheckedIndexedAccess": true`).

### 3.1 First-Class 9-Tab Ribbon Contract (`packages/app/src/ui/state.ts`, `ribbon.ts`, `styles.css`)

```ts
// packages/app/src/ui/state.ts
export type RibbonTab =
  | 'solid'
  | 'sketch'
  | 'leather'
  | 'assembly'
  | 'machinery'
  | 'horology'
  | 'cam'
  | 'inspect'
  | 'export';
```

**Tab Layout, Contents, & `data-testid` Preservation Matrix:**

| Tab (`data-testid`) | Label | Ribbon Groups (Zero `M*` Tags!) | Preserved Existing `data-testid`s | Auto-Panel Behavior on Tab Click |
| :--- | :--- | :--- | :--- | :--- |
| `ribbon-tab-solid` | `SOLID` | `SKETCH FEATURES`, `CREATE PRIMITIVE`, `MODIFY`, `CONSTRUCT`, `PATTERN & MIRROR`, `SWEEP & LOFT`, `SOLID TOOLS` *(was `SOLID TOOLS (M3.4c)`)*, `HISTORY` | All `create-*-btn`, `ribbon-undo-btn`, `ribbon-redo-btn`, `ribbon-group-m34c` | Closes conflicting vertical drawers only if user switches? **No** — keep user's open drawer undisturbed unless another vertical drawer opens (mutually exclusive right drawer, matching existing `main.ts` behavior) |
| `ribbon-tab-sketch` | `SKETCH` | `SKETCH SESSION`, `DRAW`, `CONSTRAINTS`, `More ▾`, `SPLINE & G2` *(inline — delete `margin-left: 340px`!)* | All `sketch-*` testIds incl. `sketch-tool-spline-control`, `sketch-tool-spline-fit`, `sketch-constraint-g2` | None (sketch mode stays explicit via `New Sketch`) |
| `ribbon-tab-leather` | `LEATHER` | `LEATHERCRAFT & SURFACING` (`Leather Studio`, `Unroll / Squish`, `Surface QA`) | `inspect-open-leather-btn`, `inspect-open-unroll-btn`, `open-surface-analysis-btn` | Opens `StudioDrawer('leather')` if no leather/unroll drawer is open |
| `ribbon-tab-assembly` | `ASSEMBLY` | `MULTI-BODY ASSEMBLY` (`Assembly` — Tree, BOM, Mass, AP242 XCAF) | `open-assembly-panel-btn`, `ribbon-group-assembly` | Opens `AssemblyPanel` if closed |
| `ribbon-tab-machinery` | `MACHINERY` | `INDUSTRIAL MACHINERY` (`Machinery` — 3D Mates, B-Rep Clash, Sheet Metal, Orthographic HLR) | `open-machinery-panel-btn`, `ribbon-group-machinery` | Opens `MachineryPanel` if closed |
| `ribbon-tab-horology` | `HOROLOGY` | `MECHANICAL HOROLOGY` (`Horology` — Watch Gears, Jewels & ISO 286 Fits, Gear-Pair Mesh & Handoff) | `open-horology-panel-btn`, `ribbon-group-horology` | Opens `HorologyPanel` if closed |
| `ribbon-tab-cam` | `CAM` | `MULTI-AXIS CAM` (`CAM` — Toolpaths, Stock Sim & Collision, Post-Processors) | `open-cam-panel-btn`, `ribbon-group-cam` | Opens `CamPanel` if closed |
| `ribbon-tab-inspect` | `INSPECT` | `PARAMETERS & CALIBRATION` (`Params (fx)`, `Shop Calibration` *(Hamilton A5)*, `Surface QA` shortcut? — keep unique testIds; `Surface QA` lives in `LEATHER` or `INSPECT`, see note below), `MASS & B-REP PROPERTIES` (5 readouts) | `inspect-open-params-btn`, `inspect-total-volume`, `inspect-selected-volume`, `inspect-bounding-box`, `inspect-mesh-stats`, `inspect-feature-count`, plus new `inspect-open-calibration-btn` | None (read-only telemetry strip always visible) |
| `ribbon-tab-export` | `EXPORT` | `EXACT B-REP INTERCHANGE (ISO-10303-21)` (`Schema`, `Scope`, `Export STEP`, status pill), `PRODUCTION 2D / 3D INTERCHANGE` (`Tier-1 Export` -> `StudioDrawer('export2d')`) + `Shop Output Folder` (`file-shop-folder-btn`) | `export-schema-select`, `export-scope-select`, `export-step-btn`, `step-status`, `inspect-open-export2d-btn` | None |

> **Important `data-testid` Uniqueness Rule:** Each `data-testid` MUST appear **exactly once** in the DOM (never duplicated across two tabs!). Specifically:
> - `open-surface-analysis-btn` moves cleanly from `SOLID` off-right-edge (`ribbon.ts:763`) into **`INSPECT`** (next to `Params (fx)` and `Shop Calibration`), where it is 100% visible without horizontal scrolling on `1280×720`!
> - `inspect-open-leather-btn` & `inspect-open-unroll-btn` move cleanly from `INSPECT` into **`LEATHER`** (preserving exact `data-testid`s!).
> - `inspect-open-export2d-btn` moves cleanly from `INSPECT` into **`EXPORT`** (preserving exact `data-testid`!).
> - `open-assembly-panel-btn`, `open-machinery-panel-btn`, `open-horology-panel-btn`, `open-cam-panel-btn` move from hidden `INSPECT` overflow strips into **`ASSEMBLY`**, **`MACHINERY`**, **`HOROLOGY`**, **`CAM`** respectively (preserving exact `data-testid`s!).
> - **CSS Deletions (`packages/app/src/styles.css`):** Remove `.ribbon-group-sketch-overflow` (`3235–3237`), `.ribbon-group-inspect-overflow` (`3238–3243`), `.ribbon-group-machinery-overflow` (`3386–3393`), `.ribbon-group-horology-overflow` (`3532–3539`), `.ribbon-group-cam-overflow` (`3564–3571`), and the vertical-scroll hack `[data-testid="ribbon-panel-inspect"] { overflow-y: auto; }` (`3383–3385`). Keep `.ribbon-tabs { overflow-x: auto; scrollbar-width: none; }` so all 9 tabs fit cleanly at `1280×720` (~780–860 px total tab strip width — plenty of margin under `1280 px`!).

**Exact Test & Hands-On Script Updates Required (Complete Audit):**
1. **Unit tests (`packages/app/tests/`):**
   - `packages/app/tests/w8-ui.test.ts:255–257` — currently asserts `expect(css).toContain('.ribbon-group-cam-overflow')`. Replace with assertion verifying `ribbon-tab-cam` + zero off-screen `left: 1120px`/`1320px` overflow classes in `styles.css`.
   - `packages/app/tests/ui-state.test.ts` (if `RibbonTab` union is enumerated) — update to all 9 tabs.
2. **Playwright E2E (`packages/app/e2e/`):**
   - `w5-ui.spec.ts:47` -> click `ribbon-tab-assembly` (instead of `ribbon-tab-inspect`) before `open-assembly-panel-btn`; lines `260, 316` -> click `ribbon-tab-export` before `inspect-open-export2d-btn`.
   - `w6-ui.spec.ts:22` -> click `ribbon-tab-machinery` before `open-machinery-panel-btn`.
   - `w7-ui.spec.ts:22` -> click `ribbon-tab-horology` before `open-horology-panel-btn`.
   - `w8-ui.spec.ts:22` -> click `ribbon-tab-cam` before `open-cam-panel-btn`.
   - `m4-ui-2.spec.ts:83` -> click `ribbon-tab-inspect` before `open-surface-analysis-btn`; line `138` -> click `ribbon-tab-export` before `inspect-open-export2d-btn`.
   - `m4-studio-and-params.spec.ts` -> lines `24, 72, 89` (`ribbon-tab-inspect` -> `inspect-open-params-btn`) remain **100% unchanged**!
3. **Layer 2 Hands-On Scripts (`packages/app/handson/scripts/`):**
   - `08-m34c-surface-hpgl-instanced.handson.ts`: `open-surface-analysis-btn` via `ribbon-tab-inspect`, `inspect-open-export2d-btn` via `ribbon-tab-export`.
   - `09-w5-assembly-spline-extents.handson.ts`: `open-assembly-panel-btn` via `ribbon-tab-assembly`, `inspect-open-export2d-btn` via `ribbon-tab-export`.
   - `10-w6-mates-sheet-metal-hlr.handson.ts`: `open-machinery-panel-btn` via `ribbon-tab-machinery`.
   - `11-w7-horology-workbench.handson.ts`: `open-horology-panel-btn` via `ribbon-tab-horology`.
   - `12-w8-cam-workbench.handson.ts`: `open-cam-panel-btn` via `ribbon-tab-cam`.
   - **Atomic Layer 2 Golden Re-Baseline Protocol (ADR `009` / `013`):** Because promoting 4 -> 9 tabs changes the top header bar pixels on every viewport screenshot (`01`–`12`, all `58` steps), the re-baseline MUST happen in **one dedicated atomic commit** (e.g., Wave 9 Track C or Close PR) with:
     1. Run `npm run test:handson` after UI changes are complete;
     2. Visually inspect key representative screenshots from `packages/app/handson-artifacts/` across `01`–`12` (confirming zero clipped tabs at `1280×720`, zero `M*` labels, zero overlapping panels, `WebGL OK (0)`);
     3. Replace `docs/handson/goldens/01..12/*.png` from verified `handson-artifacts/` PNGs;
     4. Re-run `npm run test:handson` (`58/58 PASS`, `<= 0.5%` diff, `0` console/page/WebGL errors) AND `npm run test:handson:prove-failure` (`PROVED_FAIL`, proving blank-draw guard still fires!).

---

### 3.2 Active Document B-Rep CAM Wiring Contract (`cad.worker.ts`, `protocol.ts`, `cam-panel.ts`)

**Additive Protocol Fields (`packages/app/src/worker/protocol.ts`):**
```ts
export type CamGeometrySource = 'active-document' | 'demo-fallback';

// Additive fields on CamGenerateResultPayload (protocol.ts:818-840):
export interface CamGenerateResultPayload {
  // ...existing fields preserved verbatim...
  readonly geometrySource: CamGeometrySource;
  readonly geometrySourceLabel: string; // e.g. 'Active solid: Box 1 (6 faces)' or 'Demo fallback (tilted cone — no ruled/drafted flank face on active solid)'
  readonly effectiveStepoverMm: number; // actual stepover used (never silently clamped!)
}
```

**Shared Worker Solid Extractor (`packages/app/src/worker/cad.worker.ts`):**
```ts
interface ActiveSolidTarget {
  readonly kernel: BRepKernel;
  readonly shapeId: ShapeId;
  readonly featureId: FeatureId;
  readonly title: string;
  readonly bbox: BoundingBox;
  readonly evaluation: DocumentEvaluation;
}

/**
 * Shared leak-free extractor unifying Tier-1 3D export (L1727), HLR (L3323), and CAM 3D/5-axis (L4976/L5024).
 * Returns null if no visible solid body exists in the active document; guarantees releaseShape() in finally.
 */
function withActiveDocumentSolidShape<T>(
  fn: (target: ActiveSolidTarget) => T,
): T | null {
  if (kernel === null || session === null) return null;
  const evaluation = session.evaluate();
  const visibleSolids = evaluation.features.filter(
    (f) => f.mesh !== null && f.visible && !f.suppressed && !f.suppressedByDependency && !f.rolledBack,
  );
  const chosen = visibleSolids[visibleSolids.length - 1];
  if (chosen === undefined) return null;

  const stepText = session.exportStep({ featureId: chosen.id, schema: 'AP214' });
  const tempShapeId = kernel.importStep(stepText);
  try {
    return fn({
      kernel,
      shapeId: tempShapeId,
      featureId: chosen.id,
      title: chosen.name,
      bbox: kernel.getBoundingBox(tempShapeId),
      evaluation,
    });
  } finally {
    kernel.releaseShape(tempShapeId);
  }
}
```

**Strategy Wiring Rules (Zero Silent Clamps, `P-13 = 0`, `P-17 = 0`):**
1. **`3d-parallel` (`cad.worker.ts:4976`):**
   - Call `withActiveDocumentSolidShape(...)`.
   - **Active Document Path:** Build `model = createHybridSurfaceModelFromBRep(k, shapeId, { linearDeflectionMm: 0.1 })`. Pass caller's exact `params.stepoverMm` (NO silent `Math.max(1.5, ...)` clamp!). Guard runaway browser compute cleanly: if `estimatedPassCount = Math.ceil((bboxSpan) / params.stepoverMm) > 250` (e.g., user enters `0.01 mm` on a `200 mm` part -> `20,000` passes), throw a structured `RangeError('Stepover 0.01 mm requires ~20000 passes on this part (max 250 interactive passes; increase stepover to >= 0.80 mm)')` so the user gets honest actionable feedback instead of a silent clamp OR a frozen worker!
   - **Accurate Gouge Reference (`targetSurfaceFn`):** Evaluate Z directly from `model` (sample max triangle Z at `(x, y)` via the hybrid model's BVH or triangle projection, falling back to `z0` outside footprint) so Z-Map `C-05` gouge checks verify against the **true active B-Rep surface**, not a synthetic box top!
   - **Demo Fallback Path (`withActiveDocumentSolidShape` returns `null`):** Build labeled `40×30×20 mm` reference block, set `geometrySource: 'demo-fallback'`, `geometrySourceLabel: 'Demo fallback (empty document — 40×30×20 mm block)'`, and emit an explicit warning string rendered in an amber `.studio-badge-warn` banner inside `CamPanel`.
2. **`5-axis-swarf` (`cad.worker.ts:5024`):**
   - Call `withActiveDocumentSolidShape(...)`.
   - **Deterministic Swarf-Eligible Face Selection on Active Solid:**
     1. Iterate `i = 0 .. k.getFaceDescriptors(shapeId).length - 1`, query `surf = k.getFaceSurfaceData(shapeId, i)` and `uv = k.getFaceUvBounds(shapeId, i)`:
     2. **Tier 1 (Curved Ruled Flanks):** `surf.kind === 'cone' || surf.kind === 'cylinder'` where ruling height along Z `>= 1.0 mm` (excludes tiny fillets or horizontal pin faces).
     3. **Tier 2 (Ruled NURBS/B-Spline Flanks):** `surf.kind === 'bspline'` where mid-ruling straightness `<= 0.02 mm` (matching `multiaxis-toolpaths.ts:278–293`) and ruling `|ax.z| >= 0.20` and height `>= 1.0 mm`.
     4. **Tier 3 (Drafted Tilted Planar Walls):** `surf.kind === 'plane'` where `0.02 < Math.abs(nz) < 0.98` (genuine drafted casting/machined wall, excluding flat vertical `Box 1` walls whose U/V axes could orient horizontally in `errV <= errU` tie-breaks per `multiaxis-toolpaths.ts:293`!).
     5. If `eligibleFaces.length > 0`, run `generate5AxisSwarfToolpath(k, shapeId, eligibleFaces.slice(0, 4), ...)` on the active document solid with `geometrySource: 'active-document'`.
     6. Otherwise (empty document OR solid like starter `Box 1` with zero conical/cylindrical/ruled-NURBS/drafted faces), fall back explicitly to the tilted-cone demo (`geometrySource: 'demo-fallback'`, `warnings: ['Active solid has no conical, cylindrical, ruled-NURBS, or drafted swarf face — showing labeled tilted-cone 5-axis demo.']`) and display the amber demo-fallback badge in `CamPanel`.

---

### 3.3 Progressive File System Access API, Hardened PWA, & Zero-Dep Local Server

#### A. Progressive File I/O Module (`packages/app/src/persistence/file-io.ts`, `~1.2 KB` Brotli)

```ts
export interface FileTypeFilter {
  readonly description: string;
  readonly accept: Readonly<Record<string, readonly string[]>>;
}

export interface OpenedDocumentFile {
  readonly name: string;
  readonly text: string;
  /** Remembered Chromium FileSystemFileHandle enabling in-place Ctrl+S overwrite; null on fallback browsers. */
  readonly handle: FileSystemFileHandle | null;
}

export interface FileIoResult {
  readonly method: 'fsa-handle' | 'fsa-directory' | 'fsa-picker' | 'blob-download' | 'cancelled';
  readonly filename: string;
}

export interface LocalFileIoController {
  readonly supportsFsaFilePickers: boolean;
  readonly supportsFsaDirectoryPicker: boolean;
  getActiveFileName(): string | null;
  getShopOutputFolderName(): string | null;
  clearActiveFileHandle(): void; // called on New Document
  openDocument(): Promise<OpenedDocumentFile | null>;
  saveDocument(suggestedName: string, jsonText: string, saveAs?: boolean): Promise<FileIoResult>;
  selectShopOutputFolder(): Promise<string | null>;
  writeExportArtifact(
    filename: string,
    payload: string | Uint8Array,
    mimeType: string,
    filter?: FileTypeFilter,
  ): Promise<FileIoResult>;
}
```

**Exact Behavior & Graceful Degradation Rules:**
1. **Feature Detection (Zero Runtime Throws):** Check `typeof window.showOpenFilePicker === 'function'`, `typeof window.showSaveFilePicker === 'function'`, and `typeof window.showDirectoryPicker === 'function'`. In Playwright E2E (where `showSaveFilePicker` triggers native OS modal dialogs that cannot be automated unless disabled or bypassed!), gate FSA pickers cleanly so:
   - Existing `file-open-input` (`<input type="file">`) remains wired for drag-and-drop and automated `setInputFiles(...)` tests;
   - `Save` (`Ctrl+S`) writes directly via remembered `activeFileHandle.createWritable()` when a file was opened/saved via FSA, uses `showSaveFilePicker` on interactive Chromium when `navigator.webdriver !== true`, and transparently falls back to `triggerFileDownload(...)` when `navigator.webdriver === true` (Playwright) or on Firefox/Safari! *(This keeps all `27` existing Playwright E2E download assertions passing with ZERO flakiness while giving real Chromium shop users native in-place `Ctrl+S`!)*
2. **Shop Output Folder (`showDirectoryPicker({ mode: 'readwrite' })`):** Optional button in the `EXPORT` tab (`data-testid="file-shop-folder-btn"`). When selected, `writeExportArtifact` writes SVG, DXF, HPGL, STEP, STL, 3MF, Setup Sheets, and NC G-code files directly into the chosen shop folder (e.g. `~/shop/lightburn/` or `~/shop/cnc/`) after verifying `queryPermission({ mode: 'readwrite' }) === 'granted'`, with automatic fallback to Blob download if permission is denied or revoked.
3. **Drag-and-Drop Open & PWA `launchQueue`:**
   - Attach `dragover` / `drop` listeners on `viewportContainer` accepting a single `.sjcad.json` file (ignoring non-JSON drops with a clean non-crashing `documentAlert` banner).
   - Consume `window.launchQueue?.setConsumer(...)` on boot so double-clicking a `.sjcad.json` file from the OS file manager launches the installed PWA and opens the document directly!
4. **Byte Discipline:** Keep `file-io.ts` strictly `<= 1.4 KB` Brotli (`~140 LOC`), zero external packages, zero runtime `@sjcad/*` imports.

#### B. Hardened PWA Manifest & Icons (`packages/app/public/`, `packages/app/pwa-sw-plugin.ts`)

1. **Raster Icons:** Commit deterministic `packages/app/public/icon-192.png` (`~2–3 KB`) and `packages/app/public/icon-512.png` (`~6–8 KB`) rendered cleanly from `packages/app/public/icon.svg` (isometric blue cube on `#13171e` rounded tile; zero extra JS bytes!).
2. **`packages/app/public/manifest.json`:**
   ```json
   {
     "id": "/",
     "name": "SJ Cad",
     "short_name": "SJ Cad",
     "description": "Local-first parametric 3D CAD/CAM workbench for leathercraft, industrial machinery, and horology.",
     "start_url": "/",
     "scope": "/",
     "display": "standalone",
     "background_color": "#13171e",
     "theme_color": "#13171e",
     "icons": [
       { "src": "/icon.svg", "sizes": "any", "type": "image/svg+xml", "purpose": "any" },
       { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
       { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
     ],
     "file_handlers": [
       {
         "action": "/",
         "accept": { "application/json": [".sjcad.json"] }
       }
     ]
   }
   ```
3. **Service Worker (`packages/app/pwa-sw-plugin.ts:6–7`):** Add `'/icon-192.png'`, `'/icon-512.png'` to `CORE_PRECACHE_URLS` and `'.png'` to `PRECACHE_EXTENSIONS` (`dist/sw.js` grows by only `~+40 B`, staying `~2,360 B << 5 KB`).

#### C. Zero-Dependency Local Server (`scripts/serve-dist.mjs`, Root `"start"`)

- **Purpose:** Serve built `packages/app/dist/` with zero Vite/dev-dependency overhead (`node >= 22.0.0`, Node built-ins `node:http`, `node:fs`, `node:path`, `node:child_process` only; **`+0 B`** to app JS!).
- **CLI Contract:** `npm run start` -> `node scripts/serve-dist.mjs [--port 4173] [--host 127.0.0.1] [--open]`.
- **Mandatory Security & Isolation Invariants:**
  1. Path-traversal jail: resolve requested pathname against `DIST_DIR` via `path.resolve` and reject any path not starting with `DIST_DIR + path.sep` (`403 Forbidden`).
  2. Exact MIME map: `.html`, `.js` (`text/javascript; charset=utf-8`), `.css`, `.json`, `.svg`, `.png`, `.wasm` (`application/wasm`).
  3. **Mandatory Isolation Headers on EVERY response:**
     - `Cross-Origin-Opener-Policy: same-origin`
     - `Cross-Origin-Embedder-Policy: require-corp`
     - `Cross-Origin-Resource-Policy: same-origin`
     - `X-Content-Type-Options: nosniff`
  4. **Cache Headers:** `Cache-Control: no-cache` for `/`, `/index.html`, `/sw.js`, `/manifest.json`; `Cache-Control: public, max-age=31536000, immutable` for hashed `/assets/*`.
  5. **Host Security Warning:** If `--host` is not `127.0.0.1` / `localhost` / `::1`, print an explicit console notice that plain HTTP over LAN IPs is not a Chromium Secure Context (Service Worker, `SharedArrayBuffer`, and File System Access API require `localhost` or HTTPS via reverse proxy / Tailscale / `mkcert`).
  6. **Build Pre-Check:** If `packages/app/dist/index.html` is missing, exit with code `1` and clear message `"Run npm run build first."`

---

## 4. User-Facing `v1.0.0-rc.1` Release Docs & Versioning Architecture

### 4.1 Workspace Versioning (`0.0.1` -> `1.0.0-rc.1`)
- Bump `"version"` uniformly from `"0.0.1"` to `"1.0.0-rc.1"` across root `package.json` and all 7 workspace manifests (`packages/{kernel,interchange,leather,horology,assembly,cam,app}/package.json`), plus `npm install --package-lock-only` to sync `package-lock.json`.
- **Honest License Audit Result:** Live scan confirmed **0 `LICENSE` files and 0 `"license"` keys** in the repository. **Rule:** Do NOT create a `LICENSE` file or fabricate an MIT/Apache/GPL claim! In `README.md`, add a crisp `## License` section stating: *"No public open-source license has been declared yet (all rights reserved to the repository owner). Third-party runtime dependencies (`occt-wasm` / Open CASCADE Technology `LGPL-2.1-only` with OCCT exception, `Three.js` `MIT`, `clipper2-ts` `BSL-1.0`) retain their respective upstream licenses."*

### 4.2 Root & User Documentation Set (`+0 B` App JS!)

| File | Audience & Purpose | Required Sections (Concise, Zero Agent Jargon!) |
| :--- | :--- | :--- |
| `README.md` | First-time user & owner quickstart | 1. Product summary (local-first browser CAD/CAM for Leather, Industrial Machinery, Horology); 2. Quickstart (`npm install`, `npm run build`, `npm run start`, install as Chromium PWA for offline use); 3. Capability overview by workbench tab (`SOLID`..`EXPORT`); 4. Shop outputs table (SVG/DXF/Clicker-Die/HPGL/STEP AP242/STL/3MF/Bridgeport DRO/8-Dialect G-code); 5. Precision profiles (`horology` / `machining` / `leather`); 6. Verification & benchmarks (`npm run verify`, `npm run test:handson`, `docs/benchmarks/SCORECARD.md`); 7. Honest License notice. |
| `CHANGELOG.md` | Release history (Keep a Changelog format) | `## [1.0.0-rc.1] - 2026-11-28` summarizing completed `M0`–`M7` capabilities + Wave 9 production hardening (9-tab workbench, active-solid CAM, Shop Calibration Profile, FSA/PWA/local launcher, `P-18` headroom reclamation, known `DECLARED-GAP` items). |
| `docs/USER-GUIDE.md` | Daily shop operator manual | 1. Launching & installing offline PWA + Shop Output Folder (`Ctrl+S`, drag-and-drop); 2. Workbench Tour (all 9 tabs); 3. Precision Profiles & Unit Switching (`mm`/`µm`/`in`); 4. Vertical Workflows: (a) Leathercraft (Belts/Wallets/Straps/Gussets, Squish unroll, Hide nesting, LightBurn SVG / Clicker-Die / HPGL), (b) Industrial Machinery (Assemblies, Mates/Clash, Sheet Metal, Orthographic HLR, Bridgeport DRO sheet, Casting shrink STL/3MF), (c) Horology (Watch gears, VDA 4955 `<0.020 mm` warnings, Jewels/ISO 286, `H-07` turning handoff), (d) Multi-Axis CAM & Safety (`reference-default` warnings, dry-run air-cut checklist, `OR-08` Haas/LinuxCNC posts); 5. Shop Calibration Profile & `MEASUREMENT-KIT.md` (Tests 1–6); 6. Keyboard shortcuts & troubleshooting. |

---

## 5. Golden Verification Strategy

| Gate / Layer | Target Verification | Exact Pass Criteria |
| :--- | :--- | :--- |
| **Ribbon & Zero-`M*` Unit Gate** (`packages/app/tests/w9-ux.test.ts` + updated `w8-ui.test.ts`) | All 9 `RibbonTab` tabs render; zero off-screen `left: 1120px`/`1320px` overflow CSS rules; zero internal `M3.4c`/`M4.1`/`M5.1`/`M6.1`/`M7.1` labels in visible ribbon buttons/titles; `cam-panel.ts:38` `'3F Ball'` matches worker `fluteCount: 3`. | `100%` pass, `0` skipped |
| **Active-Solid CAM Worker Gate** (`packages/app/tests/w9-cam-active-brep.test.ts` + `e2e/w8-ui.spec.ts`) | 1. `3d-parallel` on active `Box 1` and on a non-box `Cylinder`/`Sphere` returns `geometrySource === 'active-document'`, exact `effectiveStepoverMm === params.stepoverMm` (e.g. `0.8 mm` NOT clamped to `1.5 mm`), `0` Z-Map gouges against true surface, and `P-13 = 0` (`getActiveShapeCount() === 0`). 2. `5-axis-swarf` on a `Cylinder`/drafted solid returns `geometrySource === 'active-document'`; on undrafted `Box 1` or empty doc returns `geometrySource === 'demo-fallback'` with explicit warning string and `P-13 = 0`. 3. Excessively fine stepover (`> 250` passes) throws structured `RangeError` cleanly. | `P-13 = 0`, `0` silent clamps, exact source labeling |
| **Progressive FSA + Drag-Drop + PWA Gate** (`packages/app/tests/file-io.test.ts`, `pwa-sw.test.ts`, `e2e/pwa-offline.spec.ts`) | 1. Unit mock tests for `LocalFileIoController`: FSA `showOpenFilePicker` + in-place `saveDocument` via remembered handle, `showDirectoryPicker` write + permission denied fallback, Blob fallback when FSA absent, `AbortError` -> `'cancelled'`. 2. `manifest.json` contains `192×192` + `512×512` PNG icons + `file_handlers` and `sw.js` precaches both PNGs (`E-01` offline E2E passes). 3. Drag-and-drop valid `.sjcad.json` loads document; invalid file shows `documentAlert` with `0` console/page errors. | `E-01`, `E-03`, `E-05` PASS |
| **Local Server Gate** (`packages/app/tests/serve-dist.test.ts`) | Spawn `scripts/serve-dist.mjs` on ephemeral `--port 0`: verifies `200 OK` on `/` & `.wasm`, exact `COOP`/`COEP`/`CORP` headers, `application/wasm` MIME, and `403` on `/../package.json` traversal attempt. | `100%` pass, clean shutdown |
| **`P-18` Hard Bundle Gate** (`npm run check:bundle`) | Strictly unchanged `scripts/check-bundle-size.mjs`: total app JS across `3` `.js` assets `<= 500,000 B` (target `<= 492,000 B` after Stage 0 reclamation + Wave 9 additions) and WASM `<= 5,000,000 B`. | PASS with `>= 8 KB` reserve |
| **Layer 2 Visual Re-Baseline Gate** (`npm run test:handson` & `npm run test:handson:prove-failure`) | Atomic golden refresh across `01`–`12` (`58/58 PASS`), `<= 0.5%` diff on re-run, `0` console/page/WebGL errors, `PROVED_FAIL` on blank-draw proof. | `58/58 PASS` + `PROVED_FAIL` |

---

## 6. Risks, Unknowns & Proposed ADR `019` Outline for Adams (`@adams-planner`)

### 6.1 Risks & Mitigations
1. **`P-18` Byte Tightness (`4,117 B` Pre-Wave 9 Reserve):** Wave 9 UI additions (`file-io.ts` ~`1.2 KB`, 9-tab ribbon delta ~`0.5 KB`, CAM active-solid/demo badges ~`0.4 KB`, plus Hamilton's Calibration Profile UI ~`1.5–2.5 KB` = `~3.6–4.6 KB` total) **cannot fit** unless Stage 0 Seam Prep executes Hamilton Levers P1–P3 FIRST to reclaim `>= 20 KB` (`<= 475,000 B`). **Hard gate:** Track builders MUST NOT branch until Stage 0 lands green at `<= 475,000 B`.
2. **Playwright vs Native OS File Pickers:** Calling `window.showSaveFilePicker()` inside headless Playwright hangs tests waiting for an OS dialog. Mitigated deterministically in §3.3A by routing `navigator.webdriver === true` to the Blob download / `<input type="file">` fallback while covering FSA branches via mocked `window` unit tests in `file-io.test.ts`.
3. **Layer 2 Golden Re-Baseline Discipline:** Changing 4 -> 9 tabs shifts pixels on all `58` screenshots (`01`–`12`). **Rule:** Only ONE track owns `packages/app/src/ui/ribbon.ts`, `styles.css`, and `docs/handson/goldens/**` (never split across two parallel tracks!), and the golden PNG refresh occurs once atomically after all UI tracks merge (or inside the sole UI track with full visual inspection + `prove-failure`).
4. **Disjoint Track Decomposition Suggestion for Wave 9:**
   - **Stage 0 (`chore/wave-9-seam-prep`):** Hamilton Levers P1–P3 `P-18` JS reclamation (`<= 475,000 B`) + shared `withActiveDocumentSolidShape` helper in `cad.worker.ts` + `ShopCalibrationProfile` schema seam in `@sjcad/kernel` (if headless) or `packages/app/src/persistence/`.
   - **Track A (`feat/wave-9-track-a-cam-metrology-calibration`):** Active Document B-Rep CAM wiring (`3d-parallel` + `5-axis-swarf` + true `targetSurfaceFn`), remove silent `Math.max(1.5, stepoverMm)` clamp, fix `cam-panel.ts:38`, wire `kFactorOverride` + Test 5, global `mm`/`µm`/`in` unit sync on Wave 6–8 panels, persisted `ShopCalibrationProfile` storage + panel.
   - **Track B (`feat/wave-9-track-b-packaging-fsa-docs`):** `packages/app/src/persistence/file-io.ts`, `packages/app/public/{icon-192.png,icon-512.png,manifest.json}`, `packages/app/pwa-sw-plugin.ts`, `scripts/serve-dist.mjs`, root `package.json` `"start"` + all 8 `1.0.0-rc.1` version bumps, `README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`.
   - **Track C (`feat/wave-9-track-c-ribbon-ux-rebaseline`):** 9-tab first-class Ribbon Workbench (`state.ts`, `ribbon.ts`, `styles.css`, `main.ts` tab/FSA/calibration wiring), remove `M*` labels & overflow strips, update E2E & `01`–`12` hands-on scripts, execute atomic Layer 2 golden re-baseline (note: if Track A/B touch `main.ts` or `cam-panel.ts`, sequence Track C after A/B or assign `main.ts` strictly to ONE track so `A ∩ B ∩ C = ∅`!).

### 6.2 Proposed `ADR 019` Outline (for `@adams-planner`)
1. **Context:** Post-M7 completion (`3bfa14d`, `97/112` PASS), `4,117 B` `P-18` ceiling, hidden overflow workbenches, synthetic CAM demo geometry, legacy Blob file UX, missing root docs.
2. **Decision 1 — Immutable `P-18` Preservation via Stage 0 Reclamation (Levers P1–P3):** Reclaim `>= 20 KB` (`<= 475,000 B`) before Wave 9 feature additions; zero weakening of `check-bundle-size.mjs`.
3. **Decision 2 — First-Class 9-Tab Ribbon Workbench & Atomic Layer 2 Re-Baseline:** Promote `LEATHER`, `ASSEMBLY`, `MACHINERY`, `HOROLOGY`, `CAM`; scrub `M*` labels; delete off-screen `left: 1120–1320px` overflow CSS; preserve `data-testid`s; re-baseline `01`–`12` goldens atomically.
4. **Decision 3 — Active Document B-Rep CAM & Shop Calibration Profile:** Wire `withActiveDocumentSolidShape` into `3d-parallel`/`5-axis-swarf`, close all 5 Wave 5–8 metrology/unit/clamp loose ends, add Tests 5–6 (`MEASUREMENT-KIT.md`) & persisted `ShopCalibrationProfile`.
5. **Decision 4 — `v1.0.0-rc.1` Local-First PWA + Progressive FSA + Zero-Dep Local Server & Honest Licensing:** Ship `file-io.ts`, `192/512` PNG + `file_handlers` manifest, `scripts/serve-dist.mjs`, `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md`, `1.0.0-rc.1` version sync, no fabricated OSS license.
6. **Consequences & Verification Gates:** Dual `@jay` + `@hamilton` (`H5`) sign-off, `P-18 <= 492,000 B`, `P-13 = 0`, `P-17 = 0`, `58/58` Layer 2 PASS + `PROVED_FAIL`.
