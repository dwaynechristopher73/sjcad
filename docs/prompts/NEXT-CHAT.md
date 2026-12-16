# SJ Cad — Single Canonical Next-Chat Pointer (`docs/prompts/NEXT-CHAT.md`)

> **Rule (`.agents/rules/04-next-chat-prompt.md`):** This file on `main` is the **sole authoritative launch prompt** for the next primary session. Start every new primary chat with:
> `Run docs/prompts/NEXT-CHAT.md on SJ Cad.`

---

## Active Queue Target — **Plan Wave 33 (`v1.22.0`, `ADR 045`) — Founding Fathers Advisory Swarm (`docs/plan-wave-33`)**

- **Verified Green Base (`v1.21.0` — `d3f2c2a` / `92951e2`, `ADR 044`):**
  - `1,454 / 1,454` Vitest (`238` files), `63 / 63` Playwright E2E (`41` `.spec.ts` files), `31 / 31` `manual:audit` (`89` `EQ-*`, `"1.21.0"`, `576,394 B` zero-CDN `manual.html` SHA-256 `1572ff7bd52d`), `151 / 151` Layer 2 `Q-05` (`35/35` scripts `01`–`35`, Script `35` `4/4 PROVED_FAIL`, `0` hooks, `102/151` exact `0 px`, `maxDiff = 0.1739% <= 0.50%`), `OR-14` `787` entries / `33` prefixes (`100%`), `Q-02` `91.16%` headless (`@sjcad/leather 93.08%`, `@sjcad/horology 92.26%`) / `94.88%` Tier-A (`86.24%` branches), `Q-04 = 10.11 s` bench / `10.35 s` cold / `10.10 s` warm (`648` files / `10` groups, `0` warnings).
  - **Bundle & Perf (`P-18` / `P-01` / `P-11` @ `92951e2`):** **`P-18 = 486,207 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (**`13,793 B` reserve** vs immutable `500,000 B` across `3` `.js` assets; `0 B` diff vs C `libbrotlienc.so.1`; `4,633,543 B` `+0 B` frozen `occt-wasm@5.18.6-sjcad.3`; `dist/sw.js = 2,767 B`; canonical `shop-catalogs-v1.json = 1,417,344 B <= 1,450,000 B` [`122` keys]; role-split `main = 620,716 B <= 650 KB` [`33` keys] & **`worker = 1,083,176 B <= 1,150 KB` [`95` keys — ONLY `16,824 B` below the `1,100 KB` Option 2 Role-Pruned `copyTable` trigger!]**), **`P-01 = 353.100 ms <= 360 ms` Stretch**, **`P-07 = 446.162 ms <= 475.0 ms`**, paired **`P-11 = 0.360 ms` Wayland `auto` (`<= 0.60 ms` Target) / `0.970 ms` XWayland bench (`<= 1.00 ms` Watch; standalone `smallest` `1.065 ms <= 1.25 ms` Env)**, **`109/112` Scorecard** (`25/25` desktop regression PASS vs `v1.20.0` `4c0fd03`), live `121/121` `Q-01` (`49706073630`, `55.70%` combined, `108,963` mutants, **`@sjcad/leather 51.22%` `+1.83 pp`**, `@sjcad/assembly 71.48%` passing new `67%` floor, global max shard `29.83 min <= 33.0 min` watch) & live 3-OS `E-02` (`49706077312`).
- **CRITICAL WORKSPACE ISOLATION RULE:** `/home/dac/projects/sjcad` still holds archival branch `feat/product-realism-belts-buckles-watches`. **NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`.** Provision the Wave 33 Planning worktree strictly under **`/var/tmp/sjcad-w33-plan`** on branch `docs/plan-wave-33` branched off `origin/main` (`v1.21.0`).

---

## Mandatory Founding Fathers Planning Swarm Deliverables (`docs/plan-wave-33`)

Launch the Founding Fathers Advisory Swarm (`@franklin`, `@hamilton`, `@adams`, `@jay`) strictly inside `/var/tmp/sjcad-w33-plan` (`docs/plan-wave-33`, `0` runtime code edits) to produce and certify:

1. **Benjamin Franklin (`@franklin`) — `docs/research/R36-wave-33-v1-22-scope.md`:**
   - Scope **Option D — `@sjcad/horology` `HG-3` Mechanical Chronograph (Column-Wheel, Horizontal/Vertical Clutch, Heart-Cam Zero-Reset Torque & Hammer Impact) + Calendar Jumper-Spring & Quickset Danger-Zone Mechanics (`EQ-HORO-014` / `EQ-HORO-015`)** as 100% pure-TS headless modules (`<= 520 LOC` each, `0` OCCT calls, `+0 B` frozen WASM `5.18.6-sjcad.3`, `0` `TS2308` collisions against `packages/horology/src/**`, `K-08 3×` deterministic calculation sheets & 1:1 2D SVG/DXF schematics, explicit `'reference-default'` vs `'owner-measured'` provenance, `horology` profile `1e-4 / 1e-6 mm`, `0` proprietary movement IP).
   - Provide exact closed-form governing equations, failure-trap matrices, and `>= 12` worked canonical IEEE-754 fixtures for independent dual-runtime cross-verification by `@hamilton`.
