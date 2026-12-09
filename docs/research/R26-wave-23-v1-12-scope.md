# R26 — Wave 23 (`v1.12.0`) Research Specification: Option A — Multi-Ply Specialty Leather Construction Studio (*Bombé* Crown, Curved-Mandrel Lamination, Drop-In Bag Liner w/ Mating-Seam Integer Parity, Foam-Compensated Quilting & Mystery Braid -> Compensated Per-Ply `LeatherPattern2D[]` & 1:1 Multi-Ply Cut-List CAM), Post-MBD `Q-01` Upward Ratchets (`@sjcad/horology 33% -> 41%`, Candidate `@sjcad/interchange 49% -> 50%`) & `99 -> 101`-Shard Pure-TS Fleet, `Q-04` `7 -> 8` ESLint Split, and `OR-18` Manual Sync (`69 -> 71` `EQ-*`, `"1.12.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-09`
- **Target Release:** **Wave 23 (`v1.12.0`)** — branched cleanly off `origin/main` `76c3871` (annotated tag **`v1.11.0`**, integrated code commit `0370227`, uniform version bump `9929bc8`, Stage Close PR `#196`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #1: Leathercraft; owned in-use hardware: Cobra Class 4, 20T & 40T Herman Schwabe clicker presses, Bridgeport Series I DRO, investment casting)*, [`ADR 006`](../decisions/006-surfacing-and-leathercraft.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` measured — `81/83` Parity + `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6 headless domain packages, acyclic workspace DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md) *(Wave 12 `OR-17` Embedded Leathercraft Knowledge Engine)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 034`](../decisions/034-wave-22-v1-11-architecture.md) *(Wave 22 `v1.11.0` baseline)*, and `docs/knowledge/{leather/05..08,stitching-and-lacing/03..05}.md`
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 23 `P-18` headroom audit, binary Stage 0A vs No-Stage-0A verdict, binding `Q-01` floor veto, `Q-04` RSS/timing audit, and binding metrology veto brief (`docs/analysis/A19-wave-23-p18-headroom-and-v1-12-metrology.md`). At `v1.11.0` (`76c3871` / `9929bc8`), **`P-18 = 484,762 B / 500,000 B`** (`15,238 B` reserve across strictly `3` `.js` assets: `cad.worker-D_OST2iX.js = 324,183 B`, `index-By6WY0n3.js = 137,706 B`, `occt-wasm-BEzDH1gU.js = 22,873 B`; **`4,633,543 B` WASM** `occt-wasm@5.18.6-sjcad.3` [`166,457 B` below `4.800 MB` watch]; `dist/sw.js = 2,717 B < 5,000 B`). This specification is **100% Stage-0A-agnostic**: whether Hamilton locks **`NO STAGE 0A REQUIRED`** (with an automatic `> 490,000 B` standby trim valve in Phase 23B) OR **`MANDATORY STAGE 0A REQUIRED`**, Phase 23A (`Track A || Track B`) -> Phase 23B (`Track C`) executes identically without changing a single interface or track boundary.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`{ trackRenderInfo?: boolean }`), `packages/app/occt-wasm-vite-plugin.ts`, **all `25 / 25` historical Layer 2 golden directories (`01`–`25`, `0.0000%` drift!)**, **`+0 B` WASM freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` edits to `wasm/**` or `packages/kernel/src/adapter/occt-wasm-kernel.ts`)**, `P-07 <= 475.0 ms` watch / `<= 500.0 ms` hard (`456.756 ms` verified at `v1.11.0`), `P-09 >= 60 FPS`, `P-10 >= 30 FPS`, `P-13 = 0`, `P-17 = 0`, Single-Side Worker Guard (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`), `0` `.corpus-cache/` files tracked in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Empirical `v1.11.0` Ground-Truth Audit

### 1.1 Verified `v1.11.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w23-plan`)

| Dimension | Verified `v1.11.0` (`76c3871` / `0370227` / `9929bc8`) Ground Truth | Wave 23 Implication |
| :--- | :--- | :--- |
| **Workspace Dependency DAG (`packages/*/package.json`)** | • `@sjcad/kernel` -> `occt-wasm@5.18.6-sjcad.3`<br>• `@sjcad/interchange` -> `@sjcad/kernel`, `clipper2-ts`<br>• `@sjcad/assembly` -> `@sjcad/kernel`<br>• **`@sjcad/leather` -> `@sjcad/interchange`, `@sjcad/kernel`**<br>• `@sjcad/cam` -> `@sjcad/interchange`, `@sjcad/kernel`<br>• `@sjcad/horology` -> `@sjcad/assembly`, `@sjcad/interchange`, `@sjcad/kernel`<br>• `@sjcad/app` -> all `6` headless packages + `three` | **100% Acyclic (`0` new deps):** Placing both new pure-TS modules inside `packages/leather/src/patterns/` (`specialty-construction.ts` + `specialty-cutlist.ts`) lets them call `@sjcad/interchange`'s existing `Polygon2DKernel` (`clipper2-ts`), `exportClickerDie` / `validateClickerDieBatch`, `leatherPatternToExport2DDocument`, and all existing `@sjcad/leather` physics & stitching primitives with **zero circular dependencies** and **zero edits to `packages/kernel/**`**! |
| **Vertical Inventory & Unwired Gap Truth (Zero Duplication Audit)** | • **Leathercraft (`OWNER` Rank #1):** Wave 12 shipped 31 pure modules (`materials/material-physics.ts`, `dfm/leather-dfm.ts`, `patterns/multi-layer-physics.ts`, `patterns/belt-sizing-engine.ts`, `stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts`) PLUS `StudioDrawer` & `LeatherDfmPanel`. **EMPIRICAL DISK AUDIT:** **11 / 11** specialty construction engines (`computeBombeDrapeExpansion`, `computeDropInLinerNegativeEase`, `computeCurvedLaminationKinematics`, `computeHardwareBackerPatch`, `computeRembordeCornerNotch`, `generateQuiltingGrid`, `generateMysteryBraidBlank`, `generateLacingPath`, `generateTurksHeadKnot`, `generateStructuralTack`, `solveMatingSeamParity`) have **`0` references in `packages/app/src/`**! Furthermore, `@sjcad/leather` has **ZERO** multi-ply flat-pattern synthesizer turning those equations into cut-ready `LeatherPattern2D[]` (`Face`, `Core/Âme`, `Liner`, `Pre-Quilt Oversize`, `Post-Quilt Trim`, `Mystery Braid Slit Blank`, `Dry-Hinge Glue Mask`) and **ZERO** multi-ply cut-list / rule-length / 20T–40T press-tonnage shop report!<br>• **Machinery/CAM (`OWNER` Rank #2):** Ships 2.5D/3D/3+2/4/5-axis CAM, turning, mill-turn C/Y + Swiss sub-spindle, Tri-Dexel/BVH sim, 8 posts, D-02 drawings, X-04 STEP AP242 PMI, and 3D PMI MBD (`v1.11.0`). Missing: multi-setup vise/soft-jaw/toe-clamp/rotary-tombstone fixtures & CNC touch-probing (`G65 P9811..P9814`/`G38.2`).<br>• **Horology (`OWNER` Rank #3):** Ships ISO 53 involute + epicycloidal/ogival watch gears, ISO 286 fits, friction jewels, micro-screws, 3D escapements, perpetual calendar, HG-3 movement, and PMI -> `H-04` link. Missing: mainspring torque/power-reserve & balance-hairspring isochronism/COSC chronometry physics + escapement UI (`analyzeSwissLeverEscapement` etc. have `0` app refs). | **Zero-Duplication Rule Enforced:** Do NOT duplicate `computeSpiralLaceDiscRadius` (already defined at `packages/leather/src/stitching/stitch-lace-dfm.ts:693`), `buildLaminatedPatternStack` (already in `laminated-layers.ts:172`), or scalar solvers in `multi-layer-physics.ts`. Instead, **compose** them into a true end-to-end **Multi-Ply Specialty Leather Construction Studio & Cut-List CAM Engine** delivering SJ Cad's first flagship Leathercraft release since Wave 12 (`v1.1.0`) — directly serving Owner Rank #1 vertical and 4 of 5 Leather Golden Projects (`LG-1`, `LG-2`, `LG-3`, `LG-5`)! |
| **Bundle & WASM (`P-18` @ `9929bc8`)** | App JS: **`484,762 B / 500,000 B`** (`15,238 B` reserve across strictly `3` `.js` assets: `cad.worker-D_OST2iX.js 324,183 B`, `index-By6WY0n3.js 137,706 B`, `occt-wasm-BEzDH1gU.js 22,873 B`; **`5,238 B` below `490,000 B` Target**, **`3,238 B` below `488,000 B` Stretch**); WASM: **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, frozen `+0 B`); `dist/sw.js = 2,717 B`. | Option A composes **already-bundled** `multi-layer-physics.ts`, `generators.ts`, `mating-parity.ts`, `stitch-lace-dfm.ts`, and existing `StudioDrawer` SVG preview / `L-04` Nesting / Tier-1 Export pipelines -> projects only **`~+2.4–4.2 KB` gross Br11 JS** (`cad.worker +1.6–2.8 KB`, `index +0.8–1.4 KB` post 2-pass refresh), landing **`~487.2–489.0 KB <= 490,000 B` Target** cleanly (with or without Stage 0A)! |
| **Worker RPCs (`protocol.ts:1287-1558`)** | Strictly **`52` `WorkerRequest` variants** (locked by `w20-step-ap242-pmi.test.ts:28` & `w22-3d-pmi-mbd-stackup.test.ts:44`). `BUILD_LEATHER_PATTERN` (`L1365`) already sets `cachedStudioPatterns` & `cachedActive2DDocument`, feeding `RUN_LEATHER_NESTING`, `EXPORT_TIER1_2D` (`SVG`/`DXF`/`Clicker-Die`/`HPGL`), and `VALIDATE_CLICKER_DIE_BATCH` automatically! | **`52 -> 52` UNCHANGED `WorkerRequest` RPCs!** Extend `LeatherStudioTemplateKind` (`L109`) with `'specialty-multi-ply'` and add strictly optional `specialty?` / `specialtyReport?` fields to `LeatherPatternRequestParams` (`L174`) / `LeatherPatternResultPayload` (`L191`). |
| **Mutation Testing (`Q-01`, Run `48295844058` @ `0370227`)** | **`99 / 99` live 2-vCPU CI PASS on attempt 1**, **max shard `26.73 min <= 38.0 min`** (`1,604 s`), `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, `92,646` mutants, `113` pure modules (`96` Ph. 2A + `17` Ph. 1), `18` split files; combined **`50.18%`** (`+0.32 pp`): `kernel 60.63%` (`60%`), **`interchange 51.66%`** (`49%`, `307.0 / 306 = 1.003×` @ `50%`!), **`leather 41.08%`** (`40%`, `0.040×` @ `41%`), **`horology 42.81%`** (`+9.54 pp`!, `33%`, **`23.98×` @ `41%`**, `37.20×` @ `40%`), `assembly 62.53%` (`61%`), `cam 43.66%` (`42%`). | **Dual `Q-01` Win:** (1) Track A ratchets **`@sjcad/horology 33% -> 41%`** (`+8 pp`, `23.98×` TO; or `40%` at `37.20×` TO) and evaluates candidate **`@sjcad/interchange 49% -> 50%`** (`1.003×` TO — deferring binding veto to Hamilton `A19`). (2) Track C adds **2 high-kill pure-TS shards in `@sjcad/leather`** (`leather-specialty-patterns` & `leather-specialty-cutlist`, **`99 -> 101` shards**, `113 -> 115` pure modules, **`18` split files unchanged**), lifting `@sjcad/leather` from `41.08% -> ~43.0%+` to unlock a safe `40% -> 41%` ratchet in Wave 24! |
| **ESLint (`Q-04`, `scripts/run-lint.mjs`)** | **`10.74–10.94 s < 11.8 s`** across `7` groups (`566` linted / `576` walked, `0` warnings). Live Stage Close timings: **`domain-interchange-leather = 10,637 ms`** (`163` linted = `92` interchange + `71` leather — **#1 slowest AND grows `+4` to `167` in Wave 23!**), `domain-horology-asm-cam = 10,513 ms` (`106` linted), `app-src = 10,436 ms` (`56` linted). | Split **`domain-interchange-leather`** (`163 -> 167` linted) cleanly into **`domain-interchange`** (`92`) + **`domain-leather`** (`71 -> 75`), expanding `LINT_GROUPS` **`7 -> 8`** (`w11-group-q-tools.test.ts:337,343` synced) — eliminating the #1 critical-path straggler & `+4` leather file growth with only `+1` worker process (`<< 7.0 GB` CI RSS)! |
| **Suites, Goldens, `OR-14` & `OR-18`** | `1,221/1,221` Vitest (`207` files); `53/53` E2E; `111/111` Layer 2 (`01`–`25`, `maxDiff = 0.1347%`); `OR-14 = 702` entries + `33` prefixes (`100%`, locked at `w22-3d-pmi-mbd-stackup.test.ts:191-192`!); `OR-18 = 69` `EQ-*` (`"1.11.0"`, `21/21` audit, `399,795 B` offline `dist/manual.html`, highest `EQ-LEATH-* = EQ-LEATH-011`). | Contextual `[hidden]` `leather-specialty-controls` sibling to `#gussetOptionsRow` in `StudioDrawer` (`studio-drawer.ts:878`, visible ONLY when `leather-template-select === 'specialty-multi-ply'`) guarantees **`0.0000%` drift across ALL `25 / 25` historical golden dirs (`01`–`25`)**! Ships `OR-14` `702 -> 708` entries / `33` prefixes (`0` orphans, `0` `M*` jargon per `w10-configurations.test.ts:200`), `OR-18` `69 -> 71` `EQ-*` (`EQ-LEATH-012`, `EQ-LEATH-013`, `"1.12.0"`, `22/22` audit), E2E `53 -> 54`, and Layer 2 Script `26` (`111 -> 115`, `4/4 PROVED_FAIL`, `0` hooks). |

### 1.2 Executive Recommendation (One Clear Wave 23 Architecture)

**Decisive Primary Recommendation:** Ship **Wave 23 (`v1.12.0`)** anchored on **Option A — Multi-Ply Specialty Leather Construction Studio & Shop Cut-List CAM Engine** at **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.3` frozen), **`52 -> 52` unchanged Worker RPCs**, **`0` extra WebGL draw calls**, and **`0.0000%` pixel drift across all `25 / 25` historical Layer 2 golden dirs (`01`–`25`)**, paired with 3 structural quality upgrades:

1. **Pure-TS Multi-Ply Specialty Leather Pattern Synthesizer & Cut-List CAM Engine (`@sjcad/leather`, `+0 B` WASM, Acyclic):**
   - **`packages/leather/src/patterns/specialty-construction.ts` (`[NEW]`, `<= 620 LOC`, `EQ-LEATH-012`, shard `leather-specialty-patterns`):** Composes Wave 12's unwired scalar physics (`multi-layer-physics.ts`, `generators.ts`, `mating-parity.ts`, `stitch-line.ts`) into **cut-ready multi-ply compensated `LeatherPattern2D[]`** across all **5 master-craft leather constructions**: (1) **`'bombe-strap'`** (raised *bombé* crown face blank expanded station-by-station by $\Delta W(x)$ + skived *âme* core + flat liner, `LG-1`/`LG-5`), (2) **`'curved-mandrel-strap'`** (face lengthened by $+\theta(1-k_{\text{eff}})T$, liner shortened by $-\theta k_{\text{eff}} T$, `6–10 mm` dry-hinge glue-mask crease zone, mandrel assembly jig arc, `LG-1`/`LG-5`), (3) **`'drop-in-bag-liner'`** (floating drop-in / *doublé-collé* bag liner negative ease + top-collar width blend + shortened inner gusset + `solveMatingSeamParity` integer hole lock `N_A === N_B` & Reverse French Iron slant mirroring, `LG-3`), (4) **`'quilted-panel'`** (pre-quilt oversize cut expanded by $(1 + k_{\text{quilt}})$ + post-quilt final clicker/laser trim w/ diamond stitch grid & corner fiducials + recessed `>= 4 mm` foam/Poron core, `LG-3`/`LG-2`), and (5) **`'mystery-braid-strap'`** (`×1.28` veg-tan / `×1.18` chrome-tan compensated blank + `strandCount - 1` internal cut slits + `Ø1.5 mm` anti-tear relief punch circles + solid-end fold markers, `LG-1`/`LG-4`).
   - **`packages/leather/src/patterns/specialty-cutlist.ts` (`[NEW]`, `<= 420 LOC`, `EQ-LEATH-013`, shard `leather-specialty-cutlist`):** Generates deterministic `K-08` multi-ply shop cut-lists, per-ply signed area (`mm²` / `ft²`), cutting-rule lengths (`mm` / `in`, `OR-11`), Zero-Fabrication **`20-ton` & `40-ton` Herman Schwabe** clicker-press tonnage audits, Cobra Class 4 needle/SPI setup & thread BOM (`computeStitchLaceBom`), `DFM-L04` CO₂ laser toxic-ply interlock (PVC/Kydex/chrome-tan/FKM hard-block), and Markdown/JSON bench cut-sheets (`0` timestamps, exact `25.4` `mm`/`in`/`µm` parity).
2. **Off-Thread Worker (`52 -> 52` Unchanged RPCs) & Zero-Drift Contextual `StudioDrawer` Integration (`@sjcad/app`):**
   - Extend `LeatherStudioTemplateKind` (`protocol.ts:109`) with `'specialty-multi-ply'` and route through existing `BUILD_LEATHER_PATTERN` (`protocol.ts:1365`) -> `cachedStudioPatterns` + `cachedActive2DDocument`, automatically feeding live **SVG Preview**, **`L-04` Hide Nesting**, **LightBurn `SVG`**, **R12/R2000 `DXF`**, **Zero-Kerf Clicker-Die `DXF`**, **`HPGL/PLT` Drag/Tangential Knife**, and **`20T/40T` Multi-Die Batch Validation** with **`0` extra WebGL draw calls** and **`~+2.4–4.2 KB` gross Br11 JS** (`~487.2–489.0 KB <= 490,000 B` Target!).
   - Mount contextual `[hidden]` `leather-specialty-controls` directly after `#gussetOptionsRow` (`studio-drawer.ts:878`), visible ONLY when `leather-template-select === 'specialty-multi-ply'`, guaranteeing **`0.0000%` drift across ALL `25 / 25` historical Layer 2 golden dirs (`01`–`25`)**, registering `6` new `OR-14` controls (`702 -> 708` entries, `33` prefixes, `0` orphans, `0` `M*` jargon).
3. **`Q-01` Variance-Safe Upward Ratchets, `99 -> 101`-Shard Expansion (`0` New `@anchor` Splits) & `Q-04` `7 -> 8` ESLint Split:**
   - Ratchet **`@sjcad/horology` `33% -> 41%`** (`+8 pp`, `+23.98` muts = `23.98×` TO; conservative option `40%` at `37.20×` TO) and evaluate candidate **`@sjcad/interchange` `49% -> 50%`** (`+1 pp`, `+307.0` muts = `1.003×` TO — deferring final binding floor lock to Hamilton `A19`).
   - Add 2 fast pure-TS shards in `@sjcad/leather` (`leather-specialty-patterns`, `leather-specialty-cutlist`), expanding **`99 -> 101` shards / `113 -> 115` pure modules** (`96 -> 98` Ph. 2A, **`18` split files unchanged**), lifting `@sjcad/leather` (`41.08% -> ~43.0%+`) to unlock a safe `40% -> 41%` ratchet in Wave 24.
   - Split `scripts/run-lint.mjs::LINT_GROUPS` **`7 -> 8`** (`domain-interchange-leather` -> `domain-interchange` + `domain-leather`, syncing `w11-group-q-tools.test.ts:337,343`).
4. **`OR-18` Platform & Science Manual Sync (`69 -> 71` `EQ-*`, `"1.11.0" -> "1.12.0"`, `21 -> 22` Audit Tests, `+0 B` `P-18`):**
   - Append **`EQ-LEATH-012`** & **`EQ-LEATH-013`**, update `docs/manual/{README,01-*,03-*,06-*,08-*}.md`, bump `manual-science-audit.test.ts` (`L291` `'1.12.0'`, `L294` `71`, Test `22 / 22`), ship E2E `w23-leather-specialty-construction.spec.ts` (`53 -> 54`), and ship Layer 2 Script `26` (`111 -> 115`, `4/4 PROVED_FAIL`, `0` hooks).

*(Queue **Option C — Multi-Setup Workholding, Soft-Jaw/Tombstone Fixtures & CNC Touch-Probe / Bridgeport Edge-Finder Pickup Cycles** as #1 candidate for **Wave 24**, and **Option B — Horology Mainspring Power Reserve, Balance-Hairspring Isochronism & Escapement Chronometry Workbench** for **Wave 25**!)*

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 23 Flagship Vertical Evaluation Matrix (3 Concrete Shop Candidates Across All 3 Verticals)

| Evaluation Criterion | **Option A (Leathercraft — Rank #1): Multi-Ply Specialty Leather Construction Studio (*Bombé* / Curved-Mandrel / Drop-In Liner w/ Mating-Seam Parity / Quilting / Mystery Braid) & 1:1 Cut-List CAM** *(RECOMMENDED)* | **Option B (Horology — Rank #3): Movement Energy, Mainspring Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench** | **Option C (Machinery/CAM — Rank #2): Multi-Setup Workholding (Vise / Soft-Jaw / Toe-Clamp / 4-Axis Rotary Tombstone), Op10->Op20 Flip Datum-Transfer & CNC Probing / Bridgeport Edge-Finder Pickup (`G65 P9811..P9814` / `G38.2` / DRO)** |
| :--- | :--- | :--- | :--- |
| **Owner Vertical Priority (`OWNER-INPUTS.md` §1)** | **#1 (`OWNER` Rank 1 — Leathercraft!)** — first Leather flagship in 11 releases (`v1.1.0 -> v1.12.0`); zero native SolidWorks/Fusion competition! | #3 (`OWNER` Rank 3 — Horology; `HG-3` explicitly marked `(later)`) | #2 (`OWNER` Rank 2 — Industrial Machinery) |
| **Day-1 Owned Shop Hardware Value (`OWNER-INPUTS.md` §2)** | **MAXIMUM (`3` IN-USE + `2` Buying):** Runs day-1 on owner's **Cobra Class 4** (`IN USE`), **20T & 40T Herman Schwabe clicker presses** (`IN USE`), CO₂ Laser (`LightBurn`), HPGL knife plotter, and `.DST` sewing; directly upgrades **`LG-1`, `LG-2`, `LG-3`, `LG-5`**! | No Swiss lathe or timegrapher owned yet; targets `HG-2` / `HG-3 (later)` | High on **Bridgeport Series I DRO** (`IN USE`) & **Haas Mini Mill / Tormach 1100MX** (`BUYING`); targets `MG-2`, `MG-3`, `HG-1` |
| **Empirical Codebase Gap Truth (`0` Duplication)** | **100% Verified Gap:** All 11 Wave 12 specialty solvers (`computeBombeDrapeExpansion`, `computeCurvedLaminationKinematics`, `computeDropInLinerNegativeEase`, `generateQuiltingGrid`, `generateMysteryBraidBlank`, `solveMatingSeamParity`, etc.) have **`0` app references** and **ZERO** multi-ply 2D pattern synthesizer or cut-list CAM generator! | **100% Verified Gap:** No mainspring torque/power-reserve physics, no balance-hairspring isochronism/COSC poise physics, `0` app refs to `escapements.ts` | **100% Verified Gap:** Single-setup manual `keepOutBoxes` only; no soft-jaw/tombstone generator, no Op10->Op20 flip transfer, no CNC touch-probe macros |
| **`P-18` Br11 JS Efficiency (`484,762 B / 500,000 B`, `15,238 B` reserve)** | **LEANEST (`~+2.4–4.2 KB` gross Br11)** — composes already-bundled `@sjcad/leather` physics & `StudioDrawer` SVG/Nesting/Tier-1 Export -> **`~487.2–489.0 KB <= 490,000 B` Target**! | Moderate (`~+3.2–5.2 KB` gross Br11) — new chronometry math + escapement/chronometry panel controls -> `~488.0–490.0 KB` | Heaviest (`~+3.8–6.2 KB` gross Br11) — new workholding geometry + 3-dialect probing emitters + fixture UI -> `~488.6–491.0 KB` (higher Stage 0A pressure!) |
| **`+0 B` Frozen WASM & `52 -> 52` Unchanged RPCs** | **`+0 B` WASM** (`5.18.6-sjcad.3` frozen), **`52 -> 52` unchanged RPCs** (extends existing `BUILD_LEATHER_PATTERN` -> auto-feeds `RUN_LEATHER_NESTING`, `EXPORT_TIER1_2D`, `VALIDATE_CLICKER_DIE_BATCH`!) | `+0 B` WASM, `52 -> 52` unchanged RPCs (extends `EVALUATE_HOROLOGY_FITS`) | `+0 B` WASM, `52 -> 52` unchanged RPCs (extends `GENERATE_CAM_TOOLPATH` / `POST_PROCESS_CAM_PROGRAM`) |
| **Zero-Drift Contextual UI (`25 / 25` Goldens `01`–`25`)** | **100% Provably Zero-Drift:** 1 catalog option `'specialty-multi-ply'` on `leather-template-select` (`+0 B` JS) + `[hidden]` `leather-specialty-controls` sibling to `#gussetOptionsRow` -> **`0.0000%` drift on `01`–`25`**! | Clean `[hidden]` mode inside `HorologyPanel` (`0.0000%` drift on `11-*`, `15-02`) | Clean `[hidden]` mode inside `CamPanel` (`0.0000%` drift on `12-*`, `21-*`, `24-*`) |
| **`Q-01` Mutation Synergy (`99 -> 101` Shards, `0` `@anchor` Splits)** | **HIGHEST STRATEGIC SYNERGY:** Lifts `@sjcad/leather` (stuck at `41.08%` / `40%` floor since Wave 16!) toward **`~43.0%+`** (unlocking `40% -> 41%` in Wave 24!) while Track A simultaneously ratchets `@sjcad/horology 33% -> 41%`! | Lifts `@sjcad/horology` further (`42.81% -> ~55%+`), leaving `@sjcad/leather` stuck at `41.08%` | Lifts `@sjcad/cam` (`43.66% -> ~45.5%+`), leaving `@sjcad/leather` stuck at `41.08%` |
| **Workspace DAG (`ADR 012`)** | **`100%` Acyclic (`0` new deps):** `@sjcad/leather` -> `@sjcad/interchange`, `@sjcad/kernel` | `100%` Acyclic (`@sjcad/horology`) | `100%` Acyclic (`@sjcad/cam` -> `@sjcad/interchange`) |
| **Verdict** | **DECISIVE WAVE 23 PRIMARY RECOMMENDATION** | Queue for **Wave 25** | Queue for **Wave 24** |

### 2.2 Contextual UI Mounting & Zero-Golden-Drift Matrix (`25 / 25` Historical Goldens `01`–`25` Locked)

| UI Mount Location | Impact on `07-04` (`wallet`) & `15-01` (`belt`) | Impact on `15-03..15-05` (`LeatherDfmPanel`) | Impact on `01`–`06`, `08`–`14`, `16`–`25` | `P-18` `index-*.js` Cost | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Add `'specialty-multi-ply'` to `shop-catalogs-v1.json::uiSelectOptions['leather-template-select']` + `[hidden]` `leather-specialty-controls` sibling to `#gussetOptionsRow` (`studio-drawer.ts:878`)** *(RECOMMENDED)* | **`0.0000%` drift** (`07-04` selects `'wallet'`, `15-01` selects `'belt'` -> `leather-specialty-controls.hidden = true`, `0` pixels changed!) | **`0.0000%` drift** (`LeatherDfmPanel` untouched!) | **`0.0000%` drift** | **`~+0.8–1.4 KB` Br11** (reuses existing `leather-build-btn`, `leather-svg-preview`, `nesting-run-btn`, and entire Tier-1 Export tab!) | **RECOMMENDED** |
| Add new visible section or `<details>` inside `LeatherDfmPanel` (`leather-dfm-panel.ts:263-297`) | `0.0000%` | **BREAKS `15-03`, `15-04`, `15-05`!** (Script `15` scrolls `leather-dfm-panel` vertically!) | `0.0000%` | `~+1.5 KB` | **Rejected (Violates `01`–`25` Lock!)** |
| Add a 5th tab to `StudioDrawer` tab strip | **BREAKS `07-01..07-05`, `08-04`, `13-*`, `14-*`, `15-01`, `16-*`!** (Tab strip visible on every Studio screenshot!) | `0.0000%` | Breaks all Studio goldens! | `~+1.2 KB` | **Rejected (Catastrophic Golden Break!)** |

### 2.3 `Q-04` ESLint `7 -> 8` vs `7 -> 9` Split Evaluation Matrix (`scripts/run-lint.mjs`, `566` Linted / `576` Walked Files)

Direct file walk of `scripts/run-lint.mjs` `LINT_GROUPS` cross-checked against `eslint.config.mjs` (`12` `typeAwareBlock` TypeScript project services) and Wave 22 Stage Close live per-group timings (`2026-12-09-wave-22-close.md` §2: `runParallelLint() = 10.642 s`, warm `/usr/bin/time = 10.94 s`, max RSS `1.477 GiB`):

| Split Option | Verified Live Linted (`Walked`) Buckets (`v1.11.0` -> `+W23` Files) | Max Bucket Linted | Live Critical Path & Projected Wall Clock (`< 11.8 s` Hard) | Concurrent ESLint Workers & CI RSS (`< 7.0 GB` Cap) | Verdict |
| :--- | :--- | :---: | :--- | :---: | :--- |
| **Split `domain-interchange-leather` (`163 -> 167` linted, `10,637 ms` #1 slowest!) -> `domain-interchange` (`92`) + `domain-leather` (`71 -> 75`) (`7 -> 8` Groups)** *(RECOMMENDED)* | `kernel-src-and-scripts: 74`, `kernel-tests: 67`, **`domain-interchange: 92`**, **`domain-leather: 75`**, `domain-horology-asm-cam: 106`, `app-src: 56`, `app-unit-tests: 40`, `app-e2e-handson-perf: 63` (`573` total) | **`106`** *(down from `167` — **`-36.5%`** peak bucket!)* | Eliminates `#1` straggler (`10,637 ms`) AND absorbs `+4` Wave 23 leather files cleanly -> **`~10.2–10.6 s < 11.8 s`** *(Unverified — needs spike in Track A)* | **`8` workers** (`~1.8–2.2 GiB` warm desktop / `~4.4–5.0 GB` CI `<< 7.0 GB`) | **RECOMMENDED (Pareto Optimum!)** |
| Split `domain-horology-asm-cam` (`106` linted, `10,513 ms`) -> `domain-horology-asm` (`62`) + `domain-cam` (`44`) (`7 -> 8` Groups) | Leaves **`domain-interchange-leather` at `167` linted (`171` walked)** — growing `+4` files directly on top of the `#1` slowest bucket (`10,637 ms -> ~11.0–11.3 s`!) | `167` (unbalanced!) | **Worse:** leaves `#1` slowest AND growing bucket untouched (`~11.0–11.4 s` risk!) | `8` workers | Inferior (Leaves `#1` Growing Straggler Unsplit) |
| Split BOTH `domain-interchange-leather` AND `domain-horology-asm-cam` (`7 -> 9` Groups) | `domain-interchange: 92`, `domain-leather: 75`, `domain-horology-asm: 62`, `domain-cam: 44`, `app-src: 56`, ... | `92` | **`app-src` already sits at `10,436 ms`** (`77 ms` behind `domain-horology-asm-cam`'s `10,513 ms`!) -> 9th worker saves at most **`~77 ms`** while adding 2-vCPU CI contention! | **`9` workers** (`~+0.5–0.65 GB` extra RSS & higher 2-vCPU thrash) | Inferior (Diminishing Returns `< 80 ms` vs Extra RSS/Contention) |
| Hold `7` Groups Unchanged | `domain-interchange-leather` grows `163 -> 167` linted (`171` walked) atop `10.94 s` baseline (`0.86 s` margin to `11.8 s`) | `167` | Risk of drifting to `~11.2–11.6 s` during Wave 23/24 | `7` workers | Inferior — Split proactively `7 -> 8` in Track A! |

---

## 3. Exact Headless Kernel, Specialty Leather Construction & App Data Contracts

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/` or `wasm/**` Edits, `+0 B` WASM!)

| Package | File Path | Status | Role / Pure-TS vs OCCT Boundary |
| :--- | :--- | :---: | :--- |
| `@sjcad/leather` | `packages/leather/src/patterns/specialty-construction.ts` | `[NEW]` *(Ph. 23A Track B)* | Pure-TS 5-mode Multi-Ply Specialty Leather Pattern Synthesizer (`bombe-strap`, `curved-mandrel-strap`, `drop-in-bag-liner`, `quilted-panel`, `mystery-braid-strap`) emitting cut-ready `LeatherPattern2D[]` (`EQ-LEATH-012`, `Q-01` shard `leather-specialty-patterns`, `<= 620 LOC`, `0` OCCT imports) |
| `@sjcad/leather` | `packages/leather/src/patterns/specialty-cutlist.ts` | `[NEW]` *(Ph. 23A Track B)* | Pure-TS Multi-Ply Cut-List, Signed Area (`mm²`/`ft²`), Cutting-Rule Length (`OR-11`), Zero-Fabrication `20T`/`40T` Herman Schwabe Clicker Tonnage, Cobra Class 4 BOM & `DFM-L04` CO₂ Laser Safety Interlock (`EQ-LEATH-013`, `Q-01` shard `leather-specialty-cutlist`, `<= 420 LOC`, `0` OCCT imports) |
| `@sjcad/leather` | `packages/leather/tests/patterns/specialty-construction.test.ts` | `[NEW]` *(Ph. 23A Track B)* | Pure-TS closed-form `<= 1e-9 mm` geometry, *bombé* width expansion, curved-mandrel differential `L_face - L_liner === theta * T`, drop-in negative-ease & `N_A === N_B` parity, quilt oversize & Mystery Braid relief-hole tests (auto-included by `packages/leather/vitest.stryker.config.ts:12`, `0` OCCT imports) |
| `@sjcad/leather` | `packages/leather/tests/patterns/specialty-cutlist.test.ts` | `[NEW]` *(Ph. 23A Track B)* | Pure-TS cut-list area/perimeter/tonnage, `unknown_factor` Zero-Fabrication proof, `DFM-L04` PVC/Kydex/FKM/chrome-tan laser hard-block, `mm`/`in`/`µm` `0.000 µm` unit parity, & `K-08` `3×` deterministic Markdown/JSON sheet tests (auto-included by `vitest.stryker.config.ts:12`, `0` OCCT imports) |
| `@sjcad/leather` | `packages/leather/src/patterns/index.ts` | `[EDIT]` *(Ph. 23B Track C)* | Re-export `./specialty-construction.js` & `./specialty-cutlist.js` (`0` `TS2308`; `packages/leather/src/index.ts:76` already re-exports `./patterns/index.js`) |
| `@sjcad/leather` | `packages/leather/stryker.config.json` | `[EDIT]` *(Ph. 23B Track C)* | Append `"src/patterns/specialty-construction.ts"` & `"src/patterns/specialty-cutlist.ts"` to `mutate` (`L48`, `31 -> 33`, holding `break: 40`) |
| `@sjcad/horology` | `packages/horology/stryker.config.json` | `[EDIT]` *(Ph. 23A Track A)* | Ratchet `thresholds.break: 33 -> 41` (or `40` per Hamilton `A19` binding floor lock) |
| `@sjcad/interchange` | `packages/interchange/stryker.config.json` | `[OPTIONAL EDIT]` *(Ph. 23A Track A)* | Ratchet `thresholds.break: 49 -> 50` **ONLY IF** approved by Hamilton `A19` (`1.003×` borderline TO check) |
| Root / CI / Group Q | `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Track A + Track C)* | Track A: `LINT_GROUPS` `7 -> 8` (`domain-interchange` + `domain-leather`), `Q-01` floor ratchet tests; Track C: `99 -> 101` shards (`115` pure modules, `98` Ph. 2A, `18` split files unchanged!) |
| `@sjcad/app` | `packages/app/src/worker/{protocol,cad.worker}.ts` | `[EDIT]` *(Ph. 23B Track C)* | Add `'specialty-multi-ply'` to `LeatherStudioTemplateKind` (`protocol.ts:109`), additive `specialty?` / `specialtyReport?` on `LeatherPatternRequestParams` (`L174`) / `LeatherPatternResultPayload` (`L191`) (**`52 -> 52` unchanged `WorkerRequest` RPCs!**); add `case 'specialty-multi-ply':` in `handleBuildLeatherPattern` (`cad.worker.ts:1589`) feeding SVG preview, `L-04` Nesting & Tier-1 Export! |
| `@sjcad/app` | `packages/app/src/ui/studio-drawer.ts` | `[EDIT]` *(Ph. 23B Track C)* | Mount contextual `[hidden]` `leather-specialty-controls` right after `#gussetOptionsRow` (`L878`), toggled in `#syncTemplateVisibility` (`L1766-1772`), `mm`/`µm`/`in` `0.000 µm` unit binding, `0` `M*` milestone jargon (`w10-configurations.test.ts:200`) |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 23B Track C)* | Add `'specialty-multi-ply'` to `uiSelectOptions['leather-template-select']` + `uiSelectOptions['leather-specialty-mode']` + `uiSelectOptions['leather-specialty-bombe-profile']` (`+0 B` JS!) + mandatory two-pass `collectUnifiedChunkCopyBlocks`; add `6` static entries (`702 -> 708`, `33` prefixes unchanged, `0` orphans) to `hover-help-v1.json` |
| `@sjcad/app` | `packages/app/tests/{w22-3d-pmi-mbd-stackup,w23-leather-specialty-construction,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w23-leather-specialty-construction}.spec.ts`, `packages/app/handson/scripts/26-w23-leather-specialty-construction.handson.ts`, `docs/handson/scripts/26-w23-leather-specialty-construction.md`, `docs/manual/{README,01-*,03-*,06-*,08-*,formula-registry.json}` | `[NEW]`/`[EDIT]` *(Ph. 23B Track C)* | App unit tests, `OR-14` `708/33` lock, `OR-18` `69 -> 71` (`EQ-LEATH-012`/`EQ-LEATH-013`, `"1.12.0"`, `22/22` audit), Playwright E2E (`53 -> 54`), Layer 2 Script `26` (`111 -> 115`, `4/4 PROVED_FAIL`, `0` hooks, **`25/25` historical golden dirs `01`–`25` untouched!**) |

### 3.2 Exact Pure-TS Specialty Construction Contracts (`packages/leather/src/patterns/specialty-construction.ts`, Canonical IEEE-754 `mm`)

```ts
import type { Point2D } from '../stitch-line.js';
import type { LeatherPattern2D } from './pattern-schema.js';
import type {
  BombeLongitudinalProfileResult,
  BombeProfileKind,
  CurvedLaminationKinematicsResult,
  DissimilarNeutralAxisResult,
  DropInLinerNegativeEaseResult,
  LeatherLayerStackV2,
} from './multi-layer-physics.js';
import type { MatingSeamParityResult } from '../stitching/mating-parity.js';

export type SpecialtyLeatherConstructionMode =
  | 'bombe-strap'
  | 'curved-mandrel-strap'
  | 'drop-in-bag-liner'
  | 'quilted-panel'
  | 'mystery-braid-strap';

export interface SpecialtyLeatherConstructionSpec {
  readonly mode: SpecialtyLeatherConstructionMode;
  readonly id?: string | undefined;
  readonly name?: string | undefined;
  /** Primary finished length (straps/braids) or exterior shell width (bag/quilt) in canonical mm (`> 0`). */
  readonly primaryLengthMm: number;
  /** Finished strap width or exterior shell height in canonical mm (`> 0`). */
  readonly finishedWidthMm: number;
  /** Target stitch / quilting pitch in canonical mm (default `3.85` mm). */
  readonly stitchPitchMm?: number | undefined;
  /** Inward stitch edge margin in canonical mm (default `3.5` mm). */
  readonly stitchEdgeMarginMm?: number | undefined;
  /** Optional multi-ply material stack (defaults to Horween/W&C Veg-Tan + Velodon/Core + Zermatt Calf). */
  readonly stack?: LeatherLayerStackV2 | undefined;
  /** Mode `'bombe-strap'`: crown cross-section profile, rise `h`, core width `c`, shoulder run `b`, trim allowance. */
  readonly bombe?: {
    readonly profile: BombeProfileKind;
    readonly crownHeightMm: number;
    readonly coreWidthMm?: number | undefined;
    readonly shoulderRunMm?: number | undefined;
    readonly trimAllowancePerSideMm?: number | undefined;
    readonly lugClearanceMm?: number | undefined;
  } | undefined;
  /** Mode `'curved-mandrel-strap'`: mandrel radius `R_inner` (mm) and total bend angle `theta` (deg, default `180`). */
  readonly curvedMandrel?: {
    readonly innerMandrelRadiusMm: number;
    readonly bendAngleDeg: number;
  } | undefined;
  /** Mode `'drop-in-bag-liner'`: floating drop-in vs double-colle bag liner & gusset depth (mm). */
  readonly dropInLiner?: {
    readonly attachmentMode: 'floating-drop-in' | 'full-glue-double-colle';
    readonly gussetDepthMm: number;
    readonly widthEaseMm?: number | undefined;
    readonly heightEaseMm?: number | undefined;
    readonly topCollarBlendMm?: number | undefined;
    readonly seamAllowanceMm?: number | undefined;
  } | undefined;
  /** Mode `'quilted-panel'`: diamond cell size, rotation angle (deg), foam/Poron thickness (mm), foam inset (mm). */
  readonly quilting?: {
    readonly cellWidthMm: number;
    readonly cellHeightMm?: number | undefined;
    readonly angleDeg?: number | undefined;
    readonly foamThicknessMm: number;
    readonly foamInsetMm?: number | undefined; // default 4.0 mm (Vol. 8 §6)
  } | undefined;
  /** Mode `'mystery-braid-strap'`: odd strand count (`3 | 5 | 7`), solid end length (mm), leather temper. */
  readonly mysteryBraid?: {
    readonly strandCount: 3 | 5 | 7;
    readonly solidEndMm?: number | undefined;
    readonly temper: 'veg-tan' | 'chrome-tan';
    readonly reliefHoleDiameterMm?: number | undefined; // default 1.5 mm
  } | undefined;
}

