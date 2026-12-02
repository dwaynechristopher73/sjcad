# SJ Cad Analysis A10 — Wave 14 (`v1.3.0`) `P-18` Headroom Audit, CI Runner/Shard Economics (`Q-04`/`Q-01`/`E-02`), Physical Shop Metrology Audit & Mandatory Brief `H10` Per-PR Veto Gate

- **Author:** Alexander Hamilton (`@hamilton`, Principal Software & Hardware Engineer Analyst)
- **Date:** `2026-12-02`
- **Verified Clean Base (`main`):** `d2cb024` / `016d724` (**annotated tag `v1.2.0`** — Wave 13 `ADR 025` `100%` COMPLETE GREEN: `998/998` Vitest across `176` files, `37/37` Playwright E2E, `75/75` Layer 2 `01`–`16` PASS [`6/6 PROVED_FAIL` on Script `16`, `0` hooks, `maxDiff = 0.0321%`], `Q-04` `0` ESLint warnings across `489` files in `15.91 s`, `Q-02` `89.60%` headless / `93.97%` Tier-A app lines, `Q-01` `19`-shard StrykerJS `76,322` mutants with `0` runtime errors [combined `45.20%`, all `6` floors PASS], `E-02` 3-OS CI PASS [`46890019618` @ `8f231f9`], `106/112` Scorecard [`78/80` Parity PASS, `25/25` Lead `100%`, `25/25` desktop regression PASS vs `v1.1.0` `179e171`], **`P-18 = 492,729 B / 500,000 B`** App JS across strictly `3` `.js` assets [`7,271 B` reserve], `4,620,162 B` WASM [`+0 B`], `dist/sw.js = 2,717 B < 5,000 B` precaching `/manual.html` + all `5` `/knowledge/*-v1.json` packs, `INBOX.md` empty)
- **Audited Workspace:** `/tmp/sjcad-plan-wave-14` (isolated worktree, branch `docs/plan-wave-14` off `origin/main` `d2cb024`; archival `/home/dac/projects/sjcad` 100% untouched)
- **Target Scope:** Wave 14 (`v1.3.0`) — **`OR-18`** Platform & Science Manual `v1.2.0` Synchronization (`docs/manual/**`, `formula-registry.json`, `manual-science-audit.test.ts`), **`Q-04`** ESLint `4 -> 5` Parallel Group Split, **`Q-01`** StrykerJS `19 -> 26` Shard Rebalancing & `vitest.stryker.config.ts` `testTimeout: 15000` Alignment, Next-Tier **`F-02` / `X-05`** External Corpus Remediation (zero tolerance weakening), and **`G-11` #2** Non-Destructive Exploded Assembly Views (+ optional Shop Calibration quick-calc polish)
- **Target Audience:** John Adams (`@adams`, `ADR 026`, `WAVE-14-MANIFEST.md` & Disjoint Track Briefs), Benjamin Franklin (`@franklin`, `R17`), George Washington & Continental Army (`@washington` / `@continental-builder`), John Jay (`@jay`)
- **Immutable Locks (100% Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` App JS / `5,000,000 B` WASM Brotli `q=11`), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`, `4,620,162 B`), and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts:1859,1863,2084` (`vite.perf.config.ts:17` passes `{ trackRenderInfo: true }`; production `vite.config.ts:15` defaults `false`, `+0 B` in `dist/`).
- **Empirical Measurement Basis:** All `v1.2.0` bundle, test, coverage, mutation, and corpus baselines are verified directly from `d2cb024` / `016d724` artifacts inside `/tmp/sjcad-plan-wave-14`; all file/LOC counts, catalog sizes, and source Brotli `q=11` figures were measured live on `/tmp/sjcad-plan-wave-14` using `/lib/x86_64-linux-gnu/libbrotlienc.so.1` (`quality=11, lgwin=22, mode=0`). Post-compilation Vite/Rollup deltas for unimplemented Wave 14 code and 2-vCPU CI timings are explicitly labeled `Projected`.

---

## 1. Pillar 1A — Forensic `P-18` Headroom Audit & Binary Stage 0 Verdict

### Binary Stage 0 Verdict: **`NO MANDATORY STAGE 0 RECLAMATION REQUIRED — DIRECT PHASE 14A/14B EXECUTION (WITH MANDATORY IN-TRACK W14-S1/W14-S2 OFFSET IN PHASE 14B TO HOLD <= 495,000 B)`**

> **Objective Escalation Trigger:** This verdict is **strictly bound** to the Wave 14 scope budgeted in §1.2 (`OR-18` + `Q-04`/`Q-01` + `F-02`/`X-05` + `G-11` #2 Exploded Assembly Views). If `@adams` expands Wave 14 scope to include `G-11` #3 (3D Sketch) or `G-11` #4 (Direct Face Edit) (`+8,000 to +15,000 B` gross), this verdict **automatically flips to `MANDATORY STAGE 0 REQUIRED` (`<= 480,000 B` gate)** before feature tracks branch.

### Why Direct Phase 14A/14B Beats a Standalone Stage 0 PR in Wave 14
1. **Zero `P-18` Blockage Across All of Phase 14A:** Unlike Wave 13 (`v1.1.0` `494,768 B` + `~23,200 B` gross = `+18 KB` breach of `500,000 B`), Wave 14 starts at **`492,729 B`** (`7,271 B` below immutable `500,000 B`, `2,271 B` below the `495,000 B` release cap), and the entire Phase 14A parallel wave (`OR-18` `+0 B`, `Q-04`/`Q-01` `+0 B`, `F-02`/`X-05` `+0 to +1,000 B`, headless `@sjcad/assembly` `G-11` #2 `+0 B` until wired in 14B) lands at **`<= 493,750 B`** (`>= 6,250 B` reserve below `500,000 B`).
2. **Bounded Gross Cost of Phase 14B (`+2,500 to +4,200 B`):** Even completely unmitigated, adding `G-11` #2 Exploded Assembly Views on top of `493,750 B` stays below immutable `500,000 B` (`~496,250–497,950 B`), but would exceed our **`<= 495,000 B`** (`>= 5,000 B` reserve) discipline cap by `+1,250 to +2,950 B`.
3. **Zero-Risk In-Track Reclamation (`-3,500 to -6,700 B` Verified Headroom):** Executing the two proven, zero-behavior-change levers (`W14-S1` `copyTable`/`shortCopyTable`/`uiSelectOptions` refresh + `W14-S2` `assembly-panel.ts`/`studio-drawer.ts` `panel-helpers` & `cad.worker.ts` checkpoint dedup) directly inside Phase 14B offsets 100% of `G-11` #2's footprint, locks `v1.3.0 <= 495,000 B` (target **`<= 494,000 B`**), and saves an entire ~30-minute Stage 0 CI + dual-review cycle.

---

### 1.1 Verified `v1.2.0` (`016d724` / `d2cb024`) `P-18` & Offline Asset Baseline

| Artifact (`packages/app/dist/`) | Kind | Verified Size (`B`) | Share / Cap | Reserve |
| :--- | :---: | ---: | ---: | ---: |
| `assets/cad.worker-*.js` | App JS #1 (Br11) | **`315,391 B`** | `64.01%` of App JS | — |
| `assets/index-*.js` | App JS #2 (Br11) | **`154,472 B`** | `31.35%` of App JS | — |
| `assets/occt-wasm-*.js` | App JS #3 (Br11) | **`22,866 B`** | `4.64%` of App JS | — |
| **App JS Total (`3` `.js` assets)** | **`P-18` JS** | **`492,729 B`** (`0.493 MB`) | **`<= 500,000 B`** (`<= 495,000 B` wave cap) | **`7,271 B`** (`2,271 B` to wave cap) |
| `assets/occt-wasm-*.wasm` | **`P-18` WASM** | **`4,620,162 B`** (`4.620 MB`) | **`<= 5,000,000 B`** | **`379,838 B`** |
| **Combined JS + WASM Total** | `P-18` Total | **`5,112,891 B`** (`5.113 MB`) | — | — |
| `sw.js` (raw) | Offline SW (`E-01`) | **`2,717 B`** | **`< 5,000 B`** (`<= 2,900 B` wave cap) | **`2,283 B`** |
| `knowledge/shop-catalogs-v1.json` | Static JSON (`+0 B` JS) | `392,588 B` raw (`80,472 B` Br11) | `5,879` `copyTable` + `1,932` `shortCopyTable` + `46` `uiIcons` + `91` `uiSelectOptions` | Precached (`COOP`/`COEP`) |
| `knowledge/hover-help-v1.json` | Static JSON (`+0 B` JS) | `142,321 B` raw (`25,013 B` Br11) | `607` entries + `29` prefixes | Precached (`COOP`/`COEP`) |
| `knowledge/leather-knowledge-v1.json` | Static JSON (`+0 B` JS) | `112,691 B` raw (`16,778 B` Br11) | `OR-17` 4 leaves | Precached (`COOP`/`COEP`) |
| `knowledge/material-compensation-v1.json` | Static JSON (`+0 B` JS) | `26,584 B` raw (`2,446 B` Br11) | `9` families / `60` presets (`42` shrink, `8` expand, `10` stable) | Precached (`COOP`/`COEP`) |
| `knowledge/virtual-machines-v1.json` | Static JSON (`+0 B` JS) | `6,958 B` raw (`1,568 B` Br11) | `15` presets / `11` classes | Precached (`COOP`/`COEP`) |
| `manual.html` *(compiled at build)* | Offline Manual (`OR-18`) | `~225–240 KB` raw *(from `159,545 B` `docs/manual/**`)* | **`+0 B` App JS** | Already precached (`pwa-sw-plugin.ts:15`) |

---

### 1.2 Per-Component Wave 14 `P-18`, `manual.html`, `sw.js` & `P-01` Budget

| Wave 14 Scope Component | Touched Files / Packages | Target Bundle | Projected Br11 JS Delta (`B`) | `dist/manual.html` / `dist/sw.js` / `P-01` Impact | Forensic Proof / Basis |
| :--- | :--- | :---: | ---: | :--- | :--- |
| **1. `OR-18` Platform & Science Manual `v1.2.0` Sync** | `docs/manual/*.md`, `docs/manual/formula-registry.json` (`41 -> 54 -> 55` `EQ-*`), `packages/app/tests/manual-science-audit.test.ts` | None | **`+0 B`** *(strict)* | `dist/manual.html`: `~225–240 KB -> ~275–310 KB` raw (`~60–75 KB` Br11); `dist/sw.js`: **`+0 B`** (`2,717 B`, `0` edits to `pwa-sw-plugin.ts` — `'/manual.html'` already precached at `L15`); `P-01`: **`+0 ms`** (never fetched on `/` startup) | `scripts/build-manual.mjs:18` writes to `dist/manual.html`, outside `dist/assets/*.js`; `check-bundle-size.mjs` sums only `dist/assets/*.js` |
| **2. `Q-04` ESLint `4 -> 5` Split & `Q-01` StrykerJS `19 -> 26` Split + `testTimeout` Alignment** | `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/{kernel,leather,horology,assembly,cam}/vitest.stryker.config.ts`, `packages/kernel/tests/w11-group-q-tools.test.ts` | None | **`+0 B`** *(strict)* | `dist/manual.html`: `+0 B`; `dist/sw.js`: `+0 B`; `P-01`: `+0 ms` | Pure CI / tooling / test files outside Vite entry graph |
| **3a. `F-02` Fusion Gallery Translator Remediation** | `packages/kernel/src/bench/fusion-gallery-translator.ts`, `packages/kernel/scripts/replay-corpora-worker.mjs`, `packages/kernel/tests/bench-fusion-*.test.ts` | None | **`+0 B`** *(strict)* | `+0 B` across all `dist/` artifacts | **Verified live in `/tmp/sjcad-plan-wave-14`:** `fusion-gallery-translator` is **NOT exported** in `packages/kernel/src/index.ts` (referenced strictly by `replay-corpora*.mjs` & `bench-*.test.ts`) |
| **3b. `X-05` / `F-02` Targeted `occt-wasm-kernel.ts` Healing / Tessellation** | `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`healImportedShape` `L5640`, `tessellateRelative`), `packages/kernel/src/port/brep-kernel.ts` (if options added) | `cad.worker` | **`+0 to +1,000 B`** *(hard cap `<= +1,000 B`)* | `WASM`: **`+0 B`** (`4,620,162 B`); `dist/sw.js`: `+0 B` | Empirical Wave 12 Track C precedent (`+728 B` Br11 for 3-stage `healImportedShape` + `tessellateRelative` + exact `makeEllipseArc`/`makeBSplineEdge`) |
| **4a. `G-11` #2 Headless Exploded Assembly Engine** | `packages/assembly/src/exploded-view.ts` (`~250–380 LOC`, schema, radial/axial/manual explode solver, explosion trail segments, validation) | `cad.worker` *(once wired in 14B)* | **`+900 to +1,400 B`** *(`+0 B` in Phase 14A)* | `+0 B` `sw.js`, `+0 B` WASM | Analogous to `packages/assembly/src/bom.ts` (`165 LOC`, `1,393 B` src Br11) & `mass-properties.ts` (`244 LOC`, `2,191 B` src Br11); compiles to `~0.4–0.5×` src Br11 post-minification in shared Brotli dictionary |
| **4b. `G-11` #2 Worker RPC, Viewport Renderer & Panel UI** | `protocol.ts`, `cad-client.ts`, `cad.worker.ts` (`+350–650 B`); `assembly-renderer.ts` (`+450–750 B`, pure display matrix + single `THREE.LineSegments`); `assembly-panel.ts` + `main.ts` (`+800–1,400 B`); `hover-help-v1.json` (`+0 B` JS) | `cad.worker` + `index` | **`+1,600 to +2,800 B`** *(gross before `W14-S1`)* | `dist/sw.js`: `+0 B` (`hover-help-v1.json` already precached); `P-01`: `+0 ms` | Measured baselines: `assembly-renderer.ts` (`271 LOC`, `2,232 B` src Br11), `assembly-panel.ts` (`381 LOC`, `3,320 B` src Br11) |
| **4c. Optional Shop Calibration Coupon Quick-Calc Polish** *(if included in 14B)* | `packages/app/src/ui/calibration-panel.ts` *(note: JSON export/import callbacks already shipped at `L35–36`!)* | `index` | **`+0 to +700 B`** *(optional)* | `+0 B` `sw.js` | Small pure arithmetic form inputs for `K=(H-P)/2` & `S=L_cad/L_meas` |
| **Gross Wave 14 Total (Before Offset)** | All Tracks Combined | Both | **`+2,500 to +5,200 B`** *(up to `+5,900 B` w/ optional 4c)* | Projected unmitigated total: `495,229–498,629 B` *(under `500,000 B`, breaches `495,000 B` wave cap!)* | Requires in-track `W14-S1`/`W14-S2` offset in Phase 14B |
| **Mandatory Phase 14B In-Track Offset (`W14-S1` + `W14-S2`)** | `shop-catalogs-v1.json` refresh + `panel-helpers` & `cad.worker.ts` dedup (§1.3) | Both | **`-3,500 to -6,700 B`** | `dist/sw.js`: `+0 B` (`shop-catalogs-v1.json` already precached) | Zero behavior change; strictly preserves all `data-testid`s, Layer 2 goldens, & `179e171` |
| **Net Wave 14 (`v1.3.0`) Projected Total** | Integrated `dist/assets/*.js` | Both | **`-1,000 to +1,700 B`** | **Projected `491,729–494,429 B <= 495,000 B`** (`>= 5,571 B` reserve below `500,000 B`) | **PASSES `<= 495,000 B` HARD CAP WITH NO STAGE 0 PR!** |

---

### 1.3 Ranked Zero-Risk Standby Reclamation Levers (`W14-S1`..`W14-S3`) for Phase 14B

Every lever below is verified directly against `/tmp/sjcad-plan-wave-14` (`d2cb024`), adds zero dependencies, keeps strictly `3` `.js` assets and `+0 B` WASM, and leaves `three-browser-vite-plugin.ts` (`179e171`) and `pwa-sw-plugin.ts` 100% untouched:

| Rank | Lever ID | Target Files & Verified Forensic Findings in `/tmp/sjcad-plan-wave-14` | Expected Br11 Savings | Risk / Guard |
| :---: | :---: | :--- | ---: | :--- |
| **1** | **`W14-S1`** | **`copyTable`/`shortCopyTable` + `uiSelectOptions` Refresh:** Externalize newly added Wave 14 `assembly-panel.ts` / `cad.worker.ts` / `exploded-view.ts` copy strings + `packages/app/src/ui/m34c-drafts.ts:65::UI_MOLD_COMP_QUICK_PRESETS` select items into `packages/app/public/knowledge/shop-catalogs-v1.json` (`copyTable` currently `5,879`, `shortCopyTable` `1,932`, `uiSelectOptions` `91`). | **`-1,000 to -2,200 B`** (`index` + `cad.worker`) | Very Low — preserve `BOOTSTRAP_COPY_SKIP` (`knowledge-pack-vite-plugin.ts:263–274`) & verify `w12-stage0-catalog-hydration.test.ts` + `E-01` offline E2E |
| **2** | **`W14-S2`** | **Targeted `panel-helpers.ts` DOM Consolidation & `cad.worker.ts` Handler Dedup:** Forensic scan of `packages/app/src/ui/` confirms **`676` remaining `createEl()` calls** (`studio-drawer.ts` `148` [`16,603 B` src Br11], `property-manager.ts` `78`, `ribbon.ts` `76`, `property-manager-construct.ts` `49`, `machinery-panel.ts` `45`, `horology-panel.ts` `27`, `assembly-panel.ts` `26`, `cam-panel.ts` `24`, `property-manager-m34c.ts` `21`, `calibration-panel.ts` `19`), and `cad.worker.ts` grew `+493 LOC` in Wave 13 (`6,472 -> 6,965 LOC`, `53,060 B` src Br11). Converting repetitive field/row builders in `assembly-panel.ts` + `studio-drawer.ts` (or `machinery-panel.ts`) and factoring shared checkpoint/error response wrappers in `cad.worker.ts` yields instant, zero-behavior-change savings. | **`-2,500 to -4,500 B`** (`index` + `cad.worker`) | Low — preserve 100% of `data-testid`s, ARIA attrs, Tier-A coverage `>= 93.0%`, `P-13 = 0`, and Layer 2 `01`–`16` `0.0000%` unintended drift |
| **3** | **`W14-S3`** *(Standby Reserve)* | **Additional Legacy UI (`property-manager.ts` `78` / `property-manager-construct.ts` `49` / `ribbon.ts` `76` `createEl` consolidation):** Only invoke if Phase 14B exceeds `494,500 B` after `W14-S1` + `W14-S2`. | **`-2,000 to -3,800 B`** (`index`) | Low — standby only; never touch `three-browser-vite-plugin.ts` (`179e171`) |

---

### 1.4 Binding Per-Stage `P-18` Hard Cap Ladder for Wave 14 (`v1.3.0`)

Every Wave 14 PR is gated by `node scripts/check-bundle-size.mjs` (immutable `500,000 B` JS / `5,000,000 B` WASM) against this binding ladder:

| Wave 14 Stage / Track | Target Branch | Expected Br11 JS Delta (`B`) | Target App JS (`B`) | **Hard Cap (`B`)** | Reserve vs `500,000 B` | WASM Cap (`B`) | `.js` Assets | `dist/sw.js` Cap |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| **Baseline (`v1.2.0`)** | `main` (`d2cb024` / `016d724`) | `0 B` | `492,729 B` | `495,000 B` | `7,271 B` | `4,620,162 B` | `3` | `2,717 B` |
| **Phase 14A — Track A (`OR-18` Manual Sync + `Q-04` 5-Group Lint + `Q-01` 26-Shard Stryker & `testTimeout`)** | `feat/wave-14-track-a` | **`+0 B`** *(strict)* | **`492,729 B`** | **`<= 492,729 B`** *(+0 B)* | **`>= 7,271 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,717 B`** (`+0 B`) |
| **Phase 14A — Track B (`F-02` / `X-05` External Corpus Remediation)** | `feat/wave-14-track-b` | **`+0 to +1,000 B`** *(`fusion-gallery-translator.ts` = `+0 B`; `occt-wasm-kernel.ts` `<= +1,000 B`)* | `<= 493,500 B` | **`<= 493,750 B`** | **`>= 6,250 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,750 B`** |
| **Phase 14A — Track C (`G-11` #2 Headless Exploded Assembly Engine in `@sjcad/assembly`)** | `feat/wave-14-track-c` | **`+0 B`** *(unwired from `cad.worker.ts` until 14B)* | `<= 493,500 B` | **`<= 493,750 B`** | **`>= 6,250 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,750 B`** |
| **Phase 14B — Track D (`W14-APP-INTEGRATION`: Wire `G-11` #2 + `W14-S1`/`W14-S2` Offset + `OR-14` Hover-Help + Layer 2 Script `17`)** | `feat/wave-14-track-d` | Net **`-1,000 to +1,250 B`** *(gross `+2,500–4,200 B` minus `W14-S1`/`W14-S2` `-3,500–6,700 B`)* | **`<= 494,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | `4,620,162 B` (`+0 B`) | **`3`** | **`<= 2,900 B`** |
| **Wave 14 Stage Close (`v1.3.0`)** | `chore/wave-14-close` | **`+0 B`** *(docs/scorecard/tag)* | **`<= 494,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | **`4,620,162 B`** | **`3`** | **`<= 2,900 B < 5,000 B`** |

---

## 2. Pillar 1B — CI Runner Minutes, Memory & Wall-Clock Budgets (`Q-04`, `Q-01`, `E-02`, `F-02`/`X-05`)

### 2.1 `Q-04` ESLint `4 -> 5` Parallel Group Split (`scripts/run-lint.mjs`)

**Verified `v1.2.0` Bottleneck (`SCORECARD.md:138`):** `scripts/run-lint.mjs` (`4` groups across `489` linted files, `0` warnings) ran in **`15.91 s` (`15,915 ms`)** on the 16C/32T desktop — breaching the `< 15.0 s` `Q-04` wall-clock target by **`+0.91 s`**.

**Forensic Root Cause (`eslint.config.mjs:87–151`):** Group 4 (`packages/app`, `131` files, `78,107 LOC`) executes **six separate `typescript-eslint` `typeAwareBlock` TypeScript project services sequentially inside a single Node process** (`tsconfig.json`, `tsconfig.worker.json` [loading all 6 headless packages], `tsconfig.test.json`, `tsconfig.e2e.json`, `tsconfig.handson.json`, `tsconfig.perf.json`), making `app` the undisputed straggler.

#### Exact Disjoint `4 -> 5` Group Split (`+0 B` App JS)

Inspecting `eslint.config.mjs:61–72`, the only root files in `packages/app/` matched by `sjcad/typescript-base` are `pwa-sw-plugin.ts`, `occt-wasm-vite-plugin.ts`, `three-browser-vite-plugin.ts`, and `vite.perf.config.ts`. Splitting Group 4 along the `app-src` vs `app-tests-and-tools` boundary preserves **100.0% exact file parity** (`0` dropped files, `0` duplicated files) across all `12` `typeAwareBlock` configs:

| Group # | Group `id` | Exact `args` in `scripts/run-lint.mjs` | Files (`.ts/.mjs`) | LOC | `typeAwareBlock` TS Projects | Projected Peak RSS / Process |
| :---: | :--- | :--- | ---: | ---: | :---: | ---: |
| 1 | `kernel-and-scripts` | `['packages/kernel', 'scripts', 'eslint.config.mjs', '--max-warnings=0']` | `136` | `109,083` | `1` (`kernel`) | `~450–580 MB` |
| 2 | `domain-interchange-leather` | `['packages/interchange', 'packages/leather', '--max-warnings=0']` | `146` | `65,108` | `2` (`interchange`, `leather`) | `~460–600 MB` |
| 3 | `domain-horology-asm-cam` | `['packages/horology', 'packages/assembly', 'packages/cam', '--max-warnings=0']` | `92` | `46,096` | `3` (`horology`, `assembly`, `cam`) | `~420–560 MB` |
| 4 | **`app-src`** *(NEW)* | `['packages/app/src', 'packages/app/pwa-sw-plugin.ts', 'packages/app/occt-wasm-vite-plugin.ts', 'packages/app/three-browser-vite-plugin.ts', '--max-warnings=0']` | **`54`** | **`49,170`** | **`2`** (`app-src`, `app-worker`) | **`~550–750 MB`** |
| 5 | **`app-tests-and-tools`** *(NEW)* | `['packages/app/tests', 'packages/app/e2e', 'packages/app/handson', 'packages/app/perf', 'packages/app/vite.perf.config.ts', '--max-warnings=0']` | **`73`** | **`27,982`** | **`4`** (`app-tests`, `app-e2e`, `app-handson`, `app-perf`) | **`~500–700 MB`** |
| — | **Total (All `5` Groups)** | **100% Disjoint Coverage of All `489+` Linted Files** | **`501` tree / `489` linted** | **`297,439`** | **`12 / 12`** | **`~2.38–3.19 GB`** *(combined simultaneous peak)* |

- **Memory Envelope Verification (GitHub Actions `ubuntu-latest`: 2 vCPU / 7.0 GB RAM):** Combined peak RSS of `~2.38–3.19 GB` leaves **`>= 3.8 GB`** free for Linux kernel, page cache, and runner daemon — **zero OOM-killer or swap risk**.
- **Wall-Clock Projection:**
  - **16C/32T Desktop (`Ryzen 9 3950X`, `31.25 GB`):** Drops from `15.91 s` -> **`~10.0–11.8 s`** (**`< 12.0 s` target**, restoring `3.2–5.0 s` margin below the `< 15.0 s` `Q-04` gate even after Wave 14 adds `~10–15` files).
  - **2-vCPU CI (`ubuntu-latest`):** Drops / holds at **`~16–22 s < 25 s`** (total CPU work unchanged, zero swap).
- **Mandatory Test Sync:** Update `packages/kernel/tests/w11-group-q-tools.test.ts:233` (`expect(runLintMod.LINT_GROUPS).toHaveLength(5)`) AND add a programmatic parity check verifying that the union of `LINT_GROUPS` args visits the exact same file set as `eslint .` (`0` omitted files, `0` duplicate files).

---

### 2.2 `Q-01` StrykerJS Shard Rebalancing (`19 -> 26` Shards) & `vitest.stryker.config.ts` Timeout Alignment

#### Critical Finding #1 — `vitest.stryker.config.ts` `testTimeout` Mismatch Across 5 of 6 Packages!
Direct inspection of all `6` headless `stryker.config.json` and `vitest.stryker.config.ts` files inside `/tmp/sjcad-plan-wave-14` proved:

| Package | `stryker.config.json` `timeoutMS` | `timeoutFactor` | Locked `thresholds.break` | `v1.2.0` Score (`016d724`) | Current `vitest.stryker.config.ts` `testTimeout` | Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `@sjcad/kernel` | `15000` | `2.5` | `>= 58%` | `58.70%` (`+0.70 pp`) | **OMITTED (Vitest default `5000 ms`!)** | **RISK — align to `15000`** |
| `@sjcad/interchange` | `15000` | `2.5` | `>= 36%` | `43.69%` (`+7.69 pp`) | `15000` *(hardened in `016d724`)* | **PASS** |
| `@sjcad/leather` | `15000` | `2.5` | `>= 36%` | `41.50%` (`+5.50 pp`) | **OMITTED (Vitest default `5000 ms`!)** | **RISK — align to `15000`** |
| `@sjcad/horology` | `15000` | `2.5` | `>= 33%` | `33.27%` (`+0.27 pp`!) | **OMITTED (Vitest default `5000 ms`!)** | **RISK — align to `15000`** |
| `@sjcad/assembly` | `15000` | `2.5` | `>= 59%` | `59.50%` (`+0.50 pp`!) | **OMITTED (Vitest default `5000 ms`!)** | **RISK — align to `15000`** |
| `@sjcad/cam` | `15000` | `2.5` | `>= 25%` | `29.22%` (`+4.22 pp`) | **OMITTED (Vitest default `5000 ms`!)** | **RISK — align to `15000`** |

In Wave 13 Stage Close, CI run `46892699516` failed during dry-run on 2-vCPU GitHub Actions because Vitest's `5,000 ms` default timed out under `perTest` Stryker instrumentation even though `stryker.config.json` allowed `timeoutMS: 15000`. **Mandatory Wave 14 fix (`+0 B` JS):** Add `testTimeout: 15_000` to all `5` remaining `vitest.stryker.config.ts` files (`kernel`, `leather`, `horology`, `assembly`, `cam`) and add a structural assertion in `w11-group-q-tools.test.ts` verifying all `6/6` `vitest.stryker.config.ts` files declare `testTimeout >= 15000`.

#### Critical Finding #2 — Exact Per-Shard Mutant Density & `90 min` Timeout Risk Audit (`76,322` Mutants)
`scripts/run-mutation-summary.mjs:192–196` enforces **strict file-level disjointness** (`duplicateFiles` causes immediate failure). Therefore, all shard splits MUST occur cleanly at file boundaries (single-file shards such as `kernel-document` [`document-session.ts`, `5,963 LOC`, `~5,398` mutants] and `cam-milling-25d` [`milling-25d.ts`, `2,262 LOC`, `~3,679` mutants — already verified `13m31s` desktop / `< 45 min` CI after Wave 11 split out `m7-1-adaptive-bench.test.ts`] stay intact).

Forensic LOC-weighted mutant analysis of `.github/workflows/mutation.yml` + `docs/benchmarks/mutation/2026-12-02-016d724-summary.json` exposes **7 multi-file shards** sitting between **`4,947` and `9,432` estimated mutants**, with the top 5 directly threatening `timeout-minutes: 90` on 2-vCPU `ubuntu-latest` CI runners:

| Current Heavy Shard (`19`-Shard Matrix) | Files | LOC | Est. Mutants (`v1.2.0`) | `90 min` CI Risk | Recommended Split (`26`-Shard Matrix) | Split Files / LOC / Est. Mutants | Projected 2-vCPU CI Time |
| :--- | :---: | ---: | ---: | :---: | :--- | :--- | :---: |
| **`interchange-2d`** | `14` | `8,962` | **`~9,432`** | **HIGH (`~65–85 m`)** | `interchange-2d-core` + `interchange-2d-cam` | `7` files (`4,953 LOC`, `~5,213`) + `7` files (`4,009 LOC`, `~4,219`) | `~28–40 m` / `~22–34 m` |
| **`kernel-solver-topo`** | `9` | `9,150` | **`~8,284`** | **HIGH (`~60–85 m`)** | `kernel-solver-core` + `kernel-constraints-topo` | `4` files (`4,050 LOC`, `~3,667`) + `5` files (`5,100 LOC`, `~4,617`) | `~25–38 m` / `~26–38 m` |
| **`cam-pure`** | `8` | `4,186` | **`~6,808`** *(1.63/LOC!)* | **HIGH (`~55–80 m`)** | `cam-posts-ir` + `cam-multiaxis-sim` | `5` files (`2,414 LOC`, `~3,926`) + `3` files (`1,772 LOC`, `~2,882`) | `~22–34 m` / `~20–32 m` |
| **`kernel-document-schema`** | `5` | `7,329` | **`~6,635`** | **MED-HIGH (`~50–70 m`)** | `kernel-feature-schema` + `kernel-persistence-params` | `1` file (`3,441 LOC`, `~3,115`) + `4` files (`3,888 LOC`, `~3,520`) | `~18–28 m` / `~20–30 m` |
| **`leather-unroll`** | `9` | `6,125` | **`~5,503`** *(ARAP LDL)* | **MED-HIGH (`~50–75 m`)** | `leather-unroll-analytic` + `leather-unroll-squish` | `6` files (`3,160 LOC`, `~2,839`) + `3` files (`2,965 LOC`, `~2,664`) | `~16–25 m` / `~22–35 m` |
| **`assembly-pure`** *(absorbs `G-11` #2)* | `5` | `5,041` | **`5,246`** *(+~350 in W14)* | **MED (`~45–60 m`)** | `assembly-schema-se3` + `assembly-mate-solver` | `3+1` files (`~1,800 LOC`, `~1,900`) + `2` files (`3,552 LOC`, `~3,696`) | `~12–18 m` / `~25–38 m` |
| **`leather-patterns`** | `10` | `5,506` | **`~4,947`** | **MED (`~42–55 m`)** | `leather-patterns-core` + `leather-patterns-templates` | `5` files (`2,899 LOC`, `~2,605`) + `5` files (`2,607 LOC`, `~2,342`) | `~16–24 m` / `~14–22 m` |
| *Remaining `12` Shards Unchanged* | `34` | `20,031` | `~29,467` | **LOW (`< 42 m`)** | Keep as-is (`kernel-document` `~5,398`, `cam-milling-25d` `~3,679`, `interchange-3d` `~3,312`, etc.) | Every shard `<= ~5,400` mutants | `~8–42 m` |

**Exact File Assignment for the `7` Split Pairs (`19 -> 26` Shards, `79 -> 80` Phase 2A Pure Modules [`94 -> 95` Total incl. `15` Kernel] w/ `exploded-view.ts`):**
1. **`kernel-solver-core`:** `src/sketch/solver/dogleg-solver.ts,src/sketch/solver/linear-algebra.ts,src/sketch/solver/sketch-solver.ts,src/sketch/solver/sparse-linear-algebra.ts`
2. **`kernel-constraints-topo`:** `src/sketch/solver/constraints.ts,src/sketch/profile-extractor.ts,src/topology/topology-naming.ts,src/datum/datum-geometry.ts,src/precision/precision-profile.ts`
3. **`kernel-feature-schema`:** `src/document/feature-schema.ts`
4. **`kernel-persistence-params`:** `src/document/document-persistence.ts,src/document/feature-registry.ts,src/document/parameter-bindings.ts,src/document/timeline-reorder.ts`
5. **`interchange-2d-core`:** `src/2d/clicker-die.ts,src/2d/clipper2-polygon-kernel.ts,src/2d/dxf-exporter.ts,src/2d/dxf-importer.ts,src/2d/export-2d-ir.ts,src/2d/polygon-kernel.ts,src/2d/svg-exporter.ts`
6. **`interchange-2d-cam`:** `src/2d/hpgl-exporter.ts,src/2d/kerf-library.ts,src/2d/knife-kinematics.ts,src/2d/leather-cam-layers.ts,src/2d/sheet-metal-export.ts,src/2d/tajima-dst-exporter.ts,src/2d/tiled-export.ts`
7. **`leather-patterns-core`:** `src/hide-library.ts,src/stitch-line.ts,src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts,src/patterns/skiving-and-hardware.ts`
8. **`leather-patterns-templates`:** `src/patterns/belt-template.ts,src/patterns/gusset-builder.ts,src/patterns/laminated-layers.ts,src/patterns/wallet-template.ts,src/patterns/watch-strap-template.ts`
9. **`leather-unroll-analytic`:** `src/unroll/analytic-unroll.ts,src/unroll/developability.ts,src/unroll/hide-flatten-preset.ts,src/unroll/ruled-unroll.ts,src/unroll/unroll-math.ts,src/unroll/unroll-schema.ts`
10. **`leather-unroll-squish`:** `src/unroll/sparse-ldl.ts,src/unroll/squish-back.ts,src/unroll/squish-solver.ts`
11. **`assembly-schema-se3`:** `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts` *(+ `src/exploded-view.ts` once Track C/D lands; `@sjcad/assembly` sits only `+0.50 pp` above its `59%` floor, so `exploded-view.ts` MUST target **`>= 65%` per-file kill rate**!)*
12. **`assembly-mate-solver`:** `src/mate-residuals.ts,src/mate-solver.ts`
13. **`cam-posts-ir`:** `src/ir/cam-ir.ts,src/library/tool-library.ts,src/posts/backplot-verifier.ts,src/posts/dialects.ts,src/posts/gcode-core.ts`
14. **`cam-multiaxis-sim`:** `src/kinematics/multiaxis-kinematics.ts,src/sim/tridexel-collision.ts,src/toolpaths/knife-cam-adapter.ts`

- **CI Runner-Minute & Wall-Clock Economics (`mutation.yml` — runs weekly Sunday + `v*` tags + manual dispatch, NEVER on PRs):**
  - Overhead of `+7` shards (`npm ci` + Vitest dry-run): `~7 × 2.5 min = ~17.5` extra `ubuntu-latest` runner-minutes per full mutation run (`~510 -> ~528` total runner-minutes, `+3.4%`), while slashing end-to-end wall-clock from **`~75–85 min -> ~38–44 min`** and guaranteeing **`>= 45 min` margin below `timeout-minutes: 90`** with **`0` `RuntimeError`s**.
  - Update `scripts/run-mutation-summary.mjs::MUTATION_PACKAGES`, `.github/workflows/mutation.yml`, and `packages/kernel/tests/w11-group-q-tools.test.ts:378,402,410` atomically in Track A (and `79 -> 80` modules if `exploded-view.ts` is added in Track C/D).

---

### 2.3 PR CI (`verify` / `coverage`), `E-02` 3-OS Runner Cost & Desktop Corpus Memory Envelopes

| Workflow / Job | Verified `v1.2.0` Timing (PRs `#120`–`#125` & Run `46890019618`) | Hard Cap | Wave 14 Projected Timing | Memory / Runner Cost Audit |
| :--- | :---: | :---: | :---: | :--- |
| **`ci.yml` — `verify`** (`ubuntu-latest`) | **`14m38s–20m14s`** (PR #125 `14m38s`) | `25 min` | **`~15m30s–21m00s`** | `+0.5–1.5 s` `manual-science-audit`, `+2–4 s` corpus/explode unit tests, `+15–25 s` 1 new Playwright spec; `>= 4 min` margin |
| **`ci.yml` — `coverage`** (`ubuntu-latest`) | **`8m53s–11m26s`** (PR #125 `9m19s`) | `15 min` | **`~9m30s–12m00s`** | `Q-02` floors (`>= 87%` headless / `>= 93%` Tier-A) locked; every new Wave 14 headless file MUST achieve **`>= 92%` lines** |
| **`cross-os-determinism.yml` (`E-02`)** | `darwin` + `linux` + `win32` + `verify` (`~5–6 min` wall-clock; run `46890019618` artifacts within `41 s` of each other) | `15 min / OS` | **`~5–6 min`** *(+0 min on Track A!)* | Path-filtered (`kernel/src`, `interchange/src`, `app/src`, `package-lock.json`); `macos-latest` (`10×` private / free public), `windows-latest` (`2×`), `ubuntu-latest` (`1×`). Zero extra triggers on docs/CI PRs. |
| **Desktop `F-02` (`fusion360-gallery` `1,725`)** | `1,610/1,725` (`93.33%`), `0` crashes, **`peakRSS = 0.761 GB`** | `<= 2.5 GB` (`1.5 GB` recycle) | **`<= 0.90 GB`** | `50`-model subprocess chunks (`replay-corpora-worker.mjs`), `30 s` SIGKILL, `P-13 = 0` per model, `0` CAD files in Git, `0` PR CI network calls |
| **Desktop `X-05` (`abc-step-1000`)** | `971/1,000` (`97.1%`), `6` crashes, **`peakRSS = 1.523 GB`** | `<= 2.5 GB` (`1.5 GB` recycle) | **`<= 1.65 GB`** | Early recycle triggers cleanly at `1.5 GB`; every new `healImportedShape` stage MUST release every temporary handle in `try/finally` (`P-13 = 0`) |

---

## 3. Pillar 2 — Physical Shop Metrology & Accuracy Risk Audit (Wave 14 Tracks)

### 3.1 `OR-18` Platform & Science Manual (`docs/manual/**`, `formula-registry.json`, `manual-science-audit.test.ts`)

Forensic inspection of `/tmp/sjcad-plan-wave-14/docs/manual/formula-registry.json` confirmed it is still stamped **`platformVersion: "1.0.0"`** with **`41` `EQ-*` entries** — **zero** equations from Wave 12 (`OR-17`) or Wave 13 (`OR-14`, `OR-15`, `OR-16`) are yet registered or verified in `manual-science-audit.test.ts`!

To prevent shop-floor misinformation or silent math drift between documentation and code, Wave 14's `OR-18` synchronization MUST register, derive, and numerically verify (in `packages/app/tests/manual-science-audit.test.ts`) **every governing shop-physics invariant** below:

| Shop Safety / Physics Domain | Mandatory Governing Equation / Invariant (`EQ-*` + Provenance) | Exact Live Code Verification Bound |
| :--- | :--- | :--- |
| **Canonical Units & Precision Profiles** | `1 in = 25.4 mm` exact (`exact-analytical`), `horology 1e-4 / 1e-6 mm`, `machining 1e-3 / 1e-5 mm`, `leather 5e-2 / 1e-4 mm` | `<= 1e-12 mm` round-trip (`EQ-CORE-001..002` preserved untouched) |
| **`OR-16` Bidirectional Reciprocal Shrink & Expansion** | Exact reciprocal $S = 1 / (1 + \delta)$ (`exact-analytical`) vs naive $1 - \delta$ error $e = L\delta^2$ (`-1.8225 mm / 100 mm` on Porcelain `-13.5%`, `-0.0847 mm / 100 mm` on Ag925 `-2.91%`); strict sign lock: $\delta < 0 \Rightarrow S > 1$ (`shrinkage`), $\delta > 0 \Rightarrow S < 1$ (`expansion`, e.g., Bismuth `+1.10%` $\to 0.98911968\times$, Investment Plaster `+1.10%`), $\delta = 0 \Rightarrow S = 1.0$ (`stable`, `shouldSuggest === false`). | `<= 1e-12` rel vs closed form across all `9` families / `60` presets (`material-compensation.ts`) |
| **`OR-16` Multi-Stage Chain & Double-Compensation Guard** | Exact product $S_{\text{net}, i} = \prod_{k=1}^{m} 1/(1 + \delta_{k,i})$ (preventing `+0.043 mm / 100 mm` additive drift); `owner-calibrated` end-to-end test bar $S_{\text{total}} = L_{\text{cad}} / L_{\text{measured}}$ supersedes reference chain (`empirical-calibrated`); **Double-Compensation Guard** blocks silent $S^2$ scrap (`+1.54 mm` on `50 mm` Ag925 watch case) when active `mold_compensation` exists in Feature Tree; anisotropic B-Rep returns structured `ANISOTROPIC_BREP_UNSUPPORTED` (never silent `(sx+sy+sz)/3` averaging!). | Live Vitest proof of $S_{\text{net}}$, $S^2$ lock to `[1, 1, 1]`, and `ANISOTROPIC_BREP_UNSUPPORTED` |
| **`OR-17` Leathercraft Multi-Layer Physics, Belt Sizing & Stitching** | Neutral-axis curved strap differential $\Delta L = \theta \cdot t_{\text{eff}}$ (`D1`–`D4` belt sizing); effective stiffness $k_{\text{eff}}$ & raised *bombé* width allowance $\Delta W$; Mating-Seam Integer Parity ($N_A \equiv N_B$ exact integer hole pairing); distinct `DFM-L01` (`>= 2.0 mm` nominal centerline margin) vs `DFM-ST-04` (`>= 3.0 mm` 2D hole-edge envelope); Tajima `.DST` `0.1 mm` balanced-ternary encoding (`<= 0.10 mm` drift, `512 B` header, `0x00 0x00 0xF3` EOF). | Live Vitest proof in `@sjcad/leather` + `@sjcad/interchange` (`<= 1e-6 mm` geometry, `<= 0.10 mm` `.DST`) |
| **`DFM-L04` Toxic Fume Zero-Byte Refusal & Clicker Tonnage Bridge** | **Zero-byte CO₂ laser refusal** on any ply with `laserCutSafe === false` (**PVC, Kydex, FKM, Gore-Tex ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel**) + mandatory **HEPA + activated-carbon fume extraction advisory** on `chrome-tan`; clicker die **`0.000 mm` zero-kerf** closed contours + exact unit bridge $\text{shearFactorLbfPerMm} = (\text{tonnageFactorTonsPerInch} \times 2000) / 25.4$ across `20T` & `40T` Herman Schwabe presses. | Live proof: `0` bytes emitted on PVC/Kydex; `<= 1e-9 tons` parity across `clicker-die.ts` & `leather-dfm.ts` |
| **`OR-15` Virtual Machine Verifier, CNC Safety & Honest Provenance** | `VM-CNC`: FK tip error `<= 1e-4 mm` (`horology`) / `<= 1e-3 mm` (`machining`), tool-axis `<= 0.01°`, `0` gouges/holder/rapid collisions, mandatory **Stage B `+50.00 mm` Z-shift air-cut** banner whenever `sourceTag !== 'owner-calibrated'` or `airCutVerified !== true`; `VM-3DP`: Elegoo Saturn 4 Ultra exact **`0.019 mm` (`19 µm`)** XY pixel resolution (`chord <= xyPixelMm / 4`), `>= 10.0 mm` radial investment flask clearance (`2.5×4`, `3×5`, `4×6 in`); **Honest Provenance & Zero `0.000 mm` Fabrication:** `filterOwnerCalibratedOverlay` preserves `virtual-reference-default` on uncalibrated profiles, and every metric is computed from real independent byte/text re-parse (never hardcoded `0.000 mm`). | Live proof on `elegoo-saturn-4-ultra` (`xyResolutionMm === 0.019`), `filterOwnerCalibratedOverlay`, `cnc-offline-verifier.ts`, & tamper-trap `FAIL` |
| **`OR-14` Hover-Help Integrity Contract** | Document `607+`-entry `/knowledge/hover-help-v1.json` (`+0 B` JS), `100%` static + live-DOM coverage invariant, zero `M*` milestone jargon, and alignment with physical safety rules (`DFM-L04`, `OR-16` sign, `0 mm` die kerf, Stage B air-cut). | Referenced in `docs/manual/02-workbench-and-3d-modeling.md` + verified by `hover-help-coverage.test.ts` |

---

### 3.2 `F-02` / `X-05` External Corpus Remediation Metrology Risks

1. **Zero Silent Tolerance Weakening:** `F-02` MUST keep `F02_MAX_VOL_REL_ERROR = 1e-5` (`replay-corpora-worker.mjs:54`), `X-03` MUST keep `<= 1e-6`, `K-01..K-11` MUST remain 100% unchanged, `P-07` MUST remain `<= 500 ms` med, and `P-13` MUST remain **`0`** JS & WASM leaks on every single model (including failing/healed models).
2. **Strict Opt-In Healing Boundary (`occt-wasm-kernel.ts:5640`):** Any new `healImportedShape()` stage (e.g., sewing open shells, tolerance-clamped `ShapeFix`, or solid recovery on `X-05` ABC models) MUST remain **strictly opt-in** (never silently run on user-authored parametric solids or during `exportStep()`/`exportStl()`/`export3mf()`), MUST enforce explicit finite positive `toleranceMm <= 1e-3 mm` (`machining` floor — never silently inflate tolerance to `0.1 mm` just to force `isValid === true`!), and MUST release every temporary OCCT `ShapeHandle` inside `try/finally` (`P-13 = 0`).
3. **Zero Export / Manufacturing Side Effects:** `fusion-gallery-translator.ts` MUST stay strictly unexported from `packages/kernel/src/index.ts` (`+0 B` `P-18`) and MUST never alter canonical `10 mm/cm` Fusion unit scaling (`unitScaleToMm = 10` exact) or silently drop solid bodies to fake a volume match.

---

### 3.3 `G-11` #2 Exploded Assembly Views — **HARD METROLOGY INVARIANT (NON-DESTRUCTIVE DISPLAY ISOLATION)**

An exploded assembly view shifts parts apart visually for inspection, service, and build-order clarity. **If an exploded display translation EVER leaks into the canonical `AssemblyDocument` `SE(3)` transforms, SJ Cad will export destroyed, separated assemblies to CNC/STEP/STL/DXF and report false zero-interference or corrupted moments of inertia!**

**Binding Architectural & Metrology Invariant (Veto-Enforced under Brief `H10`):**
1. **Strict Separation of Canonical vs Exploded Transforms:**
   - Canonical placements live exclusively in `AssemblyDocument.assemblies[*].children[*].transform` (`SE(3)`).
   - Exploded state lives strictly in a separate, non-destructive `AssemblyExplodeState` (`enabled: boolean`, `factor: number` in `[0, 1]`, `mode: 'radial' | 'axial' | 'manual'`, optional per-path `manualOffsetsMm: Record<string, Vec3>`, `showTrails: boolean`).
   - Effective viewport display matrix = `composeDisplayExplode(canonicalWorldMatrix, explodeOffsetMm * factor)`. At `factor === 0` or `enabled === false`, display matrix equals canonical world matrix to **`0.000000 mm` exact (`===`)**.
2. **Zero-Leakage Matrix Across ALL 6 Downstream Engineering & Manufacturing Pipelines (Tested Adversarially at `factor = 1.0`):**
   - **`STEP AP242` XCAF Export (`A-07`, `cad.worker.ts:2624::handleExportAssemblyStep`):** Byte-for-byte **identical SHA-256** (`K-08`) when `explode.enabled = true, factor = 1.0` vs `enabled = false, factor = 0.0` (`placement error <= 1e-6 mm`).
   - **Exact B-Rep Interference Check (`A-05` / `P-15`):** Identical clash pairs and overlap volumes (`<= 1e-5 mm³`) whether exploded or collapsed — exploding a clashing assembly MUST NOT falsely report `0 clashes`!
   - **Assembly Mass, CoM & Steiner Parallel-Axis Inertia (`A-06`):** Identical `totalMassGrams`, `centerOfMassMm`, and `inertiaTensorGmm2` (`0.000000` delta) whether exploded or collapsed — exploding parts outward MUST NOT inflate $I_{xx}/I_{yy}/I_{zz}$ via Steiner's $m d^2$ term!
   - **Orthographic HLR Projections (`D-01`) & Tier-1 Exports (`STL`, `3MF`, `SVG`, `DXF`):** Canonical manufacturing exports MUST read canonical transforms only (`<= 1e-4 mm` / `<= 1e-6 mm`), never exploded display offsets.
   - **Offline Machine Verifier (`OR-15`):** Always verifies canonical manufacturing geometry, never exploded view positions.
   - **BOM Quantities (`A-07`):** Identical BOM counts/masses whether exploded or collapsed.
3. **Viewport GPU (`P-10 >= 30 FPS`), Memory Disposal, Unit Parity & `OR-14` Coverage:**
   - `AssemblyViewportRenderer` applies exploded matrices directly via `instancedMesh.setMatrixAt(i, mat4)` (`0` extra draw calls for instances!) and renders explosion trail lines in a **single merged `THREE.LineSegments`** (`1` draw call) cleanly disposed in `clear()`/`dispose()` (`0` WebGL buffer leaks).
   - All numeric step-offset inputs/readouts in `assembly-panel.ts` honor canonical `mm` storage with exact `mm` / `µm` / `in` (`25.4` exact) switching (`0.000 µm` drift on round-trip).
   - Every new `data-testid` control in `assembly-panel.ts` (and optional `calibration-panel.ts`) MUST ship with a Hamilton-accurate entry in `packages/app/public/knowledge/hover-help-v1.json` (`+0 B` JS, `100%` static + live-DOM CI gate green).

---

## 4. Pillar 3 — Mandatory Per-PR Metrology & Physical Conversion Veto Gate: **Brief `H10` (`H10-T1`..`H10-T6`)**

Every Wave 14 PR (Phase 14A Tracks A/B/C, Phase 14B Track D, and Stage Close `v1.3.0`) requires **independent dual sign-off**: `@jay` (ADR `009`/`011`/`012`/`013` 3-layer QA gate) **AND** `@hamilton` issuing **`METROLOGY & CONVERSION CERTIFIED PASS`** against the concrete binary checks below. Failure of ANY applicable check triggers **`REJECTED — ACCURACY / CONVERSION DEFECT`** blocking PR merge.

| Gate ID | Applies To | Mandatory Verification & Exact Numeric Tolerance / Negative-Control Trap | Required Executed Proof |
| :---: | :--- | :--- | :--- |
| **`H10-T1`** | **Every Wave 14 PR** *(14A-A/B/C, 14B-D, Close)* | **Immutable `P-18` Ladder, Offline SW, Perf Contract & Zero-Weakening Lock:** App JS Brotli `q=11` `<=` per-stage hard cap (`<= 492,729 B` 14A-A, `<= 493,750 B` 14A-B/C, **`<= 495,000 B`** 14B-D & Stage Close; immutable `500,000 B` ceiling); strictly **`3`** `.js` assets (`index`, `cad.worker`, `occt-wasm`); **`WASM = 4,620,162 B` (`+0 B`)**; `dist/sw.js <= 2,900 B < 5,000 B` precaching `/manual.html` + all `5` `/knowledge/*-v1.json` packs under `COOP`/`COEP`; `0` edits to `NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `wasm/**`, or `179e171`'s `{ trackRenderInfo?: boolean }` in `three-browser-vite-plugin.ts`; Single-Side Worker Guard (`0` main-thread runtime imports of 5 domain packages); `P-13 = 0`, `P-17 = 0`. | Live `node scripts/check-bundle-size.mjs`, `boundaries.test.ts 5/5`, `pwa-sw.test.ts`, `git diff --name-only` lock check, and `E-01` offline E2E. |
| **`H10-T2`** | **Phase 14A Track A** *(`OR-18` Manual Sync + `Q-04` 5-Group Lint + `Q-01` 26-Shard Stryker)* | **`OR-18` Physics-to-Code Audit & CI Tooling Integrity (`+0 B` JS):** (a) `docs/manual/formula-registry.json` updated to `v1.2.0`/`v1.3.0` with complete `EQ-*` entries for `OR-14`..`OR-17`; `manual-science-audit.test.ts` executes live numerical assertions proving `S = 1/(1+δ)` (`<= 1e-12` rel, shrink `S>1` / expand `S<1` / stable `S=1`), Double-Compensation Guard ($S^2$ blocked), `ANISOTROPIC_BREP_UNSUPPORTED`, `DFM-L04` PVC/Kydex `0`-byte CO₂ refusal + chrome-tan HEPA, clicker `0.000 mm` kerf & `20T`/`40T` tonnage bridge (`<= 1e-9 tons`), `OR-17` `D1`–`D4` / `N_A === N_B` / `.DST <= 0.10 mm` / `DFM-L01` (`2.0 mm`) vs `DFM-ST-04` (`3.0 mm`), `VM-CNC` (`1e-4`/`1e-3 mm`, `0.01°`, Stage B `+50 mm` air-cut), and Saturn 4 Ultra `0.019 mm` + honest `virtual-reference-default` provenance (zero `0.000 mm` fabrication); byte-deterministic zero-CDN `dist/manual.html`. (b) `scripts/run-lint.mjs` `5` disjoint groups (`0` warnings, `0` dropped/duplicated files vs `eslint .`, desktop `< 12 s` / `< 15 s` `Q-04`). (c) `.github/workflows/mutation.yml` + `scripts/run-mutation-summary.mjs` `26` file-disjoint shards (`0` duplicate files) AND all `6/6` `vitest.stryker.config.ts` aligned to `testTimeout: 15000` (`0` `RuntimeError`s). | `npm run manual:audit`, `npm run manual:build`, `npm run lint` (timed), `packages/kernel/tests/w11-group-q-tools.test.ts`, and `node scripts/check-bundle-size.mjs` (`+0 B`). |
| **`H10-T3`** | **Phase 14A Track B** *(`F-02` / `X-05` External Corpus Remediation)* | **Zero-Weakening Corpus Remediation & Opt-In Healing Containment:** `fusion-gallery-translator.ts` remains **unexported** from `packages/kernel/src/index.ts` (`+0 B` `cad.worker`); any `occt-wasm-kernel.ts` edits stay `<= +1,000 B` Br11 (`+0 B` WASM) and strictly opt-in (zero silent mutation of user B-Rep solids or exported STEP/STL/3MF); `healImportedShape` rejects non-finite / `<= 0` / over-relaxed tolerances and releases 100% of temporary OCCT handles (`P-13 = 0` on both valid and failed shapes); `F02_MAX_VOL_REL_ERROR = 1e-5`, `X-03 <= 1e-6`, `K-01..K-11`, and `P-07 <= 500 ms` 100% unweakened; `0` CAD corpus files in Git, `0` PR CI network calls; desktop replay proves non-regressing `F-02 >= 93.33%` (`0` crashes, `<= 2.5 GB` RSS) and `X-05 >= 97.1%` (`<= 6` crashes, `0` leaks, `<= 2.5 GB` RSS). | `packages/kernel/tests/bench-fusion-*.test.ts`, `packages/kernel/tests/bench-corpus-*.test.ts`, `K-01..K-11` & `P-13` Vitest suites, `git ls-files .corpus-cache/` (`0`), and desktop cached corpus replay logs. |
| **`H10-T4`** | **Phase 14A Track C** *(`G-11` #2 Headless Exploded Assembly Engine)* | **Non-Destructive Exploded-View Math & Zero-Leakage Headless Proof:** Pure-TS `packages/assembly/src/exploded-view.ts` (`0` DOM/Three.js/OCCT imports) proves: (a) `factor === 0` or `enabled === false` produces `0.000000 mm` exact identity against canonical `SE(3)` world transforms; (b) radial/axial/manual explode offsets scale linearly (`<= 1e-12 mm`), reject `NaN`/`Infinity`/out-of-range `factor`, and compute exact start/end explosion trail segments (`<= 1e-12 mm`); (c) **Adversarial Zero-Leakage Proof at `factor = 1.0`:** canonical `AssemblyDocument` is bit-identical (deep frozen / unmutated), `computeAssemblyMassProperties()` (`A-06` mass/CoM/Steiner inertia) delta `=== 0.000000`, `extractAssemblyBom()` (`A-07`) delta `=== 0`, and interference inputs (`A-05`) receive strictly canonical placements; `Q-02 >= 92%` lines and `Q-01` `exploded-view.ts >= 65%` kill rate protecting `@sjcad/assembly`'s `59%` floor (`+0.50 pp` margin). | `packages/assembly/tests/exploded-view.test.ts`, `boundaries.test.ts 5/5`, `npm run test:coverage`, and `assembly-schema-se3` Stryker shard check (`0` `RuntimeError`). |
| **`H10-T5`** | **Phase 14B Track D** *(`W14-APP-INTEGRATION`: `G-11` #2 UI/Worker/Viewport + `W14-S1`/`W14-S2` Offset + Layer 2 Script `17`)* | **End-to-End Exploded Isolation, `P-18 <= 495,000 B`, Unit Parity & `OR-14` 100% Coverage:** (a) **Live Worker Zero-Leakage Trap:** With an active assembly exploded (`enabled: true, factor: 1.0`), `EXPORT_ASSEMBLY_STEP` (`AP242`) emits the **exact same SHA-256 byte stream** (`K-08`) as `factor: 0.0`, and `A-06` mass/CoM/inertia & BOM readouts stay identical (`0.000000` delta); (b) `AssemblyViewportRenderer` updates `InstancedMesh` matrices in-place + renders explosion trails via `1` `THREE.LineSegments` cleanly disposed on `clear()`/`dispose()` (`0` WebGL errors, `P-10 >= 30 FPS`); (c) `0.000 µm` `mm`/`µm`/`in` unit-switch parity across all new `assembly-panel.ts` (and optional `calibration-panel.ts`) controls; (d) `hover-help-v1.json` 100% static + live-DOM coverage (`0` missing, `0` orphans, `0` `M*` jargon); (e) `W14-S1`/`W14-S2` holds **`P-18 <= 495,000 B`** (`target <= 494,000 B`, `3` `.js` assets, `dist/sw.js <= 2,900 B`); (f) Layer 2 Script `17` passes (`0` hooks, `PROVED_FAIL` negative control verified, `maxDiff <= 0.005`, `01`–`16` goldens 100% untouched: `74/75` steps `0.0000%` drift and `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`). | `packages/app/tests/w14-*.test.ts`, `hover-help-coverage.test.ts`, `w12-stage0-catalog-hydration.test.ts`, `packages/app/e2e/` (`38+/38+` PASS incl. `E-01` offline), desktop `npm run test:handson` (`01`–`17`), and `node scripts/check-bundle-size.mjs`. |
| **`H10-T6`** | **Wave 14 Stage Close** *(`v1.3.0` Release Certification)* | **Full Integrated `v1.3.0` Release Certification:** Uncontended desktop `npm run verify` (`7/7` TS, `Q-04` `0` lint warnings **`< 15 s`** across `5` groups, `100%` Vitest, `P-18 <= 495,000 B` across `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js < 5,000 B`, `100%` E2E), `npm run manual:audit` PASS, `Q-02` V8 coverage PASS (`>= 87%` headless / `>= 93%` Tier-A), **`26`-shard `Q-01` StrykerJS** across all `6` headless packages (`0` runtime errors, all `6` locked floors PASS), live 3-OS **`E-02`** `100%` byte parity, fresh desktop cached corpora (`X-03 5/5 <= 1e-6`, `F-02`, `X-05`, `0` CAD files in Git, `0` leaks), full Layer 2 `01`–`17` PASS (`0` hooks, `<= 0.005`), desktop `npm run bench -- --check-regression` vs `v1.2.0` (`016d724`) PASS (`P-01 <= 1.0 s`, `P-07 <= 500 ms`, `P-10 >= 30 FPS`, `P-17 = 0`, `S-06 <= 50 ms`), uniform `1.2.0 -> 1.3.0` bump (`0` unwanted dep changes), and Dual `@jay` + `@hamilton` Brief `H10` Sign-Off. | Committed `v1.3.0` Scorecard, `26`-shard `Q-01` summary JSON, `E-02` 3-OS summary JSON, `latest-handson-summary.json`, and signed Dual Gate in `2026-*-wave-14-close.md`. |
