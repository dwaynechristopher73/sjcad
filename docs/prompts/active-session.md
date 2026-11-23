# Active Next Session Prompt — Infrastructure Slice `infra/live-qa-and-ci`: 3-Layer Live Visual QA, Watchable Playwright & GitHub Actions CI

> **Status:** READY TO RUN NOW in a fresh Gemini coding session (immediately following completed Slice `M2.1` `be858e8` / `d0137e3`, ahead of `M2.2`).
> **Goal:** Wire ADR 009's 3-layer verification harness — opt-in Wayland-safe watchable Playwright scripts, `workflow_dispatch:` GitHub Actions CI trigger, updated `@verifier` / Builder templates, and `LIVE-TESTING-GUIDE.md` — plus run a real Layer 2 live visual `browser` subagent smoke playtest on the M1 workbench while keeping `npm run verify` 100% headless and green.

---

## Copy-Ready Prompt (Paste into Your Next Fresh Gemini Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/009-live-browser-and-ci-verification.md` (and `002-app-stack.md`, `004-autonomous-workflow-and-domain-architecture.md`)
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`
5. Target existing files to inspect before editing:
   - `packages/app/playwright.config.ts`
   - `package.json`
   - `packages/app/package.json`
   - `.github/workflows/ci.yml`
   - `.agents/agents/verifier.md`
   - `docs/prompts/03-builder-session-template.md`
   - `docs/handoffs/SESSION-REPORT-TEMPLATE.md`

- **Active Slice ID:** `infra/live-qa-and-ci`
- **Target Git Branch:** `feat/infra-live-qa-and-ci` (branch from current verified HEAD containing `M2.1` and `ADR 009`)
- **Slice Classification:** Infrastructure & UI-Harness (Layer 1 headless gate + Layer 2 live visual browser smoke playtest + Layer 3 `gh` preflight)

## Goal
Based on the repository context and ADR 009 above, implement the 3-layer QA and CI infrastructure cleanly across Playwright config, npm scripts, GitHub Actions workflow, agent templates, and operator docs, then verify Layer 1 (`npm run verify` 100% headless & green), Layer 2 (live visible-cursor `browser` subagent playtest against `http://127.0.0.1:4173`), and Layer 3 (honest `gh` CLI preflight reporting) with zero regressions and zero changes to CAD kernel or UI feature behavior.

## Exact Scope & File Plan
### 1. Watchable Local Playwright Config & Scripts (`packages/app` + root)
- **`packages/app/playwright.config.ts`:**
  - Preserve `headless: true` as the default so `npm run verify` and GitHub Actions CI stay 100% headless and deterministic.
  - Read optional env vars:
    - `SJCAD_PW_HEADED`: truthy when `'1'` or `'true'` (case-insensitive) -> sets `headless: false`.
    - `SJCAD_PW_SLOWMO`: parsed as a finite non-negative integer in ms (default `250` when `SJCAD_PW_HEADED` is enabled, `0` / omitted when headless).
  - Keep existing SwiftShader WebGL launch args for headless runs unchanged. When headed (`headless: false`), append `--ozone-platform-hint=auto` (Wayland-safe on Arch/Omarchy where `WAYLAND_DISPLAY` is set and `DISPLAY` is unset) and apply `slowMo` inside `launchOptions` so the user can watch automated clicks and viewport drags smoothly.
  - Keep `webServer.command` (`npm run build && npm run preview`), `baseURL` (`http://127.0.0.1:4173`), `workers: 1`, and `retries: 0` intact.
- **`packages/app/package.json`:**
  - Add:
    - `"test:e2e:watch": "SJCAD_PW_HEADED=1 SJCAD_PW_SLOWMO=${SJCAD_PW_SLOWMO:-250} playwright test"` (or a cross-shell clean equivalent that works in bash/Linux and preserves default `250` ms slowMo)
    - `"test:e2e:ui": "playwright test --ui"`
  - Leave `"test:e2e": "playwright test"` untouched.
