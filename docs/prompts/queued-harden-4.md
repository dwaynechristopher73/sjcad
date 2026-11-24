# Queued Builder Prompt — `HARDEN-4` (Workspace ESLint + `typescript-eslint` Gate in `verify`)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§5, §8, §9 `Q-04`), `docs/decisions/009-live-browser-and-ci-verification.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-4` (ESLint `^9` + `typescript-eslint@^8` Flat Config Wired Into `npm run verify` — Reordered Before `HARDEN-3`, `HANDSON-1a`, `PERF-1` So All New Hardening/Perf Code Is Linted Immediately)
- **Target Git Branch:** `feat/harden-4-eslint-verify-gate` (create from green `main` after `HARDEN-2` merges)
- **Slice Classification:** `kernel-only` (static lint tooling & zero-behavior-change baseline only; ADR `009` Layer 2 explicitly `N/A (no UI behavior change)`)
- **ADR `013` Metric Exit Gates:** **`Q-04`** (`0` new errors/warnings above tracked baseline, `< 15 s` lint runtime inside `npm run verify`).

## Goal
Based on the repository context and ADR `013` §5 above, add ESLint `^9` (`eslint`, `@eslint/js`) and `typescript-eslint@^8` using root Flat Config (`eslint.config.mjs`) covering all 7 workspace packages (`packages/*/src/**`, `packages/*/tests/**`, `packages/app/e2e/**`, `scripts/**`), wire `npm run lint` into `npm run verify`, and baseline existing pre-hardening violations cleanly so this slice introduces **zero runtime behavior changes**.

## Exact Scope & File Plan
### 1. Linter Dependencies & Flat Config (Disjoint Ownership)
- Root `package.json` & `package-lock.json`:
  - Add devDependencies: `eslint@^9`, `@eslint/js@^9`, `typescript-eslint@^8`.
  - Add `"lint": "eslint ."` (and optional `"lint:report"` if generating violation inventory).
  - Wire `"lint"` into `"verify"` immediately after `"typecheck"`:
    `"verify": "npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle && npm run test:e2e"`
- `eslint.config.mjs` (NEW):
  - Covers `packages/*/src/**/*.ts`, `packages/*/tests/**/*.ts`, `packages/app/e2e/**/*.ts`, `packages/app/handson/**/*.ts`, `scripts/**/*.mjs`, `packages/kernel/scripts/**/*.mjs`.
  - Ignores `**/dist/**`, `**/coverage/**`, `**/playwright-report/**`, `**/test-results/**`, `.corpus-cache/**`, `.stryker-tmp/**`, `node_modules/**`.
  - Enables `js.configs.recommended` + `tseslint.configs.recommended` (plus high-signal bug-catching rules such as `eqeqeq`, `no-constant-condition`, `@typescript-eslint/no-unused-vars`, and type-aware rules like `no-floating-promises` / `no-misused-promises` via `projectService: true` ONLY if total `npm run lint` runtime stays `< 15 s` — benchmark during slice and document choice in handoff!).
- `eslint.baseline.mjs` (NEW, imported by `eslint.config.mjs` — ONLY if pre-existing files trigger violations):
  - Captures exact pre-existing per-file rule suppressions with a comment recording exact count and commit SHA, so existing runtime code stays **100% untouched** while every new or newly edited file enforces the full rule set with `0` errors.
  - Zero behavior changes in `packages/*/src/**`!

### 2. Verification & Runtime Budget
- Verify `npm run lint` completes in **`< 15 s`** on desktop so GitHub Actions `verify` stays well inside the 15-minute job limit.
- Add a focused test or negative-control check in the handoff proving that introducing a deliberate lint error (e.g. unused variable / `==` / floating promise) causes `npm run lint` to exit non-zero (then revert the probe before commit).

## Non-Goals (Anti-Scope-Drift)
- Do not auto-fix or refactor runtime logic across `packages/*/src/**` (this slice must change zero product behavior).
- Do not add Prettier or cosmetic formatting churn unrelated to bug/strength linting.
- Do not touch `docs/architecture/NORTH-STAR.md` or `docs/prompts/active-session.md`.

## Defect-Discovery Rule
If ESLint flags a genuine bug (e.g., an unhandled floating promise or unreachable branch) in existing `packages/*/src/**`, baseline the file for this slice AND record the exact `file:line` and bug description in the handoff report so `@planner` queues a targeted fix slice.

## Zero-Compaction Context Budget Rule
- Target **35–50% context** (hard ceiling: **70% context**; never compact).

## Execution & Verification Protocol
1. Create/switch to branch `feat/harden-4-eslint-verify-gate` from green `main`.
2. Install ESLint `^9` + `typescript-eslint@^8`, author `eslint.config.mjs`, run `npm run lint`, baseline any pre-existing violations cleanly in `eslint.baseline.mjs` (0 runtime edits), and confirm `< 15 s` runtime.
3. Run a quick negative-control probe proving `npm run lint` fails on a real violation (revert probe cleanly afterward).
4. **Layer 1 (Mandatory Headless Gate):** Run full `npm run verify` (`typecheck -> lint -> test:unit -> build -> check:bundle -> test:e2e`) and record exact `npm run lint` timing.
5. **Layer 2:** Record `N/A (no UI behavior change)`.
6. **Layer 3:** Run `command -v gh && gh auth status`, push PR, watch `.github/workflows/ci.yml` pass.
7. Invoke `@verifier` to confirm zero runtime behavior changes, `< 15 s` lint time, and clean baseline accounting; update `CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-4.md`, and emit copy-ready next-chat prompt for `HARDEN-3`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Gate & Timing):** `npm run lint` runs across all 7 packages in `< 15 s`, is wired into `npm run verify`, catches real lint errors (negative-control proved), and `npm run verify` passes 100% headless.
- **Check 2 (Zero Behavior Change Guard):** `git diff packages/*/src/` is empty (zero runtime behavior changes), pre-existing violations are explicitly tracked in `eslint.baseline.mjs` (or `0` if none exist), and `NORTH-STAR.md` is byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes inside 15 min; session completes below 70% context with handoff report and next-chat prompt.
