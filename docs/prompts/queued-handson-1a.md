# Queued Builder Prompt — `HANDSON-1a` (Hands-On Real-Input Visual Harness + `M1`/`M2` Scripts)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§6 Scripted Hands-On Visual Verification — Amending ADR 009 Layer 2, §8, §9 `Q-05`), `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/handoffs/LIVE-TESTING-GUIDE.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HANDSON-1a` (Hands-On Real-Input Harness, Negative-Control Failure Proofs, & Scripts `01-workbench-m1` / `02-sketcher-m2`)
- **Target Git Branch:** `feat/handson-1a-harness-and-m1-m2` (create from green `main` after `HARDEN-4` merges)
- **Slice Classification:** `UI-touching` (adds the Layer 2 hands-on visual verification harness and first golden scripts; executes real headed Chromium runs on desktop)
- **ADR `013` Metric Exit Gates:** **`Q-05`** (scripts `01`–`02` `100%` PASS within `threshold: 0.15` / `maxDiffPixelRatio: 0.005`, `0` `window.__` hooks, every pixel check proved able to fail when blank, every golden visually read at full size by primary reasoning model), **`E-05`** (`0` console/page/WebGL errors).

## Goal
Based on the repository context and ADR `013` §6 above, build SJ Cad's scripted hands-on visual verification harness (`packages/app/handson/` + `npm run test:handson`), write and execute committed numbered scripts `01-workbench-m1` (`M1` workbench/primitives/ViewCube/Undo/STEP) and `02-sketcher-m2` (`M2` 2D sketcher/constraints/inline dimensions/Extrude/Revolve) driven strictly by real mouse and keyboard input in a headed Chromium window (zero `window.__` hooks, zero API shortcuts), prove every pixel check fails when drawn blank (`--prove-failure`), approve the initial goldens by reading every PNG at full size on the primary model (never `flash`), and wire the protocol into Layer 2 docs (`LIVE-TESTING-GUIDE.md` & `03-builder-session-template.md`).

## Exact Scope & File Plan
### 1. Hands-On Visual Harness (`packages/app/handson/` & Root `package.json`)
- `packages/app/handson/harness.ts` (NEW):
  - Launches **headed Chromium** against real `vite preview` (`http://127.0.0.1:4173`, `1280×720`, `deviceScaleFactor: 1`, `--ozone-platform-hint=auto` on Wayland, preserving ADR `009` §4 non-goal — zero `ydotool`/`wtype`). Note: agent-invoked headed runs require host Wayland socket access (`/run/user/<uid>/wayland-1`, i.e., `BypassSandbox: true`).
  - **Live-Watchable Desktop & Remote-Visibility Ergonomics (ADR `013` §6):**
    - Defaults to watchable desktop pacing (`SJCAD_HANDSON_SLOWMO`, default `250` ms; `--fast` or `SJCAD_HANDSON_SLOWMO=0` disables delay), exports a shared `smoothMoveAndClick(page, locator)` / `smoothDrag(...)` helper using multi-step pointer travel (`steps: 12`), prints live step status lines to stdout, updates `document.title` (window titlebar only — zero viewport/DOM mutation), and honors optional `SJCAD_HANDSON_PAUSE_MS` (default `0`).
    - Always writes each step's full-size PNG live to `packages/app/handson-artifacts/<script-id>/<step-id>.png` (gitignored) as each step completes so remote operators can inspect progress immediately; supports `--trace` (Playwright `context.tracing.start({ screenshots: true, snapshots: true })` -> `packages/app/handson-artifacts/<script-id>/trace.zip`, zero extra binaries) and optional `--video` (checks whether Playwright `ffmpeg` is installed first and logs `npx playwright install ffmpeg` cleanly instead of crashing if absent).
  - **Headless / `ci` Honesty Guard:** If neither `WAYLAND_DISPLAY` nor `DISPLAY` is set (e.g., headless `ci` host), logs `BLOCKED (no desktop display)` cleanly without fabricating passes.
  - Strictly enforces **zero `window.__*` test hooks**: runs a static lint/assertion check failing immediately if any `packages/app/handson/scripts/*.handson.ts` references `window.__` or bypasses UI via synthetic Worker RPCs.
  - Captures settled full-viewport PNG per numbered step and compares against `docs/handson/goldens/<script-id>/<step-id>.png` using `pixelmatch` (or Playwright screenshot comparator) with `threshold: 0.15`, `maxDiffPixelRatio: 0.005`.
  - Classifies every step cleanly as `PASS`, `FAIL` (writes actual + diff PNGs to `packages/app/handson-artifacts/` — gitignored), `NEW` (missing golden — never silently passed!), or `BLOCKED`.
  - **`--prove-failure` Negative-Control Mode:** Blanks/hides the rendered target (e.g., clears/hides `#viewport-canvas` or compares against blank initial viewport) for each step's pixel check and asserts that the comparator **FAILS** (`diffRatio > maxDiffPixelRatio`) — proving every pixel check catches a blank/broken view.
  - Emits structured per-step markdown skeleton for `docs/handson/reports/<YYYY-MM-DD>-<slice>-<commit>.md`.
- Root `package.json` & `packages/app/package.json`: add `"test:handson"` and `"test:handson:prove-failure"` (plus devDependencies `pixelmatch`/`pngjs` if needed outside Playwright test runner — verify minimal footprint; zero production bundle impact!). Add `packages/app/handson-artifacts/` to `.gitignore`.

