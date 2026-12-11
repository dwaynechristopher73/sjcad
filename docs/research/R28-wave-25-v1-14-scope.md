# R28 — Wave 25 (`v1.14.0`) Research Specification: Option B — Horology Mainspring Torque/Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench (`EQ-HORO-010`, `EQ-HORO-011`, `Trap H1`–`H5`), Unconditional `@sjcad/cam 42% -> 46%` `Q-01` Ratchet & `103 -> 105`-Shard Pure-TS Fleet, `52 -> 52` Worker RPCs, Zero-Drift UI (`27/27` Historical Goldens Untouched), `OR-14` (`716 -> 724` / `33`), and `OR-18` Manual Sync (`73 -> 75` `EQ-*`, `"1.14.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-11`
- **Target Release:** **Wave 25 (`v1.14.0`)** — branched cleanly off `origin/main` `c78836e` (annotated tag **`v1.13.0`**, integrated code `8b019a1` + Stage Close commits `ebaa2e3` / `e8c435e` / `e953436` on `chore/wave-24-close`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `horology` precision profile `1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical #3 Horology: `HG-1`–`HG-3`, clean-room ETA 6497-1 envelope yardstick, `OR-14`, `OR-18`)*, [`ADR 007`](../decisions/007-horology-and-assemblies.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 016`](../decisions/016-m6-horology-and-wave-6-architecture.md), [`ADR 017`](../decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18`)*, [`ADR 036`](../decisions/036-wave-24-v1-13-architecture.md) *(Wave 24 `v1.13.0`)*, [`R27`](R27-wave-24-v1-13-scope.md) *(Wave 24 research pattern)*, and [`2026-12-10-8b019a1-summary.json`](../benchmarks/mutation/2026-12-10-8b019a1-summary.json) *(live 2-vCPU CI `103/103` `Q-01` benchmark)*
- **Status:** **READY FOR `@adams` (`ADR 037` + Wave 25 Manifest & Track Briefs) AND `@hamilton` (`A21` `P-18` / Hardware / Metrology Audit)**

---

## 1. Executive Recommendation & Empirical `v1.13.0` Ground-Truth Audit

### 1.1 Verified `v1.13.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w25-plan`)

Every baseline count, symbol, file path, line number, and benchmark metric below was audited directly against `/tmp/sjcad-w25-plan` (`HEAD = c78836e`, tag `v1.13.0`):

| Dimension | Verified `v1.13.0` (`c78836e` / `e953436`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `A-04` report-only, `4` permanent non-software `DECLARED-GAP`s); `25/25` desktop regression PASS vs `v1.12.0` (`771de02`) | `docs/handoffs/CURRENT-STATE.md:5,22` |
| **Bundle Budget (`P-18`)** | App JS **`489,961 B <= 490,000 B` Target** (`10,039 B` reserve vs `500,000 B` hard cap across `3` `.js` assets: `cad.worker` `330,842 B`, `index` `136,246 B`, `occt-wasm` wrapper `22,873 B`; `shop-catalogs-v1.json = 1,208,088 B` raw, `0` rogue keys, `0` dead blocks); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch); `dist/sw.js = 2,717 B` | `docs/handoffs/CURRENT-STATE.md:17`, `scripts/check-bundle-size.mjs:9-10` |
| **Worker Performance (`P-07`, `P-11`, `P-13`)** | `P-07 = 443.089 ms <= 475.0 ms` watch; `P-11 = 0.90 ms` (`face 0.90 ms`, `edge 0.77 ms`); `P-12 = 0.125 GB`; `P-13 = 0` leaks | `docs/handoffs/CURRENT-STATE.md:22` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,263 / 1,263`** Vitest (`213` files); Combined Headless **`90.63%`** lines / `81.35%` branches / `95.99%` funcs (`@sjcad/horology 90.40%`, `@sjcad/cam 94.88%`); `@sjcad/app` Tier-A **`94.90%`** / `86.13%` / `88.60%` | `docs/handoffs/CURRENT-STATE.md:6,19` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`55 / 55`** Playwright E2E specs; **`119 / 119`** Layer 2 hands-on steps across **`27 / 27`** scripts (`01`–`27`, `maxDiff = 0.1596% <= 0.50%`, `26/26` historical golden dirs untouched in Wave 24) | `docs/handoffs/CURRENT-STATE.md:5,16`, `packages/app/handson/scripts/` (`27` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`581`** files / **`9`** disjoint groups (`domain-horology-asm` + `domain-cam` split active) in **`10.55 s`** warm / **`10.76 s`** bench (`< 10.8 s` target) | `scripts/run-lint.mjs:21-72`, `docs/handoffs/CURRENT-STATE.md:18` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run `48700560129` @ `8b019a1`: **`103 / 103`** PASS attempt 1, max shard **`26.37 min <= 38.0 min`**, **`97,017`** mutants, **`0`** `RuntimeError`s, combined **`51.70%`** (`+1.04 pp`), floors **`60 / 50 / 42 / 41 / 61 / 42`** (`@sjcad/cam 48.89%` [`+5.23 pp`], `killed`-only **`47.94%`**, `M/TO = 7.25×` at `42%`; `@sjcad/horology 42.81%`, `killed`-only **`42.74%`**, `2` shards: `horology-pure`, `horology-pmi-link`) | `docs/benchmarks/mutation/2026-12-10-8b019a1-summary.json`, `scripts/run-mutation-summary.mjs:115-165` |
| **Worker RPCs & `OR-14` / `OR-18`** | **`52`** `WorkerRequest` variants (`protocol.ts:1366-1636`), `7` Horology RPCs incl. `EVALUATE_HOROLOGY_FITS` (`L1568`) -> `HOROLOGY_FITS_EVALUATED` (`L1868`); **`716`** `OR-14` entries / **`33`** prefixes (`30` `horo-*` entries); **`73`** `EQ-*` formulas (`EQ-HORO-001`..`EQ-HORO-009`), `"1.13.0"`, **`23 / 23`** `manual:audit` tests (`dist/manual.html = 431,079 B`) | `packages/app/src/worker/protocol.ts`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `packages/app/tests/manual-science-audit.test.ts` |
| **Existing `@sjcad/horology` Symbols (Zero Duplication Check)** | `movement-parts.ts:23` **already exports** `MainspringBarrelParams`, `MainspringBarrelBuildResult`, `buildMainspringBarrel` (3D B-Rep drum); `escapements.ts:463` **already exports** pure-TS `analyzeSwissLeverEscapement()`; `gear-train-kinematics.ts:473` exports `simulateGearTrainKinematics()`; `external-movement-catalog-data.ts:61` defines `HG3_ENVELOPE_SPECS_DATA` (`SJ-HG3-16.5L`, `Ø36.60 × 4.50 mm`, `17J`, **`18,000 vph`**, `7` turns, **`46.67 h`** reserve; `80/12 -> 64/8 -> 75/10 -> 80/8`, `600:1`, `eta_stage = 0.92`, `eta_train = 0.92^4 = 0.7164`) | `packages/horology/src/horology-parts/movement-parts.ts:23-47`, `packages/horology/src/kinematics/escapements.ts:463-522`, `packages/horology/src/kinematics/hg3-movement.ts:375-429,559-565`, `packages/horology/src/kinematics/external-movement-catalog-data.ts:61-74` |

### 1.2 Executive Recommendation (One Clear Wave 25 Architecture)

**Adopt Option B — Horology Mainspring Torque/Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench (`v1.14.0`)** as Wave 25's sole flagship vertical, paired with an **unconditional multi-step `@sjcad/cam` `Q-01` upward floor ratchet (`42% -> 46%`, locking `60 / 50 / 42 / 41 / 61 / 46`)** and **`103 -> 105`-shard pure-TS mutation fleet expansion** (`horology-mainspring-barrel`, `horology-chronometry-escapement`):

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3`):** 100% pure IEEE-754 TypeScript in two cleanly separated modules under `packages/horology/src/chronometry/`:
   - `packages/horology/src/chronometry/mainspring-barrel.ts` (`EQ-HORO-010`) — Classic `1/3` barrel-arbor geometry, `50%` optimal annular area occupancy, `3`-alloy material catalog (`Nivaflex 45/5`, `Carbon Steel C1095/C100S`, `Elgiloy Co-Cr-Ni`, all tagged `sourceTag: 'reference-default'`), neutral-axis bending stress & fatigue safety factor (`R_min = d_a/2 + e/2`, optional S-spring pre-curvature `R_0`), slipping-bridle vs fixed-bridle torque curve `M(n)` (`N·mm`, `1 N·mm === 1 mJ`), going-train power efficiency & power reserve `T_reserve` (hours) with dual-validated presets (`HG-3` `18,000 vph` `46.67 h` `17J` matching `HG3_ENVELOPE_SPECS_DATA` + modern `4 Hz` `28,800 vph` `>= 42 h` wristwatch caliber + `HG-3 28,800 vph` high-beat validation + `21,600 vph` & `36,000 vph`).
   - `packages/horology/src/chronometry/balance-escapement-chronometry.ts` (`EQ-HORO-011`) — Balance-hairspring harmonic oscillator (`I` in `g·mm² <-> kg·m²` [`1e-9`], `k = E b h³ / (12 L)` [`N·mm/rad -> N·m/rad`, `1e-3`], `omega_0`, `f`, `VPH = 7200 f`, `T = 1/f`), Phillips overcoil vs flat-hairspring Grossmann isochronism model, exact IEEE-754 Bessel-function vertical poise-error rate deviation `Delta R_poise(theta_0)` (`J_1(theta_0)/theta_0` with exact `219.5406°` [`3.831706 rad`] null crossing!), timegrapher beat error (`ms`) & balance-roller lift angle (`48°–54°`) diagnostic directly composing existing `analyzeSwissLeverEscapement()` (`0` geometry duplication!), ISO 3159 / COSC 6-position (`DU/DD/CU/CD/CL/CR`) + thermal (`8°C / 23°C / 38°C`) engineering pre-screening audit, and `K-08 3×` byte-identical Markdown/JSON timing-sheet output.
   - `packages/horology/src/chronometry/index.ts` subfolder barrel — Mirrors Wave 24's `packages/cam/src/workholding/index.ts` isolation pattern so Phase 25A Track B has **`+0 B` App JS delta** until Phase 25B Track C wires `packages/horology/src/index.ts`.
2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, `0.0000%` Drift on `27/27` Historical Goldens:**
   - Extend existing `HorologyFitsRequestParams` (`protocol.ts:933`) and `HorologyFitsPayload` (`protocol.ts:946`) on existing `EVALUATE_HOROLOGY_FITS` (`L1568`) -> `HOROLOGY_FITS_EVALUATED` (`L1868`) with optional `chronometry?: HorologyChronometryRequestParams` and `chronometry?: HorologyChronometryPayload`. Because `main.ts:2689` ALREADY pipes `onEvaluateFits(params) -> workerClient.evaluateHorologyFits(params) -> horologyState.fitsResult -> horologyPanel.render(st)`, **`main.ts`, `cad-client.ts`, and `viewport/**` require `0` lines edited!**
   - Mount contextual `[hidden]` `data-testid="horo-chronometry-controls"` inside `HorologyPanel` Tab 1 (`gearsPane`), revealed **only** when `horo-part-kind === 'chronometry-bench'` (added to `shop-catalogs-v1.json` `+0 B` prod JS). Default `'watch-wheel'` renders **100% identically (`0.0000%` pixel diff)** across `11-w7-horology-workbench`, `15-w12-realism-and-leather-knowledge`, and all `27/27` historical golden directories!
3. **Unconditional `@sjcad/cam 42% -> 46%` `Q-01` Ratchet (`+4 pp`!) & `103 -> 105` Pure-TS Shards:**
   - Live CI run `48700560129` proved `@sjcad/cam = 48.89%` (`killed`-only **`47.94%`**, `TO = 0.951%`). Ratcheting `@sjcad/cam 42% -> 46%` preserves **`+2.89 pp` total margin (`+1.94 pp` pure `killed`-only cushion, `M/TO = 3.04×`)** — strictly variance-safe while locking in `+4 pp` of permanent mutation-floor gain (`60 / 50 / 42 / 41 / 61 / 46`).
   - Consistent with Wave 23/24 governance, hold `@sjcad/horology` at `41%` during Wave 25 while adding `2` high-kill-rate pure-TS shards (`horology-mainspring-barrel`, `horology-chronometry-escapement`, `103 -> 105` shards, `0` `@anchor` splits), unlocking a multi-step upward `@sjcad/horology` floor ratchet in Wave 26 once live CI certifies the new shards!
4. **Stage-0A-Agnostic `P-18` Discipline:** Current `P-18 = 489,961 B` sits `39 B` below the `490,000 B` Target (`10,039 B` below `500,000 B`). Adding Wave 25's pure-TS chronometry engines + worker/UI wiring will add `~3.2–5.2 KB` Brotli. Partner with `@hamilton` (`A21`) to size sequential **Stage 0A `P-18` reclamation** (if required to hold `<= 490,000 B` Target); every API, file boundary, and catalog table in this spec is **Stage-0A-agnostic** and offloads all UI select lists to `shop-catalogs-v1.json` (`+0 B` prod JS).

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 25 Flagship Vertical Evaluation Matrix

| Criterion | **Option B: Horology Mainspring, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Bench** *(RECOMMENDED)* | Option D: Assembly Dynamic Motion / Mechanism Kinematics Workbench | Option E: Multi-Axis / 5-Axis Adaptive Roughing CAM |
| :--- | :--- | :--- | :--- |
| **`NORTH-STAR.md` Vertical Balance** | **Highest** — Leather shipped W23, Machinery/CAM shipped W24; Horology is Vertical #3 and last received a flagship slice in W22 (MBD PMI). Completes the mechanical-watch design loop from static gear geometry to working power-reserve & chronometric regulation. | Medium — Machinery/CAM already received W18, W19, W20, W21, W22, W24. | Low — CAM just shipped W24 Option C. |
| **WASM / Kernel Impact (`P-07`, `P-18`, `E-02`)** | **`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`** (`100%` pure-TS analytical physics + composes pure `analyzeSwissLeverEscapement()`). Zero `E-02` risk. | Low (`+0 B` WASM), moderate Worker/viewport animation complexity (`main.ts`/`viewport` churn). | Medium-High (`P-18` heavy, potential `P-07` / `Q-01` timeout risk). |
| **`Q-01` Strategic Yield** | **Very High** — `@sjcad/horology` currently has only **`2` shards (`1,743` mutants, `42.81%`)** — the smallest pure-TS mutation surface in SJ Cad! Adding `2` high-kill-rate pure-TS chronometry shards (`>= 75–85%` local kill rate) will dramatically lift `@sjcad/horology` for a multi-step Wave 26 floor ratchet. | Medium — `@sjcad/assembly` is already at `62.53%` (`61%` floor). | Medium — `@sjcad/cam` already jumped to `48.89%` in W24. |
| **Worker RPC & Zero-Drift UI Cleanliness** | **`52 -> 52` RPCs**, **`0` edits to `main.ts` or `viewport/**`**, **`0` extra WebGL draw calls**, **`0.0000%` drift on `27/27` goldens**. | Requires viewport animation loop edits in `main.ts`/`viewport/**`. | High UI/viewport toolpath overlay churn. |
| **License / IP Hygiene** | **100% Clean** — textbook classical horology mechanics (Euler-Bernoulli beam, Bessel `J_1`, Grossmann, Reymondin/Daniels) + explicit `sourceTag: 'reference-default'` on all alloy catalogs & ISO 3159 engineering screening bounds; zero licensed NIHS/ISO/COSC tables committed. | Clean. | Clean. |
| **Verdict** | **SELECTED (Wave 25 `v1.14.0` Flagship)** | Deferred to future wave | Deferred to future wave |

### 2.2 Contextual UI Mounting & Zero-Golden-Drift Matrix (`27 / 27` Historical Goldens Locked)

Audited directly against `packages/app/src/ui/horology-panel.ts`, `packages/app/src/main.ts:2650-2707`, `packages/app/handson/scripts/11-w7-horology-workbench.handson.ts`, `packages/app/handson/scripts/15-w12-realism-and-leather-knowledge.handson.ts:63`, and `packages/app/e2e/hover-help.spec.ts:190-200`:

| Mounting Option | `main.ts` Edits | `11-w7-horology-workbench` (`11-01..11-03`) Pixel Diff | `15-w12` Pixel Diff | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **U1: Add 4th tab `'chronometry'` to `#tabStrip`** | Required (`HorologyTab` state) | **FAIL** — Tab strip button widths/wrapping shift on ALL 3 steps `11-01`, `11-02`, `11-03`. | **FAIL** — Tab strip shifts on `15-03`. | **REJECTED** |
| **U2: Append visible `<section>` or `<details>` inside `jewelsPane` (Tab 2)** | `0` | **FAIL** — Step `11-02` screenshots `horo-jewels-pane`; added section changes drawer height & pixels. | `0.0000%` | **REJECTED** |
| **U3: Add `'chronometry-bench'` option to `horo-part-kind` (`shop-catalogs-v1.json`) + contextual `[hidden]` `horo-chronometry-controls` in `gearsPane` calling existing `callbacks.onEvaluateFits(...)`** *(Wave 24 Option C Pattern)* | **`0` lines!** (`main.ts:2689` already routes `onEvaluateFits -> workerClient.evaluateHorologyFits -> fitsResult -> horologyPanel.render`) | **`0.0000%`** — Closed `<select>` displays default `'watch-wheel'`; `horo-chronometry-controls.hidden === true`; zero pixels changed across `11-01`, `11-02`, `11-03`! | **`0.0000%`** — `15-w12:63` selects `'watch-complete'` (`!== 'chronometry-bench'`), so `horo-chronometry-controls.hidden === true`! | **SELECTED** |

### 2.3 `Q-04` ESLint Group Evaluation (`scripts/run-lint.mjs`, `581 -> ~588` Files)

| Option | Current `domain-horology-asm` Load | Wave 25 File Delta | Projected Warm `Q-04` Time | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **Keep `9` Disjoint Groups (`scripts/run-lint.mjs` unchanged)** | Smallest domain group (`packages/horology` + `packages/assembly` combined is well below `kernel-tests` and `app-e2e-handson-perf`) | `+5` TS files in `packages/horology` (`3` src + `2` tests) + `+3` TS files in `packages/app` (`1` unit, `1` e2e, `1` handson) -> `589` files | `~10.55–10.75 s` (`< 10.8 s` target / `< 11.8 s` hard) | **DEFAULT (Hold `9` groups unless `@hamilton` `A21` measures `> 10.75 s` critical-path saturation on `app-e2e-handson-perf`)** |
| Split `9 -> 10` (`domain-horology` + `domain-assembly` or `app-e2e` + `app-handson-perf`) | — | Adds `+1` child Node ESLint process (`+~175 MB` CI PSS) | Marginal unless `app-e2e-handson-perf` is the bottleneck | **Deferred unless `A21` flags bottleneck** |

---

## 3. Exact Headless `@sjcad/horology` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/horology` | `packages/horology/src/chronometry/mainspring-barrel.ts` | `[NEW]` *(Ph. 25A Track B)* | Pure-TS mainspring barrel `1/3` rule, `50%` annular area occupancy, `3`-alloy `reference-default` catalog (`Nivaflex 45/5`, `C1095/C100S`, `Elgiloy`), `R_min = d_a/2 + e/2` bending stress + pre-curvature `R_0` & fatigue `SF`, fixed vs slipping bridle `M(n)` torque curve (`N·mm === mJ`), going-train power efficiency & power reserve (`HG-3` `18,000 vph` `46.67 h` + `28,800 vph` `>= 42 h` + `21,600` / `36,000 vph`), `EQ-HORO-010`, `Trap H1`. Zero collision with `movement-parts.ts:MainspringBarrelParams`. |
| `@sjcad/horology` | `packages/horology/src/chronometry/balance-escapement-chronometry.ts` | `[NEW]` *(Ph. 25A Track B)* | Pure-TS balance-hairspring harmonic oscillator (`g·mm² <-> kg·m²` `1e-9`, `k = E b h³/(12 L)` `1e-3`, `VPH = 7200 f`), Phillips vs flat Grossmann isochronism, exact IEEE-754 `besselJ1()` poise-error vertical rate curve (`219.5406°` null crossing), timegrapher beat-error (`ms`) & balance-roller lift angle (`48°–54°`) composing `analyzeSwissLeverEscapement()` (`escapements.ts:463`), ISO 3159 / COSC 6-position + thermal (`8/23/38°C`) audit, `K-08 3×` deterministic Markdown/JSON timing-sheet renderer, `EQ-HORO-011`, `Trap H2`–`Trap H5`. |
| `@sjcad/horology` | `packages/horology/src/chronometry/index.ts` | `[NEW]` *(Ph. 25A Track B)* | Subfolder barrel re-exporting `mainspring-barrel.ts` and `balance-escapement-chronometry.ts` (isolated from `packages/horology/src/index.ts` during Track B so Track B stays `+0 B` App JS!). |
| `@sjcad/horology` | `packages/horology/tests/mainspring-barrel.test.ts` | `[NEW]` *(Ph. 25A Track B)* | Pure-TS Node test suite (`0` OCCT imports!) covering `EQ-HORO-010`, `Trap H1`, all 3 alloys, fixed vs slipping bridle, `HG-3` `18,000 vph` (`46.67 h`) + `28,800 vph` (`>= 42 h`) validation, boundary rejections, `K-08 3×` (`>= 92%` V8, `>= 75%` Stryker). |
| `@sjcad/horology` | `packages/horology/tests/balance-escapement-chronometry.test.ts` | `[NEW]` *(Ph. 25A Track B)* | Pure-TS Node test suite (`0` OCCT imports!) covering `EQ-HORO-011`, `Trap H2`–`Trap H5`, `besselJ1` exact `219.5406°` null & sign flip, Swiss lever draw/lift ratio composition, ISO 3159 / COSC 6-pos + thermal PASS/FAIL flips, `K-08 3×` timing-sheet determinism (`>= 92%` V8, `>= 75%` Stryker). |
| `@sjcad/horology` | `packages/horology/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 25A Track B)* | Add `'tests/mainspring-barrel.test.ts'` and `'tests/balance-escapement-chronometry.test.ts'` to pure-TS Stryker include list (`5 -> 7` test files, exclusive to Track B!). |
| `@sjcad/cam` & `Q-01` | `packages/cam/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 25A Track A)* | Unconditional `@sjcad/cam 42% -> 46%` upward `Q-01` floor ratchet (`60 / 50 / 42 / 41 / 61 / 46`) + CLI `45% < 46%` fail negative control in `w11-group-q-tools.test.ts:524,1402-1415`. |
| `@sjcad/horology` & `Q-01` | `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 25B Track C)* | Wire `export * from './chronometry/index.js'` (`0` `TS2308` collisions); add `2` new pure-TS shards `horology-mainspring-barrel` and `horology-chronometry-escapement` (`103 -> 105` shards, `108 -> 110` globs / `117 -> 119` pure modules, `0` `@anchor` splits). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 25B Track C)* | Add optional `chronometry?: HorologyChronometryRequestParams` on `HorologyFitsRequestParams` (`L933`) and optional `chronometry?: HorologyChronometryPayload` on `HorologyFitsPayload` (`L946`); handle in `handleEvaluateHorologyFits` (`cad.worker.ts:4797`) (`52 -> 52` unchanged RPCs, `0` edits to `cad-client.ts`/`main.ts`/`viewport/**`, `0` extra WebGL draw calls, Single-Side Worker Guard clean!). |
| `@sjcad/app` | `packages/app/src/ui/horology-panel.ts` | `[EDIT]` *(Ph. 25B Track C)* | Support `horo-part-kind === 'chronometry-bench'` revealing contextual `[hidden]` `horo-chronometry-controls` inside `gearsPane`; export pure `validateHorologyChronometryInput()` & `formatChronometrySummary()`; bind `mm`/`µm`/`in` units in `#applyDisplayUnit` (`L515-541`); dispatch through existing `callbacks.onEvaluateFits(...)` (`0` `main.ts` edits, `0.0000%` drift on `01`–`27`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 25B Track C)* | Add `'chronometry-bench'` to `uiSelectOptions['horo-part-kind']` + add `uiSelectOptions['horo-chrono-preset']`, `['horo-chrono-alloy']`, `['horo-chrono-hairspring']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys); add `8` static `OR-14` entries (`716 -> 724`, `33` prefixes unchanged, `0` orphans, `0` `M*` jargon). |
| `@sjcad/app` & Docs | `packages/app/tests/{w24-workholding-and-probing,w25-horology-chronometry,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w25-horology-chronometry}.spec.ts`, `packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts`, `docs/handson/scripts/28-w25-horology-chronometry.md`, `docs/manual/{README,05-*,formula-registry.json}` | `[NEW]`/`[EDIT]` *(Ph. 25B Track C)* | Relax legacy `w24-workholding-and-probing.test.ts:172` (`toBeGreaterThanOrEqual(716)`); new `w25-horology-chronometry.test.ts` locking `724/33` & `52 -> 52`; `OR-18` `73 -> 75` (`EQ-HORO-010`/`EQ-HORO-011`, `"1.14.0"`, `24/24` audit); Playwright E2E (`55 -> 56`); Layer 2 Script `28` (`119 -> 123`, `4/4 PROVED_FAIL`, `0` hooks, **`27/27` historical golden dirs `01`–`27` untouched!**). |

### 3.2 Exact Pure-TS Mainspring Barrel Contracts (`packages/horology/src/chronometry/mainspring-barrel.ts`, `EQ-HORO-010`, Canonical IEEE-754 `mm`)

Zero symbol collisions with `packages/horology/src/horology-parts/movement-parts.ts` (`MainspringBarrelParams`, `MainspringBarrelBuildResult`, `buildMainspringBarrel`), `iso-286.ts` (`HorologyMathError`), or `gear-train-kinematics.ts` (`GearTrainKinematicsSpec`, `GearTrainKinematicReport`):

```ts
import type {
  GearTrainKinematicReport,
  GearTrainKinematicsSpec,
} from '../kinematics/gear-train-kinematics.js';

export type ChronometryErrorCode =
  | 'INVALID_BARREL_PARAMS'
  | 'INVALID_MAINSPRING_PARAMS'
  | 'INVALID_GOING_TRAIN_PARAMS'
  | 'INVALID_BALANCE_PARAMS'
  | 'INVALID_HAIRSPRING_PARAMS'
  | 'INVALID_CHRONOMETRY_PARAMS'
  | 'INVALID_ESCAPEMENT_PARAMS';

/** Dedicated pure-TS domain error for Wave 25 chronometry (keeps iso-286.ts untouched). */
export class HorologyChronometryError extends RangeError {
  readonly code: ChronometryErrorCode;

  constructor(code: ChronometryErrorCode, message: string) {
    super(message);
    this.name = 'HorologyChronometryError';
    this.code = code;
  }
}

export type ChronometrySourceTag = 'reference-default' | 'owner-measured';

export type MainspringAlloyId = 'nivaflex-45-5' | 'carbon-c1095' | 'elgiloy';

export type MainspringBridleKind = 'fixed-bridle' | 'slipping-bridle';

export type CaliberChronometryPresetId =
  | 'hg3-18k'
  | 'wrist-28k8'
  | 'hg3-28k8-highbeat'
  | 'pocket-21k6'
  | 'hi-beat-36k';

export interface MainspringAlloySpec {
  readonly id: MainspringAlloyId;
  readonly label: string;
  readonly compositionNote: string;
  /** Young's modulus E in MPa (N/mm^2). */
  readonly elasticModulusMpa: number;
  /** 0.2% offset yield / elastic limit stress sigma_y in MPa (N/mm^2). */
  readonly yieldStrengthMpa: number;
  /** Alloy density in g/cm^3 (mg/mm^3). */
  readonly densityGPerCm3: number;
  /** Minimum recommended arbor-diameter-to-blade-thickness ratio (d_a / e). */
  readonly minRecommendedArborToBladeRatio: number;
  /** Inter-coil barrel hysteresis efficiency factor (dimensionless, 0 < eta <= 1). */
  readonly barrelCoilEfficiency: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

/**
 * Exact physical conversion constants (`Trap H1`):
 * - 1 N*mm === 1e-3 N*m === 1e-3 J === 1 mJ (exact SI identity!)
 * - 1 gf*mm === 9.80665e-3 N*mm (standard gravity g_0 = 9.80665 m/s^2)
 */
export const STANDARD_GRAVITY_M_PER_S2 = 9.80665;
export const NMM_PER_GFMM = STANDARD_GRAVITY_M_PER_S2 * 1e-3;
export const GFMM_PER_NMM = 1 / NMM_PER_GFMM;
export const MJ_PER_NMM = 1.0;

export const MAINSPRING_ALLOY_CATALOG: Readonly<Record<MainspringAlloyId, MainspringAlloySpec>> =
  Object.freeze({
    'nivaflex-45-5': Object.freeze({
      id: 'nivaflex-45-5',
      label: 'Nivaflex 45/5 (Co-Ni-Cr-Mo-Ti-Be)',
      compositionNote: 'Non-magnetic precipitation-hardened Co-Ni-Cr superalloy (modern Swiss standard).',
      elasticModulusMpa: 215_000,
      yieldStrengthMpa: 2_300,
      densityGPerCm3: 8.5,
      minRecommendedArborToBladeRatio: 20,
      barrelCoilEfficiency: 0.86,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default engineering properties; verify against spring-lot datasheet.',
    }),
    'carbon-c1095': Object.freeze({
      id: 'carbon-c1095',
      label: 'Carbon Steel C1095 / C100S (Blue-Tempered)',
      compositionNote: 'Classical quenched & tempered high-carbon watch spring steel.',
      elasticModulusMpa: 205_000,
      yieldStrengthMpa: 1_850,
      densityGPerCm3: 7.85,
      minRecommendedArborToBladeRatio: 24,
      barrelCoilEfficiency: 0.82,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default engineering properties; susceptible to permanent set & fatigue.',
    }),
    elgiloy: Object.freeze({
      id: 'elgiloy',
      label: 'Elgiloy (Co-Cr-Ni-Mo AMS 5833)',
      compositionNote: 'Corrosion-resistant, non-magnetic cobalt-chromium-nickel spring alloy.',
      elasticModulusMpa: 207_000,
      yieldStrengthMpa: 2_200,
      densityGPerCm3: 8.3,
      minRecommendedArborToBladeRatio: 20,
      barrelCoilEfficiency: 0.85,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default engineering properties; verify against spring-lot datasheet.',
    }),
  });

export interface GoingTrainPowerInput {
  /** Barrel-wheel-to-center-pinion ratio (Z_barrel / Z_center_pinion), e.g., 80/12 = 6.6667. */
  readonly barrelToCenterRatio: number;
  /** Per-stage mesh efficiencies (default HG-3: [0.92, 0.92, 0.92, 0.92] -> 0.7164). */
  readonly stageEfficiencies?: readonly number[] | undefined;
  /** Optional direct composition with existing `GearTrainKinematicsSpec` or `GearTrainKinematicReport`. */
  readonly gearTrainSpec?: GearTrainKinematicsSpec | undefined;
  readonly gearTrainReport?: GearTrainKinematicReport | undefined;
  /** Escapement average mechanical power demand in microwatts (uW), typically 1.5–4.5 uW. */
  readonly escapementPowerDemandUw: number;
  /** Minimum barrel torque required to sustain healthy >= 220 deg balance amplitude (N*mm). */
  readonly minUsableBarrelTorqueNmm?: number | undefined;
}

export interface MainspringBarrelChronometryInput {
  /** Internal barrel drum diameter D_b (mm), e.g., 15.0 mm (HG-3 16.5L) or 10.2 mm (4 Hz wrist). */
  readonly barrelInternalDiameterMm: number;
  /** Internal barrel axial height H_b (mm), must exceed bladeHeightMm + 0.05 mm endshake. */
  readonly barrelInternalHeightMm: number;
  /** Barrel arbor diameter d_a (mm); defaults to classic 1/3 rule D_b / 3. */
  readonly arborDiameterMm?: number | undefined;
  /** Mainspring blade radial thickness e (mm), e.g., 0.115 mm (wrist) or 0.155 mm (16.5L). */
  readonly bladeThicknessMm: number;
  /** Mainspring blade axial height h (mm), e.g., 1.40 mm (wrist) or 1.70 mm (16.5L). */
  readonly bladeHeightMm: number;
  /** Target annular area occupancy fraction phi in [0.30, 0.65], optimal default 0.50 (50%). */
  readonly annularOccupancyFraction?: number | undefined;
  /** Optional explicit active length L (mm); overrides occupancy fraction when supplied. */
  readonly activeLengthMm?: number | undefined;
  readonly alloyId: MainspringAlloyId;
  readonly bridleKind: MainspringBridleKind;
  /**
   * Optional heat-set / S-spring pre-curvature radius R_0 (mm) for inner coils.
   * When omitted or Infinity, evaluates pure flat-strip Euler-Bernoulli stress
   * sigma_max = E * e / (2 * R_min). When finite (> R_min), evaluates curvature-change
   * working stress sigma_work = (E * e / 2) * (1 / R_min - 1 / R_0).
   */
  readonly preCurvatureRadiusMm?: number | undefined;
  /** Slipping-bridle slip ratio alpha_slip in (0.70, 0.98], default 0.90 when slipping-bridle. */
  readonly slippingBridleRatio?: number | undefined;
  /** Number of curve sample points across [0, N_usable], integer in [5, 101], default 25. */
  readonly curveSamples?: number | undefined;
  readonly goingTrain: GoingTrainPowerInput;
}

export interface MainspringTorqueSample {
  readonly sampleIndex: number;
  /** Turns unwound from full wind (0 = full wind, N_usable = fully run down) & turns wound. */
  readonly turnsWound: number;
  readonly windFraction: number;
  /** Delivered barrel torque M(n) in N*mm and classical horological gf*mm. */
  readonly torqueNmm: number;
  readonly torqueGfmm: number;
  /** Cumulative usable energy remaining from this wind state down to 0 wind (mJ === N*mm*rad). */
  readonly remainingEnergyMj: number;
  /** True if torque >= minUsableBarrelTorqueNmm (isochronous running zone). */
  readonly inIsochronousZone: boolean;
}

export interface MainspringBarrelAnalysis {
  readonly alloy: MainspringAlloySpec;
  readonly bridleKind: MainspringBridleKind;
  readonly barrelInternalDiameterMm: number;
  readonly barrelInternalHeightMm: number;
  readonly arborDiameterMm: number;
  /** Actual d_a / D_b ratio (classic optimal = 1/3 = 0.3333). */
  readonly arborToBarrelRatio: number;
  readonly deviatesFromOneThirdRule: boolean;
  readonly bladeThicknessMm: number;
  readonly bladeHeightMm: number;
  readonly axialClearanceMm: number;
  readonly arborToBladeRatio: number;
  readonly freeAnnularAreaMm2: number;
  readonly occupiedSpringAreaMm2: number;
  readonly annularOccupancyFraction: number;
  readonly activeLengthMm: number;
  /** Exact area-conserving coil counts (N_unwound against wall, N_wound on arbor). */
  readonly unwoundCoilCount: number;
  readonly woundCoilCount: number;
  readonly theoreticalUsableTurns: number;
  /** Effective usable turns after hook/bridle dead-end allowance. */
  readonly usableTurns: number;
  /** Neutral-axis tightest winding radius R_min = d_a / 2 + e / 2 (Trap H1). */
  readonly minNeutralAxisRadiusMm: number;
  /** Pure flat-strip bending stress sigma_flat = E * e / (2 * R_min) (MPa). */
  readonly flatStripBendingStressMpa: number;
  /** Working bending stress accounting for optional pre-curvature R_0 (MPa). */
  readonly workingBendingStressMpa: number;
  /** Fatigue / elastic safety factor SF = sigma_y / workingBendingStressMpa. */
  readonly fatigueSafetyFactor: number;
  /** Elastic-limit bending moment cap M_el = sigma_y * h * e^2 / 6 (N*mm). */
  readonly elasticLimitMomentNmm: number;
  readonly torqueMaxNmm: number;
  /** Mean plateau torque across 20%–80% wind (N*mm). */
  readonly torquePlateauNmm: number;
  readonly torqueMinNmm: number;
  /** Torque drop ratio (M_max - M_min) / M_max (dimensionless) and plateau flatness M_80 / M_20. */
  readonly torqueDropRatio: number;
  readonly plateauRatio80To20: number;
  /** Slipping-bridle slip threshold (N*mm), null for fixed-bridle. */
  readonly slipTorqueThresholdNmm: number | null;
  /** Total usable mechanical energy delivered over usableTurns (mJ; 1 mJ === 1 N*mm*rad). */
  readonly usableEnergyMj: number;
  /** Product of going-train stage efficiencies eta_train = prod(eta_i). */
  readonly goingTrainEfficiency: number;
  readonly barrelToCenterRatio: number;
  readonly escapementPowerDemandUw: number;
  /** Kinematic turn-limited reserve T_kin = usableTurns * barrelToCenterRatio (hours). */
  readonly kinematicPowerReserveHours: number;
  /** Energy-limited reserve T_energy = (E_usable * eta_train) / (P_esc * 3600) (hours). */
  readonly energyPowerReserveHours: number;
  /** Effective power reserve = min(T_kin, T_energy) (hours) + binding limiter tag. */
  readonly effectivePowerReserveHours: number;
  readonly reserveLimiter: 'kinematic-turns' | 'energy-budget';
  readonly curve: readonly MainspringTorqueSample[];
  readonly warnings: readonly string[];
  readonly passed: boolean;
}

export function computeGoingTrainPowerSummary(input: GoingTrainPowerInput): {
  readonly barrelToCenterRatio: number;
  readonly goingTrainEfficiency: number;
  readonly stageCount: number;
};

export function analyzeMainspringBarrel(
  input: MainspringBarrelChronometryInput,
): MainspringBarrelAnalysis;
```

**Important Empirical Reconciliation on `HG-3` & `28,800 vph` Calibers:**
- In `packages/horology/src/kinematics/external-movement-catalog-data.ts:61-74` and `OWNER-INPUTS.md` §5.3, SJ Cad's canonical `HG-3` (`SJ-HG3-16.5L`, ETA 6497-1 envelope yardstick) is **`17J`, `18,000 vph` (`2.5 Hz`), `80/12` barrel-to-center (`6.6667:1`), `46.67 h` at `7.0` usable turns** (`>= 46 h` target!).
- Modern wristwatch calibers (ETA 2824-2 / Sellita SW200 class) run at **`28,800 vph` (`4.0 Hz`), `>= 42 h` power reserve** (`D_b = 10.2 mm, d_a = 3.4 mm, e = 0.115 mm, h = 1.40 mm`, `75/12 = 6.25:1` barrel-to-center, `N_usable ≈ 6.98` ideal / `6.63` fixed-bridle -> `~41.4 h`, or `D_b = 10.6 mm, e = 0.112 mm` -> `~44.2 h >= 42 h`!).
- Therefore `CALIBER_CHRONOMETRY_PRESETS` explicitly ships BOTH:
  1. **`'hg3-18k'`** — Canonical `HG-3` (`SJ-HG3-16.5L`, `17J`, `18,000 vph`, `80/12`, `D_b = 15.0 mm`, `d_a = 5.0 mm`, `e = 0.155 mm`, `h = 1.70 mm`, `eta_train = 0.92^4 = 0.7164`, target **`>= 46 h`** -> `~47.6 h` PASS!)
  2. **`'wrist-28k8'`** — Modern `4 Hz` Wristwatch (`28,800 vph`, `D_b = 10.6 mm`, `d_a = 3.53 mm`, `e = 0.112 mm`, `h = 1.40 mm`, `75/12`, target **`>= 42 h`** -> `~44.2 h` PASS!)
  3. **`'hg3-28k8-highbeat'`** — `HG-3` `17J` High-Beat Variant (`28,800 vph`, `4 Hz`, `16.5L` barrel `D_b = 15.0 mm`, `80/12`, target **`>= 42 h`** -> `~47.6 h` PASS!)
  4. **`'pocket-21k6'`** (`3 Hz`, `21,600 vph`) and **`'hi-beat-36k'`** (`5 Hz`, `36,000 vph`).

### 3.3 Exact Pure-TS Balance-Hairspring, Poise, Timegrapher & COSC Contracts (`packages/horology/src/chronometry/balance-escapement-chronometry.ts`, `EQ-HORO-011`)

Composes `analyzeSwissLeverEscapement` directly from `../kinematics/escapements.js` (`L463`) — **zero duplication** of Swiss lever draw/lock/drop/impulse geometry, and Rollup cleanly tree-shakes all 3D B-Rep builders in `escapements.ts` because `packages/horology/package.json:6` locks `"sideEffects": false`:

```ts
import {
  analyzeSwissLeverEscapement,
  type SwissLeverEscapementAnalysis,
  type SwissLeverEscapementParams,
} from '../kinematics/escapements.js';
import {
  analyzeMainspringBarrel,
  type CaliberChronometryPresetId,
  type MainspringBarrelAnalysis,
  type MainspringBarrelChronometryInput,
} from './mainspring-barrel.js';

export type HairspringAlloyId = 'nivarox-1' | 'elinvar' | 'silicon-sio2';
export type HairspringCurveKind = 'phillips-overcoil' | 'flat-hairspring';
export type CoscPositionId = 'DU' | 'DD' | 'CU' | 'CD' | 'CL' | 'CR';

export interface HairspringAlloySpec {
  readonly id: HairspringAlloyId;
  readonly label: string;
  /** Young's modulus E in MPa (N/mm^2). */
  readonly elasticModulusMpa: number;
  /** Thermoelastic rate drift coefficient in s/(day*degC) (reference-default). */
  readonly thermalRateCoeffSPerDayPerC: number;
  readonly isNonMagnetic: boolean;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

export const HAIRSPRING_ALLOY_CATALOG: Readonly<Record<HairspringAlloyId, HairspringAlloySpec>> =
  Object.freeze({
    'nivarox-1': Object.freeze({
      id: 'nivarox-1',
      label: 'Nivarox-1 (Fe-Ni-Cr-Ti-Be)',
      elasticModulusMpa: 190_000,
      thermalRateCoeffSPerDayPerC: -0.18,
      isNonMagnetic: true,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default chronometer-grade hairspring alloy.',
    }),
    elinvar: Object.freeze({
      id: 'elinvar',
      label: 'Elinvar (Fe-Ni-Cr Classical)',
      elasticModulusMpa: 185_000,
      thermalRateCoeffSPerDayPerC: -0.35,
      isNonMagnetic: false,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default classical Guillaume thermoelastic alloy.',
    }),
    'silicon-sio2': Object.freeze({
      id: 'silicon-sio2',
      label: 'Temperature-Compensated Silicon (Si/SiO2)',
      elasticModulusMpa: 165_000,
      thermalRateCoeffSPerDayPerC: -0.05,
      isNonMagnetic: true,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default DRIE single-crystal Si + SiO2 thermal oxide layer.',
    }),
  });

export interface BalanceHairspringInput {
  /** Balance wheel moment of inertia I in g*mm^2 (UI/horology canonical; SI = I * 1e-9 kg*m^2). */
  readonly balanceInertiaGmm2: number;
  /** Balance wheel mass m in grams (g), e.g., 0.08 g (wrist) or 0.35 g (16.5L). */
  readonly balanceMassG: number;
  /** Hairspring alloy preset ID. */
  readonly hairspringAlloyId: HairspringAlloyId;
  /** Hairspring terminal curve architecture (Phillips overcoil vs flat spiral). */
  readonly hairspringCurveKind: HairspringCurveKind;
  /** Hairspring coil axial height b (mm) — strictly > radialThicknessHMm (`Trap H2`). */
  readonly bladeHeightBMm: number;
  /** Hairspring radial blade thickness h (mm) — cubed in k = E*b*h^3/(12*L) (`Trap H2`). */
  readonly radialThicknessHMm: number;
  /** Active hairspring pinning-to-collet length L (mm). */
  readonly activeLengthMm: number;
  /** Inner collet pinning radius r_0 (mm), used in Grossmann flat-spring eccentricity perturbation. */
  readonly innerColletRadiusMm?: number | undefined;
  /** Static balance poise center-of-mass eccentricity Delta_r_poise in micrometers (um, >= 0). */
  readonly poiseErrorUm: number;
  /** Heavy-spot azimuth angle phi_heavy in degrees (0 deg = bottom in CU position), default 0. */
  readonly heavySpotPhaseDeg?: number | undefined;
  /** Mean operating amplitude theta_0 in degrees (horizontal DU/DD at full wind), default 285. */
  readonly nominalAmplitudeDeg: number;
  /** Vertical amplitude drop relative to horizontal (deg), default 25 deg (pivot friction). */
  readonly verticalAmplitudeDropDeg?: number | undefined;
  /** Base horizontal regulation offset at 23 degC (s/day), default 0.5 s/day. */
  readonly baseRegulationOffsetSPerDay?: number | undefined;
}

export interface PoiseErrorSample {
  readonly amplitudeDeg: number;
  readonly amplitudeRad: number;
  /** Exact Bessel J_1(theta_0) / theta_0 kernel (0 at theta_0 = 3.83170597 rad = 219.5406 deg). */
  readonly besselKernel: number;
  /** Vertical positional rate deviation Delta R_poise (s/day) for heavy-spot-down (cos(phi)=1). */
  readonly verticalRateDeltaSPerDay: number;
}

export interface BalanceOscillatorAnalysis {
  readonly balanceInertiaGmm2: number;
  readonly balanceInertiaKgM2: number;
  readonly hairspringAlloy: HairspringAlloySpec;
  readonly hairspringCurveKind: HairspringCurveKind;
  /** Bending stiffness k = E * b * h^3 / (12 * L) in N*mm/rad and SI N*m/rad. */
  readonly stiffnessNmmPerRad: number;
  readonly stiffnessNmPerRad: number;
  /** Natural angular frequency omega_0 = sqrt(k_SI / I_SI) (rad/s). */
  readonly angularFrequencyRadPerS: number;
  /** Oscillation frequency f = omega_0 / (2*pi) (Hz). */
  readonly frequencyHz: number;
  /** Beat rate VPH = 7200 * f (vibrations per hour: 18,000 / 21,600 / 28,800 / 36,000). */
  readonly beatRateVph: number;
  /** Full oscillation period T = 1 / f (s) and half-period beat interval T/2 (ms). */
  readonly periodS: number;
  readonly halfPeriodBeatMs: number;
  /** Static unbalance moment U = m * r_poise in g*mm and SI kg*m. */
  readonly staticUnbalanceGmm: number;
  readonly staticUnbalanceKgM: number;
  /** Exact poise-error null crossing amplitude (j_{1,1} = 3.8317059702 rad = 219.54058 deg). */
  readonly poiseNullAmplitudeDeg: number;
  /** Isochronism rate drift (220 deg -> 300 deg) due to hairspring terminal geometry (s/day). */
  readonly hairspringIsochronismDeltaSPerDay: number;
  /** Poise rate curve across 180 deg..320 deg including exact 219.5406 deg null crossing. */
  readonly poiseCurve: readonly PoiseErrorSample[];
  readonly warnings: readonly string[];
}

export interface TimegrapherDiagnosticInput {
  /** Measured or modeled beat error |t_tick - t_tock| in milliseconds (>= 0, < halfPeriodMs). */
  readonly beatErrorMs: number;
  /** Timegrapher balance-roller lift angle alpha_lift in degrees (typical 48–54 deg, default 52). */
  readonly balanceLiftAngleDeg: number;
  /** Optional Swiss lever escapement geometry params passed directly to analyzeSwissLeverEscapement(). */
  readonly escapementParams?: SwissLeverEscapementParams | undefined;
  /** Escapement energy transmission efficiency eta_esc (Swiss lever typical 0.32–0.42, default 0.36). */
  readonly escapementEfficiency?: number | undefined;
  /** Oscillator quality factor Q (typical 220–320, default 260). */
  readonly oscillatorQualityFactor?: number | undefined;
}

export interface EscapementChronometryAudit {
  /** Composed verbatim from existing packages/horology/src/kinematics/escapements.ts! */
  readonly swissLever: SwissLeverEscapementAnalysis;
  /** Pallet fork angular lift (deg, ~10.5 deg) vs balance-roller lift angle (deg, 48–54 deg) (`Trap H4`). */
  readonly palletForkLiftAngleDeg: number;
  readonly balanceLiftAngleDeg: number;
  readonly impliedLeverRatio: number;
  readonly beatErrorMs: number;
  readonly halfPeriodBeatMs: number;
  readonly beatErrorSeverity: 'ok' | 'warning' | 'fail';
  /** Timegrapher acoustic impulse duration Delta_t_impulse at nominal amplitude (ms). */
  readonly impulseDurationMs: number;
  /** Predicted steady-state balance amplitude at plateau barrel torque vs 24h wind (deg). */
  readonly predictedAmplitudeFullWindDeg: number;
  readonly predictedAmplitude24hDeg: number;
  readonly amplitudeStatus: 'low-stall-risk' | 'optimal' | 'high-rebanking-risk';
  /** Required escapement mechanical power P_esc = (pi * f * I * omega_0^2 * theta_0^2) / (Q * eta_esc) (uW). */
  readonly computedEscapementPowerUw: number;
  readonly warnings: readonly string[];
  readonly passed: boolean;
}

export interface CoscPositionRate {
  readonly position: CoscPositionId;
  readonly orientation: 'horizontal' | 'vertical';
  readonly amplitudeDeg: number;
  readonly poiseDeltaSPerDay: number;
  readonly isochronismDeltaSPerDay: number;
  readonly dailyRateSPerDay: number;
}

export interface CoscThermalRatePoint {
  readonly temperatureC: 8 | 23 | 38;
  readonly dailyRateSPerDay: number;
}

export interface CoscChronometerAudit {
  readonly sourceTag: 'reference-default';
  readonly disclaimer: string;
  readonly positions: readonly CoscPositionRate[];
  readonly thermalPoints: readonly CoscThermalRatePoint[];
  /** Mean daily rate across positions at 23 degC (ISO 3159 window: [-4.0, +6.0] s/day). */
  readonly meanDailyRateSPerDay: number;
  readonly meanDailyRatePass: boolean;
  /** Mean absolute variation between consecutive positional pairs (ISO 3159 <= 2.0 s/day). */
  readonly meanDailyVariationSPerDay: number;
  readonly meanDailyVariationPass: boolean;
  /** Max spread max(R_i) - min(R_i) across positions (ISO 3159 <= 10.0 s/day). */
  readonly maxPositionalSpreadSPerDay: number;
  readonly maxPositionalSpreadPass: boolean;
  /** Vertical mean minus Horizontal mean (ISO 3159 asymmetric window: [-6.0, +8.0] s/day). */
  readonly verticalMinusHorizontalSPerDay: number;
  readonly verticalMinusHorizontalPass: boolean;
  /** Thermal coefficient (R_38 - R_8) / 30 (ISO 3159 window: [-0.6, +0.6] s/(day*degC)). */
  readonly thermalCoeffSPerDayPerC: number;
  readonly thermalCoeffPass: boolean;
  readonly allCriteriaPassed: boolean;
}

export interface ChronometryWorkbenchInput {
  readonly presetId?: CaliberChronometryPresetId | undefined;
  readonly barrel: MainspringBarrelChronometryInput;
  readonly balance: BalanceHairspringInput;
  readonly timegrapher: TimegrapherDiagnosticInput;
}

export interface ChronometryWorkbenchReport {
  readonly schemaVersion: '1.0.0';
  readonly presetId: CaliberChronometryPresetId | 'custom';
  readonly precisionProfile: 'horology';
  readonly barrel: MainspringBarrelAnalysis;
  readonly oscillator: BalanceOscillatorAnalysis;
  readonly escapementAudit: EscapementChronometryAudit;
  readonly coscAudit: CoscChronometerAudit;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical Markdown bench timing sheet. */
  readonly timingSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical JSON bench report. */
  readonly reportJson: string;
}

export function besselJ1(xRad: number): number;
export function balanceInertiaGmm2ToKgM2(inertiaGmm2: number): number;
export function hairspringStiffnessNmmToNm(stiffnessNmmPerRad: number): number;
export function analyzeBalanceHairspringOscillator(
  input: BalanceHairspringInput,
): BalanceOscillatorAnalysis;
export function evaluatePoiseErrorCurve(
  input: BalanceHairspringInput,
  amplitudesDeg?: readonly number[],
): readonly PoiseErrorSample[];
export function evaluateEscapementAndTimegrapher(
  oscillator: BalanceOscillatorAnalysis,
  barrel: MainspringBarrelAnalysis,
  timegrapher: TimegrapherDiagnosticInput,
): EscapementChronometryAudit;
export function evaluateIso3159CoscAudit(
  oscillator: BalanceOscillatorAnalysis,
  escapementAudit: EscapementChronometryAudit,
  input: BalanceHairspringInput,
): CoscChronometerAudit;
export function evaluateHorologyChronometryWorkbench(
  input: ChronometryWorkbenchInput,
): ChronometryWorkbenchReport;
export function renderChronometryTimingSheetMarkdown(
  report: Omit<ChronometryWorkbenchReport, 'timingSheetMarkdown' | 'reportJson'>,
): string;
export function serializeChronometryReportJson(
  report: Omit<ChronometryWorkbenchReport, 'timingSheetMarkdown' | 'reportJson'>,
): string;
```

### 3.4 Undo/Redo Model, Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`) & Zero-Drift `HorologyPanel` Contract (`@sjcad/app`)

1. **Undo/Redo & Memory Hygiene Model:**
   - Chronometry evaluation is a **pure, stateless, off-thread diagnostic computation** routed through existing `EVALUATE_HOROLOGY_FITS` -> `HOROLOGY_FITS_EVALUATED`.
   - It does **not** mutate the parametric feature tree or OCCT B-Rep arena, does **not** push noisy entries onto the modeling undo/redo stack, allocates **zero** WASM handles (`P-13 = 0`), and produces **zero** extra WebGL draw calls (`0` viewport mutations).
2. **Exact Additive `protocol.ts` Interfaces (`52 -> 52` Unchanged `WorkerRequest` Variants):**
   - Extend `HorologyFitsRequestParams` (`packages/app/src/worker/protocol.ts:933`) with one optional field:
     ```ts
     readonly chronometry?: HorologyChronometryRequestParams | undefined;
     ```
   - Extend `HorologyFitsPayload` (`packages/app/src/worker/protocol.ts:946`) with one optional field:
     ```ts
     readonly chronometry?: HorologyChronometryPayload | undefined;
     ```
   - Exact payloads:
     ```ts
     export interface HorologyChronometryRequestParams {
       readonly enabled: true;
       readonly presetId: CaliberChronometryPresetId;
       readonly alloyId: MainspringAlloyId;
       readonly hairspringCurveKind: HairspringCurveKind;
       readonly barrelInternalDiameterMm: number;
       readonly poiseErrorUm: number;
       readonly beatErrorMs: number;
       readonly balanceLiftAngleDeg: number;
     }

     export interface HorologyChronometryPayload {
       readonly presetId: CaliberChronometryPresetId;
       readonly usableTurns: number;
       readonly torquePlateauNmm: number;
       readonly fatigueSafetyFactor: number;
       readonly effectivePowerReserveHours: number;
       readonly reserveLimiter: 'kinematic-turns' | 'energy-budget';
       readonly beatRateVph: number;
       readonly frequencyHz: number;
       readonly poiseNullAmplitudeDeg: number;
       readonly poiseDeltaAt270DegSPerDay: number;
       readonly balanceLiftAngleDeg: number;
       readonly palletForkLiftAngleDeg: number;
       readonly hasPositiveDrawOnBothStones: boolean;
       readonly beatErrorMs: number;
       readonly beatErrorSeverity: 'ok' | 'warning' | 'fail';
       readonly predictedAmplitudeFullWindDeg: number;
       readonly coscMeanDailyRateSPerDay: number;
       readonly coscMaxSpreadSPerDay: number;
       readonly coscVerticalMinusHorizontalSPerDay: number;
       readonly coscThermalCoeffSPerDayPerC: number;
       readonly coscAllPassed: boolean;
       readonly allPassed: boolean;
       readonly warnings: readonly string[];
       readonly timingSheetMarkdown: string;
     }
     ```
3. **Zero-Drift `HorologyPanel` Contextual Mount (`packages/app/src/ui/horology-panel.ts`):**
   - `horo-part-kind` in `shop-catalogs-v1.json` adds `{ value: 'chronometry-bench', label: 'Chronometry & Mainspring Bench' }` (`+0 B` prod JS).
   - Default value remains `'watch-wheel'`, so `horo-chronometry-controls` (`data-testid="horo-chronometry-controls"`) initializes with `hidden = true`.
   - Selecting `horo-part-kind = 'chronometry-bench'` toggles `horo-chronometry-controls.hidden = false` and populates preset defaults (`horo-chrono-preset`, `horo-chrono-alloy`, `horo-chrono-hairspring`, `horo-chrono-barrel-id`, `horo-chrono-poise-um`, `horo-chrono-beat-error-ms`, `horo-chrono-lift-angle-deg`).
   - Clicking `data-testid="horo-eval-chronometry-btn"` calls existing `callbacks.onEvaluateFits({ ...this.#collectFitsParams(), chronometry: this.#collectChronometryParams() })` — **zero edits to `main.ts`, `cad-client.ts`, or `viewport/**`!**
   - `#applyDisplayUnit(nextUnit)` (`horology-panel.ts:515-541`) formats `horo-chrono-barrel-id` in active `mm` / `µm` / `in` while preserving canonical `mm` internally (`poiseErrorUm` always displays in `µm`, `beatErrorMs` in `ms`, `balanceLiftAngleDeg` in `°`).
   - Single-Side Worker Guard: `@sjcad/horology` chronometry math executes **exclusively** inside `cad.worker.ts` (`handleEvaluateHorologyFits`); `horology-panel.ts` imports **zero** runtime symbols from `@sjcad/horology` (only pure UI validators & formatters).

---

## 4. Standards, Governing Equations, `Trap H1`–`Trap H5`, `Q-01` Ratchet & Shards, `OR-14` & `OR-18`

### 4.1 Governing Chronometry Equations (`EQ-HORO-010` & `EQ-HORO-011`)

#### `EQ-HORO-010` — Mainspring Barrel 1/3 Rule, 50% Annular Occupancy, Neutral-Axis Stress, Torque Curve & Power Reserve
- **Geometry & Optimal Turn Count (Reymondin *Theory of Horology* Ch. 5):**
  $$R_b = \frac{D_b}{2}, \quad r_a = \frac{d_a}{2} \;\; \left(\text{optimal } d_a = \frac{D_b}{3}\right), \quad A_{\text{free}} = \pi (R_b^2 - r_a^2)$$
  $$L = \frac{\phi \cdot A_{\text{free}}}{e} \;\; (\text{global maximum of } N_{\text{usable}} \text{ at } \phi = 0.50)$$
  $$r_{\text{unwound}} = \sqrt{R_b^2 - \frac{L e}{\pi}}, \quad r_{\text{wound}} = \sqrt{r_a^2 + \frac{L e}{\pi}}$$
  $$N_{\text{unwound}} = \frac{R_b - r_{\text{unwound}}}{e}, \quad N_{\text{wound}} = \frac{r_{\text{wound}} - r_a}{e}, \quad N_{\text{usable,ideal}} = N_{\text{wound}} - N_{\text{unwound}}$$
  $$N_{\text{usable}} = N_{\text{usable,ideal}} \cdot (1 - f_{\text{dead}}), \quad f_{\text{dead}} = \begin{cases} 0.05 & \text{fixed-bridle} \\ 0.08 & \text{slipping-bridle} \end{cases}$$
- **Neutral-Axis Bending Stress, Fatigue Safety Factor & Torque Curve (`Trap H1`):**
  $$R_{\min} = \frac{d_a}{2} + \frac{e}{2}, \quad \sigma_{\text{flat}} = \frac{E \cdot e}{2 R_{\min}}, \quad \sigma_{\text{work}} = \frac{E \cdot e}{2}\left|\frac{1}{R_{\min}} - \frac{1}{R_0}\right|, \quad SF = \frac{\sigma_y}{\sigma_{\text{work}}}$$
  $$M_{\text{el}} = \frac{\sigma_y h e^2}{6} \; (\text{N·mm}), \quad I_{\text{blade}} = \frac{h e^3}{12} \; (\text{mm}^4)$$
  Across normalized wind fraction $u = n / N_{\text{usable}} \in [0, 1]$, active unwinding radius $R(u)$ interpolates between $R_{\max} = R_b - e/2$ and $R_{\min} = r_a + e/2$, yielding barrel torque $M(u)$ bounded by elastic limit $M_{\text{el}}$ (and capped at $M_{\text{slip}} = \alpha_{\text{slip}} M_{\max}$ for slipping-bridle automatics) with inter-coil barrel efficiency $\eta_{\text{coil}}$:
  $$M_{\text{raw}}(u) = \eta_{\text{coil}} \cdot \min\!\left(M_{\text{el}},\; E I_{\text{blade}}\left(\frac{1}{R(u)} - \frac{1}{R_0}\right)\right)$$
  (where for modern S-shaped springs, plateau torque at $u \in [0.20, 0.80]$ stays flat within `~10–18%` torque drop).
- **Usable Energy & Dual-Bounded Power Reserve (`1 N·mm === 1 mJ` exact):**
  $$E_{\text{usable}} = \int_{0}^{2\pi N_{\text{usable}}} M(\theta)\,d\theta \;\; [\text{mJ}], \quad \eta_{\text{train}} = \prod_{i=1}^{k} \eta_i$$
  $$T_{\text{kin}} = N_{\text{usable}} \cdot \frac{Z_{\text{barrel}}}{Z_{\text{center}}} \; [\text{h}], \quad T_{\text{energy}} = \frac{E_{\text{usable}} \cdot 10^{-3} \cdot \eta_{\text{train}}}{P_{\text{esc}} \cdot 10^{-6} \cdot 3600} \; [\text{h}], \quad T_{\text{reserve}} = \min(T_{\text{kin}}, T_{\text{energy}})$$

#### `EQ-HORO-011` — Balance-Hairspring Oscillator, Bessel Poise-Error Curve, Timegrapher/Escapement Lift & ISO 3159 / COSC 6-Position Audit
- **Harmonic Oscillator with Explicit SI Conversions (`Trap H2`):**
  $$k_{\text{N·mm}} = \frac{E \cdot b \cdot h^3}{12 L} \; [\text{N·mm/rad}], \quad k_{\text{SI}} = 10^{-3} k_{\text{N·mm}} \; [\text{N·m/rad}], \quad I_{\text{SI}} = 10^{-9} I_{\text{g·mm}^2} \; [\text{kg·m}^2]$$
  $$\omega_0 = \sqrt{\frac{k_{\text{SI}}}{I_{\text{SI}}}} = \sqrt{\frac{10^6 \, k_{\text{N·mm}}}{I_{\text{g·mm}^2}}} \; [\text{rad/s}], \quad f = \frac{\omega_0}{2\pi} \; [\text{Hz}], \quad \text{VPH} = 7200 \, f, \quad T = \frac{1}{f} \; [\text{s}]$$
  *Verified reference presets:*
  - `wrist-28k8` (`b = 0.14 mm`, `h = 0.032 mm`, `L = 150 mm`, `E = 190,000 MPa`): `k = 4.842382e-7 N·m/rad`, `I = 0.76662 g·mm²` -> exact `f = 4.0000 Hz`, **`28,800 vph`** (`T/2 = 125.0 ms`).
  - `hg3-18k` (`b = 0.18 mm`, `h = 0.045 mm`, `L = 190 mm`, `E = 190,000 MPa`): `k = 1.3669e-6 N·m/rad`, `I = 5.5397 g·mm²` -> exact `f = 2.5000 Hz`, **`18,000 vph`** (`T/2 = 200.0 ms`).
- **Exact Bessel Vertical Poise-Error Rate Deviation (`Trap H3`):**
  $$J_1(x) = \sum_{m=0}^{\infty} \frac{(-1)^m}{m!\,(m+1)!}\left(\frac{x}{2}\right)^{2m+1}, \qquad \Delta R_{\text{poise}}(\theta_0, \phi) = 86400 \cdot \frac{m \cdot g_0 \cdot r_{\text{poise}}}{k_{\text{SI}}} \cdot \frac{J_1(\theta_0)}{\theta_0} \cdot \cos(\phi) \;\; [\text{s/day}]$$
  *Empirically verified values (`1 µm` poise error, `m = 0.08 g`, `I = 1.2 g·mm²`, `4 Hz`)*:
  - `180°`: `J_1(π)/π = +0.090596` -> `+8.102 s/day` (gains!)
  - **`219.5406°` (`3.8317059702 rad`)**: `J_1(j_{1,1}) = -5.457e-17` -> **`0.000 s/day` exact null crossing!**
  - `270°`: `J_1(3π/2)/(3π/2) = -0.059770` -> `-5.345 s/day` (sign flip — loses!)
  - `300°`: `J_1(5π/3)/(5π/3) = -0.065813` -> `-5.885 s/day`.
- **Phillips Overcoil vs Flat-Hairspring Grossmann Isochronism & Escapement Lift (`Trap H4`):**
  - Phillips overcoil satisfies concentric center-of-gravity breathing (`Delta R_iso(220°->300°) <= 0.8 s/day`), whereas a flat spiral exhibits Grossmann inner-coil lateral-pressure eccentricity perturbation proportional to $(r_0 / L)$ (`Delta R_iso` typically `3–8 s/day` across amplitude drop).
  - Timegrapher impulse duration at balance lift angle $\alpha_{\text{lift}} \in [48°, 54°]$ and amplitude $\theta_0$:
    $$\Delta t_{\text{impulse}} = \frac{\arcsin(\alpha_{\text{lift}} / (2\theta_0))}{\pi f} \;\; \Longleftrightarrow \;\; \theta_0 = \frac{\alpha_{\text{lift}}}{2 \sin(\pi f \Delta t_{\text{impulse}})}$$
  - Escapement power demand for steady amplitude $\theta_0$: $P_{\text{esc}} = \frac{\pi f I_{\text{SI}} \omega_0^2 \theta_0^2}{Q \cdot \eta_{\text{esc}}}$ (`W` -> `µW`).
- **ISO 3159 / COSC 6-Position & Thermal Diagnostic Criteria (`Trap H5`, `sourceTag: 'reference-default'`):**
  - 6 positions (`DU`, `DD`, `CU`, `CD`, `CL`, `CR`) at `23°C` + thermal test points (`8°C`, `23°C`, `38°C`):
    - Mean daily rate $\bar{R} \in [-4.0, +6.0]\text{ s/day}$
    - Mean daily variation $\bar{V} \le 2.0\text{ s/day}$
    - Max positional spread $R_{\max} - R_{\min} \le 10.0\text{ s/day}$
    - Vertical-minus-Horizontal delta $\Delta_{VH} = \bar{R}_{\text{vert}} - \bar{R}_{\text{horiz}} \in [-6.0, +8.0]\text{ s/day}$
    - Thermal coefficient $c_T = (R_{38} - R_{8}) / 30 \in [-0.6, +0.6]\text{ s/(day·°C)}$.

### 4.2 Exact Physical Conversion & Metrology Traps (`Trap H1`–`Trap H5`)

| Trap ID | Physical / Unit Failure Mode | Exact Failure Magnitude if Violated | Programmatic Guardrail & Negative Control |
| :--- | :--- | :--- | :--- |
| **`Trap H1`** | **Neutral-Axis Winding Radius & `N·mm`/`mJ`/`gf·mm` Energy Trap:** Using arbor diameter `d_a` instead of `R_min = d_a/2 + e/2`, omitting pre-curvature `R_0` on S-springs, or confusing `N·mm` (`1 mJ`) with `N·m` (`1 J`) or `gf·mm` (`9.80665e-3 N·mm`). | `2×` bending-stress error, `1000×` (`N·m`) or `101.97×` (`gf·mm`) barrel energy error, or silent axial coil binding (`h >= H_b`). | Enforce `R_min = d_a/2 + e/2`, explicit `NMM_PER_GFMM = 9.80665e-3`, `MJ_PER_NMM = 1.0`, reject `bladeHeightMm > barrelInternalHeightMm - 0.05`, fail `SF < 1.0` (`workingBendingStressMpa > sigma_y`). |
| **`Trap H2`** | **Balance Inertia `g·mm² -> kg·m²` (`1e-9`) & Stiffness `k = E b h³/(12 L)` (`1e-3`) Decade/Axis-Swap Trap:** Mixing `g·mm²` with `N·mm/rad` without `1e-9` / `1e-3` SI factors, or swapping coil height `b` with radial thickness `h`. | **`1,000×` (`sqrt(10^6)`) beat-rate error** on missing SI scale; **`~4.4×` beat-rate error** (`(b/h)^2 ≈ 19×` stiffness error) on `b`/`h` swap! | Dedicated `balanceInertiaGmm2ToKgM2` (`* 1e-9`) and `hairspringStiffnessNmmToNm` (`* 1e-3`); throw `HorologyChronometryError` if `radialThicknessHMm >= bladeHeightBMm`; negative test proves exact `28,800 vph` vs rejected swap. |
| **`Trap H3`** | **Bessel Poise-Error Null Crossing & Degrees-vs-Radians Trap:** Using small-angle `1/2` constant at `270°` amplitude, passing degrees to `J_1`, or adding a spurious factor of `2`. | **Inverted sign** of vertical positional rate error for every healthy watch (`240°–300°`); garbage oscillation if `deg` passed instead of `rad`; `2×` rate bias. | Pure-TS IEEE-754 `besselJ1(xRad)` verified `<= 1e-14`; strict `deg * pi / 180`; golden test proves `+` at `180°`, `|ΔR| <= 1e-9` at `219.5406°` (`j_{1,1} = 3.8317059702 rad`), and `-` at `270°` & `300°`. |
| **`Trap H4`** | **Balance-Roller Lift Angle (`48°–54°`) vs Pallet-Fork Lift (`~10.5°`) & Beat-Error Bound Trap:** Plugging `escapements.ts` `totalPalletLiftAngleDeg` (`~10.5°`) into timegrapher amplitude, or allowing `beatErrorMs >= halfPeriodBeatMs`. | **`~5×` amplitude under-report** (`55°` instead of `275°`), or `~22°` error from `4°` lift-angle mismatch; unphysical beat error `> T/2`. | Directly compose `analyzeSwissLeverEscapement()`, separate `palletForkLiftAngleDeg` vs `balanceLiftAngleDeg` (`[30°, 65°]`), compute `impliedLeverRatio`, reject `beatErrorMs < 0 || beatErrorMs >= halfPeriodBeatMs`, warn `> 0.8 ms` / fail `> 1.5 ms`. |
| **`Trap H5`** | **ISO 3159 / COSC Sign, Asymmetric `V-H` Window & Thermal Unit `s/(day·°C)` Trap:** Swapping `H - V` for `V - H` (`[-6, +8]`), comparing total `30°C` drift against `±0.6` instead of dividing by `30°C`, or claiming official COSC certification. | False PASS/FAIL on asymmetric `[-6, +8] s/day` window, `30×` thermal error, and dishonest provenance. | Exact signed `meanDailyRate ∈ [-4, +6]`, `meanDailyVariation <= 2.0`, `maxSpread <= 10.0`, `verticalMinusHorizontal ∈ [-6, +8]`, `thermalCoeff = (R_38 - R_8)/30 ∈ [-0.6, +0.6]`, mandatory `sourceTag: 'reference-default'` + non-certificate disclaimer, negative flip tests on all `5` criteria. |

### 4.3 `Q-01` Variance-Safe Upward Floor Ratchet & `103 -> 105`-Shard Pure-TS Fleet Plan

#### A. Exact 6-Package Mutant Math from Live 2-vCPU CI Run [`48700560129`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48700560129) (`2026-12-10-8b019a1-summary.json`)

| Package | Live CI Score | `killed`-Only | `TO` (`%`) | Current Floor | Margin (`M/TO`) | Wave 25 Decision | Post-Ratchet Margin (`killed`-Only Cushion / `M/TO`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `@sjcad/kernel` | `60.63%` | `58.19%` | `363` (`2.44%`) | `60%` | `+0.63 pp` (`0.26×`) | **HOLD `60%`** | `+0.63 pp` |
| `@sjcad/interchange` | `51.66%` | `49.99%` | `308` (`1.66%`) | `50%` | `+1.66 pp` (`1.00×`) | **HOLD `50%`** | `+1.66 pp` |
| `@sjcad/leather` | `43.89%` | `42.17%` | `267` (`1.72%`) | `42%` | `+1.89 pp` (`1.10×`) | **HOLD `42%`** | `+1.89 pp` |
| `@sjcad/horology` | `42.81%` | `42.74%` | `1` (`0.08%`) | `41%` | `+1.81 pp` (`23.93×`) | **HOLD `41%`** *(adding 2 new shards; Wave 26 multi-step unlock!)* | `+1.81 pp` (+ Wave 25 lift) |
| `@sjcad/assembly` | `62.53%` | `59.73%` | `128` (`2.80%`) | `61%` | `+1.53 pp` (`0.55×`) | **HOLD `61%`** | `+1.53 pp` |
| **`@sjcad/cam`** | **`48.89%`** | **`47.94%`** | **`165` (`0.95%`)** | `42%` | **`+6.89 pp` (`7.25×`)** | **RATCHET `42% -> 46%` (`+4 pp`!)** | **`+2.89 pp` (`+1.94 pp` `killed`-only / `3.04×` `M/TO`!)** |

**Locked Wave 25 `Q-01` Floors:** **`60 / 50 / 42 / 41 / 61 / 46`** (`+4 pp` permanent upward ratchet on `@sjcad/cam`, variance-safe with `>= +1.94 pp` pure `killed`-only cushion and `3.04×` `M/TO`!).

#### B. Pure-TS `Q-01` Fleet Expansion (`103 -> 105` Shards, `0` `@anchor` Splits)

Add exactly **`2`** pure-TS `@sjcad/horology` shards in Phase 25B Track C:
1. **`horology-mainspring-barrel`** (`pkg: horology`, `workspace: '@sjcad/horology'`, `mutate: 'src/chronometry/mainspring-barrel.ts'`)
2. **`horology-chronometry-escapement`** (`pkg: horology`, `workspace: '@sjcad/horology'`, `mutate: 'src/chronometry/balance-escapement-chronometry.ts'`)

#### C. Exact Line-Verified Synchronization Map Across Stryker / CI / Group Q Files (Audited on `/tmp/sjcad-w25-plan`)

| File | Exact Lines | Wave 25 Sync Edit | Phase |
| :--- | :--- | :--- | :--- |
| `packages/cam/stryker.config.json` | `L44` (`"break": 42`) | Update `"break": 42` -> `"break": 46` | Ph. 25A Track A |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L524` (`cam: 42`), `L1402-1428` (negative control) | Update `cam: 46` and negative CLI fail fixture `45% < 46%` | Ph. 25A Track A |
| `packages/horology/vitest.stryker.config.ts` | `L12-18` | Add `'tests/mainspring-barrel.test.ts'` & `'tests/balance-escapement-chronometry.test.ts'` | Ph. 25A Track B |
| `packages/horology/stryker.config.json` | `L17-23` | Add `"src/chronometry/mainspring-barrel.ts"` & `"src/chronometry/balance-escapement-chronometry.ts"` | Ph. 25B Track C |
| `scripts/run-mutation-summary.mjs` | `L120` | Update horology shards to `['horology-pure', 'horology-pmi-link', 'horology-mainspring-barrel', 'horology-chronometry-escapement']` | Ph. 25B Track C |
| `.github/workflows/mutation.yml` | `L416-425` | Append `horology-mainspring-barrel` and `horology-chronometry-escapement` matrix entries | Ph. 25B Track C |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L696-697`, `L725`, `L736`, `L743`, `L1515`, `L1578` | Add both new horology shard IDs & update `103 -> 105` assertions | Ph. 25B Track C |

### 4.4 `OR-14` Hover-Help (`716 -> 724` / `33`) & `shop-catalogs-v1.json` Sync

- **8 New Lexicographic Static `OR-14` Entries** (all `category: "Horology"`, zero `M*` jargon, `33` prefixes unchanged):
  1. `horo-chrono-alloy` — Mainspring Alloy (`Nivaflex 45/5`, `Carbon Steel C1095/C100S`, `Elgiloy`)
  2. `horo-chrono-barrel-id` — Barrel Internal Diameter `D_b` (`1/3` rule & `50%` area occupancy)
  3. `horo-chrono-beat-error-ms` — Timegrapher Beat Error (`|t_tick - t_tock|` in `ms`)
  4. `horo-chrono-hairspring` — Hairspring Curve (`Phillips Overcoil` vs `Flat Hairspring`)
  5. `horo-chrono-lift-angle-deg` — Balance-Roller Lift Angle (`48°–54°`, distinct from pallet fork lift)
  6. `horo-chrono-poise-um` — Balance Static Poise Error (`µm`, exact Bessel `219.54°` null crossing)
  7. `horo-chrono-preset` — Caliber Chronometry Preset (`HG-3 18k`, `4 Hz 28.8k`, `HG-3 28.8k`, `21.6k`, `36k`)
  8. `horo-eval-chronometry-btn` — Evaluate Chronometry & Mainspring Bench (`EVALUATE_HOROLOGY_FITS`)
- **`shop-catalogs-v1.json` (`+0 B` prod JS):** Append `{ value: 'chronometry-bench', label: 'Chronometry & Mainspring Bench' }` to `uiSelectOptions['horo-part-kind']`, add `uiSelectOptions['horo-chrono-preset']`, `uiSelectOptions['horo-chrono-alloy']`, `uiSelectOptions['horo-chrono-hairspring']`, and run mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused blocks, `0` OOB per Hamilton `H20-T1`!).

### 4.5 `OR-18` Platform & Science Manual Sync (`73 -> 75` `EQ-*`, `"1.13.0" -> "1.14.0"`, `23 -> 24` Audit Tests, `+0 B` `P-18`)

- **`docs/manual/05-horology-gears-fits-and-kinematics.md`:** Append Section `## 6. Mainspring Barrel Torque, Power Reserve & Balance-Escapement Chronometry (EQ-HORO-010, EQ-HORO-011)` documenting `1/3` rule, `50%` occupancy, `R_min = d_a/2 + e/2`, `N·mm === mJ`, `k = E b h³/(12 L)`, `I` `1e-9` SI conversion, `besselJ1` `219.5406°` poise null, balance vs pallet lift angle, and ISO 3159 / COSC 6-position + thermal screening.
- **`docs/manual/formula-registry.json`:** Bump `"platformVersion": "1.13.0" -> "1.14.0"` (preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"` per `manual-science-audit.test.ts:328` `existsSync`) and append `EQ-HORO-010` and `EQ-HORO-011` (`73 -> 75` formulas).
- **`packages/app/tests/manual-science-audit.test.ts`:** Update `platformVersion` (`L327`: `"1.14.0"`) and `formulas.length` (`L330`: `75`), and add test #24 verifying live execution of `EQ-HORO-010` & `EQ-HORO-011` (`Trap H1`–`Trap H5`, `HG-3` `46.67+ h`, `28,800 vph >= 42 h`, exact `219.5406°` Bessel null, COSC PASS/FAIL flips, `K-08 3×` determinism).

---

## 5. Golden Verification Strategy (Exact Tolerances)

| Verification Layer | Artifact / Test | Exact Pass Tolerance / Contract |
| :--- | :--- | :--- |
| **Pure-TS Unit (`EQ-HORO-010`)** | `packages/horology/tests/mainspring-barrel.test.ts` | `1/3` rule & `50%` occupancy closed-form parity `<= 1e-12 mm`; `N_usable` optimality proof (`phi = 0.50` strictly maximizes turns vs `0.40`/`0.60`); `R_min = d_a/2 + e/2` & `SF = sigma_y / sigma_work` parity `<= 1e-12`; `1 N·mm === 1 mJ` exact; `HG-3` `18,000 vph` (`>= 46 h`) + `wrist-28k8` (`>= 42 h`) + `hg3-28k8-highbeat` (`>= 42 h`) PASS; slipping-bridle torque cap exact; `h > H_b - 0.05` & `SF < 1.0` negative rejection; `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| **Pure-TS Unit (`EQ-HORO-011`)** | `packages/horology/tests/balance-escapement-chronometry.test.ts` | `k = E b h³/(12 L)` & `omega_0` SI parity `<= 1e-12`; `b`/`h` swap throws `HorologyChronometryError`; `besselJ1(3.8317059702075125) <= 1e-14`; `|Delta R_poise(219.5406°)| <= 1e-9 s/day`; strict sign flip (`> 0` at `180°`, `< 0` at `270°` & `300°`); `analyzeSwissLeverEscapement` composition (`hasPositiveDrawOnBothStones === true`, `palletForkLiftAngleDeg ≈ 10.5°` vs `balanceLiftAngleDeg = 52°`); beat error `>= T/2` rejected; ISO 3159 / COSC `5/5` individual PASS->FAIL boundary flips; `K-08 3×` byte-identical Markdown/JSON; `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| **App / Worker / Protocol Unit** | `packages/app/tests/w25-horology-chronometry.test.ts` | `WorkerRequest` variants strictly `52 -> 52`; Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `horology-panel.ts`); `0` chronometry edits in `main.ts` / `viewport/**`; `OR-14` exact `724` entries / `33` prefixes (lexicographic, `0` `M*` jargon); full Worker round-trip (`K-08 3×`, `P-13 = 0`). |
| **Manual Audit (`OR-18`)** | `npm run manual:audit && npm run manual:build` | **`24 / 24`** tests PASS, `75` `EQ-*`, `"1.14.0"`, zero-CDN deterministic `dist/manual.html`. |
| **Playwright E2E (`55 -> 56`)** | `packages/app/e2e/w25-horology-chronometry.spec.ts` + `hover-help.spec.ts` | Opens Horology panel, selects `chronometry-bench`, verifies `horo-chronometry-controls` visible, runs `HG-3` (`18,000 vph`) and `wrist-28k8` (`28,800 vph`), checks unit toggle (`mm`/`µm`/`in`), verifies COSC fail flip at `poiseErrorUm = 5` & beat error `1.8 ms`, resets to `'watch-wheel'` verifying `horo-chronometry-controls` hidden; `hover-help.spec.ts` visits `horo-part-kind = 'chronometry-bench'` (`724/33`, `0` console errors). |
| **Layer 2 Hands-On (`119 -> 123`)** | `packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts` (`4` steps `28-01`..`28-04`) | `28-01`: Open Horology -> select `chronometry-bench` -> evaluate `HG-3` (`18,000 vph`, `>= 46 h`, COSC PASS); `28-02`: Switch to `wrist-28k8` (`28,800 vph`, `>= 42 h`, `Nivaflex 45/5`, `Phillips Overcoil`); `28-03`: Inject `Trap H3`/`Trap H4`/`Trap H5` fault (`Flat Hairspring`, `poise = 4.0 µm`, `beatError = 1.6 ms`) -> prove visible COSC/Beat-Error FAIL banner & timing sheet; `28-04`: Switch back to `'watch-wheel'` verifying zero-drift default UI. **`4/4 PROVED_FAIL`, `0` hooks, `27/27` historical golden dirs `01`–`27` untouched (`0.0000%` drift)!** |

---

## 6. Risks, Honest Unknowns, License Hygiene, Track Decomposition & Proposed `ADR 037` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & License/IP Hygiene

| ID | Risk / Unknown | Status & Mitigation |
| :--- | :--- | :--- |
| **R-01 (`P-18` Headroom)** | Current `v1.13.0` App JS is `489,961 B` (`39 B` below `490,000 B` Target). Wave 25 Option B adds `~3.2–5.2 KB` Brotli. | **`Unverified — needs spike`** (owned by `@hamilton` `A21` audit). Mitigated by: (a) offloading all `4` new select catalogs to `shop-catalogs-v1.json` (`+0 B` prod JS), (b) Tree-shaking `escapements.ts` (`"sideEffects": false`), and (c) executing sequential **Stage 0A `P-18` reclamation** before Phase 25A per `A21` target. |
| **R-02 (2-vCPU CI Shard Wall Time)** | Exact 2-vCPU CI Stryker wall time for `horology-mainspring-barrel` and `horology-chronometry-escapement`. | **`Unverified — needs spike`** until live Wave 25 Stage Close CI run. Both modules are pure closed-form math (`< 5 ms` per Vitest run, zero OCCT, zero Levenberg-Marquardt loops), projected `< 10–15 min << 38.0 min` cap. |
| **R-03 (Shop Mainspring Hysteresis `eta_coil`)** | Real barrel inter-coil friction depends on barrel wall lubrication (Moebius 8200 / Klüber P125 braking grease) and spring surface finish. | **`Unverified — needs spike`** for physical bench torque measurement. All alloy constants carry `sourceTag: 'reference-default'` and allow user/calibration override without committing proprietary spring-maker tables. |
| **R-04 (License & IP Hygiene)** | ISO 3159, NIHS, and COSC standards text & ETA 6497-1 / 2824-2 drawings are copyrighted/proprietary. | **100% Clean:** Zero licensed NIHS/ISO/COSC tables or proprietary CAD drawings committed. All alloy properties, caliber yardsticks, and ISO 3159 screening bounds carry `sourceTag: 'reference-default'` plus an explicit non-accreditation engineering disclaimer. All code is SPDX-clean (`MIT`/`Apache-2.0` pure TS; `LGPL-2.1-only + OCCT exception` isolated to `occt-wasm-kernel.ts`). |
| **R-05 (Symbol Collision Catch)** | `movement-parts.ts:23` already exports `MainspringBarrelParams`. | **Resolved by empirical audit:** Wave 25 uses `MainspringBarrelChronometryInput` & `MainspringBarrelAnalysis` — `0` `TS2308` barrel collisions! |

### 6.2 Stage-0A-Agnostic Disjoint Wave 25 Track Decomposition (`[Stage 0A per A21]` -> `Phase 25A [Track A ∩ Track B = ∅]` -> `Phase 25B [Track C]` -> `Stage Close`)

1. **Stage 0A *(Conditional / Sequential FIRST per `@hamilton` `A21` audit — `chore/wave-25-seam-prep`)*:** Reclaim `P-18` App JS headroom (if required to keep final `v1.14.0` `<= 490,000 B` Target) with mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` `P-11` regression, `0.0000%` drift on `01`–`27`) -> Dual `@jay` + `@hamilton` Sign-Off -> merge to `main`.
2. **Phase 25A (`Track A ∩ Track B = ∅`, Parallel Independent CI off post-Stage-0A `main`):**
   - **Track A (`feat/wave-25-track-a`):** Unconditional `@sjcad/cam 42% -> 46%` `Q-01` upward floor ratchet (`packages/cam/stryker.config.json:34`, `packages/kernel/tests/w11-group-q-tools.test.ts:524,1402-1415` locking `60 / 50 / 42 / 41 / 61 / 46`), optional `Q-04` adjustment only if `A21` requires it, desktop cached corpora zero-regression (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 = 982/1,000`, `P-13 = 0`), `+0 B` `P-18` -> Dual `@jay` + `@hamilton` Sign-Off.
   - **Track B (`feat/wave-25-track-b`):** Headless `@sjcad/horology` chronometry modules (`packages/horology/src/chronometry/{mainspring-barrel,balance-escapement-chronometry,index}.ts`), 2 OCCT-free pure-TS test suites (`mainspring-barrel.test.ts`, `balance-escapement-chronometry.test.ts`), and exclusive `packages/horology/vitest.stryker.config.ts` sync (`EQ-HORO-010`, `EQ-HORO-011`, `Trap H1`–`Trap H5`, `>= 92%` V8, `>= 75%` local Stryker, `0` `RuntimeError`s, `K-08 3×`, `P-13 = 0`, **`+0 B` App JS** because `packages/horology/src/index.ts` is untouched!) -> Dual `@jay` + `@hamilton` Sign-Off.
   - **Disjointness Proof:** `Track A` touches `packages/cam/stryker.config.json` + `packages/kernel/tests/w11-group-q-tools.test.ts`; `Track B` touches `packages/horology/src/chronometry/**` + `packages/horology/tests/{mainspring-barrel,balance-escapement-chronometry}.test.ts` + `packages/horology/vitest.stryker.config.ts`. **`Track A ∩ Track B = ∅`** (`0` merge conflicts in either order!).
3. **Phase 25B (`feat/wave-25-track-c`, Sole Integrator off post-25A `main`):** Wire `packages/horology/src/index.ts` (`0` `TS2308`), expand `Q-01` `103 -> 105` shards (`horology-mainspring-barrel`, `horology-chronometry-escapement`), wire `52 -> 52` `EVALUATE_HOROLOGY_FITS` additive chronometry RPC (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls), mount contextual `[hidden]` `horo-chronometry-controls` in `horology-panel.ts` (`0.0000%` drift on `01`–`27`), update `shop-catalogs-v1.json` (mandatory two-pass refresh) + `OR-14` (`716 -> 724` / `33`), update `OR-18` (`73 -> 75` `EQ-HORO-010`/`EQ-HORO-011`, `"1.14.0"`, `24/24`), add E2E (`55 -> 56`) + Layer 2 Script `28` (`119 -> 123`, `4/4 PROVED_FAIL`, `27/27` historical dirs untouched) -> Dual `@jay` + `@hamilton` Sign-Off.
4. **Stage Close (`chore/wave-25-close` -> tag `v1.14.0`):** Uniform `1.13.0 -> 1.14.0` bump, uncontended desktop `npm run verify`, `manual:audit` (`24/24`, `75` `EQ-*`, `"1.14.0"`), `Q-02`, live 2-vCPU CI `105`-shard `Q-01` run (`105/105 <= 38.0 min`, `0` `RuntimeError`s, ALL `6/6` floors `60/50/42/41/61/46` PASS + confirm `@sjcad/horology` multi-step lift for Wave 26!), live 3-OS `E-02` parity (`5.18.6-sjcad.3`), fresh desktop cached corpora, Layer 2 `01`–`28` (`123/123`), uncontended `bench --check-regression` vs `v1.13.0` (`c78836e`, `25/25 PASS`, `P-11 <= 1.0 ms`), Dual `@jay` + `@hamilton` Sign-Off -> merge & cut annotated tag **`v1.14.0`**.

### 6.3 Proposed `ADR 037` Outline for Adams (`@adams`)

1. **Title:** `ADR 037: Wave 25 (v1.14.0) Architecture — [Stage 0A per A21], Option B Horology Mainspring Torque/Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench (52->52 RPCs, 0 main.ts/viewport Edits, Trap H1–H5, 0.0000% Drift on 27/27 Goldens), Unconditional @sjcad/cam 42%->46% Q-01 Ratchet (60/50/42/41/61/46) & 103->105 Pure-TS Shards, OR-14 (716->724 / 33) & OR-18 Manual Sync (73->75 EQ-*, "1.14.0")`
2. **Context & Empirical Pre-ADR Reconciliations:** Lock `v1.13.0` (`c78836e`) ground truth (`P-18 = 489,961 B`, `103/103` `Q-01` `@sjcad/cam 48.89%`, `HG-3` `18,000 vph` vs `wrist-28k8` `28,800 vph`, `MainspringBarrelParams` collision avoidance, `horo-part-kind` zero-drift mount).
3. **Decisions:**
   - §1 Stage 0A `P-18` Reclamation (`A21`) & No Stage 0B (`+0 B` Frozen WASM)
   - §2 `Q-01` `@sjcad/cam 42% -> 46%` Ratchet (`60/50/42/41/61/46`) & `Q-04` Hold/Split (`A21`) (Phase 25A Track A)
   - §3 Headless Option B Pure-TS Horology Chronometry (`mainspring-barrel.ts`, `balance-escapement-chronometry.ts`, `Trap H1`–`Trap H5`, Phase 25A Track B, `Track A ∩ Track B = ∅`)
   - §4 Full-Stack Integration (`103 -> 105` Shards, `52 -> 52` RPCs, `0` `main.ts`/`viewport` edits, Contextual Zero-Drift `HorologyPanel`, `OR-14` `716 -> 724` / `33`, `OR-18` `73 -> 75`, E2E `55 -> 56`, Layer 2 Script `28` `119 -> 123`, Phase 25B Track C)
   - §5 Staged Wave 25 Execution Topology & Mandatory Dual Sign-Off (`@jay` + `@hamilton` Brief `H21`)
   - §6 Queued Next Wave (`v1.15.0`) + `@sjcad/horology` Multi-Step Upward `Q-01` Ratchet Unlock.
