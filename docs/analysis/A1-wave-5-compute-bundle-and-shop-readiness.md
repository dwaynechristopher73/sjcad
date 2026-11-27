# SJ Cad Analysis A1 — Wave 5 Compute, `P-18` Bundle Budget, `P-15` Heap/Pthread & Physical Shop Hardware Readiness

- **Author:** Alexander Hamilton (`@hamilton`, Principal Software & Hardware Analyst)
- **Date:** 2026-11-27
- **Branch & Verified Base Commit:** `docs/plan-wave-5` (branched from clean `main` `1af67b3`, Wave 4 100% merged green, `78/112` measured, `P-07 = 453.375 ms <= 500 ms` PASS)
- **Target Audience:** John Adams (`@adams`, Planner — ADR `015` & `WAVE-5-MANIFEST.md` gates), Benjamin Franklin (`@franklin`, Researcher — `R8` specs & spikes), George Washington & Continental Army (`@washington` / `@continental-builder` — Pre-Wave 5 Seam Prep & Wave 5 tracks), John Jay (`@jay` — Layer 1–3 QA gates)
- **North Star Lock:** `docs/architecture/NORTH-STAR.md` immutable; zero weakening of `P-18` (`<= 500,000 B` App JS / `<= 5,000,000 B` WASM Brotli `q=11`), numeric tolerances, or ADR `011`/`013` gates.
- **Host Fingerprint (Measured Telemetry):** `desktop` — AMD Ryzen 9 3950X (16c/32t), `31.25 GiB` RAM, NVIDIA GeForce RTX 3060 (`12 GiB` VRAM), Linux x64, Node `v26.13.1`, Vite `6.4.6`, `occt-wasm@5.18.6-sjcad.1`.

---

## 1. Executive Verdict & Go/No-Go Matrix

### Overall Verdict: **CONDITIONAL GO FOR WAVE 5 (Pending 3 Mandatory Pre-Wave 5 Seam Prep Actions)**

Wave 5 (`M5.2` 3D Mates & Exact B-Rep Interference + `M5.3` Sheet Metal, Orthographic HLR & Machinery/DRO Setup Package + Wave 5 UI for Assembly Tree/BOM/Mates, 2D Sketch Spline/`G2`, and widened Extrude/Sweep) is **technically sound and compute-feasible**, **provided Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`) reclaims `26.1 KB` of wasted App JS Brotli `q=11` BEFORE Wave 5 UI branches**.

Without Pre-Wave 5 JS reclamation, App JS sits at **`455,790 B / 500,000 B`** (`44,210 B` headroom), which will **breach the `>= 50 KB` post-Wave-5 safety margin** as soon as Wave 5 UI + `M5.2` worker handlers land. Empirical Vite/Rollup in-memory profiling proves that **`26,090 B` Brotli `q=11`** is immediately recoverable in `packages/app/vite.config.ts` with **zero WASM rebuild and zero feature loss**, resetting pre-Wave-5 App JS to **`429,700 B`** (**`70,300 B` headroom**) and preserving **`>= 50,300 B` (`50.3 KB`) safety margin** after all Wave 5 tracks merge.

### Go/No-Go Gate Matrix

| Gate / Requirement | Target / Invariant | Current Verified Baseline (`1af67b3`) | Wave 5 Projected / Post-Fix | Status | Action Owner |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (`>= 50 KB` post-W5 margin) | `455,790 B` (`44.2 KB` margin) | `429,700 B` post-Seam-Prep -> `<= 449,700 B` post-W5 (`>= 50.3 KB` margin) | **WARN -> PASS** | `@adams` / Pre-W5 Seam Prep |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`<= 4.8 MB` target) | `4,620,162 B` (`379.8 KB` margin; `libTKHLR.a` retained) | `4,620,162 B` (0 WASM rebuild needed for W5) | **PASS** | `@franklin` / `@washington` |
| **`E-01` Offline COOP/COEP** | `100%` offline reload, `sw.js < 5,000 B` | `PASS` (`dist/sw.js = 2,350 B`) | `PASS` (`dist/sw.js` shrinks `~36 B` removing duplicate chunk URL) | **PASS** | `@jay` |
| **`P-02` WASM Cold Init** | `<= 800 ms` | `140.955 ms` Worker / `93.209 ms` Node | Neutral or `-2..8 ms` (`1` fewer worker JS fetch/parse) | **PASS** | `@jay` |
| **`P-07` Heavy Boolean** | `<= 500 ms` med | `453.375 ms` med (`p95 = 479.574 ms`) | Unchanged (`PTHREAD_POOL_SIZE <= 6` intact) | **PASS** | `@jay` |
| **`P-12` 500-Part WASM Heap** | `<= 2.5 GB` (`2.0 GiB` compiled max) | `0.125 GiB` (`134,217,728 B`, `0` growth) | `~0.125–0.250 GiB` during `P-15` w/ per-pair arena release (`Unverified — needs spike`) | **PASS** | `@washington` (`M5.2`) |
| **`P-13` Handle Leaks** | `0` JS & WASM leaked handles | `0` leaks | `0` leaks (mandatory `checkpoint()`/`releaseSince()` + `try/finally`) | **PASS** | `@washington` / `@jay` |
| **`P-15` 500-Part Clash Check** | `<= 10,000 ms` | `not yet measured` (`M5.2`) | Broad-phase prunes `99.61%` (`124,750 -> 482` pairs); est. `~1.5–4.0 s` (`Unverified — needs spike`) | **GO (SPIKE)** | `@franklin` / `@washington` |
| **`OR-04` / `MG-3` Bridgeport DRO** | Zero G-code, datum-referenced hole table | `setup-sheet.ts` + Hole PM preview shipped; `cad.worker.ts:2039` hardcoded to `cnc-mill` (`G54`) | Wire `manual-knee-mill-dro`, tool-grouped sorting, travel check, BCD summary, dual mm/in | **WARN -> GO** | `@washington` (`M5.3` + UI) |
| **`U-07` / `MG-1` Sheet Metal** | Flat length `<= 1e-6 mm` vs closed form | `not yet measured` (`M5.3`) | Reference K-factor/BA/BD shipped; owner press-brake specs `TODO-OWNER` | **GO (`TODO-OWNER`)** | `@franklin` / `@washington` |
| **`OR-03` / `MG-4` / `HG-1` Casting** | Shrink scale + draft map, Zero-Fabrication | `shrink-presets.ts` matches `REFERENCE-SPECS.md` §6; UI export doesn't pass `shrinkScale` yet | Expose alloy shrink selector + `reference-default` badge + align Draft PM (`3° -> 2°`) | **WARN -> GO** | `@washington` (W5 UI) |

---

## 2. Pillar 1 — Measured Software Systems & Compute Telemetry

### 2.1 `P-18` Exact Baseline Bundle Audit (`1af67b3`)

Measured directly via `node scripts/check-bundle-size.mjs` against `packages/app/dist/assets/` (built at `3e44d64` / `1af67b3`) and verified via an in-memory Vite 6.4.6 programmatic `build({ write: false })` Rollup `generateBundle` inspection plugin (zero files written to disk):

| Asset (`packages/app/dist/assets/`) | Kind | Raw Bytes | Brotli `q=11` Bytes | Share of App JS | Notes |
| :--- | :---: | ---: | ---: | ---: | :--- |
| `index-CTRAEBM3.js` | `JS` | `1,031,326 B` | **`216,350 B`** | `47.5%` | Main thread (`three` + App UI + `sketch-modify`/`sketch-project-text`) |
| `cad.worker-Caa5It3E.js` | `JS` | `847,931 B` | **`192,233 B`** | `42.2%` | Dedicated Web Worker (`kernel` + `leather` + `interchange` + `clipper2-ts` + `occt-wasm` TS) |
| `occt-wasm-4CJ_iUbf.js` | `JS` | `73,623 B` | **`23,597 B`** | `5.2%` | Emscripten ES6 runtime dynamic-import chunk (referenced by `cad.worker`) |
| `occt-wasm-BASYrHlx.js` | `JS` | `73,563 B` | **`23,610 B`** | `5.2%` | **DUPLICATE Emscripten runtime** emitted by Vite `vite:worker-import-meta-url` |
| **App JS Total (`P-18`)** | **`JS`** | **`2,026,443 B`** | **`455,790 B`** | **`100.0%`** | **Limit `500,000 B` -> only `44,210 B` (`44.2 KB`) headroom!** |
| `occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | **`4,620,162 B`** | — | Limit `5,000,000 B` (`4,800,000 B` internal target); `179.8 KB` / `379.8 KB` headroom |
| **Combined `P-18` Total** | **All** | `21,295,112 B` | **`5,075,952 B`** | — | `5.076 MB <= 5.500 MB` (`PASS`) |

*(Note: `dist/sw.js` raw length is `2,350 B < 5,000 B` per `packages/app/tests/pwa-sw.test.ts:81` and precaches both `occt-wasm-*.js` chunks.)*

#### Subsystem Brotli `q=11` Decomposition (Diagnostic In-Memory Rollup Split)

