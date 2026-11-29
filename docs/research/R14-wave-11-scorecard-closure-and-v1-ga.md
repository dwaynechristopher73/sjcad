# Research R14: Wave 11 Scorecard Closure (`98 -> 106/112` = `100%` Non-Gap) & `v1.0.0` GA Release Architecture

- **Author:** Benjamin Franklin (`@franklin-researcher`, Principal CAD/CAM Researcher)
- **Date:** 2026-11-29
- **Audited Base Commit:** `c65e51f` (clean post-Wave-10 `main`, Merge PR #99 `chore/wave-10-close`)
- **Branch:** `docs/w11-r14-franklin`
- **Target Consumers:** `@adams-planner` (`ADR 021` & `WAVE-11-MANIFEST.md`), `@hamilton-analyst` (`A7` compute/memory/CI & metrology gate audit), `@washington` / Continental Builders, `@jay-verifier`
- **Immutable Locks Respected:** `docs/architecture/NORTH-STAR.md` (100% immutable), `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11`, strictly `3` `.js` assets, `P-18 = 490,952 B` on `c65e51f`), `PIXEL_THRESHOLD = 0.15` / `MAX_DIFF_PIXEL_RATIO = 0.005` (`packages/app/handson/harness.ts:18-19`), zero corpus CAD assets in Git, zero PR CI network calls, and zero weakened tolerances.

> **Evidence Tag Convention (ADR `011` §5):**
> - **`[A]`** Verified directly against live repository code/artifacts on `c65e51f` or authoritative published vendor/standards specifications.
> - **`[B]`** Technical/upstream external dataset detail not yet re-verified via an online fetch spike — explicitly marked **`[B] Unverified — needs spike`**.
> - **`[C]`** SJ Cad-defined engineering threshold/budget without a published commercial benchmark — explicitly marked **`[C] Unverified — needs spike`** (ratchet-upward-only once measured).

---

## Executive Summary & Critical Codebase Traps Uncovered on `c65e51f`

Live forensic auditing of `c65e51f` uncovered **seven concrete, high-impact findings** that directly shape `ADR 021` and prevent false passes, broken CI runs, or stale-config surprises in Wave 11:

1. **Exact Scorecard Arithmetic (`98 -> 106/112` Total Measured = `105/105` Non-Gap `100%`) `[A]`:** `CURRENT-STATE.md:3,23` and `ADR 020:75` colloquially wrote `"98 -> 105/112"`, omitting that report-only `DECLARED-GAP` metric **`A-04`** is already measured and included in `measuredCount = 98` (`73` Parity + `24` Lead + `1` `A-04`). Closing all `8` remaining non-gap metrics (`7` `MUST-MATCH`: `F-02`, `X-03`, `X-05`, `Q-01`, `Q-02`, `Q-04`, `Q-05` + `1` `BEAT`: `E-02`) yields **`80/80` Parity (`100%`) + `25/25` Lead (`100%`) = `105/105` non-gap (`100%`)**, **`106/112` total measured**, leaving strictly **`6` unmeasured `DECLARED-GAP` rows** (`A-09`, `H-07`, `X-04`, `X-12`, `C-11`, `D-02`).
2. **Silent Self-Comparison False-Pass Bug in `replayFusion360Gallery` (`replay-corpora.mjs:471-506`) `[A]`:** Existing `replayFusionDesignJson` only handles a synthetic `{ operations: [...] }` fixture format. Real Fusion 360 Gallery `r1.0.1` JSON files use `{ sequence, entities }`. On real files, `replayFusion360Gallery` currently falls into the `else` branch (`lines 488-495`) and compares `refVolume` against `refVolume` (`0.00` error — **100% silent false pass**!). Wave 11 MUST remove this fallback and ship a real pure-TS `sequence`/`entities` translator (`packages/kernel/src/bench/fusion-gallery-translator.ts`).
3. **Alphabetical-SHA Overwrite Bug & Missing SVG/DXF Scope in `E-02` (`run-benchmarks.mjs:1065-1078`, `cross-os-determinism.ts:12-66`) `[A]`:** `cross-os-determinism.ts` and `maybeIngestCrossOsDeterminism()` already exist (`10` `linux` artifacts in `docs/benchmarks/cross-os/`), but: (a) sorting `e02-determinism-*.json` alphabetically causes older commit `e3f1e0b` to overwrite newer commit `36110ef`; (b) `compareCrossOsDeterminismReports` does not validate same-commit parity across the 3 OSes; (c) only `STEP AP214/AP242` are hashed (`SVG`/`DXF` from `K-08` and exact byte lengths are omitted); and (d) no `.github/workflows/cross-os-determinism.yml` exists yet.
4. **Stale `eslint.baseline.mjs` Map & Tier-A Coverage Trap (`Q-04` / `Q-02`) `[A]`:**
   - The `2` `no-fallthrough` findings originally baselined on `packages/kernel/src/document/document-session.ts` (`lines 307, 321` at `4004c79`) were **already eliminated** when `getDirectFeatureDependencies()` was extracted to `packages/kernel/src/document/timeline-reorder.ts:65-97`.
   - The `2` `no-fallthrough` findings on `packages/app/src/ui/m3-construct-drafts.ts` shifted from `775, 817` to **`707–764`** (`case 'datumPlane'`) and **`766–806`** (`case 'datumAxis'`). Because `m3-construct-drafts.ts` is a **Tier-A coverage module** (`scripts/run-coverage.mjs:30`, `100%` line coverage in `HARDEN-2`), fixing fallthrough via a dead `throw` would create an uncovered line and hurt `Q-02`; extracting pure helpers `datumPlaneFeatureToDraft` / `datumAxisFeatureToDraft` eliminates both warnings with **zero** dead lines.
   - Deleting `eslint.baseline.mjs` requires simultaneously removing `eslint.baseline.mjs` from root `package.json:14` (`lint` script) and `eslint.config.mjs:4,159,180`.
5. **Coverage Baseline Drift Since `HARDEN-1`/`HARDEN-2` (`Q-02`) `[A]`:** Headless coverage moved from `88.94%` lines / `80.88%` branches (`de40da0`, when 5 domain packages were 2-line stubs) to **`87.63%` lines / `76.07%` branches / `95.21%` funcs** on `36110ef` (full 7-package codebase), and `@sjcad/app` Tier-A moved from `99.09%` lines / `92.29%` branches (`d1a17b2`) to **`93.75%` lines / `86.01%` branches / `88.03%` funcs** (`2026-11-28-wave-10-close.md:50-52`). Hardcoding stale `de40da0`/`d1a17b2` numbers would immediately break `npm run test:coverage`; floors must be locked honestly against the real post-Wave-10 full-codebase baseline and ratcheted strictly upward from there.
6. **Complex-Entity GVP Gap in `parseStepValidationProperties` (`X-03`) & Missing `.7z` Extractor (`X-05`) `[A]`:** `corpus-manifest.ts:511,710-730` tags STEP complex entity instances (`( MEASURE_REPRESENTATION_ITEM() MEASURE_WITH_UNIT(VOLUME_MEASURE(...),#u) ... )`) as `type: 'COMPLEX_ENTITY'` and skips them in `inspectItem`, risking missed GVP extraction on real NIST AP242 files. Meanwhile `fetch-corpora.mjs:555-562` auto-extracts `.zip` only, NOT `abc_0000_step_v00.7z` (`corpus-manifest.ts:191-192`), and `replayAbcStep1000` (`replay-corpora.mjs:592-629`) runs all `1,000` models in one single WASM heap with no subprocess isolation or heap recycling.
7. **`v1.0.0` GA Zero-Bloat Verification & Missing `docs/RELEASE-CHECKLIST.md` `[A]`:** `packages/app/src/`, `packages/app/public/manifest.json`, and `packages/app/pwa-sw-plugin.ts` contain **zero** hardcoded `1.0.0-rc.1` version strings (`pwa-sw-plugin.ts:59-75` uses a content-addressed SHA-256 cache name `sjcad-precache-<hash8>`), so the `v1.0.0` GA bump adds **`+0 B`** to `P-18`. `docs/RELEASE-CHECKLIST.md` does not yet exist and must be authored in Wave 11.

---

## 1. Scorecard Math & Group Q (`Q-01`, `Q-02`, `Q-04`, `Q-05`) Wiring + Hardening

### 1.1 Exact Scorecard Accounting Verification `[A]`

Audited directly against `packages/kernel/src/bench/metric-registry.ts:62-1933`, `packages/kernel/src/bench/report-schema.ts:109-189`, `packages/kernel/tests/bench-registry.test.ts:29-73`, and `docs/benchmarks/SCORECARD.md:5-162`:

| Category | Current (`c65e51f` / `36110ef`) | Wave 11 Closure Delta | Post-Wave-11 Target (`v1.0.0` GA) | Exact Metric IDs |
| :--- | :---: | :---: | :---: | :--- |
| **Parity (`MUST_MATCH`)** | `73 / 80` (`0` fail, `7` unmeasured) | `+7` | **`80 / 80` (`100%`)** | Closing: `F-02`, `X-03`, `X-05`, `Q-01`, `Q-02`, `Q-04`, `Q-05` |
| **Lead (`BEAT`)** | `24 / 25` (`0` fail, `1` unmeasured) | `+1` | **`25 / 25` (`100%`)** | Closing: `E-02` |
| **Non-Gap Total (`MUST_MATCH + BEAT`)** | `97 / 105` (`92.38%`) | `+8` | **`105 / 105` (`100%`)** | All `80` Parity + `25` Lead PASS |
| **Declared Gaps (`DECLARED_GAP`)** | `1` measured (`A-04`) + `6` unmeasured = `7` | `+0` | **`1` measured (`A-04`) + `6` unmeasured = `7`** | Unmeasured gaps: `A-09`, `H-07`, `X-04`, `X-12`, `C-11`, `D-02` |
| **Total Registered / Measured** | **`98 / 112`** (`14` unmeasured) | `+8` | **`106 / 112`** (`6` unmeasured) | `measuredCount = resultById.size` (`report-schema.ts:186`) |

