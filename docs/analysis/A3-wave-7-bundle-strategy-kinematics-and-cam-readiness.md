# SJ Cad Analysis A3 — Wave 7 & Milestone 7 `P-18` Bundle Strategy, `M6.3` Kinematics & `M7.1` CAM Compute/CI Budgets, and Physical Shop Readiness

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Analyst)
- **Date:** 2026-11-27
- **Branch & Verified Base Commit:** `docs/plan-wave-7` (branched from clean `main` `a59dfdae`, Wave 6 / `M6.1` + `M6.2` + `W6-UI` `100%` merged green: `87/112` measured, `87/87 PASS`, `MG-2` & `HG-2` closed, `P-18 = 456,860 B` JS / `4,620,162 B` WASM across strictly `3` `.js` assets, `dist/sw.js = 2,315 B`)
- **Target Audience:** John Adams (`@adams`, Planner — ADR `017` & `WAVE-7-MANIFEST.md`), Benjamin Franklin (`@franklin`, Researcher — `R10` cross-check), George Washington & Continental Army (`@washington` / `@continental-builder` — Pre-Wave 7 Seam Prep & Wave 7 tracks), John Jay (`@jay` — Layer 1–3 QA gates)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains `100%` immutable; **zero** weakening of `P-18` (`<= 500,000 B` App JS / `<= 5,000,000 B` Kernel WASM static Brotli `q=11`), numeric tolerances, or ADR `011`/`013` gates.
- **Host Fingerprint (Measured Telemetry):** `desktop` — AMD Ryzen 9 3950X (`16c/32t`), `31.24 GiB` RAM, NVIDIA GeForce RTX 3060 (`12 GiB` VRAM), Linux x64, Node `v26.13.1`, Vite `6.4.6`, Rollup `4.68.8`, esbuild `0.25.12`, `three@0.175.0`, `occt-wasm@5.18.6-sjcad.1`, `clipper2-ts@2.0.1-19`.

---

## 1. Executive Verdict & Go/No-Go Matrix

### Overall Verdict: **CONDITIONAL GO FOR WAVE 7 (Mandatory Pre-Wave 7 Seam Prep `P-18` Reclamation + Workspace Dependency Sync + `M6.3` CI Split Guardrails)**

Wave 7 (`M6.3` Movement Kinematics, Escapements & `HG-3` Movement Assembly; `M7.1` Multi-Axis CAM Core Foundation in `@sjcad/cam`; and `W7-UI` Horology Workbench UI wiring merged `M6.1` + `M6.2`) is **100% feasible with zero WASM rebuild and zero `P-18` limit weakening**, **provided Pre-Wave 7 Seam Prep (`chore/wave-7-seam-prep`) executes four bounded seams before Wave 7 tracks branch**:

1. **Mandatory Pre-Wave 7 `P-18` Tier-B Browser Reclamation (`-19,386 B` Brotli `q=11`, Empirically Measured):**
   - Wave 6 closed at **`456,860 B / 500,000 B`** (`43,140 B` direct reserve).
   - Live in-memory Vite `build({ write: false })` profiling proves importing interactive `M6.1` + `M6.2` `@sjcad/horology` modules into `cad.worker.ts` (strictly excluding `buildMg2GearReducerAssembly`/`buildHg2JewelArborSubassembly` test-fixture monoliths, which would waste **`+9,824 B`**!) costs **`+15,526 B`** Brotli `q=11` in `cad.worker`, plus **`~+6.5 to +8.5 KB`** for `W7-UI` RPC handlers & `HorologyPanel` (`reusing panel-helpers.ts`) = **`~+22.0 to +24.0 KB`** gross.
   - Without Pre-Wave 7 reclamation, Wave 7 would close at **`~479–481 KB`**, leaving **`< 21 KB`** for ALL of Milestone 7 Multi-Axis CAM UI — hitting a fatal `P-18` wall in Wave 8.
   - Live in-memory Vite profiling proves **Tier-B Reclamation** — combining **`A2` Lever `1B`** (`-8,290 B` net replacing 7 preview-only Three.js geometries + `Shape`/`Path` with a ~65-LOC pure-TS `BufferGeometry` helper) + **NEW Lever `1G`** (`-4,027 B` stripping 58 browser-unused `.toJSON()`/`.fromJSON()` methods from `three.core.js`) + **NEW Lever `1H-ALL`** (`-7,326 B` stubbing `WebGLTextures`, `WebGLUniformsGroups`, and flat-color `WebGLBackground` — verified `0` `Texture`, `0` `RenderTarget`, `0` `UniformsGroup`, `0` skybox refs across `packages/app/src/`) — reclaims **`-19,386 B` net in one unified build (`456,860 -> 437,474 B`, `62,526 B` headroom, strictly `3` `.js` assets!)**.
   - With Tier-B in Pre-Wave 7 Seam Prep, **`W7-UI` lands at `~459.5–462.0 KB` (`<= 464,000 B` hard cap)**, preserving **`36.0–40.5 KB` direct headroom** so **ALL of Milestone 7 (`@sjcad/cam` worker + CAM panel + toolpath overlay + post UI)** lands cleanly below **`500,000 B`**!
2. **Workspace Dependency & Lockfile Sync (`package.json` + `package-lock.json`):**
   - Add `"@sjcad/horology": "*"` to `packages/app/package.json` (required for `W7-UI`) and `"@sjcad/interchange": "*"` to `packages/cam/package.json` (required for `M7.1` `Polygon2DKernel`/`clipper2-ts` + `Export2DDocument`), then run `npm install --package-lock-only` so GitHub Actions `npm ci` stays synced (`100%` acyclic DAG, `0` duplicate majors, `0` non-dev GPL deps).
3. **`M6.3` CI 2-Core V8 Coverage Timeout Guardrail (Empirical Alarm):**
   - A full 4-stage ETA 6497-1 epicycloidal going train (`80T×10T`, `64T×8T`, `60T×8T`, `60T×6T`) builds in **`4.30 s`** desktop, and a full **36-step × 4-stage (`144` `Common(fuzzy=0)` checks)** sweep takes **`20.71 s` desktop (`143.8 ms/check`)** -> **`72–103 s` on CI 2-core V8 coverage**, threatening the `10m00s` CI `coverage` cap (currently `5m15s–5m42s`).
   - **Rule:** Run **full `36–360`-step `SE(3)` / analytic kinematic sweeps** (`< 50 ms`) and **36-step 15T club-tooth escapement B-Rep checks** (`~1.0 s`) in unit/coverage, cap BSpline multi-wheel B-Rep `Common(fuzzy=0)` unit sweeps to **`12` steps/stage (`48` checks = `6.9 s` desktop / `~24–34 s` CI V8)** split across per-stage `it(...)` blocks (`45_000 ms` timeout), reserve 36-step × 4-stage B-Rep verification for desktop `bench`, and **strictly forbid `distanceBetween` in kinematic loops** (`1,231.9 ms/step` -> `177.4 s` desktop / `~798 s` CI kill!).
4. **`M7.1` `C-09` BVH Drop-Cutter Throughput Guardrail:**
   - Naive brute-force `1M`-query (`0.1 × 0.1 mm`) drop-cutter over a `101K`-triangle mesh takes **`17.8 s` desktop (`> 10 s` `C-09` target!)**, whereas adaptive along-pass chord sampling (`0.25–0.50 mm` base + curvature subdivision for `C-02 <= 1e-3 mm`) + SoA precomputed triangle planes keeps `50K–100K`-triangle `C-09` cleanly at **`~2.5–6.5 s <= 10 s`**.

### Go/No-Go Gate Matrix

| Gate / Requirement | Target / Invariant | Verified `main` (`a59dfdae`) | Wave 7 Projected / Post-Fix | Status | Action Owner |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (`>= 36 KB` post-W7 M7 reserve) | `456,860 B` (`43.14 KB` margin, `3` `.js` assets) | Seam Prep Tier-B `437,474 B` (`<= 439 KB`) -> Post-W7 **`<= 464,000 B`** (**`>= 36.0 KB`** M7 reserve!) | **WARN -> PASS** | `@adams` / Pre-W7 Seam Prep |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`<= 4.8 MB` internal) | `4,620,162 B` (`379.8 KB` margin) | `4,620,162 B` (**`0` WASM rebuild needed for `M6.3` + `M7.1`!**) | **PASS** | `@franklin` / `@washington` |
| **PWA `dist/sw.js` & Asset Count** | `sw.js < 5,000 B`, `<= 3` `.js` assets | `2,315 B`, `3` `.js` assets | `~2,315 B`, strictly **`3`** `.js` assets (`E-01` offline preserved) | **PASS** | Pre-W7 Seam Prep / `W7-UI` |
| **`M6.3` Kinematics Heap & Leaks** | `P-12 <= 2.5 GB`, `P-13 = 0`, `P-17 = 0` | `0.125 GiB` (`128 MiB`), `0` leaks | `512.6 MiB` RSS / **`128.0 MiB` (`0.125 GiB`) WASM heap**, `P-13 = 0` | **PASS** | `@washington` (`M6.3`) |
| **CI `coverage` Runtime (`ubuntu-latest`)** | `< 10m00s` hard cap (`< 7m30s` target) | `5m15s–5m42s` (`4m18s–4m45s` margin) | **`6m15s–6m55s` (`< 7m30s`!)** with `12`-step BSpline + `36`-step escapement split | **GO (GUARDED)** | `@washington` / `@jay` |
| **`M7.1` Z-Map RAM & `C-09` Compute** | `P-12 <= 2.5 GB`, `C-09 <= 10 s`, `P-17 = 0` | `not yet measured` (`M7.1`) | `3.8–45.8 MiB` std Z-Map (`183 MiB` full `400×300@0.05`); `1.4–7.1 s` BVH drop-cutter (`<= 10 s` w/ adaptive step) | **GO (GUARDED)** | `@washington` (`M7.1`) |
| **Workspace DAG & Lockfile Hygiene** | `0` cycles, `0` dupes, `0` GPL runtime | `415` lock entries, `0` dupes, `0` GPL | Acyclic after adding `@sjcad/interchange -> @sjcad/cam` & `@sjcad/horology -> @sjcad/app` + `package-lock.json` sync | **PASS** | Pre-W7 Seam Prep / `@jay` |
| **`HG-3` Shop Manufacturability** | ETA 6497-1 `36.60×4.50 mm` class, `H-06`/`H-07` | `HG-2` closed; `NIHS` pending | External micro-EDM/hobbing/Swiss-lathe via AP242 + `H-06` + `H-07` `DECLARED-GAP`; OM10 `CC BY-SA 3.0` out-of-git | **GO (`TODO-OWNER`)** | Owner / `@washington` (`M6.3`) |
| **`M7.1` CNC Shop Readiness (`OR-08`)** | Haas Mini Mill / Tormach 1100MX class | `TODO-OWNER` (class defaults) | Controller-agnostic `CamProgram` IR only (`0` premature G-code posts before `M7.3` `OR-08`); `reference-default` tagged feeds/tools | **GO (`TODO-OWNER`)** | Owner / `@washington` (`M7.1`) |

