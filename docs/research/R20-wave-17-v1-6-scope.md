# R20 — Wave 17 (`v1.6.0`) Research Specification: `100%` `<= 45 min` 2-vCPU CI `Q-01` Closure (`84` Shards), External Corpus Parity (`F-02` & `X-05` Forensic Remediation at `+0 B` WASM), Flagship Full Dimensioned 2D Technical Drawings (`D-02` / `G-08` + Zero-Dep 1:1 PDF 1.4), and `OR-18` Manual Sync (`58 -> 60` `EQ-*`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-05`
- **Target Release:** **Wave 17 (`v1.6.0`)** — branched off clean `v1.5.0` `main` (`8212fbd`, annotated tag `v1.5.0`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md), [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`REFERENCE-SPECS.md`](../architecture/REFERENCE-SPECS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md), [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 021`](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 028`](../decisions/028-wave-16-v1-5-architecture.md), [`R19`](./R19-wave-16-v1-5-scope.md)
- **Coordination Dependency:** Pairs directly with Hamilton's (`@hamilton`) Wave 17 `P-18` headroom & metrology analysis (`docs/analysis/A13-*.md`). At `v1.5.0` (`8212fbd`), **`P-18 = 481,606 B / 500,000 B`** (`18,394 B` reserve below immutable `500,000 B`, `8,394 B` below `490,000 B` Target across strictly `3` `.js` assets: `cad.worker = 309,741 B`, `index = 148,984 B`, `occt-wasm = 22,881 B`; **`4,625,179 B` WASM `occt-wasm@5.18.6-sjcad.2` stays strictly `+0 B` unchanged**; `dist/sw.js = 2,717 B < 5,000 B`). Hamilton owns the binding Stage 0 reclamation verdict (`NO STAGE 0` vs `MANDATORY STAGE 0`) and Brief `H13` metrology veto gate.
- **Immutable Locks Preserved:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS Brotli `q=11` / `5,000,000 B` WASM Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`, **`occt-wasm@5.18.6-sjcad.2` (`4,625,179 B`, `+0 B` WASM)**, `F02_MAX_VOL_REL_ERROR = 1e-5`, `X-03 <= 1e-6`, `P-07 <= 500 ms`, `P-13 = 0`, `P-17 = 0`, `0` corpus CAD files in Git, and `0` PR CI network calls remain **100% immutable**.

---

## 1. Executive Recommendation

**Decisive Primary Recommendation:** Ship **Wave 17 (`v1.6.0`)** at **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.2` unchanged at `4,625,179 B`), **`0` new npm dependencies**, and **`52 -> 52` unchanged Worker RPC pairs**, organized around **4 empirically grounded pillars** anchored by **Candidate A — Full Dimensioned 2D Technical Drawings (`D-02` / `G-08`) with Zero-Dep 1:1 True-Scale PDF 1.4 / SVG / DXF**:

1. **Pillar 1 — True `100%` `<= 45 min` 2-vCPU CI `Q-01` Closure (`66 -> 83` Existing-Module Shards -> `84` Post-Integration, `0` Desktop Fallbacks):**
   - Directly resolves **ALL `12 / 12` shards strictly `> 45.00 min`** from live 2-vCPU CI run `47511538813` (`90.27 m` down to `45.07 m`) **plus** proactive `+15%` CI jitter insurance on the `2` shards `> 40.00 min` (`cam-backplot` `41.53 m` and `leather-patterns-seam` `40.68 m`).
   - Performs two surgical, zero-behavior-change helper extractions to unlock clean blank-line + `/^ {0,2}\}$/` `@<symbol>` boundaries inside the two un-splittable monoliths:
     1. **`DocumentSession.execute()` (`document-session.ts:5445-6139`, `695` LOC, `90.27 m` cancelled):** Extract `#executeFeatureCommand(...)`, `#executeParameterCommand(...)`, and `#executeConfigurationCommand(...)` right above `execute()`, splitting `kernel-document-h` into `3` balanced shards (`h1`, `h2`, `h3`, `~210–250` LOC / `~300` mutants -> `~25–32 min` each).
     2. **`assertFeatureParamsRuntimeShape()` (`document-persistence.ts:244-1142`, `899` LOC inside `kernel-persistence-a`, `49.40 m`):** Extract `assertAdvancedFeatureParamsRuntimeShape(kind, params)` (`L574-1141`, `'loft'`..`'moveCopyBody'`), splitting `kernel-persistence-a` into `2` balanced shards (`a1`, `a2`, `~23–25 min` each).
   - Splits all `10` remaining `> 45.00 min` shards + `2` `> 40.00 min` shards using **100% programmatically verified `@<symbol>` anchors** (`resolve-mutation-ranges.mjs` compliant, `0` gaps, `0` overlaps, `999999` EOF sentinels), AND excludes the missed raw-C++-binding test `tests/infra-wasm-2-direct-edit.test.ts` (`doc=false, schema=false, persist=false`) from `packages/kernel/vitest.stryker.config.ts` (`0.00 pp` mutation score loss!).
   - Empirical audit confirms `interchange`, `cam`, `leather`, `assembly`, and `horology` `vitest.stryker.config.ts` are **already 100% OCCT-free** — so `@<symbol>` splitting is the clean, `0.00 pp`-loss fix with zero floor risk.

2. **Pillar 2 — External Corpus Parity Remediation (`F-02` & `X-05` at `+0 B` WASM, Zero Tolerance Weakening, Honest Evidence-Backed Targets):**
   - **Honest Forensic Audit of `F-02` (`1,674 / 1,725 = 97.04%`, `51` remaining failures, `F02_MAX_VOL_REL_ERROR = 1e-5` locked):**
     - `25` `nearMiss` (`1e-5 < volRel <= 1e-4`) are proven symmetric-diff-zero Fusion STEP `BRepGProp` quadrature ceilings (`0` un-weakened recovery possible).
     - `3` `refValid === false` (`34226`, `55376`, `93023`) ALREADY pass `volRel <= 2.74e-6` and exact `bodyCount`, failing solely because the ground-truth Fusion STEP fails `BRepCheck_Analyzer`.
     - Strictly **`23` actionable misses remain** (`8` `bigMiss`, `2` `bodyCountOnly`, `2` `invalid`, `6` `transFail` incl. `21256` `6.34 mm` open gap, `5` `execFail`), placing the **hard mathematical ceiling at `1,697/1,725 (98.38%)`** and **practical upstream ceiling at `~1,690–1,692/1,725 (97.97%–98.09%)`**.
     - Targeted `+0 B` `P-18` (unexported `fusion-gallery-translator.ts` + `replay-corpora-worker.mjs`) fixes across 4 verified clusters (coplanar multi-profile 2D face fusion before extrude for `43562`/`27029`/`132148`, `TwoSides` tapered & extreme inward-taper apex-clamped frustum fallback for `57032`/`82614`, `EllipticalArc3D` + `NurbsCurve3D` untrimmed endpoint inference for `146721`/`36445`, and multi-step `Join`/`Cut` body-tracking diagnostics for `132271`/`134473`/`34568`/`31360`/`38198`) deliver an **honest committed lift of `+8 to +14` (`1,682–1,688/1,725 = 97.51%–97.86%`; stretch `>= 98.0%` [`>= 1,691/1,725`] strictly contingent on Step 0 recovering `>= 17/23` of the tail without weakening `1e-5` — `Unverified — needs spike`)**.
   - **Honest Forensic Audit of `X-05` (`973 / 1,000 = 97.30%`, `27` non-passing models, `0` WASM crashes, `+0 B` WASM locked):**
     - Direct inspection of cached `00000436_7ed996a0bd84455bb89c2e63_step_002.step` (`3.49 MB`, `6` `MANIFOLD_SOLID_BREP`s, `684` faces) proved **`0` literal numbers `> 1e12`** (`max CARTESIAN_POINT = 500.0 m`)! It tripped `5.18.6-sjcad.2`'s `BRepBndLib::Add` `bbox.IsOpen() || diag > 1e12` guard in `buildMeshData` likely on the `TOROIDAL_SURFACE` + `VERTEX_LOOP` faces (`#1477`/`#1547`) or a sub-solid/loose entity (`Unverified — needs spike` whether `unwrapSolids` / per-solid `tessellate` + `healFace`/`removeDegenerateEdges` recovers all `6/6` solids at `+0 B` WASM without dropping any solid or weakening `00000754`'s `1e12 mm` guard).
     - Of the other `26` models: `1` is corrupt literal `2e45` (`00000754`, permanent ceiling), `1` is `0`-face wireframe (`00000092`, permanent ceiling), `4` are `MODEL_TIMEOUT_60S` (`00000414` `204.34 MB`, `00000730` `94.89 MB`, `00000959` `70.34 MB`, `00000432` `18.97 MB` [`168,305` `CARTESIAN_POINT`s / `129` dense B-spline faces]), and `20` are `BRepCheck_Analyzer`-invalid post Stages 1–4 at `<= 1e-3 mm`.
     - **Honest `X-05` Verdict at `+0 B` WASM:** **`>= 98.0%` (`>= 980/1,000`) is NOT honestly guaranteed at `+0 B` WASM without weakening `<= 1e-3 mm` healing or `60 s` timeout.** Realistic achievable lift via `00000436` per-solid BBox recovery (`0..+1`), `00000432` fast-path diagnosis (`0..+1`), and opt-in Stage 5 per-solid healing (`unwrapSolids` -> `healSolid`/`fixFaceOrientations`/`sew` on invalid sub-solids strictly at `<= 1e-3 mm`, `+2..+5`, `Unverified — needs spike`) is **`974–979 / 1,000 (97.40%–97.90%)` (`0` WASM crashes, `0` leaks, `0` tolerance weakening)** — committed target **`>= 97.40%` (`974/1,000`, recovering `00000436` if `+0 B` spike preserves all `6/6` solids), stretch `>= 97.70%` (`977/1,000`)**.

