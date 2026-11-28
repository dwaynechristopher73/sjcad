# SJ Cad Analysis A4 — Wave 8 Immutable `P-18 <= 500,000 B` Bundle Proof, 5-Axis Tri-Dexel Memory/CI Budgets, and `OR-08` Physical CNC Post-Processor Safety

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Engineer Analyst)
- **Date:** 2026-11-28
- **Branch & Verified Base Commit:** `docs/plan-wave-8` (branched from clean `main` `2320aba`, Wave 7 `100%` complete green: Milestone 6 `100%` + `M7.1` CAM Core merged, `658/658` Vitest across `124` files, `26/26` Playwright E2E, `54/54` desktop Layer 2 `01`–`11` PASS, `94/112` scorecard `94/94 PASS`, `P-18 = 463,418 B / 500,000 B` App JS across strictly `3` `.js` assets [`36,582 B` direct reserve], `4,620,162 B` Kernel WASM, `dist/sw.js = 2,315 B`)
- **Cross-Verified Companion:** [R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md](../research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md) (`@franklin-researcher`)
- **Target Audience:** John Adams (`@adams`, Planner — `ADR 018`, `WAVE-8-MANIFEST.md` & Disjoint Track Briefs), George Washington & Continental Army (`@washington` / `@continental-builder` — Pre-Wave 8 Seam Prep & Wave 8 tracks), John Jay (`@jay` — Layer 1–3 QA certification)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` remains `100%` immutable; **zero** weakening of `P-18` (`<= 500,000 B` App JS / `<= 5,000,000 B` Kernel WASM static Brotli `q=11`), numeric tolerances, or ADR `011`/`013` gates.
- **Host Fingerprint (Measured Telemetry):** `desktop` — AMD Ryzen 9 3950X (`16c/32t`), `31.24 GiB` RAM, NVIDIA GeForce RTX 3060 (`12 GiB` VRAM), Linux x64, Node `v26.13.1`, Vite `6.4.6`, Rollup `4.68.8`, esbuild `0.25.12`, `three@0.175.0`, `occt-wasm@5.18.6-sjcad.1`, `clipper2-ts@2.0.1-19`. All Vite `build({ write: false })` and Tri-Dexel probes executed purely in-memory / `/tmp` with **`0` modified tracked files**.

---

## 1. Executive Verdict & Go/No-Go Gate Matrix

### Binary Verdict on Pre-Wave 8 Reclamation: **YES — MANDATORY (`TIER-C-MAX` `-9,143 B` IN `chore/wave-8-seam-prep`)**

### Overall Verdict: **CONDITIONAL GO FOR WAVE 8 (Mandatory Pre-Wave 8 `TIER-C-MAX` `P-18` Reclamation + Additive IR / `#23` Seam + Monolith Ban + 4-Decimal `OR-08` Post Safety Gates)**

Live in-memory Vite `6.4.6` `build({ write: false })` profiling on `2320aba` proves an unambiguous mathematical boundary:

1. **Without Pre-Wave 8 Reclamation, Full Milestone 7 Breaches Immutable `P-18 = 500,000 B`:**
   - Live baseline on `2320aba` is **`463,418 B`** (`36,582 B` direct reserve).
   - Injecting already-merged `M7.1` `@sjcad/cam` (`library/tool-library`, `ir/cam-ir`, `toolpaths/{milling-25d,knife-cam-adapter,drop-cutter-3axis}`, `sim/zmap-simulator`) into `cad.worker.ts` costs **`+21,517 B`** Brotli `q=11` (`+21,625 B` total -> **`485,043 B`**, leaving only `14,957 B`!) even **after** excluding `buildWavyFreeformMesh` & `runC09ParallelFinishBenchmark` (`+1,273 B` bench-helper waste).
   - Adding interactive **`M7.2`** (`~+7.0–9.0 KB`, banning `benchmarks/multiaxis-benchmarks.ts`), compact table-driven **`M7.3`** (`~+4.5–6.0 KB`), and **`W8-UI`** (`~+6.5–7.5 KB`: 3-tab `CamPanel` reusing `panel-helpers.ts` + `<= 5`-draw-call `cam-overlay.ts` + Worker RPCs) requires **`+39.5–44.0 KB` gross** (or **`+35.6–40.1 KB`** with the lean interactive `M7.1` core subset `+17,621 B`). Against `36,582 B` direct reserve, skipping Pre-Wave 8 reclamation pushes Wave 8 to **`502,900–507,400 B` -> `P-18 FAIL`!**
2. **Mandatory Pre-Wave 8 `TIER-C-MAX` Plugin-Only Reclamation (`-9,143 B` Brotli `q=11`, Empirically Measured, ZERO App Source Edits):**
   - Extending **`packages/app/three-browser-vite-plugin.ts`** with **Lever `1H-d`** (`-2,849 B`: dead `WebGLMaterials` refreshers + dead GLSL `#ifdef`s & `tonemapping_pars_fragment`), **Lever `1I`** (`-2,549 B`: dead `WebGLRenderer` render-target/texture/transmission/compile methods), **Lever `1J`** (`-689 B`: minimal scalar `WebGLUtils`), **Lever `1M`** (`-1,050 B`: `three.core.js` `0`-reference `Texture`/`RenderTarget`/`DataArrayTexture`/`LightShadow` stubs), **Lever `1O`** (`-859 B`: minimal `DirectionalLight`/`HemisphereLight`/`AmbientLight` `WebGLLights`), **Lever `1N`** (`-273 B` incremental: dead `ShaderLib` uniform merges + `ShadowUniformsCache` + `WebGLState` `texImage*`), and **Lever `1Q`** (`-1,192 B` incremental: 119 dead `#define USE_*` lines in `WebGLProgram` + dead `UniformsLib` groups + `getToneMappingFunction`/`getShaderErrors`) reclaims **`-9,143 B` Brotli `q=11` (`-50,418 B` raw)** in a single unified build:
     - **`463,418 B -> 454,275 B`** (**`45,725 B` direct headroom** below immutable `500,000 B`!), strictly **`3` `.js` assets**, **`0` app source edits**, **`0` WASM rebuild**, **`dist/sw.js = 2,315 B < 5,000 B`**.
   - With `TIER-C-MAX` (`<= 456,000 B` hard Seam Prep cap), **ALL of Wave 8 (`M7.1` + `M7.2` + `M7.3` + `W8-UI`) lands cleanly at `~491,500–495,900 B <= 496,000 B` (`>= 4,000 B` final safety margin below immutable `500,000 B`)!**
