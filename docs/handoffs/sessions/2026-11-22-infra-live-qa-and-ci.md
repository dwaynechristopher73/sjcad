# Session Handoff Report — `2026-11-22-infra-live-qa-and-ci`

- **Slice ID & Branch:** `infra/live-qa-and-ci` (`feat/infra-live-qa-and-ci`, branched from `30b64da`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~32%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `1315abe` (`chore(infra): add ADR 009 3-layer QA, watchable Playwright, and CI dispatch`)
- **North Star Alignment Check:** `PASS`

## 1. Completed Deliverables
- **Modified `packages/app/playwright.config.ts`:**
  - Added strict-TS env-var parsers `parseHeadedFlag` (`SJCAD_PW_HEADED`: `'1'` or `'true'`, trimmed, case-insensitive) and `parseSlowMoMs` (`SJCAD_PW_SLOWMO`: finite non-negative integer in ms, defaulting to `250` when headed and omitted when headless).
  - Preserved default `headless: true`, the exact 5 SwiftShader WebGL launch args for headless runs, `baseURL: 'http://127.0.0.1:4173'`, `workers: 1`, `retries: 0`, and `webServer` (`npm run build && npm run preview`).
  - Appends Wayland-safe `--ozone-platform-hint=auto` and applies `launchOptions.slowMo` strictly when `SJCAD_PW_HEADED` is enabled.
- **Modified `packages/app/package.json` & root `package.json`:**
  - Added `test:e2e:watch` (`SJCAD_PW_HEADED=1 SJCAD_PW_SLOWMO=${SJCAD_PW_SLOWMO:-250} playwright test`) and `test:e2e:ui` (`playwright test --ui`) in `@sjcad/app` and corresponding root workspace forwarding scripts.
  - Left `test:e2e` and `verify` completely untouched.
- **Modified `.github/workflows/ci.yml`:**
  - Added `workflow_dispatch:` under `on:` while preserving `push`/`pull_request` on `[main, master]`, concurrency cancellation, Node 22, `npm ci`, Playwright Chromium installation, `npm run verify`, and failure report artifact upload.
- **Modified `.agents/agents/verifier.md`:**
  - Updated verifier protocol to enforce ADR 009's 3-layer verification checklist (Layer 1 direct run vs. explicit read-only static diff audit paired with Builder logs, Layer 2 host-verified `browser` subagent evidence or explicit `N/A (kernel-only slice)`, and Layer 3 real GitHub CI status or honest `BLOCKED` reporting).
- **Modified `docs/prompts/03-builder-session-template.md`:**
  - Added `Slice Classification` (`kernel-only | UI-touching`) and embedded ADR 009 Layer 1 / Layer 2 / Layer 3 steps and binary DoD checks.
- **Modified `docs/handoffs/SESSION-REPORT-TEMPLATE.md`:**
  - Added explicit Section 2 fields for `Layer 1`, `Layer 2 Live Browser Playtest`, and `Layer 3 GitHub Actions CI`.
- **Created `docs/handoffs/LIVE-TESTING-GUIDE.md`:**
  - Added copy-ready operator reference covering Layer 1 (`npm run verify`), Layer 2a (`/browser` subagent against `http://127.0.0.1:4173`), Layer 2b (watchable local Playwright + Arch/Omarchy Wayland note), and Layer 3 (`gh` CLI install/auth, preflight, `workflow_dispatch`, `gh run watch`, `gh run view --log-failed`, and `gh pr create`).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Independent Verifier Audit (`verifier` swarm helper, board #5):** `PASS` — Audited all 8 scoped files against ADR 009, `NORTH-STAR.md`, `01-sjcad-invariants.md`, and `docs/prompts/active-session.md`; confirmed zero edits to `packages/kernel/`, `packages/app/src/`, `packages/app/e2e/`, or `package-lock.json`; independently re-ran `tsc --noEmit` (5/5 tsconfigs), `vitest run` (6/6 files, 26/26 passed, 1.25s), and 7/7 `playwright.config.ts` env-var parsing cases.
- **Layer 1 (`npm run verify` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`5/5` tsconfigs — `@sjcad/kernel` `tsconfig.json`, `tsconfig.test.json`; `@sjcad/app` `tsconfig.json`, `tsconfig.worker.json`, `tsconfig.e2e.json`)
  - `npm run test:unit`: `PASS` (`26` passed, `0` failed, `0` skipped across `6` test files in `982ms`)
  - `npm run build`: `PASS` (`vite build` succeeded cleanly in `1.60s`)
  - `npm run test:e2e`: `PASS` (`2` passed in `8.3s`, `0` console/page/WebGL errors)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0`): `PASS` (unchanged kernel suites passing)
  - `SJCAD_PW_HEADED` / `SJCAD_PW_SLOWMO` Config Parsing Smoke Check: `PASS` (verified 6/6 Builder cases + 7/7 Verifier cases via Node import plus `SJCAD_PW_HEADED=1 playwright test --list` discovering 2 tests in 2 files). Note: live Wayland headed rendering of `npm run test:e2e:watch` was not invoked inside the agent sandbox (requires host Wayland display socket as documented in ADR 009 §2 and `LIVE-TESTING-GUIDE.md`).
- **Layer 2 (Live Browser Playtest — UI-Touching / Infra Smoke):** `PASS` (executed by `@coordinator` via Antigravity's built-in `browser` subagent against `infra-builder`'s live `npm run preview --workspace=@sjcad/app` daemon on `http://127.0.0.1:4173`, verified via `BROWSER_HOST_FACTS`, board #9; swarm workers do not expose `invoke_subagent`, so `@coordinator` ran the live cursor playtest while `infra-builder` hosted and cleanly terminated the preview daemon afterward).
  - `visited_origins`: `http://127.0.0.1:4173` (`blocked_origins: none`)
  - Flows exercised: initial `READY` (`Box 1`, `24000.00 mm³`, `12 tris / 24 verts`, `WebGL OK (0)`) -> opened `Cylinder` PropertyManager + translucent amber preview -> committed `Cylinder 1 (R10 × H30 mm)` (`Vol 33424.78 mm³`, `408 tris / 426 verts`, `2` features) -> `Undo` (`Box 1`, `24000.00 mm³`) -> `Redo` (`Cylinder 1`, `33424.78 mm³`).
  - Errors: `0` console errors, `0` page errors, `0` WebGL errors (`WebGL OK (0)`), `0` failed HTTP requests.
  - Host-verified screenshot: `/home/dac/.gemini/antigravity/brain/51650ae4-05ac-4381-8400-9e809c9c681f/browser_evidence/613b842e-f9f7-428d-bea0-c54c254c7859/final_step_12.png`
- **Layer 3 (GitHub Actions CI — PR Merge Gate Preflight):** `READY` (`command -v gh && gh auth status` with host/mise access resolved `/home/dac/.local/share/mise/installs/gh/latest/gh_2.105.0_linux_amd64/bin/gh`, logged in as `dwaynechristopher73` via keyring with scopes `gist, read:org, repo, workflow`). Note: inside the default sandbox (`BypassSandbox: false`), `~/.local/share/mise` is unmounted so `gh` and `npm` require unsandboxed host execution. Branch was intentionally not pushed per slice brief.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Referenced:** `docs/decisions/009-live-browser-and-ci-verification.md` (and `002`, `004`).
- **Host Tooling & Sandbox Observations:**
  1. **Host `gh` & `npm` via `mise`:** Both `npm` and `gh` (`v2.105.0`) are installed via `mise` under `~/.local/share/mise/...`, while `/usr/bin/node` is available natively. Standard sandbox mode hides `~/.local/share/mise`, so `npm run verify` and `gh auth status` require unsandboxed execution (or PATH access to `mise`) on this host.
  2. **Swarm Worker `browser` Subagent Boundary:** Swarm workers do not expose `invoke_subagent`, so Layer 2 live visible-cursor `browser` playtests in swarm mode should either be delegated to `@coordinator` against the worker's live `vite preview` server (as verified cleanly in this slice) or run by the coordinator during landing.

## 4. Remaining Work
- None for Slice `infra/live-qa-and-ci`. Branch `feat/infra-live-qa-and-ci` is ready for coordinator merge/landing and optional GitHub Actions `workflow_dispatch` verification upon push.

## 5. Recommendations for `@planner`
- Proceed immediately to queued **Milestone 2 Slice `M2.2`** (`feat/m2-2-profiles-and-extrude-revolve`: DCEL Closed-Loop Profile Extraction, OCCT Wire/Face/Extrude/Revolve/Booleans, `DocumentSession` dependency graph, and minimal `packages/app` exhaustiveness shims), keeping Layer 2 marked `N/A (kernel-only slice)` unless user-facing UI behavior changes.
- Once `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (`d86ddf6`) is landed, use its `faceGroups` (`faceHash` vs `faceIndex`) and SVG overlay / latest-wins drag protocol contracts to emit `M2.3a` and `M2.3b` prompts with Layer 2 live browser playtest mandatory on both UI slices.
