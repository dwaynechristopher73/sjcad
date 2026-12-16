# R36 — Wave 33 (`v1.22.0`) Research Specification: Option D (`@sjcad/horology`) — `HG-3` Mechanical Chronograph Column-Wheel, Horizontal/Vertical Clutch & Heart-Cam Zero-Reset Mechanics (`EQ-HORO-014`) and Calendar Jumper-Spring & Quickset Danger-Zone Mechanics (`EQ-HORO-015`, `Trap H13`–`Trap H18`), Mandatory Stage 0A (`W33-R1a` `98 -> 99` + Option 2 Role-Pruned `copyTable`) & `NO STAGE 0B`, `@sjcad/leather` `Q-01` Ratchet (`47% -> 48%`) & `121 -> 123` Shards (`horology 6 -> 8`, `133 -> 135` Pure Modules), Proactive `Q-04` Split (`10 -> 11` & `run-lint.mjs:146` `10 -> 12`), `52 -> 52` Unchanged Worker RPCs (`0` Track C Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `HorologyPanel` UI (`35/35` Historical Goldens Untouched), `OR-14` (`787 -> 797` / `33`), and `OR-18` Manual Sync (`89 -> 91` `EQ-*`, `"1.22.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-16`
- **Target Release:** **Wave 33 (`v1.22.0`, proposed `ADR 045`)** — branched cleanly off `origin/main` `c7ab00c` (annotated tag **`v1.21.0`**, integrated code `d3f2c2a` + uniform `1.20.0 -> 1.21.0` version bump `92951e2` + Wave 32 Stage Close `fff6e93`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `horology` precision profile `1e-4 mm` B-Rep / `1e-6 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #3: Mechanical Horology — elevating **`HG-3`** `16.5L` mechanical caliber from base going-train/automatic to full mechanical chronograph + calendar complications while keeping zero proprietary movement drawings/IP; `OR-14`, `OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG `@sjcad/horology -> {@sjcad/assembly, @sjcad/interchange, @sjcad/kernel}`)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 037`](../decisions/037-wave-25-v1-14-architecture.md) *(Wave 25 `@sjcad/horology` chronometry & `HorologyPanel` `[hidden]` mount)*, [`ADR 040`](../decisions/040-wave-28-v1-17-architecture.md) *(Wave 28 `@sjcad/horology` Case O-Ring & Automatic Rotor `[hidden]` mount & `EVALUATE_HOROLOGY_FITS` additive pattern)*, [`ADR 044`](../decisions/044-wave-32-v1-21-architecture.md) *(Wave 32 `v1.21.0` baseline & explicit queue of Option D `@sjcad/horology` for Wave 33)*, [`R31`](R31-wave-28-v1-17-scope.md), [`R35`](R35-wave-32-v1-21-scope.md), [`A29`](../analysis/A29-wave-33-p18-headroom-and-v1-22-metrology.md) *(finalized `@hamilton` Wave 33 metrology/headroom audit & Binding Brief `H29` — all `6` Hamilton Reconciliations synced below!)*, and [`2026-12-15-d3f2c2a-summary.json`](../benchmarks/mutation/2026-12-15-d3f2c2a-summary.json) *(live 2-vCPU CI `121/121` `Q-01` benchmark, run `49706073630`)*
- **Coordination Dependency:** Synchronized 100% with Alexander Hamilton's (`@hamilton`) finalized post-`v1.21.0` metrology & headroom audit (**`A29`** / Binding Brief **`H29`**) and John Adams' (`@adams`) architecture lock (**`ADR 045`** & `WAVE-33-MANIFEST.md`). Live `v1.21.0` App JS sits at **`486,207 B`** (`13,793 B` reserve vs `500,000 B`, `> 485,000 B` trigger), locking **`MANDATORY STAGE 0A REQUIRED`** (`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; exact **`W33-R1a` `98 -> 99`** harvesting Wave 32's `ZIPPER_GAUGE_REFERENCE_CATALOG` at `knowledge-pack-vite-plugin.ts:1423-1424`; **Option 2 Role-Pruned `copyTable`** reducing `main 620,716 -> 466,289 B` & `worker 1,083,176 -> 1,006,095 B`, canonical cap `1,450,000 -> 1,550,000 B` while holding `main <= 650,000 B` & `worker <= 1,150,000 B`), **`NO STAGE 0B REQUIRED`** (`+0 B` frozen WASM `4,633,543 B`), **`@sjcad/leather` `Q-01` upward floor ratchet `47% -> 48%`** (`60/50/48/65/67/49`, `M/TO = 2.11× >= 2.00×`, `49%` declined at `1.45×`, `0` urgent shard splits), and **proactive `Q-04` ESLint `10 -> 11` split (`domain-horology` + `domain-assembly`) + `scripts/run-lint.mjs:146` `10 -> 12` raise in Track A**. All TypeScript contracts, unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static select/preset offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean first-principles classical horology & rigid-body mechanics** (Reymondin *Theory of Horology*, Daniels *Watchmaking*, De Carle *Complicated Watches*: inclined-plane wedge equilibrium, involute/triangular mesh backlash, annular friction clutch mechanics, Archimedean spiral heart-cam differential geometry, Euler-Bernoulli uniform & linearly tapered cantilever beams, Modified Goodman fatigue, circle-circle law-of-cosines engagement, energy-balance torque budgeting). **Zero** copyrighted ETA/Valjoux/Lemania/Rolex/Omega/Patek/Zenith movement drawings, trademarked caliber names, licensed NIHS/ISO tables, GPLv3 specimens, or external npm dependencies. Every reference friction/alloy/archetype catalog carries `sourceTag: 'reference-default'` and flips strictly to `'owner-measured'` on any caller override.
- **Status:** **COMPLETE, RECONCILED 100% WITH `@hamilton` `A29` (RECONCILIATIONS `#1`–`#6`, `379/379` DUAL-RUNTIME `max |rel_delta| = 6.680316e-16`, `164/164` TABLE 5.1 `0` MISMATCHES) — READY FOR `@adams` (`ADR 045` + `WAVE-33-MANIFEST.md`)**

---

## 1. Executive Recommendation, Verified `v1.21.0` Ground-Truth Audit & Vertical Rotation Lock

### 1.1 Verified `v1.21.0` Ground-Truth Baseline (Audited Directly Inside `/var/tmp/sjcad-w33-plan`)

Every baseline counter, SHA, file path, line anchor, symbol count, and benchmark metric below was audited directly against live `/var/tmp/sjcad-w33-plan` files (`HEAD = origin/main = c7ab00c`, branch `docs/plan-wave-33`, annotated tag `v1.21.0`, integrated code `d3f2c2a`, uniform version bump `92951e2`, Wave 32 Stage Close `fff6e93`):

