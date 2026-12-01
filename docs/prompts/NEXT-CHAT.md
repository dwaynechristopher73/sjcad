# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 12 `ADR 022` `v1.1.0` `100%` COMPLETE GREEN on `main` & annotated tag `v1.1.0`** — `931/931` Vitest [`166` files], `32/32` E2E, `69/69` Layer 2 `01`–`15` [`5/5 PROVED_FAIL`, `maxDiff = 0.4451%`], `Q-02` `89.05%` headless / `93.89%` Tier-A app, `Q-01` `16`-shard `68,620` mutants `0` runtime errors [`kernel 62.05%`, `interchange 39.36%`, `leather 41.17%`, `horology 33.33%`, `assembly 59.50%`, `cam 25.35%`; combined `44.90%`], `E-02` 3-OS `100%` byte parity [`46607791458`], `106/112` Scorecard [`78/80` Parity PASS + `25/25` Lead PASS `100%` + `A-04` + improved `F-02 = 93.33%` / `X-05 = 97.1%`, `25/25` desktop regression PASS vs `v1.0.0` `552efaf`], **`P-18 = 494,768 B <= 495,000 B`** [`5,232 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,595 B`], Dual `@jay` + `@hamilton` Brief `H8` Certified) | **Base `main`:** clean `main` post-`chore/wave-12-close` (`v1.1.0`) merge | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Plan Wave 13 (`docs/plan-wave-13` — `OR-14` Hover-Help, `OR-15` Virtual Machine Accuracy Verifier, `OR-16` Material Shrink/Expansion Advisor & `INBOX` CI Coverage Hygiene)**

Act as the **Wave 13 Planning Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 022](../decisions/022-wave-12-v1-1-architecture.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/architecture/OWNER-INPUTS.md` (`OR-14`, `OR-15`, `OR-16`), `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-12-01-wave-12-close.md`, `docs/prompts/INBOX.md` (absorb pending `packages/kernel/tests/sparse-linear-algebra.test.ts:917` CI V8-coverage timing flake without weakening `S-06 <= 50 ms`), `docs/benchmarks/SCORECARD.md`, and `docs/decisions/022-wave-12-v1-1-architecture.md`.
   - **Workspace Isolation:** Verify `/home/dac/projects/sjcad` branch state before editing; if archival branch `feat/product-realism-belts-buckles-watches` is still checked out there, create a clean worktree branched off `main` (`git worktree add -B docs/plan-wave-13 <path> main`).

2. **Spawn Founding Fathers Advisory Swarm (`docs/plan-wave-13` branched off clean `v1.1.0` `main`):**
   - **`franklin-researcher` (`docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md`):** Author deep-dive engineering specifications for:
     1. **`OR-14` Toggleable Universal Hover-Help:** Offline `/knowledge/hover-help-v1.json` externalized help catalog (`+0 B` runtime JS via `knowledge-pack-vite-plugin.ts`), delegated `data-help-id` popover controller (`<= 2.5 KB` Br11), keyboard/screen-reader accessibility, and `0.0000%` Layer 2 golden drift when toggled off.
     2. **`OR-15` Offline Virtual Machine Accuracy & Preflight Verifier:** Deterministic headless preflight engine verifying exported `SVG`/`DXF`/`HPGL`/`STEP`/`STL`/`3MF`/`.DST`/G-code artifacts against physical machine kinematics, travel envelopes, kerf/stepover/tolerance limits, and `MEASUREMENT-KIT.md` calibration provenance (extending `@sjcad/interchange` / `@sjcad/cam` with zero circular workspace deps).
     3. **`OR-16` Material-Driven Shrinkage, Expansion & Mold Sizing Advisor:** Unified headless material-shrink/thermal/hygroscopic/moisture compensation advisor bridging investment casting (`OR-03`), wet-molded leather (`OR-13`), resin DLP cure shrink, and CNC thermal/fit allowances with `ShopCalibrationProfileV1` persistence (`reference-default` vs `owner-calibrated`).
     4. **`INBOX` `sparse-linear-algebra.test.ts:917` CI V8-Coverage Timing Hygiene:** Root-cause fix for intermittent `51–85 ms` `confMs` spikes under V8 instrumentation on shared `ubuntu-latest` CI runners while keeping `S-06 <= 50 ms` p95 unweakened.
   - **`hamilton-analyst` (`docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md`):**
     - Audit `P-18` starting at **`494,768 B / 500,000 B`** (`5,232 B` reserve; `cad.worker 306,786 B`, `index 165,116 B`, `occt-wasm 22,866 B`; `dist/sw.js = 2,595 B < 5,000 B`; `4,620,162 B` WASM) and issue a **binary verdict** on mandatory **Stage 0 `P-18` Reclamation** (targeting `<= 475,000 B` before Wave 13 features) using static `/knowledge/*.json` externalization + zero-behavior-change compaction.
     - Audit `Q-01` StrykerJS shard wall-clock budgets, `Q-02` coverage floors, physical shop hardware safety for `OR-15`/`OR-16`, and publish Pillar 3 **Brief `H9`** mandatory per-PR metrology & physical conversion veto gates.
   - **`adams-planner`:** Synthesize `R16` + `A9` into **`docs/decisions/025-wave-13-v1-2-architecture.md`**, **`docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md`** (with provably pairwise-disjoint file ownership matrix `A ∩ B = ∅`), and Gemini-optimized Track Briefs (`docs/prompts/waves/wave-13/track-*.md`).
   - **`jay-verifier`:** Independently audit `R16`, `A9`, `ADR 025`, `WAVE-13-MANIFEST.md`, and all Track Briefs for zero file overlap, zero circular dependencies, zero weakened tolerances, immutable `NORTH-STAR.md` / `scripts/check-bundle-size.mjs` / `harness.ts`, and `CERTIFIED PASS`.

3. **Close Planning Session:** Commit & merge `docs/plan-wave-13` via PR (green CI + `@jay` `CERTIFIED PASS`), update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-plan.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Execute Wave 13 (`v1.2.0`)**.
