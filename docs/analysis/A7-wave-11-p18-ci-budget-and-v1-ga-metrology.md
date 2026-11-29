# SJ Cad Analysis A7 — Wave 11 `P-18` Headroom, CI/StrykerJS Compute Budgets, Corpus Hardware Envelopes, Anti-Gaming Controls & `v1.0.0` GA Brief `H7` Metrology Gate

- **Author:** Alexander Hamilton (`@hamilton-analyst`, Principal Software & Hardware Engineer Analyst)
- **Date:** 2026-11-29
- **Branch & Verified Base Commit:** `docs/w11-a7-hamilton` (branched directly from clean post-Wave-10 `main` `c65e51f40882e0494a0052abf872f018f7974783` [Merge PR #99 `chore/wave-10-close`, code commit `36110ef`]: `767/767` Vitest across `145` files, `30/30` Playwright E2E, `64/64` Layer 2 `01`–`14` PASS, `98/112` Scorecard `98/98 PASS` [`73/80` parity, `24/25` lead, `1` report-only `A-04`], `P-18 = 490,952 B / 500,000 B` App JS across `3` `.js` assets, `4,620,162 B` Kernel WASM, `dist/sw.js = 2,353 B`)
- **Target Scope:** Wave 11 Scorecard Closure (`98 -> 106/112` total measured = `105/105` non-gap [`80/80` Parity + `25/25` Lead] + `1` report-only `A-04`, leaving strictly `6` unmeasured `DECLARED-GAP` rows) and **`v1.0.0` GA Release**
- **Target Audience:** John Adams (`@adams-planner` — Wave 11 ADR, `WAVE-11-MANIFEST.md` & Disjoint Track Briefs), Benjamin Franklin (`@franklin-researcher` — companion `R14`), George Washington & Continental Army (`@washington` / `@continental-builder`), John Jay (`@jay-verifier`)
- **Immutable Locks:** `docs/architecture/NORTH-STAR.md` remains **100% immutable**. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11`) remains **100% immutable and unweakened**. Strictly **`3` `.js` assets**, **`0` WASM rebuild (`4,620,162 B`)**, and **`dist/sw.js < 5,000 B`** hold throughout Wave 11 and `v1.0.0` GA.
- **Empirical Audit Basis:** Every file count, line number, LOC total, StrykerJS mutant calibration (`de40da0 -> c65e51f`), import graph check, and `P-18` figure was verified directly against `git show c65e51f:<path>` and recorded Wave 10 close artifacts (`docs/handoffs/sessions/2026-11-28-wave-10-close.md`, `docs/benchmarks/results/2026-11-29-36110ef-desktop.json`, `docs/benchmarks/mutation/2026-11-24-de40da0-kernel-pure.json`). Uncached out-of-git corpus measurements (`X-03`, `X-05`, `F-02`, `MG-5`) are explicitly tagged `Unverified — needs cached run`.

---

## 1. Executive Verdict & High-Severity Systems Findings

### Binary Stage 0 Seam Prep Verdict for Wave 11: **NO STAGE 0 SEAM PREP REQUIRED**

### Overall Verdict: **GO FOR WAVE 11 (`v1.0.0` GA) — `P-18` Incurs `~+0 to +12 B` (`>= 8,000 B` Reserve Below Immutable `500,000 B`), With 5 Critical Pre-Execution Systems Hazards Identified & Mitigated Below**

Direct inspection of `c65e51f` uncovered **five concrete systems-engineering findings** that MUST be designed into Wave 11 briefs before builders start:

1. **Zero-Bloat `eslint.baseline.mjs` Deletion (`P-18` delta `~+0 to +12 B`):** `document-session.ts` (`eslint.baseline.mjs:27–34`, citing `4004c79` lines `307, 321`) **already has `0` remaining `no-fallthrough` violations on `c65e51f`** because `getDirectFeatureDependencies()` was refactored into `packages/kernel/src/document/timeline-reorder.ts:65–97`. Only **`packages/app/src/ui/m3-construct-drafts.ts`** (shifted from `4004c79` lines `775/817` to **`L766` and `L808`** on `c65e51f`) requires two trivial `break;` statements (`+0 to +12 B` Br11 in `index-*.js`), keeping combined App JS at **`~490,952–490,964 B` (`>= 9,000 B` reserve; hard Wave 11 cap `<= 492,000 B` = `>= 8,000 B` reserve)**.
2. **StrykerJS Phase 1 Grew `1.68×` Since `HARDEN-1` (`timeout-minutes: 90` Breach Risk):** `packages/kernel/stryker.config.json` globs now match **`15` files / `21,836` LOC** on `c65e51f` (up from `11` files / `13,004` LOC / `11,163` mutants in `de40da0`, which took `1,199 s` on a 32-thread Ryzen 9 3950X). On 4-vCPU GitHub Actions `ubuntu-latest`, an unsharded Phase 1 run projects **`~18,750` mutants (`~115–155 min`)**, breaching `.github/workflows/mutation.yml:22`'s `90 min` cap! Wave 11 MUST parallelize `.github/workflows/mutation.yml` into a **multi-job matrix** (sharding Phase 1 `@sjcad/kernel` + parallel Phase 2A jobs across `@sjcad/{interchange,leather,horology,assembly,cam}`).
3. **`F-02` Silent Self-Comparison Loophole (`replay-corpora.mjs:471–496`):** Currently `replayFusionDesignJson()` only recognizes a custom `{ operations: [...] }` schema, whereas real Autodesk Fusion 360 Gallery `r1.0.1` JSON files use `{ entities, sequence, timeline }`. When `designJson.operations` is missing, `replay-corpora.mjs:471–496` silently sets `evaluatedVolume = refVolume` and compares `refVolume` **against itself (`volRel = 0`)**! Wave 11 MUST ship a real `fusion-gallery-translator.ts` and strictly ban `replayedShapeId === refShapeId` self-comparison.
4. **Node `2 GiB` Buffer Crash Hazard in `fetch-corpora.mjs:375` + Missing `.7z` Extractor:** `extractZipArchive()` calls `readFileSync(zipPath)` into a single V8 `Buffer`, which throws `ERR_FS_FILE_TOO_LARGE` on `r1.0.1.zip` if `> 2 GiB`. Meanwhile `abc_0000_step_v00.7z` (`X-05`) is a `.7z` archive, which `fetch-corpora.mjs:555–562` does not extract at all, and `nist-mbe-pmi` (`corpus-manifest.ts:154–167`) lists `expectedModelCount: 15` against only `5` `downloadUrls`. All three MUST be fixed cleanly in Wave 11.
5. **CI Coverage Timeout Margin (`8m35s / 10m`) & `E-02` Commit-SHA Freshness Gap:** Wave 10's `coverage` CI job ran `6m53s–8m35s` against `timeout-minutes: 10` (`.github/workflows/ci.yml:49`) — bump to `15 min` for headroom. And `compareCrossOsDeterminismReports()` (`packages/kernel/src/bench/cross-os-determinism.ts:56–154`) does not yet assert that `linux`, `darwin`, and `win32` artifacts share the same `commit` SHA — Wave 11 MUST add strict commit-equality checking.

| Gate / Workstream | Hard Target / Invariant | Verified `c65e51f` | Wave 11 / `v1.0.0` GA Hard Gate | Status |
| :--- | :--- | :--- | :--- | :---: |
| **`P-18` App JS (`q=11`)** | `<= 500,000 B` (**immutable**, `3` `.js` assets) | `490,952 B` (`9,048 B` reserve) | **`<= 492,000 B`** (**`>= 8,000 B` reserve**; `0` Stage 0) | **GO** |
| **`P-18` Kernel WASM (`q=11`)** | `<= 5,000,000 B` (`0` rebuild) | `4,620,162 B` (`379.8 KB` reserve) | **`4,620,162 B`** (`+0 B`, zero rebuild) | **PASS** |
| **PWA `dist/sw.js`** | `< 5,000 B` | `2,353 B` (`2,647 B` reserve) | **`< 5,000 B`** (`2,353 B`, `+0 B`) | **PASS** |
| **`E-02` 3-OS CI (`25/25` Lead)** | Linux + macOS + Windows `K-08` identical | Linux only (`1/3` OS) | Dedicated workflow (`~30–49` billed min/run; PR CI untouched) | **GO** |
| **`Q-01` StrykerJS (Phase 1 + 2A)** | Phase 1 `>= 58%` + Phase 2A 5-pkg baselines | `de40da0` `58.50%` (stale; `1.68×` LOC) | Matrix `.github/workflows/mutation.yml` (`<= 65 min` wall; `0` PR impact) | **GO** |
| **`Q-02` Coverage / `Q-04` ESLint** | Floors enforced; `eslint.baseline.mjs` deleted | `87.63%` / `93.75%`; `6` baselined | `0` baseline file, `0` warnings, `ci.yml` `coverage` timeout `15 min` | **GO** |
| **Out-of-Git Corpora (`X-03/05`, `F-02`)** | Real cached desktop replay (`P-12 <= 2.5 GB`, `P-13 = 0`) | Uncached `skipped` (`0` net in CI) | `50`-model subprocess chunking, `30 s` timeout, real `F-02` translator | **GO** |
| **`v1.0.0` GA Metrology (`Brief H7`)** | `106/112` (`80/80` Parity, `25/25` Lead), 1:1 shop files | `98/112` (`73/80`, `24/25`) | Mandatory Dual `@jay` + `@hamilton` `Brief H7` Sign-Off | **GO** |

---

## 2. Pillar 1A — Empirical `P-18` Headroom Audit & Binary Stage 0 Verdict

### 2.1 Verified `c65e51f` Production Bundle Baseline (`scripts/check-bundle-size.mjs`)

Verified directly from Wave 10 close (`docs/handoffs/sessions/2026-11-28-wave-10-close.md:42–48`, `docs/benchmarks/results/2026-11-29-36110ef-desktop.json`, and immutable `scripts/check-bundle-size.mjs:8–15`):

| Asset (`packages/app/dist/`) | Kind | Raw Bytes | Brotli `q=11` Bytes (`P-18`) | Share of App JS | Wave 11 Est. Delta | Wave 11 Hard Cap (`Br11`) |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: |
| `assets/cad.worker-mn4hdbBZ.js` | `JS` | `1,243,021 B` | **`290,640 B`** (`0.291 MB`) | `59.20%` | **`+0 B`** | **`<= 291,500 B`** |
| `assets/index-DdEQPbQ-.js` | `JS` | `800,051 B` | **`177,362 B`** (`0.177 MB`) | `36.13%` | **`+0 to +12 B`** | **`<= 178,000 B`** |
| `assets/occt-wasm-CDrcLAa-.js` | `JS` | `71,526 B` | **`22,950 B`** (`0.023 MB`) | `4.67%` | **`+0 B`** | **`22,950 B`** |
| **App JS Total (`P-18`, strictly `3` `.js` assets)** | **`JS`** | **`2,114,598 B`** | **`490,952 B`** (`0.491 MB`) | **`100.00%`** | **`+0 to +12 B`** | **`<= 492,000 B`** *(reserve `>= 8,000 B`)* |
| `assets/occt-wasm-BOTzB_Y6.wasm` | `WASM` | `19,268,669 B` | **`4,620,162 B`** (`4.620 MB`) | — | **`+0 B`** | **`4,620,162 B`** *(`0` WASM rebuild)* |
| **Combined `P-18` Total (JS + WASM)** | **All** | `21,383,267 B` | **`5,111,114 B`** (`5.111 MB`) | — | **`+0 to +12 B`** | **`<= 5,112,162 B`** *(`/ 5,500,000 B`)* |
| `sw.js` *(root, `pwa-sw-plugin.ts`)* | `SW` | **`2,353 B`** | `826 B` *(non-assets)* | Limit `< 5,000 B` | **`+0 B`** | **`< 5,000 B`** *(`2,647 B` margin)* |

*Note on `v1.0.0` version bump:* `packages/app/public/manifest.json` (`39` lines) carries no version field, and `packages/app/pwa-sw-plugin.ts:59–75` hashes asset URLs + SHA-256 digests into fixed-length `sjcad-precache-<8 hex>` so `dist/sw.js` remains **byte-exact `2,353 B`**. If any UI string prints `1.0.0-rc.1 -> 1.0.0`, it removes 5 characters (`-0 to -5 B`).

### 2.2 Exact Audit of the 2 Runtime `src/` Files in `eslint.baseline.mjs`

Full `git show c65e51f` inspection of all 4 files in `eslint.baseline.mjs:15–51`:

| File | `eslint.baseline.mjs` Citation (`4004c79`) | Exact State on `c65e51f` | Required Wave 11 Edit | Target Chunk | Est. Br11 Delta |
| :--- | :--- | :--- | :--- | :---: | ---: |
| `packages/kernel/src/document/document-session.ts` | `2` `no-fallthrough` at `L307, L321` (inner `switch (def.kind)`) | **`0` violations remain!** `getDirectFeatureDependencies()` was moved to `timeline-reorder.ts:65–97` (`getDatumPlaneDependencies` / `getDatumAxisDependencies`). Full audit of all `11` `switch` blocks (`L524, 544, 765, 1332, 1683, 1990, 2225, 2276, 2460, 4401, 4935`) confirms every case terminates cleanly. | **None (`0` lines edited in `document-session.ts`)** | `cad.worker` | **`+0 B`** |
| `packages/app/src/ui/m3-construct-drafts.ts` | `2` `no-fallthrough` at `L775, L817` (inner `switch (def.kind)`) | **Shifted to `L766` (`case 'datumAxis':`) & `L808` (`case 'mirror':`)** inside `switch (feature.kind)` (`L706`). Inner `switch (def.kind)` blocks at `L710–763` (`datumPlane`) and `L769–805` (`datumAxis`) return in all branches without trailing `break;`. | Add `break;` at `L764` and `L806` (after each inner `switch`, zero behavior/control-flow change). | `index` | **`+0 to +12 B`** |
| `packages/kernel/tests/box-kernel.test.ts` | `1` `prefer-const` at `L192` (`let compoundId`) | Confirmed at **`L192`** (`let compoundId = kernel.makeCompound(...)`). | Change `let compoundId` -> `const compoundId`. | *(test only)* | **`+0 B`** |
| `scripts/wave-worktrees.mjs` | `1` `no-control-regex` at `L65` (`\x00-\x1f\x7f`) | Confirmed at **`L65`** (`/[\s~^:?*[\]\x00-\x1f\x7f]/.test(ref)`). | Replace control-range regex with `hasAsciiControlChar(ref)` (`c < 0x20 \|\| c === 0x7f`) + `/[\s~^:?*[\]]/.test(ref)` (avoids `eslint-disable` comments completely!). | *(Node script)* | **`+0 B`** |

- **Tree-Shaking & Minifier Proof (`m3-construct-drafts.ts`):** `m3-construct-drafts.ts` (`51,800 B` raw, `1,481` lines) is bundled exclusively into `index-*.js`. Adding two unreachable-in-TS `break;` statements adds `12` raw characters (`break;` appears `> 50×` inside `index-*.js` and is already in Brotli's back-reference window); esbuild may even emit `break;` cleanly inside the same switch frame with **`<= +12 B` Brotli `q=11`** and **zero** change to Rollup export reachability or `m3-construct-drafts.test.ts` (`100%` line coverage preserved).

### 2.3 Barrel-Export Leakage Audit (`packages/kernel/src/index.ts` & Rollup Tree-Shaking)

Full import-graph audit across all `47` files in `packages/app/src/**` (`305` imports from `@sjcad/kernel`) and all `7` `packages/*/package.json` manifests on `c65e51f`:

1. **Current Safety Margin:** All `6` headless packages (`@sjcad/{kernel,interchange,leather,horology,assembly,cam}`) declare **`"sideEffects": false`**, and **`0`** files in `packages/app/src/**` import any symbol from `packages/kernel/src/bench/*` (`METRIC_REGISTRY`, `CORPUS_MANIFEST`, `compareCrossOsDeterminismReports`, `renderScorecardMarkdown`, `compareBenchmarkRegression`).
2. **Latent Leakage Hazard Found (`corpus-manifest.ts:222`):** While `metric-registry.ts:1821–1828` uses lazy `getMetricByIdMap()`, **`packages/kernel/src/bench/corpus-manifest.ts:222–224`** executes a top-level `const CORPUS_BY_ID = new Map<string, CorpusDescriptor>(CORPUS_MANIFEST.map(...))`. Today Rollup drops it ONLY because `"sideEffects": false` is set and `packages/app/src` imports nothing from `corpus-manifest.ts`. Convert `CORPUS_BY_ID` to lazy initialization (matching `metric-registry.ts:1821`) so it is safe even under non-`sideEffects` bundlers.
3. **Hard Non-Barrel Rule for ALL Wave 11 Additions (`+0 B` in `packages/app/dist/`):**
   - **MUST NOT** be re-exported from `packages/kernel/src/index.ts` (or imported from `packages/app/src/**`):
     - `fusion-gallery-translator.ts` (new `F-02` Fusion 360 Gallery `sequence`/`entities` -> SJ Cad replay translator)
     - Corpus subprocess chunk worker (`packages/kernel/scripts/replay-corpus-worker.mjs`) & updated `fetch-corpora.mjs` / `replay-corpora.mjs`
     - Group `Q` benchmark ingestion modules (`Q-01` Stryker JSON reader, `Q-02` coverage floor reader, `Q-04` ESLint runner, `Q-05` hands-on JSON summary reader)
     - `E-02` cross-OS determinism CLI runner (`scripts/run-e02-determinism.mjs` or `packages/app/perf/run-browser-perf.ts --only-e02`)
     - Phase 2A StrykerJS configs (`packages/{interchange,leather,horology,assembly,cam}/{stryker.config.json,vitest.stryker.config.ts}`)
   - **Already-Exported Bench Modules (`packages/kernel/src/index.ts:385–463`):** `cross-os-determinism.ts` (`L415–421`) and `corpus-manifest.ts` (`L444–463`) are already re-exported from `@sjcad/kernel` for tests/scripts only; keep them pure (`0` top-level `new Map` side effects) and `0` imports from `packages/app/src/**`.

### 2.4 Binary Stage 0 Verdict & Standby Reclamation Levers

- **Binary Verdict:** **`NO STAGE 0 SEAM PREP REQUIRED`**. Wave 11 is tooling, verification, CI, corpus replay, and release packaging (`+0 to +12 B` runtime delta), leaving **`~9,036 B` live reserve** (`>= 8,000 B` hard Wave 11 floor below immutable `500,000 B`).
- **Hard Wave 11 Caps:** App JS **`<= 492,000 B`** (`cad.worker <= 291,500 B`, `index <= 178,000 B`, `occt-wasm = 22,950 B`, strictly **`3` `.js` assets**), Kernel WASM **`4,620,162 B`**, `dist/sw.js < 5,000 B` (`2,353 B`).
- **Standby Reclamation Levers (Retained from `A6` §2.3 — Trigger ONLY if any build exceeds `491,500 B`):**
  - `W10-R1`: Split `sketch-spline.ts` display sampling (`-1,400 to -2,400 B` `index`)
  - `W10-R2`: Migrate remaining `355` `createEl(` calls to `panel-helpers.ts` (`-2,500 to -4,500 B` `index`)
  - `W10-R3`: Deduplicate `cad.worker.ts` `Float32Array` packers / demo builders (`-2,000 to -3,800 B` `cad.worker`)
  - *(Total standby reserve: `-5,900 to -10,700 B` Br11; expected unused in Wave 11.)*

---

## 3. Pillar 1B — GitHub Actions CI Minutes, Runner Cost & Phase 2A StrykerJS Compute Budgets

### 3.1 `E-02` 3-OS Cross-Platform Determinism Workflow Cost & Trigger Architecture

Running `E-02` (`24/25 -> 25/25` Lead Score) requires real Chromium + headless Node `@sjcad/kernel` `K-08` execution on `ubuntu-latest`, `windows-latest`, and `macos-latest`.

**Design Imperative:** Do **NOT** execute full `packages/app/perf/run-browser-perf.ts` (`P-01..P-17` + GPU stress) inside the 3-OS workflow — add a dedicated lightweight **`--only-e02`** flag (or standalone `scripts/run-e02-determinism.mjs`) that starts `vite preview`, exports `AP214` (3×) + `AP242` (3×) (+ optional `K-08` SVG/DXF/STL/3MF shop digest vector) in headless Chromium, cross-checks against Node `@sjcad/kernel`, and writes `e02-determinism-<platform>-<commit>.json`.

| Matrix Job | Runner OS | Billing Multiplier | Checkout + `npm ci` (Cached) | Playwright Chromium (Cached / Cold) | `npm run build` | `E-02` Chromium + Node `K-08` | Est. Wall Time | Est. Billed CI Minutes |
| :--- | :---: | :---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `e02-linux` | `ubuntu-latest` | **`1×`** | `~35 s` | `~20 s` / `~60 s` | `~20 s` | `~25 s` | **`2.0–3.0 min`** | **`2–3 min`** |
| `e02-windows` | `windows-latest` | **`2×`** | `~75 s` | `~45 s` / `~110 s` | `~35 s` | `~35 s` | **`3.5–5.0 min`** | **`7–10 min`** |
| `e02-macos` | `macos-latest` | **`10×`** | `~40 s` | `~25 s` / `~75 s` | `~25 s` | `~25 s` | **`2.0–3.5 min`** | **`20–35 min`** |
| `e02-verify-aggregate` | `ubuntu-latest` | **`1×`** | `~10 s` | `0 s` | `0 s` | `~10 s` | **`~0.5 min`** | **`1 min`** |
| **Total per 3-OS Run** | **3 OSes** | — | — | — | — | — | **`~4–5 min` wall** | **`30–49 billed min`** |

- **Caching Strategy (Mandatory — Cuts macOS Cost by `~10–15` Billed Min/Run):**
  1. `actions/setup-node@v4` with `node-version: 22` and `cache: npm`.
  2. `actions/cache@v4` caching Playwright Chromium (`~/.cache/ms-playwright` on Linux, `~/Library/Caches/ms-playwright` on macOS, `%LOCALAPPDATA%\ms-playwright` on Windows) keyed on `${{ runner.os }}-playwright-chromium-${{ hashFiles('package-lock.json') }}`, executing `npx playwright install chromium` (and `--with-deps` on Linux only) on cache miss.
  3. Job `timeout-minutes: 15` per OS job (`fail-fast: false` so all 3 OS diagnostics surface on failure).
- **Trigger Policy (Zero Impact on PR CI `.github/workflows/ci.yml`):**
  - **NEVER** trigger on every `pull_request` (prevents burning `30–49` billed min per PR push and keeps existing PR `verify` untouched).
  - Trigger strictly on:
    1. `workflow_dispatch` (manual release / wave close verification),
    2. `push` to `main` (path-filtered to `packages/kernel/src/**`, `packages/interchange/src/**`, `packages/app/src/**`, `package-lock.json`, `.github/workflows/cross-os-determinism.yml`),
    3. `push` tags `v*` (mandatory release gate for `v1.0.0` GA), and
    4. Optional PR label `run-e02` (`if: contains(github.event.pull_request.labels.*.name, 'run-e02')`).
  - Projected monthly spend (`~10` `main` pushes + release tag): **`~350–500` billed min/month** (well within GitHub Free `2,000` min/month for private repos, `$0` on public repos).

### 3.2 Phase 1 Growth & Phase 2A StrykerJS Pure-TS Sizing Across All 6 Headless Packages

#### Empirical Calibration (`2026-11-24-de40da0-kernel-pure.json` -> `c65e51f`)
- At `de40da0` (`HARDEN-1`), Phase 1 mutated `11` files totaling **`13,004` LOC**, producing **`11,163` total mutants** (**`0.858` mutants/LOC**; `7,800` valid / `3,363` TS compile-error = `69.9%` valid) in **`1,199 s` (`19m 59s`)** on the 32-thread desktop `Ryzen 9 3950X` (**`107.4 ms/mutant`** wall time).
- On GitHub Actions `ubuntu-latest` (`4` vCPUs, `16 GB` RAM), StrykerJS scales near-linearly with effective worker concurrency (`~3.5–4.5×` slower wall time than 32-thread Ryzen 9 3950X -> **`~380–480 ms/mutant`** wall time).
- **CRITICAL DISCOVERY — Current Phase 1 Globs Grew `1.68×` (`13,004 -> 21,836` LOC):**
  `packages/kernel/stryker.config.json:17–24` now matches **`15` files / `21,836` LOC** on `c65e51f` (adding `parameter-bindings.ts` `1,103`, `timeline-reorder.ts` `375`, `sparse-linear-algebra.ts` `1,027`, `sketch-solver.ts` `61`, plus growth in `document-session.ts` `3,358 -> 5,695` and `dogleg-solver.ts` `1,133 -> 2,402`). Unsharded, Phase 1 projects **`~18,750` mutants** -> `~34 min` desktop / **`~115–155 min` on 4-vCPU `ubuntu-latest`**, which **EXCEEDS `.github/workflows/mutation.yml:22`'s `timeout-minutes: 90`!**

#### Exact Pure-TS vs BRep-Coupled Inventory on `c65e51f` (Zero-Fabrication `git show` Audit)

Every `.ts` file under `packages/*/src/` (excluding barrels `index.ts` and `.d.ts`) was parsed with comments stripped to separate 100% pure-TS modules from runtime `BRepKernel`/`OcctWasm`/`DocumentSession`-coupled modules:

| Package | Pure-TS Files / LOC | BRep-Coupled Excluded (Files / LOC) | Pure vs OCCT Test Files (`c65e51f`) | Est. Mutants (`0.86/LOC`) | Est. Desktop Time (`32T`) | Est. CI `ubuntu-latest` (`4 vCPU`) | Recommended Matrix Shard(s) in `mutation.yml` |
| :--- | ---: | ---: | :---: | ---: | ---: | ---: | :--- |
| **`@sjcad/kernel` (Phase 1)** | `15` / **`21,836`** *(config globs)* | `occt-wasm-kernel.ts` (`7,867`), `src/bench/**` (`3,534`), `features/machinery/surfacing` | `16` pure / `37` occt *(12 excluded in `vitest.stryker`)* | **`~18,750`** | `~34 min` | `~115–155 min` *(unsharded!)* | **Split 2 shards:** `kernel-solver-topo` (`9,100` LOC / `~48–62 min`) + `kernel-document` (`12,736` LOC / `~62–80 min`, or `document-session` solo) |
| **`@sjcad/interchange` (2A)** | `19` / **`10,852`** | `5` / `2,719` (`hlr-projection`, `setup-package`, `step-roundtrip`, `xcaf-assembly`, `configuration-batch-export`) | `13` pure / `8` occt | **`~9,330`** | `~17 min` | `~58–74 min` | **Split 2 shards:** `interchange-2d` (`12` files / `7,625` LOC, `~42–52 min`) + `interchange-3d` (`7` files / `3,227` LOC, `~18–23 min`) |
| **`@sjcad/leather` (2A)** | `23` / **`13,662`** | `0` / `0` *(100% pure-TS runtime!)* | `13` pure / `2` occt | **`~11,750`** | `~21 min` | `~74–94 min` | **Split 2 shards:** `leather-patterns` (`11` files / `6,120` LOC, `~34–42 min`) + `leather-unroll-nest` (`12` files / `7,542` LOC, `~42–52 min`) |
| **`@sjcad/horology` (2A)** | `4` / **`1,799`** (`watch-gear-profiles`, `involute-gear`, `iso-286`, `tolerance-stack`) | `12` / `10,379` (all OCCT gear/jewel/kinematic builders) | `4` pure / `12` occt | **`~1,550`** | **`~3 min`** | **`~10–13 min`** | **1 job:** `horology-pure` |
| **`@sjcad/assembly` (2A)** | `5` / **`5,036`** (`se3`, `assembly-schema`, `mate-schema`, `mate-residuals`, `mate-solver`) | `6` / `3,080` (`assembly-dag`, `bom`, `interference`, `mass-properties`, `*benchmark`) | `5` pure / `3` occt | **`~4,330`** | **`~8 min`** | **`~27–35 min`** | **1 job:** `assembly-pure` |
| **`@sjcad/cam` (2A)** | `10` / **`7,555`** (`cam-ir`, `multiaxis-kinematics`, `tool-library`, `backplot-verifier`, `dialects`, `gcode-core`, `tridexel-collision`, `zmap-simulator`, `knife-cam-adapter`, `milling-25d`) | `3` / `3,569` (`drop-cutter-3axis`, `multiaxis-toolpaths`, `multiaxis-benchmarks`) | `5` pure / `3` occt | **`~6,500`** | **`~12 min`** | **`~41–52 min`** | **1 job:** `cam-pure` |
| **Total Phase 1 + Phase 2A** | **`76` / `60,740`** | `26+` OCCT/bench files | `56` pure test files | **`~52,210`** | `~95 min` serial *(~34 min parallel)* | **`<= 80 min` wall** *(9 parallel jobs)* | **9 parallel `ubuntu-latest` (`1×`) jobs**, `timeout-minutes: 90`, `fail-fast: false` |

- **Critical Configuration Rules for Phase 2A StrykerJS:**
  1. Each Phase 2A package ships a dedicated `vitest.stryker.config.ts` that **strictly includes ONLY the pure-TS test files** (`occt` tests excluded so every mutant evaluation runs in `~10–40 ms` pure Node without loading `19 MB` OCCT WASM per sandbox!).
  2. **Ratchet-Upward-Only Floor Policy (ADR `013` Owner Q4):** Lock initial `thresholds.break` per Phase 2A package to `Math.floor(firstRecordedRealScore)` (never fabricated ahead of measurement; Phase 1 `@sjcad/kernel` keeps `thresholds.break >= 58`).
  3. **Strict Exclusion from PR CI:** StrykerJS **NEVER** enters `npm run verify` or `.github/workflows/ci.yml`. `.github/workflows/mutation.yml` runs strictly on nightly `schedule: cron: '0 6 * * *'`, `workflow_dispatch` (with `shard` + `mutate` inputs), and milestone/release close (`ubuntu-latest` `1×`). Note: if nightly runs on a private repo with `2,000` min/month quota, switch `schedule` from daily (`~350 min × 30 = 10,500 min/mo`) to **weekly Sunday `0 6 * * 0` + `workflow_dispatch` + `v*` release tags** (`~1,400 min/mo` on private; daily stays `$0` on public repos!).

### 3.3 `Q-02` Coverage & `Q-04` ESLint Runtime Budgets

- **`Q-02` (`npm run test:coverage`, `scripts/run-coverage.mjs`):**
  - Wave 10 CI observations (`ubuntu-latest` `coverage` job in `.github/workflows/ci.yml:46–81`): PR #93 **`8m11s`**, PR #95 **`6m53s`**, PR #98 **`8m35s`** against **`timeout-minutes: 10`** (`ci.yml:49`).
  - **Margin Warning:** `8m35s` leaves only **`85 s` (`14%`)** headroom before spurious CI timeouts under runner contention. **Action:** Raise `.github/workflows/ci.yml:49` `coverage` job `timeout-minutes: 10 -> 15` (pure safety buffer; zero test skipping).
  - Adding deterministic floor assertions to `scripts/run-coverage.mjs` (validating combined headless + per-package + `@sjcad/app` Tier-A lines/branches/functions against recorded baselines) adds **`< 5 ms`** (`+0.00%` runtime).
- **`Q-04` (`npm run lint`, `package.json:14`, `eslint.config.mjs`):**
  - Current `package.json:14` runs 3 sequential `eslint --max-warnings=0` invocations across `12` `typeAwareBlock` tsconfigs (`eslint.config.mjs:88–152`).
  - Deleting `eslint.baseline.mjs` and removing it from `eslint.config.mjs:4,159,180` and `package.json:14` incurs `~0 ms` delta.
  - **Runtime Target (`< 15 s` in `metric-registry.ts:1793`):** In `HARDEN-4` (with `83` TS files), lint ran in `11.98–12.01 s`. On `c65e51f` (`> 300` TS files across 7 packages), the 3 sequential groups run `~18–26 s` serially on desktop if unparallelized. **Recommendation:** Measure exact desktop `npm run lint` wall-clock on `c65e51f`; if serial exceeds `15 s`, run the **exact same 3 disjoint ESLint groups in parallel** via a zero-dep Node `Promise.all` script (`scripts/run-lint.mjs`, preserving `100%` of type-aware `no-floating-promises`/`no-misused-promises` rules and `--max-warnings=0`), bringing desktop wall-clock back down to **`~8–12 s < 15 s`** on 32-thread desktop!

---

## 4. Pillar 2 — Desktop Hardware Envelopes for Out-of-Git Corpora (`X-03`, `X-05`, `F-02`, `MG-5`)

Verified Desktop Benchmark Host (`OWNER-INPUTS.md` §8 & `SCORECARD.md:17–28`): **AMD Ryzen 9 3950X** (`16` cores / `32` threads, `4.76 GHz`), **`31.25 GiB` RAM** (`62.49 GiB` swap), **NVIDIA GeForce RTX 3060 `12 GiB` VRAM**, Linux `x64`, Node `v26.13.1`.

### 4.1 `.corpus-cache/` Disk Space, Archive Extraction & Manifest Integrity Envelopes

| Corpus ID | Metric(s) | License & Git Policy | Archive Size (Est.) | Extracted Working Set | Peak Disk (`.corpus-cache/`) | Verified `c65e51f` Tooling Gaps to Fix in Wave 11 |
| :--- | :---: | :--- | ---: | ---: | ---: | :--- |
| **`nist-mbe-pmi`** | `X-03` | US Gov Public Domain (`17 U.S.C. § 105`), out-of-git | `~15–45 MB` *(raw `.stp`)* | `~15–45 MB` | **`<= 100 MB`** | **Manifest mismatch (`corpus-manifest.ts:154–167`):** `expectedModelCount: 15` vs `5` `downloadUrls` — align `expectedModelCount` & URLs to the exact pinned NIST CTC/FTC/STC set + real SHA-256 digests! |
| **`abc-step-1000`** | `X-05` | MIT / Onshape Public Terms (`redistributionAllowed: false`) | `~0.6–1.2 GB` (`abc_0000_step_v00.7z`) | `~0.4–1.5 GB` *(strictly first `1,000` sorted `.step` entries — NOT all `10,000`!)* | **`~1.5–2.7 GB`** | **Missing `.7z` extractor (`fetch-corpora.mjs:555–562`):** Only extracts `.zip`. Add `7z`/`7za`/`bsdtar` selective extraction of the pinned first `1,000` sorted STEP filenames + real SHA-256 pin! |
| **`fusion360-gallery`** | `F-02` | MIT / `CC-BY-NC-4.0` (`redistributionAllowed: false`) | `~1.8–2.5 GB` (`r1.0.1.zip` + `train_test.json`) | `~0.6–1.2 GB` *(extract ONLY `1,725` test-split `.json` + `.step` pairs!)* | **`~2.5–4.0 GB`** | **1. `2 GiB` Buffer crash (`fetch-corpora.mjs:375`):** `readFileSync(zipPath)` crashes if `r1.0.1.zip > 2 GiB` -> bypass JS buffer when `stat.size > 512 MiB` and stream via system `unzip` extracting test-split IDs only. **2. Silent self-comparison bug (`replay-corpora.mjs:471–496`):** Must add real `fusion-gallery-translator.ts`! |
| **`voron-2.4`** | `MG-5` (`P-12/14`) | `GPL-3.0-only` (`redistributionAllowed: false`) | `36.96 MB` (`VORON2.4_Assembly.step.zip`) | `~150–250 MB` | **`~300 MB`** | Pin observed SHA-256 on first desktop fetch; keep `0` files in Git. |
| **Combined Total** | **All 4** | **Strictly gitignored (`.corpus-cache/`)** | `~2.5–3.8 GB` | `~1.2–3.0 GB` | **`~4.4–7.1 GB`** | Preflight check: require **`>= 15 GB` free disk** before `bench:fetch-corpora --corpus=all`. |

### 4.2 Emscripten `wasm32` `4 GB` Linear Heap Fragmentation & Mandatory Subprocess Chunk Recycling

- **Root Physical Constraint:** `occt-wasm` runs on `wasm32` (`4.0 GB` hard address-space ceiling). WebAssembly linear memory grows monotonically (`memory.grow()` cannot shrink back to the OS), and OCCT's internal `Standard_MMgrOpt` / Emscripten `dlmalloc` arenas fragment across `1,000` heterogeneous ABC CAD topologies (`X-05`) and `1,725` multi-feature Fusion 360 boolean reconstructions (`F-02`), even when `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`) holds after every model. Furthermore, a single malformed STEP triggering an Emscripten `abort()` / `RuntimeError: memory access out of bounds` terminates the host Node process instantaneously.
- **Mandatory Subprocess Worker-Chunking Architecture (`packages/kernel/scripts/replay-corpora.mjs` + `replay-corpus-worker.mjs`):**
  1. **Chunk Recycling Cadence:** Process models in fresh Node child processes of **`CHUNK_SIZE = 50` models** (`20` chunks for `X-05` `1,000` models; `35` chunks for `F-02` `1,725` models). When a child exits after 50 models, the OS reclaims 100% of its `wasm32` linear heap and V8 heap instantly.
  2. **Early-Recycle Heap Watermark:** Inside each chunk worker, sample `process.memoryUsage().rss` after every model. Assert hard cap **`rss <= 2.5 GB` (`P-12`)**; if `rss > 1.5 GB` mid-chunk, cleanly return partial results and let the parent spawn a fresh child for the remaining models in that chunk.
  3. **Strict Per-Model & Per-Chunk `P-13 = 0` Invariant:** Release every `shapeId` (`refShapeId` AND `replayedShapeId`) in `finally`, assert `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after every model, and record any non-zero leak as a hard `FAIL`.
  4. **Parent-Enforced Per-Model Hard Timeout (`SIGKILL`):** Because synchronous `kernel.importStep()`/`booleanFuse()` cannot be interrupted from inside JS, the parent tracks per-model heartbeat IPC (`{ event: 'start', index, file }` -> `{ event: 'done', ... }`). If a model exceeds **`30 s`** (`X-05` / `F-02`) or **`60 s`** (`X-03` / `MG-5`), the parent sends `SIGKILL`, logs `{ pass: false, crashOrTimeout: true, error: 'MODEL_TIMEOUT_30S' }` honestly, and resumes at `index + 1` in a brand-new child process!
  5. **Bounded Desktop Parallelism:** Default `--concurrency=4` (configurable up to `6–8` on 32-thread Ryzen 9 3950X):
     - Peak Host RAM at `CONCURRENCY = 6`: `6 × <= 1.2 GB` typical (`<= 1.5 GB` recycle watermark) = **`<= 9.0 GB` peak host RAM** (`< 29%` of `31.25 GiB`, leaving `> 22 GiB` free, zero swap thrashing!).

### 4.3 Desktop Wall-Clock Budgets (`Ryzen 9 3950X`, `Unverified — needs cached run`)

| Corpus / Metric | Models | Per-Model Timeout | Chunk Size | Recommended Concurrency | Projected Serial Wall Time | Projected Parallel Wall Time | Hard Desktop Wall Cap | Peak Per-Worker RSS Cap |
| :--- | :---: | :---: | :---: | :---: | ---: | ---: | ---: | ---: |
| **`X-03` (`nist-mbe-pmi`)** | `5`–`15` | `60 s` | `15` (1 proc) | `1` | `~10–45 s` | `~10–45 s` | **`<= 3 min`** | `<= 1.5 GB` (`P-12 <= 2.5`) |
| **`X-05` (`abc-step-1000`)** | `1,000` | `30 s` | `50` (`20` chunks) | `4–6` | `~2.5–6.7 min` | **`~35–100 s`** | **`<= 10 min`** | `<= 2.5 GB` (recycle `1.5 GB`) |
| **`F-02` (`fusion360-gallery`)** | `1,725` | `30 s` | `50` (`35` chunks) | `4–6` | `~5.8–14.4 min` | **`~1.5–4.0 min`** | **`<= 15 min`** | `<= 2.5 GB` (recycle `1.5 GB`) |
| **`MG-5` (`voron-2.4`)** | `1` asm | `60 s` (`P-14`) | `1` (1 proc) | `1` | `<= 60 s` | `<= 60 s` | **`<= 60 s`** | **`<= 2.5 GB` (`P-12`)** |

*PR CI Policy (Immutable):* When `.corpus-cache/` is absent (all GitHub Actions PR runs), `replay-corpora.mjs` MUST make **`0` network requests**, exit **`0`**, emit **`status: 'skipped'`**, and **NEVER** write a `MetricResult` into `resultsById` (Zero-Fabrication rule).

---

## 5. Pillar 2B — Zero-Fabrication & Anti-Gaming Systems Integrity Controls

Every one of the `8` newly wired Wave 11 metrics (`Q-01`, `Q-02`, `Q-04`, `Q-05`, `E-02`, `X-03`, `X-05`, `F-02`) MUST enforce mechanical anti-gaming checks inside `run-benchmarks.mjs`, `replay-corpora.mjs`, `run-coverage.mjs`, and `cross-os-determinism.ts` so no metric can pass via stale commits, hardcoded constants, synthetic placeholders, skipped corpora, or weakened tolerances:

| Metric | Failure / Gaming Mode Blocked | Mandatory Mechanical Integrity Control |
| :---: | :--- | :--- |
| **`Q-01`** | Ingesting stale `de40da0` Stryker JSON after source edits; running on 1 tiny file; masking `RuntimeError` | Snapshot JSON MUST record `commit`, `mutatedGlobs`, `totalMutants`, `runtimeError`, and `mutationScore`. `run-benchmarks.mjs` rejects any snapshot where: (a) `runtimeError > 0`, (b) `totalMutants < 11_000` (Phase 1 kernel), (c) `git diff --name-only <snapshot.commit>..HEAD -- <mutatedGlobs>` is non-empty (stale code!), or (d) `mutationScore < thresholds.break` (`58%` Phase 1; locked floors Phase 2A). |
| **`Q-02`** | Reading stale `coverage-summary.json`; Istanbul `0/0 = 100%` empty-package illusion; omitting Tier-A `@sjcad/app` | `scripts/run-coverage.mjs` embeds `commit` (`git rev-parse --short HEAD`) + `generatedAtIso` and fails non-zero if: (a) any of the `6` headless packages has `lines.total === 0`, (b) any of the `8` non-type-only `@sjcad/app` Tier-A modules has `lines.total === 0`, or (c) any line/branch/function metric drops below its locked ratchet floor. `run-benchmarks.mjs` runs `test:coverage` fresh OR requires exact `commit === HEAD` match. |
| **`Q-04`** | Keeping `eslint.baseline.mjs` or sneaking `eslint-disable` comments on `no-fallthrough`/`no-floating-promises`/`no-misused-promises`; skipping lint | `run-benchmarks.mjs` executes `npm run lint` live (never cached!), asserts **`!existsSync('eslint.baseline.mjs')`**, asserts `exitCode === 0` (`--max-warnings=0`), records real wall-clock `durationMs`, and fails if any `eslint-disable` targeting `no-fallthrough`, `no-floating-promises`, or `no-misused-promises` is introduced in `packages/*/src/**`. |
| **`Q-05`** | Fabricating pass on headless CI; weakening `PIXEL_THRESHOLD`/`MAX_DIFF_PIXEL_RATIO`; skipping earlier scripts (`01`–`13`); ignoring `NEW` steps | Extend `packages/app/handson/harness.ts:982–996` `latest-results.json` to emit `{ schemaVersion: '1.0.0', commit, generatedAtIso, zeroHookGuardPassed, scriptCount, stepCount, passCount, failCount, newCount, provedFailCount, threshold, maxDiffPixelRatio, runs }`. `run-benchmarks.mjs` rejects ingestion unless: `hostClass === 'desktop'`, `zeroHookGuardPassed === true`, `threshold === 0.15`, `maxDiffPixelRatio === 0.005`, `scriptCount === 14` (`01`–`14`), `stepCount >= 64`, `failCount === 0`, `newCount === 0`, `passCount === stepCount`, and `git diff --name-only <report.commit>..HEAD -- packages/app/src packages/app/handson` is empty. On headless `ci`, remains honestly unmeasured (`BLOCKED`). |
| **`E-02`** | Mixing artifacts from different commits (`linux` at `HEAD` + stale `darwin` from 50 commits ago); mocked/duplicated platform JSON; skipping Node cross-check | Upgrade `compareCrossOsDeterminismReports()` (`packages/kernel/src/bench/cross-os-determinism.ts:56–154`) to **require identical `commit` across all 3 platforms (`linux`, `darwin`, `win32`)** (matching current release/HEAD commit), distinct OS kernel strings (`Linux` / `Darwin` / `Windows_NT`), valid 64-hex SHA-256 digests, `chromiumRunsIdentical === true`, and `matchesNodeKernel === true`. Reject if any platform is missing (`complete === false` -> stays unmeasured). |
| **`X-03`** | Passing on synthetic toy boxes; `PENDING_ONLINE_PIN` unpinned checksums; skipping files missing `VOLUME_MEASURE` | Require real pinned 64-hex SHA-256 checksums (`allowUnpinned: false` for certified Scorecard), `totalCount === descriptor.expectedModelCount`, `rawEntityCount > 100` per NIST file, `validCount === totalCount`, `comparedCount === totalCount` (`0` missing GVP properties), `maxVolumeRelError <= 1e-6` (and area `<= 1e-6` / centroid `<= 1e-4 mm` where present), `leakedHandles === 0`. |
| **`X-05`** | Passing on a 5-file subset instead of `1,000` ABC models; swallowing WASM abort crashes as "skipped" | Require `totalCount === 1000` (reject `< 1000` from setting `X-05` PASS!), pinned SHA-256 archive + valid `.license-ack.json`, every model executes `importStep` + `isValidShape` + `tessellate` (`triangleCount > 0`), parent-caught timeouts/crashes increment `crashes` (blocking `crashes === 0`), `passPct >= 99`, `leakedHandles === 0`, `peakRss <= 2.5 GB`. |
| **`F-02`** | **Self-comparison loophole (`replay-corpora.mjs:471–496`):** comparing `refVolume` to `refVolume` when `designJson.operations` is absent; passing on a small subset | **Close loophole permanently:** (1) Require `totalCount === 1725` matching `train_test.json["test"]` IDs; (2) Require genuine geometric replay via `fusion-gallery-translator.ts` creating a distinct **`replayedShapeId !== refShapeId`** (`replayedCount === passedCount` — fallback to `refVolume` is **strictly forbidden** and throws/fails!); (3) Verify `replayedBodyCount === refBodyCount` AND `volRel <= 1e-5` AND `isValidShape(replayedShapeId)` AND `leakedHandles === 0`; (4) If unsupported real Fusion 360 feature types prevent `>= 99%`, report the **exact honest pass rate** and escalate via ADR — never filter out hard designs! |

---

## 6. Pillar 3 — Mandatory `v1.0.0` GA Metrology, Sub-Unit Dimensional Accuracy & 1:1 Physical Conversion Sign-Off Gate (`Brief H7`)

Per `AGENTS.md` §6 and `.agents/rules/01-sjcad-invariants.md`, **NO Wave 11 track PR and NO `v1.0.0` GA release tag may ship without BOTH `@jay-verifier` (`CERTIFIED PASS`) AND `@hamilton-analyst` (`Brief H7` `METROLOGY & CONVERSION CERTIFIED PASS`)**.

### 6.1 Per-Track Brief `H7` Checkpoints (During Wave 11 Execution)

- **Quality & Lint Track (`Q-01`/`Q-02`/`Q-04`/`Q-05` + `eslint.baseline.mjs` Deletion):**
  - [ ] **`H7-T1`:** `eslint.baseline.mjs` deleted; `document-session.ts` has `0` unnecessary edits; `m3-construct-drafts.ts` (`L766`/`L808`) edit passes `m3-construct-drafts.test.ts` (`100%` line coverage), `30/30` E2E, and `64/64` Layer 2 visual checks with `0.0000%` regression.
  - [ ] **`H7-T2`:** `P-18` App JS **`<= 492,000 B`** (`>= 8,000 B` reserve below immutable `500,000 B`, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`, `scripts/check-bundle-size.mjs` untouched, `0` bench/corpus symbols leaked into `packages/app/dist/`).
  - [ ] **`H7-T3`:** `Q-01` (Phase 1 `>= 58%` + Phase 2A 5-package pure-TS baselines locked in sharded `.github/workflows/mutation.yml`, excluded from PR `npm run verify`), `Q-02` (combined headless & Tier-A floors enforced in `run-coverage.mjs` with `0/0` guard; `ci.yml` `coverage` timeout `15 min`), `Q-04` (`0` errors / `0` warnings live), and `Q-05` (immutable `0.15` / `0.005` tolerances, `14/14` scripts, `64/64` steps, honest `BLOCKED` on `ci`) all satisfy Pillar 2B anti-gaming checks.
- **`E-02` 3-OS Cross-Platform Determinism Track (`24 -> 25/25` Lead Score):**
  - [ ] **`H7-T4`:** `compareCrossOsDeterminismReports()` enforces strict same-`commit` equality across `linux`, `darwin`, and `win32`; real GitHub Actions 3-OS workflow produces **100% byte-identical** `stepAp214Sha256` & `stepAp242Sha256` (matching headless Node `@sjcad/kernel` and `K-08` `SVG`/`DXF`/`STL`/`3MF` determinism) on `ubuntu-latest`, `macos-latest`, and `windows-latest` Chromium.
  - [ ] **`H7-T5`:** Trigger policy keeps PR `.github/workflows/ci.yml` completely untouched (`0` extra PR minutes) with Playwright Chromium cached per OS.
- **Out-of-Git External Corpora Track (`X-03`, `X-05`, `F-02`, `MG-5`):**
  - [ ] **`H7-T6`:** `git ls-files` proves **`0`** external CAD files committed to Git (`.corpus-cache/` gitignored); uncached `npm run verify` makes **`0`** network calls and exits `0` with honest `skipped`.
  - [ ] **`H7-T7`:** `fetch-corpora.mjs` fixes the `> 2 GiB` ZIP `Buffer` crash, adds `.7z` selective 1,000-file extraction for `abc-step-1000`, fixes `nist-mbe-pmi` `expectedModelCount` alignment, and pins real 64-hex SHA-256 checksums (`0` `PENDING_ONLINE_PIN` remaining for replayed corpora).
  - [ ] **`H7-T8`:** `replay-corpora.mjs` runs `50`-model subprocess chunk recycling with `30 s` parent-enforced per-model timeouts, `<= 2.5 GB` RSS cap (`1.5 GB` recycle watermark), `P-13 = 0` per chunk, and **real `fusion-gallery-translator.ts` geometry replay** (`replayedShapeId !== refShapeId`, zero self-comparison loophole).

### 6.2 Mandatory `v1.0.0` GA Release-Close Veto Checklist (`Brief H7` Final Sign-Off)

Every numbered item below is a **hard binary veto gate** before tagging `v1.0.0` GA:

1. **Sub-Unit Dimensional Accuracy Floors Across All 3 North Star Precision Profiles:**
   - **`horology` (`1e-4 mm` / `0.1 µm` B-Rep, `1e-6 mm` solver):** `K-01 <= 1e-5 mm`, `K-07` mixed-scale `m = 0.05 mm` valid, `S-01`/`S-06 <= 1e-6 mm` (`0` branch flips), `A-02 <= 1e-6 mm / 1e-6 rad`, `A-08 <= 1e-9` gear-train ratio & `<= 1e-6 mm` calendar lift (`0/144` overlap), `H-01 <= 1e-5 mm` involute flank, `H-03` `0` mesh overlap & `<= 1e-5 mm³` STEP delta, `H-04 <= 1e-9` stack-up, `H-05` `100%` ISO 286 table match, `HG-1` `20.00`/`22.00 ± 1e-4 mm` lugs.
   - **`machining` (`1e-3 mm` / `1 µm` B-Rep, `1e-5 mm` solver):** `K-02 <= 1e-10` planar / `<= 1e-9` curved, `K-03 <= 1e-7` vol rel, `K-04 <= 1e-4 mm` after 50 booleans, `K-05 <= 1e-11 rad`, `K-06` valid to `10 m`, `K-10 <= 1e-6` CoM/inertia, `U-07 <= 1e-6 mm` bend allowance (default + calibrated `kFactorOverride`), `D-01 <= 1e-4 mm` HLR projection, `A-05 <= 1e-5 mm³` (`0` false clashes), `A-07 <= 1e-6 mm` XCAF placements, `C-02`/`C-07 <= 1e-4/1e-3 mm`.
   - **`leather` (`5e-2 mm` / `0.05 mm` B-Rep, `1e-4 mm` solver):** `L-01 <= 0.01 mm` stitch pitch & exact hole count, `L-02 <= 1e-3 mm` seam offset (`0` self-intersections), `L-04` `0` defect overlaps & `±1°` backbone grain lock, `L-05 <= 0.05 mm` gusset perimeter & `1:1` hole pairing, `U-03 <= 0.05 mm` unroll (`<= 1e-6` area rel), `U-04` `0` inverted tris, `U-06 <= 0.05 mm` `SquishBack`, `X-14 <= 0.05 mm` HPGL, `LG-5 <-> HG-1` lug & spring-bar clearance strictly inside `[0.20, 0.40] mm`.
2. **1:1 Physical Shop File Conversion Fidelity (`OWNER-INPUTS.md` §2–§5 & `MEASUREMENT-KIT.md` Tests 1–6):**
   - **3D Printing & Investment Foundry (`STL` / `3MF`):** `X-10` `0` open/non-manifold edges, positive signed volume, `unit="millimeter"`, chord error `<= 0.010 mm` (DLP resin class), `OR-03` shrink factors (`C83600/C85700/C65500/C95400 × 1.0156`, `316L × 1.0215`, `Ag925 × 1.030`, or `ShopCalibrationProfileV1` override) match `L_cad × S_total` to **`<= 1e-5 mm`**, flask fit `>= 10.0 mm` radial wall, `U-02` `draft >= 2.0°` (`0` unflagged undercuts).
   - **CNC & Manual Mill (`AP242` STEP, DRO, G-Code):** `X-01` `0` syntax errors, `X-02 <= 1e-6` CAx-IF GVP self-consistency, `X-09 <= 1e-6 mm` round-trip idempotence, `X-13` `0` PDQ violations, `OR-04` Bridgeport DRO (`762×305×406 mm` envelope, `<= 1e-5 mm` hole centers, **`0` G-code tokens**), `C-03` `100%` `G2/G3` analytic arcs, `C-04 <= 1°` (`0.26°` desktop), `C-05` `0` gouges, `C-06 <= +2°`, `C-07 <= 1e-4/1e-3 mm` across all 8 dialects (`safety 6/6 OK`), `C-08` `100%` 5-class holder/fixture collision catch (`0` false positives).
   - **Laser, Plotter & Steel-Rule Clicker Die (`SVG` / `DXF` / `HPGL`):** `X-07 <= 1e-4 mm` 1:1 `mm` viewBox + closed paths + LightBurn semantic palette, `X-08 ±1e-4 mm` kerf + `KERF_FEATURE_COLLAPSED` guard, `X-06` `0` DXF R12/AC1015 audit errors + biarc chord parity, `OR-02`/`OR-11` `0.00 mm` kerf closed clicker-die DXF + cutting-rule length report (`20T`/`40T` Schwabe fleet), `OR-10` `1016×610 mm` tiled belt split (`<= 1e-4 mm` registration marks, `24/31` sizes auto-tiled), `X-14` exact `40 plu/mm` HPGL + `C-10` drag/tangential-knife `<= 0.05 mm`, `K-08` byte-identical 31-size batch `.zip`.
3. **`E-02` Cross-OS Shop-File Byte Parity (`25/25` Lead Score):** Real `ubuntu-latest`, `macos-latest`, and `windows-latest` Chromium runs at the release commit produce `100%` byte-identical SHA-256 digests matching Node `@sjcad/kernel` (`AP214`/`AP242` + `K-08` determinism verified).
4. **`X-03` NIST MBE PMI Physical GVP Parity:** `100%` valid B-Rep import on pinned NIST CTC/FTC/STC AP242 files with physical volume relative error **`<= 1e-6`** (plus area `<= 1e-6` and centroid parity where embedded) and **`P-13 = 0`**.
5. **`X-05` ABC-1000 & `F-02` Fusion 360 Gallery Large-Corpus Fidelity:**
   - `X-05`: `1,000` pinned ABC STEP models replayed via `50`-model subprocess chunks (`>= 99%` valid + non-empty tessellation, `0` crashes, `P-13 = 0`, `peakRss <= 2.5 GB`).
   - `F-02`: `1,725` pinned Fusion 360 Gallery test-split designs replayed via real `fusion-gallery-translator.ts` (`replayedShapeId !== refShapeId`), exact body-count parity & volume relative error `<= 1e-5`, `>= 99%` pass (or explicit owner-approved ADR disposition if unsupported Fusion feature types exist), `P-13 = 0`, `peakRss <= 2.5 GB`.
6. **Zero-Regression Quality, Bundle & Visual Lock (`Q-01..Q-05`, `P-18`, Layer 2):**
   - Full uncontended desktop `npm run verify` PASS (`0` TS/ESLint/Vitest/E2E failures, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations, `eslint.baseline.mjs` deleted, `P-18 <= 492,000 B` [`>= 8,000 B` reserve below `500,000 B`], `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js < 5,000 B`, `P-13 = 0`, `P-17 = 0`).
   - Full desktop Layer 2 `npm run test:handson` **`64/64 PASS`** across `01`–`14` (`0` `window.__` hooks, immutable `0.15` / `0.005` pixelmatch tolerances, `0` console/page/WebGL errors).
   - Full desktop `npm run bench -- --check-regression` achieves **`106/112` measured = `105/105` non-gap (`80/80` Parity + `25/25` Lead) + `1` report-only `A-04`** (`0` FAIL, `0` regressions `> +25%`, strictly `6` unmeasured `DECLARED-GAP` rows: `A-09`, `H-07`, `X-04`, `X-12`, `C-11`, `D-02`).
7. **`v1.0.0` GA Release Artifact Hygiene:**
   - Synchronized `1.0.0` version across root `package.json` + all `7` `packages/*/package.json` + `package-lock.json` (`0` unapproved runtime dependencies), updated `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `SCORECARD.md`, `CURRENT-STATE.md`, `MASTER-ROADMAP.md`, and `NEXT-CHAT.md`, verified Layer 3 GitHub Actions CI green (`verify`, `coverage`, `cross-os-determinism`, `mutation`), and signed **Dual `@jay` + `@hamilton` `METROLOGY & CONVERSION CERTIFIED PASS`**.

---

## 7. Actionable Summary for `@adams-planner` (Wave 11 ADR & `WAVE-11-MANIFEST.md`)

1. **Skip Stage 0 Seam Prep:** `c65e51f` holds **`9,048 B`** live `P-18` headroom (`490,952 B / 500,000 B`); Wave 11 adds **`~+0 to +12 B`** (`document-session.ts` needs `0` edits; `m3-construct-drafts.ts` needs only `2` `break;` statements). Lock hard Wave 11 cap at **`<= 492,000 B`** (`>= 8,000 B` reserve) and forbid re-exporting new bench/corpus/translator tooling from `packages/kernel/src/index.ts`.
2. **Shard `.github/workflows/mutation.yml` Into a 9-Job Parallel Matrix:** Phase 1 `@sjcad/kernel` grew `1.68×` (`13,004 -> 21,836` LOC) since `de40da0` and will exceed `timeout-minutes: 90` on 4-vCPU `ubuntu-latest` unless sharded. Pair 2 Phase 1 kernel shards with 7 Phase 2A pure-TS shards (`interchange` ×2, `leather` ×2, `horology`, `assembly`, `cam`), strictly excluded from PR `npm run verify`. Also bump `.github/workflows/ci.yml:49` `coverage` job `timeout-minutes: 10 -> 15` (`8m35s` observed in Wave 10).
3. **Isolate `E-02` 3-OS CI (`30–49` Billed Min/Run) From PR CI:** Ship lightweight `--only-e02` mode + per-OS Playwright Chromium caching triggered on `workflow_dispatch`, `push` to `main` (path-filtered), `v*` tags, and optional `run-e02` PR label, with strict same-`commit` equality enforced in `cross-os-determinism.ts`.
4. **Fix All 3 Corpus Tooling Defects Before Replaying `X-03`, `X-05`, `F-02`:** (a) Close the `replay-corpora.mjs:471–496` `F-02` silent self-comparison loophole with a real `fusion-gallery-translator.ts`; (b) fix `fetch-corpora.mjs:375`'s `> 2 GiB` ZIP `Buffer` crash, add `.7z` selective 1,000-file extraction for ABC, and align `nist-mbe-pmi`'s `expectedModelCount`; (c) wrap `X-05`/`F-02` in `50`-model subprocess chunks (`CONCURRENCY = 4–6`, `30 s` parent `SIGKILL` timeout, `1.5 GB` RSS recycle watermark, `P-13 = 0`).
5. **Enforce `Brief H7` Dual Sign-Off (`@jay` + `@hamilton`):** Gate every Wave 11 PR and the final `v1.0.0` GA tag on §6's numbered sub-unit accuracy, 1:1 physical conversion, anti-gaming, and `106/112` Scorecard closure criteria.