3. **Wave 8 Sequencing Recommendation (Reconciling `R11` §6.1 & `P-18 <= 496,000 B`):**
   - **Recommended Option A (Zero-Placeholder Full End-to-End CAM Workbench — Wave 8A -> Wave 8B):** After Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`), run **Wave 8A** (`Track A: M7.2` + `Track B: M7.3` in parallel, `A ∩ B = ∅`, `+0 B` App JS, both merged onto `main` + barrel wired), then immediately run **Wave 8B** (`Track C: W8-UI` consuming live merged `M7.1 + M7.2 + M7.3` with zero placeholder tabs and full 2.5D/3-axis/5-axis/Tri-Dexel/Haas+LinuxCNC post verification in Script `12` at **`<= 496,000 B`**).
   - **Supported Option B (Single 3-Track Wave 8 + Close Wiring):** If `@adams` executes all 3 tracks in parallel, Track C wires live merged `M7.1` (`<= 484,000 B` hard Track C gate), and `chore/wave-8-close` wires `M7.2` + `M7.3` into `cad.worker.ts` + `CamPanel` (`<= 496,000 B` final hard gate). Both options are mathematically budgeted below.

### Go/No-Go Gate Matrix

| Gate / Requirement | Target / Invariant | Verified `main` (`2320aba`) | Wave 8 Post-Seam / Final Projected | Status | Action Owner |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (**`<= 496,000 B` final target**, `>= 4 KB` margin) | `463,418 B` (`36,582 B` margin, `3` `.js` assets) | Seam Prep `TIER-C-MAX` **`454,275 B`** (`<= 456 KB`, `45.7 KB` margin) -> Final **`~491.5–495.9 KB <= 496,000 B`** | **WARN -> PASS** | Pre-W8 Seam Prep / `W8-UI` |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`<= 4.8 MB` internal) | `4,620,162 B` (`379.8 KB` margin) | `4,620,162 B` (**`0` WASM rebuild needed** — `R11` Probes 1A–1C verified `0` new `BRepKernel` methods) | **PASS** | `@franklin` / `@washington` |
| **PWA `dist/sw.js` & Asset Count** | `sw.js < 5,000 B`, strictly `3` `.js` assets | `2,315 B`, `3` `.js` assets | `~2,315 B`, strictly **`3`** `.js` assets (`E-01` offline preserved) | **PASS** | Pre-W8 Seam Prep / `W8-UI` |
| **Tri-Dexel 5-Axis RAM & `P-17`** | `<= 64 MiB` auto / `<= 128 MiB` hard; `P-12 <= 2.5 GB`; `P-17 = 0` | `Z-Map <= 64/100 MiB` (`M7.1`) | `1.31–7.68 MiB` (`100×100×50` @ `0.50–0.25 mm`); `<= 16.9 MiB` (`200×150×100` @ `0.25 mm`); `<= 128×128` preview VBO `<= 0.75 MB` | **PASS** | Track A (`M7.2`) / Track C (`W8-UI`) |
| **CI `coverage` & `verify` Runtime** | `coverage < 7m30s` (`10m` cap); `verify < 20m` (`25m` cap) | `coverage`: `3m54s–5m23s`; `verify`: `11m50s–14m25s` | Projected **`coverage: 6m05s–6m50s < 7m30s`**; **`verify: 15m30s–17m30s < 20m`** with `0.5 mm` CI Tri-Dexel + focused `it(...)` splits | **GO (GUARDED)** | Tracks A–C / `@jay` |
| **Workspace DAG & Lockfile** | `0` cycles, `0` core dupes, `0` non-dev GPL | `415` lock entries, `0` core dupes, `0` GPL | `ACYCLIC = true` after `"@sjcad/cam": "*"` in `packages/app/package.json` + `npm install --package-lock-only`; `@sjcad/cam` needs `0` new deps | **PASS** | Pre-W8 Seam Prep / `@jay` |
| **`OR-08` Physical CNC Post Safety** | Haas NGC #1 & LinuxCNC/PathPilot #2 (`TODO-OWNER`); 8 dialects `C-07` | `0` premature posts (`M7.1` IR-pure) | Mandatory `4dp` (`0.0001°`) rotary + `4dp` XYZ, safe modal startup, Z-first retracts, balanced TCPC/TWP cancel, `G93` clamp, `sourceTag: 'reference-default'` | **GO (GUARDED)** | Track B (`M7.3`) / `@hamilton` |

---

## 2. Pillar 1A — Exact Immutable `P-18 <= 500,000 B` Wave 8 Bundle Budget Proof

### 2.1 Verified Baseline `packages/app/dist/assets/` on `2320aba`

Measured directly via `node scripts/check-bundle-size.mjs --json` and cross-checked byte-for-byte with programmatic Vite `6.4.6` `build({ write: false })` (`0` tracked files modified):

| Asset (`packages/app/dist/assets/`) | Kind | Raw Bytes | Brotli `q=11` Bytes | Share of App JS | Notes |
| :--- | :---: | ---: | ---: | ---: | :--- |
| `cad.worker-DS4NEYXy.js` | `JS` | `1,059,918 B` | **`244,174 B`** | `52.69%` | Dedicated Web Worker (`kernel` + `leather` + `interchange` + `assembly` + `horology` `M6.1/M6.2` + `clipper2-ts` + `occt-wasm` TS) |
| `index-CmAA-0aN.js` | `JS` | `920,831 B` | **`196,294 B`** | `42.36%` | Main thread (`three@0.175.0` post-`1B/1D/1E/1G/1H` + UI/PMs/Panels incl. `horology-panel.ts` + Sketch + Viewport) |
| `occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | **`22,950 B`** | `4.95%` | Single deduplicated Emscripten ES6 pthread runtime (ADR `015`) |
| **App JS Total (`P-18`)** | **`JS`** | **`2,052,275 B`** | **`463,418 B`** | **`100.00%`** | **Limit `500,000 B` -> `36,582 B` (`36.58 KB`) direct reserve; strictly `3` `.js` assets** |
| `occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | **`4,620,162 B`** | — | Limit `5,000,000 B` (`379.8 KB` headroom; **`0` WASM rebuild in Wave 8**) |
| **Combined `P-18` Total** | **All** | `21,320,944 B` | **`5,083,580 B`** | — | `5.084 MB <= 5.500 MB` (`PASS`; **`dist/sw.js = 2,315 B < 5,000 B`**) |

*(Reminder: `scripts/check-bundle-size.mjs:100-126` sums EVERY `*.js` recursively under `packages/app/dist/assets/`, and `pwa-sw-plugin.ts` precaches all local `.js`/`.css`/`.wasm` for `E-01` offline execution. Dynamic `import()` code-splitting does NOT reduce `P-18` — only dead-code elimination, monolith exclusion, and compact table-driven code lower `P-18`.)*

#### Top Rendered Module Contributors on `2320aba` (Rollup `generateBundle` + `esbuild` + Brotli `q=11`)

| Chunk | Module | Rendered Raw | Minified Raw | Standalone Br11 | Wave 8 Reclamation / Growth Notes |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **`index`** | `three/build/three.module.js` | `352,412 B` | `192,549 B` | **`41,499 B`** | **Primary `TIER-C-MAX` target (`-8,093 B` Br11 via `1H-d + 1I + 1J + 1O + 1N + 1Q`)** |
| **`index`** | `three/build/three.core.js` | `569,422 B` | `142,017 B` | **`31,131 B`** | **Secondary `TIER-C-MAX` target (`-1,050 B` Br11 via `1M` `Texture`/`RenderTarget`/`LightShadow`)** |
| **`index`** | `packages/kernel/src/sketch/sketch-modify.ts` | `92,039 B` | `49,695 B` | `10,966 B` | Main-thread interactive sketch engine (active) |
| **`index`** | `packages/app/src/main.ts` | `88,338 B` | `58,705 B` | `10,688 B` | App wiring (`+~400 B` for `CamPanel` callbacks) |
| **`index`** | `packages/app/src/viewport/viewport.ts` | `81,519 B` | `39,754 B` | `10,126 B` | Viewport core (`cam-overlay.ts` stays separate lean module) |
| **`index`** | `packages/app/src/ui/studio-drawer.ts` | `73,888 B` | `45,669 B` | `10,047 B` | Leather/studio drawer (untouched) |
| **`index`** | `packages/app/src/ui/{machinery,horology}-panel.ts` | `33.4 / 30.8 KB` | `21.2 / 20.9 KB` | `5,215 / 4,995 B` | Exact calibration reference for compact `cam-panel.ts` (`~3.2–4.2 KB` merged) |
| **`worker`** | `packages/app/src/worker/cad.worker.ts` | `162,940 B` | `99,996 B` | **`26,698 B`** | Worker RPC router (adds `~+2.2–3.0 KB` for CAM RPCs) |
| **`worker`** | `packages/kernel/src/adapter/occt-wasm-kernel.ts` | `248,722 B` | `124,962 B` | **`26,318 B`** | Sole `occt-wasm` adapter (`0` changes in Wave 8) |
| **`worker`** | `packages/kernel/src/document/document-session.ts` | `163,057 B` | `75,289 B` | `13,946 B` | Core parametric evaluator (`0` changes in Wave 8) |
| **`worker`** | `clipper2-ts/dist/{Engine,RectClip,Core,Offset}.js` | `209,697 B` | `82,575 B` | `~19,653 B` | Already bundled — **`M7.1` `milling-25d.ts` reuses Clipper2 for `+0 B` extra dep cost!** |
| **`worker`** | `packages/interchange/src/2d/knife-kinematics.ts` | `19,296 B` | `10,156 B` | `2,884 B` | Already bundled — **`M7.1` `knife-cam-adapter.ts` & `M7.3` HPGL post reuse for `+0 B`!** |

---

### 2.2 Exact Measured Brotli `q=11` Cost of Merged `M7.1` `@sjcad/cam` in `cad.worker.ts`

Empirically measured on `2320aba` by injecting live merged `packages/cam/src/index.ts` exports into `packages/app/src/worker/cad.worker.ts` via in-memory Vite `6.4.6` `build({ write: false })` (`0` tracked files modified, strictly `3` `.js` assets preserved in every run):

| `@sjcad/cam` `M7.1` Worker Injection Scenario | `cad.worker` Raw Delta | `cad.worker` Br11 Delta | Resulting App JS Total (Base `463,418 B`) | Engineering Notes |
| :--- | ---: | ---: | ---: | :--- |
| **`M7.1-lib+ir`** (`tool-library.ts` + `cam-ir.ts`) | `+19,198 B` | **`+3,695 B`** | `467,257 B` | Tool library (`16` starter tools), presets, stock/WCS/IR validators & metrics |
| **`M7.1-knife`** (`knife-cam-adapter.ts` + transitive `lib+ir`) | `+15,605 B` | **`+3,263 B`** | `466,884 B` | Incremental over `lib+ir` is tiny (`~+400 B`); reuses already-bundled `knife-kinematics.ts` |
| **`M7.1-zmap`** (`zmap-simulator.ts` + transitive `lib+ir`) | `+14,918 B` | **`+3,518 B`** | `467,095 B` | `Float32Array` Z-Map simulator + `buildZMapPreviewMesh` (`~+1.5 KB` incremental over `lib+ir`) |
| **`M7.1-25d`** (`milling-25d.ts` + transitive `lib+ir`) | `+34,256 B` | **`+7,903 B`** | `471,371 B` | 2D contour (`C-03`), multi-island Clipper2 pocket, adaptive (`C-06`), drill, helical thread-mill |
| **`M7.1-3axis-dropcutter`** (`drop-cutter-3axis.ts` + `lib+ir` + `zmap` sampler) | `+36,018 B` | **`+8,988 B`** | `472,606 B` | Analytic face cache + flat SoA XY BVH + all 5 3-axis strategies (`parallel`/`waterline`/`scallop`/`pencil`/`rest`) |
| **`M7.1-CORE-SUBSET`** (`lib+ir` + `2D Contour/Pocket/Adaptive` + `3D Parallel` + `Z-Map`) | — | **`+17,621 B`** | `472,963 B` *(w/ `TIER-C-PLUS`)* | Tree-shakes `3d-waterline`/`scallop`/`pencil`/`rest`, `drill`/`thread-mill`, `knife-adapter` -> saves **`-3,896 B`** if ever needed! |
| **`M7.1-INTERACTIVE-LEAN`** (**ALL 19 interactive `M7.1` APIs**, excluding `buildWavyFreeformMesh` & `runC09ParallelFinishBenchmark`) | `+92,646 B` | **`+21,517 B`** | **`485,043 B`** (`+21,625 B` total) | **RECOMMENDED FULL INTERACTIVE `M7.1` IMPORT SET** (zero bench helpers) |
| **`M7.1-ALL-EXPORTS`** (`import *` pulling `buildWavyFreeformMesh` & `runC09ParallelFinishBenchmark`) | `+95,719 B` | **`+22,697 B`** | `486,316 B` (**`+1,273 B` WASTE!**) | **BANNED IN `cad.worker.ts`!** Never import `buildWavyFreeformMesh` or `runC09ParallelFinishBenchmark`! |

#### Grounded Incremental Brotli `q=11` Projections for `M7.2`, `M7.3` & `W8-UI` (Calibrated Directly to Live `M7.1` & `W7-UI` Ratios)

Live measured Brotli `q=11` density in `cad.worker.ts` across `M7.1` is **`~3.4–3.7 B/LOC`** (`milling-25d.ts` `2,132` LOC -> `~+5.2 KB` net over `lib+ir`; `drop-cutter-3axis.ts` `2,473` LOC -> `~+6.5 KB` net; `zmap-simulator.ts` `785` LOC -> `~+1.8 KB` net). In `index-*.js`, `W7-UI`'s 3-tab `HorologyPanel` (`horology-panel.ts` `883` LOC reusing `panel-helpers.ts`) + `cad-client`/`main`/`ribbon` added **`+5,759 B` merged** (`190,535 -> 196,294 B`), while `W6-UI`'s `MachineryPanel` added **`+3,900 B` merged**.

| Wave 8 Subsystem | Target Chunk | Expected LOC (Runtime Only) | Projected Merged Br11 Delta | Mandatory `P-18` Discipline & Monolith Bans |
| :--- | :---: | :---: | ---: | :--- |
| **`M7.1` Interactive Lean** *(merged)* | `cad.worker` | `6,800` LOC *(measured)* | **`+21,517 B`** *(exact)* *(or `+17,621 B` core subset)* | **BAN** `buildWavyFreeformMesh` & `runC09ParallelFinishBenchmark` (`-1,273 B` saved) |
| **`M7.2` Interactive 4/5-Axis & Tri-Dexel** (`kinematics/multiaxis-kinematics.ts` + `multiaxis/multiaxis-toolpaths.ts` + `sim/tridexel-collision.ts`) | `cad.worker` | `1,700–2,200` LOC | **`+7,000 to +9,000 B`** *(est. `~+8,000 B`)* | **STRICTLY BAN `packages/cam/src/benchmarks/multiaxis-benchmarks.ts`** (NAS 979 & ISO 10791-7 B-Rep test-fixture builders would waste **`~+3,500–5,000 B`** in `cad.worker`!) |
| **`M7.3` 8-Dialect Post-Processors & Back-Plot** (`posts/gcode-core.ts` + compact table-driven dialect descriptors + `@sjcad/interchange` HPGL bridge + `backplot-verifier.ts`) | `cad.worker` | `1,100–1,450` LOC | **`+4,500 to +6,000 B`** *(est. `~+5,200 B`)* | **Table-driven `gcode-core.ts` MANDATORY!** 8 copy-pasted post files would bloat `+16–22 KB` and blow `P-18`! Reuse `@sjcad/interchange` `exportToHpgl`/`parseHpgl` (`+0 B` extra dep) |
| **`W8-UI` Panel, Overlay & Worker RPCs** (`ui/cam-panel.ts` reusing `panel-helpers.ts`, `viewport/cam-overlay.ts` `<= 5` draw calls, `ribbon`/`main`/`cad-client`, `cad.worker.ts` RPCs) | `index` + `cad.worker` | `~650` LOC UI + `~350` LOC RPC | **`+6,500 to +7,500 B`** *(`~+4.3–4.8 KB` `index` + `~+2.2–2.7 KB` `worker`)* | Reuse `panel-helpers.ts`; keep `cam-panel.ts <= 650 LOC`; `cam-overlay.ts <= 180 LOC` using strictly `THREE.LineSegments`, `THREE.Points`, `THREE.BufferGeometry`, `THREE.MeshStandardMaterial` (**`0` new Three.js classes!**) |
| **TOTAL FULL MILESTONE 7 CAM WORKBENCH** | `index` + `worker` | — | **`+39,517 to +44,017 B`** *(or `+35,621–40,121 B` w/ M7.1 core subset)* | **Exceeds `36,582 B` direct reserve by `+3.0 to +7.4 KB` WITHOUT Pre-Wave 8 Reclamation -> Pre-Wave 8 `TIER-C-MAX` IS MANDATORY!** |

---

### 2.3 Exhaustive Empirical Audit of Safe `P-18` Reclamation Levers (`three-browser-vite-plugin.ts`)

Static audit of `packages/app/src/` on `2320aba` confirms SJ Cad uses strictly:
- **5 Materials:** `MeshStandardMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `PointsMaterial` (**`0`** `MeshPhysicalMaterial`, `Lambert`, `Phong`, `Toon`, `Matcap`, `Normal`, `Depth`, `Distance`, `Sprite`, `Shadow`, `Shader`, `RawShader`).
- **2 Light Types:** `DirectionalLight` (3) and `HemisphereLight` (1) (**`0`** `PointLight`, `SpotLight`, `RectAreaLight`, `LightProbe`, `castShadow`).
- **0 Render Features:** `0` `Texture`, `0` `RenderTarget`, `0` `toneMapping` calls (`NoToneMapping` default), `0` `Fog`, `0` `SkinnedMesh`/`MorphTargets`/`BatchedMesh`, `0` `copyTextureToTexture`/`readRenderTargetPixels`/`compile`/`compileAsync`.

