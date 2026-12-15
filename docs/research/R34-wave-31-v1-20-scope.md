# R34 — Wave 31 (`v1.20.0`) Research Specification: Option B (`@sjcad/assembly`) — Helical Compression & Torsion Springs (`EQ-ASSY-008`) and Almen–Laszlo Belleville Conical Disc Springs (`EQ-ASSY-009`, `Trap S1`–`Trap S6`), Mandatory Stage 0A + Option 1 Role-Split (`A27`), `@sjcad/cam` `Q-01` Upward Floor Ratchet (`47% -> 49%`) & Proactive `cam-millturn-cy` Split (`116 -> 117 -> 119` Shards, `129 -> 131` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `MachineryPanel` UI (`33/33` Historical Goldens Untouched), `OR-14` (`767 -> 777` / `33`), and `OR-18` Manual Sync (`85 -> 87` `EQ-*`, `"1.20.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-15`
- **Target Release:** **Wave 31 (`v1.20.0`)** — branched cleanly off `origin/main` `c05c5f4` (annotated tag **`v1.19.0`**, integrated code `a22855b` + uniform `1.18.0 -> 1.19.0` version bump `f6eb016` + Wave 30 Stage Close)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `machining` precision profile `1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery — advancing **`MG-2`** & **`MG-3`** precision assemblies, cam-follower return springs, and bolted-joint Belleville preload stacks; `OR-04`, `OR-08`, `OR-14`, `OR-15`, `OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 039`](../decisions/039-wave-27-v1-16-architecture.md) *(Wave 27 Option B `@sjcad/assembly` Mechanisms & Bolted-Joint Bench `[hidden]` `MachineryPanel` Tab 3 mount precedent)*, [`ADR 042`](../decisions/042-wave-30-v1-19-architecture.md) *(Wave 30 `v1.19.0` baseline & explicit §5.4 queue of Option B for Wave 31)*, [`R33`](R33-wave-30-v1-19-scope.md), [`A27`](../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) *(binding `@hamilton` Stage 0A / Option 1 Role-Split / `Q-01` / `Q-04` verdicts, `5` Reconciliations & Brief `H27`)*, and [`2026-12-14-a22855b-summary.json`](../benchmarks/mutation/2026-12-14-a22855b-summary.json) *(live 2-vCPU CI `116/116` `Q-01` benchmark, run `49466667543`)*
- **Coordination Dependency:** Synchronized `100%` with Alexander Hamilton's (`@hamilton`) finalized [`A27`](../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) & Binding Brief `H27` (`H27-T1..H27-T6`): **`MANDATORY STAGE 0A REQUIRED`** (`W31-R1a` `92 -> 96` harvesting `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER` [`3,278 B` raw] + **`ACTIVATE OPTION 1 TWO-TIER shop-catalogs ROLE-SPLIT IN STAGE 0A`**), **`NO STAGE 0B REQUIRED`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B`), locked 6-package `Q-01` floors **`60 / 50 / 47 / 65 / 64 / 49`** (`@sjcad/cam 47% -> 49%` `+2 pp`), **proactive Track A split of `cam-millturn-cy` at `@generateAxialBoltCircleOp`** (`19 -> 20` split files, `116 -> 117` shards in Track A -> `117 -> 119` in Track C, `129 -> 131` pure modules), **`HOLD 10 LINT GROUPS`** (`632 -> 640`, `domain-horology-asm 78 -> 83`), and all `5` Hamilton Reconciliations (`#1`–`#5`). All TypeScript interfaces, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean first-principles classical elasticity & mechanics** (Wahl 1944/1963, Haringx 1948, Almen & Laszlo 1936 ASME *Transactions*, Shigley/Budynas–Nisbett public textbook formulations). **Zero** copyrighted DIN 2092/2093 tables, **zero** SMI handbook copies, **zero** GPLv3 specimens, **zero** external npm dependencies. Every nominal material preset carries `sourceTag: 'reference-default'` with explicit `'owner-calibrated'` override support and `TODO-OWNER` mill-certificate hooks.
- **Status:** **100% SYNCHRONIZED WITH `A27` / BRIEF `H27` — READY FOR `@adams` (`ADR 043` + Wave 31 Manifest & Track Briefs)**

---

## 1. Executive Recommendation, Verified `v1.19.0` Ground-Truth Audit & Option Selection

### 1.1 Verified `v1.19.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w31-plan`)

