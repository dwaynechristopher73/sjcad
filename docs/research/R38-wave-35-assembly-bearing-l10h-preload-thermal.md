# R38 — Wave 35 (`v1.24.0`) Research Specification: Option B (`@sjcad/assembly`, Owner Rank #2) — Rolling-Element Bearing ISO 281:2007 `L10h` / Modified Rating Life `L_nmh` Fatigue, Lubrication & Speed Envelope (`EQ-ASSY-010`) and Duplex Angular-Contact / Tapered-Roller Shaft Preload, Lamé Press-Fit Clearance & Differential Thermal-Growth Bench (`EQ-ASSY-011`, `Trap B1`–`Trap B6`), Mandatory Stage 0A (`W35-R1a` `103 -> 107`, All `3` JSON Caps Held + `worker <= 1,100 KB` Checkpoint) & `NO STAGE 0B`, Track A `@sjcad/cam` `Q-01` Ratchet (`49% -> 51%`) & Proactive `Q-04` `11 -> 12` `app-src-worker` Split, `125 -> 127` `Q-01` Shards (`assembly` `8 -> 10` Shards / `10 -> 12` Mutated Files, `137 -> 139` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`assembly-panel.ts`), Zero-Drift Contextual `MachineryPanel` UI (`37/37` Historical Goldens Untouched), `OR-14` (`807 -> 817` / `33`), and `OR-18` Manual Sync (`93 -> 95` `EQ-*`, `"1.24.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-19`
- **Target Release:** **Wave 35 (`v1.24.0`, proposed `ADR 047`)** — branched cleanly off `origin/main` `9b96379` (annotated tag **`v1.23.0`**, integrated code `9476140` + Wave 34 Stage Close `2892d0e` -> `9b96379`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `machining` precision profile `1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery & Mechanical Assemblies — directly advancing **`MG-2`** Two-Stage Gear Reducer bearing life, shaft press-fit & preload sizing and **`MG-3`/`MG-4`** rotary spindle / jig assemblies; `OR-04`, `OR-08`, `OR-14`, `OR-15`, `OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG `@sjcad/assembly -> {@sjcad/kernel}` ONLY — zero `@sjcad/interchange` dependency!)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 039`](../decisions/039-wave-27-v1-16-architecture.md) *(Wave 27 Option B `@sjcad/assembly` Mechanisms `[hidden]` `MachineryPanel` mount precedent)*, [`ADR 043`](../decisions/043-wave-31-v1-20-architecture.md) *(Wave 31 Option B `@sjcad/assembly` Helical & Belleville Springs `[hidden]` `MachineryPanel` mount precedent)*, [`ADR 046`](../decisions/046-wave-34-v1-23-architecture.md) *(Wave 34 `v1.23.0` baseline)*, [`R37`](R37-wave-34-v1-23-scope.md), [`A31`](../analysis/A31-wave-35-p18-headroom-and-v1-24-metrology.md) *(finalized `@hamilton` Wave 35 metrology/headroom audit & Binding Brief `H31` — ALL `6` Binding Hamilton Reconciliations `#1`–`#6` synced verbatim below!)*, [`2026-12-18-wave-34-close.md`](../handoffs/sessions/2026-12-18-wave-34-close.md), and [`2026-12-18-9476140-summary.json`](../benchmarks/mutation/2026-12-18-9476140-summary.json) *(live 2-vCPU CI `125/125` `Q-01` benchmark, run `50387312562`)*
- **Coordination Dependency:** Synchronized 100% with Alexander Hamilton's (`@hamilton`) finalized Wave 35 `P-18` / `P-01` / `P-11` / `Q-04` headroom & metrology audit (**`A31`** / Binding Brief **`H31`**) and ready for John Adams' (`@adams`) architecture lock (**`ADR 047`** & `WAVE-35-MANIFEST.md`). Live `v1.23.0` (`9b96379`) App JS sits at **`487,982 B`** (`12,018 B` reserve vs `500,000 B`, `> 485,000 B` trigger), locking **`MANDATORY STAGE 0A REQUIRED`** (`487,982 -> <= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; **`W35-R1a` `103 -> 107`** harvesting `#104 THREAD_MILL_STANDARD_CATALOG`, `#105 HOLEMAKING_TOOL_MATERIAL_CATALOG` at `deep-hole-and-rigid-tap.ts:33-39`, `#106 HOLEMAKING_MATERIAL_FACTORS_CATALOG`, & `#107 MACHINE_SPINDLE_DECEL_REV_PER_S2`; **HOLD ALL THREE JSON CAPS** `canonical <= 1,650 KB` / `main <= 650 KB` / `worker <= 1,150 KB` + mandatory Stage 0A **`worker <= 1,100,000 B`** checkpoint; Track C post-integration cap `<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap), **`NO STAGE 0B REQUIRED`** (`+0 B` frozen WASM `4,633,543 B`), Track A **`@sjcad/cam` `Q-01` floor ratchet `49% -> 51%`** (`60/50/48/70/67/51`, `@sjcad/assembly` double-locked `67%`, `0` urgent shard splits), and Track A **Proactive `Q-04` `11 -> 12` Split** (`app-src-core` [`27` files, `tsconfig.json`] + `app-src-worker` [`cad.worker.ts`, `tsconfig.worker.json`], preserving `scripts/run-lint.mjs:150` `Math.min(12, ...)` unchanged). All TypeScript contracts, zero-init-deref `Object.freeze` catalogs (ready for Wave 36 `W36-R1a`!), unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static `<select>` offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean classical rolling-element tribology & elasticity.** Uses ISO 281:2007 published closed-form systems-approach fatigue-life equations ($L_{10}$, $L_{10h}$, continuous 3-parameter Weibull $a_1(R)$, reference viscosity $\nu_1(d_m,n)$, closed-form $a_{\text{ISO}}(\kappa, e_C C_u/P)$ capped at `50`), ASTM D341 / Walther log-log oil viscosity-temperature interpolation, Lamé thick-wall press-fit cylinder elasticity, linear thermal expansion, and Palmgren/Harris Hertzian duplex axial preload kinematics ($2^{3/2} = 2.828427\ldots$ ball, $2^{10/9} = 2.160119\ldots$ roller). **Zero** copyrighted ISO/SKF/Schaeffler lookup tables, zero vendor proprietary software extracts, zero GPLv3 specimens, and zero external npm dependencies. Every nominal starter preset carries `sourceTag: 'reference-default'` and flips strictly to `'owner-measured'` upon supplying any shop-measured viscosity, bearing rating, contamination factor, or shaft/housing thermal/elastic override.
- **Status:** **COMPLETE & 100% RECONCILED WITH `@hamilton` `A31` (ALL `6` BINDING RECONCILIATIONS `#1`–`#6` APPLIED; `25/25` DUAL-RUNTIME `Python 3` ≡ `Node.js` `577/577` FIELDS `max |rel_delta| = 0.000000e+00`, `264/264` PRINTED FIELDS `0` MISMATCHES, `0` `TS2308` COLLISIONS ACROSS `59` NEW VS `255` EXISTING EXPORTS) — READY FOR `@adams` (`ADR 047` + `WAVE-35-MANIFEST.md`)**

---

## 1. Executive Recommendation, Verified `v1.23.0` (`9b96379`) Ground-Truth Audit & Critical Live Catches

### 1.1 Verified `v1.23.0` (`9b96379`) Ground-Truth Baseline (Audited Directly Inside `/var/tmp/sjcad-w35-plan`)

Every baseline count, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/var/tmp/sjcad-w35-plan` files (`HEAD = origin/main = 9b96379`, branch `docs/plan-wave-35`, annotated tag `v1.23.0`):

| Dimension | Verified `v1.23.0` (`9b96379` / `9476140` / `2892d0e`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.22.0` (`fccf18b`) | `docs/handoffs/CURRENT-STATE.md:17`, `docs/handoffs/sessions/2026-12-18-wave-34-close.md:36-38` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`487,982 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`12,018 B` reserve vs `500,000 B`, `3` `.js` assets: `cad.worker-BaB7X4Rj.js 339,383 B`, `index-DcaJLIKn.js 125,726 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,514,785 B <= 1,650,000 B`** (`127` top-level keys, `103` `W15_STATIC_TABLE_SPECS` ending at `knowledge-pack-vite-plugin.ts:1451-1456`; Option 2 Role-Pruned `main = 496,512 B <= 650 KB` & `worker = 1,081,148 B <= 1,150 KB`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` -> **`NO STAGE 0B`**); `dist/sw.js = 2,767 B`; **`P-01 = 352.115 ms <= 360 ms` Stretch** | `docs/handoffs/CURRENT-STATE.md:12,17`, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts:1431-1456` |
| **Unit Tests, Coverage (`Q-02`), E2E & Layer 2 (`Q-05`)** | **`1,500 / 1,500`** Vitest (`244` files: `kernel 64/415`, `interchange 37/162`, `leather 32/191`, `horology 24/112`, **`assembly 13/71`**, `cam 22/142`, `app 52/407`); Combined Headless **`91.30%`** lines / `83.08%` branches / `96.31%` funcs (`@sjcad/assembly` `93.74%`); **`65 / 65`** Playwright E2E across **`43` `.spec.ts` files**; **`159 / 159`** Layer 2 hands-on steps across **`37 / 37`** scripts (`01`–`37`, `maxDiff = 0.1751% <= 0.50%`, `36/36` historical goldens untouched) | `docs/handoffs/CURRENT-STATE.md:9-11,14` |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`664`** files / **`11`** groups in **`10.79 s` cold / `10.42 s` warm** (`bench: 10.97 s` [`10,969 ms`]; **`A31` Binding Reconciliation #4:** Track A proactively splits `app-src-core` -> `app-src-core` [`27` files, `tsconfig.json`] + `app-src-worker` [`cad.worker.ts`, `tsconfig.worker.json`] for `11 -> 12` groups with `scripts/run-lint.mjs:150` `Math.min(12, ...)` UNCHANGED!) | `docs/handoffs/CURRENT-STATE.md:13`, `A31` §4.1–§4.2 |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`50387312562`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50387312562) @ `9476140`: **`125 / 125`** PASS attempt 1, **`137`** pure modules (`120` Ph. 2A + `17` Ph. 1), **`20`** split files, **`113,494`** mutants, **`0`** `RuntimeError`s, **global max shard `cam-verify = 26.55 min` (`1,593 s <= 33.0 min` watch -> `0` urgent splits!)**, combined **`56.81%`**, floors **`60 / 50 / 48 / 70 / 67 / 49`**: **`@sjcad/assembly 71.48%` (`8` shards / `10` mutated files, `4th` consecutive zero-drift CI run, DOUBLE-LOCKED `break: 67` at `packages/assembly/stryker.config.json:32`)**, **`@sjcad/cam 54.48%` (`+2.60 pp`, `28` shards, `M/TO = 3.67×` @ `51%` -> `A31` Binding Reconciliation #4 locks Track A `49% -> 51%` -> `60/50/48/70/67/51`!)** | `docs/handoffs/CURRENT-STATE.md:15`, `A31` §3.2–§3.4, `packages/assembly/stryker.config.json:17-33`, `scripts/run-mutation-summary.mjs:138-152`, `.github/workflows/mutation.yml:486-525`, `packages/kernel/tests/w11-group-q-tools.test.ts:536-545,633,735-790,985` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:2041-2332`), incl. `GENERATE_HLR_DRAWING` & `EXPORT_HLR_DRAWING` (`HlrSourceKind` at `L981-986`); **`807`** `OR-14` entries / **`33`** prefixes in `hover-help-v1.json` (`89` `mach-*`, **`0` `mach-brg-*`**); **`93`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`9` assembly: **`EQ-ASSY-001`..`EQ-ASSY-009`** in `docs/manual/04-assemblies-machinery-and-sheet-metal.md` [`179 L`], `"platformVersion": "1.23.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`33 / 33`** `manual:audit` (`dist/manual.html = 610,240 B`) | `packages/app/src/worker/protocol.ts:981-1171,2041-2332`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/04-assemblies-machinery-and-sheet-metal.md:179`, `packages/app/tests/manual-science-audit.test.ts:527-531`, `packages/app/tests/w34-cam-holemaking-thread-tap.test.ts:192` |
| **Empirical `@sjcad/assembly` Zero-Duplication, `TS2308` & `6` Live Config Catches** | Direct walk of all **`19` source files (`255` unique root-barreled / all-src exports)** confirmed: (1) `packages/kernel/src/machinery/bearings.ts` ONLY builds cosmetic 3D B-Rep geometry of `608`/`6000`–`6305` deep-groove bearings (`0` ISO 281 ratings/fatigue/lubrication/speed/preload/thermal math); (2) **`0` `TS2308` collisions** verified programmatically across all **`59` proposed new exports (`33` + `26`)** vs all `255` existing (`314` combined); (3) **`6` critical live `9b96379` catches** documented in §1.2 immediately below! | Live Node.js export walker on `packages/assembly/src/**`, `packages/assembly/package.json:18-20`, `packages/assembly/vitest.stryker.config.ts:11-22`, `packages/app/src/ui/machinery-panel.ts:589-641,900-901` |

---

### 1.2 Six Critical Live `9b96379` Architectural Catches (Verified Before Writing a Single Line of Code)

