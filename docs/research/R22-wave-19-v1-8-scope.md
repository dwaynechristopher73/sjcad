# R22 — Wave 19 (`v1.8.0`) Research Specification: Flagship `D-02` Phase 2 (ISO 1101 / ASME Y14.5 GD&T Feature Control Frames, Datum Triangles, Multi-Sheet PDF 1.4 Drawings & Bridgeport DRO Hole Coordinate Tables), `Q-01` CI Margin & Safe Floor Ratchets (`91 -> 92 -> 93` Shards), Honest `+0 B` WASM Corpus Parity (`INFRA-WASM-3` Deferred to Wave 20), Zero-Weakening `S-05`/`S-06` Sampling Fix, and `OR-18` Manual Sync (`62 -> 64` `EQ-*`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-07`
- **Target Release:** **Wave 19 (`v1.8.0`)** — branched cleanly off `origin/main` `49b76f4` (annotated tag **`v1.7.0`**, integrated release code commit `9922e03`, release commit `c6870ce`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`REFERENCE-SPECS.md`](../architecture/REFERENCE-SPECS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(amended `82/25/5`)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 029`](../decisions/029-wave-17-v1-6-architecture.md), [`ADR 030`](../decisions/030-wave-18-v1-7-architecture.md), [`R20`](./R20-wave-17-v1-6-scope.md), [`R21`](./R21-wave-18-v1-7-scope.md)
- **Coordination Dependency:** Pairs directly with Hamilton's (`@hamilton`) Wave 19 `P-18` headroom & metrology analysis (`docs/analysis/A15-wave-19-p18-and-v1-8-metrology.md`). At `v1.7.0` (`49b76f4` / `9922e03`), **`P-18 = 484,742 B / 500,000 B`** (`15,258 B` reserve below immutable `500,000 B`, `5,258 B` below `490,000 B` Target across strictly `3` `.js` assets: `cad.worker-CETi70P9.js = 319,651 B`, `index-DQ_7Rx7H.js = 142,210 B`, `occt-wasm-DjDGCupl.js = 22,881 B`; **`4,625,179 B` WASM `occt-wasm@5.18.6-sjcad.2` remains strictly `+0 B` unchanged**; `dist/sw.js = 2,717 B < 5,000 B`). Hamilton owns the binding Stage 0 vs No-Stage-0 `P-18` verdict and mandatory **Brief `H15`** metrology veto gate.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`, **`wasm/**` (`occt-wasm@5.18.6-sjcad.2` = `4,625,179 B`, strictly `+0 B` WASM)**, `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` `RangeError` lock, `00000754`'s `1e12 mm` C++ `BRepMesh` guard, `X-03 <= 1e-6`, `S-05 <= 4 ms / <= 16 ms`, `S-06 <= 50 ms`, `DEFAULT_MAX_REGRESSION_RATIO = 0.25`, `P-07 <= 500 ms` (`<= 475 ms` watch), `P-13 = 0`, `P-17 = 0`, `0` corpus CAD files in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Verified `v1.7.0` Baseline

### 1.1 Verified `v1.7.0` Ground-Truth Baseline (Inspected Directly on `/tmp/sjcad-w19-plan`)

| Dimension | Verified `v1.7.0` (`49b76f4` / `9922e03` / `c6870ce`) Ground Truth | Wave 19 Constraint / Leverage |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`108 / 112` measured** — **`82 MUST-MATCH`** (`80 PASS`, `2 FAIL`: `F-02 97.91%`, `X-05 97.80%`) \| **`25 BEAT`** (`25 PASS`, `100%`) \| **`5 DECLARED-GAP`** (`A-04`, `A-09`, `X-04`, `X-12`, `C-11`); `H-07 = 0.000045 mm PASS` | `X-04` (STEP AP242 semantic PMI) is the ONLY software gap left; requires canonical GD&T/Datum IR first + C++ `XCAFDoc_DimTolTool` |
| **Bundle & WASM (`P-18`)** | App JS: **`484,742 B`** (`3` `.js` assets: `cad.worker 319,651 B`, `index 142,210 B`, `occt-wasm 22,881 B`); WASM: **`4,625,179 B`** (`occt-wasm@5.18.6-sjcad.2`, `+0 B`); `dist/sw.js = 2,717 B` | `15,258 B` reserve below `500,000 B` (`5,258 B` below `490 KB` Target, `10,258 B` below `495 KB` Hard Cap); `+0 B` WASM locked |
| **Unit / E2E / Visual QA** | `1,134/1,134` Vitest (`191` files); `47/47` Playwright E2E; `95/95` Layer 2 (`01`–`21`, `maxDiff = 0.1347%`); `Q-02` `89.92%` headless / `94.06%` Tier-A; `Q-04` `10.93 s` (`529` files, `6` groups, `0` warnings) | `Q-04` sits `0.87 s` below `11.8 s` split trigger; `P-07 = 450.155 ms <= 475 ms` watch |
| **Mutation Testing (`Q-01`, Run `47702255220`)** | **`91 / 91` live 2-vCPU CI PASS**, `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, **`85,292` mutants**, `104` pure modules (`87` Phase 2A + `17` Phase 1), `17` split files; combined **`48.05%`** (`kernel 60.69%`, `interchange 47.32%`, `leather 41.39%`, `horology 33.27%`, `assembly 62.53%`, `cam 37.77%`), `6/6` floors (`60/45/40/33/61/28`) PASS | `90/91` shards `<= 37.85 min`; **`cam-turning-core`** (`1,883 LOC`, `2,182` mutants) ran **`50.15 min`** -> proactive 2-way split required; `@sjcad/leather` dropped to `41.06%` in `v1.6.0` (`+8` muts above `41%` -> **DO NOT** bump to `41%`!) |
| **External Corpora & `S-05`** | `X-03 = 5/5` (`8.41903e-7`); `F-02 = 1,689 / 1,725` (**`97.91%`**, `36` misses: `32` permanent ceilings + `4` tail); `X-05 = 978 / 1,000` (**`97.80%`**, `22` misses, `0` WASM crashes, `4` `60 s` TO, `0` leaks); `S-05` 400-var median `2.788 ms` (`+2.8%`) but 5-sample `p95 = 4.416 ms` (`[2.788, 4.536, 3.936, 2.664, 2.62]`) | `F-02` hard ceiling at `1e-5` is `98.14%` (`1,693/1,725`); `S-05` `(1, 5)` sampling evaluates `0.8 * max` right during V8 JIT warmup! |
| **Manual (`OR-18`) & RPCs** | **`62` `EQ-*`** (`platformVersion: "1.7.0"`, `17/17` `manual:audit`, `349,142 B` zero-CDN `manual.html`); **`52`** `WorkerRequest` RPC pairs (`protocol.ts`); `INBOX.md` empty | Highest `EQ-INT-*` is `EQ-INT-011`; `D-02` Phase 2 fits cleanly on existing `GENERATE_HLR_PREVIEW` / `EXPORT_HLR_OR_SETUP_PACKAGE` RPCs (`52 -> 52`!) |

### 1.2 Executive Recommendation (One Clear Wave 19 Strategy)

**Decisive Primary Recommendation:** Ship **Wave 19 (`v1.8.0`)** at strictly **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.2` frozen at `4,625,179 B`), **`0` new npm dependencies**, and **`52 -> 52` unchanged Worker RPC pairs**, organized around **5 empirically verified engineering deliverables**:

1. **Flagship Capability — Candidate A: `D-02` Phase 2 (ISO 1101 / ASME Y14.5 GD&T Feature Control Frames, Datum Feature Triangles, Multi-Sheet PDF 1.4 Drawings & On-Sheet Bridgeport DRO Hole Coordinate Tables):**
   - **Empirical Winner (`4.77 / 5.00`):** Delivers the highest immediate daily-shop ROI across **ALL 3** owner verticals (**#1 Leather** 1:1 multi-sheet tiled pattern & hardware-hole PDF packs; **#2 Machinery** owned Bridgeport Series I DRO hole-coordinate blueprint tables [`OR-04` / `MG-3`] + GD&T FCFs [`MG-2`]; **#3 Horology** micron concentricity/position/runout FCFs & datum triangles [`HG-1..3`]), reuses `@sjcad/interchange`'s existing `DroHoleTableEntry` / `DroBoltCircleSummary` (`setup-sheet.ts`) with zero cross-package coupling, **builds the canonical GD&T/Datum IR required as the prerequisite for Wave 20's `X-04` STEP AP242 semantic PMI (`INFRA-WASM-3`)**, isolates cleanly in brand-new pure-TS modules (`technical-drawing-gdt.ts`, `technical-drawing-multisheet.ts`) without adding runtime to `interchange-2d-drawing-layout`, and mounts as a collapsed sibling `<details data-testid="mach-d02-gdt-details">` below `mach-d02-details` guaranteeing **`0.0000%` drift across all `21/21` historical Layer 2 golden directories (`01`–`21`)**.
   - **Candidate B (`Multi-Layer Leathercraft / Stitching & Gusset v2`)** is **formally DISQUALIFIED as already shipped in Wave 12 (`OR-17`, `v1.1.0`, `ADR 022`)** across all 14 volumes of `docs/knowledge/{leather,stitching-and-lacing}/` (`40` files in `packages/leather/src/**`).
   - **Candidate C (`H-07` Phase 2 Live-Tooling C/Y-Axis + Owner Lathe Preset)** is **deferred** because `OWNER-INPUTS.md` §2 confirms **0 physical lathes** in the owner's shop inventory and zero #1 Leathercraft impact.
   - **Candidate D (`X-04` STEP AP242 Semantic PMI via `INFRA-WASM-3`)** is **staged cleanly for Wave 20 (`v1.9.0`)** once Wave 19 ships the canonical GD&T/Datum IR, bundling `XCAFDoc_DimTolTool` + `BRepBndLib::AddOptimal` (`00000436`) into one high-ROI C++ release.
2. **`Q-01` CI Margin (`91 -> 92 -> 93` Shards, `104 -> 106` Pure Modules, `17 -> 18` Split Files) & Variance-Safe Upward Floor Ratchets:**
   - Split **`cam-turning-core`** (`50.15 min`, `2,182` mutants) `1 -> 2` at verified blank-line anchor **`@buildTnrFinishContour`** (`packages/cam/src/turning/turning-2axis.ts:490/491/492/493`): **`51.2%` / `48.8%`** executable-line balance (`~25.7 min` / `~24.5 min` projected on 2-vCPU CI, **`delta = 0` mutants lost**), bringing **`92/92` existing shards `<= 37.85 min`**!
   - Add `1` new Phase 19B shard **`interchange-2d-drawing-gdt`** (`technical-drawing-gdt.ts,technical-drawing-multisheet.ts`, est. `~15–22 min`, `>= 65%` kill rate) -> **`93 / 93` shards `<= 38 min`**.
   - **Safe Upward `ADR 013` Floor Ratchets (`2` Up, `4` Hold):** Ratchet **`@sjcad/cam 28% -> 35%`** (`+7 pp`, `+2.77 pp` / `+354` muts margin) and **`@sjcad/interchange 45% -> 46%`** (`+1 pp`, `+1.32 pp` / `+208` muts margin, rising toward `~49%` post-19B!). **HOLD** `@sjcad/kernel` (`60%`, `+0.69 pp`), **`@sjcad/leather` (`40%` — DO NOT bump to `41%`! Dropped to `41.06%` = only `+8` muts above `41%` in `v1.6.0`!)**, `@sjcad/horology` (`33%`, `+0.27 pp` / `+2` muts), and `@sjcad/assembly` (`61%`, `+1.53 pp` / `+69` muts; `62%` leaves only `+24` muts).
3. **External Corpus Parity (`+0 B` WASM Freeze, `INFRA-WASM-3` Deferred to Wave 20):**
   - Honest forensic reality: `F-02` has **`32/36` permanent non-actionable ceilings** (absolute hard ceiling at locked `1e-5` is **`98.14%`** [`1,693/1,725`] — `>= 98.5%` is mathematically impossible without weakening `1e-5`!), and `X-05` `00000436` is strictly `+1` model (`+0.10 pp`).
   - Keep **`+0 B` WASM** (`4,625,179 B`), pursue bounded `+0 B` WASM spikes on `F-02`'s remaining `3` taper cases (`132907`, `115524`, `57032`) and `X-05`'s `4` `> 2,000`-face assemblies (`00000189`, `00000194`, `00000753`, `00000978`) with a `<= 15 s` selective-invalid-solid heal cap (`<= 1e-3 mm` locked).
   - **Honest Wave 19 Corpus Targets:** `F-02` **Committed `>= 97.91%` (`>= 1,689/1,725`, `0` regressions)** / **Stretch `>= 98.03%` (`>= 1,691/1,725`)**; `X-05` **Committed `>= 97.80%` (`>= 978/1,000`, `0` regressions, `0` WASM crashes, `0` leaks)** / **Stretch `>= 98.00%` (`>= 980/1,000`)**.
4. **Zero-Weakening `S-05` / `S-06` Statistical Sampling Fix (`packages/kernel/tests/bench-perf.ts`):**
   - Root cause proven on live `2026-12-06-c6870ce-desktop.json`: `measureDragSolve(..., warmupRuns=1, measuredRuns=5)` evaluates `p95 = 0.2 * sorted[3] + 0.8 * sorted[4]` directly during V8 TurboFan JIT tier-up on runs #1–#2 (`[2.788, 4.536, 3.936, 2.664, 2.62]`).
   - Upgrade `S-05` and `S-06` to **`warmupRuns = 5, measuredRuns = 21`** (`+~0.25 s` bench wall time, exact 95th-percentile order statistic `pos = 0.95 * 20 = 19 -> sorted[19]`), leaving `<= 4 ms / <= 16 ms / <= 50 ms` targets and `DEFAULT_MAX_REGRESSION_RATIO = 0.25` **100% untouched**!
5. **`OR-18` Platform & Science Manual Sync (`62 -> 64` `EQ-*`, `"1.7.0" -> "1.8.0"`, `+0 B` `P-18`):**
   - Append collision-free **`EQ-INT-012`** (ISO 1101 / ASME Y14.5 GD&T MMC/LMC virtual condition & Bridgeport DRO datum transform) and **`EQ-INT-013`** (Multi-Sheet PDF 1.4 `/Kids` page tree & `xref` byte-offset invariant), update Chapters `00`/`01`/`04`/`06`/`08`, and expand `manual-science-audit.test.ts` to **`18 / 18`**.

---

## 2. Candidate Evaluation Matrix

### 2.1 Empirical Audit of Already-Shipped vs Genuinely Unshipped Flagship Scope

Every candidate listed in `docs/prompts/NEXT-CHAT.md` was audited directly against live source code in `/tmp/sjcad-w19-plan`:

| Candidate | Live Codebase Audit (`v1.7.0` `49b76f4`) | Genuinely Unshipped Delta |
| :--- | :--- | :--- |
| **A: `D-02` Phase 2 — ISO 1101 GD&T FCFs, Datum Triangles, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Tables** | Wave 17 (`ADR 029`) shipped single-page `D-02` Phase 1 (`technical-drawing-{schema,layout,brep}.ts`, single-page `pdf-writer.ts` `/Count 1`, `ISO 129-1` dims, Section `A-A`, Detail `B`, title block, BOM). `setup-sheet.ts` already defines `DroHoleTableEntry` & `DroBoltCircleSummary` inside `@sjcad/interchange`, but drawings have **0** GD&T FCFs, **0** Datum Feature Triangles, **1-page-only** PDF 1.4, and **0** on-sheet Bridgeport DRO Hole Coordinate Tables / numbered hole tags. | **100% genuinely unshipped**; builds directly atop Wave 17 `D-02` + `setup-sheet.ts` DRO IR (`+0 B` WASM, `0` npm deps, `52 -> 52` RPCs) |
| **B: Multi-Layer Leathercraft / Stitching & Gusset v2 (`docs/knowledge/**`)** | **100% ALREADY SHIPPED in Wave 12 (`OR-17`, `v1.1.0`, `ADR 022`)!** Audited all `14` volumes of `docs/knowledge/{leather,stitching-and-lacing}/` (`01`–`08` leather, `01`–`06` stitching-and-lacing) vs all `40` files in `packages/leather/src/**`: `multi-layer-physics.ts` (`983 LOC`, `LeatherLayerStackV2`, $k_{\text{eff}}$, curved lamination, *bombé* drape, drop-in liner, *remborde* notch), `belt-sizing-engine.ts` (`764 LOC`, `D1`–`D4`), `gusset-builder.ts`, `laminated-layers.ts`, `material-physics.ts`, `leather-dfm.ts` (`DFM-L01..L12`), `stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts` (`4,231 LOC`, 11 lacing patterns w/ curvature comp, Box-X, Quilting, Mystery Braid, Turk's Head, `N_A === N_B`, 3D Darboux, `DFM-ST-01..07`, BOM/spiral disc), `leather-dfm-panel.ts`, `studio-drawer.ts`, `/knowledge/leather-knowledge-v1.json`, `EQ-LEATH-001..011`, Layer 2 Script `15`. | **0% unshipped — FORMALLY DISQUALIFIED as duplicate work!** |
| **C: `H-07` Phase 2 — Live-Tooling C/Y-Axis Turning + Owner Physical Lathe Preset** | Wave 18 (`ADR 030`) closed `H-07` (`G-09`) 2-axis turning & Swiss Z-zone CAM (`packages/cam/src/turning/*.ts`, `3,509 LOC`, `4.5e-5 mm PASS`). `OWNER-INPUTS.md` §2 lists **0 physical lathes** (`TODO-OWNER`: only Bridgeport DRO knee mill, laser, 20T/40T clickers, CNC mill/router, DLP resin printer, Cobra Class 4, casting flasks). | C/Y-axis polar interpolation (`G12.1`/`G112`) is unshipped, but **no physical owner lathe exists** to calibrate; preset would be another `reference-default` |
| **D: `X-04` STEP AP242 Semantic PMI (Remaining `DECLARED-GAP`)** | Of the `5` remaining `DECLARED-GAP`s (`A-04`, `A-09`, `X-04`, `X-12`, `C-11`), `A-04`/`A-09`/`X-12`/`C-11` are hardware/charter/proprietary/physical ceilings. `X-04` requires C++ `occt-wasm` `XCAFDoc_DimTolTool` bindings (`INFRA-WASM-3`) AND a canonical GD&T/Datum IR (which does not exist yet!). | Requires Wave 19's GD&T/Datum IR FIRST + Emscripten `INFRA-WASM-3` WASM release |

### 2.2 Weighted Flagship Selection Matrix (`1` = weak .. `5` = decisive)

| Criterion (Weight) | **Candidate A: `D-02` Phase 2 (GD&T FCFs, Datums, Multi-Sheet PDF 1.4, Bridgeport DRO Hole Tables)** | **Candidate B: Leathercraft / Stitching v2** | **Candidate C: `H-07` Ph. 2 Live-Tooling C/Y-Axis + Lathe Preset** | **Candidate D: `X-04` STEP AP242 Semantic PMI (`INFRA-WASM-3`)** |
| :--- | :--- | :---: | :--- | :--- |
| **Daily-Shop Value Across Owner Verticals** (`30%`) | **5.0 / 5** — Immediate utility on **ALL 3** owner verticals & owned shop hardware: **#1 Leather** (1:1 multi-sheet tiled pattern & hardware-hole PDF packs), **#2 Machinery** (owned Bridgeport Series I DRO on-sheet hole tables `OR-04`/`MG-3` + `MG-2` GD&T), **#3 Horology** (`HG-1..3` micron FCFs/datums) | **0.0 / 5** *(Disqualified — already shipped in Wave 12!)* | **2.2 / 5** — Zero #1 Leather value; owner owns **0 lathes** (`OWNER-INPUTS.md` §2); forced `reference-default` | **3.5 / 5** — High for CNC/outsourced machine shops (`MG-2`/`HG-1`), low for owner's manual Bridgeport & leather shop |
| **`P-18` Budget Efficiency (`484,742 B`, `15,258 B` reserve)** (`25%`) | **4.6 / 5** — **`+0 B` WASM**, `0` npm deps, `52 -> 52` RPCs; compact `~+4.5–7.0 KB` gross / **`~+3.2–5.5 KB` net** post 2-pass refresh -> lands **`~487.9–490.2 KB`** (fits `<= 495 KB` Hard Cap & right on `490 KB` Target!) | N/A | **3.0 / 5** — Heavy polar/mill-turn kinematics + C/Y post + UI (`~+7.0–11.0 KB` gross / `~+5.5–8.5 KB` net -> threatens `495 KB` Hard Cap without Stage 0!) | **2.0 / 5** — Adds `+25–60 KB` WASM + JS glue (`occt-wasm@5.18.6-sjcad.3`) + full Emscripten rebuild & 3-OS `E-02` cycle |
| **Architectural Readiness & `Q-01` Isolation** (`25%`) | **4.8 / 5** — Reuses existing `DroHoleTableEntry`/`DroBoltCircleSummary` inside `@sjcad/interchange`; isolates into 2 brand-new pure-TS modules (`technical-drawing-gdt.ts`, `technical-drawing-multisheet.ts`) with own `Q-01` shard (`~15–22 min`) and **0 edits to `technical-drawing-layout.ts`**; creates exact GD&T IR prerequisite for Wave 20 `X-04`! | N/A | **3.5 / 5** — Must expand `turning-schema.ts` & `turning-2axis.ts` right as we split `cam-turning-core` (`50.15 min`!), risking re-inflating turning shard times | **2.5 / 5** — Blocked on missing GD&T/Datum IR + `P-07` (`450.155 ms`) `wasm-opt -O4` codegen jitter risk |
| **Verification Determinism & Golden Safety** (`20%`) | **4.6 / 5** — Closed-form ISO 1101 virtual-condition & DRO `25.4` checks (`<= 1e-12`), independent multi-page `parsePdf14Metrics` (`<= 1e-4 mm`, `xrefValid`, `K-08` `3×` SHA-256), `0` forbidden G-codes, `0` LightBurn `cut` leakage; sibling collapsed `<details>` guarantees **`21/21` historical golden dirs `0.0000%` untouched**! | N/A | **3.8 / 5** — Analytic C/Y FK verifiable, but overlaps `CamPanel`'s `cam-turning-details` added in Wave 18 | **3.2 / 5** — Requires independent STEP AP242 PMI validator + NIST MBE PMI (`X-03`) cross-check (`Unverified — needs spike`) |
| **Weighted Total** | **`4.77 / 5.00` — RECOMMENDED WINNER (`Wave 19` Flagship)** | **`0.00 / 5.00` — DISQUALIFIED** | **`3.05 / 5.00` — Deferred (awaiting owner lathe)** | **`2.82 / 5.00` — Stage for Wave 20 (`INFRA-WASM-3`)** |

### 2.3 External Corpus Strategy Matrix: `+0 B` WASM Freeze vs `INFRA-WASM-3` in Wave 19

| Evaluation Axis | **Option 1: Keep Strict `+0 B` WASM Freeze (`occt-wasm@5.18.6-sjcad.2` = `4,625,179 B`)** *(RECOMMENDED)* | **Option 2: Bundle `INFRA-WASM-3` (`occt-wasm@5.18.6-sjcad.3`: `BRepBndLib::AddOptimal` + `XCAFDoc_DimTolTool`) in Wave 19** |
| :--- | :--- | :--- |
| **WASM & JS Glue Footprint (`P-18`)** | **`4,625,179 B` WASM (`+0 B`)**, `occt-wasm-*.js` stays `22,881 B` (`+0 B`) | `~4,655,000–4,710,000 B` WASM (`+30–85 KB` Br11 projected — still `< 5.0 MB` cap, `Unverified — needs spike`) + `+0.5–1.5 KB` JS glue |
| **Honest `F-02` (`1,689/1,725 = 97.91%`) Lift** | `32/36` misses are permanent non-actionable ceilings (`25` `nearMiss`, `3` `refInvalid`, `4` upstream GT/open wire incl. `120872`). Only `3` taper cases (`132907`, `115524`, `57032`) are plausibly actionable -> **`97.91%` committed / `98.03%+` (`+2`) stretch** (`Unverified — needs spike`). Hard ceiling = `98.14%`. | Identical `98.14%` hard ceiling (`INFRA-WASM-3` does NOT touch `nearMiss` quadrature or upstream GT!). |
| **Honest `X-05` (`978/1,000 = 97.80%`) Lift** | Bounded `> 2,000`-face selective invalid-solid heal (`<= 1e-3 mm`, `<= 15 s` cap) on `00000189`/`00000194`/`00000753`/`00000978` -> **`97.80%` committed / `98.00%` (`+2`) stretch** (`Unverified — needs spike`). `0` WASM crashes, `0` leaks. | Adds strictly **`+1` model (`00000436` `Piston`, `+0.10 pp`: `97.80% -> 97.90%`)** via `BRepBndLib::AddOptimal` fallback on `bbox.IsOpen()`; does NOT fix `4` `60 s` STEP parser stalls or `00000754`/`00000092` (`>= 99%` still unreachable!). |
| **Synergy with Flagship & Risk** | **Zero risk** to `P-07` (`450.155 ms <= 475 ms`), `00000754` `1e12 mm` guard, or `E-02` 3-OS parity; Wave 19 ships the GD&T/Datum IR cleanly first so Wave 20 `INFRA-WASM-3` (`X-04` + `00000436`) lands as one cohesive high-ROI WASM release! | Premature: `XCAFDoc_DimTolTool` has no canonical GD&T IR to serialize yet; high Emscripten build + `P-07` jitter risk for `+0.10 pp` on `X-05`. |
| **Verdict** | **RECOMMENDED — STAY `+0 B` WASM IN WAVE 19** | **DEFER TO WAVE 20 (`v1.9.0`)** |

---

## 3. Exact Headless Kernel & Data Contracts (`D-02` Phase 2 — GD&T, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Tables)

### 3.1 Strict ADR 012 Modular Package Layout (`@sjcad/interchange`, `+0 B` WASM, `0` New npm Deps)

To protect `interchange-2d-drawing-layout` (`technical-drawing-layout.ts`, `1,321 LOC`, `~33–37 min` on 2-vCPU CI) from gaining any extra mutation runtime AND guarantee `100%` Phase 19A track disjointness, **100% of new `D-02` Phase 2 logic** lives in **3 brand-new files** plus **1 strictly additive multi-page writer** in `pdf-writer.ts` (`0` edits to `technical-drawing-layout.ts`, `technical-drawing-schema.ts`, or `setup-sheet.ts`!):

| File Path | Pure-TS (`Q-01`)? | Est. LOC | Responsibility |
| :--- | :---: | :---: | :--- |
| `packages/interchange/src/2d/technical-drawing-gdt.ts` *(New)* | **YES** (`100%` pure-TS) | `~360` | ISO 1101 / ASME Y14.5 GD&T schema (`GdtCharacteristicId`, `GdtMaterialModifier`, `GdtDatumFeatureSpec`, `GdtFeatureControlFrameSpec`), strict datum-reference & virtual-condition validator (`computeGdtVirtualCondition`, `computeGdtBonusToleranceMm`, `EQ-INT-012`), pure vector stroke geometry for all 7 geometric characteristic symbols + `Ø`/`Ⓜ`/`Ⓛ` + Datum Feature Triangles (`[A][B][C]`) + FCF boxes + leader arrows, and **Bridgeport DRO Hole Coordinate Table** vector table renderer + numbered hole-tag balloon leaders (`H1, H2...`) + bolt-circle PCD pitch circles (reusing `DroHoleTableEntry` / `DroBoltCircleSummary` from `../3d/setup-sheet.js`, strictly on `construction` layers `GDT`, `CENTERMARK`, & `HOLE_TABLE` — `0` LightBurn `cut` leakage!) |
| `packages/interchange/src/2d/technical-drawing-multisheet.ts` *(New)* | **YES** (`100%` pure-TS) | `~320` | Multi-Sheet Technical Drawing Pack composer (`composeMultiSheetTechnicalDrawing`): composes Sheet `1` (Orthographic + Section `A-A` + Detail `B` + ISO 129-1 Dims + **GD&T FCFs & Datum Feature Triangles** + **Numbered Hole-Tag Callouts** + Title Block `SHEET 1 OF N`) and Sheet `2..N` (**Bridgeport DRO Hole Coordinate Table + Bolt-Circle PCD Summary + Full `A-07` BOM / Revision Schedule**, OR **1:1 Tiled Leather/Long-Part Multi-Sheet Pattern Pack** with exact `5.0 mm` registration crosshairs & sheet-index grid for parts exceeding sheet printable bounds!), emitting deterministic `K-08` multi-page PDF 1.4 bytes via `writeMultiPageVectorPdf14` + per-sheet `Export2DDocument` / SVG / DXF (`EQ-INT-013`) |
| `packages/interchange/src/2d/pdf-writer.ts` *(Additive + Producer Sync)* | **YES** (`100%` pure-TS) | `+~110` | Preserve `writeVectorPdf14(...)`'s `7`-object / `8`-xref structure & LF-only `K-08` determinism **100% backward-compatible** while syncing `FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'` & header `%SJCAD-1.8.0` (updating `packages/interchange/tests/2d/pdf-writer.test.ts:82` in lockstep per `ADR 031` Reconciliation #2); append exported **`writeMultiPageVectorPdf14(input: MultiPageVectorPdf14Input): Uint8Array`** emitting deterministic `/Pages /Kids [P_1 ... P_N] /Count N` with per-page `/MediaBox`, shared `/Font /F1` & `/F2`, byte-exact `xref`, LF-only, and deterministic `/ID`; extend `Pdf14Metrics` in `parsePdf14Metrics` with **`pageCount: number`** and **`pageMediaBoxesMm: readonly { readonly widthMm: number; readonly heightMm: number }[]`** (`EQ-INT-013`) |
| `packages/interchange/src/2d/technical-drawing-gdt-brep.ts` *(New)* | No (uses `BRepKernel` port) | `~210` | Thin `BRepKernel` orchestrator (`generateMultiSheetTechnicalDrawing`): calls `generateTechnicalDrawing(...)` (reusing `D-02` Phase 1), inspects `getFaceDescriptors` + `getFaceSurfaceData` inside `try/finally` (`P-13 = 0`) to auto-extract cylindrical hole axes/diameters/depths into `DroHoleInput[]` -> `buildBridgeportDroTable(...)` (`setup-sheet.ts:572` reuse returning `ManualKneeMillDroSection`!), auto-proposes planar primary/secondary/tertiary datums (`[A]`, `[B]`, `[C]`) and default GD&T FCFs (`flatness` on Datum A, `perpendicularity` on Datum B, `position` MMC on hole pattern or `concentricity`/`runout` on cylindrical bosses), and delegates composition to `composeMultiSheetTechnicalDrawing` |

### 3.2 Exact TypeScript Data Contracts (`technical-drawing-gdt.ts` & `technical-drawing-multisheet.ts`)

```ts
import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';
import type { DroBoltCircleSummary, DroHoleTableEntry } from '../3d/setup-sheet.js';
import type { Export2DDocument } from './export-2d-ir.js';
import type {
  DrawingSheetDimensionsMm,
  DrawingDisplayUnit,
  TechnicalDrawingArtifact,
  TechnicalDrawingOptions,
} from './technical-drawing-schema.js';

/** Canonical ISO 1101 / ASME Y14.5 geometric characteristic symbols supported in Wave 19. */
export type GdtCharacteristicId =
  | 'flatness'         // ⏥ (form — datum references FORBIDDEN!)
  | 'perpendicularity' // ⊥ (orientation — requires >= 1 datum!)
  | 'parallelism'      // ∥ (orientation — requires >= 1 datum!)
  | 'concentricity'    // ◎ (location — requires >= 1 datum + diameterZone!)
  | 'position'         // ⌖ (location — supports Ø + MMC/LMC!)
  | 'circular-runout'  // ↗ (runout — requires >= 1 datum; MMC/LMC FORBIDDEN!)
  | 'total-runout';    // ⌰ (runout — requires >= 1 datum; MMC/LMC FORBIDDEN!)

export type GdtMaterialModifier = 'RFS' | 'MMC' | 'LMC';

export interface GdtDatumRef {
  /** Single uppercase ISO 1101 datum letter excluding I, O, Q (e.g. 'A', 'B', 'C'). */
  readonly label: string;
  readonly modifier?: GdtMaterialModifier | undefined;
}

export interface GdtDatumFeatureSpec {
  readonly id: string;
  readonly label: string; // 'A'..'Z' excluding I, O, Q
  readonly viewId: string;
  /** Attachment point on feature outline/extension line in raw 2D view model coordinates (mm). */
  readonly anchorModelMm: Vec2;
  /** Outward unit normal for datum stem & filled equilateral triangle in view 2D coordinates. */
  readonly stemDirection: Vec2;
  readonly stemLengthSheetMm?: number | undefined; // default 8.0 mm
}

export interface GdtFeatureControlFrameSpec {
  readonly id: string;
  readonly viewId: string;
  readonly characteristic: GdtCharacteristicId;
  /** Stated geometric tolerance zone width/diameter in canonical mm (> 0). */
  readonly toleranceMm: number;
  /** True for cylindrical tolerance zone (renders Ø prefix before tolerance). */
  readonly diameterZone?: boolean | undefined;
  /** Material condition modifier (default 'RFS'; MMC/LMC valid on features of size only). */
  readonly modifier?: GdtMaterialModifier | undefined;
  /** Ordered primary / secondary / tertiary datum references (max 3; forbidden on flatness!). */
  readonly datums?: readonly GdtDatumRef[] | undefined;
  /** Leader target point on controlled feature in raw 2D view model coordinates (mm). */
  readonly anchorModelMm: Vec2;
  /** Optional explicit box offset from anchor in sheet mm (defaults to deterministic lane). */
  readonly offsetSheetMm?: Vec2 | undefined;
  /** Optional feature-of-size bounds for closed-form Virtual Condition / bonus audit (EQ-INT-012). */
  readonly featureOfSize?: {
    readonly kind: 'internal-hole' | 'external-shaft';
    readonly nominalMm: number;
    readonly upperDevMm: number;
    readonly lowerDevMm: number;
    readonly actualMm?: number | undefined;
  } | undefined;
}

export interface GdtVirtualConditionResult {
  readonly mmcSizeMm: number;
  readonly lmcSizeMm: number;
  readonly virtualConditionMm: number;
  readonly maxBonusToleranceMm: number;
  readonly effectiveToleranceAtActualMm: number | null;
}

export interface DrawingDroHoleTableSpec {
  readonly enabled: boolean;
  readonly datumLabel: string; // e.g. 'DATUM A/B ZERO'
  readonly datumOriginMm: Vec3;
  readonly machineClass: string; // e.g. 'Bridgeport Series I (30 x 12 x 16 in, Manual DRO)'
  readonly displayUnit: DrawingDisplayUnit;
  readonly holes: readonly DroHoleTableEntry[];
  readonly boltCircles?: readonly DroBoltCircleSummary[] | undefined;
  readonly travelWarnings?: readonly string[] | undefined;
  /** Tag view ID where numbered hole balloons ('H1', 'H2', ...) are placed (default 'top' or 'front'). */
  readonly tagViewId?: string | undefined;
}

export interface MultiSheetTechnicalDrawingOptions extends TechnicalDrawingOptions {
  readonly datums?: readonly GdtDatumFeatureSpec[] | undefined;
  readonly featureControlFrames?: readonly GdtFeatureControlFrameSpec[] | undefined;
  readonly droHoleTable?: DrawingDroHoleTableSpec | undefined;
  /** 'auto': 2 sheets when DRO hole table or >6 BOM rows present; 'single': force 1 sheet; 'tiled-1to1': 1:1 multi-sheet tiled pattern pack. */
  readonly sheetMode?: 'auto' | 'single' | 'multi-sheet' | 'tiled-1to1' | undefined;
  /** Overlap margin in mm for 'tiled-1to1' registration ticks (default 10.0 mm). */
  readonly tileOverlapMm?: number | undefined;
}

export interface DrawingSheetPageArtifact {
  readonly sheetNumber: number;
  readonly sheetTotal: number;
  readonly sheetTitle: string;
  readonly sheet: DrawingSheetDimensionsMm;
  readonly document2D: Export2DDocument;
  readonly svg: string;
  readonly dxf: string;
}

export interface MultiSheetTechnicalDrawingArtifact {
  readonly sheetCount: number;
  readonly primary: TechnicalDrawingArtifact;
  readonly sheets: readonly DrawingSheetPageArtifact[];
  readonly gdtFrameCount: number;
  readonly datumFeatureCount: number;
  readonly droHoleCount: number;
  readonly boltCircleCount: number;
  readonly forbiddenCncTokenCount: number; // MUST ALWAYS BE 0 on DRO hole tables!
  readonly multiPagePdfBytes: Uint8Array;  // Deterministic K-08 Multi-Page PDF 1.4!
}
```

### 3.3 Worker RPC (`52 -> 52` Unchanged!), Undo/Redo, UI Layout, `OR-14` & `OR-18` Contract

- **Worker RPCs (`packages/app/src/worker/protocol.ts` — ZERO New RPC Pairs, `52 -> 52` Confirmed!):**
  - Audited `protocol.ts`: currently exactly **`52`** `WorkerRequest` variants.
  - Extend existing `TechnicalDrawingRequestParams` (`protocol.ts:670-689`) with strictly optional Phase 2 fields:
    - `readonly gdtEnabled?: boolean | undefined;`
    - `readonly gdtCharacteristic?: GdtCharacteristicId | undefined;`
    - `readonly gdtToleranceMm?: number | undefined;`
    - `readonly gdtModifier?: GdtMaterialModifier | undefined;`
    - `readonly gdtIncludeDatums?: boolean | undefined;`
    - `readonly droHoleTableEnabled?: boolean | undefined;`
    - `readonly multiSheetMode?: 'auto' | 'single' | 'multi-sheet' | 'tiled-1to1' | undefined;`
    - `readonly previewSheetIndex?: number | undefined;` *(0-based preview sheet selector)*
  - Extend `TechnicalDrawingMetaPayload` (`protocol.ts:706-714`) with optional `sheetCount`, `gdtFrameCount`, `datumFeatureCount`, `droHoleCount`.
  - When all Phase 2 toggles are `false`/omitted, `GENERATE_HLR_PREVIEW` and `EXPORT_HLR_OR_SETUP_PACKAGE` (`drawing-pdf` / `drawing-svg` / `drawing-dxf`) route through unchanged Wave 17 `generateTechnicalDrawing(...)` (`0` behavior drift on Scripts `10` & `20`!). When any Phase 2 toggle is `true`, `cad.worker.ts` calls `generateMultiSheetTechnicalDrawing(...)` and transfers `multiPagePdfBytes` via zero-copy `[bytes.buffer]` (`P-13 = 0`, `P-17 = 0`).
- **Undo/Redo Determinism:** Identical to Wave 17 `D-02` Phase 1 and Wave 18 `H-07` — drawing/GD&T/multi-sheet PDF generation is a pure read-only projection over the active solid/assembly (`F-07`/`F-08` untouched).
- **Compact UI Layout (`packages/app/src/ui/machinery-panel.ts` — `21/21` Historical Golden Dirs `0.0000%` Untouched!):**
  - Mount a **collapsed-by-default sibling `<details data-testid="mach-d02-gdt-details">`** immediately **below `d02Details`** inside `this.#hlrPane` (`machinery-panel.ts:707`):
    - `<summary data-testid="mach-d02-gdt-summary">GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2)</summary>`
    - Compact `.studio-row` 2-column layout (applying Wave 18 Track D's `@jay` visual layout lesson!):
      - Row 1: Checkboxes `GD&T FCF + Datums [A][B][C]` (`mach-d02-gdt-enabled`), `DRO Hole Table` (`mach-d02-dro-table-enabled`)
      - Row 2: Catalog-backed selects (`shop-catalogs-v1.json::uiSelectOptions`, `+0 B` JS!) — `GD&T Characteristic` (`mach-d02-gdt-char`), `Modifier (RFS/MMC/LMC)` (`mach-d02-gdt-modifier`)
      - Row 3: Unit-aware canonical-`mm` tolerance input (`mach-d02-gdt-tol`, `0.000 µm` `mm`/`µm`/`in` round-trip parity!) + `Sheet Mode` select (`mach-d02-sheet-mode`: `Auto Multi-Sheet`, `Single Sheet`, `2-Sheet (Views + DRO/BOM)`, `1:1 Tiled Pattern Pack`)
      - Row 4: `Preview Sheet` select (`mach-d02-preview-sheet`) + `Generate Multi-Sheet Pack` button (`mach-d02-gdt-generate-btn`)
      - Row 5: `Export Multi-Sheet PDF (1:1)` button (`mach-d02-gdt-export-pdf-btn`) + status badge (`mach-d02-gdt-status`)
  - **Zero Historical Golden Drift Proof:** `19/21` scripts never open `MachineryPanel`. In `10-04.png` (`MachineryPanel` HLR tab scrolled to top) and `20-01..20-04.png` (which expand `mach-d02-details` and scroll back up to `mach-hlr-svg-preview` / `mach-hlr-export-status`), the collapsed `<summary>` of `mach-d02-gdt-details` sits strictly below `mach-d02-details` off-screen -> **`21/21` historical golden dirs remain `100%` untouched (`0.0000%` drift)!**
- **`OR-14` Hover-Help (`100%` Static + Live-DOM):** Register every new interactive `data-testid` lexicographically in `packages/app/public/knowledge/hover-help-v1.json` (`678 -> ~688` entries, `0` orphans) and expand `mach-d02-gdt-details` inside `packages/app/e2e/hover-help.spec.ts:160-166` right after `mach-d02-details`.
- **`OR-18` Platform & Science Manual Sync (`62 -> 64` `EQ-*`, `"1.7.0" -> "1.8.0"`, `+0 B` `P-18`):**
  - Bump `docs/manual/formula-registry.json` `platformVersion` to `"1.8.0"`, append **`EQ-INT-012`** and **`EQ-INT-013`** (`64` formulas total), update Chapters `00`/`01`/`04`/`06`/`08`, and expand `packages/app/tests/manual-science-audit.test.ts` (`'1.8.0'`, `64`, Test **`18/18`** with live `<= 1e-12` proofs).

---

## 4. Standards, Algorithms & Machine Specifications

### 4.1 Governing GD&T, Multi-Sheet PDF 1.4 & Bridgeport DRO Specifications (`EQ-INT-012` & `EQ-INT-013`)

1. **ISO 1101 / ASME Y14.5 GD&T Semantics, Datum Rules & Virtual Condition (`EQ-INT-012`):**
   - **Normative Grammar Rules Enforced Strictly by Validator (Throwing `RangeError` on Invalid Frames):**
     - Datum letters MUST match `/^[A-HJ-NP-RT-Z]$/` (uppercase ASCII excluding ISO 1101/ASME Y14.5 forbidden letters **`I`**, **`O`**, **`Q`** to prevent confusion with `1` and `0`!), with zero duplicate datum letters inside one FCF (`max 3` datums: Primary `|A|`, Secondary `|B|`, Tertiary `|C|`).
     - Form control **`flatness`** MUST have **0 datum references** and `diameterZone === false` and `modifier === 'RFS'`.
     - Orientation (`perpendicularity`, `parallelism`), location (`concentricity`, `position`), and runout (`circular-runout`, `total-runout`) MUST reference **`>= 1` defined datum**.
     - Runout controls (`circular-runout`, `total-runout`) MUST use `modifier === 'RFS'` (ASME Y14.5-2018 §12.4 / ISO 1101 forbids MMC/LMC on runout!).
   - **Exact Feature-of-Size Virtual Condition & Bonus Tolerance (`EQ-INT-012`):**
     - For an **internal feature of size (hole)** with limits $[D_{\min}, D_{\max}] = [D_{\text{nom}} + \delta_{\text{lo}},\, D_{\text{nom}} + \delta_{\text{hi}}]$:
       $$D_{\text{MMC}} = D_{\min}, \qquad D_{\text{LMC}} = D_{\max}$$
       $$VC_{\text{MMC}} = D_{\text{MMC}} - t_{\text{stated}}, \qquad VC_{\text{LMC}} = D_{\text{LMC}} + t_{\text{stated}}$$
     - For an **external feature of size (shaft/pin)**:
       $$D_{\text{MMC}} = D_{\max}, \qquad D_{\text{LMC}} = D_{\min}$$
       $$VC_{\text{MMC}} = D_{\text{MMC}} + t_{\text{stated}}, \qquad VC_{\text{LMC}} = D_{\text{LMC}} - t_{\text{stated}}$$
     - Bonus tolerance at measured actual mating envelope $D_{\text{actual}} \in [D_{\min}, D_{\max}]$:
       $$t_{\text{eff}}(D_{\text{actual}}) = \begin{cases} t_{\text{stated}} + |D_{\text{actual}} - D_{\text{MMC}}| & \text{if modifier} = \text{MMC} \\ t_{\text{stated}} + |D_{\text{actual}} - D_{\text{LMC}}| & \text{if modifier} = \text{LMC} \\ t_{\text{stated}} & \text{if modifier} = \text{RFS} \end{cases}$$
   - **Pure-Vector ISO 1101 Symbol Geometry (Zero External Symbol Font Dependency!):**
     - Because PDF 1.4 built-in `/Helvetica` (WinAnsiEncoding) does NOT contain Unicode geometric glyphs (`⏥`, `⊥`, `∥`, `◎`, `⌖`, `↗`, `⌰`, `Ⓜ`, `Ⓛ`), **every GD&T characteristic icon, circled `Ⓜ`/`Ⓛ` modifier, and filled equilateral Datum Feature Triangle (`base = 3.2 mm, height = 2.771 mm = base * √3 / 2`)** is emitted as exact pure-TS vector `Curve2D` paths (`line` / `circle` / filled polygon) inside each FCF compartment (`height = 6.0 mm`), guaranteeing `100%` identical rendering across PDF 1.4, SVG, and AC1015 DXF on Linux, macOS, and Windows (`E-02` byte-identical!).
2. **Bridgeport Series I Manual Knee-Mill DRO Hole Coordinate Table on Drawings (`OR-04`, `EQ-INT-012`):**
   - Reuses `buildBridgeportDroTable` (`packages/interchange/src/3d/setup-sheet.ts:572`, returning `ManualKneeMillDroSection`) directly — exact datum subtraction $(X_i, Y_i) = (x_{\text{world},i} - x_0,\; y_{\text{world},i} - y_0)$, exact inch conversion $X_{\text{in}} = X_{\text{mm}} / 25.4$, travel check against `BRIDGEPORT_SERIES_I_TRAVEL_MM` (`762 × 305 × 406 mm`), bolt-circle PCD detection, and strict **`findForbiddenCncCodeTokens(tableText).length === 0`** (`0` CNC G/M-codes on manual Bridgeport prints!).
   - All GD&T FCFs, Datum Triangles, Hole-Tag Balloons, and DRO Hole Tables emit strictly onto `operation: 'construction'` layers **`GDT`** (`#14408C`, ACI `5`) and **`HOLE_TABLE`** (`#0D0D0D`, ACI `7`), guaranteeing **zero LightBurn/laser `cut` layer contamination**.
3. **Multi-Sheet PDF 1.4 Page-Tree Object Indexing & Tiled 1:1 Registration (`EQ-INT-013`):**
   - For $N \ge 1$ pages, `writeMultiPageVectorPdf14` assigns deterministic 1-based PDF object IDs:
     - `1`: `/Catalog` (`/Pages 2 0 R`)
     - `2`: `/Pages` (`/Kids [5 0 R, 7 0 R, ..., (3 + 2N) 0 R] /Count N`)
     - `3`: `/Font /F1` (`/Helvetica`, `/WinAnsiEncoding`)
     - `4`: `/Font /F2` (`/Helvetica-Bold`, `/WinAnsiEncoding`)
     - For page $p \in \{1,\dots,N\}$: Page object `objPage(p) = 3 + 2p` (`/Parent 2 0 R /MediaBox [0 0 W_p*72/25.4 H_p*72/25.4] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents (4 + 2p) 0 R`) and Content Stream object `objStream(p) = 4 + 2p`.
     - Info object `objInfo = 5 + 2N` (fixed `FIXED_PDF_DATE = 'D:20260101000000Z'`, deterministic FNV-based 32-hex `/ID`, LF-only `\n`, zero `\r`).
     - Total xref entries = `6 + 2N` (entry `0` free + `5 + 2N` in-use objects), every 10-digit offset matching exact byte position of `"<objNum> 0 obj"` (`0` xref errors in independent `parsePdf14Metrics`!).
   - In `'tiled-1to1'` mode (e.g., 1:1 leather belt or large bracket exceeding printable area $W_{\text{print}} \times H_{\text{print}}$ with overlap $o = 10\text{ mm}$), tile count is $N_x = \lceil (W_{\text{part}} - o) / (W_{\text{print}} - o) \rceil$, $N_y = \lceil (H_{\text{part}} - o) / (H_{\text{print}} - o) \rceil$, placing exact registration crosshairs at shared tile corners (`<= 1e-9 mm` theoretical alignment, `<= 1e-4 mm` PDF read-back!).

### 4.2 `Q-01` Proactive 2-Way Split of `cam-turning-core` & Safe Floor Ratchet Math (`91 -> 92 -> 93` Shards)

#### A. Programmatically Verified Split of `cam-turning-core` (`50.15 min -> ~25 min`, `delta = 0`)
Direct inspection of `packages/cam/src/turning/turning-2axis.ts` (`1,292 LOC`) and `turning-schema.ts` (`591 LOC`) verified the exact 50/50 executable-line boundary:
- **`L490`**: `}` (matches `CLOSING_BRACE_RE = /^ {0,2}\}$/` in `scripts/resolve-mutation-ranges.mjs:17` & `w11-group-q-tools.test.ts:861`)
- **`L491`**: blank line (`""`)
- **`L492`**: `/** Generate analytic TNR-compensated finish contour moves along monotone OD or ID segments. */` (walked back by `resolve-mutation-ranges.mjs:70` & matched by `w11-group-q-tools.test.ts:873`)
- **`L493`**: unique top-level `function buildTnrFinishContour(`

| Run `47702255220` Shard (`Duration`) | Wave 19 Canonical Shards | Verified `mutate` Pattern (`999999` EOF Sentinel) | Exec Lines (`Share`) | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| `cam-turning-core` (`50.15 min`, `2,182` muts) | `cam-turning-core-a`<br>`cam-turning-core-b` | `src/turning/turning-schema.ts,src/turning/turning-2axis.ts:1-@buildTnrFinishContour`<br>`src/turning/turning-2axis.ts:@buildTnrFinishContour-999999` | `365 + 360 = 725 (51.2%)`<br>`690 (48.8%)` | **`~25.7 min`**<br>**`~24.5 min`** |
| *(Phase 19B Track D — New `D-02` Ph. 2 Pure Modules)* | `interchange-2d-drawing-gdt` | `src/2d/technical-drawing-gdt.ts,src/2d/technical-drawing-multisheet.ts` | `~680 LOC` | **`~15–22 min`** |

- **Other Shards `> 35 min` Audit:** `CURRENT-STATE.md:21` confirms `90 / 91` shards finished `<= 37.85 min` in run `47702255220` (`durationSeconds: 0` in committed summary JSON; exact per-shard durations between `35.0` and `37.85 min` are `Unverified — needs spike` from GitHub Actions logs, with `interchange-2d-drawing-layout` [`1,321 LOC`, `33.25 min` in Wave 17] as the prime watch shard). Keeping `technical-drawing-layout.ts` **100% untouched** in Wave 19 guarantees `93 / 93` shards remain **`<= 38.0 min`** (`>= 4.5 min` below `42.5 min` target / `>= 52 min` below `90 min` timeout)!
- **Fleet Accounting:** `91` (`v1.7.0`, `17` split files, `104` pure modules) -> **`92` (Phase 19A, `18` split files, `104` pure modules)** -> **`93` (Phase 19B, `18` split files, `106` pure modules [`89` Phase 2A + `17` Phase 1])**.

#### B. Exact 8-Release Variance & Upward-Only `ADR 013` Floor Ratchet Table

Derived directly from all `8` committed CI summaries in `docs/benchmarks/mutation/*-summary.json` (`16b16a7` through `9922e03`):

| Package | `v1.7.0` Floor | Live `9922e03` (`detected/denom`) | Min Observed (`v1.2–v1.7`) | Max CI Swing | **Recommended Wave 19 Floor** | Exact Margin at `v1.7.0` (`pp` / Mutants) | Policy Rationale |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `60.69%` (`9,047 / 14,906`) | `58.68%` | `0.02 pp` *(v1.6->v1.7)* | **`60%` (HOLD)** | `+0.69 pp` (`+103` muts) | `61%` fails immediately (`60.69% < 61%`) |
| **`@sjcad/interchange`** | `45%` | `47.32%` (`7,465 / 15,774`) | `47.28%` *(post-D-02)* | `0.04 pp` | **`46%` (`+1 pp`)** | **`+1.32 pp` (`+208` muts)** | Safe even BEFORE `D-02` Ph. 2 (`>= 65%` kill) lifts interchange to `~48.5–50.5%`! |
| **`@sjcad/leather`** | `40%` | `41.39%` (`5,990 / 14,471`) | **`41.06%`** *(v1.6.0 `dffa67e`!)* | **`0.50 pp` (`72` muts)** | **`40%` (HOLD — DO NOT BUMP TO `41%`!)** | `+1.39 pp` (`+201` muts; `+153` worst-case) | **Critical Variance Catch:** `41%` leaves only **`+8` muts (`+0.06 pp`)** on a `v1.6.0`-class CI run! |
| **`@sjcad/horology`** | `33%` | `33.27%` (`350 / 1,052`) | `33.27%` | `0.00 pp` | **`33%` (HOLD)** | `+0.27 pp` (`+2` muts) | Unchanged (`+2` mut buffer only) |
| **`@sjcad/assembly`** | `61%` | `62.53%` (`2,860 / 4,574`) | `62.53%` *(v1.3–v1.7)* | `0.00 pp` | **`61%` (HOLD)** | `+1.53 pp` (`+69` muts) | `62%` leaves only `+24` muts (`< 1.0 pp` CI buffer) |
| **`@sjcad/cam`** | `28%` | `37.77%` (`4,836 / 12,805`) | `37.77%` *(post-H-07)* | `0.02 pp` | **`35%` (`+7 pp`)** | **`+2.77 pp` (`+354` muts)** | Locks in `+7 pp` of Wave 18's `+8.53 pp` `H-07` jump with generous `+354`-mut buffer! |

*(Remember: `packages/kernel/tests/w11-group-q-tools.test.ts:518-525` MUST update `lockedFloors` to `{ kernel: 60, interchange: 46, leather: 40, horology: 33, assembly: 61, cam: 35 }` alongside the `91 -> 92` shard update in Track A; `metric-registry.ts:1745` `Q-01.target = 58` stays untouched!)*

### 4.3 External Corpus Parity (`F-02` & `X-05`) & `S-05`/`S-06` Zero-Weakening Statistical Fix

1. **Forensic Map of Remaining `36` `F-02` Misses (`1,689 / 1,725 = 97.91%`, `1e-5` Locked):**
   - `32` permanent ceilings (`25` `nearMiss` quadrature, `3` `refInvalid`, `3` upstream GT/open wire `132148`/`132271`/`21256`, `1` newly proven `120872` 4-vs-1 REF body mismatch).
   - `1` honest OCCT manifold non-merging vertex touch (`27029`, `volRel = 2.42e-12`, `b = 3/2`).
   - Strictly **`3` plausibly actionable designs** (`132907` coplanar pre-fused tapered face w/ `r = 0.5 mm` fillet collapse; `115524` 21-edge non-convex C-polygon inward-taper waist-split; `57032` reflex arc-line `+10°` conical blend): Step 0 desktop spike tests (a) per-profile `extrudeTaperedByOffsetSlices` + `booleanFuse` fallback when coplanar 2D pre-fuse yields `region = null` (`132907`), and (b) Clipper2 stepped multi-slice inward offset for waist-splitting polygons (`115524`) (`Unverified — needs spike`). **Committed `>= 97.91%` (`>= 1,689/1,725`, `0` regressions); Stretch `>= 98.03%` (`>= 1,691/1,725`).**
2. **Forensic Map of Remaining `22` `X-05` Misses (`978 / 1,000 = 97.80%`, `<= 1e-3 mm` & `60 s` Locked):**
   - `2` permanent (`00000754` `2e45` negative control, `00000092` `0`-face wireframe), `4` `MODEL_TIMEOUT_60S` (`00000414`, `00000432`, `00000730`, `00000959`), `1` `00000436` (deferred to Wave 20 `INFRA-WASM-3`), `2` `Geom_RectangularTrimmedSurface` V-param throws (`00000533`, `00000997`), `9` unhealable `<= 1e-3 mm` B-Rep defects, and **`4` large `> 2,000`-face assemblies** (`00000189`, `00000194`, `00000753`, `00000978`) currently bypassed by `maxFacesForDeepHeal = 2000`.
   - Step 0 spike profiles the `4` `> 2,000`-face assemblies (`Unverified — needs spike`) and tests selective invalid-solid-only Stage 5b healing with a strict **`<= 15 s` wall-clock cap** and locked **`<= 1e-3 mm`** tolerance (`0` edits to `booleanFuse`/`#runBooleanOp`/`filletShape`). **Committed `>= 97.80%` (`>= 978/1,000`, `0` regressions, `0` WASM crashes, `0` leaks); Stretch `>= 98.00%` (`>= 980/1,000`).**
3. **`S-05` / `S-06` Zero-Weakening Sampling Upgrade (`packages/kernel/tests/bench-perf.ts:280-324`):**
   - Verified on `docs/benchmarks/results/2026-12-06-c6870ce-desktop.json` vs `2026-12-06-dffa67e-desktop.json`:
     - `c6870ce`: `samples = [2.788, 4.536, 3.936, 2.664, 2.62]` -> `med = 2.788 ms` (`+2.84%` vs `dffa67e` `2.711 ms`), but `p95 = 0.2 * 3.936 + 0.8 * 4.536 = 4.416 ms` (`+34.2% > 25%`!) solely because `warmupRuns = 1` leaves V8 TurboFan tier-up + young-gen GC inside measured runs #1–#2 and `measuredRuns = 5` makes `p95` `80%` equal to the single maximum!
   - **Exact Fix (Zero Weakening):** Update `benchmarkS05DragSolve()` (`L281-282`) and `benchmarkS06LargeSketch()` (`L302-303`) from `measureDragSolve(vars, 1, 5, ...)` to **`measureDragSolve(vars, 5, 21, ...)`**:
     - `5` warmup iterations finish V8 Ignition -> Maglev -> TurboFan tier-up before timing starts.
     - `21` measured iterations yield an **exact** 95th-percentile order statistic (`pos = 0.95 * (21 - 1) = 19.0 -> sorted[19]`, 20th-slowest of 21): a single `1-in-21` (`4.8%`) minor GC pause (`sorted[20]`) no longer creates a false regression, while **any real slowdown affecting `>= 2` frames (`>= 9.5%`) fails immediately**!
     - `S-05 <= 4 ms / <= 16 ms`, `S-06 <= 50 ms`, `computePercentile(samples, 0.95)`, and `regression.ts::DEFAULT_MAX_REGRESSION_RATIO = 0.25` stay **100% untouched** (`+~0.25 s` total bench runtime; zero unit test breaks — verified via grep that zero tests hardcode `S-05.samples.length === 5`).

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero relaxed tolerances:

| Verification Gate | Exact Mathematical / Metrology Assertion |
| :--- | :--- |
| **ISO 1101 / ASME Y14.5 GD&T Pure-TS Suite (`technical-drawing-gdt.test.ts`, `Q-01 >= 65%`)** | 1. **Virtual Condition & Bonus (`EQ-INT-012`):** Hole `Ø10.000 +0.015/+0.000` (`H7`) w/ `⌖ Ø0.050 Ⓜ | A | B | C`: verify `mmcSizeMm === 10.000`, `lmcSizeMm === 10.015`, `virtualConditionMm === 9.950` (`<= 1e-12 mm`), `maxBonusToleranceMm === 0.015`, `effectiveToleranceAtActualMm(10.010) === 0.060` (`<= 1e-12 mm`); shaft `Ø10.000 -0.005/-0.014` (`g6`) w/ `⌖ Ø0.050 Ⓜ`: `mmcSizeMm === 9.995`, `virtualConditionMm === 10.045` (`<= 1e-12 mm`).<br>2. **Negative-Control Grammar Traps:** Reject `flatness` with datum `A`, reject `perpendicularity`/`position`/`runout` with 0 datums, reject `circular-runout`/`total-runout` with `MMC`/`LMC`, reject forbidden datum letters `I`/`O`/`Q`, reject duplicate datum `[A, A]`, reject `toleranceMm <= 0` or `NaN`.<br>3. **Layer Isolation:** Assert **0** GD&T/Datum/Hole-Table contours land on `operation: 'cut'` (`VISIBLE`); `100%` land on `construction` (`GDT` / `HOLE_TABLE`). |
| **Multi-Sheet PDF 1.4 & Bridgeport DRO Suite (`technical-drawing-multisheet.test.ts`, `Q-01 >= 65%`)** | 1. **Independent Read-Back (`parsePdf14Metrics`, `EQ-INT-013`):** 2-sheet ISO-A3 (`420 × 297 mm`) + 3-sheet tiled 1:1 (`ISO-A4 297 × 210 mm`): verify `isPdf14 === true`, `hasCrLf === false`, `pageCount === 2` / `3`, `xrefValid === true` (`xrefEntryCount === 6 + 2 * N`, `xrefErrors === []`), every `pageMediaBoxesMm[p]` within **`<= 1e-9 mm`** (`<= 1e-4 mm` physical gate), `100 × 60 mm` vector gauge bounds `<= 1e-4 mm`, and **`K-08` `3×` byte-identical SHA-256**!<br>2. **Bridgeport DRO Table (`OR-04`):** Exact datum-zero subtraction (`<= 1e-9 mm`), exact `25.4 mm/in` parity (`<= 1e-9 in`), bolt-circle PCD detection, travel warning firing when `X > 762 mm`, and **`findForbiddenCncCodeTokens(...) === []` (`0` G/M-codes!)**.<br>3. **Backward Compat & Producer Sync:** Single-page `writeVectorPdf14` preserves `7`-object / `8`-xref structure (`xrefEntryCount === 8`) while syncing `FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'` & `%SJCAD-1.8.0` in lockstep with `packages/interchange/tests/2d/pdf-writer.test.ts:82`. |
| **OCCT B-Rep Multi-Sheet Integration (`technical-drawing-gdt-brep.test.ts`, excluded from Stryker!)** | 1. **Fixture Plate (`MG-3`):** `120 × 80 × 15 mm` plate with 4-hole bolt circle (`PCD = 40 mm`, `Ø6.0 mm` thru) -> auto-extracts 4 DRO holes (`<= 1e-5 mm` center error), detects 1 bolt circle (`PCD = 40.000 mm`), emits 2-sheet PDF (`Sheet 1` orthographic + Datum `[A][B][C]` + FCFs + hole tags `H1..H4`; `Sheet 2` DRO Hole Table + BOM), `0` forbidden CNC tokens, **`P-13 = 0`** (`getActiveShapeCount() === 0`).<br>2. **Horology Mainplate (`HG-2`):** `Ø30 mm` plate w/ `Ø1.200 mm` jewel bore, horology profile (`1e-4 mm`), concentricity `◎ Ø0.002 | A` FCF, `mm`/`µm`/`in` parity, `P-13 = 0`. |
| **E2E (`w19-gdt-multisheet-dro.spec.ts`) & Layer 2 Script `22` (`22-w19-gdt-multisheet-dro.handson.ts`)** | • **E2E (`<= 25 s`):** Expands `mach-d02-gdt-details`, tests `OR-14` hover-help, checks `0.000 µm` `mm -> in -> um -> mm` round-trip on `mach-d02-gdt-tol`, generates 2-sheet pack with GD&T + DRO Hole Table, downloads live `.pdf` verifying `%PDF-1.4`, `/Count 2`, exact `/MediaBox <= 1e-4 mm`, `xref`, `0` console/page/WebGL errors.<br>• **Layer 2 Script `22` (`0` `window.__*` hooks, `4/4 PROVED_FAIL`, atomic golden dir `22-w19-gdt-multisheet-dro/`):** 4 visual steps (Sheet 1 GD&T + Datums, Sheet 2 DRO Hole Table preview, `mm/in/µm` unit parity + Multi-Sheet PDF export, Active Assembly multi-sheet BOM+GD&T). **`21/21` historical golden dirs (`01`–`21`) `100%` untouched (`0.0000%` drift)!** |
| **`OR-18` Manual Audit & `Q-01`/`S-05` Gates** | `npm run manual:audit` **`18/18 PASS`** (`64` `EQ-*`, `"1.8.0"`, zero-CDN deterministic `dist/manual.html`); `@stryker-mutator/instrumenter` parity on `turning-2axis.ts` at `@buildTnrFinishContour` **`delta === 0`**; live `93`-shard CI `Q-01` **`93/93 PASS <= 38 min`**, `6/6` floors (`60/46/40/33/61/35`) PASS; `bench --check-regression` **`25/25 PASS`** (`S-05` clean steady-state p95, `P-07 <= 475 ms`). |

---

## 6. Risks, Unknowns, Recommended Wave 19 Track Topology & Proposed `ADR 031` Outline

### 6.1 Key Risks & Mitigations

| Risk / Unknown | Severity | Mitigation |
| :--- | :---: | :--- |
| **`P-18` Headroom (`484,742 B`, `5,258 B` to `490 KB` Target / `10,258 B` to `495 KB` Hard Cap)** | **Medium** | `D-02` Phase 2 is estimated at `~+3.2–5.5 KB` net Br11 post 2-pass `collectUnifiedChunkCopyBlocks` refresh (`~487.9–490.2 KB`). Defer binding Stage 0 vs No-Stage-0 verdict to Hamilton (`A15`); with No Stage 0 locked, enforce Phase 19B standby trim trigger **`> 490,000 B`** (`W19-R1..W19-R3` + externalize GD&T symbol vector lookup tables / UI options into `shop-catalogs-v1.json`). |
| **`Q-04` ESLint Wall-Clock (`10.93 s`, `0.87 s` below `11.8 s` Trigger)** | **Low–Med** | Adding `~8–10` new files (`domain-interchange-leather` + `app-suites`) may nudge `Q-04` to `~11.4–12.0 s`. Retain Hamilton's automatic `> 11.8 s` standby trigger in Phase 19B (`6 -> 7` parallel groups in `scripts/run-lint.mjs` splitting `domain-interchange-leather` into `domain-interchange` + `domain-leather`, verified in `w11-group-q-tools.test.ts`). |
| **`F-02` (`132907`/`115524`/`57032`) & `X-05` (`> 2,000`-face) Spike Uncertainty** | **Low** | Tagged `Unverified — needs spike` with honest zero-regression Committed targets (`F-02 >= 97.91%`, `X-05 >= 97.80%`) so Track B never resorts to weakening `1e-5` or `(0, 1e-3]`. |
| **Single-Page `pdf-writer.ts` Backward-Compat Drift** | **Low** | Keep `writeVectorPdf14(...)`'s `7`-object / `8`-xref structure untouched while updating `FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'` & `%SJCAD-1.8.0` in lockstep with `packages/interchange/tests/2d/pdf-writer.test.ts:82`; add multi-page support strictly via new `writeMultiPageVectorPdf14(...)` + additive `pageCount`/`pageMediaBoxesMm` fields on `Pdf14Metrics`. |

### 6.2 Recommended Wave 19 Track Topology Preview (Pairwise-Disjoint for `@adams` `WAVE-19-MANIFEST.md`)

*(If `@hamilton` `A15` mandates a light Stage 0 reclamation, insert Stage 0 before Phase 19A exactly as in Wave 18; otherwise start directly with Phase 19A!)*

- **Phase 19A — 3 Parallel Pairwise-Disjoint Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅`):**
  - **Track A (`W19-Q01-MARGIN-AND-RATCHETS`, `feat/wave-19-track-a`, `+0 B` `P-18`):**
    - `.github/workflows/mutation.yml` (`91 -> 92` shards: split `cam-turning-core` -> `cam-turning-core-a`/`-b` at `@buildTnrFinishContour`; `92-Shard Phase 1 + 2A`, `"Merge 92 Shards"`), `scripts/run-mutation-summary.mjs`, `packages/interchange/stryker.config.json` (`break: 45 -> 46`), `packages/cam/stryker.config.json` (`break: 28 -> 35`), `packages/kernel/tests/w11-group-q-tools.test.ts` (`92` shards, `18` split files, `lockedFloors = {60,46,40,33,61,35}`, `@buildTnrFinishContour` resolution test + CLI negative control for `cam = 34%`). **Zero edits to `horology`/`leather`/`kernel`/`assembly` `stryker.config.json`!**
  - **Track B (`W19-S05-AND-CORPUS-PARITY`, `feat/wave-19-track-b`, `+0 B` WASM, `<= +400 B` JS):**
    - `packages/kernel/tests/bench-perf.ts` (`S-05` & `S-06` `(1, 5) -> (5, 21)` zero-weakening sampling upgrade, `<= 4/16/50 ms` untouched), `packages/kernel/src/bench/fusion-gallery-translator.ts`, `packages/kernel/scripts/replay-corpora-worker.mjs`, `packages/kernel/src/port/brep-kernel.ts` *(strictly optional field(s) on `HealImportedShapeOptions` ONLY if Step 0 proves opt-in Stage 5b lift)*, `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(strictly inside `healImportedShape` ONLY — ZERO edits to `booleanFuse`/`#runBooleanOp`/`filletShape`!)*, `packages/kernel/tests/bench-fusion-remediation.test.ts`, `packages/kernel/tests/step-healing.test.ts`.
  - **Track C (`W19-D02-PHASE2-GDT-MULTISHEET-CORE`, `feat/wave-19-track-c`, `+0 B` WASM):**
    - `packages/interchange/src/2d/pdf-writer.ts` *(producer `'SJ Cad 1.8.0'` + strictly additive `writeMultiPageVectorPdf14` + `pageCount`/`pageMediaBoxesMm`)*, `packages/interchange/src/2d/technical-drawing-gdt.ts` *(New)*, `packages/interchange/src/2d/technical-drawing-multisheet.ts` *(New)*, `packages/interchange/src/2d/technical-drawing-gdt-brep.ts` *(New)*, `packages/interchange/tests/2d/pdf-writer.test.ts` *(`L82` `'SJ Cad 1.8.0'` + additive multi-page tests)*, `packages/interchange/tests/2d/technical-drawing-gdt.test.ts` *(New, pure-TS)*, `packages/interchange/tests/2d/technical-drawing-multisheet.test.ts` *(New, pure-TS)*, `packages/interchange/tests/2d/technical-drawing-gdt-brep.test.ts` *(New, OCCT B-Rep)*. **ZERO edits to `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `technical-drawing-layout.ts`, `technical-drawing-schema.ts`, or `stryker.config.json`!**
- **Phase 19B — Sole Integrator Track D (`W19-APP-INTEGRATION-AND-V1-8`, `feat/wave-19-track-d`, off post-19A `main`):**
  - Export new `D-02` Phase 2 modules from `packages/interchange/src/2d/index.ts`; wire `interchange-2d-drawing-gdt` shard (`92 -> 93` shards, `104 -> 106` pure modules, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `w11-group-q-tools.test.ts`); wire `52 -> 52` RPCs (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`) + collapsed sibling `mach-d02-gdt-details` in `machinery-panel.ts` + `main.ts`; sync `OR-14` `hover-help-v1.json` + `hover-help.spec.ts`; run mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh (`shop-catalogs-v1.json`); sync `OR-18` manual (`62 -> 64` `EQ-*`, `EQ-INT-012`/`EQ-INT-013`, `"1.8.0"`, `18/18` `manual:audit`); add `w19-gdt-multisheet-dro.spec.ts` E2E + Layer 2 Script `22` (`22-w19-gdt-multisheet-dro.handson.ts`, `0` drift on `01`–`21`).
- **Stage Close (`chore/wave-19-close` -> annotated tag `v1.8.0`):**
  - Uniform `1.7.0 -> 1.8.0` bump, live `93`-shard CI `Q-01`, live 3-OS `E-02`, fresh corpora, Layer 2 `01`–`22`, uncontended `bench --check-regression` (`25/25 PASS`, `S-05` steady-state p95, `P-07 <= 475 ms`), Dual `@jay` + `@hamilton` Brief `H15` Sign-Off -> tag **`v1.8.0`**.

### 6.3 Proposed `ADR 031` Outline for `@adams`
1. **Context & Verified `v1.7.0` Baseline (`49b76f4`):** `108/112` Scorecard (`82/25/5`), `P-18 = 484,742 B` (`15,258 B` reserve), `+0 B` WASM (`4,625,179 B`), `91/91` live CI `Q-01` (`cam-turning-core` `50.15 min`), `S-05` 5-sample p95 JIT noise.
2. **Decision 1 — `P-18` Headroom Strategy & Binding Hard Cap Ladder (`A15` Verdict + `<= 490 KB` Target / `<= 495 KB` Hard Cap, `+0 B` WASM Freeze).**
3. **Decision 2 — `Q-01` `91 -> 92 -> 93` Shards (`@buildTnrFinishContour` `delta = 0`), Safe Upward Ratchets (`60/46/40/33/61/35`, Holding `leather` at `40%`!).**
4. **Decision 3 — Honest `+0 B` WASM Corpus Parity (`F-02`/`X-05`, Deferring `INFRA-WASM-3` to Wave 20 `X-04`+`00000436`) & Zero-Weakening `S-05`/`S-06` `(5, 21)` Sampling Upgrade.**
5. **Decision 4 — Flagship `D-02` Phase 2 (`@sjcad/interchange` GD&T FCFs, Datum Triangles, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Coordinate Tables, `52 -> 52` RPCs, `0` Golden Drift on `01`–`21`, `OR-18` `62 -> 64` `EQ-*`).**
6. **Decision 5 — Staged Wave 19 Disjoint Execution Topology & Mandatory Dual `@jay` + `@hamilton` Brief `H15` Sign-Off.**