export interface SpecialtyPlyCompensationMetric {
  readonly plyId: string;
  readonly role: 'face' | 'core' | 'liner' | 'gusset' | 'pre-quilt-oversize' | 'post-quilt-trim' | 'braid-blank' | 'assembly-jig';
  readonly label: string;
  readonly rawWidthMm: number;
  readonly rawLengthMm: number;
  readonly widthDeltaMm: number;
  readonly lengthDeltaMm: number;
  readonly stitchHoleCount: number;
  readonly cutProcessSafeForCo2Laser: boolean;
}

export interface SpecialtyLeatherConstructionResult {
  readonly schemaVersion: '1.0.0';
  readonly mode: SpecialtyLeatherConstructionMode;
  readonly title: string;
  /** Cut-ready, CCW-normalized multi-ply 2D patterns compatible with `leatherPatternToExport2DDocument` & `nestLeatherPatterns`. */
  readonly patterns: readonly LeatherPattern2D[];
  readonly plyMetrics: readonly SpecialtyPlyCompensationMetric[];
  readonly neutralAxis: DissimilarNeutralAxisResult;
  readonly bombeProfile?: BombeLongitudinalProfileResult | undefined;
  readonly curvedKinematics?: CurvedLaminationKinematicsResult | undefined;
  readonly dropInLiner?: DropInLinerNegativeEaseResult | undefined;
  readonly matingSeamParity?: MatingSeamParityResult | undefined;
  readonly quiltingShrinkFactor?: number | undefined;
  readonly mysteryBraidLengthFactor?: number | undefined;
  /** Exact `true` when every paired seam in the construction satisfies `N_A === N_B`. */
  readonly allMatingSeamsMatched: boolean;
  readonly diagnostics: readonly string[];
}
```

**Exported Pure-TS Functions (`packages/leather/src/patterns/specialty-construction.ts`):**
- `buildDefaultSpecialtyStack(mode: SpecialtyLeatherConstructionMode): LeatherLayerStackV2` — deterministic default `LeatherLayerStackV2` per mode (`W&C Veg-Tan` + `Velodon`/`Salpa`/`Poron` + `Zermatt Calf`, `0` external catalog fetch required).
- `buildBombeCrownPlyPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — samples `generateBombeLongitudinalProfile` along `[0, L]`, builds exact variable-width CCW **Face Blank** (`y(x) = ±(W_fin + ΔW(x) + 2*a_trim)/2`), inset skived **Core (*Âme*)** polygon with taper ramp crease marks, and flat **Liner** with synchronized perimeter stitch lines & centerline V-notches.
- `buildCurvedMandrelPlyPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — evaluates `computeDissimilarNeutralAxis` + `computeCurvedLaminationKinematics`, builds exact compensated **Face Blank** ($L_{\text{face}} = L_0 + \theta(1 - k_{\text{eff}})T$), **Liner Blank** ($L_{\text{liner}} = L_0 - \theta k_{\text{eff}} T$, proving $L_{\text{face}} - L_{\text{liner}} = \theta T$ to `<= 1e-9 mm`!), optional **Dry-Hinge Glue-Mask** crease lines (`6–10 mm` band), and `construction`-layer **Mandrel Assembly Jig Arc** (`R_inner`, `R_NA`, `R_outer`).
- `buildDropInBagLinerPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — evaluates `computeDropInLinerNegativeEase`, builds **Exterior Shell Panel**, **Negative-Ease Drop-In Liner Panel** with smooth linear collar transition from $(W_{\text{shell}} - \Delta W_{\text{ease}})$ back to $W_{\text{shell}}$ across the top `topCollarBlendMm` rim, **Inner Liner Gusset** shortened by exact $\theta_{\text{total}} \cdot t_{\text{wall}}$, and executes `solveMatingSeamParity` locking exact `N_A === N_B` hole counts, quarter-span `0.25/0.50/0.75` V-notches, and `reverseSlantMirrorB` Reverse French Iron annotation!
- `buildQuiltedPanelPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — invokes `generateQuiltingGrid`, builds **(a) Pre-Quilt Oversize Cut Blank** expanded by exact $(1 + k_{\text{quilt}})$, **(b) Post-Quilt Final Trim Pattern** carrying diamond quilting stitch tracks & corner registration fiducials, and **(c) Recessed Foam/Poron Batting Core** inset `>= 4.0 mm` inside the stitch margin (Vol. 8 §6).
- `buildMysteryBraidPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — invokes `generateMysteryBraidBlank`, emits exact length-compensated blank (`×1.28` veg-tan / `×1.18` chrome-tan), `strandCount - 1` internal cut slits on `cut` layer, `Ø1.5 mm` CW anti-tear relief punch circles at every slit terminus, and solid-end hardware markers.
- `buildSpecialtyLeatherConstruction(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult` — unified validated dispatcher throwing `LeatherPatternError('INVALID_TEMPLATE_PARAMS', ...)` on non-finite, non-positive, or geometrically impossible inputs (e.g. `coreWidthMm >= finishedWidthMm`, `foamInsetMm < 4.0` warning/guard, `topCollarBlendMm >= finishedWidthMm`, `strandCount` even).

