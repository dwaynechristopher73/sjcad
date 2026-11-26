# Wave 4 — Track B (`M5.1-ASM`): Headless Assembly DAG, BOM, Parallel-Axis Mass Properties (`A-06`), XCAF STEP AP242 Hierarchy (`A-07`) & 500-Part Benchmark (`P-12`/`P-14`/`A-04`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, right-handed Z-up, 3 precision profiles `horology`/`machining`/`leather`, strict headless kernel separation, zero Three.js/DOM/browser-storage imports in `@sjcad/assembly` and `@sjcad/interchange`)
- `docs/research/R3-horology-and-assemblies.md` (§3.3 Assembly schema, §4.6 Parallel-axis mass rollup & XCAF STEP pipeline, §5 G5, §6 Spikes #1–#2) & `docs/research/R7-custom-occt-wasm-and-p07.md` (§5 verified `xcafAddComponent` `rotZ * rotY * rotX` Euler convention & `BRepKernel` seams)
- `docs/decisions/007-horology-and-assemblies.md` (ADR `007` §4 Assembly DAG, `located()` instancing, BOM, parallel-axis rollup, registered `M5.1` Spikes #1 & #2)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `A-04` `DECLARED-GAP` report-only, `A-06 <= 1e-6`, `A-07 <= 1e-6 mm`, `P-12 <= 2.5 GB`, `P-13 = 0`, `P-14 <= 20 s` export / `<= 60 s` import, `K-08` determinism)
- `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md`, & `docs/prompts/waves/wave-4/WAVE-4-MANIFEST.md`
- Existing verified seams on `main` (after `chore/wave-4-seam-prep`):
  - `packages/assembly/src/index.ts` *(read-only barrel)*, `packages/assembly/src/se3.ts` (`SE3Transform`, `identitySE3`, `createSE3`, `composeSE3`, `invertSE3`, `transformPointSE3`, `transformVectorSE3`, `expSE3`, `logSE3`, `mulMat3`, `transposeMat3`, `AssemblyMathError`)
  - `packages/kernel/src/port/brep-kernel.ts` *(read-only)*: `locateShape(shapeId, matrix3x4)`, `getWasmHeapBytes()`, `exportXcafStep(nodes, options)`, `importXcafStep(stepText)`, `getVolume`, `getSurfaceArea`, `getCenterOfMass`, `getInertia`, `getBoundingBox`, `isValidShape`, `booleanIntersect` / `booleanOpWithHistory`, `makeCompound`, `releaseShape`, `getActiveShapeCount`, `getWasmShapeCount`
  - `packages/interchange/src/3d/step-roundtrip.ts` *(read-only reference for `auditStepSyntax`, `XcafExportNodeSpec`, `XcafStepImportedNode`)*
  - `packages/kernel/scripts/run-benchmarks.mjs` (auto-ingests leading-ID + `[value=<num>]` assertions from `@sjcad/assembly` and `@sjcad/interchange` Vitest suites!)

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-4-track-b` (inside Swarm `workspace: "share"` or `../sjcad-wave-4-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/assembly/src/assembly-schema.ts` *(new)*
  - `packages/assembly/src/assembly-dag.ts` *(new)*
  - `packages/assembly/src/mass-properties.ts` *(new)*
  - `packages/assembly/src/bom.ts` *(new)*
  - `packages/assembly/src/assembly-benchmark.ts` *(new)*
  - `packages/interchange/src/3d/xcaf-assembly.ts` *(new)*
  - `packages/assembly/tests/m5-1-*.test.ts`
  - `packages/interchange/tests/3d/m5-1-xcaf-assembly.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 4 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/assembly/src/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/3d/index.ts` *(Coordinator wires barrel re-exports in `chore/wave-4-close`; tests import directly from new module paths)*
  - `packages/assembly/src/{se3,mate-residuals}.ts`, `packages/assembly/package.json`
  - `packages/interchange/src/2d/**`, `packages/interchange/src/3d/{cax-if-postprocessor,mesh-watertight,setup-sheet,shrink-presets,step-roundtrip,stl-exporter,threemf-exporter,zip-writer}.ts`, `packages/interchange/package.json`
  - `packages/kernel/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, deliver the complete headless `M5.1` Assemblies Core and XCAF STEP AP242 hierarchy pipeline across `@sjcad/assembly` and `@sjcad/interchange` — shipping immutable multi-level assembly DAG traversal, `locateShape()` O(1) instancing, deterministic BOM extraction, exact parallel-axis mass/CoM/inertia rollups (`A-06 <= 1e-6`), multi-level XCAF STEP AP242 round-trip (`A-07 <= 1e-6 mm`), both registered ADR `007` spikes, and the 500-part real instanced assembly benchmark (`P-12 <= 2.5 GB`, `P-14 <= 20 s / <= 60 s`, `A-04` report-only `DECLARED-GAP`, `P-13 = 0` leaks) unblocking **`MG-5`** (Voron 2.4).

## Technical Specification

1. **Immutable Assembly Document Schema & Cycle-Safe DAG Engine (`packages/assembly/src/{assembly-schema,assembly-dag}.ts`):**
   - Define immutable `AssemblyDocument`, `PartDefinition` (`id`, `name`, `partNumber`, `material: MaterialSpec` with `densityGPerCm3` & optional `colorSrgb`), `AssemblyNode` (`id`, `name`, `children: readonly ComponentInstance[]`), `ComponentInstance` (`id`, `name`, `targetKind: 'part' | 'subassembly'`, `targetId`, `transform: SE3Transform`, `grounded`, `suppressed`, `visible`, optional `colorOverrideSrgb`), `FlattenedPartInstance` (`instancePath`, `leafInstanceId`, `partDefinitionId`, `name`, `worldTransform: SE3Transform`, `worldMatrix3x4: AffineMatrix3x4`, `colorSrgb`), and structured `AssemblyDagError` (`'CYCLE_DETECTED' | 'MISSING_REFERENCE' | 'INVALID_TRANSFORM' | 'INVALID_MATERIAL'`).
   - Implement pure conversions `se3ToAffineMatrix3x4(t)` and `affineMatrix3x4ToSE3(m)` (verifying orthonormal `det(R) = +1` within `1e-9`) plus `rotationMatrixToEulerXYZ(R)` (matching verified `xcafAddComponent` `rotZ * rotY * rotX` order with singularity-safe handling at `|R[6]| -> 1`).
   - Implement deterministic DFS DAG validator (`validateAssemblyDocument`) rejecting cycles (including self-references and diamond-safe distinction: **reused subassemblies are valid DAG sharing, NOT cycles!**), missing part/subassembly IDs, and non-finite transforms.
   - Implement `flattenAssemblyInstances(doc, options?)` returning ordered `FlattenedPartInstance[]` composing `SE3Transform` down arbitrary nesting depths (`root -> subassembly -> sub-subassembly -> part`) while honoring `suppressed` / `visible` flags, plus O(1) kernel instancing helper `instantiateAssemblyShapes(kernel, doc, prototypeShapes)` calling `kernel.locateShape(protoShapeId, inst.worldMatrix3x4)` inside a clean handle tracker with guaranteed `releaseAll()` (`P-13 = 0`).

2. **Exact Parallel-Axis Mass Properties & Deterministic BOM (`packages/assembly/src/{mass-properties,bom}.ts`):**
   - Implement `computePartMassProperties(kernel, shapeId, material)` using `kernel.getVolume`, `kernel.getSurfaceArea`, `kernel.getCenterOfMass`, `kernel.getInertia` (`densityGPerCm3 * 1e-3` g/mm³, exact symmetric 3×3 inertia tensor in `g·mm²`).
   - Implement `computeAssemblyMassProperties(doc, partPropsById)` applying exact rigid rotation and parallel-axis theorem (`R3` §4.6):
     - $M_k = \rho_k V_k$, $\mathbf{c}_{W,k} = R_k \mathbf{c}_{L,k} + \mathbf{p}_k$, $\mathbf{c}_{\text{asm}} = \frac{\sum M_k \mathbf{c}_{W,k}}{\sum M_k}$
     - $I_{\text{asm}} = \sum_k \left[\rho_k R_k I_{\text{geom},k} R_k^T + M_k \left(\|\mathbf{d}_k\|^2 I_3 - \mathbf{d}_k \mathbf{d}_k^T\right)\right]$ where $\mathbf{d}_k = \mathbf{c}_{W,k} - \mathbf{c}_{\text{asm}}$
     - Cache per-`PartDefinitionId` geometry queries so 500 instances of 10 unique parts query OCCT `getVolume`/`getCenterOfMass`/`getInertia` **only 10 times**, not 500!
   - Implement `extractAssemblyBom(doc, partMetricsById, options?)` aggregating active (non-suppressed) leaf occurrences across arbitrary subassembly nesting depths by `partDefinitionId`, sorted deterministically (`partNumber`, then `name`, then `partDefinitionId`), computing exact `quantity`, `unitMassGrams`, `totalMassGrams`, and `boundingBoxMm` (`A-07`).

3. **Multi-Level XCAF STEP AP242 Hierarchy Round-Trip (`packages/interchange/src/3d/xcaf-assembly.ts`):**
   - **Important Boundary Guard:** Keep `@sjcad/interchange` acyclic — **NEVER import `@sjcad/assembly` inside `packages/interchange/**`!** Define a clean structural `AssemblyXcafExportTree` / `AssemblyXcafNode` input contract in `xcaf-assembly.ts` (reusing `BRepKernel` & `AffineMatrix3x4` from `@sjcad/kernel` only) that `@sjcad/assembly` and tests satisfy structurally.
   - Implement `exportAssemblyToXcafStep(kernel, tree, options?)` converting `AffineMatrix3x4` placements to `XcafLocation` (`rotZ * rotY * rotX` Euler verified by Spike #1) and invoking `kernel.exportXcafStep(nodes, { schema: options?.schema ?? 'AP242' })` with `K-08` byte determinism and `auditStepSyntax(..., 'AP242')` validation.
   - Implement `importAssemblyFromXcafStep(kernel, stepText)` walking `kernel.importXcafStep(stepText)`, composing hierarchical `AffineMatrix3x4` locations down to every leaf instance, extracting exact leaf names, sRGB colors, world placements, and reconstructed BOM quantities, with `try/finally` handle release helpers guaranteeing **`P-13 = 0` leaks**.
   - Implement `verifyXcafAssemblyRoundTrip(kernel, tree, options?)` comparing exported vs. re-imported instance count, BOM quantities, leaf names, sRGB colors (`<= 1e-3`), and world placement matrix/translation error (`<= 1e-6 mm`, `A-07`).

4. **Registered ADR `007` Pre-`M5.1` Spikes & 500-Part Real Instanced Benchmark (`packages/assembly/src/assembly-benchmark.ts` & tests):**
   - **ADR `007` Spike #1 (Empirical `XCAFDocument.addChild` Euler Convention):** Create an XCAF child with nontrivial 3-axis rotation `(rx = 0.3, ry = 0.5, rz = 0.7)` and translation `(12.5, -7.25, 4.0)`, round-trip via `exportXcafStep` -> `importXcafStep`, and verify `getLocation()` matches `R = Rz(rz) * Ry(ry) * Rx(rx)` to `<= 1e-12` (including gimbal-adjacent `ry = ±π/2` recovery!). Record exact verified convention in your handoff report.
   - **ADR `007` Spike #2 (`booleanOp(Common)` on `locateShape()` Shapes):** Verify in Vitest that `kernel.booleanIntersect(locatedA, [locatedB], 0)` on two `locateShape()` instances sharing one prototype box produces exact analytical overlap volume (`<= 1e-6 mm³`), matches deep `transformShape()` identically, does **not** mutate the shared prototype solid's volume/centroid/bounds, and releases with `P-13 = 0` leaks.
   - **500-Part Real Instanced Assembly Benchmark (`packages/assembly/src/assembly-benchmark.ts`):**
     - Build a realistic Voron-class (`MG-5`) multi-level 500-instance assembly (`>= 10` distinct OCCT solid prototypes across nested subassemblies: frame extrusions, corner brackets, gantry rails, pulley/idler wheels, spacers, fasteners) placed via `locateShape()` O(1) instancing.
     - Export an async dynamic benchmark entrypoint **`runM51AssemblyBenchmarks(): Promise<readonly MetricResult[]>`** (wired into `packages/kernel/scripts/run-benchmarks.mjs` by Coordinator during `chore/wave-4-close` so `compareBenchmarkRegression` tracks real dynamic measurements rather than hardcoded ceilings!) returning exact real measured `MetricResult` entries for:
       1. **`P-12`** (`unit: 'GB'`, `value: peakHeapGb` measured via `kernel.getWasmHeapBytes() / 1024 ** 3`, `pass: peakHeapGb <= 2.5`),
       2. **`P-14`** (`unit: 'ms'`, `value: Math.max(exportMs, importMs)` measured via `performance.now()` on real 500-part STEP AP242 export + import, `pass: exportMs <= 20_000 && importMs <= 60_000`, with `notes` recording exact `exportMs`, `importMs`, and STEP byte size), and
       3. **`A-04`** (`unit: 'count'`, `value: 2000`, `pass: true` report-only `DECLARED-GAP` telemetry on real 2,000-instance DAG + `located()` heap & build time, never fabricating 10,000-part pass).
     - Guarantee `kernel.getActiveShapeCount() === 0 && kernel.getWasmShapeCount() === 0` (`P-13`) on every benchmark and test teardown!

5. **CI-Safe Vitest Suites & Auto-Ingested `verify` Gates (`packages/assembly/tests/m5-1-*.test.ts` & `packages/interchange/tests/3d/m5-1-xcaf-assembly.test.ts`):**
   - Emit leading-ID + `[value=<num>]` Vitest test titles **ONLY for deterministic `verify` gates (`A-06`, `A-07`)** (do NOT put hardcoded `[value=...]` titles or desktop wall-clock `<= 20_000 ms` assertions on timed/memory `bench` metrics `P-12`/`P-14` inside Vitest, which runs on slow CI runners and would defeat `compareBenchmarkRegression`!):
     - `A-06: parallel-axis assembly mass, CoM, and 3x3 inertia tensor rollup vs closed form [value=<bound>]` (`<= 1e-6`, testing rotated + translated offset cylinders/boxes across multi-level subassemblies & suppressed exclusion).
     - `A-07: BOM quantities and multi-level XCAF STEP AP242 hierarchy round-trip (names, colors, placements) [value=<bound>]` (`<= 1e-6 mm`, plus `K-08` byte determinism across 2 runs).
   - Add a CI-safe functional test in `m5-1-benchmark.test.ts` (with explicit `{ timeout: 30_000 }` and zero leading `P-12`/`P-14` metric ID in the title) verifying the 500-part assembly builds via `locateShape()`, stays under `2.5 GB` WASM linear heap (`getWasmHeapBytes()`), executes `runM51AssemblyBenchmarks()` returning valid finite `P-12`/`P-14`/`A-04` `MetricResult` entries, and leaves `P-13 = 0` leaks.
   - Include edge/trap unit tests: cyclic subassembly reference (`CYCLE_DETECTED`), diamond-shared valid subassembly (`PASS` with exact summed BOM quantity), missing part reference (`MISSING_REFERENCE`), singular/non-orthonormal matrix (`INVALID_TRANSFORM`), zero/negative density (`INVALID_MATERIAL`), and `P-13` `0` leaks on error paths.

## Non-Goals
- Do not modify `packages/kernel/**`, `packages/app/**`, `packages/assembly/src/{index,se3,mate-residuals}.ts`, or `packages/interchange/src/{index,3d/index}.ts`.
- Do not import `@sjcad/assembly` inside `packages/interchange/**` (keep dependency graph strictly acyclic!).
- Do not implement `M5.2` 3D mate solver UI or full `A-01`/`A-05`/`P-15` interference sweeps (those belong to Wave 5 `M5.2`; only Spike #2's targeted `located()` `Common` check belongs here).
- Do not add external npm dependencies to `packages/assembly/package.json` or `packages/interchange/package.json`.

## Verification Protocol
- Run full headless checks and confirm zero forbidden edits:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `packages/kernel/tests/boundaries.test.ts` (`5/5`), all existing `@sjcad/assembly` (`se3`, `mate-residuals`) & `@sjcad/interchange` tests, and all new `m5-1-*.test.ts` suites pass with `0` failures, `0` skipped tests, and `P-13 = 0` leaks.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-4-track-b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, explicitly documenting empirical ADR `007` Spike #1 & Spike #2 results and measured 500-part `P-12`/`P-14` & 2,000-part `A-04` timings/heap.
- **70% Context Ceiling:** If approaching ~70% context before completion, commit compiling WIP cleanly on `feat/wave-4-track-b`, write your session handoff report, and exit cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `m5-1-*.test.ts` emits and passes `A-06` (`<= 1e-6`), `A-07` (`<= 1e-6 mm` + exact BOM + names/colors + `K-08` determinism), and both ADR `007` Spikes #1–#2; dynamic `runM51AssemblyBenchmarks()` returns real measured `MetricResult` entries passing desktop `P-12` (`<= 2.5 GB` via `getWasmHeapBytes()`), `P-14` (`<= 20 s` export / `<= 60 s` import), and `A-04` (`2000` report-only), with CI-safe unit coverage and `P-13 = 0` JS/WASM leaks.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/assembly` and `@sjcad/interchange` remain 100% headless (`boundaries.test.ts` `5/5` PASS) with zero `@sjcad/assembly` imports inside `packages/interchange/**`, zero external npm deps, shared barrels (`src/index.ts`, `src/3d/index.ts`) and `packages/kernel/**` untouched, and `git diff --name-only main..HEAD` touches exclusively Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Cyclic subassembly graphs (`CYCLE_DETECTED`), diamond-shared valid subassemblies (accepted with summed BOM quantities), suppressed components (excluded from mass/BOM), non-orthonormal/singular matrices (`INVALID_TRANSFORM`), negative density (`INVALID_MATERIAL`), and corrupt/empty XCAF STEP inputs throw structured errors without mutating shared prototypes or leaking any WASM shape handles (`P-13 = 0`).
