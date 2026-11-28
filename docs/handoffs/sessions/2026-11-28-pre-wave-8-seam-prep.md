# Session Handoff Report — `2026-11-28-pre-wave-8-seam-prep`

- **Slice ID & Branch:** `PRE-WAVE-8-SEAM-PREP` (`chore/wave-8-seam-prep`, branched from `docs/plan-wave-8` `c7d9639`)
- **Completion Status:** `COMPLETE` (Pending Dual `@jay` + `@hamilton` Brief `H4` Sign-Off)
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** Recorded on `chore/wave-8-seam-prep` (reported to `@coordinator` upon commit)
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` untouched, `P-18` limits untouched, `0` weakened tolerances, `0` skipped tests, `0` edits under `packages/app/src/**`)

---

## 1. Completed Deliverables (Strictly Within Seam Prep Owned Allowlist)

1. **Hamilton's `TIER-C-MAX` Plugin-Only `P-18` Reclamation (`packages/app/three-browser-vite-plugin.ts`, `-9,580 B` Brotli `q=11`, `0` edits to `packages/app/src/**`):**
   - Implemented all 7 verified levers (`1H-d`, `1I`, `1J`, `1M`, `1O`, `1N`, `1Q`) inside `threeBrowserVitePlugin()` (`enforce: 'pre'`) with exact-match build-time assertions (`assertSingleMatch`, `minOriginalChars`, exact block/line counts) so any future Three.js upgrade fails loudly:
     - **`1H-d`:** Stubbed 7 dead `WebGLMaterials` refreshers (`refreshUniformsPhysical`, `refreshUniformsSprites`, `refreshUniformsPhong`, `refreshUniformsToon`, `refreshUniformsMatcap`, `refreshUniformsDistance`, `refreshFogUniforms`), stripped dead `#ifdef`/`#if` blocks inside `lights_physical_pars_fragment` (`18` blocks, preserving `#else` branches), `lights_fragment_begin` (`8` blocks), and `lights_pars_begin` (`4` blocks), and blanked `tonemapping_pars_fragment`.
     - **`1I`:** Stubbed 8 dead `WebGLRenderer` methods (`copyTextureToTexture`, `copyFramebufferToTexture`, `readRenderTargetPixels`, `setRenderTargetTextures`, `renderTransmissionPass`, `compile`, `compileAsync`, and canvas-only `setRenderTarget(null)` preserving `_currentRenderTarget`, `_currentActiveCubeFace = 0`, `_currentActiveMipmapLevel = 0`, `state.bindFramebuffer(_gl.FRAMEBUFFER, null)`, viewport/scissor sync, and `_currentMaterialId = -1`).
     - **`1J`:** Replaced `WebGLUtils` with the exact 8-type scalar converter (`UnsignedByteType`..`HalfFloatType`).
     - **`1M`:** Stubbed `Texture`, `RenderTarget`, `DataArrayTexture`, and `LightShadow` in `three.core.js` (after Lever `1G`'s exact `58`-method `toJSON`/`fromJSON` strip) preserving exact constructor/property/method contracts.
     - **`1O`:** Replaced `WebGLLights` with the exact-contract `DirectionalLight` + `HemisphereLight` + `AmbientLight` implementation retaining `state.version`, full `state.hash` keys, `probe[9]`, and empty arrays for unused light/shadow classes.
     - **`1N`:** Blanked uniform merges on the 13 already-blanked `ShaderLib` entries (leaving `basic`, `standard`, `points`, `dashed` untouched), stubbed `ShadowUniformsCache`, and stubbed 6 dead `WebGLState` `texImage*`/`compressedTexImage*`/`texSubImage*` helpers.
     - **`1Q`:** Stripped `132` dead conditional `#define` lines inside `WebGLProgram` (preserving all `17` live viewport `#define` lines), blanked `13` dead `UniformsLib` groups (`fog`, `sprite`, `gradientmap`, and the 10 guarded texture-map groups), and stubbed `getToneMappingFunction` / `getShaderErrors`.

2. **Franklin's Additive Multi-Axis `CamProgram` IR Seam (`packages/cam/src/{library/tool-library,ir/cam-ir,sim/zmap-simulator,index}.ts`):**
   - `packages/cam/src/library/tool-library.ts`: Appended `'UNSUPPORTED_DIALECT_FEATURE' | 'KINEMATICS_LIMIT_EXCEEDED' | 'TRIDEXEL_MEMORY_LIMIT_EXCEEDED' | 'POST_BACKPLOT_MISMATCH'` to `CamValidationErrorCode`.
   - `packages/cam/src/ir/cam-ir.ts`: Exported `CamAxisTier`, `CamMachineRotaryTopology`, `CamRotaryAxisName`, `CamMachineKinematicsConfig`, and `CamRotaryAnglesDeg`; added optional `kinematics?: CamMachineKinematicsConfig | undefined` to `CamSetupSpec`; added `'4-axis-indexed' | '3plus2-positional' | '5-axis-swarf' | '5-axis-surface'` to `CamStrategyKind`; widened `CamOperationResult.axisTier` to `CamAxisTier` and added optional `maxAxisStepDeg?: number | undefined`; added `'workplane'`, `'rtcp'`, `'feed-mode'` variants to `ToolpathMove` and optional `toolAxis`, `aDeg`, `bDeg` (preserving `cAxisDeg`) + `inverseTimeFeedPerMin` on `'rapid'`/`'linear'`; extended exhaustive `switch (move.kind)` in `computeToolpathMetrics()`.
   - `packages/cam/src/index.ts`: Replaced duplicate `export type CamAxisTier` declaration at line `10` with `import type { CamAxisTier } from './ir/cam-ir.js';` (zero `TS2308` duplicate-export errors).
   - `packages/cam/src/sim/zmap-simulator.ts`: Extended exhaustive `switch (move.kind)` in `simulateMoves()` for `'workplane' | 'rtcp' | 'feed-mode'`.

3. **INBOX `@hamilton` #23 Multi-Region Adaptive Helical Entries (`packages/cam/src/toolpaths/milling-25d.ts`):**
   - Upgraded `generate2DAdaptiveToolpath()` to walk `ringsLevels` from deepest upward to level `1`, collecting up to `16` disjoint positive-area lobe centroids strictly inside `safeBoundary.paths` (`clearance >= 0.25 mm`, deduplicated by clearance disk + safe segment check, ordered by descending clearance).
   - At each Z depth level, iterates through uncut candidate lobes (`sampleBitmap(bm, cx, cy) === 1`), transitioning strictly at `clearanceZMm` before executing helical ramp entry, concave Law-of-Cosines spiral, and Phase 3a/3b wavefront peel, followed by Phase 3c perimeter cleanup.

4. **Acyclic Workspace Seam & Regression Tests (`packages/app/package.json`, `package-lock.json`, `packages/cam/tests/wave-8-seam-prep.test.ts`):**
   - Added `"@sjcad/cam": "*"` alphabetically under `"dependencies"` in `packages/app/package.json` and synced `package-lock.json` via `npm install --package-lock-only` (`+1` line diff).
   - Added `packages/cam/tests/wave-8-seam-prep.test.ts` (`4` tests) verifying all 4 new `CamValidationErrorCode` values, additive multi-axis IR backward compatibility in `computeToolpathMetrics()` / `assembleCamProgram()` / `ZMapSimulator.simulateMoves()`, INBOX `#23` blocking-island clearance & `0` gouges & safe `clearanceZMm` inter-lobe rapids, and `EMPTY_OFFSET_COLLAPSE` rejection on narrow pockets.

---

## 2. Verification Results (Ready for Dual `@jay` + `@hamilton` Brief `H4` Sign-Off)

### Layer 1 (`npm run verify` — 100% PASS)
- `npm run typecheck`: **PASS** (`7/7` workspaces, zero `TS2308`)
- `npm run lint`: **PASS** (`0` errors, `0` warnings across all 3 ESLint groups)
- `npm run test:unit`: **PASS — `662/662` Vitest tests across `125` files** (`0` failed, `0` skipped; `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `PASS`):
  - `@sjcad/kernel`: `52` files, `289` passed
  - `@sjcad/interchange`: `18` files, `55` passed
  - `@sjcad/leather`: `13` files, `48` passed
  - `@sjcad/horology`: `14` files, `48` passed
  - `@sjcad/assembly`: `8` files, `29` passed
  - `@sjcad/cam`: `4` files, `21` passed (`+4` in `wave-8-seam-prep.test.ts`)
  - `@sjcad/app`: `16` files, `172` passed
- `npm run build` & `node scripts/check-bundle-size.mjs` (`P-18`): **PASS — `453,838 B <= 456,000 B` (`-9,580 B` vs `463,418 B` baseline, `46,162 B` headroom below immutable `500,000 B`!):**
  - `cad.worker-DS4NEYXy.js`: raw `1,059,918 B`, Brotli `q=11` **`244,174 B`**
  - `index-CJW9sDHG.js`: raw `867,580 B`, Brotli `q=11` **`186,714 B`** *(was `196,294 B`)*
  - `occt-wasm-CDrcLAa-.js`: raw `71,526 B`, Brotli `q=11` **`22,950 B`**
  - **App JS Total (strictly `3` `.js` assets):** **`453,838 B`** (`0.454 MB` / limit `500,000 B`)
  - **Kernel WASM (`occt-wasm-BOTzB_Y6.wasm`):** raw `19,268,669 B`, Brotli `q=11` **`4,620,162 B`** (`0` WASM rebuild)
  - **Combined Total:** `5,074,000 B` (`5.074 MB`)
  - **PWA Service Worker (`packages/app/dist/sw.js`):** **`2,315 B < 5,000 B`**
- `npm run test:e2e`: **PASS — `26/26` Playwright E2E tests** (`E-01`, `E-03`, `E-05`, `w7-ui.spec.ts`, `0` console/page/WebGL errors)
- WASM Handle Leak Check (`P-13`): **PASS** (`0` leaks)

### Layer 2 (Desktop Visual Regression `npm run test:handson` — 100% PASS)
- **Result:** **`54/54 PASS`** across all 11 scripts (`01-workbench-m1` through `11-w7-horology-workbench`), `0` FAIL, `0` NEW, `0` console/page/WebGL errors, `0` golden PNG modifications.
- **Exact Visual Equivalence Proof (`TIER-C-MAX`):**
  - `01-workbench-m1` (`6/6`): max diff `0.1986%` (`01-06`: `0.0000%`), exact pixel match to Wave 7 Track C `0305ce8` baseline
  - `02-sketcher-m2` (`6/6`): max diff `0.1788%`, exact match to `0305ce8`
  - `03-dressing-m3-1c1` (`4/4`): max diff `0.1788%`, exact match to `0305ce8`
  - `04-persistence-timeline` (`5/5`): max diff `0.1788%`, exact match to `0305ce8`
  - `05-construct-patterns-loft-sweep-m3-1c2` (`6/6`): max diff `0.1948%`, `webgl=OK (0)`
  - `06-sketcher-m3-4a` (`6/6`): max diff `0.1788%` (`06-01..02`: `0.0000%`), exact match to `0305ce8`
  - `07-m4-studio-params-export` (`5/5`): max diff `0.0377%`, exact match to `0305ce8`
  - `08-m34c-surface-hpgl-instanced` (`5/5`): max diff `0.0368%` (`08-01..03`: `0.0000%`), exact match to `0305ce8`
  - `09-w5-assembly-spline-extents` (`4/4`): max diff `0.0048%` (`09-01..03`: `0.0000%`), exact match to `0305ce8`
  - `10-w6-mates-sheet-metal-hlr` (`4/4`): max diff `0.0888%` (`10-01..03`: `0.0000%`), exact match to `0305ce8`
  - `11-w7-horology-workbench` (`4/4`): **`0.0000% (0 px)`** across all 4 steps, `webgl=OK (0)`

### INBOX `@hamilton` #23 Metrology Measurements (`50×36 mm` Pocket + `10×12 mm` Central Island, `Ø6 mm` Flat Endmill, `45°` Target Engagement)
| Metric | Before (`2320aba`) | After (`chore/wave-8-seam-prep`) | Brief `H4` Gate | Status |
| :--- | ---: | ---: | :--- | :---: |
| Bitmap Cleared Area (`clearedAreaFraction` & independent `measureToolpathMaxEngagementDeg`) | `36.4%` | **`95.81%`** | `>= 85%` (`> 90%` target) | **PASS** |
| Z-Map Volumetric Pocket Interior Cleared Area (`0.25 mm` pitch) | `~36.4%` | **`96.28%`** | `>= 85%` | **PASS** |
| Peak Engagement Angle (`C-06`) | `44.00°` | **`44.00°`** (`0.00°` overshoot) | `<= 47.00°` (`target + 2.0°`) | **PASS** |
| Z-Map Gouge Count (`C-05`, `0.015 mm` tol) | `0` | **`0`** (`maxGougeDepthMm = 0`) | `0` gouges | **PASS** |
| Helical Ramp Entries at Bottom Z (`-5 mm`) | `1` | **`6`** (inter-lobe rapids strictly at `clearanceZMm = 15 mm`) | Multi-lobe + safe clearance | **PASS** |

### Dual Sign-Off Status
- **`@jay` QA Verdict:** Pending independent review on `chore/wave-8-seam-prep`.
- **`@hamilton` Brief `H4` Verdict:** Pending independent review on `chore/wave-8-seam-prep`.

---

## 3. Architectural Notes & Edge Cases
- References `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md`, `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md` (§3.1, §4.1.5), and `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md` (§2.3, §2.5, §5.1).
- In `packages/app/three-browser-vite-plugin.ts`, Lever `1Q` strips `132` dead conditional `#define` lines in `WebGLProgram` (retaining all `17` live viewport `#define` lines) and Lever `1H-d` strips `30` dead GLSL `#ifdef`/`#if` blocks (`18` + `8` + `4`) while preserving `#else` fallback branches verbatim, saving `-9,580 B` (`453,838 B` total App JS, `437 B` below Hamilton's `454,275 B` target and `2,162 B` below the `456,000 B` hard gate).
- In `packages/cam/src/toolpaths/milling-25d.ts`, deduplicating candidate lobes by both Euclidean clearance disk AND `isSegmentInsideSafe(c, prev.center)` ensures disjoint bays separated by an island or narrow peninsula are never merged into a single entry disk even if their centers are within `max(prev.clearance, clr)`.
