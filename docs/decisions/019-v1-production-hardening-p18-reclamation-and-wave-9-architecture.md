# ADR 019: Wave 9 Architecture — Immutable `P-18` Headroom Reclamation, First-Class 9-Tab Ribbon Workbench, Active B-Rep CAM & Metrology Hardening, Persisted `ShopCalibrationProfile`, and `v1.0.0-rc.1` Packaging

- **Status:** Accepted (Architecture Baseline for Wave 9 Execution — `v1.0.0-rc.1` Production Hardening)
- **Date:** 2026-11-28
- **Milestone:** Post-Milestone 7 Production Hardening & Release `v1.0.0-rc.1` (Stage 0 `P-18` Reclamation, Phase 9A `W9-METROLOGY-CALIBRATION` + `W9-FSA-PWA-DOCS`, Phase 9B `W9-RIBBON-UX-AND-V1-WIRE`, and Wave 9 Close `chore/wave-9-close`)
- **Depends On:** [ADR 008](./008-manufacturing-and-cam.md), [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 014](./014-custom-occt-wasm-and-wave-4-architecture.md), [ADR 015](./015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md), [ADR 016](./016-m6-horology-and-wave-6-architecture.md), [ADR 017](./017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md), [ADR 018](./018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md)
- **Grounded In:**
  - [A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md](../analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md) (`@hamilton-analyst`: empirical `dist/assets/` raw/gz9/Br11 audit proving `60,381 B` raw of dead `three.core.js` classes [`Lever 1R`], `546,613 B` raw across 13 UI files [`Lever P1`], `203,527 B` raw in `cad.worker.ts` [`Lever P2`], exact specs for all 5 metrology/CAM/unit loose ends, `ShopCalibrationProfileV1` JSON schema, and Pillar 3 Brief `H5` merge gates)
  - [R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md](../research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md) (`@franklin-researcher`: 9-tab Ribbon Workbench promotion & `data-testid` uniqueness map, shared leak-free `withActiveDocumentSolidShape` extractor, progressive FSA API + `navigator.webdriver` Playwright guard + hardened PWA `192/512` PNG/`file_handlers` + zero-dep `scripts/serve-dist.mjs`, and honest license audit)
  - [MEASUREMENT-KIT.md](../architecture/MEASUREMENT-KIT.md) (Tests 1–6, including newly appended Test 5 Sheet-Metal K-Factor and Test 6 CNC Air-Cut & Al 6061-T6 Verification Coupon)
- **North Star & `P-18` Lock:** `docs/architecture/NORTH-STAR.md` remains **100% immutable and byte-identical**. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, recursive sum across `packages/app/dist/assets/`, static Brotli `q=11`) remains **100% immutable and unweakened**. Strictly **`3` `.js` assets**, **`0` WASM rebuild (`4,620,162 B`)**, and **`dist/sw.js < 5,000 B`** hold across Wave 9.

---

## Context

All 7 North Star milestones (`M0`–`M7`) merged 100% green onto `main` (`3bfa14d`: `689/689` Vitest across `130` files, `27/27` Playwright E2E, `58/58` desktop Layer 2 `01`–`12` PASS, `97/112` scorecard `97/97 PASS`, `72/79` parity, `24/25` lead). A Post-M7 readiness audit by the Founding Fathers Advisory Swarm identified four production-usability gaps blocking daily shop adoption:

