# R31 — Wave 28 (`v1.17.0`) Research Specification: Option D (`@sjcad/horology`) — Watch-Case O-Ring Gland Squeeze & Thermal/Extrusion Sealing Mechanics (`EQ-HORO-012`) and Automatic Winding Rotor / Magic-Lever & Reverser-Wheel Efficiency Bench (`EQ-HORO-013`, `Trap H7`–`Trap H12`), `@sjcad/assembly` & `@sjcad/leather` `Q-01` Ratchet Alignment, `110 -> 112`-Shard Pure-TS Fleet (`123 -> 125` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`), Zero-Drift Contextual UI (`30/30` Historical Goldens Untouched), `OR-14` (`740 -> 750` / `33`), and `OR-18` Manual Sync (`79 -> 81` `EQ-*`, `"1.17.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-13`
- **Target Release:** **Wave 28 (`v1.17.0`)** — branched cleanly off `origin/main` `510d556` (annotated tag **`v1.16.0`**, integrated code `53b64c2` + uniform version bump `6436176` + Wave 27 Stage Close)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `horology` precision profile `1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #3: Mechanical Horology — `HG-1` watch case [middle, bezel, crown, caseback], `HG-2` gear pair, `HG-3` 16.5L mechanical caliber; `OR-01`–`OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 037`](../decisions/037-wave-25-v1-14-architecture.md) *(Wave 25 `@sjcad/horology` chronometry precedent & `HorologyPanel` `[hidden]` mount)*, [`ADR 039`](../decisions/039-wave-27-v1-16-architecture.md) *(Wave 27 `v1.16.0` baseline)*, [`R30`](R30-wave-27-v1-16-scope.md) *(Wave 27 research structure)*, and [`2026-12-13-53b64c2-summary.json`](../benchmarks/mutation/2026-12-13-53b64c2-summary.json) *(live 2-vCPU CI `110/110` `Q-01` benchmark, run `49133055285`)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 28 `P-18` / `P-01` / `P-11` headroom & metrology audit, binary **Stage 0A (`MANDATORY` vs `SKIP`)** and **Stage 0B (`NO STAGE 0B` — frozen WASM)** verdicts, binding 6-package `Q-01` ratchet verdicts (`@sjcad/assembly 61% -> 64%`, `@sjcad/leather 44% -> 45%`, `shardStats` wall-time timer fix), `Q-04` `10`-group hold vs split verdict, independent IEEE-754 double-precision cross-verification of every `EQ-HORO-012`/`EQ-HORO-013` formula & `Trap H7`–`Trap H12`, and **Binding Brief `H24`** (`docs/analysis/A24-wave-28-p18-headroom-and-v1-17-metrology.md`). All interfaces, unbarreled Track B subfolder barrels, and `shop-catalogs-v1.json` static select/preset offloads below are **100% Stage-0A-agnostic**.
- **Status:** **READY FOR `@hamilton` (`A24` / Brief `H24`) AND `@adams` (`ADR 040` + Wave 28 Manifest & Track Briefs)**

---

## 1. Executive Recommendation & Empirical `v1.16.0` Ground-Truth Audit

### 1.1 Verified `v1.16.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w28-plan`)

Every baseline metric, SHA, file path, line number, symbol count, and test assertion below was audited directly against live `/tmp/sjcad-w28-plan` files (`origin/main` `510d556`, annotated tag `v1.16.0`, integrated code `53b64c2`, uniform version bump `6436176`):

| Dimension | Verified `v1.16.0` (`510d556` / `53b64c2` / `6436176`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`) | `docs/handoffs/CURRENT-STATE.md:5,17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`489,376 B <= 490,000 B` Target** (`0 B` diff vs C `libbrotlienc.so.1`; **`10,624 B` reserve** vs `500,000 B`, `-624 B` below Target across strictly `3` `.js` assets: `cad.worker-BJw9qExX.js 335,338 B`, `index-C-lYmAev.js 131,165 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,116,643 B`** (`101` top-level keys, `0` rogue keys, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,717 B`; **`P-01 = 359.87 ms <= 380 ms` Target** (`-114.40 ms` / `-24.1%` vs `v1.15.0`!) | `docs/handoffs/CURRENT-STATE.md:12,17`, live audit of `packages/app/public/knowledge/shop-catalogs-v1.json` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 458.986 ms <= 475.0 ms`; `P-09 = 2,808.89 fps`; `P-10 = 95.43 fps`; **`P-11 = 1.00 ms <= 1.00 ms` Hard Watch** (`face 0.94 ms`, `edge 1.00 ms` — watch item for `@hamilton` `A24`, `0` AST violations in `18` `HOT_RAYCAST_METHODS`); `P-12 = 0.153 GB`; `P-13 = 0` leaks; `P-17 = 0`; `S-05 = 3.361 ms` (`med 2.606 ms`); `S-06 = 7.415 ms` | `docs/handoffs/CURRENT-STATE.md:17`, `docs/prompts/NEXT-CHAT.md:16,28` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,341 / 1,341`** Vitest (`223` files: `kernel 64/414`, `interchange 37/162`, `leather 28/164`, `horology 20/82`, `assembly 11/56`, `cam 18/108`, `app 45/355`); Combined Headless **`90.86%`** lines / `81.82%` branches / `96.10%` funcs (`@sjcad/horology 91.56%`, `@sjcad/assembly 93.09%` `+0.96 pp`); `@sjcad/app` Tier-A **`94.90%`** / `86.13%` / `88.60%` | `docs/handoffs/CURRENT-STATE.md:9,14` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`58 / 58`** Playwright E2E tests (`36` spec files, `3.8m`); **`131 / 131`** Layer 2 hands-on steps across **`30 / 30`** scripts (`01`–`30`, Script `30` `4/4 PROVED_FAIL`, `maxDiff = 0.2114% <= 0.50%`, `0.0000% (0 px)` on `26-01`..`30-04`, `0` hooks, `29/29` historical golden dirs untouched in Wave 27) | `docs/handoffs/CURRENT-STATE.md:10-11`, live audit of `packages/app/e2e/` & `packages/app/handson/scripts/` |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`607`** files / **`10`** disjoint groups (`scripts/run-lint.mjs:22-87`, desktop cap `<= 10` at `L146` / CI `=== 4`) in **`10.06 s`** bench / **`9.87 s`** warm (`< 10.80 s` target, `< 10.60 s` watch, Max RSS `1.292 GiB`); `domain-horology-asm` holds **`76` `.ts` files** (`47` horology + `29` assembly) | `scripts/run-lint.mjs:22-87,146`, `docs/handoffs/CURRENT-STATE.md:13`, live file count |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49133055285`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49133055285) @ `53b64c2`: **`110 / 110`** PASS attempt 1, **`123`** pure modules (`106` Ph. 2A + `17` Ph. 1), **`19`** split files, **`101,817`** mutants, **`0`** `RuntimeError`s, **max shard `26.20 min <= 38.0 min`** (`leather-stitching-engines`), combined **`53.25%`** (`+0.54 pp`), floors **`60 / 50 / 44 / 59 / 61 / 47`**: `kernel 60.62%`, `interchange 51.66%`, **`leather 46.77%` (`2nd` consecutive zero-drift run, `killed`-only `45.1125%`, `TO = 276`)**, **`horology 61.15%` (`4` shards / `7` pure modules, `3rd` zero-drift run, `killed = 1,567`, `TO = 4` [`0.1557%`], `killed`-only `60.9965%`, `M/TO = 13.82×` @ `59%`)**, **`assembly 67.19%` (`+4.66 pp`!, `6` shards, `killed`-only `64.9612%`, `TO = 132`)**, `cam 48.90%` | `docs/benchmarks/mutation/2026-12-13-53b64c2-summary.json`, `scripts/run-mutation-summary.mjs:15-174`, `.github/workflows/mutation.yml:1,12,426-445,699` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1503-1774`), incl. `EVALUATE_HOROLOGY_FITS` (`L1705`); **`740`** `OR-14` entries / **`33`** prefixes in `packages/app/public/knowledge/hover-help-v1.json` (`38` `horo-*` entries at `L714-904`, `0` `horo-case-*`/`horo-rotor-*`; runtime loader `packages/app/src/ui/hover-help.ts`); **`79`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`11` `EQ-HORO-001`..`EQ-HORO-011`, `"platformVersion": "1.16.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`26 / 26`** `manual:audit` (`dist/manual.html = 475,159 B`) | `packages/app/src/worker/protocol.ts:1030-1162,1503-1774`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json:1-5`, `packages/app/tests/manual-science-audit.test.ts:386,389` |
| **Empirical `@sjcad/horology` & `HorologyPanel` Gap Audit (Zero Duplication Proof)** | Direct scan of all `25` `.ts` files (`305` unique exported symbols) in `packages/horology/src/**` and `packages/app/src/ui/horology-panel.ts` (`763` LOC) confirmed: (1) `watch-case-builder.ts` builds 3D OCCT B-Rep watch-case geometry (`Ø40.0 mm` case / `Ø36.65 mm` bore for `HG-1`/`HG-3`) with **ZERO** elastomer O-ring gland squeeze, Poisson stretch thinning, thermal/swell fill, extrusion gap, or depth-rating math; (2) `chronometry/mainspring-barrel.ts` (`706` LOC) provides `analyzeMainspringBarrel()`, `STANDARD_GRAVITY_M_PER_S2` (`9.80665`), `NMM_PER_GFMM` (`9.80665e-3`), `GFMM_PER_NMM`, and `MainspringBarrelAnalysis`, while **ZERO** automatic winding rotor inertia/centroid, bearing stiction/shock, Magic-Lever pawl-skip, or reverser-wheel TPD engines exist; (3) **`packages/horology/vitest.stryker.config.ts:12-20`** uses an explicit `7`-file array (NOT a glob!), requiring `2` new test paths appended in Track B; (4) `w25-horology-chronometry.test.ts:110` pins exact string `"const isChrono = kind === 'chronometry-bench';"` in `horology-panel.ts:411`, which Track C MUST preserve verbatim! | Live audit of `packages/horology/{src/**,vitest.stryker.config.ts}`, `packages/app/src/ui/horology-panel.ts`, `packages/app/tests/w25-horology-chronometry.test.ts:110` |

### 1.2 Executive Recommendation (Owner-Locked Wave 28 Flagship & Vertical Rotation)

