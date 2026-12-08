# R23 — Wave 20 (`v1.9.0`) Research Specification: Bundled `INFRA-WASM-3` (`occt-wasm@5.18.6-sjcad.3`), Full `X-04` STEP AP242 Semantic PMI Promotion (`DECLARED-GAP -> MUST-MATCH`, `83/25/4`, `109/112` Scorecard), `BRepBndLib::AddOptimal` (`00000436`) & Trimmed-Surface Guard (`00000533`/`00000997`), `Q-01` Fleet Margin (`93 -> 94 -> 95` Shards & `@sjcad/interchange 46% -> 48%`), `INBOX.md` `D-02` UX Unification, and `OR-18` Manual Sync (`64 -> 65` `EQ-*`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-08`
- **Target Release:** **Wave 20 (`v1.9.0`)** — branched cleanly off `origin/main` `3c3f3f1` (annotated tag **`v1.8.0`**, integrated code commit `24a76b6`, release bump `88bd256`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(currently `82/25/5`; proposed Wave 20 amendment `83/25/4` promoting `X-04`)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 014`](../decisions/014-custom-occt-wasm-and-wave-4-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 028`](../decisions/028-wave-16-v1-5-architecture.md) *(lean `INFRA-WASM-2` precedent)*, [`ADR 031`](../decisions/031-wave-19-v1-8-architecture.md) *(Wave 19 `D-02` Phase 2 canonical GD&T/Datum IR)*, [`R22`](./R22-wave-19-v1-8-scope.md)
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 20 `P-18` headroom, WASM supply-chain, and shop-metrology analysis (`docs/analysis/A16-wave-20-p18-wasm-and-v1-9-metrology.md`). At `v1.8.0` (`88bd256` / `24a76b6`), **`P-18 = 488,133 B / 500,000 B`** (`11,867 B` reserve below immutable `500,000 B`, `1,867 B` below `490,000 B` Target across strictly `3` `.js` assets: `cad.worker-DRtGMvyl.js = 323,938 B`, `index-WPlAoJZT.js = 141,314 B`, `occt-wasm-DjDGCupl.js = 22,881 B`; **`4,625,179 B` WASM** `occt-wasm@5.18.6-sjcad.2` [`174,821 B` below `4.800 MB` watch / `374,821 B` below `5.000 MB` hard]; `dist/sw.js = 2,717 B < 5,000 B`). Hamilton owns the binding **Stage 0A `P-18` Reclamation vs Phase 20B Trim Valve** verdict and mandatory **Brief `H16`** per-PR & Stage Close veto gate.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`, **`wasm/patches/occt/004-bopalgo-pavefiller-indexing-and-parallel.patch` & `005-bopalgo-shellsplitter-and-buildersolid.patch` (zero `BOPAlgo` hot-path edits!)**, `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` `RangeError` lock, `00000754`'s `1e12 mm` C++ `BRepMesh` guard, `X-03 <= 1e-6`, `S-05 <= 4 ms / <= 16 ms`, `S-06 <= 50 ms`, `DEFAULT_MAX_REGRESSION_RATIO = 0.25`, `P-07 <= 500 ms` (`<= 475 ms` watch), `P-13 = 0`, `P-17 = 0`, `0` corpus CAD files in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Verified `v1.8.0` Ground-Truth Baseline

### 1.1 Verified `v1.8.0` Ground-Truth Baseline (Inspected Directly Inside `/tmp/sjcad-w20-plan`)

| Dimension | Verified `v1.8.0` (`3c3f3f1` / `88bd256` / `24a76b6`) Ground Truth | Wave 20 Implication |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`108 / 112` measured** — **`82 MUST-MATCH`** (`80 PASS`, `2 FAIL`: `F-02 98.09%`, `X-05 98.10%`) \| **`25 BEAT`** (`25 PASS`, `100%`) \| **`5 DECLARED-GAP`** (`A-04`, `A-09`, **`X-04`**, `X-12`, `C-11`) | **`X-04`** is the **final software-solvable `DECLARED-GAP`** on the entire 112-metric Scorecard! Promoting it shifts **`82/25/5 -> 83/25/4`** and **`108 -> 109 / 112`**! |
| **Forensic `occt-wasm@5.18.6-sjcad.2` Audit (`wasm/patches/facade/001..004`)** | **`libTKXCAF.a` & `libTKDESTEP.a` are ALREADY linked** (`build-local.sh:160`, `upstream.json:35-58` excludes `22` toolkits, NOT XCAF/STEP!). Patch `001` ALREADY carries an initial `X-04` spike (`xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances`, `reader.SetGDTMode(Standard_True)`), verified in `infra-wasm-1-custom-occt.test.ts:198-282`! | **`0` new static OCCT toolkits required!** However, `001` lacks: (1) `diameterZone` (`Ø`) & `RFS`/`MMC`/`LMC` modifiers on tolerances & datum refs, (2) per-FCF datum precedence/modifier isolation (`001:480-491` mutates shared `XCAFDoc_Datum` position!), (3) standalone `xcafGetDatums` readback & explicit `writer.SetDimTolMode(Standard_True)`, (4) `BRepBndLib::AddOptimal` fallback for `00000436`, and (5) trimmed-surface UV guard for `00000533`/`00000997`. |
| **Bundle & WASM (`P-18`)** | App JS: **`488,133 B`** (`3` `.js` assets: `cad.worker 323,938 B`, `index 141,314 B`, `occt-wasm 22,881 B`; `11,867 B` reserve vs `500,000 B`, `1,867 B` below `490,000 B` Target); WASM: **`4,625,179 B`** (`174,821 B` below `4.800 MB` watch); `dist/sw.js = 2,717 B` | `INFRA-WASM-3` projects **`+6–25 KB` WASM** (`~4.631–4.650 MB << 4.800 MB`) + **`+250–900 B` Embind glue**; pure-TS `step-ap242-pmi.ts` + lean UI projects `~+2.5–4.5 KB` gross (`~+1.5–3.0 KB` net post 2-pass refresh) -> defer Stage 0A vs Phase 20B trim verdict to `@hamilton` (`A16`). |
| **Mutation Testing (`Q-01`, Run `47872655051`)** | **`93 / 93` live 2-vCPU CI PASS**, `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, **`87,757` mutants**, `106` pure modules (`89` Ph. 2A + `17` Ph. 1), `18` split files; combined **`48.70%`** (`kernel 60.71%`, **`interchange 50.09%`** [`+2.77 pp`, `+714` muts above `46%`!], `leather 41.08%`, `horology 33.27%`, `assembly 62.53%`, `cam 37.76%`), `6/6` floors (`60/46/40/33/61/35`) PASS | `92/93` shards `<= 39.95 m` (`90/93 <= 37.28 m`); 2-file `interchange-2d-drawing-gdt` (`2,295 LOC`) ran **`46.82 m`** -> natural 2-way file split (`1,261` vs `1,034 LOC`, `0` new split files!) drops both to `~21–26 m` (`100% <= 40 m`)! Safe upward ratchet: **`@sjcad/interchange 46% -> 48%`** (`+365` muts margin); hold all other `5/6` floors! |
| **Corpora, Perf & QA** | `X-03 = 5/5` (`8.419e-7`); `F-02 = 1,692/1,725` (`98.09%`); `X-05 = 981/1,000` (`98.10%`, `0` WASM crashes, `0` leaks); `P-07 = 458.416 ms <= 475 ms`; `Q-04 = 10.92 s` (`538` files, `6` groups, `0` warnings); `1,155/1,155` Vitest; `49/49` E2E; `99/99` Layer 2 (`01`–`22`, `maxDiff = 0.2284%`); `64` `EQ-*` (`"1.8.0"`, `18/18` `manual:audit`); `52` Worker RPC pairs | `BRepBndLib::AddOptimal` (`00000436`) + trimmed-surface guard (`00000533`/`00000997`) target **`+1` to `+3`** models on `X-05` (`981 -> 982–984 / 1,000`, `98.20%–98.40%`) with `00000754` `1e12 mm` guard 100% intact and `0` `BOPAlgo` edits! |
| **Pending `INBOX.md` UX Note** | `packages/app/src/styles.css:3556-3558` (`.mach-d02-details[open] + .mach-d02-details:not([open]) { display: none; }`) hides collapsed `mach-d02-gdt-details` whenever `mach-d02-details` is open (also forced workaround in `hover-help.spec.ts:166`). | Remove CSS hiding rule cleanly so machinists edit Sheet Format/Title Block AND GD&T/DRO/PMI simultaneously; authorize scoped refresh strictly of `20-03.png` (proving `0 px` drift on 3D viewport `x < 910 px`), keeping all `21` other golden dirs (`01`–`19`, `21`, `22`) 100% untouched! |

### 1.2 Executive Recommendation (One Clear Wave 20 Strategy)

**Decisive Primary Recommendation:** Ship **Wave 20 (`v1.9.0`)** around **ONE cohesive lean custom WASM release (`INFRA-WASM-3`: `occt-wasm@5.18.6-sjcad.3`, `+0` new OCCT toolkits, `0` `BOPAlgo` edits)** paired with **5 tightly linked engineering deliverables**:

1. **Bundled `INFRA-WASM-3` (`occt-wasm@5.18.6-sjcad.3`, `0` New Static OCCT Toolkits, `<= 4.800 MB` WASM Watch):**
   - **(a) Full `X-04` ISO 10303-242 Semantic PMI Bindings (`wasm/patches/facade/005-*` & `006-*`):** Upgrade `001`'s spike into full production PMI bindings — `xcafAddGeomToleranceEx` (supporting `diameterZone` [`XCAFDimTolObjects_GeomToleranceTypeValue_Diameter`], tolerance `RFS`/`MMC`/`LMC` [`SetMaterialRequirementModifier`], per-FCF ordered datum precedence `[A][B][C]` + per-datum-reference `RFS`/`MMC`/`LMC` without corrupting shared `XCAFDoc_Datum` labels!), explicit `writer.SetDimTolMode(Standard_True)` verification, `xcafGetGeomTolerancesEx`, and standalone `xcafGetDatums` readback!
   - **(b) `BRepBndLib::AddOptimal` Tight Bounding-Box Fallback (`X-05` `00000436` `Piston`):** Inside `OcctKernel::buildMeshData` and `OcctKernel::boundingBox`, ONLY when fast `BRepBndLib::Add` reports `IsOpen()` / non-finite / `diag > 1e12 mm`, evaluate `BRepBndLib::AddOptimal(shape, optBox, Standard_False, Standard_False)` before enforcing the immutable `1e12 mm` guard — unlocking `00000436` (`max coord = 500 m`) while keeping `00000754` (`2e45 mm`) cleanly refused (`P-13 = 0`)!
   - **(c) Surgical `Geom_RectangularTrimmedSurface` Parameter Clamping (`X-05` `00000533` & `00000997`):** Step 0 C++ trace pinpoints the exact callsite throwing `Geom_RectangularTrimmedSurface::V parameters out of range` during STEP import/healing (`StepToGeom` vs `ShapeFix_Face` vs `Geom_RectangularTrimmedSurface::SetTrim`) and applies a strictly bounded UV boundary clamp (`delta <= 1e-2 * span`, still throwing `Standard_ConstructionError` on NaN/Inf, inverted, disjoint, or grossly invalid trims) with **zero `BOPAlgo` edits** (`P-07 <= 475 ms` watch preserved!).
2. **Promote `X-04` From `DECLARED-GAP` -> `MUST-MATCH` (`82/25/5 -> 83/25/4`, `108 -> 109 / 112` Scorecard!) & Ship Pure-TS STEP AP242 Semantic PMI Codec (`packages/interchange/src/3d/step-ap242-pmi.ts` + `step-ap242-pmi-brep.ts`):**
   - Place the pure-TS ISO 10303-242 PMI validator, Wave 19 `GdtFeatureControlFrameSpec` -> XCAF mapper, independent Part 21 PMI entity parser/auditor, and round-trip comparator in **`packages/interchange/src/3d/step-ap242-pmi.ts`** (zero workspace DAG cycles, `Q-01` tested!) and thin B-Rep orchestrator in **`packages/interchange/src/3d/step-ap242-pmi-brep.ts`**, coexisting cleanly with `X-02` CAx-IF GVP v4.6 (`<= 1e-6 rel`) and `K-08` / `E-02` byte-identical canonicalization!
   - Zero new top-level `BRepKernel` method names: extend existing `XcafGeomToleranceSpec`, `XcafImportedGeomTolerance`, and `XcafImportResult` additively (`100%` backward-compatible!).
   - Promote `X-04` in `metric-registry.ts` (`tier: 'MUST_MATCH'`, `gate: 'verify'`, `unit: 'mm'`, `comparator: 'lte'`, `target: 1e-6`, `milestone: 'Wave 20'`, `gapReason` removed) atomically in Phase 20B alongside the full `X-04` `verify` benchmark suite (`step-ap242-pmi-brep.test.ts`).
3. **`Q-01` Fleet Margin (`93 -> 94 -> 95` Shards, `100% <= 40.0 min`) & Safe Upward Ratchet (`@sjcad/interchange 46% -> 48%`):**
   - Split 2-file `interchange-2d-drawing-gdt` (`46.82 m`, `2,295 LOC`) at the natural file boundary into `interchange-2d-drawing-gdt` (`technical-drawing-gdt.ts`, `1,261 LOC`, `~25.7 m`) and `interchange-2d-drawing-multisheet` (`technical-drawing-multisheet.ts`, `1,034 LOC`, `~21.1 m`) in Phase 20A (`93 -> 94` shards, `18` split files unchanged!), and add dedicated shard `interchange-3d-step-pmi` (`step-ap242-pmi.ts`, `~10–16 m`) in Phase 20B (`94 -> 95` shards, `106 -> 107` pure modules)!
   - Ratchet strictly **`@sjcad/interchange 46% -> 48%`** (`+2 pp`, leaving `+2.09 pp` / `+365` muts margin above `50.09%`) while holding `kernel 60%`, `leather 40%`, `horology 33%`, `assembly 61%`, `cam 35%`.
4. **`INBOX.md` `D-02` Phase 1+2 UX Unification & Lean `X-04` App UI (`52 -> 52` Unchanged Worker RPCs):**
   - Delete `packages/app/src/styles.css:3556-3558` so machinists can open Sheet Format/Title Block AND GD&T/DRO/PMI simultaneously; authorize scoped refresh strictly of `docs/handson/goldens/20-w17-technical-drawings/20-03.png` (proving `0 px` drift on `x < 910 px` 3D viewport/chrome, leaving all `21` other historical golden dirs `01`–`19`, `21`, `22` untouched).
   - Add `'step-ap242-pmi'` to existing `HlrPackageExportFormat` (`protocol.ts:748-754`, **`52 -> 52` unchanged Worker RPC pairs!**) and mount 1 compact button (`mach-d02-export-step-pmi-btn`) inside `mach-d02-gdt-details`, registered `100%` in `hover-help-v1.json` (`OR-14`), covered by Playwright E2E `w20-step-ap242-pmi.spec.ts` and Layer 2 Script `23`.
5. **`OR-18` Platform & Science Manual Sync (`64 -> 65` `EQ-*`, `"1.8.0" -> "1.9.0"`, `+0 B` `P-18`):**
   - Append collision-free **`EQ-INT-014`** (ISO 10303-242 Semantic PMI Encoding, Datum Precedence & CAx-IF GVP Coexistence), update Chapters `00`/`01`/`04`/`06`/`08`, and expand `manual-science-audit.test.ts` to **`19 / 19`**.

---

## 2. Candidate Evaluation Matrix

### 2.1 `X-04` STEP AP242 Semantic PMI Architecture Options

| Evaluation Criterion (Weight) | **Option A: `INFRA-WASM-3` Native XCAF `XCAFDoc_DimTolTool` + Pure-TS Codec in `@sjcad/interchange/src/3d/step-ap242-pmi.ts` + Promote `X-04` to `MUST-MATCH`** *(RECOMMENDED)* | **Option B: Pure-TS STEP Part 21 Text Post-Processor Only (`+0 B` WASM, No `XCAFDoc_DimTolTool` Upgrade)** | **Option C: Keep `X-04` as `DECLARED-GAP` (`report_only`) Even After `INFRA-WASM-3`** |
| :--- | :--- | :--- | :--- |
| **ISO 10303-242 / OCCT Interop Fidelity** (`30%`) | **5.0 / 5** — Native OCCT `STEPCAFControl_Writer` links `DATUM_FEATURE` / `SHAPE_ASPECT` directly to exact topological B-Rep `ADVANCED_FACE` entities and round-trips cleanly through `STEPCAFControl_Reader` (`SetGDTMode(Standard_True)`) and external CAD (FreeCAD/SolidWorks/Fusion/NIST STEP Analyzer)! | **2.2 / 5** — Pure text injection cannot safely bind `SHAPE_ASPECT` to OCCT-generated `ADVANCED_FACE` IDs without brittle reverse-mapping face indices to STEP IDs; also leaves `00000436` and `00000533`/`00000997` unfixed. | **4.0 / 5** — Good C++ code, but leaves an obsolete `DECLARED-GAP` reason (`"occt-wasm@5.18.1 does not bind XCAFDoc_DimTolTool"`) on the Scorecard. |
| **Bundle, WASM & `P-07` Budget** (`25%`) | **4.6 / 5** — **`0` new OCCT static toolkits** (`libTKXCAF.a` / `libTKDESTEP.a` already linked!); `+6–25 KB` WASM (`~4.64 MB << 4.80 MB` watch); `0` `BOPAlgo` edits (`P-07 <= 475 ms` preserved); `0` new Worker RPCs (`52 -> 52`). | **4.8 / 5** — `+0 B` WASM, but larger TS STEP serializer (`+3–6 KB` Br11 JS!) eating tight `P-18` JS headroom! | **4.6 / 5** — Identical footprint to Option A. |
| **Package DAG & `Q-01` Cleanliness** (`25%`) | **5.0 / 5** — Pure-TS `step-ap242-pmi.ts` lives in `@sjcad/interchange` alongside `technical-drawing-gdt.ts` & `cax-if-postprocessor.ts` (zero DAG cycles!), gets its own `~10–16 m` `Q-01` shard `interchange-3d-step-pmi`, and adds `0` new top-level `BRepKernel` methods. | **3.5 / 5** — Complex Part 21 entity graph synthesis inflates `interchange-3d` mutation runtime. | **4.5 / 5** — Clean code, misses `83/25/4` Scorecard milestone. |
| **Verification Rigor (`ADR 011` / `ADR 013`)** (`20%`) | **5.0 / 5** — Independent dual verification: OCCT `importXcafStep` semantic readback (`<= 1e-6 mm`) **AND** independent pure-TS ISO 10303-21 Part 21 PMI entity audit + `X-02` CAx-IF GVP (`<= 1e-6 rel`) + `K-08`/`E-02` 3-OS parity + `P-13 = 0`! | **2.5 / 5** — Risk of self-consistent text parser passing while OCCT `STEPCAFControl_Reader` silently drops malformed `SHAPE_ASPECT` links. | **2.0 / 5** — Fails `ADR 011` honesty rule: an implemented, tested capability must be promoted to `MUST-MATCH`. |
| **Weighted Total** | **`4.88 / 5.00` — RECOMMENDED WINNER** | **`3.21 / 5.00` — Rejected** | **`3.91 / 5.00` — Rejected** |

### 2.2 Pure-TS PMI Module Package Placement Matrix

| Candidate Package | Workspace DAG Impact | Reuse of Wave 19 `GdtFeatureControlFrameSpec` | `Q-01` Shard Placement | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **`packages/interchange/src/3d/step-ap242-pmi.ts` + `step-ap242-pmi-brep.ts`** *(RECOMMENDED)* | **Zero cycles** (`@sjcad/interchange -> @sjcad/kernel`); mirrors `technical-drawing-gdt.ts` + `technical-drawing-gdt-brep.ts` and `cax-if-postprocessor.ts` + `step-roundtrip.ts`. | **100% direct import** of `GdtCharacteristicId`, `GdtMaterialModifier`, `GdtFeatureControlFrameSpec`, `validateGdtFeatureControlFrame`, `injectCaxIfValidationProperties`! | Dedicated shard `interchange-3d-step-pmi` (`~10–16 min`), zero load added to `interchange-3d` or `kernel`. | **RECOMMENDED** |
| `packages/kernel/src/pmi/` | **DAG Violation / Duplication:** `@sjcad/kernel` cannot import `@sjcad/interchange`'s `GdtFeatureControlFrameSpec` or `cax-if-postprocessor.ts` without reversing the DAG or duplicating ISO 1101 validators! | Forces duplicate GD&T types & validators across 2 packages. | Inflates `@sjcad/kernel` pure-TS mutation fleet. | Rejected |

