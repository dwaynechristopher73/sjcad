# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 9 `v1.0.0-rc.1` `100%` COMPLETE GREEN on `main`** — All `M0`–`M7` + Wave 9 complete green, **`717/717`** Vitest across `135` files, **`29/29`** E2E, **`61/61`** Layer 2 `01`–`13`, **`97/112`** Scorecard `97/97 PASS` [`72/79` parity, `24/25` lead], **`P-18 = 483,325 B <= 492,000 B`** [`16,675 B` reserve below immutable `500,000 B`, `3` `.js` assets] / `4,620,162 B` WASM, `dist/sw.js = 2,353 B`, INBOX empty) | **Base `main`:** clean `main` post-`chore/wave-9-close` merge (code base `a1f049d`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 10 (`13 Golden Projects E2E Acceptance + Configurations / Design Tables G-11 #1 / OR-05 + S-06 Sparse Promotion`) — Founding Fathers Advisory Swarm**

Act as the **Wave 10 Planning Coordinator** following [ADR 019](../decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md) §5, [MASTER-ROADMAP.md](../roadmap/MASTER-ROADMAP.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads:**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/architecture/OWNER-INPUTS.md` (§5 13 Golden Projects & `OR-05`), `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md` (§5), and `docs/handoffs/sessions/2026-11-28-wave-9-close.md`.
2. **Founding Fathers Advisory Swarm (`docs/plan-wave-10` off clean post-Wave-9 `main`):**
   - Spawn **`@franklin-researcher`** (`docs/research/R13-wave-10-golden-projects-configurations-and-s06.md`): design the exact headless/UI architecture for:
     1. **Configurations & Design Tables (`G-11` #1 / `OR-05`):** parameter-driven configuration table schema on top of `packages/kernel/src/parameters/parameter-bindings.ts` enabling 1-click batch export across full leather belt/wallet/part size families (`v1` backward-compatible `DocumentState` migration).
     2. **13 Golden Projects Blank-Document-to-Shop-File E2E Acceptance Matrix:** exact coverage audit & gap-closing specs for remaining golden projects (`MG-4` cast belt buckle STL/3MF + draft + shrink, `HG-1` watch case, real out-of-git Voron 2.4 `MG-5` import benchmark, and Leather `LG-1`/`LG-3`/`LG-4`/`LG-5` full 3D/UI pipelines).
     3. **`S-06` (`1,000`-Variable Coupled Sketch Solver) Promotion Evaluation:** benchmark `PERF-1a`'s pure-TS sparse `LDL^T` solver (`packages/kernel/src/sketch/solver/sparse-linear-algebra.ts`) at `1,000` coupled variables (`p95 <= 50 ms`) to decide whether `S-06` promotes out of `DECLARED-GAP` cleanly with zero external WASM dependency!
   - Spawn **`@hamilton-analyst`** (`docs/analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md`): audit `P-18` headroom (`483,325 B` -> `16,675 B` reserve below immutable `500,000 B` across strictly `3` `.js` assets; decide whether a tiny Seam Prep is needed or if `<= 10 KB` fits directly inside `<= 494,000 B`), memory/latency envelopes for `MG-5` and `S-06`, and Pillar 3 Brief `H6` metrology/conversion gates for all 13 Golden Projects + batch configuration exports.
   - Spawn **`@adams-planner`**: synthesize `R13` + `A6` into **`ADR 020`** (`docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md`) and **`docs/prompts/waves/wave-10/`** (`WAVE-10-MANIFEST.md` with mathematically disjoint Phase 10A/10B ownership matrix + bounded track briefs).
   - Spawn **`@jay-verifier`**: audit `docs/plan-wave-10` for `A ∩ B = ∅` disjointness, immutable `P-18 <= 500,000 B` preservation, zero weakened tolerances, and `npm run lint` / markdown integrity (`CERTIFIED PASS`).
3. **Close-Out:** Merge `docs/plan-wave-10` onto `main`, update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 10 Execution** (staying strictly below the 70% hard context ceiling).
