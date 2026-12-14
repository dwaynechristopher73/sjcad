# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Plan Wave 30 (`v1.19.0`) — Founding Fathers Advisory Swarm (`docs/plan-wave-30`)**

### Verified Clean Baseline (`v1.18.0`, `70b85e8` / `d5cbcf3`)
- **Wave 29 (`v1.18.0`, `ADR 041`) `100%` Complete Green:** `1,385 / 1,385` Vitest (`229` files) | `60 / 60` Playwright E2E | `28 / 28` `manual:audit` (`83` `EQ-*`, `"1.18.0"`, `516,797 B` zero-CDN `dist/manual.html`, SHA-256 `3a0b94c7ff42`) | `139 / 139` Layer 2 `01`–`32` (`4/4 PROVED_FAIL` on Script `32`, `maxDiff = 0.1596% <= 0.50%`, `31/31` historical golden dirs untouched) | `Q-04 = 10.04 s` bench / `10.10 s` warm / `10.11 s` cold (`624` files / `10` groups held, `0` warnings, Max RSS `1.296 GiB`) | `Q-02 = 90.98%` headless (`@sjcad/leather 92.76%` `+0.31 pp`) / `94.88%` Tier-A | Live 2-vCPU CI `114/114` `Q-01` run [`49312649510`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49312649510) (`114/114` live non-zero `shardStats`, **fleet max `27.00 min <= 38.0 min`** [`cam-backplot-b 1,620 s`], `104,367` mutants, **`54.15%` combined `+0.50 pp`**, **`@sjcad/leather 49.39%` `+2.62 pp`** [`killed`-only `47.79%`, `TO = 282`, `M/TO = 1.49×` at `47%`], `@sjcad/horology 67.60%` `2nd` zero-drift run `>= 65%` PASS, `@sjcad/assembly 67.19%` `3rd` zero-drift run, ALL `6/6` floors `60/50/45/65/64/47` PASS) | Live 3-OS `E-02` run [`49312656697`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49312656697) (`5.18.6-sjcad.3` byte-identical) | **`109 / 112` Scorecard** (`81/83` Parity, `25/25` Lead `100%`, `25/25` desktop regression PASS vs `v1.17.0` `053eab2`; `P-01 = 366.445 ms <= 380 ms`, `P-07 = 461.427 ms <= 475.0 ms`, `P-11 = 0.960 ms <= 1.00 ms` Watch on XWayland / `0.350 ms` native Wayland `auto` / `0.870 ms` paired `smallest`, `0` AST violations in `21` `HOT_RAYCAST_METHODS` / `36` decls) | **`P-18 = 486,627 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`13,373 B` reserve vs `500,000 B`; `shop-catalogs-v1.json = 1,195,827 B <= 1,260,000 B`; **`4,633,543 B` `+0 B` frozen WASM**; `dist/sw.js = 2,717 B`) | `OR-14 = 758` / `33` (`100%`) | `INBOX.md` empty (`0` pending items).

### CRITICAL WORKSPACE ISOLATION RULE
- `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`.**
- Provision an isolated planning worktree strictly under **`/tmp/sjcad-w30-plan`** branched cleanly off `origin/main` (`docs/plan-wave-30`, tagged `v1.18.0`).

---

## Founding Fathers Advisory Swarm Charter (`docs/plan-wave-30`)

Orchestrate a clean **Founding Fathers Advisory Swarm** (`@franklin` -> `@hamilton` -> `@adams` -> `@jay`) to lock **Wave 30 (`v1.19.0`)** on `docs/plan-wave-30`:

1. **Benjamin Franklin (`@franklin`) — Research Specification (`docs/research/R33-wave-30-v1-19-scope.md`):**
   - Author the physics, algorithm, worked IEEE-754 fixture, and failure-trap specification for **Option C — `@sjcad/cam` High-Speed Trochoidal / Adaptive Slot Milling, Radial Chip-Thinning Factor (RCTF), Corner Engagement Guard, Cantilever Endmill Deflection & Regenerative Chatter Stability Lobe Diagram (SLD) (`EQ-CAM-014` & `EQ-CAM-015`, `Trap C1`–`Trap C6`)** — strictly 100% pure TypeScript (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`), `52 -> 52` unchanged Worker RPCs, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0` extra WebGL draw calls, zero-fabrication shop envelopes (`sourceTag: 'reference-default'` / `TODO-OWNER` machine stiffness & spindle FRF hooks for Haas NGC / Tormach / Bridgeport Series I), and `K-08 3×` deterministic Markdown/JSON & 1:1 SVG/NC calculation/toolpath handoffs.
2. **Alexander Hamilton (`@hamilton`) — Systems, Metrology & Headroom Analysis (`docs/analysis/A26-wave-30-p18-headroom-and-v1-19-metrology.md`, Binding Brief `H26` `H26-T1..H26-T6`):**
   - **Binary Stage 0A / Stage 0B Verdicts:** Audit `v1.18.0`'s `P-18 = 486,627 B` (`13,373 B` reserve, `-1,873 B` below `488,500 B` Stretch, `-3,373 B` below `490,000 B` Target) and `shop-catalogs-v1.json = 1,195,827 B` (`P-01 = 366.445 ms <= 380 ms`) against heavier Option C `@sjcad/cam` (`+3.5–5.5 KB` projected Br11) -> issue unambiguous binary **`Stage 0A` (`MANDATORY` vs `SKIP`)** and **`Stage 0B` (`NO STAGE 0B REQUIRED`, `4,633,543 B` `+0 B` WASM frozen)** verdicts, auditing any eligible zero-init-deref Wave 29 `@sjcad/leather/src/forming/` tables & `cad.worker.ts`/UI compaction levers while protecting `HOT_RAYCAST_METHODS` (`21`), `P-11` dual-backend policy (`auto <= 0.60 ms` & `smallest <= 1.00 ms` Watch / `<= 1.25 ms` env), and `P-01 <= 380 ms`.
   - **Exact 6-Package `Q-01` Mutant-Math & `114 -> 116`-Shard Fleet Audit (`49312649510` @ `70b85e8`):**
     - Certify upward **`@sjcad/leather` `45% -> 47%` (`+2 pp`)** floor ratchet grounded in live `49312649510` `23`-shard data (`49.3894%` actual, `killed`-only `47.7876%`, `TO = 282`, `+2.3894 pp` / `+420.65` muts margin, `M/TO = 1.49×` at `47%`; `48%` fails `killed`-only at `-0.2124 pp` / `0.87×`) locking `60 / 50 / 47 / 65 / 64 / 47` (plus audit all 5 other packages and live `114`-shard `shardStats` where global slowest `cam-backplot-b = 27.00 min <= 33.0 min` watch -> verify `0` urgent splits ahead of `114 -> 116` shards).
   - **`Q-04` `10`-Group Watch (`10.04 s` bench / `10.10 s` warm / `624` files -> `~632` files):** Confirm whether to hold `10` groups (`domain-cam 49 -> ~54`, well off critical path `kernel-src-and-scripts 74`) or split.
   - **Independent IEEE-754 Verification & Binding Reconciliations of `R33` (`EQ-CAM-014`, `EQ-CAM-015`, `Trap C1`–`C6`)** + finalized **Brief `H26` (`H26-T1..H26-T6`)**.
3. **John Adams (`@adams`) — Architecture Decision, Manifest & Pairwise-Disjoint Track Briefs:**
   - Author `docs/decisions/042-wave-30-v1-19-architecture.md` (`ADR 042`), `docs/prompts/waves/wave-30/WAVE-30-MANIFEST.md`, and all execution briefs (`stage-0a-*.md` if mandated, `track-a-*.md`, `track-b-*.md`, `track-c-*.md`) with exact line-anchored sync maps, mechanical `A ∩ B = ∅` disjointness proof, and binding `P-18`/`P-01`/`P-11` cap ladder.
   - Update `docs/handoffs/CURRENT-STATE.md` and `docs/prompts/NEXT-CHAT.md` on `docs/plan-wave-30` to point directly at executing Wave 30 (`v1.19.0`).
4. **John Jay (`@jay`) — Independent Plan Certification:**
   - Audit every line anchor, allowlist boundary, `A ∩ B = ∅` disjointness proof, zero-drift invariant, and Brief `H26` parity across `R33`, `A26`, `ADR 042`, `WAVE-30-MANIFEST.md`, and all Track Briefs (`PLAN CERTIFIED PASS`) prior to opening and merging the `docs/plan-wave-30` PR to `main`.