**Registry Gate Split Verification (`metric-registry.ts:64`, `bench-registry.test.ts:40-44`) `[A]`:** `74 verify | 26 bench | 12 report_only = 112`. Because none of the `8` newly wired metrics changes its `tier` or `gate`, `bench-registry.test.ts` counts (`80/25/7`, `74/26/12`) remain invariant (only `Q-01.target` and `Q-02.target` ratchet upward per ADR `011` §3 / ADR `013` Q4).

---

### 1.2 `Q-01` — StrykerJS Ingestion + Phase 2A Pure-TS Domain Package Expansion

#### A. Current State on `c65e51f` `[A]`
- **Registry (`metric-registry.ts:1741-1756`):** `id: 'Q-01'`, `unit: 'pct'`, `comparator: 'gte'`, `target: 0` (pre-ratchet placeholder), `tier: 'MUST_MATCH'`, `gate: 'bench'`, `hostClass: 'any'`.
- **Phase 1 Config (`packages/kernel/stryker.config.json:1-30`):** Mutates 6 pure-TS kernel globs (`src/sketch/solver/**/*.ts`, `src/sketch/profile-extractor.ts`, `src/topology/topology-naming.ts`, `src/datum/datum-geometry.ts`, `src/document/**/*.ts`, `src/precision/**/*.ts`), `testRunner: "vitest"`, `coverageAnalysis: "perTest"`, `checkers: ["typescript"]`, `jsonReporter.fileName: "reports/mutation/mutation.json"`, `thresholds: { high: 80, low: 60, break: 58 }`.
- **Last Snapshot (`docs/benchmarks/mutation/2026-11-24-de40da0-kernel-pure.json:1-41`):** `58.50%` mutation score (`64.11%` covered, `4,563` detected / `3,237` undetected / `11,163` total, `1,199 s` = `20 min` on desktop) — now stale relative to `c65e51f` (Waves 1–10 expanded `src/document/` and `src/sketch/solver/sparse-linear-algebra.ts`).
- **Nightly CI (`.github/workflows/mutation.yml:1-120`):** Runs `npm run test:mutation` (`@sjcad/kernel` only) on `0 6 * * *` cron + `workflow_dispatch` (`timeout-minutes: 90`). Never runs in PR `npm run verify`.

#### B. Phase 2A Pure-TS Domain Package Expansion Matrix (Audited via `git ls-files` & `git grep BRepKernel` on `c65e51f`) `[A]`

Every headless domain package below was audited against `c65e51f` to cleanly separate **pure-TS modules** (fast, deterministic, zero WASM teardown overhead) from **`BRepKernel`/OCCT-WASM-coupled modules** (deferred to Phase 2B per ADR `013` §1 because Emscripten WASM instantiation inside Stryker worker forks multiplies timeout risk):

| Package | Pure-TS `mutate` Globs (Phase 2A) | Excluded (`BRepKernel` / Bench / Barrel) | `vitest.stryker.config.ts` Pure-TS Test Includes | Initial `thresholds.break` Policy |
| :--- | :--- | :--- | :--- | :--- |
| **`@sjcad/kernel`** *(Phase 1 retained)* | Existing `stryker.config.json:17-24` (`solver/**`, `profile-extractor.ts`, `topology-naming.ts`, `datum-geometry.ts`, `document/**`, `precision/**`) + optional Phase 2A additions `src/parameters/**/*.ts`, `src/quality/pdq-checker.ts`, `src/sheet-metal/**/*.ts` | `src/adapter/occt-wasm-kernel.ts`, `src/bench/**`, `src/features/**`, `src/surfacing/**`, `src/machinery/**` | Existing `packages/kernel/vitest.stryker.config.ts` (keeps `boundaries`, `bench-*`, `property/**` excluded) | Ratchet `>= 58` (re-measure on `c65e51f`+, lock `Math.floor(score)` if `>= 58`; never lower below `58`) `[C]` |
| **`@sjcad/interchange`** | `src/2d/{clicker-die,clipper2-polygon-kernel,dxf-exporter,dxf-importer,export-2d-ir,hpgl-exporter,kerf-library,knife-kinematics,polygon-kernel,sheet-metal-export,svg-exporter,tiled-export}.ts`, `src/3d/{cax-if-postprocessor,mesh-watertight,setup-sheet,shrink-presets,stl-exporter,threemf-exporter,zip-writer}.ts` (`19` pure-TS modules) | `src/2d/hlr-projection.ts`, `src/3d/{setup-package,step-roundtrip,xcaf-assembly}.ts`, `src/batch/configuration-batch-export.ts`, `**/index.ts` | `tests/2d/{clicker-die-and-tiling,dxf-exporter,dxf-importer,edge-cases,hpgl-exporter,kerf-library,knife-kinematics,lg-interchange-validation,polygon-kernel-spike,svg-exporter}.test.ts`, `tests/3d/{cax-if-postprocessor,setup-sheet}.test.ts`, `tests/smoke.test.ts` (`13` pure-TS files) | `[C] Unverified — needs spike`: first real run sets `thresholds.break = Math.floor(measuredScore)`, ratchet-upward-only |
| **`@sjcad/leather`** | `src/hide-library.ts`, `src/stitch-line.ts`, `src/nesting/{geometry-2d,nester,nesting-schema,nfp}.ts`, `src/patterns/{belt-template,gusset-builder,laminated-layers,pattern-schema,seam-allowance,skiving-and-hardware,wallet-template,watch-strap-template}.ts`, `src/unroll/{analytic-unroll,developability,hide-flatten-preset,ruled-unroll,sparse-ldl,squish-back,squish-solver,unroll-math,unroll-schema}.ts` (`23` pure-TS modules — `100%` of tracked `c65e51f` logic!) | `**/index.ts` *(zero `BRepKernel` files tracked on `c65e51f`)* | `tests/**/*.test.ts` excluding `tests/golden/lg1-belt-batch-export.test.ts` (uses OCCT) and `tests/nesting/l03-nesting-bench.test.ts` (long seeded bench) (`12` pure-TS files) | `[C] Unverified — needs spike`: first real run sets `Math.floor(measuredScore)`, ratchet-upward-only |
| **`@sjcad/horology`** | `src/involute-gear.ts`, `src/iso-286.ts`, `src/tolerance-stack.ts`, `src/gears/watch-gear-profiles.ts` (`4` pure-TS math/normative-table modules) | `src/gears/{involute-gear-builder,watch-gear-builder}.ts`, `src/horology-parts/**`, `src/jewels/**`, `src/kinematics/**`, `src/quality/vda4955-report.ts`, `src/index.ts` (`11` `BRepKernel` modules) | `tests/{involute-gear,iso-286,tolerance-stack,smoke}.test.ts` (`4` pure-TS files) | `[C] Unverified — needs spike`: first real run sets `Math.floor(measuredScore)`, ratchet-upward-only |
| **`@sjcad/assembly`** | `src/se3.ts`, `src/assembly-schema.ts`, `src/mate-schema.ts`, `src/mate-residuals.ts`, `src/mate-solver.ts` (`5` pure-TS math/solver modules) | `src/{assembly-benchmark,assembly-dag,bom,interference-benchmark,interference,mass-properties,index}.ts` (`6` `BRepKernel`/bench modules) | `tests/{se3,mate-residuals,m5-2-mates-and-solver,wave-7-seam-prep-warmstart,smoke}.test.ts` (`5` pure-TS files) | `[C] Unverified — needs spike`: first real run sets `Math.floor(measuredScore)`, ratchet-upward-only |
| **`@sjcad/cam`** | `src/ir/cam-ir.ts`, `src/kinematics/multiaxis-kinematics.ts`, `src/library/tool-library.ts`, `src/posts/{backplot-verifier,dialects,gcode-core}.ts`, `src/sim/{tridexel-collision,zmap-simulator}.ts`, `src/toolpaths/{knife-cam-adapter,milling-25d}.ts` (`10` pure-TS modules) | `src/benchmarks/multiaxis-benchmarks.ts`, `src/multiaxis/multiaxis-toolpaths.ts`, `src/toolpaths/drop-cutter-3axis.ts`, `**/index.ts` | `tests/{m7-1-ir-and-25d,m7-2-kinematics,m7-3-posts-all-dialects,m7-3-posts-or08,wave-8-seam-prep,smoke}.test.ts` (`6` pure-TS files) | `[C] Unverified — needs spike`: first real run sets `Math.floor(measuredScore)`, ratchet-upward-only |

#### C. Concrete Summary Schema, Nightly CI Matrix & `run-benchmarks.mjs` Ingestion Contract
- **Per-Package Script & Summary Aggregator (`scripts/run-mutation-summary.mjs`):**
  - Each of the 6 packages exposes `"test:mutation": "stryker run"` using its local `stryker.config.json` + `vitest.stryker.config.ts` (writing `packages/<pkg>/reports/mutation/mutation.json`, gitignored).
  - `scripts/run-mutation-summary.mjs` reads either live `packages/*/reports/mutation/mutation.json` files or a pre-aggregated snapshot, computes exact Stryker mutation score `((killed + timeout) / (killed + timeout + survived + noCoverage)) * 100`, and writes a compact commit-stamped JSON summary to `docs/benchmarks/mutation/<YYYY-MM-DD>-<shortSha>-summary.json` (plus updates `docs/benchmarks/mutation/latest-summary.json` or discovers the newest valid file).
