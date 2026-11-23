# SJ Cad — Live Browser QA, Watchable Playwright & GitHub Actions CI Guide

Operator and agent quick reference implementing [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](../decisions/009-live-browser-and-ci-verification.md).

---

## 1. Layer 1 — Deterministic Headless Gate (Always Required)

Every slice must pass the full headless gate with zero weakened tolerances, zero skipped tests, and zero console/page/WebGL errors:

```bash
npm run verify
```

Runs `typecheck` (all 5 tsconfigs) -> `test:unit` (headless Vitest kernel suite) -> `build` (Vite production bundle) -> `test:e2e` (headless Chromium + SwiftShader WebGL against `vite preview` on `http://127.0.0.1:4173`).

---

## 2. Layer 2a — Live-Cursor Hands-On Playtest (`/browser` Subagent)

Required on every **UI-touching** slice (explicitly marked `N/A (kernel-only slice)` on pure kernel slices). Uses Antigravity's built-in `browser` subagent so you can watch a visible cursor drive the live 3D workbench in the side-panel browser without stealing OS mouse or keyboard focus.

### Run Locally
1. Build and start the production preview server (strictly bound to `127.0.0.1:4173`):
   ```bash
   npm run build
   npm run preview --workspace=@sjcad/app
   ```
   *(Or for rapid UI iteration: `npm run dev`.)*
2. Invoke Antigravity's `browser` subagent (`/browser`) against `http://127.0.0.1:4173` to exercise the slice's key interactive flows (e.g., create primitive -> adjust parameters -> commit -> Undo -> Redo -> verify 3D viewport rendering, 0 console/page/WebGL errors, and capture a screenshot).
3. Verify the returned `BROWSER_HOST_FACTS` origin/screenshot evidence and stop the preview server cleanly once finished.

---

## 3. Layer 2b — Watchable Local Playwright Replays (Opt-In)

Headless `npm run test:e2e` and `npm run verify` remain untouched (`headless: true`). To watch the automated Playwright suite click through the workbench locally with slow-motion pacing:

```bash
# Default headed replay (slowMo = 250 ms)
npm run test:e2e:watch

# Slower replay for close visual inspection (slowMo = 500 ms)
SJCAD_PW_SLOWMO=500 npm run test:e2e:watch

# Interactive Playwright UI Mode (timeline scrubber, DOM snapshots, step-by-step replay)
npm run test:e2e:ui
```

### Arch / Omarchy Wayland Note
- On Wayland hosts where `WAYLAND_DISPLAY` is set and `DISPLAY` is unset, `packages/app/playwright.config.ts` automatically appends `--ozone-platform-hint=auto` **only when `SJCAD_PW_HEADED=1` / `true`**.
- Headed Chromium requires access to the host Wayland display socket (run directly in your desktop terminal, or with sandbox bypass when invoked by an agent). Headless `npm run test:e2e` and `npm run verify` keep the exact 5 SwiftShader WebGL launch flags and run cleanly inside sandboxes and headless Linux CI.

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
