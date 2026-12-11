# R29 — Wave 26 (`v1.15.0`) Research Specification: Option A — Leathercraft Contoured Frustum & Graded Belt/Strap Production Studio, Hardware Fastener Stackup Mechanics, Edge-Lacing & Spiral-Disc Offcut CAM, and Tannery Hide-Region Yield (`ft²`) / Zero-Fabrication Shop BOM Workbench (`EQ-LEATH-014`, `EQ-LEATH-015`, `Trap L5`–`L10`), Multi-Step `@sjcad/horology` `Q-01` Ratchet (`41% -> 55%–58%` Candidate) & `105 -> 107`-Shard Pure-TS Fleet, Proactive `Q-04` `9 -> 10` `app-src` Split Candidate, `52 -> 52` Worker RPCs, Zero-Drift UI (`28/28` Historical Goldens Untouched), `OR-14` (`724 -> 732` / `33`), and `OR-18` Manual Sync (`75 -> 77` `EQ-*`, `"1.15.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-11`
- **Target Release:** **Wave 26 (`v1.15.0`)** — branched cleanly off `origin/main` `4828c3d` (annotated tag **`v1.14.0`**, integrated code `b3865b2` + uniform version bump `7d616ef` + Stage Close PR `#214`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `leather` precision profile `5e-2 mm` B-Rep / `1e-4 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #1: Leathercraft — `LG-1`..`LG-5` + `MG-4` cast brass/stainless buckles; IN-USE Cobra Class 4, 20T & 40T Herman Schwabe clickers, Horween / Wickett & Craig / Tasman / WYNY veg-tan/veg-retan hides; `OR-01`, `OR-02`, `OR-05`, `OR-09`–`OR-14`, `OR-17`, `OR-18`)*, [`ADR 006`](../decisions/006-surfacing-and-leathercraft.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md) *(Wave 12 `OR-17` Embedded Leathercraft Knowledge Engine)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 035`](../decisions/035-wave-23-v1-12-architecture.md) *(Wave 23 Leather Specialty Construction)*, [`ADR 037`](../decisions/037-wave-25-v1-14-architecture.md) *(Wave 25 `v1.14.0` baseline)*, [`R28`](R28-wave-25-v1-14-scope.md) *(Wave 25 research template)*, `docs/knowledge/{leather/03-*,stitching-and-lacing/03..05-*}.md`, and [`2026-12-11-b3865b2-summary.json`](../benchmarks/mutation/2026-12-11-b3865b2-summary.json) *(live 2-vCPU CI `105/105` `Q-01` benchmark)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 26 `P-18` headroom audit, binary **Stage 0A / Stage 0B** verdicts, binding 6-package `Q-01` floor math, binding `Q-04` `9 -> 10` ESLint split verdict, and **Binding Brief `H22`** (`docs/analysis/A22-wave-26-p18-headroom-and-v1-15-metrology.md`). All interfaces, subfolder boundaries, and `shop-catalogs-v1.json` offloads below are **100% Stage-0A-agnostic**.
- **Status:** **READY FOR `@hamilton` (`A22` / Brief `H22`) AND `@adams` (`ADR 038` + Wave 26 Manifest & Track Briefs)**

---

## 1. Executive Recommendation & Empirical `v1.14.0` Ground-Truth Audit

### 1.1 Verified `v1.14.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w26-plan`)

Every baseline count, file path, line number, symbol export, and benchmark metric below was audited directly inside `/tmp/sjcad-w26-plan` (`HEAD = 4828c3d`, annotated tag `v1.14.0`):

| Dimension | Verified `v1.14.0` (`4828c3d` / `b3865b2` / `7d616ef`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `A-04` report-only, `4` permanent non-software `DECLARED-GAP`s); `25/25` desktop regression PASS vs `v1.13.0` (`e953436`) | `docs/handoffs/CURRENT-STATE.md:5,22` |
| **Bundle Budget (`P-18`)** | App JS **`489,478 B <= 490,000 B` Target** (`-483 B` vs `v1.13.0`; **`10,522 B` reserve** vs `500,000 B`, **ONLY `522 B` below `490,000 B` Target** across `3` `.js` assets: `cad.worker` `331,445 B`, `index` `135,160 B`, `occt-wasm` wrapper `22,873 B`; `shop-catalogs-v1.json = 1,282,285 B`, `91` top-level keys, `0` rogue `chunkCopyBlocks` keys, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch); `dist/sw.js = 2,717 B` | `docs/handoffs/CURRENT-STATE.md:17`, `docs/prompts/NEXT-CHAT.md:11` |
| **Worker Performance (`P-07`, `P-11`, `P-13`)** | `P-07 = 449.193 ms <= 475.0 ms` watch; `P-11 = 0.90 ms` (`face 0.90 ms`, `edge 0.755 ms`); `P-12 = 0.125 GB`; `P-13 = 0` leaks; `S-05 = 2.564 ms`, `S-06 = 5.756 ms` | `docs/handoffs/CURRENT-STATE.md:22` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,286 / 1,286`** Vitest (`216` files: `kernel 64/414`, `interchange 37/162`, `leather 26/149`, `horology 20/82`, `assembly 9/38`, `cam 18/108`, `app 42/333`); Combined Headless **`90.71%`** lines / `81.50%` branches / `96.01%` funcs (`@sjcad/leather 92.04%`, `@sjcad/horology 91.56%` `+1.16 pp`); `@sjcad/app` Tier-A **`94.90%`** / `86.13%` / `88.60%` | `docs/handoffs/CURRENT-STATE.md:14,19` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`56 / 56`** Playwright E2E specs; **`123 / 123`** Layer 2 hands-on steps across **`28 / 28`** scripts (`01`–`28`, Script `28` `4/4 PROVED_FAIL`, `maxDiff = 0.1596% <= 0.50%`, `27/27` historical golden dirs untouched in Wave 25) | `docs/handoffs/CURRENT-STATE.md:15-16`, `packages/app/handson/scripts/` (`28` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`589`** files / **`9`** disjoint groups (`scripts/run-lint.mjs:21-76`) in **`10.73 s`** warm (`< 10.80 s` target, Max RSS `1.515 GiB`) / **`10.99 s`** bench (`10,988 ms`, **FIRST breach of `10.80 s`!**); `#1` critical path `app-src` splits evenly **`28` (`packages/app/src/ui`) + `28` (`packages/app/src/{core,worker,viewport,...}` + 3 Vite plugins)**! | `scripts/run-lint.mjs:21-76,135`, `docs/handoffs/CURRENT-STATE.md:18` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run `48816608645` @ `b3865b2`: **`105 / 105`** PASS attempt 1, max shard **`30.20 min <= 38.0 min`** (`cam-probing-pickup`, up from `23.60 min` — explicit watch!), **`98,604`** mutants, **`0`** `RuntimeError`s, combined **`52.19%`** (`+0.49 pp`), floors **`60 / 50 / 42 / 41 / 61 / 46`**: `kernel 60.63%`, `interchange 51.66%`, **`leather 43.89%` (`19` shards, LOWEST of all 6 packages by `5.00 pp`!)**, **`horology 61.15%` (`+18.34 pp`!, `killed`-only `60.9965%`, `TO = 4` `0.1557%`)**, `assembly 62.53%`, **`cam 48.89%` (`2nd` consecutive zero-drift CI run, `killed`-only `47.94%`)** | `docs/benchmarks/mutation/2026-12-11-b3865b2-summary.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1409-1700`), incl. `BUILD_LEATHER_PATTERN` (`L1487`) -> `LEATHER_PATTERN_BUILT` (`L1781`); **`724`** `OR-14` entries / **`33`** prefixes (`41` `leather-*` entries); **`75`** `EQ-*` formulas (`EQ-LEATH-001`..`EQ-LEATH-013`), `"platformVersion": "1.14.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, **`24 / 24`** `manual:audit` (`dist/manual.html = 444,576 B`) | `packages/app/src/worker/protocol.ts:1409-1700`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json`, `packages/app/tests/manual-science-audit.test.ts:349,352` |
| **Empirical `@sjcad/leather` Unwired & Unbuilt Gap Audit (Zero Duplication Check)** | Direct AST scan of `packages/leather/src/` vs `packages/app/src/` confirmed: (1) **`computeContouredBeltArc`**, **`computeBeltBlankLayout`**, **`convertGlobalBeltSize`**, **`generateLacingPath`**, **`computeSpiralLaceDiscRadius`** (`stitch-lace-dfm.ts:693`), **`generateStructuralTack`**, **`computeHardwareBackerPatch`** all have **`0` references in `packages/app/src/`**; (2) `@sjcad/leather` has **ZERO** curved-frustum contoured belt `LeatherPattern2D` synthesizer, **ZERO** commercial full size-run parametric grading engine (`US 26–60 in` / `EU 70–130 cm`), **ZERO** hardware fastener post-length / compression stackup & strap-end tear-out mechanics (`Chicago screws`, `double-cap rivets`, `copper rivet & burr`, `Line 20/24 snaps`), **ZERO** cut-ready edge-lacing slit + `2-yard rule` splice + Archimedean spiral lace-disc offcut 2D CAM generator, and **ZERO** tannery hide-cut (`Double Bend / Single Bend / Double Shoulder / Culatta / Full Side`) strip-yield / concentric-arc interlock nesting / Zero-Fabrication shop production BOM engine! | Direct read-only audit of `packages/leather/src/{patterns,stitching}/**` & `packages/app/src/**` |

### 1.2 Executive Recommendation (One Clear Wave 26 Architecture)

