# R39 — Wave 36 (`v1.25.0`) Research Specification: Option A (`@sjcad/leather`, Owner Rank #1) — Watch-Strap Padded Bombé Taper, Crown Drape & Curved-Wrist Neutral-Axis Lining Differential (`EQ-LEATH-020`) and Spring-Bar Tube Turn-Back Skive Clearance, `LG-5 <-> HG-1` Lug Fit, Keeper Loop & Tang-Buckle Tongue-Slot / Punch-Hole Ligament Fatigue Bench (`EQ-LEATH-021`, `Trap L23`–`Trap L28`), Mandatory Stage 0A (`W36-R1a` `107 -> 112` Before `L1481`, Harmonized `worker 1,150 -> 1,200 KB` + Stage 0A `<= 1,140 KB` Checkpoint) & `NO STAGE 0B`, Track A `@sjcad/assembly` `Q-01` Ratchet (`67% -> 69%` Locked) & `Q-04` `12`-Group Hold, `127 -> 129` `Q-01` Shards (`leather` `25 -> 27` Shards / `39 -> 41` Mutated Files, `139 -> 141` Pure Modules), `52 -> 52` Unchanged Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`), Zero-Drift Contextual `StudioDrawer` UI (`38/38` Historical Goldens Untouched), `OR-14` (`818 -> 828` / `33`), and `OR-18` Manual Sync (`95 -> 97` `EQ-*`, `"1.25.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-19`
- **Target Release:** **Wave 36 (`v1.25.0`, proposed `ADR 048`)** — branched cleanly off `origin/main` `ccb746f` (annotated tag **`v1.24.0`**, integrated Wave 35 code `b5760ee` + Wave 35 Stage Close `d12af85` -> `ccb746f`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `leather` precision profile `5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #1: Leathercraft — directly elevating **`LG-5`** Watch Strap `20/18`, `22/20`, `18/16`, `24/22` mm coupled with **`HG-1`** Watch-Case lug opening & midcase wall clearance; `OR-01`, `OR-02`, `OR-04`, `OR-06`, `OR-11`, `OR-12`, `OR-13`, `OR-14`, `OR-17`, `OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG `@sjcad/leather -> {@sjcad/interchange, @sjcad/kernel}`)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 038`](../decisions/038-wave-26-v1-15-architecture.md) *(Wave 26 `@sjcad/leather` Production Studio `[hidden]` `StudioDrawer` mount precedent)*, [`ADR 041`](../decisions/041-wave-29-v1-18-architecture.md) *(Wave 29 `@sjcad/leather` Forming & Seam Balance `[hidden]` `StudioDrawer` mount precedent)*, [`ADR 044`](../decisions/044-wave-32-v1-21-architecture.md) *(Wave 32 `@sjcad/leather` Closures/Handle/Anchor `[hidden]` `StudioDrawer` mount precedent)*, [`ADR 047`](../decisions/047-wave-35-v1-24-architecture.md) *(Wave 35 `v1.24.0` baseline)*, [`R38`](R38-wave-35-assembly-bearing-l10h-preload-thermal.md) *(precedent Wave 35 format & verification rigor)*, and [`A32`](../analysis/A32-wave-36-p18-headroom-and-v1-25-metrology.md) *(finalized `@hamilton` Wave 36 metrology/headroom audit & Binding Brief `H32` — ALL `5` Binding Hamilton Reconciliations `#1`–`#5` synced verbatim below!)*
- **Coordination Dependency:** Synchronized 100% with Alexander Hamilton's (`@hamilton`) finalized Wave 36 `P-18` / `P-01` / `P-11` / `Q-01` / `Q-04` headroom & metrology audit (**`A32`** / Binding Brief **`H32`**) and ready for John Adams' (`@adams`) architecture lock (**`ADR 048`** & `WAVE-36-MANIFEST.md`). Live `v1.24.0` (`ccb746f`) App JS sits at **`488,477 B`** (`11,523 B` reserve vs `500,000 B`, `> 485,000 B` trigger) and emitted `dist/knowledge/shop-catalogs-worker-v1.json` sits at **`1,118,489 B`** (`> 1,115,000 B` Wave 36 Watch trigger), locking **`MANDATORY STAGE 0A REQUIRED`** (`488,477 -> <= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap; **`W36-R1a` `107 -> 112`** harvesting Wave 35's `5` exported zero-init-deref `packages/assembly/src/bearings/` static catalogs right before **`knowledge-pack-vite-plugin.ts:1481`** [`8,884 B` raw / `+7,389 B` worker JSON, `0` domain `.ts` edits]; **HARMONIZE shipped `worker` cap `1,150,000 -> 1,200,000 B` [`w12:2631, 2648` ONLY]** + **HOLD `canonical <= 1,650,000 B` [`w12:1926, 2117`] & `main <= 650,000 B` [`w12:2630, 2647`]** + enforce **Stage 0A `worker <= 1,140,000 B` checkpoint**; Track C `<= 488,500 B` Stretch / `<= 490,000 B` Target / `<= 495,000 B` Hard Cap), **`NO STAGE 0B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` at `4,633,543 B`), Track A **`@sjcad/assembly` `Q-01` floor ratchet `67% -> 69%` LOCKED (`+2 pp`, `60/50/48/70/69/51`, `M/TO = 3.06×`, `kOnly +3.3515 pp`, `607` runway, 6-wave unbroken Monotonic Net-Headroom Law; `70%` conservatively declined; `71%` mathematically vetoed; `@sjcad/leather` double-locked at `48%`; `0` urgent shard splits)**, and Track A **`Q-04` `12`-group hold** (`9.91 s` cold / `9.87 s` warm across `672` files, `0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`). All TypeScript contracts, `4` zero-init-deref `Object.freeze` static catalogs (ready for Wave 37 `W37-R1a`!), unbarreled Track B subfolder boundaries, and `shop-catalogs-v1.json` static `<select>` offloads below are **100% Stage-0A-agnostic**.
- **License & IP Hygiene:** **100% clean classical leathercraft & solid-mechanics geometry.** Uses closed-form trapezoidal/Ramanujan-II elliptical arc-length geometry, transformed-section dissimilar-modulus Euler–Bernoulli neutral-axis bending ($y_{\text{NA}} = \sum E_i t_i y_i / \sum E_i t_i$), cylindrical wrap neutral-axis turn-back kinematics, projected pin/tang bearing stress, and double-plane inter-hole shear-out mechanics. **Zero** copyrighted vendor templates, zero licensed NIHS/ISO lookup tables, zero GPLv3 specimens, and zero external npm dependencies. Every nominal starter preset carries `sourceTag: 'reference-default'` and flips strictly to `'owner-measured'` upon supplying any shop-measured leather modulus, outer-grain crack strain, tensile/bearing/shear strength override, or caliper hardware override (exact trigger sets locked per Hamilton Reconciliation #5).
- **Status:** **COMPLETE & 100% RECONCILED WITH `@hamilton` `A32` (ALL `5` BINDING RECONCILIATIONS `#1`–`#5` APPLIED; `24/24` DUAL-RUNTIME `Python 3` ≡ `Node.js` `612/612` FULL-PRECISION FIELDS & `300/300` PRINTED FIELDS `0` MISMATCHES, `max |rel_delta| = 2.712971e-16`, `0` `TS2308` COLLISIONS ACROSS `55` NEW VS `655` EXISTING EXPORTS, `0` `OR-14` COLLISIONS `818 -> 828`) — READY FOR `@adams` (`ADR 048` + `WAVE-36-MANIFEST.md`)**

---

## 1. Executive Recommendation, Verified `v1.24.0` (`ccb746f`) Ground-Truth Audit & Critical Live Catches

### 1.1 Verified `v1.24.0` (`ccb746f`) Ground-Truth Baseline (Audited Directly Inside `/var/tmp/sjcad-w36-plan`)

Every baseline count, SHA, file path, line anchor, export symbol count, and benchmark figure below was audited directly against live `/var/tmp/sjcad-w36-plan` files (`HEAD = origin/main = ccb746f`, branch `docs/plan-wave-36`, annotated tag `v1.24.0`):

| Dimension | Verified `v1.24.0` (`ccb746f` / `b5760ee` / `d12af85`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s; `X-03 = 5/5`, `F-02 = 98.09%`, `X-05 = 98.20%`, `P-13 = 0`); `25/25` desktop regression PASS vs `v1.23.0` (`2892d0e`) | `docs/handoffs/CURRENT-STATE.md:17` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`488,477 B <= 488,500 B` Stretch / `<= 490,000 B` Target** (`11,523 B` reserve vs `500,000 B`, `3` `.js` assets: `cad.worker-BQ-ED4EA.js 340,489 B`, `index-DD_m9DVo.js 125,115 B`, `occt-wasm-BEzDH1gU.js 22,873 B`); canonical **`shop-catalogs-v1.json = 1,568,833 B <= 1,650,000 B`** (`131` top-level keys, `107` `W15_STATIC_TABLE_SPECS` ending at `knowledge-pack-vite-plugin.ts:1466-1481`; Option 2 Role-Pruned `main = 510,663 B <= 650 KB` & **`worker = 1,118,489 B` [WAVE 36 WATCH TRIGGERED `> 1,115,000 B` -> `A32` Rec. #2 harmonizes shipped `worker` cap `1,150 -> 1,200 KB` at `w12:2631, 2648` + enforces Stage 0A `<= 1,140 KB` checkpoint!]**); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3` -> **`NO STAGE 0B`**); `dist/sw.js = 2,767 B`; **`P-01 = 360.885 ms <= 380 ms` Target** (`350.835 ms` paired `auto <= 360 ms` Stretch) | `docs/handoffs/CURRENT-STATE.md:12,17`, `A32` §1.1–§1.5, live `stat` on `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts:814,1466-1481` |
| **Unit Tests, Coverage (`Q-02`), E2E & Layer 2 (`Q-05`)** | **`1,519 / 1,519`** Vitest (`247` files: `kernel 64/415`, `interchange 37/162`, **`leather 32/191`**, `horology 24/112`, `assembly 15/83`, `cam 22/142`, `app 53/414`); Combined Headless **`91.35%`** lines / `83.24%` branches / `96.33%` funcs; Tier-A **`94.88%`** / **`86.24%`** branches; **`66 / 66`** Playwright E2E across **`44` `.spec.ts` files**; **`163 / 163`** Layer 2 hands-on steps across **`38 / 38`** scripts (`01`–`38`, `maxDiff = 0.1751% <= 0.50%`, `37/37` historical goldens untouched) | `docs/handoffs/CURRENT-STATE.md:9-11,14`, live dir listings of `packages/app/e2e/` & `packages/app/handson/scripts/` |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`672`** files / **`12`** groups in **`9.91 s` cold / `9.87 s` warm** (`bench: 10.13 s` -> **`A32` Rec. #3 locks `12`-group HOLD in Wave 36**, `0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`!) | `docs/handoffs/CURRENT-STATE.md:13`, `A32` §4.1 |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`50500324217`](https://github.com/dwaynechristopher73/sjcad/actions/runs/50500324217) @ `b5760ee`: **`127 / 127`** PASS attempt 1, **`139`** pure modules (`122` Ph. 2A + `17` Ph. 1), **`20`** split files, **`115,291`** mutants, **`0`** `RuntimeError`s, **global max shard `cam-backplot-b = 27.38 min <= 33.0 min` watch (`0` urgent splits!)**, combined **`57.28%`**, floors **`60 / 50 / 48 / 70 / 67 / 51`**: **`@sjcad/leather 51.22%` (`25` shards / `39` mutated files, DOUBLE-LOCKED HOLD `break: 48` during Wave 36 expansion `25 -> 27` shards / `39 -> 41` files)**, **`@sjcad/assembly 73.98%` (`+2.50 pp`, `K=6,092`, `TO=137`, `scored=8,420`, `kOnly 72.3515%`, `M/TO = 3.06×` @ `69%` -> `A32` Rec. #3 LOCKS Track A `67% -> 69%` -> `60/50/48/70/69/51`; `70%` conservatively declined; `71%` mathematically vetoed!)** | `docs/handoffs/CURRENT-STATE.md:15`, `A32` §3.2–§3.4, `packages/leather/stryker.config.json:18-62`, `packages/assembly/stryker.config.json:34`, `scripts/run-mutation-summary.mjs:94-119`, `.github/workflows/mutation.yml:1,12,436-445,796`, `packages/kernel/tests/w11-group-q-tools.test.ts:536-545,633,725-726,774,785,792,987,1501,1618-1619,1635,1840-1905` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:2106-2398`), incl. `BUILD_LEATHER_PATTERN` (`LeatherStudioTemplateKind` at `L210-218`); **`818`** `OR-14` entries / **`33`** prefixes in `hover-help-v1.json` (`10` `leather-closure-*`, **`0` `leather-ws-*`**, category `'Surfacing & Leather'`); **`95`** `EQ-*` formulas in `docs/manual/formula-registry.json` (`19` leather: **`EQ-LEATH-001`..`EQ-LEATH-019`** in `docs/manual/03-leathercraft-and-surface-unrolling.md` [`286 L`], `"platformVersion": "1.24.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`), **`34 / 34`** `manual:audit` (`dist/manual.html = 630,820 B`) | `packages/app/src/worker/protocol.ts:210-218,500,526,2106-2398`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `docs/manual/03-leathercraft-and-surface-unrolling.md:286`, `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md:97,105-108`, `packages/app/tests/manual-science-audit.test.ts:550,554`, `packages/app/tests/w35-assembly-bearing-l10h-preload.test.ts:213` |
| **Empirical `@sjcad/leather` Export & Zero-Duplication Audit** | Direct walk of all **`58` source files (`655` unique exports)** confirmed: (1) `patterns/watch-strap-template.ts` is strictly a flat/basic `OR-12` contour generator with fixed `Math.PI*(d/2 + 0.6) + 9.0` fold allowance (`0` bombé drape compensation, `0` curved-wrist neutral-axis lining offset, `0` `HG-1` watch-case lug/midcase clearance, `0` quick-release/brass-sleeve turn-back mechanics, `0` keeper-loop friction clearance, `0` tang-buckle slot & punch-hole ligament tear-out mechanics); (2) **`0` `TS2308` collisions** verified programmatically across all **`55` proposed new exports (`28` + `27`)** vs all `655` existing (`710` combined); (3) **`6` critical live `ccb746f` catches** documented in §1.2 immediately below! | Live Node.js export walker on `packages/leather/src/**`, `packages/leather/package.json:18-21`, `packages/leather/vitest.stryker.config.ts:12`, `packages/app/src/ui/studio-drawer.ts:363,916,1002,1066,1926,2011,2088,2107-2111` |

---

### 1.2 Six Critical Live `ccb746f` Architectural Catches (Verified Before Writing a Single Line of Code)

Direct inspection of `/var/tmp/sjcad-w36-plan` (`ccb746f`) caught **6 subtle codebase invariants** that would otherwise trip Track B or Track C:

1. **Catch #1 — UI Mount Lives in `StudioDrawer` (`packages/app/src/ui/studio-drawer.ts`), Reusing `BUILD_LEATHER_PATTERN` & Automatic Tier-1 2D Export Pipeline:**
   - All prior `@sjcad/leather` engineering benches — Wave 26 `production-grading-lacing`, Wave 29 `forming-mold-seam`, and Wave 32 `closure-handle-anchor` — mount as contextual `[hidden]` boxes (`className: 'studio-specialty-box'`) inside **`packages/app/src/ui/studio-drawer.ts`** driven by `leather-template-select` (`LeatherStudioTemplateKind` at `protocol.ts:210-218`).
   - Returning `patterns: readonly LeatherPattern2D[]` from `handleBuildLeatherPattern` (`cad.worker.ts:2065`) automatically feeds `cachedStudioPatterns`, `cachedActive2DDocument = leatherPatternToExport2DDocument(...)`, `svgPreview`, and EVERY Tier-1 2D exporter (`SVG`, `AC1015 DXF`, `OR-02`/`OR-11` zero-kerf Clicker-Die DXF + Herman Schwabe `20T`/`40T` tonnage check, `HPGL`, `L-04` Hide Nesting) with **`52 -> 52` unchanged Worker RPCs**, **`0` OCCT calls (`P-13 = 0`)**, and **`0` edits to `main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css`**!
2. **Catch #2 — Preserve `w32-leather-closures-handle-anchor.test.ts:116-127` Verbatim Guards & Mount Order in `studio-drawer.ts`:**
   - `packages/app/tests/w32-leather-closures-handle-anchor.test.ts:116-127` asserts exact verbatim strings (`this.#productionControlsBox.hidden = !isProd;`, `this.#formingControlsBox.hidden = !isForm;`, `this.#closureControlsBox.hidden = !isClosure;`) and strict mount ordering (`#productionControlsBox` < `#formingControlsBox` < `#closureControlsBox`).
   - Track C **MUST** preserve `studio-drawer.ts:2099-2110` verbatim and mount `this.#watchStrapBombeControlsBox` (`testId: 'leather-watchstrap-controls'`, `hidden = true`) strictly AFTER `this.#closureControlsBox` (`L1066`), guaranteeing **`0.0000%` drift across ALL `38/38` historical Layer 2 golden directories (`01`–`38`)**!
3. **Catch #3 — `packages/leather/vitest.stryker.config.ts:12` Uses Glob `include: ['tests/**/*.test.ts']` (`0` Track B Edits Needed!):**
   - Unlike `@sjcad/assembly` (which had an explicit file array in Wave 35), `packages/leather/vitest.stryker.config.ts:12` already uses `include: ['tests/**/*.test.ts']` (excluding only `4` OCCT/nesting files). Therefore Phase 36A Track B requires **`0` edits** to `packages/leather/vitest.stryker.config.ts`, `packages/leather/stryker.config.json`, AND `packages/leather/src/index.ts` -> **100% pure new-file creation in Track B (`+0 B` App JS, `Writable(Track A) ∩ Writable(Track B) = ∅`)!**
4. **Catch #4 — Exact `818` Assertion in `packages/app/tests/w35-assembly-bearing-l10h-preload.test.ts:213`:**
   - Live `w35-assembly-bearing-l10h-preload.test.ts:213` asserts exact `expect(entryKeys).toHaveLength(818);`. Track C **MUST** relax `L213` to `expect(entryKeys.length).toBeGreaterThanOrEqual(818);` when Wave 36 appends `10` lexicographic `leather-ws-*` `OR-14` entries (`818 -> 828`, `33` prefixes unchanged, category `'Surfacing & Leather'`), locking exact `828 / 33` in new `packages/app/tests/w36-leather-watchstrap-bombe-skive.test.ts`.
5. **Catch #5 — Leather Manual Chapter Is `docs/manual/03-leathercraft-and-surface-unrolling.md` (`L286`, Ending at `EQ-LEATH-019` & `Trap L22`):**
   - Leathercraft formulas live in `docs/manual/03-leathercraft-and-surface-unrolling.md` (NOT `02-*`, which is 3D modeling). Existing formulas run `EQ-LEATH-001`..`EQ-LEATH-019` (`19` formulas) and existing leather traps run `Trap L1`..`Trap L22` in `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (`L83-84, L89-90`).
   - Therefore Wave 36 cleanly registers **`EQ-LEATH-020` & `EQ-LEATH-021`** (`95 -> 97`, `19 -> 21` `EQ-LEATH-*`) and **`Trap L23`–`Trap L28`**, updating `packages/app/tests/manual-science-audit.test.ts:550` (`'1.24.0' -> '1.25.0'`) and `L554` (`95 -> 97`).
6. **Catch #6 — `4` Zero-Init-Deref `Object.freeze` Static Catalogs Ready for Wave 37 `W37-R1a` + `@sjcad/leather` Workspace DAG Already Includes `@sjcad/interchange`:**
   - `packages/leather/package.json:18-21` already depends on both `@sjcad/interchange` and `@sjcad/kernel` (matching Wave 32 `packages/leather/src/closures/*`, which imports `ensurePolygonWinding` from `@sjcad/interchange` cleanly with zero OCCT imports).
   - All `4` static catalogs in `packages/leather/src/watchstrap/` (`WATCH_STRAP_PRESET_CATALOG`, `WATCH_STRAP_PLY_MATERIAL_CATALOG`, `SPRING_BAR_HARDWARE_CATALOG`, `TANG_BUCKLE_HARDWARE_CATALOG`) are top-level literal `Object.freeze({...})` JSON objects with **zero module-init dereferences** so Wave 37 Stage 0A (`W37-R1a` `112 -> 116`) can externalize all `4` tables into `shop-catalogs-v1.json` with `0` domain `.ts` edits!

---

### 1.3 Single Executive Recommendation

**Lock Option A (`@sjcad/leather` — Owner Vertical Rank #1: Leathercraft, idle 3 waves since Wave 32 `v1.21.0`): Watch-Strap Padded Bombé Taper, Crown Drape & Curved-Wrist Neutral-Axis Lining Differential (`EQ-LEATH-020`) and Spring-Bar Tube Turn-Back Skive Clearance, `LG-5 <-> HG-1` Lug Fit, Keeper Loop & Tang-Buckle Tongue-Slot / Punch-Hole Ligament Fatigue Bench (`EQ-LEATH-021`, `Trap L23`–`Trap L28`)** as Wave 36 (`v1.25.0`)'s sole flagship vertical:

1. **Module 1 — `packages/leather/src/watchstrap/bombe-taper-wrist-curve.ts` (`EQ-LEATH-020`, `Q-01` shard `leather-watchstrap-bombe`, `<= 520 LOC`, `28` exports):**
   - **Tapered Lug-to-Buckle Profile & Crown-to-Stitch / Crease-Line Clearances (`Trap L23`):** Evaluates piecewise-linear tapered strap width $W(x)$ across `[0, longEndLengthMm]` for `5` canonical `LG-5 <-> HG-1` watch-strap presets (`dress-20-18`, `dress-18-16`, `sport-20-16`, `tool-22-20`, `pilot-24-22`), taper half-angle $\alpha_{\text{taper}}$, inter-stitch corridor $W_{\text{lug}} - 2 m_{\text{stitch}}$, stitch-to-core edge clearance $c_{\text{stitch,core}}$ (`Trap L23a` overlap fail $< 0$, `Trap L23b` tight margin warn $< 1.0\text{ mm}$), and crease-to-stitch clearance $c_{\text{crease,stitch}}$ (`Trap L23c` fail $< 0.60\text{ mm}$).
   - **Exact Transverse Bombé Crown Drape-Expansion Differential $\Delta W_{\text{bombé}}$:** Evaluates exact draped arc length over both `'trapezoidal'` feathered-skive fillers ($\Delta W = 2(\sqrt{b_{\text{ramp}}^2 + h_{\text{core}}^2} - b_{\text{ramp}})$) and `'elliptical-dome'` crowns (Ramanujan II closed-form half-ellipse perimeter) to compute the compensated flat outer-shell blank cut width $W_{\text{shell,cut,lug}} = W_{\text{lug}} + \Delta W_{\text{bombé}} + 2 w_{\text{trim}}$ so outer leather climbs the raised crown without pulling stitch lines inward (`1.285068 mm` drape penalty on `BaseWS1` `20/18`, `1.417677 mm` on `BaseWS1-Ellip` `20/16`).
   - **3-Layer Curved-Wrist Transformed-Section Neutral-Axis Kinematics & Flex-Zone Strain (`Trap L24`):** Solves exact dissimilar-modulus neutral axis $y_{\text{NA}}$, $k_{\text{eff}} = y_{\text{NA}}/T$, and bending rigidity $EI$ across `outerShell + bombeCore + lining` (`7`-material catalog + `'owner-measured'` modulus overrides), computing curved-wrist differential $\Delta L_{\text{wrist}} = \theta_w T$, exact pre-curved lining shortening offset $\Delta L_{\text{lining}} = -\theta_w y_{\text{NA}}$ (`-4.092739 mm` on `BaseWS1`), outer-grain tensile strain $\varepsilon_{\text{outer}}$ (`Trap L24a` grain crack fail $> \varepsilon_{\text{fail}}$), and inner-lining compressive buckling (`Trap L24b` flat-glued padded strap fail $|\varepsilon_{\text{lining}}| > 5.0\%$, cured by `'curved-mandrel'` gluing!).
   - **`DFM-L04` Chrome-Tan / Urethane Laser Interlock (`Trap L25`), 1:1 2D Clicker-Die Patterns & 3D `Float32Array` Overlay:** Flags non-laserable plies (`zermatt-chrome-lining` `Trap L25a`, `poron-foam-core` `Trap L25b`, or any `classifyNonLaserableMaterial` match) to route strictly to clicker die / drag knife (`co2LaserBlocked = true`, preserving geometric `passed`); emits `3` (`2` when flat) zero-kerf CCW `LeatherPattern2D` patterns (`outerShellLongEnd`, `liningLongEnd`, `bombeCoreFiller`) with `stitchLines`, `foldCreases`, and feathered `skivingZones`, plus deterministic 3D `Float32Array` wireframe overlay.

2. **Module 2 — `packages/leather/src/watchstrap/springbar-skive-buckle.ts` (`EQ-LEATH-021`, `Q-01` shard `leather-watchstrap-hardware`, `<= 520 LOC`, `27` exports):**
   - **Spring-Bar Tube Turn-Back Skive, `HG-1` Watch-Case Lug Fit & Lug Fold Tear-Out (`Trap L26`):** Supports `4` spring-bar presets (`std-1.5mm`, `std-1.8mm`, `heavy-2.0mm`, `qr-1.8mm-tube` w/ Ø2.40 mm brass sleeve + `5.20 mm` quick-release slide slot), computing exact neutral-axis turn-back wrap $L_{\text{turnback}} = \pi(r_{\text{pin}} + k_{\text{fold}} t_{\text{skive}}) + L_{\text{lap}}$ (`13.029093 mm` on `BaseWS2`, `14.471570 mm` on `BaseWS2-QR`), radial watch-case midcase clearance $c_{\text{case,radial}} = g_{\text{lug,wall}} - (r_{\text{pin}} + t_{\text{skive}})$ (`Trap L26a` wall rub fail $< 0$), axial `HG-1` lug-opening width clearance $\Delta W_{\text{lug,axial}} = W_{\text{case,lug}} - W_{\text{strap,lug}}$ (`Trap L26b` jam fail $< 0$, optimal `[0.20, 0.40] mm`), and net crest tensile / pin bearing safety factor (`Trap L26c` over-skive tear-out fail $t_{\text{skive}} < 0.45\text{ mm}$ or $\text{SF}_{\text{lug}} < 1.5$).
   - **Fixed & Floating Keeper-Loop Circumferential Clearance (`Trap L27`):** Computes exact inner rectangular box perimeter over double-stacked strap ends $P_{\text{keeper,in}} = 2[(W_{\text{buckle}} + c_w) + (2 t_{\text{keeper\_station}} + c_h)]$, neutral-axis cut length $L_{\text{keeper,cut}} = P_{\text{keeper,in}} + 2\pi k_{\text{fold}} t_{\text{keeper}} + L_{\text{splice}}$ (`57.992920 mm` on `BaseWS2`), and sliding-friction envelope (`Trap L27a` bind fail, `Trap L27b` loose slip fail).
   - **Tang-Buckle Tongue Slot & Adjustment-Hole Punch Bearing / Shear-Out Ligament Fatigue (`Trap L28`):** Evaluates `3` tang-buckle presets (`dress-tang-2.0mm`, `sport-tang-2.5mm`, `tool-pre-v-3.5mm`), lateral/axial tang slot clearances (`Trap L28a` tang jam fail), buckle-fold cheek width & net tension (`Trap L28b` cheek tear-out fail), clear inter-hole ligament $e_{\text{lig}} = p_{\text{hole}} - L_{\text{hole,axial}}$, tang hole-wall bearing stress $\sigma_b$, double-plane shear-out $\text{SF}_{\text{shear}} = 2 e_{\text{lig}} t_{\text{hole}} \tau / F$, and net cross-section tension (`Trap L28c` tight-pitch / thin-tip ligament tear-out fail).
   - **Unified Workbench, 2D/3D Geometry & `K-08 3×` Reports:** Emits `shortEndBucklePiece` (CW oblong tang-slot cutout + optional CW QR cutout + lug/buckle skive & fold creases) and `keeperLoopBlank`, unified `buildWatchStrapBombeWorkbench` (`5` patterns padded / `4` flat, `totalCuttingRuleMm`, `co2LaserBlocked`, 3D `Float32Array` overlay), and `K-08 3×` LF-only zero-timestamp zero-G-code (`findForbiddenCncCodeTokens === []`) Markdown/JSON calc sheets.

3. **Zero-Drift Contextual `StudioDrawer` Integration (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`):**
   - Append `'watchstrap-bombe-bench'` to `LeatherStudioTemplateKind` (`protocol.ts:218`) with additive `watchStrapBombe?` & `watchStrapBombeReport?`, mount `[hidden]` `this.#watchStrapBombeControlsBox` (`testId: 'leather-watchstrap-controls'`) right after `this.#closureControlsBox` (`studio-drawer.ts:1066`), wire `10` interactive controls (`4` static `<select>`s from `shop-catalogs-v1.json` + `5` unit-synced linear inputs with `0.000 µm` `mm`/`µm`/`in` parity + `1` tension `N` input) for an exact **`818 -> 828`** `OR-14` bijection (`33` prefixes unchanged), guaranteeing **`0.0000%` drift across ALL `38/38` historical Layer 2 golden dirs `01`–`38`**!

---

## 2. Candidate Evaluation Matrix, Zero-Duplication Gap Audit & Zero-Drift Proof

### 2.1 Wave 36 (`v1.25.0`) Multi-Vertical Candidate Trade Study

Recent vertical rotation cadence: **`W31 Assembly -> W32 Leather -> W33 Horology -> W34 CAM -> W35 Assembly`**. Evaluating the three active candidates off `v1.24.0` (`ccb746f`):

| Evaluation Criterion | **Option A (`@sjcad/leather`, Owner Rank #1): Watch-Strap Padded Bombé Taper, Spring-Bar Tube Clearance & Skive-Profile Bench (`EQ-LEATH-020`/`021`)** *(RECOMMENDED)* | **Option C (`@sjcad/cam`, Owner Rank #2): Multi-Axis Swarf / Impeller Flank Finishing & Gouge Clearance Bench** | **Option D (`@sjcad/horology`, Owner Rank #3): Horological Tourbillon / Breguet Overcoil Terminal Curve & Hair-Spring Poising Bench** |
| :--- | :--- | :--- | :--- |
| **Vertical Rotation Cadence & Owner Priority (`OWNER-INPUTS.md` §1)** | **BEST — OWNER VERTICAL RANK #1 & IDLE 3 WAVES (since Wave 32 `v1.21.0`)!** Restores exact multi-vertical cadence (`W32 Leather -> W33 Horology -> W34 CAM -> W35 Assembly -> W36 Leather`) and bridges Owner's flagship `LG-5` Watch Strap directly to `HG-1` Watch Case! | Just shipped in Wave 34 (`v1.23.0`, 1 wave ago). | Shipped in Wave 33 (`v1.22.0`, 2 waves ago); queued cleanly for Wave 37. |
| **Daily Shop & Golden Project Impact (`OWNER-INPUTS.md` §3.1a, §5)** | **HIGHEST DAILY BENCH VALUE:** Solves the `6` real luxury watch-strap production traps (`Trap L23`–`L28`): crown-to-stitch overlap & uncompensated bombé pull-in, flat-glued padded wrist lining buckling, chrome-tan/Poron `DFM-L04` laser hazards, `HG-1` case-wall rub & over-skived QR lug tear-out, binding/slipping keepers, and tang-slot/punch-hole ligament tear-out. Outputs clicker-die ready `0`-kerf DXF + LightBurn SVG immediately! | Specialist 5-axis capability; lower daily shop frequency before 5-axis hardware acquisition. | High horological depth for `HG-3`; deferred cleanly to Wave 37. |
| **`Q-01` Fleet Strategic Yield (`50500324217`)** | **HIGH:** Pairs with Track A `@sjcad/assembly` locked upward ratchet (`67% -> 69%`, `+2 pp` at `3.06×` M/TO, `73.98%` live!) while adding `2` high-kill (`>= 85%`) pure-TS shards to `@sjcad/leather` (`25 -> 27` shards, lifting `51.22% -> ~53.3–54.3%` and unlocking a Wave 37 `@sjcad/leather` `48% -> 50%` ratchet!). | Already ratcheted `49% -> 51%` in Wave 35. | Already ratcheted `65% -> 70%` in Wave 34 (`73.31%`). |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`**, reuses `StudioDrawer` + `handleBuildLeatherPattern` + all Tier-1 2D exporters automatically, **`0.0000%` drift on `38/38` historical goldens**! | Clean `[hidden]` mount in `CamPanel`. | Clean `[hidden]` mount in `HorologyPanel`. |
| **License & IP Hygiene** | **100% Clean** — closed-form classical mechanics & Ramanujan II geometry; zero vendor patterns or licensed tables. | Clean. | Clean. |
| **Verdict** | **SELECTED — Wave 36 (`v1.25.0`) Primary Flagship** | **Deferred — Wave 38+** | **Queued — Wave 37 (`v1.26.0`)** |

---

### 2.2 Zero-Duplication Gap Audit (Across All 6 Headless Packages)

Direct inspection of `packages/leather/src/**` (`58` files, `655` unique exports) and `packages/{kernel,interchange,horology,assembly,cam}/src/**` inside `/var/tmp/sjcad-w36-plan` (`ccb746f`) proves **zero overlap**:

| Package / File | Existing Capability | Exact Separation / Reuse (Zero Duplication) |
| :--- | :--- | :--- |
| `@sjcad/leather` (`patterns/watch-strap-template.ts:1-523`) | Basic `OR-12` template emitter (`dress-standard`/`heavy-tool`) generating flat tail, buckle, and keeper outlines with fixed `Math.PI*(d/2 + 0.6) + 9.0` fold allowance. | **Strictly orthogonal:** has **`0` bombé drape-expansion outer-shell width compensation ($\Delta W_{\text{bombé}}$)**, **`0` elliptical-dome crown math**, **`0` 3-layer transformed-section curved-wrist neutral-axis lining shortening ($\Delta L_{\text{lining}}$)**, **`0` wrist-bend grain-crack / flat-glue buckling checks**, **`0` `HG-1` watch-case radial/axial lug clearance**, **`0` quick-release slot / brass sleeve / skive tear-out safety factor**, **`0` keeper-loop sliding friction envelope**, and **`0` tang-buckle slot / punch-hole ligament tear-out fatigue**! |
| `@sjcad/leather` (`patterns/multi-layer-physics.ts:1-983`) | Generic rectangular multi-layer utilities (`computeDissimilarNeutralAxis`, `computeBombeDrapeExpansion`, `computeCurvedLaminationKinematics`). | **Strictly orthogonal:** generic flat/belt primitives with zero watch-strap lug-to-buckle taper coupling, zero Ramanujan II elliptical crown profile, zero `DFM-L04` watch-lining routing, zero watch-strap 2D pattern kit / 3D wireframe overlay, and zero spring-bar/keeper/tang-buckle hardware engineering. |
| `@sjcad/leather` (`closures/{zipper-channel-and-corners,rolled-handle-and-anchor}.ts`) | Bag zipper windows, rolled carry handles, and D-ring Box-X chapes (`EQ-LEATH-018`/`019`). | **Strictly orthogonal:** bag hardware only; establishes exact Wave 32 pure-TS bench, `classifyNonLaserableMaterial` (`DFM-L04`), `computePatternCuttingRuleMm` (`OR-02`/`OR-11`), `sourceTag` provenance, and `K-08 3×` LF-only Markdown/JSON report conventions that Wave 36 follows directly. |
| `@sjcad/app` (`worker/cad.worker.ts:1907-2105`) | `handleBuildLeatherPattern` + `leatherPatternToExport2DDocument` + `exportLightburnSvg` + Tier-1 DXF/Clicker-Die/HPGL/Nesting pipeline. | **REUSE DIRECTLY** in `cad.worker.ts` via `case 'watchstrap-bombe-bench':` -> **`+0 B` duplicate SVG/DXF/clicker-die code** and automatic compatibility with every existing Tier-1 leather shop exporter! |

---

### 2.3 Zero-`main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`-Edit Proof & Zero-Golden-Drift `StudioDrawer` Mount (`38 / 38` Historical Goldens Locked)

Direct inspection of `/var/tmp/sjcad-w36-plan` (`ccb746f`) proves Option A requires **`0` lines edited in `main.ts`, `cad-client.ts`, `viewport/**`, and `styles.css`** and guarantees **`0.0000%` pixel drift across ALL `38 / 38` historical golden directories (`01`–`38`)**:

1. **Opaque Worker Pass-Through (`main.ts`, `cad-client.ts`):** `StudioDrawer`'s `callbacks.onBuildLeatherPattern(params)` passes `LeatherPatternRequestParams` opaquely through `cad-client.ts` to `BUILD_LEATHER_PATTERN` -> `handleBuildLeatherPattern` (`cad.worker.ts:1907`). Adding `case 'watchstrap-bombe-bench':` right after `case 'closure-handle-anchor':` (`L2064`) executes 100% in pure TS -> **`0` OCCT calls (`P-13 = 0`)** and **`0` edits to `main.ts`, `cad-client.ts`, or `viewport/**`**.
2. **Zero-`styles.css`-Edit Proof (`studio-drawer.ts:864, 904`):** `.studio-specialty-box[hidden]`, `.studio-specialty-box`, `.studio-hint-text`, and `.studio-specialty-cutlist[hidden]` ALREADY style `#specialtyControlsBox`, `#productionControlsBox`, `#formingControlsBox`, and `#closureControlsBox`! Mounting `this.#watchStrapBombeControlsBox` with `className: 'studio-specialty-box'`, `testId: 'leather-watchstrap-controls'`, and `hidden = true` right after `this.#closureControlsBox` (`L916, L1066`) requires **`0` lines edited in `styles.css`**.
3. **Exhaustive Scan of ALL `38 / 38` Historical Hands-On Scripts (`packages/app/handson/scripts/`):**
   - Only `6` of `38` historical scripts interact with `leather-template-select` (`07-m4`, `15-w12`, `26-w23`, `29-w26`, `32-w29`, `35-w32`) and **none** ever select `'watchstrap-bombe-bench'`.
   - **Verified Cross-Wave Regression Guards (Exact Live `ccb746f` Line Anchors):**
     - **`studio-drawer.ts:2099-2111` (`w32-leather-closures-handle-anchor.test.ts:116-127`):** Track C **MUST** preserve `isProd`, `isForm`, and `isClosure` lines verbatim and mount `this.#watchStrapBombeControlsBox` strictly after `this.#closureControlsBox` (`L1066`).
     - **`packages/app/tests/w35-assembly-bearing-l10h-preload.test.ts:213`:** Track C **MUST** relax exact `expect(entryKeys).toHaveLength(818);` to `expect(entryKeys.length).toBeGreaterThanOrEqual(818);` when `OR-14` advances `818 -> 828`, locking exact `828 / 33` in new `packages/app/tests/w36-leather-watchstrap-bombe-skive.test.ts`.
     - **`packages/app/e2e/hover-help.spec.ts:139-144`:** Visits `'closure-handle-anchor'` (`L139-141`) and resets to `'wallet'` (`L142-143`) -> Track C inserts a `'watchstrap-bombe-bench'` check (`selectOption('watchstrap-bombe-bench')`, `toBeVisible()` on `leather-watchstrap-controls`, `check('studio:leather:watchstrap')`) right before `L142` and adds `toBeHidden()` on `leather-watchstrap-controls` right after `L143`!

---

## 3. Exact Headless `@sjcad/leather` Architecture, TypeScript Contracts, Undo/Redo Model & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Verified Live `v1.24.0` `ccb746f` Line Anchors)

| Package | File Path | Action & Phase | Responsibility & Verified Live `v1.24.0` (`ccb746f`) Line Anchors |
| :--- | :--- | :--- | :--- |
| `P-18` Stage 0A *(Locked by `@hamilton` `A32` Rec. #2 / Brief `H32`)* | `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/public/knowledge/shop-catalogs-v1.json`, `packages/app/tests/w12-stage0-catalog-hydration.test.ts` | `[EDIT]` *(Mandatory Sequential Stage 0A)* | Reclaim `P-18` headroom off live `488,477 B` to **`<= 482,000–483,500 B` Target / `<= 484,000 B` Hard Cap** via **`W36-R1a` (`107 -> 112` right before `knowledge-pack-vite-plugin.ts:1481`; `w12:1323` `toHaveLength(112)`)** harvesting Wave 35's `5` exported zero-init-deref `packages/assembly/src/bearings/` catalogs (`BEARING_CATALOG_PRESETS`, `BEARING_LUBRICANT_CATALOG`, `BEARING_CONTAMINATION_PRESETS`, `BEARING_HOUSING_MATERIAL_CATALOG`, `BEARING_WORKBENCH_PRESETS` — `8,884 B` raw / `+7,389 B` worker JSON, `0` domain `.ts` edits!) + `W36-R2..R4` cold compaction; **HARMONIZE shipped `worker` cap `1,150,000 -> 1,200,000 B` (`w12:2631, 2648` ONLY)** + **HOLD `canonical <= 1,650,000 B` (`w12:1926, 2117`) & `main <= 650,000 B` (`w12:2630, 2647`)** + enforce **Stage 0A `worker <= 1,140,000 B` checkpoint** (log W37 watch if `worker > 1,165,000 B` or `canonical > 1,615,000 B`); **`NO STAGE 0B`** (`+0 B` frozen WASM `4,633,543 B`); `0` Tier-A edits; `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`/`pwa-sw-plugin.ts`/`pwa-sw.test.ts`/`check-bundle-size.mjs`. |
| `Q-01` & `Q-04` *(Locked by `@hamilton` `A32` Rec. #3)* | `packages/assembly/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 36A Track A)* | Lock `@hamilton` `A32` binding upward `@sjcad/assembly` `Q-01` floor ratchet at `packages/assembly/stryker.config.json:34` (**`67 -> 69` `+2 pp` LOCKED**, floor vector **`60/50/48/70/69/51`**, `M/TO = 3.06×`, `kOnly +3.3515 pp`, `607` runway, 6-wave unbroken Monotonic Net-Headroom Law `+2 pp <= +2.50 pp`; `70%` conservatively declined; `71%` vetoed; `@sjcad/leather` double-locked at `48%`; `0` urgent shard splits) + CLI exit-1 negative control (`68/32 < 69.00%`) at **`w11-group-q-tools.test.ts:544, 1501, 1618-1619, 1635`**; **HOLD `Q-04` at `12` groups (`0` edits to `scripts/run-lint.mjs` or `w11:354, 360, 364`!)**. **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/leather` | `packages/leather/src/watchstrap/bombe-taper-wrist-curve.ts` | `[NEW]` *(Ph. 36A Track B)* | Pure-TS `EQ-LEATH-020`: `WATCH_STRAP_PRESET_CATALOG` (`5` presets) & `WATCH_STRAP_PLY_MATERIAL_CATALOG` (`7` materials, both zero-init-deref `Object.freeze`), tapered width profile $W(x)$, crown-to-stitch & crease clearance (`Trap L23`), trapezoidal & Ramanujan-II elliptical crown drape $\Delta W_{\text{bombé}}$, 3-layer dissimilar-modulus neutral-axis $y_{\text{NA}}, k_{\text{eff}}, EI$, curved-wrist $\Delta L_{\text{wrist}}, \Delta L_{\text{lining}}$ & outer-grain / flat-glue buckling (`Trap L24`), `DFM-L04` chrome-tan/Poron interlock (`Trap L25`), `3`-pattern (or `2` flat) 2D clicker-die synthesizer, 3D `Float32Array` wireframe overlay, `K-08 3×` Markdown/JSON. `<= 520 LOC`, `0` OCCT/DOM/Three.js imports, `28` exports. |
| `@sjcad/leather` | `packages/leather/src/watchstrap/springbar-skive-buckle.ts` | `[NEW]` *(Ph. 36A Track B)* | Pure-TS `EQ-LEATH-021`: `SPRING_BAR_HARDWARE_CATALOG` (`4` presets) & `TANG_BUCKLE_HARDWARE_CATALOG` (`3` presets, both zero-init-deref `Object.freeze`), spring-bar/brass-sleeve neutral-axis turn-back wrap $L_{\text{turnback}}$, `HG-1` radial case-wall & axial lug-opening fit + QR/skive tear-out (`Trap L26`), rectangular box keeper-loop neutral-axis cut length & sliding clearance (`Trap L27`), tang-buckle tongue slot & inter-hole bearing/shear-out ligament fatigue (`Trap L28`), `2`-pattern 2D synthesizer (`shortEndBucklePiece` + `keeperLoopBlank`), 3D `Float32Array` overlay, unified `buildWatchStrapBombeWorkbench`, `K-08 3×` LF-only zero-G-code Markdown/JSON. `<= 520 LOC`, `27` exports. |
| `@sjcad/leather` | `packages/leather/src/watchstrap/index.ts` | `[NEW]` *(Ph. 36A Track B)* | Subfolder barrel ONLY re-exporting `./bombe-taper-wrist-curve.js` & `./springbar-skive-buckle.js` (`packages/leather/src/index.ts`, `stryker.config.json`, & `vitest.stryker.config.ts` untouched during Track B -> strictly **`+0 B` App JS**!). |
| `@sjcad/leather` | `packages/leather/tests/watchstrap/{bombe-taper-wrist-curve,springbar-skive-buckle}.test.ts` | `[NEW]` *(Ph. 36A Track B)* | Pure-TS Node Vitest suites (`0` OCCT imports, auto-discovered by `vitest.stryker.config.ts:12` glob!) locking all `24` IEEE-754 fixtures + `'owner-measured'` flips + every singularity throw + exact 2D CCW/CW bounds + 3D `Float32Array` finite coords + `K-08 3×` SHA-256 -> `>= 92%` V8 lines, **`>= 80%` local Stryker** on BOTH modules. |
| `@sjcad/leather` & `Q-01` | `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 36B Track C)* | Append `export * from './watchstrap/index.js';` right after **`packages/leather/src/index.ts:83`** (`0` `TS2308` across `710` combined symbols); append `"src/watchstrap/bombe-taper-wrist-curve.ts"` & `"src/watchstrap/springbar-skive-buckle.ts"` after **`packages/leather/stryker.config.json:56`** (**HOLD `L61` `"break": 48` during expansion!**); register `leather-watchstrap-bombe` & `leather-watchstrap-hardware` right after `run-mutation-summary.mjs:118`, `mutation.yml:445` (update `L1,12,796`), and `w11-group-q-tools.test.ts:536-537,633,726,774,785,792,987,1840-1905` (**`127 -> 129` shards, `leather 25 -> 27` shards / `39 -> 41` files, `122 -> 124` Ph. 2A modules, `139 -> 141` pure modules, `20` split files preserved!**). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 36B Track C)* | Append `'watchstrap-bombe-bench'` to `LeatherStudioTemplateKind` (`protocol.ts:218`); add `LeatherWatchStrapBombeRequestParams` & `LeatherWatchStrapBombeReportSummary` right after `L481`; add optional `watchStrapBombe?` after `L500` & `watchStrapBombeReport?` after `L526` (**`52 -> 52` unchanged `WorkerRequest` variants at `L2106-2398`!**); add `buildLeatherWatchStrapBombeForWorker()` right after `cad.worker.ts:1905`, `let watchStrapBombeReport` after `L1918`, `case 'watchstrap-bombe-bench':` after `L2064`, and payload field after `L2100` -> **`0` OCCT calls (`P-13 = 0`)**. |
| `@sjcad/app` | `packages/app/src/ui/studio-drawer.ts` | `[EDIT]` *(Ph. 36B Track C)* | Add type-only `@sjcad/leather` imports (`L16-25`, `0` runtime imports!); add `#watchStrapBombeControlsBox`, `5` linear input/label/mm fields, `#wsMetricsEl`, `#wsSheetPre` after `L363`; construct `this.#watchStrapBombeControlsBox` (`className: 'studio-specialty-box'`, `testId: 'leather-watchstrap-controls'`, `hidden = true`) after `L916`; wire `kind === 'watchstrap-bombe-bench'` after `L1002`; mount right after `L1066` (`this.#closureControlsBox`); render `watchStrapBombeReport` via `renderMetricsPre` after `L1926`; sync unit parity after `L2011` via `#syncWatchStrapInputsForUnit` after `L2088` (`0.000 µm` across all `5` linear inputs!); preserve `L2099-2110` verbatim & append `isWatchStrapBombe` after `L2110` (**`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`!**). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 36B Track C)* | Append `{ value: 'watchstrap-bombe-bench', label: 'Watch-Strap Bombé Taper, Spring-Bar & Skive Bench' }` to `uiSelectOptions['leather-template-select']`; add `4` `uiSelectOptions` (`leather-ws-mode`, `leather-ws-preset`, `leather-ws-lining-mat`, `leather-ws-springbar`) (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh; insert `10` lexicographic `OR-14` `leather-ws-*` entries (`818 -> 828`, `33` prefixes unchanged, category `'Surfacing & Leather'`, `0` `M*` jargon!). |
| `@sjcad/app` & Docs | `packages/app/tests/{w35-assembly-bearing-l10h-preload,w36-leather-watchstrap-bombe-skive,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w36-leather-watchstrap-bombe-skive}.spec.ts`, `packages/app/handson/scripts/39-w36-leather-watchstrap-bombe-skive.handson.ts`, `docs/handson/scripts/39-w36-leather-watchstrap-bombe-skive.md`, `docs/manual/{README,03-leathercraft-and-surface-unrolling,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json` | `[NEW]`/`[EDIT]` *(Ph. 36B Track C)* | Relax `w35-assembly-bearing-l10h-preload.test.ts:213` (`toHaveLength(818)` -> `toBeGreaterThanOrEqual(818)`); new `w36-leather-watchstrap-bombe-skive.test.ts` locking `828/33`, `52 -> 52`, Single-Side Guard, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, `0.000 µm` parity across all `5` linear inputs, 1:1 SVG/`AC1015` DXF (`auditDxf` `0` errors)/`OR-02` Clicker-Die `0`-kerf (`unknown_factor` Zero-Fabrication)/HPGL/`L-04` Nesting, `findForbiddenCncCodeTokens === []`, & `K-08 3×`; `OR-18` `95 -> 97` (`EQ-LEATH-020`/`EQ-LEATH-021` appended as §9 after `03-leathercraft-and-surface-unrolling.md:286`, append `Trap L23`–`Trap L28` right after `08-calibration-accuracy-audit-and-diagnostics.md:97` & sync §3 counts at `L105, L108`, `"1.25.0"`, preserving `"adr"`, `manual-science-audit.test.ts:550,554` `34 -> 35` tests); Playwright E2E (`66 -> 67` across `44 -> 45` `.spec.ts` files) + `hover-help.spec.ts:141-144`; Layer 2 Script `39` (`163 -> 167`, `4/4 PROVED_FAIL`, `0` hooks, **`38/38` historical golden dirs `01`–`38` untouched!**). |

---

### 3.2 Mechanically Verified Zero-`TS2308` Pure-TS Export Contracts (`55` New vs `655` Existing = `710` Combined, `0` Collisions)

An empirical Node.js export walker executed directly against `/var/tmp/sjcad-w36-plan/packages/leather/src/**` (`58` `.ts` files, `655` unique exports) proved **`0` `TS2308` collisions** and **`0` internal duplicates** across all **`55` proposed new exports (`28` in Module 1 + `27` in Module 2)**.

#### Module 1 — `packages/leather/src/watchstrap/bombe-taper-wrist-curve.ts` (`EQ-LEATH-020`, `28` Exports, `<= 520 LOC`)

```ts
export type WatchStrapBombeErrorCode =
  | 'INVALID_WATCH_STRAP_BOMBE_PARAMS'
  | 'INVALID_WATCH_STRAP_HARDWARE_PARAMS'
  | 'INVALID_WATCH_STRAP_WORKBENCH_PARAMS';

/** Pure-TS domain error for Wave 36 padded bombé watch-strap & spring-bar skive validation. */
export class WatchStrapBombeError extends RangeError {
  readonly code: WatchStrapBombeErrorCode;
  constructor(code: WatchStrapBombeErrorCode, message: string) {
    super(message);
    this.name = 'WatchStrapBombeError';
    this.code = code;
  }
}

export type WatchStrapBombeSourceTag = 'reference-default' | 'owner-measured';
export type WatchStrapPresetId =
  | 'dress-20-18'
  | 'dress-18-16'
  | 'sport-20-16'
  | 'tool-22-20'
  | 'pilot-24-22';
export type WatchStrapBombeTipProfile = 'pointed' | 'round' | 'square';
export type WatchStrapBombeCrownProfile = 'trapezoidal' | 'elliptical-dome';
export type WatchStrapPlyMaterialId =
  | 'vegtan-bridle-shell'
  | 'box-calf-shell'
  | 'vegtan-skived-core'
  | 'salpa-bonded-core'
  | 'poron-foam-core'
  | 'vegtan-calf-lining'
  | 'zermatt-chrome-lining';
export type WatchStrapGluingMode = 'curved-mandrel' | 'flat-glued';
export type WatchStrapCrownStitchStatus =
  | 'flat-ok'
  | 'ok'
  | 'tight-crown-margin-warn'
  | 'core-overlaps-stitch-fail';
export type WatchStrapCreaseStatus = 'ok' | 'crease-tight-warn' | 'crease-too-close-fail';
export type WatchStrapWristBendStatus =
  | 'flat-ok'
  | 'ok'
  | 'pre-curve-recommended-warn'
  | 'flat-glue-lining-buckle-fail'
  | 'outer-grain-crack-fail';

export interface WatchStrapPresetSpec {
  readonly id: WatchStrapPresetId;
  readonly label: string;
  readonly lugWidthMm: number;
  readonly buckleWidthMm: number;
  readonly longEndLengthMm: number;
  readonly shortEndLengthMm: number;
  readonly taperZoneStartMm: number;
  readonly taperZoneEndMm: number;
  readonly tipProfile: WatchStrapBombeTipProfile;
  readonly defaultSpringBarPresetId: 'std-1.5mm' | 'std-1.8mm' | 'heavy-2.0mm' | 'qr-1.8mm-tube';
  readonly defaultCoreThicknessMm: number;
  readonly defaultOuterShellThicknessMm: number;
  readonly defaultLiningThicknessMm: number;
  readonly defaultStitchEdgeMarginMm: number;
  readonly defaultCreaseEdgeMarginMm: number;
  readonly defaultStitchPitchMm: number;
  readonly defaultHoleCount: number;
  readonly defaultHolePitchMm: number;
  readonly sourceTag: 'reference-default';
}

export interface WatchStrapPlyMaterialSpec {
  readonly id: WatchStrapPlyMaterialId;
  readonly label: string;
  readonly elasticModulusMpa: number;
  readonly tensileStrengthMpa: number;
  readonly allowableBearingMpa: number;
  readonly grainWarnStrainPct: number;
  readonly grainFailStrainPct: number;
  readonly co2LaserSafe: boolean;
  readonly sourceTag: 'reference-default';
}

/** Zero-init-deref static catalog #1 (ready for Wave 37 W37-R1a). */
export const WATCH_STRAP_PRESET_CATALOG: Readonly<Record<WatchStrapPresetId, WatchStrapPresetSpec>> =
  Object.freeze({ /* 5 LG-5/HG-1 watch-strap presets — exact values in §4.1 */ });

/** Zero-init-deref static catalog #2 (ready for Wave 37 W37-R1a). */
export const WATCH_STRAP_PLY_MATERIAL_CATALOG: Readonly<
  Record<WatchStrapPlyMaterialId, WatchStrapPlyMaterialSpec>
> = Object.freeze({ /* 7 outer-shell, core-filler & lining materials — exact values in §4.1 */ });

export const DEFAULT_WATCH_STRAP_CORE_WIDTH_RATIO = 0.56;
export const DEFAULT_WATCH_STRAP_FEATHER_RAMP_MM = 2.2;
export const FLAT_GLUE_WRIST_BUCKLE_FAIL_PCT = 5.0;

export interface WatchStrapBombeTaperInput {
  readonly presetId?: WatchStrapPresetId | undefined;
  readonly lugWidthMm?: number | undefined;
  readonly buckleWidthMm?: number | undefined;
  readonly longEndLengthMm?: number | undefined;
  readonly shortEndLengthMm?: number | undefined;
  readonly taperZoneStartMm?: number | undefined;
  readonly taperZoneEndMm?: number | undefined;
  readonly tipProfile?: WatchStrapBombeTipProfile | undefined;
  readonly bombeProfile?: WatchStrapBombeCrownProfile | undefined;
  readonly outerShellMaterialId?: WatchStrapPlyMaterialId | undefined;
  readonly coreMaterialId?: WatchStrapPlyMaterialId | undefined;
  readonly liningMaterialId?: WatchStrapPlyMaterialId | undefined;
  readonly outerShellThicknessMm?: number | undefined;
  readonly coreThicknessMm?: number | undefined;
  readonly liningThicknessMm?: number | undefined;
  readonly coreWidthRatio?: number | undefined;
  readonly featheredSkiveRampMm?: number | undefined;
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly creaseEdgeMarginMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly wristBendRadiusMm?: number | null | undefined;
  readonly wristWrapAngleDeg?: number | undefined;
  readonly gluingMode?: WatchStrapGluingMode | undefined;
  readonly trimAllowancePerSideMm?: number | undefined;
  readonly customOuterShellModulusMpa?: number | undefined;
  readonly customCoreModulusMpa?: number | undefined;
  readonly customLiningModulusMpa?: number | undefined;
  readonly customOuterGrainFailStrainPct?: number | undefined;
  readonly outerShellMaterialLabel?: string | undefined;
  readonly coreMaterialLabel?: string | undefined;
  readonly liningMaterialLabel?: string | undefined;
}

export interface WatchStrapBombeTaperResult {
  readonly sourceTag: WatchStrapBombeSourceTag;
  readonly presetId: WatchStrapPresetId;
  readonly lugWidthMm: number;
  readonly buckleWidthMm: number;
  readonly longEndLengthMm: number;
  readonly shortEndLengthMm: number;
  readonly taperZoneStartMm: number;
  readonly taperZoneEndMm: number;
  readonly taperHalfAngleDeg: number;
  readonly tipProfile: WatchStrapBombeTipProfile;
  readonly bombeProfile: WatchStrapBombeCrownProfile;
  readonly gluingMode: WatchStrapGluingMode;
  readonly outerShellThicknessMm: number;
  readonly coreThicknessMm: number;
  readonly liningThicknessMm: number;
  readonly totalCrownThicknessMm: number;
  readonly edgeThicknessMm: number;
  readonly interStitchCorridorLugMm: number;
  readonly coreBaseWidthLugMm: number;
  readonly stitchToCoreClearanceMm: number;
  readonly creaseToStitchClearanceMm: number;
  readonly crownStitchStatus: WatchStrapCrownStitchStatus;
  readonly creaseClearanceStatus: WatchStrapCreaseStatus;
  readonly drapedCoreArcLengthMm: number;
  readonly bombeDrapeDeltaWidthMm: number;
  readonly shoulderBevelAngleDeg: number;
  readonly compensatedShellCutWidthLugMm: number;
  readonly naiveShellCutWidthLugMm: number;
  readonly neutralAxisFromInnerMm: number;
  readonly effectiveNeutralAxisK: number;
  readonly compositeBendingRigidityNmm: number;
  readonly wristBendRadiusMm: number | null;
  readonly wristLiningDifferentialMm: number;
  readonly outerShellStretchDeltaMm: number;
  readonly liningShortenDeltaMm: number;
  readonly midplaneGluingOffsetMm: number;
  readonly outerGrainTensileStrainPct: number;
  readonly liningCompressiveStrainPct: number;
  readonly wristBendStatus: WatchStrapWristBendStatus;
  readonly co2LaserSafe: boolean;
  readonly co2LaserBlocked: boolean;
  readonly recommendedCutProcess: 'co2-laser-or-clicker-die' | 'clicker-die-or-drag-knife';
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface WatchStrapBombePatternSetResult {
  readonly evaluation: WatchStrapBombeTaperResult;
  readonly patterns: readonly LeatherPattern2D[];
  readonly totalCuttingRuleMm: number;
  readonly overlay3D: Float32Array;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function computeStrapWidthAtStationMm(
  stationXMm: number,
  lugWidthMm: number,
  buckleWidthMm: number,
  taperZoneStartMm: number,
  taperZoneEndMm: number,
): number;

export function computeEllipticalCrownDrapeMm(
  coreBaseWidthMm: number,
  crownHeightMm: number,
): { readonly drapedArcLengthMm: number; readonly deltaWidthMm: number };

export function evaluateWatchStrapBombeTaper(
  input?: WatchStrapBombeTaperInput,
): WatchStrapBombeTaperResult;

export function buildWatchStrapBombePatternSet(
  input?: WatchStrapBombeTaperInput,
): WatchStrapBombePatternSetResult;

export function buildWatchStrapBombeOverlay3D(
  evaluation: WatchStrapBombeTaperResult,
): Float32Array;

export function renderWatchStrapBombeMarkdown(
  evaluation: WatchStrapBombeTaperResult,
  totalCuttingRuleMm: number,
): string;

export function serializeWatchStrapBombeJson(
  evaluation: WatchStrapBombeTaperResult,
  totalCuttingRuleMm: number,
): string;
```

#### Module 2 — `packages/leather/src/watchstrap/springbar-skive-buckle.ts` (`EQ-LEATH-021`, `27` Exports, `<= 520 LOC`)

```ts
export type SpringBarPresetId = 'std-1.5mm' | 'std-1.8mm' | 'heavy-2.0mm' | 'qr-1.8mm-tube';
export type TangBucklePresetId = 'dress-tang-2.0mm' | 'sport-tang-2.5mm' | 'tool-pre-v-3.5mm';
export type WatchStrapBombeWorkbenchMode =
  | 'full-watchstrap-workbench'
  | 'bombe-taper-wrist-curve'
  | 'springbar-skive-buckle';

export type WatchStrapLugFitStatus =
  | 'ok'
  | 'lug-tight-fit-warn'
  | 'lug-axial-slop-warn'
  | 'lug-width-jam-fail'
  | 'case-wall-rub-fail';
export type WatchStrapLugSkiveStatus = 'ok' | 'lug-skive-thin-warn' | 'lug-skive-tearout-fail';
export type WatchStrapKeeperFitStatus =
  | 'ok'
  | 'keeper-fit-marginal-warn'
  | 'keeper-bind-fail'
  | 'keeper-loose-slip-fail';
export type WatchStrapTongueSlotStatus =
  | 'ok'
  | 'slot-marginal-warn'
  | 'tang-slot-jam-fail'
  | 'slot-cheek-tearout-fail';
export type WatchStrapPunchFatigueStatus =
  | 'ok'
  | 'hole-fatigue-warn'
  | 'hole-ligament-tearout-fail';

export interface SpringBarHardwareSpec {
  readonly id: SpringBarPresetId;
  readonly label: string;
  readonly barDiameterMm: number;
  readonly sleeveOuterDiameterMm: number;
  readonly quickReleaseSlotLengthMm: number;
  readonly quickReleaseSlotWidthMm: number;
  readonly defaultCaseRadialGapMm: number;
  readonly recommendedMinSkiveMm: number;
  readonly defaultLapLengthMm: number;
  readonly sourceTag: 'reference-default';
}

export interface TangBuckleHardwareSpec {
  readonly id: TangBucklePresetId;
  readonly label: string;
  readonly tangWidthMm: number;
  readonly tangThicknessMm: number;
  readonly bucklePinDiameterMm: number;
  readonly defaultHoleDiameterMm: number;
  readonly defaultHoleSlotLengthMm: number;
  readonly defaultSlotWidthClearanceMm: number;
  readonly defaultSlotLengthMm: number;
  readonly sourceTag: 'reference-default';
}

/** Zero-init-deref static catalog #3 (ready for Wave 37 W37-R1a). */
export const SPRING_BAR_HARDWARE_CATALOG: Readonly<
  Record<SpringBarPresetId, SpringBarHardwareSpec>
> = Object.freeze({ /* 4 spring-bar & quick-release tube presets — exact values in §4.2 */ });

/** Zero-init-deref static catalog #4 (ready for Wave 37 W37-R1a). */
export const TANG_BUCKLE_HARDWARE_CATALOG: Readonly<
  Record<TangBucklePresetId, TangBuckleHardwareSpec>
> = Object.freeze({ /* 3 tang-buckle presets — exact values in §4.2 */ });

export const MIN_LUG_AXIAL_CLEARANCE_MM = 0.15;
export const MAX_LUG_AXIAL_CLEARANCE_MM = 0.60;
export const MIN_LUG_SKIVE_THICKNESS_MM = 0.45;
export const DEFAULT_KEEPER_SPLICE_ALLOWANCE_MM = 6.0;

export interface WatchStrapHardwareSkiveInput {
  readonly lugWidthMm?: number | undefined;
  readonly caseLugOpeningMm?: number | undefined;
  readonly caseLugHoleToWallGapMm?: number | undefined;
  readonly buckleWidthMm?: number | undefined;
  readonly shortEndLengthMm?: number | undefined;
  readonly springBarPresetId?: SpringBarPresetId | undefined;
  readonly springBarDiameterMm?: number | undefined;
  readonly tubeSleeveOuterDiameterMm?: number | undefined;
  readonly quickReleaseSlotLengthMm?: number | undefined;
  readonly quickReleaseSlotWidthMm?: number | undefined;
  readonly totalLugThicknessMm?: number | undefined;
  readonly skivedFoldThicknessMm?: number | undefined;
  readonly buckleFoldThicknessMm?: number | undefined;
  readonly turnBackNeutralAxisK?: number | undefined;
  readonly turnBackLapLengthMm?: number | undefined;
  readonly wristDesignTensionN?: number | undefined;
  readonly leatherTensileStrengthMpa?: number | undefined;
  readonly leatherAllowableBearingMpa?: number | undefined;
  readonly leatherShearStrengthMpa?: number | undefined;
  readonly strapThicknessAtKeeperMm?: number | undefined;
  readonly keeperLeatherThicknessMm?: number | undefined;
  readonly keeperWidthMm?: number | undefined;
  readonly keeperStackClearanceMm?: number | undefined;
  readonly keeperWidthClearanceMm?: number | undefined;
  readonly keeperSpliceAllowanceMm?: number | undefined;
  readonly bucklePresetId?: TangBucklePresetId | undefined;
  readonly tangWidthMm?: number | undefined;
  readonly tangThicknessMm?: number | undefined;
  readonly bucklePinDiameterMm?: number | undefined;
  readonly tongueSlotWidthMm?: number | undefined;
  readonly tongueSlotLengthMm?: number | undefined;
  readonly strapThicknessAtHolesMm?: number | undefined;
  readonly adjustmentHoleCount?: number | undefined;
  readonly adjustmentHolePitchMm?: number | undefined;
  readonly adjustmentHoleDiameterMm?: number | undefined;
  readonly adjustmentHoleSlotLengthMm?: number | undefined;
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface WatchStrapHardwareSkiveResult {
  readonly sourceTag: WatchStrapBombeSourceTag;
  readonly springBarPresetId: SpringBarPresetId;
  readonly bucklePresetId: TangBucklePresetId;
  readonly effectivePinDiameterMm: number;
  readonly turnBackWrapArcMm: number;
  readonly turnBackTotalLengthMm: number;
  readonly buckleTurnBackTotalLengthMm: number;
  readonly shortEndBlankLengthMm: number;
  readonly lugNoseOuterRadiusMm: number;
  readonly caseRadialWallClearanceMm: number;
  readonly caseAxialLugClearanceMm: number;
  readonly skiveRetentionRatio: number;
  readonly lugNetWidthMm: number;
  readonly lugCrestTensileCapacityN: number;
  readonly lugPinBearingCapacityN: number;
  readonly lugSafetyFactor: number;
  readonly lugFitStatus: WatchStrapLugFitStatus;
  readonly lugSkiveStatus: WatchStrapLugSkiveStatus;
  readonly keeperInnerWidthMm: number;
  readonly keeperInnerHeightMm: number;
  readonly keeperInnerPerimeterMm: number;
  readonly keeperNeutralLengthMm: number;
  readonly keeperCutLengthMm: number;
  readonly keeperWidthMm: number;
  readonly keeperFitStatus: WatchStrapKeeperFitStatus;
  readonly tangLateralClearanceMm: number;
  readonly tangAxialClearanceMm: number;
  readonly buckleNetWidthMm: number;
  readonly buckleCheekWidthMm: number;
  readonly slotWidthRatio: number;
  readonly tongueSlotSafetyFactor: number;
  readonly tongueSlotStatus: WatchStrapTongueSlotStatus;
  readonly interHoleLigamentMm: number;
  readonly holeBearingStressMpa: number;
  readonly holeBearingSafetyFactor: number;
  readonly holeShearOutSafetyFactor: number;
  readonly holeNetTensionSafetyFactor: number;
  readonly governingPunchSafetyFactor: number;
  readonly punchFatigueStatus: WatchStrapPunchFatigueStatus;
  readonly co2LaserSafe: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface WatchStrapHardwarePatternSetResult {
  readonly evaluation: WatchStrapHardwareSkiveResult;
  readonly patterns: readonly [LeatherPattern2D, LeatherPattern2D];
  readonly totalCuttingRuleMm: number;
  readonly overlay3D: Float32Array;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface WatchStrapBombeWorkbenchInput {
  readonly mode: WatchStrapBombeWorkbenchMode;
  readonly bombe?: WatchStrapBombeTaperInput | undefined;
  readonly hardware?: WatchStrapHardwareSkiveInput | undefined;
}

export interface WatchStrapBombeWorkbenchResult {
  readonly mode: WatchStrapBombeWorkbenchMode;
  readonly title: string;
  readonly bombe: WatchStrapBombeTaperResult | null;
  readonly hardware: WatchStrapHardwareSkiveResult | null;
  readonly patterns: readonly LeatherPattern2D[];
  readonly totalCuttingRuleMm: number;
  readonly overlay3D: Float32Array;
  readonly co2LaserBlocked: boolean;
  readonly passed: boolean;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export function evaluateWatchStrapHardwareSkive(
  input?: WatchStrapHardwareSkiveInput,
): WatchStrapHardwareSkiveResult;

export function buildWatchStrapHardwarePatternSet(
  input?: WatchStrapHardwareSkiveInput,
): WatchStrapHardwarePatternSetResult;

export function buildWatchStrapHardwareOverlay3D(
  evaluation: WatchStrapHardwareSkiveResult,
): Float32Array;

export function buildWatchStrapBombeWorkbench(
  input: WatchStrapBombeWorkbenchInput,
): WatchStrapBombeWorkbenchResult;

export function renderWatchStrapWorkbenchMarkdown(
  result: Omit<WatchStrapBombeWorkbenchResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;

export function serializeWatchStrapWorkbenchJson(
  result: Omit<WatchStrapBombeWorkbenchResult, 'calculationSheetMarkdown' | 'reportJson'>,
): string;
```

---

### 3.3 Undo/Redo, Worker Execution & Persistence Model

- **Zero-Mutation Evaluation & Determinism:** Both `evaluateWatchStrapBombeTaper` and `evaluateWatchStrapHardwareSkive` (and `buildWatchStrapBombeWorkbench`) are 100% pure deterministic functions with zero shared mutable module state, zero wall-clock timestamps, zero RNG calls, and zero OCCT WASM allocations (`getActiveShapeCount() === 0`).
- **Worker & Undo/Redo Boundary:**
  - Invoked strictly off-thread inside `packages/app/src/worker/cad.worker.ts` under the existing `BUILD_LEATHER_PATTERN` `WorkerRequest` (`52 -> 52` unchanged RPCs).
  - Because leather bench generation does not mutate the 3D B-Rep Feature Tree (`DocumentState`), it requires zero undo-stack surgery and keeps multi-step 3D document undo/redo 100% deterministic; parameter-driven regeneration simply re-dispatches `BUILD_LEATHER_PATTERN` with the updated `LeatherWatchStrapBombeRequestParams`, atomically updating `cachedStudioPatterns`, `cachedActive2DDocument`, `svgPreview`, and `studio.leatherPattern.watchStrapBombeReport`.
  - When a 3D wireframe overlay `Float32Array` is transferred across the Worker boundary, it is transferred zero-copy via `Transferable` (`overlay3D.buffer`), leaving zero dangling allocations (`P-13 = 0`).

---

### 3.4 Exact Full-Stack Integration Contract (`52 -> 52` RPCs, `10` Controls = `OR-14` `818 -> 828` / `33`, `5` Linear Inputs `0.000 µm` Parity, `Q-01` `127 -> 129`)

#### A. Additive Worker Protocol (`packages/app/src/worker/protocol.ts`, `52 -> 52` Unchanged Variants)

- Append `| 'watchstrap-bombe-bench'` to `LeatherStudioTemplateKind` at `L218`.
- Add `LeatherWatchStrapBombeRequestParams` and `LeatherWatchStrapBombeReportSummary` right after `L481`:
  ```ts
  export interface LeatherWatchStrapBombeRequestParams {
    readonly mode: WatchStrapBombeWorkbenchMode;
    readonly presetId?: WatchStrapPresetId | undefined;
    readonly liningMaterialId?: WatchStrapPlyMaterialId | undefined;
    readonly springBarPresetId?: SpringBarPresetId | undefined;
    readonly bombeProfile?: WatchStrapBombeCrownProfile | undefined;
    readonly gluingMode?: WatchStrapGluingMode | undefined;
    readonly coreThicknessMm?: number | undefined;
    readonly wristBendRadiusMm?: number | null | undefined;
    readonly skivedFoldThicknessMm?: number | undefined;
    readonly caseLugHoleToWallGapMm?: number | undefined;
    readonly adjustmentHolePitchMm?: number | undefined;
    readonly wristDesignTensionN?: number | undefined;
    readonly caseLugOpeningMm?: number | undefined;
    readonly keeperStackClearanceMm?: number | undefined;
    readonly tongueSlotWidthMm?: number | undefined;
    readonly coreWidthRatio?: number | undefined;
    readonly customOuterShellModulusMpa?: number | undefined;
    readonly leatherTensileStrengthMpa?: number | undefined;
  }
  ```
- `LeatherWatchStrapBombeReportSummary` carries: `mode`, `patternCount`, `passed`, `co2LaserBlocked`, `totalCuttingRuleMm`, `bombeSourceTag`, `hardwareSourceTag`, `bombeDrapeDeltaWidthMm`, `compensatedShellCutWidthLugMm`, `effectiveNeutralAxisK`, `liningShortenDeltaMm`, `outerGrainTensileStrainPct`, `crownStitchStatus`, `creaseClearanceStatus`, `wristBendStatus`, `turnBackTotalLengthMm`, `caseRadialWallClearanceMm`, `caseAxialLugClearanceMm`, `lugSafetyFactor`, `lugFitStatus`, `lugSkiveStatus`, `keeperCutLengthMm`, `keeperFitStatus`, `tongueSlotStatus`, `interHoleLigamentMm`, `governingPunchSafetyFactor`, `punchFatigueStatus`, `warnings`, `calculationSheetMarkdown`, `reportJson`.
- Add `readonly watchStrapBombe?: LeatherWatchStrapBombeRequestParams | undefined;` to `LeatherPatternRequestParams` (`L500`) and `readonly watchStrapBombeReport?: LeatherWatchStrapBombeReportSummary | undefined;` to `LeatherPatternResultPayload` (`L526`).

#### B. Contextual `[hidden]` `StudioDrawer` Controls & Strict 1-to-1 `OR-14` Bijection (`818 -> 828`, `33` Prefixes)

Mount `this.#watchStrapBombeControlsBox` (`className: 'studio-specialty-box'`, `testId: 'leather-watchstrap-controls'`, `hidden = true`) strictly after `this.#closureControlsBox` (`studio-drawer.ts:1066`). Every single interactive DOM element inside `leather-watchstrap-controls` is enumerated below (`10` controls = exact `+10` `OR-14` entries, category `'Surfacing & Leather'`, `0` `M*` jargon, lexicographically sorted):

| # | Exact `data-testid` / `OR-14` Key | Control Type | Default & Source (`shop-catalogs-v1.json` or `mm`/`N`) | Linear Unit Parity (`0.000 µm`)? |
| :---: | :--- | :--- | :--- | :---: |
| 1 | `leather-ws-mode` | `<select>` | `'full-watchstrap-workbench'` (`uiSelectOptions['leather-ws-mode']`: `full-watchstrap-workbench`, `bombe-taper-wrist-curve`, `springbar-skive-buckle`) | N/A |
| 2 | `leather-ws-preset` | `<select>` | `'dress-20-18'` (`uiSelectOptions['leather-ws-preset']`: `dress-20-18`, `dress-18-16`, `sport-20-16`, `tool-22-20`, `pilot-24-22`) | N/A |
| 3 | `leather-ws-lining-mat` | `<select>` | `'vegtan-calf-lining'` (`uiSelectOptions['leather-ws-lining-mat']`: `vegtan-calf-lining`, `zermatt-chrome-lining`) | N/A |
| 4 | `leather-ws-springbar` | `<select>` | `'std-1.8mm'` (`uiSelectOptions['leather-ws-springbar']`: `std-1.5mm`, `std-1.8mm`, `heavy-2.0mm`, `qr-1.8mm-tube`) | N/A |
| 5 | `leather-ws-core-height-mm` | `<input type="number">` | `1.8` mm (`min="0"`, `step="any"`; `0` = flat unpadded strap) | **YES** (`#wsCoreHeightMm`) |
| 6 | `leather-ws-wrist-radius-mm` | `<input type="number">` | `32.0` mm (`min="0"`, `step="any"`; `0` = flat uncurved strap) | **YES** (`#wsWristRadiusMm`) |
| 7 | `leather-ws-skive-mm` | `<input type="number">` | `0.85` mm (`min="0.001"`, `step="any"`) | **YES** (`#wsSkiveMm`) |
| 8 | `leather-ws-case-gap-mm` | `<input type="number">` | `2.75` mm (`min="0.001"`, `step="any"`) | **YES** (`#wsCaseGapMm`) |
| 9 | `leather-ws-hole-pitch-mm` | `<input type="number">` | `6.5` mm (`min="0.001"`, `step="any"`) | **YES** (`#wsHolePitchMm`) |
| 10 | `leather-ws-tension-n` | `<input type="number">` | `25` N (`min="1"`, `max="500"`, `step="1"`) | N/A (Force `N`) |

- Non-interactive display elements inside `leather-watchstrap-controls`: `leather-ws-metrics` (`<div>`, `hiddenEl`), `leather-ws-sheet-pre` (`<pre>`, `createPreBox`).
- `shop-catalogs-v1.json` additions (`+0 B` prod JS): append `{ value: 'watchstrap-bombe-bench', label: 'Watch-Strap Bombé Taper, Spring-Bar & Skive Bench' }` to `uiSelectOptions['leather-template-select']` + add `4` `uiSelectOptions` keys (`leather-ws-mode`, `leather-ws-preset`, `leather-ws-lining-mat`, `leather-ws-springbar`), followed by mandatory two-pass `chunkCopyBlocks{Main,Worker}` refresh!
- Note on preset-coupling in `buildLeatherWatchStrapBombeForWorker`: when `presetId` is supplied (e.g. `'tool-22-20'`), `hardware` inherits that preset's `lugWidthMm`, `buckleWidthMm`, `shortEndLengthMm`, `totalLugThicknessMm = shell + core + lining`, and `bucklePresetId` (`'tool-pre-v-3.5mm'` for `tool-22-20`/`pilot-24-22`, `'dress-tang-2.0mm'` for dress/sport) unless explicitly overridden in `params.watchStrapBombe`!

---

## 4. Exact Governing Equations, Standards, Machine Specs & Dual-Runtime Verified Canonical IEEE-754 Fixture Tables

### 4.1 `EQ-LEATH-020` — Watch-Strap Padded Bombé Taper, Crown Drape & Curved-Wrist Neutral-Axis Lining Differential

#### Static Catalog Values (`WATCH_STRAP_PRESET_CATALOG` & `WATCH_STRAP_PLY_MATERIAL_CATALOG`)

| Preset ID | Lug / Buckle (`mm`) | Long / Short (`mm`) | Taper Zone `[x_0, x_1]` (`mm`) | Tip | Spring Bar | Shell / Core / Lining (`mm`) | Stitch / Crease (`mm`) | Pitch (`mm`) | Holes @ Pitch |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `dress-20-18` | `20.0 / 18.0` | `115.0 / 75.0` | `[12.0, 82.0]` | `pointed` | `std-1.8mm` | `1.2 / 1.8 / 0.9` | `2.2 / 1.0` | `2.70` | `6 @ 6.5` |
| `dress-18-16` | `18.0 / 16.0` | `115.0 / 75.0` | `[10.0, 78.0]` | `pointed` | `std-1.5mm` | `1.1 / 1.4 / 0.8` | `2.0 / 0.9` | `2.70` | `6 @ 6.0` |
| `sport-20-16` | `20.0 / 16.0` | `115.0 / 75.0` | `[12.0, 80.0]` | `pointed` | `std-1.8mm` | `1.2 / 2.0 / 0.9` | `2.2 / 1.0` | `3.00` | `6 @ 6.5` |
| `tool-22-20` | `22.0 / 20.0` | `120.0 / 75.0` | `[14.0, 88.0]` | `round` | `heavy-2.0mm` | `1.5 / 2.2 / 1.1` | `2.6 / 1.2` | `3.38` | `7 @ 7.0` |
| `pilot-24-22` | `24.0 / 22.0` | `125.0 / 80.0` | `[15.0, 95.0]` | `square` | `heavy-2.0mm` | `1.6 / 2.4 / 1.2` | `2.8 / 1.2` | `3.85` | `7 @ 7.0` |

| Material ID | Elastic Modulus $E$ (`MPa`) | Tensile $\sigma_u$ (`MPa`) | Bearing $\sigma_{b,\text{allow}}$ (`MPa`) | Grain Warn / Fail (`%`) | CO₂ Laser Safe (`DFM-L04`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `vegtan-bridle-shell` | `55.0` | `24.0` | `12.0` | `12.0 / 18.0` | `true` |
| `box-calf-shell` | `35.0` | `20.0` | `10.0` | `14.0 / 20.0` | `true` |
| `vegtan-skived-core` | `48.0` | `22.0` | `11.0` | `14.0 / 22.0` | `true` |
| `salpa-bonded-core` | `28.0` | `12.0` | `8.0` | `15.0 / 22.0` | `true` |
| `poron-foam-core` | `1.8` | `2.5` | `1.5` | `30.0 / 50.0` | **`false` (`DFM-L04`)** |
| `vegtan-calf-lining` | `32.0` | `18.0` | `9.5` | `14.0 / 20.0` | `true` |
| `zermatt-chrome-lining` | `18.0` | `16.0` | `8.5` | `16.0 / 24.0` | **`false` (`DFM-L04`)** |

#### Governing Equations (`EQ-LEATH-020`)

1. **Tapered Width Profile & Crown-to-Stitch / Crease Clearances (`Trap L23`):**
   $$W(x) = \begin{cases} W_{\text{lug}} & x \le x_0 \\ W_{\text{lug}} - (W_{\text{lug}} - W_{\text{buckle}})\,\dfrac{x - x_0}{x_1 - x_0} & x_0 < x < x_1 \\ W_{\text{buckle}} & x \ge x_1 \end{cases}, \qquad \alpha_{\text{taper}} = \operatorname{atan2}\!\left(\frac{W_{\text{lug}} - W_{\text{buckle}}}{2},\; x_1 - x_0\right)\cdot\frac{180}{\pi}$$
   $$W_{\text{corridor}} = W_{\text{lug}} - 2 m_{\text{stitch}}, \qquad c_{\text{core}} = \begin{cases} W_{\text{lug}}\rho_{\text{core}} & h_{\text{core}} > 0 \\ 0 & h_{\text{core}} = 0 \end{cases}, \qquad c_{\text{stitch,core}} = \frac{W_{\text{corridor}} - c_{\text{core}}}{2}, \qquad c_{\text{crease,stitch}} = m_{\text{stitch}} - m_{\text{crease}}$$
2. **Exact Transverse Bombé Crown Drape Expansion $\Delta W_{\text{bombé}}$:**
   - **Flat ($h_{\text{core}} = 0$):** $L_{\text{drape}} = 0$, $\Delta W_{\text{bombé}} = 0$, $\beta_{\text{bevel}} = 0^\circ$.
   - **Trapezoidal ($h_{\text{core}} > 0$, $2 b_{\text{ramp}} < c_{\text{core}}$):**
     $$L_{\text{drape}} = (c_{\text{core}} - 2 b_{\text{ramp}}) + 2\sqrt{b_{\text{ramp}}^2 + h_{\text{core}}^2}, \qquad \Delta W_{\text{bombé}} = L_{\text{drape}} - c_{\text{core}} = 2\left(\sqrt{b_{\text{ramp}}^2 + h_{\text{core}}^2} - b_{\text{ramp}}\right), \qquad \beta_{\text{bevel}} = \operatorname{atan2}(h_{\text{core}}, b_{\text{ramp}})\frac{180}{\pi}$$
   - **Elliptical Dome ($h_{\text{core}} > 0$, semi-axes $a = c_{\text{core}}/2$, $b = h_{\text{core}}$, Ramanujan II):**
     $$h_e = \frac{(a - b)^2}{(a + b)^2}, \qquad L_{\text{drape}} = \frac{\pi(a + b)}{2}\!\left(1 + \frac{3 h_e}{10 + \sqrt{4 - 3 h_e}}\right), \qquad \Delta W_{\text{bombé}} = L_{\text{drape}} - c_{\text{core}}, \qquad \beta_{\text{bevel}} = \operatorname{atan2}(h_{\text{core}}, a/2)\frac{180}{\pi}$$
   - **Compensated Flat Outer-Shell Cut Width:**
     $$W_{\text{shell,cut,lug}} = W_{\text{lug}} + \Delta W_{\text{bombé}} + 2 w_{\text{trim}}, \qquad W_{\text{shell,naive,lug}} = W_{\text{lug}} + 2 w_{\text{trim}}$$
3. **3-Layer Transformed-Section Neutral Axis & Curved-Wrist Kinematics (`Trap L24`):**
   - Ordered inner-to-outer ($y = 0$ at lining bottom, $y = T = t_1 + t_2 + t_3$ at shell top; centroids $y_1 = t_1/2$, $y_2 = t_1 + t_2/2$, $y_3 = t_1 + t_2 + t_3/2$):
     $$EA = \sum_{i} E_i t_i, \qquad y_{\text{NA}} = \frac{\sum_i E_i t_i y_i}{EA}, \qquad k_{\text{eff}} = \frac{y_{\text{NA}}}{T}, \qquad EI = \sum_i E_i\!\left(\frac{t_i^3}{12} + t_i(y_i - y_{\text{NA}})^2\right)$$
   - For $R_w > 0$ and $\theta_w = \theta_{\text{deg}}\cdot\pi/180$ ($R_{\text{NA}} = R_w + y_{\text{NA}}$; all differentials `0` when $R_w = \text{null}$):
     $$\Delta L_{\text{wrist}} = \theta_w T, \qquad \Delta L_{\text{shell}} = +\theta_w(T - y_{\text{NA}}), \qquad \Delta L_{\text{lining}} = -\theta_w y_{\text{NA}}, \qquad \Delta L_{\text{midplane}} = \theta_w(y_3 - y_1)$$
     $$\varepsilon_{\text{outer}} = \frac{T - y_{\text{NA}}}{R_{\text{NA}}}\times 100\%, \qquad \varepsilon_{\text{lining}} = -\frac{y_{\text{NA}}}{R_{\text{NA}}}\times 100\%$$
4. **Explicit Defaults, Validation Guards & Deterministic Status Thresholds (`EQ-LEATH-020`):**
   - Defaults: `presetId = 'dress-20-18'`, `bombeProfile = 'trapezoidal'`, `outerShellMaterialId = 'vegtan-bridle-shell'`, `coreMaterialId = 'vegtan-skived-core'`, `liningMaterialId = 'vegtan-calf-lining'`, `coreWidthRatio = 0.56`, `featheredSkiveRampMm = 2.2`, `wristBendRadiusMm = 32.0`, `wristWrapAngleDeg = 110.0`, `gluingMode = 'curved-mandrel'`, `trimAllowancePerSideMm = 0.5`.
   - Validation throws `WatchStrapBombeError('INVALID_WATCH_STRAP_BOMBE_PARAMS', ...)`: `lugWidthMm ∉ [12, 32]`, `buckleWidthMm ∉ [10, lugWidthMm]`, `longEndLengthMm ∉ [75, 160]`, `shortEndLengthMm ∉ [50, 110]`, `taperZoneStartMm < 0`, `taperZoneEndMm <= taperZoneStartMm || taperZoneEndMm > longEndLengthMm`, `outerShellThicknessMm <= 0`, `liningThicknessMm <= 0`, `coreThicknessMm < 0`, `coreWidthRatio ∉ (0, 0.95)`, `featheredSkiveRampMm < 0` or (`bombeProfile === 'trapezoidal' && coreThicknessMm > 0 && 2*featheredSkiveRampMm >= lugWidthMm*coreWidthRatio`), `stitchEdgeMarginMm <= 0 || stitchEdgeMarginMm >= buckleWidthMm/2`, `creaseEdgeMarginMm <= 0 || creaseEdgeMarginMm >= stitchEdgeMarginMm`, `wristBendRadiusMm !== null && wristBendRadiusMm <= 0`, `wristWrapAngleDeg ∉ (0, 180]`, `trimAllowancePerSideMm < 0`, non-positive custom moduli/strain.
   - `crownStitchStatus`: `h_core === 0 -> 'flat-ok'`; `c_stitch,core < 0 -> 'core-overlaps-stitch-fail'`; `c_stitch,core < 1.0 -> 'tight-crown-margin-warn'`; else `'ok'`.
   - `creaseClearanceStatus`: `c_crease,stitch < 0.60 -> 'crease-too-close-fail'`; `c_crease,stitch < 1.0 -> 'crease-tight-warn'`; else `'ok'`.
   - `wristBendStatus`: `R_w === null -> 'flat-ok'`; `eps_outer > grainFailPct -> 'outer-grain-crack-fail'`; `gluingMode === 'flat-glued' && |eps_lining| > 5.0 -> 'flat-glue-lining-buckle-fail'`; `eps_outer > grainWarnPct || (gluingMode === 'flat-glued' && |eps_lining| > 2.5) -> 'pre-curve-recommended-warn'`; else `'ok'`.
   - `passed`: `crownStitchStatus !== 'core-overlaps-stitch-fail' && creaseClearanceStatus !== 'crease-too-close-fail' && wristBendStatus !== 'outer-grain-crack-fail' && wristBendStatus !== 'flat-glue-lining-buckle-fail'`. (`co2LaserBlocked` is an explicit `DFM-L04` process-routing interlock that never falsifies geometric `passed` for clicker-die / drag-knife cutting.)
   - **`DFM-L04` Zero-Core Guard & `'owner-measured'` Trigger Lock *(Hamilton Reconciliation #5)*:** When `coreThicknessMm === 0` (flat unpadded strap, e.g., `BaseWS1-Flat`), `co2LaserSafe` evaluates ONLY `outerShell` and `lining` (never falsely flagging an unused `coreMaterialId`). `sourceTag` flips strictly from `'reference-default'` to `'owner-measured'` iff any of `{ customOuterShellModulusMpa, customCoreModulusMpa, customLiningModulusMpa, customOuterGrainFailStrainPct }` is defined (`!== undefined`).
   - **`OR-04` Zero-G-Code Markdown Guard *(Hamilton Reconciliation #4)*:** `renderWatchStrapBombeMarkdown()` MUST emit LF-only (`0` `\r`), zero-timestamp Markdown passing `findForbiddenCncCodeTokens(md).length === 0` (`packages/interchange/src/3d/setup-sheet.ts:249` — never emit bare `G`/`M` word-boundary tokens such as `"M1"`, `"M2"`, `"G0"`, `"G1"`).

#### Canonical IEEE-754 Fixture Table (`EQ-LEATH-020`, `12` Cases — Dual-Runtime Verified `Python 3 === Node.js`, `max |rel_delta| = 2.712971e-16`)

| Case ID | Key Input Overrides | $\Delta W_{\text{bombé}}$ (`mm`) | $W_{\text{shell,cut}}$ (`mm`) | $c_{\text{stitch,core}}$ (`mm`) | $y_{\text{NA}}$ (`mm`) | $k_{\text{eff}}$ | $\Delta L_{\text{lining}}$ (`mm`) | $\varepsilon_{\text{outer}}$ (`%`) | $\varepsilon_{\text{lining}}$ (`%`) | Statuses (`crown / crease / wrist`) | Laser / Pass / Tag |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **`BaseWS1`** | `dress-20-18` defaults | `1.285068` | `22.285068` | `2.2000` | `2.131788` | `0.546612` | `-4.092739` | `5.180543` | `-6.245756` | `ok / ok / ok` | `true / true / ref` |
| **`BaseWS1-Ellip`** | `sport-20-16`, `elliptical-dome` | `1.417677` | `22.417677` | `2.2000` | `2.234591` | `0.545022` | `-4.290107` | `5.448900` | `-6.527290` | `ok / ok / ok` | `true / true / ref` |
| **`BaseWS1-Tool`** | `tool-22-20`, `Rw=36.0` | `1.822540` | `24.822540` | `2.2400` | `2.623399` | `0.546541` | `-5.036565` | `5.635446` | `-6.792253` | `ok / ok / ok` | `true / true / ref` |
| **`BaseWS1-Flat`** | `dress-18-16`, `hCore=0`, `Rw=null` | `0.000000` | `19.000000` | `7.0000` | `1.067538` | `0.561862` | `0.000000` | `0.000000` | `0.000000` | `flat-ok / ok / flat-ok` | `true / true / ref` |
| **`BaseWS1-Cal`** | `dress-20-18`, `E_sh=62`, `E_ln=24` | `1.285068` | `22.285068` | `2.2000` | `2.251974` | `0.577429` | `-4.323479` | `4.811478` | `-6.574727` | `ok / ok / ok` | `true / true / owner` |
| **`Trap L23a`** | `dress-20-18`, `coreWidthRatio=0.82` | `1.285068` | `22.285068` | `-0.4000` | `2.131788` | `0.546612` | `-4.092739` | `5.180543` | `-6.245756` | **`core-overlaps-stitch-fail`** `/ ok / ok` | `true / false / ref` |
| **`Trap L23b`** | `dress-20-18`, `coreWidthRatio=0.72` | `1.285068` | `22.285068` | `0.6000` | `2.131788` | `0.546612` | `-4.092739` | `5.180543` | `-6.245756` | **`tight-crown-margin-warn`** `/ ok / ok` | `true / true / ref` |
| **`Trap L23c`** | `dress-20-18`, `mSt=1.8`, `mCr=1.4` | `1.285068` | `22.285068` | `2.6000` | `2.131788` | `0.546612` | `-4.092739` | `5.180543` | `-6.245756` | `ok /` **`crease-too-close-fail`** `/ ok` | `true / false / ref` |
| **`Trap L24a`** | `pilot-24-22`, `2.0/3.2/1.2`, `Rw=12` | `3.366595` | `28.366595` | `2.4800` | `3.467285` | `0.541763` | `-6.656709` | **`18.960763`** | `-22.416894` | `ok / ok /` **`outer-grain-crack-fail`** | `true / false / ref` |
| **`Trap L24b`** | `dress-20-18`, `gluingMode='flat-glued'` | `1.285068` | `22.285068` | `2.2000` | `2.131788` | `0.546612` | `-4.092739` | `5.180543` | **`-6.245756`** | `ok / ok /` **`flat-glue-lining-buckle-fail`** | `true / false / ref` |
| **`Trap L25a`** | `dress-20-18`, `zermatt-chrome-lining` | `1.285068` | `22.285068` | `2.2000` | `2.257473` | `0.578839` | `-4.334038` | `4.794652` | `-6.589725` | `ok / ok / ok` | **`false`** `/ true / ref` |
| **`Trap L25b`** | `sport-20-16`, `poron-foam-core` | `1.546427` | `22.546427` | `2.2000` | `2.548780` | `0.621654` | `-4.893307` | `4.489940` | `-7.377339` | `ok / ok / ok` | **`false`** `/ true / ref` |

- **Exact 2D Pattern Envelope (`BaseWS1`):**
  - `outerShellLongEnd`: `115.000000 × 22.285068 mm` (CCW)
  - `liningLongEnd`: `110.907261 × 20.000000 mm` (CCW, shortened by `4.092739 mm` for curved-mandrel lamination!)
  - `bombeCoreFiller`: `74.000000 × 11.200000 mm` (CCW, `coreStartX = min(8.0, taperZoneStartMm) = 8.0 mm` to `taperZoneEndMm = 82.0 mm`)

---

### 4.2 `EQ-LEATH-021` — Spring-Bar Tube Turn-Back Skive Clearance, `LG-5 <-> HG-1` Lug Fit, Keeper Loop & Tang-Buckle Tongue-Slot / Punch-Hole Ligament Fatigue

#### Static Catalog Values (`SPRING_BAR_HARDWARE_CATALOG` & `TANG_BUCKLE_HARDWARE_CATALOG`)

| Spring-Bar Preset ID | Bar Ø (`mm`) | Sleeve OD (`mm`) | QR Slot L × W (`mm`) | Default `HG-1` Radial Gap (`mm`) | Rec. Min Skive (`mm`) | Default Lap (`mm`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `std-1.5mm` | `1.50` | `0.00` | `0.00 × 0.00` | `2.40` | `0.60` | `8.5` |
| `std-1.8mm` | `1.80` | `0.00` | `0.00 × 0.00` | `2.75` | `0.65` | `9.0` |
| `heavy-2.0mm` | `2.00` | `0.00` | `0.00 × 0.00` | `3.10` | `0.75` | `10.0` |
| `qr-1.8mm-tube` | `1.80` | `2.40` | `5.20 × 1.60` | `3.20` | `0.65` | `9.5` |

| Tang-Buckle Preset ID | Tang W × T (`mm`) | Pin Ø (`mm`) | Default Hole Ø × L (`mm`) | Default Slot W Clr (`mm`) | Default Slot L (`mm`) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `dress-tang-2.0mm` | `2.0 × 1.2` | `1.6` | `2.0 × 2.8` | `0.4` | `5.5` |
| `sport-tang-2.5mm` | `2.5 × 1.5` | `1.8` | `2.2 × 3.0` | `0.5` | `6.5` |
| `tool-pre-v-3.5mm` | `3.5 × 2.0` | `2.0` | `2.6 × 3.2` | `0.5` | `7.5` |

#### Governing Equations (`EQ-LEATH-021`)

1. **Spring-Bar Tube Turn-Back Skive & `LG-5 <-> HG-1` Lug Fit (`Trap L26`):**
   $$D_{\text{pin,eff}} = \max(D_{\text{bar}}, D_{\text{sleeve}}), \qquad r_{\text{pin}} = \frac{D_{\text{pin,eff}}}{2}, \qquad L_{\text{wrap,arc}} = \pi\left(r_{\text{pin}} + k_{\text{fold}} t_{\text{skive}}\right), \qquad L_{\text{turnback}} = L_{\text{wrap,arc}} + L_{\text{lap}}$$
   $$R_{\text{nose,out}} = r_{\text{pin}} + t_{\text{skive}}, \qquad c_{\text{case,radial}} = g_{\text{lug,wall}} - R_{\text{nose,out}}, \qquad \Delta W_{\text{lug,axial}} = W_{\text{case,lug}} - W_{\text{strap,lug}}, \qquad \rho_{\text{skive}} = \frac{t_{\text{skive}}}{T_{\text{lug,total}}}$$
   $$W_{\text{lug,net}} = \max(0,\; W_{\text{strap,lug}} - L_{\text{QR,slot}}), \qquad F_{\text{cap,lug}} = \min\!\left(W_{\text{lug,net}} t_{\text{skive}} \sigma_u,\; W_{\text{lug,net}} D_{\text{pin,eff}} \sigma_{b,\text{allow}}\right), \qquad \text{SF}_{\text{lug}} = \frac{F_{\text{cap,lug}}}{F_{\text{design}}}$$
2. **Fixed & Floating Keeper-Loop Box Perimeter & Sliding Clearance (`Trap L27`):**
   $$W_{\text{keeper,in}} = W_{\text{buckle}} + c_w, \qquad H_{\text{keeper,in}} = 2 t_{\text{keeper\_station}} + c_h, \qquad P_{\text{keeper,in}} = 2\left(W_{\text{keeper,in}} + H_{\text{keeper,in}}\right)$$
   $$L_{\text{keeper,neutral}} = P_{\text{keeper,in}} + 2\pi k_{\text{fold}} t_{\text{keeper}}, \qquad L_{\text{keeper,cut}} = L_{\text{keeper,neutral}} + L_{\text{splice}}$$
3. **Tang-Buckle Tongue Slot & Adjustment-Hole Bearing / Shear-Out Ligament Fatigue (`Trap L28`):**
   $$c_{\text{tang,w}} = W_{\text{slot}} - W_{\text{tang}}, \qquad c_{\text{tang,l}} = L_{\text{slot}} - (t_{\text{tang}} + D_{\text{pin}}), \qquad W_{\text{buckle,net}} = W_{\text{buckle}} - W_{\text{slot}}, \qquad w_{\text{cheek}} = \frac{W_{\text{buckle,net}}}{2}, \qquad \rho_{\text{slot}} = \frac{W_{\text{slot}}}{W_{\text{buckle}}}$$
   $$\text{SF}_{\text{slot}} = \frac{W_{\text{buckle,net}}\, t_{\text{buckle\_fold}}\, \sigma_u}{F_{\text{design}}}, \qquad e_{\text{lig}} = \max(0,\; p_{\text{hole}} - L_{\text{hole,axial}}), \qquad \sigma_{b,\text{hole}} = \frac{F_{\text{design}}}{W_{\text{tang}}\, t_{\text{hole}}}$$
   $$\text{SF}_{\text{bear}} = \frac{\sigma_{b,\text{allow}}}{\sigma_{b,\text{hole}}}, \qquad \text{SF}_{\text{shear}} = \frac{2 e_{\text{lig}}\, t_{\text{hole}}\, \tau_{\text{leather}}}{F_{\text{design}}}, \qquad \text{SF}_{\text{net\_hole}} = \frac{(W_{\text{buckle}} - d_{\text{hole}})\, t_{\text{hole}}\, \sigma_u}{F_{\text{design}}}, \qquad \text{SF}_{\text{punch}} = \min(\text{SF}_{\text{bear}}, \text{SF}_{\text{shear}}, \text{SF}_{\text{net\_hole}})$$
   - Unfolded short-end blank length: $L_{\text{short,blank}} = L_{\text{turnback}} + L_{\text{short}} + \left[\pi(D_{\text{pin}}/2 + k_{\text{fold}} t_{\text{buckle\_fold}}) + L_{\text{lap}}\right]$ (`100.744026 × 20.000000 mm` for `BaseWS2`).
4. **Explicit Defaults, Validation Guards & Deterministic Status Thresholds (`EQ-LEATH-021`):**
   - Defaults: `lugWidthMm = 20.0`, `caseLugOpeningMm = lugWidthMm + 0.30`, `buckleWidthMm = 18.0`, `shortEndLengthMm = 75.0`, `springBarPresetId = 'std-1.8mm'`, `bucklePresetId = 'dress-tang-2.0mm'`, `totalLugThicknessMm = 3.9`, `skivedFoldThicknessMm = 0.85`, `buckleFoldThicknessMm = 0.85`, `turnBackNeutralAxisK = 0.45`, `wristDesignTensionN = 25.0`, `leatherTensileStrengthMpa = 24.0`, `leatherAllowableBearingMpa = 12.0`, `leatherShearStrengthMpa = 10.0`, `strapThicknessAtKeeperMm = 2.4`, `keeperLeatherThicknessMm = 1.2`, `keeperWidthMm = 7.0`, `keeperStackClearanceMm = 0.70`, `keeperWidthClearanceMm = 0.80`, `keeperSpliceAllowanceMm = 6.0`, `strapThicknessAtHolesMm = 2.4`, `adjustmentHoleCount = 6`, `adjustmentHolePitchMm = 6.5`, `materialLabel = 'W&C Veg-Tan Bridle'`.
   - Validation throws `WatchStrapBombeError('INVALID_WATCH_STRAP_HARDWARE_PARAMS', ...)`: non-positive linear/strength/load inputs, `lugWidthMm ∉ [12, 32]`, `buckleWidthMm ∉ [10, lugWidthMm]`, `tubeSleeveOuterDiameterMm > 0 && tubeSleeveOuterDiameterMm <= springBarDiameterMm`, `quickReleaseSlotLengthMm < 0 || quickReleaseSlotLengthMm >= lugWidthMm`, `skivedFoldThicknessMm > totalLugThicknessMm`, `turnBackNeutralAxisK ∉ [0.35, 0.55]`, `tongueSlotWidthMm >= buckleWidthMm`, `tongueSlotLengthMm < tongueSlotWidthMm`, `adjustmentHoleDiameterMm >= buckleWidthMm`, `adjustmentHoleSlotLengthMm < adjustmentHoleDiameterMm`, `adjustmentHoleCount` non-integer or `∉ [3, 10]`, negative clearances/splice.
   - `lugFitStatus`: `c_case,radial < 0 -> 'case-wall-rub-fail'`; `deltaW_lug,axial < 0 -> 'lug-width-jam-fail'`; `deltaW_lug,axial > 0.60 -> 'lug-axial-slop-warn'`; `c_case,radial < 0.25 || deltaW_lug,axial < 0.15 -> 'lug-tight-fit-warn'`; else `'ok'`.
   - `lugSkiveStatus`: `t_skive < 0.45 || SF_lug < 1.5 -> 'lug-skive-tearout-fail'`; `t_skive < 0.60 || rho_skive < 0.15 || SF_lug < 2.5 -> 'lug-skive-thin-warn'`; else `'ok'`.
   - `keeperFitStatus`: `c_h < 0.25 || c_w < 0.30 -> 'keeper-bind-fail'`; `c_h > 2.00 || c_w > 2.20 -> 'keeper-loose-slip-fail'`; `c_h < 0.45 || c_w < 0.50 || c_h > 1.40 || c_w > 1.60 -> 'keeper-fit-marginal-warn'`; else `'ok'`.
   - `tongueSlotStatus`: `c_tang,w < 0.15 || c_tang,l < 0.50 -> 'tang-slot-jam-fail'`; `w_cheek < 4.0 || rho_slot > 0.35 || SF_slot < 1.5 -> 'slot-cheek-tearout-fail'`; `c_tang,w < 0.30 || w_cheek < 5.5 || SF_slot < 2.5 -> 'slot-marginal-warn'`; else `'ok'`.
   - `punchFatigueStatus`: `e_lig < 2.5 || SF_shear < 1.5 || SF_bear < 1.2 || SF_net_hole < 1.5 -> 'hole-ligament-tearout-fail'`; `e_lig < 3.5 || SF_punch < 2.2 -> 'hole-fatigue-warn'`; else `'ok'`.
   - `passed`: true iff none of the `5` status fields is a `*-fail` variant.
   - **`'owner-measured'` Trigger Lock *(Hamilton Reconciliation #5)*:** `sourceTag` flips strictly from `'reference-default'` to `'owner-measured'` iff any of `{ leatherTensileStrengthMpa, leatherAllowableBearingMpa, leatherShearStrengthMpa, springBarDiameterMm, tubeSleeveOuterDiameterMm, tangWidthMm, tangThicknessMm, bucklePinDiameterMm }` is defined (`!== undefined`).
   - **`OR-04` Zero-G-Code Markdown Guard *(Hamilton Reconciliation #4)*:** `renderWatchStrapWorkbenchMarkdown()` MUST emit LF-only (`0` `\r`), zero-timestamp Markdown passing `findForbiddenCncCodeTokens(md).length === 0` (`packages/interchange/src/3d/setup-sheet.ts:249` — never emit bare `G`/`M` word-boundary tokens such as `"M1"`, `"M2"`, `"G0"`, `"G1"`).

#### Canonical IEEE-754 Fixture Table (`EQ-LEATH-021`, `12` Cases — Dual-Runtime Verified `Python 3 === Node.js`, `max |rel_delta| = 2.712971e-16`)

| Case ID | Key Input Overrides | $L_{\text{turnback}}$ (`mm`) | $c_{\text{radial}}$ / $\Delta W_{\text{ax}}$ (`mm`) | $\text{SF}_{\text{lug}}$ | $L_{\text{keeper,cut}}$ (`mm`) | $\text{SF}_{\text{slot}}$ | $e_{\text{lig}}$ (`mm`) | $\text{SF}_{\text{shear}}$ / $\text{SF}_{\text{punch}}$ | Tripped Status (all others `'ok'`) | Pass / Tag |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :---: |
| **`BaseWS2`** | `std-1.8mm`, `dress-tang-2.0mm`, `25 N` | `13.029093` | `1.0000 / 0.3000` | `16.320000` | `57.992920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | None (`5/5 ok`) | `true / ref` |
| **`BaseWS2-QR`** | `qr-1.8mm-tube` (`Ø2.40` sleeve, `5.2` QR) | `14.471570` | `1.1500 / 0.3000` | `12.076800` | `57.992920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | None (`5/5 ok`) | `true / ref` |
| **`BaseWS2-Tool`** *(Rec. #1 explicit)* | `lugWidthMm: 22.0, caseLugOpeningMm: 22.35, buckleWidthMm: 20.0, springBarPresetId: 'heavy-2.0mm', bucklePresetId: 'tool-pre-v-3.5mm', totalLugThicknessMm: 4.8, skivedFoldThicknessMm: 1.0, buckleFoldThicknessMm: 1.0, strapThicknessAtKeeperMm: 3.2, strapThicknessAtHolesMm: 3.2, adjustmentHolePitchMm: 7.0, wristDesignTensionN: 50.0` | `14.555309` | `1.1000 / 0.3500` | `10.560000` | `65.192920` | `7.680000` | `3.8000` | `4.864000 / 2.688000` | None (`5/5 ok`) | `true / ref` |
| **`BaseWS2-Cal`** | `BaseWS2` + $\sigma_u=28$, $\tau=12$ MPa | `13.029093` | `1.0000 / 0.3000` | `17.280000` | `57.992920` | `14.851200` | `3.7000` | `8.524800 / 2.304000` | None (`5/5 ok`) | `true / owner` |
| **`Trap L26a`** | `caseLugHoleToWallGapMm=1.65` | `13.029093` | **`-0.1000`** `/ 0.3000` | `16.320000` | `57.992920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | **`lugFit=case-wall-rub-fail`** | `false / ref` |
| **`Trap L26b`** | `lugWidthMm=20.2`, `caseLugOpeningMm=20.0` | `13.029093` | `1.0000 /` **`-0.2000`** | `16.483200` | `57.992920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | **`lugFit=lug-width-jam-fail`** | `false / ref` |
| **`Trap L26c`** | `qr-1.8mm-tube`, `skivedFoldThicknessMm=0.30` | `13.694026` | `1.7000 / 0.3000` | `4.262400` | `57.992920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | **`lugSkive=lug-skive-tearout-fail`** | `false / ref` |
| **`Trap L27a`** | `keeperStackClearanceMm=0.15` | `13.029093` | `1.0000 / 0.3000` | `16.320000` | `56.892920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | **`keeper=keeper-bind-fail`** | `false / ref` |
| **`Trap L27b`** | `keeperStackClearanceMm=2.40` | `13.029093` | `1.0000 / 0.3000` | `16.320000` | `61.392920` | `12.729600` | `3.7000` | `7.104000 / 2.304000` | **`keeper=keeper-loose-slip-fail`** | `false / ref` |
| **`Trap L28a`** | `tongueSlotWidthMm=2.05` (`c_w=0.05`) | `13.029093` | `1.0000 / 0.3000` | `16.320000` | `57.992920` | `13.015200` | `3.7000` | `7.104000 / 2.304000` | **`slot=tang-slot-jam-fail`** | `false / ref` |
| **`Trap L28b`** | `18/12`, `tool-pre-v-3.5mm`, `slotW=4.5`, `p=7.0` | `13.029093` | `1.0000 / 0.3000` | `14.688000` | `45.992920` | `6.120000` | `3.8000` | `7.296000 / 4.032000` | **`slot=slot-cheek-tearout-fail`** | `false / ref` |
| **`Trap L28c`** | `holePitch=4.8`, `tHoles=1.5`, `F=45 N` | `13.029093` | `1.0000 / 0.3000` | `9.066667` | `57.992920` | `7.072000` | **`2.0000`** | **`1.333333 / 0.800000`** | **`punch=hole-ligament-tearout-fail`** | `false / ref` |

- **Exact 2D Pattern Envelopes (`BaseWS2`):**
  - `shortEndBucklePiece`: `100.744026 × 20.000000 mm` (CCW outer + CW oblong tang-slot `5.500000 × 2.400000 mm` at buckle fold)
  - `keeperLoopBlank`: `57.992920 × 7.000000 mm` (CCW outer + `4` box-fold creases + `6.0 mm` splice skive zone)

---

## 5. Golden Verification Strategy & Exact Tolerances

1. **Pure-TS Unit & Mutation Gate (Phase 36A Track B -> Phase 36B Track C):**
   - `packages/leather/tests/watchstrap/{bombe-taper-wrist-curve,springbar-skive-buckle}.test.ts` lock ALL `24` canonical IEEE-754 fixtures (incl. `BaseWS2-Tool` explicit input vector per Rec. #1) to **`<= 1e-6` (`toBeCloseTo(..., 5)` / `6`)**, verify `'reference-default' -> 'owner-measured'` trigger sets & `coreThicknessMm === 0` `DFM-L04` guard (Rec. #5), test every `WatchStrapBombeError` guard, verify exact 2D CCW/CW winding & bounding boxes (`<= 1e-4 mm`), verify 3D `Float32Array` non-empty finite coordinates, verify **`findForbiddenCncCodeTokens === []` (`OR-04`, Rec. #4) on BOTH `renderWatchStrapBombeMarkdown()` and `renderWatchStrapWorkbenchMarkdown()`** and `K-08 3×` LF-only SHA-256 byte-identity, and achieve **`>= 92%` V8 lines** & **`>= 80%` local StrykerJS** on BOTH new shards (`leather-watchstrap-bombe`, `leather-watchstrap-hardware`), advancing global `Q-01` from **`127 -> 129` shards (`139 -> 141` pure modules)** while holding `@sjcad/leather` at `break: 48` during expansion.
2. **Full-Stack Worker, Metrology & Tier-1 Export Verification (`packages/app/tests/w36-leather-watchstrap-bombe-skive.test.ts`):**
   - Locks `52 -> 52` `WorkerRequest` count, Single-Side Worker Guard (`0` runtime domain imports in `StudioDrawer`/`main.ts`), `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`/`styles.css`, exact `OR-14` **`828` entries / `33` prefixes** (lexicographic, `'Surfacing & Leather'`, `0` `M*` jargon), **`0.000 µm` (`<= 1e-12 mm`) `mm <-> in <-> um <-> mm` round-trip parity** across all `5` linear inputs, 1:1 LightBurn SVG + `AC1015`/`AC1009` DXF (`auditDxf` `0` errors, `$INSUNITS = 4`, `$MEASUREMENT = 1`, exact span `<= 1e-4 mm`) + `OR-02`/`OR-11` zero-kerf Clicker-Die DXF (`kerfEnforcedMm === 0`, `unknown_factor` Zero-Fabrication default, Herman Schwabe `20T`/`40T` check when factor supplied) + HPGL (`0` back-plot errors) + `L-04` Hide Nesting (`0` overlap) + `K-08 3×` byte-identity (`P-13 = 0`).
3. **Platform & Science Manual Executable Audit (`OR-18`, `95 -> 97` `EQ-*`, `"1.25.0"`):**
   - Append §9 (`EQ-LEATH-020` & `EQ-LEATH-021`) to `docs/manual/03-leathercraft-and-surface-unrolling.md`, append `Trap L23`–`Trap L28` to `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (`L97`) and sync §3 counts (`L105, L108`), update `docs/manual/README.md`, bump `docs/manual/formula-registry.json` (`"1.25.0"`, `97` formulas, preserving `"adr"`), and add executable audit tests in `packages/app/tests/manual-science-audit.test.ts` (`34 -> 35` passing tests) + zero-CDN offline `dist/manual.html`.
4. **Playwright E2E (`66 -> 67` across `44 -> 45` `.spec.ts` files) & Layer 2 Visual Regression (`Q-05` Script `39`, `163 -> 167`):**
   - `packages/app/e2e/w36-leather-watchstrap-bombe-skive.spec.ts`: opens `StudioDrawer` -> Leather tab -> selects `'watchstrap-bombe-bench'`, runs default `BaseWS1+BaseWS2` PASS, switches to `zermatt-chrome-lining` (`DFM-L04` CO₂ laser block), triggers `Trap L26a` (`case-gap = 1.65` -> `case-wall-rub-fail`) & `Trap L28c` (`hole-pitch = 4.8` -> `hole-ligament-tearout-fail`), verifies `mm -> in -> µm -> mm` unit parity and `0` console/page/WebGL errors.
   - `packages/app/e2e/hover-help.spec.ts`: adds `'watchstrap-bombe-bench'` sweep right after `'closure-handle-anchor'` (`L141-144`) verifying `100%` live-DOM `OR-14` coverage.
   - `packages/app/handson/scripts/39-w36-leather-watchstrap-bombe-skive.handson.ts` + `docs/handson/scripts/39-w36-leather-watchstrap-bombe-skive.md`: `4` deterministic screenshots (`39-01`..`39-04`, `4/4 PROVED_FAIL` negative controls, `0` hooks, `0` errors, **`38/38` historical golden dirs `01`–`38` strictly untouched**).

---

## 6. Risks, Mitigations & Proposed `ADR 048` Outline

| # | Risk | Mitigation Locked in Wave 36 |
| :---: | :--- | :--- |
| 1 | **`P-18` App JS (`488,477 B`) & Worker Catalog Watch (`1,118,489 B > 1,115,000 B`)** | Mandatory Sequential Stage 0A (`W36-R1a` `107 -> 112` before `knowledge-pack-vite-plugin.ts:1481`, harmonized `worker 1,150 -> 1,200 KB` at `w12:2631, 2648`, held `canonical <= 1,650 KB` & `main <= 650 KB`, enforced Stage 0A `worker <= 1,140 KB` checkpoint, `NO STAGE 0B` per `A32` Rec. #2) MUST merge before Phase 36B Track C. All `4` new `<select>`s offload into `shop-catalogs-v1.json` (`+0 B` JS), and all `4` new domain catalogs are zero-init-deref `Object.freeze` (harvestable in Wave 37 `W37-R1a`). |
| 2 | **Cross-Wave Regression in `studio-drawer.ts` or `w35-assembly-bearing-l10h-preload.test.ts`** | Preserve `studio-drawer.ts:2099-2110` (`isProd`/`isForm`/`isClosure`) verbatim, mount `#watchStrapBombeControlsBox` strictly after `#closureControlsBox`, and relax `w35-assembly-bearing-l10h-preload.test.ts:213` (`toHaveLength(818)` -> `toBeGreaterThanOrEqual(818)`). |
| 3 | **`Q-01` Mutation Timeout or Floor Regression During `@sjcad/leather` Expansion** | Hold `@sjcad/leather` double-locked at `break: 48` during `25 -> 27` shard expansion; keep both new modules strictly `<= 520 LOC` with single-mode trap tests (`>= 80%` local Stryker); lock Track A's `@sjcad/assembly` upward ratchet strictly at **`67% -> 69%` (`+2 pp`, `60/50/48/70/69/51`, `M/TO = 3.06×`, `w11:544, 1501, 1618-1619, 1635` per `A32` Rec. #3)**. |
| 4 | **`DFM-L04` False Geometric Failure on Luxury Chrome-Tan Zermatt Lining** | Separate `co2LaserBlocked` (process-routing interlock directing to clicker-die / drag-knife) from geometric `passed` — matching Wave 32 `EQ-LEATH-018`/`019` — and guard `coreThicknessMm === 0` so flat unpadded straps evaluate only `outerShell` and `lining` (Rec. #5). |

### Proposed `ADR 048` Outline (for `@adams`)
1. **Context & Live `v1.24.0` (`ccb746f`) Baseline** (`488,477 B` `P-18`, `1,118,489 B` Worker Catalog Watch, `127/127` `Q-01` live CI `50500324217`, `12`-group `Q-04` `9.91 s`, `1,519` Vitest, `66` E2E, `163` Layer 2, `818/33` `OR-14`, `95` `EQ-*`).
2. **Decision 1 — Mandatory Stage 0A (`W36-R1a` `107 -> 112` Before `L1481`, Harmonized `worker 1,150 -> 1,200 KB` at `w12:2631, 2648`, Held `canonical <= 1,650 KB` & `main <= 650 KB`, Enforced Stage 0A `worker <= 1,140 KB` Checkpoint) & `NO STAGE 0B` (`+0 B` Frozen WASM).**
3. **Decision 2 — Phase 36A Parallel Track A (`@sjcad/assembly` `Q-01` Ratchet `67% -> 69%` LOCKED [`60/50/48/70/69/51`, `w11:544, 1501, 1618-1619, 1635`], `0` Urgent Shard Splits, `Q-04` `12`-Group Hold [`0` `run-lint.mjs` edits]) || Track B (Unbarreled Pure-TS `packages/leather/src/watchstrap/` `EQ-LEATH-020` & `EQ-LEATH-021`, `0` `TS2308`, `24` Dual-Runtime IEEE-754 Fixtures + `A32` Recs `#1`/`#4`/`#5`, `+0 B` App JS).**
4. **Decision 3 — Phase 36B Track C Full-Stack Integration (`52 -> 52` RPCs, Zero-Drift `[hidden]` `StudioDrawer` Mount, `OR-14` `818 -> 828` / `33`, `5` Linear Inputs `0.000 µm` Parity, `OR-18` `95 -> 97` `"1.25.0"`, E2E `66 -> 67`, Layer 2 Script `39` `163 -> 167`, `Q-01` `127 -> 129` Shards / `139 -> 141` Pure Modules).**
5. **Consequences, Disjoint Ownership Matrix & Dual `@jay` + `@hamilton` Brief `H32` (`H32-T1..H32-T6`) Certification Gates.**