Every baseline count, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/tmp/sjcad-w31-plan` files (`HEAD = c05c5f4`, branch `docs/plan-wave-31`, annotated tag `v1.19.0`, integrated code `a22855b`, uniform version bump `f6eb016`):

| Dimension | Verified `v1.19.0` (`c05c5f4` / `a22855b` / `f6eb016`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.18.0` (`d5cbcf3`) | `docs/handoffs/CURRENT-STATE.md:5,17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`488,830 B <= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`0 B` diff vs C `libbrotlienc.so.1`, **`11,170 B` reserve** vs `500,000 B`, `-1,170 B` below Target across `3` `.js` assets: `cad.worker-CAwP1H6K.js 337,461 B`, `index-BVRhr8g1.js 128,496 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,255,296 B <= 1,320,000 B`** (`116` top-level keys, `92` `W15_STATIC_TABLE_SPECS`, `0` rogue keys, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS` / `36` AST decls); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,717 B`; **`P-01 = 379.74 ms <= 380 ms` Target** (`p95 383.91 ms`, only `0.26 ms` below Target -> evaluated by `@hamilton` `A27`!) | `docs/handoffs/CURRENT-STATE.md:12,17`, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 434.476 ms <= 475.0 ms`; `P-09 = 2,870.98 fps`; `P-10 = 96.77 fps`; paired **`P-11 = 0.395 ms`** native Wayland `auto` (`<= 0.60 ms` Target) / **`0.880 ms`** default XWayland bench `smallest` (`<= 1.00 ms` Watch); `P-12 = 0.125 GB`; `P-13 = 0`; `P-16 = 0.705 ms`; `P-17 = 0`; `S-05 = 2.623 ms`, `S-06 = 5.689 ms` | `docs/handoffs/CURRENT-STATE.md:17` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,411 / 1,411`** Vitest (`232` files: `kernel 64/415`, `interchange 37/162`, `leather 30/178`, `horology 22/96`, **`assembly 11/56`**, `cam 20/127`, `app 48/377`); Combined Headless **`91.04%`** lines / `82.22%` branches / `96.19%` funcs (`@sjcad/assembly 93.09%`, `@sjcad/cam 95.11%`); `@sjcad/app` Tier-A **`94.88%`** / `86.24%` / `88.57%` | `docs/handoffs/CURRENT-STATE.md:9,14` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`61 / 61`** Playwright E2E tests (`0` errors); **`143 / 143`** Layer 2 hands-on steps across **`33 / 33`** scripts (`01`–`33`, Script `33` `4/4 PROVED_FAIL`, `maxDiff = 0.1739% <= 0.50%`, `91/143` exact `0 px`, `32/32` historical golden dirs untouched in Wave 30) | `docs/handoffs/CURRENT-STATE.md:10-11`, live audit of `packages/app/handson/scripts/` (`33` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`632`** linted files / **`10`** disjoint groups (`scripts/run-lint.mjs:13,46,137,146`) in **`9.84 s`** bench (`9,843 ms`) / **`9.85 s`** cold / **`9.89 s`** warm (`< 10.60 s` watch / `< 10.80 s` target); **`domain-horology-asm`** currently holds strictly **`78` linted `.ts` files** (`51` horology [`29` src + `22` tests] + `27` assembly [`16` src + `11` tests]; `vitest*.config.ts` are not linted per `eslint.config.mjs`) | `scripts/run-lint.mjs:46,137,146`, `docs/handoffs/CURRENT-STATE.md:13`, live walk of `packages/{horology,assembly}/{src,tests}/**` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49466667543`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49466667543) @ `a22855b`: **`116 / 116`** PASS attempt 1, **`129`** pure modules (`112` Ph. 2A + `17` Ph. 1), **`19`** split files, **`105,917`** mutants, **`0`** `RuntimeError`s, **`116/116` non-zero `shardStats`**, combined **`54.78%`** (`+0.63 pp`), floors **`60 / 50 / 47 / 65 / 64 / 47`**: `kernel 60.64%` (`31` shards), `interchange 51.66%` (`25`), `leather 49.39%` (`23`), `horology 67.60%` (`6`), **`assembly 67.19%` (`6` shards, `3,847 K / 132 TO / 1,496 S / 447 NC`, break `64%`, slowest `assembly-schema-se3 = 1,496 s [24.93 min]`)**, **`cam 51.88%` (`+2.99 pp`!, `25` shards, `9,473 K / 180 TO / 6,141 S / 2,811 NC`, `killed`-only `50.9164%`, `M/TO = 2.98×` @ `49%` / `1.95×` @ `50%`; fleet max `cam-millturn-cy = 2,094 s [34.90 min]`, crossed `33.0 min` watch -> split evaluated by `@hamilton` `A27`!)** | `docs/benchmarks/mutation/2026-12-14-a22855b-summary.json`, `docs/handoffs/CURRENT-STATE.md:15`, `packages/assembly/stryker.config.json:17-31`, `scripts/run-mutation-summary.mjs:134-144`, `.github/workflows/mutation.yml:1,12,486-491,586,741`, `packages/kernel/tests/w11-group-q-tools.test.ts:542-545,633,735-781,976,1507,1820-1885` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1727-2019`), incl. `GENERATE_HLR_PREVIEW` (`L1904`) -> `HLR_PREVIEW_GENERATED` (`L2200`) and `EXPORT_HLR_OR_SETUP_PACKAGE` (`L1909`) -> `HLR_PACKAGE_EXPORTED` (`L2206`); **`767`** `OR-14` entries / **`33`** prefixes in **`packages/app/public/knowledge/hover-help-v1.json`** (`79` `mach-*` entries, **`0` `mach-spr-*`**); **`85`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`7` assembly: **`EQ-ASSY-001`..`EQ-ASSY-007`** in **`docs/manual/04-assemblies-machinery-and-sheet-metal.md`** [`142 L`, `## 1`–`## 7`], `"platformVersion": "1.19.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`29 / 29`** `manual:audit` (`dist/manual.html = 533,845 B`) | `packages/app/src/worker/protocol.ts:865-999,1727-2208`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/04-assemblies-machinery-and-sheet-metal.md`, `packages/app/tests/manual-science-audit.test.ts:444,448`, `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts:177` |
| **Empirical `@sjcad/assembly` Zero-Duplication & Stryker Config Audit** | Direct walk of all **`16` transitive source files (`206` unique exported symbols; `0` duplicates; `11` test files)** reachable from `packages/assembly/src/index.ts` confirmed: (1) zero existing helical compression/torsion spring or Belleville disc-spring physics anywhere in the 6 headless packages; (2) **`0` `TS2308` export collisions** across all **`53` proposed symbols (`29` + `24`) vs all `206` existing exports (`259` total)**; (3) **CRITICAL CONFIG CATCH:** `packages/assembly/vitest.stryker.config.ts:11-20` uses an **EXPLICIT 8-element `include: [...]` array**, NOT a glob! Therefore Track B **MUST** append `'tests/springs/helical-springs-fatigue-buckling.test.ts'` and `'tests/springs/belleville-disc-springs.test.ts'` (`8 -> 10`) in Phase 31A (zero overlap with Track A -> **`Track A ∩ Track B = ∅`**!). | Live pure-Node AST/regex walk of `packages/assembly/src/index.ts` (`16` files / `206` exports), `packages/assembly/vitest.stryker.config.ts:11-20` |

---

### 1.2 Single Executive Recommendation

**Lock Option B (`@sjcad/assembly` — Owner Vertical Rank #2, explicitly queued #1 by `ADR 042` §5.4): Helical Compression & Torsion Springs (`EQ-ASSY-008`) and Almen–Laszlo (1936) Belleville Conical Disc Springs (`EQ-ASSY-009`, `Trap S1`–`Trap S6`)** as Wave 31 (`v1.20.0`)'s sole flagship vertical, implemented as **two cohesive pure-TypeScript headless engineering modules** in an unbarreled subfolder `packages/assembly/src/springs/` (each `<= 520 LOC`, `0` OCCT-WASM / DOM / Three.js / browser-storage imports, `P-13 = 0`):

1. **`packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` (`EQ-ASSY-008`, `Q-01` shard `assembly-springs-helical`, `<= 520 LOC`, `29` exports):**
   - **Helical Compression Spring Engine (`evaluateHelicalCompressionSpring`):** Spring index $C = D/d$, rate $k = G d^4/(8 D^3 N_a)$, total coils $N_t$, solid height $L_s$, pitch $p$, and clash allowance across all 4 industrial end types (`'plain'`, `'plain-ground'`, `'squared-closed'`, `'squared-ground'`); Wahl ($K_W$), Bergsträsser ($K_B$), and direct-shear ($K_s$) factors (`Trap S1`); exact material-dependent **Euler–Haringx** unconditional buckling length $L_{0,\text{abs}} = \frac{\pi D}{\alpha}\sqrt{\frac{2(E-G)}{2G+E}}$ and critical buckling deflection $y_{\text{cr}}$ (`Trap S2`); fundamental 1D wave-equation **longitudinal surge frequency** $f_n$ & harmonic guard (`Trap S3`); **Goodman / Soderberg / Gerber** infinite-life and **Basquin** ($10^3$–$10^7$ cycle) finite-life fatigue safety factors (`Trap S1`).
   - **Helical Torsion Spring Engine (`evaluateHelicalTorsionSpring`):** Curved-beam Wahl bending factors ($K_i, K_o$), leg-compensated equivalent turns $N_e$ and angular stiffness $k_\theta$, wrong-way **`'unwind'` residual-stress `0.60×` knockdown fail guard (`Trap S4a`)**, wind-up coil contraction **arbor clearance binding check (`Trap S4b`)**, and bending Goodman/Soderberg/Gerber fatigue.
2. **`packages/assembly/src/springs/belleville-disc-springs.ts` (`EQ-ASSY-009`, `Q-01` shard `assembly-springs-belleville`, `<= 520 LOC`, `24` exports):**
   - **Exact Almen & Laszlo (1936) Nonlinear Conical Disc-Spring Engine (`evaluateBellevilleDiscSpring`):** Algebraically consistent trio $(M_{\text{AL}}, C_1, C_2)$ verified to **15 significant digits** (`<= 9.09e-13 MPa`) against rigid-section elasticity and exact `0.0000%` identity at flat ($s = h_0$); exact nonlinear load $F(s)$ and tangent stiffness $k(s) = dF/ds$; closed-form **$h_0/t$ stability regime classifier** (`'near-linear'`, `'regressive-monotonic'`, `'zero-stiffness-plateau'` at $h_0/t = \sqrt{2}$, **`'snap-through-negative-rate'` (`Trap S5a`)**, and **`'bistable-inversion'` (`Trap S5b`)**); exact 4-point rim/center stresses ($\sigma_{OM}, \sigma_I, \sigma_{II}, \sigma_{III}$) with governing lower-surface Goodman tensile fatigue (`II` vs `III`); **parallel ($n_p$) / series ($n_s$) stack compounding with cone-on-cone & rim friction hysteresis** ($\mu_M, \mu_R$, `Trap S6`); exact kinematic flattened **radial OD expansion & ID contraction guide-seizure guards (`Trap S6`)**; stack slenderness guard; and unified **`K-08 3×` deterministic LF-only Markdown/JSON calculation-sheet** (`buildSpringsBenchReport`, `renderSpringsBenchMarkdown`, `serializeSpringsBenchJson`) emitters.
3. **Pure Spring/Belleville Engineering & 1:1 Schematic Scope (`0` Bridgeport DRO Sheet, `52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Mount exclusively inside **`MachineryPanel` Tab 3 (`HLR 2D Drawing`)** by appending `'springs-belleville-bench'` to `mach-hlr-source` (`HlrSourceKind`), reusing existing `GENERATE_HLR_PREVIEW` (`protocol.ts:1904`) and `EXPORT_HLR_OR_SETUP_PACKAGE` (`L1909`) to emit 1:1 LightBurn SVG, AC1015 DXF schematics, and `K-08 3×` Markdown/JSON calc sheets (`0` OCCT calls, `P-13 = 0`, `0` extra WebGL draw calls, **`0.0000%` drift across all `33/33` historical golden directories `01`–`33`**). Explicitly **no Bridgeport DRO sheet** is emitted by this bench (locked scope boundary for Brief `H27`).
4. **1-Wave-Lagged `W*-R1a` Static-Table Harvest & Stage 0A Option 1 Role-Split (`A27` Rec. #3):**
   - Mandatory Wave 31 Stage 0A (`W31-R1a`, locked by `A27`) harvests **Wave 30's `4` verified live CAM zero-init-deref tables (`3,278 B` raw)** (`HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER`, advancing `W15_STATIC_TABLE_SPECS` `92 -> 96`, `0` domain `.ts` edits) AND activates **Option 1 Two-Tier `shop-catalogs` Role-Split** (`shop-catalogs-main-v1.json <= 650,000 B` + `shop-catalogs-worker-v1.json <= 1,050,000 B`, recovering `-45 to -70 ms` on `P-01` while confining the 1-line `main.ts:183` fetch URL strictly to Stage 0A so Track C maintains `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`!). Wave 31's two new spring catalogs (`SPRING_WIRE_MATERIAL_CATALOG`, `BELLEVILLE_MATERIAL_CATALOG`) stay inline in Phase 31A Track B / Phase 31B Track C and queue cleanly for **Wave 32 `W32-R1a`** (`96 -> 98`) unless Track C requires emergency headroom to hold `P-18 <= 490,000 B`. All `5` new `MachineryPanel` `<select>` option lists (`mach-hlr-source`, `mach-spr-mode`, `mach-spr-wire-mat`, `mach-spr-belleville-mat`, `mach-spr-direction`) offload directly to `shop-catalogs-v1.json` in Track C (`+0 B` prod JS).

---

### 1.3 Wave 31 (`v1.20.0`) Option Selection Matrix & Multi-Wave Sequencing (`W31 Option B -> W32 Option A -> W33 Option D`)

| Selection Axis | **Option B (`@sjcad/assembly`, Owner Rank #2): Helical Springs & Belleville Disc Springs** *(SELECTED — Wave 31 `v1.20.0`)* | **Option D (`@sjcad/horology`, Owner Rank #3): Chronograph Column-Wheel/Clutch/Heart-Cam & Calendar Jumper/Quickset** *(Sequenced Wave 33 `v1.22.0`)* | **Option A (`@sjcad/leather`, Owner Rank #1): Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X** *(Sequenced Wave 32 `v1.21.0`)* |
| :--- | :--- | :--- | :--- |
| **Package Idle Age & `ADR 042` §5.4 Charter** | **Longest-idle domain package in fleet** — last shipped **Wave 27 (`v1.16.0`)** (older than Horology `W28`, Leather `W29`, CAM `W30`). Explicitly queued **#1 for Wave 31** by `ADR 042` §5.4! | Shipped more recently in **Wave 28 (`v1.17.0`)** after Wave 25 chronometry; Owner Rank #3. | Shipped only 1 wave ago in **Wave 29 (`v1.18.0`)**; sequencing Option A in **Wave 32** keeps Owner Rank #1 on a crisp 2-wave cadence (`W29 -> W32`). |
| **Vertical Rotation & `Q-04` `domain-horology-asm` Spacing** | Advances `domain-horology-asm` **`78 -> 83`** linted files (`632 -> 640` total, comfortably holding `10` lint groups!). Following with Leather in W32 holds `domain-horology-asm` flat at `83` before Horology pushes `83 -> 88` in W33! | Shipping Option D in W31 + Option B in W32 would hammer `domain-horology-asm` back-to-back **`78 -> 83 -> 88`**, pulling the `>= 88–90` ESLint split watch & `run-lint.mjs:146` concurrency-cap refactor forward by a full wave. | Advances `domain-leather` (`85 -> 90 <= domain-interchange 92`), giving `domain-horology-asm` a clean 1-wave breather in W32! |
| **Shop & Golden Project Value (`OWNER-INPUTS` §2–§5)** | Directly closes **`MG-2` / `MG-3`** industrial fixtures, cam-follower return springs, and bolted-joint Belleville preload stacks; emits 1:1 LightBurn SVG / AC1015 DXF schematics + `K-08 3×` calc sheets (`machining` `1e-3 / 1e-5 mm`). | Elevates **`HG-3`** into chronograph/calendar complications; benefits from Option 1 `shop-catalogs` Role-Split landing first so its `~6–10 KB` `horologyComplicationsPresets` lands effortlessly in W33. | Closes **`LG-3`/`LG-2`/`MG-4`** carry hardware & Cobra Class 4 zipper corridors in W32. |
| **`Q-01` Fleet Ratchet & Shard Synergy** | Lifts `@sjcad/assembly` (`6 -> 8` shards, currently `67.19%` / `64%` floor) toward `~70–71%` -> **unlocks immediate Wave 32 `64% -> 67%/68%` (`+3 to +4 pp`) assembly ratchet** while Wave 31 Track A captures W30 `@sjcad/cam` `47% -> 49%` (`+2 pp`, locked by `A27`) and proactively splits `cam-millturn-cy` (`116 -> 117 -> 119` shards)! | `@sjcad/horology` (`67.60%`) is already `#1` highest in repo; pushing `67.60% -> ~72%` in W33 yields a clean W34 `65% -> 70%` (`+5 pp`) ratchet without starving Rank #1 Leather. | Lifts `@sjcad/leather` (`49.39%` — lowest in fleet post-W30!) over `51.7%` in W32 -> unlocks W33 `47% -> 49%` so all `6/6` floors reach `>= 49%`. |
| **Worker / RPC / Zero-Drift Hygiene** | `+0 B` frozen WASM, `52 -> 52` RPCs, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0` extra WebGL draw calls, `0.0000%` drift on `33/33` goldens; pairs directly with Stage 0A's `evaluateMechanismsBench` compaction in `cad.worker.ts`. | Clean `HorologyPanel` Tab 1 `[hidden]` mount, but adds heavier preset catalog payload (`horologyComplicationsPresets`) ahead of Role-Split. | Clean `StudioDrawer` `[hidden]` mount; zero-edit glob `vitest.stryker.config.ts`. |
| **Verdict** | **SELECTED — Wave 31 (`v1.20.0`, `ADR 043`)** | **Queued — Wave 33 (`v1.22.0`, `ADR 045`)** | **Queued — Wave 32 (`v1.21.0`, `ADR 044`)** |

---

## 2. Implementation Candidate Matrix, Zero-Duplication Audit & Zero-Drift Proof

### 2.1 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/{kernel,interchange,leather,horology,assembly,cam}/src/**` inside `/tmp/sjcad-w31-plan` confirms **zero existing helical spring or Belleville disc-spring engineering physics** anywhere in SJ Cad:

| Package | Existing Related Capability | Exact Separation (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/kernel` | `sketch3d-schema.ts` & `loft-sweep-advanced.ts` sweep a wire profile along a 3D OCCT helix wire. | Pure geometric B-Rep sweep primitive; **zero** spring rate, Wahl/Bergsträsser curvature stress, solid height, Euler–Haringx buckling, longitudinal surge frequency, or Goodman/Basquin fatigue math. |
| `@sjcad/horology` | `src/chronometry/mainspring-barrel.ts` (`EQ-HORO-009`) models a flat rectangular-strip spiral watch mainspring inside a watch barrel (torque vs turns, barrel arbor ratio). | Horological spiral flat-strip energy storage (`horology` `1e-4 / 1e-6 mm` profile); completely orthogonal to industrial round-wire helical compression/torsion springs and conical Belleville washer stacks. |
| `@sjcad/assembly` | `src/mechanisms/planar-kinematics.ts` (`EQ-ASSY-006`: 4-bar, crank-slider, radial disc cam) & `src/mechanisms/bolted-joint-and-shaft-keyway.ts` (`EQ-ASSY-007`: bolted joints, parallel keys). | Direct industrial-machinery siblings (`MG-2`/`MG-3` fixtures, cam-follower return springs, bolted-joint Belleville preload stacks); **zero** overlap with spring mechanics. |
| `@sjcad/{interchange,leather,cam}` | 2D/3D export, leathercraft, CNC CAM. | Zero spring physics; `@sjcad/interchange`'s existing `exportLightburnSvg` / `exportAc1015Dxf` render the bench's 1:1 2D spring cross-section & load-deflection schematics directly off-thread in `cad.worker.ts`. |

### 2.2 Candidate Implementation Evaluation Matrix

| Evaluation Criterion | **Candidate 1 (RECOMMENDED): Pure-TS Closed-Form `@sjcad/assembly/src/springs/` + `MachineryPanel` Contextual Mount** | Candidate 2: 3D OCCT-WASM Swept Coil B-Rep + FEA Mesh | Candidate 3: Third-Party npm Spring / Mechanics Library |
| :--- | :--- | :--- | :--- |
| **Local-First Worker & `P-13`** | Dedicated Web Worker, `0` OCCT calls (`P-13 = 0`), `< 0.5 ms` evaluation | Heavy helical sweep tessellation (`> 150 ms`), high WASM heap pressure | Unverified worker/ESM hygiene |
| **6-Package Headless Boundary (`ADR 012`)** | Native `@sjcad/assembly` (`0` DOM/Three.js/OCCT imports) | Leaks OCCT into spring sizing | External dep breaks self-contained `OR-18` audit |
| **`P-18` JS / WASM Impact** | **`+0 B` frozen WASM (`4,633,543 B`, `NO STAGE 0B`)**; modest worker+UI Br11 JS delta *(exact sizing deferred to `@hamilton` `A27`)* | High WASM/GPU payload & new RPCs | Bloats bundle (`+20–80 KB`) |
| **Precision & Physics Fidelity** | Exact IEEE-754 analytical Wahl/Haringx/Almen–Laszlo (`<= 9.09e-13 MPa` rigid-section identity residual) | B-Rep coil solid alone gives no fatigue/buckling/snap-through | Typically simplified linear $k$ only (no Haringx, no Almen–Laszlo hysteresis) |
| **License & IP Hygiene** | **100% clean** public-domain classical equations + `reference-default` presets (`0` DIN 2092/2093 / SMI tables) | Clean, but wrong abstraction | Many open spring calculators embed copyrighted DIN 2093 tables or GPLv3 |
| **UI Drift & Integration Risk** | `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`; `52 -> 52` RPCs; `0.0000%` drift on `33/33` goldens | Requires viewport meshes + new RPCs | Unaligned UI state |

### 2.3 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift `MachineryPanel` Mount (`33 / 33` Historical Goldens Locked)

Direct codebase audit inside `/tmp/sjcad-w31-plan` (`v1.19.0`, `c05c5f4`) proves Option B requires **`0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css`** in Track C and guarantees **`0.0000%` pixel drift across ALL `33 / 33` historical golden scripts (`01`–`33`)**:

1. **Opaque Worker Pass-Through (`main.ts:2600-2606,2635-2641`, `cad-client.ts:647-651`):**
   - `main.ts:2600-2606` (`onGenerateHlr: (params) => ... workerClient.generateHlrPreview(params)`) and `main.ts:2635-2641` (`onExportHlrOrPackage: (format, params) => ... workerClient.exportHlrOrSetupPackage(format, params)`) forward `HlrPreviewRequestParams` and return `HlrPreviewPayload` / `HlrPackageExportPayload` opaquely.
   - `cad-client.ts:647-651` dispatches `GENERATE_HLR_PREVIEW` and `EXPORT_HLR_OR_SETUP_PACKAGE` without inspecting `params.source`, `params.springs`, or `payload.springsReport`.
   - Therefore **`main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css` require `0` lines edited** in Track C (note: per `A27` Rec. #3, Stage 0A activates Option 1 `shop-catalogs` Role-Split and alone owns the 1-line `main.ts:183` fetch URL update to `/knowledge/shop-catalogs-main-v1.json`, while Track C remains strictly `0` edits to `main.ts`), emitting **`0` extra WebGL draw calls** and **`P-13 = 0`**.
2. **Exhaustive Audit of ALL `33 / 33` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **exactly `6` of `33` historical scripts** open `machinery-panel`:
   - `10-w6-mates-sheet-metal-hlr.handson.ts`, `20-w17-technical-drawings.handson.ts`, `22-w19-gdt-multisheet-dro.handson.ts`, `23-w20-step-ap242-pmi.handson.ts`, `30-w27-machinery-mechanisms-bench.handson.ts` (touch `mach-hlr-source`, never select `'springs-belleville-bench'`), and `25-w22-3d-pmi-mbd-stackup.handson.ts` (does not touch `mach-hlr-source`).
   - All other `27` scripts never open `machinery-panel`.
   - Mounting `this.#springsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-springs-controls'`, wrapped in `hiddenEl(...)`) immediately after `this.#mechanismsControlsEl` at **`packages/app/src/ui/machinery-panel.ts:844`**, toggled ONLY when `mach-hlr-source === 'springs-belleville-bench'`, guarantees **`0.0000%` pixel drift across ALL `33/33` historical golden directories (`01`–`33`)** while reusing `.mach-mechanisms-controls` & `.mach-mechanisms-controls[hidden]` verbatim (`styles.css:1646-1658`, `0` CSS edits!).
3. **Verified Cross-Wave Regression Guards (Exact Live `v1.19.0` Line Anchors):**
   - **`packages/app/src/ui/machinery-panel.ts:583` (`w27-machinery-mechanisms-bench.test.ts:86-90`):** Track C **MUST** preserve `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` verbatim at `L583`, adding `this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';` immediately on `L584`!
   - **`packages/app/tests/w17-technical-drawings.test.ts:129-131`:** Uses `expect.arrayContaining(['active-document', 'active-sheet-metal', 'active-assembly'])` on `uiSelectOptions['mach-hlr-source']` -> **passes untouched**.
   - **`packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts:177` (CRITICAL CATCH):** Asserts exact **`expect(entryKeys).toHaveLength(767);`** -> Track C **MUST** relax `L177` to `expect(entryKeys.length).toBeGreaterThanOrEqual(767);` when `OR-14` advances `767 -> 777` (`+10` `mach-spr-*`), locking exact `777 / 33` in new `packages/app/tests/w31-assembly-springs-belleville.test.ts`!
   - **`packages/app/e2e/hover-help.spec.ts:190-194`:** Visits `'mechanisms-bench'` at `L190-192` and resets to `'active-document'` at `L193-194` -> Track C inserts a `'springs-belleville-bench'` check (`expect(page.getByTestId('mach-springs-controls')).toBeVisible()`, `await check('panel:hlr:springs')`) right before `L193` `'active-document'` reset!

---

## 3. Exact Headless `@sjcad/assembly` Architecture, TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, or `wasm/**` Edits in Vertical Tracks!)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.19.0` Line Anchors |
| :--- | :--- | :--- | :--- |
| `Q-01` & `Q-04` | `packages/cam/stryker.config.json`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 31A Track A)* | Lock `A27` binding `@sjcad/cam` `Q-01` upward floor ratchet (`packages/cam/stryker.config.json:46` `47 -> 49`, vector `60/50/47/65/64/49`) + CLI exit-1 negative control (`w11:545,1490-1491,1507` `48/52 < 49.00%`), proactively split `cam-millturn-cy` at `@generateAxialBoltCircleOp` (`cam-millturn-cy-a` / `cam-millturn-cy-b`, `19 -> 20` split files, `116 -> 117` shards across `mutation.yml:1,12,586-590,741`, `run-mutation-summary.mjs:171`, `w11`), and hold `Q-04` at `10` groups (`0` edits to `scripts/run-lint.mjs`). **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/assembly` | `packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` | `[NEW]` *(Ph. 31A Track B)* | Pure-TS `EQ-ASSY-008` helical compression & torsion spring mechanics (Wahl/Bergsträsser, 4 end types, exact Euler–Haringx buckling, 1D wave surge resonance, Goodman/Soderberg/Gerber + Basquin finite-life, `'unwind'` knockdown, arbor bind). `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` collisions (`29` exports). |
| `@sjcad/assembly` | `packages/assembly/src/springs/belleville-disc-springs.ts` | `[NEW]` *(Ph. 31A Track B)* | Pure-TS `EQ-ASSY-009` Almen & Laszlo (1936) Belleville conical disc spring mechanics ($h_0/t$ regimes, snap-through/bistable extrema, exact 4-point stress, parallel/series friction hysteresis, radial guide seizure, stack slenderness, cyclic Goodman fatigue, unified `K-08 3×` LF-only Markdown/JSON calc-sheet emitters). `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` collisions (`24` exports). |
| `@sjcad/assembly` | `packages/assembly/src/springs/index.ts` | `[NEW]` *(Ph. 31A Track B)* | Subfolder barrel ONLY re-exporting `./helical-springs-fatigue-buckling.js` & `./belleville-disc-springs.js` (`packages/assembly/src/index.ts` stays untouched during Track B -> **`+0 B` App JS**!). |
| `@sjcad/assembly` | `packages/assembly/tests/springs/helical-springs-fatigue-buckling.test.ts` | `[NEW]` *(Ph. 31A Track B)* | Pure-TS Node Vitest suite covering `EQ-ASSY-008`, `BaseS1`, `BaseS2`, `Trap S1`, `Trap S2`, `Trap S3`, `Trap S4a`/`S4b`, all `5` wire presets, finite-life Basquin (`@1e5`/`@5e5`), `'owner-calibrated'` `customMaterial`, error paths -> `>= 92%` V8 line cov, **`>= 80%` local Stryker**. |
| `@sjcad/assembly` | `packages/assembly/tests/springs/belleville-disc-springs.test.ts` | `[NEW]` *(Ph. 31A Track B)* | Pure-TS Node Vitest suite covering `EQ-ASSY-009`, `BaseS3`, `Trap S5a`/`S5b`, zero-stiffness plateau $h_0/t = \sqrt{2}$ (`|k(h_0)| <= 1e-12`), `Trap S6`, 15-digit rigid-section stress identity (`<= 1e-12 MPa`), all `5` disc presets, stack slenderness, `'owner-calibrated'` `customMaterial`, `K-08 3×` SHA-256 Markdown/JSON determinism -> `>= 92%` V8 line cov, **`>= 80%` local Stryker**. |
| `@sjcad/assembly` | `packages/assembly/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 31A Track B)* | Append `'tests/springs/helical-springs-fatigue-buckling.test.ts'` and `'tests/springs/belleville-disc-springs.test.ts'` to explicit 8-element `include: [...]` array (`L11-20` -> `8 -> 10`) so Track B local Stryker and CI shards run both new suites (`0` overlap with Track A -> **`Track A ∩ Track B = ∅`**!). |
| `@sjcad/assembly` & `Q-01` | `packages/assembly/src/index.ts`, `packages/assembly/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 31B Track C)* | Append `export * from './springs/index.js';` right after `packages/assembly/src/index.ts:97` (`0` `TS2308` collisions verified across `259` symbols: `206` existing + `53` new); append `"src/springs/helical-springs-fatigue-buckling.ts"` & `"src/springs/belleville-disc-springs.ts"` after `packages/assembly/stryker.config.json:25` (holding `L30` `"break": 64` during expansion); register `assembly-springs-helical` & `assembly-springs-belleville` after `run-mutation-summary.mjs:144`, `mutation.yml:495`, and `w11-group-q-tools.test.ts:736` (`+2` shards -> **`117 -> 119` shards**, `112 -> 114` Ph. 2A modules, **`129 -> 131` pure modules**, `20` split files preserved!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 31B Track C)* | Extend `HlrSourceKind` (`protocol.ts:865-869`) with `'springs-belleville-bench'`; add `MachinerySpringsRequestParams` & `MachinerySpringsReportPayload` after `L908`; add optional `springs?` on `HlrPreviewRequestParams` (`L957-958`) and `springsReport?` on `HlrPreviewPayload` (`L998-999`) (**`52 -> 52` unchanged RPCs at `L1727-2019`!**); add `evaluateSpringsBench()` sharing `mkC`/`mkL`/`mkCir`/`mkPoly`/`mkBox` with `evaluateMechanismsBench` (`cad.worker.ts:4109`) and short-circuit `if (params.source === 'springs-belleville-bench')` right after `if (params.source === 'mechanisms-bench')` in `handleGenerateHlrPreview` (`L4326`) & `handleExportHlrOrSetupPackage` (`L4437`) BEFORE `withHlrTargetShape` (`L4346`/`L4468`) -> **`0` OCCT calls (`P-13 = 0`)**, 1:1 LightBurn SVG, AC1015 DXF, and `.md` calc sheet export! |
| `@sjcad/app` | `packages/app/src/ui/machinery-panel.ts` | `[EDIT]` *(Ph. 31B Track C)* | Preserve `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` verbatim at `L583`, add `this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';` on `L584`; build `this.#springsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-springs-controls'`, wrapped in `hiddenEl(...)`) and mount immediately after `this.#mechanismsControlsEl` at `L844`; bind all `4` linear `mm` inputs (`mach-spr-wire-dia-mm`, `mach-spr-mean-dia-mm`, `mach-spr-free-len-mm`, `mach-spr-belleville-od-mm`) into `mmVals` (`L405`) + `bindMmFields` (`L650`) + `this.#syncUnit` (`L869-892`, `0.000 µm` parity); `0` runtime `@sjcad/assembly` imports (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0.0000%` drift on `01`–`33`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 31B Track C)* | Append `{ value: 'springs-belleville-bench', label: 'Helical Springs & Belleville Disc-Spring Bench' }` to `uiSelectOptions['mach-hlr-source']` + add `uiSelectOptions['mach-spr-mode']`, `['mach-spr-wire-mat']`, `['mach-spr-belleville-mat']`, `['mach-spr-direction']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocks` refresh (`0` rogue/unused/dead/OOB, `0` `_B[` in `21` `HOT_RAYCAST_METHODS`); insert `10` lexicographic `OR-14` `mach-spr-*` entries (`767 -> 777`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w30-cam-highspeed-trochoidal-sld,w31-assembly-springs-belleville,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w31-assembly-springs-belleville}.spec.ts`, `packages/app/handson/scripts/34-w31-assembly-springs-belleville.handson.ts`, `docs/handson/scripts/34-w31-assembly-springs-belleville.md`, `docs/manual/{README,04-assemblies-machinery-and-sheet-metal,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 31B Track C)* | Relax `w30-cam-highspeed-trochoidal-sld.test.ts:177` (`toBeGreaterThanOrEqual(767)`); new `w31-assembly-springs-belleville.test.ts` locking `777/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `0.000 µm` parity across all `4` linear inputs, & `K-08 3×` SVG/DXF/Markdown determinism; `OR-18` `85 -> 87` (`EQ-ASSY-008`/`EQ-ASSY-009` in `docs/manual/04-assemblies-machinery-and-sheet-metal.md` `## 8` / `### 8.1`–`### 8.2` after `L142`, `"1.20.0"`, preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, `manual-science-audit.test.ts:444,448` `29 -> 30` tests); Playwright E2E (`61 -> 62`) + `hover-help.spec.ts:192-193`; Layer 2 Script `34` (`143 -> 147`, `4/4 PROVED_FAIL`, `0` hooks, **`33/33` historical golden dirs `01`–`33` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`53` New vs `206` Existing = `259` Total)

A direct pure-Node parser walked all **`16` transitive source files** reachable from `packages/assembly/src/index.ts` inside `/tmp/sjcad-w31-plan`, enumerating exactly **`206` unique exported symbols (`0` existing duplicates)** and verifying **`0` `TS2308` collisions** against all **`53`** proposed new symbols (`29` in Module 1 + `24` in Module 2):

#### Module 1 — `packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` (`EQ-ASSY-008`, `29` Exports)

```ts
export type SpringBenchErrorCode =
  | 'INVALID_SPRING_GEOMETRY'
  | 'INVALID_SPRING_LOAD'
  | 'INVALID_MATERIAL_PARAMS'
  | 'INVALID_BELLEVILLE_GEOMETRY'
  | 'INVALID_BELLEVILLE_STACK';

/** Pure-TS domain error for Wave 31 helical spring & Belleville disc-spring validation. */
export class SpringBenchError extends RangeError {
  readonly code: SpringBenchErrorCode;

  constructor(code: SpringBenchErrorCode, message: string) {
    super(message);
    this.name = 'SpringBenchError';
    this.code = code;
  }
}

/** Matches EQ-CAM-015 / Brief H27 source provenance contract. */
export type SpringSourceTag = 'reference-default' | 'owner-calibrated';

export type SpringWireMaterialId =
  | 'music-wire-a228'
  | 'chrome-vanadium-a231'
  | 'oil-tempered-a229'
  | 'stainless-17-7ph'
  | 'stainless-302-a313';

export type HelicalSpringEndType =
  | 'plain'
  | 'plain-ground'
  | 'squared-closed'
  | 'squared-ground';

export type SpringBucklingEndFixity =
  | 'fixed-parallel-flat'
  | 'fixed-pivoted'
  | 'pivoted-both'
  | 'fixed-free';

export type SpringIndexStatus = 'ok' | 'tight-index-warn' | 'loose-index-warn';
export type SpringClashStatus = 'ok' | 'low-clash-warn' | 'coil-bind-fail';
export type SpringStressStatus = 'ok' | 'low-margin-warn' | 'yield-fail';
export type SpringBucklingStatus =
  | 'unconditionally-stable'
  | 'guided-constrained'
  | 'ok'
  | 'buckling-margin-warn'
  | 'buckling-fail';
export type SpringSurgeStatus =
  | 'not-applicable'
  | 'ok'
  | 'surge-margin-warn'
  | 'surge-resonance-fail';
export type SpringFatigueStatus = 'ok' | 'fatigue-margin-warn' | 'fatigue-fail';
export type TorsionLoadingDirection = 'wind-up' | 'unwind';
export type TorsionWindingDirectionStatus = 'ok' | 'unwind-residual-stress-fail';
export type TorsionArborStatus = 'not-applicable' | 'ok' | 'tight-arbor-warn' | 'arbor-bind-fail';

export interface SpringWireMaterialSpec {
  readonly id: SpringWireMaterialId;
  readonly label: string;
  readonly sutCoeffA: number;
  readonly sutExpM: number;
  readonly shearModulusMpa: number;
  readonly elasticModulusMpa: number;
  readonly densityGPerCm3: number;
  readonly torsionalYieldFraction: number;
  readonly bendingYieldFraction: number;
  readonly unpeenedSsaMpa: number;
  readonly unpeenedSsmMpa: number;
  readonly peenedSsaMpa: number;
  readonly peenedSsmMpa: number;
  readonly unpeenedBendEnduranceFraction: number;
  readonly peenedBendEnduranceFraction: number;
  readonly sourceTag: SpringSourceTag;
}

export interface CustomSpringWireMaterialOverride {
  readonly sutMpa?: number | undefined;
  readonly shearModulusMpa?: number | undefined;
  readonly elasticModulusMpa?: number | undefined;
  readonly densityGPerCm3?: number | undefined;
  readonly torsionalYieldMpa?: number | undefined;
  readonly bendingYieldMpa?: number | undefined;
  readonly torsionalEnduranceMpa?: number | undefined;
  readonly bendingEnduranceMpa?: number | undefined;
}

export const SPRING_WIRE_MATERIAL_CATALOG: Readonly<
  Record<SpringWireMaterialId, SpringWireMaterialSpec>
>;
export const SPRING_BUCKLING_FIXITY_ALPHA: Readonly<Record<SpringBucklingEndFixity, number>>;
export const TORSION_UNWIND_YIELD_KNOCKDOWN = 0.60;

export interface HelicalCompressionSpringInput {
  readonly wireDiameterMm: number;
  readonly meanCoilDiameterMm: number;
  readonly activeCoils: number;
  readonly freeLengthMm: number;
  readonly endType: HelicalSpringEndType;
  readonly endFixity: SpringBucklingEndFixity;
  readonly materialId: SpringWireMaterialId;
  readonly customMaterial?: CustomSpringWireMaterialOverride | null | undefined;
  readonly minDeflectionMm?: number | undefined;
  readonly maxDeflectionMm?: number | undefined;
  readonly minForceN?: number | undefined;
  readonly maxForceN?: number | undefined;
  readonly excitationFreqHz?: number | undefined;
  readonly shotPeened?: boolean | undefined;
  readonly isGuided?: boolean | undefined;
  readonly targetCycles?: number | undefined;
}

export interface HelicalCompressionSpringResult {
  readonly springIndexC: number;
  readonly outerDiameterMm: number;
  readonly innerDiameterMm: number;
  readonly totalCoils: number;
  readonly solidHeightMm: number;
  readonly pitchMm: number;
  readonly solidDeflectionMm: number;
  readonly springRateNPerMm: number;
  readonly minForceN: number;
  readonly maxForceN: number;
  readonly solidForceN: number;
  readonly minDeflectionMm: number;
  readonly maxDeflectionMm: number;
  readonly clashGapMm: number;
  readonly clashAllowanceFraction: number;
  readonly directShearFactorKs: number;
  readonly bergstrasserFactorKb: number;
  readonly wahlFactorKw: number;
  readonly nominalShearStressMpa: number;
  readonly directShearStressMpa: number;
  readonly bergstrasserShearStressMpa: number;
  readonly wahlShearStressMaxMpa: number;
  readonly wahlShearStressSolidMpa: number;
  readonly alternatingStressMpa: number;
  readonly meanStressMpa: number;
  readonly sutMpa: number;
  readonly ssyMpa: number;
  readonly ssuMpa: number;
  readonly sseMpa: number;
  readonly targetFatigueStrengthMpa: number;
  readonly staticSafetyFactorNominal: number;
  readonly staticSafetyFactorDirect: number;
  readonly staticSafetyFactorWahl: number;
  readonly solidSafetyFactorWahl: number;
  readonly goodmanSafetyFactor: number;
  readonly soderbergSafetyFactor: number;
  readonly gerberSafetyFactor: number;
  readonly estimatedLifeCycles: number | null;
  readonly absoluteStableLengthMm: number;
  readonly criticalBucklingDeflectionMm: number | null;
  readonly bucklingSafetyFactor: number | null;
  readonly fundamentalSurgeFreqHz: number;
  readonly surgeHarmonicRatio: number | null;
  readonly indexStatus: SpringIndexStatus;
  readonly clashStatus: SpringClashStatus;
  readonly staticStressStatus: SpringStressStatus;
  readonly bucklingStatus: SpringBucklingStatus;
  readonly surgeStatus: SpringSurgeStatus;
  readonly fatigueStatus: SpringFatigueStatus;
  readonly passed: boolean;
  readonly sourceTag: SpringSourceTag;
  readonly warnings: readonly string[];
}

export interface HelicalTorsionSpringInput {
  readonly wireDiameterMm: number;
  readonly meanCoilDiameterMm: number;
  readonly bodyCoils: number;
  readonly leg1LengthMm?: number | undefined;
  readonly leg2LengthMm?: number | undefined;
  readonly materialId: SpringWireMaterialId;
  readonly customMaterial?: CustomSpringWireMaterialOverride | null | undefined;
  readonly minTorqueNmm: number;
  readonly maxTorqueNmm: number;
  readonly loadingDirection: TorsionLoadingDirection;
  readonly arborDiameterMm?: number | null | undefined;
  readonly shotPeened?: boolean | undefined;
}

export interface HelicalTorsionSpringResult {
  readonly springIndexC: number;
  readonly equivalentTurnsNe: number;
  readonly innerCurvatureKi: number;
  readonly outerCurvatureKo: number;
  readonly angularRateNmmPerRad: number;
  readonly angularRateNmmPerDeg: number;
  readonly maxDeflectionRad: number;
  readonly maxDeflectionDeg: number;
  readonly maxDeflectionRev: number;
  readonly innerBendingStressMaxMpa: number;
  readonly outerBendingStressMaxMpa: number;
  readonly alternatingStressMpa: number;
  readonly meanStressMpa: number;
  readonly effectiveBendingYieldMpa: number;
  readonly staticSafetyFactor: number;
  readonly goodmanSafetyFactor: number;
  readonly soderbergSafetyFactor: number;
  readonly gerberSafetyFactor: number;
  readonly freeInnerDiameterMm: number;
  readonly deflectedInnerDiameterMm: number;
  readonly arborClearanceMm: number | null;
  readonly indexStatus: SpringIndexStatus;
  readonly staticStressStatus: SpringStressStatus;
  readonly fatigueStatus: SpringFatigueStatus;
  readonly windingDirectionStatus: TorsionWindingDirectionStatus;
  readonly arborStatus: TorsionArborStatus;
  readonly passed: boolean;
  readonly sourceTag: SpringSourceTag;
  readonly warnings: readonly string[];
}

export function computeWahlFactor(springIndexC: number): number;
export function computeBergstrasserFactor(springIndexC: number): number;
export function computeTorsionCurvatureFactors(springIndexC: number): {
  readonly innerKi: number;
  readonly outerKo: number;
};
export function evaluateHelicalCompressionSpring(
  input: HelicalCompressionSpringInput,
): HelicalCompressionSpringResult;
export function evaluateHelicalTorsionSpring(
  input: HelicalTorsionSpringInput,
): HelicalTorsionSpringResult;
```

#### Module 2 — `packages/assembly/src/springs/belleville-disc-springs.ts` (`EQ-ASSY-009`, `24` Exports)

```ts
export type BellevilleMaterialId =
  | '51CrV4-spring-steel'
  | '1075-carbon-spring-steel'
  | '17-7ph-stainless'
  | 'inconel-718'
  | 'phosphor-bronze-c510';

export type BellevilleCharacteristicRegime =
  | 'near-linear'
  | 'regressive-monotonic'
  | 'zero-stiffness-plateau'
  | 'snap-through-negative-rate'
  | 'bistable-inversion';

export type BellevilleSnapThroughStatus =
  | 'monotonic-ok'
  | 'zero-rate-plateau-warn'
  | 'snap-through-risk-warn'
  | 'snap-through-unstable-fail'
  | 'bistable-inversion-fail';

export type BellevilleDeflectionStatus =
  | 'ok'
  | 'high-deflection-warn'
  | 'bottoming-overload-fail'
  | 'flattened-bottomed-fail';

export type BellevilleFrictionStatus = 'ok' | 'high-friction-warn' | 'excessive-hysteresis-fail';
export type BellevilleGuideStatus = 'ok' | 'guide-bind-fail' | 'stack-buckling-fail';

export interface BellevilleMaterialSpec {
  readonly id: BellevilleMaterialId;
  readonly label: string;
  readonly elasticModulusMpa: number;
  readonly poissonRatio: number;
  readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number;
  readonly enduranceLimitMpa: number;
  readonly sourceTag: SpringSourceTag;
}

export interface CustomBellevilleMaterialOverride {
  readonly elasticModulusMpa?: number | undefined;
  readonly poissonRatio?: number | undefined;
  readonly yieldStrengthMpa?: number | undefined;
  readonly ultimateStrengthMpa?: number | undefined;
  readonly enduranceLimitMpa?: number | undefined;
}

export const BELLEVILLE_MATERIAL_CATALOG: Readonly<
  Record<BellevilleMaterialId, BellevilleMaterialSpec>
>;
export const BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO = 0.75;

export interface BellevilleDiscSpringInput {
  readonly outerDiameterMm: number;
  readonly innerDiameterMm: number;
  readonly thicknessMm: number;
  readonly freeConeHeightMm: number;
  readonly minDiscDeflectionMm: number;
  readonly maxDiscDeflectionMm: number;
  readonly materialId: BellevilleMaterialId;
  readonly customMaterial?: CustomBellevilleMaterialOverride | null | undefined;
  readonly parallelCount?: number | undefined;
  readonly seriesCount?: number | undefined;
  readonly coneFrictionMuM?: number | undefined;
  readonly edgeFrictionMuR?: number | undefined;
  readonly guideRodDiameterMm?: number | null | undefined;
  readonly housingBoreDiameterMm?: number | null | undefined;
  readonly curveSampleCount?: number | undefined;
}

export interface BellevilleCurveSample {
  readonly deflectionMm: number;
  readonly forceIdealN: number;
  readonly forceLoadingN: number;
  readonly forceUnloadingN: number;
  readonly tangentStiffnessNPerMm: number;
}

export interface BellevilleStressSet {
  readonly sigmaOmMpa: number;
  readonly sigmaIMpa: number;
  readonly sigmaIIMpa: number;
  readonly sigmaIIIMpa: number;
}

export interface BellevilleDiscSpringResult {
  readonly diameterRatioDelta: number;
  readonly coneRatioH0OverT: number;
  readonly deflectionRatioSMaxOverH0: number;
  readonly almenM: number;
  readonly almenC1: number;
  readonly almenC2: number;
  readonly regime: BellevilleCharacteristicRegime;
  readonly discForceAtMaxN: number;
  readonly discForceFlatN: number;
  readonly discTangentStiffnessAtMaxNPerMm: number;
  readonly discMinTangentStiffnessNPerMm: number;
  readonly snapPeakDeflectionMm: number | null;
  readonly snapPeakForceN: number | null;
  readonly snapValleyDeflectionMm: number | null;
  readonly snapValleyForceN: number | null;
  readonly stressesAtMin: BellevilleStressSet;
  readonly stressesAtMax: BellevilleStressSet;
  readonly staticOmSafetyFactor: number;
  readonly fatigueGoodmanPointII: number;
  readonly fatigueGoodmanPointIII: number;
  readonly governingFatiguePoint: 'II' | 'III';
  readonly governingFatigueFactor: number;
  readonly parallelCount: number;
  readonly seriesCount: number;
  readonly stackFreeHeightMm: number;
  readonly stackSolidHeightMm: number;
  readonly stackDeflectionAtMaxMm: number;
  readonly stackSlendernessRatio: number;
  readonly frictionFactorTotal: number;
  readonly stackForceIdealN: number;
  readonly stackForceLoadingN: number;
  readonly stackForceUnloadingN: number;
  readonly hysteresisBandwidthPct: number;
  readonly radialOuterExpansionMm: number;
  readonly radialInnerContractionMm: number;
  readonly loadedOuterDiameterMm: number;
  readonly loadedInnerDiameterMm: number;
  readonly guideRodClearanceMm: number | null;
  readonly housingBoreClearanceMm: number | null;
  readonly curveSamples: readonly BellevilleCurveSample[];
  readonly snapThroughStatus: BellevilleSnapThroughStatus;
  readonly deflectionStatus: BellevilleDeflectionStatus;
  readonly frictionStatus: BellevilleFrictionStatus;
  readonly guideStatus: BellevilleGuideStatus;
  readonly staticStressStatus: SpringStressStatus;
  readonly fatigueStatus: SpringFatigueStatus;
  readonly passed: boolean;
  readonly sourceTag: SpringSourceTag;
  readonly warnings: readonly string[];
}

export type SpringsBenchMode =
  | 'helical-compression'
  | 'helical-torsion'
  | 'belleville-disc-stack';

export interface SpringsBenchReportInput {
  readonly title: string;
  readonly mode: SpringsBenchMode;
  readonly compression?: HelicalCompressionSpringResult | undefined;
  readonly torsion?: HelicalTorsionSpringResult | undefined;
  readonly belleville?: BellevilleDiscSpringResult | undefined;
}

export interface SpringsBenchReportResult {
  readonly schemaVersion: '1.0.0';
  readonly title: string;
  readonly mode: SpringsBenchMode;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export const SPRING_BENCH_PRESETS: Readonly<{
  readonly compressionBaseline: HelicalCompressionSpringInput;
  readonly torsionBaseline: HelicalTorsionSpringInput;
  readonly bellevilleBaseline: BellevilleDiscSpringInput;
}>;

export function computeAlmenLaszloConstants(
  outerDiameterMm: number,
  innerDiameterMm: number,
): {
  readonly delta: number;
  readonly almenM: number;
  readonly almenC1: number;
  readonly almenC2: number;
};

export function evaluateBellevilleDiscPoint(
  outerDiameterMm: number,
  innerDiameterMm: number,
  thicknessMm: number,
  freeConeHeightMm: number,
  deflectionMm: number,
  elasticModulusMpa: number,
  poissonRatio: number,
): {
  readonly forceN: number;
  readonly tangentStiffnessNPerMm: number;
  readonly stresses: BellevilleStressSet;
};

export function evaluateBellevilleDiscSpring(
  input: BellevilleDiscSpringInput,
): BellevilleDiscSpringResult;

export function buildSpringsBenchReport(input: SpringsBenchReportInput): SpringsBenchReportResult;
export function renderSpringsBenchMarkdown(input: SpringsBenchReportInput): string;
export function serializeSpringsBenchJson(input: SpringsBenchReportInput): string;
```

### 3.3 Worker Protocol, `MachineryPanel` Controls, Undo/Redo Model & `OR-14` / `OR-18` Contracts (Phase 31B Track C)

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants!):**
   - Extend `HlrSourceKind` (`L865-869`) with `'springs-belleville-bench'`.
   - Add `MachinerySpringsRequestParams` and `MachinerySpringsReportPayload` right after `MachineryMechanismsReportPayload` (`L908`), plus strictly optional fields:
     - `readonly springs?: MachinerySpringsRequestParams | undefined;` on `HlrPreviewRequestParams` (`L957-958`).
     - `readonly springsReport?: MachinerySpringsReportPayload | undefined;` on `HlrPreviewPayload` (`L998-999`).
   - `GENERATE_HLR_PREVIEW` (`L1904`) -> `HLR_PREVIEW_GENERATED` (`L2200`) and `EXPORT_HLR_OR_SETUP_PACKAGE` (`L1909`) -> `HLR_PACKAGE_EXPORTED` (`L2206`) remain verbatim -> strictly **`52 -> 52`** `WorkerRequest` variants (`L1727-2019`).
2. **`packages/app/src/ui/machinery-panel.ts` (`0` Runtime `@sjcad/assembly` Imports, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Preserve `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` verbatim at `L583`, adding `this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';` at `L584`.
   - Mount `[hidden]` `this.#springsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-springs-controls'`, wrapped in `hiddenEl(...)`) directly after `this.#mechanismsControlsEl` at `L844`, hosting **`10` interactive controls** (1-to-1 with `10` new `OR-14` entries):
     - `mach-spr-mode` (`<select>`: `helical-compression`, `helical-torsion`, `belleville-disc-stack` — loaded from `shop-catalogs-v1.json`)
     - `mach-spr-wire-mat` (`<select>`: 5 wire alloys — loaded from `shop-catalogs-v1.json`)
     - `mach-spr-belleville-mat` (`<select>`: 5 disc alloys — loaded from `shop-catalogs-v1.json`)
     - `mach-spr-direction` (`<select>`: `wind-up`, `unwind` — loaded from `shop-catalogs-v1.json`)
     - `mach-spr-wire-dia-mm` (`<input>`, unit-synced `mm`/`µm`/`in` via `mmVals` + `#syncUnit`, default `2.5`)
     - `mach-spr-mean-dia-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `20.0`)
     - `mach-spr-free-len-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `60.0`)
     - `mach-spr-belleville-od-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `50.0`)
     - `mach-spr-belleville-h0-ratio` (`<input>`, dimensionless cone height ratio $h_0/t$, default `0.60`)
     - `mach-spr-stack-parallel` (`<input>`, integer parallel Belleville disc count $n_p$, default `1`)
   - Output status banner `data-testid="mach-springs-report"` (`passed`, `mode`, primary safety factors, warnings).
3. **Deterministic Undo / Redo & Serialization Model:**
   - Identical to Wave 27 `mechanisms-bench`: the Spring & Belleville Bench is a **pure stateless calculation & 1:1 2D schematic generator** driven strictly by serializable `MachinerySpringsRequestParams`. It NEVER mutates `AssemblyDocument`, `DocumentSession` undo/redo history, or OCCT B-Rep kernel state (`0` OCCT handles, `P-13 = 0`). Re-running `Generate Orthographic HLR` deterministically replaces the preview SVG and report payload, while `renderSpringsBenchMarkdown()`, `serializeSpringsBenchJson()`, `exportLightburnSvg()`, and `exportAc1015Dxf()` emit **LF-only, zero-timestamp, fixed-precision `K-08 3×` SHA-256 byte-identical** artifacts.
4. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `767 -> 777` Entries / `33` Prefixes Unchanged):**
   All `10` keys verified **`0` collisions** against all `767` live entries, strictly lexicographically sorted under `'Machinery & Sheet Metal'`, `0` `M*` milestone jargon:
   - `mach-spr-belleville-h0-ratio`, `mach-spr-belleville-mat`, `mach-spr-belleville-od-mm`, `mach-spr-direction`, `mach-spr-free-len-mm`, `mach-spr-mean-dia-mm`, `mach-spr-mode`, `mach-spr-stack-parallel`, `mach-spr-wire-dia-mm`, `mach-spr-wire-mat`.
   - Relax `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts:177` (`expect(entryKeys.length).toBeGreaterThanOrEqual(767)`) and lock exact `777 / 33` in new `packages/app/tests/w31-assembly-springs-belleville.test.ts`.
5. **`OR-18` (`docs/manual/formula-registry.json`: `85 -> 87` `EQ-*`, `"platformVersion": "1.20.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-ASSY-008`** (`### 8.1`) and **`EQ-ASSY-009`** (`### 8.2`) under `## 8` in **`docs/manual/04-assemblies-machinery-and-sheet-metal.md`** (after `L142`, with mill-certificate calibration cross-link in `08-calibration-accuracy-audit-and-diagnostics.md`), updating `packages/app/tests/manual-science-audit.test.ts:444,448` (`"1.20.0"`, `87`, `29 -> 30` tests).

