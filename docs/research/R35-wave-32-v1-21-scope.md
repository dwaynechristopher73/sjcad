# R35 — Wave 32 (`v1.21.0`) Research Specification: Option A (`@sjcad/leather`) — Zipper-Channel & Curved-Corner Tape Mechanics (`EQ-LEATH-018`) and Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-019`, `Trap L17`–`Trap L22`), Mandatory Stage 0A (`P-18 = 488,476 B`, `W32-R1a` `96 -> 98`) & `NO STAGE 0B`, `@sjcad/assembly` `Q-01` Upward Floor Ratchet (`64% -> 67%`, `71.48%` Live CI) & `119 -> 121` Shards (`131 -> 133` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `StudioDrawer` UI (`34/34` Historical Goldens Untouched), `OR-14` (`777 -> 787` / `33`), and `OR-18` Manual Sync (`87 -> 89` `EQ-*`, `"1.21.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-15`
- **Target Release:** **Wave 32 (`v1.21.0`, proposed `ADR 044`)** — branched cleanly off `origin/main` `881a735` (annotated tag **`v1.20.0`**, integrated code `ceda0ed` + uniform `1.19.0 -> 1.20.0` version bump `4c0fd03` + Wave 31 Stage Close `bf63eff`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `leather` precision profile `5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #1: Leathercraft — closing **`LG-3`** gusseted bag / dopp kit & **`LG-2`** zip-around wallet, bridging **`MG-4`** in-house cast brass/stainless D-rings & sliders, and protecting IN-USE **Cobra Class 4** [`22.2 mm` / `7/8 in` max sewn stack], `20T`/`40T` Herman Schwabe clickers, and LightBurn CO₂ laser; `OR-01`, `OR-02`, `OR-11`, `OR-14`, `OR-17`, `OR-18`)*, [`ADR 006`](../decisions/006-surfacing-and-leathercraft.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 041`](../decisions/041-wave-29-v1-18-architecture.md) *(Wave 29 Option A `@sjcad/leather` Wet-Molding & Seam-Balance `[hidden]` `StudioDrawer` mount precedent)*, [`ADR 043`](../decisions/043-wave-31-v1-20-architecture.md) *(Wave 31 `v1.20.0` baseline & explicit §5 item 4 queue of Option A for Wave 32)*, [`R34`](R34-wave-31-v1-20-scope.md), [`SCORECARD.md`](../benchmarks/SCORECARD.md), and [`2026-12-15-ceda0ed-summary.json`](../benchmarks/mutation/2026-12-15-ceda0ed-summary.json) *(live 2-vCPU CI `119/119` `Q-01` benchmark, run `49560975126`)*
- **Coordination Dependency:** Synchronized 100% with Alexander Hamilton's (`@hamilton`) live post-`v1.20.0` metrology & headroom audit (**`A28`** / Binding Brief **`H28`**) and John Adams' (`@adams`) architecture lock (**`ADR 044`** & `WAVE-32-MANIFEST.md`). Live `v1.20.0` App JS sits at **`488,476 B`** (`11,524 B` reserve vs `500,000 B`, only `-1,524 B` below the `490,000 B` Target), locking **`MANDATORY STAGE 0A REQUIRED`** (`W32-R1a` `96 -> 98` harvesting Wave 31's `SPRING_WIRE_MATERIAL_CATALOG` & `BELLEVILLE_MATERIAL_CATALOG` [`2,727 B` raw; rejecting tree-shaken `SPRING_BENCH_PRESETS` and declining marginal `SPRING_BUCKLING_FIXITY_ALPHA`], proactive `shop-catalogs-worker-v1.json 1,050,000 -> 1,150,000 B` & canonical `1,400,000 -> 1,450,000 B` cap harmonization holding `main <= 650,000 B`, cold worker/UI compaction to `<= 484,000 B` Hard Cap, `@sjcad/assembly` `Q-01` floor locked at **`64% -> 67%`**, and `Q-04` `10`-group hold). All TypeScript interfaces, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean first-principles geometry, kinematics, and structural mechanics** (curved-beam neutral-axis kinematics, cylindrical wrap/arch strain, projected bearing stress, net-section perforation tear-out, thread-shear capacity). **Zero** copyrighted YKK/Riri/Buckleguy/tannery tables, **zero** GPLv3 specimens, **zero** external npm dependencies. All nominal zipper gauge envelopes (`#3`/`#5`/`#8`/`#10`) and Cobra Class 4 presser-foot defaults carry `sourceTag: 'reference-default'` with explicit `'owner-measured'` caliper override support (`TODO-OWNER` shop-measurement hooks).
- **Status:** **COMPLETE & EMPIRICALLY VERIFIED AGAINST LIVE `v1.20.0` (`881a735`) — READY FOR `@hamilton` (`A28` / Brief `H28`) & `@adams` (`ADR 044` + `WAVE-32-MANIFEST.md`)**

---

## 1. Executive Recommendation, Verified `v1.20.0` Ground-Truth Audit & Vertical Rotation Lock

### 1.1 Verified `v1.20.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w32-plan`)

Every baseline counter, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/tmp/sjcad-w32-plan` files (`HEAD = origin/main = 881a735`, branch `docs/plan-wave-32`, annotated tag `v1.20.0`, integrated code `ceda0ed`, uniform version bump `4c0fd03`, Stage Close `bf63eff`):

| Dimension | Verified `v1.20.0` (`881a735` / `ceda0ed` / `4c0fd03`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.19.0` (`f6eb016`) | `docs/handoffs/CURRENT-STATE.md:18`, `docs/benchmarks/SCORECARD.md:9-13` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`488,476 B <= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`0 B` diff vs C `libbrotlienc.so.1`, **`11,524 B` reserve** vs `500,000 B`, only `-1,524 B` below Target across `3` `.js` assets: `cad.worker-DSZxLs48.js 337,713 B`, `index--Z0QClmi.js 127,890 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,326,415 B <= 1,400,000 B`** (`120` top-level keys, `96` `W15_STATIC_TABLE_SPECS`, emitted Option 1 role-split `dist/knowledge/shop-catalogs-main-v1.json = 598,982 B <= 650,000 B` & `worker = 1,010,220 B <= 1,050,000 B`, `0` rogue keys, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,767 B <= 2,850 B < 5,000 B`; **`P-01 = 347.565 ms <= 360 ms` Stretch** (`p95 352.223 ms`, `-32.175 ms` vs `v1.19.0`!) | `docs/handoffs/CURRENT-STATE.md:13,18`, `docs/benchmarks/SCORECARD.md:113,130`, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 436.786 ms <= 475.0 ms`; `P-09 = 2,854.77 fps`; `P-10 = 98.14 fps`; paired **`P-11 = 0.375 ms`** native Wayland `auto` (`<= 0.60 ms` Target) / **`1.01 ms`** default XWayland bench (`<= 1.25 ms` Env, `+0.635 ms` pure XWayland floor); `P-12 = 0.125 GB`; `P-13 = 0`; `P-16 = 0.702 ms`; `P-17 = 0`; `S-05 = 2.717 ms`, `S-06 = 5.951 ms` | `docs/handoffs/CURRENT-STATE.md:18`, `docs/benchmarks/SCORECARD.md:49-50,119-129` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,434 / 1,434`** Vitest (`235` files: `kernel 64/415`, `interchange 37/162`, **`leather 30/178`**, `horology 22/96`, `assembly 13/71`, `cam 20/127`, `app 49/385`); Combined Headless **`91.10%`** lines / `82.42%` branches / `96.21%` funcs (**`@sjcad/leather 92.76%`**, `@sjcad/assembly 93.74%`); `@sjcad/app` Tier-A **`94.88%`** / `86.24%` / `88.57%` | `docs/handoffs/CURRENT-STATE.md:10,15`, `docs/benchmarks/SCORECARD.md:139` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`62 / 62`** Playwright E2E tests across **`40` `.spec.ts` files** (`0` errors); **`147 / 147`** Layer 2 hands-on steps across **`34 / 34`** scripts (`01`–`34`, Script `34` `4/4 PROVED_FAIL`, `maxDiff = 0.1739% <= 0.50%`, `98/147` exact `0 px`, `33/33` historical golden dirs untouched in Wave 31) | `docs/handoffs/CURRENT-STATE.md:11-12`, live directory count of `packages/app/e2e/*.spec.ts` (`40`) & `packages/app/handson/scripts/*.handson.ts` (`34`) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`640`** linted files / **`10`** disjoint groups (`scripts/run-lint.mjs:22,42,146`) in **`10.10 s`** bench (`10,098 ms`) / **`10.09 s`** cold / **`9.94 s`** warm (`< 10.60 s` watch / `< 10.80 s` target); **`domain-leather`** currently holds strictly **`85` linted `.ts` files** (`55` `src/` + `30` `tests/`; the `2` root `vitest*.config.ts` files are excluded by `eslint.config.mjs`, giving `87` raw `.ts` files in `packages/leather`) | `scripts/run-lint.mjs:42-43,146`, `docs/handoffs/CURRENT-STATE.md:14`, live walk of `packages/leather/{src,tests}/**` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49560975126`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49560975126) @ `ceda0ed`: **`119 / 119`** PASS attempt 1, **`131`** pure modules (`114` Ph. 2A + `17` Ph. 1), **`20`** split files, **`107,601`** mutants, **`0`** `RuntimeError`s, **`119/119` non-zero `shardStats`**, combined **`55.34%`** (`+0.56 pp`), floors **`60 / 50 / 47 / 65 / 64 / 49`**: `kernel 60.62%` (`31` shards), `interchange 51.66%` (`25`), **`leather 49.39%` (`23` shards — LOWEST in fleet, `3rd` zero-drift CI run, `8,413 K / 282 TO / 7,452 S / 1,458 NC`, `kOnly 47.7876%`, break `47%`, slowest `leather-patterns-schema-seam = 1,489 s [24.82 min]`)**, `horology 67.60%` (`6`), **`assembly 71.48%` (`+4.29 pp`!, `8` shards, `4,974 K / 132 TO / 1,590 S / 447 NC`, `kOnly 69.6346%`, `TO% = 1.8480%`, `M/TO = 2.43×` @ `67%` / `1.88×` @ `68%`, global max shard `assembly-schema-se3 = 1,510 s [25.17 min] <= 33.0 min` watch!)**, `cam 51.88%` (`26` shards, split `cam-millturn-cy-{a,b} = 12.45 / 15.52 min`) | `docs/benchmarks/mutation/2026-12-15-ceda0ed-summary.json`, `docs/handoffs/CURRENT-STATE.md:16`, `packages/assembly/stryker.config.json:32`, `packages/leather/stryker.config.json:59`, `.github/workflows/mutation.yml:1,12,426-435,756`, `scripts/run-mutation-summary.mjs:115-116,145-146`, `packages/kernel/tests/w11-group-q-tools.test.ts:544-545,633,723-784,979,1627,1832-1897` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1791-2063`), incl. `BUILD_LEATHER_PATTERN` (`L1869`) -> `LEATHER_PATTERN_BUILT` (`L2163`); **`777`** `OR-14` entries / **`33`** prefixes in **`packages/app/public/knowledge/hover-help-v1.json`** (`57` `leather-*` entries, **`0` `leather-closure-*`**); **`87`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`17` leather: **`EQ-LEATH-001`..`EQ-LEATH-017`** in **`docs/manual/03-leathercraft-and-surface-unrolling.md`** [`251 L`, `## 1`–`## 7`], `"platformVersion": "1.20.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`30 / 30`** `manual:audit` (`dist/manual.html = 555,308 B`) | `packages/app/src/worker/protocol.ts:166-173,368-411,1791-2164`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/03-leathercraft-and-surface-unrolling.md`, `packages/app/tests/manual-science-audit.test.ts:462,466`, `packages/app/tests/w31-assembly-springs-belleville.test.ts:190` |
| **Empirical `@sjcad/leather` Zero-Duplication, `TS2308` & Stryker Auto-Glob Audit** | Direct walk of all **`55` source files (`31` transitive barrel files, `552` root-barreled exports, `611` total exports across `packages/leather/src/**`)** confirmed: (1) zero existing zipper-channel/curved-corner tape kinematics or rolled-handle/D-ring Box-X chape mechanics anywhere in the 6 headless packages; (2) **CRITICAL LIVE `TS2308` CATCH:** `COBRA_CLASS_4_MAX_STACK_MM = 22.2` ALREADY exists at `packages/leather/src/dfm/leather-dfm.ts:79` (re-exported via `dfm/index.ts:40`), so Engine 2 imports it directly without re-exporting, proving **`0` `TS2308` collisions across all `44` proposed new exports (`20` + `24`) vs all `552` root-barreled (`596` total) and all `611` all-src exports (`655` total)**; (3) **`packages/leather/vitest.stryker.config.ts:12`** uses auto-glob **`include: ['tests/**/*.test.ts']`** -> **`0` edits needed in Track B**! | Live Python 3 AST/regex walk of `packages/leather/src/**`, `packages/leather/src/dfm/leather-dfm.ts:79`, `packages/leather/vitest.stryker.config.ts:12` |

---

### 1.2 Single Executive Recommendation

