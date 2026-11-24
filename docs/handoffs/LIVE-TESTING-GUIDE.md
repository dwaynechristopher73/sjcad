# SJ Cad — Live Browser QA, Watchable Playwright & GitHub Actions CI Guide

Operator and agent quick reference implementing [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](../decisions/009-live-browser-and-ci-verification.md).

---

## 1. Layer 1 — Deterministic Headless Gate (Always Required)

Every slice must pass the full headless gate with zero weakened tolerances, zero skipped tests, and zero console/page/WebGL errors:

```bash
npm run verify
```

Runs `typecheck` (all 7 workspace packages including `tsconfig.handson.json`) -> `lint` (`eslint . --max-warnings=0`) -> `test:unit` (all 7 workspace packages) -> `build` (Vite production bundle) -> `check:bundle` (`P-18` Brotli gate) -> `test:e2e` (headless Chromium + SwiftShader WebGL against `vite preview` on `http://127.0.0.1:4173`).

---

## 2. Layer 2a — Scripted Hands-On Visual Verification (ADR 013 §6) & Live Remote Viewing

Required on every **UI-touching** slice (explicitly marked `N/A (kernel-only slice)` on pure kernel slices).

### A. Scripted Hands-On Runner (`npm run test:handson`, shipped in `HANDSON-1a`)
- Drives the production-built app (`vite preview` on `http://127.0.0.1:4173`, `1280×720`, `deviceScaleFactor: 1`) in **headed Chromium** with real mouse/keyboard input only (`0` `window.__*` test hooks, statically enforced before browser launch) and pixel-diff golden verification (`pixelmatch`, `threshold: 0.15`, `maxDiffPixelRatio: 0.005`).
- **Committed Specs, Drivers, Goldens & Reports:**
  - Human-readable numbered specs: `docs/handson/scripts/<NN>-<slug>.md`
  - Executable drivers: `packages/app/handson/scripts/<NN>-<slug>.handson.ts`
  - Approved goldens: `docs/handson/goldens/<script-id>/<step-id>.png` (committed only after `--prove-failure` + full-size primary-model visual inspection via `read_file` with an explicit `golden(<script-id>): approve|update ...` commit message)
  - Per-PR visual reports: `docs/handson/reports/<YYYY-MM-DD>-<slice>-<commit>.md`
- **Common Commands:**
  ```bash
  # Prove every pixel check fails when drawn blank (mandatory negative control)
  npm run test:handson:prove-failure

  # Run all scripts with watchable 250 ms slowMo pacing (default)
  npm run test:handson

  # Run a single script at full speed with Playwright trace capture
  npm run test:handson -- --script=01 --fast --trace

  # Optional 1 s pause per checkpoint for close visual inspection
  SJCAD_HANDSON_PAUSE_MS=1000 npm run test:handson
  ```
- **Live Desktop Pacing:** Defaults to `SJCAD_HANDSON_SLOWMO=250` ms with smooth pointer travel (`steps: 12`), live terminal step output, and browser titlebar (`document.title`) narration so you can watch every click, drag, sketch, and 3D orbit on screen (`--fast` or `SJCAD_HANDSON_SLOWMO=0` runs at full speed; `SJCAD_HANDSON_PAUSE_MS=1000` adds a 1 s pause at each checkpoint).
- **Headless / `ci` Honesty Guard:** When neither `WAYLAND_DISPLAY` nor `DISPLAY` is set (e.g., headless GitHub Actions `ubuntu-latest`), `npm run test:handson` exits cleanly (`0`) with recorded status `BLOCKED (ci host: no desktop display)` without fabricating a pass or breaking `npm run verify`.
- **Remote Visibility (When Working Away From the Physical Desktop):**
  - Every step writes its full-size live PNG immediately to `packages/app/handson-artifacts/<script-id>/<step-id>.png` (gitignored).
  - Pass `-- --trace` to record a Playwright Trace (`trace.zip` with screenshot filmstrip & DOM timeline; zero extra binaries required; inspect with `npx playwright show-trace <path>`).
  - Optional `-- --video` records `1280×720` `.webm` video (requires one-time `npx playwright install ffmpeg`; the harness checks for `ffmpeg` before enabling so missing binaries never crash a run).
  - During Swarm runs, workers save full-size screenshots in their `<appData>/brain/<conversation-id>/` directory and emit `Screenshot: <absolute-path> | <caption>` lines so the Swarm UI Overview renders a live screenshot timeline.

