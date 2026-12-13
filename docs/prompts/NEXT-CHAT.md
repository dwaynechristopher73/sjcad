# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Plan Wave 28 (`v1.17.0`) — Founding Fathers Planning Swarm (`docs/plan-wave-28` in `/tmp/sjcad-w28-plan`)**

- **Clean Release Base:** `origin/main` (**annotated tag `v1.16.0`**, integrated code `53b64c2` + uniform `1.15.0 -> 1.16.0` version bump `6436176` + Stage Close PR — Wave 27 `ADR 039` `100%` COMPLETE GREEN!)
- **CRITICAL WORKSPACE ISOLATION RULE:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`.** Provision a clean isolated git worktree at **`/tmp/sjcad-w28-plan`** on branch **`docs/plan-wave-28`** branched off `origin/main` (`v1.16.0`).
- **Verified `v1.16.0` Ground Truth Entering Wave 28 Planning:**
  - **Tests & Quality Gates:** `1,341 / 1,341` Vitest (`223` files) | `58 / 58` Playwright E2E | `26 / 26` `manual:audit` (`79` `EQ-*`, `"1.16.0"`, `475,159 B` zero-CDN `dist/manual.html`, SHA-256 `ea538a759416`) | `131 / 131` Layer 2 `01`–`30` (`maxDiff = 0.2114% <= 0.50%`, `0.0000% (0 px)` on `26-01`..`30-04`, Script `30` `4/4 PROVED_FAIL`, `29/29` historical golden dirs untouched) | `OR-14 = 740` entries / `33` prefixes `100%` | `Q-02 = 90.86%` headless (`@sjcad/assembly 93.09%` `+0.96 pp`) / `94.90%` Tier-A | `Q-04 = 10.06 s` bench / `9.87 s` warm `< 10.80 s` (`607` files / `10` groups, `0` warnings, Max RSS `1.292 GiB`)
  - **Live 2-vCPU CI `110`-Shard `Q-01` (`49133055285` @ `53b64c2`):** **`110/110` PASS on attempt 1**, **max shard `26.20 min <= 38.0 min`** (`leather-stitching-engines`; proactive `cam-probing-pickup` split succeeded dramatically: `-a = 12.97 min`, `-b = 18.02 min` down from `32.52 min`!; new `assembly-mechanisms-kinematics = 10.58 min`, `assembly-mechanisms-joints = 7.90 min`), `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, **`101,817` mutants**, **combined `53.25%` (`+0.54 pp`)**, **`@sjcad/assembly 67.19%` (`+4.66 pp`!, `killed`-only `64.9612%`, `TO = 132`, `scored = 5,922`)**, **`@sjcad/leather 46.77%` (`2nd` consecutive zero-drift live CI run, `0`-mutant drift, `killed`-only `45.1125%`, `TO = 276`)**, `@sjcad/horology 61.15%` (`3rd` consecutive zero-drift run), `@sjcad/cam 48.90%`, `@sjcad/kernel 60.62%`, `@sjcad/interchange 51.66%`, ALL `6/6` floors `60/50/44/59/61/47` PASS
  - **Live 3-OS `E-02` (`49133058342` @ `53b64c2` + Linux `6436176`):** `linux`/`darwin`/`win32` `100%` byte-identical + `matchesNodeKernel: true` on `5.18.6-sjcad.3`
  - **Scorecard, Perf & `P-18` (`6436176`):** **`109 / 112` Scorecard** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s), **`25/25` desktop regression PASS vs `v1.15.0` (`b521eaf`)**, **`P-01 = 359.87 ms <= 380 ms` Target** (`-114.40 ms` / `-24.1%` vs `v1.15.0`!), `P-07 = 458.986 ms <= 475.0 ms`, `P-09 = 2,808.89 fps`, `P-10 = 95.43 fps`, **`P-11 = 1.00 ms <= 1.00 ms` Hard Watch** (`face 0.94 ms`, `edge 1.00 ms`; `0` AST violations in `18` `HOT_RAYCAST_METHODS`), `P-13 = 0`, `P-17 = 0`, **`P-18 = 489,376 B <= 490,000 B` Target** (`10,624 B` reserve vs `500,000 B`, `-624 B` below Target, `0 B` diff vs C `libbrotlienc.so.1`, `3` `.js` assets, `shop-catalogs-v1.json = 1,116,643 B`), **`4,633,543 B` `+0 B` frozen WASM (`5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch)**, `dist/sw.js = 2,717 B < 5,000 B`

---

## Mission — Founding Fathers Advisory & Architecture Planning Swarm (`Wave 28`, `v1.17.0`)

Provision `/tmp/sjcad-w28-plan` (`git worktree add -b docs/plan-wave-28 /tmp/sjcad-w28-plan origin/main`) and orchestrate the Founding Fathers Planning Swarm (`@franklin` -> `@hamilton` -> `@adams` -> `@jay` Plan Certification):

1. **Benjamin Franklin (`@franklin` -> `docs/research/R31-wave-28-v1-17-scope.md`):**
   - Propose high-value Wave 28 (`v1.17.0`) vertical flagship options aligned with `NORTH-STAR.md` & `OWNER-INPUTS.md` following the completed vertical rotation (Wave 24 CAM -> Wave 25 Horology -> Wave 26 Leathercraft -> Wave 27 Industrial Machinery), prioritizing **Owner Vertical Rank #1 Leathercraft**, **Vertical Rank #3 Mechanical Horology**, or **Multi-Axis CAM / Shop Metrology** pure-TS zero-WASM flagship capabilities with exact closed-form physics, shop hardware compatibility (`OR-01`–`OR-18`), worked numerical traps, and `52 -> 52` unchanged Worker RPC integration.
2. **Alexander Hamilton (`@hamilton` -> `docs/analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md` & Binding Brief `H24`):**
   - **Empirical `P-18` Headroom & Binary Stage 0A / Stage 0B Verdicts:** With `v1.16.0` App JS at **`489,376 B`** (`624 B` under `490,000 B` Target, `10,624 B` reserve vs `500,000 B`), issue a binding **Stage 0A (`MANDATORY` vs `SKIP`)** verdict (auditing newly bundled Wave 27 static tables in `packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts` for zero-init-deref externalization + `cad.worker.ts`/`ui/` compaction while keeping `shop-catalogs-v1.json <= 1,260,000 B` and `P-01 <= 380 ms`) and **Stage 0B** verdict (`occt-wasm@5.18.6-sjcad.3` frozen `+0 B` at `4,633,543 B`).
   - **`P-11` Hover-Pick Latency Guard:** Audit why `P-11` measured `1.00 ms` (`face 0.94 ms`, `edge 1.00 ms` — right at the `1.00 ms` Hard Watch vs `0.90 ms` Target despite `0` AST violations in `18` `HOT_RAYCAST_METHODS` and `0` edits to `main.ts`/`viewport/**`) and lock Wave 28 `P-11 <= 0.90 ms` Target / `<= 1.00 ms` Hard Watch protection.
   - **Exact 6-Package `Q-01` Mutant-Math on Live CI `49133055285` (`110/110` PASS, `53.25%` combined, `101,817` mutants):**
     - Evaluate **`@sjcad/assembly` `61% -> 64%`** (`+3 pp`, `67.19%` actual, `killed`-only `64.9612%`, `TO = 132`, `M/TO = 1.43×` at `64%`) after Wave 27's `+4.66 pp` 6-shard surge!
     - Evaluate **`@sjcad/leather` `44% -> 45%`** (`+1 pp`, `46.77%` actual on **2nd consecutive zero-drift live CI run**, `killed`-only `45.1125%`, `TO = 276`, `M/TO = 1.07×` at `45%`) under `A23` §2.3's 2-run zero-drift rule!
     - Confirm **zero urgent `Q-01` shard splits** (`110/110` max shard dropped from `32.52 min -> 26.20 min`, `11.80 min` below `38.0 min` cap!).
   - **`Q-04` `10`-Group Watch:** Audit `10.06 s` bench / `9.87 s` warm (`< 10.80 s` target, `< 10.60 s` watch, `607` files / `10` groups, `0` warnings) and issue binding **HOLD `10` groups vs split** verdict.
   - **Independent IEEE-754 Verification & Binding Brief `H24` (`H24-T1..H24-T6`):** Independently verify every equation & trap in `R31` in Node.js double precision.
3. **John Adams (`@adams` -> `docs/decisions/040-wave-28-v1-17-architecture.md`, `docs/prompts/waves/wave-28/WAVE-28-MANIFEST.md` & Track Briefs):**
   - Lock `ADR 040`, pairwise-disjoint file ownership matrix (`Track A ∩ Track B = ∅`), binding `P-18`/`P-01`/`P-11` cap ladder, `OR-14` & `OR-18` (`"1.17.0"`) sync plan, and executable Track Briefs.
4. **John Jay (`@jay` — Independent Plan Certification):**
   - Audit `R31`, `A24` / Brief `H24`, `ADR 040`, `WAVE-28-MANIFEST.md`, and all Track Briefs for zero-overlap file ownership, line-anchor accuracy, and `NORTH-STAR.md` compliance -> merge `docs/plan-wave-28` PR to `main` and advance `NEXT-CHAT.md` to execute Wave 28 (`v1.17.0`).
