# R33 — Wave 30 (`v1.19.0`) Research Specification: Option C (`@sjcad/cam`) — High-Speed Trochoidal / Adaptive Slot Milling, Radial Chip-Thinning Factor (`RCTF`) & Internal Corner Engagement Guard (`EQ-CAM-014`), Stepped-Shank Cantilever Endmill Deflection & Altintas-Budak Analytical Regenerative Chatter Stability Lobe Diagram (`SLD`) (`EQ-CAM-015`, `Trap C1`–`Trap C6`), `@sjcad/leather` `Q-01` Upward Floor Ratchet Candidate (`45% -> 47%`), `114 -> 116`-Shard Pure-TS Fleet (`127 -> 129` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `CamPanel` UI (`32/32` Historical Goldens Untouched), `OR-14` (`758 -> 767` / `33`), and `OR-18` Manual Sync (`83 -> 85` `EQ-*`, `"1.19.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-14`
- **Target Release:** **Wave 30 (`v1.19.0`)** — branched cleanly off `origin/main` `d857948` (annotated tag **`v1.18.0`**, integrated code `70b85e8` + uniform `1.17.0 -> 1.18.0` version bump `d5cbcf3` + Wave 29 Stage Close)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `machining` precision profile `1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery & Tier-2 Native CNC CAM — advancing **`MG-2`**, **`MG-3`**, & shop HSM workflows across IN-USE **Bridgeport Series I Knee Mill w/ 2/3-axis DRO [`OR-04`, zero G-code]** and incoming **`TODO-OWNER`** **Haas Mini Mill [NGC]** / **Tormach 1100MX [PathPilot LinuxCNC]** CNC mill classes; `OR-04`, `OR-08`, `OR-14`, `OR-15`, `OR-18`)*, [`ADR 008`](../decisions/008-manufacturing-and-cam.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 018`](../decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 036`](../decisions/036-wave-24-v1-13-architecture.md) *(Wave 24 Option C `@sjcad/cam` Multi-Setup Workholding & Probing `[hidden]` `CamPanel` mount precedent)*, [`ADR 041`](../decisions/041-wave-29-v1-18-architecture.md) *(Wave 29 `v1.18.0` baseline & explicit §5 queue of Option C for Wave 30)*, [`R32`](R32-wave-29-v1-18-scope.md), and [`2026-12-14-70b85e8-summary.json`](../benchmarks/mutation/2026-12-14-70b85e8-summary.json) *(live 2-vCPU CI `114/114` `Q-01` benchmark, run `49312649510`)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 30 `P-18` / `P-01` / `P-11` headroom & metrology audit, binary **Stage 0A (`MANDATORY` vs `SKIP`)** and **Stage 0B (`NO STAGE 0B REQUIRED` — `+0 B` frozen WASM `occt-wasm@5.18.6-sjcad.3`)** verdicts, binding 6-package `Q-01` ratchet lock (`@sjcad/leather 45% -> 47%` candidate + live `114`-shard `shardStats` headroom audit), `Q-04` `10`-group hold vs split verdict, independent IEEE-754 double-precision cross-verification of every `EQ-CAM-014` / `EQ-CAM-015` formula & `Trap C1`–`Trap C6`, and **Binding Brief `H26`** (`docs/analysis/A26-wave-30-p18-headroom-and-v1-19-metrology.md`). All TypeScript interfaces, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select/preset offloads below are **100% Stage-0A-agnostic**.
- **Status:** **READY FOR `@hamilton` (`A26` / Brief `H26`) AND `@adams` (`ADR 042` + Wave 30 Manifest & Track Briefs)**

---

## 1. Executive Recommendation & Verified `v1.18.0` Ground-Truth Audit

### 1.1 Verified `v1.18.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w30-plan`)

Every baseline count, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/tmp/sjcad-w30-plan` files (`HEAD = d857948`, branch `docs/plan-wave-30`, annotated tag `v1.18.0`, integrated code `70b85e8`, uniform version bump `d5cbcf3`):

| Dimension | Verified `v1.18.0` (`d857948` / `70b85e8` / `d5cbcf3`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.17.0` (`053eab2`) | `docs/handoffs/CURRENT-STATE.md:5,17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`486,627 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`0 B` diff vs C `libbrotlienc.so.1`, **`13,373 B` reserve** vs `500,000 B`, `-1,873 B` below Stretch, `-3,373 B` below Target across strictly `3` `.js` assets: `cad.worker-xf2AtEGV.js 334,183 B`, `index-B_ucXkJg.js 129,571 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,195,827 B <= 1,260,000 B`** (`113` top-level keys, `89` `W15_STATIC_TABLE_SPECS`, `0` rogue keys, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS` / `36` AST decls); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,717 B`; **`P-01 = 366.445 ms <= 380 ms` Target** (`p95 367.635 ms`) | `docs/handoffs/CURRENT-STATE.md:12,17`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts:1230,1816,1935,2007`, live `stat` on `shop-catalogs-v1.json` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 461.427 ms <= 475.0 ms`; `P-09 = 2,788.74 fps`; `P-10 = 97.60 fps`; **`P-11 = 0.960 ms <= 1.00 ms` Watch** on default XWayland bench (paired native Wayland `auto = 0.350 ms <= 0.60 ms` Target vs paired XWayland `smallest = 0.870 ms <= 1.00 ms` Watch -> `+0.520 ms` pure XWayland compositor floor); `P-12 = 0.125 GB`; `P-13 = 0`; `P-17 = 0`; `S-05 = 3.335 ms`, `S-06 = 7.097 ms` | `docs/handoffs/CURRENT-STATE.md:17` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,385 / 1,385`** Vitest (`229` files: `kernel 64/415`, `interchange 37/162`, `leather 30/178`, `horology 22/96`, `assembly 11/56`, **`cam 18/108`**, `app 47/370`); Combined Headless **`90.98%`** lines / `82.08%` branches / `96.16%` funcs (`@sjcad/cam 94.88%`, `@sjcad/leather 92.76%`); `@sjcad/app` Tier-A **`94.88%`** / `86.24%` / `88.57%` | `docs/handoffs/CURRENT-STATE.md:9,14` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`60 / 60`** Playwright E2E tests (`38` spec files, `4.0m`); **`139 / 139`** Layer 2 hands-on steps across **`32 / 32`** scripts (`01`–`32`, Script `32` `4/4 PROVED_FAIL`, `maxDiff = 0.1596% <= 0.50%`, `0.0000% (0 px)` on `28-01`..`32-04`, `31/31` historical golden dirs untouched in Wave 29) | `docs/handoffs/CURRENT-STATE.md:10-11`, live audit of `packages/app/e2e/` (`38` files) & `packages/app/handson/scripts/` (`32` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`624`** files / **`10`** disjoint groups (`scripts/run-lint.mjs:13,50-51,137`, desktop cap `<= 10` / CI `=== 4`) in **`10.04 s`** bench (`10,040 ms`) / **`10.10 s`** warm / **`10.11 s`** cold (`< 10.60 s` watch / `< 10.80 s` target, Max RSS `1.296–1.297 GiB`); `domain-cam` (`packages/cam`) currently holds **`51` lintable `.ts` files** (`31` `src` + `18` `tests` + `2` root configs) | `scripts/run-lint.mjs:50-51,137`, `docs/handoffs/CURRENT-STATE.md:13`, live walk of `packages/cam/**` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49312649510`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49312649510) @ `70b85e8`: **`114 / 114`** PASS attempt 1, **`127`** pure modules (`110` Ph. 2A + `17` Ph. 1), **`19`** split files, **`104,367`** mutants, **`0`** `RuntimeError`s, **`114/114` live non-zero `shardStats`**, **fleet max `27.00 min <= 38.0 min`** (`cam-backplot-b 1,620 s`; `interchange-2d-drawing-layout 1,556 s` `25.93 min`; `kernel-params 1,545 s` `25.75 min`; `leather-stitching-engines 1,525 s` `25.42 min`), combined **`54.15%`** (`+0.50 pp`), floors **`60 / 50 / 45 / 65 / 64 / 47`**: `kernel 60.62%`, `interchange 51.66%`, **`leather 49.39%` (`+2.62 pp`!, `killed`-only `47.7876%`, `TO = 282`, `M/TO = 1.49×` @ `47%` unlocking W30 `45% -> 47%` ratchet!)**, `horology 67.60%`, `assembly 67.19%`, **`cam 48.89%` (`23` shards, `8,318` killed, `165` TO, `6,058` survived, `2,810` noCov — NOW THE LOWEST of all 6 packages!)** | `docs/benchmarks/mutation/2026-12-14-70b85e8-summary.json`, `packages/cam/stryker.config.json:18-45`, `packages/leather/stryker.config.json:59`, `scripts/run-mutation-summary.mjs:150-175`, `.github/workflows/mutation.yml:1,12,596,731`, `packages/kernel/tests/w11-group-q-tools.test.ts:542-545,633,759-779,974,1586,1818-1883` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1627-1918`), incl. `GENERATE_CAM_TOOLPATH` (`L1849`) -> `CAM_TOOLPATH_GENERATED` (`L2153`) and `POST_PROCESS_CAM_PROGRAM` (`L1859`) -> `CAM_POST_PROCESSED` (`L2165`); **`758`** `OR-14` entries / **`33`** prefixes in `packages/app/public/knowledge/hover-help-v1.json` (`49` `cam-*` entries, `0` `cam-hs-*`); **`83`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`13` CAM: **`EQ-CAM-001`..`EQ-CAM-013`** in **`docs/manual/07-cam-toolpaths-simulation-and-posts.md`** [`228 L`, `## 1`–`## 13`], `"platformVersion": "1.18.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`28 / 28`** `manual:audit` (`dist/manual.html = 516,797 B`) | `packages/app/src/worker/protocol.ts:1361-1535,1627-2171`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/07-cam-toolpaths-simulation-and-posts.md`, `packages/app/tests/manual-science-audit.test.ts:423,426`, `packages/app/tests/w29-leather-forming-seam-studio.test.ts:59,142-143` |
| **Empirical `@sjcad/cam` Zero-Duplication & Stryker Config Audit** | Direct walk of all **`31` `.ts` files (`327` unique exported symbols; `18` test files)** in `packages/cam/src/**` confirmed: (1) `toolpaths/milling-25d.ts` (`2,261 L`) implements 2D contour/pocket/bitmap adaptive peeling (`generate2DAdaptiveToolpath`) with **`0` RCTF chip-thinning compensation**, **`0` analytical internal concave corner engagement (`theta_corner`) or kinematic arc-feed throttling**, **`0` parametric trochoidal slot loop synthesizer / 1:1 SVG preview**, **`0` Kienzle cutting force / stepped-shank cantilever endmill deflection**, and **`0` Altintas-Budak analytical chatter SLD**; (2) `turning/**` (`9` files) handles lathe/mill-turn only; (3) `workholding/**` (`3` files) handles SE(3) setups & probing (`EQ-CAM-012`/`013`) only; (4) **CRITICAL CONFIG CATCH:** `packages/cam/vitest.stryker.config.ts:11-24` uses an **EXPLICIT** `include: [...]` array (`12` test paths), NOT a glob! Therefore `tests/highspeed/trochoidal-slot-rctf.test.ts` and `tests/highspeed/deflection-and-chatter-sld.test.ts` **MUST** be appended to `packages/cam/vitest.stryker.config.ts` (cleanly owned by Phase 30A Track B since Track A edits `packages/leather/stryker.config.json`, preserving strict `Track A ∩ Track B = ∅`!). | Live walk of `packages/cam/src/**` (`31` files / `327` exports), regex scan of `milling-25d.ts`, `packages/cam/vitest.stryker.config.ts:11-24` |

---

### 1.2 Executive Recommendation (One Clear Wave 30 Architecture)

**Adopt Option C (`@sjcad/cam` — Owner Vertical Rank #2, explicitly queued by `ADR 041` §5): High-Speed Trochoidal / Adaptive Slot Milling, Radial Chip-Thinning Factor (`RCTF`) & Internal Corner Engagement Guard (`EQ-CAM-014`) + Stepped-Shank Cantilever Endmill Deflection & Altintas-Budak Analytical Regenerative Chatter Stability Lobe Diagram (`SLD`) (`EQ-CAM-015`, `Trap C1`–`Trap C6`)** as Wave 30's sole flagship vertical, continuing exact 3-vertical rotation (**`W27 Machinery -> W28 Horology -> W29 Leathercraft -> W30 Industrial Machinery / CAM`**) while directly lifting **`@sjcad/cam`** — now the **lowest `Q-01` mutation score of all `6` packages (`48.89%`, `0.50 pp` below `@sjcad/leather 49.39%`)** — and locking Wave 29's `@sjcad/leather` lift into an upward **`45% -> 47%`** `Q-01` floor ratchet:

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B` -> `NO STAGE 0B`), Zero-Duplication Pure-TS Isolation & `+0 B` App JS in Track B:**
   Create two cohesive, 100% pure IEEE-754 TypeScript modules inside a new unbarreled subfolder **`packages/cam/src/highspeed/`** (plus `packages/cam/src/highspeed/index.ts`; `packages/cam/src/index.ts` stays untouched during Phase 30A Track B -> strictly **`+0 B` App JS!**), with **`0` OCCT imports**, **`0` DOM/Three.js/storage imports (`ADR 012`)**, and **`0` `TS2308` export collisions** verified mechanically across all **`49` proposed symbols (`24` + `25`) vs all `327` existing exports (`376` total)**:
   - **Engine 1 — `packages/cam/src/highspeed/trochoidal-slot-rctf.ts`** (`EQ-CAM-014`, `Q-01` shard `cam-highspeed-trochoidal`, `<= 520 LOC`):
     - **Exact Radial Engagement & Radial Chip-Thinning Factor (`Trap C1`):** Computes $\theta_e = \arccos(1 - 2 a_e / D)$, exact $\text{RCTF}_{\text{exact}} = \frac{1}{2\sqrt{(a_e/D)(1 - a_e/D)}}$ for $a_e < D/2$ and exact continuous boundary `1.0` for $a_e \ge D/2$, servo-safe clamp `rctfApplied = min(rctfExact, maxRctfFactor)` (default `3.5`), programmed feed $f_{z,\text{prog}}$, machine-envelope-capped linear feed $v_f$, actual peak chip thickness $h_{\max,\text{actual}}$, and exact Sandvik/Altintas integral average chip thickness $h_m = f_{z,\text{actual}} \frac{2 a_e}{D \theta_e}$. Catches uncompensated micro-chip work-hardening (`rubbing-work-hardening-fail` when $h_{\max,\text{actual}} < h_{\min}$, e.g. `< 0.015 mm` in 316L stainless) and micro-stepover servo-guard clamping (`rctf-or-feed-clamped-warn`).
     - **Internal Concave Corner Engagement Guard (`Trap C2`):** Exact Law-of-Cosines arc-in-corner engagement $\theta_{\text{corner}} = \arccos\!\left(\frac{(R_c - a_e)^2 - (R_c - R_t)^2 - R_t^2}{2 R_t (R_c - R_t)}\right)$ for internal fillet radius $R_c > R_t = D/2$ (exact straight-wall limit $\lim_{R_c \to \infty} \theta_{\text{corner}} = \theta_e$), kinematic outer-periphery arc scaling $k_{\text{arc}} = (R_c - R_t)/R_c$, throttled safe corner centerline feed $v_{f,\text{corner}} = v_f \cdot k_{\text{arc}} \cdot \min(1, \theta_e / \theta_{\text{corner}})$, peel-required advisory (`corner-peel-required-warn` when $\theta_{\text{corner}} > \theta_{\max}$), and corner-choke hard fail (`corner-choke-fail` when $R_c \le 1.05 R_t$).
     - **Trochoidal Slot Loop Synthesizer, 1:1 SVG, Viewport Overlay & Zero-G-Code Bridgeport DRO Guard (`Trap C6`):** Computes loop radius $R_{\text{loop}} = (W_{\text{slot}} - D)/2$, outer-edge-compensated loop centerline feed $v_{f,\text{loop}} = v_f \cdot \frac{R_{\text{loop}}}{R_{\text{loop}} + R_t}$, helical entry ramp, $N_{\text{loops}}$ climb-milling semicircular arcs + chip-clearing Z-lift return moves, instantaneous MRR $Q_{\text{inst}} = a_p a_e v_f / 1000\text{ cm}^3/\text{min}$ and full-cycle average MRR $Q_{\text{avg}} < Q_{\text{inst}}$, deterministic 1:1 `mm` SVG toolpath preview, 3D `rapidSegments`/`cutSegments` for zero-draw-call `CamToolpathOverlayPayload`, deterministic Haas NGC (`G187 P1`) / Tormach PathPilot (`G64 P0.05`) NC snippet, **strict Bridgeport Series I DRO-only Markdown sheet (`0` forbidden G/M-code tokens verified mechanically via `@sjcad/interchange`'s `findForbiddenCncCodeTokens()`)**, and `K-08 3×` deterministic LF-only Markdown/JSON reports.
   - **Engine 2 — `packages/cam/src/highspeed/deflection-and-chatter-sld.ts`** (`EQ-CAM-015`, `Q-01` shard `cam-highspeed-chatter-sld`, `<= 520 LOC`):
     - **Kienzle Cutting Force, Spindle Power/Torque & Stepped-Shank Cantilever Endmill Deflection (`Trap C3`, `Trap C5`):** Computes exact Kienzle specific cutting pressure $k_c = k_{c1.1} h_m^{-m_c}$, mean tangential force $F_{t,\text{mean}}$ & exact energy-conserving cutting power $P_{\text{cut}} = k_c Q_{\text{inst}} / 60{,}000\text{ kW}$ and spindle torque $T_{\text{spindle}} = F_{t,\text{mean}} (D/2)/1000\text{ N}\cdot\text{m}$ against machine `[spindlePowerKw, maxTorqueNm]`, peak lateral force $F_{\text{lat}} = F_{t,\text{peak}}\sqrt{1 + K_r^2}$, exact two-step Euler-Bernoulli moment-area integration across solid shank $(0, L_s, I_s)$ and fluted core $(L_s, L, I_f)$ with $d_{\text{eff}} = \kappa_{\text{core}}(z) D$ giving tip deflection $\delta_{\text{tip}}$, axial wall taper $\delta_{\text{taper}} = \delta_{\text{tip}} - \delta(L - a_p)$, collet-face & flute-shoulder bending stresses $(\sigma_{\text{shank}}, \sigma_{\text{flute}})$, and fracture safety factor $SF_{\text{bend}} = \sigma_{\text{allow}} / \sigma_{\max}$ across `'carbide'` (`600 GPa`) and `'hss'` (`210 GPa`).
     - **Altintas-Budak (1995) Analytical Zero-Order Approximation (`ZOA`) Regenerative Chatter Stability Lobe Diagram (`Trap C4`, `Trap C5`, `Trap C6`):** Computes exact oriented directional dynamic milling matrix $\mathbf{A}_0(\phi_{\text{st}}, \phi_{\text{ex}}, K_r)$ (climb & conventional), symmetric orthogonal tool-tip FRF $G(i\omega_c) = \text{Re}[G] + i\,\text{Im}[G]$, complex characteristic eigenvalues $\Lambda = \Lambda_R + i\Lambda_I$ (proven residual $|\det(\mathbf{I} + \Lambda \mathbf{A}_0 \mathbf{G})| \le 5.01 \times 10^{-14}$ across `5%–100%` immersion!), unconditional chatter-free depth $b_{\lim,\min}$, lower-envelope lobe curve $b_{\lim}(N)$ across $k = 0 \dots k_{\max}$, chatter margin $b_{\lim}(N_{\text{op}}) / a_p$, optimal spindle sweet-spot RPM inside machine `[minSpindleRpm, maxSpindleRpm]`, tooth-passing frequency $f_t = N z / 60$ & forced-harmonic resonance guard ($\pm 5\%$ of $f_n / m$, $m \in \{1..4\}$), **explicit `sourceTag: 'reference-default'` non-certification FRF disclaimer (`TODO-OWNER` tap test)** with drop-in `customFrf` `'owner-calibrated'` override, unified `buildHighSpeedCamWorkbench()` dispatcher, and `K-08 3×` deterministic Markdown/JSON handoffs.

2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0` Extra WebGL Draw Calls & `0.0000%` Drift on ALL `32/32` Historical Goldens (`01`–`32`):**
   - Extend `CamUiStrategyId` (`protocol.ts:1361-1368`) with `'highspeed-trochoidal-sld'`, add strictly optional `highSpeed?: CamHighSpeedGenerateParams` (`L1439`) & `highSpeedMeta?: CamHighSpeedSummaryMeta` (`L1482`) on existing `GENERATE_CAM_TOOLPATH` (`L1849`) -> `CAM_TOOLPATH_GENERATED` (`L2153`), and optional `highSpeedPost?: CamHighSpeedPostParams` (`L1516`) & `highSpeedPostReport?: CamHighSpeedPostReport` (`L1533`) on existing `POST_PROCESS_CAM_PROGRAM` (`L1859`) -> `CAM_POST_PROCESSED` (`L2165`).
   - Because `main.ts:2715-2764` and `cad-client.ts:683-695` pass `CamGenerateRequestParams` / `CamPostRequestParams` and store `CamGenerateResultPayload` / `CamPostResultPayload` opaquely — and already feed `res.overlay` directly into `viewport?.setCamToolpathOverlay(res.overlay, true)` — **`main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css` require `0` lines edited** and emit **`0` extra WebGL draw calls**!
   - Mount `[hidden]` `this.#hsControlsEl` (`data-testid="cam-highspeed-controls"`, class `'mach-d02-body'`) directly after `this.#whControlsEl` (`cam-panel.ts:527`), revealed ONLY when `cam-strategy-select === 'highspeed-trochoidal-sld'`, preserving `const isWh = this.#stratSel.value === 'workholding-and-probing';` verbatim (`cam-panel.ts:518`, guarded by `w24-workholding-and-probing.test.ts:110`!) and proving **`0.0000%` pixel drift across ALL `32/32` historical golden dirs (`01`–`32`)**!

3. **Maximum Strategic `Q-01` Fleet Yield (`@sjcad/cam 48.89% -> ~51.0–51.8%`, `114 -> 116` Shards) + `@sjcad/leather` `45% -> 47%` Upward Ratchet:**
   - Following Wave 29's `+2.62 pp` Leather surge (`49.39%`), **`@sjcad/cam` (`48.89%`, `47%` floor, `23` shards) is now the LOWEST `Q-01` score of all `6` packages**. Adding `2` crisp, compact (`<= 520 LOC`), high-kill-rate pure-TS shards (`cam-highspeed-trochoidal`, `cam-highspeed-chatter-sld`, targeting `>= 92%` V8 line cov & `>= 80%` local Stryker; projected `~8–14 min` each on 2-vCPU CI, well under `25 min` budget & `38.0 min` cap) directly lifts `@sjcad/cam` above `50%`!
   - In parallel Phase 30A Track A (binding floor math locked by `@hamilton` `A26`): ratchet **`@sjcad/leather` `45% -> 47%` (`+2 pp`)** grounded in live `49312649510` data (`49.39%` actual, `killed`-only `47.7876%`, `M/TO = 1.49×` @ `47%`), verify live `114`-shard `shardStats` headroom (fleet max `cam-backplot-b = 27.00 min <= 33.0 min` watch -> `0` urgent splits), and lock `Q-04` `10`-group hold (`624 -> ~632` linted files, `domain-cam 51 -> 56`).

---

## 2. Candidate Evaluation Matrix & Zero-Drift Architecture Proof

### 2.1 Wave 30 (`v1.19.0`) Multi-Vertical Candidate Evaluation Matrix

| Evaluation Criterion | **Option C (`@sjcad/cam`, Owner Rank #2): High-Speed Trochoidal / Adaptive Slot Milling, RCTF, Corner Engagement Guard, Stepped-Shank Deflection & Altintas-Budak Chatter SLD** *(RECOMMENDED — Queued by `ADR 041` §5)* | **Option B (`@sjcad/assembly`, Owner Rank #2): Helical Compression/Torsion Spring & Belleville Disc-Spring Fatigue / Buckling Bench** | **Option D (`@sjcad/horology`, Owner Rank #3): Chronograph Column-Wheel / Lateral-Clutch Actuation & Calendar Jumper-Spring Kinematics** |
| :--- | :--- | :--- | :--- |
| **Owner Vertical Priority & Cadence (`OWNER-INPUTS.md` §1, `ADR 041` §5)** | **#2 (`OWNER` Rank 2 — Industrial Machinery & Tier-2 CAM)** — explicitly queued by `ADR 041` §5! Restores exact 3-vertical cadence (`W27 Machinery -> W28 Horology -> W29 Leather -> W30 CAM/Machinery`). | #2 (`OWNER` Rank 2 — Machinery); clean candidate for **Wave 31 (`v1.20.0`)**! | #3 (`OWNER` Rank 3 — Horology); Horology shipped only 2 waves ago (`W28`). |
| **Shop Equipment & Golden Project Value (`OWNER-INPUTS.md` §2, §5)** | **HIGHEST FOR CNC & KNEE-MILL SHOP:** Directly protects incoming Haas Mini Mill / Tormach 1100MX cutters from chip-thinning work-hardening (`316L`), corner shock, long-stickout wall taper, and regenerative chatter, while enforcing `OR-04` **zero-G-code DRO sheet** on IN-USE **Bridgeport Series I**! Advances `MG-2` & `MG-3` production machining. | High value for `MG-2` clamping / suspension mechanisms, no direct CNC shop protection. | Targets deferred `HG-3` chronograph/calendar complications. |
| **Empirical Zero-Duplication & `TS2308` Audit** | **100% Verified Zero Duplication:** Audited all `31` files (`327` exports) in `packages/cam/src/**`: `milling-25d.ts` has `0` RCTF, `0` analytical `theta_corner` feed throttling, `0` stepped-shank Euler-Bernoulli deflection, and `0` Altintas-Budak SLD; **`0` `TS2308` collisions (`49` new vs `327` existing)**. | Verified gap in `@sjcad/assembly`. | Verified gap in `@sjcad/horology`. |
| **`Q-01` Fleet Strategic Yield (`49312649510`)** | **HIGHEST POSSIBLE IN REPO:** **`@sjcad/cam` (`48.89%`, `47%` floor, `23` shards) is NOW the LOWEST of all `6` packages!** Adding `2` crisp `<= 520 LOC` high-kill shards (`23 -> 25`, `114 -> 116` total) lifts `@sjcad/cam` to `~51.0–51.8%` while unlocking a Wave 31 CAM floor ratchet (`47% -> 49%`)! | Lowest yield — `@sjcad/assembly` is already `67.19%` (`#2` highest in repo). | Lowest yield — `@sjcad/horology` is already `67.60%` (`#1` highest in repo). |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, **`0` extra WebGL draw calls** (reuses existing `CamToolpathOverlayPayload` line segments!), **`0.0000%` drift on `32/32` historical goldens**! | Clean `[hidden]` mount in `MachineryPanel`, no 3D toolpath overlay. | Clean `[hidden]` mount in `HorologyPanel`. |
| **Projected `P-18` Br11 JS *(Unverified — needs spike)*** | **MODERATE (`~+3.5–5.5 KB` gross Br11 JS, `+0 B` WASM)** — `3` new `<select>` option lists offloaded to `shop-catalogs-v1.json` (`+0 B` prod JS); `@hamilton` `A26` rules on mandatory Stage 0A headroom reclamation (`v1.18.0 = 486,627 B`, `-1,873 B` below `488,500 B` Stretch). | Moderate (`~+3.2–4.8 KB` gross Br11 JS). | Moderate (`~+3.0–4.6 KB` gross Br11 JS). |
| **License & IP Hygiene** | **100% Clean** — textbook Altintas-Budak (1995) ZOA, Kienzle (1952), Sandvik Coromant RCTF, and Euler-Bernoulli stepped beam; zero proprietary VoluMill/iMachining/HSMWorks algorithms; zero licensed ISO/NIHS tables. | Clean (avoid DIN 2089/2093 licensed tables). | Clean (avoid proprietary ETA/NIHS tables). |
| **Verdict** | **SELECTED — Wave 30 (`v1.19.0`) Primary Flagship** | **Queued — Wave 31 (`v1.20.0`)** | Deferred |

---

### 2.2 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift `CamPanel` Mount (`32 / 32` Historical Goldens `01`–`32` Locked)

Direct codebase audit inside `/tmp/sjcad-w30-plan` proves Option C requires **`0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css`** and produces **`0.0000%` pixel drift across ALL `32 / 32` historical golden scripts (`01`–`32`)**:

1. **Opaque Worker Pass-Through (`main.ts:2715-2764`, `cad-client.ts:683-695`):**
   - `main.ts:2718-2732`: `onGenerateToolpath: (params) => runValidatedTask(setCamErr, validateCamGenerateInput(params), () => runCamTask(() => workerClient.generateCamToolpath(params), (res) => { viewport?.setCamStockPreview(null); viewport?.setCamToolpathOverlay(res.overlay, true); return { toolpath: res }; }, { sim: null, post: null }))`.
   - `main.ts:2751-2755`: `onPostProcess: (params) => runCamTask(() => workerClient.postProcessCamProgram(params), (res) => ({ post: res }))` and `onDownloadPost` exports `camState.post` directly.
   - Neither `main.ts` nor `cad-client.ts` inspects `strategy`, `params.highSpeed`, `res.highSpeedMeta`, `params.highSpeedPost`, or `res.highSpeedPostReport`! And `res.overlay` (`rapidSegments` / `cutSegments` `Float32Array` transferables) automatically draws the trochoidal slot loops in the existing Three.js CAM overlay buffer with **`0` extra WebGL draw calls** and **`P-13 = 0`**!
2. **Exhaustive Audit of ALL `32 / 32` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **exactly `5` historical scripts** touch `cam-panel`:
   - `12-w8-cam-workbench.handson.ts`: uses `'2d-contour'`, `'2d-adaptive'`, `'3d-parallel'`, `'5-axis-swarf'`.
   - `13-w9-daily-shop-ux.handson.ts`: uses `'2d-contour'`.
   - `21-w18-turning-cam.handson.ts`: expands `cam-turning-details`, leaves `cam-strategy-select` at default `'2d-contour'`.
   - `24-w21-millturn-cy-subspindle.handson.ts`: expands `cam-turning-details`, leaves `cam-strategy-select` at default `'2d-contour'`.
   - `27-w24-workholding-and-probing.handson.ts:35,136-143`: selects `'workholding-and-probing'`, then resets `cam-strategy-select` back to `'2d-contour'`.
   - All other `27` scripts (`01`–`11`, `14`–`20`, `22`–`23`, `25`–`26`, `28`–`32`) **never** open `cam-panel`!
   - Mounting `[hidden]` `this.#hsControlsEl` (`data-testid="cam-highspeed-controls"`, `hidden = true`, `style.display = 'none'`, class `'mach-d02-body'`) immediately after `this.#whControlsEl` (`cam-panel.ts:527`), toggled ONLY when `cam-strategy-select === 'highspeed-trochoidal-sld'`, guarantees **`0.0000%` pixel drift across ALL `32/32` historical golden dirs (`01`–`32`)**!
   - **Critical Wave 24 Regression Guards (`packages/app/tests/w24-workholding-and-probing.test.ts:110,132`):**
     - Track C MUST preserve verbatim `const isWh = this.#stratSel.value === 'workholding-and-probing';` at `cam-panel.ts:518`!
     - Track C MUST update BOTH `CAM_STRATEGY_OPTIONS` (`cam-panel.ts:85-92`) AND `shop-catalogs-v1.json` `uiSelectOptions['cam-strategy-select']` identically!

---

## 3. Exact Headless `@sjcad/cam` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/cam` | `packages/cam/src/highspeed/trochoidal-slot-rctf.ts` | `[NEW]` *(Ph. 30A Track B)* | Pure-TS `EQ-CAM-014` high-speed trochoidal / adaptive slot milling kinematics, exact `RCTF` & rubbing/servo-clamp guards (`Trap C1`), Law-of-Cosines internal corner engagement `theta_corner` & feed throttling (`Trap C2`), outer-edge-compensated trochoidal loop synthesizer, instantaneous & cycle-average MRR, 1:1 SVG preview, 3D overlay segments, Haas NGC / Tormach PathPilot NC snippet, **Bridgeport Series I DRO-only zero-G-code guard (`Trap C6`, `findForbiddenCncCodeTokens() === 0`)**, and `K-08 3×` LF-only Markdown/JSON report. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` collisions (`24` symbols). |
| `@sjcad/cam` | `packages/cam/src/highspeed/deflection-and-chatter-sld.ts` | `[NEW]` *(Ph. 30A Track B)* | Pure-TS `EQ-CAM-015` Kienzle cutting pressure, energy-conserving spindle power/torque guards (`Trap C5`), two-step Euler-Bernoulli shank+flute cantilever endmill tip deflection, wall taper & bending fracture safety factor (`Trap C3`), exact Altintas-Budak (1995) ZOA regenerative chatter Stability Lobe Diagram (`SLD`, `b_lim_min`, `b_lim(N)`, sweet-spot RPM bands, forced tooth-passing harmonic guard, `Trap C4`, `Trap C5`), Zero-Fabrication `reference-default` FRF non-certification disclaimer + `'owner-calibrated'` tap-test override (`Trap C6`), unified `buildHighSpeedCamWorkbench()` dispatcher, and `K-08 3×` LF-only Markdown/JSON report. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` collisions (`25` symbols). |
| `@sjcad/cam` | `packages/cam/src/highspeed/index.ts` | `[NEW]` *(Ph. 30A Track B)* | Subfolder barrel ONLY re-exporting `./trochoidal-slot-rctf.js` & `./deflection-and-chatter-sld.js` (`packages/cam/src/index.ts` stays untouched during Track B -> **`+0 B` App JS**!). |
| `@sjcad/cam` | `packages/cam/tests/highspeed/trochoidal-slot-rctf.test.ts` | `[NEW]` *(Ph. 30A Track B)* | Pure-TS Node Vitest suite covering `EQ-CAM-014`, `BaseA1`/`BaseA2`, `Trap C1` (`a/b/c`), `Trap C2` (`a/b`), `Trap C6(a)` Bridgeport zero-G-code DRO guard, SVG & overlay geometry invariants, `K-08 3×` determinism, `>= 92%` V8 line cov, **`>= 80%` local Stryker**. |
| `@sjcad/cam` | `packages/cam/tests/highspeed/deflection-and-chatter-sld.test.ts` | `[NEW]` *(Ph. 30A Track B)* | Pure-TS Node Vitest suite covering `EQ-CAM-015`, `BaseB1`/`BaseB2` (stepped-shank $I_s \ne I_f$ & flute-shoulder stress), `Trap C3` (`a/b` exact `600/210` HSS ratio), `Trap C4` (`a/b` unstable -> sweet-spot recovery), `Trap C5` (`a/b` Tormach overload & `9000 RPM` harmonic), `Trap C6(b)` FRF disclaimer vs tap-test override, Altintas determinant residual `< 1e-12`, `K-08 3×` determinism, `>= 92%` V8 line cov, **`>= 80%` local Stryker**. |
| `@sjcad/cam` | `packages/cam/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 30A Track B)* | Append `'tests/highspeed/trochoidal-slot-rctf.test.ts'` and `'tests/highspeed/deflection-and-chatter-sld.test.ts'` inside explicit `include: [...]` (`L23-24`) so Track B local Stryker and CI shards execute both new suites (`0` overlap with Track A -> **`Track A ∩ Track B = ∅`**!). |
| `Q-01` & `Q-04` | `packages/leather/stryker.config.json`, `[conditional per A26]` `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 30A Track A)* | Lock `@hamilton` `A26` binding `@sjcad/leather` `Q-01` upward floor (`L59`: `45 -> 47`) + CLI negative control (`w11-group-q-tools.test.ts:542,1586` -> `46` Killed / `54` Survived exits `1` vs `47.00%`) and `Q-04` group hold verdict. **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/cam` & `Q-01` | `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 30B Track C)* | Wire `export * from './highspeed/index.js';` right after `packages/cam/src/index.ts:97` (`0` `TS2308` collisions verified across `376` symbols: `327` existing + `49` new); append `"src/highspeed/trochoidal-slot-rctf.ts"` & `"src/highspeed/deflection-and-chatter-sld.ts"` after `packages/cam/stryker.config.json:39` (holding `L44` `"break": 47`); register `cam-highspeed-trochoidal` & `cam-highspeed-chatter-sld` across `run-mutation-summary.mjs:175`, `mutation.yml:1,12,606,731`, and `w11-group-q-tools.test.ts` (`114 -> 116` shards, `110 -> 112` Ph. 2A modules, `127 -> 129` pure modules, `19` split files unchanged!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 30B Track C)* | Add `'highspeed-trochoidal-sld'` to `CamUiStrategyId` (`protocol.ts:1361-1368`), additive optional `highSpeed?` (`L1439`), `highSpeedMeta?` (`L1482`), `highSpeedPost?` (`L1516`), `highSpeedPostReport?` (`L1533`) (**`52 -> 52` unchanged RPCs at `L1627-1918`!**); add `handleGenerateHighSpeedCam()` & `buildHighSpeedCamPostPayload()` hooked into `handleGenerateCamToolpath` (`cad.worker.ts:7288`) & `handlePostProcessCamProgram` (`L7443`) returning `Float32Array` `overlay` transferables (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0` extra WebGL draw calls, `P-13 = 0`!). |
| `@sjcad/app` | `packages/app/src/ui/cam-panel.ts` | `[EDIT]` *(Ph. 30B Track C)* | Append `'highspeed-trochoidal-sld'` to `CAM_STRATEGY_OPTIONS` (`L91-92`), add `validateCamHighSpeedInput()` & `formatHighSpeedSummary()`, mount `[hidden]` `this.#hsControlsEl` (`data-testid="cam-highspeed-controls"`) directly after `this.#whControlsEl` (`L527`), preserve `const isWh = this.#stratSel.value === 'workholding-and-probing';` verbatim (`L518`), bind all `4` linear inputs (`slotWidth`, `slotLength`, `cornerRadius`, `stickout`) into `mmVals` + `syncUnit` (`L292-295,587-605`, `0.000 µm` parity), `0` runtime `@sjcad/cam` imports (`0.0000%` drift on `01`–`32`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 30B Track C)* | Append `{ value: 'highspeed-trochoidal-sld', label: 'High-Speed Trochoidal, Deflection & Chatter SLD' }` to `uiSelectOptions['cam-strategy-select']` + add `uiSelectOptions['cam-hs-mode-select']`, `['cam-hs-machine-select']`, `['cam-hs-substrate-select']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue/unused/dead/OOB, `0` `_B[` in `21` `HOT_RAYCAST_METHODS`); insert `9` lexicographic `OR-14` entries (`758 -> 767`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w29-leather-forming-seam-studio,w30-cam-highspeed-trochoidal-sld,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w30-cam-highspeed-trochoidal-sld}.spec.ts`, `packages/app/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.handson.ts`, `docs/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.md`, `docs/manual/{README,07-cam-toolpaths-simulation-and-posts,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 30B Track C)* | Relax `w29-leather-forming-seam-studio.test.ts:142` (`toBeGreaterThanOrEqual(758)`); new `w30-cam-highspeed-trochoidal-sld.test.ts` locking `767/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `0.000 µm` parity, & `K-08 3×` determinism; `OR-18` `83 -> 85` (`EQ-CAM-014`/`EQ-CAM-015` in `07-cam-toolpaths-simulation-and-posts.md` `## 14`–`## 15`, `"1.19.0"`, preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, `28 -> 29` `manual:audit`); Playwright E2E (`60 -> 61`) + `hover-help.spec.ts:242-246`; Layer 2 Script `33` (`139 -> 143`, `4/4 PROVED_FAIL`, `0` hooks, **`32/32` historical golden dirs `01`–`32` untouched!**). |

---

### 3.2 Exact Pure-TS Contracts — Engine 1 (`packages/cam/src/highspeed/trochoidal-slot-rctf.ts`, `EQ-CAM-014`, Canonical IEEE-754 `mm`, `mm/min`, `rev/min`, `°`, `cm³/min`)

Verified **`0` `TS2308` collisions** across all **`49` proposed exported symbols (`24` in Engine 1 + `25` in Engine 2)** against all **`327` existing live exports** across all `31` files in `packages/cam/src/**`:

```ts
import type { BoundingBox } from '@sjcad/kernel';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';

export type HighSpeedErrorCode =
  | 'INVALID_TROCHOIDAL_PARAMS'
  | 'INVALID_DEFLECTION_PARAMS'
  | 'INVALID_SLD_FRF_PARAMS'
  | 'INVALID_HIGHSPEED_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 30 high-speed milling, deflection & chatter SLD validation. */
export class HighSpeedCamError extends RangeError {
  readonly code: HighSpeedErrorCode;

  constructor(code: HighSpeedErrorCode, message: string) {
    super(message);
    this.name = 'HighSpeedCamError';
    this.code = code;
  }
}

export type HighSpeedMachineId = 'haas-mini-mill' | 'tormach-1100mx' | 'bridgeport-series-1';

export type ChipThinningStatus =
  | 'ok'
  | 'rctf-or-feed-clamped-warn'
  | 'rubbing-work-hardening-fail';

export type CornerEngagementStatus =
  | 'straight-slot'
  | 'ok'
  | 'corner-peel-required-warn'
  | 'corner-choke-fail';

export type TrochoidalSlotStatus =
  | 'ok'
  | 'narrow-slot-warn'
  | 'narrow-slot-choke-fail';

export interface HighSpeedMachineDynamicsPreset {
  readonly id: HighSpeedMachineId;
  readonly label: string;
  readonly xTravelMm: number;
  readonly yTravelMm: number;
  readonly zTravelMm: number;
  readonly minSpindleRpm: number;
  readonly maxSpindleRpm: number;
  readonly spindlePowerKw: number;
  readonly maxTorqueNm: number;
  readonly maxFeedMmPerMin: number;
  /** Reference dominant tool-tip natural frequency f_n in Hz (TODO-OWNER tap test). */
  readonly naturalFreqHz: number;
  /** Reference viscous modal damping ratio zeta (dimensionless, TODO-OWNER tap test). */
  readonly dampingRatio: number;
  /** Reference modal stiffness k_m in N/m (TODO-OWNER tap test). */
  readonly modalStiffnessNPerM: number;
  /** True strictly for manual knee mill with 2/3-axis DRO (`OR-04`, zero G-code). */
  readonly isManualDroOnly: boolean;
  readonly sourceTag: CamSourceTag;
  readonly ownerTodoNote: string;
}

export interface HighSpeedMaterialKienzlePreset {
  readonly id: CamMaterialPresetId;
  readonly label: string;
  /** Kienzle specific cutting force k_c1.1 at h_m = 1.0 mm (MPa = N/mm^2). */
  readonly kc11Mpa: number;
  /** Kienzle chip-thickness exponent m_c (dimensionless). */
  readonly mcExponent: number;
  /** Radial-to-tangential cutting force ratio K_r = F_r / F_t. */
  readonly radialForceRatioKr: number;
  /** Minimum uncut chip thickness floor h_min (mm) preventing rubbing/work-hardening. */
  readonly minChipThicknessMm: number;
  /** Recommended maximum climb radial engagement angle (deg). */
  readonly maxEngagementAngleDeg: number;
  readonly sourceTag: CamSourceTag;
}

export const DEFAULT_MAX_RCTF_FACTOR = 3.5;
export const DEFAULT_CHIP_CLEAR_LIFT_MM = 0.25;

/** Zero-fabrication shop machine dynamics presets (`OWNER-INPUTS.md` §2, `TODO-OWNER` tap test). */
export const HIGHSPEED_MACHINE_DYNAMICS_PRESETS: Readonly<
  Record<HighSpeedMachineId, HighSpeedMachineDynamicsPreset>
>;

/** Reference Kienzle cutting-force presets keyed by `CamMaterialPresetId` (Sandvik/König-Kienzle). */
export const HIGHSPEED_MATERIAL_KIENZLE_PRESETS: Readonly<
  Record<CamMaterialPresetId, HighSpeedMaterialKienzlePreset>
>;

export interface TrochoidalSlotInput {
  /** Cutter outer diameter D in mm (> 0). */
  readonly toolDiameterMm: number;
  /** Flute count z (integer >= 1). */
  readonly fluteCount: number;
  /** Spindle speed N in rev/min (> 0). */
  readonly spindleRpm: number;
  /** Target slot width W_slot in mm (> toolDiameterMm). */
  readonly slotWidthMm: number;
  /** Target slot overall length L_slot in mm (>= slotWidthMm). */
  readonly slotLengthMm: number;
  /** Axial depth of cut a_p in mm (> 0). */
  readonly axialDepthMm: number;
  /** Radial stepover / trochoidal pitch a_e in mm (0 < a_e <= toolDiameterMm). */
  readonly radialStepoverMm: number;
  /** Target maximum uncut chip thickness h_max,target in mm/tooth (> 0). */
  readonly targetChipThicknessMm: number;
  readonly materialId: CamMaterialPresetId;
  readonly machineId: HighSpeedMachineId;
  /** Enable RCTF feedrate compensation (default true; false tests Trap C1a rubbing!). */
  readonly applyRctf?: boolean | undefined;
  /** Servo-protection upper clamp on RCTF multiplier (default 3.5). */
  readonly maxRctfFactor?: number | undefined;
  /** Optional internal concave corner radius R_c in mm (> 0; omitted/null = straight slot). */
  readonly internalCornerRadiusMm?: number | null | undefined;
  /** Optional override for maximum allowable corner engagement angle in degrees. */
  readonly maxEngagementAngleDeg?: number | undefined;
  /** Helical entry ramp pitch in mm/rev (> 0, default 2.0 mm). */
  readonly entryHelixPitchMm?: number | undefined;
  /** Micro Z-lift during trochoidal return reposition arc in mm (>= 0, default 0.25 mm). */
  readonly chipClearLiftMm?: number | undefined;
  /** High-feed return multiplier relative to linear cut feed (> 0, default 2.5). */
  readonly returnFeedFactor?: number | undefined;
  /** Optional output units for NC/DRO snippet ('mm' | 'in', default 'mm'). */
  readonly outputUnits?: 'mm' | 'in' | undefined;
}

export interface TrochoidalCornerAnalysis {
  readonly internalCornerRadiusMm: number | null;
  readonly cornerEngagementAngleDeg: number;
  readonly kinematicArcFeedFactor: number;
  readonly throttledCornerFeedMmPerMin: number;
  readonly recommendedMinToolDiameterMm: number | null;
  readonly status: CornerEngagementStatus;
}

export interface TrochoidalToolpathSegments {
  /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` rapid/reposition segments (amber). */
  readonly rapidSegments: readonly number[];
  /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` helical & semicircular cut segments (cyan). */
  readonly cutSegments: readonly number[];
  readonly boundingBox: BoundingBox;
  readonly arcCount: number;
}

export interface TrochoidalSlotResult {
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
  readonly isManualDroOnly: boolean;
  readonly radialEngagementRatio: number;
  readonly engagementAngleDeg: number;
  readonly rctfExact: number;
  readonly rctfApplied: number;
  readonly rctfClamped: boolean;
  readonly programmedChipLoadMm: number;
  readonly actualChipLoadMm: number;
  readonly programmedLinearFeedMmPerMin: number;
  /** Centerline feed around trochoidal semicircle so outer flute runs at programmed linear feed. */
  readonly trochoidalLoopCenterFeedMmPerMin: number;
  readonly feedClampedToMachine: boolean;
  readonly achievedMaxChipThicknessMm: number;
  readonly averageChipThicknessMm: number;
  readonly surfaceSpeedMPerMin: number;
  readonly chipThinningStatus: ChipThinningStatus;
  readonly corner: TrochoidalCornerAnalysis;
  readonly loopRadiusMm: number;
  readonly slotWidthRatio: number;
  readonly slotStatus: TrochoidalSlotStatus;
  readonly loopCount: number;
  readonly actualStepPitchMm: number;
  readonly helixEntryRadiusMm: number;
  readonly totalCutLengthMm: number;
  readonly totalReturnLengthMm: number;
  readonly estimatedCycleTimeSec: number;
  readonly mrrInstantaneousCm3PerMin: number;
  readonly mrrAverageCycleCm3PerMin: number;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface TrochoidalSlotPlanOutput {
  readonly analysis: TrochoidalSlotResult;
  readonly segments: TrochoidalToolpathSegments;
  /** Deterministic 1:1 mm SVG preview of stock slot, trochoidal cut arcs & return chords. */
  readonly svgPreview: string;
  /** Haas NGC (.nc), Tormach PathPilot (.ngc), or Bridgeport DRO-Only Sheet (.md, 0 G/M tokens!). */
  readonly ncSnippet: string;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  /** Mechanically verified via `@sjcad/interchange` `findForbiddenCncCodeTokens()` (strictly 0 for Bridgeport!). */
  readonly forbiddenCncTokenCount: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function computeRadialChipThinningFactor(
  toolDiameterMm: number,
  radialStepoverMm: number,
): { readonly engagementAngleDeg: number; readonly rctfExact: number };

export function computeInternalCornerEngagement(
  toolDiameterMm: number,
  radialStepoverMm: number,
  internalCornerRadiusMm: number | null,
  straightFeedMmPerMin: number,
  maxEngagementAngleDeg: number,
): TrochoidalCornerAnalysis;

export function evaluateTrochoidalSlotKinematics(input: TrochoidalSlotInput): TrochoidalSlotResult;
export function generateTrochoidalSlotPlan(input: TrochoidalSlotInput): TrochoidalSlotPlanOutput;
export function renderTrochoidalSlotSvg(result: TrochoidalSlotResult, input: TrochoidalSlotInput): string;
export function renderTrochoidalCalculationMarkdown(result: TrochoidalSlotResult): string;
export function serializeTrochoidalReportJson(result: TrochoidalSlotResult): string;
```

---

### 3.3 Exact Pure-TS Contracts — Engine 2 (`packages/cam/src/highspeed/deflection-and-chatter-sld.ts`, `EQ-CAM-015`, Canonical IEEE-754 `mm`, `µm`, `N`, `MPa`, `kW`, `N·m`, `Hz`)

```ts
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import type {
  HighSpeedMachineId,
  TrochoidalSlotInput,
  TrochoidalSlotPlanOutput,
  TrochoidalSlotResult,
} from './trochoidal-slot-rctf.js';

export type EndmillSubstrateKind = 'carbide' | 'hss';
export type HighSpeedMillingMode = 'climb' | 'conventional';
export type DeflectionStatus = 'ok' | 'near-limit-warn' | 'tolerance-exceeded-fail';
export type BendingStressStatus = 'ok' | 'low-margin-warn' | 'fracture-risk-fail';
export type SpindlePowerTorqueStatus = 'ok' | 'high-load-warn' | 'spindle-overload-fail';
export type ChatterStabilityStatus =
  | 'unconditionally-stable'
  | 'stable-lobe-pocket'
  | 'marginal-stability-warn'
  | 'chatter-unstable-fail';
export type HighSpeedWorkbenchMode =
  | 'trochoidal-slot-rctf'
  | 'deflection-chatter-sld'
  | 'full-highspeed-workbench';

export const HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER =
  'REFERENCE-DEFAULT FRF (TODO-OWNER TAP TEST): Modal stiffness, natural frequency, and damping are class estimates — not certified for unattended production until calibrated by owner impact tap testing.';

export const ENDMILL_SUBSTRATE_PROPERTIES: Readonly<
  Record<EndmillSubstrateKind, { readonly elasticModulusMpa: number; readonly allowableBendingStressMpa: number }>
>;

export interface CustomSpindleFrfInput {
  /** Owner-measured dominant tool-tip natural frequency f_n in Hz (> 0). */
  readonly naturalFreqHz: number;
  /** Owner-measured viscous damping ratio zeta in (0, 0.5). */
  readonly dampingRatio: number;
  /** Owner-measured modal stiffness k_m in N/m (> 0). */
  readonly modalStiffnessNPerM: number;
  readonly calibrationNote?: string | undefined;
}

export interface EndmillDeflectionAndSldInput {
  readonly toolDiameterMm: number;
  readonly shankDiameterMm: number;
  readonly fluteLengthMm: number;
  /** Total overhang from collet/holder face to tool tip L in mm (>= fluteLengthMm). */
  readonly overallStickoutMm: number;
  readonly fluteCount: number;
  /** Axial depth of cut a_p in mm (0 < a_p <= fluteLengthMm). */
  readonly axialDepthMm: number;
  /** Radial width of cut a_e in mm (0 < a_e <= toolDiameterMm). */
  readonly radialStepoverMm: number;
  /** Programmed feed per tooth f_z in mm/tooth (> 0). */
  readonly chipLoadMmPerTooth: number;
  readonly spindleRpm: number;
  readonly materialId: CamMaterialPresetId;
  readonly machineId: HighSpeedMachineId;
  readonly substrate?: EndmillSubstrateKind | undefined;
  readonly millingMode?: HighSpeedMillingMode | undefined;
  /** Optional flute-core effective diameter factor override (default per fluteCount: 0.78..0.85). */
  readonly fluteCoreFactorOverride?: number | undefined;
  /** Wall dimensional deflection tolerance in mm (> 0, default 0.025 mm = 25 um). */
  readonly maxAllowedDeflectionMm?: number | undefined;
  /** Optional owner impact tap-test FRF override flipping sourceTag -> 'owner-calibrated'. */
  readonly customFrf?: CustomSpindleFrfInput | null | undefined;
}

export interface SldLobeCurvePoint {
  readonly spindleRpm: number;
  readonly criticalDepthMm: number;
}

export interface SldLobeSummary {
  readonly lobeOrderK: number;
  readonly troughRpm: number;
  readonly troughDepthMm: number;
}

export interface EndmillDeflectionResult {
  readonly substrate: EndmillSubstrateKind;
  readonly averageChipThicknessMm: number;
  readonly specificCuttingForceMpa: number;
  readonly engagedFluteCountMean: number;
  readonly meanTangentialForceN: number;
  readonly peakTangentialForceN: number;
  readonly peakRadialForceN: number;
  readonly peakLateralForceN: number;
  readonly cuttingPowerKw: number;
  readonly spindleTorqueNm: number;
  readonly effectiveFluteCoreDiaMm: number;
  readonly shankInertiaMm4: number;
  readonly fluteInertiaMm4: number;
  readonly tipDeflectionMm: number;
  readonly tipDeflectionUm: number;
  readonly wallTopDeflectionMm: number;
  readonly wallTaperErrorUm: number;
  readonly shankBendingStressMpa: number;
  readonly fluteShoulderStressMpa: number;
  readonly maxBendingStressMpa: number;
  readonly bendingSafetyFactor: number;
  readonly deflectionStatus: DeflectionStatus;
  readonly stressStatus: BendingStressStatus;
  readonly powerTorqueStatus: SpindlePowerTorqueStatus;
}

export interface ChatterSldResult {
  readonly frfCalibrated: boolean;
  readonly sourceTag: CamSourceTag;
  readonly naturalFreqHz: number;
  readonly dampingRatio: number;
  readonly modalStiffnessNPerM: number;
  readonly criticalFreqAtMinDepthHz: number;
  readonly frfRealAtMinDepthMPerN: number;
  readonly frfImagAtMinDepthMPerN: number;
  readonly phaseLagAtMinDepthDeg: number;
  readonly unconditionalStableDepthMm: number;
  readonly criticalDepthAtOperatingRpmMm: number;
  readonly chatterMarginRatio: number;
  readonly sweetSpotRpm: number;
  readonly sweetSpotDepthMm: number;
  readonly toothPassingFreqHz: number;
  readonly dominantHarmonicRatio: number;
  readonly forcedHarmonicWarning: boolean;
  readonly chatterStatus: ChatterStabilityStatus;
  readonly lobes: readonly SldLobeSummary[];
  /** Deterministic lower-envelope curve sampled across machine [rpmMin, rpmMax] (50 RPM grid). */
  readonly stabilityEnvelope: readonly SldLobeCurvePoint[];
  readonly nonCertificationDisclaimer: string | null;
}

export interface DeflectionAndSldEvaluationResult {
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
  readonly deflection: EndmillDeflectionResult;
  readonly sld: ChatterSldResult;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface HighSpeedWorkbenchInput {
  readonly mode: HighSpeedWorkbenchMode;
  readonly trochoidal: TrochoidalSlotInput;
  readonly shankDiameterMm?: number | undefined;
  readonly fluteLengthMm?: number | undefined;
  readonly overallStickoutMm?: number | undefined;
  readonly substrate?: EndmillSubstrateKind | undefined;
  readonly millingMode?: HighSpeedMillingMode | undefined;
  readonly maxAllowedDeflectionMm?: number | undefined;
  readonly customFrf?: CustomSpindleFrfInput | null | undefined;
}

export interface HighSpeedWorkbenchResult {
  readonly mode: HighSpeedWorkbenchMode;
  readonly title: string;
  readonly sourceTag: CamSourceTag;
  readonly trochoidalPlan: TrochoidalSlotPlanOutput | null;
  readonly dynamics: DeflectionAndSldEvaluationResult | null;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function getFluteCoreStiffnessFactor(fluteCount: number): number;
export function evaluateCantileverEndmillDeflection(input: EndmillDeflectionAndSldInput): EndmillDeflectionResult;
export function evaluateAltintasBudakSld(
  input: EndmillDeflectionAndSldInput,
  specificCuttingForceMpa?: number,
): ChatterSldResult;
export function evaluateDeflectionAndChatterSld(input: EndmillDeflectionAndSldInput): DeflectionAndSldEvaluationResult;
export function buildHighSpeedCamWorkbench(input: HighSpeedWorkbenchInput): HighSpeedWorkbenchResult;
export function renderHighSpeedWorkbenchMarkdown(result: HighSpeedWorkbenchResult): string;
export function serializeHighSpeedWorkbenchJson(result: HighSpeedWorkbenchResult): string;
```

---

### 3.4 Worker Protocol, `CamPanel` Controls & `OR-14` / `OR-18` Integration Contracts (Phase 30B Track C)

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants!):**
   - Append `'highspeed-trochoidal-sld'` to `CamUiStrategyId` (`L1361-1368`).
   - Add `CamHighSpeedGenerateParams`, `CamHighSpeedSummaryMeta`, `CamHighSpeedPostParams`, and `CamHighSpeedPostReport` immediately after `CamWorkholdingSummaryMeta` (`L1393`), plus strictly optional fields:
     - `readonly highSpeed?: CamHighSpeedGenerateParams | undefined;` on `CamGenerateRequestParams` (`L1439-1440`).
     - `readonly highSpeedMeta?: CamHighSpeedSummaryMeta | undefined;` on `CamGenerateResultPayload` (`L1482-1483`).
     - `readonly highSpeedPost?: CamHighSpeedPostParams | undefined;` on `CamPostRequestParams` (`L1516-1517`).
     - `readonly highSpeedPostReport?: CamHighSpeedPostReport | undefined;` on `CamPostResultPayload` (`L1533-1534`).
   - `GENERATE_CAM_TOOLPATH` (`L1849`) -> `CAM_TOOLPATH_GENERATED` (`L2153`) and `POST_PROCESS_CAM_PROGRAM` (`L1859`) -> `CAM_POST_PROCESSED` (`L2165`) remain unchanged -> strictly **`52 -> 52`** `WorkerRequest` variants (`L1627-1918`).
2. **`packages/app/src/ui/cam-panel.ts` (`0` Runtime `@sjcad/cam` Imports, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0.0000%` Drift on `01`–`32`):**
   - Mount `[hidden]` `this.#hsControlsEl` (`data-testid="cam-highspeed-controls"`, class `'mach-d02-body'`) directly after `this.#whControlsEl` (`L527`), preserving `const isWh = this.#stratSel.value === 'workholding-and-probing';` verbatim (`L518`), with `9` compact controls (matching `9` new `OR-14` entries):
     - `cam-hs-mode-select` (`<select>`: `full-highspeed-workbench`, `trochoidal-slot-rctf`, `deflection-chatter-sld` — loaded from `shop-catalogs-v1.json`)
     - `cam-hs-machine-select` (`<select>`: `haas-mini-mill`, `tormach-1100mx`, `bridgeport-series-1` — loaded from `shop-catalogs-v1.json`)
     - `cam-hs-substrate-select` (`<select>`: `carbide`, `hss` — loaded from `shop-catalogs-v1.json`)
     - `cam-hs-slot-width-mm` (`<input>`, unit-synced `mm`/`µm`/`in` via `mmVals` + `syncUnit`, default `16.0`)
     - `cam-hs-slot-length-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `60.0`)
     - `cam-hs-corner-radius-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `12.0`; `0` = straight slot)
     - `cam-hs-stickout-mm` (`<input>`, unit-synced `mm`/`µm`/`in`, default `32.0`)
     - `cam-hs-apply-rctf-cb` (`<input type="checkbox">`, default `checked = true`)
     - `cam-hs-emit-nc-btn` (`<button>`, triggers `cb.onPostProcess({ dialect, highSpeedPost })` emitting Haas `.nc` / PathPilot `.ngc` / Bridgeport DRO `.md` with `0` G/M tokens!)
   - Output banner `data-testid="cam-hs-status"` (datasets: `state`, `passed`, `rctf`, `cornerStatus`, `deflectionUm`, `chatterStatus`, `sweetRpm`, `forbiddenTokens`, `frfCalibrated`) and `<pre>` `data-testid="cam-hs-preview"`.
   - **Undo / Redo Model:** Identical to Wave 24 Workholding & Probing (`main.ts:2715-2764`) — `CamPanel` emits immutable serializable `CamGenerateRequestParams` / `CamPostRequestParams` snapshots to the Dedicated Web Worker, which returns pure stateless `CamGenerateResultPayload` / `CamPostResultPayload` results with `0` mutation to the parametric CAD feature tree (`DocumentSession` undo/redo remains 100% deterministic and untouched, and re-running `Generate Toolpath` cleanly replaces `camState.toolpath` & `viewport` overlay).
3. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `758 -> 767` Entries / `33` Prefixes Unchanged):**
   All `9` keys verified **`0` collisions** against all `758` existing entries, strictly lexicographically sorted under `'CAM & Toolpaths'`, `0` `M*` milestone jargon:
   - `cam-hs-apply-rctf-cb`, `cam-hs-corner-radius-mm`, `cam-hs-emit-nc-btn`, `cam-hs-machine-select`, `cam-hs-mode-select`, `cam-hs-slot-length-mm`, `cam-hs-slot-width-mm`, `cam-hs-stickout-mm`, `cam-hs-substrate-select`.
   - Relax `packages/app/tests/w29-leather-forming-seam-studio.test.ts:142` from `toHaveLength(758)` to `toBeGreaterThanOrEqual(758)`, and assert exact `767` / `33` in new `packages/app/tests/w30-cam-highspeed-trochoidal-sld.test.ts`.
