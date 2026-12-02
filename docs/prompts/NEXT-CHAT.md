# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 13 `v1.2.0` `ADR 025` `100%` COMPLETE GREEN ON `main` & TAGGED `v1.2.0`** — `998/998` Vitest [`176` files], `37/37` E2E, `75/75` Layer 2 `01`–`16` [`6/6 PROVED_FAIL`, `maxDiff = 0.0321%`, `0` hooks], `Q-02` PASS [`89.60%` headless / `93.97%` Tier-A app], `Q-01` `19`-shard StrykerJS PASS [`76,322` mutants, `0` runtime errors, combined `45.20%`, all `6` floors PASS], `Q-04` `0` warnings [`489` files], `E-02` 3-OS PASS [`46890019618` @ `8f231f9`], **`P-18 = 492,729 B <= 495,000 B`** [`7,271 B` reserve below `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,717 B`], `106/112` Scorecard [`78/80` parity PASS + `25/25` lead `100%` + `25/25` desktop regression PASS vs `v1.1.0` `179e171`], `INBOX` empty) | **Base `main`:** clean `main` at tag `v1.2.0` (post-`chore/wave-13-close`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 14 (`v1.3.0`) — Founding Fathers Advisory Swarm (`docs/plan-wave-14`)**

Act as the **Wave 14 Planning Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), [ADR 024](../decisions/024-platform-science-manual-and-calculation-audit.md), [ADR 025](../decisions/025-wave-13-v1-2-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-12-02-wave-13-close.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md`, and `docs/roadmap/MASTER-ROADMAP.md`.
   - **Workspace Isolation:** Check `/home/dac/projects/sjcad` before editing; if archival branch `feat/product-realism-belts-buckles-watches` is still checked out there, create an isolated worktree under `/tmp/sjcad-plan-wave-14` branched off `origin/main` (`git worktree add -B docs/plan-wave-14 /tmp/sjcad-plan-wave-14 origin/main`). Never touch `/home/dac/projects/sjcad`.

2. **Spawn Founding Fathers Advisory Swarm (`docs/plan-wave-14` off `v1.2.0` `main`):**
   - **`franklin-researcher` (`docs/research/R17-wave-14-v1-3-scope.md`):**
     1. **Platform & Science Manual (`OR-18`) `v1.2.0` Synchronization:** Specify the `EQ-*` derivations, root-cause playbooks, and executable `npm run manual:audit` test assertions for `OR-14` Hover-Help coverage, `OR-15` Offline Virtual Machine Verifier checks/coupons/certificates, and `OR-16` bidirectional shrinkage/expansion & Double-Compensation Guard.
     2. **CI Tooling Hardening (`Q-04` & `Q-01`):** Specify `scripts/run-lint.mjs` `4 -> 5` group split (splitting `packages/app` to pull `489+`-file ESLint comfortably back under `< 12 s` vs `15.9 s` at `v1.2.0`) and evaluate CI shard splits for the heaviest `90 min`-capped `Q-01` shards (`kernel-solver-topo`, `cam-pure`, `cam-milling-25d`, `leather-unroll`).
     3. **Next-Tier `F-02` / `X-05` External Corpus & `G-11` / Daily-Shop Roadmap:** Audit the remaining `115/1,725` `F-02` designs (`93.33%`) and `29/1,000` `X-05` models (`97.1%`) plus any new `INBOX.md` / owner priorities (`G-11` exploded views / 3D sketch / direct face edit, or shop calibration intake) and define concrete, zero-tolerance-weakening technical specs.
   - **`hamilton-analyst` (`docs/analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md`):**
     - Audit `P-18` headroom from `v1.2.0`'s **`492,729 B / 500,000 B`** (`7,271 B` reserve across `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,717 B`): issue a binary verdict on whether Stage 0 `P-18` reclamation is required before Wave 14 feature tracks, budget CI runner minutes for `Q-04` and sharded `Q-01`, and publish mandatory Pillar 3 **Brief `H10`** metrology & conversion gates.
   - **`adams-planner`:** Synthesize `R17` + `A10` into **`docs/decisions/026-wave-14-v1-3-architecture.md`**, **`docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md`** (with provably pairwise-disjoint file ownership matrix), and Gemini-optimized Stage/Track Briefs (`docs/prompts/waves/wave-14/*.md`).
   - **`jay-verifier`:** Independently audit `R17`, `A10`, `ADR 026`, `WAVE-14-MANIFEST.md`, and all briefs for zero file overlap, zero weakened tolerances/floors/caps, immutable `NORTH-STAR.md` / `scripts/check-bundle-size.mjs` / `harness.ts`, and issue **`CERTIFIED PASS`**.

3. **Close Planning Session:** Open & merge `docs/plan-wave-14` via PR (green CI + `@jay` `CERTIFIED PASS`), update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Execute Wave 14 (`v1.3.0`)**.