- **`package.json` (root):**
  - Add:
    - `"test:e2e:watch": "npm run test:e2e:watch --workspace=@sjcad/app"`
    - `"test:e2e:ui": "npm run test:e2e:ui --workspace=@sjcad/app"`
  - Leave `"verify"` (`npm run typecheck && npm run test:unit && npm run build && npm run test:e2e`) completely unchanged.

### 2. GitHub Actions CI Trigger (`.github/workflows/ci.yml`)
- Add `workflow_dispatch:` under `on:` (preserving existing `push` and `pull_request` triggers on `[main, master]`, concurrency group, Node 22 setup, `npm ci`, Playwright install, `npm run verify`, and failure report upload).

### 3. Autonomous Verification Templates & Guide (`.agents/` & `docs/`)
- **`.agents/agents/verifier.md`:**
  - Update the verifier instructions to enforce ADR 009's 3-layer checklist:
    - Layer 1 (`npm run verify`): run directly when shell tools are available; if operating in a read-only subagent environment without shell tools, explicitly state that runtime verification was audited from Builder logs alongside a full static `git diff` / contract / tolerance / boundary audit.
    - Layer 2 (UI-touching slices): verify host-verified `browser` subagent playtest evidence (flows exercised, 0 console/page/WebGL errors, screenshot evidence); accept explicit `N/A (kernel-only slice)` on pure kernel slices.
    - Layer 3 (PR merge gate): verify GitHub Actions CI status (`gh run watch` / PR check green) or confirm honest `BLOCKED` status if `gh` CLI is missing/unauthenticated on the host.
- **`docs/prompts/03-builder-session-template.md`:**
  - Add a **Slice Classification** line (`kernel-only | UI-touching`) and integrate ADR 009's Layer 1 / Layer 2 / Layer 3 checklist into `Execution & Verification Protocol` and `Definition of Done`, including explicit instructions for invoking the `browser` subagent against `http://127.0.0.1:4173` on UI slices and running `command -v gh && gh auth status` before any `gh` commands.
- **`docs/handoffs/SESSION-REPORT-TEMPLATE.md`:**
  - Add concise fields under Section 2 (`Verification Gate Results`) for `Layer 2 Live Browser Playtest` (`PASS` + screenshot/flows or `N/A (kernel-only)`) and `Layer 3 GitHub Actions CI` (`PASS` run URL/ID or `BLOCKED — <exact host reason>`).
- **`docs/handoffs/LIVE-TESTING-GUIDE.md` (Create):**
  - Concise, copy-ready operator reference covering:
    1. **Layer 2 Live-Cursor Hands-On Playtest (`/browser`):** How to launch/test `npm run preview` (`http://127.0.0.1:4173`) inside Antigravity's side-panel browser without stealing OS mouse/keyboard focus.
    2. **Watchable Automated Playwright Locally:** `npm run test:e2e:watch`, `SJCAD_PW_SLOWMO=500 npm run test:e2e:watch`, and `npm run test:e2e:ui` (including the Arch/Omarchy Wayland note).
    3. **Layer 3 Real GitHub Actions CI (`gh` CLI):** One-time install/auth (`sudo pacman -S github-cli && gh auth login`), pushing a feature branch, triggering `gh workflow run "SJ Cad Verification Gate" --ref <branch>`, watching with `gh run watch`, inspecting failures with `gh run view --log-failed`, and creating PRs with `gh pr create`.

