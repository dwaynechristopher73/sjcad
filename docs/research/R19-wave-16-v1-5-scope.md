# R19 — Wave 16 (`v1.5.0`) Research Specification: `INFRA-WASM-2` (`5.18.6-sjcad.2`) & Full `G-11` #4 Direct Face Edit, Final `37 -> 52/52` 2-vCPU CI `Q-01` Closure + Completeness Guard, and `OR-18` Manual Sync

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-04`
- **Target Release:** **Wave 16 (`v1.5.0`)** — branched off clean `v1.4.0` `main` (`66a711d`, integrated code commit `2709f77`, annotated tag `v1.4.0`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md), [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md), [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 014`](../decisions/014-custom-occt-wasm-and-wave-4-architecture.md), [`ADR 021`](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 027`](../decisions/027-wave-15-v1-4-architecture.md), [`R18`](./R18-wave-15-v1-4-scope.md)
- **Coordination Dependency:** Pairs directly with Hamilton's (`@hamilton`) `docs/analysis/A12-wave-16-p18-headroom-and-v1-5-metrology.md` — at `v1.4.0`, **`P-18 = 489,206 B / 500,000 B`** (`10,794 B` reserve; `5,794 B` below `495,000 B` release cap across `3` `.js` assets; **`4,620,162 B` WASM** with `179,838 B` below `4.800 MB` internal budget and `379,838 B` below `5.000 MB` hard limit). Hamilton owns the binding `P-18` Stage 0 vs in-track reclamation verdict and Brief `H12` metrology veto gate.
- **Immutable Locks Preserved:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS Brotli `q=11` / `5,000,000 B` WASM Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts` remain **100% immutable**. Strictly `0` corpus CAD files in Git, `0` PR CI network calls, and zero weakened numeric tolerances (`F02_MAX_VOL_REL_ERROR = 1e-5`, `X-03 <= 1e-6`, `P-07 <= 500 ms`, `P-13 = 0`, `P-17 = 0`).

---

## 1. Executive Recommendation

**Decisive Primary Recommendation (Option A — Ship `INFRA-WASM-2` `occt-wasm@5.18.6-sjcad.2` + Full `G-11` #4 `Direct Face Edit`, Closing `4/4` `G-11`):** Execute **Wave 16 (`v1.5.0`)** across **3 tightly engineered pillars**:

1. **Pillar 1 — `INFRA-WASM-2` (`5.18.6-sjcad.2`, ZERO New OCCT Toolkits!) + Full `G-11` #4 (`Direct Face Edit`) + `OR-16` Anisotropic `gtransformWithHistory`:**
   - **Forensic Toolkit Breakthrough (`wasm/scripts/build-local.sh:155-161` & `wasm/upstream.json:35-58`):** Every OCCT V8.0.2 C++ class required for SolidWorks/Fusion-class **Direct Face Edit** is **ALREADY compiled and linked** inside `occt-wasm@5.18.6-sjcad.1`:
     - **`libTKOffset.a`** *(ALREADY LINKED)*: `BRepOffset_MakeOffset` (`SetOffsetOnFace(F, d)` with global `Offset = 0.0`, `MakeOffsetShape()`, `Modified`/`Generated`/`IsDeleted` history) AND `BRepOffsetAPI_DraftAngle` (exact planar/cylindrical/conical face rotation around a neutral plane intersecting a pivot axis).
     - **`libTKBO.a`** *(ALREADY LINKED)*: `BRepAlgoAPI_Defeaturing` (`AddFaceToRemove`, `SetToFillHistory(Standard_True)`, `Modified`/`Generated`/`IsDeleted` + `History()`).
     - **`libTKBRep.a` & `libTKShHealing.a`** *(ALREADY LINKED)*: `BRepTools_History`, `BRepTools_ReShape`, `BRepTools_Modifier`, `ShapeBuild_ReShape`, `ShapeFix_Solid`.
     - **`libTKTopAlgo.a`** *(ALREADY LINKED)*: `BRepBuilderAPI_GTransform` (already bound without history as `occt.generalTransform` at `raw-types.d.ts:284`).
     - **`libTKFeat.a`** (`BRepFeat_MakeDPrism`) is in `excludedToolkits` (`wasm/upstream.json:56`) and **DOES NOT NEED TO BE LINKED** — avoiding `~40–90 KB` Brotli bloat (`Unverified — needs spike`)!
   - **Exact `5.18.6-sjcad.2` Additive C++ Surface (`~+4–18 KB` WASM Br11 -> `~4.624–4.638 MB << 4.800 MB` budget / `5.000 MB` hard limit, `Unverified — needs spike`):**
     1. **`offsetFacesWithHistory(...)`** (`BRepOffset_MakeOffset::SetOffsetOnFace` with global `Offset = 0.0` + `EvolutionData`) — native per-face **Offset Face** on planar, cylindrical (resizing holes/bosses!), conical, spherical, toroidal, and freeform B-spline faces with automatic adjacent-face extension/re-intersection and full persistent topology tracking (`F-06`).
     2. **`defeatureWithHistory(...)`** (`BRepAlgoAPI_Defeaturing` + `SetToFillHistory(true)` + **explicit non-deletion/no-op rejection** fixing the outer planar face silent no-op bug! + `EvolutionData`) — native **Delete Face (Heal)** for fillets, chamfers, holes, pockets, and bosses with persistent naming history.
     3. **`moveFacesWithHistory(...)`** — native **Move Face** (`translate` via exact planar normal projection `d_i = V · n_i` through `BRepOffset_MakeOffset::SetOffsetOnFace` and rigid cylindrical/boss feature relocation via defeature-reapply spike; `rotate` via exact pivot-axis neutral-plane mapping through `BRepOffsetAPI_DraftAngle` + `EvolutionData`).
     4. **Piggyback Win #1 — `gtransformWithHistory(...)`** (`BRepBuilderAPI_GTransform` + `EvolutionData`) — eliminates Wave 13's `OR-16` `ANISOTROPIC_BREP_UNSUPPORTED` limitation so `mold_compensation` scales `STEP AP242` B-Rep solids anisotropically `[Sx, Sy, Sz]` just like `STL`/`3MF`!
     5. **Piggyback Win #2 — `BRepMesh` `1e12 mm` Bounding-Box Guard** (`~15` lines C++ in `tessellate`/`tessellateRelative`) — converts `X-05` `00000754` (`diag = 2.83e+100`) WASM OOB abort into a clean structured JS error (`P-13 = 0`). *(Honest Disclosure: the `4` remaining `X-05` `60 s` timeouts `00000414/0730/0959/0432` are single-threaded `STEPControl_Reader` parser ceilings on `18–195 MB` files, and the `25` remaining `F-02` `nearMiss` designs are Fusion STEP `1e-3..7.6e-3 mm` `BRepGProp` quadrature ceilings — `INFRA-WASM-2` will NOT weaken `F-02` or un-`-Oz` `TKDESTEP`.)*
   - **Why Option A Beats `+0 B` WASM Alternatives:** All `18/18` owner requirements (`OR-01`–`OR-18`) and all `7/7` North Star milestones (`M0`–`M7`) are already 100% shipped as of `v1.4.0`. Shipping **`G-11` #4 (`Direct Face Edit`)** closes **`4/4` (`100%`) of `G-11`** (Configurations `v1.0.0`, Exploded Views `v1.3.0`, 3D Sketch `v1.4.0`, Direct Face Edit `v1.5.0`) while solving real daily-shop pain across **all 3 verticals** (STEP buckle/hardware prep for Leather/Foundry, STEP vendor bore/face tweaks for Machinery, micron face/pocket edits for Horology) AND unlocks anisotropic B-Rep `OR-16` mold compensation — with **`52 -> 52` unchanged Worker RPCs** and **`0.0000%` drift across all `18` existing Layer 2 goldens (`01`–`18`)** by mounting `Direct Edit` (`create-direct-edit-btn`) in `SOLID -> SOLID TOOLS` (`ribbon-group-m34c`, `ribbon.ts:521`, right after `moldComp`)!
   - *(Operational Prerequisite Flagged Honestly:* Publishing `occt-wasm-sjcad-5.18.6-sjcad.2.tgz` to public companion repo `dwaynechristopher73/sjcad-occt-wasm` requires triggering `.github/workflows/build-occt-wasm.yml` with `publish_release: true` [or authenticated `gh release create`] BEFORE Phase 16A Track C pins the URL + `sha512` in `package-lock.json`. If the owner wishes to avoid any companion-repo release step in Wave 16, **Fallback Option B1** is **`X-04` Full Semantic GD&T / MBD PMI Authoring in STEP AP242** using the ALREADY-compiled `XCAFDoc_DimTolTool` bindings at `+0 B` WASM.)*

2. **Pillar 2 — Final `37/40 -> 52/52` 2-vCPU CI `Q-01` Closure (`<= 45 min` / Shard, `0` Timeouts, `0` RuntimeErrors) & Strict Missing-Shard / Missing-File Completeness Guard:**
   - Rebalance `.github/workflows/mutation.yml` from **`40 -> 52` canonical shards** (all `96` existing pure-TS modules in Phase 16A -> `97` after Phase 16B appends `src/features/direct-edit-schema.ts`), **programmatically verified on `/tmp/sjcad-plan-wave-16` with `0` omissions, `0` overlaps, `999999` EOF sentinels, and exact verified blank-line top-level/method boundaries** across all `8` split files (`dogleg-solver.ts`, `document-session.ts`, `feature-schema.ts`, `document-persistence.ts`, `nester.ts`, `squish-solver.ts`, `mate-solver.ts`, `milling-25d.ts`):
     - Fix all **`3` `90 min` timed-out shards** from run `47300322590`: split `cam-milling-25d-b` into `3` COL0-boundary shards (`b: 1125-1440` bitmap/engagement inner loops, `c: 1441-2002` `generateAdaptive2DToolpath`, `d: 2003-999999` drill/thread-mill), split `kernel-profile-topo` (`3,393` mutants) into `2` (`kernel-profile-extract` + `kernel-topo-datum-prec`), and split `kernel-solver-dogleg` into `2` (`1-1171` + `1172-999999`)!
     - Fix the **`9` passing shards running `50–83 min`**: rebalance `feature-schema.ts` split from `L1765` (`217` vs `2,250` mutants!) to **`L2600`** (`~1,220` vs `~1,247` mutants — `2×` peak speedup at **zero** extra shards!), split `document-session.ts` 4->5 (`L5512`), `document-persistence.ts` 1->2 (`L1082`), `assembly-mate-solver` 1->3 (`mate-residuals` + `mate-solver` `L1250`), `cam-multiaxis-sim` 1->2 (`kinematics-knife` + `tridexel`), `interchange-verify-2d` 1->2 (`verify-laser` + `verify-machines`), `leather-unroll-squish-b` 1->2 (`squish-solver.ts` `L710`), and `leather-stitching-engines` 1->2 (`generators.ts` + `stitch-lace-dfm.ts`).
     - **Verified `@stryker-mutator/vitest-runner@10.1.1` Pure-TS Vitest Scoping (`vitest-runner-options.json` & `vitest-test-runner.ts:207-218`):** Introduce `packages/kernel/vitest.stryker-pure.config.ts` (containing strictly the `15` fast `< 1.5 s` pure-TS suites, excluding the `15` OCCT-WASM suites!) and inject `baseCfg.vitest.configFile = "vitest.stryker-pure.config.ts"` in `stryker.shard.tmp.json` strictly on the `4` pure-TS solver shards (`kernel-solver-dogleg-a/b`, `kernel-solver-la-sparse`, `kernel-constraints`), slashing their dry-run net time from `~50 s -> < 1.5 s` and removing OCCT WASM startup from every solver mutant! *(Verify `@sjcad/kernel >= 59.0% >= 58.0%` locally in Track A spike — `Unverified — needs spike`.)*
   - **Harden `scripts/run-mutation-summary.mjs` (`L382-407`):** Close the silent-pass bug where `--require-all-packages` exited `0` despite `3` missing shards (`71,161` vs `78,508` mutants) by enforcing **BOTH** (a) `--require-all-shards` exact expected-shard completeness against `MUTATION_PACKAGES[].shards` (passed by `mutation.yml`), AND (b) `verifyMutatedFiles` exact `stryker.config.json::mutate` file coverage across merged reports — while keeping single-package desktop runs (`shardId === pkg.id`) working seamlessly!

3. **Pillar 3 — `OR-18` Platform & Science Manual Sync (`56 -> 58` `EQ-*`, `"1.4.0" -> "1.5.0"`, `+0 B` `P-18`):**
   - Append collision-free **`EQ-BREP-001`** (*Direct Face Edit — Normal-Projected Offset, Rotation Neutral-Plane Mapping & Defeature Persistent Topology Evolution*) and **`EQ-BREP-002`** (*Anisotropic Affine B-Rep Transformation `gp_GTrsf` & Determinant Volume Conservation*) to `docs/manual/formula-registry.json` (`platformVersion: "1.5.0"`, `58` total `EQ-*`), update Chapters `00`, `01` (`FeatureKind` `25 -> 26`, `52` unchanged RPCs, `occt-wasm@5.18.6-sjcad.2`), `02` (`§Direct Face Edit (G-11 #4)` + `OR-16` anisotropic B-Rep note), and `08` (`56 -> 58` + `2` new direct-edit diagnostic rows), and add live `<= 1e-9 mm` / `<= 1e-12` assertions to `packages/app/tests/manual-science-audit.test.ts`.

---

## 2. Candidate Evaluation Matrix

### 2.1 Pillar 1 — `INFRA-WASM-2` + `G-11` #4 (`Direct Face Edit`) vs `+0 B` WASM Daily-Shop Capabilities

Direct audit of `wasm/upstream.json`, `wasm/scripts/build-local.sh`, `node_modules/occt-wasm/dist/raw-types.d.ts`, `SCORECARD.md` (`106/112`, `7` Declared Gaps), `OWNER-INPUTS.md` (`OR-01`..`OR-18` — all `18/18` shipped in `v1.0.0–v1.4.0`), and all `6` headless packages:

| Candidate Option | WASM Delta (`<= 5.0 MB` Hard / `<= 4.8 MB` Budget) | Est. `P-18` App JS Gross Delta (`v1.4.0 = 489,206 B`) | Daily-Shop Vertical Value (`1. Leather, 2. Machinery, 3. Horology`) | Strategic Closure & Engineering Risk | Verdict |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **Option A: `INFRA-WASM-2` (`5.18.6-sjcad.2`) + Full `G-11` #4 (`Direct Face Edit`: `Offset`/`Move`/`Delete Face` + `EvolutionData`) + `OR-16` Anisotropic `gtransformWithHistory` + `BRepMesh` `1e12` Guard** | **`~+4–18 KB`** (`~4.624–4.638 MB`, **0 new toolkits**, `>= 160 KB` under `4.8 MB` budget!) *(Unverified — needs spike)* | **`+4,600 to +7,500 B`** (`~400–900 B` Embind/JS + `~2.2–3.4 KB` worker + `~2.0–3.2 KB` UI; `0` historical golden drift via `ribbon-group-m34c`; pairs w/ Hamilton `A12` reclamation verdict) | **High across all 3 verticals:** Vendor STEP buckle/hardware cleanup & mold clearance offset (Leather/Foundry); STEP bore resize, face shift/tilt & fillet/hole defeaturing (Machinery); micron lug/pocket offset & *ébauche* cleanup (Horology); unlocks anisotropic `OR-16` B-Rep `STEP AP242` scaling! | **Closes `4/4` (`100%`) `G-11`!** Uses battle-tested `build-local.sh` + `build-occt-wasm.yml` (`ADR 014`). Requires 1 companion-repo release publish (`sjcad-occt-wasm` `5.18.6-sjcad.2`) before Track C pins `sha512`. | **RECOMMENDED (Primary Wave 16 Flagship)** |
| **Option B1 (`+0 B` WASM Fallback): `X-04` Full Semantic GD&T / MBD PMI Authoring in STEP AP242** *(using ALREADY-compiled `xcafAddDatum`, `xcafAddGeomTolerance`, `xcafGetGeomTolerances` from `INFRA-WASM-1`!)* | **`+0 B`** (`4,620,162 B`) | **`+4,000 to +6,500 B`** | **High for Machinery (#2) & Horology (#3):** Promotes `X-04` out of `DECLARED-GAP` (`SCORECARD.md:148`!), embeds ISO 1101 / ASME Y14.5 datums & flatness/perpendicularity/position/concentricity/runout callouts natively in `AP242` STEP + 3D viewport badges + inspection sheet | Zero WASM release mechanics; leaves `G-11` #4 open (`3/4`) and has lower Priority #1 Leathercraft impact | **Best `+0 B` WASM Fallback** (Queue for Wave 17 if Option A selected) |
| **Option B2 (`+0 B` WASM): Leathercraft Multi-Panel Bag/Holster/Sheath Parametric Studio & Hide-Yield / Die-Cost Quoter** | **`+0 B`** (`4,620,162 B`) | **`+4,500 to +7,500 B`** | **High for Leather (#1):** Automates multi-panel tote/dopp/holster packs + stitch parity + die-rule cost + hide-yield sheet costing on top of existing `M4.2`/`M4.3`/`OR-17` engines | Overlap with already-shipped gusset/wallet/belt/strap/nesting/clicker engines; leaves `G-11` #4 open | Deferred to Wave 17+ |
| **Option C (`+0 B` WASM Partial `G-11` #4): `occt.defeature` Only + Boolean Push/Pull Hacks** | **`+0 B`** (`4,620,162 B`) | `+3,500 to +6,000 B` | Poor — `occt.defeature` has NO `EvolutionData` (breaks `F-06` persistent naming!) and silently no-ops on outer faces; boolean push/pull leaves steps on drafted/filleted/curved faces | Fails SolidWorks/Fusion `G-11` #4 parity bar | **REJECTED** |

### 2.2 Pillar 2 — Final `37/40 -> 52/52` 2-vCPU CI `Q-01` Closure & Completeness Guard

| Candidate Strategy | Peak 2-vCPU CI Shard Duration | Completeness / Anti-Gaming Guarantee | `RuntimeError` & Floor Risk | Verdict |
| :--- | :---: | :--- | :--- | :--- |
| **A. Targeted `40 -> 52` Shard Rebalance (Verified Blank-Line Boundaries) + Pure-TS `vitest.stryker-pure.config.ts` on `4` Solver Shards + Strict `--require-all-shards` & `stryker.config.json::mutate` File Guard in `run-mutation-summary.mjs`** | **`<= 25–42 min`** (`<= 45 min` hard target, `>= 48 min` safety margin below `90 min`!) *(Unverified — needs spike)* | **100% airtight:** missing ANY shard OR missing ANY `stryker.config.json` mutated file exits `1` loudly; local single-package desktop runs preserved cleanly | **`0` `RuntimeError`s** (`testTimeout: 15000`, `timeoutMS: 5000`, `timeoutFactor: 2.0` preserved); `0` weakened floors (`kernel >= 58%` verified in spike) | **RECOMMENDED** |
| B. Split Only the `3` Timed-Out Shards (`40 -> 44` Shards) Without Splitting the `9` `50–83 min` Shards or Pure-TS Solver Config | `~50–83 min` on `9` shards (dangerously close to `90 min` CI jitter wall!) | Leaves silent-pass bug unless `run-mutation-summary.mjs` fixed | Risk of flaky `90 min` timeouts on every `v*` release tag | Rejected |
| C. Raise `timeout-minutes: 90 -> 150` in `mutation.yml` | Hides `> 90 min` slowness; violates `<= 45 min` engineering target | Zero improvement to turnaround or runner efficiency | High | Rejected |

### 2.3 Pillar 3 — `OR-18` Platform & Science Manual Sync

| Candidate | Scope | `P-18` App JS Cost | Verdict |
| :--- | :--- | :---: | :--- |
| **A. Append `EQ-BREP-001` & `EQ-BREP-002` (`56 -> 58`), Bump `"1.4.0" -> "1.5.0"`, Sync Chapters `00`/`01`/`02`/`08` & Live `manual-science-audit.test.ts`** | Full `ADR 024` traceability for `G-11` #4 Direct Face Edit & `OR-16` Anisotropic `gp_GTrsf` B-Rep scaling (`<= 1e-9 mm` / `<= 1e-12` live proofs) | **`+0 B`** (`dist/manual.html` excluded from `dist/assets/*.js`) | **RECOMMENDED** |
| B. Defer Manual Update | Violates `ADR 024` §2.4 mandatory same-release sync | `+0 B` | Rejected |

---

## 3. Exact Headless Kernel & Data Contracts

### 3.1 Pillar 1 — `INFRA-WASM-2` (`occt-wasm@5.18.6-sjcad.2`) & Full `G-11` #4 (`Direct Face Edit`) Specification

#### 3.1.1 C++ / Embind Facade & Reproducible Build Contract (`wasm/**`, ZERO New Toolkits!)

All changes live strictly as text-only patches under `wasm/` (`0 B` binary bloat in `.git`; preserves `LGPL-2.1-only` + OCCT exception + `MIT OR Apache-2.0` notices in `wasm/THIRD_PARTY_NOTICES.md`):

1. **`wasm/upstream.json` Bump (`5.18.6-sjcad.1 -> 5.18.6-sjcad.2`):**
   - `packageVersion`: `"5.18.6-sjcad.2"`
   - `releaseTag`: `"occt-wasm-5.18.6-sjcad.2"`
   - `tarballFilename`: `"occt-wasm-sjcad-5.18.6-sjcad.2.tgz"`
   - `tarballUrl`: `"https://github.com/dwaynechristopher73/sjcad-occt-wasm/releases/download/occt-wasm-5.18.6-sjcad.2/occt-wasm-sjcad-5.18.6-sjcad.2.tgz"`
   - `tarballSha512`: *(populated from `build-local.sh` Step 10 `openssl dgst -sha512 -binary` after build)*
   - **Upstream OCCT commit (`a9620f6`), `emsdk 5.0.3`, `-pthread` (`PTHREAD_POOL_SIZE <= 6`), `mimalloc`, NO `-flto`, selective `-Oz` on `DataExchange`/`ApplicationFramework`, and `excludedToolkits` (keeping `libTKFeat.a` excluded!) remain 100% unchanged!**
   - **Important Cache Benefit:** Because `wasm/patches/occt/*.patch` is unchanged (all new methods live in `wasm/patches/facade/`!), `.github/workflows/build-occt-wasm.yml` hits the cached OCCT V8.0.2 static libraries (`.wasm-toolchain/build/occt`) cleanly — recompiling ONLY the 4 facade `.cpp` files and linking `.wasm` in **`~2–4 min`** instead of a 25-min full OCCT compile! *(Note: `wasm/upstream.json` is hashed in `build-occt-wasm.yml:32` `OCCT_HASH`, so cache misses once on version bump unless `upstream.occtCommit` is hashed separately — still builds cleanly in `< 20 min` on CI or `< 4 min` locally on 32-thread desktop!)*

2. **Four Additive C++ `OcctKernel` Facade Methods (`wasm/patches/facade/003-direct-face-edit-and-gtransform-history.patch`):**
   - Linked strictly against **already-linked** `libTKOffset.a`, `libTKBO.a`, `libTKBRep.a`, `libTKTopAlgo.a`, `libTKShHealing.a` (zero new toolkits!):
   - **`EvolutionData OcctKernel::offsetFacesWithHistory(uint32_t solidId, std::vector<uint32_t> faceIds, std::vector<double> distances, double tolerance, int joinType, std::vector<int> inputFaceHashes, int hashUpperBound)`:**
     - Uses `#include <BRepOffset_MakeOffset.hxx>` (`libTKOffset.a`).
     - Validates `faceIds.size() == distances.size()`, `faceIds.size() > 0`, finite `distances[i]`, and every `faceIds[i]` is a `TopAbs_FACE` belonging to `solid`.
     - Initializes `BRepOffset_MakeOffset mk; mk.Initialize(solid, /*Offset=*/0.0, tolerance, BRepOffset_Skin, /*Intersection=*/Standard_False, /*SelfInter=*/Standard_False, static_cast<GeomAbs_JoinType>(joinType), /*Thickening=*/Standard_False, /*RemoveIntEdges=*/Standard_False);`
     - Calls `mk.SetOffsetOnFace(TopoDS::Face(get(faceIds[i])), distances[i])` for each selected face; calls `mk.MakeOffsetShape()`.
     - Rejects `!mk.IsDone() || mk.Shape().IsNull()` with explicit `BRepOffset_Error` code string.
     - Extracts exact `EvolutionData` (`modified`, `generated`, `deleted`, `modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edge*`) via `mk.Modified(f)`, `mk.Generated(f)`, `mk.IsDeleted(f)` (matching `offsetWithHistoryAndJoin`'s existing evolution extractor in `facade/generated/kernel.cpp`!).
     - *Spike Verification Required (`Unverified — needs spike`):* Confirm in local Emscripten build that OCCT V8.0.2 `BRepOffset_MakeOffset::Initialize(solid, 0.0, ...)` + `SetOffsetOnFace(F, d)` handles both positive (outward) and negative (inward) offsets on planar, cylindrical (through-hole & boss), conical, spherical, and B-spline faces with `Intersection = Standard_True` vs `Standard_False`, and test fallback when `mk.Initialize(..., 0.0)` triggers `BRepOffset_NullOffset` (if V8.0.2 rejects `Offset == 0.0` in `CheckInputData()`, set explicit `SetOffsetOnFace(otherFace, 0.0)` for unselected faces with a dummy non-zero default offset, OR verify `BRepOffset_MakeOffset.cxx` directly during Track A/WASM spike!).
   - **`EvolutionData OcctKernel::defeatureWithHistory(uint32_t solidId, std::vector<uint32_t> faceIds, double tolerance, std::vector<int> inputFaceHashes, int hashUpperBound)`:**
     - Uses `#include <BRepAlgoAPI_Defeaturing.hxx>` (`libTKBO.a`).
     - Calls `defeat.SetShape(solid); defeat.AddFacesToRemove(list); defeat.SetToFillHistory(Standard_True); defeat.SetRunParallel(Standard_True); defeat.Build();`.
     - **Fixes the Silent No-Op Bug:** Checks `defeat.IsDone() && !defeat.HasErrors()` AND verifies that at least one requested face satisfies `defeat.IsDeleted(f)` (or `!result.IsSame(solid)` AND face count decreased). If OCCT returns the unmodified solid (e.g., trying to delete an outer planar box face with no adjacent healing surfaces), throws `std::runtime_error("defeatureWithHistory: selected faces cannot be healed cleanly")`!
     - Extracts exact `EvolutionData` from `defeat.History()` / `defeat.Modified` / `defeat.Generated` / `defeat.IsDeleted`.
   - **`EvolutionData OcctKernel::moveFacesWithHistory(uint32_t solidId, std::vector<uint32_t> faceIds, int mode, std::vector<double> params, double tolerance, int joinType, std::vector<int> inputFaceHashes, int hashUpperBound)`:**
     - `mode == 0` (**Translate**, `params = [dx, dy, dz]`):
       - Inspects each selected face's surface (`BRepAdaptor_Surface`).
       - If all selected faces are **planar**: projects `V = (dx, dy, dz)` onto each face's outward unit normal `n_i` (`d_i = V · n_i`, respecting `TopAbs_REVERSED` orientation!). Rejects pure in-plane zero-normal displacement (`max |d_i| <= 1e-9 mm`) cleanly. Delegates directly to `offsetFacesWithHistory(..., d_i)` for exact adjacent-face trimming/extension + `EvolutionData`!
       - If selected faces form a **rigid non-planar feature cluster** (e.g., cylindrical through-hole / boss / pocket translated laterally across a planar host face): executes a clean two-step **defeature + relocated boolean** inside OCCT C++ (`Unverified — needs spike` for multi-face feature cluster extraction & `BRepTools_History::Merge`, throwing a structured `DIRECT_EDIT_UNSUPPORTED_FACE_MOVE` error if the cluster cannot be cleanly isolated!).
     - `mode == 1` (**Rotate**, `params = [px, py, pz, ax, ay, az, angleRad]`):
       - Validates unit axis `A` and `0 < |angleRad| < 85° * π/180`.
       - For planar/cylindrical/conical faces where `|A × n_i| > 1e-6`: constructs the exact neutral plane passing through pivot `P = (px, py, pz)` with normal `n_neutral = normalize(A × n_i)` (so the face tilts around the line through `P` parallel to `A`!) and dispatches through **`BRepOffsetAPI_DraftAngle`** (`libTKOffset.a`, already proven in `draftFacesWithHistory`!) with signed angle matching right-hand rule around `A` + full `EvolutionData`! *(Verify right-hand-rule sign convention on `TopAbs_FORWARD` & `TopAbs_REVERSED` faces in C++ spike — `Unverified — needs spike`!)*
   - **`EvolutionData OcctKernel::gtransformWithHistory(uint32_t shapeId, std::vector<double> matrix12, std::vector<int> inputFaceHashes, int hashUpperBound)`:**
     - Uses `#include <BRepBuilderAPI_GTransform.hxx>` + `gp_GTrsf` (`libTKTopAlgo.a`, ALREADY linked for `occt.generalTransform`!).
     - Sets `gp_Mat(m[0..2], m[4..6], m[8..10])` and `gp_XYZ(m[3], m[7], m[11])`, validates `|det(Mat)| > 1e-12`, runs `BRepBuilderAPI_GTransform(shape, gtrsf, /*Copy=*/Standard_True)`, and extracts full `EvolutionData` (`Modified`/`Generated`/`IsDeleted`). Unlocks exact **anisotropic `[Sx, Sy, Sz]` B-Rep `mold_compensation`** in `OR-16`!
   - **Defensive `BRepMesh` `1e12 mm` BBox Guard (`~15` lines in `tessellate`/`tessellateRelative`):**
     - Before invoking `BRepMesh_IncrementalMesh`, computes `Bnd_Box` via `BRepBndLib::Add`; if `!box.IsVoid()` and bounding diagonal `> 1e12` (or non-finite), throws `std::runtime_error("tessellate: shape bounding box exceeds 1e12 mm safe mesh limit")` — preventing WASM memory OOB aborts on corrupt STEP files (`X-05` `00000754`) while preserving `P-13 = 0`.
3. **TypeScript Wrapper Patch (`wasm/patches/facade/004-ts-direct-face-edit-and-gtransform.patch`):**
   - Exposes `offsetFacesWithHistory`, `defeatureWithHistory`, `moveFacesWithHistory`, and `gtransformWithHistory` on `OcctRawKernel` (`raw-types.d.ts`) and `OcctKernel` (`index.ts`), bumping `ts/package.json` to `"5.18.6-sjcad.2"`.
   - **Browser Bundle Plugin Guard (`packages/app/occt-wasm-vite-plugin.ts`):** Do NOT add any of the 4 new `*WithHistory` methods to `UNUSED_OCCT_KERNEL_METHODS` (and keep `defeature` pruned since SJ Cad exclusively uses `defeatureWithHistory`!). Add all 4 to the `INVARIANT` docblock (`L24-28`).

#### 3.1.2 Pure-TS Direct Face Edit Schema & Closed-Form Math (`packages/kernel/src/features/direct-edit-schema.ts`, New Pure-TS Module)

100% pure TypeScript (zero DOM, Three.js, or `occt-wasm` imports; added to `@sjcad/kernel` `Q-01` StrykerJS in Phase 16B -> `97` pure modules):

```ts
// packages/kernel/src/features/direct-edit-schema.ts
import type { Vec3 } from '../port/brep-kernel.js';
import type { FeatureId } from '../document/feature-schema.js';
import type { TopoFaceSelector } from '../topology/topology-naming.js';

export type DirectFaceEditKind = 'offsetFace' | 'moveFaceTranslate' | 'moveFaceRotate' | 'deleteFace';

export type DirectFaceOffsetJoinType = 'arc' | 'intersection';

export type DirectFaceEditFeatureParams =
  | {
      readonly operation: 'offsetFace';
      readonly targetFeatureId: FeatureId;
      /** One or more persistent face selectors on targetFeatureId. */
      readonly faces: readonly TopoFaceSelector[];
      /** Signed offset distance along outward face normal in canonical mm (positive = outward, negative = inward; |d| > 1e-6). */
      readonly distanceMm: number;
      /** Corner join strategy for BRepOffset_MakeOffset (defaults to 'intersection' for crisp mechanical corners). */
      readonly joinType?: DirectFaceOffsetJoinType | undefined;
    }
  | {
      readonly operation: 'moveFaceTranslate';
      readonly targetFeatureId: FeatureId;
      readonly faces: readonly TopoFaceSelector[];
      /** World-space translation vector in canonical mm (||deltaMm|| > 1e-6). */
      readonly deltaMm: Vec3;
      readonly joinType?: DirectFaceOffsetJoinType | undefined;
    }
  | {
      readonly operation: 'moveFaceRotate';
      readonly targetFeatureId: FeatureId;
      readonly faces: readonly TopoFaceSelector[];
      /** World-space pivot point on the rotation axis in canonical mm. */
      readonly axisOriginMm: Vec3;
      /** Non-zero world-space rotation axis direction (normalized internally). */
      readonly axisDirection: Vec3;
      /** Signed rotation angle in radians around axisDirection (0 < |angleRad| < 85 deg). */
      readonly angleRad: number;
    }
  | {
      readonly operation: 'deleteFace';
      readonly targetFeatureId: FeatureId;
      /** One or more persistent face selectors (fillets, chamfers, holes, pockets, bosses) to remove & heal. */
      readonly faces: readonly TopoFaceSelector[];
      /** Must remain true for closed solid defeaturing; open-surface removal rejected cleanly. */
      readonly heal?: boolean | undefined;
    };

/** Pure-TS closed-form helpers verified in EQ-BREP-001 & EQ-BREP-002 (<= 1e-12): */
export function computePlanarFaceNormalOffsetMm(deltaMm: Vec3, unitFaceNormal: Vec3): number;
export function computeRotationNeutralPlaneNormal(unitAxis: Vec3, unitFaceNormal: Vec3): Vec3;
export function computeAnisotropicScaleMatrix(
  scaleXyz: readonly [number, number, number],
  anchorMm: Vec3,
): readonly [number, number, number, number, number, number, number, number, number, number, number, number];
export function computeAffineVolumeDeterminant(matrix3x4: readonly number[]): number;
export function normalizeDirectFaceEditParams(params: DirectFaceEditFeatureParams): DirectFaceEditFeatureParams;
```

#### 3.1.3 `BRepKernel` Port, `OcctWasmBRepKernel`, `DocumentSession`, `E-04`, `F-07`/`F-08`, `P-13` & `OR-16` Anisotropic Upgrade

1. **`packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`4` Additive Methods, `P-13 = 0`):**
   - `offsetFacesShape(shapeId: ShapeId, faceIndices: readonly number[], distancesMm: readonly number[], options: { readonly toleranceMm: number; readonly joinType: 'arc' | 'intersection' }): SolidOpResult`
   - `moveFacesShape(shapeId: ShapeId, faceIndices: readonly number[], spec: { readonly mode: 'translate'; readonly deltaMm: Vec3; readonly joinType: 'arc' | 'intersection' } | { readonly mode: 'rotate'; readonly axisOriginMm: Vec3; readonly axisDirection: Vec3; readonly angleRad: number }, options: { readonly toleranceMm: number }): SolidOpResult`
   - `deleteFacesHealShape(shapeId: ShapeId, faceIndices: readonly number[], options: { readonly toleranceMm: number }): SolidOpResult`
   - `generalTransformShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): SolidOpResult` (replacing the `ANISOTROPIC_BREP_UNSUPPORTED` throw inside `mold_compensation` when `sx !== sy || sy !== sz` while keeping `isValidShape === true` + `K-04` tolerance check + `P-13 = 0`!)
   - Every adapter method runs strictly inside `checkpoint()` / `releaseSince(mark)`, validates `isValidShape(resultId)`, checks `getActiveShapeCount()` & `getWasmShapeCount()` leak invariants, and returns full `BRepEvolution` (`modifiedFaces`, `generatedFaces`, `deletedFaces`, `modifiedEdges`, `generatedEdges`, `deletedEdges`) so downstream fillets, chamfers, sketches-on-face, and subsequent direct edits rebind deterministically (`F-06`) — or emit structured `MISSING_TOPOLOGY_REF` when a downstream-referenced face is deleted!
2. **`FeatureKind` (`25 -> 26`), `KindSequenceCounters`, `DocumentSession`, `E-04`, `parameter-bindings` & `timeline-reorder`:**
   - Extend `FeatureKind` (`feature-schema.ts:92-115`) with **`'directEdit'`** (`25 -> 26` kinds).
   - Add **`readonly directEdit?: number | undefined;`** to `KindSequenceCounters` (`feature-schema.ts:1054`) AND append `'directEdit'` to `OPTIONAL_KIND_SEQUENCE_KEYS` (`document-persistence.ts:140-149`) so `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` stays **100% additive backward-compatible (`E-04`)** and zero external test fixtures break!
   - `DocumentSession` evaluates `'directEdit'` by resolving every `TopoFaceSelector` on `targetFeatureId` via `resolveFaceSelector` (throwing structured `MISSING_TOPOLOGY_REF` if stale), calling the corresponding `BRepKernel` method with `toleranceMm = profile.brepToleranceMm`, updating `#featureShapes` & `TopologyTagTable` from `BRepEvolution`, and hiding the consumed parent body from `visibleBodyFeatureIds` (identical to `fillet`/`chamfer`/`shell`/`draft`/`mold_compensation`!).
   - **Deterministic `F-07` Undo/Redo & `F-08` Warm==Cold Parity:** Flows through existing `ADD_FEATURE` / `UPDATE_FEATURE` / `DELETE_FEATURE` / `SET_FEATURE_SUPPRESSED` / `REORDER_FEATURE` commands (zero new command kinds!).
   - **`parameter-bindings.ts` & `DocumentConfigurationTable` (`OR-05`):** Support bindable numeric fields on `'directEdit'`: `distanceMm` (`'length'`), `deltaMm.{x,y,z}` (`'length'`), `axisOriginMm.{x,y,z}` (`'length'`), and `angleRad` (`'angle'`).
   - **`timeline-reorder.ts`:** Return `[params.targetFeatureId]` as direct dependency of `'directEdit'` (preventing reordering before its target solid or past downstream features referencing the edited body).

#### 3.1.4 Worker RPC (`52 -> 52`), Viewport, Zero-Golden-Drift UI, `OR-14` Hover-Help, E2E & Layer 2 Script `19`

- **Worker RPCs Stay `52 -> 52` (`+0` New RPC Pairs):** All CRUD, suppress, undo/redo, persistence, and face picking (`INSPECT_FACES`) reuse existing Worker RPCs! `cad.worker.ts` needs zero new protocol variants.
- **Three.js Viewport (`viewport.ts`):** Reuses existing `TopologyPickerController` multi-face selection highlighting (`INSPECT_FACES`, already used by `Shell` and `Draft`!) with zero new WebGL buffers or leak paths (`P-09`/`P-10`/`P-11` unaffected).
- **Zero-Historical-Golden-Drift Ribbon Placement (`packages/app/src/ui/ribbon.ts:521`):**
  - Add **`{ key: 'directEdit', icon: 'chamfer', label: 'Direct Edit', testId: 'create-direct-edit-btn', variant: 'compact', title: 'Direct Face Edit: Offset, Move (translate/rotate), or Delete & Heal faces' }`** right after `'moldComp'` in `makeGroup('SOLID TOOLS', bs('hole', 'draft', 'rib', 'splitBody', 'scaleBody', 'moveCopyBody', 'moldComp', 'directEdit'), { testId: 'ribbon-group-m34c' })`!
  - Because `ribbon-group-m34c` sits beyond `x > 1280 px` inside the scrollable `SOLID` ribbon (proven in Wave 13 when `moldComp` produced **`0.0000%` (`0 px`) drift** across all existing goldens!), **ALL `18` historical Layer 2 golden directories (`01`–`18`) remain 100% untouched (`0.0000%` drift)!**
- **PropertyManager (`m3-dressing-drafts.ts`, `property-manager.ts`, `state.ts`, `main.ts`):**
  - Single unified **`Direct Face Edit`** PropertyManager with mode selector (`Offset Face`, `Move Face (Translate)`, `Move Face (Rotate)`, `Delete Face (Heal)` — options externalized in `shop-catalogs-v1.json::uiSelectOptions`, `+0 B` JS!), target solid selector (filtering out non-solids `sketch`/`sketch3d`/`datumPlane`/`datumAxis`), interactive multi-face picker list (`TopologyPickerController`), unit-aware numeric inputs (`mm`/`µm`/`in`, `25.4` exact, **`0.000 µm` round-trip drift**), and inline structured error banner for unhealable faces (`deleteFace` on outer box face) or zero-projection moves.
- **`OR-14` Hover-Help (`+0 B` JS):** Register all new interactive `INTERACTIVE_TAGS` `data-testid`s in lexicographic order in `packages/app/public/knowledge/hover-help-v1.json` (`100%` static + live-DOM CI gate, `0` orphans).
- **E2E (`packages/app/e2e/w16-direct-face-edit.spec.ts`, `<= 20 s`) & Layer 2 Script `19` (`packages/app/handson/scripts/19-w16-direct-face-edit.handson.ts`, `0` `window.__*` hooks, `PROVED_FAIL`, dedicated atomic golden commit):**
  - Demonstrates: (1) `Offset Face` on a filleted/holed solid resizing a bore & pushing a planar face with `mm`/`µm`/`in` `0.000 µm` round-trip parity, (2) `Move Face (Rotate)` tilting a face to a precise angle, (3) `Delete Face (Heal)` cleanly removing a fillet/hole while rejecting an unhealable outer box face cleanly, (4) `K-08` `STEP AP242` byte-identical export + `X-10` watertight `STL`/`3MF`, and (5) `E-01` offline SW execution under `COOP`/`COEP`.

---

### 3.2 Pillar 2 — Final `37/40 -> 52/52` 2-vCPU CI `Q-01` Closure & Strict Completeness Guard

#### 3.2.1 Forensic Root-Cause Diagnosis of Run `47300322590` (`3` Timed-Out Shards + `9` Heavy Passing Shards)

*(Honesty Note: `gh` CLI was unauthenticated inside the isolated planning sandbox, so exact per-job minute logs from run `47300322590` were not fetched over the network; every diagnosis below is grounded directly in `2026-12-04-wave-15-close.md`, `2026-12-03-wave-15-track-a.md`, `2026-12-03-wave-15-track-d.md`, `2026-12-04-2709f77-summary.json`, `A11` §2.2 run `47073736023` telemetry, and direct AST/LOC/test-suite inspection of `/tmp/sjcad-plan-wave-16`. Final 2-vCPU CI durations are tagged `Unverified — needs spike` until Track A's live CI run confirms `52/52 <= 45 min`.)*

1. **The `3` Shards That Hit `timeout-minutes: 90` in Run `47300322590`:**
   - **`cam-milling-25d-b` (`src/toolpaths/milling-25d.ts:1125-999999`, `1,137` LOC, `1,525` mutants):** Measured directly in `2026-12-03-wave-15-track-a.md:52` at **`1,519.8 s (25.3 min)`** on 32-thread desktop (`--concurrency 2`) vs only `450.4 s (7.5 min)` for `cam-milling-25d-a` (`1,280` mutants) — **`3.37×` slower per mutant** because `L1125–1440` contains the inner pixel-loop stock bitmap & engagement helpers (`pointInPolygonRayCast`, `collectRowCrossings`, `createStockBitmap`, `sampleBitmap`, `clearDiskInBitmap`, `clearSegmentInBitmap`, `evaluateEngagementAtPoint`) and `L1441–2002` contains the `562`-line `generateAdaptive2DToolpath`. Scaling `25.3 min × ~3.7` to 2-vCPU CI puts it at `~94 min` -> hit `90 min`! **Fix:** Split `1125-999999` along exact verified COL0 boundaries into **`3` shards**: `b: 1125-1440` (`316` LOC bitmap/engagement loops), `c: 1441-2002` (`562` LOC `generateAdaptive2DToolpath`), and `d: 2003-999999` (`259` LOC drill & thread-mill).
   - **`kernel-profile-topo` (`5` files, `3,380` LOC, `3,393` mutants):** Track D appended `src/sketch/sketch3d-schema.ts` (`426` LOC) plus `1,270`-LOC OCCT-heavy `tests/sketch3d.test.ts` onto an already-heavy `4`-file shard (`profile-extractor.ts` `1,458` + `topology-naming.ts` `1,003` + `datum-geometry.ts` `288` + `precision-profile.ts` `205`), pushing it to `3,393` mutants running against `15` OCCT-WASM test files (`~1.5–1.8×` over the `45 min` ceiling). **Fix:** Split cleanly into `kernel-profile-extract` (`profile-extractor.ts,sketch3d-schema.ts`, `1,884` LOC) + `kernel-topo-datum-prec` (`topology-naming.ts,datum-geometry.ts,precision-profile.ts`, `1,496` LOC).
   - **`kernel-solver-dogleg` (`src/sketch/solver/dogleg-solver.ts`, `2,402` LOC):** Highest nonlinear infinite-loop timeout density in `@sjcad/kernel` (`~120+` timeouts) **compounded by OCCT-WASM test drag** (`packages/kernel/vitest.stryker.config.ts` currently includes **`15` OCCT+DOC test files** out of `30` retained suites, which Vitest `related: true` loads transitively through `DocumentSession -> sketch-solver -> dogleg-solver`!). **Fix:** Split `dogleg-solver.ts` at verified class-method blank line **`L1171`** (`1-1171` + `1172-999999`) **AND** run all `4` pure-TS solver shards under dedicated pure-TS `packages/kernel/vitest.stryker-pure.config.ts`!
2. **The `9` Heavy Passing Shards Running `50–83 min` (Remediated Proactively So ALL `52/52` Finish `<= 45 min`):**
   - **`kernel-feature-schema-b` (`feature-schema.ts:1766-999999`):** Direct forensic discovery from `2026-12-03-wave-15-track-a.md:42`! Lines `1–1710` are TypeScript interfaces/types holding only **`217` mutants**, while `1711–3522` held **`2,218+` mutants (`10×` skew!)**. Moving the split line from `L1765` to verified COL0 blank line **`L2600`** (`1-2600` vs `2601-999999`) rebalances mutants to `~1,220` vs `~1,247` (**`2×` speedup at ZERO extra shards!**).
   - **`kernel-constraints` (`2,141` LOC):** Pure-TS `vitest.stryker-pure.config.ts` eliminates `15` OCCT test suites (`~50 s -> < 1.5 s` dry-run).
   - **`kernel-document-d` (`4775-999999`, `1,682` LOC / `~1,450` mutants):** Split at verified class-method blank line **`L5512`** (`4775-5512` + `5513-999999`, making `document-session.ts` 5 balanced shards).
   - **`kernel-persistence` (`2,126` LOC, `~2,800` mutants + OCCT tests):** Split 2-way at verified COL0 blank line **`L1082`** (`1-1082` + `1083-999999`).
   - **`assembly-mate-solver` (`3,550` LOC across `mate-residuals.ts` + `mate-solver.ts`, `4,021` mutants, `122` timeouts):** Split 3-way (`assembly-mate-residuals`, `assembly-mate-solver-a:1-1250`, `assembly-mate-solver-b:1251-999999`).
   - **`cam-multiaxis-sim` (`3,302` mutants):** Split 2-way (`cam-kinematics-knife` + `cam-tridexel`).
   - **`interchange-verify-2d` (`3,186` mutants, `40` timeouts):** Split 2-way (`interchange-verify-laser` + `interchange-verify-machines`).
   - **`leather-unroll-squish-b` (`squish-solver.ts`, `1,382` LOC, high timeout density):** Split 2-way at verified COL0 blank line **`L710`** (`1-710` + `711-999999`).
   - **`leather-stitching-engines` (`2,557` LOC across `generators.ts` + `stitch-lace-dfm.ts`):** Split 2-way (`leather-stitching-generators` + `leather-stitching-dfm`).

#### 3.2.2 Verified `@stryker-mutator/vitest-runner@10.1.1` Pure-TS Shard Scoping Contract

Directly verified in `node_modules/@stryker-mutator/vitest-runner/dist/schema/vitest-runner-options.json` (`L23-26`), `node_modules/@stryker-mutator/vitest-runner/src/vitest-test-runner.ts` (`L207-218`, `L245-250`), and `node_modules/@stryker-mutator/core/schema/stryker-schema.json`:
- `@stryker-mutator/vitest-runner@10.1.1` natively supports **`vitest.configFile`** (pointing to a per-shard Vitest config) AND `@stryker-mutator/core@10.1.1` natively supports top-level **`testFiles: string[]`**.
- **Recommended Mechanism (`vitest.configFile` Override — Zero Global Config Mutation):**
  - Add **`packages/kernel/vitest.stryker-pure.config.ts`** (`testTimeout: 15000`, `include` strictly the `15` fast `< 1.5 s` pure-TS test suites: `bench-group-s.test.ts`, `bench-group-s-robustness.test.ts`, `m4-1-sketch-spline-g2.test.ts`, `mutation-hardening.test.ts`, `mutation-hardening-w11.test.ts`, `sketch-jacobian.test.ts`, `sketch-m3-4a.test.ts`, `sketch-profiles.test.ts`, `sketch-solver.test.ts`, `sparse-linear-algebra.test.ts`, `parameters-evaluator.test.ts`, `feature-registry.test.ts`, `bench-browser-ingest.test.ts`, `bench-registry.test.ts`, `bench-regression.test.ts` — **ZERO OCCT WASM imports!**). Add `vitest.stryker-pure.config.ts` to `packages/kernel/tsconfig.test.json`.
  - Add optional `vitest_config` matrix field in `.github/workflows/mutation.yml` (default `''`), injected into `stryker.shard.tmp.json` as `baseCfg.vitest.configFile = process.env.VITEST_CONFIG` strictly for the `4` pure-TS solver shards (`kernel-solver-dogleg-a`, `kernel-solver-dogleg-b`, `kernel-solver-la-sparse`, `kernel-constraints`)!
  - **Score-Protection Gate (`Unverified — needs spike`):** Track A MUST run all `4` pure-TS solver shards locally with `vitest.stryker-pure.config.ts` and confirm `@sjcad/kernel` combined mutation score stays **`>= 59.0% >= 58.0%`** with **`0` `RuntimeError`s** (retaining `vitest.stryker.config.ts` on all `12` document/persistence/topology/profile shards!).

#### 3.2.3 Programmatically Verified Canonical `52`-Shard Matrix (`96` Existing Modules -> `97` Post-Phase 16B)

Every single file union, contiguous line range, `999999` EOF sentinel, blank line, and top-level/class-member declaration boundary below was **programmatically verified on `/tmp/sjcad-plan-wave-16` with `0` omissions, `0` overlaps, and `13/13` split boundaries passing `w11-group-q-tools.test.ts`'s exact regex rules**:

| Package (`52` Shards) | Canonical Wave 16 Shard ID | Exact `mutate` Pattern (`999999` EOF Sentinel) | Vitest Config |
| :--- | :--- | :--- | :--- |
| `@sjcad/kernel` (`16`) | `kernel-solver-dogleg-a` | `src/sketch/solver/dogleg-solver.ts:1-1171` *(blank line before `analyzeConvergedFullRank`)* | `vitest.stryker-pure.config.ts` |
| | `kernel-solver-dogleg-b` | `src/sketch/solver/dogleg-solver.ts:1172-999999` | `vitest.stryker-pure.config.ts` |
| | `kernel-solver-la-sparse` | `src/sketch/solver/linear-algebra.ts,src/sketch/solver/sketch-solver.ts,src/sketch/solver/sparse-linear-algebra.ts` | `vitest.stryker-pure.config.ts` |
| | `kernel-constraints` | `src/sketch/solver/constraints.ts` | `vitest.stryker-pure.config.ts` |
| | `kernel-profile-extract` | `src/sketch/profile-extractor.ts,src/sketch/sketch3d-schema.ts` | `vitest.stryker.config.ts` |
| | `kernel-topo-datum-prec` | **16A:** `src/topology/topology-naming.ts,src/datum/datum-geometry.ts,src/precision/precision-profile.ts` -> **16B:** appends `,src/features/direct-edit-schema.ts` | `vitest.stryker.config.ts` |
| | `kernel-document-a` | `src/document/document-session.ts:1-2039` *(before `#buildChamferShape`; Track D re-snaps post-16A)* | `vitest.stryker.config.ts` |
| | `kernel-document-b` | `src/document/document-session.ts:2040-3404` *(before `#syncCache`)* | `vitest.stryker.config.ts` |
| | `kernel-document-c` | `src/document/document-session.ts:3405-4774` *(before `#releaseAllCachedShapes`)* | `vitest.stryker.config.ts` |
| | `kernel-document-d` | `src/document/document-session.ts:4775-5512` *(before `evaluate()` docblock)* | `vitest.stryker.config.ts` |
| | `kernel-document-e` | `src/document/document-session.ts:5513-999999` | `vitest.stryker.config.ts` |
| | `kernel-feature-schema-a` | `src/document/feature-schema.ts:1-2600` *(before `normalizeHoleParams`; balances `~1,220` vs `~1,247` mut!)* | `vitest.stryker.config.ts` |
| | `kernel-feature-schema-b` | `src/document/feature-schema.ts:2601-999999` | `vitest.stryker.config.ts` |
| | `kernel-persistence-a` | `src/document/document-persistence.ts:1-1082` *(before `validateAndNormalizeFeatureNode`)* | `vitest.stryker.config.ts` |
| | `kernel-persistence-b` | `src/document/document-persistence.ts:1083-999999` | `vitest.stryker.config.ts` |
| | `kernel-params-reorder` | `src/document/feature-registry.ts,src/document/parameter-bindings.ts,src/document/timeline-reorder.ts` | `vitest.stryker.config.ts` |
| `@sjcad/interchange` (`8`) | `interchange-2d-dxf-svg` | `src/2d/dxf-exporter.ts,src/2d/dxf-importer.ts,src/2d/svg-exporter.ts` | `vitest.stryker.config.ts` |
| | `interchange-2d-ir-poly` | `src/2d/clicker-die.ts,src/2d/clipper2-polygon-kernel.ts,src/2d/export-2d-ir.ts,src/2d/polygon-kernel.ts` | `vitest.stryker.config.ts` |
| | `interchange-2d-knife-hpgl` | `src/2d/hpgl-exporter.ts,src/2d/knife-kinematics.ts,src/2d/kerf-library.ts` | `vitest.stryker.config.ts` |
| | `interchange-2d-cam-tiled` | `src/2d/leather-cam-layers.ts,src/2d/sheet-metal-export.ts,src/2d/tajima-dst-exporter.ts,src/2d/tiled-export.ts` | `vitest.stryker.config.ts` |
| | `interchange-3d` | `src/3d/cax-if-postprocessor.ts,src/3d/mesh-watertight.ts,src/3d/setup-sheet.ts,src/3d/shrink-presets.ts,src/3d/stl-exporter.ts,src/3d/threemf-exporter.ts,src/3d/zip-writer.ts` | `vitest.stryker.config.ts` |
| | `interchange-verify-laser` | `src/verify/laser-2d-verifier.ts` | `vitest.stryker.config.ts` |
| | `interchange-verify-machines` | `src/verify/die-plotter-dro-dst-verifier.ts,src/verify/virtual-machine-catalog.ts` | `vitest.stryker.config.ts` |
| | `interchange-verify-3d-comp` | `src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts,src/verify/coupon-generator.ts,src/3d/material-compensation.ts` | `vitest.stryker.config.ts` |
| `@sjcad/leather` (`13`) | `leather-patterns-core` | `src/hide-library.ts,src/stitch-line.ts,src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts,src/patterns/skiving-and-hardware.ts` | `vitest.stryker.config.ts` |
| | `leather-patterns-templates` | `src/patterns/belt-template.ts,src/patterns/gusset-builder.ts,src/patterns/laminated-layers.ts,src/patterns/wallet-template.ts,src/patterns/watch-strap-template.ts` | `vitest.stryker.config.ts` |
| | `leather-nest-geom-nfp` | `src/nesting/geometry-2d.ts,src/nesting/nesting-schema.ts,src/nesting/nfp.ts` | `vitest.stryker.config.ts` |
| | `leather-nest-engine-a` | `src/nesting/nester.ts:1-624` | `vitest.stryker.config.ts` |
| | `leather-nest-engine-b` | `src/nesting/nester.ts:625-999999` | `vitest.stryker.config.ts` |
| | `leather-unroll-analytic` | `src/unroll/analytic-unroll.ts,src/unroll/developability.ts,src/unroll/hide-flatten-preset.ts,src/unroll/ruled-unroll.ts,src/unroll/unroll-math.ts,src/unroll/unroll-schema.ts` | `vitest.stryker.config.ts` |
| | `leather-unroll-squish-a` | `src/unroll/sparse-ldl.ts,src/unroll/squish-back.ts` | `vitest.stryker.config.ts` |
| | `leather-unroll-squish-b1` | `src/unroll/squish-solver.ts:1-710` *(before `sigmaHat` helper docblock)* | `vitest.stryker.config.ts` |
| | `leather-unroll-squish-b2` | `src/unroll/squish-solver.ts:711-999999` | `vitest.stryker.config.ts` |
| | `leather-knowledge-core` | `src/materials/material-physics.ts,src/patterns/belt-sizing-engine.ts,src/patterns/multi-layer-physics.ts,src/dfm/leather-dfm.ts` | `vitest.stryker.config.ts` |
| | `leather-stitching-catalog` | `src/stitching/catalog.ts,src/stitching/mating-parity.ts` | `vitest.stryker.config.ts` |
| | `leather-stitching-generators` | `src/stitching/generators.ts` | `vitest.stryker.config.ts` |
| | `leather-stitching-dfm` | `src/stitching/stitch-lace-dfm.ts` | `vitest.stryker.config.ts` |
| `@sjcad/horology` (`1`) | `horology-pure` | `''` *(`multi_shard: false`; uses all `4` `stryker.config.json` files)* | `vitest.stryker.config.ts` |
| `@sjcad/assembly` (`4`) | `assembly-schema-se3` | `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts,src/exploded-view.ts` | `vitest.stryker.config.ts` |
| | `assembly-mate-residuals` | `src/mate-residuals.ts` | `vitest.stryker.config.ts` |
| | `assembly-mate-solver-a` | `src/mate-solver.ts:1-1250` *(COL0 blank line before `L1251` docblock)* | `vitest.stryker.config.ts` |
| | `assembly-mate-solver-b` | `src/mate-solver.ts:1251-999999` | `vitest.stryker.config.ts` |
| `@sjcad/cam` (`10`) | `cam-ir-tools-dialects` | `src/ir/cam-ir.ts,src/library/tool-library.ts,src/posts/dialects.ts,src/posts/gcode-core.ts` | `vitest.stryker.config.ts` |
| | `cam-backplot` | `src/posts/backplot-verifier.ts` | `vitest.stryker.config.ts` |
| | `cam-kinematics-knife` | `src/kinematics/multiaxis-kinematics.ts,src/toolpaths/knife-cam-adapter.ts` | `vitest.stryker.config.ts` |
| | `cam-tridexel` | `src/sim/tridexel-collision.ts` | `vitest.stryker.config.ts` |
| | `cam-zmap` | `src/sim/zmap-simulator.ts` | `vitest.stryker.config.ts` |
| | `cam-milling-25d-a` | `src/toolpaths/milling-25d.ts:1-1124` *(before `pointInPolygonRayCast`)* | `vitest.stryker.config.ts` |
| | `cam-milling-25d-b` | `src/toolpaths/milling-25d.ts:1125-1440` *(bitmap & engagement inner loops; before `generateAdaptive2DToolpath`)* | `vitest.stryker.config.ts` |
| | `cam-milling-25d-c` | `src/toolpaths/milling-25d.ts:1441-2002` *(`generateAdaptive2DToolpath` intact; before `DrillCycleOperationOptions`)* | `vitest.stryker.config.ts` |
| | `cam-milling-25d-d` | `src/toolpaths/milling-25d.ts:2003-999999` *(drill, thread-mill & engagement helper)* | `vitest.stryker.config.ts` |
| | `cam-verify` | `src/verify/cnc-offline-verifier.ts` | `vitest.stryker.config.ts` |

#### 3.2.4 Exact Strict Completeness Guard Contract (`scripts/run-mutation-summary.mjs`)

**Forensic Bug Diagnosis (`scripts/run-mutation-summary.mjs:382-407`):**
1. Line 384 only checks `if (!shardList || shardList.length === 0)` — so when `@sjcad/kernel` had `10/12` shards and `@sjcad/cam` had `6/7` shards in run `47300322590`, `summarize` NEVER compared `shardList` against `pkg.shards` (`MUTATION_PACKAGES` `L14-98`)!
2. `aggregatePackageShards()` (`L223-330`) NEVER expanded `meta.mutatedGlobs` (`stryker.config.json::mutate`) against `packages/<pkg>/` to verify that every configured pure-TS file actually appeared in the aggregated `report.files` map!

**Exact Hardened Specification (100% Backward-Compatible `MutationSummaryReportV1` `schemaVersion: '1.0.0'`):**
1. **CLI & API Options:**
   - Add `--require-all-shards` CLI flag (passed alongside `--require-all-packages` by `.github/workflows/mutation.yml:364` whenever `inputs.shard` is empty!).
   - Extend `summarizeMutationReports(inputs, options)` with:
     - `requireAllShards?: boolean` (defaults to **`true` whenever `requireAllPackages === true` AND inputs are sharded** — i.e., NOT a single unsharded whole-package desktop report `shardList.length === 1 && shardList[0].shardId === pkg.id`! Explicitly passing `requireAllShards: true` ALWAYS requires every `shardId` in `pkg.shards` even if `pkg.id` was passed!).
     - `verifyMutatedFiles?: boolean` (defaults to **`true`** in CLI and whenever `requireAllPackages || requireAllShards`, allowing synthetic 1-file unit tests to pass `verifyMutatedFiles: false` explicitly while CLI ALWAYS enforces it!).
2. **Expected-Shard Completeness Check (`summarizeMutationReports` `L382-407`):**
   - For each `pkg` in `MUTATION_PACKAGES`, compute `observedShardIds = new Set(shardList.map(s => s.shardId))`.
   - Also reject duplicate `shardId` uploads within the same package (`duplicateShardIds.length > 0`).
   - When `requireAllShards` is active (or `requireAllPackages` is active and `!isWholePackageSingleReport`), compute `missingShards = pkg.shards.filter(id => !observedShardIds.has(id))`.
   - If `missingShards.length > 0`: push `${pkg.packageName}: missing ${missingShards.length} required shard(s): ${missingShards.join(', ')}` -> sets `metrics.passedThreshold = false` and `allThresholdsPassed = false` -> **CLI exits `1`**!
3. **`stryker.config.json` `mutate`-File Coverage Check (`aggregatePackageShards`):**
   - Expand `meta.mutatedGlobs` against `path.join(REPO_ROOT, pkg.dir)` using a zero-dep pure-Node recursive glob walker (`expandPackageMutateGlobs(pkgAbsDir, mutatedGlobs)`).
   - Normalize every key in merged `report.files` (replacing `\` -> `/`, stripping leading `./` or `${pkg.dir}/`) into `observedFiles`.
   - Compute `missingFiles = expectedFiles.filter(f => !observedFiles.has(f))`.
   - If `verifyMutatedFiles && missingFiles.length > 0`: push `${meta.packageName}: missing ${missingFiles.length} mutated file(s) from stryker.config.json: ${missingFiles.slice(0, 8).join(', ')}${missingFiles.length > 8 ? ` (+${missingFiles.length - 8} more)` : ''}` -> sets `passedThreshold = false` and `allThresholdsPassed = false` -> **CLI exits `1`**!
4. **Desktop Single-Package Local Run Ergonomics:**
   - Running `node scripts/run-mutation-summary.mjs` locally with only `packages/horology/reports/mutation/mutation.json` present (`shardId: 'horology'`, neither `--require-all-packages` nor `--require-all-shards` passed) succeeds cleanly (`exit 0`) **if and only if** all `4/4` files in `packages/horology/stryker.config.json` are present, `runtimeError === 0`, and score `>= 33%`!

---

### 3.3 Pillar 3 — `OR-18` Platform & Science Manual Sync Contract (`56 -> 58` `EQ-*`, `"1.4.0" -> "1.5.0"`)

Verified existing `docs/manual/formula-registry.json` (`56` entries: `EQ-CORE` `7`, `EQ-SKETCH` `3`, `EQ-SURF` `2`, `EQ-LEATH` `11`, `EQ-ASSY` `5`, `EQ-SM` `1`, `EQ-MACH` `1`, `EQ-HORO` `8`, `EQ-INT` `9`, `EQ-CAM` `7`, `EQ-CAL` `2`). Both new IDs below are **100% collision-free** and match `/^EQ-[A-Z]+-\d{3}$/`:

| New `EQ-*` ID | Chapter | Provenance | Target `sourceFiles` | Target `exportedSymbols` | Target `verificationTests` | `benchmarkIds` |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| **`EQ-BREP-001`** | `02` | `exact-analytical` | `packages/kernel/src/features/direct-edit-schema.ts`, `packages/kernel/src/document/feature-schema.ts` | `computePlanarFaceNormalOffsetMm`, `computeRotationNeutralPlaneNormal`, `normalizeDirectFaceEditParams` | `packages/kernel/tests/direct-face-edit.test.ts`, `packages/app/tests/manual-science-audit.test.ts` | `F-06`, `K-04`, `K-11` |
| **`EQ-BREP-002`** | `02` | `exact-analytical` | `packages/kernel/src/features/direct-edit-schema.ts`, `packages/kernel/src/document/feature-schema.ts` | `computeAnisotropicScaleMatrix`, `computeAffineVolumeDeterminant`, `normalizeMoldCompensationParams` | `packages/kernel/tests/direct-face-edit.test.ts`, `packages/kernel/tests/mold-compensation.test.ts`, `packages/app/tests/manual-science-audit.test.ts` | `K-08`, `K-11` |

- **Version & Structural Updates (`+0 B` `P-18` App JS):**
  - `docs/manual/formula-registry.json`: `platformVersion: "1.4.0" -> "1.5.0"`, `56 -> 58` `EQ-*`.
  - `docs/manual/README.md`: `v1.4.0 -> v1.5.0`, `56 -> 58` `EQ-*`, add `G-11` #4 (`Direct Face Edit`) to Chapter `02` index row.
  - `docs/manual/01-platform-architecture-and-precision.md`: Update `FeatureKind` count `25 -> 26` (`directEdit`), confirm Worker RPCs stay `52`, update custom WASM pin `occt-wasm@5.18.6-sjcad.2`.
  - `docs/manual/02-workbench-and-3d-modeling.md`: Add **§Direct Face Edit (`G-11` #4, `EQ-BREP-001`)** & **§Anisotropic Affine B-Rep Compensation (`EQ-BREP-002`, `OR-16`)** (updating §Parametric Mold Compensation to reflect native `BRepBuilderAPI_GTransform` anisotropic STEP AP242 support!).
  - `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`: Update audited count `56 -> 58` and append **`2` new diagnostic rows** (`24 -> 26`):
    1. *Delete Face (Heal) rejects an outer box/plate face* (`EQ-BREP-001`: `BRepAlgoAPI_Defeaturing` only heals bounded topological features like fillets, chamfers, holes, bosses, or pockets whose adjacent faces intersect cleanly; use `Offset Face` or `Move Face` to relocate an outer wall).
    2. *Offset / Move Face fails on large distance or rotation angle* (`EQ-BREP-001`: check self-intersection across small adjacent fillets/radii, ensure `|angleRad| < 85°`, and verify `|axis × faceNormal| > 1e-6` so the rotation axis is not parallel to the face normal).

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Governing Direct Face Edit & Affine B-Rep Mathematics (`EQ-BREP-001`, `EQ-BREP-002`)

1. **Planar Translation -> Exact Normal-Offset Projection (`EQ-BREP-001`):**
   For a planar face $F$ with outward unit normal $\hat{n}_F$ (`TopAbs_REVERSED` accounted for) translated by $\vec{\Delta} \in \mathbb{R}^3$, the unique normal offset reproducing the shifted plane is:
   $$d_F = \vec{\Delta} \cdot \hat{n}_F$$
   For a right rectangular prism $W \times D \times H$, offsetting a single $+Z$ face by $d_F$ yields exact analytical volume $V' = W \cdot D \cdot (H + d_F)$ (`|V_occt - V'| / V' <= 1e-9`).
2. **Cylindrical Face Offset (`EQ-BREP-001`):**
   Offsetting a cylindrical face of radius $R$ and height $H$ by signed outward distance $d$ yields radius $R' = R + d$ (for an external boss) or $R_{\text{hole}}' = R_{\text{hole}} - d$ (for an internal hole where the solid's outward face normal points radially *inward* toward the cylinder axis!). Exact volume change: $\Delta V = \pi H (R'^2 - R^2)$ (boss) or $\Delta V = \pi H (R_{\text{hole}}^2 - R_{\text{hole}}'^2)$ (bore).
3. **Face Rotation Neutral-Plane Mapping (`EQ-BREP-001`):**
   To rotate a planar face $F$ (outward unit normal $\hat{n}_F$) by signed angle $\theta$ around axis $(P_0, \hat{a})$ with $\|\hat{a} \times \hat{n}_F\|_2 > 10^{-6}$:
   $$\hat{n}_{\text{neutral}} = \frac{\hat{a} \times \hat{n}_F}{\|\hat{a} \times \hat{n}_F\|_2}$$
   The neutral plane $\Pi = \{X \in \mathbb{R}^3 : (X - P_0) \cdot \hat{n}_{\text{neutral}} = 0\}$ intersects the plane of $F$ along a line strictly parallel to $\hat{a}$, so `BRepOffsetAPI_DraftAngle` with pull direction $\hat{n}_{\text{neutral}}$ and neutral plane $(P_0, \hat{n}_{\text{neutral}})$ rotates $F$ by exact angle $\theta$ while automatically extending/trimming adjacent faces!
4. **Anisotropic Affine B-Rep Scaling & Volume Conservation (`EQ-BREP-002`):**
   Given axis-aligned scale factors $S = (S_x, S_y, S_z)$ (`S_k > 0`) about anchor $C = (C_x, C_y, C_z)$, the $3 \times 4$ row-major affine matrix passed to `BRepBuilderAPI_GTransform` (`gp_GTrsf`) is:
   $$M = \begin{bmatrix} S_x & 0 & 0 & C_x(1 - S_x) \\ 0 & S_y & 0 & C_y(1 - S_y) \\ 0 & 0 & S_z & C_z(1 - S_z) \end{bmatrix}, \qquad \det(A) = S_x S_y S_z, \qquad V' = |\det(A)| \, V$$
   Every solid's bounding-box span along axis $k$ scales by exact $S_k$ (`<= 1e-6 mm` on planar solids, `<= 1e-5 mm` on NURBS-converted cylinders/spheres via `gp_GTrsf`), closing Wave 13's `OR-16` anisotropic B-Rep gap for DLP resin, FDM, and investment casting `STEP AP242` exports!

### 4.2 Precision Profile & Shop Machine Envelope Compliance (`NORTH-STAR.md` §2)

- Direct Face Edit honors all `3` canonical precision profiles without rewriting canonical mm storage:
  - `horology` (`1e-4 mm` `BRepOffset`/`Defeaturing` tolerance — micron jewel-seat bore offsets & watch-case lug/bezel adjustments),
  - `machining` (`1e-3 mm` — STEP vendor bore resizing, mounting face shifts, fillet/pocket defeaturing),
  - `leather` (`5e-2 mm` — cast buckle/hardware draft/clearance offsets & molded holster last tweaks).
- Edited solids export cleanly through Tier-1 `STEP AP214/AP242` (`K-08`, `X-01`, `X-02`), watertight `STL`/`3MF` (`X-10`), `HLR` (`D-01`), `OR-15` Offline Virtual Machine Verifier, and Tier-2 CAM.

---

## 5. Golden Verification Strategy

1. **`INFRA-WASM-2` C++ / Embind Verification (`packages/kernel/tests/infra-wasm-2-direct-edit.test.ts`):**
   - **Offset Face:** (a) Box `40×30×20 mm` offset $+Z$ face by `+5.0 mm` -> exact `vol = 30,000.0 mm³` (`rel <= 1e-9`), `isValidShape === true`, `K-04 maxTol <= 1e-5 mm`; (b) `40×30×20 mm` block with Ø10 mm through-hole, offset cylindrical bore face by `-1.0 mm` (enlarging bore Ø10 -> Ø12 mm) -> exact `vol = 24,000 - π*36*20` (`rel <= 1e-7`); (c) **Drafted/filleted parent solid** offset planar face -> adjacent drafted face extends cleanly with `0` step discontinuity and `EvolutionData` non-empty.
   - **Move Face:** (a) Translate planar face by `[3, 4, 5]` on $+Z$ face -> exact normal projection `d = 5.0 mm`, `vol = 30,000.0 mm³` (`rel <= 1e-9`); (b) Rotate planar face by `10°` about pivot axis -> exact wedge volume delta `<= 1e-6` rel & face normal rotated by exact `10.0000°` (`<= 1e-6 rad`).
   - **Delete Face (Heal):** (a) Filleted `40×30×20 mm` box (`R = 3 mm` on 4 vertical edges) -> `deleteFacesHealShape` removes all 4 fillet faces -> recovers exact sharp box `vol = 24,000.0 mm³` (`rel <= 1e-8`) with `EvolutionData.deletedFaces.length === 4`; (b) Block with Ø10 mm through-hole -> delete hole face -> recovers exact solid `24,000.0 mm³` (`rel <= 1e-8`); (c) **Negative Control:** delete outer planar face of plain 6-face box -> MUST throw structured error (never silent no-op!) with `P-13 = 0`.
   - **Anisotropic `gtransformWithHistory` (`OR-16`):** Scale `20×30×40 mm` box by `[1.004, 1.010, 1.015]` about centroid `[10, 15, 20]` -> exact `vol = 24,000 * 1.004 * 1.010 * 1.015` (`rel <= 1e-8`), `bbox` spans `[20.08, 30.30, 40.60]` (`<= 1e-6 mm`), `STEP AP242` round-trip (`K-08`), `P-13 = 0`.
   - **BBox `1e12` OOB Guard & Handle Hygiene:** `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after all tests (including error paths), AND `P-07 <= 500 ms` + `P-18` WASM `<= 4.800 MB` budget (`<= 5.000 MB` hard limit) verified!
2. **Parametric `DocumentSession` Direct Edit Verification (`packages/kernel/tests/direct-face-edit.test.ts`):**
   - Full `F-06` persistent naming (downstream fillet on edited solid survives `offsetFace`, and downstream feature referencing a `deleteFace`-removed face throws structured `MISSING_TOPOLOGY_REF`), `F-07` undo/redo hash parity, `F-08` warm==cold rebuild hash parity, `E-04` additive `v1` persistence round-trip, `parameter-bindings` + `DocumentConfigurationTable` driving `distanceMm` / `angleRad`, `timeline-reorder` dependency guard, and `direct-edit-schema.ts` `>= 92%` V8 lines / `>= 65%` Stryker kill rate.
3. **`Q-01` `52`-Shard & Completeness Guard Verification (`packages/kernel/tests/w11-group-q-tools.test.ts` + Live 2-vCPU CI Run):**
   - Programmatic partition proof over all `52` shards / `96` (`-> 97` post-16B) files / `8` split files / `13` blank-line boundaries.
   - New negative-control unit + CLI tests proving: (i) missing `1/52` shard under `--require-all-shards` -> **exit `1`**, (ii) missing `1` `stryker.config.json` mutated file -> **exit `1`**, (iii) complete single-package desktop run (`shardId: 'horology'`) -> **exit `0`**.
   - Live GitHub Actions `workflow_dispatch` run confirming **`52/52` shards PASS**, peak shard **`<= 45 min`**, **`0` timeouts**, **`0` `RuntimeError`s**, and all `6` floors PASS.
4. **`OR-18` Manual, E2E & Layer 2 Script `19` Verification:**
   - `npm run manual:audit` (`58` `EQ-*`, `"1.5.0"`, live `EQ-BREP-001` & `EQ-BREP-002` checks `<= 1e-9 mm` / `<= 1e-12`) & deterministic zero-CDN `npm run manual:build` (`+0 B` `P-18`).
   - `w16-direct-face-edit.spec.ts` (`<= 20 s`, `K-08` STEP, `X-10` watertight STL/3MF, `0.000 µm` unit parity, `E-01` offline SW) + `hover-help.spec.ts` (`100%` live-DOM) + Layer 2 Script `19` (`PROVED_FAIL`, atomic goldens, **`01`–`18` 100% untouched at `0.0000%` drift**!).

---

## 6. Risks, Unknowns & Proposed `ADR 028` Outline for Adams (`@adams`)

### 6.1 Explicit Risks & `Unverified — needs spike` Register

1. **OCCT V8.0.2 `BRepOffset_MakeOffset::Initialize(solid, 0.0, ...)` `CheckInputData()` Behavior (`Unverified — needs spike`):** Some OCCT versions reject `myOffset == 0.0` in `BRepOffset_MakeOffset::CheckInputData()` unless a non-zero global offset is paired with `SetOffsetOnFace(unselectedFace, 0.0)` (setting explicit `0.0` on every unselected face and `d_i` on every selected face!). *Mitigation:* Verify both patterns in Step 0 C++ spike during `INFRA-WASM-2` build before tagging `5.18.6-sjcad.2`.
2. **Non-Planar Rigid Feature Cluster Translation (`moveFaceTranslate` on Cylindrical Holes/Bosses) (`Unverified — needs spike`):** Planar translation via `d = V · n` and cylindrical radius offset via `SetOffsetOnFace` are exact in `BRepOffset_MakeOffset`, whereas lateral translation of a cylindrical hole requires defeature + boolean relocation inside C++. *Mitigation:* Spike cleanly in `INFRA-WASM-2`; if lateral non-planar cluster move fails topology reconstruction on a given complex solid, return structured `DIRECT_EDIT_UNSUPPORTED_FACE_MOVE` (never emit an invalid solid `K-11`!).
3. **Companion Repo `dwaynechristopher73/sjcad-occt-wasm` Release Publish Gate:** `ci.yml` runs `npm ci` against the immutable HTTPS tarball URL pinned in `package-lock.json`. Publishing `occt-wasm-sjcad-5.18.6-sjcad.2.tgz` to `dwaynechristopher73/sjcad-occt-wasm` requires `.github/workflows/build-occt-wasm.yml` (`publish_release: true` w/ `OCCT_WASM_RELEASE_TOKEN`) or host `gh release create` BEFORE Phase 16A Track C opens its PR. *Mitigation:* Sequence `INFRA-WASM-2` build & publish cleanly as **Stage 0 / Phase 16A Track B** (just like Wave 4 `INFRA-WASM-1`), with local tarball testing first and release-publish gate before Track C pins `package-lock.json`.
4. **WASM Brotli `q=11` Delta (`Unverified — needs spike`):** Projected `+4–18 KB` (`~4.624–4.638 MB << 4.800 MB` budget / `5.000 MB` hard limit) using zero new toolkits; `build-local.sh` Step 8 enforces `<= 4,800,000 B` automatically.
5. **`P-18` App JS Headroom (`489,206 B / 500,000 B`, `10,794 B` Reserve):** Gross `G-11` #4 JS delta (`+4,600 to +7,500 B`) lands near `493.8–496.7 KB`. *Mitigation:* Defer exact Stage 0 vs in-track reclamation ruling to **Hamilton's `A12` binary verdict**!
6. **Pure-TS `vitest.stryker-pure.config.ts` Score Parity & Live `52`-Shard 2-vCPU CI Timing (`Unverified — needs spike`):** Track A verifies `@sjcad/kernel >= 59.0% >= 58.0%` locally after applying `vitest.stryker-pure.config.ts` to the `4` solver shards, and Stage Close runs live 2-vCPU `mutation.yml` confirming `52/52 <= 45 min`, `0` timeouts, `0` `RuntimeError`s.

### 6.2 Proposed `ADR 028` (`docs/decisions/028-wave-16-v1-5-architecture.md`) Outline for Adams (`@adams`)

1. **Stage 0 (Conditional on Hamilton `A12` Verdict) — `P-18` Reclamation & `INFRA-WASM-2` Patchset/Release (`chore/wave-16-seam-prep`):**
   - Execute any Stage 0 `P-18` JS reclamation mandated by `A12`, PLUS author `wasm/upstream.json` (`5.18.6-sjcad.2`) + `wasm/patches/facade/003..004` (`offsetFacesWithHistory`, `defeatureWithHistory`, `moveFacesWithHistory`, `gtransformWithHistory`, `BRepMesh` `1e12` guard, `0` new toolkits, WASM Br11 `<= 4.800 MB`), build/test locally via `wasm/scripts/build-local.sh`, publish immutable `occt-wasm-sjcad-5.18.6-sjcad.2.tgz` to `dwaynechristopher73/sjcad-occt-wasm`, and pin URL + `sha512` in `packages/kernel/package.json` & `package-lock.json` (`P-07 <= 500 ms` verified, `infra-wasm-2-direct-edit.test.ts` green).
2. **Phase 16A — 2 Pairwise-Disjoint Parallel Tracks off post-Stage-0 `main` (`A ∩ B = ∅`, ZERO shared root barrels):**
   - **Track A (`W16-Q01-CI-52-SHARDS-AND-GUARD`, `feat/wave-16-track-a`):** Add `packages/kernel/vitest.stryker-pure.config.ts` (`tsconfig.test.json`), upgrade `.github/workflows/mutation.yml` (`40 -> 52` canonical shards + `vitest_config` + `--require-all-shards`), harden `scripts/run-mutation-summary.mjs` (`--require-all-shards` + `stryker.config.json::mutate` file coverage guard), and add completeness negative-control tests in `packages/kernel/tests/w11-group-q-tools.test.ts` (`+0 B` `P-18`).
   - **Track B (`W16-DIRECT-EDIT-KERNEL-CORE`, `feat/wave-16-track-b`):** Author pure-TS `packages/kernel/src/features/direct-edit-schema.ts`, wire `4` additive `BRepKernel`/`OcctWasmBRepKernel` methods (including `OR-16` anisotropic `gtransformWithHistory` unlocking anisotropic `mold_compensation`!), extend `feature-schema.ts` (`FeatureKind 25 -> 26`), `document-session.ts`, `document-persistence.ts`, `parameter-bindings.ts`, `timeline-reorder.ts`, and ship `packages/kernel/tests/direct-face-edit.test.ts` (`F-06`/`F-07`/`F-08`/`E-04`/`P-13 = 0`, `>= 92%` V8 lines, `>= 65%` Stryker kill rate on `direct-edit-schema.ts`; zero `packages/app/**`, `stryker.config.json`, or `packages/kernel/src/index.ts` edits!).
3. **Phase 16B — Sole Integrator (`W16-APP-INTEGRATION-AND-MANUAL`, `feat/wave-16-track-c`, with 70% `16B-a`/`16B-b` Checkpoint Valve):**
   - Re-export `direct-edit-schema.js` from `packages/kernel/src/index.ts`, update `packages/app/occt-wasm-vite-plugin.ts` `INVARIANT` docblock, register `src/features/direct-edit-schema.ts` in `packages/kernel/stryker.config.json` + `mutation.yml` (`96 -> 97` pure modules) and re-snap `document-session.ts` / `feature-schema.ts` / `document-persistence.ts` split lines (`delta = 0`), sync `OR-18` (`EQ-BREP-001` & `EQ-BREP-002`, `56 -> 58`, `"1.5.0"`, Chapters `00`/`01`/`02`/`08`, `manual-science-audit.test.ts`), mount `Direct Edit` in `SOLID -> SOLID TOOLS` (`ribbon-group-m34c` -> `0.0000%` drift on `01`–`18`!) + `DirectEdit` PropertyManager + `OR-16` anisotropic B-Rep UI unlock (`52 -> 52` RPCs, `0.000 µm` unit parity), sync `hover-help-v1.json` (`100%`), ship `w16-direct-face-edit.spec.ts` E2E + Layer 2 Script `19` (`0` hooks, `PROVED_FAIL`, atomic goldens), enforcing Hamilton's `A12` Brief `H12` `P-18` caps.
4. **Stage Close (`chore/wave-16-close` -> tag `v1.5.0`):** Full desktop `npm run verify`, `manual:audit`, `Q-02`, **live 2-vCPU CI `52`-shard `Q-01` run proving `52/52 PASS <= 45 min` (`0` timeouts, `0` RuntimeErrors, strict completeness guard PASS)**, live 3-OS `E-02`, fresh desktop `X-03`/`F-02`/`X-05`, Layer 2 `01`–`19`, desktop `bench --check-regression` vs `v1.4.0` (`2709f77`), uniform `1.4.0 -> 1.5.0` bump, and Dual `@jay` + `@hamilton` Brief `H12` Sign-Off.