- **Exact TypeScript Interface (`MutationSummaryReportV1`):**
  ```ts
  export interface PackageMutationMetrics {
    readonly packageName: string;
    readonly phase: 'phase-1' | 'phase-2a';
    readonly killed: number;
    readonly timeout: number;
    readonly survived: number;
    readonly noCoverage: number;
    readonly compileError: number;
    readonly runtimeError: number;
    readonly ignored: number;
    readonly detected: number;      // killed + timeout
    readonly undetected: number;    // survived + noCoverage
    readonly mutationScore: number; // 0..100, 2dp
    readonly coveredMutationScore: number;
    readonly thresholdBreak: number;
    readonly passedThreshold: boolean;
    readonly durationSeconds: number;
  }

  export interface MutationSummaryReportV1 {
    readonly schemaVersion: '1.0.0';
    readonly date: string;          // YYYY-MM-DD
    readonly commit: string;        // short git SHA
    readonly commitFullSha: string; // 40-hex git rev-parse HEAD
    readonly hostClass: 'desktop' | 'ci';
    readonly strykerVersion: string;
    readonly packages: Readonly<Record<string, PackageMutationMetrics>>;
    readonly kernelScore: number;   // @sjcad/kernel Phase 1 headline score
    readonly combinedScore: number; // mutant-weighted score across all included packages
    readonly allThresholdsPassed: boolean;
  }
  ```
- **Nightly / Milestone-Close `.github/workflows/mutation.yml` Expansion `[A]`:**
  - Keep `on: [schedule ('0 6 * * *'), workflow_dispatch]` — **NEVER** add to `.github/workflows/ci.yml` or PR `npm run verify`.
  - Refactor single job into a 6-way `strategy.matrix.package: [kernel, interchange, leather, horology, assembly, cam]` (`fail-fast: false`, `timeout-minutes: 60` per shard) uploading `mutation-report-<pkg>` artifacts, followed by a fast `summarize` job (`timeout-minutes: 5`) downloading all 6 reports, running `node scripts/run-mutation-summary.mjs`, failing if any package drops below its `thresholds.break`, and publishing a unified 6-package Markdown table to `$GITHUB_STEP_SUMMARY`.
- **`run-benchmarks.mjs` `Q-01` Ingestion (`maybeIngestMutationMetric`) `[A]`:**
  - Never invokes Stryker synchronously during `npm run bench` (20+ min runtime would ruin local/CI bench ergonomics).
  - Resolution order:
    1. Fresh local `packages/kernel/reports/mutation/mutation.json` (plus any fresh Phase 2A `packages/*/reports/mutation/mutation.json`) if present and newer than `HEAD` commit timestamp (`git show -s --format=%ct HEAD`), OR
    2. Latest committed `docs/benchmarks/mutation/*-summary.json` (falling back to `*-kernel-pure.json` ONLY if it passes commit-freshness validation).
  - **Commit-Freshness / Zero-Stale-Fabrication Gate:** Validate `git merge-base --is-ancestor <snapshotCommit> HEAD` AND check `git diff --name-only <snapshotCommit>..HEAD -- packages/*/src/` contains **zero** mutated-scope source changes (or require `--allow-stale-mutation` explicitly for non-release local dev runs, defaulting to strict fresh match in release/scorecard runs). If no valid fresh mutation report exists, keep `Q-01` honestly unmeasured (`not yet measured`) — never fabricate!
  - Emit `MetricResult` for `Q-01`: `value = Number(summary.kernelScore.toFixed(2))` (or `combinedScore` once all 6 packages are recorded — recommend `value = combinedScore` with both `kernel` and all 5 Phase 2A domain scores printed in `notes`!), `unit: 'pct'`, `pass: summary.allThresholdsPassed && value >= spec.target` (ratcheted from `0` -> `58` once verified). Note `regression.ts:195` automatically guards `Q-01` (`gate: 'bench'`, `comparator: 'gte'`) against `> 25%` regression.

---

### 1.3 `Q-02` — V8 Coverage Floor Gates & `run-benchmarks.mjs` Ingestion

#### A. Audited Live Coverage Baseline (`c65e51f` vs `de40da0`/`d1a17b2`) `[A]`
From `docs/handoffs/sessions/2026-11-28-wave-10-close.md:50-52` (verified on `36110ef`, exact code on `c65e51f`) vs `docs/benchmarks/coverage/README.md:10-12`:

| Scope | `HARDEN-1`/`HARDEN-2` (`de40da0`/`d1a17b2`) | Live Wave 10 Close (`36110ef` = `c65e51f`) | Recommended Wave 11 Ratchet Floor (`--enforce-floors`) |
| :--- | :---: | :---: | :---: |
| **Combined Headless (6 pkgs)** | `88.94%` lines / `80.88%` branches / `98.25%` funcs *(5 pkgs were 2-line stubs)* | **`87.63%` lines / `76.07%` branches / `95.21%` funcs** | **`>= 87.0%` lines, `>= 76.0%` branches, `>= 95.0%` funcs** `[C]` |
| `@sjcad/kernel` | `88.92%` lines | **`84.18%` lines** | **`>= 84.0%` lines** `[C]` |
| `@sjcad/interchange` | `100.00%` *(stub)* | **`90.77%` lines** | **`>= 90.0%` lines** `[C]` |
| `@sjcad/leather` | `100.00%` *(stub)* | **`89.54%` lines** | **`>= 89.0%` lines** `[C]` |
| `@sjcad/horology` | `100.00%` *(stub)* | **`89.39%` lines** | **`>= 89.0%` lines** `[C]` |
| `@sjcad/assembly` | `100.00%` *(stub)* | **`91.22%` lines** | **`>= 91.0%` lines** `[C]` |
| `@sjcad/cam` | `100.00%` *(stub)* | **`91.92%` lines** | **`>= 91.0%` lines** `[C]` |
| **`@sjcad/app` Tier-A (9 modules)** | `99.09%` lines / `92.29%` branches / `99.62%` funcs | **`93.75%` lines / `86.01%` branches / `88.03%` funcs** | **`>= 93.0%` lines, `>= 86.0%` branches, `>= 88.0%` funcs** `[C]` |

#### B. Hardening `scripts/run-coverage.mjs` & `run-benchmarks.mjs` Ingestion
1. **Extend `scripts/run-coverage.mjs` (`lines 269-344`):**
   - Define an explicit `COVERAGE_FLOORS` constant (ratchet-upward-only, matching the table above) and evaluate every floor on every `npm run test:coverage` execution (emitting a `floors` block inside `coverage/coverage-summary.json`: `{ passed: boolean, violations: readonly CoverageFloorViolation[], commit: string, generatedAtIso: string }`).
   - Exit non-zero (`process.exit(1)`) when any floor is violated (so `.github/workflows/ci.yml` `coverage` job becomes a real hard CI ratchet gate rather than report-only!).
   - Append a `## Q-02 Floor Enforcement` pass/fail section to `coverage/coverage-summary.md` (which `.github/workflows/ci.yml:69-71` already posts to `$GITHUB_STEP_SUMMARY`).
2. **Wire `Q-02` into `packages/kernel/scripts/run-benchmarks.mjs` (`maybeIngestCoverageMetric`):**
   - Accept `--skip-coverage` CLI flag (default `false`) and check `coverage/coverage-summary.json`:
     - If `coverage/coverage-summary.json` exists AND its `commit` matches current `HEAD` (short SHA) AND `report.total` & `report.app.tierATotal` & `report.floors` are valid, ingest directly without re-running V8 coverage (fast path when `npm run test:coverage` was just executed in close-out).
     - Otherwise (if absent or stale commit and `--skip-coverage` is not passed), spawn `process.execPath` on `scripts/run-coverage.mjs` to generate a fresh `coverage/coverage-summary.json` for `HEAD` (ensuring `Q-02` is **always fresh and never stale**!).
   - Emit `MetricResult` for `Q-02`:
     - `value: report.total.lines.pct` (e.g. `87.63`), `unit: 'pct'`,
     - `pass: Boolean(report.floors?.passed) && report.total.lines.pct >= spec.target`,
     - `notes: "headless lines=${total.lines.pct}% (>=87%), branches=${total.branches.pct}% (>=76%), funcs=${total.functions.pct}% (>=95%); app Tier-A lines=${tierA.lines.pct}% (>=93%), branches=${tierA.branches.pct}% (>=86%)"`.
   - Ratchet `Q-02.target` in `metric-registry.ts:1762` from `0` -> **`87`** (combined headless line coverage floor).
   - **Verify-Failure Rule:** Because `Q-02` has `gate: 'verify'`, if `pass === false`, `run-benchmarks.mjs` sets `overallExitCode = overallExitCode || 1` per ADR `011` §2.

---

### 1.4 `Q-04` — ESLint `--max-warnings=0`, Complete `eslint.baseline.mjs` Deletion & Ingestion

#### A. Forensic Line-by-Line Audit of All 6 Baselined Findings Across All 4 Files (`c65e51f`) `[A]`

Audited against `eslint.baseline.mjs:15-52` and live source files on `c65e51f`:

| # | File | Baselined Rule (`4004c79`) | Exact Location & Ground-Truth Status on `c65e51f` | Exact Zero-Behavior-Change Fix |
| :-: | :--- | :--- | :--- | :--- |
| 1–2 | `packages/kernel/src/document/document-session.ts` | `no-fallthrough` (2 findings at `307, 321`) | **ALREADY RESOLVED ON `c65e51f`!** `getDirectFeatureDependencies()` was extracted to `packages/kernel/src/document/timeline-reorder.ts:65-97` (`getDatumPlaneDependencies` / `getDatumAxisDependencies`), which already passes ESLint with `0` warnings. Audited all 11 remaining `switch` statements in `document-session.ts` (`lines 524, 544, 765, 1332, 1683, 1990, 2225, 2276, 2460, 4401, 4935`) — none contains a nested fallthrough. | **No code edit needed** (verify live via `npm run lint` after removing baseline override). |
| 3–4 | `packages/app/src/ui/m3-construct-drafts.ts` | `no-fallthrough` (2 findings originally at `775, 817`) | **LIVE — shifted to lines `707–764` (`case 'datumPlane'`) & `766–806` (`case 'datumAxis'`)** inside `featureToConstructDraft()`. Each `case` wraps an exhaustive inner `switch (def.kind)` with `return` in every branch, which syntax-only ESLint `no-fallthrough` flags as falling through to `766` and `808`. | Extract two pure file-private helpers `datumPlaneFeatureToDraft(feature, displayUnit)` and `datumAxisFeatureToDraft(feature, displayUnit)` (matching `timeline-reorder.ts:65-97`), then replace lines `707–806` with `case 'datumPlane': return datumPlaneFeatureToDraft(feature, displayUnit);` and `case 'datumAxis': return datumAxisFeatureToDraft(feature, displayUnit);`. **Critical `Q-02` win:** zero unreachable `throw` lines, preserving `100.00%` Tier-A line coverage and `+0 B` net bundle impact! |
| 5 | `packages/kernel/tests/box-kernel.test.ts` | `prefer-const` (1 finding at `192`) | **LIVE at line `192`:** `let compoundId = kernel.makeCompound([boxId, cylId, sphId]);` (never reassigned). | Change `let compoundId` -> `const compoundId`. |
| 6 | `scripts/wave-worktrees.mjs` | `no-control-regex` (1 finding at `65`) | **LIVE at line `65`:** `/[\s~^:?*[\]\x00-\x1f\x7f]/.test(ref)` inside `validateGitRef()`. | Replace line `65` with `/[\s~^:?*[\]]/.test(ref) \|\| hasAsciiControlChar(ref)` where `function hasAsciiControlChar(value) { for (let i = 0; i < value.length; i += 1) { const code = value.charCodeAt(i); if (code <= 0x1f \|\| code === 0x7f) return true; } return false; }`. Zero `eslint-disable`, exact `git-check-ref-format` parity, covered by `packages/kernel/tests/wave-worktrees.test.ts`. |

#### B. File Deletions & Config Updates `[A]`
1. **Delete `eslint.baseline.mjs`** (`git rm eslint.baseline.mjs`).
2. **Update `eslint.config.mjs`:**
   - Remove line `4` (`import { eslintBaselineOverrides } from './eslint.baseline.mjs';`),
   - Remove line `159` (`'eslint.baseline.mjs',`),
   - Remove line `180` (`...eslintBaselineOverrides,`).
3. **Update root `package.json:14`:**
   - Change `"lint"` from:
     `eslint packages/kernel scripts eslint.config.mjs eslint.baseline.mjs --max-warnings=0 && ...`
     to:
     `eslint packages/kernel scripts eslint.config.mjs --max-warnings=0 && eslint packages/interchange packages/leather packages/horology packages/assembly packages/cam --max-warnings=0 && eslint packages/app --max-warnings=0`.

#### C. Honest `Q-04` Measurement & Ingestion in `run-benchmarks.mjs` (`maybeIngestLintMetric`)
- Execute the exact 3 ESLint workspace groups with `--format=json --max-warnings=0` (using `node_modules/.bin/eslint` via `execFileSync` with `performance.now()` timing around the full 3-group sweep — or optionally running the 3 independent groups concurrently via `Promise.all(spawn)` to see if parallel desktop wall time stays `< 15 s` while keeping `package.json` `npm run lint` unchanged and deterministic!).
- Parse each group's JSON array (`[{ filePath, errorCount, warningCount, ... }]`) to compute exact `totalErrors`, `totalWarnings`, `totalFilesLinted`, and `wallTimeMs`.
- **Verify zero baseline file exists:** assert `!existsSync(path.join(REPO_ROOT, 'eslint.baseline.mjs'))` (if it ever reappears, `Q-04` fails!).
- **Honest Runtime Reporting (`metric-registry.ts:1788-1801`):**
  - `metric-registry.ts` defines `Q-04` with `unit: 'count'`, `comparator: 'eq'`, `target: 0`, `targetSummary: '0 new errors/warnings above tracked baseline; < 15 s runtime'`.
  - Update `targetSummary` to `'0 errors, 0 warnings, 0 baseline overrides; < 15 s runtime'`.
  - **Subtle Trap `[B] Unverified — needs spike`:** When `HARDEN-4` measured `11.98 s`, the workspace had 34 test files; on `c65e51f` it has `145` test files + `7` full packages split across `3` sequential ESLint processes. Measure the real sequential vs parallel 3-group wall time on desktop during Track A! If sequential exceeds `15 s` on desktop, running the 3 independent type-aware ESLint groups in parallel (`scripts/run-lint.mjs` launching the 3 disjoint `eslint` invocations concurrently on 32-core desktop / 4-core CI) cuts wall time by `~2–2.5×` with zero change to rules or `--max-warnings=0`! Record exact `wallTimeMs` in `Q-04.notes` (`0 errors, 0 warnings, 0 baseline overrides across N files in X.XX s`) and set `pass: totalErrors === 0 && totalWarnings === 0 && !baselineExists` (and fail if wall time exceeds budget if ADR 021 enforces `< 15 s` as hard or report-only on slow CI runners).

---

### 1.5 `Q-05` — Layer 2 Visual Verification (`01`–`14`) Structured JSON & Ingestion

#### A. Audited Current State (`packages/app/handson/harness.ts`) `[A]`
- Immutable comparator constants verified at `harness.ts:18-19`: **`PIXEL_THRESHOLD = 0.15`**, **`MAX_DIFF_PIXEL_RATIO = 0.005`** (`0.5%`) — **NEVER TOUCHED**.
- All `14` committed scripts (`01-workbench-m1.handson.ts` .. `14-w10-configurations-golden.handson.ts`) and `64` golden PNGs (`docs/handson/goldens/`) are present and `64/64 PASS` on `c65e51f`.
- `harness.ts:902-906` (blocked) and `982-996` (normal/prove-failure) already write `packages/app/handson-artifacts/latest-results.json`, **but** lack schema versioning, commit SHA, zero-hook count, step totals, and consistent blocked-vs-normal shape.

#### B. Structured `HandsOnSummaryV1` Contract (Additive Enhancement to `harness.ts`)
Add `--json-out=<path>` CLI flag to `packages/app/handson/harness.ts` and standardize `latest-results.json` (plus optional committed close-out summary `docs/handson/reports/latest-handson-summary.json`) to emit:

```ts
export interface HandsOnSummaryV1 {
  readonly schemaVersion: '1.0.0';
  readonly generatedAtIso: string;
  readonly commit: string;                // git rev-parse --short HEAD
  readonly hostClass: 'desktop' | 'ci';
  readonly status: 'PASS' | 'FAIL' | 'PROVED_FAIL' | 'BLOCKED';
  readonly reason?: string | undefined;   // e.g. 'no desktop display' when BLOCKED
  readonly mode: 'normal' | 'prove-failure' | 'blocked';
  readonly threshold: number;             // MUST equal 0.15
  readonly maxDiffPixelRatio: number;     // MUST equal 0.005
  readonly slowMoMs: number;
  readonly scriptsDiscovered: number;     // e.g. 14
  readonly scriptsExecuted: number;       // must equal scriptsDiscovered for full Q-05 PASS
  readonly zeroHookGuardPassed: boolean;
  readonly zeroHookViolations: number;    // MUST equal 0
  readonly totalSteps: number;            // e.g. 64
  readonly passCount: number;
  readonly provedFailCount: number;
  readonly newCount: number;
  readonly failCount: number;
  readonly consoleErrorCount: number;
  readonly pageErrorCount: number;
  readonly webglErrorCount: number;
  readonly maxObservedDiffRatio: number;
  readonly proveFailureProof?: {
    readonly commit: string;
    readonly verifiedAtIso: string;
    readonly scriptIds: readonly string[];
    readonly provedFailCount: number;
    readonly totalSteps: number;
  } | undefined;
  readonly runs: readonly ScriptRunResult[];
}
```

- When `npm run test:handson:prove-failure` passes (`provedFailCount === allSteps.length && failCount === 0`), write `packages/app/handson-artifacts/latest-prove-failure.json` recording the `PROVED_FAIL` proof (or record it into `docs/handson/reports/latest-handson-summary.json` during close-out).
- On headless `ci` (neither `WAYLAND_DISPLAY` nor `DISPLAY`), `harness.ts` continues exiting **`0`** with `status: 'BLOCKED'`, `reason: 'ci host: no desktop display'` (ADR `013` §6.7).

#### C. `run-benchmarks.mjs` `Q-05` Ingestion (`maybeIngestHandsOnMetric`)
- On `hostClass === 'ci'` (or when neither `WAYLAND_DISPLAY` nor `DISPLAY` is set): skip `Q-05` honestly, log `[sjcad bench] Q-05 hands-on visual: BLOCKED (ci host: no desktop display)`, and **never fabricate a pass**.
- On `hostClass === 'desktop'`:
  1. Look for fresh commit-matched `packages/app/handson-artifacts/latest-results.json` (or `docs/handson/reports/latest-handson-summary.json`) where `summary.schemaVersion === '1.0.0'`, `summary.commit === currentCommit`, `summary.mode === 'normal'`, `summary.threshold === 0.15`, `summary.maxDiffPixelRatio === 0.005`, and `summary.scriptsExecuted === discoveredScriptCount` (`14/14` — a filtered `--script=14` partial run MUST NOT count as full `Q-05`!).
  2. Optionally support `--run-handson` (default `false` or run with `--fast` if missing on desktop when `--skip-handson` is not passed).
  3. Validate:
     - `summary.zeroHookGuardPassed === true && summary.zeroHookViolations === 0`
     - `summary.scriptsExecuted === summary.scriptsDiscovered && summary.scriptsDiscovered >= 14`
     - `summary.totalSteps > 0 && summary.passCount === summary.totalSteps && summary.newCount === 0 && summary.failCount === 0`
     - `summary.consoleErrorCount === 0 && summary.pageErrorCount === 0 && summary.webglErrorCount === 0`
     - `PROVED_FAIL` proof present (either embedded `proveFailureProof` or verified latest committed Layer 2 report in `docs/handson/reports/`).
  4. Emit `MetricResult` for `Q-05`: `value = Number(((summary.passCount / summary.totalSteps) * 100).toFixed(2))` (`100`), `unit: 'pct'`, `pass: allChecksPass`, `testCount: summary.totalSteps`, `passedTestCount: summary.passCount`, `notes: "14/14 scripts, 64/64 PASS, 0 window.__ hooks, maxDiff=${(maxDiff*100).toFixed(4)}% <= 0.5%, 0 errors, PROVED_FAIL verified"`.