## Non-Goals (Anti-Scope-Drift)
- Do not modify any files under `packages/kernel/` or `packages/app/src/` or `packages/app/e2e/` (zero CAD logic or UI feature edits in this slice).
- Do not implement any `M2.2` profile extraction, OCCT extrude/revolve, or `FeatureNode` changes.
- Do not install third-party npm packages, browser extensions/plugins, Docker `act`, or OS-level mouse automation (`ydotool`/`wtype`).
- Do not weaken tolerances, change `npm run verify` away from headless mode, or fabricate `gh` CI / Wayland headed test results.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **25–40% context**.
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop edits immediately, commit clean WIP (`wip(infra-live-qa): checkpoint`), write a handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-infra-live-qa-and-ci.md`, and stop cleanly.

## Execution & Verification Protocol
1. Create/switch to branch `feat/infra-live-qa-and-ci` from current HEAD.
2. Apply the scoped edits to `packages/app/playwright.config.ts`, `packages/app/package.json`, `package.json`, `.github/workflows/ci.yml`, `.agents/agents/verifier.md`, `docs/prompts/03-builder-session-template.md`, `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and `docs/handoffs/LIVE-TESTING-GUIDE.md`.
3. **Layer 1 Gate:** Run `npm run verify` (`typecheck`, `test:unit`, `build`, headless `test:e2e`) and confirm 100% pass with zero regressions (`26` Vitest passed, `2` Playwright passed, `5/5` tsconfigs green).
4. **Layer 2 Live Visual Smoke Playtest:**
   - Start `npm run preview --workspace=@sjcad/app` as a background daemon (`IsDaemon: true`, `http://127.0.0.1:4173`).
   - Invoke the built-in `browser` subagent (Model `"flash"`) to open `http://127.0.0.1:4173`, verify the 3D CAD workbench renders cleanly, click to create a Cylinder or Sphere via the ribbon + PropertyManager, commit it, trigger Undo and Redo, check for 0 console/page/WebGL errors, and capture a screenshot.
   - Stop the preview daemon cleanly after the `browser` subagent completes, and verify the result against `BROWSER_HOST_FACTS`.
   - Also inspect/smoke-check `SJCAD_PW_HEADED=1` configuration parsing cleanly (if the sandbox blocks the Wayland display socket during `test:e2e:watch`, document that exact host observation honestly in the handoff report rather than claiming headed rendering passed inside the sandbox).
5. **Layer 3 GitHub CI Preflight:** Run `command -v gh && gh auth status` (do not install packages or modify host OS). Record the exact result (`READY` or `BLOCKED — gh CLI not installed/authenticated`) in the handoff report.
6. Invoke `@verifier` to audit `git diff` against ADR 009, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
7. Commit verified changes on `feat/infra-live-qa-and-ci`, update `docs/handoffs/CURRENT-STATE.md`, and write `docs/handoffs/sessions/<YYYY-MM-DD>-infra-live-qa-and-ci.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Determinism & Zero Regression):** `npm run verify` passes 100% headless (`5/5` tsconfigs, `26` Vitest, Vite production build, `2` Playwright E2E) with zero changes to `packages/kernel/` or `packages/app/src/`.
- **Check 2 (Layer 2 Live Browser Evidence):** The `browser` subagent completes an interactive click-through of `http://127.0.0.1:4173` (create primitive -> commit -> undo -> redo) with host-verified `BROWSER_HOST_FACTS` origin + screenshot and 0 console/page/WebGL errors, and the preview daemon is cleanly terminated afterward.
- **Check 3 (Honesty & Scope Guard):** `.github/workflows/ci.yml` includes `workflow_dispatch:`, `@verifier` audits the diff cleanly, and the session handoff report (`docs/handoffs/sessions/<YYYY-MM-DD>-infra-live-qa-and-ci.md`) reports exact `gh` preflight and Wayland headed smoke status honestly without fabricating unavailable host checks.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Sequenced `infra/live-qa-and-ci` right after completed Slice `M2.1` (`be858e8` / `d0137e3`) and ahead of `M2.2` / `M2.3a`–`M2.3b` so live visual QA and GitHub CI dispatch are active before any further UI work.
  - Incorporated the real-world operational finding from `2026-11-22-m2-1.md` (read-only `@verifier` subagent environment) directly into ADR `009` and the `.agents/agents/verifier.md` update task so future slices never hit verifier protocol confusion.
  - Scoped `packages/app/playwright.config.ts` changes strictly behind opt-in env vars (`SJCAD_PW_HEADED`, `SJCAD_PW_SLOWMO`) so headless CI (`npm run verify`) stays bit-for-bit identical in determinism and speed.
  - Kept the Builder slice compact (`~25–40%` context) with zero edits to CAD source code (`packages/kernel/` or `packages/app/src/`), preserving our pre-staged `M2.2` blueprint ready to emit immediately once this infra slice commits.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Layer 1 Determinism & Zero Regression, Layer 2 Live Browser Evidence, and Honesty & Scope Guard).
