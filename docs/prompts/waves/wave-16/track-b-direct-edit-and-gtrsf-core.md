# Wave 16 Phase 16A — Track B (`W16-DIRECT-EDIT-AND-GTRSF-CORE`, `feat/wave-16-track-b`) — Headless `G-11` #4 (`Direct Face Edit`) & Anisotropic `OR-16` `gp_GTrsf` Core (`EQ-BREP-001`, `EQ-BREP-002`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict headless kernel separation; canonical IEEE-754 mm right-handed Z-up across `horology` `1e-4 / 1e-6 mm`, `machining` `1e-3 / 1e-5 mm`, `leather` `5e-2 / 1e-4 mm`)*
- `docs/decisions/028-wave-16-v1-5-architecture.md` *(§2 Ladder A `<= 484,500 B` cap; §4 headless `direct-edit-schema.ts`, `4` additive `BRepKernel`/`OcctWasmBRepKernel` methods + `scaleShapeAnisotropic` `gp_GTrsf` unlock, `FeatureKind 25 -> 26`, `E-04`/`F-06`/`F-07`/`F-08`/`P-13 = 0`, surgical `manual-science-audit.test.ts` `EQ-INT-006` anisotropic update)*
- `docs/research/R19-wave-16-v1-5-scope.md` *(§3.1.2–3.1.3 exact TypeScript contracts; §4.1 `EQ-BREP-001` & `EQ-BREP-002` closed-form equations; §5 Golden Verification Strategy)*
- `docs/analysis/A12-wave-16-p18-headroom-and-v1-5-metrology.md` *(§1.5 Ladder A `<= 484,500 B` cap; §4 Brief `H12-T1`, `H12-T4`)*
- `docs/prompts/waves/wave-16/WAVE-16-MANIFEST.md` *(Phase 16A Disjoint File Ownership Matrix: `A ∩ B = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Sequential Stage 0A (`chore/wave-16-seam-prep`) AND Stage 0B (`feat/wave-16-infra-wasm-2`, pinning `occt-wasm@5.18.6-sjcad.2`) MUST both be merged green onto `main` before branching `feat/wave-16-track-b`. Runs in parallel with Track A (`A ∩ B = ∅`, 100% independent CI — Stage 0A's `@anchor` resolver ensures `w11-group-q-tools.test.ts` stays green automatically without touching `.github/workflows/mutation.yml`!).
- **Branch & Worktree:** `feat/wave-16-track-b` (branched off post-Stage-0B `main`, `workspace: "share"`).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/features/direct-edit-schema.ts` *(new — 100% pure-TS schema & `EQ-BREP-001`/`EQ-BREP-002` math)*
  - `packages/kernel/src/port/brep-kernel.ts` *(additive `offsetFacesShape`, `moveFacesShape`, `deleteFacesHealShape`, `generalTransformShape`)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(implement the `4` additive methods + upgrade `scaleShapeAnisotropic` to `gtransformWithHistory`, preserving `> 0` `RangeError` guard & `P-13 = 0`)*
  - `packages/kernel/src/topology/topology-naming.ts` *(add `'directEdit'` to `TopologyOpKind`; retain `'ANISOTROPIC_BREP_UNSUPPORTED'` in `TopologyErrorCode`)*
  - `packages/kernel/src/document/{feature-schema,document-session,document-persistence,parameter-bindings,timeline-reorder}.ts`
  - `packages/kernel/tests/direct-face-edit.test.ts` *(new — `>= 92%` V8 lines & `>= 65%` Stryker kill rate on `direct-edit-schema.ts`)*
  - `packages/kernel/tests/{bench-group-f,timeline-reorder}.test.ts` *(wire `case 'directEdit':` into exhaustive `featureNodeToInput` switches at `bench-group-f.test.ts:224-282` & `timeline-reorder.test.ts:79-133`)*
  - `packages/kernel/tests/mold-compensation.test.ts` *(upgrade Wave 13 `ANISOTROPIC_BREP_UNSUPPORTED` assertions to verify true `gp_GTrsf` anisotropic B-Rep scaling + `STEP AP242` round-trip while keeping bounds & `S^2` guard!)*
  - `packages/interchange/tests/material-compensation-exports.test.ts` *(upgrade `L137-149` `inj-pa66-gf30` assertion to verify true `gp_GTrsf` anisotropic STEP AP242 round-trip + `P-13 = 0`!)*
  - `packages/app/tests/manual-science-audit.test.ts` *(surgical update ONLY to existing `L965`/`L1016-1048` `EQ-INT-006` anisotropic assertion so `npm run verify` passes cleanly after `gp_GTrsf` unlock!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/index.ts`, `packages/kernel/{stryker.config.json,vitest.stryker.config.ts,vitest.stryker-pure.config.ts,tsconfig.test.json}`, `packages/kernel/tests/{w11-group-q-tools,mutation-hardening-w11}.test.ts`, `packages/interchange/src/**`, non-assigned `packages/interchange/tests/**`, `packages/{leather,horology,assembly,cam}/**`, `packages/app/{src/**,e2e/**,handson/**,public/**,*-plugin.ts}`, `scripts/**`, `.github/**`, `docs/manual/**`, `docs/handson/**`, `wasm/**`, Coordinator-Only files. *(Phase 16B Track C exports `direct-edit-schema.js` from `packages/kernel/src/index.ts`, wires `96 -> 97` StrykerJS, updates `docs/manual/**` & appends `EQ-BREP-001`/`EQ-BREP-002` tests to `manual-science-audit.test.ts`, and wires Worker/UI/E2E/Script `19`!)*

---

## Goal
Based on the architecture, `ADR 028` §4, `R19` §3.1/§4.1/§5, `A12` §4, and disjoint allowlist above, deliver the complete headless **`G-11` #4 (`Direct Face Edit`: `Offset Face`, `Move Face (Translate/Rotate)`, `Delete Face (Heal)`)** engine and **anisotropic `OR-16` `gp_GTrsf` B-Rep `mold_compensation`** upgrade inside `@sjcad/kernel` atop `occt-wasm@5.18.6-sjcad.2` (`+0 B` WASM vs Stage 0B), with exact `EQ-BREP-001`/`EQ-BREP-002` math across `horology`/`machining`/`leather`, full `F-06` persistent topology tracking (`MISSING_TOPOLOGY_REF` on deleted downstream face), deterministic `F-07`/`F-08` undo/redo/rebuild parity, additive `E-04` `v1` persistence, **`>= 92%` V8 lines & `>= 65%` Stryker kill rate on `direct-edit-schema.ts`**, **`P-13 = 0`**, **`P-18 <= 484,500 B`**, and passing **`H12-T1` & `H12-T4`**.

## Technical Specification

1. **Pure-TS Schema & Closed-Form Math (`packages/kernel/src/features/direct-edit-schema.ts` — New, 100% Pure-TS):**
   - Zero DOM, Three.js, `node:*`, or `occt-wasm` imports.
   - Export all `R19` §3.1.2 & `EQ-BREP-001`/`EQ-BREP-002` types and functions:
     - Types: `DirectFaceEditKind` (`'offsetFace' | 'moveFaceTranslate' | 'moveFaceRotate' | 'deleteFace'`), `DirectFaceOffsetJoinType` (`'arc' | 'intersection'`), `DirectFaceEditFeatureParams`.
     - Analytical functions (referenced directly by `OR-18` `EQ-BREP-001` & `EQ-BREP-002`):
       1. `computePlanarFaceNormalOffsetMm(deltaMm: Vec3, unitFaceNormal: Vec3): number` — exact $d_F = \vec{\Delta} \cdot \hat{n}_F$ (validating finite vectors and unit normal $\|\hat{n}_F\|_2 > 10^{-9}$).
       2. `computeRotationNeutralPlaneNormal(unitAxis: Vec3, unitFaceNormal: Vec3): Vec3` — exact normalized $\hat{a} \times \hat{n}_F / \|\hat{a} \times \hat{n}_F\|_2$ (throwing `RangeError` if $\|\hat{a} \times \hat{n}_F\|_2 \le 10^{-6}$).
       3. `computeAnisotropicScaleMatrix(scaleXyz: readonly [number, number, number], anchorMm: Vec3): AffineMatrix3x4` — exact row-major $[S_x, 0, 0, C_x(1-S_x), 0, S_y, 0, C_y(1-S_y), 0, 0, S_z, C_z(1-S_z)]$ (rejecting non-finite or $\le 0$ scale factors).
       4. `computeAffineVolumeDeterminant(matrix3x4: readonly number[]): number` — exact $3 \times 3$ determinant $\det(A)$ for volume conservation $V' = |\det(A)| V$.
       5. `normalizeDirectFaceEditParams(params: DirectFaceEditFeatureParams): DirectFaceEditFeatureParams` — validates non-empty `targetFeatureId`, non-empty `faces` selectors, finite `distanceMm` (`|d| > 1e-6`), finite `deltaMm` (`||deltaMm|| > 1e-6`), finite `axisOriginMm` & non-zero `axisDirection` (normalized), `0 < |angleRad| < 85° * π/180`, valid `joinType` (`'arc' | 'intersection'`, default `'intersection'`), and `deleteFace` `heal !== false` (rejecting open-surface unhealed removal cleanly!).

2. **Four Additive `BRepKernel` / `OcctWasmBRepKernel` Methods + Anisotropic `scaleShapeAnisotropic` Unlock (`P-13 = 0`):**
   - Extend `BRepKernel` (`packages/kernel/src/port/brep-kernel.ts`) and implement in `OcctWasmBRepKernel` (`packages/kernel/src/adapter/occt-wasm-kernel.ts`) backed by `5.18.6-sjcad.2`:
     1. `offsetFacesShape(shapeId, faceIndices, distancesMm, options: { toleranceMm, joinType }): ShapeWithEvolution`
     2. `moveFacesShape(shapeId, faceIndices, spec, options: { toleranceMm }): ShapeWithEvolution`
     3. `deleteFacesHealShape(shapeId, faceIndices, options: { toleranceMm }): ShapeWithEvolution`
     4. `generalTransformShape(shapeId, matrix3x4): ShapeWithEvolution`
   - Every adapter method runs strictly inside `checkpoint()` / `releaseSince(mark)` (`try/finally`), verifies `isValidShape(resultId)` (`K-11`), checks `getVolume(resultId) > 0`, returns full `BRepEvolution` (`convertEvolutionData`), and leaves `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` on both valid and error paths (`P-13 = 0`)!
   - **Unlock Anisotropic `OR-16` B-Rep Scaling (`occt-wasm-kernel.ts::scaleShapeAnisotropic` `L4923-4951`):**
     - Preserve the `> 0` positive finite `RangeError` guard and isotropic `scaleShape` fast-path; when `sx !== sy || sy !== sz`, compute `computeAnisotropicScaleMatrix([sx, sy, sz], center)` and delegate to `this.generalTransformShape(shapeId, matrix)`!
   - **`packages/kernel/src/topology/topology-naming.ts`:** Append `'directEdit'` to `TopologyOpKind` (`L138-149`). Retain `'ANISOTROPIC_BREP_UNSUPPORTED'` in `TopologyErrorCode` (`L107`) for backward public type compatibility.

3. **Parametric Document Integration (`FeatureKind 25 -> 26`, `E-04`, `F-06`, `F-07`, `F-08`):**
   - **`feature-schema.ts`:** Add `'directEdit'` to `FeatureKind` (`25 -> 26`), add `readonly directEdit?: number | undefined;` to `KindSequenceCounters`, add `DirectFaceEditFeatureNode` & `EvaluatedDirectFaceEditFeature`, and wire `normalizeDirectFaceEditParams` into feature normalization/cloning/signatures (`defaultFeatureName` -> `'Direct Edit N'`).
   - **`document-session.ts`:** Evaluate `'directEdit'` inside `#syncSingleFeature(...)` / `#buildDirectFaceEditShape(...)` (preserving Stage 0A's `@#syncSingleFeature` anchor cleanly!): resolve every `TopoFaceSelector` on `targetFeatureId` via `resolveFaceSelector` (throwing structured `MISSING_TOPOLOGY_REF` if stale), pass `toleranceMm = profile.brepToleranceMm` (`horology`/`machining`/`leather`), propagate `TopologyTagTable` from `BRepEvolution` (`propagateTopologyTags(featureId, 'directEdit', ...)`), hide the consumed parent solid from `visibleBodyFeatureIds` (identical to `fillet`/`chamfer`/`shell`/`draft`/`mold_compensation`), and flow deterministically through existing undo/redo commands (`F-07`/`F-08`, `P-13 = 0`).
   - **`document-persistence.ts`:** Keep `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` (strictly additive `v1` `E-04`); append `'directEdit'` to `OPTIONAL_KIND_SEQUENCE_KEYS` (`L140-149`); serialize/deserialize `kind: 'directEdit'` deterministically.
   - **`parameter-bindings.ts` & `timeline-reorder.ts`:** Support bindable numeric paths on `'directEdit'`: `distanceMm` (`'length'`), `deltaMm.{x,y,z}` (`'length'`), `axisOriginMm.{x,y,z}` (`'length'`), `angleRad` (`'angle'`). Return `[params.targetFeatureId]` in `getDirectFeatureDependencies` for `'directEdit'`.

4. **Dense Metrology, Mutation-Hardened & Anisotropic Tests:**
   - **New `packages/kernel/tests/direct-face-edit.test.ts` (`>= 92%` V8 lines & `>= 65%` Stryker kill-rate density on `direct-edit-schema.ts`!):**
     1. Exact closed-form & multi-profile (`horology`/`machining`/`leather`) proofs: `offsetFace` on planar face (`rel <= 1e-9`) & cylindrical through-hole (`Ø10 -> Ø12 mm`, `rel <= 1e-7`) & drafted/filleted solid; `moveFaceTranslate` (`d = V · n`, `rel <= 1e-9`); `moveFaceRotate` (`10°` wedge volume `rel <= 1e-6`, rotated face normal `<= 1e-6 rad`); `deleteFace` healing 4 fillets & through-hole (`rel <= 1e-8`).
     2. `F-06` Persistent Naming: downstream fillet on an `offsetFace`-edited solid survives cleanly; downstream feature referencing a `deleteFace`-removed face throws structured `MISSING_TOPOLOGY_REF` (zero silent wrong-face rebind!).
     3. Conversion & History: `K-04` tolerance growth, `K-08` deterministic `STEP AP242` round-trip (`X-01`/`X-02 <= 1e-6` rel), `X-10` watertight `STL`/`3MF`, `E-04` `v1` persistence (`0` breaks on prior `v1` fixtures), `F-07` undo/redo hash parity, `F-08` warm==cold rebuild hash parity, `parameter-bindings` + `DocumentConfigurationTable` driving `distanceMm`/`angleRad`, `timeline-reorder` dependency guard.
     4. Adversarial negative controls (`P-13 = 0` on every path): unhealable outer box face `deleteFace`, `heal: false`, zero-distance `offsetFace`, pure in-plane `moveFaceTranslate`, parallel rotation axis `|A × n| <= 1e-6`, `|angleRad| >= 85°`, non-solid target (`sketch`/`sketch3d`), stale face selector.
   - **Wire Exhaustive `featureNodeToInput` Switches (`packages/kernel/tests/bench-group-f.test.ts:224-282` & `packages/kernel/tests/timeline-reorder.test.ts:79-133`):** Add `case 'directEdit':` to both exhaustive `switch (node.kind)` helpers so `tsc` passes `7/7` cleanly with zero missing-branch errors.
   - **Update `packages/kernel/tests/mold-compensation.test.ts` (`L50`, `L96-104`, `L202-281`) & `packages/interchange/tests/material-compensation-exports.test.ts` (`L137-149`):** Replace Wave 13 `ANISOTROPIC_BREP_UNSUPPORTED` assertions (including `inj-pa66-gf30` STEP export!) with exact `gp_GTrsf` anisotropic B-Rep scaling assertions (`[1.004, 1.010, 1.015]`, volume `rel <= 1e-8`, bbox `<= 1e-6 mm`, `STEP AP242` round-trip `K-08`, `P-13 = 0`) while keeping negative/zero/`[0.50, 2.00]` bounds and `Double-Compensation Guard` (`S^2`) assertions 100% intact!
   - **Surgical Update to `packages/app/tests/manual-science-audit.test.ts` (`L965`, `L1016-1048` ONLY):** Update the existing `EQ-INT-006` anisotropic `scaleShapeAnisotropic` check to assert exact `gp_GTrsf` anisotropic scaling (`vol = 8000 * 1.004 * 1.01 * 1.01`, `bbox = [20.08, 20.20, 20.20]`, `P-13 = 0`) so `npm run verify` passes 100% cleanly on Track B! (Do NOT change `registry.formulas.length` or add `EQ-BREP-001`/`EQ-BREP-002` — Phase 16B Track C owns `OR-18` manual sync!)

## Non-Goals
- Do not touch `packages/kernel/src/index.ts`, `packages/kernel/stryker.config.json`, `packages/kernel/vitest.stryker*.config.ts`, `packages/app/src/**`, `docs/manual/**`, `.github/**`, `scripts/**`, or `wasm/**`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-16-track-b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H12` `H12-T1`, `H12-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `direct-face-edit.test.ts`, `mold-compensation.test.ts`, `manual-science-audit.test.ts`, `npm run verify`, and `npm run test:coverage` (`>= 92%` V8 lines on `direct-edit-schema.ts`) pass with `0` warnings; `offsetFace`/`moveFaceTranslate`/`moveFaceRotate`/`deleteFace` & anisotropic `mold_compensation` pass `K-04`/`K-08`/`K-11`/`X-01`/`X-10`/`E-04`/`F-06`/`F-07`/`F-08`/`P-13 = 0`; `node scripts/check-bundle-size.mjs` holds **`<= 484,500 B`** (`3` `.js` assets, unchanged WASM vs Stage 0B, `dist/sw.js <= 2,800 B`); certified by **both `@jay` and `@hamilton` (`H12-T1`, `H12-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = ∅`), `packages/kernel/src/index.ts`, `stryker.config.json`, `mutation.yml`, and `packages/app/src/**` have zero diffs, `boundaries.test.ts` passes `5/5` (`0` DOM/Three.js/OCCT in `direct-edit-schema.ts`), and `w11-group-q-tools.test.ts` passes cleanly via Stage 0A's `@anchor` resolver!
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Adversarial tests prove (a) `deleteFace` on an outer box face throws cleanly (never silent no-op); (b) a downstream feature referencing a `deleteFace`-removed face throws structured `MISSING_TOPOLOGY_REF` (`0` silent wrong-face rebinds); (c) `scaleShapeAnisotropic` rejects `<= 0` scale factors while scaling anisotropic `[1.004, 1.010, 1.015]` accurately without averaging; and (d) every error path leaves `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`).
