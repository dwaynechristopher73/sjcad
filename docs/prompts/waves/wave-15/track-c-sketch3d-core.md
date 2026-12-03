# Wave 15 Phase 15A — Track C (`W15-SKETCH3D-KERNEL-CORE`, `feat/wave-15-track-c`) — Headless 3D Sketch & Spatial Guide Curves (`G-11` #3, `EQ-SKETCH-003`, `+0 B` WASM)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict headless kernel separation; canonical IEEE-754 mm right-handed Z-up across `horology` `1e-4 / 1e-6 mm`, `machining` `1e-3 / 1e-5 mm`, `leather` `5e-2 / 1e-4 mm`)*
- `docs/decisions/027-wave-15-v1-4-architecture.md` *(§1 `<= 485,500 B` cap; §2 Pillar 1 headless `sketch3d` schema, `3` additive `BRepKernel` methods, `FeatureKind 24 -> 25`, `SweepSpineRef 'sketch3d'` primary + `SweepMode.Auxiliary`, planar-only guard, `E-04`/`F-07`/`F-08`/`P-13 = 0`)*
- `docs/research/R18-wave-15-v1-4-scope.md` *(§3.1.1–3.1.3 exact TypeScript contracts; §4.1 `EQ-SKETCH-003` circumcircle, helix, polyline, B-spline & `SweepMode.Auxiliary` math; §5 Golden Verification Strategy)*
- `docs/analysis/A11-wave-15-p18-reclamation-and-v1-4-metrology.md` *(§1.6 `<= 485,500 B` cap; §3.1 `G-11` #3 metrology invariants & planar-only guard; §4 Brief `H11-T1`, `H11-T4`)*
- `docs/prompts/waves/wave-15/WAVE-15-MANIFEST.md` *(Phase 15A Disjoint File Ownership Matrix: `A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Mandatory Stage 0 (`chore/wave-15-seam-prep`) MUST be merged green onto `main` (`P-18 <= 480,000 B`) before branching `feat/wave-15-track-c`. Runs in parallel with Tracks A and B (100% independent CI).
- **Branch & Worktree:** `feat/wave-15-track-c` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/sketch/sketch3d-schema.ts` *(new — 100% pure-TS, zero DOM/Three.js/OCCT imports)*
  - `packages/kernel/src/port/brep-kernel.ts` *(additive `WireframeSampleOptions`, `SampledWireframePolylines`, `createLine3DEdgeShape`, `createArc3DEdgeShape`, `sampleWireframePolylines`)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(implement the `3` additive `BRepKernel` methods at `+0 B` WASM, `P-13 = 0`; do NOT touch `healImportedShape`)*
  - `packages/kernel/src/document/feature-schema.ts`
  - `packages/kernel/src/document/document-session.ts`
  - `packages/kernel/src/document/document-persistence.ts`
  - `packages/kernel/src/document/parameter-bindings.ts`
  - `packages/kernel/src/document/timeline-reorder.ts`
  - `packages/kernel/tests/sketch3d.test.ts` *(new — `>= 92%` V8 line coverage AND **`>= 65%` Stryker kill-rate density** on `sketch3d-schema.ts`!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-c.md`
- **Strictly Forbidden:** `packages/kernel/src/{index.ts,bench/**}`, `packages/kernel/{scripts/**,stryker.config.json,vitest.stryker.config.ts}`, `packages/kernel/tests/{w11-group-q-tools,mutation-hardening-w11,bench-*}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `docs/manual/**`, `docs/handson/**`, `scripts/**`, `.github/**`, `wasm/**`, Coordinator-Only files. *(Phase 15B Track D re-exports `sketch3d-schema.js` from `packages/kernel/src/index.ts`, registers `src/sketch/sketch3d-schema.ts` in Stryker `kernel-profile-topo`, re-snaps `document-session.ts`/`feature-schema.ts` line-range split boundaries, and wires `OR-18` + Worker/Viewport/UI!)*

---

## Goal
Based on the architecture, `ADR 027` §2, `R18` §3.1/§4.1/§5, `A11` §3.1/§4, and disjoint allowlist above, deliver the complete headless **`G-11` #3 (`sketch3d` — 3D Sketch & Spatial Guide Curves)** engine inside `@sjcad/kernel` at **`+0 B` WASM**, unlocking `sketch3d` as a first-class parametric feature driving `Sweep` primary spines and `SweepMode.Auxiliary` 3D guide rails with exact `EQ-SKETCH-003` geometry across `horology`/`machining`/`leather`, strict planar-only rejection for `extrude`/`revolve`, additive `E-04` `v1` persistence, deterministic `F-07`/`F-08` undo/redo/rebuild parity, **`>= 92%` V8 lines & `>= 65%` Stryker kill rate on `sketch3d-schema.ts`**, **`P-13 = 0`**, **`P-18 <= 485,500 B`**, and passing **`H11-T1` & `H11-T4`**.

## Technical Specification

1. **Pure-TS Schema & Analytical Helpers (`packages/kernel/src/sketch/sketch3d-schema.ts` — New, 100% Pure-TS):**
   - Zero DOM, Three.js, `node:*`, or `occt-wasm` imports.
   - Export all `R18` §3.1.1 & `EQ-SKETCH-003` types and functions:
     - Types: `Sketch3DEntityId`, `Sketch3DEntity` (`line3d`, `polyline3d`, `arc3d`, `spline3d`, `helix3d`, `curveOnSurface3d`), `Sketch3DFeatureParams`, `EvaluatedSketch3DSegmentSet`, `Arc3DCircumcircleResult`.
     - Analytical functions (referenced directly by `OR-18` `EQ-SKETCH-003`):
       1. `computeArc3DCircumcircle(start: Vec3, mid: Vec3, end: Vec3): Arc3DCircumcircleResult` — computes exact center $C$, radius $R$, plane normal $\hat{e}_3$, swept angle $\theta \in (0, 2\pi)$ passing through `mid`, and exact arc length $L = R\theta$ (`R18` §4.1); throws structured `RangeError` if non-finite, coincident (`<= 1e-6 mm`), or collinear (`||(mid - start) × (end - start)|| <= 1e-9 mm²`).
       2. `computePolyline3DLength(points: readonly Vec3[], closed?: boolean): number` — exact Euclidean length sum $\sum \|P_{i+1} - P_i\|_2$ (plus closing segment if `closed`).
       3. `computeHelix3DArcLength(radiusMm: number, pitchMm: number, heightMm: number): number` — exact closed-form $L = \frac{H}{P}\sqrt{(2\pi R)^2 + P^2}$ (validating finite `> 0` inputs).
       4. `normalizeSketch3DParams(params: Sketch3DFeatureParams): Sketch3DFeatureParams` — validates non-empty entity array, unique non-empty `id`s, finite `Vec3`s, non-coincident endpoints (`> 1e-6 mm`), `arc3d` non-collinearity, `polyline3d` `>= 2` points (`>= 3` if closed), `spline3d` `>= 2` points (`>= 3` if closed) + optional finite non-zero tangents, `helix3d` finite non-zero axis & `pitchMm > 0`, `heightMm > 0`, `radiusMm > 0`, `curveOnSurface3d` non-empty `targetFeatureId` + `>= 2` points, and optional `wireToleranceMm > 0`.

2. **Three Additive `BRepKernel` Methods (`brep-kernel.ts` & `occt-wasm-kernel.ts`, `+0 B` WASM):**
   - Add `WireframeSampleOptions`, `SampledWireframePolylines`, `createLine3DEdgeShape(start: Vec3, end: Vec3): ShapeId`, `createArc3DEdgeShape(start: Vec3, mid: Vec3, end: Vec3): ShapeId`, and `sampleWireframePolylines(shapeId: ShapeId, options: WireframeSampleOptions): SampledWireframePolylines` on `BRepKernel` and implement them in `OcctWasmBRepKernel` using existing `occt-wasm@5.18.6-sjcad.1` bindings (`occt.makeLineEdge`, `occt.makeArcEdge`, `occt.wireframe`, `occt.getLength`), releasing 100% of temporary handles inside `try/finally` (`P-13 = 0`).
   - Reuse existing `createInterpolatedCurveShape`, `createHelixWireShape`, `createEdgeOnSurfaceShape`, `createWireFromEdgesShape`, `makeCompound`, and `sweepShape` (`SweepSpineSpec = { kind: 'wireShape'; wireShapeId }`).

3. **Parametric Feature, `Sweep` Integration, Persistence, Bindings & Reorder (`packages/kernel/src/document/*.ts`):**
   - **`feature-schema.ts`:** Add `'sketch3d'` to `FeatureKind` (`24 -> 25`), add **`readonly sketch3d?: number | undefined;`** as an optional counter on `KindSequenceCounters` (`feature-schema.ts:1036-1042`, preserving `0` `tsc` errors across all `7` external test suites during Phase 15A!), add `{ readonly kind: 'sketch3d'; readonly sketch3dFeatureId: FeatureId; readonly entityIds?: readonly Sketch3DEntityId[] | undefined }` to `SweepSpineRef`, add `Sketch3DFeatureNode` / `EvaluatedSketch3DFeature` (`wireframe: EvaluatedSketch3DSegmentSet | null`, `boundingBox: BoundingBox | null`, `volume: 0`, `mesh: null`, `vertexCount: 0`, `triangleCount: 0`), and wire `normalizeSketch3DParams` into feature normalization/cloning.
   - **`document-session.ts`:**
     - Evaluate `sketch3d` into a cached `ShapeId` (`TopoDS_Wire` if non-construction edges assemble contiguously within `wireToleranceMm ?? profile.wireHealingToleranceMm`, else `TopoDS_Compound`), emit `EvaluatedSketch3DSegmentSet` via `sampleWireframePolylines()` at `Math.max(0.02, profile.linearDeflectionMm)`, and release handles cleanly on rebuild/suppress/rollback/dispose (`P-13 = 0`).
     - Keep `sketch3d` out of `exportStep` solid bodies (zero `K-08`/`X-01` pollution).
     - In `#resolveSweepSpineSpec()` / `#buildSweepShape()`, resolve `spine.kind === 'sketch3d'` (and `auxSpine.kind === 'sketch3d'` for `SweepMode.Auxiliary`) to `{ kind: 'wireShape', wireShapeId }`, throwing structured `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` when missing, suppressed, or non-contiguous multi-wire.
     - **Planar-Only Operation Guard (`A11` §3.1):** Verify that attempting to `extrude` or `revolve` referencing a `sketch3d` feature ID returns a clean structured error (never silently flattening/projecting into XY!).
     - *Style note:* Place new `#buildSketch3DShape` helper cleanly at a method boundary in `document-session.ts` (never breaking existing `#syncCache` structure).
   - **`document-persistence.ts`:** Keep `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` (strictly additive `v1` `E-04` compatibility — `0` breaks on `v0`/`v1` fixtures); append `'sketch3d'` to `OPTIONAL_KIND_SEQUENCE_KEYS` (`document-persistence.ts:136-143`); serialize/deserialize `kind: 'sketch3d'` and `SweepSpineRef` `kind: 'sketch3d'` deterministically.
   - **`parameter-bindings.ts` & `timeline-reorder.ts`:** Support bindable `'length'` numeric targets (`entity.<id>.pitchMm`, `.heightMm`, `.radiusMm`, `.start.{x,y,z}`, `.end.{x,y,z}`, `.mid.{x,y,z}`, `.points.<idx>.{x,y,z}`) so user parameters & `DocumentConfigurationTable` drive 3D paths; wire `getDirectFeatureDependencies` for `sketch3d` (`curveOnSurface3d` `targetFeatureId`s) and `sweep` (`spine.sketch3dFeatureId` & `auxSpine.sketch3dFeatureId`).

4. **Dense Metrology & Mutation-Hardened Test Suite (`packages/kernel/tests/sketch3d.test.ts`):**
   - Achieve **`>= 92%` V8 line coverage** AND **`>= 65%` Stryker kill-rate density** on `sketch3d-schema.ts` (killing arithmetic, sign, boundary, and branch mutants aggressively).
   - Required proofs (`R18` §5 & `H11-T4`):
     1. Exact closed-form checks: tilted `45°` `R = 25.0 mm` 90° `arc3d` (`|L_occt - (π/2)*25| <= 1e-9 mm`); `helix3d` (`R = 10, P = 5, H = 20 mm`, RH & LH -> `|L_occt - L_exact| <= 1e-6 mm`) + circular tube sweep (`r = 1.5 mm`) matching Pappus-Guldinus volume `π * 1.5² * L_helix` within `<= 1e-5` rel; `spline3d` + `SweepMode.Auxiliary` guide rail (`10 × 6 mm` along `40 mm` Z-spine -> `isValidShape === true`, `|vol - 2400| / 2400 <= 1e-5`); `curveOnSurface3d` on `R = 20 mm` cylinder (`|sqrt(x²+y²) - 20| <= 1e-4 mm` across `horology`/`machining`).
     2. Manufacturing conversion & profile parity: swept 3D-guide solid passes `K-11` (`isValidShape`), `K-08` deterministic `STEP AP242` round-trip (`<= 1e-6` rel), and watertight `STL`/`3MF` (`0` open/non-manifold edges) across `horology`/`machining`/`leather`.
     3. History & parametric integration: `E-04` `v1` persistence round-trip (`0` breaks on prior `v1` docs), `F-07` undo/redo hash parity, `F-08` warm==cold rebuild hash parity, `parameter-bindings` + `DocumentConfigurationTable` driving `helix3d.pitchMm` & `line3d.end.z`, and `timeline-reorder` blocking moving `sketch3d` past dependent `sweep` or before `curveOnSurface3d` target solid.
     4. Adversarial negative controls (`P-13 = 0` on every path): collinear `arc3d`, zero-length `line3d`, `pitchMm <= 0`, non-contiguous multi-wire sweep spine, and attempting `extrude`/`revolve` on a `sketch3d` feature ID -> structured error + `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.

## Non-Goals
- Do not touch `packages/kernel/src/index.ts`, `packages/kernel/stryker.config.json`, `packages/kernel/vitest.stryker.config.ts`, `packages/app/**`, `docs/manual/**`, or `wasm/**` (Track D integrates exports, StrykerJS, manual, and app UI).
- Do not implement `G-11` #4 (`Direct Face Edit` — deferred to `INFRA-WASM-2`).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H11` `H11-T1`, `H11-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `packages/kernel/tests/sketch3d.test.ts`, `npm run verify`, and `npm run test:coverage` (`>= 92%` lines on `sketch3d-schema.ts`) pass with `0` warnings; `arc3d`/`helix3d`/`spline3d`/`curveOnSurface3d`/`SweepMode.Auxiliary` match closed-form math and pass `K-11`/`K-08`/`X-01`/`X-10` & `E-04`/`F-07`/`F-08`/`P-13 = 0`; `node scripts/check-bundle-size.mjs` holds **`<= 485,500 B`** (`3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js <= 2,800 B`); certified by **both `@jay` and `@hamilton` (`H11-T1`, `H11-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track C's allowlist (`A ∩ C = B ∩ C = ∅`), `packages/kernel/src/index.ts`, `stryker.config.json`, `packages/app/**`, and `healImportedShape` have zero diffs, and `boundaries.test.ts` passes `5/5` (`0` DOM/Three.js/OCCT in `sketch3d-schema.ts`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Adversarial tests prove (a) collinear `arc3d`, zero-length `line3d`, and `pitchMm <= 0` throw structured errors; (b) non-contiguous multi-wire `sketch3d` sweep spines and `extrude`/`revolve` targeting a `sketch3d` feature are cleanly rejected without silent planar flattening; and (c) every error and rebuild path leaves `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`).
