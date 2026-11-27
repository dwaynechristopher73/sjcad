# Wave 5 — Track A (`M5.2-MATES`): Full 19-Mate Active-Set `SE(3)` Solver (`A-01`/`A-02`) & Exact 3-Stage B-Rep Interference Engine (`A-05`/`P-15`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`/`rad`, right-handed Z-up, 3 precision profiles `horology`/`machining`/`leather`, strict headless separation — zero Three.js/DOM/browser-storage/`occt-wasm` imports in `@sjcad/assembly`)
- `docs/research/R8-m5-2-mates-m5-3-sheet-metal-hlr.md` (§3.1–§3.2 exact TypeScript contracts, §4.1.1 all 19 mate residuals & analytic Jacobians, §4.1.2 connected-component LM + active-set KKT `limits` + multi-turn angle unwrapping + QR/SVD conflict/redundant diagnostics, §4.1.3 3-stage SAP + `locateShape` + `getMinimumDistance` + `measureOverlapVolume` pipeline, §5 `A-01`/`A-02`/`A-05`/`P-15`/`MG-2` oracles)
- `docs/analysis/A1-wave-5-compute-bundle-and-shop-readiness.md` (§2.5 `P-15` 500-part SAP broad-phase pruning, `buildVoronClassAssemblyFixture(500)` `24 mm` pitch diagnostic, single-worker `PTHREAD_POOL_SIZE <= 6` rule, per-pair arena release discipline)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md`, and `docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`
- Existing verified seams on `main` (after `chore/wave-5-seam-prep`):
  - `packages/assembly/src/se3.ts` *(read-only)*: `SE3Transform`, `expSO3`, `logSO3`, `leftJacobianInverseSO3`, `expSE3`, `logSE3`, `composeSE3`, `invertSE3`, `transformPointSE3`, `transformVectorSE3`, `orthonormalizeSO3`, `verifyJacobianSE3`
  - `packages/assembly/src/mate-residuals.ts` *(read-only reference for existing 10 mates, `MateLocalFrame`, `MateAxisAlignment`, `MateSolveResult`, `addPointDotGrad`/`addVecDotGrad` conventions)*
  - `packages/assembly/src/assembly-schema.ts`, `packages/assembly/src/assembly-dag.ts`, `packages/assembly/src/assembly-benchmark.ts` *(read-only `buildVoronClassAssemblyFixture` reference)*
  - `packages/kernel/src/port/brep-kernel.ts` *(read-only)*: `locateShape`, `getBoundingBox`, `getMinimumDistance`, `measureOverlapVolume`, `getWasmHeapBytes`, `releaseShape`, `getActiveShapeCount`, `getWasmShapeCount`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-5-track-a` (Swarm `workspace: "share"` or `../sjcad-wave-5-track-a`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-a.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/assembly/src/mate-schema.ts` *(new)*
  - `packages/assembly/src/mate-solver.ts` *(new)*
  - `packages/assembly/src/interference.ts` *(new)*
  - `packages/assembly/src/interference-benchmark.ts` *(new)*
  - `packages/assembly/src/assembly-schema.ts` *(additive optional `mates` on `AssemblyNode` + deterministic JSON serialization helpers)*
  - `packages/assembly/src/assembly-dag.ts` *(additive `applySolvedPosesToAssembly`)*
  - `packages/assembly/tests/m5-2-*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks B/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/assembly/src/index.ts` *(Coordinator wires re-exports in `chore/wave-5-close`; tests import directly from new module paths)*
  - `packages/assembly/src/{se3,mate-residuals,mass-properties,bom,assembly-benchmark}.ts`, `packages/assembly/package.json`, `packages/assembly/tests/m5-1-*.test.ts`
  - `packages/kernel/**`, `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, deliver the complete headless `M5.2` 3D Mate/Joint Solver and Exact B-Rep Interference Engine inside `@sjcad/assembly` — shipping all 19 `A-01` / `G-07` mate types with projected active-set `limits`, multi-turn angle unwrapping, QR/SVD conflict & redundant diagnostics (`A-02 <= 1e-6 mm` / `1e-6 rad`), exact 3-stage SAP + B-Rep clash/clearance detection (`A-05 <= 1e-5 mm³`, `0` false clashes on tangent contact), and the single-worker 500-part `P-15 <= 10,000 ms` benchmark (`P-12 <= 2.5 GB`, `P-13 = 0`) unblocking **`MG-2` core** (two-stage gear reducer).

## Technical Specification

1. **Unified 19-Mate Schema & Immutable Assembly Integration (`mate-schema.ts`, `assembly-schema.ts`, `assembly-dag.ts`):**
   - Implement the exact `R8` §3.2 contracts: `AssemblyMateKindV2` (all 19 `A-01` / `G-07` kinds: `coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `gear_ratio`, `cam_follower`, `tangent`, `rigid` incl. `lockCurrentOffset`, `planar`, `ball`, `pin_slot`, `limits`, `rack_pinion`, `screw`), `JointLimitsSpec`, `TangentSurfaceSpec`, `CamLiftSegment`, `CamProfileSpec`, `AssemblyMateConstraint`, `MateSolverWarmStartState`, and `MateSolveResultV2`.
   - Extend `AssemblyNode` in `assembly-schema.ts` with backward-compatible optional `readonly mates?: readonly AssemblyMateConstraint[] | undefined` plus deterministic timestamp-free JSON serialize/deserialize helpers (validating `SE3Transform` orthonormality on load).
   - Add immutable `applySolvedPosesToAssembly(doc, solvedPoses): AssemblyDocument` in `assembly-dag.ts` (preserving `F-07` deterministic undo/redo).

2. **Full 19-Mate Connected-Component Active-Set `SE(3)` Solver (`mate-solver.ts`):**
   - Implement exact right-perturbation residuals and analytic Jacobians for all 19 mate kinds per `R8` §4.1.1 (reusing `se3.ts` Lie maps; verifying every kind against `verifyJacobianSE3` to `<= 1e-5`):
     - All 10 existing kinds (including `rigid` with `lockCurrentOffset: true` capturing initial $T_{fA,0}^{-1} T_{fB,0}$ as `'lock'`).
     - `gear_ratio` (unwrapped $\theta_A, \theta_B$ relative to carrier/ground, exact $\hat{\mathbf{u}}_{L,k}^T$ angular Jacobian).
     - `cam_follower` ($C^1$ lift laws: `dwell`, `constant_velocity`, `cycloidal`, `modified_sine`; exact chain-rule Jacobian on $\mathbf{r}_\perp$).
     - `tangent` (all 5 primitive pairs: plane–sphere, plane–cylinder, sphere–sphere, cylinder–cylinder, cylinder–sphere; `'outside'` and `'inside'`).
     - `planar`, `ball`, `pin_slot` (with optional `[slotMinMm, slotMaxMm]` limits), `rack_pinion`, `screw` (`handedness: 1 | -1`, multi-turn unwrapped $\theta_{AB}$), and standalone/inline `limits` (`linear` and `angular`).
   - Implement undirected connected-component decomposition (grounded bodies act as fixed boundary nodes, not component bridges) so an isolated conflict in one subassembly never corrupts another.
   - Implement damped Levenberg-Marquardt converging to **`<= 1e-6 mm` / `<= 1e-6 rad`** (internal target `<= 1e-8`) with pure-TS sparse symmetric `LDL^T`/Cholesky factorization for coupled components with `n_cols >= 24`, continuous multi-turn angle unwrapping via `MateSolverWarmStartState`, and a zero-cycling projected active-set KKT outer loop (max 16 passes with visited-signature `Set`) for `limits`.
   - Implement dimensionless-scaled QR/SVD diagnostics returning exact `remainingDof`, `perBodyRemainingDof`, `redundantMateIds` (when converged with `m > rank(J)`), and deterministic IIS `minimalConflictingMateIds` (when `status === 'conflicting'`).

3. **3-Stage Exact B-Rep Interference & Clearance Engine (`interference.ts`):**
   - Implement `checkAssemblyInterference(kernel, doc, prototypeShapes, options?): InterferenceReport` (`R8` §3.2 & §4.1.3):
     - **Stage 1 (Pure-TS Broad-Phase):** Query `kernel.getBoundingBox(protoId)` once per unique active `PartDefinitionId` (or use `cachedPrototypeBounds`), transform all 8 local AABB corners by `worldTransform` in pure TS, inflate by `pad = Math.max(clearanceLimitMm, brepTol) * 0.5 + 1e-6`, and run X-axis Sweep-and-Prune (`O(N log N + K)`) emitting canonical `(idxA < idxB)` pairs respecting `pairFilter` & `includeHidden`.
     - **Stage 2 (Lazy `locateShape` + `getMinimumDistance` Fast-Reject):** Allocate `kernel.locateShape()` lazily ONLY for instances appearing in `>= 1` candidate pair, stored in a handle-tracked `Map` released in an outer `try/finally` block (`P-13 = 0`). Call `kernel.getMinimumDistance(locA, locB)`: skip `measureOverlapVolume` when `d > brepTol` (record `'clearance_violation'` if `d <= clearanceLimitMm`, update `minClearanceMm`).
     - **Stage 3 (Exact `measureOverlapVolume`):** Only when `d <= brepTol`, invoke `kernel.measureOverlapVolume(locA, locB, volThreshold)` (default threshold from `PrecisionProfile`: `horology = 1e-9`, `machining = 1e-7`, `leather = 1e-5` mm³). Classify `hasOverlap ? 'interference' : 'tangent_contact'`.
   - **Single-Worker Execution Rule (`A1` §2.5):** Run candidate pairs sequentially inside the single OCCT kernel instance — NEVER spawn nested JS workers.

4. **500-Part `P-15` Benchmark Harness (`interference-benchmark.ts`):**
   - Keep `assembly-benchmark.ts` untouched. Export `buildVoronClashBenchmarkFixture(kernel, partCount = 500)` (clean non-overlapping `30 mm` hardware-bank spacing + **2 explicitly seeded clashes `> 10 mm³` + 10 tangent contacts**).
   - Export async **`runM52InterferenceBenchmarks(): Promise<readonly MetricResult[]>`** (wired into `run-benchmarks.mjs` by Coordinator at Wave 5 close) executing `1 warm-up + 5 measured runs` on `buildVoronClashBenchmarkFixture(kernel, 500)`:
     - Returns dynamic **`P-15`** `MetricResult` (`unit: 'ms'`, `value: medianMs`, `pass: medianMs <= 10_000`, `notes` recording `p95Ms`, broad-phase cull ratio, `exactDistanceEvaluations`, `exactBooleanEvaluations`, peak `getWasmHeapBytes()` `<= 2.5 GB`, and an informational 1-run dense stress timing on the original `482`-candidate `buildVoronClassAssemblyFixture(500)`).
     - Verifies exact detection of both seeded clashes, `0` false clashes across all 10 tangent contacts, and **`P-13 = 0` leaks** (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).

5. **CI-Safe Vitest Suites & Auto-Ingested `verify` Gates (`packages/assembly/tests/m5-2-*.test.ts`):**
   - Emit leading-ID + `[value=<num>]` titles **ONLY for deterministic `verify` gates (`A-01`, `A-02`, `A-05`)** (do NOT put leading `P-15` IDs or desktop wall-clock ceilings inside Vitest):
     - `A-01: all 19 MUST-MATCH assembly mate types (core 11 + G-07 8) verified via Jacobian, convergence, and DOF [value=19]`
     - `A-02: SE(3) Lie-algebra active-set mate solver max residual across linkage, MG-2 two-stage gear reducer, multi-turn screw, rack-pinion, cam-follower, and limits [value=<maxResidual>]` (`<= 1e-6`)
     - `A-05: exact B-Rep interference overlap volume error vs closed form and zero tangent false clashes [value=<maxVolErrMm3>]` (`<= 1e-5`, covering overlapping boxes `200`/`0.1 mm³`, overlapping cylinders `234.90362751 mm³`, planar/cylindrical/spherical tangent contact `0` false clashes, clearance violation with `exactBooleanEvaluations === 0`, and `P-13 = 0`).
   - Add deterministic tests for 10 seeded conflicting/redundant fault fixtures (exact `minimalConflictingMateIds` & `redundantMateIds`), `MG-2` core two-stage gear reducer assembly (input shaft -> pinion -> intermediate gear/pinion -> output gear + housing bearings + fasteners), and a CI-safe `{ timeout: 30_000 }` functional test invoking `runM52InterferenceBenchmarks()` confirming finite `P-15` `MetricResult`, `P-12 <= 2.5 GB`, and `P-13 = 0`.

## Non-Goals
- Do not modify `packages/kernel/**`, `packages/interchange/**`, `packages/app/**`, `packages/assembly/src/{index,se3,mate-residuals,mass-properties,bom,assembly-benchmark}.ts`, or `packages/assembly/package.json`.
- Do not add external npm dependencies or weaken `A-01`, `A-02`, `A-05`, `P-12`, `P-13`, or `P-15` targets.
- Do not build UI PropertyManagers or viewport mate visuals (those queue cleanly into Wave 6 `W6-UI`).

## Verification Protocol
- Run full headless verification + desktop `P-15` measurement and check diff isolation:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  node --input-type=module -e "import { existsSync } from 'node:fs'; import { registerHooks } from 'node:module'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; registerHooks({ resolve(specifier, ctx, next) { if ((specifier.startsWith('./') || specifier.startsWith('../')) && specifier.endsWith('.js') && ctx.parentURL?.startsWith('file://')) { const ts = path.resolve(path.dirname(fileURLToPath(ctx.parentURL)), specifier.slice(0, -3) + '.ts'); if (existsSync(ts)) return { url: pathToFileURL(ts).href, shortCircuit: true }; } return next(specifier, ctx); } }); const m = await import('./packages/assembly/src/interference-benchmark.ts'); console.log(JSON.stringify(await m.runM52InterferenceBenchmarks(), null, 2));"
  git diff --name-only main..HEAD
  ```
- Confirm `boundaries.test.ts` (`5/5`), `P-18` App JS unchanged (`+0 B`, `<= 430,500 B`), `P-13 = 0` leaks, and desktop `P-15 <= 10,000 ms` med.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-5-track-a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md` recording exact measured desktop `P-15` median/p95, peak `getWasmHeapBytes()`, broad-phase cull ratio, and dense `482`-pair stress timing.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors, `0` warnings, `0` skipped); `m5-2-*.test.ts` passes `A-01` (`19/19` mates with analytic Jacobian `<= 1e-5`, convergence, and exact DOF), `A-02` (`<= 1e-6 mm`/`rad` incl. `MG-2` core two-stage gear reducer, multi-turn `10π rad` screw, cycloidal cam-follower, and active-set `limits`), and `A-05` (`<= 1e-5 mm³` overlap error + `0` tangent false clashes); desktop `runM52InterferenceBenchmarks()` passes `P-15 <= 10,000 ms` med, `P-12 <= 2.5 GB`, and `P-13 = 0`.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/assembly` stays 100% headless (`boundaries.test.ts` `5/5` PASS), zero external npm deps, `packages/app/dist/assets/` JS size changes by `+0 B`, shared barrel `packages/assembly/src/index.ts` & Wave 4 files (`se3.ts`, `mate-residuals.ts`, `assembly-benchmark.ts`) remain untouched, and `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Conflicting mate loops (`status === 'conflicting'`) identify exact `minimalConflictingMateIds` without corrupting independent connected components; redundant mates populate `redundantMateIds` cleanly; invalid limit bounds (`min > max`), degenerate zero-radius tangent/cam inputs, or missing prototype shapes throw structured errors without mutating input documents or leaking any WASM shape handles (`P-13 = 0`).