Direct inspection of `/var/tmp/sjcad-w35-plan` (`9b96379`) caught **6 subtle codebase invariants** that would otherwise trip Track B or Track C:

1. **Catch #1 — UI Mount Lives in `MachineryPanel` (`packages/app/src/ui/machinery-panel.ts`), NOT `assembly-panel.ts`:**
   - `packages/app/src/ui/assembly-panel.ts` is strictly the `M5.1` Multi-Level Assembly Tree / BOM / Parallel-Axis Inertia / Exploded View drawer (`0` HLR or calculation-bench controls).
   - **BOTH** prior `@sjcad/assembly` engineering benches — Wave 27 `mechanisms-bench` (`EQ-ASSY-006`/`007`) and Wave 31 `springs-belleville-bench` (`EQ-ASSY-008`/`009`) — live in **`packages/app/src/ui/machinery-panel.ts`** (`Tab 3: HLR 2D Drawing`, `HlrSourceKind` at `protocol.ts:981-986`, reusing `.mach-mechanisms-controls` at `styles.css:1647-1651`).
   - Mounting `[hidden]` `this.#bearingsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-bearings-controls'`) directly after `this.#springsControlsEl` at **`machinery-panel.ts:641` & `901`** requires **`0` edits to `main.ts`, `cad-client.ts`, `viewport/**`, `styles.css`, AND `assembly-panel.ts`**, preserves `52 -> 52` unchanged Worker RPCs, and guarantees **`0.0000%` drift across ALL `37/37` historical Layer 2 golden directories (`01`–`37`)**!
2. **Catch #2 — Workspace DAG `@sjcad/assembly -> {@sjcad/kernel}` ONLY (Zero `@sjcad/interchange` Dependency):**
   - `packages/assembly/package.json:18-20` depends ONLY on `"@sjcad/kernel": "*"` (NOT `@sjcad/interchange`).
   - Therefore `packages/assembly/src/bearings/` MUST NOT import `@sjcad/interchange`. Instead, `buildBearingLifeSchematic2D()` and `buildShaftPreloadSchematic2D()` return pure-TS `BearingSchematicGeometry2D` (`cutPolylines`, `penPolylines`, `constrPolylines`, `circles`, `widthMm`, `heightMm`), and `packages/app/src/worker/cad.worker.ts` maps them directly into `@sjcad/interchange`'s `Export2DDocument` via existing `buildBench2DDocument(...)` (`cad.worker.ts:4440, 4641`) -> `exportLightburnSvg` / `exportAc1015Dxf` (`auditDxf` `0` errors) / `exportBenchHlrArtifact`. This keeps the `ADR 012` DAG 100% pure AND saves `~1.5 KB` of redundant Br11 SVG/DXF writer code in `P-18`!
3. **Catch #3 — Explicit `10`-File Array in `packages/assembly/vitest.stryker.config.ts:11-22`:**
   - `packages/assembly/vitest.stryker.config.ts:11-22` lists `10` explicit test files (NOT a glob!). Phase 35A Track B **MUST** append `'tests/bearings/bearing-life-iso281.test.ts'` and `'tests/bearings/shaft-preload-thermal.test.ts'` (`10 -> 12`) so local & CI Stryker execute both new suites.
4. **Catch #4 — `@sjcad/assembly` Has `8` Shards (`10` Mutated Files), Advancing to `10` Shards (`12` Mutated Files):**
   - Live `scripts/run-mutation-summary.mjs:142-151`, `.github/workflows/mutation.yml:486-525`, and `w11-group-q-tools.test.ts:735-742` have **`8` shards** for `@sjcad/assembly` (because `assembly-schema-se3` bundles `4` files and `mate-solver.ts` splits into `2` shards across `10` files in `packages/assembly/stryker.config.json:18-27`).
   - Wave 35 appends `2` new shards (`assembly-bearings-iso281`, `assembly-bearings-preload`), advancing `@sjcad/assembly` from **`8 -> 10` shards** (`10 -> 12` mutated files), global shards **`125 -> 127`**, Phase 2A modules **`120 -> 122`**, and total pure modules **`137 -> 139`** (`20` split files preserved!).
5. **Catch #5 — Exact `807` Assertion in `packages/app/tests/w34-cam-holemaking-thread-tap.test.ts:192`:**
   - Live `w34-cam-holemaking-thread-tap.test.ts:192` asserts exact `expect(entryKeys).toHaveLength(807);`. Track C **MUST** relax `L192` to `expect(entryKeys.length).toBeGreaterThanOrEqual(807);` when Wave 35 appends `10` lexicographic `mach-brg-*` `OR-14` entries (`807 -> 817`, `33` prefixes unchanged), locking exact `817 / 33` in new `packages/app/tests/w35-assembly-bearing-l10h-preload.test.ts`.
6. **Catch #6 — Zero-Init-Deref `Object.freeze` Static Catalogs for Wave 36 `W36-R1a` Harvestability:**
   - Every static catalog in `packages/assembly/src/bearings/` (`BEARING_CATALOG_PRESETS`, `BEARING_LUBRICANT_CATALOG`, `BEARING_CONTAMINATION_PRESETS`, `BEARING_HOUSING_MATERIAL_CATALOG`, `BEARING_WORKBENCH_PRESETS`) uses top-level literal `Object.freeze({...})` with **zero module-init dereferences** so Wave 36 Stage 0A (`W36-R1a`) can externalize all `5` tables into `shop-catalogs-v1.json` with `0` domain `.ts` edits!

---

### 1.3 Single Executive Recommendation

**Lock Option B (`@sjcad/assembly` — Owner Vertical Rank #2: Industrial Machinery & Mechanical Assemblies, idle 4 waves since Wave 31 `v1.20.0`): Rolling-Element Bearing ISO 281:2007 `L10h` / `L_nmh` Fatigue Life (`EQ-ASSY-010`) & Duplex Angular-Contact / Tapered-Roller Shaft Preload, Lamé Press-Fit Clearance & Differential Thermal-Growth Bench (`EQ-ASSY-011`, `Trap B1`–`Trap B6`)** as Wave 35 (`v1.24.0`)'s sole flagship vertical:

1. **Module 1 — `packages/assembly/src/bearings/bearing-life-iso281.ts` (`EQ-ASSY-010`, `Q-01` shard `assembly-bearings-iso281`, `<= 520 LOC`, `33` exports):**
   - **ISO 281:2007 Fatigue Life, Lubrication Viscosity Ratio & Reliability (`Trap B1`):** Evaluates equivalent dynamic load $P$ ($F_r$ when $F_a/F_r \le e$, else $X F_r + Y F_a$), basic rating life $L_{10} = (C/P)^p$ ($p=3$ ball, $10/3$ roller) & $L_{10h} = \frac{10^6}{60n}L_{10}$, continuous 3-parameter Weibull reliability factor $a_1(R) = 0.05 + 0.95\left(\frac{\ln(100/R)}{\ln(100/90)}\right)^{2/3}$, reference viscosity $\nu_1(d_m,n)$, Walther/ASTM D341 oil/grease operating viscosity $\nu(T_{\text{op}})$ (plus `'owner-measured'` override), viscosity ratio $\kappa = \nu/\nu_1$ clamped to $[0.1, 4.0]$ with boundary-starvation failure guard for $\kappa_{\text{raw}} < 0.1$ (`Trap B1a`), exact ISO 281:2007 §6.2.4 closed-form $a_{\text{ISO}}$ across all `3` $\kappa$ regimes for both radial ball and radial roller bearings (capped strictly at `50.0`), contamination collapse & rescue (`Trap B1b/c`), and modified rating life $L_{nm} = a_1 a_{\text{ISO}} L_{10}$ / $L_{nmh} = a_1 a_{\text{ISO}} L_{10h}$.
   - **Static Brinelling Safety & Non-Locating Cylindrical Roller Axial Guard (`Trap B2`):** Evaluates static equivalent load $P_0 = \max(F_r, X_0 F_r + Y_0 F_a)$, static safety $S_0 = C_0 / P_0$ (`Trap B2a` brinelling fail $S_0 < 1.0$), strict rejection of sustained axial load on non-locating `NU206` (`Trap B2b` -> `'non-locating-axial-fail'`), and high-$F_a/F_r > e$ load-factor penalty on deep-groove `6204-2RS` (`Trap B2c`).
   - **Limiting Speed Envelope & High-Speed Rolling-Element Skidding Guard (`Trap B3`):** Evaluates grease vs oil limiting speed $n/n_{\text{lim}}$ (`Trap B3a` overspeed fail, `Trap B3c` oil-jet rescue), $d_m \cdot n$ speed index, and anti-skidding minimum radial load $F_{r,\min} = 0.01C$ (ball) / $0.02C$ (roller) (`Trap B3b`).
   - **1:1 `machining` Schematic Geometry & 3D Wireframe Overlay:** `buildBearingLifeSchematic2D()` (`B × D` exact outer envelope, e.g. `15.000000 × 68.000000 mm` for `BaseB1`) + `buildBearingLifeOverlay3D()` (`Float32Array`).

2. **Module 2 — `packages/assembly/src/bearings/shaft-preload-thermal.ts` (`EQ-ASSY-011`, `Q-01` shard `assembly-bearings-preload`, `<= 520 LOC`, `26` exports):**
   - **Duplex `DB`/`DF`/`DT` Spread Rigidity & Overhang Reactions (`Trap B5c`):** Computes exact effective spread $L_{\text{eff}} = L_{\text{span}} + 2a_{\text{off}}$ (`DB`), $L_{\text{span}} - 2a_{\text{off}}$ (`DF`, guarding $L_{\text{eff}} \le 0$ collapse -> `'df-spread-collapse-fail'`), $L_{\text{span}}$ (`DT`), plus bearing A/B cantilever reactions $R_A, R_B$.
   - **Thick-Wall Lamé Press-Fit & Dissimilar-Alloy Radial Thermal Clearance (`Trap B4`):** Computes exact hollow/solid Lamé inner-ring expansion factor $k_{\text{inner}}$ & outer-ring contraction factor $k_{\text{outer}}$, ring $\Delta T$ crush $\Delta_{t,\text{ring}} = \alpha_b d_m (T_i - T_o)$, dissimilar housing thermal fit loss $\Delta_{\text{fit,loss}} = (\alpha_h - \alpha_b) D (T_h - T_{\text{amb}})$ (`Trap B4b` catches hot 6061-T6 aluminum housing outer-ring spinning!), and operating clearance $C_{\text{op}}$ (`Trap B4a` crush fail vs `Trap B4c` C3 clearance rescue).
   - **Axial Differential Thermal Growth, Duplex Thermal Seizure vs Relief & Hertzian Lift-Off (`Trap B5`, `Trap B6`):** Computes signed pair thermal shift $\Delta\delta_{\text{pair,DF}} = +\Delta L_{\text{th}} + \Delta_{t,\text{ring}}/\tan\alpha$ (`Trap B5a` `DF` thermal seizure) vs $\Delta\delta_{\text{pair,DB}} = -\Delta L_{\text{th}} + \Delta_{t,\text{ring}}/\tan\alpha$ (`Trap B5b` `DB` relief rescue), exact Palmgren/Harris Hertzian lift-off threshold $F_{a,\text{liftoff}} = 2^{1/m} F_{pr,\text{th}}$ (`2.828427124746 * F_pr,th` ball, `2.160119477785 * F_pr,th` roller), deterministic 60-iteration bisection for $F_{aA}, F_{aB}$ & operating axial stiffness $k_{a,\text{pair}}$ (`Trap B6a/b`), and `DT` tandem reverse-thrust fail (`Trap B6c`).
   - **Unified Workbench, 1:1 `machining` Schematic Geometry, 3D Overlay & `K-08 3×` Reports:** `buildShaftPreloadSchematic2D()` (`(L_span + B) × D` exact outer envelope, e.g. `115.000000 × 68.000000 mm` for `BaseB2`), `buildShaftPreloadOverlay3D()`, `renderBearingsBenchMarkdown()`, `serializeBearingsBenchJson()`, and `buildBearingWorkbench()`.

3. **Zero-Drift Contextual `MachineryPanel` Integration (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`assembly-panel.ts`):**
   - Mirror Wave 27 & Wave 31's exact additive pattern on existing `GENERATE_HLR_DRAWING` & `EXPORT_HLR_DRAWING` by appending `'bearing-life-preload-bench'` to `HlrSourceKind` (`protocol.ts:986`) and adding optional `bearings?: MachineryBearingsRequestParams` & `bearingsReport?: MachineryBearingsReportPayload`.
   - Mount `[hidden]` `this.#bearingsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-bearings-controls'`) right after `this.#springsControlsEl` (`machinery-panel.ts:641, 901`), syncing all `3` linear `mm` inputs (`mach-brg-span-mm`, `mach-brg-shaft-fit-mm`, `mach-brg-housing-fit-mm`) via `mmVals` + `bindMmFields` + `syncUnitFieldGroup` (`0.000 µm` parity!), guaranteeing **`0.0000%` drift across ALL `37/37` historical Layer 2 golden dirs `01`–`37`**!

---

## 2. Candidate Evaluation Matrix, Zero-Duplication Audit & Zero-Drift Proof

