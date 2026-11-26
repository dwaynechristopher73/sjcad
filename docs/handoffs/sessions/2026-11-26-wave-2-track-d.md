# Session Handoff Report — `2026-11-26-wave-2-track-d`

- **Slice ID & Branch:** `M4.2` / Wave 2 Track D (`feat/wave-2-track-d`, branched from `main` `e2899c9`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `46%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `feat/wave-2-track-d` (see PR head SHA)
- **North Star Alignment Check:** `PASS`

## 1. Completed Deliverables
All files created strictly within Wave 2 Track D's Owned Allowlist (`packages/leather/src/unroll/**`, `packages/leather/tests/unroll/**`, `docs/handoffs/sessions/2026-11-26-wave-2-track-d.md`), with zero modifications to Forbidden Shared Files (`packages/leather/src/index.ts`, `packages/leather/package.json`, `package-lock.json`, `stitch-line.ts`, `hide-library.ts`, `CURRENT-STATE.md`, `SCORECARD.md`, `NEXT-CHAT.md`, etc.):

- **`packages/leather/src/unroll/unroll-schema.ts`** — Immutable `readonly` TypeScript contracts matching R2 §3.3 (`DevelopabilityClass`, `FlattenAlgorithmMode`, `UnrollAlgorithmUsed`, `SquishElasticityPreset`, `SQUISH_ELASTICITY_PRESETS`, `SquishElasticityWeights`, `AnalyticPlaneInput`, `AnalyticCylinderInput`, `AnalyticConeInput`, `RuledSurfaceInput`, `TriangulatedSurfaceMesh`, `UnrolledBoundaryEdge2D`, `UnrollStrainMetrics`, `SurfaceCorrespondenceMap`, `AnalyticInverseDescriptor`, `UnrollResult`, `UnrollError`, `resolveSquishWeights`).
- **`packages/leather/src/unroll/sparse-ldl.ts`** — Self-contained pure-TS `Float64Array`/`Int32Array` sparse SPD solver (`SparseUpperCscBuilder`, George-Liu pseudo-peripheral `computeRcmOrdering`, `permuteSymmetricUpperCsc`, Tim Davis `ldlSymbolic`/`ldlNumeric`/`ldlSolveInPlace`, reusable `factorSparseSpd` pre-factored solver handle, and `solveSparseSpd`).
- **`packages/leather/src/unroll/unroll-math.ts`** — Shared pure-TS vector/frame validation, closed-form orientation-preserving 2×2 signed SVD (`svd2x2Signed`), per-triangle strain telemetry (`computeMeshStrainSummary`), edge error summary, and 3D-to-2D grain projection.
- **`packages/leather/src/unroll/developability.ts`** — Tier 0 scale-invariant dimensionless Gaussian curvature classifier (`classifyDevelopability`, `classifyTriangleMesh`, `DEVELOPABLE_CURVATURE_THRESHOLD = 1e-3`) supporting elementary surfaces (`'exact-analytic'`), ruled surfaces (`K = -det([A', d, d'])^2 / (EG - F^2)^2`), and Meyer et al. mixed-Voronoi angle-defect curvature on triangle meshes with singular-point guards (`EG - F^2 < 1e-10`).
- **`packages/leather/src/unroll/analytic-unroll.ts`** — Tier 1 exact closed-form isometric unrolling (`unrollAnalyticSurface`, `createConeFrustumInput`) for Plane, Cylinder, and Cone/Frustum surfaces with exact `0.0000 mm` analytic length/area preservation, custom trimmed outer/hole loops, deterministic `360°` closed-sleeve `twinEdgeId` seam pairing, and `analyticInverse` metadata.
- **`packages/leather/src/unroll/ruled-unroll.ts`** — Tier 2 developable ruled-strip unrolling (`unrollRuledSurface`) with adaptive sagitta (`<= min(0.005 mm, profile.unrollMaxEdgeErrorMm / 10)`) & chord-vs-arc refinement, shorter-diagonal CCW triangle stripping, exact circle-circle rigid hinge propagation (`~1e-12 mm` per-triangle edge fidelity), barycentric trimmed boundary/hole mapping, and closed-sleeve twin seam pairing.
- **`packages/leather/src/unroll/squish-solver.ts`** — Tier 3 doubly-curved `Squish` flattening (`squishSurface`): manifold & Euler characteristic validation, explicit `seamEdges` & optional `autoCutSeams` Dijkstra seam/dart slicing via vertex-fan duplication, Stage 1 LSCM conformal initializer, Stage 2 Local-Global Asymmetric ARAP across all 5 ADR 006 presets (`rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`) + `custom` with pre-factored invariant cotangent Laplacian (`factorSparseSpd`) and anti-collapse singular value floor (`0.25`).
- **`packages/leather/src/unroll/hide-flatten-preset.ts`** — `OR-13` hide-to-flatten preset hook (`resolveHideFlattenPreset`, `validateStrainAgainstHidePreset`) reading `../hide-library.js` (read-only), mapping `veg-tan`/`veg-retan` -> `'leather-vegtan'`, and strictly preserving `undefined` on unmeasured stretch/wet-molding limits (Zero-Fabrication Rule).
- **`packages/leather/src/unroll/squish-back.ts`** — Barycentric `SquishBack` 2D-to-3D (`squishBackPoint`, `squishBackCurve` with triangle-edge curve splitting & analytic fast path) and 3D-to-2D (`project3DPointToFlat`) mapping with cached 2D uniform-grid spatial indexing and out-of-domain error/clamp diagnostics.
- **`packages/leather/src/unroll/index.ts`** — Unified `unrollSurface` 3-tier dispatcher + subpath barrel.
- **`packages/leather/tests/unroll/`** — 4 new Vitest suites (`16` tests, all PASS):
  - `sparse-ldl.test.ts` (2 tests)
  - `unroll-analytic-ruled.test.ts` (`U-03`, 6 tests)
  - `squish-and-presets.test.ts` (`U-04`, `U-05`, `OR-13`, 4 tests)
  - `squish-back-and-errors.test.ts` (`U-06` + failure-mode guards, 4 tests)

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (Mandatory Headless Gate — Executed & Verified):**
  - `npm run typecheck`: `PASS` (all 7 workspaces / 18 tsconfigs)
  - `npm run lint`: `PASS` (`eslint . --max-warnings=0`, 0 errors, 0 warnings)
  - `npm run test:unit`: `PASS` (**71 test files, 435 passed, 0 failed, 0 skipped** across all 7 workspaces: `@sjcad/kernel` `206`, `@sjcad/interchange` `37`, `@sjcad/leather` `29`, `@sjcad/horology` `14`, `@sjcad/assembly` `12`, `@sjcad/cam` `3`, `@sjcad/app` `134`; `packages/kernel/tests/boundaries.test.ts` `5/5` PASS)
  - `npm run build`: `PASS` (Vite production build succeeded in `2.96s`)
  - `npm run check:bundle`: `PASS` (`P-18`: App JS `0.265 MB` / `0.500 MB`, Kernel WASM `4.739 MB` / `5.000 MB`)
  - `npm run test:e2e`: `N/A` (Track D is `kernel-only`; no `packages/app/**` edits)
  - WASM Handle Leak Check (`getActiveShapeCount() === 0`): `PASS` (preserved across `@sjcad/kernel` suite; `@sjcad/leather` is 100% pure TS with zero `occt-wasm` imports)
- **Layer 2 (Live Browser Playtest — UI-Touching Slices):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR CI run upon push (`gh pr create` targeting `main`)

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **ADRs Referenced:** ADR `006` (§2 3-tier unrolling & 5 `Squish` presets), ADR `011` (`U-03` `BEAT`, `U-04`, `U-05`, `U-06`), ADR `012` (Wave 2 disjoint ownership), ADR `013` (test-strength gates), `OWNER-INPUTS.md` (§3.1, §5.1 `LG-4`, §7 `OR-13`).
- **Exact Cone Frustum Frame Handedness:** When `bottomRadiusMm > topRadiusMm` in `createConeFrustumInput`, the frame sets `yAxis = [0, -1, 0]` paired with `zAxis = [0, 0, -1]` so `(xAxis, yAxis, zAxis)` remains strictly right-handed (`x × y = z`).
- **ADR `011` Metric Verification Summary:**
  - **`U-03` (`BEAT`):** Analytic plane, `180°`/`360°` cylinder (`R = 25, H = 80 mm`), truncated cone frustum (`R1 = 40, R2 = 20, H = 60 mm`), and obliquely-trimmed non-parallel ruled loft strip + `360°` closed ruled sleeve all satisfy `areaRel <= 1e-6`, `maxBoundaryEdgeErrorMm <= 5e-3 / 2e-2 / 5e-2 mm` across `horology` / `machining` / `leather` profiles, `invertedTriangleCount === 0`, and deterministic twin seam length match `<= 1e-6 mm`.
  - **`U-04` (`MUST-MATCH`):** Symmetric spherical cap (`R = 50 mm, 45°`) and union-jack symmetric hyperbolic saddle (`z = 0.005(x² - y²)`) flatten with `invertedTriangleCount === 0`, radial/mirror symmetry `<= 1e-6`, and complete `Float32Array` per-triangle SVD principal stretch & areal strain telemetry.
  - **`U-05` (`MUST-MATCH`):** All 5 ADR 006 elasticity presets (`rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`) + `custom` verified with `0` inverted triangles and physically ordered stretch/compression bias (`compress-only` suppresses stretch vs `rigid`; `stretch-only` suppresses compression vs `rigid`; `leather-vegtan` resists stretch more than `leather-chrome`).
  - **`U-06` (`MUST-MATCH`):** `SquishBack` 3D -> 2D -> 3D curve round-trip verified `<= 0.05 mm` across analytic cylinder/cone, developable ruled strip, spherical cap, and hyperbolic saddle, plus `OUT_OF_DOMAIN` throw / optional boundary clamping diagnostics.
  - **`OR-13`:** `resolveHideFlattenPreset` and `validateStrainAgainstHidePreset` preserve `undefined` unmeasured stretch/wet-molding limits across all 4 `OWNER_HIDE_LIBRARY` hides and support optional caller-supplied measured overrides.

## 4. Remaining Work
- None for Track D (`M4.2`). Coordinator wires `export * from './unroll/index.js';` in `packages/leather/src/index.ts` during `chore/wave-2-close` after Track E and Track D PRs merge.

## 5. Recommendations for `@planner` / Coordinator
- During `chore/wave-2-close`, re-export `./unroll/index.js` from `packages/leather/src/index.ts` and verify `run-benchmarks.mjs` ingests `U-03`, `U-04`, `U-05`, and `U-06` from `packages/leather/tests/unroll/*.test.ts`.
- In Wave 3 (`M4.1` / `M4-UI`), bridge `BRepKernel` face tessellation / `surfaceData` directly into `unrollSurface` and `squishBackCurve` for live 3D-to-2D flat pattern preview and `LG-4` molded holster workflows.