3. **Pillar 3 — Flagship Daily-Shop Capability: Candidate A — Full Dimensioned 2D Technical Drawings (`D-02` / `G-08`) + Zero-Dep 1:1 True-Scale PDF 1.4 / SVG / DXF (`+0 B` WASM, `0` New npm Deps, `52 -> 52` Unchanged Worker RPCs):**
   - Builds cleanly atop existing `packages/interchange/src/2d/hlr-projection.ts` (`D-01`), `BRepKernel.projectShapeHlr` (`libTKHLR.a`), and `BRepKernel.splitShapeWithPlane` (both ALREADY in `5.18.6-sjcad.2`!) with **zero code duplication** and **zero circular dependencies** (`@sjcad/interchange` never imports `@sjcad/assembly`!).
   - Delivers orthographic + **planar B-Rep section view (`A-A`)** with exact ISO 128-50 45° scanline polygon hatching + **circular magnified detail view (`DETAIL B`)** with analytical line/arc-circle clipping + **automatic & user parametric `ISO 129-1` / `ASME Y14.5` linear/diameter/radius/angular dimensions** (`mm`/`µm`/`in` `0.000 µm` parity + collision-free interval-lane offset packing) + **ISO A4/A3 & ANSI A/B sheet borders, ISO 128-30 projection symbol, customizable title block, revision table & `A-07` BOM table** -> deterministic `K-08` byte-identical **1:1 SVG**, **1:1 AC1015 DXF**, and pure-TS zero-dep **1:1 PDF 1.4 (`72 / 25.4` pt/mm exact)**.
   - **Promotes `D-02` (`G-08`) from `DECLARED-GAP` (`report_only`) -> `MUST-MATCH` (`verify`) via `ADR 011` §8 amendment**, lifting the competitive Scorecard from **`80/25/7` (`106/112` measured, `78/80` Parity)** to **`81/25/6` (`107/112` measured, `79/81` Parity + `25/25` Lead `100%`)**!
   - Mounts cleanly inside existing `MachineryPanel` -> `HLR 2D Drawing` tab (`mach-hlr-pane`, `machinery-panel.ts`), keeping Worker RPCs at **`52 -> 52`**, reusing source/convention/view/SVG-preview plumbing (minimizing `P-18` JS delta to **`~+5.5–8.5 KB` Br11 gross** before `W16-R1` 2-pass refresh!), and guaranteeing **`18/19` historical Layer 2 golden directories (`01`–`09`, `11`–`19`) remain `100%` untouched (`0.0000%` drift)** (with `10-04.png` scoped/verified!).

4. **Pillar 4 — `OR-18` Platform & Science Manual Sync (`58 -> 60` `EQ-*`, `"1.5.0" -> "1.6.0"`, `+0 B` `P-18`):**
   - Appends collision-free **`EQ-INT-010`** (*Dimensioned 2D Technical Drawings — ISO 5455 Auto-Scale, Planar B-Rep Section Hatching, Analytical Circular Detail Clipping & Collision-Free ISO 129-1 Dimension Placement*) and **`EQ-INT-011`** (*Zero-Dependency 1:1 True-Scale PDF 1.4 Vector Coordinate Transform `72 / 25.4` pt/mm & Cubic Bézier Arc Error Bound*) to `docs/manual/formula-registry.json` (`platformVersion: "1.6.0"`, `60` total `EQ-*`), updates Chapters `00`/`01`/`04`/`06`/`08`, and adds live `<= 1e-9 mm` / `<= 1e-6` proofs to `packages/app/tests/manual-science-audit.test.ts` (`16/16` `manual:audit`).

---

## 2. Candidate Evaluation Matrix

### 2.1 Pillar 3 — Flagship Daily-Shop Capability Candidates (`+0 B` WASM `5.18.6-sjcad.2`)

| Candidate Option | Vertical Impact (`1. Leather, 2. Machinery, 3. Horology`) | WASM & npm Cost | Est. `P-18` App JS Gross Delta (`v1.5.0 = 481,606 B`, `18,394 B` reserve) | Scorecard / `ADR 011` Closure | Architecture & Golden Risk | Verdict |
| :--- | :--- | :---: | :---: | :--- | :--- | :--- |
| **Candidate A: Full Dimensioned 2D Technical Drawings (`D-02` / `G-08`) + Zero-Dep 1:1 PDF 1.4 / SVG / DXF** *(Orthographic + planar section `A-A` + circular detail `B` + ISO 129-1 / ASME Y14.5 dims + title block + rev & `A-07` BOM tables)* | **ALL 3 Verticals:**<br>• **#1 Leather:** 1:1 printable cardstock/acrylic PDF pattern sheets + dimensioned die-maker & brass-buckle foundry specs<br>• **#2 Machinery:** Full shop prints w/ section cuts, ISO 129-1 dims, BOM table & Bridgeport DRO<br>• **#3 Horology:** Magnified `5:1`/`10:1` bridge/gear detail views w/ `µm` parity & ISO 286 fit callouts | **`+0 B` WASM**<br>(`libTKHLR.a` + `splitShapeWithPlane` already linked)<br>**`0` npm deps** | **`~+5,500 to +8,500 B`**<br>(`~+3.8–5.8 KB` worker `@sjcad/interchange` + `~+1.7–2.7 KB` UI inside `machinery-panel.ts`, before 2-pass `W16-R1` refresh -> fits comfortably inside `18,394 B` reserve!) | **Promotes `D-02` (`G-08`) `DECLARED-GAP -> MUST-MATCH`!** (`80/25/7 -> 81/25/6`, `79/81` Parity, `107/112` measured!) | **`52 -> 52` unchanged RPCs**; builds atop `hlr-projection.ts`; `18/19` historical golden dirs `0.0000%` untouched (`10-04.png` scoped/below-fold) | **RECOMMENDED (Wave 17 Flagship Winner)** |
| **Candidate B: Lathe / Turning 2-Axis CAM (`H-07` / `G-09`)** *(OD/ID rough/finish, grooving, parting, G76/G32 threading)* | **Narrow:** High for #3 Horology (arbors, pinions, screws) & moderate #2 Machinery; **ZERO #1 Leathercraft value**; `OWNER-INPUTS.md` §2 lists **0 lathes** in owner's shop! | `+0 B` WASM<br>`0` npm deps | `~+6,500 to +10,000 B` (2D XZ silhouette extractor + turning cycles + Fanuc/LinuxCNC lathe post + CAM UI tab) | Could promote `H-07` (`DECLARED-GAP -> MUST-MATCH`), but owner explicitly excluded turning in `Q4` / `G-09` | High `P-18` pressure + new CAM tab golden churn in `11-w7-cam-toolpaths` + no physical owner lathe to validate | **Deferred (Wave 18+)** |
| **Candidate C: Multi-Body Sheet-Metal Flanges/Miters & Leather Production Templates** | Moderate overlap with already-shipped `M4.3`, `OR-17`, and `M5.3` (`MG-1` hopper, belts, wallets, watch straps, gussets) | `+0 B` WASM<br>`0` npm deps | `~+4,500 to +7,500 B` | **Closes `0` `DECLARED-GAP` metrics** (`80/25/7` unchanged) | Incremental polish rather than closing a major SolidWorks/Fusion capability class | **Deferred (Wave 18+)** |

### 2.2 Pillar 1 — `Q-01` `100%` `<= 45 min` 2-vCPU CI Closure Strategies

| Strategy | Peak 2-vCPU CI Duration (Target `<= 45.00 m`) | Desktop Fallbacks | Mutation Score Drift | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **A. Surgical `#execute*` + `assertAdvancedFeatureParamsRuntimeShape` Extractions + Verified `@<symbol>` Splits on All `12` `> 45 m` & `2` `> 40 m` Shards (`66 -> 83 -> 84` Shards) + Exclude Wasted `infra-wasm-2-direct-edit.test.ts` from `kernel/vitest.stryker.config.ts`** | **`<= 39 min` projected** (`>= 6 min` below `45 m`, `>= 51 min` below `90 m`) *(Unverified — needs spike)* | **`0 / 84`** | **`0.00 pp`** (exact mutant-count parity `sum(split) === unsplit`; `0` weakened floors) | **RECOMMENDED** |
| B. Split Only `kernel-document-h` (`66 -> 68` Shards), Leave the `11` `45.07–78.97 m` Shards Unsplit | `78.97 min` (`interchange-2d-knife`), `57.68 min` (`export-ir`), etc. — fails `<= 45 min` engineering target! | `0` (fragile against CI jitter near `90 m`) | `0.00 pp` | Rejected |
| C. Create Custom Per-Shard Pure-TS Vitest Configs on `interchange` / `cam` / `leather` | Minimal speedup (`interchange`/`cam`/`leather` `vitest.stryker.config.ts` are **already 100% OCCT-free**, and Stryker `perTest` coverage already skips non-covering tests!) | N/A | High risk of `> 0.5 pp` cross-module test loss | Rejected |

### 2.3 Pillar 2 — External Corpus Parity (`F-02` & `X-05`) Honest Assessment