---

## 4. Exact First-Principles Physics, Closed-Form Equations & Reference Catalogs

All calculations execute in canonical IEEE-754 `binary64` SI-millimeter units (**`mm`**, **`N`**, **`MPa` $= \text{N/mm}^2$**, **`N·mm`**, **`rad`**, **`Hz`**, **`g/cm³`**) under the `machining` precision profile (`1e-3 mm` B-Rep / `1e-5 mm` solver).

### 4.1 `EQ-ASSY-008` — Helical Compression & Helical Torsion Springs

#### 4.1.1 Reference-Default Spring-Wire Material Catalog (`SPRING_WIRE_MATERIAL_CATALOG`, `sourceTag: 'reference-default'`)

Cold-drawn spring-wire tensile strength follows the classical power law $S_{ut}(d) = A / d^m$ (`MPa` for wire diameter $d$ in `mm`, Shigley / Budynas–Nisbett public textbook correlation; **zero** SMI/DIN licensed tables), with torsional ultimate $S_{su} = 0.67\,S_{ut}$, torsional yield $S_{sy} = f_{sy}\,S_{ut}$, bending yield $S_y = f_{by}\,S_{ut}$, and Zimmerli-derived fully-reversed torsional endurance limit $S_{se} = \frac{S_{sa}}{1 - S_{sm}/S_{su}}$ (unpeened vs shot-peened). Any user-supplied `customMaterial` override replaces nominal constants and flips `sourceTag -> 'owner-calibrated'` (`TODO-OWNER` mill-lot tensile certificate verification).