1. **Exhausted `P-18` App JS Headroom (`4,117 B` Reserve):** Live `main` ships `495,883 B / 500,000 B` across `3` `.js` assets (`cad.worker` `283,070 B`, `index` `189,863 B`, `occt-wasm` `22,950 B`). Adding Wave 9's UX, metrology, calibration, and FSA features without prior reclamation would breach `500,000 B`.
2. **Hidden Flagship Workbenches & Internal Labels:** To preserve `01`–`11` Layer 2 goldens during Waves 4–8, `ASSEMBLY`, `MACHINERY`, `HOROLOGY`, and `CAM` were hidden off-screen in absolute-positioned overflow strips inside `ribbon-panel-inspect` (`styles.css:3238–3571`), internal `M*` milestone tags leaked into user-facing titles, and `SOLID`/`SKETCH`/`INSPECT`/`EXPORT` remained the only top-level tabs.
3. **Five Non-Blocking Metrology / CAM Loose Ends & Missing Calibration Persistence:** `cam-panel.ts:38` mislabels `endmill-ball-6mm` as `'2F Ball'` instead of `'3F Ball'` (INBOX `#27`); `MachineryPanel` lacks a `kFactorOverride` input for Test 5; `cad.worker.ts:4984` silently clamps `3d-parallel` stepover to `1.5 mm`; `3d-parallel` & `5-axis-swarf` machine synthetic box/cone proxies instead of active document solids; Wave 6–8 panels hard-code `mm` instead of honoring global `mm`/`µm`/`in`; and no local persisted `ShopCalibrationProfile` exists to drop in owner shop measurements cleanly.
4. **Legacy File UX, Incomplete PWA Packaging & Zero User Docs:** `main.ts` relies exclusively on `<a download>` / `<input type="file">` (no in-place `Ctrl+S` File System Access API or Shop Output Folder), `public/` lacks `192×192`/`512×512` PNG icons and `file_handlers`, no zero-dep `npm run start` server exists, all 8 manifests remain at `0.0.1`, and `README.md`, `CHANGELOG.md`, and `docs/USER-GUIDE.md` do not exist.

---

## Owner Decisions Locked (`2026-11-28`)

1. **Wave 9 Scope (`v1.0.0-rc.1` Production Hardening & Daily-Shop UX):** Execute Stage 0 `P-18` Reclamation (`<= 475,000 B`) -> Phase 9A (`Track A || Track B`) -> Phase 9B (`Track C` Ribbon + live integration + atomic Layer 2 golden re-baseline) -> `chore/wave-9-close` (`<= 492,000 B`, `0.0.1 -> 1.0.0-rc.1`, `"start"` script, minor doc hygiene).
2. **Immutable `P-18` Policy:** Zero weakening of `scripts/check-bundle-size.mjs` (`<= 500,000 B` total JS across `3` `.js` assets; `<= 5,000,000 B` WASM). Reclaim `20–40 KB` inside the existing cap via Hamilton Levers P3 (`Lever 1R`), P1, and P2 FIRST in Stage 0 Seam Prep before any feature track branches.
3. **Shop Calibration Policy:** Keep running on `REFERENCE-SPECS.md` defaults now; lock `MEASUREMENT-KIT.md` Tests 5 & 6 (already appended on `docs/plan-wave-9`) and ship a locally persisted `ShopCalibrationProfileV1` (`A5` §4) so real owner measurements drop in cleanly anytime with zero code edits.
4. **License Honesty Lock:** Live scan (`R12` §4.1) confirmed `0` `LICENSE*` files and `0` `"license"` fields across all 8 `package.json` manifests. **Never invent or assume an open-source license** in `README.md`, `CHANGELOG.md`, or `package.json`; explicitly state all rights reserved until the owner selects an SPDX license, while crediting upstream runtime dependency licenses (`occt-wasm`/OCCT `LGPL-2.1-only` w/ exception, `Three.js` `MIT`, `clipper2-ts` `BSL-1.0`).

---

## Decisions

### 1. Stage 0 — Mandatory Pre-Wave 9 `P-18` Reclamation (`chore/wave-9-seam-prep`, `<= 475,000 B`)
Before Phase 9A builders branch, `@washington` lands one pure-refactoring Seam Prep PR achieving **`<= 475,000 B`** (`>= 25,000 B` reserve below `500,000 B`, strictly `3` `.js` assets, `4,620,162 B` WASM, **`58/58` Layer 2 `01`–`12` at `0.0000%` golden diff**, zero UX or behavior changes):

