# Wave 8 Phase 8A — Track B (`M7.3-POST-PROCESSORS`): Compact Table-Driven 8-Dialect `OR-08` Post-Processors, Physical CNC Safety Gates & Independent Forward-Kinematic Back-Plot (`C-07`)

## Context
Read these repository files before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter: canonical IEEE-754 `mm`, right-handed Z-up, strict headless separation — zero DOM/Three.js/`occt-wasm` imports in `@sjcad/cam`, deterministic `K-08` output)*
- `docs/architecture/OWNER-INPUTS.md` *(§2 & §7 **`OR-08`**: Haas Mini Mill / Tormach 1100MX class CNC defaults remain `TODO-OWNER` — Haas NGC #1 and LinuxCNC/PathPilot #2 MUST be implemented, tested, and ordered first with explicit `sourceTag: 'reference-default'`)*
- `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md` *(§2 Track B architecture & `A ∩ B = ∅` independent-verifier contract)*
- `docs/research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md` *(§3.3 exact `PostDialectId`, `PostProcessOptions`, `PostProcessOutput`, `PostProcessor`, `BackPlotReconstructedPoint`, `BackPlotVerificationReport`, `postProcessCamProgram`, `backPlotAndVerifyPostOutput`; §4.1.1 exact 4-topology FK & Euler Z-Y-Z/X-Y-Z equations; §4.2.1 all 8 dialect specifications & mandatory `4dp` rotary/XYZ formatting; §4.2.2 independent back-plot tolerances; §5.1 Probe 2B proof)*
- `docs/analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md` *(§2.2 table-driven `~+4.5–6.0 KB` Brotli budget — 8 copy-pasted monolithic files are FORBIDDEN; §4.1 all 7 physical CNC shop-safety hazard gates; §5.3 Track B Brief `H4` gate)*
- `docs/prompts/waves/wave-8/WAVE-8-MANIFEST.md`
- Verified already-merged `main` seams (post `chore/wave-8-seam-prep`):
  - `packages/cam/src/ir/cam-ir.ts`: `CamAxisTier`, `CamMachineRotaryTopology`, `CamMachineKinematicsConfig`, `CamRotaryAnglesDeg` (`aDeg`/`bDeg`/`cDeg`), `CamSetupSpec`, `ToolpathMove` (`rapid`/`linear` carry `toolAxis`, `aDeg`, `bDeg`, **`cAxisDeg`**, `inverseTimeFeedPerMin`; `workplane` carries `originMm`, `xAxis`, `yAxis`, `zAxis`, `eulerZYZDeg`, `eulerXYZDeg`, `rotaryDeg`; `rtcp`; `feed-mode`; `arc-cw`/`arc-ccw`; `drill-cycle`), `CamOperationResult`, `CamProgram`
  - `packages/cam/src/library/tool-library.ts`: `CamToolDefinition`, `CamSourceTag`, `CamValidationError` (`UNSUPPORTED_DIALECT_FEATURE`, `KINEMATICS_LIMIT_EXCEEDED`, `POST_BACKPLOT_MISMATCH`, etc.)
  - `packages/interchange/src/index.ts`: `exportToHpgl`, `parseHpgl`, `Export2DDocument`, `Contour2D`, `normalizeZero` *(reuse directly for `hpgl-plt` dialect & back-plot — zero duplicated HPGL serializer or parser!)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-8-track-b` (off post-Seam-Prep `main`, `workspace: "share"`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`, App JS delta **`+0 B`**).