### 2.3 `INBOX.md` `D-02` Phase 1+2 Accordion UX Resolution Matrix

| Option | Machinist Shop Workflow | `P-18` JS Cost | Layer 2 Golden Impact | Verdict |
| :--- | :--- | :---: | :--- | :--- |
| **Option 1: Remove `styles.css:3556-3558` (Keep Independent Sibling `<details>` Both Openable Simultaneously)** *(RECOMMENDED)* | **10/10** — Machinist expands Sheet Format/Title Block AND GD&T/DRO/PMI together, edits both without losing state; zero DOM restructuring risk. | **`-30 B`** *(lighter!)* | Strictly **`20-03.png`** scoped refresh (if diff > 0%, proving `0 px` drift on `x < 910 px` 3D viewport/chrome); **`21/21` other golden dirs (`01`–`19`, `21`, `22`) `100%` untouched (`0.0000%`)**! | **RECOMMENDED** |
| Option 2: Merge Phase 1 + Phase 2 into One Giant `<details>` | Cluttered 20-row accordion; breaks `mach-d02-gdt-details` / `mach-d02-gdt-summary` selectors in E2E `w19` & Layer 2 Script `22`. | `+200 B` | Breaks **`20-01..20-04`** AND **`22-01..22-04`** (`8` goldens!). | Rejected |

---

## 3. Exact Headless Kernel, WASM & Data Contracts

### 3.1 Bundled `INFRA-WASM-3` (`occt-wasm@5.18.6-sjcad.3`) C++ / Embind / OCCT Patch Specification

#### A. Manifest & Toolkit Invariants (`wasm/upstream.json` & `wasm/scripts/build-local.sh`)
- **Pinned Upstream Unchanged:** `occt-wasm@v5.18.6` (`b0897c04`), `OCCT wasm-patches-v8` (`a9620f61`), `emsdk 5.0.3`, `-pthread` (`PTHREAD_POOL_SIZE <= 6`), `mimalloc`, `flto: false`, `libTKHLR.a` retained, selective `-Oz` on `DataExchange`/`ApplicationFramework`, `-O3 -msimd128` on `ModelingAlgorithms`, and **all `22` `excludedToolkits` (including `libTKFeat.a`) 100% unchanged** (`0` new static OCCT toolkits; `libTKXCAF.a`, `libTKDESTEP.a`, `libTKXSBase.a`, `libTKDE.a`, `libTKBRep.a`, `libTKShHealing.a` are ALREADY linked at `wasm/scripts/build-local.sh:155-161`!).
- **Manifest Bump (`wasm/upstream.json`):** `packageVersion: "5.18.6-sjcad.3"`, `releaseTag: "occt-wasm-5.18.6-sjcad.3"`, `tarballFilename: "occt-wasm-sjcad-5.18.6-sjcad.3.tgz"`, `tarballUrl`, and verified `tarballSha512`. Sync `wasm/THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only WITH OCCT-exception-1.0` + `MIT OR Apache-2.0`; `0 B` binaries in `sjcad`'s `.git`).
- **Zero `BOPAlgo` Hot-Path Touches:** `wasm/patches/occt/004-*` and `005-*` remain **100% byte-identical** so `P-07` (`458.416 ms <= 475 ms` watch / `<= 500 ms` hard) is structurally protected.