1. **Lever P3 (`packages/app/three-browser-vite-plugin.ts` — `Lever 1R`, `-5.5 to -8.5 KB` Br11):** Stub the 7 empirically verified unused `three.core.js` classes (`BatchedMesh`, `SkinnedMesh`, `Data3DTexture`, `DepthTexture`, `DataTexture`, `VideoTexture`, `CubeTexture` — `60,381 B` raw) with exact-match build assertions (`assertSingleMatch`/`minOriginalChars`) so future Three.js upgrades fail loudly. Optional `P3b`: trim dual-bundled `sketch-spline.ts` display-only helpers if additional headroom is needed.
2. **Lever P1 (`packages/app/src/ui/panel-helpers.ts` & UI consolidation, `-8.0 to -14.0 KB` Br11):** Extend `panel-helpers.ts` with compact declarative row/field/button/status/validation helpers (`parsePositiveLengthMm`, `createLabeledField`, `createButtonRow`, `createStatusBanner`) and migrate repetitive imperative DOM boilerplate across `studio-drawer.ts`, `property-manager.ts`, `property-manager-construct.ts`, `property-manager-m34c.ts`, `machinery-panel.ts`, `horology-panel.ts`, `ribbon.ts`, and `m3-*-drafts.ts` with **100% `data-testid` and visual pixel parity (`0.0000%` diff)**.
3. **Lever P2 (`packages/app/src/worker/cad.worker.ts` deduplication, `-6.0 to -10.0 KB` Br11):** Extract shared worker helpers (`requireKernel`, `withTempShapes`, `withActiveDocumentSolidShape` unifying lines `1727` & `3323`, `packTessellatedMeshPayload`, `respondTransferable`, compact handler dispatch map, and deduplicated `STARTER_SHOP_TOOL_LIBRARY` lookup replacing hardcoded `CAM_TOOLS` tuple) preserving `P-13 = 0` and all error codes 1:1.

---

### 2. Staged Wave 9 Architecture (`Stage 0 -> Phase 9A [Track A || Track B] -> Phase 9B [Track C] -> Close`)

To guarantee mathematical disjointness (`A ∩ B = ∅`) and keep `main.ts`, `ribbon.ts`, `styles.css`, and the atomic Layer 2 golden re-baseline strictly under a single owner, Wave 9 executes in two feature phases after Stage 0:

#### Phase 9A — Parallel Disjoint Feature Tracks (`Track A || Track B`, `A ∩ B = ∅`)
- **Track A (`W9-METROLOGY-CALIBRATION`, `feat/wave-9-track-a`):**
  1. **All 5 Metrology / CAM / Unit Fixes (`A5` §3 & `R12` §3.2):**
     - *Fix #1 (INBOX `#27`):* Update `packages/app/src/ui/cam-panel.ts:38` `'T6: 6mm 2F Ball' -> 'T6: 6mm 3F Ball'` + automated 1:1 `CAM_TOOL_OPTIONS` vs `STARTER_SHOP_TOOL_LIBRARY` contract test.
     - *Fix #2 (`kFactorOverride` + Test 5):* Add optional `mach-sm-kfactor-override` input (`(0.05, 0.95]`) in `machinery-panel.ts`, wire through `SheetMetalPreviewRequestParams` -> `handleBuildSheetMetalPreview()` -> `buildSheetMetalPart()` (`U-07 <= 1e-6 mm`), and flip the Test 5 amber badge to green `'Owner-Calibrated K-Factor (Test 5)'` **only** when explicit override or calibrated profile entry is active.
     - *Fix #3 (Harmonized Stepover Policy — Reconciling `A5` §3.3 & `R12` §3.2):* Remove the silent `Math.max(1.5, params.stepoverMm)` clamp (`cad.worker.ts:4984`). Compute `safeMinStepoverMm = Math.max(0.05, Math.ceil(((y1 - y0) / 400) * 100) / 100)` (`400`-pass interactive cap). Honor `params.stepoverMm` **verbatim** whenever `>= safeMinStepoverMm` (`0` silent clamping); if `< safeMinStepoverMm`, clamp to `safeMinStepoverMm`, report `effectiveStepoverMm`, and emit an explicit warning in `CamGenerateResultPayload.warnings[]` rendered in `data-testid="cam-warnings"` (throw `RangeError` for `<= 0` / non-finite).
     - *Fix #4 (Active Document B-Rep CAM + Explicit Demo Fallback):* Wire Stage 0's `withActiveDocumentSolidShape()` into `3d-parallel` (evaluating `createHybridSurfaceModelFromBRep` + true mesh Z `targetSurfaceFn` for `C-05` gouge checks) and `5-axis-swarf` (Tier 1 `cone`/`cylinder`, Tier 2 ruled `bspline <= 0.02 mm`, Tier 3 drafted planar walls `0.02 < |nz| < 0.98`, avoiding flat `Box 1` U/V tie-break). Add **optional** additive fields `geometrySource?: 'active-document' | 'demo-fallback' | undefined`, `geometrySourceLabel?: string | undefined`, and `effectiveStepoverMm?: number | undefined` on `CamGenerateResultPayload` (keeping existing literal fixtures like `w8-ui.test.ts:127–154` compiling untouched while `cad.worker.ts` ALWAYS populates all 3 fields on live responses). Render `cam-geometry-source-badge` and `cam-warnings` only when `geometrySource === 'demo-fallback'` or `warnings.length > 0` (`P-13 = 0`, `P-17 = 0`).
     - *Fix #5 (Global `mm`/`µm`/`in` Unit Sync) & Panel `M*` Scrub:* Wire `displayUnit: DisplayUnit` into `MachineryPanel`, `HorologyPanel`, and `CamPanel` Tabs 1–2 using `@sjcad/kernel/precision` (`fromCanonicalMm`/`toCanonicalMm`, round-trip `<= 1e-12 mm`, canonical `mm` stored in state & RPCs, zero keystroke double-conversion; `CamPanel` Tab 3 `G21`/`G20` remains independent), and scrub internal `M*` milestone tags from `{cam,machinery,horology}-panel.ts` (`cam-panel.ts:52–53,299`, `machinery-panel.ts:246,389`, `horology-panel.ts:388,561`).
     - *Track A Layer 2 Gate Honesty:* Because Track A adds `mach-sm-kfactor-override` in `10-03` and scrubs `M*` labels in `10`–`12`, Track A enforces **`01`–`09` (`46/46` untouched `0.0000%` PASS)** plus full functional/E2E & full-size primary-model PNG visual inspection of `10`–`12` (`0` console/page/WebGL errors), deferring the single atomic golden PNG refresh of `01`–`13` cleanly to **Phase 9B Track C**. (Stage 0 Seam Prep still enforces **`58/58` `0.0000%` diff**.)
  2. **Persisted `ShopCalibrationProfileV1` Store & Panel (`A5` §4):**
     - Implement `packages/app/src/persistence/shop-calibration-store.ts` (`schemaVersion: '1.0.0'`, `localStorage` shadow + IndexedDB key `sjcad:shop-calibration:v1`, strict bounds validation blocking unverified `cnc.sourceTag: 'owner-calibrated'` unless `airCutVerified === true && couponMaxErrorMm <= 0.05`, `K-08` zero-timestamp leak, JSON export/import & reset) and compact `packages/app/src/ui/calibration-panel.ts` referencing `MEASUREMENT-KIT.md` Tests 1–6.

