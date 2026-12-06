# Wave 18 Phase 18A — Track C (`W18-H07-TURNING-CORE`, `feat/wave-18-track-c`) — Headless Flagship `H-07` / `G-09` 2-Axis Turning & Swiss-Type Lathe CAM Engine (`@sjcad/cam`, `0` Existing Files Touched)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm`, `horology`/`machining`/`leather` precision floors, strict headless separation)*
- `docs/decisions/030-wave-18-v1-7-architecture.md` *(§1 `P-18 <= 486,500 B` [`+0 B` unwired] & `+0 B` WASM; §4.1 exact 6-file `packages/cam/src/turning/**` layout + split pure-TS vs OCCT B-Rep test files so Phase 18B's `packages/cam/vitest.stryker.config.ts` stays 100% OCCT-free!)*
- `docs/research/R21-wave-18-v1-7-scope.md` *(§3.1–§3.2 exact TypeScript data contracts `TurningDialectId`, `TurningToolSpec`, `TurningProfileSegment`, `TurningStockSpec`, `TurningThreadSpec`, `TurningMove`, `TurningProgram`; §4.1 exact `EQ-CAM-008` & `EQ-CAM-009` equations; §8 Golden Verification Strategy)*
- `docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md` *(§3.1–§3.2 Brief `H14-T1` & ALL 7 mandatory `H14-T4A` lathe safety & metrology traps!)*
- `docs/prompts/waves/wave-18/WAVE-18-MANIFEST.md` *(Phase 18A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisites:** Mandatory Stage 0 (`chore/wave-18-seam-prep`) MUST be merged green onto `main` (`P-18 <= 478,000 B`) before branching. Runs in parallel with Tracks A and B (`A ∩ B = A ∩ C = B ∩ C = ∅`, 100% independent CI).
- **Branch & Worktree:** `feat/wave-18-track-c` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — strictly brand-new files ONLY; ZERO existing files modified!):**
  - `packages/cam/src/turning/turning-schema.ts` *(new — 100% pure-TS schema, presets tagged `sourceTag: 'reference-default'`, `CamValidationError` validators)*
  - `packages/cam/src/turning/turning-2axis.ts` *(new — 100% pure-TS `EQ-CAM-008`: CSS `G96`/`G50`, ISO 1832 TNR `Q ∈ {1..8}`, OD/ID rough/finish, groove/parting w/ `bladeWidthMm` comp, constant-chip-area 60° threading `G76`/`G32`/`G33`, Swiss guide-bushing Z-zone sequencing)*
  - `packages/cam/src/turning/turning-post.ts` *(new — 100% pure-TS `EQ-CAM-009`: deterministic `K-08` LF-only `haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe` posts)*
  - `packages/cam/src/turning/turning-backplot.ts` *(new — 100% pure-TS `EQ-CAM-009`: independent G-code parser, 2-axis XZ FK back-plot, 2D radial stock gouge verifier, `6/6` safety interlocks)*
  - `packages/cam/src/turning/turning-profile-brep.ts` *(new — thin `BRepKernel` axisymmetric silhouette extractor using `getFaceDescriptors` + `getFaceSurfaceData` + `projectShapeHlr`, `P-13 = 0`)*
  - `packages/cam/src/turning/index.ts` *(new — barrel re-exporting all 5 modules cleanly, `0` `TS2308`)*
  - `packages/cam/tests/turning/turning-pure.test.ts` *(new — 100% pure-TS, zero OCCT imports, `>= 92%` V8 lines, `>= 65%` local Stryker)*
  - `packages/cam/tests/turning/turning-post-backplot.test.ts` *(new — 100% pure-TS, zero OCCT imports, all 7 `H14-T4A` traps, `K-08 3×` SHA-256, `>= 92%` V8 lines, `>= 65%` local Stryker)*
  - `packages/cam/tests/turning/turning-brep.test.ts` *(new — OCCT B-Rep `H-07 ` verify prefix w/ `[value=<maxTipErrMm>]`, `horology` Swiss arbor + `machining` stepped shaft, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-c.md`
- **Strictly Forbidden:** **ZERO existing files modified!** Explicitly forbidden: `packages/cam/src/index.ts`, `packages/cam/{stryker.config.json,vitest.stryker.config.ts,package.json}`, all existing files in `packages/cam/src/{ir,library,posts,sim,toolpaths,kinematics,verify}/**`, `packages/{kernel,interchange,leather,horology,assembly,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 030` §4.1, `R21` §3–§4/§8, `A14` §3.2 (`H14-T4A`), and disjoint allowlist above, build SJ Cad's headless **`H-07` / `G-09` 2-Axis Turning & Swiss-Type Lathe CAM Engine** strictly under `packages/cam/src/turning/**` with **zero existing files edited**, **zero DOM/Three.js imports**, **zero new npm dependencies**, **`+0 B` WASM**, **`P-13 = 0`**, **`K-08` `3×` byte-deterministic lathe NC posts (`haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe`, all `sourceTag: 'reference-default'`)**, **all 7 `H14-T4A` lathe safety & metrology traps proved**, **`>= 92%` V8 line coverage** & **`>= 65%` local Stryker kill rate** across the 4 pure-TS modules, **`P-18 <= 486,500 B` (`+0 B` unwired)**, and pass **`H14-T1` & `H14-T4A`**.

## Technical Specification

1. **Pure-TS Turning Schema & Reference Presets (`packages/cam/src/turning/turning-schema.ts` — `100%` Pure-TS):**
   - Implement exact types & validators from `R21` §3.2 (`TurningDialectId`, `TurningCoordinateMode`, `TurningMachineStyle`, `TurningOperationKind`, `TurningTipQuadrant`, `TurningToolSpec`, `TurningProfileSegment`, `TurningProfile2D`, `TurningStockSpec`, `TurningThreadSpec`, `TurningMove`, `TurningOperationResult`, `TurningProgram`).
   - Ship compact reference lathe machine & tool presets (`haas-st10-lathe`, `fanuc-0itf-swiss`, `linuxcnc-15l-lathe`) strictly tagged **`sourceTag: 'reference-default'`** (zero fabricated owner lathe specs per `OR-08`!).
   - Reject invalid/non-finite radii (`R < 0`), `stockOdMm <= 0`, `bladeWidthMm <= 0`, `pitchMm <= 0`, `maxRpmClamp <= 0`, or `zBackMm < chuckClearanceZMm` with structured `CamValidationError`.

2. **Pure-TS 2-Axis Turning & Swiss-Type Kinematics Engine (`packages/cam/src/turning/turning-2axis.ts` — `100%` Pure-TS, `EQ-CAM-008`):**
   - Export **`computeCssSpindleRpm(vcMPerMin, diameterMm, maxRpmClamp)`**: $N(D) = \min(N_{\max}, 1000 V_c / (\pi D))$ (rejects `D <= 0`, `Vc <= 0`, `maxRpmClamp <= 0`).
   - Export **`computeTnrOffset(noseRadiusMm, tipQuadrant, outwardNormalRad)`**: ISO 1832 virtual-tip tangent offset $\Delta R = r_n(\cos\alpha - 1), \Delta Z = r_n(\sin\alpha - 1)$ for `Q = 3` (and symmetric signs for `Q ∈ {1..8}`), plus analytical `R_f ± r_n` fillet arc adjustment throwing `CamValidationError('INVALID_TOOL_GEOMETRY')` whenever concave shoulder fillet $R_f < r_n - 10^{-6}$.
   - Export **`computeConstantChipAreaThreadPasses(spec)`**: ISO 68-1 / NIHS 06-10 / UTS 60° constant-chip-area radial depths $d_k = h_{\text{ext}}\sqrt{k/N}$ ($h_{\text{ext}} = 0.6134347\,P$ default, customizable via `threadDepthMm` for NIHS miniature watch screws e.g. `S0.9 × 0.225`), `29.5°` modified flank axial shift $\Delta z_k = d_k \tan(29.5^\circ)$, plus `>= 2` spring passes at $d = h_{\text{ext}}$; ALWAYS emits fixed RPM `G97` (NEVER `G96`!).
   - Export **`generateTurningOperation`** & **`generateTurningProgram`**:
     - `turn-face`, `turn-od-rough` / `turn-id-rough` (monotone Z-axial passes preserving finish allowances `u_x`, `u_z`, chip-break retract, non-monotone undercut guard), `turn-od-finish` / `turn-id-finish` (analytic arc-preserving TNR contour), `turn-od-groove` & `turn-parting` (peck-plunge + chamfer relief + **explicit `bladeWidthMm` cutoff Z-datum compensation** so parted length matches `|zBackMm|` exactly!), `turn-od-thread` (`G97` + constant-chip-area passes).
     - **Swiss-Type Sliding-Headstock Guide-Bushing Sequencing (`machineStyle === 'swiss-guide-bushing'`):** Partition `[zBackMm, 0]` into sequential Z-zones of length $\Delta Z_j \le \min(3\,D_{\text{stock}}, L_{\text{rem}})$ working front-to-back (`Z = 0 -> zBackMm`), completing rough -> finish -> groove -> thread per supported zone before advancing bar, ending with `turn-parting`.

3. **Pure-TS 3-Dialect Deterministic Lathe Post-Processor (`packages/cam/src/turning/turning-post.ts` — `100%` Pure-TS, `EQ-CAM-009`):**
   - Export **`postProcessTurningProgram(program, options)`** supporting **`haas-lathe`** (`.nc`), **`fanuc-lathe`** (`.nc`), and **`linuxcnc-lathe`** (`.ngc`):
     - Strictly LF-only (`\n`), zero wall-clock timestamps (`K-08` `3×` byte-identical SHA-256), `sourceTag: 'reference-default'` + mandatory `OR-08` dry-run & chuck-jaw clearance header comments.
     - Emits safe startup (`G18 G21/G20 G40 G80 G99` + explicit **`G7`/`G8`** on LinuxCNC), `T0101` 4-digit tool+offset, **`G50 S<max>` before every `G96`** (or `G96 D<max> S<Vc>` on LinuxCNC), diameter mode `X = 2R` (or `X = R` in radius mode), exact `G18` `G02`/`G03` incremental `I` (radial) & `K` (axial) centers, mandatory **`G97`** fixed RPM during `G76`/`G32`/`G33` threading, `mm`/`in` (`25.4` exact), and safe machine-home retract (`G53 G00 X0. Z0.` / `G28 U0. W0.`) + `M30`.

4. **Pure-TS Independent 2-Axis XZ FK Back-Plot & Radial Stock Gouge Verifier (`packages/cam/src/turning/turning-backplot.ts` — `100%` Pure-TS, `EQ-CAM-009`):**
   - Export **`verifyTurningBackPlot(gcode, program, options)`** with **zero shared emitter helpers**:
     - Independently parses `G7`/`G8`, `G20`/`G21`, `G18`, `G00`/`G01`/`G02`/`G03` (`I`/`K` arc centers), `G50`/`G96`/`G97`, `G76`/`G32`/`G33`, and `M30`.
     - Computes exact `maxTipErrorMm <= 1e-4 mm` (horology) / `<= 1e-3 mm` (machining) & `maxArcRadiusErrorMm <= 1e-4 mm` against canonical `TurningProgram` moves.
     - Runs exact 2D radial stock envelope gouge verification (`gougeCount === 0` against finish profile `R_part(Z)` within profile tol), verifies parting cutoff Z preserves final part length after `bladeWidthMm`, and checks **`6/6` safety interlocks**: `hasG18PlaneAndSafeStartup`, `hasExplicitUnitAndDiaRadMode`, `hasG50SpindleClampBeforeCss`, `hasFixedRpmDuringThreading`, `hasZeroChuckJawCollisions` (`Z >= chuckClearanceZMm - 1e-4`), and `hasCleanProgramEndAndRetract`.

5. **Thin B-Rep Axisymmetric Silhouette Extractor (`packages/cam/src/turning/turning-profile-brep.ts`):**
   - Export **`extractTurningProfileFromBRep(kernel, shapeId, options)`**: inspects `getFaceDescriptors` + `getFaceSurfaceData` (analytic cylinders, cones, planes, tori, spheres) + `projectShapeHlr` (`XZ` side view looking along `+Y`, `+0 B` WASM!) inside `checkpoint()` / `releaseSince()` (`P-13 = 0` on valid & error paths!) to extract exact `TurningProfile2D` (`odSegments`, `idSegments`, `zFrontMm`, `zBackMm`, `maxOdMm`, `minIdMm`).

6. **Split Pure-TS vs OCCT B-Rep Test Suites (`packages/cam/tests/turning/`):**
   - **`turning-pure.test.ts` *(100% pure-TS — ZERO OCCT imports!)*:** `>= 92%` V8 lines & `>= 65%` local Stryker; tests `computeCssSpindleRpm` clamp at `D = 20, 2, 0.2 mm`, `computeTnrOffset` `45°` chamfer (`<= 1e-12 mm`) + concave `R_f < r_n` rejection, constant-chip-area `M6 × 1.0` & NIHS `S0.9 × 0.225` (`(d_k^2 - d_{k-1}^2)*tan(30°)` variance `<= 1e-12 mm²`), Swiss guide-bushing Z-zones (`L/D = 8.75 -> swissZoneCount >= 2`), `bladeWidthMm` parting Z compensation, and `CamValidationError` rejections.
   - **`turning-post-backplot.test.ts` *(100% pure-TS — ZERO OCCT imports!)*:** `>= 92%` V8 lines & `>= 65%` local Stryker; tests `haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe` (`mm` & `in` `25.4` exact, `K-08` `3×` SHA-256 parity) PLUS **all 7 `H14-T4A` adversarial negative-control traps**:
     1. Radius-mode (`X = R`) injection into diameter-mode program FAILS back-plot!
     2. Missing `G50 S<max>` before `G96` FAILS back-plot!
     3. Injecting `G96` into a threading block instead of `G97` FAILS back-plot!
     4. Tampering finish pass `X` inward by `0.05 mm` detects `gougeCount >= 1` and FAILS!
     5. Uncompensated parting `bladeWidthMm` cutting part short FAILS!
     6. Wrong `G18` `I`/`K` arc sign FAILS!
     7. Chuck/collet jaw overtravel (`Z < chuckClearanceZMm`) FAILS!
   - **`turning-brep.test.ts` *(OCCT B-Rep — intentionally NOT pure-TS)*:** Test titles prefixed with **`H-07 `** emitting `[value=<maxTipErrMm>]` (ingested automatically by `run-benchmarks.mjs` once Phase 18B promotes `H-07`!):
     - **Fixture 1 (`horology` `1e-4 mm`):** Revolved stepped watch arbor (`Ø0.80 / Ø1.60 / Ø2.40 mm × 12.0 mm`, `R0.15 mm` fillet, `0.30 mm` oil groove, `S0.9 × 0.225` thread) in `swiss-guide-bushing` mode -> all 3 dialects -> **`maxTipErrorMm <= 1e-4 mm`**, `0` gouges, `6/6` safety, `P-13 = 0`.
     - **Fixture 2 (`machining` `1e-3 mm`):** Revolved `MG-2` stepped shaft (`Ø20 / Ø30 / Ø40 mm`, `Ø12 mm` ID bore, `R2.0 mm` fillet, `3.0 mm` groove, `M16 × 2.0` thread, parting) -> all 3 dialects -> **`maxTipErrorMm <= 1e-4 mm <= 1e-3 mm`**, `0` gouges, `6/6` safety, `P-13 = 0`.

## Non-Goals
- Do not edit `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `packages/cam/vitest.stryker.config.ts`, `metric-registry.ts`, `packages/app/**`, `docs/manual/**`, `wasm/**`, or Coordinator-Only docs (Phase 18B Track D owns all barrel/Stryker/registry/UI/manual integration!).
- Do not add any npm dependency or import DOM/Three.js inside `@sjcad/cam`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/cam/tests/turning/turning-pure.test.ts packages/cam/tests/turning/turning-post-backplot.test.ts packages/cam/tests/turning/turning-brep.test.ts
npx vitest run packages/kernel/tests/boundaries.test.ts
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
*(Plus local Stryker verification targeting the 4 new pure-TS turning modules against `turning-pure.test.ts` + `turning-post-backplot.test.ts` confirming `>= 65%` kill rate & `0` `RuntimeError`s!)* Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-18-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H14` `H14-T1`, `H14-T4A` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All 3 turning test suites (`turning-pure.test.ts`, `turning-post-backplot.test.ts`, `turning-brep.test.ts` w/ `H-07 ` `[value=...]`), `boundaries.test.ts` (`5/5`), `npm run verify`, and `npm run test:coverage` pass; the 4 new pure-TS turning modules achieve `>= 92%` V8 lines & `>= 65%` local Stryker kill rate (`0` `RuntimeError`s); `horology` Swiss arbor & `machining` shaft pass `<= 1e-4 mm` / `<= 1e-3 mm` FK back-plot with `0` gouges, `6/6` safety, `K-08` `3×` SHA-256 parity, and `P-13 = 0`; `node scripts/check-bundle-size.mjs` reports **`<= 486,500 B`** (`+0 B` unwired, `3` `.js` assets, **`4,625,179 B` WASM `+0 B`**, `dist/sw.js <= 2,800 B`); certified by **both `@jay` and `@hamilton` (`H14-T1`, `H14-T4A`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` contains strictly Track C's 9 new files + session report (`A ∩ C = B ∩ C = ∅`), `0` existing files were touched, `0` npm deps were added, `0` DOM/Three.js imports exist, all lathe presets carry `sourceTag: 'reference-default'`, and `turning-pure.test.ts` & `turning-post-backplot.test.ts` contain `0` OCCT-WASM imports.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Automated negative-control tests prove ALL 7 `H14-T4A` traps fail loudly: (1) `X = R` radius injection, (2) missing `G50` before `G96`, (3) `G96` during threading, (4) `0.05 mm` inward radial gouge tamper, (5) uncompensated parting `bladeWidthMm`, (6) inverted `G18` `I`/`K` arc sign & concave `R_f < r_n`, and (7) chuck jaw collision `Z < chuckClearanceZMm`, with `getActiveShapeCount() === 0` on every B-Rep error path.