**Lock Owner-Approved Option D (`@sjcad/horology`) — Watch-Case O-Ring Gland Squeeze & Automatic Winding Rotor / Magic-Lever Bench (`v1.17.0`, `EQ-HORO-012`, `EQ-HORO-013`, `Trap H7`–`Trap H12`)** as Wave 28's primary flagship vertical, completing the exact 3-vertical rotation **`W26 Leather -> W27 Industrial Machinery -> W28 Mechanical Horology`**:

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3` -> `NO STAGE 0B`), Acyclic Zero-OCCT Isolation & `+0 B` App JS in Track B:**
   Create two cohesive, 100% pure IEEE-754 TypeScript modules inside two new unbarreled subfolders — **`packages/horology/src/sealing/`** and **`packages/horology/src/winding/`** — with zero OCCT imports, zero DOM/Three.js/storage imports (`ADR 012`), zero runtime `@sjcad/kernel` imports, and zero edits to `packages/horology/src/index.ts` until Phase 28B Track C (guaranteeing **`+0 B` App JS in Track B**):
   - **Engine 1 — `packages/horology/src/sealing/case-oring-gland.ts`** (`EQ-HORO-012`, `Q-01` shard `horology-case-oring-gland`, `<= 540 LOC`):
     - Watch-case O-ring gland squeeze for `'axial-caseback'`, `'radial-crown-stem'`, and `'radial-crystal'` configurations.
     - Exact finite-strain Poisson stretch-induced cross-section thinning $d_{\text{eff}} = d_0 (1 + \varepsilon_\theta)^{-\nu}$ (explicitly documenting both nearly incompressible elastomer $\nu = 0.495$ and the exact incompressible volume-conserving limit $\nu = 0.50 \implies d_{\text{eff}} = d_0 / \sqrt{1 + \varepsilon_\theta}$), catching false-pass static squeeze and negative-squeeze open-gap leaks (`Trap H7`).
     - Exact Pappus toroidal volume & volumetric gland fill across **both hot and cold thermal differential expansion extremes** (`NBR`, `FKM`, `EPDM`, `Silicone` vs `316L`, `Ti-5`, `Brass C360`, `Bronze CuSn8`, `18k Gold`) + fluid/grease swell $s_V$, flagging `> 85%` overfill / `> 90%` severe hydraulic-lock overfill and sub-$T_{\min}$ / low-squeeze cold contraction (`Trap H8`).
     - Gent (1958) modulus, Lindley (1967) line load & Hertzian contact pressure $p_{c0}$, self-energized sealing margin $\Delta p_{\text{margin}}$, first-principles continuum lip-shear extrusion gap check $\Pi_{\text{ext}}$ / $SF_{\text{ext}}$ (`Trap H9`), caseback screw-preload / crown-stem rotational drag torque, analytical **ATM / Bar depth-rating pre-screening classification** (`unrated`, `3-atm-30m`, `5-atm-50m`, `10-atm-100m`, `20-atm-200m`, `30-atm-300m-plus`) carrying mandatory **`CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`**, and **`K-08 3×` deterministic LF-only Markdown & JSON calculation sheet output**.
   - **Engine 2 — `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts`** (`EQ-HORO-013`, `Q-01` shard `horology-automatic-rotor`, `<= 550 LOC`):
     - Composite 3-region oscillating weight (central hub disk + carrier web sector + heavy peripheral rim arc in `Tungsten 18.0`, `22k Gold`, `Platinum 950`, `Brass C360`, `316L Steel`): exact mass $m_{\text{tot}}$, static first moment $M_1$, center-of-mass eccentricity $r_{\text{cm}}$, polar moment of inertia $I$, and max gravitational torque $\tau_{\text{grav,max}} = M_1 \cdot \text{NMM\_PER\_GFMM}$ (**reusing `STANDARD_GRAVITY_M_PER_S2`, `NMM_PER_GFMM`, `GFMM_PER_NMM`, and `MainspringBarrelAnalysis` / `analyzeMainspringBarrel()` directly from `../chronometry/mainspring-barrel.js` with zero duplicated barrel math!**, `Trap H10`).
     - Ball-bearing vs jeweled sleeve-bushing pivot friction torque $\tau_{\text{brg}}$, stiction dead-zone tilt angle $\phi_{\min}$, minimum gear reduction $i_{\min}$, and zero-torque / friction-exceeds-gravity stall detection (`Trap H11`).
     - Magic-Lever (eccentric cam + dual push/pull pawls, hard geometric pawl-skip guard $2 e_{\text{cam}} \le p_{\text{pw}}$) vs bidirectional twin-reverser vs unidirectional freewheel clutch efficiency, dead-angle hysteresis capture factor $\kappa_{\text{dead}}$, ideal vs effective Turns-Per-Day ($\text{TPD}_{\text{eff}}$), and **wrist-acceleration dynamic torque, free-rotor angular acceleration $\alpha_{\text{rotor}}$, revolutions-to-full-wind $N_{\text{rotor,full}}$ & active-wear hours-to-full-wind** (`Trap H12`).
     - **Shock / Radial Bearing Load Safety Factor ($SF_{\text{bearing,shock}}$)** under configurable drop-shock deceleration ($G_{\text{shock}} = 5{,}000\text{ g}$ default vs static radial bearing load rating $C_{0r}$), plus **`K-08 3×` deterministic LF-only Markdown & JSON calculation sheets** (both standalone rotor and combined Case + Rotor Workbench sheets).
   - **Unbarreled Track B Subfolder Barrels & Explicit Stryker Config Append:**
     - `packages/horology/src/sealing/index.ts` and `packages/horology/src/winding/index.ts` stay unbarreled from `packages/horology/src/index.ts` during Phase 28A Track B (**`+0 B` App JS!**).
     - Track B appends `'tests/sealing/case-oring-gland.test.ts'` and `'tests/winding/automatic-rotor-and-magic-lever.test.ts'` directly to **`packages/horology/vitest.stryker.config.ts:12-20`** (`7 -> 9` explicit test files; zero overlap with Track A!).

2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, `0.0000%` Drift on ALL `30/30` Historical Goldens (`01`–`30`):**
   - Mirror Wave 25's exact additive pattern on existing **`EVALUATE_HOROLOGY_FITS` (`protocol.ts:1705`)**: add optional `caseRotor?: HorologyCaseRotorRequestParams` to `HorologyFitsRequestParams` (`L1080`) and optional `caseRotor?: HorologyCaseRotorPayload` to `HorologyFitsPayload` (`L1162`).
   - Direct live audit of `main.ts:2689-2694` (`onEvaluateFits`) and `cad-client.ts:667-669` (`evaluateHorologyFits`) proves both forward `HorologyFitsRequestParams` and store `{ fitsResult: res }` opaquely with **zero Three.js/WebGL calls** -> **`0` lines edited in `main.ts`, `cad-client.ts`, and `viewport/**`**!
   - Mount contextual `[hidden]` `data-testid="horo-case-rotor-controls"` inside `HorologyPanel` Tab 1 (`horology-panel.ts:471`, right after `this.#chronoControlsEl`), revealed **ONLY** when `horo-part-kind === 'case-rotor-bench'`, guaranteeing **`0.0000%` pixel drift across ALL `30 / 30` historical Layer 2 golden dirs (`01`–`30`)**!

3. **Wave 29 & Wave 30 Sequenced Roadmap Context (Concise):**
   - **Wave 29 (`v1.18.0`) — Option A (`@sjcad/leather`, Owner Rank #1):** Wet-molding negative-mold stretch compensation, gusset corner-dart stress relief & saddle-stitch thread-tension balance (`EQ-LEATH-016`, `EQ-LEATH-017`, `Trap L11`–`L16`, `StudioDrawer` `[hidden]` mount, `52 -> 52` RPCs, advancing `LG-3`/`LG-4` once owner wet-stretch coupons from `MEASUREMENT-KIT.md` Test 4 are measured or default-calibrated).
   - **Wave 30 (`v1.19.0`) — Option C (`@sjcad/cam`, Owner Rank #2):** High-speed trochoidal/adaptive slot milling, radial chip thinning (`RCTF`), corner engagement spike guard, endmill deflection & chatter stability lobe diagram (`SLD`) (`EQ-CAM-014`, `EQ-CAM-015`, `Trap C1`–`C6`, `CamPanel` `[hidden]` mount, aligned with incoming Haas/Tormach CNC mill arrival and live `shardStats` telemetry on `cam-backplot-b`).

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 28 (`v1.17.0`) Multi-Vertical Evaluation Matrix (Owner Lock on Option D)

| Evaluation Criterion | **Option D (`@sjcad/horology`, OWNER-LOCKED W28):** Watch-Case O-Ring Gland Squeeze & Automatic Winding Rotor / Magic-Lever Bench | **Option A (`@sjcad/leather`, Queued W29):** Wet-Molding Negative-Mold Compensation, Gusset Corner-Dart Stress & Saddle-Stitch Balance | **Option C (`@sjcad/cam`, Queued W30):** Trochoidal Slot Milling, RCTF, Corner Spike, Endmill Deflection & Chatter SLD Bench |
| :--- | :--- | :--- | :--- |
| **Owner Vertical Rotation (`OWNER-INPUTS` §1)** | **Exact 3-vertical cadence:** `W26 Leather -> W27 Machinery -> W28 Horology` (3 waves since W25 Horology). | Rank #1 (Leather), shipped only 2 waves ago (`W26`); cleanly queued for **Wave 29 (`v1.18.0`)**. | Rank #2 (Machinery/CAM); Industrial Machinery just shipped `W27`; cleanly queued for **Wave 30 (`v1.19.0`)**. |
| **Golden Project & Shop Alignment (`OWNER-INPUTS` §2, §5)** | Closes **`HG-1`** watch-case sealing/depth pre-screening & **`HG-3` (automatic)** rotor/barrel/shock coupling directly to W25 `analyzeMainspringBarrel()`. | Advances active shop **`LG-3`/`LG-4`** (20T/40T clickers, Cobra Class 4); awaits owner wet-stretch test (`MEASUREMENT-KIT.md` Test 4). | Aids Bridgeport (`MG-2`/`MG-3`) deflection/power, but primary trochoidal/SLD value targets incoming CNC mill (`TODO-OWNER`). |
| **Zero-Duplication & `TS2308` Cleanliness** | **100% verified:** `0` existing O-ring or rotor engines in `25` horology files; reuses `NMM_PER_GFMM` & `MainspringBarrelAnalysis`; **`0` `TS2308` collisions (`61` new vs `305` existing)**. | Verified clean (`EQ-LEATH-016`/`017`, `Trap L11`–`L16`), minor conceptual adjacency to `squish-solver`/`gusset-builder`. | Verified clean (`EQ-CAM-014`/`015`, `Trap C1`–`C6`), adjacent to `milling-25d`/`tool-library`. |
| **Zero-`main.ts`-Edit RPC & UI Mount** | **`52 -> 52` RPCs** (`EVALUATE_HOROLOGY_FITS`), `HorologyPanel` Tab 1 `[hidden]` (`40.9 KB` panel), **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`**, **`0` extra WebGL draw calls**, **`0.0000%` drift on `30/30` goldens**. | `StudioDrawer` (`95.3 KB`) via `BUILD_LEATHER_PATTERN`, `52 -> 52` RPCs, `[hidden]` controls. | `CamPanel` Tab 1 via `GENERATE_CAM_TOOLPATH`/`POST_PROCESS`, `52 -> 52` RPCs, heavier overlay/SVG footprint. |
| **Projected `P-18` Br11 JS *(Unverified — needs spike)* & WASM** | **LIGHTEST (`~+2.8–4.4 KB` gross Br11 JS**, `+0 B` WASM frozen -> `NO STAGE 0B`); `6` selects + presets offloaded to `shop-catalogs-v1.json` (`+0 B` prod JS). | Moderate (`~+3.3–5.1 KB` gross Br11 JS, `+0 B` WASM); benefits from W28 `studio-drawer.ts` compaction first. | Heaviest (`~+3.8–5.6 KB`, risk cap `~+7.5 KB` Br11 JS, `+0 B` WASM). |
| **`Q-01` Fleet Balance & Health** | **BEST:** Expands leanest horology fleet **`4 -> 6` shards** (`110 -> 112` total, `123 -> 125` pure modules); strongest repo `M/TO = 13.82×` (`0.16%` TO); keeps `@sjcad/leather` drift-free for `44% -> 45%` ratchet! | Expands `21 -> 23` shards; watch `leather-stitching-engines` (`26.20 min` fleet max). | Expands largest non-kernel/int fleet `23 -> 25` shards (`cam-backplot-b` watch). |
| **License & IP Hygiene** | **100% Clean** — textbook Gent/Lindley/Pappus/Poisson/Newtonian mechanics, `sourceTag: 'reference-default'` + owner overrides, explicit `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, **zero** ISO 22810 / DIN 8310 / ISO 3601 / Parker / NIHS tables. | 100% Clean. | 100% Clean (zero VoluMill proprietary IP). |
| **Verdict** | **SELECTED & OWNER-LOCKED — Wave 28 (`v1.17.0`)** | **Queued — Wave 29 (`v1.18.0`)** | **Queued — Wave 30 (`v1.19.0`)** |

### 2.2 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift UI Mount (`30 / 30` Historical Goldens `01`–`30` Locked)

Direct codebase audit of live `/tmp/sjcad-w28-plan` files establishes an exact architectural proof that Option D requires **literally `0` lines edited in `main.ts`, `cad-client.ts`, and `viewport/**`** and produces **`0.0000%` pixel drift across ALL `30 / 30` historical golden scripts (`01`–`30`)**:

1. **Opaque Worker Pass-Through (`main.ts:2689-2694`, `cad-client.ts:667-669`):**
   - `main.ts:2689-2694`: `onEvaluateFits: (params) => runValidatedTask(setHorologyErr, validateHorologyFitsInput(params), () => runHorologyTask(() => workerClient.evaluateHorologyFits(params), (res) => ({ fitsResult: res })))`.
   - `cad-client.ts:667-669`: `evaluateHorologyFits(params: HorologyFitsRequestParams)` forwards `{ type: 'EVALUATE_HOROLOGY_FITS', params }` verbatim and returns `HorologyFitsPayload` verbatim.
   - `validateHorologyFitsInput(params)` (`horology-panel.ts:160-178`) lives inside `horology-panel.ts`! Extending `validateHorologyFitsInput(params)` to also validate `params.caseRotor` when `params.caseRotor?.enabled` is true (calling pure `validateHorologyCaseRotorInput(params.caseRotor)`) validates every case/rotor field cleanly with **zero edits to `main.ts`**!
   - `onEvaluateFits` never calls `viewport` -> **`0` extra WebGL draw calls** and **`P-13 = 0`** (pure-TS worker handler allocates zero OCCT shapes).
2. **Exhaustive Scan of ALL `30 / 30` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **exactly `3` historical scripts** open `horology-panel`:
   - `11-w7-horology-workbench.handson.ts`: uses default `horo-part-kind = 'watch-wheel'` (`L27-31`), then Tab 2 (`horo-tab-jewels`) and Tab 3 (`horo-tab-hg2`).
   - `15-w12-realism-and-leather-knowledge.handson.ts`: selects `horo-part-kind = 'watch-complete'` (`L61-64`).
   - `28-w25-horology-chronometry.handson.ts`: toggles `horo-part-kind` between `'chronometry-bench'` and `'watch-wheel'` (`L34, L136`).
   - All other `27` scripts (`01`–`10`, `12`–`14`, `16`–`27`, `29`–`30`) **never** open `horology-panel`!
   - Mounting `#caseRotorControlsEl` (`data-testid="horo-case-rotor-controls"`) with `hidden = true` and `style.display = 'none'` right after `this.#chronoControlsEl` (`horology-panel.ts:471`), revealed ONLY when `horo-part-kind === 'case-rotor-bench'`, guarantees **`0.0000%` pixel drift across ALL `30 / 30` historical golden directories (`01`–`30`)**!
   - **Critical Wave 25 Regression Guard:** `packages/app/tests/w25-horology-chronometry.test.ts:110` asserts exact substring `"const isChrono = kind === 'chronometry-bench';"` in `horology-panel.ts`! Track C MUST keep that exact line verbatim at `horology-panel.ts:411` and add `const isCaseRotor = kind === 'case-rotor-bench';` immediately after it.

### 2.3 Cross-Cutting Wave 28 Scope Alignment (`Q-01`, `Q-04`, `P-18`, `P-11` — Final Binding Locks by `@hamilton` `A24`)

1. **`Q-01` Fleet Ratchets & Telemetry Alignment (Phase 28A Track A, adjudicated by `@hamilton` `A24`):**
   - **`@sjcad/assembly` (`61%` -> Candidate `64%`, `+3 pp`):** Live `110`-shard CI run `49133055285` (`2026-12-13-53b64c2-summary.json:267-303`) verified **`67.19%`** (`+4.66 pp` surge across `6` shards / `5,922` scored mutants: `killed = 3,847`, `timeout = 132`, `killed`-only **`64.9612%`**, `M/TO = 1.43×` @ `64%`; sync anchors: `packages/assembly/stryker.config.json:30` & `w11-group-q-tools.test.ts:527`).
   - **`@sjcad/leather` (`44%` -> Candidate `45%`, `+1 pp`):** Live CI run `49133055285` (`L154-232`) verified **`46.77%`** on its **2nd consecutive zero-drift live CI run** (`killed = 7,518`, `timeout = 276`, `killed`-only **`45.1125%`**, `M/TO = 1.07×` @ `45%`; sync anchors: `packages/leather/stryker.config.json:57` & `w11-group-q-tools.test.ts:525,1545`).
   - **`@sjcad/horology` (`59%` — HOLD during Wave 28):** Live CI is `61.15%` (`killed = 1,567`, `TO = 4`, `M/TO = 13.82×`); hold `"break": 59` (`packages/horology/stryker.config.json:29`) while expanding `4 -> 6` shards in Track C (`110 -> 112` shards, `123 -> 125` pure modules, `106 -> 108` Ph. 2A modules), enabling a safe `59% -> 61%/62%` ratchet in Wave 29!
   - **Zero Urgent Shard Splits & Optional `shardStats` Wall-Time Timer Fix:** Fleet max shard dropped to **`26.20 min <= 38.0 min`** (`11.80 min` margin!), so **zero** shard splits are needed in Track A. Adding wall-time capture (`durationSeconds` / `shardStats`) in `.github/workflows/mutation.yml:632-695` & `scripts/run-mutation-summary.mjs` (`+0 B` `P-18`) is cleanly scoped to Track A if locked by `A24`.
2. **`Q-04` ESLint `10`-Group Watch (`A24` Verdict):** At `v1.16.0`, `Q-04` ran `10.06 s` bench / `9.87 s` warm (`< 10.80 s` target, `< 10.60 s` watch) across `607` files / `10` groups; `domain-horology-asm` currently holds `76` `.ts` files (`47` horology + `29` assembly) and Wave 28 adds `6` horology `.ts` files (`76 -> 82`). Defer binding **HOLD `10` groups vs split `domain-horology-asm` (`10 -> 11`)** verdict to `@hamilton` `A24`.
3. **`P-18` Headroom & `P-11` Hover-Pick Guard (`A24` Verdict):** At `v1.16.0`, App JS is **`489,376 B`** (`624 B` below `490,000 B` Target, `10,624 B` reserve vs `500,000 B`), `P-01 = 359.87 ms`, and `P-11 = 1.00 ms` (`edge 1.00 ms`, `face 0.94 ms`). Option D projects **`~+2.8–4.4 KB` gross Br11 JS** *(Unverified — needs spike)* — easily absorbed by Stage 0A if `@hamilton` `A24` locks **Mandatory Sequential Stage 0A** (`W28-R1a` externalizing Wave 27's newly bundled `@sjcad/assembly/src/mechanisms/` catalogs + cold worker/UI compaction while strictly protecting `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms` Target & `shop-catalogs-v1.json <= 1,260,000 B` / `P-01 <= 380 ms`). **`NO STAGE 0B REQUIRED` (`+0 B` frozen WASM)**.

---

## 3. Exact Headless `@sjcad/horology` Architecture, Public TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/horology` | `packages/horology/src/sealing/case-oring-gland.ts` | `[NEW]` *(Ph. 28A Track B)* | Pure-TS `EQ-HORO-012` watch-case O-ring gland squeeze, Poisson stretch-induced cross-section thinning (`Trap H7`), Pappus toroidal volume & hot/cold thermal differential expansion + fluid-swell fill (`Trap H8`), Gent (1958) modulus, Lindley (1967) Hertzian contact, self-energized sealing margin & continuum lip-shear extrusion gap (`Trap H9`), ATM/Bar pre-screening tier with `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, caseback clamping/crown drag, and `K-08 3×` LF-only Markdown/JSON calc sheet. `<= 540 LOC`, `0` OCCT imports, `0` runtime `@sjcad/kernel` imports, `0` `TS2308` collisions. |
| `@sjcad/horology` | `packages/horology/src/sealing/index.ts` | `[NEW]` *(Ph. 28A Track B)* | Subfolder barrel ONLY re-exporting `./case-oring-gland.js` (`packages/horology/src/index.ts` stays untouched in Track B -> **`+0 B` App JS**!). |
| `@sjcad/horology` | `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts` | `[NEW]` *(Ph. 28A Track B)* | Pure-TS `EQ-HORO-013` composite 3-region oscillating weight mass/centroid/inertia/gravitational torque (`Trap H10`), ball-bearing vs jewel-sleeve pivot friction, stiction angle $\phi_{\min}$ & stall detection (`Trap H11`), Magic-Lever eccentric cam pawl-skip vs bidirectional twin-reverser vs unidirectional clutch efficiency & dead-angle TPD inflation (`Trap H12`), direct coupling to `analyzeMainspringBarrel()` + `STANDARD_GRAVITY_M_PER_S2`/`NMM_PER_GFMM`/`GFMM_PER_NMM` from `../chronometry/mainspring-barrel.js`, wrist-acceleration dynamic torque/revolutions-to-full-wind, drop-shock radial bearing load $SF_{\text{bearing,shock}}$, combined Case+Rotor Workbench presets, and `K-08 3×` LF-only Markdown/JSON calc sheets. `<= 550 LOC`, `0` OCCT imports, `0` `TS2308` collisions. |
| `@sjcad/horology` | `packages/horology/src/winding/index.ts` | `[NEW]` *(Ph. 28A Track B)* | Subfolder barrel ONLY re-exporting `./automatic-rotor-and-magic-lever.js` (`+0 B` App JS in Track B!). |
| `@sjcad/horology` | `packages/horology/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 28A Track B)* | Append `'tests/sealing/case-oring-gland.test.ts'` and `'tests/winding/automatic-rotor-and-magic-lever.test.ts'` to explicit `7`-file `include` array at `L12-20` (`7 -> 9`; required because `@sjcad/horology` uses an explicit list rather than a glob; zero overlap with Track A!). |
| `@sjcad/horology` | `packages/horology/tests/sealing/case-oring-gland.test.ts` | `[NEW]` *(Ph. 28A Track B)* | Pure-TS Node Vitest suite (`0` OCCT imports) verifying `EQ-HORO-012`, `Trap H7`–`Trap H9`, negative-squeeze open-gap edge case, hot `> 90%` overfill & cold `-30°C` contraction extremes, ATM/Bar tier classification & `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, `K-08 3×` LF-only Markdown/JSON determinism, `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| `@sjcad/horology` | `packages/horology/tests/winding/automatic-rotor-and-magic-lever.test.ts` | `[NEW]` *(Ph. 28A Track B)* | Pure-TS Node Vitest suite (`0` OCCT imports) verifying `EQ-HORO-013`, `Trap H10`–`Trap H12`, live `analyzeMainspringBarrel()` `wrist-28k8` slipping-bridle coupling (`NMM_PER_GFMM` parity `<= 1e-12`), zero-eccentricity / high-friction stall edge cases, wrist-accel $\alpha_{\text{rotor}}$ & full-wind hours, `5,000 g` shock bearing load $SF_{\text{bearing,shock}}$, `K-08 3×` determinism, `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| `Q-01` / `Q-04` | `packages/assembly/stryker.config.json`, `packages/leather/stryker.config.json`, `[conditional per A24]` `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 28A Track A)* | Lock `@hamilton` `A24` binding `Q-01` upward ratchets (`assembly 61% -> <A24>`, `leather 44% -> <A24>`), optional `shardStats` wall-time timer fix, and `Q-04` group verdict. **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/horology` & `Q-01` | `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 28B Track C)* | Wire `export * from './sealing/index.js';` & `export * from './winding/index.js';` right after `packages/horology/src/index.ts:91` (`0` `TS2308` collisions verified across all `61` symbols!); append `"src/sealing/case-oring-gland.ts"` & `"src/winding/automatic-rotor-and-magic-lever.ts"` after `packages/horology/stryker.config.json:24` (holding `L29` `"break": 59`); register `horology-case-oring-gland` & `horology-automatic-rotor` across `run-mutation-summary.mjs:127`, `mutation.yml:1,12,445,699`, and `w11-group-q-tools.test.ts` (`110 -> 112` shards, `106 -> 108` Ph. 2A modules, `123 -> 125` total pure modules). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 28B Track C)* | Add `HorologyCaseRotorRequestParams` & `HorologyCaseRotorPayload` and optional `caseRotor?` on `HorologyFitsRequestParams` (`protocol.ts:1080`) & `HorologyFitsPayload` (`L1162`) (**`52 -> 52` unchanged `WorkerRequest` variants at `L1503-1774`!**); add `evaluateHorologyCaseRotorForWorker()` right after `cad.worker.ts:5203` & wire inside `handleEvaluateHorologyFits` (`L5255`) using `requireWorkerPresets().horologyCaseRotorPresets` (`L7595`). **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls, `P-13 = 0`!** |
| `@sjcad/app` | `packages/app/src/ui/horology-panel.ts`, `packages/app/src/styles.css` | `[EDIT]` *(Ph. 28B Track C)* | Extend `HorologyPartSelectKind` (`L67`) with `'case-rotor-bench'`; add pure `validateHorologyCaseRotorInput` & `formatCaseRotorSummary` (called from `validateHorologyFitsInput` at `L160-178` so `main.ts:2692` validates automatically with `0` edits!); mount `[hidden]` `data-testid="horo-case-rotor-controls"` right after `this.#chronoControlsEl` (`L471`); preserve exact `const isChrono = kind === 'chronometry-bench';` at `L411`; sync `horo-case-cord-dia-mm` & `horo-case-ext-gap-mm` in `#syncUnit` (`L570-587`, `0.000 µm` `mm`/`µm`/`in` parity); render `f.caseRotor` readout + `horo-case-rotor-sheet-preview` (`L713`); Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports); optional `.horo-case-rotor-controls[hidden]` helper alongside `styles.css:3759-3780`. |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 28B Track C)* | Append `{ value: 'case-rotor-bench', label: 'Case O-Ring Sealing & Automatic Rotor Bench' }` to `uiSelectOptions['horo-part-kind']`; add `6` new `uiSelectOptions` arrays (`horo-case-rotor-preset`, `horo-case-seal-orientation`, `horo-case-elastomer`, `horo-rotor-alloy`, `horo-rotor-mechanism`, `horo-rotor-bearing`) + `workerPresets.horologyCaseRotorPresets` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`); insert `10` lexicographic `OR-14` entries (`740 -> 750`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w27-machinery-mechanisms-bench,w28-horology-case-rotor-bench,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w28-horology-case-rotor-bench}.spec.ts`, `packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts`, `docs/handson/scripts/31-w28-horology-case-rotor-bench.md`, `docs/manual/{README,05-horology-gears-fits-and-kinematics,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 28B Track C)* | Relax `w27-machinery-mechanisms-bench.test.ts:146` (`toBeGreaterThanOrEqual(740)`); new `w28-horology-case-rotor-bench.test.ts` locking `750/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport` edits, `0.000 µm` parity, & `K-08 3×` determinism; `OR-18` `79 -> 81` (`EQ-HORO-012`/`EQ-HORO-013`, `"1.17.0"`, preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, `26 -> 27` `manual:audit`); Playwright E2E (`58 -> 59`) + `hover-help.spec.ts:210-214`; Layer 2 Script `31` (`131 -> 135`, `4/4 PROVED_FAIL`, `0` hooks, **`30/30` historical golden dirs `01`–`30` untouched!**). |

### 3.2 Exact Pure-TS Contracts — Engine 1 (`packages/horology/src/sealing/case-oring-gland.ts`, `EQ-HORO-012`, Canonical IEEE-754 `mm`, `N`, `MPa`, `°C`)

Verified **`0` `TS2308` collisions** across all **`61` proposed exported symbols** (`31` in Engine 1 + `30` in Engine 2) against all **`305` existing live exports** across all `25` files in `packages/horology/src/**`:

```ts
export type HorologySealingErrorCode =
  | 'INVALID_ORING_GEOMETRY'
  | 'INVALID_ELASTOMER_PARAMS'
  | 'INVALID_GLAND_PARAMS'
  | 'INVALID_STRETCH_RANGE'
  | 'INVALID_HYDROSTATIC_PARAMS';

/** Dedicated pure-TS domain error for Wave 28 watch-case sealing (keeps `iso-286.ts` untouched). */
export class HorologySealingError extends RangeError {
  readonly code: HorologySealingErrorCode;

