# Session Handoff Report — `2026-11-23-infra-bench-1b`

- **Slice ID & Branch:** `INFRA-BENCH-1b` (`feat/infra-bench-1b-groups-s-f-p-and-bundle-gate`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~52%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit (Code):** `c259653` (4 linear Swarm worker commits `5bcda3e`, `33cefac`, `3b23828`, `c259653` on base `main` `e235be96`)
- **North Star Alignment Check:** `PASS` (`docs/architecture/NORTH-STAR.md` byte-identical; `packages/app/src/` and `packages/app/e2e/` zero diff; zero new runtime/dev dependencies)

## 1. Completed Deliverables (Executed in Continuous Swarm Mode)
- **State Sync & Prompt Promotion (`architect-planner` -> `5bcda3e`):**
  - Updated `docs/handoffs/CURRENT-STATE.md` to record merged PRs #9 (`64c61a4`), #10 (`1b135f0`), #11 (`1f5b9e5`), and #12 (`e235be96`) on `main` and promoted `docs/prompts/queued-infra-bench-1b.md` into `docs/prompts/active-session.md`.
- **Post-Build `P-18` Brotli `q=11` Download-Size Gate (`builder-bundle-gate` -> `33cefac`):**
  - `scripts/check-bundle-size.mjs`: Zero-dependency Node `node:zlib` static Brotli `q=11` verifier scanning `packages/app/dist/assets/` against ADR `011` `P-18` budgets (App JS `<= 500,000 B`, Kernel WASM `<= 5,000,000 B`), supporting `--json` structured output for `run-benchmarks.mjs`.
  - `package.json`: Added `"check:bundle": "node scripts/check-bundle-size.mjs"` and wired it into `"verify"` immediately after `npm run build` and before `npm run test:e2e`.
  - `packages/kernel/tests/bench-bundle-gate.test.ts` (6 tests): Verifies Brotli `q=11` accuracy, pass/fail thresholds, zero-byte detection, missing-dir errors, and CLI `--json` exit codes using isolated temp directories.
- **Timed Performance Benchmarks & `> 25%` CI Regression Comparator (`builder-perf-p` -> `3b23828`):**
  - `packages/kernel/src/bench/regression.ts` + `packages/kernel/src/index.ts` re-exports: Pure headless `compareBenchmarkRegression` and `selectLatestBaselineReport` enforcing `> 25%` median regression checks across both `'lte'` (latency/size) and `'gte'` (throughput) metrics with strict `hostClass` isolation and clean `no_baseline` skipping.
  - `packages/kernel/tests/bench-regression.test.ts` (6 tests): Covers no-baseline pass, within-25% pass, `> 25%` fail for `'lte'` and `'gte'`, and `hostClass` isolation.
  - `packages/kernel/tests/bench-perf.ts`: Real `1 warm-up + >= 5 measured runs` timed benchmarks storing raw samples + median/p95 for `S-05`, `P-02` (Node cold WASM init in fresh child processes), `P-03`, `P-04`, `P-05`, `P-06`, `P-07`, `P-08` (tessellation `tri/s`), and `P-16`, asserting `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13`) on teardown.
  - `packages/kernel/scripts/run-benchmarks.mjs`: Executes `bench-perf.ts`, preserves registered `spec.unit` (`tri/s`, `MB`, `ms`) and `evaluateAgainstTarget`, ingests real `P-18` measurements via `scripts/check-bundle-size.mjs --json` when `dist/assets` is built, and runs `regression.ts` checks.