### 2.1 Wave 35 (`v1.24.0`) Multi-Vertical Candidate Trade Study

Recent vertical rotation cadence: **`W29 Leather -> W30 CAM -> W31 Assembly -> W32 Leather -> W33 Horology -> W34 CAM`**. Evaluating the three active candidates off `v1.23.0` (`9b96379`):

| Evaluation Criterion | **Option B (`@sjcad/assembly`, Owner Rank #2): Rolling-Element Bearing ISO 281 `L10h`/`L_nmh` & Duplex Preload / Thermal-Growth Bench (`EQ-ASSY-010`/`011`)** *(RECOMMENDED)* | **Option A (`@sjcad/leather`, Owner Rank #1): Watch-Strap Padded Bombé Taper, Spring-Bar Tube Clearance & Skive-Profile Bench** | **Option D (`@sjcad/horology`, Owner Rank #3): Horological Tourbillon / Breguet Overcoil Terminal Curve & Hair-Spring Poising Bench** |
| :--- | :--- | :--- | :--- |
| **Vertical Rotation Cadence & Idle Time** | **BEST — IDLE LONGEST (4 waves since Wave 31 `v1.20.0`)!** Completes exact rotation `W32 Leather -> W33 Horology -> W34 CAM -> W35 Assembly`. | Idle 3 waves (since Wave 32 `v1.21.0`); ideal candidate for **Wave 36 (`v1.25.0`)**. | Just shipped in Wave 33 (`v1.22.0`, 2 waves ago). |
| **Daily Shop & Golden Project Impact (`OWNER-INPUTS.md` §2, §5)** | **HIGHEST MECHANICAL RELIABILITY VALUE:** Directly closes `MG-2` (Two-Stage Gear Reducer bearing life, tapered-roller preload & shaft/housing fit thermal verification) and CNC spindle/rotary-head bearing selection, preventing the 6 classic shop bearing failures (starved film, static brinelling / NU206 axial misuse, overspeed/skid, fit+ΔT clearance crush & Al housing fit loss, DF thermal seizure, and preload lift-off). | High value for `LG-5` watch strap; queued cleanly for Wave 36. | High specialist value (`HG-3`), deferred after Wave 33. |
| **`Q-01` Fleet Strategic Yield (`50387312562`)** | **HIGH:** Pairs with Track A `@sjcad/cam` `49% -> 51%` locked ratchet (`54.48%` live) while adding `2` high-kill (`>= 85%`) pure-TS shards to `@sjcad/assembly` (`8 -> 10` shards, lifting `71.48% -> ~73.5%+` and setting up a Wave 36 `@sjcad/assembly` `67% -> 70%` ratchet!). | Moderate yield (`51.22%`, `25` shards). | Already ratcheted `65% -> 70%` in Wave 34 (`73.31%`). |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`assembly-panel.ts`**, reuses `buildBench2DDocument` & `exportBenchHlrArtifact` (`+0 B` duplicate SVG/DXF writers!), **`0.0000%` drift on `37/37` historical goldens**! | Clean `[hidden]` mount in `LeatherPanel`. | Clean `[hidden]` mount in `HorologyPanel`. |
| **License & IP Hygiene** | **100% Clean** — textbook ISO 281:2007 closed-form equations, Walther/ASTM D341, Lamé cylinder elasticity, Palmgren/Harris Hertzian preload; zero copyrighted lookup tables. | Clean. | Clean. |
| **Verdict** | **SELECTED — Wave 35 (`v1.24.0`) Primary Flagship** | **Queued — Wave 36 (`v1.25.0`)** | **Queued — Wave 37 (`v1.26.0`)** |

---

### 2.2 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/assembly/src/**` (`19` files, `255` unique exports) and `packages/{kernel,interchange,leather,horology,cam}/src/**` inside `/var/tmp/sjcad-w35-plan` (`9b96379`) proves **zero overlap**:

| Package / File | Existing Capability | Exact Separation / Reuse (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/kernel` (`machinery/bearings.ts:11-299`) | Generates cosmetic 3D B-Rep solids of ISO 15 deep-groove bearings (`608`, `6000`–`6305`) using `d, D, B` only. | **Strictly orthogonal:** 3D modeling geometry only — has **`0` dynamic/static/fatigue load ratings (`C, C_0, C_u`)**, **`0` ISO 281 `L10`/`L10h`/`a_1`/`a_ISO`/`L_nmh`**, **`0` viscosity/lubrication/skidding/speed physics**, **`0` angular-contact/tapered-roller/cylindrical-roller series**, **`0` Lamé press-fit clearance crush**, and **`0` duplex DB/DF/DT preload/thermal kinematics**! |
| `@sjcad/horology` (`winding/automatic-rotor-and-magic-lever.ts`) | Computes miniature watch-rotor ball vs sleeve friction torque and `5,000 g` shock brinelling (`EQ-HORO-013`). | **Strictly orthogonal:** horological watch-rotor winding only; zero ISO 281 fatigue life, lubrication EHD film, or duplex shaft preload. |
| `@sjcad/assembly` (`mechanisms/bolted-joint-and-shaft-keyway.ts`, `springs/*`) | Bolted joints, shaft keyways (`EQ-ASSY-007`), helical & Belleville springs (`EQ-ASSY-008`/`009`). | **Strictly orthogonal:** establishes exact `@sjcad/assembly` pure-TS bench, `sourceTag` provenance, and LF-only Markdown/JSON report pattern. |
| `@sjcad/app` (`worker/cad.worker.ts:4440, 4641-4683`) | `buildBench2DDocument`, `makeBenchHlrPreview`, `exportBenchHlrArtifact` (using `@sjcad/interchange` `exportLightburnSvg`, `exportAc1015Dxf`). | **REUSE DIRECTLY** in `cad.worker.ts` for `'bearing-life-preload-bench'` -> **`+0 B` duplicate SVG/DXF code** and preserves `@sjcad/assembly -> {@sjcad/kernel}` acyclic DAG untouched! |

---

### 2.3 Zero-`main.ts`/`styles.css`/`assembly-panel.ts`-Edit Proof & Zero-Golden-Drift `MachineryPanel` Mount (`37 / 37` Historical Goldens Locked)

Direct inspection of `/var/tmp/sjcad-w35-plan` (`9b96379`) proves Option B requires **`0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, `styles.css`, and `assembly-panel.ts`** and guarantees **`0.0000%` pixel drift across ALL `37 / 37` historical golden directories (`01`–`37`)**:

1. **Opaque Worker Pass-Through (`main.ts`, `cad-client.ts`):** `MachineryPanel`'s `onGenerateHlr(params)` and `onExportHlrPackage(format, params)` pass `HlrPreviewRequestParams` opaquely through `cad-client.ts` to `handleGenerateHlrPreview` (`cad.worker.ts:4691`) and `handleExportHlrOrSetupPackage` (`cad.worker.ts:4791`). Adding an early short-circuit `if (params.source === 'bearing-life-preload-bench')` right after `springs-belleville-bench` (`L4699` and `L4802`) executes strictly BEFORE `withHlrTargetShape(...)` -> **`0` OCCT calls (`P-13 = 0`)** and **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**.
2. **Zero-`styles.css`-Edit Proof (`styles.css:1647-1651`):** `.mach-mechanisms-controls[hidden]` and `.mach-mechanisms-controls` ALREADY style both `#mechanismsControlsEl` and `#springsControlsEl`! Mounting `this.#bearingsControlsEl` with `className: 'mach-mechanisms-controls'` and `hiddenEl(...)` right after `this.#springsControlsEl` (`machinery-panel.ts:641, 901`) requires **`0` lines edited in `styles.css`**.
3. **Exhaustive Scan of ALL `37 / 37` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   - Only `7` of `37` historical scripts open `machinery-panel` (`10-w6`, `20-w17`, `22-w19`, `23-w20`, `25-w22`, `30-w27`, `34-w31`) and **none** ever select `'bearing-life-preload-bench'`.
   - **Verified Cross-Wave Regression Guards (Exact Live `9b96379` Line Anchors):**
     - **`machinery-panel.ts:590-591` (`w31-assembly-springs-belleville.test.ts:130-131`):** Track C **MUST** preserve `this.#mechanismsControlsEl.hidden = v !== 'mechanisms-bench';` (`L590`) and `this.#springsControlsEl.hidden = v !== 'springs-belleville-bench';` (`L591`) **verbatim**, appending `this.#bearingsControlsEl.hidden = v !== 'bearing-life-preload-bench';` at `L592`!
     - **`packages/app/tests/w34-cam-holemaking-thread-tap.test.ts:192`:** Track C **MUST** relax exact `expect(entryKeys).toHaveLength(807);` to `expect(entryKeys.length).toBeGreaterThanOrEqual(807);` when `OR-14` advances `807 -> 817`, locking exact `817 / 33` in new `packages/app/tests/w35-assembly-bearing-l10h-preload.test.ts`.
     - **`packages/app/e2e/hover-help.spec.ts:197-203`:** Visits `'springs-belleville-bench'` (`L197-199`) and resets to `'active-document'` (`L200-202`) -> Track C inserts a `'bearing-life-preload-bench'` check (`selectOption('bearing-life-preload-bench')`, `toBeVisible()` on `mach-bearings-controls`, `check('panel:hlr:bearings')`) right before `L200` and adds `toBeHidden()` on `mach-bearings-controls` right after `L202`!

---

## 3. Exact Headless `@sjcad/assembly` Architecture, TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Verified Live `v1.23.0` `9b96379` Line Anchors)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.23.0` (`9b96379`) Line Anchors |
| :--- | :--- | :--- | :--- |
| `P-18` Stage 0A *(Locked by `@hamilton` `A31` Rec. #3)* | `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts` | `[EDIT]` *(Mandatory Sequential Stage 0A)* | Reclaim `P-18` headroom off live `487,982 B` to **`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap** via **`W35-R1a` (`103 -> 107` before `knowledge-pack-vite-plugin.ts:1456`)** harvesting `#104 THREAD_MILL_STANDARD_CATALOG` (`thread-milling-kinematics.ts:52-62`), **`#105 HOLEMAKING_TOOL_MATERIAL_CATALOG` (`deep-hole-and-rigid-tap.ts:33-39`)**, `#106 HOLEMAKING_MATERIAL_FACTORS_CATALOG` (`L42-48`), and `#107 MACHINE_SPINDLE_DECEL_REV_PER_S2` (`L51-53`) + `W35-R2..R4` cold compaction; **HOLD ALL THREE JSON CAPS (`canonical <= 1,650 KB`, `main <= 650 KB`, `worker <= 1,150 KB` at `w12:1906,2097,2610-2611,2627-2628`) + mandatory Stage 0A `worker <= 1,100,000 B` checkpoint**; **`NO STAGE 0B`** (`+0 B` frozen WASM `4,633,543 B`); `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`. |
| `Q-01` & `Q-04` *(Locked by `@hamilton` `A31` Rec. #4)* | `packages/cam/stryker.config.json`, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 35A Track A)* | Lock `@hamilton` `A31` binding upward `@sjcad/cam` `Q-01` floor ratchet at `packages/cam/stryker.config.json:48` (**`49 -> 51`**, floor vector **`60/50/48/70/67/51`**, `@sjcad/assembly` double-locked `67%`, `0` urgent shard splits, global max `cam-verify 26.55 min <= 33.0 min` watch) + CLI exit-1 negative control (`50/50 < 51.00%`) at `w11-group-q-tools.test.ts:545,1499,1508-1509,1525`; AND proactively split `Q-04` **`11 -> 12` `LINT_GROUPS`** at `scripts/run-lint.mjs:61-76` (`app-src-core` [`27` files, `tsconfig.json`] + `app-src-worker` [`cad.worker.ts`, `tsconfig.worker.json`], preserving `scripts/run-lint.mjs:150` `Math.min(12, ...)` & `w11:360` UNCHANGED, updating `w11:354,364` `11 -> 12`). **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/assembly` | `packages/assembly/src/bearings/bearing-life-iso281.ts` | `[NEW]` *(Ph. 35A Track B)* | Pure-TS `EQ-ASSY-010`: `6`-bearing catalog, `6`-lubricant Walther/ASTM D341 catalog, `6`-class contamination catalog (all zero-init-deref `Object.freeze`), ISO 281:2007 $P, L_{10}, L_{10h}, a_1(R), \nu_1, \kappa, a_{\text{ISO}}, L_{nm}, L_{nmh}, P_0, S_0, n/n_{\text{lim}}, d_m n, F_{r,\min}$, `Trap B1`–`B3`, `buildBearingLifeSchematic2D`, `buildBearingLifeOverlay3D`. `<= 520 LOC`, `0` OCCT/DOM/Three.js/`@sjcad/interchange` imports, `33` exports. |
| `@sjcad/assembly` | `packages/assembly/src/bearings/shaft-preload-thermal.ts` | `[NEW]` *(Ph. 35A Track B)* | Pure-TS `EQ-ASSY-011`: `5`-alloy shaft/housing thermal-elastic catalog + `BEARING_WORKBENCH_PRESETS` (zero-init-deref `Object.freeze`), `DB`/`DF`/`DT` $L_{\text{eff}}$ & reactions, thick-wall Lamé $k_{\text{inner}}/k_{\text{outer}}$, radial $\Delta T$ & Al-housing fit loss (`Trap B4`), signed `DF` seizure vs `DB` relief & `L_eff <= 0` collapse (`Trap B5`), Hertzian `2^(1/m)` lift-off & 60-iter bisection (`Trap B6`), `buildShaftPreloadSchematic2D`, `buildShaftPreloadOverlay3D`, `K-08 3×` LF-only Markdown/JSON & `buildBearingWorkbench`. `<= 520 LOC`, `26` exports. |
| `@sjcad/assembly` | `packages/assembly/src/bearings/index.ts` | `[NEW]` *(Ph. 35A Track B)* | Subfolder barrel ONLY re-exporting `./bearing-life-iso281.js` & `./shaft-preload-thermal.js` (`packages/assembly/src/index.ts` & `stryker.config.json` untouched during Track B -> strictly **`+0 B` App JS**!). |
| `@sjcad/assembly` | `packages/assembly/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 35A Track B)* | **MANDATORY LIVE CATCH #3:** Append `'tests/bearings/bearing-life-iso281.test.ts'` & `'tests/bearings/shaft-preload-thermal.test.ts'` to explicit `10`-file `include` array at **`L11-22`** (`10 -> 12`; disjoint from Track A!). |
| `@sjcad/assembly` | `packages/assembly/tests/bearings/{bearing-life-iso281,shaft-preload-thermal}.test.ts` | `[NEW]` *(Ph. 35A Track B)* | Pure-TS Node Vitest suites (`0` OCCT imports) locking all `25` IEEE-754 fixtures + `'owner-measured'` flips + every singularity throw + exact `B × D` & `(L_span+B) × D` 2D bounds + 3D `Float32Array` finite coords + `K-08 3×` SHA-256 -> `>= 92%` V8 lines, **`>= 80%` local Stryker** on BOTH modules. |
| `@sjcad/assembly` & `Q-01` | `packages/assembly/src/index.ts`, `packages/assembly/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 35B Track C)* | Append `export * from './bearings/index.js';` right after **`packages/assembly/src/index.ts:98`** (`0` `TS2308` across `314` combined symbols); append `"src/bearings/bearing-life-iso281.ts"` & `"src/bearings/shaft-preload-thermal.ts"` after **`packages/assembly/stryker.config.json:27`** (**HOLD `L32` `"break": 67` during expansion!**); register `assembly-bearings-iso281` & `assembly-bearings-preload` right after `run-mutation-summary.mjs:150`, `mutation.yml:525` (update `L1,12,786`), and `w11-group-q-tools.test.ts:536-537,633,742,772-790,985,1838-1903` (**`125 -> 127` shards, `assembly 8 -> 10` shards / `10 -> 12` files, `120 -> 122` Ph. 2A modules, `137 -> 139` pure modules, `20` split files preserved!**). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 35B Track C)* | Append `'bearing-life-preload-bench'` to `HlrSourceKind` (`protocol.ts:986`); add `MachineryBearingsRequestParams` & `MachineryBearingsReportPayload` after `L1078`; add optional `bearings?` after `L1128` & `bearingsReport?` after `L1170` (**`52 -> 52` unchanged `WorkerRequest` variants at `L2041-2332`!**); add `evaluateBearingsBench()` right after `cad.worker.ts:4642`, widen `makeBenchHlrPreview` `extra` at `L4648`, and short-circuit `'bearing-life-preload-bench'` right after `L4699` & `L4802` -> **`0` OCCT calls (`P-13 = 0`)**. |
| `@sjcad/app` | `packages/app/src/ui/machinery-panel.ts` | `[EDIT]` *(Ph. 35B Track C)* | Add `formatBearingsSummary` right after **`L318`** *(Hamilton Rec. #5 — `formatSpringsSummary` ends at `L318`, before `class MachineryPanel` at `L324`!)* & dispatch in `formatHlrSummary` after `L282`; add `#bearingsControlsEl` & `#bearingsReportEl` after `L359`; add `brgSpan`, `brgShaftFit`, `brgHousingFit` to `mmVals` (`L411`), `bindMmFields` (`L694`), & `syncUnitFieldGroup` (`L943`, `0.000 µm` parity!); preserve `L590-591` verbatim & append `this.#bearingsControlsEl.hidden = v !== 'bearing-life-preload-bench';`; mount `this.#bearingsControlsEl` (`className: 'mach-mechanisms-controls'`, `testId: 'mach-bearings-controls'`) right after `L641` & `L901`; wire `isBrg` in `collectHlrParams` (`L720-755`) & `hlr.bearingsReport` after `L1253`; **`0` runtime `@sjcad/assembly` imports (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`assembly-panel.ts`!)**. |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 35B Track C)* | Append `{ value: 'bearing-life-preload-bench', label: 'Rolling-Element Bearing ISO 281 L10h & Preload / Thermal Bench' }` to `uiSelectOptions['mach-hlr-source']`; add `5` `uiSelectOptions` (`mach-brg-mode`, `mach-brg-preset`, `mach-brg-lube`, `mach-brg-arrangement`, `mach-brg-housing-mat`) (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh; insert `10` lexicographic `OR-14` `mach-brg-*` entries (`807 -> 817`, `33` prefixes unchanged, category `'Machinery & Sheet Metal'`, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w34-cam-holemaking-thread-tap,w35-assembly-bearing-l10h-preload,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w35-assembly-bearing-l10h-preload}.spec.ts`, `packages/app/handson/scripts/38-w35-assembly-bearing-l10h-preload.handson.ts`, `docs/handson/scripts/38-w35-assembly-bearing-l10h-preload.md`, `docs/manual/{README,04-assemblies-machinery-and-sheet-metal,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 35B Track C)* | Relax `w34-cam-holemaking-thread-tap.test.ts:192` (`toHaveLength(807)` -> `toBeGreaterThanOrEqual(807)`); new `w35-assembly-bearing-l10h-preload.test.ts` locking `817/33`, `52 -> 52`, Single-Side Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport`/`styles.css`/`assembly-panel.ts`, `0.000 µm` parity across all `3` linear inputs, 1:1 SVG/`AC1015` DXF (`auditDxf` `0` errors, `<= 1e-4 mm` envelope), `0` Bridgeport DRO sheets (`findForbiddenCncCodeTokens === []` per Hamilton Rec. #6), & `K-08 3×`; `OR-18` `93 -> 95` (`EQ-ASSY-010`/`EQ-ASSY-011` appended after `04-assemblies-machinery-and-sheet-metal.md:179`, append `Trap B1`–`Trap B6` right after **`08-calibration-accuracy-audit-and-diagnostics.md:95`** & sync §3 counts at **`L103, L106`** [Hamilton Rec. #5], `"1.24.0"`, preserving `"adr"`, `manual-science-audit.test.ts:527,531` `33 -> 34` tests); Playwright E2E (`65 -> 66` across `43 -> 44` `.spec.ts` files) + `hover-help.spec.ts:199-203`; Layer 2 Script `38` (`159 -> 163`, `4/4 PROVED_FAIL`, `0` hooks, **`37/37` historical golden dirs `01`–`37` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`59` New vs `255` Existing = `314` Combined, `0` Collisions)

An empirical Node.js export walker executed directly against `/var/tmp/sjcad-w35-plan/packages/assembly/src/**` (`19` `.ts` files, `255` unique exports) proved **`0` `TS2308` collisions** and **`0` internal duplicates** across all **`59` proposed new exports (`33` in Module 1 + `26` in Module 2)**.

#### Module 1 — `packages/assembly/src/bearings/bearing-life-iso281.ts` (`EQ-ASSY-010`, `33` Exports, `<= 520 LOC`)

```ts
export type BearingBenchErrorCode =
  | 'INVALID_BEARING_LIFE_PARAMS'
  | 'INVALID_LUBRICANT_PARAMS'
  | 'INVALID_PRELOAD_THERMAL_PARAMS'
  | 'INVALID_BEARING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 35 ISO 281 bearing life & shaft preload/thermal validation. */
export class BearingBenchError extends RangeError {
  readonly code: BearingBenchErrorCode;
  constructor(code: BearingBenchErrorCode, message: string) {
    super(message);
    this.name = 'BearingBenchError';
    this.code = code;
  }
}

export type BearingSourceTag = 'reference-default' | 'owner-measured';
export type BearingPresetId =
  | '6204-2RS'
  | '6008'
  | '7206-B-40deg'
  | '7008-C-15deg'
  | '30206'
  | 'NU206';
export type BearingRollingType = 'radial-ball' | 'radial-roller';
export type BearingLubricantId =
  | 'iso-vg-32'
  | 'iso-vg-46'
  | 'iso-vg-68'
  | 'iso-vg-100'
  | 'lithium-spindle-grease'
  | 'lithium-ep2-grease';
export type BearingLubricationMethod = 'grease' | 'oil';
export type BearingContaminationClassId =
  | 'extreme-cleanliness'
  | 'high-cleanliness'
  | 'normal-cleanliness'
  | 'slight-contamination'
  | 'typical-contamination'
  | 'severe-contamination';

export type BearingAxialCapacityStatus = 'ok' | 'non-locating-axial-fail';
export type BearingLubricationStatus =
  | 'ok'
  | 'mixed-film-warn'
  | 'boundary-film-warn'
  | 'starved-boundary-fail';
export type BearingStaticSafetyStatus = 'ok' | 'low-static-margin-warn' | 'brinelling-fail';
export type BearingSpeedStatus = 'ok' | 'near-speed-limit-warn' | 'overspeed-fail';
export type BearingSkidStatus = 'ok' | 'light-load-warn' | 'skidding-risk-fail';
export type BearingLifeStatus = 'ok' | 'life-marginal-warn' | 'life-below-target-fail';

export interface BearingCatalogSpec {
  readonly id: BearingPresetId;
  readonly label: string;
  readonly bearingType: BearingRollingType;
  readonly boreDiaMm: number;
  readonly outerDiaMm: number;
  readonly widthMm: number;
  readonly pitchDiaMm: number;
  readonly dynamicRatingCN: number;
  readonly staticRatingC0N: number;
  readonly fatigueLimitCuN: number;
  readonly axialRatioE: number;
  readonly factorXHigh: number;
  readonly factorYHigh: number;
  readonly staticX0: number;
  readonly staticY0: number;
  readonly contactAngleDeg: number;
  readonly loadCenterOffsetAMm: number;
  readonly limitingSpeedGreaseRpm: number;
  readonly limitingSpeedOilRpm: number;
  readonly axialLoadCapable: boolean;
  readonly axialDeflectionCoeffK: number;
  readonly defaultRadialClearanceCNMm: number;
  readonly sourceTag: BearingSourceTag;
}

export interface CustomBearingSpecOverride {
  readonly dynamicRatingCN?: number | undefined;
  readonly staticRatingC0N?: number | undefined;
  readonly fatigueLimitCuN?: number | undefined;
  readonly limitingSpeedGreaseRpm?: number | undefined;
  readonly limitingSpeedOilRpm?: number | undefined;
}

export interface BearingLubricantSpec {
  readonly id: BearingLubricantId;
  readonly label: string;
  readonly viscosity40CMm2PerS: number;
  readonly viscosity100CMm2PerS: number;
  readonly defaultMethod: BearingLubricationMethod;
  readonly sourceTag: BearingSourceTag;
}

export interface BearingContaminationSpec {
  readonly id: BearingContaminationClassId;
  readonly label: string;
  readonly factorEc: number;
  readonly sourceTag: BearingSourceTag;
}

export interface BearingLifeIso281Input {
  readonly bearingId: BearingPresetId;
  readonly radialLoadN: number;
  readonly axialLoadN: number;
  readonly speedRpm: number;
  readonly lubricantId: BearingLubricantId;
  readonly operatingTempC: number;
  readonly lubricationMethod?: BearingLubricationMethod | undefined;
  readonly contaminationClass?: BearingContaminationClassId | undefined;
  readonly reliabilityPct?: number | undefined;
  readonly targetLifeHours?: number | undefined;
  readonly measuredViscosityMm2PerS?: number | undefined;
  readonly customContaminationFactorEc?: number | undefined;
  readonly customBearing?: CustomBearingSpecOverride | null | undefined;
}

export interface BearingLifeIso281Result {
  readonly bearingId: BearingPresetId;
  readonly bearingType: BearingRollingType;
  readonly pitchDiaMm: number;
  readonly dynamicRatingCN: number;
  readonly staticRatingC0N: number;
  readonly fatigueLimitCuN: number;
  readonly lifeExponentP: number;
  readonly equivalentDynamicLoadPN: number;
  readonly basicRatingLifeL10Mrev: number;
  readonly basicRatingLifeL10hHours: number;
  readonly reliabilityPct: number;
  readonly reliabilityFactorA1: number;
  readonly referenceViscosityNu1Mm2PerS: number;
  readonly operatingViscosityNuMm2PerS: number;
  readonly viscosityRatioKappaRaw: number;
  readonly viscosityRatioKappaEff: number;
  readonly contaminationFactorEc: number;
  readonly fatigueStressRatioEcCuOverP: number;
  readonly lifeModificationFactorAIso: number;
  readonly modifiedRatingLifeLnmMrev: number;
  readonly modifiedRatingLifeLnmhHours: number;
  readonly targetLifeHours: number;
  readonly staticEquivalentLoadP0N: number;
  readonly staticSafetyFactorS0: number;
  readonly limitingSpeedRpm: number;
  readonly speedRatio: number;
  readonly dmNFactorMmRpm: number;
  readonly minRadialLoadN: number;
  readonly minLoadRatio: number;
  readonly axialCapacityStatus: BearingAxialCapacityStatus;
  readonly lubricationStatus: BearingLubricationStatus;
  readonly staticSafetyStatus: BearingStaticSafetyStatus;
  readonly speedStatus: BearingSpeedStatus;
  readonly skidStatus: BearingSkidStatus;
  readonly lifeStatus: BearingLifeStatus;
  readonly passed: boolean;
  readonly sourceTag: BearingSourceTag;
  readonly warnings: readonly string[];
}

export interface BearingSchematicPolyline2D {
  readonly id: string;
  readonly points: readonly (readonly [number, number])[];
  readonly closed: boolean;
}

export interface BearingSchematicCircle2D {
  readonly id: string;
  readonly center: readonly [number, number];
  readonly radiusMm: number;
}

/** Pure-TS 1:1 mm schematic geometry (zero @sjcad/interchange import inside @sjcad/assembly). */
export interface BearingSchematicGeometry2D {
  readonly title: string;
  readonly widthMm: number;
  readonly heightMm: number;
  readonly cutPolylines: readonly BearingSchematicPolyline2D[];
  readonly penPolylines: readonly BearingSchematicPolyline2D[];
  readonly penCircles: readonly BearingSchematicCircle2D[];
  readonly constrPolylines: readonly BearingSchematicPolyline2D[];
}

export declare const BEARING_CATALOG_PRESETS: Readonly<Record<BearingPresetId, BearingCatalogSpec>>;
export declare const BEARING_LUBRICANT_CATALOG: Readonly<Record<BearingLubricantId, BearingLubricantSpec>>;
export declare const BEARING_CONTAMINATION_PRESETS: Readonly<Record<BearingContaminationClassId, BearingContaminationSpec>>;

export declare function computeWaltherViscosityMm2PerS(nu40Mm2PerS: number, nu100Mm2PerS: number, tempC: number): number;
export declare function computeIso281ReliabilityFactorA1(reliabilityPct: number): number;
export declare function computeIso281ReferenceViscosityNu1(pitchDiaMm: number, speedRpm: number): number;
export declare function computeIso281LifeFactorAIso(bearingType: BearingRollingType, kappaEff: number, ecCuOverP: number): number;
export declare function evaluateBearingLifeIso281(input: BearingLifeIso281Input): BearingLifeIso281Result;
export declare function buildBearingLifeSchematic2D(input: BearingLifeIso281Input, result: BearingLifeIso281Result): BearingSchematicGeometry2D;
export declare function buildBearingLifeOverlay3D(input: BearingLifeIso281Input, result: BearingLifeIso281Result): Float32Array;
```

#### Module 2 — `packages/assembly/src/bearings/shaft-preload-thermal.ts` (`EQ-ASSY-011`, `26` Exports, `<= 520 LOC`)

```ts
export type DuplexBearingArrangement = 'DB' | 'DF' | 'DT';
export type BearingHousingMaterialId =
  | 'steel-52100-4140'
  | 'cast-iron-gg25'
  | 'aluminum-6061-t6'
  | 'aluminum-7075-t6'
  | 'stainless-316l';

export type BearingSpreadStatus = 'ok' | 'df-narrow-spread-warn' | 'df-spread-collapse-fail';
export type BearingHousingFitStatus = 'ok' | 'housing-loose-warn' | 'housing-fit-loss-fail';
export type BearingClearanceStatus = 'ok' | 'negative-clearance-warn' | 'radial-clearance-crush-fail';
export type BearingThermalPreloadStatus =
  | 'not-applicable'
  | 'ok'
  | 'thermal-preload-loss-warn'
  | 'thermal-preload-high-warn'
  | 'thermal-seizure-fail';
export type BearingLiftoffStatus =
  | 'not-applicable'
  | 'ok'
  | 'near-liftoff-warn'
  | 'preload-liftoff-fail'
  | 'dt-unidirectional-warn'
  | 'dt-reverse-thrust-fail';

export type BearingWorkbenchMode =
  | 'bearing-life-iso281'
  | 'duplex-preload-thermal'
  | 'full-bearing-workbench';

export interface BearingHousingMaterialSpec {
  readonly id: BearingHousingMaterialId;
  readonly label: string;
  readonly thermalExpansionPerK: number;
  readonly elasticModulusMpa: number;
  readonly poissonRatio: number;
  readonly sourceTag: BearingSourceTag;
}

export interface CustomBearingHousingMaterialOverride {
  readonly shaftAlphaPerK?: number | undefined;
  readonly housingAlphaPerK?: number | undefined;
  readonly shaftElasticModulusMpa?: number | undefined;
  readonly housingElasticModulusMpa?: number | undefined;
}

export interface ShaftPreloadThermalInput {
  readonly bearingId: BearingPresetId;
  readonly arrangement: DuplexBearingArrangement;
  readonly bearingSpanMm: number;
  readonly overhangMm?: number | undefined;
  readonly shaftMaterialId: BearingHousingMaterialId;
  readonly housingMaterialId: BearingHousingMaterialId;
  readonly hollowShaftBoreMm?: number | undefined;
  readonly housingOuterDiaMm?: number | undefined;
  readonly shaftInterferenceMm: number;
  readonly housingInterferenceMm: number;
  readonly initialRadialClearanceMm?: number | undefined;
  readonly ambientTempC?: number | undefined;
  readonly innerRingTempC: number;
  readonly outerRingTempC: number;
  readonly shaftTempC?: number | undefined;
  readonly housingTempC?: number | undefined;
  readonly initialPreloadN: number;
  readonly externalRadialLoadN: number;
  readonly externalAxialLoadN: number;
  readonly customMaterial?: CustomBearingHousingMaterialOverride | null | undefined;
}

export interface ShaftPreloadThermalResult {
  readonly bearingId: BearingPresetId;
  readonly arrangement: DuplexBearingArrangement;
  readonly bearingSpanMm: number;
  readonly effectiveSpreadMm: number;
  readonly bearingARadialReactionN: number | null;
  readonly bearingBRadialReactionN: number | null;
  readonly lameInnerExpansionFactor: number;
  readonly lameOuterContractionFactor: number;
  readonly shaftFitClearanceLossMm: number;
  readonly housingFitClearanceLossOpMm: number;
  readonly radialThermalRingLossMm: number;
  readonly housingFitThermalLossMm: number;
  readonly effectiveHousingInterferenceMm: number;
  readonly initialRadialClearanceMm: number;
  readonly operatingRadialClearanceMm: number;
  readonly axialThermalDiffMm: number;
  readonly radialToAxialShiftMm: number;
  readonly pairThermalShiftMm: number;
  readonly initialPreloadDeflectionMm: number;
  readonly thermalPreloadDeflectionMm: number;
  readonly thermalPreloadForceN: number;
  readonly liftoffMultiplier: number;
  readonly preloadLiftoffForceN: number;
  readonly bearingAAxialLoadN: number;
  readonly bearingBAxialLoadN: number;
  readonly externalAxialDeflectionMm: number;
  readonly axialStiffnessNPerMm: number;
  readonly spreadStatus: BearingSpreadStatus;
  readonly housingFitStatus: BearingHousingFitStatus;
  readonly clearanceStatus: BearingClearanceStatus;
  readonly thermalPreloadStatus: BearingThermalPreloadStatus;
  readonly liftoffStatus: BearingLiftoffStatus;
  readonly passed: boolean;
  readonly sourceTag: BearingSourceTag;
  readonly warnings: readonly string[];
}

export interface BearingWorkbenchInput {
  readonly title?: string | undefined;
  readonly mode: BearingWorkbenchMode;
  readonly life?: BearingLifeIso281Input | undefined;
  readonly preload?: ShaftPreloadThermalInput | undefined;
}

export interface BearingWorkbenchResult {
  readonly schemaVersion: '1.0.0';
  readonly title: string;
  readonly mode: BearingWorkbenchMode;
  readonly life: BearingLifeIso281Result | null;
  readonly preload: ShaftPreloadThermalResult | null;
  readonly schematic2D: BearingSchematicGeometry2D;
  readonly overlay3D: Float32Array;
  readonly passed: boolean;
  readonly sourceTag: BearingSourceTag;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export declare const BEARING_HOUSING_MATERIAL_CATALOG: Readonly<Record<BearingHousingMaterialId, BearingHousingMaterialSpec>>;
export declare const BEARING_WORKBENCH_PRESETS: Readonly<{
  readonly lifeBaseline: BearingLifeIso281Input;
  readonly lifeRollerBaseline: BearingLifeIso281Input;
  readonly preloadBaseline: ShaftPreloadThermalInput;
}>;
export declare const BALL_PRELOAD_LIFTOFF_MULTIPLIER: number;    // Math.pow(2, 3 / 2) = 2.8284271247461903
export declare const ROLLER_PRELOAD_LIFTOFF_MULTIPLIER: number;  // Math.pow(2, 10 / 9) = 2.160119477784612 (Hamilton Rec. #2 exact IEEE-754)

export declare function computeLameInnerRingExpansionFactor(
  boreDiaMm: number, innerRaceOdMm: number, hollowShaftBoreMm: number,
  shaftModulusMpa: number, shaftPoisson: number,
): number;
export declare function computeLameOuterRingContractionFactor(
  outerRaceIdMm: number, outerDiaMm: number, housingOdMm: number,
  housingModulusMpa: number, housingPoisson: number,
): number;
export declare function evaluateShaftPreloadThermal(input: ShaftPreloadThermalInput): ShaftPreloadThermalResult;
export declare function buildShaftPreloadSchematic2D(input: ShaftPreloadThermalInput, result: ShaftPreloadThermalResult): BearingSchematicGeometry2D;
export declare function buildShaftPreloadOverlay3D(input: ShaftPreloadThermalInput, result: ShaftPreloadThermalResult): Float32Array;
export declare function renderBearingsBenchMarkdown(
  title: string, mode: BearingWorkbenchMode,
  life: BearingLifeIso281Result | null, preload: ShaftPreloadThermalResult | null,
): string;
export declare function serializeBearingsBenchJson(
  title: string, mode: BearingWorkbenchMode,
  life: BearingLifeIso281Result | null, preload: ShaftPreloadThermalResult | null,
): string;
export declare function buildBearingWorkbench(input: BearingWorkbenchInput): BearingWorkbenchResult;
```

### 3.3 Undo/Redo, State & Persistence Model

- **Pure Stateless Evaluation:** Both `evaluateBearingLifeIso281` and `evaluateShaftPreloadThermal` are 100% deterministic pure functions (`0` mutable module state, `0` OCCT handles -> `P-13 = 0`, `K-08 3×` bit-identical Markdown/JSON/SVG/DXF).
- **UI State & Unit Parity:** `MachineryPanel` stores the `3` linear bearing dimensions (`brgSpan = 100`, `brgShaftFit = 0.010`, `brgHousingFit = 0.000`) inside canonical `mmVals` (`machinery-panel.ts:411`) bound via `bindMmFields` (`L685`) and `syncUnitFieldGroup` (`L929`), preserving `0.000 µm` exact round-trip parity across `mm <-> in <-> um` switching. Switching `mach-hlr-source` away from `'bearing-life-preload-bench'` hides `#bearingsControlsEl` and restores prior HLR state non-destructively (zero document mutation, zero undo stack pollution).

### 3.4 Worker Protocol (`protocol.ts`) & `OR-14` (`hover-help-v1.json`) Contracts

- **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants):**
  - Append `| 'bearing-life-preload-bench'` to `HlrSourceKind` (`L986`).
  - Add `MachineryBearingsRequestParams` (`mode`, `bearingId`, `lubricantId`, `arrangement`, `housingMaterialId`, `radialLoadN`, `axialLoadN`, `speedRpm`, `operatingTempC`, `bearingSpanMm`, `shaftInterferenceMm`, `housingInterferenceMm`, `initialPreloadN`, plus optional overrides `reliabilityPct?`, `contaminationClass?`, `innerRingTempC?`, `outerRingTempC?`, `measuredViscosityMm2PerS?`, `customThermalMaterial?`) and `MachineryBearingsReportPayload` (`mode`, `passed`, `sourceTag`, `equivalentDynamicLoadPN`, `basicLifeL10hHours`, `modifiedLifeLnmhHours`, `viscosityRatioKappa`, `lifeFactorAIso`, `staticSafetyFactorS0`, `speedRatio`, `effectiveSpreadMm`, `operatingRadialClearanceMm`, `effectiveHousingInterferenceMm`, `thermalPreloadForceN`, `preloadLiftoffForceN`, `bearingAAxialLoadN`, `bearingBAxialLoadN`, `outerEnvelopeWidthMm`, `outerEnvelopeHeightMm`, `warnings`, `calculationSheetMarkdown`, `reportJson`) right after `L1078`.
  - Add optional `readonly bearings?: MachineryBearingsRequestParams | undefined;` (`L1129`) and `readonly bearingsReport?: MachineryBearingsReportPayload | undefined;` (`L1171`).
- **`shop-catalogs-v1.json` (`+0 B` Prod JS Select Offload):**
  - Append `{ "value": "bearing-life-preload-bench", "label": "Rolling-Element Bearing ISO 281 L10h & Preload / Thermal Bench" }` to `uiSelectOptions['mach-hlr-source']`.
  - Add `5` new `uiSelectOptions` arrays: `mach-brg-mode`, `mach-brg-preset`, `mach-brg-lube`, `mach-brg-arrangement`, `mach-brg-housing-mat`.
- **`hover-help-v1.json` (`OR-14` `807 -> 817`, `33` Prefixes Unchanged, Category `'Machinery & Sheet Metal'`, `0` `M*` Jargon):**
  - `10` new lexicographic keys: `mach-brg-arrangement`, `mach-brg-axial-load-n`, `mach-brg-housing-fit-mm`, `mach-brg-housing-mat`, `mach-brg-lube`, `mach-brg-mode`, `mach-brg-preload-n`, `mach-brg-preset`, `mach-brg-radial-load-n`, `mach-brg-span-mm`.

---

## 4. Algorithms, Normative Standards & Shop Reference Catalogs

### 4.1 Bearing, Lubricant & Material Reference Catalogs (All `sourceTag: 'reference-default'`)

| Bearing Preset | Type | $d \times D \times B$ (`mm`) | $d_m$ (`mm`) | $C$ (`N`) | $C_0$ (`N`) | $C_u$ (`N`) | $e$ | $X_{\text{hi}} / Y_{\text{hi}}$ | $X_0 / Y_0$ | $\alpha^\circ$ / $a_{\text{off}}$ (`mm`) | $n_{\text{grease}} / n_{\text{oil}}$ (`rpm`) | $K_\delta$ (`mm/N^m`) | `defaultRadialClearanceCNMm` (`mm`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `6204-2RS` | `radial-ball` | `20×47×14` | `33.5` | `13500` | `6550` | `280` | `0.22` | `0.56 / 1.99` | `0.60 / 0.50` | `0° / 0.00` | `10000 / 13000` | `0.00062` | `0.012` |
| `6008` | `radial-ball` | `40×68×15` | `54.0` | `17800` | `11000` | `490` | `0.26` | `0.56 / 1.71` | `0.60 / 0.50` | `0° / 0.00` | `9500 / 12000` | `0.00050` | `0.018` |
| `7206-B-40deg` | `radial-ball` | `30×62×16` | `46.0` | `23800` | `15600` | `655` | `1.14` | `0.35 / 0.57` | `0.50 / 0.26` | `40° / 27.30` | `10000 / 14000` | `0.00038` | `0.015` |
| `7008-C-15deg` | `radial-ball` | `40×68×15` | `54.0` | `20800` | `15600` | `655` | `0.44` | `0.44 / 1.28` | `0.50 / 0.46` | `15° / 14.73` | `18000 / 26000` | `0.00044` | `0.018` |
| `30206` | `radial-roller` | `30×62×17.25` | `46.0` | `42900` | `44000` | `4800` | `0.37` | `0.40 / 1.60` | `0.50 / 0.90` | `13.5° / 13.80` | `8000 / 11000` | `0.000055` | `0.025` |
| `NU206` *(non-locating)* | `radial-roller` | `30×62×16` | `46.0` | `44000` | `36500` | `4550` | `0.00` | `1.00 / 0.00` | `1.00 / 0.00` | `0° / 0.00` | `9500 / 12000` | `0.000050` | `0.030` |

- **Lubricants (`BEARING_LUBRICANT_CATALOG`, Walther/ASTM D341):** `iso-vg-32` (`32.0 / 5.4 mm²/s`, oil), `iso-vg-46` (`46.0 / 6.8`, oil), `iso-vg-68` (`68.0 / 8.7`, oil), `iso-vg-100` (`100.0 / 11.4`, oil), `lithium-spindle-grease` (`22.0 / 4.6`, grease), `lithium-ep2-grease` (`110.0 / 11.5`, grease).
- **Contamination (`BEARING_CONTAMINATION_PRESETS`):** `extreme-cleanliness` (`1.0`), `high-cleanliness` (`0.8`), `normal-cleanliness` (`0.6`), `slight-contamination` (`0.4`), `typical-contamination` (`0.25`), `severe-contamination` (`0.1`).
- **Shaft/Housing Materials (`BEARING_HOUSING_MATERIAL_CATALOG`):** `steel-52100-4140` ($\alpha = 11.5\times 10^{-6}\text{ K}^{-1}, E = 207000\text{ MPa}, \nu = 0.30$), `cast-iron-gg25` ($10.5\times 10^{-6}, 110000, 0.26$), `aluminum-6061-t6` ($23.6\times 10^{-6}, 68900, 0.33$), `aluminum-7075-t6` ($23.4\times 10^{-6}, 71700, 0.33$), `stainless-316l` ($16.0\times 10^{-6}, 193000, 0.30$).

### 4.2 Governing Equations (`EQ-ASSY-010` & `EQ-ASSY-011`)

#### `EQ-ASSY-010` — ISO 281:2007 Rolling-Element Bearing Fatigue Life, Lubrication & Speed Envelope

1. **Dynamic Equivalent Load, Pure-Axial Guard (`Fr === 0`) & Basic Rating Life:**
   $$P = \begin{cases} Y_{\text{hi}} F_a & \text{if } F_r = 0 \text{ and axial-capable (never divide by } 0\text{!)} \\ F_r & \text{if } F_a/F_r \le e \text{ (or non-locating)} \\ X_{\text{hi}} F_r + Y_{\text{hi}} F_a & \text{if } F_a/F_r > e \end{cases}, \qquad L_{10} = \left(\frac{C}{P}\right)^p,\qquad L_{10h} = \frac{10^6}{60\,n} L_{10}$$
   with $p = 3$ (ball) and $p = 10/3$ (roller). Throw `BearingBenchError('INVALID_BEARING_LIFE_PARAMS', ...)` whenever $F_r = 0 \land F_a = 0$ (or negative/non-finite loads/speed). Non-locating `NU206` with $F_a > 0$ immediately flags `axialCapacityStatus = 'non-locating-axial-fail'`.
2. **Continuous 3-Parameter Weibull Reliability Factor $a_1(R)$ ($R \in [90, 99.95]\%$):**
   $$a_1(R) = 0.05 + 0.95\left(\frac{\ln(100/R)}{\ln(100/90)}\right)^{2/3}$$
   Exact check: $a_1(90) = 1.000000000$, $a_1(95) = 0.637911663$, $a_1(96) = 0.554895105$, $a_1(97) = 0.465353059$, $a_1(98) = 0.365896438$, $a_1(99) = 0.248331668$, $a_1(99.5) = 0.174731751$, $a_1(99.9) = 0.092600677$, $a_1(99.95) = 0.076832270$.
3. **Reference Viscosity $\nu_1$, Walther Operating Viscosity $\nu(T_{\text{op}})$ & Ratio $\kappa$:**
   $$\nu_1 = \begin{cases} 45000\,n^{-0.83} d_m^{-0.5} & n < 1000\text{ rpm} \\ 4500\,n^{-0.5} d_m^{-0.5} & n \ge 1000\text{ rpm} \end{cases}, \qquad \log_{10}\!\big(\log_{10}(\nu(T)+0.7)\big) = A - B\log_{10}(T+273.15)$$
   $$\kappa_{\text{raw}} = \frac{\nu}{\nu_1}, \qquad \kappa_{\text{eff}} = \min(4.0, \max(0.1, \kappa_{\text{raw}}))$$
4. **ISO 281:2007 §6.2.4 Closed-Form Systems Factor $a_{\text{ISO}}$ & Modified Rating Life:**
   - **Radial Ball:** $a_{\text{ISO}} = \min\!\left(50,\, 0.1\left[1 - \left(2.5671 - A\kappa_{\text{eff}}^{-B}\right)^{0.83}\left(\frac{e_C C_u}{P}\right)^{1/3}\right]^{-9.3}\right)$ with $(A,B) = (2.2649, 0.054381)$ for $[0.1,0.4)$, $(1.9987, 0.19087)$ for $[0.4,1.0)$, $(1.9987, 0.071739)$ for $[1.0,4.0]$.
   - **Radial Roller:** $a_{\text{ISO}} = \min\!\left(50,\, 0.1\left[1 - \left(1.5859 - A\kappa_{\text{eff}}^{-B}\right)\left(\frac{e_C C_u}{P}\right)^{0.4}\right]^{-9.185}\right)$ with $(A,B) = (1.3993, 0.054381)$ for $[0.1,0.4)$, $(1.2348, 0.19087)$ for $[0.4,1.0)$, $(1.2348, 0.071739)$ for $[1.0,4.0]$.
   - Asymptote guard: if the inner product $u \ge 1$, return `50.0` strictly; lower floor `0.1`.
   - $L_{nm} = a_1 a_{\text{ISO}} L_{10}$, $L_{nmh} = a_1 a_{\text{ISO}} L_{10h}$.
5. **Static Safety, Speed, Skidding & Complete Deterministic Status Ladder (`Hamilton Rec. #2`):**
   - $P_0 = \max(F_r, X_0 F_r + Y_0 F_a)$, $S_0 = C_0 / P_0$, $F_{r,\min} = (0.01\text{ ball}\mid 0.02\text{ roller})C$.
   - `axialCapacityStatus`: `!spec.axialLoadCapable && axialLoadN > 0` -> `'non-locating-axial-fail'`, else `'ok'`.
   - `lubricationStatus`: `kappaRaw < 0.1` -> `'starved-boundary-fail'`, `< 0.4` -> `'boundary-film-warn'`, `< 1.0` -> `'mixed-film-warn'`, else `'ok'`.
   - `staticSafetyStatus`: `S0 < 1.0` -> `'brinelling-fail'`, `< 1.5` -> `'low-static-margin-warn'`, else `'ok'`.
   - `speedStatus`: `speedRatio > 1.0` -> `'overspeed-fail'`, `> 0.85` -> `'near-speed-limit-warn'`, else `'ok'`.
   - `skidStatus`: `radialLoadN < minRadialLoadN && speedRatio > 0.3` -> `'skidding-risk-fail'`, `radialLoadN < minRadialLoadN` -> `'light-load-warn'`, else `'ok'`.
   - `lifeStatus`: `Lnmh < targetLifeHours` -> `'life-below-target-fail'`, `< 1.25 * targetLifeHours` -> `'life-marginal-warn'`, else `'ok'`.

#### `EQ-ASSY-011` — Duplex Preload, Thick-Wall Lamé Press-Fit Clearance & Differential Thermal Growth

0. **Explicit Runtime Defaults (`Hamilton Rec. #1`):** `ambientTempC = input.ambientTempC ?? 20.0`, `housingTempC = input.housingTempC ?? input.outerRingTempC`, **`shaftTempC = input.shaftTempC ?? input.innerRingTempC`**, `overhangMm = input.overhangMm ?? 0.0` (workbench preset `40.0`), `hollowShaftBoreMm = input.hollowShaftBoreMm ?? 0.0`, `housingOuterDiaMm = input.housingOuterDiaMm ?? (1.6 * spec.outerDiaMm)`, `initialRadialClearanceMm = input.initialRadialClearanceMm ?? spec.defaultRadialClearanceCNMm`.
1. **Effective Spread & Cantilever Reactions:**
   $$L_{\text{eff}} = \begin{cases} L_{\text{span}} + 2 a_{\text{off}} & \text{DB (O)} \\ L_{\text{span}} - 2 a_{\text{off}} & \text{DF (X)} \\ L_{\text{span}} & \text{DT (Tandem)} \end{cases}, \qquad R_A = F_{r,\text{ext}}\frac{L_{\text{eff}} + L_{\text{ovh}}}{L_{\text{eff}}},\quad R_B = -F_{r,\text{ext}}\frac{L_{\text{ovh}}}{L_{\text{eff}}}\quad (L_{\text{eff}} > 0)$$
   (`DF` with $L_{\text{eff}} \le 0 \implies$ `'df-spread-collapse-fail'`, $R_A = R_B = \text{null}$).
2. **Thick-Wall Lamé Press-Fit Expansion/Contraction & Thermal Clearance:**
   With inner-ring raceway OD $d_i = d + 0.30(D-d)$, $q_i = d/d_i$, $q_s = d_{\text{bore}}/d$, outer-ring raceway ID $D_o = D - 0.30(D-d)$, $q_o = D_o/D$, $q_h = D/D_h$ (default $D_h = 1.6 D$), bearing steel $E_b = 207000\text{ MPa}, \nu_b = 0.30, \alpha_b = 11.5\times 10^{-6}\text{ K}^{-1}$:
   $$k_{\text{inner}} = \frac{\frac{2 q_i}{E_b(1-q_i^2)}}{\frac{1}{E_b}\left(\frac{1+q_i^2}{1-q_i^2} + \nu_b\right) + \frac{1}{E_s}\left(\frac{1+q_s^2}{1-q_s^2} - \nu_s\right)}, \qquad k_{\text{outer}} = \frac{\frac{2 q_o}{E_b(1-q_o^2)}}{\frac{1}{E_b}\left(\frac{1+q_o^2}{1-q_o^2} - \nu_b\right) + \frac{1}{E_h}\left(\frac{1+q_h^2}{1-q_h^2} + \nu_h\right)}$$
   $$\Delta_{t,\text{ring}} = \alpha_b d_m (T_i - T_o), \qquad \Delta_{\text{fit,loss}} = (\alpha_h - \alpha_b) D (T_h - T_{\text{amb}}), \qquad \delta_{h,\text{op}} = \delta_h - \Delta_{\text{fit,loss}}$$
   $$C_{\text{op}} = C_{\text{init}} - k_{\text{inner}}\max(0,\delta_s) - k_{\text{outer}}\max(0,\delta_{h,\text{op}}) - \Delta_{t,\text{ring}}$$
3. **Axial Differential Thermal Growth, Explicit $\alpha = 0$ Guard, Duplex Thermal Shift & Hertzian Preload Lift-Off:**
   $$\Delta L_{\text{th}} = L_{\text{span}}\big[\alpha_s(T_s - T_{\text{amb}}) - \alpha_h(T_h - T_{\text{amb}})\big], \qquad \Delta_{\text{rad}\to\text{ax}} = \begin{cases} \Delta_{t,\text{ring}}/\tan\alpha & \alpha > 0 \\ 0 & \alpha = 0 \end{cases}$$
   $$\Delta\delta_{\text{pair}} = \begin{cases} +\Delta L_{\text{th}} + \Delta_{\text{rad}\to\text{ax}} & \text{DF} \\ -\Delta L_{\text{th}} + \Delta_{\text{rad}\to\text{ax}} & \text{DB} \\ 0 & \text{DT} \end{cases}$$
   For preloaded `DB`/`DF` ($F_{pr,0} > 0$, $m = 2/3$ ball or $0.9$ roller):
   $$\delta_{pr,\text{th}} = K_\delta F_{pr,0}^m + \tfrac{1}{2}\Delta\delta_{\text{pair}}, \qquad F_{pr,\text{th}} = \left(\frac{\max(0,\delta_{pr,\text{th}})}{K_\delta}\right)^{1/m}, \qquad F_{a,\text{liftoff}} = 2^{1/m} F_{pr,\text{th}}$$
   - **External Axial Load Sharing ($|F_{a,\text{ext}}| < F_{a,\text{liftoff}}$):** Deterministic 60-iteration bisection solves $F_{aA}(\delta_{\text{ext}}) - F_{aB}(\delta_{\text{ext}}) = |F_{a,\text{ext}}|$ to `< 1e-15` relative error, with tangent axial stiffness $k_a = \frac{1}{m K_\delta^{1/m}}(\delta_A^{1/m-1} + \delta_B^{1/m-1})$. If $|F_{a,\text{ext}}| \ge F_{a,\text{liftoff}}$, $F_{aA} = |F_{a,\text{ext}}|, F_{aB} = 0$.
4. **Complete Deterministic Status Ladder (`Hamilton Rec. #2`):**
   - `spreadStatus`: `Leff <= 0` -> `'df-spread-collapse-fail'`, `(arrangement === 'DF' && Leff < 0.5 * bearingSpanMm)` -> `'df-narrow-spread-warn'`, else `'ok'`.
   - `housingFitStatus`: `(housingInterferenceMm > 0 && dh_op < -0.010)` -> `'housing-fit-loss-fail'`, `(housingInterferenceMm > 0 && dh_op < 0)` -> `'housing-loose-warn'`, else `'ok'`.
   - `clearanceStatus`: `Cop < -0.005` -> `'radial-clearance-crush-fail'`, `< 0` -> `'negative-clearance-warn'`, else `'ok'`.
   - `thermalPreloadStatus`: `(arrangement === 'DT' || Fpr0 <= 0)` -> `'not-applicable'`, else `Fpr_th > Math.min(0.15 * C0, Math.max(3.5 * Fpr0, 0.08 * C0))` -> `'thermal-seizure-fail'`, `Fpr_th > 2.0 * Fpr0` -> `'thermal-preload-high-warn'`, `Fpr_th < 0.5 * Fpr0` -> `'thermal-preload-loss-warn'`, else `'ok'`.
   - `liftoffStatus`: `arrangement === 'DT'` -> (`Fa_ext < 0` -> `'dt-reverse-thrust-fail'`, else `'dt-unidirectional-warn'`), `Fpr0 <= 0` -> `'not-applicable'`, `Math.abs(Fa_ext) >= Flift` -> `'preload-liftoff-fail'`, `Math.abs(Fa_ext) >= 0.8 * Flift` -> `'near-liftoff-warn'`, else `'ok'`.
5. **`OR-04` Zero-G-Code Markdown Token Hygiene (`Hamilton Rec. #6`):** `renderBearingsBenchMarkdown()` MUST emit LF-only, zero-timestamp shop inspection Markdown passing `findForbiddenCncCodeTokens(md).length === 0` (`packages/interchange/src/3d/setup-sheet.ts:249`). Always write `"GG25"` (or `"EN-GJL-250"`), NEVER `"G25"`, and NEVER emit bare word-boundary tokens like `"M1"`, `"M2"`, `"G0"`, or `"G1"`.

---

## 5. Golden Verification Strategy & Exact IEEE-754 Fixture Tables

Every number below was computed directly in Node.js IEEE-754 double precision (`1e-6` relative test tolerance in Vitest & `manual-science-audit.test.ts`; `<= 1e-4 mm` 1:1 SVG/DXF envelope tolerance).

### 5.1 Module 1 (`EQ-ASSY-010`) — Exact IEEE-754 Canonical Fixtures (`12` Cases)

| Fixture | Key Inputs | $P$ (`N`) | $L_{10h}$ (`h`) | $\nu_{\text{op}}$ / $\nu_1$ (`mm²/s`) | $\kappa_{\text{raw}}$ | $a_{\text{ISO}}$ | $L_{nmh}$ (`h`) | $S_0$ | $n/n_{\text{lim}}$ | Governing Status / `passed` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`BaseB1`** | `7008-C-15deg`, `2200/800 N`, `6000 rpm`, `VG32@65°C`, normal, `90%`, `10kh` | `2200.000000` | `2347.5749` | `12.971533 / 7.905694` | `1.640784` | `9.609473` | **`22558.9580`** | `7.090909` | `0.230769` | All `ok` / **`PASS`** (`reference-default`) |
| **`BaseB1-roller`** | `30206`, `4500/1200 N`, `1200 rpm`, `VG68@65°C`, normal, `95%`, `20kh` | `4500.000000` | `25516.2451` | `23.880627 / 19.153272` | `1.246817` | `3.017798` | **`49121.0325`** | `9.777778` | `0.109091` | All `ok` / **`PASS`** (`a1 = 0.637912`) |
| **`BaseB1-cal`** | `BaseB1` + `measuredViscosityMm2PerS: 24.0` | `2200.000000` | `2347.5749` | `24.000000 / 7.905694` | `3.035787` | `18.486123` | **`43397.5589`** | `7.090909` | `0.230769` | All `ok` / **`PASS`** (**`owner-measured`**) |
| **`Trap B1a`** | `6008`, `1800/200 N`, `150 rpm`, spindle-grease `@110°C` | `1800.000000` | `107448.4073` | `3.859236 / 95.688531` | **`0.040331`** | `0.100193` | `10765.5432` | `6.111111` | `0.015789` | **`starved-boundary-fail`** / **`FAIL`** |
| **`Trap B1b`** | `6204-2RS`, `1800/0 N`, `1800 rpm`, `VG32@85°C`, severe `eC=0.1`, `95%`, `10kh` | `1800.000000` | `3906.2500` | `7.537980 / 18.325417` | `0.411340` | `0.187553` | **`467.3525`** | `3.638889` | `0.138462` | **`life-below-target-fail`** / **`FAIL`** |
| **`Trap B1c`** | Rescue of `B1b`: `VG68@55°C`, high `eC=0.8` | `1800.000000` | `3906.2500` | `34.816212 / 18.325417` | `1.899887` | `5.726553` | **`14269.6677`** | `3.638889` | `0.138462` | All `ok` (`30.53×` life!) / **`PASS`** |
| **`Trap B2a`** | `6204-2RS`, `7200/1200 N`, `600 rpm`, `VG68@50°C`, `1kh` | `7200.000000` | `183.1055` | `42.866572 / 38.443646` | `1.115050` | `0.653996` | `119.7503` | **`0.909722`** | `0.046154` | **`brinelling-fail`** / **`FAIL`** |
| **`Trap B2b`** | `NU206`, `4000/500 N`, `1500 rpm`, `VG68@60°C`, `20kh` | `4000.000000` | `32890.1945` | `28.658732 / 17.131207` | `1.672896` | `4.529357` | `148971.4383` | `9.125000` | `0.125000` | **`non-locating-axial-fail`** / **`FAIL`** |
| **`Trap B2c`** | `6204-2RS`, `1200/1500 N` (`Fa/Fr=1.25 > e=0.22`), `1800 rpm`, `15kh` | **`3657.000000`** | `465.8034` | `34.816212 / 18.325417` | `1.899887` | `1.509788` | **`703.2642`** | `4.455782` | `0.138462` | **`life-below-target-fail`** / **`FAIL`** |
| **`Trap B3a`** | `7008-C-15deg`, `900/300 N`, `20000 rpm`, spindle-grease `@60°C` | `900.000000` | `10286.8221` | `11.507224 / 4.330127` | `2.657479` | `50.000000` | `514341.1065` | `17.333333` | **`1.111111`** | **`overspeed-fail`** / **`FAIL`** |
| **`Trap B3b`** | `7008-C-15deg`, `80/50 N` (`Fr < FrMin=208`), `12000 rpm`, `VG32@50°C` | `99.200000` | `12803316.8108` | `21.496309 / 5.590170` | `3.845377` | `50.000000` | `640165840.5410` | `195.000000` | `0.461538` | **`skidding-risk-fail`** / **`FAIL`** |
| **`Trap B3c`** | Rescue of `B3a`: switch to oil (`VG32@50°C`, `n_lim=26000`) | `900.000000` | `10286.8221` | `21.496309 / 4.330127` | `4.964360` | `50.000000` | `514341.1065` | `17.333333` | **`0.769231`** | All `ok` / **`PASS`** |

### 5.2 Module 2 (`EQ-ASSY-011`) — Exact IEEE-754 Canonical Fixtures (`13` Cases, All Explicit Inputs Synced with `A31` Rec. #1; `Tamb = 20°C`, `dBore = 0`, `Dh = 1.6 D`)

| Fixture | Explicit Complete Inputs (`A31` §5.3 #1 Verbatim) | $L_{\text{eff}}$ (`mm`) | $R_A / R_B$ (`N`) | $k_{\text{in}} / k_{\text{out}}$ | $C_{\text{op}}$ (`µm`) | $\delta_{h,\text{op}}$ (`µm`) | $F_{pr,\text{th}}$ (`N`) | $F_{\text{lift}}$ (`N`) | $F_{aA} / F_{aB}$ (`N`) | $k_a$ (`N/mm`) | Governing Status / `passed` |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`BaseB2`** | `7008-C` `DB`, `L=100`, `ovh=40`, steel/steel, `fit=10/0 µm`, `Cinit=0.018`, `Ti=50,To=44,Ts=48,Th=44`, `Fpr=450`, `Fr=900,Fa=600` | `129.4600` | `1178.0782 / -278.0782` | `0.826446 / 0.763084` | `6.0095` | `0.0000` | `576.8689` | `1631.6317` | `903.3499 / 303.3499` | `55861.40` | All `ok` / **`PASS`** (`reference-default`) |
| **`BaseB2-df`** | `7008-C` `DF`, `L=100`, `ovh=40`, steel/steel, `fit=10/0 µm`, `Cinit=0.018`, `Ti=44,To=42,Ts=43,Th=42`, `Fpr=450`, `Fr=900,Fa=600` | `70.5400` | `1410.3487 / -510.3487` | `0.826446 / 0.763084` | `8.4935` | `0.0000` | `527.6440` | `1492.4025` | `856.7038 / 256.7038` | `54044.11` | All `ok` / **`PASS`** |
| **`BaseB2-al`** | `7008-C` `DB`, `L=100`, `ovh=40`, steel/`Al6061`, `fit=10/25 µm`, `Cinit=0.025`, `Ti=45,To=42,Ts=44,Th=42`, `Fpr=450`, `Fr=900,Fa=600` | `129.4600` | `1178.0782 / -278.0782` | `0.826446 / 0.498319` | `11.4349` | `6.8984` | `915.1520` | `2588.4407` | `1231.6590 / 631.6590` | `65793.29` | `thermal-preload-high-warn` / **`PASS`** |
| **`BaseB2-cal`** | `BaseB2` (`ovh=40, Cinit=0.018, Ti=50,To=44,Ts=48,Th=44`) + `GG25` + `customMaterial.housingAlphaPerK = 11.0e-6` | `129.4600` | `1178.0782 / -278.0782` | `0.826446 / 0.624375` | `5.5000` | `0.8160` | `559.9255` | `1583.7086` | `887.2397 / 287.2397` | `55251.43` | All `ok` / **`PASS`** (**`owner-measured`**) |
| **`Trap B4a`** | `6008` `DB`, `L=100`, `ovh=30`, steel/steel, `fit=24/12 µm`, `Cinit=0.018`, `Ti=68,To=50,Ts=66,Th=50`, `Fpr=0`, `Fr=1500,Fa=0` | `100.0000` | `1950.0000 / -450.0000` | `0.826446 / 0.763084` | **`-22.1697`** | `12.0000` | `0.0000` | `0.0000` | `0.0000 / 0.0000` | `0.00` | **`radial-clearance-crush-fail`** / **`FAIL`** |
| **`Trap B4b`** | `7008-C` `DB`, `L=100`, `ovh=40`, steel/`Al6061`, `fit=10/15 µm`, **`Cinit=0.020`**, `Ti=80,To=75,Ts=78,Th=75`, `Fpr=450`, `Fr=900,Fa=400` | `129.4600` | `1178.0782 / -278.0782` | `0.826446 / 0.498319` | `8.6305` | **`-30.2540`** | `1720.7288` | `4866.9561` | `1924.6066 / 1524.6066` | `81641.79` | **`housing-fit-loss-fail`** + **`thermal-seizure-fail`** / **`FAIL`** |
| **`Trap B4c`** | Rescue of `B4a` (`ovh=30, Ts=66, Th=50`): C3 clearance `Cinit = 0.042 mm` | `100.0000` | `1950.0000 / -450.0000` | `0.826446 / 0.763084` | **`+1.8303`** | `12.0000` | `0.0000` | `0.0000` | `0.0000 / 0.0000` | `0.00` | All `ok` / **`PASS`** |
| **`Trap B5a`** | `7008-C` `DF`, `L=120`, `ovh=40`, steel/steel, `fit=10/0 µm`, `Cinit=0.018`, `Ti=76,To=54,Ts=74,Th=54`, `Fpr=450`, `Fr=900,Fa=400` | `90.5400` | `1297.6143 / -397.6143` | `0.826446 / 0.763084` | `-3.9265` | `0.0000` | **`1800.9857`** | `5093.9568` | `2004.6903 / 1604.6903` | `82897.30` | **`thermal-seizure-fail`** / **`FAIL`** |
| **`Trap B5b`** | Rescue of `B5a` (`ovh=40, Cinit=0.018, Ti=76,To=54,Ts=74,Th=54`): switch ONLY `DF -> DB` (`2.29×` lower!) | `149.4600` | `1140.8671 / -240.8671` | `0.826446 / 0.763084` | `-3.9265` | `0.0000` | **`787.8063`** | `2228.2528` | `996.3044 / 596.3044` | `62743.09` | `negative-clearance-warn` / **`PASS`** |
| **`Trap B5c`** | `7206-B-40deg` `DF`, `L=45`, `ovh=40`, steel/steel, **`fit=8/0 µm, Cinit=0.015, Ti=45,To=42,Ts=44,Th=42, Fpr=400, Fr=900, Fa=300`** | **`-9.6000`** | **`null / null`** | `0.757576 / 0.714336` | `7.3524` | `0.0000` | `443.3010` | `1253.8445` | `601.8243 / 301.8243` | `59805.54` | **`df-spread-collapse-fail`** / **`FAIL`** |
| **`Trap B6a`** | `BaseB2` (`ovh=40, Cinit=0.018, Ti=50,To=44,Ts=48,Th=44`) with heavy thrust `Fa_ext = 2400 N > Flift = 1631.63 N` | `129.4600` | `1178.0782 / -278.0782` | `0.826446 / 0.763084` | `6.0095` | `0.0000` | `576.8689` | `1631.6317` | **`2400.0000 / 0.0000`** | `45643.16` | **`preload-liftoff-fail`** / **`FAIL`** |
| **`Trap B6b`** | Rescue of `B6a`: `30206` tapered roller `DB`, `L=100`, `ovh=40`, steel/steel, `fit=10/0 µm`, `Cinit=0.025`, `Ti=50,To=45,Ts=48,Th=45`, `Fpr=1400`, `Fr=2000,Fa=2400` | `127.6000` | `2626.9592 / -626.9592` | `0.757576 / 0.714336` | `14.7792` | `0.0000` | `1558.5929` | `3366.7468` | **`2809.7051 / 409.7051`** | `81562.55` | All `ok` / **`PASS`** |
| **`Trap B6c`** | `7008-C` `DT` tandem, `L=40`, `ovh=20`, steel/steel, `fit=8/0 µm`, `Cinit=0.018`, `Ti=45,To=42,Ts=44,Th=42`, `Fpr=0`, `Fr=900,Fa=-300` | `40.0000` | `1350.0000 / -450.0000` | `0.826446 / 0.763084` | `9.5254` | `0.0000` | `0.0000` | `0.0000` | `0.0000 / 0.0000` | `0.00` | **`dt-reverse-thrust-fail`** / **`FAIL`** |

### 5.3 1:1 `machining` SVG/DXF Metrology, `K-08 3×` & Layer 2 Visual Verification

1. **1:1 `machining` Schematic Bounds (`<= 1e-4 mm` Metrology Gate, `auditDxf` `0` Errors):**
   - `bearing-life-iso281` (`BaseB1`, `7008-C-15deg`): exact outer rectangle `B × D = 15.000000 × 68.000000 mm` (LightBurn SVG `viewBox = 31.0 × 84.0 mm` with `8 mm` border; `AC1015` DXF entity span `15.0000 × 68.0000 mm ± 1e-4 mm`).
   - `duplex-preload-thermal` & `full-bearing-workbench` (`BaseB2`, `7008-C-15deg` `L_span = 100 mm`): exact outer rectangle `(L_span + B) × D = 115.000000 × 68.000000 mm` (`30206` `Trap B6b`: `117.250000 × 62.000000 mm`).
2. **Zero-CNC-Token & `K-08 3×` SHA-256 Determinism:** Every exported `.svg`, `.dxf`, and `-calc-sheet.md` passes `3×` byte-identical SHA-256, contains zero `\r` characters, contains zero timestamps, and passes `findForbiddenCncCodeTokens(md) === []` (`0` Bridgeport DRO sheets).
3. **Layer 2 Visual Regression (`Q-05` Script `38`, `159 -> 163` Steps, `4/4 PROVED_FAIL`, `0` Hooks):**
   - `38-01`: Open `Machinery Workbench -> Tab 3: HLR` -> select `'bearing-life-preload-bench'` (`mach-bearings-controls` visible) -> Generate HLR (`BaseB1`/`BaseB2` full workbench `PASS`).
   - `38-02`: Switch to `DF` + heavy thrust (`2400 N`) -> Generate HLR (`preload-liftoff-fail` red/fail readout & updated DF cross-section SVG).
   - `38-03`: Switch to `mm -> in -> um -> mm` unit toggle verifying `0.000 µm` parity on `mach-brg-span-mm`, `mach-brg-shaft-fit-mm`, `mach-brg-housing-fit-mm`, then export 1:1 `AC1015` DXF & Markdown calc sheet.
   - `38-04`: Switch `mach-hlr-source` back to `'active-document'` confirming `mach-bearings-controls` hides cleanly (`0.0000%` drift on `01`–`37`) and close `MachineryPanel`.

---

## 6. Risks, Mitigations & Proposed `ADR 047` Outline

### 6.1 Key Engineering Risks & Mitigations

| Risk | Severity | Exact Mitigation Locked in `R38` |
| :--- | :---: | :--- |
| **`P-18` App JS ceiling (`487,982 B`, `12,018 B` reserve)** | High | Mandatory sequential Stage 0A (`487,982 -> <= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; `W35-R1a` `103 -> 107` harvesting Wave 34's `4` `holemaking/` tables incl. `#105 HOLEMAKING_TOOL_MATERIAL_CATALOG` at `deep-hole-and-rigid-tap.ts:33-39`; HOLD all `3` JSON caps `1,650 / 650 / 1,150 KB` + Stage 0A `worker <= 1,100,000 B` checkpoint; `NO STAGE 0B`); reuse `buildBench2DDocument`/`exportBenchHlrArtifact` (`+0 B` duplicate SVG/DXF code); offload all `5` bearing `<select>` lists to `shop-catalogs-v1.json`; keep all `5` new bearing catalogs zero-init-deref `Object.freeze` for Wave 36 `W36-R1a`! |
| **Wrong UI panel mount (`assembly-panel.ts` vs `machinery-panel.ts`)** | High | Caught upfront (§1.2 Catch #1): mount `[hidden]` `#bearingsControlsEl` in `machinery-panel.ts` directly after `#springsControlsEl`, preserving `0` edits to `assembly-panel.ts`, `main.ts`, `cad-client.ts`, `viewport/**`, `styles.css`, and `37/37` goldens! |
| **Accidental `@sjcad/interchange` import in `@sjcad/assembly`** | High | Caught upfront (§1.2 Catch #2): `@sjcad/assembly/package.json` depends ONLY on `@sjcad/kernel`; pure-TS `BearingSchematicGeometry2D` keeps `boundaries.test.ts` and the `ADR 012` DAG 100% pure. |
| **StrykerJS explicit test list / `8 -> 10` shard mismatch** | Medium | Caught upfront (§1.2 Catches #3 & #4): Track B appends both new tests to `packages/assembly/vitest.stryker.config.ts:11-22` (`10 -> 12`); Track C registers `assembly-bearings-iso281` & `assembly-bearings-preload` (`8 -> 10` assembly shards, `125 -> 127` global, `137 -> 139` pure modules). |
| **ISO 281 `a_ISO` asymptote `NaN`/`Infinity` at light loads** | Medium | Explicit guard `if (u >= 1.0) return 50.0;` + `Math.min(50.0, Math.max(0.1, ...))` prevents negative-base fractional-power `NaN` across all IEEE-754 inputs, verified in unit & mutation suites. |
| **`DF` spread collapse division-by-zero ($L_{\text{eff}} \le 0$)** | Medium | Explicit guard returns `bearingARadialReactionN: null, bearingBRadialReactionN: null, spreadStatus: 'df-spread-collapse-fail', passed: false` cleanly without `Infinity`/`NaN` (`Trap B5c`). |
| **`OR-04` accidental CNC token leak in Markdown calc sheet** | Low | `Hamilton Rec. #6`: `renderBearingsBenchMarkdown()` always writes `"GG25"` (never `"G25"`) and avoids bare `"M1"`/`"M2"`/`"G0"`/`"G1"` word-boundary tokens, verified via `findForbiddenCncCodeTokens(md) === []` in Track C. |

### 6.2 Proposed `ADR 047` Outline (for `@adams`)

1. **Context & Wave 35 Scope Lock:** Rotation onto Option B (`@sjcad/assembly`, Owner Rank #2, idle 4 waves since Wave 31) off `v1.23.0` (`9b96379`).
2. **Stage 0A (`P-18`) & `NO STAGE 0B` Gate (`A31` Rec. #3):** Lock Stage 0A reclamation (`487,982 -> <= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; `W35-R1a` `103 -> 107` w/ `#105 HOLEMAKING_TOOL_MATERIAL_CATALOG` at `deep-hole-and-rigid-tap.ts:33-39`; HOLD all `3` JSON caps `1,650 / 650 / 1,150 KB` + Stage 0A `worker <= 1,100,000 B` checkpoint; `+0 B` frozen WASM `4,633,543 B`; `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw*`/`check-bundle-size.mjs`).
3. **Phase 35A Parallel Disjoint Tracks (`Writable(A) ∩ Writable(B) = ∅`, `A31` Rec. #4):**
   - **Track A:** `@sjcad/cam` `Q-01` upward floor ratchet **`49% -> 51%`** (`60/50/48/70/67/51`, `@sjcad/assembly` double-locked `67%`, `0` urgent splits) + proactive `Q-04` **`11 -> 12`** `app-src-core` (`27` files) + `app-src-worker` (`cad.worker.ts`) split (`scripts/run-lint.mjs:150` `Math.min(12, ...)` unchanged).
   - **Track B:** Unbarreled pure-TS `packages/assembly/src/bearings/{bearing-life-iso281,shaft-preload-thermal,index}.ts` + explicit `vitest.stryker.config.ts` (`10 -> 12`) + `>= 80%` local Stryker + `+0 B` App JS.
4. **Phase 35B Sole Integrator Track C:** Root barrel (`0` `TS2308`), `125 -> 127` `Q-01` shards (`assembly 8 -> 10` shards / `10 -> 12` files, `137 -> 139` pure modules), `52 -> 52` RPCs, zero-drift `[hidden]` `MachineryPanel` mount (`formatBearingsSummary` after `L318`, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`assembly-panel.ts`), `OR-14` `807 -> 817 / 33` (relaxing `w34:192`), `OR-18` `93 -> 95` (`EQ-ASSY-010`/`011`, `08-*.md:95,103,106`, `"1.24.0"`), E2E `65 -> 66`, Layer 2 Script `38` (`159 -> 163`, `37/37` historical goldens untouched).
5. **Dual Independent Sign-Off (`@jay` QA + `@hamilton` Brief `H31` Metrology) & `v1.24.0` Stage Close.**