### B. Ad-Hoc Live Remote Playtest (`/browser` Subagent)
When you are working remotely and want to watch an agent interact with the live 3D workbench directly inside Antigravity without needing physical Wayland screen access:
1. Build and start the production preview server (strictly bound to `127.0.0.1:4173`):
   ```bash
   npm run build
   npm run preview --workspace=@sjcad/app
   ```
   *(Or for rapid UI iteration: `npm run dev`.)*
2. Invoke Antigravity's `browser` subagent (`/browser`) against `http://127.0.0.1:4173` to exercise interactive flows with a live visible cursor and host-verified screenshots.
3. Stop the preview server cleanly once finished.

---

## 3. Layer 2b — Watchable Local Playwright Replays (Available Today, Opt-In)

Headless `npm run test:e2e` and `npm run verify` remain untouched (`headless: true`). To watch the automated Playwright suite click through the workbench live with slow-motion pacing:

```bash
# Default headed replay (slowMo = 250 ms)
npm run test:e2e:watch

# Watch a single spec live
npm run test:e2e:watch -- e2e/workbench.spec.ts

# Slower replay for close visual inspection (slowMo = 500 ms)
SJCAD_PW_SLOWMO=500 npm run test:e2e:watch

# Interactive Playwright UI Mode (timeline scrubber, DOM snapshots, step-by-step replay)
npm run test:e2e:ui
```

### Arch / Omarchy Wayland & Sandbox Note
- On Wayland hosts where `WAYLAND_DISPLAY` is set and `DISPLAY` is unset, `packages/app/playwright.config.ts` automatically appends `--ozone-platform-hint=auto` **only when `SJCAD_PW_HEADED=1` / `true`**.
- **Important (Terminal Sandbox vs. Wayland Socket):** Inside Antigravity's default terminal sandbox, `/run/user/<uid>/wayland-1` is not mounted, so headed Chromium cannot open a visible window on your screen until the command runs outside the sandbox (`BypassSandbox: true`) or directly in your desktop terminal. Clicking **"Always Allow"** once on `npm run test:e2e:watch` (and `npm run test:handson` once built) allows agents to launch live desktop test windows without re-prompting. Headless `npm run test:e2e` and `npm run verify` keep the exact 5 SwiftShader WebGL launch flags and run cleanly inside headless Linux CI.

---

## 4. Layer 3 — Real GitHub Actions CI (`gh` CLI + `workflow_dispatch`)

`.github/workflows/ci.yml` (`SJ Cad Verification Gate`) runs on `push` / `pull_request` to `main`/`master` and supports manual branch dispatch via `workflow_dispatch:`.

### One-Time Host Setup (Arch / Omarchy)
```bash
sudo pacman -S github-cli
gh auth login
```

### Agent Preflight (Always Run Before `gh` Commands)
```bash
command -v gh && gh auth status
```
If `gh` is missing, unauthenticated, or network access is unavailable, stop and record `Layer 3 GitHub Actions CI: BLOCKED — <exact host reason>` in the session handoff report. Never fabricate CI results.

### Trigger, Watch & Merge Workflow
```bash
# 1. Push your feature branch
git push -u origin feat/<milestone>-<slice>

# 2. Trigger real GitHub Actions CI on the feature branch
gh workflow run "SJ Cad Verification Gate" --ref feat/<milestone>-<slice>

# 3. Watch the latest workflow run to completion
gh run watch

# 4. Inspect failed job logs if any step fails
gh run view --log-failed

# 5. Open a Pull Request once Layer 1–3 are green
gh pr create --base main --head feat/<milestone>-<slice> --fill
```