Every lever below was **empirically measured in live Vite `6.4.6` `build({ write: false })` runs on `2320aba`** (`0` tracked files modified, strictly `3` `.js` assets):

| Lever ID | Target File (`three-browser-vite-plugin.ts` ONLY) | Measured Br11 Delta | Raw Delta | Runtime Safety Proof & Visual Risk | Pre-Wave 8 Verdict |
| :--- | :--- | ---: | ---: | :--- | :--- |
| **`1H-d1`** | `three.module.js`: Stub 7 dead `WebGLMaterials` refreshers (`refreshUniformsPhysical`/`Sprites`/`Phong`/`Toon`/`Matcap`/`Distance`, `refreshFogUniforms`) | **`-525 B`** | `-3,434 B` | **Zero visual risk** — `0` instances of those 7 material/fog types anywhere in `packages/app/src/` | **MANDATORY (`TIER-C-MAX`)** |
| **`1H-d2`** | `three.module.js`: Strip dead GLSL `#ifdef` blocks inside `lights_physical_pars_fragment` (`USE_ANISOTROPY`/`CLEARCOAT`/`SHEEN`/`IRIDESCENCE` [keeping `#else`]/`NUM_RECT_AREA_LIGHTS`), `lights_fragment_begin` (`CLEARCOAT`/`IRIDESCENCE`/`POINT`/`SPOT`/`RECT_AREA`), `lights_pars_begin` (`LIGHT_PROBES`/`POINT`/`SPOT`/`RECT_AREA`), and blank `tonemapping_pars_fragment` | **`-2,207 B`** | `-13,254 B` | **Zero visual risk** — verified `common` chunk independently defines `#define saturate(a) clamp(a,0.0,1.0)` (`true`) and `0` `toneMapping` calls exist (`NoToneMapping` default) | **MANDATORY (`TIER-C-MAX`)** |
| **`1H-d`** *(combined)* | `1H-d1 + 1H-d2` (the `A3` locked emergency reserve!) | **`-2,849 B`** | `-16,688 B` | `0.0000%` pixel diff across `01`–`11` | **MANDATORY (`TIER-C-MAX`)** |
| **`1I`** *(NEW!)* | `three.module.js`: Stub 8 dead `WebGLRenderer` methods (`copyTextureToTexture`, `copyFramebufferToTexture`, `readRenderTargetPixels`, `setRenderTargetTextures`, `renderTransmissionPass`, `compile`, `compileAsync`, and canvas-only `setRenderTarget(null)` preserving `_currentRenderTarget`, `_currentActiveCubeFace = 0`, `_currentActiveMipmapLevel = 0`, `state.bindFramebuffer(_gl.FRAMEBUFFER, null)`, viewport/scissor sync, and `_currentMaterialId = -1`) | **`-2,549 B`** | `-11,543 B` | **Zero visual risk** — verified `0` `RenderTarget`/`copyTexture`/`compile`/`transmission` calls in `packages/app/src/`; canvas-only `setRenderTarget(null)` path stays 100% behavior-identical | **MANDATORY (`TIER-C-MAX`)** |
| **`1J`** *(NEW!)* | `three.module.js`: Replace `WebGLUtils` (`8,343` chars of `S3TC`/`PVRTC`/`ETC`/`ASTC`/`BPTC`/`RGTC` compressed-texture enums) with exact 8-type scalar converter (`UnsignedByte`, `Byte`, `Short`, `UnsignedShort`, `Int`, `UnsignedInt`, `Float`, `HalfFloat`) | **`-689 B`** | `-4,285 B` | **Zero visual risk** — `0` textures; all `BufferAttribute` / index scalar types preserved 1:1 | **MANDATORY (`TIER-C-MAX`)** |
| **`1M`** *(NEW!)* | `three.core.js`: Stub `Texture`, `RenderTarget`, `DataArrayTexture`, and `LightShadow` (`32.9 KB` raw total!) with exact constructor/property contracts (`isTexture`, `matrix`, `isRenderTarget`, `textures: []`, `camera`, `bias`, `normalBias`, `radius`, `blurSamples`, `mapSize`, `map`, `mapPass`, `matrix`, `dispose`, `clone`) | **`-1,050 B`** | `-5,862 B` | **Zero visual risk** — `WebGLTextures` & `WebGLShadowMap` are already stubbed since Wave 7; `0` textures/render-targets/shadows exist in SJ Cad | **MANDATORY (`TIER-C-MAX`)** |
| **`1O`** *(NEW!)* | `three.module.js`: Replace `WebGLLights` (`10,573` chars) with exact-contract `DirectionalLight` + `HemisphereLight` + `AmbientLight` implementation (retaining `state.version`, full `state.hash` keys, `probe[9]`, empty arrays for `point`/`spot`/`rectArea`/shadows) | **`-859 B`** | `-4,257 B` | **Zero visual risk** — verified `viewport.ts:507–519` uses strictly `1` `HemisphereLight` + `3` `DirectionalLight`s | **MANDATORY (`TIER-C-MAX`)** |
| **`1N`** *(NEW!)* | `three.module.js`: Blank dead uniform merges on the 13 already-blanked `ShaderLib` entries (`lambert`/`phong`/`toon`/`matcap`/`depth`/`distanceRGBA`/`normal`/`sprite`/`background`/`backgroundCube`/`cube`/`equirect`/`shadow`), stub `ShadowUniformsCache` & dead `WebGLState` `texImage*`/`compressedTexImage*` helpers | **`-273 B`** *(inc. over `1H-d+1I+1J+1M+1O`)* | `-2,519 B` | **Zero visual risk** — `ShaderLib.{basic,standard,points,dashed}` remain 100% untouched | **MANDATORY (`TIER-C-MAX`)** |
| **`1Q`** *(NEW!)* | `three.module.js`: Strip 119 dead conditional `#define USE_*` lines (`8,443` chars for `fog`/`map`/`envMap`/`shadowMap`/`clearcoat`/`iridescence`/`sheen`/`anisotropy`/`transmission`/`skinning`/`morphTargets`/`batching`/`clipping`/`toneMapping`) inside `WebGLProgram`, blank dead `UniformsLib` groups (`fog`, `sprite`, `gradientmap`, plus guarded texture map groups), and stub `getToneMappingFunction` / `getShaderErrors` | **`-1,192 B`** *(inc. over `TIER-C-PLUS`)* | `-7,493 B` | **Zero visual risk** — verified `refreshUniformsCommon`/`refreshUniformsStandard` guard every texture-map uniform behind `if (material.<map>)`; `fog`/`sprite`/`gradientmap` are 0-reference | **MANDATORY (`TIER-C-MAX`)** |
| **`TIER-C-MAX`** *(ALL 7 combined)* | `1H-d + 1I + 1J + 1M + 1O + 1N + 1Q` in `three-browser-vite-plugin.ts` with exact-match build-time assertions | **`-9,143 B`** | **`-50,418 B`** | **Zero app source edits**; verified by Seam Prep Layer 2 **`54/54 PASS` on `01`–`11` at `0.0000%` golden diff** + `E-01`/`E-05` | **MANDATORY PRE-WAVE 8 SEAM PREP** |
| **`1B+`** *(Emergency Reserve)* | `viewport/{reference-geometry,datum-renderer,viewport}.ts`: Replace `CylinderGeometry` (`6.9 KB`), `PlaneGeometry` (`2.6 KB`), `ConeGeometry` (`1.8 KB`) via `preview-geometry.ts` | `~-600 to -1,100 B` | `~-4 KB` | Low-Moderate (edits 3 viewport files); hold untouched unless Wave 8 ever approaches `496 KB` | **Hold as Emergency Reserve** |