| Corpus | `v1.5.0` Baseline | Hard / Practical Honest Ceiling (Zero Weakening, `+0 B` WASM) | Recommended Wave 17 Target (`+0 B` WASM, `+0 B` `P-18`) | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **`F-02` (`fusion360-gallery`, `1,725`, `<= 1e-5` locked)** | `1,674 / 1,725` (`97.04%`, `51` misses: `25` `nearMiss` + `3` `refValid=false` + `23` actionable) | Hard ceiling: `1,697/1,725` (`98.38%`); practical upstream ceiling: `~1,690–1,692/1,725` (`97.97%–98.09%`) | **Committed `>= 97.50%` (`>= 1,682/1,725`, `+8..+14` lift)**; stretch `>= 98.0%` (`>= 1,691/1,725`) ONLY if Step 0 recovers `>= 17/23` tail (`Unverified — needs spike`) | **RECOMMENDED (Targeted Unexported Fixes)** |
| **`X-05` (`abc-step-1000`, `1,000`, `<= 1e-3 mm` heal, `60 s`)** | `973 / 1,000` (`97.30%`, `0` WASM crashes, `4` timeouts, `1` `00000436`, `1` `00000754`, `1` `00000092`, `20` invalid) | Practical `+0 B` WASM ceiling: `~976–979/1,000` (`97.60%–97.90%`) — `>= 98.0%` is **not** honestly guaranteed at `+0 B` WASM | **Committed `>= 97.40%` (`974/1,000`, `00000436` per-solid recovery if all `6/6` solids survive)**; stretch `>= 97.70%` (`977/1,000`) via bounded Stage 5 per-solid heal (`<= 1e-3 mm`) & `00000432` check (`Unverified — needs spike`) | **RECOMMENDED (Honest Ceiling + Surgical Recovery)** |

---

## 3. Exact Headless Kernel & Data Contracts

### 3.1 Pillar 1 — `Q-01` `100%` `<= 45 min` 2-vCPU CI Closure (`66 -> 83 -> 84` Shards)

#### 3.1.1 Zero-Behavior-Change Monolith Helper Extractions (`2` Files)

1. **`packages/kernel/src/document/document-session.ts` (`execute()` `L5445-6139`, `695` LOC -> `3` Private Helpers + Thin `execute()`):**
   - Extract strictly zero-behavior-change private class methods immediately above `execute(command: DocumentCommand): DocumentEvaluation` (preserving `F-07` 1,000-sequence undo/redo determinism, `F-08` warm==cold hash equality, `P-07 <= 500 ms`, `P-13 = 0`, and `~0 B` / slightly negative `P-18` delta):
     - **`#executeFeatureCommand(command)`** (~250 LOC): handles `'ADD_FEATURE'`, `'UPDATE_FEATURE'`, `'DELETE_FEATURE'`, `'TOGGLE_FEATURE_VISIBILITY'`, `'SET_FEATURE_SUPPRESSED'`, `'SET_ROLLBACK'`, `'SET_PRECISION_PROFILE'`, and `'REORDER_FEATURE'` -> returns `{ readonly nextState: DocumentState; readonly addedId: FeatureId | null }`.
     - **`#executeParameterCommand(command)`** (~230 LOC): handles `'SET_PARAMETER'`, `'DELETE_PARAMETER'`, `'SET_FEATURE_PARAMETER_BINDING'`, and `'CLEAR_FEATURE_PARAMETER_BINDING'` -> returns `DocumentState`.
     - **`#executeConfigurationCommand(command)`** (~175 LOC): handles `'SET_ACTIVE_CONFIGURATION'`, `'UPSERT_CONFIGURATION'`, `'DELETE_CONFIGURATION'`, and `'IMPORT_CONFIGURATION_TABLE'` -> returns `DocumentState`.
     - **`execute(command)`** (~35 LOC): invokes `#assertActive()`, clones `prevState`/`prevRedo`, dispatches to the 3 helpers, pushes undo / clears redo, and executes `#buildEvaluation(addedId)` inside the existing transactional rollback `try/catch`.
   - Every private method begins at 2-space indent (`  #execute*Command(`) preceded by a blank line and `  }` (`/^ {0,2}\}$/`), matching `scripts/resolve-mutation-ranges.mjs::buildDeclarationRegexes('#...')` (`^ {2}(?:...)*#symbol\(`) 100%!

2. **`packages/kernel/src/document/document-persistence.ts` (`assertFeatureParamsRuntimeShape()` `L244-1142`, `899` LOC -> `2` Top-Level Functions):**
   - Keep `assertFeatureParamsRuntimeShape(kind, params, id)` for primitive/sketch/basic/datum/pattern kinds (`'box'`..`'circularPattern'`, `L244-573`, `330` LOC) delegating default/remaining kinds directly to a new top-level helper **`function assertAdvancedFeatureParamsRuntimeShape(kind: FeatureKind, params: Record<string, unknown>, id: string): void`** (`'loft'`, `'sweep'`, `'hole'`, `'draft'`, `'rib'`, `'splitBody'`, `'scaleBody'`, `'mold_compensation'`, `'sketch3d'`, `'directEdit'`, `'moveCopyBody'`, `L574-1141`, `568` LOC) placed immediately below `assertFeatureParamsRuntimeShape` with a blank line after `}` (`/^ {0,2}\}$/`).
   - Unlocks exact `@assertAdvancedFeatureParamsRuntimeShape` anchor splitting `kernel-persistence-a` (`49.40 m`) cleanly into `a1` (`~573` LOC, `~23 min`) and `a2` (`~568` LOC, `~25 min`).

3. **`packages/kernel/vitest.stryker.config.ts` Wasted-Suite Cleanup (`0.00 pp` Loss):**
   - Append `'tests/infra-wasm-2-direct-edit.test.ts'` to `exclude` (line 44, alongside `'tests/infra-wasm-1-custom-occt.test.ts'`). Forensic import audit confirmed `infra-wasm-2-direct-edit.test.ts` tests exclusively raw `occt-wasm@5.18.6-sjcad.2` C++ bindings (`occt=true, doc=false, schema=false, persist=false`) and covers zero pure-TS `@sjcad/kernel` modules.
   - All `5` other packages (`interchange`, `leather`, `horology`, `assembly`, `cam`) were empirically audited and confirmed to ALREADY exclude 100% of OCCT-WASM test files in their `vitest.stryker.config.ts` — **zero Vitest config changes needed on those 5 packages**.

#### 3.1.2 Programmatically Verified Split Table for All `12` `> 45.00 min` + `2` `> 40.00 min` Shards (`66 -> 83` Phase 17A -> `84` Post-17B)

Every single existing `@<symbol>` boundary below was **programmatically verified on `/tmp/sjcad-plan-wave-17` against `scripts/resolve-mutation-ranges.mjs`'s exact regexes, JSDoc walker, blank-line check, and `/^ {0,2}\}$/` rule with `0` gaps and `0` overlaps**:

| Run `47511538813` Shard (`Duration`) | New Canonical Wave 17 Shards | Verified `@<symbol>` `mutate` Pattern (`999999` EOF Sentinel) | Verified `v1.5.0` Line Range (`LOC`) | Est. 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| 1. `kernel-document-h` (`90.27 m` cancelled) | `kernel-document-h1`<br>`kernel-document-h2`<br>`kernel-document-h3` | `src/document/document-session.ts:@#executeFeatureCommand-@#executeParameterCommand`<br>`src/document/document-session.ts:@#executeParameterCommand-@#executeConfigurationCommand`<br>`src/document/document-session.ts:@#executeConfigurationCommand-@undo`<br>*(Note: `kernel-document-g` updates to `@evaluate-@#executeFeatureCommand`)* | `~250 LOC`<br>`~230 LOC`<br>`~210 LOC` | `~25–32 m`<br>`~24–30 m`<br>`~22–28 m` |
| 2. `interchange-2d-knife` (`78.97 m`) | `interchange-2d-knife-a`<br>`interchange-2d-knife-b`<br>`interchange-2d-knife-c` | `src/2d/knife-kinematics.ts:1-@compensateDragKnifeContour`<br>`src/2d/knife-kinematics.ts:@compensateDragKnifeContour-@simulateDragKnifeTip`<br>`src/2d/knife-kinematics.ts:@simulateDragKnifeTip-999999` | `1-541 (541)`<br>`542-770 (229)`<br>`771-1089 (319)` | `~22–28 m`<br>`~24–30 m`<br>`~26–32 m` |
| 3. `interchange-2d-export-ir` (`57.68 m`) | `interchange-2d-export-ir-a`<br>`interchange-2d-export-ir-b` | `src/2d/export-2d-ir.ts:1-@sortContoursInnerBeforeOuter`<br>`src/2d/export-2d-ir.ts:@sortContoursInnerBeforeOuter-999999` | `1-757 (757)`<br>`758-1304 (547)` | `~26–31 m`<br>`~26–31 m` |
| 4. `kernel-feature-schema-a` (`54.57 m`) | `kernel-feature-schema-a1`<br>`kernel-feature-schema-a2` | `src/document/feature-schema.ts:1-@normalizeBooleanParams`<br>`src/document/feature-schema.ts:@normalizeBooleanParams-@normalizeHoleParams` | `1-2145 (2145)` *(~507 exec)*<br>`2146-2647 (502)` | `~25–30 m`<br>`~25–30 m` |
| 5. `cam-milling-25d-b` (`53.98 m`) | `cam-milling-25d-b1`<br>`cam-milling-25d-b2` | `src/toolpaths/milling-25d.ts:@pointInPolygonRayCast-@measureInstantEngagementDeg`<br>`src/toolpaths/milling-25d.ts:@measureInstantEngagementDeg-@generate2DAdaptiveToolpath` | `1125-1283 (159)`<br>`1284-1440 (157)` | `~24–30 m`<br>`~24–30 m` |
| 6. `interchange-2d-dxf` (`53.38 m`) | `interchange-2d-dxf-exp-a`<br>`interchange-2d-dxf-exp-b`<br>`interchange-2d-dxf-imp` | `src/2d/dxf-exporter.ts:1-@exportToDxf`<br>`src/2d/dxf-exporter.ts:@exportToDxf-999999`<br>`src/2d/dxf-importer.ts` | `1-682 (682)`<br>`683-1435 (753)`<br>`1-547 (547)` | `~16–22 m`<br>`~18–24 m`<br>`~12–18 m` |
| 7. `cam-tridexel` (`52.55 m`) | `cam-tridexel-a`<br>`cam-tridexel-b` | `src/sim/tridexel-collision.ts:1-@buildPreviewMesh`<br>`src/sim/tridexel-collision.ts:@buildPreviewMesh-999999` | `1-502 (502)`<br>`503-966 (464)` | `~24–30 m`<br>`~22–28 m` |
| 8. `kernel-feature-schema-b` (`52.48 m`) | `kernel-feature-schema-b1`<br>`kernel-feature-schema-b2` | `src/document/feature-schema.ts:@normalizeHoleParams-@cloneFeatureNode`<br>`src/document/feature-schema.ts:@cloneFeatureNode-999999` | `2648-3120 (473)`<br>`3121-3585 (465)` | `~24–29 m`<br>`~24–29 m` |
| 9. `kernel-persistence-a` (`49.40 m`) | `kernel-persistence-a1`<br>`kernel-persistence-a2` | `src/document/document-persistence.ts:1-@assertAdvancedFeatureParamsRuntimeShape`<br>`src/document/document-persistence.ts:@assertAdvancedFeatureParamsRuntimeShape-@validateAndNormalizeFeatureNode` | `~573 LOC`<br>`~568 LOC` | `~22–27 m`<br>`~23–28 m` |
| 10. `cam-gcode-core` (`45.73 m`) | `cam-gcode-core-a`<br>`cam-gcode-core-b` | `src/posts/gcode-core.ts:1-@ActiveWp`<br>`src/posts/gcode-core.ts:@ActiveWp-999999` | `1-346 (346)`<br>`347-702 (356)` | `~20–26 m`<br>`~22–28 m` |
| 11. `leather-unroll-squish-back` (`45.40 m`) | `leather-unroll-squish-back-a`<br>`leather-unroll-squish-back-b` | `src/unroll/squish-back.ts:1-@squishBackPoint`<br>`src/unroll/squish-back.ts:@squishBackPoint-999999` | `1-530 (530)`<br>`531-963 (433)` | `~21–26 m`<br>`~21–26 m` |
| 12. `kernel-document-d` (`45.07 m`) | `kernel-document-d1`<br>`kernel-document-d2` | `src/document/document-session.ts:@#syncCache-@#syncPrimaryFeature`<br>`src/document/document-session.ts:@#syncPrimaryFeature-@#syncSingleFeature` | `3506-3800 (295)`<br>`3801-4115 (315)` | `~21–26 m`<br>`~21–26 m` |
| *(Jitter Guard)* 13. `cam-backplot` (`41.53 m`) | `cam-backplot-a`<br>`cam-backplot-b` | `src/posts/backplot-verifier.ts:1-@ParsedMotion`<br>`src/posts/backplot-verifier.ts:@ParsedMotion-999999` | `1-219 (219)`<br>`220-521 (302)` | `~18–23 m`<br>`~21–26 m` |
| *(Jitter Guard)* 14. `leather-patterns-seam` (`40.68 m`) | `leather-patterns-schema-seam`<br>`leather-patterns-skiving` | `src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts`<br>`src/patterns/skiving-and-hardware.ts` | 2 files<br>1 file | `~22–28 m`<br>`~14–20 m` |
| *(Phase 17B New `D-02` Pure Modules)* | `interchange-2d-drawing-pdf` | `src/2d/technical-drawing-schema.ts,src/2d/technical-drawing-layout.ts,src/2d/pdf-writer.ts` | `~950 LOC` | `~14–22 m` |