| `SpringWireMaterialId` | Nominal Class (`reference-default`) | $A$ (`MPa·mm^m`) | $m$ | $G$ (`MPa`) | $E$ (`MPa`) | $\rho$ (`g/cm³`) | $f_{sy}$ | $f_{by}$ | Unpeened $(S_{sa}, S_{sm})$ (`MPa`) | Peened $(S_{sa}, S_{sm})$ (`MPa`) | Bending $S_{be}/S_{ut}$ (Unpeened / Peened) | Exact Haringx $\pi\sqrt{\frac{2(E-G)}{2G+E}}$ |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- | :--- | ---: |
| `'music-wire-a228'` | Music Wire (ASTM A228 class) | `2211` | `0.145` | `81000` | `207000` | `7.85` | `0.45` | `0.78` | `(241, 379)` | `(398, 534)` | `0.35 / 0.45` | `2.596192913` |
| `'chrome-vanadium-a231'` | Chrome-Vanadium (ASTM A231/A232 class) | `2005` | `0.168` | `77200` | `203000` | `7.85` | `0.50` | `0.88` | `(241, 379)` | `(398, 534)` | `0.35 / 0.45` | `2.635893851` |
| `'oil-tempered-a229'` | Oil-Tempered Carbon (ASTM A229 class) | `1855` | `0.187` | `77200` | `197000` | `7.85` | `0.50` | `0.85` | `(241, 379)` | `(398, 534)` | `0.35 / 0.45` | `2.594133971` |
| `'stainless-17-7ph'` | 17-7 PH Stainless (Cond. CH900 class) | `2120` | `0.145` | `75800` | `203000` | `7.80` | `0.45` | `0.75` | `(241, 379)` | `(398, 534)` | `0.35 / 0.45` | `2.660964377` |
| `'stainless-302-a313'` | 302 Stainless (ASTM A313 class) | `1867` | `0.146` | `69000` | `193000` | `7.92` | `0.35` | `0.55` | `(195, 305)` | `(310, 420)` | `0.30 / 0.40` | `2.719328762` |