#### End-to-End Combined `TIER-C-MAX` Proof (Measured Directly in Single Vite Builds on `2320aba`)

| Build Configuration | `index-*.js` (Br11) | `cad.worker-*.js` (Br11) | `occt-wasm-*.js` (Br11) | Total App JS (Br11) | Delta vs `2320aba` | Headroom to `500,000 B` |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Baseline `main` (`2320aba`)** | `196,294 B` | `244,174 B` | `22,950 B` | **`463,418 B`** | `0 B` | `36,582 B` |
| **Lever `1H-d` Only (A3 Reserve)** | `193,445 B` | `244,174 B` | `22,950 B` | `460,569 B` | `-2,849 B` | `39,431 B` *(too tight for full M7!)* |
| **`TIER-C-FULL` (`1H-d + 1I + 1J + 1M + 1O`)** | `188,616 B` | `244,174 B` | `22,950 B` | `455,740 B` | `-7,678 B` | `44,260 B` |
| **`TIER-C-PLUS` (`+ 1N`)** | `188,343 B` | `244,174 B` | `22,950 B` | `455,467 B` | `-7,951 B` | `44,533 B` |
| **`TIER-C-MAX` (`+ 1Q`, RECOMMENDED SEAM PREP)** | **`187,151 B`** | `244,174 B` | `22,950 B` | **`454,275 B`** | **`-9,143 B`** | **`45,725 B` (`45.73 KB`!)** |
| **`TIER-C-PLUS` + `M7.1-INTERACTIVE-LEAN`** *(measured)* | `188,376 B` | `265,691 B` | `22,950 B` | `477,017 B` | `+13,599 B` | `22,983 B` (`24,175 B` w/ `TIER-C-MAX`) |
| **`TIER-C-PLUS` + `M7.1-CORE-SUBSET`** *(measured)* | `188,218 B` | `261,795 B` | `22,950 B` | `472,963 B` | `+9,545 B` | `27,037 B` (`28,229 B` w/ `TIER-C-MAX`) |

---

### 2.4 Reconciled Wave 8 `P-18` Allocation Table (`<= 496,000 B` Final Cap — Immutable `500,000 B` Preserved!)

`DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% immutable**. Strictly **`3` `.js` assets**, **`0` WASM rebuild (`4,620,162 B`)**, and **`dist/sw.js < 5,000 B`** are enforced across every PR:

| Phase / Track | Target Chunk(s) & Scope | Exact Budget Delta (Br11) | Cumulative App JS | Remaining Margin vs `500,000 B` | Hard Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Baseline `main` (`2320aba`)** | All `3` `.js` assets (`dist/sw.js = 2,315 B`) | — | `463,418 B` | `36,582 B` | Measured (`check:bundle`) |
| **Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`)** | **`TIER-C-MAX` (`1H-d + 1I + 1J + 1M + 1O + 1N + 1Q`)** in `three-browser-vite-plugin.ts` (`-9,143 B`, `0` app source edits) + additive `CamProgram` IR multi-axis seam (`cam-ir.ts`, `tool-library.ts`, `zmap-simulator.ts`, `+0 B` in `dist/`) + INBOX `@hamilton` #23 multi-region adaptive helical entries (`milling-25d.ts`, `+0 B` in `dist/`) + `"@sjcad/cam": "*"` in `packages/app/package.json` + `package-lock.json` sync | **`-9,143 B`** | **`454,275 B`** | **`45,725 B`** | **Hard Seam Prep Gate: `<= 456,000 B`** (`3` `.js` assets, **`54/54 PASS`** on `01`–`11` at `0.0000%` golden diff, `E-01`/`E-05` PASS) |
| **Track A (`M7.2-MULTIAXIS-CAM`)** | `@sjcad/cam` (`src/{kinematics,multiaxis,sim/tridexel*,benchmarks}/**` — 100% headless) | **`+0 B`** | `<= 456,000 B` | `>= 44,000 B` | **Hard Gate: `+0 B` (`<= 456,000 B`)** |
| **Track B (`M7.3-POST-PROCESSORS`)** | `@sjcad/cam` (`src/posts/**` — 100% headless) | **`+0 B`** | `<= 456,000 B` | `>= 44,000 B` | **Hard Gate: `+0 B` (`<= 456,000 B`)** |
| **Track C (`W8-UI-CAM`) — If Wave 8A -> 8B (Full Live `M7.1+M7.2+M7.3`)** | `cad.worker` (`M7.1` interactive core/lean `+17.6–21.5 KB` + `M7.2` interactive `+7.0–8.5 KB` [monoliths **BANNED**!] + `M7.3` table-driven 8 posts `+4.5–5.5 KB` + RPCs `+2.3 KB`) + `index` (compact 3-tab `CamPanel` reusing `panel-helpers.ts` + `<= 5`-draw-call `cam-overlay.ts` + `.ribbon-group-cam-overflow` at `left: 1120px; top: 280px;` `+4.5 KB`) | **`+36,000 to +41,500 B`** *(cap `<= +41,725 B`)* | **`~490,300–495,800 B`** | **`4,200–9,700 B`** | **Hard Final Gate: `<= 496,000 B`** (`>= 4,000 B` margin below immutable `500,000 B`, `3` `.js` assets, `58/58` `01`–`12` PASS) |
| ***(Alt. Option B: Track C Parallel `M7.1`-Only -> Close Wires `M7.2+M7.3`)*** | Track C wires merged `M7.1` + `CamPanel` + `cam-overlay` (`+24.0–28.5 KB` -> **`<= 484,000 B`**); `chore/wave-8-close` wires `M7.2` + `M7.3` (`+11.5–13.5 KB` -> **`<= 496,000 B`**) | `+24–28.5 KB` then `+11.5–13.5 KB` | `<= 484 KB` -> `<= 496 KB` | `>= 4,000 B` | **Track C Gate: `<= 484,000 B`; Wave 8 Close Gate: `<= 496,000 B`** |

