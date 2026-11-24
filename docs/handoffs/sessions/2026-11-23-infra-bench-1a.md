# Session Handoff Report — `2026-11-23-infra-bench-1a`

- **Slice ID & Branch:** `INFRA-BENCH-1a` (`feat/infra-bench-1a-harness-and-group-k` PR #10 -> `1b135f0`; follow-up `perf/infra-bench-1a-selective-sphere-chord` PR #12 -> `e235be9`)
- **Completion Status:** `COMPLETE & MERGED TO MAIN`
- **Estimated Context Used:** `~52%` Builder / `~45%` Reconciliation (Hard ceiling: `70%`, Compaction used: `NO`)
- **Merged Commits (`main`):** PR #10 `1b135f0` (code `c7d561e`, docs `b9c58d4`) & PR #12 `e235be9` (selective `#hasSphericalFace` fix `c6a4099`, refreshed scorecard `6998ce3`) — base `main` `5b607bd`
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` byte-identical; `packages/app/` zero diff; zero new runtime dependencies)

## 1. Completed Deliverables
- **Headless Benchmark Harness Core (`packages/kernel/src/bench/` & `packages/kernel/scripts/` & `package.json`):**
  - `packages/kernel/src/bench/metric-registry.ts`: Canonical 107-metric registry matching ADR 011 §8 (`75 MUST_MATCH`, `24 BEAT`, `8 DECLARED_GAP`; `71 verify`, `24 bench`, `12 report_only`; all 8 `DECLARED_GAP` entries with non-empty `gapReason`; all `[B]`/`[C]` baselines retaining `Unverified — needs spike`). Lazy-initialized `getMetricByIdMap()` preserves Vite/Rollup tree-shaking so `packages/app` `index.js` bundle size increases by `0 B`.
  - `packages/kernel/src/bench/report-schema.ts`: `HostFingerprint`, `MetricResult`, `BenchmarkReport` (`schemaVersion: '1.0.0'`), `buildHostFingerprint`, `computeBenchmarkSummary`, `createBenchmarkReport`, and `serializeBenchmarkReport`. Unmeasured metrics populate `notYetMeasured` and never count as passed.
  - `packages/kernel/src/bench/scorecard.ts`: `renderScorecardMarkdown(report, registry)` generating `docs/benchmarks/SCORECARD.md` strictly from recorded run data.
  - `packages/kernel/scripts/run-benchmarks.mjs` + root `package.json` `"bench"` script: Executes Vitest JSON + optional `vitest bench` JSON, strictly attributes metrics via anchored leading ID (`METRIC_ID_START_RE`) to prevent false positives, captures `HostFingerprint`, writes `docs/benchmarks/results/<YYYY-MM-DD>-<shortCommit>-<hostClass>.json`, and regenerates `docs/benchmarks/SCORECARD.md`.
- **`BRepKernel` Port Extensions, Hardening & `DocumentSession` Helper (`packages/kernel/src/`):**
  - `packages/kernel/src/port/brep-kernel.ts`: Added `ConeParams`, `TorusParams`, `validateConeParams`, `validateTorusParams`, `ShapeMaxTolerances`, `InertiaTensor3x3`, and port methods `createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `getShapeMaxTolerances`, `importStep`, and `getWasmShapeCount`.
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts`: Implemented all new port methods (with `getCenterOfMass`, `getInertia`, `getShapeMaxTolerances` `toBREP()` `TShapes` `Ve`/`Ed`/`Fa` tolerance parser, and `#hasSphericalFace` wrapped strictly inside `checkpoint()`/`releaseSince(mark)`), canonicalized `exportStep()` (`AP203`/`AP214`/`AP242`) for 100% byte determinism (`K-08`), applied selective `#hasSphericalFace(handle)` + `#resolveOcctTessellationOptions` (`0.4×` linearDeflection only on shapes containing spherical faces, `c6a4099`) in both `tessellate()` and `tessellateWithFaces()` so `K-09` passes across sphere/torus/B-spline loft with zero triangle bloat on non-spherical shapes, and hardened `P-13` (`getActiveShapeCount()` checks `Math.max(#handles.size, occt.shapeCount)` and `getWasmShapeCount()` returns `occt.shapeCount`).
  - `packages/kernel/src/document/document-session.ts`: Added read-only `isFeatureValid(featureId)` delegating to `kernel.isValidShape`.
  - `packages/kernel/src/index.ts`: Re-exported new `bench/` APIs and `BRepKernel` port types/validators.
- **Verification Tests & First Published Scorecard (`packages/kernel/tests/` & `docs/benchmarks/`):**
  - `packages/kernel/tests/bench-registry.test.ts` (5 tests): Verifies 107 unique IDs, exact ADR 011 tier/gate/group totals, mandatory `gapReason`, `[B]`/`[C]` tags, validation errors, and zero score inflation for unmeasured metrics.
  - `packages/kernel/tests/bench-group-k.test.ts` (11 tests): Implements and passes `K-01`, `K-02`, `K-03`, `K-04`, `K-05`, `K-06`, `K-08` (STEP `AP203`/`AP214`/`AP242`), `K-09`, `K-10`, `K-11` (all 14 solid `FeatureKind`s), and `P-13` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
  - `docs/benchmarks/results/2026-11-24-c6a4099-desktop.json` & `docs/benchmarks/SCORECARD.md`: Real-run competitive scorecard (`11/107` measured, **Parity `10/75`**, **Lead `1/24`**, `8` Declared Gaps, `96` Not Yet Measured).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (`npm run verify` + `npm run bench` — Mandatory Headless Gate on `c6a4099`):**
  - `npm run typecheck`: `PASS` (`5/5` tsconfigs: kernel, kernel test, app, app worker, app e2e)
  - `npm run test:unit`: `PASS` (`78` passed, `0` failed, `0` skipped across `15` test files in `12.38s` desktop; `bench-group-k.test.ts` `16.91s` on Ubuntu CI)
  - `npm run build`: `PASS` (`2.75s`; `index.js` `730.97 kB`, `cad.worker.js` `232.26 kB`)
  - `npm run test:e2e`: `PASS` (`5` passed in `20.9s`, `0` console/page/WebGL errors)
  - `npm run bench` (`node packages/kernel/scripts/run-benchmarks.mjs`): `PASS` (`commit=c6a4099 host=desktop measured=11/107 parity=10/75 lead=1/24`, `K-09` `5.02s`)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS`
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** `PASS`
  - PR #10 ([`#10`](https://github.com/dwaynechristopher73/sjcad/pull/10), merged `1b135f0`): Run [`45303775734`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45303775734) (`5m42s`, `bench-group-k.test.ts` `29.85s`, `78` Vitest / `5` Playwright PASS)
  - PR #12 ([`#12`](https://github.com/dwaynechristopher73/sjcad/pull/12), merged `e235be9`): Run [`45305004524`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45305004524) (`2m28s`, `bench-group-k.test.ts` `16.91s`, `78` Vitest / `5` Playwright PASS)
- **`@verifier` Audit:** `PASS` (ADR 009 §3 static code/contract audit paired with Builder/Coordinator Layer 1–3 logs; zero blocking findings; both comment nits resolved in `c6a4099`).

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs referenced:** `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`.
- **Spike 1 (`toBREP()` Tolerance Parser):** Verified empirically on `occt-wasm@5.18.1` chained-boolean solids that `occt.toBREP(handle)` emits exact `TShapes` `Ve` (token 0), `Ed` (token 0), and `Fa` (token 1 after naturalRestriction flag) tolerances with `occt.shapeCount` strictly unchanged across `checkpoint()`/`releaseSince(mark)`. After 50 chained booleans (`K-04`), max tolerance stays `<= 1e-5 mm` (satisfying Q1 horology gate).
- **Spike 2 (`vitest bench` CLI):** Confirmed `vitest@3.2.7` / `tinybench@2.9.0` supports `vitest bench --run --outputJson` cleanly; `run-benchmarks.mjs` wires both `vitest run` and conditional `vitest bench` execution cleanly (upgraded in `INFRA-BENCH-1b` for `p95`, `tri/s`, `P-18` ingestion, and `> 25%` CI regression checks).
- **Engineering Catches Fixed in `INFRA-BENCH-1a` (`c7d561e` + `c6a4099`):**
  1. **`K-09` Selective `#hasSphericalFace` Tessellation Fix (`c6a4099`, PR #12):** OCCT `BRepMesh_SphereRangeSplitter` spaces U and V independently using `linearDeflection`, allowing spherical UV-cell diagonals to overshoot requested chordal deviation by up to `~2.1×`. Detecting spherical faces inside a leak-free `checkpoint()`/`releaseSince(mark)` frame and scaling `linearDeflection * 0.4` only when a shape contains a spherical face passes `K-09` across sphere, torus, and smooth B-spline loft across all 3 profiles (`horology`/`machining`/`leather`) while avoiding `~2.5×` triangle bloat on non-spherical shapes and cutting `K-09` runtime from `13.97s` to `5.02s` desktop (`29.85s` -> `16.91s` for `bench-group-k.test.ts` on Ubuntu CI).
  2. **Vite Bundle Tree-Shaking Protection (`P-18`):** Lazy-initializing `getMetricByIdMap()` in `metric-registry.ts` keeps `METRIC_REGISTRY` cleanly tree-shaken out of `packages/app` (`index.js` `730.97 kB`, `0 B` regression).
  3. **Strict Metric Attribution:** Anchored leading-ID matching (`METRIC_ID_START_RE`) in `run-benchmarks.mjs` prevents unrelated test titles mentioning metric IDs (`S-06`, `K-03` inside `K-06`) from false attribution.

## 4. Remaining Work
- None for `INFRA-BENCH-1a`. Both PR #10 and PR #12 are merged into `main` (`e235be9`) and `INFRA-BENCH-1b` is promoted into `docs/prompts/active-session.md`.

## 5. Recommendations for Next Session (`INFRA-BENCH-1b`)
- Execute `docs/prompts/active-session.md` (`INFRA-BENCH-1b`, `kernel-only` + post-build `P-18` Brotli `q=11` gate): Groups `S` (`S-01`, `S-04`, `S-05`, `S-08`), `F` (`F-06`–`F-08`), timed Group `P` (`P-02` Node, `P-03`–`P-08`, `P-16`), `regression.ts` (`> 25%` CI regression comparator), and `run-benchmarks.mjs` unit/`p95`/`tri/s`/`P-18` upgrades.