### 3.3 Exact Pure-TS Multi-Ply Cut-List, Clicker Tonnage & Laser Safety Contracts (`packages/leather/src/patterns/specialty-cutlist.ts`, `EQ-LEATH-013`)

```ts
import type { LeatherCutProcess } from '../dfm/leather-dfm.js';
import type { SpecialtyLeatherConstructionResult } from './specialty-construction.js';

export interface SpecialtyCutListOptions {
  readonly cutProcess: LeatherCutProcess;
  /** Optional die-maker tonnage factor (tons per linear inch of rule). Omitted/null -> Zero-Fabrication `'unknown_factor'`. */
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
  /** Batch quantity multiplier (integer >= 1, default `1`). */
  readonly batchQuantity?: number | undefined;
  /** Display unit for formatted bench Markdown cut-list (`'mm' | 'in' | 'um'`, default `'mm'`). */
  readonly displayUnit?: 'mm' | 'in' | 'um' | undefined;
  /** Stitch thread catalog ID for Cobra Class 4 & BOM estimator (default `'ae-poly-138'`). */
  readonly threadId?: string | undefined;
}

export interface SpecialtyCutListPlyRow {
  readonly plyId: string;
  readonly label: string;
  readonly role: string;
  readonly widthMm: number;
  readonly lengthMm: number;
  readonly areaMm2: number;
  readonly areaSqFt: number;
  readonly cuttingRuleLengthMm: number;
  readonly cuttingRuleLengthIn: number;
  readonly stitchHoleCount: number;
  readonly widthDeltaMm: number;
  readonly lengthDeltaMm: number;
  readonly laserSafe: boolean;
}

export interface SpecialtyCutListReport {
  readonly schemaVersion: '1.0.0';
  readonly mode: SpecialtyLeatherConstructionResult['mode'];
  readonly title: string;
  readonly cutProcess: LeatherCutProcess;
  readonly batchQuantity: number;
  readonly plyRows: readonly SpecialtyCutListPlyRow[];
  readonly totalAreaMm2: number;
  readonly totalAreaSqFt: number;
  readonly totalCuttingRuleMm: number;
  readonly totalCuttingRuleIn: number;
  readonly totalStitchHoles: number;
  /** Strict `true` iff `cutProcess === 'co2-laser'` AND any ply has `laserCutSafe === false` (`DFM-L04` hard-block!). */
  readonly co2LaserBlocked: boolean;
  readonly co2LaserBlockedPlies: readonly string[];
  /** Zero-Fabrication tonnage verdict against owner's 20-ton & 40-ton Herman Schwabe clicker presses (`OR-11`). */
  readonly tonnageStatus: 'unknown_factor' | 'fits-20t' | 'fits-40t-only' | 'exceeds-40t';
  readonly requiredTonnageTons: number | null;
  readonly recommendedPress: string;
  readonly estimatedThreadLengthMm: number;
  readonly recommendedCobraNeedleNm: number;
  /** Deterministic `K-08` LF-only zero-timestamp Markdown shop cut-list sheet. */
  readonly cutListMarkdown: string;
}
```