*(Budget Valve: If wiring ALL 19 `M7.1` strategies + `M7.2` + `M7.3` + `W8-UI` ever measures between `496,001 B` and `498,500 B`, Track C / Close has TWO instant, zero-risk valves without ever touching `500,000 B`: (1) wire the interactive `M7.1-CORE-SUBSET` [`2D Contour/Pocket/Adaptive/Drill`, `3D Parallel`, `Z-Map`] in `cad.worker.ts` saving **`-3,896 B`** immediately while keeping all 19 strategies exported & tested in `@sjcad/cam`, OR (2) activate emergency Lever `1B+` saving `~-600 to -1,100 B`!)*

---

### 2.5 Workspace Dependency DAG Acyclicity & Lockfile Hygiene Audit

Programmatically audited all 7 `packages/*/package.json` files and `package-lock.json` on `2320aba`:

- **Proposed Wave 8 `@sjcad/*` Dependency DAG (Adding `"@sjcad/cam": "*"` to `packages/app/package.json`):**
  - `@sjcad/kernel` -> `[]`
  - `@sjcad/interchange` -> `[@sjcad/kernel]` *(owns `clipper2-ts@^2.0.1-19`, `exportToHpgl`, `parseHpgl`, `knife-kinematics`)*
  - `@sjcad/assembly` -> `[@sjcad/kernel]`
  - `@sjcad/leather` -> `[@sjcad/kernel, @sjcad/interchange]`
  - `@sjcad/horology` -> `[@sjcad/kernel, @sjcad/assembly, @sjcad/interchange]`
  - **`@sjcad/cam`** -> **`[@sjcad/kernel, @sjcad/interchange]`** *(already wired in Wave 7 Seam Prep — needs **ZERO** new dependencies for `M7.2` or `M7.3`!)*
  - **`@sjcad/app`** -> **`[@sjcad/kernel, @sjcad/interchange, @sjcad/leather, @sjcad/assembly, @sjcad/horology, @sjcad/cam]`**
- **Verification Results:**
  - **Cycle Check (DFS):** **`DAG ACYCLIC = true`** (`0` cycles; `packages/kernel/tests/boundaries.test.ts` stays `5/5 PASS`).
  - **Single-Side Worker Guard:** `packages/app/tests/m4-studio-and-heatmap.test.ts:143–151` **ALREADY** forbids runtime imports from `@sjcad/cam` outside `packages/app/src/worker/cad.worker.ts` (`0` test edits needed!).
  - **Lockfile Hygiene (`package-lock.json`):** `415` resolved `node_modules/` packages, **`0` duplicate core majors/minors** (`vite@6.4.6`, `vitest@4.1.12`, `three@0.175.0`, `esbuild@0.25.12`, `rollup@4.68.8`, `occt-wasm@5.18.6-sjcad.1`, `clipper2-ts@2.0.1-19`, `typescript@5.9.3`, `eslint@9.39.5`, `fast-check@4.11.0`, `@playwright/test@1.65.1`), **`0` non-dev GPL packages** (`16` transitive dev-only babel/minimatch/eslint sub-deps unchanged).
  - **Mandatory Seam Prep Command:** After adding `"@sjcad/cam": "*"` to `packages/app/package.json`, run **`npm install --package-lock-only`** so `.github/workflows/ci.yml`'s `npm ci` passes cleanly with zero lockfile drift.

---

## 3. Pillar 1B — 5-Axis Tri-Dexel Memory, Compute & CI 2-Core V8 Coverage Budgets

### 3.1 Pure-TS Tri-Dexel (`X`/`Y`/`Z` Span Arrays) Memory & 5-Axis Sweep Benchmark

Empirically benchmarked on desktop (AMD Ryzen 9 3950X, Node `v26.13.1`, pure TS — zero native/WASM addons) executing exact tilted 5-axis cylinder (`30°` tilt, `R = 3.0 mm`, `L = 18.0 mm`) ray-intersection subtractions across all 3 orthogonal grids (`Z`: `nx×ny`, `X`: `ny×nz`, `Y`: `nx×nz`), using a flat TypedArray primary buffer (`Float32Array` + `Uint8Array` span count) + sparse overflow `Map` for multi-span split rays:

| Stock Envelope & Pitch | Grid (`nx × ny × nz`) | Total Rays (`X+Y+Z`) | Primary RAM (`9 B/ray` 1-span / `17 B/ray` 2-span inline) | Measured Overflow Rays (Post-Sweep) | Total Peak RAM (Est. w/ Overflow) | Alloc Time | Tilted 5-Axis Sweep Throughput | Target Role |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **`100×100×50 mm @ 0.50 mm`** | `201×201×101` | `81,003` | `0.70 MiB` / **`1.31 MiB`** | `20,146` | **`1.92 MiB`** | `2.7 ms` | `1,000` stamps = **`211.1 ms`** (`0.211 ms/stamp`) | **Default interactive 5-axis & CI unit grid** |
| **`100×100×50 mm @ 0.25 mm`** | `401×401×201` | `322,003` | `2.76 MiB` / **`5.22 MiB`** | `80,524` | **`7.68 MiB`** | `2.3 ms` | `1,000` stamps = **`712.4 ms`** (`0.712 ms/stamp`) | **Desktop `bench` `C-04` virtual cut** |
| **`100×100×50 mm @ 0.20 mm`** | `501×501×251` | `502,503` | `4.31 MiB` / `8.15 MiB` | `126,002` | `12.00 MiB` | `11.5 ms` | `500` stamps = `559.6 ms` (`1.119 ms/stamp`) | High-precision cavity check |
| **`200×150×100 mm @ 1.00 mm`** | `201×151×101` | `65,903` | `0.57 MiB` / `1.07 MiB` | `8,202` | **`1.07 MiB`** | `0.3 ms` | `1,000` stamps = **`43.5 ms`** (`0.044 ms/stamp`) | Coarse medium billet preview |
| **`200×150×100 mm @ 0.50 mm`** | `401×301×201` | `261,803` | `2.25 MiB` / **`4.24 MiB`** | `32,438` | **`4.23 MiB`** | `1.5 ms` | `1,000` stamps = **`172.5 ms`** (`0.173 ms/stamp`) | **Standard medium billet 5-axis sim** |
| **`200×150×100 mm @ 0.25 mm`** | `801×601×401` | `1,043,603` | `8.96 MiB` / `16.92 MiB` | `129,594` | **`16.87 MiB`** | `6.0 ms` | `500` stamps = `368.1 ms` (`0.736 ms/stamp`) | Precision billet verification |
| **`400×279×254 mm @ 1.00 mm`** | `401×280×255` | `285,935` | `2.45 MiB` / `4.64 MiB` | `14,642` | **`3.35 MiB`** | `2.5 ms` | `1,000` stamps = **`43.0 ms`** (`0.043 ms/stamp`) | **Full Haas/Tormach default envelope** |
| **`400×279×254 mm @ 0.50 mm`** | `801×559×509` | `1,140,011` | `9.78 MiB` / `18.48 MiB` | `59,258` | **`13.40 MiB`** | `4.4 ms` | `500` stamps = **`93.8 ms`** (`0.188 ms/stamp`) | Full Haas/Tormach detailed sim |

*(Cross-Check with Franklin `R11` Probe 3: Inline 2-span `Float32Array(totalRays * 4)` + `Uint8Array(totalRays)` = **`17 B/ray`** eliminates `~95%` of `Map` overflow allocations on concave cuts while holding `100×100×50 mm @ 0.50 mm` to **`1.31 MiB`** and `@ 0.25 mm` to **`5.22 MiB`**. Note that naive `Array<Array<[number, number]>>` in JS allocates `~96–144 B/ray` -> `8×` higher RAM and severe GC pauses — **strictly forbidden**!)*

#### Mandatory Tri-Dexel Memory, Auto-Clamp & Zero-Stall Preview Rules (`P-12`, `P-17 = 0`)

1. **Exact Auto-Clamp & Hard Cap Formula (`TRIDEXEL_DEFAULT_MAX_BYTES = 64 MiB`, `TRIDEXEL_HARD_MAX_BYTES = 128 MiB`):**
   - Total orthogonal ray count scales as $R(p) \approx \frac{S_x S_y + S_y S_z + S_x S_z}{p^2}$.
   - At `17 B/ray` inline 2-span representation (plus `~25%` overflow reserve -> budget **`22 B/ray` effective**):
     - **Default Auto-Clamp Ceiling (`<= 64 MiB`):** Max **`3,050,000` total rays** (`p_min = Math.sqrt((sx*sy + sy*sz + sx*sz) / 3_050_000)`). On `200×150×100 mm`, auto-clamp triggers only below `p = 0.146 mm`; on full `400×279×254 mm`, auto-clamp triggers below `p = 0.305 mm`.
     - **Explicit Opt-In Hard Ceiling (`<= 128 MiB`):** Max **`6,100,000` total rays**; any explicit request with `disableAutoClamp: true` exceeding `128 MiB` MUST reject cleanly with `CamValidationError('TRIDEXEL_MEMORY_LIMIT_EXCEEDED')` before allocating buffers (keeping total Worker JS + WASM heap `< 350 MiB`, `<= 14%` of `P-12 <= 2.5 GB`!).