- **Total Canonical Shards:** `66` (`v1.5.0`) `+ 15` (`12` `> 45 m` shards) `+ 2` (`> 40 m` jitter guards) = **`83` shards in Phase 17A (`97` pure modules)** -> **`84` shards post-Phase 17B (`100` pure modules)** (`kernel`: `29`, `interchange`: `17 -> 18`, `leather`: `17`, `horology`: `1`, `assembly`: `4`, `cam`: `15`).
- All remaining `52` unchanged shards finished in **`5.15–39.05 min`** in run `47511538813` (`0` RuntimeErrors). Every `stryker.config.json::thresholds.break` floor, `timeoutMS: 5000`, `timeoutFactor: 2.0`, `testTimeout: 15000`, and Layer A + Layer B guard in `scripts/run-mutation-summary.mjs` remains **100% locked**.

---

### 3.2 Pillar 2 — External Corpus Remediation Contracts (`F-02` & `X-05`, `+0 B` WASM, `+0 B` `P-18`)

#### 3.2.1 `F-02` Targeted Unexported Translator & Replay Fixes (`fusion-gallery-translator.ts` & `replay-corpora-worker.mjs`)

Remains **100% unexported from `packages/kernel/src/index.ts`** (`+0 B` `P-18` App JS, `+0 B` WASM, `F02_MAX_VOL_REL_ERROR = 1e-5` locked, `P-13 = 0`):

1. **Cluster F-A — Multi-Profile Coplanar Pre-Extrude 2D Face Fusion (`43562`, `27029`, `132148`):**
   - Currently, `replay-corpora-worker.mjs` fuses coplanar sketch faces prior to extrusion **only** when `taper !== 0`. On untapered multi-profile `newBody`/`join`/`cut` ops where `expectedSolidCount < profiles.length` (`43562`: `p=32, b=1`, `volRel=1.32e-13`, `bodyCount 3/1`; `27029`: `p=2, b=1`, `bodyCount 3/2`; `132148`: `p=34, b=6`), extruding 32 adjacent faces separately creates internal tangent walls that OCCT `BOPAlgo` leaves as extra solids!
   - **Contract:** Group coplanar profiles sharing a sketch plane and pre-fuse touching planar faces (`booleanFuse(..., 1e-4)`) when `profiles.length > 1` and `expectedSolidCount < profiles.length` (falling back cleanly to per-profile extrude + `robustBooleanFuse` if face union fails or alters area `> 1e-6`, releasing all temp faces in `try/finally`).
2. **Cluster F-B — `TwoSides` Tapered Direction & Extreme Inward-Taper Apex Handling (`57032`, `82614` + `execFail`):**
   - Audit `57032_0124891c_0000` (`TwoSidesFeatureExtentType`, `t = (+0.17, +0.17)`) in Step 0 to verify whether `extent_two.distance` sign or side-2 `draftPrismShape` face-orientation normal causes volume mismatch, and ensure both sides fuse cleanly with `fuzzy = 0 -> 1e-4`!
   - On extreme inward tapers (`82614_a8ef3280_0015`, `t = -1.22 rad = -70°`) where `draftPrismShape` throws because faces collapse to a sharp ridge/apex before `distanceOneMm`: Step 0 tests whether bisecting to exact apex height `h_max` (or lofting planar face to collapsed apex point via `loftWiresShape` with `endVertexId`) matches Fusion STEP within `<= 1e-5` without handle leaks (`Unverified — needs spike`).
3. **Cluster F-C — Untrimmed `EllipticalArc3D` Adjacent to `NurbsCurve3D` (`146721`, `36445`):**
   - Extend `buildUntrimmedEllipticalArcCandidates` in `fusion-gallery-translator.ts` so neighbor endpoint inference reads `control_points[0]` and `control_points[control_points.length - 1]` when an adjacent curve is `NurbsCurve3D` (which omits `start_point`/`end_point` in Fusion Gallery JSON).
4. **Cluster F-D — Multi-Step `Join`/`Cut`/`TwoSides` Body-Tracking Diagnostics (`132271`, `134473`, `34568`, `31360`, `38198`, `23247`, `39389`):**
   - Step 0 read-only diagnostic classifies each of the `8` `bigMiss` + `2` `invalid` designs (`start_extent` offset handling, `Symmetric` `wholeLength` vs `halfLength` detection, `Join` target UUID scoping, and post-boolean opt-in `healImportedShape(<= 1e-3)` on `invalid` solids).

#### 3.2.2 `X-05` Forensic Recovery at `+0 B` WASM (`replay-corpora-worker.mjs` & opt-in `occt-wasm-kernel.ts::healImportedShape`)

Zero weakening of `00000754`'s `1e12 mm` C++ `BRepMesh` guard (`wasm/**` untouched!) and zero weakening of `healImportedShape` `(0, 1e-3]` `RangeError` lock:

1. **`00000436` Per-Solid Diagnostic & Recovery (`+0 B` WASM, `Unverified — needs spike`):**
   - `00000436_7ed996a0bd84455bb89c2e63_step_002.step` contains `6` valid `MANIFOLD_SOLID_BREP`s (`max CARTESIAN_POINT = 500.0 m`, `0` literal `>1e12` coordinates).
   - Step 0 spike inspects `getBoundingBox(solidId)` on each of the `6` solids returned by `unwrapSolids(shapeId)` (`getSubShapes(shapeId, 'solid')`, ALREADY bound in `5.18.6-sjcad.2`!):
     - **Path 1 (Non-solid loose entity triggered `BRepBndLib::Add`):** If all `6/6` unwrapped solids have finite `diag <= 1e12 mm`, re-compound strictly the `6` solids via `makeCompound(solids)` (asserting `solids.length === countStepSolidBodies(stepText)` so **zero solids are ever dropped!**) and tessellate cleanly -> recovers `00000436` (`+1 -> 974/1,000`)!
     - **Path 2 (Specific solid has `VERTEX_LOOP`/`TOROIDAL_SURFACE` `IsOpen` flag):** Test opt-in `fixShape` / `removeDegenerateEdges` / `healFace` (`<= 1e-3 mm`) on that solid; if it still triggers `BRepBndLib::Add::IsOpen()` inside `5.18.6-sjcad.2`'s C++ guard, document honestly that `00000436` requires `BRepBndLib::AddOptimal` in a future `INFRA-WASM-3` and **never drop solids or bypass `1e12 mm`**.
