# Queued Builder Prompt — `HARDEN-0` (Vitest 4 Workspace Upgrade)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `docs/decisions/013-test-strength-gates.md` (§8 Tooling Matrix), `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/012-multi-team-wave-architecture.md`
4. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `HARDEN-0` (Vitest 4 Workspace Upgrade — Prerequisite for `HARDEN-1`, `HARDEN-2`, `HARDEN-3`)
- **Target Git Branch:** `feat/harden-0-vitest-4-upgrade` (create from current green `main` after `INFRA-BENCH-2` merges)
- **Slice Classification:** `kernel-only` (test-runner upgrade only; zero UI/viewport/runtime behavior changes; ADR `009` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather` (all existing test suites unchanged)

## Goal
Based on the repository context and ADR `013` above, upgrade all 6 headless workspace packages from EOL `vitest@3.2.7` (`^3.1.0`) to **`vitest@^4`** (aligned with pinned `vite@6.4.6` and Node `>=22.12.0`), verify all Vitest configs, `npm run verify`, and `packages/kernel/scripts/run-benchmarks.mjs` (`vitest --reporter=json` & `vitest bench` compatibility) pass with zero skipped tests and zero behavioral changes.

## Exact Scope & File Plan
### Workspace Dependencies & Vitest Configs (Disjoint Ownership)
- `packages/kernel/package.json`, `packages/interchange/package.json`, `packages/leather/package.json`, `packages/horology/package.json`, `packages/assembly/package.json`, `packages/cam/package.json`: update `"vitest": "^3.1.0"` -> `"vitest": "^4.0.0"` (pin resolved `4.x` cleanly in `package-lock.json`).
- `package-lock.json`: regenerated cleanly via `npm install` (confirm `vitest` resolves to `4.x`, `vite` stays on `6.x`, zero duplicate Vite majors).
- `packages/*/vitest.config.ts`: adjust only if Vitest 4 deprecations/breaking config changes require migration (prefer zero diff if already compliant).
- `packages/kernel/scripts/run-benchmarks.mjs`: inspect and update only if Vitest 4 `--reporter=json` output schema changed (verify `npm run bench` produces a valid `BenchmarkReport` with identical metric parsing).

### Verification Tests
- **Vitest (`packages/*`):** Run full `npm run test:unit` across all 6 headless packages — exact test count must match or exceed pre-upgrade `main` with `0` skipped, `0` failed, `P-13` zero leaks.
- **Benchmarks:** Run `npm run bench` (or `--dry-run` / full run) confirming `run-benchmarks.mjs` parses Vitest 4 JSON cleanly.
- **Playwright (`packages/app`):** Full `npm run verify` confirms zero regression in Vite build, `check:bundle` (`P-18`), and headless Playwright E2E.

## Non-Goals (Anti-Scope-Drift)
- Do not install StrykerJS, `@vitest/coverage-v8`, ESLint, or `fast-check` in this slice (those belong to `HARDEN-1`..`HARDEN-4`).
- Do not touch `packages/app/src/` or `packages/kernel/src/` geometry/solver logic.
- Do not upgrade to Vitest 5 (Stryker Vitest runner compatibility with Vitest 5 is `Unverified — needs spike`).
- Do not weaken tolerances, skip tests, or modify `docs/architecture/NORTH-STAR.md`.

## Defect-Discovery Rule
If upgrading to Vitest 4 exposes an existing latent test bug or unhandled rejection in product code, record it explicitly in the session handoff report rather than silencing assertions.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **25–40% context** (hard ceiling: **70% context**; never compact).

## Execution & Verification Protocol
1. Create/switch to branch `feat/harden-0-vitest-4-upgrade` from current green `main`.
2. Upgrade `vitest` to `^4` across the 6 headless packages, run `npm install`, and verify `node -p "require('./node_modules/vitest/package.json').version"` reports `4.x`.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` and verify `npm run bench` parses Vitest 4 JSON cleanly with `0` skipped tests, `0` weakened tolerances, and `P-13` `0` leaked handles.
4. **Layer 2 (Live Visual Browser QA):** Explicitly record `N/A (kernel-only slice)`.
5. **Layer 3 (GitHub Actions CI Preflight / PR Gate):** Run `command -v gh && gh auth status`, push branch, open PR against `main`, and watch `.github/workflows/ci.yml` pass.
6. Invoke `@verifier` to audit `git diff` against ADR `009`, ADR `013`, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
7. Update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-0.md`, and end with a copy-ready `## Next Chat Prompt (Copy & Paste)` for `HARDEN-1`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Version Accuracy):** `package-lock.json` resolves `vitest` to a maintained `4.x` release across all 6 headless packages with `vite` intact on `6.x`, and `npm run verify` passes 100% headless with `0` skipped tests and `P-18` PASS.
- **Check 2 (Benchmark & Boundary Guard):** `run-benchmarks.mjs` parses Vitest 4 output without errors, `boundaries.test.ts` passes, `git diff` touches zero runtime source files under `packages/*/src/`, and `NORTH-STAR.md` is byte-identical.
- **Check 3 (Audit, CI & Handoff):** `@verifier` certifies `PASS`; Layer 3 GitHub Actions CI is green (or honest `BLOCKED` preflight reason recorded); session finishes below 70% context with handoff report and next-chat prompt.
