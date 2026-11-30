# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**`v1.0.0` GA COMPLETE GREEN on `main` + annotated tag `v1.0.0`** — `815/815` Vitest across `150` files, `30/30` E2E, `64/64` Layer 2 `01`–`14`, `0` ESLint warnings [`eslint.baseline.mjs` deleted], `Q-02` V8 coverage PASS [`88.73%` headless / `93.83%` Tier-A app], `Q-01` StrykerJS PASS [`59.09%` kernel / `42.88%` combined across `62,281` mutants & all `6` packages, `0` runtime errors], `E-02` 3-OS CI PASS [`46330665712`, `25/25` Lead Score `100%`], `106/112` Scorecard [`78/80` Parity PASS + `25/25` Lead PASS + `A-04` report-only + `2` Owner-Dispositioned `ADR 021 §7` external-corpus rows `F-02 = 91.42%` / `X-05 = 96.6%`, `22/22` regression PASS vs `36110ef`], `P-18 = 491,492 B <= 492,000 B` [`8,508 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js = 2,353 B`]) | **Base `main`:** clean `main` at tag **`v1.0.0`** | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 12 (`v1.1.0` — Product Realism, Leathercraft Knowledge Engine, `P-18` Headroom & Post-`v1.0.0` Corpus Remediation) — Founding Fathers Advisory Swarm (`docs/plan-wave-12`)**

Act as the **Wave 12 Planning Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 021](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Repo Hygiene Check:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md`, `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` §7, and `docs/handoffs/sessions/2026-11-30-wave-11-close.md`.
   - Audit existing side-track branches/worktrees (`feat/product-realism-belts-buckles-watches`, `feat/wave-12-leather-knowledge-engine`, `feat/platform-science-manual`, and open PRs `#90`/`#91`/`#94`/`#96`/`#97`) plus uncommitted `docs/knowledge/` in `/home/dac/projects/sjcad` so nothing is lost and every branch integrates cleanly onto `v1.0.0` `main`.

2. **Spawn Founding Fathers Advisory Swarm (`docs/plan-wave-12` branched off `v1.0.0` `main`):**
   - **`franklin-researcher` (`docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md`):**
     1. Specify clean integration architecture for owner product realism (`belt-3d-builder.ts`, `buckle-3d-builder.ts`, `watch-case-builder.ts`, upgraded `HG-3` curved bridges, tannery leather/metal swatches) and the Leathercraft/Stitching Knowledge Base (`docs/knowledge/`) + `@sjcad/leather` `LeatherLayerStackV2` / `ThreadSpec` / `LaceSpec` / 12-rule Leather DFM engine.
     2. Design post-`v1.0.0` remediation paths for **`F-02`** (`91.42% -> >= 99%`: remaining `148` Fusion 360 Gallery `r1.0.1` NURBS/Ellipse/TwoSides/multi-body-Cut edge cases) and **`X-05`** (`96.6% -> >= 99%`: OCCT STEP shape healing + upstream `BRepMesh` crash mitigation).
   - **`hamilton-analyst` (`docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md`):**
     - Audit `P-18` headroom at **`491,492 B / 500,000 B`** (`8,508 B` reserve) — note `feat/product-realism-belts-buckles-watches` alone reached `499,692 B`! Prescribe an explicit **Stage 0 `P-18` Reclamation** plan (reclaiming `>= 15–20 KB` safely inside immutable `500,000 B`, `3` `.js` assets) before merging `v1.1.0` 3D realism/knowledge features, and author Pillar 3 **Brief `H8`** metrology & 1:1 physical shop conversion veto gates.
   - **`adams-planner`:** Synthesize `R15` + `A8` into **`docs/decisions/022-wave-12-v1-1-architecture.md`** (or next sequential ADR), **`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`** (`A ∩ B = ∅`), and Gemini-optimized Track Briefs.
   - **`jay-verifier`:** Independently audit `R15`, `A8`, the new ADR, `WAVE-12-MANIFEST.md`, and all Track Briefs for disjoint file ownership, immutable `NORTH-STAR.md` & `scripts/check-bundle-size.mjs`, and `CERTIFIED PASS`.

3. **Close Planning Session:** Commit & merge `docs/plan-wave-12` via PR (green CI + `@jay` `CERTIFIED PASS`), update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Execute Wave 12 (`v1.1.0`)**.