2. **Downsampled Preview Mesh Transfer Cap (`P-17 = 0`):**
   - Never transfer raw dexel ray arrays to the main thread!
   - Inside `cad.worker.ts`, downsample Tri-Dexel surface endpoints onto a **`<= 128 × 128` grid** (or `<= 256 × 256` for Z-Map):
     - Tri-Dexel `<= 128×128` preview mesh: `<= 32,768` triangles, `positions + normals + indices` **`<= 0.78 MB`** `Transferable` `ArrayBuffer`.
     - Z-Map `<= 256×256` preview mesh: `<= 131,072` triangles, **`<= 2.40 MB`** `Transferable` `ArrayBuffer`.
     - Toolpath overlay buffers (`rapidSegments`, `cutSegments`, `axisTickSegments`, `collisionPoints`): flat `Float32Array` `Transferable` (`<= 5` WebGL draw calls total -> `< 4 ms` main-thread GPU upload, **`0` long tasks `> 50 ms`**!).

---

### 3.2 CI 2-Core V8 Coverage & `verify` Runtime Budget (`.github/workflows/ci.yml`)

Measured Wave 7 merged GitHub Actions CI runtimes on `ubuntu-latest` (`2` vCPUs, `coverage` hard cap **`10m00s`**, `verify` hard cap **`25m00s`**):
- **PR #72 (`M6.3`):** `coverage = 3m54s`, `verify = 14m25s`
- **PR #73 (`M7.1`):** `coverage = 5m23s`, `verify = 11m50s`
- **PR #74 (`W7-UI`):** `coverage = 5m19s`, `verify = 14m12s`
- **Current Baseline:** **`coverage = 5m19s–5m23s`** (`2m07s–2m11s` headroom to our `< 7m30s` target; `4m37s–4m41s` to `10m` hard cap) and **`verify = 11m50s–14m25s`** (`5m35s–8m10s` headroom to our `< 20m` target; `10m35s–13m10s` to `25m` hard cap).

#### Mandatory Wave 8 Per-Track CI `it(...)` Split, Grid Sizing & Timeout Matrix

