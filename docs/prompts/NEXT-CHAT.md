# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #24 `HARDEN-3` `aac2a6f` & PR #23 `HARDEN-4` `49cf82c`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `HANDSON-1a` — Headed-Chromium Real-Input Hands-On Harness + `M1`/`M2` Golden Visual Scripts

You are operating as the **SJ Cad Primary Coordinator** executing **`HANDSON-1a`** from clean `main` (`aac2a6f` + close-out docs commit — `5/9` ADR `013` hardening slices merged!):

- **Slice Brief:** `docs/prompts/queued-handson-1a.md`
- **Target Git Branch:** `feat/handson-1a-harness-and-m1-m2`
- **Classification:** `UI-touching` (adds Layer 2 scripted hands-on visual verification harness & `M1`/`M2` goldens; executes real headed Chromium runs on desktop)
- **ADR `013` Metric Exit Gates:** **`Q-05`** (scripts `01-workbench-m1` & `02-sketcher-m2` `100%` `PASS` within `threshold: 0.15` / `maxDiffPixelRatio: 0.005`, `0` `window.__` hooks, every pixel check proved able to fail when drawn blank via `--prove-failure`, every golden read at full size by the primary high-reasoning model — NEVER `flash`/`flash_lite`), **`E-05`** (`0` console/page/WebGL errors), **`Q-04`** (`0` ESLint errors/warnings), **`P-18`** (`0 B` production bundle bloat).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(absorb PR #19 `9aadafc` live-watch & remote-capture hands-on rules; move PR #19 note to Processed only once absorbed into both `HANDSON-1a` and `HANDSON-1b` or keep active for `HANDSON-1b`; open Defects #1–#4 remain queued for `@planner` triage before ADR `013` hold lift)*
4. `docs/decisions/013-test-strength-gates.md` (§6 Scripted Hands-On Visual Verification — Amending ADR 009 Layer 2, §8, §9 `Q-05`, Defect-Discovery Rule)
5. `docs/handoffs/LIVE-TESTING-GUIDE.md`
6. `docs/prompts/queued-handson-1a.md`

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/handson-1a-harness-and-m1-m2`.
2. Build `packages/app/handson/harness.ts` & wire `"test:handson"` / `"test:handson:prove-failure"` in root + `@sjcad/app` `package.json` (plus `.gitignore` for `packages/app/handson-artifacts/`):
   - Launch **headed Chromium** against real `vite preview` (`http://127.0.0.1:4173`, `1280×720`, `deviceScaleFactor: 1`, `--ozone-platform-hint=auto` on Wayland, zero `ydotool`/`wtype`; run outside sandbox for Wayland socket access).
   - Implement PR #19 live-watch & remote-capture ergonomics: `SJCAD_HANDSON_SLOWMO` (default `250` ms; `--fast` or `0` disables), shared `smoothMoveAndClick`/`smoothDrag` (`steps: 12`), live stdout step narration, `document.title` updates (zero DOM/viewport pixel mutation), optional `SJCAD_HANDSON_PAUSE_MS`, live PNG writes to `packages/app/handson-artifacts/<script-id>/<step-id>.png`, `--trace` (`trace.zip`), optional `--video` guarded by Playwright `ffmpeg` presence check, and clean headless `ci` guard (`BLOCKED (no desktop display)` when neither `WAYLAND_DISPLAY` nor `DISPLAY` is set).
   - Enforce **zero `window.__*` hooks / zero Worker RPC bypasses** statically across `packages/app/handson/scripts/*.handson.ts`.
   - Implement `pixelmatch` / Playwright screenshot comparison (`threshold: 0.15`, `maxDiffPixelRatio: 0.005`), explicit `PASS` / `FAIL` / `NEW` / `BLOCKED` status classification, `--prove-failure` negative-control blank-draw mode, and markdown report skeleton output.
3. Author & run committed numbered scripts (`5–7` high-value checkpoints each so total PNG reads stay ~10–14 within the 70% context ceiling):
   - `docs/handson/scripts/01-workbench-m1.md` + `packages/app/handson/scripts/01-workbench-m1.handson.ts`
   - `docs/handson/scripts/02-sketcher-m2.md` + `packages/app/handson/scripts/02-sketcher-m2.handson.ts`
4. Run `--prove-failure` in headed desktop Chromium and confirm **every single step's pixel check FAILS** when drawn blank (`diffRatio > maxDiffPixelRatio`).
5. Run `npm run test:handson` to capture initial `NEW` PNGs; read **every single PNG at full size via `read_file` on the primary high-reasoning model** (NEVER `flash`), record concrete per-step visual verdicts in `docs/handson/reports/<YYYY-MM-DD>-handson-1a-<commit>.md`, copy approved PNGs into `docs/handson/goldens/{01-workbench-m1,02-sketcher-m2}/`, commit them in a dedicated `golden(01-02): approve initial M1/M2 hands-on baselines — visually inspected full-size` commit, and re-run `npm run test:handson` proving **100% `PASS`** (`0` `NEW`, `0` `FAIL`, `0` console/page/WebGL errors).
6. Update `docs/handoffs/LIVE-TESTING-GUIDE.md` & `docs/prompts/03-builder-session-template.md` Layer 2 references; keep **zero edits to `packages/app/src/**` or `packages/kernel/src/**`** (log any discovered visual/UI bug via Defect-Discovery Rule).
7. **Layer 1 & Layer 3:** Run full `npm run verify` (confirm `0` ESLint errors/warnings under `eslint.config.mjs`, `0` skipped tests, `P-18` `0 B` bundle bloat, `12/12` headless E2E), certify with `@verifier` (on primary model — never `flash`), open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
8. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-handson-1a.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`HANDSON-1b`** (`docs/prompts/queued-handson-1b.md`), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