---

## 2. `E-02` — 3-OS Cross-Platform Determinism (`24 -> 25/25` Lead Score)

### 2.1 Audited Existing Implementation & Gaps on `c65e51f` `[A]`
- **Registry (`metric-registry.ts:1677-1691`):** `id: 'E-02'`, `title: 'Identical deterministic outputs (K-08) on Linux, macOS, and Windows Chromium'`, `unit: 'pct'`, `comparator: 'eq'`, `target: 100`, `tier: 'BEAT'`, `gate: 'report_only'`, `hostClass: 'any'`.
- **Existing Comparator (`packages/kernel/src/bench/cross-os-determinism.ts:1-154`):** Already implements `compareCrossOsDeterminismReports()` requiring `['linux', 'darwin', 'win32']`, exported via `packages/kernel/src/index.ts:415-421` (`"sideEffects": false`, verified NOT imported by `packages/app/src/` -> `0 B` in `packages/app/dist/`!).
- **Existing Linux Emitter (`packages/app/perf/run-browser-perf.ts:1147-1255`):** Already writes `docs/benchmarks/cross-os/e02-determinism-linux-<commit>.json` (`10` files exist on `c65e51f`, latest `36110ef`: `stepAp214Sha256 = 265356385ffb...`, `stepAp242Sha256 = cd89678028b5...`).
- **Four Concrete Gaps to Close in Wave 11:**
  1. **Alphabetical-SHA Overwrite Bug (`run-benchmarks.mjs:1065-1078`):** Loading `e02-determinism-*.json` sorted lexicographically lets `e02-determinism-linux-e3f1e0b.json` (older commit) overwrite `e02-determinism-linux-36110ef.json` (newer commit), and does not enforce that `linux`, `darwin`, and `win32` artifacts were produced from the **same commit**!
  2. **`K-08` SVG & DXF Coverage Gap:** `K-08` spans canonical **STEP (`AP214`/`AP242`) AND `SVG` + `DXF`** (`bench-group-k.test.ts:964`, `svg-exporter.test.ts:277`, `dxf-exporter.test.ts:175`), yet `CrossOsDeterminismArtifact` currently hashes STEP only and omits byte lengths.
  3. **No Dedicated Fast 3-OS Emitter:** `run-browser-perf.ts` runs `P-01`/`P-02`/`P-11`/`P-17` before `E-02` and has no `--only-e02` mode for fast macOS/Windows CI runners.
  4. **No GitHub Actions 3-OS Workflow:** `.github/workflows/` lacks a matrix workflow executing on `ubuntu-latest`, `macos-latest`, and `windows-latest`.

### 2.2 Extended Artifact Schema & Hardened Comparator (`packages/kernel/src/bench/cross-os-determinism.ts`)

Extend `CrossOsDeterminismArtifact` **backward-compatibly** (existing `1.0.0` unit tests in `bench-browser-ingest.test.ts` remain 100% green):

```ts
export interface CrossOsDeterminismArtifact {
  readonly schemaVersion: '1.0.0' | '1.1.0';
  readonly platform: DeterminismPlatform; // 'linux' | 'darwin' | 'win32'
  readonly os: string;
  readonly browser: string;
  readonly nodeVersion: string;
  readonly commit: string;
  readonly generatedAtIso?: string | undefined;
  readonly fixtureId: string;
  readonly stepAp214Sha256: string;
  readonly stepAp242Sha256: string;
  readonly stepAp214Bytes?: number | undefined;
  readonly stepAp242Bytes?: number | undefined;
  readonly svgSha256?: string | undefined;
  readonly svgBytes?: number | undefined;
  readonly dxfSha256?: string | undefined;
  readonly dxfBytes?: number | undefined;
  readonly chromiumRunsIdentical: boolean;
  readonly matchesNodeKernel: boolean;
}

export interface CrossOsDeterminismSummaryV1 {
  readonly schemaVersion: '1.0.0';
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly fixtureId: string;
  readonly artifacts: readonly CrossOsDeterminismArtifact[];
  readonly comparison: CrossOsDeterminismComparison;
}
```

- **Comparator Hardening Rules (`compareCrossOsDeterminismReports`):**
  1. Accept an optional `{ requireSameCommit?: boolean; requireSvgDxf?: boolean }` options object (defaulting to backward-compatible behavior for legacy unit tests, while `run-benchmarks.mjs` and the CI merge verifier pass `{ requireSameCommit: true, requireSvgDxf: true }`).
  2. When `svgSha256`/`dxfSha256` or `*Bytes` are present on any artifact (or `requireSvgDxf: true`), require all 3 platforms to provide valid 64-hex digests and positive integer byte counts that match identically across `linux`, `darwin`, and `win32`.
  3. **Fix Stale-Commit Selection Bug in `run-benchmarks.mjs:1061-1102`:** Prefer a verified commit-stamped 3-OS summary file `docs/benchmarks/cross-os/e02-summary-<commit>.json` (selecting the newest by `generatedAtIso` or matching `HEAD` commit), and when aggregating individual `e02-determinism-<platform>-<commit>.json` files, group strictly by `commit` (selecting the newest commit that has all 3 platforms, or current `commit` if incomplete) — NEVER mixing commits or relying on alphabetical SHA ordering!
  4. **Bundle-Size Guarantee (`P-18`):** `cross-os-determinism.ts` stays strictly bench/test-side (zero imports from `packages/app/src/**` -> `+0 B` in `packages/app/dist/`).

### 2.3 Fast Standalone 3-OS Emitter (`packages/app/perf/emit-e02-determinism.ts`)

- Launches `vite preview` on `127.0.0.1:4173` via `spawn(process.execPath, [viteBin, 'preview', ...])` (works identically on Linux, macOS, and Windows without shell quoting issues!).
- Launches headless Playwright Chromium (SwiftShader WebGL — **zero hardware GPU required**, fast on `ubuntu-latest`, `macos-latest`, `windows-latest`).
- **Browser Worker Exports (`3` independent runs per format -> `chromiumRunsIdentical`):**
  1. `STEP AP214` & `STEP AP242` via the real `EXPORT` tab (`export-schema-select` + `export-step-btn` on canonical fixture `default-box-20x30x40-machining-v1`).
  2. `SVG` (`1:1 mm` LightBurn) & `DXF` (`AC1015`) via the real `EXPORT -> Tier-1 Export` tab (`2D` deterministic fixture on the active document) — read downloads strictly as raw **`Buffer`** (`readFileSync(downloadPath)` without UTF-8 newline rewriting!) and compute `sha256(buf)` + `buf.byteLength`.
- **Headless Node Reference (`matchesNodeKernel`):** Computes the exact same `STEP AP214`, `STEP AP242`, `SVG`, and `DXF` buffers directly via `@sjcad/kernel` + `@sjcad/interchange` in Node (with strict `P-13 = 0` check) and verifies 100% byte-for-byte hash and byte-length equality between Chromium Worker and Node on every OS!
- Writes the single-OS artifact JSON to `--out=<path>` (e.g. `e02-determinism-<platform>-<shortSha>.json`), exiting non-zero if `chromiumRunsIdentical === false` or `matchesNodeKernel === false`.

### 2.4 GitHub Actions Workflow (`.github/workflows/cross-os-determinism.yml`)

- **Triggers:** `workflow_dispatch`, `push` to `main` (path-filtered or release commits), and weekly `schedule` — kept separate from fast PR `ci.yml` so macOS/Windows runner minutes don't slow every PR!
- **Job 1 — `emit` (3-OS Matrix):**
  - `strategy.fail-fast: false`, `matrix.os: [ubuntu-latest, macos-latest, windows-latest]`, `timeout-minutes: 20`.
  - Steps: `actions/checkout@v4` (with `git config --global core.autocrlf false` on Windows so checked-out text fixtures never gain CRLF!), `actions/setup-node@v4` (`node-version: 22`, `cache: npm`), `npm ci`, `npm run build`, `npx playwright install chromium` (`--with-deps` on Linux only via `if: runner.os == 'Linux'`), `node packages/app/perf/emit-e02-determinism.ts --out=e02-artifact/e02-determinism-${{ runner.os }}.json`, and `actions/upload-artifact@v4` (`name: e02-${{ runner.os }}`).
- **Job 2 — `verify-3os-parity` (`needs: emit`, `runs-on: ubuntu-latest`, `timeout-minutes: 5`):**
  - Downloads all 3 artifacts (`linux`, `darwin`, `win32`), invokes `node packages/kernel/scripts/verify-e02-summary.mjs --in-dir=e02-artifacts --out=e02-cross-os-summary.json` calling `compareCrossOsDeterminismReports(artifacts, { requireSameCommit: true, requireSvgDxf: true })`.
  - Fails the workflow immediately (`exit 1`) if any OS is missing, any commit differs, any internal check fails, or any SHA-256 / byte length mismatches across `STEP AP214`, `STEP AP242`, `SVG`, or `DXF`!
  - Uploads the verified commit-stamped `e02-summary-<shortSha>.json` artifact (and posts the 3-OS SHA-256 comparison table to `$GITHUB_STEP_SUMMARY`) for clean commit into `docs/benchmarks/cross-os/e02-summary-<shortSha>.json` during Wave 11 Close, closing **`E-02` = `100% PASS`** and lifting Lead Score **`24 -> 25/25`**!

