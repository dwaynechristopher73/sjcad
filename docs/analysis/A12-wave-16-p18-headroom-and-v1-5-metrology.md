# SJ Cad Analysis A12 — Wave 16 (`v1.5.0`) Empirical `P-18` Headroom Audit, `INFRA-WASM-2` Systems & Supply-Chain Audit, `Q-04`/`Q-01` 2-vCPU CI Economics & Mandatory Brief `H12` Veto Gate

- **Author:** Alexander Hamilton (`@hamilton`, Principal Software & Hardware Engineer Analyst)
- **Date:** `2026-12-04`
- **Verified Clean Base (`origin/main`):** `66a711d` (**annotated tag `v1.4.0`**, integrated code commit `2709f77` + `chore/wave-15-close` PR #144 — Wave 15 `ADR 027` `100%` COMPLETE GREEN: `1,045/1,045` Vitest across `180` files, `41/41` Playwright E2E, `14/14` `manual:audit` [`56` `EQ-*`, `"1.4.0"`, `309,374 B` zero-CDN `manual.html`], `83/83` Layer 2 `01`–`18` PASS [`4/4 PROVED_FAIL` on Script `18`, `0` hooks, `maxDiff = 0.0908%`], `Q-04` `0` ESLint warnings across `500` files / `5` groups in `11.21 s` [reproduced live at `11.19 s`], `Q-02` `89.63%` headless / `94.05%` Tier-A app lines, `Q-01` `40`-shard `96`-module StrykerJS `78,508` mutants with `0` runtime errors [combined `46.00%`, all `6` floors PASS, `@sjcad/kernel = 59.51%`, `37/40` on 2-vCPU CI run `47300322590` + `3/40` desktop], `E-02` 3-OS CI PASS [`47300326965` @ `2709f77`, `matchesNodeKernel: true`], `106/112` Scorecard [`78/80` Parity PASS, `25/25` Lead `100%`, `F-02 = 97.04%`, `X-05 = 97.40%`, `25/25` desktop regression PASS vs `v1.3.0` `eab547f`], **`P-18 = 489,206 B / 500,000 B`** App JS across strictly `3` `.js` assets [`10,794 B` reserve], `4,620,162 B` WASM [`+0 B`], `dist/sw.js = 2,717 B < 5,000 B`, `INBOX.md` empty)
- **Audited Workspace:** `/tmp/sjcad-plan-wave-16` (isolated worktree, branch `docs/plan-wave-16` off `origin/main` `66a711d`; archival `/home/dac/projects/sjcad` 100% untouched)
- **Target Scope:** Wave 16 (`v1.5.0`) — Empirical `P-18` Headroom & Stage 0 Gate, `INFRA-WASM-2` + `G-11` #4 (`Direct Face Edit`) vs `+0 B` WASM Daily-Shop Capabilities Audit, Final `100%` 2-vCPU `Q-01` CI Closure (`<= 45 min` / shard + strict missing-shard/file completeness guard) & `Q-04` ESLint Audit, `OR-18` Manual Sync (`v1.5.0`), and Mandatory Pillar 3 Brief `H12` (`H12-T1`..`H12-T6`) Per-PR & Stage Close Metrology/Conversion Veto Gates
- **Target Audience:** John Adams (`@adams`, `ADR 028`, `WAVE-16-MANIFEST.md` & Disjoint Stage/Track Briefs), Benjamin Franklin (`@franklin`, `R19`), George Washington & Continental Army (`@washington` / `@continental-builder`), John Jay (`@jay`)
- **Immutable Locks (100% Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11` summing all `*.js` under `packages/app/dist/assets/`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts`. (`wasm/**` stays 100% locked at `occt-wasm@5.18.6-sjcad.1` / `4,620,162 B` unless an explicit `ADR 028` `INFRA-WASM-2` Stage 0 Gate authorizes a reproducible `5.18.6-sjcad.2` upgrade inside `<= 4.800 MB` target / `<= 5.000 MB` immutable.)
- **Empirical Measurement Basis:** All `v1.4.0` bundle figures (`489,206 B` JS, `4,620,162 B` WASM, `2,717 B` `sw.js`, `309,374 B` `manual.html`), Rollup `generateBundle` module maps, two-pass `chunkCopyBlocks` refresh (`-3,308 B` -> `485,898 B`), static-table/alias scans, `Q-04` per-group ESLint wall-clock (`11.19 s`) & file counts (`500` files), `occt-wasm/dist/index.js` API inventory (`222` methods), `wasm/**` linker audit, and live GitHub Actions run `47300322590` (`41` jobs / `1,826.23` runner-minutes) + `dwaynechristopher73/sjcad-occt-wasm` release state were executed and measured live on `/tmp/sjcad-plan-wave-16` (`Node v26.13.1`, `zlib` `BROTLI_PARAM_QUALITY = 11`). Unimplemented Wave 16 code/WASM deltas and re-sharded 2-vCPU CI runtimes are explicitly tagged `Projected` or `Unverified — needs spike`.

---

## 1. Pillar 1 — Empirical `P-18` Headroom Audit (`489,206 B / 500,000 B`) & Binding Stage 0 Verdict

### Binding Binary Stage 0 Verdict: **`CONDITIONAL-MANDATORY — MANDATORY STAGE 0 RECLAMATION (<= 478,000 B HARD CAP / <= 474,000 B TARGET) IF WAVE 16 GROSS JS > +6,500 B (INCL. INFRA-WASM-2 + G-11 #4 OR ANY MULTI-FEATURE UI WAVE); OPTIONAL / IN-TRACK W16-R1 (-3,308 B -> 485,898 B) SUFFICIENT STRICTLY FOR LEAN <= +6,500 B +0 B WASM WAVES`**

> **Exact Quantitative Decision Rule for `@adams` (`ADR 028`):**
> 1. **Live `v1.4.0` Reserve:** At **`489,206 B`**, SJ Cad holds **`10,794 B`** below immutable `500,000 B` and **`5,794 B`** below our `495,000 B` release discipline cap.
> 2. **Immediate Zero-Code-Edit Recovery (`W16-R1`, Measured Live):** Wave 15 Track D (`53341a3`) landed `sketch3d` UI/worker code without re-running `chunkCopyBlocks` across both chunks. Our live in-memory Vite two-pass unified refresh (§1.4) proves **`-3,308 B`** (`cad.worker -1,564 B`, `index -1,744 B`) is immediately recoverable with **zero code edits**, lowering effective starting `P-18` to **`485,898 B`** (**`14,102 B`** below `500,000 B`; **`9,102 B`** below `495,000 B`).
> 3. **Binary Scope Coupling:**
>    - **Scope Option A — `INFRA-WASM-2` + `G-11` #4 (`Direct Face Edit`) OR Multi-Pillar Daily-Shop UI Wave (`Projected +7,000 to +13,000 B` gross Br11 JS):** **`MANDATORY STAGE 0 RECLAMATION REQUIRED`** (`<= 478,000 B` Hard Cap / `<= 474,000 B` Target, `>= 22,000–26,000 B` reserve below `500,000 B`) BEFORE branching or merging any feature track! Even after `W16-R1` (`485,898 B`), a `+9,500 to +13,000 B` wave breaches the `495,000 B` release cap and threatens the immutable `500,000 B` ceiling.
>    - **Scope Option B — Lean Single-Pillar `+0 B` WASM Daily-Shop Wave + `Q-01` CI Closure (`Projected <= +6,500 B` gross Br11 JS):** **Dedicated Stage 0 PR is OPTIONAL** — mandatory `W16-R1` two-pass unified refresh (`-3,308 B` -> `485,898 B`) executed in Phase 16B (with `W16-R2` as an in-track safety valve if `> 492,000 B`) guarantees `v1.5.0 <= 493,000 B <= 495,000 B` (`>= 7,000 B` reserve) with zero wasted Stage 0 cycle.

---

### 1.1 Verified `v1.4.0` (`66a711d` / `2709f77`) `P-18` & Offline Asset Baseline

Reproduced bit-for-bit via fresh `npm run build && node scripts/check-bundle-size.mjs` inside `/tmp/sjcad-plan-wave-16` (`Node v26.13.1`, `zlib.brotliCompressSync` `BROTLI_PARAM_QUALITY = 11`):

| Artifact (`packages/app/dist/`) | Kind | Raw Size (`B`) | Brotli `q=11` (`B`) | Share / Cap | Reserve |
| :--- | :---: | ---: | ---: | ---: | ---: |
| `assets/cad.worker-BkVqP2l2.js` | App JS #1 | `1,264,512 B` | **`314,413 B`** | `64.27%` of App JS | — |
| `assets/index-BycNA6Hv.js` | App JS #2 | `648,639 B` | **`151,927 B`** | `31.06%` of App JS | — |
| `assets/occt-wasm-DpsLWTwa.js` | App JS #3 | `71,407 B` | **`22,866 B`** | `4.67%` of App JS | — |
| **App JS Total (`3` `.js` assets)** | **`P-18` JS** | **`1,984,558 B`** | **`489,206 B`** (`0.489 MB`) | **`<= 500,000 B`** (`<= 495,000 B` wave cap) | **`10,794 B`** (`5,794 B` to wave cap) |
| `assets/occt-wasm-BOTzB_Y6.wasm` | **`P-18` WASM** | `19,268,669 B` | **`4,620,162 B`** (`4.620 MB`) | **`<= 5,000,000 B`** (`<= 4,800,000 B` target) | **`379,838 B`** (`179,838 B` to target) |
| **Combined JS + WASM Total** | `P-18` Total | `21,253,227 B` | **`5,109,368 B`** (`5.109 MB`) | — | — |
| `assets/index-B8e5BmdM.css` | Stylesheet | `53,678 B` | `8,298 B` | Outside `P-18` JS | Precached (`COOP`/`COEP`) |
| `sw.js` | Offline SW (`E-01`) | **`2,717 B`** | `933 B` | **`< 5,000 B` raw** (`<= 2,900 B` cap) | **`2,283 B`** (`183 B` to wave cap) |
| `manual.html` | Offline Manual (`OR-18`) | `309,374 B` | `70,508 B` | **`+0 B` App JS** (`56` `EQ-*`, `"1.4.0"`) | Precached (`pwa-sw-plugin.ts:15`) |
| `knowledge/shop-catalogs-v1.json` | Static JSON (`+0 B` JS) | `534,139 B` | `131,740 B` | `7,517` `copy`, `2,609` `short`, `656` `tiny`, `603`/`441` chunk blocks (`173`/`711` objs) | Precached (`COOP`/`COEP`) |
| `knowledge/hover-help-v1.json` | Static JSON (`+0 B` JS) | `148,683 B` | `26,057 B` | `633` entries (`100%` static + live-DOM) | Precached (`COOP`/`COEP`) |
| `knowledge/leather-knowledge-v1.json` | Static JSON (`+0 B` JS) | `112,691 B` | `16,778 B` | `OR-17` 4 leaves | Precached (`COOP`/`COEP`) |
| `knowledge/material-compensation-v1.json` | Static JSON (`+0 B` JS) | `26,584 B` | `2,446 B` | `9` families / `60` presets | Precached (`COOP`/`COEP`) |
| `knowledge/virtual-machines-v1.json` | Static JSON (`+0 B` JS) | `6,958 B` | `1,568 B` | `15` presets / `11` classes | Precached (`COOP`/`COEP`) |

---

### 1.2 Live Rollup `generateBundle` Composition (`cad.worker` `166` Modules & `index` `63` Modules)

#### A. `cad.worker` (`314,413 B` Br11 after `chunkCopyBlocks` / `319,860 B` pre-blocks across `166` modules; `0` leaked benchmark/corpus modules)

| Package / Dependency | Modules | Sum `renderedLength` (`B`) | Top Monoliths (`renderedLength` before minification) |
| :--- | :---: | ---: | :--- |
| `@sjcad/kernel` | `37` | `1,036,398 B` | `occt-wasm-kernel.ts` (`242,076 B`), `document-session.ts` (`196,145 B` — `+16.3 KB` in W15), `document-persistence.ts` (`65,481 B`), `constraints.ts` (`63,155 B`), `dogleg-solver.ts` (`59,300 B`), `feature-schema.ts` (`58,688 B`), `sheet-metal-builder.ts` (`37,696 B`) |
| `@sjcad/interchange` | `39` | `437,613 B` | `dxf-exporter.ts`, `laser-2d-verifier.ts`, `export-2d-ir.ts`, `knife-kinematics.ts`, `setup-sheet.ts` |
| `@sjcad/leather` | `40` | `407,481 B` | `squish-solver.ts`, `nester.ts`, `squish-back.ts`, `stitch-line.ts`, `stitch-lace-dfm.ts` |
| `@sjcad/cam` | `14` | `284,935 B` | `milling-25d.ts` (`49,916 B`), `drop-cutter-3axis.ts` (`45,932 B`), `tridexel-collision.ts` (`35,434 B`) |
| `npm:clipper2-ts` | `6` | `219,077 B` | `Engine.js` (`119,379 B`), `RectClip.js` (`35,561 B`) |
| `@sjcad/app` (worker) | `3` | `210,663 B` | **`cad.worker.ts` (`208,226 B` rendered / `6,954 LOC`)** |
| `@sjcad/horology` | `14` | `133,063 B` | `watch-case-builder.ts`, `involute-gear-builder.ts`, `watch-gear-builder.ts` |
| `@sjcad/assembly` | `9` | `132,350 B` | `mate-solver.ts` (`70,152 B`), `exploded-view.ts` |
| `npm:occt-wasm` | `3` | `101,999 B` | `occt-wasm/dist/index.js` (`80,104 B`, `+926 B` rendered from `'wireframe'` unprune; `0` remaining uncalled methods) |

#### B. `index` (`151,927 B` Br11 after `chunkCopyBlocks` / `157,362 B` pre-blocks across `63` modules)

| Package / Dependency | Modules | Sum `renderedLength` (`B`) | Top Monoliths (`renderedLength` before minification) |
| :--- | :---: | ---: | :--- |
| `@sjcad/app` (UI/viewport) | `50` | `1,063,516 B` | **`main.ts` (`103,694 B`, `3,658 LOC`)**, **`viewport.ts` (`84,109 B`, `2,969 LOC`)**, **`sketch-session.ts` (`81,893 B`, `3,051 LOC`)**, **`studio-drawer.ts` (`72,638 B`, `2,201 LOC`, `148` `createEl`!)**, **`sketch-overlay.ts` (`68,365 B`, `2,144 LOC`)**, **`property-manager-construct.ts` (`62,979 B`, `58` `createEl`, `+11.4 KB` in W15)**, **`property-manager.ts` (`54,795 B`, `78` `createEl`)**, **`m3-construct-drafts.ts` (`52,339 B`, `+12.5 KB` in W15)**, `machinery-panel.ts` (`33,477 B`, `45` `createEl`), `state.ts` (`30,614 B`), `horology-panel.ts` (`28,119 B`, `27` `createEl`), `ribbon.ts` (`26,806 B`, `49` `createEl`) |
| `npm:three` | `3` | `335,950 B` | `three.core.js` (`257,558 B`), `three.module.js` (`70,346 B`), `OrbitControls.js` (`8,046 B`) *(immutable `179e171`)* |
| `@sjcad/kernel` (main-thread) | `9` | `136,352 B` | `sketch-modify.ts` (`90,019 B`), `sketch-project-text.ts` (`22,889 B`), `sketch-spline-eval.ts` (`8,995 B`), `nurbs-eval.ts` (`4,310 B`), `precision-profile.ts` (`3,842 B`), `sketch-spline.ts` (`3,492 B`), `sketch-schema.ts` (`2,252 B`) |

---

### 1.3 Exhausted Reclamation Levers Post-Wave 15 Stage 0 (Do NOT Recycle)

Live AST and Vite probes against `/tmp/sjcad-plan-wave-16` prove the following Wave 12–15 quick-win classes are **100% exhausted**:

| Exhausted Candidate | Live Empirical Audit on `/tmp/sjcad-plan-wave-16` (`v1.4.0`) | Measured Remaining Yield | Verdict |
| :--- | :--- | ---: | :---: |
| **JSON Static Table Externalization (`>= 1,200 B`)** | AST scan across all `7` packages (`packages/*/src/**`) found strictly `10` remaining top-level `const` tables `>= 1,200 B`: `5` are benchmark-only (already tree-shaken: `METRIC_REGISTRY`, `M3_4C_F10_CORPUS`, `CORPUS_MANIFEST`, `CLASH_BENCH_PROTOTYPES`, `VORON_PROTOTYPES`), `1` is already externalized (`SETUP_SHEET_TEMPLATE_DATA`), and `4` are non-JSON / protected (`REQUEST_HANDLERS`, `LACING_PATTERN_PHYSICS`, `PRECISION_PROFILES`, `NIHS_20_02_CLASSICAL_REFERENCE`). | **`0 B`** | **EXHAUSTED** |
| **Expanding `applySafeChunkAliases` in `index` (`main`)** | Live simulation adding `9` high-frequency unaliased main-thread stdlib symbols (`Array.isArray`, `Math.{sqrt,sin,cos,floor,ceil,round,atan2}`, `Float32Array`, `>= 15` hits each) reduced `index` from `150,183 B -> 150,043 B`. | **`-140 B`** | **EXHAUSTED** |
| **Third-party pruning (`clipper2-ts`, `occt-wasm/dist/index.js`, `three.*`, `#private`)** | Confirmed `0` unused `occt-wasm` wrapper methods (`99` pruned; `'wireframe'` live), `0` dead `clipper2-ts` classes, `three-browser-vite-plugin.ts` locked by `179e171`. | **`0 B`** | **EXHAUSTED** |
| **Single-Pass Naive `collectChunkCopyBlocks` Refresh** | **CRITICAL BUG TRAP DISCOVERED:** Because `optimizeChunkWithCopyBlocks` indexes `allMap = [...copyTable, ...shortCopyTable, ...tinyCopyTable]` (`knowledge-pack-vite-plugin.ts:2008-2010`), encoding `worker` blocks BEFORE collecting `main` strings shifts every `shortCopyTable` / `tinyCopyTable` index by `+ΔcopyTable.length` (`+90` on `v1.4.0`), causing **`+4,603 B` worker regression** (`314,413 -> 319,016 B`)! | **`+2,859 B` (REGRESSION!)** | **BANNED — USE 2-PASS `W16-R1`** |

---

### 1.4 Real Remaining Zero-Behavior-Change Reclamation Levers (`W16-R1`..`W16-R4`)

Wave 15 Stage 0 (`W15-R1..R4`) reclaimed `-15,194 B` largely via post-minify `chunkCopyBlocks` + `12` static tables + `ribbon.ts`/`main.ts` cleanup — leaving **`615` raw non-helper `createEl()` calls across `packages/app/src/ui/`**, **`6` duplicated runtime modules across chunks**, and **the largest UI/worker/sketch monoliths** still untouched:

| Rank | Lever ID | Verified Live Forensic Target on `/tmp/sjcad-plan-wave-16` | Empirical Basis (`zlib` `q=11`) | Projected / Measured Br11 Savings | Risk / Guard |
| :---: | :---: | :--- | :--- | ---: | :--- |
| **1** | **`W16-R1`** | **Two-Pass Unified `chunkCopyBlocks` Refresh (`shop-catalogs-v1.json`, Zero Code Edits):** Pass 1 collects unified `copyTable` (`+90`), `shortCopyTable` (`+45`), and `tinyCopyTable` (`+6`) across BOTH `cad.worker` and `index`; Pass 2 encodes BOTH `chunkCopyBlocksWorker` (`603 -> 609` blocks) and `chunkCopyBlocksMain` (`441 -> 446` blocks, `711 -> 734` objs) against the finalized unified tables. Captures all Wave 15 `sketch3d` strings & options objects with zero source edits and `+0 B` `sw.js`. | **Exact live Vite + `zlib` `q=11` measurement:** `cad.worker` `314,413 -> 312,849 B` (`-1,564 B`), `index` `151,927 -> 150,183 B` (`-1,744 B`), total **`489,206 -> 485,898 B`** | **`-3,308 B`** *(EXACT MEASURED)* | Very Low — verify `w12-stage0-catalog-hydration.test.ts` + `41/41` E2E (`E-01` offline SW) + `occt-wasm-*.js` 100% untouched |
| **2** | **`W16-R2`** | **Untouched `packages/app/src/ui/` Monolith Consolidation (`615` Remaining Raw `createEl()` Calls) + `main.ts` (`103.7 KB`) Panel-Action Dedup:** Wave 15 Stage 0 NEVER refactored `studio-drawer.ts` (**`148` `createEl`**, `72,638 B` rendered!), `property-manager.ts` (**`78`**, `54,795 B`), `property-manager-construct.ts` (**`58`**, `62,979 B`), `m3-construct-drafts.ts` (`52,339 B`), `machinery-panel.ts` (**`45`**, `33,477 B`), `feature-tree.ts` (`30`), `assembly-panel.ts` (`27`), `horology-panel.ts` (`27`, `28,119 B`), `cam-panel.ts` (`24`), `property-manager-m34c.ts` (`21`), `calibration-panel.ts` (`19`), `leather-dfm-panel.ts` (`16`), `offline-verifier-panel.ts` (`13`), `surface-analysis-panel.ts` (`13`). Migrate repetitive section/field/row/button blocks onto declarative `panel-helpers.ts` builders & compact `main.ts` command-dispatch wrappers. | Combined rendered JS of untouched/lightly-touched UI modules + `main.ts` = **`~560 KB` raw** (`~88 KB` standalone Br11); `6–9%` structural dedup | **`-4,500 to -7,500 B`** (`index`, `Projected`) | Low — preserve 100% of `data-testid`s, ARIA attrs, `OR-14` `633`-entry `hover-help-coverage.test.ts`, Tier-A `>= 93%`, & `83/83` Layer 2 `01`–`18` `0.0000%` drift |
| **3** | **`W16-R3`** | **`cad.worker.ts` (`208.2 KB`), `occt-wasm-kernel.ts` (`242.1 KB`) & `document-session.ts` (`196.1 KB`) Handler/Validation Dedup:** Factor repeated geometry-extraction / mesh-packing / setup-sheet / parameter-validation blocks across the `14` largest `cad.worker.ts` handlers, `occt-wasm-kernel.ts` (`8,102 LOC`), and `document-session.ts` (`6,457 LOC`, grew `+16.3 KB` in W15). **Strict Hot-Loop Guard:** Zero edits inside `booleanOp` / `makeFillet` hot loops (`P-07 = 444.982 ms <= 500 ms`!). | Combined rendered JS = **`646,447 B`** (`~100 KB` standalone Br11); `4–6%` pure structural dedup | **`-3,500 to -6,000 B`** (`cad.worker`, `Projected`) | Low — verify `P-07 <= 500 ms`, `K-08`, `P-13 = 0`, `F-07`/`F-08`, and re-snap `document-session.ts` Stryker line-range splits if lines shift |
| **4** | **`W16-R4`** | **Cross-Chunk Duplication (`6` Runtime Modules, `15,073 B` Min-Dup) + `sketch-overlay.ts`/`sketch-session.ts`/`viewport.ts` (`234.4 KB` Rendered) Consolidation:** Eliminate unnecessary main-thread imports of `nurbs-eval.ts` (`4,310 B`), `sketch-spline-eval.ts` (`8,995 B`), `sketch-spline.ts` (`3,492 B`), `precision-profile.ts` (`3,842 B`), `sketch-schema.ts` (`2,252 B`); factor compact SVG-node (`242` `.setAttribute()` calls in `index`) & gizmo/line builders in `sketch-overlay.ts` (`68.4 KB`), `sketch-session.ts` (`81.9 KB`), and `viewport.ts` (`84.1 KB`). | `15,073 B` cross-chunk min-dup + `234,367 B` rendered sketch/viewport JS | **`-2,000 to -3,500 B`** (`index` + `cad.worker`, `Projected`) | Low — preserve `boundaries.test.ts 5/5`, `0` WebGL leaks, `P-09`/`P-10`, `83/83` Layer 2 `01`–`18` |
| — | **Stage 0 Total** | **`W16-R1` (exact) + `W16-R2` + `W16-R3` + `W16-R4`** | **Zero new deps; `3` `.js` assets; `0` immutable-lock touches** | **`-13,308 to -20,308 B`** *(`~-16,800 B` midpoint)* | **Hard Cap `<= 478,000 B` (`>= 22,000 B` reserve) / Target `<= 474,000 B` (`>= 26,000 B` reserve)** |

---

### 1.5 Binding Per-Stage / Per-Track `P-18` Hard Cap Ladder for Wave 16 (`v1.5.0`)

Every PR is gated by immutable `node scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM):

#### Ladder A — Adopted When Wave 16 Gross JS `> +6,500 B` (e.g., `INFRA-WASM-2` + `G-11` #4 Direct Face Edit OR Multi-Pillar UI Wave)

| Wave 16 Stage / Track | Expected Br11 JS Delta | Target App JS (`B`) | **Hard Cap (`B`)** | Reserve vs `500,000 B` | WASM Cap (`B`) | `.js` Assets | `dist/sw.js` |
| :--- | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| **Baseline (`v1.4.0` `66a711d`)** | `0 B` | `489,206 B` | `495,000 B` | `10,794 B` | `4,620,162 B` | `3` | `2,717 B` |
| **Stage 0A (`W16-STAGE0A-P18-RECLAMATION`)** *(MANDATORY FIRST)* | **`-13,308 to -20,308 B`** | **`<= 474,000 B`** | **`<= 478,000 B`** | **`>= 22,000 B`** *(Target `>= 26,000 B`)* | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,750 B`** |
| **Stage 0B (`W16-STAGE0B-INFRA-WASM-2`)** *(MANDATORY WASM GATE)* | **`+650 to +2,000 B`** *(new `occt-wasm` TS glue)* | **`<= 476,000 B`** | **`<= 480,000 B`** | **`>= 20,000 B`** | **`<= 4,800,000 B`** *(Target; `<= 5,000,000 B` immutable)* | **`3`** | **`<= 2,750 B`** |
| **Phase 16A — Track A (`Q-01` / `Q-04` CI Closure)** | **`+0 B`** *(strict)* | `<= 476,000 B` | **`<= 480,000 B`** *(`+0 B` vs Stage 0B)* | **`>= 20,000 B`** | Unchanged vs Stage 0B | **`3`** | **`<= 2,750 B`** |
| **Phase 16A — Track B (`G-11` #4 Direct Face Edit Core)** | **`+3,000 to +7,000 B`** *(headless kernel + `occt-wasm` adapter)* | `<= 483,000 B` | **`<= 487,000 B`** | **`>= 13,000 B`** | Unchanged vs Stage 0B | **`3`** | **`<= 2,800 B`** |
| **Phase 16B — Track C (`W16-APP-INTEGRATION`)** | **`+3,500 to +8,000 B`** *(minus 2-pass `W16-R1` refresh)* | **`<= 490,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** *(Target `>= 10,000 B`)* | Unchanged vs Stage 0B | **`3`** | **`<= 2,900 B`** |
| **Stage Close (`v1.5.0`)** | **`+0 B`** | **`<= 490,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | **`<= 4,800,000 B`** *(Target; `<= 5,000,000 B` immutable)* | **`3`** | **`<= 2,900 B < 5,000 B`** |

#### Ladder B — Adopted Strictly When Wave 16 Is Lean `+0 B` WASM (`<= +6,500 B` Gross JS, Stage 0 Waived)

| Wave 16 Stage / Track | Expected Br11 JS Delta | Target App JS (`B`) | **Hard Cap (`B`)** | Reserve vs `500,000 B` | WASM Cap (`B`) | `.js` Assets | `dist/sw.js` |
| :--- | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| **Baseline (`v1.4.0` `66a711d`)** | `0 B` | `489,206 B` | `495,000 B` | `10,794 B` | `4,620,162 B` | `3` | `2,717 B` |
| **Phase 16A — `Q-01` CI Closure Track** | **`+0 B`** *(strict)* | `489,206 B` | **`<= 489,206 B`** | **`10,794 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,750 B`** |
| **Phase 16A — Lean Headless Shop Feature Track(s)** | **`+0 to +3,000 B`** *(unwired domain pkg `+0 B`; kernel `+<=3 KB`)* | `<= 491,500 B` | **`<= 492,500 B`** | **`>= 7,500 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,800 B`** |
| **Phase 16B — App Integration + Mandatory Two-Pass `W16-R1` (`-3,308 B`)** | **`+2,500 to +5,000 B` gross / `-800 to +1,700 B` net** | **`<= 492,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,900 B`** |
| **Stage Close (`v1.5.0`)** | **`+0 B`** | **`<= 492,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | **`4,620,162 B` (`+0 B`)** | **`3`** | **`<= 2,900 B < 5,000 B`** |

---

## 2. Pillar 1 & 2 — `INFRA-WASM-2` Systems, Binary Size, CI Supply-Chain & Risk Audit

### 2.1 Live Audit of `wasm/**`, `.github/workflows/build-occt-wasm.yml` & `package-lock.json`

Direct inspection of `wasm/upstream.json`, `wasm/scripts/build-local.sh`, `wasm/patches/**`, `.github/workflows/build-occt-wasm.yml`, `package-lock.json:4903-4909,6050-6059`, and live `gh release list --repo dwaynechristopher73/sjcad-occt-wasm`:

- **Pinned Package & Lockfile Supply Chain:**
  - `occt-wasm@5.18.6-sjcad.1` resolved from public GitHub Release `https://github.com/dwaynechristopher73/sjcad-occt-wasm/releases/download/occt-wasm-5.18.6-sjcad.1/occt-wasm-sjcad-5.18.6-sjcad.1.tgz` (`sha512-XhHXzGxbB7nLspwkWdALV70oLKRQmBTahfkY0IeNZ5jPl11tu5hLpdnPHeMHORcH00DZatGIp8DyeH61pS6Wlg==`).
  - Why companion repo `dwaynechristopher73/sjcad-occt-wasm` is mandatory: `dwaynechristopher73/sjcad` is **private**, so unauthenticated `npm ci` on GitHub Actions / local dev returns HTTP 404 against `sjcad` releases. Only the open-source `occt-wasm` patchset, `THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only WITH OCCT-exception-1.0` + `MIT OR Apache-2.0`), `.tgz`, and `SHA256SUMS` live in the public companion repo (`0 B` binary bloat in `sjcad`'s `.git`).
  - **Historical Build Telemetry:** `gh run list --workflow build-occt-wasm.yml` returned `[]` (`0` runs on `sjcad` CI) — `INFRA-WASM-1` (`occt-wasm-5.18.6-sjcad.1`) was compiled locally via zero-sudo `wasm/scripts/build-local.sh` on the owner's 32-thread Ryzen 9 3950X desktop and uploaded to `dwaynechristopher73/sjcad-occt-wasm`.
- **Toolchain & Compiler Flags (`wasm/upstream.json` + `wasm/scripts/build-local.sh:135-259`):**
  - Pinned upstream: `andymai/occt-wasm@v5.18.6` (`b0897c04`) + `andymai/OCCT` `wasm-patches-v8` (`a9620f61`), `emsdk 5.0.3`, `cmake 3.31.6`, `ninja 1.12.1`.
  - Flags: `-pthread -fwasm-exceptions -msimd128 -mtail-call` + `-sMALLOC=mimalloc` + `PTHREAD_POOL_SIZE <= 6` + `INITIAL_MEMORY = 128 MiB` + `MAXIMUM_MEMORY = 2 GiB` + `STACK_SIZE = 2 MiB` + **NO `-flto`** (`flto: false`) + `wasm-opt -O4 --converge --gufa`.
  - Selective optimization (`wasm/patches/occt/002-cmake-selective-oz.patch`): `-Oz` on `DataExchange` and `ApplicationFramework`; `-O3 -msimd128` preserved on `FoundationClasses`, `ModelingData`, `ModelingAlgorithms` (`P-07 = 444.982 ms <= 500 ms`, `55.0 ms` margin!).
  - Linked `23` OCCT static toolkits (`build-local.sh:155-161`): `TKernel`, `TKMath`, `TKG2d`, `TKG3d`, `TKGeomBase`, `TKBRep`, `TKGeomAlgo`, `TKTopAlgo`, `TKPrim`, `TKBO`, `TKBool`, `TKHLR`, `TKFillet`, `TKOffset`, `TKShHealing`, `TKMesh`, `TKCDF`, `TKLCAF`, `TKCAF`, `TKXSBase`, `TKXCAF`, `TKDESTEP`, `TKDE`.
  - Excluded `22` toolkits (`wasm/upstream.json:35-58`): `libTKDEIGES.a`, `libTKDEGLTF.a`, `libTKRWMesh.a`, `libTKDESTL.a`, `libTKStd*.a`, `libTKBin*.a`, `libTKXml*.a`, `libTKTObj.a`, `libTKDE{VRML,OBJ,PLY,Cascade}.a`, `libTKXMesh.a`, **`libTKFeat.a`** (`L56`), and `libTKHelix.a`.

---

### 2.2 Forensic OCCT Toolkit Linkage & WASM Brotli `q=11` Size Audit for `G-11` #4 Bindings

Current WASM headroom is **`379,838 B`** below immutable `5,000,000 B` and **`179,838 B`** below `build-local.sh`'s `4,800,000 B` target budget (`wasm/upstream.json:59`). Live inspection of `build-local.sh:155-161`, `wasm/upstream.json:35-58`, and `node_modules/occt-wasm/dist/index.js` (`222` methods) yields an exact toolkit-by-toolkit linkage map:

| Proposed `INFRA-WASM-2` C++ Binding | OCCT Class & Toolkit | Currently Built & Linked? | Projected WASM Br11 Delta | Projected JS Glue Delta (`index.js`) | Engineering Assessment |
| :--- | :--- | :---: | ---: | ---: | :--- |
| **`offsetFacesWithHistory`** (`SetOffsetOnFace`) | `BRepOffset_MakeOffset::SetOffsetOnFace` (`libTKOffset.a`) | **YES — ALREADY LINKED!** (`occt.offset` / `offsetWithHistory` already use `BRepOffset_MakeOffset`) | **`+4 to +12 KB`** *(Projected)* | `+250 to +450 B` | **HIGH VALUE / TINY COST.** Unlocks true per-face offset/move across planar, cylindrical, conical, and curved faces with `EvolutionData` history! |
| **`reshapeFacesWithHistory`** (`BRepTools_ReShape`) | `BRepTools_ReShape` / `ShapeBuild_ReShape` (`libTKBRep.a` / `libTKShHealing.a`) | **YES — ALREADY LINKED!** | **`+2 to +6 KB`** *(Projected)* | `+200 to +350 B` | **HIGH VALUE / TINY COST.** Clean face deletion/replacement & topology surgery without silent no-ops. |
| **`defeatureWithHistory`** | `BRepAlgoAPI_Defeaturing::History()` (`libTKBO.a`) | **YES — ALREADY LINKED!** (`occt.defeature` is already compiled into `.wasm` and only pruned in JS at `occt-wasm-vite-plugin.ts:110`!) | **`+2 to +5 KB`** *(Projected)* | `+200 to +350 B` | **HIGH VALUE / TINY COST.** Fixes Wave 15's history-less `defeature` gap so persistent naming (`F-06`) never silently rebinds downstream features! |
| **Optional Bonus: `gTransformWithHistory`** *(closes Wave 13 `OR-16` anisotropic B-Rep gap!)* | `BRepBuilderAPI_GTransform` + `gp_GTrsf` (`libTKMath.a` + `libTKTopAlgo.a`) | **YES — ALREADY LINKED!** | **`+2 to +5 KB`** *(Projected)* | `+150 to +250 B` | **HIGH BONUS ROI.** Eliminates `ANISOTROPIC_BREP_UNSUPPORTED` for DLP resin XY vs Z differential shrink (`OR-16`) at near-zero WASM cost. |
| **`BRepFeat_MakeDPrism`** | `BRepFeat_MakeDPrism` + `LocOpe_*` (**`libTKFeat.a`**) | **NO — EXCLUDED AT `wasm/upstream.json:56` & OMITTED FROM `build-local.sh:155-161`!** | **`+55 to +120 KB`** *(`-O3`) / `+35 to +75 KB` (`-Oz`) — `Unverified — needs spike`* | `+250 to +450 B` | **DO NOT LINK `libTKFeat.a` BY DEFAULT!** Pulls an entire new OCCT toolkit (`BRepFeat` + `LocOpe`), consuming `30–67%` of the `179.8 KB` target reserve when `occt.draftPrism` + `booleanOp` + `SetOffsetOnFace` ALREADY cover boss/pocket/face push-pull! |

**Net WASM Size Projection:**
- **Recommended Lean `INFRA-WASM-2` (NO `libTKFeat.a` — `SetOffsetOnFace` + `BRepTools_ReShape` + `defeatureWithHistory` [+ optional `gp_GTrsf`]):** **`~4,630,000–4,648,000 B`** (`+10 to +28 KB` Br11; **`152–170 KB` below `4.800 MB` target**, **`352–370 KB` below `5.000 MB` immutable limit!**) and **`+650 to +1,400 B` Br11 JS** in `occt-wasm/dist/index.js` (`cad.worker`).
- **With `libTKFeat.a` (`BRepFeat_MakeDPrism`):** **`~4,685,000–4,768,000 B`** (`Unverified — needs spike`, risks brushing the `4,800,000 B` `build-local.sh` hard assertion). **Recommendation: EXCLUDE `libTKFeat.a` unless a live local spike proves a strict requirement AND keeps WASM `<= 4,750,000 B`.**

---

### 2.3 Execution Mechanics, Supply-Chain Coupling & Scheduling Risks

1. **Exact Release Mechanics (`INFRA-WASM-2`):**
   - Edit `wasm/upstream.json` (`5.18.6-sjcad.1 -> 5.18.6-sjcad.2`), `wasm/patches/facade/001-*.patch` & `002-*.patch` (zero OCCT `BOPAlgo` hot-path edits so `P-07 = 445 ms` stays untouched!).
   - **Compile Locally via `wasm/scripts/build-local.sh` (Recommended) vs CI `build-occt-wasm.yml`:**
     - **32-thread desktop (`Ryzen 9 3950X`):** `~12–20 min` cold OCCT compile (or `~2–4 min` incremental if `.wasm-toolchain/build/occt` is warm) + `wasm-opt -O4` (`~1–2 min`) + automatic `<= 4.800 MB` Brotli gate + `SHA256SUMS` + npm `sha512`.
     - **2-vCPU GitHub Actions `build-occt-wasm.yml`:** `~60–110 min` cold compile (`Unverified — needs spike`; 0 historical runs on `sjcad`) — high risk of burning wall-clock if iterated in CI. Use `build-local.sh` for fast build/iteration and publish via `gh release create occt-wasm-5.18.6-sjcad.2 --repo dwaynechristopher73/sjcad-occt-wasm` (OR dispatch `build-occt-wasm.yml` with `publish_release: true` once verified, requiring `OCCT_WASM_RELEASE_TOKEN`).
   - Update `packages/kernel/package.json` + `package-lock.json` (`sha512` integrity hash) + run full `npm ci` verification + **live 3-OS `E-02` determinism run** (`ubuntu`/`macos`/`windows`).
2. **Mandatory Staging Invariant:**
   - **NEVER** bury `INFRA-WASM-2` inside a parallel Phase 16A feature track! If adopted, `INFRA-WASM-2` **MUST merge in Stage 0** (either combined with Stage 0 `P-18` Reclamation or as an immediately sequential `Stage 0b` Gate PR) with the immutable `occt-wasm-5.18.6-sjcad.2` release LIVE on `dwaynechristopher73/sjcad-occt-wasm` and `P-02`/`P-07`/`P-12`/`P-13`/`K-01..K-11`/`E-01` verified green BEFORE any Phase 16A feature track branches!

---

### 2.4 Hamilton's Independent Systems & Physical Shop Verdict: Execute `INFRA-WASM-2` + `G-11` #4 Now vs Defer?

> **Hamilton's Independent Verdict:** **`CONDITIONAL GO FOR WAVE 16 (LEAN INFRA-WASM-2 WITHOUT libTKFeat.a + G-11 #4 DIRECT FACE EDIT), STRICTLY GATED ON (1) STAGE 0 P-18 RECLAMATION <= 478,000 B, (2) CONFIRMED COMPANION-REPO RELEASE ACCESS TO dwaynechristopher73/sjcad-occt-wasm, AND (3) STAGE 0 WASM GATE PASSING P-07 <= 500 ms BEFORE PHASE 16A BRANCHES.`**

- **Physical Shop Value Assessment (`OWNER-INPUTS.md`):**
  - **Industrial Machinery (#2 vertical — Bridgeport DRO `MG-3`, CNC Mill `MG-2`, Investment Casting `MG-4`) & Horology (#3 vertical — Watch Case `HG-1`):** `G-11` #4 (`Offset Face` via `SetOffsetOnFace`, `Delete/Heal Face` via `defeatureWithHistory`, `Replace/Reshape Face` via `BRepTools_ReShape`) directly solves real shop pain that parametric feature trees cannot fix on imported STEP files: tuning a cast buckle tang slot by `+0.15 mm` after resin/bronze shrink trials, resizing an imported bearing seat by `+0.012 mm` for ISO `H7/g6` fit, or defeature-cleaning fillets/logos on vendor STEP castings before CNC fixture/CAM toolpathing. It also closes SJ Cad's **final `G-11` SolidWorks/Fusion parity gap (#4 of #4)**! Bundling `gp_GTrsf` (`+~3 KB` WASM) simultaneously closes Wave 13's `OR-16` anisotropic B-Rep mold compensation limitation for DLP resin XY vs Z shrink!
  - **Leathercraft (#1 vertical in `OWNER-INPUTS.md` §1):** Leather workflows (`LG-1..LG-5`) do **not** require `INFRA-WASM-2` — they benefit from `+0 B` WASM daily-shop tooling (e.g., interactive 2D pattern nesting / leather BOM / shop-floor sheet/strap tooling) or buckle/hardware casting fixes (`MG-4`, which DOES benefit from `G-11` #4!).
- **Systems Risk Assessment:** Because `SetOffsetOnFace`, `BRepTools_ReShape`, `defeatureWithHistory`, and `gp_GTrsf` ALL live in **already-linked OCCT toolkits** (`TKOffset`, `TKBRep`, `TKBO`, `TKTopAlgo`), lean `INFRA-WASM-2` adds only **`~+10–28 KB` Br11 WASM** (`~4.64 MB` vs `4.80 MB` budget / `5.00 MB` hard cap) and touches **zero** `BOPAlgo` hot paths (`P-07` stays `~445 ms <= 500 ms`). The ONLY real execution risk is operational (companion-repo release publish + `build-local.sh` toolchain bootstrap). If `@adams` / Owner wants **zero external-repo release dependency** in Wave 16, deferring `INFRA-WASM-2` to Wave 17 and shipping a lean `+0 B` WASM daily-shop Wave 16 (Ladder B) is a clean, lower-risk fallback.

---

## 3. Pillar 1 — `Q-04` ESLint & `Q-01` 2-vCPU CI Runner-Minute Economics Audit

### 3.1 Live `Q-04` ESLint Audit (`scripts/run-lint.mjs` — `500` Files / `5` Groups)

Measured live on `/tmp/sjcad-plan-wave-16` (`v1.4.0`, `exitCode = 0`, `0` errors, `0` warnings):

| `LINT_GROUPS` Bucket (`scripts/run-lint.mjs`) | Linted File Count | Live Wall-Clock (`s`) | Share / Critical Path |
| :--- | :---: | ---: | :--- |
| **`kernel-and-scripts`** (`packages/kernel`, `scripts`, `eslint.config.mjs`) | **`136`** | **`11.19 s`** | **CRITICAL PATH (`0.81 s` to `< 12 s` target / `3.81 s` to `< 15 s` gate)** |
| `app-suites` (`packages/app/{tests,e2e,handson,perf}`, `vite.perf.config.ts`) | `79` | `10.23 s` | `0.96 s` below critical path |
| `app-src` (`packages/app/src`, `*-plugin.ts`) | `55` | `9.65 s` | `1.54 s` below critical path |
| `domain-interchange-leather` (`packages/{interchange,leather}`) | `142` | `9.25 s` | `1.94 s` below critical path |
| `domain-horology-asm-cam` (`packages/{horology,assembly,cam}`) | `88` | `9.19 s` | `2.00 s` below critical path |
| **Total (`5` Parallel Groups)** | **`500` files** | **`11.19 s`** *(W15 Close `11.21 s`)* | **PASS (`< 12.0 s` target / `< 15.0 s` gate)** |

- **Binding `Q-04` Verdict (`SPLIT 5 -> 6 GROUPS PROACTIVELY IF WAVE 16 ADDS > 10 FILES TO packages/kernel; OTHERWISE KEEP 5 GROUPS`):**
  - `kernel-and-scripts` (`136` files, `11.19 s`) has only **`0.81 s`** left before the `< 12.0 s` soft target (though `3.81 s` below the `< 15.0 s` hard gate). If Wave 16 adds `> 10` `.ts` files to `packages/kernel` (e.g., `G-11` #4 direct-edit modules + tests), `kernel-and-scripts` projects to **`~11.7–12.4 s`**.
  - Splitting `kernel-and-scripts` into `kernel-src-and-scripts` (`packages/kernel/src`, `scripts`, `eslint.config.mjs` — `~78` files) and `kernel-tests` (`packages/kernel/tests` — `~58` files) (`5 -> 6` groups) cuts wall-clock to **`~10.2 s` (`< 12.0 s` with `~1.8 s` headroom)** while keeping 6-process peak RSS **`~2.9–3.8 GB << 7.0 GB`** on `ubuntu-latest` CI. Recommended: execute the clean `5 -> 6` split inside Track A (`Q-01`/`Q-04` CI Hardening) if `ADR 028` adds `> 10` kernel files; otherwise keep `5` groups untouched (`+0 B` `P-18`).

---

### 3.2 Forensic `Q-01` 2-vCPU CI Economics Audit (`gh run view 47300322590`)

Live telemetry pulled via `gh run view 47300322590` (`40` StrykerJS shards + `1` `summarize` job on 2-vCPU / `7 GB` `ubuntu-latest` runners) reveals a **critical empirical correction** to the Wave 15 Close estimate (`"3 timeouts + 9 shards in 50–83 min"`): in reality, **`21 / 40` shards exceeded `45.00 min`** (**`3` timed out at `90.27–90.28 min`**, **`14` passed in `50.02–82.73 min`**, and **`4` passed in `46.12–49.47 min`**), burning **`1,826.23` total runner-minutes**!

#### Complete Live Telemetry of All `21` Shards Exceeding `45.00 min` in Run `47300322590`

| # | Shard (`40`-Shard Matrix) | CI Result | Elapsed (`m`) | Dry Run (`tests / wall [net]`) | Progress / Mutants (`to` = timeouts) | Implied 2-vCPU Full Time | Dominant Root Cause |
| :-: | :--- | :---: | ---: | :--- | :--- | ---: | :--- |
| 1 | **`kernel-solver-dogleg`** | **`cancelled`** | **`90.28 m`** | `155t / 42s [net 29.85s]` | `70% (2,182/2,429, to=110)` | **`~128 m`** | **OCCT tests in pure-TS solver shard (`29.9 s` net!) + `110` timeouts** |
| 2 | **`cam-milling-25d-b`** | **`cancelled`** | **`90.28 m`** | `15t / 12s [net 9.47s]` | `73% (1,095/1,525, to=27)` | **`~124 m`** | **Heavy 2.5D adaptive clearing test (`9.5 s` net) on `1,525` mutants** |
| 3 | **`kernel-profile-topo`** | **`cancelled`** | **`90.27 m`** | `190t / 40s [net 28.19s]` | `55% (1,942/3,393, to=25)` | **`~164 m`** | **OCCT tests (`28.2 s` net!) + `3,393` mutants (grew w/ `sketch3d-schema`)** |
| 4 | `assembly-mate-solver` | `success` | **`82.73 m`** | `18t / 4s [net 0.87s]` | `99% (4,020/4,021, to=122)` | `82.73 m` | **`4,021` mutants (`mate-residuals` + `mate-solver`) + `122` timeouts** |
| 5 | `kernel-document-d` | `success` | **`80.23 m`** | `134t / 28s [net 19.48s]` | `99% (1,404/1,405, to=0)` | `80.23 m` | **`0` timeouts — pure OCCT per-mutant latency (`3.4 s/mut`) on `1,405` muts** |
| 6 | `interchange-2d-ir-poly` | `success` | **`74.98 m`** | `77t / 10s [net 3.18s]` | `99% (2,402/2,410, to=103)` | `74.98 m` | **`2,410` mutants across `4` files + `103` timeouts** |
| 7 | `kernel-feature-schema-b` | `success` | **`66.10 m`** | `164t / 32s [net 22.91s]` | `99% (2,249/2,250, to=0)` | `66.10 m` | **`0` timeouts — OCCT test fan-out on `2,250` mutants (`1.8 s/mut`)** |
| 8 | `cam-multiaxis-sim` | `success` | **`65.33 m`** | `29t / 5s [net 1.91s]` | `100% (3,300/3,302, to=28)` | `65.33 m` | **`3,302` mutants (`tridexel-collision` + `multiaxis` + `knife-cam`)** |
| 9 | `leather-unroll-analytic` | `success` | **`63.28 m`** | `34t / 8s [net 2.71s]` | `99% (2,815/2,823, to=17)` | `63.28 m` | **`2,823` mutants across `6` files** |
| 10 | `interchange-2d-dxf-svg` | `success` | **`59.28 m`** | `66t / 7s [net 1.48s]` | `99% (2,530/2,531, to=18)` | `59.28 m` | **`2,531` mutants across `3` files** |
| 11 | `interchange-2d-knife-hpgl` | `success` | **`58.95 m`** | `73t / 17s [net 12.49s]` | `99% (1,857/1,858, to=16)` | `58.95 m` | **`12.5 s` net dry-run on `1,858` mutants** |
| 12 | `kernel-persistence` | `success` | **`57.18 m`** | `164t / 33s [net 23.37s]` | `99% (3,131/3,142, to=1)` | `57.18 m` | **OCCT tests (`23.4 s` net) + `3,142` mutants** |
| 13 | `kernel-solver-la-sparse` | `success` | **`56.52 m`** | `155t / 37s [net 27.73s]` | `99% (1,353/1,378, to=165)` | `56.52 m` | **OCCT tests in pure-TS solver shard (`27.7 s` net!) + `165` timeouts** |
| 14 | `cam-ir-tools-dialects` | `success` | **`53.63 m`** | `34t / 4s [net 1.18s]` | `99% (2,865/2,872, to=11)` | `53.63 m` | **`2,872` mutants across `4` files** |
| 15 | `kernel-document-c` | `success` | **`50.28 m`** | `134t / 32s [net 23.03s]` | `99% (1,322/1,323, to=3)` | `50.28 m` | **OCCT tests on `1,323` mutants** |
| 16 | `leather-unroll-squish-a` | `success` | **`50.28 m`** | `34t / 7s [net 4.05s]` | `99% (1,918/1,924, to=133)` | `50.28 m` | **`133` timeouts + `1,924` mutants (`sparse-ldl` + `squish-back`)** |
| 17 | `leather-patterns-core` | `success` | **`50.02 m`** | `107t / 8s [net 2.30s]` | `99% (2,935/2,937, to=56)` | `50.02 m` | **`2,937` mutants across `5` files + `56` timeouts** |
| 18 | `leather-unroll-squish-b` | `success` | **`49.47 m`** | `34t / 9s [net 4.14s]` | `99% (1,366/1,369, to=36)` | `49.47 m` | `squish-solver.ts` (`1,369` heavy mutants) |
| 19 | `kernel-document-a` | `success` | **`49.05 m`** | `134t / 39s [net 27.58s]` | `99% (1,251/1,254, to=3)` | `49.05 m` | **OCCT tests on `1,254` mutants** |
| 20 | `interchange-verify-2d` | `success` | **`46.52 m`** | `30t / 2s [net 0.33s]` | `99% (3,177/3,186, to=40)` | `46.52 m` | **`3,186` mutants** |
| 21 | `kernel-constraints` | `success` | **`46.12 m`** | `158t / 36s [net 24.70s]` | `99% (1,706/1,727, to=4)` | `46.12 m` | **OCCT tests in pure-TS solver shard (`24.7 s` net!)** |

*(Remaining `19` passing shards ran `12.43 m` [`kernel-feature-schema-a`] to `39.87 m` [`cam-backplot`]; `Merge 40 Shards` ran `3.17 m`; total = **`1,826.23` runner-minutes**.)*

#### Three Critical Systems Findings Explaining Run `47300322590`

1. **`--concurrency 2` Was Already StrykerJS's Default on 2-vCPU Runners (`concurrency-token-provider.js:19-24,47-49`):**
   - Direct inspection of `node_modules/@stryker-mutator/core/dist/src/concurrent/concurrency-token-provider.js:47-49` proves `availableParallelism <= 4` ALREADY defaults to `concurrency = availableParallelism = 2` (`1 checker + 1 test runner` during type-checking). Live log `144929960793` (`assembly-mate-solver`) confirmed `Creating 1 checker process(es) and 1 test runner process(es)` running at a steady `~48–60 mutants/min` for all `82.73 m`! Therefore, `--concurrency 2` alone cannot cut a `4,021`-mutant shard below `45 min` on a 2-vCPU Azure VM (`~2,000` fast pure-TS mutants ≈ `35–42 min` on 2 vCPUs).
2. **Pure-TS Kernel Solver/Schema Shards Still Pay a `25–30 s` OCCT-WASM Tax:**
   - `packages/kernel/vitest.stryker.config.ts` retains `15` pure-TS tests AND `15` OCCT/`DocumentSession` tests. Because `vitest.related: true` traces transitive imports through `document-session.ts`, pure-TS solver shards (`kernel-solver-dogleg` `90.28 m`, `kernel-solver-la-sparse` `56.52 m`, `kernel-constraints` `46.12 m`, and `profile-extractor`/`sketch3d-schema`/`datum-geometry`/`precision-profile` inside `kernel-profile-topo` `90.27 m`) execute **155–190 tests (`24.7–29.9 s` net OCCT dry-run)**!
   - **Score-Preserving Acceleration:** Introduce a dedicated **`packages/kernel/vitest.stryker-pure.config.ts`** (running strictly the `15` pure-TS test suites, `< 1 s` dry-run) for the pure-TS solver/schema shards (`dogleg`, `la-sparse`, `constraints`, `profile-extractor`/`sketch3d-schema`/`precision-profile`/`datum-geometry`), while keeping full `vitest.stryker.config.ts` on `DocumentSession`/`feature-schema`/`document-persistence`/`topology-naming`/`params-reorder`! Verify locally that `@sjcad/kernel` holds `>= 59.0% >= 58.0%` (`0` floor erosion). Projected savings: **`~160–220` runner-minutes** and `2–3×` speedup on all `4` pure-TS kernel shards!
3. **Exact Rebalancing Math & Runner-Minute Economics (`40 -> 52–54` Shards for True `<= 45 min` Across `100%` of Shards):**
   - Splitting ONLY the `3` timed-out shards (`40 -> 44–46` shards) still leaves **`14–18` shards in `46–83 min`** — violating the `<= 45 min` hard target and risking Azure VM jitter timeouts (`assembly-mate-solver` at `82.73 m` and `kernel-document-d` at `80.23 m` have `< 10 min` margin before `timeout-minutes: 90`!).
   - **Recommended Rebalance Plan (`40 -> 52–54` Shards + `vitest.stryker-pure.config.ts` on pure-TS kernel shards):**
     - **Kernel (`12 -> 16` shards):** Put `kernel-solver-dogleg` (split 2-way or pure-TS config -> `~28–38 m`), `kernel-solver-la-sparse` (pure-TS config -> `~20–28 m`), `kernel-constraints` (pure-TS config -> `~18–25 m`), split `kernel-profile-topo` into `kernel-profile-schema` (`profile-extractor`, `sketch3d-schema`, `datum-geometry`, `precision-profile` on pure-TS config -> `~22–32 m`) + `kernel-topo-naming` (`topology-naming.ts` on full config -> `~20–28 m`), split `kernel-document-d` 2-way (`d1`/`d2`, `~40 m` each) + rebalance `document-session.ts` across `5` clean method-boundary shards (`a`..`e`, `~32–42 m`), split `kernel-feature-schema-b` 2-way (`b1`/`b2`, `~33 m` each), split `kernel-persistence` 2-way (`a`/`b`, `~29 m` each).
     - **CAM (`7 -> 11` shards):** Split `cam-milling-25d-b` (`~124 m` implied) **3-way** (`b1`/`b2`/`b3`, `~38–42 m` each — `milling-25d.ts` becomes `4` clean blank-line shards!), split `cam-multiaxis-sim` (`65.3 m`) 2-way (`tridexel-collision.ts` vs `multiaxis-kinematics.ts,knife-cam-adapter.ts` -> `~32–35 m`), split `cam-ir-tools-dialects` (`53.6 m`) 2-way (`gcode-core.ts` vs `cam-ir,tool-library,dialects` -> `~27 m`).
     - **Assembly (`2 -> 3` shards):** Split `assembly-mate-solver` (`82.7 m`, `4,021` mutants) 2-way (`mate-residuals.ts` + `mate-solver.ts:1-L` vs `mate-solver.ts:L+1-999999`, or `mate-residuals.ts` + 2-way `mate-solver.ts` [`2 -> 4`] -> `~28–40 m`!).
     - **Interchange (`7 -> 10` shards):** Split `interchange-2d-ir-poly` (`75.0 m`) 2-way (`~37 m`), `interchange-2d-dxf-svg` (`59.3 m`) 2-way (`~30 m`), `interchange-2d-knife-hpgl` (`59.0 m`) 2-way (`~30 m`), and optionally `interchange-verify-2d` (`46.5 m`) if `> 45 m` (`+1` shard).
     - **Leather (`11 -> 14` shards):** Split `leather-unroll-analytic` (`63.3 m`) 2-way (`~31 m`), `leather-unroll-squish-a` (`50.3 m`) 2-way (`sparse-ldl` vs `squish-back` -> `~25 m`), `leather-patterns-core` (`50.0 m`) 2-way (`~25 m`), and optionally `leather-unroll-squish-b` (`49.5 m`) 2-way (`squish-solver.ts` -> `~25 m`).
   - **Exact Runner-Minute & RAM Economics (`52–54` Shards under `--concurrency 2`):**
     - **Peak single-shard runtime:** **`~25–42 min`** (**`<= 45 min` across `100%` of shards**, `>= 48 min` safety margin below `timeout-minutes: 90`!).
     - **Total runner-minutes per full run:** Base `1,826.2 m` − `~180–220 m` saved via `vitest.stryker-pure.config.ts` on pure-TS kernel shards + `~110 m` remaining work of the `3` previously timed-out shards + `~14` added shards × `~2.0 m` setup (`+28 m`) = **`~1,740–1,790 runner-minutes`** (`100%` COMPLETE GREEN — actually **fewer** runner-minutes than Wave 15's incomplete `1,826.2 m` run! Runs strictly weekly Sunday + `v*` tags -> `0` PR CI cost).
     - **Peak CI Runner RAM Ceiling (`--concurrency 2`):** `1` TS checker (`~450–700 MB`) + `1–2` Vitest workers (`~350–750 MB` pure-TS; `~850–1,050 MB` OCCT WASM w/ `128 MB` linear heap) = **`~1.5–2.6 GB` peak RSS (`< 3.0 GB` << `7.0 GB` `ubuntu-latest` limit, `>= 4.4 GB` headroom)**.

---

### 3.3 Forensic Audit of the Missing-Shard / Missing-File Completeness Guard (`scripts/run-mutation-summary.mjs`)

**Exact Root Cause of Wave 15's Silent Incomplete Pass (`scripts/run-mutation-summary.mjs:382-389`):**
```js
for (const pkg of MUTATION_PACKAGES) {
  const shardList = grouped.get(pkg.packageName);
  if (!shardList || shardList.length === 0) {
    if (requireAllPackages) {
      failures.push(`Missing required mutation report for ${pkg.packageName}`);
    }
    continue;
  }
```
Because `summarizeMutationReports` ONLY verified `shardList.length > 0` per package, when `3` shards timed out on run `47300322590` (`kernel-solver-dogleg`, `kernel-profile-topo`, `cam-milling-25d-b`), `@sjcad/kernel` still had `10/12` shards and `@sjcad/cam` had `6/7` shards -> `summarize` exited **`0` PASS** while silently dropping **`7,347` mutants** (`71,161` vs `78,508`)!

**Mandatory Two-Layer Completeness Guard (Proven Zero False Positives & Zero False Negatives):**

1. **Layer A — Exact Canonical Shard Completeness (`--require-all-packages` / `requireAllShards`):**
   - For every `pkg` in `MUTATION_PACKAGES`, if inputs are shard-scoped (`shardList` does not contain the single full-package id `pkg.id`), verify:
     - `seenShardIds === new Set(pkg.shards)` (zero missing canonical shard IDs AND zero duplicate shard IDs!).
   - **Why Layer A alone is mandatory (prevents false negatives on line-range splits!):** When `cam-milling-25d-b` (`milling-25d.ts:1125-999999`) timed out on run `47300322590`, `cam-milling-25d-a` (`:1-1124`) STILL emitted `src/toolpaths/milling-25d.ts` in `report.files`! A file-only check would have **missed** the dropped half of `milling-25d.ts` (`1,525` mutants!). Checking exact canonical shard IDs catches dropped line-range halves with **`0` false negatives**.
2. **Layer B — Exact Configured `mutate` File Completeness:**
   - For every package present in a complete run (`requireAllPackages === true` OR single full-package input `shardId === pkg.id`), expand `packages/<dir>/stryker.config.json::mutate` globs to relative repo `.ts` paths on disk and verify every expected file path appears in the merged `report.files` keys (`0` omitted `stryker.config.json` modules — catching silent Stryker glob/filter mismatches!).
3. **Zero False-Positive Guarantee:**
   - Manual single-shard CI dispatches (`workflow_dispatch` with `inputs.shard != ''`) already omit `--require-all-packages` (`mutation.yml:362-365`), so single-shard developer diagnostics pass cleanly without triggering missing-shard errors.
   - Local full-package desktop runs (`discoverReportInputs(null)` reading `packages/*/reports/mutation/mutation.json` with `shardId === pkg.id`) satisfy Layer A (recognized full-package mode) AND are verified by Layer B (exact file completeness).
   - **Required Negative-Control Unit Tests (`packages/kernel/tests/w11-group-q-tools.test.ts`):** Must prove (1) dropping `1` full-file shard (`kernel-solver-dogleg`) under `requireAllPackages: true` FAILS (`allThresholdsPassed === false`, CLI exit `1`), (2) dropping `1` line-range half (`cam-milling-25d-b` while keeping `cam-milling-25d-a`) under `requireAllPackages: true` FAILS (`allThresholdsPassed === false`, CLI exit `1`), (3) omitting `1` `stryker.config.json` file from a full-package report FAILS, and (4) single-shard dispatch (`requireAllPackages: false`) PASSES with zero false positives.

---

## 4. Pillar 3 — Mandatory Per-PR & Stage Close Metrology & Physical Conversion Veto Gate: **Brief `H12` (`H12-T1`..`H12-T6`)**

Every Wave 16 PR (Stage 0, Phase 16A tracks, Phase 16B integration track, and Stage Close `v1.5.0`) requires **independent dual sign-off**: `@jay` (ADR `009`/`011`/`012`/`013` 3-layer QA gate) **AND** `@hamilton` issuing **`METROLOGY & CONVERSION CERTIFIED PASS`** against the exact binary checks below. Failure of ANY applicable check triggers **`REJECTED — ACCURACY / CONVERSION DEFECT`** blocking PR merge into `main`.

| Gate ID | Applies To | Mandatory Verification, Exact Numeric Tolerances & Negative-Control Traps | Required Executed Proof |
| :---: | :--- | :--- | :--- |
| **`H12-T1`** | **Every Wave 16 PR** *(Stage 0A, Stage 0B, 16A Tracks, 16B Track, Stage Close)* | **Immutable Locks, `P-18` Brotli `q=11` Ladder, Offline SW & Single-Side Worker Guard:** App JS static Brotli `q=11` `<=` per-stage hard cap (Ladder A / `ADR 028` 2-stage progression: **`<= 478,000 B`** Stage 0A [Target `<= 474,000 B`], **`<= 480,000 B`** Stage 0B JS / **`<= 4,800,000 B`** WASM, **`<= 480,000 B`** Track A [`+0 B` vs Stage 0B], **`<= 487,000 B`** Track B, **`<= 495,000 B`** Hard Cap / **`<= 490,000 B`** Target Track C & Stage Close `v1.5.0`; OR Ladder B lean `+0 B` WASM: `<= 489,206 B` CI track, `<= 492,500 B` headless track, **`<= 495,000 B`** Phase 16B & `v1.5.0`; immutable `500,000 B` ceiling); strictly **`3`** `.js` assets (`index`, `cad.worker`, `occt-wasm`); WASM `= 4,620,162 B` (`+0 B`) OR `<= 4,800,000 B` target / `<= 5,000,000 B` immutable if `ADR 028` authorizes `INFRA-WASM-2`; `dist/sw.js <= 2,900 B < 5,000 B` precaching `/manual.html` + all `/knowledge/*-v1.json` packs under `COOP`/`COEP`; **`0` edits** to `NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, or `179e171`'s `{ trackRenderInfo?: boolean }` in `three-browser-vite-plugin.ts`; Single-Side Worker Guard (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`); any Stage 0A reclamation proves **100% zero regression**: `K-08` byte-identical STEP/SVG/DXF, `w12-stage0-catalog-hydration.test.ts` 1:1 parity, `P-07 <= 500 ms`, `P-13 = 0`, `P-17 = 0`, and Layer 2 `01`–`18` **`0.0000%` unintended pixel drift** (`0` golden edits). | Live `node scripts/check-bundle-size.mjs`, `boundaries.test.ts 5/5`, `pwa-sw.test.ts`, `w12-stage0-catalog-hydration.test.ts`, `git diff --name-only` lock check, `E-01` offline E2E, and desktop Layer 2 `01`–`18` on Stage 0A. |
| **`H12-T2`** | **Phase 16A — `Q-01` / `Q-04` CI Closure Track** | **`Q-01` `100%` 2-vCPU Shard Completion, Completeness Guard Negative Controls & `Q-04` Budget (`+0 B` JS):** (a) Every shard in `.github/workflows/mutation.yml` finishes **`<= 45 min`** on live 2-vCPU CI (`0` timeouts, `0` `RuntimeError`s, peak RAM `< 3.0 GB << 7.0 GB`); (b) **`6/6` locked `thresholds.break` floors untouched & PASS** (`kernel 58%`, `interchange 36%`, `leather 36%`, `horology 33%`, `assembly 59%`, `cam 25%`; if `vitest.stryker-pure.config.ts` is added for pure-TS kernel shards, local `@sjcad/kernel` run proves `>= 59.0% >= 58.0%`); (c) `scripts/run-mutation-summary.mjs` enforces **BOTH** exact canonical shard-ID completeness AND exact `stryker.config.json::mutate` file completeness under `--require-all-packages`, with unit/CLI negative controls proving dropped full-file shard, dropped line-range half (`cam-milling-25d-b`), and omitted configured file ALL exit `1`, while single-shard `workflow_dispatch` exits `0`; (d) `Q-04` `npm run lint` finishes **`< 12.0 s`** (`0` errors, `0` warnings, `0` baseline overrides, programmatic `100%` file parity across `5` or `6` groups); (e) `P-18` delta strictly **`+0 B`**. | `w11-group-q-tools.test.ts` (incl. missing-shard, missing-range-half & missing-file negative controls), live `Q-04` timing, live 2-vCPU CI `mutation.yml` evidence, and `check-bundle-size.mjs` (`+0 B`). |
| **`H12-T3`** | **`INFRA-WASM-2` Stage 0 Gate PR** *(If Adopted by `ADR 028`; `N/A` if `+0 B` WASM Wave)* | **Reproducible Custom `occt-wasm` Binary, Compute Envelope & Cross-OS Metrology Gate:** (a) Text-only `wasm/**` (`0 B` binary in `.git`), public immutable release tarball on `dwaynechristopher73/sjcad-occt-wasm` pinned by `sha512` in `package-lock.json` + `SHA256SUMS` + `THIRD_PARTY_NOTICES.md` (`LGPL-2.1-only WITH OCCT-exception-1.0`), `flto: false`, `PTHREAD_POOL_SIZE <= 6`, `libTKHLR.a` retained, strictly `1` `.wasm` binary **`<= 4,800,000 B`** Br11 target (`<= 5,000,000 B` immutable); (b) Compute budgets PASS on desktop: **`P-02 <= 800 ms`** (Node & Browser Worker), **`P-07 <= 500 ms`** med (zero regression on `502+502` union), **`P-12 <= 2.5 GB`**, **`P-13 = 0`** leaks & `0` hanging threads on `dispose()`; (c) Full **`K-01`..`K-11`** metrology suite PASS (`K-02 <= 1e-10/1e-9`, `K-04` tolerance growth, `K-07` `0.05 mm` + `2,000 mm` mixed scale, `K-08` deterministic STEP/SVG/DXF, `K-09` chord error, `K-11` `isValidShape`); (d) **`E-01`** offline PWA reload remains `crossOriginIsolated === true` under `COOP`/`COEP`, and live 3-OS **`E-02`** (`linux`/`darwin`/`win32` + `matchesNodeKernel: true`) passes `100%` byte-identical! | `build-local.sh` log + `SHA256SUMS` + `npm ci` clean install, `infra-wasm-*.test.ts`, `bench-perf.ts` (`P-02`, `P-07`, `P-13`), `K-01..K-11` suite, `E-01` E2E, and live 3-OS `E-02` GitHub Actions run. |
| **`H12-T4`** | **Phase 16A — Flagship Wave 16 Headless Geometry / Domain Track(s)** | **Sub-Unit Precision Floor & 1:1 Physical Conversion Fidelity Gate:** (a) Canonical IEEE-754 `mm` Z-up math verified down to active profile floor (**`horology` `1e-4 mm` B-Rep / `1e-6 mm` solver**, **`machining` `1e-3 mm` / `1e-5 mm`**, **`leather` `5e-2 mm` / `1e-4 mm`**); (b) If `G-11` #4 (`Direct Face Edit`): edited solids pass `isValidShape === true` (`K-11`), `K-04` tolerance growth (`<= 1e-5 / 1e-4 / 1e-3 mm`), exact analytical volume/face-offset delta (`<= 1e-5 mm` planar/cylindrical), `F-06` `0` silent wrong-face rebinds (`MISSING_TOPOLOGY_REF` on deleted downstream face), structured error on un-offsettable degenerate topology (never silent no-op or invalid solid), and `F-07`/`F-08` deterministic undo/redo/rebuild + additive `v1` `E-04`; (c) **Physical File Conversion Parity:** 3D print/casting exports pass `X-10` watertight 2-manifold (`0` open/non-manifold edges, `unit="millimeter"` 3MF, `K-09` chord error, `OR-03`/`OR-16` shrink parity `<= 1e-4 mm`), CNC `STEP AP242` passes `X-01`/`X-02` CAx-IF `<= 1e-6` rel + `K-08` byte determinism + `X-13`/`H-06` PDQ, and any 2D leather/laser/die exports pass `X-06`/`X-07` (`<= 1e-4 mm` 1:1 mm scale, `0` duplicate cut vectors, `X-08` kerf, `U-03..U-07` unroll, `OR-02`/`OR-11` tonnage); (d) **`P-13 = 0`** WASM/JS handle leaks on both valid ops AND error paths; `Q-02` new headless modules `>= 92%` lines. | New Wave 16 headless metrology Vitest suites across all applicable profiles (`horology`/`machining`/`leather`), live `STEP`/`STL`/`3MF`/`SVG`/`DXF` round-trip assertions, `P-13 = 0`, and `Q-02` V8 coverage check. |
| **`H12-T5`** | **Phase 16B — App Integration (`W16-APP-INTEGRATION`)** | **Zero-Drift UI Parity, Off-Thread Transferables, `OR-14` `100%`, `OR-18` `"1.5.0"` & Layer 2 Script `19`:** (a) All heavy geometry/domain ops execute strictly in `cad.worker.ts` with zero-copy `Transferable` geometry buffers (**`P-17 = 0`** main-thread long tasks, `0` WebGL buffer leaks, `P-10 >= 30 FPS`); (b) All PropertyManager / inspector / dimension / readout conversions across `mm` / `µm` / `in` (`25.4` exact) prove **`0.000 µm` round-trip drift** between user input, kernel B-Rep, and exported physical files; (c) **`OR-14` Hover-Help:** `100%` static (`hover-help-coverage.test.ts`) + live-DOM (`hover-help.spec.ts`) coverage across all new interactive `data-testid`s (`0` orphans, `0` `M*` jargon, `+0 B` JS); (d) **`OR-18` Manual Sync:** New Wave 16 governing equations registered in `docs/manual/formula-registry.json` (`56+` `EQ-*`, `platformVersion: "1.5.0"`), verified numerically by `npm run manual:audit` + deterministic zero-CDN `dist/manual.html` (`+0 B` JS); (e) **Layer 2 Script `19`** (`packages/app/handson/scripts/19-*.handson.ts`): `PROVED_FAIL` negative control verified, `0` `window.__*` hooks, dedicated atomic golden commit, and **`0.0000%` unintended pixel drift** across historical `01`–`18` goldens (any authorized ribbon chrome update must prove `y >= 143 px` [`y > 142 px`, strictly below the `y = 142 px` ribbon bottom border of `1280×720` captures] `0.0000%` net delta in its own atomic commit). | `npm run verify` (`P-18 <= 495,000 B`, `E-01` offline SW, new W16 E2E spec), `npm run manual:audit && npm run manual:build`, `hover-help-coverage.test.ts`, `hover-help.spec.ts`, and desktop Layer 2 `01`–`19` (`PROVED_FAIL` + `maxDiff <= 0.50%`). |
| **`H12-T6`** | **Wave 16 Stage Close (`chore/wave-16-close` -> `v1.5.0`)** | **Full-System `v1.5.0` Production Certification:** (a) Uniform `1.4.0 -> 1.5.0` bump across root + `7` workspaces + `package-lock.json` (`0` unintended dep changes); (b) Uncontended desktop `npm run verify` (`Q-04 < 12 s`, `0` warnings, `P-18 <= 495,000 B` JS / `<= 4.8 MB` WASM target / `dist/sw.js <= 2,900 B`), `manual:audit` (`"1.5.0"`), `Q-02` PASS; (c) **Live 2-vCPU CI `Q-01` run with `100%` shard completion (`0` timeouts, `0` desktop fallback shards, `0` `RuntimeError`s, `6/6` floors PASS, completeness guard PASS!)**; (d) Live 3-OS **`E-02`** CI run (`linux`/`darwin`/`win32` `100%` byte-identical + `matchesNodeKernel: true` @ release code SHA); (e) Fresh desktop cached corpora (`X-03 5/5 <= 1e-6`, `F-02`/`X-05` zero regression, `0` `.corpus-cache/` files in Git, `0` PR CI network calls); (f) Full Layer 2 `01`–`19` `100%` PASS (`0` hooks, `maxDiff <= 0.50%`); (g) **`106/112` Scorecard** with **`25/25` desktop regression PASS vs `v1.4.0` (`2709f77`)** (`P-01 <= 1.0 s`, `P-02 <= 800 ms`, `P-07 <= 500 ms`, `P-10 >= 30 fps`, `P-12 <= 2.5 GB`, `P-13 = 0`, `P-17 = 0`, `S-06 <= 50 ms`). | Full Stage Close verification ledger, live CI `Q-01` + `E-02` run URLs, `compareBenchmarkRegression` vs `2709f77` (`25/25 PASS`), `git ls-files .corpus-cache/ === 0`, and Dual `@jay` + `@hamilton` (`H12-T1`, `H12-T6`) Sign-Off before `v1.5.0` tag. |