2. **Bounded Opt-In Stage 5 Per-Solid Healing (`occt-wasm-kernel.ts::healImportedShape`, `<= 1e-3 mm` Locked):**
   - In `healImportedShape`, when a multi-solid compound (`solidCount >= 2`, `faceCount <= maxFacesForDeepHeal`) remains `!isValid` after Stages 1–4, unwrap sub-solids via `getSubShapes(handle, 'solid')`, apply bounded `<= 1e-3 mm` `fixShape` / `healSolid` / `sew` ONLY to invalid sub-solids (leaving valid sub-solids untouched!), re-compound via `makeCompound` ONLY if all sub-solids are preserved (`newSolidCount === origSolidCount`) and `isValid(recompounded) === true`, releasing all temporary handles in `try/finally` (`P-13 = 0`).
   - Also inspect `00000432` (`18.97 MB`, `129` faces, `168,305` `CARTESIAN_POINT`s) in Step 0 to verify whether timeout occurs in `STEPControl_Reader` (unrecoverable at `+0 B` WASM) vs `healImportedShape`/`tessellate` (`Unverified — needs spike`).

---

### 3.3 Pillar 3 — Flagship Full Dimensioned 2D Technical Drawings (`D-02` / `G-08`) Architecture

#### 3.3.1 Strict ADR 012 Modular Package Layout (`0` Circular Deps, `0` DOM/Three.js Imports)

All drawing engine code lives strictly inside **`@sjcad/interchange`** (`packages/interchange/src/2d/`), reusing `hlr-projection.ts`, `export-2d-ir.ts`, `svg-exporter.ts`, and `dxf-exporter.ts` with **zero `@sjcad/assembly` import** (receiving `A-07` BOM rows as a plain serializable `DrawingBomRow[]` interface!):

| File Path | Pure-TS (`Q-01`)? | Est. LOC | Responsibility |
| :--- | :---: | :---: | :--- |
| `packages/interchange/src/2d/technical-drawing-schema.ts` *(New)* | **YES** (`100%` pure-TS) | `~220` | Sheet formats (`ISO-A4`, `ISO-A3`, `ANSI-A`, `ANSI-B`), ISO 5455 scale table, section/detail view specs, ISO 129-1 / ASME Y14.5 dimension IR, title block, revision table, plain `DrawingBomRow` IR, validators & normalizers (`EQ-INT-010`) |
| `packages/interchange/src/2d/technical-drawing-layout.ts` *(New)* | **YES** (`100%` pure-TS) | `~480` | ISO 5455 auto-scale solver, sheet border & zones, ISO 128-30 first/third-angle cone symbol, ISO 128-50 45° scanline polygon section hatching, analytical line/arc-circle circular detail clipping & magnification, automatic + user dimension generation & greedy interval-lane collision-free placement, title block / revision / BOM table vector geometry, `Export2DDocument` & 1:1 SVG emitter (`EQ-INT-010`) |
| `packages/interchange/src/2d/pdf-writer.ts` *(New)* | **YES** (`100%` pure-TS, **`0` npm deps**) | `~250` | Deterministic PDF 1.4 vector generator (`PT_PER_MM = 72 / 25.4`, exact `xref` byte offsets, built-in `/Helvetica` & `/Helvetica-Bold`, exact dash patterns, filled arrowheads, `<= 30°` cubic Bézier arc conversion, zero timestamps -> `100%` `K-08` byte-identical) + independent read-back PDF parser (`parsePdf14Metrics` for unit/metrology self-verification!) (`EQ-INT-011`) |
| `packages/interchange/src/2d/technical-drawing-brep.ts` *(New)* | No (uses `BRepKernel` port) | `~230` | Thin `BRepKernel` orchestrator: invokes `projectShapeHlr` (`D-01` helper reuse) for orthographic views, `splitShapeWithPlane` inside `try/finally` (`P-13 = 0`) for planar section view `A-A` + coplanar cut-face boundary extraction, auto-extracts cylindrical hole/boss `Ø` & planar overall dimensions from HLR curves + `getFaceSurfaceData`, delegates sheet composition to `technical-drawing-layout.ts` and `pdf-writer.ts` |

#### 3.3.2 Exact TypeScript Data Contracts (`packages/interchange/src/2d/technical-drawing-schema.ts`)

```ts
import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';
import type { ProjectionAngleConvention, StandardViewName } from './hlr-projection.js';

export type DrawingSheetFormatId = 'ISO-A4' | 'ISO-A3' | 'ANSI-A' | 'ANSI-B';
export type DrawingSheetOrientation = 'landscape' | 'portrait';
export type DrawingDisplayUnit = 'mm' | 'um' | 'in';

export interface DrawingSheetDimensionsMm {
  readonly format: DrawingSheetFormatId;
  readonly orientation: DrawingSheetOrientation;
  readonly widthMm: number;   // e.g. ISO-A4 landscape: 297 x 210; ISO-A3: 420 x 297; ANSI-A: 279.4 x 215.9; ANSI-B: 431.8 x 279.4
  readonly heightMm: number;
  readonly marginMm: number;  // ISO 5457 / ASME Y14.1 border margin (default 10 mm)
}

/** ISO 5455 canonical engineering drawing scales (paperMm / modelMm). */
export const ISO_5455_SCALES: readonly number[] = Object.freeze([
  10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01,
]);

export interface SectionViewSpec {
  readonly label: string; // e.g. 'A' -> renders 'SECTION A-A'
  readonly parentView: StandardViewName;
  /** Cutting plane origin in 3D canonical mm. */
  readonly planeOriginMm: Vec3;
  /** Unit cutting plane normal in 3D canonical mm (pointing toward discarded half-space; viewing direction = -planeNormal). */
  readonly planeNormal: Vec3;
  /** Optional hatching pitch in sheet mm (default 3.0 mm; ISO 128-50 45° ANSI-31). */
  readonly hatchSpacingMm?: number | undefined;
  readonly hatchAngleDeg?: number | undefined; // default 45
}

export interface DetailViewSpec {
  readonly label: string; // e.g. 'B' -> renders 'DETAIL B (2:1)'
  readonly parentView: StandardViewName;
  /** Center in parent view's raw 2D model coordinates (mm). */
  readonly centerModelMm: Vec2;
  /** Circular clip radius in parent view's raw 2D model coordinates (mm, > 0). */
  readonly radiusModelMm: number;
  /** Magnification multiplier relative to base sheet scale (default 2, e.g. 2x, 5x, 10x). */
  readonly scaleMultiplier?: number | undefined;
}

export type DrawingDimensionKind =
  | 'linear-h'
  | 'linear-v'
  | 'aligned'
  | 'diameter'
  | 'radius'
  | 'angular';

export interface DrawingDimensionSpec {
  readonly id: string;
  readonly viewId: string; // e.g. 'front', 'top', 'right', 'section-A', 'detail-B'
  readonly kind: DrawingDimensionKind;
  /** Anchor points in raw 2D view model coordinates (canonical mm). */
  readonly p1ModelMm: Vec2;
  readonly p2ModelMm?: Vec2 | undefined;
  readonly centerModelMm?: Vec2 | undefined;
  /** Exact measured value in canonical mm (or radians for 'angular'). */
  readonly valueCanonical: number;
  /** Optional symmetric/asymmetric tolerance or ISO 286 fit callout (e.g. 'H7', '+0.015/-0.000'). */
  readonly toleranceText?: string | undefined;
  readonly prefix?: string | undefined; // e.g. 'Ø', 'R', '2x Ø'
  readonly side?: 'top' | 'bottom' | 'left' | 'right' | undefined;
}

export interface DrawingTitleBlockSpec {
  readonly title: string;
  readonly partNumber: string;
  readonly revision: string;
  readonly material: string;
  readonly author?: string | undefined;
  readonly dateIso?: string | undefined; // Explicit caller string; defaults to deterministic 'UNRELEASED' (never Date.now() -> K-08!)
  readonly sheetNumber?: number | undefined;
  readonly sheetTotal?: number | undefined;
  readonly notes?: readonly string[] | undefined;
}

export interface DrawingRevisionRow {
  readonly rev: string;
  readonly description: string;
  readonly date: string;
  readonly author: string;
}

/** Plain serializable BOM row compatible with `@sjcad/assembly` A-07 BOM (zero package coupling!). */
export interface DrawingBomRow {
  readonly itemNumber: number;
  readonly partNumber: string;
  readonly description: string;
  readonly material: string;
  readonly quantity: number;
  readonly massGrams?: number | undefined;
}

export interface TechnicalDrawingOptions {
  readonly precisionProfile: PrecisionProfileId;
  readonly displayUnit?: DrawingDisplayUnit | undefined; // default 'mm'
  readonly sheetFormat?: DrawingSheetFormatId | undefined; // default 'ISO-A3'
  readonly orientation?: DrawingSheetOrientation | undefined; // default 'landscape'
  readonly projectionConvention?: ProjectionAngleConvention | undefined; // default 'third-angle'
  /** Explicit scale (paperMm/modelMm) or 'auto' (largest ISO 5455 scale fitting all views + margins). */
  readonly scale?: number | 'auto' | undefined;
  readonly views?: readonly StandardViewName[] | undefined; // default ['front', 'top', 'right', 'iso']
  readonly includeHiddenLines?: boolean | undefined; // default true
  readonly includeCenterlines?: boolean | undefined; // default true
  readonly autoDimensions?: boolean | undefined; // default true
  readonly userDimensions?: readonly DrawingDimensionSpec[] | undefined;
  readonly sectionView?: SectionViewSpec | undefined;
  readonly detailView?: DetailViewSpec | undefined;
  readonly titleBlock: DrawingTitleBlockSpec;
  readonly revisions?: readonly DrawingRevisionRow[] | undefined;
  readonly bomRows?: readonly DrawingBomRow[] | undefined;
}

export interface TechnicalDrawingArtifact {
  readonly sheet: DrawingSheetDimensionsMm;
  readonly resolvedScale: number;
  readonly scaleLabel: string; // e.g. '1:1', '2:1', '1:2'
  readonly displayUnit: DrawingDisplayUnit;
  readonly projectionConvention: ProjectionAngleConvention;
  readonly viewCount: number;
  readonly dimensionCount: number;
  readonly sectionHatchLineCount: number;
  readonly bomRowCount: number;
  readonly document2D: Export2DDocument; // 1:1 sheet-mm Export2DDocument (feeds exportToDxf / exportToSvg directly!)
  readonly svg: string;                  // 1:1 true-scale sheet-mm SVG
  readonly dxf: string;                  // 1:1 true-scale AC1015 DXF
  readonly pdfBytes: Uint8Array;         // 1:1 true-scale deterministic PDF 1.4 bytes (K-08!)
}
```

