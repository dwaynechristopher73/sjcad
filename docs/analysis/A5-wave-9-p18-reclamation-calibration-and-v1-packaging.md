# SJ Cad Analysis A5 — Wave 9 Immutable `P-18` Headroom Reclamation, Metrology & Shop-Calibration Hardening, and `v1.0.0-rc.1` Packaging Gate

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Engineer Analyst)
- **Date:** 2026-11-28
- **Branch & Verified Base Commit:** `docs/plan-wave-9` (branched from clean `main` `3bfa14d`, Milestone 7 `100%` complete green: `689/689` Vitest across `130` files, `27/27` Playwright E2E, `58/58` desktop Layer 2 `01`–`12` PASS, `97/112` scorecard `97/97 PASS`, `P-18 = 495,883 B / 500,000 B` App JS across strictly `3` `.js` assets [`4,117 B` direct reserve], `4,620,162 B` Kernel WASM, `dist/sw.js = 2,315 B`)
- **Cross-Verified Companion:** [R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md](../research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md) (`@franklin-researcher`)
- **Target Audience:** John Adams (`@adams-planner` — `ADR 019`, `WAVE-9-MANIFEST.md` & Disjoint Track Briefs), George Washington & Continental Army (`@washington` / `@continental-builder` — Stage 0 Seam Prep & Wave 9 tracks), John Jay (`@jay-verifier` — Layer 1–3 QA certification)
- **North Star & `P-18` Lock (Owner-Confirmed 2026-11-28):** `docs/architecture/NORTH-STAR.md` remains `100%` immutable. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, recursive sum of all `*.js` / `*.wasm` in `packages/app/dist/assets/`, static Brotli `q=11`) remains **100% immutable and unweakened**. Strictly **`3` `.js` assets**, **`0` WASM rebuild (`4,620,162 B`)**, and **`dist/sw.js < 5,000 B`** hold through `v1.0.0-rc.1`.
- **Empirical Measurement Note:** Raw & `gzip -9` byte counts and static symbol/AST audits below were measured directly on live `packages/app/dist/assets/` (`db5a069` / `3bfa14d`), `node_modules/{three,occt-wasm}`, and `packages/{app,kernel}/src/` (`0` source edits). Baseline static Brotli `q=11` figures are verified from `2026-11-28-wave-8-close.md` / `2026-11-28-db5a069-desktop.json` (`495,883 B` total); projected Wave 9 Brotli `q=11` deltas are calibrated from empirical `Br11/gzip9` compression ratios (`0.81–0.83×` for `index` / `cad.worker`) and **MUST be verified by `node scripts/check-bundle-size.mjs` on Stage 0 Seam Prep before Wave 9 feature tracks branch**.

---

## 1. Executive Verdict & Go/No-Go Gate Matrix

### Binary Verdict on Stage 0 `P-18` Reclamation: **MANDATORY (`<= 475,000 B` BEFORE ANY WAVE 9 FEATURE TRACK BRANCHES)**

### Overall Verdict: **CONDITIONAL GO FOR WAVE 9 (`v1.0.0-rc.1`) — Stage 0 Levers P3+P1+P2 Reclamation (`-21 to -35 KB` -> `<= 475,000 B`), All 5 Metrology/CAM/Unit Loose Ends Closed, Persisted `ShopCalibrationProfile` (`schemaVersion: '1.0.0'`), Tests 5–6 in `MEASUREMENT-KIT.md`, and Final Cap `<= 492,000 B`**

1. **Why Stage 0 Reclamation Is Non-Negotiable:**
   - Live `main` sits at **`495,883 B / 500,000 B`** (**`4,117 B` / `0.82%`** margin). All Wave 8 `TIER-C-MAX` plugin transforms (`1H-d`, `1I`, `1J`, `1M`, `1O`, `1N`, `1Q`) and both ADR 018 fallback valves (`Valve 1: M7.1-CORE-SUBSET`, `Valve 2: Lever 1B+`) are **already spent**.
   - Wave 9's owner-approved features — first-class 9-tab Ribbon Workbench + removing `M*` tags, active document B-Rep CAM wiring (`3d-parallel`/`5-axis-swarf`), closing all 5 metrology/unit loose ends, persisted `ShopCalibrationProfile` UI, and progressive File System Access (FSA) API + drag-and-drop — require **`+9.5 to +15.0 KB` Brotli `q=11`** net across `index` + `cad.worker` (while external `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md`, `scripts/serve-dist.mjs`, and PNG icons cost **`+0 B`** App JS).
   - Executing Wave 9 without Stage 0 reclamation would hit **`505,400–510,900 B` -> guaranteed `P-18 FAIL`**!
2. **Empirically Proven Reclamation Inventory (`-21.0 to -35.0 KB` Br11, ZERO `P-18` Weakening):**
   - **Lever P3 (`three-browser-vite-plugin.ts` Lever `1R` + Dual-Bundle Check — `-6.0 to -10.0 KB` Br11):** Live inspection of `packages/app/dist/assets/index-P_Mg4EOc.js` proved **`60,441 B` raw** of dead `three.core.js` classes STILL ship in production (`BatchedMesh` **`41,946 B`**, `SkinnedMesh` `7,357 B`, `Data3DTexture` `2,643 B`, `DepthTexture` `2,562 B`, `DataTexture` `2,148 B`, `VideoTexture` `2,107 B`, `CubeTexture` `1,618 B`, `ArrayCamera` `518 B`, `Bone` `266 B`), while `occt-wasm/dist/index.js` has **`0` unpruned unused methods** (`100` already pruned, `122` active). Stubbing those 7 dead `three.core.js` classes (`Lever 1R`) requires **`0` app source edits** and carries `0` visual risk. In addition, `precision-profile.ts`, `sketch-schema.ts`, and `sketch-spline.ts` (`20,352 B` raw) are currently dual-bundled across `index` + `cad.worker`.
   - **Lever P1 (`packages/app/src/ui/` Schema-Driven Consolidation — `-8.0 to -14.0 KB` Br11):** Thirteen UI source modules total **`546,613 B` raw / `105,145 B` gzip9** with **`1,013` imperative `createEl(` calls** and **`134` `addEventListener(` calls** (`studio-drawer.ts` `83.2 KB`, `property-manager.ts` `70.7 KB`, `property-manager-construct.ts` `68.2 KB`, `ribbon.ts` `51.5 KB`, `machinery-panel.ts` `40.5 KB`, `property-manager-m34c.ts` `40.1 KB`, `horology-panel.ts` `36.1 KB`). Extending `panel-helpers.ts` (`4.6 KB`) with compact declarative field/section/button-row/status builders eliminates redundant imperative DOM plumbing while preserving `100%` `data-testid` contracts.
   - **Lever P2 (`packages/app/src/worker/cad.worker.ts` Deduplication — `-6.0 to -10.0 KB` Br11):** `cad.worker.ts` alone is **`5,644` LOC / `203,527 B` raw / `48,656 B` gzip9** (`~28–30 KB` Br11) with `43` `postMessage` response wrappers, `52` validation throws, `34` `Float32Array` packers, `14` manual `releaseShape` sites, and duplicated tool/demo builders (`CAM_TOOLS` tuple at `L4875–4881`). Factoring shared worker helpers (`withTempShapes`, `packMeshTransfer`, `respondOk`, compact dispatch table) shrinks the `283,070 B` worker chunk cleanly.
   - **Stage 0 Hard Gate:** **`<= 475,000 B`** (`>= 25,000 B` headroom below immutable `500,000 B`). **Final Wave 9 Hard Gate:** **`<= 492,000 B`** (`>= 8,000 B` safety reserve below immutable `500,000 B`).

