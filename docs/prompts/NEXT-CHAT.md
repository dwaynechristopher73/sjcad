# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 12 Pre-Wave Hygiene `#108`–`#110` + Mandatory Stage 0 `#111` + Phase 12A `#112`–`#114` (`A || B || C`) `100%` COMPLETE GREEN on `main` (`74028fe` + `chore/wave-12-checkpoint`)** — `P-18 = ~465.6 KB / 500,000 B` [`~34.4 KB` reserve, `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js = 2,595 B`], `0` stale PRs, `16` StrykerJS shards / `71` pure modules [`8/8` new `OR-17` files `>= 50%`], `64/64` Layer 2 `01`–`14` PASS, Dual `@jay` + `@hamilton` Brief `H8` Certified across Stage 0 & Tracks A/B/C) | **Base `main`:** clean `main` post-`chore/wave-12-checkpoint` merge (based on `74028fe`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Execute Wave 12 Phase 12B (`Track D` `W12-APP-INTEGRATION`) -> Stage Close (`chore/wave-12-close` -> tag `v1.1.0`)**

Act as the **Wave 12 Phase 12B & Release Coordinator** following [`AGENTS.md`](../../AGENTS.md), [ADR 022](../decisions/022-wave-12-v1-1-architecture.md), [`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`](./waves/wave-12/WAVE-12-MANIFEST.md), [`docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md`](./waves/wave-12/track-d-app-integration-and-v1-1.md), [A8](../analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md) (**Brief `H8` `H8-T1, H8-T5, H8-T6, H8-T8`**), [ADR 009](../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../decisions/012-multi-team-wave-architecture.md), [ADR 013](../decisions/013-test-strength-gates.md), and [`.agents/rules/05-swarm-preference.md`](../../.agents/rules/05-swarm-preference.md):

1. **Mandatory Startup Reads & Worktree Isolation:**
   - Read `docs/architecture/NORTH-STAR.md` *(100% immutable!)*, `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-11-30-wave-12-exec-checkpoint.md`, `docs/prompts/INBOX.md`, `docs/decisions/022-wave-12-v1-1-architecture.md`, and `docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md`.
   - **Workspace Isolation:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches` (`43eafd7`). Execute Phase 12B Track D and Stage Close strictly in clean isolated worktrees branched off `main` (`git checkout -B feat/wave-12-track-d main`).

2. **Phase 12B — Sole Integrator (`W12-APP-INTEGRATION`, `feat/wave-12-track-d`):**
   - Delegate [`docs/prompts/waves/wave-12/track-d-app-integration-and-v1-1.md`](./waves/wave-12/track-d-app-integration-and-v1-1.md) to `@washington` in an isolated `workspace: "share"` worktree off post-checkpoint `main`:
     - Wire unified shared root barrels (`packages/leather/src/{index,patterns/index}.ts`, `packages/interchange/src/{index,2d/index}.ts`, `packages/interchange/tests/smoke.test.ts`).
     - Extend `packages/app/knowledge-pack-vite-plugin.ts` with Track B's `4` `OR-17` `*-catalog-data.ts` leaves (`W12-R5b`, keeping `0 B` of `leather-knowledge-v1.json` inside `dist/assets/*.js`; note `@jay`'s Stage 0 observation: avoid nested `{ ... }` inside `${...}` template literals or harden `skipJsCommentOrTemplate` cleanly).
     - Wire Realism & `OR-17` Worker/Protocol/Client (`cad.worker.ts` incl. `packed.transferables` zero-copy fix on belt `preview3D`, `P-13 = 0`), `assembly-renderer.ts`, `stitch-lace-renderer.ts` (`THREE.InstancedMesh` + clean `.dispose()`), `leather-dfm-panel.ts` (`DFM-L01` `>= 2.0 mm` vs `DFM-ST-04` `>= 3.0 mm` distinct shop labels, lazy offline `/knowledge/leather-knowledge-v1.json`), `studio-drawer.ts`, `horology-panel.ts`, `main.ts`, `styles.css` (zero `M*` labels, 6-package Single-Side Worker Guard clean, apply `W12-R6` compaction ONLY if needed to hold **`P-18 <= 495,000 B`**).
     - Ship `packages/app/tests/w12-leather-knowledge.test.ts`, Playwright E2E (`product-realism-belt-buckle-watch.spec.ts`, `w12-leather-knowledge.spec.ts`), and Layer 2 Script `15-w12-realism-and-leather-knowledge.handson.ts` (`PROVED_FAIL` negative control + full-size primary-model visual inspection + dedicated atomic golden commit for Script `15` ONLY, leaving `01`–`14` `0.0000%` untouched!).
     - *(Use built-in `12B-a` / `12B-b` 70% context checkpoint valve if needed — never compact!)*
   - Obtain **Dual `@jay` (`CERTIFIED PASS`) + `@hamilton` Brief `H8` (`H8-T1, H8-T5, H8-T6` `METROLOGY & CONVERSION CERTIFIED PASS`)** + green Layer 3 CI (`P-18 <= 495,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`, `69+` Layer 2 steps PASS) -> merge `feat/wave-12-track-d` to `main`.

3. **Stage Close (`chore/wave-12-close` -> tag `v1.1.0`) — Per `WAVE-12-MANIFEST.md` §3.1 (Checkpoint cleanly after Track D if nearing 70% context):**
   - Run uncontended desktop `npm run verify`, `npm run test:coverage` (`Q-02`), `node scripts/check-bundle-size.mjs` (`<= 495,000 B`), `16`-shard `Q-01` StrykerJS (`0` runtime errors, all `6` packages above locked `thresholds.break`), live 3-OS `.github/workflows/cross-os-determinism.yml` (`E-02` `100%` parity), desktop cached `F-02`/`X-05` replay (`0` CAD in Git, honest measured scores, zero tolerance weakening), desktop Layer 2 `01`–`15`, and `npm run bench -- --check-regression` vs `v1.0.0` (`552efaf`, `0` regressions).
   - Perform uniform `1.0.0 -> 1.1.0` version bump across root + `7` workspaces (`npm install --package-lock-only`), polish `CHANGELOG.md`/`README.md`/`docs/USER-GUIDE.md`, refresh `SCORECARD.md`/`CURRENT-STATE.md`/`MASTER-ROADMAP.md`/`INBOX.md`/`NEXT-CHAT.md`, obtain final **Dual `@jay` + `@hamilton` (`H8-T8`) Sign-Off**, merge `chore/wave-12-close`, verify Layer 3 CI green, and cut annotated tag **`v1.1.0`**.