- **Context Budget:** Target `48–58%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-b.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/cam/src/posts/gcode-core.ts` *(new)*
  - `packages/cam/src/posts/dialects.ts` *(new)*
  - `packages/cam/src/posts/backplot-verifier.ts` *(new)*
  - `packages/cam/src/posts/index.ts` *(new)*
  - `packages/cam/tests/m7-3-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks A/C — do not modify):**
  - `packages/cam/src/index.ts` *(Coordinator wires `./posts/index.js` after Phase 8A merges; tests import directly from `../src/posts/index.js`)*
  - `packages/cam/src/{kinematics,multiaxis,benchmarks}/**` *(Track A — NEVER import from Track A during Phase 8A; keep `backplot-verifier.ts` 100% independent!)*
  - `packages/cam/src/{library,ir,toolpaths,sim}/**`, `packages/cam/{package.json,tsconfig*.json,vitest.config.ts}`, `packages/cam/tests/{smoke,m7-1-*,wave-8-seam-prep}.test.ts`
  - `packages/{kernel,interchange,leather,horology,assembly,app}/**`
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/**`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handson/**`
  - Root `package.json`, `package-lock.json`, `scripts/**`, `wasm/**`, `.github/**`

---

## Goal
Based on the architecture, `OR-08` owner priorities, and shop-safety matrix above, deliver the complete 100% headless `M7.3` modular 8-dialect post-processor engine and independent forward-kinematic back-plot verifier inside `packages/cam/src/posts/**` — keeping runtime code compact (`1,100–1,450` LOC via shared table-driven `gcode-core.ts`), enforcing mandatory `4`-decimal (`0.0001 mm` / `0.0001°`) formatting and all 7 Hamilton physical CNC safety hazard gates, reusing `@sjcad/interchange` `exportToHpgl`/`parseHpgl` with zero duplication, and closing **`C-07`** across all 8 dialects (`<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis non-TCPC rotary, `<= 1e-3 deg` tool axis, `<= 0.025 mm` HPGL) with `K-08` byte determinism, `+0 B` App JS, `P-13 = 0`, and Dual `@jay` + `@hamilton` Brief `H4` certification.

## Technical Specification

1. **Shared Compact Table-Driven G-Code Core (`packages/cam/src/posts/gcode-core.ts`):**
   - Implement the single shared deterministic lowering engine (target total across `posts/*.ts`: **`1,100–1,450` LOC**, `~+4.5–6.0 KB` Brotli in Track C — never copy-paste 8 monolithic emitters!):
     - **Mandatory `4dp` Precision & `K-08` Determinism:** Format all linear words (`X/Y/Z/I/J/K`) to **`4` decimal places (`0.0001 mm` / `0.0001 in`)** and all rotary/Euler words (`A/B/C/SPA/SPB/SPC`) to **`4` decimal places (`0.0001°`)** using `normalizeZero` (never emit `-0.0000`). Emit strict LF (`\n`), zero timestamps, zero host paths, zero random IDs.
     - **Modal State & Safe Retract Sequencer:** Track active WCS, units (`mm`/`in`), plane (`G17`/`G18`/`G19`), feed mode (`G94`/`G93`), TCPC active state, tilted workplane active state, tool number, spindle/coolant, and current position/rotary pose.
     - **Enforce ALL 7 Physical CNC Shop-Safety Hazard Gates (`A4` §4.1):**
       1. *Safe Startup Modal Block + Explicit Unit Lock* on Line 1 of every CNC program.
       2. *Strict Z-First Safe Retract* BEFORE every `tool-change`, every `workplane` / rotary re-index, and every program end (`M30`/`M2`) — NEVER move X/Y/A/B/C before Z-home (`G53 G0 Z0.`, `G91 G28 Z0.` + `G90`, `SUPA G0 Z0 D0`, `L Z+0 R0 FMAX M91`, or `clearanceZMm`).
       3. *Strict Incremental `I/J/K` Arc Rules:* Emit explicit `G17`/`G18`/`G19` when `move.plane` changes (restore `G17` after); NEVER use `R`-word arcs; validate `|r_start - r_end| <= 1e-4 mm`; linearize degenerate ultra-tiny arcs (`R < 0.01 mm` or chord `< 1e-3 mm`) to `G1`.
       4. *Rotary `4dp`, Travel Limits & Continuous Unwrap:* Enforce `primaryLimitsDeg`/`secondaryLimitsDeg` -> throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')` on any out-of-range pose; preserve continuous unwrapped rotary coordinates (if rotary angles are absent on a 5-axis `toolAxis` move, apply compact self-contained IK/Euler fallback from `R11` §4.1.1 so raw IR lowers cleanly without importing Track A).
       5. *Balanced Bracketed TCPC / Tilted-Workplane Lifecycle:* Cancel TCPC (`G49`/`TRAFOOF`/`M129`/`FUNCTION RESET TCPM`) then cancel TWP (`G69`/`G255`/`CYCLE800()`/`PLANE RESET TURN FMAX`) strictly BEFORE Z-home + tool change or `M30`.
       6. *`G93`/`G94` Feed Discipline:* Emit non-modal `F` on EVERY `G93` block, clamp $F_{\text{G93}} \in [0.01, 9999.999]$ (using angular-equivalent duration on pure-rotary moves where $\Delta s_{\text{3D}} \approx 0$), and ALWAYS restore `G94` before rapid, drill cycle, tool change, or `M30`.
       7. *`OR-08` Provenance Honesty:* Tag defaults `sourceTag: 'reference-default'`, attach deterministic header comment `(SJ CAD - REFERENCE-DEFAULT PROFILE - VERIFY BEFORE CUTTING)`, and populate `or08OwnerNote` (`TODO-OWNER: Haas Mini Mill / Tormach 1100MX class default...`).

2. **All 8 Dialect Descriptors in Strict `OR-08` Priority Order (`packages/cam/src/posts/dialects.ts` & `index.ts`):**
   - Export `POST_DIALECT_ORDER` strictly as `['haas-ngc', 'linuxcnc-pathpilot', 'grbl', 'mach3-4', 'fanuc', 'siemens-sinumerik', 'heidenhain-tnc', 'hpgl-plt']`, plus `POST_PROCESSORS`, `getPostProcessor(dialect)`, and `postProcessCamProgram(program, options)`:
     1. **`haas-ngc`** (`.nc` — **Priority #1**): `%`, `O<num>`, `G90 G94 G17 G40 G49 G80 G21`/`G20`, optional `G187 P<1|2|3> E<tol>`, `G254`/`G68.2` + `G53.1` / `G255`+`G69`, `G234 H<n>`/`G49`, `G53 G0 Z0.`, `T<n> M06`, `G43 H<n>`, `M05 M09`, `M30`, `%`.
     2. **`linuxcnc-pathpilot`** (`.ngc` — **Priority #2**): `%`, `G90 G94 G17 G40 G49 G80 G21`/`G20`, `G64 P<tol> Q<tol>`, `G10 L2 P0`/pre-transformed index, `G43.4` (when `supportsTcpc`) or pre-transformed `G93` + `G43 H<n>`, `G53 G0 Z0.`, `T<n> M6 G43 H<n>`, `M5 M9`, `M30`, `%`.
     3. **`grbl`** (`.nc` — strict 3-axis): `G90 G94 G17 G21`/`G20` (OMIT unsupported `G40`/`G49`/`G80`/`M6`/`G43`!), auto-expand all `drill-cycle` moves into explicit `G0`/`G1` peck moves, `(MSG, Tool T<n>)`, `G53 G0 Z0.` (or `clearanceZMm`), `M5 M9`, `M2`. **Hard-reject** 4/5-axis, `workplane`, and `rtcp` with `CamValidationError('UNSUPPORTED_DIALECT_FEATURE')`.
     4. **`mach3-4`** (`.tap`): `G90 G94 G91.1 G17 G40 G49 G80 G21`/`G20`, `G64`, pre-transformed non-TCPC XYZ + 4dp `A/B/C` + `G93`, `G53 G0 Z0.`, `T<n> M6 G43 H<n>`, `M5 M9`, `M30`.
     5. **`fanuc`** (`.nc`): `%`, `O<num>`, `G90 G94 G17 G40 G49 G80 G21`/`G20`, optional `G05.1 Q1`, `G68.2`+`G53.1`/`G69`, `G43.4 H<n>`/`G49`, `G91 G28 Z0.` followed immediately by `G90`, `T<n> M06`, `G43 H<n>`, `M05 M09`, `M30`, `%`.
     6. **`siemens-sinumerik`** (`.mpf`): `G90 G94 G17 G40 G71`/`G70`, `DIAMOF`, optional `CYCLE832`, `CYCLE800(...)`/`CYCLE800()`, `TRAORI`/`TRAFOOF`, `SUPA G0 Z0 D0`, `T="T<n>" M6 D1`, `M5 M9`, `M30`.
     7. **`heidenhain-tnc`** (`.h` — Klartext): `0 BEGIN PGM SJCAD MM`/`INCH`, `CYCL DEF 247`, `CYCL DEF 32.0`, `PLANE SPATIAL SPA.. SPB.. SPC.. TURN FMAX SEQ-`/`PLANE RESET TURN FMAX`, `FUNCTION TCPM` (`M128`/`M129`), `L Z+0 R0 FMAX M91`, `TOOL CALL <n> Z S<rpm>`, `CC`/`C` arcs, `M5 M9`, `M30`, `END PGM`.
     8. **`hpgl-plt`** (`.plt` — **Zero-Duplication Bridge**): Lower 2D/knife/laser `CamProgram` into `Export2DDocument` and delegate directly to `@sjcad/interchange` `exportToHpgl()` (`40 plu/mm`, `IN;PA;SP<n>;PU;PD;PU;SP0;`). Reject 3D/4-axis/5-axis/`workplane`/`rtcp` ops with `CamValidationError('UNSUPPORTED_DIALECT_FEATURE')`.

3. **Independent Forward-Kinematic Back-Plot Verifier (`packages/cam/src/posts/backplot-verifier.ts`, `C-07`):**
   - Independently parse emitted text per dialect family: ISO G-code parser (Haas, LinuxCNC, GRBL, Mach3/4, Fanuc, Siemens), Klartext parser (Heidenhain), and **`@sjcad/interchange` `parseHpgl()`** (HPGL/PLT — zero duplicate parser!).
   - Track full modal state (`G21`/`G20`/`G71`/`G70`/`MM`/`INCH`, `G90`/`G91`, `G17`/`G18`/`G19`, `G94`/`G93`, active `T_twp` workplane matrix, active TCPC state, active drill cycle, `X/Y/Z/A/B/C`) and run self-contained independent 4-topology forward kinematics (`R11` §4.1.1) to reconstruct world-WCS `tipWcsMm` and `toolAxisWcs` for every motion block (including mid-arc sampling checking `|r_start - r_end| <= 1e-4 mm`).
   - Populate all 6 `safetyChecks` booleans (`hasSafeStartupModalBlock`, `hasExplicitUnitLock`, `hasSafeZFirstRetractBeforeToolChange`, `hasCleanProgramEnd`, `hasBalancedTcpcAndWorkplaneCancel`, `rotaryWithinLimits`) and verify against `program`:
     - 2.5D / 3-axis / 5-axis TCPC tip error **`<= 1e-4 mm`**
     - 5-axis non-TCPC rotary tip error (`150 mm` pivot) **`<= 1e-3 mm`**
     - 5-axis tool-axis error **`<= 1e-3 deg`**
     - Arc radius conservation **`|r_start - r_end| <= 1e-4 mm`** (`C-03`)
     - HPGL/PLT quantization error **`<= 0.025 mm`** (`<= 1 plu <= 0.05 mm`).

4. **Pure-TS Vitest Suites (`packages/cam/tests/m7-3-*.test.ts` — Zero WASM!):**
   - `m7-3-posts-or08.test.ts`: Priority #1 Haas NGC & Priority #2 LinuxCNC/PathPilot (`mm` & `in`, 2.5D arcs/drilling, 3+2 tilted workplane, 5-axis TCPC & non-TCPC `G93`), deterministic golden assertions, and explicit regression tests for all 7 physical CNC shop-safety hazard gates (`{ timeout: 15_000 }`).
   - `m7-3-posts-all-dialects.test.ts`: All 8 dialects (`haas-ngc`, `linuxcnc-pathpilot`, `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`, `hpgl-plt`), `K-08` byte-identical determinism across 2 runs, `C-07` back-plot verification with leading-ID `[value=<num>]` test title, GRBL & HPGL unsupported-feature rejections, and rotary travel-limit rejections (`{ timeout: 15_000 }`).

## Non-Goals
- Do not import anything from Track A (`packages/cam/src/{kinematics,multiaxis,benchmarks}/**`) or duplicate `@sjcad/interchange` `exportToHpgl`/`parseHpgl`.
- Do not edit `packages/cam/src/index.ts`, any existing `M7.1` file, `packages/interchange/**`, or `packages/app/**`.
- Do not fabricate owner-verified CNC specs (`sourceTag` MUST default to `'reference-default'` per `OR-08`).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
git diff --name-only main..HEAD
```
Confirm `boundaries.test.ts` (`5/5`), App JS delta **`+0 B` (`<= 456,000 B`)**, `P-13 = 0`, and fast pure-TS test timing (`< 2 s` desktop). Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-8-track-b.md` recording the 8-dialect `C-07` tip/axis/arc/HPGL error table, all 6 `safetyChecks` booleans per dialect, and total LOC across `packages/cam/src/posts/**`.

**Mandatory Dual Merge Gate (ADR `018` §4):** PR may NOT merge without **BOTH**:
1. **`@jay` (`jay-verifier`):** `CERTIFIED PASS` (3-layer QA, allowlist, `npm run verify`, `+0 B` `P-18`, CI `coverage < 7m30s` & `verify < 20m`), **AND**
2. **`@hamilton` (`hamilton-analyst`):** Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (`A4` §5.3: `C-07` all 8 dialects `<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis non-TCPC, `<= 1e-3 deg` axis, `|r_start - r_end| <= 1e-4 mm`, `<= 0.025 mm` HPGL, all 7 shop-safety hazard gates green, `K-08` determinism, `OR-08` Haas/LinuxCNC #1/#2 ordering & `reference-default` banners).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors/warnings/skipped); independent `backPlotAndVerifyPostOutput()` passes `C-07` on all 8 dialects in `OR-08` priority order (`<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis non-TCPC rotary, `<= 1e-3 deg` tool axis, `|r_start - r_end| <= 1e-4 mm` native arcs, `<= 0.025 mm` HPGL) with all 6 `safetyChecks === true` and byte-identical `K-08` output, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/cam` stays 100% headless (`boundaries.test.ts` `5/5`, `0` imports from Track A `kinematics`/`multiaxis`/`benchmarks`, zero duplicated HPGL encoder/parser), `packages/cam/src/posts/**` uses compact table-driven `gcode-core.ts` (`<= 1,500` LOC total), App JS delta is `+0 B` (`<= 456,000 B`), and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** GRBL rejects 4/5-axis/`workplane`/`rtcp` and HPGL rejects 3D/5-axis ops with `CamValidationError('UNSUPPORTED_DIALECT_FEATURE')`; out-of-range rotary poses throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')`; GRBL auto-expands canned drill cycles to explicit `G0`/`G1` moves; micro-segment `G93` feeds clamp safely inside `[0.01, 9999.999]` and restore `G94`; and corrupted/tampered G-code injected into `backPlotAndVerifyPostOutput()` fails honestly with `passed: false` and explicit error diagnostics.