### Go/No-Go Gate Matrix

| Gate / Requirement | Target / Invariant | Verified `main` (`3bfa14d`) | Wave 9 Stage 0 / Final Cap | Status | Owner |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (**immutable**; `3` `.js` assets) | `495,883 B` (`4,117 B` margin) | Stage 0 **`<= 475,000 B`** (`>= 25 KB` margin) -> Final **`<= 492,000 B`** (`>= 8 KB` margin) | **WARN -> PASS** | Stage 0 / Wave 9 Tracks |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` | `4,620,162 B` (`379.8 KB` margin) | **`4,620,162 B`** (`0` WASM rebuild in Wave 9) | **PASS** | All Tracks |
| **PWA `dist/sw.js` & Icons** | `sw.js < 5,000 B`, COOP/COEP offline (`E-01`) | `2,315 B`, SVG icon only | `~2,450 B < 5,000 B`, `192/512` PNG + `file_handlers` | **PASS** | Track C (`Packaging`) |
| **5 Metrology / CAM Loose Ends** | `0` label/clamp/unit/proxy defects | 5 non-blocking defects open | `5/5` closed (`cam-panel.ts:38`, `kFactorOverride`, stepover, active B-Rep, global `mm`/`µm`/`in`) | **PASS** | Track B (`Metrology`) |
| **Shop Calibration Profile** | `schemaVersion: '1.0.0'`, exact `mm` storage, `0` silent uncalibrated overwrite | No unified calibration UI | Local persisted + JSON import/export + Tests 1–6 provenance (`reference-default` vs `owner-calibrated`) | **PASS** | Track B (`Metrology`) |
| **`MEASUREMENT-KIT.md` Tests 1–6** | Tests 1–6 complete & matching UI badges | Tests 1–4 only (Test 5 orphaned!) | **Tests 5 & 6 appended** on `docs/plan-wave-9` (COMPLETE) | **PASS** | `@hamilton-analyst` |
| **Zero-Dep `npm run start` Server** | COOP/COEP headers, `127.0.0.1` loopback, `0` new deps | `vite preview` only | `scripts/serve-dist.mjs` (`+0 B` App JS, `0` npm deps) | **PASS** | Track C (`Packaging`) |

---

## 2. Pillar 1 — Empirical `dist/assets/` Breakdown & `P-18` Reclamation Plan (`<= 475,000 B` -> `<= 492,000 B`)

### 2.1 Live Measured `packages/app/dist/assets/` Inventory (`db5a069` / `3bfa14d`)

| Asset (`packages/app/dist/assets/`) | Kind | Raw Bytes | `gzip -9` Bytes | Brotli `q=11` Bytes (`P-18`) | `Br11 / gz9` Ratio | Share of App JS |
| :--- | :---: | ---: | ---: | ---: | :---: | ---: |
| `cad.worker-zaW3jiA1.js` | `JS` | `1,209,217 B` | `350,670 B` | **`283,070 B`** | `0.807` | `57.08%` |
| `index-P_Mg4EOc.js` | `JS` | `878,645 B` | `228,815 B` | **`189,863 B`** | `0.830` | `38.29%` |
| `occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | `25,609 B` | **`22,950 B`** | `0.896` | `4.63%` |
| **App JS Total (`P-18`)** | **`JS`** | **`2,159,388 B`** | **`605,094 B`** | **`495,883 B`** | **`0.820`** | **`100.00%`** |
| `occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | `6,576,084 B` | **`4,620,162 B`** | `0.703` | — |
| `index-D-u5Sy_R.css` *(non-JS)* | `CSS` | `51,629 B` | `9,058 B` | — | — | *(excluded from `P-18`)* |
| `dist/sw.js` *(root, non-assets)* | `SW` | `2,315 B` | — | — | — | Limit `< 5,000 B` (`PASS`) |

*(Reminder: `scripts/check-bundle-size.mjs:100–126` recursively sums EVERY `*.js` file inside `packages/app/dist/assets/`. Dynamic `import()` code-splitting does **NOT** reduce `P-18`; it adds chunk wrappers and reduces Brotli dictionary sharing. Strictly **`3` `.js` assets** must be preserved.)*

### 2.2 Detailed Empirical Target Inventory for Levers P1, P2 & P3

#### Lever P3 — Second-Pass Three.js Plugin Pruning (`Lever 1R`) & Dual-Bundle / OCCT Hygiene
Empirical live probe against `packages/app/dist/assets/index-P_Mg4EOc.js`, `cad.worker-zaW3jiA1.js`, `node_modules/three/build/three.core.js`, and `node_modules/occt-wasm/dist/index.js`:

1. **Confirmed Dead `three.core.js` Classes Still Shipping in `index-P_Mg4EOc.js` (`Lever 1R` in `packages/app/three-browser-vite-plugin.ts`):**
   Static grep of `packages/app/src/**` confirms strictly `36` `THREE.*` symbols (`Mesh`, `InstancedMesh`, `Line`, `LineLoop`, `LineSegments`, `Points`, `Group`, `Scene`, `Object3D`, `BufferGeometry`, `BufferAttribute`, `Float32BufferAttribute`, `EdgesGeometry`, `MeshStandardMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `PointsMaterial`, `DirectionalLight`, `HemisphereLight`, `PerspectiveCamera`, `OrthographicCamera`, `Camera`, `WebGLRenderer`, `Raycaster`, `Color`, `Vector2`, `Vector3`, `Matrix4`, `Quaternion`, `Plane`, `MathUtils`, `MOUSE`, `DoubleSide`, `SRGBColorSpace`). Zero uses exist for any class below:

   | Dead `three.core.js` Class | Verified in `index-*.js`? | Raw Size in `three.core.js` | Safe Exact-Contract Stub (`three-browser-vite-plugin.ts`) |
   | :--- | :---: | ---: | :--- |
   | **`BatchedMesh`** | **YES** | **`41,946 B`** | `class BatchedMesh extends Mesh { constructor() { super(); this.isBatchedMesh = true; } dispose() {} }` |
   | **`SkinnedMesh`** | **YES** | **`7,357 B`** | `class SkinnedMesh extends Mesh { constructor(g, m) { super(g, m); this.isSkinnedMesh = true; this.bindMode = AttachedBindMode; this.bindMatrix = new Matrix4(); this.bindMatrixInverse = new Matrix4(); } bind() {} pose() {} normalizeSkinWeights() {} }` |
   | **`Data3DTexture`** | **YES** | `2,643 B` | `class Data3DTexture extends Texture { constructor(d=null,w=1,h=1,dp=1){ super({data:d,width:w,height:h,depth:dp}); this.isData3DTexture=true; } }` |
   | **`DepthTexture`** | **YES** | `2,562 B` | `class DepthTexture extends Texture { constructor(w,h){ super({width:w,height:h}); this.isDepthTexture=true; } }` |
   | **`DataTexture`** | **YES** | `2,148 B` | `class DataTexture extends Texture { constructor(d=null,w=1,h=1){ super({data:d,width:w,height:h}); this.isDataTexture=true; } }` |
   | **`VideoTexture`** | **YES** | `2,107 B` | `class VideoTexture extends Texture { constructor(v){ super(v); this.isVideoTexture=true; } update(){} }` |
   | **`CubeTexture`** | **YES** | `1,618 B` | `class CubeTexture extends Texture { constructor(i=[]){ super(i); this.isCubeTexture=true; } }` |
   | **Subtotal `Lever 1R`** | **7 classes** | **`60,381 B` raw** | **Est. `-5,500 to -8,500 B` Br11 (`0` app source edits, `0.0000%` visual diff)** |

2. **`occt-wasm/dist/index.js` Audit (Zero Phantom Savings):**
   - Verified empirically: `222` `OcctKernel` methods total -> `100` already pruned by `packages/app/occt-wasm-vite-plugin.ts`, `122` actively called by `packages/kernel/src/adapter/occt-wasm-kernel.ts`, **`0` unpruned unused methods**. Do **not** budget OCCT TS wrapper savings.
3. **Dual-Bundled `@sjcad/kernel` Subpath Audit (`index` vs `cad.worker`):**
   - Confirmed present in **both** `index-P_Mg4EOc.js` AND `cad.worker-zaW3jiA1.js`: `precision-profile.ts` (`7,207 B` raw / `2,041 B` gz9), `sketch-schema.ts` (`15,875 B` raw / `3,561 B` gz9), and **`sketch-spline.ts` (`20,352 B` raw / `5,294 B` gz9)**.
   - Confirmed main-thread heavyweights inside `index`: `sketch-modify.ts` (`116,828 B` raw / `21,360 B` gz9) and `sketch-project-text.ts` (`37,151 B` raw / `9,863 B` gz9).
   - **Actionable Lever `P3b`:** Keep `precision-profile.ts` & `sketch-schema.ts` shared (tiny & hot), but strip any dead helper functions inside `sketch-spline.ts` unused by main-thread overlay rendering (splitting `evaluateSplineDisplayPolyline` into a lean `< 3 KB` subpath if `sketch-spline.ts` is pulled solely for polyline sampling -> est. **`-1,500 to -2,500 B` Br11**, `Unverified — needs spike`).

#### Lever P1 — Declarative Schema-Driven UI Consolidation (`packages/app/src/ui/`)
Empirical measurement of the 13 largest UI source files (`546,613 B` raw / `105,145 B` gzip9; **`1,013` `createEl(` calls**, **`134` `addEventListener(` calls**):

| UI Module (`packages/app/src/ui/`) | Raw Bytes | `gzip -9` | `createEl` / Listeners | Concrete P1 Refactor Target |
| :--- | ---: | ---: | :---: | :--- |
| `studio-drawer.ts` | `83,237 B` | `16,023 B` | `298` / `34` | Migrate repeated form rows, select/number fields, action button bars, and tab strip onto shared `panel-helpers.ts` builders |
| `property-manager.ts` | `70,655 B` | `11,243 B` | `129` / `16` | Replace duplicated numeric+unit row builders, checkbox/select/toggle groups, and validation alert setters with declarative field descriptors |
| `property-manager-construct.ts` | `68,220 B` | `11,833 B` | `99` / `13` | Share identical PM section/field/axis-picker factory with `property-manager.ts` and `property-manager-m34c.ts` |
| `ribbon.ts` | `51,485 B` | `9,834 B` | `124` / `16` | Data-driven 9-tab workbench descriptor table (simultaneously enables Wave 9 first-class Ribbon promotion!) |
| `machinery-panel.ts` | `40,492 B` | `8,757 B` | `98` / `16` | Replace manual labeled input rows & status cards with `panel-helpers.ts` `createFieldRow` / `createActionButton` |
| `property-manager-m34c.ts` | `40,060 B` | `6,598 B` | `65` / `6` | Share declarative PM field renderer from `panel-helpers.ts` |
| `horology-panel.ts` | `36,084 B` | `7,638 B` | `68` / `11` | Replace manual labeled input/select rows & badge helpers with `panel-helpers.ts` |
| `m3-construct-drafts.ts` / `m34c-drafts.ts` / `m3-dressing-drafts.ts` | `105,803 B` | `20,107 B` | `0` / `0` | Consolidate repeated positive-length / finite-number / unit-parse validators into 1 shared `parsePositiveLengthMm()` helper |
| `surface-analysis-panel.ts` / `assembly-panel.ts` / `cam-panel.ts` | `50,577 B` | `13,112 B` | `134` / `18` | Already compact; align onto extended `panel-helpers.ts` (`createLabeledField`, `createButton`, `createStatusBox`) |
| **Subtotal Lever P1** | **`546,613 B`** | **`105,145 B`** | **`1,013` / `134`** | **Target `15–22%` raw reduction -> Est. `-8,000 to -14,000 B` Br11 (`100%` `data-testid` parity)** |

#### Lever P2 — `cad.worker.ts` Deduplication & Shared Helpers (`packages/app/src/worker/cad.worker.ts`)
Empirical measurement of `cad.worker.ts`: **`5,644` LOC / `203,527 B` raw / `48,656 B` gzip9** (`~28–30 KB` Br11 inside `cad.worker-zaW3jiA1.js`):

- **Top Handler Regions:** `handleRequest` (`421` LOC / `16.2 KB`), `handleRunSurfaceAnalysis` (`388` LOC / `15.2 KB`), `handleBuildInstancedPreview` (`400` LOC / `14.7 KB`), `handleBuildHorologyPart` (`292` LOC / `12.3 KB`), `handleExportHg2Handoff` (`288` LOC / `12.0 KB`), `handleBuildHg2Pair` (`296` LOC / `11.3 KB`), `handleExportTier13D` (`241` LOC / `9.5 KB`), `handleRunAssemblyInterference` (`237` LOC / `8.2 KB`), `handleEvaluateHorologyFits` (`189` LOC / `8.1 KB`), `handleSketchSolvePreview` (`266` LOC / `7.8 KB`), `handleGenerateCamToolpath` (`194` LOC / `7.7 KB`).
- **Measured Repetition Hotspots:** `43` `postMessage(` blocks, `52` validation `throw new` guards, `34` `new Float32Array` packing blocks, `9` `try/finally` + `14` `releaseShape` cleanup loops, and duplicated tool definitions (`CAM_TOOLS` at `L4875–4881` duplicating `STARTER_SHOP_TOOL_LIBRARY`!).
- **Concrete P2 Refactors (Est. `-6,000 to -10,000 B` Br11):**
  1. Introduce `withTempShapes<T>(kernel, fn)` & `requireKernel()` helpers replacing duplicated `try/finally` + null-kernel checks.
  2. Introduce `packTessellatedMeshPayload(mesh)` & `respondTransferable(id, type, result, buffers)` unifying all `43` `postMessage` & `Float32Array` transferables blocks.
  3. Replace the `421`-LOC `switch (request.type)` wrapper with a compact handler lookup map + unified `Error` serialization (`CamValidationError`/`ParameterError`/`DocumentMigrationError`/`TopologyOperationError` codes preserved 1:1).
  4. Deduplicate `CAM_TOOLS` by referencing compact tool descriptors directly from `@sjcad/cam` (eliminating the exact duplication that caused the `'2F Ball'` vs `'3F Ball'` bug!).
  5. Deduplicate repeated inline 3D box/cylinder/gear demo-assembly construction blocks shared across `handleBuildHg2Pair` / `handleExportHg2Handoff` / `handleBuildInstancedPreview`.

### 2.3 Reconciled Wave 9 `P-18` Budget Allocation Table (`<= 475,000 B` Stage 0 -> `<= 492,000 B` Final)

| Phase / Track | Target Chunk(s) & Scope | Est. Br11 Delta | Cumulative App JS | Margin vs `500,000 B` | Hard Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`3bfa14d`)** | `cad.worker` `283,070 B` + `index` `189,863 B` + `occt-wasm` `22,950 B` | — | **`495,883 B`** | `4,117 B` | Verified (`check:bundle`) |
| **Stage 0 Seam Prep (`chore/wave-9-seam-prep`)** | **Lever P3 (`Lever 1R` 7 dead `three.core.js` classes)** (`-5.5 to -8.5 KB`) + **Lever P1 (`panel-helpers.ts` UI consolidation)** (`-8.0 to -14.0 KB`) + **Lever P2 (`cad.worker.ts` deduplication)** (`-6.0 to -10.0 KB`) + **optional `P3b` `sketch-spline` trim** (`-1.5 to -2.5 KB`) | **`-21,000 to -35,000 B`** | **`~461,000–474,800 B`** | **`>= 25,000 B`** | **Hard Stage 0 Gate: `<= 475,000 B`** (`3` `.js` assets, **`58/58 PASS`** `01`–`12` `0.0000%` golden diff, `0` WASM rebuild, `P-13 = 0`) |
| **Track A — First-Class 9-Tab Ribbon Workbench (`R12`)** | Data-driven 9-tab ribbon (`SOLID \| SKETCH \| LEATHER \| ASSEMBLY \| MACHINERY \| HOROLOGY \| CAM \| INSPECT \| EXPORT`), remove `M*` labels & `left: 1120–1320px` overflow strips, atomic Layer 2 golden re-baseline | **`-1,000 to +1,500 B`** *(data-driven ribbon often net-negative!)* | `<= 476,500 B` | `>= 23,500 B` | **Track A Cap: `<= +2,000 B`** over Stage 0 |
| **Track B — Metrology Fixes, Active B-Rep CAM, Global Unit Sync & `ShopCalibrationProfile`** | Close all 5 metrology loose ends (`cam-panel.ts:38`, `kFactorOverride`, stepover floor, active B-Rep CAM `3d-parallel`/`5-axis-swarf`, Wave 6–8 `mm`/`µm`/`in` sync) + persisted `ShopCalibrationProfile` UI & JSON import/export | **`+6,500 to +10,500 B`** *(`~+4.0–6.5 KB` `index` + `~+2.5–4.0 KB` `worker`)* | `<= 487,000 B` | `>= 13,000 B` | **Track B Cap: `<= +11,000 B`** over Stage 0 |
| **Track C — FSA API, Hardened PWA (`192/512` PNG + `file_handlers`), `scripts/serve-dist.mjs`, `v1.0.0-rc.1` Docs** | Progressive FSA API (`showOpenFilePicker`/`showSaveFilePicker`/`showDirectoryPicker` + Blob fallback + drag-and-drop: `~+2.0–3.5 KB` `index`), PNG icons (`+0 B` JS), `manifest.json` `file_handlers` (`+0 B` JS), `scripts/serve-dist.mjs` (`+0 B` JS), `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md` (`+0 B` JS) | **`+2,000 to +3,500 B`** | **`~483,000–490,500 B`** | **`>= 9,500 B`** | **Track C Cap: `<= +4,000 B`** over Stage 0; **Final Wave 9 Close Hard Gate: `<= 492,000 B`** (`>= 8,000 B` margin below `500,000 B`, `3` `.js` assets, `dist/sw.js < 5,000 B`) |

*(Note: If Stage 0 achieves `<= 468,000 B` — realistic with `Lever 1R` + full P1/P2 — Wave 9 Close even gains enough room to optionally re-expose additional `M7.1` starter tools like drill/thread-mill/laser/drag-knife in `CamPanel` ONLY IF `P-18 <= 492,000 B` holds.)*

---

## 3. Pillar 3 — Exact Metrology & Shop-Safety Specifications for All 5 Wave 5–8 Loose Ends

Every fix below is mandatory in Wave 9 Track B and gated by `@hamilton-analyst` Brief `H5`:

### 3.1 Defect #1 — INBOX `@hamilton` #27 (`packages/app/src/ui/cam-panel.ts:38`)
- **Verified Defect:** `CAM_TOOL_OPTIONS[3]` displays `{ value: 'endmill-ball-6mm', label: 'T6: 6mm 2F Ball' }`, contradicting `packages/cam/src/library/tool-library.ts:325–334` and `packages/app/src/worker/cad.worker.ts:4880` (`'6.0 mm 3F Ball Carbide Endmill'`, `fluteCount: 3`).
- **Mandatory Fix:** Update label to `'T6: 6mm 3F Ball'` AND add a pure-Node contract test in `packages/app/tests/w8-ui.test.ts` verifying every tool option in `CAM_TOOL_OPTIONS` matches `findStarterShopTool(id)` across `toolNumber`, `diameterMm`, `fluteCount`, and `kind` (preventing future label/math divergence permanently).

### 3.2 Defect #2 — Orphaned `MEASUREMENT-KIT Test 5` & Unwired `kFactorOverride` (`packages/app/src/ui/machinery-panel.ts:42-43,101-109,457-501`)
- **Verified Defect:** `MachineryPanel` Tab 2 displays `'Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5'` and `getSheetMetalMaterialWarning()` already accepts `kFactorOverride?: number | null`, **yet**: (a) `MEASUREMENT-KIT.md` stopped at Test 4 (**now fixed on `docs/plan-wave-9`** with Tests 5 & 6 appended!), and (b) `MachineryPanel` provides **no input field** to pass `kFactorOverride` into `SheetMetalPreviewRequestParams`.
- **Mandatory Fix:**
  1. Add optional numeric input `mach-sm-kfactor-override` (placeholder `'Auto (preset K)'`, bounds `(0.05, 0.95]`, step `0.01`, empty = use material preset or active `ShopCalibrationProfile` entry for the selected alloy).
  2. Propagate `kFactorOverride?: number | undefined` through `SheetMetalPreviewRequestParams` -> `handleBuildSheetMetalPreview()` -> `buildSheetMetalPart()` so bend allowance `BA`, bend deduction `BD`, and exported flat-pattern SVG/DXF dimensions reflect the owner's measured K-factor to **`<= 1e-6 mm` (`U-07`)**.
  3. Clear the amber `TEST5_REFERENCE_BADGE_TEXT` warning (switching to a green `'Owner-Calibrated K-Factor (Test 5)'` badge) **ONLY** when an explicit finite `kFactorOverride` or an `owner-calibrated` `ShopCalibrationProfile` K-factor for that alloy is active!

### 3.3 Defect #3 — Silent `3d-parallel` Stepover Floor (`packages/app/src/worker/cad.worker.ts:4984`)
- **Verified Defect:** `cam-panel.ts:201` allows `stepover` down to `min: '0.1' mm` (`validateCamGenerateInput` accepts `(0, 50] mm`), yet `cad.worker.ts:4984` silently overrides user input with `stepoverMm: Math.max(1.5, params.stepoverMm)`. A machinist asking for a `0.50 mm` finish pass silently receives a `1.50 mm` rough pass (`3×` worse scallop height) with zero warning!
- **Mandatory Fix:**
  1. **Never silently alter user-entered machining stepover without explicit feedback.** Compute a deterministic `stepoverFloorMm` strictly from the active workpiece bounding box so pass count stays bounded for responsive Worker execution (`maxPasses = 400` -> `safeMinStepoverMm = Math.max(0.05, Math.ceil(((y1 - y0) / 400) * 100) / 100)` — e.g. `0.10 mm` on a `40 mm` part, `0.25 mm` on a `100 mm` part, `1.00 mm` on a `400 mm` plate!).
  2. Honor `params.stepoverMm` **verbatim** whenever `params.stepoverMm >= safeMinStepoverMm` (`0` silent clamping!).
  3. Only if `params.stepoverMm < safeMinStepoverMm` (which would exceed `400` passes and risk UI latency), clamp to `safeMinStepoverMm` **AND** append an explicit visible warning in `CamGenerateResultPayload.warnings[]` (rendered in `CamPanel` Tab 1 with `data-testid="cam-warnings"`): e.g. `"Stepover clamped from 0.10 mm to 0.25 mm (400-pass interactive cap; reduce stock Y span for finer finish)"`, plus report `effectiveStepoverMm` in `CamGenerateResultPayload`.

### 3.4 Defect #4 — Active Document B-Rep CAM Machining vs Labeled Demo Fallback (`packages/app/src/worker/cad.worker.ts:4976-5053`)
- **Verified Defect:** Currently `3d-parallel` ignores active document B-Rep geometry and constructs a plain `createBox(...)` proxy (`L4979`), and `5-axis-swarf` ignores active document faces and constructs a synthetic `12°`-tilted cone (`L5030–5032`) with no UI indicator that a demo proxy was machined instead of the user's part!
- **Mandatory Metrology & Safety Spec (Cross-Aligned with Franklin `R12`):**
  1. **`3d-parallel` (`C-02`):** When `session` holds a valid evaluated B-Rep solid (`activeShapeId !== null`), call `createHybridSurfaceModelFromBRep(k, activeShapeId, { linearDeflectionMm: profile.defaultTessellation.linearDeflectionMm })` directly on the **live document solid** (zero synthetic box proxy!). Verify `C-02` surface contact deviation `<= op.toleranceMm` (`0.05 mm` interactive / `0.005 mm` machining) and `0` leaked handles (`P-13 = 0`).
  2. **`5-axis-swarf` (`M7.2`):** Inspect active solid faces via `getFaceDescriptors` / `getFaceSurfaceData`; when the active solid contains one or more valid ruled/conical/cylindrical/extruded wall faces suitable for swarf (`surfaceKind === 'cone' | 'cylinder' | 'bspline'` with straight ruling check `<= 1e-3 mm`), machine those real document faces directly!
  3. **Explicit Labeled Demo Fallback (Zero Silent Substitution!):** Only when the document is empty (or contains zero swarf-eligible ruled faces for `5-axis-swarf`) may `cad.worker.ts` fall back to the built-in reference test blank/cone — AND it **MUST** set `geometrySource: 'active-document' | 'demo-fallback'` on `CamGenerateResultPayload` and render a prominent amber badge in `CamPanel` (`data-testid="cam-geometry-source-badge"`, e.g. `"Active Part B-Rep"` vs `"Demo Proxy Geometry — create/select a solid with ruled walls to machine your part"`).

### 3.5 Defect #5 — Global `mm` / `µm` / `in` Unit Sync Across Wave 6–8 Panels (`NORTH-STAR.md` §2)
- **Verified Defect:** Core PropertyManagers (`property-manager.ts`, `m3-dressing-drafts.ts`, `m3-construct-drafts.ts`, `m34c-drafts.ts`) already honor `state.displayUnit` via `@sjcad/kernel/precision` (`fromCanonicalMm`, `toCanonicalMm`, `formatLength` with exact `25.4 mm/in` and `1000 µm/mm`), whereas Wave 6–8 panels (`MachineryPanel`, `HorologyPanel`, `CamPanel` Tabs 1–2) hard-code `mm` labels and parse raw inputs as `mm` even when the user switches the global unit selector to `in` or `µm`!
- **Mandatory Metrology Invariant:**
  1. **Canonical Kernel Math Stays 100% IEEE-754 `mm`:** Every Worker RPC payload (`SheetMetalPreviewRequestParams`, `HorologyPartRequestParams`, `CamGenerateRequestParams`, `CamSimRequestParams`) continues to transmit **canonical `mm`** exclusively.
  2. **Zero-Drift UI Conversion Boundary:** Pass `displayUnit: DisplayUnit` (`'mm' | 'um' | 'in'`) into `MachineryPanel.render()`, `HorologyPanel.render()`, and `CamPanel.render()`. Update field unit suffix labels dynamically (`mm` / `µm` / `in`), convert displayed values via `fromCanonicalMm(valMm, displayUnit)` (displaying `4` decimals in `in` -> `0.0001 in = 2.54 µm`, `1` decimal in `µm` -> `0.1 µm`, `3–4` decimals in `mm`), and convert user-edited inputs back via `toCanonicalMm(raw, displayUnit)` with **zero double-conversion on re-render** (store canonical `mm` values in component state; only overwrite `<input>.value` when `displayUnit` changes or a preset is selected, never on every keystroke!).
  3. **Exception Guard:** `CamPanel` Tab 3 (`Output Units: G21 mm / G20 in`) remains an explicit CNC post-processor output-unit selector independent of viewport display unit so a machinist viewing in `in` can still intentionally post `G21` metric (or vice versa) with explicit `G21`/`G20` verification.
  4. **Exact Round-Trip Test Gate:** Verify `|toCanonicalMm(fromCanonicalMm(x, u), u) - x| <= 1e-12 mm` across `u ∈ {'mm', 'um', 'in'}` and `x ∈ {0.05, 0.22, 2.0, 25.4, 50.0}` for every converted panel field!

---

## 4. Persisted Local `ShopCalibrationProfile` Schema & Conversion Invariants

To replace uncalibrated `REFERENCE-SPECS.md` defaults seamlessly the moment the owner runs `MEASUREMENT-KIT.md` Tests 1–6 (with zero required cloud account and zero git edits needed), define a strictly typed, versioned local calibration store (`packages/app/src/persistence/shop-calibration-store.ts`, reusing `autosave-store.ts`'s synchronous `localStorage` shadow + IndexedDB pattern under key `sjcad:shop-calibration:v1`):

### 4.1 Canonical JSON Schema (`schemaVersion: '1.0.0'`)

```ts
export type CalibrationSourceTag = 'reference-default' | 'owner-calibrated';

export interface ShopCalibrationProfileV1 {
  readonly schemaVersion: '1.0.0';
  readonly updatedAtIso: string; // Metadata only; NEVER emitted into deterministic STEP/DXF/SVG/G-code exports (K-08)!
  readonly ownerShopLabel?: string;

  /** Test 1 — Laser Kerf Entries (OWNER-INPUTS §3.4, OR-07) */
  readonly laser?: {
    readonly machineModel?: string; // e.g. "Trotec Speedy 400"
    readonly bedWidthMm?: number;   // default 1016
    readonly bedDepthMm?: number;   // default 610
    readonly kerfEntries: readonly {
      readonly id: string;
      readonly materialLabel: string;
      readonly thicknessMm: number;
      readonly kerfMm: number;       // K_avg = (H - P) / 2, strictly in (0, 2.0] mm
      readonly measuredDate?: string;
      readonly sourceTag: CalibrationSourceTag;
    }[];
  };

  /** Test 2 — Investment Casting Total Scale Factors (OWNER-INPUTS §3.5, OR-03) */
  readonly casting?: {
    readonly resinPrinterModel?: string;
    readonly xyPixelUm?: number;     // default 19–50 µm -> chord <= xyPixelUm / 4000 mm
    readonly alloyScaleFactors: Readonly<Record<string, {
      readonly sTotal: number;       // Exact reciprocal L_cad / L_metal in [0.5, 2.0]
      readonly lCadMm?: number;
      readonly lMetalMm?: number;
      readonly measuredDate?: string;
      readonly sourceTag: CalibrationSourceTag;
    }>>;
  };

  /** Tests 3 & 4 — Leather Stretch & Wet-Molding Limits (OWNER-INPUTS §3.1, OR-13) */
  readonly leather?: {
    readonly hideOverrides: Readonly<Record<string, {
      readonly stretchAlongPct: number;       // Test 3 (0°), [0, 50]
      readonly stretchAcrossPct: number;      // Test 3 (90°), [0, 50]
      readonly wetMoldSafeLimitPct: number;   // Test 4, (0, 80]
      readonly measuredDate?: string;
      readonly sourceTag: CalibrationSourceTag;
    }>>;
  };

  /** Test 5 — Sheet-Metal Empirical K-Factors (A1 §3.2, M5.3, U-07) */
  readonly sheetMetal?: {
    readonly pressBrakeLabel?: string;
    readonly alloyKFactors: Readonly<Record<string, {
      readonly kFactor: number;      // Strictly in (0.05, 0.95] (typical air-bend 0.30–0.50)
      readonly vDieWidthMm?: number;
      readonly measuredDate?: string;
      readonly sourceTag: CalibrationSourceTag;
    }>>;
  };

  /** Test 6 — Physical CNC Machine & OR-08 Default Dialect (OWNER-INPUTS §2/OR-08, A4 §4.2, C-11) */
  readonly cnc?: {
    readonly machineModel?: string;
    readonly preferredDialect?: 'haas-ngc' | 'linuxcnc-pathpilot' | 'grbl' | 'mach3-4' | 'fanuc' | 'siemens-sinumerik' | 'heidenhain-tnc' | 'hpgl-plt';
    readonly xTravelMm?: number;
    readonly yTravelMm?: number;
    readonly zTravelMm?: number;
    readonly maxSpindleRpm?: number;
    readonly airCutVerified?: boolean;     // Stage B PASS
    readonly couponMaxErrorMm?: number;    // Stage C <= 0.05 mm
    readonly measuredDate?: string;
    readonly sourceTag: CalibrationSourceTag; // MUST remain 'reference-default' unless airCutVerified === true && couponMaxErrorMm <= 0.05!
  };

  /** Horology Standards Provenance (OWNER-INPUTS §4 — zero licensed tables committed to Git!) */
  readonly horology?: {
    readonly gearStandardId?: 'NIHSG-20-30' | 'AFNOR-NF-S80-525' | 'NIHS-20-02';
    readonly normativelyVerified: boolean;
    readonly jewelPressFitInterferenceMm?: number; // Default 0.010 mm, bounded [0.002, 0.050] mm
    readonly customWatchGearTableJson?: string;    // Runtime-only user-supplied WatchGearProfileTable (never committed)
  };
}
```

### 4.2 Mandatory Calibration Safety & Conversion Invariants
1. **Strict Bounds Validation on Load/Import:** Reject malformed JSON, unknown `schemaVersion`, `NaN`/`Infinity`, negative/zero kerf or `sTotal` outside `[0.5, 2.0]`, `kFactor` outside `(0.05, 0.95]`, `jewelPressFitInterferenceMm` outside `[0.002, 0.050] mm`, or `cnc.sourceTag === 'owner-calibrated'` when `airCutVerified !== true` or `couponMaxErrorMm > 0.05` (preventing accidental unverified CNC commissioning!).
2. **Canonical `mm` Storage Only:** All linear dimensions stored in `ShopCalibrationProfileV1` are strictly canonical IEEE-754 `mm` (inputs entered in `in`/`µm` convert via `toCanonicalMm()` before persistence).
3. **`K-08` Export Determinism Preserved:** `updatedAtIso` is metadata for the UI only and **MUST NEVER** leak into exported STEP, DXF, SVG, HPGL, or G-code files.
4. **Honest Provenance Badges:** Every panel badge flips from amber `reference-default` to green `owner-calibrated` **strictly per domain** — calibrating laser kerf (Test 1) never clears the CNC Test 6 warning or Sheet-Metal Test 5 warning!
5. **Zero-Friction Portability:** Support 1-click JSON Export (`sjcad-shop-calibration.json`) and Import (via FSA API or `<input type="file">`) + Reset to Reference Defaults so the owner can back up or move their shop calibration between machines cleanly.

---

## 5. Pillar 3 — Mandatory Brief `H5` Metrology & Conversion Gate Checklists (Wave 9)

Per ADR `017`/`018` Dual Build-Gate governance, **NO PR in Wave 9 merges without BOTH `@jay-verifier` (`CERTIFIED PASS`) AND `@hamilton-analyst` (Brief `H5` `METROLOGY & CONVERSION CERTIFIED PASS`)**:

### 5.1 Stage 0 Seam Prep (`chore/wave-9-seam-prep`) — Brief `H5` Gate
- **`P-18` Reclamation Verified:** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets**, App JS Brotli `q=11` **`<= 475,000 B`** (`>= 25,000 B` reserve below immutable `500,000 B`), Kernel WASM **`4,620,162 B`** (`0` rebuild), `dist/sw.js < 5,000 B`, and **`0` edits to `scripts/check-bundle-size.mjs`**.
- **Plugin Safety (`Lever 1R`):** Every new `three-browser-vite-plugin.ts` stub carries exact-match assertions (`assertSingleMatch`, `minOriginalChars`) so Three.js upgrades fail loudly.
- **Zero Behavior / Visual Regression:** Full `npm run verify` (`689+` Vitest, `27+` E2E, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations) AND desktop Layer 2 **`58/58 PASS`** across `01`–`12` at **`0.0000%` golden pixel diff** (`0` WebGL/console/page errors, `P-13 = 0`, `P-17 = 0`).

### 5.2 Track A (`W9-A-RIBBON-UX`, First-Class 9-Tab Ribbon) — Brief `H5` Gate
- **Zero Metrology / Unit Regression:** All 9 workbench tabs (`SOLID | SKETCH | LEATHER | ASSEMBLY | MACHINERY | HOROLOGY | CAM | INSPECT | EXPORT`) expose all controls cleanly on-screen (`0` off-screen `left: 1120–1320px` overflow strips, `0` internal `M*` milestone tags), preserving unit switching (`mm`/`µm`/`in`), export download parity, and `P-18 <= Stage0 + 2,000 B`.
- **Atomic Layer 2 Golden Integrity:** Full `npm run test:handson` passes `100%` with primary-model full-size PNG inspection of every updated golden frame (`0` clipped text/overlapping drawers/WebGL errors).

### 5.3 Track B (`W9-B-METROLOGY-CALIBRATION`, 5 Loose Ends + `ShopCalibrationProfile`) — Brief `H5` Gate
- **Defect #1 (`cam-panel.ts:38`):** `'T6: 6mm 3F Ball'` verified + automated contract test comparing `CAM_TOOL_OPTIONS` 1:1 against `STARTER_SHOP_TOOL_LIBRARY`.
- **Defect #2 (`kFactorOverride` + Test 5):** Entering a custom K-factor (e.g. `K = 0.36` vs `0.40` default) changes 3D/flat `BA`/`BD`/`L_flat` and exported SVG/DXF flat pattern to exact closed-form `<= 1e-6 mm` (`U-07`) and clears the Test 5 amber badge.
- **Defect #3 (`3d-parallel` Stepover):** `stepoverMm = 0.50 mm` on a `40×30×20 mm` part produces `0.50 mm` actual pass spacing (`0` silent clamping to `1.5 mm`!); exceeding `400` passes emits explicit `warnings[]` + `effectiveStepoverMm`.
- **Defect #4 (Active B-Rep CAM):** `3d-parallel` machines the active document B-Rep solid (`geometrySource === 'active-document'`, `C-02 <= toleranceMm`, `P-13 = 0`); empty/ineligible documents emit `geometrySource === 'demo-fallback'` with explicit amber UI badge (`0` silent proxy substitution).
- **Defect #5 (Global `mm`/`µm`/`in` Sync):** Switching `mm <-> µm <-> in` across `MachineryPanel`, `HorologyPanel`, and `CamPanel` Tabs 1–2 preserves canonical `mm` Worker payloads to `<= 1e-12 mm` with zero double-conversion drift.
- **`ShopCalibrationProfile` Persistence & Safety:** Round-trip `localStorage`/IDB + JSON export/import verified; invalid bounds and unverified `cnc.sourceTag: 'owner-calibrated'` rejected; `K-08` export byte determinism `100%` preserved; `P-18 <= Stage0 + 11,000 B`.

### 5.4 Track C (`W9-C-FSA-PWA-V1-RELEASE`, FSA API, Hardened PWA, `npm run start`, `v1.0.0-rc.1` Docs) — Brief `H5` Gate
- **1:1 File Conversion & Byte Integrity via FSA API / Drag-and-Drop:** Files saved via `showSaveFilePicker` / `showDirectoryPicker` (and Blob fallback) are **byte-for-byte identical** (`K-08`) to headless `exportStep`/`exportToSvg`/`exportToDxf`/`exportToHpgl`/`exportStl`/`exportThreeMf`/`postProcessCamProgram` outputs.
- **Offline PWA & Loopback COOP/COEP Server:** `scripts/serve-dist.mjs` binds `127.0.0.1` by default, serves exact `COOP: same-origin` + `COEP: require-corp` headers with `0` external npm dependencies (`+0 B` App JS), `dist/sw.js < 5,000 B`, `E-01` offline reload PASS, `E-03` 50 killed-tab recovery PASS, and `E-05` `0` console/page/WebGL errors.
- **Documentation Honesty:** `README.md`, `CHANGELOG.md`, and `docs/USER-GUIDE.md` cite only verified metrics (`97/112` scorecard, `P-18`, `MEASUREMENT-KIT.md` Tests 1–6), make `0` fabricated claims, and preserve honest `DECLARED-GAP` / `reference-default` disclaimers.

### 5.5 Wave 9 Close (`chore/wave-9-close` -> `v1.0.0-rc.1`) — Final Gate
- Final integrated `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop Layer 2 `npm run test:handson` (`100% PASS`) certify **`P-18 <= 492,000 B`** (`>= 8,000 B` margin below immutable `500,000 B`, strictly **`3` `.js` assets**), **`4,620,162 B`** WASM, **`dist/sw.js < 5,000 B`**, **`P-13 = 0`**, **`P-17 = 0`**, **`0` regressions**, and Dual `@jay` + `@hamilton` Sign-Off!