| Chunk / Subsystem | Rendered Pre-Minified Bytes | Minified Raw Bytes | Standalone Brotli `q=11` | Top Module Contributors (Rendered Bytes) |
| :--- | ---: | ---: | ---: | :--- |
| **`index-*.js` — `three` (`0.175.0`)** | `1,395,689 B` | `537,033 B` | **`112,302 B`** | `three.core.js` (`773.3 KB`), `three.module.js` (`584.0 KB`), `OrbitControls.js` (`38.5 KB`) |
| **`index-*.js` — App UI/Viewport/Sketch** | `~695,000 B` | `425,027 B` | **`88,586 B`** | `viewport.ts` (`80.9 KB`), `sketch-session.ts` (`76.7 KB`), `main.ts` (`68.1 KB`), `studio-drawer.ts` (`67.6 KB`), `sketch-overlay.ts` (`62.7 KB`), `property-manager-construct.ts` (`57.2 KB`), `property-manager.ts` (`56.4 KB`), `m3-construct-drafts.ts` (`40.4 KB`), `ribbon.ts` (`38.8 KB`), `property-manager-m34c.ts` (`34.1 KB`), `m34c-drafts.ts` (`26.6 KB`), `state.ts` (`26.5 KB`) |
| **`index-*.js` — `@sjcad/kernel` modules** | `140,350 B` | `68,876 B` | **`17,904 B`** | `sketch-modify.ts` (`92,039 B`), `sketch-project-text.ts` (`28,463 B`), `sketch-spline.ts` (`8,812 B`), `nurbs-eval.ts` (`4,376 B`), `precision-profile.ts` (`3,838 B`), `sketch-schema.ts` (`2,450 B`), `parameter-types.ts` (`372 B`) |
| **`cad.worker-*.js` — `@sjcad/kernel`** | `~920,000 B` | `434,839 B` | **`89,887 B`** | `occt-wasm-kernel.ts` (`237.2 KB`), `document-session.ts` (`162.4 KB`), `constraints.ts` (`63.8 KB`), `feature-schema.ts` (`60.6 KB`), `document-persistence.ts` (`59.2 KB`), `dogleg-solver.ts` (`52.8 KB`), `profile-extractor.ts` (`35.0 KB`), `nurbs-eval.ts` (`34.0 KB`) |
| **`cad.worker-*.js` — `@sjcad/leather`** | `~270,000 B` | `154,866 B` | **`42,508 B`** | `squish-solver.ts` (`34.6 KB`), `nester.ts` (`30.3 KB`), `squish-back.ts` (`26.7 KB`), `stitch-line.ts` (`26.3 KB`), `analytic-unroll.ts` (`21.9 KB`), `ruled-unroll.ts` (`17.2 KB`), `seam-allowance.ts` (`17.1 KB`), `gusset-builder.ts` (`16.0 KB`) |
| **`cad.worker-*.js` — `@sjcad/interchange`** | `~185,000 B` | `95,820 B` | **`26,822 B`** | `dxf-exporter.ts` (`35.9 KB`), `export-2d-ir.ts` (`25.8 KB`), `knife-kinematics.ts` (`19.3 KB`), `setup-sheet.ts` / `stl` / `3mf` / `svg` / `hpgl` |
| **`cad.worker-*.js` — `clipper2-ts`** | `219,075 B` | `77,752 B` | **`18,656 B`** | `Engine.js` (`119.4 KB`), `RectClip.js` (`35.6 KB`), `Core.js` (`27.4 KB`), `Offset.js` (`27.4 KB`), `Clipper.js` (`5.3 KB`), `Minkowski.js` (`4.1 KB`) |
| **`cad.worker-*.js` — `cad.worker.ts` RPC** | `71,706 B` | `38,092 B` | **`12,291 B`** | Worker message router & handlers |
| **`cad.worker-*.js` — `occt-wasm` TS** | `139,231 B` | `46,800 B` | **`11,761 B`** | `index.js` (`103.2 KB`), `types.js` (`11.3 KB`), `xcaf-document.js` (`10.6 KB`), **unused `views.js` (`9.2 KB`) & `svg.js` (`4.9 KB`)** |

*(Note: Individual split totals slightly exceed merged chunk Brotli because merging into `index-*.js` and `cad.worker-*.js` gains `-2.4 KB` and `-9.7 KB` of cross-module Brotli dictionary synergy respectively.)*

---

### 2.2 Root Cause & Verified Fix for the Two Duplicate `occt-wasm-*.js` Chunks (`-23,690 B` Brotli)

#### Exact Forensic Root Cause (Dual-Trigger Vite/Rollup Interaction)
Byte-level diffing of `occt-wasm-4CJ_iUbf.js` (`73,623 B` raw, `23,597 B` Brotli) vs `occt-wasm-BASYrHlx.js` (`73,563 B` raw, `23,610 B` Brotli) reveals **only 60 bytes of difference** across the entire 73.6 KB Emscripten runtime:

```js
// occt-wasm-4CJ_iUbf.js (dynamic chunk imported by cad.worker-Caa5It3E.js):
else e=new Worker(new URL("/assets/occt-wasm-BASYrHlx.js",import.meta.url),{type:"module",workerData:"em-pthread",name:"em-pthread"})
...
fn&&Oo();export{Oo as default};

// occt-wasm-BASYrHlx.js (redundant nested Worker entry emitted by Vite):
else e=new Worker(self.location.href,{type:"module",workerData:"em-pthread",name:"em-pthread"})
...
fn&&Oo();
```

Why Vite emitted **two** 99.92%-identical copies (and actually ran **3 Rollup worker sub-builds** during `npm run build`!):
1. `node_modules/occt-wasm/dist/index.js:31` calls `await import("./occt-wasm.js")`, emitting `occt-wasm-4CJ_iUbf.js` as a dynamic ES module chunk of `cad.worker`.
2. Inside `node_modules/occt-wasm/dist/occt-wasm.js:14927` (`PThread.allocateUnusedWorker()`), Emscripten `-sEXPORT_ES6=1 -pthread` emits:
   ```js
   worker = new Worker(new URL("occt-wasm.js", import.meta.url), {
     type: "module", workerData: "em-pthread", name: "em-pthread"
   });
   ```
3. Vite's built-in `vite:worker-import-meta-url` plugin (`node_modules/vite/dist/node/chunks/dep-Cohbwjf9.js`) matches the static regex:
   ```js
   /\bnew\s+(?:Worker|SharedWorker)\s*\(\s*(new\s+URL\s*\(\s*('[^']+'|"[^"]+"|`[^`]+`)\s*,\s*import\.meta\.url\s*\))/dg
   ```
   and triggers a **separate recursive Rollup worker build** emitting `occt-wasm-BASYrHlx.js`.
4. **Hidden Second Trigger Discovered During Profiling:** Because `packages/app/src/sketch/{sketch-session,sketch-overlay,sketch-snapping}.ts` still import from the `@sjcad/kernel` root barrel (`packages/kernel/src/index.ts`), the **main `index-*.js` build graph** parses `occt-wasm-kernel.ts -> occt-wasm/dist/index.js -> occt-wasm/dist/occt-wasm.js` **before Rollup tree-shaking runs**. Consequently, `vite:worker-import-meta-url` fires in **BOTH** the main build AND the `cad.worker` build! (Empirically proven: putting a plugin in `worker.plugins` alone still triggered `buildStart #2` on `occt-wasm.js` from the main build.)
5. Furthermore, Vite's built-in `vite:worker-import-meta-url` transform can run ahead of user `transform` hooks, whereas **`load(id)` with `enforce: 'pre'`** always executes strictly before any `transform` hook sees the file.

#### Verified Safe Fix (Zero WASM Rebuild Required — Pure `packages/app/vite.config.ts` Plugin)
Add a deterministic `enforce: 'pre'` plugin in **both** `plugins` and `worker.plugins` in `packages/app/vite.config.ts` (and optionally also apply the same 1-line post-link replacement in `wasm/scripts/build-local.sh` whenever the next custom WASM release is cut):

```ts
function occtWasmBrowserOptimizePlugin(): Plugin {
  return {
    name: 'sjcad-occt-wasm-browser-optimize',
    enforce: 'pre',
    load(id) {
      const cleanId = id.split('?')[0]!.replaceAll('\\', '/');
      if (cleanId.endsWith('/occt-wasm/dist/occt-wasm.js')) {
        let code = readFileSync(cleanId, 'utf8');
        // 1. Prevent Vite vite:worker-import-meta-url from emitting a duplicate 23.6 KB Brotli chunk.
        //    At runtime inside /assets/occt-wasm-<hash>.js, import.meta.url IS that exact module URL.
        code = code.replaceAll('new URL("occt-wasm.js",import.meta.url)', 'import.meta.url');
        // 2. Fold browser-unreachable Node branch in Vite browser bundle (Node tests do not use Vite).
        code = code.replace(
          'var ENVIRONMENT_IS_NODE=globalThis.process?.versions?.node&&globalThis.process?.type!="renderer";',
          'var ENVIRONMENT_IS_NODE=false;',
        );
        return code;
      }
      // 3. Stub unused occt-wasm SVG/multiview helpers referenced by OcctKernel class methods
      //    (SJ Cad uses headless @sjcad/interchange svg-exporter.ts, never occt.renderSVG()).
      if (
        cleanId.endsWith('/occt-wasm/dist/svg.js') ||
        cleanId.endsWith('/occt-wasm/dist/views.js')
      ) {
        return 'export function renderMultiviewSVG(){throw new Error("Unused in browser");} export function renderShapeSVG(){throw new Error("Unused in browser");}';
      }
      return null;
    },
  };
}
```

