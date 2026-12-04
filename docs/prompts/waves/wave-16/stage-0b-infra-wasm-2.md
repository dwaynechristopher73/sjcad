# Wave 16 Stage 0B — `W16-STAGE0B-INFRA-WASM-2` (`feat/wave-16-infra-wasm-2`) — Reproducible Lean `occt-wasm@5.18.6-sjcad.2` (`0` New Toolkits, `4` Additive `*WithHistory` Bindings, `BRepMesh` `1e12 mm` BBox Guard, Live 3-OS `E-02` Parity)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm Z-up precision across `horology`/`machining`/`leather`; `P-13 = 0`)*
- `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md` *(reproducible text-only `wasm/` patchset & companion-repo `dwaynechristopher73/sjcad-occt-wasm` supply-chain contract)*
- `docs/decisions/028-wave-16-v1-5-architecture.md` *(§2 Mandatory Sequential Stage 0B Gate, `0` new OCCT `.a` toolkits keeping `libTKFeat.a` excluded, `4` additive C++/TS bindings + `BRepMesh` `1e12 mm` guard, `<= 4.800 MB` WASM target / `<= 5.000 MB` immutable, `P-18 <= 480,000 B`)*
- `docs/research/R19-wave-16-v1-5-scope.md` *(§3.1.1 exact C++/Embind signatures & OCCT V8.0.2 spike checklist; §5 Golden Verification Strategy; §6.1 risk register)*
- `docs/analysis/A12-wave-16-p18-headroom-and-v1-5-metrology.md` *(§2.1–2.4 toolkit linkage audit, `build-local.sh` workflow, `dwaynechristopher73/sjcad-occt-wasm` release mechanics; §4 Brief `H12-T1`, `H12-T3`)*
- `docs/prompts/waves/wave-16/WAVE-16-MANIFEST.md` *(Stage 0B exact allowlist & sequential gating before Phase 16A)*