**Exported Pure-TS Functions (`packages/leather/src/patterns/specialty-cutlist.ts`):**
- `computePolygonPerimeterMm(ring: readonly Point2D[]): number` — closed-loop Euclidean perimeter in canonical `mm`.
- `computePatternCuttingRuleMm(pattern: LeatherPattern2D): number` — exact sum of outer `cutContour` perimeter + all interior `cutHoles` + hardware `cutContours` perimeters (`OR-11`).
- `evaluateMultiPlyClickerTonnage(totalRuleLengthMm: number, tonnageFactorTonsPerInch?: number | null): { readonly totalRuleLengthIn: number; readonly tonnageStatus: SpecialtyCutListReport['tonnageStatus']; readonly requiredTonnageTons: number | null; readonly recommendedPress: string }` — exact `MM_PER_INCH = 25.4`, Zero-Fabrication `'unknown_factor'` when omitted/null, exact `'fits-20t'` (`<= 20.0 T`), `'fits-40t-only'` (`(20.0, 40.0] T`), `'exceeds-40t'` (`> 40.0 T`) against owner's 20T & 40T Herman Schwabe presses!
- `buildSpecialtyCutListReport(result: SpecialtyLeatherConstructionResult, options: SpecialtyCutListOptions): SpecialtyCutListReport` — deterministic `K-08` cut-list & bench Markdown sheet (`0` timestamps, exact `mm`/`in`/`µm` conversion via `25.4` / `1000`, `DFM-L04` CO₂ laser safety gate).