### 2. Committed Scripts, Goldens & Reports (`docs/handson/` & `packages/app/handson/scripts/`)
- `docs/handson/scripts/01-workbench-m1.md` + `packages/app/handson/scripts/01-workbench-m1.handson.ts` (NEW):
  - Numbered steps covering `M1`: blank workbench ready state -> create `Box` (`50×40×30 mm`) via ribbon + PropertyManager keyboard entry + commit -> create `Cylinder` -> orbit/ViewCube face click (`Front`/`Iso`) -> `Undo` & `Redo` -> display unit toggle (`mm`/`in`/`mm`) -> STEP export trigger. Every step lists Action, Expected On-Screen View, and observable State Check.
- `docs/handson/scripts/02-sketcher-m2.md` + `packages/app/handson/scripts/02-sketcher-m2.handson.ts` (NEW):
  - Numbered steps covering `M2`: enter Sketch on `XY` Origin plane via real click -> draw rectangle with real pointer drag/clicks -> apply/edit inline dimension via real double-click + keyboard -> Finish Sketch -> `Extrude` solid via ribbon + PropertyManager -> create second sketch + `Revolve` -> `Undo`/`Redo`.
- `docs/handson/goldens/01-workbench-m1/*.png` & `docs/handson/goldens/02-sketcher-m2/*.png`:
  - Approved **only** after: (a) `--prove-failure` proves every step's pixel check fails when drawn blank, and (b) **the primary high-reasoning model reads every single PNG at full size via `read_file`** (NEVER `flash` or `flash_lite`!).
  - Committed in a dedicated commit whose message explicitly reads `golden(01-02): approve initial M1/M2 hands-on baselines — visually inspected full-size`.
- `docs/handson/reports/<YYYY-MM-DD>-handson-1a-<commit>.md` (NEW):
  - Per-step table + written visual verdict for every single step citing exact rendered elements, negative-control failure-proof diff ratio, and final re-run `PASS` diff ratio.
- Update `docs/handoffs/LIVE-TESTING-GUIDE.md` & `docs/prompts/03-builder-session-template.md` Layer 2 section to reference ADR `013` §6 scripted hands-on verification.

## Non-Goals (Anti-Scope-Drift)
- Do not write `M3.1c-1`, `INFRA-PERSIST-1`, or `M3.1c-2` scripts yet (those belong to `HANDSON-1b` to stay safely under the 70% context ceiling).
- Do not remove or weaken existing headless Playwright E2E specs under `packages/app/e2e/`.
- Do not modify `packages/app/src/` or `packages/kernel/src/` runtime behavior (follow Defect-Discovery Rule below).
- Do not use `ydotool`, `wtype`, or `window.__*` hooks.

## Defect-Discovery Rule
If a hands-on script or full-size screenshot inspection reveals a real UI/rendering defect on `main`, record it as `FAIL` in the report with exact step ID and visual evidence (do not hide it by loosening tolerance or editing app logic silently) so `@planner` queues a fix slice.

## Zero-Compaction Context Budget Rule
- Target **50–65% context** (hard ceiling: **70% context**). Keep each script to **5–7 high-value visual checkpoints** (~10–14 total full-size PNG reads across `01` + `02`) so every single golden is genuinely inspected at full size without crowding context.

## Execution & Verification Protocol
1. Create/switch to `feat/handson-1a-harness-and-m1-m2` from green `main`.
2. Build the harness and scripts `01` & `02` (zero `window.__` hooks, real mouse/keyboard input only).
3. Run `--prove-failure` against real `vite preview` in headed desktop Chromium — verify every single step's pixel check FAILS on blank draw.
4. Run `npm run test:handson` to capture initial `NEW` screenshots; read **every single PNG at full size** via `read_file` on the primary model, record concrete per-step verdicts, copy approved PNGs into `docs/handson/goldens/`, commit goldens with explicit `golden(...)` commit message, then re-run `npm run test:handson` proving **100% PASS** (`0` console/page/WebGL errors).
5. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle` `P-18`, headless `test:e2e`). Confirm `0` bundle bloat and `0` skipped tests.
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
7. Invoke `@verifier` (on primary model — never `flash`) to audit `git diff`, zero `window.__` compliance, blank-draw proofs, and per-step report; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-handson-1a.md`, and emit copy-ready next-chat prompt for `HANDSON-1b`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Real Input & Negative-Control Proof):** Scripts `01` & `02` execute via real pointer/keyboard input in headed desktop Chromium with `0` `window.__` hooks, `--prove-failure` confirms every pixel check fails when drawn blank, and final rerun reports `100%` `PASS` (`0` `NEW`, `0` `FAIL`, `0` console/page/WebGL errors).
- **Check 2 (Full-Size Inspection & Golden Governance):** Every golden PNG under `docs/handson/goldens/{01-workbench-m1,02-sketcher-m2}/` was inspected at full size by the primary model, committed in an explicit `golden(...)` commit, and documented with per-step verdicts in `docs/handson/reports/`; headless `ci` guard honestly reports `BLOCKED (no desktop display)` without breaking `npm run verify`.
- **Check 3 (Layer 1/3, Audit & Handoff):** `npm run verify` and Layer 3 GitHub Actions CI pass with `P-18` PASS and `NORTH-STAR.md` byte-identical; `@verifier` certifies `PASS`; session completes below 70% context with handoff report and next-chat prompt.
