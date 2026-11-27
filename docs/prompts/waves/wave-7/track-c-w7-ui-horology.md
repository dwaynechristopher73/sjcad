# Wave 7 — Track C (`W7-UI-HOROLOGY`): Interactive Horology Workbench Panel (`M6.1`/`M6.2`), ADR `016` §4 Mixed-Scale Viewport Clamp & Layer 2 Script `11`

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical `mm`, `horology` profile `1e-4 / 1e-6 mm`, off-thread Web Worker, strict headless separation)*
- `docs/research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md` *(§4.1–§4.5 exact `W7-UI` RPC contracts, 3-tab hidden-by-default `HorologyPanel`, pure `resolveHorologyViewportLinearDeflection` clamp, live `styles.css` `.ribbon-group-horology-overflow` placement at `left: 1120px; top: 184px; height: 60px;`, and 4-step Script `11` plan)*
- `docs/analysis/A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md` *(§2.2 exact measured `+15,526 B` interactive `@sjcad/horology` worker cost & **explicit ban on `buildMg2GearReducerAssembly`/`buildHg2JewelArborSubassembly` saving `+9,824 B`!**, §2.4 locked **`P-18 <= 464,000 B` hard post-Wave 7 App JS cap** preserving `>= 36.0 KB` direct M7 CAM reserve)*
- `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/013-test-strength-gates.md` *(§6 Layer 2 `Q-05`: `0` `window.__*` hooks, blank-draw `PROVED_FAIL`, primary-model full-size PNG inspection)*, `docs/decisions/016-m6-horology-and-wave-6-architecture.md` *(§4 mixed-scale clamp)*, `docs/decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md`, & `docs/prompts/waves/wave-7/WAVE-7-MANIFEST.md`
- Verified already-merged `main` APIs (post `chore/wave-7-seam-prep`, which added `"@sjcad/horology": "*"` to `packages/app/package.json`, added optional `DocumentSessionOptions.tessellationResolver` to `@sjcad/kernel`, and reclaimed App JS to `<= 439,500 B`):
  - **Worker-Only Interactive `M6.1` + `M6.2` (`@sjcad/horology` strictly inside `packages/app/src/worker/cad.worker.ts`):** `buildWatchGear3D`, `buildInvoluteGear3D`, `analyzeWatchGearPairDepthing`, `verifyWatchGearPairMeshCycle`, `buildMainspringBarrel`, `buildWatchArbor`, `buildWatchPlateOrBridge`, `analyzeVda4955SubThresholdFeatures`, `evaluateJewelBearingFit`, `buildFrictionJewelSolid`, `evaluateIso286Fit`, `evaluateBearingHousingHoleLimits`, `getMicroScrewEnvelope`, `buildWatchMicroScrewSolid`, `validateSteadyPinPattern`, `toPlateScrewHoleSpec`, `analyze3DToleranceStack`. *(NEVER import `buildMg2GearReducerAssembly` or `buildHg2JewelArborSubassembly`!)*
  - **Existing App Seams:** `packages/app/src/ui/panel-helpers.ts` (`createDrawerHeader`, `createSelectField`, `createNumberField`, `createTabStrip`, `formatByteCount`), `packages/app/src/ui/ribbon.ts`, `packages/app/src/styles.css` (`lines 3383-3393`), `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/main.ts`, `packages/app/tests/m4-studio-and-heatmap.test.ts` *(6-package Single-Side Worker Guard)*, and `packages/app/handson/scripts/10-w6-mates-sheet-metal-hlr.handson.ts`.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-7-track-c` (`workspace: "share"` or `../sjcad-wave-7-track-c`).
- **Slice Class:** **`UI-touching`** (sole owner of `packages/app/**` and `docs/handson/**` in Wave 7; mandatory ADR `009`/`013` Layer 2 hands-on visual QA).
- **Context Budget:** Target `55–63%` context; hard stop & clean WIP handoff at `70%` (`W7-UI-a`/`W7-UI-b` checkpoint valve below).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/app/src/ui/horology-panel.ts` *(new)*
  - `packages/app/src/worker/horology-deflection.ts` *(new, optional pure clamp helper)*
  - `packages/app/src/ui/ribbon.ts`
  - `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - `packages/app/src/main.ts`
  - `packages/app/src/styles.css`
  - `packages/app/tests/w7-ui.test.ts` *(new; never weaken `m4-studio-and-heatmap.test.ts`!)*
  - `packages/app/e2e/w7-ui.spec.ts` *(new)*
  - `packages/app/handson/scripts/11-w7-horology-workbench.handson.ts` *(new)*
  - `docs/handson/scripts/11-w7-horology-workbench.md` *(new)*
  - `docs/handson/goldens/11-w7-horology-workbench/**` *(new)*
  - `docs/handson/reports/<YYYY-MM-DD>-wave-7-track-c-<commit>.md`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-c.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/B — do not modify):**
  - `packages/app/src/ui/{assembly-panel,machinery-panel}.ts`, `packages/app/src/viewport/**`
  - `packages/app/{package.json,tsconfig*.json,vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,three-browser-vite-plugin.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`
  - `docs/handson/goldens/01-*/**` through `docs/handson/goldens/10-*/**` *(all 50 locked desktop baselines MUST remain 100% byte-identical!)*
  - `packages/{kernel,assembly,interchange,leather,horology,cam}/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `wasm/**`, root `package.json`, `package-lock.json`, `scripts/check-bundle-size.mjs`, `eslint.config.mjs`, `.github/**`

### Architectural Guards (Non-Negotiable)
1. **`P-18 <= 464,000 B` Hard Post-Wave-7 App JS Cap (Monolith Ban):** Seam Prep resets App JS to `<= 439,500 B` across strictly `3` `.js` assets. Track C MUST stay **`<= 464,000 B`** (`>= 36.0 KB` direct reserve for Milestone 7 CAM UI). **Never import `buildMg2GearReducerAssembly` or `buildHg2JewelArborSubassembly` in `cad.worker.ts`** (`+9,824 B` waste from `cax-if-postprocessor`/`step-roundtrip`/`fasteners`!); compose the `HG-2` pair & `H-07` handoff directly from lean `M6.1` + `M6.2` + already-imported `@sjcad/interchange` primitives (`exportAssemblyToXcafStep`, `createManufacturingSetupSheet`, `renderSetupSheetMarkdown`, `serializeSetupSheetJson`).
2. **6-Package Single-Side Worker Guard:** Zero runtime imports from `@sjcad/{leather,interchange,assembly,horology,cam}` or `@sjcad/kernel` root barrel outside `packages/app/src/worker/cad.worker.ts`. `horology-panel.ts` uses `import type` only and reuses `panel-helpers.ts` (`<= 4.0 KB` Brotli UI delta).
3. **`01`–`10` Golden Byte-Identity (`0.0000%` Drift):** Leave `assembly-panel.ts` and `machinery-panel.ts` 100% untouched. Place `open-horology-panel-btn` in **`.ribbon-group-horology-overflow { position: absolute; left: 1120px; top: 184px; height: 60px; border-right: none; padding-right: 0; }`** inside `ribbon-panel-inspect` (`28 px` below `machinery-overflow` `96..156 px`, preserving `01`–`09` horizontal scroll and `10-01`..`10-04` vertical scroll at `0.0000%` diff!).

---

## Goal
Based on the architecture, bundle caps, and ownership boundaries above, deliver `W7-UI-HOROLOGY` inside `@sjcad/app` consuming exclusively already-merged `main` `M6.1` + `M6.2` APIs off-thread in `cad.worker.ts`: ship the compact hidden-by-default 3-tab `HorologyPanel` (`Gears & Blanks`, `Jewels & Fits`, `HG-2 Pair & H-07 Handoff`), implement the ADR `016` §4 mixed-scale `horology` viewport deflection clamp, and pass **`P-18 <= 464,000 B`**, `P-17 = 0`, `P-13 = 0`, `E-01`/`E-05`, and full Layer 2 `01`–`11` **`54/54 PASS`** (`01`–`10` goldens byte-identical) with dual `@jay` + `@hamilton` certification.

## Technical Specification

1. **ADR `016` §4 Mixed-Scale `horology` Viewport Deflection Clamp (`packages/app/src/worker/horology-deflection.ts` & `cad.worker.ts`):**
   - Implement pure, unit-tested `resolveHorologyViewportLinearDeflection(bbox, precisionProfile, baseLinearDeflectionMm)` (`R10` §4.3): return `Math.min(baseLinearDeflectionMm, 5e-4)` when `bboxDiagMm <= 100 mm`, and `Math.max(5e-4, bboxDiagMm * 1e-4)` strictly when `precisionProfile === 'horology'` and `bboxDiagMm > 100 mm`.
   - Wire `resolveHorologyViewportLinearDeflection` inside `cad.worker.ts` in **both** places with `0` edits to `packages/kernel/**`: (a) via Seam Prep's optional `DocumentSessionOptions.tessellationResolver` callback when instantiating `DocumentSession` (protecting document bodies such as a macro `R = 50 mm` sphere in `horology` profile), and (b) directly on worker-built horology previews (`BUILD_HOROLOGY_PART`, `BUILD_HG2_PAIR`) — never modifying B-Rep geometry, `K-09` kernel tessellation defaults, or `X-10` STL/3MF exports.

2. **Additive Worker Protocol & Lean Off-Thread `M6.1`/`M6.2` Handlers (`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`):**
   - Add typed RPCs (`R10` §4.2): `BUILD_HOROLOGY_PART` -> `HOROLOGY_PART_BUILT`, `CLEAR_HOROLOGY_PREVIEW` -> `HOROLOGY_PREVIEW_CLEARED`, `EXPORT_HOROLOGY_STEP` -> `HOROLOGY_STEP_EXPORTED`, `EVALUATE_HOROLOGY_FITS` -> `HOROLOGY_FITS_EVALUATED`, `BUILD_HG2_PAIR` -> `HG2_PAIR_BUILT`, `RUN_HG2_MESH_CYCLE` -> `HG2_MESH_CYCLE_RESULT`, `EXPORT_HG2_HANDOFF` -> `HG2_HANDOFF_EXPORTED`.
   - Maintain one `activeHorologyPreview` handle slot cleanly disposed on rebuild, clear, document reset, and `DISPOSE` (`P-13 = 0`).
   - Compose `BUILD_HG2_PAIR` & `EXPORT_HG2_HANDOFF` directly from `buildWatchGear3D` (`m = 0.05 mm` `60T` spoked wheel + `10T` pinion), `buildWatchArbor`, `buildFrictionJewelSolid`, `buildWatchPlateOrBridge`, `verifyWatchGearPairMeshCycle` (`12` steps direct `Common(fuzzy=0)`), `analyzeVda4955SubThresholdFeatures`, `exportAssemblyToXcafStep`, and `createManufacturingSetupSheet` (`0` G-code tokens, `H-07` `DECLARED-GAP` notice) — **zero monolith imports**.

3. **Hidden-by-Default 3-Tab `HorologyPanel` (`packages/app/src/ui/horology-panel.ts`, `ribbon.ts`, `main.ts`, `styles.css`):**
   - Wire `open-horology-panel-btn` in `.ribbon-group-horology-overflow` (`left: 1120px; top: 184px; height: 60px;`) inside `ribbon-panel-inspect`.
   - Reuse `panel-helpers.ts` for drawer (`testId: 'horology-panel'`, `hidden = true` at boot) with 3 tabs:
     - **`Gears & Blanks (M6.1)` (`horo-tab-gears`):** Generator select (`Watch Wheel/Pinion`, `Involute Spur/Helical/Internal`, `Mainspring Barrel`, `Stepped Arbor`, `Mainplate Blank`), `epicycloid`/`ogival` mode, module (`0.05–2.0 mm`), teeth/mating teeth, thickness, spokes toggle; explicit amber badge **`Classical Reference — normativelyVerified: false (OWNER-INPUTS §4)`** when `normativelyVerified === false`; live 3D Transferable preview; **`H-06` VDA 4955 `< 0.020 mm`** edge/face count readout; AP242 STEP export.
     - **`Jewels & Fits (M6.2)` (`horo-tab-jewels`):** Friction-jewel OD/bore/pivot inputs (`0.010 mm` `reference-default` badge), radial sideshake & axial endshake `H-04` Worst-Case/RSS/`Cp`/`Cpk`; ISO 286 fit (`H7/g6`, `H7/f7`, `H7/p6` + `JS7`/`K7`/`M7` bearing housing); micro-fasteners (`S0.3`–`S2.0` / `M0.6`–`M2.0`, `reference-default` badge); 180° asymmetric steady-pin validator (w/ symmetric-fault toggle) + optional 3D jewel/screw preview.
     - **`HG-2 Pair & H-07 Handoff` (`horo-tab-hg2`):** One-click `Build HG-2 Pair (60T × 10T, m = 0.05 mm)` rendering instanced wheel/pinion/arbors/ruby jewels/plates; `Run 12-Step Mesh Check` (`0` overlap mm³ readout); `H-06` VDA 4955 count (`> 0`); `Export HG-2 AP242 + H-07 Handoff` emitting AP242 XCAF STEP + `H-07` `DECLARED-GAP` setup sheet with `data-forbidden-tokens="0"` badge.

4. **Automated Unit, E2E & ADR `013` Layer 2 Visual Verification (`Q-05`, `E-05`, `P-18`):**
   - **Unit (`packages/app/tests/w7-ui.test.ts`):** Pure-Node tests for `resolveHorologyViewportLinearDeflection` (`4.3 mm` gear -> `5e-4 mm`, `51.9 mm` plate -> `5e-4 mm`, `173.2 mm` macro sphere -> `0.01732 mm`, non-horology passthrough), badge/formatting helpers, invalid-input errors, and confirming `m4-studio-and-heatmap.test.ts` 6-package guard passes with `0` violations.
   - **Playwright E2E (`packages/app/e2e/w7-ui.spec.ts`):** Verify `M6.1` `m = 0.05 mm` 60T wheel + `Classical Reference` badge + `H-06 > 0` + STEP export, `M6.2` jewel/ISO 286/steady-pin evaluation, and `HG-2` pair + 12-step `0` overlap + `H-07` `0`-G-code handoff (`E-05` `0` console/page/WebGL errors).
   - **ADR `013` Layer 2 Script (`11-w7-horology-workbench`):** Author `docs/handson/scripts/11-w7-horology-workbench.md` & `packages/app/handson/scripts/11-w7-horology-workbench.handson.ts` (`4` real pointer/keyboard steps per `R10` §4.5: `11-01` watch wheel + `H-06`, `11-02` jewels/ISO 286/steady pins, `11-03` `HG-2` pair + 12-step mesh check, `11-04` AP242 + `H-07` handoff; `0` `window.__*` hooks). Run `--prove-failure --script=11` (`4/4 PROVED_FAIL`), inspect all `4/4` full-size PNGs on the primary model, commit approved goldens under `docs/handson/goldens/11-w7-horology-workbench/`, pass full `01`–`11` regression (**`54/54 PASS`**, `01`–`10` `0.0000%` byte-identical!), and commit `docs/handson/reports/<YYYY-MM-DD>-wave-7-track-c-<commit>.md`.

## Non-Goals
- Do not import Track A (`M6.3` kinematics/escapements/`HG-3`) or Track B (`@sjcad/cam`), and never import `buildMg2GearReducerAssembly` or `buildHg2JewelArborSubassembly`.
- Do not edit `assembly-panel.ts`, `machinery-panel.ts`, `packages/app/src/viewport/**`, `three-browser-vite-plugin.ts`, `packages/app/package.json`, or `docs/handson/goldens/01-*`..`10-*`.
- Do not weaken `P-18` limits or emit G-code turning tokens (`H-07` stays `DECLARED-GAP`).

## Verification Protocol, 70% Checkpoint Valve & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson:prove-failure -- --script=11
npm run test:handson
git diff --name-only main..HEAD
```
- **70% Hard Handoff Ceiling (`W7-UI-a`/`W7-UI-b` Valve):** If approaching `~65–70%` context, land and verify `W7-UI-a` (`horology-deflection.ts` + Worker RPCs + `HorologyPanel` Tabs 1–2 + `w7-ui.test.ts` + `npm run verify` green on `feat/wave-7-track-c`), write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-7-track-c.md` (`STATUS: CHECKPOINTED (W7-UI-a)`), and exit cleanly for a fresh `W7-UI-b` turn (Tab 3 `HG-2`/`H-07` + `w7-ui.spec.ts` + Script `11` visual approval).

**Mandatory Dual Merge Gate (ADR `017` §4):** Track C PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, file allowlist, `npm run verify`, `P-18 <= 464,000 B` across strictly `3` `.js` assets, `54/54` Layer 2 `01`–`11` with `01`–`10` `0.0000%` diff, CI `< 7m30s` `coverage`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Pillar 3 Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (exact `5e-4 mm` vs `> 100 mm` clamp parity, UI-to-kernel-to-export 1:1 fidelity on `H-04`/`H-05`/`H-06`/AP242 STEP/`H-07` `0`-G-code handoff, monolith-free `<= 464,000 B` bundle).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/warnings/skipped, `E-01`/`E-03`/`E-05` PASS); `node scripts/check-bundle-size.mjs` reports strictly `3` `.js` assets and App JS Brotli `q=11 <= 464,000 B` (`>= 36.0 KB` M7 reserve); `HorologyPanel` (all 3 tabs), ADR `016` §4 deflection clamp, `w7-ui.test.ts`, and `w7-ui.spec.ts` pass with `P-17 = 0` and `P-13 = 0`, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `m4-studio-and-heatmap.test.ts` enforces `0` runtime imports from all 6 headless packages outside `cad.worker.ts`; `cad.worker.ts` has `0` references to `buildMg2GearReducerAssembly`/`buildHg2JewelArborSubassembly`; Layer 2 `npm run test:handson` passes **`54/54`** across `01`–`11` (`4/4` `11-*` blank-draw `PROVED_FAIL`, primary-model full-size inspection report committed, `01`–`10` goldens `0.0000%` byte-identical); and `git diff --name-only main..HEAD` touches exclusively Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Classical-reference gears show the `Classical Reference — normativelyVerified: false` amber badge, jewel/screw defaults show `reference-default`, symmetric 2-pin bridge patterns trigger the foolproofing failure diagnostic, `H-07` setup sheet explicitly reports `0` forbidden G-code tokens, and invalid module/teeth/pivot inputs surface structured non-crashing UI errors with `P-13 = 0`.
