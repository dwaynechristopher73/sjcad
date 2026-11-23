# ADR 006: Rhino-Style NURBS Surfacing, 3D-to-2D Unrolling/Flattening & Leathercraft Architecture

- **Status:** Accepted (Architecture Baseline for Milestone 4)
- **Date:** 2026-11-22
- **Milestone:** Milestone 4 — Leathercraft & Rhino-Style Surfacing Workbench (`M4.1`–`M4.4`)
- **Depends On:** [ADR 001](./001-kernel-selection.md), [ADR 002](./002-app-stack.md), [ADR 004](./004-autonomous-workflow-and-domain-architecture.md), [ADR 005](./005-sketch-solver.md)
- **Grounded In:** [R2-leathercraft-and-surfacing.md](../research/R2-leathercraft-and-surfacing.md), cross-checked with `R4`.

---

## Decisions

1. **Hybrid Native `occt-wasm` + Pure-TS Differential NURBS Evaluator (`M4.1`):**
   - Use verified `occt-wasm@5.18.1` surfacing APIs behind `BRepKernel` (`nurbsSurface`, `bsplineSurface`, `makeBSplineEdge`, `makeBezierEdge`, `interpolatePointsWithTangents`, ruled & smooth `loft`, 1/2-rail `sweepFull`, N-sided `fillSurface`, `makeFaceOnSurface`, `split`, `sectionPlane`, `surfaceData`, `surfaceCurvature`, `uvFromPoint`, `classifyPointOnFace`, `meshShape`).
   - Pair with a compact headless TypeScript Cox-de Boor NURBS evaluator (`packages/kernel/src/surfacing/nurbs-eval.ts`) operating on `surfaceData(face)` to supply exact `D1`/`D2` derivatives, principal/ruling directions, Gordon `NetworkSrf` tensor-product patch synthesis (fed back into `occt.nurbsSurface`), and mesh UV reconstruction (bridging the verified absence of `uvs` in `occt-wasm`'s `RawMeshData`). Reject inactive `verb-nurbs`.

2. **3-Tier Deterministic Unrolling & Flattening Engine (`M4.2`):**
   - Classify faces by scale-invariant dimensionless Gaussian curvature $\tilde{K}_{\max} = \max|K|\cdot\text{Area}$:
     - **Tier 1 (`exact-analytic`):** Closed-form isometric maps for planes, cylinders, and cones (`0.0000 mm` error).
     - **Tier 2 (`developable-ruled`, $\tilde{K}_{\max} < 10^{-3}$):** Ruling-aligned adaptive triangle strips (`delta_chord <= 0.005 mm`) + rigid circle-circle hinge unfolding guaranteeing `<= 0.05 mm` edge-length error (`leather` profile gate).
     - **Tier 3 (`doubly-curved` — Rhino `Squish` semantics):** Disk-topology seam/dart cutting -> **LSCM** conformal seed -> **Local-Global ARAP with Asymmetric Stretch/Compression Elasticity** (`rigid`, `leather-vegtan`, `leather-chrome`, `stretch-only`, `compress-only`) solved in pure TS (`Float64Array` RCM-ordered pre-factored sparse `LDL^T`), emitting per-triangle SVD principal stretches $(\sigma_1, \sigma_2)$, areal strain, `invertedTriangleCount === 0`, and barycentric `SquishBack` mapping.

3. **Shared `Polygon2DKernel` Port (`Clipper2` `BSL-1.0`, `1e6` Integer Scale) + Custom Leathercraft Kernel (`M4.3`):**
   - Share the single `Polygon2DKernel` port (locked in ADR 008 at `1e6` integer scale = `1 nm` resolution, backed initially by `clipper2-ts` and swappable to `clipper2-wasm`) for uniform offsetting, kerf inflation, boolean cleanup, and Minkowski No-Fit/Inner-Fit Polygons (`NFP`/`IFP`). Reject AGPLv3 `deepnest-next` and legacy `SVGnest`.
   - Implement leathercraft domain generators natively in `packages/kernel/src/leather/`:
     - Pricking-iron stitch lines (`2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm`, French slit / diamond / round, corner-anchored pitch redistribution & center-out symmetry).
     - Variable per-edge seam allowances (`miter`/`bevel`/`round`/`notched-v`) cleaned via `Polygon2DKernel`.
     - Neutral-axis perimeter-matched gussets ($k \in [0.35, 0.55]$, thickness $t$, 1:1 stitch-hole & center-notch sync).
     - Skiving zones, hardware libraries, and deterministic Seeded Simulated Annealing NFP nesting onto rectangular sheets or irregular hides with grain-direction locks and defect/scar exclusion zones.

## Registered Pre-Milestone Spikes (`Unverified — needs spike`)
- **M4.1 Spike:** Verify whether `occt.offset()` accepts open single faces (fallback: `thickenWithHistory()` -> extract opposite face, or TS NURBS normal-offset refit).
- **M4.3 Spike:** Verify `clipper2-ts` (`2.0.x`) vs `clipper2-js` (`1.2.4`) strict-TS (`exactOptionalPropertyTypes`) & `MinkowskiDiff` API parity inside Node Vitest + Vite ES Worker (shared with M3.2).