**Lock Option A (`@sjcad/leather` — Owner Vertical Rank #1, idle since Wave 29 `v1.18.0`, explicitly queued #1 by [`ADR 043`](../decisions/043-wave-31-v1-20-architecture.md) §5 item 4): Zipper-Channel & Curved-Corner Tape Mechanics (`EQ-LEATH-018`) and Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-019`, `Trap L17`–`Trap L22`)** as Wave 32 (`v1.21.0`)'s sole flagship vertical, implemented as **two cohesive pure-TypeScript headless engineering modules** in an unbarreled subfolder `packages/leather/src/closures/` (each `<= 520 LOC`, `0` OCCT-WASM / DOM / Three.js / browser-storage imports, `P-13 = 0`, `leather` precision profile `5e-2 mm` B-Rep / `1e-4 mm` solver, canonical Z-up `mm`):

1. **`packages/leather/src/closures/zipper-channel-and-corners.ts` (`EQ-LEATH-018`, `Q-01` shard `leather-closures-zipper`, `<= 520 LOC`, `20` exports):**
   - **Recessed Zipper-Window, Feasible Stitch Corridor & Cobra Class 4 Presser-Foot Guard (`Trap L17`):** Exact recessed window opening $h_{\text{win}} = w_t + 2 c_{\text{win}}$, stitch offset $y_{\text{stitch}} = h_{\text{win}}/2 + m_{\text{win}}$, tape engagement $e_{\text{tape}} = w_{\text{tape}}/2 - y_{\text{stitch}}$, IN-USE **Cobra Class 4** narrow zipper foot (`3.2 mm`) vs standard harness foot (`5.0 mm`) lateral teeth clearance (`c_foot = c_win + m_win >= w_foot + 0.5`), feasible stitch corridor $[y_{\text{stitch,min}}, y_{\text{stitch,max}}]$ with explicit corridor-collapse warning when $y_{\text{stitch,min}} > y_{\text{stitch,max}}$, and **`sliderWindowClearanceMm = h_win - w_slider`** non-blocking advisory warning when `< 0` (`#3`/`#5` clear at `+1.00`/`+0.30 mm`; `#8`/`#10` rub at `-0.40`/`-1.50 mm`, preserving `Trap L18(b)` `passed: true`).
   - **Curved Zip-Around Corner Teeth-Jam & Inner Woven-Tape Buckling (`Trap L18`):** Exact straight nominal gap $g_0 = p_t - L_{\text{tooth}}$, curved inner inter-tooth gap $g_{\text{in}} = g_0 - p_t w_t / (2 R_z)$, hard-jam / safe-teeth / inner-tape-collapse / smooth-tape critical radii ($R_{z,\text{hard-jam}}, R_{z,\min,\text{teeth}}, R_{z,\text{collapse}}, R_{z,\text{smooth}}$), inner woven-tape compressive strain $\varepsilon_{\text{tape,in}}$ & excess arc $\Delta L_{\text{tape,in}}$, proving independent reachability of BOTH `'teeth-jam-fail'` (`Trap L18a` `#8` metal @ `12 mm`) and `'inner-tape-collapse-fail'` (`Trap L18a-coil` `#3` coil @ `11 mm`).
   - **Slider Parking Clearance & 180° Neutral-Axis End-Tab Fold (`Trap L19`):** Slider parking length $L_{\text{park}} = L_{\text{slider}} + c_{\text{stop}}$, usable opening $L_{\text{usable}} = L_{\text{open}} - L_{\text{park}}$, and skived 180° folded end-tab chape allowance $\Delta L_{\text{tab,fold}} = \pi(t_{\text{chain}}/2 + k_{\text{tab}} t_{\text{tab,fold}})$.
   - **2 Cut-Ready `LeatherPattern2D` Outputs (`recessedZipperPanel`, `zipperEndTabChape`):** CCW outer `cutContour`, CW interior window hole (`cutHoles[0]`), `stitchLines` (`'stitch'`), `foldCreases` (`'crease'`), `skivingZones` (`'score'`), `alignmentNotches` (`'construction'`), `DFM-L04` `co2LaserSafe` interlock (`classifyNonLaserableMaterial`), `computePatternCuttingRuleMm()`, and `K-08 3×` LF-only zero-timestamp Markdown/JSON emitters.
2. **`packages/leather/src/closures/rolled-handle-and-anchor.ts` (`EQ-LEATH-019`, `Q-01` shard `leather-closures-handle-anchor`, `<= 520 LOC`, `24` exports):**
   - **Rolled-Handle Core-Wrap Neutral-Axis Blank, Outer-Grain Strain & Arch-Bend Buckling (`Trap L20`):** Neutral-axis wrap width $W_{\text{core,wrap}} = \pi(d_c + 2 k_w t_w)$, blank width $W_{\text{handle,blank}} = W_{\text{core,wrap}} + 2(m_s + w_e)$ with strictly positive `flangeEdgeMarginMm > 0` hard throw, neutral-axis width penalty $\Delta W_{\text{na}} = 2\pi k_w t_w$, outer-grain wrap strain $\varepsilon_{\text{wrap,grain}}$ (`Trap L20a`), Cobra Class 4 cord-foot flange clearance ($m_s \ge w_{\text{foot,cord}} + 0.5$), and curved handle arch underside compression $\varepsilon_{\text{arch,in}} = -D_{\text{out}} / (2 R_{\text{arch}}) \times 100\%$ (`Trap L20b`) + advisory arc-length warning if $L_{\text{handle}} < R_{\text{arch}}\theta_{\text{arch,rad}}$.
   - **D-Ring / Cast Hardware Folded Chape Wrap, Bar Bearing Crush & Box-X Structural Load Path vs Top-Row "Postage-Stamp" Perforation (`Trap L21`–`Trap L22`):** Lateral hardware bar fit $\Delta W_{\text{bar}} = W_{\text{bar,in}} - W_{\text{chape}}$ (`Trap L21b`), 180° neutral-axis bar wrap $L_{\text{bar,wrap}} = \pi(d_{\text{bar}}/2 + k_{\text{chape}} t_{\text{fold}})$, projected leather bar-bearing stress $\sigma_{\text{bear}} = F_{\text{load}}/(W_{\text{chape}} d_{\text{bar}})$ (`Trap L21a`), fold-crest tensile capacity $F_{\text{cap,fold}} = 2 W_{\text{chape}} t_{\text{fold}} \sigma_{u,\text{leather}}$ (`Trap L22b-1`), JS `Math.round` stitch-segment counts across `'box-x'`, `'box-only'`, and `'double-bar'` (`Trap L22b-2`), clamped **`topRowPerforationRatio = Math.min(1.0, (n_row * d_hole) / W_chape)`** (`Trap L22a` $\phi_{\text{perf}} \ge 0.45$ postage-stamp fail), conservative **eccentric loaded-face-ply peel tear-out** net-section leather capacity $F_{\text{cap,leather}} = W_{\text{net}} t_{\text{chape}} \sigma_{u,\text{leather}}$, composed two-tier `boxHeightMm` guard (hard throw `> min(L_anc, L_ret)` + advisory warn `> min(L_anc, L_ret) - 2.0`), and Cobra Class 4 `t_chape + t_fold > 22.2 mm` sewn-stack advisory warning (reusing canonical `COBRA_CLASS_4_MAX_STACK_MM` from `../dfm/leather-dfm.js:79`!).
   - **2 Cut-Ready `LeatherPattern2D` Outputs (`rolledHandleWrapBlank`, `dRingAnchorChape`) + Unified Workbench (`buildLeatherClosureWorkbench`):** Emits `2` or `4` patterns ready for LightBurn 1:1 `mm` SVG (`<= 1e-4 mm`), AC1009/AC1015 DXF, `OR-02`/`OR-11` zero-kerf clicker-die DXF (preserving Zero-Fabrication `tonnageStatus: 'unknown_factor'`), HPGL/PLT (`40 plu/mm`), and `L-04` Hide Nesting, plus `DFM-L04` `co2LaserBlocked` (non-falsifying geometric `passed`) and `K-08 3×` LF-only zero-timestamp Markdown/JSON calculation sheets.
3. **Zero-Drift Contextual `StudioDrawer` Integration (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Extend `LeatherStudioTemplateKind` (`protocol.ts:166-173`) with `'closure-handle-anchor'` and add optional `closure?` / `closureReport?` on existing `BUILD_LEATHER_PATTERN` (`L1869`) -> `LEATHER_PATTERN_BUILT` (`L2163`). Mount `[hidden]` `this.#closureControlsBox` (`leather-closure-controls`) in `StudioDrawer` right after `this.#formingControlsBox` (`studio-drawer.ts:851`), preserving `isProd` (`L1971`) & `isForm` (`L1975`) verbatim, guaranteeing **`0.0000%` pixel drift across ALL `34/34` historical golden directories (`01`–`34`)**.

---

### 1.3 Wave 32 (`v1.21.0`) Vertical Rotation & Multi-Wave Sequencing (`W32 Option A -> W33 Option D`)

| Selection Axis | **Option A (`@sjcad/leather`, Owner Rank #1): Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X** *(SELECTED — Wave 32 `v1.21.0`)* | **Option D (`@sjcad/horology`, Owner Rank #3): Chronograph Column-Wheel/Clutch/Heart-Cam & Calendar Jumper/Quickset** *(Queued — Wave 33 `v1.22.0`)* |
| :--- | :--- | :--- |
| **Owner Rank & `ADR 043` §5 (Item 4) Charter** | **Owner Vertical Rank #1**; idle since **Wave 29 (`v1.18.0`)**; explicitly queued **#1 for Wave 32 (`v1.21.0`)** by `ADR 043` §5 item 4 (`W29 Leather -> W30 CAM -> W31 Assembly -> W32 Leather -> W33 Horology`). | Owner Vertical Rank #3; explicitly queued **#2 for Wave 33 (`v1.22.0`)** behind Option A. |
| **`Q-01` Fleet Ratchet Synergy (`49560975126`)** | **`@sjcad/leather` (`49.39%`, `23` shards) is the LOWEST-scoring package in the entire 6-package fleet!** Expanding `23 -> 25` shards (`>= 80–90%` local Stryker) lifts `@sjcad/leather` above `~51.5%`, unlocking a Wave 33 `47% -> 49%` (`+2 pp`) floor ratchet so all `6/6` floors reach `>= 49%` while Wave 32 Track A captures Wave 31's `@sjcad/assembly` surge (`71.48%`, `64% -> 67%`/`68%`)! | `@sjcad/horology` (`67.60%`, `65%` floor) is already `#2` highest in the fleet; pushing `67.60% -> ~72%` in Wave 33 cleanly unlocks a Wave 34 `65% -> 70%` ratchet. |
| **`Q-04` ESLint Group Balance (`10` Groups Held)** | Advances `domain-leather` **`85 -> 90` linted files** (`<= domain-interchange` `92`!), giving `domain-horology-asm` (`83` files post-W31) a clean 1-wave breather so `10` lint groups hold comfortably (`640 -> 648` total files, `0` edits to `scripts/run-lint.mjs`). | Shipping Option D immediately after W31 Option B would push `domain-horology-asm` back-to-back **`78 -> 83 -> 88`**, accelerating the `>= 88–90` ESLint group split & `scripts/run-lint.mjs:146` concurrency-cap lift by a full wave. |
| **Physical Shop & Golden Project Value** | Directly closes **`LG-3`** (gusseted dopp kit / rolled-handle bag), **`LG-2`** (zip-around wallet corners), and **`MG-4`** (in-house cast brass/stainless D-rings & sliders), feeding IN-USE Cobra Class 4, `20T`/`40T` Herman Schwabe clickers, and LightBurn CO₂ laser. | Elevates **`HG-3`** chronograph/calendar complications in Wave 33 once `@sjcad/leather` floor & Option 1 Role-Split worker headroom settle. |
| **Worker / RPC / Zero-Drift Hygiene** | `+0 B` frozen WASM, `52 -> 52` RPCs, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0` extra WebGL draw calls, `0.0000%` drift on `34/34` goldens, auto-glob `vitest.stryker.config.ts:12` (`0` edits in Track B). | Clean `HorologyPanel` `[hidden]` mount, heavier complication preset catalog better staged in Wave 33. |
| **Verdict** | **SELECTED — Wave 32 (`v1.21.0`, `ADR 044`)** | **Queued — Wave 33 (`v1.22.0`, `ADR 045`)** |

---

## 2. Implementation Candidate Matrix, Zero-Duplication Audit & Zero-Drift Proof

### 2.1 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/{kernel,interchange,leather,horology,assembly,cam}/src/**` inside `/tmp/sjcad-w32-plan` (`881a735`) confirms **zero existing zipper-channel/curved-corner tape mechanics or rolled-handle/D-ring Box-X chape structural mechanics** anywhere in SJ Cad, while identifying **6 exact canonical helpers to reuse rather than duplicate**:

| Package / File | Existing Capability | Exact Reuse / Separation (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/leather` (`dfm/leather-dfm.ts:79`) | Exports `COBRA_CLASS_4_MAX_STACK_MM = 22.2` (`7/8 in` max sewn stack). | **IMPORT DIRECTLY** in `rolled-handle-and-anchor.ts` for the sewn chape stack advisory warning (`t_chape + t_fold > 22.2 mm`); **do NOT re-export** (eliminates `TS2308`!). |
| `@sjcad/leather` (`patterns/specialty-construction.ts:82`, `specialty-cutlist.ts`) | `classifyNonLaserableMaterial(text)` (`DFM-L04` PVC/vinyl/chrome-tan check) and `computePatternCuttingRuleMm(pattern)` (`OR-02`/`OR-11` clicker-die rule length). | **IMPORT DIRECTLY** in `closures/` — identical `DFM-L04` & clicker-rule contract as Wave 29 `forming/wet-molding-tooling.ts:16-17`. |
| `@sjcad/leather` (`patterns/pattern-schema.ts`, `stitch-line.ts`) | `LeatherPattern2D`, `DEFAULT_LEATHER_LAYER_MAPPING` (`cut`, `stitch`, `score`, `construction`, `crease`), and `generateStitchLine()`. | **IMPORT DIRECTLY** to emit 100% schema-conforming `LeatherPattern2D` objects for SVG/DXF/Clicker-Die/HPGL/`L-04` Nesting. |
| `@sjcad/leather` (`forming/gusset-darts-and-seam-balance.ts`) | `EQ-LEATH-017` turned-bag corner darts, piping cord wrap, and lockstitch vs saddle-stitch seam tension balance. | Orthogonal: models gusset turning & seam knot centering, NOT recessed zipper-window corridors, curved zipper-teeth inter-tooth jam/woven-tape buckling, rolled-handle core wrap/arch bend, or D-ring Box-X chape bearing/perforation tear-out. |
| `@sjcad/interchange` | `ensurePolygonWinding`, `exportLightburnSvg`, `exportAc1015Dxf`, `exportClickerDieDxf`, `exportHpgl`. | **IMPORT `ensurePolygonWinding` DIRECTLY** in `closures/`; `cad.worker.ts` feeds all `4` `LeatherPattern2D` outputs through existing Tier-1 exporters (`<= 1e-4 mm` parity, `0` new export code). |
| `@sjcad/{kernel,horology,assembly,cam}` | 3D B-Rep, horology, industrial mechanisms/springs, CNC CAM. | Zero leather hardware closure or carry-handle mechanics; `0` OCCT calls (`P-13 = 0`). |

### 2.2 Candidate Implementation Evaluation Matrix

| Evaluation Criterion | **Candidate 1 (RECOMMENDED): Pure-TS `@sjcad/leather/src/closures/` + `StudioDrawer` Contextual Mount** | Candidate 2: 3D OCCT-WASM Swept Zipper-Teeth & Folded-Handle B-Rep | Candidate 3: Third-Party npm / Vendor Hardware Table Pack |
| :--- | :--- | :--- | :--- |
| **Local-First Worker & `P-13`** | Dedicated Web Worker, `0` OCCT calls (`P-13 = 0`), `< 1 ms` evaluation | Heavy 3D tooth array & swept tube B-Rep (`> 400 ms`), high WASM heap pressure | Unverified worker/ESM hygiene |
| **6-Package Headless Boundary (`ADR 012`)** | Native `@sjcad/leather` (`0` DOM/Three.js/OCCT imports) | Leaks OCCT into pure leathercraft pattern synthesis | External dep breaks self-contained `OR-18` audit |
| **`P-18` JS / WASM Impact** | **`+0 B` frozen WASM (`4,633,543 B`, `NO STAGE 0B`)**; modest pure-TS worker+UI Br11 JS delta (covered by Mandatory Stage 0A per `@hamilton` `A28`) | Huge WASM/GPU payload & new RPCs | Bloats bundle (`+20–60 KB`) |
| **Precision & Shop Output Fidelity** | Exact IEEE-754 analytical kinematics (`<= 1e-6` analytical, `<= 1e-4 mm` 1:1 `LeatherPattern2D` SVG/DXF/Clicker-Die/HPGL/`L-04` parity) | 3D mesh alone emits no Cobra Class 4 presser-foot guard, no curved teeth-jam radius, no Box-X perforation tear-out SF | Often lacks neutral-axis fold allowance or Cobra Class 4 foot clearances |
| **License & IP Hygiene** | **100% clean** first-principles geometry + generic textbook metric `reference-default` envelopes (`0` YKK/Riri/Buckleguy copyrighted tables) | Clean, but wrong abstraction | Proprietary vendor catalogs risk license contamination |
| **UI Drift & Integration Risk** | `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`; `52 -> 52` RPCs; `0.0000%` drift on `34/34` goldens | Requires viewport meshes + new RPCs | Unaligned UI state |

### 2.3 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift `StudioDrawer` Mount (`34 / 34` Historical Goldens Locked)

Direct codebase audit inside `/tmp/sjcad-w32-plan` (`v1.20.0`, `881a735`) proves Option A requires **`0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css`** and guarantees **`0.0000%` pixel drift across ALL `34 / 34` historical golden scripts (`01`–`34`)**:

1. **Opaque Worker Pass-Through (`main.ts:2063-2066,2324`, `cad-client.ts:498-499`):**
   - `main.ts:2063` (`runBuildLeatherPattern(params: LeatherPatternRequestParams, recordHistory: boolean)`) and `main.ts:2324` (`onBuildLeatherPattern: (params) => runBuildLeatherPattern(params, true)`) forward `LeatherPatternRequestParams` and handle `LeatherPatternResultPayload` opaquely without inspecting `params.kind === 'closure-handle-anchor'`, `params.closure`, or `result.closureReport`.
   - `cad-client.ts:498-499` (`buildLeatherPattern(params)`) dispatches `BUILD_LEATHER_PATTERN` and resolves `LEATHER_PATTERN_BUILT` opaquely.
   - Therefore **`main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css` require `0` lines edited**, emitting **`0` extra WebGL draw calls** and **`P-13 = 0`**.
2. **Exhaustive Audit of ALL `34 / 34` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **exactly `10` of `34` historical scripts** open `studio-drawer` (`07`, `08`, `09`, `13`, `14`, `15`, `16`, `26`, `29`, `32`), of which **only `5`** touch `leather-template-select` (`07-m4-studio-params-export`, `15-w12-realism-and-leather-knowledge`, `26-w23-leather-specialty-construction`, `29-w26-leather-production-studio`, `32-w29-leather-forming-seam-studio`) and **none** ever select `'closure-handle-anchor'`. All other `24` scripts never open `studio-drawer`.
   - Mounting `this.#closureControlsBox` (`createFieldGroup('studio-specialty-box', 'leather-closure-controls', ...)`, initialized `.hidden = true`) immediately after `this.#formingControlsBox` (`studio-drawer.ts:851` & `L984`), toggled ONLY when `kind === 'closure-handle-anchor'`, guarantees **`0.0000%` pixel drift across ALL `34/34` historical golden directories (`01`–`34`)** while reusing `.studio-specialty-box` verbatim (`0` CSS edits!).
3. **Verified Cross-Wave Regression Guards (Exact Live `v1.20.0` Line Anchors):**
   - **`packages/app/src/ui/studio-drawer.ts:1971-1978` (`w26-leather-production-studio.test.ts:92-93`, `w29-leather-forming-seam-studio.test.ts:91-94`):** Track C **MUST** preserve BOTH `const isProd = kind === 'production-grading-lacing';` / `this.#productionControlsBox.hidden = !isProd;` (`L1971-1972`) AND `const isForm = kind === 'forming-mold-seam';` / `this.#formingControlsBox.hidden = !isForm;` (`L1975-1976`) **verbatim**, appending `const isClosure = kind === 'closure-handle-anchor';` immediately after `L1978`!
   - **`packages/app/tests/w31-assembly-springs-belleville.test.ts:190` (CRITICAL LIVE CATCH):** Live `L190` asserts exact **`expect(entryKeys).toHaveLength(777);`** -> Track C **MUST** relax `L190` to `expect(entryKeys.length).toBeGreaterThanOrEqual(777);` when `OR-14` advances `777 -> 787` (`+10` `leather-closure-*`), locking exact `787 / 33` in new `packages/app/tests/w32-leather-closures-handle-anchor.test.ts`!
   - **`packages/app/e2e/hover-help.spec.ts:136-139`:** Visits `'forming-mold-seam'` at `L136-138` and resets to `'wallet'` at `L139` -> Track C inserts a `'closure-handle-anchor'` check (`await page.getByTestId('leather-template-select').selectOption('closure-handle-anchor');`, `await expect(page.getByTestId('leather-closure-controls')).toBeVisible();`, `await check('studio:leather:closures');`) right before `L139` `'wallet'` reset!

---

## 3. Exact Headless `@sjcad/leather` Architecture, TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Verified Live `v1.20.0` `881a735` Anchors — Zero Edits to `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, or `wasm/**`)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.20.0` (`881a735`) Line Anchors |
| :--- | :--- | :--- | :--- |
| `P-18` Stage 0A | `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/src/worker/cad.worker.ts`, cold `packages/app/src/ui/**`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts` | `[EDIT]` *(Mandatory Stage 0A — locked by `@hamilton` `A28`)* | Reclaim `P-18` headroom off live `488,476 B` to `<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap: exact **`W32-R1a` (`96 -> 98`)** appended right after `knowledge-pack-vite-plugin.ts:1410` (before `];` at `L1411`) harvesting strictly Wave 31's `SPRING_WIRE_MATERIAL_CATALOG` (`helical-springs-fatigue-buckling.ts:139-147`) & `BELLEVILLE_MATERIAL_CATALOG` (`belleville-disc-springs.ts:120-128`) (`2,727 B` raw incl. tree-shaken `mkWire`/`mkDiscMat`, `0` domain `.ts` edits; `SPRING_BENCH_PRESETS` rejected as 100% tree-shaken, `SPRING_BUCKLING_FIXITY_ALPHA` declined as marginal), cold worker/UI compaction, `w12` cap harmonization (`worker 1,050,000 -> 1,150,000 B` at `L2487,2504`, canonical `1,400,000 -> 1,450,000 B` at `L1864,2055`, holding `main <= 650,000 B` at `L2486,2503`), mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh, preserving `HOT_RAYCAST_METHODS` (`21` methods, `L1648`), `splitShopCatalogsByRole` (`L5797`), and `+0 B` frozen WASM (`4,633,543 B`, **`NO STAGE 0B`**). |
| `Q-01` & `Q-04` | `packages/assembly/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 32A Track A)* | Lock `@hamilton` `A28` upward `@sjcad/assembly` `Q-01` floor ratchet at **`packages/assembly/stryker.config.json:32`** (**`"break": 64 -> 67`**, `+3 pp`, live CI `71.48%`, `kOnly 69.6346%`, `TO% 1.8480%`, `M/TO = 2.43× >= 2.00×`; `68%` declined) + CLI exit-1 negative control `66/34 < 67.00%` at **`w11-group-q-tools.test.ts:544,1493,1610-1611,1627`**; hold all other `5` floors (`60/50/47/65/67/49`), `119` shards (`0` shards `> 33.0 min`; global max `25.17 min`!), and `10` lint groups (`0` edits to `scripts/run-lint.mjs`). **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/leather` | `packages/leather/src/closures/zipper-channel-and-corners.ts` | `[NEW]` *(Ph. 32A Track B)* | Pure-TS `EQ-LEATH-018` zipper-channel window, `sliderWindowClearanceMm` (`#3/#5/#8/#10`), feasible stitch corridor + empty-corridor warn, Cobra Class 4 zipper-foot guard (`Trap L17`), curved-corner teeth-jam / inner-tape-collapse (`Trap L18`), slider park & 180° neutral-axis end-tab fold (`Trap L19`), `DFM-L04` check, `2` `LeatherPattern2D` patterns (`recessedZipperPanel`, `zipperEndTabChape`), `K-08 3×` LF-only Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`20` exports). |
| `@sjcad/leather` | `packages/leather/src/closures/rolled-handle-and-anchor.ts` | `[NEW]` *(Ph. 32A Track B)* | Pure-TS `EQ-LEATH-019` rolled-handle core-wrap neutral-axis blank (`flangeEdgeMarginMm > 0`), outer-grain strain & arch-bend buckling (`Trap L20`), D-ring bar fit / neutral-axis wrap / projected bearing crush (`Trap L21`), Box-X/box-only/double-bar stitch shear vs clamped `topRowPerforationRatio <= 1.0` eccentric face-ply peel tear-out (`Trap L22`), composed two-tier `boxHeightMm` guard, Cobra Class 4 `<= 22.2 mm` sewn-stack warn (importing canonical `COBRA_CLASS_4_MAX_STACK_MM` from `../dfm/leather-dfm.js:79`!), `2` `LeatherPattern2D` patterns (`rolledHandleWrapBlank`, `dRingAnchorChape`), unified `buildLeatherClosureWorkbench()` + `K-08 3×` Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`24` exports). |
| `@sjcad/leather` | `packages/leather/src/closures/index.ts` | `[NEW]` *(Ph. 32A Track B)* | Subfolder barrel ONLY re-exporting `./zipper-channel-and-corners.js` & `./rolled-handle-and-anchor.js` (`packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, AND auto-glob `packages/leather/vitest.stryker.config.ts:12` ALL stay untouched during Track B -> strictly **`+0 B` App JS**!). |
| `@sjcad/leather` | `packages/leather/tests/closures/{zipper-channel-and-corners,rolled-handle-and-anchor}.test.ts` | `[NEW]` *(Ph. 32A Track B)* | Pure-TS Node Vitest suites auto-discovered by `packages/leather/vitest.stryker.config.ts:12` (`include: ['tests/**/*.test.ts']`), covering all `16` IEEE-754 fixtures + `4` `sliderWindowClearanceMm` checks + all singularity throws + `DFM-L04` non-falsifying `passed` + CCW/CW winding + `OR-02`/`OR-11` zero-kerf clicker rule + `'owner-measured'` overrides + `K-08 3×` SHA-256 -> `>= 92%` V8 lines, **`>= 80%` local Stryker** on BOTH modules. |
| `@sjcad/leather` & `Q-01` | `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 32B Track C)* | Append `export * from './closures/index.js';` right after `packages/leather/src/index.ts:82` (`0` `TS2308` across `596` root-barreled / `655` all-src symbols); append `"src/closures/zipper-channel-and-corners.ts"` & `"src/closures/rolled-handle-and-anchor.ts"` after `packages/leather/stryker.config.json:39` (**HOLD `L59` `"break": 47` during expansion!**); register `leather-closures-zipper` & `leather-closures-handle-anchor` after `run-mutation-summary.mjs:116`, `mutation.yml:435` (and update `L1,12,756`), and `w11-group-q-tools.test.ts:724` (`119 -> 121` shards, `114 -> 116` Ph. 2A modules, `131 -> 133` pure modules, `20` split files preserved!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 32B Track C)* | Extend `LeatherStudioTemplateKind` (`protocol.ts:166-173`) with `'closure-handle-anchor'`; add `LeatherClosureRequestParams` & `LeatherClosureReportSummary` after `L366`; add optional `closure?` (`L384-385`) & `closureReport?` (`L409-410`) (**`52 -> 52` unchanged `WorkerRequest` variants at `L1791-2063`!**); add `buildLeatherClosureForWorker()` right after `buildLeatherFormingForWorker` (`cad.worker.ts:1610-1707`) and wire `case 'closure-handle-anchor':` in `handleBuildLeatherPattern` (`L1709-1941`) right after `L1891-1895` (`L1936`) -> **`0` OCCT calls (`P-13 = 0`)**, feeding `cachedStudioPatterns` & `cachedActive2DDocument` for SVG/DXF/Clicker-Die/HPGL/`L-04` Nesting! |
| `@sjcad/app` | `packages/app/src/ui/studio-drawer.ts` | `[EDIT]` *(Ph. 32B Track C)* | Build `[hidden]` `this.#closureControlsBox` (`createFieldGroup('studio-specialty-box', 'leather-closure-controls', ...)`) + `this.#closureMetricsEl` (`leather-closure-metrics`) + `this.#closureSheetPre` (`leather-closure-sheet-pre`) right after `L851` & append after `L984`; bind all `5` linear `mm` inputs via `bindSpecialtyLen`/`bindDisplayLengthInput` + `#syncClosureInputsForUnit(unit)` (`syncSpanUnitFields`, `L1893` & `L1960`, `0.000 µm` parity); dispatch `closure` payload after `L921`; render `closureReport` after `L1809`; preserve `isProd` (`L1971-1972`) & `isForm` (`L1975-1976`) **verbatim** and append `isClosure` after `L1978`; `0` runtime `@sjcad/leather` imports (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0.0000%` drift on `01`–`34`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 32B Track C)* | Append `{ value: 'closure-handle-anchor', label: 'Zipper Channel, Rolled Handle & D-Ring Box-X' }` to `uiSelectOptions['leather-template-select']` + add `uiSelectOptions['leather-closure-mode']`, `['leather-closure-zipper-gauge']`, `['leather-closure-presser-foot']`, `['leather-closure-anchor-pattern']` (`+0 B` prod JS, main role pack only!) + mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh (`0` rogue/unused/dead/OOB, `0` `_B[` in `21` `HOT_RAYCAST_METHODS`); insert `10` lexicographic `OR-14` `leather-closure-*` entries (`777 -> 787`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w31-assembly-springs-belleville,w32-leather-closures-handle-anchor,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w32-leather-closures-handle-anchor}.spec.ts`, `packages/app/handson/scripts/35-w32-leather-closures-handle-anchor.handson.ts`, `docs/handson/scripts/35-w32-leather-closures-handle-anchor.md`, `docs/manual/{README,03-leathercraft-and-surface-unrolling,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 32B Track C)* | Relax **`w31-assembly-springs-belleville.test.ts:190`** (`toHaveLength(777)` -> `toBeGreaterThanOrEqual(777)`); new `w32-leather-closures-handle-anchor.test.ts` locking `787/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `0.000 µm` parity across all `5` linear inputs, 1:1 SVG/DXF/Clicker-Die/HPGL/`L-04` round-trip (`<= 1e-4 mm`), `DFM-L04`, & `K-08 3×`; `OR-18` `87 -> 89` (`EQ-LEATH-018`/`EQ-LEATH-019` under `## 8` in `docs/manual/03-leathercraft-and-surface-unrolling.md` after `L251`, `"1.21.0"`, preserving `"adr"`, `manual-science-audit.test.ts:462,466` `30 -> 31` tests); Playwright E2E (`62 -> 63` tests across `40 -> 41` `.spec.ts` files) + `hover-help.spec.ts:138-139`; Layer 2 Script `35` (`147 -> 151`, `4/4 PROVED_FAIL`, `0` hooks, **`34/34` historical golden dirs `01`–`34` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`44` New vs `552` Barrel / `611` All-Src = `0` Collisions)

An empirical Python 3 export walker executed directly against `/tmp/sjcad-w32-plan/packages/leather/src/**` (`55` `.ts` files, `31` transitive root-barrel files, `552` existing root-barreled exports, `611` existing all-src exports) proved:
- **Live Catch Resolved:** `COBRA_CLASS_4_MAX_STACK_MM = 22.2` ALREADY exists at `packages/leather/src/dfm/leather-dfm.ts:79` (re-exported via `dfm/index.ts:40`). Engine 2 **imports it directly from `'../dfm/leather-dfm.js'`** and does NOT re-export it.
- **Exact Collision Proof:** **`0` `TS2308` collisions** across all **`44` proposed new exports (`20` in Engine 1 + `24` in Engine 2)** against BOTH all `552` root-barreled exports (`596` total root-barreled) AND all `611` all-src exports (`655` total).

#### Engine 1 — `packages/leather/src/closures/zipper-channel-and-corners.ts` (`EQ-LEATH-018`, `20` Exports)

```ts
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';

export type LeatherClosureErrorCode =
  | 'INVALID_ZIPPER_CHANNEL_PARAMS'
  | 'INVALID_ROLLED_HANDLE_PARAMS'
  | 'INVALID_DRING_ANCHOR_PARAMS'
  | 'INVALID_CLOSURE_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 32 leather hardware-closure & carry-handle validation. */
export class LeatherClosureError extends RangeError {
  readonly code: LeatherClosureErrorCode;

  constructor(code: LeatherClosureErrorCode, message: string) {
    super(message);
    this.name = 'LeatherClosureError';
    this.code = code;
  }
}

export type ClosureSourceTag = 'reference-default' | 'owner-measured';
export type ZipperGaugeClass = 'size-3' | 'size-5' | 'size-8' | 'size-10';
export type ZipperElementKind = 'metal-teeth' | 'nylon-coil' | 'molded-plastic';
export type ZipperTapeEngagementStatus = 'ok' | 'marginal-engagement-warn' | 'tape-tearout-fail';
export type ZipperCornerStatus =
  | 'straight-ok'
  | 'ok'
  | 'tape-ripple-warn'
  | 'inner-tape-collapse-fail'
  | 'teeth-jam-fail';
export type ZipperSliderParkStatus = 'ok' | 'slider-park-fail';

export interface ZipperGaugeReferenceSpec {
  readonly gauge: ZipperGaugeClass;
  readonly defaultElementKind: ZipperElementKind;
  readonly teethWidthMm: number;
  readonly tapeWidthMm: number;
  readonly chainThicknessMm: number;
  readonly sliderWidthMm: number;
  readonly sliderLengthMm: number;
  readonly sliderHeightMm: number;
  readonly toothPitchMm: number;
  readonly toothCrownLengthMm: number;
  readonly minToothGapMm: number;
  readonly sourceTag: 'reference-default';
}

export const ZIPPER_GAUGE_REFERENCE_CATALOG: Readonly<
  Record<ZipperGaugeClass, ZipperGaugeReferenceSpec>
>;
export const MIN_ZIPPER_TAPE_ENGAGEMENT_MM = 3.0;
export const WARN_ZIPPER_TAPE_ENGAGEMENT_MM = 4.5;
export const DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM = 3.2;

export interface ZipperChannelCornerInput {
  readonly gauge: ZipperGaugeClass;
  readonly elementKind?: ZipperElementKind | undefined;
  /** Optional owner-measured caliper overrides (flips sourceTag -> 'owner-measured'). */
  readonly teethWidthMm?: number | undefined;
  readonly tapeWidthMm?: number | undefined;
  readonly chainThicknessMm?: number | undefined;
  readonly sliderWidthMm?: number | undefined;
  readonly sliderLengthMm?: number | undefined;
  readonly toothPitchMm?: number | undefined;
  readonly toothCrownLengthMm?: number | undefined;
  readonly minToothGapMm?: number | undefined;
  /** Recessed window clearance per side past teeth edge c_win in mm (>= 0, default 2.5). */
  readonly windowClearancePerSideMm?: number | undefined;
  /** Distance from cut window edge to stitch line m_win in mm (> 0, default 3.0). */
  readonly stitchMarginFromWindowMm?: number | undefined;
  /** Presser-foot half-width w_foot in mm (> 0, default 3.2 narrow zipper foot; flips sourceTag if overridden). */
  readonly presserFootHalfWidthMm?: number | undefined;
  /** Recessed zipper window finished opening length L_open in mm (> 0, default 180.0). */
  readonly windowOpeningLengthMm?: number | undefined;
  /** Slider stop clearance c_stop in mm (>= 0, default 4.0). */
  readonly sliderStopClearanceMm?: number | undefined;
  /** Finished visible end-tab chape face length L_tab_face in mm (> 0, default 15.0). */
  readonly endTabFaceLengthMm?: number | undefined;
  /** Skived fold thickness of end-tab chape t_tab_fold in mm (> 0, default 1.2). */
  readonly endTabFoldThicknessMm?: number | undefined;
  /** End-tab 180 deg fold neutral-axis factor k_tab in [0.35, 0.55] (default 0.45). */
  readonly endTabNeutralAxisK?: number | undefined;
  /** Optional zip-around corner centerline radius R_z in mm (null/undefined = straight channel). */
  readonly cornerCenterlineRadiusMm?: number | null | undefined;
  /** Corner sweep angle theta_c in degrees ((0, 180], default 90.0). */
  readonly cornerSweepDeg?: number | undefined;
  /** Panel leather thickness for 2D CAM pattern synthesis in mm (> 0, default 1.6). */
  readonly panelThicknessMm?: number | undefined;
  /** Stitch pitch for recessed window stitch line in mm (> 0, default 3.629 = ~7 SPI). */
  readonly stitchPitchMm?: number | undefined;
  /** Optional material label for DFM-L04 CO2 laser safety check. */
  readonly materialLabel?: string | undefined;
}

export interface ZipperChannelCornerResult {
  readonly sourceTag: ClosureSourceTag;
  readonly gauge: ZipperGaugeClass;
  readonly elementKind: ZipperElementKind;
  readonly windowOpeningHeightMm: number;
  /** Recessed leather window clearance over slider body: h_win - w_slider (< 0 emits non-blocking advisory warning). */
  readonly sliderWindowClearanceMm: number;
  readonly stitchOffsetFromCenterlineMm: number;
  readonly tapeEngagementPerSideMm: number;
  readonly tapeEngagementStatus: ZipperTapeEngagementStatus;
  readonly footToTeethClearanceMm: number;
  readonly minFootToTeethClearanceMm: number;
  readonly presserFootCollision: boolean;
  readonly feasibleStitchOffsetMinMm: number;
  readonly feasibleStitchOffsetMaxMm: number;
  readonly nominalInterToothGapMm: number;
  readonly innerCornerToothGapMm: number;
  readonly minTeethHardJamRadiusMm: number;
  readonly minTeethSafeRadiusMm: number;
  readonly innerTapeCollapseRadiusMm: number;
  readonly smoothTapeCornerRadiusMm: number;
  readonly innerTapeCompressiveStrainPct: number;
  readonly innerTapeExcessArcMm: number;
  readonly cornerStatus: ZipperCornerStatus;
  readonly sliderParkingLengthMm: number;
  readonly usableOpeningLengthMm: number;
  readonly sliderParkStatus: ZipperSliderParkStatus;
  readonly endTabFoldAllowanceMm: number;
  readonly endTabBlankLengthMm: number;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface ZipperChannelPatternSetResult {
  readonly evaluation: ZipperChannelCornerResult;
  /** [recessedZipperPanel, zipperEndTabChape] ready for SVG/DXF/Clicker-Die/HPGL/Nesting. */
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateZipperChannelAndCorners(input: ZipperChannelCornerInput): ZipperChannelCornerResult;
export function buildZipperChannelPatternSet(input: ZipperChannelCornerInput): ZipperChannelPatternSetResult;
export function renderZipperChannelMarkdown(result: ZipperChannelCornerResult): string;
export function serializeZipperChannelJson(result: ZipperChannelCornerResult): string;
```

#### Engine 2 — `packages/leather/src/closures/rolled-handle-and-anchor.ts` (`EQ-LEATH-019`, `24` Exports)

```ts
import { COBRA_CLASS_4_MAX_STACK_MM } from '../dfm/leather-dfm.js'; // Canonical 22.2 mm (imported, NOT re-exported!)
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';
import type {
  ClosureSourceTag,
  ZipperChannelCornerInput,
  ZipperChannelCornerResult,
} from './zipper-channel-and-corners.js';

export type LeatherClosureWorkbenchMode =
  | 'zipper-channel-corners'
  | 'handle-chape-anchor'
  | 'full-closure-workbench';

export type HandleWrapGrainStatus = 'ok' | 'high-wrap-strain-warn' | 'wrap-grain-crack-fail';
export type HandleArchBendStatus =
  | 'straight-ok'
  | 'ok'
  | 'pre-curve-recommended-warn'
  | 'underside-buckle-fail';
export type ChapeBarFitStatus = 'ok' | 'chape-slop-twist-warn' | 'chape-jam-fail';
export type AnchorStitchPatternKind = 'box-x' | 'box-only' | 'double-bar';
export type AnchorGoverningMode =
  | 'd-ring-bearing-governed'
  | 'leather-perforation-governed'
  | 'thread-shear-governed'
  | 'fold-crest-tensile-governed';
export type AnchorStructuralStatus =
  | 'ok'
  | 'low-safety-margin-warn'
  | 'structural-overload-fail'
  | 'postage-stamp-perforation-fail';

export const DEFAULT_HANDLE_CORD_FOOT_MM = 2.5;
export const DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA = 10.0;
export const DEFAULT_ANCHOR_KNOT_EFFICIENCY = 0.7;
export const DEFAULT_ANCHOR_LOAD_SHARE_FACTOR = 0.65;

export interface RolledHandleWrapInput {
  readonly coreDiameterMm: number;
  readonly wrapThicknessMm: number;
  readonly handleLengthMm?: number | undefined;
  readonly wrapNeutralAxisK?: number | undefined;
  readonly flangeStitchMarginMm?: number | undefined;
  /** Strictly positive (> 0, default 3.0 mm) to prevent zero-margin flange stitch tear-out. */
  readonly flangeEdgeMarginMm?: number | undefined;
  /** Cobra Class 4 cord-foot half-width (> 0, default 2.5 mm 'reference-default'; flips sourceTag if overridden). */
  readonly cordFootHalfWidthMm?: number | undefined;
  readonly archCenterlineRadiusMm?: number | null | undefined;
  readonly archSweepDeg?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface RolledHandleWrapResult {
  readonly sourceTag: ClosureSourceTag;
  readonly coreWrapNeutralArcMm: number;
  readonly handleBlankWidthMm: number;
  readonly naiveFlatWidthMm: number;
  readonly neutralAxisWidthPenaltyMm: number;
  readonly outerGrainWrapStrainPct: number;
  readonly grainStatus: HandleWrapGrainStatus;
  readonly minFlangeStitchMarginMm: number;
  readonly cordFootCollision: boolean;
  readonly finishedOuterDiameterMm: number;
  readonly archInnerCompressiveStrainPct: number;
  readonly archOuterInnerDiffMm: number;
  readonly archBendStatus: HandleArchBendStatus;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface DRingChapeAnchorInput {
  readonly chapeWidthMm: number;
  readonly chapeThicknessMm: number;
  readonly chapeFoldThicknessMm?: number | undefined;
  readonly chapeNeutralAxisK?: number | undefined;
  readonly dRingInnerWidthMm: number;
  readonly dRingBarDiameterMm: number;
  readonly anchorFrontLengthMm?: number | undefined;
  readonly anchorReturnLengthMm?: number | undefined;
  readonly designLoadN: number;
  readonly allowableBearingMpa?: number | undefined;
  readonly leatherTensileStrengthMpa?: number | undefined;
  readonly stitchPattern?: AnchorStitchPatternKind | undefined;
  readonly sideStitchMarginMm?: number | undefined;
  readonly boxHeightMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly needleHoleDiaMm?: number | undefined;
  readonly threadBreakStrengthN?: number | undefined;
  readonly knotEfficiency?: number | undefined;
  readonly loadShareFactor?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface DRingChapeAnchorResult {
  readonly sourceTag: ClosureSourceTag;
  readonly barLateralClearanceMm: number;
  readonly barFitStatus: ChapeBarFitStatus;
  readonly barWrapNeutralLengthMm: number;
  readonly barWrapNaiveLengthMm: number;
  readonly unfoldedChapeBlankLengthMm: number;
  readonly barBearingStressMpa: number;
  readonly bearingCapacityN: number;
  readonly bearingSafetyFactor: number;
  readonly foldCrestTensileStressMpa: number;
  readonly foldCrestCapacityN: number;
  readonly stitchBoxWidthMm: number;
  readonly horizontalSegmentCount: number;
  readonly topRowHoleCount: number;
  readonly verticalSegmentCount: number;
  readonly diagonalSpanMm: number;
  readonly diagonalSegmentCount: number;
  readonly totalActiveStitchSegments: number;
  readonly threadShearCapacityN: number;
  /** Clamped <= 1.0: Math.min(1.0, (topRowHoleCount * needleHoleDiaMm) / chapeWidthMm). */
  readonly topRowPerforationRatio: number;
  readonly topRowNetLeatherWidthMm: number;
  readonly leatherNetTearCapacityN: number;
  readonly governingCapacityN: number;
  readonly governingMode: AnchorGoverningMode;
  readonly structuralSafetyFactor: number;
  readonly structuralStatus: AnchorStructuralStatus;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface HandleAndAnchorPatternSetResult {
  readonly handle: RolledHandleWrapResult;
  readonly anchor: DRingChapeAnchorResult;
  /** [rolledHandleWrapBlank, dRingAnchorChape] ready for SVG/DXF/Clicker-Die/HPGL/Nesting. */
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface LeatherClosureWorkbenchInput {
  readonly mode: LeatherClosureWorkbenchMode;
  readonly zipper?: ZipperChannelCornerInput | undefined;
  readonly handle?: RolledHandleWrapInput | undefined;
  readonly anchor?: DRingChapeAnchorInput | undefined;
}

export interface LeatherClosureWorkbenchResult {
  readonly mode: LeatherClosureWorkbenchMode;
  readonly zipper: ZipperChannelCornerResult | null;
  readonly handle: RolledHandleWrapResult | null;
  readonly anchor: DRingChapeAnchorResult | null;
  readonly patterns: readonly LeatherPattern2D[];
  readonly totalCuttingRuleMm: number;
  /** True when any active material triggers DFM-L04; blocks CO2 laser without falsifying geometric passed. */
  readonly co2LaserBlocked: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateRolledHandleWrap(input: RolledHandleWrapInput): RolledHandleWrapResult;
export function evaluateDRingChapeAnchor(input: DRingChapeAnchorInput): DRingChapeAnchorResult;
export function buildHandleAndAnchorPatternSet(
  handleInput: RolledHandleWrapInput,
  anchorInput: DRingChapeAnchorInput,
): HandleAndAnchorPatternSetResult;
export function buildLeatherClosureWorkbench(input: LeatherClosureWorkbenchInput): LeatherClosureWorkbenchResult;
export function renderLeatherClosureWorkbenchMarkdown(result: LeatherClosureWorkbenchResult): string;
export function serializeLeatherClosureWorkbenchJson(result: LeatherClosureWorkbenchResult): string;
```

### 3.3 Exact `LeatherPattern2D` Schema Conformity, `DFM-L04` Interlock & `OR-02`/`OR-11` Clicker-Die Contract

Direct inspection of `packages/leather/src/patterns/pattern-schema.ts` and `packages/leather/src/forming/wet-molding-tooling.ts:9-18` confirms exact layer mapping via `DEFAULT_LEATHER_LAYER_MAPPING` (`cut: 'cut'`, `stitch: 'stitch'`, `skive: 'score'`, `hardwareCut: 'cut'`, `hardwareClearance: 'construction'`, `foldCrease: 'crease'`):

- **`DFM-L04` Non-Falsifying Laser Safety Semantics:**
  ```ts
  import { classifyNonLaserableMaterial } from '../patterns/specialty-construction.js';
  const co2LaserSafe = classifyNonLaserableMaterial(materialLabel ?? '') === null;
  ```
  When `co2LaserSafe === false` (e.g. PVC, vinyl, chrome-tanned hide), emit a hard `DFM-L04` warning blocking LightBurn CO₂ laser export and directing the shop to clicker die or drag knife, set `co2LaserBlocked = true` on `LeatherClosureWorkbenchResult`, and stamp `metadata.laserCutSafe = false` on every emitted `LeatherPattern2D` — **WITHOUT falsifying** purely geometric/structural `passed` checks on `ZipperChannelCornerResult`, `RolledHandleWrapResult`, `DRingChapeAnchorResult`, or `LeatherClosureWorkbenchResult`!
- **`4` Cut-Ready `LeatherPattern2D` Outputs (CCW Outer / CW Interior Hole, `<= 1e-4 mm` 1:1 `mm` Parity):**
  1. **`recessedZipperPanel` (`id: 'closure-zipper-panel'`):** `ensurePolygonWinding(..., 'ccw')` outer panel (`cutContour`, margin `>= w_tape/2 + 12 mm` above/below centerline and `>= 18 mm` past each end of `L_open`); **`ensurePolygonWinding(..., 'cw')` interior cutout window** (`cutHoles[0]`, exact `windowOpeningLengthMm × windowOpeningHeightMm`); `stitchLines` (`generateStitchLine` perimeter offset at `stitchOffsetFromCenterlineMm`, `'stitch'` layer); `alignmentNotches` (`'center-v'` at zipper centerline ends, `'construction'` layer).
  2. **`zipperEndTabChape` (`id: 'closure-zipper-end-tab'`):** CCW outer blank (`cutContour`: `endTabBlankLengthMm × (windowOpeningHeightMm + 2 * stitchMarginFromWindowMm)`); `foldCreases` (`2` crease lines bracketing `endTabFoldAllowanceMm`, `'crease'` layer); `skivingZones` (`1` `'step-lap'` flesh-side skive zone across the fold crest, `'score'` layer); `stitchLines` (perimeter box, `'stitch'` layer).
  3. **`rolledHandleWrapBlank` (`id: 'closure-rolled-handle-blank'`):** CCW blank (`cutContour`: `handleLengthMm × handleBlankWidthMm`); `foldCreases` (`2` longitudinal flange-to-core crease lines at `flangeEdgeMarginMm + flangeStitchMarginMm` from each long edge, `'crease'` layer); `stitchLines` (`2` parallel flange stitch lines inset `flangeEdgeMarginMm` from each long edge, `'stitch'` layer); `alignmentNotches` (`'center-v'` mid-length alignment notches, `'construction'` layer).
  4. **`dRingAnchorChape` (`id: 'closure-dring-anchor-chape'`):** CCW unfolded chape blank (`cutContour`: `unfoldedChapeBlankLengthMm × chapeWidthMm`); `foldCreases` (`2` transverse crease lines bracketing `barWrapNeutralLengthMm`, `'crease'` layer); `skivingZones` (flesh-side fold-crest skive zone when `chapeFoldThicknessMm < chapeThicknessMm`, `'score'` layer); `stitchLines` (exact `box-x` / `box-only` / `double-bar` lines inside `W_box × H_box`, `'stitch'` layer); `alignmentNotches` (`'center-v'` on hardware fold centerline, `'construction'` layer).
- **`OR-02` / `OR-11` Zero-Kerf Clicker-Die & Zero-Fabrication Contract:** Every pattern set computes `totalCuttingRuleMm` via `computePatternCuttingRuleMm(pattern)` (matching `exportClickerDieDxf()` `kerfEnforcedMm === 0`, `0` open contours, exact outer + interior window rule perimeter). When fed into `OR-11` `20T`/`40T` Herman Schwabe press checks without an owner-calibrated die-maker tonnage factor, Zero-Fabrication **`tonnageStatus: 'unknown_factor'`** is preserved strictly (never fabricating press tonnage).
- **Unified Workbench Modes (`buildLeatherClosureWorkbench`):**
  - `'zipper-channel-corners'` -> `2` patterns (`[recessedZipperPanel, zipperEndTabChape]`), `handle = null`, `anchor = null`.
  - `'handle-chape-anchor'` -> `2` patterns (`[rolledHandleWrapBlank, dRingAnchorChape]`), `zipper = null`.
  - `'full-closure-workbench'` -> `4` patterns (`[recessedZipperPanel, zipperEndTabChape, rolledHandleWrapBlank, dRingAnchorChape]`).
  - `co2LaserBlocked = !(zipper?.co2LaserSafe ?? true) || !(handle?.co2LaserSafe ?? true) || !(anchor?.co2LaserSafe ?? true)`.
  - `passed = (zipper?.passed ?? true) && (handle?.passed ?? true) && (anchor?.passed ?? true)`.

### 3.4 Input Validation Rules, Error Codes & Singularity Guards

Every domain or singularity violation throws `new LeatherClosureError(code, message)` (`RangeError` subclass); zero silent `NaN`, `Infinity`, or divide-by-zero outputs are ever permitted:

| Function | Error Code | Exact Hard Throws & Non-Blocking Advisory Warnings |
| :--- | :--- | :--- |
| `evaluateZipperChannelAndCorners` | `'INVALID_ZIPPER_CHANNEL_PARAMS'` | **Hard Throws:** invalid `gauge` or `elementKind`; any resolved number non-finite; `teethWidthMm <= 0`; `tapeWidthMm <= teethWidthMm`; `chainThicknessMm <= 0`; `sliderWidthMm <= 0`; `sliderLengthMm <= 0`; `toothPitchMm <= 0`; `toothCrownLengthMm <= 0 \|\| toothCrownLengthMm >= toothPitchMm` (guarantees $g_0 > 0$); `minToothGapMm < 0 \|\| minToothGapMm >= g_0` (guarantees $g_0 - g_{\min} > 0$); `windowClearancePerSideMm < 0`; `stitchMarginFromWindowMm <= 0`; `presserFootHalfWidthMm <= 0`; `windowOpeningLengthMm <= 0`; `sliderStopClearanceMm < 0`; `endTabFaceLengthMm <= 0`; `endTabFoldThicknessMm <= 0`; `endTabNeutralAxisK ∉ [0.35, 0.55]`; if `cornerCenterlineRadiusMm != null`: non-finite OR **`cornerCenterlineRadiusMm <= teethWidthMm / 2`**; `cornerSweepDeg ∉ (0, 180]`; `panelThicknessMm <= 0`; `stitchPitchMm <= 0`.<br>**Advisory Warnings (Non-Blocking):** `sliderWindowClearanceMm < 0` (recessed window edge rub — preserves `Trap L18(b)` `passed: true`!); `feasibleStitchOffsetMinMm > feasibleStitchOffsetMaxMm` (empty feasible stitch corridor — foot & tape constraints cannot simultaneously be met); `DFM-L04` (`!co2LaserSafe`). |
| `evaluateRolledHandleWrap` | `'INVALID_ROLLED_HANDLE_PARAMS'` | **Hard Throws:** any number non-finite; `coreDiameterMm <= 0`; `wrapThicknessMm <= 0`; `handleLengthMm <= 0` (default `260.0`); `wrapNeutralAxisK ∉ [0.35, 0.55]` (default `0.45`); `flangeStitchMarginMm <= 0` (default `3.5`); **`flangeEdgeMarginMm <= 0`** (strictly positive `> 0`, default `3.0`, prevents zero-margin edge stitch tear-out!); `cordFootHalfWidthMm <= 0` (default `2.5`); if `archCenterlineRadiusMm != null`: non-finite OR **`archCenterlineRadiusMm <= (coreDiameterMm + 2 * wrapThicknessMm) / 2`** ($R_{\text{arch}} > D_{\text{out}}/2$); `archSweepDeg ∉ (0, 180]` (default `120.0`); `stitchPitchMm <= 0` (default `3.629`).<br>**Advisory Warnings (Non-Blocking):** `archCenterlineRadiusMm != null && handleLengthMm < archCenterlineRadiusMm * (archSweepDeg * Math.PI / 180)` (blank shorter than arch arc length); `DFM-L04` (`!co2LaserSafe`). |
| `evaluateDRingChapeAnchor` | `'INVALID_DRING_ANCHOR_PARAMS'` | **Hard Throws:** any number non-finite; `chapeWidthMm <= 0`; `chapeThicknessMm <= 0`; `chapeFoldThicknessMm <= 0 \|\| chapeFoldThicknessMm > chapeThicknessMm` (default `chapeThicknessMm`); `chapeNeutralAxisK ∉ [0.35, 0.55]` (default `0.45`); `dRingInnerWidthMm <= 0`; `dRingBarDiameterMm <= 0`; `anchorFrontLengthMm <= 0` (default `32.0`); `anchorReturnLengthMm <= 0` (default `28.0`); **`designLoadN <= 0`**; `allowableBearingMpa <= 0` (default `10.0`); `leatherTensileStrengthMpa <= 0` (default `22.0`); invalid `stitchPattern` (`'box-x' \| 'box-only' \| 'double-bar'`, default `'box-x'`); `sideStitchMarginMm <= 0 \|\| 2 * sideStitchMarginMm >= chapeWidthMm` (guarantees $W_{\text{box}} > 0$); **Tier-1 `boxHeightMm` Hard Throw:** `boxHeightMm <= 0 \|\| boxHeightMm > Math.min(anchorFrontLengthMm, anchorReturnLengthMm)` (default `24.0`); `stitchPitchMm <= 0` (default `25.4 / 6`); `needleHoleDiaMm <= 0` (default `1.40`); `threadBreakStrengthN <= 0` (default `133.0`); `knotEfficiency ∉ (0, 1]` (default `0.70`); `loadShareFactor ∉ (0, 1]` (default `0.65`).<br>**Advisory Warnings (Non-Blocking):** **Tier-2 `boxHeightMm` Advisory Guard:** `boxHeightMm > Math.min(anchorFrontLengthMm, anchorReturnLengthMm) - 2.0` (`BaseL3` `24 <= 26` passes cleanly with `0` warnings); **Cobra Class 4 Sewn Stack Guard:** `chapeThicknessMm + chapeFoldThicknessMm > COBRA_CLASS_4_MAX_STACK_MM` (`22.2 mm`, `OWNER-INPUTS.md` §2 `7/8 in`); `DFM-L04` (`!co2LaserSafe`). |
| `buildLeatherClosureWorkbench` | `'INVALID_CLOSURE_WORKBENCH_PARAMS'` | **Hard Throws:** invalid `mode` (`'zipper-channel-corners' \| 'handle-chape-anchor' \| 'full-closure-workbench'`); supplies canonical baseline defaults (`BaseL1`/`BaseL2`/`BaseL3`) when an active sub-input is omitted, and propagates sub-engine `LeatherClosureError` codes cleanly on invalid overrides. |

### 3.5 Worker Protocol, `StudioDrawer` Controls, Undo/Redo Model & `OR-14` / `OR-18` Contracts (Phase 32B Track C)

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1791-2063`):**
   - Append `| 'closure-handle-anchor'` to `LeatherStudioTemplateKind` (`L166-173`).
   - Add `LeatherClosureRequestParams` & `LeatherClosureReportSummary` immediately after `LeatherFormingReportSummary` (`L366`), plus strictly optional:
     - `readonly closure?: LeatherClosureRequestParams | undefined;` on `LeatherPatternRequestParams` (`L384-385`).
     - `readonly closureReport?: LeatherClosureReportSummary | undefined;` on `LeatherPatternResultPayload` (`L409-410`).
   - `BUILD_LEATHER_PATTERN` (`L1869`) -> `LEATHER_PATTERN_BUILT` (`L2163`) remain verbatim -> strictly **`52 -> 52`** `WorkerRequest` variants.
2. **`packages/app/src/worker/cad.worker.ts` (`0` OCCT Calls, `P-13 = 0`):**
   - Add pure-TS `export function buildLeatherClosureForWorker(req, materialLabel)` right after `buildLeatherFormingForWorker` (`L1610-1707`), mapping `presserFoot` (`'narrow-zipper-3.2' -> 3.2`, `'standard-harness-5.0' -> 5.0`), invoking `buildLeatherClosureWorkbench(...)`, and synthesizing `Export2DDocument` + SVG preview.
   - Add `case 'closure-handle-anchor':` inside `handleBuildLeatherPattern` (`L1709-1941`) right after `case 'forming-mold-seam':` (`L1891-1895`), populating `cachedStudioPatterns`, `cachedActive2DDocument`, and `closureReport` (`L1936`).
3. **`packages/app/src/ui/studio-drawer.ts` (`0` Runtime `@sjcad/leather` Imports, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Preserve `const isProd = kind === 'production-grading-lacing';` / `this.#productionControlsBox.hidden = !isProd;` (`L1971-1972`) and `const isForm = kind === 'forming-mold-seam';` / `this.#formingControlsBox.hidden = !isForm;` (`L1975-1976`) **verbatim**, appending `const isClosure = kind === 'closure-handle-anchor';` immediately after `L1978`.
   - Mount `[hidden]` `this.#closureControlsBox` (`createFieldGroup('studio-specialty-box', 'leather-closure-controls', ...)`) right after `this.#formingControlsBox` (`L851` & `L984`), hosting **`10` interactive controls** (`4` selects in `createLabeledRow` + `6` numeric inputs in `3` clean 2-column `createStudioRow` pairs, `1`-to-`1` with `10` new `OR-14` entries):
     - **4 Selects (offloaded to `shop-catalogs-v1.json` `uiSelectOptions`, `+0 B` prod JS):**
       1. `leather-closure-mode`: `zipper-channel-corners`, `handle-chape-anchor`, `full-closure-workbench`
       2. `leather-closure-zipper-gauge`: `size-3`, `size-5`, `size-8`, `size-10`
       3. `leather-closure-presser-foot`: `narrow-zipper-3.2` (`Cobra Class 4 Narrow Zipper 3.2 mm`), `standard-harness-5.0` (`Standard Harness Foot 5.0 mm` — toggles `Trap L17a` live!)
       4. `leather-closure-anchor-pattern`: `box-x`, `box-only`, `double-bar`
     - **6 Numeric Inputs (`5` unit-synced linear `mm`/`µm`/`in` via `bindSpecialtyLen`/`bindDisplayLengthInput` + `#syncClosureInputsForUnit` calling `syncSpanUnitFields`, `0.000 µm` parity):**
       5. `leather-closure-corner-radius-mm` (`Corner R (mm)`, default `25.0`, linear unit-synced)
       6. `leather-closure-window-clear-mm` (`Win Clr (mm)`, default `2.5`, linear unit-synced)
       7. `leather-closure-handle-core-mm` (`Core Ø (mm)`, default `10.0`, linear unit-synced)
       8. `leather-closure-handle-arch-mm` (`Arch R (mm)`, default `75.0`, linear unit-synced)
       9. `leather-closure-chape-width-mm` (`Chape W (mm)`, default `25.0`, linear unit-synced)
       10. `leather-closure-load-n` (`Load (N)`, default `400`, force in `N`)
   - Output boxes: `this.#closureMetricsEl` (`leather-closure-metrics`) and `this.#closureSheetPre` (`leather-closure-sheet-pre`), rendered via `renderMetricsPre(...)` right after `L1809`.
4. **Deterministic Undo / Redo & Serialization Model:**
   - Every Build action dispatches a plain-JSON `LeatherPatternRequestParams` (`kind: 'closure-handle-anchor'`, `closure: LeatherClosureRequestParams`) through `main.ts::runBuildLeatherPattern(params, true)` (`L2063, L2324`), recording the immutable snapshot in the existing document command history (`undo`/`redo` restores exact parameters and re-runs `BUILD_LEATHER_PATTERN` off-thread with `0` new command types and `0` OCCT handles, `P-13 = 0`).
   - `renderZipperChannelMarkdown()`, `serializeZipperChannelJson()`, `renderLeatherClosureWorkbenchMarkdown()`, `serializeLeatherClosureWorkbenchJson()`, `exportLightburnSvg()`, `exportAc1015Dxf()`, and `exportClickerDieDxf()` emit **LF-only, zero-timestamp, fixed-precision `K-08 3×` SHA-256 byte-identical** artifacts.
5. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `777 -> 787` Entries / `33` Prefixes Unchanged):**
   All `10` keys empirically verified **`0` collisions** against all `777` live entries, strictly lexicographically sorted under `'Surfacing & Leather'`, `0` `M*` milestone jargon:
   - `leather-closure-anchor-pattern`, `leather-closure-chape-width-mm`, `leather-closure-corner-radius-mm`, `leather-closure-handle-arch-mm`, `leather-closure-handle-core-mm`, `leather-closure-load-n`, `leather-closure-mode`, `leather-closure-presser-foot`, `leather-closure-window-clear-mm`, `leather-closure-zipper-gauge`.
   - Relax **`packages/app/tests/w31-assembly-springs-belleville.test.ts:190`** (`expect(entryKeys.length).toBeGreaterThanOrEqual(777)`) and lock exact `787 / 33` in new `packages/app/tests/w32-leather-closures-handle-anchor.test.ts`.
6. **`OR-18` (`docs/manual/formula-registry.json`: `87 -> 89` `EQ-*`, `"platformVersion": "1.21.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-LEATH-018`** (`### 8.1`) and **`EQ-LEATH-019`** (`### 8.2`) under `## 8` in **`docs/manual/03-leathercraft-and-surface-unrolling.md`** (after `L251`), add troubleshooting rows in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (after `L88`), update `docs/manual/README.md` (`v1.21.0`, `89` formulas), and update `packages/app/tests/manual-science-audit.test.ts:462,466` (`'1.21.0'`, `89`, adding live test `#31`).

---

## 4. Exact First-Principles Physics, Closed-Form Equations & Reference Catalog

All calculations execute in canonical IEEE-754 `binary64` SI-millimeter units (**`mm`**, **`N`**, **`MPa` $= \text{N/mm}^2$**, **`°`**) under the `leather` precision profile (`5e-2 mm` B-Rep / `1e-4 mm` solver). Built-in zipper envelopes and Cobra Class 4 presser-foot defaults carry `sourceTag: 'reference-default'` and flip strictly to `'owner-measured'` whenever any physical geometry, presser-foot, or strength override is supplied (`0` proprietary vendor tables committed).

### 4.1 `EQ-LEATH-018` — Zipper-Channel Window, Curved-Corner Teeth-Jam / Tape-Buckling & End-Tab Fold Mechanics

1. **Recessed Window, Slider Clearance & Feasible Stitch Corridor (`Trap L17`):**
   $$h_{\text{win}} = w_t + 2 c_{\text{win}}, \qquad \Delta_{\text{slider,win}} = h_{\text{win}} - w_{\text{slider}}, \qquad y_{\text{stitch}} = \frac{h_{\text{win}}}{2} + m_{\text{win}} = \frac{w_t}{2} + c_{\text{win}} + m_{\text{win}}$$
   $$e_{\text{tape}} = \frac{w_{\text{tape}}}{2} - y_{\text{stitch}}, \qquad c_{\text{foot,teeth}} = c_{\text{win}} + m_{\text{win}}, \qquad c_{\text{foot,min}} = w_{\text{foot}} + 0.5\text{ mm}$$
   $$y_{\text{stitch,min}} = \frac{w_t}{2} + w_{\text{foot}} + 0.5\text{ mm}, \qquad y_{\text{stitch,max}} = \frac{w_{\text{tape}}}{2} - 3.0\text{ mm}$$
   - `sliderWindowClearanceMm` ($\Delta_{\text{slider,win}} = h_{\text{win}} - w_{\text{slider}}$): when `< 0`, emit a **non-blocking advisory warning** (`#3`: `+1.00 mm`, `#5`: `+0.30 mm`, `#8`: `-0.40 mm`, `#10`: `-1.50 mm` under default $c_{\text{win}} = 2.5\text{ mm}$), preserving `Trap L18(b)` `passed: true`.
   - `tapeEngagementStatus`: $e_{\text{tape}} < 3.0 \to$ `'tape-tearout-fail'`, else $e_{\text{tape}} < 4.5 \to$ `'marginal-engagement-warn'`, else `'ok'`.
   - `presserFootCollision`: $c_{\text{foot,teeth}} < c_{\text{foot,min}}$ (protects IN-USE **Cobra Class 4** `3.2 mm` narrow zipper foot vs `5.0 mm` standard harness foot). If $y_{\text{stitch,min}} > y_{\text{stitch,max}}$, append an explicit empty-corridor advisory warning.

2. **Curved Zip-Around Corner Teeth-Jam & Inner Woven-Tape Buckling (`Trap L18`):**
   With nominal straight inter-tooth gap $g_0 = p_t - L_{\text{tooth}} > 0$:
   $$R_{z,\text{hard-jam}} = \frac{p_t w_t}{2 g_0}, \qquad R_{z,\min,\text{teeth}} = \frac{p_t w_t}{2 (g_0 - g_{\min})}, \qquad R_{z,\text{collapse}} = \frac{w_{\text{tape}}}{2}, \qquad R_{z,\text{smooth}} = 1.5 \frac{w_{\text{tape}}}{2}$$
   - **Straight Channel ($R_z = \text{null/undefined}$ — Zero-Branch Guard):** $g_{\text{in}} = g_0$, $\varepsilon_{\text{tape,in}} = 0$, $\Delta L_{\text{tape,in}} = 0$, `cornerStatus = 'straight-ok'`.
   - **Curved Corner ($R_z > w_t / 2$, sweep $\theta_c \in (0, 180°]$):**
     $$g_{\text{in}} = g_0 - p_t \frac{w_t}{2 R_z}, \qquad \varepsilon_{\text{tape,in}} = -\frac{w_{\text{tape}}}{2 R_z} \times 100\%, \qquad \Delta L_{\text{tape,in}} = \left(\theta_c \frac{\pi}{180}\right) \frac{w_{\text{tape}}}{2}$$
   - **Strict `ZipperCornerStatus` Precedence:** (1) $R_z = \text{null} \to$ `'straight-ok'`; (2) $g_{\text{in}} < g_{\min} \to$ `'teeth-jam-fail'`; (3) $R_z \le R_{z,\text{collapse}} \to$ `'inner-tape-collapse-fail'` *(independently reachable on `#3` coil @ $R_z = 11.0\text{ mm}$ where $g_{\text{in}} = 0.244545 \ge 0.08\text{ mm}$ yet $R_z \le 13.0\text{ mm}$!)*; (4) $R_z < R_{z,\text{smooth}} \to$ `'tape-ripple-warn'`; (5) else `'ok'`.

3. **Slider Parking Clearance & 180° Neutral-Axis End-Tab Chape Fold (`Trap L19`):**
   $$L_{\text{park}} = L_{\text{slider}} + c_{\text{stop}}, \qquad L_{\text{usable}} = L_{\text{open}} - L_{\text{park}}$$
   $$\Delta L_{\text{tab,fold}} = \pi \left(\frac{t_{\text{chain}}}{2} + k_{\text{tab}} t_{\text{tab,fold}}\right), \qquad L_{\text{tab,blank}} = 2 L_{\text{tab,face}} + \Delta L_{\text{tab,fold}}$$
   - `sliderParkStatus`: `L_usable < 10.0 || L_usable < 0.5 * L_open` $\to$ `'slider-park-fail'`, else `'ok'`.
   - `ZipperChannelCornerResult.passed`: `tapeEngagementStatus !== 'tape-tearout-fail' && !presserFootCollision && cornerStatus !== 'teeth-jam-fail' && cornerStatus !== 'inner-tape-collapse-fail' && sliderParkStatus === 'ok'`.

4. **Generic Reference Zipper Gauge Envelopes (`ZIPPER_GAUGE_REFERENCE_CATALOG`, `sourceTag: 'reference-default'`):**

| Gauge | Default Element | $w_t$ (mm) | $w_{\text{tape}}$ (mm) | $t_{\text{chain}}$ (mm) | $w_{\text{slider}}$ (mm) | $L_{\text{slider}}$ (mm) | $h_{\text{slider}}$ (mm) | $p_t$ (mm) | $L_{\text{tooth}}$ (mm) | $g_0$ (mm) | $g_{\min}$ (mm) | Default $\Delta_{\text{slider,win}}$ ($c_{\text{win}}=2.5$) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `'size-3'` | `'nylon-coil'` | `4.2` | `26.0` | `2.2` | `8.2` | `11.0` | `5.0` | `1.6` | `1.05` | `0.55` | `0.08` | **`+1.00 mm`** (clear) |
| `'size-5'` | `'metal-teeth'` | `5.8` | `30.0` | `2.6` | `10.5` | `14.0` | `6.2` | `2.4` | `1.60` | `0.80` | `0.15` | **`+0.30 mm`** (clear) |
| `'size-8'` | `'metal-teeth'` | `7.6` | `34.0` | `3.2` | `13.0` | `17.0` | `7.5` | `2.9` | `1.90` | `1.00` | `0.15` | **`-0.40 mm`** (advisory rub) |
| `'size-10'` | `'metal-teeth'` | `9.0` | `38.0` | `3.8` | `15.5` | `20.0` | `8.8` | `3.3` | `2.20` | `1.10` | `0.15` | **`-1.50 mm`** (advisory rub) |

### 4.2 `EQ-LEATH-019` — Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics

1. **Rolled Leather Handle Core-Wrap Neutral-Axis Width, Grain Strain & Arch-Bend Buckling (`Trap L20`):**
   $$W_{\text{core,wrap}} = \pi (d_c + 2 k_w t_w), \qquad W_{\text{handle,blank}} = W_{\text{core,wrap}} + 2(m_s + w_e), \qquad W_{\text{naive}} = \pi d_c + 2(m_s + w_e)$$
   $$\Delta W_{\text{na}} = W_{\text{handle,blank}} - W_{\text{naive}} = 2 \pi k_w t_w, \qquad \varepsilon_{\text{wrap,grain}} = \frac{(1 - k_w) t_w}{d_c/2 + k_w t_w} \times 100\%, \qquad D_{\text{out}} = d_c + 2 t_w$$
   - **Straight Handle ($R_{\text{arch}} = \text{null/undefined}$ — Zero-Branch Guard):** $\varepsilon_{\text{arch,in}} = 0$, $\Delta L_{\text{arch}} = 0$, `archBendStatus = 'straight-ok'`.
   - **Curved Arch ($R_{\text{arch}} > D_{\text{out}}/2$, sweep $\theta_{\text{arch}} \in (0, 180°]$):**
     $$\varepsilon_{\text{arch,in}} = -\frac{D_{\text{out}}}{2 R_{\text{arch}}} \times 100\%, \qquad \Delta L_{\text{arch}} = \left(\theta_{\text{arch}} \frac{\pi}{180}\right) D_{\text{out}}$$
   - **Strict Status Precedence:**
     - `grainStatus`: `> 22.0%` $\to$ `'wrap-grain-crack-fail'`, else `> 16.0%` $\to$ `'high-wrap-strain-warn'`, else `'ok'`.
     - `cordFootCollision`: $m_s < w_{\text{foot,cord}} + 0.5\text{ mm}$ (`3.0 mm` default for `2.5 mm` Cobra Class 4 cord foot).
     - `archBendStatus`: $R_{\text{arch}} = \text{null} \to$ `'straight-ok'`, else $|\varepsilon_{\text{arch,in}}| > 18.0\% \to$ `'underside-buckle-fail'`, else $> 10.0\% \to$ `'pre-curve-recommended-warn'`, else `'ok'`.
     - `RolledHandleWrapResult.passed`: `grainStatus !== 'wrap-grain-crack-fail' && !cordFootCollision && archBendStatus !== 'underside-buckle-fail'`.

2. **D-Ring / Cast Hardware Folded Chape Wrap, Bar Bearing Stress & Fold-Crest Tension (`Trap L21`):**
   $$\Delta W_{\text{bar}} = W_{\text{bar,in}} - W_{\text{chape}}, \qquad L_{\text{bar,wrap}} = \pi \left(\frac{d_{\text{bar}}}{2} + k_{\text{chape}} t_{\text{fold}}\right), \qquad L_{\text{bar,naive}} = \pi \frac{d_{\text{bar}}}{2}, \qquad L_{\text{chape,blank}} = L_{\text{anchor}} + L_{\text{return}} + L_{\text{bar,wrap}}$$
   $$\sigma_{\text{bear}} = \frac{F_{\text{load}}}{W_{\text{chape}} d_{\text{bar}}}, \qquad F_{\text{cap,bear}} = W_{\text{chape}} d_{\text{bar}} \sigma_{\text{bear,allow}}, \qquad \text{SF}_{\text{bear}} = \frac{F_{\text{cap,bear}}}{F_{\text{load}}}$$
   $$\sigma_{\text{fold}} = \frac{F_{\text{load}}}{2 W_{\text{chape}} t_{\text{fold}}}, \qquad F_{\text{cap,fold}} = 2 W_{\text{chape}} t_{\text{fold}} \sigma_{u,\text{leather}}$$
   - `barFitStatus` precedence: $\Delta W_{\text{bar}} < 0 \to$ `'chape-jam-fail'`, else $\Delta W_{\text{bar}} > 3.0\text{ mm} \to$ `'chape-slop-twist-warn'`, else `'ok'`.
   - **Cobra Class 4 Sewn Stack Guard:** If $t_{\text{chape}} + t_{\text{fold}} > \text{COBRA\_CLASS\_4\_MAX\_STACK\_MM}$ (`22.2 mm`, imported from `../dfm/leather-dfm.js:79`), emit a non-blocking shop-capacity warning.

3. **Box-X / Double-Bar / Box-Only Structural Stitch-Shear vs Top-Row "Postage-Stamp" Perforation Tear-Out (`Trap L22`):**
   All discrete stitch counts use **ECMA-262 JavaScript `Math.round`** (round-half-toward-$+\infty$):
   $$W_{\text{box}} = W_{\text{chape}} - 2 m_{\text{side}}, \qquad n_{\text{horiz}} = \max\!\left(1, \operatorname{Math.round}\!\left(\frac{W_{\text{box}}}{p}\right)\right), \qquad n_{\text{row,holes}} = n_{\text{horiz}} + 1$$
   $$n_{\text{vert}} = \max\!\left(1, \operatorname{Math.round}\!\left(\frac{H_{\text{box}}}{p}\right)\right), \qquad L_{\text{diag}} = \sqrt{W_{\text{box}}^2 + H_{\text{box}}^2}, \qquad n_{\text{diag}} = \mathbb{1}_{\text{box-x}} \cdot \max\!\left(1, \operatorname{Math.round}\!\left(\frac{L_{\text{diag}}}{p}\right)\right)$$
   $$N_{\text{st}} = \begin{cases} 2 n_{\text{horiz}} & \text{double-bar} \\ 2 n_{\text{horiz}} + 2 n_{\text{vert}} & \text{box-only} \\ 2 n_{\text{horiz}} + 2 n_{\text{vert}} + 2 n_{\text{diag}} & \text{box-x} \end{cases}, \qquad F_{\text{cap,thread}} = N_{\text{st}} \cdot 2 \cdot \eta_{\text{knot}} \cdot \eta_{\text{share}} \cdot F_{\text{thread,brk}}$$
   $$\phi_{\text{perf}} = \min\!\left(1.0,\ \frac{n_{\text{row,holes}} d_{\text{hole}}}{W_{\text{chape}}}\right), \qquad W_{\text{net}} = \max(0, W_{\text{chape}} - n_{\text{row,holes}} d_{\text{hole}}), \qquad F_{\text{cap,leather}} = W_{\text{net}} t_{\text{chape}} \sigma_{u,\text{leather}}$$
   $$F_{\text{cap,gov}} = \min(F_{\text{cap,bear}}, F_{\text{cap,leather}}, F_{\text{cap,thread}}, F_{\text{cap,fold}}), \qquad \text{SF}_{\text{anchor}} = \frac{F_{\text{cap,gov}}}{F_{\text{load}}}$$
   > **Physical Peel-Mode Modeling Note:** $F_{\text{cap,leather}} = W_{\text{net}} t_{\text{chape}} \sigma_{u,\text{leather}}$ conservatively models **eccentric loaded-face-ply peel tear-out** across the first stitch row closest to the D-ring bar (where asymmetric tension loads the outer chape ply before load transfers into the return tail, rather than assuming an idealized symmetric $2 t_{\text{chape}}$ double-ply share).
   - **Deterministic `AnchorGoverningMode` Tie-Break Order (Strict `<`):** `'d-ring-bearing-governed'` -> `'leather-perforation-governed'` -> `'thread-shear-governed'` -> `'fold-crest-tensile-governed'`.
   - **Strict `AnchorStructuralStatus` Precedence:** (1) $\phi_{\text{perf}} \ge 0.45 \to$ `'postage-stamp-perforation-fail'`; (2) $\text{SF}_{\text{anchor}} < 1.5 \to$ `'structural-overload-fail'`; (3) $\text{SF}_{\text{anchor}} < 2.5 \to$ `'low-safety-margin-warn'`; (4) else `'ok'`.
   - `DRingChapeAnchorResult.passed`: `barFitStatus !== 'chape-jam-fail' && structuralStatus !== 'postage-stamp-perforation-fail' && structuralStatus !== 'structural-overload-fail'`.

---

## 5. Golden Verification Strategy & Verified IEEE-754 `binary64` Fixture Matrix (`16` Fixtures + `4` `sliderWindowClearanceMm` Checks)

Every numeric value below was independently executed and verified to full **IEEE-754 `binary64`** precision (`Python 3.14.4` hardware `double` with explicit ECMA-262 `Math.round` half-toward-$+\infty$ parity and zero `.5` rounding ties across all `16` fixtures!) directly inside `/tmp/sjcad-w32-plan`. Golden tests enforce:
- **`<= 1e-6`** analytical tolerance on all primary outputs (`mm`, `N`, `MPa`, `%`, safety factors);
- **`<= 1e-4 mm`** 1:1 `mm` outer/window/chape fidelity across LightBurn SVG, AC1009/AC1015 DXF, `OR-02` zero-kerf Clicker-Die DXF (`kerfEnforcedMm === 0`), and `L-04` Hide Nesting (`<= 0.025 mm` 1-PLU grid for HPGL `40 plu/mm`);
- **`<= 1e-12 mm` (`0.000 µm`)** round-trip `mm -> in -> µm -> mm` (`1 in === 25.4 mm`) UI unit parity across all `5` linear `StudioDrawer` closure inputs;
- **`K-08 3×` SHA-256 byte-identity** (LF-only, zero timestamps) across Markdown, JSON, SVG, DXF, and Clicker-Die outputs in all `3` modes.

### 5.1 Canonical `16`-Fixture IEEE-754 `binary64` Verification Table (`BaseL1`–`BaseL3`, `Trap L17`–`Trap L22`)

| Fixture / Trap ID | Exact Locked Inputs | Verified IEEE-754 `binary64` Outputs (`>= 9` Sig Figs, Tol `<= 1e-6`) | Required Verdict & Engineering Proof |
| :--- | :--- | :--- | :--- |
| **`BaseL1`** (`#5` Metal Dopp Kit + `25 mm` Corner) | `gauge='size-5'`, `c_win=2.5`, `m_win=3.0`, `w_foot=3.2`, `L_open=180`, `c_stop=4.0`, `L_tab_face=15.0`, `t_tab_fold=1.2`, `k_tab=0.45`, `R_z=25.0`, `theta_c=90°` | `h_win=10.8`, **`sliderWindowClearanceMm=+0.3`**, `y_st=8.4` (`[6.6, 12.0]`), `e_tape=6.6`, `c_foot=5.5 >= 3.7`, `g_0=0.8`, `g_in=0.5216`, `R_hard=8.7`, `R_safe=10.70769231`, `R_col=15.0`, `R_smooth=22.5`, `eps_tape_in=-60%`, `dL_tape=23.5619449`, `L_park=18.0`, `L_usable=162.0`, `dL_fold=5.780530483`, `L_tab_blank=35.78053048` | `tape='ok'`, `footCol=false`, `corner='ok'`, `park='ok'`, **`passed=true`** |
| **`Trap L17a`** (Cobra Standard Foot Collision) | `BaseL1` with `c_win=2.0`, `m_win=3.0`, **`w_foot=5.0`**, `R_z=null` | `h_win=9.8`, `sliderWindowClearanceMm=-0.7` (advisory warn), `y_st=7.9 < y_min=8.4`, `e_tape=7.1`, **`c_foot=5.0 < 5.5`**, `g_in=0.8`, `eps=0%`, `dL_tape=0` | `tape='ok'`, **`footCol=true`**, `corner='straight-ok'`, **`passed=false`** |
| **`Trap L17b`** (Over-Wide Window Tape Tear-Out) | `BaseL1` with **`c_win=6.0`, `m_win=4.5`**, `w_foot=3.2`, `R_z=null` | `h_win=17.8`, `sliderWindowClearanceMm=+7.3`, `y_st=13.4 > y_max=12.0`, **`e_tape=1.6 < 3.0`**, `c_foot=10.5 >= 3.7` | **`tape='tape-tearout-fail'`**, `footCol=false`, `corner='straight-ok'`, **`passed=false`** |
| **`Trap L18a`** (`#8` Metal Tight `12 mm` Corner Jam) | `gauge='size-8'`, **`R_z=12.0`**, `theta_c=90°` (defaults) | `h_win=12.6`, **`sliderWindowClearanceMm=-0.4`** (advisory warn), `y_st=9.3`, `e_tape=7.7`, **`g_in=0.08166666667 < 0.15`**, `R_hard=11.02`, `R_safe=12.96470588`, `R_col=17.0`, `eps=-141.6666667%`, `dL_tape=26.70353756`, `dL_fold=6.723008279`, `L_tab_blank=36.72300828` | **`corner='teeth-jam-fail'`**, **`passed=false`** |
| **`Trap L18a-coil`** (`#3` Coil Inner-Tape Collapse) | `gauge='size-3'`, **`R_z=11.0`**, `theta_c=90°` (defaults) | `h_win=9.2`, **`sliderWindowClearanceMm=+1.0`**, `g_0=0.55`, **`g_in=0.2445454545 >= 0.08`** (teeth clear!), `R_safe=7.14893617`, **`R_z=11.0 <= R_col=13.0`**, `eps=-118.1818182%`, `dL_tape=20.42035225`, `L_tab_blank=35.15221195` | **`corner='inner-tape-collapse-fail'`**, **`passed=false`** (proves independent branch reachability!) |
| **`Trap L18b`** (`#8` Metal `18 mm` Tape Ripple Warn) | `gauge='size-8'`, **`R_z=18.0`**, `theta_c=90°` (defaults) | `h_win=12.6`, **`sliderWindowClearanceMm=-0.4`** (non-blocking advisory warn!), `g_in=0.3877777778 >= 0.15`, `17.0 < R_z=18.0 < R_smooth=25.5`, `eps=-94.44444444%`, `dL_tape=26.70353756` | **`corner='tape-ripple-warn'`**, **`passed=true`** (slider rub is strictly non-blocking!) |
| **`Trap L19`** (`#8` Unskived End-Tab & Short Slider Park) | `gauge='size-8'`, **`L_open=28.0`**, `c_stop=4.0`, `L_tab_face=15.0`, **`t_tab_fold=1.6`**, `k_tab=0.45`, `R_z=null` | `sliderWindowClearanceMm=-0.4`, `L_park=21.0`, **`L_usable=7.0 < 10.0`**, **`dL_fold=7.288494956`**, **`L_tab_blank=37.28849496`** (`+7.288 mm` over naive `30.0`) | **`park='slider-park-fail'`**, `corner='straight-ok'`, **`passed=false`** |
| **`BaseL2`** (Luxury Rolled Handle, `10 mm` Core, `1.6 mm` Hide) | `d_c=10.0`, `t_w=1.6`, `k_w=0.45`, `m_s=3.5`, `w_e=3.0`, `w_foot=2.5`, `R_arch=75.0`, `theta_arch=120°` | `W_core=35.93981996`, `W_blank=48.93981996`, `W_naive=44.41592654`, **`dW_na=+4.523893421`**, `eps_grain=15.38461538% <= 16%`, `D_out=13.2`, `eps_arch=-8.8%`, `dL_arch=27.64601535` | `grain='ok'`, `footCol=false`, `arch='ok'`, **`passed=true`** |
| **`Trap L20a`** (Thick Hide Tight Core Grain Crack) | **`d_c=6.0`, `t_w=3.2`**, `k_w=0.45`, `m_s=3.5`, `w_e=3.0`, `R_arch=75.0`, `theta_arch=120°` | `W_core=27.89734276`, `W_blank=40.89734276`, `W_naive=31.84955592`, **`dW_na=+9.047786842`**, **`eps_grain=39.63963964% > 22%`**, `D_out=12.4`, `eps_arch=-8.266666667%`, `dL_arch=25.97049927` | **`grain='wrap-grain-crack-fail'`**, `arch='ok'`, **`passed=false`** |
| **`Trap L20b`** (Tight `30 mm` Arch Underside Buckle) | `BaseL2` with **`R_arch=30.0`** | `W_blank=48.93981996`, `D_out=13.2`, **`eps_arch=-22.0%`** (`|-22%| > 18%`), `dL_arch=27.64601535` | `grain='ok'`, **`arch='underside-buckle-fail'`**, **`passed=false`** |
| **`BaseL3`** (`25 mm` Cast Brass D-Ring Box-X Anchor) | `W_chape=25.0`, `t_chape=3.2`, `t_fold=2.4`, `k=0.45`, `W_bar_in=25.5`, `d_bar=4.5`, `L_anc=32`, `L_ret=28`, `F_load=400 N`, `box-x`, `m_side=3.5`, `H_box=24`, `p=25.4/6`, `d_hole=1.40`, `F_thr=133 N` | `dW_bar=0.5`, `L_wrap=10.46150354` (`+3.392920` vs naive `7.068583471`), `L_blank=70.46150354`, `sig_bear=3.555555556 MPa`, `F_bear=1125.0 N`, `sig_fold=3.333333333 MPa`, `F_fold=2640.0 N`, `W_box=18.0`, `n_horiz=4`, `n_row=5`, `n_vert=6`, `L_diag=30.0`, `n_diag=7`, `N_st=34`, `F_thr_cap=4115.02 N`, `phi_perf=0.28`, `W_net=18.0`, `F_leath=1267.2 N`, **`F_gov=1125.0 N`, `SF=2.8125`** | `fit='ok'`, `gov='d-ring-bearing-governed'`, `st='ok'`, **`passed=true`** (`0` warnings; `H_box=24 <= 26`) |
| **`Trap L21a`** (Thin `2.5 mm` Wire D-Ring Bearing Crush) | `W_chape=16.0`, `t_chape=3.2`, `t_fold=2.4`, `W_bar_in=16.5`, **`d_bar=2.5`**, **`F_load=600 N`**, `box-x`, `p=25.4/6`, `d_hole=1.40` | `L_wrap=7.319910883`, `L_blank=67.31991088`, **`sig_bear=15.0 MPa > 10.0`**, **`F_bear=400.0 N`**, `F_fold=1689.6 N`, `n_horiz=2`, `n_row=3`, `n_vert=6`, `L_diag=25.63201124`, `n_diag=6`, `N_st=28`, `F_thr_cap=3388.84 N`, `phi_perf=0.2625`, `W_net=11.8`, `F_leath=830.72 N`, **`SF=0.6666666667 < 1.5`** | `fit='ok'`, **`gov='d-ring-bearing-governed'`**, **`st='structural-overload-fail'`**, **`passed=false`** |
| **`Trap L21b`** (Oversized Chape Bar Jam) | `BaseL3` with **`W_chape=26.5`**, **`W_bar_in=25.0`** | **`dW_bar=-1.5 < 0`**, `F_bear=1192.5 N`, `W_box=19.5`, `n_horiz=5`, `n_row=6`, `N_st=36`, `F_thr_cap=4357.08 N`, `phi_perf=0.3169811321`, `W_net=18.1`, `F_leath=1274.24 N`, `SF=2.98125` | **`fit='chape-jam-fail'`**, `st='ok'`, **`passed=false`** |
| **`Trap L22a`** (`12 SPI` `Nm 180` Box-X Postage-Stamp Tear-Out) | `W_chape=25.0`, `t_chape=2.4`, `t_fold=2.0`, `W_bar_in=25.5`, `d_bar=4.5`, `F_load=600 N`, `box-x`, **`p=25.4/12`**, **`d_hole=1.80`**, `F_thr=178 N` | `L_wrap=9.896016859`, `L_blank=69.89601686`, `n_horiz=9`, **`n_row=10`**, `n_vert=11`, `n_diag=14`, `N_st=68`, `F_thr_cap=11014.64 N`, **`phi_perf=0.72 >= 0.45`**, **`W_net=7.0`**, **`F_leath=369.6 N`**, **`SF=0.616`** | **`gov='leather-perforation-governed'`**, **`st='postage-stamp-perforation-fail'`**, **`passed=false`** |
| **`Trap L22b-1`** (Over-Skived Fold-Crest Tension Control) | `BaseL3` with **`t_fold=0.4`** | `L_wrap=7.634070148`, `L_blank=67.63407015`, `sig_fold=20.0 MPa`, **`F_fold=440.0 N`** `< F_bear=1125 N`, **`SF=1.1 < 1.5`** | **`gov='fold-crest-tensile-governed'`**, **`st='structural-overload-fail'`**, **`passed=false`** (kills fold-crest mutant!) |
| **`Trap L22b-2`** (`double-bar` `#69` Thread-Shear Control) | `W_chape=16.0`, `t_chape=3.2`, `t_fold=2.4`, `W_bar_in=16.5`, `d_bar=4.5`, `F_load=400 N`, **`pat='double-bar'`**, **`F_thr=44.0 N`** | `F_bear=720.0 N`, `n_horiz=2`, `n_row=3`, `n_diag=0`, **`N_st=4`**, **`F_thr_cap=160.16 N`**, **`SF=0.4004 < 1.5`** | **`gov='thread-shear-governed'`**, **`st='structural-overload-fail'`**, **`passed=false`** (kills thread-shear mutant!) |

### 5.2 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint (`640 -> ~648` linted files, `domain-leather 85 -> 90`, `10` groups held), Vitest unit suites (`1,434 -> ~1,470+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `leather-closures-zipper` and `leather-closures-handle-anchor`), `31/31` `manual:audit` (`89` `EQ-*`, `"1.21.0"`), `P-18` Brotli check (against `@hamilton` `A28` binding cap ladder), and **`63/63` Playwright E2E** across **`41` `.spec.ts` files** (`w32-leather-closures-handle-anchor.spec.ts` + `hover-help.spec.ts` auditing all `787` entries).
- **Layer 2 (`npm run test:handson`):** New Script `35` (`35-w32-leather-closures-handle-anchor.handson.ts`, **`147 -> 151` steps**, **`4/4 PROVED_FAIL`**, `0` hooks) exercising nominal `BaseL1`/`BaseL2`/`BaseL3` Full Closure Workbench PASS + 4-pattern 2D SVG preview (`35-01`), `Trap L17a` Cobra standard harness foot collision & `Trap L18a` tight `12 mm` `#8` metal corner teeth-jam FAIL (`35-02`), `Trap L20b` tight `30 mm` handle arch buckle & `Trap L22a` / `Trap L21b` chape structural/jam FAIL (`35-03`), and clean switch back to `'wallet'` (`35-04`) verifying **`0.0000%` pixel drift across ALL `34/34` historical golden directories (`01`–`34`)**!
- **Layer 3 (CI):** Live 2-vCPU **`121/121`** `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 33.0 min` watch / `<= 38.0 min` cap, floors **`60/50/47/65/67/49`**) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Systems Accounting, Risks & Proposed `ADR 044` Outline

### 6.1 Systems & Fleet Accounting (Aligned to Verified `v1.20.0` `881a735` & Finalized `@hamilton` `A28`)

| Metric / Gate | Verified `v1.20.0` Live Baseline (`881a735` / `ceda0ed` / `4c0fd03`) | Wave 32 (`v1.21.0`) Option A Scope & Locked `A28` Budgets |
| :--- | :--- | :--- |
| **`P-18` App JS (Br11) & `P-01`** | **`488,476 B`** (`11,524 B` reserve vs `500,000 B`; `-1,524 B` below `490,000 B` Target); `shop-catalogs-main-v1.json = 598,982 B <= 650 KB`, `worker = 1,010,220 B <= 1,050 KB`; `P-01 = 347.565 ms <= 360 ms` Stretch | **`MANDATORY STAGE 0A REQUIRED`** (`488,476 B > 485,000 B` -> Target `<= 482,000–483,500 B` / Hard Cap `<= 484,000 B`): exact **`W32-R1a` (`96 -> 98`)** harvesting strictly `SPRING_WIRE_MATERIAL_CATALOG` & `BELLEVILLE_MATERIAL_CATALOG` (`2,727 B` raw; `SPRING_BENCH_PRESETS` rejected as 100% tree-shaken, `SPRING_BUCKLING_FIXITY_ALPHA` declined as marginal) + cold worker/UI compaction + proactive Role-Split cap harmonization (`shop-catalogs-worker-v1.json 1,050,000 -> 1,150,000 B`, canonical `1,400,000 -> 1,450,000 B`, holding `main <= 650,000 B`) + two-pass `chunkCopyBlocks{Main,Worker}` refresh (`P-01 <= 360 ms` Stretch / `<= 380 ms` Target). |
| **`P-18` Kernel WASM & `P-11`** | **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch); `P-11 = 0.375 ms` Wayland `auto` / `1.01 ms` XWayland bench (`21` `HOT_RAYCAST_METHODS`, `0` `_B[`) | **`NO STAGE 0B REQUIRED` (`+0 B` FROZEN WASM)**; `0` edits to `viewport/**`, `main.ts`, `cad-client.ts`, `styles.css` -> **`+0.000 ms`** `P-11` impact! |
| **`Q-01` Mutation Shards & Floors** | Live `49560975126` (`119` shards, `114` Ph. 2A, `131` pure, `20` splits, global max **`25.17 min`**): `60/50/47/65/64/49`; **`@sjcad/assembly = 71.48%`** (`kOnly 69.6346%`, `TO% 1.8480%`, `M/TO = 2.43×` @ `67%` / `1.88×` @ `68%`); **`@sjcad/leather = 49.39%`** (`23` shards) | **Track A:** Locked upward `@sjcad/assembly` floor ratchet at `packages/assembly/stryker.config.json:32` (**`64% -> 67%`**, `+3 pp`, `M/TO = 2.43× >= 2.00×` & `kOnly +2.6346 pp >= +2.00 pp`; `68%` declined); `0` shard splits needed (`25.17 min << 33.0 min` watch). **Track C:** `+2` `@sjcad/leather` shards (`leather-closures-zipper`, `leather-closures-handle-anchor`, holding `leather/stryker.config.json:59` `"break": 47`!) -> **`119 -> 121` shards**, `114 -> 116` Ph. 2A, `131 -> 133` pure, `20` splits preserved; lifts `@sjcad/leather` above `~51.5%` to unlock Wave 33 `47% -> 49%`! |
| **`Q-04` ESLint (`10` Groups)** | **`640`** linted files across **`10`** groups (`domain-leather = 85` linted / `87` raw `.ts`), `10.10 s` bench / `9.94 s` warm (`< 10.60 s` watch) | **`+5`** linted files in `domain-leather` (`85 -> 90` linted / `87 -> 92` raw `.ts`) + **`+3`** files in `packages/app` (`w32` unit, E2E, Script `35`) = **`640 -> 648` files**, **HOLD `10` lint groups** (`0` edits to `scripts/run-lint.mjs`; confirmed by `@hamilton` `A28`). |

### 6.2 Technical Risks & Mitigations

| Risk | Severity | Mitigation Locked in `R35` |
| :--- | :---: | :--- |
| **`TS2308` Barrel Collision on `COBRA_CLASS_4_MAX_STACK_MM`** | High *(Eliminated)* | Caught empirically against live `packages/leather/src/dfm/leather-dfm.ts:79`; Engine 2 imports `COBRA_CLASS_4_MAX_STACK_MM` directly without re-exporting (`0` collisions across `44` new exports vs `552` barrel / `611` all-src). |
| **Live `v1.20.0` `P-18` Headroom (`488,476 B`, Only `-1,524 B` Below `490 KB` Target)** | High | Mandatory Sequential Stage 0A (`W32-R1a` `96 -> 98` plus cold worker/UI compaction & proactive `worker 1,050 -> 1,150 KB` / canonical `1,400 -> 1,450 KB` cap harmonization, locked by `@hamilton` `A28`) executes BEFORE Phase 32A; Track C offloads all `4` new `<select>` option lists to `shop-catalogs-v1.json` (`+0 B` prod JS), and defers `ZIPPER_GAUGE_REFERENCE_CATALOG` harvest to Wave 33 `W33-R1a`. |
| **Silent Cross-Wave Test Breakage (`w26`/`w29` `isProd`/`isForm` & `w31` `777` Count)** | Medium | Preserve `studio-drawer.ts:1971-1972` (`isProd`) and `L1975-1976` (`isForm`) verbatim; relax `w31-assembly-springs-belleville.test.ts:190` (`toHaveLength(777)` -> `toBeGreaterThanOrEqual(777)`) and lock exact `787 / 33` in `w32-leather-closures-handle-anchor.test.ts`. |
| **Non-Falsifying `DFM-L04` & `sliderWindowClearanceMm` Semantics** | Medium | Lock `co2LaserBlocked = true` + hard laser warning without falsifying geometric `passed`; lock `sliderWindowClearanceMm < 0` as non-blocking advisory warning preserving `Trap L18(b)` `passed: true`. |
| **Proprietary Hardware / Tannery Catalog Contamination** | Low | Generic textbook metric nominal envelopes tagged `sourceTag: 'reference-default'` with full `'owner-measured'` caliper overrides; `0` YKK/Riri/Buckleguy tables ever committed. |

### 6.3 Proposed `ADR 044` Outline for `@adams` (Wave 32 `v1.21.0`)

1. **Mandatory Sequential Stage 0A (`chore/wave-32-seam-prep`, budget locked by `@hamilton` `A28`):** `W32-R1a` (`96 -> 98` harvesting strictly Wave 31's `SPRING_WIRE_MATERIAL_CATALOG` & `BELLEVILLE_MATERIAL_CATALOG`, `0` domain `.ts` edits), cold worker/UI compaction to `<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap, proactive Role-Split cap harmonization (`worker 1,050 -> 1,150 KB`, canonical `1,400 -> 1,450 KB`, holding `main <= 650 KB`), mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh, **`NO STAGE 0B` (`+0 B` frozen WASM `4,633,543 B`)**, held `P-11` Dual-Backend Policy (`21` `HOT_RAYCAST_METHODS`).
2. **Phase 32A Parallel (`Writable(Track A) [3] ∩ Writable(Track B) [6] = ∅`):**
   - **Track A (`feat/wave-32-track-a`):** Upward `Q-01` floor ratchet on **`@sjcad/assembly`** at `packages/assembly/stryker.config.json:32` (**`64 -> 67`**, `+3 pp`, locking `60/50/47/65/67/49`) + CLI exit-1 negative control `66/34 < 67.00%` in `w11-group-q-tools.test.ts:544,1493,1610-1611,1627`, holding `10` lint groups (`0` edits to `scripts/run-lint.mjs`) and `119` shards (`0` shards `> 33.0 min`).
   - **Track B (`feat/wave-32-track-b`):** Unbarreled pure-TS `packages/leather/src/closures/{zipper-channel-and-corners.ts, rolled-handle-and-anchor.ts, index.ts}` + `packages/leather/tests/closures/*.test.ts` (`EQ-LEATH-018` & `EQ-LEATH-019`, `16` IEEE-754 fixtures + `4` `sliderWindowClearanceMm` checks, `0` edits to `packages/leather/src/index.ts`, `stryker.config.json`, or auto-glob `vitest.stryker.config.ts:12`, strictly `+0 B` App JS, `>= 92%` V8 lines, **`>= 80%` local Stryker**).
3. **Phase 32B Sole Integrator (`feat/wave-32-track-c`, `32B-a`/`32B-b` 70% valve):** Root barrel wire (`packages/leather/src/index.ts:82`, `0` `TS2308`), `119 -> 121` `Q-01` shards (`leather-closures-zipper`, `leather-closures-handle-anchor`, HOLD `leather` `"break": 47`!), `52 -> 52` Worker RPCs (`protocol.ts` + `cad.worker.ts`), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, contextual `[hidden]` `leather-closure-controls` in `StudioDrawer` (`0.0000%` drift on `01`–`34`), `uiSelectOptions` in `shop-catalogs-v1.json`, `OR-14` (`777 -> 787` / `33`, relaxing `w31:190`), `OR-18` (`87 -> 89`, `"1.21.0"`, `31/31`), Playwright E2E (`62 -> 63` tests across `40 -> 41` `.spec.ts` files, `hover-help.spec.ts:136-139`), and Layer 2 Script `35` (`147 -> 151`, `4/4 PROVED_FAIL`).
4. **Stage Close (`chore/wave-32-close` -> tag `v1.21.0`) & Queued Wave 33 (`v1.22.0`):** Uniform `1.20.0 -> 1.21.0` bump, live 2-vCPU CI `121/121` `Q-01` + live 3-OS `E-02`, uncontended desktop `bench --check-regression` vs `v1.20.0` (`4c0fd03`), mandatory Dual `@jay` + `@hamilton` (`H28`) Sign-Off, and explicit queue of **Option D (`@sjcad/horology` Chronograph Column-Wheel/Clutch/Heart-Cam & Calendar Jumper/Quickset)** + `@sjcad/leather` `47% -> 49%` `Q-01` ratchet for **Wave 33 (`v1.22.0`, `ADR 045`)**.