---

## 2. Pillar 1 — `P-18` Wave 7 & Milestone 7 Structural Bundle Strategy (`456,860 B / 500,000 B`)

### 2.1 Exact Baseline `packages/app/dist/assets/` Breakdown on `a59dfdae`

Measured directly via `node scripts/check-bundle-size.mjs --json` against live `packages/app/dist/assets/` and cross-checked with programmatic Vite `6.4.6` `build({ write: false })` Rollup `generateBundle` inspection (`0` tracked files modified):

| Asset (`packages/app/dist/assets/`) | Kind | Raw Bytes | Brotli `q=11` Bytes | Share of App JS | Notes |
| :--- | :---: | ---: | ---: | ---: | :--- |
| `cad.worker-BuKu7Zxo.js` | `JS` | `973,709 B` | **`223,989 B`** | `49.03%` | Dedicated Web Worker (`kernel` + `leather` + `interchange` + `assembly` M5.1/M5.2 + `clipper2-ts` + `occt-wasm` TS) |
| `index-f-nUkOxk.js` | `JS` | `980,979 B` | **`209,921 B`** | `45.95%` | Main thread (`three@0.175.0` post-`1D/1E` + UI/PMs/Panels incl. `machinery-panel.ts` + Sketch + Viewport) |
| `occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | **`22,950 B`** | `5.02%` | Single deduplicated Emscripten ES6 pthread runtime (ADR `015`) |
| **App JS Total (`P-18`)** | **`JS`** | **`2,026,214 B`** | **`456,860 B`** | **`100.00%`** | **Limit `500,000 B` -> `43,140 B` (`43.14 KB`) headroom; strictly `3` `.js` assets** |
| `occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | **`4,620,162 B`** | — | Limit `5,000,000 B` (`4,800,000 B` internal target); `379.8 KB` / `179.8 KB` headroom |
| **Combined `P-18` Total** | **All** | `21,294,883 B` | **`5,077,022 B`** | — | `5.077 MB <= 5.500 MB` (`PASS`; `dist/sw.js = 2,315 B < 5,000 B`) |

*(Architectural Invariant Reminder: `scripts/check-bundle-size.mjs:100-126` sums EVERY `*.js` file recursively under `packages/app/dist/assets/`, and `packages/app/pwa-sw-plugin.ts:7,31-46` precaches all local `.js`/`.css`/`.wasm` assets for `E-01` 100% offline execution. Consequently, **Vite dynamic `import()` code-splitting does NOT reduce `P-18`** — in fact it slightly increases total Brotli bytes by splitting shared LZ77 dictionaries across extra chunks! Only genuine dead-code elimination, dependency pruning, and compact code design lower `P-18`.)*

#### Exact Module-by-Module Decomposition on `a59dfdae` (Rollup `output.modules` + `esbuild` + Brotli `q=11`)

| Chunk & Subsystem | Rendered Pre-Minified | Minified Raw | Standalone Brotli `q=11` | Top Module Contributors (Rendered / Minified / Standalone Br11) |
| :--- | ---: | ---: | ---: | :--- |
| **`index` — `three.module.js`** *(post-`1D/1E`)* | `427,485 B` | `225,880 B` | **`48,232 B`** | `WebGLRenderer` (`94.2 KB`), **`WebGLTextures` (`61.2 KB`, 0 textures used!)**, `WebGLState` (`25.3 KB`), `WebGLPrograms` (`20.8 KB`), `WebGLProgram` (`20.1 KB`), `WebGLMaterials` (`13.7 KB`), `WebGLUniformsGroups` (`8.6 KB`, 0 UBOs!), `WebGLBackground` (`7.0 KB`) |
| **`index` — `three.core.js`** | `745,113 B` | `205,044 B` | **`45,120 B`** | `Object3D` (`36.4 KB`), `Matrix4` (`31.7 KB`), `BufferGeometry` (`31.4 KB`), `Material` (`31.0 KB`), `Vector3` (`27.1 KB`), **`ExtrudeGeometry` (`17.5 KB` + `Curve`/`Path`/`Earcut`)**, **`58` `.toJSON()`/`.fromJSON()` methods (`-4.0 KB` Br11)** |
| **`index` — `app:ui-panels-ribbon`** | `353,816 B` | `214,591 B` | **`44,074 B`** | `studio-drawer.ts` (`74.0 / 45.7 / 10.0 KB`), `ribbon.ts` (`43.0 / 24.4 / 6.0 KB`), `m3-construct-drafts.ts` (`42.2 / 24.1 / 5.4 KB`), **`machinery-panel.ts` (`33.4 / 21.2 / 5.2 KB`)**, `state.ts` (`30.4 / 18.3 / 4.4 KB`), `m34c-drafts.ts` (`26.8 / 17.0 / 4.1 KB`) |
| **`index` — `@sjcad/kernel` subpaths** | `144,526 B` | `79,726 B` | **`19,106 B`** | `sketch-modify.ts` (`92.0 / 49.7 / 11.0 KB`), `sketch-project-text.ts` (`28.5 / 16.2 / 5.3 KB`), `sketch-spline.ts`, `precision-profile.ts` |
| **`index` — `app:sketch`** | `162,255 B` | `83,550 B` | **`18,605 B`** | `sketch-session.ts` (`83.0 / 40.0 / 9.3 KB`), `sketch-overlay.ts` (`69.4 / 39.0 / 8.8 KB`), `sketch-snapping.ts` |
| **`index` — `app:viewport`** | `137,946 B` | `69,418 B` | **`16,927 B`** | `viewport.ts` (`81.6 / 39.7 / 10.1 KB`), `topology-picker.ts` (`17.2 / 8.1 / 2.5 KB`), `datum-renderer.ts`, `surface-analysis-overlay.ts`, `assembly-renderer.ts` |
| **`index` — `app:ui-pm`** | `156,648 B` | `91,132 B` | **`15,992 B`** | `property-manager-construct.ts` (`59.1 / 36.0 / 7.3 KB`), `property-manager.ts` (`62.2 / 34.0 / 6.7 KB`), `property-manager-m34c.ts` (`35.3 / 21.1 / 4.0 KB`) |
| **`index` — `app:other` (`main.ts` etc.)** | `87,842 B` | `58,096 B` | **`11,073 B`** | `main.ts` (`81.7 / 54.6 / 10.2 KB`), `autosave-store.ts`, `register-sw.ts`, `perf-telemetry.ts` |
| **`index` — `three:addons`** | `38,460 B` | `19,905 B` | **`3,893 B`** | `OrbitControls.js` (`38.5 / 19.9 / 3.9 KB`) |
| **`index` — `app:worker` (`cad-client.ts`)** | `17,900 B` | `10,793 B` | **`2,248 B`** | Main-thread typed Worker RPC client |
| **`worker` — `@sjcad/kernel`** | `981,919 B` | `512,481 B` | **`100,931 B`** | `occt-wasm-kernel.ts` (`248.7 / 125.0 / 26.3 KB`), `document-session.ts` (`162.4 / 75.0 / 13.9 KB`), `feature-schema.ts` (`60.6 / 42.3 / 7.3 KB`), `dogleg-solver.ts` (`52.8 / 22.9 / 7.1 KB`), `document-persistence.ts` (`59.2 / 38.3 / 6.6 KB`), `constraints.ts` (`63.8 / 26.0 / 5.7 KB`), `sheet-metal-builder.ts` (`38.6 / 20.1 / 5.6 KB`), `nurbs-eval.ts` (`34.0 / 18.3 / 5.4 KB`), `profile-extractor.ts` (`35.1 / 17.7 / 5.0 KB`) |
| **`worker` — `@sjcad/leather`** | `324,204 B` | `169,950 B` | **`43,959 B`** | `squish-solver.ts` (`34.7 / 16.0 / 5.7 KB`), `nester.ts` (`30.3 / 14.6 / 4.5 KB`), `squish-back.ts`, `stitch-line.ts`, `analytic-unroll.ts` |
| **`worker` — `@sjcad/interchange`** | `246,897 B` | `139,887 B` | **`37,221 B`** | `dxf-exporter.ts` (`35.9 / 19.4 / 5.3 KB`), `setup-sheet.ts`, `export-2d-ir.ts`, `hlr-drawing.ts`, `knife-kinematics.ts` |
| **`worker` — `app:worker` (`cad.worker.ts`)** | `122,175 B` | `73,342 B` | **`20,262 B`** | Worker RPC router, presets & command handlers (`+4.1 KB` standalone vs pre-W6) |
| **`worker` — `clipper2-ts`** | `219,088 B` | `86,345 B` | **`19,027 B`** | `Engine.js` (`119.4 / 45.5 / 10.3 KB`), `Core.js` (`27.4 / 13.0 / 3.2 KB`), `RectClip.js` (`35.6 / 12.6 / 3.1 KB` — used by `tiled-export.ts`), `Offset.js` (`27.4 / 11.5 / 3.0 KB`), `Minkowski.js` (used by `nfp.ts`) |
| **`worker` — `@sjcad/assembly`** | `117,550 B` | `58,712 B` | **`15,719 B`** | `mate-solver.ts` (`70.4 / 31.8 / 9.4 KB`), `interference.ts`, `bom.ts`, `se3.ts` |
| **`worker` — `occt-wasm` TS** *(post-`4A`)* | `100,821 B` | `30,497 B` | **`7,605 B`** | `index.js` (`78.9 / 23.4 / 5.7 KB`; `104/222` pruned, **`0` remaining unused methods**), `types.js`, `xcaf-document.js` |