> **Domain Guard:** If $S_{sm} \ge 0.95\,S_{su}$ (pathological custom override), throw `SpringBenchError('INVALID_MATERIAL_PARAMS', ...)`. If $d \notin [0.10, 16.0]\text{ mm}$ without `customMaterial.sutMpa`, emit a non-fatal extrapolation warning while still evaluating deterministically.

#### 4.1.2 Helical Compression Spring Equations (`evaluateHelicalCompressionSpring`)

1. **Index, Stiffness, Solid Height ($L_s$) & Clash Allowance:**
   $$C = \frac{D}{d} \;(> 1.5), \qquad D_o = D + d, \qquad D_i = D - d, \qquad k = \frac{G\,d^4}{8\,D^3\,N_a}\;\left[\text{N/mm}\right]$$
   | `HelicalSpringEndType` | Total Coils $N_t$ | Solid Height $L_s$ (`mm`) | Pitch $p$ (`mm`) |
   | :--- | :--- | :--- | :--- |
   | `'plain'` | $N_a$ | $d(N_t + 1)$ | $(L_0 - d)/N_a$ |
   | `'plain-ground'` | $N_a + 1$ | $d\,N_t$ | $L_0 / N_a$ |
   | `'squared-closed'` | $N_a + 2$ | $d(N_t + 1)$ | $(L_0 - 3d)/N_a$ |
   | `'squared-ground'` | $N_a + 2$ | $d\,N_t$ | $(L_0 - 2d)/N_a$ |

   Solid deflection $y_s = L_0 - L_s > 0$ (else throw `INVALID_SPRING_GEOMETRY`), clash gap $\Delta_{\text{clash}} = y_s - y_{\max}$, fractional clash allowance $\xi_{\text{clash}} = (y_s - y_{\max}) / y_{\max}$.
   - `indexStatus`: `C < 4.0 -> 'tight-index-warn'`, `C > 12.0 -> 'loose-index-warn'`, else `'ok'`.
   - `clashStatus`: `yMax >= ys -> 'coil-bind-fail'`, `clashFraction < 0.10 -> 'low-clash-warn'`, else `'ok'`.
2. **Wahl ($K_W$), Bergsträsser ($K_B$) & Direct-Shear ($K_s$) Stress Factors (`Trap S1`):**
   $$K_s = 1 + \frac{0.5}{C}, \qquad K_B = \frac{4C + 2}{4C - 3}, \qquad K_W = \frac{4C - 1}{4C - 4} + \frac{0.615}{C}$$
   $$\tau_0(F) = \frac{8 F D}{\pi d^3}, \qquad \tau_{\text{direct}} = K_s\,\tau_0, \qquad \tau_B = K_B\,\tau_0, \qquad \tau_W = K_W\,\tau_0$$
   $n_{s,\max} = S_{sy} / \tau_{W,\max}$, $n_{s,\text{solid}} = S_{sy} / \tau_{W,\text{solid}}$. `staticStressStatus`: `< 1.0 -> 'yield-fail'`, `< 1.25 -> 'low-margin-warn'`, else `'ok'`.
3. **Exact Material-Dependent Euler–Haringx Elastic Buckling (`Trap S2`):**
   With end-condition fixity $\alpha \in \{0.5\text{ (`fixed-parallel-flat`)},\; 1/\sqrt{2}\text{ (`fixed-pivoted`)},\; 1.0\text{ (`pivoted-both`)},\; 2.0\text{ (`fixed-free`)}\}$:
   $$C_1 = \frac{E}{2(E - G)}, \qquad C_2 = \frac{2\pi^2(E - G)}{2G + E}, \qquad L_{0,\text{abs}} = \frac{\pi D}{\alpha}\sqrt{\frac{2(E - G)}{2G + E}}, \qquad \lambda_{\text{eff}} = \frac{\alpha L_0}{D}$$
   - If $\lambda_{\text{eff}}^2 \le C_2$ ($L_0 \le L_{0,\text{abs}}$): unconditionally stable ($y_{\text{cr}} = \text{null}$, $n_{\text{buck}} = \text{null}$).
   - If $\lambda_{\text{eff}}^2 > C_2$:
     $$y_{\text{cr}} = L_0\,C_1\left(1 - \sqrt{1 - \frac{C_2}{\lambda_{\text{eff}}^2}}\right), \qquad n_{\text{buck}} = \frac{y_{\text{cr}}}{y_{\max}}$$
   - `bucklingStatus`: `isGuided ? 'guided-constrained' : yCr === null ? 'unconditionally-stable' : nBuck < 1.0 ? 'buckling-fail' : nBuck < 1.25 ? 'buckling-margin-warn' : 'ok'`.
4. **Fundamental Longitudinal Surge Frequency ($f_n$) & Harmonic Guard (`Trap S3`):**
   $$f_{n,\text{fixed-fixed}} = \frac{1000\,d}{2\pi D^2 N_a}\sqrt{\frac{500\,G}{\rho}}\;\left[\text{Hz}\right], \qquad f_n = \begin{cases} 0.5\,f_{n,\text{fixed-fixed}} & \text{fixity} = \text{'fixed-free'} \\ f_{n,\text{fixed-fixed}} & \text{otherwise} \end{cases}$$
   With $\text{surgeRatio} = f_n / f_{\text{exc}}$ for $f_{\text{exc}} > 0$: `surgeStatus`: `fExc <= 0 -> 'not-applicable'`, `< 10.0 -> 'surge-resonance-fail'`, `< 15.0 -> 'surge-margin-warn'`, else `'ok'`.
