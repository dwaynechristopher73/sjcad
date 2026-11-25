# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #28 `PERF-1b` `22e1f55`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `@planner` ADR `013` Hold-Close Triage, Owner `P-07` ADR Disposition & `HARDEN-FIX-1` Brief

You are operating as **`@planner` (SJ Cad Lead Architect & Planner)** from clean `main` (`22e1f55` + close-out docs commit). All **9/9** planned ADR `013` hardening & performance-remediation slices (`HARDEN-0` through `PERF-1b`) have merged green to `main` (**`S-05` PASS**, **`P-03` PASS** at `27.687 ms` p95, Parity `28/79`, Lead `7/25`, `326/326` Vitest, `27/27` hands-on visual `Q-05`, `Q-04` `0` lint warnings).

Before lifting the ADR `013` feature hold on **`M3.2`** and Wave 1 feature tracks (`Track A`, `Track B`, `Track D`, `Track E`), **5 open items** in `docs/prompts/INBOX.md` require triage and owner decision:
1. **Defects #1–#4** (uncovered during `HARDEN-1`, `HARDEN-2`, `HARDEN-3` under the ADR `013` Defect-Discovery Rule):
   - **Defect #1:** `packages/kernel/src/topology/topology-naming.ts` sparse-array `.map()` drops untagged face fallbacks in 4 builders.
   - **Defect #2:** `packages/app/src/persistence/autosave-store.ts:95-135` sync `indexedDB.open()` throw permanently poisons `dbPromise`.
   - **Defect #3:** `packages/app/src/sketch/sketch-session.ts:403,570-626` `closeSession`/`startEditSketch` do not bump `#commitGeneration`, allowing in-flight drag preview solve to overwrite a new session.
   - **Defect #4:** `packages/kernel/src/adapter/occt-wasm-kernel.ts` `#runBooleanOp` & `booleanOpWithHistory` unconditionally pass `simplifyAngularTolerance > 0` without `isValid` fallback to `0`, corrupting spherical-cap booleans across all 3 profiles.
2. **`P-07` Honest Ceiling Escalation** (`docs/handoffs/sessions/2026-11-24-perf-1b.md` §1B):
   - Empirical desktop profiling proved single-threaded `occt-wasm@5.18.1` `BOPAlgo_PaveFiller` (`occt.split` `932.8 ms`; bare `occt.fuse` `955.5–1,168.4 ms`; `npm run bench` `1,032.22 ms` med vs `<= 500 ms` target) exposes no `SetUseOBB` or `SetRunParallel` flags and hits an irreducible single-threaded wall (`BooleanGlue` corrupts crossing plates `+24.2%` volume).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(all 5 pending triage items)*
4. `docs/handoffs/sessions/2026-11-24-perf-1b.md` *(exact `P-03` before/after & `P-07` Honest Ceiling evidence)*
5. `docs/decisions/013-test-strength-gates.md` (§7 Milestone Close Rule, Defect-Discovery Rule) & `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`
6. `.agents/rules/02-interactive-questions.md` & `.agents/skills/prompt-optimization/SKILL.md`

### Planning & Triage Protocol
1. **Interactive Owner Decision (Mandatory via `ask_question`, per `.agents/rules/02-interactive-questions.md`):**
   - Present concrete, recommendation-first multiple-choice options to the owner for:
     - **`P-07` ADR Disposition:** e.g. *(Recommended)* Record an explicit owner-approved ADR `013` addendum / ADR `011` disposition documenting the single-threaded `occt-wasm@5.18.1` `BOPAlgo_PaveFiller` ceiling (ratchet-guarded at `<= 1,100 ms` med on desktop until a custom `SetUseOBB`/pthreads WASM kernel slice lands in `M4+`, while keeping `500 ms` as the long-term Parity target) vs. building a custom `occt-wasm` WASM binary now before lifting the hold.
     - **Post-`HARDEN-FIX-1` Launch Sequence:** Confirm whether to resume with **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF + `G-06` DXF import) single-slice, **`INFRA-BENCH-3`** (PWA offline SW `E-01` + desktop viewport/Worker perf), or **Wave 1 Multi-Team Mode** (ADR `012`) once `HARDEN-FIX-1` merges green.
2. **Persist Decisions & Author Bounded Next-Slice Brief:**
   - Record the owner-approved `P-07` disposition as a clean ADR addendum (never silently weakening `bench-perf.ts` or violating `NORTH-STAR.md`).
   - Author a lean, Gemini-optimized bounded brief **`docs/prompts/queued-harden-fix-1.md`** (targeting 40–60% context) fixing **Defects #1–#4**, flipping the 4 reproducing tests in `surviving-mutants.md`/`topology-naming.test.ts`, `autosave-store.test.ts`, `sketch-session.test.ts`, and `packages/kernel/tests/property/regressions.test.ts` (plus re-enabling `sphere` in `overlappingHistorySimplifyPairArb`), and checking whether Layer 2 hands-on visual regression (`01`–`05`) is required since `autosave-store.ts` & `sketch-session.ts` touch `@sjcad/app` runtime!
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/INBOX.md` (noting triage status), and advance **`docs/prompts/NEXT-CHAT.md`** to execute `HARDEN-FIX-1` (followed by explicit ADR `013` feature-hold lift upon `HARDEN-FIX-1` green merge).
3. Commit and push the planning/ADR updates cleanly on `main` (or a small `docs/adr-013-triage-and-p07-disposition` PR if modifying `metric-registry.ts`), and end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