#### 3.3.3 Worker RPC (`52 -> 52` Unchanged!), Zero-Copy Transfer, Undo/Redo & UI Mount Contract

- **Worker RPCs (`packages/app/src/worker/protocol.ts` — ZERO New RPC Pairs, `52 -> 52`):**
  - Extend `HlrPackageExportFormat` (`protocol.ts`) with `'drawing-svg' | 'drawing-dxf' | 'drawing-pdf'`.
  - Add optional `readonly drawingSheet?: TechnicalDrawingRequestParams | undefined` on `HlrPreviewRequestParams` (when omitted, existing `D-01` quick HLR preview behaves 100% identically!).
  - When `drawingSheet.enabled === true`: `GENERATE_HLR_PREVIEW` invokes `generateTechnicalDrawing(...)` off-thread in `cad.worker.ts` (automatically attaching `activeAssembly` `A-07` BOM rows when `source === 'active-assembly'`!), returning the lightweight SVG preview string + counts; `EXPORT_HLR_OR_SETUP_PACKAGE` returns `drawing-pdf` via zero-copy `Uint8Array` `Transferable` (`[result.bytes.buffer]`, `P-13 = 0`, `P-17 = 0`).
- **Undo/Redo Determinism:** Technical Drawing sheet parameters are non-destructive read-only presentation/export projections over `DocumentSession` / `activeAssembly` (identical to `D-01` HLR & `OR-15` Verifier), mutating zero B-Rep document history while preserving deterministic state hashes (`F-07`/`F-08`).
- **UI Mount (`packages/app/src/ui/machinery-panel.ts` — `18/19` Historical Golden Dirs Guaranteed `0.0000%` Untouched!):**
  - Mount a compact **`DIMENSIONED DRAWING SHEET (D-02)`** section at the **bottom** of `this.#hlrPane` (below `1:1 MULTI-VIEW DRAWING & DRO PACKAGE`), reusing `mach-hlr-source`, `mach-hlr-convention`, `mach-hlr-view-*`, `mach-hlr-hidden-checkbox`, and `mach-hlr-svg-preview`!
  - Controls (all `<select>` options externalized in `shop-catalogs-v1.json::uiSelectOptions`, `+0 B` JS!):
    - Sheet format (`ISO-A4`, `ISO-A3`, `ANSI-A`, `ANSI-B`), Scale (`Auto (ISO 5455)`, `1:1`, `2:1`, `5:1`, `1:2`, `1:5`), Toggle `Auto Dimensions` (default checked), Toggle `Section A-A` (with plane axis `X`/`Y`/`Z` + offset input in active `mm`/`µm`/`in` unit with **`0.000 µm` round-trip drift**!), Toggle `Detail B (2:1)` (with center/radius), compact Title/Part#/Rev inputs, `Generate Drawing Sheet (D-02)` button, and 3 export buttons: **`Export Drawing PDF (1:1)`**, **`Export Drawing SVG`**, **`Export Drawing DXF`**.
  - **Golden Impact Audit:** Strictly `18/19` historical golden directories (`01`–`09`, `11`–`19`) NEVER open `MachineryPanel` -> guaranteed **`0.0000%` (`0 px`) untouched**! Only `10-w6-mates-sheet-metal-hlr/10-04.png` renders `mach-hlr-pane` scrolled to top — putting the new section below the 720px fold keeps the visible controls identical (at most a minor scrollbar thumb delta on `10-04.png`, or wrap the new `D-02` section in a collapsible `<details data-testid="mach-d02-details">` closed by default so `10-04.png` only shows one clean single-line summary below the fold — verify exact `pngjs` diff in Track D!).
- **`OR-14` Hover-Help (`+0 B` JS):** Register all new interactive `INTERACTIVE_TAGS` `data-testid`s lexicographically in `packages/app/public/knowledge/hover-help-v1.json` (`100%` static + live-DOM CI gate, `0` orphans).

#### 3.3.4 `ADR 011` §8 Amendment — Promoting `D-02` (`DECLARED-GAP -> MUST-MATCH`)

Mirroring `S-06`'s Wave 10 promotion (`ADR 020`), Wave 17 amends `ADR 011` §8 & §9 and `packages/kernel/src/bench/metric-registry.ts` (`L1642-1657`):
- **`D-02`:** `tier: 'MUST_MATCH'`, `gate: 'verify'`, `unit: 'mm'`, `comparator: 'lte'`, `target: 1e-4`, `targetSummary: 'Orthographic + section A-A + detail B + ISO 129-1 dims + title block + BOM; pos err <= 1e-4 mm; 1:1 PDF/SVG/DXF K-08 identical'`, `milestone: 'Wave 17'` (removing `gapReason`).
- Registry invariants update cleanly in `packages/kernel/tests/bench-registry.test.ts` & `packages/kernel/scripts/run-benchmarks.mjs`: **`81 MUST-MATCH | 25 BEAT | 6 DECLARED-GAP`** (`75 verify | 26 bench | 11 report_only`, `112` total metrics), lifting measured Scorecard coverage to **`107 / 112`** (`79/81` Parity PASS + `25/25` Lead PASS `100%`).

---

### 3.4 Pillar 4 — `OR-18` Platform & Science Manual Sync (`58 -> 60` `EQ-*`, `"1.5.0" -> "1.6.0"`, `+0 B` `P-18`)

Verified against `/tmp/sjcad-plan-wave-17/docs/manual/formula-registry.json` (`58` existing formulas across `12` prefixes; `EQ-INT-001..009` exist, so **`EQ-INT-010`** and **`EQ-INT-011`** are 100% collision-free!):