### 3.4 Off-Thread Worker (`52 -> 52` Unchanged RPCs!), Undo/Redo & Zero-Drift UI Contract (`@sjcad/app`)

1. **Worker Protocol (`packages/app/src/worker/protocol.ts` — ZERO New `WorkerRequest` Variants, `52 -> 52` Locked!):**
   - Verified `WorkerRequest` union at `protocol.ts:1287-1558` contains **exact `52` variants** (enforced by `w20-step-ap242-pmi.test.ts:28` & `w22-3d-pmi-mbd-stackup.test.ts:44`). Wave 23 adds **ZERO** new variants!
   - Extend `LeatherStudioTemplateKind` (`protocol.ts:109`):
     ```ts
     export type LeatherStudioTemplateKind =
       | 'belt'
       | 'wallet'
       | 'watch-strap'
       | 'gusset'
       | 'specialty-multi-ply';
     ```
   - Add additive `LeatherSpecialtyRequestParams` & `LeatherSpecialtyCutListSummary` in `protocol.ts` right beside `LeatherPatternRequestParams` (`L174-189`) & `LeatherPatternResultPayload` (`L191-211`):
     ```ts
     export interface LeatherSpecialtyRequestParams {
       readonly mode: SpecialtyLeatherConstructionMode;
       readonly bombeProfile?: BombeProfileKind | undefined;
       readonly primaryLengthMm: number;
       readonly finishedWidthMm: number;
       readonly primaryParamMm: number; // crownHeight / mandrelRadius / gussetDepth / foamThickness / strandCount
       readonly stitchPitchMm: number;
       readonly cutProcess?: LeatherCutProcess | undefined;
       readonly tonnageFactorTonsPerInch?: number | null | undefined;
     }

     export interface LeatherSpecialtyCutListSummary {
       readonly mode: SpecialtyLeatherConstructionMode;
       readonly plyCount: number;
       readonly maxWidthDeltaMm: number;
       readonly maxLengthDeltaMm: number;
       readonly allMatingSeamsMatched: boolean;
       readonly totalAreaMm2: number;
       readonly totalCuttingRuleMm: number;
       readonly totalCuttingRuleIn: number;
       readonly tonnageStatus: SpecialtyCutListReport['tonnageStatus'];
       readonly requiredTonnageTons: number | null;
       readonly recommendedPress: string;
       readonly co2LaserBlocked: boolean;
       readonly recommendedCobraNeedleNm: number;
       readonly estimatedThreadLengthM: number;
       readonly cutListMarkdown: string;
     }
     ```
   - Add strictly optional `readonly specialty?: LeatherSpecialtyRequestParams | undefined;` on `LeatherPatternRequestParams` (`L188`) and `readonly specialtyReport?: LeatherSpecialtyCutListSummary | undefined;` on `LeatherPatternResultPayload` (`L209`).
   - **Worker Integration (`packages/app/src/worker/cad.worker.ts:1480-1605`):**
     - In `handleBuildLeatherPattern`, add `case 'specialty-multi-ply':` constructing `buildSpecialtyLeatherConstruction(...)` + `buildSpecialtyCutListReport(...)`, assigning `patterns = res.patterns`, `title = res.title`, populating `specialtyReport`, and setting `cachedStudioPatterns = patterns` and `cachedActive2DDocument = exportDoc` (`L1592-1600`)!
     - **Zero extra Worker handlers needed:** `RUN_LEATHER_NESTING` (`L-04`), `EXPORT_TIER1_2D` (`SVG` LightBurn, `DXF` R12/R2000, `Clicker-Die DXF`, `HPGL/PLT` Drag/Tangential), and `VALIDATE_CLICKER_DIE_BATCH` (`20T/40T`) automatically consume `cachedStudioPatterns` & `cachedActive2DDocument`!
   - **Undo/Redo Determinism:** Pure read-only 2D/multi-ply pattern synthesis over Studio state (`DocumentSession` B-Rep history `F-07`/`F-08` untouched; `P-13 = 0` WASM shapes allocated!).

2. **Contextual Zero-Drift UI (`packages/app/src/ui/studio-drawer.ts`), `OR-14` (`702 -> 708` Entries / `33` Prefixes), E2E (`53 -> 54`) & Layer 2 Script `26` (`111 -> 115`):**
   - Add `{ "value": "specialty-multi-ply", "label": "Specialty Multi-Ply (Bombé / Curved / Liner / Quilt / Braid)" }` to `shop-catalogs-v1.json::uiSelectOptions['leather-template-select']`, plus `uiSelectOptions['leather-specialty-mode']` (`5` modes) and `uiSelectOptions['leather-specialty-bombe-profile']` (`trapezoidal`, `circular-dome`, `parabolic-dome`) (`+0 B` JS!).
   - Mount `<div class="studio-specialty-box" data-testid="leather-specialty-controls" hidden>` immediately after `this.#gussetOptionsRow` (`studio-drawer.ts:878`), and update `#syncTemplateVisibility(kind)` (`studio-drawer.ts:1766-1772`):
     ```ts
     this.#specialtyControlsBox.hidden = kind !== 'specialty-multi-ply';
     ```
   - **6 Static Interactive Controls (`OR-14` `702 -> 708` entries, `33 -> 33` prefixes, lexicographically sorted, `0` orphans, `0` `M*` milestone jargon per `w10-configurations.test.ts:200`!):**
     1. `leather-specialty-mode` — Multi-ply specialty construction mode selector (`bombe-strap` / `curved-mandrel-strap` / `drop-in-bag-liner` / `quilted-panel` / `mystery-braid-strap`)
     2. `leather-specialty-bombe-profile` — Raised *bombé* crown cross-section profile (`trapezoidal` / `circular-dome` / `parabolic-dome`)
     3. `leather-specialty-length` — Primary finished length or bag shell width (`mm`/`µm`/`in` unit-bound with `0.000 µm` parity!)
     4. `leather-specialty-width` — Finished strap width or bag shell height (`mm`/`µm`/`in` unit-bound!)
     5. `leather-specialty-param-a` — Mode parameter (Crown Height `h` / Mandrel Radius `R` / Gusset Depth / Foam Thickness / Braid Strands)
     6. `leather-specialty-pitch` — Stitch / Quilting Pitch (`mm`/`µm`/`in` unit-bound!)
   - **Non-Interactive Live Readouts:** `leather-specialty-metrics` (`data-mode`, `data-ply-count`, `data-delta-w-mm`, `data-delta-l-mm`, `data-mating-parity`, `data-total-rule-mm`, `data-tonnage-status`, hidden when not specialty) and `leather-specialty-cutlist-pre` (compact scrollable cut-list preview, hidden when empty).
   - **Zero-Drift Proof Across ALL `25 / 25` Historical Golden Dirs (`01`–`25`):**
     - `01`–`06`, `08`–`14`, `16`–`25`: never select `'specialty-multi-ply'` on `leather-template-select` -> `0.0000%` drift.
     - `07-04` (`wallet`) & `15-01` (`belt`): select `'wallet'` / `'belt'` -> `leather-specialty-controls.hidden = true` & `leather-specialty-metrics.hidden = true` -> **`0.0000%` drift!**
   - **`OR-14` Live-DOM E2E Sync (`packages/app/e2e/hover-help.spec.ts:127-134`):** When `stab === 'leather'`, select `'specialty-multi-ply'` on `leather-template-select`, `await expect(page.getByTestId('leather-specialty-controls')).toBeVisible()`, `await check('studio:leather:specialty')`, and restore `'wallet'`!
   - **Anti-Defect Sync (`packages/app/tests/w22-3d-pmi-mbd-stackup.test.ts:191`):** Relax exact `702` lock in Wave 22's legacy test to `expect(entryKeys.length).toBeGreaterThanOrEqual(702);` while Wave 23's new `packages/app/tests/w23-leather-specialty-construction.test.ts` locks exact **`708` entries / `33` prefixes**, lexicographic order, `0` orphans, `0` `M*` jargon, and `52 -> 52` `WorkerRequest` count!
   - **Playwright E2E (`53 -> 54`, `packages/app/e2e/w23-leather-specialty-construction.spec.ts`, `<= 25 s`):** Builds `'bombe-strap'`, `'curved-mandrel-strap'`, and `'drop-in-bag-liner'` via real UI clicks, verifies live multi-ply SVG preview (`svg` visible with compensated contours), verifies `mm -> in -> um -> mm` `0.000 µm` unit parity on `leather-specialty-length`/`width`/`pitch`, verifies `N_A === N_B` mating-seam parity & Zero-Fabrication clicker tonnage readout, exports 1:1 LightBurn SVG & Clicker-Die DXF from Tier-1 Export tab (`0` errors), verifies `OR-14` hover card on `leather-specialty-mode`, and verifies `E-01` offline SW under `COOP`/`COEP`.
   - **Layer 2 Script `26` (`packages/app/handson/scripts/26-w23-leather-specialty-construction.handson.ts`, `4` steps `26-01..26-04`, `111 -> 115`, `4/4 PROVED_FAIL`, `0` hooks):**
     - `26-01`: Open `LEATHER -> Studio -> Leathercraft` -> select `Specialty Multi-Ply` (`bombe-strap`, `trapezoidal`) -> click `Build Pattern` -> verify live 3-ply *Bombé* SVG preview (`Face` expanded by `ΔW`, skived *Âme* core, flat `Liner`) + cut-list readout.
     - `26-02`: Switch mode to `drop-in-bag-liner`, click `Build Pattern` -> verify 3-ply negative-ease liner + collar blend + matched gusset with `N_A === N_B` mating-seam integer parity (`data-mating-parity="true"`).
     - `26-03`: Switch mode to `curved-mandrel-strap`, verify `mm -> in -> um -> mm` `0.000 µm` unit parity on length/width/pitch, click `Build Pattern`, then run `L-04 Hide Nesting` (`nesting-run-btn`) confirming all compensated plies nest cleanly (`0` overlaps, `Clipper2 Audit` PASS) and export 1:1 Clicker-Die DXF on Tier-1 Export tab (`OR-11` rule length > 0).
     - `26-04`: Switch `leather-template-select` back to `wallet` (verifying `leather-specialty-controls` hides cleanly) and close `StudioDrawer` (`WebGL: OK (0)`).

---

## 4. Standards, Governing Equations, `Q-01` Ratchets & Shards, `Q-04` Split & `OR-18` Sync

