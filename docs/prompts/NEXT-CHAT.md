# Next Chat — Plan Wave 35 (`v1.24.0`, `ADR 047`) — Founding Fathers Advisory Swarm (`docs/plan-wave-35`)

> **CRITICAL WORKSPACE ISOLATION RULE (STANDING):**
> - **NEVER read, inspect, or modify anything under `/home/dac/projects/sjcad`.**
> - Provision ALL Wave 35 worktrees strictly under `/var/tmp/sjcad-w35-*` off `origin/main` (starting with `/var/tmp/sjcad-w35-plan` on branch `docs/plan-wave-35`).
> - Keep `/tmp` clean; pass `TMPDIR=/var/tmp` for heavy Playwright/Chromium or Stryker runs.

---

## Verified Ground-Truth Baseline (`v1.23.0` — `9476140` / `2892d0e`)

- **Wave 34 (`v1.23.0`, `ADR 046`) 100% Complete Green:** Shipped Flagship **Option C `@sjcad/cam` Holemaking, Helical Thread-Milling Kinematics (`EQ-CAM-016`) & Deep-Hole Peck-Drilling / Rigid-Tapping Overtravel Bench (`EQ-CAM-017`, `Trap C7`–`Trap C12`)** over `52 -> 52` unchanged Worker RPCs with `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css` throughout ALL of Wave 34.
- **Tests & E2E:** **`1,500 / 1,500`** Vitest (`244` files: `kernel 64/415`, `interchange 37/162`, `leather 32/191`, `horology 24/112`, `assembly 13/71`, `cam 22/142`, `app 52/407`); **`65 / 65`** Playwright E2E (`43` specs, `0` errors); **`159 / 159`** Layer 2 Hands-On across `01`–`37` (`maxDiff = 0.1751% <= 0.50%`, `106/159` exact `0 px`, `37-01..37-04` `0.0000%`, `0` hooks, **`36/36` historical goldens untouched**).
- **Bundle & Perf (`P-18` / `P-01` / `P-11`):**
  - App JS **`487,982 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`12,018 B` reserve vs `500,000 B`; `cad.worker-BaB7X4Rj.js 339,383 B`, `index-DcaJLIKn.js 125,726 B`, `occt-wasm-BEzDH1gU.js 22,873 B`, `0 B` diff vs C `libbrotlienc.so.1`).
  - Kernel WASM **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, `+0 B` frozen, `166,457 B` below `4.800 MB` watch — **`NO STAGE 0B`**).
  - Option 2 Role-Split Catalogs: canonical `shop-catalogs-v1.json = 1,514,785 B <= 1,650,000 B` (`127` keys, `103` `W15_STATIC_TABLE_SPECS`), emitted `dist/knowledge/shop-catalogs-main-v1.json = 496,512 B <= 650,000 B` (`34` keys) & `worker = 1,081,148 B <= 1,150,000 B` (`99` keys, `68,852 B` worker headroom), `dist/sw.js = 2,767 B <= 2,850 B`, `0` empty-string derefs, `0` `_B[` in `21` `HOT_RAYCAST_METHODS` / `36` AST decls.
  - **`P-01 = 352.115 ms <= 360 ms` Stretch** (`p95 353.436 ms`; paired `auto 348.155 ms` / `smallest 355.560 ms`); **`P-07 = 448.195 ms <= 475 ms`**; **`P-11 = 0.85 ms <= 1.00 ms` Watch** on default XWayland bench (`0.375 ms` paired native Wayland `auto <= 0.60 ms` Target / `1.005 ms` paired `smallest`); **`25/25` desktop regression PASS vs `v1.22.0` (`fccf18b`)**.
- **Mutation (`Q-01`, `125` Shards / `137` Pure Modules / `20` Split Files):** Live 2-vCPU CI run [`50387312562`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50387312562) @ `9476140` **`125/125` PASS**, `113,494` mutants, `0` runtime errors, **combined `56.81%` (`+0.54 pp`)**, `6/6` floors **`60/50/48/70/67/49`** PASS:
  - `@sjcad/kernel`: `60.63%` (floor `60%`)
  - `@sjcad/interchange`: `51.66%` (floor `50%`)
  - `@sjcad/leather`: `51.22%` (floor `48%`, `3rd` zero-drift)
  - `@sjcad/horology`: `73.31%` (floor `70%` PASS, `2nd` zero-drift)
  - `@sjcad/assembly`: `71.48%` (floor `67%`, `4th` zero-drift)
  - **`@sjcad/cam`**: **`54.48%` (`+2.60 pp`!, `28` shards, `K=10,788`, `TO=191` [`0.95%`], `S=6,360`, `NC=2,813`, `scored=20,152`, `killed`-only `53.53%`, `M/TO = 3.67×` @ `51%` / `2.62×` @ `52%`)** — solidly eligible for Wave 35 upward ratchet!
  - Global max shard **`cam-verify = 1,593 s` (`26.55 min <= 33.0 min` watch)**, `leather-unroll-analytic-a = 1,591 s` (`26.52 min`), `cam-backplot-b = 1,206 s` (`20.10 min`), `cam-holemaking-thread-mill = 86.80%` (`1,155 s`), `cam-holemaking-drill-tap = 84.73%` (`1,045 s`) -> **`0` urgent shard splits for Wave 35!**
- **Lint (`Q-04`), Coverage (`Q-02`), Cross-OS (`E-02`), `OR-14` & `OR-18`:**
  - **`Q-04`:** `0` errors / `0` warnings across **`664` files / `11` groups** in **`10.79 s` cold / `10.42 s` warm** (`bench: 10.97 s`) — **evaluate `11`-group hold vs proactive `12`-group split in Wave 35!**
  - **`Q-02`:** Combined Headless **`91.30%`** lines / **`83.08%`** branches / **`96.31%`** funcs (`@sjcad/cam 95.35%`); `@sjcad/app` Tier-A **`94.88%`** / **`86.24%`** / **`88.57%`**.
  - **`E-02`:** Live 3-OS run [`50387317586`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50387317586) @ `9476140` + Linux `2892d0e` (`linux`/`darwin`/`win32` `100%` byte-identical + `matchesNodeKernel: true`).
  - **`OR-14`:** `807` entries / `33` prefixes (`100%`). **`OR-18`:** `93` `EQ-*` (`"1.23.0"`, `33/33` `manual:audit`, `dist/manual.html = 610,240 B`, SHA-256 `096a9d2c41c4`).
  - **Scorecard & Corpora:** `109 / 112` (`81/83` Parity, `25/25` Lead `100%`, fresh `2892d0e` `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `0` leaks).