  constructor(code: HorologySealingErrorCode, message: string) {
    super(message);
    this.name = 'HorologySealingError';
    this.code = code;
  }
}

export type SealingSourceTag = 'reference-default' | 'owner-measured';

export type ORingGlandOrientation = 'axial-caseback' | 'radial-crown-stem' | 'radial-crystal';

export type ElastomerCompoundId = 'fkm-70a' | 'nbr-70a' | 'nbr-60a' | 'epdm-70a' | 'silicone-70a';

export type WatchCaseAlloyId = 'steel-316l' | 'titanium-gr5' | 'brass-c360' | 'bronze-cusn8' | 'gold-18k';

export type WaterResistanceScreeningTier =
  | 'unrated'
  | '3-atm-30m'
  | '5-atm-50m'
  | '10-atm-100m'
  | '20-atm-200m'
  | '30-atm-300m-plus';

export type ORingSqueezeStatus = 'ok' | 'under-squeezed' | 'over-squeezed' | 'no-contact-leak';

export type ORingFillStatus =
  | 'ok'
  | 'overfill-above-85pct'
  | 'severe-overfill-above-90pct'
  | 'hydraulic-lock-collision';

export type ORingColdStatus =
  | 'ok'
  | 'low-cold-squeeze'
  | 'below-elastomer-tmin'
  | 'below-elastomer-tmin-and-low-squeeze';

export type ORingExtrusionStatus = 'ok' | 'warning-low-margin' | 'extrusion-blowout-fail';

export const CASE_SEALING_NON_CERTIFICATION_DISCLAIMER =
  'Analytical engineering pre-screening only (classical continuum elasticity & reference-default elastomer properties) — NOT an ISO 22810, ISO 6425, or DIN 8310 accredited water-resistance certification. Verify physical watch cases via calibrated dry-vacuum and wet-pressure proof testing.';

export const REFERENCE_AMBIENT_TEMP_C = 23.0;
export const SEAWATER_DENSITY_KG_PER_M3 = 1025.0;
export const FRESHWATER_DENSITY_KG_PER_M3 = 1000.0;
export const DEFAULT_EXTRUSION_LIP_INDEX_LIMIT = 0.12;