---

## 6. Actionable Summary for `@adams-planner` (`ADR 019` & `WAVE-9-MANIFEST.md`)

1. **Lock Stage 0 Seam Prep (`chore/wave-9-seam-prep`) as Mandatory Before Wave 9 Tracks Branch:** Deliver **Lever P3 (`Lever 1R` 7 dead `three.core.js` classes `60.4 KB` raw)** + **Lever P1 (`panel-helpers.ts` UI consolidation across `546.6 KB` raw UI files)** + **Lever P2 (`cad.worker.ts` deduplication across `203.5 KB` raw)** hitting **`<= 475,000 B`** (`>= 25 KB` headroom below immutable `500,000 B`, `58/58` Layer 2 `0.0000%` diff, `0` edits to `scripts/check-bundle-size.mjs`).
2. **Sequence Disjoint Wave 9 Tracks Cleanly (`<= 492,000 B` Final Cap):**
   - **Track A (`W9-A-RIBBON-UX`, `<= +2 KB`):** First-class 9-tab Ribbon Workbench + atomic Layer 2 golden re-baseline (owns `ribbon.ts`, `styles.css`, `handson/goldens/**`).
   - **Track B (`W9-B-METROLOGY-CALIBRATION`, `<= +11 KB`):** All 5 metrology/CAM/unit fixes (`cam-panel.ts:38`, `kFactorOverride`, stepover warning/cap, active B-Rep CAM + demo badge, Wave 6–8 `mm`/`µm`/`in` unit sync) + persisted `ShopCalibrationProfile` store & UI (owns `cam-panel.ts`, `machinery-panel.ts`, `horology-panel.ts`, `cad.worker.ts` CAM/SM handlers, `persistence/shop-calibration-store.ts`).
   - **Track C (`W9-C-FSA-PWA-V1-RELEASE`, `<= +4 KB`):** Progressive FSA API + drag-and-drop, `192/512` PNG PWA icons + `file_handlers`, zero-dep `scripts/serve-dist.mjs` (`npm run start`), `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md`, and `1.0.0-rc.1` version bump (owns `persistence/file-access.ts`, `public/*`, `scripts/serve-dist.mjs`, root user docs).
3. **`MEASUREMENT-KIT.md` Tests 5 & 6 Are Already Complete** on `docs/plan-wave-9` — cite `MEASUREMENT-KIT.md` Tests 1–6 directly in `ADR 019`, `docs/USER-GUIDE.md`, and Track B's `ShopCalibrationProfile` UI!
