# Wave 6 Manifest — `M6.1` Horology Gears (`M6.1-HOROLOGY-GEARS`), `M6.2` Jewel Bearings & Tolerances (`M6.2-TOLERANCES-JEWELS`), and Workbench UI (`W6-UI`)

- **Wave ID:** `wave-6`
- **Architecture Contract:** [ADR 016](../../../decisions/016-m6-horology-and-wave-6-architecture.md), [R9](../../../research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md), [A2](../../../analysis/A2-wave-6-bundle-reclamation-and-horology-readiness.md), [ADR 007](../../../decisions/007-horology-and-assemblies.md), [ADR 008](../../../decisions/008-manufacturing-and-cam.md), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md), [ADR 014](../../../decisions/014-custom-occt-wasm-and-wave-4-architecture.md), [ADR 015](../../../decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Verified green `main` after Wave 5 close (`1f090cd` / `a9f6e59`), `docs/plan-wave-6` merge, **AND** the mandatory Pre-Wave 6 Seam Prep PR (`chore/wave-6-seam-prep`, Section 2 below) merged green on `main` (`P-18 <= 430,000 B` App JS across strictly `3` `.js` assets, `E-01` offline COOP/COEP PASS, desktop Layer 2 `01`–`09` `46/46 PASS` at `0.0000%` diff, `P-02 <= 800 ms`, `P-07 <= 500 ms`) before Wave 6 builder worktrees branch.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (Founding Fathers roster per `.agents/rules/05-swarm-preference.md`: spawn 3 Continental Army builder workers `washington-track-a`, `washington-track-b`, `washington-track-c` in `workspace: "share"` + independent `jay-verifier` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **UI Isolation Guarantee:** **ONLY Track C (`W6-UI`) touches `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/handson/**`, and `docs/handson/**`.** Tracks A and B are 100% headless (`Layer 2: N/A (kernel-only slice)`), adding **`+0 B`** to `packages/app/dist/assets/` during Wave 6. Track C owns mandatory ADR `009`/`013` Layer 2 hands-on visual verification (`10-w6-mates-sheet-metal-hlr` + full `01`–`10` regression with `01`–`09` goldens byte-identical).
- **Zero Cross-Track Runtime Coupling Guarantee:**
  - **Track A (`M6.1-HOROLOGY-GEARS`)** creates strictly new files under `packages/horology/src/{gears,horology-parts,quality}/**` and `packages/horology/tests/m6-1-*.test.ts`, consuming only Seam Prep's 2 curve-loop port methods + read-only `packages/horology/src/involute-gear.ts` + `@sjcad/kernel` (zero Track B imports!).
  - **Track B (`M6.2-TOLERANCES-JEWELS`)** creates strictly new files under `packages/horology/src/jewels/**` and `packages/horology/tests/m6-2-*.test.ts`, consuming only read-only `packages/horology/src/{iso-286,tolerance-stack,involute-gear}.ts` + Seam Prep's `createPlanarFaceFromCurveLoops` + `@sjcad/kernel` + `@sjcad/assembly` + `@sjcad/interchange` (zero Track A imports!).
  - **Track C (`W6-UI`)** consumes **exclusively already-merged `main` APIs** from Wave 5 (`M5.2` `@sjcad/assembly` 19-mate solver + 3-stage interference; `M5.3` `@sjcad/kernel` sheet metal + `@sjcad/interchange` `hlr-projection`, `sheet-metal-export`, `createManufacturingSetupSheet`) off-thread inside `cad.worker.ts` — zero imports from `@sjcad/horology`! Interactive Horology UI cleanly queues into Wave 7 (`M6.3`) after Tracks A & B merge.

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: | :--- |
| **Track A** | `M6.1-HOROLOGY-GEARS` | `kernel-only` | `feat/wave-6-track-a` | `@sjcad/horology` (`gears`, `horology-parts`, `quality`) | **`H-01 <= 1e-5 mm`** (real 3D OCCT extruded spur & multi-section `loft` helical + internal involute gears across `m = 0.05–10 mm`, `N = 25` Chebyshev-roll `interpolatePoints`), **`H-02`** (pluggable `WatchGearProfileTable`: `NIHS_20_02_CLASSICAL_REFERENCE` tagged `classical-reference` + injectable `NIHSG_20_30`/`AFNOR_NF_S80_525`, `0` licensed tables, `NORTH-STAR.md` untouched), **`H-03`** (`m = 0.05 mm` 60T×10T valid solids, 12-step direct `Common(fuzzy=0)` cycle `0` interference + seeded clash, STEP AP242 vol delta `<= 1e-5 mm³`), **`K-07 <= 1e-5 mm`** (`0.05 mm` gear + planar `2000×1000×2 mm` panel), barrel/arbor/mainplate/bridge builders, **`H-06`** (`< 0.020 mm` VDA 4955 report), **`P-13 = 0`**, `+0 B` JS | `~52–62%` | [track-a-m6-1-horology-gears.md](./track-a-m6-1-horology-gears.md) |
| **Track B** | `M6.2-TOLERANCES-JEWELS` | `kernel-only` | `feat/wave-6-track-b` | `@sjcad/horology` (`jewels`) | **`H-04 <= 1e-9`** (3D vector-projected sensitivity + jewel press-fit/sideshake/endshake stacks), **`H-05`** (`100%` ISO 286 `H7/g6` & `H7/p6` + bearing-housing helper), friction-jewel bearings (`0.010 mm` `reference-default` pending `NIHS 04-04`) + 3D jewel/pocket B-Rep, watch micro-fasteners (`S0.3`–`S2.0` `reference-default` pending `NIHS 06-10` + ISO `M0.6`–`M2`) & asymmetric steady-pin patterns, **closes `MG-2`** (2-stage reducer + `M5.2` mates + `H7/g6`/`H7/p6` + `0` clashes + BOM + AP242 STEP + DRO sheet), **`HG-2`** jewel/arbor/plate subassembly & STEP/setup handoff (`H-07` `DECLARED-GAP`, `0` G-code), **`P-13 = 0`**, `+0 B` JS | `~50–60%` | [track-b-m6-2-tolerances-jewels.md](./track-b-m6-2-tolerances-jewels.md) |
| **Track C** | `W6-UI` | **`UI-touching`** *(sole `packages/app/**` & `docs/handson/**` owner)* | `feat/wave-6-track-c` | `@sjcad/app` (`src`, `tests`, `e2e`, `handson`) | **`P-18 <= 458,000 B` App JS hard cap (lean target `<= 455,000 B`)**, `0` root-barrel/domain imports outside `cad.worker.ts` (all 6 headless packages locked), **`E-01`**, **`E-05`**, **`P-17 = 0`**, **`P-13 = 0`**, **`Q-05`** (`10-w6-mates-sheet-metal-hlr` `PROVED_FAIL` + full `01`–`10` PASS with `01`–`09` byte-identical!), 3-tab hidden-by-default `MachineryPanel` (`Mates & Clash (M5.2)` + `Sheet Metal (M5.3)` `MG-1` 3D+flat DXF/SVG w/ `Test 5` badge + `HLR 2D Drawing (M5.3)` SVG/DXF + lean Bridgeport DRO package) triggered from distinct `.ribbon-group-machinery-overflow` (`left: 1500px`), leaving `assembly-panel.ts` 100% untouched | `~55–63%` *(clean `W6-UI-a`/`W6-UI-b` checkpoint at 70%)* | [track-c-w6-ui-mates-sheet-metal-hlr.md](./track-c-w6-ui-mates-sheet-metal-hlr.md) |

---

## 2. Pre-Wave 6 Seam Prep PR (`chore/wave-6-seam-prep` — Mandatory Coordinator Prerequisite on `main`)

Before spawning Wave 6 builders, `@coordinator` merges one bounded, strictly verified Seam Prep PR onto `main` (zero WASM rebuild, zero behavior regressions):

1. **Two Additive `BRepKernel` & `OcctWasmBRepKernel` Curve-Loop Port Methods (`packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/index.ts`, `packages/kernel/tests/wave-6-seam-prep.test.ts`):**
   - Add and re-export `PlanarCurve2DSegment` (`line | arc | circle | interpolated`).
   - Implement `createClosedWireFromCurves2D(frame, segments, wireHealToleranceMm): ShapeId` and `createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, wireHealToleranceMm): ShapeId` inside `checkpoint()` / `releaseSince(mark)` (`P-13 = 0`).
   - For `'interpolated'` segments, call **`this.#occt.interpolatePoints(pts3, seg.periodic === true)`** — **never** `interpolatePointsWithTangents` (`R9` Probe 3A: avoids `4,084×` tangent-scaling overshoot!).
   - Validate `this.#occt.isValid(result)` (and `getSurfaceArea(face) > 0` for faces) before protecting the single returned handle.
   - Add `packages/kernel/tests/wave-6-seam-prep.test.ts` verifying `m = 0.05 mm` gear-tooth loop face + bore hole extrusion, `createClosedWireFromCurves2D` -> `loftWiresShape`, `isValidShape === true`, `maxTol <= 1e-4 mm`, and `P-13 = 0`.
2. **Hamilton's Tier-1 `P-18` Structural Bundle Reclamation (`-20,827 B` Brotli `q=11`, Zero Viewport Code Edits):**
   - Create `packages/app/three-browser-vite-plugin.ts` (`enforce: 'pre'`, `load(id)` on `three/build/three.module.js`) implementing `A2` §2.2 Levers **`1D`** (blank 13 unused `ShaderLib` templates + 47 unused `ShaderChunk` GLSL vars, keeping `basic`/`physical`/`standard`/`linedashed`/`points` 100% intact) and **`1E`** (stub `WebXRManager`/Controller/DepthSensing, `PMREMGenerator`, `WebGLShadowMap`, `WebGLMorphtargets`, `WebGLCubeUVMaps` with build-time exact-match assertions). Wire into `plugins` of both `packages/app/vite.config.ts` and `packages/app/vite.perf.config.ts`, and register `three-browser-vite-plugin.ts` in **`packages/app/tsconfig.json:7`**, **`packages/app/tsconfig.perf.json:8`**, and **`eslint.config.mjs:69-71` & `119`** (matching `occt-wasm-vite-plugin.ts`).
   - Extend `packages/app/occt-wasm-vite-plugin.ts` (`worker.plugins`) with `A2` §2.2 Levers **`3B`** (stub unused `clipper2-ts/dist/{RectClip,Minkowski}.js`, `-2,926 B`) and **`4A`** (explicit denylist pruning of proven-unused non-CAD `OcctKernel` TS methods in `occt-wasm/dist/index.js` strictly in Vite browser builds; never pruning any method called by `occt-wasm-kernel.ts` or Seam Prep, `-2,319 B`).
3. **Full 6-Package Single-Side Worker Guard Hardening (`packages/app/tests/m4-studio-and-heatmap.test.ts`):**
   - Update both `staticImportRe` and `dynamicImportRe` (`lines 148–151`) from `leather|interchange|assembly` to **`leather|interchange|assembly|horology|cam`**.
4. **Acyclic `@sjcad/horology` Workspace Dependencies (`packages/horology/package.json` & `package-lock.json`):**
   - Add `"@sjcad/assembly": "*"` and `"@sjcad/interchange": "*"` alongside `"@sjcad/kernel": "*"` in `packages/horology/package.json` `dependencies` and run **`npm install --package-lock-only`** to sync `package-lock.json` (mandatory so `.github/workflows/ci.yml` `npm ci` passes without lockfile drift; 100% acyclic DAG; `boundaries.test.ts` `5/5 PASS`).
5. **Mandatory Pre-Wave 6 Seam Prep Exit Gate:**
   - `npm run verify` green (`0` errors, `0` warnings, `0` skipped, `E-01` offline COOP/COEP PASS, `E-05` PASS, `boundaries.test.ts` `5/5`, `P-13 = 0`).
   - `node scripts/check-bundle-size.mjs` reports strictly **3** `.js` assets (`index-*.js`, `cad.worker-*.js`, `occt-wasm-*.js`) totaling **`<= 430,000 B` App JS Brotli `q=11`** (`>= 70.0 KB` headroom), `dist/sw.js < 5,000 B`.
   - Desktop Layer 2 `npm run test:handson` passes **`46/46 PASS` across `01`–`09` at `0.0000%` pixel diff** (empirically certifying `three-browser-vite-plugin.ts` causes zero visual/WebGL regressions).
   - Desktop spot check confirms `P-02 <= 800 ms`, `P-07 <= 500 ms` med, and `bench:browser` PASS.

---

## 3. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 6 track. Any edit outside a track's assigned allowlist fails pre-merge `@jay` (`jay-verifier`) audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M6.1-HOROLOGY-GEARS`) | `packages/horology/src/gears/watch-gear-profiles.ts` *(new)*<br>`packages/horology/src/gears/watch-gear-builder.ts` *(new)*<br>`packages/horology/src/gears/involute-gear-builder.ts` *(new)*<br>`packages/horology/src/horology-parts/movement-parts.ts` *(new)*<br>`packages/horology/src/quality/vda4955-report.ts` *(new)* | `packages/horology/tests/m6-1-*.test.ts`<br>`docs/handoffs/sessions/*-wave-6-track-a.md` |
| **Track B** (`M6.2-TOLERANCES-JEWELS`) | `packages/horology/src/jewels/jewel-bearings.ts` *(new)*<br>`packages/horology/src/jewels/micro-fasteners.ts` *(new)*<br>`packages/horology/src/jewels/horology-assembly-fits.ts` *(new)* | `packages/horology/tests/m6-2-*.test.ts`<br>`docs/handoffs/sessions/*-wave-6-track-b.md` |
| **Track C** (`W6-UI`) | `packages/app/src/**` *(new `ui/panel-helpers.ts` & 3-tab `ui/machinery-panel.ts`; updates to `ui/ribbon.ts`, `worker/{protocol,cad.worker,cad-client}.ts`, `main.ts`, `styles.css`; leave `ui/assembly-panel.ts` 100% untouched!)* | `packages/app/tests/**` *(new `w6-ui.test.ts`; never weaken `m4-studio-and-heatmap.test.ts`!)*<br>`packages/app/e2e/w6-ui.spec.ts`<br>`packages/app/handson/scripts/10-w6-mates-sheet-metal-hlr.handson.ts`<br>`docs/handson/scripts/10-w6-mates-sheet-metal-hlr.md`<br>`docs/handson/goldens/10-w6-mates-sheet-metal-hlr/**`<br>`docs/handson/reports/*-wave-6-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-6-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 6)
**NO Wave 6 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- **Shared Package Barrel & Existing Wave 1 `@sjcad/horology` Files:** `packages/horology/src/index.ts` *(Coordinator wires re-exports in `chore/wave-6-close`; track tests import directly from new module paths)*, `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/package.json`, `packages/horology/tsconfig*.json`, `packages/horology/vitest.config.ts`, `packages/horology/tests/{involute-gear,iso-286,tolerance-stack,smoke}.test.ts`
- `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/cam/**`
- `packages/app/{package.json,tsconfig*.json,vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,three-browser-vite-plugin.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/09-*/**` *(all 46 locked desktop baselines must remain 100% byte-identical!)*
- Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/check-bundle-size.mjs` *(`P-18` `500,000 B` JS / `5,000,000 B` WASM limits immutable!)*, `wasm/**`, `.github/**`

> **Disjointness Proof (`∩ = ∅`):**
> - **Set A (`packages/horology/src/{gears,horology-parts,quality}/**`, `packages/horology/tests/m6-1-*`, `*-wave-6-track-a.md`):** Track A exclusively. Tracks B & C touch `0` files in Set A.
> - **Set B (`packages/horology/src/jewels/**`, `packages/horology/tests/m6-2-*`, `*-wave-6-track-b.md`):** Track B exclusively. Tracks A & C touch `0` files in Set B.
> - **Set C (`packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/w6-ui.spec.ts`, `packages/app/handson/scripts/10-*`, `docs/handson/{scripts,goldens,reports}/10-*` / `*-wave-6-track-c-*`, `*-wave-6-track-c.md`):** Track C exclusively. Tracks A & B touch `0` files in Set C.
> - **Pairwise Intersections:** `A ∩ B = ∅`, `A ∩ C = ∅`, `B ∩ C = ∅`, and `(A ∪ B ∪ C) ∩ Forbidden = ∅`.

---

## 4. Recommended Merge Order & Post-Wave Close (`chore/wave-6-close`)

0. **Merge 0 — Pre-Wave 6 Seam Prep (`chore/wave-6-seam-prep`):** 2 additive `BRepKernel` curve-loop methods (`createClosedWireFromCurves2D`, `createPlanarFaceFromCurveLoops` + `PlanarCurve2DSegment`) + Tier-1 `P-18` reclamation (`three-browser-vite-plugin.ts` `1D+1E` registered in `packages/app/tsconfig*.json` & `eslint.config.mjs` + `occt-wasm-vite-plugin.ts` `3B+4A`, `<= 430,000 B` App JS, `3` `.js` assets, `46/46` Layer 2 `0.0000%` diff) + `horology|cam` Single-Side Worker Guard + `@sjcad/horology` acyclic `@sjcad/assembly`/`@sjcad/interchange` dependencies synced in `package-lock.json`. Verified green on `main` before Wave 6 builders branch.
1. **Merge 1 — Track A (`feat/wave-6-track-a`, `M6.1-HOROLOGY-GEARS`):** Lands 3D B-Rep `H-01`, pluggable `H-02`, `H-03` (`m = 0.05 mm` 60T×10T pair + 12-step direct `Common(fuzzy=0)` + STEP AP242 round-trip), `K-07` mixed-scale, barrel/arbor/mainplate/bridge builders, and `H-06` VDA 4955 `< 0.020 mm` export warning report. Headless, `+0 B` JS.
2. **Merge 2 — Track B (`feat/wave-6-track-b`, `M6.2-TOLERANCES-JEWELS`):** Lands friction-jewel press-fit/sideshake/endshake + 3D jewel/pocket B-Rep, watch micro-fasteners (`S0.3`–`S2.0` + `M0.6`–`M2`) & steady-pin patterns, 3D tolerance projection, complete **`MG-2`** two-stage gear reducer, and **`HG-2`** jewel/arbor/plate subassembly + STEP/setup handoff. Headless, `+0 B` JS.
3. **Merge 3 — Track C (`feat/wave-6-track-c`, `W6-UI`):** Lands 3-tab hidden-by-default `MachineryPanel` (`Mates & Clash (M5.2)` + `Sheet Metal (M5.3)` `MG-1` 3D+flat DXF/SVG + `HLR 2D Drawing (M5.3)` SVG/DXF + lean Bridgeport DRO setup package, triggered from `.ribbon-group-machinery-overflow` `left: 1500px`, leaving `assembly-panel.ts` 100% untouched), `P-18 <= 458,000 B` (lean target `<= 455,000 B`), `P-17 = 0`, `P-13 = 0`, and full Layer 2 `01`–`10` PASS (`01`–`09` goldens byte-identical).
4. **Merge 4 — Coordinator Wave-6 Close (`chore/wave-6-close`):**
   - Wire Coordinator-only barrel re-exports in `packages/horology/src/index.ts` (`gears/*`, `horology-parts/*`, `quality/*`, `jewels/*`).
   - Add combined **`packages/horology/tests/wave-6-hg2-integration.test.ts`** composing Track A's `m = 0.05 mm` 60T×10T epicycloidal/ogival watch gear pair + arbors + mainplate/bridge + `H-06` VDA 4955 report WITH Track B's friction-jewel bearings, press-fit/sideshake/endshake stacks, `S`-series micro-fasteners/steady pins, `@sjcad/assembly`, and `@sjcad/interchange` AP242 STEP + horology setup sheet — closing **`HG-2`** end-to-end!
   - Verify `packages/kernel/scripts/run-benchmarks.mjs` cleanly ingests all deterministic Wave 6 leading-ID metrics (**`K-07`**, upgraded 3D B-Rep **`H-01`**, **`H-02`**, **`H-03`**, **`H-04`**, **`H-05`**, **`H-06`** — raising scorecard from `83 -> 87/112` measured!) and update `HIGHLIGHTED_SUMMARY_METRICS` with `K-07`, `H-01`, `H-02`, `H-03`, `H-04`, `H-05`, `H-06`.
   - Run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop Layer 2 `npm run test:handson` (`01`–`10` PASS), verifying **`P-18 <= 458,000 B` JS (`<= 455,000 B` target) / `<= 5,000,000 B` WASM**, **`P-07 <= 500 ms` med**, **`P-15 <= 10,000 ms` med**, **`P-12 <= 2.5 GB`**, and **`P-13 = 0`**.
   - Refresh `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md` (marking `M6.1` & `M6.2` complete -> **`MG-2` & `HG-2` COMPLETE!**), close processed `docs/prompts/INBOX.md` items, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 7 Planning (`M6.3` Movement Kinematics `A-08`/`HG-3` + Horology Workbench UI & `M7.1` CAM prep)**.

---

## 5. Launch Plan

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
Start a fresh session from `docs/prompts/NEXT-CHAT.md` (after `chore/wave-6-seam-prep` merges green onto `main`):
- Coordinator sets Swarm title `"Wave 6: M6.1 Horology Gears, M6.2 Jewels/Tolerances & W6-UI"`, writes `.system_generated/swarm/plan.json` grouping all 3 build threads + QA certification, and spawns 3 Continental Army builders in isolated worktrees (`workspace: "share"`):
  - `washington-track-a` -> `docs/prompts/waves/wave-6/track-a-m6-1-horology-gears.md` (`feat/wave-6-track-a`)
  - `washington-track-b` -> `docs/prompts/waves/wave-6/track-b-m6-2-tolerances-jewels.md` (`feat/wave-6-track-b`)
  - `washington-track-c` -> `docs/prompts/waves/wave-6/track-c-w6-ui-mates-sheet-metal-hlr.md` (`feat/wave-6-track-c`)
- Upon track completion, Coordinator spawns independent `jay-verifier` (`workspace: "inherit"`) to enforce ADR `009`/`011`/`012`/`013`/`016` gates (Layer 1 `npm run verify`, Track C Layer 2 `01`–`10` desktop visual QA with `01`–`09` byte-identical, `P-18 <= 458,000 B` JS & `+0 B` on Tracks A/B, 6-package Single-Side Worker Guard, zero licensed NIHS/ISO/AFNOR tables, strict Disjoint Ownership `git diff` audit, and Layer 3 GitHub Actions CI `< 10m` `coverage`), then merges in Section 4 order (`A -> B -> C -> chore/wave-6-close`).

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-6 track-a --base main
npm run wave:worktrees create wave-6 track-b --base main
npm run wave:worktrees create wave-6 track-c --base main
npm run wave:worktrees status
```
