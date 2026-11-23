# Active Next Session Prompt — Milestone 3 Slice M3.1b: Datum Planes/Axes, Mirror, Linear & Circular Patterns, Loft & Sweep Kernel

> **Status:** ACTIVE NEXT (last merged PR: PR #4 `4e27da0` `feat/m3-1a-topology-and-solid-dressing`, Layer 3 GitHub Actions CI run [`45258264881`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45258264881) green).
> **Goal:** Implement **Milestone 3 Slice `M3.1b`** in headless `packages/kernel` (zero DOM/Three.js imports) plus minimal compile-time exhaustiveness shims in `packages/app`: fold in the 3 tiny `M3.1a` `@verifier` hardening fixes, add R5 §2.3 Sweep `PrecisionProfile` tolerances, implement zero-handle analytical **Datum Planes** & **Datum Axes** integrated with `SketchPlaneRef`/`RevolveAxis`, and deliver full parametric `DocumentSession` support for **Mirror**, **LinearPattern**, **CircularPattern** (with unambiguous angular semantics locked against Test #1), **Loft**, and **Sweep**, all with persistent topology tags, deterministic undo/redo, and zero WASM handle leaks (`getActiveShapeCount() === 0`).

---

## Copy-Ready Prompt (Paste into Your Fresh Gemini Builder Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these repository files in order before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/handoffs/sessions/2026-11-23-m3-1a.md` (specifically §3 Test #1 empirical `circularPattern` finding and the 3 `@verifier` hardening notes)
4. Relevant ADRs: `docs/decisions/010-sketcher-ui-and-m3-topology.md` (§5), `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/005-sketch-solver.md`
5. Relevant Research Spec: `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (Part 2 — Sections 2.1, 2.2 Mirror/Patterns/Loft/Sweep/Datums, and 2.3 Sweep Tolerance Matrix)
6. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`
7. Existing source files to inspect before editing:
   - `packages/kernel/src/precision/precision-profile.ts`
   - `packages/kernel/src/port/brep-kernel.ts`
   - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
   - `packages/kernel/src/topology/topology-naming.ts`
   - `packages/kernel/src/sketch/sketch-schema.ts`
   - `packages/kernel/src/document/feature-schema.ts`
   - `packages/kernel/src/document/document-session.ts`
   - `packages/kernel/src/index.ts`
   - `packages/app/src/ui/dom.ts`, `packages/app/src/ui/state.ts` (minimal compile-time exhaustiveness shims only)
   - `node_modules/occt-wasm/dist/index.d.ts` & `types.d.ts` (verified signatures: `mirrorWithHistory`, `fixFaceOrientations`, `translateWithHistory`, `rotateWithHistory`, `located`, `loftWithHistory`, `makeVertex`, `reverseShape`, `sweepWithHistory`, `getLength`, `surfaceData`, `curveParameters`, `curvePointAtParam`, `curveTangent`, `SweepFullOptions`, `SweepMode`, `TransitionMode`, `SweepLaw`)

- **Active Slice ID:** `M3.1b`
- **Target Git Branch:** `feat/m3-1b-datums-patterns-loft-sweep` (create from current green `main`)
- **Slice Classification:** `kernel-only` (ADR 009 Layer 1 headless `npm run verify` mandatory; Layer 2 Live Browser Playtest explicitly `N/A (kernel-only slice)`; Layer 3 `gh` preflight)
- **Active Precision Profiles Tested:** `horology` (`1e-4 mm`), `machining` (`1e-3 mm`), `leather` (`5e-2 mm`)

## Goal
Based on the repository context, ADR 010 §5, R5 Part 2, and the locked `M3.1` Test #1 findings above, implement **Milestone 3 Slice `M3.1b`** end-to-end in headless `packages/kernel` (with minimal compile-time exhaustiveness shims in `packages/app` only):
1. Fold in the 3 targeted `M3.1a` `@verifier` hardening fixes in `occt-wasm-kernel.ts` and add R5 §2.3 Sweep tolerance fields (`sweepTol3dMm`, `sweepBoundTolMm`, `sweepTolAngularRad`) onto `PrecisionProfile`.
2. Build zero-handle analytical **Datum Planes** (`offsetFromPlane`, `throughThreePoints`, `normalToEdgeAtParam`, `midPlane`) and **Datum Axes** (`twoPoints`, `cylinderFaceAxis`, `planeIntersection`) integrated into `DocumentSession`, `SketchPlaneRef`, `RevolveAxis`, `Mirror`, and `CircularPattern`.
3. Implement **Mirror** (`mirrorWithHistory` + orientation validation/fix), **LinearPattern** & **CircularPattern** (explicit `equalFullCircle | totalSpan | stepAngle` angular semantics, `'bodies' | 'fuse'` modes, zero reliance on raw `occt.circularPattern`), **Loft** (`loftWithHistory` + wire winding alignment + optional apex vertices), and **Sweep** (`sweepWithHistory` with `SweepMode.Fixed`, `TransitionMode.Transformed`, `curvilinearEquivalence: false`, automatic `lawLength = getLength(spine)`, and `PrecisionProfile` sweep tolerances), all with persistent topological tagging, transactional deterministic undo/redo, and zero WASM handle leaks (`getActiveShapeCount() === 0`).

## Exact Scope & File Plan

### 1. Increment A — `M3.1a` `@verifier` Hardening & R5 §2.3 Sweep `PrecisionProfile` Plumbing
- **`packages/kernel/src/precision/precision-profile.ts`:**
  - Add 3 `readonly` fields onto `PrecisionProfile` and `PRECISION_PROFILES` matching R5 §2.3 verbatim:
    - `sweepTol3dMm`: `horology: 1e-5`, `machining: 1e-4`, `leather: 1e-2`
    - `sweepBoundTolMm`: `horology: 1e-5`, `machining: 1e-4`, `leather: 1e-2`
    - `sweepTolAngularRad`: `horology: 1e-3`, `machining: 1e-2`, `leather: 2e-2`
- **`packages/kernel/src/adapter/occt-wasm-kernel.ts` (3 surgical M3.1a hardening fixes):**
  1. In `createPlanarFaceFromProfileWithEdges`, `filletShape`, `chamferShape`, and `shellShape`, hold the newly created result handle in a local variable (`resultHandle`) already pushed to `intermediates`/`temps`, and assign `finalHandle = resultHandle` only immediately before `this.#registerHandle(finalHandle)` so even a post-build metadata exception releases the handle cleanly.
  2. In `filletShape`'s single-solid path, add an explicit `if (targetHandles.length === 0) throw new TopologyOperationError('MISSING_TOPOLOGY_REF', 'None of the fillet edges belonged to the unwrapped solid');` guard before `filletWithHistory` (matching `chamferShape`).
  3. In `shellShape`'s outward closed-hollow path (`facesToRemove = []`, `direction: 'outward'`), where `booleanOp(BooleanOp.Cut, [offsetEvo.result], [solid], ...)` puts `offsetEvo.result` at `inputIdx = 0` and `solid` at `inputIdx = 1`, remap `solid`'s `inputIdx = 1` entries (`modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edge*Indexed`, `unmodifiedFaces`) cleanly back onto `inputIdx = 0` via `solidFaceToRoot` / `solidEdgeToRoot` (and map `offsetEvo.result`'s faces back to `solidFaceToRoot` via `offsetEvo`) so downstream face selectors on an outward closed-hollow cavity retain valid persistent tags.

### 2. Increment B — Zero-Handle Analytical Datums (`packages/kernel/src/datum/datum-geometry.ts`)
- **`packages/kernel/src/datum/datum-geometry.ts` (New — 100% pure TS, zero `occt-wasm` imports):**
  - Export `DatumAxisFrame`: `{ readonly origin: Vec3; readonly direction: Vec3; }` (unit `direction`).
  - Export `DatumPlaneDefinition`:
    - `{ readonly kind: 'offsetFromPlane'; readonly basePlane: SketchPlaneRef; readonly offset: number; readonly flipNormal?: boolean | undefined }`
    - `{ readonly kind: 'throughThreePoints'; readonly p1: Vec3; readonly p2: Vec3; readonly p3: Vec3 }`
    - `{ readonly kind: 'normalToEdgeAtParam'; readonly sourceFeatureId: FeatureId; readonly edge: TopoEdgeSelector; readonly normalizedParam: number }` (`0 <= normalizedParam <= 1`)
    - `{ readonly kind: 'midPlane'; readonly planeA: SketchPlaneRef; readonly planeB: SketchPlaneRef }`
  - Export `DatumAxisDefinition`:
    - `{ readonly kind: 'twoPoints'; readonly start: Vec3; readonly end: Vec3 }`
    - `{ readonly kind: 'cylinderFaceAxis'; readonly sourceFeatureId: FeatureId; readonly face: TopoFaceSelector }`
    - `{ readonly kind: 'planeIntersection'; readonly planeA: SketchPlaneRef; readonly planeB: SketchPlaneRef }`
  - Implement pure-TS frame builders (`buildPlaneFromNormalAndOrigin`, `buildPlaneThroughThreePoints`, `buildMidPlaneFrame`, `buildAxisFromTwoPoints`, `buildPlaneIntersectionAxis`) with exact orthonormal right-handed validation (`normal = cross(xAxis, yAxis)`) and clear `RangeError` / `TopologyOperationError` rejection on collinear points or parallel planes.
- **`packages/kernel/src/sketch/sketch-schema.ts`:**
  - Extend `SketchPlaneRef` with `{ readonly kind: 'datumPlane'; readonly datumFeatureId: FeatureId; readonly offset?: number | undefined }`.

### 3. Increment C — `BRepKernel` Port, `OcctWasmBRepKernel` & Persistent Tagging
- **`packages/kernel/src/topology/topology-naming.ts`:**
  - Extend `TopologyOpKind` with `'mirror' | 'linearPattern' | 'circularPattern' | 'loft' | 'sweep'`.
  - Ensure `propagateTopologyTags` prefixes mirrored face tags cleanly (`${featureId}:mirror:${parentTag}`) so joining a mirrored solid with its original never collides face tags.
  - Add pure-TS tag builders:
    - `buildPatternTopologyTags(featureId, seedTable, instanceCount, resultFaces, resultEdges, fusedEvolution?)` -> deterministic `${featureId}:inst${k}:${parentTag}` tags for compound/multi-instance patterns (and clean evolution propagation when fused).
    - `buildLoftTopologyTags(featureId, sectionCount, evolution, resultFaces, resultEdges)` -> `:capStart` (`firstShapeIndexed`), `:capEnd` (`lastShapeIndexed`), `:loftWall:sec${inputIdx}:edge${sourcePos}` (`edgeGeneratedIndexed`), finalized via `finalizeUniqueFaceTags` + `deriveEdgeTagsFromFaces`.
    - `buildPathSweepTopologyTags(featureId, profileEdgeEntityIds, evolution, resultFaces, resultEdges)` -> `:capStart`, `:capEnd`, `:sweepWall:s${spineEdgePos}:${entityId}` from `spineGeneratedIndexed` (falling back to `edgeGeneratedIndexed`), finalized via `finalizeUniqueFaceTags` + `deriveEdgeTagsFromFaces`.
- **`packages/kernel/src/port/brep-kernel.ts`:**
  - Add port-neutral types: `EdgePointTangent`, `SurfaceAxisInfo`, `PatternMode = 'bodies' | 'fuse'`, `LoftSectionInput`, `LoftOptions`, `SweepModeKind = 'fixed' | 'frenet' | 'fixedUp' | 'parallel'`, `SweepTransitionKind = 'transformed' | 'rightCorner' | 'roundCorner'`, `SweepLawSpec`, `SweepSpineSpec`, `SweepOptions`.
  - Add additive `BRepKernel` methods (keeping all existing M0–M3.1a methods unchanged):
    - Read-only queries (bracketed by `checkpoint()` / `releaseSince(mark)`):
      - `evaluateEdgePointAndTangent(shapeId: ShapeId, edgeIndex: number, normalizedParam: number): EdgePointTangent`
      - `getFaceSurfaceAxis(shapeId: ShapeId, faceIndex: number): SurfaceAxisInfo`
    - Shape-producing methods (explicit `temps` cleanup in `finally`; never `releaseSince` around a returned handle):
      - `mirrorShape(shapeId: ShapeId, planeOrigin: Vec3, planeNormal: Vec3): ShapeWithEvolution`
      - `linearPatternShape(shapeId: ShapeId, offsets: readonly Vec3[], mode: PatternMode, includeSeed: boolean, booleanOptions: BooleanOpOptions): ShapeWithEvolution`
      - `circularPatternShape(shapeId: ShapeId, axisOrigin: Vec3, axisDirection: Vec3, anglesRad: readonly number[], mode: PatternMode, includeSeed: boolean, booleanOptions: BooleanOpOptions): ShapeWithEvolution`
      - `loftShape(sections: readonly LoftSectionInput[], options: LoftOptions): ShapeWithEvolution`
      - `sweepShape(profileFrame: SketchPlaneFrame, profileRegion: SketchProfileRegion, spine: SweepSpineSpec, options: SweepOptions): ShapeWithEvolution`
- **`packages/kernel/src/adapter/occt-wasm-kernel.ts`:**
  - **`evaluateEdgePointAndTangent`:** Inside `checkpoint()`/`releaseSince(mark)`, get `edge = getSubShapes(handle, 'edge')[edgeIndex]`, read `{ first, last } = curveParameters(edge)`, evaluate `param = first + normalizedParam * (last - first)`, return `{ point: fromOcctVec3(curvePointAtParam(edge, param)), tangent: vecNormalize(..., fromOcctVec3(curveTangent(edge, param))) }`.
  - **`getFaceSurfaceAxis`:** Inside `checkpoint()`/`releaseSince(mark)`, inspect `const data = this.#occt.surfaceData(face)`. Accept `'cylinder' | 'cone' | 'sphere' | 'torus'` returning `{ origin: fromOcctVec3(data.location), direction: vecNormalize(..., fromOcctVec3(data.axis)), surfaceKind: data.kind }`; throw `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` for non-axisymmetric surfaces (`plane`, `bspline`, etc.).
  - **`mirrorShape`:** Call `mirrorWithHistory(handle, toOcctVec3(planeOrigin), toOcctVec3(norm), inputFaceHashes, EVOLUTION_HASH_UPPER_BOUND)`. Check `if (!this.#occt.isValid(result) || this.#occt.getVolume(result) <= 0)` -> run `this.#occt.fixFaceOrientations(result)` (pushing raw result to `temps` so it is released in `finally`).
  - **`linearPatternShape` & `circularPatternShape`:** Never invoke raw `occt.linearPattern` / `occt.circularPattern` (which lack history and use `angle / count`).
    - For `mode === 'bodies'`: generate each non-zero transform via `occt.located(handle, affineMatrix12)` (exact 3×4 row-major translation or Rodrigues rotation matrix around `axisOrigin`, `axisDirection`, sharing topology in O(1)) — or `translateWithHistory`/`rotateWithHistory` — and pack `[...(includeSeed ? [handle] : []), ...copies]` via `makeCompound` (releasing all temporary handles in `finally`, never releasing input `handle`!).
    - For `mode === 'fuse'`: generate copies via `translateWithHistory` / `rotateWithHistory`, then fuse via `booleanOp(BooleanOp.Fuse, [base], others, { fuzzyValue, simplifyAngularTolerance, hashUpperBound, inputFaceHashes })` releasing all intermediate copies in `finally`.
  - **`loftShape`:** Build each section's healed closed outer wire (`#buildWireFromLoop(section.region.outerLoop, section.frame, options.wireHealingToleranceMm, temps)`). Align consecutive wire normals with the loft progression vector (`centroid[i+1] - centroid[i]`, or first-to-last fallback), calling `this.#occt.reverseShape(wire)` whenever `dot(sectionNormal, loftDir) < 0`. Create optional `startVertex` / `endVertex` via `this.#occt.makeVertex(x, y, z)`. Call `this.#occt.loftWithHistory(alignedWires, options.isSolid, options.ruled, [], EVOLUTION_HASH_UPPER_BOUND, vertices)`. If `!this.#occt.isValid(result)`, heal via `this.#occt.healSolid(result, options.wireHealingToleranceMm)`. Release all wires, vertices, and temp handles in `finally`.
  - **`sweepShape`:** Build planar profile face via `createPlanarFaceFromProfileWithEdges` (or internal helper returning face handle + `edgeEntityIds` so holed profiles sweep into hollow solids cleanly). Build spine wire either from ordered 2D sketch entities projected through their `SketchPlaneFrame` (`makeLineEdge`/`makeArcEdge`/`makeCircleEdge` + `makeWire` + `healWire`) OR from resolved solid edge indices (`getSubShapes(sourceHandle, 'edge')` + `makeWire` + `healWire`). Build `SweepFullOptions`:
    - `mode`: default `SweepMode.Fixed` (map `'fixed' | 'frenet' | 'fixedUp' | 'parallel'`, passing `up` for `'fixedUp'`)
    - `transitionMode`: default `TransitionMode.Transformed`
    - `curvilinearEquivalence: false` (explicitly locked false per ADR 010 §5.3)
    - `withContact`, `withCorrection` forwarded cleanly
    - `tol3d: options.tol3dMm`, `boundTol: options.boundTolMm`, `tolAngular: options.tolAngularRad` (sourced strictly from `PRECISION_PROFILES`)
    - If `options.law` is `'linear'` or `'sCurve'`: set `law: SweepLaw.Linear | SweepLaw.SCurve`, `lawLength: this.#occt.getLength(spineWire)`, `lawEndFactor: options.law.endFactor` (assert `lawLength > 0` and `endFactor > 0`).
    - Call `this.#occt.sweepWithHistory(profileFace, spineWire, inputFaceHashes, EVOLUTION_HASH_UPPER_BOUND, sweepOpts)` and release all temps in `finally`.

### 4. Increment D — Feature Schema, `DocumentSession` Integration & Minimal `packages/app` Shims
- **`packages/kernel/src/document/feature-schema.ts`:**
  - Extend `FeatureKind` with `'datumPlane' | 'datumAxis' | 'mirror' | 'linearPattern' | 'circularPattern' | 'loft' | 'sweep'`.
  - Extend `RevolveAxis` with `{ readonly kind: 'datumAxis'; readonly datumFeatureId: FeatureId }`.
  - Define serializable param interfaces & validators/normalizers:
    - `DatumPlaneFeatureParams`: `{ readonly definition: DatumPlaneDefinition }`
    - `DatumAxisFeatureParams`: `{ readonly definition: DatumAxisDefinition }`
    - `MirrorFeatureParams`: `{ readonly targetFeatureId: FeatureId; readonly plane: SketchPlaneRef; readonly keepOriginal?: boolean | undefined; readonly operation?: 'new' | 'join' | undefined }`
    - `LinearPatternFeatureParams`: `{ readonly targetFeatureId: FeatureId; readonly direction1: Vec3; readonly spacing1: number; readonly count1: number; readonly direction2?: Vec3 | undefined; readonly spacing2?: number | undefined; readonly count2?: number | undefined; readonly mode: PatternMode; readonly includeSeed?: boolean | undefined }` (validate `count1 >= 1`, `count2 >= 1`, `2 <= count1 * count2 <= 200`, positive finite spacings, non-zero direction vectors)
    - `CircularPatternSpacing`: `{ readonly kind: 'equalFullCircle' } | { readonly kind: 'totalSpan'; readonly totalAngleRad: number } | { readonly kind: 'stepAngle'; readonly stepAngleRad: number }`
    - `PatternAxisRef`: `{ readonly kind: 'datumAxis'; readonly datumFeatureId: FeatureId } | { readonly kind: 'explicit3D'; readonly origin: Vec3; readonly direction: Vec3 }`
    - `CircularPatternFeatureParams`: `{ readonly targetFeatureId: FeatureId; readonly axis: PatternAxisRef; readonly count: number; readonly spacing: CircularPatternSpacing; readonly mode: PatternMode; readonly includeSeed?: boolean | undefined }` (validate integer `2 <= count <= 200`, non-zero angles)
    - `LoftSectionRef`: `{ readonly sketchFeatureId: FeatureId; readonly profileId?: SketchProfileId | undefined }`
    - `LoftFeatureParams`: `{ readonly sections: readonly LoftSectionRef[]; readonly isSolid?: boolean | undefined; readonly ruled?: boolean | undefined; readonly startVertex?: Vec3 | undefined; readonly endVertex?: Vec3 | undefined; readonly operation?: BooleanOperationKind | undefined; readonly targetFeatureIds?: readonly FeatureId[] | undefined }` (validate `sections.length >= 2`)
    - `SweepSpineRef`: `{ readonly kind: 'sketchEntities'; readonly sketchFeatureId: FeatureId; readonly entityIds?: readonly SketchEntityId[] | undefined } | { readonly kind: 'solidEdges'; readonly sourceFeatureId: FeatureId; readonly edges: readonly TopoEdgeSelector[] }`
    - `SweepFeatureParams`: `{ readonly profileSketchFeatureId: FeatureId; readonly profileId?: SketchProfileId | undefined; readonly spine: SweepSpineRef; readonly mode?: SweepModeKind | undefined; readonly up?: Vec3 | undefined; readonly transitionMode?: SweepTransitionKind | undefined; readonly withContact?: boolean | undefined; readonly withCorrection?: boolean | undefined; readonly law?: SweepLawSpec | undefined; readonly operation?: BooleanOperationKind | undefined; readonly targetFeatureIds?: readonly FeatureId[] | undefined }`
  - Update `FeatureNode`, `FeatureInput`, `FeatureUpdatePatch`, `KindSequenceCounters`, `EvaluatedFeature` (`datumPlane` carries `frame: SketchPlaneFrame, volume: 0, boundingBox: null, mesh: null`; `datumAxis` carries `axis: DatumAxisFrame, volume: 0, boundingBox: null, mesh: null`), `cloneFeatureNode`, `cloneDocumentState`, `defaultFeatureName`, and `getFeatureSignature`.
- **`packages/kernel/src/document/document-session.ts`:**
  - Add zero-handle `#datumPlaneCache` and `#datumAxisCache` (cleaned on delete/undo/redo/dispose; zero OCCT handles).
  - Unify plane resolution (`#resolvePlaneRef(planeRef, featureId)`) so `sketch`, `datumPlane`, `datumAxis.planeIntersection`, and `mirror` all share one clean resolver supporting `'origin' | 'planarFace' | 'datumPlane'`.
  - Update `revolve` to resolve `axis.kind === 'datumAxis'` from `#datumAxisCache`.
  - Wire evaluation, dependency signatures, `#consumedTargets` rules (`mirror` consumes target when `operation === 'join'` or `keepOriginal === false`; `linearPattern`/`circularPattern` consumes target when `includeSeed !== false`; `loft`/`sweep` consumes targets when `operation !== 'new'`), transactional rollback, STEP export compatibility, and read-only `getDatumPlaneFrame(id)` / `getDatumAxisFrame(id)`.
- **`packages/kernel/src/index.ts`:** Export all new datum, mirror, pattern, loft, and sweep types/helpers cleanly.
- **Minimal `packages/app` Compile-Time Exhaustiveness Shims Only (Same Pattern as `M2.2` & `M3.1a`):**
  - **`packages/app/src/ui/dom.ts`:** Add `'datumPlane' | 'datumAxis' | 'mirror' | 'linearPattern' | 'circularPattern' | 'loft' | 'sweep'` to `IconName` and `ICON_PATHS`.
  - **`packages/app/src/ui/state.ts`:**
    1. Exclude `'datumPlane'` and `'datumAxis'` alongside `'sketch'` inside `listUpstreamSolidFeatures`.
    2. Guard `revolve` axis in `createDraftFromFeature` (`feature.params.axis.kind === 'explicit2D'`) and return `null` for the 7 new `FeatureKind`s until `M3.1c`.
    3. Add concise `formatFeatureSummary` cases for the 7 new `FeatureKind`s and handle `plane.kind === 'datumPlane'` in the `'sketch'` case.
  - Update any other exhaustive switch in `packages/app/src/` only if `npm run typecheck` flags it — do NOT alter existing M1/M2 UI behavior, viewport, Worker RPCs, or Playwright tests.

### 5. Verification Tests (`packages/kernel/tests/`)
- **`packages/kernel/tests/datums-and-patterns.test.ts` (New):**
  - **M3.1a Hardening Regression:** Outward closed-hollow shell (`facesToRemove: []`, `direction: 'outward'`) retains persistent outer/inner tags and supports a downstream feature referencing a tagged face; zero leaked handles on forced invalid fillet/chamfer error paths.
  - **Datum Planes & Axes (Zero-Handle Check):** Verify all 4 `DatumPlane` modes (`offsetFromPlane`, `throughThreePoints`, `normalToEdgeAtParam`, `midPlane`) and all 3 `DatumAxis` modes (`twoPoints`, `cylinderFaceAxis` on a translated cylinder, `planeIntersection` of two orthogonal/tilted planes) produce exact analytical frames, assert `kernel.getActiveShapeCount() === 0` for a datum-only document, attach a `Sketch` onto a `DatumPlane` -> `Extrude`, and `Revolve` a sketch around a `DatumAxis` (verifying exact analytical volume!).
  - **Mirror:** Mirror an asymmetric boss across a `DatumPlane` and Origin `YZ` plane with: (a) `keepOriginal: true, operation: 'new'` (total volume `= 2 × V`, positive valid volume), (b) `keepOriginal: false` (total volume `= V`, reflected bounding box), and (c) `keepOriginal: true, operation: 'join'` across a touching face (fused solid volume `= 2 × V`, no duplicate tags).
  - **LinearPattern:** 1D (`count1 = 4, spacing1 = 15`) and 2D (`3 × 2`) grid in both `mode: 'bodies'` (exact `N × V`, downstream Fillet works on patterned compound via M3.1a multi-solid unwrapping!) and `mode: 'fuse'` (overlapping struts fuse cleanly into exact analytical union volume).
  - **CircularPattern (Test #1 Explicit Angular Contract):** Verify all 3 `CircularPatternSpacing` modes around a `DatumAxis` (including `cylinderFaceAxis`):
    - `equalFullCircle` (`count = 6` -> centroids at exact `0°, 60°, 120°, 180°, 240°, 300°`, matching horology wheel/bolt-circle geometry),
    - `totalSpan` (`totalAngleRad = Math.PI / 2`, `count = 4` -> exact `0°, 30°, 60°, 90°` — explicitly proving we do NOT suffer from raw `occt.circularPattern`'s `0°..67.5°` quirk!),
    - `stepAngle` (`stepAngleRad = Math.PI / 4`, `count = 4` -> exact `0°, 45°, 90°, 135°`),
    - both `mode: 'bodies'` and `mode: 'fuse'`, plus multi-step `undo()`/`redo()` and `getActiveShapeCount() === 0`.
- **`packages/kernel/tests/loft-and-sweep.test.ts` (New):**
  - **Loft:**
    - Square-to-square frustum (`20×20` at `z = 0` to `10×10` at `z = 12`, `ruled: true`) matching exact analytical frustum volume `h/3 * (A1 + A2 + sqrt(A1*A2)) = 12/3 * (400 + 100 + 200) = 2800.0 mm³`.
    - Smooth 3-section loft (`ruled: false`) + **flipped-plane orientation alignment test** (second sketch on a `DatumPlane` with `flipNormal: true`) verifying zero hourglass twist and valid positive volume.
    - Loft with apex `endVertex` (pyramid: `20×20` base at `z = 0` to apex `[10, 10, 15]` -> exact analytical volume `1/3 * 400 * 15 = 2000.0 mm³`).
    - Downstream persistent tag check (e.g., Fillet on a lofted cap edge) + STEP export validity.
  - **Sweep:**
    - Circular profile (`R = 3 mm`) swept along a straight 2D sketch line (`L = 20 mm`) -> exact cylinder volume `π * 9 * 20` (`< 1e-2 mm³`).
    - Rectangular profile (`4×4 mm`) swept along an L-shaped / curved arc sketch spine with `SweepMode.Fixed` + `TransitionMode.Transformed` -> exact Pappus/analytical volume.
    - **Scaling law (`SweepLaw.Linear`, `endFactor = 0.5`):** Square `4×4` swept `L = 12 mm` along straight spine verifying automatic `lawLength = getLength(spine)` produces exact frustum volume `12/3 * (16 + 4 + 8) = 112.0 mm³`!
    - **Solid-edge spine sweep:** Sweep a small profile along a tagged edge of an upstream solid (`spine.kind === 'solidEdges'`, `operation: 'cut'` or `'new'`).
    - **Multi-Profile Precision Verification:** Run sweeps under `horology` (`tol3d = 1e-5`, watch-scale `0.4 mm` profile), `machining` (`tol3d = 1e-4`), and `leather` (`tol3d = 1e-2`, `300 mm` bag strap profile) verifying valid solids, STEP export, deterministic `undo()`/`redo()`, and `kernel.getActiveShapeCount() === 0` after `session.dispose()` on every test.
- **`packages/kernel/tests/boundaries.test.ts`:** Existing boundary check automatically covers `packages/kernel/src/datum/` and confirms zero DOM/Three.js imports.

## Non-Goals (Anti-Scope-Drift)
- Leave all `M3.1c` UI work untouched: no new ribbon buttons, no PropertyManagers, no 3D viewport datum rendering or edge picking, no Worker RPC additions, and no new Playwright specs. Keep `packages/app` edits strictly to the compile-time exhaustiveness shims in `dom.ts` and `state.ts`.
- Do not install `clipper2-ts` or touch SVG/DXF exporters (`M3.2`).
- Do not weaken numeric tolerances, skip tests, or alter existing assertions in any M0–M3.1a test file.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–65% context**.
- Hard ceiling: **70% context**. Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP labeled `wip(m3.1b): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1b.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and exit cleanly for `@planner`.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m3-1b-datums-patterns-loft-sweep` from current green `main`.
2. Implement cleanly in vertical increments, running `npm run typecheck` and `npm run test:unit` after each increment:
   - Increment A: `precision-profile.ts` sweep tolerances + the 3 `M3.1a` `@verifier` hardening fixes in `occt-wasm-kernel.ts`.
   - Increment B: `datum/datum-geometry.ts` + `sketch-schema.ts` `datumPlane` ref + read-only `evaluateEdgePointAndTangent` & `getFaceSurfaceAxis`.
   - Increment C: `topology-naming.ts` + `brep-kernel.ts` + `occt-wasm-kernel.ts` (`mirrorShape`, `linearPatternShape`, `circularPatternShape`, `loftShape`, `sweepShape`).
   - Increment D: `feature-schema.ts`, `document-session.ts`, `index.ts`, minimal `packages/app` shims (`dom.ts`, `state.ts`), plus `datums-and-patterns.test.ts` and `loft-and-sweep.test.ts`.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, Vitest with `getActiveShapeCount() === 0`, Vite production build, headless Playwright E2E across all 4 specs with 0 console/page/WebGL errors and 0 skipped tests).
4. **Layer 2 (Live Browser Playtest):** Explicitly record `Layer 2 Live Browser Playtest: N/A (kernel-only slice)` per ADR 009.
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` (or `/home/dac/.local/share/mise/installs/gh/latest/gh_2.105.0_linux_amd64/bin/gh auth status`) and record exact readiness honestly (do not push to remote unless explicitly requested).
6. Invoke `@verifier` to independently audit `git diff`, zero DOM/Three.js imports in `packages/kernel`, zero-handle datum storage, explicit `CircularPatternSpacing` accuracy, Sweep `PrecisionProfile` tolerance plumbing & `curvilinearEquivalence: false`, Loft wire-winding alignment, `M3.1a` hardening fixes, deterministic undo/redo, and Layer 1–3 evidence against `NORTH-STAR.md`, `01-sjcad-invariants.md`, ADR 009, and ADR 010.
7. Commit verified changes on `feat/m3-1b-datums-patterns-loft-sweep`, update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1b.md`, and conclude with a copy-ready Coordinator/Planner Next Chat Prompt per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Analytical Accuracy):** `npm run verify` passes 100% headless (`5/5` tsconfigs, Vite production build, all 4 Playwright E2E specs with 0 console/page/WebGL errors, and all Vitest suites including `datums-and-patterns.test.ts` and `loft-and-sweep.test.ts` verifying zero-handle datums, exact analytical Mirror/LinearPattern/CircularPattern (`equalFullCircle`/`totalSpan`/`stepAngle`)/Loft frustum+pyramid+flipped-plane/Sweep+Linear-law volumes across `horology`/`machining`/`leather`, outward closed-hollow shell topology survival, and `getActiveShapeCount() === 0`).
- **Check 2 (Architectural Boundary & Safety Guard):** `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, `occt-wasm` isolated strictly inside `adapter/occt-wasm-kernel.ts`, zero WASM handles held by `DatumPlane`/`DatumAxis`, no calls to raw `occt.circularPattern`/`linearPattern`, `SweepMode.Fixed` + `TransitionMode.Transformed` + `curvilinearEquivalence: false` + `PRECISION_PROFILES` sweep tolerances enforced, deterministic undo/redo for all 7 new feature kinds, and zero UI/M3.1c/M3.2 spillover.
- **Check 3 (Handoff & Honesty Guard):** Session completes below 70% context with zero compaction, records `Layer 2: N/A (kernel-only slice)` and honest Layer 3 `gh` preflight status in `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1b.md`, and explicitly flags any OCCT loft/sweep/pattern edge cases encountered rather than relaxing tolerances or hiding limitations.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Folded the 3 targeted `M3.1a` `@verifier` hardening notes (`finalHandle` assignment order, `filletShape` empty-target guard, outward closed-hollow shell `inputIdx = 1 -> 0` remapping) into Increment A so latent handle/topology debt is closed immediately with regression tests.
  - Turned the locked Test #1 `circularPattern` finding (`angle / count` step quirk) into an unambiguous discriminated `CircularPatternSpacing` (`equalFullCircle | totalSpan | stepAngle`) contract backed by `rotateWithHistory`/`located`, eliminating silent angle bugs for horology wheels and bolt circles.
  - Added R5 §2.3 `sweepTol3dMm`/`sweepBoundTolMm`/`sweepTolAngularRad` onto `PrecisionProfile` and locked `SweepMode.Fixed`, `TransitionMode.Transformed`, `curvilinearEquivalence: false`, and automatic `lawLength = occt.getLength(spine)` directly against verified `occt-wasm@5.18.1` `.d.ts` signatures.
  - Caught two concrete `packages/app/src/ui/state.ts` compile/runtime seams (`listUpstreamSolidFeatures` excluding datums, `createDraftFromFeature` narrowing `revolve` `explicit2D` axis) via direct source inspection so `M3.1b` stays cleanly `kernel-only` with zero typecheck surprises.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Layer 1 Contract & Analytical Accuracy, Architectural Boundary & Safety Guard, Handoff & Honesty Guard).