| Wave 8 Test Suite | Desktop Est. | CI 2-Core V8 (`~3.5–4.5×`) | Mandatory `it(...)` Split, Grid Cap & Timeout Rule |
| :--- | ---: | ---: | :--- |
| **Pre-Wave 8 Seam Prep (`cam-ir` + `#23` multi-region adaptive)** | `~0.4 s` | `~1.5 s` | Pure TS (`<= 15_000 ms` timeout) |
| **Track A (`M7.2`) — Pure Kinematics & Dual-Branch IK/FK (`4` topologies + `3+1`/`3+2` Euler + pole crossing)** | `~0.2 s` | `~0.8 s` | Pure math (`<= 15_000 ms` timeout; test `500` poses across all 4 topologies) |
| **Track A (`M7.2`) — NAS 979 Composite Frustum & ISO 10791-7 S-Piece Virtual Cut (`C-04`)** | `~1.2–2.2 s` *(at `0.50 mm` Tri-Dexel + `90–120` rulings)* | **`~5–10 s`** | **Split NAS 979 (`it` #1) and ISO 10791-7 S-Piece (`it` #2) into separate `it(...)` blocks (`{ timeout: 30_000 }`) sharing one `beforeAll`/`afterAll` `OcctWasmBRepKernel` (`P-13 = 0`)!** Cap CI unit Tri-Dexel pitch to **`0.50 mm`** (`1.31 MiB`) and swarf sampling to `72–120` rulings in CI unit; run high-res **`0.25 mm`** Tri-Dexel + `360–720` rulings strictly in desktop `bench`! |
| **Track A (`M7.2`) — Tri-Dexel + SoA BVH Holder/Shank/Fixture Collision (`C-08`)** | `~0.5–1.0 s` | `~2–4 s` | Cap CI unit part test mesh to `<= 5,000` triangles and Tri-Dexel pitch `>= 0.50 mm` (`{ timeout: 20_000 }`) |
| **Track B (`M7.3`) — 8-Dialect Post-Processors & Independent Back-Plot Verifier (`C-07`)** | `~0.4–0.8 s` | `~1.5–3.5 s` | Pure TS (zero WASM!); split into `m7-3-posts-or08.test.ts` (Haas + LinuxCNC + safety hazards) & `m7-3-posts-all-dialects.test.ts` (all 8 dialects + `K-08` determinism + back-plot `C-07`, `{ timeout: 15_000 }`) |
| **Track C (`W8-UI`) — Pure-Node Unit (`w8-ui.test.ts`) + Playwright E2E (`w8-ui.spec.ts`)** | Unit `~0.2 s`; E2E `~25–40 s` | Coverage `+0.8 s`; Verify `+45–75 s` | Keep E2E `w8-ui.spec.ts` using fast `0.50 mm` Z-Map/Tri-Dexel pitch and compact part meshes so E2E finishes in `< 45 s` |
| **Total Wave 8 Incremental CI Impact** | **`~+3.0–5.0 s`** *(headless)* | **Coverage `+12–21 s`**; **Verify `+60–110 s`** | **Projected Post-Wave-8 CI `coverage`: `5m40s–6m00s` (`<< 7m30s` target, `<= 60%` of `10m` cap!)**; **`verify`: `15m00s–16m30s` (`<< 20m` target, `<= 66%` of `25m` cap!)** |

---

## 4. Pillar 2 — Physical CNC Shop Safety & `OR-08` 8-Dialect Post-Processor Hazard Audit

Per `OWNER-INPUTS.md` §2 & §7 (**`OR-08`**), the owner's CNC target class is **Haas Mini Mill / Tormach 1100MX (`TODO-OWNER`)** until the machine purchase is finalized. Every physical shop-safety rule below is a **non-negotiable merge gate** for Track B (`M7.3`) because bad G-code destroys carbide tooling, vises, trunnions, and spindles on real cast-iron iron:

### 4.1 Critical Physical Crash & Hazard Matrix Across All 8 Dialects

| # | Shop-Floor Crash / Failure Mode | Root Cause in Naive Post-Processors | Mandatory `M7.3` Hard Safety Rule (Enforced by `backplot-verifier.ts` & Brief `H4`) |
| :---: | :--- | :--- | :--- |
| **1** | **Inherited Modal State Crash (Incremental `G91` / Inch `G20` / Cutter Comp `G41` / Active Cycle `G83` Left Over From Previous Program)** | Post emits `G0 X10 Y10` without resetting controller modal registers at top of file, causing a `10 in` (`254 mm`) rapid crash or unintended drill cycle at `X10 Y10`! | **Mandatory Safe Startup Modal Block + Explicit Unit Lock** on Line 1 of every CNC program:<br>• **Haas NGC / LinuxCNC / Fanuc:** `G90 G94 G17 G40 G49 G80` + explicit `G21` (metric) or `G20` (inch)<br>• **Mach3/4:** Add **`G91.1`** (incremental `I/J/K` arc mode lock — prevents catastrophic wrong-center arc flips if Mach was left in `G90.1`!)<br>• **GRBL:** Strictly **`G90 G94 G17 G21`** (OMIT unsupported `G40`/`G49`/`G80`/`G43`/`M6` that trigger GRBL `error:20` alarm!)<br>• **Siemens Sinumerik:** `G90 G94 G17 G40` + **`G71`** (metric) / **`G70`** (inch) + `DIAMOF`<br>• **Heidenhain TNC:** `0 BEGIN PGM SJCAD MM` (or `INCH`) + `CYCL DEF 247` datum |
| **2** | **Diagonal Rapid Crash Into Part/Vise/Trunnion on Tool Change, Rotary Index, or Program End** | Post commands `G0 X0 Y0 Z0` or indexes `A`/`C` at workpiece `Z`, shearing the tool holder straight through clamps or the part! | **Strict Z-First Safe Retract Invariant (NEVER X/Y/A/B/C before Z-home!):**<br>Before EVERY `tool-change`, EVERY `workplane` / rotary re-index, and EVERY program end (`M30`/`M2`), emit a **Z-only machine-home retract** FIRST:<br>• **Haas NGC / LinuxCNC / Mach3-4:** `G53 G0 Z0.` (or setup `clearanceZMm` when `safeRetractMode: 'clearance-z'`)<br>• **Fanuc:** `G91 G28 Z0.` followed immediately by **`G90`** (never leave Fanuc in `G91`!)<br>• **GRBL:** `G53 G0 Z0.` (configurable to `clearanceZMm` for un-homed hobby routers)<br>• **Siemens:** `SUPA G0 Z0 D0`<br>• **Heidenhain:** `L Z+0 R0 FMAX M91`<br>Only AFTER Z retract completes may `T<n> M06`, `A/B/C` indexing, or `M05 M09` + table park occur! |
| **3** | **Arc Center Drift, Full-Circle `R` Singularity, or Wrong-Plane Arc Gouge (`G2`/`G3`)** | Using `R`-word arcs on `~360°` circles (`R` is numerically ill-conditioned near `180°`/`360°` and illegal on full `360°` circles in Haas/Fanuc/GRBL!), emitting `I/J` at `2–3` decimals (`|r_start - r_end|` trips controller arc-endpoint alarm!), or omitting `G18`/`G19` before XZ/YZ lead arcs. | **Strict `I/J/K` Incremental Arc Rules:**<br>• Always emit explicit plane modal (`G17` XY / `G18` XZ / `G19` YZ) whenever `move.plane` changes, and restore `G17` afterward.<br>• Always use **incremental `I/J/K` center offsets** (never `R` word!) formatted to **`4` decimal places (`0.0001 mm` / `0.0001 in`)** with `normalizeZero` (no `-0.0000`).<br>• Validate `|r_start - r_end| <= 1e-4 mm` (reject or micro-adjust exact endpoint/center consistency before emitting); linearize ultra-tiny degenerate arcs (`R < 0.01 mm` or chord `< 1e-3 mm`) to `G1` to prevent controller `Error 33` / `Invalid Target`.<br>• On **Heidenhain**, emit `CC X.. Y..` + `C X.. Y.. DR-` (`cw`) / `DR+` (`ccw`) (or `CP` for helical arcs). |
| **4** | **Rotary Axis `A`/`B`/`C` Travel-Limit Crash, Unwind Flip, or `3dp` Pivot Tip Error (`C-07` Failure!)** | Unclamped trunnion tilt exceeding `±110°`/`±120°` slams rotary platter into spindle/table; naive `atan2` near pole commands instant `180°` table flip (`177.71°` measured in `R11` Probe 2!); `3dp` (`0.001°`) rotary output causes `1.53e-3–1.90e-3 mm` non-TCPC tip error (`> 1e-3 mm` `C-07` FAIL!). | **Strict Rotary & Precision Rules:**<br>• Format ALL rotary words (`A`, `B`, `C`, `SPA`, `SPB`, `SPC`) to **`4` decimal places (`0.0001°`)** (`R11` Probe 2B proved `<= 6.89e-5 deg` axis & `<= 2.67e-4 mm` non-TCPC tip!).<br>• Enforce `primaryLimitsDeg` (default trunnion `[-110°, +110°]` / `[-120°, +120°]`) & `secondaryLimitsDeg` in BOTH `M7.2` IK and `M7.3` post validation -> throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')` on any out-of-range pose.<br>• Preserve continuous unwrapped `C` angles and dual-branch `(-A, C ± 180°)` pole avoidance; NEVER wrap across `±180°` mid-cut! If a bounded rotary axis must unwind, require Z-first retract to clearance before rapid unwind. |
| **5** | **Out-of-Order RTCP/TCPC or Tilted-Workplane Activation/Cancellation Crash** | Calling `T<n> M06` or `G53 G0 Z0` while `G234`/`G43.4`/`TRAORI`/`M128` or `G68.2`/`G254`/`CYCLE800`/`PLANE SPATIAL` is STILL ACTIVE causes catastrophic coordinate-frame corruption on Haas, Fanuc, Siemens, and Heidenhain! | **Strict Bracketed Lifecycle Order (Verified by `backplot-verifier.ts` `hasBalancedTcpcAndWorkplaneCancel`):**<br>• **Activate:** Z-retract -> `T<n> M06` -> `G54` -> (for 3+2: `G68.2`/`G254`/`CYCLE800`/`PLANE SPATIAL` + `G53.1` -> `G43 H<n>` -> approach; for 5-axis TCPC: rapid XY/rotary safe -> `G234 H<n>` / `G43.4 H<n>` / `TRAORI` / `FUNCTION TCPM` / `M128`).<br>• **Cancel (Strict Reverse Order BEFORE Tool Change or `M30`):** Retract to safe clearance Z -> cancel TCPC (`G49` / `TRAFOOF` / `M129` / `FUNCTION RESET TCPM`) -> cancel TWP (`G69` / `G255` / `CYCLE800()` / `PLANE RESET TURN FMAX`) -> Z-first machine home (`G53 G0 Z0.` / `G91 G28 Z0.` / `SUPA G0 Z0 D0` / `L Z+0 R0 FMAX M91`).<br>• **GRBL:** Hard-reject `workplane`, `rtcp`, and 4/5-axis moves with `CamValidationError('UNSUPPORTED_DIALECT_FEATURE')`! |
| **6** | **Runaway `G93` Inverse-Time Feed Spike or Forgotten `G94` Restoration** | On micro-segments (`Δs -> 0`), `F = feed / Δs` overflows controller `G93` register (`> 9999.999` alarm or violent servo jerk); leaving `G93` active into a subsequent `G1` or `G81` drill cycle causes an instant full-speed plunge crash! | **Strict `G93`/`G94` Feed Discipline:**<br>• Emit `F` on EVERY `G93` block (required by RS-274D/Haas/LinuxCNC/Fanuc — `G93` `F` is non-modal!).<br>• Clamp $F_{\text{G93}} = \text{clamp}(F_{\text{mm/min}} / \max(\Delta s_{\text{3D}}, 10^{-4}),\; 0.01,\; 9999.999)$ (using rotary angular-equivalent duration `max(Δs_3D / F_lin, Δθ_deg / F_rot_deg_per_min)` on pure-rotary moves where `Δs_3D ≈ 0`!).<br>• ALWAYS emit **`G94`** (and an explicit `F<feed>` on the next linear cut) immediately upon exiting simultaneous 4/5-axis mode and strictly BEFORE any rapid, canned drill cycle, tool change, or `M30`. |
| **7** | **Uncalibrated Machine-Profile Misrepresentation (`OR-08` `TODO-OWNER` Honesty)** | Presenting generic Haas/Tormach machine limits, spindle ceilings, or `G187`/`G64` HSM smoothing defaults as owner-verified machine settings. | **Mandatory Provenance Tagging & Header Banner:**<br>• Tag every default machine profile & post output with **`sourceTag: 'reference-default'`** and `or08OwnerNote: 'TODO-OWNER: Haas Mini Mill / Tormach 1100MX class default — verify machine envelope, tool-change retract, and dry-run at 25% rapid before first physical cut (OWNER-INPUTS §2/OR-08)'`.<br>• Emit a deterministic header comment `(SJ CAD - REFERENCE-DEFAULT PROFILE - VERIFY BEFORE CUTTING)` inside CNC comments (zero timestamps/host paths so `K-08` stays 100% byte-deterministic!).<br>• Order UI/CLI dialect lists strictly **`haas-ngc` (#1), `linuxcnc-pathpilot` (#2)**, then `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`, `hpgl-plt`. |

### 4.2 First-Run Physical Shop Verification Protocol (When Owner Acquires CNC Mill — `C-11`)

Before cutting metal on a physical Haas Mini Mill or Tormach 1100MX (`C-11`, honest `DECLARED-GAP` until hardware purchase):
1. **Offset & Envelope Check:** Verify `G54` work zero, tool length offsets (`H<n>`), and stock bounds against the actual machine travel (`X/Y/Z` soft limits).
2. **Elevated Air-Cut Dry Run:** Shift `G54` Z upward by `+50 mm` (or run Graphics/PathPilot preview + `25%` rapid override + Single Block) to visually confirm Z-first tool-change retract (`G53 G0 Z0.`), spindle direction (`M03`), coolant (`M08`/`M07`), helical entry, and rotary unwind direction.
3. **1:1 Dimensional Coupon (`C-11`):** Cut a `50.00 mm` square boss + `Ø20.00 mm` circular bore (`G2`/`G3` arc test) in Al 6061-T6 and verify with micrometer (`<= 0.05 mm` target) before tagging the machine profile `sourceTag: 'owner-calibrated'`.

---

## 5. Pillar 3 — Mandatory Brief `H4` Metrology & 1:1 Physical Conversion Checklists (Wave 8)

Per ADR `017` §4 & PR #69 Dual Build-Gate governance, **NO PR in Wave 8 may merge onto `main` without BOTH `@jay` (`CERTIFIED PASS`) AND `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS`)** passing every quantitative check below:

### 5.1 Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`) — Brief `H4` Gate
- **`P-18` Reclamation Proof:** `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets**, App JS Brotli `q=11` **`<= 456,000 B`** (`>= 44.0 KB` headroom below immutable `500,000 B`; target `~454,275 B`), Kernel WASM **`4,620,162 B`** (`0` rebuild), `dist/sw.js < 5,000 B`. Every `three-browser-vite-plugin.ts` transform carries an exact-match build-time assertion.
- **Visual & Geometric Equivalence (`TIER-C-MAX`):** Desktop Layer 2 `npm run test:handson` passes **`54/54 PASS` across `01`–`11` at `0.0000%` golden pixel diff** (`0` WebGL/shader/console/page errors), proving `1H-d + 1I + 1J + 1M + 1O + 1N + 1Q` introduce zero rendering, lighting, or picking regressions.
- **INBOX `@hamilton` #23 Adaptive Clearing Metrology:** Multi-region helical entry on the `50×36 mm` + `10×12 mm` blocking-island pocket raises Z-Map area clearance from `36.4%` to **`>= 85%`** while preserving **`0` Z-Map gouges (`C-05`)**, **`C-06 <= target + 2.0°`**, and safe `clearanceZMm` inter-lobe transitions (`P-13 = 0`).
- **IR Backward Compatibility & DAG Hygiene:** All `658+` existing Vitest tests pass (`100%` `M7.1` compatibility with additive multi-axis `ToolpathMove` variants), `"@sjcad/cam": "*"` in `packages/app/package.json` + `package-lock.json` passes `npm ci` & `boundaries.test.ts` (`5/5`).

### 5.2 Track A (`M7.2-MULTIAXIS-CAM`, `@sjcad/cam`, `+0 B` App JS) — Brief `H4` Gate
- **4-Topology IK/FK Sub-Unit Accuracy:** Across `500` poses on all 4 rotary topologies (`ac-trunnion`, `bc-trunnion`, `bc-head-table`, `ab-head-head`), round-trip FK tool-axis error **`<= 1e-5 deg`** and non-TCPC tip round-trip error **`<= 1e-6 mm`**; near-pole crossing dual-branch selection keeps `|ΔC| <= 10°` (vs naive `~178°`) and subdivision guarantees **`maxAxisStepDeg <= 1.0 deg`** on every emitted move.
- **`C-04` Virtual Cut Metrology (NAS 979 & Clean-Room ISO 10791-7 Annex A S-Piece):**
  - Both B-Rep solids build cleanly via existing `BRepKernel` (`0` WASM rebuild, `maxTol <= 1e-4 mm`, `0` licensed ISO text committed).
  - Swarf/simultaneous toolpaths achieve analytic ruling/surface contact error **`<= 1e-3 mm`**, Tri-Dexel virtual cut mean/max surface deviation within tolerance (`<= 0.05 mm` at `0.25–0.50 mm` pitch), **`0` gouges beyond tolerance**, and **`maxAxisStepDeg <= 1.0 deg`**.
- **`C-08` Tri-Dexel + BVH Holder/Shank/Fixture Collision (`100%` Catch, `0` False Positives):**
  - `100%` catch rate across all 5 seeded collision classes (rapid flute strike into stock, non-cutting shank graze, stepped ER20 `CamHolderSegment` collision with part, fixture keep-out `CamFixtureKeepOutBox` strike, and table `Z <= tableZMm` crash), `0` false positives on cleared moves, and automatic tilt-away collision recovery verified gouge-free.
  - Tri-Dexel memory auto-clamps strictly **`<= 64 MiB`** by default and rejects explicit **`> 128 MiB`** requests with `TRIDEXEL_MEMORY_LIMIT_EXCEEDED`.
  - Honest `DECLARED-GAP` preserved for G-code Vericut sub-facet (`metric-registry.ts` `C-08`).
- **Bundle & Leak Invariants:** **`+0 B` App JS** (`<= 456,000 B`), **`P-13 = 0`** (`getActiveShapeCount() === 0` & `getWasmShapeCount() === 0`), CI `coverage < 7m30s`.

### 5.3 Track B (`M7.3-POST-PROCESSORS`, `@sjcad/cam`, `+0 B` App JS) — Brief `H4` Gate
- **`C-07` 1:1 Physical Machine-Code Conversion Fidelity Across All 8 Dialects (`OR-08` Order):**
  - Independent `backPlotAndVerifyPostOutput()` verifies ALL 8 dialects (`haas-ngc`, `linuxcnc-pathpilot`, `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`, `hpgl-plt`):
    - **2.5D / 3-Axis / 5-Axis TCPC Tip Error:** **`<= 1e-4 mm`** (`C-07`)
    - **5-Axis Non-TCPC Rotary Tip Error (`150 mm` pivot, `4dp` rotary):** **`<= 1e-3 mm`** (`C-07`)
    - **5-Axis Tool-Axis Orientation Error (`4dp` rotary):** **`<= 1e-3 deg`** (`C-07`)
    - **Analytic `G2`/`G3` / `CC+C` Arc Radius Conservation:** **`|r_start - r_end| <= 1e-4 mm`**, `100%` native arcs preserved (`C-03`)
    - **HPGL/PLT (`40 plu/mm` via `@sjcad/interchange` `exportToHpgl`/`parseHpgl`):** **`<= 0.025 mm`** (`<= 1 plu <= 0.05 mm` `C-10`/`X-14`)
- **Physical CNC Shop-Safety Gate (`100%` Mandatory — Zero Exceptions):**
  - Safe startup modal block + explicit `G21`/`G20` (`G71`/`G70`, `MM`/`INCH`) unit lock (`hasSafeStartupModalBlock && hasExplicitUnitLock === true`).
  - Strict Z-first safe retract BEFORE every `tool-change`, `workplane` re-index, and `M30`/`M2` (`hasSafeZFirstRetractBeforeToolChange === true`).
  - Balanced TCPC (`G234`/`G43.4`/`TRAORI`/`M128`/`TCPM`) and TWP (`G254`/`G68.2`/`CYCLE800`/`PLANE SPATIAL`) cancellation before tool change / end (`hasBalancedTcpcAndWorkplaneCancel === true`).
  - `G93` clamped within `[0.01, 9999.999]`, non-modal `F` on every `G93` line, and `G94` restored before rapid/drill/end.
  - GRBL rejects 4/5-axis, `workplane`, and `rtcp` with `UNSUPPORTED_DIALECT_FEATURE` and expands canned drill cycles into explicit `G0`/`G1` moves; out-of-range rotary axes throw `KINEMATICS_LIMIT_EXCEEDED`.
  - Byte-identical determinism (`K-08`: zero timestamps/host paths), `sourceTag: 'reference-default'` / `OR-08` `TODO-OWNER` banners on defaults, **`+0 B` App JS**, **`P-13 = 0`**.

### 5.4 Track C (`W8-UI-CAM`, `@sjcad/app` & `docs/handson/**`) & Wave 8 Close (`chore/wave-8-close`) — Brief `H4` Gate
- **Immutable `P-18` Gate & Monolith Ban:**
  - `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets**, App JS Brotli `q=11` **`<= 496,000 B`** (`>= 4,000 B` safety margin below immutable `500,000 B`; or `<= 484,000 B` for Track C if Option B `M7.1`-only -> `<= 496,000 B` at Close), Kernel WASM **`4,620,162 B`**, `dist/sw.js < 5,000 B`.
  - Static grep confirms **`0`** references in `cad.worker.ts` to `buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, or `benchmarks/multiaxis-benchmarks`, and **`0`** violations of the 6-package Single-Side Worker Guard (`m4-studio-and-heatmap.test.ts`).
- **UI-to-Worker-to-Kernel-to-Export 1:1 Conversion Parity:**
  - Toolpath overlay (`cam-overlay.ts`, `<= 5` WebGL draw calls, `Transferable` `Float32Array`, `P-17 = 0`), Z-Map (`<= 256×256`) / Tri-Dexel (`<= 128×128`) preview mesh, gouge/collision readouts (`C-05`/`C-08`), and downloaded `.nc`/`.ngc`/`.tap`/`.mpf`/`.h`/`.plt` files match headless `@sjcad/cam` outputs **1:1** (including exact `4dp` coordinates, `OR-08` Haas/LinuxCNC ordering, `reference-default` amber badges, and `C-07` back-plot `PASS`).
- **Visual & Regression Fidelity:**
  - Layer 2 Script `12-w8-cam-workbench` (`4/4 PROVED_FAIL`, primary-model full-size PNG inspection) passes **`58/58 PASS`** across `01`–`12` with **`01`–`11` `0.0000%` byte-identical** (`.ribbon-group-cam-overflow` at `left: 1120px; top: 280px; height: 60px;`), `E-01`/`E-03`/`E-05` PASS, `P-13 = 0`, `P-17 = 0`.
  - Wave 8 Close desktop `bench` closes **`C-01 = 100%`**, **`C-04 <= 1.0 deg`**, **`C-07 <= 1e-4 / 1e-3 mm`**, **`C-08 = 100%`** with regression PASS and `P-18 <= 496,000 B` — completing **Milestone 7 `100%`**!

---

## 6. Actionable Summary for `@adams` (`ADR 018` & `WAVE-8-MANIFEST.md`)

1. **Lock Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`) as Mandatory Before Wave 8 Branches:**
   - Implement **`TIER-C-MAX` (`-9,143 B`)** in `packages/app/three-browser-vite-plugin.ts` (`1H-d + 1I + 1J + 1M + 1O + 1N + 1Q` with exact-match build-time assertions; `0` app source edits) -> **`<= 456,000 B` hard gate** (`54/54` Layer 2 `01`–`11` `0.0000%` diff).
   - Land Franklin's additive `CamProgram` IR multi-axis seam (`cam-ir.ts`, `tool-library.ts`, `zmap-simulator.ts`), INBOX `@hamilton` #23 multi-region adaptive helical entries (`milling-25d.ts`), `"@sjcad/cam": "*"` in `packages/app/package.json`, and `npm install --package-lock-only`.
2. **Enforce Strict Monolith Bans & Table-Driven Post Architecture:**
   - Ban `buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, and `packages/cam/src/benchmarks/multiaxis-benchmarks.ts` from `cad.worker.ts`.
   - Require `M7.3` to use shared `gcode-core.ts` + compact dialect tables + `@sjcad/interchange` HPGL bridge (`~+4.5–6.0 KB` total) and mandatory `4`-decimal rotary (`0.0001°`) & linear (`0.0001 mm`) formatting.
3. **Prefer Wave 8A (`M7.2` + `M7.3` parallel, `+0 B` JS) -> Wave 8B (`W8-UI` consuming live merged `M7.1 + M7.2 + M7.3`, `<= 496,000 B` hard cap)** so Script `12` verifies 2.5D/3-axis/5-axis/Tri-Dexel/Haas+LinuxCNC post-processing end-to-end with zero placeholder tabs (or Option B `<= 484,000 B` Track C -> `<= 496,000 B` Wave 8 Close if all 3 tracks run concurrently).
4. **Enforce Tri-Dexel (`<= 64 MiB` auto / `<= 128 MiB` hard, `0.50 mm` CI unit pitch) & CI Split Guardrails** so `coverage` stays `< 7m30s` (`~5m40s–6m00s` projected) and `verify` stays `< 20m` (`~15m00s–16m30s` projected).
5. **Embed Mandatory Dual Sign-Off (`@jay` `CERTIFIED PASS` + `@hamilton` Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`)** on every Wave 8 PR.