| New `EQ-*` ID | Chapter | Provenance | `sourceFiles` | `exportedSymbols` | `benchmarks` | `verificationTests` |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| **`EQ-INT-010`** | `06` | `exact-analytical` | `packages/interchange/src/2d/technical-drawing-schema.ts`, `packages/interchange/src/2d/technical-drawing-layout.ts`, `packages/interchange/src/2d/technical-drawing-brep.ts` | `ISO_5455_SCALES`, `resolveAutoDrawingScale`, `generateSectionHatchLines`, `clipCurvesToDetailCircle`, `packDimensionLanes`, `composeTechnicalDrawingSheet`, `generateTechnicalDrawing` | `D-01`, `D-02`, `K-08` | `packages/interchange/tests/2d/technical-drawing-pure.test.ts`, `packages/interchange/tests/2d/technical-drawing-brep.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-INT-011`** | `06` | `normative` | `packages/interchange/src/2d/pdf-writer.ts` | `PDF_PT_PER_MM`, `mmToPdfPt`, `arcToCubicBeziers`, `writeVectorPdf14`, `parsePdf14Metrics` | `D-02`, `K-08` | `packages/interchange/tests/2d/pdf-writer.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |

- **Manual Files Touched (`+0 B` `P-18`):**
  1. `docs/manual/formula-registry.json`: bump `platformVersion: "1.5.0" -> "1.6.0"`, append `EQ-INT-010` and `EQ-INT-011` (`58 -> 60` `EQ-*`).
  2. `docs/manual/README.md`: `v1.5.0 -> v1.6.0`, `58 -> 60` `EQ-*`, add `D-02` Technical Drawings + 1:1 PDF 1.4 to Chapter `06` index row.
  3. `docs/manual/01-platform-architecture-and-precision.md`: confirm `FeatureKind = 26`, Worker RPCs = `52` (unchanged), `occt-wasm@5.18.6-sjcad.2` (`+0 B`), and `81/25/6` Scorecard parity promotion (`D-02`).
  4. `docs/manual/04-assemblies-machinery-and-sheet-metal.md`: cross-reference `D-02` Dimensioned Technical Drawing Sheet & `A-07` BOM table integration in the Machinery Workbench `HLR 2D Drawing` tab.
  5. `docs/manual/06-interchange-and-physical-manufacturing.md`: append **§9 Dimensioned 2D Technical Drawings (`EQ-INT-010`, `D-02` / `G-08`)** and **§10 Deterministic 1:1 True-Scale PDF 1.4 Vector Engine (`EQ-INT-011`, `K-08`)**.
  6. `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`: update `58 -> 60` `EQ-*` and append **`2` new diagnostic rows** (1: printed PDF scales to 96% instead of 100% -> disable printer "Fit to Page" / print at "Actual Size 100%" and verify against `50.00 mm` scale bar; 2: section view `A-A` produces empty hatch -> cutting plane misses solid bounding box, adjust plane offset inside `[min, max]` along plane normal).
  7. `packages/app/tests/manual-science-audit.test.ts`: assert `60` `EQ-*`, `"1.6.0"`, live `<= 1e-12` `PDF_PT_PER_MM = 72/25.4` & cubic Bézier radial error `<= 1e-6 * R`, live `<= 1e-9 mm` 45° scanline hatch area & detail circle clip proofs, and deterministic zero-CDN `dist/manual.html` (`16/16` `manual:audit`).

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Exact 1:1 True-Scale PDF 1.4 Mathematics (`EQ-INT-011`, ISO 32000-1)

1. **Exact Millimeter-to-Point Conversion (`PDF_PT_PER_MM`):**
   By ISO 32000-1 (`1 pt = 1/72 in`, exact international inch `1 in = 25.4 mm`):
   $$\text{PT\_PER\_MM} = \frac{72}{25.4} = \frac{360}{127} \approx 2.8346456692913384\text{ pt/mm}$$
   For any sheet of size $(W_{\text{mm}}, H_{\text{mm}})$ (e.g., ISO-A4 landscape $297 \times 210\text{ mm} \to [0,\; 0,\; 841.889764,\; 595.275591]\text{ pt}$), the PDF `/MediaBox` is `[0 0 W_pt H_pt]` and every canonical sheet point $(x_{\text{mm}}, y_{\text{mm}})$ (bottom-left origin, `+Y` up — matching CAD natively with zero Y-flip error!) maps via:
   $$(x_{\text{pt}}, y_{\text{pt}}) = \left(x_{\text{mm}} \cdot \frac{72}{25.4},\; y_{\text{mm}} \cdot \frac{72}{25.4}\right)$$
2. **Exact Cubic Bézier Circular Arc Conversion (`arcToCubicBeziers`):**
   Every circular arc of radius $R$ and sweep $\Delta\theta$ is subdivided into $N = \max\!\left(1, \lceil |\Delta\theta| / (\pi/6) \rceil\right)$ sub-arcs of sweep $|\delta| \le 30^\circ$ ($\pi/6\text{ rad}$), each represented by exact tangent-matching cubic Bézier handle length:
   $$k(\delta) = \frac{4}{3}\tan\!\left(\frac{\delta}{4}\right)$$
   At $|\delta| \le \pi/6$, the maximum radial deviation from the true circle is:
   $$\frac{\Delta R_{\max}}{R} = \left|\sqrt{\left(\frac{1 + \cos\delta}{2} + \frac{3}{8}k(\delta)\sin\delta\right)^2 + \cdots} - 1\right| \approx \frac{4}{27}\sin^6\!\left(\frac{\delta}{4}\right) \le 3.5 \times 10^{-7}$$
   — i.e., **$\le 0.035\text{ µm}$ on a $100\text{ mm}$ circle** (3,000× tighter than `D-02`'s `1e-4 mm` target and 140× tighter than an Elegoo Saturn 4 Ultra `19 µm` pixel)!
3. **Deterministic Byte-Identical `xref` Serialization (`K-08`):**
   - Strictly ASCII/UTF-8 byte-counted objects (`%PDF-1.4\n`), `0` wall-clock `/CreationDate` or `/ModDate`, `0` random `/ID`, `4`-decimal-place fixed-point formatting (`normalizeZero` eliminating `-0.0000`), and exact 10-digit zero-padded byte offsets in `xref` (`0000000000 65535 f \n` + `NNNNNNNNNN 00000 n \n`) -> **`100%` byte-identical SHA-256 across 3 runs & Linux/macOS/Windows (`E-02`)**!

### 4.2 Technical Drawing Algorithms (`EQ-INT-010`, ISO 128 / ISO 129-1 / ISO 5455 / ASME Y14.5)

1. **ISO 5455 Standard Auto-Scale Solver (`resolveAutoDrawingScale`):**
   Given usable drawing area $(W_{\text{use}}, H_{\text{use}})$ (sheet minus `2 * marginMm` minus reserved title-block/BOM band) and raw unscaled multi-view layout span $(W_{\text{raw}}, H_{\text{raw}})$ plus inter-view gaps:
   $$s_{\max} = \min\!\left(\frac{W_{\text{use}}}{W_{\text{raw}}},\; \frac{H_{\text{use}}}{H_{\text{raw}}}\right), \qquad s^* = \max\{\,s \in \text{ISO\_5455\_SCALES} \mid s \le 0.88\,s_{\max}\,\}$$
   (The `0.88` factor reserves explicit perimeter margin for dimension lanes and view labels so dimensions never collide with the sheet border.)
2. **Planar B-Rep Section Cut & ISO 128-50 45° Scanline Hatching (`generateSectionHatchLines`):**
   - Invokes `kernel.splitShapeWithPlane(shapeId, planeOriginMm, planeNormal)` inside `try/finally` (`P-13 = 0`).
   - Selects kept half-space solid(s) satisfying `(centroid - planeOrigin) · planeNormal < 0` (viewing direction `viewDir = planeNormal` looking into the cut face!).
   - Projects kept solid via `projectShapeHlr` AND identifies exact planar cut faces whose `getFaceSurfaceData` is `'plane'` with `|n_f · planeNormal| >= 1 - 1e-5` and `|(p_f - planeOrigin) · planeNormal| <= 1e-3`.
   - Extracts outer + inner hole polygon loops of each cut face in section-view 2D `(u, v)`, rotates vertices by $-\alpha$ ($\alpha = 45^\circ$ default), intersects horizontal scanlines $y_k = y_{\min} + (k + 0.5) p_{\text{hatch}}$ using exact even-odd sorting across outer + hole edges (handling arbitrary concave pockets & through-holes cleanly!), and rotates clipped interior segments back by $+\alpha$!
3. **Analytical Circular Detail Clipping & Magnification (`clipCurvesToDetailCircle`):**
   - For circle $(c_x, c_y, R_{\text{clip}})$ in parent view model coords:
     - **Line segment $P(t) = A + t(B - A)$:** solves exact quadratic $\|A - C + tD\|^2 = R_{\text{clip}}^2$ for $t \in [0, 1]$ (`<= 1e-12 mm` boundary accuracy).
     - **Circle/Arc:** solves exact circle-circle radical-axis intersection to extract interior sub-arc(s) with exact start/sweep angles (`<= 1e-12 mm`).
     - **B-Spline/Polyline:** subdivides to profile chord tolerance (`getCurveApproxToleranceMm`) and clips segments analytically.
   - Maps clipped curves into Detail `B` view frame by `q = detailCenter + scaleDetail * (p - centerModelMm)`.
4. **Collision-Free Greedy Interval-Lane Dimension Packing (`packDimensionLanes`):**
   - Groups dimensions per `(viewId, side)` (`top`/`bottom`/`left`/`right`).
   - Each dimension spans an axial interval $[a_i - p_{\text{pad}}, b_i + p_{\text{pad}}]$ (expanding to fit rendered text width `textChars * 0.62 * fontHeightMm`).
   - Sorts intervals by span length ascending (innermost detail dimensions closest to part, overall dimensions outermost — matching ISO 129-1 §5.3 & ASME Y14.5!) and assigns lowest non-overlapping lane $k \in \{0, 1, 2, \dots\}$ at offset $d_k = d_{\text{base}} + k \cdot d_{\text{pitch}}$ (`d_base = 8.0 mm`, `d_pitch = 7.0 mm`), guaranteeing **zero overlapping dimension lines or colliding text labels**.
5. **UI Unit Parity (`mm`/`µm`/`in`):**
   - Canonical geometry & PDF/SVG/DXF sheet coordinates stay strictly in IEEE-754 `mm`; dimension value text formats cleanly in `'mm'` (`25.00`), `'um'` (`25000.0`), or `'in'` (`0.9843`, exact `/ 25.4`) with `0.000 µm` round-trip drift.

---

## 5. Golden Verification Strategy

1. **Pillar 1 (`Q-01` `84`-Shard CI Closure):**
   - Unit partition & `@anchor` verification in `packages/kernel/tests/w11-group-q-tools.test.ts`: confirms `0` gaps, `0` overlaps, `100%` `stryker.config.json::mutate` file coverage across all `6` packages (`100` pure modules), and exact `resolveShardMutatePatterns` resolution across all `84` shards.
   - Local Track A Stryker mutant-count parity proof (`sum(splitShard.totalMutants) === unsplitFile.totalMutants`, `0` RuntimeErrors) on every newly split file (`document-session.ts`, `document-persistence.ts`, `feature-schema.ts`, `knife-kinematics.ts`, `export-2d-ir.ts`, `dxf-exporter.ts`, `milling-25d.ts`, `tridexel-collision.ts`, `gcode-core.ts`, `backplot-verifier.ts`, `squish-back.ts`).
   - Stage Close live 2-vCPU GitHub Actions `mutation.yml` run: **`84 / 84` shards PASS strictly `<= 45.00 min`**, **`0` timeouts**, **`0` desktop fallback shards**, **`0` RuntimeErrors**, strict Layer A + Layer B guard PASS, all `6/6` package floors PASS (`kernel >= 58%`, `interchange >= 36%`, `leather >= 36%`, `horology >= 33%`, `assembly >= 59%`, `cam >= 25%`).
2. **Pillar 2 (`F-02`, `X-05`, `X-03`):**
   - Offline synthetic unit & negative-control tests in `packages/kernel/tests/bench-fusion-remediation.test.ts` and `packages/kernel/tests/step-healing.test.ts` (coplanar multi-profile pre-extrude fusion `volRel <= 1e-8`, `TwoSides` tapered frustum, untrimmed `EllipticalArc3D` + `NurbsCurve3D`, multi-solid Stage 5 per-solid healing `<= 1e-3 mm` + `RangeError` negative control, `P-13 = 0`, `0` network calls).
   - Desktop read-only cached corpora replay: `X-03 = 5/5 PASS (<= 1e-6)`, `F-02 >= 1,682/1,725 (97.51%+, 0 regressions on 1,674 passing, 0 crashes, 0 leaks, 1e-5 locked)`, `X-05 >= 974/1,000 (97.40%+, 0 WASM crashes, 0 leaks, 00000754 guard intact)`, `git ls-files .corpus-cache/ = 0`.
3. **Pillar 3 (`D-02` Full Dimensioned 2D Technical Drawings — New `MUST-MATCH` `verify` Gate):**
   - `packages/interchange/tests/2d/pdf-writer.test.ts` (`>= 95%` V8 lines, `>= 65%` Stryker): exact `/MediaBox` pt-vs-mm check (`|W_pt / (72/25.4) - 297.0| <= 1e-9 mm` on ISO-A4), `xref` byte-offset integrity verified by independent `parsePdf14Metrics`, cubic Bézier circle radial accuracy `<= 1e-6 * R`, `K-08` 3-run byte-identical SHA-256, and adversarial negative controls (invalid dimensions/non-finite coords throw `RangeError`).
   - `packages/interchange/tests/2d/technical-drawing-pure.test.ts` (pure-TS, `>= 92%` V8 lines, `>= 65%` Stryker) & `packages/interchange/tests/2d/technical-drawing-brep.test.ts` (`D-02 ` test prefixes wired into `run-benchmarks.mjs`!):
     - Analytical `100 × 60 × 40 mm` machined block with `Ø20 mm` through-bore and `R5 mm` fillet -> verifies orthographic view bounds `<= 1e-4 mm`, planar `A-A` section cut through bore generates exact 2-region 45° hatch excluding the `Ø20 mm` bore cavity (`0` hatch lines crossing the bore!), `DETAIL B (2:1)` clips analytically to radius `R` with `0` segments outside clip circle, auto-dimensions emit exact `100.00`, `60.00`, `40.00`, `Ø20.00` (`mm`/`µm`/`in` `0.000 µm` parity), `0` overlapping dimension lanes, ISO-A3 border + title block + `A-07` BOM table rows present, `K-08` 3-run byte-identical SVG/DXF/PDF, `auditDxf` `0` errors, and `P-13 = 0`!
   - `packages/app/e2e/w17-technical-drawings.spec.ts` (`<= 20 s`): generates dimensioned `D-02` sheet with `Section A-A` + `Detail B` + `A-07` BOM in browser Web Worker, downloads & verifies `PDF 1.4` (`%PDF-1.4` header + exact `/MediaBox`), `SVG`, and `DXF`, tests `mm`/`µm`/`in` unit switch, verifies `E-01` offline SW, `0` console/page/WebGL errors.
   - **Layer 2 Script `20`** (`packages/app/handson/scripts/20-w17-technical-drawings.handson.ts`, `0` hooks, `PROVED_FAIL`, dedicated atomic golden commit): verifies real interactive user workflow for `D-02` drawing sheet generation & preview (`18/19` historical golden dirs `0.0000%` untouched!).
4. **Pillar 4 (`OR-18`):** `npm run manual:audit` (`16/16` PASS, `60` `EQ-*`, `"1.6.0"`), `npm run manual:build` (byte-deterministic, `0` CDN).

---

## 6. Risks, Unknowns & Proposed ADR Outline (`ADR 029`) for Adams (`@adams`)

### 6.1 Explicit Risks & `Unverified — needs spike` Register

1. **`P-18` App JS Headroom (`481,606 B` Baseline, `18,394 B` Reserve -> `@hamilton` `A13` Gate):** Gross `D-02` JS cost is estimated at `+5.5–8.5 KB` Br11 (`~487–490 KB` before `W16-R1` 2-pass refresh, staying `<= 495,000 B` Hard Cap / `<= 490,000 B` Target!). **Open coordination question for `@hamilton`:** Confirm in `A13` whether `18,394 B` reserve allows **NO MANDATORY STAGE 0** (relying solely on Phase 17B's 2-pass `W16-R1` refresh + `shop-catalogs-v1.json::uiSelectOptions`) OR requires a targeted Stage 0 reclamation first.
2. **`00000436` Per-Solid `BRepBndLib` Behavior (`Unverified — needs spike`):** Must be measured in Track B Step 0 on desktop under `occt-wasm@5.18.6-sjcad.2`. If an individual solid inside `00000436` trips `bbox.IsOpen()`, do NOT drop solids; defer `BRepBndLib::AddOptimal` to a future `INFRA-WASM-3`.
3. **`F-02` Tail Ceiling & `X-05` Stage 5 Per-Solid Heal Yield (`Unverified — needs spike`):** Exact lifts (`+8..+14` `F-02`, `+1..+6` `X-05`) require Track B Step 0 read-only desktop profiling on `.corpus-cache/`.
4. **Live 2-vCPU CI `84`-Shard Timing (`Unverified — needs spike`):** Projected `<= 39 min` per shard on GitHub Actions `ubuntu-latest` (`2 vCPU`) must be verified empirically in Stage Close's live `mutation.yml` dispatch (`84/84 <= 45.00 min`, `0` desktop fallbacks).
5. **`10-04.png` Scrollbar Check (`Unverified — needs spike`):** Verify in Phase 17B Track D whether wrapping the new `D-02` section inside `<details data-testid="mach-d02-details">` below `1:1 MULTI-VIEW DRAWING & DRO PACKAGE` yields `0.0000%` drift on `10-04.png` or needs a scoped atomic refresh strictly on `10-04.png` (with `y`/viewport `0.0000%` proof and `18/19` other golden dirs `100%` untouched).

### 6.2 Proposed `ADR 029` Outline for Adams (`@adams`) — Pairwise-Disjoint Wave 17 Topology (`A ∩ B = A ∩ C = B ∩ C = ∅`)

1. ***(Conditional)* Stage 0 (`W17-STAGE0-P18-RECLAMATION`):** Execute **ONLY IF** Hamilton's `A13` requires `P-18` Stage 0 reclamation; otherwise proceed directly to **Phase 17A**!
2. **Phase 17A (3 Parallel Pairwise-Disjoint Tracks off `main`, `A ∩ B = A ∩ C = B ∩ C = ∅`):**
   - **Track A (`W17-Q01-CI-CLOSURE`, `feat/wave-17-track-a`, `+0 B` `P-18`):** `#executeFeatureCommand`/`#executeParameterCommand`/`#executeConfigurationCommand` extraction (`document-session.ts`), `assertAdvancedFeatureParamsRuntimeShape` extraction (`document-persistence.ts`), `tests/infra-wasm-2-direct-edit.test.ts` exclusion (`packages/kernel/vitest.stryker.config.ts`), `66 -> 83` canonical `@<symbol>` shards in `.github/workflows/mutation.yml` & `scripts/run-mutation-summary.mjs`, and `w11-group-q-tools.test.ts` parity tests.
   - **Track B (`W17-CORPUS-PARITY`, `feat/wave-17-track-b`, `+0 B` WASM, `<= +500 B` `P-18`):** Step 0 desktop diagnostic + targeted `F-02` fixes (`fusion-gallery-translator.ts`, `replay-corpora-worker.mjs`, `bench-fusion-remediation.test.ts`) + `X-05` `00000436` / Stage 5 per-solid healing (`occt-wasm-kernel.ts::healImportedShape`, `step-healing.test.ts`). *(Zero touches to `document-session.ts`, `document-persistence.ts`, `mutation.yml`, or `packages/interchange/**` -> strictly disjoint from A & C!)*
   - **Track C (`W17-D02-DRAWINGS-CORE`, `feat/wave-17-track-c`, `+0 B` WASM, `0` npm deps):** Pure-TS `packages/interchange/src/2d/{technical-drawing-schema,technical-drawing-layout,pdf-writer}.ts` + `technical-drawing-brep.ts` + `packages/interchange/tests/2d/{pdf-writer,technical-drawing-pure,technical-drawing-brep}.test.ts` (`>= 92%` V8 lines, `>= 65%` Stryker, `D-02 ` verify suite, `K-08` PDF/SVG/DXF determinism, `P-13 = 0`). *(Does NOT touch `packages/interchange/src/index.ts`, `stryker.config.json`, `metric-registry.ts`, or `packages/app/**` -> strictly disjoint from A & B!)*
