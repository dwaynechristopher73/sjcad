# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 11 Planned & Certified on `docs/plan-wave-11` off `c65e51f`** — `767/767` Vitest across `145` files, `30/30` E2E, `64/64` Layer 2 `01`–`14`, `98/112` Scorecard `98/98 PASS` [`73/80` Parity, `24/25` Lead, `1` report-only `A-04`], `P-18 = 490,952 B / 500,000 B` [`9,048 B` reserve, `3` `.js` assets] / `4,620,162 B` WASM / `dist/sw.js = 2,353 B`, INBOX empty) | **Base `main`:** clean post-`docs/plan-wave-11` `main` (off `c65e51f`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 11 (`ADR 021` — `98 -> 106/112` `100%` Non-Gap Scorecard Closure [`80/80` Parity + `25/25` Lead + `A-04`] & `v1.0.0` GA Release) — Staged Mode A Mega-Swarm**

Act as the **Wave 11 Execution Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 021](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [WAVE-11-MANIFEST.md](./waves/wave-11/WAVE-11-MANIFEST.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads (Invariants & Briefs):**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md`, `docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md`, `docs/prompts/waves/wave-11/track-{a-group-q-and-lint,b-corpora-replay,c-cross-os-e02,d-bench-wiring-and-v1-ga}.md`, and `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` §6 (**Brief `H7`**).
   - **Immutable Locks:** No Stage 0 required; hold **`P-18 <= 492,000 B`** (`>= 8,000 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`, `scripts/check-bundle-size.mjs` untouched, `0` new `packages/kernel/src/index.ts` exports); keep `Q-05` `0.15`/`0.005` immutable, `0` corpus CAD files in Git, `0` network calls in PR CI / `npm run verify`, and **`70%` context ceiling** per track.
2. **Phase 11A — 3 Parallel Disjoint Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅`):**
   - Spawn `washington-track-a` (`feat/wave-11-track-a`), `washington-track-b` (`feat/wave-11-track-b`), and `washington-track-c` (`feat/wave-11-track-c`) concurrently in isolated `workspace: "share"` worktrees off clean post-plan `main` against their exact briefs.
   - Gate each PR independently with **BOTH** `jay-verifier` (`CERTIFIED PASS`) AND `hamilton-analyst` (Brief `H7` `METROLOGY & CONVERSION CERTIFIED PASS`) + green Layer 3 GitHub Actions CI, then merge sequentially **`Track A -> Track B -> Track C`** onto `main`.
3. **Phase 11B — Sole Integrator & `v1.0.0` GA Packaging (`feat/wave-11-track-d`):**
   - Immediately off post-11A `main`, spawn `washington-track-d` (`workspace: "share"`) to wire anti-gaming ingestion of all `8` metrics (`Q-01/02/04/05`, `E-02`, `X-03/05`, `F-02`) into `run-benchmarks.mjs`, ratchet `metric-registry.ts`, bump `1.0.0-rc.1 -> 1.0.0` uniformly, and polish `CHANGELOG.md`/`README.md`/`docs/USER-GUIDE.md`/`docs/RELEASE-CHECKLIST.md` (with clean `11B-a`/`11B-b` `70%` checkpoint valve).
   - Obtain Dual `@jay` + `@hamilton` Brief `H7` PASS + green Layer 3 CI and merge `Track D` onto `main`.
4. **Stage Close (`chore/wave-11-close`) & **`v1.0.0` GA Tag**:**
   - Trigger & verify live 3-OS `.github/workflows/cross-os-determinism.yml` CI run (`E-02` `100%` -> **`25/25` Lead**) -> commit verified `docs/benchmarks/cross-os/e02-summary-<shortSha>.json`.
   - Run desktop cached `fetch-corpora` (pinning real 64-hex SHA-256 digests in `corpus-manifest.ts`, `0` CAD assets in Git) + `replay-corpora --write-summary` (`X-03`, `X-05`, `F-02`, optional `MG-5`) -> commit zero-CAD-asset `docs/benchmarks/corpora/*.json`.
   - Run 9-shard `Q-01` StrykerJS (locking real Phase 2A `thresholds.break` floors & committing `docs/benchmarks/mutation/*-summary.json`), uncontended desktop `npm run verify`, `npm run test:coverage`, desktop Layer 2 `npm run test:handson` (`01`–`14`, `64/64 PASS`), and desktop `npm run bench -- --check-regression` -> **`106/112` Scorecard (`80/80` Parity + `25/25` Lead + `A-04`, `0` FAIL, `6` unmeasured `DECLARED-GAP`)**.
   - Refresh `SCORECARD.md`, `results/*`, `CURRENT-STATE.md`, `MASTER-ROADMAP.md`, `INBOX.md`, and `NEXT-CHAT.md`; secure final **Dual `@jay` + `@hamilton` Brief `H7` Veto Checklist (`A7` §6.2)** `CERTIFIED PASS`; merge `chore/wave-11-close`, confirm Layer 3 CI green, and tag **`v1.0.0`**!