---

### 2.2 Exact Measured Incremental `W7-UI` `@sjcad/horology` Worker Cost & Monolith Trap

Empirically measured by injecting real merged `M6.1` + `M6.2` `@sjcad/horology` exports into `packages/app/src/worker/cad.worker.ts` via in-memory Vite `build({ write: false })` on `a59dfdae` (`0` tracked files modified):

| `@sjcad/horology` Worker Import Scenario | Measured `cad.worker` Brotli `q=11` Delta | Resulting App JS Total (Baseline `456,860 B`) | Engineering Notes |
| :--- | ---: | ---: | :--- |
| **`M6` Pure Math** (`involute-gear` + `iso-286` + `tolerance-stack`) | **`+3,480 B`** | `460,374 B` | Base analytic gear, ISO 286 fits, tolerance stack-up |
| **`M6.1` Watch & Involute 3D Gears** (`watch-gear-profiles` + `watch-gear-builder` + `involute-gear-builder`) | **`+6,558 B`** | `463,478 B` | Full `epicycloid`/`ogival` watch gears + spur/helical/ring involute + `verifyWatchGearPairMeshCycle` |
| **`M6.1` Movement Parts & `H-06` VDA 4955** (`movement-parts` + `vda4955-report`) | **`+7,206 B`** | `463,938 B` | Barrel, arbor, mainplate/bridge + `< 0.020 mm` VDA 4955 warning analyzer (overlaps gear math) |
| **`M6.2` Jewels, Micro-Fasteners & 3D Stack** (`jewel-bearings` + `micro-fasteners` + `analyze3DToleranceStack` + `evaluateBearingHousingHoleLimits`) | **`+6,736 B`** | `463,831 B` | Friction jewels, sideshake/endshake, `S0.3`–`S2.0`/`M0.6`–`M2.0` screws, steady pins, 3D stack |
| **`W7-UI-COMPLETE` (ALL interactive `M6.1` + `M6.2` APIs — NO `MG-2`/`HG-2` test-fixture monoliths!)** | **`+15,526 B`** | `472,393 B` | **RECOMMENDED `W7-UI` WORKER IMPORT SET** — delivers 100% of interactive Horology Workbench features |
| **`W7-UI-WITH-MONOLITHS` (`import * as H` pulling `buildMg2GearReducerAssembly` & `buildHg2JewelArborSubassembly`)** | **`+25,350 B`** *(**`+9,824 B` WASTE!**)* | `482,292 B` | **BANNED IN `cad.worker.ts`!** Those 2 golden-project harnesses in `horology-assembly-fits.ts` (`78 KB`) pull in `cax-if-postprocessor`, `step-roundtrip`, and `fasteners` |