### 4.1 Governing Specialty Leather Construction Equations (`EQ-LEATH-012` & `EQ-LEATH-013`)

1. **Multi-Ply Specialty Leather Pattern Synthesis (`EQ-LEATH-012` — Volumes 5–8 & Stitch/Lace Vol. 4–5):**
   - **Raised *Bombé* Crown Transverse Width Expansion (`bombe-strap`, Vol. 7 §4.1):**
     At longitudinal station $x \in [0, L]$ with crown rise $h(x)$, core base chord $c$, shoulder bevel run $b$, and per-side *surcoupe* trim $a_{\text{trim}}$:
     $$\Delta W_{\text{trap}}(x) = 2\!\left(\sqrt{h(x)^2 + b^2} - b\right), \qquad \Delta W_{\text{circ}}(x) = 2 R_d \arcsin\!\left(\frac{c}{2 R_d}\right) - c \;\;\left(R_d = \frac{c^2 + 4 h^2}{8 h}\right)$$
     $$\Delta W_{\text{para}}(x) = \frac{c}{2}\!\left(\sqrt{1 + \alpha^2} + \frac{\operatorname{arsinh}(\alpha)}{\alpha}\right) - c \;\;\left(\alpha = \frac{4 h}{c}\right), \qquad W_{\text{face}}(x) = W_{\text{fin}} + \Delta W(x) + 2 a_{\text{trim}}$$
   - **Curved-Mandrel Differential Ply Lengths (`curved-mandrel-strap`, Vol. 5 §4 & Vol. 6 §3):**
     Given transformed-section neutral-axis factor $k_{\text{eff}} = \frac{\sum E_i t_i y_i}{T \sum E_i t_i} \in (0, 1)$, total stack thickness $T = \sum t_i$, inner mandrel radius $R_{\text{inner}}$, and bend angle $\theta > 0$:
     $$L_{\text{face}} = L_0 + \theta\,(1 - k_{\text{eff}})\,T, \qquad L_{\text{liner}} = L_0 - \theta\,k_{\text{eff}}\,T \implies L_{\text{face}} - L_{\text{liner}} \equiv \theta\,T \;\;(\le 10^{-9}\text{ mm})$$
     Compressive buckle risk triggers iff $|\varepsilon_{\text{inner}}| = \frac{k_{\text{eff}} T}{R_{\text{inner}} + k_{\text{eff}} T} > 0.018$ (`1.8%`), emitting a `6–10 mm` unglued dry-hinge glue-mask band on the `crease` layer!
   - **Drop-In Bag Liner Negative Ease & Mating-Seam Integer Parity (`drop-in-bag-liner`, Vol. 7 §6 & Stitch Vol. 5 §4):**
     $$W_{\text{liner}} = W_{\text{shell}} - (2 t_{\text{wall}} + E_w), \qquad H_{\text{liner}} = H_{\text{shell}} - (t_{\text{wall}} + E_h), \qquad \Delta P_{\text{gusset}} = \theta_{\text{total}}\,t_{\text{wall}}$$
     Top collar transitions linearly from $W_{\text{liner}}$ to $W_{\text{shell}}$ over $z \in [H_{\text{liner}} - h_{\text{blend}}, H_{\text{liner}}]$, and paired shell/gusset stitch tracks enforce exact integer parity:
     $$N_{\text{shared}} = \max\!\left(1,\;\operatorname{round}\!\left(\frac{L_A + L_B}{2\,p_{\text{target}}}\right)\right), \qquad N_{\text{holes},A} \equiv N_{\text{holes},B} = N_{\text{shared}} + 1, \qquad \theta_B = -\theta_A$$
   - **Foam-Compensated Quilting & Mystery Braid (`quilted-panel` & `mystery-braid-strap`, Stitch Vol. 2 §3 & Vol. 4):**
     $$W_{\text{pre-quilt}} = (1 + k_{\text{quilt}})\,W_{\text{fin}}, \qquad L_{\text{braid,cut}} = f_{\text{temper}}\,L_{\text{fin}} \;\;(f_{\text{veg}} = 1.28,\; f_{\text{chrome}} = 1.18)$$
     with `>= 4.0 mm` foam/Poron batting inset inside finished stitch lines and `Ø1.5 mm` anti-tear relief punch circles at every Mystery Braid slit terminus.

2. **Multi-Ply Cut-List Area, Cutting-Rule Clicker Tonnage & `DFM-L04` Interlock (`EQ-LEATH-013` — `OR-11`, `K-08`, Vol. 8):**
   - For $M$ cut plies with outer CCW contour $C_j$, interior CW cut holes $\{H_{j,r}\}$, and hardware cut contours $\{K_{j,q}\}$:
     $$A_j = \frac{1}{2}\left|\sum_{i} (x_i y_{i+1} - x_{i+1} y_i)\right| - \sum_{r} |A(H_{j,r})|, \qquad A_{\text{ft}^2} = \frac{A_{\text{mm}^2}}{92{,}903.04}$$
     $$L_{\text{rule,mm}} = \sum_{j=1}^{M}\!\left(P(C_j) + \sum_{r} P(H_{j,r}) + \sum_{q} P(K_{j,q})\right), \qquad L_{\text{rule,in}} = \frac{L_{\text{rule,mm}}}{25.4}$$
     $$F_{\text{tons}} = \begin{cases} \text{null}\;(\texttt{unknown\_factor}) & \text{if } f_{\text{die}} \text{ omitted/null (Zero-Fabrication)} \\ f_{\text{die}} \cdot L_{\text{rule,in}} & \text{with } 20\text{ T} / 40\text{ T Herman Schwabe press classification} \end{cases}$$
   - **`DFM-L04` Hard-Block Invariant:** `co2LaserBlocked === true` strictly whenever `cutProcess === 'co2-laser'` AND $\exists\,\text{ply } i$ with `laserCutSafe === false` (PVC/Kydex, chrome-tanned hide, FKM fluoroelastomer, PTFE).

---

### 4.2 `Q-01` Variance-Safe Upward Floor Ratchets & `99 -> 101`-Shard Pure-TS Fleet Plan

#### A. Exact 6-Package Mutant Math from Live 2-vCPU CI Run [`48295844058`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48295844058) (`2026-12-09-0370227-summary.json`)

Every number below is computed directly from `/tmp/sjcad-w23-plan/docs/benchmarks/mutation/2026-12-09-0370227-summary.json` (`99/99` PASS on attempt 1, **max shard `26.73 min <= 38.0 min`**, `92,646` mutants, `0` `RuntimeError`s, **combined `50.18%`**), applying Hamilton's **`marginToTimeoutRatio >= 1.00×`** anti-flap standard (deferring final binding floor veto to `@hamilton` `A19`):

| Package | `v1.11.0` Floor | `killed` | `timeout` (`TO`) | `survived` | `noCov` | `denom` (`det`) | Live Score (`0370227`) | Candidate Floor | Exact Margin (`muts` / `pp`) | `Margin / TO` | **Wave 23 Recommendation *(Final Veto: `@hamilton` `A19`)*** |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: | ---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `8,677` | `361` | `4,700` | `1,168` | `14,906` (`9,038`) | `60.6333%` | `60%` | `+94.40` (`+0.63 pp`) | `0.261×` | **HOLD `60%`** (`61%` fails immediately at `-54.66` muts) |
| **`@sjcad/interchange`** | `49%` | `9,259` | `306` | `7,687` | `1,264` | `18,516` (`9,565`) | **`51.6580%`** (`+0.68 pp`) | **`50%` (Candidate)**<br>*(`49%` Hold fallback)* | **`+307.00` (`+1.66 pp`)**<br>*(`49%`: `+492.16`)* | **`1.003×`** *(Borderline!)*<br>*(`49%`: `1.608×`)* | **CANDIDATE `49% -> 50%` (`+1 pp`, `307.0 / 306 = 1.003×`!)** — crosses `1.00×` by `+1.0` mut; defer binding lock vs `49%` Hold to `@hamilton` `A19`! |
| **`@sjcad/leather`** | `40%` | `5,673` | `271` | `7,067` | `1,460` | `14,471` (`5,944`) | `41.0753%` | `40%` | `+155.60` (`+1.08 pp`) | `0.574×` | **HOLD `40%`** (`41%` leaves `+10.89` muts = `0.040×` TO -> guaranteed flap!). Wave 23's 2 new pure-TS shards lift toward `~43.0%+` -> ratchet `41%` in Wave 24! |
| **`@sjcad/horology`** | `33%` | `565` | `1` | `385` | `371` | `1,322` (`566`) | **`42.8139%`** (`+9.54 pp`!) | **`41%` (`+8 pp`)**<br>*(`40%`: `+7 pp`; `42%`: `+9 pp`)* | **`+23.98` (`+1.81 pp`)**<br>*(`40%`: `+37.20`; `42%`: `+10.76`)* | **`23.98×` SAFE**<br>*(`40%`: `37.20×`; `42%`: `10.76×`)* | **RECOMMEND `33% -> 41%` (`+8 pp`, `23.98×` TO!)** — locks in `+8 pp` of Wave 22's `+9.54 pp` lift with comfortable `+24`-mutant cushion (or conservative `40%` at `+37.20` muts if `@hamilton` `A19` prefers `> 2.5 pp` buffer; reject `42%` at thin `+10.76` muts). |
| **`@sjcad/assembly`** | `61%` | `2,732` | `128` | `1,272` | `442` | `4,574` (`2,860`) | `62.5273%` | `61%` | `+69.86` (`+1.53 pp`) | `0.546×` | **HOLD `61%`** (`62%` shrinks to `+24.12` muts = `0.188×` TO) |
| **`@sjcad/cam`** | `42%` | `6,430` | `160` | `5,697` | `2,806` | `15,093` (`6,590`) | `43.6626%` | `42%` | `+250.94` (`+1.66 pp`) | `1.568×` | **HOLD `42%`** (`43%` stays `0.625× < 1.00×` TO) |
| **Combined (`6` Pkgs)** | `6/6` | **`33,336`** | **`1,227`** | **`26,808`** | **`7,511`** | **`68,882`** (`34,563`) | **`50.18%`** | **`60 / 50(or 49) / 40 / 41(or 40) / 61 / 42`** | `0` `RuntimeError`s | **`>= 1.00×` on raised pkgs** | **PROPOSED WAVE 23 FLOOR VECTOR *(Hamilton `A19` locks final `interchange` & `horology`!)*** |

#### B. Pure-TS `Q-01` Fleet Expansion (`99 -> 101` Shards, `113 -> 115` Pure Modules, `0` New `@anchor` Splits!)

| Stage | Shard Addition | Exact `mutate` Pattern (`.github/workflows/mutation.yml`) | Est. LOC | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 23A Track A** | `99 -> 99` (floor ratchets ONLY + `Q-04` `7 -> 8` split) | Unchanged (`max shard 26.73 min <= 38.0 min` verified in `48295844058`) | — | **`<= 26.73 min`** |
| **Phase 23B Track C (`99 -> 101`)** | 1. Add **`leather-specialty-patterns`** (`@sjcad/leather`, `17 -> 18` shards, `31 -> 32` pure modules)<br>2. Add **`leather-specialty-cutlist`** (`@sjcad/leather`, `18 -> 19` shards, `32 -> 33` pure modules) | • **`leather-specialty-patterns`**: `src/patterns/specialty-construction.ts`<br>• **`leather-specialty-cutlist`**: `src/patterns/specialty-cutlist.ts` | `<= 620 LOC`<br>`<= 420 LOC` | **`~8–14 min`**<br>**`~5–9 min`** |

#### C. Exact Line-Verified Synchronization Map Across Stryker / CI / Group Q Files (Verified Directly on `/tmp/sjcad-w23-plan`)

1. **`packages/horology/stryker.config.json`** (`L27`, Phase 23A Track A): `thresholds.break: 33 -> 41` (or `40` per Hamilton `A19`).
2. **`packages/interchange/stryker.config.json`** (`L57`, Phase 23A Track A, conditional on Hamilton `A19`): `thresholds.break: 49 -> 50` (or hold `49`).
3. **`packages/leather/stryker.config.json`** (`L48`, Phase 23B Track C): append `"src/patterns/specialty-construction.ts"` and `"src/patterns/specialty-cutlist.ts"` to `mutate` (`31 -> 33`, holding `thresholds.break: 40`).
4. **`packages/leather/vitest.stryker.config.ts`** (`L12`): **NO EDIT REQUIRED!** Already uses `include: ['tests/**/*.test.ts']` with explicit `exclude` for OCCT suites — both new pure-TS suites (`tests/patterns/specialty-construction.test.ts` & `tests/patterns/specialty-cutlist.test.ts`, `0` OCCT imports!) are included automatically!
5. **`.github/workflows/mutation.yml`** (Phase 23B Track C):
   - `L1`: `99-Shard -> 101-Shard`; `L12`: `all 99 -> 101 parallel shards`; `L644`: `Merge 99 -> 101 Shards & Enforce Package Thresholds`.
   - After `L405` (`leather-stitching-engines`): insert **`leather-specialty-patterns`** (`pkg: leather`, `workspace: '@sjcad/leather'`, `multi_shard: true`, `mutate: 'src/patterns/specialty-construction.ts'`) and **`leather-specialty-cutlist`** (`pkg: leather`, `workspace: '@sjcad/leather'`, `multi_shard: true`, `mutate: 'src/patterns/specialty-cutlist.ts'`).