#### B. New Facade C++ Patch (`wasm/patches/facade/005-xcaf-pmi-ex-and-optimal-bbox.patch`)
1. **Extended Semantic PMI Structs & Embind Bindings (`facade/include/occt_kernel.h`, `facade/generated/bindings.cpp`, `facade/generated/kernel.cpp`):**
   - New Embind `value_object`s:
     ```cpp
     struct XCAFDatumInfo {
         int labelId = 0;
         std::string name;
         std::string description;
         std::string identification;
     };
     struct XCAFGeomToleranceExInfo {
         int labelId = 0;
         int tolType = 0;           // XCAFDimTolObjects_GeomToleranceType (1..15)
         double value = 0.0;        // canonical mm
         int typeOfValue = 0;       // 0=None, 1=Diameter (Ø), 2=SphericalDiameter
         int matReqModif = 0;       // 0=None(RFS), 1=M(MMC), 2=L(LMC)
         std::string name;          // semantic FCF ID/name
         std::string datumNames;    // comma-separated ordered primary,secondary,tertiary letters
         std::string datumModifiers;// comma-separated ordered RFS/MMC/LMC per datum ref
     };
     ```
   - New `OcctKernel` methods (preserving existing `xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances` 100% backward-compatible!):
     - `int xcafAddGeomToleranceEx(uint32_t docId, int shapeLabelId, int tolType, double value, int typeOfValue, int matReqModif, std::vector<int> datumLabelIds, std::vector<int> datumModifiers, const std::string& name)`
       - Validates `tolType in [1..15]`, finite `value >= 0.0`, `typeOfValue in [0..2]`, `matReqModif in [0..2]`, `datumModifiers.empty() || datumModifiers.size() == datumLabelIds.size()`.
       - Sets `obj->SetType(...)`, `obj->SetValue(value)`, `obj->SetTypeOfValue(typeOfValue == 1 ? XCAFDimTolObjects_GeomToleranceTypeValue_Diameter : typeOfValue == 2 ? XCAFDimTolObjects_GeomToleranceTypeValue_SphericalDiameter : XCAFDimTolObjects_GeomToleranceTypeValue_None)`, and `obj->SetMaterialRequirementModifier(matReqModif == 1 ? XCAFDimTolObjects_GeomToleranceMatReqModif_M : matReqModif == 2 ? XCAFDimTolObjects_GeomToleranceMatReqModif_L : XCAFDimTolObjects_GeomToleranceMatReqModif_None)`.
       - **CRITICAL FIX FOR `001:480-491` SHARED-DATUM POSITION/MODIFIER OVERWRITE BUG:** Instead of mutating `dObj->SetPosition(dIdx + 1)` in-place on a single shared `datumLabel` (which corrupts earlier FCFs when Datum `A` is Primary in FCF #1 and Secondary in FCF #2!), Stage 0B Step 0 verifies OCCT V8.0.2 `STEPCAFControl_Writer::WriteDGTsAP242` (`Unverified — needs spike`):
         - Create a dedicated per-reference datum-usage `XCAFDoc_Datum` label (copying the base datum's target shape label, `name`, `description`, `identification`, setting `dObj->SetPosition(static_cast<int>(dIdx + 1))` and datum single modifier `XCAFDimTolObjects_DatumSingleModif_M` / `_L` via `dObj->AddModifier(...)` when `datumModifiers[dIdx] != 0`) OR use OCCT V8.0.2's `XCAFDoc_DimTolTool::SetDatumToGeomTol` per-system sequence so `STEPCAFControl_Writer` emits a valid `DATUM_SYSTEM` with exact precedence `[A][B][C]` and `REFERENCED_MODIFIED_DATUM` modifiers WITHOUT mutating any other FCF's datum ordering!
       - Also explicitly call `writer.SetDimTolMode(Standard_True)` inside `xcafExportSTEPWithOptions` (confirming explicit AP242 DGT write mode regardless of OCCT defaults — `Unverified — needs spike` in upstream `facade/generated/kernel.cpp`).
     - `std::vector<XCAFGeomToleranceExInfo> xcafGetGeomTolerancesEx(uint32_t docId)`:
       - Reads `obj->GetType()`, `obj->GetValue()`, `obj->GetTypeOfValue()`, `obj->GetMaterialRequirementModifier()`, `obj->GetSemanticName()`, and iterates datum labels sorted by `dObj->GetPosition()` (preserving exact primary/secondary/tertiary precedence!), extracting each datum's name AND material condition modifier (`XCAFDimTolObjects_DatumSingleModif_M` -> `"MMC"`, `_L` -> `"LMC"`, else `"RFS"`).
     - `std::vector<XCAFDatumInfo> xcafGetDatums(uint32_t docId)`:
       - Queries `dimTolTool->GetDatumLabels(datumLabels)` and returns deduplicated semantic datum definitions (`labelId`, `name`, `description`, `identification`), sorted deterministically by `name` then `labelId`.
2. **`BRepBndLib::AddOptimal` Tight Bounding-Box Fallback (`facade/src/kernel.cpp::buildMeshData` & `facade/generated/kernel.cpp::boundingBox`):**
   - Replace the single `BRepBndLib::Add` check in `buildMeshData` (`003-direct-face-edit-and-gtransform-history.patch:587-607`) with a helper `computeSafeBBox(const TopoDS_Shape& shape, Bnd_Box& outBox)`:
     ```cpp
     static bool isBoxWithinLimit(const Bnd_Box& box, double maxDiagMm) {
         if (box.IsVoid()) return true;
         if (box.IsOpen()) return false;
         double xmin = 0, ymin = 0, zmin = 0, xmax = 0, ymax = 0, zmax = 0;
         box.Get(xmin, ymin, zmin, xmax, ymax, zmax);
         const double diag = std::hypot(xmax - xmin, std::hypot(ymax - ymin, zmax - zmin));
         return std::isfinite(xmin) && std::isfinite(ymin) && std::isfinite(zmin) &&
                std::isfinite(xmax) && std::isfinite(ymax) && std::isfinite(zmax) &&
                std::isfinite(diag) && diag <= maxDiagMm;
     }

     // Fast path O(N) on 99.9% of shapes; optimal fallback ONLY on IsOpen() or > 1e12 mm!
     Bnd_Box bbox;
     BRepBndLib::Add(shape, bbox);
     if (!isBoxWithinLimit(bbox, 1.0e12)) {
         Bnd_Box optBox;
         BRepBndLib::AddOptimal(shape, optBox, Standard_False, Standard_False);
         bbox = optBox;
     }
     if (!isBoxWithinLimit(bbox, 1.0e12)) {
         throw std::runtime_error(
             "tessellate: shape bounding box exceeds 1e12 mm safe mesh limit");
     }
     ```
   - **Why this is mathematically airtight:**
     - **Zero latency overhead on normal shapes (`P-08` untouched):** `BRepBndLib::AddOptimal` ONLY runs when fast `Add` reports `IsOpen()` or `> 1e12 mm`!
     - **Unlocks `00000436` (`Piston`, `6` solids, `max coord = 500 m`, `0` literal `>1e12` coordinates):** `AddOptimal` computes exact trimmed-surface/edge bounds (`<= 500 m << 1e12 mm`), allowing `BRepMesh_IncrementalMesh` to mesh all `6/6` solids without dropping a single solid (`Unverified — needs spike` in Stage 0B on cached `00000436`)!
     - **100% Preserves `00000754` (`2e45 mm` negative control):** `AddOptimal` still computes `optDiag > 1e12 mm` -> throws the exact same structured error with `P-13 = 0`!
   - Mirror the exact same `Add -> AddOptimal` fallback inside `OcctKernel::boundingBox` so `kernel.getBoundingBox(shapeId)` in `replay-corpora-worker.mjs:2782` returns tight finite bounds for `00000436` too!

#### C. New OCCT Patch (`wasm/patches/occt/006-trimmed-surface-uv-clamp.patch`) — `00000533` & `00000997`
- **Forensic Target (`2026-12-05-wave-17-track-b.md:64`, `2026-12-06-wave-18-track-b.md:60`):** `00000533` and `00000997` throw `Geom_RectangularTrimmedSurface::V parameters out of range` inside OCCT `ShapeFix` (and trigger `1e12 mm` bbox when untrimmed).
- **Mandatory Stage 0B Step 0 C++ Trace (`Unverified — needs spike`):** Before locking patch `006`, run a 30-second diagnostic build logging `(surfaceType, Uf, Ul, Vf, Vl, U1, U2, V1, V2, caller)` on cached `00000533` and `00000997`!
- **Exact Guard Specification (Zero `BOPAlgo` Touches, Zero `K-01..K-11` Relaxation):**
  - **Preferred Callsite (Narrowest Blast Radius):** If Step 0 confirms the throw originates inside `ShapeFix` (`ShapeFix_Face` / `ShapeFix_Wire` / `ShapeConstruct_ProjectCurveOnSurface` / `StepToGeom_MakeBoundedSurface`), clamp the computed `(U1, U2, V1, V2)` against the finite basis surface domain `[Uf, Ul] × [Vf, Vl]` strictly at that `ShapeFix`/`StepToGeom` callsite ONLY when:
    1. All inputs and basis bounds are finite (never clamp `±Precision::Infinite()`),
    2. `U1 < U2` and `V1 < V2` before and after clamping (`clampedMax - clampedMin > Precision::PConfusion()`), and
    3. The overshoot outside `[Vf, Vl]` (or `[Uf, Ul]`) is bounded (`<= max(1e-2, 1e-2 * (Vl - Vf))` — never silently collapsing a disjoint or grossly corrupt trim!).
  - **Fallback Callsite (If Step 0 proves multiple `ShapeFix`/`BRepMesh` callers construct `Geom_RectangularTrimmedSurface` directly):** Apply the exact same bounded finite non-periodic boundary clamp inside `src/ModelingData/TKG3d/Geom/Geom_RectangularTrimmedSurface.cxx::SetTrim`, while **strictly continuing to throw `Standard_ConstructionError`** on `NaN`/`Inf`, inverted intervals (`V1 >= V2`), disjoint intervals, or overshoots exceeding the narrow boundary tolerance! Verify `K-01..K-11`, `U-01`, and `F-03..F-05` `100%` pass with zero tolerance drift.

#### D. New Facade TS Patch (`wasm/patches/facade/006-ts-xcaf-pmi-ex-and-version.patch`) & `occt-wasm-vite-plugin.ts` Audit
- Bump `ts/package.json` `version: "5.18.6-sjcad.2" -> "5.18.6-sjcad.3"`.
- Add `RawXCAFKernel::{xcafAddGeomToleranceEx, xcafGetGeomTolerancesEx, xcafGetDatums}`, `XCAFDocument::{addGeomToleranceEx, getGeomTolerancesEx, getDatums}`, and exported TS types `DatumInfo`, `GeomToleranceExInfo` in `ts/src/{raw-types,types,xcaf-document,index}.ts`.
- **`packages/app/occt-wasm-vite-plugin.ts` Audit (`L32-132` Verified):** `UNUSED_OCCT_KERNEL_METHODS` prunes ONLY `OcctKernel` methods in `occt-wasm/dist/index.js`; it does **NOT** prune `createXCAFDocument`, `importXCAFFromSTEP`, `boundingBox`, or ANY method in `occt-wasm/dist/xcaf-document.js`! Update the `INVARIANT` docblock (`L24-30`) to list `INFRA-WASM-3` (`xcafAddGeomToleranceEx`, `xcafGetGeomTolerancesEx`, `xcafGetDatums`, `BRepBndLib::AddOptimal`) so no future bundle pass ever touches them.

---

### 3.2 Exact Headless Kernel Port (`@sjcad/kernel`) & Pure-TS PMI Codec (`@sjcad/interchange`) Data Contracts

#### A. Strictly Additive `BRepKernel` Port Extensions (`packages/kernel/src/port/brep-kernel.ts:201-303`)
**ZERO new top-level `BRepKernel` method names!** Extend existing XCAF PMI types additively (`100%` backward-compatible with `infra-wasm-1-custom-occt.test.ts` and `xcaf-assembly.ts`):

```ts
/** Material condition modifier for ISO 1101 / ISO 10303-242 semantic PMI (`X-04`). */
export type XcafGeomToleranceModifier = 'RFS' | 'MMC' | 'LMC';

/** Ordered datum reference entry inside a semantic geometric tolerance frame (`X-04`). */
export interface XcafDatumReferenceSpec {
  readonly name: string;
  readonly modifier?: XcafGeomToleranceModifier | undefined;
}

/** Semantic geometric tolerance attachment on an XCAF part or face sub-shape (`X-04`). */
export interface XcafGeomToleranceSpec {
  readonly kind: XcafGeomToleranceKind;
  readonly valueMm: number;
  readonly name?: string | undefined;
  /** True for cylindrical Ø tolerance zone (`XCAFDimTolObjects_GeomToleranceTypeValue_Diameter`). */
  readonly diameterZone?: boolean | undefined;
  /** Material condition modifier on the tolerance value (`RFS` | `MMC` | `LMC`). */
  readonly modifier?: XcafGeomToleranceModifier | undefined;
  /** Legacy shorthand datum names (defaults each datum ref to RFS when `datumRefs` is omitted). */
  readonly datumNames?: readonly string[] | undefined;
  /** Ordered primary/secondary/tertiary datum references with optional per-datum MMC/LMC modifiers. */
  readonly datumRefs?: readonly XcafDatumReferenceSpec[] | undefined;
  readonly faceIndex?: number | undefined;
}

/** Imported standalone semantic datum definition from XCAFDoc_DimTolTool (`X-04`). */
export interface XcafImportedDatum {
  readonly name: string;
  readonly description: string;
  readonly identification: string;
}

/** Imported semantic geometric tolerance from XCAFDoc_DimTolTool (`X-04`). */
export interface XcafImportedGeomTolerance {
  readonly kind: XcafGeomToleranceKind | 'none';
  readonly valueMm: number;
  readonly name: string;
  readonly diameterZone?: boolean | undefined;
  readonly modifier?: XcafGeomToleranceModifier | undefined;
  readonly datumNames: readonly string[];
  readonly datumRefs?: readonly XcafDatumReferenceSpec[] | undefined;
}

/** Result of XCAF STEP import (`X-04` + `A-07`). */
export interface XcafImportResult {
  readonly roots: readonly XcafImportedNode[];
  readonly shapeIds: readonly ShapeId[];
  readonly datums?: readonly XcafImportedDatum[] | undefined;
  readonly geomTolerances?: readonly XcafImportedGeomTolerance[] | undefined;
}
```

#### B. Pure-TS STEP AP242 Semantic PMI Codec & Validator (`packages/interchange/src/3d/step-ap242-pmi.ts` — `[NEW]`, Pure-TS, `Q-01`, `EQ-INT-014`)

```ts
import type {
  PrecisionProfileId,
  XcafDatumSpec,
  XcafGeomToleranceKind,
  XcafGeomToleranceSpec,
  XcafImportedDatum,
  XcafImportedGeomTolerance,
} from '@sjcad/kernel';
import type {
  GdtCharacteristicId,
  GdtDatumFeatureSpec,
  GdtDatumRef,
  GdtFeatureControlFrameSpec,
  GdtMaterialModifier,
} from '../2d/technical-drawing-gdt.js';

/** Semantic 3D datum attachment linking Wave 19's datum letter to a B-Rep face or part body. */
export interface StepPmiDatumSpec {
  readonly label: string; // /^[A-HJ-NPR-Z]$/ (forbids I, O, Q)
  readonly description?: string | undefined;
  readonly identification?: string | undefined;
  /** Optional 0-based canonical B-Rep faceIndex; omits to attach to the part root. */
  readonly faceIndex?: number | undefined;
}

/** Semantic 3D Feature Control Frame bridging Wave 19 `GdtFeatureControlFrameSpec` to ISO 10303-242. */
export interface StepPmiFrameSpec {
  readonly id: string;
  readonly characteristic: GdtCharacteristicId;
  readonly toleranceMm: number;
  readonly diameterZone?: boolean | undefined;
  readonly modifier?: GdtMaterialModifier | undefined;
  readonly datums?: readonly GdtDatumRef[] | undefined;
  /** Optional 0-based canonical B-Rep faceIndex; omits to attach to the part root. */
  readonly faceIndex?: number | undefined;
}

export interface StepAp242PmiPayload {
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly datums: readonly StepPmiDatumSpec[];
  readonly frames: readonly StepPmiFrameSpec[];
}

export interface NormalizedXcafPmiBundle {
  readonly partName: string;
  readonly datums: readonly XcafDatumSpec[];
  readonly geomTolerances: readonly XcafGeomToleranceSpec[];
}

/** Independent pure-TS ISO 10303-21 Part 21 semantic PMI entity audit report (`X-04`). */
export interface StepAp242PmiSyntaxAudit {
  readonly valid: boolean;
  readonly isAp242Schema: boolean;
  readonly datumEntityCount: number;
  readonly datumLetters: readonly string[];
  readonly toleranceEntityCount: number;
  readonly detectedToleranceKeywords: readonly string[];
  readonly hasMmcModifierEntity: boolean;
  readonly hasLmcModifierEntity: boolean;
  readonly hasDiameterZoneEntity: boolean;
  readonly hasCaxIfValidationProperties: boolean;
  readonly hasWallClockTimestamp: boolean;
  readonly errors: readonly string[];
}

export interface StepAp242PmiRoundTripDiff {
  readonly passed: boolean;
  readonly maxToleranceValueErrorMm: number;
  readonly expectedFrameCount: number;
  readonly importedFrameCount: number;
  readonly missingDatums: readonly string[];
  readonly mismatches: readonly string[];
}

/** Bidirectional exact mapping between all 7 Wave 19 `GdtCharacteristicId`s and OCCT `XcafGeomToleranceKind`. */
export const GDT_TO_XCAF_TOLERANCE_KIND: Readonly<Record<GdtCharacteristicId, XcafGeomToleranceKind>> =
  Object.freeze({
    flatness: 'flatness',
    perpendicularity: 'perpendicularity',
    parallelism: 'parallelism',
    concentricity: 'concentricity',
    position: 'position',
    'circular-runout': 'circularRunout',
    'total-runout': 'totalRunout',
  });

export const XCAF_TO_GDT_CHARACTERISTIC: Readonly<Partial<Record<XcafGeomToleranceKind, GdtCharacteristicId>>> =
  Object.freeze({
    flatness: 'flatness',
    perpendicularity: 'perpendicularity',
    parallelism: 'parallelism',
    concentricity: 'concentricity',
    position: 'position',
    circularRunout: 'circular-runout',
    totalRunout: 'total-runout',
  });

export function convertDrawingGdtToStepPmi(
  partName: string,
  precisionProfile: PrecisionProfileId,
  datums: readonly GdtDatumFeatureSpec[],
  frames: readonly GdtFeatureControlFrameSpec[],
  faceMap?: {
    readonly datumFaceIndexByLabel?: Readonly<Record<string, number>> | undefined;
    readonly frameFaceIndexById?: Readonly<Record<string, number>> | undefined;
  },
): StepAp242PmiPayload;

export function normalizeStepAp242PmiPayload(payload: StepAp242PmiPayload): NormalizedXcafPmiBundle;

export function auditStepAp242SemanticPmiText(
  stepText: string,
  expected?: StepAp242PmiPayload,
): StepAp242PmiSyntaxAudit;

export function compareStepAp242PmiRoundTrip(
  expected: StepAp242PmiPayload,
  importedDatums: readonly XcafImportedDatum[],
  importedTolerances: readonly XcafImportedGeomTolerance[],
  maxTolValueErrorMm?: number, // default 1e-6 mm
): StepAp242PmiRoundTripDiff;
```

#### C. Thin B-Rep Orchestrator (`packages/interchange/src/3d/step-ap242-pmi-brep.ts` — `[NEW]`, B-Rep Adapter, Excluded from Stryker!)
- **`exportStepAp242WithSemanticPmi(kernel, shapeId, options)`**:
  1. Auto-proposes deterministic 3D planar primary/secondary/tertiary Datums `[A]` (`-Z` bottom face), `[B]` (`-Y` front face), `[C]` (`-X` left face) + cylindrical bore faceIndex (`faceIndex` resolved directly via `kernel.getFaceDescriptors(shapeId)`) when explicit `pmi` is omitted, OR validates caller-supplied `StepAp242PmiPayload` via `normalizeStepAp242PmiPayload`.
  2. Calls `kernel.exportXcafStep([{ shapeId, name, color, datums, geomTolerances }], { schema: 'AP242' })` (`canonicalizeStepText` runs inside `OcctWasmBRepKernel`).
  3. Injects and verifies **`X-02` CAx-IF GVP v4.6** (`injectCaxIfValidationProperties` + `extractCaxIfValidationProperties` + `verifyCaxIfValidationConsistency <= 1e-6 rel`, preserving 100% of XCAF PMI entities because CAx-IF appends monotonically at `maxEntityId + 1`!).
  4. Runs independent pure-TS **`auditStepAp242SemanticPmiText(stepText, payload)`** (confirming ISO 10303-242 schema, PMI entities, CAx-IF GVP coexistence, and zero wall-clock timestamps).
  5. Optionally runs full **`verifyStepAp242SemanticPmiRoundTrip(kernel, stepText, payload)`** inside `try/finally` releasing all imported shapes (`P-13 = 0`), verifying geometry metrics (`<= 1e-6`), `X-02` CAx-IF GVP (`<= 1e-6`), and semantic PMI readback (`<= 1e-6 mm`)!
- **Undo/Redo Determinism:** Pure read-only export/audit over the active solid/assembly (`F-07`/`F-08` untouched).
- **Serialization & Canonicalization (`K-08` & 3-OS `E-02`):**
  - `normalizeStepAp242PmiPayload` sorts datums lexicographically by `label` (`A < B < C`) and FCFs deterministically by `id` before calling `exportXcafStep` so entity IDs are 100% input-order-invariant!
  - `OcctWasmBRepKernel::exportXcafStep` runs `canonicalizeStepText` (stripping wall-clock `FILE_NAME` timestamp, monotonic OCCT translator counter, and AP203 dates/times; normalizing CRLF -> LF).
  - Stage 0B verifies live 3-OS `E-02` parity (`linux`/`darwin`/`win32` + `matchesNodeKernel: true`) and checks that OCCT `STEPCAFControl_Writer`'s AP242 PMI entities emit zero OS-dependent formatting or uncanonicalized strings (`Unverified — needs spike` in Stage 0B; if OCCT emits any volatile PMI string, canonicalize it cleanly inside `canonicalizeStepText`!).

---

## 4. Standards, Algorithms, `Q-01` Fleet Margin & UI Specifications

### 4.1 Governing ISO 10303-242 / ISO 1101 Semantic PMI Specification (`EQ-INT-014`)

1. **Normative Mapping Between Wave 19 ISO 1101 IR & ISO 10303-242 Part 21 Entities (`EQ-INT-014`):**

| Wave 19 `GdtCharacteristicId` | OCCT `XCAFDimTolObjects_GeomToleranceType` (`code`) | ISO 10303-242 Part 21 Entity Keyword | Normative Constraints Enforced |
| :--- | :--- | :--- | :--- |
| `'flatness'` | `Flatness` (`7`) | `FLATNESS_TOLERANCE` | `datums.length === 0`, `diameterZone === false`, `modifier === 'RFS'` |
| `'perpendicularity'` | `Perpendicularity` (`9`) | `PERPENDICULARITY_TOLERANCE` | `datums.length >= 1` (`max 3`), optional `Ø`, `RFS`/`MMC`/`LMC` |
| `'parallelism'` | `Parallelism` (`8`) | `PARALLELISM_TOLERANCE` | `datums.length >= 1` (`max 3`), optional `Ø`, `RFS`/`MMC`/`LMC` |
| `'concentricity'` | `Concentricity` (`5`) | `CONCENTRICITY_TOLERANCE` | `datums.length >= 1`, `diameterZone === true` (`Ø` mandatory!) |
| `'position'` | `Position` (`10`) | `POSITION_TOLERANCE` | `datums.length >= 1` (`max 3`), `Ø` + `RFS`/`MMC`/`LMC` + per-datum `MMC`/`LMC` |
| `'circular-runout'` | `CircularRunout` (`2`) | `CIRCULAR_RUNOUT_TOLERANCE` | `datums.length >= 1`, `modifier === 'RFS'` (`MMC`/`LMC` forbidden!) |
| `'total-runout'` | `TotalRunout` (`15`) | `TOTAL_RUNOUT_TOLERANCE` | `datums.length >= 1`, `modifier === 'RFS'` (`MMC`/`LMC` forbidden!) |

   - **Tolerance Value Representation:** Stored in canonical IEEE-754 millimeters (`mm`), written via `LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(t), #lenUnit)` where `#lenUnit` is `SI_UNIT(.MILLI.,.METRE.)`, and verified on readback with exact error bound:
     $$|t_{\text{imported}} - t_{\text{expected}}| \le 10^{-6}\text{ mm}$$
   - **Modifiers & Zones (`Unverified — needs spike` exact OCCT V8.0.2 Part 21 token spelling in Stage 0B Step 0!):**
     - `MMC` -> `XCAFDimTolObjects_GeomToleranceMatReqModif_M` (`MAXIMUM_MATERIAL_REQUIREMENT` / `.MAXIMUM_MATERIAL_REQUIREMENT.` in AP242 `GEOMETRIC_TOLERANCE_WITH_MODIFIERS` or `MODIFIED_GEOMETRIC_TOLERANCE`)
     - `LMC` -> `XCAFDimTolObjects_GeomToleranceMatReqModif_L` (`LEAST_MATERIAL_REQUIREMENT` / `.LEAST_MATERIAL_REQUIREMENT.`)
     - `diameterZone: true` -> `XCAFDimTolObjects_GeomToleranceTypeValue_Diameter` (`CYLINDRICAL_OR_CIRCULAR` / `DIAMETER` zone descriptor in `TOLERANCE_ZONE_FORM`)
     - Datums `[A][B][C]` -> `DATUM(...)`, `DATUM_FEATURE(...)`, `DATUM_SYSTEM(...)` / `DATUM_REFERENCE_COMPARTMENT(...)` with preserved precedence order `1 < 2 < 3`.
   - **CAx-IF GVP v4.6 (`X-02`) Coexistence Invariant:** `injectCaxIfValidationProperties` allocates derived units and `PROPERTY_DEFINITION('geometric validation property', ...)` strictly starting at `maxEntityId + 1` after XCAF STEP generation, preserving `100%` of XCAF PMI entity IDs and verifying `volRel <= 1e-6`, `areaRel <= 1e-6`, `centroidErr <= 1e-6 mm` alongside semantic PMI!

### 4.2 `Q-01` Fleet Margin (`93 -> 94 -> 95` Shards) & Variance-Safe Upward Ratchet Plan

#### A. Verified `2026-12-07-24a76b6-summary.json` Live 2-vCPU CI Run (`47872655051`) & Upward Ratchet Table

| Package | `v1.8.0` Floor | Live `24a76b6` (`detected / valid`) | Timeout Pool | **Locked Wave 20 Floor** | Exact Margin at `v1.8.0` (`pp` / Mutants) | Policy Rationale |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `60.71%` (`9,049 / 14,906`) | `368` | **`60%` (HOLD)** | `+0.71 pp` (`+105` muts) | `61%` fails immediately (`60.71% < 61%`). |
| **`@sjcad/interchange`** | `46%` | **`50.09%`** (`8,745 / 17,457`) | `303` | **`48%` (`+2 pp`)** | **`+2.09 pp` (`+365` muts)** | Locks in Wave 19's `+2.77 pp` jump with `+365`-mutant safety margin (`1.2×` timeout pool); new Wave 20 `step-ap242-pmi.ts` (`>= 70%` kill) will lift score further to `~50.5–51.5%`! |
| **`@sjcad/leather`** | `40%` | `41.08%` (`5,945 / 14,471`) | `273` | **`40%` (HOLD)** | `+1.08 pp` (`+156` muts) | Confirmed Wave 19 variance prediction (`41.39% -> 41.08%` = only `+11` muts above `41%`!). Keep locked at `40%`. |
| **`@sjcad/horology`** | `33%` | `33.27%` (`350 / 1,052`) | `0` | **`33%` (HOLD)** | `+0.27 pp` (`+2` muts) | Unchanged (`+2`-mutant buffer only). |
| **`@sjcad/assembly`** | `61%` | `62.53%` (`2,860 / 4,574`) | `128` | **`61%` (HOLD)** | `+1.53 pp` (`+69` muts) | `62%` shrinks margin to `+24` muts vs `128`-mutant timeout pool. |
| **`@sjcad/cam`** | `35%` | `37.76%` (`4,835 / 12,805`) | `153` | **`35%` (HOLD)** | `+2.76 pp` (`+353` muts) | Just ratcheted `+7 pp` in Wave 19; hold steady at `35%`. |

#### B. Exact 2-Way File-Boundary Split of `interchange-2d-drawing-gdt` (`93 -> 94` Shards) & Dedicated `step-ap242-pmi` Shard (`94 -> 95` Shards)

| Stage | Shard Change | Exact `mutate` Pattern | Verified LOC (`Share`) | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 20A Track A (`93 -> 94`)** | Split `interchange-2d-drawing-gdt` (`46.82 m` live!) at natural file boundary (`0` line-range anchors; `splitFileCount` stays `18`!) | • **`interchange-2d-drawing-gdt`**: `src/2d/technical-drawing-gdt.ts`<br>• **`interchange-2d-drawing-multisheet`**: `src/2d/technical-drawing-multisheet.ts` | `1,261 LOC (54.9%)`<br>`1,034 LOC (45.1%)` | **`~25.7 min`**<br>**`~21.1 min`** |
| **Phase 20B Sole Integrator (`94 -> 95`)** | Add dedicated shard for new pure-TS Wave 20 module (protecting `interchange-3d` [`7` files, `3,140 LOC`] from growth!) | • **`interchange-3d-step-pmi`**: `src/3d/step-ap242-pmi.ts` | `~450–550 LOC` | **`~10–16 min`** |

- **Fleet Accounting Across All 5 Synchronized Files:**
  - `.github/workflows/mutation.yml`: `93 -> 94` (Phase 20A) -> **`95`** (Phase 20B) — update workflow title `95-Shard Phase 1 + 2A`, dispatch description `all 95 parallel shards`, and summarize job name `Merge 95 Shards & Enforce Package Thresholds`.
  - `scripts/run-mutation-summary.mjs`: `interchange.shards` `22 -> 23` (Phase 20A) -> **`24`** (Phase 20B); total `93 -> 94 -> 95`.
  - `packages/interchange/stryker.config.json`: Phase 20A bumps `thresholds.break: 46 -> 48`; Phase 20B appends `"src/3d/step-ap242-pmi.ts"` (`mutate` count `33 -> 34`).
  - `packages/interchange/vitest.stryker.config.ts`: Phase 20B appends **ONLY** `'tests/3d/step-ap242-pmi.test.ts'` (100% pure-TS, ZERO OCCT-WASM imports — **NEVER** `tests/3d/step-ap242-pmi-brep.test.ts`!).
  - `packages/kernel/tests/w11-group-q-tools.test.ts`: Phase 20A updates `lockedFloors.interchange: 46 -> 48`, `expectedShards` `93 -> 94` (`totalMutatedFiles = 106`, `totalPureModules = 89`, `splitFileCount = 18` unchanged!), and CLI negative control for `interchange = 47%`; Phase 20B updates `expectedShards` `94 -> 95`, `totalMutatedFiles = 107`, `totalPureModules = 90` (`splitFileCount = 18` unchanged!).
- **Fleet Ceiling After Wave 20:** **`95 / 95` (`100%`) of CI shards `<= 39.95 min <= 40.0 min`** (`93 / 95 <= 37.28 min`, `>= 50 min` below the `90 min` job ceiling!).

---

### 4.3 `INBOX.md` `D-02` Phase 1+2 UX Unification, Lean `X-04` App UI & `OR-18` Manual Sync

1. **Exact `INBOX.md` UX Cleanup (`packages/app/src/styles.css:3556-3558`):**
   - Delete the 3-line hiding rule `.mach-d02-details[open] + .mach-d02-details:not([open]) { display: none; }` (`styles.css:3556-3558`).
   - Update `packages/app/e2e/hover-help.spec.ts:160-173` so `mach-d02-details` stays open when `mach-d02-gdt-details` is opened (proving live DOM coexistence and `100%` `OR-14` coverage while BOTH accordions are open simultaneously!).
   - **Exact Layer 2 Golden Impact Analysis (`20-w17-technical-drawings.handson.ts` & `01`–`22`):**
     - `01`–`09`, `11`–`19`, `21`: never open `MachineryPanel` -> **`0.0000%` (`0 px`) drift**.
     - `10-04.png`: `MachineryPanel` HLR tab has both accordions collapsed -> rule never matched -> **`0.0000%` (`0 px`) drift**.
     - `20-01.png`, `20-02.png`, `20-04.png`: scroll back up to `mach-hlr-svg-preview` (`L62`, `L97`, `L181`), pushing the bottom of expanded `mach-d02-details` and sibling `mach-d02-gdt-details` below the scroll fold -> **`0.0000%` (`0 px`) drift**.
     - **`20-03.png`** (`L129-141`): scrolls to `mach-d02-export-pdf-btn` (`L130`) and then `mach-hlr-export-status` (`L141`); when `styles.css:3556-3558` is removed, the collapsed `<summary>` of `mach-d02-gdt-details` becomes honestly visible immediately below `mach-d02-details` inside the right-hand `MachineryPanel` drawer (`x >= 910 px`). Authorize Phase 20B Sole Integrator to refresh **strictly `docs/handson/goldens/20-w17-technical-drawings/20-03.png`** in a dedicated atomic commit ONLY if diff > `0.0000%`, WITH mandatory proof that **`0 px` (`0.0000%`) changed in the 3D viewport & top chrome (`x < 910 px`)**!
     - `22-01..22-04.png`: `mach-d02-details` is collapsed while `mach-d02-gdt-details` is open -> rule never matched! Placing the new `Export STEP AP242 + PMI (X-04)` button in a new bottom Row 6 inside `d02GdtDetails` (below `mach-d02-gdt-export-pdf-btn`) keeps it below the scroll fold in `22-01..22-03` (verify `0.0000%` drift empirically on `22-01..22-04`!).
2. **Lean `X-04` Semantic PMI Export UI (`52 -> 52` Unchanged Worker RPCs!):**
   - Extend `HlrPackageExportFormat` (`packages/app/src/worker/protocol.ts:748-754`) with `'step-ap242-pmi'` (`52 -> 52` Worker RPC pairs — ZERO new `WorkerRequest` variants!).
   - In `packages/app/src/worker/cad.worker.ts::handleExportHlrOrSetupPackage` (`L3769`), handle `format === 'step-ap242-pmi'` via `exportStepAp242WithSemanticPmi` reusing active HLR source (`active-document` / `active-sheet-metal` / `active-assembly`), `D-02` Phase 2 GD&T controls (`gdtCharacteristic`, `gdtToleranceMm`, `gdtModifier`, `gdtIncludeDatums`), and `title`/`partNumber`, returning verified canonical STEP AP242 + PMI + CAx-IF GVP text (`P-13 = 0`, `P-17 = 0`).
   - In `packages/app/src/ui/machinery-panel.ts`, add 1 compact button `Export STEP AP242 + PMI (X-04)` (`data-testid="mach-d02-export-step-pmi-btn"`) at the bottom row of `d02GdtDetails` invoking `callbacks.onExportHlrOrPackage('step-ap242-pmi', this.#collectHlrParams(true, true))`.
   - Register `mach-d02-export-step-pmi-btn` lexicographically in `packages/app/public/knowledge/hover-help-v1.json` (`OR-14` `100%`, `0` orphans).
3. **`OR-18` Platform & Science Manual Sync (`64 -> 65` `EQ-*`, `"1.8.0" -> "1.9.0"`, `+0 B` `P-18`):**
   - Bump `docs/manual/formula-registry.json::platformVersion` `"1.8.0" -> "1.9.0"`, append **`EQ-INT-014`** (`65` formulas total).
   - Update `docs/manual/{README,01-platform-architecture-and-precision,04-assemblies-machinery-and-sheet-metal,06-interchange-and-physical-manufacturing,08-calibration-accuracy-audit-and-diagnostics}.md` (`occt-wasm@5.18.6-sjcad.3`, `X-04` `MUST-MATCH` `83/25/4` `109/112`, `95`-shard `Q-01`, `65` `EQ-*`, `"1.9.0"`).
   - Expand `packages/app/tests/manual-science-audit.test.ts` (`'1.9.0'`, `65`, Test **`19 / 19`** with live `EQ-INT-014` semantic PMI + CAx-IF GVP round-trip proof & zero-CDN deterministic `dist/manual.html`).

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero weakened tolerances or skipped tests:

| Verification Gate | Exact Mathematical / Metrology Assertion |
| :--- | :--- |
| **Stage 0B `INFRA-WASM-3` Raw Binding & Guard Suite (`packages/kernel/tests/infra-wasm-3-pmi-and-guards.test.ts`)** | 1. **Full XCAF Semantic PMI (`X-04`):** Round-trip a machined plate with Datums `[A][B][C]` and **all 7 `GdtCharacteristicId`s** including `flatness` (`0.010 mm`, `0` datums, `RFS`), `perpendicularity` (`0.025 mm`, `[A]`, `RFS`), `parallelism` (`0.020 mm`, `[A]`), `position` (`Ø0.050 mm Ⓜ`, `[A][B Ⓜ][C]`), `concentricity` (`Ø0.002 mm`, `[A]`), `circular-runout` (`0.015 mm`, `[A]`, `RFS`), `total-runout` (`0.020 mm`, `[A]`, `RFS`) -> assert exact datum count `3`, exact tolerance count `7`, every tolerance value error **`<= 1e-6 mm`**, exact `diameterZone` (`true`/`false`), exact tolerance modifier (`RFS`/`MMC`/`LMC`), exact ordered datum precedence (`[A][B][C]` NOT corrupted when another FCF puts `[B][A]`!), exact per-datum modifier, and **`P-13 = 0`** (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).<br>2. **`BRepBndLib::AddOptimal` & `1e12 mm` Guard:** Synthetic `1e13 mm` translated/huge shape STILL throws `"exceeds 1e12 mm safe mesh limit"` (`00000754` preserved, `P-13 = 0`); valid finite shape with toroidal/trimmed faces meshes cleanly (`triangleCount > 0`, `P-13 = 0`).<br>3. **Trimmed-Surface UV Clamp Negative Controls:** Slightly overshot boundary trim succeeds without `Standard_ConstructionError`; grossly inverted/NaN/disjoint trim STILL throws cleanly (`P-13 = 0`).<br>4. **Desktop Corpora & `P-07`:** Cached `00000436` (`Piston`, all `6/6` solids preserved!), `00000533`/`00000997` verified on desktop, `00000754` refused cleanly, `P-07 <= 475 ms` watch, WASM **`<= 4,800,000 B`**, live 3-OS `E-02` PASS (`matchesNodeKernel: true`). |
| **Pure-TS STEP AP242 PMI Codec (`packages/interchange/tests/3d/step-ap242-pmi.test.ts`, `Q-01 >= 70%`)** | 1. **Mapping & Validation:** All 7 characteristics round-trip `GDT_TO_XCAF_TOLERANCE_KIND <-> XCAF_TO_GDT_CHARACTERISTIC`; `normalizeStepAp242PmiPayload` sorts datums `[A,B,C]` and FCFs deterministically regardless of input order.<br>2. **Negative-Control Grammar Traps:** Throws `RangeError` on `flatness` with datum `A`, `flatness` with `diameterZone: true`, `runout` with `MMC`/`LMC`, forbidden datum letters `I`/`O`/`Q`, duplicate datum `[A, A]`, undefined datum ref `D`, `toleranceMm <= 0` or `NaN`, negative/non-integer `faceIndex`.<br>3. **Part 21 Audit & Round-Trip Comparator:** `auditStepAp242SemanticPmiText` detects AP242 schema, PMI keywords, modifiers, CAx-IF GVP, and flags missing entities or wall-clock timestamps; `compareStepAp242PmiRoundTrip` passes at `1e-7 mm <= 1e-6 mm` and FAILS at `2e-6 mm > 1e-6 mm`, missing datum, wrong modifier, wrong `diameterZone`, or reordered datums `[B,A]` vs `[A,B]`! |
| **B-Rep `X-04` `MUST-MATCH` Benchmark Suite (`packages/interchange/tests/3d/step-ap242-pmi-brep.test.ts`, Excluded from Stryker!)** | 1. **`X-04` `verify` Metric Test (Title tagged `X-04` with explicit `[value=...]`):** Exports `MG-3` fixture plate (`120 × 80 × 15 mm` w/ 4-hole bolt circle, `machining` profile) AND `HG-2` horology mainplate (`Ø30 mm` w/ `Ø1.200 mm` jewel bore, `horology` profile `1e-4 mm`, `Ø0.002 mm` concentricity!) via `exportStepAp242WithSemanticPmi` -> asserts `auditStepSyntax(..., 'AP242').valid === true`, `auditStepAp242SemanticPmiText.valid === true`, `extractCaxIfValidationProperties` **`<= 1e-6 rel`** (`X-02` coexistence!), `verifyStepAp242SemanticPmiRoundTrip` **`maxToleranceValueErrorMm <= 1e-6 mm`** (all 7 characteristics, `RFS`/`MMC`/`LMC`, `Ø`, `[A][B][C]`), **`K-08` `3×` SHA-256 byte-identical**, and **`P-13 = 0`**!<br>2. **Registry Contract (`bench-registry.test.ts`):** Verifies `83 MUST-MATCH / 25 BEAT / 4 DECLARED-GAP`, `{ verify: 77, bench: 26, report_only: 9 }`, and `X-04` (`tier: 'MUST_MATCH'`, `gate: 'verify'`, `target: 1e-6`, `gapReason: undefined`). |
| **E2E (`w20-step-ap242-pmi.spec.ts`) & Layer 2 Script `23` (`23-w20-step-ap242-pmi.handson.ts`)** | • **E2E (`<= 25 s`):** Verifies BOTH `mach-d02-details` AND `mach-d02-gdt-details` open simultaneously (`INBOX.md` fix!), `OR-14` hover-help `100%`, clicks `mach-d02-export-step-pmi-btn`, verifies downloaded `.step` contains `AP242_MANAGED_MODEL_BASED_3D_ENGINEERING`, `DATUM(`, `POSITION_TOLERANCE`, `MAXIMUM_MATERIAL_REQUIREMENT`, `CAx-IF GVP v4.6`, `0` console/page/WebGL errors, and `E-01` offline SW.<br>• **Layer 2 Script `23` (`0` hooks, `4/4 PROVED_FAIL`, atomic golden dir `23-w20-step-ap242-pmi/`):** 4 visual steps (Simultaneous Phase 1 + Phase 2 open accordions, Active Part STEP AP242 + PMI export, Active Gearbox Assembly STEP AP242 + PMI export, Clean close). Plus scoped `20-03.png` refresh (`0 px` drift on `x < 910 px`) and **`21/21` other historical dirs (`01`–`19`, `21`, `22`) `0.0000%` untouched**! |
| **`Q-01`, `OR-18` & Desktop Regression** | Live 2-vCPU CI `95`-shard `Q-01` (`95/95 <= 40.0 min`, `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, `6/6` floors `60/48/40/33/61/35` PASS); `npm run manual:audit` **`19 / 19 PASS`** (`65` `EQ-*`, `"1.9.0"`); `bench --check-regression` **`25 / 25 PASS`** (`109/112` Scorecard `83/25/4`, `P-07 <= 475 ms`, `X-04 PASS`, `X-05 >= 98.20%` target). |

---

## 6. Risks, Unknowns, Recommended Wave 20 Track Topology & Proposed `ADR 032` Outline

### 6.1 Key Risks & Mitigations (`Unverified — needs spike` Tagged Explicitly)

| Risk / Unknown | Severity | Mitigation |
| :--- | :---: | :--- |
| **OCCT V8.0.2 `STEPCAFControl_Writer` Per-FCF Datum Precedence & `MMC`/`LMC` Datum Modifiers (`Unverified — needs spike`)** | **Medium–High** | Stage 0B Step 0 runs a direct C++ round-trip test with 2 FCFs sharing Datum `A` at positions 1 and 2 + `[B Ⓜ]` BEFORE publishing `5.18.6-sjcad.3`. Verifies exact Part 21 keywords (`DATUM_SYSTEM`, `REFERENCED_MODIFIED_DATUM`, `MAXIMUM_MATERIAL_REQUIREMENT`, `CYLINDRICAL_OR_CIRCULAR`) and readback via `STEPCAFControl_Reader`. |
| **`P-18` App JS Headroom (`488,133 B`, only `1,867 B` below `490,000 B` Target)** | **Medium** | `INFRA-WASM-3` glue (`~+250–900 B`) + `step-ap242-pmi` (`~+1.5–3.0 KB` net post 2-pass refresh) will cross `490,000 B` unless headroom is reclaimed. Defer binding **Stage 0A Reclamation (`<= 478 KB`) vs Phase 20B Standby Trim Valve (`W20-R1..R4`)** decision to `@hamilton` (`A16`). |
| **`00000533` / `00000997` Exact C++ Callsite & `00000436` `AddOptimal` Verification (`Unverified — needs spike`)** | **Low–Med** | Stage 0B Step 0 logs exact `(surfaceType, bounds, V1, V2)` on cached `00000533`/`00000997` and verifies `00000436` `AddOptimal` + `00000754` `1e12 mm` refusal locally BEFORE publishing tarball. Committed `X-05` floor stays `>= 98.10%` (`0` regressions); target `>= 98.20%` (`+1` `00000436`); stretch `>= 98.40%` (`+3` w/ `00000533`+`00000997`). |
| **`wasm-opt -O4` Codegen Jitter on `P-07` (`458.416 ms <= 475 ms` Watch)** | **Low–Med** | Zero edits to `BOPAlgo` (`004`/`005` untouched); Stage 0B runs uncontended desktop `P-07` check before merging (`NO-GO` if `> 475 ms` watch or `> 500 ms` hard!). |
| **`22-03.png` Fold Visibility When Adding Row 6 Button Inside `d02GdtDetails`** | **Low** | `mach-hlr-export-status` sits above `d02Details` and `d02GdtDetails` (`machinery-panel.ts:780-783`); placing `mach-d02-export-step-pmi-btn` at the very bottom Row 6 keeps it below the fold in `22-01..22-04` (verified live in Phase 20B!). |

### 6.2 Recommended Disjoint Wave 20 Track Topology (`A ∩ B = A ∩ C = B ∩ C = ∅`)

1. **Stage 0A *(Conditional on `@hamilton` `A16` Verdict)* — `W20-STAGE0A-P18-RECLAMATION` (`chore/wave-20-seam-prep`):**
   - If `A16` mandates Stage 0A, reclaim `P-18 <= 478,000 B` (zero behavior change, `0` WASM edits, `99/99` Layer 2 `0.0000%` drift) -> Dual `@jay` + `@hamilton` -> merge to `main`. Otherwise skip straight to Stage 0B.
2. **Stage 0B *(MANDATORY SEQUENTIAL FIRST WASM STAGE)* — `W20-STAGE0B-INFRA-WASM-3` (`feat/wave-20-infra-wasm-3`):**
   - Owns: `wasm/upstream.json`, `wasm/THIRD_PARTY_NOTICES.md`, `wasm/patches/facade/005-xcaf-pmi-ex-and-optimal-bbox.patch`, `wasm/patches/facade/006-ts-xcaf-pmi-ex-and-version.patch`, `wasm/patches/occt/006-trimmed-surface-uv-clamp.patch`, `packages/kernel/package.json`, `package-lock.json`, `packages/app/occt-wasm-vite-plugin.ts` *(docblock only)*, `packages/kernel/tests/infra-wasm-3-pmi-and-guards.test.ts`.
   - Binary Gate: `occt-wasm@5.18.6-sjcad.3` live on `dwaynechristopher73/sjcad-occt-wasm`, pinned `sha512`, `npm ci` clean, WASM `<= 4,800,000 B`, `P-07 <= 475 ms`, `P-13 = 0`, live 3-OS `E-02` PASS, desktop `00000436`/`00000754` verified -> Dual `@jay` + `@hamilton` -> merge to `main`.
3. **Phase 20A — 3 Parallel Pairwise-Disjoint Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅` off post-Stage-0B `main`):**
   - **Track A (`W20-Q01-MARGIN-AND-RATCHET`, `feat/wave-20-track-a`, `+0 B` `P-18`):**
     - `.github/workflows/mutation.yml` (`93 -> 94` shards: split `interchange-2d-drawing-gdt` at file boundary into `interchange-2d-drawing-gdt` + `interchange-2d-drawing-multisheet`), `scripts/run-mutation-summary.mjs`, `packages/interchange/stryker.config.json` (`break: 46 -> 48`), `packages/kernel/tests/w11-group-q-tools.test.ts` (`94` shards, `lockedFloors = {60,48,40,33,61,35}`, `interchange = 47%` negative control).
   - **Track B (`W20-KERNEL-XCAF-PMI-ADAPTER`, `feat/wave-20-track-b`):**
     - `packages/kernel/src/port/brep-kernel.ts` *(additive `XcafGeomToleranceModifier`, `XcafDatumReferenceSpec`, `XcafImportedDatum`, extended `XcafGeomToleranceSpec` / `XcafImportedGeomTolerance` / `XcafImportResult`)*, `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(wire `addGeomToleranceEx` / `getGeomTolerancesEx` / `getDatums` + validation; `0` edits to `booleanOp`/`filletShape`)*, `packages/kernel/tests/infra-wasm-1-custom-occt.test.ts` *(extended PMI round-trip tests)*, `packages/kernel/tests/step-healing.test.ts` *(optimal bbox & UV trim guard regression tests)*. **ZERO edits to `metric-registry.ts`, `packages/interchange/**`, `packages/app/**`, or `mutation.yml`!**
   - **Track C (`W20-INTERCHANGE-STEP-PMI-PURE`, `feat/wave-20-track-c`, `+0 B` WASM):**
     - `packages/interchange/src/3d/step-ap242-pmi.ts` *(`[NEW]`, 100% pure-TS codec, validator, ISO 10303-21 Part 21 PMI entity parser/auditor, round-trip diff comparator)*, `packages/interchange/tests/3d/step-ap242-pmi.test.ts` *(`[NEW]`, 100% pure-TS, `>= 92%` V8 lines, `>= 70%` Stryker, `0` OCCT imports)*. **ZERO edits to `packages/interchange/src/3d/index.ts`, `packages/interchange/src/index.ts`, `stryker.config.json`, `vitest.stryker.config.ts`, or `packages/kernel/**`!**
   - Recommended merge order: **`Track A -> Track B -> Track C`** (`0` merge conflicts in any order!).
4. **Phase 20B — Sole Integrator Track D (`W20-APP-INTEGRATION-X04-AND-V1-9`, `feat/wave-20-track-d`, off post-20A `main`, `20B-a`/`20B-b` 70% checkpoint valve):**
   - Add `packages/interchange/src/3d/step-ap242-pmi-brep.ts` + `packages/interchange/tests/3d/step-ap242-pmi-brep.test.ts` (full `X-04` `verify` benchmark suite!), export both from `packages/interchange/src/3d/index.ts` (`0` `TS2308`).
   - Atomically promote `X-04` (`DECLARED_GAP -> MUST_MATCH`, `82/25/5 -> 83/25/4`, `{ verify: 77, bench: 26, report_only: 9 }`) in `packages/kernel/src/bench/metric-registry.ts` & `packages/kernel/tests/bench-registry.test.ts`!
   - Wire `interchange-3d-step-pmi` (`94 -> 95` shards, `106 -> 107` pure modules, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `w11-group-q-tools.test.ts`).
   - Remove `packages/app/src/styles.css:3556-3558` (`INBOX.md` UX fix + scoped `20-03.png` refresh with `x < 910 px` `0 px` proof!); wire `'step-ap242-pmi'` on existing `EXPORT_HLR_OR_SETUP_PACKAGE` (`52 -> 52` RPCs: `protocol.ts`, `cad.worker.ts`) + `mach-d02-export-step-pmi-btn` in `machinery-panel.ts` + `OR-14` `hover-help-v1.json` + `hover-help.spec.ts` + mandatory 2-pass `collectUnifiedChunkCopyBlocks` refresh (`shop-catalogs-v1.json`) + `OR-18` manual sync (`64 -> 65` `EQ-*`, `EQ-INT-014`, `"1.9.0"`, `19/19`) + E2E `w20-step-ap242-pmi.spec.ts` + Layer 2 Script `23` (`23-w20-step-ap242-pmi.handson.ts`, `4/4 PROVED_FAIL`, `21/21` other golden dirs untouched!).
5. **Stage Close (`chore/wave-20-close` -> annotated tag `v1.9.0`):**
   - Uniform `1.8.0 -> 1.9.0` bump, `INBOX.md` UX note moved to `Processed Injected Notes`, full desktop `verify`, `manual:audit` (`19/19`, `65` `EQ-*`, `"1.9.0"`), `Q-02`, live 2-vCPU CI `95`-shard `Q-01` (`95/95 <= 40.0 min`, `6/6` floors `60/48/40/33/61/35` PASS), live 3-OS `E-02` parity, fresh desktop corpora (`X-03`/`F-02`/`X-05` verifying `00000436` + `00000533`/`00000997` + `00000754`), Layer 2 `01`–`23`, `bench --check-regression` vs `v1.8.0` (`88bd256`, **`109/112` Scorecard `83/25/4`**, `X-04 PASS`, `P-07 <= 475 ms`), Dual `@jay` + `@hamilton` Brief `H16` Sign-Off -> cut annotated tag **`v1.9.0`**!

### 6.3 Proposed `ADR 032` Outline for `@adams`
1. **Context & Verified `v1.8.0` Baseline (`3c3f3f1` / `88bd256`):** `108/112` Scorecard (`82/25/5`), `P-18 = 488,133 B`, WASM `4,625,179 B`, `93/93` live CI `Q-01` (`interchange-2d-drawing-gdt` `46.82 m`, `@sjcad/interchange 50.09%`), pending `INBOX.md` `styles.css:3556-3558` UX note.
2. **Decision 1 — `P-18` Headroom Strategy & Binding Hard Cap Ladder (`A16` Verdict: Stage 0A vs Phase 20B Trim Valve, `<= 490 KB` Target / `<= 495 KB` Hard Cap, `<= 4.800 MB` WASM Watch).**
3. **Decision 2 — Mandatory Stage 0B Bundled `INFRA-WASM-3` (`occt-wasm@5.18.6-sjcad.3`, `0` New OCCT Toolkits, `0` `BOPAlgo` Edits): Full `X-04` XCAF Semantic PMI + `BRepBndLib::AddOptimal` (`00000436`) + Surgical UV Trim Clamp (`00000533`/`00000997`).**
4. **Decision 3 — `ADR 011` Amendment Promoting `X-04` (`DECLARED-GAP -> MUST-MATCH`, `82/25/5 -> 83/25/4`, `108 -> 109 / 112`) & Pure-TS `@sjcad/interchange` Semantic PMI Codec (`step-ap242-pmi.ts`, `X-02` CAx-IF GVP Coexistence, `K-08` / `E-02` Parity).**
5. **Decision 4 — `Q-01` Fleet Margin (`93 -> 94 -> 95` Shards, `100% <= 40.0 min`, `interchange-2d-drawing-gdt` File Split + `interchange-3d-step-pmi`) & Safe Upward Ratchet (`@sjcad/interchange 46% -> 48%`, Holding `60/40/33/61/35`).**
6. **Decision 5 — `INBOX.md` `D-02` Phase 1+2 Accordion UX Unification (Delete `styles.css:3556-3558`, Scoped `20-03.png` Refresh w/ `x < 910 px` `0 px` Proof), Lean `X-04` UI (`52 -> 52` RPCs, `OR-14` `100%`, E2E + Layer 2 Script `23`) & `OR-18` Manual Sync (`64 -> 65` `EQ-INT-014`, `"1.9.0"`).**
7. **Decision 6 — Staged Wave 20 Disjoint Execution Topology & Mandatory Dual `@jay` + `@hamilton` Brief `H16` Sign-Off.**
