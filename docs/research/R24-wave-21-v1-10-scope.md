# R24 — Wave 21 (`v1.10.0`) Research Specification: `H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM (`+0 B` WASM, `52 -> 52` Unchanged Worker RPCs), `Q-01` Variance-Safe Upward Floor Ratchets (`@sjcad/interchange 48% -> 50%`, `@sjcad/cam 35% -> 36%`) & `95 -> 97`-Shard Fleet Expansion, `+0 B` WASM External Corpus Plateau Audit (`F-02` `33/33` & `X-05` `18/18`), and `OR-18` Manual Sync (`65 -> 67` `EQ-*`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-08`
- **Target Release:** **Wave 21 (`v1.10.0`)** — branched cleanly off `origin/main` `f82f841` (annotated tag **`v1.9.0`**, integrated code commit `cc982c8`, live CI `Q-01`/`E-02` checkpoint `2c432b6`, release version bump `e1d72ca`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`83/25/4`, `109/112` measured — all software-solvable gaps closed!)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 021`](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md) *(§7 diminishing-returns corpus freeze rule)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 030`](../decisions/030-wave-18-v1-7-architecture.md) *(Wave 18 `H-07` Phase 1 2-axis turning & Swiss lathe foundation)*, [`ADR 032`](../decisions/032-wave-20-v1-9-architecture.md), [`R21`](./R21-wave-18-v1-7-scope.md), [`R23`](./R23-wave-20-v1-9-scope.md)
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 21 `P-18` headroom, `Q-04`/`P-07` budget, and shop-metrology analysis (`docs/analysis/A17-wave-21-p18-headroom-and-v1-10-metrology.md`). At `v1.9.0` (`e1d72ca`), **`P-18 = 479,128 B / 500,000 B`** (`20,872 B` reserve across strictly `3` `.js` assets: `cad.worker-2nK5rK5p.js = 319,485 B`, `index-Cp89TOye.js = 136,770 B`, `occt-wasm-BEzDH1gU.js = 22,873 B`; **`4,633,543 B` WASM** `occt-wasm@5.18.6-sjcad.3` [`166,457 B` below `4.800 MB` watch]; `dist/sw.js = 2,717 B < 5,000 B`). Hamilton owns the binding **No-Stage-0 `P-18` Hard Cap Ladder (`<= 490,000 B` Target / `<= 495,000 B` Hard Cap)** and mandatory Pillar 3 **Brief `H17`** per-PR & Stage Close metrology/conversion veto gates.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`{ trackRenderInfo?: boolean }`), **all `23 / 23` historical Layer 2 golden directories (`01`–`23`, `0.0000%` drift!)**, **`+0 B` WASM freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` C++ patches, `0` WASM rebuilds)**, `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` `RangeError` lock, `00000754`'s `1e12 mm` C++ guard, `X-03 <= 1e-6`, `X-04 <= 1e-6 mm`, `H-07 <= 1e-4 / 1e-3 mm`, `P-07 <= 475 ms` watch / `<= 500 ms` hard, `P-13 = 0`, `P-17 = 0`, Single-Side Worker Guard (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`), `0` `.corpus-cache/` files tracked in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Empirical `v1.9.0` Ground-Truth Audit

### 1.1 Verified `v1.9.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w21-plan`)