export interface ElastomerCompoundSpec {
  readonly id: ElastomerCompoundId;
  readonly label: string;
  readonly nominalShoreA: number;
  readonly poissonRatio: number; // reference-default 0.495 (nearly incompressible; 0.500 = exact incompressible)
  readonly linearCtePerK: number; // K^-1
  readonly minServiceTempC: number;
  readonly maxServiceTempC: number;
  readonly defaultFluidSwellFraction: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

export interface WatchCaseAlloySpec {
  readonly id: WatchCaseAlloyId;
  readonly label: string;
  readonly linearCtePerK: number; // K^-1
  readonly elasticModulusMpa: number;
  readonly sourceTag: 'reference-default';
}

export interface WatchCaseORingGlandInput {
  readonly orientation: ORingGlandOrientation;
  /** Unstretched O-ring cord cross-section diameter d_0 in mm (> 0). */
  readonly cordDiameterMm: number;
  /** Unstretched O-ring inner diameter D_i0 in mm (> 0). */
  readonly ringInnerDiameterMm: number;
  /** Installed O-ring inner seating diameter D_i,inst in mm (> 0; groove ID for axial or stem root for radial). */
  readonly installedInnerDiameterMm: number;
  /** Compressed gland height / groove depth h_g in mm (> 0). */
  readonly glandDepthMm: number;
  /** Gland groove width w_g in mm (> 0). */
  readonly glandWidthMm: number;
  /** Bottom gland fillet corner radius r_f in mm (>= 0, must satisfy 2*r_f < min(w_g, h_g)). */
  readonly cornerFilletRadiusMm?: number | undefined;
  readonly elastomerId: ElastomerCompoundId;
  readonly caseAlloyId: WatchCaseAlloyId;
  /** Optional owner-measured elastomer overrides (flips sourceTag -> 'owner-measured'). */
  readonly measuredShoreA?: number | undefined;
  readonly measuredElasticModulusMpa?: number | undefined;
  readonly measuredPoissonRatio?: number | undefined;
  readonly measuredFluidSwellFraction?: number | undefined;
  /** Peak hot service temperature in deg C (default 60 deg C). */
  readonly hotServiceTempC?: number | undefined;
  /** Minimum cold service temperature in deg C (default -10 deg C). */
  readonly coldServiceTempC?: number | undefined;
  /** Target analytical water-resistance depth H in meters (>= 0). */
  readonly targetDepthM: number;
  /** Fluid density mode (default 'seawater' 1025 kg/m^3). */
  readonly fluidKind?: 'seawater' | 'freshwater' | undefined;
  /** Optional hydrostatic proof-test multiplier k_test >= 1.0 (default 1.0). */
  readonly testPressureMultiplier?: number | undefined;
  /** Mating radial/axial extrusion clearance gap g_ext in mm (> 0). */
  readonly extrusionGapMm: number;
  /** Optional owner override for continuum lip-shear index limit Pi_ext,crit (default 0.12). */
  readonly extrusionIndexLimit?: number | undefined;
  /** Axial caseback fastener / dry-air internal test parameters. */
  readonly casebackScrewCount?: number | undefined; // default 6
  readonly casebackScrewNominalDiaMm?: number | undefined; // default 1.2
  readonly nutFactorK?: number | undefined; // default 0.20
  readonly internalDryTestBar?: number | undefined; // default 5.0
  /** Dynamic elastomer-on-steel friction coefficient for radial crown-stem drag (default 0.18). */
  readonly dynamicFrictionCoeff?: number | undefined;
}

export interface WatchCaseORingGlandResult {
  readonly orientation: ORingGlandOrientation;
  readonly elastomerId: ElastomerCompoundId;
  readonly caseAlloyId: WatchCaseAlloyId;
  readonly sourceTag: SealingSourceTag;
  readonly disclaimer: string;
  readonly circumferentialStretchFraction: number;
  readonly effectiveCordDiameterMm: number;
  readonly incompressibleCordDiameterMm: number; // exact d_0 / sqrt(1 + eps_theta) reference
  readonly naiveSqueezeFraction: number;
  readonly effectiveSqueezeFraction: number;
  readonly coldEffectiveSqueezeFraction: number;
  readonly ringVolumeAmbientMm3: number;
  readonly ringVolumeInstalledMm3: number;
  readonly ringVolumeHotMm3: number;
  readonly glandVolumeAmbientMm3: number;
  readonly glandVolumeHotMm3: number;
  readonly dryGlandFillFraction: number;
  readonly hotGlandFillFraction: number;
  readonly elasticModulusMpa: number;
  readonly shearModulusMpa: number;
  readonly compressionLineLoadNPerMm: number;
  readonly contactBandWidthMm: number;
  readonly dryContactStressMpa: number;
  readonly hydrostaticPressureMpa: number;
  readonly hydrostaticPressureBar: number;
  readonly selfEnergizedContactStressMpa: number;
  readonly contactSealingMarginMpa: number;
  readonly extrusionLipIndex: number;
  readonly criticalExtrusionPressureMpa: number;
  readonly extrusionSafetyFactor: number;
  readonly maxAnalyticalSafeBar: number;
  readonly analyticalRatingTier: WaterResistanceScreeningTier;
  readonly gasketSeatingForceN: number;
  readonly internalSeparationForceN: number;
  readonly totalCasebackClampForceN: number;
  readonly perScrewPreloadN: number;
  readonly perScrewTorqueNmm: number;
  readonly crownStemDragTorqueNmm: number;
  readonly squeezeStatus: ORingSqueezeStatus;
  readonly fillStatus: ORingFillStatus;
  readonly coldStatus: ORingColdStatus;
  readonly extrusionStatus: ORingExtrusionStatus;
  readonly stretchWarning: boolean;
  readonly stretchCritical: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical LF-only zero-timestamp Markdown calculation sheet. */
  readonly calculationSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical JSON report. */
  readonly reportJson: string;
}

export interface WatchCaseORingSweepPoint {
  readonly depthM: number;
  readonly hydrostaticPressureMpa: number;
  readonly contactSealingMarginMpa: number;
  readonly extrusionSafetyFactor: number;
  readonly passed: boolean;
}

export interface WatchCaseORingSweepResult {
  readonly baseResult: WatchCaseORingGlandResult;
  readonly samples: readonly WatchCaseORingSweepPoint[];
  readonly maxPassingDepthM: number;
}

export const ELASTOMER_COMPOUND_CATALOG: Readonly<Record<ElastomerCompoundId, ElastomerCompoundSpec>> = /* ... */;
export const WATCH_CASE_ALLOY_CATALOG: Readonly<Record<WatchCaseAlloyId, WatchCaseAlloySpec>> = /* ... */;

export function computeGentYoungsModulusMpa(shoreA: number): number;
export function computeHydrostaticPressureMpa(
  depthM: number,
  fluidKind?: 'seawater' | 'freshwater',
  testPressureMultiplier?: number,
): number;
export function classifyWaterResistanceScreeningTier(
  maxAnalyticalSafeBar: number,
  gatesPassed: boolean,
): WaterResistanceScreeningTier;
export function analyzeWatchCaseORingGland(input: WatchCaseORingGlandInput): WatchCaseORingGlandResult;
export function evaluateWatchCaseORingDepthSweep(
  input: WatchCaseORingGlandInput,
  depthsM?: readonly number[],
): WatchCaseORingSweepResult;
export function renderCaseORingGlandMarkdown(
  result: Omit<WatchCaseORingGlandResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;
export function serializeCaseORingGlandJson(
  result: Omit<WatchCaseORingGlandResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;
```

### 3.3 Exact Pure-TS Contracts — Engine 2 (`packages/horology/src/winding/automatic-rotor-and-magic-lever.ts`, `EQ-HORO-013`, Canonical IEEE-754 `mm`, `g`, `N·mm`, `rad/s²`)

```ts
import {
  GFMM_PER_NMM,
  NMM_PER_GFMM,
  STANDARD_GRAVITY_M_PER_S2,
  analyzeMainspringBarrel,
  type MainspringBarrelAnalysis,
  type MainspringBarrelInput,
} from '../chronometry/mainspring-barrel.js';
import {
  analyzeWatchCaseORingGland,
  type WatchCaseORingGlandInput,
  type WatchCaseORingGlandResult,
} from '../sealing/case-oring-gland.js';

export type HorologyWindingErrorCode =
  | 'INVALID_ROTOR_GEOMETRY'
  | 'INVALID_BEARING_PARAMS'
  | 'INVALID_WINDING_MECHANISM'
  | 'INVALID_BARREL_COUPLING'
  | 'INVALID_SHOCK_PARAMS';

/** Dedicated pure-TS domain error for Wave 28 automatic winding (keeps `iso-286.ts` untouched). */
export class HorologyWindingError extends RangeError {
  readonly code: HorologyWindingErrorCode;

  constructor(code: HorologyWindingErrorCode, message: string) {
    super(message);
    this.name = 'HorologyWindingError';
    this.code = code;
  }
}

export type WindingSourceTag = 'reference-default' | 'owner-measured';

export type RotorAlloyId = 'tungsten-heavy-18' | 'gold-22k' | 'platinum-950' | 'brass-c360' | 'steel-316l';

export type RotorBearingKind = 'ball-bearing' | 'sleeve-bushing';

export type AutomaticWindingMechanismKind =
  | 'magic-lever'
  | 'bidirectional-reverser'
  | 'unidirectional-clutch';

export type CaseRotorWorkbenchPresetId =
  | 'dive-200m-magic-lever'
  | 'dress-50m-twin-reverser'
  | 'tool-300m-crown-stem'
  | 'unidirectional-90deg-desk'
  | 'brass-stall-trap-demo';

export const DEFAULT_WRIST_ACCEL_G = 0.5;
export const DEFAULT_DROP_SHOCK_G = 5000.0;
export const DEFAULT_WRIST_CADENCE_REV_PER_HOUR = 120.0;

export interface RotorAlloySpec {
  readonly id: RotorAlloyId;
  readonly label: string;
  readonly densityGPerCm3: number;
  readonly sourceTag: 'reference-default';
}

export interface RotorBearingSpec {
  readonly id: RotorBearingKind;
  readonly label: string;
  readonly frictionCoeff: number;
  readonly pitchRadiusMm: number;
  /** Static radial load rating C_0r in N for 5,000 g drop-shock safety factor check. */
  readonly staticRadialLoadRatingN: number;
  readonly sourceTag: 'reference-default';
}

export interface CompositeRotorGeometryInput {
  readonly boreRadiusMm: number;
  readonly hubOuterRadiusMm: number;
  readonly hubThicknessMm: number;
  readonly hubAlloyId: RotorAlloyId;
  readonly webOuterRadiusMm: number; // inner radius of heavy outer rim (R_in)
  readonly webThicknessMm: number;
  readonly webAlloyId: RotorAlloyId;
  readonly rimOuterRadiusMm: number; // R_out
  readonly rimThicknessMm: number;
  readonly rimAlloyId: RotorAlloyId;
  /** Sector half-angle theta_s in degrees in (0, 180] (90 deg = full semicircle; 180 deg = zero-eccentricity disk). */
  readonly sectorHalfAngleDeg: number;
  readonly measuredRimDensityGPerCm3?: number | undefined;
}

export interface CompositeRotorMassProperties {
  readonly hubMassG: number;
  readonly webMassG: number;
  readonly rimMassG: number;
  readonly totalMassG: number;
  readonly staticFirstMomentGmm: number; // M_1 = sum(m_i * r_cm,i)
  readonly centroidEccentricityMm: number; // r_cm = M_1 / m_tot
  readonly momentOfInertiaGmm2: number; // I_tot
  readonly maxGravitationalTorqueNmm: number; // M_1 * NMM_PER_GFMM
  readonly maxGravitationalTorqueGfmm: number; // === M_1 (exact SI identity!)
}

export interface MagicLeverStageInput {
  readonly camEccentricityMm: number; // e_cam
  readonly pawlWheelPitchRadiusMm: number; // R_pw
  readonly pawlWheelTeeth: number; // Z_pw
  readonly downstreamGearRatio: number; // i_downstream
  readonly dropBacklashFraction?: number | undefined; // alpha_drop default 0.35
  readonly camPawlEfficiency?: number | undefined; // default 0.85
}

export interface ReverserStageInput {
  readonly totalGearRatio: number; // i_auto
  readonly clutchEfficiency?: number | undefined; // default 0.78 bidirectional, 0.88 unidirectional
  readonly reversalDeadAngleDeg?: number | undefined; // default 15 deg bidirectional, 14 deg unidirectional
}

export interface AutomaticRotorWindingInput {
  readonly rotor: CompositeRotorGeometryInput;
  readonly bearingKind: RotorBearingKind;
  readonly measuredBearingFrictionCoeff?: number | undefined;
  readonly measuredBearingRadiusMm?: number | undefined;
  readonly measuredBearingStaticLoadRatingN?: number | undefined;
  readonly mechanismKind: AutomaticWindingMechanismKind;
  readonly magicLever?: MagicLeverStageInput | undefined;
  readonly reverser?: ReverserStageInput | undefined;
  /** Downstream gear-stage efficiencies (default [0.92, 0.92] Magic Lever; [0.92, 0.92, 0.92, 0.92] twin reverser). */
  readonly stageEfficiencies?: readonly number[] | undefined;
  /** Representative wrist oscillation sweep angle theta_swing in deg (default 180 deg; 90 deg desk wear). */
  readonly wristSwingAngleDeg?: number | undefined;
  /** Dynamic wrist translational acceleration in g (default 0.50 g). */
  readonly wristAccelerationG?: number | undefined;
  /** Active wear wrist rotor cadence in rev/h for full-wind time estimate (default 120 rev/h). */
  readonly wristCadenceRevPerHour?: number | undefined;
  /** Drop-shock peak deceleration in g for radial bearing load check (default 5000 g). */
  readonly dropShockG?: number | undefined;
  /** Design torque margin multiplier S_tau for i_min calculation (default 1.25). */
  readonly targetTorqueMargin?: number | undefined;
  /** Direct Wave 25 EQ-HORO-010 barrel coupling (either pre-analyzed, raw input, or explicit scalar fallback). */
  readonly barrelAnalysis?: MainspringBarrelAnalysis | undefined;
  readonly barrelInput?: MainspringBarrelInput | undefined;
  readonly explicitBarrelTorqueNmm?: number | undefined;
  readonly explicitUsableTurns?: number | undefined;
  readonly explicitBarrelToCenterRatio?: number | undefined;
}

export interface AutomaticRotorWindingResult {
  readonly mechanismKind: AutomaticWindingMechanismKind;
  readonly bearingKind: RotorBearingKind;
  readonly sourceTag: WindingSourceTag;
  readonly massProperties: CompositeRotorMassProperties;
  readonly bearingFrictionTorqueNmm: number;
  readonly targetBarrelTorqueNmm: number;
  readonly totalReductionRatio: number;
  readonly trainEfficiency: number;
  readonly mechanicalTorqueEfficiency: number;
  readonly directionalCaptureFactor: number; // 1.0 bidirectional / magic-lever; 0.5 unidirectional
  readonly reversalDeadAngleDeg: number;
  readonly deadAngleCaptureFactor: number; // kappa_dead in [0, 1]
  readonly effectiveOscillatoryEfficiency: number;
  readonly pawlPitchMm: number | null;
  readonly pawlSkip: boolean;
  readonly rotorLoadTorqueNmm: number;
  readonly deliveredBarrelTorqueNmm: number;
  readonly windTorqueSafetyFactor: number;
  readonly stalled: boolean;
  readonly stictionDeadZoneAngleDeg: number | null; // phi_min; null when stalled
  readonly minRequiredReductionRatio: number; // Infinity when net rotor torque <= 0
  readonly barrelTurnsPer24h: number;
  readonly idealTurnsPerDay: number;
  readonly effectiveTurnsPerDay: number;
  readonly rotorRevsToFullWind: number;
  readonly estimatedHoursToFullWind: number;
  readonly wristAccelTorqueNmm: number;
  readonly peakRotorAngularAccelRadPerS2: number;
  readonly shockRadialBearingLoadN: number;
  readonly bearingShockSafetyFactor: number;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical LF-only Markdown calculation sheet. */
  readonly calculationSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical JSON report. */
  readonly reportJson: string;
}

export interface CaseRotorWorkbenchInput {
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly sealing: WatchCaseORingGlandInput;
  readonly winding: AutomaticRotorWindingInput;
}

export interface CaseRotorWorkbenchResult {
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly sealing: WatchCaseORingGlandResult;
  readonly winding: AutomaticRotorWindingResult;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical LF-only combined Markdown engineering sheet. */
  readonly benchSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical combined JSON report. */
  readonly reportJson: string;
}

export const ROTOR_ALLOY_CATALOG: Readonly<Record<RotorAlloyId, RotorAlloySpec>> = /* ... */;
export const ROTOR_BEARING_CATALOG: Readonly<Record<RotorBearingKind, RotorBearingSpec>> = /* ... */;
export const CASE_ROTOR_WORKBENCH_PRESETS: Readonly<Record<CaseRotorWorkbenchPresetId, CaseRotorWorkbenchInput>> = /* ... */;

export function computeCompositeRotorMassProperties(
  input: CompositeRotorGeometryInput,
): CompositeRotorMassProperties;
export function analyzeAutomaticRotorWinding(
  input: AutomaticRotorWindingInput,
): AutomaticRotorWindingResult;
export function evaluateCaseRotorWorkbench(input: CaseRotorWorkbenchInput): CaseRotorWorkbenchResult;
export function renderAutomaticRotorMarkdown(
  result: Omit<AutomaticRotorWindingResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;
export function serializeAutomaticRotorJson(
  result: Omit<AutomaticRotorWindingResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;
export function renderCaseRotorBenchMarkdown(
  result: Omit<CaseRotorWorkbenchResult, 'benchSheetMarkdown' | 'reportJson'>,
): string;
export function serializeCaseRotorBenchJson(
  result: Omit<CaseRotorWorkbenchResult, 'benchSheetMarkdown' | 'reportJson'>,
): string;
```

### 3.4 Undo/Redo Model, Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`) & Zero-Drift `HorologyPanel` Contract (`@sjcad/app`)

1. **Undo/Redo & Memory Hygiene Model:**
   - All O-ring gland sealing analyses and automatic rotor / Magic-Lever winding evaluations execute as **100% pure, stateless, off-thread Worker computations** routed through existing **`EVALUATE_HOROLOGY_FITS` (`protocol.ts:1705`, `cad.worker.ts:8906`)**.
   - Mutates **zero** document features or undo/redo history entries, allocates **zero** OCCT WASM handles (`P-13 = 0`), and emits **zero** Three.js WebGL draw calls (`0` edits to `viewport/**`).
2. **Exact Additive `protocol.ts` Interfaces (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1503-1774`):**
   - Extend `HorologyFitsRequestParams` (`protocol.ts:1068-1080`, right after `L1079` `chronometry?`) with:
     `readonly caseRotor?: HorologyCaseRotorRequestParams | undefined;`
   - Extend `HorologyFitsPayload` (`protocol.ts:1082-1162`, right after `L1161` `chronometry?`) with:
     `readonly caseRotor?: HorologyCaseRotorPayload | undefined;`
   - Exact compact payloads:
     ```ts
     export interface HorologyCaseRotorRequestParams {
       readonly enabled: true;
       readonly presetId: CaseRotorWorkbenchPresetId;
       readonly orientation: ORingGlandOrientation;
       readonly elastomerId: ElastomerCompoundId;
       readonly targetDepthM: number;
       readonly cordDiameterMm: number;
       readonly extrusionGapMm: number;
       readonly rotorAlloyId: RotorAlloyId;
       readonly mechanismKind: AutomaticWindingMechanismKind;
       readonly bearingKind: RotorBearingKind;
     }

     export interface HorologyCaseRotorPayload {
       readonly presetId: CaseRotorWorkbenchPresetId;
       readonly analyticalRatingTier: WaterResistanceScreeningTier;
       readonly effectiveSqueezePct: number;
       readonly coldEffectiveSqueezePct: number;
       readonly hotGlandFillPct: number;
       readonly extrusionSafetyFactor: number;
       readonly contactSealingMarginMpa: number;
       readonly sealingPassed: boolean;
       readonly rotorTotalMassG: number;
       readonly rotorCentroidMm: number;
       readonly rotorInertiaGmm2: number;
       readonly maxGravitationalTorqueNmm: number;
       readonly windTorqueSafetyFactor: number;
       readonly stictionDeadZoneAngleDeg: number | null;
       readonly stalled: boolean;
       readonly pawlSkip: boolean;
       readonly effectiveTurnsPerDay: number;
       readonly rotorRevsToFullWind: number;
       readonly bearingShockSafetyFactor: number;
       readonly windingPassed: boolean;
       readonly allPassed: boolean;
       readonly disclaimer: string;
       readonly warnings: readonly string[];
       readonly benchSheetMarkdown: string;
     }
     ```
3. **Exact Zero-Drift `HorologyPanel` Contextual Mount (`packages/app/src/ui/horology-panel.ts`):**
   - Extend `HorologyPartSelectKind` (`L67`): `export type HorologyPartSelectKind = HorologyPartKind | 'chronometry-bench' | 'case-rotor-bench';`.
   - Extend `validateHorologyFitsInput` (`L160-178`): if `params.caseRotor?.enabled`, return `validateHorologyCaseRotorInput(params.caseRotor)` if invalid (so `main.ts:2692` validates automatically with **`0` edits to `main.ts`**!).
   - Preserve exact string `const isChrono = kind === 'chronometry-bench';` at `L411` (required by `w25-horology-chronometry.test.ts:110`!) and add `const isCaseRotor = kind === 'case-rotor-bench';` right after it, toggling `setDisplayVisible(this.#caseRotorControlsEl, isCaseRotor)` and disabling `this.#buildPartBtn` when `isChrono || isCaseRotor`.
   - Mount `this.#caseRotorControlsEl` (`data-testid="horo-case-rotor-controls"`, initialized `hidden = true` & `style.display = 'none'`) in `this.#gearsPane` right after `this.#chronoControlsEl` (`L471`).
   - Sync both `horo-case-cord-dia-mm` and `horo-case-ext-gap-mm` inside `#syncUnit` (`L570-587`, guaranteeing **`0.000 µm` `mm` / `µm` / `in` round-trip parity!**).
   - Render `f.caseRotor` readout (`data-testid="horo-case-rotor-status"`) and deterministic Markdown preview (`data-testid="horo-case-rotor-sheet-preview"`) inside `render()` (`L713`), keeping strictly `type`-only imports from `@sjcad/horology` (`L11-18`, Single-Side Worker Guard clean!).

---

## 4. Governing Physics, IEEE-754 Worked Examples (`EQ-HORO-012`, `EQ-HORO-013`), `Trap H7`–`Trap H12`, `Q-01`, `OR-14` & `OR-18`

### 4.1 Exact Governing Equations & Machine-Verified IEEE-754 Binary64 Reference Numbers

All numerical reference values below were computed directly in IEEE-754 double precision (`binary64`, $g_0 = 9.80665\text{ m/s}^2$, $\rho_{\text{sw}} = 1025\text{ kg/m}^3$, $T_0 = 23^\circ\text{C}$) and coupled directly to Wave 25's exact `analyzeMainspringBarrel()` (`mainspring-barrel.ts:471-619`) for `wrist-28k8` with slipping bridle (`bridleKind: 'slipping-bridle'`, `slippingBridleRatio: 0.90` $\implies$ $N_{\text{usable}} = \mathbf{6.851592014\text{ turns}}$, uncapped peak $\mathbf{5.250824358\text{ N}\cdot\text{mm}}$, slip torque $\tau_{\text{barrel}} = \mathbf{4.725741922\text{ N}\cdot\text{mm}}$, `barrelToCenterRatio` $= 75/12 = \mathbf{6.25\text{ h/turn}}$, $N_{\text{barrel,24h}} = \mathbf{3.840000\text{ turns/day}}$, kinematic reserve $\mathbf{42.822450\text{ h}}$):

#### `EQ-HORO-012` — Watch-Case O-Ring Gland Squeeze, Poisson Stretch Thinning, Hot/Cold Thermal-Swell Fill & Hydrostatic/Extrusion Mechanics
1. **Circumferential Stretch & Exact Poisson Cross-Section Thinning (`Trap H7`):**
   $$\varepsilon_\theta = \frac{D_{i,\text{inst}} - D_{i0}}{D_{i0}}, \qquad d_{\text{eff}} = d_0 \, (1 + \varepsilon_\theta)^{-\nu}, \qquad d_{\text{eff,incomp}} = \frac{d_0}{\sqrt{1 + \varepsilon_\theta}} \;\;(\nu = 0.50)$$
   $$\varepsilon_{\text{naive}} = \frac{d_0 - h_g}{d_0}, \qquad \varepsilon_{\text{eff}} = \frac{d_{\text{eff}} - h_g}{d_{\text{eff}}}$$
   *(Derivation: under uniaxial hoop extension $\lambda_\theta = 1 + \varepsilon_\theta$ of an isotropic elastomer with lateral Poisson ratio $\nu$, isotropic transverse contraction yields $\lambda_r = \lambda_z = \lambda_\theta^{-\nu}$, so cross-sectional area scales as $A_{\text{eff}} / A_0 = \lambda_\theta^{-2\nu}$. At the incompressible limit $\nu = 0.50$, $d_{\text{eff}} = d_0 / \sqrt{1 + \varepsilon_\theta}$ conserves volume identically at finite strain; `reference-default` $\nu = 0.495$ models real lightly compressible elastomers while also exposing `incompressibleCordDiameterMm` for direct cross-check. Static squeeze window: $[15\%, 30\%]$; dynamic crown-stem window: $[8\%, 18\%]$; stretch warning $> 5\%$, critical $> 8\%$, reject $\varepsilon_\theta < -3\%$ or $> 35\%$.)*
2. **Pappus Toroidal Volume, Hot Thermal-Swell Gland Fill & Cold Thermal Contraction (`Trap H8`):**
   $$V_{\text{ring},0} = \frac{\pi^2}{4} d_0^2 (D_{i0} + d_0), \qquad V_{\text{ring,inst}} = V_{\text{ring},0} (1 + \varepsilon_\theta)^{1 - 2\nu}$$
   $$V_{\text{ring,hot}} = V_{\text{ring,inst}} \big(1 + 3\alpha_{\text{elast}}\Delta T_{\text{hot}} + s_V\big), \qquad A_{\text{gland},0} = w_g h_g - \left(2 - \frac{\pi}{2}\right) r_f^2$$
   $$V_{\text{gland},0} = \pi D_{g,\text{mean}} A_{\text{gland},0}, \qquad V_{\text{gland,hot}} = V_{\text{gland},0} \big(1 + 3\alpha_{\text{case}}\Delta T_{\text{hot}}\big), \qquad \Phi_{\text{dry}} = \frac{V_{\text{ring,inst}}}{V_{\text{gland},0}}, \quad \Phi_{\text{hot}} = \frac{V_{\text{ring,hot}}}{V_{\text{gland,hot}}}$$
   $$d_{\text{eff,cold}} = d_{\text{eff}} \big(1 + \alpha_{\text{elast}} \Delta T_{\text{cold}}\big), \qquad h_{g,\text{cold}} = h_g \big(1 + \alpha_{\text{case}} \Delta T_{\text{cold}}\big), \qquad \varepsilon_{\text{eff,cold}} = \frac{d_{\text{eff,cold}} - h_{g,\text{cold}}}{d_{\text{eff,cold}}}$$
   *(Hot fill cap $\Phi_{\text{hot}} \le 85\%$ PASS; $(85\%, 90\%]$ `'overfill-above-85pct'`; $> 90\%$ `'severe-overfill-above-90pct'`; $\ge 100\%$ `'hydraulic-lock-collision'`. Cold gate enforces $\varepsilon_{\text{eff,cold}} \ge \varepsilon_{\min}$ and $T_{\text{cold}} \ge T_{\min,\text{elast}}$.)*
3. **Gent (1958) Modulus, Lindley (1967) Hertzian Contact, Self-Energized Margin, Continuum Lip-Shear Extrusion & ATM Pre-Screening (`Trap H9`):**
   $$E_{\text{Gent}}(S_A) = \frac{0.0981\,(56 + 7.62336\,S_A)}{0.137505\,(254 - 2.54\,S_A)}\;[\text{MPa}], \qquad G = \frac{E}{2(1 + \nu)}, \qquad \Delta P = \frac{k_{\text{test}}\,\rho_{\text{fluid}}\,g_0\,H}{10^6}\;[\text{MPa}]$$
   $$f_{\text{line}} = E\,d_{\text{eff}}\left(1.25\,\varepsilon_{\text{eff}}^{3/2} + 50\,\varepsilon_{\text{eff}}^6\right)\;(\varepsilon_{\text{eff}} > 0;\; 0 \text{ if } \varepsilon_{\text{eff}} \le 0), \qquad b_c = \sqrt{\frac{2\,f_{\text{line}}\,d_{\text{eff}}(1 - \nu^2)}{\pi E}}, \qquad p_{c0} = \frac{2 f_{\text{line}}}{\pi b_c}$$
   $$p_{c,\text{eff}} = p_{c0} + \frac{\nu}{1 - \nu}\Delta P, \qquad \Delta p_{\text{margin}} = p_{c,\text{eff}} - \Delta P, \qquad \Pi_{\text{ext}} = \frac{\Delta P}{E}\frac{g_{\text{ext}}}{d_{\text{eff}}}, \qquad P_{\text{ext,crit}} = \Pi_{\text{ext,crit}}\,E\,\frac{d_{\text{eff}}}{g_{\text{ext}}}, \qquad SF_{\text{ext}} = \frac{P_{\text{ext,crit}}}{\Delta P}$$
   $$P_{\max,\text{safe}} = \min\!\left(\frac{P_{\text{ext,crit}}}{1.5},\; \frac{p_{c0}(1 - \nu)}{1 - 2\nu}\right), \qquad F_{\text{gasket}} = f_{\text{line}}\,\pi(D_{i,\text{inst}} + d_{\text{eff}}), \qquad F_{\text{sep}} = \Delta P_{\text{int}}\frac{\pi}{4}(D_{i,\text{inst}} + d_{\text{eff}})^2$$
   $$F_{\text{screw}} = \frac{F_{\text{gasket}} + F_{\text{sep}}}{N_s}, \qquad T_{\text{screw}} = K_{\text{nut}} d_{\text{nom}} F_{\text{screw}}, \qquad T_{\text{crown,drag}} = \mu_{\text{dyn}} \big(f_{\text{line}}\pi D_{\text{inst}}\big)\frac{D_{\text{inst}}}{2}$$

- **Exact Healthy Reference Case 1 (`200 m` Axial Dive Caseback, FKM 70A, 316L, $d_0=0.80$, $D_{i0}=31.0$, $D_{\text{inst}}=31.93$ [`+3.0%`], $h_g=0.62$, $w_g=1.05$, $r_f=0.08$, $T_{\text{hot}}=60^\circ\text{C}$, $T_{\text{cold}}=-10^\circ\text{C}$, $s_V=4\%$, $g_{\text{ext}}=0.05\text{ mm}$, `6 × 1.2 mm` screws, `5 bar` dry internal test):**
  - $d_{\text{eff}} = \mathbf{0.788380\text{ mm}}$ ($d_{\text{eff,incomp}} = 0.788263\text{ mm}$), $\varepsilon_{\text{naive}} = 22.500000\%$, $\varepsilon_{\text{eff}} = \mathbf{21.357714\%}$, $\varepsilon_{\text{eff,cold}} = \mathbf{20.982022\%}$.
  - $\Phi_{\text{dry}} = \mathbf{74.787686\%}$, $\Phi_{\text{hot}} = \mathbf{78.967177\%} \le 85\%$; $E = \mathbf{5.520507\text{ MPa}}$, $G = \mathbf{1.846323\text{ MPa}}$, $f_{\text{line}} = \mathbf{0.557633\text{ N/mm}}$, $w_{\text{contact}} = \mathbf{0.391281\text{ mm}}$, $p_{c0} = \mathbf{1.814553\text{ MPa}}$.
  - $\Delta P_{200\text{m}} = \mathbf{2.010363\text{ MPa}}$ (`20.1036 bar`), $p_{c,\text{eff}} = \mathbf{3.785107\text{ MPa}}$, $\Delta p_{\text{margin}} = \mathbf{1.774743\text{ MPa}}$, $P_{\text{ext,crit}} = \mathbf{10.445416\text{ MPa}}$, $SF_{\text{ext}} = \mathbf{5.195785}$, `maxAnalyticalSafeBar = 69.6361 bar` -> **`'30-atm-300m-plus'` PASS!**
  - $F_{\text{gasket}} = \mathbf{57.317846\text{ N}}$, $F_{\text{sep}} = \mathbf{420.381377\text{ N}}$, $F_{\text{clamp}} = \mathbf{477.699222\text{ N}}$, $F_{\text{screw}} = \mathbf{79.616537\text{ N}}$, $T_{\text{screw}} = \mathbf{19.107969\text{ N}\cdot\text{mm}}$.
- **Exact Healthy Reference Case 2 (`200 m` Radial Crown-Stem Seal, FKM 70A, 316L, $d_0=0.50$, $D_{i0}=1.95$, $D_{\text{inst}}=2.00$ [`+2.564103%`], $h_g=0.42$, $w_g=0.68$, $r_f=0.05$, $g_{\text{ext}}=0.04\text{ mm}$, $\mu_{\text{dyn}}=0.18$):**
  - $d_{\text{eff}} = \mathbf{0.493773\text{ mm}}$, $\varepsilon_{\text{eff}} = \mathbf{14.940661\%}$ (`[8%, 18%]` dynamic window), $\varepsilon_{\text{eff,cold}} = \mathbf{14.534314\%}$, $\Phi_{\text{hot}} = \mathbf{73.787638\%}$, $p_{c0} = \mathbf{1.367262\text{ MPa}}$, $SF_{\text{ext}} = \mathbf{4.067738}$, crown drag $T_{\text{crown,drag}} = \mathbf{0.224262\text{ N}\cdot\text{mm}}$ -> **PASS!**

#### `EQ-HORO-013` — Automatic Winding Rotor Mass/Inertia, Bearing Friction & Shock Load, Magic-Lever vs Reverser Efficiency & Barrel/TPD Coupling
1. **Composite 3-Region Rotor Properties (`Trap H10`):**
   $$m_{\text{hub}} = \rho_{\text{hub}} 10^{-3} \pi (R_{\text{hub}}^2 - r_{\text{bore}}^2) t_{\text{hub}}, \qquad I_{\text{hub}} = \frac{1}{2} m_{\text{hub}}(R_{\text{hub}}^2 + r_{\text{bore}}^2)$$
   $$m_{\text{sec}} = \rho_{\text{sec}} 10^{-3} t \theta_s (r_2^2 - r_1^2), \qquad r_{\text{cm,sec}} = \frac{2\sin\theta_s}{3\theta_s}\frac{r_2^3 - r_1^3}{r_2^2 - r_1^2}, \qquad I_{\text{sec}} = \frac{1}{2} m_{\text{sec}}(r_2^2 + r_1^2)$$
   $$m_{\text{tot}} = m_{\text{hub}} + m_{\text{web}} + m_{\text{rim}}, \qquad M_1 = m_{\text{web}} r_{\text{cm,web}} + m_{\text{rim}} r_{\text{cm,rim}}, \qquad r_{\text{cm}} = \frac{M_1}{m_{\text{tot}}}, \qquad \tau_{\text{grav,max}} = M_1 \cdot \text{NMM\_PER\_GFMM}$$
2. **Bearing Friction, Stiction Angle, Stall Guard & Drop-Shock Radial Load (`Trap H11`):**
   $$\tau_{\text{brg}} = \mu_b (m_{\text{tot}} \cdot \text{NMM\_PER\_GFMM}) r_b, \qquad \tau_{\text{load}} = \tau_{\text{brg}} + \frac{\tau_{\text{barrel}}}{i_{\text{auto}}\eta_{\text{torque}}}, \qquad SF_{\text{wind}} = \frac{\max(0, \tau_{\text{grav,max}} - \tau_{\text{brg}}) i_{\text{auto}} \eta_{\text{torque}}}{\tau_{\text{barrel}}}$$
   $$\phi_{\min} = \begin{cases} \arcsin(\tau_{\text{load}} / \tau_{\text{grav,max}}) & \tau_{\text{load}} < \tau_{\text{grav,max}} \\ \text{null (STALLED)} & \tau_{\text{load}} \ge \tau_{\text{grav,max}} \end{cases}, \qquad F_{\text{radial,shock}} = m_{\text{tot}} \, G_{\text{shock}} \, \text{NMM\_PER\_GFMM}, \qquad SF_{\text{bearing,shock}} = \frac{C_{0r}}{F_{\text{radial,shock}}}$$
3. **Magic-Lever vs Twin-Reverser vs Unidirectional Clutch, Wrist Acceleration & Full-Wind TPD (`Trap H12`):**
   - **Magic Lever:** $p_{\text{pw}} = 2\pi R_{\text{pw}}/Z_{\text{pw}}$, `pawlSkip` $\iff 2 e_{\text{cam}} \le p_{\text{pw}}$, $i_{\text{cam}} = \pi R_{\text{pw}}/(2 e_{\text{cam}})$, $i_{\text{auto}} = i_{\text{cam}} i_{\text{down}}$, $\theta_{\text{dead,ml}} = \pi \alpha_{\text{drop}} p_{\text{pw}}/(2 e_{\text{cam}})$, $\kappa_{\text{dir}} = 1.0$.
   - **Bidirectional Twin Reverser:** $\kappa_{\text{dir}} = 1.0$, $\eta_{\text{torque}} = \eta_{\text{clutch}}\eta_{\text{train}}$.
   - **Unidirectional Clutch:** $\kappa_{\text{dir}} = 0.50$, $\eta_{\text{torque}} = \eta_{\text{clutch}}\eta_{\text{train}}$.
   - **Universal Oscillatory Capture, TPD & Dynamic Acceleration (exact $1\text{ N}\cdot\text{mm} / 1\text{ g}\cdot\text{mm}^2 = 10^6\text{ rad/s}^2$ identity!):**
     $$\kappa_{\text{dead}} = \max\!\left(0, 1 - \frac{\theta_{\text{dead}}}{\theta_{\text{swing}}}\right), \qquad \text{TPD}_{\text{eff}} = \frac{i_{\text{auto}}(24 / R_{\text{b2c}})}{\kappa_{\text{dir}}\kappa_{\text{dead}}}, \qquad N_{\text{rotor,full}} = \frac{i_{\text{auto}} N_{\text{usable}}}{\kappa_{\text{dir}}\kappa_{\text{dead}}}$$
     $$\tau_{\text{wrist}} = k_g \tau_{\text{grav,max}}, \qquad \alpha_{\text{rotor}} = \frac{\max(0, \tau_{\text{grav,max}} + \tau_{\text{wrist}} - \tau_{\text{load}}) \cdot 10^6}{I_{\text{tot}}}\;[\text{rad/s}^2], \qquad t_{\text{full-wind,h}} = \frac{N_{\text{rotor,full}}}{\dot{N}_{\text{wrist}}}$$

### 4.2 Exact Machine-Verified Physical Metrology Traps (`Trap H7`–`Trap H12`, Continuing `Trap H1`–`H6`)

| Trap ID | Physical / Unit Failure Mode | Exact Inputs (Canonical `mm`, `g`, `MPa`, `°C`) | Naive Result (WRONG) | Exact IEEE-754 Verified Result | Guardrail & Negative Control |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`Trap H7`** | **Poisson stretch-induced cross-section thinning & negative-squeeze open gap** | **(a) Primary:** Axial caseback, $d_0=0.80$, $D_{i0}=28.0$, $D_{\text{inst}}=31.36$ (`+12.0%`), $h_g=0.68$, $w_g=1.05$, $r_f=0.08$, FKM 70A ($\nu=0.495$, $E=5.520507$), `100 m`. **(b) Degenerate negative squeeze:** $D_{i0}=26.0$, $D_{\text{inst}}=32.50$ (`+25.0%`), $h_g=0.72$, `50 m`. | **(a)** $\varepsilon_{\text{naive}} = 15.000000\%$ (FALSE PASS!), $p_{c0} = 1.371427\text{ MPa}$, $F_{\text{gasket}} = 32.656869\text{ N}$. **(b)** $\varepsilon_{\text{naive}} = +10.000\%$. | **(a)** $d_{\text{eff}} = \mathbf{0.756357\text{ mm}}$ ($d_{\text{eff,incomp}} = 0.755929$), **$\varepsilon_{\text{eff}} = 10.095414\%$** (`-4.904586 pp`!), $p_{c0} = \mathbf{1.015751\text{ MPa}}$ (`-25.93%`), $F_{\text{gasket}} = \mathbf{16.914194\text{ N}}$ (`-48.21%`). **(b)** $d_{\text{eff}} = \mathbf{0.716341\text{ mm}} < 0.72 \implies \varepsilon_{\text{eff}} = \mathbf{-0.510855\%}$, $f_{\text{line}} = 0$, $p_{c0} = 0$, `ratingTier = 'unrated'`. | **(a) FAIL** (`under-squeezed` `< 15%` + `stretchCritical`); **(b) FAIL** (`no-contact-leak`, zero `NaN` from fractional power!). |
| **`Trap H8`** | **Hot thermal CTE mismatch (`11.25×`) + swell overfill (`> 90%`) & extreme cold contraction** | **(a) Hot overfill:** NBR 70A ($\alpha=1.8\times10^{-4}$ vs 316L $1.6\times10^{-5}$), $d_0=0.80$, $D_{i0}=31.0$, $D_{\text{inst}}=31.62$ (`+2%`), $h_g=0.64$, $w_g=0.94$, $r_f=0.10$, $T_{\text{hot}}=63^\circ\text{C}$ ($\Delta T=+40\text{ K}$), $s_V=10\%$. **(b) Cold contraction:** FKM 70A ($T_{\min}=-20^\circ\text{C}$) in Ti-5 ($\alpha=8.6\times10^{-6}$), $D_{\text{inst}}=31.93$, $h_g=0.665$, $T_{\text{cold}}=-30^\circ\text{C}$. | **(a)** Ambient dry fill $\Phi_{\text{dry}} = 82.205387\% \le 85\%$ (FALSE PASS!). **(b)** Ambient $\varepsilon_{\text{eff}} = 15.649806\% \ge 15\%$ (FALSE PASS!). | **(a)** $V_{\text{ring,inst}} = 50.226492 \to V_{\text{ring,hot}} = \mathbf{56.334034\text{ mm}^3}$ vs $V_{\text{gland,hot}} = \mathbf{61.216095\text{ mm}^3} \implies$ **$\Phi_{\text{hot}} = 92.024874\%$** (`+9.819487 pp`!). **(b)** **$\varepsilon_{\text{eff,cold}} = 14.967175\% < 15\%$** AND $T_{\text{cold}} = -30^\circ\text{C} < -20^\circ\text{C}$. | **(a) FAIL** (`severe-overfill-above-90pct`); **(b) FAIL** (`below-elastomer-tmin-and-low-squeeze`). |
| **`Trap H9`** | **High-pressure extrusion blowout despite positive Hertzian contact margin** | `300 m` seawater ($\Delta P = 3.015545\text{ MPa}$), NBR 60A ($E = 3.605073\text{ MPa}$, $G = 1.205710\text{ MPa}$), $d_0=0.80$, $D_{i0}=31.0$, $D_{\text{inst}}=31.62$, $h_g=0.62$, $w_g=1.05$, $r_f=0.08$, sloppy gap $g_{\text{ext}} = 0.25\text{ mm}$. | Net contact margin $+1.142809\text{ MPa}$ ($p_{c,\text{eff}} = 4.158354 > 3.015545\text{ MPa}$ -> FALSE PASS!). | $\Pi_{\text{ext}} = \mathbf{0.263973} > 0.12$, **$P_{\text{ext,crit}} = 1.370844\text{ MPa}$**, **$SF_{\text{ext}} = 0.454593 < 1.0$**, `maxAnalyticalSafeBar = 9.1390 bar` (drops tier to `'5-atm-50m'`!). | **FAIL** (`extrusion-blowout-fail`); tightening to $g_{\text{ext}}=0.05\text{ mm}$ + FKM 70A rescues `200 m` to $SF_{\text{ext}} = \mathbf{5.195785}$ (`'30-atm-300m-plus'`). |
| **`Trap H10`** | **Composite heavy-rim centroid, exact `NMM_PER_GFMM` parity (`EQ-HORO-010`) & `5,000 g` shock load** | Semicircular tungsten rim (`18.0 g/cm³`, $r=9.5\text{–}12.5$, $t=1.10$) + brass hub/web (`8.5 g/cm³`, $r_{\text{bore}}=1.2$, $R_{\text{hub}}=3.0$, $t=0.45$), ball bearing ($\mu_b=0.004, r_b=1.8, C_{0r}=180\text{ N}$), Magic Lever ($e_{\text{cam}}=0.50, R_{\text{pw}}=2.20, Z_{\text{pw}}=24, i_{\text{down}}=16, \eta=[0.92,0.92]$) coupled to `wrist-28k8` slip torque (`4.725742 N·mm`). | Monolithic $4R/(3\pi) = 5.305\text{ mm}$ centroid or `1000×` unit error mispredicts torque `18%`–`1000×`; ignoring `10^6` factor mispredicts $\alpha_{\text{rotor}}$. | $m_{\text{tot}} = \mathbf{2.631736\text{ g}}$, $M_1 = \mathbf{16.581356\text{ g}\cdot\text{mm}}$, $r_{\text{cm}} = \mathbf{6.300539\text{ mm}}$, $I = \mathbf{277.697176\text{ g}\cdot\text{mm}^2}$, $\tau_{\text{grav,max}} = \mathbf{0.162608\text{ N}\cdot\text{mm}}$, $i_{\text{auto}} = \mathbf{110.584061}$, $\eta_{\text{torque}} = \mathbf{0.719440}$, $\tau_{\text{deliv}} = \mathbf{12.922045\text{ N}\cdot\text{mm}}$, $SF_{\text{wind}} = \mathbf{2.734395}$, $\phi_{\min} = \mathbf{21.496010^\circ}$, $\text{TPD}_{\text{eff}} = \mathbf{531.857589}$, $N_{\text{rotor,full}} = \mathbf{948.976877}$ (`7.9081 h`), $\alpha_{\text{rotor}} = \mathbf{663.7662\text{ rad/s}^2}$, $F_{\text{shock}} = \mathbf{129.042575\text{ N}}$ ($SF_{\text{shock}} = \mathbf{1.394888}$). | **PASS** (exact `NMM_PER_GFMM` parity `<= 1e-12`; `SF_shock = 1.395 >= 1.25` on `180 N` ball bearing vs `0.736 < 1.0` on `95 N` sleeve!). |
| **`Trap H11`** | **Uncompensated bearing + reverser drag stalls brass rotor (vs tungsten rescue) & zero-eccentricity stall** | Same $r_{\text{bore}}=1.2, R_{\text{hub}}=3.0, R_{\text{in}}=9.5, R_{\text{out}}=12.5, t_{\text{hub}}=t_{\text{web}}=0.55$, $i_{\text{auto}}=110$, twin reverser ($\eta_{\text{clutch}}=0.78, 4\times0.92 \Rightarrow \eta_{\text{torque}}=0.558787$), `wrist-28k8` slip (`4.725742 N·mm`): **(a)** monolithic brass ($t_{\text{rim}}=0.55$) + sleeve ($\mu_b=0.14, r_b=0.70$) vs **(b)** tungsten rim ($t_{\text{rim}}=1.10$) + ball bearing ($\mu_b=0.004, r_b=1.80$); **(c)** symmetric $\theta_s = 180^\circ$ zero-eccentricity disk. | **(a) Naive frictionless ($\eta=1, \tau_{\text{brg}}=0$):** $\tau_{\text{deliv}} = \mathbf{6.475722\text{ N}\cdot\text{mm}} \implies SF = \mathbf{1.370308}$ (FALSE PASS!). | **(a) Brass:** $m_{\text{tot}}=1.192360\text{ g}$, $M_1=6.003090$, $\tau_{\text{grav}}=0.058870$, $\tau_{\text{brg}}=0.001146$, $\tau_{\text{deliv}}=\mathbf{3.548110\text{ N}\cdot\text{mm}}$, **$SF_{\text{wind}}=\mathbf{0.750805}$ (`stalled = true`, $\phi_{\min} = \text{null}$, $i_{\min}=183.136784$)**.<br>**(b) Tungsten Rescue:** $m_{\text{tot}}=2.760407\text{ g}$, $M_1=\mathbf{17.051902}$ (`2.8405×`), $\tau_{\text{deliv}}=\mathbf{10.266576\text{ N}\cdot\text{mm}}$, **$SF_{\text{wind}}=\mathbf{2.172479}$**, $\phi_{\min}=\mathbf{27.447307^\circ}$, $SF_{\text{shock}}=\mathbf{1.329868}$. **(c)** $M_1 = 0, \tau_{\text{grav}} = 0 \implies$ `stalled = true, phiMinDeg = null`. | **(a)/(c) STALL FAIL** vs **(b) PASS** (zero `NaN` from `asin(>1)` or `0/0`!). |
| **`Trap H12`** | **Magic-Lever geometric pawl-skip & unidirectional + dead-angle TPD inflation** | **(a)** Magic Lever undersized cam $e_{\text{cam}}=0.25\text{ mm}$ on $R_{\text{pw}}=2.20, Z_{\text{pw}}=24$ ($p_{\text{pw}}=0.575959\text{ mm}$). **(b)** Unidirectional clutch ($i_{\text{auto}}=150$, $\eta_{\text{clutch}}=0.88, 3\times0.92$, $\theta_{\text{dead}}=14^\circ$) on $\theta_{\text{swing}}=90^\circ$ short desk wrist swings (`wrist-28k8` `3.84` turns/24h). | **(a)** Ignores $2 e_{\text{cam}} = 0.50 \le 0.575959\text{ mm}$. **(b)** Naive kinematic $\text{TPD}_{\text{ideal}} = 150 \times 3.84 = \mathbf{576.000000\text{ TPD}}$. | **(a)** Hard **`pawlSkip = true`** refusal + $\theta_{\text{dead}} = \mathbf{72.570790^\circ}$, $\kappa_{\text{dead}} = \mathbf{0.596829}$, $\text{TPD}_{\text{eff}} = \mathbf{1{,}422.996659}$. **(b)** $\kappa_{\text{dir}}=0.50, \kappa_{\text{dead}}=0.844444 \implies$ **$\text{TPD}_{\text{eff}} = 1{,}364.210526\text{ TPD}$** (`+136.842%`!), $N_{\text{rotor,full}} = \mathbf{2{,}434.118215}$ turns (`20.2843 h`!). | **(a) FAIL** (`pawlSkip = true`); **(b)** exact `+136.842%` TPD correction prevents under-wound watch stoppages! |

### 4.3 `Q-01` Pure-TS Fleet Expansion (`110 -> 112` Shards, `123 -> 125` Pure Modules) & Live Line-Anchored Sync Map

Add exactly **`2`** fast pure-TS `@sjcad/horology` shards in Phase 28B Track C:
1. **`horology-case-oring-gland`** (`pkg: horology`, `workspace: '@sjcad/horology'`, `mutate: 'src/sealing/case-oring-gland.ts'`)
2. **`horology-automatic-rotor`** (`pkg: horology`, `workspace: '@sjcad/horology'`, `mutate: 'src/winding/automatic-rotor-and-magic-lever.ts'`)

| File | Exact Verified Live Lines (`/tmp/sjcad-w28-plan`) | Wave 28 Sync Edit | Phase |
| :--- | :--- | :--- | :--- |
| `packages/assembly/stryker.config.json`, `packages/leather/stryker.config.json` | `assembly:30` (`"break": 61`), `leather:57` (`"break": 44`) | Lock `@hamilton` `A24` binding upward floors (candidates `assembly -> 64`, `leather -> 45`) | Ph. 28A Track A |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L525, L527, L1545` (+ optional `shardStats` / `Q-04` `L337` per `A24`) | Sync binding Track A floor assertions & negative CLI fail controls | Ph. 28A Track A |
| `packages/horology/vitest.stryker.config.ts` | `L12-20` (explicit `7`-file array) | Append `'tests/sealing/case-oring-gland.test.ts'` & `'tests/winding/automatic-rotor-and-magic-lever.test.ts'` (`7 -> 9`; **`Writable(Track A) ∩ Writable(Track B) = ∅`!**) | Ph. 28A Track B |
| `packages/horology/stryker.config.json` | `L24` (after `balance-escapement-chronometry.ts`; HOLD `L29` `"break": 59`) | Append `"src/sealing/case-oring-gland.ts"` & `"src/winding/automatic-rotor-and-magic-lever.ts"` | Ph. 28B Track C |
| `scripts/run-mutation-summary.mjs` | `L126-127` (after `'horology-chronometry-escapement'`) | Append `'horology-case-oring-gland'`, `'horology-automatic-rotor'` | Ph. 28B Track C |
| `.github/workflows/mutation.yml` | `L1, L12, L441-445, L699` | Append both horology shards & update totals `110 -> 112` | Ph. 28B Track C |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L519-520, 616, 705, 736, 747, 754, 795, 797, 933, 1551, 1554, 1557, 1613-1618` | Add both horology shard IDs; update `110 -> 112` shards, `106 -> 108` Ph. 2A modules, `123 -> 125` total pure modules | Ph. 28B Track C |

### 4.4 `OR-14` Hover-Help (`740 -> 750` / `33`) & `shop-catalogs-v1.json` Sync

- **10 New Lexicographic Static `OR-14` Entries** in `packages/app/public/knowledge/hover-help-v1.json` (all `category: "Horology"`, inserted inside existing `horo-*` range `L714-904`, **`0` ID collisions verified**, **`33` prefixes unchanged**, **`0` `M*` jargon** — e.g. write *"caseback micro-screws"* and *"static first moment"* instead of `M1.2`/`M1` so `/\bM\d+[a-z]?\b/` never trips!):
  1. `horo-case-cord-dia-mm` — O-Ring Cord Cross-Section Diameter (`mm` / `µm` / `in`)
  2. `horo-case-depth-m` — Target Water-Resistance Depth (`m`)
  3. `horo-case-elastomer` — O-Ring Elastomer Compound (`FKM 70A`, `NBR 70A/60A`, `EPDM 70A`, `Silicone 70A`)
  4. `horo-case-ext-gap-mm` — Gland Extrusion Clearance Gap (`mm` / `µm` / `in`)
  5. `horo-case-rotor-preset` — Case Sealing & Automatic Rotor Workbench Preset
  6. `horo-case-seal-orientation` — O-Ring Gland Orientation (`Axial Caseback`, `Radial Crown-Stem`, `Radial Crystal`)
  7. `horo-eval-case-rotor-btn` — Evaluate Watch-Case O-Ring Sealing & Automatic Rotor Winding
  8. `horo-rotor-alloy` — Automatic Winding Rotor Rim Alloy (`Tungsten 18.0`, `22k Gold`, `Platinum 950`, `Brass C360`, `316L Steel`)
  9. `horo-rotor-bearing` — Rotor Pivot Bearing Type (`Micro Ball Bearing` vs `Jeweled Sleeve Bushing`)
  10. `horo-rotor-mechanism` — Automatic Winding Mechanism (`Magic-Lever Pawl`, `Bidirectional Twin Reverser`, `Unidirectional Clutch`)
- **`shop-catalogs-v1.json` (`+0 B` prod JS):** Append `{ value: 'case-rotor-bench', label: 'Case O-Ring Sealing & Automatic Rotor Bench' }` to `uiSelectOptions['horo-part-kind']`; add `6` new `uiSelectOptions` arrays (`horo-case-rotor-preset`, `horo-case-seal-orientation`, `horo-case-elastomer`, `horo-rotor-alloy`, `horo-rotor-mechanism`, `horo-rotor-bearing`) + `workerPresets.horologyCaseRotorPresets`; run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` & `chunkCopyBlocksWorker` (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`!).

### 4.5 `OR-18` Platform & Science Manual Sync (`79 -> 81` `EQ-*`, `"1.16.0" -> "1.17.0"`, `26 -> 27` Audit Tests, `+0 B` `P-18`)

- **`docs/manual/05-horology-gears-fits-and-kinematics.md` (`L156`):** Append `## 7. Watch-Case O-Ring Gland Mechanics & Automatic Winding Rotor / Magic-Lever Engineering (EQ-HORO-012, EQ-HORO-013, Trap H7–H12)` directly after Section `## 6`.
- **`docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` & `docs/manual/README.md`:** Cross-link `EQ-HORO-012` dry/wet pressure proof verification (`CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`) and `EQ-HORO-013` automatic rotor TPD / shock-load verification.
- **`docs/manual/formula-registry.json`:** Bump `L3` `"platformVersion": "1.16.0" -> "1.17.0"` (strictly preserving `L4` `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`) and append **`EQ-HORO-012`** & **`EQ-HORO-013`** (`79 -> 81` formulas, `domain: "horology"`, `chapter: "docs/manual/05-horology-gears-fits-and-kinematics.md"`).
- **`packages/app/tests/manual-science-audit.test.ts`:** Update `L386` (`'1.17.0'`) and `L389` (`81`), and add test `#27` executing `EQ-HORO-012` & `EQ-HORO-013` live across `Trap H7`–`Trap H12`, healthy `200 m` axial & crown-stem cases, `wrist-28k8` barrel coupling, and `K-08 3×` determinism.

---

## 5. Golden Verification Strategy (Exact Tolerances)

| Verification Layer | Artifact / Test | Exact Pass Tolerance / Contract |
| :--- | :--- | :--- |
| **Pure-TS Unit (`EQ-HORO-012`)** | `packages/horology/tests/sealing/case-oring-gland.test.ts` | Healthy `200 m` axial FKM 70A: $d_{\text{eff}} = 0.788380\text{ mm}$, $\varepsilon_{\text{eff}} = 21.357714\%$, $\varepsilon_{\text{eff,cold}} = 20.982022\%$, $\Phi_{\text{hot}} = 78.967177\%$, $p_{c0} = 1.814553\text{ MPa}$, $SF_{\text{ext}} = 5.195785$, `analyticalRatingTier = '30-atm-300m-plus'` (all `<= 1e-6`); crown-stem $T_{\text{crown,drag}} = 0.224262\text{ N}\cdot\text{mm}$; `Trap H7` `+12%` stretch drops $\varepsilon_{\text{eff}} = 10.095414\%$ (`under-squeezed`) & `+25%` stretch flags $\varepsilon_{\text{eff}} = -0.510855\%$ (`no-contact-leak`, `f_line === 0`, `unrated`); `Trap H8` hot $\Phi_{\text{hot}} = 92.024874\%$ (`severe-overfill-above-90pct`) & cold `-30°C` $\varepsilon_{\text{eff,cold}} = 14.967175\%$ (`below-elastomer-tmin-and-low-squeeze`); `Trap H9` `300 m` NBR 60A $SF_{\text{ext}} = 0.454593$ (`extrusion-blowout-fail`); `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER` present & `K-08 3×` LF-only Markdown/JSON byte-identical; `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| **Pure-TS Unit (`EQ-HORO-013`)** | `packages/horology/tests/winding/automatic-rotor-and-magic-lever.test.ts` | Live `analyzeMainspringBarrel()` `wrist-28k8` slipping-bridle coupling (`slipTorque = 4.725741922 N·mm`, `usableTurns = 6.851592014`, `NMM_PER_GFMM` parity `<= 1e-12`); `Trap H10` tungsten Magic Lever: $m_{\text{tot}} = 2.631736\text{ g}$, $M_1 = 16.581356\text{ g}\cdot\text{mm}$, $r_{\text{cm}} = 6.300539\text{ mm}$, $I = 277.697176\text{ g}\cdot\text{mm}^2$, $\tau_{\text{grav,max}} = 0.162608\text{ N}\cdot\text{mm}$, $SF_{\text{wind}} = 2.734395$, $\phi_{\min} = 21.496010^\circ$, $\text{TPD}_{\text{eff}} = 531.857589$, $N_{\text{rotor,full}} = 948.976877$, $\alpha_{\text{rotor}} = 663.7662\text{ rad/s}^2$, $SF_{\text{shock}} = 1.394888$ (all `<= 1e-6`); `Trap H11` brass+sleeve `SF = 0.750805` (`stalled = true`, `phiMinDeg = null`) & symmetric $\theta_s = 180^\circ$ stall vs tungsten rescue `SF = 2.172479` (`phiMinDeg = 27.447307°`); `Trap H12` pawl-skip ($e_{\text{cam}}=0.25$, `pawlSkip = true`) & unidirectional `90°` swing $\text{TPD}_{\text{eff}} = 1{,}364.210526$ (`+136.842%`); `K-08 3×` LF-only Markdown/JSON determinism; `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| **App / Worker / Protocol Unit** | `packages/app/tests/w28-horology-case-rotor-bench.test.ts` | `WorkerRequest` strictly `52 -> 52`; Single-Side Worker Guard (`0` runtime `@sjcad/horology` imports in `horology-panel.ts` & `main.ts`); `0` edits in `main.ts`/`cad-client.ts`/`viewport/**`; preserves `w25-horology-chronometry.test.ts:110`; relaxes `w27-machinery-mechanisms-bench.test.ts:146` (`>= 740`); `OR-14` exact `750` entries / `33` prefixes (lexicographic, `0` `M*` jargon); `0.000 µm` `mm`/`µm`/`in` parity on `horo-case-cord-dia-mm` & `horo-case-ext-gap-mm`; full Worker round-trip across all `5` presets (`K-08 3×`, `P-13 = 0`). |
| **Manual Audit (`OR-18`)** | `npm run manual:audit && npm run manual:build` | **`27 / 27`** PASS, `81` `EQ-*`, `"1.17.0"`, strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, zero-CDN deterministic `dist/manual.html`. |
| **Playwright E2E (`58 -> 59`)** | `packages/app/e2e/w28-horology-case-rotor-bench.spec.ts` + `hover-help.spec.ts` | Opens `HorologyPanel` -> verifies `horo-case-rotor-controls` hidden on default `watch-wheel` -> selects `'case-rotor-bench'` -> verifies `dive-200m-magic-lever` PASS (`30-atm-300m-plus`, `SF_wind = 2.73`, disclaimer visible) -> verifies `0.000 µm` `mm -> in -> um -> mm` parity on `horo-case-cord-dia-mm` -> injects `Trap H9` (`nbr-60a`, `0.25 mm` gap, `300 m`) + `Trap H11` (`brass-c360`, `sleeve-bushing`, `bidirectional-reverser`) proving red FAIL banner -> resets to `'watch-wheel'` verifying controls hidden + `E-01` offline SW; `hover-help.spec.ts:210-214` visits `'case-rotor-bench'` (`750/33`, `0` console/page errors). |
| **Layer 2 Hands-On (`131 -> 135`)** | `packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts` (`4` steps `31-01`..`31-04`) | `31-01`: Open `HorologyPanel` -> select `'case-rotor-bench'` -> evaluate `dive-200m-magic-lever` showing `200 m` FKM 70A PASS + tungsten Magic Lever `2.73×` PASS & Markdown bench sheet; `31-02`: Switch to `tool-300m-crown-stem` & verify `0.000 µm` `mm/in/um/mm` parity on `horo-case-cord-dia-mm`; `31-03`: Inject `Trap H9`/`H11` fault (`brass-stall-trap-demo` / `nbr-60a` + `0.25 mm` gap) proving visible red FAIL banner (`STALLED` + extrusion blowout); `31-04`: Reset `horo-part-kind` to `'watch-wheel'` verifying `horo-case-rotor-controls` hidden & close `HorologyPanel`. **`4/4 PROVED_FAIL`, `0` hooks, `30/30` historical golden dirs `01`–`30` untouched (`0.0000%` drift)!** |

---

## 6. Risks, Honest Unknowns, IP Hygiene & Proposed `ADR 040` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & IP/License Hygiene

| ID | Risk / Unknown | Status & Mitigation |
| :--- | :--- | :--- |
| **R-01 (`P-18` Headroom & `P-11` Hover-Pick Watch)** | `v1.16.0` App JS sits at **`489,376 B`** (`624 B` below `490,000 B` Target) and `P-11` measured **`1.00 ms`** (`edge 1.00 ms` right on Hard Watch). Option D projects **`~+2.8–4.4 KB` gross Br11 JS**. | **`Unverified — needs spike`** (owned by `@hamilton` `A24`). Mitigated by offloading all `6` select lists + `horologyCaseRotorPresets` to `shop-catalogs-v1.json` (`+0 B` prod JS), `0` edits to `main.ts`/`viewport/**`, and executing `@hamilton` `A24`'s binding **Stage 0A** while strictly preserving `18` `HOT_RAYCAST_METHODS` (`P-11 <= 0.90 ms` Target) and `shop-catalogs-v1.json <= 1,260,000 B` (`P-01 <= 380 ms`). |
| **R-02 (`Q-04` ESLint `domain-horology-asm` Growth)** | Adding `6` horology `.ts` files grows `domain-horology-asm` from `76 -> 82` files while `v1.16.0` warm lint sits at `9.87 s` / bench `10.06 s` (`< 10.60 s` watch). | **`Unverified — needs spike`** (owned by `@hamilton` `A24` — binding verdict to HOLD `10` groups or proactively split `domain-horology-asm` -> `domain-horology` + `domain-assembly` [`10 -> 11` groups, CI `=== 4`]). |
| **R-03 (`Q-01` Explicit `vitest.stryker.config.ts` Trap & Wall Time)** | `packages/horology/vitest.stryker.config.ts:12-20` lists `7` explicit test files (not a glob); forgetting to append both new test files causes silent `0%` coverage in Stryker! | Explicitly locked into Phase 28A Track B deliverables (`7 -> 9` explicit test files). Both new modules (`<= 540`/`<= 550` LOC) project fast `~5–11 min` CI runtime *(Unverified — needs spike in Track B local Stryker)*. |
| **R-04 (`w25-horology-chronometry.test.ts:110` & `w27-machinery-mechanisms-bench.test.ts:146` Exact Pins)** | `w25` pins exact substring `"const isChrono = kind === 'chronometry-bench';"` and `w27` pins `expect(entryKeys).toHaveLength(740);`. | Both caught via live audit and explicitly locked in Track C checklist (preserve `L411` verbatim; relax `w27:146` to `toBeGreaterThanOrEqual(740)`). |
| **R-05 (IP, Standards & Non-Certification Hygiene)** | Watch water-resistance (`ISO 22810` / `ISO 6425` / `DIN 8310`), O-ring catalogs (`ISO 3601` / `Parker`), and commercial caliber drawings (`ETA 2824` / `Seiko 4R` / `NIHS`) are copyrighted/proprietary. | **100% Clean** — strictly public textbook continuum elasticity & Newtonian kinematics, `sourceTag: 'reference-default'` with explicit owner overrides, mandatory `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, zero proprietary tables or commercial caliber IP (`MIT`/`Apache-2.0` + `LGPL-2.1-only` OCCT exception clean). |

### 6.2 Proposed `ADR 040` (`docs/decisions/040-wave-28-v1-17-architecture.md`) Outline for `@adams`

1. **Decision & Scope Lock:** Wave 28 (`v1.17.0`) adopts owner-approved **Option D (`@sjcad/horology`)** — Watch-Case O-Ring Gland Squeeze (`EQ-HORO-012`) & Automatic Winding Rotor / Magic-Lever Bench (`EQ-HORO-013`, `Trap H7`–`Trap H12`) — completing the `W26 Leather -> W27 Machinery -> W28 Horology` rotation, with Option A (`@sjcad/leather`) queued for Wave 29 and Option C (`@sjcad/cam`) queued for Wave 30.
2. **Binding Stage 0A / Stage 0B & Perf Caps (from `@hamilton` `A24` / Brief `H24`):** Lock binary Stage 0A (`MANDATORY` vs `SKIP`) and `NO STAGE 0B` (`+0 B` frozen WASM `4,633,543 B`), `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap, `P-01 <= 380 ms`, and `P-11 <= 0.90 ms` Target / `<= 1.00 ms` Hard Watch.
3. **Disjoint Multi-Team Wave 28 File Ownership (`Track A ∩ Track B = ∅`):**
   - **Stage 0A** (if mandatory per `A24`): `P-18` reclamation + `P-11` audit before feature merges.
   - **Phase 28A Track A:** Binding `Q-01` ratchets (`@sjcad/assembly`, `@sjcad/leather`), optional `shardStats` timer fix, and `Q-04` group decision.
   - **Phase 28A Track B:** Pure-TS unbarreled `packages/horology/src/{sealing,winding}/` + `tests/{sealing,winding}/` + `packages/horology/vitest.stryker.config.ts` (`+0 B` App JS, `>= 92%` V8 lines, `>= 78%` local Stryker).
   - **Phase 28B Track C:** Root barrel re-export, `110 -> 112` `Q-01` shards (`123 -> 125` pure modules), `52 -> 52` RPC wiring (`protocol.ts` + `cad.worker.ts`), zero-drift `[hidden]` `HorologyPanel` controls (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`), `shop-catalogs-v1.json` two-pass refresh, `OR-14` (`740 -> 750` / `33`), `OR-18` (`79 -> 81` `EQ-*`, `"1.17.0"`, `27/27`), E2E (`58 -> 59`), and Layer 2 Script `31` (`131 -> 135`, `4/4 PROVED_FAIL`, `30/30` historical golden dirs untouched).
   - **Stage Close:** Uniform `1.16.0 -> 1.17.0` release bump, Dual `@jay` + `@hamilton` Certification, and `v1.17.0` tag.
