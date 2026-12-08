# Wave 20 Stage 0B — `W20-STAGE0B-INFRA-WASM-3` (`feat/wave-20-infra-wasm-3`) — Reproducible Lean `occt-wasm@5.18.6-sjcad.3` (`0` New Toolkits, Full `XCAFDoc_DimTolTool` Ex PMI, `BRepBndLib::AddOptimal`, Bounded UV Trim Clamp, Pre-Publish `P-07 <= 475 ms`, Live 3-OS `E-02`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm Z-up precision down to `0.1 µm` `horology` floor; `P-13 = 0`)*
- `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md` *(reproducible text-only `wasm/` patchset & public companion-repo `dwaynechristopher73/sjcad-occt-wasm` supply-chain contract)*
- `docs/decisions/032-wave-20-v1-9-architecture.md` *(§2 Mandatory Sequential Stage 0B Gate, Reconciliation #6 OCCT V8.0.2 Step 0 API spike, `0` new OCCT `.a` toolkits, `0` `BOPAlgo` edits, pre-publish `P-07 <= 475.0 ms` veto, WASM `<= 4,800,000 B` watch, App JS `<= 480,000 B`)*
- `docs/research/R23-wave-20-v1-9-scope.md` *(§3.1 exact C++/Embind structs & methods, `001:480-491` shared-datum overwrite bug fix, `computeSafeBBox` `AddOptimal` fallback, `00000533`/`00000997` Step 0 UV trace; §5 Stage 0B verification matrix)*
- `docs/analysis/A16-wave-20-p18-wasm-and-v1-9-metrology.md` *(§2.1–2.3 forensic `001..004` audit, 16-release `P-07` trend & pre-publish `<= 475.0 ms` veto, supply-chain hygiene; §5 Brief `H16-T1`, `H16-T3`)*
- `docs/prompts/waves/wave-20/WAVE-20-MANIFEST.md` *(Stage 0B exact allowlist & sequential gating before Phase 20A)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w20-stage-0b` branched sequentially off post-Stage-0A `origin/main` (ONLY after Stage 0A `chore/wave-20-seam-prep` merges green at `P-18 <= 478,500 B`).
- **Branch & Sequence:** `feat/wave-20-infra-wasm-3` (`workspace: "share"`). Merges green onto `main` **before** Phase 20A Tracks A and B branch.
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `wasm/upstream.json`, `wasm/THIRD_PARTY_NOTICES.md`
  - `wasm/patches/facade/{005-xcaf-pmi-ex-and-optimal-bbox,006-ts-xcaf-pmi-ex-and-version}.patch` *(`[NEW]` — text-only patches, `0 B` binaries in Git)*
  - `wasm/patches/occt/006-trimmed-surface-uv-clamp.patch` *(`[NEW]` — bounded UV boundary clamp ONLY; `004-*` & `005-*` `BOPAlgo` patches 100% untouched!)*
  - `wasm/scripts/build-local.sh` *(ONLY if needed to apply new `005`/`006` patches cleanly; preserve `<= 4,800,000 B` gate, `-O3 -msimd128` on `ModelingAlgorithms`, & all `22` `excludedToolkits`)*
  - `.github/workflows/build-occt-wasm.yml` *(ONLY if needed for OCCT cache key / `5.18.6-sjcad.3` release publishing)*
  - `packages/kernel/package.json`, `package-lock.json` *(pin `occt-wasm@5.18.6-sjcad.3` immutable URL + `tarballSha512` ONLY — zero other dependency changes!)*
  - `packages/app/occt-wasm-vite-plugin.ts` *(update `INVARIANT` docblock `L24-31` listing `INFRA-WASM-3` bindings; keep `0` `xcaf*` methods in `UNUSED_OCCT_KERNEL_METHODS`)*
  - `packages/kernel/tests/infra-wasm-3-pmi-and-guards.test.ts` *(`[NEW]` — direct raw C++/TS binding proofs + negative controls + `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0b.md` *(`[NEW]`)*
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, **`wasm/patches/occt/{004,005}-*.patch` (ZERO `BOPAlgo` hot-path edits!)**, `packages/kernel/src/**`, `packages/interchange/**`, `packages/app/src/**`, `docs/manual/**`, `docs/handson/**`, `.github/workflows/mutation.yml`, `scripts/**`, any `.wasm`/`.tgz` binary committed to `sjcad`'s `.git`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 014`, `ADR 032` §2, `R23` §3.1/§5, `A16` §2/§5, and the exact allowlist above, execute the Step 0 C++ spikes, compile locally, verify **`P-07 <= 475.0 ms` BEFORE publishing**, publish immutable **`occt-wasm@5.18.6-sjcad.3`** (`0` new OCCT `.a` toolkits, `0` `BOPAlgo` edits) to `dwaynechristopher73/sjcad-occt-wasm`, pin URL + `tarballSha512`, and prove **`<= 4,800,000 B` WASM watch** (`<= 5,000,000 B` immutable), **`P-18 <= 480,000 B` App JS** (`3` `.js` assets), **`P-02 <= 800 ms`**, **`P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard)**, **`P-12 <= 2.5 GB`**, **`P-13 = 0`**, **`K-01..K-11`**, **`E-01`**, **live 3-OS `E-02` parity**, and raw binding / corpus probe verification passing **`H16-T1` + `H16-T3`**.

## Technical Specification

1. **Mandatory Step 0 Local C++ Spikes (BEFORE Authoring Final Patches or Publishing):**
   - **Spike A (OCCT V8.0.2 `XCAFDimTolObjects` & `STEPCAFControl_Writer::WriteDGTsAP242`):** Inspect `XCAFDimTolObjects_GeomToleranceObject.hxx`, `XCAFDimTolObjects_DatumObject.hxx`, and `STEPCAFControl_Writer.cxx` inside the build tree to confirm exact OCCT V8.0.2 setter/getter calls for cylindrical `Ø` (`XCAFDimTolObjects_GeomToleranceTypeValue_Diameter`), tolerance `RFS`/`MMC`/`LMC` (`SetMaterialRequirementModifier` vs `AddModifier`), per-datum `RFS`/`MMC`/`LMC` (`XCAFDimTolObjects_DatumSingleModif_M`/`_L`), explicit `writer.SetDimTolMode(Standard_True)`, and per-FCF datum precedence isolation (`[A][B][C]` in FCF #1 AND `[B][A]` in FCF #2 sharing Datum `A` without overwriting FCF #1!). Record the exact Part 21 keywords emitted by OCCT V8.0.2 (`MAXIMUM_MATERIAL_REQUIREMENT`, `LEAST_MATERIAL_REQUIREMENT`, `CYLINDRICAL_OR_CIRCULAR`, `DATUM_SYSTEM`, etc.) in the session report so Track B's pure-TS Part 21 auditor matches OCCT V8.0.2 verbatim!
   - **Spike B (`00000436`, `00000754`, `00000533`, `00000997` Desktop Trace):** Run a read-only local diagnostic on cached ABC STEP specimens (`00000436` `Piston`, `00000754` corrupt `2e45 mm`, `00000533`, `00000997`) logging exact `(surfaceType, Uf, Ul, Vf, Vl, U1, U2, V1, V2, caller)` for `00000533`/`00000997` and confirming `AddOptimal` recovers all `6/6` solids of `00000436` while still hard-rejecting `00000754`.

2. **Zero New Static Toolkits & Locked Optimization Flags (`wasm/upstream.json` & `wasm/THIRD_PARTY_NOTICES.md`):**
   - Preserve `occt-wasm@v5.18.6` (`b0897c04`), `OCCT wasm-patches-v8` (`a9620f61`), `emsdk 5.0.3`, `cmake 3.31.6`, `ninja 1.12.1`, `-pthread` (`<= 6`), `mimalloc`, `flto: false`, `libTKHLR.a`, `selectiveOzModules = ["DataExchange", "ApplicationFramework"]`, `hotO3SimdModules = ["FoundationClasses", "ModelingData", "ModelingAlgorithms"]`, `FACADE_FLAGS = -O3 -msimd128`, and all `22` `excludedToolkits` (incl. `libTKFeat.a`) **100% locked**.
   - Bump `wasm/upstream.json` to `packageVersion: "5.18.6-sjcad.3"`, `releaseTag: "occt-wasm-5.18.6-sjcad.3"`, `tarballFilename: "occt-wasm-sjcad-5.18.6-sjcad.3.tgz"`, `tarballUrl`, and exact `tarballSha512`. Sync `wasm/THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only WITH OCCT-exception-1.0` + `MIT OR Apache-2.0`).

3. **Facade C++ Patch (`wasm/patches/facade/005-xcaf-pmi-ex-and-optimal-bbox.patch`) & TS Patch (`wasm/patches/facade/006-ts-xcaf-pmi-ex-and-version.patch`):**
   - **Additive XCAF PMI Ex Bindings (Preserving Existing `xcafAddDatum`/`xcafAddGeomTolerance`/`xcafGetGeomTolerances` 100% Backward-Compatible):**
     - Add Embind structs `XCAFDatumInfo` and `XCAFGeomToleranceExInfo`, C++ methods `xcafAddGeomToleranceEx(docId, shapeLabelId, tolType, value, typeOfValue, matReqModif, datumLabelIds, datumModifiers, name)`, `xcafGetGeomTolerancesEx(docId)`, and `xcafGetDatums(docId)`, explicit `writer.SetDimTolMode(Standard_True)` inside `xcafExportSTEPWithOptions`, and full fix for `001:480-491`'s shared-datum position/modifier overwrite bug!
     - Expose `addGeomToleranceEx`, `getGeomTolerancesEx`, `getDatums`, `DatumInfo`, and `GeomToleranceExInfo` in `ts/src/{raw-types,types,xcaf-document,index}.ts`, bumping `ts/package.json` to `"5.18.6-sjcad.3"`.
   - **`BRepBndLib::AddOptimal` Fallback (`buildMeshData` & `boundingBox`):**
     - Run fast `BRepBndLib::Add(shape, bbox)` first (`0` overhead on 99.9% valid shapes); ONLY if `bbox.IsOpen() || !isfinite || diag > 1e12`, evaluate `BRepBndLib::AddOptimal(shape, optBox, Standard_False, Standard_False)` before enforcing the immutable `1e12 mm` guard (`"tessellate: shape bounding box exceeds 1e12 mm safe mesh limit"`). Mirror in `OcctKernel::boundingBox`.
   - **`packages/app/occt-wasm-vite-plugin.ts`:** Update `INVARIANT` docblock (`L24-31`) listing `INFRA-WASM-3` (`xcafAddGeomToleranceEx`, `xcafGetGeomTolerancesEx`, `xcafGetDatums`, `BRepBndLib::AddOptimal`); confirm `0` `xcaf*` methods in `UNUSED_OCCT_KERNEL_METHODS`.

4. **Surgical OCCT Trimmed-Surface UV Clamp (`wasm/patches/occt/006-trimmed-surface-uv-clamp.patch`):**
   - Based strictly on Spike B, clamp finite non-periodic UV trim bounds ONLY when `U1 < U2`, `V1 < V2`, `clampedMax - clampedMin > Precision::PConfusion()`, and boundary overshoot `<= max(1e-2, 1e-2 * span)` at the narrowest `DataExchange`/`ShapeFix` callsite (or `Geom_RectangularTrimmedSurface::SetTrim` fallback if multi-caller). MUST continue throwing `Standard_ConstructionError` on NaN/Inf, inverted, disjoint, or grossly invalid trims. Zero `BOPAlgo` edits; zero regressions on `K-01..K-11`, `U-01`, `U-03`.

5. **MANDATORY Pre-Publish `P-07 <= 475.0 ms` Veto Gate, Publish, Pin & Raw Proofs (`infra-wasm-3-pmi-and-guards.test.ts`):**
   - Compile via zero-sudo `./wasm/scripts/build-local.sh` (`<= 4,800,000 B` automatic Brotli check + `SHA256SUMS` + `sha512`).
   - **HARD PRE-PUBLISH VETO:** Unpack the locally built tarball into `/tmp/sjcad-w20-stage-0b` and run uncontended desktop `bench-perf.ts` (`3×` median if any run `> 465 ms`). **Do NOT run `gh release create` if `P-07 > 475.0 ms`!** (If `wasm-opt -O4 --converge --gufa` shifts `P-07 > 475.0 ms`, test `wasm-opt -O3` / `--no-gufa` locally while keeping WASM `<= 4,800,000 B` before publishing.)
   - Publish immutable release `occt-wasm-5.18.6-sjcad.3` (`occt-wasm-sjcad-5.18.6-sjcad.3.tgz` + `SHA256SUMS`) to public `dwaynechristopher73/sjcad-occt-wasm`, pin in `packages/kernel/package.json` + `package-lock.json`, and verify clean unauthenticated `npm ci`.
   - Author `packages/kernel/tests/infra-wasm-3-pmi-and-guards.test.ts` proving:
     1. All 7 GD&T characteristics + `Ø` diameter zone + `RFS`/`MMC`/`LMC` + `[A][B][C]` datums + **multi-FCF shared-datum precedence isolation (`[A][B]` in FCF #1 AND `[B][A]` in FCF #2 both preserved intact!)** + `xcafGetDatums` readback at **`<= 1e-9 mm`** value error (`0.0001 mm` horology value included!) + `P-13 = 0`.
     2. `BRepBndLib::AddOptimal` meshes valid finite curved/toroidal shapes while synthetic `1e13 mm` huge shape STILL throws `"exceeds 1e12 mm safe mesh limit"` (`00000754` preserved, `P-13 = 0`).
     3. Trimmed-surface UV clamp recovers slight boundary overshoot cleanly while grossly invalid/inverted/NaN trims STILL throw `Standard_ConstructionError` (`P-13 = 0`).
   - Trigger & verify **live 3-OS `.github/workflows/cross-os-determinism.yml`** (`E-02`: `linux`/`darwin`/`win32` byte-identical + `matchesNodeKernel: true` on `5.18.6-sjcad.3`) BEFORE merging!

## Non-Goals
- Do not link any new static OCCT toolkit (keep all `22` `excludedToolkits` incl. `libTKFeat.a` excluded), edit `wasm/patches/occt/{004,005}-*.patch`, commit `.wasm`/`.tgz` binaries into `sjcad`, or wire `packages/kernel/src/**` / `packages/interchange/**` / `packages/app/src/**` (Tracks B & C own those).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npm ci
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npx vitest run packages/kernel/tests/infra-wasm-3-pmi-and-guards.test.ts packages/kernel/tests/bench-group-k.test.ts
npx tsx packages/kernel/tests/bench-perf.ts
git ls-files '*.wasm' '*.tgz' '.corpus-cache/'
git diff --name-only origin/main..HEAD
```
*(Plus desktop cached `00000436`/`00000754`/`00000533`/`00000997` probe and live 3-OS `E-02` GitHub Actions run URL!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-stage-0b.md` including the exact OCCT V8.0.2 Part 21 PMI tokens observed in Spike A (needed by Track B). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H16` `H16-T1` + `H16-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Clean unauthenticated `npm ci` installs `occt-wasm@5.18.6-sjcad.3` from public `dwaynechristopher73/sjcad-occt-wasm` with exact `tarballSha512`; `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets <= `480,000 B`** and **`1` `.wasm` binary <= `4,800,000 B` watch** (`<= 5,000,000 B` immutable, `23 -> 23` toolkits); uncontended desktop **`P-07 <= 475.0 ms` watch (`<= 500.0 ms` hard)**, `P-02 <= 800 ms`, `P-12 <= 2.5 GB`, `P-13 = 0`, `K-01..K-11`, `E-01` offline SW, `infra-wasm-3-pmi-and-guards.test.ts`, `npm run verify`, and **live 3-OS `E-02` CI** all pass; certified by **both `@jay` and `@hamilton` (`H16-T1`, `H16-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Stage 0B's allowlist, `git ls-files '*.wasm' '*.tgz' '.corpus-cache/'` returns `0` files, `wasm/patches/occt/{004,005}-*.patch` have zero diffs, `occt-wasm-vite-plugin.ts` keeps `0` `xcaf*` methods pruned, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `infra-wasm-3-pmi-and-guards.test.ts` proves (a) two FCFs sharing Datum `A` as `[A][B]` and `[B][A]` round-trip with exact independent precedence and `<= 1e-9 mm` value accuracy; (b) `00000436`-class valid shapes mesh while `1e13 mm` (`00000754`-class) throws `"exceeds 1e12 mm safe mesh limit"`; (c) grossly invalid UV trims still throw `Standard_ConstructionError`; and (d) `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`) after every error path.
