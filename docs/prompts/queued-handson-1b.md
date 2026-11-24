# Queued Builder Prompt — `HANDSON-1b` (`M3.1c-1` / `INFRA-PERSIST-1` / `M3.1c-2` Scripts & Full Regression)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§6 Scripted Hands-On Visual Verification, §9 `Q-05`), `docs/decisions/009-live-browser-and-ci-verification.md`
4. Reference prior slice: `docs/handoffs/sessions/*-handson-1a.md`, `packages/app/handson/harness.ts`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HANDSON-1b` (Milestone 3 Hands-On Visual Scripts `03`–`05` + Full `01`–`05` Regression Gate)
- **Target Git Branch:** `feat/handson-1b-m3-scripts-and-regression` (create from green `main` after `HANDSON-1a` merges)
- **Slice Classification:** `UI-touching` (adds committed hands-on visual scripts for all remaining shipped Milestone 3 flows and verifies full `01`–`05` regression on desktop headed Chromium)
- **ADR `013` Metric Exit Gates:** **`Q-05`** (`100%` PASS across all 5 milestone scripts `01`–`05`, `0` `window.__` hooks, every new pixel check proved able to fail when blank, every new golden visually read at full size by primary reasoning model), **`E-05`** (`0` console/page/WebGL errors).

## Goal
Based on the repository context and ADR `013` §6 above, add committed numbered hands-on scripts `03-dressing-m3-1c1` (Fillet/Chamfer/Shell/Boolean via real 3D pointer picking), `04-persistence-timeline` (Save/Open `.sjcad.json`, Autosave indicator, Feature Suppress & Timeline Rollback drag/click), and `05-construct-patterns-loft-sweep-m3-1c2` (3D DatumPlane/DatumAxis visualization, Sketch-on-DatumPlane, Mirror, Linear/Circular Pattern, Loft & Sweep), prove every new pixel check fails when drawn blank (`--prove-failure`), approve every new golden by reading it at full size on the primary model, and rerun **every script `01` through `05`** verifying `100%` PASS before merge.

## Exact Scope & File Plan
### Committed Scripts, Goldens & Reports (`docs/handson/` & `packages/app/handson/scripts/`)
All scripts MUST use real mouse/pointer & keyboard events via the harness's smooth pointer travel (`steps: 12`), live terminal/`document.title` step narration, and per-step live PNG / `--trace` capture in headed desktop Chromium (`BypassSandbox: true` on Wayland when agent-invoked) with **zero `window.__*` test hooks** and **zero synthetic RPC calls**:
1. `docs/handson/scripts/03-dressing-m3-1c1.md` + `packages/app/handson/scripts/03-dressing-m3-1c1.handson.ts` (NEW — 4–5 visual checkpoints):
   - Create base box -> open `SOLID → MODIFY → Fillet` -> pick visible 3D edge with real mouse click -> commit Fillet -> apply `Chamfer` -> apply `Shell` (pick top face visually) -> `Boolean` subtract/join + `Undo`/`Redo`.
2. `docs/handson/scripts/04-persistence-timeline.md` + `packages/app/handson/scripts/04-persistence-timeline.handson.ts` (NEW — 4–5 visual checkpoints):
   - Build multi-feature part -> verify autosave status pill -> trigger FeatureManager suppress toggle (`tree-suppress-*`) & confirm solid updates visually -> move interactive Timeline Rollback bar -> confirm rolled-back state visually -> restore rollback & verify `.sjcad.json` Save/New/Open round-trip visually.
3. `docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md` + `packages/app/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.handson.ts` (NEW — 5–6 visual checkpoints):
   - Create offset `DatumPlane` (verify translucent cyan 3D plane quad) -> create `DatumAxis` (verify directional axis + arrowhead) -> Sketch on DatumPlane + `Loft` -> `LinearPattern` / `Mirror` (verify multi-body rendered result) -> verify `SOLID` ribbon horizontal scroll clearance at narrow width if included in script.
4. `docs/handson/goldens/{03-dressing-m3-1c1,04-persistence-timeline,05-construct-patterns-loft-sweep-m3-1c2}/*.png`:
   - Approved ONLY after `--prove-failure` proves every new check fails on blank draw AND the primary reasoning model inspects every new PNG at full size via `read_file`.
   - Committed in an explicit `golden(03-05): approve initial M3 hands-on baselines — visually inspected full-size` commit.
5. `docs/handson/reports/<YYYY-MM-DD>-handson-1b-<commit>.md` (NEW):
   - Complete per-step table covering **all 5 scripts (`01` through `05`)**, recording negative-control failure-proof ratios for `03`–`05`, full-size primary-model visual verdicts for every new golden, and final `100%` PASS regression proof across `01`–`05`.

## Non-Goals (Anti-Scope-Drift)
- Do not modify goldens for `01-workbench-m1` or `02-sketcher-m2` (they must pass as untouched regressions!).
- Do not modify `packages/app/src/` or `packages/kernel/src/` runtime behavior (record any discovered visual bug per Defect-Discovery Rule).
- Do not run visual inspection on `flash` or `flash_lite`.

## Defect-Discovery Rule
If any hands-on step in `03`–`05` (or regression rerun of `01`–`02`) reveals a real UI/rendering defect, record it honestly as `FAIL` with full-size visual evidence in the report and stop/handoff for `@planner` to queue a fix slice — never weaken `maxDiffPixelRatio` or `threshold`.

## Zero-Compaction Context Budget Rule
- Target **50–65% context** (hard ceiling: **70% context**). Keep total new visual checkpoints across `03`–`05` to **13–16 crisp high-signal steps** so every full-size PNG inspection fits cleanly inside budget.

## Execution & Verification Protocol
1. Create/switch to `feat/handson-1b-m3-scripts-and-regression` from green `main` (post-`HANDSON-1a`).
2. Author scripts `03`–`05` (markdown spec + executable `.handson.ts` drivers, zero `window.__` hooks).
3. Run `--prove-failure` on `03`–`05` confirming every new pixel check FAILS when drawn blank.
4. Capture `NEW` screenshots for `03`–`05`, inspect every new PNG at full size via `read_file` on the primary model, commit approved goldens in an explicit `golden(03-05): ...` commit, and rerun **ALL 5 scripts (`01`–`05`)** via `npm run test:handson` proving **100% PASS** with `0` console/page/WebGL errors.
5. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle` `P-18`, headless `test:e2e`).
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
7. Invoke `@verifier` (on primary model) to audit `git diff`, zero `window.__` hooks, blank-draw proofs, and full `01`–`05` per-step report; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-handson-1b.md`, and emit copy-ready next-chat prompt for `PERF-1a`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Full `M1`–`M3.1c-2` Hands-On Coverage):** Scripts `01`–`05` cover every shipped user flow on `main` using real mouse/keyboard input with `0` `window.__` hooks, every new check in `03`–`05` is proved able to fail when blank, and full rerun `01`–`05` reads `100%` `PASS` (`0` `NEW`, `0` `FAIL`, `0` console/page/WebGL errors).
- **Check 2 (Golden & Regression Integrity):** `01`–`02` goldens remain byte-identical, all `03`–`05` goldens were read at full size by the primary model and committed with an explicit `golden(03-05): ...` message, and `docs/handson/reports/` records per-step verdicts for every step.
- **Check 3 (Layer 1/3, Audit & Handoff):** `npm run verify` and Layer 3 GitHub Actions CI pass with `NORTH-STAR.md` byte-identical; `@verifier` certifies `PASS`; session completes below 70% context with handoff report and next-chat prompt.