**Grounded `W7-UI` RPC + `HorologyPanel` UI Cost Projection (Calibrated Against Actual Merged `W6-UI`):**
- In Wave 6 (`W6-UI` PR #67), adding the 3-tab `MachineryPanel` (`machinery-panel.ts` `5,215 B` standalone + `panel-helpers.ts` + `ribbon.ts` + `main.ts` + `cad-client.ts`) increased `index-*.js` by **`+3,900 B` merged Brotli `q=11`** (`~206.0 KB -> 209,921 B`), and adding all 10 `W6-UI` Worker RPC handlers in `cad.worker.ts` added **`~+3,400 B` merged Brotli `q=11`** on top of the `@sjcad/assembly`/`M5.3` library imports.
- Because `panel-helpers.ts` is **already shipped** in `index-*.js`, a compact 3-tab hidden-by-default **`HorologyPanel`** (`Gear Train & Watch Wheel (M6.1)`, `Jewels, Fits & Stack-Up (M6.2)`, `Movement Parts & H-06/STEP Export (M6.1/M6.2)`) plus `cad-client.ts`/`main.ts` wiring will add **`~+3.2 to +4.2 KB`** to `index-*.js`, and its Worker RPC handlers + `M6.3` mixed-scale viewport deflection clamp (`Math.max(5e-4, bboxDiagMm * 1e-4)` for `bboxDiagMm > 100 mm`) will add **`~+3.0 to +4.0 KB`** to `cad.worker-*.js`.
- **Total Projected `W7-UI` Gross Footprint:** `+15.5 KB` (`@sjcad/horology` worker) + `+3.5 KB` (Worker RPCs + deflection guard) + `+3.8 KB` (`HorologyPanel` + `cad-client`/`main`/`ribbon`) = **`~+22.8 KB` (`<= +25,000 B` hard ceiling)**.

---

### 2.3 Exhaustive Audit of Every Safe Browser-Bundle Reclamation Lever (`index`, `cad.worker`, `occt-wasm`)

All deltas below were **empirically measured in live Vite `6.4.6` `build({ write: false })` runs on `a59dfdae`** (`0` tracked files modified):

| Lever ID | Target Chunk & Exact Mechanism | Measured Brotli `q=11` Delta | Safety & Golden Parity (`01`–`10`) | Recommendation |
| :--- | :--- | ---: | :--- | :--- |
| **Lever `1B`** (`A2` Reserve — NOW ACTIVATED!) | `index-*.js` (`viewport.ts` + `surface-analysis-overlay.ts`): Replace the 7 preview-only Three.js geometries (`BoxGeometry`, `SphereGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `LatheGeometry`, `WireframeGeometry`, `ArrowHelper`) **AND** `buildThreeShapeFromRegion`'s `THREE.Shape`/`THREE.Path` with a ~65-LOC pure-TS `BufferGeometry` helper (elides `ExtrudeGeometry`, `ShapeUtils`, `Earcut`, `Curve`, `Path`, `EllipseCurve`, `CubicBezierCurve`, `LineCurve` from `three.core.js`) | **`-8,290 B` net** *(`-33,697 B` raw; includes ~65-LOC helper!)* | **Moderate-Low** — touches only live draft preview & `08-01` pull arrow; Seam Prep verifies `50/50 PASS` on `01`–`10` (with 2-line ear-clipping or fan triangulation for concave sketch profiles) | **Pre-Wave 7 Seam Prep (Tier-B Mandatory)** |
| **Lever `1B+`** | `index-*.js` (`datum-renderer.ts`, `reference-geometry.ts`, `viewport.ts`): Also replace `PlaneGeometry`, `ConeGeometry`, `CylinderGeometry` | `-599 B` extra *(over `1B`)* | Low ROI across 2 extra viewport files (`datum-renderer.ts`, `reference-geometry.ts`) | **Skip (Low ROI)** |
| **Lever `1G`** *(NEW!)* | `index-*.js` (`three-browser-vite-plugin.ts` targeting `three/build/three.core.js`): Strip all **58** browser-unused `toJSON()` / `fromJSON()` serialization methods (`Object3D`, `BufferGeometry`, `Material`, `Light`, `Camera`, `Texture`, etc.) with exact-count build-time assertion | **`-4,027 B`** | **Zero visual risk** — static grep confirms **`0`** `.toJSON()`/`.fromJSON()` calls on any Three.js object across `packages/app/src/`; `0.0000%` pixel diff | **Pre-Wave 7 Seam Prep (Tier-A & Tier-B Mandatory)** |
| **Lever `1H-textures`** *(NEW!)* | `index-*.js` (`three-browser-vite-plugin.ts` targeting `three/build/three.module.js`): Stub `WebGLTextures` (`61,199 B` raw!) with exact 12-method contract (`allocateTextureUnit`, `resetTextureUnits`, `setTexture2D/2DArray/3D/Cube`, `setupRenderTarget`, `updateRenderTargetMipmap`, `updateMultisampleRenderTarget`, `setupDepthRenderbuffer`, `useMultisampledRTT`, `rebindTextures`) | **`-5,663 B`** | **Zero visual risk** — static grep confirms **`0`** `Texture` (`DataTexture`/`CanvasTexture`/`CubeTexture`/`VideoTexture`) and **`0`** `RenderTarget` refs anywhere in `packages/app/src/`; `0.0000%` pixel diff | **Pre-Wave 7 Seam Prep (Tier-A & Tier-B Mandatory)** |
| **Lever `1H-bg`** *(NEW!)* | `index-*.js` (`three-browser-vite-plugin.ts` targeting `three.module.js`): Stub `WebGLBackground` (`6,985 B` raw) to flat-color-only path preserving `scene.background.isColor`, `get/setClearColor`, `get/setClearAlpha`, `render`, `addToRenderList` | **`-927 B`** | **Zero visual risk** — `viewport.ts:481` ONLY sets `new THREE.Color('#13171e')`; `0` skybox/cubemap/equirectangular backgrounds; `0.0000%` pixel diff | **Pre-Wave 7 Seam Prep (Tier-A & Tier-B Mandatory)** |
| **Lever `1H-ubo`** *(NEW!)* | `index-*.js` (`three-browser-vite-plugin.ts` targeting `three.module.js`): Stub `WebGLUniformsGroups` (`8,559 B` raw) with 3-method no-op (`bind`, `update`, `dispose`) | **`-770 B`** | **Zero visual risk** — `0` `UniformsGroup` / `ShaderMaterial` / `RawShaderMaterial` refs anywhere in `packages/app/src/`; `0.0000%` pixel diff | **Pre-Wave 7 Seam Prep (Tier-A & Tier-B Mandatory)** |
| **Lever `1H-ALL`** *(combined)* | `1H-textures + 1H-bg + 1H-ubo` combined in `three-browser-vite-plugin.ts` | **`-7,326 B`** | Zero app source edits; verified by `01`–`10` `50/50 PASS` at `0.0000%` diff | **Pre-Wave 7 Seam Prep** |
| **Lever `1H-d`** *(Future M7 Emergency Reserve)* | `index-*.js` (`three.module.js`): Prune unused `WebGLMaterials` refreshers (`Lambert`/`Phong`/`Toon`/`Matcap`/`Normal`/`Depth`/`Sprite`/`Shadow`) + unused `#ifdef USE_CLEARCOAT/IRIDESCENCE/SHEEN/ANISOTROPY/TRANSMISSION` blocks inside `lights_physical_pars_fragment` (`15.3 KB` raw) | `~-3,500 to -5,500 B` *(est., `Unverified — needs spike`)* | Low-Moderate — hold untouched unless Milestone 7.2/7.3 approaches `495 KB` | **Locked Pre-Wave 8 Emergency Reserve** |
| **Lever `3C`** *(Honest Negative)* | `cad.worker-*.js` (`clipper2-ts/dist/RectClip.js`): Prune `RectClipLines64` | **`0 B`** | Rollup `4.68.8` ALREADY tree-shook `RectClipLines64` cleanly; `RectClip64` (`tiled-export.ts`) and `Minkowski.js` (`nfp.ts`) are both actively required | **Skip (`0 B` ROI)** |
| **Lever `4B`** *(Honest Negative)* | `cad.worker-*.js` (`occt-wasm/dist/index.js`): Prune additional `OcctKernel` TS methods | **`0 B`** | Audited all `222` methods vs `occt-wasm-kernel.ts`: `104` already pruned in Wave 6, **`0` unused methods remain!** | **Skip (`0 B` ROI)** |
| **Lever `4C`** (`occt-wasm-*.js`) | `occt-wasm-CDrcLAa-.js` (`71,526 B` raw / `22,950 B` Br11) | **`0 B`** | Zero `node:` imports remain; `MEMFS` VFS required by OCCT STEP reader/writer; already at theoretical floor without WASM rebuild | **Skip (`0 B` ROI)** |
| **Monolith Exclusion Rule** | `cad.worker.ts`: Never import `buildMg2GearReducerAssembly` / `buildHg2JewelArborSubassembly` from `@sjcad/horology` | **`-9,824 B` avoided** | Zero functional impact (interactive UI calls parametric builders directly, not test harnesses) | **Mandatory `W7-UI` Gate** |

#### End-to-End Combined Reclamation Proof (Directly Measured in Single Vite Builds on `a59dfdae`)

| Build Configuration | `index-*.js` (Br11) | `cad.worker-*.js` (Br11) | `occt-wasm-*.js` (Br11) | Total App JS (Br11) | Delta vs `a59dfdae` | Headroom to `500,000 B` |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Baseline `main` (`a59dfdae`)** | `209,921 B` | `223,989 B` | `22,950 B` | **`456,860 B`** | `0 B` | `43,140 B` |
| **Tier-A (Plugin-Only: `1G + 1H-ALL`, ZERO app code edits)** | `199,023 B` | `223,989 B` | `22,950 B` | **`445,962 B`** | **`-10,898 B`** | `54,038 B` |
| **Tier-B (RECOMMENDED Pre-Wave 7 Seam Prep: `1B + 1G + 1H-ALL`)** | **`190,535 B`** | `223,989 B` | `22,950 B` | **`437,474 B`** | **`-19,386 B`** | **`62,526 B`** |
| **Tier-B + `W7-UI-COMPLETE` (`M6.1+M6.2` Worker Imports)** | `190,453 B` | `239,515 B` | `22,950 B` | **`452,918 B`** | `-3,942 B` | **`47,082 B`** |

*(Note: `1B` is slightly more compact in `viewport.ts` when `mkShapePreview` handles concave/holed sketch profiles cleanly via a ~25-LOC ear-clipping helper [`~+0.35 KB` Br11], keeping Tier-B Pre-Wave 7 Seam Prep safely **`<= 438,500 B`** — hard gate **`<= 439,500 B`**!)*

---

### 2.4 Reconciled Wave 7 + Milestone 7 `P-18` Allocation Table (Zero Tolerance Weakening!)

**Immutable Lock:** `DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% untouched**. Strictly **`3` `.js` assets** and `dist/sw.js < 5,000 B` preserved throughout Waves 7–8.

| Phase / Track | Target Chunk(s) & Scope | Exact Budget Delta (Brotli `q=11`) | Cumulative App JS | Remaining Reserve vs `500,000 B` | Hard Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`a59dfdae`)** | All `3` `*.js` assets (`dist/sw.js = 2,315 B`) | — | `456,860 B` | `43,140 B` | Measured (`check:bundle`) |
| **Pre-Wave 7 Seam Prep (`chore/wave-7-seam-prep`)** | **Tier-B Reclamation**: `three-browser-vite-plugin.ts` (`1G` `three.core.js` `toJSON/fromJSON` + `1H-ALL` `WebGLTextures`/`WebGLUniformsGroups`/`WebGLBackground` with exact build-time assertions) + `1B` (`viewport.ts` & `surface-analysis-overlay.ts` pure-TS `BufferGeometry` preview helper + ear-clipper for sketch fills) + `mate-solver.ts` `!body.grounded` fix + `DocumentSessionOptions.tessellationResolver` hook + `packages/app/package.json` (`"@sjcad/horology": "*"`) + `packages/cam/package.json` (`"@sjcad/interchange": "*"`) + `package-lock.json` sync | **`-18,650 to -19,386 B`** | **`~437,500–438,250 B`** | **`~61,750–62,500 B`** | **Hard Pre-Wave 7 Gate: `<= 439,500 B`** (`3` `.js` assets, `50/50 PASS` on `01`–`10` goldens, `E-01`/`E-05` PASS) |
| **Wave 7 Track A (`M6.3-MOVEMENT-KINEMATICS`)** | `@sjcad/horology` (`packages/horology/src/kinematics/**` — 100% headless, `+0 B` in `dist/`) | **`+0 B`** | `<= 439,500 B` | `>= 60,500 B` | **Hard Gate: `+0 B` (`<= 439,500 B`)** |
| **Wave 7 Track B (`M7.1-CAM-CORE`)** | `@sjcad/cam` (`packages/cam/src/{library,ir,toolpaths,sim}/**` — 100% headless, `+0 B` in `dist/`) | **`+0 B`** | `<= 439,500 B` | `>= 60,500 B` | **Hard Gate: `+0 B` (`<= 439,500 B`)** |
| **Wave 7 Track C (`W7-UI`)** | `cad.worker` (`M6.1`+`M6.2` interactive horology `+15.5 KB` — **NO `MG-2`/`HG-2` monoliths!** + RPC handlers & `horology` mixed-scale viewport deflection guard via `DocumentSessionOptions.tessellationResolver` `+3.5 KB`) + `index` (compact 3-tab hidden-by-default `HorologyPanel` reusing `panel-helpers.ts` + `.ribbon-group-horology-overflow` at `left: 1120px; top: 184px; height: 60px;` + `cad-client`/`main` `+4.0 KB`; `assembly-panel.ts` & `machinery-panel.ts` untouched) | **`+22,500 to +24,500 B`** *(hard cap `<= +25,000 B`)* | **`~460,000–462,600 B`** | **`~37,400–40,000 B`** | **Hard Post-Wave 7 Gate: `<= 464,000 B`** (`>= 36.0 KB` direct M7 reserve; `01`–`10` `0.0000%` golden diff) |
| **Milestone 7 (`M7.1`–`M7.3` CAM Workbench UI, Wave 8–9)** | `cad.worker` (`@sjcad/cam` 2.5D/3-axis/Z-map/BVH/4-5-axis/post-processors `~+22–26 KB` + RPCs `~+3 KB`) + `index` (compact `CamPanel` reusing `panel-helpers.ts` + Three.js `LineSegments` toolpath & Z-map stock mesh overlay `~+6–7 KB`) | **`+31,000 to +36,000 B`** *(plus `~3.5–5.5 KB` `1H-d` emergency reserve if needed!)* | **`~491,000–498,600 B`** | **`>= 1,400–9,000 B`** *(or `>= 7–14 KB` w/ `1H-d`)* | **Immutable `P-18` Gate: `<= 500,000 B`** (`scripts/check-bundle-size.mjs`) |

*(Alternative Option — Tier-A in Pre-Wave 7 Seam Prep: If `@adams` prefers zero viewport source edits in Pre-Wave 7 Seam Prep, Tier-A [`1G + 1H-ALL`, `-10,898 B`] resets `main` to `445,962 B <= 447,000 B`, Wave 7 closes at `<= 472,000 B` [`28.0 KB` direct reserve], and Lever `1B` [`-8,290 B`] activates in Pre-Wave 8 Seam Prep -> identical `~36.3 KB` total Milestone 7 reserve. **Recommendation:** Activate **Tier-B (`-19,386 B`)** in Pre-Wave 7 Seam Prep so the entire `1B + 1G + 1H` viewport suite is verified once upfront and Wave 7 closes with **`>= 36–40 KB` direct visible headroom**!)*

### 2.5 Confirmation: Zero `occt-wasm` WASM Rebuild Required for Wave 7 (`M6.3` + `M7.1`)

- **`occt-wasm-BOTzB_Y6.wasm` (`occt-wasm@5.18.6-sjcad.1`):** **`4,620,162 B`** Brotli `q=11` / `5,000,000 B` limit (**`379,838 B` headroom**; `179,838 B` below `4.8 MB` internal target).
- **Verified Binding Coverage for Wave 7 (`packages/kernel/src/port/brep-kernel.ts`):**
  - **`M6.3` Movement Kinematics, Escapements & `HG-3`:** Uses strictly existing `BRepKernel` port methods already validated in Wave 6 (`createPlanarFaceFromCurveLoops`, `createClosedWireFromCurves2D`, `extrudeShape`, `locateShape`, `measureOverlapVolume` [`Common(fuzzy=0)`], `booleanFuse`/`booleanCut`/`booleanIntersect`, `tessellate`, `exportXcafStep`, and `releaseShape`, backed internally by `occt-wasm-kernel.ts`'s `checkpoint`/`releaseSince` arena cleanup).
  - **`M7.1` Multi-Axis CAM Core Foundation:** 2.5D pocketing/contouring/adaptive clearing/drag-knife run in pure TS + `@sjcad/interchange` `Polygon2DKernel` (`clipper2-ts`); 3-axis drop-cutter, Triangle BVH, and `Float32Array` Z-Map stock simulation consume `BRepKernel.tessellate()` + existing `getFaceSurfaceData` / `getFacePointOnSurface` / `getFaceSurfaceNormal` / `projectPointOnFace` / `getBoundingBox` bindings.
- **Verdict:** **`0` WASM rebuilds required for Wave 7** (`occt-wasm@5.18.6-sjcad.1` stays locked at `4,620,162 B`).

---

## 3. Pillar 2 — Compute, Memory, CI 2-Core V8 Coverage & Dependency Hygiene Budgets

### 3.1 `M6.3` Multi-Wheel Kinematic Sweep Compute & WASM Heap Profile (Empirically Measured)

Executed directly on live `occt-wasm@5.18.6-sjcad.1` + live `@sjcad/horology::buildWatchGear3D` (Node `v26.13.1`, desktop Ryzen 9 3950X, `horology` precision profile, `P-13 = 0` leaks) modeling a complete **ETA 6497-1 class 4-stage epicycloidal going train** (`18,000 A/h = 2.5 Hz`, exact `600:1` center-to-escape ratio) plus a 15-tooth club-tooth escape wheel:

| Stage / Operation | Teeth & Module | Build Time (`ms`) | `isValid` / `maxTol` | 36-Step `Common(fuzzy=0)` Sweep (`ms`) | Per-Step (`ms`) | Max Overlap (`mm³`) |
| :--- | :--- | ---: | :---: | ---: | ---: | ---: |
| **Stage 1: Barrel -> Center** | `80T × 10T`, `m = 0.14 mm` (`cd = 6.3000 mm`) | `1,313 + 141 = 1,454 ms` | `true` / `1.0e-7 mm` | **`6,671.0 ms`** | `185.3 ms` | `0.00e+0` |
| **Stage 2: Center -> Third** | `64T × 8T`, `m = 0.11 mm` (`cd = 3.9600 mm`) | `881 + 110 = 991 ms` | `true` / `1.0e-7 mm` | **`5,004.7 ms`** | `139.0 ms` | `0.00e+0` |
| **Stage 3: Third -> Fourth** | `60T × 8T`, `m = 0.09 mm` (`cd = 3.0600 mm`) | `819 + 109 = 928 ms` | `true` / `1.0e-7 mm` | **`4,749.9 ms`** | `131.9 ms` | `0.00e+0` |
| **Stage 4: Fourth -> Escape** | `60T × 6T`, `m = 0.08 mm` (`cd = 2.6400 mm`) | `844 + 81 = 925 ms` | `true` / `1.0e-7 mm` | **`4,279.7 ms`** | `118.9 ms` | `0.00e+0` |
| **15T Club-Tooth Escape Wheel** | `15T`, `R = 3.20 mm`, `H = 0.18 mm` (planar lines) | **`10.2 ms`** | `true` | `~350–900 ms` *(est. vs pallet)* | `~10–25 ms` | — |
| **TOTAL 4-Stage Train (`8` Gears + Esc. Wheel)** | **`144` `Common(fuzzy=0)` checks** | **`4,309.2 ms`** | **`100% valid`** | **`20,705.7 ms`** | **`143.8 ms`** | **`0.00e+0`** |
| **TRAP Comparison: `distanceBetween` (`60T×6T`)** | `BRepExtrema_DistShapeShape` on Stage 4 | — | — | **`177,400 ms` proj. (`144` checks)** | **`1,231.9 ms`** | `10.4×–37×` slower! |

**Memory & Leak Telemetry (`P-12`, `P-13`, `P-17`):**
- **Node RSS:** `395.2 MiB` (post-init) -> `428.0 MiB` (after 8 BSpline watch gears) -> **`512.6 MiB`** (after 144 `Common` booleans).
- **WASM Linear Heap (`P-12`):** Remains **`128.0 MiB` (`0.125 GiB`, `5%` of `2.5 GB` cap)** with per-step `releaseShape(wLoc)`/`releaseShape(pLoc)` discipline (full `HG-3` with mainplate/bridges/barrel/jewels/escapement stays `<= 256 MiB` / `10%` of `P-12`).
- **Handle Leak Invariant (`P-13`):** Final `kernel.getActiveShapeCount() === 0` (**`0` leaks**).
- **Main-Thread UI Blocking (`P-17 = 0`):** All `M6.3` kinematic sweeps and `W7-UI` builders run strictly inside `cad.worker.ts`; step poses stream back as compact `Float32Array`/`Mat3x4` instance transforms (`< 2 KB` per step, `< 1 ms` main-thread `InstancedMesh.setMatrixAt` apply -> **`0` long tasks `> 50 ms`**!).

---

### 3.2 CI 2-Core V8 Coverage Timeout Budget (`.github/workflows/ci.yml` — Hard Cap `10m00s`, Target `< 7m30s`)

Wave 6 merged CI `coverage` runs on `ubuntu-latest` (`2` vCPUs, V8 coverage instrumentation, `withVitestBoundedConcurrency()` clamping `hardwareConcurrency = 1`):
- **PR #65 (`M6.1`):** `5m15s` (`315 s`) | **PR #66 (`M6.2`):** `3m44s` (`224 s`) | **PR #67 (`W6-UI`):** `5m42s` (`342 s`).
- **Current Baseline:** **`5m15s–5m42s`** against **`10m00s` (`600 s`)** hard job timeout -> **`4m18s–4m45s` (`258–285 s`) raw headroom**, or **`1m48s–2m15s` (`108–135 s`) budget to stay strictly `< 7m30s` (`450 s`)!**

**CRITICAL CI FINDING:** Running all `144` BSpline `Common(fuzzy=0)` checks (`20.7 s` desktop × `3.5–5.0×` CI V8 multiplier = **`72–103 s`**) inside a single Vitest suite would consume **`~70%`** of our entire `< 7m30s` headroom AND exceed a `60 s` per-`it()` timeout!

#### Mandatory Wave 7 CI Suite Split & Timeout Matrix

| Wave 7 Test Suite | Desktop Measured / Est. | CI 2-Core V8 (`~3.5–4.5×`) | Mandatory `it(...)` Split & Timeout Rule |
| :--- | ---: | ---: | :--- |
| **`M6.3` Pure Kinematic Solver (`A-08`: 4-stage gear train ratios/phases + `SE(3)` warm-start `solveAssemblyMatesV2` + 48-month perpetual calendar `cam_follower` lift, `36–360` steps)** | `~0.15–0.35 s` | `~0.6–1.5 s` | Pure math + `SE(3)` solver; full **`36–360` steps** in default `15_000 ms` timeout! |
| **`M6.3` Escapement 3D B-Rep Builders & Kinematics (Swiss lever 15T club-tooth + pallet fork + roller, co-axial, chronometer detent — `36`-step escapement sweep)** | `~1.0–1.8 s` | `~4–8 s` | Planar/arc escapement profiles run fast (`~10–25 ms/step`); split into `swiss-lever` (`36` steps), `co-axial`, and `detent` `it(...)` blocks (`30_000 ms` timeout each) |
| **`M6.3` `HG-3` Full Hand-Wound Movement Assembly (4-stage train + barrel + mainplate/bridges + 17 jewels + escapement + `H-04`/`H-06`/AP242 STEP)** | `~6.0–8.5 s` *(4.3 s gears + 1.5 s plates/jewels + 1.5 s STEP)* | `~24–36 s` | **Cap CI unit BSpline mesh sweeps to `12` steps/stage (`48` checks = `6.9 s` desktop) OR `2` representative stages × `12` steps (`24` checks = `3.4 s` desktop) in unit, full `4 × 36` in desktop `bench`!** Split `HG-3 build & H-04/H-06/STEP` vs `HG-3 B-Rep mesh sweep` into separate `it(...)` blocks (`45_000 ms` timeout each). **NEVER call `distanceBetween` in any kinematic loop!** |
| **`M7.1` `@sjcad/cam` Core Unit Suites (`C-02`, `C-03`, `C-05`, `C-06`, `C-10`, Tool/Stock/WCS/IR, Z-Map `100×100@0.2mm`, BVH `5K`-tri test)** | `~1.5–2.5 s` | `~6–11 s` | Keep CI unit Z-Map grid `<= 500×500` (`0.2 mm` pitch) and CI unit drop-cutter test mesh `<= 5K–10K` tris (`< 0.5 s` desktop); run full `C-09` (`100×100 @ 0.1 mm`, `50K` tris) strictly in desktop `bench` (`30_000 ms` timeout on multi-op suites) |
| **`W7-UI` Unit Tests (`packages/app/tests/w7-ui.test.ts` — pure Node TS)** | `~0.2 s` | `~0.8 s` | Default `5_000 ms` timeout |
| **Total Wave 7 Incremental CI `coverage` Impact** | **`~+10–14 s`** | **`~+38–58 s`** | **Projected Post-Wave-7 CI `coverage`: `6m00s–6m40s` (`<= 67%` of `10m`, safely `< 7m30s`!)** |

---

### 3.3 `M7.1` Z-Map (`Float32Array`) Resolution, RAM/CPU & BVH Drop-Cutter Throughput (`C-09`, `P-17 = 0`)

Empirically measured on desktop (AMD Ryzen 9 3950X, Node `v26.13.1`, pure TS — zero native/WASM addons):

#### A. Z-Map Heightfield (`Float32Array`) Memory & Cut-Stamp Throughput

| Stock Envelope & Pitch | Grid Dimensions | Cell Count | `Float32Array` RAM | Allocation + Fill | `5,000` Ball-Endmill (`R=3 mm`) Cut Stamps | Worker / Shop Profile |
| :--- | :---: | ---: | ---: | ---: | ---: | :--- |
| **`100 × 100 mm @ 0.10 mm`** (`C-09` std) | `1,001 × 1,001` | `1.00 M` | **`3.8 MiB`** | `1.7 ms` | `49.9 ms` (`3.50 M` updates) | **Default interactive 3-axis sim** |
| **`100 × 100 mm @ 0.05 mm`** (fine) | `2,001 × 2,001` | `4.00 M` | **`15.3 MiB`** | `8.6 ms` | `222.6 ms` (`13.33 M` updates) | High-detail watch case / fixture |
| **`100 × 100 mm @ 0.02 mm`** (ultra) | `5,001 × 5,001` | `25.01 M` | **`95.4 MiB`** | `41.0 ms` | `916.9 ms` (`129.84 M` updates) | Fine horology cavity (`<= 100 MB` cap!) |
| **`200 × 150 mm @ 0.10 mm`** (medium) | `2,001 × 1,501` | `3.00 M` | **`11.5 MiB`** | `5.9 ms` | `43.6 ms` (`6.18 M` updates) | Standard aluminum/brass billet |
| **`200 × 150 mm @ 0.05 mm`** (med-fine) | `4,001 × 3,001` | `12.01 M` | **`45.8 MiB`** | `19.7 ms` | `170.7 ms` (`28.61 M` updates) | Precision fixture finish verification |
| **`400 × 300 mm @ 0.20 mm`** (Haas/Tormach coarse) | `2,001 × 1,501` | `3.00 M` | **`11.5 MiB`** | `4.8 ms` | `12.0 ms` (`2.10 M` updates) | **Default full-table envelope sim** |
| **`400 × 300 mm @ 0.10 mm`** (Haas/Tormach std) | `4,001 × 3,001` | `12.01 M` | **`45.8 MiB`** | `20.4 ms` | `53.1 ms` (`8.11 M` updates) | Full-table standard verification |
| **`400 × 300 mm @ 0.05 mm`** (Haas/Tormach fine) | `8,001 × 6,001` | `48.01 M` | **`183.2 MiB`** | `78.3 ms` | `169.7 ms` (`34.90 M` updates) | **WARN:** Cap auto-resolution to `<= 16M` cells (`64 MiB`) by default; allow `<= 25M` cells (`100 MiB`) explicit opt-in! |

**Mandatory Z-Map RAM & Worker Streaming Guardrails (`P-12`, `P-17 = 0`):**
1. **Default Auto-Resolution Cap:** Compute `pitchMm = Math.max(requestedPitchMm, Math.sqrt((stockX * stockY) / 16_000_000))` so default Z-Map RAM never exceeds **`64 MiB`** (hard opt-in cap **`25M` cells = `100 MiB`**, keeping total Worker JS + WASM memory `< 300 MiB`, `<= 12%` of `P-12 <= 2.5 GB`!).
2. **Zero-Stall Viewport Streaming (`P-17 = 0`):** Never serialize or send a `12M–25M`-cell `Float32Array` to the main thread! Downsample Z-Map inside `cad.worker.ts` to a **`<= 256×256` (`<= 131K` tris, `~2.4 MB` `Transferable` VBO)** preview mesh (or dirty-tile patch) and stream toolpath polylines as flat `Float32Array` `Transferable` segments (`rapid` vs `cut` buffers) so main-thread upload stays **`< 4 ms` (`0` long tasks `> 50 ms`)**.

#### B. Flat Triangle BVH Build & 3-Axis Drop-Cutter Throughput (`C-09 <= 10,000 ms`)

Empirically measured on a `100 × 100 mm` wavy freeform surface (`R = 3.0 mm` ball endmill, `0.1 mm` stepover = `1,001` passes) using flat TypedArray BVH (`nMinX/MaxX/MinY/MaxY/MaxZ` + `leftOrStart/rightOrCount`, zero heap allocations in inner loop):

| Tessellated Part Mesh | BVH Build Time | BVH Nodes | `401,401` Queries (`0.1 × 0.25 mm`) | Throughput | Projected `1.002M` Queries (`0.1 × 0.1 mm`) | `C-09 <= 10,000 ms` Verdict |
| :--- | ---: | ---: | ---: | ---: | ---: | :---: |
| **`9,800` Triangles** | `5.6 ms` | `2,815` | **`1,395.8 ms`** | `288k q/s` | `3,477 ms` | **PASS (`2.9×–7.2×` margin)** |
| **`51,200` Triangles** | `20.6 ms` | `16,383` | **`4,355.3 ms`** | `92k q/s` | `10,850 ms` | **PASS @ `0.25 mm` adaptive** *(brute `0.1×0.1` over!)* |
| **`101,250` Triangles** | `13.2 ms` | `30,845` | **`7,138.8 ms`** | `56k q/s` | `17,785 ms` | **PASS @ `0.25–0.5 mm` adaptive** *(brute `0.1×0.1` fails!)* |

**Mandatory `M7.1` `C-09` Architecture Rules (Preventing Naive `17.8 s` Timeout):**
1. **Adaptive Along-Pass Sampling (not brute uniform `0.1 mm`):** Sample along each `0.1 mm` stepover scanline at `0.5 mm` base step and recursively bisect ONLY where chordal error exceeds `op.toleranceMm` (`1e-3 mm` for `C-02`) — typically `~200K–450K` queries instead of `1M` (**`2.5×–5×` speedup** while guaranteeing exact `C-02 <= 1e-3 mm`!).
2. **Precomputed SoA Triangle Plane/Edge Cache:** Precompute `(nx, ny, nz, invDenom, d00, d01, d11)` once during BVH build (`+28 B/tri` = `2.8 MB` at `100K` tris) instead of per-query cross products & `Math.hypot` — cuts inner-loop FLOPs by `~45%` (**`~2.5–4.0 s` on `100K` tris, `> 2.5×` under `C-09 <= 10 s`**!).
3. **Analytic Arc Preservation (`C-03 = 100%`):** 2.5D contouring/pocketing MUST detect analytic `arc`/`circle` primitives from `Export2DDocument`/B-Rep edges and emit canonical `arc-cw` / `arc-ccw` IR moves (`G2`/`G3`) rather than faceting circular bosses/holes into `G1` chords!

---

### 3.4 Workspace Dependency & Lockfile Hygiene Audit (`@sjcad/cam` & `@sjcad/app`)

Programmatically audited all 7 `packages/*/package.json` files and `package-lock.json` on `a59dfdae`:

- **Current Acyclic `@sjcad/*` DAG:**
  - `@sjcad/kernel` -> `[]`
  - `@sjcad/interchange` -> `[@sjcad/kernel]` *(owns `clipper2-ts@^2.0.1-19` & `Polygon2DKernel`)*
  - `@sjcad/assembly` -> `[@sjcad/kernel]`
  - `@sjcad/leather` -> `[@sjcad/kernel, @sjcad/interchange]`
  - `@sjcad/horology` -> `[@sjcad/kernel, @sjcad/assembly, @sjcad/interchange]`
  - `@sjcad/cam` -> `[@sjcad/kernel]`
  - `@sjcad/app` -> `[@sjcad/kernel, @sjcad/interchange, @sjcad/leather, @sjcad/assembly]`
- **Required Pre-Wave 7 Seam Prep Additions (Strictly Verified Acyclic):**
  1. **`packages/cam/package.json`:** Add **`"@sjcad/interchange": "*"`** alongside `"@sjcad/kernel": "*"` (matching `@sjcad/leather`! Gives `@sjcad/cam` full access to `createClipper2PolygonKernel()`, `Polygon2DKernel`, `Export2DDocument`, and `knife-kinematics` without duplicating `clipper2-ts` in `packages/cam/package.json`).
  2. **`packages/app/package.json`:** Add **`"@sjcad/horology": "*"`** (required for `W7-UI` inside `cad.worker.ts`; main-thread imports remain structurally blocked by the 6-package Single-Side Worker Import Guard!).
  3. **Mandatory Lockfile Sync:** Run **`npm install --package-lock-only`** in Pre-Wave 7 Seam Prep so `.github/workflows/ci.yml` `npm ci` passes cleanly with zero lockfile drift!
- **Verified Cleanliness Metrics (`a59dfdae`):**
  - **Cycle Check (DFS on Proposed Wave 7 DAG):** **`ACYCLIC = true`** (`0` cycles; `packages/kernel/tests/boundaries.test.ts` stays `5/5 PASS`).
  - **Lockfile Entries:** `415` resolved `node_modules/` packages; **`0` duplicate majors/minors** across all core deps (`vite@6.4.6`, `vitest@4.1.12`, `three@0.175.0`, `esbuild@0.25.12`, `rollup@4.68.8`, `occt-wasm@5.18.6-sjcad.1`, `clipper2-ts@2.0.1-19`, `typescript@5.9.3`, `eslint@9.39.5`, `fast-check@4.11.0`, `@playwright/test@1.65.1`).
  - **License Compliance:** **`0` non-dev GPL packages** (`MIT: 333`, `Apache-2.0: 35`, `ISC: 17`, `BSD-3-Clause: 9`, `BSD-2-Clause: 6`, `BlueOak-1.0.0: 3`, `BSL-1.0: 1`, `CC-BY-4.0: 1`, `0BSD: 1`, `Python-2.0: 1`, `MIT OR Apache-2.0: 1`; `occt-wasm` is `LGPL-2.1-only` + OCCT exception in `wasm/THIRD_PARTY_NOTICES.md`).

---

## 4. Pillar 3 — Physical Shop & Manufacturing Hardware Readiness (`HG-3` & `M7.1` CNC `OR-08`)

### 4.1 `HG-3` Full Hand-Wound Movement (`ETA 6497-1` `36.60 × 4.50 mm` Class) — Shop Manufacturability Boundary

- **Reference Yardstick (`OWNER-INPUTS.md` §5.3, `WEB` — envelope & part-list reference ONLY; SJ Cad builds an original parametric movement and NEVER copies proprietary ETA drawings):**
  - `16½ lignes`, diameter **`36.60 mm`**, height **`4.50 mm`**, **`17` jewels**, **`18,000 A/h`** (`2.5 Hz`, `600:1` center-to-escape ratio with `15T` escape wheel), `~46 h` power reserve.
- **Physical Shop Manufacturability Boundary (`REFERENCE-SPECS.md` §4.3):**

| Movement Subsystem | Typical Critical Tolerance / Scale | In-House Owner Shop (`Bridgeport DRO` / Future `Haas`/`Tormach` / `DLP`+Casting) | Required Specialist Vendor Fabrication Pathway | SJ Cad Tier-1 Handoff Deliverable |
| :--- | :--- | :--- | :--- | :--- |
| **Mainplate & Bridges (`CuNi12Zn24` / `CuNi18Zn20` German silver or `CuZn39Pb3` brass)** | Jewel pocket bores `Ø0.80–3.00 mm` at **`-0.010 mm` press-fit (`±0.002 mm`)**, center-distance accuracy **`±0.003–0.005 mm`** | **Not feasible** on manual Bridgeport (`~±0.015 mm`) or `8k–10k rpm` VMC without jig boring/thermal control | Ultra-precision watch mill (`Kern Micro`, `Willemin-Macodel 401S2/408PA`, `Fehlmann Picomax`, `< 1.5 µm`) + precision jewel reaming | **AP242 XCAF STEP** + Companion Horology Setup Sheet (jewel seat datum coordinates, `0.010 mm` interference callouts, `H-04` axial/radial stack report) |
| **Going-Train Wheels & 15T Club-Tooth Escape Wheel (`m = 0.08–0.14 mm`, brass/steel)** | Tooth tip lands **`0.013–0.035 mm`** (`< 0.020 mm` VDA 4955 threshold!), flank form `<= 0.002 mm` | **Not feasible** in-house | Watchmaking gear hobbing/fly-cutting, micro-wire EDM (`0.02–0.05 mm` wire), or LIGA (escape wheel) | **AP242 STEP + Mandatory `H-06` Sub-`0.020 mm` Export Warning Report** instructing vendor to set STEP import healing `<= 0.001 mm` |
| **Pinions, Stepped Arbors, Winding Stem & `S0.3`–`S2.0` Screws (hardened steel)** | Pivot diameters `Ø0.14–0.35 mm` (`±0.002 mm`), burnished pivots, concentricity `<= 0.003 mm` | **Not feasible** (`H-07` Turning CAM stays **`DECLARED-GAP`** per Owner Q4/`G-09`!) | Swiss-type sliding-head lathe (`Tornos SwissNano 4/7/10`, `Citizen Cincom L12`, `Star SR-10J`) + pinion cutting & pivot burnishing | **AP242 STEP + Companion Horology Setup Sheet** (`H-07` `DECLARED-GAP` preserved; datum axis, concentricity, burnishing notes, **`0` lathe G-code tokens**) |
| **Pallet Fork & Ruby Pallet Stones / Impulse Jewel** | Lift/lock/drop geometry `±0.005 mm`, shellac-set synthetic ruby stones | **Not feasible** in-house | Wire EDM fork + purchased synthetic ruby stones (Seitz/Comadur) | **AP242 STEP** + Escapement Kinematics Verification Sheet (lock, drop, lift angle, draw angle, banking-pin clearance) |
| **Watch Case (`HG-1`, brass/bronze/steel)** | External sculpted lugs castable; movement seat `Ø36.60 mm` (`IT7`/`IT8`) | **FEASIBLE IN-HOUSE:** DLP resin pattern (`OR-03` shrink) -> perforated flask (`2.5×4`–`4×6 in`) -> post-cast finish bore (`+0.30–0.50 mm` stock) on lathe / Bridgeport DRO | Optional CNC finish turning/milling | `OR-03` scaled STL/3MF + Bridgeport DRO / CNC setup sheet |

- **Open Normative Horology Standards Procurement Checklist (`OWNER-INPUTS.md` §4 — `0` Purchased Yet, Zero-Fabrication Preserved):**
  1. **`NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525`/`526` (`~CHF 42` ex-VAT):** Owner sends draft email in `OWNER-INPUTS.md` §4 to `nihs@fhs.swiss`. SJ Cad ships pluggable `WatchGearProfileTable` (`NIHS_20_02_CLASSICAL_REFERENCE` tagged `normativelyVerified: false`; `0` copyrighted tables committed; `NORTH-STAR.md` §1 untouched).
  2. **`NIHS 04-04` (`~CHF 35–42`, 2 pp.) & Seitz Jewel Chart:** Normative radial sideshake, axial endshake & per-diameter friction-jewel press-fit (`0.010 mm` default tagged `sourceTag: 'reference-default'`).
  3. **`NIHS 06-10` (`~CHF 35–42`, 17 pp.):** Normative `S0.3`–`S2.0` watch screw thread profiles/tolerances (`sourceTag: 'reference-default'` nominal envelopes only).
  4. **`ISO 286-1/-2`, `ISO 53`, `ISO 10791-7:2020`:** Archival copies for `M6.2`/`M7.2` (`ISO 10791-7` needed before `M7.2` `C-04` 5-axis S-piece).
- **Out-of-Git Movement Test Specimens & License Hygiene (`OWNER-INPUTS.md` §6, `corpus-manifest.ts`):**
  - **`openmovement OM10`:** Confirmed **`CC BY-SA 3.0`** (`https://openmovement.org/general-conditions/`, free STEP after sign-up). **NEVER commit third-party STEP files to Git**; store strictly in `.corpus-cache/` with `.license-ack.json` + Zero-Fabrication uncached skip. **Physical Manufacturing Compliance Rule:** Any physical movement manufactured from OM10 drawings MUST obey OpenMovement's mandatory *ébauche* marking rules (engrave OM calibre number in balance area + manufacturer's own name/stamp, ShareAlike attribution, zero warranty).
  - **`Marco Lang Caliber ML01` (`Zweigesicht-1`):** Freely downloadable for manual local owner import testing; **no explicit SPDX redistribution clause verified on page** (`Unverified — needs spike` before any CI automation; never commit to Git).

---

### 4.2 `M7.1` CNC Mill/Router & Tooling Readiness (`OR-08`, `OWNER-INPUTS.md` §2, `REFERENCE-SPECS.md` §4.3)

#### A. Class-Default Machine Envelopes (`TODO-OWNER` — Tagged `reference-default` Until Purchase Finalized)

| Machine Class (`REFERENCE-SPECS.md` §4.3) | Work Envelope (`X × Y × Z`) | Spindle & Taper | Power & Rigidity Class | Target Controller (`M7.3` `OR-08`) |
| :--- | :--- | :--- | :--- | :--- |
| **Haas Mini Mill (current / earlier gen)** | `406 × 356 × 381 mm` (`16×14×15 in`) / earlier `406 × 305 × 254 mm` | `8,000 rpm` (earlier `6,000 rpm`; opt. `10,000 rpm`), **CAT-40** | `7.5 hp` (`5.6 kW`) peak; rigid cast-iron C-frame; flood coolant standard | **Haas NGC** (`M7.3` Tier-1 post) |
| **Tormach 1100MX** *(1500MX: `500×351×356 mm`)* | `457 × 279 × 413 mm` (`18×11×16.25 in`) | **`10,000 rpm`**, **BT30** | **`2.0 hp` (`1.5 kW`)**; light-medium C-frame; flood or mist/MQL coolant | **PathPilot (LinuxCNC)** (`M7.3` Tier-1 post) |

**Envelope Rule (`REFERENCE-SPECS.md` §4):** Default `M7.1` stock/work-envelope advisory uses the conservative intersection (**`406 × 279 × 254 mm`**, `sourceTag: 'reference-default'`) so any part/fixture validated against defaults fits **both** Haas Mini Mill and Tormach 1100MX until the owner names the exact purchase (`OWNER-INPUTS.md` §2 & §8 #2).

#### B. Starter Shop Tooling, Workholding & Coolant Defaults (All Explicitly Tagged `sourceTag: 'reference-default'`)

| Category | Starter Default Library Entries (`@sjcad/cam` `reference-default` presets) | Shop-Floor Notes |
| :--- | :--- | :--- |
| **Flat Endmills (Solid Carbide)** | `Ø3.0 mm` (`1/8 in`), `Ø6.0 mm` (`1/4 in`), `Ø10.0 mm` (`3/8 in`), `Ø12.0 mm` (`1/2 in`) — **3-flute ZrN/uncoated** (Al/Brass), **4-flute AlTiN/TiAlN** (Stainless) | `3–4×D` flute length default; enforce stickout + holder collision envelope (`C-08` prep) |
| **Ball & Bull-Nose Endmills** | Ball: `Ø3.0 mm`, `Ø6.0 mm` (`R1.5`/`R3.0`); Bull-nose: `Ø6.0 mm × R0.5 mm`, `Ø10.0 mm × R1.0 mm` | Primary 3-axis surface finish (`C-02`/`C-09`) |
| **Drills & Chamfer Mills** | `90°` Spot/Chamfer `Ø6.0 mm`; Jobber carbide/cobalt drills `Ø2.5` (`M3` tap), `Ø3.3` (`M4` tap), `Ø4.2` (`M5` tap), `Ø5.0`, `Ø6.0`, `Ø8.0 mm` | `G81`/`G83` peck-drill cycle IR (`peckDepth = 1.0–1.5×D` in Al/Brass, `0.5–1.0×D` in 304/316L) |
| **Workholding & Datums** | `6 in` Kurt-class CNC vise (hard/soft jaws, `G54` top-left-back fixed jaw), `123` parallels / fixture plate (`MG-3`) with `M6`/`1/4-20` grid | Store vise/clamp keep-out bounding boxes in `CamSetupSpec` for `M7.2` fixture collision checks |
| **Coolant Advisory** | `Al 6061-T6`: flood or MQL/mist + air blast (prevent chip re-welding); `Brass C36000`: dry air blast or light mist; `304/316L Stainless`: **mandatory flood coolant** (prevent work hardening) | Emit coolant mode (`flood` / `mist` / `air` / `off`) in controller-agnostic `CamProgram` IR |

#### C. Conservative Feeds, Speeds & `C-06` Adaptive Clearing Engagement Limits (`6k–10k rpm` Spindle Class, `reference-default`)

*Values calibrated for a **`Ø6.0 mm` carbide endmill** capped to `6,000–10,000 rpm` (`2 hp` Tormach 1100MX safe upper bound; Haas Mini Mill can run at upper end of range):*

| Material (`OWNER` Shop Alloys) | Tool Coating & Flutes | Surface Speed `Vc` (`m/min`) | `Ø6 mm` Spindle RPM (Clamped `<= 10k`) | Chip Load `fz` (`mm/tooth`) | Adaptive Axial Depth `ap` | Adaptive Radial `ae` / Max Engagement Angle `θ` (`C-06`) | Critical Physical Shop Constraint |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Aluminum `6061-T6`** | 3-flute uncoated/ZrN carbide | `180–250` | **`9,500–10,000 rpm`** *(Haas 6k: `6,000 rpm`)* | `0.035–0.055 mm` | `1.5–2.0×D` (`9–12 mm`) | **`ae = 15–20% D`** (`0.9–1.2 mm`, **`θ <= 45–53°`**) | High chip evacuation; never slot dry without air/mist; spindle-RPM-limited on `6k–10k` machines |
| **Free-Machining Brass `C36000`** *(+ `C83600`/`C85700` cast brass)* | 3-flute sharp uncoated carbide (`0°–5°` rake) | `120–180` | **`6,400–9,500 rpm`** | `0.030–0.050 mm` | `1.0–1.5×D` (`6–9 mm`) | **`ae = 15–20% D`** (`0.9–1.2 mm`, **`θ <= 45–53°`**) | Avoid aggressive positive-rake aluminum cutters that grab/chatter in brass; cast `C83600` run `~20%` slower |
| **Stainless Steel `304` / `316L`** | 4-flute AlTiN/TiAlN variable-helix carbide | `60–90` (`304`) / `50–75` (`316L`) | **`2,650–4,800 rpm`** | **`0.020–0.035 mm`** *(min `>= 0.015 mm` to avoid rubbing!)* | `1.0–1.5×D` (`6–9 mm`) | **`ae = 8–12% D`** (`0.48–0.72 mm`, **`θ <= 32–40°`**, **`C-06 <= θ + 2°`**!) | **CRITICAL:** Exceeding target engagement angle in corners causes instant work hardening & tool fracture; climb-milling + trochoidal corner arcs (`C-06`) + flood coolant mandatory! |

#### D. Strict Controller-Agnostic `CamProgram` IR Boundary (`OR-08` Non-Lock-In Gate)

- **Hard Architectural Boundary for `M7.1` (Wave 7 Track B):**
  - `M7.1` in `@sjcad/cam` MUST emit **strictly controller-agnostic `CamProgram` / `CamOperation` / `ToolpathMove` IR** (`rapid`, `linear`, `arc-cw`, `arc-ccw`, `drill-cycle`, `spindle`, `coolant`, `wcs: 'G54'..'G59'`, canonical `mm`, `mm/min`, `rpm`, with `toolpathMetadata` preserving exact `C-03` analytic arc geometry and `C-06` engagement angle telemetry).
  - **`0` G-code text strings, `0` Haas NGC / PathPilot / Fanuc / GRBL post-processor code** in `M7.1`!
  - Per `OWNER-INPUTS.md` §7 **`OR-08`**, post-processor ordering in `M7.3` starts with the owner's actual purchased controller (defaulting to Haas NGC + PathPilot LinuxCNC first per `REFERENCE-SPECS.md` §4.3 if still `TODO-OWNER` at `M7.3` kickoff). Keeping `M7.1` strictly IR-pure guarantees zero rework when the owner finalizes their CNC mill model.

---

## 5. Summary of Actionable Mandates for `@adams` (`ADR 017` & `WAVE-7-MANIFEST.md`)

1. **Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep`) — Mandatory Before Wave 7 Branches:**
   - Implement **Tier-B `P-18` Reclamation (`-19,386 B`)**: extend `packages/app/three-browser-vite-plugin.ts` with Lever `1G` (`three.core.js` `toJSON/fromJSON`) + Lever `1H-ALL` (`WebGLTextures`, `WebGLUniformsGroups`, `WebGLBackground`) with exact-match build-time assertions; implement Lever `1B` pure-TS `BufferGeometry` preview helper in `viewport.ts` + `surface-analysis-overlay.ts` (replacing the 7 preview geometries + `Shape`/`Path`). **Hard Exit Gate: `<= 439,500 B` App JS Brotli `q=11` across strictly `3` `.js` assets, `dist/sw.js < 5,000 B`, `50/50 PASS` on `01`–`10` Layer 2 goldens.**
   - Update `packages/cam/package.json` (`"@sjcad/interchange": "*"`), `packages/app/package.json` (`"@sjcad/horology": "*"`), and sync `package-lock.json` via `npm install --package-lock-only` (`0` cycles, `boundaries.test.ts` `5/5 PASS`).
2. **Wave 7 Track A (`M6.3-KINEMATICS`, `@sjcad/horology`, `+0 B` App JS):**
   - Enforce direct `measureOverlapVolume` (`Common(fuzzy=0)`) — **never `distanceBetween` in kinematic loops** (`10.4×–37×` trap).
   - Run full `36+`-step `SE(3)`/analytic sweeps + `36`-step escapement sweeps in unit/coverage, cap BSpline gear-train B-Rep `Common` sweeps in CI unit/coverage to `12` steps/stage split across `45_000 ms` `it(...)` blocks (keeping CI `coverage < 7m00s`).
3. **Wave 7 Track B (`M7.1-CAM-CORE`, `@sjcad/cam`, `+0 B` App JS):**
   - Strictly controller-agnostic `CamProgram` IR (`0` G-code posts before `M7.3` `OR-08`), `sourceTag: 'reference-default'` on all CNC envelopes/tooling/feeds.
   - Z-Map auto-resolution cap `<= 16M` cells (`64 MiB` default, `100 MiB` max); BVH adaptive along-pass chord sampling + SoA precomputed triangle planes so `C-09 <= 10,000 ms` passes with `> 2.5×` margin; preserve `100%` analytic `arc-cw`/`arc-ccw` IR moves (`C-03`).
4. **Wave 7 Track C (`W7-UI`, `packages/app/**`, Hard Cap `<= 464,000 B` App JS):**
   - Import ONLY interactive `M6.1` + `M6.2` `@sjcad/horology` APIs into `cad.worker.ts` — **strictly ban `buildMg2GearReducerAssembly` & `buildHg2JewelArborSubassembly` (`+9,824 B` monolith trap!)**.
   - Reuse `panel-helpers.ts` for hidden-by-default 3-tab `HorologyPanel` (`<= 464,000 B` post-W7 -> **`>= 36.0 KB` direct M7 reserve**), add `horology` mixed-scale viewport deflection clamp (`bboxDiagMm > 100 mm`), keep `01`–`10` goldens `0.0000%` untouched.