5. **Goodman, Soderberg, Gerber Infinite-Life & Basquin Finite-Life ($10^3$–$10^7$) Fatigue (`Trap S1`):**
   With $\tau_a = K_W\frac{8 F_a D}{\pi d^3}$, $\tau_m = K_W\frac{8 F_m D}{\pi d^3}$, $S_{1000} = 0.90\,S_{su}$, $b_{\text{SN}} = \frac{1}{4}\log_{10}(S_{se}/S_{1000})$, $a_{\text{SN}} = S_{1000}\cdot 10^{-3 b_{\text{SN}}}$:
   $$S_{sf}(N) = \begin{cases} S_{se} & N \ge 10^7 \\ S_{1000} & N \le 10^3 \\ a_{\text{SN}}\,N^{b_{\text{SN}}} & 10^3 < N < 10^7 \end{cases}$$
   $$n_{\text{Goodman}} = \frac{1}{\frac{\tau_a}{S_{sf}} + \frac{\tau_m^+}{S_{su}}}, \qquad n_{\text{Soderberg}} = \frac{1}{\frac{\tau_a}{S_{sf}} + \frac{\tau_m^+}{S_{sy}}}, \qquad n_{\text{Gerber}} = \frac{1}{2}\left(\frac{S_{su}}{\tau_m^+}\right)^2\frac{\tau_a}{S_{sf}}\left(-1 + \sqrt{1 + \left(\frac{2\tau_m^+ S_{sf}}{S_{su}\tau_a}\right)^2}\right)$$
   *(where $\tau_m^+ = \max(0, \tau_m)$ clamps compressive mean stress consistently; strict ordering invariant for $\tau_a > 0, \tau_m > 0, S_{sy} < S_{su}$: $n_{\text{Soderberg}} < n_{\text{Goodman}} < n_{\text{Gerber}}$.)* **Zero-Branch `NaN` Guards (`A27` Rec. #1b):** if $\tau_a \le 10^{-12}$ (pure static load), set $n_{\text{Goodman}} = n_{\text{Gerber}} = S_{su} / \tau_m^+$, $n_{\text{Soderberg}} = S_{sy} / \tau_m^+$, and $N_{\text{est}} = \text{null}$ (returning `Infinity` if $\tau_m^+ \le 10^{-12}$); if $|\tau_m| \le 10^{-12}$ (purely reversed load), set $n_{\text{Goodman}} = n_{\text{Soderberg}} = n_{\text{Gerber}} = S_{sf} / \tau_a$. Equivalent fully-reversed stress $\tau_{\text{rev}} = \tau_a / (1 - \tau_m^+/S_{su})$ gives $N_{\text{est}} = \text{null}$ (`infinite-life`) if $\tau_{\text{rev}} \le S_{se}$, else $(\tau_{\text{rev}}/a_{\text{SN}})^{1/b_{\text{SN}}}$.
   - `fatigueStatus`: `nGoodman < 1.0 -> 'fatigue-fail'`, `nGoodman < 1.25 -> 'fatigue-margin-warn'`, else `'ok'`.
   - **Unified `passed` predicate:** `clashStatus !== 'coil-bind-fail' && staticStressStatus !== 'yield-fail' && bucklingStatus !== 'buckling-fail' && surgeStatus !== 'surge-resonance-fail' && fatigueStatus !== 'fatigue-fail'`.

#### 4.1.3 Helical Torsion Spring Equations (`evaluateHelicalTorsionSpring`)

1. **Curved-Beam Bending Factors & Leg-Compensated Angular Stiffness:**
   $$K_i = \frac{4C^2 - C - 1}{4C(C - 1)}, \qquad K_o = \frac{4C^2 + C - 1}{4C(C + 1)}, \qquad \sigma_i(M) = K_i\,\frac{32\,M}{\pi d^3}, \qquad \sigma_o(M) = K_o\,\frac{32\,M}{\pi d^3}$$
   $$N_e = N_b + \frac{l_1 + l_2}{3\pi D}, \qquad k_{\theta,\text{rad}} = \frac{E\,d^4}{64\,D\,N_e}\;\left[\text{N}\cdot\text{mm/rad}\right], \qquad k_{\theta,\text{deg}} = k_{\theta,\text{rad}}\,\frac{\pi}{180}, \qquad \theta_{\text{rev}} = \frac{M}{2\pi\,k_{\theta,\text{rad}}}$$
2. **Winding-Direction Residual-Stress Knockdown (`Trap S4a`) & Arbor Contraction Binding (`Trap S4b`):**
   - `'wind-up'`: $S_{y,\text{eff}} = f_{by}\,S_{ut}$, `windingDirectionStatus = 'ok'`, coils contract to $D' = \frac{N_b}{N_b + \theta_{\text{rev}}}\,D$, $D_i' = D' - d$.
   - `'unwind'` (`Trap S4a`): applies **`TORSION_UNWIND_YIELD_KNOCKDOWN = 0.60`** ($S_{y,\text{eff}} = 0.60\,f_{by}\,S_{ut}$) AND flags **`windingDirectionStatus = 'unwind-residual-stress-fail'`**, while coils expand to $D' = \frac{N_b}{N_b - \theta_{\text{rev}}}\,D$.
   - **Arbor Clearance Guard (`Trap S4b`):** $\Delta_{\text{arbor}} = D_i' - d_{\text{arbor}}$; `<= 0 -> 'arbor-bind-fail'`, `< 0.05 * Di -> 'tight-arbor-warn'`, else `'ok'` (`'not-applicable'` if omitted).
   - **Bending Fatigue & Zero-Branch Guards (`A27` Rec. #1b):** $\sigma_a = (\sigma_{i,\max} - \sigma_{i,\min})/2$, $\sigma_m^+ = \max(0, (\sigma_{i,\max} + \sigma_{i,\min})/2)$, $S_{be} = f_{be}\,S_{ut}$ into identical Goodman/Soderberg/Gerber formulas (with $S_{ut}$ and $S_{y,\text{eff}}$), including the exact same $\sigma_a \le 10^{-12}$ ($n_{\text{Good}} = n_{\text{Gerb}} = S_{ut}/\sigma_m^+$, $n_{\text{Sod}} = S_{y,\text{eff}}/\sigma_m^+$) and $|\sigma_m| \le 10^{-12}$ ($n_{\text{Good}} = n_{\text{Sod}} = n_{\text{Gerb}} = S_{be}/\sigma_a$) `NaN` guards; `fatigueStatus`: `< 1.0 -> 'fatigue-fail'`, `< 1.25 -> 'fatigue-margin-warn'`, else `'ok'`.
   - **Unified `passed` predicate:** `staticStressStatus !== 'yield-fail' && fatigueStatus !== 'fatigue-fail' && windingDirectionStatus !== 'unwind-residual-stress-fail' && arborStatus !== 'arbor-bind-fail'`.

---

### 4.2 `EQ-ASSY-009` — Belleville Conical Disc Springs (Almen & Laszlo 1936)

#### 4.2.1 Exact Almen–Laszlo Constants, 15-Digit Kinematic Identity & Variational Energy Check

For outer diameter $D_e$, inner diameter $D_i$ ($\delta = D_e / D_i \in (1.1, 5.0]$), thickness $t$, free cone height $h_0$, cone ratio $\gamma = h_0 / t$, and normalized deflection $u = s / t$:

$$M_{\text{AL}} = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{\delta}\right)^2, \qquad C_1 = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{\ln\delta} - 1\right), \qquad C_2 = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{2}\right)$$

> **First-Principles Algebraic Verification (Verified in Node `binary64` inside `/tmp/sjcad-w31-plan`):** Locking the algebraically self-consistent Almen & Laszlo (1936) ASME *Transactions* trio $(M_{\text{AL}}, C_1, C_2)$ guarantees: (1) all rim stresses $(\sigma_I, \sigma_{II}, \sigma_{III})$ match the exact rigid-section elasticity formula $\sigma_t(r, z) = \frac{E}{1-\nu^2}\frac{\varphi}{r}\left[(r - r_0)(\beta - \frac{\varphi}{2}) - z\right]$ to **`<= 9.09e-13 MPa`** (`15` significant digits across `BaseS3`, `Trap S5a`, `Trap S5b`, `Trap S6`!); (2) at flat ($s = h_0$), $F_{\text{AL}}(h_0) \equiv dU/ds|_{s=h_0}$ **identically (`0.000000%` error)**; and (3) at `BaseS3` ($s = 0.80\text{ mm}, \delta = 1.968504$), $F_{\text{AL}} = 3667.602436\text{ N}$ matches exact variational $dU/ds = 3665.547913\text{ N}$ to **`+0.0560%`** (versus `-0.7006%` if a mixed DIN-2092 $K_1$ denominator is used).

1. **Nonlinear Load-Deflection $F(s)$ & Exact Tangent Stiffness $k(s) = dF/ds$:**
   $$F(s) = \frac{4 E}{1 - \nu^2}\,\frac{t^4}{M_{\text{AL}}\,D_e^2}\,u\left[(\gamma - u)\left(\gamma - \frac{u}{2}\right) + 1\right], \qquad k(s) = \frac{4 E}{1 - \nu^2}\,\frac{t^3}{M_{\text{AL}}\,D_e^2}\left[\frac{3}{2}(u - \gamma)^2 + 1 - \frac{\gamma^2}{2}\right]$$
   Global minimum tangent stiffness at flat ($s = h_0, u = \gamma$): $k_{\min} = k(h_0) = \frac{4 E}{1-\nu^2}\frac{t^3}{M_{\text{AL}} D_e^2}\left(1 - \frac{\gamma^2}{2}\right)$.
2. **Closed-Form $h_0/t$ Regimes & Snap-Through Extrema (`Trap S5a` / `S5b`):**
   For $\gamma > \sqrt{2}$, $k(s) = 0$ yields exact local force peak $s_{\text{peak}} = t\left(\gamma - \sqrt{\frac{\gamma^2 - 2}{3}}\right)$ and local force valley $s_{\text{valley}} = t\left(\gamma + \sqrt{\frac{\gamma^2 - 2}{3}}\right)$; $F(s) = 0$ has discriminant $\gamma^2 - 8 \implies F_{\text{valley}} < 0 \iff \gamma > 2\sqrt{2}$:
   | Condition on $\gamma = h_0 / t$ | `BellevilleCharacteristicRegime` | `BellevilleSnapThroughStatus` |
   | :--- | :--- | :--- |
   | $\gamma \le 0.40$ | `'near-linear'` | `'monotonic-ok'` |
   | $0.40 < \gamma < \sqrt{2} - 0.02$ | `'regressive-monotonic'` | `'monotonic-ok'` |
   | $|\gamma - \sqrt{2}| \le 0.02$ | `'zero-stiffness-plateau'` | `'zero-rate-plateau-warn'` |
   | $\sqrt{2} + 0.02 < \gamma \le 2\sqrt{2}$ | `'snap-through-negative-rate'` | `'snap-through-unstable-fail'` if $s_{\max} \ge s_{\text{peak}}$ else `'snap-through-risk-warn'` |
   | $\gamma > 2\sqrt{2}$ | `'bistable-inversion'` | `'bistable-inversion-fail'` |
