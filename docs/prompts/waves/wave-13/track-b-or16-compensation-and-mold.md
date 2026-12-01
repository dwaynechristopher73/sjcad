# Wave 13 Phase 13A — Track B (`W13-OR16-COMPENSATION-AND-MOLD`, `feat/wave-13-track-b`) — `OR-16` Bidirectional Material Compensation, Mode B `mold_compensation`, Anisotropic Spike & `ShopCalibrationProfileV1`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm, `horology`/`machining`/`leather` precision profiles, deterministic undo/redo)*
- `docs/decisions/025-wave-13-v1-2-architecture.md` *(§4 `OR-16` exact reciprocal/multi-stage math, Step 0 anisotropic `scaleShape` spike protocol, Mode B `mold_compensation`, Double-Compensation Guard, `ShopCalibrationProfileV1`)*
- `docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md` *(§4.1–4.6 exact TypeScript contracts, 9-family `60`-preset catalog, Mode A exporters, Mode B 5-file kernel integration, Double-Compensation Guard, `ShopCalibrationProfileV1`)*
- `docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md` *(§1.4 `<= 478,500 B` cap; §4.3 exact reciprocal proof table, sign-inversion & $S^2$ traps, anisotropic B-Rep spike mandate; §5 Brief `H9-T1`, `H9-T4`)*
- `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` *(Phase 13A Disjoint File Ownership Matrix: `A ∩ B = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Stage 0 (`chore/wave-13-seam-prep`, `P-18 <= 475,000 B`) MUST be merged green onto `main` before branching. Runs in parallel with Tracks A and C.
- **Branch & Worktree:** `feat/wave-13-track-b` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/port/brep-kernel.ts`
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
  - `packages/kernel/src/topology/topology-naming.ts` *(only if adding `'ANISOTROPIC_BREP_UNSUPPORTED'` to `TopologyErrorCode`)*
  - `packages/kernel/src/document/{feature-schema,timeline-reorder,document-session,parameter-bindings,document-persistence}.ts`
  - `packages/kernel/tests/{mold-compensation,timeline-reorder,bench-group-f}.test.ts` *(`mold-compensation.test.ts` new — includes Step 0 live OCCT anisotropic spike; update exhaustive `FeatureKind` switches in `timeline-reorder.test.ts` & `bench-group-f.test.ts`)*
  - `packages/interchange/src/3d/{material-compensation-catalog-data,material-compensation}.ts` *(new)*
  - `packages/interchange/src/3d/{stl-exporter,threemf-exporter,step-roundtrip,setup-sheet}.ts`
  - `packages/interchange/src/2d/{export-2d-ir,svg-exporter,dxf-exporter}.ts`
  - `packages/interchange/tests/{material-compensation,material-compensation-exports}.test.ts` *(new — pure-TS tests in `material-compensation.test.ts`; OCCT export tests in `material-compensation-exports.test.ts`)*
  - `packages/app/src/persistence/shop-calibration-store.ts`
  - `packages/app/tests/w13-material-calibration.test.ts` *(new)*
  - `packages/app/public/knowledge/material-compensation-v1.json` *(new — `+0 B` `P-18` JS)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/index.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/interchange/package.json`, `packages/interchange/src/{index,2d/index,3d/index}.ts`, `packages/interchange/src/verify/**`, `packages/interchange/tests/verify/**`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts}`, `packages/cam/**`, `packages/app/src/{ui/**,worker/**,viewport/**,sketch/**,main.ts,styles.css}`, `packages/app/tests/hover-help-coverage.test.ts`, `packages/app/e2e/**`, `packages/app/public/knowledge/{hover-help,virtual-machines,shop-catalogs,leather-knowledge}-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/pwa-sw-plugin.ts`, `.github/**`, `scripts/**`, `docs/handson/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `R16` §4, `A9` §4.3/§5, and disjoint allowlist above, execute the mandatory Step 0 `scaleShape` anisotropic spike and deliver the complete headless **`OR-16` Bidirectional Material Compensation Engine** (`@sjcad/interchange`), **Mode B parametric `mold_compensation` feature & `activeMoldCompensation` Double-Compensation Guard** (`@sjcad/kernel`), **Mode A non-destructive export compensation** (`STL`/`3MF`/`STEP`/`SVG`/`DXF`/`setup-sheet`), externalized `/knowledge/material-compensation-v1.json` (`+0 B` JS), and **`ShopCalibrationProfileV1.materials.compensationOverrides`** — holding **`P-18 <= 478,500 B`**, **`+0 B` WASM**, **`dist/sw.js <= 2,800 B`**, **`P-13 = 0`**, **`>= 92%` V8 line coverage**, and passing **`H9-T1`, `H9-T4`**.

## Technical Specification

1. **MANDATORY Step 0 — Live OCCT `scaleShape` Anisotropic Spike (Run First Before Implementing Anisotropic B-Rep!):**
   - Run a live Vitest spike in `packages/kernel/tests/mold-compensation.test.ts` testing `occt-wasm@5.18.6-sjcad.1`'s `transformShape(shapeId, [1.004, 0, 0, 0, 0, 1.010, 0, 0, 0, 0, 1.010, 0])` on BOTH a `50×50×50 mm` box AND a cylinder/filleted solid (`isValidShape`, bounding box `<= 1e-6 mm`, `exportStep` round-trip, `P-13 = 0`).
   - Add `scaleShapeAnisotropic(shapeId: ShapeId, center: Vec3, scale: readonly [number, number, number]): ShapeWithEvolution` to `BRepKernel` (`brep-kernel.ts`) & `OcctWasmBRepKernel` (`occt-wasm-kernel.ts`):
     - **Isotropic Fast-Path (`|sx - sy| <= 1e-12 && |sy - sz| <= 1e-12`):** Always delegates to verified `this.scaleShape(shapeId, center, sx)`.
     - **Anisotropic Path:** If Step 0 spike proves `transformWithHistory` supports `gp_GTrsf` cleanly on box + cylinder/fillet (`<= 1e-6 mm`, `isValidShape`, `exportStep` valid, `P-13 = 0`), route through `transformShape(...)`. If OCCT rejects non-uniform matrices, preserve **`+0 B` WASM** and throw structured `TopologyOperationError('ANISOTROPIC_BREP_UNSUPPORTED', ...)` — **NEVER silently average `(sx+sy+sz)/3`!** Record the empirical spike verdict in your session handoff report.

2. **Mode B Parametric `mold_compensation` Feature & Lineage (`@sjcad/kernel`):**
   - Update `feature-schema.ts`, `timeline-reorder.ts`, `document-session.ts`, `parameter-bindings.ts`, and `document-persistence.ts` (`R16` §4.4–4.5):
     - Add `FeatureKind = 'mold_compensation'`, `MoldCompensationFeatureParams` (persisting `resolvedScale: readonly [number, number, number]` in `[0.50, 2.00]` so `@sjcad/kernel` has zero `@sjcad/interchange` dependency), `ActiveMoldCompensationMeta`, bindable `customScaleX`/`customScaleY`/`customScaleZ`/`customScaleUniform`, and `E-04` persistence keeping `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` (100% `v0`/`v1` backward compatible).
     - `enabled: false` or `[1, 1, 1]` -> zero-handle passthrough (`activeMoldCompensation = undefined`); `keepNominalBody: true` preserves the upstream nominal solid unconsumed alongside the compensated solid.
     - **Lineage Propagation:** Propagate `EvaluatedFeature.activeMoldCompensation` across downstream modifying features (`fillet`, `chamfer`, `draft`, `shell`, `boolean`, `hole`, `splitBody`, `moveCopyBody`); clear automatically when `mold_compensation` is suppressed, disabled, or rolled back.
     - Verify `<= 1e-6 mm` on `50.000 mm` cubes (`C83600` `1.0156×` -> `50.780000 mm`; `hydrocal-fgr95` `0.99850225×` -> `49.925112 mm`), `F-07` undo/redo, `E-04` `v0`/`v1` migration, and `P-13 = 0`.

3. **9-Family Bidirectional Compensation Engine & Mode A Exporters (`@sjcad/interchange`):**
   - Author `material-compensation-catalog-data.ts` (pure declarative leaf, `9` families / `60` curated presets per `R16` §4.2, zero `node:fs`/`fetch`/DOM) + `packages/app/public/knowledge/material-compensation-v1.json` (`+0 B` JS, 1:1 parity verified by `material-compensation.test.ts`).
   - Author `material-compensation.ts`: exact reciprocal $S_i = 1 / (1 + \delta_i)$ (never $1 - \delta$), multi-stage $S_{\text{net}, i} = \prod_{k=1}^{m} 1/(1 + \delta_{k,i})$, strict validation ($\delta_{k,i} \in [-0.30, +0.20]$, $S_{\text{net}, i} \in [0.50, 2.00]$), `shouldSuggest = max(|\delta_i|) >= 0.001` (`shrinkage` -> $S > 1$, `expansion` -> $S < 1$, `stable` -> `[1,1,1]`), `<= 1e-15` backward parity across all `10` legacy `CASTING_SHRINK_PRESETS`, and **Double-Compensation Guard** (`alreadyCompensatedInTree` locks output scale to `[1, 1, 1]` with `doubleCompensationBlocked: true` + explicit warning unless `allowDoubleCompensationOverride === true`).
   - Add backward-compatible `compensation?: MaterialCompensationConfig` across `stl-exporter.ts`, `threemf-exporter.ts` (embed `sjcad:compensation` metadata), `step-roundtrip.ts` (`checkpoint()`/`releaseSince()` `P-13 = 0`), `export-2d-ir.ts` (`scaleExport2DDocument` exact 2D `[sx, sy]` before kerf), `svg-exporter.ts`, `dxf-exporter.ts`, and `setup-sheet.ts` (Nominal vs Compensated + `reference-default`/`owner-calibrated` badge). Mode A `STL`/`3MF`/`SVG`/`DXF` MUST support exact anisotropic `[sx, sy, sz]` natively regardless of the Step 0 B-Rep spike outcome!
   - Keep pure-TS unit/mutation-ready tests (`>= 55%` kill-rate quality) in `packages/interchange/tests/material-compensation.test.ts` (zero OCCT WASM) and OCCT B-Rep/STEP/mesh export integration tests in `packages/interchange/tests/material-compensation-exports.test.ts`.

4. **`ShopCalibrationProfileV1.materials.compensationOverrides` (`packages/app/src/persistence/shop-calibration-store.ts`):**
   - Add additive optional `materials?: { readonly compensationOverrides: Readonly<Record<string, MaterialCompensationCalibrationEntry>> }` (`R16` §4.6), validating every scale component in `[0.50, 2.00]` (shrinking `> 1.0`, expanding `< 1.0`, scalar or `[sx, sy, sz]`) with automatic fallback to `casting.alloyScaleFactors` for legacy `OR-03` alloys. Add `packages/app/tests/w13-material-calibration.test.ts` verifying round-trip, bounds rejection, and backward compatibility with existing profiles.

## Non-Goals
- Do not edit root barrels (`packages/{kernel,interchange}/src/index.ts`, `packages/interchange/src/{2d,3d}/index.ts`), `stryker.config.json`, `vitest.stryker.config.ts`, `knowledge-pack-vite-plugin.ts`, Worker/UI files, or `OR-14`/`OR-15` files.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H9` `H9-T1`, `H9-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** Exact $S \cdot (1 + \delta) === 1$ holds to `<= 1e-12` across all `60` presets (eliminating `-1.8225 mm` porcelain & `-0.0847 mm` Ag925 naive `1 - δ` errors, strict $S < 1$ for every expanding material, exact 3-stage shrink+expand chains); `50.000 mm` solids match `<= 1e-6 mm` (B-Rep/STEP) & `<= 1e-4 mm` (`STL`/`3MF` `X-10` watertight, `SVG`/`DXF`), `npm run verify` & `npm run test:coverage` (`>= 92%` lines on new modules) pass, `check-bundle-size.mjs` holds **`<= 478,500 B`** (`3` `.js` assets, `+0 B` WASM, `dist/sw.js <= 2,800 B`), and **both `@jay` and `@hamilton` (`H9-T1`, `H9-T4`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `boundaries.test.ts` passes `5/5`, `P-13 = 0` WASM leaks across all B-Rep & STEP compensation tests, and `packages/interchange/tests/material-compensation.test.ts` imports zero OCCT WASM.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** (a) Exporting a body with active unsuppressed Mode B `mold_compensation` (`1.0156×`) via Mode A `C83600` locks export scale strictly to `1.0000×` (`50.780000 mm`, NOT $1.0156^2 = 51.572168\text{ mm}$), setting `doubleCompensationBlocked === true`; (b) Step 0 anisotropic B-Rep spike either proves `<= 1e-6 mm` exact `gp_GTrsf` OR throws structured `ANISOTROPIC_BREP_UNSUPPORTED` (never silently averaging axes), while Mode A `STL`/`3MF`/`SVG`/`DXF` prove exact anisotropic `[1.004, 1.010, 1.010]` scaling.
