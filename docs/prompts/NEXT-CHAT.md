# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat (recommended: activate `/teamwork` for Swarm board visibility) and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (ADR `013` Feature Hold **LIFTED**) | **Base `main`:** clean `main` (`e3ba23b` PR #29 `HARDEN-FIX-1` + close-out commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **Wave 1 Multi-Team Mode** (`Tracks A, B, D, E` — Headless Only)

Act as the **Wave 1 Mega-Swarm Coordinator** (ADR `012`) from clean, green `main` (`e3ba23b` + close-out commit) following **`docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`** and **`docs/prompts/waves/README.md`**.

- **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/012-multi-team-wave-architecture.md`, and **`docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`**.
- **Active Tracks (4 Pairwise-Disjoint Headless Tracks — `packages/app/**` 100% Untouched):**
  1. **Track A (`M3.2`, `builder-track-a`, `feat/wave-1-track-a`):** `docs/prompts/waves/wave-1/track-a-m3-2-interchange-2d.md` — `@sjcad/interchange` `2d/**` + sole `package-lock.json` owner (`clipper2-ts`, SVG/DXF exporters, kerf/clicker-die/tiling, DXF sketch import).
  2. **Track B (`M3.3`, `builder-track-b`, `feat/wave-1-track-b`):** `docs/prompts/waves/wave-1/track-b-m3-3-interchange-3d.md` — `@sjcad/interchange` `3d/**` + additive XCAF methods in `brep-kernel.ts` & `occt-wasm-kernel.ts` *(MUST preserve `PERF-1b`'s `#edgeAdjacencyCache` and `HARDEN-FIX-1`'s `#surfaceFlagsCache` / `#registeredHandles` / `#runBooleanWithSimplifyFallback`)*.
  3. **Track D (`AOT-MATH-1`, `builder-track-d`, `feat/wave-1-track-d`):** `docs/prompts/waves/wave-1/track-d-aot-vertical-math.md` — pure-math kernels across `@sjcad/leather`, `@sjcad/horology`, and `@sjcad/assembly`.
  4. **Track E (`M3.4a-CORE`, `builder-track-e`, `feat/wave-1-track-e`):** `docs/prompts/waves/wave-1/track-e-m3-4a-sketch-core.md` — `packages/kernel/src/sketch/**` *(MUST preserve `PERF-1a`'s `sparse-linear-algebra.ts` & `S-05` sparse drag-solve fast path `<= 4 ms` / `<= 16 ms`)*.
  - *Do NOT spawn Track C (`INFRA-BENCH-2`) — already completed & merged in PR #22 (`b21d1e3`).*
- **Execution & Coordinator Rules:**
  1. Spawn all 4 builder workers in isolated **`workspace: "share"`** worktrees (or provision via `npm run wave:worktrees` for Mode B), strictly enforcing the **Disjoint File Ownership Matrix** and **Coordinator-Only Shared State Rule** (no builder edits `CURRENT-STATE.md`, `SCORECARD.md`, `MASTER-ROADMAP.md`, `NEXT-CHAT.md`, `NORTH-STAR.md`, `packages/app/**`, or shared root `src/index.ts` barrels).
  2. Keep every worker strictly inside `<= 70%` context (checkpoint cleanly with compiling WIP + track handoff report at `70%` — never compact).
  3. Spawn independent **`verifier`** to audit file-ownership boundaries (`git diff --name-only main..HEAD`), headless boundary tests, `npm run verify` (`Q-04` `0` warnings, `P-18` PASS, `P-13` `0` leaks), and ADR `011` exit gates for each track PR.
  4. Merge CI-green PRs in manifest order (**Track A -> Track B -> Track D -> Track E**), then execute **Merge 5 (`chore/wave-1-close`)**: wire root barrel exports (`packages/interchange/src/index.ts`, `packages/kernel/src/index.ts`), run full `npm run verify` + desktop `npm run bench` (preserving `P-03 <= 50 ms` p95, `P-07 <= 1,100 ms` med, `S-05 <= 4/16 ms`), refresh `SCORECARD.md` / `CURRENT-STATE.md` / `MASTER-ROADMAP.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`INFRA-BENCH-3`**.
