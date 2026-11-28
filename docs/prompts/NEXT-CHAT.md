# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 9 Planned & `@jay` `CERTIFIED PASS` on `main` post-`docs/plan-wave-9` merge** — All `M0`–`M7` `100%` complete green, **`689/689`** Vitest, **`27/27`** E2E, **`58/58`** Layer 2 `01`–`12`, **`97/112`** Scorecard `97/97 PASS`, **`P-18 = 495,883 B`** JS / `4,620,162 B` WASM) | **Base `main`:** clean `main` after `docs/plan-wave-9` merge (base `3bfa14d`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 9 (`v1.0.0-rc.1` Production Hardening & Daily-Shop UX) — Staged Mode A Native Mega-Swarm**

Act as the **Wave 9 Execution Coordinator** following [ADR 019](../decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md), [`WAVE-9-MANIFEST.md`](./waves/wave-9/WAVE-9-MANIFEST.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads:**
   - `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` *(absorb `#27` in Track A & mark processed at Wave 9 Close)*, `docs/decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md`, `docs/prompts/waves/wave-9/WAVE-9-MANIFEST.md`, `docs/analysis/A5-wave-9-p18-reclamation-calibration-and-v1-packaging.md`, and `docs/research/R12-wave-9-daily-shop-ux-fsa-pwa-and-v1-release.md`.
2. **Staged Mode A Native Mega-Swarm Execution (Zero Weakening of Immutable `P-18 <= 500,000 B` Total JS):**
   - **Stage 0 (`chore/wave-9-seam-prep` — Mandatory Prerequisite on `main`):** Spawn `washington` (`workspace: "share"`) executing [`pre-wave-9-seam-prep.md`](./waves/wave-9/pre-wave-9-seam-prep.md) (`Lever 1R` + P1 UI consolidation + P2 `cad.worker.ts` deduplication -> **`P-18 <= 475,000 B`** across strictly `3` `.js` assets, **`58/58` Layer 2 `01`–`12` at `0.0000%` diff**, `0` UX changes) -> Dual **`@jay-verifier` (`CERTIFIED PASS`) + `@hamilton-analyst` (Brief `H5` `METROLOGY & CONVERSION CERTIFIED PASS`)** + Layer 3 CI -> merge onto `main`.
   - **Phase 9A (`Track A || Track B` — Strictly Disjoint `A ∩ B = ∅`):** Branch off post-Stage-0 `main` in isolated `workspace: "share"` worktrees:
     - `washington-track-a` (`feat/wave-9-track-a`): [`track-a-metrology-and-calibration.md`](./waves/wave-9/track-a-metrology-and-calibration.md) (`<= Stage0 + 11,000 B`, all 5 metrology/CAM/unit fixes incl. INBOX `#27`, `ShopCalibrationProfileV1` & `CalibrationPanel`, `M*` scrub on `{cam,machinery,horology}-panel.ts`, Layer 2 `01`–`09` `46/46` `0.0000%` PASS + functional/E2E & PNG check of `10`–`12`).
     - `washington-track-b` (`feat/wave-9-track-b`): [`track-b-fsa-pwa-and-docs.md`](./waves/wave-9/track-b-fsa-pwa-and-docs.md) (`<= Stage0 + 4,000 B`, `file-io.ts` FSA + `navigator.webdriver` fallback, `192/512` PNG + `manifest.json` + `pwa-sw-plugin.ts`, `scripts/serve-dist.mjs`, `README.md`/`CHANGELOG.md`/`docs/USER-GUIDE.md` under License Honesty Lock).
     - Obtain Dual `@jay` + `@hamilton` Brief `H5` PASS + Layer 3 CI on both -> merge `Track A -> Track B` onto `main`.
   - **Phase 9B (`Track C` — Sole Ribbon, `main.ts` & Atomic Layer 2 Re-Baseline Integrator):** Branch off post-Phase-9A `main`:
     - `washington-track-c` (`feat/wave-9-track-c`): [`track-c-ribbon-ux-and-v1-wire.md`](./waves/wave-9/track-c-ribbon-ux-and-v1-wire.md) (**`P-18 <= 492,000 B`**, 9-tab first-class Ribbon Workbench, delete all 5 overflow strips & remaining `M*` labels, wire live Track A `CalibrationPanel` + Track B `file-io.ts` in `main.ts`, update E2E/hands-on + add Script `13-w9-daily-shop-ux`, execute ONE atomic `01`–`13` Layer 2 golden re-baseline with `PROVED_FAIL` negative controls) -> Dual `@jay` + `@hamilton` Brief `H5` PASS + Layer 3 CI -> merge onto `main`.
   - **Stage Close (`chore/wave-9-close`):** Coordinator bumps all 8 `package.json` files `0.0.1 -> 1.0.0-rc.1` (+ `package-lock.json`), wires `"start": "node scripts/serve-dist.mjs"`, cleans the 4 minor doc-hygiene items in `WAVE-9-MANIFEST.md` §3, runs full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop `npm run test:handson` (`01`–`13` PASS), obtains Dual `@jay` + `@hamilton` Brief `H5` PASS (`P-18 <= 492,000 B`), closes INBOX `#27`, and advances `NEXT-CHAT.md` to **Wave 10**.
3. **70% Hard Context Ceiling (`.agents/rules/03-context-budget-handoff.md`):** If approaching 70% context after Stage 0 or Phase 9A merges cleanly onto `main`, stop cleanly, write a session handoff, and update `docs/prompts/NEXT-CHAT.md` to resume at the next unmerged Wave 9 stage rather than compacting.