**Adopt Option A — Leathercraft Contoured Frustum & Graded Belt/Strap Production Studio, Hardware Fastener Stackup Mechanics, Edge-Lacing & Spiral-Disc Offcut CAM, and Tannery Hide-Region Yield (`ft²`) / Zero-Fabrication Shop BOM Workbench (`v1.15.0`)** as Wave 26's sole flagship vertical, aligned with cross-cutting `Q-01` upward floor ratchets and proactive `Q-04` `9 -> 10` ESLint split evaluation:

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3` -> `NO STAGE 0B`) & Clean Unbarreled Subfolder Isolation (`+0 B` App JS in Track B):**
   Create two cohesive, 100% pure IEEE-754 TypeScript modules inside a new unbarreled subfolder **`packages/leather/src/production/`** (leaving `packages/leather/src/index.ts` untouched until Phase 26B Track C, mirroring Wave 24 `cam/src/workholding/` and Wave 25 `horology/src/chronometry/`):
   - **`packages/leather/src/production/contoured-grading-and-lacing.ts`** (`EQ-LEATH-014`, `Q-01` shard `leather-production-grading`):
     - **Contoured Frustum Belt 2D Pattern Synthesizer (`buildContouredBeltPattern`, `Trap L5`):** Composes `computeContouredBeltArc()` + `computeBeltBlankLayout()` (`../patterns/belt-sizing-engine.js`) to generate cut-ready concentric-arc `LeatherPattern2D` blanks with exact polar-arc station mapping $\theta(s) = -\phi/2 + s/R_c$, inner-vs-outer stitch-arc length differential tracking ($\Delta L_{\text{stitch}} = \phi(W - 2m)$, preventing `±3.7%` pitch warp!), radial buckle prong slot & sizing holes, radial tip profiles (`english-point` / `round` / `trapezoid`), and frustum inner-radius collapse guard (`R_in < 1.5 W`).
     - **Hardware Fastener Post-Length, Compression Stackup & Tear-Out Mechanics (`evaluateHardwareFastenerStackup`, `Trap L6`):** Deterministic physics for all `5` commercial fasteners (`chicago-screw`, `double-cap-rivet`, `copper-rivet-burr`, `line-24-snap`, `line-20-snap`) against compressed stack $T_{\text{comp}} = T_{\text{raw}}(1 - c_{\text{comp}})$, catching Chicago-screw bottoming-out (`L_post > T_comp - 0.3`), rivet under-clinch (`< 1.5 mm`) and post-buckling (`> 2.5 mm`), copper-rivet burr+peen length, snap stack ceilings, and strap-end tear-out / net-section tensile safety factor (composing `computeHardwareBackerPatch()` when reinforcement is required!).
     - **Edge-Lacing & Archimedean Spiral Lace-Disc Offcut 2D CAM Synthesizer (`buildLacingAndSpiralDiscPatterns`, `Trap L7`):** Composes Wave 12's unwired `generateLacingPath()` (`../stitching/generators.js`) + `computeSpiralLaceDiscRadius()` (`../stitching/stitch-lace-dfm.js:693`) to emit cut-ready laced-panel slit/punch `LeatherPattern2D` + exact `2-yard rule` (`1,828.8 mm`) working-strand splice schedule + kerf-compensated Archimedean spiral lace-disc `LeatherPattern2D` (`p_spiral = w_lace + w_kerf`) turning scrap hide corners into continuous lace!
     - **Commercial Full Size-Run Parametric Grader (`buildGradedBeltSizeRun`):** Generates `US 26–60 in` or `EU 70–130 cm` graded batches (straight OR contoured), tagging every size with cut length, `> 1016 mm` (`OR-10`) laser pass-through tiling status, fastener post check, and cutting-rule length.
   - **`packages/leather/src/production/hide-yield-and-shop-costing.ts`** (`EQ-LEATH-015`, `Q-01` shard `leather-production-yield`):
     - **Tannery Hide-Cut Region Physics (`HIDE_CUT_REGION_CATALOG`, `Trap L8`):** Imports `MM2_PER_SQ_FT` (`92,903.04 mm²/ft²`), `computePatternCuttingRuleMm`, and `evaluateMultiPlyClickerTonnage` directly from `../patterns/specialty-cutlist.js` (`0` duplication, `0` `TS2308` collisions!). Models `5` real tannery hide cuts (`double-bend`, `single-bend`, `double-shoulder`, `culatta`, `full-side`, all `sourceTag: 'reference-default'`) with anatomical spine/belly/neck exclusion margins (`full-side` `220 mm` belly exclusion!).
     - **Backbone Strip-Cut FFD & Concentric-Arc Interlock Packing (`planHideStripYield`, `Trap L9`):** Deterministic First-Fit-Decreasing spine strip bin-packing for straight graded size runs PLUS concentric-arc interlock nesting for contoured frustum belts (proving `23` vs `5` belts per Double Bend = **`4.60×` hide-yield gain** over naive AABB!), plus offcut spiral lace-disc recovery count!
     - **Zero-Fabrication Production BOM & Cost Rollup (`buildLeatherProductionBom`, `Trap L10`):** Aggregates hide order `ft²` & hides required, hardware piece BOM (with verified post-lengths!), thread/lace BOM, and `20T / 40T Herman Schwabe` clicker tonnage (`evaluateMultiPlyClickerTonnage`). Strictly enforces **Zero Fabrication**: unpriced hide emits `costStatus: 'unpriced_todo_owner'` (`null` USD); unmeasured die factor emits `tonnageStatus: 'unknown_factor'` (`null` tons); `DFM-L04` toxic-ply CO₂ laser interlock preserved. Emits `K-08 3×` byte-identical LF-only Markdown & JSON production sheets.
   - **`packages/leather/src/production/index.ts`:** Subfolder barrel ONLY during Phase 26A Track B (`+0 B` App JS!).

2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, `0.0000%` Drift on `28/28` Historical Goldens:**
   - Extend `LeatherStudioTemplateKind` (`packages/app/src/worker/protocol.ts:121-126`) with `'production-grading-lacing'`, plus strictly optional `production?: LeatherProductionRequestParams` (`L222`) and `productionReport?: LeatherProductionReportSummary` (`L240`) on existing `BUILD_LEATHER_PATTERN` (`L1487`) -> `LEATHER_PATTERN_BUILT` (`L1781`).
   - Because `packages/app/src/main.ts:2063-2085` (`runBuildLeatherPattern`) ALREADY pipes `params -> workerClient.buildLeatherPattern(params) -> studioState.leatherPattern -> studioDrawer.render(st)`, **`main.ts`, `cad-client.ts`, and `viewport/**` require `0` lines edited!**
   - Mount contextual `[hidden]` `data-testid="leather-production-controls"` right after `this.#specialtyControlsBox` (`packages/app/src/ui/studio-drawer.ts:981`), hidden unless `leather-template-select === 'production-grading-lacing'`. Automatically feeds live SVG Preview, `L-04` Hide Nesting, LightBurn `SVG`, `R12/R2000` `DXF`, Zero-Kerf Clicker-Die `DXF`, `HPGL/PLT` Knife, and `20T/40T` Multi-Die Batch Validation with **`0.0000%` drift across ALL `28/28` historical Layer 2 golden dirs (`01`–`28`)**!

3. **Maximum Strategic `Q-01` Yield (`@sjcad/leather 43.89% -> ~46.5–47.5%` + `105 -> 107` Shards) Paired With Multi-Step `@sjcad/horology` Ratchet & Proactive `Q-04` `9 -> 10` Split Evaluation:**
   - `@sjcad/leather` (`43.89%`, `42%` floor, `19` shards) is currently the **lowest mutation score of all 6 packages by `5.00 pp`**! Adding `2` high-kill-rate pure-TS shards (`leather-production-grading`, `leather-production-yield`; `>= 92%` V8 line cov, `>= 75%` local Stryker; `105 -> 107` shards, `119 -> 121` pure modules, `0` new `@anchor` splits, `0` edits to `packages/leather/vitest.stryker.config.ts`!) lifts `@sjcad/leather` toward **`~46.5–47.5%`**, unlocking a multi-step `42% -> 44%/45%` Leather ratchet in Wave 27!
   - In parallel Phase 26A Track A (pending `@hamilton` `A22` binding floor lock): ratchet **`@sjcad/horology`** sharply upward off **`61.15%` (`+18.34 pp`!, `killed`-only `60.9965%`, `M/TO = 39.51×` at `55%` / `20.25×` at `58%`)** -> candidate **`55%–58%`**; evaluate **`@sjcad/cam` `46% -> 47%`** after `2` consecutive zero-drift `48.89%` CI runs (`M/TO = 1.99×`, flagging `cam-probing-pickup` wall time `23.60 -> 30.20 min` vs `38.0 min` cap!); and evaluate proactive **`Q-04` `9 -> 10` ESLint split (`app-src -> app-src-ui [28] + app-src-core [28]`, desktop cap `<= 9`)** after `bench` crossed `10.80 s` at `10.99 s`.

4. **Stage-0A-Agnostic `P-18` Discipline:** Current `v1.14.0` App JS is **`489,478 B`** (only **`522 B`** below `490,000 B` Target). Wave 26 Option A projects **`~+3.2–5.0 KB` gross Br11 JS** (`Unverified — needs spike`, offloading all `4` new `<select>` lists + `'production-grading-lacing'` option to `shop-catalogs-v1.json` at `+0 B` prod JS). Partner with `@hamilton` (`A22`) to lock **Mandatory Sequential Stage 0A `P-18` Reclamation** (`<= 482–484 KB` entry) while preserving **`NO STAGE 0B REQUIRED` (`+0 B` frozen WASM)**.

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 26 Flagship Vertical Evaluation Matrix (All 3 Verticals Evaluated)

| Evaluation Criterion | **Option A (Vertical #1 — Leathercraft): Contoured Frustum & Graded Belt/Strap Production Studio, Hardware Fastener Stackup, Edge-Lacing / Spiral-Disc CAM & Tannery Hide-Region Yield (`ft²`) / Zero-Fabrication BOM** *(RECOMMENDED)* | **Option B (Vertical #2 — Industrial Machinery, `@sjcad/assembly`): Planar Mechanism Kinematics (Grashof 4-Bar, Crank-Slider, Radial Cam-Follower) & VDI 2230 Bolted-Joint / DIN 6885 Shaft-Keyway Torque-Deflection Bench** | **Option C (Vertical #2 — CAM, `@sjcad/cam`): Multi-Axis Adaptive Trochoidal Roughing & Rest-Machining Pencil/Scallop CAM** | **Option D (Vertical #3 — Horology, `@sjcad/horology`): Watch-Case Water-Resistance Gasket Compression & Automatic Rotor Winding / Magic-Lever Reverser Efficiency** |
| :--- | :--- | :--- | :--- | :--- |
| **Owner Vertical Priority & Rotation (`OWNER-INPUTS.md` §1)** | **#1 (`OWNER` Rank 1 — Leathercraft!)** — exact natural rotation (`W23 Leather -> W24 CAM -> W25 Horology -> W26 Leather`)! Zero native SolidWorks/Fusion competition! | #2 (`OWNER` Rank 2 — Industrial Machinery); Machinery/CAM shipped W24. | #2 (`OWNER` Rank 2); CAM JUST shipped W24 (`v1.13.0`). | #3 (`OWNER` Rank 3); Horology JUST shipped W25 (`v1.14.0`)! |
| **Day-1 Owned Shop Hardware Value (`OWNER-INPUTS.md` §2)** | **MAXIMUM (`ALL` IN-USE + Incoming Leather/Foundry Gear):** Runs day-1 on **Cobra Class 4**, **20T & 40T Herman Schwabe clickers**, **in-house cast brass/stainless buckles (`MG-4`)**, **CO₂ Laser (`1016 mm` tiling `OR-10`)**, and **Horween / Wickett & Craig / Tasman / WYNY hides (`OR-13`)**; upgrades **`LG-1`..`LG-5` + `MG-4`**! | High for `MG-2` (two-stage gear reducer shafts, keys, bolted flanges) & `MG-3` fixtures. | Targets incoming CNC mill (`TODO-OWNER`); zero manual Bridgeport or leather value. | Targets `HG-1` / `HG-3 (later)`; no watch production shop yet. |
| **Empirical Codebase Gap & Zero-Duplication Proof** | **100% Verified Gap:** Wires `7` unwired (`0-APP-REFS`) Wave 12 engines (`computeContouredBeltArc`, `computeBeltBlankLayout`, `convertGlobalBeltSize`, `generateLacingPath`, `computeSpiralLaceDiscRadius`, `generateStructuralTack`, `computeHardwareBackerPatch`) into cut-ready 2D patterns + fills 100% missing fastener stackup, spiral-disc CAM, and hide-region yield / interlock packing! | **Verified Gap:** `@sjcad/assembly` has static mates & BOM, no kinematic coupler/cam synthesis or VDI 2230 / DIN 6885 stress engine. | Partial overlap with existing `milling-25d.ts` adaptive stepover (`EQ-CAM-002`). | **Verified Gap:** No gasket squeeze or automatic rotor winding physics yet. |
| **`Q-01` Strategic Fleet Yield (`2026-12-11-b3865b2`)** | **HIGHEST POSSIBLE IN REPO:** `@sjcad/leather` is the **lowest of all 6 packages (`43.89%`, `42%` floor)** by `5.00 pp`! Adding `2` pure-TS shards (`>= 75–85%` local kill) lifts `@sjcad/leather` toward **`~46.5–47.5%`**, unlocking Wave 27 `42% -> 44%/45%` ratchet! | **LOWEST `Q-01` YIELD:** `@sjcad/assembly` is ALREADY the **highest package in the repo (`62.53%`, `61%` floor)**! Leaves `@sjcad/leather` stuck at `43.89%`! | Low-Medium — `@sjcad/cam` is `48.89%`, and `cam-probing-pickup` already sits at `30.20 min / 38.0 min` wall-time watch! | Low — `@sjcad/horology` just surged `+18.34 pp` to **`61.15%`**! |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` RPCs**, **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`**, **`0` extra WebGL draw calls**, **`0.0000%` drift on `28/28` goldens**; auto-feeds live SVG Preview, `L-04` Nesting, & Tier-1 SVG/DXF/Clicker/HPGL! | `+0 B` WASM, but `AssemblyPanel` lacks a natural non-B-Rep diagnostic RPC without overloading `SOLVE_ASSEMBLY_MATES` and needs viewport/UI motion design for linkages. | Heaviest `P-18` (`~+5–7 KB` Br11) + viewport toolpath overlay risk. | Clean `[hidden]` mode in `HorologyPanel` (already expanded in W25). |
| **Projected `P-18` Br11 JS Cost (`Unverified — needs spike`)** | **LEAN (`~+3.2–5.0 KB` gross Br11)** — composes already-bundled `@sjcad/leather` engines & existing `StudioDrawer` SVG/Nesting/Export pipeline; all `4` new select lists offloaded to `shop-catalogs-v1.json` (`+0 B` JS)! | Moderate (`~+3.8–5.8 KB` gross Br11). | Heavy (`~+5.0–7.0 KB` gross Br11). | Moderate (`~+3.0–4.8 KB` gross Br11). |
| **License / IP Hygiene** | **100% Clean** — exact frustum geometry, textbook bearing/shear mechanics, Archimedean spiral kinematics, `1 ft² = 92,903.04 mm²` SI/Imperial law, `sourceTag: 'reference-default'` on all fastener & tannery cut tables, Zero Fabrication on prices/tonnage. | Clean (avoid committing licensed VDI 2230 / DIN 6885 proprietary tables). | Clean. | Clean (avoid licensed ISO 22810 / NIHS tables). |
| **Verdict** | **SELECTED — Wave 26 (`v1.15.0`) Primary Flagship** | **Queue as #1 Candidate for Wave 27 (`v1.16.0`)** | Deferred | Deferred |

### 2.2 Contextual UI Mounting & Zero-Golden-Drift Proof (`28 / 28` Historical Goldens `01`–`28` Locked)

Direct audit of all `28` scripts in `packages/app/handson/scripts/` confirmed that **exactly `4` historical scripts** screenshot `StudioDrawer`'s `studio-pane-leather`:
- `07-m4-studio-params-export.handson.ts:161`: selects `leather-template-select = 'wallet'`.
- `13-w9-daily-shop-ux.handson.ts:48`: opens `studio-pane-leather` on default `'wallet'`.
- `15-w12-realism-and-leather-knowledge.handson.ts:31`: selects `leather-template-select = 'belt'`.
- `26-w23-leather-specialty-construction.handson.ts:31,149`: selects `'specialty-multi-ply'` (`26-01`..`26-03`) then resets to `'wallet'` (`26-04`).
- All other `24` scripts (`01`–`06`, `08`–`12`, `14`, `16`–`25`, `27`, `28`) never display `leather-template-select`!

| UI Mount Option | Impact on `07-04`, `13-*` (`wallet`) | Impact on `15-01` (`belt`) & `15-03..05` (`LeatherDfmPanel`) | Impact on `26-01..26-04` (`specialty-multi-ply`) | `main.ts` Edits | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **U1: Append `'production-grading-lacing'` to `shop-catalogs-v1.json::uiSelectOptions['leather-template-select']` (`+0 B` prod JS) + `[hidden]` `leather-production-controls` sibling right after `#specialtyControlsBox` (`studio-drawer.ts:981`) toggled in `#syncTemplateVisibility` (`L1920-1934`)** *(RECOMMENDED)* | **`0.0000%` drift** (closed `<select>` displays `'wallet'`; `leather-production-controls.hidden === true`, `0 px`) | **`0.0000%` drift** (`'belt'` selected; `LeatherDfmPanel` untouched!) | **`0.0000%` drift** (`'specialty-multi-ply'` selected; `leather-production-controls.hidden === true`, `0 px`) | **`0` lines!** (`main.ts:2063-2085` already handles `onBuildLeatherPattern`) | **SELECTED** |
| U2: Add a 5th tab (`Production`) to `StudioDrawer` tab strip | **FAIL** — shifts tab strip pixels on `07-*`, `08-*`, `13-*`, `14-*`, `15-*`, `16-*`, `26-*`! | **FAIL** | **FAIL** | Required | **REJECTED** |
| U3: Add visible `<details>` block inside `studio-pane-leather` or `LeatherDfmPanel` | **FAIL** — changes vertical height & pixels on `07-04`, `13-*`, `15-*`, `26-*`! | **FAIL** | **FAIL** | `0` | **REJECTED** |

### 2.3 Cross-Cutting Wave 26 Scope Alignment (`Q-01` Ratchets & Proactive `Q-04` `9 -> 10` Split)

1. **`Q-01` Upward Ratchet Alignment (Final Binding Floor Math Locked by `@hamilton` `A22`):**
   - **`@sjcad/horology` (`41%` -> Candidate `55%–58%`):** Live 2-vCPU CI run `48816608645` (`2026-12-11-b3865b2-summary.json:229-262`) verified **`61.15%`** (`+18.34 pp` surge across `4` shards / `2,569` scored mutants: `killed = 1,567`, `timeout = 4` [`0.1557%`], `survived = 623`, `noCoverage = 375`, **`killed`-only `60.9965%`**). Candidate margins: `55%` -> `+6.15 pp` (`M/TO = 39.51×`), `58%` -> `+3.15 pp` (`M/TO = 20.25×`). Exact file sync anchors: `packages/horology/stryker.config.json:29` (`"break": 41`) and `packages/kernel/tests/w11-group-q-tools.test.ts:522,1475-1500`.
   - **`@sjcad/cam` (`46%` -> Evaluate `47%`):** Held exact **`48.8906%`** (`killed = 8,318`, `timeout = 165`, `scored = 17,351`, `killed`-only `47.9396%`, `M/TO = 1.99×` at `47%` vs `3.04×` at `46%`) across `2` consecutive zero-drift live CI runs (`48700560129` & `48816608645`). Defer final `46%` vs `47%` binding lock to `@hamilton` `A22`! **Explicit CI Wall-Time Watch Flag:** `cam-probing-pickup` rose `23.60 -> 30.20 min` against the `38.0 min` cap — `@hamilton` `A22` should log a proactive watch trigger (e.g., if `> 33.0 min`, schedule blank-line `@anchor` split in Wave 27; no split needed in Wave 26!).
   - **`@sjcad/leather` (`43.89%`, `42%` floor):** Hold at `42%` in Wave 26 while adding `2` high-kill-rate pure-TS shards (`leather-production-grading`, `leather-production-yield`; `105 -> 107` shards, `0` `@anchor` splits), unlocking a `42% -> 44%/45%` multi-step Leather ratchet in Wave 27!
   - **Other 3 Packages:** Hold `@sjcad/kernel` (`60%`, `60.63%`), `@sjcad/interchange` (`50%`, `51.66%`), `@sjcad/assembly` (`61%`, `62.53%`).
2. **`Q-04` Proactive `9 -> 10` ESLint Split Assessment (Final Binding Verdict Locked by `@hamilton` `A22`):**
   - At `v1.14.0`, `Q-04` ran `10.73 s` warm (`< 10.80 s` target) / **`10.99 s` bench (`10,988 ms` — FIRST crossing of `10.80 s`!)** across `589` files / `9` groups.
   - Direct directory walk of `packages/app/src` (`scripts/run-lint.mjs:53-61`) proved that `#1` critical-path group `app-src` (`56` files) splits into an **exact 50/50 partition (`28` vs `28` files)** with zero overlap and zero omitted files:
     - **`app-src-ui` (`28` files):** `['packages/app/src/ui', '--max-warnings=0']`
     - **`app-src-core` (`28` files):** `['packages/app/src/main.ts', 'packages/app/src/perf-telemetry.ts', 'packages/app/src/persistence', 'packages/app/src/pwa', 'packages/app/src/sketch', 'packages/app/src/viewport', 'packages/app/src/worker', 'packages/app/pwa-sw-plugin.ts', 'packages/app/occt-wasm-vite-plugin.ts', 'packages/app/three-browser-vite-plugin.ts', '--max-warnings=0']`
   - Pairing the `9 -> 10` split with an explicit desktop concurrency cap `<= 9` (`Math.min(9, LINT_GROUPS.length, Math.max(4, availableParallelism()))` at `scripts/run-lint.mjs:135`) keeps desktop peak RSS identical to `9` workers (`~1.5–1.9 GiB`) AND preserves 2-vCPU CI `maxConcurrency === 4` (`< 5.5 GB` PSS) while eliminating the `10.99 s` critical-path saturation! Final binding verdict (`SPLIT 9 -> 10` vs `HOLD 9`) is deferred to `@hamilton` `A22`.

---

## 3. Exact Headless `@sjcad/leather` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/leather` | `packages/leather/src/production/contoured-grading-and-lacing.ts` | `[NEW]` *(Ph. 26A Track B)* | Pure-TS contoured frustum belt 2D pattern synthesizer (`EQ-LEATH-014`, `Trap L5`), commercial `US`/`EU` graded belt size-run generator, hardware fastener post-length / compression stackup & strap-end tear-out mechanics (`Trap L6`, composing `computeHardwareBackerPatch`), and edge-lacing + `2-yard rule` splice + kerf-compensated Archimedean spiral lace-disc 2D CAM pattern synthesizer (`Trap L7`, composing `generateLacingPath` & `computeSpiralLaceDiscRadius`). `<= 620 LOC`, `0` OCCT imports, `0` `TS2308` collisions. |
| `@sjcad/leather` | `packages/leather/src/production/hide-yield-and-shop-costing.ts` | `[NEW]` *(Ph. 26A Track B)* | Pure-TS tannery hide-cut region catalog (`double-bend`, `single-bend`, `double-shoulder`, `culatta`, `full-side`, `sourceTag: 'reference-default'`, `Trap L8`, importing `MM2_PER_SQ_FT` from `../patterns/specialty-cutlist.js`), backbone strip-cut FFD & concentric-arc contoured interlock yield solver + spiral lace-disc offcut recovery (`Trap L9`), Zero-Fabrication production BOM / clicker tonnage (`evaluateMultiPlyClickerTonnage`) / cost rollup (`Trap L10`), and `K-08 3×` deterministic Markdown & JSON production cut-sheets. `<= 460 LOC`, `0` OCCT imports, `0` `TS2308` collisions. |
| `@sjcad/leather` | `packages/leather/src/production/index.ts` | `[NEW]` *(Ph. 26A Track B)* | Subfolder barrel ONLY re-exporting `./contoured-grading-and-lacing.js` & `./hide-yield-and-shop-costing.js` (`packages/leather/src/index.ts` stays untouched during Track B -> **`+0 B` App JS**!). |
| `@sjcad/leather` | `packages/leather/tests/production/contoured-grading-and-lacing.test.ts` | `[NEW]` *(Ph. 26A Track B)* | Pure-TS Node test suite (`0` OCCT imports; auto-included by `packages/leather/vitest.stryker.config.ts:12` `include: ['tests/**/*.test.ts']` with `0` config edits!) covering `EQ-LEATH-014`, `Trap L5`–`L7`, contoured `US 36`/`10°` exact `41.001264 mm` stitch-arc differential, all `5` fasteners & failure traps, `2-yard rule` & kerf spiral disc, `US`/`EU` size runs, `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| `@sjcad/leather` | `packages/leather/tests/production/hide-yield-and-shop-costing.test.ts` | `[NEW]` *(Ph. 26A Track B)* | Pure-TS Node test suite (`0` OCCT imports; auto-included by `vitest.stryker.config.ts:12`!) covering `EQ-LEATH-015`, `Trap L8`–`L10`, `92,903.04 mm²/ft²`, `full-side` belly exclusion, `23` vs `5` (`4.60×`) contoured Double Bend interlock packing, Zero-Fabrication `unpriced_todo_owner` & `unknown_factor`, `DFM-L04` laser block, `K-08 3×` Markdown/JSON determinism, `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| `Q-01` & `Q-04` | `packages/horology/stryker.config.json`, `[optional] packages/cam/stryker.config.json`, `[per A22] scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 26A Track A)* | Lock Hamilton `A22` upward `@sjcad/horology` (`L29`: `41 -> 55..58`) & optional `@sjcad/cam` (`L44`: `46 -> 47`) `Q-01` floors + CLI negative controls (`w11-group-q-tools.test.ts:522,524,1420-1500`); apply `A22` `Q-04` `9 -> 10` `app-src` split (`run-lint.mjs:53-61,135` & `w11-group-q-tools.test.ts:337,343`) if approved. **`Track A ∩ Track B = ∅`!** |
| `@sjcad/leather` & `Q-01` | `packages/leather/src/index.ts`, `packages/leather/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 26B Track C)* | Wire `export * from './production/index.js';` right after `packages/leather/src/index.ts:80` (`0` `TS2308` collisions verified across all `41` symbols!); append `"src/production/contoured-grading-and-lacing.ts"` & `"src/production/hide-yield-and-shop-costing.ts"` to `packages/leather/stryker.config.json` (`L35`); add `leather-production-grading` & `leather-production-yield` across `run-mutation-summary.mjs:112`, `mutation.yml:1,12,411,674`, and `w11-group-q-tools.test.ts` (`105 -> 107` shards, `119 -> 121` pure modules, `102 -> 104` Ph. 2A, `18` split files unchanged!). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 26B Track C)* | Add `'production-grading-lacing'` to `LeatherStudioTemplateKind` (`protocol.ts:121-126`), additive optional `production?` (`L222`) & `productionReport?` (`L240`) (**`52 -> 52` unchanged RPCs!**); add `case 'production-grading-lacing':` inside `handleBuildLeatherPattern` (`cad.worker.ts:1657`) feeding SVG preview, `cachedStudioPatterns`, `cachedActive2DDocument`, `L-04` Nesting, and Tier-1 Exports (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls, Single-Side Worker Guard clean!). |
| `@sjcad/app` | `packages/app/src/ui/studio-drawer.ts` | `[EDIT]` *(Ph. 26B Track C)* | Mount `[hidden]` `leather-production-controls` sibling right after `#specialtyControlsBox` (`L981`), toggled in `#syncTemplateVisibility` (`L1920-1934`), syncing `mm`/`µm`/`in` units alongside `#syncSpecialtyInputsForUnit` (`L1851-1854`), `0` runtime `@sjcad/leather` imports, `0` `M*` jargon (`0.0000%` drift on `01`–`28`!). |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 26B Track C)* | Append `{ value: 'production-grading-lacing', label: 'Production Grading, Lacing & Hide Yield' }` to `uiSelectOptions['leather-template-select']` + add `uiSelectOptions['leather-prod-mode']`, `['leather-prod-cut-region']`, `['leather-prod-fastener']`, `['leather-prod-lace-pattern']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`); add `8` static lexicographic `OR-14` entries (`724 -> 732`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon). |
| `@sjcad/app` & Docs | `packages/app/tests/{w25-horology-chronometry,w26-leather-production-studio,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w26-leather-production-studio}.spec.ts`, `packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts`, `docs/handson/scripts/29-w26-leather-production-studio.md`, `docs/manual/{README,03-leathercraft-and-surface-unrolling.md,06-interchange-and-physical-manufacturing.md,formula-registry.json}` | `[NEW]`/`[EDIT]` *(Ph. 26B Track C)* | Relax `w25-horology-chronometry.test.ts:155` (`toBeGreaterThanOrEqual(724)`); new `w26-leather-production-studio.test.ts` locking `732/33`, `52 -> 52`, Single-Side Guard & `0` `main.ts`/`viewport` edits; `OR-18` `75 -> 77` (`EQ-LEATH-014`/`EQ-LEATH-015`, `"1.15.0"`, preserving `"adr"`, `25/25` `manual:audit`); Playwright E2E (`56 -> 57`) + `hover-help.spec.ts:130-133`; Layer 2 Script `29` (`123 -> 127`, `4/4 PROVED_FAIL`, `0` hooks, **`28/28` historical golden dirs `01`–`28` untouched!**). |

