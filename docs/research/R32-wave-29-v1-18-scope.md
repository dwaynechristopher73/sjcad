# R32 — Wave 29 (`v1.18.0`) Research Specification: Option A (`@sjcad/leather`) — Wet-Molding Positive/Negative Tooling Compensation & Cased-Hide Wall-Thinning Blank Synthesizer (`EQ-LEATH-016`), Gusset Corner-Dart Relief / Piped-Turned Seam Inversion Mechanics & Saddle-Stitch vs Cobra Class 4 Lockstitch Tension Balance (`EQ-LEATH-017`, `Trap L11`–`Trap L16`), `@sjcad/horology` `Q-01` Ratchet Candidate (`59% -> 64%/65%`), `112 -> 114`-Shard Pure-TS Fleet (`125 -> 127` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`), Zero-Drift Contextual UI (`31/31` Historical Goldens Untouched), `OR-14` (`750 -> 758` / `33`), and `OR-18` Manual Sync (`81 -> 83` `EQ-*`, `"1.18.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-14`
- **Target Release:** **Wave 29 (`v1.18.0`)** — branched cleanly off `origin/main` `acf5342` (annotated tag **`v1.17.0`**, integrated code `ec1935d` + uniform `1.16.0 -> 1.17.0` version bump `053eab2` + Wave 28 Stage Close)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `leather` precision profile `5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #1: Leathercraft — `LG-1`..`LG-5`, specifically advancing **`LG-3`** gusseted bag / dopp kit & **`LG-4`** wet-molded holster / sheath + **`LG-1`/`LG-2`** Cobra Class 4 & saddle-stitch seam engineering; IN-USE Cobra Class 4, 20T & 40T Herman Schwabe clickers, LightBurn CO₂ laser `1016 mm` tiling `OR-10`, Horween / Wickett & Craig / Tasman / WYNY veg-tan & veg-retan hides `OR-13`; `OR-01`–`OR-18`)*, [`MEASUREMENT-KIT.md`](../architecture/MEASUREMENT-KIT.md) *(Test 4 Wet-Molding Stretch Limit & Wall-Thinning Protocol)*, [`ADR 006`](../decisions/006-surfacing-and-leathercraft.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 038`](../decisions/038-wave-26-v1-15-architecture.md) *(Wave 26 Leather Production Studio precedent)*, [`ADR 040`](../decisions/040-wave-28-v1-17-architecture.md) *(Wave 28 `v1.17.0` baseline)*, [`R29`](R29-wave-26-v1-15-scope.md) & [`R31`](R31-wave-28-v1-17-scope.md), `docs/knowledge/{leather/02-*,stitching-and-lacing/02-*}.md`, and [`2026-12-13-ec1935d-summary.json`](../benchmarks/mutation/2026-12-13-ec1935d-summary.json) *(live 2-vCPU CI `112/112` `Q-01` benchmark, run `49206129008`)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 29 `P-18` / `P-01` / `P-11` headroom & metrology audit, binary **Stage 0A (`MANDATORY` vs `SKIP`)** and **Stage 0B (`NO STAGE 0B` — frozen WASM)** verdicts, binding 6-package `Q-01` ratchet lock (`@sjcad/horology 59% -> 64%/65%` candidate + live `112`-shard `shardStats` headroom verification), `Q-04` `10`-group hold vs split verdict, independent IEEE-754 double-precision cross-verification of every `EQ-LEATH-016` / `EQ-LEATH-017` formula & `Trap L11`–`Trap L16`, and **Binding Brief `H25`** (`docs/analysis/A25-wave-29-p18-headroom-and-v1-18-metrology.md`). All TypeScript interfaces, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select/preset offloads below are **100% Stage-0A-agnostic**.
- **Status:** **READY FOR `@hamilton` (`A25` / Brief `H25`) AND `@adams` (`ADR 041` + Wave 29 Manifest & Track Briefs)**

---

## 1. Executive Recommendation & Verified `v1.17.0` Ground-Truth Audit

### 1.1 Verified `v1.17.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w29-plan`)

Every baseline count, SHA, file path, line number, export symbol count, and benchmark figure below was audited directly against live `/tmp/sjcad-w29-plan` files (`HEAD = acf5342`, branch `docs/plan-wave-29`, annotated tag `v1.17.0`, integrated code `ec1935d`, uniform version bump `053eab2`):

| Dimension | Verified `v1.17.0` (`acf5342` / `ec1935d` / `053eab2`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.16.0` (`6436176`) | `docs/handoffs/CURRENT-STATE.md:5,17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`486,334 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`0 B` diff vs C `libbrotlienc.so.1`, **`13,666 B` reserve** vs `500,000 B`, `-2,166 B` below Stretch, `-3,666 B` below Target, `-3,042 B` smaller than `v1.16.0` across strictly `3` `.js` assets: `cad.worker-De6ALOt3.js 333,393 B`, `index-Bnc3Akjx.js 130,068 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,152,019 B`** (`107` top-level keys, `0` rogue `chunkCopyBlocks` keys, `0` unused `b`, `0` dead `.o`/`.s`, `0` OOB, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS` / `36` AST decls); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,717 B`; **`P-01 = 361.465 ms <= 380 ms` Target** (`p95 366.94 ms`) | `docs/handoffs/CURRENT-STATE.md:12,17`, `docs/prompts/NEXT-CHAT.md:16`, live `statSync` on `shop-catalogs-v1.json` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 456.123 ms <= 475.0 ms`; `P-09 = 2,820.92 fps`; `P-10 = 96.79 fps`; **`P-11 = 0.965 ms <= 1.00 ms` Watch** on default XWayland (`face 0.8 ms`, `edge 0.965 ms`; paired native Wayland `auto` = `0.405 ms` vs XWayland `smallest` = `1.180 ms`, `+0.775 ms` pure XWayland compositor floor); `P-12 = 0.153 GB`; `P-13 = 0` leaks; `P-17 = 0`; `S-05 = 2.749 ms`, `S-06 = 6.776 ms` | `docs/handoffs/CURRENT-STATE.md:17`, `docs/prompts/NEXT-CHAT.md:16,28` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,364 / 1,364`** Vitest (`226` files: `kernel 64/415`, `interchange 37/162`, `leather 28/164`, `horology 22/96`, `assembly 11/56`, `cam 18/108`, `app 46/363`); Combined Headless **`90.92%`** lines / `81.96%` branches / `96.13%` funcs (`@sjcad/leather 92.45%`, `@sjcad/horology 92.26%`); `@sjcad/app` Tier-A **`94.90%`** / `86.13%` / `88.60%` | `docs/handoffs/CURRENT-STATE.md:9,14` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`59 / 59`** Playwright E2E tests (`37` spec files, `3.9m`); **`135 / 135`** Layer 2 hands-on steps across **`31 / 31`** scripts (`01`–`31`, Script `31` `4/4 PROVED_FAIL`, `maxDiff = 0.1596% <= 0.50%`, `0.0000% (0 px)` on `26-01`..`31-04`, `30/30` historical golden dirs untouched in Wave 28) | `docs/handoffs/CURRENT-STATE.md:10-11`, live audit of `packages/app/e2e/` (`37` files) & `packages/app/handson/scripts/` (`31` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`616`** files / **`10`** disjoint groups (`scripts/run-lint.mjs:22-87`, desktop cap `<= 10` at `L146` / CI `=== 4`) in **`9.95 s`** bench (`9,947 ms`) / **`9.92 s`** warm (`< 10.60 s` watch / `< 10.80 s` target, Max RSS `1.289 GiB`); `domain-leather` (`packages/leather`) currently holds **`82` `.ts` files** | `scripts/run-lint.mjs:22-87,146`, `docs/handoffs/CURRENT-STATE.md:13`, live walk of `packages/leather/**/*.ts` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49206129008`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49206129008) @ `ec1935d`: **`112 / 112`** PASS attempt 1, **`125`** pure modules (`108` Ph. 2A + `17` Ph. 1), **`19`** split files, **`103,121`** mutants, **`0`** `RuntimeError`s, **`112/112` non-zero `shardStats` populated live**, **fleet max `28.20 min <= 38.0 min`** (`leather-stitching-engines 1,692 s`; `cam-backplot-b 1,641 s` `27.35 min`; `cam-millturn-cy 1,640 s` `27.33 min`; `kernel-params 1,576 s` `26.27 min`), combined **`53.65%`** (`+0.40 pp`), floors **`60 / 50 / 45 / 59 / 64 / 47`**: `kernel 60.65%`, `interchange 51.66%`, **`leather 46.77%` (`21` shards, `3rd` zero-drift CI run — STILL THE LOWEST of all 6 packages by `2.12 pp`!)**, **`horology 67.60%` (`+6.45 pp`!, `6` shards, `killed = 2,400`, `TO = 4` [`0.1125%`], `killed`-only `67.4916%`, `+8.60 pp` above `59%` floor!)**, `assembly 67.19%` (`2nd` zero-drift CI run), `cam 48.89%` | `docs/benchmarks/mutation/2026-12-13-ec1935d-summary.json`, `scripts/run-mutation-summary.mjs:15-176`, `.github/workflows/mutation.yml:400-455`, `packages/kernel/tests/w11-group-q-tools.test.ts:539-546,972,1816` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1552-1823`), incl. `BUILD_LEATHER_PATTERN` (`L1630`) -> `LEATHER_PATTERN_BUILT` (`L1924`); **`750`** `OR-14` entries / **`33`** prefixes in `packages/app/public/knowledge/hover-help-v1.json` (`49` `leather-*` entries, `0` `leather-form-*`); **`81`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`15` leather: **`EQ-LEATH-001`..`EQ-LEATH-015`**, highest implemented trap **`Trap L10`** in W26; `"platformVersion": "1.17.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`27 / 27`** `manual:audit` (`dist/manual.html = 495,375 B`) | `packages/app/src/worker/protocol.ts:138-317,1552-1924`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json:1-5`, `packages/app/tests/manual-science-audit.test.ts:407,410`, `packages/app/tests/w28-horology-case-rotor-bench.test.ts:180-181` |
| **Empirical `@sjcad/leather` Zero-Duplication Gap Audit** | Direct AST & function walk of all **`52` `.ts` files (`572` unique exported symbols)** in `packages/leather/src/**` confirmed: (1) `unroll/squish-solver.ts` & `hide-flatten-preset.ts` flatten 3D meshes (`EQ-LEATH-003`) with **ZERO** positive/negative wet-molding tooling clearance (`g_cavity`), **ZERO** biaxial corner membrane draw thinning (`t_min` / `MEASUREMENT-KIT.md` Test 4), **ZERO** drying-shrinkage + clamping-flange blank / female-frame 2D CAM synthesis, and **ZERO** Cobra Class 4 presser-foot wall-clearance collision guard (`LG-4` gap); (2) `patterns/gusset-builder.ts` (`EQ-LEATH-005`) builds straight perimeter-matched gussets with **ZERO** turned-bag (*piqué retourné*) corner V-dart cutouts, **ZERO** piping-cord wrap strip width / cord-pinch clearance, and **ZERO** turn-inversion stiffness / edge-skiving mechanics (`LG-3` gap); (3) `stitching/stitch-lace-dfm.ts` (`EQ-LEATH-011`) checks geometric hole/pitch rules with **ZERO** Cobra Class 4 `ISO 4915-301` lockstitch knot-centering tension balance ($z^*$, $F_{\text{top,target}}$) or thread-vs-leather perforation governing seam-strength physics (`LG-1`/`LG-2`/`LG-3` gap); (4) `packages/leather/vitest.stryker.config.ts:12` uses glob `include: ['tests/**/*.test.ts']` -> **`0` config edits required in Track B!** | Live scan of all `52` files in `packages/leather/src/**` & `packages/leather/vitest.stryker.config.ts:12` |