---

## Mission — Founding Fathers Advisory Swarm for Wave 35 (`v1.24.0`, `ADR 047`)

Launch a parallel Founding Fathers Advisory Swarm inside `/var/tmp/sjcad-w35-plan` (`docs/plan-wave-35` off `origin/main` `v1.23.0`) to produce the complete, Dual-Signed (`@jay` + `@hamilton`) Wave 35 planning pack:

1. **`@franklin` — Research Spec `docs/research/R38-wave-35-assembly-bearing-l10h-preload-thermal.md`:**
   - Architect Flagship **Option B (`@sjcad/assembly` Owner Rank #2 — Rolling-Element Bearing `L10h` / ISO 281 Modified Rating Life `L_nmh` Fatigue Life & Duplex Angular-Contact / Tapered-Roller Shaft Preload & Thermal-Growth Bench)** (`EQ-ASSY-010` & `EQ-ASSY-011`, `Trap B1`–`Trap B6`, pure-TS headless modules `<= 520 LOC` each under `packages/assembly/src/bearings/`, `0` OCCT/DOM/Three.js imports, zero `TS2308` export collisions, exact IEEE-754 canonical test cases, 1:1 `machining` SVG/AC1015 DXF cross-section & clearance/preload diagrams, `K-08 3×` deterministic LF-only Markdown/JSON calc sheets, explicit `'reference-default'` vs `'owner-measured'` bearing catalog/oil-viscosity disclaimers).
2. **`@hamilton` — Systems, Bundle & Metrology Analysis `docs/analysis/A31-wave-35-p18-headroom-and-v1-24-metrology.md` (with Brief `H31` `H31-T1`..`H31-T6`):**
   - **Mandatory Stage 0A `P-18` Headroom Audit (`487,982 B -> <= 482,000–484,000 B`):** Verify **`W35-R1a` (`103 -> 107`)** harvesting Wave 34's `4` zero-init-deref `holemaking/` static catalogs (`THREAD_MILL_STANDARD_CATALOG`, `HOLEMAKING_TOOL_MATERIAL_CATALOG`, `HOLEMAKING_MATERIAL_FACTORS_CATALOG`, `MACHINE_SPINDLE_DECEL_REV_PER_S2`), measure exact Br11 savings + Option 2 `worker` JSON headroom (`1,081,148 B` vs `1,150,000 B` Cap — verify whether `worker` cap stays `1,150 KB` or requires proactive harmonization), hold `P-01 <= 360 ms` Stretch & paired `P-11` (`0` `_B[` in `21` `HOT_RAYCAST_METHODS`), and confirm **`NO STAGE 0B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B`).
   - **Timeout-Safe `Q-01` `@sjcad/cam` Upward Floor Ratchet Audit:** Grounded in live `50387312562` (`54.48%`, `K=10,788`, `TO=191`, `scored=20,152`, `killed`-only `53.53%`), lock `@sjcad/cam` ratchet **`49% -> 51%` (`+2 pp`, `M/TO = 3.67×`, `+2.53 pp` `killed`-only) or `52%` (`+3 pp`, `M/TO = 2.62×`, `+1.53 pp` `killed`-only)** -> `60/50/48/70/67/51` (or `/52`), and confirm `0` urgent shard splits (`cam-verify = 26.55 min <= 33.0 min` watch).
   - **`Q-04` `11`-Group vs `12`-Group Split Evaluation:** Audit `10.79 s` cold / `10.42 s` warm / `bench 10.97 s` across `664` files (`+8` files vs Wave 33) and decide whether Wave 35 Track A proactively splits the slowest ESLint group (`11 -> 12` groups) to bring standalone & bench wall time cleanly back `< 10.50 s`.
   - **Independent IEEE-754 Verification & Reconciliation** of `R38` (`EQ-ASSY-010`/`EQ-ASSY-011`, `Trap B1`–`Trap B6`) and authoring of **Brief `H31` (`H31-T1`..`H31-T6`)**.
3. **`@adams` — Architecture Decision & Wave 35 Execution Pack:**
   - Author `docs/decisions/047-wave-35-v1-24-architecture.md`, `docs/prompts/waves/wave-35/WAVE-35-MANIFEST.md`, and bounded, pairwise-disjoint (`Writable(Track A) ∩ Writable(Track B) = ∅`) briefs for Stage 0A, Track A (`Q-01` `@sjcad/cam` ratchet + `Q-04` split decision), Track B (`@sjcad/assembly` headless bearings `EQ-ASSY-010`/`EQ-ASSY-011`, explicit `packages/assembly/vitest.stryker.config.ts` update, `+0 B` App JS), and Track C (sole integrator over `52 -> 52` RPCs, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `125 -> 127` shards, `OR-14` `807 -> 817`, `OR-18` `93 -> 95` `"1.24.0"` `34/34`, E2E `65 -> 66`, Layer 2 Script `38` `159 -> 163`, `37/37` historical goldens untouched).
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/2026-12-18-wave-35-plan.md`, and `docs/prompts/NEXT-CHAT.md` (advancing cleanly to **Execute Wave 35 (`v1.24.0`, `ADR 047`) — Mode A Staged Native Mega-Swarm**).
4. **Dual Independent Sign-Off (`@jay` + `@hamilton`):** Certify `docs/plan-wave-35` (disjoint file ownership proof, zero-drift guardrails, Brief `H31` lock, `NORTH-STAR.md` untouched) before opening & merging PR to `main`.
