# R21 — Wave 18 (`v1.7.0`) Research Specification: Flagship `H-07` / `G-09` 2-Axis Turning & Swiss-Type Lathe CAM (`81/25/6 -> 82/25/5`), Honest External Corpus Parity (`+0 B` WASM, `INFRA-WASM-3` Deferred), `Q-01` CI Margin & Upward `ADR 013` Floor Ratchets (`87 -> 89 -> 91` Shards), and `OR-18` Manual Sync (`60 -> 62` `EQ-*`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-06`
- **Target Release:** **Wave 18 (`v1.7.0`)** — branched cleanly off `origin/main` `7c548f7` (annotated tag **`v1.6.0`**, verified release code commit `dffa67e`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`REFERENCE-SPECS.md`](../architecture/REFERENCE-SPECS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(amended `81/25/6`)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 029`](../decisions/029-wave-17-v1-6-architecture.md), [`R20`](./R20-wave-17-v1-6-scope.md)
- **Coordination Dependency:** Pairs directly with Hamilton's (`@hamilton`) Wave 18 `P-18` headroom & metrology analysis (`docs/analysis/A14-wave-18-p18-headroom-and-v1-7-metrology.md`). At `v1.6.0` (`7c548f7` / `dffa67e`), **`P-18 = 488,933 B / 500,000 B`** (`11,067 B` reserve below immutable `500,000 B`, only **`1,067 B`** below `490,000 B` Target across strictly `3` `.js` assets: `cad.worker-DjOS2Jjr.js = 318,385 B`, `index-EtbaDuOa.js = 147,667 B`, `occt-wasm-DjDGCupl.js = 22,881 B`; **`4,625,179 B` WASM `occt-wasm@5.18.6-sjcad.2` remains strictly `+0 B` unchanged**; `dist/sw.js = 2,717 B < 5,000 B`). Because any UI-bearing flagship adds `~+4.0–6.5 KB` net Brotli `q=11` even after two-pass `collectUnifiedChunkCopyBlocks` refresh, Hamilton owns the binding **Stage 0 `P-18` Reclamation Verdict** and mandatory **Brief `H14` (`H14-T1..H14-T6`)** metrology veto gate.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`, **`wasm/**` (`occt-wasm@5.18.6-sjcad.2` = `4,625,179 B`, strictly `+0 B` WASM)**, `F02_MAX_VOL_REL_ERROR = 1e-5`, `healImportedShape` `(0, 1e-3]` `RangeError` lock, `00000754`'s `1e12 mm` C++ `BRepMesh` guard, `X-03 <= 1e-6`, `P-07 <= 500 ms` (`<= 475 ms` watch), `P-13 = 0`, `P-17 = 0`, `0` corpus CAD files in Git, and `0` PR CI network calls.

---

## 1. Executive Summary & Ground-Truth Baseline (`v1.6.0` `7c548f7` / `dffa67e`)

### 1.1 Verified `v1.6.0` Platform Baseline (Audited Directly on `/tmp/sjcad-plan-wave-18`)

| Dimension | Verified `v1.6.0` (`7c548f7` / `dffa67e`) Ground Truth | Headroom / Constraint |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`107 / 112` measured** — **`81 MUST-MATCH`** (`79 PASS`, `2 FAIL`: `F-02 97.57%`, `X-05 97.60%`) \| **`25 BEAT`** (`25 PASS`, `100%`) \| **`6 DECLARED-GAP`** (`A-04`, `A-09`, **`H-07`**, `X-04`, `X-12`, `C-11`); `75 verify \| 26 bench \| 11 report_only` | **`H-07` (`G-09`) is the SOLE remaining actionable software capability `DECLARED-GAP`** in the entire 112-metric registry! |
| **Bundle & WASM (`P-18`)** | App JS: **`488,933 B`** (`3` `.js` assets: `cad.worker 318,385 B`, `index 147,667 B`, `occt-wasm 22,881 B`); WASM: **`4,625,179 B`** (`occt-wasm@5.18.6-sjcad.2`); `dist/sw.js = 2,717 B` | `11,067 B` below immutable `500,000 B` (`1,067 B` below `490,000 B` Target); `+0 B` WASM locked |
| **Unit / E2E / Visual QA** | `1,101/1,101` Vitest (`187` files); `45/45` Playwright E2E; `91/91` Layer 2 (`01`–`20`, `maxDiff = 0.1150%`); `Q-02` `89.78%` headless / `94.06%` Tier-A; `Q-04` `10.52 s` (`517` files, `6` groups, `0` warnings) | `Q-04` has `1.28 s` margin below `11.8 s` trigger; `P-07 = 455.228 ms <= 475 ms` watch |
| **Mutation Testing (`Q-01`, Run `47598518083`)** | **`87 / 87` live 2-vCPU CI PASS (`100%`)**, `0` timeouts, `0` desktop fallbacks, `0` `RuntimeError`s, **`81,324` mutants**, `100` pure modules (`83` Phase 2A + `17` Phase 1), `16` split files; combined **`47.04%`** (`kernel 60.71%`, `interchange 47.28%`, `leather 41.06%`, `horology 33.27%`, `assembly 62.53%`, `cam 29.24%`) | `interchange-verify-laser` hit `45.30 min` Stryker / `45.58 min` total job; `interchange-verify-3d-comp` hit `42.33 min`; `.github/workflows/mutation.yml:584` still displays stale `"Merge 85 Shards"` |
| **External Corpora (`F-02` / `X-05` / `X-03`)** | `X-03 = 5/5` (`8.41903e-7`); `F-02 = 1,683 / 1,725` (**`97.57%`**, `42` misses, `0` crashes, `1e-5` locked); `X-05 = 976 / 1,000` (**`97.60%`**, `24` misses, `0` WASM crashes, `4` `60 s` TO, `0` leaks) | Only `11` remaining actionable `F-02` designs; `00000436` (`Piston`) is strictly `+1` model (`+0.10 pp`) |
| **Platform Manual (`OR-18`) & Worker RPCs** | **`60` `EQ-*`** (`platformVersion: "1.6.0"`, `16/16` `manual:audit`, `332,617 B` zero-CDN `manual.html`); **`52`** Worker RPC pairs (`protocol.ts`); `INBOX.md` empty | Highest `EQ-CAM-*` is `EQ-CAM-007`; highest `EQ-INT-*` is `EQ-INT-011` |

### 1.2 Executive Recommendation (One Clear Wave 18 Strategy)

**Decisive Primary Recommendation:** Execute **Wave 18 (`v1.7.0`)** strictly at **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.2` frozen at `4,625,179 B`), **`0` new npm dependencies**, and **`52 -> 52` unchanged Worker RPC pairs**, organized around **4 empirically verified pillars**:

1. **Pillar 1 — Flagship Capability: Candidate A — `H-07` / `G-09` 2-Axis Turning & Swiss-Type Lathe CAM (`@sjcad/cam`):**
   - **Empirical Elimination of Candidate B (`LeatherLayerStackV2` & Curvature-Compensated Stitching/Lacing):** Live codebase inspection proves **100% of Candidate B was ALREADY shipped in Wave 12 (`OR-17`, `v1.1.0`, `ADR 022`)** across `packages/leather/src/{materials/material-physics,patterns/{belt-sizing-engine,multi-layer-physics},dfm/leather-dfm,stitching/{catalog,generators,mating-parity,stitch-lace-dfm}}.ts`, `cad.worker.ts`, `leather-dfm-panel.ts`, `studio-drawer.ts`, `/knowledge/leather-knowledge-v1.json`, `EQ-LEATH-007..011`, and Layer 2 Script `15`. Candidate B is **disqualified as duplicate work**.
   - **Candidate A (`H-07` / `G-09` Turning CAM) beats Candidate C (`D-02` Phase 2 GD&T/Multi-Sheet PDF/Hole Tables)** for Wave 18 because Candidate A:
     1. **Closes the FINAL actionable software capability `DECLARED-GAP` in `ADR 011`** (`81/25/6 -> 82/25/5`, `108/112` measured, `76 verify | 26 bench | 10 report_only`; `G-09` CLOSED, leaving ONLY hardware/legal/external gaps `A-04`, `A-09`, `X-04`, `X-12`, `C-11`!), satisfying `ADR 011` §9's `H-07` `Review Trigger: Post-M7` while keeping `NORTH-STAR.md` **100% byte-identical** (identical precedent to Wave 17's `D-02` `Q3` promotion in `ADR 029`).
     2. **Completes SJ Cad's Horology & Industrial Machinery CAD-to-CAM loop** for axisymmetric turned parts (`stepped-arbor`, `watch-pinion`, `micro-screw`, `mainspring-barrel`, `watch-case` in `@sjcad/horology`, `MG-2` shafts/bushings, and leathercraft brass Chicago screws/rivets) via OD/ID roughing (`G71`), finish profiling (`G70`), grooving (`G75`), ISO 68-1 / NIHS 06-10 single-point threading (`G76`/`G32`/`G33`), Swiss guide-bushing Z-zone sequencing, parting, Haas/Fanuc/LinuxCNC lathe posts (`sourceTag: 'reference-default'` per `OR-08`), and independent 2-axis FK back-plot + radial stock gouge verification (`<= 1e-4 mm` horology / `<= 1e-3 mm` machining).
     3. **Achieves `100%` zero-overlap Phase 18A isolation** (`packages/cam/src/turning/**` — **0 existing files edited** in Track C!) and lifts **`@sjcad/cam`'s lowest-in-repo `Q-01` mutation score (`29.24%`)** via 4 dense pure-TS modules (`>= 65%` kill rate).
     4. Queues **Candidate C (`D-02` Phase 2: GD&T FCFs, Datum Triangles, Multi-Sheet PDF 1.4, Hole Tables)** cleanly as the #1 candidate for **Wave 19 (`v1.8.0`)**.
2. **Pillar 2 — External Corpus Parity (`F-02` & `X-05`) & Binding `INFRA-WASM-3` Verdict (`DEFER — STAY +0 B WASM`):**
   - **Defer `INFRA-WASM-3`:** `00000436` (`Piston`, 2 infinite cylindrical faces) recovers strictly **`+1` model (`+0.10 pp`, `97.60% -> 97.70%`)**, nowhere near `>= 98.0%`, while incurring an entire Emscripten WASM build/release cycle, `P-07` (`455.228 ms`) regression risk, and `00000754` `1e12 mm` guard risk. Defer `INFRA-WASM-3` until bundled with a high-value multi-feature C++ payload (e.g., `XCAFDoc_DimTolTool` for `X-04` + `BRepBndLib::AddOptimal`).
   - **Honest `+0 B` WASM Wave 18 Targets (Zero Tolerance Weakening):**
     - `F-02` (`1e-5` locked; `11` remaining actionable designs out of `42` misses): **Committed `>= 97.74%` (`>= 1,686 / 1,725`, `+3..+6`)**; **Stretch `>= 97.97%` (`>= 1,690 / 1,725`)** via PCA coplanar plane fallback (`92354`/`120872`) and ruled-loft/frustum inward-taper fallback when `draftPrismShape` fails/inverts (`57032`/`115524`/`132907`/`143869`/`23364`/`61007` — `Unverified — needs spike`).
     - `X-05` (`<= 1e-3 mm` & `60 s` locked; `17` remaining invalid solids): **Committed `>= 97.60%` (`>= 976 / 1,000`, `0` regressions, `0` WASM crashes, `0` leaks)**; **Stretch `>= 97.80%` (`>= 978 / 1,000`)** via bounded Stage 5b per-shell wire/pcurve healing (`Unverified — needs spike`).
3. **Pillar 3 — `Q-01` CI Margin (`87 -> 89 -> 91` Shards), `summarize` Job-Name Fix & Variance-Safe Upward `ADR 013` Floor Ratchets:**
   - Split `interchange-verify-laser` (`45.30 min` Stryker) at verified `@parseDxfCutGeometry` (`L539/L541`, `16 -> 17` split files) and `interchange-verify-3d-comp` (`42.33 min`) at clean file boundaries (`mesh-3dp-verifier.ts,certificate.ts` vs `coupon-generator.ts,material-compensation.ts`) -> **`89` shards** in Phase 18A -> **`91` shards / `104` pure modules** post-Phase 18B (adding `cam-turning-core` & `cam-turning-post-backplot`), fixing stale `.github/workflows/mutation.yml:584` `"Merge 85 Shards"` -> `"Merge 89 Shards"` -> `"Merge 91 Shards"` with a permanent unit guard in `w11-group-q-tools.test.ts`.
   - Ratchet `stryker.config.json::thresholds.break` strictly upward with **`>= 1.5–2.2 pp` safe CI variance margin** below live `dffa67e` scores: **`kernel 58->59%`, `interchange 36->45%`, `leather 36->39%`, `horology 33% (HOLD)`, `assembly 59->61%`, `cam 25->27%`** (with post-18B `@sjcad/cam` upside toward `28–29%` in Wave 19).
4. **Pillar 4 — `OR-18` Platform & Science Manual Sync (`60 -> 62` `EQ-*`, `"1.6.0" -> "1.7.0"`, `+0 B` `P-18`):**
   - Append collision-free **`EQ-CAM-008`** and **`EQ-CAM-009`**, update Chapters `00`/`01`/`05`/`07`/`08`, and expand `manual-science-audit.test.ts` to **`17 / 17`**.

---

## 2. Pillar 1 — Flagship Candidate Trade-Off (`v1.7.0`)

### 2.1 Empirical Audit of Candidate B (`OR-17` Leathercraft — Already Shipped!)

Before scoring candidates, every file in `packages/leather/src/**`, `docs/knowledge/**`, `packages/app/src/worker/cad.worker.ts`, `packages/app/src/ui/{leather-dfm-panel,studio-drawer}.ts`, and `docs/manual/formula-registry.json` was directly inspected on `/tmp/sjcad-plan-wave-18`:

| `docs/knowledge/**` / `OR-17` Requirement | Live Codebase Status (`v1.6.0` `7c548f7`) | Verified File & Export Evidence |
| :--- | :---: | :--- |
| `LeatherLayerStackV2` ordered Z-stack, dissimilar-modulus neutral axis $k_{\text{eff}}$, bimetallic curl, curved lamination (`1.8%` buckle threshold), raised *bombé* drape expansion, drop-in liner negative ease, beveled backer, *remborde* notch | **ALREADY SHIPPED (`Wave 12`, `v1.1.0`)** | `packages/leather/src/patterns/multi-layer-physics.ts` (`983 LOC`, `8` exports: `computeDissimilarNeutralAxis`, `computeCurvedLaminationKinematics`, `computeBombeDrapeExpansion`, `generateBombeLongitudinalProfile`, `computeDropInLinerNegativeEase`, `computeHardwareBackerPatch`, `computeRembordeCornerNotch`) |
| Global `D1`–`D4` belt sizing, thick-stack compensation, contoured frustum blank | **ALREADY SHIPPED (`Wave 12`, `v1.1.0`)** | `packages/leather/src/patterns/belt-sizing-engine.ts` (`764 LOC`, `13` exports) |
| ISO 15115 / FTC hide catalog + 10-domain technical liners/cores + `DFM-L01..L12` | **ALREADY SHIPPED (`Wave 12`, `v1.1.0`)** | `packages/leather/src/materials/material-physics.ts` (`346 LOC`), `packages/leather/src/dfm/leather-dfm.ts` (`775 LOC`, `ALL_LEATHER_DFM_RULES`, `validateLeatherStackDFM`) |
| Typed `ThreadSpec`/`LaceSpec` (7 sizing systems + 316L stainless), all 11 lacing patterns w/ curvature compensation, Box-X, Quilting, Mystery Braid, Turk's Head, Mating-Seam Integer Parity (`N_A === N_B`), 3D Darboux sweeping, `DFM-ST-01..07`, spiral lace-disc nesting & BOM | **ALREADY SHIPPED (`Wave 12`, `v1.1.0`)** | `packages/leather/src/stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts` (`4,231 LOC` total; `generateLacingPath`, `generateStructuralTack`, `generateQuiltingGrid`, `generateMysteryBraidBlank`, `generateTurksHeadGeometry`, `solveMatingSeamParity`, `generate3DStitchCurves`, `generate3DLaceRibbonPaths`, `validateStitchAndLaceFeature`, `computeSpiralLaceDiscRadius`, `computeStitchLaceBom`) |
| App Worker + UI + `OR-18` Manual + `Q-01` + Layer 2 Script `15` | **ALREADY SHIPPED (`Wave 12`, `v1.1.0`)** | Wired in `cad.worker.ts`, `leather-dfm-panel.ts` (`489 LOC`), `studio-drawer.ts`, `/knowledge/leather-knowledge-v1.json`, `EQ-LEATH-007..EQ-LEATH-011`, `Q-01` `50.45%–75.00%` across all `8` modules, Layer 2 Script `15` |

**Conclusion:** Candidate B is **100% already implemented and verified in production (`v1.1.0`–`v1.6.0`)**. Re-building it in Wave 18 would be pure duplication and is formally **Disqualified**.

### 2.2 Weighted Candidate Evaluation Matrix (`+0 B` WASM, `0` New npm Deps)

Scoring scale: `1` (weak) to `5` (decisive), weighted across SJ Cad's 5 Wave 18 planning axes:

| Criterion (Weight) | **Candidate A: `H-07` / `G-09` 2-Axis Turning & Swiss-Type Lathe CAM** | **Candidate B: `OR-17` `LeatherLayerStackV2` & Curvature Stitching/Lacing** | **Candidate C: `D-02` Phase 2 (ISO 1101 GD&T FCFs, Datums, Multi-Sheet PDF, Hole Tables)** |
| :--- | :--- | :--- | :--- |
| **Daily-Shop ROI Across Owner Verticals** (`25%`) | **3.5 / 5** — Transformative for **#3 Horology** (arbors, pinions, micro-screws, barrels, cases) & high for **#2 Machinery** (`MG-2` shafts/bushings) + leather brass rivets/Chicago screws; **caveat:** `OWNER-INPUTS.md` §2 lists `0` physical lathes in 6-month shop inventory -> mandatory `reference-default` (`OR-08`) warnings | **0 / 5** *(Disqualified — already shipped in `v1.1.0` Wave 12!)* | **4.8 / 5** — High across **ALL 3** verticals: multi-sheet 1:1 PDF for long belts/wallets (**#1 Leather**), Hole Coordinate Tables for owner's actual Bridgeport DRO (**#2 Machinery** `MG-3`), and GD&T FCFs for jewel plates/bearings (**#3 Horology** / `MG-2`) |
| **Scorecard & `ADR 011` Gap Closure** (`25%`) | **5.0 / 5** — **Promotes `H-07` (`G-09`) `DECLARED-GAP -> MUST-MATCH`** (`81/25/6 -> 82/25/5`, **`108/112` measured**, `80/82` Parity + `25/25` Lead). Closes the **FINAL actionable software capability gap** in `ADR 011`! | **0 / 5** *(Already closed in Wave 12)* | **1.5 / 5** — Closes **`0` `DECLARED-GAP` metrics** (`D-02` already promoted & `PASS` in Wave 17 `v1.6.0`; stays `81/25/6`) |
| **`P-18` JS & WASM Footprint** (`15%`) | **3.5 / 5** — `+0 B` WASM (`projectShapeHlr` + `getFaceSurfaceData` already in `5.18.6-sjcad.2`), `0` npm deps, `52 -> 52` RPCs; est. `~+5.8–8.5 KB` gross / `~+4.0–6.2 KB` net Br11 (`cad.worker` + collapsed `<details>` in `CamPanel`) | N/A | **4.2 / 5** — `+0 B` WASM, `0` npm deps, `52 -> 52` RPCs; est. `~+3.8–5.8 KB` gross / `~+2.8–4.5 KB` net Br11 (`@sjcad/interchange` + `MachineryPanel`) |
| **`Q-01` Purity & Mutation Lift** (`15%`) | **5.0 / 5** — `4` pure-TS turning modules (`>= 65%` kill rate) land directly in **`@sjcad/cam` (lowest package in repo at `29.24%`!)**, lifting `@sjcad/cam` meaningfully while keeping `2` clean `< 22 min` shards | N/A | **3.5 / 5** — Adds pure-TS code to `@sjcad/interchange` (already `47.28%` after Wave 17); editing `technical-drawing-layout.ts` (`1,321 LOC`, `33.25 min` on CI) risks pushing `interchange-2d-drawing-layout` near `45 min` unless isolated cleanly |
| **Disjoint Wave Parallelism & Golden Safety** (`20%`) | **5.0 / 5** — **`0` existing files touched in Phase 18A** (`packages/cam/src/turning/**` brand-new!); `A ∩ B = A ∩ C = B ∩ C = ∅` guaranteed; `20/20` historical Layer 2 golden dirs `0.0000%` untouched (`cam-turning-details` collapsed at bottom of `CamPanel`) | N/A | **3.5 / 5** — Must modify Wave 17's `pdf-writer.ts` (multi-page `/Kids`), `technical-drawing-schema.ts`, `technical-drawing-layout.ts`, and `technical-drawing-brep.ts` |
| **Weighted Total** | **`4.40 / 5.00` — RECOMMENDED WINNER (`Wave 18` Flagship)** | **`0.00 / 5.00` — DISQUALIFIED (Already Shipped)** | **`3.43 / 5.00` — #2 Runner-Up (Queue for `Wave 19` `v1.8.0`)** |

### 2.3 Governance Check: `NORTH-STAR.md` Immutability & Owner `Q4` / `ADR 011` Promotion Path

- **`docs/architecture/NORTH-STAR.md` remains 100% BYTE-IDENTICAL:** `NORTH-STAR.md` §1 explicitly mandates watch arbors, pinions, barrels, screws, and industrial shafts/bearings, and §3 mandates native in-browser CAM targeting Haas, Fanuc, and LinuxCNC. Adding 2-axis turning (`G18` XZ lathe cycles) is strictly additive inside `@sjcad/cam` and requires **zero edits** to `NORTH-STAR.md`.
- **Owner `Q4` (`G-09`) History & Exact Precedent:** In `R6` (2026-11-23), the owner deferred both `Q3` (`D-02` / `G-08` dimensioned 2D drawings) and `Q4` (`H-07` / `G-09` turning/Swiss CAM) to `DECLARED-GAP` during initial `M0`–`M7` execution, with `ADR 011` §9 explicitly recording **`H-07 | Review Trigger: Post-M7`**. Following the exact `ADR 029` Wave 17 `D-02` promotion precedent:
  1. Promote `H-07` in `packages/kernel/src/bench/metric-registry.ts` (`L947-961`) from `tier: 'DECLARED_GAP'`, `gate: 'report_only'` to **`tier: 'MUST_MATCH'`, `gate: 'verify'`, `unit: 'mm'`, `comparator: 'lte'`, `target: 1e-4`**, `targetSummary: 'OD/ID rough (G71), finish (G70), groove/part (G75), single-point thread (G76/G32), Swiss Z-zone; FK back-plot tip error <= 1e-4 mm (horology) / 1e-3 mm (machining), 0 gouges, 6/6 chuck safety, K-08 identical'`, `milestone: 'Wave 18'` (removing `gapReason`).
  2. Update `packages/kernel/tests/bench-registry.test.ts` and `packages/kernel/scripts/run-benchmarks.mjs` (`HIGHLIGHTED_SUMMARY_METRICS` += `'H-07'`): **`82 MUST-MATCH | 25 BEAT | 5 DECLARED-GAP`** (`76 verify | 26 bench | 10 report_only`, `112` total, lifting measured coverage to **`108 / 112`**).
  3. Amend `ADR 011` §1/§2/§8/§9 during Stage Close (`chore/wave-18-close`).
  4. **Mandatory `OR-08` Honesty Guard:** Because `OWNER-INPUTS.md` §2 lists no physical lathe yet, all shipped turning machine presets (`haas-st10-lathe`, `fanuc-0itf-swiss`, `linuxcnc-15l-lathe`) MUST carry `sourceTag: 'reference-default'` and emit explicit dry-run / chuck-jaw clearance warnings in every posted NC program header and UI banner.

---

## 3. Exact Headless Kernel & Data Contracts (`H-07` Turning & Swiss-Type 2-Axis Lathe CAM)

### 3.1 Strict ADR 012 Modular Package Layout (`@sjcad/cam`, `+0 B` WASM, `0` New npm Deps)

All 6 brand-new files live strictly under **`packages/cam/src/turning/`** (`0` DOM/Three.js/browser imports; `0` existing files modified during Phase 18A -> **`A ∩ C = B ∩ C = ∅`**):

| File Path | Pure-TS (`Q-01`)? | Est. LOC | Responsibility |
| :--- | :---: | :---: | :--- |
| `packages/cam/src/turning/turning-schema.ts` *(New)* | **YES** (`100%` pure-TS) | `~240` | `TurningAxisConvention` (`Z` spindle axis, `X = 2R` diametral / `X = R` radial), `TurningToolInsertSpec` (ISO 1832 nose radius `r_n`, tip quadrant `Q ∈ {1..8}`, approach/lead angles, groove/parting blade width, 60° thread insert), `TurningStockSpec` (`odMm`, `idMm`, `lengthMm`, `chuckZMm`, `guideBushingMode`), `TurningOperationSpec` (`od-rough`, `od-finish`, `id-bore-rough`, `id-bore-finish`, `face`, `od-groove`, `parting`, `od-thread`, `id-thread`), `TurningMove` IR (`G00`/`G01`/`G02`/`G03` XZ + `G76`/`G32` thread + `G96`/`G97`/`G50` + `G99`/`G98`), `TurningProgram`, strict `CamValidationError` validators (`EQ-CAM-008`) |
| `packages/cam/src/turning/turning-2axis.ts` *(New)* | **YES** (`100%` pure-TS) | `~440` | Exact CSS speed/clamp solver (`G96`/`G50`), ISO 1832 Tool Nose Radius Compensation (`TNR` virtual-tip tangent offset across tapers & fillets), monotone 2D radial profile slicing for `face`/`od-rough`/`id-bore-rough` (`Z`-axial passes w/ finish allowance `u_x`, `u_z`, chip-break retract, non-monotone undercut guard), `od-finish`/`id-bore-finish` analytic arc-preserving contour passes, `od-groove` & `parting` peck-plunge + chamfer relief cycles, ISO 68-1 / NIHS 06-10 / UTS 60° constant-chip-area multi-pass threading schedule ($d_k = H_1\sqrt{k/N}$, `29.5°` modified flank infeed + spring passes), and Swiss sliding-headstock guide-bushing Z-zone segmenter (`L_zone <= 3 * D_stock`) (`EQ-CAM-008`) |
| `packages/cam/src/turning/turning-post.ts` *(New)* | **YES** (`100%` pure-TS) | `~280` | Deterministic `K-08` LF-only 3-dialect Lathe Post-Processor targeting **`haas-lathe`** (`Haas ST-10/TL-1 NGC`, `G18 G21/G20 G40 G80 G99`, `G50 S_max`, `G96 S_vc M03`, `G71`/`G70`/`G75`/`G76` or expanded linear/arc moves, diameter mode `X = 2R`), **`fanuc-lathe`** (`Fanuc 0i-TF / Citizen Cincom Swiss`, `T0101` 4-digit tool+offset, `G28 U0 W0` safe retract, two-line `G76` / `G32` sync threading), and **`linuxcnc-lathe`** (`LinuxCNC / Tormach 15L Slant-PRO`, explicit `G7` diameter / `G8` radius mode, `G76 P_pitch Z_end I_peak J_init R_deg K_full H_spring` / `G33` spindle-sync) (`EQ-CAM-009`) |
| `packages/cam/src/turning/turning-backplot.ts` *(New)* | **YES** (`100%` pure-TS) | `~310` | Independent G-code parser & 2-axis `XZ` Forward-Kinematic Back-Plot Verifier (zero shared emitter helpers!): decodes `G7`/`G8` diameter-vs-radius mode, `G20`/`G21` scaling, `G18` `G02`/`G03` `I`/`K` arc centers, `G96`/`G50` spindle safety, `G76`/`G32`/`G33` thread pitch & depth sync; computes exact tip error `<= 1e-4 mm` (horology) / `<= 1e-3 mm` (machining) & arc radius error `<= 1e-4 mm`; runs exact 2D radial stock envelope gouge verifier (`0` finish-profile gouges `> tol`!) & `6/6` chuck/collet/guide-bushing safety interlocks (`EQ-CAM-009`) |
| `packages/cam/src/turning/turning-profile-brep.ts` *(New)* | No (uses `BRepKernel` port) | `~220` | Thin `BRepKernel` axisymmetric silhouette extractor (`+0 B` WASM!): inspects `getFaceDescriptors` + `getFaceSurfaceData` (exact analytic cylinders, cones, planes, tori, spheres) + `projectShapeHlr` (`XZ` side view looking along `+Y` with `xAxis = [1,0,0]`, `viewDirection = [0,1,0]`) to extract exact `R(Z) >= 0` outer OD meridian (`TurningProfileSegment[]`) & inner ID bore profile (checking rotational symmetry / axis alignment around `Z` or `X` spindle axis, releasing all temp shapes in `try/finally`, `P-13 = 0`) |
| `packages/cam/src/turning/index.ts` *(New)* | Barrel | `~15` | Re-exports all 5 turning modules cleanly (`0` `TS2308`); wired into `packages/cam/src/index.ts` in Phase 18B Track D |

### 3.2 Exact TypeScript Data Contracts (`packages/cam/src/turning/turning-schema.ts`)

```ts
import type { PrecisionProfileId, Vec2 } from '@sjcad/kernel';
import type { CamCoolantMode, CamMaterialPresetId, CamSourceTag } from '../library/tool-library.js';
import type { CamWcsOffset } from '../ir/cam-ir.js';

export type TurningDialectId = 'haas-lathe' | 'fanuc-lathe' | 'linuxcnc-lathe';
export type TurningCoordinateMode = 'diameter' | 'radius'; // G7 (X=2R) vs G8 (X=R)
export type TurningMachineStyle = 'conventional-chuck' | 'swiss-guide-bushing';

export type TurningOperationKind =
  | 'turn-face'
  | 'turn-od-rough'
  | 'turn-od-finish'
  | 'turn-id-rough'
  | 'turn-id-finish'
  | 'turn-od-groove'
  | 'turn-od-thread'
  | 'turn-parting';

/** ISO 1832 virtual-tip orientation quadrant (1..8) for Tool Nose Radius Compensation (TNR). */
export type TurningTipQuadrant = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface TurningToolSpec {
  readonly id: string;
  readonly name: string;
  readonly toolNumber: number;        // e.g. 1 -> T0101
  readonly offsetRegister: number;    // e.g. 1 -> T0101
  readonly kind: 'od-turn' | 'id-bore' | 'groove' | 'thread-60deg' | 'parting';
  readonly noseRadiusMm: number;      // e.g. 0.4 mm (machining), 0.05-0.1 mm (horology)
  readonly tipQuadrant: TurningTipQuadrant; // 3 = standard OD right-hand, 2 = ID bore
  readonly leadAngleDeg: number;      // cutting edge angle (e.g. 95 deg CNMG, 93 deg DCMT)
  readonly bladeWidthMm?: number | undefined; // > 0 for groove & parting tools
  readonly minBoreDiameterMm?: number | undefined; // > 0 for ID boring bars
  readonly maxCutDepthMm: number;
  readonly sourceTag: CamSourceTag;
}

/** Exact 2D meridian profile segment in canonical lathe (R >= 0, Z) mm coordinates. */
export type TurningProfileSegment =
  | { readonly kind: 'line'; readonly r0Mm: number; readonly z0Mm: number; readonly r1Mm: number; readonly z1Mm: number }
  | {
      readonly kind: 'arc';
      readonly r0Mm: number;
      readonly z0Mm: number;
      readonly r1Mm: number;
      readonly z1Mm: number;
      readonly centerRMm: number;
      readonly centerZMm: number;
      readonly radiusMm: number;
      readonly cwInXZ: boolean; // G02 (CW) vs G03 (CCW) in G18 XZ plane
    };

export interface TurningProfile2D {
  readonly odSegments: readonly TurningProfileSegment[]; // ordered front-to-back (+Z -> -Z)
  readonly idSegments: readonly TurningProfileSegment[]; // optional bore segments
  readonly zFrontMm: number;   // typically 0.0 mm (part face datum)
  readonly zBackMm: number;    // typically -partLengthMm (< 0)
  readonly maxOdMm: number;
  readonly minIdMm: number;
}

export interface TurningStockSpec {
  readonly stockOdMm: number;
  readonly stockIdMm?: number | undefined; // 0 for solid bar stock
  readonly stockLengthMm: number;
  readonly frontFaceAllowanceMm: number;   // stock ahead of Z=0 (e.g. 0.5 mm)
  readonly chuckClearanceZMm: number;      // forbidden jaw/collet plane (Z < chuckClearanceZMm is COLLISION!)
  readonly machineStyle: TurningMachineStyle;
  readonly guideBushingMaxStickoutRatio?: number | undefined; // default 3.0 (L <= 3*D for Swiss arbors)
  readonly materialId: CamMaterialPresetId;
  readonly sourceTag: CamSourceTag;
}

export interface TurningThreadSpec {
  readonly designation: string;           // e.g. 'M6x1.0', 'S0.9x0.225 (NIHS 06-10)'
  readonly majorDiameterMm: number;
  readonly pitchMm: number;               // P > 0
  readonly zStartMm: number;
  readonly zEndMm: number;
  readonly threadDepthMm?: number | undefined; // default 0.61343 * pitchMm (ISO 68-1 60 deg H1)
  readonly passCount?: number | undefined;     // default derived from maxFirstPassDepthMm
  readonly springPassCount?: number | undefined; // default 2
  readonly infeedAngleDeg?: number | undefined;  // default 29.5 deg modified flank
  readonly leadInMm?: number | undefined;        // default 2.5 * pitchMm
}

export interface TurningMove {
  readonly kind: 'comment' | 'spindle-css' | 'spindle-rpm' | 'spindle-off' | 'coolant' | 'tool-change' | 'rapid' | 'linear' | 'arc-cw' | 'arc-ccw' | 'thread-pass';
  readonly rMm?: number | undefined;      // ALWAYS canonical radius R >= 0 internally; post emits X=2R in G7!
  readonly zMm?: number | undefined;
  readonly centerOffsetRMm?: number | undefined; // incremental I (radial) from start to center
  readonly centerOffsetZMm?: number | undefined; // incremental K (axial) from start to center
  readonly feedMmPerRev?: number | undefined;    // G99 mm/rev
  readonly surfaceSpeedMPerMin?: number | undefined; // G96 Vc
  readonly maxRpmClamp?: number | undefined;     // G50 S_max
  readonly rpm?: number | undefined;             // G97 fixed RPM (mandatory for G76/G32 threading!)
  readonly pitchMm?: number | undefined;         // synchronized thread pitch
  readonly role?: 'approach' | 'rough' | 'finish' | 'groove' | 'thread' | 'parting' | 'retract' | 'chamfer' | undefined;
  readonly text?: string | undefined;
}

export interface TurningProgram {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset: CamWcsOffset;
  readonly stock: TurningStockSpec;
  readonly profile: TurningProfile2D;
  readonly operations: readonly TurningOperationResult[];
  readonly totalEstimatedTimeSec: number;
  readonly swissZoneCount: number;
  readonly warnings: readonly string[];
}
```

### 3.3 Worker RPC (`52 -> 52` Unchanged!), Undo/Redo, UI Mount & Layer 2 Golden Contract

- **Worker RPCs (`packages/app/src/worker/protocol.ts` — ZERO New RPC Pairs, `52 -> 52`!):**
  - Extend `CamUiStrategyId` with `'turn-od-rough' | 'turn-od-finish' | 'turn-od-groove' | 'turn-od-thread' | 'turn-parting' | 'turn-swiss-complete'`.
  - Add optional `readonly turning?: TurningUiRequestParams | undefined` on `CamGenerateRequestParams` (`protocol.ts:1023`). When omitted, all existing milling strategies behave `100%` identically.
  - Extend `PostDialectId` (or add optional `readonly turningDialect?: TurningDialectId | undefined` on `CamPostRequestParams`, `protocol.ts:1084`) with `'haas-lathe' | 'fanuc-lathe' | 'linuxcnc-lathe'`, returning standard `CamPostResultPayload` (with independent 2-axis turning FK `backPlot` metrics and `6/6` chuck/collet safety checks).
  - Toolpath preview renders over the **existing** `CamToolpathOverlayPayload` (`Float32Array` zero-copy `Transferable`, mapping lathe `(R, Z)` to canonical 3D `(X = R, Y = 0, Z = Z)` on the active revolved part in Three.js viewport — `P-13 = 0`, `P-17 = 0`!).
- **Undo/Redo Determinism:** Turning CAM toolpaths and NC posts are strictly read-only projections over the active `DocumentSession` solid (or `HorologyPanel`'s active `stepped-arbor` / `micro-screw`), mutating zero B-Rep document history (`F-07`/`F-08` preserved).
- **UI Mount (`packages/app/src/ui/cam-panel.ts` — `20/20` Historical Layer 2 Golden Dirs `0.0000%` Untouched!):**
  - Externalize all new turning strategies, turning tools, and lathe dialects into `packages/app/public/knowledge/shop-catalogs-v1.json::uiSelectOptions` (`+0 B` App JS!).
  - Mount a compact collapsed-by-default `<details data-testid="cam-turning-details">` section at the bottom of `CamPanel`'s `Setup & Toolpaths` pane (`stockOdMm`, `chuckClearanceZMm`, `machineStyle` [`Conventional Chuck` / `Swiss Guide-Bushing`], `threadPitchMm`, `grooveWidthMm`, `cssMPerMin`, `maxRpmG50`, `Generate Turning Program (H-07)` button — full `mm`/`µm`/`in` `0.000 µm` round-trip parity!).
  - Register every new interactive `data-testid` lexicographically in `packages/app/public/knowledge/hover-help-v1.json` (`OR-14` `100%` static + live-DOM, `0` orphans).
  - Execute mandatory two-pass `collectUnifiedChunkCopyBlocks` refresh (`knowledge-pack-vite-plugin.ts`); **single-pass refresh remains strictly banned**.

---

## 4. Standards, Algorithms & Machine Specifications

### 4.1 Governing Turning & Swiss-Type Mathematical Specifications (`EQ-CAM-008` & `EQ-CAM-009`)

1. **Constant Surface Speed (`G96`) with Mandatory Spindle Clamp (`G50` / `G92`) (`EQ-CAM-008`):**
   - For cutting speed $V_c$ (`m/min`), instantaneous cut diameter $D = 2R > 0$ (`mm`), and spindle speed clamp $N_{\max}$ (`rpm`):
     $$N(D) = \min\!\left(N_{\max},\;\frac{1000\,V_c}{\pi D}\right), \qquad F_{\text{min}}(D) = N(D)\cdot f_{\text{rev}}$$
   - **Mandatory Safety Invariant:** Every `G96` block MUST be preceded by `G50 S<N_max>` (Haas/Fanuc) or `G96 D<N_max> S<V_c>` (LinuxCNC), AND every single-point threading pass MUST switch to fixed RPM `G97 S<N_thread>` (CSS `G96` is strictly forbidden during threading because changing RPM desynchronizes spindle encoder pitch!).
2. **ISO 1832 Tool Nose Radius Compensation (`TNR`, Virtual Tip `Q ∈ {1..8}`) (`EQ-CAM-008`):**
   - On a right-hand OD tool (`Q = 3`) with nose radius $r_n > 0$, the programmed virtual tip $(R_v, Z_v)$ sits at the intersection of the horizontal and vertical tangents to the nose arc, offset from the nose center $(R_c, Z_c)$ by $(-r_n, -r_n)$.
   - Along an angled chamfer/taper with outward normal $\mathbf{n} = (\cos\alpha, \sin\alpha)$ ($\alpha = 0$ on cylinder OD, $\alpha = \pi/2$ on front face):
     $$R_{\text{prog}} = R_{\text{part}} + r_n(\cos\alpha - 1), \qquad Z_{\text{prog}} = Z_{\text{part}} + r_n(\sin\alpha - 1)$$
     Checking limits: on a pure cylinder ($\alpha = 0$), $\Delta R = 0, \Delta Z = -r_n$; on a pure face ($\alpha = \pi/2$), $\Delta R = -r_n, \Delta Z = 0$; on a $45^\circ$ chamfer ($\alpha = \pi/4$), $\Delta R = \Delta Z = r_n(\tfrac{\sqrt{2}}{2} - 1) \approx -0.292893\,r_n$ — eliminating the classic `~0.293 * r_n` taper/fillet overcut error!
   - On concave/convex `G18` XZ fillets of radius $R_f$, the nose-center arc radius adjusts analytically to $R_f + r_n$ (convex OD) or $R_f - r_n$ (concave shoulder, throwing `CamValidationError('INVALID_TOOL_GEOMETRY')` if $R_f < r_n - 10^{-6}$!).
3. **ISO 68-1 / NIHS 06-10 / UTS 60° Constant-Chip-Area Multi-Pass Threading (`EQ-CAM-008`):**
   - Fundamental triangle height $H = \frac{\sqrt{3}}{2}\,P \approx 0.8660254\,P$; ISO 68-1 external thread height $H_1 = \frac{5}{8}H \approx 0.5412659\,P$ (practical crest-to-root external cut depth $h_{\text{ext}} = \frac{17}{24}H \approx 0.6134347\,P$, customizable via `threadDepthMm` for NIHS 06-10 miniature watch screws e.g. `S0.9 × 0.225 mm`!).
   - To keep cross-sectional chip area $A_k = \text{const}$ across $N$ roughing passes (preventing micro-tool deflection and chatter on slender watch screws), cumulative radial depth on pass $k \in \{1,\dots,N\}$ is:
     $$d_k = h_{\text{ext}}\sqrt{\frac{k}{N}}, \qquad \Delta A_k = (d_k^2 - d_{k-1}^2)\tan(30^\circ) = \frac{h_{\text{ext}}^2 \tan 30^\circ}{N} = \text{const}$$
   - Modified flank infeed ($\beta = 29.5^\circ$): axial Z shift per pass $\Delta z_k = d_k \tan(\beta)$, followed by $N_{\text{spring}} \ge 2$ zero-infeed spring passes at $d = h_{\text{ext}}$.
4. **Swiss-Type Sliding-Headstock Guide-Bushing Z-Zone Sequencing (`EQ-CAM-008`):**
   - For slender horology arbors ($L / D_{\text{stock}} > 3$, e.g. `Ø1.6 mm × 14.0 mm`, $L/D = 8.75$), roughing the entire part at full stickout deflects the bar ($\delta \propto L^3 / D^4$).
   - When `machineStyle === 'swiss-guide-bushing'`, `turning-2axis.ts` partitions `[zBackMm, 0]` into sequential axial Z-zones of length $\Delta Z_j \le \min(3\,D_{\text{stock}},\,L_{\text{rem}})$ working front-to-back (`Z = 0 -> zBackMm`), completing OD rough -> finish -> groove -> thread within each supported zone before advancing the bar past the guide bushing, ending with `G75` chamfered parting-off!
5. **Lathe Post Dialects & Independent 2-Axis FK Back-Plot (`EQ-CAM-009`):**
   - **Haas NGC Lathe (`haas-lathe`, `reference-default`):** `%`, `O<num>`, `G18 G21/G20 G40 G80 G99`, `T0101`, `G50 S<max>`, `G96 S<Vc> M03`, diameter `X = 2R`, `G02`/`G03` `I` (radial incremental) `K` (axial incremental), `G97` + `G76`/`G32` threading, `G53 G00 X0. Z0.`, `M30`.
   - **Fanuc 0i-TF / Citizen Swiss (`fanuc-lathe`, `reference-default`):** `%`, `O<num>`, `G18 G21/G20 G40 G99`, `T0101`, `G50 S<max>`, `G96 S<Vc> M03`, `G28 U0. W0.` safe retract, `G97` + two-line `G76` / `G32`, `M30`.
   - **LinuxCNC / Tormach 15L Slant-PRO (`linuxcnc-lathe`, `reference-default`):** Explicit **`G7`** (diameter mode) or **`G8`** (radius mode), `G18 G21/G20 G40 G90 G95`, `G96 D<max> S<Vc> M3`, `G53 G0 X0 Z0`, `G97` + `G33 K<pitch>` synchronized threading, `M30`.
   - **Independent Back-Plot (`turning-backplot.ts`) `6/6` Safety Interlocks:** (1) `hasG18PlaneAndSafeStartup`, (2) `hasExplicitUnitAndDiaRadMode`, (3) `hasG50SpindleClampBeforeCss`, (4) `hasFixedRpmDuringThreading` (`G97` active on every `G32`/`G33`/`G76`!), (5) `hasZeroChuckJawCollisions` (every rapid/feed $Z \ge Z_{\text{chuckClearance}} - 10^{-4}$), and (6) `hasCleanProgramEndAndRetract`.

---

## 5. Pillar 2 — External Corpus Parity (`F-02` `97.57%` & `X-05` `97.60%`) & `INFRA-WASM-3` Verdict

### 5.1 Forensic Classification of Remaining `42` `F-02` Failures (`1,683 / 1,725 = 97.57%`, `1e-5` Locked)

Grounded directly in Wave 17 Track B's verified desktop replay (`2026-12-05-wave-17-track-b.md` §2.1):

| Category | Count | Specific Designs / Root Cause | Actionable at `+0 B` WASM w/ `1e-5` Locked? | Wave 18 Strategy (`+0 B` `P-18`) |
| :--- | :---: | :--- | :---: | :--- |
| **`nearMiss` quadrature ceiling** | `25` | `1e-5 < volRel <= 1e-4`, `valid = true`, exact `bodyCount`; Fusion STEP vs OCCT `BRepGProp` quadrature ceiling | **NO (`0`)** | Strictly leave untouched (NEVER weaken `F02_MAX_VOL_REL_ERROR = 1e-5`!) |
| **`refValid === false` upstream** | `3` | `34226`, `55376`, `93023` (already `volRel <= 2.74e-6` & exact `bodyCount`, ground-truth Fusion STEP invalid) | **NO (`0`)** | Strictly leave untouched |
| **Upstream GT / open wire** | `3` | `132271` (REF exports 1 of 2 bodies), `132148` (REF has 33 solids & `6.27×` vol mismatch), `21256` (`6.34 mm` open gap) | **NO (`0`)** | Strictly leave untouched |
| **Cluster F18-A: Off-normal world-space sketches** | `2` | `92354`, `120872` (curve points lie on a plane whose normal differs from `sketch.transform` normal; spread `> 0.6 cm` along transform normal) | **YES (`0..+2`)** *(Unverified — needs spike)* | Step 0 checks exact coplanarity residual via 3-point/PCA plane fit on raw 3D curve points; if `maxPlaneResidual <= 1e-4 mm`, construct orthonormal local frame from fitted plane in `fusion-gallery-translator.ts` |
| **Cluster F18-B: OCCT `BRepOffsetAPI_DraftAngle` inward/two-side taper limits** | `6` | `57032` (`TwoSides` `+10°` tangent arc-line seam inverted face), `115524`, `132907`, `143869`, `23364`, `61007` (inward polygon/ellipse taper failures) | **YES (`+2..+5`)** *(Unverified — needs spike)* | When `draftPrismShape` throws or produces `!isValid`/degenerate/inverted face area, fall back in `replay-corpora-worker.mjs` to pure-TS 2D inward-offset top wire (`offsetContour2D` / scaled ellipse at `d * tan(taper)`) + `loftWiresShape` (ruled solid loft between bottom & offset top wire; checking `isValid` and `P-13 = 0`) |
| **Cluster F18-C: Residual multi-op / tangent tail** | `3` | `146721` (replays validly at `volRel = 7.39e-3`), `27029` (`b = 3/2` single-vertex touch), `134473` (multi-op boolean diff) | **PARTIAL (`0..+2`)** *(Unverified — needs spike)* | Step 0 read-only op-by-op volume diff on `146721` & `134473` to isolate single-op extent/join mismatch |
| **Total Remaining Failures** | **`42`** | **`31` permanent ceilings + `11` actionable tail (`1,694 / 1,725 = 98.20%` absolute hard ceiling)** | **`+3..+7` realistic** | **Committed: `>= 97.74%` (`>= 1,686 / 1,725`, `+3+`, `0` regressions, `0` crashes)**; **Stretch: `>= 97.97%` (`>= 1,690 / 1,725`)** (`>= 98.0%` requires `>= 8/11` recovery — `Unverified — needs spike`, never guarantee by weakening `1e-5`!) |

### 5.2 Forensic Classification of Remaining `24` `X-05` Misses (`976 / 1,000 = 97.60%`) & `INFRA-WASM-3` Verdict

| Category | Count | Verified Wave 17 Track B Forensic Ground Truth | `+0 B` WASM Recovery? | `INFRA-WASM-3` Recovery? |
| :--- | :---: | :--- | :---: | :---: |
| **Permanent corrupt / wireframe** | `2` | `00000754` (literal `2e45`, `1e12 mm` OOB guard negative control), `00000092` (`0`-face wireframe) | `0` (permanent) | `0` (permanent) |
| **`MODEL_TIMEOUT_60S`** | `4` | `00000414` (`204.34 MB`), `00000730` (`94.89 MB`), `00000959` (`70.34 MB`), `00000432` (`18.97 MB`, stalls `> 35 s` inside `STEPControl_Reader::TransferRoots`) | `0` (60 s watchdog locked) | `0` (OCCT STEP parser complexity) |
| **`00000436` (`Piston` infinite cylinder faces)** | `1` | `5/6` solids finite (`<= 120.7 mm`); 6th solid `Piston` (`#4490`, `220` faces) has `2` untrimmed/infinite cylindrical faces (`faceIndex 682 & 683`, `area = 1.32e100`) tripping `BRepBndLib::Add` `1e12 mm` guard | `0` (never drop `Piston`!) | **`+1` max (`+0.10 pp`)** via `BRepBndLib::AddOptimal` + untrimmed STEP pcurve trim |
| **`ShapeFix` V-param exceptions** | `2` | `00000533`, `00000997` (`Geom_RectangularTrimmedSurface::V parameters out of range`) | `0..+1` *(Unverified — needs spike)* | `0..+1` |
| **Post-Stage-5 invalid solids (`<= 1e-3 mm`)** | `15` | Remaining `BRepCheck_Analyzer`-invalid models after Stages 1–5 (`occt-wasm-kernel.ts:5967-6040`) | **`+0..+3`** via Stage 5b per-shell/wire/small-edge repair at `<= 1e-3 mm` *(Unverified — needs spike)* | `+0..+3` (same) |
| **Total Non-Passing** | **`24`** | **`976 / 1,000 = 97.60%`, `0` WASM crashes, `0` leaks** | **`976–979 / 1,000` (`97.60%–97.90%`)** | **`977–980 / 1,000` (`97.70%–98.00%`)** |

#### Binding Engineering Verdict on `INFRA-WASM-3`: **DEFER TO WAVE 19+ (STAY AT STRICT `+0 B` WASM `occt-wasm@5.18.6-sjcad.2` = `4,625,179 B` IN WAVE 18)**

1. **Disproportionate Cost-to-Yield Ratio (`+0.10 pp` for a Full Emscripten Release Cycle):** `00000436` is literally **1 model out of 1,000** (`+0.10 pp`: `97.60% -> 97.70%`) and does NOT by itself cross `98.0%`. Cutting `occt-wasm@5.18.6-sjcad.3` requires a dedicated Stage 0 WASM build, GitHub release tarball cut, `package-lock.json` SHA-512 pin, full 3-OS `E-02` re-certification, and carries real `P-07` (`455.228 ms <= 475 ms` watch) codegen/perf regression risk.
2. **Safety Risk to `00000754`'s `1e12 mm` OOB Guard:** Replacing `BRepBndLib::Add` with `BRepBndLib::AddOptimal` (which computes exact parametric curves/surfaces at significantly higher CPU cost on every `tessellate()` call) or attempting partial STEP face trimming in C++ must be paired carefully with `00000754`'s OOB guard (`wasm/patches/facade/003-direct-face-edit-and-gtransform-history.patch:587-607`) and `P-08` tessellation throughput benchmarks.
3. **High-ROI Bundling Trigger:** Defer `INFRA-WASM-3` until SJ Cad schedules a multi-capability C++ upgrade (e.g., binding `XCAFDoc_DimTolTool` for `X-04` STEP AP242 semantic PMI + `BRepBndLib::AddOptimal` fallback strictly on `IsOpen()` + `BRepOffsetAPI` draft improvements together in one lean release).
4. **Honest Wave 18 `X-05` Target (`+0 B` WASM):** **Committed `>= 97.60%` (`>= 976 / 1,000`, `0` regressions, `0` WASM crashes, `0` leaks)**; **Stretch `>= 97.80%` (`>= 978 / 1,000`)** via Step 0 profiling of the `17` remaining invalid solids + bounded Stage 5b per-shell healing (`<= 1e-3 mm` locked, `0` `P-07` hot-path edits).

---

## 6. Pillar 3 — `Q-01` CI Margin (`87 -> 89 -> 91` Shards), `summarize` Job-Name Fix & Upward `ADR 013` Floor Ratchets

### 6.1 Programmatically Verified Shard Splits (`0` Gaps, `0` Overlaps, Exact Regex Proof)

Both recommended splits were verified directly against `scripts/resolve-mutation-ranges.mjs` (`blank line` + `/^ {0,2}\}$/`) AND `packages/kernel/tests/w11-group-q-tools.test.ts:840-867` (`nextLine` regex) on `/tmp/sjcad-plan-wave-18`:

| Run `47598518083` Shard (`Duration`) | Wave 18 Canonical Shards | Verified `mutate` Pattern (`999999` EOF Sentinel) | Verified `v1.6.0` Lines (`LOC`) | Est. 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| 1. `interchange-verify-laser` (`45.30 m` Stryker / `45.58 m` job) | `interchange-verify-laser-svg`<br>`interchange-verify-laser-dxf` | `src/verify/laser-2d-verifier.ts:1-@parseDxfCutGeometry`<br>`src/verify/laser-2d-verifier.ts:@parseDxfCutGeometry-999999` | `L1–539 (539)`<br>`L540–1201 (662)` | `~18–23 m`<br>`~22–27 m` |
| 2. `interchange-verify-3d-comp` (`42.33 m` job; proactive guard) | `interchange-verify-3d-mesh`<br>`interchange-verify-coupon-comp` | `src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts`<br>`src/verify/coupon-generator.ts,src/3d/material-compensation.ts` | `798 + 409 (1207)`<br>`667 + 501 (1168)` | `~19–24 m`<br>`~18–23 m` |
| *(Phase 18B Track D — New `H-07` Pure Modules in `@sjcad/cam`)* | `cam-turning-core`<br>`cam-turning-post-backplot` | `src/turning/turning-schema.ts,src/turning/turning-2axis.ts`<br>`src/turning/turning-post.ts,src/turning/turning-backplot.ts` | `~680 LOC`<br>`~590 LOC` | `~15–22 m`<br>`~14–20 m` |

- **Verified `@parseDxfCutGeometry` Anchor Proof (`packages/interchange/src/verify/laser-2d-verifier.ts`):**
  - `L538`: `}` (matches `CLOSING_BRACE_RE = /^ {0,2}\}$/`)
  - `L539`: `` (exact blank line boundary -> `laser-svg` ends at `L539`, `laser-dxf` starts at `L540`)
  - `L540`: `/** Independently extract layered 2D segments and loops from DXF ENTITIES section. */` (single-line JSDoc walked back cleanly by `resolve-mutation-ranges.mjs:70` and matched by `w11-group-q-tools.test.ts:866` `/^ {0,2}(\/\*\*|...)/`!)
  - `L541`: `export function parseDxfCutGeometry(dxfText: string): {` (unique top-level declaration in file!)
- **Exact Shard / Module / Split-File Progression:**
  - `v1.6.0` baseline: `87` shards / `100` pure modules (`83` Phase 2A) / `16` split files.
  - **Phase 18A Track A:** **`89` shards** / `100` pure modules (`83` Phase 2A) / **`17` split files** (`@sjcad/interchange`: `19 -> 21` shards).
  - **Phase 18B Track D:** **`91` shards** / **`104` pure modules (`87` Phase 2A)** / **`17` split files** (`@sjcad/cam`: `15 -> 17` shards; `packages/cam/vitest.stryker.config.ts` includes ONLY pure-TS `tests/turning/turning-pure.test.ts` and `tests/turning/turning-post-backplot.test.ts`, omitting OCCT `tests/turning/turning-brep.test.ts`!).
- **`.github/workflows/mutation.yml:584` Bug Fix & Permanent Drift Guard:**
  - Fix stale `summarize.name: Merge 85 Shards & Enforce Package Thresholds` (plus workflow `name:` `L1` and `inputs.shard.description` `L12`) to **`89`** in Phase 18A Track A, then **`91`** in Phase 18B Track D.
  - Add an explicit assertion in `packages/kernel/tests/w11-group-q-tools.test.ts` proving `mutationYml` contains `` `Merge ${expectedShards.length} Shards` `` and `` `(${expectedShards.length}-Shard Phase 1 + 2A)` `` so shard-count title drift is permanently impossible!

### 6.2 Variance-Safe Upward-Only `ADR 013` `stryker.config.json::thresholds.break` Floor Ratchets

Empirically calibrated against `docs/benchmarks/mutation/2026-12-05-dffa67e-summary.json` and multi-release CI variance (`v1.1.0`–`v1.6.0`):

| Package | `v1.6.0` Floor | Live `dffa67e` Score (`Mutants`) | Historical `v1.1`–`v1.6` Range | **Recommended Wave 18 Floor** | Safety Margin Below `dffa67e` | Comparison vs Aggressive Proposal (`NEXT-CHAT.md` Sketch) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **`@sjcad/kernel`** | `58%` | `60.71%` (`21,736`) | `58.68%–62.05%` | **`59%`** | **`+1.71 pp`** | `60%` leaves only `+0.71 pp` across `31` shards (vulnerable to CI timeout jitter); **`59%`** locks `+1 pp` safely (`>= 1.5 pp` margin) |
| **`@sjcad/interchange`** | `36%` | `47.28%` (`20,345`) | `39.36%–47.28%` | **`45%`** | **`+2.28 pp`** | Matches `45%`: locks **`+9 pp`** real gain while preserving `+2.28 pp` cushion |
| **`@sjcad/leather`** | `36%` | `41.06%` (`18,629`) | `41.06%–41.56%` | **`39%`** | **`+2.06 pp`** | Live drifted `-0.50 pp` (`41.56% -> 41.06%`) between `v1.5.0` and `v1.6.0`; `40%` leaves only `+1.06 pp`, whereas **`39%`** locks `+3 pp` safely (`>= 2.0 pp` margin) |
| **`@sjcad/horology`** | `33%` | `33.27%` (`1,305`) | `33.27%–33.33%` | **`33%` (HOLD)** | **`+0.27 pp`** | Integer ratchet to `34%` would immediately fail CI (`33.27% < 34%`); MUST hold `33%` |
| **`@sjcad/assembly`** | `59%` | `62.53%` (`6,016`) | `59.50%–62.53%` | **`61%`** | **`+1.53 pp`** | Matches `61%`: `0.00 pp` variance across `4` consecutive releases (`v1.3`–`v1.6`) |
| **`@sjcad/cam`** | `25%` | `29.24%` (`13,293`) | `25.35%–29.26%` | **`27%`** *(18A)* | **`+2.24 pp`** | `28%` leaves only `+1.24 pp` pre-Turning; **`27%`** guarantees `>= 2.0 pp` cushion in 18A (and Wave 19 can ratchet to `29–30%` once `>= 65%` Turning modules land in 18B!) |

---

## 7. Pillar 4 — `OR-18` Platform & Science Manual Sync (`60 -> 62` `EQ-*`, `"1.6.0" -> "1.7.0"`, `+0 B` `P-18`)

Verified against `docs/manual/formula-registry.json` (`platformVersion: "1.6.0"`, `60` formulas, highest `EQ-CAM-*` = `EQ-CAM-007`) and `packages/app/tests/manual-science-audit.test.ts` (`L237` `'1.6.0'`, `L240` `60`):

1. **Append 2 Collision-Free Formulas (`60 -> 62`, `platformVersion: "1.7.0"`):**
   - **`EQ-CAM-008`** — *2-Axis Turning & Swiss-Type Lathe Kinematics: Constant Surface Speed (`G96`/`G50`), ISO 1832 Tool Nose Radius Compensation (`TNR`), Constant-Chip-Area 60° Threading (`G76`/`G32`) & Swiss Guide-Bushing Z-Zone Sequencing*
     - **Chapter:** `docs/manual/07-cam-toolpaths-simulation-and-posts.md`
     - **Formula:** `N(D) = min(N_max, 1000*V_c/(pi*D)); dR = r_n*(cos(alpha)-1), dZ = r_n*(sin(alpha)-1); d_k = H_1*sqrt(k/N) with H_1 = 0.6134347*P; L_zone <= 3*D_stock`
     - **Tolerance:** `TNR contour err <= 1e-4 mm (horology) / 1e-3 mm (machining); chip-area rel err <= 1e-12`
     - **Source Files:** `packages/cam/src/turning/turning-schema.ts`, `packages/cam/src/turning/turning-2axis.ts`
     - **Exported Symbols:** `computeCssSpindleRpm`, `computeTnrOffset`, `computeConstantChipAreaThreadPasses`, `generateTurningOperation`
     - **Verification Tests:** `packages/cam/tests/turning/turning-pure.test.ts`, `packages/cam/tests/turning/turning-brep.test.ts`
     - **Benchmark IDs:** `["H-07", "C-03", "C-05"]`
   - **`EQ-CAM-009`** — *3-Dialect Lathe Post-Processor (`G7`/`G8`, `G18` XZ Arcs), Independent 2-Axis Forward-Kinematic Back-Plot & 2D Radial Stock Gouge Verification*
     - **Chapter:** `docs/manual/07-cam-toolpaths-simulation-and-posts.md`
     - **Formula:** `X_dia = 2*R (G7), X_rad = R (G8); R_arc = hypot(I, K); err_tip = max ||P_fk - P_ir||_2 <= 1e-4 mm; Z_move >= Z_chuckClearance`
     - **Tolerance:** `<= 1e-4 mm (horology) / <= 1e-3 mm (machining), 0 gouges, 6/6 safety interlocks, K-08 byte-identical`
     - **Source Files:** `packages/cam/src/turning/turning-post.ts`, `packages/cam/src/turning/turning-backplot.ts`
     - **Exported Symbols:** `postProcessTurningProgram`, `verifyTurningBackPlot`
     - **Verification Tests:** `packages/cam/tests/turning/turning-post-backplot.test.ts`, `packages/cam/tests/turning/turning-brep.test.ts`
     - **Benchmark IDs:** `["H-07", "C-07", "K-08"]`
2. **Chapters Updated (`+0 B` `P-18` JS):** `docs/manual/README.md`, `01-platform-architecture-and-precision.md`, `05-horology-gears-fits-and-kinematics.md` (cross-linking turned arbors, pinions & micro-screws), `07-cam-toolpaths-simulation-and-posts.md` (primary `H-07` Turning & Swiss-Type CAM derivations + shop safety checklist), and `08-calibration-accuracy-audit-and-diagnostics.md` (`82/25/5`, `91` shards & ratcheted floors).
3. **Executable Audit Suite (`packages/app/tests/manual-science-audit.test.ts`):** Update `'1.6.0' -> '1.7.0'` (`L237`), `60 -> 62` (`L240`), and add Test `17/17` proving `EQ-CAM-008` (`computeCssSpindleRpm`, `computeTnrOffset` `45°` chamfer `<= 1e-12 mm`, constant-chip-area equality `<= 1e-12 mm²`) and `EQ-CAM-009` (`haas-lathe`/`fanuc-lathe`/`linuxcnc-lathe` back-plot `<= 1e-5 mm`, `6/6` safety interlocks, `K-08` `3×` SHA-256 parity).

---

## 8. Golden Verification Strategy

1. **Analytical Pure-TS Turning Suites (`packages/cam/tests/turning/turning-pure.test.ts` & `turning-post-backplot.test.ts` — Included in `vitest.stryker.config.ts`, `>= 92%` V8 lines & `>= 65%` Stryker kill rate):**
   - Exact CSS speed clamp at `D = 20 mm, 2 mm, 0.2 mm` (`N(0.2) === N_max` verified to `1e-12`).
   - Exact `TNR` compensation on a `45°` chamfer (`r_n = 0.4 mm` -> `ΔR = ΔZ = -0.1171572875 mm <= 1e-12 mm`) and concave fillet under-radius trap (`R_f < r_n` throws `INVALID_TOOL_GEOMETRY`).
   - Exact constant-chip-area `M6 × 1.0` & NIHS `S0.9 × 0.225 mm` 60° threading: verify `(d_k^2 - d_{k-1}^2) * tan(30°)` variance `<= 1e-12 mm²` across all passes + mandatory `G97` active (negative-control trap: injecting `G96` into a posted threading block MUST fail `verifyTurningBackPlot`!).
   - Adversarial chuck-jaw collision negative-control trap (`Z < chuckClearanceZMm` MUST fail `verifyTurningBackPlot`!) and radial stock gouge negative-control trap (tampering `X` inward by `0.05 mm` MUST report `gougeCount >= 1`!).
   - `K-08` `3×` identical SHA-256 across `haas-lathe`, `fanuc-lathe`, and `linuxcnc-lathe` (`mm` & `in` `25.4` exact parity).
2. **OCCT B-Rep `H-07` Metric Gate Suite (`packages/cam/tests/turning/turning-brep.test.ts` — Omitted from `vitest.stryker.config.ts`, `H-07 ` Vitest Prefix with `[value=<maxTipErrMm>]`):**
   - **Fixture 1 (`horology` profile `1e-4 mm`):** Stepped watch arbor (`Ø0.80 / Ø1.60 / Ø2.40 mm`, total length `12.0 mm`, `R0.15 mm` shoulder fillets, `0.30 mm` oil groove, `S0.9 × 0.225` thread) run in `swiss-guide-bushing` mode (`swissZoneCount >= 2`) -> Haas/Fanuc/LinuxCNC post -> independent FK back-plot **`maxTipErrorMm <= 1e-4 mm`**, `0` radial gouges, `6/6` safety interlocks, `P-13 = 0` (`getActiveShapeCount() === 0`).
   - **Fixture 2 (`machining` profile `1e-3 mm`):** Stepped `MG-2` bearing shaft (`Ø20 / Ø30 / Ø40 mm`, `M16 × 2.0` external thread, `R2.0 mm` fillet, `3.0 mm` relief groove, `Ø12 mm` ID bore) -> OD rough (`G71`), finish (`G70`), ID bore, groove (`G75`), thread (`G76`/`G32`), parting -> **`maxTipErrorMm <= 1e-4 mm <= 1e-3 mm`**, `0` gouges, `6/6` safety, `P-13 = 0`.
3. **E2E (`packages/app/e2e/w18-turning-cam.spec.ts`) & Layer 2 Script `21` (`21-w18-turning-cam.handson.ts`):**
   - E2E generates `H-07` turning toolpath in Web Worker, posts & validates live Haas/Fanuc/LinuxCNC lathe `.nc`/`.ngc` (`G18`, `G50`, `G96`, `G97`, `M30`, `6/6` back-plot PASS), checks `mm`/`µm`/`in` unit parity & `E-01` offline SW (`0` console/page/WebGL errors).
   - Layer 2 Script `21`: `0` `window.__*` hooks, `4/4 PROVED_FAIL`, dedicated atomic golden commit `docs/handson/goldens/21-w18-turning-cam/**`, proving **`20/20` historical golden dirs (`01`–`20`) remain `100%` untouched (`0.0000%`)**!

---

## 9. Risks, Unknowns & Proposed Disjoint Track Decomposition Preview for `@adams`

### 9.1 Key Risks & Unknowns (`Unverified — needs spike` Ledger)

| Risk / Unknown | Severity | Mitigation |
| :--- | :---: | :--- |
| **`P-18` Headroom (`488,933 B`, `1,067 B` below `490,000 B` Target)** | **HIGH** | Defer binding Stage 0 reclamation verdict to **`@hamilton` (`A14`)**; if Stage 0 executes first (`<= 475,000 B` runway), Phase 18A/18B lands `H-07` comfortably at `<= 490,000 B` Target (`<= 495,000 B` Hard Cap). |
| **`F-02` Draft-Loft Fallback (`Cluster F18-B`) & `X-05` Stage 5b (`Unverified — needs spike`)** | **MEDIUM** | Mandatory Step 0 read-only desktop spike in Track B before editing code; honest committed targets (`F-02 >= 97.74%`, `X-05 >= 97.60%`) guarantee zero tolerance weakening. |
| **`Q-01` `cam-turning-*` CI Runtime (`Unverified — needs spike`)** | **LOW** | Split `4` pure turning modules `2 + 2` (`cam-turning-core`, `cam-turning-post-backplot`, `~590–680 LOC` each) upfront in Phase 18B so neither shard approaches `30 min` on 2-vCPU CI. |
| **No Physical Owner Lathe Yet (`OWNER-INPUTS.md` §2)** | **LOW** | Enforce `sourceTag: 'reference-default'` + mandatory `OR-08` dry-run/chuck-clearance warning banners on all lathe presets & NC headers. |

### 9.2 Proposed Disjoint Track Decomposition & ADR `030` Outline for `@adams` (`A ∩ B = A ∩ C = B ∩ C = ∅`)

1. **Optional Stage 0 (`W18-STAGE0-P18-RECLAMATION` — Strictly Gated on `@hamilton`'s Binding `A14` Verdict):** If required by `A14`, reclaim App JS to `<= 475,000 B` (`+0 B` WASM, `3` `.js` assets, `0` golden diffs) before Phase 18A branches.
2. **Phase 18A — 3 Pairwise-Disjoint Parallel Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅`, Merge Order `A -> B -> C`):**
   - **Track A (`feat/wave-18-track-a`, `W18-Q01-MARGIN-AND-RATCHETS`):** `.github/workflows/mutation.yml` (`87 -> 89` shards + `"Merge 89 Shards"` fix), `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` (+ job-name drift guard), and `packages/{kernel,interchange,leather,assembly,cam}/stryker.config.json` (`59/45/39/33/61/27` upward-only ratchets).
   - **Track B (`feat/wave-18-track-b`, `W18-CORPUS-PARITY-NO-WASM`):** Step 0 desktop forensic spikes + unexported `packages/kernel/src/bench/fusion-gallery-translator.ts` & `packages/kernel/scripts/replay-corpora-worker.mjs` (`Cluster F18-A/B/C`) + bounded Stage 5b `healImportedShape` (`<= 1e-3 mm` ONLY, `0` `P-07` edits, `+0 B` WASM) in `packages/kernel/src/adapter/occt-wasm-kernel.ts` + offline synthetic tests in `packages/kernel/tests/{bench-fusion-remediation,step-healing}.test.ts`.
   - **Track C (`feat/wave-18-track-c`, `W18-H07-TURNING-CAM-CORE`):** Strictly **brand-new files** under `packages/cam/src/turning/**` (`6` files) + split pure-TS tests `packages/cam/tests/turning/{turning-pure,turning-post-backplot}.test.ts` + OCCT B-Rep `H-07` test `packages/cam/tests/turning/turning-brep.test.ts` (`0` existing files touched!).
3. **Phase 18B — Sole Integrator (`feat/wave-18-track-d`, `W18-APP-INTEGRATION-AND-V1-7`, off post-18A `main`):**
   - Wire `packages/cam/src/index.ts`, `packages/cam/stryker.config.json` + `vitest.stryker.config.ts`, `89 -> 91` shards / `100 -> 104` pure modules (`"Merge 91 Shards"` sync), promote `H-07` (`81/25/6 -> 82/25/5`, `metric-registry.ts`, `bench-registry.test.ts`, `run-benchmarks.mjs`), extend `52 -> 52` Worker RPCs (`protocol.ts`, `cad.worker.ts`, `cad-client.ts`), mount collapsed `<details data-testid="cam-turning-details">` in `CamPanel` + `shop-catalogs-v1.json` + two-pass `collectUnifiedChunkCopyBlocks` refresh, sync `OR-14` `100%` `hover-help-v1.json`, sync `OR-18` `60 -> 62` `EQ-*` (`"1.7.0"`, `17/17` `manual:audit`), ship `w18-turning-cam.spec.ts` + Layer 2 Script `21` (`20/20` historical goldens untouched!).
4. **Stage Close (`chore/wave-18-close` -> annotated tag `v1.7.0`):** Uniform `1.6.0 -> 1.7.0` bump, live 2-vCPU CI `91`-shard `Q-01` run (`91/91 <= 42.5 min`, `6/6` ratcheted floors PASS), live 3-OS `E-02`, fresh cached desktop corpora, Layer 2 `01`–`21`, uncontended `bench --check-regression` (`108/112` Scorecard `82/25/5`, `P-07 <= 475 ms`), `ADR 011` §1/§2/§8/§9 amendment, Dual `@jay` + `@hamilton` (`Brief H14`) Sign-Off, merge & tag **`v1.7.0`**.