---

## 3. Out-of-Git Corpora Replay (`X-03`, `X-05`, `F-02`)

### 3.1 Line-by-Line Audit of Existing Corpus Infrastructure (`c65e51f`) `[A]`

| File | Current Implementation on `c65e51f` | Concrete Gaps / Bugs Found |
| :--- | :--- | :--- |
| `packages/kernel/src/bench/corpus-manifest.ts` (`791` lines) | Defines 4 corpora (`fusion360-gallery`, `nist-mbe-pmi`, `abc-step-1000`, `voron-2.4`), SHA-256 + `.license-ack.json` validator (`lines 251-341`), and pure-TS `parseStepValidationProperties()` (`lines 628-791`). | 1. All checksums are `PENDING_ONLINE_PIN`. 2. `nist-mbe-pmi` sets `expectedModelCount: 15` (`line 154`) but lists only `5` URLs (`lines 156-167`). 3. `parseStepValidationProperties()` misses STEP `COMPLEX_ENTITY` GVP items (`lines 511, 710-730`) and overwrites rather than aggregating multi-body GVP volumes. |
| `packages/kernel/scripts/fetch-corpora.mjs` (`592` lines) | Enforces `--accept-licenses` gate, streaming SHA-256 verification, atomic `.tmp` rename, `.license-ack.json` write, and zero-dep `extractZipArchive()` (`lines 374-467`). | 1. Auto-extracts `.zip` only (`line 556`) — **does NOT extract `abc_0000_step_v00.7z`**! 2. No `--print-pins` mode to output verified SHA-256 JSON snippet for pinning `corpus-manifest.ts` after an online desktop fetch. |
| `packages/kernel/scripts/replay-corpora.mjs` (`916` lines) | Implements `replayNistMbePmi`, `replayFusion360Gallery`, `replayAbcStep1000`, `replayVoron24Assembly`, and `replayAllCachedCorpora` (honest uncached `skipped`, exit `0`). | 1. **CRITICAL BUG (`lines 471-506`):** `replayFusion360Gallery` silently compares `refVolume` to `refVolume` on real Fusion 360 Gallery `{ sequence, entities }` JSON files! 2. `replayFusionDesignJson` (`lines 342-435`) is a synthetic `{ operations }` stub, NOT a real Fusion 360 Gallery `r1.0.1` translator. 3. `replayNistMbePmi` (`lines 186-227`) ignores parsed `surfaceAreaMm2` and `centroidMm`. 4. `replayAbcStep1000` (`lines 592-629`) runs all `1,000` models in one WASM instance with no crash isolation or heap recycling. 5. No commit/manifest-pinned cached replay summary JSON emission for fast `run-benchmarks.mjs` ingestion. |

**Non-Negotiable Hygiene Invariants (ADR `011` §6):**
- **`0` corpus CAD files committed to Git** (`.corpus-cache/` stays `.gitignore`d).
- **`0` network calls** in PR CI, `npm run verify`, and `npm run bench`.
- Uncached corpora ALWAYS return `status: 'skipped'`, `result: null`, exit `0` — zero fabrication!

---

### 3.2 `X-03` — NIST MBE PMI CTC/FTC/STC Hardening

- **Registry Target (`metric-registry.ts:997-1009`):** `100% valid import; vol rel <= 1e-6`, `unit: 'ratio'`, `comparator: 'lte'`, `target: 1e-6`, `tier: 'MUST_MATCH'`, `gate: 'verify'`.
- **Step 1 — Pin Real NIST AP242 Test Cases (`corpus-manifest.ts:142-175`):**
  - Confirm the exact live file list in `usnistgov/SFA` (`master/test_files/` or tagged release) during the desktop fetch spike (`[B] Unverified — needs spike` for exact filenames beyond `ctc_01..03`, `ftc_06`, `stc_06`), align `expectedModelCount` with the exact pinned AP242 CTC/FTC/STC files containing embedded CAx-IF GVP entities, and commit their observed SHA-256 digests (`0` `.stp` files in Git!).
- **Step 2 — Harden `parseStepValidationProperties()` (`corpus-manifest.ts:628-791`):**
  - Extend `inspectItem()` to parse **`COMPLEX_ENTITY`** instances containing `MEASURE_REPRESENTATION_ITEM` / `MEASURE_WITH_UNIT` / `VOLUME_MEASURE(...)` / `AREA_MEASURE(...)` alongside `REPRESENTATION_ITEM('...')` (real CAx-IF AP242 exporters such as Creo, NX, and CATIA frequently emit complex entity instances for GVP!).
  - Distinguish **part-level vs per-solid GVP**: collect all `VOLUME_MEASURE` / `AREA_MEASURE` values inside validation representations, returning both `primaryVolumeMm3` and `totalVolumeMm3` (and checking `unit` reference `#unitRef` directly when a `MEASURE_WITH_UNIT` specifies cubic mm / cubic inches / cubic meters explicitly rather than relying solely on global `LENGTH_UNIT`).
- **Step 3 — Full GVP Comparison & Leak Proof (`replay-corpora.mjs:159-284`):**
  - For each cached NIST AP242 file:
    1. Import via `kernel.importStep(stepText)`, verify `kernel.isValidShape(shapeId) === true`,
    2. Measure `kernel.getVolume(shapeId)`, `kernel.getSurfaceArea(shapeId)`, and `kernel.getCenterOfMass(shapeId)`,
    3. Gate `X-03` strictly on `valid && volumeRelError <= 1e-6` (matching `metric-registry.ts:1001-1002`), AND record `surfaceAreaRelError` and `centroidErrorMm` in per-file diagnostics (`details[]`) for `@hamilton` metrology audit!
    4. Release `shapeId` in `finally` and assert per-model `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`).

---

### 3.3 `X-05` — ABC-1000 Pinned STEP Replay with `.7z` Extraction & Subprocess Crash/Heap Isolation

- **Registry Target (`metric-registry.ts:1028-1041`):** `>= 99% pass; 0 crashes; 0 leaked handles`, `unit: 'pct'`, `comparator: 'gte'`, `target: 99`, `tier: 'MUST_MATCH'`, `gate: 'bench'`, `hostClass: 'desktop'`.
- **Step 1 — `.7z` Extraction in `fetch-corpora.mjs`:**
  - Add `extract7zArchive(archivePath, targetDir, { maxFiles })` supporting system `7z`, `7za`, or `bsdtar` (probed cleanly via `spawnSync(..., ['--help'])`, throwing an actionable install message if absent).
  - For `abc_0000_step_v00.7z` (`[B] Unverified — needs spike`: verify NYU archive URL availability & exact internal directory layout during fetch spike), list archive entries deterministically sorted, filter `.step`/`.stp`, take strictly the first `1,000` sorted entries (pinning their deterministic manifest list or archive SHA-256), validate every entry path against Zip-Slip (`resolveSafeCachePath`), and extract only those `1,000` models into `.corpus-cache/abc-step-1000/models/`.
- **Step 2 — Subprocess-Batched Crash & Heap Isolation (`replay-corpora-worker.mjs`):**
  - Running `1,000` arbitrary external Onshape STEP files in a single `occt-wasm` Emscripten process risks: (a) heap fragmentation crossing `2–4 GB` (`wasm32` OOM), or (b) a single C++ `abort()` terminating the entire Node runner!
  - Architecture:
    - `replayAbcStep1000` partitions the `1,000` sorted STEP files into batches of **`BATCH_SIZE = 50`** models (`20` sequential child processes, or bounded concurrency `2` on 32-core desktop).
    - Each child (`node packages/kernel/scripts/replay-corpora-worker.mjs --mode=abc`) initializes one fresh `OcctWasmBRepKernel`, iterates its batch:
      - `shapeId = kernel.importStep(stepText)` -> `valid = kernel.isValidShape(shapeId)` -> `mesh = kernel.tessellate(shapeId, { linearDeflection: 0.05 })` -> `kernel.releaseShape(shapeId)` in `finally`!
      - Checks `leaks = Math.max(kernel.getActiveShapeCount(), kernel.getWasmShapeCount())` and `wasmHeapBytes = kernel.getWasmHeapBytes()` after EVERY model (immediately aborting batch if `leaks > 0` or recycling early if `wasmHeapBytes > 1.5 GiB`).
      - Writes line-delimited JSON (`NDJSON`) progress per model so if a WASM trap/timeout (`timeoutMs = 30_000` per model) kills the child process mid-batch, the parent identifies the exact crashing model, increments `crashes += 1`, and resumes at `failedIndex + 1` in a fresh child!
    - Note: if an external caller injects a pre-created `options.kernel` (as in offline unit tests `bench-corpus-manifest.test.ts:575`), execute in-process so existing offline unit tests stay fast (`< 1 s`) and unchanged!

---

### 3.4 `F-02` — Real Fusion 360 Gallery Reconstruction Translator & 1,725-Design Replay

- **Registry Target (`metric-registry.ts:379-391`):** `>= 99% valid; vol rel <= 1e-5`, `unit: 'pct'`, `comparator: 'gte'`, `target: 99`, `tier: 'MUST_MATCH'`, `gate: 'bench'`, `hostClass: 'desktop'`.
- **Module Placement (`+0 B` in `packages/app/dist/`):** Create **`packages/kernel/src/bench/fusion-gallery-translator.ts`** (100% pure TypeScript, zero DOM/Node/occt-wasm imports; **DO NOT** re-export from `packages/kernel/src/index.ts` — imported directly by `replay-corpora.mjs` and `tests/bench-fusion-translator.test.ts`).

#### Concrete Fusion 360 Gallery Reconstruction (`r1.0.1`) Schema -> SJ Cad Translation Spec
*(Exact S3 archive layout & JSON unit scale `[B] Unverified — needs spike` against first cached `r1.0.1.zip` file during fetch spike; core Autodesk Reconstruction JSON schema `[A]` from `AutodeskAILab/Fusion360GalleryDataset`):*