### 3.2 Exact Pure-TS Contracts — Module 1 (`packages/leather/src/production/contoured-grading-and-lacing.ts`, `EQ-LEATH-014`, Canonical IEEE-754 `mm`)

Verified **`0` `TS2308` collisions** across all `41` proposed exported symbols against every existing file in `packages/leather/src/**`:

```ts
import type { Point2D } from '../stitch-line.js';
import type { BeltBlankSizeSystem } from '../patterns/belt-sizing-engine.js';
import type { BeltTipShape } from '../patterns/belt-template.js';
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';
import type { HardwareBackerPatchResult } from '../patterns/multi-layer-physics.js';
import type { LacingPatternKind } from '../stitching/catalog.js';
import type { LacingPathResult } from '../stitching/generators.js';
import type { SpiralLaceDiscResult } from '../stitching/stitch-lace-dfm.js';

export type LeatherProductionErrorCode =
  | 'INVALID_CONTOURED_BELT_PARAMS'
  | 'INVALID_FASTENER_STACKUP_PARAMS'
  | 'INVALID_LACING_DISC_PARAMS'
  | 'INVALID_SIZE_RUN_PARAMS'
  | 'INVALID_HIDE_YIELD_PARAMS'
  | 'INVALID_BOM_PARAMS';

export class LeatherProductionError extends RangeError {
  readonly code: LeatherProductionErrorCode;

  constructor(code: LeatherProductionErrorCode, message: string) {
    super(message);
    this.name = 'LeatherProductionError';
    this.code = code;
  }
}

export type ProductionSourceTag = 'reference-default' | 'owner-measured';

export type LeatherFastenerKind =
  | 'chicago-screw'
  | 'double-cap-rivet'
  | 'copper-rivet-burr'
  | 'line-24-snap'
  | 'line-20-snap';

export interface LeatherFastenerSpec {
  readonly kind: LeatherFastenerKind;
  readonly label: string;
  /** Shank / post outer diameter in mm (punch hole matches or +0.2 mm). */
  readonly shankDiameterMm: number;
  /** Minimum protruding clinch / peen allowance above compressed stack (mm; 0 for Chicago screw). */
  readonly minProtrusionMm: number;
  /** Maximum protruding clinch / peen allowance before post buckles (mm; negative = recess for Chicago screw). */
  readonly maxProtrusionMm: number;
  /** Seated washer/burr thickness added to stack (mm; 1.2 mm for copper rivet & burr, else 0). */
  readonly burrThicknessMm: number;
  /** Maximum rated compressed leather stack thickness (mm). */
  readonly maxRatedStackMm: number;
  /** Minimum recommended strap edge-to-hole-center ratio (e_end / d_shank >= 2.0). */
  readonly minEdgeDistanceRatio: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

/** Standard stocked US/imperial Chicago screw & rivet post-length ladders in canonical mm. */
export const STANDARD_CHICAGO_POST_LENGTHS_MM: readonly number[] = Object.freeze([
  3.175, 4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7,
]);

export const STANDARD_RIVET_POST_LENGTHS_MM: readonly number[] = Object.freeze([
  4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7, 15.875,
]);

export const LEATHER_FASTENER_CATALOG: Readonly<Record<LeatherFastenerKind, LeatherFastenerSpec>> =
  Object.freeze({
    'chicago-screw': Object.freeze({
      kind: 'chicago-screw',
      label: 'Chicago Screw (3/16" Shank, 8-32 Brass/SS)',
      shankDiameterMm: 4.8,
      minProtrusionMm: -1.5, // post must sit 0.3..1.5 mm BELOW compressed stack so screw tightens without bottoming out!
      maxProtrusionMm: -0.3,
      burrThicknessMm: 0.0,
      maxRatedStackMm: 14.0,
      minEdgeDistanceRatio: 2.0,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default commercial leather hardware spec; verify thread depth on stocked SKU (TODO-OWNER).',
    }),
    'double-cap-rivet': Object.freeze({
      kind: 'double-cap-rivet',
      label: 'Double-Cap Tubular Rivet (Medium/Large 9 mm Cap)',
      shankDiameterMm: 3.2,
      minProtrusionMm: 1.5,
      maxProtrusionMm: 2.5,
      burrThicknessMm: 0.0,
      maxRatedStackMm: 12.0,
      minEdgeDistanceRatio: 2.0,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default tubular rivet clinch window [1.5, 2.5] mm above compressed stack.',
    }),
    'copper-rivet-burr': Object.freeze({
      kind: 'copper-rivet-burr',
      label: '#9 Copper Rivet & Burr (Heavy Harness / Saddlery)',
      shankDiameterMm: 4.1,
      minProtrusionMm: 1.5,
      maxProtrusionMm: 3.0,
      burrThicknessMm: 1.2,
      maxRatedStackMm: 18.0,
      minEdgeDistanceRatio: 2.25,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default #9 copper saddlery rivet (4.1 mm shank, 1.2 mm burr, 1.5–3.0 mm peen dome).',
    }),
    'line-24-snap': Object.freeze({
      kind: 'line-24-snap',
      label: 'Line 24 Heavy-Duty Snap (15 mm Cap, 8–10 oz)',
      shankDiameterMm: 3.6,
      minProtrusionMm: 1.5,
      maxProtrusionMm: 2.5,
      burrThicknessMm: 0.0,
      maxRatedStackMm: 4.8,
      minEdgeDistanceRatio: 2.0,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default Line 24 snap post clinch window; skive stacks > 4.8 mm.',
    }),
    'line-20-snap': Object.freeze({
      kind: 'line-20-snap',
      label: 'Line 20 Medium Snap (12.5 mm Cap, 5–7 oz)',
      shankDiameterMm: 3.2,
      minProtrusionMm: 1.5,
      maxProtrusionMm: 2.5,
      burrThicknessMm: 0.0,
      maxRatedStackMm: 3.2,
      minEdgeDistanceRatio: 2.0,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default Line 20 snap post clinch window; skive stacks > 3.2 mm.',
    }),
  });

export interface ContouredBeltPatternInput {
  readonly sizeSystem: BeltBlankSizeSystem;
  /** Nominal belt size in US inches (26–60) or EU cm (70–130). */
  readonly nominalSize: number;
  /** Strap width W in mm (e.g. 38.1 mm). */
  readonly widthMm: number;
  /** Torso half-cone taper angle alpha in degrees ([2, 25], typical 8–14 deg, default 10 deg). */
  readonly torsoTaperAngleDeg: number;
  readonly buckleFoldMm?: number | undefined;
  readonly tipLengthMm?: number | undefined;
  readonly holeCount?: number | undefined;
  readonly holePitchMm?: number | undefined;
  readonly holeDiameterMm?: number | undefined;
  readonly tipShape?: BeltTipShape | undefined;
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  /** Number of arc discretization steps along inner/outer edges (default 48). */
  readonly arcSteps?: number | undefined;
}

export interface ContouredBeltPatternResult {
  readonly pattern: LeatherPattern2D;
  readonly waistDatumMm: number;
  readonly overallCenterlineLengthMm: number;
  readonly centerlineArcRadiusMm: number;
  readonly innerEdgeRadiusMm: number;
  readonly outerEdgeRadiusMm: number;
  readonly sweepAngleRad: number;
  readonly camberRiseMm: number;
  readonly chordSpanMm: number;
  readonly aabbHeightMm: number;
  /** Exact inner vs outer stitch-line arc lengths proving Trap L5 differential = phi*(W - 2m). */
  readonly innerStitchArcLengthMm: number;
  readonly outerStitchArcLengthMm: number;
  readonly stitchArcDifferentialMm: number;
  readonly innerStitchHoleCount: number;
  readonly outerStitchHoleCount: number;
  readonly requiresLaserPassThroughTiling: boolean;
}

export interface FastenerStackupInput {
  readonly fastenerKind: LeatherFastenerKind;
  /** Raw uncompressed leather ply thicknesses at the fastener station in mm (sum = T_raw). */
  readonly layerThicknessesMm: readonly number[];
  /** Compression ratio under setter/torque load in [0.0, 0.40] (default 0.10 veg-tan). */
  readonly compressionRatio?: number | undefined;
  /** Candidate stocked post length L_post in mm (if omitted, auto-selects optimal standard post). */
  readonly candidatePostLengthMm?: number | undefined;
  /** Strap width W at the fastener station in mm (for net-section tensile check). */
  readonly strapWidthMm: number;
  /** Hole center to strap end distance e_end in mm (for tear-out check). */
  readonly endDistanceMm: number;
  /** Number of fasteners across width (default 1) and total load-sharing fasteners (default 2). */
  readonly fastenersAcrossWidth?: number | undefined;
  readonly totalFastenerCount?: number | undefined;
  /** Design working pull load in Newtons (default 250 N for heavy belt/strap). */
  readonly designLoadN?: number | undefined;
  /** Reference leather shear tear strength in MPa (default 15.0 MPa veg-tan bridle, sourceTag: 'reference-default'). */
  readonly shearTearStrengthMpa?: number | undefined;
  /** Reference leather net-section tensile strength in MPa (default 22.0 MPa veg-tan bridle). */
  readonly tensileStrengthMpa?: number | undefined;
  /** Optional thin-face thickness triggering `computeHardwareBackerPatch()` recommendation. */
  readonly faceThicknessMm?: number | undefined;
}

export interface FastenerStackupResult {
  readonly fastener: LeatherFastenerSpec;
  readonly rawStackMm: number;
  readonly compressedStackMm: number;
  readonly effectiveGripBaseMm: number;
  readonly minValidPostLengthMm: number;
  readonly maxValidPostLengthMm: number;
  readonly selectedPostLengthMm: number;
  readonly recommendedStandardPostMm: number | null;
  readonly protrusionMm: number;
  readonly postFitStatus: 'ok' | 'bottomed-out' | 'insufficient-clinch' | 'post-buckling-bend' | 'exceeds-max-stack';
  readonly edgeDistanceRatio: number;
  readonly shearTearAreaMm2: number;
  readonly netTensileAreaMm2: number;
  readonly shearCapacityN: number;
  readonly netTensileCapacityN: number;
  readonly governingCapacityN: number;
  readonly safetyFactor: number;
  readonly backerPatch: HardwareBackerPatchResult | null;
  readonly passed: boolean;
  readonly warnings: readonly string[];
}

export interface LacingSpiralDiscInput {
  readonly panelWidthMm: number;
  readonly panelHeightMm: number;
  readonly cornerRadiusMm?: number | undefined;
  readonly patternKind: LacingPatternKind;
  readonly laceSpecId?: string | undefined;
  readonly stackThicknessMm: number;
  /** Maximum practical hand-lacing working strand length (default 1828.8 mm = 2.0 yards). */
  readonly maxWorkingStrandMm?: number | undefined;
  /** Invisible back-braid splice overlap per join in mm (default 60.0 mm). */
  readonly spliceOverlapMm?: number | undefined;
  /** Start/end tuck tail allowance per end in mm (default 50.0 mm). */
  readonly endTailAllowanceMm?: number | undefined;
  /** Cutting kerf added to spiral pitch (0.0 mm drag knife / strander; 0.14 mm CO2 laser default). */
  readonly kerfMm?: number | undefined;
  /** Un-cuttable center starter core radius in mm (default 20.0 mm). */
  readonly discCoreRadiusMm?: number | undefined;
}

export interface LacingSpiralDiscResult {
  readonly lacedPanelPattern: LeatherPattern2D;
  readonly spiralDiscPattern: LeatherPattern2D;
  readonly lacingPath: LacingPathResult;
  readonly netLaceLengthMm: number;
  readonly workingStrandCount: number;
  readonly spliceCount: number;
  readonly grossLaceLengthMm: number;
  readonly effectiveSpiralPitchMm: number;
  readonly spiralDisc: SpiralLaceDiscResult;
  /** Archimedean spiral arc length verified by polygonal integration (mm). */
  readonly verifiedSpiralCutLengthMm: number;
  readonly spiralPoints: readonly Point2D[];
  readonly warnings: readonly string[];
}

export interface GradedBeltSizeRunInput {
  readonly sizeSystem: BeltBlankSizeSystem;
  readonly minSize: number;
  readonly maxSize: number;
  /** Step increment: default 2 (in) for US, 5 (cm) for EU. */
  readonly stepSize?: number | undefined;
  readonly quantityPerSize?: number | undefined;
  readonly geometryKind: 'straight' | 'contoured';
  readonly widthMm: number;
  readonly torsoTaperAngleDeg?: number | undefined;
  readonly buckleFoldMm?: number | undefined;
  readonly tipLengthMm?: number | undefined;
  readonly holeCount?: number | undefined;
  readonly holePitchMm?: number | undefined;
  readonly tipShape?: BeltTipShape | undefined;
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly fastener?: Omit<FastenerStackupInput, 'strapWidthMm'> | undefined;
}

export interface GradedBeltSizeEntry {
  readonly nominalSize: number;
  readonly label: string;
  readonly quantity: number;
  readonly waistDatumMm: number;
  readonly cutLengthMm: number;
  readonly aabbHeightMm: number;
  readonly chordSpanMm: number;
  readonly cuttingRuleMm: number;
  readonly requiresLaserPassThroughTiling: boolean;
}

export interface GradedBeltSizeRunResult {
  readonly sizeSystem: BeltBlankSizeSystem;
  readonly geometryKind: 'straight' | 'contoured';
  readonly widthMm: number;
  readonly entries: readonly GradedBeltSizeEntry[];
  readonly representativePatterns: readonly LeatherPattern2D[];
  readonly totalBeltCount: number;
  readonly tiledBeltCount: number;
  readonly fastenerAudit: FastenerStackupResult | null;
  readonly warnings: readonly string[];
}

export type LeatherProductionMode =
  | 'contoured-belt'
  | 'graded-size-run'
  | 'lacing-spiral-disc'
  | 'fastener-stackup';

export interface LeatherProductionWorkbenchInput {
  readonly mode: LeatherProductionMode;
  readonly contoured?: ContouredBeltPatternInput | undefined;
  readonly gradedRun?: GradedBeltSizeRunInput | undefined;
  readonly lacingDisc?: LacingSpiralDiscInput | undefined;
  readonly fastener?: FastenerStackupInput | undefined;
}

export interface LeatherProductionWorkbenchResult {
  readonly mode: LeatherProductionMode;
  readonly title: string;
  readonly patterns: readonly LeatherPattern2D[];
  readonly contoured?: ContouredBeltPatternResult | undefined;
  readonly gradedRun?: GradedBeltSizeRunResult | undefined;
  readonly lacingDisc?: LacingSpiralDiscResult | undefined;
  readonly fastenerAudit?: FastenerStackupResult | undefined;
  readonly warnings: readonly string[];
}

export function buildContouredBeltPattern(input: ContouredBeltPatternInput): ContouredBeltPatternResult;
export function evaluateHardwareFastenerStackup(input: FastenerStackupInput): FastenerStackupResult;
export function buildLacingAndSpiralDiscPatterns(input: LacingSpiralDiscInput): LacingSpiralDiscResult;
export function buildGradedBeltSizeRun(input: GradedBeltSizeRunInput): GradedBeltSizeRunResult;
export function buildLeatherProductionWorkbench(
  input: LeatherProductionWorkbenchInput,
): LeatherProductionWorkbenchResult;
```