- **Track B (`W9-FSA-PWA-DOCS`, `feat/wave-9-track-b`, strictly disjoint from Track A):**
  1. **Progressive File System Access API (`packages/app/src/persistence/file-io.ts`, `<= 1.4 KB` Br11, `R12` §3.3A):** `LocalFileIoController` wrapping `showOpenFilePicker`, `showSaveFilePicker` (remembered `FileSystemFileHandle` for in-place `Ctrl+S`), `showDirectoryPicker` (Shop Output Folder w/ `readwrite` permission verification), drag-and-drop `.sjcad.json` helper, and `launchQueue` consumer — deterministically routing `navigator.webdriver === true` and non-Chromium browsers to existing Blob/`<input>` fallbacks so all E2E tests stay 100% deterministic.
  2. **Hardened PWA Assets (`packages/app/public/`, `packages/app/pwa-sw-plugin.ts`, `R12` §3.3B):** Deterministic `icon-192.png` & `icon-512.png`, updated `manifest.json` (`id`, `description`, PNG icons `any maskable`, `file_handlers` for `.sjcad.json`), and `.png` precaching in `pwa-sw-plugin.ts` (`dist/sw.js < 5,000 B`).
  3. **Zero-Dependency Loopback Server (`scripts/serve-dist.mjs`, `+0 B` App JS, `R12` §3.3C):** Node `>= 22` built-ins only (`127.0.0.1:4173`, `--port`, `--host`, `--open`, path-traversal `403` jail, `COOP`/`COEP`/`CORP`/`nosniff`, `application/wasm`, immutable `/assets/*` cache, Secure Context warning for non-loopback hosts, missing-`dist` exit `1`).
  4. **`v1.0.0-rc.1` User Documentation (`README.md`, `CHANGELOG.md`, `docs/USER-GUIDE.md`, `+0 B` App JS, `R12` §4.2):** Zero agent jargon, verified metrics only (`97/112`, `MEASUREMENT-KIT.md` Tests 1–6), and strict License Honesty Lock (zero fabricated OSS license).