| Dimension | Verified `v1.21.0` (`c7ab00c` / `d3f2c2a` / `92951e2`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.20.0` (`4c0fd03`) | `docs/handoffs/CURRENT-STATE.md:18` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`486,207 B <= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap** (`-2,269 B` vs `v1.20.0`, `0 B` diff vs C `libbrotlienc.so.1`, **`13,793 B` reserve** vs `500,000 B`, `3` `.js` assets: `cad.worker-icr1UJ7G.js 336,671 B`, `index-Bbv7srhu.js 126,663 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); **`shop-catalogs-v1.json = 1,417,344 B <= 1,450,000 B`** (`122` top-level keys, `98` `W15_STATIC_TABLE_SPECS` ending at `knowledge-pack-vite-plugin.ts:1411-1424`; emitted role-split `main = 620,716 B <= 650,000 B` [`33` keys] & `worker = 1,083,176 B <= 1,150,000 B` [`95` keys — triggering `A29` Option 2 Role-Pruned `copyTable`], `0` rogue keys, `0` `_B[` in all `21` `HOT_RAYCAST_METHODS`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,767 B <= 2,850 B`; **`P-01 = 353.100 ms <= 360 ms` Stretch** (`p95 360.97 ms`) | `docs/handoffs/CURRENT-STATE.md:13,18`, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts:814,1411-1424,1661` |
| **Worker & Viewport Perf (`P-07`, `P-11`, `P-13`)** | `P-07 = 446.162 ms <= 475.0 ms`; `P-09 = 2,818.69 fps`; `P-10 = 97.16 fps`; paired **`P-11 = 0.360 ms`** Wayland `auto` (`<= 0.60 ms` Target) / **`0.970 ms`** XWayland bench (`<= 1.00 ms` Watch); `P-12 = 0.125 GB`; `P-13 = 0`; `P-16 = 0.706 ms`; `P-17 = 0`; `S-05 = 2.667 ms`, `S-06 = 6.109 ms` | `docs/handoffs/CURRENT-STATE.md:18` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,454 / 1,454`** Vitest (`238` files: `kernel 64/415`, `interchange 37/162`, `leather 32/191`, **`horology 22/96`**, `assembly 13/71`, `cam 20/127`, `app 50/392`); Combined Headless **`91.16%`** lines / `82.58%` branches / `96.24%` funcs (**`@sjcad/horology 92.26%`**, `@sjcad/leather 93.08%`); `@sjcad/app` Tier-A **`94.88%`** / `86.24%` / `88.57%` | `docs/handoffs/CURRENT-STATE.md:10,15` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`63 / 63`** Playwright E2E tests across **`41` `.spec.ts` files** (`0` errors); **`151 / 151`** Layer 2 hands-on steps across **`35 / 35`** scripts (`01`–`35`, Script `35` `4/4 PROVED_FAIL`, `maxDiff = 0.1739% <= 0.50%`, `102/151` exact `0 px`, `34/34` historical golden dirs untouched in Wave 32) | `docs/handoffs/CURRENT-STATE.md:11-12`, live directory count of `packages/app/e2e/*.spec.ts` (`41`) & `packages/app/handson/scripts/*.handson.ts` (`35`) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`648`** linted files / **`10`** disjoint groups (`scripts/run-lint.mjs:46,146`) in **`10.11 s`** bench / `10.35 s` cold / `10.10 s` warm (`< 10.60 s` watch / `< 10.80 s` target); **`domain-horology-asm`** holds **`83` linted `.ts` files** (`51` horology [`29` `src/` + `22` `tests/`] + `32` assembly [`19` `src/` + `13` `tests/`]); Wave 33 adds `+5` horology files (`83 -> 88`), locked by `@hamilton` `A29` for **proactive `10 -> 11` split (`domain-horology` + `domain-assembly`) & `scripts/run-lint.mjs:146` `10 -> 12` concurrency raise in Track A** | `scripts/run-lint.mjs:13,45-48,137,146`, `docs/handoffs/CURRENT-STATE.md:14`, live walk of `packages/{horology,assembly}/{src,tests}/**` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`49706073630`](https://github.com/dwaynechristopher73/sjcad/actions/runs/49706073630) @ `d3f2c2a`: **`121 / 121`** PASS attempt 1, **`133`** pure modules (`116` Ph. 2A + `17` Ph. 1), **`20`** split files, **`108,963`** mutants, **`0`** `RuntimeError`s, **global max shard `leather-patterns-stitch = 29.83 min <= 33.0 min` watch** (`0` urgent splits!), combined **`55.70%`** (`+0.36 pp`), floors **`60 / 50 / 47 / 65 / 67 / 49`**: `kernel 60.64%`, `interchange 51.66%`, **`leather 51.22%` (`+1.83 pp`!, `K = 9,228 / TO = 283 / S = 7,602 / NC = 1,457`, `killed`-only `49.6931%`, `M/TO = 2.11×` @ `48%` / `1.45×` @ `49%`, `break 47` at `packages/leather/stryker.config.json:61`)**, **`horology 67.60%` (`6` shards / `9` mutated files, `5th` zero-drift CI run, `K = 2,400 / TO = 4 / S = 776 / NC = 376`, `break 65` at `packages/horology/stryker.config.json:31`)**, `assembly 71.48%` (`67%` floor PASS), `cam 51.88%` | `docs/benchmarks/mutation/2026-12-15-d3f2c2a-summary.json`, `docs/handoffs/CURRENT-STATE.md:16`, `packages/horology/stryker.config.json:17-32`, `packages/leather/stryker.config.json:61`, `scripts/run-mutation-summary.mjs:121-134`, `.github/workflows/mutation.yml:1,12,446-475,766`, `packages/kernel/tests/w11-group-q-tools.test.ts:542-544,633,732,981,1575,1602,1840,1897` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1877-2148`), incl. `EVALUATE_HOROLOGY_FITS` (`L2079`) -> `HOROLOGY_FITS_EVALUATED` (`L2379`); **`787`** `OR-14` entries / **`33`** prefixes in **`packages/app/public/knowledge/hover-help-v1.json`** (`48` `horo-*` entries, **`0` `horo-comp-*` / `0` `horo-eval-complications-btn`**); **`89`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`13` horology: **`EQ-HORO-001`..`EQ-HORO-013`** in **`docs/manual/05-horology-gears-fits-and-kinematics.md`** [`192 L`, `## 1`–`## 7`, `Trap H1`–`Trap H12`], `"platformVersion": "1.21.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`31 / 31`** `manual:audit` (`dist/manual.html = 576,394 B`) | `packages/app/src/worker/protocol.ts:1311-1447,1877,2079,2379`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/05-horology-gears-fits-and-kinematics.md:1-192`, `packages/app/tests/manual-science-audit.test.ts:481,485`, `packages/app/tests/w32-leather-closures-handle-anchor.test.ts:176-177` |
| **Empirical `@sjcad/horology` Zero-Duplication, `TS2308` & Explicit Stryker Config Audit** | Direct walk of all **`29` source files (`26` transitive root-barrel files, `355` root-barreled exports, `368` all-src exports)** confirmed: (1) zero existing chronograph column-wheel/clutch/heart-cam or calendar date-ring jumper-spring/quickset danger-zone mechanics anywhere across the 6 headless packages (`perpetual-calendar.ts` covers only the 48-month Gregorian program cam `CamProfileSpec` lift law, NOT 31-tooth cantilever jumper beam bending/fatigue, 24-hour finger circle-circle quickset danger-zone clock windows, or snail-cam vs EoPR barrel torque budgets); (2) **`0` `TS2308` collisions** verified programmatically across all **`59` proposed new exports (`27` + `32`)** vs all `355` root-barreled (`414` total) and all `368` all-src exports (`427` total); (3) **CRITICAL LIVE CONFIG CATCH:** **`packages/horology/vitest.stryker.config.ts:12-22`** uses an **EXPLICIT `9`-file array** (NOT auto-glob!), so Phase 33A Track B **MUST** append `'tests/complications/chronograph-mechanics.test.ts'` and `'tests/complications/calendar-jumper-quickset.test.ts'` (`9 -> 11`)! | Live Python 3 export walker on `packages/horology/src/**`, `packages/horology/vitest.stryker.config.ts:12-22`, `packages/horology/src/kinematics/perpetual-calendar.ts:1-100` |

---

### 1.2 Single Executive Recommendation

**Lock Option D (`@sjcad/horology` — idle since Wave 28 `v1.17.0`, explicitly queued next by `ADR 044` & `CURRENT-STATE.md:19` [at `c7ab00c`]): `HG-3` Mechanical Chronograph Column-Wheel, Horizontal/Vertical Clutch & Heart-Cam Zero-Reset Mechanics (`EQ-HORO-014`) and Calendar Jumper-Spring & Quickset Danger-Zone Mechanics (`EQ-HORO-015`, `Trap H13`–`Trap H18`)** as Wave 33 (`v1.22.0`)'s sole flagship vertical, implemented as **two cohesive 100% pure-TypeScript headless engineering modules** in an unbarreled subfolder `packages/horology/src/complications/` (each `<= 520 LOC`, `0` OCCT-WASM / DOM / Three.js / browser-storage imports, `P-13 = 0`, `+0 B` frozen WASM `occt-wasm@5.18.6-sjcad.3`, `horology` precision profile `1e-4 mm` B-Rep / `1e-6 mm` solver, canonical Z-up `mm`):

1. **`packages/horology/src/complications/chronograph-mechanics.ts` (`EQ-HORO-014`, `Q-01` shard `horology-complications-chronograph`, `<= 520 LOC`, `27` exports):**
   - **Column-Wheel Indexing, Jumper Click Retention & Operating-Lever Clearance (`Trap H13`):** Configurable $N_c$-pillar ($5$–$12$), $k_r \in \{2, 3\}$ ($Z_r = k_r N_c$) ratchet indexing ($\theta_{\text{cycle}} = 360^\circ / N_c$, $\Delta\theta_{\text{index}} = 360^\circ / Z_r$), slot arc width $w_{\text{slot}} = 2\pi R_c / N_c - w_p$, lever beak slot clearance $c_{\text{slot}} = w_{\text{slot}} - w_{\text{beak}}$ (`Trap H13a`), radial engagement clearance $c_{\text{rad}} = h_{\text{slot}} - d_{\text{eng}}$, inclined-plane jumper click retention torque $\tau_{\text{detent}} = F_j R_r \tan(\gamma_r + \phi_{\text{cw}})$, pusher feel force $F_{\text{pusher}}$, shock detent safety factor $\text{SF}_{\text{detent}}$, and exact self-lock guard when $\gamma_r + \phi_{\text{cw}} \ge 85^\circ$ (`Trap H13b`, nullable outputs with zero `Infinity` in JSON!).
   - **Horizontal Lateral Coupling Clutch vs. Vertical Friction Clutch (`Trap H14`):**
     - *Horizontal lateral clutch:* operating center distance $a_{\text{set}} = \frac{m_{\text{ch}}(Z_{\text{coup}} + Z_{\text{chrono}})}{2} + \Delta a_{\text{depth}}$, tangential backlash $j_t = j_0 + 2\Delta a_{\text{depth}}\tan\alpha_{\text{ch}}$, over-deep bind guard ($j_t \le 0$), worst-case engagement stutter jump $\Delta\theta_{\text{stutter}} = \frac{j_t}{r_{\text{chrono}}}\frac{180^\circ}{\pi} + \kappa_{\text{clash}}\frac{180^\circ}{Z_{\text{chrono}}}$ and seconds jump $\Delta t_{\text{stutter}} = \Delta\theta_{\text{stutter}}/6$ (`Trap H14a`), and fourth-wheel torque drain fraction $\delta_\tau$.
     - *Vertical friction clutch:* annular disc uniform-wear $R_{\text{eff,uw}} = \frac{1}{2}(R_o + R_i)$ & uniform-pressure $R_{\text{eff,up}} = \frac{2}{3}\frac{R_o^3 - R_i^3}{R_o^2 - R_i^2}$ effective radii, conservative static/dynamic slip torque ($\tau_{\text{slip,s}} = n_{\text{iface}} \mu_s F_{\text{clamp}} R_{\text{eff,uw}}$), slip safety factor $\text{SF}_{\text{slip}}$ (`Trap H14b-slip`), disengaged lift-off air gap $c_{\text{disc}} = z_{\text{lift}} - \delta_{\text{runout}}$ (`Trap H14b-lift`), and strict zero-stutter comparison ($\Delta\theta_{\text{stutter}} = 0$).
   - **Archimedean Heart-Cam Zero-Reset Torque & Hammer Impact Hand-Pipe Slip (`Trap H15`):** Symmetrical Archimedean spiral $r(\theta) = r_{\min} + a\theta$ ($a = (r_{\max} - r_{\min})/\pi$), exact slope angles $\alpha_{\max} = \arctan(a/r_{\min})$ & $\alpha_{\min} = \arctan(a/r_{\max})$, exact Coulomb friction restoring torque $\tau_{\text{restore}}(\theta) = r(\theta) F_h \tan(\alpha(\theta) - \phi_h)$ (verifying classical frictionless constant torque $\tau_{\text{ideal}} = a F_h$), worst-case $180^\circ$ nose self-lock detection ($\alpha_{\min} \le \phi_h$) with closed-form dead-center start angle $\theta_{\text{lock}} = \frac{r_{\text{lock}} - r_{\min}}{a}\frac{180^\circ}{\pi}$ (`Trap H15a`), minimum reset hammer force $F_{h,\min}$, and rigid-body flyback impact deceleration ($\omega_{\text{impact}} = \sqrt{2 E_{\text{impact}} / ((I_{\text{runner}} + I_{\text{hand}})\cdot 10^{-6})}$, $\alpha_{\text{stop}} = \omega_{\text{impact}}/\Delta t_{\text{stop}}$) checking hand-only inertial torque $\tau_{\text{hand}} = I_{\text{hand}}\alpha_{\text{stop}}\cdot 10^{-6}$ against hand-pipe friction slip torque $\tau_{\text{pipe,slip}}$ (`Trap H15b`).
   - **1:1 2D Schematic (`buildChronographSchematic2D`) & `K-08 3×` Deterministic Sheets:** Emits canonical `@sjcad/interchange` `Export2DDocument` (`precisionProfile: 'horology'`, `units: 'mm'`) with CCW column-wheel crown + 12-o'clock-valley heart-cam contour + pitch/clutch/hammer construction geometry, ready for 1:1 SVG (`exportToSvg`) and AC1015 DXF (`exportToDxf`, `<= 1e-4 mm`), plus LF-only zero-timestamp Markdown/JSON.

2. **`packages/horology/src/complications/calendar-jumper-quickset.ts` (`EQ-HORO-015`, `Q-01` shard `horology-complications-calendar`, `<= 520 LOC`, `32` exports):**
   - **Configurable $Z_d$-Tooth Date Ring & Uniform / Linearly Tapered Cantilever Jumper Spring (`Trap H16`):** Asymmetric/symmetric triangular teeth ($Z_d \in [7, 62]$, default `31`), valley flat feasibility check, exact closed-form tapered-beam compliance factor $C_{\text{taper}}(\lambda_t)$ ($\to 1.0$ identically at $\lambda_t = 1$), stiffness $k_s = 3 E I_0 / (C_{\text{taper}} L_s^3)$, preload & peak tip force, forward indexing torque $\tau_{\text{jump,peak}}$ & valley retention torque $\tau_{\text{retain}}$, root bending stresses ($\sigma_{\max}, \sigma_{\min}, \sigma_m, \sigma_a$), static yield safety factor $\text{SF}_{\text{yield}}$ (`Trap H16a`) and Modified Goodman fatigue safety factor $\text{SF}_{\text{fatigue}}$ (`Trap H16b`) across `4` horological spring alloys (`spring-steel-c1095`, `beryllium-copper-c17200`, `phosphor-bronze-c51000`, `nickel-silver-cw409j`).
   - **24-Hour Driving Finger Circle-Circle Engagement & Exact Quickset Danger-Zone Window (`Trap H17`):** Exact Law-of-Cosines circle-circle intersection for both `'internal'` wristwatch date rings and `'external'` date stars, radial penetration $p_{\text{eng}}$ and root bottoming clearance $c_{\text{root}}$ (`Trap H17c`), finite finger-tip angular arc $\Delta\psi_{\text{finger}}$, exact clock-hour danger-zone window $[t_{\text{start}}, t_{\text{end}}]$ around midnight (predicting `20:50–03:10` from first-principles geometry on a canonical 31-tooth ring!), rigid-finger quickset jam refusal (`Trap H17a` at `22:30` -> `'danger-zone-jam-fail'`), and non-blocking spring-finger safety clutch deflection (`Trap H17b` -> `'danger-zone-clutch-slip-warn'`, `passed: true`).
   - **Semi-Instantaneous Finger vs. Instantaneous Snail-Cam Torque Budget at End-of-Power-Reserve (`Trap H18`):** Couples EoPR barrel torque $\tau_{\text{barrel,eopr}}$ through barrel-to-center ratio $R_{b\to c}$ (`80/12` `HG-3` default) and `24:1` motion work to available 24-hour wheel torque $\tau_{24,\text{avail}}$ and allowable balance-safe budget $\tau_{24,\text{budget}} = \beta_{\text{budget}}\tau_{24,\text{avail}}$, comparing direct finger peak torque (`Trap H18a` midnight stall) vs. instantaneous snail-cam energy accumulation $\tau_{24,\text{req}} = 2 E_{\text{jump,req}} / (\eta_{\text{snail}}\theta_{\text{snail,rad}})$ (`BaseH2-snail` `30.07×` smooth margin vs. `Trap H18b` steep `30°` snail + EoPR run-down stall!).
   - **Unified Workbench Orchestrator (`buildHorologyComplicationsWorkbench`) + 1:1 2D SVG/DXF Schematics (`buildCalendarSchematic2D`):** Supports `'chronograph-only'`, `'calendar-only'`, and `'full-complications-workbench'`, emitting combined 1:1 `mm` `Export2DDocument`, deterministic `exportToSvg()` SVG, deterministic `exportToDxf({ version: 'AC1015' })` DXF (with visible 24-hour danger-zone sector arc!), and `K-08 3×` LF-only zero-timestamp Markdown & JSON calculation sheets.

3. **Zero-Drift Contextual `HorologyPanel` Integration (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Mirror Wave 25 & Wave 28's exact additive pattern on existing **`EVALUATE_HOROLOGY_FITS` (`protocol.ts:2079`)** -> **`HOROLOGY_FITS_EVALUATED` (`L2379`)** by adding optional `complications?` on `HorologyFitsRequestParams` (`L1364`) & `HorologyFitsPayload` (`L1447`).
   - Mount `[hidden]` `this.#complicationsControlsEl` (`className = 'mach-pane'`, reusing `.mach-pane[hidden]` at `styles.css:3602` -> **`0` CSS edits!**) right after `this.#caseRotorControlsEl` (`horology-panel.ts:586`), revealed ONLY when `horo-part-kind === 'complications-bench'`, preserving `isChrono` (`L541`) and `isCaseRotor` (`L542`) verbatim and guaranteeing **`0.0000%` pixel drift across ALL `35/35` historical golden directories (`01`–`35`)**.

---

## 2. Candidate Evaluation Matrix, Zero-Duplication Audit & Zero-Drift Proof

### 2.1 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/{kernel,interchange,leather,horology,assembly,cam}/src/**` inside `/var/tmp/sjcad-w33-plan` (`c7ab00c`) confirms **zero existing mechanical chronograph column-wheel/clutch/heart-cam or calendar jumper-spring/quickset danger-zone solvers** anywhere in SJ Cad, while identifying **5 exact canonical primitives to reuse directly rather than duplicate**:

| Package / File | Existing Capability | Exact Reuse / Separation (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/horology` (`chronometry/mainspring-barrel.ts:78-81`) | Exports `STANDARD_GRAVITY_M_PER_S2 = 9.80665`, `NMM_PER_GFMM = 9.80665e-3`, `GFMM_PER_NMM`, `MJ_PER_NMM`. | **IMPORT DIRECTLY** in `complications/` for exact `N·mm <-> gf·mm` parity without re-exporting (`0` `TS2308`!). |
| `@sjcad/horology` (`kinematics/perpetual-calendar.ts:1-602`) | Models the 48-month Gregorian program cam (`CamProfileSpec` lift law + OCCT 3D B-Rep cam solid via `solveAssemblyMatesV2`). | **Strictly orthogonal:** models monthly leap-year dwell/ramp lifts, NOT 31-tooth cantilever/tapered jumper beam bending/fatigue, 24-hour finger circle-circle quickset danger-zone clock windows, or snail-cam vs EoPR barrel torque budgets. |
| `@sjcad/horology` (`kinematics/hg3-movement.ts`) | Defines clean-room `HG-3` `80/12` barrel-to-center ratio (`6.6667 h/turn`, `18,000 A/h`, Ø`36.6 mm`). | Default `barrelToCenterRatio = 80 / 12` in `EQ-HORO-015` aligns natively with `HG-3` without duplicating gear-train simulation. |
| `@sjcad/interchange` (`2d/export-2d-ir.ts`, `svg-exporter.ts`, `dxf-exporter.ts`, `polygon-kernel.ts`) | Exports `Export2DDocument`, `Layer2D`, `Contour2D`, `Curve2D`, `computeDocumentBounds`, `ensurePolygonWinding`, `polygonToContour2D`, `exportToSvg`, `exportToDxf`, `auditDxf`. | **IMPORT DIRECTLY** in `packages/horology/src/complications/` (`@sjcad/horology/package.json:20` already declares `"@sjcad/interchange": "*"` and `cad.worker.ts` already bundles it -> `+0 B` duplicate exporter code!). |
| `@sjcad/{kernel,leather,assembly,cam}` | 3D B-Rep, leathercraft, general mechanisms/springs, CNC CAM. | Zero watchmaking chronograph or calendar complication solvers; `0` OCCT calls (`P-13 = 0`). |

### 2.2 Implementation Candidate Evaluation Matrix

| Evaluation Criterion | **Candidate 1 (RECOMMENDED): Pure-TS `@sjcad/horology/src/complications/` + `@sjcad/interchange` 2D SVG/DXF + `HorologyPanel` `[hidden]` Mount** | Candidate 2: 3D OCCT-WASM Animated Column-Wheel / Heart-Cam / Date-Ring B-Rep | Candidate 3: External npm / Proprietary Caliber Blueprint Pack |
| :--- | :--- | :--- | :--- |
| **Local-First Worker & `P-13`** | Dedicated Web Worker, `0` OCCT calls (`P-13 = 0`), `< 1 ms` evaluation | Heavy 3D multi-part sweeps + boolean interference (`> 600 ms`), WASM heap churn | Unverified worker/ESM purity |
| **6-Package Headless Boundary (`ADR 012`)** | Native `@sjcad/horology -> @sjcad/interchange` (`0` DOM/Three.js/OCCT imports) | Leaks OCCT into analytical complication sizing | External dep breaks `OR-18` audit |
| **`P-18` JS / WASM Impact** | **`+0 B` frozen WASM (`4,633,543 B`, `NO STAGE 0B`)**; modest pure-TS Br11 JS delta (offloading `4` selects + `5` presets to `shop-catalogs-v1.json`, `+0 B` prod JS) | Large WASM/UI/Three.js mesh payload + new RPCs | Bloats bundle (`+25–80 KB`) |
| **Precision & Shop Output Fidelity** | Exact IEEE-754 `binary64` analytical mechanics (`<= 1e-6`), true 1:1 `mm` `horology` (`<= 1e-4 mm`) SVG + AC1015 DXF schematics ready for micro-EDM/wire-EDM/laser prototyping | 3D mesh alone emits no nose self-lock angle, no hand-pipe slip SF, no quickset danger clock window, no EoPR stall check | Often lacks parametric geometry or friction overrides |
| **License & IP Hygiene** | **100% clean** first-principles textbook mechanics + generic `reference-default` catalogs (`0` ETA/Valjoux/Lemania/NIHS copyrighted IP) | Clean, but wrong abstraction | Proprietary caliber drawings violate IP charter |
| **UI Drift & Integration Risk** | `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`; `52 -> 52` RPCs; `0.0000%` drift on `35/35` historical goldens | Requires viewport meshes + new RPCs + CSS edits | Unaligned UI state |

### 2.3 Zero-`main.ts`/`styles.css`-Edit RPC Proof & Zero-Golden-Drift `HorologyPanel` Mount (`35 / 35` Historical Goldens Locked)

Direct codebase audit inside `/var/tmp/sjcad-w33-plan` (`v1.21.0`, `c7ab00c`) proves Option D requires **literally `0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, AND `styles.css`** and guarantees **`0.0000%` pixel drift across ALL `35 / 35` historical golden scripts (`01`–`35`)**:

1. **Opaque Worker Pass-Through (`main.ts:2689-2694`, `cad-client.ts:667-669`):**
   - `main.ts:2689-2694` (`onEvaluateFits`) calls `validateHorologyFitsInput(params)` (defined inside `horology-panel.ts:169`!) and passes `params` opaquely through `workerClient.evaluateHorologyFits(params)` (`cad-client.ts:667`), storing `{ fitsResult: res }` with zero viewport/WebGL calls.
   - Extending `validateHorologyFitsInput(params)` at `horology-panel.ts:188` with `if (params.complications?.enabled) return validateHorologyComplicationsInput(params.complications);` validates every Wave 33 control with **`0` edits to `main.ts`, `cad-client.ts`, and `viewport/**`**, **`0` extra WebGL draw calls**, and **`P-13 = 0`**.
2. **Zero-`styles.css`-Edit Proof (`styles.css:3597-3604`):**
   - `styles.css:3602` ALREADY defines `.mach-pane[hidden] { display: none; }` and `styles.css:3768` ALREADY defines `.horo-sheet-pre`.
   - Mounting `this.#complicationsControlsEl = createFieldGroup('mach-pane', 'horo-complications-controls', ...)` with `.hidden = true` and `.style.display = 'none'` (toggled via `setDisplayVisible`, identical to `#caseRotorControlsEl` at `horology-panel.ts:514-515,544`) needs **`0` lines edited in `styles.css`**!
3. **Exhaustive Scan of ALL `35 / 35` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   Live scan confirmed **only `4` of `35` historical scripts** touch `horo-*` controls (`11-w7`, `15-w12`, `28-w25`, `31-w28`) and **none** ever select `'complications-bench'`; all other `31` scripts never open `horology-panel`.
   - **Verified Cross-Wave Regression Guards (Exact Live `v1.21.0` Line Anchors):**
     - **`horology-panel.ts:541-542` (`w25-horology-chronometry.test.ts:110`, `w28-horology-case-rotor-bench.test.ts:109-110`):** Track C **MUST** preserve BOTH `const isChrono = kind === 'chronometry-bench';` (`L541`) AND `const isCaseRotor = kind === 'case-rotor-bench';` (`L542`) **verbatim**, appending `const isComplications = kind === 'complications-bench';` right after `L542`!
     - **`packages/app/tests/w32-leather-closures-handle-anchor.test.ts:176` (CRITICAL LIVE CATCH):** Live `L176` asserts exact **`expect(entryKeys).toHaveLength(787);`** -> Track C **MUST** relax `L176` to `expect(entryKeys.length).toBeGreaterThanOrEqual(787);` when `OR-14` advances `787 -> 797`, locking exact `797 / 33` in new `packages/app/tests/w33-horology-complications-bench.test.ts`!
     - **`packages/app/e2e/hover-help.spec.ts:222-228`:** Visits `'case-rotor-bench'` at `L222-224` and resets to `'watch-wheel'` at `L225` -> Track C inserts a `'complications-bench'` check (`selectOption('complications-bench')`, `toBeVisible()`, `check('panel:horo-tab-gears:complications')`) right before `L225` and adds `toBeHidden()` on `horo-complications-controls` after `L227`!

---

## 3. Exact Headless `@sjcad/horology` Architecture, TypeScript Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Verified Live `v1.21.0` `c7ab00c` Anchors — Zero Edits to `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, `packages/app/src/styles.css`, or `wasm/**`)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.21.0` (`c7ab00c`) Line Anchors |
| :--- | :--- | :--- | :--- |
| `P-18` Stage 0A *(Mandatory — locked by `A29`)* | `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts`, cold worker/UI compaction (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw-plugin.ts`/`scripts/check-bundle-size.mjs`) | `[EDIT]` *(Mandatory Sequential Stage 0A)* | Reclaim `P-18` headroom off live `486,207 B` to **`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap**: append exact **`W33-R1a` (`98 -> 99`)** at **`knowledge-pack-vite-plugin.ts:1423-1424`** (`w12:1278` `toHaveLength(99)`) harvesting strictly Wave 32's `ZIPPER_GAUGE_REFERENCE_CATALOG` (`packages/leather/src/closures/zipper-channel-and-corners.ts:52`, `1,408 B` raw, `0` domain `.ts` edits); **IMPLEMENT Option 2 Role-Pruned `copyTable`** (`""` slot-blanking + Pass-1 `r` tracking at `knowledge-pack-vite-plugin.ts:1562, 4181, 6073-6120`, shrinking `main 620,716 -> 466,289 B` & `worker 1,083,176 -> 1,006,095 B`, harmonizing canonical cap `1,450,000 -> 1,550,000 B` at `w12:1874, 2065` while holding `main <= 650,000 B` & `worker <= 1,150,000 B` at `w12:2577-2578, 2594-2595`); preserve `21` `HOT_RAYCAST_METHODS` (`L1661`) & **`NO STAGE 0B`** (`+0 B` frozen WASM `4,633,543 B`). |
| `Q-01` & `Q-04` | `packages/leather/stryker.config.json`, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 33A Track A)* | Lock finalized `@hamilton` `A29` upward `@sjcad/leather` `Q-01` floor ratchet at **`packages/leather/stryker.config.json:61`** (**`"break": 47 -> 48`**, `+1 pp`, `60/50/48/65/67/49`, live CI `51.22%`, `kOnly 49.6931%`, `M/TO = 2.11× >= 2.00×`; `49%` declined at `1.45×`) + CLI exit-1 negative control `47/53 < 48.00%` at **`w11-group-q-tools.test.ts:542, 1495, 1585-1586, 1602`** (`0` urgent shard splits, max shard `29.83 min <= 33.0 min`); execute finalized **proactive `Q-04` `10 -> 11` split (`domain-horology-asm` -> `domain-horology` + `domain-assembly` at `scripts/run-lint.mjs:13, 45-48`) AND `scripts/run-lint.mjs:137, 146` `10 -> 12` concurrency raise** (`w11-group-q-tools.test.ts:354, 360, 364`). **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/horology` | `packages/horology/src/complications/chronograph-mechanics.ts` | `[NEW]` *(Ph. 33A Track B)* | Pure-TS `EQ-HORO-014` column-wheel indexing/slot clearance/ratchet detent (`Trap H13`), horizontal lateral vs vertical friction clutch (`Trap H14`), Archimedean heart-cam zero-reset torque/nose self-lock & hammer-impact hand-pipe slip (`Trap H15`), 1:1 `mm` `Export2DDocument` (`buildChronographSchematic2D`), and `K-08 3×` LF-only Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`27` exports). |
| `@sjcad/horology` | `packages/horology/src/complications/calendar-jumper-quickset.ts` | `[NEW]` *(Ph. 33A Track B)* | Pure-TS `EQ-HORO-015` configurable $Z_d$-tooth date ring & uniform/tapered cantilever jumper spring yield/Modified Goodman fatigue (`Trap H16`), 24-hour finger Law-of-Cosines engagement & exact Quickset Danger-Zone clock window (`Trap H17`), semi-instantaneous finger vs instantaneous snail-cam EoPR torque budget (`Trap H18`), 1:1 `mm` `Export2DDocument` (`buildCalendarSchematic2D`), unified `buildHorologyComplicationsWorkbench()` emitting combined `Export2DDocument` + `exportToSvg()` + `exportToDxf({ version: 'AC1015' })` + `K-08 3×` LF-only Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `0` `TS2308` (`32` exports). |
| `@sjcad/horology` | `packages/horology/src/complications/index.ts` | `[NEW]` *(Ph. 33A Track B)* | Subfolder barrel ONLY re-exporting `./chronograph-mechanics.js` & `./calendar-jumper-quickset.js` (`packages/horology/src/index.ts` & `stryker.config.json` stay untouched during Track B -> strictly **`+0 B` App JS**!). |
| `@sjcad/horology` | `packages/horology/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 33A Track B)* | **MANDATORY LIVE CATCH:** Append `'tests/complications/chronograph-mechanics.test.ts'` & `'tests/complications/calendar-jumper-quickset.test.ts'` to explicit `9`-file `include` array at **`L12-22`** (`9 -> 11`; zero overlap with Track A!). |
| `@sjcad/horology` | `packages/horology/tests/complications/{chronograph-mechanics,calendar-jumper-quickset}.test.ts` | `[NEW]` *(Ph. 33A Track B)* | Pure-TS Node Vitest suites (`0` OCCT imports) verifying all `18` IEEE-754 fixtures + `'owner-measured'` overrides + every singularity throw + 1:1 SVG/AC1015 DXF (`auditDxf` `0` errors, `<= 1e-4 mm` envelope parity) + `K-08 3×` SHA-256 -> `>= 92%` V8 lines, **`>= 80%` local Stryker** on BOTH modules. |
| `@sjcad/horology` & `Q-01` | `packages/horology/src/index.ts`, `packages/horology/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 33B Track C)* | Append `export * from './complications/index.js';` right after **`packages/horology/src/index.ts:93`** (`0` `TS2308` across `414` root-barreled / `427` all-src symbols); append `"src/complications/chronograph-mechanics.ts"` & `"src/complications/calendar-jumper-quickset.ts"` after **`packages/horology/stryker.config.json:26`** (**HOLD `L31` `"break": 65` during expansion!**); register `horology-complications-chronograph` & `horology-complications-calendar` right after `run-mutation-summary.mjs:132`, `mutation.yml:475` (update `L1,12,766`), and `w11-group-q-tools.test.ts:536-537,633,732,768,779,786,981,1834,1837-1840,1896-1899` (`121 -> 123` shards, `horology 6 -> 8`, `116 -> 118` Ph. 2A modules, `133 -> 135` pure modules, `20` split files preserved!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 33B Track C)* | Add `HorologyComplicationsRequestParams` & `HorologyComplicationsPayload` right after `L1349`, plus optional `complications?` on `HorologyFitsRequestParams` (`L1364`) & `HorologyFitsPayload` (`L1447`) (**`52 -> 52` unchanged `WorkerRequest` variants at `L1877-2148`!**); add `evaluateHorologyComplicationsForWorker()` right after `L5666` consuming `requireWorkerPresets().horologyComplicationsPresets` (`L8227`), and wire into `handleEvaluateHorologyFits` right after `L5721` -> **`0` OCCT calls (`P-13 = 0`)**. |
| `@sjcad/app` | `packages/app/src/ui/horology-panel.ts` | `[EDIT]` *(Ph. 33B Track C)* | Extend `HorologyPartSelectKind` (`L76`) with `'complications-bench'`; add pure `validateHorologyComplicationsInput` & `formatComplicationsSummary` (invoked from `validateHorologyFitsInput` at `L188` -> `0` `main.ts` edits!); mount `[hidden]` `this.#complicationsControlsEl` (`className = 'mach-pane'`, `data-testid="horo-complications-controls"`, `.hidden = true`, `.style.display = 'none'`) right after `L515` & append after `L586`; preserve `isChrono` (`L541,737`) & `isCaseRotor` (`L542,738`) **verbatim**; sync all `3` linear `mm` inputs (`horo-comp-heart-rmin-mm`, `horo-comp-heart-rmax-mm`, `horo-comp-jumper-len-mm`) via `syncUnitFieldGroup` (`L688-702`, `0.000 µm` parity); render `f.complications` right after `L855` & reset after `L861`; add `evalComplicationsBtn` to `busyBtns` (`L653`); `0` runtime `@sjcad/horology` imports (**`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, `0.0000%` drift on `01`–`35`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 33B Track C)* | Append `{ value: 'complications-bench', label: 'Chronograph & Calendar Complications Bench' }` to `uiSelectOptions['horo-part-kind']`; add `4` `uiSelectOptions` (`horo-comp-preset`, `horo-comp-clutch-kind`, `horo-comp-calendar-drive`, `horo-comp-spring-alloy`) + `workerPresets.horologyComplicationsPresets` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh; insert `10` lexicographic `OR-14` `horo-comp-*` / `horo-eval-complications-btn` entries (`787 -> 797`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w32-leather-closures-handle-anchor,w33-horology-complications-bench,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w33-horology-complications-bench}.spec.ts`, `packages/app/handson/scripts/36-w33-horology-complications-bench.handson.ts`, `docs/handson/scripts/36-w33-horology-complications-bench.md`, `docs/manual/{README,05-horology-gears-fits-and-kinematics,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 33B Track C)* | Relax **`w32-leather-closures-handle-anchor.test.ts:176`** (`toHaveLength(787)` -> `toBeGreaterThanOrEqual(787)`); new `w33-horology-complications-bench.test.ts` locking `797/33`, `52 -> 52`, Single-Side Guard, `0` `main.ts`/`cad-client.ts`/`viewport`/`styles.css` edits, `0.000 µm` parity across all `3` linear inputs, 1:1 SVG/AC1015 DXF (`auditDxf`), & `K-08 3×`; `OR-18` `89 -> 91` (`EQ-HORO-014`/`EQ-HORO-015` under `## 8` in `05-horology-gears-fits-and-kinematics.md` after `L192`, `"1.22.0"`, preserving `"adr"`, `manual-science-audit.test.ts:481,485` `31 -> 32` tests); Playwright E2E (`63 -> 64` tests across `41 -> 42` `.spec.ts` files) + `hover-help.spec.ts:224-228`; Layer 2 Script `36` (`151 -> 155`, `4/4 PROVED_FAIL`, `0` hooks, **`35/35` historical golden dirs `01`–`35` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`59` New vs `355` Barrel / `368` All-Src = `0` Collisions)

An empirical Python 3 export walker executed directly against `/var/tmp/sjcad-w33-plan/packages/horology/src/**` (`29` `.ts` files, `26` transitive root-barrel files, `355` root-barreled exports, `368` all-src exports) proved **`0` `TS2308` collisions** across all **`59` proposed new exports (`27` in Module 1 + `32` in Module 2)** against BOTH all `355` root-barreled (`414` total) AND all `368` all-src (`427` total) exports.

#### Module 1 — `packages/horology/src/complications/chronograph-mechanics.ts` (`EQ-HORO-014`, `27` Exports)

```ts
import type { Export2DDocument } from '@sjcad/interchange';

export type HorologyComplicationsErrorCode =
  | 'INVALID_COLUMN_WHEEL_PARAMS'
  | 'INVALID_CHRONOGRAPH_CLUTCH_PARAMS'
  | 'INVALID_HEART_CAM_PARAMS'
  | 'INVALID_DATE_RING_PARAMS'
  | 'INVALID_QUICKSET_PARAMS'
  | 'INVALID_CALENDAR_TORQUE_PARAMS'
  | 'INVALID_COMPLICATIONS_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 33 mechanical chronograph & calendar complications validation. */
export class HorologyComplicationsError extends RangeError {
  readonly code: HorologyComplicationsErrorCode;

  constructor(code: HorologyComplicationsErrorCode, message: string) {
    super(message);
    this.name = 'HorologyComplicationsError';
    this.code = code;
  }
}

export type ComplicationsSourceTag = 'reference-default' | 'owner-measured';
export type ChronographClutchKind = 'horizontal-lateral' | 'vertical-friction';
export type ColumnWheelStatus =
  | 'ok'
  | 'marginal-clearance-warn'
  | 'excessive-pusher-force-warn'
  | 'detent-slip-fail'
  | 'ratchet-self-lock-fail'
  | 'column-slot-jam-fail';
export type ChronographClutchStatus =
  | 'ok'
  | 'marginal-clutch-warn'
  | 'horizontal-stutter-fail'
  | 'horizontal-overdeep-bind-fail'
  | 'vertical-slip-fail'
  | 'vertical-lift-drag-fail'
  | 'train-torque-starve-fail';
export type HeartCamResetStatus =
  | 'ok'
  | 'marginal-reset-warn'
  | 'reset-torque-insufficient-fail'
  | 'hand-pipe-slip-fail'
  | 'heart-cam-self-lock-fail';
export type ChronographArchetypeId = 'hg3-column-wheel-horiz' | 'modern-vertical-clutch';
export type ChronographFrictionPairId =
  | 'steel-steel-lubricated'
  | 'steel-steel-dry'
  | 'brass-steel-lubricated'
  | 'ruby-steel-lubricated';

export interface ChronographFrictionPairSpec {
  readonly id: ChronographFrictionPairId;
  readonly label: string;
  readonly muStatic: number;
  readonly muDynamic: number;
  readonly muColumnWheel: number;
  readonly muHeartCam: number;
  readonly sourceTag: 'reference-default';
}

export const CHRONOGRAPH_FRICTION_CATALOG: Readonly<
  Record<ChronographFrictionPairId, ChronographFrictionPairSpec>
>;

export interface ColumnWheelInput {
  readonly pillarCount?: number | undefined; // integer in [5, 12], default 8
  readonly ratchetTeethPerPillar?: 2 | 3 | undefined; // default 2 (Zr = kr * Nc)
  readonly pillarPitchRadiusMm?: number | undefined; // default 2.40
  readonly pillarWidthMm?: number | undefined; // default 0.85
  readonly pillarRadialDepthMm?: number | undefined; // default 0.70
  readonly operatingLeverBeakWidthMm?: number | undefined; // default 0.62
  readonly leverRadialEngagementMm?: number | undefined; // default 0.50
  readonly ratchetPitchRadiusMm?: number | undefined; // default 2.80
  readonly ratchetFlankAngleDeg?: number | undefined; // (10, 85), default 45.0
  readonly jumperTipForceN?: number | undefined; // default 0.80
  readonly frictionPairId?: ChronographFrictionPairId | undefined; // default 'steel-steel-lubricated'
  /** Optional owner-measured steel/lubricant friction override (flips sourceTag -> 'owner-measured'). */
  readonly frictionCoeff?: number | undefined;
  readonly pusherReturnSpringN?: number | undefined; // default 3.50
  readonly operatingLeverRatio?: number | undefined; // default 1.0
  readonly operatingLeverEfficiency?: number | undefined; // (0, 1], default 0.85
  readonly disturbanceTorqueNmm?: number | undefined; // default 0.80
}

export interface ColumnWheelResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly pillarCount: number;
  readonly ratchetToothCount: number;
  readonly cycleAngleDeg: number;
  readonly indexStepDeg: number;
  readonly pitchCircumferenceMm: number;
  readonly slotArcWidthMm: number;
  readonly slotClearanceMm: number;
  readonly radialClearanceMm: number;
  readonly frictionAngleDeg: number;
  readonly effectiveFlankAngleDeg: number;
  readonly ratchetSelfLocked: boolean;
  readonly tangentialIndexForceN: number | null;
  readonly detentTorqueNmm: number | null;
  readonly pusherActuationForceN: number | null;
  readonly detentSafetyFactor: number | null;
  readonly status: ColumnWheelStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface HorizontalClutchInput {
  readonly clutchKind: 'horizontal-lateral';
  readonly moduleMm?: number | undefined; // default 0.08
  readonly couplingWheelTeeth?: number | undefined; // default 80
  readonly chronoRunnerTeeth?: number | undefined; // default 100
  readonly pressureAngleDeg?: number | undefined; // (10, 35], default 20.0
  readonly nominalBacklashMm?: number | undefined; // >= 0, default 0.012
  readonly depthingOffsetMm?: number | undefined; // default 0.010
  readonly toothClashFactor?: number | undefined; // [0, 1], default 0.5
  readonly meshEfficiency?: number | undefined; // (0, 1], default 0.90
  readonly chronoRunnerDragTorqueNmm?: number | undefined; // default 0.015
  readonly fourthWheelAvailableTorqueNmm?: number | undefined; // default 0.18
}

export interface VerticalClutchInput {
  readonly clutchKind: 'vertical-friction';
  readonly discInnerRadiusMm?: number | undefined; // default 1.40
  readonly discOuterRadiusMm?: number | undefined; // default 2.60
  readonly axialClampForceN?: number | undefined; // default 0.60
  readonly frictionInterfaces?: 1 | 2 | undefined; // default 1
  readonly frictionPairId?: ChronographFrictionPairId | undefined;
  readonly staticFrictionCoeff?: number | undefined; // owner-measured override
  readonly dynamicFrictionCoeff?: number | undefined; // owner-measured override
  readonly clampLiftTravelMm?: number | undefined; // default 0.08
  readonly discAxialRunoutMm?: number | undefined; // >= 0, default 0.03
  readonly startShockTorqueNmm?: number | undefined; // >= 0, default 0.025
  readonly chronoRunnerDragTorqueNmm?: number | undefined; // default 0.015
  readonly fourthWheelAvailableTorqueNmm?: number | undefined; // default 0.18
}

export interface ChronographClutchResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly clutchKind: ChronographClutchKind;
  readonly nominalCenterDistanceMm: number | null;
  readonly operatingCenterDistanceMm: number | null;
  readonly tangentialBacklashMm: number;
  readonly backlashAngleDeg: number;
  readonly stutterJumpDeg: number;
  readonly stutterJumpSec: number;
  readonly effectiveRadiusUniformWearMm: number | null;
  readonly effectiveRadiusUniformPressureMm: number | null;
  readonly staticSlipTorqueNmm: number | null;
  readonly dynamicSlipTorqueNmm: number | null;
  readonly clutchSlipSafetyFactor: number | null;
  readonly disengagedDiscClearanceMm: number | null;
  readonly fourthWheelLoadTorqueNmm: number;
  readonly fourthWheelTorqueDrainFraction: number;
  readonly status: ChronographClutchStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface HeartCamResetInput {
  readonly minRadiusMm?: number | undefined; // default 1.10
  readonly maxRadiusMm?: number | undefined; // default 2.60
  readonly hammerForceN?: number | undefined; // default 1.50
  readonly frictionPairId?: ChronographFrictionPairId | undefined;
  readonly frictionCoeff?: number | undefined; // owner-measured override
  readonly resetDragTorqueNmm?: number | undefined; // default 0.08
  readonly runnerAssemblyInertiaGmm2?: number | undefined; // default 2.50
  readonly handInertiaGmm2?: number | undefined; // default 0.45
  readonly impactStopDurationS?: number | undefined; // default 0.0020
  readonly handPipeSlipTorqueNmm?: number | undefined; // default 1.20
}

export interface HeartCamResetResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly camLiftMm: number;
  readonly spiralSlopeMmPerRad: number;
  readonly frictionAngleDeg: number;
  readonly maxSlopeAngleDeg: number;
  readonly minSlopeAngleDeg: number;
  readonly selfLockAtNose: boolean;
  readonly selfLockStartAngleDeg: number | null;
  readonly frictionlessConstantTorqueNmm: number;
  readonly minRestoringTorqueNmm: number;
  readonly maxRestoringTorqueNmm: number;
  readonly minHammerForceN: number | null;
  readonly resetTorqueSafetyFactor: number;
  readonly impactEnergyMj: number;
  readonly impactAngularVelocityRadPerS: number;
  readonly stopAngularDecelRadPerS2: number;
  readonly handInertialTorqueNmm: number;
  readonly handPipeSlipSafetyFactor: number | null;
  readonly status: HeartCamResetStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface ChronographMechanicsInput {
  readonly columnWheel?: ColumnWheelInput | undefined;
  readonly clutch?: HorizontalClutchInput | VerticalClutchInput | undefined;
  readonly heartCam?: HeartCamResetInput | undefined;
}

export interface ChronographMechanicsResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly columnWheel: ColumnWheelResult;
  readonly clutch: ChronographClutchResult;
  readonly heartCam: HeartCamResetResult;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateColumnWheelIndexing(input?: ColumnWheelInput): ColumnWheelResult;
export function evaluateChronographClutch(
  input: HorizontalClutchInput | VerticalClutchInput,
): ChronographClutchResult;
export function evaluateHeartCamZeroReset(input?: HeartCamResetInput): HeartCamResetResult;
export function evaluateChronographMechanics(
  input?: ChronographMechanicsInput,
): ChronographMechanicsResult;
export function buildChronographSchematic2D(
  input?: ChronographMechanicsInput,
  result?: ChronographMechanicsResult,
): Export2DDocument;
export function renderChronographMarkdown(result: ChronographMechanicsResult): string;
export function serializeChronographJson(result: ChronographMechanicsResult): string;
```

#### Module 2 — `packages/horology/src/complications/calendar-jumper-quickset.ts` (`EQ-HORO-015`, `32` Exports)

```ts
import type { Export2DDocument } from '@sjcad/interchange';
import type {
  ChronographMechanicsInput,
  ChronographMechanicsResult,
  ComplicationsSourceTag,
} from './chronograph-mechanics.js';

export type CalendarSpringAlloyId =
  | 'spring-steel-c1095'
  | 'beryllium-copper-c17200'
  | 'phosphor-bronze-c51000'
  | 'nickel-silver-cw409j';

export interface CalendarSpringAlloySpec {
  readonly id: CalendarSpringAlloyId;
  readonly label: string;
  readonly elasticModulusMpa: number;
  readonly yieldStrengthMpa: number;
  readonly enduranceLimitMpa: number;
  readonly sourceTag: 'reference-default';
}

export const CALENDAR_SPRING_ALLOY_CATALOG: Readonly<
  Record<CalendarSpringAlloyId, CalendarSpringAlloySpec>
>;

export type DateRingToothSide = 'internal' | 'external';
export type CalendarDriveKind = 'semi-instantaneous-finger' | 'instantaneous-snail-cam';
export type JumperSpringStatus =
  | 'ok'
  | 'marginal-spring-warn'
  | 'jumper-fatigue-fail'
  | 'jumper-yield-fail';
export type QuicksetWindowStatus =
  | 'safe-window-ok'
  | 'danger-zone-clutch-slip-warn'
  | 'danger-zone-jam-fail'
  | 'finger-no-engagement-fail'
  | 'finger-root-bottoming-fail';
export type CalendarTorqueBudgetStatus =
  | 'ok'
  | 'low-torque-margin-warn'
  | 'midnight-torque-stall-fail';
export type HorologyComplicationsWorkbenchMode =
  | 'chronograph-only'
  | 'calendar-only'
  | 'full-complications-workbench';
export type ComplicationsWorkbenchPresetId =
  | 'hg3-column-wheel-horiz'
  | 'modern-vertical-clutch'
  | 'snail-instantaneous-date'
  | 'quickset-danger-trap-demo'
  | 'heart-cam-lock-trap-demo';

export interface DateRingJumperInput {
  readonly dateRingTeeth?: number | undefined; // integer in [7, 62], default 31
  readonly dateRingPitchRadiusMm?: number | undefined; // default 11.50
  readonly toothHeightMm?: number | undefined; // default 0.65
  readonly forwardFlankAngleDeg?: number | undefined; // (15, 75), default 45.0
  readonly reverseFlankAngleDeg?: number | undefined; // (15, 75), default 45.0
  readonly springAlloyId?: CalendarSpringAlloyId | undefined; // default 'spring-steel-c1095'
  readonly elasticModulusMpa?: number | undefined; // owner-measured override
  readonly yieldStrengthMpa?: number | undefined; // owner-measured override
  readonly enduranceLimitMpa?: number | undefined; // owner-measured override
  readonly beamLengthMm?: number | undefined; // default 9.00
  readonly beamAxialThicknessMm?: number | undefined; // default 0.35
  readonly beamRootWidthMm?: number | undefined; // default 0.16
  readonly beamTaperRatio?: number | undefined; // [0.40, 1.00], default 1.00
  readonly preloadDeflectionMm?: number | undefined; // >= 0, default 0.12
  readonly jumperFrictionCoeff?: number | undefined; // >= 0, default 0.12
}

export interface DateRingJumperResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly dateRingTeeth: number;
  readonly toothPitchAngleDeg: number;
  readonly toothPitchArcMm: number;
  readonly valleyFlatWidthMm: number;
  readonly rootInertiaMm4: number;
  readonly taperComplianceFactor: number;
  readonly stiffnessNPerMm: number;
  readonly peakDeflectionMm: number;
  readonly preloadForceN: number;
  readonly peakTipForceN: number;
  readonly frictionAngleDeg: number;
  readonly peakIndexingTorqueNmm: number;
  readonly valleyRetentionTorqueNmm: number;
  readonly maxBendingStressMpa: number;
  readonly minBendingStressMpa: number;
  readonly meanStressMpa: number;
  readonly alternatingStressMpa: number;
  readonly yieldSafetyFactor: number;
  readonly fatigueSafetyFactor: number;
  readonly status: JumperSpringStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface QuicksetDangerZoneInput {
  readonly dateRingPitchRadiusMm?: number | undefined; // default 11.50
  readonly toothHeightMm?: number | undefined; // default 0.65
  readonly ringToothSide?: DateRingToothSide | undefined; // default 'internal'
  readonly calendarDriveKind?: CalendarDriveKind | undefined; // default 'semi-instantaneous-finger'
  readonly wheel24CenterDistanceMm?: number | undefined; // default 7.80
  readonly drivingFingerRadiusMm?: number | undefined; // default 3.90
  readonly drivingFingerTipWidthMm?: number | undefined; // default 0.45
  readonly quicksetGuardMarginDeg?: number | undefined; // [0, 30], default 7.5
  readonly snailCamWindArcDeg?: number | undefined; // [15, 300], default 90.0
  readonly snailPostDropClearanceDeg?: number | undefined; // [0, 60], default 15.0
  readonly quicksetTestHour?: number | undefined; // [0, 24), default 6.0
  readonly hasQuicksetSafetyClutch?: boolean | undefined; // default false
}

export interface QuicksetDangerZoneResult {
  readonly ringToothSide: DateRingToothSide;
  readonly calendarDriveKind: CalendarDriveKind;
  readonly toothTipRadiusMm: number;
  readonly toothRootRadiusMm: number;
  readonly radialPenetrationMm: number;
  readonly rootClearanceMm: number;
  readonly halfEngagementArcDeg: number;
  readonly fingerTipArcDeg: number;
  readonly totalFingerEngagementArcDeg: number;
  readonly dangerZoneStartHour: number;
  readonly dangerZoneEndHour: number;
  readonly dangerZoneTotalHours: number;
  readonly quicksetTestHour: number;
  readonly inDangerZone: boolean;
  readonly status: QuicksetWindowStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface CalendarTorqueBudgetInput {
  readonly calendarDriveKind?: CalendarDriveKind | undefined;
  readonly barrelTorqueEoprNmm?: number | undefined; // default 4.00
  readonly barrelToCenterRatio?: number | undefined; // default 80 / 12 (HG-3)
  readonly barrelToCenterEfficiency?: number | undefined; // (0, 1], default 0.92
  readonly calendarTrainEfficiency?: number | undefined; // (0, 1], default 0.78
  readonly calendarTorqueBudgetFraction?: number | undefined; // (0, 1], default 0.35
  readonly dateRingSlidingDragNmm?: number | undefined; // >= 0, default 0.10
  readonly dateRingPitchRadiusMm?: number | undefined; // default 11.50
  readonly drivingFingerRadiusMm?: number | undefined; // default 3.90
  readonly fingerMeshEfficiency?: number | undefined; // (0, 1], default 0.85
  readonly snailCamWindArcDeg?: number | undefined; // [15, 300], default 90.0
  readonly snailCamEfficiency?: number | undefined; // (0, 1], default 0.75
  readonly snapOverSafetyFactor?: number | undefined; // >= 1.0, default 1.50
}

export interface CalendarTorqueBudgetResult {
  readonly calendarDriveKind: CalendarDriveKind;
  readonly centerTorqueEoprNmm: number;
  readonly wheel24AvailableTorqueNmm: number;
  readonly wheel24BudgetTorqueNmm: number;
  readonly jumpEnergyRequiredMj: number;
  readonly wheel24RequiredTorqueNmm: number;
  readonly torqueBudgetSafetyFactor: number;
  readonly centerTorqueLoadFraction: number;
  readonly status: CalendarTorqueBudgetStatus;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface CalendarJumperQuicksetInput {
  readonly jumper?: DateRingJumperInput | undefined;
  readonly quickset?: QuicksetDangerZoneInput | undefined;
  readonly torqueBudget?: CalendarTorqueBudgetInput | undefined;
}

export interface CalendarJumperQuicksetResult {
  readonly sourceTag: ComplicationsSourceTag;
  readonly jumper: DateRingJumperResult;
  readonly quickset: QuicksetDangerZoneResult;
  readonly torqueBudget: CalendarTorqueBudgetResult;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface HorologyComplicationsWorkbenchInput {
  readonly mode: HorologyComplicationsWorkbenchMode;
  readonly presetId?: ComplicationsWorkbenchPresetId | undefined;
  readonly chronograph?: ChronographMechanicsInput | undefined;
  readonly calendar?: CalendarJumperQuicksetInput | undefined;
}

export interface HorologyComplicationsWorkbenchResult {
  readonly mode: HorologyComplicationsWorkbenchMode;
  readonly chronograph: ChronographMechanicsResult | null;
  readonly calendar: CalendarJumperQuicksetResult | null;
  readonly schematic2D: Export2DDocument;
  readonly schematicSvg: string;
  readonly schematicDxf: string;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export const COMPLICATIONS_WORKBENCH_PRESETS: Readonly<
  Record<ComplicationsWorkbenchPresetId, HorologyComplicationsWorkbenchInput>
>;

export function computeTaperedBeamComplianceFactor(taperRatio: number): number;
export function evaluateDateRingJumperSpring(input?: DateRingJumperInput): DateRingJumperResult;
export function evaluateQuicksetDangerZone(input?: QuicksetDangerZoneInput): QuicksetDangerZoneResult;
export function evaluateCalendarTorqueBudget(
  input: CalendarTorqueBudgetInput | undefined,
  jumperResult: DateRingJumperResult,
  jumperInput?: DateRingJumperInput,
): CalendarTorqueBudgetResult;
export function evaluateCalendarJumperQuickset(
  input?: CalendarJumperQuicksetInput,
): CalendarJumperQuicksetResult;
export function buildCalendarSchematic2D(
  input?: CalendarJumperQuicksetInput,
  result?: CalendarJumperQuicksetResult,
): Export2DDocument;
export function buildHorologyComplicationsWorkbench(
  input: HorologyComplicationsWorkbenchInput,
): HorologyComplicationsWorkbenchResult;
export function renderCalendarJumperMarkdown(result: CalendarJumperQuicksetResult): string;
export function serializeCalendarJumperJson(result: CalendarJumperQuicksetResult): string;
export function renderHorologyComplicationsWorkbenchMarkdown(
  result: HorologyComplicationsWorkbenchResult,
): string;
export function serializeHorologyComplicationsWorkbenchJson(
  result: HorologyComplicationsWorkbenchResult,
): string;
```

### 3.3 Pure-TS 1:1 2D SVG/DXF Schematic Contract (`@sjcad/interchange`, `<= 1e-4 mm` Horology Parity)

Both `buildChronographSchematic2D()` and `buildCalendarSchematic2D()` emit canonical `Export2DDocument` objects (`precisionProfile: 'horology'`, `units: 'mm'`, `bounds: computeDocumentBounds(layers)`) using `@sjcad/interchange` with zero OCCT/DOM imports:

1. **Chronograph 2D Schematic (`buildChronographSchematic2D`):**
   - **`cut` layer:** Closed CCW column-wheel crown polygon (`ensurePolygonWinding(..., 'ccw')`, $N_c$ pillars at $R_{c,\text{out}} = R_c + h_{\text{slot}}/2$ & slots at $R_{c,\text{in}} = R_c - h_{\text{slot}}/2$) centered at `(0, 0)`, plus closed CCW 72-sample symmetrical Archimedean heart cam ($x(\theta) = x_{\text{hc}} + r(|\theta|)\sin\theta$, $y(\theta) = r(|\theta|)\cos\theta$, $0^\circ$ reset valley at 12 o'clock `+Y`, $180^\circ$ nose at 6 o'clock `-Y`) centered at $x_{\text{hc}} = \max(R_{c,\text{out}}, R_r) + r_{\max} + 4.0\text{ mm}$, keeping all contours within `[-2.80, +12.00] × [-2.80, +2.80]` (`BaseH1` exact outer envelope: **`14.8000 × 5.6000 mm`**).
   - **`construction` layer:** Column-wheel pitch circle (`R_c`), ratchet pitch circle (`R_r`), heart-cam `r_min`/`r_max` reference circles, flat reset-hammer contact line at `y = +r_min`, plus vertical-clutch friction annulus circles (`R_i`, `R_o`) or horizontal-clutch pitch circles at exact operating center distance $a_{\text{set}}$.
2. **Calendar 2D Schematic (`buildCalendarSchematic2D`):**
   - **`cut` layer:** Date-ring outer boundary circle (`R_outer = R_root + 1.20 mm = 13.0250 mm` for internal ring -> `BaseH2` exact outer envelope **`26.0500 × 26.0500 mm`**), exact $Z_d$-tooth triangular contour (`cw` hole for internal ring / `ccw` outer for external star), and closed CCW uniform/tapered cantilever jumper blade (`L_s`, root width $h_{s,0}$, tip width $\lambda_t h_{s,0}$) **placed strictly inside `R_outer = 13.0250 mm`** *(Hamilton Reconciliation #3)* so `BaseH2` maintains exact **`26.0500 × 26.0500 mm`** (`<= 1e-4 mm`) SVG/AC1015 DXF bounds.
   - **`construction` layer:** Date-ring pitch circle (`R_d`), 24-hour wheel circle centered at `(C_24, 0)` with finger sweep circle (`R_finger`), and exact **Quickset Danger-Zone Angular Sector Arc** (`arc` curve on the 24-hour wheel circle spanning $[-\psi_{\text{danger}}, +\psi_{\text{danger}}]$!).
3. **Deterministic 1:1 Exporters (`K-08 3×` SHA-256 Byte-Identical):**
   - `schematicSvg = exportToSvg(schematic2D, { palette: 'lightburn-default', marginMm: 2.0, strokeWidthMm: 0.04, includeConstruction: true }).content` (LF-only, zero timestamps, `precisionDigits = 6`).
   - `schematicDxf = exportToDxf(schematic2D, { version: 'AC1015', includeConstruction: true, outputUnits: 'mm' }).content` (`auditDxf(schematicDxf)` passes with `$INSUNITS=4`, `$MEASUREMENT=1`, `0` errors).

### 3.4 Input Validation Rules, Error Codes & Singularity Guards

Every invalid domain or singularity input throws `new HorologyComplicationsError(code, message)` (`RangeError` subclass); zero silent `NaN`, `Infinity`, or divide-by-zero outputs are ever permitted:

| Function | Error Code | Exact Hard Throws & Singularity Guards |
| :--- | :--- | :--- |
| `evaluateColumnWheelIndexing` | `'INVALID_COLUMN_WHEEL_PARAMS'` | Non-integer or `pillarCount ∉ [5, 12]`; `ratchetTeethPerPillar ∉ {2, 3}`; any numeric input non-finite; `pillarPitchRadiusMm <= 0`; `pillarWidthMm <= 0 \|\| pillarWidthMm >= (2*PI*R_c)/N_c` (guarantees $w_{\text{slot}} > 0$); `pillarRadialDepthMm <= 0 \|\| pillarRadialDepthMm >= 2 * pillarPitchRadiusMm` (guarantees $R_{c,\text{in}} > 0$); `operatingLeverBeakWidthMm <= 0`; `leverRadialEngagementMm <= 0`; `ratchetPitchRadiusMm <= 0`; `ratchetFlankAngleDeg ∉ (10, 85)`; `jumperTipForceN <= 0`; unknown `frictionPairId`; `frictionCoeff < 0`; `pusherReturnSpringN < 0`; `operatingLeverRatio <= 0`; `operatingLeverEfficiency ∉ (0, 1]`; `disturbanceTorqueNmm <= 0`. *(Self-lock $\gamma_r + \phi_{\text{cw}} \ge 85^\circ$ sets nullable outputs to `null` and `status = 'ratchet-self-lock-fail'` without `Infinity`!)* |
| `evaluateChronographClutch` | `'INVALID_CHRONOGRAPH_CLUTCH_PARAMS'` | Invalid `clutchKind`; any numeric input non-finite; `chronoRunnerDragTorqueNmm <= 0`; `fourthWheelAvailableTorqueNmm <= 0`. **Horizontal:** `moduleMm < 0.05`; non-integer or `couplingWheelTeeth < 12`; non-integer or `chronoRunnerTeeth < 12`; `pressureAngleDeg ∉ (10, 35]`; `nominalBacklashMm < 0`; `toothClashFactor ∉ [0, 1]`; `meshEfficiency ∉ (0, 1]`; `operatingCenterDistanceMm <= 0`. *(Over-deep bind `tangentialBacklashMm <= 0` zeros `backlashAngleDeg = stutterJumpDeg = stutterJumpSec = 0` while preserving signed `tangentialBacklashMm` — Hamilton Reconciliation #1!)* **Vertical:** `discInnerRadiusMm <= 0`; `discOuterRadiusMm <= discInnerRadiusMm`; `axialClampForceN <= 0`; `frictionInterfaces ∉ {1, 2}`; unknown `frictionPairId`; `staticFrictionCoeff <= 0`; `dynamicFrictionCoeff <= 0 \|\| dynamicFrictionCoeff > staticFrictionCoeff`; `clampLiftTravelMm < 0`; `discAxialRunoutMm < 0`; `startShockTorqueNmm < 0`. |
| `evaluateHeartCamZeroReset` | `'INVALID_HEART_CAM_PARAMS'` | Any numeric input non-finite; `minRadiusMm <= 0`; `maxRadiusMm <= minRadiusMm`; `hammerForceN <= 0`; unknown `frictionPairId`; `frictionCoeff < 0`; `resetDragTorqueNmm <= 0`; `runnerAssemblyInertiaGmm2 <= 0`; `handInertiaGmm2 <= 0`; `impactStopDurationS <= 0`; `handPipeSlipTorqueNmm <= 0`. *(Hamilton Reconciliation #1: self-lock $\alpha_{\min} \le \phi_h$ sets `minHammerForceN = null`, `minRestoringTorqueNmm = 0`, `selfLockAtNose = true`, `status = 'heart-cam-self-lock-fail'`; full-lock $\alpha_{\max} \le \phi_h$ clamps `maxRestoringTorqueNmm = 0`; whenever `selfLockAtNose \|\| handInertialTorqueNmm <= 0`, emits `handPipeSlipSafetyFactor: null` with zero `Infinity`!)* |
| `evaluateDateRingJumperSpring` | `'INVALID_DATE_RING_PARAMS'` | Non-integer or `dateRingTeeth ∉ [7, 62]`; any numeric input non-finite; `dateRingPitchRadiusMm <= 0`; `toothHeightMm <= 0 \|\| toothHeightMm >= dateRingPitchRadiusMm`; `forwardFlankAngleDeg ∉ (15, 75)`; `reverseFlankAngleDeg ∉ (15, 75)`; **tooth overlap guard:** `toothHeightMm / tan(gFwd) + toothHeightMm / tan(gRev) > toothPitchArcMm`; unknown `springAlloyId`; `elasticModulusMpa <= 0`; `yieldStrengthMpa <= 0`; `enduranceLimitMpa <= 0 \|\| enduranceLimitMpa > yieldStrengthMpa`; `beamLengthMm <= 0`; `beamAxialThicknessMm <= 0`; `beamRootWidthMm <= 0`; `beamTaperRatio ∉ [0.40, 1.00]`; `preloadDeflectionMm < 0`; `jumperFrictionCoeff < 0`; **both forward AND reverse flank self-lock guards *(Hamilton Reconciliation #2)*:** `forwardFlankAngleDeg + atan(muJ)*180/PI >= 88.0` OR `reverseFlankAngleDeg + atan(muJ)*180/PI >= 88.0`. |
| `evaluateQuicksetDangerZone` | `'INVALID_QUICKSET_PARAMS'` | Invalid `ringToothSide` or `calendarDriveKind`; any numeric input non-finite; `dateRingPitchRadiusMm <= 0`; `toothHeightMm <= 0 \|\| toothHeightMm >= dateRingPitchRadiusMm`; `wheel24CenterDistanceMm <= 0`; `drivingFingerRadiusMm <= 0`; `drivingFingerTipWidthMm <= 0`; `quicksetGuardMarginDeg ∉ [0, 30]`; `snailCamWindArcDeg ∉ [15, 300]`; `snailPostDropClearanceDeg ∉ [0, 60]`; `quicksetTestHour < 0 \|\| quicksetTestHour >= 24`; for `'internal'` ring: `wheel24CenterDistanceMm >= dateRingPitchRadiusMm - toothHeightMm / 2`; for `'external'` star: `wheel24CenterDistanceMm <= dateRingPitchRadiusMm + toothHeightMm / 2`. *(Hamilton Reconciliation #2: clamp `cosPsi` to `[-1, 1]` before `Math.acos`, zero `halfEngagementArcDeg = totalFingerEngagementArcDeg = 0` when `radialPenetrationMm <= 0`, cap `dangerZoneTotalHours = Math.min(24, dtPre + dtPost)`, and compute `tStart = ((24 - dtPre) % 24 + 24) % 24`!)* |
| `evaluateCalendarTorqueBudget` | `'INVALID_CALENDAR_TORQUE_PARAMS'` | Invalid `calendarDriveKind`; any numeric input non-finite; `barrelTorqueEoprNmm <= 0`; `barrelToCenterRatio <= 0`; `barrelToCenterEfficiency ∉ (0, 1]`; `calendarTrainEfficiency ∉ (0, 1]`; `calendarTorqueBudgetFraction ∉ (0, 1]`; `dateRingSlidingDragNmm < 0`; `dateRingPitchRadiusMm <= 0`; `drivingFingerRadiusMm <= 0`; `fingerMeshEfficiency ∉ (0, 1]`; `snailCamWindArcDeg ∉ [15, 300]`; `snailCamEfficiency ∉ (0, 1]`; `snapOverSafetyFactor < 1.0`. |
| `buildHorologyComplicationsWorkbench` | `'INVALID_COMPLICATIONS_WORKBENCH_PARAMS'` | Invalid `mode` or unknown `presetId`; supplies canonical `BaseH1`/`BaseH2` defaults when an active sub-input is omitted and propagates sub-engine `HorologyComplicationsError` codes cleanly. |

### 3.5 Worker Protocol, `HorologyPanel` Controls, Undo/Redo Model & `OR-14` / `OR-18` Contracts (Phase 33B Track C)

1. **`packages/app/src/worker/protocol.ts` (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1877-2148`):**
   - Add `HorologyComplicationsRequestParams` & `HorologyComplicationsPayload` right after `HorologyCaseRotorPayload` (`L1349`), plus strictly optional:
     - `readonly complications?: HorologyComplicationsRequestParams | undefined;` on `HorologyFitsRequestParams` (`L1364`).
     - `readonly complications?: HorologyComplicationsPayload | undefined;` on `HorologyFitsPayload` (`L1447`).
   - `EVALUATE_HOROLOGY_FITS` (`L2079`) -> `HOROLOGY_FITS_EVALUATED` (`L2379`) remain verbatim -> strictly **`52 -> 52`** `WorkerRequest` variants.
2. **`packages/app/src/worker/cad.worker.ts` (`0` OCCT Calls, `P-13 = 0`):**
   - Add pure-TS `export function evaluateHorologyComplicationsForWorker(req, presetOverride?)` right after `evaluateHorologyCaseRotorForWorker` (`L5666`), loading presets from `requireWorkerPresets().horologyComplicationsPresets` (`L8227`), applying interactive overrides (`clutchKind`, `calendarDriveKind`, `springAlloyId`, `heartMinRadiusMm`, `heartMaxRadiusMm`, `jumperBeamLengthMm`, `hammerForceN`, `quicksetTestHour`), invoking `buildHorologyComplicationsWorkbench(...)`, and returning compact summary metrics + `calculationSheetMarkdown` + `schematicSvg` byte length / DXF validity!
   - Wire `const complications = params.complications?.enabled ? evaluateHorologyComplicationsForWorker(params.complications) : undefined;` inside `handleEvaluateHorologyFits` right after `L5721`.
3. **`packages/app/src/ui/horology-panel.ts` (`0` Runtime `@sjcad/horology` Imports, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Preserve `const isChrono = kind === 'chronometry-bench';` (`L541`) and `const isCaseRotor = kind === 'case-rotor-bench';` (`L542`) **verbatim**, appending `const isComplications = kind === 'complications-bench';` right after `L542` (and matching `L737-740,748`).
   - Mount `[hidden]` `this.#complicationsControlsEl` (`createFieldGroup('mach-pane', 'horo-complications-controls', ...)`, `.hidden = true`, `.style.display = 'none'`) right after `this.#caseRotorControlsEl` (`L515, L586`), hosting **`10` interactive controls** (`4` selects + `5` numeric inputs + `1` Evaluate button, `1`-to-`1` with `10` new `OR-14` entries):
     - **4 Selects (offloaded to `shop-catalogs-v1.json` `uiSelectOptions`, `+0 B` prod JS):**
       1. `horo-comp-preset`: `hg3-column-wheel-horiz`, `modern-vertical-clutch`, `snail-instantaneous-date`, `quickset-danger-trap-demo`, `heart-cam-lock-trap-demo`
       2. `horo-comp-clutch-kind`: `horizontal-lateral`, `vertical-friction`
       3. `horo-comp-calendar-drive`: `semi-instantaneous-finger`, `instantaneous-snail-cam`
       4. `horo-comp-spring-alloy`: `spring-steel-c1095`, `beryllium-copper-c17200`, `phosphor-bronze-c51000`, `nickel-silver-cw409j`
     - **5 Numeric Inputs (`3` linear `mm` inputs unit-synced via `syncUnitFieldGroup` at `L688-702` for exact `0.000 µm` `mm`/`µm`/`in` parity):**
       5. `horo-comp-heart-rmin-mm` (`Heart r_min (mm)`, default `1.10`, linear unit-synced)
       6. `horo-comp-heart-rmax-mm` (`Heart r_max (mm)`, default `2.60`, linear unit-synced)
       7. `horo-comp-jumper-len-mm` (`Jumper L (mm)`, default `9.00`, linear unit-synced)
       8. `horo-comp-hammer-force-n` (`Hammer F (N)`, default `1.50`, force in `N`)
       9. `horo-comp-quickset-hour` (`Quickset Hr`, default `6.0`, clock hour `[0, 24)`)
     - **1 Action Button:**
       10. `horo-eval-complications-btn` (`Evaluate Chronograph & Calendar`)
   - Status & preview boxes: `horo-comp-status` (`createStatusLine`) & `horo-comp-sheet-preview` (`createPreBox(..., 'horo-sheet-pre')`).
4. **Deterministic Undo / Redo & Serialization Model:**
   - Horology fits/complications evaluations are stateless, pure-functional, read-only calculations over immutable plain-JSON `HorologyComplicationsRequestParams` payloads (`0` OCCT B-Rep handles, `0` document history mutation, `P-13 = 0`); UI state transitions flow deterministically via `HorologyRuntimeState.fitsResult.complications` and never corrupt 3D feature-tree undo/redo history.
   - All emitted Markdown sheets, JSON reports, 1:1 SVGs, and AC1015 DXFs are strictly **LF-only, zero-timestamp, fixed-precision `K-08 3×` SHA-256 byte-identical**.
5. **`OR-14` (`packages/app/public/knowledge/hover-help-v1.json`: `787 -> 797` Entries / `33` Prefixes Unchanged):**
   All `10` keys empirically verified **`0` collisions** against all `787` live entries, strictly lexicographically sorted under `'Horology'`, `0` `M*` jargon:
   - `horo-comp-calendar-drive`, `horo-comp-clutch-kind`, `horo-comp-hammer-force-n`, `horo-comp-heart-rmax-mm`, `horo-comp-heart-rmin-mm`, `horo-comp-jumper-len-mm`, `horo-comp-preset`, `horo-comp-quickset-hour`, `horo-comp-spring-alloy`, `horo-eval-complications-btn`.
   - Relax **`packages/app/tests/w32-leather-closures-handle-anchor.test.ts:176`** (`expect(entryKeys.length).toBeGreaterThanOrEqual(787)`) and lock exact `797 / 33` in new `packages/app/tests/w33-horology-complications-bench.test.ts`.
6. **`OR-18` (`docs/manual/formula-registry.json`: `89 -> 91` `EQ-*`, `"platformVersion": "1.22.0"`):**
   - Preserve `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`.
   - Append **`EQ-HORO-014`** (`### 8.1`) and **`EQ-HORO-015`** (`### 8.2`) under `## 8` in **`docs/manual/05-horology-gears-fits-and-kinematics.md`** (after `L192`), add `Trap H13`–`Trap H18` troubleshooting rows in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (after `L90`), update `docs/manual/README.md` (`v1.22.0`, `91` formulas), and update `packages/app/tests/manual-science-audit.test.ts:481,485` (`'1.22.0'`, `91`, adding live test `#32`).
7. **Catalog Export Candidate Note (`V6` — Forward Hook for Wave 34 `W34-R1a`):**
   - Both `CHRONOGRAPH_FRICTION_CATALOG` (`packages/horology/src/complications/chronograph-mechanics.ts`) and `CALENDAR_SPRING_ALLOY_CATALOG` (`packages/horology/src/complications/calendar-jumper-quickset.ts`) are zero-init-deref static `Object.freeze(...)` lookup tables explicitly structured for clean **`W34-R1a`** build-time externalization into `shop-catalogs-v1.json` in Wave 34 (`0` domain `.ts` edits required!).
   - `COMPLICATIONS_WORKBENCH_PRESETS` in `calendar-jumper-quickset.ts` is NOT imported by `cad.worker.ts` (which consumes `requireWorkerPresets().horologyComplicationsPresets` directly from `shop-catalogs-v1.json`), so Rollup tree-shakes it completely out of the production worker bundle (`0 B` prod JS; do NOT add to `W34-R1a`!).

---

## 4. Exact First-Principles Physics, Closed-Form Equations & Reference Catalogs

All calculations execute in canonical IEEE-754 `binary64` SI-millimeter units (**`mm`**, **`N`**, **`N·mm`** $\equiv \text{mN}\cdot\text{m} \equiv 10^{-3}\text{ N}\cdot\text{m}$, **`MPa`** $= \text{N/mm}^2$, **`mJ`** $\equiv \text{N}\cdot\text{mm}\cdot\text{rad}$, **`g·mm²`** $= 10^{-9}\text{ kg}\cdot\text{m}^2 = 10^{-6}\text{ N}\cdot\text{mm}\cdot\text{s}^2$, **`rad/s`**, **`rad/s²`**, **`°`**) under the `horology` precision profile (`1e-4 mm` B-Rep / `1e-6 mm` solver). All angular sums/differences evaluate directly in radians (zero redundant `rad -> deg -> rad` round-trips). Built-in friction & spring-alloy catalogs carry `sourceTag: 'reference-default'` and flip strictly to `'owner-measured'` whenever any physical property override is supplied.

### 4.1 `EQ-HORO-014` — Mechanical Chronograph: Column-Wheel Indexing, Horizontal vs. Vertical Clutch & Heart-Cam Zero-Reset Mechanics (`Trap H13`–`Trap H15`)

1. **Column-Wheel Indexing, Slot Clearance & Jumper Click Retention (`Trap H13`):**
   $$Z_r = k_r N_c, \quad \theta_{\text{cycle}} = \frac{360^\circ}{N_c}, \quad \Delta\theta_{\text{index}} = \frac{360^\circ}{Z_r}, \quad p_c = \frac{2\pi R_c}{N_c}$$
   $$w_{\text{slot}} = p_c - w_p, \quad c_{\text{slot}} = w_{\text{slot}} - w_{\text{beak}}, \quad c_{\text{rad}} = h_{\text{slot}} - d_{\text{eng}}$$
   $$\phi_{\text{cw}} = \arctan(\mu_{\text{cw}}), \quad \gamma_{\text{eff}} = \gamma_r + \phi_{\text{cw}}$$
   - **Self-Lock Guard (`Trap H13b`):** If $\gamma_{\text{eff}} \ge 85^\circ$: `ratchetSelfLocked = true`, `tangentialIndexForceN = detentTorqueNmm = pusherActuationForceN = detentSafetyFactor = null`, `status = 'ratchet-self-lock-fail'`.
   - **Otherwise ($\gamma_{\text{eff}} < 85^\circ$):**
     $$F_{t,\text{index}} = F_j \tan(\gamma_{\text{eff}}), \quad \tau_{\text{detent}} = F_{t,\text{index}} R_r, \quad F_{\text{pusher}} = F_{\text{return}} + \frac{F_{t,\text{index}}}{i_{\text{lever}}\eta_{\text{hook}}}, \quad \text{SF}_{\text{detent}} = \frac{\tau_{\text{detent}}}{\tau_{\text{disturb}}}$$
   - **Strict `ColumnWheelStatus` Precedence:** (1) $c_{\text{slot}} < 0.05$ or $c_{\text{rad}} < 0.05 \to$ `'column-slot-jam-fail'`; (2) `ratchetSelfLocked` $\to$ `'ratchet-self-lock-fail'`; (3) $\text{SF}_{\text{detent}} < 1.5 \to$ `'detent-slip-fail'`; (4) $F_{\text{pusher}} > 18.0\text{ N} \to$ `'excessive-pusher-force-warn'`; (5) $c_{\text{slot}} < 0.12$ or $c_{\text{rad}} < 0.10 \to$ `'marginal-clearance-warn'`; (6) else `'ok'`.

2. **Horizontal Lateral Coupling Clutch vs. Vertical Friction Clutch (`Trap H14`):**
   - **Horizontal Lateral Clutch (`'horizontal-lateral'`, `Trap H14a`):**
     $$r_{\text{chrono}} = \frac{1}{2} m_{\text{ch}} Z_{\text{chrono}}, \quad a_0 = \frac{1}{2} m_{\text{ch}} (Z_{\text{coup}} + Z_{\text{chrono}}), \quad a_{\text{set}} = a_0 + \Delta a_{\text{depth}}, \quad j_t = j_0 + 2\Delta a_{\text{depth}}\tan\alpha_{\text{ch}}$$
     $$\Delta\theta_{\text{backlash}} = \frac{j_t}{r_{\text{chrono}}}\frac{180^\circ}{\pi}, \quad \Delta\theta_{\text{stutter}} = \Delta\theta_{\text{backlash}} + \kappa_{\text{clash}}\frac{180^\circ}{Z_{\text{chrono}}}, \quad \Delta t_{\text{stutter}} = \frac{\Delta\theta_{\text{stutter}}}{6.0}\ [\text{s}]$$
     $$\tau_{\text{fourth,load}} = \frac{\tau_{\text{drag}}}{\eta_{\text{mesh}}}, \quad \delta_\tau = \frac{\tau_{\text{fourth,load}}}{\tau_{\text{fourth,avail}}}$$
     Precedence: $j_t \le 0 \to$ `'horizontal-overdeep-bind-fail'` (`backlashAngleDeg = stutterJumpDeg = stutterJumpSec = 0`, preserving signed `tangentialBacklashMm` — *Hamilton Reconciliation #1*); $\Delta\theta_{\text{stutter}} > 2.5^\circ \to$ `'horizontal-stutter-fail'`; $\delta_\tau \ge 0.50 \to$ `'train-torque-starve-fail'`; $\Delta\theta_{\text{stutter}} > 1.5^\circ$ or $\delta_\tau > 0.25 \to$ `'marginal-clutch-warn'`; else `'ok'`.
   - **Vertical Friction Clutch (`'vertical-friction'`, `Trap H14b`):**
     $$R_{\text{eff,uw}} = \frac{R_o + R_i}{2}, \quad R_{\text{eff,up}} = \frac{2}{3}\frac{R_o^3 - R_i^3}{R_o^2 - R_i^2}, \quad \tau_{\text{slip,s}} = n_{\text{iface}} \mu_s F_{\text{clamp}} R_{\text{eff,uw}}, \quad \tau_{\text{slip,d}} = n_{\text{iface}} \mu_d F_{\text{clamp}} R_{\text{eff,uw}}$$
     $$\text{SF}_{\text{slip}} = \frac{\tau_{\text{slip,s}}}{\tau_{\text{drag}} + \tau_{\text{start,shock}}}, \quad c_{\text{disc}} = z_{\text{lift}} - \delta_{\text{runout}}, \quad \Delta\theta_{\text{stutter}} = 0, \quad \delta_\tau = \frac{\tau_{\text{drag}}}{\tau_{\text{fourth,avail}}}$$
     Precedence: $c_{\text{disc}} < 0.020\text{ mm} \to$ `'vertical-lift-drag-fail'`; $\text{SF}_{\text{slip}} < 2.0 \to$ `'vertical-slip-fail'`; $\delta_\tau \ge 0.50 \to$ `'train-torque-starve-fail'`; $\text{SF}_{\text{slip}} < 3.0$ or $\delta_\tau > 0.25 \to$ `'marginal-clutch-warn'`; else `'ok'`.

3. **Archimedean Heart-Cam Zero-Reset Torque & Hammer Impact Hand-Pipe Slip (`Trap H15`):**
   $$h_{\text{cam}} = r_{\max} - r_{\min}, \quad a = \frac{h_{\text{cam}}}{\pi}, \quad r(\theta) = r_{\min} + a\theta \;\; (\theta \in [0, \pi]), \quad \phi_h = \arctan(\mu_h)$$
   $$\alpha_{\max} = \arctan\!\left(\frac{a}{r_{\min}}\right), \quad \alpha_{\min} = \arctan\!\left(\frac{a}{r_{\max}}\right), \quad \tau_{\text{ideal}} = a F_h$$
   - **Near-180° Nose Self-Lock Condition (`Trap H15a`):** $\text{selfLockAtNose} \iff \alpha_{\min} \le \phi_h$. When locked, exact dead-center lock zone starts at:
     $$\theta_{\text{lock}} = \begin{cases} 0^\circ & (\alpha_{\max} \le \phi_h) \\ \dfrac{(a / \mu_h) - r_{\min}}{a}\dfrac{180^\circ}{\pi} & (\alpha_{\min} \le \phi_h < \alpha_{\max}) \end{cases}$$
   - **Worst-Case & Peak Restoring Torques *(Hamilton Reconciliation #1)*:**
     $$\tau_{\text{restore,min}} = \begin{cases} 0 & (\alpha_{\min} \le \phi_h) \\ r_{\max} F_h \tan(\alpha_{\min} - \phi_h) & (\alpha_{\min} > \phi_h) \end{cases}, \qquad \tau_{\text{restore,max}} = \begin{cases} 0 & (\alpha_{\max} \le \phi_h) \\ r_{\min} F_h \tan(\alpha_{\max} - \phi_h) & (\alpha_{\max} > \phi_h) \end{cases}$$
     $$F_{h,\min} = \begin{cases} \text{null} & (\alpha_{\min} \le \phi_h) \\ \dfrac{\tau_{\text{reset,drag}}}{r_{\max}\tan(\alpha_{\min} - \phi_h)} & (\alpha_{\min} > \phi_h) \end{cases}, \qquad \text{SF}_{\text{reset}} = \frac{\tau_{\text{restore,min}}}{\tau_{\text{reset,drag}}}$$
   - **Hammer Flyback Impact Deceleration & Hand-Pipe Friction Slip (`Trap H15b`, *Hamilton Reconciliation #1*):**
     $$\tau_{\text{net,avg}} = \begin{cases} 0 & (\text{selfLockAtNose}) \\ \max\!\left(0,\;\dfrac{\tau_{\text{restore,max}} + \tau_{\text{restore,min}}}{2} - \tau_{\text{reset,drag}}\right) & (\text{otherwise}) \end{cases}, \quad E_{\text{impact}} = \tau_{\text{net,avg}}\,\pi \;\; [\text{mJ}]$$
     $$\omega_{\text{impact}} = \sqrt{\frac{2 E_{\text{impact}}}{(I_{\text{runner}} + I_{\text{hand}})\cdot 10^{-6}}} \;\; [\text{rad/s}], \quad \alpha_{\text{stop}} = \frac{\omega_{\text{impact}}}{\Delta t_{\text{stop}}} \;\; [\text{rad/s}^2]$$
     $$\tau_{\text{hand}} = I_{\text{hand}}\,\alpha_{\text{stop}}\cdot 10^{-6} \;\; [\text{N}\cdot\text{mm}], \quad \text{SF}_{\text{hand,slip}} = \begin{cases} \text{null} & (\text{selfLockAtNose} \;\lor\; \tau_{\text{hand}} \le 0) \\ \dfrac{\tau_{\text{pipe,slip}}}{\tau_{\text{hand}}} & (\text{otherwise}) \end{cases}$$
   - **Strict `HeartCamResetStatus` Precedence:** (1) `selfLockAtNose` $\to$ `'heart-cam-self-lock-fail'`; (2) $\text{SF}_{\text{reset}} < 1.5 \to$ `'reset-torque-insufficient-fail'`; (3) $\text{SF}_{\text{hand,slip}} < 1.5 \to$ `'hand-pipe-slip-fail'`; (4) $\text{SF}_{\text{reset}} < 2.0$ or $\text{SF}_{\text{hand,slip}} < 2.0 \to$ `'marginal-reset-warn'`; (5) else `'ok'`.

4. **Reference Friction-Pair Catalog (`CHRONOGRAPH_FRICTION_CATALOG`, `sourceTag: 'reference-default'`):**

| Friction Pair ID | $\mu_s$ (Clutch) | $\mu_d$ (Clutch) | $\mu_{\text{cw}}$ (Column Wheel) | $\mu_h$ (Heart Cam) |
| :--- | ---: | ---: | ---: | ---: |
| `'steel-steel-lubricated'` | `0.14` | `0.10` | `0.12` | `0.10` |
| `'steel-steel-dry'` | `0.28` | `0.22` | `0.25` | `0.22` |
| `'brass-steel-lubricated'` | `0.18` | `0.14` | `0.14` | `0.12` |
| `'ruby-steel-lubricated'` | `0.12` | `0.09` | `0.10` | `0.09` |

### 4.2 `EQ-HORO-015` — Calendar Jumper-Spring Bending/Fatigue, 24-Hour Quickset Danger-Zone & EoPR Torque Budget (`Trap H16`–`Trap H18`)

1. **$Z_d$-Tooth Date Ring & Uniform / Linearly Tapered Cantilever Jumper Spring (`Trap H16`):**
   $$\theta_d = \frac{360^\circ}{Z_d}, \quad p_d = \frac{2\pi R_d}{Z_d}, \quad w_{\text{valley}} = p_d - h_t\!\left(\frac{1}{\tan\gamma_{\text{fwd}}} + \frac{1}{\tan\gamma_{\text{rev}}}\right) \ge 0$$
   $$I_0 = \frac{b_s h_{s,0}^3}{12}, \quad C_{\text{taper}}(\lambda_t) = \begin{cases} 1 + \dfrac{3}{4}\alpha + \dfrac{3}{5}\alpha^2 + \dfrac{3}{6}\alpha^3 + \dfrac{3}{7}\alpha^4 & (\alpha = 1 - \lambda_t,\; |\alpha| < 10^{-3}) \\ \dfrac{3}{\alpha^3}\left(-\ln\lambda_t - \dfrac{\alpha(3-\lambda_t)}{2}\right) & (\lambda_t \in [0.40, 0.999]) \end{cases}, \quad k_s = \frac{3 E I_0}{C_{\text{taper}}(\lambda_t)\,L_s^3}$$
   > **Numerical Stability Guard (*Hamilton Reconciliation #2*):** Using the 5-term Taylor series for $|\alpha| < 10^{-3}$ eliminates catastrophic cancellation in $-\ln(1-\alpha) - \alpha(2+\alpha)/2$ (which reaches `7.971e-5` error at $\lambda_t = 0.999998$ under naive evaluation), guaranteeing `<= 4.3e-13` IEEE-754 accuracy across all $\lambda_t \in [0.40, 1.00]$ while remaining bit-identical at $\lambda_t = 0.50$ and $\lambda_t = 1.00$.
   $$\delta_{\max} = \delta_0 + h_t, \quad F_0 = k_s \delta_0, \quad F_{\text{peak}} = k_s \delta_{\max}, \quad \phi_j = \arctan(\mu_j)$$
   $$\tau_{\text{jump,peak}} = F_{\text{peak}} R_d \tan(\gamma_{\text{fwd}} + \phi_j), \quad \tau_{\text{retain}} = F_0 R_d \tan(\gamma_{\text{rev}} + \phi_j)$$
   $$\sigma_{\max} = \frac{6 F_{\text{peak}} L_s}{b_s h_{s,0}^2}, \quad \sigma_{\min} = \frac{6 F_0 L_s}{b_s h_{s,0}^2}, \quad \sigma_m = \frac{\sigma_{\max} + \sigma_{\min}}{2}, \quad \sigma_a = \frac{\sigma_{\max} - \sigma_{\min}}{2}$$
   $$\text{SF}_{\text{yield}} = \frac{\sigma_y}{\sigma_{\max}}, \quad \text{SF}_{\text{fatigue}} = \frac{1}{\dfrac{\sigma_a}{\sigma_e} + \dfrac{\sigma_m}{\sigma_y}}$$
   - **Strict `JumperSpringStatus` Precedence:** (1) $\text{SF}_{\text{yield}} < 1.25 \to$ `'jumper-yield-fail'`; (2) $\text{SF}_{\text{fatigue}} < 1.10 \to$ `'jumper-fatigue-fail'`; (3) $\text{SF}_{\text{yield}} < 1.50$ or $\text{SF}_{\text{fatigue}} < 1.50 \to$ `'marginal-spring-warn'`; (4) else `'ok'`.

2. **24-Hour Driving Finger Circle-Circle Engagement & Quickset Danger-Zone Window (`Trap H17`):**
   - Internal ring: $R_{\text{tip}} = R_d - h_t/2$, $R_{\text{root}} = R_d + h_t/2$, $p_{\text{eng}} = (C_{24} + R_f) - R_{\text{tip}}$, $c_{\text{root}} = R_{\text{root}} - (C_{24} + R_f)$, $\cos\psi_{\text{eng}} = \frac{R_{\text{tip}}^2 - C_{24}^2 - R_f^2}{2 C_{24} R_f}$.
   - External star: $R_{\text{tip}} = R_d + h_t/2$, $R_{\text{root}} = R_d - h_t/2$, $p_{\text{eng}} = R_{\text{tip}} - (C_{24} - R_f)$, $c_{\text{root}} = (C_{24} - R_f) - R_{\text{root}}$, $\cos\psi_{\text{eng}} = \frac{C_{24}^2 + R_f^2 - R_{\text{tip}}^2}{2 C_{24} R_f}$.
   $$\Delta\psi_{\text{finger}} = \frac{w_f}{R_f}\frac{180^\circ}{\pi}, \quad \psi_{\text{eng}} = \begin{cases} 0 & (p_{\text{eng}} \le 0) \\ \arccos\!\big(\operatorname{clamp}(\cos\psi_{\text{eng}}, -1, 1)\big)\dfrac{180^\circ}{\pi} & (p_{\text{eng}} > 0) \end{cases}, \quad \Psi_{\text{engage}} = \begin{cases} 0 & (p_{\text{eng}} \le 0) \\ 2\psi_{\text{eng}} + \Delta\psi_{\text{finger}} & (p_{\text{eng}} > 0) \end{cases}$$
   - **Exact Midnight Danger-Zone Clock Window ($15^\circ/\text{h}$, *Hamilton Reconciliation #2*):**
     - `'semi-instantaneous-finger'`: $\Delta t_{\text{pre}} = \Delta t_{\text{post}} = \frac{\psi_{\text{eng}} + \Delta\psi_{\text{finger}}/2 + \psi_{\text{guard}}}{15.0}\ [\text{h}]$.
     - `'instantaneous-snail-cam'`: $\Delta t_{\text{pre}} = \frac{\theta_{\text{snail}} + \psi_{\text{guard}}}{15.0}\ [\text{h}]$, $\Delta t_{\text{post}} = \frac{\theta_{\text{post}} + \psi_{\text{guard}}}{15.0}\ [\text{h}]$.
     $$t_{\text{start}} = \big((24.0 - \Delta t_{\text{pre}}) \bmod 24 + 24\big) \bmod 24, \quad t_{\text{end}} = \Delta t_{\text{post}} \bmod 24, \quad \Delta t_{\text{total}} = \min(24.0,\; \Delta t_{\text{pre}} + \Delta t_{\text{post}})$$
     $$\text{inDangerZone} \iff (\Delta t_{\text{pre}} + \Delta t_{\text{post}} \ge 24)\ \lor\ (t_{\text{qs}} \ge t_{\text{start}})\ \lor\ (t_{\text{qs}} \le t_{\text{end}})$$
   - **Strict `QuicksetWindowStatus` Precedence:** (1) $p_{\text{eng}} \le 0 \to$ `'finger-no-engagement-fail'`; (2) $c_{\text{root}} < 0.05\text{ mm} \to$ `'finger-root-bottoming-fail'`; (3) `inDangerZone && !hasQuicksetSafetyClutch` $\to$ `'danger-zone-jam-fail'`; (4) `inDangerZone && hasQuicksetSafetyClutch` $\to$ `'danger-zone-clutch-slip-warn'` (`passed: true`!); (5) else `'safe-window-ok'`.

3. **End-of-Power-Reserve Midnight Date-Change Torque Budget (`Trap H18`):**
   $$\tau_{\text{center,eopr}} = \frac{\tau_{\text{barrel,eopr}}}{R_{b\to c}}\eta_{b\to c}, \quad \tau_{24,\text{avail}} = 24.0\,\tau_{\text{center,eopr}}\,\eta_{\text{cal}}, \quad \tau_{24,\text{budget}} = \beta_{\text{budget}}\,\tau_{24,\text{avail}}$$
   $$E_{\text{jump,req}} = k_{\text{snap}}\!\left(\frac{F_0 + F_{\text{peak}}}{2}\,h_t\,\frac{\tan(\gamma_{\text{fwd}} + \phi_j)}{\tan\gamma_{\text{fwd}}} + \tau_{\text{ring,drag}}\frac{\pi}{Z_d}\right) \;\; [\text{mJ}]$$
   $$\tau_{24,\text{req}} = \begin{cases} \dfrac{\tau_{\text{jump,peak}} + \tau_{\text{ring,drag}}}{\eta_{\text{finger}}}\dfrac{R_f}{R_d} & (\text{semi-instantaneous-finger}) \\ \dfrac{2\,E_{\text{jump,req}}}{\eta_{\text{snail}}\,\theta_{\text{snail,rad}}} & (\text{instantaneous-snail-cam}) \end{cases}, \qquad \text{SF}_{\text{cal,torque}} = \frac{\tau_{24,\text{budget}}}{\tau_{24,\text{req}}}$$
   - **Strict `CalendarTorqueBudgetStatus` Precedence:** (1) $\text{SF}_{\text{cal,torque}} < 1.0 \to$ `'midnight-torque-stall-fail'`; (2) $\text{SF}_{\text{cal,torque}} < 1.5 \to$ `'low-torque-margin-warn'`; (3) else `'ok'`.

4. **Reference Calendar Spring Alloy Catalog (`CALENDAR_SPRING_ALLOY_CATALOG`, `sourceTag: 'reference-default'`):**

| Spring Alloy ID | Label | $E$ (MPa) | $\sigma_y$ (MPa) | $\sigma_e$ (MPa) |
| :--- | :--- | ---: | ---: | ---: |
| `'spring-steel-c1095'` | Carbon Spring Steel C1095 (Tempered) | `205,000` | `1,650` | `750` |
| `'beryllium-copper-c17200'` | Beryllium Copper C17200 (Non-Magnetic) | `128,000` | `1,100` | `310` |
| `'phosphor-bronze-c51000'` | Phosphor Bronze C51000 | `110,000` | `550` | `180` |
| `'nickel-silver-cw409j'` | Nickel Silver CW409J (Maillechort) | `132,000` | `480` | `165` |

---

## 5. Golden Verification Strategy & Verified IEEE-754 `binary64` Fixture Matrix (`18` Worked Canonical Fixtures)

Every numeric value below was executed directly in **Node.js IEEE-754 `binary64`** inside `/var/tmp/sjcad-w33-plan` and independently cross-verified by `@hamilton` (`A29` §5.2) across **BOTH `Python 3.14.4` (CPython) AND `gjs 1.88.0` (SpiderMonkey JS)** (`379/379` full-precision fields `max |rel_delta| = 6.680316e-16`, `164/164` Table 5.1 printed values `0` mismatches!). Golden tests enforce:
- **`<= 1e-6`** analytical tolerance on all primary outputs (`mm`, `N`, `N·mm`, `MPa`, `mJ`, `°`, `h`, `rad/s`, `rad/s²`, safety factors);
- **`<= 1e-4 mm`** 1:1 `mm` `horology` outer envelope parity on emitted SVG (`exportToSvg`) and AC1015 DXF (`exportToDxf`, `auditDxf` `0` errors, `$INSUNITS=4`, `$MEASUREMENT=1`): `BaseH1` chronograph schematic **`14.8000 × 5.6000 mm`**, `BaseH2` internal 31-tooth calendar schematic **`26.0500 × 26.0500 mm`**;
- **`<= 1e-12 mm` (`0.000 µm`)** round-trip `mm -> in -> µm -> mm` (`1 in === 25.4 mm`) UI unit parity across all `3` linear `HorologyPanel` complications controls (`horo-comp-heart-rmin-mm`, `horo-comp-heart-rmax-mm`, `horo-comp-jumper-len-mm`);
- **`sourceTag` provenance flip:** `'reference-default'` when using catalogs, flipping strictly to `'owner-measured'` on any friction or spring-alloy override;
- **`K-08 3×` SHA-256 byte-identity** (LF-only, zero timestamps) across Markdown, JSON, SVG, and AC1015 DXF outputs in all `3` workbench modes.

### 5.1 Canonical `18`-Fixture IEEE-754 `binary64` Verification Table (`BaseH1`–`BaseH2`, `Trap H13`–`Trap H18`)

| Fixture / Trap ID | Exact Locked Inputs (Defaults Otherwise) | Verified IEEE-754 `binary64` Outputs (`>= 9` Sig Figs, Tol `<= 1e-6`) | Required Verdict & Engineering Proof |
| :--- | :--- | :--- | :--- |
| **`BaseH1`** (`HG-3` 8-Pillar Horizontal Clutch + Heart Cam) | All `EQ-HORO-014` defaults (`Nc=8`, `kr=2`, `Rc=2.4`, `wp=0.85`, `wBeak=0.62`, `Rr=2.8`, `gamma=45°`, `Fj=0.8`, `mu=0.12`, horizontal `m=0.08`, `Zcoup=80`, `Zch=100`, `da=0.01`, `rMin=1.1`, `rMax=2.6`, `Fh=1.5`, `muH=0.10`, `Irun=2.5`, `Ihand=0.45`, `dt=2ms`, `tauPipe=1.2`) | `Zr=16`, `c_slot=0.4149555922`, `tau_det=2.850909091`, `F_push=4.697860963`, `SF_det=3.563636364`; `a_set=7.21`, `j_t=0.01927940469`, `stutter=1.176157130°` (`0.1960261883 s`), `drain=0.09259259259`; `a=0.4774648293`, `aMax=23.46368500°`, `aMin=10.40587391°`, `tau_min=0.3203149696`, `Fh_min=0.3746312580`, `SF_rst=4.003937120`, `w_imp=856.3313728`, `tau_hand=0.1926745589`, `SF_hand=6.228118580` | `cw='ok'`, `cl='ok'`, `hc='ok'`, **`passed=true`**; 2D SVG/DXF **`14.8000 × 5.6000 mm`** |
| **`BaseH1-vert`** (Modern Vertical Friction Clutch Baseline) | `BaseH1` with `clutchKind='vertical-friction'` (`Ri=1.4`, `Ro=2.6`, `Fclamp=0.6`, `n=1`, `muS=0.14`, `muD=0.10`, `zLift=0.08`, `dRunout=0.03`, `tauStart=0.025`) | `Reff_uw=2.0`, `Reff_up=2.06`, `tau_slip_s=0.168`, `tau_slip_d=0.12`, **`SF_slip=4.2`**, `c_disc=0.05`, **`stutter=0°` (`0 s`)**, `drain=0.08333333333` | `cl='ok'`, **`passed=true`** (proves exact zero-stutter comparison!) |
| **`Trap H13a`** (Column-Wheel Slot Beak Jam) | `BaseH1` CW with **`pillarWidthMm=1.25`, `operatingLeverBeakWidthMm=0.65`** | `p_c=1.884955592`, `w_slot=0.6349555922`, **`c_slot=-0.01504440785 < 0.05`**, `c_rad=0.2` | **`cw='column-slot-jam-fail'`**, **`passed=false`** |
| **`Trap H13b`** (Steep Dry Ratchet Self-Lock) | `BaseH1` CW with **`ratchetFlankAngleDeg=78.0`, `frictionPairId='steel-steel-dry'`** (`mu=0.25`) | `phi=14.03624347°`, **`gamma_eff=92.03624347° >= 85°`**, `ratchetSelfLocked=true`, `detentTorqueNmm=null`, `pusherActuationForceN=null` | **`cw='ratchet-self-lock-fail'`**, **`passed=false`** (zero `Infinity`!) |
| **`Trap H14a`** (Coarse-Tooth Shallow Horizontal Stutter) | Horizontal clutch **`m=0.15`, `Zcoup=48`, `Zch=48`, `da=0.060`, `kClash=1.0`** | `a0=7.2`, `a_set=7.26`, `j_t=0.05567642811`, `backlash=0.8861178748°`, **`stutter=4.636117875°` (`0.7726863125 s`) `> 2.5°`** | **`cl='horizontal-stutter-fail'`**, **`passed=false`** |
| **`Trap H14b-slip`** (Under-Clamped Vertical Clutch Slip) | Vertical clutch **`axialClampForceN=0.20`**, `zLift=0.080`, `dRunout=0.030` | `Reff_uw=2.0`, `tau_slip_s=0.056`, `tau_slip_d=0.04`, **`SF_slip=1.4 < 2.0`**, `c_disc=0.05` | **`cl='vertical-slip-fail'`**, **`passed=false`** |
| **`Trap H14b-lift`** (Disengaged Vertical Lift-Off Drag) | Vertical clutch `axialClampForceN=0.60`, **`clampLiftTravelMm=0.040`, `discAxialRunoutMm=0.030`** | `SF_slip=4.2`, **`c_disc=0.010 < 0.020`** | **`cl='vertical-lift-drag-fail'`**, **`passed=false`** |
| **`Trap H15a`** (Dry Heart-Cam Near-180° Self-Lock Zone) | `BaseH1` Heart Cam with **`frictionPairId='steel-steel-dry'`** (`muH=0.22`) | `phi=12.40741853°`, `aMax=23.46368500°`, **`aMin=10.40587391° <= phi`**, `selfLockAtNose=true`, **`thetaLock=128.4353614°`**, `tau_min=0`, `Fh_min=null`, `SF_rst=0`, `SF_hand=null` | **`hc='heart-cam-self-lock-fail'`**, **`passed=false`** (partial lock zone `[128.44°, 180°]`!) |
| **`Trap H15b`** (Heavy Hand + Strong Hammer Pipe Slip) | `BaseH1` Heart Cam with **`Fh=4.0`, `Ihand=1.80`, `dt=0.0010`, `tauPipe=0.50`** | `tau_min=0.8541732523`, `SF_rst=10.67716565`, `E_imp=3.303205806`, `w_imp=1239.505867`, `a_stop=1239505.867`, **`tau_hand=2.231110560`**, **`SF_hand=0.2241036410 < 1.5`** | **`hc='hand-pipe-slip-fail'`**, **`passed=false`** |
| **`BaseH2`** (`31T` Internal Date Ring, C1095 Jumper, 06:00 Safe) | All `EQ-HORO-015` defaults (`Zd=31`, `Rd=11.5`, `ht=0.65`, `gFwd=gRev=45°`, `C1095`, `Ls=9.0`, `bs=0.35`, `h0=0.16`, `lam=1.0`, `d0=0.12`, `C24=7.8`, `Rf=3.9`, `wf=0.45`, `t_qs=6.0`, `tauB=4.0`, `Rb2c=80/12`) | `p_d=2.330859066`, `w_val=1.030859066`, `k_s=0.1007846365`, `F_peak=0.07760417010`, `tau_jump=1.135842853`, `sig_max=467.7037037`, **`SF_y=3.527874564`, `SF_f=2.341778806`**; `pen=0.525`, `c_root=0.125`, `halfEng=36.62019749°`, **`DZ=[20.83828512, 3.161714882]` (`6.323429764 h`)**; `tau24_bud=3.616704`, `tau24_req=0.4930728519`, **`SF_trq=7.335029673`** | `j='ok'`, `q='safe-window-ok'`, `t='ok'`, **`passed=true`**; 2D SVG/DXF **`26.0500 × 26.0500 mm`** |
| **`BaseH2-snail`** (Instantaneous 90° Snail-Cam Date) | `BaseH2` with **`calendarDriveKind='instantaneous-snail-cam'`, `snailCamWindArcDeg=90.0`, `quicksetTestHour=12.0`** | **`DZ=[17.5, 1.5]` (`8.0 h`)**, `inDZ=false`, `E_jump=0.07085498916 mJ`, **`tau24_req=0.1202871655`**, **`SF_trq=30.06724769`**, `frac=0.01164057328` | `q='safe-window-ok'`, `t='ok'`, **`passed=true`** (4.1× lower peak torque than direct finger!) |
| **`Trap H16a`** (Short Thick Nickel-Silver Jumper Yield Fail) | `BaseH2` Jumper with **`springAlloyId='nickel-silver-cw409j'`, `Ls=5.50`, `h0=0.24`** | `k_s=0.9596826446`, `F_peak=0.7389556364`, **`sig_max=1209.6 MPa > 480`**, **`SF_y=0.3968253968 < 1.25`**, `SF_f=0.2197522792` | **`j='jumper-yield-fail'`**, **`passed=false`** |
| **`Trap H16b`** (2:1 Tapered CuBe Fatigue Fail — Static Yield OK!) | `BaseH2` Jumper with **`springAlloyId='beryllium-copper-c17200'`, `Ls=6.20`, `h0=0.22`, `beamTaperRatio=0.50`** | **`C_taper=1.635532333`**, `k_s=0.3059509897`, `F_peak=0.2355822620`, `sig_max=517.3353098`, **`SF_y=2.126280536 >= 1.25`**, **`SF_f=1.024408445 < 1.10`** | **`j='jumper-fatigue-fail'`**, **`passed=false`** (proves independent yield vs fatigue branches!) |
| **`Trap H17a`** (22:30 Quickset Danger-Zone Rigid Finger Jam) | `BaseH2` Quickset with **`quicksetTestHour=22.5`, `hasQuicksetSafetyClutch=false`** | `DZ=[20.83828512, 3.161714882]`, **`inDangerZone=true`** | **`q='danger-zone-jam-fail'`**, **`passed=false`** |
| **`Trap H17b`** (22:30 Quickset Spring Safety-Clutch Rescue) | `BaseH2` Quickset with **`quicksetTestHour=22.5`, `hasQuicksetSafetyClutch=true`** | `DZ=[20.83828512, 3.161714882]`, `inDangerZone=true` | **`q='danger-zone-clutch-slip-warn'`**, **`passed=true`** (non-blocking spring-finger deflection!) |
| **`Trap H17c`** (Oversized Finger Radius Root Bottoming) | `BaseH2` Quickset with **`drivingFingerRadiusMm=4.02`**, `quicksetTestHour=6.0` | `pen=0.645`, **`c_root=0.005 < 0.05`**, `DZ=[20.60442190, 3.395578098]` | **`q='finger-root-bottoming-fail'`**, **`passed=false`** |
| **`Trap H18a`** (Semi-Instantaneous EoPR Midnight Torque Stall) | `BaseH2` with **`tauB=1.20`, `Ls=6.50`, `h0=0.22`, `tauRingDrag=0.60`** | `tau_jump=7.838154192`, `tau24_bud=1.0850112`, **`tau24_req=3.366629294`**, **`SF_trq=0.3222841321 < 1.0`**, `frac=1.085998239` | **`t='midnight-torque-stall-fail'`**, **`passed=false`** |
| **`Trap H18b`** (Steep 30° Snail-Cam EoPR Midnight Stall) | Instantaneous snail **`tauB=1.00`, `snailCamWindArcDeg=30.0`, `Ls=6.50`, `h0=0.22`, `tauRingDrag=0.80`, `t_qs=12.0`** | `DZ=[21.5, 1.5]` (`4.0 h`), `E_jump=0.5056618903 mJ`, `tau24_bud=0.904176`, **`tau24_req=2.575314860`**, **`SF_trq=0.3510933805 < 1.0`** | **`t='midnight-torque-stall-fail'`**, **`passed=false`** |

### 5.2 Automated Verification Gates (Layers 1, 2 & 3)

- **Layer 1 (`npm run verify`):** `7/7` package typecheck, `0`-warning `Q-04` ESLint (`648 -> 656` linted files across **`11` disjoint groups** after proactive Track A `domain-horology` + `domain-assembly` split & `L146` `10 -> 12` concurrency raise, `< 10.60 s` watch / `< 10.80 s` target), Vitest unit suites (`1,454 -> ~1,490+` tests, `>= 92%` V8 line cov on both new modules), `Q-01` local StrykerJS (`>= 80%` kill rate on `horology-complications-chronograph` & `horology-complications-calendar`), `32/32` `manual:audit` (`91` `EQ-*`, `"1.22.0"`), `P-18` Brotli check (`<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap), and **`64/64` Playwright E2E** across **`42` `.spec.ts` files** (`w33-horology-complications-bench.spec.ts` + `hover-help.spec.ts` auditing all `797` entries).
- **Layer 2 (`npm run test:handson`):** New Script `36` (`36-w33-horology-complications-bench.handson.ts`, **`151 -> 155` steps**, **`4/4 PROVED_FAIL`**, `0` hooks) exercising nominal `BaseH1`/`BaseH2` Full Complications Workbench PASS (`36-01`), `Trap H15a` Heart-Cam Near-180° Dry Self-Lock FAIL (`36-02`), `Trap H17a` `22:30` Quickset Danger-Zone Jam FAIL (`36-03`), and clean switch back to `'watch-wheel'` (`36-04`) verifying **`0.0000%` pixel drift across ALL `35/35` historical golden directories (`01`–`35`)**!
- **Layer 3 (CI):** Live 2-vCPU **`123/123`** `Q-01` mutation workflow (`0` timeouts, `0` `RuntimeError`s, `<= 33.0 min` watch / `<= 38.0 min` cap, locked 6-package floors **`60/50/48/65/67/49`**) and 3-OS `E-02` parity (`linux`/`darwin`/`win32`).

---

## 6. Systems Accounting, Risks & Proposed `ADR 045` Outline

### 6.1 Systems & Fleet Accounting (Aligned 100% to Verified `v1.21.0` `c7ab00c` & Finalized `@hamilton` `A29`)

| Metric / Gate | Verified `v1.21.0` Live Baseline (`c7ab00c` / `d3f2c2a` / `92951e2`) | Wave 33 (`v1.22.0`) Option D Scope & Locked `A29` Budgets |
| :--- | :--- | :--- |
| **`P-18` App JS (Br11) & `P-01`** | **`486,207 B`** (`13,793 B` reserve vs `500,000 B`; `> 485,000 B` trigger); `shop-catalogs-main-v1.json = 620,716 B <= 650 KB`, **`worker = 1,083,176 B <= 1,150 KB`** (`16,824 B` below `1,100 KB` trigger); `P-01 = 353.100 ms <= 360 ms` Stretch | **`MANDATORY STAGE 0A REQUIRED`** (`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap): exact **`W33-R1a` (`98 -> 99`)** harvesting `ZIPPER_GAUGE_REFERENCE_CATALOG` (`knowledge-pack-vite-plugin.ts:1423-1424`, `w12:1278`) + **IMPLEMENT Option 2 Role-Pruned `copyTable`** (`""` slot-blanking + Pass-1 `r` tracking at `L1562, 4181, 6073-6120`: `main 620,716 -> 466,289 B`, `worker 1,083,176 -> 1,006,095 B`, canonical cap `1,450,000 -> 1,550,000 B` at `w12:1874, 2065`, holding `main <= 650,000 B` & `worker <= 1,150,000 B`) + cold worker/UI compaction (`4` `<select>` lists + `5` presets offloaded to `shop-catalogs-v1.json`, `+0 B` prod JS; `P-01 <= 360 ms` Stretch / `<= 380 ms` Target). |
| **`P-18` Kernel WASM & `P-11`** | **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch); `P-11 = 0.360 ms` Wayland `auto` / `0.970 ms` XWayland bench (`21` `HOT_RAYCAST_METHODS`, `0` `_B[`) | **`NO STAGE 0B REQUIRED` (`+0 B` FROZEN WASM)**; `0` edits to `viewport/**`, `main.ts`, `cad-client.ts`, `styles.css` -> **`+0.000 ms`** `P-11` impact! |
| **`Q-01` Mutation Shards & Floors** | Live `49706073630` (`121` shards, `116` Ph. 2A, `133` pure, `20` splits, global max **`29.83 min <= 33.0 min`**): `60/50/47/65/67/49`; **`@sjcad/leather = 51.22%`** (`kOnly 49.6931%`, `M/TO = 2.11× @ 48% / 1.45× @ 49%`); **`@sjcad/horology = 67.60%`** (`6` shards, `5th` zero-drift run, `TO = 4`) | **Track A:** Locked upward `@sjcad/leather` floor ratchet at `packages/leather/stryker.config.json:61` (**`47% -> 48%`**, `+1 pp`, `60/50/48/65/67/49`, `M/TO = 2.11× >= 2.00×`, `49%` declined at `1.45×`), CLI negative control `47/53 < 48.00%` at `w11:542, 1495, 1585-1586, 1602`, `0` shard splits needed (`29.83 min <= 33.0 min`). **Track C:** `+2` `@sjcad/horology` shards (`horology-complications-chronograph`, `horology-complications-calendar`, HOLD `horology/stryker.config.json:31` `"break": 65`!) -> **`121 -> 123` shards** (`horology 6 -> 8`), `116 -> 118` Ph. 2A, `133 -> 135` pure, `20` splits preserved; lifts `@sjcad/horology` above `~70.8%`, unlocking a clean Wave 34 `65% -> 69%/70%` ratchet! |
| **`Q-04` ESLint (`10 -> 11` Split)** | **`648`** linted files across **`10`** groups (`domain-horology-asm = 83` files: `51` horo + `32` asm, `9.732 s` cold / `9.376 s` warm), `10.11 s` bench (`< 10.60 s` watch) | **Locked Proactive Track A Split:** Split `domain-horology-asm` (`83 -> 88`) into **`domain-horology` (`56`) + `domain-assembly` (`32`)** (`10 -> 11` groups at `scripts/run-lint.mjs:13, 45-48`) AND raise **`scripts/run-lint.mjs:146` `Math.min(10, ...) -> Math.min(12, ...)`** (`w11:354, 360, 364`), keeping all `656` files `< 10.60 s` watch / `< 10.80 s` target (`0` warnings)! |

### 6.2 Technical Risks & Mitigations

| Risk | Severity | Mitigation Locked in `R36` & `A29` |
| :--- | :---: | :--- |
| **Explicit `vitest.stryker.config.ts:12-22` Omission in `@sjcad/horology`** | High *(Eliminated)* | Caught empirically: unlike `@sjcad/leather`, `@sjcad/horology` uses an explicit `9`-file array. Track B MUST append both new complication test files (`9 -> 11`) so StrykerJS discovers and kills mutants cleanly! |
| **Worker Role Pack `shop-catalogs-worker-v1.json` Crossing `1,100 KB` Watch** | High *(Eliminated)* | Resolved in Mandatory Stage 0A via **Option 2 Role-Pruned `copyTable`** (`""` slot-blanking + Pass-1 `r` tracking: `main 620,716 -> 466,289 B`, `worker 1,083,176 -> 1,006,095 B`, canonical cap `1,450 -> 1,550 KB`, holding `main <= 650 KB` & `worker <= 1,150 KB`) plus main-only `uiSelectOptions` offload! |
| **Catastrophic Cancellation in `C_taper(λ)` Near `λ -> 1`** | High *(Eliminated)* | Caught empirically by `@hamilton` (`7.971e-5` error at $\lambda = 0.999998$); locked 5-term Taylor series $1 + \frac{3}{4}\alpha + \frac{3}{5}\alpha^2 + \frac{3}{6}\alpha^3 + \frac{3}{7}\alpha^4$ for $|\alpha| < 10^{-3}$ achieving `<= 4.3e-13` across all $\lambda \in [0.40, 1.00]$ (*Reconciliation #2*). |
| **Silent Cross-Wave Test Breakage (`w25`/`w28` `isChrono`/`isCaseRotor` & `w32` `787` Count)** | Medium | Preserve `horology-panel.ts:541` (`isChrono`) and `L542` (`isCaseRotor`) verbatim; relax `w32-leather-closures-handle-anchor.test.ts:176` (`toHaveLength(787)` -> `toBeGreaterThanOrEqual(787)`) and lock exact `797 / 33` in `w33-horology-complications-bench.test.ts`. |
| **`Infinity` / `NaN` Serialization on Self-Locking Ratchets, Heart Cams & Reverse Flanks** | Medium | Enforce strict radian guards: self-locking ratchet ($\gamma_r + \phi_{\text{cw}} \ge 85^\circ$), heart-cam nose ($\alpha_{\min} \le \phi_h$) / full-lock ($\alpha_{\max} \le \phi_h$) / zero-impulse (`handInertialTorqueNmm <= 0`) emit explicit `null` or `0` with zero `Infinity`/`NaN`, and both forward & reverse date-tooth flanks throw `INVALID_DATE_RING_PARAMS` at `>= 88.0°` (*Reconciliations #1 & #2*). |
| **Proprietary Movement IP / Trademark Contamination** | Low | Generic horology archetypes (`hg3-column-wheel-horiz`, `modern-vertical-clutch`, `snail-instantaneous-date`) tagged `sourceTag: 'reference-default'` with full `'owner-measured'` overrides; `0` ETA/Valjoux/Lemania/NIHS tables committed. |

### 6.3 Proposed `ADR 045` Outline for `@adams` (Wave 33 `v1.22.0`)

1. **Mandatory Sequential Stage 0A (`chore/wave-33-seam-prep`, locked by `@hamilton` `A29`):** Reclaim `P-18` to **`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap** via exact **`W33-R1a` (`98 -> 99`)** harvesting `ZIPPER_GAUGE_REFERENCE_CATALOG` (`knowledge-pack-vite-plugin.ts:1423-1424`, `w12:1278`), **Option 2 Role-Pruned `copyTable`** (`""` slot-blanking + Pass-1 `r` tracking at `L1562, 4181, 6073-6120`: `main 620,716 -> 466,289 B`, `worker 1,083,176 -> 1,006,095 B`, canonical cap `1,450 -> 1,550 KB` at `w12:1874, 2065`, holding `main <= 650 KB` & `worker <= 1,150 KB`), cold worker/UI compaction, **`NO STAGE 0B` (`+0 B` frozen WASM `4,633,543 B`)**, and held `P-11` Dual-Backend Policy (`21` `HOT_RAYCAST_METHODS`).
2. **Phase 33A Parallel (`Writable(Track A) ∩ Writable(Track B) = ∅`):**
   - **Track A (`feat/wave-33-track-a`):** Locked upward `Q-01` floor ratchet on **`@sjcad/leather`** at `packages/leather/stryker.config.json:61` (**`47 -> 48`**, `+1 pp`, locking **`60/50/48/65/67/49`**) + CLI exit-1 negative control `47/53 < 48.00%` in `w11-group-q-tools.test.ts:542, 1495, 1585-1586, 1602`, `0` urgent shard splits, AND **proactive `Q-04` `10 -> 11` split (`domain-horology` + `domain-assembly` at `scripts/run-lint.mjs:13, 45-48`) + `scripts/run-lint.mjs:137, 146` `10 -> 12` concurrency raise** (`w11-group-q-tools.test.ts:354, 360, 364`).
   - **Track B (`feat/wave-33-track-b`):** Unbarreled pure-TS `packages/horology/src/complications/{chronograph-mechanics.ts, calendar-jumper-quickset.ts, index.ts}` + `packages/horology/tests/complications/*.test.ts` + explicit `packages/horology/vitest.stryker.config.ts:12-22` append (`9 -> 11`) (`EQ-HORO-014` & `EQ-HORO-015` with Hamilton Reconciliations `#1`–`#3`, `18` IEEE-754 fixtures + 1:1 SVG/AC1015 DXF schematics + `K-08 3×`, `0` edits to `packages/horology/src/index.ts` or `stryker.config.json`, strictly `+0 B` App JS, `>= 92%` V8 lines, **`>= 80%` local Stryker**).
3. **Phase 33B Sole Integrator (`feat/wave-33-track-c`, `33B-a`/`33B-b` 70% valve):** Root barrel wire (`packages/horology/src/index.ts:93`, `0` `TS2308`), `121 -> 123` `Q-01` shards (`horology-complications-chronograph`, `horology-complications-calendar`, HOLD `horology` `"break": 65`!), `52 -> 52` Worker RPCs (`protocol.ts` + `cad.worker.ts`), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, contextual `[hidden]` `horo-complications-controls` in `HorologyPanel` (`0.0000%` drift on `01`–`35`, `0.000 µm` parity across `3` linear inputs), `uiSelectOptions` + `workerPresets.horologyComplicationsPresets` in `shop-catalogs-v1.json`, `OR-14` (`787 -> 797` / `33`, relaxing `w32:176`), `OR-18` (`89 -> 91`, `"1.22.0"`, `32/32`), Playwright E2E (`63 -> 64` tests across `41 -> 42` `.spec.ts` files, `hover-help.spec.ts:222-228`), and Layer 2 Script `36` (`151 -> 155`, `4/4 PROVED_FAIL`).
4. **Stage Close (`chore/wave-33-close` -> tag `v1.22.0`) & Queued Wave 34 (`v1.23.0`):** Uniform `1.21.0 -> 1.22.0` bump, live 2-vCPU CI `123/123` `Q-01` (`60/50/48/65/67/49`) + live 3-OS `E-02`, uncontended desktop `bench --check-regression` vs `v1.21.0` (`92951e2`), mandatory Dual `@jay` + `@hamilton` (`H29`) Sign-Off, and forward queue of **`W34-R1a`** harvesting `CHRONOGRAPH_FRICTION_CATALOG` & `CALENDAR_SPRING_ALLOY_CATALOG` plus `@sjcad/horology` `65% -> 69%/70%` upward `Q-01` ratchet!
