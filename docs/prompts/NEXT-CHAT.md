# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 10 `ADR 020` `100%` COMPLETE GREEN on `main` `36110ef` + `chore/wave-10-close`** — `767/767` Vitest across `145` files, `30/30` E2E, `64/64` Layer 2 `01`–`14`, `98/112` Scorecard `98/98 PASS` [`73/80` parity, `24/25` lead, `0` FAIL, `21/21` regression PASS vs `a1f049d`], `S-06 = 7.52 ms` p95 `80/25/7`, `P-18 = 490,952 B / 500,000 B` [`9,048 B` reserve, `3` `.js` assets] / `4,620,162 B` WASM / `dist/sw.js = 2,353 B`, INBOX empty) | **Base `main`:** clean `main` post-`chore/wave-10-close` merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 11 (`98 -> 105/112` 100% Non-Gap Scorecard Closure & `v1.0.0` GA Release) — Founding Fathers Advisory Swarm (`docs/plan-wave-11`)**

Act as the **Wave 11 Planning Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 020](../decisions/020-wave-10-golden-projects-configurations-and-s06.md) §6, [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads:**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/benchmarks/SCORECARD.md` (exact `14` remaining `not yet measured` metrics: **`8` non-gap** [`7` `MUST-MATCH`: `F-02`, `X-03`, `X-05`, `Q-01`, `Q-02`, `Q-04`, `Q-05` + `1` `BEAT`: `E-02`] + `6` `DECLARED-GAP` -> closing all `8` reaches **`80/80` Parity + `25/25` Lead = `105/105` non-gap** [`106/112` total measured incl. report-only `A-04`]!), `docs/decisions/013-test-strength-gates.md`, `docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md`, and `eslint.baseline.mjs`.
2. **Spawn Founding Fathers Advisory Swarm (`docs/plan-wave-11` branched off clean post-Wave-10 `main`):**
   - **`franklin-researcher` (`docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md`):** Design the exact technical specifications for closing all remaining non-gap metrics (`98 -> 105/112` = `80/80` Parity + `25/25` Lead, `100%` non-gap):
     1. **`Q-01`, `Q-02`, `Q-04`, `Q-05` Scorecard Wiring + Hardening:** Wire `Q-01` (StrykerJS + Phase 2A expansion across pure-TS modules in `@sjcad/{interchange,leather,horology,assembly,cam}`), `Q-02` (V8 coverage floor gates), `Q-04` (ESLint `--max-warnings=0` + complete removal of all `6` findings in `eslint.baseline.mjs` -> delete `eslint.baseline.mjs`), and `Q-05` (committed Layer 2 `01`–`14` report verification) cleanly into `packages/kernel/scripts/run-benchmarks.mjs` with zero fabrication.
     2. **`E-02` 3-OS Cross-Platform Determinism (`24 -> 25/25` Lead Score):** Design the minimal GitHub Actions `ubuntu-latest` / `macos-latest` / `windows-latest` deterministic `K-08` verification workflow + cross-OS JSON artifact merger proving byte-identical STEP/SVG/DXF across all 3 OSes (`cross-os-determinism.ts`).
     3. **Out-of-Git Corpora Replay (`X-03` NIST MBE PMI, `X-05` ABC-1000, `F-02` Fusion 360 Gallery):** Audit `corpus-manifest.ts` / `fetch-corpora.mjs` / `replay-corpora.mjs` and specify the real Fusion 360 Gallery JSON-to-`DocumentSession` translator (`F-02`), NIST MBE PMI GVP comparator (`X-03`), and ABC-1000 STEP validity/tessellation/leak-free harness (`X-05`) while maintaining strict out-of-git license hygiene (`0` corpus assets committed to Git, `0` network calls in PR CI).
     4. **`v1.0.0` GA Release Readiness:** Uniform `1.0.0-rc.1 -> 1.0.0` bump, `CHANGELOG.md` / `README.md` / `docs/USER-GUIDE.md` GA polish, and `RELEASE-CHECKLIST`.
   - **`hamilton-analyst` (`docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md`):**
     - Audit `P-18` headroom at **`490,952 B / 500,000 B`** (`9,048 B` reserve; Wave 11 is test/CI/tooling-heavy -> verify binary verdict on Stage 0 Seam Prep and prove `+0 B` runtime delta or exact reclamation budget if any `src/` ESLint fix touches runtime bytes).
     - Audit 3-OS GitHub Actions runner minutes/cost for `E-02`, Phase 2A StrykerJS runtime budget, desktop RAM/disk/time envelopes for `X-03`/`X-05`/`F-02` + cached `MG-5`, and publish Pillar 3 **Brief `H7`** mandatory `v1.0.0` GA metrology & physical conversion sign-off gates.
   - **`adams-planner`:** Synthesize `R14` + `A7` into **`docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md`**, **`docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md`** (with provably disjoint file ownership matrix `A ∩ B = ∅`), and Gemini-optimized Track Briefs (`docs/prompts/waves/wave-11/track-*.md`).
   - **`jay-verifier`:** Independently audit `R14`, `A7`, `ADR 021`, `WAVE-11-MANIFEST.md`, and all Track Briefs for zero file overlap, zero weakened tolerances, immutable `NORTH-STAR.md` & `scripts/check-bundle-size.mjs`, and `CERTIFIED PASS`.
3. **Close Planning Session:** Commit & merge `docs/plan-wave-11` via PR (green CI + `@jay` `CERTIFIED PASS`), update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Execute Wave 11 (`v1.0.0` GA)**.
