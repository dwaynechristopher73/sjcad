# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Execute Wave 26 (`v1.15.0`, `ADR 038`) — Staged Mode A Mega-Swarm (`Stage 0A -> Phase 26A [Track A || Track B] -> Phase 26B [Track C] -> Stage Close -> tag v1.15.0`)**

- **Authority Pack (Merged on `main` via `docs/plan-wave-26` off `v1.14.0` `4828c3d`):**
  - Architecture Decision: [`docs/decisions/038-wave-26-v1-15-architecture.md`](../decisions/038-wave-26-v1-15-architecture.md) (`ADR 038`)
  - Research Spec: [`docs/research/R29-wave-26-v1-15-scope.md`](../research/R29-wave-26-v1-15-scope.md) (`R29` — Option A Leathercraft Contoured Frustum & Graded Belt/Strap Production Studio, Hardware Fastener Stackup, Edge-Lacing / Spiral-Disc CAM & Tannery Hide-Region Yield `ft²` / Zero-Fabrication BOM)
  - Metrology & Systems Analysis: [`docs/analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md`](../analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md) (`A22` — Binding **Brief `H22`** `H22-T1..H22-T6`)
  - Master Wave Manifest: [`docs/prompts/waves/wave-26/WAVE-26-MANIFEST.md`](./waves/wave-26/WAVE-26-MANIFEST.md)
  - Execution Briefs:
    - Stage 0A: [`stage-0a-p18-reclamation.md`](./waves/wave-26/stage-0a-p18-reclamation.md) (`W26-STAGE0A-P18-RECLAMATION`, `H22-T1`)
    - Phase 26A Track A: [`track-a-q01-q04-ratchet-and-lint-split.md`](./waves/wave-26/track-a-q01-q04-ratchet-and-lint-split.md) (`W26-Q01-Q04-RATCHET-AND-LINT-SPLIT`, `H22-T2`)
    - Phase 26A Track B: [`track-b-headless-leather-production.md`](./waves/wave-26/track-b-headless-leather-production.md) (`W26-HEADLESS-LEATHER-PRODUCTION`, `H22-T3` + `H22-T4`)
    - Phase 26B Track C: [`track-c-app-integration-and-v1-15.md`](./waves/wave-26/track-c-app-integration-and-v1-15.md) (`W26-APP-INTEGRATION-AND-V1-15`, `H22-T5` + `H22-T6`, w/ `26B-a`/`26B-b` 70% valve)
- **CRITICAL WORKSPACE ISOLATION RULE:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`.** Provision clean isolated git worktrees strictly under `/tmp/sjcad-w26-*` branched off `origin/main` (`/tmp/sjcad-w26-stage0a`, `/tmp/sjcad-w26-track-a`, `/tmp/sjcad-w26-track-b`, `/tmp/sjcad-w26-track-c`, `/tmp/sjcad-w26-close`).
- **Binding Stage 0 Verdicts & `P-18` Hard Cap Ladder (`A22` §1.4):**
  - **Stage 0A:** **`MANDATORY STAGE 0A REQUIRED`** (`chore/wave-26-seam-prep`, sequential FIRST: `489,478 B -> <= 482,000–484,000 B` Target / **`<= 484,500 B` Hard Cap**, `>= 15,500 B` reserve vs `500,000 B`; `W26-R1..W26-R4` incl. `5` Wave 25 horology tables `67 -> 72+` excluding `DEFAULT_POISE_AMPLITUDES_DEG`; strictly preserves `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms`, `PROP_ACCESS_MIN_LEN = 5`, `e953436` two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` `0` rogue keys, ALL `4` `W25-R4` AST soundness tests, and all `6` banned table groups).
  - **Stage 0B:** **`NO STAGE 0B REQUIRED`** (`occt-wasm@5.18.6-sjcad.3` FROZEN **`+0 B`** at **`4,633,543 B`**!).
  - **Phase 26A (`Track A || Track B`):** **`+0 B`** strict vs Stage 0A (`<= 484,500 B`); **Phase 26B (`Track C`) & Stage Close (`v1.15.0`):** Target **`<= 490,000 B`** (Stretch `<= 488,000 B` / Hard Cap **`<= 495,000 B`**), `dist/sw.js <= 2,900 B`.

## Mission — Execute Wave 26 (`v1.15.0`) Staged Mode A Mega-Swarm

Orchestrate the full staged Wave 26 execution pipeline strictly inside isolated `/tmp/sjcad-w26-*` worktrees, requiring **Mandatory Dual Independent Sign-Off (`@jay` 3-layer QA + `@hamilton` Brief `H22`)** on every single PR before merging to `main`:

1. **Stage 0A — Sequential FIRST (`chore/wave-26-seam-prep` in `/tmp/sjcad-w26-stage0a`):**
   - Spawn `@washington` / `@continental-builder` against [`stage-0a-p18-reclamation.md`](./waves/wave-26/stage-0a-p18-reclamation.md).
   - Certify via `@jay` + `@hamilton` (**`H22-T1`**: `P-18 <= 484,500 B` Hard / `<= 482–484 KB` Target, `0 B` C `libbrotlienc.so.1` match, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`, `P-11 <= 0.90 ms`, `W25-R4` `4/4`, `0` rogue `chunkCopyBlocks` / `0` unused / `0` OOB, `123/123` Layer 2 `01`–`28` `0.0000%` drift) -> merge PR to `main`.
2. **Phase 26A — Parallel Pairwise-Disjoint Tracks (`Track A || Track B`, `Writable(A) [5] ∩ Writable(B) [6] = ∅`):**
   - Branch concurrently off post-Stage-0A `main`:
     - **Track A (`feat/wave-26-track-a` in `/tmp/sjcad-w26-track-a`):** Execute [`track-a-q01-q04-ratchet-and-lint-split.md`](./waves/wave-26/track-a-q01-q04-ratchet-and-lint-split.md) — lock `Q-01` **`60/50/42/58/61/47`** (`@sjcad/horology 41% -> 58%`, `@sjcad/cam 46% -> 47%` + CLI fail controls `57% < 58.00%` & `46% < 47.00%`), split `Q-04` `9 -> 10` (`app-src-ui` `28` + `app-src-core` `28` w/ desktop cap `<= 9` & CI `=== 4`), verify `Q-02`, read-only cached corpora, and `+0 B` `P-18` -> Dual `@jay` + `@hamilton` (**`H22-T2`**) -> merge to `main`.
     - **Track B (`feat/wave-26-track-b` in `/tmp/sjcad-w26-track-b`):** Execute [`track-b-headless-leather-production.md`](./waves/wave-26/track-b-headless-leather-production.md) — pure-TS Option A in unbarreled `packages/leather/src/production/` (`EQ-LEATH-014`, `EQ-LEATH-015`, `Trap L5`–`L10` + ALL `3` Hamilton IEEE-754 reconciliations, `>= 92%` V8, `>= 75%` local Stryker, `0` `RuntimeError`s, `K-08 3×`, `+0 B` App JS!) -> Dual `@jay` + `@hamilton` (**`H22-T3` + `H22-T4`**) -> merge to `main`.
3. **Phase 26B — Sole App Integrator (`feat/wave-26-track-c` in `/tmp/sjcad-w26-track-c`, w/ `26B-a`/`26B-b` 70% Valve):**
   - Branch off post-26A `main` and execute [`track-c-app-integration-and-v1-15.md`](./waves/wave-26/track-c-app-integration-and-v1-15.md) — wire `packages/leather/src/index.ts`, expand `Q-01` `105 -> 107` shards (`104` Ph. 2A, `121` pure modules, `18` split files unchanged), wire `52 -> 52` `BUILD_LEATHER_PATTERN` `'production-grading-lacing'` (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls, Single-Side Worker Guard), mount contextual `[hidden]` `leather-production-controls` in `StudioDrawer` (`0.0000%` drift on `01`–`28`), run mandatory two-pass `shop-catalogs-v1.json` refresh (`<= 490,000 B` Target), sync `OR-14` (`724 -> 732` / `33`) & `OR-18` (`75 -> 77` `"1.15.0"`, preserved `"adr"`, `25/25`), ship E2E (`56 -> 57`) & Layer 2 Script `29` (`123 -> 127`, `4/4 PROVED_FAIL`, `28/28` historical dirs untouched) -> Dual `@jay` + `@hamilton` (**`H22-T5` + `H22-T6`**) -> merge to `main`.
4. **Stage Close (`chore/wave-26-close` in `/tmp/sjcad-w26-close` -> Annotated Tag `v1.15.0`):**
   - Execute `WAVE-26-MANIFEST.md` §3.2 Stage Close Runbook: uniform `1.14.0 -> 1.15.0` bump (`9` files, `+17/-17`), uncontended desktop `verify` / `manual:audit` (`25/25`) / `Q-02` / C `libbrotlienc.so.1` `P-18`, **LIVE 2-vCPU CI `107`-shard `Q-01` run (`107/107 <= 38.0 min`, `6/6` floors `60/50/42/58/61/47` PASS + inspect `cam-probing-pickup <= 33.0 min` watch & `@sjcad/leather` `21`-shard surge!)**, **LIVE 3-OS `E-02` run (`5.18.6-sjcad.3`)**, fresh cached corpora, Layer 2 `01`–`29` (`127/127`), uncontended `bench --check-regression` vs `v1.14.0` (`7d616ef`, `25/25 PASS`, `P-07 <= 475.0 ms`, `P-11 <= 0.90 ms`), Coordinator-Only release docs -> Dual `@jay` + `@hamilton` (**`H22-T6`**) Sign-Off -> merge PR -> cut annotated tag **`v1.15.0`**.
