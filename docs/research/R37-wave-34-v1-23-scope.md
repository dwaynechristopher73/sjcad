# R37 — Wave 34 (`v1.23.0`) Research Specification: Option C (`@sjcad/cam`) — Helical Thread-Milling Kinematics, Internal/External Centerline Feed Compensation, Constant-Chip-Area Multi-Pass Allocation, Shank Deflection & 3-Wire Inspection (`EQ-CAM-016`) and Deep-Hole Peck-Drilling & Rigid-Tapping Mechanics (`EQ-CAM-017`, `Trap C7`–`Trap C12`), Mandatory Stage 0A (`W34-R1a` `99 -> 103` & Canonical Cap `1,550 -> 1,650 KB`) & `NO STAGE 0B`, `@sjcad/horology` `Q-01` Floor Ratchet (`65% -> 70%`) & `123 -> 125` Shards (`cam 26 -> 28`, `135 -> 137` Pure Modules), `Q-04` `11`-Group Hold, `52 -> 52` Unchanged Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `CamPanel` UI (`36/36` Historical Goldens Untouched), `OR-14` (`797 -> 807` / `33`), and `OR-18` Manual Sync (`91 -> 93` `EQ-*`, `"1.23.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-18`
- **Target Release:** **Wave 34 (`v1.23.0`, proposed `ADR 046`)** — branched cleanly off `origin/main` `8c67082` (annotated tag **`v1.22.0`**, integrated code `96eaf96` + Wave 33 Stage Close `fccf18b`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `machining` precision profile `1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery & Tier-2 Native CNC CAM — advancing **`MG-2`**, **`MG-3`**, **`MG-4`**, & **`HG-1`** threaded-hole/case-screw workflows across IN-USE **Bridgeport Series I Knee Mill w/ 2/3-axis DRO [`OR-04`, zero G-code]** and incoming **`TODO-OWNER`** **Haas Mini Mill [NGC]** / **Tormach 1100MX [PathPilot LinuxCNC]** CNC mill classes; `OR-04`, `OR-08`, `OR-14`, `OR-15`, `OR-18`)*, [`ADR 008`](../decisions/008-manufacturing-and-cam.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG `@sjcad/cam -> {@sjcad/interchange, @sjcad/kernel}`)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 018`](../decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 036`](../decisions/036-wave-24-v1-13-architecture.md) *(Wave 24 Option C `@sjcad/cam` Workholding `[hidden]` `CamPanel` mount precedent)*, [`ADR 042`](../decisions/042-wave-30-v1-19-architecture.md) *(Wave 30 Option C `@sjcad/cam` High-Speed Trochoidal & Chatter SLD precedent)*, [`ADR 045`](../decisions/045-wave-33-v1-22-architecture.md) *(Wave 33 `v1.22.0` baseline)*, [`R33`](R33-wave-30-v1-19-scope.md), [`R36`](R36-wave-33-v1-22-scope.md), [`A30`](../analysis/A30-wave-34-p18-headroom-and-v1-23-metrology.md) *(finalized `@hamilton` Wave 34 metrology/headroom audit & Binding Brief `H30` — all `5` Binding Hamilton Reconciliations `#1`–`#5` synced below!)*, and [`2026-12-18-96eaf96-summary.json`](../benchmarks/mutation/2026-12-18-96eaf96-summary.json) *(live 2-vCPU CI `123/123` `Q-01` benchmark, run `50187492268`)*
- **Coordination Dependency:** Synchronized 100% with Alexander Hamilton's (`@hamilton`) finalized Wave 34 `P-18` / `P-01` / `P-11` headroom & metrology audit (**`A30`** / Binding Brief **`H30`**) and ready for John Adams' (`@adams`) architecture lock (**`ADR 046`** & `WAVE-34-MANIFEST.md`). Live `v1.22.0` App JS sits at **`488,696 B`** (`11,304 B` reserve vs `500,000 B`, `> 485,000 B` trigger), locking **`MANDATORY STAGE 0A REQUIRED`** (`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; expanded **`W34-R1a` `99 -> 103`** harvesting `#100 CHRONOGRAPH_FRICTION_CATALOG`, `#101 CALENDAR_SPRING_ALLOY_CATALOG`, `#102 COMPLICATIONS_WORKBENCH_PRESETS` [w/ Vite build-spike fallback `99 -> 102` if Rollup tree-shakes `#102`], & `#103 COMPLICATIONS_PRESET_UI_DEFAULTS` + `W34-R2`/`W34-R3`/`W34-R4` compaction; proactively harmonizing unshipped canonical source cap `1,550,000 -> 1,650,000 B` at `w12:1886, 2077` while **HOLDING** shipped Option 2 Role-Pruned `main <= 650 KB` & `worker <= 1,150 KB` at `w12:2590-2591, 2607-2608`; post-Track-C cap `<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap), **`NO STAGE 0B REQUIRED`** (`+0 B` frozen WASM `4,633,543 B`), **`@sjcad/horology` `Q-01` upward floor ratchet `65% -> 70%`** (`60/50/48/70/67/49`, `73.31%` live / `73.1750%` `killed`-only, **`24.30×` exact [`24.29×` rounded display]** score M/TO & `23.30×` `killed`-only M/TO, `0` urgent shard splits), and **`Q-04` `11`-group hold** (`10.22–10.23 s < 10.60 s` watch). All TypeScript contracts, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select/preset offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean first-principles classical machining & thread metrology** (ISO 68-1 / ASME B1.1 fundamental $60^\circ$ triangle geometry $H = \frac{\sqrt{3}}{2}P$, Machinery's Handbook 3-wire over-wire pitch diameter & `%Thread` tap-drill formulas, Kienzle 1952 specific cutting pressure, Euler-Bernoulli cantilever deflection & Euler column buckling, circular-shaft torsional shear, rigid-body constant-deceleration kinematics). **Zero** copyrighted ISO 965 / ASME B1.13M tolerance lookup tables, zero proprietary Sandvik/Harvey/OSG tool-vendor calculators, zero GPLv3 specimens, and zero external npm dependencies. Every reference catalog carries `sourceTag: 'reference-default'` and flips strictly to `'owner-calibrated'` on any physical shop-calibration override.
- **Status:** **COMPLETE, RECONCILED 100% WITH `@hamilton` `A30` (RECONCILIATIONS `#1`–`#5`, `557/557` DUAL-RUNTIME `max |rel_delta| = 5.543164e-16`, `193/193` TABLE 5.1 & `28/28` TABLE 4.1 `0` MISMATCHES) — READY FOR `@adams` (`ADR 046` + `WAVE-34-MANIFEST.md`)**

---

## 1. Executive Recommendation, Verified `v1.22.0` (`8c67082`) Ground-Truth Audit & Vertical Rotation Lock

### 1.1 Verified `v1.22.0` Ground-Truth Baseline (Audited Directly Inside `/var/tmp/sjcad-w34-plan`)

Every baseline count, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/var/tmp/sjcad-w34-plan` files (`HEAD = origin/main = 8c67082`, branch `docs/plan-wave-34`, annotated tag `v1.22.0`, integrated code `96eaf96`, Wave 33 Stage Close `fccf18b`):

| Dimension | Verified `v1.22.0` (`8c67082` / `96eaf96` / `fccf18b`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.21.0` (`92951e2`) | `docs/handoffs/CURRENT-STATE.md:17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`488,696 B <= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`0 B` diff vs C `libbrotlienc.so.1`, **`11,304 B` reserve** vs immutable `500,000 B`, `3` `.js` assets: `cad.worker-Nz2jjiy_.js 338,977 B`, `index-K6Hq5qiL.js 126,846 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,469,111 B <= 1,550,000 B`** (`123` top-level keys, `99` `W15_STATIC_TABLE_SPECS` ending at `knowledge-pack-vite-plugin.ts:1424-1431`; emitted Option 2 Role-Pruned `main = 482,433 B <= 650,000 B` [`33` keys] & `worker = 1,048,545 B <= 1,150,000 B` [`96` keys], `0` empty-string derefs across `5,642` main + `9,242` worker refs, `0` rogue keys, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS` at `L1687`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,767 B <= 2,850 B`; **`P-01 = 350.76 ms <= 360 ms` Stretch** (`p95 354.592 ms`) | `docs/handoffs/CURRENT-STATE.md:12,17`, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts:814,1424-1431,1687` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 445.122 ms <= 475.0 ms`; `P-09 = 2,803.69 fps`; `P-10 = 98.85 fps`; paired **`P-11 = 0.330 ms`** Wayland `auto` (`<= 0.60 ms` Target) / **`0.750 ms`** XWayland bench (`<= 1.00 ms` Watch; standalone `smallest 0.945 ms <= 1.00 ms` Watch); `P-12 = 0.125 GB`; `P-13 = 0`; `P-16 = 0.694 ms`; `P-17 = 0`; `S-05 = 2.649 ms`, `S-06 = 6.003 ms` | `docs/handoffs/CURRENT-STATE.md:17` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,478 / 1,478`** Vitest (`241` files: `kernel 64/415`, `interchange 37/162`, `leather 32/191`, `horology 24/112`, `assembly 13/71`, **`cam 20/127`**, `app 51/400`); Combined Headless **`91.23%`** lines / `82.87%` branches / `96.26%` funcs (**`@sjcad/cam 95.11%`**, `@sjcad/horology 93.02%`, `@sjcad/leather 93.08%`, `@sjcad/assembly 93.74%`); `@sjcad/app` Tier-A **`94.88%`** / `86.24%` / `88.57%` | `docs/handoffs/CURRENT-STATE.md:9,14` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`64 / 64`** Playwright E2E tests across **`42` `.spec.ts` files** (`0` errors); **`155 / 155`** Layer 2 hands-on steps across **`36 / 36`** scripts (`01`–`36`, Script `36` `4/4 PROVED_FAIL`, `maxDiff = 0.1739% <= 0.50%`, `103/155` exact `0 px`, `35/35` historical golden dirs untouched in Wave 33) | `docs/handoffs/CURRENT-STATE.md:10-11`, live directory count of `packages/app/e2e/*.spec.ts` (`42`) & `packages/app/handson/scripts/*.handson.ts` (`36`) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`656`** linted files / **`11`** disjoint groups (`scripts/run-lint.mjs:13,46-54,150`, desktop cap `<= 12` / CI `=== 4`) in **`10.23 s`** cold (`10,235 ms`) / **`10.22 s`** warm (`10,217 ms`) `< 10.60 s` watch / `< 10.80 s` target (`bench 10.83 s`); **`domain-cam`** holds **`54` linted `.ts` files** (`34` `src/` + `20` `tests/`); Wave 34 adds `+5` CAM files (`54 -> 59`, well off critical path!) -> **`11`-group hold recommended** | `scripts/run-lint.mjs:13,46-54,141,150`, `docs/handoffs/CURRENT-STATE.md:13`, live walk of `packages/cam/{src,tests}/**` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`50187492268`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50187492268) @ `96eaf96`: **`123 / 123`** PASS attempt 1, **`135`** pure modules (`118` Ph. 2A + `17` Ph. 1), **`20`** split files, **`111,237`** mutants, **`0`** `RuntimeError`s, **global max shard `cam-backplot-b = 27.53 min` (`1,652 s <= 33.0 min` watch / `<= 38.0 min` cap) & `leather-patterns-stitch = 26.50 min` (`1,590 s` — `0` urgent splits!)**, combined **`56.27%`** (`+0.57 pp`), floors **`60 / 50 / 48 / 65 / 67 / 49`**: `kernel 60.62%` (`31` shards), `interchange 51.66%` (`25`), `leather 51.22%` (`25`), **`horology 73.31%` (`8` shards, `K = 3,759 / TO = 7 / S = 995 / NC = 376 / scored = 5,137`, `killed`-only `73.1750%`, `M/TO = 24.30×` exact [`24.29×` rounded display] score / `23.30×` `killed`-only @ `70%` -> unlocks Wave 34 `65% -> 70%` ratchet!)**, `assembly 71.48%` (`8`), **`cam 51.88%` (`26` shards, `4th` zero-drift CI run, `K = 9,473 / TO = 180 / S = 6,141 / NC = 2,811 / scored = 18,605`, `killed`-only `50.9164%`, `break 49` at `packages/cam/stryker.config.json:46` — IDLE LONGEST SINCE WAVE 30!)** | `docs/benchmarks/mutation/2026-12-18-96eaf96-summary.json`, `docs/handoffs/CURRENT-STATE.md:15`, `packages/cam/stryker.config.json:18-47`, `packages/horology/stryker.config.json:33`, `scripts/run-mutation-summary.mjs:133-134,183-184`, `.github/workflows/mutation.yml:1,12,476-485,646-655,776`, `packages/kernel/tests/w11-group-q-tools.test.ts:536-544,633,733-788,983-984,1560-1561,1577,1836-1901` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1932-2203`), incl. `GENERATE_CAM_TOOLPATH` (`L2154`) -> `CAM_TOOLPATH_GENERATED` (`L2458`) & `POST_PROCESS_CAM_PROGRAM` (`L2164`) -> `CAM_POST_PROCESSED` (`L2470`); **`797`** `OR-14` entries / **`33`** prefixes in **`packages/app/public/knowledge/hover-help-v1.json`** (`58` `cam-*` entries, **`0` `cam-hm-*`**); **`91`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`15` CAM: **`EQ-CAM-001`..`EQ-CAM-015`** in **`docs/manual/07-cam-toolpaths-simulation-and-posts.md`** [`265 L`, `## 1`–`## 15`, `Trap C1`–`Trap C6`], `"platformVersion": "1.22.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`32 / 32`** `manual:audit` (`dist/manual.html = 594,372 B`) | `packages/app/src/worker/protocol.ts:1577-2203,2458,2470`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/07-cam-toolpaths-simulation-and-posts.md:1-265`, `packages/app/tests/manual-science-audit.test.ts:503,507`, `packages/app/tests/w33-horology-complications-bench.test.ts:142-143` |
| **Empirical `@sjcad/cam` Zero-Duplication, `TS2308` & Explicit Stryker Config Audit** | Direct walk of all **`34` source files (`366` root-barreled exports, `376` all-src exports)** confirmed: (1) `milling-25d.ts:1995-2253` only emits raw `drill-cycle` & `thread-mill` moves with **`0` minor-bore entry clearance**, **`0` internal/external centerline feed compensation**, **`0` constant-chip-area radial pass allocation**, **`0` helical lead angle / neck deflection / 3-wire pitch-diameter inspection**, **`0` Kienzle drill thrust/torque/power**, **`0` Euler buckling / torsional shear SF**, **`0` parabolic $L/D$ peck schedule**, **`0` cutting-vs-forming `%Thread` tap-drill sizing**, and **`0` blind-hole spindle-deceleration overtravel crash guard**; (2) **`0` `TS2308` collisions** verified programmatically across all **`53` proposed new exports (`24` + `29`)** vs all `366` root-barreled (`419` total) and all `376` all-src (`429` total) exports; (3) **CRITICAL LIVE CONFIG CATCH:** **`packages/cam/vitest.stryker.config.ts:11-26`** uses an **EXPLICIT `14`-file array** (NOT auto-glob!), so Phase 34A Track B **MUST** append `'tests/holemaking/thread-milling-kinematics.test.ts'` and `'tests/holemaking/deep-hole-and-rigid-tap.test.ts'` (`14 -> 16`)! | Live Node.js export walker on `packages/cam/src/**`, `packages/cam/vitest.stryker.config.ts:11-26`, `packages/cam/src/toolpaths/milling-25d.ts:1995-2253` |

---

### 1.2 Single Executive Recommendation

**Lock Option C (`@sjcad/cam` — Owner Vertical Rank #2: Industrial Machinery & Tier-2 CAM, idle longest across the entire platform since Wave 30 `v1.19.0`): Holemaking, Helical Thread-Milling & Rigid-Tapping Mechanics Bench (`EQ-CAM-016` & `EQ-CAM-017`, `Trap C7`–`Trap C12`)** as Wave 34 (`v1.23.0`)'s sole flagship vertical, continuing exact 3-vertical rotation (**`W28 Horology -> W29 Leather -> W30 CAM -> W31 Assembly -> W32 Leather -> W33 Horology -> W34 CAM/Machinery`**) while lifting **`@sjcad/cam`** (`51.88%` across `26` shards, projected `~54.29%` after adding `2` high-kill `>= 80%` pure-TS shards -> setting up a Wave 35 `49% -> 51%` CAM `Q-01` floor ratchet!) and locking Wave 33's `@sjcad/horology` surge into an upward **`65% -> 70%`** `Q-01` floor ratchet in parallel Track A:

1. **`packages/cam/src/holemaking/thread-milling-kinematics.ts` (`EQ-CAM-016`, `Q-01` shard `cam-holemaking-thread-mill`, `<= 520 LOC`, `24` exports):**
   - **ISO 68-1 / ASME B1.1 Basic $60^\circ$ Profile, Minor-Bore Entry Clearance & Helical Lead Angle (`Trap C7`):** Computes $H = \frac{P}{2\tan(\alpha_t/2)}$, basic pitch diameter $d_2 = D_m - \frac{3}{4}H$, basic minor diameter $d_1 = D_m - \frac{5}{4}H$, practical external root $d_3 = D_m - \frac{17}{12}H$, internal entry clearance $c_{\text{entry}} = D_{\text{bore}} - D_c$ (`Trap C7a` plunge collision refusal when $c_{\text{entry}} \le 0.20\text{ mm}$), centerline orbit diameter $D_{\text{path}} = D_m - D_c$ (internal) or $d_3 + D_c$ (external), and helical lead/ramp angle $\beta_{\text{helix}} = \arctan(n_{\text{starts}} P / (\pi D_{\text{path}}))$ (`Trap C7b` warn `> 12°` / `Trap C7c` fail `> 20°`).
   - **Internal / External Centerline Feed Compensation & Cutting-Edge Chip-Load Guard (`Trap C8`):** Computes exact rigid-body orbit-to-periphery velocity ratio $k_{\text{feed}} = D_{\text{path}} / D_{\text{tip}}$ ($D_{\text{tip}} = D_m$ internal, $d_3$ external), compensated centerline feed $F_{c,\text{prog}} = \min(F_p k_{\text{feed}}, v_{f,\max,\text{mach}})$, and actual cutting-edge chip load $f_{z,\text{edge,actual}} = F_{c,\text{prog}} / (k_{\text{feed}} N z)$. Catches uncompensated internal `3.33×` carbide-snapping chip-load overload (`Trap C8a` -> `'edge-chip-overload-fail'`) and uncompensated external 316L work-hardening rubbing (`Trap C8b` -> `'edge-rubbing-warn'`).
   - **Constant-Chip-Area Multi-Pass Allocation, Thread-Mill Neck Deflection & 3-Wire Over-Wire Inspection (`Trap C9`):** Splits radial thread depth $h_{\text{rad}}$ via constant triangular cross-section $d_k = h_{\text{rad}}\sqrt{k/N_p}$ ($\Delta A_k = h_{\text{rad}}^2 \tan\theta_t / N_p = \text{const}$) plus $N_{\text{spring}}$ elastic spring passes (`0.25^{N_{\text{spring}}}` residual attenuation), couples Kienzle specific cutting pressure $k_c = k_{c1.1} h^{-m_c}$ into neck cantilever deflection $\delta_{\text{neck}} = F_{\text{lat}} L^3 / (3 E I_{\text{neck}})$ and pitch-diameter error $\Delta d_2 = 2\delta_{\text{residual}}$ (`Trap C9a` single-pass 316L fail vs `Trap C9b` 3-pass + 1-spring rescue!), and computes exact 3-wire pitch-diameter inspection $W_{\text{best}} = P / (2\cos\theta_t)$ and $M_{\text{ow}} = d_2 + W(1 + 1/\sin\theta_t) - H$ with `[0.505P, 1.010P]` wire-range guard (`Trap C9c`).
   - **1:1 2D Schematic (`buildThreadMillSchematic2D`), 3D Overlay & Zero-G-Code Bridgeport DRO (`OR-04`):** Emits canonical `@sjcad/interchange` `Export2DDocument` (`precisionProfile: 'machining'`, `units: 'mm'`, `BaseC1` exact **`18.5000 × 10.324760 mm`** whose Y-span equals $M_{\text{ow}}$!) for 1:1 SVG & `AC1015` DXF (`<= 1e-4 mm`, `auditDxf` `0` errors), 3D `Float32Array`-ready helical orbit overlay segments (`0` extra WebGL draw calls!), Haas NGC / Tormach PathPilot `G02`/`G03` helical interpolation snippets, and **strictly zero-G-code Bridgeport Series I manual DRO setup & 3-wire inspection sheets (`findForbiddenCncCodeTokens() === 0`)**.

2. **`packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` (`EQ-CAM-017`, `Q-01` shard `cam-holemaking-drill-tap`, `<= 520 LOC`, `29` exports):**
   - **Deep-Hole Twist-Drill Mechanics, Euler Buckling, Torsional Shear & Parabolic $L/D$ Peck Schedule (`Trap C10`):** Computes drill point cone height $h_{\text{point}} = D / (2\tan(\theta_{\text{tip}}/2))$, through-hole Z-travel, Kienzle lip chip thickness $h_D = \frac{f_r}{2}\sin(\theta_{\text{tip}}/2)$, drilling torque $M_d = k_c f_r D^2 / 8000$, spindle power $P_{\text{drill}} = 2\pi N M_d / 60{,}000$, chisel-amplified thrust $F_{\text{thrust}} = k_{\text{chisel}} \cdot 0.5 k_c f_r D \sin(\theta_{\text{tip}}/2)$, fluted-core Euler buckling $\text{SF}_{\text{buckle}} = \frac{\pi^2 E I_{\text{drill}}}{(K_e L_{\text{drill}})^2 F_{\text{thrust}}}$ (`K_e = 0.70` piloted vs `2.0` unpiloted, `Trap C10a`), torsional shear $\text{SF}_{\text{torsion}}$, machine spindle envelope overload (`Trap C10b`), and $L/D$-tiered parabolic peck schedules (`standard-g81` $\le 3D$, `chip-break-g73` $3\text{–}5D$, `deep-peck-g83` $5\text{–}10D$, `gundrill-pilot-required-warn` $>10D$, `extreme-ld-risk-fail` $>12D$ without through-spindle coolant, `Trap C10c`).
   - **Rigid-Tapping `%Thread` Cutting vs. Forming Tap-Drill Sizing, Tap Torque/Shear & Blind-Hole Spindle-Deceleration Overtravel Guard (`Trap C11`, `Trap C12`):** Computes exact cutting tap drill $D_{\text{cut}} = D_m - \frac{T_{\%}}{100}\cdot\frac{3\sqrt{3}}{4}P$ vs forming (roll) tap drill $D_{\text{form}} = D_m - \frac{T_{\%}}{100}\cdot 0.68\,P$ and actual `%Thread` from pilot drill (`Trap C11a` catches using an Ø`8.5 mm` cutting drill with an `M10×1.5` forming tap -> `147.06%` instant seizure!), nonlinear torque scaling $(T_{\%}/75)^{1.65}$ vs machine torque (`Trap C11b` Tormach `14.24 N·m > 8.0 N·m`) and fluted vs fluteless tap-core torsional shear (`Trap C11c` Haas `M6×1.0 316L HSS-M2` `SF = 1.213 < 1.5`), and exact blind-hole spindle-deceleration overtravel $\Delta z_{\text{overtravel}} = \frac{N^2}{7200\,\alpha_{\text{decel}}} P$ (`Trap C12a` Tormach `1200 RPM` -> `7.143 mm` overtravel blind-bottom crash vs `Trap C12b` `350 RPM` rescue, plus `Trap C12c` Bridgeport Series I manual DRO warning with `0` G/M tokens!).
   - **Unified Workbench Orchestrator (`buildHolemakingWorkbench`) + 1:1 2D SVG/AC1015 DXF Schematics (`buildHolemakingSchematic2D`):** Supports `'thread-mill-only'`, `'drill-and-tap-only'`, and `'full-holemaking-workbench'`, emitting combined 1:1 `mm` `Export2DDocument` (`BaseC3` exact **`25.0000 × 27.0000 mm`** depth/overtravel section), deterministic SVG + `AC1015` DXF (`auditDxf` `0` errors), 3D `Float32Array` overlay segments, multi-dialect NC / Bridgeport DRO `.md` (`0` forbidden tokens), and `K-08 3×` LF-only zero-timestamp Markdown & JSON reports.

3. **Zero-Drift Contextual `CamPanel` Integration (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Mirror Wave 24 & Wave 30's exact additive pattern on existing **`GENERATE_CAM_TOOLPATH` (`protocol.ts:2154`)** -> **`CAM_TOOLPATH_GENERATED` (`L2458`)** and **`POST_PROCESS_CAM_PROGRAM` (`L2164`)** -> **`CAM_POST_PROCESSED` (`L2470`)** by appending `'holemaking-thread-tap'` to `CamUiStrategyId` (`L1577-1585`) and adding strictly optional `holemaking?` / `holemakingMeta?` / `holemakingPost?` / `holemakingPostReport?`.
   - Mount `[hidden]` `this.#hmControlsEl` (`data-testid="cam-holemaking-controls"`, class `'mach-d02-body'`, `.hidden = true`, `.style.display = 'none'`) right after `this.#hsControlsEl` (`cam-panel.ts:612`), revealed ONLY when `cam-strategy-select === 'holemaking-thread-tap'`, preserving `const isWh = this.#stratSel.value === 'workholding-and-probing';` (`L601`) verbatim and guaranteeing **`0.0000%` pixel drift across ALL `36/36` historical golden directories (`01`–`36`)**.

---

## 2. Candidate Evaluation Matrix, Zero-Duplication Audit & Zero-Drift Proof

### 2.1 Wave 34 (`v1.23.0`) Multi-Vertical Candidate Trade Study

Recent vertical rotation cadence: **`W28 Horology -> W29 Leather -> W30 CAM -> W31 Assembly -> W32 Leather -> W33 Horology`**. Evaluating the three active candidates off `v1.22.0`:

| Evaluation Criterion | **Option C (`@sjcad/cam`, Owner Rank #2): Holemaking, Helical Thread-Milling & Rigid-Tapping Mechanics Bench (`EQ-CAM-016`/`017`)** *(RECOMMENDED)* | **Option B (`@sjcad/assembly`, Owner Rank #2): Rolling-Element Bearing L10h Fatigue Life, ISO 281 Dynamic/Static Load & Shaft Preload / Thermal-Growth Bench** | **Option A (`@sjcad/leather`, Owner Rank #1): Watch-Strap Padded Bombé Taper, Spring-Bar Tube Clearance & Skive-Profile Bench** |
| :--- | :--- | :--- | :--- |
| **Vertical Rotation Cadence & Idle Time** | **BEST — IDLE LONGEST (4 waves since Wave 30 `v1.19.0`)!** Completes clean balanced rotation `W32 Leather -> W33 Horology -> W34 CAM/Machinery`. | Idle 3 waves (since Wave 31 `v1.20.0`); ideal candidate for **Wave 35 (`v1.24.0`)**! | Just shipped in Wave 32 (`v1.21.0`, only 2 waves ago). |
| **Daily Shop Hardware & Golden Project Impact (`OWNER-INPUTS.md` §2, §5)** | **HIGHEST DAILY SHOP SAFETY VALUE:** Prevents the 4 most expensive CNC/mill tool-breakage events (internal thread-mill plunge crash, uncompensated `3.33×` internal feed snap, wrong cutting-vs-forming tap drill seizure, and blind-hole spindle-deceleration tap bottoming) across `MG-2`, `MG-3`, `MG-4`, & `HG-1` while enforcing `OR-04` zero-G-code DRO cards on IN-USE **Bridgeport Series I**. | High value for `MG-2` two-stage gear reducer bearing life & shaft sizing. | High value for `LG-5` watch strap, deferred cleanly after Wave 32 Leather. |
| **`Q-01` Fleet Strategic Yield (`50187492268`)** | **HIGHEST STRATEGIC YIELD:** **`@sjcad/cam` sits at `51.88%`** (`26` shards, `49%` floor, `4th` zero-drift CI run — `2nd` lowest of all 6 packages!). Adding `2` high-kill (`>= 85–90%`, `~1,300` mutants) pure-TS shards (`26 -> 28`, `123 -> 125` total) lifts `@sjcad/cam` to **`~54.29%` (`+2.41 pp`)**, directly unlocking a **Wave 35 `@sjcad/cam` upward `49% -> 51%` floor ratchet**! | Low yield — `@sjcad/assembly` is already `71.48%` (`#2` highest in repo). | Moderate yield (`51.22%`, `25` shards), already ratcheted `47% -> 48%` in Wave 33. |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, **`0` extra WebGL draw calls** (reuses `CamToolpathOverlayPayload` for live 3D helical thread & peck paths!), **`0.0000%` drift on `36/36` historical goldens**! | Clean `[hidden]` mount in `MachineryPanel`, no 3D toolpath overlay. | Clean `[hidden]` mount in `LeatherPanel`. |
| **Bundle Reuse & `P-18` Efficiency** | **EXCELLENT:** Reuses `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, and `@sjcad/interchange` SVG/DXF/DRO exporters directly (`+0 B` duplicate machine/material tables!); offloads `5` `<select>` lists + presets to `shop-catalogs-v1.json` (`+0 B` prod JS). | Moderate (`~+3.2–4.8 KB` gross Br11 JS, new bearing/lubrication tables). | Moderate (`~+3.2–4.8 KB` gross Br11 JS). |
| **License & IP Hygiene** | **100% Clean** — textbook ISO 68-1 fundamental triangle, Kienzle, Euler buckling, Machinery's Handbook 3-wire & `%Thread` equations; zero licensed ISO 965 / vendor tables. | Clean (avoid licensed ISO 281 `a_ISO` copyrighted chart extracts). | Clean. |
| **Verdict** | **SELECTED — Wave 34 (`v1.23.0`) Primary Flagship** | **Queued — Wave 35 (`v1.24.0`)** | **Queued — Wave 36 (`v1.25.0`)** |

---

### 2.2 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/cam/src/**` (`34` files, `366` root-barreled / `376` all-src exports) and `packages/{kernel,interchange,leather,horology,assembly}/src/**` inside `/var/tmp/sjcad-w34-plan` (`8c67082`) confirms **zero overlap** and identifies **5 exact canonical primitives to reuse directly**:

| Package / File | Existing Capability | Exact Reuse / Separation (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/cam` (`toolpaths/milling-25d.ts:1995-2253`) | Emits raw `generateDrillCycleToolpath` (`drill-cycle`) and `generateHelicalThreadMillToolpath` (`arc-ccw`/`arc-cw` with linear `0.7 + 0.3*(p/N)` pass split and uncompensated `feedRate`). | **Strictly orthogonal:** emits raw 2.5D geometric moves only — has **`0` minor-bore entry clearance**, **`0` centerline feed compensation**, **`0` constant-chip-area pass allocation**, **`0` neck deflection / 3-wire pitch-diameter inspection**, **`0` Kienzle drill thrust/torque/buckling/torsion**, **`0` parabolic $L/D$ peck schedule**, **`0` `%Thread` cutting vs forming tap-drill sizing**, and **`0` blind-hole spindle-deceleration overtravel guard**! |
| `@sjcad/cam` (`highspeed/trochoidal-slot-rctf.ts`, `deflection-and-chatter-sld.ts`) | Exports `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `ENDMILL_SUBSTRATE_PROPERTIES`, `HighSpeedMachineId`. | **IMPORT DIRECTLY** in `packages/cam/src/holemaking/` without re-exporting (`0` `TS2308`, `+0 B` duplicate shop envelopes or Kienzle tables!). |
| `@sjcad/cam` (`turning/turning-2axis.ts`) | Computes single-point lathe OD constant-chip-area passes (`EQ-CAM-008`, `G18` XZ lathe only). | **Strictly orthogonal:** 2-axis lathe turning only (`G76`/`G32`); zero rotary milling cutter orbit compensation, zero internal entry clearance, zero neck deflection, zero 3-wire inspection, zero drilling/tapping. |
| `@sjcad/kernel` (`features/hole-thread-builder.ts`) | Defines basic cosmetic 3D hole/thread nominal `H, d_2, d_1` (`EQ-MACH-001`) for 3D B-Rep features. | **Strictly orthogonal:** 3D modeling geometry only; zero CAM cutting kinematics, feed compensation, chip-area allocation, deflection, or 3-wire inspection. |
| `@sjcad/interchange` (`2d/export-2d-ir.ts`, `svg-exporter.ts`, `dxf-exporter.ts`, `polygon-kernel.ts`, `3d/setup-sheet.ts:249`) | Exports `Export2DDocument`, `computeDocumentBounds`, `ensurePolygonWinding`, `polygonToContour2D`, `exportToSvg`, `exportToDxf`, `auditDxf`, `findForbiddenCncCodeTokens` (`packages/interchange/src/3d/setup-sheet.ts:249`, re-exported via `@sjcad/interchange` — *Hamilton Reconciliation #5*). | **IMPORT DIRECTLY** in `packages/cam/src/holemaking/` (`@sjcad/cam/package.json:19` already declares `"@sjcad/interchange": "*"` -> `+0 B` duplicate exporter or DRO-audit code!). |

---

### 2.3 Zero-`main.ts`/`styles.css`-Edit RPC Proof & Zero-Golden-Drift `CamPanel` Mount (`36 / 36` Historical Goldens Locked)

Direct codebase audit inside `/var/tmp/sjcad-w34-plan` (`8c67082`) proves Option C requires **literally `0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, AND `styles.css`** and guarantees **`0.0000%` pixel drift across ALL `36 / 36` historical golden scripts (`01`–`36`)**:

1. **Opaque Worker Pass-Through (`main.ts:2718-2755`, `cad-client.ts:683-695`):**
   - `main.ts:2718-2732` (`onGenerateToolpath`) calls `validateCamGenerateInput(params)` (defined inside `cam-panel.ts:260`!) and passes `params` opaquely through `workerClient.generateCamToolpath(params)` (`cad-client.ts:683`), automatically feeding `res.overlay` (`rapidSegments`/`cutSegments` `Float32Array` transferables) directly into `viewport?.setCamToolpathOverlay(res.overlay, true)` with **`0` extra WebGL draw calls** and **`P-13 = 0`**.
   - `main.ts:2751-2755` (`onPostProcess`) passes `params` opaquely through `workerClient.postProcessCamProgram(params)` (`cad-client.ts:691`) and stores `CamPostResultPayload` directly.
   - Extending `validateCamGenerateInput(params)` at `cam-panel.ts:263` with `if (p.holemaking?.enabled === true) return validateCamHolemakingInput(p.holemaking);` validates every Wave 34 control with **`0` edits to `main.ts`, `cad-client.ts`, and `viewport/**`**!
2. **Zero-`styles.css`-Edit Proof (`styles.css:3736-3752`):**
   - `styles.css:3736-3752` ALREADY defines `.mach-d02-body` (used verbatim by both `#whControlsEl` at `cam-panel.ts:554` and `#hsControlsEl` at `cam-panel.ts:587`) and `styles.css:3768` ALREADY defines `.horo-sheet-pre`.
   - Mounting `this.#hmControlsEl = createFieldGroup('mach-d02-body', 'cam-holemaking-controls', ...)` with `.hidden = true` and `.style.display = 'none'` right after `this.#hsControlsEl` (`cam-panel.ts:612`) needs **`0` lines edited in `styles.css`**!
3. **Exhaustive Scan of ALL `36 / 36` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live programmatic scan confirmed **only `6` of `36` historical scripts** open `cam-panel` (`12-w8`, `13-w9`, `21-w18`, `24-w21`, `27-w24`, `33-w30`) and **none** ever select `'holemaking-thread-tap'`; all other `30` scripts never open `cam-panel`.
   - **Verified Cross-Wave Regression Guards (Exact Live `8c67082` Line Anchors):**
     - **`cam-panel.ts:601` (`w24-workholding-and-probing.test.ts:110`, `w30-cam-highspeed-trochoidal-sld.test.ts:123`):** Track C **MUST** preserve `const isWh = this.#stratSel.value === 'workholding-and-probing';` (`L601`) and `setDisplayVisible(this.#hsControlsEl, this.#stratSel.value === 'highspeed-trochoidal-sld');` (`L603`) **verbatim**, appending `setDisplayVisible(this.#hmControlsEl, this.#stratSel.value === 'holemaking-thread-tap');` right after `L603`!
     - **`packages/app/tests/w24-workholding-and-probing.test.ts:132` (CRITICAL LIVE CATCH):** Asserts `expect(sc.uiSelectOptions['cam-strategy-select']).toEqual(CAM_STRATEGY_OPTIONS);` -> Track C **MUST** append `{ value: 'holemaking-thread-tap', label: 'Holemaking, Thread-Milling & Rigid-Tapping Bench' }` to BOTH `CAM_STRATEGY_OPTIONS` (`cam-panel.ts:94-102`) AND `shop-catalogs-v1.json` `uiSelectOptions['cam-strategy-select']` identically!
     - **`packages/app/tests/w33-horology-complications-bench.test.ts:142` (CRITICAL LIVE CATCH):** Live `L142` asserts exact **`expect(entryKeys).toHaveLength(797);`** -> Track C **MUST** relax `L142` to `expect(entryKeys.length).toBeGreaterThanOrEqual(797);` when `OR-14` advances `797 -> 807`, locking exact `807 / 33` in new `packages/app/tests/w34-cam-holemaking-thread-tap.test.ts`!
     - **`packages/app/e2e/hover-help.spec.ts:254-263`:** Visits `'workholding-and-probing'` (`L254`), `'highspeed-trochoidal-sld'` (`L257-258`), and resets to `'2d-contour'` (`L260`) -> Track C inserts a `'holemaking-thread-tap'` check (`selectOption('holemaking-thread-tap')`, `toBeVisible()` on `cam-holemaking-controls`, `check('panel:cam-tab:holemaking')`) right before `L260` and adds `toBeHidden()` on `cam-holemaking-controls` after `L262`!

---

## 3. Exact Headless `@sjcad/cam` Architecture, TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Verified Live `v1.22.0` `8c67082` Anchors — Zero Edits to `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, or `wasm/**`)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.22.0` (`8c67082`) Line Anchors |
| :--- | :--- | :--- | :--- |
| `P-18` Stage 0A *(Mandatory — locked by `A30`)* | `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts`, cold worker/UI compaction (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw-plugin.ts`/`scripts/check-bundle-size.mjs`) | `[EDIT]` *(Mandatory Sequential Stage 0A)* | Reclaim `P-18` headroom off live `488,696 B` to **`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap** *(Hamilton Reconciliation #3)*: append expanded **`W34-R1a` (`99 -> 103`, `5,003 B` raw)** at **`knowledge-pack-vite-plugin.ts:1430-1431`** (`w12:1283` `toHaveLength(103)`) harvesting `#100 CHRONOGRAPH_FRICTION_CATALOG`, `#101 CALENDAR_SPRING_ALLOY_CATALOG`, `#102 COMPLICATIONS_WORKBENCH_PRESETS` *(with Vite build-spike fallback `99 -> 102` if Rollup tree-shakes `#102`)*, and `#103 COMPLICATIONS_PRESET_UI_DEFAULTS` (`0` domain/UI `.ts` edits) + `W34-R2`/`W34-R3`/`W34-R4` compaction; **proactively harmonize unshipped canonical source cap `1,550,000 -> 1,650,000 B`** (`w12:1886, 2077`) while **HOLDING shipped Option 2 Role-Pruned `main <= 650 KB`** (`482,433 B` today) & **`worker <= 1,150 KB`** (`1,048,545 B` today, `w12:2590-2591, 2607-2608`), `21` `HOT_RAYCAST_METHODS` (`L1687-1709`), & **`NO STAGE 0B`** (`+0 B` frozen WASM `4,633,543 B`). |
| `Q-01` & `Q-04` | `packages/horology/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 34A Track A)* | Lock `@hamilton` `A30` binding upward `@sjcad/horology` `Q-01` floor ratchet at **`packages/horology/stryker.config.json:33`** (**`"break": 65 -> 70`**, `+5 pp`, `60/50/48/70/67/49`, live CI `73.31%`, `kOnly 73.1750%`, **`M/TO = 24.30×` exact [`24.29×` rounded display]** score / `23.30×` `kOnly`, `243` undetected runway — *Hamilton Reconciliations #4 & #5*) + CLI exit-1 negative control `69/31 < 70.00%` at **`w11-group-q-tools.test.ts:543`** (`horology: 65 -> 70`), **`L1560-1561`** (`64/36 -> 69/31`), and **`L1577`** (`'thresholds.break 65.00%' -> 'thresholds.break 70.00%'`) (`0` urgent shard splits, max shard `cam-backplot-b = 27.53 min <= 33.0 min` watch); confirm **`Q-04` `11`-group hold** (`scripts/run-lint.mjs` unchanged, `10.22–10.23 s < 10.60 s` watch). **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/cam` | `packages/cam/src/holemaking/thread-milling-kinematics.ts` | `[NEW]` *(Ph. 34A Track B)* | Pure-TS `EQ-CAM-016` ISO 68-1 / ASME B1.1 $60^\circ$ basic profile, minor-bore entry clearance & helical lead angle (`Trap C7`), internal/external centerline feed compensation (`Trap C8`), constant-chip-area multi-pass allocation, Kienzle neck deflection & 3-wire over-wire inspection (`Trap C9`), 1:1 `mm` `Export2DDocument` (`buildThreadMillSchematic2D`), 3D helical overlay segments, Haas/PathPilot `G02`/`G03` NC & Bridgeport DRO-only `.md` (`0` forbidden G/M tokens), and `K-08 3×` LF-only Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`24` exports). |
| `@sjcad/cam` | `packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` | `[NEW]` *(Ph. 34A Track B)* | Pure-TS `EQ-CAM-017` deep-hole twist-drill Kienzle thrust/torque/power, Euler buckling, torsional shear & parabolic $L/D$ peck schedule (`Trap C10`), rigid-tap `%Thread` cutting vs forming tap-drill sizing, tap torque/shear (`Trap C11`), blind-hole spindle-deceleration overtravel crash guard & Bridgeport manual DRO warning (`Trap C12`), 1:1 `mm` `Export2DDocument` (`buildHolemakingSchematic2D`), unified `buildHolemakingWorkbench()` emitting combined SVG + `AC1015` DXF + 3D overlay + multi-dialect NC/DRO + `K-08 3×` LF-only Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`29` exports). |
| `@sjcad/cam` | `packages/cam/src/holemaking/index.ts` | `[NEW]` *(Ph. 34A Track B)* | Subfolder barrel ONLY re-exporting `./thread-milling-kinematics.js` & `./deep-hole-and-rigid-tap.js` (`packages/cam/src/index.ts` & `stryker.config.json` stay untouched during Track B -> strictly **`+0 B` App JS**!). |
| `@sjcad/cam` | `packages/cam/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 34A Track B)* | **MANDATORY LIVE CATCH:** Append `'tests/holemaking/thread-milling-kinematics.test.ts'` & `'tests/holemaking/deep-hole-and-rigid-tap.test.ts'` to explicit `14`-file `include` array at **`L11-26`** (`14 -> 16`; zero overlap with Track A!). |
| `@sjcad/cam` | `packages/cam/tests/holemaking/{thread-milling-kinematics,deep-hole-and-rigid-tap}.test.ts` | `[NEW]` *(Ph. 34A Track B)* | Pure-TS Node Vitest suites (`0` OCCT imports) verifying all `20` IEEE-754 fixtures + `'owner-calibrated'` overrides + every singularity throw + 1:1 SVG/`AC1015` DXF (`auditDxf` `0` errors, `<= 1e-4 mm` envelope parity) + Bridgeport `findForbiddenCncCodeTokens() === 0` + `K-08 3×` SHA-256 -> `>= 92%` V8 lines, **`>= 80%` local Stryker** on BOTH modules. |
| `@sjcad/cam` & `Q-01` | `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 34B Track C)* | Append `export * from './holemaking/index.js';` right after **`packages/cam/src/index.ts:98`** (`0` `TS2308` across `419` root-barreled / `429` all-src symbols); append `"src/holemaking/thread-milling-kinematics.ts"` & `"src/holemaking/deep-hole-and-rigid-tap.ts"` after **`packages/cam/stryker.config.json:41`** (**HOLD `L46` `"break": 49` during expansion!**); register `cam-holemaking-thread-mill` & `cam-holemaking-drill-tap` right after `run-mutation-summary.mjs:184`, `mutation.yml:655` (update `L1,12,776`), and `w11-group-q-tools.test.ts:536-537,633,768-788,983-984,1836-1901` (`123 -> 125` shards, `cam 26 -> 28`, `118 -> 120` Ph. 2A modules, `135 -> 137` pure modules, `20` split files preserved!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 34B Track C)* | Append `'holemaking-thread-tap'` to `CamUiStrategyId` (`L1577-1585`); add `CamHolemakingGenerateParams`, `CamHolemakingSummaryMeta`, `CamHolemakingPostParams`, `CamHolemakingPostReport` right after `L1694`, plus optional `holemaking?` (`L1741`), `holemakingMeta?` (`L1785`), `holemakingPost?` (`L1820`), `holemakingPostReport?` (`L1838`) (**`52 -> 52` unchanged `WorkerRequest` variants at `L1932-2203`!**); add `handleGenerateHolemakingCam()` & `buildHolemakingCamPostPayload()` right after `L7811`, wired into `handleGenerateCamToolpath` (`L7816`) & `handlePostProcessCamProgram` (`L7969`) returning `Float32Array` `overlay` transferables -> **`0` OCCT calls (`P-13 = 0`)**. |
| `@sjcad/app` | `packages/app/src/ui/cam-panel.ts` | `[EDIT]` *(Ph. 34B Track C)* | Append `'holemaking-thread-tap'` to `CAM_STRATEGY_OPTIONS` (`L94-102`); add pure `validateCamHolemakingInput` & `formatHolemakingSummary` (wired at `L263` -> `0` `main.ts` edits!); mount `[hidden]` `this.#hmControlsEl` (`className = 'mach-d02-body'`, `data-testid="cam-holemaking-controls"`, `.hidden = true`, `.style.display = 'none'`) right after `L599` & append after `L612`; preserve `isWh` (`L601`) & `highspeed` toggle (`L603`) **verbatim**; sync both linear `mm` inputs (`cam-hm-cutter-dia-mm`, `cam-hm-hole-depth-mm`) via `mmVals` + `bindMmFields` (`L626`) + `syncUnitFieldGroup` (`L690-708`, `0.000 µm` parity); render `hmPost`/`hmMeta` right after `L909`; `0` runtime `@sjcad/cam` imports (**`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, `0.0000%` drift on `01`–`36`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 34B Track C)* | Append `{ value: 'holemaking-thread-tap', label: 'Holemaking, Thread-Milling & Rigid-Tapping Bench' }` to `uiSelectOptions['cam-strategy-select']`; add `5` `uiSelectOptions` (`cam-hm-mode-select`, `cam-hm-machine-select`, `cam-hm-thread-preset-select`, `cam-hm-thread-side-select`, `cam-hm-tap-style-select`) (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh; insert `10` lexicographic `OR-14` `cam-hm-*` entries (`797 -> 807`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w33-horology-complications-bench,w34-cam-holemaking-thread-tap,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w34-cam-holemaking-thread-tap}.spec.ts`, `packages/app/handson/scripts/37-w34-cam-holemaking-thread-tap.handson.ts`, `docs/handson/scripts/37-w34-cam-holemaking-thread-tap.md`, `docs/manual/{README,07-cam-toolpaths-simulation-and-posts,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 34B Track C)* | Relax **`w33-horology-complications-bench.test.ts:142`** (`toHaveLength(797)` -> `toBeGreaterThanOrEqual(797)`); new `w34-cam-holemaking-thread-tap.test.ts` locking `807/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `0.000 µm` parity across both linear inputs, 1:1 SVG/`AC1015` DXF (`auditDxf`), Bridgeport `0` forbidden tokens, & `K-08 3×`; `OR-18` `91 -> 93` (`EQ-CAM-016`/`EQ-CAM-017` under `## 16`–`## 17` in `07-cam-toolpaths-simulation-and-posts.md` after `L265`, `"1.23.0"`, preserving `"adr"`, `manual-science-audit.test.ts:503,507` `32 -> 33` tests); Playwright E2E (`64 -> 65` tests across `42 -> 43` `.spec.ts` files) + `hover-help.spec.ts:259-263`; Layer 2 Script `37` (`155 -> 159`, `4/4 PROVED_FAIL`, `0` hooks, **`36/36` historical golden dirs `01`–`36` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`53` New vs `366` Barrel / `376` All-Src = `0` Collisions)

An empirical Node.js export walker executed directly against `/var/tmp/sjcad-w34-plan/packages/cam/src/**` (`34` `.ts` files, `366` root-barreled exports, `376` all-src exports) proved **`0` `TS2308` collisions** across all **`53` proposed new exports (`24` in Module 1 + `29` in Module 2)** against BOTH all `366` root-barreled (`419` total) AND all `376` all-src (`429` total) exports.

#### Module 1 — `packages/cam/src/holemaking/thread-milling-kinematics.ts` (`EQ-CAM-016`, `24` Exports)

```ts
import type { BoundingBox } from '@sjcad/kernel';
import type { Export2DDocument } from '@sjcad/interchange';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import type { HighSpeedMachineId } from '../highspeed/trochoidal-slot-rctf.js';

export type HolemakingErrorCode =
  | 'INVALID_THREAD_MILL_PARAMS'
  | 'INVALID_DRILL_PARAMS'
  | 'INVALID_RIGID_TAP_PARAMS'
  | 'INVALID_HOLEMAKING_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 34 helical thread-milling, peck-drilling & rigid-tapping validation. */
export class HolemakingCamError extends RangeError {
  readonly code: HolemakingErrorCode;

  constructor(code: HolemakingErrorCode, message: string) {
    super(message);
    this.name = 'HolemakingCamError';
    this.code = code;
  }
}

export type ThreadSideKind = 'internal' | 'external';
export type ThreadHandednessKind = 'right' | 'left';
export type ThreadMillCutterStyle = 'single-form' | 'multi-form';
export type ThreadStandardPresetId =
  | 'M2x0.4-horology'
  | 'M6x1.0'
  | 'M8x1.25'
  | 'M10x1.5'
  | 'M12x1.75'
  | 'UNC-1/4-20'
  | 'UNF-3/8-24';

export type ThreadMillClearanceStatus =
  | 'ok'
  | 'tight-cutter-clearance-warn'
  | 'steep-helix-ramp-warn'
  | 'steep-helix-ramp-fail'
  | 'cutter-entry-collision-fail';

export type ThreadMillFeedStatus =
  | 'ok'
  | 'feed-clamped-warn'
  | 'edge-rubbing-warn'
  | 'edge-chip-overload-fail';

export type ThreadMillDeflectionStatus =
  | 'ok'
  | 'marginal-pitch-tol-warn'
  | 'thread-deflection-fail'
  | 'wire-size-out-of-range-fail';

export interface ThreadStandardSpec {
  readonly id: ThreadStandardPresetId;
  readonly label: string;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly profileAngleDeg: number;
  readonly defaultCutterDiameterMm: number;
  readonly defaultPitchTolMm: number;
  readonly sourceTag: 'reference-default';
}

/** Zero-init-deref ISO 68-1 / ASME B1.1 thread standard presets (Wave 35 `W35-R1a` ready). */
export const THREAD_MILL_STANDARD_CATALOG: Readonly<
  Record<ThreadStandardPresetId, ThreadStandardSpec>
>;

export interface ThreadMillPassAllocation {
  readonly passIndex: number;
  readonly cumulativeRadialDepthMm: number;
  readonly deltaRadialDepthMm: number;
  readonly removedAreaMm2: number;
  readonly orbitRadiusMm: number;
}

export interface ThreeWireInspectionResult {
  readonly basicPitchDiameterMm: number;
  readonly bestWireDiameterMm: number;
  readonly minValidWireDiameterMm: number;
  readonly maxValidWireDiameterMm: number;
  readonly wireDiameterUsedMm: number;
  readonly wireInRange: boolean;
  readonly measurementOverWiresMm: number;
}

export interface ThreadMillKinematicsInput {
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly profileAngleDeg?: number | undefined; // [55, 60], default 60
  readonly side?: ThreadSideKind | undefined; // default 'internal'
  readonly handedness?: ThreadHandednessKind | undefined; // default 'right'
  readonly cutterDiameterMm: number;
  readonly neckDiameterMm?: number | undefined; // (0, cutterDiameterMm], default 0.65 * Dc
  readonly fluteCount?: number | undefined; // integer >= 1, default 3
  readonly cutterStyle?: ThreadMillCutterStyle | undefined; // default 'multi-form'
  readonly threadLengthMm?: number | undefined; // default 1.5 * majorDiameterMm
  readonly overallStickoutMm?: number | undefined; // default max(threadLengthMm + 10, 28)
  readonly radialPasses?: number | undefined; // integer [1, 12], default 2
  readonly springPasses?: number | undefined; // integer [0, 6], default 1
  readonly numberOfStarts?: number | undefined; // integer [1, 4], default 1
  readonly spindleRpm: number;
  readonly targetChipLoadMm: number;
  readonly materialId: CamMaterialPresetId;
  readonly machineId: HighSpeedMachineId;
  readonly applyCenterlineFeedComp?: boolean | undefined; // default true
  readonly pilotBoreDiameterMm?: number | undefined; // internal only, default d1
  readonly pitchDiameterTolMm?: number | undefined; // default 0.150 mm
  readonly wireDiameterMm?: number | undefined; // default best-size wire
  /** Optional shop-calibrated Kienzle k_c1.1 override (flips sourceTag -> 'owner-calibrated'). */
  readonly kc11OverrideMpa?: number | undefined;
  /** Optional shop-calibrated cutter modulus override (flips sourceTag -> 'owner-calibrated'). */
  readonly elasticModulusOverrideMpa?: number | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
}

export interface ThreadMillKinematicsResult {
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
  readonly isManualDroOnly: boolean;
  readonly side: ThreadSideKind;
  readonly handedness: ThreadHandednessKind;
  readonly fundamentalTriangleHeightMm: number;
  readonly basicPitchDiameterMm: number;
  readonly basicMinorDiameterMm: number;
  readonly externalRootDiameterMm: number;
  readonly pilotBoreDiameterMm: number | null;
  readonly radialThreadDepthMm: number;
  readonly orbitPathDiameterMm: number;
  readonly orbitPathRadiusMm: number;
  readonly entryClearanceMm: number | null;
  readonly cutterToBoreRatio: number | null;
  readonly helixLeadAngleDeg: number;
  readonly pitchHelixAngleDeg: number;
  readonly feedCompFactor: number;
  readonly targetPeripheryFeedMmPerMin: number;
  readonly programmedCenterlineFeedMmPerMin: number;
  readonly achievedPeripheryFeedMmPerMin: number;
  readonly achievedEdgeChipLoadMm: number;
  readonly feedClampedToMachine: boolean;
  readonly surfaceSpeedMPerMin: number;
  readonly totalThreadAreaMm2: number;
  readonly constantPassAreaMm2: number;
  readonly passes: readonly ThreadMillPassAllocation[];
  readonly springPasses: number;
  readonly activeToothCount: number;
  readonly specificCuttingForceMpa: number;
  readonly peakLateralForceN: number;
  readonly cuttingPowerKw: number;
  readonly tipDeflectionUm: number;
  readonly residualDeflectionUm: number;
  readonly pitchDiameterErrorUm: number;
  readonly threeWire: ThreeWireInspectionResult;
  readonly clearanceStatus: ThreadMillClearanceStatus;
  readonly feedStatus: ThreadMillFeedStatus;
  readonly deflectionStatus: ThreadMillDeflectionStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export function computeBasicThreadProfile(
  majorDiameterMm: number,
  pitchMm: number,
  profileAngleDeg?: number,
): {
  readonly fundamentalTriangleHeightMm: number;
  readonly basicPitchDiameterMm: number;
  readonly basicMinorDiameterMm: number;
  readonly externalRootDiameterMm: number;
};

export function computeConstantAreaThreadMillPasses(
  radialThreadDepthMm: number,
  radialPasses: number,
  profileAngleDeg: number,
  side: ThreadSideKind,
  majorDiameterMm: number,
  pilotBoreDiameterMm: number | null,
  cutterDiameterMm: number,
): readonly ThreadMillPassAllocation[];

export function computeThreeWireMeasurement(
  basicPitchDiameterMm: number,
  pitchMm: number,
  profileAngleDeg?: number,
  wireDiameterMm?: number,
): ThreeWireInspectionResult;

export function evaluateThreadMillKinematics(
  input: ThreadMillKinematicsInput,
): ThreadMillKinematicsResult;

export function buildThreadMillSchematic2D(
  input: ThreadMillKinematicsInput,
  result?: ThreadMillKinematicsResult,
): Export2DDocument;

export function buildThreadMillOverlaySegments(
  input: ThreadMillKinematicsInput,
  result: ThreadMillKinematicsResult,
): {
  readonly rapidSegments: readonly number[];
  readonly cutSegments: readonly number[];
  readonly boundingBox: BoundingBox;
};

export function emitThreadMillNcOrDroSnippet(
  input: ThreadMillKinematicsInput,
  result: ThreadMillKinematicsResult,
): {
  readonly code: string;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  readonly forbiddenCncTokenCount: number;
};

export function renderThreadMillMarkdown(result: ThreadMillKinematicsResult): string;
export function serializeThreadMillJson(result: ThreadMillKinematicsResult): string;
```

#### Module 2 — `packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` (`EQ-CAM-017`, `29` Exports)

```ts
import type { BoundingBox } from '@sjcad/kernel';
import type { Export2DDocument } from '@sjcad/interchange';
import type { CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import type { HighSpeedMachineId } from '../highspeed/trochoidal-slot-rctf.js';
import type {
  ThreadMillKinematicsInput,
  ThreadMillKinematicsResult,
  ThreadStandardPresetId,
} from './thread-milling-kinematics.js';

export type HolemakingToolMaterialId = 'carbide-solid' | 'hss-cobalt-m42' | 'hss-m2';
export type PeckCycleTier =
  | 'standard-g81'
  | 'chip-break-g73'
  | 'deep-peck-g83'
  | 'gundrill-pilot-required-warn'
  | 'extreme-ld-risk-fail';
export type DrillMechanicsStatus =
  | 'ok'
  | 'marginal-drill-warn'
  | 'drill-buckling-fail'
  | 'drill-torsion-fail'
  | 'drill-spindle-overload-fail'
  | 'extreme-ld-risk-fail';
export type TapStyleKind = 'cutting-tap' | 'forming-tap';
export type TapChamferKind = 'bottoming' | 'plug' | 'taper';
export type RigidTapStatus =
  | 'ok'
  | 'manual-mill-no-rigid-tap-warn'
  | 'marginal-tap-warn'
  | 'tap-drill-oversize-strip-fail'
  | 'tap-drill-undersize-seizure-fail'
  | 'tap-torsion-fail'
  | 'tap-spindle-overload-fail'
  | 'blind-bottom-crash-fail';
export type HolemakingWorkbenchMode =
  | 'thread-mill-only'
  | 'drill-and-tap-only'
  | 'full-holemaking-workbench';

export interface HolemakingToolMaterialSpec {
  readonly id: HolemakingToolMaterialId;
  readonly label: string;
  readonly elasticModulusMpa: number;
  readonly shearModulusMpa: number;
  readonly allowableShearStressMpa: number;
  readonly drillCoreRatio: number;
  readonly sourceTag: 'reference-default';
}

export interface HolemakingMaterialFactorsSpec {
  readonly id: CamMaterialPresetId;
  readonly defaultPointAngleDeg: number;
  readonly thrustChiselFactor: number;
  readonly cuttingTapTorqueFactor: number;
  readonly formingTapTorqueFactor: number;
  readonly sourceTag: 'reference-default';
}

/** Zero-init-deref drill/tap substrate catalog (Wave 35 `W35-R1a` ready). */
export const HOLEMAKING_TOOL_MATERIAL_CATALOG: Readonly<
  Record<HolemakingToolMaterialId, HolemakingToolMaterialSpec>
>;

/** Zero-init-deref alloy drill/tap mechanics factors catalog (Wave 35 `W35-R1a` ready). */
export const HOLEMAKING_MATERIAL_FACTORS_CATALOG: Readonly<
  Record<CamMaterialPresetId, HolemakingMaterialFactorsSpec>
>;

/** Reference spindle reversal deceleration rates (rev/s^2, TODO-OWNER spindle brake test). */
export const MACHINE_SPINDLE_DECEL_REV_PER_S2: Readonly<Record<HighSpeedMachineId, number>>;

export interface DeepHolePeckInput {
  readonly drillDiameterMm: number;
  readonly holeDepthMm: number;
  readonly drillOverhangMm?: number | undefined; // >= holeDepthMm, default max(holeDepthMm + 15, 4 * D)
  readonly pointAngleDeg?: number | undefined; // [90, 170], default per material
  readonly feedPerRevMm: number;
  readonly spindleRpm: number;
  readonly materialId: CamMaterialPresetId;
  readonly machineId: HighSpeedMachineId;
  readonly toolMaterialId?: HolemakingToolMaterialId | undefined; // default 'carbide-solid'
  readonly isThroughHole?: boolean | undefined; // default false
  readonly throughBreakoutMarginMm?: number | undefined; // >= 0, default 1.5
  readonly piloted?: boolean | undefined; // true => K_e=0.70, false => K_e=2.0
  readonly throughSpindleCoolant?: boolean | undefined; // default false
  /** Optional owner-calibrated Kienzle k_c1.1 override (flips sourceTag -> 'owner-calibrated'). */
  readonly kc11OverrideMpa?: number | undefined;
  /** Optional owner-calibrated chisel thrust factor override (flips sourceTag -> 'owner-calibrated'). */
  readonly chiselFactorOverride?: number | undefined;
}

export interface DeepHolePeckResult {
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly toolMaterialId: HolemakingToolMaterialId;
  readonly sourceTag: CamSourceTag;
  readonly pointAngleDeg: number;
  readonly pointHeightMm: number;
  readonly totalDrillDepthMm: number;
  readonly aspectRatioLd: number;
  readonly chipThicknessPerLipMm: number;
  readonly specificCuttingForceMpa: number;
  readonly feedRateMmPerMin: number;
  readonly drillingTorqueNm: number;
  readonly cuttingPowerKw: number;
  readonly axialThrustN: number;
  readonly coreDiameterMm: number;
  readonly eulerBucklingLoadN: number;
  readonly bucklingSafetyFactor: number;
  readonly torsionalShearStressMpa: number;
  readonly torsionSafetyFactor: number;
  readonly spindlePowerMargin: number;
  readonly spindleTorqueMargin: number;
  readonly peckTier: PeckCycleTier;
  readonly peckDepthsMm: readonly number[];
  readonly peckCount: number;
  readonly estimatedCycleTimeSec: number;
  readonly status: DrillMechanicsStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface RigidTapInput {
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly tapStyle?: TapStyleKind | undefined; // default 'cutting-tap'
  readonly tapChamfer?: TapChamferKind | undefined; // default 'bottoming'
  readonly targetThreadPct?: number | undefined; // [40, 95], default 75 cutting / 65 forming
  readonly actualPilotDrillMm?: number | undefined; // (0, majorDiameterMm), default recommended
  readonly threadDepthMm: number;
  readonly holeDepthMm: number;
  readonly isBlindHole?: boolean | undefined; // default true
  readonly spindleRpm: number;
  readonly materialId: CamMaterialPresetId;
  readonly machineId: HighSpeedMachineId;
  readonly toolMaterialId?: HolemakingToolMaterialId | undefined; // default 'hss-cobalt-m42'
  /** Optional owner-measured spindle deceleration (rev/s^2, flips sourceTag -> 'owner-calibrated'). */
  readonly spindleDecelRevPerS2?: number | undefined;
  /** Optional owner-measured tap torque factor override (flips sourceTag -> 'owner-calibrated'). */
  readonly tapTorqueFactorOverride?: number | undefined;
}

export interface RigidTapResult {
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly toolMaterialId: HolemakingToolMaterialId;
  readonly sourceTag: CamSourceTag;
  readonly isManualDroOnly: boolean;
  readonly rigidTapSupported: boolean;
  readonly tapStyle: TapStyleKind;
  readonly tapChamfer: TapChamferKind;
  readonly recommendedTapDrillMm: number;
  readonly actualPilotDrillMm: number;
  readonly actualThreadPct: number;
  readonly synchronizedFeedMmPerMin: number;
  readonly tapTorqueNm: number;
  readonly tapPowerKw: number;
  readonly tapCoreDiameterMm: number;
  readonly tapShearStressMpa: number;
  readonly tapShearSafetyFactor: number;
  readonly chamferLengthMm: number;
  readonly spindleDecelRevPerS2: number;
  readonly spindleStopTimeSec: number;
  readonly overtravelRevolutions: number;
  readonly overtravelDepthMm: number;
  readonly chipClearanceReqMm: number;
  readonly bottomClearanceMm: number | null;
  readonly minSafeBlindHoleDepthMm: number;
  readonly status: RigidTapStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface HolemakingOverlaySegments {
  readonly rapidSegments: readonly number[];
  readonly cutSegments: readonly number[];
  readonly boundingBox: BoundingBox;
}

export interface HolemakingWorkbenchInput {
  readonly mode: HolemakingWorkbenchMode;
  readonly threadPresetId?: ThreadStandardPresetId | undefined;
  readonly threadMill?: ThreadMillKinematicsInput | undefined;
  readonly drill?: DeepHolePeckInput | undefined;
  readonly rigidTap?: RigidTapInput | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
}

export interface HolemakingWorkbenchResult {
  readonly mode: HolemakingWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
  readonly isManualDroOnly: boolean;
  readonly threadMill: ThreadMillKinematicsResult | null;
  readonly drill: DeepHolePeckResult | null;
  readonly rigidTap: RigidTapResult | null;
  readonly schematic2D: Export2DDocument;
  readonly schematicSvg: string;
  readonly schematicDxf: string;
  readonly segments: HolemakingOverlaySegments;
  readonly ncSnippet: string;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  readonly forbiddenCncTokenCount: number;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function computeTapDrillDiameterMm(
  majorDiameterMm: number,
  pitchMm: number,
  tapStyle: TapStyleKind,
  targetThreadPct: number,
): number;

export function buildParabolicPeckSchedule(
  drillDiameterMm: number,
  totalDrillDepthMm: number,
  aspectRatioLd: number,
  throughSpindleCoolant?: boolean,
): { readonly peckTier: PeckCycleTier; readonly peckDepthsMm: readonly number[] };

export function evaluateDeepHolePeckDrilling(input: DeepHolePeckInput): DeepHolePeckResult;
export function evaluateRigidTapping(input: RigidTapInput): RigidTapResult;
export function buildHolemakingSchematic2D(
  drillResult: DeepHolePeckResult | null,
  tapResult: RigidTapResult | null,
  majorDiameterMm?: number,
): Export2DDocument;
export function buildHolemakingWorkbench(input: HolemakingWorkbenchInput): HolemakingWorkbenchResult;
export function renderDeepHoleAndTapMarkdown(
  drill: DeepHolePeckResult | null,
  tap: RigidTapResult | null,
): string;
export function serializeDeepHoleAndTapJson(
  drill: DeepHolePeckResult | null,
  tap: RigidTapResult | null,
): string;
export function renderHolemakingWorkbenchMarkdown(result: HolemakingWorkbenchResult): string;
export function serializeHolemakingWorkbenchJson(result: HolemakingWorkbenchResult): string;
```

---

### 3.3 Pure-TS 1:1 2D SVG/DXF Schematic Contract (`@sjcad/interchange`, `<= 1e-4 mm` Parity)

Both `buildThreadMillSchematic2D()` and `buildHolemakingSchematic2D()` emit canonical `Export2DDocument` objects (`precisionProfile: 'machining'`, `units: 'mm'`, `bounds: computeDocumentBounds(layers)`) using `@sjcad/interchange` with zero OCCT/DOM imports:

1. **Thread-Mill 2D Schematic (`buildThreadMillSchematic2D` — *Hamilton Reconciliation #2*):**
   - **`cut` layer:** Left top-view concentric circles centered at `(0, 0)` (major diameter `D_m`, pilot bore `d_bore` or external root `d_3`, and multi-pass concentric orbit circles `R_path,k`), plus right side-view 3-pitch $60^\circ$ V-thread tooth cross-section polygon (`ensurePolygonWinding(..., 'ccw')`, spanning `x ∈ [R_leftOuter + 4.0, R_leftOuter + 4.0 + 3*P]`, `y ∈ [-D_m/2, +D_m/2]`), where **`R_leftOuter = side === 'internal' ? D_m / 2 : R_path + D_c / 2`**. This preserves internal `BaseC1`'s exact **`18.500000 × 10.324760 mm`** bounds while cleanly separating external `BaseC1-ext`'s cutter OD circle (`R_path + D_c/2 = 12.079848 mm`) from the right-side V-thread view (`x >= 16.079848 mm`) with zero overlapping contours!
   - **`construction` layer:** Pitch diameter reference circle (`d_2/2`), cutter OD circle (`D_c/2`) positioned at `(R_path, 0)`, and exact 3-wire inspection circles (`radius = W_used / 2`) centered at `y = ±(M_ow/2 - W_used/2)` so the top/bottom tangent span equals exact **`M_ow`** (`BaseC1` exact outer envelope: **`18.500000 × 10.324760 mm`**!).
2. **Deep-Hole & Rigid-Tap 2D Section Schematic (`buildHolemakingSchematic2D` — *Hamilton Reconciliation #2*):**
   - **`cut` layer:** Closed CCW workpiece cross-section block (`D_block = max(20.0, 2.5 * D_nom)`, `H_block = max(L_hole + 5.0, minSafeBlindHoleDepth + 2.0)` -> `BaseC3` exact outer envelope **`25.000000 × 27.000000 mm`**) and drilled hole contour (`±D_drill/2` down to cylindrical wall shoulder **`y = -Math.max(0, L_hole - h_point)`** — preventing inverted walls above `y = 0` on shallow blind holes where `L_hole < h_point`! — terminating in the exact conical drill-point tip at `y = -L_hole`).
   - **`construction` layer:** Horizontal datum callout lines at full-thread depth (`y = -L_thread`), tap chamfer bottom (`y = -(L_thread + L_chamfer)`), and spindle-deceleration overtravel bottom (`y = -(L_thread + L_chamfer + dz_overtravel)`) making blind-bottom crashes (`Trap C12a`) immediately visible!
3. **Deterministic 1:1 Exporters (`K-08 3×` SHA-256 Byte-Identical):**
   - `schematicSvg = exportToSvg(schematic2D, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.08, includeConstruction: true }).content` (LF-only, zero timestamps, `precisionDigits = 6`).
   - `schematicDxf = exportToDxf(schematic2D, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content` (`auditDxf(schematicDxf)` passes with `$INSUNITS = 4`, `$MEASUREMENT = 1`, `0` errors).

---

### 3.4 Input Validation Rules, Error Codes & Singularity Guards

Every invalid domain or singularity input throws `new HolemakingCamError(code, message)` (`RangeError` subclass); zero silent `NaN`, `Infinity`, or divide-by-zero outputs are ever permitted:

| Function | Error Code | Exact Hard Throws & Singularity Guards |
| :--- | :--- | :--- |
| `evaluateThreadMillKinematics` | `'INVALID_THREAD_MILL_PARAMS'` | Non-finite numeric input; `majorDiameterMm <= 0`; `pitchMm <= 0`; `profileAngleDeg ∉ [55, 60]`; `(17/12)*H >= majorDiameterMm` (guarantees $d_1 > 0, d_3 > 0$); invalid `side`, `handedness`, `cutterStyle`, `materialId`, `machineId`; `cutterDiameterMm <= 0`; **`side === 'internal' && cutterDiameterMm >= majorDiameterMm`** (guarantees $D_{\text{path}} > 0$ so zero divide-by-zero in $\beta_{\text{helix}}$ and $k_{\text{feed}}$!); `neckDiameterMm <= 0 \|\| neckDiameterMm > cutterDiameterMm`; non-integer or `fluteCount < 1`; `threadLengthMm <= 0`; `overallStickoutMm <= 0`; **`side === 'internal' && overallStickoutMm < threadLengthMm`** *(Hamilton Reconciliation #1: internal thread mill shorter than `threadLengthMm` crashes collet/holder into workpiece face!)*; non-integer or `radialPasses ∉ [1, 12]`; non-integer or `springPasses ∉ [0, 6]`; non-integer or `numberOfStarts ∉ [1, 4]`; `spindleRpm <= 0`; `targetChipLoadMm <= 0`; `pilotBoreDiameterMm` (if given) `∉ (0, majorDiameterMm)`; `pitchDiameterTolMm <= 0`; `wireDiameterMm` (if given) `<= 0`; `kc11OverrideMpa <= 0`; `elasticModulusOverrideMpa <= 0`. |
| `evaluateDeepHolePeckDrilling` | `'INVALID_DRILL_PARAMS'` | Non-finite numeric input; `drillDiameterMm <= 0`; `holeDepthMm <= 0`; `drillOverhangMm < holeDepthMm`; `pointAngleDeg ∉ [90, 170]` (guarantees finite positive $\tan(\theta_{\text{tip}}/2)$!); `feedPerRevMm <= 0`; `spindleRpm <= 0`; `throughBreakoutMarginMm < 0`; unknown `materialId`, `machineId`, `toolMaterialId`; `kc11OverrideMpa <= 0`; `chiselFactorOverride <= 0`. |
| `evaluateRigidTapping` | `'INVALID_RIGID_TAP_PARAMS'` | Non-finite numeric input; `majorDiameterMm <= 0`; `pitchMm <= 0`; `1.25*H >= majorDiameterMm` (guarantees $d_1 > 0$); invalid `tapStyle`, `tapChamfer`, `materialId`, `machineId`, `toolMaterialId`; `targetThreadPct ∉ [40, 95]`; `actualPilotDrillMm` (if given) `∉ (0, majorDiameterMm)` (guarantees $T_{\%,\text{actual}} > 0$!); `threadDepthMm <= 0`; `holeDepthMm <= 0`; `spindleRpm <= 0`; `spindleDecelRevPerS2 <= 0`; `tapTorqueFactorOverride <= 0`. |
| `buildHolemakingWorkbench` | `'INVALID_HOLEMAKING_WORKBENCH_PARAMS'` | Invalid `mode` or unknown `threadPresetId`; supplies canonical `BaseC1`/`BaseC2`/`BaseC3` defaults when an active sub-input is omitted and propagates sub-engine `HolemakingCamError` codes cleanly. |

---

### 3.5 Worker Protocol, `CamPanel` Controls, Undo/Redo Model, `OR-14` / `OR-18` & Wave 35 `W35-R1a` Hooks

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1932-2203`):**
   - Append `'holemaking-thread-tap'` to `CamUiStrategyId` (`L1577-1585`).
   - Add `CamHolemakingGenerateParams`, `CamHolemakingSummaryMeta`, `CamHolemakingPostParams`, and `CamHolemakingPostReport` right after `CamHighSpeedPostReport` (`L1694`), plus strictly optional:
     - `readonly holemaking?: CamHolemakingGenerateParams | undefined;` on `CamGenerateRequestParams` (`L1741`).
     - `readonly holemakingMeta?: CamHolemakingSummaryMeta | undefined;` on `CamGenerateResultPayload` (`L1785`).
     - `readonly holemakingPost?: CamHolemakingPostParams | undefined;` on `CamPostRequestParams` (`L1820`).
     - `readonly holemakingPostReport?: CamHolemakingPostReport | undefined;` on `CamPostResultPayload` (`L1838`).
   - `GENERATE_CAM_TOOLPATH` (`L2154`) -> `CAM_TOOLPATH_GENERATED` (`L2458`) and `POST_PROCESS_CAM_PROGRAM` (`L2164`) -> `CAM_POST_PROCESSED` (`L2470`) remain verbatim -> strictly **`52 -> 52`** `WorkerRequest` variants.
2. **`packages/app/src/worker/cad.worker.ts` (`0` OCCT Calls, `P-13 = 0`):**
   - Add pure-TS `export function handleGenerateHolemakingCam(params)` & `export function buildHolemakingCamPostPayload(params, activeResult, activeInput)` right after `buildHighSpeedCamPostPayload` (`L7811`), invoking `buildHolemakingWorkbench(...)` and returning zero-copy `Float32Array` `overlay` transferables (`3` buffers: `rapidSegments`, `cutSegments`, `axisTickSegments`).
   - Wire `if (params.holemaking?.enabled === true)` inside `handleGenerateCamToolpath` (`L7816`) and `if (params.holemakingPost?.enabled === true)` inside `handlePostProcessCamProgram` (`L7969`).
3. **`packages/app/src/ui/cam-panel.ts` (`0` Runtime `@sjcad/cam` Imports, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Append `{ value: 'holemaking-thread-tap', label: 'Holemaking, Thread-Milling & Rigid-Tapping Bench' }` to `CAM_STRATEGY_OPTIONS` (`L94-102`) AND identically to `shop-catalogs-v1.json` `uiSelectOptions['cam-strategy-select']` (preserving `w24-workholding-and-probing.test.ts:132`!).
   - Preserve `const isWh = this.#stratSel.value === 'workholding-and-probing';` (`L601`) and `setDisplayVisible(this.#hsControlsEl, this.#stratSel.value === 'highspeed-trochoidal-sld');` (`L603`) **verbatim**, appending `setDisplayVisible(this.#hmControlsEl, this.#stratSel.value === 'holemaking-thread-tap');`.
   - Mount `[hidden]` `this.#hmControlsEl` (`className = 'mach-d02-body'`, `data-testid="cam-holemaking-controls"`, `.hidden = true`, `.style.display = 'none'`) right after `this.#hsControlsEl` (`L612`), hosting **`10` interactive controls** (`5` selects + `3` numeric inputs + `1` checkbox + `1` action button, `1`-to-`1` with `10` new `OR-14` entries):
     - **5 Selects (offloaded to `shop-catalogs-v1.json` `uiSelectOptions`, `+0 B` prod JS):**
       1. `cam-hm-mode-select`: `full-holemaking-workbench`, `thread-mill-only`, `drill-and-tap-only`
       2. `cam-hm-machine-select`: `haas-mini-mill`, `tormach-1100mx`, `bridgeport-series-1`
       3. `cam-hm-thread-preset-select`: `M10x1.5`, `M8x1.25`, `M6x1.0`, `M12x1.75`, `UNC-1/4-20`, `UNF-3/8-24`, `M2x0.4-horology`
       4. `cam-hm-thread-side-select`: `internal`, `external`
       5. `cam-hm-tap-style-select`: `cutting-tap`, `forming-tap`
     - **3 Numeric Inputs (`2` linear `mm` inputs unit-synced via `mmVals` + `bindMmFields` + `syncUnitFieldGroup` at `L626,690-708` for exact `0.000 µm` `mm`/`µm`/`in` parity):**
       6. `cam-hm-cutter-dia-mm` (`Thread-Mill Ø`, default `6.0`, linear unit-synced)
       7. `cam-hm-hole-depth-mm` (`Hole Depth`, default `22.0`, linear unit-synced)
       8. `cam-hm-tap-rpm` (`Tap RPM`, default `600`, rev/min)
     - **1 Checkbox & 1 Action Button:**
       9. `cam-hm-apply-comp-cb` (`Centerline Feed Comp`, default `checked = true`)
       10. `cam-hm-emit-nc-btn` (`Emit Thread/Tap NC or DRO Sheet`, triggers `cb.onPostProcess({ dialect, holemakingPost })`)
   - Output banner `data-testid="cam-hm-status"` and `<pre>` `data-testid="cam-hm-preview"` (reusing `horo-sheet-pre`).
4. **Deterministic Undo / Redo & Serialization Model:**
   - Identical to Wave 24 & Wave 30 (`main.ts:2718-2755`): `CamPanel` emits immutable plain-JSON `CamGenerateRequestParams` / `CamPostRequestParams` snapshots to the Dedicated Web Worker, which returns stateless `CamGenerateResultPayload` / `CamPostResultPayload` results with `0` mutation to the parametric 3D CAD feature tree (`DocumentSession` undo/redo remains 100% deterministic and untouched, `P-13 = 0`).
   - All emitted NC/DRO snippets, Markdown sheets, JSON reports, 1:1 SVGs, and `AC1015` DXFs are strictly **LF-only, zero-timestamp, fixed-precision `K-08 3×` SHA-256 byte-identical**.
5. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `797 -> 807` Entries / `33` Prefixes Unchanged):**
   All `10` keys mechanically verified **`0` collisions** against all `797` live entries, strictly lexicographically sorted under `'CAM & Toolpaths'`, `0` `M*` jargon:
   - `cam-hm-apply-comp-cb`, `cam-hm-cutter-dia-mm`, `cam-hm-emit-nc-btn`, `cam-hm-hole-depth-mm`, `cam-hm-machine-select`, `cam-hm-mode-select`, `cam-hm-tap-rpm`, `cam-hm-tap-style-select`, `cam-hm-thread-preset-select`, `cam-hm-thread-side-select`.
   - Relax **`packages/app/tests/w33-horology-complications-bench.test.ts:142`** (`expect(entryKeys.length).toBeGreaterThanOrEqual(797)`) and lock exact `807 / 33` in new `packages/app/tests/w34-cam-holemaking-thread-tap.test.ts`.
6. **`OR-18` (`docs/manual/formula-registry.json`: `91 -> 93` `EQ-*`, `"platformVersion": "1.23.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-CAM-016`** (`## 16`) and **`EQ-CAM-017`** (`## 17`) in **`docs/manual/07-cam-toolpaths-simulation-and-posts.md`** (after `L265`), add `Trap C7`–`Trap C12` rows in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (after `L123`), update `docs/manual/README.md` (`v1.23.0`, `93` formulas), and update `packages/app/tests/manual-science-audit.test.ts:503,507` (`'1.23.0'`, `93`, adding live test `#33`).
7. **Static Catalog Hygiene (Forward Hook for Wave 35 `W35-R1a`):**
   - All `4` top-level `readonly` reference catalogs (`THREAD_MILL_STANDARD_CATALOG`, `HOLEMAKING_TOOL_MATERIAL_CATALOG`, `HOLEMAKING_MATERIAL_FACTORS_CATALOG`, `MACHINE_SPINDLE_DECEL_REV_PER_S2`) are strictly zero-init-deref `Object.freeze(...)` plain-JSON lookup objects explicitly designed for clean Wave 35 `W35-R1a` build-time externalization into `shop-catalogs-v1.json` (`0` domain `.ts` edits required!).

---

## 4. Exact First-Principles Physics, Closed-Form Equations & Reference Catalogs

All calculations execute in canonical IEEE-754 `binary64` SI-millimeter units (**`mm`**, **`µm`**, **`deg`**, **`rev/min`**, **`mm/rev`**, **`mm/min`**, **`N`**, **`N·m`**, **`kW`**, **`MPa`** $= \text{N/mm}^2$, **`cm³/min`**, **`s`**) under the `machining` precision profile (`1e-3 mm` B-Rep / `1e-5 mm` solver). Every reference catalog carries `sourceTag: 'reference-default'` and flips strictly to `'owner-calibrated'` ONLY when an explicit physical shop calibration override (`kc11OverrideMpa`, `elasticModulusOverrideMpa`, `chiselFactorOverride`, `spindleDecelRevPerS2`, `tapTorqueFactorOverride`) is supplied.

### 4.1 `EQ-CAM-016` — Helical Thread-Milling Kinematics, Centerline Feed Compensation, Constant-Chip-Area Multi-Pass Allocation, Shank Deflection & 3-Wire Inspection (`Trap C7`–`Trap C9`)

1. **ISO 68-1 / ASME B1.1 Basic Profile, Minor-Bore Entry Clearance & Helical Lead Angle (`Trap C7`):**
   With $\theta_t = \alpha_t / 2$ ($\alpha_t = 60^\circ$ default):
   $$H = \frac{P}{2\tan\theta_t}, \qquad d_2 = D_m - \frac{3}{4}H, \qquad d_1 = D_m - \frac{5}{4}H, \qquad d_3 = D_m - \frac{17}{12}H$$
   $$h_{\text{rad}} = \begin{cases} \dfrac{D_m - D_{\text{bore}}}{2} & (\text{internal, default } D_{\text{bore}} = d_1) \\[6pt] \dfrac{17}{24}H & (\text{external}) \end{cases}, \qquad D_{\text{path}} = \begin{cases} D_m - D_c & (\text{internal}) \\ d_3 + D_c & (\text{external}) \end{cases}, \qquad D_{\text{tip}} = \begin{cases} D_m & (\text{internal}) \\ d_3 & (\text{external}) \end{cases}$$
   $$c_{\text{entry}} = D_{\text{bore}} - D_c \quad (\text{internal; } \text{null external}), \qquad \beta_{\text{helix}} = \arctan\!\left(\frac{n_{\text{starts}} P}{\pi D_{\text{path}}}\right)\frac{180^\circ}{\pi}$$
   - **Strict `ThreadMillClearanceStatus` Precedence:** (1) internal & $c_{\text{entry}} \le 0.20\text{ mm} \to$ `'cutter-entry-collision-fail'`; (2) $\beta_{\text{helix}} > 20.0^\circ \to$ `'steep-helix-ramp-fail'`; (3) $\beta_{\text{helix}} > 12.0^\circ \to$ `'steep-helix-ramp-warn'`; (4) internal & ($c_{\text{entry}} < 0.80\text{ mm}$ or $D_c / D_{\text{bore}} > 0.80$) $\to$ `'tight-cutter-clearance-warn'`; (5) else `'ok'`.

2. **Internal / External Centerline Feed Compensation & Achieved Cutting-Edge Chip Load (`Trap C8`):**
   $$k_{\text{feed}} = \frac{D_{\text{path}}}{D_{\text{tip}}}, \qquad F_{p,\text{target}} = N z f_{z,\text{target}}, \qquad F_{c,\text{target}} = \text{applyComp} \;?\; F_{p,\text{target}} k_{\text{feed}} : F_{p,\text{target}}$$
   $$F_{c,\text{prog}} = \min(F_{c,\text{target}},\; v_{f,\max,\text{mach}}), \qquad F_{p,\text{actual}} = \frac{F_{c,\text{prog}}}{k_{\text{feed}}}, \qquad f_{z,\text{edge,actual}} = \frac{F_{p,\text{actual}}}{N z}$$
   - **Strict `ThreadMillFeedStatus` Precedence:** (1) $f_{z,\text{edge,actual}} > 1.50\,f_{z,\text{target}} + 10^{-12} \to$ `'edge-chip-overload-fail'`; (2) $f_{z,\text{edge,actual}} < h_{\min,\text{mat}} - 10^{-12} \to$ `'edge-rubbing-warn'`; (3) `feedClampedToMachine` $\to$ `'feed-clamped-warn'`; (4) else `'ok'`.

3. **Constant-Chip-Area Multi-Pass Allocation, Pass-$k$ Orbit Radius, Neck Deflection, 3-Wire Metrology & Climb Helical NC / Bridgeport DRO Rules (`Trap C9`, *Hamilton Reconciliation #1*):**
   $$d_k = h_{\text{rad}}\sqrt{\frac{k}{N_p}}, \qquad \Delta d_k = d_k - d_{k-1}, \qquad \Delta A_k = (d_k^2 - d_{k-1}^2)\tan\theta_t = \frac{h_{\text{rad}}^2\tan\theta_t}{N_p} = \text{const} \quad (k = 1 \dots N_p)$$
   $$R_{\text{path},k} = \begin{cases} \dfrac{D_{\text{bore}}}{2} + d_k - \dfrac{D_c}{2} & (\text{internal}) \\[6pt] \dfrac{D_m}{2} - d_k + \dfrac{D_c}{2} & (\text{external}) \end{cases} \quad \left(\text{landing on exact } \frac{D_{\text{path}}}{2} \text{ at } k = N_p\right)$$
   $$n_{\text{teeth}} = \text{single-form} \;?\; 1 : \max\!\left(1, \left\lfloor\frac{L_{\text{thread}}}{P}\right\rfloor\right), \qquad k_c = k_{c1.1}\,\max(f_{z,\text{edge,actual}}, 0.005)^{-m_c}$$
   $$Q_k = \frac{n_{\text{teeth}}\,\Delta A_k\,F_{p,\text{actual}}}{1000}\;[\text{cm}^3/\text{min}], \qquad P_{\text{cut}} = \frac{k_c Q_k}{60{,}000}\;[\text{kW}], \qquad F_{t,\text{mean}} = \frac{k_c Q_k}{\pi D_c N / 1000}\;[\text{N}]$$
   $$\theta_{e,1} = \arccos\!\left(\operatorname{clamp}_{[-1,1]}\!\left(1 - \frac{2\min(\Delta d_1, D_c)}{D_c}\right)\right), \qquad z_{\text{eng}} = \max\!\left(0.15,\; \frac{z\,\theta_{e,1}}{2\pi}\right), \qquad F_{\text{lat}} = \frac{F_{t,\text{mean}}}{\min(1, z_{\text{eng}})}\sqrt{1 + K_r^2}$$
   $$I_{\text{neck}} = \frac{\pi D_{\text{neck}}^4}{64}, \qquad \delta_{\text{tip}} = \frac{F_{\text{lat}} L^3}{3 E I_{\text{neck}}}, \qquad \delta_{\text{res}} = \delta_{\text{tip}} \cdot 0.25^{N_{\text{spring}}}, \qquad \Delta d_{2,\text{defl}} = 2\,\delta_{\text{res}}$$
   $$W_{\text{best}} = \frac{P}{2\cos\theta_t}, \qquad W \in [0.505 P,\; 1.010 P], \qquad M_{\text{ow}} = d_2 + W\!\left(1 + \frac{1}{\sin\theta_t}\right) - H$$
   - **Climb-Milling Helical `G02`/`G03` Direction, `I`/`J` Signs & `OR-04` Bridgeport Plain-English Lock (*Hamilton Reconciliation #1*):** In `emitThreadMillNcOrDroSnippet` (spindle CW `M03`, starting at `(X = +R_path, Y = 0)` with incremental arc center **`I = -R_path, J = 0.000`**): internal RH (bottom-up climb) = **`G03 Z+P`**; internal LH (top-down climb) = **`G02 Z-P`**; external RH (top-down climb) = **`G02 Z-P`**; external LH (bottom-up climb) = **`G03 Z+P`**, wrapped in safe modal headers (`G90 G94 G17 G21` [or `G20`] `G40 G49 G80`). On `bridgeport-series-1` (`.md`), spell ALL operations strictly in plain English (`"peck-drill schedule"`, `"helical thread-mill"`, `"manual hand-tap"`, `"3-wire inspection"`) — NEVER `"G81"`, `"G73"`, `"G83"`, `"G84"`, `"G02"`, `"G03"`, `"M03"`, `"M29"`, or bare `"M2"` without `"x0.4"`/`"thread"` so `findForbiddenCncCodeTokens(code).length === 0` (`packages/interchange/src/3d/setup-sheet.ts:249`) holds unconditionally!
   - **Strict `ThreadMillDeflectionStatus` Precedence:** (1) `!wireInRange` $\to$ `'wire-size-out-of-range-fail'`; (2) $\Delta d_{2,\text{defl}} > \text{pitchDiameterTolMm} \to$ `'thread-deflection-fail'`; (3) $\Delta d_{2,\text{defl}} > 0.65\,\text{pitchDiameterTolMm} \to$ `'marginal-pitch-tol-warn'`; (4) else `'ok'`.

4. **Reference Thread Standard Catalog (`THREAD_MILL_STANDARD_CATALOG`, `sourceTag: 'reference-default'`):**

| Preset ID | $D_m$ (mm) | $P$ (mm) | $H$ (mm) | Basic $d_2$ (mm) | Basic $d_1$ (mm) | $W_{\text{best}}$ (mm) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `'M2x0.4-horology'` | `2.000` | `0.400000` | `0.346410162` | `1.740192379` | `1.566987298` | `0.230940108` |
| `'M6x1.0'` | `6.000` | `1.000000` | `0.866025404` | `5.350480947` | `4.917468245` | `0.577350269` |
| `'M8x1.25'` | `8.000` | `1.250000` | `1.082531755` | `7.188101184` | `6.646835307` | `0.721687837` |
| `'M10x1.5'` | `10.000` | `1.500000` | `1.299038106` | `9.025721421` | `8.376202368` | `0.866025404` |
| `'M12x1.75'` | `12.000` | `1.750000` | `1.515544457` | `10.86334166` | `10.10556943` | `1.010362971` |
| `'UNC-1/4-20'` | `6.350` | `25.4 / 20` (`1.270000`) | `1.099852263` | `5.525110803` | `4.975184671` | `0.733234842` |
| `'UNF-3/8-24'` | `9.525` | **`25.4 / 24`** (`1.058333333`) | `0.916543552` | `8.837592336` | `8.379320560` | `0.611029035` |

> **Exact Pitch Guard (*Hamilton Reconciliation #1*):** `THREAD_MILL_STANDARD_CATALOG['UNF-3/8-24']` **MUST** store exact IEEE-754 **`pitchMm: 25.4 / 24`** (`1.0583333333333333 mm`) — never truncated `1.058333` (which introduces a `3.150e-7` relative error on `H`, `d_2`, `d_1`, and `W_best`).

---

### 4.2 `EQ-CAM-017` — Deep-Hole Peck-Drilling Mechanics & Rigid-Tapping Overtravel / `%Thread` Mechanics (`Trap C10`–`Trap C12`)

1. **Twist-Drill Kienzle Thrust/Torque/Power, Euler Buckling, Torsional Shear & $L/D$ Peck Schedule (`Trap C10`):**
   $$h_{\text{point}} = \frac{D}{2\tan(\theta_{\text{tip}}/2)}, \qquad Z_{\text{total}} = \text{through} \;?\; L_{\text{hole}} + h_{\text{point}} + c_{\text{thru}} : L_{\text{hole}}, \qquad \lambda_{L/D} = \frac{L_{\text{hole}}}{D}$$
   $$h_D = \frac{f_r}{2}\sin\!\left(\frac{\theta_{\text{tip}}}{2}\right), \qquad k_c = k_{c1.1} h_D^{-m_c}, \qquad M_d = \frac{k_c f_r D^2}{8000}\;[\text{N}\cdot\text{m}], \qquad P_{\text{drill}} = \frac{2\pi N M_d}{60{,}000}\;[\text{kW}]$$
   $$F_{\text{thrust}} = k_{\text{chisel}}\cdot 0.5\,k_c\,f_r\,D\sin\!\left(\frac{\theta_{\text{tip}}}{2}\right)\;[\text{N}], \qquad d_{\text{core}} = \kappa_{\text{drill}} D, \qquad I_{\text{drill}} = \frac{\pi d_{\text{core}}^4}{64}$$
   $$F_{\text{crit}} = \frac{\pi^2 E I_{\text{drill}}}{(K_e L_{\text{drill}})^2} \quad (K_e = \text{piloted} \;?\; 0.70 : 2.0), \qquad \text{SF}_{\text{buckle}} = \frac{F_{\text{crit}}}{F_{\text{thrust}}}, \qquad \tau_{\text{drill}} = \frac{16(1000\,M_d)}{\pi d_{\text{core}}^3}, \qquad \text{SF}_{\text{torsion}} = \frac{\tau_{\text{allow}}}{\tau_{\text{drill}}}$$
   - **Parabolic $L/D$ Peck Tiers (*Hamilton Reconciliation #2*):** $\le 3D \to$ `'standard-g81'` ($1$ pass); $(3, 5]D \to$ `'chip-break-g73'` ($Q_1 = 1.5D$, decay $0.80$, floor $0.50D$); $(5, 10]D \to$ `'deep-peck-g83'` ($Q_1 = 1.0D$, decay $0.75$, floor $0.35D$); $(10, 12]D$ or ($>12D$ with through-spindle coolant) $\to$ `'gundrill-pilot-required-warn'` **(using the exact `g83` parabolic triplet `Q_1 = 1.0D, decay = 0.75, floor = 0.35D` with `while (rem > 1e-9)` termination)**; $> 12D$ without through-spindle coolant $\to$ `'extreme-ld-risk-fail'` **(same `g83` triplet `(Q_1 = 1.0D, decay = 0.75, floor = 0.35D)` with `rem > 1e-9`, reproducing `Trap C10c`'s verified `pecks = 37, q1 = 4.0`)**.
   - **Strict `DrillMechanicsStatus` Precedence:** (1) `'extreme-ld-risk-fail'`; (2) $\text{SF}_{\text{buckle}} < 1.5 \to$ `'drill-buckling-fail'`; (3) $\text{SF}_{\text{torsion}} < 1.5 \to$ `'drill-torsion-fail'`; (4) $P_{\text{drill}} > P_{\max,\text{mach}}$ or $M_d > T_{\max,\text{mach}} \to$ `'drill-spindle-overload-fail'`; (5) $\text{SF}_{\text{buckle}} < 2.2$ or $\text{SF}_{\text{torsion}} < 2.2$ or margin $< 1.25$ or `'gundrill-pilot-required-warn'` $\to$ `'marginal-drill-warn'`; (6) else `'ok'`.

2. **Rigid-Tapping `%Thread` Sizing, Cutting vs. Forming Torque/Shear & Blind-Hole Deceleration Overtravel (`Trap C11`, `Trap C12`):**
   $$H_{\text{double}} = \begin{cases} \dfrac{3\sqrt{3}}{4}P = 1.2990381057\,P & (\text{cutting-tap}) \\ 0.68\,P & (\text{forming-tap}) \end{cases}, \qquad D_{\text{drill,rec}} = D_m - \frac{T_{\%}}{100}\,H_{\text{double}}, \qquad T_{\%,\text{actual}} = 100\,\frac{D_m - D_{\text{drill,actual}}}{H_{\text{double}}}$$
   $$F_{\text{tap}} = N P, \qquad M_{\text{tap}} = k_{\text{tap}}\,k_{c1.1}\,\frac{D_m P^2}{4000}\left(\frac{\max(1, T_{\%,\text{actual}})}{75}\right)^{1.65}\;[\text{N}\cdot\text{m}], \qquad P_{\text{tap}} = \frac{2\pi N M_{\text{tap}}}{60{,}000}\;[\text{kW}]$$
   $$d_{\text{tap,core}} = \kappa_{\text{tap}}\,d_1 \quad (\kappa_{\text{tap}} = 0.72\text{ cutting},\; 0.92\text{ forming}), \qquad \tau_{\text{tap}} = \frac{16(1000\,M_{\text{tap}})}{\pi d_{\text{tap,core}}^3}, \qquad \text{SF}_{\text{tap,shear}} = \frac{\tau_{\text{allow}}}{\tau_{\text{tap}}}$$
   $$t_{\text{stop}} = \frac{N}{60\,\alpha_{\text{decel}}}, \qquad n_{\text{overtravel}} = \frac{N^2}{7200\,\alpha_{\text{decel}}}, \qquad \Delta z_{\text{overtravel}} = n_{\text{overtravel}}\,P$$
   $$L_{\text{chamfer}} = n_{\text{chamfer}}\,P \quad (n_{\text{chamfer}} \in \{2\text{ bottoming},\; 4\text{ plug},\; 8\text{ taper}\}), \qquad c_{\text{chip}} = (\text{forming} \;?\; 0.5 : 1.5)\,P$$
   $$c_{\text{bottom}} = L_{\text{hole}} - (L_{\text{thread}} + L_{\text{chamfer}} + \Delta z_{\text{overtravel}}) \quad (\text{blind; null through}), \qquad L_{\text{blind,min}} = L_{\text{thread}} + L_{\text{chamfer}} + \Delta z_{\text{overtravel}} + c_{\text{chip}}$$
   - **Strict `RigidTapStatus` Precedence:** (1) $T_{\%,\text{actual}} > T_{\max}$ (`85%` cutting / `80%` forming) $\to$ `'tap-drill-undersize-seizure-fail'`; (2) $T_{\%,\text{actual}} < 50\% \to$ `'tap-drill-oversize-strip-fail'`; (3) blind & $c_{\text{bottom}} < 0 \to$ `'blind-bottom-crash-fail'`; (4) $\text{SF}_{\text{tap,shear}} < 1.5 \to$ `'tap-torsion-fail'`; (5) $M_{\text{tap}} > T_{\max,\text{mach}}$ or $P_{\text{tap}} > P_{\max,\text{mach}} \to$ `'tap-spindle-overload-fail'`; (6) `isManualDroOnly` $\to$ `'manual-mill-no-rigid-tap-warn'` (`passed: true`); (7) $\text{SF}_{\text{tap,shear}} < 2.0$ or (blind & $c_{\text{bottom}} < c_{\text{chip}}$) $\to$ `'marginal-tap-warn'`; (8) else `'ok'`.

3. **Reference Tool Material & Alloy Factors Catalogs (`sourceTag: 'reference-default'`):**

| Tool Material ID | $E$ (MPa) | $G$ (MPa) | $\tau_{\text{allow}}$ (MPa) | $\kappa_{\text{drill}}$ |
| :--- | ---: | ---: | ---: | ---: |
| `'carbide-solid'` | `600,000` | `240,000` | `850` | `0.62` |
| `'hss-cobalt-m42'` | `215,000` | `82,000` | `620` | `0.60` |
| `'hss-m2'` | `210,000` | `80,000` | `550` | `0.60` |

| Material ID (`CamMaterialPresetId`) | Default $\theta_{\text{tip}}$ (°) | $k_{\text{chisel}}$ | $k_{\text{tap,cut}}$ | $k_{\text{tap,form}}$ | Machine $\alpha_{\text{decel}}$ (`rev/s²`) |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `'al-6061-t6'` | `118` | `1.50` | `0.85` | `1.25` | `haas-mini-mill`: **`80.0`** |
| `'brass-c36000'` | `118` | `1.40` | `0.80` | `1.15` | `tormach-1100mx`: **`35.0`** |
| `'stainless-304-316l'` | `135` | `1.65` | `1.15` | `1.60` | `bridgeport-series-1`: **`20.0`** *(manual DRO only)* |

---

## 5. Golden Verification Strategy & Dual-Runtime Verified IEEE-754 `binary64` Fixture Matrix (`20` Table Rows / `24` Canonical Cases)

Every numeric value below was executed directly in **Node.js `v26.15.0` IEEE-754 `binary64`** inside `/var/tmp/sjcad-w34-plan` (`0` hand-computed digits!) and **independently cross-verified by `@hamilton` (`A30` §5.2) across BOTH `Python 3` (`math` libm) AND `Node.js v26.15.0`** (**`24/24` canonical cases / `557/557` full-precision fields `max |rel_delta| = 5.543164e-16`, `193/193` Table 5.1 printed values `0` mismatches, `28/28` Table 4.1 catalog entries `0` mismatches**). Golden tests enforce:
- **`<= 1e-6`** analytical tolerance on all primary outputs (`mm`, `µm`, `°`, `mm/min`, `N`, `N·m`, `kW`, `MPa`, `s`, safety factors);
- **`<= 1e-4 mm`** 1:1 `mm` `machining` outer envelope parity on emitted SVG (`exportToSvg`) and `AC1015` DXF (`exportToDxf`, `auditDxf` `0` errors, `$INSUNITS = 4`, `$MEASUREMENT = 1`): `BaseC1` thread-mill schematic **`18.500000 × 10.324760 mm`**, `BaseC3` hole/overtravel schematic **`25.000000 × 27.000000 mm`**;
- **`<= 1e-12 mm` (`0.000 µm`)** round-trip `mm -> in -> µm -> mm` (`1 in === 25.4 mm`) UI unit parity across both linear `CamPanel` holemaking controls (`cam-hm-cutter-dia-mm`, `cam-hm-hole-depth-mm`);
- **`sourceTag` provenance flip:** `'reference-default'` when using reference catalogs, flipping strictly to `'owner-calibrated'` ONLY on physical shop calibration overrides (`BaseC3-cal` with `spindleDecelRevPerS2 = 60`);
- **`OR-04` Bridgeport Zero-G-Code Gate:** `findForbiddenCncCodeTokens(ncSnippet).length === 0` strictly on `bridgeport-series-1`;
- **`K-08 3×` SHA-256 byte-identity** (LF-only, zero timestamps) across NC/DRO, Markdown, JSON, SVG, and `AC1015` DXF outputs in all `3` workbench modes.

### 5.1 Canonical `20`-Fixture IEEE-754 `binary64` Verification Table (`BaseC1`–`BaseC3`, `Trap C7`–`Trap C12`)

| Fixture / Trap ID | Exact Locked Inputs (Defaults Otherwise) | Verified IEEE-754 `binary64` Outputs (`>= 9` Sig Figs, Tol `<= 1e-6`) | Required Verdict & Engineering Proof |
| :--- | :--- | :--- | :--- |
| **`BaseC1`** (`EQ-CAM-016` `M10×1.5` Int Al 6061 PASS) | Haas, `al-6061-t6`: `Dm=10, P=1.5, internal, Dc=6.0, neck=4.0, z=3, multi-form, Lthr=15, L=26, Np=2, Nsp=1, N=4500, fz=0.030, comp=true` | `H=1.299038106`, `d2=9.025721421`, `d1=8.376202368`, `hRad=0.8118988160`, `dPath=4.0`, `entryClr=2.376202368`, `beta=6.806972581°`, `kFeed=0.4`, **`Fc=162.0`**, `Fp=405.0`, `fzEdge=0.03`, `passArea=0.1902887850`, `dd1=0.5740991585`, `dd2=0.2377996576`, `fLat=34.15296213`, `deflTip=26.53786933 µm`, `d2Err=13.26893466 µm`, `wBest=0.8660254038`, **`Mow=10.32475953`** | `clr='ok'`, `feed='ok'`, `defl='ok'`, **`passed=true`**; 2D SVG/DXF **`18.5000 × 10.324760 mm`** |
| **`BaseC1-ext`** (`EQ-CAM-016` `M10×1.5` Ext Al 6061 PASS) | `BaseC1` with **`side='external', Dc=8.0, neck=5.5`** | `d3=8.159696017`, `hRad=0.9201519915`, `dPath=16.15969602`, `entryClr=null`, `beta=1.692405778°`, **`kFeed=1.980428681`**, **`Fc=802.0736156`**, `Fp=405.0`, `fzEdge=0.03`, `d2Err=3.888696460 µm` | `clr='ok'`, `feed='ok'`, `defl='ok'`, **`passed=true`** (proves exact external speedup $k_{\text{feed}} > 1$!) |
| **`Trap C7a`** (Internal Cutter Entry Collision FAIL) | `BaseC1` with **`Dc=8.5, neck=5.5`** (`> d1=8.376202`) | `dPath=1.5`, **`entryClr=-0.1237976321 <= 0.20`**, `beta=17.65678715°`, `kFeed=0.15`, `Fc=60.75` | **`clr='cutter-entry-collision-fail'`**, **`passed=false`** |
| **`Trap C7b`** (Steep Helical Ramp WARN) | `BaseC1` with **`Dc=8.2, neck=5.2, pilotBoreDiameterMm=8.6`** | `dPath=1.8`, `entryClr=0.4`, **`beta=14.85605128° > 12°`**, `kFeed=0.18`, `Fc=72.9` | **`clr='steep-helix-ramp-warn'`**, **`passed=true`** |
| **`Trap C7c`** (2-Start Extreme Helical Ramp FAIL) | `BaseC1` with **`numberOfStarts=2, Dc=7.5, neck=4.8, cutterStyle='single-form'`** | `dPath=2.5`, `entryClr=0.8762023679`, **`beta=20.90545006° > 20°`**, `kFeed=0.25`, `Fc=101.25` | **`clr='steep-helix-ramp-fail'`**, **`passed=false`** |
| **`Trap C8a`** (Uncompensated Internal `3.33×` Feed Overload FAIL) | `BaseC1` with **`Dc=7.0, neck=4.5, applyCenterlineFeedComp=false`** | `dPath=3.0`, `kFeed=0.3`, `Fc=405.0`, **`FpActual=1350.0`**, **`fzEdge=0.1000000000 > 0.045`** (`3.333×`!), `fLat=78.19393142` | **`feed='edge-chip-overload-fail'`**, **`passed=false`** |
| **`Trap C8b`** (Uncompensated External 316L Rubbing WARN) | Haas, `stainless-304-316l`: `Dm=10, P=1.5, external, Dc=10.0, neck=6.5, z=3, Np=3, Nsp=1, N=2000, fz=0.020, comp=false` | `dPath=18.15969602`, `kFeed=2.225535851`, `Fc=120.0`, **`FpActual=53.91959872`**, **`fzEdge=0.008986599786 < 0.015`** | **`feed='edge-rubbing-warn'`**, `passed=true` |
| **`Trap C9a`** (1-Pass Multi-Form 316L Neck Deflection FAIL) | Haas, `stainless-304-316l`: `Dm=10, P=1.5, internal, Dc=6.0, neck=3.6, Lthr=18, L=34, Np=1, Nsp=0, N=1800, fz=0.025, tol=0.150` | `passArea=0.3805775700`, `activeTeeth=12`, `kc=4605.194729`, `fLat=246.4669764`, **`deflTip=652.7442902 µm`**, **`d2Err=1305.488580 µm > 150 µm`** | **`defl='thread-deflection-fail'`**, **`passed=false`** |
| **`Trap C9b`** (Constant-Area 3-Pass + 1-Spring Rescue PASS) | `Trap C9a` with **`radialPasses=3, springPasses=1`** | `passArea=0.1268591900` (`1/3`!), `dd1=0.46875`, `dd3=0.1489862087`, `fLat=109.2480965`, `deflTip=289.3331685 µm`, `deflRes=72.33329213 µm`, **`d2Err=144.6665843 µm <= 150 µm`** | **`defl='marginal-pitch-tol-warn'`**, **`passed=true`** (`9.02×` error reduction!) |
| **`Trap C9c`** (3-Wire Out-of-Range FAIL) | `BaseC1` with **`wireDiameterMm=0.60`** (`< 0.505*1.5 = 0.7575`) | `wMin=0.7575`, `wMax=1.515`, `wireInRange=false`, `Mow=9.526683315` | **`defl='wire-size-out-of-range-fail'`**, **`passed=false`** |
| **`BaseC2`** (`EQ-CAM-017` Drill Ø8.5 Al 6061 `L/D=2.94` PASS) | Haas, `al-6061-t6`, `carbide-solid`: `D=8.5, Lhole=25, Ldrill=45, fr=0.15, N=3500` | `hPt=2.553657631`, `ld=2.941176471`, `kc=893.6774490`, `Md=1.210653669`, `P=0.4437277452`, `Fth=732.5172266`, `SFb=308.4781483`, `SFt=20.17719256`, `tier='standard-g81'`, `pecks=1` | `status='ok'`, **`passed=true`** |
| **`BaseC2-deep`** (`EQ-CAM-017` Deep Drill Ø6.0 316L `L/D=7.0` G83 PASS) | Haas, `stainless-304-316l`, `carbide-solid`: `D=6.0, Lhole=42, Ldrill=58, fr=0.08, N=1600` | `pt=135°`, `hPt=1.242640687`, `ld=7.0`, `kc=4192.871185`, `Md=1.509433626`, `Fth=1533.988317`, `SFb=22.01499215`, `SFt=5.691983266`, **`tier='deep-peck-g83'`, `pecks=17`, `q1=6.0`** | `status='ok'`, **`passed=true`** |
| **`Trap C10a`** (Unpiloted Slender HSS Ø3.0 316L Buckling FAIL) | Haas, `stainless-304-316l`, `hss-m2`: `D=3.0, Lhole=24, Ldrill=65, fr=0.07, N=2000, piloted=false` | `ld=8.0`, `Fth=692.9759723`, **`Fcrit=63.19638768`**, **`SFb=0.09119564055 < 1.5`**, `SFt=1.847268162`, `pecks=20` | **`status='drill-buckling-fail'`**, **`passed=false`** |
| **`Trap C10b`** (Tormach Ø12.0 316L Spindle Overload FAIL) | Tormach (`8.0 N·m`), `stainless-304-316l`, `carbide-solid`: `D=12.0, Lhole=25, Ldrill=55, fr=0.15, N=1200` | `kc=3605.713490`, **`Md=9.735426423 > 8.0 N·m`**, `P=1.223389765`, `Fth=4946.898667`, `SFb=121.4669603`, `SFt=7.060129116` | **`status='drill-spindle-overload-fail'`**, **`passed=false`** |
| **`Trap C10c`** (Extreme `L/D=14` Without Through-Spindle Coolant FAIL) | Haas, `al-6061-t6`: `D=4.0, Lhole=56, Ldrill=70, fr=0.05, N=2500, throughSpindleCoolant=false` | **`ld=14.0 > 12.0`**, `pecks=37`, `q1=4.0`, `SFb=30.28429658` | **`status='extreme-ld-risk-fail'`**, **`passed=false`** |
| **`BaseC3` / `BaseC3-form`** (`EQ-CAM-017` Cutting `75%` vs Forming `65%` Tap PASS) | Haas, `al-6061-t6`, `M10×1.5`, `bottoming`, `Lthr=15, Lhole=22, N=600`: **(a)** `cutting-tap 75%`; **(b)** `forming-tap 65%` | **(a)** `recDrill=8.538582131`, `F=900`, `Mtap=2.1515625`, `dCore=6.030865705`, `SFs=12.41099459`, `dzOver=0.9375`, `cBot=3.0625`; **(b)** **`recDrill=9.337`**, `Mtap=2.498624577`, **`dCore=7.706106178`**, **`SFs=22.29592722`** | Both `status='ok'`, **`passed=true`**; 2D SVG/DXF **`25.0000 × 27.0000 mm`** |
| **`Trap C11a`** (Wrong Ø8.5 Cutting Drill w/ Forming Tap Seizure FAIL) | `BaseC3-form` with **`actualPilotDrillMm=8.5`** | `recDrill=9.337`, **`actualThreadPct=147.0588235% > 80%`**, `Mtap=9.610683229` | **`status='tap-drill-undersize-seizure-fail'`**, **`passed=false`** |
| **`Trap C11b` / `Trap C11c`** (Tormach Spindle Torque FAIL vs Haas Tap Torsion FAIL) | **(b)** Tormach `M10×1.5 316L` cutting `82%`, `HSS-Co`, `N=300, Lhole=24`; **(c)** Haas `M6×1.0 316L` cutting `84%`, `HSS-M2`, `N=300, Lthr=10, Lhole=18` | **(b)** **`Mtap=14.24018856 > 8.0 N·m`**, `SFs=1.875187990 >= 1.5`; **(c)** `Mtap=3.951413122 << 45`, `tau=453.4196800`, **`SFs=1.213004253 < 1.5`** | **(b)** **`'tap-spindle-overload-fail'`**; **(c)** **`'tap-torsion-fail'`**, both **`passed=false`** |
| **`Trap C12a` / `Trap C12b`** (Blind-Hole Decel Overtravel Crash FAIL -> RPM Rescue PASS) | Tormach (`decel=35`), `al-6061-t6`, `M8×1.25`, `bottoming`, `Lthr=15`: **(a)** `N=1200, Lhole=19.5`; **(b)** `N=350, Lhole=20.5` | **(a)** `tStop=0.5714285714`, `nOver=5.714285714`, **`dzOver=7.142857143`**, **`cBot=-5.142857143 < 0`**; **(b)** `nOver=0.4861111111`, **`dzOver=0.6076388889`**, **`cBot=+2.392361111 >= 1.875`** | **(a)** **`'blind-bottom-crash-fail'`** (`passed=false`); **(b)** **`'ok'`** (`passed=true`)! |
| **`Trap C12c` & `BaseC3-cal`** (Bridgeport Manual DRO Guard & Owner Decel Calibration) | **(c)** `bridgeport-series-1`, `M10×1.5 Al`, `plug`, `N=250, Lthr=15, Lhole=25`; **(cal)** Tormach `M8×1.25`, `N=600, Lthr=15, Lhole=20.5`, **`spindleDecelRevPerS2=60`** | **(c)** `Mtap=2.1515625`, `cBot=3.348958333`, **`forbiddenCncTokenCount === 0`**, `.md`; **(cal)** `tStop=0.1666666667`, `dzOver=1.041666667`, `cBot=1.958333333 >= 1.875`, **`sourceTag='owner-calibrated'`** | **(c)** **`'manual-mill-no-rigid-tap-warn'`** (`passed=true`, `OR-04`); **(cal)** **`'ok'`**, `'owner-calibrated'` |

---

### 5.2 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint (`656 -> ~664` linted files across **`11` disjoint groups** held, `< 10.60 s` watch / `< 10.80 s` target), Vitest unit suites (`1,478 -> ~1,515+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `cam-holemaking-thread-mill` & `cam-holemaking-drill-tap`), `33/33` `manual:audit` (`93` `EQ-*`, `"1.23.0"`), `P-18` Brotli check (against `@hamilton` `A30` binding cap), and **`65/65` Playwright E2E** across **`43` `.spec.ts` files** (`w34-cam-holemaking-thread-tap.spec.ts` + `hover-help.spec.ts` auditing all `807` entries).
- **Layer 2 (`npm run test:handson`):** New Script `37` (`37-w34-cam-holemaking-thread-tap.handson.ts`, **`155 -> 159` steps**, **`4/4 PROVED_FAIL`**, `0` hooks) exercising nominal Haas `BaseC1`/`BaseC2`/`BaseC3` Full Holemaking Workbench PASS + 3D helical viewport overlay (`37-01`), `Trap C8a` Uncompensated Internal Feed Overload / `Trap C12a` Tormach `1200 RPM` Blind-Hole Overtravel Crash FAIL (`37-02`), Bridgeport Series I Manual DRO-Only zero-G-code sheet emission (`37-03`), and clean switch back to `'2d-contour'` + Clear Overlay (`37-04`) verifying **`0.0000%` pixel drift across ALL `36/36` historical golden directories (`01`–`36`)**!
- **Layer 3 (CI):** Live 2-vCPU **`125/125`** `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 33.0 min` watch / `<= 38.0 min` cap, locked 6-package floors **`60/50/48/70/67/49`**) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Systems Accounting, Risks & Proposed `ADR 046` Outline

### 6.1 Systems & Fleet Accounting (Aligned 100% to Verified `v1.22.0` `8c67082` & Finalized `@hamilton` `A30`)

| Metric / Gate | Verified `v1.22.0` Live Baseline (`8c67082` / `96eaf96` / `fccf18b`) | Wave 34 (`v1.23.0`) Option C Scope & Locked `A30` Budgets |
| :--- | :--- | :--- |
| **`P-18` App JS (Br11) & `P-01`** | **`488,696 B`** (`11,304 B` reserve vs `500,000 B`; `> 485,000 B` trigger); canonical `1,469,111 B <= 1,550 KB`, Option 2 `main 482,433 B <= 650 KB`, `worker 1,048,545 B <= 1,150 KB`; `P-01 = 350.76 ms <= 360 ms` Stretch | **`MANDATORY STAGE 0A REQUIRED`** (`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap): expanded **`W34-R1a` (`99 -> 103`, `5,003 B` raw; Vite spike fallback `99 -> 102` if `#102` tree-shaken)** harvesting `#100 CHRONOGRAPH_FRICTION_CATALOG`, `#101 CALENDAR_SPRING_ALLOY_CATALOG`, `#102 COMPLICATIONS_WORKBENCH_PRESETS`, & `#103 COMPLICATIONS_PRESET_UI_DEFAULTS` + `W34-R2`/`W34-R3`/`W34-R4` compaction; unshipped canonical cap **`1,550,000 -> 1,650,000 B`** (`w12:1886, 2077`) holding shipped Option 2 **`main <= 650 KB` & `worker <= 1,150 KB`** (`w12:2590-2591, 2607-2608`); post-Track-C cap **`<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`P-01 <= 360 ms` Stretch). |
| **`P-18` WASM (`Stage 0B`)** | **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch) | **`NO STAGE 0B REQUIRED` (`+0 B` FROZEN WASM — `0` OCCT calls, `P-13 = 0`)**. |
| **`Q-01` Fleet & Floors** | **`123`** shards (`135` pure modules, `20` split files), `60/50/48/65/67/49`, max shard `cam-backplot-b = 27.53 min <= 33.0 min` watch; `@sjcad/horology = 73.31%` (`kOnly 73.1750%`, `TO = 7`), `@sjcad/cam = 51.88%` (`26` shards) | **`123 -> 125` shards** (`cam 26 -> 28`, `135 -> 137` pure modules, `20` split files unchanged); **Track A `@sjcad/horology` upward ratchet `65% -> 70%`** (`60/50/48/70/67/49`, **`M/TO = 24.30×` exact [`24.29×` rounded display]** score / `23.30×` `kOnly`, `243` undetected runway; CLI negative control `69/31 < 70.00%` at `w11:543, 1560-1561, 1577`); `0` urgent splits; projected `@sjcad/cam 51.88% -> ~54.29%` (setting up Wave 35 CAM ratchet!). |
| **`Q-04` ESLint** | `656` files / **`11` groups**, **`10.23 s` cold / `10.22 s` warm** (`< 10.60 s` watch); `domain-cam = 54` files | **HOLD `11` groups** (`656 -> ~664` files, `domain-cam 54 -> 59`, well off critical path; `0` edits to `scripts/run-lint.mjs`). |
| **Worker RPCs, `OR-14`, `OR-18`, E2E, `Q-05`** | `52` RPCs, `797 / 33` `OR-14`, `91` `EQ-*` (`"1.22.0"`, `32/32`), `64/64` E2E (`42` specs), `155/155` Layer 2 (`36/36` scripts) | **`52 -> 52` RPCs**, **`797 -> 807 / 33` `OR-14`**, **`91 -> 93` `EQ-*` (`"1.23.0"`, `33/33`)**, **`64 -> 65` E2E (`43` specs)**, **`155 -> 159` Layer 2 (`37/37` scripts, `4/4 PROVED_FAIL`, `36/36` historical goldens untouched!)**. |

### 6.2 Risks, Mitigations & Explicit `Unverified — needs spike` Items

1. **`P-18` Net App JS Delta & Stage 0A Reclamation Yield (`Unverified — needs spike`):** Entering Wave 34 at `488,696 B` leaves only `1,304 B` below the `490,000 B` Target (`11,304 B` reserve vs `500,000 B`). Option C reuses existing machine/Kienzle/SVG/DXF primitives and offloads all `5` new `<select>` lists to `shop-catalogs-v1.json`, projecting `~+3.2–4.8 KB` gross Br11 JS (`Unverified — needs spike`). *Mitigation:* Mandatory Sequential Stage 0A (`W34-R1a` `99 -> 103` [fallback `99 -> 102` if `#102` tree-shaken] + `W34-R2..R4` compaction to `<= 482,000–484,000 B`, harmonizing unshipped canonical cap `1,550 -> 1,650 KB` while holding shipped `main <= 650 KB` / `worker <= 1,150 KB`) executes before Track C integrates `packages/cam/src/holemaking/`, and all `4` new `holemaking/` catalogs are zero-init-deref ready for Wave 35 `W35-R1a`.
2. **StrykerJS Wall Time on 2-vCPU CI (`Unverified — needs spike`):** Wave 30's analogous pure-TS `@sjcad/cam` highspeed shards ran in `9.47 min` (`cam-highspeed-trochoidal`, `94.88%`) and `14.10 min` (`cam-highspeed-chatter-sld`, `91.82%`). Capping both new modules strictly at `<= 520 LOC` with zero OCCT imports and explicit `packages/cam/vitest.stryker.config.ts` (`14 -> 16`) registration projects **`~9–15 min`** each on 2-vCPU CI (strictly below `25 min` budget & `38.0 min` cap).
3. **Shop Spindle Deceleration & Tap Torque Variance (`TODO-OWNER`):** Reference deceleration rates (`80 / 35 / 20 rev/s²`) and tap torque factors depend on VFD braking resistor, drawbar, coolant lubricity, and tap flute geometry. *Mitigation:* Honest `sourceTag: 'reference-default'` tagging with drop-in `'owner-calibrated'` physical overrides (`spindleDecelRevPerS2`, `kc11OverrideMpa`, `chiselFactorOverride`, `tapTorqueFactorOverride`).
4. **License & Security Hygiene:** **100% Clean** — textbook ISO 68-1 / ASME B1.1 fundamental triangle, Kienzle, Euler buckling, and Machinery's Handbook formulas; zero licensed ISO 965 / NIHS tables; zero GPLv3 specimens; zero DOM/Three.js/OCCT imports in `packages/cam/**`.

### 6.3 Proposed `ADR 046` Outline (For `@adams`)

- **Title:** `ADR 046 — Wave 34 (v1.23.0) Architecture: Mandatory Stage 0A (W34-R1a 99 -> 103 + Compaction + Canonical Cap 1,550 -> 1,650 KB), NO STAGE 0B (+0 B Frozen WASM), Option C (@sjcad/cam) Helical Thread-Milling Kinematics & 3-Wire Inspection (EQ-CAM-016) + Deep-Hole Peck-Drilling & Rigid-Tapping Mechanics (EQ-CAM-017, Trap C7–C12), @sjcad/horology Q-01 Floor Ratchet (65% -> 70%, 60/50/48/70/67/49), 123 -> 125 Shards, Q-04 11-Group Hold, 52 -> 52 Worker RPCs & Zero-Drift CamPanel Integration`
- **§1 Context & Vertical Rotation:** Completes strict balanced rotation (`W32 Leather -> W33 Horology -> W34 CAM/Machinery`) lifting `@sjcad/cam` (`51.88%`, idle longest since Wave 30) while locking Wave 33's `@sjcad/horology` surge (`73.31%`) into a `65% -> 70%` upward floor ratchet.
- **§2 Binding `A30` / `H30` Metrology, Reconciliations `#1`–`#5` & Stage 0A/0B Verdicts:** Locks Hamilton's Stage 0A budget (`<= 482,000–484,000 B`, `W34-R1a` `99 -> 103` [fallback `99 -> 102`], unshipped canonical `1,650 KB`, shipped `650 / 1,150 KB`, Track C `<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap), `NO STAGE 0B` (`+0 B` frozen `5.18.6-sjcad.3`), `P-18`/`P-01`/`P-11` cap ladder, `Q-01` `60/50/48/70/67/49` (`24.30×` M/TO), `0` urgent splits, `Q-04` `11`-group hold, and dual-runtime verification of all `24` canonical cases (`557/557` fields, `0` mismatches) + Reconciliations `#1`–`#5`.
- **§3 Phased Execution & Strict Disjoint Ownership (`Writable(Track A) ∩ Writable(Track B) = ∅`):**
  - Mandatory Sequential Stage 0A (`W34-R1a` `99 -> 103` [fallback `99 -> 102`] + `1,550 -> 1,650 KB` canonical cap + `P-18` reclamation),
  - Phase 34A Track A (`@sjcad/horology` `65% -> 70%` `Q-01` ratchet + CLI negative control `69/31 < 70.00%` at `w11:543, 1560-1561, 1577` + `Q-04` `11`-group hold),
  - Phase 34A Track B (unbarreled `packages/cam/src/holemaking/{thread-milling-kinematics,deep-hole-and-rigid-tap,index}.ts` + pure-TS tests + explicit `packages/cam/vitest.stryker.config.ts` `14 -> 16`, `+0 B` App JS),
  - Phase 34B Track C (`packages/cam/src/index.ts`, `123 -> 125` `Q-01` shards, `52 -> 52` RPCs, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `[hidden]` `cam-holemaking-controls`, `OR-14` `797 -> 807` / `33`, `OR-18` `91 -> 93` `"1.23.0"`, E2E `64 -> 65`, Layer 2 Script `37` `155 -> 159`, `36/36` historical goldens untouched),
  - Wave 34 Stage Close (`1.22.0 -> 1.23.0` uniform bump & Dual `@jay` + `@hamilton` Brief `H30-T6` Certification).
- **§4 Deferred Wave 35 Queue:** Option B (`@sjcad/assembly`, Owner Rank #2: Rolling-Element Bearing `L10h` Fatigue Life & Shaft Preload / Thermal-Growth Bench) paired with Wave 35 `W35-R1a` harvesting of `holemaking/` static catalogs AND `@sjcad/cam` `Q-01` upward floor ratchet (`49% -> 51%`)!
