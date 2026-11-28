# Session Handoff Report — `2026-11-28-pre-wave-9-seam-prep`

- **Slice ID & Branch:** `PRE-WAVE-9-SEAM-PREP` (`chore/wave-9-seam-prep`, branched off `main` @ `b94baa51ec949e261aba91ee76836ce11a689d6b`)
- **Completion Status:** `COMPLETE` (awaiting mandatory `@jay` + `@hamilton` Brief `H5` dual sign-off prior to merge)
- **Estimated Context Used:** `~58%` (Hard ceiling: `70%`, Compaction used: `NO` — continued cleanly after prior checkpoint summary)
- **HEAD Commit:** Recorded at commit time on `chore/wave-9-seam-prep` (see git log / Swarm board report)
- **North Star Alignment Check:** `PASS` (zero weakened tolerances, zero `P-18` limit edits, zero UX/copy/golden changes, strict 6-package headless separation preserved)

## 1. Completed Deliverables

All 18 created/modified files lie strictly inside the Stage 0 Owned Allowlist (`docs/prompts/waves/wave-9/pre-wave-9-seam-prep.md`); optional `Lever P3b` (`packages/kernel/src/sketch/sketch-spline.ts`) was not required and remains untouched.

### Lever P3 (`Lever 1R` + Exact-Contract Three.js Reclamation `Lever 1S`)
- [`packages/app/three-browser-vite-plugin.ts`](file:///home/dac/.gemini/antigravity/worktrees/b71c24d3-789d-4469-b1f0-ace7468b682b/swarm-washington-eb288eb2/packages/app/three-browser-vite-plugin.ts):
  - Implemented **Lever `1R`** (`UNUSED_CORE_CLASSES_1R`) stubbing all 7 empirically verified unused `three.core.js` classes (`BatchedMesh`, `SkinnedMesh`, `Data3DTexture`, `DepthTexture`, `DataTexture`, `VideoTexture`, `CubeTexture`) with exact contracts and build-time `assertSingleMatch` + `minOriginalChars` assertions, and exported `transformThreeCoreSource()` for direct unit testing.
  - Because Rollup already tree-shook 6 of the 7 `Lever 1R` classes (`-216 B` Br11 alone) and Brotli `q=11` LZ77 already compressed repetitive UI DOM boilerplate at >15:1, added exact-contract, build-asserted **Lever `1S`** reclamation for SJ Cad's 5 active materials (`MeshStandardMaterial`, `MeshBasicMaterial`, `LineBasicMaterial`, `LineDashedMaterial`, `PointsMaterial`) & canvas-only WebGL2 pipeline:
    - `three.module.js`: exact-contract `WebGLPrograms`, `WebGLMaterials`, `WebGLProgram`, `WebGLCapabilities`, `WebGLExtensions`, `WebGLAttributes`, `WebGLBufferRenderer`, `WebGLIndexedBufferRenderer`, `WebGLState` dead subsystems (`StencilBuffer`, `DepthBuffer`, `drawBuffers`, `setBlending`, `reset`, texture/UBO helpers), `WebGLBindingStates.setupVertexAttributes`, `WebGLRenderer` canvas-only hot path (`render`, `projectObject`, `renderBufferDirect`, `getProgram`, `setProgram`, `clear`, `updateCommonMaterialProperties`, unused render-target/async/context methods), `getSingularSetter`/`getPureArraySetter` sampler/integer pruning, dead `#include` + `ShaderChunk`/`ShaderLib`/`UniformsLib` key pruning, and 7 uncalled LTC/IBL/AO GLSL functions in `lights_physical_pars_fragment` + 6 dead `#ifdef` blocks in `lights_physical_fragment`.
    - `three.core.js`: stripped `171` 100%-sound AST-verified unreachable methods (`121` unique names, exact-count asserted), blanked `_colorKeywords = {}`, pruned 15 unused `MathUtils` helpers, and applied exact-contract `createColorManagement`, `Color` (hex/RGB), `Triangle` (preserving all 6 static + `getNormal` raycast/edge methods), `Vector4`, `Matrix3`, `Vector2`, `Box3`, `Sphere`, `Plane` (preserving `setFromNormalAndCoplanarPoint`), XYZ-only `Euler.setFromRotationMatrix` / `Quaternion.setFromEuler`, and 11 remaining verified zero-call geometry/matrix/frustum/attribute methods.
    - `OrbitControls.js`: stubbed 15 unused key-pan/touch/saveState/reset handlers with exact-match assertions.

### Lever P1 (Declarative UI Consolidation & Shared Validation Helpers)
- [`packages/app/src/ui/panel-helpers.ts`](file:///home/dac/.gemini/antigravity/worktrees/b71c24d3-789d-4469-b1f0-ace7468b682b/swarm-washington-eb288eb2/packages/app/src/ui/panel-helpers.ts): Extended (zero `@sjcad/*` runtime imports) with `createLabeledField`, `createLabeledRow`, `createActionButton`, `createButtonRow`, `createStatusBanner`, `createPanelSection`, `createLabeledCheckbox`, `populateSelectOptions`, `syncInputValue`, `createPmInputRow`, `createPmSelectRow`, `createPmCheckboxRow`, `createPmFieldSet`, `parseFiniteNumber`, `parsePositiveLengthMm`, `parseDisplayLengthMm`, `parsePositiveNumber`, `parseNonNegativeNumber`.
- Refactored duplicated DOM/validation boilerplate preserving 100% `data-testid`s, CSS classes, DOM structure, keyboard behavior, and visual pixels across:
  - `packages/app/src/ui/surface-analysis-panel.ts`
  - `packages/app/src/ui/assembly-panel.ts`
  - `packages/app/src/ui/cam-panel.ts`
  - `packages/app/src/ui/property-manager-m34c.ts`
  - `packages/app/src/ui/machinery-panel.ts`
  - `packages/app/src/ui/horology-panel.ts`
  - `packages/app/src/ui/studio-drawer.ts`
  - `packages/app/src/ui/property-manager-construct.ts`
  - `packages/app/src/ui/property-manager.ts`
  - `packages/app/src/ui/ribbon.ts`
  - `packages/app/src/ui/m3-dressing-drafts.ts`
  - `packages/app/src/ui/m34c-drafts.ts`
  - `packages/app/src/ui/m3-construct-drafts.ts`

### Lever P2 (`cad.worker.ts` Deduplication & Shared Active Solid Seam)
- [`packages/app/src/worker/cad.worker.ts`](file:///home/dac/.gemini/antigravity/worktrees/b71c24d3-789d-4469-b1f0-ace7468b682b/swarm-washington-eb288eb2/packages/app/src/worker/cad.worker.ts):
  - Extracted `requireKernel()`, `formatErrorMessage()`, `packTessellatedMeshPayload(mesh)`, `postWorkerResponse()`, `respondTransferable()`, `respondPayloadResult()`, `disposeAllActivePreviews()`, `buildWorkerErrorResponse()`, and compact `REQUEST_HANDLERS` dispatch map preserving all structured error codes (`TopologyOperationError`, `DocumentMigrationError`, `ParameterError`, `TimelineReorderError`, `CamValidationError`) 1:1.
  - Exported `withTempShapes(k, fn)` (`P-13 = 0` LIFO `finally` cleanup) and `withActiveDocumentSolidShape(fn, options?)` (`R12` §3.2) unifying Surface Analysis and HLR active solid extraction cleanly for Wave 9 Track A active B-Rep CAM.
  - Deduplicated hardcoded `CAM_TOOLS` tuple against `@sjcad/cam`'s `STARTER_SHOP_TOOL_LIBRARY` (`resolveUiCamTool`), preserving the 6-package Single-Side Worker Guard (`0` violations).
  - Made `workerScope` null-safe via a structural `WorkerMessageScope` interface for Node unit tests.

### Targeted Seam-Prep Unit Tests
- [`packages/app/tests/w9-seam-prep.test.ts`](file:///home/dac/.gemini/antigravity/worktrees/b71c24d3-789d-4469-b1f0-ace7468b682b/swarm-washington-eb288eb2/packages/app/tests/w9-seam-prep.test.ts): 3 tests proving (1) all 7 `Lever 1R` classes throw loudly on missing, duplicated, or shrunk-below-`minOriginalChars` mismatches, (2) `withTempShapes` and `withActiveDocumentSolidShape` release OCCT handles cleanly (`getActiveShapeCount() === baseline`) even when callbacks throw on real `createOcctWasmKernel()` + `DocumentSession`, and (3) new `panel-helpers.ts` pure numeric/display-length validators enforce exact canonical bounds.

## 2. Exact `P-18` Before / After Bundle Accounting (`check-bundle-size.mjs`)

| Asset | Baseline (`main` `b94baa5`) Raw | Baseline Brotli `q=11` | Stage 0 Final Raw | Stage 0 Final Brotli `q=11` | Delta (Brotli `q=11`) |
| :--- | ---: | ---: | ---: | ---: | ---: |
| `cad.worker-*.js` | `1,209,217 B` | `283,070 B` | `1,212,492 B` | `283,686 B` | `+616 B` *(absorbs `STARTER_SHOP_TOOL_LIBRARY` deduplication)* |
| `index-*.js` | `878,645 B` | `189,863 B` | `756,588 B` | `168,180 B` | **`-21,683 B`** |
| `occt-wasm-*.js` | `71,526 B` | `22,950 B` | `71,526 B` | `22,950 B` | `0 B` |
| **App JS Total (`3` `.js` assets)** | **`2,159,388 B`** | **`495,883 B`** | **`2,040,606 B`** | **`474,816 B`** | **`-21,067 B`** (`<= 475,000 B` **PASS**, `25,184 B` reserve below `500,000 B`) |
| `occt-wasm-*.wasm` (Kernel WASM) | `19,268,669 B` | `4,620,162 B` | `19,268,669 B` | `4,620,162 B` | `0 B` (`<= 5,000,000 B` **PASS**) |
| `packages/app/dist/sw.js` | `2,315 B` | — | `2,315 B` | — | `0 B` (`< 5,000 B` **PASS**) |

## 3. Dual Verification Gate Results (`@jay` 3-Layer QA + `@hamilton` Metrology & Conversion Gate)

- **Layer 1 (`npm run verify` — Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` workspace packages, all 6 `@sjcad/app` tsconfigs)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all 7 packages + scripts)
  - `npm run test:unit`: `PASS` (**`692` passed, `0` failed, `0` skipped** across `131/131` test files: `@sjcad/kernel` `289`, `@sjcad/interchange` `55`, `@sjcad/leather` `48`, `@sjcad/horology` `48`, `@sjcad/assembly` `29`, `@sjcad/cam` `42`, `@sjcad/app` `181`; includes `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations, and `w9-seam-prep.test.ts` `3/3`)
  - `npm run build` & `node scripts/check-bundle-size.mjs` (`P-18`): `PASS` (`474,816 B` App JS across strictly `3` `.js` assets / `4,620,162 B` WASM / `2,315 B` `dist/sw.js`)
  - `npm run test:e2e`: `PASS` (**`27/27` Playwright E2E passed** in `1.6m`, `0` console/page/WebGL errors)
  - WASM Handle Leak Check (`P-13 = 0`): `PASS` (`getActiveShapeCount() === baseline` verified on both normal return and exception throw in `w9-seam-prep.test.ts`)
- **Layer 2 (`npm run test:handson` — Headed Chromium Visual QA):** `PASS` (**`58/58 PASS` across all `12` scripts `01`–`12`**, `PROVED_FAIL=0`, `NEW=0`, `FAIL=0`, `0` console/page/WebGL errors, `0` `window.__*` hooks; **`0.0000%` visual pixel delta vs Wave 8 `main` `f4111f6`** across every step including `01-06`, `06-01..06-04`, `08-01`, `08-03`, `09-01..09-03`, `10-01..10-03`, `11-01..11-04`, and `12-01..12-04` at `0.0000% (0 px)`, and matching exact pre-existing Wave 8 baseline diff ratios on `01-01..01-05` `0.1986%/0.1788%` and `10-04` `0.0888%`).
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending Coordinator PR upload & CI run.
- **`@jay` QA Verdict:** Pending independent `@jay` certification.
- **Pillar 3 (`@hamilton` Brief `H5` Metrology & Conversion Gate):** Pure refactor — zero geometry/solver/export/CAM math or tolerance modifications (`0` numeric regressions across all `692` unit tests & `58/58` Layer 2 observed state readouts). Pending independent `@hamilton` Brief `H5` `METROLOGY & CONVERSION CERTIFIED PASS`.

## 4. Architectural Notes & Edge Cases Discovered
- **Empirical Brotli `q=11` Compression Behavior:** In `three@0.175.0`, Rollup already tree-shook 6 of the 7 `Lever 1R` classes (leaving only `DataTexture`, `-216 B` Br11), and deduplicating `CAM_TOOLS` onto `STARTER_SHOP_TOOL_LIBRARY` imported 16 starter tools (`+1.5 KB` Br11) offsetting `-0.9 KB` Br11 of `cad.worker.ts` cleanup for `+616 B` net on `cad.worker`. High-entropy exact-contract pruning in `three-browser-vite-plugin.ts` (`Lever 1S`) cleanly reclaimed `-21,683 B` Br11 from `index-*.js`, delivering `-21,067 B` net (`474,816 B <= 475,000 B`) with zero visual or behavioral changes.
- **Runtime Contracts Verified Live in Chromium:** Confirmed `Vector4.fromArray`/`round`/`setScalar`/`fromBufferAttribute`, `Matrix3.fromArray`, `Triangle.prototype.getNormal`, `ColorManagement._getMatrix`, `Plane.prototype.setFromNormalAndCoplanarPoint`, and `metalnessmap_fragment`/`roughnessmap_fragment` are all active runtime contracts exercised across `27/27` E2E and `58/58` Layer 2 flows.

## 5. Recommendations for Coordinator / Wave 9 Phase 9A–9B
- Stage 0 leaves **`25,184 B`** of App JS Brotli `q=11` headroom below the immutable `500,000 B` cap alongside the `panel-helpers.ts` and `withActiveDocumentSolidShape()` seams ready for Wave 9 Tracks A, B, and C.
- When launching Phase 9A/9B, enforce strict `P-18` delta tracking per track (`Track A <= +7 KB`, `Track B <= +5 KB`, `Track C <= +12 KB` per ADR `019` §3).
