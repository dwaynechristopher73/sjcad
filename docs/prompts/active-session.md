# Active Next Session Prompt — Milestone 3 Slice M3.1a: Persistent Topological Naming (`EvolutionData.*Indexed`), Compound Unwrapping & Solid Dressing (`Fillet`, `Chamfer`, `Shell`, `Boolean`)

> **Status:** ACTIVE NEXT (base: `main` `35cb4b1`; Milestone 2 is 100% complete — `M2.3b` PR #3 merged with Layer 3 GitHub Actions CI run [`45206444974`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45206444974) green).
> **Goal:** Execute the registered `M3.1` Test #1 `occt-wasm@5.18.1` spike and implement **Milestone 3 Slice `M3.1a`** in `packages/kernel` (100% headless, zero DOM/Three.js imports) plus minimal compile-time exhaustiveness shims in `packages/app`: collision-free `EvolutionData.*Indexed` persistent topological naming (`TopologyTagTable`, `TopoFaceSelector`, `TopoEdgeSelector`), mandatory `TopoDS_Compound` unwrapping, read-only `checkpoint()`/`releaseSince()` arena discipline, R5 §2.3 `PrecisionProfile` tolerance plumbing, and full parametric `DocumentSession` support for **Fillet**, **Chamfer**, **Shell**, and standalone **Boolean** with deterministic undo/redo and zero WASM handle leaks.

---

## Copy-Ready Prompt (Paste into Your Fresh Gemini Builder Session)

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these repository files in order before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs: `docs/decisions/010-sketcher-ui-and-m3-topology.md` (§5), `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/005-sketch-solver.md`
4. Relevant Research Spec: `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` (Part 2 — Sections 2.1, 2.2, 2.3, and Summary of Remaining Unverified Items #2)
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`
6. Existing source files to inspect before editing:
   - `packages/kernel/src/port/brep-kernel.ts`
   - `packages/kernel/src/adapter/occt-wasm-kernel.ts`
   - `packages/kernel/src/document/feature-schema.ts`
   - `packages/kernel/src/document/document-session.ts`
   - `packages/kernel/src/sketch/sketch-schema.ts`
   - `packages/kernel/src/precision/precision-profile.ts`
   - `packages/kernel/src/index.ts`
   - `packages/app/src/ui/dom.ts`, `packages/app/src/ui/state.ts` (minimal compile-time exhaustiveness shims only)
   - `node_modules/occt-wasm/dist/index.d.ts` & `types.d.ts` (verified `EvolutionData`, `OcctError.faultyEdges`, `curvePointAtParam`, `curveTangent`, `curveParameters`, `curveLength`, `edgeToFaceMap`, `subShapeHashes`, `checkpoint`, `releaseSince`)

- **Active Slice ID:** `M3.1a`
- **Target Git Branch:** `feat/m3-1a-topology-and-solid-dressing` (create from current green `main`)
- **Slice Classification:** `kernel-only` (ADR 009 Layer 1 headless `npm run verify` mandatory; Layer 2 Live Browser Playtest explicitly `N/A (kernel-only slice)`; Layer 3 `gh` preflight)
- **Active Precision Profiles Tested:** `horology` (`1e-4 mm`), `machining` (`1e-3 mm`), `leather` (`5e-2 mm`)

## Goal
Based on the repository context, ADR 010 §5, and R5 Part 2 above, run the registered M3.1 Test #1 `occt-wasm@5.18.1` empirical spike and implement **Milestone 3 Slice `M3.1a`** end-to-end in headless `packages/kernel` (with minimal compile-time exhaustiveness shims in `packages/app` only):
1. Collision-free `EvolutionData.*Indexed` persistent topological naming (`TopologyTagTable`, `TopoFaceSelector`, `TopoEdgeSelector`, adjacent-face-pair edge tags, deterministic centroid-sorted splits, geometric-fingerprint fallback, and `MISSING_TOPOLOGY_REF` / `FAULTY_EDGES` diagnostics).
2. Adapter safety upgrades in `OcctWasmBRepKernel`: mandatory `TopoDS_Compound` unwrapping (`#extractSolids`), `checkpoint()`/`releaseSince(mark)` arena cleanup on read-only queries, explicit `finally` cleanup on shape-producing methods, and full R5 §2.3 `PrecisionProfile` tolerance plumbing.
3. Core solid-dressing features in `BRepKernel`, `feature-schema.ts`, and `DocumentSession`: **Fillet** (constant & per-edge variable `{ start, end }`), **Chamfer** (symmetric, 2-distance, distance-angle with radian-to-degree conversion), **Shell** (inward/outward, `facesToRemove`, `JoinType.Arc | Intersection`), and standalone **Boolean** (`union` / `subtract` / `intersect`, optional `keepTools`), all with persistent topology propagation, deterministic undo/redo, and zero WASM handle leaks (`getActiveShapeCount() === 0`).

## Exact Scope & File Plan

### 1. Registered Pre-Implementation Spike (Execute First)
- **`packages/kernel/tests/m3-1-spike.test.ts` (New):**
  - Empirically verify and lock in Vitest (and record exact findings in your session handoff report so `M3.1b` consumes them directly):
    1. `occt.shell` / `occt.shellWithHistory` offset sign convention: positive `thickness` offsets remaining walls **inward**; verify whether `-thickness` reliably produces an **outward** shell and whether `facesToRemove = []` creates a valid closed hollow cavity.
    2. `occt.circularPattern(shape, center, axis, angle, count)` exact `angle` semantics (**per-step** vs. **total sweep** in radians, and whether `count` includes the seed instance at `i = 0`).
    3. `EvolutionData.*Indexed` output layout on `booleanOp(..., { hashUpperBound: 1_000_003, inputFaceHashes })`, `extrudeWithHistory`, `revolveWithHistory`, `filletWithHistory`, `chamferWithHistory`, and `shellWithHistory` (confirming `resultCounts`, `modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edgeGeneratedIndexed`, `firstShapeIndexed`, `lastShapeIndexed`, and `getActiveShapeCount() === 0`).

### 2. `packages/kernel` — Persistent Topological Naming Engine (100% Headless)
- **`packages/kernel/src/topology/topology-naming.ts` (New):**
  - Define pure-TypeScript, `occt-wasm`-free topological contracts:
    - `TopoFaceSelector`: `{ readonly topoTag?: string | undefined; readonly faceIndex: number; readonly normalHint: Vec3; readonly centroidHint: Vec3; readonly areaHint?: number | undefined; }`
    - `TopoEdgeSelector`: `{ readonly topoTag?: string | undefined; readonly edgeIndex: number; readonly midPointHint: Vec3; readonly tangentHint: Vec3; readonly lengthHint?: number | undefined; }`
    - `FaceDescriptor`: `{ readonly faceIndex: number; readonly topoTag: string; readonly surfaceKind: string; readonly normal: Vec3; readonly centroid: Vec3; readonly area: number; }`
    - `EdgeDescriptor`: `{ readonly edgeIndex: number; readonly topoTag: string; readonly curveKind: string; readonly midPoint: Vec3; readonly tangent: Vec3; readonly length: number; readonly adjacentFaceIndices: readonly number[]; readonly isSeam: boolean; }`
    - `TopologyTagTable`: `{ readonly faceTags: readonly string[]; readonly edgeTags: readonly string[]; }`
    - `BRepEvolution`: kernel-port-neutral mirror of OCCT's positional `*Indexed` arrays (`resultFaceCount`, `resultEdgeCount`, `modifiedIndexed`, `generatedIndexed`, `deletedIndexed`, `edgeModifiedIndexed`, `edgeGeneratedIndexed`, `edgeDeletedIndexed`, `firstShapeIndexed`, `lastShapeIndexed`, `spineGeneratedIndexed`).
    - Typed diagnostics/errors: `TopologyErrorCode = 'MISSING_TOPOLOGY_REF' | 'FAULTY_EDGES' | 'INVALID_SOLID_OPERATION'` and `TopologyOperationError` carrying optional `faultyEdgeIndices?: readonly number[]` and `faultyEdgeTags?: readonly string[]`.
  - Implement deterministic tag builders & propagators:
    - `buildPrimitiveTopologyTags(featureId, kind, faces, edgeAdjacency)` -> `:box:xMin..zMax`, `:cylinder:bottom|top|lateral`, `:sphere:surface`.
    - `buildSweepTopologyTags(featureId, sketchFeatureId, profileEdgeEntityIds, evolution, faces, edgeAdjacency)` -> `:capStart`, `:capEnd`, `:wall:<sketchId>:<entityId>` (using `firstShapeIndexed`, `lastShapeIndexed`, `edgeGeneratedIndexed`).
    - `propagateTopologyTags(featureId, opKind, parentTables, evolution, resultFaces, resultEdges)` -> propagates `modifiedIndexed` / `generatedIndexed` / `edgeGeneratedIndexed` (e.g., `feat-k:blend:<parentEdgeTag>` for fillet/chamfer), orders split faces (`m > 1`) deterministically as `parentTag#split0`, `#split1` by lexicographic `(centroid.x, centroid.y, centroid.z)` (`1e-5 mm` tie tolerance), and derives canonical adjacent-face-pair edge tags (`edge(sortedTagA, sortedTagB)#k` via `adjacentFaceIndices`, disambiguated by lexicographic midpoint) so boolean intersection edges have stable persistent names.
    - `resolveFaceSelector(selector, faces, table)` & `resolveEdgeSelector(selector, edges, table)`: (1) exact `topoTag` match -> (2) split-prefix `topoTag#split*` geometric score -> (3) full geometric fingerprint `(normalHint, centroidHint, areaHint)` or `(midPointHint, tangentHint, lengthHint)` -> (4) throw `TopologyOperationError('MISSING_TOPOLOGY_REF', ...)` (never silently pick an unrelated face/edge).
- **`packages/kernel/src/sketch/sketch-schema.ts`:**
  - Add optional `readonly topoTag?: string | undefined` and `readonly areaHint?: number | undefined` onto `PlanarFaceSelector` so it is structurally compatible with `TopoFaceSelector` while staying 100% backwards-compatible with M2 sketches.

### 3. `packages/kernel` — B-Rep Kernel Port & Verified `occt-wasm@5.18.1` Adapter Upgrades
- **`packages/kernel/src/port/brep-kernel.ts`:**
  - Add history-bearing result type `ShapeWithEvolution { readonly shapeId: ShapeId; readonly evolution: BRepEvolution; }` and edge/face descriptor/option types (`FilletEdgeSpec`, `ChamferEdgeSpec`, `ShellJoinType = 'arc' | 'intersection'`, `ShellOptions`, `BooleanOpOptions`).
  - Add additive `BRepKernel` methods (preserving all existing M0–M2 methods intact for zero breakage):
    - `getFaceDescriptors(shapeId: ShapeId): readonly Omit<FaceDescriptor, 'topoTag'>[]`
    - `getEdgeDescriptors(shapeId: ShapeId): readonly Omit<EdgeDescriptor, 'topoTag'>[]`
    - `createPlanarFaceFromProfileWithEdges(...)` (or helper mapping `getSubShapes(face, 'edge')` *after* `makeFace`/`addHolesInFace` back to originating `SketchEntityId` per R5 §2.1 edge-indexing gotcha — never hashing pre-`makeWire` edges).
    - `extrudeShapeWithHistory(...)`, `revolveShapeWithHistory(...)`, `booleanOpWithHistory(op, baseId, toolIds, fuzzyToleranceMm, simplifyAngularToleranceRad)`
    - `filletShape(shapeId, edges: readonly FilletEdgeSpec[], minFeatureSizeMm): ShapeWithEvolution`
    - `chamferShape(shapeId, edges: readonly ChamferEdgeSpec[], minFeatureSizeMm): ShapeWithEvolution`
    - `shellShape(shapeId, removeFaceIndices: readonly number[], thicknessMm: number, options: ShellOptions): ShapeWithEvolution`
- **`packages/kernel/src/adapter/occt-wasm-kernel.ts`:**
  - **Mandatory `TopoDS_Compound` Unwrapping (`#extractSolids`):** Check `isSolid` / `isCompound` + `getSubShapes(shape, 'solid')` before calling solid-only operations (`filletWithHistory`, `chamferWithHistory`, `chamferDistAngleWithHistory`, `shellWithHistory`, `healSolid`). For single-solid compounds, operate on `solids[0]` and release temporary sub-handles in `finally`; for multi-solid compounds, map targeted edges/faces to their owning solid, apply per affected solid, re-wrap unchanged + modified solids via `makeCompound`, and release all temps in `finally`.
  - **WASM Arena Discipline (ADR 010 §5.5):** Bracket read-only inspection methods (`getPlanarFaces`, `getFaceDescriptors`, `getEdgeDescriptors`) with `const mark = this.#occt.checkpoint(); try { ... } finally { this.#occt.releaseSince(mark); }`. Keep shape-producing methods strictly on explicit `temps: ShapeHandle[]` cleanup in `finally` (never `releaseSince(mark)` on a method that returns a surviving `ShapeHandle`).
  - **History Collection:** Pass `hashUpperBound: 1_000_003` and `inputFaceHashes` (`subShapeHashes(h, 'face', 1_000_003)`) into `booleanOp`, `extrudeWithHistory`, `revolveWithHistory`, `filletWithHistory`, `chamferWithHistory`, `chamferDistAngleWithHistory`, and `shellWithHistory`, converting OCCT's `EvolutionData` into port-neutral `BRepEvolution`.
  - **Fillet/Chamfer Safety & Error Diagnostics:**
    - Filter seam edges (`edgeToFaceMap` reporting identical face on both sides) and degenerate edges (`curveLength(edge) <= minFeatureSizeMm`).
    - Convert SJ Cad canonical `angleRad` to `angleDeg = (angleRad * 180) / Math.PI`, asserting `0 < angleDeg < 90`, before calling `chamferDistAngleWithHistory`.
    - Catch `OcctError`; when `error.faultyEdges` is populated, match handles back to 0-based `edgeIndex` (via `isSame`) and throw `TopologyOperationError('FAULTY_EDGES', ..., { faultyEdgeIndices })`.
  - **Shell Safety:** Accept only `JoinType.Arc | JoinType.Intersection` (never `JoinType.Tangent`); apply the exact sign convention verified in Test #1 for `'inward' | 'outward'` shell direction and pull `tolerance` from `PrecisionProfile` per R5 §2.3 (`horology: 1e-5`, `machining: 1e-4`, `leather: 1e-3`).
  - **Full `PrecisionProfile` Tolerance Plumbing:** Add helper/fields on `PrecisionProfile` (or derive cleanly from `PRECISION_PROFILES[id]` per R5 §2.3 matrix: `booleanSimplifyAngularTolRad`: `1e-4` / `1e-4` / `5e-4`; `shellToleranceMm`: `1e-5` / `1e-4` / `1e-3`).

### 4. `packages/kernel` — Parametric Feature Schema & `DocumentSession` Integration
- **`packages/kernel/src/document/feature-schema.ts`:**
  - Extend `FeatureKind` with `'fillet' | 'chamfer' | 'shell' | 'boolean'`.
  - Define serializable parameter schemas:
    - `FilletFeatureParams`: `{ targetFeatureId: FeatureId; edges: readonly TopoEdgeSelector[]; radius: number | { readonly start: number; readonly end: number }; perEdgeRadii?: readonly (number | { readonly start: number; readonly end: number })[] | undefined; }`
    - `ChamferMode`: `{ kind: 'symmetric'; distance: number }` | `{ kind: 'twoDistance'; distance1: number; distance2: number; referenceFace?: TopoFaceSelector | undefined }` | `{ kind: 'distanceAngle'; distance: number; angleRad: number; referenceFace?: TopoFaceSelector | undefined }`
    - `ChamferFeatureParams`: `{ targetFeatureId: FeatureId; edges: readonly TopoEdgeSelector[]; mode: ChamferMode; }`
    - `ShellFeatureParams`: `{ targetFeatureId: FeatureId; facesToRemove: readonly TopoFaceSelector[]; thickness: number; direction: 'inward' | 'outward'; joinType?: ShellJoinType | undefined; }`
    - `BooleanFeatureParams`: `{ operation: 'union' | 'subtract' | 'intersect'; baseFeatureId: FeatureId; toolFeatureIds: readonly FeatureId[]; keepTools?: boolean | undefined; }`
  - Add normalizers, validators (`radius > 0`, `distance > 0`, `0 < angleRad < Math.PI / 2`, `thickness > 0`), `KindSequenceCounters` fields, `FeatureNode`, `FeatureInput`, `FeatureUpdatePatch`, `EvaluatedFeature`, `cloneFeatureNode`, `defaultFeatureName`, and `getFeatureSignature`.
- **`packages/kernel/src/document/document-session.ts`:**
  - Store `topology: TopologyTagTable` on every `CachedBody`.
  - Populate & propagate `TopologyTagTable` across primitives, `extrude`, `revolve`, `fillet`, `chamfer`, `shell`, and `boolean` (updating `Sketch` planar-face attachment to resolve via `resolveFaceSelector` with `topoTag` primary + geometric fallback).
  - Mark target solids of `fillet`, `chamfer`, `shell`, and `boolean` (`baseFeatureId`, plus `toolFeatureIds` unless `keepTools === true`) in `#consumedTargets` so total visible volume, tessellation, and STEP export stay exact.
  - Expose read-only `getFeatureFaces(featureId): readonly FaceDescriptor[]` and `getFeatureEdges(featureId): readonly EdgeDescriptor[]` (with persistent `topoTag`s populated, ready for `M3.1c` viewport picking).
  - Preserve full deterministic multi-step undo/redo and zero WASM handle leaks (`getActiveShapeCount() === 0`).
- **`packages/kernel/src/index.ts`:** Export all new topology, selector, diagnostic, and feature types/helpers cleanly.

### 5. Minimal `packages/app` Compile-Time Exhaustiveness Shims Only (Same Pattern as `M2.2`)
- **`packages/app/src/ui/dom.ts`:** Add `'fillet' | 'chamfer' | 'shell' | 'boolean'` to `IconName` and `ICON_PATHS`.
- **`packages/app/src/ui/state.ts`:** Handle `'fillet' | 'chamfer' | 'shell' | 'boolean'` in `createDraftFromFeature` (return `null` until `M3.1c` PropertyManagers) and `formatFeatureSummary` (concise human-readable summaries).
- Update any other exhaustive `FeatureKind` switch in `packages/app/src/` only if `npm run typecheck` flags it — do NOT alter existing M1/M2 UI behavior, ribbon, viewport, or Playwright tests.

### 6. Verification Tests (`packages/kernel/tests/`)
- **`m3-1-spike.test.ts`:** Empirical verification of `occt.shell` outward sign & hollow cavity, `occt.circularPattern` angle semantics, and `EvolutionData.*Indexed` layouts.
- **`topology-naming.test.ts`:**
  - Primitive & Extrude/Revolve semantic tag generation (`wall:<sketchId>:<entityId>`, `capStart`, `capEnd`).
  - Upstream parametric edit resilience:
    1. Extrude a `horology` watch plate -> add a Fillet on a tagged top edge AND attach a Sketch on a tagged planar face -> **edit an upstream sketch dimension AND insert/toggle an upstream Cut pocket that splits/shifts face & edge indices** -> assert downstream Fillet and Sketch-on-Face still resolve the exact persistent `topoTag` with valid expected volumes!
    2. Split-face determinism (`#split0` / `#split1` centroid ordering).
    3. Adjacent-face-pair edge naming across boolean intersection edges.
    4. Deleted-topology honesty: removing a referenced face/edge throws `TopologyOperationError('MISSING_TOPOLOGY_REF')` instead of corrupting an unrelated face.
- **`solid-dressing.test.ts`:**
  - **Fillet:** Constant fillet on box (`20×20×10`, `R=2`) matching exact analytical volume (`4000 - 4*(4 - Math.PI)*10` for 4 vertical edges, `< 1e-2 mm³`); variable fillet `{ start: 1, end: 3 }`; **Fillet directly on a Boolean Cut compound** (verifying mandatory `TopoDS_Compound` unwrapping!); oversized radius (`R=50` on `10 mm` box) throwing `TopologyOperationError` with `code === 'FAULTY_EDGES'`.
  - **Chamfer:** Symmetric (`d=2` -> exact analytical prism volume removed `0.5 * d² * L`), 2-distance (`d1=1, d2=3`), and distance-angle (`d=2, angleRad = Math.PI / 6` verifying exact `30°` conversion `0.5 * d * (d * tan(30°)) * L`).
  - **Shell:** Open-top inward shell (`20×20×10`, `thickness=2` -> exact volume `4000 - 16*16*8 = 1952 mm³`), outward shell (per Test #1 sign), `JoinType.Intersection` vs `JoinType.Arc`, and `horology` thin-wall shell (`0.15 mm` wall on `10×10×2 mm` plate).
  - **Standalone Boolean:** `union`, `subtract`, `intersect` between Box & Cylinder with `keepTools: false` vs `keepTools: true` verifying `#consumedTargets` and exact `totalVisibleVolume`.
  - **Multi-Profile & Lifecycle:** Verify `horology`, `machining`, and `leather` profiles, multi-step `undo()`/`redo()` determinism, valid ISO-10303-21 STEP export of filleted/shelled solids, and `kernel.getActiveShapeCount() === 0` after `session.dispose()` on every test!
- **`boundaries.test.ts`:** Existing boundary test confirms zero DOM/Three.js imports across all new `packages/kernel` modules.

## Non-Goals (Anti-Scope-Drift)
- Do not implement Datum Planes/Axes, Mirror, Linear/Circular Pattern features, Loft, or Sweep in `DocumentSession` — reserved for **`M3.1b`** (only run the 5-line `occt.circularPattern` angle-semantics probe inside `m3-1-spike.test.ts` as required by ADR 010).
- Do not implement `packages/app` UI controls, 3D edge picking, PropertyManagers, Worker RPCs, or new Playwright specs — reserved for **`M3.1c`**. Keep `packages/app` edits strictly to compile-time `FeatureKind` union exhaustiveness shims.
- Do not install `clipper2-ts` or touch SVG/DXF exporters (`M3.2`).
- Do not weaken numeric tolerances, skip tests, or modify existing assertions in any M0–M2 Vitest or Playwright test file.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **45–65% context**.
- Hard ceiling: **70% context**. Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP labeled `wip(m3.1a): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and exit cleanly for `@planner`.

## Execution & Verification Protocol
1. Create/switch to branch `feat/m3-1a-topology-and-solid-dressing` from current green `main`.
2. Implement cleanly in vertical increments, running `npm run typecheck` and `npm run test:unit` after each increment:
   - Increment A: `m3-1-spike.test.ts` empirical verification (`shell` outward sign, `circularPattern` angle semantics, `EvolutionData.*Indexed`).
   - Increment B: `packages/kernel/src/topology/topology-naming.ts` + `sketch-schema.ts` additive `topoTag`/`areaHint`.
   - Increment C: `brep-kernel.ts` & `occt-wasm-kernel.ts` (`#extractSolids` compound unwrapping, `checkpoint()`/`releaseSince()` read-only discipline, history methods, Fillet/Chamfer/Shell/Boolean, `OcctError.faultyEdges`, R5 §2.3 tolerances).
   - Increment D: `feature-schema.ts`, `document-session.ts`, `index.ts`, minimal `packages/app` union shims (`dom.ts`, `state.ts`), plus `topology-naming.test.ts` and `solid-dressing.test.ts`.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, Vitest with `getActiveShapeCount() === 0`, Vite production build, headless Playwright E2E across all 4 specs with 0 console/page/WebGL errors and 0 skipped tests).
4. **Layer 2 (Live Browser Playtest):** Explicitly record `Layer 2 Live Browser Playtest: N/A (kernel-only slice)` per ADR 009 (only compile-time exhaustiveness shims in `packages/app`, zero UI changes).
5. **Layer 3 (GitHub Actions CI Preflight):** Run `command -v gh && gh auth status` (or `/home/dac/.local/share/mise/installs/gh/latest/gh_2.105.0_linux_amd64/bin/gh auth status`) and record exact readiness honestly (do not push to remote unless explicitly requested).
6. Invoke `@verifier` to independently audit `git diff`, zero DOM/Three.js imports in `packages/kernel`, mandatory compound unwrapping, `releaseSince` discipline, `PrecisionProfile` tolerance plumbing, persistent tag survival, deterministic undo/redo, and Layer 1–3 evidence against `NORTH-STAR.md`, `01-sjcad-invariants.md`, ADR 009, and ADR 010.
7. Commit verified changes on `feat/m3-1a-topology-and-solid-dressing`, update `docs/handoffs/CURRENT-STATE.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1a.md` (explicitly documenting the exact Test #1 `shell` & `circularPattern` findings for `M3.1b`), and conclude with a copy-ready Coordinator/Planner Next Chat Prompt per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract, Spike & Analytical Accuracy):** `npm run verify` passes 100% headless (`5/5` tsconfigs, all Vitest suites including `m3-1-spike.test.ts`, `topology-naming.test.ts`, and `solid-dressing.test.ts` green with exact analytical Fillet/Chamfer/Shell/Boolean volumes, persistent tag survival across upstream dimension edits & boolean cuts, `FAULTY_EDGES` / `MISSING_TOPOLOGY_REF` diagnostics, `getActiveShapeCount() === 0`, Vite production build green, and all 4 existing Playwright E2E specs passing with 0 console/page/WebGL errors and 0 skipped tests).
- **Check 2 (Architectural Boundary & Safety Guard):** `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, `occt-wasm` isolated strictly inside `adapter/occt-wasm-kernel.ts`, mandatory `TopoDS_Compound` unwrapping before solid-only calls, `checkpoint()`/`releaseSince()` used only on read-only queries, tolerances pulled strictly from `PRECISION_PROFILES`, deterministic undo/redo for every new feature kind, and zero UI/M3.1b/M3.2 spillover.
- **Check 3 (Handoff & Honesty Guard):** Session completes below 70% context with zero compaction, records `Layer 2: N/A (kernel-only slice)` and honest Layer 3 `gh` preflight status, persists exact Test #1 empirical findings (`shell` sign & `circularPattern` angle semantics) into `docs/handoffs/sessions/<YYYY-MM-DD>-m3-1a.md`, and flags any OCCT edge cases discovered rather than papering over them.
```

---

## Strategic Alignment Brief (Planner Calibration)
- **What Changed & Why:**
  - Split Milestone 3 `M3.1` cleanly into 3 vertical slices (`M3.1a` Persistent Topology + Solid Dressing Kernel, `M3.1b` Datums/Patterns/Mirror/Loft/Sweep Kernel, `M3.1c` Solid Workbench UI & 3D Edge/Face Picking) so each session stays squarely inside the **45–65% context target (70% hard ceiling)** instead of attempting 10 solid features + 3D picking UI in one mega-session.
  - Grounded every OCCT API name directly against `node_modules/occt-wasm/dist/index.d.ts` and `types.d.ts` (`curvePointAtParam`, `curveTangent`, `curveParameters`, `curveLength`, `edgeToFaceMap`, `subShapeHashes`, `OcctError.faultyEdges`, `EvolutionData.*Indexed`), eliminating hallucinated method names.
  - Scheduled the registered ADR 010 `M3.1` Test #1 spike (`shell` outward sign & `circularPattern` angle semantics) as Increment A so empirical behavior is locked in Vitest before implementing `Shell` (`M3.1a`) and `CircularPattern` (`M3.1b`).
  - Classified `M3.1a` cleanly as `kernel-only` with minimal compile-time exhaustiveness shims in `packages/app` (`dom.ts`, `state.ts`), matching the proven zero-friction `M2.2` pattern.
- **3 Binary Pass/Fail Verification Checks:** Embedded directly in `Definition of Done` above (Layer 1 Contract/Spike/Analytical Accuracy, Architectural Boundary & Safety Guard, Handoff & Honesty Guard).