| Dimension | Verified `v1.9.0` (`f82f841` / `e1d72ca` / `2c432b6`) Ground Truth | Wave 21 Implication |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112` measured** — **`83 MUST-MATCH`** (`81 PASS`, `2 FAIL`: `F-02 98.09%`, `X-05 98.20%`) \| **`25 BEAT`** (`25/25 PASS`, `100%`) \| **`4 DECLARED-GAP`** (`A-04`, `A-09`, `X-12`, `C-11` — all 4 permanent non-software gaps) | Every software-solvable gap on the 112-metric Scorecard is now **closed**. Wave 21 pivots cleanly to **highest-ROI daily-shop vertical depth** at `+0 B` WASM! |
| **Empirical Codebase Audit of Candidate Verticals** | • **Option A (Leather Multi-Layer / DFM / Wire Lacing):** **ALREADY 100% SHIPPED in Wave 12 (`OR-17`)!** Verified directly in `packages/leather/src/patterns/multi-layer-physics.ts` (`983` LOC: `LeatherLayerStackV2`, $k_{\text{eff}}$, curved $\Delta L$, $1.8\%$ buckle, raised *bombé* $\Delta W$, drop-in liner negative ease), `packages/leather/src/dfm/leather-dfm.ts` (`775` LOC: all 12 rules `DFM-L01`..`DFM-L12`), `packages/leather/src/stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts` (`>3,000` LOC: 316L metallic wire/cantle lacing `isMetallicLace`, 11 lacing patterns, `DFM-ST-01`..`07`), `leather-dfm-panel.ts`, `stitch-lace-renderer.ts`, & `EQ-LEATH-007..011`!<br>• **Option B (`H-07` Phase 2 Live-Tooling C/Y-Axis & Swiss Sub-Spindle CAM):** **100% GENUINE UNBUILT GAP!** `packages/cam/src/turning/` (`turning-schema.ts`, `turning-2axis.ts`, `turning-post.ts`, `turning-backplot.ts`, `turning-profile-brep.ts`) currently supports strictly **2-axis single-spindle `G18` XZ turning** — zero C-axis polar interpolation (`G112`/`G12.1`), zero live-tool axial/radial drilling, zero Y-axis off-center milling (`G17`/`G19`), zero Swiss sub-spindle pick-off/back-working transfer (`G199`/`M213`), and zero 4-axis+sub mill-turn FK back-plot!<br>• **Option C (3D PMI Viewport Annotations + Stack-Up Link):** Unbuilt, but overwhelmingly main-thread DOM/WebGL/Three.js UI code in `@sjcad/app` (non-`Q-01`-mutated, VRAM/HiDPI/golden-regression risk, heavier `index-*.js` growth, and zero new shop-floor manufacturing output beyond Wave 20's STEP AP242 PMI). | **Option B (`H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM) wins decisively!** Option A is already built; Option B delivers genuine shop-floor CNC capability for BOTH Vertical #2 (Industrial Machinery) & Vertical #3 (Horology), runs `100%` pure-TS (`+0 B` WASM), reuses `CamOverlayController` & `52 -> 52` Worker RPCs, and actively lifts `@sjcad/cam`'s `Q-01` mutation score! |
| **Bundle & WASM (`P-18`)** | App JS: **`479,128 B`** (`3` `.js` assets: `cad.worker 319,485 B`, `index 136,770 B`, `occt-wasm 22,873 B`; **`20,872 B` reserve** vs `500,000 B`); WASM: **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`); `dist/sw.js = 2,717 B` | **No Stage 0 needed!** Option B projects `~+5.5–8.0 KB` Br11 JS (`cad.worker +5.0–7.0 KB`, `index +0.5–1.0 KB` via contextual disclosure & `+0 B` `shop-catalogs-v1.json` options) -> **`~484.6–487.1 KB <= 490,000 B` Target / `<= 495,000 B` Hard Cap**, **`+0 B` WASM**! |
| **Mutation Testing (`Q-01`, Run `48082189319`)** | **`95 / 95` live 2-vCPU CI PASS on attempt 1**, **max shard `27.52 min <= 38.0 min`**, `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, **`88,531` mutants**, `107` pure modules (`90` Ph. 2A + `17` Ph. 1), `18` split files; combined **`48.93%`** (`kernel 60.62%`, `interchange 50.98%`, `leather 41.07%`, `horology 33.27%`, `assembly 62.53%`, `cam 37.74%`), `6/6` floors (`60/48/40/33/61/35`) PASS | Variance-safe upward ratchets on verified `48082189319` data: **`@sjcad/interchange 48% -> 50%`** (`+177` muts = `17.7×` max CI swing) and **`@sjcad/cam 35% -> 36%`** (`+223` muts = `1.50×` timeout pool — strictly safer than `37%`'s `+95` muts = `0.64×` timeout pool pre-mill-turn!). Hold `kernel 60%`, `leather 40%`, `horology 33%`, `assembly 61%`. Expand **`95 -> 97` shards** (`+2` natural file-boundary shards `cam-millturn-cy` & `cam-millturn-post-backplot`, `107 -> 111` pure modules, `18` split files unchanged)! |
| **External Corpora (`F-02` / `X-05` / `X-03`)** | `X-03 = 5/5` (`8.41903e-7`); `F-02 = 1,692 / 1,725` (**`98.09%`**, `33` misses, `0` crashes, `0` leaks); `X-05 = 982 / 1,000` (**`98.20%`**, `18` misses, `healed = 11`, `0` WASM crashes [`4` `60 s` TO], `0` leaks) | Forensic audit accounts for **`33/33` `F-02`** and **`18/18` `X-05`** misses: **`X-05` is at its `+0 B` WASM plateau (FREEZE under `ADR 021` §7; `0` `occt-wasm-kernel.ts` edits -> `P-07 = 452.251 ms` 100% protected!)**; **`F-02`** has strictly `0` confirmed translator bugs left (optional read-only Step 0 check of `curveChordTolMm = 2e-5` on `25` `nearMiss` NURBS/ellipse designs yields `+0` to `+2` stretch at `+0 B` App JS / `+0 B` WASM!). |
| **Suites, Perf, Layer 2 & `OR-18`** | `1,177/1,177` Vitest (`199` files); `50/50` E2E; `103/103` Layer 2 (`01`–`23`, `maxDiff = 0.1347%`); `Q-04 = 10.73–10.78 s < 11.8 s` (`546` files, `0` warnings); `P-07 = 452.251 ms <= 475 ms`; `OR-14 = 688` entries `100%`; `OR-18 = 65` `EQ-*` (`"1.9.0"`, `19/19` audit) | Contextual `cam-millturn-controls` inside `cam-turning-details` (hidden when `turn-*` selected) guarantees **`0.0000%` pixel drift on ALL `23/23` historical golden dirs (`01`–`23`, incl. `12-*` & `21-*`)**! Adds Script `24` (`4/4 PROVED_FAIL`, `107/107` Layer 2), `51/51` E2E, `OR-14` `688 -> 695` `100%`, and `OR-18` **`65 -> 67` `EQ-*`** (`EQ-CAM-010`, `EQ-CAM-011`, `"1.10.0"`, `20/20` audit). |

### 1.2 Executive Recommendation (One Clear Wave 21 Strategy)

**Decisive Primary Recommendation:** Execute **Wave 21 (`v1.10.0`)** with **NO Stage 0** (`+0 B` WASM freeze on `occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` edits to `packages/kernel/src/adapter/occt-wasm-kernel.ts`), anchored on **4 tightly integrated engineering deliverables**:

1. **Flagship Shop Vertical — `H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM (`packages/cam/src/turning/millturn-*.ts`, `+0 B` WASM, `52 -> 52` Unchanged Worker RPCs):**
   - Ship 4 clean, 100% pure-TS headless modules in `@sjcad/cam`:
     - **`millturn-schema.ts`** — `LiveToolSpec`, `MillTurnMachineCapabilities` (`haas-st10y-millturn`, `fanuc-0itf-swiss-sub`, `linuxcnc-cy-millturn`, all `sourceTag: 'reference-default'` per `OR-08`), `MillTurnOperationKind` (`5` ops), `MillTurnMove`, `MillTurnProgram`, and strict `RangeError`/`CamValidationError` validators.
     - **`millturn-cy.ts`** (`EQ-CAM-010`) — C-axis polar coordinate interpolation (`G112`/`G12.1`) with continuous angular unwinding & pole-speed guard for regular $N$-gon flats/squares/hexes/octagons (`<= 1e-12 mm` analytical across-flats accuracy), live-tool axial bolt-circle peck drilling (`C`-indexed & brake-clamped), live-tool radial cross-drilling, true Y-axis off-center keyway/lug-slot milling (`G17`/`G19` with strict `|Y| <= yTravelHalfMm` envelope enforcement), and Swiss sub-spindle synchronized pick-off/parting/back-working transfer (`G199`/`M213`, `G55` back-face WCS flip, collet-to-bushing collision interlock).
     - **`millturn-post.ts`** (`EQ-CAM-011`) — Deterministic 3-dialect (`haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe`) live-tooling & sub-spindle post-processor (`M154`/`M155`/`M14`/`M15`/`M133`–`M135`/`G112`–`G113`/`G199`–`G198` on Haas; `M28`/`M29`/`M68`/`M69`/`M13`–`M15`/`G12.1`–`G13.1`/`M213`–`M214` on Fanuc/Citizen Swiss; explicit `G7`/`G8` + `G94`/`G95` + interpolated `X-C` + `M3 $1`/`M19` on LinuxCNC), LF-only zero-timestamp `K-08` `3×` SHA-256 byte-identical.
     - **`millturn-backplot.ts`** (`EQ-CAM-011`, **ZERO imports from `millturn-post.ts`!**) — Independent 4-axis (`X/Y/Z/C`) + sub-spindle (`Z2/C2`) G-code parser, workpiece-frame FK reconstructor, across-flats/gouge auditor (`<= 1e-4 mm` horology / `<= 1e-3 mm` machining, `<= 1e-3 deg` C-axis, `0` gouges), and **8/8 Mill-Turn Safety Interlock Verifier**.
   - Wire seamlessly into `@sjcad/app` via existing `GENERATE_CAM_TOOLPATH` / `POST_PROCESS_CAM_PROGRAM` (`52 -> 52` unchanged Worker RPCs!), existing `CamOverlayController` (`<= 5` draw calls, emerald live-tool orientation quills), and a contextual `[hidden]` `cam-millturn-controls` sub-panel inside `cam-turning-details` triggered by `cam-turning-op-select` (**guaranteeing `0.0000%` pixel drift across all `23/23` historical Layer 2 golden dirs `01`–`23`!**), covered by `OR-14` (`688 -> 695` `100%`), Playwright E2E `w21-millturn-cy-subspindle.spec.ts` (`50 -> 51`), and Layer 2 Script `24` (`4/4 PROVED_FAIL`, `0` hooks, `107/107` Layer 2).
2. **`Q-01` Variance-Safe Upward Floor Ratchets & `95 -> 97`-Shard Fleet Expansion (`0` New `@anchor` Splits):**
   - Ratchet **`@sjcad/interchange 48% -> 50%`** (`50.98%`, `+177` muts = `17.7×` max CI swing) and **`@sjcad/cam 35% -> 36%`** (`37.74%`, `+223` muts = **`1.50×` timeout pool** — strictly safer than `37%` on the pre-mill-turn baseline; defer `36% -> 39%+` to Wave 22 once live 2-vCPU CI confirms the post-mill-turn score under `ADR 013`!), holding `kernel 60%`, `leather 40%`, `horology 33%`, `assembly 61%` (`60/50/40/33/61/36`).
   - Add 2 natural file-boundary shards (`cam-millturn-cy` & `cam-millturn-post-backplot`) in Phase 21B -> **`95 -> 97` shards**, **`107 -> 111` pure modules (`90 -> 94` Phase 2A)**, **`18` split files unchanged**, every shard projected **`<= 28.0 min << 38.0 min`**!
3. **Honest `+0 B` WASM External Corpus Plateau Verdict (`F-02` `1,692/1,725 = 98.09%` & `X-05` `982/1,000 = 98.20%`):**
   - **Freeze `X-05` at `982 / 1,000` (`98.20%`) under `ADR 021` §7** (`18/18` remaining misses are permanent/C++-side ceilings at locked `<= 1e-3 mm` & `60 s` & `1e12 mm`; `0` `occt-wasm-kernel.ts` edits protect `P-07 = 452.251 ms`!).
   - **Zero-Regression Guard on `F-02` (`>= 1,692 / 1,725 = 98.09%`)** (`33/33` remaining misses accounted for), with strictly one optional read-only Step 0 check of whether tightening `curveChordTolMm` (`1e-4 -> 2e-5 mm`) in unexported `fusion-gallery-translator.ts` (`+0 B` App JS, `+0 B` WASM) lifts `+0` to `+2` NURBS/ellipse `nearMiss` designs without touching `F02_MAX_VOL_REL_ERROR = 1e-5`!
4. **`OR-18` Platform & Science Manual Sync (`65 -> 67` `EQ-*`, `"1.9.0" -> "1.10.0"`, `+0 B` `P-18`):**
   - Append **`EQ-CAM-010`** (C-Axis Polar Interpolation `G112`/`G12.1`, Live-Tool Indexing, Y-Axis Envelope & Swiss Sub-Spindle Transfer Kinematics) and **`EQ-CAM-011`** (3-Dialect Mill-Turn Lowering & Independent 4-Axis+Sub FK Back-Plot with 8/8 Safety Interlocks), update `README.md` + Chapters `01`/`07`/`08`, and expand `manual-science-audit.test.ts` to **`20 / 20`**.

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 21 Flagship Shop-Vertical Evaluation Matrix (Grounded in `v1.9.0` Empirical Codebase Audit)

| Evaluation Criterion (Weight) | **Option B: `H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM** *(RECOMMENDED WINNER)* | **Option C: Interactive 3D PMI Viewport Annotations & Tolerance Stack-Up Link** | **Option A: Multi-Layer Leather Construction, Liners & Stainless Wire-Lacing** *(ALREADY SHIPPED IN WAVE 12!)* |
| :--- | :--- | :--- | :--- |
| **Genuine Unbuilt Capability Gap** (`30%`) | **5.0 / 5** — `packages/cam/src/turning/` is strictly 2-axis `G18` XZ single-spindle turning (`turning-2axis.ts:1-12`). Zero C-axis polar (`G112`/`G12.1`), zero live-tool axial/radial drilling, zero Y-axis slots, zero Swiss sub-spindle transfer, zero 4-axis+sub FK back-plot exist today! | **4.2 / 5** — `step-ap242-pmi.ts` and `tolerance-stack.ts` exist headlessly, while interactive 3D viewport GD&T flags & live stack-up bridge are unbuilt. | **0.2 / 5** — **ALREADY 100% SHIPPED in Wave 12 (`OR-17`)**: `multi-layer-physics.ts` (`983` LOC), `leather-dfm.ts` (`775` LOC, `DFM-L01..L12`), `stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts` (`>3,000` LOC, 316L wire lacing, 11 patterns, `DFM-ST-01..07`), `leather-dfm-panel.ts`, `stitch-lace-renderer.ts`, `EQ-LEATH-007..011`! |
| **Daily-Shop Manufacturing ROI (`OWNER-INPUTS.md`)** (`25%`) | **4.8 / 5** — Emits physical shop-ready CNC G-code (Haas ST-Y, Fanuc 0i-TF/Citizen Swiss, LinuxCNC C/Y) completing BOTH Vertical #2 (Industrial: hex fittings, keyway shafts, cross-drilled pins, flange bolt circles) & Vertical #3 (Horology: watch winding stems w/ square flats, casebacks w/ spanner notches, slotted sub-spindle micro screws)! | **3.3 / 5** — Visualization & analysis aid only; adds zero new physical machine outputs (Wave 20 already ships ISO 10303-242 STEP AP242 PMI & Wave 19 ships 2D GD&T PDF/SVG/DXF). | **0.0 / 5** *(incremental)* — Owner already has 100% of this working in `v1.9.0`. |
| **`+0 B` WASM, `P-18` JS & `52 -> 52` RPC Budget** (`25%`) | **4.9 / 5** — **`+0 B` WASM** (`100%` pure-TS in `@sjcad/cam`), **`52 -> 52` unchanged Worker RPCs**, **`<= 5` draw calls** via existing `CamOverlayController` (`+0` new Three.js classes), **`0.0000%` drift on all `23/23` golden dirs**, projected **`+5.5–8.0 KB` Br11 JS** (`<= 490 KB` Target, **No Stage 0!**). | **3.0 / 5** — Requires new Three.js `CanvasTexture`/`Sprite` or projected DOM/SVG overlay engine in `packages/app/src/viewport/` (heavier `index-*.js`, VRAM/`P-17` disposal complexity, HiDPI/headless WebGL golden sensitivity, likely new Worker RPC or heavy `DocumentEvaluation` payload). | **N/A** (duplicate). |
| **Pure-TS Testability & `Q-01` Synergy** (`20%`) | **5.0 / 5** — 4 pure-TS modules (`~1,730 LOC`) across 2 clean natural file-boundary shards (`cam-millturn-cy`, `cam-millturn-post-backplot`, `0` `@anchor` splits!), lifting `@sjcad/cam` `Q-01` from `37.74%` toward `~40.5–42.0%`! | **2.4 / 5** — `> 80%` of new code lives in `@sjcad/app` Three.js/DOM viewport code (not mutation-tested by `Q-01`!). | **N/A** (duplicate). |
| **Weighted Total** | **`4.93 / 5.00` — DECISIVE WINNER** | **`3.31 / 5.00` — Deferred to Wave 22+** | **`0.06 / 5.00` — Rejected (Already Shipped in Wave 12)** |

### 2.2 Mill-Turn Module Split & Independent Verification Architecture Matrix

| Option | Independent Back-Plot Integrity (`H17`) | `Q-01` Shard Balance | Bundle (`P-18`) | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **4 Pure-TS Files (`millturn-schema.ts`, `millturn-cy.ts`, `millturn-post.ts`, `millturn-backplot.ts`) + Optional B-Rep Test Excluded from Stryker** *(RECOMMENDED)* | **100% Airtight:** `millturn-backplot.ts` has **ZERO imports from `millturn-post.ts`** (matching `turning-backplot.ts:5`), independently parsing raw G/M-code text & reconstructing 4-axis+sub FK coordinates! | **2 balanced shards** (`cam-millturn-cy` `~970 LOC` `~14–22 m`, `cam-millturn-post-backplot` `~760 LOC` `~12–18 m`; `0` `@anchor` splits!) | Optimal Brotli dictionary compression across sibling turning modules | **RECOMMENDED** |
| Single Monolith `millturn-all.ts` (`~1,750 LOC`) | Weak — post & back-plot share private helpers inside one module | Single shard `~36–46 min` (violates `<= 38.0 min` target!) | Same | Rejected |

### 2.3 `CamPanel` UI Integration & Zero-Golden-Drift Matrix (`01`–`23` Immutable Lock)

| UI Mounting Option | Impact on `12-01..12-04` (`CamPanel`) | Impact on `21-01..21-04` (`H-07` Turning) | `P-18` `index-*.js` Cost | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **Contextual `[hidden]` `cam-millturn-controls` inside `cam-turning-details` driven by `cam-turning-op-select`** *(RECOMMENDED)* | **`0.0000%` drift** (`cam-turning-details` collapsed) | **`0.0000%` drift** (`21-*` uses `'turn-swiss-complete'` -> `cam-millturn-controls` stays `hidden = true`, zero shifted pixels!) | **`~+500–850 B` Br11** (reuses existing Generate/Post/Download/Status/Preview DOM!) | **RECOMMENDED** |
| Sibling `<details data-testid="cam-millturn-details">` below `turningDetails` | `0.0000%` | **BREAKS `21-01..21-03`!** (`21-01`/`21-03` scroll `cam-turning-status`/`gcode-preview` to bottom of drawer, exposing the new sibling `<summary>` below!) | `~+1.4 KB` Br11 | **Rejected (Violates `01`–`23` Lock!)** |
| 4th Tab in `CamPanel` `#tabStrip` | **BREAKS `12-01..12-03`!** (alters tab strip width/layout) | **BREAKS `21-01..21-03`!** | `~+1.8 KB` Br11 | **Rejected (Violates `01`–`23` Lock!)** |

---

## 3. Exact Headless Kernel, Mill-Turn CAM & Data Contracts

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/` Edits, `+0 B` WASM!)

| Package | File Path | Status | Role / Pure-TS vs OCCT Boundary |
| :--- | :--- | :---: | :--- |
| `@sjcad/cam` | `packages/cam/src/turning/millturn-schema.ts` | `[NEW]` | Pure-TS types, `MILLTURN_MACHINE_PRESETS`, `LIVE_TOOL_PRESETS`, & strict validators (`Q-01` `cam-millturn-cy`) |
| `@sjcad/cam` | `packages/cam/src/turning/millturn-cy.ts` | `[NEW]` | Pure-TS C-polar `G112`/`G12.1`, axial bolt circle, radial cross-drill, Y-axis slot, & Swiss sub-spindle transfer (`EQ-CAM-010`, `Q-01` `cam-millturn-cy`) |
| `@sjcad/cam` | `packages/cam/src/turning/millturn-post.ts` | `[NEW]` | Pure-TS 3-dialect live-tooling & sub-spindle post-processor (`EQ-CAM-011`, `Q-01` `cam-millturn-post-backplot`) |
| `@sjcad/cam` | `packages/cam/src/turning/millturn-backplot.ts` | `[NEW]` | Pure-TS independent 4-axis+sub FK parser, gouge/across-flats auditor & 8/8 interlock verifier (**ZERO imports from `millturn-post.ts`!**, `EQ-CAM-011`, `Q-01` `cam-millturn-post-backplot`) |
| `@sjcad/cam` | `packages/cam/src/turning/index.ts` | `[EDIT]` *(Ph. 21B)* | Barrel re-exports of the 4 new modules (`0` `TS2308` collisions; `packages/cam/src/index.ts` already does `export * from './turning/index.js'`) |
| `@sjcad/cam` | `packages/cam/tests/turning/millturn-cy.test.ts` | `[NEW]` | Pure-TS unit & analytical metrology tests (included in `vitest.stryker.config.ts`) |
| `@sjcad/cam` | `packages/cam/tests/turning/millturn-post-backplot.test.ts` | `[NEW]` | Pure-TS 3-dialect post, independent FK back-plot, `K-08` `3×` SHA-256 & 8/8 adversarial tamper trap tests (included in `vitest.stryker.config.ts`) |
| `@sjcad/cam` | `packages/cam/tests/turning/millturn-brep.test.ts` | `[NEW]` | End-to-end OCCT B-Rep solid (`HG-2` arbor / flanged coupling) -> `extractTurningProfileFromBRep` -> mill-turn + sub-spindle -> back-plot (`P-13 = 0`; **EXCLUDED** from `vitest.stryker.config.ts`!) |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts` | `[EDIT]` *(Ph. 21B)* | Additive `CamMillTurnGenerateParams`, extended `CamTurningOpPresetId`, `CamTurningSummaryMeta`, `CamPostResultPayload` (**`52 -> 52` unchanged Worker RPCs!**) |
| `@sjcad/app` | `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 21B)* | `activeMillTurnProgram` state, `buildMillTurnOverlay` (`<= 5` draw calls, emerald live-tool orientation quills), dispatch inside `handleGenerateTurningToolpath` & `handlePostProcessCamProgram` |
| `@sjcad/app` | `packages/app/src/ui/cam-panel.ts` | `[EDIT]` *(Ph. 21B)* | Contextual `[hidden]` `cam-millturn-controls` inside `cam-turning-details`, `validateCamMillTurnInput`, `formatMillTurnBackPlotSummary`, full `0.000 µm` `mm`/`µm`/`in` unit binding |
| `@sjcad/app` | `packages/app/public/knowledge/shop-catalogs-v1.json` | `[EDIT]` *(Ph. 21B)* | Extend `uiSelectOptions['cam-turning-op-select']` + add `uiSelectOptions['cam-millturn-machine-select']` (`+0 B` JS!) + mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh |
| `@sjcad/app` | `packages/app/public/knowledge/hover-help-v1.json` | `[EDIT]` *(Ph. 21B)* | Add `7` new interactive `data-testid` help entries (`688 -> 695`, lexicographic, `0` orphans) |
| `@sjcad/app` | `packages/app/e2e/hover-help.spec.ts` | `[EDIT]` *(Ph. 21B)* | Select `'millturn-c-polar-hex'` inside CAM Panel `cam-tab-toolpaths` check so all `7` live-DOM mill-turn controls pass `OR-14` `100%` |
| `@sjcad/app` | `packages/app/e2e/w21-millturn-cy-subspindle.spec.ts` | `[NEW]` *(Ph. 21B)* | Live Playwright E2E (`50 -> 51`): C-polar hex, Y-axis slot, Swiss sub-spindle transfer, `0.000 µm` unit parity, 3-dialect NC download + 8/8 back-plot, `OR-14`, & `E-01` offline SW `COOP`/`COEP` |
| `@sjcad/app` | `packages/app/handson/scripts/24-w21-millturn-cy-subspindle.handson.ts` & `docs/handson/scripts/24-w21-millturn-cy-subspindle.md` | `[NEW]` *(Ph. 21B)* | Layer 2 Script `24` (`4` steps `24-01..24-04`, `0` hooks, `4/4 PROVED_FAIL`, `0.0000%` drift on `01`–`23`) |

### 3.2 Exact TypeScript Contracts (`packages/cam/src/turning/millturn-schema.ts`, Pure-TS, Canonical IEEE-754 `mm`)

```ts
import type { PrecisionProfileId } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import type { CamCoolantMode, CamSourceTag } from '../library/tool-library.js';
import type {
  TurningCoordinateMode,
  TurningDialectId,
  TurningStockSpec,
} from './turning-schema.js';

/** Canonical H-07 Phase 2 live-tooling mill-turn & Swiss sub-spindle operation kinds. */
export type MillTurnOperationKind =
  | 'millturn-c-polar-polygon'
  | 'millturn-axial-bolt-circle'
  | 'millturn-radial-cross-drill'
  | 'millturn-y-axis-slot'
  | 'millturn-swiss-subspindle-transfer';

export type MillTurnMachinePresetId =
  | 'haas-st10y-millturn'
  | 'fanuc-0itf-swiss-sub'
  | 'linuxcnc-cy-millturn';

export type LiveToolOrientation = 'axial' | 'radial';
export type LiveToolKind = 'live-endmill' | 'live-drill' | 'live-slotting-saw';
export type PolarInterpolationMode = 'G112' | 'G12.1' | 'interpolated-xc';

export interface LiveToolSpec {
  readonly id: string;
  readonly name: string;
  readonly toolNumber: number;
  readonly offsetRegister: number;
  readonly orientation: LiveToolOrientation;
  readonly kind: LiveToolKind;
  readonly diameterMm: number;
  readonly flutes: number;
  readonly maxRpm: number;
  readonly minRpm: number;
  readonly spindleDirection: 'cw' | 'ccw';
  readonly sourceTag: CamSourceTag; // strictly 'reference-default' for built-ins (OR-08)
}

export interface MillTurnMachineCapabilities {
  readonly id: MillTurnMachinePresetId;
  readonly name: string;
  readonly dialect: TurningDialectId;
  readonly hasCAxis: true;
  readonly hasYAxis: boolean;
  /** Symmetric +/- Y travel limit in mm (`0` when `hasYAxis === false`). */
  readonly yTravelHalfMm: number;
  readonly hasSubSpindle: boolean;
  readonly maxMainSpindleRpm: number;
  readonly maxLiveToolRpm: number;
  readonly maxSubSpindleRpm: number;
  /** Maximum C-axis rotary feed rate in deg/min for polar pole-speed guarding. */
  readonly maxCAxisDegPerMin: number;
  readonly cAxisIndexResolutionDeg: number; // 0.001 deg
  readonly polarInterpolationMode: PolarInterpolationMode;
  readonly defaultCoordinateMode: TurningCoordinateMode;
  readonly sourceTag: CamSourceTag;
}

export interface CPolarPolygonSpec {
  /** Number of symmetric flats/sides: 2 (wrench flats), 4 (square), 6 (hex), or 8 (octagon). */
  readonly sides: 2 | 4 | 6 | 8;
  /** Target across-flats dimension `AF` in mm (`0 < AF < stockOdMm`). */
  readonly acrossFlatsMm: number;
  /** Axial start Z (typically `0`) and cut end Z (`< zStartMm`). */
  readonly zStartMm: number;
  readonly zEndMm: number;
  readonly stepdownMm: number;
  /** Optional corner blend radius in mm (`>= 0`). */
  readonly cornerRadiusMm?: number | undefined;
  readonly startAngleDeg?: number | undefined;
  readonly liveRpm: number;
  readonly feedMmPerMin: number;
}

export interface AxialBoltCircleSpec {
  readonly holeCount: number; // integer >= 1
  readonly boltCircleDiameterMm: number; // > 0, < stockOdMm - tool.diameterMm
  readonly startAngleDeg: number;
  readonly zStartMm: number;
  readonly depthMm: number; // > 0
  readonly peckDepthMm: number; // > 0, <= 2.5 * tool.diameterMm
  readonly retractClearanceMm: number; // > 0
  readonly liveRpm: number;
  readonly plungeFeedMmPerMin: number;
}

export interface RadialCrossDrillSpec {
  readonly anglesDeg: readonly number[]; // non-empty
  readonly zCenterMm: number;
  readonly depthFromOdMm: number; // > 0
  readonly throughHole?: boolean | undefined;
  readonly peckDepthMm: number;
  readonly retractClearanceMm: number;
  readonly liveRpm: number;
  readonly plungeFeedMmPerMin: number;
}

export interface YAxisSlotSpec {
  /** 'radial-yz' (`G19`: axial keyway / watch-lug slot along Z at X=depth, Y=offset) or 'face-xy' (`G17`). */
  readonly planeMode: 'radial-yz' | 'face-xy';
  readonly cAngleDeg: number;
  readonly yCenterMm: number;
  readonly slotWidthMm: number; // >= tool.diameterMm
  readonly zStartMm: number;
  readonly zEndMm: number;
  /** Target radial floor radius (for 'radial-yz') or axial floor Z (for 'face-xy'). */
  readonly floorRadiusOrZMm: number;
  readonly stepdownMm: number;
  readonly liveRpm: number;
  readonly feedMmPerMin: number;
}

export type SubSpindleBackWorkKind = 'back-chamfer' | 'back-center-drill' | 'back-screw-slot';

export interface SwissSubSpindleTransferSpec {
  readonly partLengthMm: number; // > 0
  readonly partingZBackMm: number; // typically -partLengthMm
  readonly partingBladeWidthMm: number; // > 0
  readonly bladeDatumEdge?: 'left' | 'right' | undefined; // default 'left'
  readonly gripLengthMm: number; // >= 1.5 mm (machining) or >= 0.8 mm (horology)
  readonly minTransferClearanceMm?: number | undefined; // default 0.5 mm
  readonly syncRpm: number; // > 0, <= min(mainMax, subMax)
  readonly phaseOffsetDeg?: number | undefined; // default 0
  readonly subWcsOffset: CamWcsOffset; // default 'G55'
  readonly backWorkKind: SubSpindleBackWorkKind;
  readonly backWorkDepthMm: number; // > 0
  readonly backWorkTool?: LiveToolSpec | undefined;
  readonly backWorkRpm?: number | undefined;
  readonly backWorkFeedMmPerMin?: number | undefined;
}

export type MillTurnMoveKind =
  | 'comment'
  | 'tool-change'
  | 'coolant'
  | 'main-spindle-stop'
  | 'c-axis-mode'
  | 'c-axis-clamp'
  | 'live-spindle-on'
  | 'live-spindle-off'
  | 'plane-select'
  | 'polar-mode'
  | 'feed-mode'
  | 'spindle-sync'
  | 'sub-collet'
  | 'sub-wcs'
  | 'rapid'
  | 'linear'
  | 'sub-rapid'
  | 'sub-linear'
  | 'parting-cutoff';

/** Controller-agnostic 4-axis (`X=R, Y, Z, C`) + Sub-Spindle (`Z2, C2`) Mill-Turn IR move. */
export interface MillTurnMove {
  readonly kind: MillTurnMoveKind;
  readonly rMm?: number | undefined;
  readonly yMm?: number | undefined;
  readonly zMm?: number | undefined;
  readonly cDeg?: number | undefined;
  /** Virtual Cartesian coordinates `(Xc, Yc)` in mm during polar `G112`/`G12.1` interpolation. */
  readonly polarXcMm?: number | undefined;
  readonly polarYcMm?: number | undefined;
  readonly subZMm?: number | undefined;
  readonly subCDeg?: number | undefined;
  readonly feedRate?: number | undefined;
  readonly feedMode?: 'mm-per-min' | 'mm-per-rev' | undefined;
  readonly rpm?: number | undefined;
  readonly direction?: 'cw' | 'ccw' | undefined;
  readonly enabled?: boolean | undefined;
  readonly clamped?: boolean | undefined;
  readonly plane?: 'G17' | 'G18' | 'G19' | undefined;
  readonly wcs?: CamWcsOffset | undefined;
  readonly toolNumber?: number | undefined;
  readonly offsetRegister?: number | undefined;
  readonly coolant?: CamCoolantMode | undefined;
  readonly text?: string | undefined;
}

export interface MillTurnOperationResult {
  readonly operationId: string;
  readonly name: string;
  readonly kind: MillTurnOperationKind;
  readonly tool: LiveToolSpec;
  readonly moves: readonly MillTurnMove[];
  readonly estimatedTimeSec: number;
  readonly cAxisIndexCount: number;
  readonly maxYExcursionMm: number;
  readonly minPolarRadiusMm: number | null;
  readonly diagnostics: readonly string[];
}

export interface MillTurnProgram {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset: CamWcsOffset;
  readonly machine: MillTurnMachineCapabilities;
  readonly stock: TurningStockSpec;
  readonly operations: readonly MillTurnOperationResult[];
  readonly totalEstimatedTimeSec: number;
  readonly hasSubSpindleTransfer: boolean;
  readonly warnings: readonly string[];
}
```

### 3.3 Exact `millturn-cy.ts`, `millturn-post.ts` & `millturn-backplot.ts` Function Contracts

- **`packages/cam/src/turning/millturn-cy.ts` (`EQ-CAM-010`, Pure-TS):**
  - `computePolarInterpolationPoint(xcMm, ycMm, prevCDeg?) -> { readonly rMm: number; readonly cDeg: number; readonly continuousCDeg: number; readonly deltaCDeg: number }`
  - `computePolarMinSafeRadiusMm(feedMmPerMin, maxCAxisDegPerMin) -> number`
  - `computePolygonAcrossFlatsVertices(sides, acrossFlatsMm, toolRadiusMm, startAngleDeg?) -> readonly (readonly [number, number])[]`
  - `generateCPolarPolygonOp(machine, stock, tool, spec, profile) -> MillTurnOperationResult`
  - `generateAxialBoltCircleOp(machine, stock, tool, spec, profile) -> MillTurnOperationResult`
  - `generateRadialCrossDrillOp(machine, stock, tool, spec, profile) -> MillTurnOperationResult`
  - `generateYAxisSlotOp(machine, stock, tool, spec, profile) -> MillTurnOperationResult`
  - `computeSwissSubSpindleTransferKinematics(machine, stock, spec, profile) -> { readonly gripZMm: number; readonly partingCutZMm: number; readonly transferClearanceMm: number; readonly backFaceDatumZMm: number; readonly syncRpm: number }`
  - `generateSwissSubSpindleTransferOp(machine, stock, spec, profile) -> MillTurnOperationResult`
  - `generateMillTurnProgram(input) -> MillTurnProgram`
- **`packages/cam/src/turning/millturn-post.ts` (`EQ-CAM-011`, Pure-TS):**
  - `postProcessMillTurnProgram(program: MillTurnProgram, options: MillTurnPostOptions) -> MillTurnPostOutput`
    - Deterministic LF-only `\n`, zero timestamps (`K-08` `3×` SHA-256 identical), `mm` (`G21`) / `in` (`G20`) scaling (`5` decimals horology `mm`, `4` decimals machining `mm`, `6` decimals `in`), explicit `OR-08` `reference-default` safety header comment naming C-brake, Y-travel limits, and sub-spindle sync dry-run requirement.
- **`packages/cam/src/turning/millturn-backplot.ts` (`EQ-CAM-011`, Pure-TS, ZERO imports from `millturn-post.ts`!):**
  - `verifyMillTurnBackPlot(gcode: string, program: MillTurnProgram, options: MillTurnBackPlotOptions) -> MillTurnBackPlotReport`
  - Returns exact numeric metrics (`maxTipErrorMm`, `maxCAxisErrorDeg`, `maxAcrossFlatsErrorMm`, `maxObservedYAbsMm`, `minObservedZMm`, `gougeCount`, `moveCount`, `polarMoveCount`, `subSpindleMoveCount`) + boolean `safety` object carrying all **`8 / 8` Mill-Turn Safety Interlocks**!

### 3.4 Worker RPC (`52 -> 52` Unchanged!), Undo/Redo, UI Layout, `OR-14` & Layer 2 Script `24` Contract

- **Worker RPCs (`packages/app/src/worker/protocol.ts` — ZERO New `WorkerRequest` Variants, `52 -> 52` Preserved!):**
  - Extend `CamTurningOpPresetId` additively with:
    `'millturn-c-polar-hex' | 'millturn-axial-bolt-circle' | 'millturn-radial-cross-drill' | 'millturn-y-axis-slot' | 'millturn-swiss-subspindle-complete'`.
  - Add strictly optional `readonly millTurn?: CamMillTurnGenerateParams | undefined` inside `CamTurningGenerateParams` (`protocol.ts:1020-1045`):
    ```ts
    export interface CamMillTurnGenerateParams {
      readonly machinePresetId: MillTurnMachinePresetId;
      readonly featureSizeMm: number; // across-flats / BCD / slot width
      readonly liveToolDiameterMm: number;
      readonly cutDepthMm: number;
      readonly featureCount: number; // polygon sides (2/4/6/8) or hole count
      readonly liveRpm: number;
      readonly includeSubSpindleTransfer: boolean;
    }
    ```
  - Extend `CamTurningSummaryMeta` (`protocol.ts:1077-1083`) additively with optional `millTurnMode`, `liveOpCount`, `hasSubSpindleTransfer`, `cAxisIndexCount`; extend `CamPostResultPayload` (`protocol.ts:1144-1157`) with optional `millTurnBackPlot?: MillTurnBackPlotReport`.
  - **Undo/Redo Determinism:** Pure read-only CAM generation/post/back-plot over active solid or reference turning envelope (`F-07`/`F-08` untouched).
  - **3D Viewport Overlay (`packages/app/src/worker/cad.worker.ts::buildMillTurnOverlay`):**
    - Emits workpiece-frame `(x_w, y_w, z_w)` rapid segments (amber), cutting segments (cyan), and emerald live-tool orientation quills (`axisTickSegments` showing `+Z` axial live drills vs `C`-rotated radial live tools + sub-spindle back-working quills!) directly into existing `CamOverlayController` (**`<= 5` draw calls**, zero new Three.js classes, zero-copy `Transferable` buffers, `P-13 = 0`, `P-17 = 0`!).
- **Contextual UI Layout (`packages/app/src/ui/cam-panel.ts` — `0.0000%` Drift on All `23/23` Historical Golden Dirs!):**
  - Add the 5 new `'millturn-*'` options to `uiSelectOptions['cam-turning-op-select']` + `uiSelectOptions['cam-millturn-machine-select']` inside `packages/app/public/knowledge/shop-catalogs-v1.json` (`+0 B` JS!).
  - Mount `<div class="mach-d02-body" data-testid="cam-millturn-controls" hidden>` inside `cam-turning-details` right after the `cam-turning-op-select` row, automatically toggling `hidden = !op.startsWith('millturn-')` on change:
    1. `cam-millturn-machine-select` (`Haas ST-10Y Mill-Turn`, `Fanuc 0i-TF Swiss Sub-Spindle`, `LinuxCNC C/Y Mill-Turn`)
    2. `cam-millturn-feature-size` (`Flats / BCD / Slot W`, unit-aware `0.000 µm` parity!)
    3. `cam-millturn-tool-dia` (`Live Tool Ø`, unit-aware `0.000 µm` parity!)
    4. `cam-millturn-cut-depth` (`Cut Depth / Z-Len`, unit-aware `0.000 µm` parity!)
    5. `cam-millturn-count` (`Sides / Holes (N)`)
    6. `cam-millturn-live-rpm` (`Live Tool RPM`)
    7. `cam-millturn-subspindle-cb` (`Sync Sub-Spindle Transfer (G199/M213)`)
  - When `cam-turning-op-select` is its default `'turn-swiss-complete'`, `cam-millturn-controls` has `hidden = true`, leaving `12-01..12-04`, `21-01..21-04`, and ALL other 21 golden dirs **100% pixel-identical (`0.0000%` drift)**!
- **`OR-14` Hover-Help (`688 -> 695`, `100%` Static + Live-DOM):** Register all `7` new `cam-millturn-*` `data-testid`s lexicographically in `packages/app/public/knowledge/hover-help-v1.json` (`0` orphans) and select `'millturn-c-polar-hex'` inside `packages/app/e2e/hover-help.spec.ts:199-205` to verify `100%` live-DOM visibility.
- **Layer 2 Hands-On Script `24` (`24-w21-millturn-cy-subspindle.handson.ts`, `4` steps, `0` hooks, `4/4 PROVED_FAIL`):**
  - `24-01`: Open CAM Workbench -> expand `H-07` Turning -> select `millturn-c-polar-hex` -> verify `cam-millturn-controls` unhides & `reference-default` badge -> generate C-axis polar hex toolpath -> verify 3D hexagonal polar path + emerald live-tool quills in viewport.
  - `24-02`: Switch top-bar unit `mm -> in -> um -> mm` proving `0.000 µm` drift on `cam-millturn-feature-size` & `cam-millturn-tool-dia`, then switch to `millturn-y-axis-slot` + `Sync Sub-Spindle Transfer` and regenerate.
  - `24-03`: Post `haas-lathe` (`G112`/`M154`/`M133`/`G199`, `8/8` back-plot PASS) and `fanuc-lathe` (`G12.1`/`M68`/`M13`/`M213`, `8/8` back-plot PASS) verifying live G-code preview and `H-07 MILL-TURN PASS · safety 8/8 · gouges 0`.
  - `24-04`: Switch back to `turn-swiss-complete` (confirming `cam-millturn-controls` hides cleanly), click Clear Overlay, and close CAM Workbench (`WebGL: OK (0)`).

---

## 4. Standards, Algorithms, `Q-01` Ratchets & Shard Plan, Corpus Audit & `OR-18` Sync

### 4.1 Governing Mill-Turn & Swiss Sub-Spindle Mathematical Specifications (`EQ-CAM-010` & `EQ-CAM-011`)

1. **C-Axis Polar Coordinate Interpolation (`G112` / `G12.1`) & Continuous Unwinding (`EQ-CAM-010`):**
   - Given a regular $N$-sided polygon ($N \in \{2, 4, 6, 8\}$) of target across-flats $AF \in (0, D_{\text{stock}})$ machined by an axial live endmill of radius $R_t = D_t / 2$:
     - Offset flat apothem $a_{\text{off}} = \frac{AF}{2} + R_t$. For $N \ge 4$, corner vertex radius $R_v = a_{\text{off}} / \cos(\pi / N)$ at angles $\theta_k = \theta_0 + \frac{2\pi k}{N} + \frac{\pi}{N}$; for $N = 2$ (two parallel wrench flats), flats run along $y = \pm a_{\text{off}}$ clipped to stock chord $x = \pm \sqrt{(R_{\text{stock}} + R_t + 1.0)^2 - a_{\text{off}}^2}$.
   - Along any linear Cartesian tool-center segment $\mathbf{p}(s) = (X_c(s), Y_c(s))$:
     $$R_{\text{phys}}(s) = \sqrt{X_c(s)^2 + Y_c(s)^2}, \qquad X_{\text{dia}}(s) = 2\,R_{\text{phys}}(s), \qquad C_{\text{raw}}(s) = \operatorname{atan2}(Y_c(s),\, X_c(s))$$
     Continuous unwound angle $C_j = C_{j-1} + \operatorname{wrap}_{(-\pi, \pi]}(C_{\text{raw},j} - C_{\text{raw},j-1})$ eliminates $\pm 180^\circ$ wrap-around jumps.
   - **Pole-Speed & Chord-Error Guards:** Instantaneous C-axis angular velocity is $\dot{C} = \frac{X_c \dot{Y}_c - Y_c \dot{X}_c}{R_{\text{phys}}^2}$, bounded by $|\dot{C}| \le \frac{F}{R_{\text{phys}}} \le \omega_{C,\max}$, enforcing minimum safe pole radius:
     $$R_{\min} = \max\!\left(0.05\text{ mm},\; \frac{F_{\text{mm/min}}}{\omega_{C,\max,\text{rad/min}}}\right)$$
     and chord subdivision for interpolated `X-C` (LinuxCNC) satisfying $\delta_{\text{chord}} = R_{\text{phys}}(1 - \cos(\Delta C / 2)) \le \varepsilon_{\text{profile}}$ (`1e-4 mm` horology, `1e-3 mm` machining), so every flat midpoint satisfies $\min_s (\mathbf{p}(s)\cdot\mathbf{n}_k) - R_t = AF / 2$ to **`<= 1e-12 mm`** analytically!
2. **Live-Tool Indexing, Y-Axis Travel Envelope & Swiss Sub-Spindle Synchronized Transfer (`EQ-CAM-010`):**
   - **Axial Bolt Circle ($N$ holes on $D_{\text{bcd}}$):** $R_{\text{hole}} = D_{\text{bcd}} / 2$, $C_k = (\theta_0 + 360^\circ k / N) \bmod 360^\circ$, mandatory `M05` main stop -> C-axis engage -> index to $C_k$ -> C-brake clamp -> peck drill ($Q_{\text{peck}} \le 2.5\,D_t$) in **`G98`/`G94` (`mm/min`)** -> retract -> unclamp!
   - **Y-Axis Off-Center Milling (`G17` / `G19`):** Strictly enforces `machine.hasYAxis === true` and $|Y_{\text{center}}| + W_{\text{slot}}/2 \le Y_{\text{half,max}}$ (throwing `CamValidationError('ENVELOPE_EXCEEDED')` on violation).
   - **Swiss Sub-Spindle Pick-Off & Back-Working (`G199` / `M213`):**
     $$Z_{\text{partCut}} = \begin{cases} z_{\text{back}} - w_{\text{blade}} & \text{(left datum)} \\ z_{\text{back}} & \text{(right datum)} \end{cases}, \qquad Z_{\text{grip}} = z_{\text{front}} - L_{\text{grip}}, \qquad Z_{\text{grip}} - Z_{\text{partCut}} \ge c_{\text{safe}}$$
     Enforces $Z_{\text{partCut}} \ge Z_{\text{chuckClearance}}$, $N_{\text{sync}} \le \min(N_{\max,\text{main}}, N_{\max,\text{sub}})$, exact phase match $C_{\text{sub}} - C_{\text{main}} = \Delta\phi$, synchronized parting while both collets grip, safe retract to `Z2_home`, and `G55` local back-face WCS flip ($Z_2 = 0$ at newly parted back face) for back-chamfer / back-drill / slotted watch-screw head!
3. **3-Dialect Mill-Turn Lowering & Independent 4-Axis+Sub FK Back-Plot (`EQ-CAM-011`):**
   - Exact controller codes per dialect (`Unverified — needs spike` strictly for physical shop-floor controller parameter options on owner's future CNC lathe; normative Haas NGC ST-Y / Fanuc 0i-TF / LinuxCNC reference syntax verified against published controller manuals and tagged `sourceTag: 'reference-default'` per `OR-08`!):
     - **Haas NGC ST-Y (`haas-lathe`):** `M154`/`M155` C-axis, `M14`/`M15` C-brake, `M133`/`M134`/`M135` live spindle, `G112`/`G113` polar (`X = 2*X_c`, `C = Y_c`), `G98` (`mm/min`), `G199`/`G198` spindle sync, `G55` sub WCS.
     - **Fanuc 0i-TF / Citizen Swiss (`fanuc-lathe`):** `M28`/`M29` C-axis, `M68`/`M69` C-brake, `M13`/`M14`/`M15` live spindle, `G12.1`/`G13.1` polar (`X = 2*X_c`, `C = Y_c`), `G98` (`mm/min`), `M213`/`M214` spindle sync, `G55` sub WCS.
     - **LinuxCNC C/Y (`linuxcnc-lathe`):** Explicit `G7`/`G8`, `G94` (`mm/min`) / `G95` (`mm/rev`), interpolated `X-C` moves (`X_dia = 2*R`, `C = deg`), `M3 $1`/`M5 $1` live spindle, `M19` orient, `G55` sub WCS.
   - **Independent Back-Plot (`millturn-backplot.ts`) `8 / 8` Safety Interlocks:** (1) `hasSafeMillTurnStartup`, (2) `hasMainSpindleStoppedBeforeLiveEngage`, (3) `hasFeedPerMinuteForLiveTooling`, (4) `hasBalancedPolarModeCancel`, (5) `hasCAxisClampDuringDrillingAndYSlot`, (6) `hasYAxisWithinMachineEnvelope`, (7) `hasSynchronizedSubSpindleTransfer`, (8) `hasZeroCollisionsAndCleanEnd`.
   - **Workpiece-Frame FK Reconstruction Accuracy Gate:**
     $$\max_i \|\mathbf{p}_{\text{FK},i} - \mathbf{p}_{\text{IR},i}\|_2 \le \begin{cases} 10^{-4}\text{ mm} & (\text{horology}) \\ 10^{-3}\text{ mm} & (\text{machining}) \end{cases}, \qquad \max_i |C_{\text{FK},i} - C_{\text{IR},i}| \le 10^{-3}\text{ deg}, \qquad \text{gougeCount} = 0$$

---

### 4.2 `Q-01` Variance-Safe Upward Floor Ratchets & `95 -> 97`-Shard Topology

#### A. Exact Mutant Audit of Live 2-vCPU CI Run [`48082189319`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48082189319) (`2026-12-08-2c432b6-summary.json`)

Every number below was computed directly from `/tmp/sjcad-w21-plan/docs/benchmarks/mutation/2026-12-08-2c432b6-summary.json` and all 10 historical CI summaries (`16b16a7` through `2c432b6`):

| Package | `v1.9.0` Floor | `killed` | `timeout` | `survived` | `noCov` | `denom` (`det/denom`) | Exact Score | Max Hist. CI Swing | Candidate Floor(s) Evaluated | Exact Margin (`muts` / `pp`) | `Margin / Timeout` Ratio | **Wave 21 Recommendation** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `8,675` | `361` | `4,702` | `1,168` | `14,906` (`9,036`) | `60.62%` | `0.09 pp` (`13` muts) | `60%` | `+92` muts (`+0.62 pp`) | `0.25×` | **`60%` (HOLD)** (`61%` fails immediately!) |
| **`@sjcad/interchange`** | `48%` | `8,912` | `308` | `7,604` | `1,261` | `18,085` (`9,220`) | **`50.98%`** | **`0.08 pp` (`10` muts)** | `49%` (`+1 pp`)<br>**`50%` (`+2 pp`)** | `+358` muts (`+1.98 pp`)<br>**`+177` muts (`+0.98 pp`)** | `1.16×`<br>**`0.57×`** | **`50%` (`+2 pp`)** — `+177` muts = **`17.7×` max CI swing**, matches `@sjcad/leather`'s `0.57×` ratio, `0` new interchange mutants in W21! *(Conservative `1.16×`-TO fallback: `49%` if `@hamilton` enforces `>= 1.0×` TO globally.)* |
| **`@sjcad/leather`** | `40%` | `5,673` | `270` | `7,068` | `1,460` | `14,471` (`5,943`) | `41.07%` | `0.50 pp` (`72` muts) | `40%` | `+154` muts (`+1.07 pp`) | `0.57×` | **`40%` (HOLD)** (`41%` leaves only `+10` muts!) |
| **`@sjcad/horology`** | `33%` | `350` | `0` | `329` | `373` | `1,052` (`350`) | `33.27%` | `0.00 pp` | `33%` | `+2` muts (`+0.27 pp`) | `∞` | **`33%` (HOLD)** (`+2` mut buffer only) |
| **`@sjcad/assembly`** | `61%` | `2,732` | `128` | `1,272` | `442` | `4,574` (`2,860`) | `62.53%` | `0.00 pp` | `61%` | `+69` muts (`+1.53 pp`) | `0.54×` | **`61%` (HOLD)** (`62%` shrinks to `+24` muts = `0.19×` TO) |
| **`@sjcad/cam`** | `35%` | `4,684` | `149` | `5,182` | `2,790` | `12,805` (`4,833`) | **`37.74%`** | **`0.03 pp` (`3` muts)** | **`36%` (`+1 pp`)**<br>`37%` (`+2 pp`) | **`+223` muts (`+1.74 pp`)**<br>`+95` muts (`+0.74 pp`) | **`1.50×`**<br>`0.64×` | **`36%` (`+1 pp`) — HONEST TIMEOUT-SAFE CHOICE!** On pre-mill-turn `2c432b6`, `37%` drops below `100` muts (`+95` muts, `0.64×` TO), whereas `36%` keeps **`+223` muts (`1.50×` TO pool, `74×` max swing)**! Once W21's 2 new mill-turn shards (`>= 70%` kill) prove `~40.5–42%` on live 2-vCPU CI, Wave 22 ratchets `@sjcad/cam` straight to `39%` (`ADR 013` "measure live CI first" rule!). |

- **Locked Wave 21 Floor Vector (`packages/kernel/tests/w11-group-q-tools.test.ts:518-525`):**
  `{ kernel: 60, interchange: 50, leather: 40, horology: 33, assembly: 61, cam: 36 }` *(zero edits to `metric-registry.ts` `Q-01.target = 58`)*.

#### B. New `Q-01` Pure-TS Shard Topology (`95 -> 97` Shards, `107 -> 111` Pure Modules, `0` New `@anchor` Splits!)

| Stage | Shard Change | Exact `mutate` Pattern (`.github/workflows/mutation.yml`) | Est. LOC | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 21A Track A** | `95 -> 95` (floor ratchets ONLY: `interchange 48 -> 50%`, `cam 35 -> 36%`) | Unchanged (`max shard 27.52 min <= 38.0 min` verified in `48082189319`) | — | **`<= 27.52 min`** |
| **Phase 21B Sole Integrator (`95 -> 97`)** | Add 2 natural file-boundary shards for Wave 21's 4 new pure-TS `@sjcad/cam` modules (`0` new line-range `@anchor` splits; `splitFileCount` stays **`18`**!) | • **`cam-millturn-cy`**: `src/turning/millturn-schema.ts,src/turning/millturn-cy.ts`<br>• **`cam-millturn-post-backplot`**: `src/turning/millturn-post.ts,src/turning/millturn-backplot.ts` | `~970 LOC`<br>`~760 LOC` | **`~14–22 min`**<br>**`~12–18 min`** |

- **Synchronized 5-File Fleet Accounting (Phase 21B):**
  1. `packages/cam/stryker.config.json`: `15 -> 19` pure modules (`+4` `src/turning/millturn-*.ts`, `thresholds.break: 36` preserved).
  2. `packages/cam/vitest.stryker.config.ts`: append `'tests/turning/millturn-cy.test.ts'` & `'tests/turning/millturn-post-backplot.test.ts'` (strictly **excluding** OCCT `tests/turning/millturn-brep.test.ts`!).
  3. `.github/workflows/mutation.yml`: `95 -> 97` shards (updating workflow header, job name, and summary step name to `97`).
  4. `scripts/run-mutation-summary.mjs`: append `'cam-millturn-cy'` and `'cam-millturn-post-backplot'` to `cam.shards` (`18 -> 20`).
  5. `packages/kernel/tests/w11-group-q-tools.test.ts`: `totalPureModules = 94` (`L612`), `expectedShards = 97` (`L717, L728, L735`), `totalMutatedFiles = 111` (`L890`), `splitFileCount = 18` (`L891` unchanged!).

---

### 4.3 `+0 B` WASM External Corpus Edge-Case Audit (`F-02` `33/33` & `X-05` `18/18` Accounted For!)

#### A. Complete Forensic Categorization of ALL `33` Remaining `F-02` Failures (`1,692 / 1,725 = 98.09%`, `F02_MAX_VOL_REL_ERROR = 1e-5` Locked)

Reconciled directly across Wave 17 (`2026-12-05-wave-17-track-b.md:33-53`), Wave 18 (`2026-12-06-wave-18-track-b.md:35-56`), Wave 19 (`2026-12-07-wave-19-track-b.md:33-45`), and Wave 20 (`2026-12-08-wave-20-track-b.md:60` & `fusion360-gallery-summary.json`):

| Bucket | Exact Count | Specific Model IDs / Verified Root Cause | `+0 B` WASM Fixable w/ `1e-5` Locked? | Honest Wave 21 Verdict |
| :--- | :---: | :--- | :---: | :--- |
| **1. `nearMiss` (`1e-5 < volRel <= 1e-4`)** | **`25`** | All `25` replay validly (`valid = true`, exact `bodyCount`), falling between `1e-5` and `1e-4` relative volume vs Fusion STEP (`BRepGProp` quadrature ceiling). | **`0` to `+2` max** *(Unverified — needs spike: check if any of the `25` use `NurbsCurve3D`/`Ellipse3D` discretized at `curveChordTolMm = 1e-4 mm` where tightening to `2e-5 mm` crosses `<= 1e-5`!)* | Optional read-only Step 0 check in Track A (`fusion-gallery-translator.ts` is unexported -> **`+0 B` App JS, `+0 B` WASM!**). NEVER relax `1e-5`! |
| **2. `refValid === false` (Upstream Corrupt Fusion STEP)** | **`3`** | `34226`, `55376`, `93023` (SJ Cad already achieves `volRel <= 2.74e-6` & exact `bodyCount`, failing solely because Autodesk's reference STEP fails `BRepCheck_Analyzer`). | **NO (`0`, permanent corpus defect)** | Permanently untouched |
| **3. Upstream GT Mismatch / Open Sketch Wire** | **`3`** | `132148` (REF has `33` solids & `6.27×` smaller vol than JSON's `34` profiles), `132271` (REF exports 1 of 2 JSON bodies), `21256` (`6.34 mm` open sketch gap). | **NO (`0`, permanent corpus defect)** | Permanently untouched |
| **4. Upstream GT Body-Count Mismatch** | **`1`** | `120872` (JSON declares `4` bodies `629,742.88 mm³` vs REF STEP `1` body `384,426.04 mm³`). | **NO (`0`, permanent corpus defect)** | Permanently untouched |
| **5. Non-Manifold 1D Vertex/Edge Touch** | **`1`** | `27029_3fd2328f_0000` (`volRel = 2.42e-12`, `b = 3/2`: 2 solids touching at a single vertex/non-merging edge; non-manifold solid union disallowed in OCCT). | **NO (`0`, permanent OCCT manifold invariant)** | Permanently untouched |
| **Total Accounted For** | **`33 / 33`** | **`1,692 + 33 = 1,725` (`100%` accounted for)** | **Committed `>= 98.09%` (`1,692`), Stretch `+0..+2` (`98.20%`)** | **Zero-Regression Guard (Optional Step 0 Chord Check Only)** |

#### B. Complete Forensic Categorization of ALL `18` Remaining `X-05` Failures (`982 / 1,000 = 98.20%`, `(0, 1e-3]` & `60 s` & `1e12 mm` Locked)

Reconciled directly across Wave 17 (`2026-12-05-wave-17-track-b.md:55-70`), Wave 18 (`2026-12-06-wave-18-track-b.md:57-66`), Wave 19 (`2026-12-07-wave-19-track-b.md:47-53`), and Wave 20 (`2026-12-08-wave-20-track-b.md:60` & `abc-step-1000-summary.json`):

| Bucket | Exact Count | Specific Model IDs / Verified Root Cause | `+0 B` WASM Fixable w/ Locks Intact? | Honest Wave 21 Verdict |
| :--- | :---: | :--- | :---: | :--- |
| **1. `1e12 mm` OOB Negative Control** | **`1`** | `00000754` (literal `2e45 mm` coordinates; immutable C++ `BRepMesh` guard). | **NO (`0`, immutable safety guard)** | Permanently untouched |
| **2. `0`-Face Wireframe STEP** | **`1`** | `00000092` (zero B-Rep faces/solids in upstream STEP file). | **NO (`0`, permanent corpus input)** | Permanently untouched |
| **3. `MODEL_TIMEOUT_60S` OCCT Parser Stalls** | **`4`** | `00000414` (`204.34 MB`), `00000730` (`94.89 MB`), `00000959` (`70.34 MB`), `00000432` (`18.97 MB`, stalls `> 35 s` inside `STEPControl_Reader::TransferRoots`). | **NO (`0`, `60 s` watchdog locked)** | Permanently untouched |
| **4. Infinite Untrimmed Cylindrical Faces (`Piston`)** | **`1`** | `00000436` (`6` solids; 6th solid `Piston` `#4490` has 2 untrimmed cylindrical faces `area = 1.32e100`; even `BRepBndLib::AddOptimal` honestly exceeds `1e12 mm`). | **NO (`0` at `+0 B` WASM; NEVER drop `Piston`!)** | Deferred to future `INFRA-WASM-4` pcurve repair |
| **5. Gross Trimmed-Surface V-Overshoot** | **`1`** | `00000997` (V-parameter overshoot exceeds `006-trimmed-surface-uv-clamp.patch`'s strict `max(1e-2, 1e-2 * span)` boundary clamp; `00000533` already recovered in W20!). | **NO (`0` at `+0 B` WASM)** | Permanently untouched at `+0 B` WASM |
| **6. Large Assembly Unhealable Leaf (`<= 1e-3 mm`)** | **`1`** | `00000753` (`8,400` faces, `158` solids; `leaf[124]` `190` faces honestly unhealable at locked `<= 1e-3 mm`, fails fast in `824 ms`). | **NO (`0` w/ `(0, 1e-3]` locked)** | Permanently untouched |
| **7. Post-Stage-5b Unhealable B-Rep Defects (`<= 1e-3 mm`)** | **`9`** | `00000037`, `00000082`, `00000085`, `00000108`, `00000143`, `00000197`, `00000339` (`sewAndSolidify` turns solid into open shell `solids = 0`, rejected by solid-count preservation!), `00000402`, `00000558`. | **NO (`0` w/ `(0, 1e-3]` & solid-count preservation locked)** | Permanently untouched |
| **Total Accounted For** | **`18 / 18`** | **`982 + 18 = 1,000` (`100%` accounted for)** | **`0` actionable at `+0 B` WASM** | **FREEZE at `982 / 1,000 (98.20%)` under `ADR 021` §7! (`0` edits to `occt-wasm-kernel.ts` -> protects `P-07 = 452.251 ms`!)** |

---

### 4.4 `OR-18` Platform & Science Manual Sync (`65 -> 67` `EQ-*`, `"1.9.0" -> "1.10.0"`, `+0 B` `P-18`)

- **Version Bump (`docs/manual/formula-registry.json`):** `platformVersion: "1.9.0" -> "1.10.0"`, `formulas.length: 65 -> 67`.
- **2 Collision-Free New Registry Entries:**
  1. **`EQ-CAM-010`** — *Live-Tooling C/Y-Axis Mill-Turn Kinematics (`G112`/`G12.1` Polar Interpolation, Continuous Unwinding, Pole-Speed Guard, Y-Envelope & Swiss Sub-Spindle Pick-Off Transfer, `H-07` Ph. 2)*:
     - Chapter: `docs/manual/07-cam-toolpaths-simulation-and-posts.md`
     - Formula: `R_phys = hypot(Xc, Yc); C = unwrap(atan2(Yc, Xc)); R_min = max(0.05, F / omega_Cmax); delta_chord = R*(1 - cos(dC/2)) <= eps; a_off = AF/2 + R_t; |Y_c| + W/2 <= Y_halfMax; Z_partCut = z_back - w_blade >= Z_chuck; Z_grip - Z_partCut >= c_safe`
     - Source files: `packages/cam/src/turning/millturn-schema.ts`, `packages/cam/src/turning/millturn-cy.ts`
     - Exported symbols: `MILLTURN_MACHINE_PRESETS`, `LIVE_TOOL_PRESETS`, `computePolarInterpolationPoint`, `computePolarMinSafeRadiusMm`, `computePolygonAcrossFlatsVertices`, `computeSwissSubSpindleTransferKinematics`, `generateCPolarPolygonOp`, `generateAxialBoltCircleOp`, `generateRadialCrossDrillOp`, `generateYAxisSlotOp`, `generateSwissSubSpindleTransferOp`, `generateMillTurnProgram`
  2. **`EQ-CAM-011`** — *3-Dialect Mill-Turn & Sub-Spindle Post-Processor (`G112`/`G12.1`/`G199`/`M213`) and Independent 4-Axis+Sub FK Back-Plot with 8/8 Safety Interlocks (`H-07` Ph. 2 / `K-08`)*:
     - Chapter: `docs/manual/07-cam-toolpaths-simulation-and-posts.md`
     - Formula: `err_tip = max ||P_fk - P_ir||_2 <= 1e-4 mm (horology) / 1e-3 mm (machining); |C_fk - C_ir| <= 1e-3 deg; err_AF <= 1e-4 / 1e-3 mm; 8/8 interlocks (startup, M05-before-live, G98/G94 live feed, balanced G112/G113, C-clamp, |Y|<=Y_max, G199/M213 sync transfer, 0 crashes + M30)`
     - Source files: `packages/cam/src/turning/millturn-post.ts`, `packages/cam/src/turning/millturn-backplot.ts`
     - Exported symbols: `postProcessMillTurnProgram`, `verifyMillTurnBackPlot`
- **Manual Chapters Updated:** `docs/manual/README.md`, `01-platform-architecture-and-precision.md`, `07-cam-toolpaths-simulation-and-posts.md`, `08-calibration-accuracy-audit-and-diagnostics.md` (zero CDN links; offline `dist/manual.html` rebuilt cleanly).
- **Executable Audit (`packages/app/tests/manual-science-audit.test.ts`):** Update `platformVersion` (`'1.10.0'`), `formulas.length` (`67`), and append **Test `20 / 20`** (`EQ-CAM-010..011`) asserting live closed-form polar inverse kinematics (`<= 1e-12 mm`), hex/square across-flats metrology (`<= 1e-12 mm`), Y-axis envelope rejection, Swiss sub-spindle transfer collision rejection, 3-dialect `K-08` `3×` SHA-256 byte determinism, and independent 8/8 back-plot + adversarial tamper traps!

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero relaxed tolerances:

| Verification Gate | Exact Analytical / Physical Test Case | Pass Tolerance / Invariant |
| :--- | :--- | :--- |
| **1. Horology Swiss Micro Specimen (`horology`, `0.1 µm` profile)** | Watch winding stem (`Ø2.00 mm` stock, `L = 12.0 mm`): `4`-sided `0.9000 mm` across-flats square via C-polar `G12.1` (`Ø0.40 mm` live endmill) + Swiss sub-spindle `M213` synchronized pick-off (`L_grip = 2.0 mm`, `0.50 mm` parting blade) + back-face `0.30 mm` screwdriver slot | `maxTipErrorMm <= 1e-4 mm`, `maxCAxisErrorDeg <= 1e-3 deg`, `maxAcrossFlatsErrorMm <= 1e-4 mm` (analytic `<= 1e-12 mm`), `gougeCount === 0`, `safety 8/8 PASS` across `fanuc-lathe` & `haas-lathe` |
| **2. Industrial Mill-Turn Specimen (`machining`, `1 µm` profile)** | Flanged hydraulic coupling (`Ø25.0 mm` stock, `L = 45.0 mm`): `6`-sided `17.000 mm` hex (`G112`, `Ø6.0 mm` live endmill) + `4`-hole `Ø16.0 mm` axial bolt circle (`Ø3.0 mm` live drill) + `2`-hole radial cross-drill (`C = 0°, 180°`) + `4.000 mm` Y-axis off-center `G19` keyway (`Y = +3.5 mm <= 50.8 mm`) + sub-spindle back chamfer | `maxTipErrorMm <= 1e-3 mm`, `maxCAxisErrorDeg <= 1e-3 deg`, `maxAcrossFlatsErrorMm <= 1e-3 mm`, `gougeCount === 0`, `safety 8/8 PASS` across all 3 dialects (`haas-lathe`, `fanuc-lathe`, `linuxcnc-lathe`) in both `G21` (`mm`) and `G20` (`in`) |
| **3. 8/8 Adversarial Back-Plot Tamper Traps (`H17`)** | Mutate valid posted G-code one defect at a time: (1) strip `M05` before `M154`/`M28`, (2) inject `G99` during live drilling, (3) strip `G113`/`G13.1` polar cancel, (4) strip C-clamp `M14`/`M68` during drilling, (5) push `Y` past `yTravelHalfMm + 0.1 mm`, (6) strip `G199`/`M213` before sub-spindle parting, (7) inject `Z < chuckClearanceZMm`, (8) perturb polar hex flat by `+0.015 mm` | Every single tampered stream MUST fail `verifyMillTurnBackPlot` with the exact corresponding safety flag `false` or tip/across-flats error `> tol` (`8/8` traps caught!) |
| **4. Validation & Envelope Negative Controls** | Call `generateYAxisSlotOp` on a `hasYAxis: false` machine or `|Y| + W/2 > yTravelHalfMm`; call `generateCPolarPolygonOp` with `AF >= stockOdMm` or `sides = 5`; call `generateSwissSubSpindleTransferOp` with `Z_partCut < chuckClearanceZMm` or `L_grip` overlapping parting blade | Throws deterministic `CamValidationError` / `RangeError` with zero silent clamping and `P-13 = 0` |
| **5. `K-08` & `E-02` Determinism + Unit Parity** | Run `postProcessMillTurnProgram` `3×` across all 3 dialects; switch UI `mm -> in -> um -> mm` on all 3 new mill-turn length inputs | `3×` SHA-256 `100%` byte-identical, LF-only (`0` `\r`), zero timestamps; UI round-trip drift `<= 1e-9 mm` (`0.000 µm`) |
| **6. `Q-01`, `Q-02`, `Q-04`, `P-18`, E2E & Layer 2** | Local Stryker on new mill-turn shards; `test:coverage`; `npm run verify`; `check-bundle-size.mjs`; Playwright `51/51`; Layer 2 `01`–`24` | Local Stryker `>= 70%` (`0` `RuntimeError`s); V8 lines `>= 92%` on new pure modules; `Q-04 < 11.8 s` (`0` warnings); App JS `<= 490,000 B` Target / `<= 495,000 B` Hard Cap, WASM **`4,633,543 B` (`+0 B`)**, `dist/sw.js <= 2,900 B`; Layer 2 **`107/107 PASS`**, Script `24` `4/4 PROVED_FAIL` (`0` hooks), **`0.0000%` drift on ALL `23/23` historical dirs (`01`–`23`)!** |

---

## 6. Risks, Unknowns, Zero-Conflict Track Decomposition & Proposed `ADR 033` Outline

### 6.1 Risks & Honest Unknowns (`Unverified — needs spike`)

1. **Dialect-Specific Live-Tooling & Sub-Spindle M-Codes on Future Owner Hardware (`Unverified — needs spike`):** Owner's physical CNC lathe/Swiss model remains `TODO-OWNER` in `OWNER-INPUTS.md` §2. All 3 mill-turn machine presets (`haas-st10y-millturn`, `fanuc-0itf-swiss-sub`, `linuxcnc-cy-millturn`) and all live-tool presets MUST carry `sourceTag: 'reference-default'` and mandatory `OR-08` dry-run/C-brake/Y-limit/sub-spindle-sync header warnings until replaced by owner calibration.
2. **Exact 2-vCPU CI Runtime of New Shards (`cam-millturn-cy` & `cam-millturn-post-backplot`) (`Unverified — needs spike`):** Projected `~14–22 min` and `~12–18 min` based on `cam-turning-core-a`/`b` (`~20–25 min`) and `interchange-3d-step-pmi` (`8.83 min`). Keeping `millturn-cy.ts <= 700 LOC` and `millturn-backplot.ts <= 450 LOC` ensures comfortable margin below `38.0 min`.
3. **Optional `F-02` `curveChordTolMm` Step 0 Check (`Unverified — needs spike`):** Only run read-only against cached `F-02` `25` `nearMiss` designs in Phase 21A Track A; if tightening `curveChordTolMm` (`1e-4 -> 2e-5 mm`) yields `0` net lifts or causes any regression or `> 5%` replay slowdown, keep `fusion-gallery-translator.ts` `100%` untouched!
4. **`P-18` Brotli Headroom Without Stage 0:** With `20,872 B` reserve (`479,128 B` vs `500,000 B`), Wave 21 targets **`<= 490,000 B`** (`~+5.5–8.0 KB` projected). Offloading `cam-turning-op-select` and `cam-millturn-machine-select` options to existing `shop-catalogs-v1.json::uiSelectOptions` + reusing `CamTurning*` DOM controls keeps `index-*.js` growth under `~+1 KB`. If `P-18` unexpectedly exceeds `490,000 B`, offload `MILLTURN_MACHINE_PRESETS` & `LIVE_TOOL_PRESETS` into `shop-catalogs-v1.json` (standby trim valve yielding `~-1.2 KB` Br11).

### 6.2 Zero-Conflict Wave 21 Track Decomposition (`Phase 21A [A ∩ B = ∅]` -> `Phase 21B Sole Integrator` -> `Stage Close`)

No Stage 0 is required (`+0 B` WASM freeze, `20,872 B` `P-18` reserve). **Phase 21A runs 2 provably disjoint tracks in parallel (`Track A ∩ Track B = ∅`, ZERO cross-track compile dependencies!):**

| Phase / Track | Branch | Strict Exclusive Writable Allowlist | Key Deliverable & Exit Gate |
| :--- | :--- | :--- | :--- |
| **Phase 21A — Track A** (`W21-Q01-RATCHET-AND-CORPUS-AUDIT`) | `feat/wave-21-track-a` | `packages/interchange/stryker.config.json`, `packages/cam/stryker.config.json`, `packages/kernel/tests/w11-group-q-tools.test.ts`, *(optional Step-0-gated only if `+1+` lift w/ `0` regressions)* `packages/kernel/src/bench/fusion-gallery-translator.ts` & `packages/kernel/tests/bench-fusion-remediation.test.ts`, `docs/handoffs/sessions/2026-12-08-wave-21-track-a.md` | Upward ratchets `interchange 48 -> 50%` & `cam 35 -> 36%` (`60/50/40/33/61/36`), `w11-group-q-tools.test.ts` PASS, optional read-only `F-02` `curveChordTolMm` spike (`0` edits to `occt-wasm-kernel.ts`!), `+0 B` App JS, `+0 B` WASM |
| **Phase 21A — Track B** (`W21-HEADLESS-MILLTURN-CY-SUBSPINDLE`) | `feat/wave-21-track-b` | **Strictly NEW files only:** `packages/cam/src/turning/{millturn-schema,millturn-cy,millturn-post,millturn-backplot}.ts`, `packages/cam/tests/turning/{millturn-cy,millturn-post-backplot,millturn-brep}.test.ts`, `docs/handoffs/sessions/2026-12-08-wave-21-track-b.md` *(NEVER touches `turning/index.ts`, `stryker.config.json`, or `vitest.stryker.config.ts`!)* | Complete pure-TS `H-07` Phase 2 C/Y-axis + Swiss sub-spindle engine, 3-dialect post, independent 8/8 FK back-plot, horology + industrial golden proofs, V8 `>= 92%` lines, local Stryker `>= 70%` (`0` `RuntimeError`s), `P-13 = 0`, `+0 B` App JS (not yet barreled) |
| **Phase 21B — Track C** (`W21-APP-INTEGRATION-AND-V1-10`, Sole Integrator) | `feat/wave-21-track-c` | `packages/cam/src/turning/index.ts`, `packages/cam/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/src/worker/{protocol,cad.worker}.ts`, `packages/app/src/ui/cam-panel.ts`, `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json`, `packages/app/e2e/{hover-help,w21-millturn-cy-subspindle}.spec.ts`, `packages/app/handson/scripts/24-w21-millturn-cy-subspindle.handson.ts`, `docs/handson/scripts/24-w21-millturn-cy-subspindle.md`, `docs/handson/goldens/24-w21-millturn-cy-subspindle/**`, `docs/manual/{README,01-*,07-*,08-*,formula-registry.json}`, `packages/app/tests/manual-science-audit.test.ts`, `docs/handoffs/sessions/2026-12-08-wave-21-track-c.md` | Wires barrel (`0` `TS2308`), expands `Q-01` `95 -> 97` shards (`107 -> 111` pure modules, `18` split files unchanged), wires `52 -> 52` Worker RPCs + contextual `cam-millturn-controls` (`0.0000%` drift on `01`–`23`), `OR-14` `688 -> 695` `100%`, mandatory two-pass refresh, `OR-18` `65 -> 67` `EQ-*` (`"1.10.0"`, `20/20` audit), `51/51` E2E, Layer 2 Script `24` (`4/4 PROVED_FAIL`, `107/107`), `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap, `+0 B` WASM |
| **Stage Close** (`chore/wave-21-close` -> `v1.10.0`) | `chore/wave-21-close` | Uniform `1.9.0 -> 1.10.0` `package.json`s + lockfile, `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/**`, `docs/handoffs/**`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/{INBOX,NEXT-CHAT}.md` | Full uncontended desktop `verify`, `Q-02`, live 2-vCPU CI `97/97` `Q-01` (`<= 38.0 min`, `6/6` floors `60/50/40/33/61/36`), live 3-OS `E-02`, fresh cached corpora (`X-03`/`F-02`/`X-05`), Layer 2 `107/107` (`01`–`24`), `bench --check-regression` vs `v1.9.0` (`e1d72ca`), Dual `@jay` + `@hamilton` Brief `H17` Sign-Off -> cut annotated tag **`v1.10.0`**! |

### 6.3 Proposed `ADR 033` Outline for Adams (`@adams`)

1. **Decision 1 — No Stage 0 & Strict `+0 B` WASM Freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `P-18 <= 490,000 B` Target / `<= 495,000 B` Hard Cap).**
2. **Decision 2 — Flagship Shop Vertical Selection: `H-07` Phase 2 Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM (`EQ-CAM-010`, `EQ-CAM-011`, `52 -> 52` Unchanged Worker RPCs, Contextual Zero-Drift UI Preserving `23/23` Historical Golden Dirs `01`–`23`).**
3. **Decision 3 — `Q-01` Variance-Safe Upward Floor Ratchets (`60 / 50 / 40 / 33 / 61 / 36`) & `95 -> 97`-Shard Pure-TS Fleet Expansion (`cam-millturn-cy`, `cam-millturn-post-backplot`, `111` Pure Modules, `18` Split Files Unchanged).**
4. **Decision 4 — Honest `+0 B` WASM External Corpus Plateau Lock (`X-05` Frozen at `982/1,000 = 98.20%` Under `ADR 021` §7; `F-02` Zero-Regression Guard `>= 1,692/1,725 = 98.09%` w/ Optional Step 0 Chord Check; `0` `occt-wasm-kernel.ts` Edits Protecting `P-07 = 452.251 ms`).**
5. **Decision 5 — `OR-18` Platform & Science Manual Sync (`65 -> 67` `EQ-*`, `"1.9.0" -> "1.10.0"`, `20/20` Live Audit) & Mandatory Dual `@jay` + `@hamilton` Brief `H17` Veto Gates.**
