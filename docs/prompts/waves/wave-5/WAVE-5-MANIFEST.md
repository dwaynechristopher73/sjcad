# Wave 5 Manifest — `M5.2` 3D Mates & Interference (`M5.2-MATES`), `M5.3` Sheet Metal, HLR & Machinery (`M5.3-SHEET-HLR`), and Workbench UI (`W5-UI`)

- **Wave ID:** `wave-5`
- **Architecture Contract:** [ADR 015](../../../decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md), [R8](../../../research/R8-m5-2-mates-m5-3-sheet-metal-hlr.md), [A1](../../../analysis/A1-wave-5-compute-bundle-and-shop-readiness.md), [ADR 007](../../../decisions/007-horology-and-assemblies.md), [ADR 008](../../../decisions/008-manufacturing-and-cam.md), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md), [ADR 014](../../../decisions/014-custom-occt-wasm-and-wave-4-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Verified green `main` after Wave 4 close (`1af67b3`), `docs/plan-wave-5` merge, **AND** the mandatory Pre-Wave 5 Seam Prep PR (`chore/wave-5-seam-prep`, Section 2 below) merged green on `main` (`P-18 <= 430,500 B` App JS, `3` `.js` assets, `E-01` offline COOP/COEP PASS, `P-02 <= 800 ms`, `P-07 <= 500 ms`) before Wave 5 builder worktrees branch.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (Founding Fathers roster per `.agents/rules/05-swarm-preference.md`: spawn 3 Continental Army builder workers `washington-track-a`, `washington-track-b`, `washington-track-c` in `workspace: "share"` + independent `jay-verifier` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **UI Isolation Guarantee:** **ONLY Track C (`W5-UI`) touches `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/handson/**`, and `docs/handson/**`.** Tracks A and B are 100% headless (`Layer 2: N/A (kernel-only slice)`), adding **`+0 B`** to `packages/app/dist/assets/` during Wave 5. Track C owns mandatory ADR `009`/`013` Layer 2 hands-on visual verification (`09-w5-assembly-spline-extents` + full `01`–`09` regression with `01`–`08` goldens byte-identical).
- **Zero Cross-Track Runtime Coupling Guarantee:**
  - **Track A (`M5.2-MATES`)** works strictly inside `packages/assembly/**` consuming only Pre-Wave 5 Seam Prep's `BRepKernel` methods (`getMinimumDistance`, `measureOverlapVolume`, `locateShape`, `getBoundingBox`, `getWasmHeapBytes`).
  - **Track B (`M5.3-SHEET-HLR`)** works strictly inside `packages/kernel/src/{sheet-metal,machinery}/**`, `packages/kernel/tests/m5-3-*.test.ts`, `packages/interchange/src/2d/{hlr-projection,sheet-metal-export}.ts`, `packages/interchange/src/3d/{setup-sheet,setup-package}.ts`, and `packages/interchange/tests/{2d,3d}/m5-3-*.test.ts`, consuming only Seam Prep's `projectShapeHlr` and using backward-compatible additive options on `setup-sheet.ts` plus a structural `SheetMetalFlatPatternInput` contract in `sheet-metal-export.ts`.
  - **Track C (`W5-UI`)** consumes **exclusively already-merged `main` APIs** (Wave 4 `M5.1` `@sjcad/assembly` DAG/BOM/mass-inertia + XCAF STEP, Wave 3 `M4.1` `@sjcad/kernel/sketch-spline`, Wave 3 `M3.4c` widened Extrude/Sweep, and `OR-03`/`OR-04` `CASTING_SHRINK_PRESETS`/`createManufacturingSetupSheet`/`extractHoleDroMetadata`). Interactive `M5.2` Mate/Interference and `M5.3` Sheet-Metal/HLR UI cleanly queue into Wave 6 after Tracks A & B merge.

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: | :--- |
| **Track A** | `M5.2-MATES` | `kernel-only` | `feat/wave-5-track-a` | `@sjcad/assembly` | **`A-01`** (all `19/19` mates incl. `G-07`), **`A-02 <= 1e-6 mm` / `1e-6 rad`** (active-set `limits`, multi-turn unwrapping, QR/SVD conflict & redundant diagnostics), **`A-05 <= 1e-5 mm³`** (`0` false clashes at tangent contact), **`P-15 <= 10,000 ms`** (500-part Voron clash bench, single worker), **`P-12 <= 2.5 GB`**, **`P-13 = 0`**; unblocks **`MG-2` core** | `~52–62%` | [track-a-m5-2-mates-and-interference.md](./track-a-m5-2-mates-and-interference.md) |
| **Track B** | `M5.3-SHEET-HLR` | `kernel-only` | `feat/wave-5-track-b` | `@sjcad/kernel` (`sheet-metal`, `machinery`) + `@sjcad/interchange` (`2d`, `3d`) | **`U-07 <= 1e-6 mm`** (3D bent solid + 2D flat pattern DXF/SVG, `MG-1` hopper), **`D-01 <= 1e-4 mm`** (analytic `libTKHLR.a` 3rd/1st-angle multi-view DXF/SVG; `D-02` `DECLARED-GAP`), **`OR-04`** (Bridgeport Series I DRO tool-grouped passes, `ABS`/`INC`, BCD, `762×305×406 mm` check, safe G/M-code regex, `MachiningSetupPackage` -> completes **`MG-3`**), ISO fasteners/bearings/profiles, **`K-08`** determinism, **`P-13 = 0`** | `~55–63%` *(clean `B1`/`B2` checkpoint allowed at 70%)* | [track-b-m5-3-sheet-metal-hlr-machinery.md](./track-b-m5-3-sheet-metal-hlr-machinery.md) |
| **Track C** | `W5-UI` | **`UI-touching`** *(sole `packages/app/**` & `docs/handson/**` owner)* | `feat/wave-5-track-c` | `@sjcad/app` (`src`, `tests`, `e2e`, `handson`) | **`P-18 <= 450,000 B` App JS** (`>= 50 KB` safety margin; `0` root-barrel imports outside `cad.worker.ts`), **`E-01`**, **`E-05`**, **`P-17 = 0`**, **`Q-05`** (`01`–`09` PASS, `01`–`08` goldens byte-identical), `M5.1` Assembly Tree/BOM/Mass/XCAF UI, `M4.1` 2D Sketch Spline/`G2` UI, `M3.4c` widened Extrude/Sweep UI, **`OR-03`** casting shrink selector (`reference-default` badge + `2°`/`1.0` default alignment) & **`OR-04`** Bridgeport DRO worker/UI export wiring | `~55–63%` *(clean `W5-UI-a`/`W5-UI-b` checkpoint allowed at 70%)* | [track-c-w5-ui-assembly-sketch-spline.md](./track-c-w5-ui-assembly-sketch-spline.md) |

---

## 2. Pre-Wave 5 Seam Prep PR (`chore/wave-5-seam-prep` — Mandatory Coordinator Prerequisite on `main`)

Before spawning Wave 5 builders, `@coordinator` merges one bounded, strictly verified Seam Prep PR onto `main` (target `~220 LOC`, zero behavior regressions):

1. **Additive `BRepKernel` & `OcctWasmBRepKernel` Port Hooks (`packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/index.ts`, `packages/kernel/tests/wave-5-seam-prep.test.ts`):**
   - `getMinimumDistance(aId: ShapeId, bId: ShapeId): number` — brackets `this.#occt.distanceBetween(hA, hB)` inside `checkpoint()` / `releaseSince(mark)` (`P-13 = 0`).
   - `measureOverlapVolume(aId: ShapeId, bId: ShapeId, volumeThresholdMm3?: number): ShapeOverlapMetrics` — brackets `this.#occt.booleanOp(BooleanOp.Common, [hA], [hB], { fuzzyValue: 0 })` inside `checkpoint()` / `releaseSince(mark)`, checks `subShapeCount(result, 'solid') === 0` before mass/box queries, and guarantees `0` false clashes on tangent contact & `P-13 = 0`.
   - `projectShapeHlr(shapeId: ShapeId, options: HlrProjectionOptions): HlrProjectionResult` — brackets `this.#occt.projectEdges(...)` + analytic `this.#occt.curveData()` inside `checkpoint()` / `releaseSince(mark)`, skipping zero-handle empty buckets and enforcing Franklin's 4 empirical HLR normalization rules (`R8` §4.2.2: circle `axis.z = ±1` + `xDirection` angle sign fix, degree-1 collinear B-spline line folding `<= 1e-7 mm`, exact analytic `ellipse` parameters, clean `Z = 0` `(U, V)` bounds, `P-13 = 0`).
   - Re-export `ShapeOverlapMetrics`, `HlrEdgeCategory`, `HlrProjectedCurve2D`, `HlrProjectedEdge`, `HlrProjectionOptions`, and `HlrProjectionResult` from `packages/kernel/src/index.ts`.
   - Add targeted unit tests in `packages/kernel/tests/wave-5-seam-prep.test.ts` proving exact distance, curved-cylinder overlap volume (`<= 1e-5 mm³`), `0` false clashes on planar/cylindrical/spherical tangent contact, HLR circle/arc/line/ellipse/hidden-edge projection accuracy (`<= 1e-4 mm`), and `P-13 = 0` leaks.
2. **Lean Sketch-Spline Subpath Export (`packages/kernel/package.json`):**
   - Add `"./sketch-spline": { "types": "./src/sketch/sketch-spline.ts", "import": "./src/sketch/sketch-spline.ts" }`.
3. **Vite `occt-wasm` Browser Optimization Plugin (`packages/app/vite.config.ts` & `packages/app/vite.perf.config.ts`):**
   - Add `occtWasmBrowserOptimizePlugin()` (`enforce: 'pre'`, `load(id)`) to **both** `plugins` and `worker.plugins` in `vite.config.ts` (and share into `vite.perf.config.ts`), plus `esbuild: { legalComments: 'none' }`:
     - Rewrite `new URL("occt-wasm.js",import.meta.url)` -> `import.meta.url` in `occt-wasm/dist/occt-wasm.js`.
     - Fold `var ENVIRONMENT_IS_NODE=...;` -> `var ENVIRONMENT_IS_NODE=false;` in browser bundles.
     - Stub unused `occt-wasm/dist/{svg,views}.js`.
4. **Full Main-Thread `@sjcad/kernel` Root-Barrel Lock (`packages/app/src/sketch/{sketch-overlay,sketch-snapping,sketch-session}.ts` & `packages/app/tests/m4-studio-and-heatmap.test.ts`):**
   - Migrate runtime imports in `sketch-{overlay,snapping,session}.ts` off `@sjcad/kernel` root barrel onto `@sjcad/kernel/precision` and `@sjcad/kernel/sketch-modify` (`import type` unchanged).
   - Remove the `rel.startsWith('sketch/')` exemption in `packages/app/tests/m4-studio-and-heatmap.test.ts:180`.
5. **Mandatory Seam Prep Exit Gate:**
   - `npm run verify` green (`0` warnings, `0` skipped, `E-01` offline COOP/COEP reload PASS, `E-05` PASS, `boundaries.test.ts` `5/5` PASS, `P-13 = 0`).
   - `node scripts/check-bundle-size.mjs` reports strictly **3** `.js` assets (`index-*.js`, `cad.worker-*.js`, **1×** `occt-wasm-*.js`) totaling **`<= 430,500 B` App JS Brotli `q=11`** (`~70 KB` headroom) and `dist/sw.js < 5,000 B`.
   - Desktop spot check confirms `P-02 <= 800 ms` and `P-07 <= 500 ms` med with zero regression.

---

## 3. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 5 track. Any edit outside a track's assigned allowlist fails pre-merge `@jay` (`jay-verifier`) audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M5.2-MATES`) | `packages/assembly/src/mate-schema.ts` *(new)*<br>`packages/assembly/src/mate-solver.ts` *(new)*<br>`packages/assembly/src/interference.ts` *(new)*<br>`packages/assembly/src/interference-benchmark.ts` *(new)*<br>`packages/assembly/src/assembly-schema.ts` *(additive optional `mates` field + deterministic JSON serialization)*<br>`packages/assembly/src/assembly-dag.ts` *(additive `applySolvedPosesToAssembly`)* | `packages/assembly/tests/m5-2-*.test.ts`<br>`docs/handoffs/sessions/*-wave-5-track-a.md` |
| **Track B** (`M5.3-SHEET-HLR`) | `packages/kernel/src/sheet-metal/**` *(new dir: `sheet-metal-schema.ts`, `bend-math.ts`, `sheet-metal-builder.ts`, `index.ts`)*<br>`packages/kernel/src/machinery/**` *(new dir: `fasteners.ts`, `bearings.ts`, `structural-profiles.ts`, `index.ts`)*<br>`packages/interchange/src/2d/hlr-projection.ts` *(new)*<br>`packages/interchange/src/2d/sheet-metal-export.ts` *(new)*<br>`packages/interchange/src/3d/setup-sheet.ts` *(strictly backward-compatible additive `OR-04` Bridgeport DRO & `OR-03` flask-fit enhancements)*<br>`packages/interchange/src/3d/setup-package.ts` *(new)* | `packages/kernel/tests/m5-3-*.test.ts`<br>`packages/interchange/tests/2d/m5-3-*.test.ts`<br>`packages/interchange/tests/3d/m5-3-*.test.ts`<br>`docs/handoffs/sessions/*-wave-5-track-b.md` |
| **Track C** (`W5-UI`) | `packages/app/src/**` *(includes `packages/app/src/sketch/**`, now locked to lean subpaths)* | `packages/app/tests/**`<br>`packages/app/e2e/w5-ui.spec.ts`<br>`packages/app/handson/scripts/09-w5-assembly-spline-extents.handson.ts`<br>`docs/handson/scripts/09-w5-assembly-spline-extents.md`<br>`docs/handson/goldens/09-w5-assembly-spline-extents/**`<br>`docs/handson/reports/*-wave-5-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-5-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 5)
**NO Wave 5 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- **Shared Package Barrels (Coordinator wires re-exports in `chore/wave-5-close`):** `packages/kernel/src/index.ts`, `packages/assembly/src/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/src/3d/index.ts` *(track tests import directly from new module paths or subpath `index.ts` files)*
- `packages/kernel/package.json`, `packages/kernel/src/{adapter,port,document,features,parameters,surfacing,sketch,topology,datum,precision,quality,bench}/**`, `packages/kernel/scripts/**`, `packages/kernel/tests/{boundaries,bench-perf,bench-group-*,wave-5-seam-prep}.test.ts`
- `packages/assembly/package.json`, `packages/assembly/src/{se3,mate-residuals,mass-properties,bom,assembly-benchmark}.ts`, `packages/assembly/tests/m5-1-*.test.ts`
- `packages/interchange/package.json`, `packages/interchange/src/2d/{clicker-die,clipper2-polygon-kernel,dxf-exporter,dxf-importer,export-2d-ir,hpgl-exporter,kerf-library,knife-kinematics,polygon-kernel,svg-exporter,tiled-export}.ts`, `packages/interchange/src/3d/{cax-if-postprocessor,mesh-watertight,shrink-presets,step-roundtrip,stl-exporter,threemf-exporter,xcaf-assembly,zip-writer}.ts`
- `packages/leather/**`, `packages/horology/**`, `packages/cam/**`
- `packages/app/{package.json,vite.config.ts,vite.perf.config.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/08-*/**` *(all 42 locked desktop baselines must remain byte-identical!)*
- Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/check-bundle-size.mjs` *(`P-18` `500,000 B` JS / `5,000,000 B` WASM limits immutable!)*, `wasm/**`, `.github/**`

> **Disjointness Proof (`∩ = ∅`):**
> - **Set A (`packages/assembly/**`, `*-wave-5-track-a.md`):** Track A exclusively. Tracks B & C touch `0` files in Set A.
> - **Set B (`packages/kernel/src/{sheet-metal,machinery}/**`, `packages/kernel/tests/m5-3-*`, `packages/interchange/src/2d/{hlr-projection,sheet-metal-export}.ts`, `packages/interchange/src/3d/{setup-sheet,setup-package}.ts`, `packages/interchange/tests/{2d,3d}/m5-3-*`, `*-wave-5-track-b.md`):** Track B exclusively. Tracks A & C touch `0` files in Set B.
> - **Set C (`packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/w5-ui.spec.ts`, `packages/app/handson/scripts/09-*`, `docs/handson/{scripts,goldens,reports}/09-*` / `*-wave-5-track-c-*`, `*-wave-5-track-c.md`):** Track C exclusively. Tracks A & B touch `0` files in Set C.
> - **Pairwise Intersections:** `A ∩ B = ∅`, `A ∩ C = ∅`, `B ∩ C = ∅`, and `(A ∪ B ∪ C) ∩ Forbidden = ∅`.

---

## 4. Recommended Merge Order & Post-Wave Close (`chore/wave-5-close`)

0. **Merge 0 — Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`):** 3 additive `BRepKernel` methods (`getMinimumDistance`, `measureOverlapVolume`, `projectShapeHlr`) + `"./sketch-spline"` export + `vite.config.ts`/`vite.perf.config.ts` `occtWasmBrowserOptimizePlugin()` (`<= 430,500 B` App JS, `3` `.js` assets) + `src/sketch/**` lean-subpath migration & removal of `sketch/` guard exemption. Verified green on `main` before Wave 5 builders branch.
1. **Merge 1 — Track A (`feat/wave-5-track-a`, `M5.2-MATES`):** Lands full 19-mate active-set `SE(3)` solver (`A-01`, `A-02`) + 3-stage exact B-Rep interference engine (`A-05`, `P-15`, `P-12`, `P-13 = 0`) + `MG-2` core reducer verification. Headless, `+0 B` JS.
2. **Merge 2 — Track B (`feat/wave-5-track-b`, `M5.3-SHEET-HLR`):** Lands parametric sheet metal (`U-07`, `MG-1`), analytic `libTKHLR.a` 2D multi-view projections (`D-01`), ISO fasteners/bearings/structural profiles, and upgraded Bridgeport DRO / `MachiningSetupPackage` (`OR-04`, `MG-3`). Headless, `+0 B` JS.
3. **Merge 3 — Track C (`feat/wave-5-track-c`, `W5-UI`):** Lands `M5.1` Assembly Tree/BOM/Mass/XCAF UI, `M4.1` 2D Sketch Spline/`G2` UI, `M3.4c` widened Extrude/Sweep PMs, `OR-03`/`OR-04` shop-readiness wiring, `P-18 <= 450,000 B` App JS (`>= 50 KB` margin), and full Layer 2 `01`–`09` PASS (`01`–`08` goldens byte-identical). Merging Track C after Track B ensures Track C's PR CI runs against Track B's upgraded `setup-sheet.ts` automatically!
4. **Merge 4 — Coordinator Wave-5 Close (`chore/wave-5-close`):**
   - Wire Coordinator-only barrel re-exports in:
     - `packages/assembly/src/index.ts` (`mate-schema`, `mate-solver`, `interference`, `interference-benchmark`)
     - `packages/kernel/src/index.ts` (`sheet-metal/index.js`, `machinery/index.js`)
     - `packages/interchange/src/2d/index.ts` (`hlr-projection`, `sheet-metal-export`) & `packages/interchange/src/3d/index.ts` (`setup-package`) & `packages/interchange/src/index.ts`
   - Wire Track A's dynamic **`runM52InterferenceBenchmarks()`** (`packages/assembly/src/interference-benchmark.ts`) into `packages/kernel/scripts/run-benchmarks.mjs` so real desktop **`P-15`** (`ms`) dynamically ingests into `docs/benchmarks/SCORECARD.md` and `compareBenchmarkRegression` (never hardcoded ceilings!), while deterministic `verify` gates **`A-01`**, **`A-02`**, **`A-05`**, **`U-07`**, and **`D-01`** auto-ingest from Vitest leading-ID titles.
   - Run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop Layer 2 `npm run test:handson` (`01`–`09` PASS), verifying **`P-18 <= 450,000 B` JS / `<= 5,000,000 B` WASM**, **`P-07 <= 500 ms` med**, **`P-15 <= 10,000 ms` med**, **`P-12 <= 2.5 GB`**, and **`P-13 = 0`**.
   - Refresh `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md` (marking Milestone 5 `100%` complete -> **`MG-1`, `MG-2` core, `MG-3` unblocked/complete!**), close processed `docs/prompts/INBOX.md` items, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 6 Planning (`M6.1`–`M6.2` Horology & `W6-UI` for `M5.2`/`M5.3` interactive workbench)**.

---

## 5. Launch Plan

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
Start a fresh session from `docs/prompts/NEXT-CHAT.md` (after `chore/wave-5-seam-prep` merges green onto `main`):
- Coordinator sets Swarm title `"Wave 5: M5.2 Mates/Clash, M5.3 Sheet Metal/HLR & W5-UI"`, writes `.system_generated/swarm/plan.json` grouping all 3 build threads + QA certification, and spawns 3 Continental Army builders in isolated worktrees (`workspace: "share"`):
  - `washington-track-a` -> `docs/prompts/waves/wave-5/track-a-m5-2-mates-and-interference.md` (`feat/wave-5-track-a`)
  - `washington-track-b` -> `docs/prompts/waves/wave-5/track-b-m5-3-sheet-metal-hlr-machinery.md` (`feat/wave-5-track-b`)
  - `washington-track-c` -> `docs/prompts/waves/wave-5/track-c-w5-ui-assembly-sketch-spline.md` (`feat/wave-5-track-c`)
- Upon track completion, Coordinator spawns independent `jay-verifier` (`workspace: "inherit"`) to enforce ADR `009`/`011`/`012`/`013`/`015` gates (Layer 1 `npm run verify`, Track C Layer 2 `01`–`09` desktop visual QA, Track A desktop `P-15 <= 10,000 ms` + `P-12` + `P-13 = 0`, Track C `P-18 <= 450,000 B` JS & `0` root-barrel imports, strict Disjoint Ownership `git diff` audit, and Layer 3 GitHub Actions CI), then merges in Section 4 order (`A -> B -> C -> chore/wave-5-close`).

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-5 track-a --base main
npm run wave:worktrees create wave-5 track-b --base main
npm run wave:worktrees create wave-5 track-c --base main
npm run wave:worktrees status
```
