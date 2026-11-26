# Wave 2 — Track B (`M3.4c-BREP`): Headless B-Rep Port/Adapter & Feature Builders

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, strict headless kernel separation)
- `docs/architecture/OWNER-INPUTS.md` §2, §3.5, §5.2–§5.3 & §7 (`OR-03` cast-pattern draft for `MG-4`/`HG-1`, `OR-04` manual knee-mill DRO hole metadata for `MG-3`)
- `docs/decisions/010-sketcher-ui-and-m3-topology.md` §5 (`EvolutionData` persistent naming, `curvilinearEquivalence: false` lock, tolerance plumbing)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `F-10`, `K-11`, `P-03`, `P-07`, `P-13`, Gap `G-03`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md`
- `docs/decisions/013-test-strength-gates.md` (§7.1 `P-07 <= 1,100 ms` desktop ceiling & `Q-04` ESLint zero-warning rule)
- Verified codebase seams:
  - `packages/kernel/src/port/brep-kernel.ts` (`BRepKernel`, `SweepOptions`, `SweepModeKind`, `LoftOptions`, `ShapeWithEvolution`, `validate*Params`)
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `sweepShape`, `loftShape`, `releaseShape`, `getActiveShapeCount`, `getWasmShapeCount`)
  - `node_modules/occt-wasm/dist/raw-types.d.ts` & `node_modules/occt-wasm/dist/index.d.ts` & `node_modules/occt-wasm/dist/types.d.ts` (verified `occt-wasm@5.18.1` bindings: `draftWithHistory` / raw `draftFacesWithHistory`, `draftPrism`, `threadGroove`, `makeHelixWireHanded`, `split`, `halfSpace`, `scaleWithHistory`, `transformWithHistory`, `offsetWire2D`, `sweepWithHistory`, `sweepFull`, `SweepMode.Auxiliary`, `SweepContact`, `JoinType`, `NeutralPlane`)
  - `packages/interchange/src/3d/setup-sheet.ts` (`DroHoleInput` schema — read-only reference for `OR-04` hole metadata compatibility)
  - `packages/kernel/tests/boundaries.test.ts` (enforces that only `packages/kernel/src/adapter/occt-wasm-kernel.ts` may import `occt-wasm`)

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-2-track-b` (inside Swarm `workspace: "share"` or `../sjcad-wave-2-track-b`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/port/brep-kernel.ts` *(additive methods/types only — do not break existing signatures)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(additive methods only — preserve all existing caches and behavior)*
  - `packages/kernel/src/features/**` *(new directory; create subpath barrel `packages/kernel/src/features/index.ts`; zero `occt-wasm` imports)*
  - `packages/kernel/tests/m3-4c-*.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-b.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 2 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/leather/src/index.ts` *(Coordinator wires root re-exports in `chore/wave-2-close`; tests import from `../src/features/index.js`, `../src/port/brep-kernel.js`, `../src/adapter/occt-wasm-kernel.js`)*
  - `packages/kernel/src/document/**`, `packages/kernel/src/parameters/**`, `packages/kernel/src/sketch/**`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/package.json`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`
  - Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement `M3.4c-BREP` — the additive headless `BRepKernel` port/adapter primitives in `brep-kernel.ts` & `occt-wasm-kernel.ts` and pure port-consuming feature builders in `packages/kernel/src/features/**` for Hole/Thread (`OR-04` hole metadata), Draft (`OR-03`), Rib, Advanced Extrude Extents (`up-to-face`/`up-to-next`/`offset-from-face`/`taper`/`thin`), Split/Scale/Move-Copy Body, and Loft/Sweep Guide Curves (`SweepMode.Auxiliary`) & Twist — passing all 20 `F-10` loft/sweep cases (`>= 95%` valid, `<= 1e-6` rel volume), `K-11` `100%` solid validity, and `P-13` `0` JS/WASM leaks while preserving `PERF-1b`/`HARDEN-FIX-1` caches (`P-03 <= 50 ms`, `P-07 <= 1,100 ms`).

## Technical Specification

1. **Additive `BRepKernel` Port & `OcctWasmBRepKernel` Adapter Bindings (`brep-kernel.ts`, `occt-wasm-kernel.ts`):**
   Wrap the verified `occt-wasm@5.18.1` bindings cleanly with strict input validation, typed `TopologyOperationError` reporting, and leak-free temp handle cleanup (`try/finally` release or `checkpoint()`/`releaseSince()`):
   - **Draft (`OR-03`):** Add `draftFacesShape(shapeId, faceIndices, angleRadOrPerFace, pullDirection, neutralPlane)` wrapping `occt.draftWithHistory` (raw WASM `draftFacesWithHistory`), returning `ShapeWithEvolution`, plus `draftPrismShape(profileShapeId, vector, angleRad)` wrapping `occt.draftPrism` (converting canonical SJ Cad radians -> `angleDeg` at the OCCT boundary).
   - **Modeled Threads & Helices (`G-03`):** Add `createThreadGrooveShape(origin, axis, params)` wrapping `occt.threadGroove` and `createHelixWireShape(origin, axis, pitch, height, radius, leftHanded?)` wrapping `occt.makeHelixWireHanded` (usable for both modeled threads and twist-sweep auxiliary guide wires).
   - **2D Profile Wire Offset (`G-03` Thin Extrude & Rib):** Add `offsetProfileFace2D(frame, region, offsetMm, joinType, toleranceMm)` wrapping `occt.offsetWire2D` (`JoinType.Arc` | `JoinType.Intersection`) to construct thin-walled annular planar faces and thickened open-wire rib faces deterministically.
   - **Split / Scale / Transform Body (`G-03`):**
     - `splitShapeWithPlane(shapeId, planeOrigin, planeNormal)` & `splitShapeWithTools(shapeId, toolShapeIds)` wrapping `occt.halfSpace` / `occt.split`, unwrapping the split compound into deterministic solid fragment `ShapeId[]` (sorted lexically by centroid for byte-stable ordering; releasing intermediate compounds cleanly).
     - `scaleShape(shapeId, center, factor)` wrapping `occt.scaleWithHistory`, returning `ShapeWithEvolution`.
     - `transformShape(shapeId, matrix3x4)` wrapping `occt.transformWithHistory` (12-element row-major affine matrix matching `AffineMatrix3x4`), returning `ShapeWithEvolution`.
   - **Sweep Guide Curves & Twist (`F-10`):**
     - Extend `SweepModeKind` additively to include `'auxiliary'`, and add optional fields to `SweepOptions`: `auxSpine?: SweepSpineSpec | undefined`, `guideContact?: 'none' | 'contact' | 'contactOnBorder' | undefined`, `curvilinearEquivalence?: boolean | undefined` (defaulting strictly to `false` per ADR `010` §5.3 & `types.d.ts:488-492`), and `twistAngleRad?: number | undefined`.
     - In `OcctWasmBRepKernel.sweepShape`, route `'auxiliary'` through `SweepMode.Auxiliary` + `SweepContact` on `sweepWithHistory` (with `sweepFull` fallback only if history tracking throws on valid geometry, always returning valid `ShapeWithEvolution`). When `twistAngleRad` is non-zero along a linear spine, synthesize a helical auxiliary guide wire via `makeHelixWireHanded` (offset radially from the spine) and sweep in `SweepMode.Auxiliary` with tight `tol3dMm` (per `types.d.ts:336-339`, `tol3d <= 1e-6` achieves `<= 1e-8` rel volume accuracy on a twisted prism).
   - **Cache & Perf Preservation Rule:** Keep `#edgeAdjacencyCache`, `#surfaceFlagsCache` (unified in `HARDEN-FIX-1` from `PERF-1b`'s `#sphericalFaceCache`), and `#runBooleanWithSimplifyFallback` intact. Every newly created `ShapeId` must register cleanly in `#handles`, invalidate caches on `releaseShape`/`dispose`, and never trigger eager topology/tessellation work inside existing boolean or extrude hot paths (`P-03 <= 50 ms`, `P-07 <= 1,100 ms`).

2. **Headless Feature Builders (`packages/kernel/src/features/**` — `G-03`, `OR-03`, `OR-04`, `K-11`):**
   Every builder consumes `BRepKernel` only (zero `occt-wasm` imports; verified by `boundaries.test.ts`), validates parameters, releases all intermediate handles in `finally`, and returns `{ shapeId, evolution?, ...metadata }`:
   - **`hole-thread-builder.ts` (`G-03`, `OR-04`):**
     - `buildHoleFeature(kernel, targetShapeId, spec, profile)`: supports `'simple'`, `'counterbore'`, and `'countersink'` holes (blind depth or through-all), plus optional `threadSpec` (`mode: 'cosmetic' | 'modeled'`, ISO metric standard pitch/major/minor/pitch-diameter tables `M1.6`–`M24` or custom pitch, right/left-handed). Modeled threads cut helical grooves using `createThreadGrooveShape`; cosmetic threads preserve exact minor/tap-drill bore geometry plus full thread metadata.
     - Export `extractHoleDroMetadata(spec, holeId)` producing a plain object structurally aligned with `@sjcad/interchange`'s `DroHoleInput` (`holeId`, `worldPositionMm`, `diameterMm`, `depthMm`, `through`, `callout`, `notes`) so `MG-3` knee-mill DRO tables (`OR-04`) consume Hole features directly in `M3.4c-DOC`.
   - **`draft-builder.ts` (`OR-03`):**
     - `buildDraftFeature(kernel, targetShapeId, spec)`: validates non-zero pull direction, neutral plane `(origin, normal)`, and draft angle strictly in `(-45°, +45°)` non-zero (casting default `1°–3°` for `MG-4`/`HG-1`), delegates to `draftFacesShape`, and verifies `isValidShape` (rejecting inverted/self-intersecting draft with `TopologyOperationError('INVALID_SOLID_OPERATION', ...)`).
   - **`rib-builder.ts` (`G-03`):**
     - `buildRibFeature(kernel, targetShapeId, spec, profile)`: builds a structural rib from an open 2D sketch line/chain on a sketch plane with `thicknessMm`, side mode (`'left' | 'right' | 'both'`), and `direction` (parallel or normal to sketch plane), extending cleanly to meet `targetShapeId` and fusing via `booleanOpWithHistory('union', ...)`.
   - **`advanced-extrude-builder.ts` (`G-03`):**
     - `buildAdvancedExtrude(kernel, spec, profile)`: supports all 5 advanced extrude capabilities — `'upToFace'` (stops exactly at target planar/curved face), `'upToNext'` (stops at the first body face hit along extrusion vector), `'offsetFromFace'` (stops at signed `offsetMm` from target face), `taperAngleRad` (via `draftPrismShape` with signed inward/outward taper), and `thinFeature` (`wallThicknessMm`, `'inward' | 'outward' | 'midplane'` via `offsetProfileFace2D`), plus boolean `'new' | 'join' | 'cut' | 'intersect'` combination.
   - **`body-ops-builder.ts` (`G-03`):**
     - `buildSplitBodyFeature` (planar or tool-body split with `keepSides: 'both' | 'positive' | 'negative'` and deterministic fragment ordering), `buildScaleBodyFeature` (uniform scaling about centroid or explicit anchor with exact `factor^3` volume check), and `buildMoveCopyBodyFeature` (rigid translate/rotate/Euler or explicit 3×4 transform with `copy: boolean` returning moved solid or original+copy).
   - **`loft-sweep-advanced.ts` (`F-10`):**
     - Helper/builder wrappers for multi-section loft (with start/end vertices, ruled/smooth, closed/open profiles) and guide-curve (`SweepMode.Auxiliary`) + twist sweeps, plus a reusable `M3_4C_F10_CORPUS` (20 deterministic cases covering analytic straight/curved/helical/guide-driven/twisted/scaled sweeps and smooth/ruled/apex lofts with closed-form reference volumes where analytically exact).
   - Export all public builders and types from `packages/kernel/src/features/index.ts`.

## Non-Goals
- Do not edit `packages/kernel/src/document/**` (`DocumentSession`/`feature-schema.ts` wiring for these new feature kinds is scheduled for Wave 3 `M3.4c-DOC` to keep Wave 2 disjoint from Track A).
- Do not edit `packages/app/**`, `packages/kernel/src/index.ts`, or `packages/interchange/**`.
- Do not loosen `P-03 <= 50 ms`, `P-07 <= 1,100 ms`, or `F-10` `<= 1e-6` volume tolerance.

## Verification Protocol
- Author deterministic Vitest suites under `packages/kernel/tests/m3-4c-*.test.ts`:
  - `packages/kernel/tests/m3-4c-features.test.ts` (Hole simple/counterbore/countersink + cosmetic & modeled threads + `OR-04` DRO metadata, Draft `OR-03` volume/angle verification, Rib fuse volume, Advanced Extrude all 5 modes, Split/Scale/Move-Copy Body, `K-11` `isValidShape === true` across all outputs, and `P-13` `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` after every case).
  - `packages/kernel/tests/m3-4c-loft-sweep-f10.test.ts` with test names starting with `F-10` executing all **20** loft/sweep cases (including `SweepMode.Auxiliary` guide curves, `SweepContact`, scaling laws, and helical twist sweeps), asserting `>= 95%` (`>= 19/20`, target `20/20`) valid solids, closed-form volume relative error `<= 1e-6`, and `P-13` `0` JS/WASM leaks.
- Run full headless checks, confirm `boundaries.test.ts` passes (`occt-wasm` imported only in `occt-wasm-kernel.ts`), and verify zero forbidden edits:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-2-track-b`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `F-10` passes `>= 19/20` (target `20/20`) loft/sweep cases (including `SweepMode.Auxiliary` guide curves & twist) with `<= 1e-6` relative volume error on closed-form cases; Hole/Thread (`OR-04` metadata), Draft (`OR-03`), Rib, Advanced Extrude (all 5 modes), and Split/Scale/Move-Copy Body all pass `K-11` (`isValidShape === true`) and `P-13` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5` (zero `occt-wasm` imports in `packages/kernel/src/features/**`), all existing kernel tests (`bench-group-k`, `bench-group-f`, `bench-group-f-robustness`, `property/booleans.prop.test.ts`) pass with `0` regressions, `#edgeAdjacencyCache`/`#surfaceFlagsCache`/`#runBooleanWithSimplifyFallback` remain intact (`P-03 <= 50 ms`, `P-07 <= 1,100 ms` not regressed), and `git diff --name-only main..HEAD` touches only Track B's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Invalid inputs — such as zero/excessive draft angle (`0°` or `>= 85°`), counterbore diameter `<=` bore diameter, `upToFace` target parallel/behind extrusion direction with no intersection, zero/negative scale factor, or an auxiliary guide wire that misses a sweep section plane (`curvilinearEquivalence: false`) — throw a typed `RangeError` or `TopologyOperationError` cleanly with `0` leaked JS or WASM shape handles (`P-13`).