---

### 1.2 Executive Recommendation (One Clear Wave 29 Architecture)

**Adopt Option A (`@sjcad/leather` — Owner Vertical Rank #1): Wet-Molding Positive/Negative Tooling Compensation & Cased-Hide Wall-Thinning Blank Synthesizer (`EQ-LEATH-016`) + Gusset Corner-Dart Relief, Piped/Turned-Seam (`Piqué Retourné`) Inversion Mechanics & Saddle-Stitch vs Cobra Class 4 Lockstitch Tension Balance (`EQ-LEATH-017`, `Trap L11`–`Trap L16`)** as Wave 29's sole flagship vertical, completing the next cycle of the 3-vertical rotation (**`W26 Leather -> W27 Industrial Machinery -> W28 Mechanical Horology -> W29 Leathercraft`**):

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3` -> `NO STAGE 0B`), Zero-Duplication Pure-TS Isolation & `+0 B` App JS in Track B:**
   Create two cohesive, 100% pure IEEE-754 TypeScript modules inside a new unbarreled subfolder **`packages/leather/src/forming/`** (plus `packages/leather/src/forming/index.ts`; `packages/leather/src/index.ts` stays untouched during Phase 29A Track B -> strictly **`+0 B` App JS!**), with **`0` OCCT imports**, **`0` DOM/Three.js/storage imports (`ADR 012`)**, **`0` runtime `@sjcad/kernel` imports**, and **`0` `TS2308` export collisions** verified across all **`39` new symbols vs all `572` existing exports**:
   - **Engine 1 — `packages/leather/src/forming/wet-molding-tooling.ts`** (`EQ-LEATH-016`, `Q-01` shard `leather-forming-wet-mold`, `<= 520 LOC`):
     - **Positive Buck & Female Clamp-Frame Cavity Clearance Mechanics (`Trap L11`):** Computes compressed cased thickness $t_{\text{wet}} = t_0(1 - c_{\text{wet}})$, recommended female frame cavity gap $g_{\text{rec}} = t_{\text{wet}} + c_{\text{slide}}$, drafted base footprint $(L_{\text{base}}, W_{\text{base}}, R_{c,\text{base}})$, and female frame opening $(L_{\text{cav}}, W_{\text{cav}}, R_{c,\text{cav}})$. Catches tight cavity shear-through (`pinch-shear-fail` when $g_{\text{cand}} < 0.85 t_{\text{wet}}$), burnish drag (`tight-burnish-warn`), and loose hold-down wrinkling (`loose-wrinkle-warn` when $g_{\text{cand}} > t_0 + 1.0\text{ mm}$).
     - **Sidewall Draw Length, Biaxial Corner Membrane Strain, Incompressible Wall Thinning & Zero-Fabrication Test 4 Hook (`Trap L12`):** Exact meridional sidewall arc $s_{\text{wall}}$, horizontal projection $x_{\text{proj}}$, net draw take-up $\Delta s_{\text{draw}}$, bending + draw peak grain tensile strain $\varepsilon_1 = \varepsilon_{\text{bend}} + \varepsilon_{\text{draw}}$, biaxial corner-crest strain $\varepsilon_{2,\text{crest}}$, incompressible volume-conserving minimum wall thickness $t_{\min} = t_0 / ((1 + \varepsilon_1)(1 + \varepsilon_{2,\text{crest}}))$ (exact `MEASUREMENT-KIT.md` Test 4 formula!), flange hoop compression $\varepsilon_{\text{hoop}}$ & corner relief notch angle $\alpha_{\text{relief}}$. Strictly enforces **Zero Fabrication**: keeps `measuredWithinOwnerLimit: null` and `sourceTag: 'reference-default'` until the owner supplies Test 4 `measuredWetStretchLimitPct` (`sourceTag: 'owner-measured'`).
     - **Dry-Shrinkage Blank Compensation, Cobra Class 4 Presser-Foot Wall Clearance & 3-Pattern 2D CAM Synthesis (`Trap L13`):** Enforces presser-foot clearance $c_{\text{stitch,min}} = \max(t_0 + 2.0, w_{\text{foot,half}} + 0.5)\text{ mm}$, emits `3` cut-ready `LeatherPattern2D` outputs (**Pre-Mold Oversize Cased Blank**, **Post-Mold Final Trim & Stitch Template**, **Female Hold-Down Frame w/ CW Cavity Cutout**), evaluates Zero-Fabrication platen molding force vs `20T`/`40T` Herman Schwabe clickers (`pressForceStatus: 'unmeasured_pressure_todo_owner'` when `formingPressureMpa` is omitted), preserves `DFM-L04` CO₂ laser safety interlock via `classifyNonLaserableMaterial()`, and outputs `K-08 3×` deterministic LF-only Markdown & JSON sheets.
   - **Engine 2 — `packages/leather/src/forming/gusset-darts-and-seam-balance.ts`** (`EQ-LEATH-017`, `Q-01` shard `leather-forming-seam-balance`, `<= 520 LOC`):
     - **Turned-Bag (*Piqué Retourné*) Corner-Dart Relief & Piping-Cord Mechanics (`Trap L14`):** Exact turned-corner seam-allowance excess arc $\Delta L_{\text{excess}} = 2\theta_c m$ (for $R_s \ge m$; radius-collapse guard for $R_s \le m$), exact wrapped piping bias-strip width $W_{\text{pipe}} = \pi(d_{\text{pipe}} + t_{\text{wrap}}) + 2m$, piping cord-pinch clearance guard ($m_{\min,\text{pipe}} = d_{\text{pipe}}/2 + t_{\text{wrap}} + 3.0\text{ mm}$), symmetrical V-dart relief schedule ($N_{\text{darts}}$, $w_{\text{dart}}$, safe stop depth $h_{\text{dart}} = m - 1.5\text{ mm}$), and cut-ready **Dart-Relieved Curved Bag Panel** + **Piping Bias Strip** `LeatherPattern2D` synthesis!
     - **Turn-Inversion Stiffness Index & Edge-Skiving Solver (`Trap L15`):** Computes dimensionless turn-inversion severity $\Lambda_{\text{turn}} = t_{\text{seam}}(1 - \eta_{\text{skive}}) / R_s$ for `'firm-vegtan'` (`<= 0.25` OK, `> 0.38` fail) vs `'supple-chrome'` (`<= 0.40` OK, `> 0.55` fail), outputting exact required skive reduction $\eta_{\text{skive,req}}$ (or recommending *Sellier* outseam) so stiff veg-tan bags don't crack or refuse to turn!
     - **Cobra Class 4 `ISO 4915-301` Lockstitch vs Hand Saddle-Stitch (*Point Sellier*) Tension Balance & Seam Capacity (`Trap L16`):** Computes needle-blade clearance ratio $\rho_{\text{clr}} = (Nm/100)/d_{\text{top}}$ (`[2.6, 4.2]` guard), hole fill factor $\phi_{\text{fill}}$, hole-drag-weighted equilibrium knot depth $z^* = T_{\text{bob,eff}} / (T_{\text{top,eff}} + T_{\text{bob,eff}})$ catching `'knots-on-top'` ($z^* < 0.35$) and `'knots-on-bottom'` ($z^* > 0.65$), exact centering target top tension $F_{\text{top,target}}$ (critical for asymmetric `#277` top / `#207` bobbin Cobra Class 4 setups!), thread-vs-leather perforation governing seam capacity ($F_{\text{seam,thread}}$ vs $F_{\text{seam,leather}}$), single-thread-cut residual integrity (`1.0` saddle stitch vs `0.0` lockstitch), combined `buildLeatherFormingWorkbench()` dispatcher, and `K-08 3×` deterministic LF-only Markdown & JSON calculation sheets.

2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, `0.0000%` Drift on ALL `31/31` Historical Goldens (`01`–`31`):**
   - Extend `LeatherStudioTemplateKind` (`packages/app/src/worker/protocol.ts:138-144`) with `'forming-mold-seam'`, plus strictly optional `forming?: LeatherFormingRequestParams` (`L292`) and `formingReport?: LeatherFormingReportSummary` (`L316`) on existing `BUILD_LEATHER_PATTERN` (`L1630`) -> `LEATHER_PATTERN_BUILT` (`L1924`).
   - Because `packages/app/src/main.ts:2063-2085,2322-2324` (`runBuildLeatherPattern`) and `packages/app/src/worker/cad-client.ts:498` already pass `LeatherPatternRequestParams` and store `LeatherPatternResultPayload` opaquely, **`main.ts`, `cad-client.ts`, and `viewport/**` require `0` lines edited** and emit **`0` extra WebGL draw calls**!
   - Mount contextual `[hidden]` `data-testid="leather-forming-controls"` in `StudioDrawer` right after `this.#productionControlsBox` (`packages/app/src/ui/studio-drawer.ts:955`), revealed **ONLY** when `leather-template-select === 'forming-mold-seam'`, proving **`0.0000%` pixel drift across ALL `31/31` historical Layer 2 golden dirs (`01`–`31`)** while automatically feeding live SVG Preview, `L-04` Hide Nesting, LightBurn `SVG`, `R12/R2000` `DXF`, Zero-Kerf Clicker-Die `DXF`, and `HPGL/PLT` exports!

3. **Maximum Strategic `Q-01` Fleet Yield (`@sjcad/leather` `46.77% -> ~48.5–49.5%`, `112 -> 114` Shards) + `@sjcad/horology` Upward Ratchet Alignment:**
   - `@sjcad/leather` (`46.77%`, `45%` floor, `21` shards) is **STILL the lowest `Q-01` score of all `6` packages** (`2.12 pp` below `@sjcad/cam 48.89%`, `4.89 pp` below `@sjcad/interchange 51.66%`). Adding `2` crisp, compact (`<= 520 LOC`), high-kill-rate pure-TS shards (`leather-forming-wet-mold` and `leather-forming-seam-balance`, targeting `>= 92%` V8 line cov & `>= 80%` local Stryker; `~7–12 min` on 2-vCPU CI, well under `38.0 min` cap!) directly raises `@sjcad/leather` toward **`~48.5–49.5%`**, setting up a Wave 30 `45% -> 47%` Leather ratchet!
   - In parallel Phase 29A Track A (binding floor math locked by `@hamilton` `A25`): ratchet **`@sjcad/horology`** sharply upward off **`67.60%`** (`+6.45 pp`, `killed`-only `67.4916%`, `TO = 4` [`0.1125%`]) -> candidate **`64%` or `65%`** (`+5–6 pp`), verify live `112`-shard `shardStats` headroom (fleet max `28.20 min <= 38.0 min` -> **zero urgent splits**), and lock `Q-04` `10`-group hold vs split (`9.95 s` bench).

---

## 2. Candidate Evaluation Matrix & Zero-Drift Architecture Proof

### 2.1 Wave 29 (`v1.18.0`) Multi-Vertical Candidate Evaluation Matrix

| Evaluation Criterion | **Option A (`@sjcad/leather`, Owner Rank #1): Wet-Molding Tooling Compensation, Gusset Corner-Dart / Piping Inversion & Lockstitch / Saddle-Stitch Tension Balance** *(RECOMMENDED)* | **Option B (`@sjcad/assembly`, Owner Rank #2): Helical Compression/Torsion Spring & Belleville Washer Fatigue / Buckling Bench** | **Option C (`@sjcad/cam`, Owner Rank #2): High-Speed Trochoidal Slot Milling, RCTF, Corner Engagement Guard, Deflection & Chatter SLD** *(Queued W30)* | **Option D (`@sjcad/horology`, Owner Rank #3): Chronograph Column-Wheel / Lateral-Clutch Actuation & Calendar Jumper-Spring Kinematics** |
| :--- | :--- | :--- | :--- | :--- |
| **Owner Vertical Priority & Cadence (`OWNER-INPUTS.md` §1)** | **#1 (`OWNER` Rank 1 — Leathercraft!)** — exact natural rotation (`W26 Leather -> W27 Machinery -> W28 Horology -> W29 Leather`)! Zero SolidWorks/Fusion native leather competition! | #2 (`OWNER` Rank 2); Industrial Machinery shipped only 2 waves ago (`W27`). | #2 (`OWNER` Rank 2); cleanly queued for **Wave 30 (`v1.19.0`)** aligned with incoming Haas/Tormach CNC mill arrival! | #3 (`OWNER` Rank 3); Horology JUST shipped in Wave 28 (`v1.17.0`)! |
| **Day-1 Active Shop Hardware & Golden Project Value (`OWNER-INPUTS.md` §2, §5)** | **MAXIMUM:** Directly advances **`LG-4`** (wet-molded holster/sheath + `MEASUREMENT-KIT.md` Test 4), **`LG-3`** (turned/piped gusseted bag/dopp kit), and **`LG-1`/`LG-2`** on **IN-USE Cobra Class 4**, **20T/40T Herman Schwabe clickers**, **LightBurn CO₂ laser**, and **Horween/W&C/Tasman/WYNY veg-tan hides**! | Useful for `MG-2` fixtures/clamps, secondary to leather shop production. | High value for incoming CNC mill (`TODO-OWNER`); limited manual Bridgeport value. | Targets future `HG-3` complications (`later`). |
| **Empirical Codebase Gap & `TS2308` Cleanliness** | **100% Verified Zero Duplication:** Audited all `52` files (`572` exports) in `packages/leather/src/**`: `0` mold-cavity gap / Test 4 thinning, `0` turned-corner V-dart / piping strip / inversion index, `0` lockstitch knot-depth balance; **`0` `TS2308` collisions (`39` new vs `572` existing)**. | Verified gap in `@sjcad/assembly`. | Verified gap (`EQ-CAM-014`/`015`, `Trap C1`–`C6`), adjacent to `milling-25d.ts`. | Verified gap in `@sjcad/horology`. |
| **`Q-01` Fleet Strategic Yield (`49206129008`)** | **HIGHEST POSSIBLE IN REPO:** `@sjcad/leather` (`46.77%`, `45%` floor, `21` shards) is the **lowest of all 6 packages**! Adding `2` high-kill pure-TS shards (`21 -> 23`, `112 -> 114` total) lifts Leather to `~48.5–49.5%` while letting `@sjcad/horology` (`67.60%`) ratchet cleanly `59% -> 64%/65%` in Track A! | Lowest yield — `@sjcad/assembly` is already `67.19%` (`#2` highest in repo). | Moderate (`@sjcad/cam` `48.89%`), expands largest non-kernel/int fleet `23 -> 25` shards (`cam-backplot-b` `27.35 min`). | Low — `@sjcad/horology` is already **`#1` highest in repo (`67.60%`)**! |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`**, **`0` extra WebGL draw calls**, **`0.0000%` drift on `31/31` goldens**; auto-feeds SVG Preview, `L-04` Nesting, & Tier-1 SVG/DXF/Clicker/HPGL! | Clean `[hidden]` mount in `MachineryPanel`, no 2D CAM pattern output. | Clean `[hidden]` mount in `CamPanel`, heavier SVG/overlay Br11 footprint (`~+4.0–6.0 KB`). | Clean `[hidden]` mount in `HorologyPanel` (already expanded in W25 & W28). |
| **Projected `P-18` Br11 JS *(Unverified — needs spike)*** | **LEAN (`~+3.0–4.6 KB` gross Br11 JS, `+0 B` WASM)** — reuses existing `StudioDrawer` SVG/Nesting/Export pipeline; both new `<select>` option lists (`leather-form-mode`, `leather-form-needle-nm`) + `'forming-mold-seam'` offloaded to `shop-catalogs-v1.json` (`+0 B` prod JS)! | Moderate (`~+3.2–4.8 KB` gross Br11 JS). | Heavy (`~+4.0–6.0 KB` gross Br11 JS). | Moderate (`~+3.0–4.6 KB` gross Br11 JS). |
| **License & IP Hygiene** | **100% Clean** — classical membrane/bending geometry, incompressible volume conservation, capstan/force-balance mechanics, `sourceTag: 'reference-default'` with Zero-Fabrication Test 4 & press-tonnage gates, `DFM-L04` laser interlock; **zero** proprietary/licensed tables. | Clean (avoid DIN 2089 proprietary tables). | Clean (zero VoluMill proprietary IP). | Clean (avoid proprietary ETA/NIHS tables). |
| **Verdict** | **SELECTED — Wave 29 (`v1.18.0`) Primary Flagship** | Deferred | **Queued — Wave 30 (`v1.19.0`)** | Deferred |

---

### 2.2 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift UI Mount (`31 / 31` Historical Goldens `01`–`31` Locked)

Direct codebase audit inside `/tmp/sjcad-w29-plan` proves Option A requires **`0` lines edited in `main.ts`, `cad-client.ts`, and `viewport/**`** and produces **`0.0000%` pixel drift across ALL `31 / 31` historical golden scripts (`01`–`31`)**:

1. **Opaque Worker Pass-Through (`main.ts:2063-2085,2322-2324`, `cad-client.ts:498`):**
   - `main.ts:2322-2324` invokes `runBuildLeatherPattern(params, true)` (`L2063`), which calls `workerClient.buildLeatherPattern(params)` (`cad-client.ts:498`) and stores the entire `LeatherPatternResultPayload` onto `studioState.leatherPattern` before calling `studioDrawer.render(st)` — zero references to individual template kinds, zero Three.js/WebGL scene updates for non-3D templates -> **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`**, **`0` extra WebGL draw calls**, and **`P-13 = 0`**!
2. **Exhaustive Audit of ALL `31 / 31` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **exactly `5` historical scripts** touch `studio-pane-leather` / `leather-template-select`:
   - `07-m4-studio-params-export.handson.ts:161`: selects `'wallet'`.
   - `13-w9-daily-shop-ux.handson.ts:48`: opens default `'wallet'`.
   - `15-w12-realism-and-leather-knowledge.handson.ts:31`: selects `'belt'`.
   - `26-w23-leather-specialty-construction.handson.ts:31,149`: selects `'specialty-multi-ply'`, then resets to `'wallet'`.
   - `29-w26-leather-production-studio.handson.ts:31,112`: selects `'production-grading-lacing'`, then resets to `'wallet'`.
   - All other `26` scripts (`01`–`06`, `08`–`12`, `14`, `16`–`25`, `27`–`28`, `30`–`31`) **never** display `studio-pane-leather`!
   - Mounting `#formingControlsBox` (`data-testid="leather-forming-controls"`, `hidden = true`, class `'studio-specialty-box'`) immediately after `this.#productionControlsBox` (`studio-drawer.ts:955`), toggled ONLY when `leather-template-select === 'forming-mold-seam'`, guarantees **`0.0000%` pixel drift across ALL `31/31` historical golden dirs (`01`–`31`)**!
   - **Critical Wave 26 Regression Guard (`w26-leather-production-studio.test.ts:90-96`):** Track C MUST preserve verbatim `const isProd = kind === 'production-grading-lacing';` (`studio-drawer.ts:1888`) and keep `this.#specialtyControlsBox` before `this.#productionControlsBox` (`L954-955`), placing `this.#formingControlsBox` directly after `this.#productionControlsBox`!

---

### 2.3 Cross-Cutting Wave 29 Alignment (`Q-01`, `Q-04`, `P-18`, `P-11` — Binding Locks Deferred to `@hamilton` `A25`)

1. **`Q-01` Fleet Ratchet & Telemetry Alignment (Phase 29A Track A, binding lock by `@hamilton` `A25`):**
   - **`@sjcad/horology` (`59%` -> Candidate `64%` or `65%`, `+5–6 pp`):** Live `112`-shard CI run `49206129008` (`2026-12-13-ec1935d-summary.json:938-1033`) verified **`67.60%`** (`+6.45 pp` across `6` shards / `3,556` scored mutants: `killed = 2,400`, `timeout = 4` [`0.1125%`], `killed`-only **`67.4916%`**, `M/TO = 32.04×` @ `64%` / `23.15×` @ `65%`). Sync anchors: `packages/horology/stryker.config.json:31` (`"break": 59`) and `packages/kernel/tests/w11-group-q-tools.test.ts:543,1477,1557`.
   - **`@sjcad/leather` (`45%` — HOLD during Wave 29):** Currently `46.77%` (`3rd` zero-drift CI run); hold `"break": 45` (`packages/leather/stryker.config.json:57`) while expanding `21 -> 23` shards in Track C (`112 -> 114` total, `125 -> 127` pure modules, `108 -> 110` Ph. 2A modules, `19` split files unchanged), unlocking a Wave 30 `45% -> 47%` Leather ratchet!
   - **Other 4 Packages:** Hold `@sjcad/kernel` (`60%`, `60.65%`), `@sjcad/interchange` (`50%`, `51.66%`), `@sjcad/assembly` (`64%`, `67.19%`), and `@sjcad/cam` (`47%`, `48.89%`).
   - **Live `112`-Shard `shardStats` Headroom (Zero Urgent Splits Needed):** All `112/112` shards reported live non-zero `durationSeconds`; top `4` longest shards are `leather-stitching-engines` (`1,692 s` / `28.20 min`), `cam-backplot-b` (`1,641 s` / `27.35 min`), `cam-millturn-cy` (`1,640 s` / `27.33 min`), and `kernel-params` (`1,576 s` / `26.27 min`) — **every shard sits `>= 4.80 min` below the `33.0 min` watch and `>= 9.80 min` below the `38.0 min` cap!**
2. **`Q-04` ESLint `10`-Group Watch (`A25` Verdict):** `9.95 s` bench / `9.92 s` warm (`< 10.60 s` watch / `< 10.80 s` target, `616` files / `10` groups, Max RSS `1.289 GiB`). `domain-leather` currently has `82` `.ts` files and Wave 29 adds `5` leather `.ts` files (`82 -> 87`). Defer binding **HOLD `10` groups vs split** verdict to `@hamilton` `A25`.
3. **`P-18` Headroom, `P-01` & `P-11` Compositor Policy (`A25` Verdict):** Entering Wave 29 at **`486,334 B`** (`-2,166 B` below `488,500 B` Stretch, `-3,666 B` below `490,000 B` Target, **`13,666 B` reserve** vs `500,000 B`; `shop-catalogs-v1.json = 1,152,019 B`; `P-01 = 361.465 ms`), Option A projects **`~+3.0–4.6 KB` gross Br11 JS** *(Unverified — needs spike)*. Defer binary **Stage 0A (`MANDATORY` vs `SKIP`)** verdict (including any Wave 28 horology table externalization) and formal `P-11` native Wayland vs XWayland policy to `@hamilton` `A25`. **`NO STAGE 0B REQUIRED` (`+0 B` frozen WASM `5.18.6-sjcad.3`)**.

---

## 3. Exact Headless `@sjcad/leather` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/leather` | `packages/leather/src/forming/wet-molding-tooling.ts` | `[NEW]` *(Ph. 29A Track B)* | Pure-TS `EQ-LEATH-016` wet-molding positive buck & female hold-down frame cavity clearance (`Trap L11`), sidewall draw length / biaxial corner membrane stretch / incompressible Test 4 wall thinning & flange relief notches (`Trap L12`), drying-shrinkage compensation, Cobra Class 4 presser-foot clearance (`Trap L13`), 3-pattern 2D CAM synthesis (`pre-mold-blank`, `post-mold-trim`, `female-clamp-frame`), Zero-Fabrication Test 4 & Herman Schwabe `20T`/`40T` press force check, `DFM-L04` laser interlock, and `K-08 3×` LF-only Markdown/JSON calc sheet. `<= 520 LOC`, `0` OCCT/kernel/DOM imports, `0` `TS2308` collisions. |
| `@sjcad/leather` | `packages/leather/src/forming/gusset-darts-and-seam-balance.ts` | `[NEW]` *(Ph. 29A Track B)* | Pure-TS `EQ-LEATH-017` turned-bag (*piqué retourné*) corner-dart relief cutouts & wrapped piping bias-strip / cord-pinch mechanics (`Trap L14`), turn-inversion stiffness index $\Lambda_{\text{turn}}$ & required edge-skive solver (`Trap L15`), cut-ready darted bag panel + piping strip `LeatherPattern2D` synthesis, Cobra Class 4 `ISO 4915-301` lockstitch vs hand saddle-stitch knot-depth tension balance ($z^*$, $F_{\text{top,target}}$) & thread-vs-leather perforation governing seam capacity (`Trap L16`), `buildLeatherFormingWorkbench()` dispatcher, and `K-08 3×` LF-only Markdown/JSON calc sheet. `<= 520 LOC`, `0` OCCT/kernel/DOM imports, `0` `TS2308` collisions. |
| `@sjcad/leather` | `packages/leather/src/forming/index.ts` | `[NEW]` *(Ph. 29A Track B)* | Subfolder barrel ONLY re-exporting `./wet-molding-tooling.js` & `./gusset-darts-and-seam-balance.js` (`packages/leather/src/index.ts` stays untouched during Track B -> **`+0 B` App JS**!). |
| `@sjcad/leather` | `packages/leather/tests/forming/wet-molding-tooling.test.ts` | `[NEW]` *(Ph. 29A Track B)* | Pure-TS Node Vitest suite (`0` OCCT imports; auto-included by `packages/leather/vitest.stryker.config.ts:12` `include: ['tests/**/*.test.ts']` with **`0` config edits!**) covering `EQ-LEATH-016`, `Trap L11`–`Trap L13`, Test 4 Zero-Fabrication vs owner-measured override, press force check, `DFM-L04`, `K-08 3×` determinism, `>= 92%` V8 line cov, `>= 80%` local Stryker. |
| `@sjcad/leather` | `packages/leather/tests/forming/gusset-darts-and-seam-balance.test.ts` | `[NEW]` *(Ph. 29A Track B)* | Pure-TS Node Vitest suite (`0` OCCT imports; auto-included by `vitest.stryker.config.ts:12`!) covering `EQ-LEATH-017`, `Trap L14`–`Trap L16`, turned/piped corner V-darts, radius collapse, un-skived vs `55%`-skived turnability, `#277/#207` Cobra Class 4 centering tension `10.144828 N`, hand saddle-stitch vs lockstitch capacity & single-cut integrity, `K-08 3×` determinism, `>= 92%` V8 line cov, `>= 80%` local Stryker. |
| `Q-01` & `Q-04` | `packages/horology/stryker.config.json`, `[conditional per A25]` `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 29A Track A)* | Lock `@hamilton` `A25` binding `@sjcad/horology` `Q-01` upward floor (`L31`: `59 -> <A25>`) + CLI negative control (`w11-group-q-tools.test.ts:543,1477,1557`) and `Q-04` group verdict. **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/leather` & `Q-01` | `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 29B Track C)* | Wire `export * from './forming/index.js';` right after `packages/leather/src/index.ts:81` (`0` `TS2308` collisions verified across all `39` symbols!); append `"src/forming/wet-molding-tooling.ts"` & `"src/forming/gusset-darts-and-seam-balance.ts"` after `packages/leather/stryker.config.json:37` (holding `L57` `"break": 45`); register `leather-forming-wet-mold` & `leather-forming-seam-balance` across `run-mutation-summary.mjs:115`, `mutation.yml:1,12,425,721`, and `w11-group-q-tools.test.ts` (`112 -> 114` shards, `108 -> 110` Ph. 2A modules, `125 -> 127` total pure modules, `19` split files unchanged!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 29B Track C)* | Add `'forming-mold-seam'` to `LeatherStudioTemplateKind` (`protocol.ts:138-144`), additive optional `forming?` (`L292`) & `formingReport?` (`L316`) (**`52 -> 52` unchanged RPCs at `L1552-1823`!**); add `buildLeatherFormingForWorker()` and `case 'forming-mold-seam':` inside `handleBuildLeatherPattern` (`cad.worker.ts:1783`) feeding SVG preview, `cachedStudioPatterns`, `cachedActive2DDocument`, `L-04` Nesting, and Tier-1 Exports (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls, `P-13 = 0`!). |
| `@sjcad/app` | `packages/app/src/ui/studio-drawer.ts` | `[EDIT]` *(Ph. 29B Track C)* | Mount `[hidden]` `leather-forming-controls` sibling right after `this.#productionControlsBox` (`L955`), toggled in `#syncTemplateVisibility` (`L1879-1892`, preserving `const isProd = kind === 'production-grading-lacing';` verbatim at `L1888`!), syncing `mm`/`µm`/`in` units via `#syncFormingInputsForUnit` alongside `#syncProductionInputsForUnit` (`L1812,1874`), `0` runtime `@sjcad/leather` imports, `0` `M*` jargon (`0.0000%` drift on `01`–`31`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 29B Track C)* | Append `{ value: 'forming-mold-seam', label: 'Wet-Molding Tooling, Corner Darts & Seam Balance' }` to `uiSelectOptions['leather-template-select']` + add `uiSelectOptions['leather-form-mode']` & `['leather-form-needle-nm']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB, `0` `_B[` in `21` `HOT_RAYCAST_METHODS`); insert `8` lexicographic `OR-14` entries (`750 -> 758`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w28-horology-case-rotor-bench,w29-leather-forming-seam-studio,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w29-leather-forming-seam-studio}.spec.ts`, `packages/app/handson/scripts/32-w29-leather-forming-seam-studio.handson.ts`, `docs/handson/scripts/32-w29-leather-forming-seam-studio.md`, `docs/manual/{README,03-leathercraft-and-surface-unrolling,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 29B Track C)* | Relax `w28-horology-case-rotor-bench.test.ts:180` (`toBeGreaterThanOrEqual(750)`); new `w29-leather-forming-seam-studio.test.ts` locking `758/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport` edits, `0.000 µm` parity, & `K-08 3×` determinism; `OR-18` `81 -> 83` (`EQ-LEATH-016`/`EQ-LEATH-017`, `"1.18.0"`, preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, `27 -> 28` `manual:audit`); Playwright E2E (`59 -> 60`) + `hover-help.spec.ts:136`; Layer 2 Script `32` (`135 -> 139`, `4/4 PROVED_FAIL`, `0` hooks, **`31/31` historical golden dirs `01`–`31` untouched!**). |

---

### 3.2 Exact Pure-TS Contracts — Engine 1 (`packages/leather/src/forming/wet-molding-tooling.ts`, `EQ-LEATH-016`, Canonical IEEE-754 `mm`, `kN`, `MPa`, `°`)

Verified **`0` `TS2308` collisions** across all **`39` proposed exported symbols** (`19` in Engine 1 + `20` in Engine 2) against all **`572` existing live exports** across all `52` files in `packages/leather/src/**`:

```ts
import type { Point2D } from '../stitch-line.js';
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';

export type LeatherFormingErrorCode =
  | 'INVALID_WET_MOLD_PARAMS'
  | 'INVALID_CORNER_DART_PARAMS'
  | 'INVALID_SEAM_BALANCE_PARAMS'
  | 'INVALID_FORMING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 29 leather forming, corner-dart & seam-balance validation. */
export class LeatherFormingError extends RangeError {
  readonly code: LeatherFormingErrorCode;

  constructor(code: LeatherFormingErrorCode, message: string) {
    super(message);
    this.name = 'LeatherFormingError';
    this.code = code;
  }
}

export type FormingSourceTag = 'reference-default' | 'owner-measured';

export type WetMoldCavityFitStatus =
  | 'ok'
  | 'tight-burnish-warn'
  | 'pinch-shear-fail'
  | 'loose-wrinkle-warn';

export type WetMoldStretchStatus = 'ok' | 'high-stretch-warn' | 'grain-crack-fail';

export type WetMoldPressForceStatus =
  | 'unmeasured_pressure_todo_owner'
  | 'fits_20t_and_40t'
  | 'requires_40t_only'
  | 'exceeds_40t_press';

export const KN_PER_US_SHORT_TON = 8.896443230521;
export const REFERENCE_WET_STRETCH_WARN_PCT = 18.0;
export const REFERENCE_WET_STRETCH_CRACK_PCT = 25.0;
export const DEFAULT_WET_COMPRESSION_RATIO = 0.15;
export const DEFAULT_WET_SLIDE_CLEARANCE_MM = 0.35;
export const DEFAULT_DRY_SHRINKAGE_FRACTION = 0.02;

export interface WetMoldBuckInput {
  /** Positive forming buck top plan length L_b in mm (> 0). */
  readonly buckLengthMm: number;
  /** Positive forming buck top plan width W_b in mm (> 0). */
  readonly buckWidthMm: number;
  /** Total vertical draw depth H_b in mm (> topEdgeRadiusMm). */
  readonly drawDepthMm: number;
  /** Top perimeter edge fillet radius R_e in mm (>= 0, < drawDepthMm). */
  readonly topEdgeRadiusMm: number;
  /** Plan corner radius R_c in mm (>= 0, 2*R_c <= min(L_b, W_b)). */
  readonly planCornerRadiusMm: number;
  /** Sidewall draft angle theta_d from vertical in degrees ([0, 25], default 8). */
  readonly draftAngleDeg?: number | undefined;
  /** Dry veg-tan hide thickness t_0 in mm (> 0, e.g. 2.8 mm = 7 oz). */
  readonly dryThicknessMm: number;
  /** Cased wet-compression ratio c_wet in [0, 0.40] (default 0.15). */
  readonly wetCompressionRatio?: number | undefined;
  /** Female frame sliding clearance c_slide in mm (>= 0, default 0.35 mm). */
  readonly slideClearanceMm?: number | undefined;
  /** Optional candidate female cavity per-side gap g_cand in mm (default = g_rec). */
  readonly candidateCavityGapMm?: number | undefined;
  /** Base transition fillet radius R_f in mm (>= 0, default = dryThicknessMm). */
  readonly baseFilletRadiusMm?: number | undefined;
  /** Wet-cased neutral-axis factor k_wet in [0.30, 0.60] (default 0.45). */
  readonly neutralAxisFactor?: number | undefined;
  /** Flange draw-in slip fraction eta_slip in [0, 0.95] (default 0.75 hand/vacuum boning). */
  readonly flangeSlipFraction?: number | undefined;
  /** Post-dry linear shrinkage fraction s_dry in [0, 0.15] (default 0.02 = 2.0%). */
  readonly dryShrinkageFraction?: number | undefined;
  /** Distance from molded base wall to stitch line c_stitch in mm (>= 0, default 5.0 mm). */
  readonly stitchClearanceMm?: number | undefined;
  /** Trim margin outside stitch line m_trim in mm (>= 0, default 4.0 mm). */
  readonly trimMarginMm?: number | undefined;
  /** Perimeter clamping grip flange w_flange in mm (>= 0, default 20.0 mm). */
  readonly clampingFlangeMm?: number | undefined;
  /** Sewing machine presser-foot half-width w_foot in mm (> 0, default 3.5 mm Cobra Class 4). */
  readonly presserFootHalfWidthMm?: number | undefined;
  /** Stitch pitch for Post-Mold Final Trim template in mm (> 0, default 4.233 mm = 6 SPI). */
  readonly stitchPitchMm?: number | undefined;
  /** Optional owner-measured Test 4 wet-stretch limit (%) — null/undefined preserves Zero Fabrication. */
  readonly measuredWetStretchLimitPct?: number | null | undefined;
  /** Optional owner-measured hydraulic/clicker forming pressure P_form (MPa) — null preserves Zero Fabrication. */
  readonly formingPressureMpa?: number | null | undefined;
  /** Optional material label for DFM-L04 CO2 laser safety interlock (default 'W&C Veg-Tan 7 oz'). */
  readonly materialLabel?: string | undefined;
}

export interface WetMoldToolingResult {
  readonly sourceTag: FormingSourceTag;
  readonly compressedWetThicknessMm: number;
  readonly recommendedCavityGapMm: number;
  readonly evaluatedCavityGapMm: number;
  readonly cavityFitStatus: WetMoldCavityFitStatus;
  readonly wallStraightHeightMm: number;
  readonly draftRunoutPerSideMm: number;
  readonly baseFootprintLengthMm: number;
  readonly baseFootprintWidthMm: number;
  readonly baseCornerRadiusMm: number;
  readonly femaleCavityLengthMm: number;
  readonly femaleCavityWidthMm: number;
  readonly femaleCavityCornerRadiusMm: number;
  readonly sidewallArcLengthMm: number;
  readonly sidewallHorizontalProjMm: number;
  readonly netDrawTakeUpPerSideMm: number;
  readonly characteristicDrawSpanMm: number;
  readonly bendingStrainPct: number;
  readonly drawMembraneStrainPct: number;
  readonly peakMeridionalStretchPct: number;
  readonly cornerCrestBiaxialStretchPct: number;
  readonly predictedMinWallThicknessMm: number;
  readonly wallThinningPct: number;
  readonly flangeHoopStrainPct: number;
  readonly cornerExcessArcMm: number;
  readonly requiresFlangeReliefNotches: boolean;
  readonly reliefNotchAngleDeg: number;
  readonly stretchStatus: WetMoldStretchStatus;
  /** Strictly null when measuredWetStretchLimitPct is not provided (Zero-Fabrication Test 4 rule). */
  readonly measuredWithinOwnerLimit: boolean | null;
  readonly minStitchClearanceMm: number;
  readonly presserFootCollision: boolean;
  readonly finishedTrimLengthMm: number;
  readonly finishedTrimWidthMm: number;
  readonly preMoldBlankLengthMm: number;
  readonly preMoldBlankWidthMm: number;
  readonly projectedBaseAreaMm2: number;
  readonly pressForceStatus: WetMoldPressForceStatus;
  readonly requiredForceKn: number | null;
  readonly requiredPressTons: number | null;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface WetMoldPatternSetResult {
  readonly tooling: WetMoldToolingResult;
  /** [preMoldBlank, postMoldTrim, femaleClampFrame] ready for SVG/DXF/Clicker/Nesting. */
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateWetMoldTooling(input: WetMoldBuckInput): WetMoldToolingResult;
export function buildWetMoldPatternSet(input: WetMoldBuckInput): WetMoldPatternSetResult;
export function renderWetMoldCalculationMarkdown(result: WetMoldToolingResult): string;
export function serializeWetMoldReportJson(result: WetMoldToolingResult): string;
```

---

### 3.3 Exact Pure-TS Contracts — Engine 2 (`packages/leather/src/forming/gusset-darts-and-seam-balance.ts`, `EQ-LEATH-017`, Canonical IEEE-754 `mm`, `N`, `MPa`, `°`)

```ts
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';
import type { WetMoldBuckInput, WetMoldPatternSetResult, WetMoldToolingResult } from './wet-molding-tooling.js';

export type LeatherFormingWorkbenchMode =
  | 'wet-mold-tooling'
  | 'turned-gusset-darts'
  | 'seam-tension-balance';

export type TurnedBagTemper = 'firm-vegtan' | 'supple-chrome';

export type TurnedCornerStatus =
  | 'ok'
  | 'skive-required-warn'
  | 'unturnable-crease-fail'
  | 'corner-radius-collapse';

export type SeamStitchMode = 'machine-lockstitch-301' | 'hand-saddle-stitch';

export type NeedleFitStatus =
  | 'ok'
  | 'needle-too-small-fray-skip'
  | 'needle-too-large-gaping-hole';

export type SeamTensionBalanceStatus =
  | 'balanced'
  | 'knots-on-top'
  | 'knots-on-bottom'
  | 'hand-pull-imbalance';

export type SeamGoverningFailureMode =
  | 'thread-governed'
  | 'leather-perforation-governed';

export interface GussetCornerDartInput {
  /** Bag panel overall width in mm (> 2*(cornerStitchRadiusMm + seamAllowanceMm), default 220). */
  readonly panelWidthMm?: number | undefined;
  /** Bag panel overall height in mm (> 2*(cornerStitchRadiusMm + seamAllowanceMm), default 140). */
  readonly panelHeightMm?: number | undefined;
  /** Corner stitch-line radius R_s in mm (> 0). */
  readonly cornerStitchRadiusMm: number;
  /** Corner sweep angle theta_c in degrees ((0, 180], default 90). */
  readonly cornerSweepDeg?: number | undefined;
  /** Seam allowance m in mm (> 0). */
  readonly seamAllowanceMm: number;
  /** Exterior shell leather thickness t_shell in mm (> 0). */
  readonly shellThicknessMm: number;
  /** Optional interior liner thickness t_liner in mm (>= 0, default 0). */
  readonly linerThicknessMm?: number | undefined;
  /** Optional piping cord diameter d_pipe in mm (>= 0, 0 = unpiped turned seam). */
  readonly pipingCordDiameterMm?: number | undefined;
  /** Piping wrap leather thickness t_wrap in mm (>= 0, required > 0 if d_pipe > 0). */
  readonly pipingWrapThicknessMm?: number | undefined;
  /** Edge-skive thickness reduction fraction eta_skive in [0, 0.70] (default 0). */
  readonly seamSkiveReduction?: number | undefined;
  /** Leather temper class governing safe turn-inversion ratio (default 'firm-vegtan'). */
  readonly temper?: TurnedBagTemper | undefined;
  /** Target maximum individual V-dart mouth width in mm (> 0, default 4.0 mm). */
  readonly maxDartMouthMm?: number | undefined;
  /** Safe clearance stopping V-dart tip short of stitch line in mm (>= 0, default 1.5 mm). */
  readonly dartStopClearanceMm?: number | undefined;
  /** Stitch pitch for darted bag panel in mm (> 0, default 3.85 mm). */
  readonly stitchPitchMm?: number | undefined;
  /** Optional material label for DFM-L04 CO2 laser check. */
  readonly materialLabel?: string | undefined;
}

export interface GussetCornerDartResult {
  readonly rawSeamBulkMm: number;
  readonly effectiveSkivedSeamBulkMm: number;
  readonly hasPiping: boolean;
  readonly minPipingSeamAllowanceMm: number;
  readonly pipingStripWidthMm: number;
  readonly pipingPinchFail: boolean;
  readonly radiusCollapse: boolean;
  readonly cornerExcessArcMm: number;
  readonly cornerHoopCompressionRatio: number;
  readonly dartDepthMm: number;
  readonly dartCountPerCorner: number;
  readonly dartMouthWidthMm: number;
  readonly dartAngularStepDeg: number;
  readonly turnInversionIndex: number;
  readonly turnStatus: TurnedCornerStatus;
  readonly requiredSkiveFractionForOk: number;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface GussetCornerDartPatternResult {
  readonly analysis: GussetCornerDartResult;
  /** [dartedBagPanel] or [dartedBagPanel, pipingBiasStrip] when hasPiping === true. */
  readonly patterns: readonly LeatherPattern2D[];
  readonly totalCuttingRuleMm: number;
}

export interface SeamTensionBalanceInput {
  readonly stitchMode: SeamStitchMode;
  /** Total compressed leather stack thickness T in mm (> 0). */
  readonly stackThicknessMm: number;
  /** Evaluated seam span length L_seam in mm (> 0, default 100). */
  readonly seamLengthMm?: number | undefined;
  /** Stitch pitch p in mm (> 0, e.g. 25.4/6 = 4.2333 mm for 6 SPI). */
  readonly pitchMm: number;
  /** Top (or left hand-needle) thread diameter d_top in mm (> 0). */
  readonly topThreadDiaMm: number;
  /** Bobbin (or right hand-needle) thread diameter d_bob in mm (> 0, default = d_top). */
  readonly bobbinThreadDiaMm?: number | undefined;
  /** Top thread straight breaking strength F_break,top in N (> 0). */
  readonly topBreakStrengthN: number;
  /** Bobbin thread straight breaking strength F_break,bob in N (> 0, default = topBreakStrengthN). */
  readonly bobbinBreakStrengthN?: number | undefined;
  /** Metric needle size Nm (e.g. 200 = US #25, blade dia = Nm/100 mm; default 200). */
  readonly needleNm?: number | undefined;
  /** Punched/needle slit length d_hole along seam in mm (> 0, default 1.4). */
  readonly holeLengthMm?: number | undefined;
  /** Applied upper thread (or left hand pull) tension F_top in N (> 0, default 10). */
  readonly topTensionN?: number | undefined;
  /** Applied bobbin (or right hand pull) tension F_bob in N (> 0, default 10). */
  readonly bobbinTensionN?: number | undefined;
  /** Hole-wall friction drag coefficient mu_drag in [0, 2.0] (default 0.35 veg-tan). */
  readonly holeDragCoeff?: number | undefined;
  /** Reference leather shear tear strength tau_leather in MPa (> 0, default 15.0 MPa). */
  readonly leatherShearStrengthMpa?: number | undefined;
}

export interface SeamTensionBalanceResult {
  readonly stitchMode: SeamStitchMode;
  readonly needleBladeDiameterMm: number;
  readonly needleClearanceRatio: number;
  readonly needleFitStatus: NeedleFitStatus;
  readonly holeFillFactor: number;
  readonly effectiveTopTensionN: number;
  readonly effectiveBobbinTensionN: number;
  /** Equilibrium knot depth z* in [0, 1] (0 = top grain, 0.50 = centered mid-plane, 1 = bottom flesh). */
  readonly knotDepthFraction: number;
  readonly knotDepthMm: number;
  readonly targetCenteringTopTensionN: number;
  readonly tensionBalanceStatus: SeamTensionBalanceStatus;
  readonly stitchCount: number;
  readonly perforationRatio: number;
  readonly threadSeamCapacityN: number;
  readonly leatherNetSeamCapacityN: number;
  readonly governingCapacityN: number;
  readonly governingFailureMode: SeamGoverningFailureMode;
  /** 1.0 for Hand Saddle Stitch (zero unravel) vs 0.0 for ISO 4915-301 Lockstitch. */
  readonly singleCutIntegrityRatio: number;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface LeatherFormingWorkbenchInput {
  readonly mode: LeatherFormingWorkbenchMode;
  readonly wetMold?: Partial<WetMoldBuckInput> | undefined;
  readonly cornerDart?: Partial<GussetCornerDartInput> | undefined;
  readonly seamBalance?: Partial<SeamTensionBalanceInput> | undefined;
}

export interface LeatherFormingWorkbenchResult {
  readonly mode: LeatherFormingWorkbenchMode;
  readonly title: string;
  readonly patterns: readonly LeatherPattern2D[];
  readonly wetMold: WetMoldToolingResult | null;
  readonly cornerDart: GussetCornerDartResult | null;
  readonly seamBalance: SeamTensionBalanceResult | null;
  readonly totalCuttingRuleMm: number;
  readonly co2LaserBlocked: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateGussetCornerDart(input: GussetCornerDartInput): GussetCornerDartResult;
export function buildDartedBagPanelAndPiping(input: GussetCornerDartInput): GussetCornerDartPatternResult;
export function evaluateSeamTensionBalance(input: SeamTensionBalanceInput): SeamTensionBalanceResult;
export function buildLeatherFormingWorkbench(input: LeatherFormingWorkbenchInput): LeatherFormingWorkbenchResult;
export function renderLeatherFormingMarkdown(result: LeatherFormingWorkbenchResult): string;
export function serializeLeatherFormingJson(result: LeatherFormingWorkbenchResult): string;
```

---

### 3.4 Worker Protocol, `StudioDrawer` Controls & `OR-14` / `OR-18` Integration Contracts (Phase 29B Track C)

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants!):**
   - Append `'forming-mold-seam'` to `LeatherStudioTemplateKind` (`L138-144`).
   - Add `LeatherFormingRequestParams` and `LeatherFormingReportSummary` immediately after `LeatherProductionReportSummary` (`L274`), plus strictly optional fields:
     - `readonly forming?: LeatherFormingRequestParams | undefined;` on `LeatherPatternRequestParams` (`L292`).
     - `readonly formingReport?: LeatherFormingReportSummary | undefined;` on `LeatherPatternResultPayload` (`L316`).
2. **`packages/app/src/ui/studio-drawer.ts` (`0` Runtime `@sjcad/leather` Imports, `0.0000%` Drift on `01`–`31`):**
   - Mount `[hidden]` `this.#formingControlsBox` (`data-testid="leather-forming-controls"`, class `'studio-specialty-box'`) right after `this.#productionControlsBox` (`L955`) with `8` compact controls (matching `8` new `OR-14` entries):
     - `leather-form-mode` (`<select>`: `wet-mold-tooling`, `turned-gusset-darts`, `seam-tension-balance` — loaded from `shop-catalogs-v1.json`)
     - `leather-form-needle-nm` (`<select>`: `140`, `160`, `180`, `200`, `230`, `250` — loaded from `shop-catalogs-v1.json`)
     - `leather-form-buck-depth-mm` (`<input>`, unit-synced `mm`/`µm`/`in` via `#syncFormingInputsForUnit`, default `16`)
     - `leather-form-draft-deg` (`<input>`, default `8`)
     - `leather-form-corner-radius-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `25`)
     - `leather-form-piping-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `2.5`)
     - `leather-form-skive-pct` (`<input>`, default `45`)
     - `leather-form-top-tension-n` (`<input>`, default `10.14`)
   - Output metrics banner `data-testid="leather-forming-metrics"` (with `data-mode`, `data-passed`, `data-cavity-status`, `data-stretch-pct`, `data-thinning-pct`, `data-turn-status`, `data-dart-count`, `data-knot-depth`, `data-tension-status`) and `<pre>` `data-testid="leather-forming-sheet-pre"`.
   - **Undo / Redo Model:** Identical to Wave 23/26 (`main.ts:2063-2085`) — every `Build Pattern` click records a serializable `LeatherPatternRequestParams` snapshot on the workbench studio history stack so Undo/Redo deterministically replays `BUILD_LEATHER_PATTERN` with `params.forming` verbatim!
3. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `750 -> 758` Entries / `33` Prefixes Unchanged):**
   All `8` keys verified **`0` collisions** against all `750` existing entries, strictly lexicographically sorted under `'Surfacing & Leather'`, `0` `M*` milestone jargon:
   - `leather-form-buck-depth-mm`, `leather-form-corner-radius-mm`, `leather-form-draft-deg`, `leather-form-mode`, `leather-form-needle-nm`, `leather-form-piping-mm`, `leather-form-skive-pct`, `leather-form-top-tension-n`.
   - Relax `packages/app/tests/w28-horology-case-rotor-bench.test.ts:180` from `toHaveLength(750)` to `toBeGreaterThanOrEqual(750)`, and assert exact `758` / `33` in new `packages/app/tests/w29-leather-forming-seam-studio.test.ts`.
4. **`OR-18` (`docs/manual/formula-registry.json`: `81 -> 83` `EQ-*`, `"platformVersion": "1.18.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-LEATH-016`** and **`EQ-LEATH-017`** mapped to `docs/manual/03-leathercraft-and-surface-unrolling.md` (with Test 4 calibration cross-link in `08-calibration-accuracy-audit-and-diagnostics.md`), updating `packages/app/tests/manual-science-audit.test.ts:407,410` (`"1.18.0"`, `83`, `27 -> 28` tests).

---

## 4. Governing Closed-Form Physics, Standards & Shop Machine Specifications

### 4.1 `EQ-LEATH-016` — Wet-Molding Tooling Clearance, Biaxial Corner Thinning & Blank Synthesis (`LG-4`)

1. **Positive/Negative Mold Cavity Clearance (`Trap L11`):**
   $$t_{\text{wet}} = t_0 (1 - c_{\text{wet}}), \qquad g_{\text{rec}} = t_{\text{wet}} + c_{\text{slide}}$$
   - `pinch-shear-fail`: $g_{\text{cand}} < 0.85 t_{\text{wet}}$; `tight-burnish-warn`: $0.85 t_{\text{wet}} \le g_{\text{cand}} < t_{\text{wet}}$; `ok`: $t_{\text{wet}} \le g_{\text{cand}} \le t_0 + 1.0\text{ mm}$; `loose-wrinkle-warn`: $g_{\text{cand}} > t_0 + 1.0\text{ mm}$.
2. **Drafted Buck Base & Female Hold-Down Cavity Geometry:**
   $$h_{\text{wall}} = H_b - R_e(1 - \sin\theta_d), \qquad \Delta_{\text{draft}} = h_{\text{wall}}\tan\theta_d$$
   $$L_{\text{base}} = L_b + 2\Delta_{\text{draft}}, \quad W_{\text{base}} = W_b + 2\Delta_{\text{draft}}, \quad R_{c,\text{base}} = R_c + \Delta_{\text{draft}}$$
   $$L_{\text{cav}} = L_{\text{base}} + 2g_{\text{cand}}, \quad W_{\text{cav}} = W_{\text{base}} + 2g_{\text{cand}}, \quad R_{c,\text{cav}} = R_{c,\text{base}} + g_{\text{cand}}$$
3. **Sidewall Draw Arc, Biaxial Corner Strain & Volume-Conserving Test 4 Wall Thinning (`Trap L12`):**
   $$s_{\text{wall}} = (R_e + R_f)\!\left(\frac{\pi}{2} - \theta_d\right) + \frac{h_{\text{wall}}}{\cos\theta_d}, \qquad x_{\text{proj}} = (R_e + R_f)\cos\theta_d + \Delta_{\text{draft}}$$
   $$\Delta s_{\text{draw}} = s_{\text{wall}} - x_{\text{proj}}, \qquad S_{\text{span}} = \tfrac{1}{2}\min(L_b, W_b) + s_{\text{wall}}$$
   $$\varepsilon_{\text{bend}} = \frac{(1 - k_{\text{wet}})t_{\text{wet}}}{R_e + k_{\text{wet}} t_{\text{wet}}}, \qquad \varepsilon_{\text{draw}} = (1 - \eta_{\text{slip}})\frac{\Delta s_{\text{draw}}}{S_{\text{span}}}, \qquad \varepsilon_1 = \varepsilon_{\text{bend}} + \varepsilon_{\text{draw}}$$
   $$\varepsilon_{2,\text{crest}} = \frac{(1 - k_{\text{wet}})t_{\text{wet}}}{R_c + k_{\text{wet}} t_{\text{wet}}} + 0.5\varepsilon_{\text{draw}}, \qquad t_{\min} = \frac{t_0}{(1 + \varepsilon_1)(1 + \varepsilon_{2,\text{crest}})}, \qquad \text{Thinning\%} = \frac{t_0 - t_{\min}}{t_0}\times 100$$
   $$\varepsilon_{\text{hoop}} = -\frac{\Delta s_{\text{draw}}}{R_c + s_{\text{wall}}}, \qquad \Delta C_{\text{corner}} = \frac{\pi}{2}\Delta s_{\text{draw}}, \qquad \alpha_{\text{relief}} = \frac{\pi}{2}\max(0, |\varepsilon_{\text{hoop}}| - 0.15)$$
4. **Dry-Shrinkage Blank Oversize, Cobra Class 4 Presser-Foot Guard & Press Platen Force (`Trap L13`):**
   $$c_{\text{stitch,min}} = \max(t_0 + 2.0,\; w_{\text{foot,half}} + 0.5)$$
   $$L_{\text{blank}} = \frac{L_b + 2s_{\text{wall}} + 2(c_{\text{stitch}} + m_{\text{trim}} + w_{\text{flange}})}{1 - s_{\text{dry}}}, \qquad W_{\text{blank}} = \frac{W_b + 2s_{\text{wall}} + 2(c_{\text{stitch}} + m_{\text{trim}} + w_{\text{flange}})}{1 - s_{\text{dry}}}$$
   $$A_{\text{proj}} = L_{\text{base}}W_{\text{base}} - (4 - \pi)R_{c,\text{base}}^2, \qquad F_{\text{kN}} = \frac{P_{\text{form}} A_{\text{proj}}}{1000}, \qquad F_{\text{tons}} = \frac{F_{\text{kN}}}{8.896443230521}$$

---

### 4.2 `EQ-LEATH-017` — Turned-Bag Corner Darts, Piping Mechanics & Seam Tension Balance (`LG-3`, `LG-1`/`LG-2`)

1. **Turned-Corner Seam Bulk, Piping Width & V-Dart Relief Schedule (`Trap L14`):**
   $$t_{\text{seam}} = 2(t_{\text{shell}} + t_{\text{liner}}) + \mathbf{1}_{d_{\text{pipe}}>0}\,(2t_{\text{wrap}} + d_{\text{pipe}}), \qquad m_{\min,\text{pipe}} = \frac{d_{\text{pipe}}}{2} + t_{\text{wrap}} + 3.0$$
   $$W_{\text{pipe}} = \pi(d_{\text{pipe}} + t_{\text{wrap}}) + 2m, \qquad \Delta L_{\text{excess}} = \begin{cases} 2\theta_c m & R_s \ge m \\ \theta_c(R_s + m) & R_s < m \end{cases}$$
   $$N_{\text{darts}} = \max\!\left(1, \left\lceil \frac{\Delta L_{\text{excess}}}{w_{\text{dart,max}}} \right\rceil\right), \qquad w_{\text{dart}} = \frac{\Delta L_{\text{excess}}}{N_{\text{darts}}}, \qquad h_{\text{dart}} = \max(0, m - c_{\text{dart\_stop}})$$
2. **Turn-Inversion Stiffness Index & Edge-Skiving Requirement (`Trap L15`):**
   $$t_{\text{seam,eff}} = t_{\text{seam}}(1 - \eta_{\text{skive}}), \qquad \Lambda_{\text{turn}} = \frac{t_{\text{seam,eff}}}{R_s}, \qquad \eta_{\text{skive,req}} = \max\!\left(0,\; 1 - \frac{\Lambda_{\text{ok,max}} R_s}{t_{\text{seam}}}\right)$$
   - `firm-vegtan`: $\Lambda_{\text{ok,max}} = 0.25$, $\Lambda_{\text{warn,max}} = 0.38$; `supple-chrome`: $\Lambda_{\text{ok,max}} = 0.40$, $\Lambda_{\text{warn,max}} = 0.55$.
3. **Cobra Class 4 `ISO 4915-301` Lockstitch vs Hand Saddle-Stitch Tension Balance & Capacity (`Trap L16`):**
   $$d_{\text{ndl}} = \frac{Nm}{100}, \qquad \rho_{\text{clr}} = \frac{d_{\text{ndl}}}{d_{\text{top}}}, \qquad \phi_{\text{fill}} = \frac{d_{\text{top}}^2 + d_{\text{bob}}^2}{d_{\text{ndl}}^2}$$
   $$T_{\text{top,eff}} = \frac{F_{\text{top}}}{1 + \mu_{\text{drag}}(d_{\text{top}}/d_{\text{ndl}})}, \qquad T_{\text{bob,eff}} = \frac{F_{\text{bob}}}{1 + \mu_{\text{drag}}(d_{\text{bob}}/d_{\text{ndl}})}$$
   $$z^* = \frac{T_{\text{bob,eff}}}{T_{\text{top,eff}} + T_{\text{bob,eff}}}, \qquad F_{\text{top,target}} = F_{\text{bob}}\,\frac{1 + \mu_{\text{drag}}(d_{\text{top}}/d_{\text{ndl}})}{1 + \mu_{\text{drag}}(d_{\text{bob}}/d_{\text{ndl}})}$$
   $$N_{\text{st}} = \max\!\left(1, \left\lfloor \frac{L_{\text{seam}}}{p} \right\rfloor\right), \qquad F_{\text{seam,thread}} = 2 N_{\text{st}}\eta_{\text{knot}}\min(F_{\text{break,top}}, F_{\text{break,bob}})$$
   $$F_{\text{seam,leather}} = L_{\text{seam}}\max\!\left(0, 1 - \frac{d_{\text{hole}}}{p}\right) T\,\tau_{\text{leather}}, \qquad F_{\text{gov}} = \min(F_{\text{seam,thread}}, F_{\text{seam,leather}})$$
   *(where $\eta_{\text{knot}} = 0.65$ for `machine-lockstitch-301` and `0.80` for `hand-saddle-stitch`; single-thread-cut residual integrity = `0.0` for lockstitch vs `1.0` for saddle stitch).*

---

## 5. Golden Verification Strategy & Worked IEEE-754 Double-Precision Fixtures (`Trap L11`–`Trap L16`)

Every numerical value below was computed directly in IEEE-754 double precision (Node.js) and must be matched to **`<= 1e-6`** (`mm`, `%`, `N`, `tons`) in Track B unit tests and independently cross-verified by `@hamilton` (`A25` / Brief `H25`):

### 5.1 Six Worked Verification Fixtures & Adversarial Traps (`Trap L11`–`Trap L16`)

| Fixture / Trap ID | Input Scenario | Verified IEEE-754 Expected Outputs (Tol `<= 1e-6`) | Required Verdict / Guard |
| :--- | :--- | :--- | :--- |
| **Baseline A (`EQ-LEATH-016` PASS)** | `LG-4` Holster Buck: `L_b=120, W_b=50, H_b=16, R_e=10, R_c=15, theta_d=8°, t_0=2.8 mm (7 oz), c_wet=0.15, c_slide=0.35, eta_slip=0.75, s_dry=0.02, c_stitch=5.0, m_trim=4.0, w_flange=20.0`, unmeasured Test 4 & pressure (`null`) | `t_wet = 2.380000 mm`, `g_rec = 2.730000 mm`, `L_base = 122.077680 mm`, `L_cav = 127.537680 mm`, `W_cav = 57.537680 mm`, `s_wall = 25.783350 mm`, `x_proj = 13.714271 mm`, `deltaDraw = 12.069078 mm`, `epsBend = 11.823683%`, `epsDraw = 5.941454%`, **`peakStretch = 17.765138%`**, **`t_min = 2.139761 mm`**, **`wallThinning = 23.579952%`**, `epsHoop = -29.593151%`, `reliefNotchAngle = 13.133836°`, `preMoldBlank = 234.251734 × 162.823162 mm`, `projArea = 6136.701896 mm²`, `requiredPressTons = null` | **`passed: true`**, `cavityFitStatus: 'ok'`, `stretchStatus: 'ok'`, `measuredWithinOwnerLimit: null`, `pressForceStatus: 'unmeasured_pressure_todo_owner'`, `3` valid patterns (`K-08 3×` SHA-256 identical) |
| **`Trap L11` (Mold Cavity Pinch & Loose Wrinkle)** | Same buck with **(a)** `candidateCavityGapMm = 1.80 mm` (`< 0.85 * 2.38 = 2.023 mm`), **(b)** `candidateCavityGapMm = 4.50 mm` (`> 2.8 + 1.0 = 3.80 mm`) | **(a)** `g_cand = 1.800000 mm`, `L_cav = 125.677680 mm`; **(b)** `g_cand = 4.500000 mm`, `L_cav = 131.077680 mm` | **(a)** **`cavityFitStatus: 'pinch-shear-fail'`**, **`passed: false`**; **(b)** **`cavityFitStatus: 'loose-wrinkle-warn'`** |
| **`Trap L12` (Sharp-Edge Deep-Draw Grain Crack)** | Deep tight buck: `L_b=120, W_b=50, H_b=32, R_e=3, R_c=6, theta_d=2°, t_0=3.6 mm (9 oz), eta_slip=0.40` | `t_wet = 3.060000 mm`, `s_wall = 39.259311 mm`, `x_proj = 7.612338 mm`, `epsBend = 38.450994%`, `epsDraw = 29.549311%`, **`peakStretch = 68.000305%`**, **`t_min = 1.557433 mm`**, **`wallThinning = 56.737977%`**, `epsHoop = -69.923674%`, `reliefNotchAngle = 49.431307°` | **`stretchStatus: 'grain-crack-fail'`**, **`passed: false`**, `requiresFlangeReliefNotches: true` (also test owner Test 4 override `measuredWetStretchLimitPct = 15.0` flipping Baseline A to `measuredWithinOwnerLimit: false`!) |
| **`Trap L13` (Cobra Class 4 Presser-Foot Wall Collision & Press Tonnage)** | Baseline A buck with `stitchClearanceMm = 3.0 mm` (`< max(4.8, 4.0) = 4.8 mm`) and explicit `formingPressureMpa = 0.50 MPa` | `minStitchClearanceMm = 4.800000 mm`, `finishedTrim = 136.077680 × 66.077680 mm`, `preMoldBlank = 230.170101 × 158.741530 mm`, **`requiredForceKn = 3.068351 kN`**, **`requiredPressTons = 0.344896 tons`** | **`presserFootCollision: true`**, **`passed: false`**, `pressForceStatus: 'fits_20t_and_40t'` |
| **Baseline B + `Trap L14` (Turned Piped Dopp Kit PASS vs Piping Pinch & Radius Collapse)** | **PASS (`LG-3`):** `R_s=25, m=8, t_shell=1.6, t_liner=0.8, d_pipe=2.5, t_wrap=0.8, eta_skive=0.45, firm-vegtan`; **FAIL (a):** `R_s=6, m=4.5, d_pipe=3.0, t_wrap=1.0, eta_skive=0`; **FAIL (b):** `R_s=5, m=6` | **PASS:** `t_seam = 8.900000 mm`, `t_seam_eff = 4.895000 mm`, `minPipingM = 5.050000 mm`, **`pipingStripW = 26.367256 mm`**, **`excessArc = 25.132741 mm`**, **`dartCount = 7`**, `dartMouth = 3.590392 mm`, `dartDepth = 6.500000 mm`, **`lambdaTurn = 0.195800`**; **FAIL (a):** `minPipingM = 5.500000 mm > 4.5 mm`, `pipingStripW = 21.566371 mm`; **FAIL (b):** `excessArc = 17.278760 mm` (`> R_s`) | **PASS:** `turnStatus: 'ok'`, `pipingPinchFail: false`, `2` patterns; **FAIL (a):** **`pipingPinchFail: true`**, `passed: false`; **FAIL (b):** **`turnStatus: 'corner-radius-collapse'`**, `radiusCollapse: true` |
| **`Trap L15` (Un-Skived Firm Veg-Tan Un-Turnable Corner vs Skive Recovery)** | Unpiped bag corner: `R_s=15, m=7, t_shell=2.8, t_liner=1.2, firm-vegtan`, **(a)** `eta_skive = 0` vs **(b)** `eta_skive = 0.55` | **(a)** `t_seam = 8.000000 mm`, **`lambdaTurn = 0.533333`** (`> 0.38`), `requiredSkiveForOk = 0.531250` (`53.125%`), `excessArc = 21.991149 mm`, `dartCount = 6`; **(b)** `t_seam_eff = 3.600000 mm`, **`lambdaTurn = 0.240000`** (`<= 0.25`) | **(a)** **`turnStatus: 'unturnable-crease-fail'`**, `passed: false`; **(b)** **`turnStatus: 'ok'`**, `passed: true` |
| **`Trap L16` (Cobra Class 4 Lockstitch Knot-Drift, Needle-Fray & Saddle-Stitch Comparison)** | **PASS (Cobra Class 4 `#277/#207`, `Nm 200`, `6 SPI = 4.233333 mm`, `T=6.4 mm`, `L=100 mm`, `F_bob=10 N`):** `F_top = 10.144828 N`; **FAIL (a) Top Tight:** `F_top=18 N, F_bob=6 N`; **FAIL (b) Small Needle + Loose Top:** `Nm 140, F_top=4 N, F_bob=12 N`; **Hand Saddle (`0.6 mm` Tiger, `3.85 mm`, `T=4.0 mm`, `F_break=145 N`)** | **PASS:** `rho_clr = 3.389831`, **`targetTopTensionN = 10.144828 N`**, **`knotDepthFraction = 0.500000`**, `stitchCount = 23`, `threadCap = 3976.700000 N`, `leatherCap = 6425.196850 N`; **FAIL (a):** **`knotDepthFraction = 0.252706`** (`< 0.35`, `1.617317 mm`); **FAIL (b):** **`rho_clr = 2.372881`** (`< 2.6`), **`knotDepthFraction = 0.753695`** (`> 0.65`); **Saddle:** `threadCap = 5800.000000 N`, **`leatherCap = 4129.870130 N`** (`governing: 'leather-perforation-governed'`, `singleCutIntegrityRatio = 1.0`) | **PASS:** `tensionBalanceStatus: 'balanced'`, `needleFitStatus: 'ok'`; **FAIL (a):** **`'knots-on-top'`**, `passed: false`; **FAIL (b):** **`'needle-too-small-fray-skip'`** + **`'knots-on-bottom'`**, `passed: false`; **Saddle:** `singleCutIntegrityRatio === 1.0` vs `0.0` lockstitch! |

### 5.2 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint, Vitest unit suites (`1,364 -> ~1,390+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `leather-forming-wet-mold` and `leather-forming-seam-balance`), `28/28` `manual:audit`, `P-18` Brotli check (against `@hamilton` `A25` binding cap), and `60/60` Playwright E2E (`w29-leather-forming-seam-studio.spec.ts` + `hover-help.spec.ts` auditing `758` entries).
- **Layer 2 (`npm run test:handson`):** New Script `32` (`32-w29-leather-forming-seam-studio.handson.ts`, `135 -> 139` steps, `4/4 PROVED_FAIL`, `0` hooks) exercising Wet-Mold Tooling (`3` patterns + SVG preview), Turned Gusset Corner-Darts (`7` darts + piping strip), Cobra Class 4 Tension Balance (`knots-on-top` FAIL -> balanced PASS flip), and clean reset to `'wallet'` verifying **`0.0000%` drift on all `31/31` historical golden dirs (`01`–`31`)**!
- **Layer 3 (CI):** Live 2-vCPU `114/114` `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 38.0 min` cap) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Risks, Honest Unknowns & Proposed `ADR 041` Outline