6. **`scripts/run-mutation-summary.mjs`** (Phase 23B Track C):
   - `L13`: `99 -> 101 CI shards`.
   - `L110` (`leather.shards`): append `'leather-specialty-patterns'` and `'leather-specialty-cutlist'` (`17 -> 19`).
7. **`packages/kernel/tests/w11-group-q-tools.test.ts`**:
   - **Phase 23A Track A:** `L337` (`LINT_GROUPS` `toHaveLength(7) -> toHaveLength(8)`), `L343` (`7 -> 8 LINT_GROUPS`), `L520` (`interchange: 49 -> 50` if Hamilton approves), `L522` (`horology: 33 -> 41` [or `40` per Hamilton `A19`]), `L1426-1452` (update `interchange` negative-control if ratcheted + add `@sjcad/horology` negative-control verifying `< 41%` [e.g. `40` killed / `60` survived] fails CLI with `thresholds.break 41.00%`!).
   - **Phase 23B Track C:** `L515-516` (`99 -> 101`), `L612` (`totalPureModules: 96 -> 98`), `L693` (insert `'leather-specialty-patterns'`, `'leather-specialty-cutlist'` right after `'leather-stitching-engines'`), `L721/732/739/1457/1520` (`99 -> 101`, `buildComplete99ShardInputs -> buildComplete101ShardInputs` at `L1463`), `L902` (`totalMutatedFiles: 113 -> 115`), `L903` (`splitFileCount: 18` unchanged!), preserving Track A's `lockedFloors` and `LINT_GROUPS` `8`! *(Note: `L1714` `horologyExpectedFiles` stays `toHaveLength(5)` unchanged!)*

---

### 4.3 `Q-04` ESLint `7 -> 8` Parallel Group Split Specification (`scripts/run-lint.mjs`)

Verified directly inside `/tmp/sjcad-w23-plan/scripts/run-lint.mjs:17-69` (`566` linted / `576` walked files at `v1.11.0`, `10.74–10.94 s < 11.8 s`, critical path `domain-interchange-leather = 10,637 ms`):
- Replace `LINT_GROUPS[2]` (`domain-interchange-leather`, `scripts/run-lint.mjs:32-35`, `163` linted / `167` walked = `92` interchange + `71` leather) with two disjoint groups:
  ```js
  Object.freeze({
    id: 'domain-interchange',
    args: Object.freeze(['packages/interchange', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-leather',
    args: Object.freeze(['packages/leather', '--max-warnings=0']),
  }),
  ```
- **Mandatory Deterministic Live Per-Group Check in Track A (Step 0):** Run uncontended desktop `runParallelLint()` printing `results.map(r => [r.id, r.durationMs])` before and after splitting `domain-interchange-leather`, confirming **`domain-interchange` + `domain-leather`** cuts the `#1` growing bucket (`163 -> 92 & 71..75` linted), proves **`< 11.8 s` hard (`<= 10.6 s` target)**, warm desktop RSS `< 2.5 GiB` / projected CI RSS `< 5.2 GB << 7.0 GB`, `0` warnings, and `100%` file-walk parity (`w11-group-q-tools.test.ts:337` `toHaveLength(8)` & `L343` `8 LINT_GROUPS`).

---

### 4.4 `OR-18` Platform & Science Manual Sync (`69 -> 71` `EQ-*`, `"1.11.0" -> "1.12.0"`, `21 -> 22` Audit Tests, `+0 B` `P-18`)

Verified directly inside `/tmp/sjcad-w23-plan/docs/manual/formula-registry.json` (`platformVersion: "1.11.0"`, `69` formulas, highest `EQ-LEATH-*` = `EQ-LEATH-011`) and `/tmp/sjcad-w23-plan/packages/app/tests/manual-science-audit.test.ts` (`L291` `'1.11.0'`, `L294` `69`, `21` `it(...)` tests):

- **Version Bump (`docs/manual/formula-registry.json:3`):** `"1.11.0" -> "1.12.0"`, `formulas.length: 69 -> 71`.
- **2 Collision-Free New Registry Entries:**
  1. **`EQ-LEATH-012`** — *Multi-Ply Specialty Leather Pattern Synthesis: Longitudinal Bombé Crown Expansion, Curved-Mandrel Ply Differential, Drop-In Bag Liner Negative Ease w/ Mating-Seam Parity, Pre/Post-Quilt Expansion & Mystery Braid Blank (`L-01` / `L-05` / `K-08`)*:
     - Chapter: `docs/manual/03-leathercraft-and-surface-unrolling.md` (`domain: "leather"`, `provenance: "exact-analytical"`)
     - Formula: `W_face(x) = W_fin + DeltaW_bombe(x) + 2*a_trim; L_face = L_0 + theta*(1-k_eff)*T; L_liner = L_0 - theta*k_eff*T (L_face - L_liner = theta*T); W_liner = W_shell - (2*t_wall + E_w); N_A = N_B = max(1, round((L_A+L_B)/(2*p))) + 1; W_preQuilt = (1+k_quilt)*W_fin; L_braid = f_temper*L_fin`
     - Source files: `packages/leather/src/patterns/specialty-construction.ts`, `packages/leather/src/patterns/multi-layer-physics.ts`
     - Exported symbols: `buildDefaultSpecialtyStack`, `buildBombeCrownPlyPatterns`, `buildCurvedMandrelPlyPatterns`, `buildDropInBagLinerPatterns`, `buildQuiltedPanelPatterns`, `buildMysteryBraidPatterns`, `buildSpecialtyLeatherConstruction`
     - Verification tests: `packages/leather/tests/patterns/specialty-construction.test.ts`, `packages/app/tests/manual-science-audit.test.ts`
     - Benchmark IDs: `["L-01", "L-05", "K-08"]`
  2. **`EQ-LEATH-013`** — *Multi-Ply Leather Cut-List Area, Cutting-Rule Clicker-Press Tonnage (`20T`/`40T` Herman Schwabe, Zero-Fabrication) & `DFM-L04` CO₂ Laser Interlock (`K-08`)*:
     - Chapter: `docs/manual/06-interchange-and-physical-manufacturing.md` (`domain: "leather"`, `provenance: "normative"`)
     - Formula: `A_ft2 = A_mm2 / 92903.04; L_rule_in = sum(P(outer) + sum(P(holes))) / 25.4; F_tons = f_die * L_rule_in (null/'unknown_factor' if f_die omitted); co2LaserBlocked <=> (cutProcess==='co2-laser') && exists(ply: laserCutSafe===false)`
     - Source files: `packages/leather/src/patterns/specialty-cutlist.ts`
     - Exported symbols: `computePolygonPerimeterMm`, `computePatternCuttingRuleMm`, `evaluateMultiPlyClickerTonnage`, `buildSpecialtyCutListReport`
     - Verification tests: `packages/leather/tests/patterns/specialty-cutlist.test.ts`, `packages/app/tests/manual-science-audit.test.ts`
     - Benchmark IDs: `["K-08", "X-06", "X-07"]`
- **Manual Chapters Updated:** `docs/manual/README.md`, `01-platform-architecture-and-precision.md`, `03-leathercraft-and-surface-unrolling.md`, `06-interchange-and-physical-manufacturing.md`, `08-calibration-accuracy-audit-and-diagnostics.md` (zero CDN links; offline `dist/manual.html` rebuilt cleanly, `+0 B` `P-18`).
- **Executable Audit (`packages/app/tests/manual-science-audit.test.ts`):** Update `L291` (`'1.11.0' -> '1.12.0'`), `L294` (`69 -> 71`), and append **Test `22 / 22`** (`EQ-LEATH-012` & `EQ-LEATH-013`) proving live *bombé* width expansion `<= 1e-9 mm`, curved-mandrel `L_face - L_liner === theta * T <= 1e-9 mm`, drop-in bag liner `N_A === N_B` mating-seam parity, Zero-Fabrication `unknown_factor` vs `20T/40T` tonnage math, `DFM-L04` PVC/Kydex CO₂ laser hard-block, and `K-08` `3×` byte-identical cut-list Markdown & LightBurn SVG / Clicker-Die DXF export!

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero weakened tolerances:

| Verification Gate | Exact Analytical / Physical Test Case | Pass Tolerance / Invariant |
| :--- | :--- | :--- |
| **1. *Bombé* Crown Width Expansion (`EQ-LEATH-012`, `LG-1`/`LG-5`)** | `W_fin = 20 mm`, `c = 12 mm`, `h = 2.0 mm`, `b = 3.0 mm` (`trapezoidal`), plus `circular-dome` & `parabolic-dome` at `trim = 1.5 mm/side` | Analytical `ΔW_trap = 2*(sqrt(4+9) - 3) = 1.211102551 mm`, `W_face_peak = 24.211102551 mm` matched within **`<= 1e-9 mm`**; flat liner exact `20.000000 mm`; core width `< W_fin - 2*edgeMargin`; CCW outer winding `100%` |
| **2. Curved-Mandrel Ply Differential (`EQ-LEATH-012`, `LG-1`/`LG-5`)** | Dissimilar stack (`2.4 mm` 60 MPa veg-tan face + `1.2 mm` 15 MPa Zermatt liner, `T = 3.6 mm`) over `R_inner = 30 mm` (`theta = 180° = pi rad`) and sharp fold `R_inner = 8 mm` | `k_eff = (15*1.2*0.6 + 60*2.4*2.4)/(3.6*(18+144)) = 0.611111111`; `L_face - L_liner === pi * 3.6 = 11.309733553 mm` within **`<= 1e-9 mm`**; `hasBuckleRisk === true` & `6–10 mm` dry-hinge crease emitted on `R = 8 mm`! |
| **3. Drop-In Bag Liner & Mating-Seam Integer Parity (`EQ-LEATH-012`, `LG-3`)** | Shell `240 × 180 × 80 mm`, `t_wall = 3.6 mm`, `E_w = 3.0 mm`, `E_h = 4.0 mm`, `topCollarBlendMm = 25 mm`, `p_target = 3.85 mm` | `W_liner = 240 - 10.2 = 229.800 mm`, `H_liner = 180 - 7.6 = 172.400 mm`, top collar blends smoothly to exact `240.000 mm` at `y = H_liner`; `gussetPerimeterReduction = pi * 3.6`; **`panelA.holeCount === panelB.holeCount === N_shared + 1`** strictly; `theta_B === -theta_A`; quarter-span notches at `0.25/0.50/0.75` (`<= 1e-9 mm`)! |
| **4. Quilting Oversize & Mystery Braid Blanks (`EQ-LEATH-012`, `LG-3`/`LG-1`)** | `200 × 150 mm` quilted panel w/ `3.0 mm` Poron foam (`inset = 4.0 mm`); `300 × 30 mm` 3-strand veg-tan Mystery Braid | Pre-quilt oversize equals `(1 + k_quilt) * [200, 150]` (`<= 1e-9 mm`); Poron core inset `>= 4.0 mm` inside stitch perimeter; Mystery Braid length exact `1.28 * 300 = 384.000 mm` with `2` internal cut slits + `4` `Ø1.5 mm` CW relief circles! |
| **5. Multi-Ply Cut-List, Clicker Tonnage & `DFM-L04` Negative Controls (`EQ-LEATH-013`)** | Evaluate cut-list on all 5 modes with (a) omitted tonnage factor, (b) `0.45 tons/in`, (c) oversized die `> 40T`, and (d) Kydex/PVC ply under `co2-laser`; test `mm <-> in <-> µm` unit parity | (a) `tonnageStatus === 'unknown_factor'`, `requiredTonnageTons === null` (Zero-Fabrication!); (b) `requiredTonnageTons === 0.45 * (L_rule_mm / 25.4)` (`<= 1e-9`); (c) `'exceeds-40t'`; (d) **`co2LaserBlocked === true`**; `0.000 µm` unit round-trip; `K-08` `3×` SHA-256 byte-identical Markdown, SVG, DXF, Clicker-Die DXF & HPGL! |
| **6. `Q-01`, `Q-02`, `Q-04`, `P-18`, `OR-14`, `OR-18`, E2E & Layer 2** | Local Stryker on `leather-specialty-patterns` & `leather-specialty-cutlist`; `test:coverage`; `npm run lint` (`8` groups); `check-bundle-size.mjs`; `manual:audit` (`22/22`); E2E (`54/54`); Layer 2 (`01`–`26`) | Local Stryker **`>= 75%`** (`0` `RuntimeError`s); V8 lines **`>= 92%`** on new pure modules; `Q-04 < 11.8 s` (`0` warnings, `8` groups); `+0 B` WASM (`4,633,543 B`), `P-18 <=` Hamilton's binding cap; `OR-14` `708` entries + `33` prefixes (`100%`, `0` orphans, `0` `M*` jargon); Layer 2 **`115/115 PASS`**, Script `26` **`4/4 PROVED_FAIL`** (`0` hooks), **`0.0000%` drift on ALL `25 / 25` historical golden dirs (`01`–`25`)!** |