- **Deterministic Group `S` & Group `F` Verification Suites (`builder-groups-sf` -> `c259653`):**
  - `packages/kernel/tests/bench-group-s.test.ts` (3 tests): `S-01` (solver residual `<= 1e-6 / 1e-6 / 1e-4 mm` across all 3 profiles), `S-04` (30 seeded redundant & conflicting sketch faults with exact/minimal IDs), `S-08` (100 nested/intersecting closed-loop sketches vs independent Green's-theorem line-integral area `<= 1e-9 mm²`).
  - `packages/kernel/tests/bench-group-f.test.ts` (3 tests): `F-06` (100 scripted upstream edits under downstream fillets, `0` silent wrong rebinds), `F-07` (1,000 seeded random undo-all/redo-all state+mesh+topology SHA-256 hash checks), `F-08` (warm-cache incremental vs fresh rebuild across all 3 profiles) + strict `P-13` teardown assertions.
- **Published Baseline Report & Scorecard:**
  - `docs/benchmarks/results/2026-11-24-c259653-desktop.json` and `docs/benchmarks/SCORECARD.md` regenerated strictly from real run output (`27/107` measured, **Parity `18/75`**, **Lead `6/24`**, `8` Declared Gaps, `80` Not Yet Measured).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (`npm run verify` + `npm run bench` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`5/5` tsconfigs)
  - `npm run test:unit`: `PASS` (`96` passed, `0` failed, `0` skipped across `19` test files in `36.12s`)
  - `npm run build`: `PASS` (`2.18s`; `index-DxhRDa0f.js` `730.97 kB`, `0 B` regression; `cad.worker` `232.26 kB`)
  - `npm run check:bundle` (`P-18` Brotli `q=11`): `PASS` — App JS `228,961 B` (`0.229 MB` / `0.500 MB`), Kernel WASM `4,738,664 B` (`4.739 MB` / `5.000 MB`), Combined `4,967,625 B` (`4.968 MB`)
  - `npm run test:e2e`: `PASS` (`5/5` specs in `20.7s`, `0` console/page/WebGL errors)
  - `npm run bench`: `PASS` (exit `0`, `commit=c259653`, `host=desktop`, `measured=27/107`, `parity=18/75`, `lead=6/24`, regression `PASS`)
  - WASM Handle Leak Check (`P-13`): `PASS` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0` across all unit & timed suites)
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pushing PR for `.github/workflows/ci.yml` verification and merge to `main`.
- **`@verifier` Audit:** `PASS` (0 blocking findings; independently verified `P-18` JSON, diff boundaries, 0 skipped tests, 0 weakened tolerances, honest reporting of provisional `[C]` timing misses).

## 3. Real Measured Timed Baselines (`desktop`, Ryzen 9 3950X, Node v26.12.0)
| Metric | Measured | ADR 011 Target | Verdict | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `S-05` | `22,902.3 ms` p95 (`150-var`: `1,784.1 ms` p95) | `<= 4 ms` / `<= 16 ms` | **FAIL** (provisional) | Pure-TS dense Jacobi SVD is `O(n^3)` — real signal for future sparse/WASM solver upgrade; target preserved untouched |
| `P-02` | `51.621 ms` med (`52.588 ms` p95) | `<= 800 ms` | **PASS** | Node cold WASM init across fresh child processes |
| `P-03` | `51.382 ms` p95 (`50.168 ms` med) | `<= 50 ms` | **FAIL** (provisional) | 102-face extrude+cut rebuild; hair over `50 ms` target |
| `P-04` | `186.538 ms` med (`188.859 ms` p95) | `<= 3,000 ms` | **PASS** | 100-feature cold rebuild |
| `P-05` | `14.196 ms` med (`14.855 ms` p95) | `<= 100 ms` | **PASS** | 100-feature warm-cache edit last feature |
| `P-06` | `351.377 ms` med (`355.604 ms` p95) | `<= 1,000 ms` | **PASS** | 50-edge fillet on 206-face solid |
| `P-07` | `1,034.519 ms` med (`1,039.216 ms` p95) | `<= 500 ms` | **FAIL** (provisional) | Boolean union of two 502-face bodies |
| `P-08` | `125,754 tri/s` med (`125,090 tri/s` p05) | baseline (`>= 1 tri/s`) | **PASS** | Ready for ADR 011 1-sig-fig ratchet (`100,000 tri/s`) |
| `P-16` | `2.325 ms` med (`3.075 ms` p95) | `<= 50 ms` | **PASS** | Warm-cache undo (`1.567 ms`) / redo (`3.018 ms`) |
| `P-18` | `4.968 MB` (`0.229 MB` JS + `4.739 MB` WASM) | `<= 0.5 MB` JS + `<= 5.0 MB` WASM | **PASS** | Static Brotli `q=11` post-build gate wired into `npm run verify` |

## 4. Non-Blocking Follow-Up Observations (`@verifier` & `builder-groups-sf`)
1. `scorecard.ts:32` formats sample counts as `median of N` even when `notes` discloses `stat=p95` (`S-05`, `P-03`) — minor display polish for `INFRA-BENCH-2`/`3`.
2. `P-08` baseline (`125,754 tri/s`) can be ratcheted to `100,000 tri/s` (`1` sig fig per ADR 011 §3) in the next planner/benchmark update.
3. Multi-body compound STEP exports (`ShapeType = 0`) emit OCCT sub-product dotted counters and monotonic `NEXT_ASSEMBLY_USAGE_OCCURRENCE` IDs across calls in the same WASM instance — track for `M3.3` XCAF STEP canonicalization.

## 5. Next Slice Queued
- **`INFRA-PERSIST-1`** (`UI-touching`, `G-04` + `G-12` part 1: versioned `.sjcad.json` save/open, `v0 -> v1` schema migration `E-04`, crash-safe IndexedDB + sync `localStorage` recovery `E-03` 50 killed-tab cycles, feature `suppress`, and interactive timeline `rollback` bar) — prompt ready in `docs/prompts/queued-infra-persist-1.md`.
