# Wave 2 — Track D (`M4.2`): 3-Tier 3D-to-2D Unrolling & Flattening Engine (`@sjcad/leather`)

## Context

Read these files in parallel before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: Leathercraft vertical, canonical IEEE-754 `mm` right-handed Z-up, 3 precision profiles)
- `docs/decisions/006-surfacing-and-leathercraft.md` (§2: 3-tier deterministic unrolling & flattening architecture, 5 `Squish` elasticity presets)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `U-03` `BEAT`, `U-04` `MUST-MATCH`, `U-05` `MUST-MATCH`, `U-06` `MUST-MATCH`)
- `docs/research/R2-leathercraft-and-surfacing.md` (§3.3 unroll/strain/correspondence schemas, §4.2 Gaussian curvature classifier, §4.3 analytic + ruled hinge unrolling, §4.4 LSCM + asymmetric ARAP `Squish`, §5.1 golden tests)
- `docs/architecture/OWNER-INPUTS.md` (§3.1 unmeasured hide stretch limits, §5.1 `LG-4`, §7 `OR-13`) & `docs/architecture/REFERENCE-SPECS.md` (§3.5 molded leather holsters)
- `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md` (Wave 2 disjoint ownership & merge contract)
- Existing codebase seams (read-only):
  - `packages/kernel/src/precision/precision-profile.ts` (`PRECISION_PROFILES`, `getPrecisionProfile`, `unrollMaxEdgeErrorMm`: `5e-3` horology / `2e-2` machining / `5e-2` leather)
  - `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` (reference Tim Davis `LDL^T` + George-Liu RCM implementation — **note:** this module is NOT exported from `@sjcad/kernel` and `packages/kernel` is read-only for Track D, so implement a self-contained pure-TS sparse `LDL^T` + RCM solver inside `packages/leather/src/unroll/`)
  - `packages/leather/src/hide-library.ts` (`HideMaterialProfile`, `OWNER_HIDE_LIBRARY`, `getHideMaterialById` — unmeasured stretch fields are `undefined`)
  - `packages/leather/src/stitch-line.ts` (`LeatherMathError`, `Point2D`)
  - `packages/kernel/tests/boundaries.test.ts` (headless package boundary rules)