4. **`OR-18` (`docs/manual/formula-registry.json`: `83 -> 85` `EQ-*`, `"platformVersion": "1.19.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-CAM-014`** and **`EQ-CAM-015`** mapped to **`docs/manual/07-cam-toolpaths-simulation-and-posts.md`** (`## 14` & `## 15` after `L228`, with tap-test FRF calibration cross-link in `08-calibration-accuracy-audit-and-diagnostics.md`), updating `packages/app/tests/manual-science-audit.test.ts:423,426` (`"1.19.0"`, `85`, `28 -> 29` tests).

---

## 4. Governing Closed-Form Physics, Standards & Shop Machine Specifications

### 4.1 `EQ-CAM-014` — High-Speed Trochoidal Slot Milling, RCTF & Internal Corner Engagement Guard

1. **Straight-Wall Radial Engagement Angle & Radial Chip-Thinning Factor (`RCTF`, Sandvik Coromant *Metal Cutting Technology*, `Trap C1`):**
   $$\theta_e = \arccos\!\left(1 - \frac{2 a_e}{D}\right) \quad [\text{rad}], \qquad \text{RCTF}_{\text{exact}} = \begin{cases} \dfrac{1}{2\sqrt{\frac{a_e}{D}\left(1 - \frac{a_e}{D}\right)}} = \dfrac{1}{\sin\theta_e} & 0 < a_e < \dfrac{D}{2} \\[8pt] 1.0 & \dfrac{D}{2} \le a_e \le D \end{cases}$$
   $$\text{RCTF}_{\text{applied}} = \begin{cases} \min(\text{RCTF}_{\text{exact}},\; \text{RCTF}_{\max}) & \text{applyRctf} = \text{true} \\ 1.0 & \text{applyRctf} = \text{false} \end{cases}$$
   $$f_{z,\text{prog}} = h_{\max,\text{target}}\cdot\text{RCTF}_{\text{applied}}, \qquad v_f = \min\!\left(N\cdot z\cdot f_{z,\text{prog}},\; v_{f,\max,\text{machine}}\right), \qquad f_{z,\text{actual}} = \frac{v_f}{N z}$$
   $$h_{\max,\text{actual}} = \begin{cases} f_{z,\text{actual}}\sin\theta_e & a_e < D/2 \\ f_{z,\text{actual}} & a_e \ge D/2 \end{cases}, \qquad h_m = f_{z,\text{actual}}\cdot\frac{2 a_e}{D \theta_e}, \qquad v_c = \frac{\pi D N}{1000}\;[\text{m/min}]$$
   - Status gates: `h_max_actual < h_min - 1e-12 -> 'rubbing-work-hardening-fail'`; else `(rctfClamped || feedClampedToMachine) -> 'rctf-or-feed-clamped-warn'`; else `'ok'`.
2. **Exact Law-of-Cosines Internal Concave Corner Engagement & Feed Throttling (`Trap C2`):**
   For internal fillet radius $R_c > R_t = D/2$ with tool-center path radius $R_p = R_c - R_t$ and prior radial stock offset $a_e$:
   $$\cos\theta_{\text{corner}} = \operatorname{clamp}_{[-1, 1]}\!\left(\frac{(R_c - a_e)^2 - (R_c - R_t)^2 - R_t^2}{2 R_t (R_c - R_t)}\right) \quad (a_e < R_c;\; -1 \text{ if } a_e \ge R_c \text{ or } R_p \le 0)$$
   $$k_{\text{arc}} = \max\!\left(0,\; \frac{R_c - R_t}{R_c}\right), \qquad v_{f,\text{corner}} = v_f \cdot k_{\text{arc}} \cdot \min\!\left(1,\; \frac{\theta_e}{\theta_{\text{corner}}}\right)$$
   - Status gates: `Rc === null -> 'straight-slot'`; `Rc <= 1.05 * R_t -> 'corner-choke-fail'`; `theta_corner_deg > maxEngagementAngleDeg -> 'corner-peel-required-warn'`; else `'ok'`.
3. **Trochoidal Slot Loop Geometry, Outer-Edge Feed Compensation & MRR (`Trap C6`):**
   $$R_{\text{loop}} = \frac{W_{\text{slot}} - D}{2}, \qquad v_{f,\text{loop}} = v_f \cdot \frac{R_{\text{loop}}}{R_{\text{loop}} + R_t}, \qquad L_{\text{eff}} = \max(0,\; L_{\text{slot}} - W_{\text{slot}}), \qquad N_{\text{loops}} = \max\!\left(1, \left\lceil\frac{L_{\text{eff}}}{a_e}\right\rceil\right)$$
   $$Q_{\text{inst}} = \frac{a_p \cdot a_e \cdot v_f}{1000}\;[\text{cm}^3/\text{min}], \qquad V_{\text{slot}} = \frac{\left(L_{\text{eff}} W_{\text{slot}} + \frac{\pi}{4} W_{\text{slot}}^2\right) a_p}{1000}\;[\text{cm}^3], \qquad Q_{\text{avg}} = \frac{V_{\text{slot}}}{t_{\text{cycle}} / 60}$$
   *(where $t_{\text{cycle}}$ sums helical entry ramp at $r_{\text{helix}} = \min(0.85 R_{\text{loop}}, 0.35 D)$ & $v_{\text{helix}} = \min(v_{f,\text{loop}}, 0.5 v_f)$, $N_{\text{loops}}$ semicircular climb arcs $\pi R_{\text{loop}}$ at $v_{f,\text{loop}}$, and $N_{\text{loops}}$ lifted return chords $\sqrt{w_{\text{actual}}^2 + (2 R_{\text{loop}})^2} + 2 z_{\text{lift}}$ at $v_{\text{ret}} = \min(v_{f,\max,\text{mach}}, r_{\text{ret}} v_f)$).*

---

### 4.2 `EQ-CAM-015` — Kienzle Forces, Stepped-Shank Cantilever Endmill Deflection & Altintas-Budak ZOA SLD

1. **Kienzle Specific Cutting Pressure, Cutting Power & Spindle Torque (Kienzle 1952; Altintas 2012 Ch. 2; `Trap C5`):**
   $$k_c = k_{c1.1}\,h_m^{-m_c}\;[\text{MPa}], \qquad z_{\text{eng}} = z\,\frac{\theta_e}{2\pi}, \qquad F_{t,\text{mean}} = k_c\,a_p\,h_m\,z_{\text{eng}}\;[\text{N}]$$
   $$P_{\text{cut}} = \frac{k_c\,Q_{\text{inst}}}{60{,}000}\;[\text{kW}], \qquad T_{\text{spindle}} = \frac{F_{t,\text{mean}}\,(D/2)}{1000}\;[\text{N}\cdot\text{m}]$$
   $$F_{t,\text{peak}} = k_c\,a_p\,h_{\max}\,\max(1, z_{\text{eng}}), \qquad F_{r,\text{peak}} = K_r\,F_{t,\text{peak}}, \qquad F_{\text{lat}} = \sqrt{F_{t,\text{peak}}^2 + F_{r,\text{peak}}^2}\;[\text{N}]$$
2. **Exact Two-Step Euler-Bernoulli Cantilever Deflection, Wall Taper & Bending Stress (`Kops & Vo 1990`; `Trap C3`):**
   With shank length $L_s = L - L_f \ge 0$, effective fluted core $d_{\text{eff}} = \kappa_{\text{core}}(z)\,D$ ($\kappa_{\text{core}} = 0.78 / 0.80 / 0.82 / 0.85$ for $z \le 2 / 3 / 4 / \ge 5$), $I_s = \frac{\pi d_s^4}{64}$, $I_f = \frac{\pi d_{\text{eff}}^4}{64}$, load centroid $a = L - \frac{a_p}{2} \ge L_s$, and cut-top station $x_{\text{top}} = L - a_p \ge L_s$:
   $$J(a, L_v, x_1, x_2) = \int_{x_1}^{x_2}(a - x)(L_v - x)\,dx = \left[a L_v x - \frac{a + L_v}{2}x^2 + \frac{1}{3}x^3\right]_{x_1}^{x_2}$$
   $$\delta_{\text{tip}} = \frac{F_{\text{lat}}}{E}\left(\frac{J(a, L, 0, L_s)}{I_s} + \frac{J(a, L, L_s, a)}{I_f}\right), \qquad \delta_{\text{top}} = \frac{F_{\text{lat}}}{E}\left(\frac{J(a, x_{\text{top}}, 0, L_s)}{I_s} + \frac{J(a, x_{\text{top}}, L_s, x_{\text{top}})}{I_f}\right), \qquad \delta_{\text{taper}} = \delta_{\text{tip}} - \delta_{\text{top}}$$
   $$\sigma_{\text{shank}} = \frac{32 F_{\text{lat}} a}{\pi d_s^3}, \qquad \sigma_{\text{flute}} = \frac{32 F_{\text{lat}} (a - L_s)}{\pi d_{\text{eff}}^3}, \qquad \sigma_{\max} = \max(\sigma_{\text{shank}}, \sigma_{\text{flute}}), \qquad SF_{\text{bend}} = \frac{\sigma_{\text{allow}}}{\sigma_{\max}}$$
   *(Carbide: $E = 600{,}000\text{ MPa}$, $\sigma_{\text{allow}} = 1{,}500\text{ MPa}$; HSS: $E = 210{,}000\text{ MPa}$, $\sigma_{\text{allow}} = 850\text{ MPa}$.)*
3. **Altintas-Budak (1995) Analytical Zero-Order Approximation (`ZOA`) Chatter SLD (Altintas 2012 Ch. 4, Eqs. 4.35–4.45; `Trap C4`, `Trap C5`, `Trap C6`):**
   For immersion $[\phi_{\text{st}}, \phi_{\text{ex}}]$ (climb: $[\pi - \theta_e, \pi]$; conventional: $[0, \theta_e]$) and symmetric orthogonal FRF $G(i\omega_c) = \frac{(1 - r^2) - i(2\zeta r)}{k_m[(1 - r^2)^2 + (2\zeta r)^2]}$ with $r = \omega_c / \omega_n$:
   $$\mathbf{A}_0 = \begin{pmatrix} \alpha_{xx} & \alpha_{xy} \\ \alpha_{yx} & \alpha_{yy} \end{pmatrix}, \quad \alpha_{xx} = \frac{1}{2}[\cos 2\phi - 2 K_r \phi + K_r \sin 2\phi]_{\phi_{\text{st}}}^{\phi_{\text{ex}}}, \quad \alpha_{xy} = \frac{1}{2}[-\sin 2\phi - 2\phi + K_r \cos 2\phi]_{\phi_{\text{st}}}^{\phi_{\text{ex}}}$$
   $$\alpha_{yx} = \frac{1}{2}[-\sin 2\phi + 2\phi + K_r \cos 2\phi]_{\phi_{\text{st}}}^{\phi_{\text{ex}}}, \quad \alpha_{yy} = \frac{1}{2}[-\cos 2\phi - 2 K_r \phi - K_r \sin 2\phi]_{\phi_{\text{st}}}^{\phi_{\text{ex}}}$$
   Solving $\det(\mathbf{I} + \Lambda G(i\omega_c)\mathbf{A}_0) = 0$ via $a_0 = \alpha_{xx}\alpha_{yy} - \alpha_{xy}\alpha_{yx}$, $a_1 = \alpha_{xx} + \alpha_{yy}$, $u_{1,2} = \frac{-a_1 \pm \sqrt{a_1^2 - 4a_0}}{2 a_0}$, and $\Lambda = \Lambda_R + i\Lambda_I = u / G(i\omega_c)$ (selecting the minimum positive physical root with $\Lambda_R < 0$, verified $|\det(\mathbf{I} + \Lambda \mathbf{A}_0 \mathbf{G})| \le 5.01 \times 10^{-14}$ across $a_e/D \in [0.05, 1.00]$):
   $$\kappa = \frac{\Lambda_I}{\Lambda_R}, \qquad b_{\lim}(\omega_c) = -\frac{2\pi \Lambda_R}{z K_t}(1 + \kappa^2)\times 10^3\;[\text{mm}] \quad (K_t = k_c \times 10^6\;\text{N/m}^2)$$
   $$\epsilon(\omega_c) = \pi - 2\arctan(\kappa)\;[\text{rad}], \qquad N_k(\omega_c) = \frac{60\,(\omega_c / 2\pi)}{z\left(k + \frac{\epsilon(\omega_c)}{2\pi}\right)}\;[\text{rev/min}], \quad k = 0, 1, \dots, k_{\max}$$
   - Deterministic frequency grid: `300` uniform samples $r_j = 1.001 + 0.0015 j$ ($j = 0 \dots 299$, $r \in [1.001, 1.4495]$), $k_{\max} = \min(40, \lceil 60 f_n \cdot 1.45 / (z N_{\min})\rceil + 2)$; lower-envelope interpolation across lobes at $N_{\text{op}}$ and `50 RPM` sweet-spot search across $[N_{\min}, N_{\max}]$; forced harmonic warning when $|f_n - m f_t|/f_n \le 0.05$ for $m \in \{1, 2, 3, 4\}$ ($f_t = N z / 60$).

### 4.3 Zero-Fabrication Shop Machine Envelopes (`OWNER-INPUTS.md` §2, `TODO-OWNER` Tap Test)

| Machine ID | Class / Controller | Envelope X×Y×Z (`mm`) | RPM Band | Power / Torque (`ref-default`) | Max Feed (`mm/min`) | Reference FRF (`f_n` / `zeta` / `k_m`) | G-Code Policy (`OR-04`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `haas-mini-mill` | Haas Mini Mill (`haas-ngc`, `TODO-OWNER`) | `406 × 356 × 381` | `500–10,000` | `5.6 kW` / `45.0 N·m` | `12,700` | `1,200 Hz` / `0.035` / `1.5e7 N/m` | Haas NGC `.nc` (`G187 P1`) |
| `tormach-1100mx` | Tormach 1100MX (`linuxcnc-pathpilot`, `TODO-OWNER`) | `457 × 279 × 413` | `250–10,000` | `1.5 kW` / `8.0 N·m` | `2,794` | `950 Hz` / `0.030` / `8.0e6 N/m` | PathPilot `.ngc` (`G64 P0.05`) |
| `bridgeport-series-1` | **Bridgeport Series I Knee Mill (`OWNER` IN USE)** | `762 × 305 × 406` | `60–4,200` | `1.5 kW` / `35.0 N·m` | `500` | `650 Hz` / `0.045` / `6.0e6 N/m` | **MANUAL DRO ONLY `.md` (`0` G/M tokens!)** |

---

## 5. Golden Verification Strategy & Worked IEEE-754 Double-Precision Fixtures (`Trap C1`–`Trap C6`)

Every numerical value below was computed directly in IEEE-754 `binary64` double precision inside `/tmp/sjcad-w30-plan` (exact characteristic determinant residual `<= 5.01e-14`) and must be matched to **`<= 1e-6`** (`mm`, `µm`, `°`, `mm/min`, `N`, `MPa`, `kW`, `N·m`, `Hz`) in Track B unit tests and independently cross-verified by `@hamilton` (`A26` / Brief `H26`):

### 5.1 Worked Verification Baselines & All 6 Adversarial Traps (`Trap C1`–`Trap C6`)

| Fixture / Trap ID | Exact Input Scenario | Verified IEEE-754 `binary64` Expected Outputs (Tol `<= 1e-6`) | Required Verdict / Guard |
| :--- | :--- | :--- | :--- |
| **Baseline A1 (`EQ-CAM-014` Al 6061-T6 PASS)** | Haas Mini Mill, `al-6061-t6`: `D=10, z=4, N=6400, W_slot=16, L_slot=60, a_p=8.0, a_e=1.0 (10%), h_target=0.040, R_c=12.0, applyRctf=true` | `theta_e = 36.869898°`, **`rctfExact = 1.666667`** (`5/3`), `fz_prog = 0.066667 mm`, **`v_f = 1706.666667 mm/min`**, `v_f_loop = 640.000000 mm/min`, `h_max = 0.040000 mm`, `h_m = 0.020720 mm`, **`theta_corner = 47.822581°`**, `k_arc = 0.583333`, **`v_f_corner = 767.546008 mm/min`**, `R_loop = 3.000000 mm`, `N_loops = 44`, `cycle = 49.005219 s`, **`Q_inst = 13.653333 cm³/min`**, `Q_avg = 8.864969 cm³/min` | **`passed: true`**, `chipThinningStatus: 'ok'`, `corner.status: 'ok'`, `slotStatus: 'ok'`, `.nc` w/ `G187 P1`, `K-08 3×` SHA-256 identical |
| **Baseline A2 (`EQ-CAM-014` 316L Stainless PASS)** | Haas Mini Mill, `stainless-304-316l`: `D=10, z=4, N=2165, W_slot=14, L_slot=40, a_p=10.0, a_e=0.8 (8%), h_target=0.024, R_c=null` | `theta_e = 32.859880°`, **`rctfExact = 1.843024`**, `fz_prog = 0.044233 mm`, **`v_f = 383.054202 mm/min`**, `v_f_loop = 109.444058 mm/min`, `h_max = 0.024000 mm`, `h_m = 0.012340 mm`, `R_loop = 2.000000 mm`, `N_loops = 33`, `cycle = 152.922847 s`, **`Q_inst = 3.064434 cm³/min`**, `Q_avg = 2.032154 cm³/min` | **`passed: true`**, `chipThinningStatus: 'ok'`, `corner.status: 'straight-slot'` |
| **`Trap C1` (Uncompensated Rubbing FAIL, Servo Clamp & `D/2` Continuity)** | **(a)** BaseA2 w/ `applyRctf = false`; **(b)** BaseA1 w/ `a_e = 0.1 mm (1% D)`, `R_c = null`; **(c)** BaseA1 w/ `a_e = 5.0 mm (50% D)`, `R_c = null` | **(a)** `rctfApplied = 1.000000`, `v_f = 207.840000 mm/min`, **`h_max = 0.013022 mm < 0.015 mm`**; **(b)** `theta_e = 11.478341°`, **`rctfExact = 5.025189`**, **`rctfApplied = 3.500000`**, `v_f = 3584.000000 mm/min`, `Q_inst = 2.867200 cm³/min`; **(c)** **`theta_e = 90.000000°`**, **`rctfExact = 1.000000`**, `v_f = 1024.000000 mm/min`, `Q_inst = 40.960000 cm³/min` | **(a)** **`chipThinningStatus: 'rubbing-work-hardening-fail'`**, **`passed: false`**; **(b)** **`rctfClamped: true`**, **`'rctf-or-feed-clamped-warn'`**; **(c)** exact `1.000000` boundary |
| **`Trap C2` (Internal Corner Engagement Spike & Choke FAIL)** | BaseA1 with **(a)** `R_c = 7.5 mm` (`> 48°` Al ceiling), **(b)** `R_c = 5.1 mm` (`<= 1.05 * R_t = 5.25 mm`) | **(a)** **`theta_corner = 63.896119°`**, `k_arc = 0.333333`, **`v_f_corner = 328.265245 mm/min`** (`19.23%` of `v_f`!); **(b)** **`theta_corner = 180.000000°`**, `k_arc = 0.019608`, `v_f_corner = 6.854534 mm/min` | **(a)** **`corner.status: 'corner-peel-required-warn'`**, `passed: true`; **(b)** **`corner.status: 'corner-choke-fail'`**, **`passed: false`** |
| **Baseline B1 (`EQ-CAM-015` Nominal Ø10 mm 4F Carbide PASS)** | Haas Mini Mill, `al-6061-t6`: `D=10, d_s=10, L_f=22, L=32, z=4, a_p=8.0, a_e=1.0, f_z=0.066667 (BaseA1), N=6400, carbide` | `k_c = 1186.083200 MPa`, `F_lat = 396.258309 N`, `P_cut = 0.269900 kW`, `T = 0.402711 N·m`, `d_eff = 8.200000 mm`, `I_s = 490.873852 mm⁴`, `I_f = 221.934750 mm⁴`, **`delta_tip = 16.180403 µm`**, `taper = 6.300447 µm`, `sigma_max = 131.767843 MPa`, `SF_bend = 11.383658`; SLD @ `f_c_min = 1219.200000 Hz` (`omega_c = 7660.459527 rad/s`): **`Re[G] = -3.526111e-7 m/N`**, **`Im[G] = -7.774584e-7 m/N`**, `eps = 236.523664°`, **`b_lim_min = 7.253495 mm`**, lobe `k=0..3` troughs `[27835.19, 11036.75, 6882.92, 5000.81] RPM`, **`b_lim(6400) = 39.271815 mm`** (`margin = 4.908977×`), **`sweetSpot = 10000 RPM / 64.866840 mm`** | **`passed: true`**, `deflectionStatus: 'ok'`, `stressStatus: 'ok'`, `powerTorqueStatus: 'ok'`, `chatterStatus: 'stable-lobe-pocket'`, `frfCalibrated: false` |
| **Baseline B2 (`EQ-CAM-015` Stepped-Shank Ø3/Ø6 mm T1 Carbide PASS)** | Haas Mini Mill, `al-6061-t6`: `D=3.0, d_s=6.0, L_f=10, L=18, z=3, a_p=3.0, a_e=0.30, f_z=0.025, N=10000, carbide` | `d_eff = 2.400000 mm`, `I_s = 63.617251 mm⁴` vs **`I_f = 1.628602 mm⁴`** (`39.0625×` step!), **`delta_tip = 21.557898 µm`**, `taper = 8.416291 µm`, `sigma_shank = 55.406842 MPa` vs **`sigma_flute = 445.983105 MPa`** (`8.05×` shoulder stress!), `SF_bend = 3.363356`, **`b_lim_min = 7.568222 mm`**, `b_lim(10000) = 9.996510 mm` | **`passed: true`**, `deflectionStatus: 'near-limit-warn'`, `chatterStatus: 'unconditionally-stable'` |
| **`Trap C3` (Long-Stickout Deflection & HSS `2.857×` Fracture FAIL)** | Haas Mini Mill, `stainless-304-316l`: `D=6, d_s=6, L_f=30, L=50, z=3, a_p=15, a_e=0.9, f_z=0.035, N=3600` in **(a)** `carbide` vs **(b)** `hss` | **(a)** `k_c = 5367.951171 MPa`, `F_lat = 2132.289277 N`, **`delta_tip = 2266.408731 µm`**, `sigma_max = 4418.807013 MPa`, `SF_bend = 0.339458`; **(b)** **`delta_tip = 6475.453517 µm`** (exact ratio `600/210 = 2.857143×`!), `SF_bend = 0.192360` | **`deflectionStatus: 'tolerance-exceeded-fail'`**, **`stressStatus: 'fracture-risk-fail'`**, **`passed: false`** |
| **`Trap C4` (Regenerative Chatter FAIL & Sweet-Spot RPM Recovery)** | Haas Mini Mill, `al-6061-t6`: `D=10, d_s=10, L_f=25, L=36, z=4, a_p=5.0, a_e=5.0 (50%), f_z=0.040` at **(a)** `N = 7000 RPM` vs **(b)** `N = 10000 RPM` (`sweetSpotRpm`) | **(a)** `b_lim_min = 1.209117 mm`, **`b_lim(7000) = 1.212372 mm < 5.0 mm`** (`margin = 0.242474`), `sweetSpotRpm = 10000`; **(b)** **`b_lim(10000) = 14.678970 mm > 5.0 mm`** (`margin = 2.935794`), `delta_tip = 15.415673 µm` | **(a)** **`chatterStatus: 'chatter-unstable-fail'`**, **`passed: false`**; **(b)** **`chatterStatus: 'stable-lobe-pocket'`**, **`passed: true`**! |
| **`Trap C5` (Tormach Power/Torque Overload & Forced Resonance)** | **(a)** Tormach 1100MX (`1.5 kW / 8.0 N·m`), `stainless-304-316l`: `D=12, d_s=12, L_f=30, L=42, z=4, a_p=15, a_e=4.0, f_z=0.050, N=2500`; **(b)** Haas (`f_n=1200 Hz`), `al-6061-t6`: `D=10, d_s=10, L_f=25, L=36, z=4, a_p=6.0, a_e=1.0, f_z=0.050, N=9000` | **(a)** **`P_cut = 2.258870 kW > 1.5 kW`**, **`T_spindle = 8.628247 N·m > 8.0 N·m`**; **(b)** **`f_t = 600.000000 Hz`**, **`harmonicRatio = 2.000000`** (`2 * f_t === f_n`), `b_lim(9000) = 33.682748 mm` | **(a)** **`powerTorqueStatus: 'spindle-overload-fail'`**, **`passed: false`**; **(b)** **`forcedHarmonicWarning: true`**, `passed: true` |
| **`Trap C6` (Bridgeport Zero-G-Code DRO Guard & Tap-Test FRF Override)** | **(a)** `bridgeport-series-1`, `al-6061-t6`: `D=10, z=4, N=1800, W_slot=16, L_slot=60, a_p=5.0, a_e=1.0, h_target=0.030`; **(b)** BaseB1 w/ `customFrf = { naturalFreqHz: 1350, dampingRatio: 0.042, modalStiffnessNPerM: 1.8e7 }` | **(a)** `v_f = 360.000000 mm/min`, `Q_inst = 1.800000 cm³/min`, `fileExtension = '.md'`, **`forbiddenCncTokenCount === 0`**; **(b)** **`b_lim_min = 10.477596 mm`**, **`b_lim(6400) = 20.373805 mm`**, `sweetSpot = 7250 RPM / 49.792100 mm`, `nonCertificationDisclaimer = null` | **(a)** **`isManualDroOnly: true`**, `0` G/M tokens (`OR-04`); **(b)** **`frfCalibrated: true`**, **`sourceTag: 'owner-calibrated'`** vs default `'reference-default'` + disclaimer! |

### 5.2 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint, Vitest unit suites (`1,385 -> ~1,415+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `cam-highspeed-trochoidal` and `cam-highspeed-chatter-sld`), `29/29` `manual:audit`, `P-18` Brotli check (against `@hamilton` `A26` binding cap), and `61/61` Playwright E2E (`w30-cam-highspeed-trochoidal-sld.spec.ts` + `hover-help.spec.ts` auditing `767` entries).
- **Layer 2 (`npm run test:handson`):** New Script `33` (`33-w30-cam-highspeed-trochoidal-sld.handson.ts`, `139 -> 143` steps, `4/4 PROVED_FAIL`, `0` hooks) exercising nominal Haas Al 6061-T6 Trochoidal+SLD PASS + 3D viewport overlay (`33-01`), Corner Engagement Spike / Uncompensated Rubbing FAIL (`33-02`), Bridgeport Series I Manual DRO-Only zero-G-code sheet emission (`33-03`), and clean switch back to `'2d-contour'` + Clear Overlay (`33-04`) verifying **`0.0000%` drift on all `32/32` historical golden dirs (`01`–`32`)**!
- **Layer 3 (CI):** Live 2-vCPU `116/116` `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 38.0 min` cap) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Risks, Honest Unknowns & Proposed `ADR 042` Outline

### 6.1 Risks, Mitigations & Explicit `Unverified — needs spike` Items

1. **`P-18` Net App JS Delta & Stage 0A Headroom (`Unverified — needs spike`):** Entering Wave 30 at **`486,627 B`** (`-1,873 B` below `488,500 B` Stretch, `-3,373 B` below `490,000 B` Target, `13,373 B` reserve vs `500,000 B`; `shop-catalogs-v1.json = 1,195,827 B <= 1,260,000 B`), Option C projects **`~+3.5–5.5 KB` gross Br11 JS** across `cad.worker` + `index` (likely pushing App JS to `~490–492 KB` without Stage 0A!). *Mitigation:*
   - All `R33` contracts are 100% Stage-0A-agnostic.
   - Offload all `3` new `<select>` lists (`cam-hs-mode-select`, `cam-hs-machine-select`, `cam-hs-substrate-select`) to `shop-catalogs-v1.json` (`+0 B` prod JS).
   - Flag all `4` new static zero-init-deref constants (`HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER`) plus Wave 29 `@sjcad/leather/src/forming/` candidate tables/strings for `@hamilton`'s Stage 0A audit in `A26` (`MANDATORY` vs `SKIP`).
   - **`NO STAGE 0B REQUIRED` (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B`).**
2. **StrykerJS Wall Time & Explicit `vitest.stryker.config.ts` Allowlist (`Unverified — needs spike`):**
   - Both new modules are capped strictly at **`<= 520 LOC`** with zero OCCT imports and explicit `packages/cam/vitest.stryker.config.ts` registration in Track B, projecting **`~8–14 min`** each on 2-vCPU CI (strictly `<= 25 min` per-shard budget and well below `38.0 min` cap; live fleet max `cam-backplot-b = 27.00 min <= 33.0 min` watch -> `0` urgent splits).
3. **`Q-01` `@sjcad/leather 45% -> 47%` Ratchet & `Q-04` `10`-Group Watch (Binding Verdicts Deferred to `@hamilton` `A26`):**
   - Live `49312649510` data shows `@sjcad/leather = 49.39%` (`killed`-only `47.7876%`, `M/TO = 1.49×` @ `47%`), cleanly supporting `45% -> 47%` (`60 / 50 / 47 / 65 / 64 / 47`).
   - Live `Q-04` warm lint is `10.04 s` bench / `10.10 s` warm (`624` files / `10` groups); Wave 30 adds `~8` files (`domain-cam 51 -> 56`, well off critical path `kernel-src-and-scripts 74`), projecting `~10.15–10.25 s < 10.60 s` watch -> recommend **HOLD `10` groups** subject to `@hamilton` `A26` lock.
4. **Uncalibrated Spindle FRF & Kienzle Shop Variance (`TODO-OWNER`):** Reference modal FRF values (`1200/950/650 Hz`, `15/8/6 N/µm`) vary significantly with toolholder (ER20 vs hydraulic/shrink-fit), drawbar tension, and quill extension. *Mitigation:* Strict Zero-Fabrication tagging (`sourceTag: 'reference-default'`, `frfCalibrated: false`, `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER`) with drop-in tap-test `customFrf` override (`sourceTag: 'owner-calibrated'`).
5. **License & Security Hygiene:** **100% Clean** — classical Altintas-Budak/Kienzle/Euler-Bernoulli physics, zero proprietary CAM IP, zero GPLv3 specimens, zero licensed ISO/NIHS/DIN tables, zero DOM/Three.js/storage imports in `packages/cam/**`.

### 6.2 Proposed `ADR 042` Outline (For `@adams`)

- **Title:** `ADR 042 — Wave 30 (v1.19.0) Architecture: [Stage 0A per A26], NO STAGE 0B (+0 B Frozen WASM), Option C (@sjcad/cam) High-Speed Trochoidal Slot Milling & RCTF (EQ-CAM-014), Stepped-Shank Endmill Deflection & Altintas-Budak Chatter SLD (EQ-CAM-015, Trap C1–C6), @sjcad/leather Q-01 Floor Ratchet (45% -> 47%, 60/50/47/65/64/47), 114 -> 116 Shards, Q-04 10-Group Hold, 52 -> 52 Worker RPCs & Zero-Drift CamPanel Integration`
- **§1 Context & Vertical Rotation:** Locks `W27 Machinery -> W28 Horology -> W29 Leather -> W30 CAM/Machinery (Owner Rank #2)` lifting `@sjcad/cam` off the fleet's lowest `Q-01` score (`48.89%`) while ratcheting `@sjcad/leather` (`45% -> 47%`).
- **§2 Binding `A26` / `H26` Metrology & Stage 0A/0B Verdicts:** Locks Hamilton's Stage 0A verdict, `NO STAGE 0B` (`+0 B` frozen `5.18.6-sjcad.3`), `P-18`/`P-01`/`P-11` cap ladder, `Q-01` `60/50/47/65/64/47`, and `Q-04` `10`-group hold.
- **§3 Phased Execution & Disjoint Ownership (`Track A ∩ Track B = ∅`):**
  - `[Conditional per A26]` Sequential Stage 0A (`P-18` reclamation),
  - Phase 30A Track A (`@sjcad/leather` `45% -> 47%` `Q-01` ratchet + `Q-04` hold),
  - Phase 30A Track B (unbarreled `packages/cam/src/highspeed/{trochoidal-slot-rctf,deflection-and-chatter-sld,index}.ts` + pure-TS tests + explicit `packages/cam/vitest.stryker.config.ts` include, `+0 B` App JS),
  - Phase 30B Track C (`packages/cam/src/index.ts`, `114 -> 116` `Q-01` shards, `52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `[hidden]` `cam-highspeed-controls`, `OR-14` `758 -> 767` / `33`, `OR-18` `83 -> 85` `"1.19.0"`, E2E `60 -> 61`, Layer 2 Script `33` `139 -> 143`, `32/32` historical goldens untouched),
  - Wave 30 Stage Close (`1.18.0 -> 1.19.0` uniform bump & Dual `@jay` + `@hamilton` Certification).
- **§4 Deferred Wave 31 Queue:** Option B (`@sjcad/assembly`, Owner Vertical Rank #2: Helical Compression/Torsion Spring & Belleville Disc-Spring Fatigue / Buckling Bench) paired with Wave 31 `@sjcad/cam` `47% -> 49%` `Q-01` floor ratchet.
