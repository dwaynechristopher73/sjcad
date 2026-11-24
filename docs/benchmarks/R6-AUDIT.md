# R6 Competitive Benchmarks & Parity Targets — Codebase Audit

- **Audited Commit (`main`):** `94209cb` (includes merged PR #6 `M3.1c-1` `ac037be` and PR #7 `docs/r6-competitive-benchmarks`)
- **Audit Date:** 2026-11-23
- **Audited By:** Coordinator + Read-Only Swarm Auditors (`audit-kernel`, `audit-app-gaps`)
- **Source Spec:** [R6-competitive-benchmarks-and-parity-targets.md](../research/R6-competitive-benchmarks-and-parity-targets.md)
- **Codebase Rule:** Where real code on `main` disagrees with R6, the code is authoritative. Targets only move tighter (ratchet rule).

---

## 1. Executive Audit Summary

| Audit Class | Metric Count | Percentage | Notes |
| :--- | :---: | :---: | :--- |
| `already-measured` | **3** | 2.8% | `S-01`, `P-13`, `E-05` (with ratchet on `S-01` machining & arena-leak hardening note on `P-13`) |
| `measurable-now` | **30** | 28.0% | `K-01`–`K-06`, `K-09`–`K-11`, `S-04`, `S-05`, `S-08`, `F-03`–`F-08`, `P-01`, `P-03`–`P-09`, `P-11`, `P-16`, `P-17`, `E-02` (several partially tested today; `K-02` ratcheted) |
| `R6-wrong` | **11** | 10.3% | `K-07`, `K-08`, `F-01`, `U-02`, `A-03`, `X-01`, `X-02`, `P-02`, `P-10`, `P-18`, `E-01` (stale/incorrect capability, slot, or feasibility claims — each paired with actual status below) |
| `blocked-by-milestone` | **63** | 58.9% | Includes 6 unscheduled `DECLARED-GAP` items (`A-09`, `H-07`, `X-12`, `C-11`, `D-02`, plus `A-04`/`X-04`/`S-06` tied to milestones) |
| **Unchecked** | **0** | 0.0% | All **107 / 107** metrics and **11 / 11** gaps verified directly against `packages/` and `node_modules/occt-wasm/` |

### Pre-Verified Technical Spikes & Empirical Probes (Completed During Audit)
1. **Vitest `bench` Mode (`vitest@3.2.7`):** Installed `packages/kernel` uses `vitest@3.2.7` with `tinybench@2.9.0`. `./node_modules/.bin/vitest bench` runs cleanly and supports `--outputJson` / `--compare`.
2. **`K-04` Shape Tolerance Read-Back (`occt-wasm@5.18.1`):** `OcctKernel` / `OcctRawKernel` expose **no** `BRep_Tool::Tolerance` binding. **Empirical probe confirmed:** `occt.toBREP(handle)` emits exact OCCT ASCII `TShapes` vertex (`Ve`), edge (`Ed`), and face (`Fa`) tolerances (e.g., `1e-07`), parseable inside `OcctWasmBRepKernel` without forking `occt-wasm`.
3. **`K-08` STEP Byte Determinism (Fails Today):** Empirical probe of two `occt.exportStep(box, { schema: 'AP242' })` calls 1.1 s apart differs on 2 lines: `FILE_NAME(...,'<ISO-timestamp>',...)` and `#7 = PRODUCT('Open CASCADE STEP translator 8.0 <monotonic-counter>',...)`. `occt-wasm-kernel.ts:3477-3487` returns raw STEP text un-canonicalized.
4. **`X-02` CAx-IF Validation Properties (`occt-wasm@5.18.1`):** Empirical probe confirmed neither `occt.exportStep` nor `XCAFDocument.exportSTEP` emits CAx-IF geometric validation properties (only `UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),...)`), and `occt-wasm@5.18.1` exposes neither `SetPropsMode` nor `XCAFDoc_DimTolTool`.
5. **`P-13` Handle Leak Counter Catch:** `OcctWasmBRepKernel.getActiveShapeCount()` (`packages/kernel/src/adapter/occt-wasm-kernel.ts:3499`) returns `this.#handles.size` (JS map size), **not** `this.#occt.shapeCount` (WASM arena count). Internal leaked OCCT handles not registered in `#handles` would escape detection unless cross-checked against `this.#occt.shapeCount`.
6. **`P-18` Exact Bundle Sizes on `main` (`packages/app/dist/assets/`):**
   - App JS total (`index-*.js` 730,969 B + `cad.worker-*.js` 228,252 B + `occt-wasm-*.js` 66,512 B = 1,025,733 B raw): **`227,935 B` (`0.228 MB`)** at Brotli `q=11` — **PASSES `<= 0.5 MB`** (`0.233 MB` with CSS).
   - Kernel WASM (`occt-wasm-*.wasm`, `21,378,844 B` raw / `20.388 MiB`):
     - Brotli `q=4`: `6,140,122 B` (`6.140 MB`) — **FAILS `<= 5 MB`**
     - Brotli `q=6`: `5,576,570 B` (`5.577 MB`) — **FAILS `<= 5 MB`**
     - Brotli `q=9`: `5,362,010 B` (`5.362 MB`) — **FAILS `<= 5 MB`**
     - Brotli `q=11` (Node `zlib` default window / CLI `brotli -q 11`): **`4,738,664 B` (`4.739 MB`) / `4,591,611 B` (`4.592 MB`)** — **PASSES `<= 5 MB`** (`261–408 KB` headroom).
   - Pipeline order catch: `package.json` runs `test:unit` *before* `npm run build`, so `P-18` must run post-`build` in `npm run verify`.
7. **`BRepKernel` Port Boundary (`packages/kernel/tests/boundaries.test.ts:39-54`):** Imports of `occt-wasm` are forbidden everywhere under `packages/kernel/src/` except `adapter/occt-wasm-kernel.ts`. `occt-wasm@5.18.1` already ships `makeCone`, `makeTorus`, `getCenterOfMass`, `getInertia`, `importStep`, `toBREP`, `exportStl`, `importStl`, `XCAFDocument` (`xcafExportSTEPWithOptions`/`xcafImportSTEP`/`exportGLTF`), `draftWithHistory`, `threadGroove`, `SweepMode.Auxiliary`, `split`, `scale`, `offsetWithHistory`, and `shapeCount` — none of which are yet exposed on `BRepKernel`.

### Ratchet Rule Tightening Applied
| Metric | R6 Target | Stricter Existing Test on `main` | Target After Audit |
| :--- | :--- | :--- | :--- |
| `K-02` (elementary solids) | `<= 1e-8` planar, `<= 1e-7` curved | `box-kernel.test.ts:98,137,165,225` (`|V-exp| < 1e-6` -> rel `4.2e-11` box, `1.1e-10` cyl, `2.4e-10` sphere) | `<= 1e-10` planar, `<= 1e-9` curved (elementary at `>= 50 mm`); `<= 1e-8 / 1e-7` across full `0.05–5,000 mm` & cone/torus sweep (never looser than `box-kernel.test.ts`) |
| `S-01` (`machining`) | `<= 1e-6 / 1e-5 / 1e-4 mm` | `sketch-solver.test.ts:266` asserts `res.maxResidual <= 1e-6` on `machining` profile | `<= 1e-6 / 1e-6 / 1e-4 mm` (`PRECISION_PROFILES.machining.solverToleranceMm` unchanged at `1e-5 mm`) |

---

## 2. Complete Metric-by-Metric Audit (All 107 Metrics)

### Group K — Kernel Precision & Geometric Accuracy (11 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `K-01` | `measurable-now` | Extrude, cut, fillet, `exportStep` exist in `DocumentSession`; needs `importStep` exposed on `BRepKernel` (already in `occt-wasm@5.18.1`) for STEP round-trip at `1e-3 / 1e-2 / 5e-2 mm` step scale. | `1e-3 / 1e-2 / 5e-2 mm` survives; dim error `<= 1e-5 / 1e-4 / 1e-3 mm` (pending Q1) |
| `K-02` | `measurable-now` | Partially `already-measured` in `box-kernel.test.ts:98,137,165,225` (`|V-exp| < 1e-6`, rel `4.2e-11`–`2.4e-10`) & `document-session.test.ts:37,55,72,100`. Missing on `BRepKernel`: `createCone`, `createTorus`, `getCenterOfMass` (all exist in `occt-wasm`), area checks, `0.05/50/5000 mm` sweep. | **Ratcheted:** `<= 1e-10` planar / `<= 1e-9` curved on elementary `>= 50 mm`; `<= 1e-8` planar / `<= 1e-7` curved across full `0.05–5,000 mm` & cone/torus sweep |
| `K-03` | `measurable-now` | All ops exist (extrude, cut, linear/circular pattern, fillet). Existing multi-op tests cover 3–5 ops (`solid-dressing.test.ts`, `datums-and-patterns.test.ts`). Needs 20-op closed-form fixture in `IB1`. | Vol rel `<= 1e-7`; dims `<= 1e-5 / 1e-4 / 1e-3 mm` (pending Q1) |
| `K-04` | `measurable-now` | **Spike resolved:** no `BRep_Tool::Tolerance` binding in `occt-wasm`, but `occt.toBREP(handle)` emits exact `Ve`/`Ed`/`Fa` tolerances. Wrap `getShapeMaxTolerances(shapeId)` on `BRepKernel` in `IB1`. | `<= 1e-5 / 1e-4 / 1e-3 mm` (pending Q1 & AD-2) |
| `K-05` | `measurable-now` | Partial in `datums-and-patterns.test.ts:280-299` (`datumAxis` `vecDist < 1e-9`), `:368` (`cylinderFaceAxis` `toBeCloseTo(1, 6)`), `:775-824` (6-instance pattern). Needs 360-instance closure `<= 1e-11 rad` in `IB1`. | Unchanged (`<= 1e-11 rad`) |
| `K-06` | `measurable-now` | All ops exist; no `0 / 1 m / 10 m` translated repeat of `K-03` yet. Executable in `IB1`. | Unchanged (`MUST-MATCH` to `10 m`; `DECLARED-GAP` beyond) |
| `K-07` | `R6-wrong` | **Wrong slot (`M5.2`):** requires `m = 0.05 mm` gear (not built until `M6.1`) AND exact interference (`M5.2`). Actually `blocked-by-milestone` (`M6.1`). | Unchanged; move owner milestone to `M6.1` |
| `K-08` | `R6-wrong` | **2 defects:** (1) SVG/DXF do not exist until `M3.2` (cannot run in `IB1`); (2) raw `exportStep` is **non-deterministic today** (`FILE_NAME` timestamp + `PRODUCT` monotonic counter). STEP portion is `measurable-now` in `IB1` once canonicalized (pending AD-1); SVG/DXF moves to `M3.2`. | Split: STEP 100% identical in `IB1` (after canonicalization); SVG/DXF 100% identical in `M3.2` |
| `K-09` | `measurable-now` | Partial in `precision-profile.test.ts:121-150` (triangle count monotonicity) and `box-kernel.test.ts:147-180` (mesh vol `< 0.5%`). Needs `createTorus` on `BRepKernel` + max chord-error check on sphere, torus, smooth-loft B-spline face in `IB1`. | Unchanged (`<=` profile `linearDeflectionMm`) |
| `K-10` | `measurable-now` | `occt-wasm@5.18.1` already provides adaptive `getCenterOfMass` & `getInertia`, not yet exposed on `BRepKernel` (`m3-1-spike.test.ts:161` called raw `occt.getCenterOfMass`). Wrap on `BRepKernel` in `IB1`. | Unchanged (`<= 1e-6`, ratchet toward `1e-8`) |
| `K-11` | `measurable-now` | `isValidShape` exists (`brep-kernel.ts:356`) and is checked in `sketch-brep.test.ts:44,92,177,178` & `m3-1-spike.test.ts:44,66,85,102,125`, but not yet asserted across all 14 solid `FeatureKind`s. Executable in `IB1`. | Unchanged (`100%`) |

### Group S — Sketcher (8 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `S-01` | `already-measured` | `sketch-solver.test.ts:169,195,229,366,415,476,514,566` (`<= 1e-6` horology), `:623` (`<= 1e-4` leather), **`:266` (`<= 1e-6` on `machining` — 10× stricter than R6 `1e-5`)**; `sketch-jacobian.test.ts:55,271-305` (`< 1e-7`). Tag all 3 profiles under `S-01` in `IB1`. | **Ratcheted:** `<= 1e-6 / 1e-6 / 1e-4 mm` (`PRECISION_PROFILES.machining.solverToleranceMm` stays `1e-5 mm`) |
| `S-02` | `blocked-by-milestone` | Exactly 18 constraints exist (`sketch-schema.ts:152-253`); `symmetric`, `collinear` (`G-01` / `M3.4`) and `G2` (`M4.1`) are absent. | Unchanged (split owner: `M3.4` for symmetric/collinear; `M4.1` for G2) |
| `S-03` | `blocked-by-milestone` | Only 4 entity kinds (`point`, `line`, `circle`, `arc`) + `createRectangleSketchPrimitives` (`sketch-schema.ts:138-142`); 7 UI tools (`sketch-session.ts:25`). All 10 listed tools/entities absent (`G-01` / `M3.4`; splines `M4.1`). | Unchanged |
| `S-04` | `measurable-now` | Partial in `sketch-solver.test.ts:209-255,570-582` (2 redundant + 1 conflict fault). Scale to 30 seeded faults in `IB1`. | Unchanged (`100%` exact IDs) |
| `S-05` | `measurable-now` | Partial timing in `sketch-solver.test.ts:359-368` (~29 vars `< 10 ms`). Note dense Jacobi SVD in `dogleg-solver.ts` (`O(mn²)`) may stress `<= 16 ms` at 400 coupled vars; measure empirically in `IB1`. | Unchanged (`<= 4 ms` at 150; `<= 16 ms` at 400) |
| `S-06` | `blocked-by-milestone` | `DECLARED-GAP` until optional `planegcs` sparse adapter (`M4+`, ADR 005). | Unchanged (`DECLARED-GAP`) |
| `S-07` | `blocked-by-milestone` | Partial drag branch-stability tests exist (`sketch-solver.test.ts:386-489`, 0 flips), but 200-sketch Gallery corpus requires `INFRA-BENCH-2` download + license spike. | Unchanged |
| `S-08` | `measurable-now` | Partial `already-measured` at exact target `<= 1e-9 mm²` (`sketch-profiles.test.ts:13-164`, 5 cases; `sketch-brep.test.ts:87`). Scale to 100 nested/intersecting sketches in `IB1`. | Unchanged (`100%` regions; area `<= 1e-9 mm²`) |

### Group F — Features & Robustness (10 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `F-01` | `R6-wrong` | R6 §2.2 capability table has 4 factual errors/staleness issues vs `main`: (1) Extrude/Revolve UI shipped in `M2.3b`, not `M3.1c`; (2) Fillet/Chamfer/Shell/Boolean UI + 3D picking shipped in `M3.1c-1`; (3) Sweep already supports `fixed`/`frenet`/`fixedUp`/`parallel` + `linear`/`sCurve` laws (`brep-kernel.ts:212-249`), not `Fixed` only; (4) Timeline Suppress, Rollback, and Reorder are ALL missing (omitted from `G-01`–`G-11`). Checklist itself is `blocked-by-milestone` per gaps. | Unchanged (`100%` of `MUST-MATCH` rows, including new `G-12` if approved) |
| `F-02` | `blocked-by-milestone` | Blocked by `INFRA-BENCH-2` (Gallery dataset license check & downloader, `importStep` on `BRepKernel`, replay driver, and filtering out unsupported sketch entities until `G-01`). | Unchanged |
| `F-03` | `measurable-now` | Partial tests in `solid-dressing.test.ts:50-285` and `datums-and-patterns.test.ts:148-177` (structured `FAULTY_EDGES` + rollback verified). Full 40-case torture corpus slotted in `INFRA-BENCH-2`. | Unchanged |
| `F-04` | `measurable-now` | Partial tests in `solid-dressing.test.ts:403-482`, `sketch-brep.test.ts:269-433,614-672`, `topology-naming.test.ts:312-371`. Full 500-pair corpus slotted in `INFRA-BENCH-2`. | Unchanged |
| `F-05` | `measurable-now` | Partial tests in `solid-dressing.test.ts:287-401,716-784` (including silent-noop `INVALID_SOLID_OPERATION` rejection). Note standalone solid `offset` is not yet on `BRepKernel` (exists in `occt-wasm`). Full 30-case corpus slotted in `INFRA-BENCH-2`. | Unchanged |
| `F-06` | `measurable-now` | Partial in `topology-naming.test.ts:131-310,373-461` (upstream edits rebind or throw `MISSING_TOPOLOGY_REF`). Scale to 100 scripted upstream edits in `IB1`. | Unchanged (`0` silent wrong-face rebinds) |
| `F-07` | `measurable-now` | Partial deterministic undo/redo assertions across 6 test files (`document-session.test.ts:126-178`, etc.). Scale to 1,000 random command sequences + state hash in `IB1`. | Unchanged (`100%` equal hashes) |
| `F-08` | `measurable-now` | Caching exists in `DocumentSession`, but no incremental-vs-fresh-rebuild hash test yet. Executable in `IB1`. | Unchanged (`100%` equal hashes) |
| `F-09` | `blocked-by-milestone` | Zero user parameter / equation evaluator in `packages/kernel/` or `packages/app/` (`G-02`). | Unchanged |
| `F-10` | `blocked-by-milestone` | Basic loft/sweep exist (`loft-and-sweep.test.ts:42-665` at `1e-2`..`5e-2 mm³`), but guide curves (`SweepMode.Auxiliary` exists in `occt-wasm@5.18.1`, unwrapped) and twist are absent (`G-03`). | Unchanged |

### Group U — Surfacing & Flattening (7 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `U-01` | `blocked-by-milestone` | Zero NURBS/freeform surfacing modules in `packages/` (`M4.1`). | Unchanged |
| `U-02` | `R6-wrong` | Internal R6 mismatch: §4.2 requires all 5 analysis tools (zebra, curvature, comb, draft, deviation) in `M4.1`, whereas §2.2, `MASTER-ROADMAP.md`, and ADR 006 only schedule zebra + curvature in `M4.1`. Also `blocked-by-milestone` (`M4.1`). | Keep all 5 in `M4.1` (expand `M4.1` scope explicitly in `MASTER-ROADMAP.md`) |
| `U-03` | `blocked-by-milestone` | Zero surface unrolling modules (`M4.2`). | Unchanged |
| `U-04` | `blocked-by-milestone` | Zero double-curved flattening modules (`M4.2`). | Unchanged |
| `U-05` | `blocked-by-milestone` | Zero material bias presets (`M4.2`). | Unchanged |
| `U-06` | `blocked-by-milestone` | Zero `SquishBack` curve round-trip (`M4.2`). | Unchanged |
| `U-07` | `blocked-by-milestone` | Zero sheet-metal bend-allowance/flat-pattern modules (`M5.3`). | Unchanged |

### Group L — Leathercraft (5 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `L-01` | `blocked-by-milestone` | Zero stitch-line generator (`M4.3`). | Unchanged |
| `L-02` | `blocked-by-milestone` | Zero seam-allowance offset (`M4.3`, `clipper2-ts` in `M3.2`). | Unchanged |
| `L-03` | `blocked-by-milestone` | Zero 2D nesting engine (`M4.3`). | Unchanged |
| `L-04` | `blocked-by-milestone` | Zero hide defect/grain nesting (`M4.3`). | Unchanged |
| `L-05` | `blocked-by-milestone` | Zero gusset builder (`M4.3`). | Unchanged |

### Group A — Assemblies (9 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `A-01` | `blocked-by-milestone` | Zero assembly mate engine (`M5.2` + `G-07`). | Unchanged |
| `A-02` | `blocked-by-milestone` | Zero 3D `SE(3)` mate solver (`M5.2`). | Unchanged |
| `A-03` | `R6-wrong` | `packages/app/src/viewport/viewport.ts` creates one `THREE.Mesh` + `THREE.EdgesGeometry` per `FeatureNode` with zero `THREE.InstancedMesh` or assembly instance graph. `IB3` can only run a synthetic 500-mesh viewport proxy; real instanced assembly FPS is `blocked-by-milestone` (`M5.1`). | Unchanged (`>= 30 FPS` desktop; synthetic proxy in `IB3`, real gate in `M5.1`) |
| `A-04` | `blocked-by-milestone` | `DECLARED-GAP` (wasm32 4 GB cap); report-only once `M5.1` assembly exists. | Unchanged (`DECLARED-GAP`) |
| `A-05` | `blocked-by-milestone` | Zero assembly interference checker (`M5.2`). | Unchanged |
| `A-06` | `blocked-by-milestone` | Zero parallel-axis assembly mass rollup (`M5.1`). | Unchanged |
| `A-07` | `blocked-by-milestone` | Zero assembly BOM or XCAF STEP hierarchy wrapper (`M5.1`; `XCAFDocument` exists unwrapped in `occt-wasm`). | Unchanged |
| `A-08` | `blocked-by-milestone` | Zero kinematic sweep / gear-train / cam driver (`M6.3`). | Unchanged |
| `A-09` | `blocked-by-milestone` | `DECLARED-GAP` — dynamics (forces, contact, friction) not in `NORTH-STAR.md` (no milestone). | Unchanged (`DECLARED-GAP`) |

### Group H — Horology (7 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `H-01` | `blocked-by-milestone` | Zero involute gear generator (`M6.1`). | Unchanged |
| `H-02` | `blocked-by-milestone` | Zero NIHS 20-02 watch wheel/pinion generator (`M6.1`). | Unchanged |
| `H-03` | `blocked-by-milestone` | Zero `m = 0.05 mm` gear pair generator (`M6.1`). | Unchanged |
| `H-04` | `blocked-by-milestone` | Zero tolerance-stack engine (`M6.2`). | Unchanged |
| `H-05` | `blocked-by-milestone` | Zero ISO 286 limits/fits tables (`M6.2`). | Unchanged |
| `H-06` | `blocked-by-milestone` | Zero `< 0.020 mm` sub-threshold export warning report (`M6.1`; note `getFeatureEdges()` already reports edge lengths). | Unchanged |
| `H-07` | `blocked-by-milestone` | `DECLARED-GAP` (pending owner Q4 / `G-09` turning & Swiss-type CAM decision). | Pending Q4 |

### Group X — Interchange (14 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `X-01` | `R6-wrong` | R6 §2.2 claims only `AP214/AP242`, but **`AP203`, `AP214`, and `AP242`** are all shipped (`occt-wasm-kernel.ts:3477`, `ribbon.ts:631`) and syntax/header-checked in 5 Vitest files (`box-kernel.test.ts:74-81`, `document-session.test.ts:77-87`, `sketch-brep.test.ts:598-606`, `solid-dressing.test.ts:535-540`, `loft-and-sweep.test.ts:127,651`) + 3 E2E specs. Missing: `BRepKernel.importStep` wrapper and an independent STEP reader (`M3.3`). | Unchanged (`0` errors on 30 exports + independent reader in `M3.3`) |
| `X-02` | `R6-wrong` | **Empirical probe failed:** neither `occt.exportStep` nor `XCAFDocument.exportSTEP` in `occt-wasm@5.18.1` emits CAx-IF geometric validation properties, and no `SetPropsMode` binding exists. `blocked-by-milestone` (`M3.3`) pending owner decision (AD-3: TS STEP post-processor vs `DECLARED-GAP`). | Pending AD-3 (`M3.3`) |
| `X-03` | `blocked-by-milestone` | Needs `importStep` on `BRepKernel` + NIST CTC/FTC/STC corpus fetcher (`INFRA-BENCH-2`). | Unchanged |
| `X-04` | `blocked-by-milestone` | `DECLARED-GAP` confirmed: `xcaf-document.d.ts` has zero `XCAFDoc_DimTolTool` / PMI bindings; companion setup sheet planned for `M3.3`. | Unchanged (`DECLARED-GAP`) |
| `X-05` | `blocked-by-milestone` | Needs `importStep` on `BRepKernel` + ABC 1,000-model pinned corpus loader (`INFRA-BENCH-2`). | Unchanged |
| `X-06` | `blocked-by-milestone` | Zero DXF exporter (`M3.2`). | Unchanged |
| `X-07` | `blocked-by-milestone` | Zero SVG 1:1 exporter (`M3.2`). | Unchanged |
| `X-08` | `blocked-by-milestone` | Zero `clipper2-ts` kerf compensation (`M3.2`). | Unchanged |
| `X-09` | `blocked-by-milestone` | Needs `importStep` (`IB1`/`M3.3`), `K-08` canonicalization, and full round-trip suite (`M3.3`). | Unchanged |
| `X-10` | `blocked-by-milestone` | Zero STL/3MF export on `BRepKernel` (`G-05`; `occt.exportStl` exists unwrapped, no 3MF). | Unchanged |
| `X-11` | `blocked-by-milestone` | Zero DXF import (`G-06`) and no editable STEP body import (`G-05`). | Unchanged |
| `X-12` | `blocked-by-milestone` | `DECLARED-GAP` — proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & IGES excluded by licensing (no milestone). | Unchanged (`DECLARED-GAP`) |
| `X-13` | `blocked-by-milestone` | Zero profile-scaled PDQ checker (`INFRA-BENCH-2`). | Unchanged |
| `X-14` | `blocked-by-milestone` | Zero HPGL/PLT drag-knife exporter (`M4.4`). | Unchanged |

### Group C — CAM (11 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `C-01` | `blocked-by-milestone` | Zero CAM modules (`M7.1`–`M7.2`). | Unchanged |
| `C-02` | `blocked-by-milestone` | Zero 3-axis toolpath generator (`M7.1`). | Unchanged |
| `C-03` | `blocked-by-milestone` | Zero G2/G3 arc post output (`M7.1`). | Unchanged |
| `C-04` | `blocked-by-milestone` | Zero 5-axis virtual stock simulation (`M7.2`). | Unchanged |
| `C-05` | `blocked-by-milestone` | Zero stock gouge checker (`M7.1`). | Unchanged |
| `C-06` | `blocked-by-milestone` | Zero adaptive clearing (`M7.1`). | Unchanged |
| `C-07` | `blocked-by-milestone` | Zero post-processors (`M7.3`; 8 dialects `MUST-MATCH`, library breadth `DECLARED-GAP`). | Unchanged |
| `C-08` | `blocked-by-milestone` | Zero holder/fixture collision checker (`M7.2`; G-code Vericut-class `DECLARED-GAP`). | Unchanged |
| `C-09` | `blocked-by-milestone` | Zero 3-axis parallel finish engine (`M7.1`). | Unchanged |
| `C-10` | `blocked-by-milestone` | Zero drag/tangential-knife path engine (`M4.4` / `M7.1`). | Unchanged |
| `C-11` | `blocked-by-milestone` | `DECLARED-GAP` — physical machine cut accuracy not CI-testable (no milestone). | Unchanged (`DECLARED-GAP`) |

### Group P — Performance & Capacity (18 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `P-01` | `measurable-now` | Playwright can time cached load to `[data-testid="status-badge"][data-status="ready"]` (`INFRA-BENCH-3`). | Unchanged (`<= 2.5 s` desktop) |
| `P-02` | `R6-wrong` | **Slot mismatch:** R6 specifies "in **Worker**" (`<= 800 ms`) but slots it in kernel-only Node Vitest `IB1` (no Web Worker). Split: measure Node WASM init in `IB1`, and browser Worker init in `IB3`. | Unchanged (`<= 800 ms`; Node init in `IB1` + Worker init in `IB3`) |
| `P-03` | `measurable-now` | Extrude + cut on 100-face body executable in `IB1` via `vitest bench` / 5-run median. | Unchanged (`<= 50 ms` p95 desktop) |
| `P-04` | `measurable-now` | 100-feature part full rebuild executable in `IB1`. | Unchanged (`<= 3 s` desktop) |
| `P-05` | `measurable-now` | Warm-cache last-feature edit executable in `IB1`. | Unchanged (`<= 100 ms` desktop) |
| `P-06` | `measurable-now` | 50-edge fillet on 200-face body executable in `IB1`. | Unchanged (`<= 1 s` desktop) |
| `P-07` | `measurable-now` | Boolean of two ~500-face bodies executable in `IB1`. | Unchanged (`<= 500 ms` desktop) |
| `P-08` | `measurable-now` | Tessellation throughput executable in `IB1` (record baseline, then ratchet). | Unchanged (record -> ratchet) |
| `P-09` | `measurable-now` | 1 M triangles orbit FPS executable in `IB3` (note `viewport.ts` renders on-demand via `OrbitControls` change/damping rAF, so harness must drive continuous orbit frames). | Unchanged (`>= 60 FPS` desktop) |
| `P-10` | `R6-wrong` | Same as `A-03`: `viewport.ts` has no `InstancedMesh` / assembly graph yet (`blocked-by-milestone: M5.1` for real 500-part assemblies; synthetic 500-mesh proxy in `IB3`). | Unchanged (`>= 30 FPS` desktop; proxy in `IB3`, real gate in `M5.1`) |
| `P-11` | `measurable-now` | Both planar-face `lookupFaceGroup` raycast (`viewport.ts:298`) and screen-space `TopologyPickerController.hitTestEdge` (`topology-picker.ts:523`) are live on `main` (`IB3`). | Unchanged (`<= 16 ms` desktop) |
| `P-12` | `blocked-by-milestone` | Needs `M5.1` 500-part assembly + WASM linear heap readout (`HEAPU32.buffer.byteLength`) on `BRepKernel`. | Unchanged (`<= 2.5 GB`) |
| `P-13` | `already-measured` | `getActiveShapeCount() === 0` asserted across all 9 OCCT test files (`box-kernel`, `document-session`, `precision-profile`, `sketch-brep`, `m3-1-spike`, `solid-dressing`, `topology-naming`, `datums-and-patterns`, `loft-and-sweep`). **Hardening required in `IB1`:** cross-check `this.#handles.size` against WASM arena `this.#occt.shapeCount`. | Unchanged (`0` leaked handles — both JS map AND WASM arena) |
| `P-14` | `blocked-by-milestone` | Needs `M5.1` 500-part STEP export + `importStep` on `BRepKernel`. | Unchanged |
| `P-15` | `blocked-by-milestone` | Needs `M5.2` 500-part interference check. | Unchanged |
| `P-16` | `measurable-now` | Warm-cache undo/redo timing executable in `IB1`. | Unchanged (`<= 50 ms` desktop) |
| `P-17` | `measurable-now` | `PerformanceObserver('longtask')` executable in `IB3` (audit note: watch sync `THREE.EdgesGeometry` build on main thread in `viewport.ts`). | Unchanged (`0` tasks `> 50 ms`) |
| `P-18` | `R6-wrong` | **2 catches:** (1) Slotted in kernel-only `IB1`, yet measures `packages/app/dist/` which builds *after* `test:unit` in `package.json:21`; (2) Brotli quality unspecified — JS passes (`0.228 MB <= 0.5 MB`), WASM passes at static Brotli `q=11` (`4.592–4.739 MB <= 5 MB`) but **FAILS** at `q=4..9` (`5.362–6.140 MB`). `measurable-now` as post-`build` check pending Q7. | Pending Q7 (lock Brotli `q=11` post-`build` check vs raise WASM ceiling) |

### Group D — Drawings (2 metrics) & Group E — Platform (5 metrics)

| ID | Class | Evidence on `main` (`94209cb`) | Target After Audit |
| :--- | :--- | :--- | :--- |
| `D-01` | `blocked-by-milestone` | Zero orthographic HLR projection wrapper (`M5.3`; `occt-wasm/dist/views.d.ts` exists unwrapped). | Unchanged (`<= 1e-4 mm`) |
| `D-02` | `blocked-by-milestone` | `DECLARED-GAP` pending owner Q3 (`G-08` full drawings). | Pending Q3 |
| `E-01` | `R6-wrong` | Slotted `IB3` assuming app reloads offline, but `packages/app` has **ZERO Service Worker, `manifest.json`, `vite-plugin-pwa`, or CacheStorage** (`packages/app/package.json`, `vite.config.ts`, `index.html`, `main.ts`). Zero network calls once loaded is `measurable-now`; true offline reload is `blocked-by-milestone` on PWA/SW infra (pending Q8). | Pending Q8 |
| `E-02` | `measurable-now` | Cross-OS Chromium parity once `K-08` STEP canonicalization lands; `.github/workflows/ci.yml` currently runs Ubuntu only (`IB3` report-only). | Unchanged |
| `E-03` | `blocked-by-milestone` | `G-04` 100% absent: zero `localStorage`, `indexedDB`, `FileReader`, file pickers, or JSON save/open anywhere in `packages/`. Reload loses all work. | Unchanged (`G-04`) |
| `E-04` | `blocked-by-milestone` | `G-04` 100% absent: `DocumentState` (`feature-schema.ts:648-654`) has no `schemaVersion` field and no migration loader. | Unchanged (`G-04`) |
| `E-05` | `already-measured` | All 5 Playwright specs (`viewport`, `workbench`, `sketcher`, `sketch-to-solid`, `solid-dressing`) + `main.ts:674-686` assert 0 console, page, and WebGL errors. | Unchanged (`0` errors, every slice) |

---

## 3. Complete Roadmap Gap Audit (`G-01`–`G-11` + Audit-Discovered `G-12`)

| Gap | Class | Actual Codebase Truth on `main` (`94209cb`) | Planning Action |
| :--- | :--- | :--- | :--- |
| `G-01` | `blocked-by-milestone` | **Confirmed absent.** Only 4 sketch entities (`point`, `line`, `circle`, `arc`), 18 constraints (no `symmetric`/`collinear`/`G2`), 7 UI drawing tools, zero sketch modify tools (`offset`/`trim`/`extend`/`mirror`/`pattern`/`fillet`/`project`/`text`). | Owner Q2 (`M3.4`) |
| `G-02` | `blocked-by-milestone` | **Confirmed absent.** Zero user parameters, global variables, or expression evaluator anywhere in `packages/`. | Owner Q2 (`M3.4` / pre-`M5`) |
| `G-03` | `blocked-by-milestone` | **Confirmed absent.** `ExtrudeExtent` has only `blind`/`symmetric`/`through`; no hole/thread/draft/rib/split/scale/move-copy/guide-curves. *Note:* `occt-wasm@5.18.1` already ships `draftWithHistory`, `draftPrism`, `threadGroove`, `makeHelixWireHanded`, `SweepMode.Auxiliary`, `split`, `scale`, `translate`, `rotate`, `offsetWithHistory` unwrapped. | Owner Q2 (`M3.4` / `M5.3`) |
| `G-04` | `blocked-by-milestone` | **Confirmed 100% absent.** Zero persistence (`localStorage`/`indexedDB`/file JSON export-import), zero `schemaVersion` on `DocumentState`, zero `DocumentSession.fromJSON()`, hardcoded `INITIAL_FEATURES` boot in `main.ts:1166`. | Owner Q5 (schedule immediately after `INFRA-BENCH-1`) |
| `G-05` | `blocked-by-milestone` | **Confirmed absent.** `BRepKernel` lacks `importStep`, `exportStl`, `export3mf` (`occt-wasm@5.18.1` already has `importStep`, `exportStl`, `importStl`, `XCAFDocument.exportGLTF`; no 3MF). | Map to `M3.3` extension (`importStep` wrapped early in `IB1` for `K-01`) |
| `G-06` | `blocked-by-milestone` | **Confirmed absent.** Zero DXF parser/importer in `packages/`. | Map to `M3.2` extension |
| `G-07` | `blocked-by-milestone` | **Confirmed absent.** Zero assembly mate engine (`M5.2`). | Fold into `M5.2` |
| `G-08` | `blocked-by-milestone` | **Confirmed absent.** Zero dimensioned 2D drawing workbench (`occt-wasm/dist/views.d.ts` exists unwrapped for `M5.3` HLR). | Owner Q3 (`DECLARED-GAP` vs full drawings) |
| `G-09` | `blocked-by-milestone` | **Confirmed absent.** Zero turning / Swiss-type CAM. | Owner Q4 (`DECLARED-GAP` w/ STEP handoff vs `M7.4`) |
| `G-10` | `blocked-by-milestone` | **Confirmed absent.** Zero rest machining, pencil finishing, or thread milling. | Fold into `M7.1` |
| `G-11` | `blocked-by-milestone` | **Confirmed absent.** Zero exploded views, configurations/design tables, 3D sketch, or direct face edit. | Owner Q6 (`DECLARED-GAP`) |
| **`G-12` (New — Audit Discovery)** | `R6-wrong` (omitted from R6 §2.3) | **All 3 missing (`Suppress`, `Rollback Bar`, `Reorder`):** R6 §2.2 L95 marks them `MUST-MATCH` yet claims *"Timeline exists; reorder not found"* and omits them from §2.3. In reality, `DocumentCommand` (`feature-schema.ts:657-680`) only has `ADD`/`UPDATE`/`DELETE`/`TOGGLE_VISIBILITY`/`SET_PRECISION_PROFILE`; `visible: false` does NOT suppress evaluation, `timeline.ts:102` end-marker is a static non-interactive `<span>`, and reorder is absent. | Owner Q9 (add `G-12`: suppress + rollback bar + reorder) |

---

## 4. Complete List of R6 Corrections (`R6-wrong` & Stale Claims)

1. **Repo baseline stale (Header L6, §2.2 L81/84/86):** `M3.1c-1` (PR #6 `ac037be`) is merged on `main` — Extrude/Revolve UI shipped in `M2.3b`, and Fillet/Chamfer/Shell/Boolean UI + 3D edge/face picking shipped in `M3.1c-1` (only Sweep/Loft/Mirror/Patterns/Datums UI remain for `M3.1c-2`).
2. **Sweep modes understated (§2.2 L83):** `brep-kernel.ts:212-249` already supports `fixed`, `frenet`, `fixedUp`, `parallel`, transition modes, and `linear`/`sCurve` laws — not `Fixed` only.
3. **STEP `AP203` omitted (§2.2 L121, `X-01`):** `AP203`, `AP214`, and `AP242` all ship in kernel & Export UI, and syntax/headers are already verified in 5 Vitest + 3 E2E files.
4. **Timeline gap understated (§2.2 L95, missing `G-12`):** Feature suppress, timeline rollback bar, and feature reorder are all 3 missing despite being `MUST-MATCH`.
5. **`K-07` wrong slot:** Uses `m = 0.05 mm` gear (`M6.1`), not `M5.2`.
6. **`K-08` premature SVG/DXF + broken STEP determinism:** SVG/DXF land in `M3.2`, not `IB1`; raw OCCT STEP export currently varies across runs (`FILE_NAME` timestamp + `PRODUCT` counter).
7. **`U-02` internal inconsistency:** §4.2 requires 5 analysis tools in `M4.1`, whereas §2.2, `MASTER-ROADMAP.md`, and ADR 006 only list zebra + curvature.
8. **`A-03` & `P-10` premature `IB3` real-assembly claim:** `viewport.ts` has no `THREE.InstancedMesh` or assembly graph until `M5.1` (`IB3` can only measure a synthetic 500-mesh proxy).
9. **`X-02` `occt-wasm` limitation:** Verified empirically that `occt-wasm@5.18.1` writes zero CAx-IF geometric validation properties and exposes no `SetPropsMode`.
10. **`P-02` Worker vs Node mismatch:** R6 asks for Worker WASM init in kernel-only Node `IB1` (must split Node init in `IB1` + browser Worker init in `IB3`).
11. **`P-18` pipeline order & Brotli quality ambiguity:** Inspects `packages/app/dist/` (must run post-`build`, not in kernel `test:unit`), and WASM passes `<= 5 MB` only at static Brotli `q=11` (`4.59–4.74 MB`), failing at `q=4..9` (`5.36–6.14 MB`).
12. **`E-01` offline reload missing PWA/SW:** Zero Service Worker or CacheStorage exists in `packages/app`, so an offline reload in `IB3` would fail without SW infra.
13. **`S-01` & `K-02` ratcheted:** Existing Vitest assertions on `machining` solver residual (`<= 1e-6`) and elementary solid volumes (`< 1e-6 mm³`, rel `4.2e-11`–`2.4e-10`) are stricter than R6's targets and win under the ratchet rule.
14. **`P-13` leak check blind spot:** `getActiveShapeCount()` currently checks JS `#handles.size`, not native WASM `this.#occt.shapeCount` — must harden in `IB1`.