### Verified Codebase Constraints
- `tsconfig.base.json` enforces `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`, and ESM `.js` extensions on relative imports.
- `@sjcad/leather` depends only on `@sjcad/kernel` (which exports `Vec2`, `Vec3`, `getPrecisionProfile`, `PRECISION_PROFILES`, `PrecisionProfile`, `PrecisionProfileId`). Zero `occt-wasm`, `three`, DOM, or `@sjcad/app` imports are permitted (`boundaries.test.ts` enforces this).
- Track D is `kernel-only` (`Layer 2: N/A`).

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-2-track-d` (inside Swarm `workspace: "share"` or isolated worktree `../sjcad-wave-2-track-d`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/leather/src/unroll/**` (include subpath barrel `packages/leather/src/unroll/index.ts`)
  - `packages/leather/tests/unroll/**`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-d.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 2 tracks — never modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts` and `packages/leather/src/index.ts` *(Coordinator wires root re-exports in `chore/wave-2-close`; Track D tests import from `../../src/unroll/index.js`)*
  - `packages/leather/package.json`, `package-lock.json`, root `package.json` *(zero package.json or external npm dependency edits)*
  - `packages/leather/src/stitch-line.ts`, `packages/leather/src/hide-library.ts` *(read-only inputs)*
  - `packages/leather/src/patterns/**`, `packages/leather/src/nesting/**`, `packages/leather/tests/patterns/**`, `packages/leather/tests/nesting/**` *(owned by Track E)*
  - `packages/kernel/**`, `packages/interchange/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`, `docs/handson/**`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal

Based on the architecture, verified codebase seams, and ownership boundaries above, implement the complete headless 3-tier 3D-to-2D surface unrolling, doubly-curved `Squish` flattening, strain telemetry, `OR-13` hide flatten preset hook, and barycentric `SquishBack` engine inside `packages/leather/src/unroll/`, satisfying ADR `011` gates `U-03` (`BEAT`), `U-04` (`MUST-MATCH`), `U-05` (`MUST-MATCH`), and `U-06` (`MUST-MATCH`), and unblocking golden project `LG-4`.

## Technical Specification

### 1. Core Data Contracts & Subpath Barrel (`packages/leather/src/unroll/unroll-schema.ts`, `index.ts`)
- Implement immutable `readonly` TypeScript contracts matching R2 §3.3 (adapted cleanly to pure-math headless inputs without requiring `occt-wasm` handles):
  - `DevelopabilityClass`: `'exact-analytic' | 'developable-ruled' | 'doubly-curved'`
  - `FlattenAlgorithmMode`: `'auto' | 'unroll-exact' | 'squish-lscm-arap'`
  - `SquishElasticityPreset`: `'rigid' | 'leather-vegtan' | 'leather-chrome' | 'stretch-only' | 'compress-only' | 'custom'`
  - `SquishElasticityWeights`: `interiorStretchWeight`, `interiorCompressWeight`, `boundaryStretchWeight`, `boundaryCompressWeight`, `maxIterations`, `convergenceDeltaMm`
  - Analytic & discrete surface inputs: `AnalyticPlaneInput`, `AnalyticCylinderInput`, `AnalyticConeInput`, `RuledSurfaceInput` (parametric ruling pair or sampled stations/cross-sections with optional trimmed outer/hole loops), and `TriangulatedSurfaceMesh` (`vertices3D: Float64Array`, `triangles: Uint32Array`, optional `boundaryEdges`, `seamEdges`, `grainDirection3D`).
  - `UnrolledBoundaryEdge2D` (per-edge report: `edgeId`, `points`, `length3DMm`, `length2DMm`, `lengthErrorMm`, `lengthErrorPct`, `isSeamCut`, `twinEdgeId`), `UnrollStrainMetrics` (per-triangle `Float32Array` arrays `perTriangleMaxStretch`, `perTriangleMinStretch`, `perTriangleArealStrain`, aggregate percentages, `invertedTriangleCount`), `SurfaceCorrespondenceMap` (`vertices3D`, `vertices2D`, `triangles`, `seamVertexPairs`), and `UnrollResult`.
  - Structured error class (`UnrollError extends RangeError` with explicit `code`, e.g. `'INVALID_SURFACE' | 'DEGENERATE_MESH' | 'NON_MANIFOLD_TOPOLOGY' | 'CONVERGENCE_FAILED' | 'OUT_OF_DOMAIN' | 'INVALID_WEIGHTS'`) so degenerate or out-of-range inputs fail cleanly instead of producing silent `NaN`.

### 2. Tier 0 — Dimensionless Developability Classifier (`packages/leather/src/unroll/developability.ts`)
- Compute scale-invariant dimensionless Gaussian curvature $\tilde{K}_{\max} = \max |K| \cdot \text{Area}$ (using analytic formulas for elementary/parametric surfaces and discrete angle-defect Gaussian curvature $K_i = (2\pi - \sum \theta_{ij}) / A_{\text{mixed}, i}$ on interior vertices of triangle meshes).
- Classification rule (ADR `006` §2 & R2 §4.2):
  - Elementary `plane`, `cylinder`, or `cone` $\implies$ `'exact-analytic'` ($\tilde{K}_{\max} = 0$).
  - General ruled/discrete patch with $\tilde{K}_{\max} < 10^{-3}$ $\implies$ `'developable-ruled'`.
  - Otherwise $\implies$ `'doubly-curved'` (route to `Squish`).
- Guard against singular points ($EG - F^2 < 10^{-10}$, zero-area triangles, or cone apex degeneracy) with explicit diagnostics or clean planar fallback.

### 3. Tier 1 — Exact Analytic Unrolling (`packages/leather/src/unroll/analytic-unroll.ts` — `U-03`)
- Closed-form IEEE-754 `Float64` isometric maps preserving exact lengths (`0.0000 mm` analytic error, `areaDeltaPct <= 1e-6%`, `maxBoundaryEdgeErrorMm <= 1e-6 mm`):
  - **Plane** $(\mathbf{p}_0, \mathbf{e}_x, \mathbf{e}_y)$: orthogonal frame projection.
  - **Cylinder** ($R$, frame, $u \in [u_{\min}, u_{\max}]$, $v \in [v_{\min}, v_{\max}]$): $\Phi(u, v) = (R(u - u_{\min}),\; v - v_{\min})$.
  - **Cone / Frustum** ($R_0$ at $v=0$, semi-angle $\alpha \in (0, \pi/2)$, apex distance $\rho(v) = R_0 / \sin\alpha + v$): $\Phi(u, v) = (\rho(v)\cos((u - u_{\min})\sin\alpha),\; \rho(v)\sin((u - u_{\min})\sin\alpha))$.
- Map outer boundary loops and interior holes directly through $\Phi$ and emit a valid `SurfaceCorrespondenceMap` (for `SquishBack`) plus deterministic seam-cut `twinEdgeId` pairing (`|L_a - L_b| <= 1e-6 mm`) for closed `360°` cylinders and cones.

### 4. Tier 2 — Developable Ruled-Strip Hinge Unfolding (`packages/leather/src/unroll/ruled-unroll.ts` — `U-03` `BEAT`)
- Discretize ruled surfaces (two rail curves / ruling generators) adaptively so chord sagitta satisfies $\delta_{\text{chord}} \le \min(0.005\text{ mm},\; \text{profile.unrollMaxEdgeErrorMm} / 10)$ using `getPrecisionProfile(profileId)`.
- Split each ruling quad along its shorter diagonal into a manifold triangle strip, cut closed sleeves deterministically along the seam edge (recording paired `twinEdgeId`s), and unfold rigidly across the spanning dual tree using exact circle-circle hinge placement (`~1e-12 mm` per-triangle edge fidelity).
- Map trimmed outer boundaries and interior holes via barycentric coordinates inside their enclosing strip triangles.
- **Per-Edge Error Report (`U-03` `BEAT`):** Emit `UnrolledBoundaryEdge2D` for every boundary and seam edge with exact `length3DMm`, `length2DMm`, `lengthErrorMm`, `lengthErrorPct`, proving `areaRel <= 1e-6` and `maxBoundaryEdgeErrorMm <= 5e-3 / 2e-2 / 5e-2 mm` across `horology` / `machining` / `leather` profiles.

### 5. Pure-TS Sparse `LDL^T` + RCM Solver (`packages/leather/src/unroll/sparse-ldl.ts`)
- Implement a self-contained, zero-dependency `Float64Array` / `Int32Array` sparse SPD solver (CSR/upper-triangle CSC construction, George-Liu Reverse Cuthill-McKee ordering, Tim Davis `ldlSymbolic`, `ldlNumeric`, `ldlSolveInPlace`, and reusable pre-factored solver handle so ARAP factors the invariant cotangent Laplacian **once** and runs $O(\text{nnz}(L))$ back-substitutions per iteration).
- Why self-contained: `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` is internal to `@sjcad/kernel` and not exported; keeping the solver local inside `packages/leather/src/unroll/` guarantees clean package isolation and zero Wave 2 merge conflicts.

### 6. Tier 3 — Doubly-Curved `Squish` Flattening (`packages/leather/src/unroll/squish-solver.ts` — `U-04`, `U-05`, `OR-13`)
- **Disk-Topology Conditioning:** Verify Euler characteristic $\chi = V - E + F = 1 - h$; slice closed surfaces ($\chi = 2$) or high-curvature caps along explicit user `seamEdges` or auto-dart Dijkstra shortest paths from peak-$|K|$ vertices to the nearest boundary, duplicating cut vertices and recording `seamVertexPairs`.
- **Stage 1 — LSCM Conformal Seed (Levy et al.):** Build the discrete conformal energy matrix over local orthonormal triangle frames, pin two maximally distant boundary vertices at $(0, 0)$ and $(\|\mathbf{P}_1 - \mathbf{P}_0\|_3, 0)$, solve via sparse `LDL^T`, and normalize global area by $\sqrt{\sum A_{3D} / \sum A_{2D}}$.
- **Stage 2 — Local-Global Asymmetric ARAP:**
  - Per-triangle exact analytic 2×2 SVD of Jacobian $J_t = U_t \operatorname{diag}(\sigma_1, \sigma_2) V_t^T$ with orientation-preserving rotation convention ($\det U_t = \det V_t = +1$, allowing signed $\sigma_2 < 0$ to detect inverted triangles).
  - Target linear map $L_t = U_t \operatorname{diag}(\hat{\sigma}_1, \hat{\sigma}_2) V_t^T$ implementing all **5 ADR 006 presets (`U-05`)** plus `'custom'`:
    - `'rigid'` ($\hat{\sigma}_m = 1$),
    - `'leather-vegtan'` ($w_s = 4.0, w_c = 1.0$, boundary $6.0 / 2.0$),
    - `'leather-chrome'` (higher stretch allowance than veg-tan, e.g. $w_s = 1.5, w_c = 2.0$, boundary $2.5 / 3.0$),
    - `'stretch-only'` ($\hat{\sigma}_m = \max(\sigma_m, 1.0)$),
    - `'compress-only'` ($\hat{\sigma}_m = \min(\sigma_m, 1.0)$),
    - Asymmetric weighted blend per R2 §4.4 with anti-collapse floor $\hat{\sigma}_m \ge 0.25$.
  - Global step: pre-factor cotangent Laplacian $L_{\text{cot}}$ once (cotangent weights clamped $\ge 10^{-4}$ for SPD stability, scaled on boundary edges), pin one vertex, iterate until $\max_i \|\Delta \mathbf{x}_i\|_2 < 10^{-4}\text{ mm}$ or `maxIterations`.
  - Guarantee `invertedTriangleCount === 0` ($\det(J_t) > 0\;\forall t$), radial/mirror symmetry `<= 1e-6` on symmetric spherical caps and saddles (`U-04`), and emit full per-triangle SVD principal stretch (`sigma1 - 1`, `sigma2 - 1`) and areal strain (`sigma1 * sigma2 - 1`) telemetry.
- **`OR-13` Hide Flatten Preset Hook (`hide-flatten-preset.ts`):**
  - Provide `resolveHideFlattenPreset(hideProfile, optionalMeasuredOverrides?)` reading `HideMaterialProfile` from `../hide-library.js` (read-only) to select default ADR 006 elasticity preset (`veg-tan`/`veg-retan` -> `'leather-vegtan'`) and attach optional user/measured directional stretch & wet-molding warning thresholds.
  - **Zero-Fabrication Rule:** Never invent numeric stretch or wet-molding limits when `hideProfile.stretchAlongBackbonePct`, `stretchAcrossBackbonePct`, or `wetMoldingStretchLimitPct` are `undefined`; keep those fields `undefined` unless explicitly supplied by caller overrides, and emit a non-fatal diagnostic note when strain-limit validation is requested on an unmeasured hide.

### 7. Barycentric `SquishBack` 2D-to-3D & 3D-to-2D Mapping (`packages/leather/src/unroll/squish-back.ts` — `U-06`)
- Using `SurfaceCorrespondenceMap` (and optional exact analytic inverse for Tier 1 surfaces), implement:
  - `squishBackPoint(correspondence, point2D)`: locate enclosing 2D triangle via exact barycentric coordinates (with deterministic spatial acceleration / fallback nearest-boundary option) and interpolate 3D position + surface normal.
  - `squishBackCurve(correspondence, points2D)`: map 2D polylines (e.g., stitch lines, pocket edges, trim curves) back onto the 3D surface, splitting across triangle edges where appropriate for smooth 3D fidelity.
  - `project3DPointToFlat(correspondence, point3D)`: inverse 3D-to-2D barycentric mapping.
- Verify `U-06`: round-trip `3D -> flat 2D -> SquishBack 3D` position error `<= 0.05 mm` across analytic, ruled, and doubly-curved spherical-cap / saddle test curves.

---

## Non-Goals

- Do not touch `packages/kernel/**`, `packages/interchange/**`, `packages/app/**`, `packages/leather/src/index.ts`, or `packages/leather/package.json`.
- Do not import `occt-wasm` or implement OCCT B-Rep `DocumentSession` feature nodes (Wave 3 `M4.1`/`M4-UI` wires `BRepKernel` surfaces to `@sjcad/leather`).
- Do not fabricate unmeasured owner hide stretch percentages or wet-molding limits (`OWNER-INPUTS.md` §3.1).
- Do not build 2D seam allowances, gussets, belt/wallet templates, or hide nesting (owned by Track E).

---

## Verification Protocol

1. Name ADR `011` Vitest tests starting with their exact metric IDs (`U-03`, `U-04`, `U-05`, `U-06`) so `run-benchmarks.mjs` can ingest them cleanly at Wave 2 close.
2. Cover golden verification cases in `packages/leather/tests/unroll/`:
   - `U-03`: Plane, `180°` & `360°` closed cylinder (`R = 25, H = 80 mm`), truncated cone frustum (`R1 = 40, R2 = 20, H = 60 mm`), and non-parallel ruled loft strip across `horology`/`machining`/`leather` profiles (area rel `<= 1e-6`, edge error `<= 5e-3 / 2e-2 / 5e-2 mm`, per-edge report, twin seam length match `<= 1e-6 mm`).
   - `U-04` & `U-05`: Doubly-curved spherical cap (`R = 50 mm`, `45°` polar angle) and symmetric hyperbolic saddle (`z = c(x^2 - y^2)`) across all 5 ADR 006 presets (`rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`): `invertedTriangleCount === 0`, symmetry `<= 1e-6`, `compress-only` suppresses positive stretch relative to `rigid`, `stretch-only` suppresses negative compression relative to `rigid`, and `OR-13` hide preset hook preserves `undefined` unmeasured stretch limits.
   - `U-06`: `SquishBack` curve round-trip on analytic cylinder/cone, ruled strip, and doubly-curved spherical cap achieving position error `<= 0.05 mm`, plus out-of-domain boundary diagnostics.
3. Run the full validation chain in one shell pass:
   ```bash
   npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
   ```
4. Verify strict ownership with `git diff --name-only main..HEAD` (zero files outside Track D's Owned Allowlist).
5. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-d.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.
6. **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-2-track-d`, write the session handoff report, and exit cleanly.

---

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` failures and `0` skipped tests: `U-03` analytic & ruled-strip unrolling achieves area rel `<= 1e-6` and profile edge error `<= 5e-3 / 2e-2 / 5e-2 mm` with complete per-edge telemetry; `U-04` spherical cap & symmetric saddle flatten with `0` inverted triangles, symmetry `<= 1e-6`, and per-triangle SVD strain arrays; `U-05` verifies all 5 ADR 006 elasticity presets with measurable stretch/compress bias response; `U-06` `SquishBack` curve round-trip position error `<= 0.05 mm`.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (`5/5`, zero `occt-wasm`/`three`/DOM/`@sjcad/app` imports), `packages/leather/src/unroll/` has zero cross-package internal imports and zero new npm dependencies, and `git diff --name-only main..HEAD` touches zero Forbidden Shared Files (including zero edits to `packages/leather/package.json` or `packages/leather/src/index.ts`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Degenerate/zero-area triangles, closed meshes without disk topology when `autoCutSeams` is disabled, non-positive radii/cone angles, and out-of-domain `SquishBack` points throw `UnrollError` or return structured diagnostics without silent `NaN`, and `OR-13` `resolveHideFlattenPreset` leaves unmeasured `HideMaterialProfile` stretch/wet-molding limits explicitly `undefined` unless caller-supplied.