2. **Alexander Hamilton (`@hamilton`) — `docs/analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md` (Brief `H29-T1..H29-T6`):**
   - **Empirical `P-18` & Two-Tier `shop-catalogs` Role-Split Audit (Binary Stage 0A / Option 2 Verdict):**
     - Audit `v1.21.0` App JS (`486,207 B` — `13,793 B` reserve vs `500,000 B`, `+1,207 B` above the `485,000 B` Mandatory Stage 0A trigger), audit **`W33-R1a` (`98 -> 99`)** harvesting **`ZIPPER_GAUGE_REFERENCE_CATALOG`** from Wave 32's `@sjcad/leather/src/closures/zipper-channel-and-corners.ts` (verifying live worker import, zero module-init derefs, raw byte yield, and rejecting any tree-shaken/marginal tables), and issue a binding verdict on **Option 2 Role-Pruned `copyTable`** (`shop-catalogs-worker-v1.json = 1,083,176 B`, only `16,824 B` below the `1,100,000 B` trigger vs `1,150,000 B` cap, canonical `1,417,344 B` vs `1,450,000 B` cap — `-150 KB` worker / `-180 KB` main relief preserving `P-01 <= 360 ms` Stretch!). Confirm **`NO STAGE 0B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B`).
   - **Live `121`-Shard `Q-01` Mutant-Math & `@sjcad/leather` Floor Lock (`49706073630` @ `d3f2c2a`):**
     - Audit `@sjcad/leather`'s live `25`-shard telemetry (`51.2170%`, `K = 9,228`, `TO = 283`, `scored = 18,570`, `killed`-only `49.6931%`): issue a binding ruling between **`47% -> 48%` (`+1 pp`, `M/TO = 2.11× >= 2.00×`, `kOnly +1.6931 pp`)** vs **`47% -> 49%` (`+2 pp`, `M/TO = 1.45×`, `kOnly +0.6931 pp`)**; verify **`0` urgent shard splits** (global max `leather-patterns-stitch = 29.83 min <= 33.0 min` watch); plan `121 -> 123` shards (`horology 6 -> 8`).
   - **`Q-04` `10 -> 11` Split & `scripts/run-lint.mjs:146` Concurrency Watch:**
     - Live `v1.21.0` `Q-04 = 10.11 s` bench / `10.10 s` warm (`648` files / `10` groups, `domain-horology-asm = 83`). With Wave 33 Option D adding `+5` horology files (`domain-horology-asm 83 -> 88 > 85`), rule on **holding `10` groups** vs **proactively splitting `domain-horology-asm` (`10 -> 11`) AND raising `scripts/run-lint.mjs:146` `Math.min(10, ...) -> Math.min(12, ...)`** (updating `w11-group-q-tools.test.ts:360`) so the 11th group never serializes!
   - **Independent Dual-Runtime (`Python` + `gjs`) IEEE-754 Verification & Pillar 3 Brief `H29` (`H29-T1..H29-T6`):**
     - Cross-verify 100% of `R36` fixtures to `0.000000e+00`, lock any Reconciliations, verify `horology` precision (`1e-4 / 1e-6 mm`), `0.000 µm` unit parity, `P-07` (`29`-run series), held dual-backend `P-11`, and bind Brief `H29` gates.
3. **John Adams (`@adams`) — `docs/decisions/045-wave-33-v1-22-architecture.md`, `docs/prompts/waves/wave-33/WAVE-33-MANIFEST.md`, Track Briefs & Queue Advance:**
   - Synthesize `R36` + `A29` into `ADR 045`, `WAVE-33-MANIFEST.md`, pairwise-disjoint Stage 0A + Track A–C execution briefs (`Track A ∩ Track B = ∅`), `docs/handoffs/sessions/2026-12-16-wave-33-plan.md`, updated `CURRENT-STATE.md`, and advance `NEXT-CHAT.md` to Execute Wave 33 (`v1.22.0`).
4. **John Jay (`@jay`) — Independent Plan Certification:**
   - Audit zero-conflict file ownership, exact live `v1.21.0` line anchors, zero runtime edits in the planning PR, and `npm run lint` / `w11` / `manual:audit` integrity before merging `docs/plan-wave-33` to `main`.