### File Ownership Boundaries
- **Prerequisite:** Mandatory Stage 0A (`chore/wave-16-seam-prep`) MUST be merged green onto `main` (`P-18 <= 478,000 B`) before branching `feat/wave-16-infra-wasm-2`. Stage 0B merges green onto `main` **before** Phase 16A Tracks A and B branch.
- **Branch & Worktree:** `feat/wave-16-infra-wasm-2` (branched sequentially off post-Stage-0A `main`, `workspace: "share"`).
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `wasm/upstream.json`, `wasm/THIRD_PARTY_NOTICES.md`
  - `wasm/patches/facade/{003-direct-face-edit-and-gtransform-history,004-ts-direct-face-edit-and-gtransform}.patch` *(new — text-only patches, `0 B` binaries in Git; `wasm/patches/occt/**` untouched!)*
  - `wasm/scripts/build-local.sh` *(ONLY if needed to apply `003..004` patches cleanly; preserve `<= 4.800 MB` gate & `libTKFeat.a` exclusion)*
  - `.github/workflows/build-occt-wasm.yml` *(ONLY if needed for OCCT cache key / `5.18.6-sjcad.2` release publishing)*
  - `packages/kernel/package.json`, `package-lock.json` *(pin `occt-wasm@5.18.6-sjcad.2` immutable URL + `sha512` ONLY — zero other dependency changes!)*
  - `packages/app/occt-wasm-vite-plugin.ts` *(update `INVARIANT` docblock `L24-28` listing the 4 new `*WithHistory` bindings; keep `'generalTransform'` `L68` & `'defeature'` `L110` pruned!)*
  - `packages/kernel/tests/infra-wasm-2-direct-edit.test.ts` *(new — direct raw C++/TS binding verification for `offsetFacesWithHistory`, `defeatureWithHistory`, `moveFacesWithHistory`, `gtransformWithHistory`, `BRepMesh` `1e12 mm` BBox guard, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0b.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, `wasm/patches/occt/**` *(ZERO OCCT `BOPAlgo` hot-path edits!)*, `packages/kernel/src/**`, `packages/app/src/**`, `docs/manual/**`, `docs/handson/**`, `.github/workflows/mutation.yml`, `scripts/**`, any `.wasm`/`.tgz` binary committed to `sjcad`'s `.git`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 014`, `ADR 028` §2, `R19` §3.1.1/§5, `A12` §2/§4, and exact allowlist above, build, verify locally, publish to `dwaynechristopher73/sjcad-occt-wasm`, and pin reproducible lean **`occt-wasm@5.18.6-sjcad.2`** (`0` new OCCT `.a` toolkits — `libTKFeat.a` excluded!), exposing the `4` additive `*WithHistory` facade bindings + `BRepMesh` `1e12 mm` BBox guard while holding **`<= 4,800,000 B` WASM** (`<= 5,000,000 B` immutable), **`P-18 <= 480,000 B` App JS** (`3` `.js` assets), **`P-02 <= 800 ms`**, **`P-07 <= 500 ms`**, **`P-12 <= 2.5 GB`**, **`P-13 = 0`**, **`K-01..K-11`**, **`E-01`** COOP/COEP offline SW, and **live 3-OS `E-02` parity** (`H12-T1`, `H12-T3`).

## Technical Specification

1. **Zero New Toolkits & `wasm/upstream.json` Bump (`5.18.6-sjcad.1 -> 5.18.6-sjcad.2`):**
   - Preserve `upstream.occtWasmCommit`, `upstream.occtCommit`, `emsdk 5.0.3`, `-pthread` (`PTHREAD_POOL_SIZE <= 6`), `mimalloc`, `flto: false`, `libTKHLR.a` retained, selective `-Oz` on `DataExchange`/`ApplicationFramework`, `-O3 -msimd128` on `ModelingAlgorithms`, and `excludedToolkits` (**`libTKFeat.a` MUST stay excluded!**).
   - Update `wasm/upstream.json` to `packageVersion: "5.18.6-sjcad.2"`, `releaseTag: "occt-wasm-5.18.6-sjcad.2"`, `tarballFilename: "occt-wasm-sjcad-5.18.6-sjcad.2.tgz"`, `tarballUrl`, and exact `tarballSha512` computed from `build-local.sh`. Confirm `wasm/THIRD_PARTY_NOTICES.md` retains `LGPL-2.1-only WITH OCCT-exception-1.0` + `MIT OR Apache-2.0`.

2. **Additive C++ Facade Patch (`wasm/patches/facade/003-direct-face-edit-and-gtransform-history.patch`):**
   Linked strictly against ALREADY-linked `libTKOffset.a`, `libTKBO.a`, `libTKBRep.a`, `libTKTopAlgo.a`, and `libTKShHealing.a`:
   - **`offsetFacesWithHistory(solidId, faceIds, distances, tolerance, joinType, inputFaceHashes, hashUpperBound) -> EvolutionData`:**
     - Validate `faceIds.size() > 0`, `faceIds.size() == distances.size()`, finite `distances[i]`, every `faceIds[i]` is a `TopAbs_FACE` on `solid`.
     - Spike OCCT V8.0.2 `BRepOffset_MakeOffset::Initialize(solid, 0.0, tolerance, BRepOffset_Skin, ...)` + `SetOffsetOnFace(F, d_i)` locally BEFORE publishing: if V8.0.2 `CheckInputData()` rejects global `Offset == 0.0` (`BRepOffset_NullOffset`), initialize with explicit `SetOffsetOnFace(unselectedFace, 0.0)` + non-zero default offset so positive & negative offsets succeed cleanly on planar, cylindrical (bore & boss), conical, spherical, and drafted/filleted faces! Reject `!mk.IsDone() || mk.Shape().IsNull()` with explicit `BRepOffset_Error` string and populate full `EvolutionData` (`modified`/`generated`/`deleted` + `*Indexed`).
   - **`defeatureWithHistory(solidId, faceIds, tolerance, inputFaceHashes, hashUpperBound) -> EvolutionData`:**
     - Invoke `BRepAlgoAPI_Defeaturing` (`SetShape`, `AddFacesToRemove`, `SetToFillHistory(Standard_True)`, `SetRunParallel(Standard_True)`, `Build()`).
     - **Silent No-Op Guard (Mandatory):** Verify `defeat.IsDone() && !defeat.HasErrors()` AND at least one requested face satisfies `defeat.IsDeleted(f)` (and result is not `IsSame(solid)` with fewer faces); otherwise throw `std::runtime_error("defeatureWithHistory: selected faces cannot be healed cleanly")`! Populate full `EvolutionData`.
   - **`moveFacesWithHistory(solidId, faceIds, mode, params, tolerance, joinType, inputFaceHashes, hashUpperBound) -> EvolutionData`:**
     - `mode == 0` (**Translate**, `params = [dx, dy, dz]`): For planar faces, project `V = (dx, dy, dz)` onto each face's outward unit normal `n_i` (`d_i = V · n_i`, accounting for `TopAbs_REVERSED`), reject `max |d_i| <= 1e-9 mm` cleanly, and delegate to `offsetFacesWithHistory`. For rigid non-planar feature clusters (e.g., cylindrical through-hole / boss), spike defeature + relocated boolean + `BRepTools_History::Merge`, throwing structured `DIRECT_EDIT_UNSUPPORTED_FACE_MOVE` if topology reconstruction cannot isolate cleanly (never emit an invalid solid!).
     - `mode == 1` (**Rotate**, `params = [px, py, pz, ax, ay, az, angleRad]`): Validate non-zero axis `A`, `0 < |angleRad| < 85° * π/180`, and `|A × n_i| > 1e-6`. Construct neutral plane `(P, normalize(A × n_i))` and dispatch via `BRepOffsetAPI_DraftAngle` (`libTKOffset.a`) with right-hand-rule sign verified on BOTH `TopAbs_FORWARD` and `TopAbs_REVERSED` faces + full `EvolutionData`!
   - **`gtransformWithHistory(shapeId, matrix12, inputFaceHashes, hashUpperBound) -> EvolutionData`:**
     - Construct `gp_GTrsf` from `matrix12` (`|det(A)| > 1e-12`), run `BRepBuilderAPI_GTransform(shape, gtrsf, Standard_True)`, and extract full `EvolutionData`.
   - **Defensive `BRepMesh` `1e12 mm` BBox Guard (`~15` lines in `tessellate`/`tessellateRelative`):**
     - Compute `Bnd_Box` via `BRepBndLib::Add`; if `!box.IsVoid()` and bounding diagonal is non-finite or `> 1e12`, throw `std::runtime_error("tessellate: shape bounding box exceeds 1e12 mm safe mesh limit")` (`X-05` `00000754`, `P-13 = 0`).

3. **TypeScript Wrapper Patch (`wasm/patches/facade/004-ts-direct-face-edit-and-gtransform.patch`) & Vite Plugin Hygiene:**
   - Expose all 4 new `*WithHistory` methods on `OcctRawKernel` (`raw-types.d.ts`) and `OcctKernel` (`index.ts`), bumping `ts/package.json` to `"5.18.6-sjcad.2"`.
   - Do **not** remove any existing method expected by `packages/app/occt-wasm-vite-plugin.ts::UNUSED_OCCT_KERNEL_METHODS` (keep `'generalTransform'` `L68` & `'defeature'` `L110` pruned!). Document all 4 new `*WithHistory` methods in `occt-wasm-vite-plugin.ts`'s `INVARIANT` docblock (`L24-28`).

4. **Build, Publish, Pin & Raw-Binding Metrology Verification (`packages/kernel/tests/infra-wasm-2-direct-edit.test.ts`):**
   - Compile locally via zero-sudo `./wasm/scripts/build-local.sh` (verifying `<= 4,800,000 B` WASM Br11, `SHA256SUMS`, `sha512`).
   - Publish immutable release `occt-wasm-5.18.6-sjcad.2` (`occt-wasm-sjcad-5.18.6-sjcad.2.tgz` + `SHA256SUMS`) to public companion repo `dwaynechristopher73/sjcad-occt-wasm`, update `packages/kernel/package.json` + `package-lock.json` (`sha512`), and verify clean `npm ci` fetches the public tarball with zero auth errors.
   - Author `packages/kernel/tests/infra-wasm-2-direct-edit.test.ts` (`R19` §5 item 1):
     1. `offsetFacesWithHistory`: `40×30×20 mm` box $+Z$ `+5 mm` (`vol = 30,000 mm³`, `rel <= 1e-9`, `K-04 maxTol <= 1e-5 mm`); `Ø10 -> Ø12 mm` through-hole cylindrical bore offset (`rel <= 1e-7`); drafted/filleted parent solid offset (`0` step discontinuity, `EvolutionData` non-empty).
     2. `moveFacesWithHistory`: translate $+Z$ by `[3, 4, 5]` (`d = 5 mm`, `vol = 30,000 mm³`, `rel <= 1e-9`); rotate $+Z$ face by `10°` about pivot axis (exact wedge volume `rel <= 1e-6`, rotated face normal `<= 1e-6 rad` on both `FORWARD` & `REVERSED` faces!).
     3. `defeatureWithHistory`: `40×30×20 mm` filleted box (`4 × R3`) healed to exact `24,000 mm³` (`rel <= 1e-8`, `deletedIndexed.length === 4`); `Ø10` through-hole healed to `24,000 mm³` (`rel <= 1e-8`); **Negative Control:** deleting outer planar face of plain 6-face box MUST throw structured error (never silent no-op!).
     4. `gtransformWithHistory`: `20×30×40 mm` box scaled `[1.004, 1.010, 1.015]` about centroid (`vol` `rel <= 1e-8`, `bbox` `[20.08, 30.30, 40.60]` `<= 1e-6 mm`, `isValid === true`).
     5. `BRepMesh` `1e12 mm` BBox guard: extreme-coordinate shape throws structured error cleanly without WASM abort; `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`) across all paths including errors.
   - Verify desktop compute & metrology gates (`P-02 <= 800 ms`, `P-07 <= 500 ms` med, `P-12 <= 2.5 GB`, `P-13 = 0`, `K-01..K-11`, `E-01` offline SW) AND trigger **live 3-OS `.github/workflows/cross-os-determinism.yml`** (`E-02`: `linux`/`darwin`/`win32` `100%` byte-identical + `matchesNodeKernel: true`!).