*(Note: Verify `vite.perf.config.ts` shares or imports the same plugin so `P-01`/`P-02`/`P-10` browser perf builds match production `dist/` 1:1.)*

#### Safety Proof (`E-01`, `P-02`, `P-07`, Dev Mode, Node Mode)
- **`E-01` Offline COOP/COEP Parity:** `cad.worker` dynamically imports `/assets/occt-wasm-<hash>.js`. Inside that ES module, `import.meta.url` resolves to `https://<origin>/assets/occt-wasm-<hash>.js`. When `PThread.allocateUnusedWorker()` calls `new Worker(import.meta.url, { type: "module", workerData: "em-pthread", name: "em-pthread" })`, Chromium loads `/assets/occt-wasm-<hash>.js` as an ES module Worker with `self.name === "em-pthread"`. That exact URL is already in `dist/sw.js` `PRECACHE_URLS` and served with `COOP: same-origin` + `COEP: require-corp` via `withIso`. The trailing `export { Oo as default };` is 100% legal ESM inside a `{ type: "module" }` Worker and ignored; top-level `fn && Oo()` executes `createOcctWasm()` because `ENVIRONMENT_IS_PTHREAD` evaluates `true`.
- **`P-02 <= 800 ms` & `P-07 <= 500 ms`:** Eliminates one redundant HTTP/SW cache read & V8 parse of a duplicate 73.6 KB script on startup (`P-02` neutral or slightly faster); identical `PTHREAD_POOL_SIZE <= 6` pool and compiled `.wasm` binary (`P-07` unaffected).
- **`vite dev` & Node Vitest:** In `vite dev`, `import.meta.url` inside excluded `node_modules/occt-wasm/dist/occt-wasm.js` resolves to `http://localhost:5173/@fs/.../occt-wasm.js`, which loads cleanly as a module Worker. Node tests load `node_modules/occt-wasm` directly without Vite, so `ENVIRONMENT_IS_NODE` remains untouched in Node.
- **Note on `Module.mainScriptUrlOrBlob`:** Even if `occt-wasm-kernel.ts` passed `mainScriptUrlOrBlob`, Vite's static regex still matches the dead `else` branch at build time and emits the duplicate chunk; rewriting `new URL("occt-wasm.js",import.meta.url)` at `load(id)` is strictly required.

---

### 2.3 `packages/app/src/sketch/**` Lean Subpath Audit & Cross-Chunk Duplication

#### Exact Symbol Audit of Frozen `packages/app/src/sketch/**`

| File | Current `@sjcad/kernel` Root Barrel Runtime Imports | Target Lean Subpath (Status in `packages/kernel/package.json`) | Type-Only Imports (Zero Runtime Cost) |
| :--- | :--- | :--- | :--- |
| `packages/app/src/sketch/sketch-overlay.ts` | `formatLength`, `fromCanonicalMm` | `@sjcad/kernel/precision` (**Already exists**) | `DisplayUnit`, `ExtendedSketchConstraint`, `ExtendedSketchEntity`, `SketchConstraintId`, `SketchEntityId`, `SketchPointEntity`, `SketchPointId`, `SketchProfileLoop`, `SketchProfileRegion`, `SketchSolveResult` |
| `packages/app/src/sketch/sketch-snapping.ts` | `fromCanonicalMm`, `toCanonicalMm` | `@sjcad/kernel/precision` (**Already exists**) | `DisplayUnit`, `ExtendedSketchEntity`, `SketchArcEntity`, `SketchCircleEntity`, `SketchEntityId`, `SketchLineEntity`, `SketchPointEntity`, `SketchPointId`, `Vec2` |
| `packages/app/src/sketch/sketch-session.ts` | `getPrecisionProfile`, `toCanonicalMm` | `@sjcad/kernel/precision` (**Already exists**) | `DisplayUnit`, `ExtendedSketchConstraint`, `ExtendedSketchData`, `ExtendedSketchEntity`, `FeatureId`, `PrecisionProfileId`, `RegularPolygonMode`, `SketchArcEntity`, `SketchCircleEntity`, `SketchConstraint`, `SketchConstraintId`, `SketchData`, `SketchEllipseEntity`, `SketchEntity`, `SketchEntityId`, `SketchLineEntity`, `SketchPlaneFrame`, `SketchPlaneRef`, `SketchPointEntity`, `SketchPointId`, `SketchProfileRegion`, `SketchSolveResult`, `Vec2` |
| `packages/app/src/sketch/sketch-session.ts` | `addArcSlotToSketch`, `addEllipseToSketch`, `addRegularPolygonToSketch`, `addStraightSlotToSketch`, `circularPatternSketchEntities`, `extendSketchEntity`, `filletSketchCorner`, `linearPatternSketchEntities`, `mirrorSketchEntities`, `offsetSketchEntities`, `SketchModifyError`, `trimSketchEntity` | `@sjcad/kernel/sketch-modify` (**Already exists**) | — |
| `packages/app/src/sketch/sketch-session.ts` | *(Already on subpath)* `createSketchVectorText`, `projectEdgesToSketch`, `SketchProjectTextError` | `@sjcad/kernel/sketch-project-text` (**Already exists**) | `ProjectableEdgeInput`, `ProjectEdgesToSketchOptions`, `SketchVectorTextParams` |

**New Lean Subpaths Required in `packages/kernel/package.json` for Pre-Wave 5 Seam Prep:**
- **`"./sketch-spline"` -> `"./src/sketch/sketch-spline.ts"`**: Needed by Wave 5 2D Sketch Spline/`G2` UI (`sketch-overlay.ts` / `sketch-session.ts`) to create/evaluate/discretize 2D splines (`createControlPointSplinePrimitives`, `createFitPointSplinePrimitives`, `evaluateSketchSpline2D`, `discretizeSketchSpline2D`, `getSplinePointIds`) without touching the `@sjcad/kernel` root barrel.
- No other new subpath is needed for migrating existing `sketch-{session,overlay,snapping}.ts` — `@sjcad/kernel/precision`, `@sjcad/kernel/sketch-modify`, and `@sjcad/kernel/sketch-project-text` already exist!

#### Complete Module Duplication Between `index-*.js` and `cad.worker-*.js` (Measured)

| Duplicated Module | Rendered in `index-*.js` | Rendered in `cad.worker-*.js` | Why Duplicated & Mitigation |
| :--- | ---: | ---: | :--- |
| `packages/kernel/src/sketch/sketch-spline.ts` | `8,812 B` | `7,008 B` | Transitively imported by `sketch-modify.ts` in `index` & `constraints.ts` in `worker` (also needed by Wave 5 Spline UI in `sketch-overlay.ts`). |
| `packages/app/src/viewport/surface-analysis-overlay.ts` | `7,426 B` | `1,230 B` | `cad.worker.ts:94` imports pure colormap helpers (`divergingScalarToRgb`, `draftZoneToRgb`, `zebraIntensityToRgb`); Rollup cleanly strips `three` from `cad.worker`, leaving only `1,230 B` raw (`~450 B` Brotli). |
| `packages/kernel/src/surfacing/nurbs-eval.ts` | `4,376 B` | `33,963 B` | Transitively imported by `sketch-spline.ts` (`basisFunctionsAndDerivatives`, `computeAveragedClampedKnots`, `findKnotSpan`, `solveLinearSystemDense`). |
| `packages/kernel/src/precision/precision-profile.ts` | `3,838 B` | `2,230 B` | Unit conversions on both sides (tiny `~1.0 KB` Brotli; intentional). |
| `packages/kernel/src/sketch/sketch-schema.ts` | `2,450 B` | `796 B` | `resolveOriginPlaneFrame` & `createEllipseSketchPrimitives` (tiny `~0.6 KB` Brotli; intentional). |
| `packages/kernel/src/parameters/parameter-types.ts` | `372 B` | `1,715 B` | Tiny constant set (`~0.2 KB` Brotli; intentional). |

#### Empirical Brotli `q=11` Comparison of Reclamation Options (All Measured via In-Memory Vite Build)

| Scenario | `index-*.js` (Br11) | `cad.worker-*.js` (Br11) | `occt-wasm-*.js` (Br11) | Total App JS (Br11) | Delta vs `455,790 B` | Headroom to `500 KB` | Verdict |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| **Baseline (`1af67b3`)** | `216,350 B` | `192,233 B` | `23,597 + 23,610 B` | **`455,790 B`** | `0 B` | `44,210 B` | Insufficient for Wave 5 |
| **Case 1:** Migrate `src/sketch/**` off `@sjcad/kernel` barrel ONLY | `216,079 B` | `192,233 B` | `23,597 + 23,610 B` | **`455,519 B`** | `-271 B` | `44,481 B` | Severs main graph from `occt-wasm` & locks boundary test, but `"sideEffects": false` already tree-shook barrel |
| **Case 2:** `dedupLoadPlugin` (`plugins` + `worker.plugins`) + Case 1 | `216,126 B` | `192,345 B` | **`23,629 B` (1×)** | **`432,100 B`** | **`-23,690 B`** | **`67,900 B`** | High-ROI, zero risk (`workerBuilds: 3 -> 1`) |
| **Lever B (Recommended Pre-W5 Seam Prep):** Case 2 + strip browser-unreachable `ENVIRONMENT_IS_NODE` + stub unused `occt-wasm/{svg,views}.js` + `esbuild.legalComments: 'none'` | `216,356 B` | `190,347 B` | **`22,997 B` (1×)** | **`429,700 B`** | **`-26,090 B`** | **`70,300 B`** | **RECOMMENDED BASELINE FOR WAVE 5** (`>= 50.3 KB` post-W5 margin!) |
| **Case 3 (Optional):** Case 2 + move `sketch-modify` & `sketch-project-text` from `index` -> `cad.worker` RPC | `200,553 B` | `205,819 B` | **`23,629 B` (1×)** | **`430,001 B`** | **`-25,789 B`** | **`69,999 B`** | Saves `-15.6 KB` on main thread (`P-01`), but only `-2.1 KB` net combined `P-18` (low ROI for W5; defer unless needed) |