#### Phase 9B — Sole Ribbon, Wiring & Atomic Layer 2 Re-Baseline Integrator (`Track C`)
- **Track C (`W9-RIBBON-UX-AND-V1-WIRE`, `feat/wave-9-track-c`, branched off post-Phase-9A `main`):**
  1. **First-Class 9-Tab Ribbon Workbench & Remaining `M*` Label Scrub (`R12` §3.1):** Widen `RibbonTab` (`state.ts`) to `SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`; delete all 5 off-screen overflow CSS rules (`styles.css:3235–3571`) and `[data-testid="ribbon-panel-inspect"] { overflow-y: auto; }`; scrub all remaining internal `M*` milestone tags from visible UI titles/tooltips across `ribbon.ts` AND `{assembly-panel,studio-drawer,surface-analysis-panel,sketch-advanced-popover}.ts` (label-only edits on those 4 panels, zero logic changes — combining with Track A's scrub of `{cam,machinery,horology}-panel.ts` for **0 `M*` strings anywhere in v1.0 UI**); preserve every existing panel-launch `data-testid` uniquely (`1×` in DOM) with 1-click vertical tab auto-open; add `inspect-open-calibration-btn` (`INSPECT`) and `file-shop-folder-btn` (`EXPORT`).
  2. **Live Main-Thread Wiring (`main.ts`):** Wire Track A's `CalibrationPanel` + global `displayUnit` sync into `MachineryPanel`/`HorologyPanel`/`CamPanel`, and wire Track B's `file-io.ts` (`Open`, `Save`, `Shop Output Folder`, viewport drag-and-drop, and `launchQueue`).
  3. **Test Updates & Atomic Layer 2 Golden Re-Baseline:** Update tab clicks in `w8-ui.test.ts:255`, `e2e/{w5..w8,m4-ui-2}.spec.ts`, and `handson/scripts/{08..12}.handson.ts`; add `13-w9-daily-shop-ux.handson.ts` (`0` `window.__*` hooks); execute ONE atomic `golden(wave-9): ...` re-baseline across `01`–`13` with primary-model full-size visual inspection and `npm run test:handson:prove-failure` (`PROVED_FAIL`).
  4. **Hard Final Bundle Gate:** **`P-18 <= 492,000 B`** (`>= 8,000 B` reserve below `500,000 B`, strictly `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`).

#### Stage Close (`chore/wave-9-close`)
- Bump all 8 `package.json` files uniformly `0.0.1 -> 1.0.0-rc.1` + `npm install --package-lock-only`; add `"start": "node scripts/serve-dist.mjs"` to root `package.json`.
- Clean 4 minor doc-hygiene drifts (`MASTER-ROADMAP.md:82`, `CURRENT-STATE.md` commit SHA, `OWNER-INPUTS.md` §8 closed-milestone "Blocks" labels -> Post-M7 Shop Calibration, `ADR 011` §8 lifted `P-07` waiver & `occt-wasm@5.18.6-sjcad.1`).
- Run full desktop `npm run verify`, `npm run test:coverage`, `npm run bench -- --check-regression`, and `npm run test:handson`; certify Dual `@jay` + `@hamilton` Brief `H5` PASS; move INBOX `#27` to `Processed Injected Notes`; advance `NEXT-CHAT.md` to Wave 10.

---

### 3. Reconciled Wave 9 `P-18` Brotli `q=11` Budget Table (`A5` §2.3 — Immutable `500,000 B` Preserved)

| Stage / Track | Scope | Est. Br11 Delta | Cumulative App JS | Margin vs `500,000 B` | Hard Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`3bfa14d`)** | `cad.worker` `283,070 B` + `index` `189,863 B` + `occt-wasm` `22,950 B` | — | `495,883 B` | `4,117 B` | Verified |
| **Stage 0 (`chore/wave-9-seam-prep`)** | Lever P3 (`1R`, `-5.5 to -8.5 KB`) + Lever P1 (`panel-helpers.ts`, `-8 to -14 KB`) + Lever P2 (`cad.worker.ts`, `-6 to -10 KB`) + opt. `P3b` | **`-21,000 to -35,000 B`** | **`~461,000–474,800 B`** | **`>= 25,000 B`** | **`<= 475,000 B`** (`58/58` `0.0000%` diff) |
| **Phase 9A — Track A (`W9-METROLOGY-CALIBRATION`)** | 5 metrology/unit/active-B-Rep fixes + `ShopCalibrationProfileV1` store & `CalibrationPanel` | `+2,500 to +7,000 B` *(unwired in `main.ts` until 9B)* | `<= 482,000 B` | `>= 18,000 B` | **`<= Stage0 + 11,000 B`** |
| **Phase 9A — Track B (`W9-FSA-PWA-DOCS`)** | `file-io.ts` *(unwired until 9B)*, PNG icons + `manifest.json`, `pwa-sw-plugin.ts`, `serve-dist.mjs`, user docs | `+0 B` App JS (`sw.js +40 B`) | `<= 475,000 B` | `>= 25,000 B` | **`<= Stage0 + 4,000 B`**, `sw.js < 5,000 B` |
| **Phase 9B — Track C (`W9-RIBBON-UX-AND-V1-WIRE`) & Close** | 9-tab Ribbon, overflow/tag cleanup, live Track A + Track B wiring in `main.ts`, atomic Layer 2 re-baseline (`01`–`13`), `1.0.0-rc.1` close | Integrated net `+9,500 to +16,500 B` over Stage 0 | **`~475,000–491,500 B`** | **`>= 8,000 B`** | **Hard Final Gate: `<= 492,000 B`** (`3` `.js` assets, `4,620,162 B` WASM) |

---

### 4. Mandatory Dual Build-Gate Sign-Off (`@jay` + `@hamilton` Brief `H5`)
No Wave 9 PR (`chore/wave-9-seam-prep`, `feat/wave-9-track-a`, `feat/wave-9-track-b`, `feat/wave-9-track-c`, or `chore/wave-9-close`) merges without **BOTH**:
- **`@jay` (`jay-verifier`) — `CERTIFIED PASS`:** Strict Disjoint File Ownership (`git diff --name-only`), `npm run verify` (`0` errors/warnings/skipped, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations, `E-01`/`E-03`/`E-05`, `P-13 = 0`, `P-17 = 0`), immutable `scripts/check-bundle-size.mjs` untouched, hard `P-18` caps, Layer 2 verification (`58/58` `0.0000%` on Stage 0; atomic `01`–`13` PASS + `PROVED_FAIL` on Track C), and green Layer 3 CI.
- **`@hamilton` (`hamilton-analyst`) — Pillar 3 Brief `H5` `METROLOGY & CONVERSION CERTIFIED PASS` (`A5` §5):** Exact `Lever 1R` assertions & `0.0000%` equivalence on Stage 0; all 5 metrology/unit/stepover/active-B-Rep fixes + `ShopCalibrationProfileV1` bounds & `K-08` determinism on Track A; 1:1 byte parity via FSA/Blob & loopback COOP/COEP server + zero fabricated claims/licenses on Track B; full integrated daily-shop UX & `<= 492,000 B` certification on Track C & Close.