### 3.3 Exact Pure-TS Contracts — Module 2 (`packages/leather/src/production/hide-yield-and-shop-costing.ts`, `EQ-LEATH-015`, Canonical IEEE-754 `mm`)

Imports `MM2_PER_SQ_FT`, `computePatternCuttingRuleMm`, `evaluateMultiPlyClickerTonnage` directly from `../patterns/specialty-cutlist.js` (`0` symbol duplication, `0` `TS2308` collisions):

```ts
import {
  MM2_PER_SQ_FT,
  computePatternCuttingRuleMm,
  evaluateMultiPlyClickerTonnage,
  type MultiPlyClickerTonnageEvaluation,
} from '../patterns/specialty-cutlist.js';
import type { LeatherCutProcess } from '../dfm/leather-dfm.js';
import type {
  GradedBeltSizeRunResult,
  LeatherProductionWorkbenchResult,
  ProductionSourceTag,
} from './contoured-grading-and-lacing.js';

export type HideCutRegionId =
  | 'double-bend'
  | 'single-bend'
  | 'double-shoulder'
  | 'culatta'
  | 'full-side';

export interface HideCutRegionSpec {
  readonly id: HideCutRegionId;
  readonly label: string;
  /** Nominal length along backbone/spine axis in mm. */
  readonly nominalLengthMm: number;
  /** Nominal width across spine-to-belly axis in mm. */
  readonly nominalWidthMm: number;
  /** End trim margin at each end along spine axis in mm. */
  readonly endTrimMarginMm: number;
  /** Spine-edge trim margin in mm. */
  readonly spineTrimMarginMm: number;
  /** Belly/neck stretch-exclusion margin in mm (critical on full-side = 220 mm!). */
  readonly bellyExclusionMarginMm: number;
  /** Reference nominal prime usability factor in (0, 1]. */
  readonly referencePrimeUsability: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string;
}

export const HIDE_CUT_REGION_CATALOG: Readonly<Record<HideCutRegionId, HideCutRegionSpec>> =
  Object.freeze({
    'double-bend': Object.freeze({
      id: 'double-bend',
      label: 'Double Bend (Backbone-Centered Belt Cut, ~18.2 ft²)',
      nominalLengthMm: 1350,
      nominalWidthMm: 1250,
      endTrimMarginMm: 50,
      spineTrimMarginMm: 50,
      bellyExclusionMarginMm: 50,
      referencePrimeUsability: 0.86,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default tannery double-bend envelope (Horween / W&C / Tasman / WYNY); verify actual hide lot (TODO-OWNER).',
    }),
    'single-bend': Object.freeze({
      id: 'single-bend',
      label: 'Single Bend (Half-Backbone Cut, ~9.1 ft²)',
      nominalLengthMm: 1350,
      nominalWidthMm: 625,
      endTrimMarginMm: 50,
      spineTrimMarginMm: 35,
      bellyExclusionMarginMm: 40,
      referencePrimeUsability: 0.85,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default single-bend envelope; prime fiber density for heavy/gun belts.',
    }),
    'double-shoulder': Object.freeze({
      id: 'double-shoulder',
      label: 'Double Shoulder (Wallets, Bags & Straps, ~14.1 ft²)',
      nominalLengthMm: 1250,
      nominalWidthMm: 1050,
      endTrimMarginMm: 60,
      spineTrimMarginMm: 50,
      bellyExclusionMarginMm: 80,
      referencePrimeUsability: 0.76,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default double-shoulder envelope including neck-wrinkle allowance.',
    }),
    culatta: Object.freeze({
      id: 'culatta',
      label: 'Culatta (Bend + Shoulder Continuous Cut, ~18.7 ft²)',
      nominalLengthMm: 1450,
      nominalWidthMm: 1200,
      endTrimMarginMm: 60,
      spineTrimMarginMm: 50,
      bellyExclusionMarginMm: 60,
      referencePrimeUsability: 0.80,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default culatta envelope for long straps and large gusseted panels.',
    }),
    'full-side': Object.freeze({
      id: 'full-side',
      label: 'Full Side (Spine + Belly Exclusion Zone, ~24.9 ft²)',
      nominalLengthMm: 2100,
      nominalWidthMm: 1100,
      endTrimMarginMm: 80,
      spineTrimMarginMm: 60,
      bellyExclusionMarginMm: 220,
      referencePrimeUsability: 0.70,
      sourceTag: 'reference-default',
      citationNote: 'Reference-default full-side envelope enforcing 220 mm stretchy-belly exclusion for belt straps.',
    }),
  });

export interface HideStripYieldInput {
  readonly hideCutRegionId: HideCutRegionId;
  readonly gradedRun: GradedBeltSizeRunResult;
  /** Blade / laser kerf + strip spacing gap in mm (default 4.0 mm). */
  readonly stripGapMm?: number | undefined;
  /** Optional spiral lace disc radius (mm) to compute offcut recovery capacity. */
  readonly offcutSpiralDiscRadiusMm?: number | undefined;
}

export interface HideStripLanePlacement {
  readonly hideIndex: number;
  readonly laneIndex: number;
  readonly placedSizes: readonly string[];
  readonly usedLengthMm: number;
  readonly remainingLengthMm: number;
}

export interface HideStripYieldResult {
  readonly hideCutRegion: HideCutRegionSpec;
  readonly grossHideAreaMm2: number;
  readonly grossHideAreaSqFt: number;
  readonly usableLengthMm: number;
  readonly usableWidthMm: number;
  readonly stripsPerHideCapacity: number;
  /** For contoured belts: naive AABB strips per hide vs concentric-arc interlocked strips (`Trap L9`). */
  readonly naiveAabbStripsPerHide: number;
  readonly interlockCapacityGainRatio: number;
  readonly hidesRequired: number;
  readonly totalGrossAreaSqFt: number;
  readonly totalNetPatternAreaSqFt: number;
  readonly netYieldPct: number;
  readonly scrapPct: number;
  readonly recoverableOffcutSpiralDiscs: number;
  readonly lanes: readonly HideStripLanePlacement[];
  readonly unplaceableSizes: readonly string[];
  readonly warnings: readonly string[];
}

export interface LeatherProductionBomInput {
  readonly workbench: LeatherProductionWorkbenchResult;
  readonly hideYield?: HideStripYieldResult | undefined;
  readonly cutProcess?: LeatherCutProcess | undefined;
  /** Zero-Fabrication: omitted/null -> costStatus: 'unpriced_todo_owner' (`Trap L10`). */
  readonly hidePricePerSqFtUsd?: number | null | undefined;
  readonly hardwareUnitCostUsd?: number | null | undefined;
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
  readonly priceSourceTag?: ProductionSourceTag | undefined;
}

export interface LeatherProductionBomLine {
  readonly skuCategory: 'hide' | 'hardware' | 'fastener' | 'lacing-or-thread' | 'tooling';
  readonly description: string;
  readonly quantity: number;
  readonly unit: string;
  readonly extendedCostUsd: number | null;
}

export interface LeatherProductionBomReport {
  readonly schemaVersion: '1.0.0';
  readonly mode: LeatherProductionWorkbenchResult['mode'];
  readonly cutProcess: LeatherCutProcess;
  readonly costStatus: 'priced' | 'unpriced_todo_owner';
  readonly priceSourceTag: ProductionSourceTag | 'unpriced';
  readonly totalPatternCount: number;
  readonly totalCuttingRuleMm: number;
  readonly totalCuttingRuleIn: number;
  readonly clickerTonnage: MultiPlyClickerTonnageEvaluation;
  readonly totalGrossHideSqFt: number;
  readonly hidesRequired: number;
  readonly netYieldPct: number;
  readonly totalMaterialCostUsd: number | null;
  readonly unitMaterialCostUsd: number | null;
  readonly lines: readonly LeatherProductionBomLine[];
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical LF-only zero-timestamp Markdown production sheet. */
  readonly productionSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical JSON report. */
  readonly reportJson: string;
}

export function mm2ToSqFt(areaMm2: number): number;
export function sqFtToMm2(areaSqFt: number): number;
export function getHideCutRegion(id: HideCutRegionId): HideCutRegionSpec;
export function planHideStripYield(input: HideStripYieldInput): HideStripYieldResult;
export function buildLeatherProductionBom(input: LeatherProductionBomInput): LeatherProductionBomReport;
export function renderLeatherProductionMarkdown(
  report: Omit<LeatherProductionBomReport, 'productionSheetMarkdown' | 'reportJson'>,
): string;
export function serializeLeatherProductionJson(
  report: Omit<LeatherProductionBomReport, 'productionSheetMarkdown' | 'reportJson'>,
): string;
```

