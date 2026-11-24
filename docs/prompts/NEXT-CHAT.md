# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #20 `HARDEN-1` `a4fa5de` / `7099b22`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: 2-Track Disjoint Mega-Swarm — `HARDEN-2` + `INFRA-BENCH-2`

You are operating as the **SJ Cad Mega-Swarm Coordinator** executing two pairwise-disjoint slices concurrently from clean `main`:

- **Track 1 — `HARDEN-2` (`packages/app` Vitest Unit-Test Tier):**
  - **Brief:** `docs/prompts/queued-harden-2.md`
  - **Target Branch:** `feat/harden-2-app-unit-tests`
  - **Classification:** `no UI behavior change` (ADR `009` / `013` Layer 2 explicitly `N/A (no UI behavior change)`)
  - **Worker Ownership:** `packages/app/{package.json,vitest.config.ts,tsconfig.test.json,tests/**}` and `docs/benchmarks/coverage/<YYYY-MM-DD>-<commit>-app.json` (zero runtime UI behavior changes; zero `P-18` bundle bloat).
- **Track 2 — `INFRA-BENCH-2` (Headless PDQ Checker `X-13`, Robustness Torture Suites & Out-of-Git Corpora):**
  - **Brief:** `docs/prompts/active-session.md`
  - **Target Branch:** `feat/infra-bench-2-corpora-pdq-and-robustness`
  - **Classification:** `kernel-only` (ADR `009` / `013` Layer 2 explicitly `N/A (kernel-only slice)`)
  - **Worker Ownership:** `packages/kernel/{src/quality/**,src/bench/corpus-manifest.ts,src/index.ts,tests/bench-group-s-robustness.test.ts,tests/bench-group-f-robustness.test.ts,tests/bench-group-x-pdq.test.ts,tests/bench-corpus-manifest.test.ts,scripts/**}` and `docs/benchmarks/{SCORECARD.md,results/**}`.

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(ingest any `Pending Injected Notes` from side-track chats)*
4. `docs/decisions/013-test-strength-gates.md` (§2, §3 Tier-A Module List, Defect-Discovery Rule)
5. `docs/prompts/queued-harden-2.md`
6. `docs/prompts/active-session.md`
7. `docs/handoffs/sessions/2026-11-24-harden-1.md`

### Execution & Swarm Disjoint Ownership Protocol
1. Confirm `git status` is clean on latest `main` (`git fetch origin main && git status`), load the `swarm_pane` skill, and set a Swarm title.
2. **Coordinator-Only Shared Files:** Only the Coordinator edits root `package.json`, `package-lock.json`, `.gitignore`, `scripts/run-coverage.mjs`, `docs/benchmarks/coverage/README.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/INBOX.md`, and `docs/prompts/NEXT-CHAT.md`. Workers NEVER touch these files.
3. **Parallel Disjoint Builders (`workspace: "share"`):**
   - **For `HARDEN-2` (`feat/harden-2-app-unit-tests`):**
     - Coordinator installs/wires `vitest@^4.0.0` + `@vitest/coverage-v8@^4.0.0` in `packages/app/package.json` (verify zero duplicate `vite`/`vitest` majors in `package-lock.json`), adds `packages/app/vitest.config.ts` & `packages/app/tsconfig.test.json`, wires `@sjcad/app` into root `test:unit` and `scripts/run-coverage.mjs` (`test:coverage`), and commits the foundation.
     - Spawn `builder-app-sketch-worker` (`sketch-session.test.ts`, `sketch-snapping.test.ts`, `worker-protocol.test.ts`, `cad-client.test.ts`) and `builder-app-state-drafts` (`ui-state.test.ts`, `autosave-store.test.ts`, `camera-views.test.ts`, `m3-construct-drafts.test.ts`, `m3-dressing-drafts.test.ts`). Follow ADR `013` Defect-Discovery Rule if any real bug is found in `packages/app/src/`.
   - **For `INFRA-BENCH-2` (`feat/infra-bench-2-corpora-pdq-and-robustness`):**
     - Spawn `builder-pdq-checker` (`src/quality/pdq-checker.ts`, `src/index.ts`, `tests/bench-group-x-pdq.test.ts`), `builder-robust-sf` (`tests/bench-group-s-robustness.test.ts` `S-07`, `tests/bench-group-f-robustness.test.ts` `F-03`/`F-04`/`F-05`), and `builder-corpora-cli` (`src/bench/corpus-manifest.ts`, `scripts/fetch-corpora.mjs`, `scripts/replay-corpora.mjs`, `scripts/run-benchmarks.mjs`, `tests/bench-corpus-manifest.test.ts`). Never commit external corpus files to Git (`.corpus-cache/` in `.gitignore`); keep `npm run verify` 100% offline.
4. **Sequential Verification, PR & Merge Discipline (ADR `012`):**
   - **Merge Track 1 (`HARDEN-2`) first:** Land builders -> run Layer 1 (`npm run verify` + `npm run test:coverage`) -> record real `docs/benchmarks/coverage/<YYYY-MM-DD>-<commit>-app.json` + update `docs/benchmarks/coverage/README.md` -> confirm `P-18` `0 B` bundle bloat & `0` skipped tests -> certify with Swarm `verifier` -> open PR -> watch Layer 3 CI (`verify` + `coverage`) pass -> merge to `main`.
   - **Merge Track 2 (`INFRA-BENCH-2`) second:** Rebase/merge onto updated `main` -> wire Coordinator-owned `bench:fetch-corpora` in `package.json` and `.corpus-cache/` in `.gitignore` -> run Layer 1 (`npm run verify` + `npm run bench`) -> confirm `0` skipped tests, `P-13` `0` JS/WASM leaks, honest `SCORECARD.md` regeneration -> certify with Swarm `verifier` -> open PR -> watch Layer 3 CI pass -> merge to `main`.
5. **Context Budget & Close-Out (70% Hard Ceiling — Zero Compaction):**
   - If approaching ~60–65% context right after Track 1 (`HARDEN-2`) merges to `main`, **do NOT push into compaction**: leave Track 2 cleanly committed/checkpointed on `feat/infra-bench-2-corpora-pdq-and-robustness`, write a clean checkpoint handoff, and update `docs/prompts/NEXT-CHAT.md` to finish Track 2 (`INFRA-BENCH-2`) in the next fresh chat.
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - At close-out, update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-*.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`HARDEN-4`** (ESLint flat config in `verify`, plus `@planner` triage of Defect #1 in `topology-naming.ts`), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
