# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #21 `HARDEN-2` `b4a51a0` & PR #22 `INFRA-BENCH-2` `b21d1e3`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `HARDEN-4` — Workspace ESLint `^9` + `typescript-eslint@^8` Gate in `npm run verify`

You are operating as the **SJ Cad Primary Coordinator** executing **`HARDEN-4`** from clean `main` (`b21d1e3` + close-out docs commit):

- **Slice Brief:** `docs/prompts/queued-harden-4.md`
- **Target Git Branch:** `feat/harden-4-eslint-verify-gate`
- **Classification:** `kernel-only` (static lint tooling & zero-behavior-change baseline only; ADR `009` / `013` Layer 2 explicitly `N/A (no UI behavior change)`)
- **ADR `013` Metric Exit Gate:** **`Q-04`** (`0` new errors/warnings above tracked baseline; **`< 15 s`** `npm run lint` runtime inside `npm run verify`).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(ingest any `Pending Injected Notes`; note open Defects #1–#3 for `@planner` triage)*
4. `docs/decisions/013-test-strength-gates.md` (§5, §8, §9 `Q-04`, Defect-Discovery Rule)
5. `docs/prompts/queued-harden-4.md`
6. `docs/handoffs/sessions/2026-11-24-harden-2.md` & `docs/handoffs/sessions/2026-11-24-infra-bench-2.md`

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/harden-4-eslint-verify-gate`.
2. Install `eslint@^9`, `@eslint/js@^9`, and `typescript-eslint@^8` in root `package.json` / `package-lock.json` (verify zero vulnerabilities & zero duplicate `vite`/`vitest` majors).
3. Author root Flat Config `eslint.config.mjs` covering all 7 workspace packages (`packages/*/src/**/*.ts`, `packages/*/tests/**/*.ts`, `packages/app/e2e/**/*.ts`, `packages/app/handson/**/*.ts`, `scripts/**/*.mjs`, `packages/kernel/scripts/**/*.mjs`), ignoring `**/dist/**`, `**/coverage/**`, `**/playwright-report/**`, `**/test-results/**`, `.corpus-cache/**`, `.stryker-tmp/**`, `node_modules/**`.
   - Benchmark `projectService: true` type-aware rules (`no-floating-promises`, `no-misused-promises`) vs syntax-only speed and keep `npm run lint` strictly **`< 15 s`** on desktop.
   - Capture any pre-existing violations cleanly in `eslint.baseline.mjs` with exact counts and commit SHA — **zero edits to `packages/*/src/**`** (zero runtime behavior change). Record any real newly discovered bug in `docs/prompts/INBOX.md` per ADR `013` Defect-Discovery Rule.
4. Wire `"lint": "eslint ."` into root `package.json` and place it in `"verify"` immediately after `"typecheck"`:
   `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e`
5. Prove negative control (introduce a temporary lint error, confirm `npm run lint` exits non-zero, then revert cleanly).
6. **Layer 1:** Run full `npm run verify` + `npm run test:coverage` — confirm `7/7` typecheck, `npm run lint` `< 15 s`, `300/300` Vitest tests (`0` skipped), `P-18` `0 B` bundle bloat, `12/12` Playwright E2E (`0` console/page/WebGL errors).
7. **Layer 2:** Record `N/A (no UI behavior change)`.
8. **Independent Verification & Layer 3 CI:** Certify with `@verifier` (confirming `git diff packages/*/src/` is empty, `< 15 s` lint timing, clean baseline accounting, and byte-identical `NORTH-STAR.md`), open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
9. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-harden-4.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`HARDEN-3`** (`docs/prompts/queued-harden-3.md` — already unblocked because `INFRA-BENCH-2` is merged!) + optional tiny `@planner`-triaged hardening defect fix slice (`Defects #1–#3`) if appropriate, then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