---

## 6. Risks, Anti-Defect Register, Stage-0A-Agnostic Track Decomposition & Proposed `ADR 035` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & Empirical Anti-Defect Catches

1. **Exact `P-18` Br11 JS Landing & Stage 0A Ruling (`Unverified — needs spike`):** Starting from `484,762 B` (`15,238 B` reserve vs `500,000 B`; `5,238 B` below `490,000 B` Target), Option A projects **`~+2.4–4.2 KB` gross Br11 JS** (`~487.2–489.0 KB` post mandatory two-pass `collectUnifiedChunkCopyBlocks`). Hamilton's `A19` owns the binding **`NO STAGE 0A REQUIRED`** (w/ `> 490,000 B` standby trim valve) vs **`MANDATORY STAGE 0A`** ruling. Track A, Track B, and Track C require zero structural changes under either ruling.
2. **Borderline `@sjcad/interchange` `49% -> 50%` Ratchet (`1.003×` TO) (`Unverified — needs spike`):** Live run `48295844058` (`0370227`) gives `9,565 / 18,516` (`51.6580%`, `TO=306`, margin above `50%` = `+307.00` = `1.003×`). Defer final binding `50%` vs `49%` decision to Hamilton `A19`.
3. **Exact 2-vCPU CI Runtime of New Shards (`leather-specialty-patterns`, `leather-specialty-cutlist`) (`Unverified — needs spike`):** Projected `~8–14 min` and `~5–9 min` (well under `38.0 min`, `0` new `@anchor` splits).
4. **Exact Desktop `Q-04` Wall-Clock After `7 -> 8` Split (`Unverified — needs spike`):** Projected `~10.2–10.6 s < 11.8 s`, empirically verified in Track A Step 0 before locking `scripts/run-lint.mjs`.
5. **Four Direct-Disk Anti-Defect Catches Verified on `/tmp/sjcad-w23-plan`:**
   - **Catch #1 (`packages/app/tests/w22-3d-pmi-mbd-stackup.test.ts:191`):** Line `191` asserts `expect(entryKeys).toHaveLength(702)`. Track C MUST update `L191` to `expect(entryKeys.length).toBeGreaterThanOrEqual(702)` while `w23-leather-specialty-construction.test.ts` locks exact **`708` entries / `33` prefixes**!
   - **Catch #2 (`packages/app/tests/w10-configurations.test.ts:200`):** Enforces **ZERO uppercase `M\d+` milestone labels** anywhere in `packages/app/src/ui/studio-drawer.ts`! Use clean shop labels only (e.g., `"Specialty Multi-Ply"`, `"Bombé Crown"` — NEVER `"M4.3"` or `"M12"`!).
   - **Catch #3 (`packages/leather/vitest.stryker.config.ts:12`):** Uses `include: ['tests/**/*.test.ts']` with an explicit OCCT `exclude` list. Keep Track B's 2 test files (`tests/patterns/specialty-construction.test.ts`, `tests/patterns/specialty-cutlist.test.ts`) **100% OCCT-free** so StrykerJS picks them up cleanly with `0` `RuntimeError`s and `0` config touches in Track B!
   - **Catch #4 (`packages/leather/src/stitching/stitch-lace-dfm.ts:693` & `packages/leather/src/patterns/laminated-layers.ts:172`):** `computeSpiralLaceDiscRadius` and `buildLaminatedPatternStack` ALREADY exist — compose them cleanly rather than duplicating!

### 6.2 Stage-0A-Agnostic Disjoint Wave 23 Track Decomposition (`[Optional Stage 0A]` -> `Phase 23A [Track A ∩ Track B = ∅]` -> `Phase 23B [Track C]` -> `Stage Close`)

**Zero Cross-Track Collisions Proven (`Track A ∩ Track B = ∅`, ZERO shared files, ZERO `TS2305` cross-package compile hazards!):**

| Phase / Track | Branch | Strict Exclusive Writable Allowlist | Key Deliverable & Exit Gate |
| :--- | :--- | :--- | :--- |
| *(Optional, ONLY if Hamilton `A19` locks `MANDATORY STAGE 0A`)* **Stage 0A** (`W23-STAGE0A-P18-RECLAMATION`) | `chore/wave-23-seam-prep` | Strictly zero-behavior-change `P-18` targets locked by Hamilton `A19` + `docs/handoffs/sessions/<date>-wave-23-stage0a.md` | Restores Hamilton's Stage 0A `P-18` target, `+0 B` WASM, `25/25` historical golden dirs untouched |
| **Phase 23A — Track A** (`W23-Q01-RATCHET-AND-Q04-SPLIT`) | `feat/wave-23-track-a` | `packages/horology/stryker.config.json`, *(conditionally `packages/interchange/stryker.config.json` per `A19`)*, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `docs/handoffs/sessions/<date>-wave-23-track-a.md` | Ratchets `@sjcad/horology 33% -> 41%` (or `40%` per `A19`) & conditionally `@sjcad/interchange 49% -> 50%`; splits `LINT_GROUPS 7 -> 8` (`domain-interchange` + `domain-leather`); desktop cached corpora zero-regression (`X-03`/`F-02`/`X-05`, `P-13 = 0`); `+0 B` App JS, `+0 B` WASM |
| **Phase 23A — Track B** (`W23-HEADLESS-LEATHER-SPECIALTY`) | `feat/wave-23-track-b` | **Strictly 4 NEW code/test files ONLY:** `packages/leather/src/patterns/specialty-construction.ts`, `packages/leather/src/patterns/specialty-cutlist.ts`, `packages/leather/tests/patterns/specialty-construction.test.ts`, `packages/leather/tests/patterns/specialty-cutlist.test.ts`, plus `docs/handoffs/sessions/<date>-wave-23-track-b.md` *(NEVER touches `patterns/index.ts`, `leather/src/index.ts`, `stryker.config.json`, or `vitest.stryker.config.ts`!)* | Complete pure-TS 5-mode Multi-Ply Specialty Construction Synthesizer (`EQ-LEATH-012`) & Multi-Ply Cut-List/Tonnage/`DFM-L04` Engine (`EQ-LEATH-013`); `<= 1e-9 mm` closed-form checks, V8 `>= 92%` lines, local Stryker `>= 75%` (`0` `RuntimeError`s), `+0 B` App JS (unbarreled), `+0 B` WASM |
| **Phase 23B — Track C** (`W23-APP-LEATHER-SPECIALTY-AND-V1-12`, Sole Integrator w/ `23B-a`/`23B-b` 70% Valve) | `feat/wave-23-track-c` | `packages/leather/src/patterns/index.ts`, `packages/leather/stryker.config.json`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/src/worker/{protocol,cad.worker}.ts`, `packages/app/src/ui/studio-drawer.ts`, `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json`, `packages/app/tests/{w22-3d-pmi-mbd-stackup,w23-leather-specialty-construction,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w23-leather-specialty-construction}.spec.ts`, `packages/app/handson/scripts/26-w23-leather-specialty-construction.handson.ts`, `docs/handson/scripts/26-w23-leather-specialty-construction.md`, `docs/handson/goldens/26-w23-leather-specialty-construction/**`, `docs/manual/{README,01-*,03-*,06-*,08-*,formula-registry.json}`, `docs/handoffs/sessions/<date>-wave-23-track-c.md` | Wires barrels (`0` `TS2308`), expands `Q-01` `99 -> 101` shards (`115` pure modules, `98` Ph. 2A, `18` split files unchanged), wires `52 -> 52` RPCs (`BUILD_LEATHER_PATTERN` -> auto-feeds `L-04` Nesting & Tier-1 Export!), mounts contextual `[hidden]` `leather-specialty-controls` (`0.0000%` drift on `01`–`25`, `0` `M*` jargon), mandatory 2-pass `shop-catalogs-v1.json` refresh (w/ standby `> 490 KB` trim valve if needed), `OR-14` `702 -> 708` / `33` (`100%`), `OR-18` `69 -> 71` (`"1.12.0"`, `22/22`), E2E `54/54`, Layer 2 Script `26` (`4/4 PROVED_FAIL`, `115/115`, `25/25` historical dirs untouched!), `P-18 <=` Hamilton's cap, `+0 B` WASM |
| **Stage Close** (`chore/wave-23-close` -> `v1.12.0`) | `chore/wave-23-close` | Uniform `1.11.0 -> 1.12.0` `package.json`s + lockfile (`9` files, `+17/-17`), `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/**`, `docs/handoffs/**`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/{INBOX,NEXT-CHAT}.md` | Uncontended desktop `verify`, `Q-02`, live 2-vCPU CI `101/101` `Q-01` (`<= 38.0 min`, `6/6` floors PASS, `@sjcad/leather` lifted toward `~43%`!), live 3-OS `E-02`, fresh cached corpora (`X-03`/`F-02`/`X-05`), Layer 2 `115/115` (`01`–`26`), `bench --check-regression` vs `v1.11.0` (`9929bc8`), Dual `@jay` + `@hamilton` Brief `H19` Sign-Off -> cut annotated tag **`v1.12.0`**! |

*(Recommended Phase 23A merge order: **`Track A -> Track B`** — `0` merge conflicts in either order!)*

### 6.3 Proposed `ADR 035` Outline for Adams (`@adams`)

1. **Decision 1 — `P-18` Headroom Strategy (Hamilton `A19` Binding Stage 0A vs Standby `> 490,000 B` Trim Valve Verdict) & Strict `+0 B` WASM Freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` `wasm/**` or `occt-wasm-kernel.ts` Edits).**
2. **Decision 2 — Flagship Shop Vertical: Option A — Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM Engine (`@sjcad/leather` `specialty-construction.ts` + `specialty-cutlist.ts`, Acyclic, `52 -> 52` Unchanged Worker RPCs, Contextual `[hidden]` `leather-specialty-controls` in `StudioDrawer` Preserving `25/25` Historical Golden Dirs `01`–`25`, `OR-14` `702 -> 708` / `33`, E2E `53 -> 54`, Layer 2 Script `26` `111 -> 115`).**
3. **Decision 3 — `Q-01` Variance-Safe Upward Ratchets (`@sjcad/horology 33% -> 41%` [or `40%`] & Candidate `@sjcad/interchange 49% -> 50%` Locked by Hamilton `A19`) & `99 -> 101`-Shard Pure-TS Fleet Expansion (`leather-specialty-patterns`, `leather-specialty-cutlist`, `115` Pure Modules, `18` Split Files Unchanged).**
4. **Decision 4 — `Q-04` ESLint `7 -> 8` Parallel Group Split (`domain-interchange-leather` -> `domain-interchange` + `domain-leather`, `w11-group-q-tools.test.ts:337,343` Synced, Deterministic Live Per-Group Check in Track A).**
5. **Decision 5 — `OR-18` Platform & Science Manual Sync (`69 -> 71` `EQ-*`: `EQ-LEATH-012`, `EQ-LEATH-013`, `"1.11.0" -> "1.12.0"`, `22/22` Audit) & Mandatory Dual `@jay` + `@hamilton` Brief `H19` Per-PR Metrology Veto Gates.**
6. **Decision 6 — Queued Next Waves:** Queue **Option C (Multi-Setup Workholding, Soft-Jaw/Tombstone Fixtures & CNC Probing / Bridgeport Edge-Finder Pickup)** as #1 flagship for **Wave 24 (`v1.13.0`)** and **Option B (Horology Mainspring Power Reserve, Balance-Hairspring Isochronism & Escapement Chronometry Workbench)** for **Wave 25 (`v1.14.0`)**.