3. **Phase 17B (`W17-APP-INTEGRATION-AND-V1-6`, `feat/wave-17-track-d`, Sole Integrator off post-17A `main`, `17B-a`/`17B-b` 70% valve):**
   - Export `technical-drawing-*` & `pdf-writer` from `packages/interchange/src/{2d/index.ts,index.ts}` (`0` `TS2308`).
   - Add `3` pure-TS `D-02` modules (`97 -> 100` pure modules) to `packages/interchange/stryker.config.json` & `interchange-2d-drawing-pdf` (`83 -> 84` shards) in `mutation.yml` / `run-mutation-summary.mjs` / `w11-group-q-tools.test.ts`.
   - Promote **`D-02` `DECLARED-GAP -> MUST-MATCH`** in `metric-registry.ts`, `run-benchmarks.mjs`, `bench-registry.test.ts`, and `ADR 011` §8/§9 (`80/25/7 -> 81/25/6`).
   - Wire `drawingSheet` + `'drawing-pdf'|'drawing-svg'|'drawing-dxf'` through existing `GENERATE_HLR_PREVIEW` / `EXPORT_HLR_OR_SETUP_PACKAGE` (`52 -> 52` RPCs), mount `D-02` controls in `machinery-panel.ts` (`mm`/`µm`/`in` `0.000 µm` parity), sync `OR-14` `hover-help-v1.json` (`100%`), run 2-pass `W16-R1` refresh if needed (`P-18 <= 495,000 B` Hard / `<= 490,000 B` Target), sync `OR-18` (`58 -> 60` `EQ-INT-010`/`EQ-INT-011`, `"1.6.0"`, `16/16` `manual:audit`), ship `w17-technical-drawings.spec.ts` + Layer 2 Script `20`.
4. **Stage Close (`chore/wave-17-close` -> annotated tag `v1.6.0`):** Full desktop `verify`, `manual:audit`, `Q-02`, **live 2-vCPU CI `84`-shard `Q-01` run (`84/84 <= 45.00 min`, `0` timeouts, `0` desktop fallbacks)**, live 3-OS `E-02` parity, fresh desktop cached corpora (`X-03`/`F-02`/`X-05`), Layer 2 `01`–`20`, `bench --check-regression` vs `v1.5.0` (`71badc2`/`8212fbd`, `107/112` Scorecard `81/25/6`), uniform `1.5.0 -> 1.6.0` bump, Dual `@jay` + `@hamilton` (`Brief H13`) Sign-Off, merge & cut `v1.6.0`.
