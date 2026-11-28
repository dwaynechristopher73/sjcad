# Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`) — `TIER-C-MAX` `P-18` Reclamation, Additive Multi-Axis `CamProgram` IR Seam, INBOX `#23` Multi-Region Adaptive Clearing & `@sjcad/cam` Workspace Seam

## Context
Read these repository files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical IEEE-754 `mm`, right-handed Z-up, strict headless separation, zero weakened tolerances or `P-18` caps)*
- `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md` *(§1 Pre-Wave 8 Seam Prep exact contract & §3 `P-18 <= 456,000 B` hard gate)*
- `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md` *(§3.1 exact additive multi-axis `CamProgram` IR types & `CamValidationErrorCode` additions; §4.1.5 exact INBOX `@hamilton` #23 multi-region helical entry algorithm)*
- `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md` *(§2.3 exact `TIER-C-MAX` 7-lever table `-9,143 B` -> `454,275 B`, §2.5 DAG & lockfile audit, §5.1 Pre-Wave 8 Seam Prep Brief `H4` gate)*
- `docs/prompts/INBOX.md` *(Pending `@hamilton` #23 note)*
- `docs/prompts/waves/wave-8/WAVE-8-MANIFEST.md`
- Existing live files to modify (inspect before editing):
  - `packages/app/three-browser-vite-plugin.ts` *(currently implements `1D`, `1E`, `1G`, `1H-ALL` on `three@0.175.0`)*
  - `packages/app/package.json` *(add `"@sjcad/cam": "*"` alongside existing `@sjcad/*` deps)*
  - `packages/cam/src/library/tool-library.ts` *(lines `14–22` `CamValidationErrorCode`)*
  - `packages/cam/src/ir/cam-ir.ts` *(lines `52–179`, `396–484` `computeToolpathMetrics`)*
  - `packages/cam/src/index.ts` *(line `10` `CamAxisTier` dedup import from `./ir/cam-ir.js`)*
  - `packages/cam/src/sim/zmap-simulator.ts` *(lines `512–579` `simulateMoves`)*
  - `packages/cam/src/toolpaths/milling-25d.ts` *(lines `1454–1560` `generate2DAdaptiveToolpath`)*

### File Ownership Boundaries
- **Branch & Worktree:** `chore/wave-8-seam-prep` (off clean post-`docs/plan-wave-8` `main`, `workspace: "share"`).
- **Slice Class:** Plugin-only `UI-touching` (`0` edits to `packages/app/src/**`, mandatory Layer 2 `54/54` `01`–`11` `0.0000%` golden verification) + `kernel` IR/`#23`.
- **Context Budget:** Target `42–52%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-8-seam-prep.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/three-browser-vite-plugin.ts`
  - `packages/app/package.json`
  - `package-lock.json` *(strictly via `npm install --package-lock-only`)*
  - `packages/cam/src/library/tool-library.ts`
  - `packages/cam/src/ir/cam-ir.ts`
  - `packages/cam/src/index.ts` *(strictly replacing duplicate `CamAxisTier` declaration at line `10` with `import type { CamAxisTier } from './ir/cam-ir.js';`)*
  - `packages/cam/src/sim/zmap-simulator.ts`
  - `packages/cam/src/toolpaths/milling-25d.ts`
  - `packages/cam/tests/wave-8-seam-prep.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-8-seam-prep.md`
- **Forbidden Files (do not modify):**
  - `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/handson/**`
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/11-*/**`
  - `packages/{kernel,interchange,leather,horology,assembly}/**`
  - `packages/cam/src/toolpaths/{drop-cutter-3axis,knife-cam-adapter}.ts`, `packages/cam/tests/{smoke,m7-1-*}.test.ts`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/**`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `scripts/check-bundle-size.mjs`, `wasm/**`, `.github/**`

---

## Goal
Based on the architecture, empirical measurements, and file boundaries above, execute the mandatory Pre-Wave 8 Seam Prep PR (`chore/wave-8-seam-prep`): reclaim `-9,143 B` App JS via Hamilton's plugin-only `TIER-C-MAX` (`<= 456,000 B`, `3` `.js` assets, `54/54` Layer 2 `01`–`11` `0.0000%` golden diff, `0` app source edits), land Franklin's additive multi-axis `CamProgram` IR seam with zero `M7.1` regressions, resolve INBOX `@hamilton` #23 multi-region adaptive helical entries (`> 90%` / `>= 85%` clearance behind blocking islands, `0` gouges, `C-06 <= target + 2.0°`), and wire `"@sjcad/cam": "*"` into `packages/app/package.json` + `package-lock.json` (`0` WASM rebuild, `P-13 = 0`), passing Dual `@jay` + `@hamilton` Brief `H4` sign-off.

## Technical Specification

1. **Hamilton's `TIER-C-MAX` Plugin-Only Reclamation (`packages/app/three-browser-vite-plugin.ts`, `A4` §2.3):**
   - Implement all 7 verified levers inside `threeBrowserVitePlugin()` (`enforce: 'pre'`), guarding EVERY replacement with an exact-match build-time assertion (`assertSingleMatch`, exact count check, or `minOriginalChars`) so future Three.js upgrades fail loudly:
     - **Lever `1H-d` (`-2,849 B`):** Stub 7 dead `WebGLMaterials` refreshers (`refreshUniformsPhysical`, `refreshUniformsSprites`, `refreshUniformsPhong`, `refreshUniformsToon`, `refreshUniformsMatcap`, `refreshUniformsDistance`, `refreshFogUniforms`); strip dead `#ifdef` blocks inside `lights_physical_pars_fragment` (`USE_ANISOTROPY`, `USE_CLEARCOAT`, `USE_SHEEN`, `USE_IRIDESCENCE` [keeping `#else` branch!], `NUM_RECT_AREA_LIGHTS`), `lights_fragment_begin` (`USE_CLEARCOAT`, `USE_IRIDESCENCE`, `NUM_POINT_LIGHTS`, `NUM_SPOT_LIGHTS`, `NUM_RECT_AREA_LIGHTS`), and `lights_pars_begin` (`USE_LIGHT_PROBES` / `LIGHT_PROBES`, `NUM_POINT_LIGHTS`, `NUM_SPOT_LIGHTS`, `NUM_RECT_AREA_LIGHTS`); blank `tonemapping_pars_fragment` (verified `common` independently defines `saturate`).
     - **Lever `1I` (`-2,549 B`):** Stub 8 dead `WebGLRenderer` methods (`copyTextureToTexture`, `copyFramebufferToTexture`, `readRenderTargetPixels`, `setRenderTargetTextures`, `renderTransmissionPass`, `compile`, `compileAsync`, and canvas-only `setRenderTarget(null)` preserving `_currentRenderTarget = null`, `_currentActiveCubeFace = 0`, `_currentActiveMipmapLevel = 0`, `state.bindFramebuffer(_gl.FRAMEBUFFER, null)`, viewport/scissor sync, and `_currentMaterialId = -1`).
     - **Lever `1J` (`-689 B`):** Replace `WebGLUtils` with the exact 8-type scalar converter (`UnsignedByteType`, `ByteType`, `ShortType`, `UnsignedShortType`, `IntType`, `UnsignedIntType`, `FloatType`, `HalfFloatType`).
     - **Lever `1M` (`-1,050 B`):** In `three.core.js` (alongside existing Lever `1G`), stub `Texture`, `RenderTarget`, `DataArrayTexture`, and `LightShadow` with exact property/method contracts (`isTexture`, `matrix`, `isRenderTarget`, `textures: []`, `camera`, `bias`, `normalBias`, `radius`, `blurSamples`, `mapSize`, `map`, `mapPass`, `dispose`, `clone`).
     - **Lever `1O` (`-859 B`):** Replace `WebGLLights` with exact-contract `DirectionalLight` + `HemisphereLight` + `AmbientLight` implementation (retaining `state.version`, full `state.hash` keys, `probe[9]`, and empty `point`/`spot`/`rectArea`/shadow arrays).
     - **Lever `1N` (`-273 B` inc.):** Blank dead uniform merges on the 13 already-blanked `ShaderLib` entries (leaving `basic`, `standard`, `points`, `dashed` 100% untouched), stub `ShadowUniformsCache` and dead `WebGLState` `texImage*`/`compressedTexImage*` helpers.
     - **Lever `1Q` (`-1,192 B` inc.):** Strip 119 dead conditional `#define USE_*` lines inside `WebGLProgram`, blank dead `UniformsLib` groups (`fog`, `sprite`, `gradientmap`, and guarded texture-map groups), and stub `getToneMappingFunction` / `getShaderErrors`.
   - Verify `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets**, App JS Brotli `q=11` **`<= 456,000 B`** (target `~454,275 B`), Kernel WASM **`4,620,162 B`**, and `dist/sw.js < 5,000 B`.

2. **Additive Multi-Axis `CamProgram` IR Seam (`packages/cam/src/{library/tool-library,ir/cam-ir,sim/zmap-simulator,index}.ts`, `R11` §3.1):**
   - `packages/cam/src/library/tool-library.ts`: Append `'UNSUPPORTED_DIALECT_FEATURE' | 'KINEMATICS_LIMIT_EXCEEDED' | 'TRIDEXEL_MEMORY_LIMIT_EXCEEDED' | 'POST_BACKPLOT_MISMATCH'` to `CamValidationErrorCode`.
   - `packages/cam/src/ir/cam-ir.ts`:
     - Export `CamAxisTier = '2.5-axis' | '3-axis' | '4-axis-indexed' | '5-axis-simultaneous'`, `CamMachineRotaryTopology`, `CamRotaryAxisName`, `CamMachineKinematicsConfig`, and `CamRotaryAnglesDeg`.
     - Add optional `readonly kinematics?: CamMachineKinematicsConfig | undefined;` to `CamSetupSpec`.
     - Add `'4-axis-indexed' | '3plus2-positional' | '5-axis-swarf' | '5-axis-surface'` to `CamStrategyKind`.
     - Widen `CamOperationResult.axisTier` to `CamAxisTier` and add optional `readonly maxAxisStepDeg?: number | undefined;`.
     - Add `ToolpathMove` variants `'workplane'` (`mode`, `originMm`, `xAxis`, `yAxis`, `zAxis`, optional `eulerZYZDeg`, `eulerXYZDeg`, `rotaryDeg`), `'rtcp'` (`enabled`, optional `lengthOffsetRegister`), and `'feed-mode'` (`mode: 'units-per-min' | 'inverse-time'`).
     - Add optional `toolAxis?: Vec3`, `aDeg?: number`, `bDeg?: number` to `'rapid'` and `'linear'` (preserving existing `cAxisDeg?: number`!) plus optional `inverseTimeFeedPerMin?: number` on `'linear'`.
     - Extend exhaustive `switch (move.kind)` in `computeToolpathMetrics()` (`cam-ir.ts`) and `ZMapSimulator.simulateMoves()` (`zmap-simulator.ts`) to cleanly handle `'workplane' | 'rtcp' | 'feed-mode'`.
   - `packages/cam/src/index.ts`: Replace duplicate `export type CamAxisTier = ...` at line `10` with `import type { CamAxisTier } from './ir/cam-ir.js';` (`export * from './ir/cam-ir.js';` keeps `CamAxisTier` exported publicly without `TS2308`).

3. **INBOX `@hamilton` #23 Multi-Region Adaptive Helical Entries (`packages/cam/src/toolpaths/milling-25d.ts`, `R11` §4.1.5):**
   - In `generate2DAdaptiveToolpath()`:
     - Walk `ringsLevels` from deepest (`ringsLevels.length - 1`) upward to level `1`: collect up to `16` disjoint positive-area (`signedPolygonArea > 0`) ring centroids `c` whose clearance to `safeBoundary.paths` is `>= 0.25 mm` and that are not already within an earlier deeper lobe's clearance disk; order candidates by descending clearance.
     - For each depth level `z`, loop over candidate lobes: skip any lobe whose entry center/disk is already cleared in `bm`; otherwise rapid safely to `clearanceZMm -> [c[0] + lobeHelixR, c[1], retractZMm]`, execute `emitHelicalRampMoves` -> Law-of-Cosines concave spiral -> wavefront peel seeded at `c`, and finish the Z level with Phase 3c perimeter cleanup.
     - Keep every entry strictly inside `safeBoundary.paths` and every inter-lobe transition at `clearanceZMm` so `C-06 <= target + 2.0°` and `0` Z-Map gouges (`C-05`) hold unconditionally.

4. **Acyclic Workspace Seam & Seam Prep Tests (`packages/app/package.json`, `package-lock.json`, `packages/cam/tests/wave-8-seam-prep.test.ts`):**
   - Add `"@sjcad/cam": "*"` in alphabetical order under `"dependencies"` in `packages/app/package.json`, then run `npm install --package-lock-only`.
   - Create `packages/cam/tests/wave-8-seam-prep.test.ts` verifying:
     1. Backward compatibility of `computeToolpathMetrics()`, `assembleCamProgram()`, and `ZMapSimulator.simulateMoves()` with new `'workplane'`, `'rtcp'`, `'feed-mode'`, and multi-axis `'rapid'`/`'linear'` moves.
     2. All 4 new `CamValidationErrorCode` values instantiate cleanly.
     3. INBOX `#23` blocking-island `50×36 mm` pocket + `10×12 mm` central island clears **`> 90%`** (asserting `>= 85%`) on Z-Map with **`0` gouges**, **`C-06 <= target + 2.0°`**, and safe `clearanceZMm` inter-lobe rapids.

## Non-Goals
- Do not modify any file under `packages/app/src/**` (this PR is strictly plugin-only on `@sjcad/app`).
- Do not implement `M7.2` 5-axis kinematics/Tri-Dexel, `M7.3` post-processors, or `W8-UI` panel/overlay code.
- Do not touch `scripts/check-bundle-size.mjs`, `wasm/**`, or any golden PNG under `docs/handson/goldens/01-*`..`11-*`.

## Verification Protocol & Dual Build-Gate Sign-Off
Run full verification, bundle check, and desktop Layer 2 regression:
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-pre-wave-8-seam-prep.md` (`SESSION-REPORT-TEMPLATE.md`) recording exact `check-bundle-size` byte counts (`index`, `cad.worker`, `occt-wasm`, `sw.js`), `54/54` Layer 2 `01`–`11` `0.0000%` golden diff proof, and INBOX `#23` before/after clearance `%`, peak engagement angle, and Z-Map gouge count.

**Mandatory Dual Merge Gate (ADR `018` §4):** PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (allowlist audit, `npm run verify` green, `boundaries.test.ts` `5/5`, `P-18 <= 456,000 B` across `3` `.js` assets, `54/54` Layer 2 `01`–`11` `0.0000%` diff, CI `coverage < 7m30s` & `verify < 20m`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`A4` §5.1: `TIER-C-MAX` exact assertions + `0.0000%` visual equivalence, `#23 >= 85%` clearance with `0` gouges & `C-06 <= target + 2.0°`, IR backward compatibility, acyclic DAG & clean `npm ci` lockfile).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, `E-01`/`E-05` PASS, `boundaries.test.ts` `5/5`); `node scripts/check-bundle-size.mjs` reports strictly `3` `.js` assets totaling `<= 456,000 B` App JS Brotli `q=11` (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`); `npm run test:handson` passes **`54/54 PASS` on `01`–`11` at `0.0000%` golden diff**; and `wave-8-seam-prep.test.ts` proves `#23` blocking-island clearance `>= 85%` (`> 90%` target) with `0` Z-Map gouges and `C-06 <= target + 2.0°`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` touches exclusively the Seam Prep Owned Allowlist (`0` edits under `packages/app/src/**`, `0` edits to `docs/handson/goldens/**`), `packages/cam/src/index.ts` compiles cleanly with zero `TS2308` duplicate-export warnings, and `package-lock.json` is cleanly synced via `npm install --package-lock-only`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Every `TIER-C-MAX` transform in `three-browser-vite-plugin.ts` throws an explicit build error if its target Three.js pattern count mismatches; `ZMapSimulator.simulateMoves()` and `computeToolpathMetrics()` safely handle `'workplane'`/`'rtcp'`/`'feed-mode'` moves without mutating position or throwing; and a pocket too narrow for the cutter still throws `CamValidationError('EMPTY_OFFSET_COLLAPSE')` with `P-13 = 0`.
