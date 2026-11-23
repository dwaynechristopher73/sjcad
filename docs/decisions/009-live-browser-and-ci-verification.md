# ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Cross-Cutting Engineering Infrastructure (`feat/infra-live-qa-and-ci`, sequenced immediately after `M2.1` and before `M2.2` / `M2.3a`–`M2.3b`)
- **Depends On:**
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)
  - [ADR 003: Hybrid Workbench UI, Z-Up Coordinate Convention & Multi-Primitive Feature Tree](./003-workbench-ui.md)
  - [ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture](./004-autonomous-workflow-and-domain-architecture.md)
- **Grounded In:** Verified host inspection (`Arch/Omarchy`, Wayland `WAYLAND_DISPLAY=wayland-1`, `DISPLAY` unset, `/usr/bin/chromium`, GitHub remote `dwaynechristopher73/sjcad`), `packages/app/playwright.config.ts`, `.github/workflows/ci.yml`, `.agents/agents/verifier.md`, and operational findings from [2026-11-22-m2-1.md](../handoffs/sessions/2026-11-22-m2-1.md).

---

## Context

SJ Cad's headless verification gate (`npm run verify`) already validates strict TypeScript compilation, headless Vitest kernel tests, Vite production bundling, and headless Chromium Playwright E2E tests. As SJ Cad enters heavy interactive CAD workbench development (Milestone 2.3+ 2D Sketcher, Surfacing, Assemblies, Horology, and Multi-Axis CAM), headless assertions alone are not sufficient for two user needs:

1. **Live Visual Hands-On UI Visibility:** Watching an agent interact with the real 3D CAD workbench with a visible cursor, inspecting layout/rendering/WebGL behavior visually, and optionally watching automated Playwright click-throughs on desktop without breaking headless CI determinism.
2. **Real GitHub Actions CI Verification:** Triggering, watching, and verifying real `.github/workflows/ci.yml` runs on feature branches and Pull Requests before merging to `main`, while handling missing local CLI prerequisites (`gh`) or sandbox network restrictions honestly without stalling or fabricating CI passes.
3. **Subagent Tool Boundary Clarity:** During Slice `M2.1`, `@verifier` operated in a read-only environment without shell execution (`2026-11-22-m2-1.md` §2). The verification protocol must state clearly how Builder runtime verification and `@verifier` audit combine without ambiguity.

---

## Decisions

### 1. Three-Layer QA & Verification Architecture

Every SJ Cad slice is classified as either **kernel-only** (no user-facing UI/Viewport/Worker behavior changes) or **UI-touching** (any change to `packages/app` UI, viewport, Worker protocol, or interactive E2E flows), and must satisfy the exact applicable layers below:

| Layer | Name & Mechanism | Applicability | Strict Contract |
| :--- | :--- | :--- | :--- |
| **Layer 1** | **Deterministic Headless Verification (`npm run verify`)** | **Mandatory on every slice** | Must pass 100% headless: all tsconfigs (`typecheck`), Vitest unit/golden tests (`test:unit`), Vite production build (`build`), and headless Playwright E2E (`test:e2e`, 0 console/page/WebGL errors). Tolerances are never weakened and tests are never skipped. |
| **Layer 2** | **Live Visual Hands-On Browser QA + Watchable E2E** | **Mandatory on every UI-touching slice; explicit `N/A (kernel-only slice)` on kernel-only slices** | (a) **Live Playtest:** Start local `vite preview` (`127.0.0.1:4173`) or `vite dev` and delegate an interactive hands-on playtest to Antigravity's built-in `browser` subagent (`/browser`), driving a live visible cursor in the side-panel browser without stealing OS mouse/keyboard focus. Verify key user flows, 3D viewport rendering, 0 console/page/WebGL errors, and host-verified screenshot evidence.<br>(b) **Watchable Local E2E (Opt-In):** Provide `npm run test:e2e:watch` (headed Chromium + configurable `slowMo`) and `npm run test:e2e:ui` (Playwright UI Mode) driven strictly by opt-in env vars (`SJCAD_PW_HEADED=1`, `SJCAD_PW_SLOWMO=250`) with Wayland-safe `--ozone-platform-hint=auto` only when headed. Headless `npm run verify` remains untouched. |
| **Layer 3** | **Real GitHub Actions CI Gate (`gh` CLI + `.github/workflows/ci.yml`)** | **Mandatory before PR merge to `main`** | Add `workflow_dispatch:` to `.github/workflows/ci.yml` so real GitHub Actions checks can run on any `feat/<milestone>-<slice>` branch before PR creation as well as on `push`/`pull_request` to `main`. Agents run a fast preflight (`command -v gh && gh auth status`) before attempting `gh pr create` / `gh workflow run` / `gh run watch`. |

### 2. Host-Prerequisite & Sandbox Honesty Protocol (Layer 3 & Wayland Headed Runs)
- **GitHub CLI (`gh`) Prerequisite:** On this host, `gh` is not installed by default. One-time operator setup is:
  ```bash
  sudo pacman -S github-cli && gh auth login
  ```
- **Network Sandbox Approval:** Pushing branches and invoking `gh` commands require network access outside the standard command sandbox (explicit user approval).
- **Zero Fabrication Rule:** If `gh` is not installed, not authenticated, or network access is declined, the Builder and `@verifier` must record `Layer 3 GitHub CI: BLOCKED (reason)` in the session handoff report rather than hanging, retrying blindly, or claiming CI passed.
- **Wayland Headed Playwright Note:** On Wayland (`WAYLAND_DISPLAY` set, `DISPLAY` unset), headed Chromium requires Wayland display access (and may require running outside the default sandbox when invoked by an agent). Headless `npm run test:e2e` / `npm run verify` must continue working inside headless Linux CI and local sandboxes with SwiftShader flags unchanged.

### 3. Builder vs. `@verifier` Execution Boundary
- **Builder** executes Layer 1 (`npm run verify`), Layer 2 (`browser` subagent live visual playtest on UI-touching slices), and Layer 3 (`gh` preflight / CI watch when available), capturing exact pass/fail counts, timing, and host-verified screenshot paths.
- **`@verifier`** independently audits `git diff`, invariants (`01-sjcad-invariants.md`), `NORTH-STAR.md` compliance, headless kernel isolation, undo/redo coverage, handle-leak assertions, and Layer 1–3 evidence.
  - When `@verifier` has shell access, it independently re-runs `npm run verify`.
  - When `@verifier` operates in a read-only subagent environment (as observed in `M2.1`), it explicitly labels its report as static diff/contract verification paired with Builder-executed Layer 1–3 logs rather than misreporting shell execution.

### 4. Explicit Non-Goals
- No OS-level desktop mouse/keyboard automation (`ydotool`, `wtype`, X11/Wayland input synthesis) — SJ Cad is 100% browser-rendered, so Antigravity's `browser` subagent covers the full interactive surface safely without hijacking user focus.
- No mandatory third-party marketplace plugins (e.g., `chrome-devtools-plugin` remains optional) and no local Docker `act` emulation of GitHub Actions.
- Live visual playtesting augments—and never replaces—deterministic Vitest and headless Playwright assertions.

---

## Consequences
- **Positive:** Immediate live visual feedback with a visible cursor on every UI slice (`M2.3a` onward, plus `M1` smoke verification right away); opt-in watchable slow-motion Playwright replays locally; real GitHub Actions CI dispatch on feature branches; honest handling of missing host tools and read-only subagent boundaries.
- **Trade-offs:** Adds one small, bounded infrastructure slice (`feat/infra-live-qa-and-ci`, ~25–40% context) between `M2.1` and `M2.2` before committing to heavier UI slices.