*(Note: Combining Lever B + Case 3 would reach `~427,600 B` / `72.4 KB` headroom; however, keeping `sketch-modify` synchronous in `sketch-session.ts` avoids breaking existing 73 KB pure-Node `sketch-session.test.ts` contracts while still achieving `>= 50.3 KB` post-Wave-5 safety margin via Lever B alone.)*

---

### 2.4 Concrete Wave 5 `P-18` JS Brotli Budget Allocation Table (`>= 50 KB` Safety Margin)

**Zero-Weakening Lock:** `DEFAULT_JS_LIMIT_BYTES = 500_000` and `DEFAULT_WASM_LIMIT_BYTES = 5_000_000` in `scripts/check-bundle-size.mjs` remain **100% immutable**.

| Phase / Track | Target Chunk(s) | Exact Budget Allocation (Brotli `q=11`) | Cumulative App JS | Remaining Headroom vs `500,000 B` | Enforcement Gate |
| :--- | :--- | ---: | ---: | ---: | :--- |
| **Current `main` (`1af67b3`)** | All `*.js` (`4` files) | — | `455,790 B` | `44,210 B` | Measured (`check:bundle`) |
| **Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`)** | `vite.config.ts` Lever B + `src/sketch/**` subpath migration + remove `sketch/` guard exemption | **`-26,090 B`** | **`429,700 B`** | **`70,300 B`** | **Hard Pre-Wave 5 Gate: `<= 430,500 B`** |
| **Wave 5 Track A (`M5.2` Mates & Interference)** | `@sjcad/assembly` (headless; `0 B` in `dist/` until wired into `cad.worker.ts`) | `0 B` standalone / **`+6,500 B`** when wired into `cad.worker.ts` | `436,200 B` | `63,800 B` | Track A standalone: `+0 B`; Worker wire cap: `<= +6,500 B` |
| **Wave 5 Track B (`M5.3` Sheet Metal, HLR, Machinery/DRO)** | `@sjcad/interchange` + `@sjcad/kernel` (headless; `0 B` until wired into `cad.worker.ts`) | `0 B` standalone / **`+3,500 B`** when HLR/DRO/Sheet-Metal export wired into `cad.worker.ts` | `439,700 B` | `60,300 B` | Track B standalone: `+0 B`; Worker wire cap: `<= +3,500 B` |
| **Wave 5 Track C (Wave 5 UI)** | `index-*.js` + `cad.worker-*.js` (Assembly Tree/BOM/Mates UI `+4.5 KB`, 2D Sketch Spline/`G2` UI `+2.5 KB`, widened Extrude/Sweep PM controls `+1.5 KB`, Casting Shrink/DRO export selector `+1.5 KB`) | **`+10,000 B`** | **`449,700 B`** | **`50,300 B`** | **Hard Post-Wave 5 Gate: `<= 450,000 B` (`>= 50,000 B` safety margin)** |
| **Reserved Wave 6–7 Margin (Horology + CAM UI)** | Future Milestones 6–7 (`<= 500,000 B` hard ceiling) | `50,300 B` + Structural Reserves (`three` named-import audit & shared PM DOM helpers) | `<= 500,000 B` | **`>= 50,300 B`** | `scripts/check-bundle-size.mjs` |

**Structural Reserve Note for Milestones 6–7 (`Unverified — needs spike`):** `three@0.175.0` alone accounts for **`112,302 B` Brotli (`51.9%` of `index-*.js`)**, and repeated DOM-builder boilerplate across `property-manager{,-construct,-m34c}.ts` + `studio-drawer.ts` totals `215 KB` raw TS. Extracting shared PM form-row helpers and auditing `three` named imports can yield additional reserves for Milestone 7 CAM UI without ever relaxing `P-18`.

---

### 2.5 `P-15` 500-Part Exact B-Rep Interference, `wasm32` Linear Heap & Stage 2 `-pthread` Analysis

#### Exact `P-15` & `A-05` Targets (`packages/kernel/src/bench/metric-registry.ts`)
- **`P-15` (`L1566–1579`, `MUST-MATCH`, `bench`, `desktop`, `M5.2`):** Exact B-Rep interference check across 500-part assembly — **`<= 10,000 ms` (`10 s`)**.
- **`A-05` (`L775–788`, `MUST-MATCH`, `verify`, `any`, `M5.2`):** Exact B-Rep interference overlap volume vs closed form **`<= 1e-5 mm³`** and **`0` false clashes at tangent contact**.
- **`P-12` (`L1522–1534`, `MUST-MATCH`, `bench`, `desktop`):** Peak WASM linear heap on 500-part assembly **`<= 2.5 GB`** (`4 GB` `wasm32` cap).
- **`P-13` (`L1536–1549`, `MUST-MATCH`, `verify`, `any`):** **`0`** leaked WASM & JS shape handles (`getActiveShapeCount() === 0` and `getWasmShapeCount() === 0`).

#### `wasm32` Linear Heap Envelope (`wasm/upstream.json` & `assembly-benchmark.ts`)
| Parameter | Measured / Compiled Value | Margin | Source |
| :--- | ---: | :--- | :--- |
| Compiled `-sINITIAL_MEMORY` | `134,217,728 B` (`128 MiB` / `0.125 GiB`) | — | `wasm/upstream.json:28` |
| Compiled `-sMAXIMUM_MEMORY` | `2,147,483,648 B` (`2.000 GiB`) | `0.500 GB` below `P-12 <= 2.5 GB`; `2.0 GiB` below `4 GB` `wasm32` cap | `wasm/upstream.json:29` |
| Compiled `-sSTACK_SIZE` (per thread) | `2,097,152 B` (`2 MiB` × up to `7` threads = `14 MiB` total stacks) | Fits inside `128 MiB` initial memory | `wasm/upstream.json:27` |
| Allocator | `mimalloc` (`-sMALLOC=mimalloc`) | Low fragmentation across concurrent pthreads | `wasm/upstream.json:26` |
| Measured 500-part Voron peak heap (`P-12`) | **`134,217,728 B` (`0.125 GiB`)** | **`1.875 GiB` (`15×`) headroom** to `MAXIMUM_MEMORY`, **`2.375 GB`** to `P-12` | `2026-11-27-3e44d64-desktop.json:638` |
| Measured 2,000-part Voron peak heap (`A-04`) | **`134,217,728 B` (`0.125 GiB`)** | Zero memory growth even at `2,000` `locateShape()` instances! | `2026-11-27-3e44d64-desktop.json:345` |

**Why `locateShape()` heap stays flat at `0.125 GiB`:** `occt.located(handle, m12)` creates a lightweight `TopoDS_Shape` wrapper carrying only a new `TopLoc_Location` (~128 B) sharing the immutable underlying `TopoDS_TShape` B-Rep of the 12 prototypes.

#### Exact 500-Part Broad-Phase AABB Pruning Math (Verified on Real `buildVoronClassAssemblyFixture(500)`)
Computing the exact world-space AABBs of all `500` instances in `packages/assembly/src/assembly-benchmark.ts` (12 OCCT prototypes, `47` structural leaves + `453` hardware-bank leaves):
- **Total unordered part pairs `C(500, 2)`:** **`124,750` pairs**
- **1D Sweep-and-Prune (X-axis sort + interval overlap) complexity:** `O(N log N + K)` where `N = 500`, taking **`< 0.3 ms`** in pure TypeScript (`Unverified — needs spike`).
- **World AABB overlapping pairs (`tol = 1e-6 mm`, incl. tangent contact):** **`482` pairs** -> **`99.614%` pruned!**
- **World AABB strictly interior-overlapping pairs (`gap < -1e-6 mm`):** **`412` pairs** -> **`99.670%` pruned!**
- **World AABB pairs within `1.0 mm` clearance envelope:** **`508` pairs** -> **`99.593%` pruned!**
- **Fixture Diagnostic Note for Franklin (`R8`) & Washington (`M5.2`):** The `412` interior overlaps in `buildVoronClassAssemblyFixture(500)` occur because `HardwareBank_0..3` lays out `28 mm`-wide `corner-bracket` prototypes on a `24 mm` grid (`28 > 24`) with `95 mm` bank spacing across `7 × 24 = 168 mm` bank depth. Thus `buildVoronClassAssemblyFixture(500)` is an **extreme worst-case heavy-clash stress test** (`482` narrow-phase candidates), whereas a realistic production Voron assembly with `5–10` accidental clashes typically produces `< 60` AABB candidates. Passing `P-15 <= 10,000 ms` on BOTH a realistic clean-plus-seeded-clashes 500-part Voron AND the dense `482`-pair fixture is strongly achievable:
  1. **Broad-phase AABB (pure TS, prototype AABB transformed once per instance):** `< 0.5 ms` (`Unverified — needs spike`) — compute local prototype AABB **once per prototype (`12` calls to `kernel.getBoundingBox`)** instead of `500` calls, then transform its 8 corners by `SE(3)` in pure TS! *(Note: exact located `getBoundingBox` only needed if tight OBB refinement is desired; transformed prototype AABB is a guaranteed conservative superset with 0 false negatives!)*
  2. **Mid-phase `getMinimumDistance(aId, bId)` fast-reject (`occt.distanceBetween` already bound in `occt-wasm@5.18.6-sjcad.1` `index.d.ts`, NOT yet exposed on `BRepKernel` — needs 1 additive port hook `getMinimumDistance` in Pre-Wave 5 Seam Prep!):**
     - If `minDist > clearanceTolMm` (or `> 0` for clash-only): **skip `booleanIntersect` / `measureOverlapVolume` completely!**
     - If `minDist > 1e-7 mm`: zero overlap (report clearance if requested).
     - Only when `minDist <= 1e-7 mm` (touching or overlapping) invoke exact narrow-phase `measureOverlapVolume` / `booleanIntersect`!
  3. **Narrow-phase exact `measureOverlapVolume(aId, bId)` (`booleanOp('intersect', [a], [b], { fuzzyValue: 0 })` + `getVolume()`):**
     - If intersection returns empty/null or `volume <= 1e-9 mm³`: **tangent/coplanar contact — NOT a clash (`0` false clashes for `A-05`)!**
     - If `volume > 1e-9 mm³`: confirmed exact volumetric interference (`<= 1e-5 mm³` error vs closed form).
  4. **Latency Projection (`Unverified — needs spike`):** At `~0.5–1.5 ms` per `getMinimumDistance` (`occt.distanceBetween`) and `~2–8 ms` per simple `measureOverlapVolume` (`Common`) on `~412–482` pairs -> **`~1.5–4.0 s`** (`<= 10,000 ms` `P-15` target with `2.5–6.5×` margin); on a clean 500-part layout with `10` seeded clashes (`~50` tangent/clash candidates) -> **`< 0.5 s`**.

#### Mandatory Arena Release Cadence (`P-13 = 0` Leaks & Flat Heap)
1. **Prototype & Located Handle Lifecycle:** Allocate `12` prototypes + `500` `locateShape()` handles (`512` live handles, `0.125 GiB` heap) — or even leaner, **lazy-locate only instances that appear in `>= 1` AABB candidate pair** and cache `Map<InstancePath, ShapeId>` released in an outer `finally` block!
2. **Per-Pair Narrow-Phase Arena Discipline:** Inside the narrow-phase loop for EVERY candidate pair `(i, j)`:
   - `getMinimumDistance(aId, bId)` in `OcctWasmBRepKernel` MUST bracket `this.#occt.distanceBetween(hA, hB)` with `checkpoint()` / `releaseSince(mark)` (zero handles leaked even if OCCT throws).
   - `measureOverlapVolume(aId, bId)` brackets `Common` (`fuzzyValue: 0`) + `getVolume()` + centroid/bbox inside `checkpoint()` / `releaseSince(mark)` (returning pure numbers with zero handles retained; or if using `booleanIntersect`, immediately call `kernel.releaseShape(overlapId)` in a `finally` block before moving to pair `(i, j+1)`!).
   - **Invariant:** Live handles never exceed `N_prototypes + N_located + 1`, preventing `mimalloc` heap growth past `~0.15–0.25 GiB` (`< 10%` of `P-12`) and enforcing **`P-13 = 0` leaks** unconditionally.

#### Stage 2 `-pthread` Behavior for `P-15`
- **Pool Bounds (`wasm/scripts/build-local.sh:204`, `wasm/patches/occt/003-osd-parallel-bounded-emscripten.patch`):** `PTHREAD_POOL_SIZE = Math.min(Math.max(hardwareConcurrency || 4, 1), 6)` (`6` pthreads + `1` calling thread = `7` threads in `OSD_Parallel::NbLogicalProcessors()`).
- **Vitest vs Production/Bench Asymmetry (`occt-wasm-kernel.ts:7454`):** `withVitestBoundedConcurrency()` clamps `hardwareConcurrency = 1` ONLY when `process.env.VITEST === 'true'` (unless `SJCAD_WASM_VITEST_PTHREADS=full`). Therefore `P-15` timed benchmarks in `npm run bench` and production `cad.worker.ts` run with full `6`-pthread parallelism, while Vitest unit tests avoid multi-file thread storms.
- **Single-Worker Execution Rule:** **NEVER** spawn secondary JS Web Workers to parallelize `P-15` pairs across multiple `occt-wasm` instances: each additional instance allocates another `128 MiB` linear heap + up to `6` pthreads, causing RAM multiplication (`P-12` risk) and CPU oversubscription. Execute the candidate pair loop sequentially inside the single `cad.worker` OCCT instance; OCCT's internal `OSD_ThreadPool` automatically parallelizes complex multi-face boolean pairs while simple pairs stay fast.

---

## 3. Pillar 2 — Physical Shop & Manufacturing Hardware Readiness

### 3.1 Bridgeport Series I Knee Mill w/ 2/3-Axis DRO (`OR-04`, `MG-3`)

#### Authoritative Owner Hardware Envelope (`OWNER-INPUTS.md` §2)
- **Machine Class:** Bridgeport Series I knee mill (`OWNER`, in use, manual, mist coolant) — exact make/model `TODO-OWNER`.
- **Control:** Manual **with 2- or 3-axis DRO** (`OWNER`, 2026-11-23) — DRO make/model, axis count (2 vs 3; quill vs knee Z-scale), resolution, and spindle taper (`R8` vs `NMTB 30`) `TODO-OWNER`.
- **Work Envelope:** **`9 × 42 in` table** (`228.6 × 1066.8 mm`), **`~30 × 12 × 16 in` X/Y/Z travel (`~762 × 305 × 406 mm`)** (`OWNER`, 2026-11-23).
- **Output Contract (`OR-04`):** Datum-referenced hole-coordinate operation sheet, depths, and tool list — **strictly zero CNC G-code or M-code tokens**.

#### Codebase Audit & Ergonomic Gaps for Wave 5 (`M5.3` + UI)
Auditing `packages/interchange/src/3d/setup-sheet.ts`, `packages/kernel/src/features/hole-thread-builder.ts`, `packages/app/src/ui/m34c-drafts.ts`, and `packages/app/src/worker/cad.worker.ts:2028-2079` uncovered **6 concrete shop-floor gaps** Wave 5 should close to make `MG-3` genuinely shop-ready on a Bridgeport:

1. **Worker Hardcoding Gap (`cad.worker.ts:2039`):** `handleExportTier13D` currently hardcodes `machineMode: 'cnc-mill'` and `wcsCode: 'G54'` and never populates `manualDro` from document `Hole` features! Wave 5 must add a `machineMode: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern'` selector and automatically harvest `extractHoleDroMetadata()` from active `hole` features into `buildBridgeportDroTable()`.
2. **Tool-Grouped Operation Sequence (R8 Collet Change Ergonomics):** Currently `buildBridgeportDroTable` (`setup-sheet.ts:229`) sorts all holes strictly by monotone `+Y -> +X` regardless of tool/operation! On a manual Bridgeport, swapping drill chucks/collets for every hole wastes 10× more time than cranking table handwheels. Wave 5 should add a **Tool-Grouped Pass Schedule** ordering passes cleanly:
   1. `Center / Spot Drill` (all hole coordinates — single pass)
   2. `Through / Pilot Drills` (ascending diameter)
   3. `Tap Drills` (per ISO thread size, e.g., `Ø4.2 mm` for `M5`, `Ø5.0 mm` for `M6`)
   4. `Counterbore / Countersink` (flat-bottom end mill / piloted counterbore / `90°` countersink)
   5. `Reamer` (precision dowel/bearing bores, e.g., `Ø6.000 H7` — mist coolant note!)
   6. `Tap` (hand tap in spindle guide or tapping head)
   Within each tool pass, preserve `setup-sheet.ts`'s existing **monotone `+Y` row buckets -> `+X` columns** backlash-elimination order (`approach every coordinate in +X and +Y before locking table gibs`).
3. **Incremental (`INC ΔX / ΔY`) + Absolute (`ABS X / Y`) Toggle & Dual Imperial/Metric Display:**
   - Real Bridgeport DROs switch seamlessly between `ABS` (from `X0/Y0` edge-finder datum) and `INC` (step from previous hole) and between `IN` (`0.0001 in` / `0.0005 in`) and `MM` (`0.001 mm` / `0.005 mm`).
   - `setup-sheet.ts` already outputs both `mm` and `in` ABS columns; adding `dxMm`/`dyMm` (and `dxIn`/`dyIn`) incremental step columns lets the machinist cross-check every move directly against pitch dimensions.
   - `formatHoleDroPreview` (`m34c-drafts.ts:343`) currently renders `mm` only (`X 10.00 mm · Y 15.00 mm`); update to show dual `mm` (`0.001 mm`) & `in` (`0.0001 in`) readout matching `setup-sheet.ts`.
4. **Bolt-Circle (`PCD` / `BCD`) Pattern Summary:** Bridgeport DROs feature native `BOLT HOLE` calculators (`Center X/Y`, `BCD Ø`, `Hole Count`, `Start Angle`, `End/Step Angle`). Detecting concentric circular hole groups (`>= 3` equal-diameter holes at constant radius `<= 1e-3 mm` from a shared center) and printing a dedicated **DRO Bolt-Circle Summary Table** alongside the full Cartesian table directly matches real machinist workflow.
5. **Bridgeport Travel Envelope & Vise-Indexing Check:** Validate raw stock extents and hole coordinate span against `762 × 305 × 406 mm` (`30 × 12 × 16 in`), emitting an explicit warning when a fixture plate exceeds Y-travel (`> 305 mm` / `12 in`, the tightest axis on a Series I knee mill!) and requires a secondary setup/datum shift.
6. **Subtle Zero-G-Code Regex Trap (`setup-sheet.ts:154` vs `m4-ui-2.test.ts:146`):**
   - `setup-sheet.ts:154` checks only `G`-codes (`/\bG(?:0?[0-3]|1[7-9]|...)\b/`) and does not guard against CNC `M`-codes (`M03`, `M05`, `M06`, `M08`, `M30`).
   - Conversely, `m4-ui-2.test.ts:146` uses `/\b[GM]\d+\b/`, which **will false-positive on valid metric thread callouts like `"Tap M6"`** (it only passed in `m4-ui-2.test.ts` because `"M6x1"` had no word boundary after `6`)!
   - **Recommended safe regex for `M5.3`:** Reject CNC `G`-codes (`/\bG(?:0?[0-9]|[1-9]\d)\b/`) AND CNC `M`-codes (`/\bM(?:0[0-9]|19|30|48|49|98|99)\b/` plus standalone `M3`/`M4`/`M5`/`M6`/`M8` ONLY when NOT followed by `x<pitch>` or preceded by `Tap`/`Thread`/`SHCS`/`Bolt`/`Screw`/`Nut`/`ISO`).

---

### 3.2 Sheet Metal Fabrication (`U-07`, `MG-1` Hopper)

#### Shop Equipment Status (`OWNER-INPUTS.md` §2)
- **CRITICAL HONESTY FLAG:** `OWNER-INPUTS.md` §2 lists **no press brake, finger brake, shear, or sheet-metal dies**. The owner's laser cutter model/source (CO2 vs fiber metal-cutting) is also `TODO-OWNER`.
- Therefore, **all shop press-brake capacity, V-die widths, punch nose radii, and actual alloy bend deductions are `TODO-OWNER` / `Unverified — needs owner measurement`**. The defaults below are published air-bending engineering references (`REFERENCE`) for `M5.3` (`U-07` & `MG-1` hopper) until superseded by shop coupons.

#### Exact Closed-Form Bend Math (`U-07 <= 1e-6 mm`)
For sheet thickness $T$, inside bend radius $R_{\text{in}}$, bend angle $\theta \in (0, \pi)$ (where $\theta = \pi - \theta_{\text{included}}$, so a $90^\circ$ bend has $\theta = \pi/2$), and neutral-axis K-factor $K \in (0, 0.5]$:
$$\text{BA} = \theta \cdot (R_{\text{in}} + K \cdot T)$$
$$\text{OSSB} = (R_{\text{in}} + T) \cdot \tan\!\left(\frac{\theta}{2}\right)$$
$$\text{BD} = 2 \cdot \text{OSSB} - \text{BA}$$
$$L_{\text{flat}} = L_1 + L_2 - \text{BD} = (L_1 - \text{OSSB}) + (L_2 - \text{OSSB}) + \text{BA}$$
*(All arithmetic in canonical IEEE-754 double-precision `mm`; closed-form flat length matches analytic `BA`/`BD` to `<= 1e-12 mm`, easily clearing `U-07 <= 1e-6 mm`.)*

#### Reference Shop Forming Rules by Alloy (`REFERENCE` — Override with Shop Bend Test)

| Material | Default Air-Bend `K` (`R_in ≈ 1–2T`) | Min Safe Inside Radius `R_min` | Typical Air-Bend V-Die (`V`) | Forming / DFM Warnings for `M5.3` |
| :--- | :---: | :---: | :---: | :--- |
| **Mild Steel (CRS 1008/1018 / A36)** | `0.40` (`0.33` if `R_in < T`; `0.44` if `R_in >= 2T`) | `0.8–1.0 T` (default `1.0 T`) | `8 T` (`6–8 T` for `T <= 3 mm`; natural `R_in ≈ 0.16 V`) | Baseline reference (`1.0×` bend force). Ideal default for `MG-1` hopper (`1.5–2.0 mm` / `16–14 ga`). |
| **304 Stainless Steel** | `0.44` (`0.42–0.45`) | `1.5–2.0 T` (never `< 1.0 T`) | `10–12 T` | `~1.5×` mild-steel press tonnage; `~2–4°` springback; work-hardens rapidly; warn if `R_in < 1.5 T`. |
| **5052-H32 Aluminum** | `0.40` (`0.38–0.42`) | `1.0 T` (`T <= 3 mm`) | `8 T` | Best aluminum alloy for bent hoppers/enclosures (`MG-1`); clean tight bends without cracking. |
| **6061-T6 Aluminum** | `0.45` (`0.44–0.48`) | **`2.0–3.0 T`** (`3–4 T` for `T >= 4.8 mm`) | `10–12 T` | **HIGH CRACKING RISK:** emit explicit DFM warning if `R_in < 2.0 T`; bend perpendicular to rolling grain. |

#### Universal Sheet-Metal Feature & Flat-Pattern DFM Rules (`REFERENCE`)
- **Minimum Straight Flange Length:** $L_{\text{flange,min}} \ge 0.7 \cdot V \approx 4T + R_{\text{in}}$ (for $V = 8T$) so the flange bridges the V-die shoulders without slipping into the die opening.
- **Bend Relief Cuts (partial-width flanges):** Width $\ge \max(T, 1.5\text{ mm})$ (typical $1.0\text{–}1.5T$), depth $\ge R_{\text{in}} + T$ past the bend tangent line; obround/rounded end ($R \ge 0.5T$) preferred on 304 SS and 6061-T6.
- **2-Bend Corner Relief (`MG-1` 4-wall trapezoid hopper corners):** Circular/obround relief centered at bend-line intersection with radius $\ge R_{\text{in}} + T$, or closed-corner weld gap $\ge 0.5T$ (default `0.5–1.0 mm` for TIG welding).
- **Minimum Hole/Slot Distance from Bend Tangent:** $\ge 2.0T + R_{\text{in}}$ for round holes (`>= 2.5T + R_in` for slots parallel to bend line) to prevent bolt-pattern distortion on `MG-1` hopper flanges.
- **Laser Kerf Compensation (`REFERENCE-SPECS.md` §5):** Fiber laser thin steel `0.10–0.25 mm` (`TODO-OWNER` measured via `MEASUREMENT-KIT.md` Test 1); emit outer/relief contours on `cut` layer and bend centerlines + direction/angle/radius annotations (`UP 90.0° R2.0`) on `crease`/`score` + `construction` layers of `Export2DDocument`.
- **Recommended `MEASUREMENT-KIT.md` Extension (`Test 5 — Sheet Metal 90° Bend Deduction Coupon`, `TODO-OWNER`):** Cut `100.00 × 40.00 mm` blank (`0` kerf error verified), bend `90°` on target V-die/punch, measure outer legs $L_1, L_2$ and inside radius $R_{\text{in}}$, compute $\text{BD} = L_1 + L_2 - L_{\text{flat}}$, $\text{BA} = 2(R_{\text{in}}+T) - \text{BD}$, and empirical $K = (\text{BA}/(\pi/2) - R_{\text{in}})/T$.

---

### 3.3 Investment Casting Shrink & Draft Alignment (`OR-03`, `MG-4`, `HG-1`)

#### Cross-Check Matrix (`REFERENCE-SPECS.md` §6 vs `MEASUREMENT-KIT.md` Test 2 vs Codebase)

| Alloy (`OWNER-INPUTS.md` §3.5) | `REFERENCE-SPECS.md` §6 Default | `shrink-presets.ts` `scaleFactor` | `shrink-presets.ts` `source` | Match? | Notes / Discrepancies |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `C83600` Leaded Red Brass | `× 1.0156` (`1.56%`, CDA) | `1.0156` | `reference-default` | **EXACT** | Override via Test 2 |
| `C85700` Casting Brass | `× 1.0156` (`1.56%`, CDA) | `1.0156` | `reference-default` | **EXACT** | Override via Test 2 |
| `C95400` Aluminum Bronze | `× 1.0156` (`1.56%`, CDA) | `1.0156` | `reference-default` | **EXACT** | Override via Test 2 |
| `C65500` Silicon Bronze | `× 1.0156` (foundry practice) | `1.0156` | `reference-default` | **EXACT** | `C87300` CDA row `Unverified — needs spike` |
| `316L` / `17-4PH` Stainless | `× 1.0215` (`2.0–2.3%`) | `1.0215` | `reference-default` | **EXACT** | Override via Test 2 |
| `sterling-925` Sterling Silver | `× 1.030` (`2–3%` resin-to-polish) | `1.03` | `reference-default` | **EXACT** | See `1/(1-s)` note below |
| `pewter-britannia` Pewter | `× 1.0045` (`0.3–0.6%`) | `1.0045` | `reference-default` | **EXACT** | Override via Test 2 |
| `zinc-zamak` Zamak 2/3/5 | `× 1.0115` (`0.6–1.3%`) | `1.0115` | `reference-default` | **EXACT** | Override via Test 2 |
| **Resin Printer Chord Tol** | `0.005–0.012 mm` (`<= 1/4` XY px) | `0.005 / 0.008 / 0.012 mm` | `reference-default` | **EXACT** | Matches Form 4 (`50 µm`) & Saturn 4 Ultra (`19 µm`) |
| **`OR-03` Draft Presets** | `1.5°` Watch / `2.0°` Brass / `3.0°` Sand | `draft-builder.ts:14` & `m34c-drafts.ts:74` | `reference-default` | **EXACT** | Default selection mismatch flagged below |

#### 4 Actionable Consistency & Zero-Fabrication Catches for Wave 5
1. **STL/3MF Export UI Does Not Wire `CASTING_SHRINK_PRESETS` Yet (`cad.worker.ts:1982,2007`, `studio-drawer.ts:980`):** The headless `exportStl`/`exportThreeMf` functions already support `shrinkScale: ShrinkScaleConfig` (isotropic alloy preset + custom per-axis `[sx, sy, sz]` DLP calibration), but the UI currently exports strictly `1:1` unscaled with no alloy/chord selector. Wave 5 UI should expose `CASTING_SHRINK_PRESETS` (defaulting to `'none'` `1:1`) + resin chord presets (`0.005 / 0.008 / 0.012 mm`), and **display an explicit `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 2` badge** whenever `source === 'reference-default'`.
2. **Exact Reciprocal Formula Discipline (`S_total = L_cad / L_metal`):** `MEASUREMENT-KIT.md` Test 2 correctly defines `S_total = L_cad / L_metal = 1 / (1 - s)` (not `1 + s`). For a `3.0%` total shrink on `sterling-925`, `1 / 0.97 = 1.03093` vs `1.030` (`+0.046 mm` on a `50 mm` bar). Wave 5 UI/setup-sheet custom calibration entry MUST accept `L_cad` & `L_metal` directly (or raw `S_total`) so zero linear-approximation error creeps into measured shop profiles.
3. **UI Default Mismatch on Draft Angle & `ScaleBody` (`m34c-drafts.ts:398,464` vs `surface-analysis-panel.ts:214`):**
   - `computeDefaultDraftFeatureDraft` defaults `angleDeg: '3'` (sand casting) while `SurfaceAnalysisPanel` defaults `minDraftAngleDeg: 2` (investment brass hardware). Align both to **`2.0°` (`investmentBrassHardware`)**, matching the owner's primary in-house perforated-flask investment casting process (`OWNER-INPUTS.md` §2).
   - `computeDefaultScaleBodyDraft` (`m34c-drafts.ts:464`) uses an unattributed magic default `factor: '1.02'`. Change to `'1.0'` (neutral `1:1`) or explicit alloy preset buttons (`C83600 1.0156×`, `316L 1.0215×`, `Ag925 1.030×`) tagged `reference-default`.
4. **Perforated Flask Fit Advisory (`OWNER-INPUTS.md` §2):** Owner's stocked flasks (`OWNER`, 2026-11-23) are `2.5 × 4 in` (`63.5 × 101.6 mm`), `3 × 5 in` (`76.2 × 127.0 mm`), and `4 × 6 in` (`101.6 × 152.4 mm`). Allowing standard `~8–10 mm` radial investment wall margin (`REFERENCE`; exact owner sprue/wall clearance `TODO-OWNER`), max safe pattern envelopes are `~Ø44 × 75 mm`, `~Ø56 × 100 mm`, and `~Ø82 × 125 mm` — comfortably enclosing `HG-1` watch cases (`Ø36–44 mm`) and `MG-4` belt buckles (`~55–75 mm`). Recommend adding optional flask-fit validation to `setup-sheet.ts` `'casting-pattern'` mode.

---

## 4. Root-Cause Bottlenecks & Quantified Trade-Offs

| Rank | Bottleneck / Risk | Exact Root Cause (File & Line) | Quantified Impact | Ranked Mitigation & Delta |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **Duplicate `occt-wasm-*.js` chunk (`P-18` crisis)** | `node_modules/occt-wasm/dist/occt-wasm.js:14927` (`new URL("occt-wasm.js", import.meta.url)`) matched by Vite `workerImportMetaUrlRE` in **both** `main` (via `sketch/** -> @sjcad/kernel`) and `cad.worker` builds | **`+23,610 B` wasted Brotli `q=11`** (`44.2 KB` headroom); `3×` worker builds | **`enforce: 'pre'` `load(id)` plugin in `packages/app/vite.config.ts` (`plugins` + `worker.plugins`):** **`-23,690 B` Brotli**, `workerBuilds: 3 -> 1`, zero WASM rebuild |
| **2** | **Unused browser-unreachable `occt-wasm` code in `cad.worker`** | `occt-wasm.js` keeps `ENVIRONMENT_IS_NODE` branch (`~632 B` Br11); `occt-wasm/dist/index.js` keeps unused `views.js` (`9.2 KB` raw) & `svg.js` (`4.9 KB` raw) on `OcctKernel` class | **`+2,428 B` wasted Brotli `q=11`** | **Extend same `vite.config.ts` plugin (Lever B):** **`-2,428 B` Brotli** (combined **`-26,090 B`** -> **`429,700 B`**, **`70.3 KB` headroom**!) |
| **3** | **Frozen `src/sketch/**` still importing `@sjcad/kernel` root barrel** | `packages/app/src/sketch/{sketch-session,sketch-overlay,sketch-snapping}.ts:1` + exemption in `packages/app/tests/m4-studio-and-heatmap.test.ts:180` | Forces main Vite build to parse 60+ kernel/occt files; risks future accidental bundle regressions | **Migrate to `@sjcad/kernel/{precision,sketch-modify}` + add `./sketch-spline` export + remove test exemption:** `-271 B` direct + hard architectural lock |
| **4** | **`P-15` naive `O(N²)` / retained-handle clash check** | `C(500, 2) = 124,750` pairs; `BRepKernel` currently lacks `getMinimumDistance` port hook (`occt.distanceBetween` already in `occt-wasm`) | Naive check would time out (`>> 10 s`) or leak/bloat heap (`P-12`/`P-13`) | **Add `getMinimumDistance` & `measureOverlapVolume` to `BRepKernel` + prototype-cached AABB sweep (`99.61%` pruned -> `482` pairs) + per-pair `checkpoint()`/`releaseSince()`:** est. **`~1.5–4.0 s`** (`<= 10 s`), `0.125–0.25 GiB` heap, `0` leaks (`Unverified — needs spike`) |
| **5** | **`OR-04` DRO & `OR-03` Shrink gaps in Worker/UI** | `cad.worker.ts:1982,2007,2039` hardcodes `cnc-mill`/`G54` and omits `shrinkScale`; `m34c-drafts.ts:398,464` defaults `3°` / `1.02` | `MG-3` manual-mill sheet unreachable from UI; `MG-4`/`HG-1` STL lacks alloy shrink selector; regex trap on `"Tap M6"` | **Wire `manual-knee-mill-dro` + tool-grouped DRO passes + `CASTING_SHRINK_PRESETS` selector w/ `reference-default` badge + align Draft PM to `2.0°` & ScaleBody to `1.0`** |

---

## 5. Actionable Handoffs by Role

### For John Adams (`@adams`, Planner — ADR `015` & `WAVE-5-MANIFEST.md`)
1. **Lock Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`) with 4 mandatory items before Wave 5 tracks branch:**
   - **Seam 1 (`packages/app/vite.config.ts` & `vite.perf.config.ts`):** Add `occtWasmBrowserOptimizePlugin()` (`enforce: 'pre'`, `load(id)`) in BOTH `plugins` and `worker.plugins` (reclaims **`-26,090 B` Brotli `q=11`**, bringing App JS from `455,790 B` -> **`429,700 B`**, **`70.3 KB` headroom**).
   - **Seam 2 (`packages/kernel/package.json` + `packages/app/src/sketch/**` + `packages/app/tests/m4-studio-and-heatmap.test.ts`):** Add `"./sketch-spline": "./src/sketch/sketch-spline.ts"` subpath, migrate `sketch-{session,overlay,snapping}.ts` off `@sjcad/kernel` root barrel onto `@sjcad/kernel/{precision,sketch-modify}`, and **remove the `rel.startsWith('sketch/')` exemption** from `m4-studio-and-heatmap.test.ts:180`.
   - **Seam 3 (`packages/kernel/src/port/brep-kernel.ts` & `occt-wasm-kernel.ts`):** Add strictly additive `getMinimumDistance(aId: ShapeId, bId: ShapeId): number` (wrapping `occt.distanceBetween` inside `checkpoint()`/`releaseSince(mark)`) and `measureOverlapVolume(aId, bId, volumeThresholdMm3?)` for `M5.2` `P-15`, plus `projectShapeHlr(shapeId, options)` (`R8`, `M5.3` `D-01` `occt.projectEdges`).
   - **Seam 4 (Wave 5 `P-18` Hard Gates in `WAVE-5-MANIFEST.md`):** Pre-Wave 5 Seam Prep closes at **`<= 430,500 B`** App JS; Wave 5 combined close closes at **`<= 450,000 B`** App JS (**`>= 50,000 B` safety margin** without weakening `P-18`).
2. **Track Disjointness:** Keep Track A (`M5.2` `@sjcad/assembly`) and Track B (`M5.3` `@sjcad/interchange` + headless generators) strictly `0 B` in `packages/app/dist/assets/` until Track C (or Wave 5 Close) wires their Worker RPC hooks within the `+6.5 KB` / `+3.5 KB` / `+10.0 KB` caps above.

### For Benjamin Franklin (`@franklin`, Researcher — `R8`)
1. **In `R8` §M5.2 (`A-05`/`P-15`):** Ground `P-15` in the exact 3-stage pipeline: prototype-cached `SE(3)` AABB sweep (`99.614%` pruning on Voron 500 -> `482` pairs; `< 60` pairs on clean assembly) -> `kernel.getMinimumDistance()` fast-reject -> `kernel.measureOverlapVolume()` (`Common` w/ `fuzzyValue: 0`, `volume > 1e-9 mm³`) inside `checkpoint()`/`releaseSince()` and single-worker execution (no nested JS workers). Note `buildVoronClassAssemblyFixture(500)` hardware-bank `24 mm` pitch causes `412` intentional interior overlaps — specify whether `P-15` benchmarks that fixture directly or adds a clean-spacing `30 mm` + seeded-clash variant (or both).
2. **In `R8` §M5.3 (`U-07`/`OR-04`):** Adopt the §3.1 Bridgeport DRO extensions (tool-grouped passes + monotone `+Y/+X` backlash ordering inside each pass, `ABS`/`INC` columns, Bolt-Circle `PCD` summary, `762 × 305 × 406 mm` travel check, safe CNC G/M-code regex that allows `M3`–`M24` threads) and §3.2 air-bending reference K-factors/relief rules (with explicit `TODO-OWNER` tags for unmeasured press brake/tooling).

### For Washington & Continental Army (`@washington` / `@continental-builder`)
1. **Pre-Wave 5 Seam Prep / Track C:** Implement `occtWasmBrowserOptimizePlugin()` with `load(id)` (NOT `transform()`) in **both** `plugins` and `worker.plugins` and verify `node scripts/check-bundle-size.mjs` shows exactly **3** `.js` assets (`index-*.js`, `cad.worker-*.js`, **1×** `occt-wasm-*.js`) at `<= 430,500 B`, and verify `E-01` offline COOP/COEP + `P-02` + `P-07` pass!
2. **Wave 5 Track A (`M5.2`):** Compute prototype AABBs once per prototype (`12` kernel calls), cache/release located handles cleanly, release every transient `booleanIntersect` handle inside a per-pair `try/finally`, and assert `P-13 = 0` leaks + `P-12 <= 2.5 GB`.
3. **Wave 5 Track C (UI):** Wire `CASTING_SHRINK_PRESETS` (default `'none'`, explicit `reference-default` warning badge) + `RESIN_PRINTER_CHORD_PRESETS` into STL/3MF export, wire `manual-knee-mill-dro` into Setup Sheet export, update `formatHoleDroPreview` to dual `mm`/`in`, and align `computeDefaultDraftFeatureDraft` (`2°`) & `computeDefaultScaleBodyDraft` (`1.0`).

### For John Jay (`@jay`, Independent QA Verifier)
1. Verify `dist/assets/` contains **strictly 1** `occt-wasm-*.js` chunk and **strictly 1** `occt-wasm-*.wasm` binary, `dist/sw.js < 5,000 B` precaches that single `occt-wasm-*.js` URL with COOP/COEP headers, and Playwright `E-01` offline reload confirms `crossOriginIsolated === true` + working multi-threaded OCCT operation offline.
2. Verify `packages/app/tests/m4-studio-and-heatmap.test.ts` has zero `sketch/` exemption and passes `100%`.
3. Verify `P-18` App JS `<= 450,000 B` post-Wave-5 (`>= 50 KB` safety margin), `P-13 = 0` after `P-15`, and `P-07 <= 500 ms` med with zero regression.

---

## 6. Honesty Ledger (`Unverified — needs spike` & `TODO-OWNER` Gaps)

### 6.1 Unmeasured Software / Compute Metrics (`Unverified — needs spike`)

| Item | Tag | Why Unmeasured / Required Spike |
| :--- | :--- | :--- |
| **`P-15` 500-part exact B-Rep interference latency** | `Unverified — needs spike` | `getMinimumDistance` / `measureOverlapVolume` port hooks & `M5.2` clash engine not yet built; per-pair `getMinimumDistance` (`~0.5–1.5 ms`) and `measureOverlapVolume` (`~2–8 ms`) estimates must be measured on desktop in `M5.2`. |
| **`P-15` peak WASM linear heap delta under `482` consecutive booleans** | `Unverified — needs spike` | Measured `0.125 GiB` baseline covers `locateShape` + STEP; `mimalloc` transient high-water mark during 482 per-pair booleans must be measured via `getWasmHeapBytes()` in `M5.2`. |
| **Live browser `E-01` offline + `P-02` latency under deduplicated `occt-wasm-*.js`** | `Unverified — needs spike` | Build-time single-chunk emission & Brotli (`-26,090 B`) are empirically measured via Vite in-memory build; runtime Chromium Worker pthread self-spawn via `new Worker(import.meta.url)` must be verified by Playwright `E-01` + `bench:browser` in Pre-Wave 5 Seam Prep. |
| **Three.js named-import tree-shaking savings (Wave 6–7 reserve)** | `Unverified — needs spike` | `three@0.175.0` is empirically measured at `112,302 B` Brotli; whether replacing `import * as THREE` reclaims meaningful bytes after `WebGLRenderer` ShaderChunk retention requires a future Wave 6 spike. |
| **Owner `chrome://gpu` GL/Vulkan feature table** | `TODO-OWNER` | `OWNER-INPUTS.md` §8 Item 6 (`ANGLE RTX 3060 OpenGL 4.5.0` verified via Playwright `SCORECARD.md`). |

### 6.2 Missing Physical Shop Hardware & Material Specs (`TODO-OWNER`)

| Machine / Material Domain | Unmeasured Field(s) | Tag | Reference Protocol |
| :--- | :--- | :---: | :--- |
| **Bridgeport Series I Knee Mill (`OR-04`, `MG-3`)** | Exact make/model, DRO make/model & resolution (`0.005` vs `0.001 mm`), 2-axis vs 3-axis (quill vs knee Z-scale), spindle taper (`R8` vs `NMTB 30`) | `TODO-OWNER` | `OWNER-INPUTS.md` §2 |
| **Sheet Metal Press Brake / Forming (`U-07`, `MG-1`)** | Press brake make/model/tonnage/bed length (or subcontract shop specs), stocked V-die widths & punch radii, empirical `90°` bend deduction (`BD`) & `K`-factor per alloy/gauge | `TODO-OWNER` | Proposed `MEASUREMENT-KIT.md` Test 5 (not yet in kit) |
| **Laser Cutter (`OR-07`, `MG-1`, `LG-1`)** | Exact laser make/model, CO2 vs fiber metal capability, controller, bed size, and measured kerf `K_avg` per material & thickness (leather + sheet metal) | `TODO-OWNER` | `MEASUREMENT-KIT.md` Test 1 (`OWNER-INPUTS.md` §2, §3.4) |
| **Investment Casting & DLP Resin (`OR-03`, `MG-4`, `HG-1`)** | Exact DLP resin printer make/model, measured end-to-end scale factor `S_total = L_cad / L_metal` per stocked alloy (`C65500`, `C83600`, `C85700`, `C95400`, `Ag925`, `SS316`, `Pewter`, `Zamak`), and shop radial/base flask margin | `TODO-OWNER` | `MEASUREMENT-KIT.md` Test 2 (`OWNER-INPUTS.md` §2, §3.5) |
| **Leather Flattening & Clicker Presses (`LG-1..5`)** | Backbone stretch `0°`/`90°`, wet-molding safe strain limit, clicker press bed sizes, named die-maker rules & tonnage factor (`tons/in`), per-SKU buckle fold allowance | `TODO-OWNER` | `MEASUREMENT-KIT.md` Tests 3–4 (`OWNER-INPUTS.md` §2, §3.1, §3.2) |
| **CNC Mill & Horology Standards (`OR-08`, `HG-2..3`)** | Target CNC mill model/controller, FH reply on `NIHS 20-02` vs `NIHSG 20-30` | `TODO-OWNER` | `OWNER-INPUTS.md` §2, §4, §8 |