---

### 5. Post-Wave 9 Sequenced Backlog (Locked Road Ahead)
1. **Wave 10 — 13 Golden Projects E2E Acceptance + Priority `G-11` & `S-06` Expansion:**
   - Complete blank-document-to-shop-file E2E & metrology verification suites for all remaining Golden Projects (`MG-4` cast buckle STL/3MF + draft + shrink, `HG-1` watch case, real out-of-git Voron 2.4 `MG-5` import benchmark, and Leather `LG-1`/`3`/`4`/`5` end-to-end 3D/UI pipelines).
   - Ship **Configurations & Design Tables (`G-11` #1 / `OR-05`)** enabling 1-click batch export across full belt/part size families on top of `parameter-bindings.ts`, plus evaluate/promote **`S-06`** (`1,000`-var sketch via `PERF-1a`'s sparse `LDL^T` solver).
2. **Wave 11 — 100% Non-Gap Scorecard Closure (`97 -> 105/112`) & Quality Ratchets:**
   - Wire `Q-01` (StrykerJS + Phase 2A headless domain expansion), `Q-02` (V8 coverage + floor ratchets), `Q-04` (ESLint + full deletion of `eslint.baseline.mjs`), and `Q-05` (Layer 2 hands-on report) into `run-benchmarks.mjs`.
   - Add `macos-latest` & `windows-latest` `K-08` determinism CI jobs closing **`E-02`** (`25/25` Lead Score!).
   - Execute out-of-git external corpora replay for **`X-03`** (NIST MBE PMI), **`X-05`** (ABC-1000), and **`F-02`** (real Fusion 360 Gallery translator), completing `105/112` (`100%` non-gap) for final `v1.0.0` GA stamp.
3. **Async Owner Shop Calibration Intake (Unblocked Anytime):** Whenever the owner runs `MEASUREMENT-KIT.md` Tests 1–6, finalizes `OR-08` CNC/laser/DLP machine models, or receives FH's `NIHSG 20-30` reply, values load directly into Wave 9's `ShopCalibrationProfileV1` UI (zero software rewrite required).

---

## Consequences
- **Positive:** Resolves the `4,117 B` `P-18` ceiling cleanly without weakening any ADR `011` budget, turns all 9 CAD/CAM workbenches into first-class 1-click shop tools, makes CAM machine active user B-Rep solids with zero silent clamping, ships native-grade Chromium FSA file workflows + offline PWA + `npm run start` + `v1.0.0-rc.1` user docs, and establishes a clear Wave 10–11 path to `v1.0.0` GA.
- **Risks & Mitigations:**
  - *Stage 0 `P-18` reclamation shortfall:* Mitigated by `Lever 1R` (`60.4 KB` raw dead `three.core.js` classes) + P1 (`546.6 KB` raw UI) + P2 (`203.5 KB` raw worker) + optional `P3b` (`sketch-spline.ts`), with a hard Stage 0 exit gate `<= 475,000 B` before Phase 9A branches.
  - *Playwright E2E hangs on native OS FSA pickers:* Mitigated deterministically by routing `navigator.webdriver === true` in `file-io.ts` to Blob/`<input>` fallbacks while unit-testing FSA branches via mocked `window` handles.
  - *Golden churn across parallel UI tracks:* Mitigated by staging Phase 9A (`Track A || Track B`, `A ∩ B = ∅`, zero `ribbon.ts`/`styles.css`/`main.ts` edits) ahead of sole Phase 9B integrator `Track C` (one atomic Layer 2 golden re-baseline).