### 6.1 Risks, Mitigations & Explicit `Unverified — needs spike` Items

1. **`P-18` Net App JS Delta (`Unverified — needs spike`):** Projected **`~+3.0–4.6 KB` gross Br11 JS** across `cad.worker` + `index` (starting from `486,334 B`, `2,166 B` below `488,500 B` Stretch / `3,666 B` below `490,000 B` Target). *Mitigation:* All `R32` contracts are 100% Stage-0A-agnostic; offload all new `<select>` lists to `shop-catalogs-v1.json` (`+0 B` prod JS), and execute `@hamilton` `A25`'s binding Stage 0A verdict (`MANDATORY` vs `SKIP`) before Phase 29B Track C.
2. **StrykerJS Wall Time on 2-vCPU CI (`Unverified — needs spike`):** Both new modules are capped strictly at **`<= 520 LOC`** with zero OCCT imports and auto-discovered pure-TS unit tests (`vitest.stryker.config.ts:12`), projecting **`~7–12 min`** each on 2-vCPU CI (comparing directly to Wave 28's `440 LOC -> 8.60 min` and `542 LOC -> 11.43 min`, far below the `38.0 min` cap).
3. **Wet-Molding & Drying Shrinkage Physical Calibration (`TODO-OWNER`):** Reference defaults (`c_wet = 0.15`, `s_dry = 0.02`, `18%` warn / `25%` crack) vary across Horween, Wickett & Craig, Tasman, and WYNY tannages. *Mitigation:* Strict Zero-Fabrication tagging (`sourceTag: 'reference-default'`, `measuredWithinOwnerLimit: null`, `pressForceStatus: 'unmeasured_pressure_todo_owner'`) with drop-in `MEASUREMENT-KIT.md` Test 4 overrides (`sourceTag: 'owner-measured'`).
4. **License & Security Hygiene:** **100% Clean** — zero GPLv3 specimens, zero licensed NIHS/ISO/DIN tables, zero external network dependencies, zero DOM/Three.js/storage imports in `packages/leather/**`.

### 6.2 Proposed `ADR 041` Outline (For `@adams`)

- **Title:** `ADR 041 — Wave 29 (v1.18.0) Architecture: Option A (@sjcad/leather) Wet-Molding Tooling Compensation (EQ-LEATH-016), Gusset Corner-Dart Relief & Lockstitch/Saddle-Stitch Tension Balance (EQ-LEATH-017), @sjcad/horology Q-01 Floor Ratchet, 112 -> 114 Shards, 52 -> 52 Worker RPCs & Zero-Drift StudioDrawer Integration`
- **§1 Context & Vertical Rotation:** Locks `W26 Leather -> W27 Machinery -> W28 Horology -> W29 Leathercraft (Owner Rank #1)` advancing `LG-3` & `LG-4` while lifting `@sjcad/leather` off the fleet's lowest `Q-01` score (`46.77%`).
- **§2 Binding `A25` / `H25` Metrology & Stage 0A/0B Verdicts:** Locks Hamilton's Stage 0A decision, `NO STAGE 0B` (`+0 B` frozen `5.18.6-sjcad.3`), `P-18` cap ladder, `P-01 <= 380 ms`, `P-11` native Wayland vs XWayland policy, `Q-01` `@sjcad/horology` floor (`59% -> <A25>`), and `Q-04` `10`-group verdict.
- **§3 Phased Execution & Disjoint Ownership (`Track A ∩ Track B = ∅`):**
  - `[Conditional per A25]` Stage 0A (`P-18` reclamation),
  - Phase 29A Track A (`Q-01` floor ratchet + `Q-04` verdict),
  - Phase 29A Track B (unbarreled `packages/leather/src/forming/{wet-molding-tooling,gusset-darts-and-seam-balance,index}.ts` + pure-TS tests, `+0 B` App JS, `0` `vitest.stryker.config.ts` edits),
  - Phase 29B Track C (`packages/leather/src/index.ts`, `112 -> 114` `Q-01` shards, `52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport` edits, `[hidden]` `leather-forming-controls`, `OR-14` `750 -> 758` / `33`, `OR-18` `81 -> 83` `"1.18.0"`, E2E `59 -> 60`, Layer 2 Script `32` `135 -> 139`, `31/31` historical goldens untouched),
  - Wave 29 Stage Close (`1.17.0 -> 1.18.0` uniform bump & Dual `@jay` + `@hamilton` Certification).
- **§4 Deferred Wave 30 Queue:** Option C (`@sjcad/cam`: High-Speed Trochoidal Slot Milling, RCTF, Corner Engagement Guard, Endmill Deflection & Chatter SLD — `EQ-CAM-014`/`EQ-CAM-015`, `Trap C1`–`Trap C6`) paired with Wave 30 `@sjcad/leather` `45% -> 47%` `Q-01` floor ratchet.