### 3.4 Undo/Redo Model, Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`) & Zero-Drift `StudioDrawer` Contract (`@sjcad/app`)

1. **Undo/Redo & Memory Hygiene Model:**
   - Production pattern generation, fastener stackup, lacing/spiral-disc synthesis, and hide-yield/BOM evaluation are **100% pure, stateless, off-thread computations** routed through existing `BUILD_LEATHER_PATTERN` (`protocol.ts:1487`) -> `LEATHER_PATTERN_BUILT` (`protocol.ts:1781`).
   - Does **not** mutate the parametric 3D feature tree or OCCT B-Rep arena, does **not** pollute the undo/redo stack (`main.ts:2078` only pushes belt-3D history snapshots when `params.kind === 'belt'`), allocates **zero** WASM handles (`P-13 = 0`), and produces **zero** extra WebGL draw calls!
   - Automatically updates `cachedStudioPatterns` and `cachedActive2DDocument` (`cad.worker.ts:1660-1668`), so existing `RUN_LEATHER_NESTING` (`L-04`), `EXPORT_TIER1_2D` (LightBurn `SVG`, `R12`/`R2000` `DXF`, Zero-Kerf Clicker-Die `DXF`, `HPGL/PLT`), and `VALIDATE_CLICKER_DIE_BATCH` work out-of-the-box!