3. **Exact 4-Point Rim/Center Stresses & Cyclic Bottoming Guard (`BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO = 0.75`):**
   With $P_\sigma = \frac{4 E}{1 - \nu^2}\,\frac{t^2}{M_{\text{AL}}\,D_e^2}\,u$:
   $$\sigma_{OM} = -P_\sigma\frac{3}{\pi}, \quad \sigma_I = -P_\sigma\left[C_1\left(\gamma - \frac{u}{2}\right) + C_2\right], \quad \sigma_{II} = -P_\sigma\left[C_1\left(\gamma - \frac{u}{2}\right) - C_2\right], \quad \sigma_{III} = +\frac{P_\sigma}{\delta}\left[(2 C_2 - C_1)\left(\gamma - \frac{u}{2}\right) + C_2\right]$$
   - Static check: $n_{s,OM} = S_y / |\sigma_{OM}(s_{\max})|$ (`staticStressStatus`: `< 1.0 -> 'yield-fail'`, `< 1.25 -> 'low-margin-warn'`, else `'ok'`). Cyclic tensile fatigue evaluates **both** Point II and Point III via Modified Goodman $n_{f,p} = (\sigma_{p,a}/S_e + \max(0, \sigma_{p,m})/S_{ut})^{-1}$ (with exact zero-branch guard when $\sigma_{p,a} \le 10^{-12}$), reporting the governing lower-surface point (`'II'` or `'III'`) and setting `fatigueStatus`: `governingFatigueFactor < 1.0 -> 'fatigue-fail'`, `< 1.25 -> 'fatigue-margin-warn'`, else `'ok'` (`A27` Rec. #1c).
   - Deflection guard: `sMax >= h0 -> 'flattened-bottomed-fail'`, `sMax > 0.75 * h0 -> (sMin < sMax ? 'bottoming-overload-fail' : 'high-deflection-warn')`, else `'ok'`.
4. **Parallel ($n_p$) / Series ($n_s$) Stack Friction Hysteresis & Kinematic Radial Guide Clearance (`Trap S6`):**
   - Stack geometry: $L_{0,\text{stack}} = n_s(h_0 + n_p\,t)$, $L_{s,\text{stack}} = n_s\,n_p\,t$, $s_{\text{stack}} = n_s\,s$, $F_{\text{ideal}} = n_p\,F_{\text{disc}}(s)$, $k_{\text{ideal}} = \frac{n_p}{n_s}\,k_{\text{disc}}(s)$.
   - Friction hysteresis ($f_{\text{fric}} = \mu_M(n_p - 1) + \mu_R < 0.95$):
     $$F_{\text{load}} = \frac{F_{\text{ideal}}}{1 - f_{\text{fric}}}, \qquad F_{\text{unload}} = \frac{F_{\text{ideal}}}{1 + f_{\text{fric}}}, \qquad \eta_{\text{hyst}} = \frac{F_{\text{load}} - F_{\text{unload}}}{F_{\text{ideal}}} = \frac{2 f_{\text{fric}}}{1 - f_{\text{fric}}^2}$$
     `frictionStatus`: `fFric >= 0.35 || parallelCount > 4 -> 'excessive-hysteresis-fail'`, `fFric >= 0.20 || parallelCount > 3 -> 'high-friction-warn'`, else `'ok'`.
   - Kinematic radial OD expansion ($\Delta D_e$) & ID contraction ($\Delta D_i$) at $s_{\max}$ ($a = D_e/2$, $b = D_i/2$, $r_0 = (a - b)/\ln\delta$, $\varphi = s_{\max}/(a - b)$, $\beta = h_0/(a - b)$):
     $$\Delta D_e = 2\left[(a - r_0)\varphi\left(\beta - \frac{\varphi}{2}\right) + \frac{t}{2}\varphi\right], \qquad \Delta D_i = 2\left[(r_0 - b)\varphi\left(\beta - \frac{\varphi}{2}\right) + \frac{t}{2}\varphi\right]$$
     With inferred `isGuided = guideRodDiameterMm != null || housingBoreDiameterMm != null` (`A27` Rec. #1c), evaluate radial clearance **first** (`housingBoreDiameterMm <= De + dDe || guideRodDiameterMm >= Di - dDi -> 'guide-bind-fail'`), then stack slenderness (`L0_stack / De > (isGuided ? 3.0 : 1.5) -> 'stack-buckling-fail'`), else `'ok'`.
   - **Unified `passed` predicate:** `snapThroughStatus !== 'snap-through-unstable-fail' && snapThroughStatus !== 'bistable-inversion-fail' && deflectionStatus !== 'flattened-bottomed-fail' && deflectionStatus !== 'bottoming-overload-fail' && frictionStatus !== 'excessive-hysteresis-fail' && guideStatus === 'ok' && staticStressStatus !== 'yield-fail' && fatigueStatus !== 'fatigue-fail'`.
5. **Reference-Default Belleville Material Catalog (`BELLEVILLE_MATERIAL_CATALOG`, `sourceTag: 'reference-default'`):**
   | `BellevilleMaterialId` | Nominal Alloy (`reference-default`, `TODO-OWNER` mill cert) | $E$ (`MPa`) | $\nu$ | $S_y$ (`MPa`) | $S_{ut}$ (`MPa`) | $S_e$ (`MPa`) |
   | :--- | :--- | ---: | ---: | ---: | ---: | ---: |
   | `'51CrV4-spring-steel'` | 51CrV4 / 6150 Chrome-Vanadium | `206000` | `0.30` | `1400` | `1650` | `620` |
   | `'1075-carbon-spring-steel'` | AISI 1075 High-Carbon Spring Steel | `206000` | `0.30` | `1250` | `1500` | `540` |
   | `'17-7ph-stainless'` | 17-7 PH Cond. CH900 Stainless | `203000` | `0.30` | `1310` | `1450` | `520` |
   | `'inconel-718'` | Inconel 718 High-Temp Superalloy | `200000` | `0.29` | `1035` | `1240` | `460` |
   | `'phosphor-bronze-c510'` | C51000 Spring-Temper Phosphor Bronze | `110000` | `0.34` | `550` | `680` | `220` |

---

## 5. Golden Verification Strategy & Node-Verified IEEE-754 `binary64` Fixtures (`BaseS1`–`BaseS3`, `Trap S1`–`Trap S6`)

Every numerical value below was independently executed and verified in **Node.js `v26.15.0` IEEE-754 `binary64`** directly inside `/tmp/sjcad-w31-plan` (reported to `>= 10` significant figures for tight-tolerance assertions). Golden tests enforce:
- **`<= 1e-6`** relative/absolute tolerance on all primary mechanical outputs (`mm`, `N`, `N/mm`, `N·mm/rad`, `MPa`, `Hz`, `°`, safety factors, clearances);
- **`<= 1e-12 N/mm`** on the zero-stiffness plateau derivative $|k(h_0)|$ at $h_0/t = \sqrt{2}$;
- **`<= 1e-12 MPa`** on the Almen–Laszlo 15-digit rigid-section elasticity identity across $(\sigma_I, \sigma_{II}, \sigma_{III})$;
- **`<= 1e-12 mm` (`0.000 µm`)** round-trip `mm <-> in <-> µm <-> mm` UI unit parity across all `4` linear `MachineryPanel` spring inputs;
- **`K-08 3×` SHA-256 byte-identity** (LF-only, zero timestamps) on Markdown, JSON, LightBurn SVG, and AC1015 DXF exports.

### 5.1 Clean Golden Baselines (`BaseS1`–`BaseS3` — Must PASS All Gates)

| Baseline ID | Exact Input Scenario | Node-Verified IEEE-754 `binary64` Outputs (`>= 10` Sig Figs, Tol `<= 1e-6`) | Required Gate Verdict |
| :--- | :--- | :--- | :--- |
| **`BaseS1`** (`EQ-ASSY-008` Compression) | `music-wire-a228`, $d=2.5, D=20.0, N_a=8, L_0=60.0\text{ mm}$, `squared-ground`, `fixed-parallel-flat` ($\alpha=0.5$), `isGuided=false`, $y \in [4, 16]\text{ mm}$, $f_{\text{exc}}=10\text{ Hz}$ | $C = 8.00000000000$, $k = 6.17980957031\text{ N/mm}$, $L_s = 25.0000000000\text{ mm}$, clash $= 19.0000000000\text{ mm}$ (`1.18750000000`), $K_s = 1.06250000000$, $K_B = 1.17241379310$, $K_W = 1.18401785714$, $S_{ut} = 1935.92015500\text{ MPa}$, $S_{sy} = 871.164069752\text{ MPa}$, $S_{se} = 340.490613825\text{ MPa}$, $\tau_W = 381.595646714\text{ MPa}$, $n_{s,W} = 2.28295075495$, $n_{\text{Sod}} = 1.44083996204 < n_{\text{Good}} = 1.65523047924 < n_{\text{Gerb}} = 2.04348206560$ ($N_{\text{est}} = \text{null}$), $L_{0,\text{abs}} = 103.847716507\text{ mm}$ ($y_{\text{cr}} = \text{null}$), $f_n = 282.424809981\text{ Hz}$ (`surgeRatio = 28.2424809981`) | **`passed: true`**, all statuses `'ok'` / `'unconditionally-stable'` |
| **`BaseS2`** (`EQ-ASSY-008` Torsion) | `music-wire-a228`, $d=2.0, D=12.0, N_b=8, l_1=l_2=20\text{ mm}$, `wind-up`, $M \in [100, 700]\text{ N·mm}$, $d_{\text{arbor}}=8.50\text{ mm}$ | $C = 6.00000000000$, $K_i = 1.14166666667$, $K_o = 0.886904761905$, $N_e = 8.35367765132$, $k_{\theta,\text{rad}} = 516.239694660\text{ N·mm/rad}$, $k_{\theta,\text{deg}} = 9.01008240130\text{ N·mm/deg}$, $\theta_{\max} = 77.6907434164^\circ$ (`0.215807620601 rev`), $\sigma_{i,\max} = 1017.53060283\text{ MPa}$, $S_{y,\text{eff}} = 1559.67458695\text{ MPa}$, $n_y = 1.53280361555$, $n_{\text{Sod}} = 1.00410932035 < n_{\text{Good}} = 1.09422169525 < n_{\text{Gerb}} = 1.35552026878$, $D_i' = 9.68479161553\text{ mm}$ (`arborClearanceMm = +1.18479161553 mm`) | **`passed: true`**, **`fatigueStatus: 'fatigue-margin-warn'`** ($n_{\text{Good}} \in [1.0, 1.25)$, `A27` Rec. #1c); all other statuses `'ok'` |
| **`BaseS3`** (`EQ-ASSY-009` Belleville) | `51CrV4-spring-steel`, $D_e=50.0, D_i=25.4, t=2.0, h_0=1.20\text{ mm}$, $s \in [0.20, 0.80]\text{ mm}$, $n_p=1, n_s=4$, $\mu_M=0.05, \mu_R=0.03$, $d_{\text{rod}}=24.8, D_{\text{bore}}=50.6\text{ mm}$ | $\delta = 1.96850393701$, $\gamma = 0.600000000000$, $M_{\text{AL}} = 0.682601577529$, $C_1 = 1.21257624012$, $C_2 = 1.36555273656$, $F_{\text{disc}} = 3667.60243634\text{ N}$, $F_{\text{flat}} = 5093.89227269\text{ N}$, $k(s_{\max}) = 3735.52099997\text{ N/mm}$, $k_{\min} = 3480.82638634\text{ N/mm}$, $\sigma_{OM} = -810.718134776$ ($n_{s,OM} = 1.72686404799$), $\sigma_I = -1571.11193809$, $\sigma_{II} = +747.547572812$, $\sigma_{III} = +850.905779603\text{ MPa}$ (identity residual `1.1369e-13 MPa`), $n_{f,\text{II}} = 1.32495601310$, $n_{f,\text{III}} = 1.21269469857$ (`governingFatiguePoint: 'III'`), $F_{\text{load}} = 3781.03343952\text{ N}$, $F_{\text{unload}} = 3560.77906440\text{ N}$, $\eta_{\text{hyst}} = 6.00540486438\%$, loaded OD $= 50.1879427814\text{ mm}$ (`+0.412057218583 mm` clr), loaded ID $= 25.2237151391\text{ mm}$ (`+0.423715139141 mm` clr) | **`passed: true`**, `regime: 'regressive-monotonic'`, **`fatigueStatus: 'fatigue-margin-warn'`** ($n_{f,\text{III}} \in [1.0, 1.25)$, `A27` Rec. #1c); all other statuses `'ok'` / `'monotonic-ok'` |

### 5.2 Adversarial Engineering Traps (`Trap S1`–`Trap S6` — Must Catch & Fail Deterministically)

| Trap ID | Failure Physics Caught | Exact Input Scenario | Node-Verified IEEE-754 `binary64` Outputs (`>= 10` Sig Figs, Tol `<= 1e-6`) | Required Verdict / Guard |
| :--- | :--- | :--- | :--- | :--- |
| **`Trap S1`** | **Tight-Index $C < 4$ Wahl Curvature Under-Prediction & Basquin Finite-Life** | `music-wire-a228`, $d=4.0, D=12.0$ ($C=3.0$), $N_a=6, L_0=45.0\text{ mm}$, `squared-ground`, $F \in [200, 1100]\text{ N}$, $f_{\text{exc}}=5\text{ Hz}$ | $k = 250.000000000\text{ N/mm}$ (exact), $K_s = 1.16666666667$, $K_B = 1.55555555556$, $K_W = 1.58000000000$. Nominal $\tau_0 = 525.211312203\text{ MPa}$ ($n_{\text{nom}} = 1.54941760441$, falsely safe) & $\tau_{\text{dir}} = 612.746530904\text{ MPa}$ ($n_{\text{dir}} = 1.32807223235$, still falsely safe), whereas true Wahl $\tau_W = 829.833873281\text{ MPa} > S_{sy} = 813.771653162\text{ MPa}$ $\implies$ **`nStaticWahl = 0.980644053423 < 1.0`**; infinite-life $n_{\text{Good}} = 0.728486526666$, $n_{\text{Sod}} = 0.636712081982$, $n_{\text{Gerb}} = 0.896935453161$, **`Nest = 193059.564984` cycles** (Basquin finite check: `@1e5` $n_{\text{Good}} = 1.04858050207 > 1.0$, `@5e5` $n_{\text{Good}} = 0.931076620662 < 1.0$). | **`passed: false`**, `indexStatus: 'tight-index-warn'`, `staticStressStatus: 'yield-fail'`, `fatigueStatus: 'fatigue-fail'` |
| **`Trap S2`** | **Exact Euler–Haringx Buckling of Slender Unguided Compression Spring** | `music-wire-a228`, $d=1.5, D=12.0$ ($C=8.0$), $N_a=20, L_0=96.0\text{ mm}$ ($L_0/D=8.0$), `squared-ground`, `fixed-parallel-flat` ($\alpha=0.5$), `isGuided=false`, $y \in [4, 28]\text{ mm}$, $f_{\text{exc}}=5\text{ Hz}$ | Passes static stress ($n_{s,W} = 2.10725854010$), fatigue ($n_{\text{Good}} = 1.31751085190$), clash (`1.25000000000`), and surge (`37.6566413308×`) — yet $L_0 = 96.0 > L_{0,\text{abs}} = 62.3086299039\text{ mm}$ yields exact Haringx **$y_{\text{cr}} = 18.8667872941\text{ mm} < 28.0\text{ mm}$** $\implies$ **`nBuck = 0.673813831933 < 1.0`**! Flipping `isGuided = true` clears buckling to `'guided-constrained'` (`passed: true`). | **`passed: false`**, `bucklingStatus: 'buckling-fail'` (flips to `'guided-constrained'` & `passed: true` when guided) |
| **`Trap S3`** | **Longitudinal Surge Resonance (6th Harmonic Coincidence)** | `chrome-vanadium-a231`, $d=2.0, D=20.0$ ($C=10.0$), $N_a=12, L_0=60.0\text{ mm}$, `squared-ground`, `fixed-parallel-flat`, $y \in [4, 14]\text{ mm}$, $f_{\text{exc}}=24.5\text{ Hz}$ | Passes stress ($n_{s,W} = 5.43731951598$), fatigue ($n_{\text{Good}} = 3.93175866576$), buckling (`unconditionally-stable`, $L_{0,\text{abs}} = 105.435754044\text{ mm}$), and clash (`1.28571428571`) — yet exact fundamental surge frequency **$f_n = 147.050909148\text{ Hz}$** gives **`surgeRatio = 6.00207792440 < 10.0`** (direct 6th harmonic!). | **`passed: false`**, `surgeStatus: 'surge-resonance-fail'` |
| **`Trap S4a` / `S4b`** | **Torsion Wrong-Way `'unwind'` Knockdown (`S4a`) & Wind-Up Arbor Binding (`S4b`)** | **`S4a`:** `music-wire-a228`, $d=2.0, D=12.0, N_b=8, l_1=l_2=20$, `unwind`, $M \in [100, 850]\text{ N·mm}$, $d_{\text{arbor}}=8.50\text{ mm}$. **`S4b`:** same geometry, `wind-up`, $M \in [250, 750]\text{ N·mm}$, $d_{\text{arbor}}=9.75\text{ mm}$. | **`S4a`:** `unwind` applies `0.60×` knockdown ($S_{y,\text{eff}} = 935.804752173\text{ MPa}$ vs $\sigma_{i,\max} = 1235.57287487\text{ MPa}$) $\implies$ **`nY = 0.757385315918 < 1.0`**, $n_{\text{Good}} = 0.889528953181$, $D_i' = 10.4063900887\text{ mm}$. **`S4b`:** passes yield ($n_y = 1.43061670784$) & all fatigue ($n_{\text{Sod}} = 1.01496455624$, $n_{\text{Good}} = 1.13284128449$) yet contracts to **$D_i' = 9.66290919431\text{ mm} < 9.75\text{ mm}$** (**`arborClearanceMm = -0.0870908056933 mm`**)! | **`S4a`:** `passed: false`, `windingDirectionStatus: 'unwind-residual-stress-fail'`, `staticStressStatus: 'yield-fail'`, `fatigueStatus: 'fatigue-fail'`. **`S4b`:** `passed: false`, `arborStatus: 'arbor-bind-fail'` *(pure isolated arbor fail; `fatigueStatus: 'fatigue-margin-warn'`)* |
| **`Trap S5a` / `S5b`** | **Belleville Snap-Through (`S5a`), Bistable Inversion (`S5b`) & Exact Zero-Rate Plateau** | **`S5a`:** `51CrV4`, $D_e=50, D_i=25.4, t=1.25, h_0=2.50$ ($\gamma=2.00$), $s \in [0.20, 1.80]$. **`S5b`:** $t=1.0, h_0=3.20$ ($\gamma=3.20$), $s \in [0.20, 2.80]$. **Zero-rate:** $t=2.0, h_0=2\sqrt{2}$. | **`S5a`:** $s_{\text{peak}} = 1.47937927384\text{ mm} < 1.80\text{ mm}$ ($F_{\text{peak}} = 3296.03787610\text{ N}$), $F(s_{\max}) = 3202.58578629\text{ N}$, $k(s_{\max}) = -548.853627038\text{ N/mm}$, $k_{\min} = -1036.35503595\text{ N/mm}$, $F_{\text{valley}} = +1885.73730364\text{ N} > 0$, $n_{f,\text{III}} = 0.480412579627$ (identity err `9.0949e-13 MPa`). **`S5b`:** $s_{\text{peak}} = 1.54269294738\text{ mm}$, $s_{\text{valley}} = 4.85730705262\text{ mm}$, **$F_{\text{valley}} = -717.426991460\text{ N} < 0$** (latches inverted!), $\sigma_{OM} = -1418.75673586\text{ MPa}$ ($n_{s,OM} = 0.986779455996 < 1.0$), $n_{f,\text{III}} = 0.306043805348$. **Zero-rate:** $|k(h_0)| = 9.42559414350 \times 10^{-13} \le 10^{-12}\text{ N/mm}$. | **`S5a`:** `passed: false`, `regime: 'snap-through-negative-rate'`, `snapThroughStatus: 'snap-through-unstable-fail'`, `fatigueStatus: 'fatigue-fail'`. **`S5b`:** `passed: false`, `regime: 'bistable-inversion'`, `snapThroughStatus: 'bistable-inversion-fail'`, `staticStressStatus: 'yield-fail'`, `fatigueStatus: 'fatigue-fail'` |
| **`Trap S6`** | **Belleville Parallel-Stack Friction Hysteresis, Cyclic Bottoming & Radial Guide Seizure** | `51CrV4`, $D_e=50, D_i=25.4, t=2.0, h_0=1.40$ ($\gamma=0.70$, monotonic!), $n_p=5, n_s=2$, dry $\mu_M=0.10, \mu_R=0.05$, $s \in [0.15, 1.25]$ ($89.29\%\,h_0$), $d_{\text{rod}}=25.2, D_{\text{bore}}=50.2\text{ mm}$ | $f_{\text{fric}} = 0.450000000000 \implies F_{\text{ideal}} = 27301.7370670\text{ N}$ spikes to **$F_{\text{load}} = 49639.5219400\text{ N}$** (`1.8182×`, `+81.82%`!) while $F_{\text{unload}} = 18828.7841841\text{ N}$ (**`hystPct = 112.852664577%`**); $s_{\max}/h_0 = 89.29\% > 75\%$ drives $n_{f,\text{III}} = 0.732942482017 < 1.0$; loaded OD $= 50.2908353284 > 50.20$ (**`-0.090835328357 mm` bore seizure**) & loaded ID $= 25.1268109381 < 25.20$ (**`-0.073189061887 mm` rod seizure**; identity err `2.2737e-13 MPa`)! | **`passed: false`**, `frictionStatus: 'excessive-hysteresis-fail'`, `deflectionStatus: 'bottoming-overload-fail'`, `fatigueStatus: 'fatigue-fail'`, `guideStatus: 'guide-bind-fail'` |

### 5.3 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint (`632 -> 640` linted files, `domain-horology-asm 78 -> 83`), Vitest unit suites (`1,411 -> ~1,445+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `assembly-springs-helical` and `assembly-springs-belleville`), `30/30` `manual:audit` (`87` `EQ-*`, `"1.20.0"`), `P-18` Brotli check (against `@hamilton` `A27` binding cap), and `62/62` Playwright E2E (`w31-assembly-springs-belleville.spec.ts` + `hover-help.spec.ts` auditing all `777` entries).
- **Layer 2 (`npm run test:handson`):** New Script `34` (`34-w31-assembly-springs-belleville.handson.ts`, `143 -> 147` steps, `4/4 PROVED_FAIL`, `0` hooks) exercising nominal `BaseS1` Helical Compression PASS + 1:1 coil/load-deflection schematic preview (`34-01`), `Trap S2` slender unguided buckling / `Trap S4a` `'unwind'` FAIL (`34-02`), `Trap S5a` Belleville snap-through / `Trap S6` parallel-stack hysteresis FAIL (`34-03`), and clean switch back to `'active-document'` (`34-04`) verifying **`0.0000%` pixel drift across ALL `33/33` historical golden directories (`01`–`33`)**!
- **Layer 3 (CI):** Live 2-vCPU **`119/119`** `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 33.0 min` watch / `<= 38.0 min` cap verifying `cam-millturn-cy-{a,b}` dropped `< 22 min`, floors `60/50/47/65/64/49`) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Systems Accounting, Risks & Proposed `ADR 043` Outline

### 6.1 Synchronized `Q-01`, `Q-04`, `P-18` & `P-01` Accounting (Locked with [`A27`](../analysis/A27-wave-31-p18-headroom-and-v1-20-metrology.md) / Brief `H27`)

| Metric / Gate | Verified `v1.19.0` Live Baseline (`c05c5f4`) | Locked Wave 31 (`v1.20.0`) Option B + `A27` Delta | Binding `A27` Ruling |
| :--- | :--- | :--- | :--- |
| **`P-18` App JS (Br11) & `P-01` Cold Boot** | **`488,830 B`** (`11,170 B` reserve vs `500,000 B`), `shop-catalogs-v1.json = 1,255,296 B`, **`P-01 = 379.74 ms`** (`0.26 ms` below `380 ms` Target!) | Mandatory Stage 0A reclaims `-4,400 to -7,500 B` (`<= 484,000 B` Hard Cap) via `W31-R1a` (`92 -> 96`, `4` live W30 CAM tables `3,278 B` raw) + `W31-R2..R4` AND activates **Option 1 Two-Tier `shop-catalogs` Role-Split** (`main <= 650,000 B`, `worker <= 1,050,000 B`, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target); Track C adds Option B (`+3,200 to +5,000 B` gross, *Unverified — needs spike*) with `5` `mach-spr-*` selects offloaded (`+0 B` prod JS), closing `<= 488,500 B` Stretch / `<= 490,000 B` Target (`<= 495,000 B` Hard Cap) | **`MANDATORY STAGE 0A`** + **`ACTIVATE OPTION 1 ROLE-SPLIT IN STAGE 0A`** (`A27` §1, Rec. #3) |
| **`P-18` Kernel WASM (Stage 0B)** | **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`) | **`4,633,543 B` (`+0 B` frozen — `NO STAGE 0B`)** | **`NO STAGE 0B REQUIRED`** (`0` OCCT imports) |
| **`Q-01` Shards & Package Ratchet** | **`116` shards / `129` pure modules / `19` split files** (`@sjcad/cam 51.88%` `+2.99 pp`, `cam-millturn-cy = 34.90 min > 33.0 min` watch; `@sjcad/assembly 67.19%`, `6` shards, break `64%`) | Track A locks **`60 / 50 / 47 / 65 / 64 / 49`** (`@sjcad/cam 47% -> 49%` `+2 pp`, `M/TO = 2.98×`) AND proactively splits `cam-millturn-cy` at `@generateAxialBoltCircleOp` (`cam-millturn-cy-a`/`b`, **`19 -> 20` split files**, **`116 -> 117` shards**); Track C adds **`+2` assembly shards** (`assembly-springs-helical`, `assembly-springs-belleville` -> `6 -> 8` assembly shards, **`117 -> 119` total shards**, `112 -> 114` Ph. 2A modules, **`129 -> 131` pure modules**, holding `@sjcad/assembly` `"break": 64` during expansion) *(new shard CI runtimes `Unverified — needs spike`)* | **`60/50/47/65/64/49`** + **`PROACTIVE cam-millturn-cy SPLIT IN TRACK A`** (`A27` §3, Rec. #4) |
| **`Q-04` Parallel Lint (`10` Groups)** | **`632` linted files / `10` groups** (`9.84 s` bench / `9.89 s` warm `< 10.60 s` watch; `domain-horology-asm = 78`) | **`domain-horology-asm` `78 -> 83`** (`+5`: `3` src + `2` tests), total **`632 -> 640`** (`+8`: `+5` assembly + `+3` app test/e2e/handson) *(warm wall time `Unverified — needs spike`)* | **`HOLD 10 LINT GROUPS`** (`0` edits to `scripts/run-lint.mjs`; watch `L146` cap for W33+, `A27` §4) |
| **`OR-14` / `OR-18` / E2E / Layer 2** | `767 / 33` `OR-14` / `85` `EQ-*` (`"1.19.0"`, `29/29`) / `61` E2E / `33` scripts (`143` steps) | **`767 -> 777`** (`+10` `mach-spr-*`, `33` prefixes) / **`85 -> 87`** (`EQ-ASSY-008`, `EQ-ASSY-009`, `"1.20.0"`, `30/30`) / **`61 -> 62`** E2E / **Script `34`** (`143 -> 147`, `4/4 PROVED_FAIL`, `33/33` untouched) | Exact counts locked by `R34` & `H27` |

### 6.2 Key Risks & Mitigations

1. **`P-18` (`488,830 B`) & `P-01` (`379.74 ms`) Headroom Tightness (`HIGH`, Mitigated by `A27` Mandatory Stage 0A):** `v1.19.0` sits `1,170 B` below the `490,000 B` Target and `0.26 ms` below the `380 ms` `P-01` Target. *Mitigation:* All `R34` contracts are 100% Stage-0A-agnostic; Mandatory Stage 0A harvests Wave 30's `4` verified live CAM tables (`W31-R1a` `92 -> 96`: `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER`), activates Option 1 Role-Split (`-45 to -70 ms` `P-01`, `0` edits to `main.ts` in Track C), and compacts `evaluateMechanismsBench` so `evaluateSpringsBench` shares `mkC`/`mkL`/`mkCir`/`mkPoly`/`mkBox` cleanly while all `5` select option lists offload to `shop-catalogs-v1.json`.
2. **Almen–Laszlo vs DIN 2092 Constant Drift (`MEDIUM`):** Mixing DIN 2092 $K_1$ with Almen–Laszlo $(C_1, C_2)$ introduces `-0.70%` force/stress drift. *Mitigation:* Locked §4.2.1 strictly to the algebraically self-consistent Almen–Laszlo (1936) trio $(M_{\text{AL}}, C_1, C_2)$, verified to `<= 9.09e-13 MPa` against rigid-section elasticity and `0.0000%` exact identity at flat.
3. **Explicit `packages/assembly/vitest.stryker.config.ts` Allowlist (`MEDIUM`):** Unlike `@sjcad/leather`, `@sjcad/assembly` uses an explicit `8`-element `include` array (`L11-20`). *Mitigation:* Locked as a mandatory Phase 31A Track B edit (`8 -> 10`) verified by local Stryker (`>= 80%`) before Phase 31A PR merge.
4. **Cross-Wave `OR-14` Count Guard (`w30-cam-highspeed-trochoidal-sld.test.ts:177`) & `machinery-panel.ts:583` Verbatim Guard (`LOW`):** Both exact lines are audited on live `v1.19.0` and locked into Track C's sync checklist (`A27` Rec. #5).
5. **Reference-Default Material Non-Certification (`LOW`):** Cold-drawn wire $S_{ut}(d) = A/d^m$ and unlubricated Belleville friction $\mu_M, \mu_R$ vary by mill lot and surface finish. *Mitigation:* Strict `sourceTag: 'reference-default'` provenance, explicit mill-cert verification note in rendered Markdown sheets (`TODO-OWNER`), and drop-in `'owner-calibrated'` `customMaterial` overrides.

### 6.3 Proposed `ADR 043` (`Wave 31 v1.20.0`) Outline for `@adams`

- **Title:** `ADR 043 — Wave 31 (v1.20.0) Architecture: Mandatory Stage 0A (W31-R1a 92->96 + Option 1 Two-Tier shop-catalogs Role-Split), NO STAGE 0B (+0 B Frozen WASM), Option B (@sjcad/assembly) Helical Compression/Torsion Springs (EQ-ASSY-008) & Almen–Laszlo Belleville Disc Springs (EQ-ASSY-009, Trap S1–S6), @sjcad/cam Q-01 Floor Ratchet (47% -> 49%, 60/50/47/65/64/49) & Proactive cam-millturn-cy Split (116 -> 117 -> 119 Shards, 19 -> 20 Split Files, 129 -> 131 Pure Modules), Q-04 10-Group Hold (632 -> 640), 52 -> 52 Worker RPCs & Zero-Drift MachineryPanel Integration`
- **§1 Context & Multi-Wave Sequencing:** Locks Option B (`@sjcad/assembly`, longest-idle package since W27, honoring `ADR 042` §5.4) for Wave 31 (`v1.20.0`), sequencing **Option A (`@sjcad/leather`) in Wave 32 (`v1.21.0`) -> Option D (`@sjcad/horology`) in Wave 33 (`v1.22.0`)**.
- **§2 Binding `A27` / `H27` Verdicts & `5` Reconciliations:** Locks Mandatory Stage 0A + Option 1 Role-Split (`main <= 650 KB` / `worker <= 1,050 KB`, `P-01 <= 360 ms` Stretch / `<= 380 ms` Target), `NO STAGE 0B` (`4,633,543 B` `+0 B`), `P-18`/`P-01`/`P-11` cap ladder, `Q-01` `60/50/47/65/64/49` + Track A `cam-millturn-cy` `@generateAxialBoltCircleOp` split (`116 -> 117 -> 119`), `Q-04` `10`-group hold, `H27` scope note (`N/A — no Bridgeport DRO sheet emitted`), and `Rec. #1`–`#5` (`BaseS2`/`BaseS3` `fatigue-margin-warn`, zero-branch Gerber `NaN` guards, exact live `v1.19.0` anchors).
- **§3 Staged Execution & Pairwise-Disjoint Ownership (`Track A ∩ Track B = ∅`):**
  - Sequential **Mandatory Stage 0A** (`W31-R1a` harvesting `4` live W30 CAM tables `92 -> 96` + `W31-R2`/`R3`/`R4` + **Option 1 Two-Tier Role-Split**, owning the sole 1-line `main.ts:183` fetch URL update);
  - Phase 31A **Track A** (`@sjcad/cam` `47% -> 49%` `Q-01` floor ratchet + proactive `cam-millturn-cy` split at `@generateAxialBoltCircleOp` [`19 -> 20` split files, `116 -> 117` shards] + `Q-04` `10`-group hold);
  - Phase 31A **Track B** (unbarreled `packages/assembly/src/springs/{helical-springs-fatigue-buckling,belleville-disc-springs,index}.ts` + pure-TS tests + explicit `packages/assembly/vitest.stryker.config.ts:11-20` include `8 -> 10`, `+0 B` App JS);
  - Phase 31B **Track C** (`packages/assembly/src/index.ts:97`, `+2` assembly `Q-01` shards [`117 -> 119` shards, `112 -> 114` Ph. 2A modules, `129 -> 131` pure modules, `20` split files preserved, `"break": 64` held], `52 -> 52` RPCs, **`0` Track C edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, `[hidden]` `mach-springs-controls` preserving `machinery-panel.ts:583` verbatim, relaxing `w30:177` `OR-14` `767 -> 777 / 33`, `OR-18` `85 -> 87` `"1.20.0"`, E2E `61 -> 62` + `hover-help.spec.ts:192-193`, Layer 2 Script `34` `143 -> 147`, `33/33` historical goldens untouched);
  - **Stage Close** (`1.19.0 -> 1.20.0` uniform bump, live `119/119` `Q-01` CI + 3-OS `E-02` + uncontended `bench --check-regression` + Dual `@jay` + `@hamilton` Certification).
- **§4 Deferred Wave 32 Queue:** Option A (`@sjcad/leather`, Owner Rank #1 — Zipper-Channel/Corners `EQ-LEATH-018` & Rolled-Handle/D-Ring Box-X `EQ-LEATH-019`) paired with Wave 32 `@sjcad/assembly` `64% -> 67%/68%` `Q-01` ratchet and `W32-R1a` harvest of Wave 31's `SPRING_WIRE_MATERIAL_CATALOG` & `BELLEVILLE_MATERIAL_CATALOG` (`96 -> 98`).
