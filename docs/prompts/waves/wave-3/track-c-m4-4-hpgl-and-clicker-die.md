# Wave 3 — Track C (`M4.4`): HPGL/PLT Plotter Exporter, Drag/Tangential Knife Kinematics & Clicker-Die Validation

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, strict headless kernel separation)
- `docs/architecture/OWNER-INPUTS.md` (§2 L36 clicker presses: `20-ton` + `Herman Schwabe 40-ton`, bed sizes & die maker `TODO-OWNER`; §5.1 `LG-1`..`LG-5` leather golden parts; §7 `OR-02`, `OR-11`) & `docs/architecture/REFERENCE-SPECS.md` (§4.2 & §8 Zero-Fabrication rule on die-maker tonnage factor and press bed dimensions)
- `docs/decisions/008-manufacturing-and-cam.md` (§1 Tier-1 HPGL/PLT `40 plu/mm`, drag-knife swivel kinematics, tangential-knife rules)
- `docs/research/R4-manufacturing-and-cam.md` (§3.2 Tier-1 Exporter Options & §4.2 Knife & Pen Plotters / HPGL & Kinematics)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `X-14` `BEAT`, `C-10` `BEAT`, `K-08`, `OR-02`, `OR-11`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`
- Verified codebase seams:
  - `packages/interchange/src/2d/export-2d-ir.ts` (`OperationLayer`, `LAYER_CUT_PRIORITY`, `Curve2D`, `Contour2D`, `Layer2D` with `hpglPenOverride`, `Export2DDocument`, `ExportDiagnosticCode`, `Export2DResult`, `discretizeContour`, `sortContoursInnerBeforeOuter`, `normalizeZero`, `computeContourLength`, `computeDocumentBounds`, `isContourClosed`)
  - `packages/interchange/src/2d/clicker-die.ts` (`ClickerPressSpec`, `DEFAULT_CLICKER_PRESSES`, `ClickerDieOptions`, `ClickerDieReport`, `exportClickerDie`) & `packages/interchange/tests/2d/clicker-die-and-tiling.test.ts`
  - `packages/interchange/src/2d/svg-exporter.ts`, `packages/interchange/src/2d/dxf-exporter.ts`, `packages/interchange/src/2d/tiled-export.ts`
  - `packages/leather/src/patterns/index.ts` (`buildBeltPattern`, `buildWalletPatterns`, `buildWatchStrapPatterns`, `buildGussetPattern`, `leatherPatternToExport2DDocument`) & `packages/leather/package.json` (`@sjcad/leather` depends on `@sjcad/interchange`)

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-3-track-c` (inside Swarm `workspace: "share"` or `../sjcad-wave-3-track-c`).
- **Slice Class:** `kernel-only` (`Layer 2: N/A (kernel-only slice)` — zero `packages/app/**` or `docs/handson/**` edits).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/interchange/src/2d/knife-kinematics.ts` *(new file)*
  - `packages/interchange/src/2d/hpgl-exporter.ts` *(new file)*
  - `packages/interchange/src/2d/clicker-die.ts` *(additive optional press-envelope & multi-die batch validation only)*
  - `packages/interchange/src/2d/export-2d-ir.ts` *(additive `'DRAG_KNIFE_TIGHT_RADIUS'` on `ExportDiagnosticCode` and `'application/vnd.hp-hpgl'` on `Export2DResult['mimeType']` only)*
  - `packages/interchange/tests/2d/hpgl-exporter.test.ts` *(new file)*
  - `packages/interchange/tests/2d/knife-kinematics.test.ts` *(new file)*
  - `packages/interchange/tests/2d/lg-interchange-validation.test.ts` *(new file — pure `Export2DDocument` `LG-1`..`LG-5` tests; zero `@sjcad/leather` imports)*
  - `packages/leather/tests/interchange/lg-e2e-interchange.test.ts` *(new file — live `@sjcad/leather` builder -> SVG/DXF/HPGL/Clicker-Die integration tests)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-c.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 3 tracks — do not modify):**
  - `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/package.json` *(Coordinator wires root/subpath barrel re-exports in `chore/wave-3-close`; track tests import new modules directly via relative `.js` paths)*
  - `packages/leather/src/**`, `packages/leather/package.json`
  - `packages/kernel/**`, `packages/interchange/src/3d/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`, `docs/handson/**`
- **Cyclic Dependency Guard (Why This Split Matters):** `@sjcad/leather` already depends on `@sjcad/interchange` in `packages/leather/package.json`. Importing `@sjcad/leather` anywhere inside `packages/interchange/**` (`src/` or `tests/`) introduces a workspace cycle. Keep `packages/interchange/**` 100% free of `@sjcad/leather` imports; place pure `Export2DDocument` `LG-1`..`LG-5` checks in `packages/interchange/tests/2d/lg-interchange-validation.test.ts` and live `@sjcad/leather` builder -> interchange round-trips in `packages/leather/tests/interchange/lg-e2e-interchange.test.ts`.

---

## Goal
Based on the architecture and ownership boundaries above, complete `M4.4` (Laser & Knife/Pen Plotter Production Handoff) by implementing headless drag-knife and tangential-knife kinematics (`knife-kinematics.ts`), the exact `40 plu/mm` HPGL/PLT exporter and back-plotter (`hpgl-exporter.ts`), additive clicker-die bed-envelope and multi-die batch press-tonnage validation (`clicker-die.ts`), and full `X-14`, `C-10`, `OR-02`/`OR-11`, and `LG-1`..`LG-5` test verification with zero new npm dependencies and zero cyclic or DOM/Three.js boundary violations.

## Technical Specification

1. **Additive IR Extensions (`packages/interchange/src/2d/export-2d-ir.ts`):**
   - Add `'DRAG_KNIFE_TIGHT_RADIUS'` to `ExportDiagnosticCode` (R4 §3.2 & §4.2.2) and `'application/vnd.hp-hpgl'` to `Export2DResult['mimeType']`.
   - Keep every existing exported type, constant, and helper signature unchanged so existing SVG, DXF, and tiling callers remain untouched.

2. **Drag-Knife & Tangential/Oscillating Knife Kinematics (`packages/interchange/src/2d/knife-kinematics.ts` — `X-14`, `C-10`):**
   - Define typed options matching R4 §3.2:
     - `DragKnifeOptions`: `mode: 'drag'`, `bladeOffsetMm > 0`, `cornerOvercutMm?: number` (default `0.15`), `swivelAngleThresholdDeg?: number` (default `10`), `swivelMaxStepDeg?: number` (default `5`), `loopOverlapMm?: number` (default `0.5`).
     - `TangentialKnifeOptions`: `mode: 'tangential'`, `liftAngleThresholdDeg?: number` (default `20`), `cornerOvercutMm?: number` (default `0.2`).
     - `KnifeCompensationOptions = DragKnifeOptions | TangentialKnifeOptions`.
   - Reject invalid numeric inputs (`bladeOffsetMm <= 0`, negative overcut/overlap, non-finite values, or invalid angle thresholds) with a `RangeError`.
   - **Drag-Knife Trailing Swivel Compensation (R4 §4.2.2):**
     - Implement exact spindle trajectory `C(s) = p(s) + r_b * t_hat(s)` over analytic `Contour2D` segments (`line`, `arc`, `circle`, and chord-bounded discretized `cubic-bezier`/`bspline`/`polyline` segments).
     - **Straight segments (`p_0 -> p_1`):** advance spindle to `C_end = p_1 + (r_b + delta_over) * t_hat_1` (when `delta_over > 0`, retract cleanly to `p_1 + r_b * t_hat_1` before swiveling so the blade tip stays anchored at `p_1`).
     - **Sharp corner swivel:** compute signed deflection `dtheta = atan2(t_hat_1 x t_hat_2, t_hat_1 . t_hat_2)`. Whenever `|dtheta| > swivelAngleThresholdDeg`, emit a circular swivel arc of radius `r_b` centered at corner vertex `p_1` from `C_in = p_1 + r_b * t_hat_1` to `C_out = p_1 + r_b * t_hat_2`, sampled at `<= 5 deg/step` (`||C(theta) - p_1|| === r_b` at every sample).
     - **Exact circular arc compensation:** for any circular tip arc of radius `R` centered at `O`, compute `R_spindle = Math.hypot(R, r_b)` (`sqrt(R^2 + r_b^2)`) and lead phase `alpha_lead = Math.atan2(r_b, R)` along the travel direction. Emit a `warning` diagnostic with `code: 'DRAG_KNIFE_TIGHT_RADIUS'` and `contourId` whenever `R < 1.5 * r_b`.
     - **Closed-loop entry/exit:** pre-orient the blade along initial tangent `t_hat_0` on approach and extend past the start vertex by `loopOverlapMm` so closed contours sever cleanly without an uncut tab.
   - **Forward Trailing-Tip Physics Simulator (`simulateDragKnifeTip`):**
     - Implement a deterministic forward kinematics simulator integrating trailing blade tip `T` along the compensated spindle path `C(s)` under the kinematic constraint `||C(s) - T(s)|| = r_b` and `dT/ds` directed from `T` toward `C`.
     - Return simulated tip waypoints plus `maxCornerErrorMm` and `maxPathErrorMm` against the target `Contour2D`, verifying `<= 0.05 mm` corner reconstruction error on 90°, acute, obtuse, and circular-arc test contours (`X-14`, `C-10`).
   - **Tangential / Oscillating Knife Kinematics (R4 §4.2.3):**
     - Operate with zero trailing offset (`r_b = 0`) and emit explicit motion steps carrying `xMm`, `yMm`, `penDown` / `zAction` (`'plunge' | 'cut' | 'lift' | 'rotate'`), and continuously unwrapped C-axis angle `cAxisDeg` / `cAxisRad = atan2(t_y, t_x)` (zero `±180°` wrap discontinuities along smooth arcs/curves).
     - At any corner with `|dtheta| > liftAngleThresholdDeg` (default `20°`), emit overcut by `cornerOvercutMm`, lift, rotate C-axis to outgoing tangent `theta_2`, and plunge at vertex `p_1` before continuing.

3. **HPGL / PLT Exporter & Back-Plotter (`packages/interchange/src/2d/hpgl-exporter.ts` — `X-14`, `K-08`):**
   - Implement `exportToHpgl(doc: Export2DDocument, options?: HpglExportOptions): Export2DResult` returning `mimeType: 'application/vnd.hp-hpgl'`.
   - **Resolution & Quantization (R4 §4.2.1):**
     - Default `unitsPerMm = 40` (`1016 plu/in`, `1 plu = 0.025 mm`).
     - Quantize coordinates deterministically to signed integers via `Math.round((coordMm - originMm) * unitsPerMm)` with `normalizeZero` (maximum quantization error `<= 0.0125 mm`, right-handed `+X` right / `+Y` up, no Y-flip).
   - **Grammar & Tool-Slot Mapping:**
     - Emit canonical HPGL/PLT command stream: `IN;`, `PA;`, per-tool channel setup `SP<n>;` plus optional `VS<v>;` and `FS<f>;`, rapid positioning `PU<x>,<y>;`, cutting strokes `PD<x1>,<y1>,<x2>,<y2>,...;`, and clean park trailer `PU;SP0;` (LF line endings, byte-identical across repeated runs for `K-08`).
     - Default leather plotter tool-slot mapping: `pen -> SP1`, `crease -> SP2`, `stitch -> SP3`, `knife` & `cut -> SP4` (and deterministic fallback slots for `engrave`/`score`; exclude `construction` unless explicitly requested). Honor `Layer2D.hpglPenOverride` (validating pen slots `1..8`) and caller `toolSlotMap`.
   - **Ordering & Kinematics Integration:**
     - Sort layers by `LAYER_CUT_PRIORITY` and contours inner-holes-before-outer via `sortContoursInnerBeforeOuter` when `orderInnerBeforeOuter !== false`.
     - When `options.knifeCompensation` is set, apply drag-knife or tangential-knife compensation to cutting layers (`cut`/`knife`) before PLU quantization and propagate all kinematics diagnostics (including `DRAG_KNIFE_TIGHT_RADIUS`) into `Export2DResult.diagnostics`.
   - **HPGL Parser / Back-Plotter (`parseHpgl`):**
     - Parse `IN`, `PA`, `SP`, `VS`, `FS`, `PU`, and `PD` statements back into typed pen-grouped polylines in canonical `mm` (dividing by `unitsPerMm`) plus header/trailer validity flags (`hasInit`, `hasAbsoluteMode`, `endsWithPenPark`, `penNumbersUsed`) so unit tests and `X-14` verification back-plot the exact serialized HPGL string rather than trusting internal arrays.

4. **Clicker-Die Press Envelope & Multi-Die Batch Validation (`packages/interchange/src/2d/clicker-die.ts` — `OR-02`, `OR-11`):**
   - Extend `ClickerPressSpec` additively with optional `readonly bedWidthMm?: number | undefined` and `readonly bedHeightMm?: number | undefined`.
   - **Zero-Fabrication Rule:** Leave `bedWidthMm` and `bedHeightMm` omitted (`undefined`) on `DEFAULT_CLICKER_PRESSES` (`Shop 20-Ton Clicker Press` 20t and `Herman Schwabe 40-Ton Clicker Press` 40t) because owner press bed sizes are `TODO-OWNER`. Never invent a press bed size or a default die-maker tonnage factor.
   - Add top-level `readonly bedStatus: 'unknown_bed' | 'fits_bed' | 'exceeds_bed'` on `ClickerDieReport` AND extend `ClickerDiePressCheck` additively with per-press bed-envelope fields (`bedStatus: 'unknown_bed' | 'fits_bed' | 'exceeds_bed'`, `fitsBed: boolean | null`, `requires90DegRotation: boolean | null`), evaluated against both `0°` and `90°` die orientations when both `bedWidthMm` and `bedHeightMm` are provided, and `'unknown_bed'` / `null` when either is omitted. **Backward-Compatibility Guard:** Preserve `pressChecks: []` when `tonnageFactorTonsPerInch` is omitted so frozen `packages/interchange/tests/2d/clicker-die-and-tiling.test.ts:65` passes with `0` regressions (while top-level `report.bedStatus` still reports `'unknown_bed' | 'fits_bed' | 'exceeds_bed'` cleanly).
   - Add a multi-die batch press-tonnage & envelope validator (e.g., `validateClickerDieBatch(documents, options)`) that aggregates cutting-rule lengths (`mm`/`in`), bounding envelopes, open-contour diagnostics, and per-press tonnage checks against `20-ton` and `40-ton` Herman Schwabe presses (returning `tonnageStatus: 'unknown_factor'` when `tonnageFactorTonsPerInch` is omitted, and rejecting non-positive/NaN factors with `RangeError`).

5. **Automated Test & Benchmark Suite:**
   - **`packages/interchange/tests/2d/hpgl-exporter.test.ts`:**
     - Include a Vitest test whose title follows `X-14 ... [value=<errMm>]` asserting HPGL `40 plu/mm` back-plot + drag-knife corner reconstruction error `<= 0.05 mm`.
     - Verify `IN;PA;SP<n>;VS<v>;FS<f>;PU...;PD...;PU;SP0;` grammar, `Layer2D.hpglPenOverride`, default `SP1..SP4` map, inner-holes-before-outer ordering, quantization error `<= 0.0125 mm`, and `K-08` byte-for-byte determinism across repeated runs.
   - **`packages/interchange/tests/2d/knife-kinematics.test.ts`:**
     - Include a Vitest test whose title follows `C-10 ... [value=<errMm>]` asserting forward trailing-tip physics simulation corner reconstruction error `<= 0.05 mm` across 90°, acute (45°), obtuse (135°), and closed-loop contours.
     - Verify exact `R_spindle = sqrt(R^2 + r_b^2)` & `alpha_lead = atan2(r_b, R)` circular arc compensation, `DRAG_KNIFE_TIGHT_RADIUS` warning when `R < 1.5 * r_b`, swivel arc constant-radius invariant `||C(theta) - p_1|| === r_b`, and tangential-knife continuous unwrapped C-axis (`0` `±180°` jumps) + corner lift/rotate/plunge for `|dtheta| > 20°`.
   - **`packages/interchange/tests/2d/lg-interchange-validation.test.ts`:**
     - Pure `Export2DDocument` validation covering `LG-1` (belt), `LG-2` (multi-panel wallet), `LG-3` (gusseted bag panel), `LG-4` (curved molded holster flat pattern), and `LG-5` (watch strap) across LightBurn SVG, DXF `AC1009`/`AC1015`, HPGL (drag & tangential), and Clicker-Die (single & multi-die batch press checks with both `unknown_factor` and caller-supplied factor, plus optional bed-envelope checks).
   - **`packages/leather/tests/interchange/lg-e2e-interchange.test.ts`:**
     - Live end-to-end integration tests invoking `@sjcad/leather` pattern builders (`buildBeltPattern`, `buildWalletPatterns`, `buildGussetPattern`, `buildWatchStrapPatterns`, plus `unrollSurface` flat contour for `LG-4`) -> `leatherPatternToExport2DDocument` -> LightBurn SVG, DXF `AC1009`/`AC1015`, Tiled Laser Export, Clicker-Die, and HPGL exporter, verifying `0` open endpoints on cut layers, `0.00 mm` clicker-die kerf, valid rule-length reporting, and back-plotted HPGL dimensional fidelity within `0.05 mm`.

## Non-Goals
- Do not edit `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/package.json`, `packages/leather/src/**`, or `package-lock.json`.
- Do not import `@sjcad/leather` anywhere inside `packages/interchange/**`.
- Do not add external npm packages or browser/DOM/Three.js imports (`boundaries.test.ts` must remain `5/5` PASS).
- Do not fabricate clicker press bed dimensions or a default die-maker rule-length-to-tonnage factor (`OR-02`/`OR-11` Zero-Fabrication).
- Do not implement proprietary Ruida `.rd` binary export or Tier-2 CNC G-code post-processors (scheduled for `M7`).

## Verification Protocol
- Run full Layer 1 automated checks:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  ```
- Confirm `packages/kernel/tests/boundaries.test.ts` passes `5/5`, and verify `packages/interchange/**` contains zero `@sjcad/leather` references:
  ```bash
  npx vitest run packages/kernel/tests/boundaries.test.ts packages/interchange/tests/2d/ packages/leather/tests/interchange/lg-e2e-interchange.test.ts
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** Track C's Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-3-track-c`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-c.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `hpgl-exporter.test.ts` (`X-14 ... [value=<errMm>]`) and `knife-kinematics.test.ts` (`C-10 ... [value=<errMm>]`) prove `40 plu/mm` quantization `<= 0.0125 mm`, `K-08` byte-identical determinism, and simulated drag-knife trailing-tip corner error `<= 0.05 mm`; and both `lg-interchange-validation.test.ts` and `lg-e2e-interchange.test.ts` validate `LG-1`..`LG-5` across SVG, DXF, HPGL, and Clicker-Die.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5`, `packages/interchange/**` has `0` imports from `@sjcad/leather`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/interchange/package.json`, `packages/leather/src/**`, and `package-lock.json` are untouched, and `git diff --name-only main..HEAD` touches only Track C's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Calling `exportClickerDie` or multi-die batch validation without `tonnageFactorTonsPerInch` or press bed dimensions returns top-level `tonnageStatus: 'unknown_factor'`, `bedStatus: 'unknown_bed'`, and `pressChecks: []` (preserving `clicker-die-and-tiling.test.ts:65` and never fabricating numbers); passing a non-positive/NaN tonnage factor or `bladeOffsetMm <= 0` throws `RangeError`; compensating a circular arc with `R < 1.5 * r_b` emits `DRAG_KNIFE_TIGHT_RADIUS`; and passing an open cutting contour to `exportClickerDie` returns `ok: false` with `OPEN_CUT_CONTOUR`.