2. **Exact Additive `protocol.ts` Interfaces (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1409-1700`):**
   - Extend `LeatherStudioTemplateKind` (`protocol.ts:121-126`) with `'production-grading-lacing'`.
   - Extend `LeatherPatternRequestParams` (`protocol.ts:222-238`) with:
     ```ts
     readonly production?: LeatherProductionRequestParams | undefined;
     ```
   - Extend `LeatherPatternResultPayload` (`protocol.ts:240-261`) with:
     ```ts
     readonly productionReport?: LeatherProductionReportSummary | undefined;
     ```
   - Exact compact payloads:
     ```ts
     export interface LeatherProductionRequestParams {
       readonly mode: LeatherProductionMode;
       readonly hideCutRegionId: HideCutRegionId;
       readonly fastenerKind: LeatherFastenerKind;
       readonly lacingPatternKind: LacingPatternKind;
       readonly minSize: number;
       readonly maxSize: number;
       readonly torsoTaperAngleDeg: number;
       readonly rawStackMm: number;
       readonly hidePricePerSqFtUsd?: number | null | undefined;
       readonly tonnageFactorTonsPerInch?: number | null | undefined;
     }

     export interface LeatherProductionReportSummary {
       readonly mode: LeatherProductionMode;
       readonly patternCount: number;
       readonly hideCutRegionId: HideCutRegionId;
       readonly hidesRequired: number;
       readonly totalGrossHideSqFt: number;
       readonly netYieldPct: number;
       readonly interlockCapacityGainRatio: number;
       readonly fastenerPostFitStatus: FastenerStackupResult['postFitStatus'] | null;
       readonly recommendedPostMm: number | null;
       readonly fastenerSafetyFactor: number | null;
       readonly workingLaceStrandCount: number | null;
       readonly spiralDiscDiameterMm: number | null;
       readonly totalCuttingRuleMm: number;
       readonly tonnageStatus: MultiPlyClickerTonnageEvaluation['tonnageStatus'];
       readonly costStatus: 'priced' | 'unpriced_todo_owner';
       readonly warnings: readonly string[];
       readonly productionSheetMarkdown: string;
     }
     ```
3. **Zero-Drift `StudioDrawer` Contextual Mount (`packages/app/src/ui/studio-drawer.ts`):**
   - `this.#productionControlsBox` (`data-testid="leather-production-controls"`) mounts directly after `this.#specialtyControlsBox` (`L981`), initialized `hidden = true`, toggled inside `#syncTemplateVisibility` (`L1920-1934`) ONLY when `kind === 'production-grading-lacing'`.
   - `#syncProductionInputsForUnit(unit)` runs right beside `#syncSpecialtyInputsForUnit(wb.displayUnit)` (`L1851-1854`), formatting `leather-prod-stack-mm` in active `mm`/`µm`/`in` while storing canonical IEEE-754 `mm` internally (`0.000 µm` parity).
   - Clicking existing `leather-build-btn` (`L878`) sends `{ kind: 'production-grading-lacing', hideId, production: { ... } }` through `callbacks.onBuildLeatherPattern(...)` -> `main.ts:2063` (**`0` lines edited in `main.ts`, `cad-client.ts`, or `viewport/**`!**).
   - Single-Side Worker Guard: `studio-drawer.ts` imports **zero** runtime symbols from `@sjcad/leather` (`type`-only imports + pure UI formatters).

---

## 4. Standards, Governing Equations, `Trap L5`–`L10`, `Q-01` Fleet, `OR-14` & `OR-18`

### 4.1 Governing Leathercraft Production Equations (`EQ-LEATH-014` & `EQ-LEATH-015`)

#### `EQ-LEATH-014` — Contoured Frustum Belt Arc-Length Synthesis, Fastener Compression/Post Stackup & Kerf-Compensated Edge-Lacing Spiral Disc
- **Contoured Frustum Belt Concentric-Arc Mapping (`Trap L5`):**
  $$r_{\text{waist}} = \frac{S}{2\pi}, \quad R_c = \frac{r_{\text{waist}}}{\sin\alpha}, \quad R_{\text{in}} = R_c - \frac{W}{2}, \quad R_{\text{out}} = R_c + \frac{W}{2}, \quad \phi = \frac{L}{R_c}$$
  $$h_{\text{camber}} = R_c\!\left(1 - \cos\frac{\phi}{2}\right), \quad H_{\text{AABB}} = R_{\text{out}} - R_{\text{in}}\cos\frac{\phi}{2}, \quad C_{\text{span}} = 2 R_{\text{out}} \sin\frac{\phi}{2}$$
  $$L_{\text{stitch,in}} = \phi(R_{\text{in}} + m), \quad L_{\text{stitch,out}} = \phi(R_{\text{out}} - m), \quad \Delta L_{\text{stitch}} = L_{\text{stitch,out}} - L_{\text{stitch,in}} = \phi(W - 2m)$$
  *Verified analytical reference (`US 36 = 914.4 mm`, `L = 1104.9 mm`, `W = 38.1 mm`, `m = 3.5 mm`, $\alpha = 10^\circ$):*
  `r_waist = 145.531280 mm`, `R_c = 838.081239 mm`, `phi = 1.31836861 rad (75.536957°)`, `camber = 175.584653 mm`, `C_span = 1049.938208 mm`, `H_AABB = 209.693528 mm`, `L_stitch_in = 1084.399368 mm`, `L_stitch_out = 1125.400632 mm`, **`Delta L_stitch = 41.001264 mm`**.
- **Fastener Post-Length, Compression Stackup & Tear-Out Mechanics (`Trap L6`):**
  $$T_{\text{raw}} = \sum_i t_i, \quad T_{\text{comp}} = T_{\text{raw}}(1 - c_{\text{comp}}), \quad T_{\text{base}} = T_{\text{comp}} + t_{\text{burr}}, \quad p = L_{\text{post}} - T_{\text{base}}$$
  - Valid fit window: $p \in [p_{\min}, p_{\max}]$ (`chicago-screw`: `[-1.5, -0.3] mm`; `double-cap-rivet` & `line-20/24-snap`: `[+1.5, +2.5] mm`; `copper-rivet-burr`: `[+1.5, +3.0] mm` above `1.2 mm` burr) AND $T_{\text{comp}} \le T_{\max,\text{rated}}$.
  - Strap-end tear-out & net-section tension:
    $$r_{\text{edge}} = \frac{e_{\text{end}}}{d_{\text{shank}}} \ge r_{\min}, \quad A_{\text{shear}} = 2\!\left(e_{\text{end}} - \frac{d_{\text{shank}}}{2}\right) T_{\text{eff}}, \quad A_{\text{net}} = (W - n_{\text{across}} d_{\text{shank}}) T_{\text{eff}}$$
    $$F_{\text{ult}} = \min\!\left(n_{\text{fast}} \tau_{\text{tear}} A_{\text{shear}},\; \sigma_{\text{tens}} A_{\text{net}}\right), \quad SF = \frac{F_{\text{ult}}}{F_{\text{design}}}$$
  *Verified reference (`T_raw = 6.40 mm`, `c_comp = 0.10` -> `T_comp = 5.76 mm`):* Chicago screw `3/16"` (`4.7625 mm`) **PASS** (`p = -0.9975 mm`), `1/4"` (`6.35 mm`) **FAIL (`bottomed-out`)**; Double-cap rivet `5/16"` (`7.9375 mm`, `p = +2.1775 mm`) **PASS**, `1/4"` (`6.35 mm`, `p = +0.59 mm`) **FAIL (`insufficient-clinch`)**, `3/8"` (`9.525 mm`, `p = +3.765 mm`) **FAIL (`post-buckling-bend`)**; tear-out (`d = 4.8 mm`, `e_end = 12.0 mm`, `W = 38.1 mm`, `T_eff = 4.0 mm`, `tau = 15 MPa`): `r_edge = 2.50`, `A_shear = 76.80 mm²`, `A_net = 133.20 mm²`, `F_shear = 1,152.0 N`.
- **2-Yard Rule Splice Schedule & Kerf-Compensated Archimedean Spiral Lace Disc (`Trap L7`):**
  $$N_{\text{strands}} = \max\!\left(1, \left\lceil \frac{L_{\text{net}}}{L_{\max} - L_{\text{splice}}} \right\rceil\right), \quad N_{\text{splices}} = N_{\text{strands}} - 1, \quad L_{\text{gross}} = L_{\text{net}} + N_{\text{splices}} L_{\text{splice}} + 2 L_{\text{tail}}$$
  $$p_{\text{spiral}} = w_{\text{lace}} + w_{\text{kerf}}, \quad R_{\text{disc}} = \sqrt{\frac{L_{\text{gross}} \cdot p_{\text{spiral}}}{\pi} + r_{\text{core}}^2}, \quad r(\theta) = r_{\text{core}} + \frac{p_{\text{spiral}}}{2\pi}\theta$$
  *Verified reference (`L_net = 3,200 mm`, `L_max = 1,828.8 mm`, `L_splice = 60 mm`, `L_tail = 50 mm`, `w_lace = 3.175 mm`, `r_core = 20 mm`):* `N_strands = 2`, `N_splices = 1`, `L_gross = 3,360 mm`; `w_kerf = 0` -> `R_disc = 61.609495 mm`; CO₂ `w_kerf = 0.14 mm` -> `R_disc = 62.812919 mm` (`+1.203424 mm`; omitting kerf narrows lace by **`4.409%`**!).

#### `EQ-LEATH-015` — Tannery Hide-Cut Region Yield (`1 ft² = 92,903.04 mm²`), Concentric-Arc Interlock Packing & Zero-Fabrication Shop BOM
- **Exact Imperial Hide Area & Anatomical Belly Exclusion (`Trap L8`):**
  $$1\text{ ft}^2 \equiv 144 \times 25.4^2\text{ mm}^2 = 92{,}903.04\text{ mm}^2 \quad (\text{exact IEEE-754})$$
  $$L_{\text{usable}} = L_{\text{hide}} - 2 m_{\text{end}}, \quad W_{\text{usable}} = W_{\text{hide}} - m_{\text{spine}} - m_{\text{belly}}$$
  *Verified reference:* `Double Bend 1350 × 1250 mm = 18.164099 ft²` (`W_usable = 1150 mm`); `Full Side 2100 × 1100 mm = 24.864633 ft²` (`m_belly = 220 mm`, `m_spine = 60 mm` -> `W_usable = 820 mm`, preventing `7` stretchy belly rows!).
- **Concentric-Arc Interlock Packing vs Naive AABB (`Trap L9`):**
  $$N_{\text{AABB}} = \left\lfloor \frac{W_{\text{usable}} + g}{H_{\text{AABB}} + g} \right\rfloor, \qquad N_{\text{interlock}} = \begin{cases} 0 & W_{\text{usable}} < H_{\text{AABB}} \\ 1 + \left\lfloor \dfrac{W_{\text{usable}} - H_{\text{AABB}}}{W + g} \right\rfloor & W_{\text{usable}} \ge H_{\text{AABB}} \end{cases}, \qquad G_{\text{interlock}} = \frac{N_{\text{interlock}}}{N_{\text{AABB}}}$$
  *Verified reference (`Double Bend W_usable = 1150 mm`, `US 36` `10°` contoured belt `W = 38.1 mm`, `H_AABB = 209.693528 mm`, `g = 4.0 mm`):* `N_AABB = 5` belts/hide vs **`N_interlock = 23` belts/hide** -> **`G_interlock = 4.600×` hide capacity gain**!
- **Zero-Fabrication Costing & Clicker Tonnage (`Trap L10`):**
  - `hidePricePerSqFtUsd == null` -> `costStatus = 'unpriced_todo_owner'`, `totalMaterialCostUsd = null`, `unitMaterialCostUsd = null` (NEVER fabricates USD rates!).
  - `tonnageFactorTonsPerInch == null` -> `tonnageStatus = 'unknown_factor'`, `requiredTonnageTons = null` via `evaluateMultiPlyClickerTonnage()`.

### 4.2 Exact Physical Conversion & Metrology Traps (`Trap L5`–`Trap L10`)

| Trap ID | Physical / Unit Failure Mode | Exact Failure Magnitude if Violated | Programmatic Guardrail & Negative Control |
| :--- | :--- | :--- | :--- |
| **`Trap L5`** | **Contoured Frustum Inner-vs-Outer Stitch Arc Differential & Inner-Radius Collapse:** Applying identical stitch hole counts to inner/outer edges of a curved belt, or ignoring frustum collapse at steep taper angles $\alpha$. | **`41.001 mm` arc differential** (`±3.7%` stitch pitch warp / leather puckering!) on `US 36` `10°` belt; self-intersecting inner arc if $R_{\text{in}} < 1.5 W$. | Independent arc-length stitch generation on $R_{\text{in}}+m$ & $R_{\text{out}}-m$; throw `LeatherProductionError` if $R_{\text{in}} < 1.5 W$ or $\alpha \notin [2^\circ, 25^\circ]$; golden test asserts exact `41.001264 mm <= 1e-6 mm`. |
| **`Trap L6`** | **Fastener Compression Stackup, Chicago-Screw Bottom-Out & Rivet Clinch/Buckle Trap:** Sizing fastener posts on uncompressed leather $T_{\text{raw}}$, choosing a Chicago screw post $> T_{\text{comp}}$, or exceeding rivet clinch window `[1.5, 2.5] mm`. | Loose rattling buckle (`bottomed-out`), popped rivet (`< 1.5 mm`), bent/crushed rivet post (`> 2.5 mm`), or strap end tear-out (`r_edge < 2.0`). | Compute $T_{\text{comp}} = T_{\text{raw}}(1 - c_{\text{comp}})$, distinct negative-recess Chicago screw vs positive-clinch rivet/snap/copper-burr windows, explicit tear-out `SF` & `r_edge`; `5`-way boundary PASS/FAIL tests! |
| **`Trap L7`** | **2-Yard Working-Strand Rule & Spiral Lace-Disc Kerf Loss:** Cutting a single >2-yard hand-lacing strand or omitting CO₂ laser kerf (`0.14 mm`) from Archimedean spiral pitch. | Shredded lace fibers during pull-through; **`4.409%` lace narrowing** (`3.035 mm` vs `3.175 mm`) and `1.203 mm` undersized disc radius on `3.2 m` lace! | Enforce `L_max = 1828.8 mm`, splice overlap `60 mm` + `2×50 mm` tails, pass `w_lace + w_kerf` into `computeSpiralLaceDiscRadius()`, verify spiral polygonal arc length matches `L_gross <= 0.5%`. |
| **`Trap L8`** | **Tannery `ft²` Unit Identity (`92,903.04 mm²`) & Full-Side Belly Exclusion Trap:** Approximating `1 ft² ≈ 100,000 mm²` or confusing `m²` with `ft²`, or cutting belt straps from stretchy `220 mm` belly zone. | **`7.64%` systematic hide under-order** (`100,000` approx), **`10.7639×`** catastrophic `m²/ft²` error, or permanently stretched belly belts (`+26.9%` fake capacity)! | Import canonical `MM2_PER_SQ_FT = 92903.04` from `specialty-cutlist.ts`; enforce `bellyExclusionMarginMm` (`220 mm` on `full-side`); negative test verifies exact `18.164099 ft²` Double Bend & belly reduction. |
| **`Trap L9`** | **Contoured Belt Concentric-Arc Interlock vs Naive AABB Trap:** Planning contoured frustum hides using upright bounding boxes (`H_AABB = 209.69 mm`) instead of radial interlock pitch (`W + g = 42.1 mm`). | **`4.60×` over-ordering of leather hides** (`5` vs `23` belts per Double Bend = `~78%` preventable waste!). | Compute BOTH `naiveAabbStripsPerHide` & interlocked `stripsPerHideCapacity`, expose `interlockCapacityGainRatio`, and flag straps exceeding `usableLengthMm` as `unplaceableSizes` (never silently clipped!). |
| **`Trap L10`** | **Zero-Fabrication Shop Costing, Clicker Tonnage & `DFM-L04` Laser Interlock Trap:** Fabricating default hide USD/ft² prices or die tons/in factors, or permitting toxic plies on CO₂ laser. | Dishonest shop quotes, clicker press overload on 20T/40T Herman Schwabe, or toxic HCl/Cr(VI) fumes. | Return `costStatus: 'unpriced_todo_owner'` (`null` USD) when unpriced, `tonnageStatus: 'unknown_factor'` (`null` tons) via `evaluateMultiPlyClickerTonnage`, and propagate `DFM-L04` safety blocks. |

### 4.3 `Q-01` Pure-TS Fleet Expansion (`105 -> 107` Shards, `0` `@anchor` Splits) & Line-Anchored Sync Map

Add exactly **`2`** fast pure-TS `@sjcad/leather` shards in Phase 26B Track C:
1. **`leather-production-grading`** (`pkg: leather`, `workspace: '@sjcad/leather'`, `mutate: 'src/production/contoured-grading-and-lacing.ts'`)
2. **`leather-production-yield`** (`pkg: leather`, `workspace: '@sjcad/leather'`, `mutate: 'src/production/hide-yield-and-shop-costing.ts'`)

| File | Exact Verified Lines (`/tmp/sjcad-w26-plan`) | Wave 26 Sync Edit | Phase |
| :--- | :--- | :--- | :--- |
| `packages/horology/stryker.config.json` | `L29` (`"break": 41`) | Ratchet `"break": 41 -> <A22 binding floor, e.g. 55..58>` | Ph. 26A Track A |
| `packages/cam/stryker.config.json` | `L44` (`"break": 46`) | Optional ratchet `46 -> 47` ONLY IF locked by `@hamilton` `A22` | Ph. 26A Track A |
| `scripts/run-lint.mjs` | `L21-76` (`app-src` `L53-61`), `L135` | Proactive `9 -> 10` `app-src-ui` (`28`) + `app-src-core` (`28`) w/ desktop cap `<= 9` ONLY IF locked by `@hamilton` `A22` | Ph. 26A Track A |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L337,343`, `L522,524`, `L1420-1500` | Sync `LINT_GROUPS` (`9 -> 10` per `A22`), `horology`/`cam` floors, & CLI negative fail controls | Ph. 26A Track A |
| `packages/leather/vitest.stryker.config.ts` | `L12` (`include: ['tests/**/*.test.ts']`) | **`0` EDITS NEEDED!** Both new `tests/production/*.test.ts` files are auto-included! | Ph. 26A Track B |
| `packages/leather/stryker.config.json` | `L34-35` (right after `specialty-cutlist.ts`; hold `L55` `"break": 42`) | Append `"src/production/contoured-grading-and-lacing.ts"` & `"src/production/hide-yield-and-shop-costing.ts"` | Ph. 26B Track C |
| `scripts/run-mutation-summary.mjs` | `L111-112` (right after `'leather-specialty-cutlist'`) | Append `'leather-production-grading'`, `'leather-production-yield'` | Ph. 26B Track C |
| `.github/workflows/mutation.yml` | `L1, L12, L411-415, L674` | Append both leather shards & update `105 -> 107` | Ph. 26B Track C |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L515-516, 612, 694-695, 727, 738, 745, 924, 1533, 1539, 1596` | Add both shard IDs & update `105 -> 107` shards / `102 -> 104` Ph. 2A / `119 -> 121` pure modules (`L925` `18` split files unchanged!) | Ph. 26B Track C |

### 4.4 `OR-14` Hover-Help (`724 -> 732` / `33`) & `shop-catalogs-v1.json` Sync

- **8 New Lexicographic Static `OR-14` Entries** (all `category: "Leathercraft"`, `0` collisions verified, `33` prefixes unchanged, `0` `M*` jargon):
  1. `leather-prod-cut-region` — Tannery Hide Cut Region (`Double Bend`, `Single Bend`, `Double Shoulder`, `Culatta`, `Full Side`)
  2. `leather-prod-fastener` — Hardware Fastener Stackup (`Chicago Screw`, `Double-Cap Rivet`, `Copper Rivet & Burr`, `Line 24 Snap`, `Line 20 Snap`)
  3. `leather-prod-lace-pattern` — Edge-Lacing Pattern (`Mexican Round Braid`, `Double Loop`, `Whip Stitch`, `Florentine`, `Running Stitch`)
  4. `leather-prod-mode` — Production Mode (`Contoured Frustum Belt`, `Graded Size-Run & Hide Yield`, `Edge-Lacing & Spiral Disc CAM`, `Hardware Fastener Stackup`)
  5. `leather-prod-size-max` — Maximum Graded Size (`US 44 in` / `EU 115 cm`)
  6. `leather-prod-size-min` — Minimum Graded Size (`US 30 in` / `EU 80 cm`)
  7. `leather-prod-stack-mm` — Fastener Raw Leather Stack Thickness (`mm` / `µm` / `in`)
  8. `leather-prod-taper-deg` — Contoured Belt Torso Taper Angle (`alpha`, `6°–18°`)
- **`shop-catalogs-v1.json` (`+0 B` prod JS):** Append `'production-grading-lacing'` to `uiSelectOptions['leather-template-select']`, add `uiSelectOptions['leather-prod-mode']`, `['leather-prod-cut-region']`, `['leather-prod-fastener']`, `['leather-prod-lace-pattern']`, and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` & `chunkCopyBlocksWorker` (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`!).

### 4.5 `OR-18` Platform & Science Manual Sync (`75 -> 77` `EQ-*`, `"1.14.0" -> "1.15.0"`, `24 -> 25` Audit Tests, `+0 B` `P-18`)

- **`docs/manual/03-leathercraft-and-surface-unrolling.md`:** Append Section `## 6. Contoured Frustum Belts, Hardware Fastener Stackup, Edge-Lacing Spiral Discs & Tannery Hide-Region Yield (EQ-LEATH-014, EQ-LEATH-015, Trap L5–L10)`.
- **`docs/manual/06-interchange-and-physical-manufacturing.md` & `docs/manual/README.md`:** Cross-link `EQ-LEATH-015` Zero-Fabrication shop BOM, `ft²` hide ordering, and `20T/40T` press check.
- **`docs/manual/formula-registry.json`:** Bump `"platformVersion": "1.14.0" -> "1.15.0"` (strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`) and append **`EQ-LEATH-014`** & **`EQ-LEATH-015`** (`75 -> 77` formulas).
- **`packages/app/tests/manual-science-audit.test.ts`:** Update `L349` (`'1.15.0'`) and `L352` (`77`), and add test `#25` executing `EQ-LEATH-014` & `EQ-LEATH-015` live (`Trap L5`–`L10`, `41.001264 mm` stitch diff, Chicago/rivet stackup flips, `62.812919 mm` kerf spiral disc, `23` vs `5` `4.60×` Double Bend interlock, Zero-Fabrication `unpriced_todo_owner`, `K-08 3×` determinism).

---

## 5. Golden Verification Strategy (Exact Tolerances)

| Verification Layer | Artifact / Test | Exact Pass Tolerance / Contract |
| :--- | :--- | :--- |
| **Pure-TS Unit (`EQ-LEATH-014`)** | `packages/leather/tests/production/contoured-grading-and-lacing.test.ts` | Contoured `US 36`/`10°` closed-form `R_c = 838.081239 mm`, `camber = 175.584653 mm`, `Delta L_stitch = 41.001264 mm` parity `<= 1e-6 mm`; frustum collapse rejection (`R_in < 1.5 W`); all `5` fasteners + exact `T_comp = 5.76 mm` PASS/FAIL boundary flips (`bottomed-out`, `insufficient-clinch`, `post-buckling-bend`, `exceeds-max-stack`, `r_edge < 2.0`); `2-yard rule` `3,200 mm -> 2 strands / 1 splice / 3,360 mm` + kerf `R_disc = 62.812919 mm <= 1e-6 mm` + spiral cut length `<= 0.5%`; `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| **Pure-TS Unit (`EQ-LEATH-015`)** | `packages/leather/tests/production/hide-yield-and-shop-costing.test.ts` | Exact `MM2_PER_SQ_FT = 92,903.04` round-trip `<= 1e-12`; `Double Bend = 18.164099 ft²` & `Full Side = 24.864633 ft²`; `full-side` `220 mm` belly exclusion proof; `23` vs `5` (`4.60×`) contoured Double Bend interlock packing proof; `unplaceableSizes` flag when strap `> usableLengthMm`; Zero-Fabrication `unpriced_todo_owner` & `unknown_factor`; `DFM-L04` laser interlock; `K-08 3×` byte-identical LF-only Markdown/JSON; `>= 92%` V8 line cov, `>= 75%` local Stryker. |
| **App / Worker / Protocol Unit** | `packages/app/tests/w26-leather-production-studio.test.ts` | `WorkerRequest` strictly `52 -> 52`; Single-Side Worker Guard (`0` runtime `@sjcad/leather` imports in `studio-drawer.ts`); `0` production edits in `main.ts`/`cad-client.ts`/`viewport/**`; `OR-14` exact `732` entries / `33` prefixes (lexicographic, `0` `M*` jargon); full Worker round-trip (`K-08 3×`, `P-13 = 0`); relax `w25-horology-chronometry.test.ts:155` (`>= 724`). |
| **Manual Audit (`OR-18`)** | `npm run manual:audit && npm run manual:build` | **`25 / 25`** PASS, `77` `EQ-*`, `"1.15.0"`, zero-CDN deterministic `dist/manual.html`. |
| **Playwright E2E (`56 -> 57`)** | `packages/app/e2e/w26-leather-production-studio.spec.ts` + `hover-help.spec.ts` | Opens StudioDrawer -> selects `'production-grading-lacing'` -> verifies `leather-production-controls` visible -> runs `contoured-belt`, `graded-size-run` (Double Bend `4.60×` interlock + BOM sheet), `lacing-spiral-disc` (2-yard splice + spiral disc SVG preview), and `fastener-stackup` (PASS vs `bottomed-out` FAIL flip + `mm`/`µm`/`in` toggle) -> resets to `'wallet'` verifying `leather-production-controls` hidden; `hover-help.spec.ts:130-133` visits `'production-grading-lacing'` (`732/33`, `0` console errors). |
| **Layer 2 Hands-On (`123 -> 127`)** | `packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts` (`4` steps `29-01`..`29-04`) | `29-01`: Open StudioDrawer -> select `'production-grading-lacing'` -> build `Contoured Frustum Belt (US 36, 10°)` showing concentric-arc SVG preview & `41.0 mm` stitch differential; `29-02`: Switch to `Graded Size-Run & Hide Yield (Double Bend)` proving `4.60×` interlock yield & Zero-Fabrication BOM sheet; `29-03`: Switch to `Edge-Lacing & Spiral Disc CAM` proving 2-yard splice schedule & spiral disc SVG pattern; `29-04`: Reset `leather-template-select` to `'wallet'` verifying `leather-production-controls` hidden. **`4/4 PROVED_FAIL`, `0` hooks, `28/28` historical golden dirs `01`–`28` untouched (`0.0000%` drift)!** |

---

## 6. Risks, Honest Unknowns, License Hygiene & Proposed `ADR 038` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & License/IP Hygiene

| ID | Risk / Unknown | Status & Mitigation |
| :--- | :--- | :--- |
| **R-01 (`P-18` Headroom)** | `v1.14.0` App JS sits at **`489,478 B`** (only **`522 B`** below `490,000 B` Target). Wave 26 Option A projects `~+3.2–5.0 KB` gross Br11 JS. | **`Unverified — needs spike`** (owned by `@hamilton` `A22`). Mitigated by: (a) offloading all `4` new `<select>` lists + template option to `shop-catalogs-v1.json` (`+0 B` prod JS), (b) composing already-bundled `@sjcad/leather` engines, and (c) executing sequential **Mandatory Stage 0A `P-18` Reclamation** (`<= 482–484 KB` entry) before Phase 26A per `A22` while strictly preserving `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms` & `e953436` two-pass catalog keys! |
| **R-02 (`Q-01` `cam-probing-pickup` CI Wall Time)** | `cam-probing-pickup` rose `23.60 -> 30.20 min` against the `38.0 min` cap in live CI run `48816608645`. | Flagged to `@hamilton` `A22` for explicit watch threshold (`> 33.0 min` triggers Wave 27 blank-line split); Wave 26's `2` new pure-TS leather shards (`<= 620` / `<= 460` LOC) project fast `~6–12 min` CI runtime (`Unverified — needs spike` in Track B local Stryker). |
| **R-03 (`Q-04` `9 -> 10` Split Timing & PSS)** | `Q-04` bench crossed `10.80 s` at `10.99 s` (`589` files / `9` groups). Splitting `app-src` (`56`) -> `app-src-ui` (`28`) + `app-src-core` (`28`) with desktop cap `<= 9` projects `~8.5–9.5 s`. | **`Unverified — needs spike`** (owned by `@hamilton` `A22` + Track A live `/usr/bin/time` measurement; `maxConcurrency = 4` keeps 2-vCPU CI PSS `<< 5.5 GB`). |
| **R-04 (Unmeasured Shop Hardware/Hide Lots)** | Exact stocked Chicago screw thread depths, per-tannery hide lot areas/prices (`$/ft²`), and die-maker tons/in factors remain `TODO-OWNER` (`OWNER-INPUTS.md` §3). | **Zero Fabrication Enforced:** All catalog tables carry `sourceTag: 'reference-default'` + `TODO-OWNER` notes; unpriced BOM returns `costStatus: 'unpriced_todo_owner'` (`null` USD); unmeasured die factor returns `tonnageStatus: 'unknown_factor'` (`null` tons). |
| **R-05 (License & IP Hygiene)** | Zero licensed ISO/ASTM/NIHS tables, zero third-party GPL assets, zero copyrighted commercial belt/bag templates committed. | **100% Clean** — pure classical geometry/mechanics & open workshop reference defaults (`MIT`/`Apache-2.0` clean). |

### 6.2 Proposed `ADR 038` Outline (For `@adams`)

1. **Decision 1 (`Stage 0A` & `NO STAGE 0B`):** Lock `@hamilton` `A22` **Mandatory Sequential Stage 0A `P-18` Reclamation** (`<= 482–484 KB` Target / `<= 484,500 B` Hard Cap, preserving `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms`, `e953436` two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker`, and `6` banned static table groups), **`NO STAGE 0B REQUIRED` (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`)**, and binding `P-18` Hard Cap Ladder.
2. **Decision 2 (Phase 26A Track A — `Q-01` Ratchets & `Q-04` `9 -> 10` Split):** Lock `A22` binding `Q-01` upward floor ratchet on `@sjcad/horology` (`41% -> 55%..58%`) & `@sjcad/cam` (`46%` vs `47%`), plus `A22` proactive `Q-04` `app-src -> app-src-ui + app-src-core` (`9 -> 10` groups, desktop cap `<= 9`), zero-regression cached corpora, and `+0 B` `P-18`.
3. **Decision 3 (Phase 26A Track B — Headless Option A, `Track A ∩ Track B = ∅`):** Ship `packages/leather/src/production/{contoured-grading-and-lacing.ts, hide-yield-and-shop-costing.ts, index.ts}` + `packages/leather/tests/production/{contoured-grading-and-lacing,hide-yield-and-shop-costing}.test.ts` (`EQ-LEATH-014`, `EQ-LEATH-015`, `Trap L5`–`L10`, `0` edits to `packages/leather/src/index.ts` or `vitest.stryker.config.ts` -> **`+0 B` App JS**, `>= 92%` V8 lines, `>= 75%` local Stryker).
4. **Decision 4 (Phase 26B Track C — Sole Integrator w/ `26B-a`/`26B-b` 70% Valve):** Wire `packages/leather/src/index.ts`, expand `Q-01` `105 -> 107` shards (`leather-production-grading`, `leather-production-yield`, `0` `@anchor` splits), wire `52 -> 52` unchanged Worker RPCs (`BUILD_LEATHER_PATTERN`, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls), mount contextual `[hidden]` `leather-production-controls` in `StudioDrawer` (`0.0000%` drift on `28/28` goldens), sync `shop-catalogs-v1.json` (two-pass refresh), `OR-14` (`724 -> 732` / `33`), `OR-18` (`75 -> 77` `EQ-*`, `"1.15.0"`, `25/25` `manual:audit`), E2E (`56 -> 57`), and Layer 2 Script `29` (`123 -> 127`, `4/4 PROVED_FAIL`).
5. **Decision 5 (Stage Close & Queued Wave 27 `v1.16.0`):** Dual `@jay` + `@hamilton` Brief `H22` certification on every PR -> tag `v1.15.0`; queue `@sjcad/leather` multi-step upward `Q-01` ratchet (`42% -> 44%/45%`) & Option B Industrial Machinery Planar Mechanism Kinematics / Bolted-Joint & Shaft-Keyway Bench for **Wave 27 (`v1.16.0`)**.
