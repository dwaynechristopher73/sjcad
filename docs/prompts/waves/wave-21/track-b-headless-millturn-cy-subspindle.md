# Wave 21 Phase 21A — Track B (`W21-HEADLESS-MILLTURN-CY-SUBSPINDLE`, `feat/wave-21-track-b`) — Headless `H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM (`+0 B` WASM, 100% Strictly NEW Files)

## Context
Read these files in order before writing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict headless separation, canonical mm Z-up precision across `horology` `0.1 µm` / `machining` `1 µm`, `P-13 = 0`)*
- `docs/decisions/033-wave-21-v1-10-architecture.md` *(§3 headless `H-07` Phase 2 architecture; Reconciliation #5 canonical 3-dialect M-codes; Reconciliation #6 exact existing `CamValidationErrorCode` union in `packages/cam/src/library/tool-library.ts:19-31` — use `'KINEMATICS_LIMIT_EXCEEDED'`, NOT `'ENVELOPE_EXCEEDED'`!)*
- `docs/research/R24-wave-21-v1-10-scope.md` *(§3.2–§3.3 exact `millturn-schema.ts`, `millturn-cy.ts`, `millturn-post.ts`, `millturn-backplot.ts` contracts; §4.1 `EQ-CAM-010`/`EQ-CAM-011` kinematics, 3-dialect M-codes, & `8/8` interlocks; §5 Golden Verification Strategy)*
- `docs/analysis/A17-wave-21-p18-headroom-and-v1-10-metrology.md` *(§3.2 Option B traps `Trap B-1`..`Trap B-3`; §4 Brief `H17-T1`, `H17-T3` Option B `Trap B1`–`Trap B4`)*
- `packages/cam/src/turning/{turning-schema,turning-post,turning-backplot,turning-profile-brep}.ts` *(house style, zero-import back-plot isolation pattern, `extractTurningProfileFromBRep` reuse)*
- `docs/prompts/waves/wave-21/WAVE-21-MANIFEST.md` *(Phase 21A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w21-track-b` branched off post-plan `origin/main` (No Stage 0 required!).
- **Branch & Parallelism:** `feat/wave-21-track-b` (`workspace: "share"`), executing concurrently in parallel with `Track A` (`Track A ∩ Track B = ∅`, zero shared files).
- **Context Budget:** Target `50–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — 100% Strictly NEW files only; zero edits to any existing file!):**
  - `packages/cam/src/turning/millturn-schema.ts` *(`[NEW]` — pure-TS types, `MILLTURN_MACHINE_PRESETS`, `LIVE_TOOL_PRESETS` tagged `sourceTag: 'reference-default'`, strict validators using existing `CamValidationErrorCode`s incl. `'KINEMATICS_LIMIT_EXCEEDED'`)*
  - `packages/cam/src/turning/millturn-cy.ts` *(`[NEW]` — pure-TS C-polar `G112`/`G12.1` + continuous unwinding + pole guard, axial BCD, radial cross-drill, Y-axis `G17`/`G19` slot, Swiss sub-spindle transfer `EQ-CAM-010`)*
  - `packages/cam/src/turning/millturn-post.ts` *(`[NEW]` — pure-TS 3-dialect `haas-lathe`/`fanuc-lathe`/`linuxcnc-lathe` mill-turn & sub-spindle post-processor, LF-only zero-timestamp `K-08 3×` SHA-256 `EQ-CAM-011`)*
  - `packages/cam/src/turning/millturn-backplot.ts` *(`[NEW]` — pure-TS independent 4-axis+sub FK parser, gouge/across-flats auditor & `8/8` interlock verifier; **ZERO imports from `millturn-post.ts`!** `EQ-CAM-011`)*
  - `packages/cam/tests/turning/millturn-cy.test.ts` *(`[NEW]` — pure-TS, `0` OCCT imports, `>= 92%` V8 lines, `>= 70%` local Stryker)*
  - `packages/cam/tests/turning/millturn-post-backplot.test.ts` *(`[NEW]` — pure-TS 3-dialect post, FK back-plot, `K-08 3×`, `8/8` tamper traps, `0` OCCT imports, `>= 92%` V8 lines, `>= 70%` local Stryker)*
  - `packages/cam/tests/turning/millturn-brep.test.ts` *(`[NEW]` — OCCT B-Rep solid -> `extractTurningProfileFromBRep` -> mill-turn + sub-spindle -> back-plot, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-b.md` *(`[NEW]`)*
- **Strictly Forbidden:** Every existing file in the repo — specifically `packages/cam/src/turning/index.ts`, `packages/cam/src/index.ts`, `packages/cam/src/library/tool-library.ts`, `packages/cam/src/turning/turning-*.ts`, `packages/cam/{stryker.config.json,vitest.stryker.config.ts,package.json}`, `packages/kernel/**`, `packages/{interchange,leather,horology,assembly,app}/**`, `.github/**`, `scripts/**`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 033` §3, `R24` §3.2–§3.3/§4.1/§5, `A17` §3.2/§4, and Track B's exact new-files-only allowlist above, build the complete headless pure-TS **`H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM** engine (`millturn-{schema,cy,post,backplot}.ts`) and split pure-TS / OCCT B-Rep test suites passing every horology (`0.1 µm` watch winding stem) & industrial (`1 µm` flanged coupling) analytical gate, all **`8 / 8` adversarial tamper traps** (`Brief H17-T3` Option B `Trap B1`–`Trap B4`), **`>= 92%` V8 lines**, **`>= 70%` local Stryker (`0` `RuntimeError`s)**, **`P-13 = 0`**, and **`P-18 <= 488,000 B`** (Target `<= 485,500 B`, `+0 B` WASM at `4,633,543 B`), passing **`H17-T1` + `H17-T3`**.

## Technical Specification

1. **`packages/cam/src/turning/millturn-schema.ts` (`[NEW]`, Pure-TS, `<= 300 LOC`):**
   - Implement exact `R24` §3.2 types & frozen `OR-08` `sourceTag: 'reference-default'` preset catalogs: `MILLTURN_MACHINE_PRESETS` (`haas-st10y-millturn`, `fanuc-0itf-swiss-sub`, `linuxcnc-cy-millturn`) and `LIVE_TOOL_PRESETS` (axial/radial live endmills, drills, & slotting saws for horology & industrial scales).
   - Export strict pure validators throwing existing `CamValidationError` codes from `../library/tool-library.js` (**NEVER** invent `'ENVELOPE_EXCEEDED'` — use **`'KINEMATICS_LIMIT_EXCEEDED'`** for `hasYAxis: false`, `|Y_c| + W/2 > yTravelHalfMm`, C-axis pole-speed / sub-spindle collision violations, and `'INVALID_OPERATION'` / `'INVALID_TOOL_GEOMETRY'` / `'INVALID_STOCK'` / `'UNSUPPORTED_DIALECT_FEATURE'` for geometry/tool/dialect rejections!).

2. **`packages/cam/src/turning/millturn-cy.ts` (`[NEW]`, Pure-TS, `<= 680 LOC`, `EQ-CAM-010`):**
   - Implement exact `R24` §3.3 functions:
     - `computePolarInterpolationPoint(xcMm, ycMm, prevCDeg?)` — continuous angular unwinding eliminating $\pm 180^\circ$ wrap jumps.
     - `computePolarMinSafeRadiusMm(feedMmPerMin, maxCAxisDegPerMin)` — $R_{\min} = \max(0.05\text{ mm}, F / \omega_{C,\max,\text{rad/min}})$.
     - `computePolygonAcrossFlatsVertices(sides, acrossFlatsMm, toolRadiusMm, startAngleDeg?)` — $N \in \{2, 4, 6, 8\}$, offset apothem $a_{\text{off}} = AF/2 + R_t$, analytic flat midpoint error `<= 1e-12 mm`.
     - `generateCPolarPolygonOp(...)` — `M05` main stop -> C-axis engage -> live spindle -> `G98`/`G94` -> `G112`/`G12.1` (or chord-subdivided `X-C` for LinuxCNC with $\delta_{\text{chord}} = R(1 - \cos(\Delta C/2)) \le \varepsilon_{\text{profile}}$) -> balanced `G113`/`G13.1` cancel before retract!
     - `generateAxialBoltCircleOp(...)` & `generateRadialCrossDrillOp(...)` — mandatory `M05` -> C-axis -> index $C_k$ -> C-brake clamp -> `G98`/`G94` peck drill ($Q_{\text{peck}} \le 2.5 D_t$) -> retract -> C-brake unclamp!
     - `generateYAxisSlotOp(...)` — `G17` (`face-xy`) / `G19` (`radial-yz`), rejecting `hasYAxis === false` or $|Y_c| + W/2 > Y_{\text{half,max}}$ with `CamValidationError('KINEMATICS_LIMIT_EXCEEDED', ...)`!
     - `computeSwissSubSpindleTransferKinematics(...)` & `generateSwissSubSpindleTransferOp(...)` — enforces $Z_{\text{partCut}} \ge Z_{\text{chuck}}$, $Z_{\text{grip}} - Z_{\text{partCut}} \ge c_{\text{safe}}$, $N_{\text{sync}} \le \min(N_{\max,\text{main}}, N_{\max,\text{sub}})$, synchronized `G199`/`M213` pick-off & parting cutoff, safe `Z2` retract, and `G55` local back-face WCS flip ($Z_{\text{sub}} = L_{\text{part}} - Z_{\text{main}}$) for `back-chamfer` / `back-center-drill` / `back-screw-slot`.
     - `generateMillTurnProgram(input)` — validates and assembles complete `MillTurnProgram` with deterministic timing & diagnostics.

3. **`packages/cam/src/turning/millturn-post.ts` (`[NEW]`, Pure-TS, `<= 360 LOC`, `EQ-CAM-011`):**
   - Implement `postProcessMillTurnProgram(program, options)` across all 3 dialects per `ADR 033` Reconciliation #5 (`R24` §4.1 normative M-codes, all tagged `sourceTag: 'reference-default'`):
     - **`haas-lathe`:** `M154`/`M155` C-axis, `M14`/`M15` C-brake, `M133`/`M134`/`M135` live spindle, `G112`/`G113` polar (`X = 2*X_c`, `C = Y_c`), `G98`, `G199`/`G198` sync, `G55`.
     - **`fanuc-lathe`:** `M28`/`M29` C-axis, `M68`/`M69` C-brake, `M13`/`M14`/`M15` live spindle, `G12.1`/`G13.1` polar (`X = 2*X_c`, `C = Y_c`), `G98`, `M213`/`M214` sync, `G55`.
     - **`linuxcnc-lathe`:** explicit `G7`/`G8`, `G94`/`G95`, chord-subdivided `X-C` moves (`X_dia = 2*R`, `C = deg`), `M3 $1`/`M5 $1` live spindle, `M19` orient, `G55`.
   - Enforce LF-only `\n`, zero timestamps (`K-08` `3×` SHA-256 identical), `G21` (`mm`: `5` dp horology / `4` dp machining) & `G20` (`in`: `6` dp), and explicit `OR-08` `reference-default` dry-run/C-brake/Y-limit/sub-spindle-sync header comments.

4. **`packages/cam/src/turning/millturn-backplot.ts` (`[NEW]`, Pure-TS, `<= 420 LOC`, `EQ-CAM-011` — ZERO Imports from `millturn-post.ts`!):**
   - **Isolation Invariant:** Must have **ZERO imports from `./millturn-post.js`** (matching `turning-backplot.ts:5`).
   - Independently parse raw G/M-code text for all 3 dialects, reconstruct workpiece-frame 4-axis (`X/Y/Z/C`) + sub-spindle (`Z2/C2`) coordinates (inverting diametral `X = 2*X_c` + virtual `C = Y_c` during `G112`/`G12.1` and rotating `(R, C)` on `linuxcnc-lathe`), measure `maxTipErrorMm` (`<= 1e-4 mm` horology / `<= 1e-3 mm` machining), `maxCAxisErrorDeg` (`<= 1e-3 deg`), `maxAcrossFlatsErrorMm`, `maxObservedYAbsMm`, `minObservedZMm`, `gougeCount === 0`, and certify ALL **`8 / 8` Mill-Turn Safety Interlocks**:
     1. `hasSafeMillTurnStartup`
     2. `hasMainSpindleStoppedBeforeLiveEngage`
     3. `hasFeedPerMinuteForLiveTooling`
     4. `hasBalancedPolarModeCancel`
     5. `hasCAxisClampDuringDrillingAndYSlot`
     6. `hasYAxisWithinMachineEnvelope`
     7. `hasSynchronizedSubSpindleTransfer`
     8. `hasZeroCollisionsAndCleanEnd`

5. **Split Pure-TS vs OCCT B-Rep Test Suites (`>= 92%` V8 Lines, `>= 70%` Local Stryker, `P-13 = 0`):**
   - **`packages/cam/tests/turning/millturn-cy.test.ts` (`[NEW]`, `0` OCCT imports):** Import directly from `../../src/turning/millturn-{schema,cy}.js` (since `turning/index.ts` is untouched in Phase 21A!). Prove analytical polar math (`<= 1e-12 mm`), `2`/`4`/`6`/`8`-sided across-flats, continuous unwinding across $\pm 180^\circ$, pole-speed guard, axial BCD, radial cross-drill, Y-axis `G17`/`G19` slot, Swiss sub-spindle `Z_sub = L_part - Z_main` (`<= 1e-6 mm`), and every `CamValidationError('KINEMATICS_LIMIT_EXCEEDED' | ...)` negative control.
   - **`packages/cam/tests/turning/millturn-post-backplot.test.ts` (`[NEW]`, `0` OCCT imports):** Import directly from `../../src/turning/millturn-*.js`. Prove (a) horology winding stem (`Ø2.00 × 12.0 mm`, `0.9000 mm` square `G12.1` + `M213` sub-spindle + back slot, `<= 1e-4 mm`, `8/8` PASS), (b) industrial flanged coupling (`Ø25.0 × 45.0 mm`, `17.000 mm` hex + 4-hole BCD + radial cross-drill + `G19` Y-slot + back chamfer across all 3 dialects in `G21` & `G20`, `<= 1e-3 mm`, `8/8` PASS), (c) `K-08` `3×` SHA-256 determinism & `OR-08` `sourceTag: 'reference-default'`, and (d) **ALL `8 / 8` adversarial tamper traps** (`R24` §5 #3 / `H17-T3` Option B `Trap B1`–`Trap B4`) proving each single-defect mutation fails `verifyMillTurnBackPlot` on its exact flag or tolerance!
   - **`packages/cam/tests/turning/millturn-brep.test.ts` (`[NEW]`, OCCT B-Rep):** Build real OCCT revolved solids (`HG-2` watch winding stem & industrial flanged shaft) -> `extractTurningProfileFromBRep` -> `generateMillTurnProgram` -> `postProcessMillTurnProgram` -> `verifyMillTurnBackPlot` (`8/8 PASS`, `0` gouges, `P-13 = 0` after teardown!).

## Non-Goals
- Do not edit ANY existing file in the repo (`packages/cam/src/turning/index.ts`, `packages/cam/src/library/tool-library.ts`, `packages/cam/stryker.config.json`, `packages/cam/vitest.stryker.config.ts`, `.github/**`, `packages/kernel/**`, `packages/app/**`, `docs/manual/**`, `wasm/**`).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/cam/tests/turning/millturn-cy.test.ts packages/cam/tests/turning/millturn-post-backplot.test.ts packages/cam/tests/turning/millturn-brep.test.ts
# Run local Stryker against millturn-schema/cy & millturn-post/backplot confirming >= 70% kill rate & 0 RuntimeErrors
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-b.md` recording V8 line coverage (`>= 92%`), local Stryker kill rates (`>= 70%`, `0` `RuntimeError`s) & runtimes for both future shards (`cam-millturn-cy`, `cam-millturn-post-backplot`), horology & industrial specimen errors, all `8/8` tamper-trap proofs, `K-08 3×` hashes, `P-13 = 0`, and exact `P-18` bytes (`<= 488,000 B`, `+0 B` WASM). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H17` `H17-T1` + `H17-T3` Option B `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify`, `npm run test:coverage` (`>= 92%` V8 lines on all 4 new pure-TS modules), local Stryker (`>= 70%` kill rate, `0` `RuntimeError`s), horology (`<= 1e-4 mm`, `<= 1e-3 deg`) & industrial (`<= 1e-3 mm`, `<= 1e-3 deg`) 3-dialect + `G21`/`G20` proofs, `K-08 3×` SHA-256, `millturn-brep.test.ts` (`P-13 = 0`), and `node scripts/check-bundle-size.mjs` (`<= 488,000 B` App JS [Target `<= 485,500 B`], `3` `.js`, `4,633,543 B` `+0 B` WASM) all pass; certified by **both `@jay` and `@hamilton` (`H17-T1`, `H17-T3` Option B)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git status` / `git diff --name-only origin/main..HEAD` proves **100% strictly NEW files** inside Track B's 8 allowlisted paths (`Track A ∩ Track B = ∅`, `0` edits to existing files), `millturn-backplot.ts` has **zero imports** from `millturn-post.ts`, `boundaries.test.ts` passes `5/5`, and all built-in presets carry `sourceTag: 'reference-default'`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Negative controls prove (a) `hasYAxis: false`, `|Y| + W/2 > yTravelHalfMm`, `AF >= stockOdMm`, `sides = 5`, and `Z_partCut < chuckClearanceZMm` or collet/blade overlap throw `CamValidationError('KINEMATICS_LIMIT_EXCEEDED' | 'INVALID_OPERATION')` with zero silent clamping; and (b) all `8 / 8` adversarial G-code tamper traps fail `verifyMillTurnBackPlot` on their exact interlock or tolerance check.
