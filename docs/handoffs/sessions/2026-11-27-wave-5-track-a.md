# Session Handoff Report — `2026-11-27-wave-5-track-a`

- **Slice ID & Branch:** `M5.2-MATES` (`feat/wave-5-track-a`, branched from `main` `800db8b`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** *(recorded cleanly in branch commit below; do not amend after commit)*
- **North Star Alignment Check:** `PASS` (canonical `mm`/`rad`, right-handed Z-up, 3 precision profiles, 100% headless `@sjcad/assembly`, zero external npm dependencies, zero weakened tolerances, `P-13 = 0` leaks)

## 1. Completed Deliverables
Strictly within Track A's Disjoint File Ownership Allowlist (`∩ = ∅`, zero shared barrels or Wave 4 files modified):

- `packages/assembly/src/mate-schema.ts` *(new)*:
  - Defines all 19 `A-01` / `G-07` mate kinds (`ALL_ASSEMBLY_MATE_KINDS_V2`, `AssemblyMateKindV2`), `JointLimitsSpec`, `TangentSurfaceSpec`, `CamLiftLaw`, `CamLiftSegment`, `CamProfileSpec`, `AssemblyMateConstraint`, `MateSolverWarmStartState`, `MateResidualEvaluationV2`, `MateSolverV2Options`, `MateSolveResultV2`, and `validateAssemblyMateConstraint`.
- `packages/assembly/src/assembly-schema.ts` *(additive)*:
  - Adds backward-compatible optional `mates?: readonly AssemblyMateConstraint[]` on `AssemblyNode`.
  - Adds deterministic, timestamp-free `serializeAssemblyDocument()` / `deserializeAssemblyDocument()` restoring `Float64Array` `SE3Transform`s and enforcing `SO(3)` orthonormality (`1e-9`) and mate validation on load.
- `packages/assembly/src/assembly-dag.ts` *(additive)*:
  - Adds immutable `applySolvedPosesToAssembly(doc, solvedPoses, assemblyNodeId?)` with full `SE(3)` validation and zero input mutation (`F-07` deterministic undo/redo).
- `packages/assembly/src/mate-solver.ts` *(new)*:
  - Full 19-mate `evaluateMateSystemV2()` and `solveAssemblyMatesV2()` with exact right-perturbation analytic Jacobians (including exact `atan2(s,c)` chain-rule angular derivatives, envelope-theorem skew cylinder–cylinder tangent, C1/C2 `evaluateCamLiftLaw`, and SolidWorks `'lock'` mode via `lockCurrentOffset: true`).
  - Undirected connected-component decomposition (grounded bodies act as boundary nodes, isolating conflicts between subassemblies).
  - Damped Levenberg-Marquardt with pure-TS sparse symmetric `LDL^T` factorization for coupled components (`n_cols >= 24`), continuous multi-turn angle unwrapping (`unwrapAngleRad`, `MateSolverWarmStartState`), zero-cycling projected active-set KKT `limits` outer loop (max `16` passes with visited-signature guard), and unit-row-equilibrated QR/SVD diagnostics (`perBodyRemainingDof`, `redundantMateIds`, and deterministic deletion-filter IIS `minimalConflictingMateIds`).
- `packages/assembly/src/interference.ts` *(new)*:
  - 3-stage exact B-Rep interference & clearance engine (`checkAssemblyInterference`, `computeWorldBoundingBox`, `sweepAndPrunePairs`, `DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS`):
    1. Pure-TS local-AABB transform + X-axis Sweep-and-Prune (`O(N log N + K)`).
    2. Lazy `kernel.locateShape()` (released unconditionally in outer `try/finally`) + `kernel.getMinimumDistance()` fast-reject.
    3. Arena-bracketed `kernel.measureOverlapVolume()` (`fuzzyValue = 0`) classifying volumetric clashes vs zero-volume tangent contacts (`0` false clashes, `P-13 = 0`).
- `packages/assembly/src/interference-benchmark.ts` *(new)*:
  - Exports `buildVoronClashBenchmarkFixture(kernel, 500)` (clean `30 mm` hardware-bank spacing + 2 seeded clashes `> 10 mm³` + 10 tangent contacts) and `runM52InterferenceBenchmarks()` / `runM52InterferenceBenchmarksDetailed()` (`1 warm-up + 5 measured runs` + 1 informational dense stress run on Wave 4's original `482`-candidate `buildVoronClassAssemblyFixture(500)`).
- `packages/assembly/tests/m5-2-mates-and-solver.test.ts` *(new)* & `packages/assembly/tests/m5-2-interference.test.ts` *(new)*:
  - Auto-ingested leading-ID `verify` gates (`A-01 [value=19]`, `A-02 [value=1e-6]`, `A-05 [value=1e-5]`), 10 conflicting/redundant fault fixtures, `MG-2` core two-stage gear reducer mate-solve + B-Rep clash verification, and CI-safe functional `runM52InterferenceBenchmarks()` verification.

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (`npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` packages, `18/18` tsconfigs)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings across all 7 packages + scripts)
  - `npm run test:unit`: `PASS` (**`101` test files, `570` passed, `0` failed, `0` skipped**):
    - `@sjcad/kernel`: `48` files, `277` passed (incl. `boundaries.test.ts` **`5/5`** PASS)
    - `@sjcad/interchange`: `16` files, `50` passed
    - `@sjcad/leather`: `13` files, `48` passed
    - `@sjcad/horology`: `4` files, `14` passed
    - `@sjcad/assembly`: `7` files, `27` passed (`+7` new M5.2 tests)
    - `@sjcad/cam`: `1` file, `3` passed
    - `@sjcad/app`: `12` files, `151` passed
  - `npm run build` & `npm run check:bundle`: `PASS` — **`P-18` App JS = `430,429 B` (`+0 B`, `<= 430,500 B`, `3` `.js` assets)**, Kernel WASM = `4,620,162 B <= 5,000,000 B`.
  - WASM Handle Leak Check (`P-13`: `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS` (`0` leaks across all tests and benchmarks).
- **Desktop `P-15` Benchmark Measurement (`runM52InterferenceBenchmarks()`, AMD Ryzen 9 3950X, Node `v26.13.1`, single OCCT kernel instance):**
  - **`P-15` Primary (500-part `buildVoronClashBenchmarkFixture`, `1 warm-up + 5 measured runs`):**
    - **Median:** **`56.326 ms`** (`<= 10,000 ms` target — **`177.5×` margin**, `PASS`)
    - **p95:** **`66.16 ms`**
    - **Broad-Phase SAP Cull Ratio:** **`99.990%`** (`12 / 124,750` candidate pairs; `12` `getMinimumDistance` evals; `12` `measureOverlapVolume` evals)
    - **Accuracy:** `2/2` seeded clashes detected (`> 10 mm³`), `10/10` tangent contacts classified as `'tangent_contact'` (`0` false clashes)
  - **`P-12` Peak WASM Linear Heap:** **`134,217,728 B` (`0.1250 GB <= 2.5 GB`, `PASS`)** — zero heap growth beyond compiled `128 MiB` initial memory
  - **Informational 1-Run Dense Stress Timing (`buildVoronClassAssemblyFixture(500)`):** **`2,491.07 ms`** (`482` candidates, `404` clashes, `0.1250 GB` heap, `P-13 = 0`)
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Deferred to `@coordinator` PR creation & merge queue (`A -> B -> C` order per `WAVE-5-MANIFEST.md`).

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Referenced:** `ADR 007`, `ADR 011`, `ADR 012`, `ADR 013`, `ADR 015`, `R8` (§3.1–§3.2, §4.1.1–§4.1.3, §5), `A1` (§2.5).
- **Exact Unaligned Angular Jacobians:** Using the exact `atan2(s, c)` chain-rule derivative for `gear_ratio`, `rack_pinion`, `screw`, and angular `limits` guarantees machine-precision analytic Jacobians (`<< 1e-5`) at arbitrary 3D unaligned poses during `verifyJacobianSE3` and intermediate LM iterates while reducing identically to `±u_L^T` when aligned.
- **Exact Envelope-Theorem Skew Cylinder–Cylinder Tangent:** Applying the envelope theorem to closest points `(P_A(t_A), P_B(t_B))` yields a singularity-free 4-line exact analytic Jacobian for skew cylinders (`1 - (u_A·u_B)^2 >= 1e-10`) with clean parallel-axis fallback.
- **Clean 500-Part `P-15` Fixture Discipline:** Centering cylindrical hardware inside each `30 mm` bank cell and giving frame extrusions `2 mm` assembly clearance guarantees zero unintended touches/clashes so the fixture tests **exactly** `2` seeded clashes (`2,016 mm³` box-box & `~104.64 mm³` curved cylinder-cylinder) and `10` tangent contacts (`4` planar, `3` curved cylinder-cylinder, `3` axial end-cap).

## 4. Remaining Work
- None for Track A (`M5.2-MATES` is 100% complete on `feat/wave-5-track-a`).

## 5. Recommendations for Coordinator (`chore/wave-5-close`)
- Wire Coordinator-only barrel re-exports in `packages/assembly/src/index.ts` (`mate-schema.js`, `mate-solver.js`, `interference.js`, `interference-benchmark.js`) after Tracks A, B, and C merge.
- Wire `runM52InterferenceBenchmarks()` from `@sjcad/assembly` into `packages/kernel/scripts/run-benchmarks.mjs` so real desktop `P-15` dynamically ingests into `docs/benchmarks/SCORECARD.md` alongside `A-01`, `A-02`, and `A-05` from Vitest.