```ts
export interface FusionVec3 { readonly x: number; readonly y: number; readonly z: number; }

export interface FusionTransform {
  readonly origin: FusionVec3;
  readonly x_axis: FusionVec3;
  readonly y_axis: FusionVec3;
  readonly z_axis: FusionVec3;
}

export interface FusionProfileCurve {
  readonly type: 'Line3D' | 'Arc3D' | 'Circle3D' | 'Ellipse3D' | 'NurbsCurve3D' | string;
  readonly start_point?: FusionVec3;
  readonly end_point?: FusionVec3;
  readonly center_point?: FusionVec3;
  readonly radius?: number;
  readonly start_angle?: number;
  readonly end_angle?: number;
  readonly reference_vector?: FusionVec3;
  readonly normal?: FusionVec3;
}

export interface TranslatedFusionExtrudeOp {
  readonly index: number;
  readonly entityId: string;
  readonly profiles: readonly {
    readonly frame: SketchPlaneFrame;
    readonly region: SketchProfileRegion;
  }[];
  readonly operation: 'newBody' | 'join' | 'cut' | 'intersect';
  readonly extentType: 'oneSide' | 'twoSides' | 'symmetric';
  readonly distanceOneMm: number;
  readonly distanceTwoMm: number;
  readonly taperOneRad: number;
  readonly taperTwoRad: number;
  readonly startOffsetMm: number;
}

export interface FusionTranslationResult {
  readonly ok: boolean;
  readonly ops: readonly TranslatedFusionExtrudeOp[];
  readonly unitScaleToMm: number;
  readonly unsupportedReasons: readonly string[];
}
```

1. **Coordinate Frame & Unit Scaling:**
   - Fusion 360 Gallery `Sketch.transform` maps local 2D sketch `(u, v)` into 3D via `origin`, `x_axis`, `y_axis`, `z_axis`. Orthonormalize `(xAxis, yAxis, normal)` into SJ Cad's `SketchPlaneFrame` (preserving right-handed orientation; if `det([x, y, z]) < 0`, flip `normal` and invert signed extrude direction consistently).
   - **Unit Scale Detection:** Fusion 360 API stores sketch & extrude numbers in **centimeters (`cm`, `unitScaleToMm = 10`)** while exported `.step` files carry explicit `SI_UNIT` (`mm` or `m` or `cm`). Verify `unitScaleToMm` directly against the ground-truth STEP file's unit header + `bounding_box` ratio during the fetch spike and pass an explicit deterministic `unitScaleToMm` (never guessing per-model!).
2. **2D Sketch Curves & Profile Loops -> `SketchProfileRegion`:**
   - Each `Sketch.profiles[profileId].loops` has `{ is_outer: boolean, profile_curves: FusionProfileCurve[] }`.
   - Convert each `profile_curves` entry into `SketchProfileSegment` (`profile-extractor.ts:26-52`):
     - **`Line3D`:** Project `start_point`, `end_point` into local 2D `(u, v)` -> `{ kind: 'line', start, end }`.
     - **`Arc3D`:** Compute `center` `(cx, cy)`, `radius`, `start`, `end`, signed sweep angle in `(-2π, 2π)` respecting `normal` vs sketch `z_axis` and `reference_vector`, and exact angular bisector `mid = [cx + r*cos(a0 + sweep/2), cy + r*sin(a0 + sweep/2)]` -> `{ kind: 'arc', ... }`.
     - **`Circle3D`:** Single-segment closed loop `{ kind: 'circle', center, radius, ccw: is_outer }`.
     - **`Ellipse3D` / `NurbsCurve3D`:** Discretize cleanly at chord tolerance `<= 1e-4 mm` (reusing `discretizeSketchSpline2D` / analytic ellipse sampling) OR record explicit `unsupportedReasons` if degenerate.
   - Compute exact analytical signed area (`Green's theorem` including exact circular-arc sector/chord terms!), enforce **CCW** (`signedArea > 0`) on `outerLoop` and **CW** (`signedArea < 0`) on every `holeLoop` (reversing segment order & negating `sweepAngle` when needed!).
3. **Extrude Extents, Start Offset, Taper & Boolean Operations (via `BRepKernel`):**
   - For each `ExtrudeFeature` in `sequence`:
     - Shift `frame.origin` along `frame.normal` by `startOffsetMm` when `start_extent.type === 'OffsetStartDefinition'`.
     - Build planar face `faceId = kernel.createPlanarFaceFromProfile(shiftedFrame, region, 1e-4)`.
     - **Extents:**
       - `OneSideFeatureExtentType`: extrude along `+normal * distanceOneMm` (or `draftPrismShape` if `|taperOneRad| > 1e-9`).
       - `SymmetricFeatureExtentType`: translate face by `-normal * (d / 2)` and extrude `+normal * d` (note: verify whether Fusion Gallery `Symmetric` stores half-length or full-length during fetch spike `[B] Unverified — needs spike`!).
       - `TwoSidesFeatureExtentType`: extrude `+normal * distanceOneMm` and `-normal * distanceTwoMm` and `booleanFuse` (if both non-zero).
       - `ThroughAll` / `ToEntity` (if present in `r1.0.1` test split): compute bounding-box span of current body along `normal` for `ThroughAll`, or report explicit `unsupportedReasons` honestly (NEVER silently skip!).
     - **Boolean Ops:**
       - `NewBodyFeatureOperation`: append as independent solid in active body list (preserving exact multi-body `bodyCount`!).
       - `JoinFeatureOperation`: `booleanFuse` with intersecting/all active bodies.
       - `CutFeatureOperation`: `booleanCut` against each active body whose AABB overlaps the tool (releasing cut-away empty bodies).
       - `IntersectFeatureOperation`: `booleanIntersect` against overlapping active bodies.
   - **Strict Zero-Self-Comparison Rule:** Delete lines `488-496` of `replay-corpora.mjs`! Every test-split design in `train_test.json["test"]` (`1,725` IDs) MUST either translate & rebuild via `translateFusionGalleryDesign()` (or explicit offline test fixture `operations`) and compare rebuilt `bodyCount` & `volume` (`<= 1e-5` rel) against the ground-truth imported Fusion STEP, OR honestly record `pass: false` with its exact `unsupportedReasons` / error message.
   - **Subprocess Batching (`BATCH_SIZE = 100`):** Run all `1,725` designs through `replay-corpora-worker.mjs --mode=fusion` with strict `P-13 = 0` per design and Emscripten heap recycling every 100 designs.

### 3.5 Commit/Manifest-Pinned Cached Corpus Summary Ingestion (`run-benchmarks.mjs`)
- Running `1,725` Fusion designs + `1,000` ABC STEP files takes several minutes on desktop. Add `--write-summary` to `replay-corpora.mjs` writing a compact **zero-CAD-asset** aggregate JSON summary to `docs/benchmarks/corpora/<corpusId>-summary.json`:
  ```ts
  export interface CorpusReplaySummaryV1 {
    readonly schemaVersion: '1.0.0';
    readonly corpusId: CorpusId;
    readonly metricId: 'F-02' | 'X-03' | 'X-05' | 'P-14';
    readonly pinnedRef: string;
    readonly manifestChecksumsPinned: boolean;
    readonly licenseAccepted: boolean;
    readonly commit: string;
    readonly generatedAtIso: string;
    readonly hostClass: 'desktop' | 'ci';
    readonly totalModels: number;
    readonly passedModels: number;
    readonly crashes: number;
    readonly leakedHandles: number;
    readonly result: MetricResult;
  }
  ```
- **Ingestion Policy in `run-benchmarks.mjs` (`maybeIngestCachedCorpora`):**
  1. If `.corpus-cache/<corpusId>/` is populated locally (and `--skip-corpora` is not set), run live replay (or reuse a fresh same-commit summary if `--use-cached-corpora-summary` is passed).
  2. If `.corpus-cache/<corpusId>/` is NOT populated locally, check `docs/benchmarks/corpora/<corpusId>-summary.json`: ingest **ONLY** if `summary.pinnedRef === descriptor.pinnedRef`, `summary.manifestChecksumsPinned === true`, `summary.licenseAccepted === true`, `summary.leakedHandles === 0`, AND `git diff --name-only <summary.commit>..HEAD -- packages/kernel/src/adapter/ packages/kernel/src/sketch/ packages/kernel/src/bench/` is clean (no kernel/translator edits since the recorded run!). Otherwise emit honest `skipped` (`not yet measured`) — **zero fabrication**!

---

## 4. `v1.0.0` GA Release Readiness & Disjoint Wave 11 Track Decomposition

### 4.1 Complete Verified `1.0.0-rc.1 -> 1.0.0` GA Release File Inventory (`c65e51f`) `[A]`

Verified via workspace-wide `grep` on `c65e51f`:

