# Session Handoff Report — `2026-11-26-wave-4-track-b`

- **Slice ID & Branch:** `M5.1-ASM` (`feat/wave-4-track-b`, branched from `main` `b46e7b3`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~48%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** Recorded on branch `feat/wave-4-track-b` (base `main` `b46e7b3`)
- **North Star Alignment Check:** `PASS` (canonical `mm`, right-handed Z-up, 100% headless `@sjcad/assembly` & `@sjcad/interchange`, zero DOM/Three.js/WebGL/storage imports, `P-13 = 0` leaks, zero weakened tolerances or skipped tests)

## 1. Completed Deliverables

All files created are strictly within Wave 4 Track B's Owned Allowlist (`WAVE-4-MANIFEST.md` §3); zero shared barrels or forbidden files were modified.

- `packages/assembly/src/assembly-schema.ts`:
  - Immutable `AssemblyDocument`, `PartDefinition`, `MaterialSpec`, `AssemblyNode`, `ComponentInstance`, `FlattenedPartInstance`, `EulerXYZ`, `PartMassProperties`, `AssemblyMassProperties`, `PartBomMetrics`, `BomRow`, `AssemblyBom`, and structured `AssemblyDagError` (`CYCLE_DETECTED | MISSING_REFERENCE | INVALID_TRANSFORM | INVALID_MATERIAL`).
- `packages/assembly/src/assembly-dag.ts`:
  - `se3ToAffineMatrix3x4`, `affineMatrix3x4ToSE3` (enforcing orthonormality and `det(R) = +1` within `1e-9`), `eulerXYZToRotationMatrix`, `rotationMatrixToEulerXYZ` (verified `Rz(rz) * Ry(ry) * Rx(rx)` order with full-precision `atan2(-R[6], hypot(R[0], R[3]))` and gimbal singularity recovery at `cosY <= 1e-12`), `se3ToXcafLocation`, `validateMaterialSpec`.
  - 3-color DFS `validateAssemblyDocument` rejecting self-loops and multi-node cycles (`CYCLE_DETECTED`) while accepting diamond-shared subassemblies as valid DAG reuse.
  - `flattenAssemblyInstances` (arbitrary nesting depths, suppression/visibility filtering, color override inheritance, unique slash-joined `pathKey`) and handle-tracked `instantiateAssemblyShapes` using O(1) `kernel.locateShape()` with rollback on error and idempotent `releaseAll()` / `Symbol.dispose` (`P-13 = 0`).
- `packages/assembly/src/mass-properties.ts`:
  - `computePartMassProperties`, `computeCachedPartMassProperties` (caches OCCT `getVolume`/`getSurfaceArea`/`getCenterOfMass`/`getInertia` **once per unique active `PartDefinitionId`**), and `computeAssemblyMassProperties` implementing exact rigid rotation and parallel-axis theorem (`A-06 <= 1e-6`) with enforced symmetric 3×3 `g·mm²` inertia tensors.
- `packages/assembly/src/bom.ts`:
  - `computeCachedPartBomMetrics` and `extractAssemblyBom` aggregating active (non-suppressed) leaf occurrences across arbitrary subassembly depths and diamond-shared subassemblies by `partDefinitionId`, deterministically code-point sorted by `partNumber`, `name`, `partDefinitionId` (`A-07`).
- `packages/assembly/src/assembly-benchmark.ts`:
  - `buildVoronClassAssemblyFixture` (`12` distinct OCCT solid prototypes including boolean-fused corner L-brackets and boolean-cut drilled gantry carriages across nested subassemblies + 4× diamond-shared corner clusters, supporting both 500-part `MG-5` and 2,000-part `A-04`), `buildXcafExportNodesFromAssembly`, `runM51AssemblyBenchmarksDetailed`, and dynamic **`runM51AssemblyBenchmarks(): Promise<readonly MetricResult[]>`** returning real measured `P-12`, `P-14`, and report-only `A-04` (`DECLARED-GAP`) metrics with `P-13 = 0` leak enforcement.
- `packages/interchange/src/3d/xcaf-assembly.ts`:
  - Strictly acyclic (`0` imports from `@sjcad/assembly`; depends only on `@sjcad/kernel` and sibling `./step-roundtrip.js`).
  - Structural `AssemblyXcafExportTree` / `AssemblyXcafNode`, `composeAffineMatrix3x4`, `eulerXYZToAffineMatrix3x4`, `affineMatrix3x4ToXcafLocation`, `canonicalizeXcafAssemblyStep` (`K-08` determinism), `exportAssemblyToXcafStep`, `importAssemblyFromXcafStep` (handle-tracked `releaseAll()` / `Symbol.dispose`), `verifyXcafAssemblyRoundTrip` (`A-07 <= 1e-6 mm`, sRGB color `<= 1e-3`, `K-08`, `P-13 = 0`), and structured `XcafAssemblyError`.
- Tests:
  - `packages/assembly/tests/m5-1-dag-mass-bom.test.ts` (`7` tests: `SE3 <-> Mat3x4` & Euler/gimbal round-trips, invalid transform/material/cycle/missing-ref/rollback traps, diamond-shared BOM, cached query spy + `A-06` `[value=1e-6]`, ADR `007` Spike #2).
  - `packages/assembly/tests/m5-1-benchmark.test.ts` (`1` CI-safe functional test with `{ timeout: 30_000 }` and no leading `P-12`/`P-14` metric ID verifying 500-part `locateShape()` heap `<= 2.5 GB` and `runM51AssemblyBenchmarksDetailed()` / `runM51AssemblyBenchmarks()` with `P-13 = 0`).
  - `packages/interchange/tests/3d/m5-1-xcaf-assembly.test.ts` (`4` tests: acyclic package boundary check, ADR `007` Spike #1 + gimbal recovery `<= 1e-12`, `A-07` `[value=1e-6]` 3-level XCAF STEP AP242 round-trip + `K-08` byte determinism, corrupt/invalid input traps with `P-13 = 0`).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)

- **Layer 1 (Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` workspace packages, `18/18` tsconfigs, `0` errors)
  - `npm run lint`: `PASS` (`0` errors, `0` warnings with `--max-warnings=0`)
  - `npm run test:unit`: `PASS` (**`96` test files, `545` passed, `0` failed, `0` skipped**):
    - `@sjcad/kernel`: `46` files, `266` passed (`boundaries.test.ts` `5/5` PASS)
    - `@sjcad/interchange`: `16` files, `50` passed (`m5-1-xcaf-assembly.test.ts` `4/4` PASS)
    - `@sjcad/leather`: `13` files, `48` passed
    - `@sjcad/horology`: `4` files, `14` passed
    - `@sjcad/assembly`: `5` files, `20` passed (`m5-1-dag-mass-bom.test.ts` `7/7`, `m5-1-benchmark.test.ts` `1/1` PASS)
    - `@sjcad/cam`: `1` file, `3` passed
    - `@sjcad/app`: `11` files, `144` passed
  - `npm run build`: `PASS` (`vite build` succeeded in `4.00 s`)
  - `npm run check:bundle`: `PASS` (`App JS 418,066 B = 0.418 MB <= 0.500 MB`; `Kernel WASM 4,738,664 B = 4.739 MB <= 5.000 MB`; `Combined 5.157 MB`)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`, `P-13 = 0`): `PASS` across all suites and error paths.
- **Layer 2 (Live Browser Playtest):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR creation & CI by `@coordinator` (branch committed locally per Wave 4 Swarm protocol, not pushed).

## 3. Empirical ADR `007` Spikes, Measured `M5.1` Benchmarks & Edge Cases Discovered

### ADR `007` Spike #1 — Empirical `XCAFDocument.addChild` Euler Convention (`PASS`)
- Tested nontrivial 3-axis rotation `(rx = 0.3, ry = 0.5, rz = 0.7)` + translation `(12.5, -7.25, 4.0)` via `exportXcafStep(..., { schema: 'AP242' })` -> `importXcafStep()`.
- **Verified exact convention:** OCCT `xcafAddComponent` applies **`R = Rz(rz) * Ry(ry) * Rx(rx)`** (extrinsic XYZ / intrinsic ZYX) + translation `(tx, ty, tz)`. Re-imported `getLocation()` 3×4 matrix matched `eulerXYZToAffineMatrix3x4(0.3, 0.5, 0.7, 12.5, -7.25, 4.0)` to **`<= 1e-12`**.
- **Gimbal-lock & near-singularity recovery (`ry = +pi/2`, `-pi/2`, `pi/2 - 1e-7`):** Using `ry = atan2(-R[6], hypot(R[0], R[3]))` with `cosY <= 1e-12` branch (`rz = 0`, `rx = atan2(±R[1], R[4])`) recovered full 3×4 matrices across XCAF STEP round-trip to **`<= 1e-12`**.

### ADR `007` Spike #2 — `booleanIntersect` on `locateShape()` Shapes (`PASS`)
- Verified `kernel.booleanIntersect(locA, [locB], 0)` on two O(1) `locateShape()` instances sharing a single `20 × 20 × 20 mm` prototype box:
  - Axis-aligned overlap (`[0..20]^3 ∩ [10..30]×[5..25]×[0..20]`): exact valid overlap solid with volume `3000 mm³` (`<= 1e-6 mm³` analytical error) and centroid `[15, 12.5, 10]` matching deep `transformShape()` identically (`<= 1e-9`).
  - Rotated + translated overlap (`rx=0.2, ry=0.3, rz=0.4`, `t=[8,4,2]`): valid solid matching deep `transformShape()` volume & centroid identically (`<= 1e-6`).
  - Shared prototype box volume, centroid, and bounding box remained **bit-identical / unmutated**, with `P-13 = 0` leaks after release.

### Measured Desktop `M5.1` Assembly Benchmarks (`runM51AssemblyBenchmarksDetailed()`)
Measured on local desktop host (`occt-wasm@5.18.1`, Node `v26.13.1`):
- **500-Part Voron-Class Assembly (`12` real OCCT prototypes, multi-level + 4× diamond-shared corner clusters):**
  - `locateShape()` instancing (500 instances): **`11.31 ms`**
  - Cached mass properties + BOM rollup (`12` prototype OCCT queries, total mass `10,289.65 g`): **`43.07 ms`**
  - **`P-12` Peak WASM Linear Heap:** **`0.125 GB`** (`134,217,728 B`, limit `<= 2.5 GB` -> **`PASS`**)
  - **`P-14` 500-Part STEP AP242 Export:** **`309.42 ms`** (`1,032,453 B`, limit `<= 20,000 ms` -> **`PASS`**)
  - **`P-14` 500-Part STEP AP242 Import:** **`236.47 ms`** (`500` leaf shapes imported cleanly, limit `<= 60,000 ms` -> **`PASS`**)
- **2,000-Part Capacity Benchmark (`A-04` `DECLARED-GAP` report-only):**
  - `locateShape()` instancing (2,000 instances): **`22.96 ms`**
  - Peak WASM linear heap: **`0.1250 GB`** (`134,217,728 B`)
- **Handle Leak Invariant (`P-13`):** `0` JS handles, `0` WASM handles across both phases.

### Edge Case Discovered — OCCT XCAF `K-08` Non-Determinism
- **Finding:** OCCT's `STEPCAFControl_Writer` writes a **process-global monotonic occurrence counter** into the first argument of `NEXT_ASSEMBLY_USAGE_OCCURRENCE('<counter>', '<name>', ...)` that increments across repeated exports within the same WASM session (`'1'..'7'` on run 1 -> `'8'..'14'` on run 2). Once the counter grows from 1 digit to 2 digits, OCCT's 72-column STEP line wrapper also shifts line breaks inside `NEXT_ASSEMBLY_USAGE_OCCURRENCE(...)` statements by 1 column.
- **Resolution:** Added `canonicalizeXcafAssemblyStep()` in `packages/interchange/src/3d/xcaf-assembly.ts` that unwraps line-wrap whitespace outside quoted string literals within `NEXT_ASSEMBLY_USAGE_OCCURRENCE(...)` statements and renumbers their occurrence IDs sequentially (`'1'..'N'`) in deterministic document order. Repeated multi-level XCAF STEP AP242 exports are now **100% byte-identical (`K-08`)** and pass `auditStepSyntax(..., 'AP242')` + full OCCT re-import.

## 4. Remaining Work
None (`COMPLETE`).

## 5. Recommendations for `@coordinator` (`chore/wave-4-close`) & `@planner`
1. **Barrel Re-Exports (`chore/wave-4-close`):**
   - Re-export `./assembly-schema.js`, `./assembly-dag.js`, `./mass-properties.js`, `./bom.js`, and `./assembly-benchmark.js` from `packages/assembly/src/index.ts`.
   - Re-export `./xcaf-assembly.js` from `packages/interchange/src/3d/index.ts` (automatically surfaced by `packages/interchange/src/index.ts`).
2. **Dynamic Benchmark Wiring (`chore/wave-4-close`):**
   - Wire `runM51AssemblyBenchmarks()` from `packages/assembly/src/assembly-benchmark.ts` into `packages/kernel/scripts/run-benchmarks.mjs` so real desktop `P-12`, `P-14`, and report-only `A-04` results ingest dynamically into `docs/benchmarks/SCORECARD.md` and participate in `compareBenchmarkRegression`.
   - Also note: `A-06` and `A-07` already emit leading-ID `[value=1e-6]` titles from `@sjcad/assembly` and `@sjcad/interchange` Vitest suites for automatic `verify` ingestion.
3. **Wave 5 Follow-On (`M5.2`):** With Spike #2 confirmed (`booleanIntersect` on `locateShape()` shapes works cleanly with zero prototype mutation), Wave 5 `M5.2` can build its AABB broad-phase + exact `locateShape()` interference engine (`A-05`/`P-15`) and `SE(3)` mate solver directly atop `AssemblyDocument` and `instantiateAssemblyShapes()`.