## Non-Goals
- Do not link `libTKFeat.a`, edit `wasm/patches/occt/**`, commit `.wasm`/`.tgz` binaries into `sjcad`, or wire `BRepKernel`/`DocumentSession`/`packages/app/src/**` (Track B & Track C own those!).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm ci
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npx vitest run packages/kernel/tests/infra-wasm-2-direct-edit.test.ts packages/kernel/tests/bench-group-k.test.ts
git diff --name-only main..HEAD
```
*(Plus desktop `P-02` & `P-07` benchmark verification and live 3-OS `E-02` GitHub Actions run URL!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-stage-0b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H12` `H12-T1`, `H12-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Clean `npm ci` installs `occt-wasm@5.18.6-sjcad.2` from public `dwaynechristopher73/sjcad-occt-wasm` with exact `sha512`; `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets <= `480,000 B`** and **`1` `.wasm` binary <= `4,800,000 B`** (`0` new toolkits, `libTKFeat.a` excluded); `infra-wasm-2-direct-edit.test.ts`, `K-01..K-11`, `P-02 <= 800 ms`, `P-07 <= 500 ms`, `P-12 <= 2.5 GB`, `P-13 = 0`, `E-01` offline COOP/COEP E2E, `npm run verify`, and **live 3-OS `E-02` CI** all pass; certified by **both `@jay` and `@hamilton` (`H12-T1`, `H12-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Stage 0B's allowlist, `0 B` binary `.wasm`/`.tgz` files are tracked in `sjcad`'s Git, `wasm/patches/occt/**` has zero diffs, `occt-wasm-vite-plugin.ts` keeps `'generalTransform'` & `'defeature'` pruned while exposing all `4` `*WithHistory` bindings, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `infra-wasm-2-direct-edit.test.ts` proves (a) `defeatureWithHistory` rejects deleting an outer planar box face with a structured error (never silent no-op); (b) `BRepMesh` `1e12 mm` BBox guard rejects an extreme-coordinate shape cleanly without WASM OOB abort; (c) `moveFacesWithHistory` rotate matches exact right-hand-rule angle on both `FORWARD` & `REVERSED` faces; and (d) `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after every error path.