| File | Current `c65e51f` State | Required `v1.0.0` GA Update | `P-18` Runtime Delta |
| :--- | :--- | :--- | :---: |
| `package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (Track A also removes `eslint.baseline.mjs` from line `14` `lint`) | `+0 B` |
| `packages/kernel/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` | `+0 B` |
| `packages/interchange/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (+ `"test:mutation": "stryker run"`) | `+0 B` |
| `packages/leather/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (+ `"test:mutation": "stryker run"`) | `+0 B` |
| `packages/horology/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (+ `"test:mutation": "stryker run"`) | `+0 B` |
| `packages/assembly/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (+ `"test:mutation": "stryker run"`) | `+0 B` |
| `packages/cam/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` (+ `"test:mutation": "stryker run"`) | `+0 B` |
| `packages/app/package.json:3` | `"version": "1.0.0-rc.1"` | Bump to `"1.0.0"` | `+0 B` |
| `package-lock.json` (`9` lines: `3, 9, 5985, 6008, 6018, 6029, 6041, 6052, 6063`) | `"1.0.0-rc.1"` | Regenerate cleanly via `npm install --package-lock-only` (`0` dep changes) | `+0 B` |
| `CHANGELOG.md:9` | Top entry `## [1.0.0-rc.1] - 2026-11-28` (`97/112`, `8` gaps) | Prepend `## [1.0.0] - <YYYY-MM-DD>` summarizing Wave 10 (Configurations/`S-06`/13 Golden Projects) + Wave 11 (`106/112`, `80/80` Parity, `25/25` Lead, `7` Declared Gaps); keep honest copyright/license lock (`line 50`) | `+0 B` |
| `README.md:1,26,100,103` | `v1.0.0-rc.1`, stale `start` comment (`line 26`), `97/112` (`line 100`), `S-06` still in Declared Gaps (`line 103`) | Bump to `v1.0.0`, use `npm run start` directly, update Scorecard to `106/112` (`80/80` Parity, `25/25` Lead), remove `S-06` from Declared Gaps (`7` gaps) | `+0 B` |
| `docs/USER-GUIDE.md:1` | `v1.0.0-rc.1` | Bump to `v1.0.0` + add concise Configurations & Design Tables (`OR-05`) batch-export subsection | `+0 B` |
| `docs/RELEASE-CHECKLIST.md` | **Does NOT exist yet** on `c65e51f` | **CREATE** canonical `v1.0.0` GA sign-off checklist (`npm run verify`, `Q-01..05`, 3-OS `E-02`, `X-03`/`X-05`/`F-02`, `106/112` Scorecard, `P-18 <= 500,000 B`, `64/64` Layer 2, Dual `@jay` + `@hamilton` Sign-Off, `git tag -a v1.0.0`) | `+0 B` |
| `packages/app/public/manifest.json` & `packages/app/pwa-sw-plugin.ts` & `packages/app/src/**` | **0** version strings; content-addressed `sjcad-precache-<sha256_8>` | **No changes required** (automatic SW cache busting, `+0 B` `P-18` delta!) | `+0 B` |

---

### 4.2 Provably Disjoint Wave 11 Track Decomposition (`ADR 021` Recommendation)

Wave 11 decomposes cleanly into **Phase 11A (3 parallel, strictly pairwise-disjoint tracks: `A ∩ B = A ∩ C = B ∩ C = ∅`)** followed by **Phase 11B (Sole Integrator & `v1.0.0` GA Close)**:

| Phase / Track | Branch | Exclusive Owned Files (Disjoint Matrix) | Deliverables & Exit Gates | `P-18` Impact |
| :--- | :--- | :--- | :--- | :---: |
| **Phase 11A — Track A** (`W11-QUALITY-GATES-AND-LINT`) | `feat/wave-11-track-a` | `packages/app/src/ui/m3-construct-drafts.ts`, `packages/kernel/tests/box-kernel.test.ts`, `scripts/wave-worktrees.mjs`, `eslint.config.mjs`, `eslint.baseline.mjs` *(delete)*, `package.json` *(line 14 `lint` only)*, `scripts/run-coverage.mjs`, `scripts/run-mutation-summary.mjs` *(new)*, `packages/{interchange,leather,horology,assembly,cam}/{stryker.config.json,vitest.stryker.config.ts}` *(new)*, `.github/workflows/mutation.yml`, `packages/app/handson/harness.ts` | `0` ESLint baseline overrides (`--max-warnings=0`), `Q-02` coverage floor enforcement, Phase 2A StrykerJS configs + 6-shard nightly CI, structured `HandsOnSummaryV1` JSON (`PIXEL_THRESHOLD = 0.15` / `MAX_DIFF_PIXEL_RATIO = 0.005` untouched). | `<= +100 B` (neutral helper extraction) |
| **Phase 11A — Track B** (`W11-CORPORA-REPLAY-REAL`) | `feat/wave-11-track-b` | `packages/kernel/src/bench/fusion-gallery-translator.ts` *(new, unexported from `src/index.ts`)*, `packages/kernel/src/bench/corpus-manifest.ts`, `packages/kernel/scripts/{fetch-corpora,replay-corpora,replay-corpora-worker}.mjs`, `packages/kernel/tests/{bench-corpus-manifest,bench-fusion-translator}.test.ts` | Complex-entity GVP parser + area/centroid diagnostics (`X-03`), `.7z` extractor + subprocess-batched crash/heap-isolated `X-05` & `F-02` worker, real Fusion 360 Gallery `r1.0.1` translator (`sequence`/`entities`), silent self-comparison bug removed, `--write-summary` commit/manifest-pinned JSON emitter, `0` corpus files in Git, `0` PR CI network calls. | **`+0 B`** |
| **Phase 11A — Track C** (`W11-CROSS-OS-E02-CI`) | `feat/wave-11-track-c` | `packages/kernel/src/bench/cross-os-determinism.ts`, `packages/kernel/tests/bench-browser-ingest.test.ts`, `packages/app/perf/{emit-e02-determinism,run-browser-perf}.ts`, `packages/kernel/scripts/verify-e02-summary.mjs` *(new)*, `.github/workflows/cross-os-determinism.yml` *(new)* | Extended `CrossOsDeterminismArtifact` (`STEP AP214/AP242` + `SVG` + `DXF` SHA-256 & byte lengths), same-commit validation fixing alphabetical-SHA bug, fast headless-Chromium + Node 3-OS emitter, and 3-OS GitHub Actions matrix workflow (`ubuntu-latest`/`macos-latest`/`windows-latest` + merge verifier). | **`+0 B`** |
| **Phase 11B — Integrator & GA Close** (`W11-BENCH-CLOSURE-AND-V1-GA`) | `chore/wave-11-ga-close` *(off post-11A `main`)* | `packages/kernel/scripts/run-benchmarks.mjs`, `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/tests/bench-registry.test.ts`, `package.json`, `packages/*/package.json`, `package-lock.json`, `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/RELEASE-CHECKLIST.md`, `docs/benchmarks/{SCORECARD.md,results/*,cross-os/*,mutation/*,coverage/*,corpora/*}`, `docs/handson/reports/*`, `docs/decisions/011-*.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/NEXT-CHAT.md` | Wires `Q-01`/`Q-02`/`Q-04`/`Q-05`/`E-02`/`X-03`/`X-05`/`F-02` into `run-benchmarks.mjs`; runs live desktop Stryker, V8 coverage, Layer 2 `01`–`14`, 3-OS `E-02` Actions workflow, and out-of-git `X-03`/`X-05`/`F-02` desktop fetch+pin+replay; publishes **`106/112` (`80/80` Parity, `25/25` Lead, `105/105` non-gap `100%`)**; bumps `1.0.0-rc.1 -> 1.0.0` GA; secures Dual `@jay` + `@hamilton` Sign-Off and tags `v1.0.0`. | **`+0 B`** (`P-18 <= 491,500 B`) |

#### Disjointness Proof (`Phase 11A`)
- **Track A ∩ Track B = `∅`:** Track A owns ESLint/coverage/Stryker/handson; Track B owns `corpus-manifest.ts`, `fusion-gallery-translator.ts`, `{fetch,replay}-corpora*.mjs`, and their tests. Zero overlap.
- **Track A ∩ Track C = `∅`:** Track C owns `cross-os-determinism.ts`, `packages/app/perf/*`, `verify-e02-summary.mjs`, and `.github/workflows/cross-os-determinism.yml`. Zero overlap.
- **Track B ∩ Track C = `∅`:** Track B touches only corpus modules/scripts; Track C touches only cross-OS determinism modules/perf/workflow. Zero overlap.
- **Zero-Compaction Sizing:** Every Phase 11A track is tightly scoped to `35–55%` context (well under the `70%` hard ceiling), and Phase 11B can checkpoint cleanly between **11B-a** (`run-benchmarks.mjs` wiring + live desktop/CI closure runs) and **11B-b** (`v1.0.0` GA version bump, release docs, Dual Sign-Off, and tag) if needed.

---

## 5. Open Decisions & Risks Flagged for `@adams-planner` (`ADR 021`) & `@hamilton-analyst` (`A7`)

1. **`F-02` Real `r1.0.1` Test-Split Pass-Rate Risk (`>= 99%` Target) `[B] Unverified — needs spike`:** Until `r1.0.1.zip` is fetched and replayed on desktop, real Fusion 360 Gallery designs may contain edge cases (e.g., `ThroughAll`/`ToEntity` extents, multi-profile overlapping extrudes, `Ellipse3D`/`NurbsCurve3D` sketch edges, or `cm` vs `mm` scale mismatch). Plan an explicit Wave 11B-a diagnostic pass after the first desktop replay so any translator bugs are fixed honestly (NEVER weakening `>= 99%` or `<= 1e-5` rel volume tolerance!).
2. **`X-05` ABC-1000 Upstream Archive Availability & Malformed-STEP Risk `[B] Unverified — needs spike`:** Verify `https://archive.nyu.edu/bitstream/2451/43778/2/abc_0000_step_v00.7z` reachability and SHA-256 during the desktop fetch spike, and confirm `>= 99%` valid + tessellated with `0` crashes (`crashes === 0`) via subprocess isolation.
3. **`Q-04` 3-Group Lint Wall Time vs `< 15 s` Target `[B] Unverified — needs spike`:** Benchmark sequential vs parallel 3-group ESLint runtime on desktop and `ubuntu-latest` CI in Track A; adopt `scripts/run-lint.mjs` parallel 3-group dispatch if sequential exceeds `15 s`.
4. **License Declaration Before `git tag v1.0.0` `[A]`:** Confirm with the repository owner whether `v1.0.0` GA ships with the current honest all-rights-reserved notice (`CHANGELOG.md:50`, `README.md:109`) or an owner-selected SPDX `LICENSE` file.
