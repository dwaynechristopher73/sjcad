# Wave 3 — Track A (`M3.4c-DOC`): `DocumentSession` Integration & Milestone 3 Close (`F-01`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, right-handed Z-up, 3 precision profiles, deterministic undo/redo, strict headless kernel separation)
- `docs/architecture/OWNER-INPUTS.md` (`OR-03` cast-pattern draft angles for `MG-4`/`HG-1`; `OR-04` Bridgeport knee-mill hole DRO metadata with zero G-code tokens)
- `docs/decisions/010-sketcher-ui-and-m3-topology.md` (§5 `EvolutionData` & `curvilinearEquivalence: false` lock)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `F-01`, `F-07`, `F-08`, `F-09`, `F-10`, `E-04`, `K-11`, `P-03`, `P-04`, `P-05`, `P-13`, `P-16`; Gap `G-03`)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`
- `docs/decisions/013-test-strength-gates.md` (ESLint `Q-04` zero-warning rule, `PERF-1b` cache preservation)
- `docs/research/R6-competitive-benchmarks-and-parity-targets.md` (§2.2 Solid & Param `MUST-MATCH` rows for `F-01`)
- `docs/handoffs/sessions/2026-11-26-wave-2-track-b.md` (Wave 2 Track B `M3.4c-BREP` handoff & exact builder contracts)
- Read-only kernel inputs already merged on `main`:
  - `packages/kernel/src/features/index.ts` (`buildHoleFeature`, `extractHoleDroMetadata`, `ISO_METRIC_THREADS`, `buildDraftFeature`, `CASTING_DRAFT_PRESETS_RAD`, `buildRibFeature`, `buildAdvancedExtrude`, `buildSplitBodyFeature`, `buildScaleBodyFeature`, `buildMoveCopyBodyFeature`, `buildAdvancedLoftFeature`, `buildAdvancedSweepFeature`, `M3_4C_F10_CORPUS`)
  - `packages/kernel/src/port/brep-kernel.ts` (`SweepModeKind` incl. `'auxiliary'`, `SweepOptions`, `SweepGuideContactKind`, `NeutralPlaneSpec`, `ThinWallSide`, `RibSideMode`)
  - `packages/kernel/src/document/{feature-schema,document-session,document-persistence,timeline-reorder,parameter-bindings}.ts`
  - `packages/kernel/tests/{document-session,bench-group-e-persist,bench-group-f,bench-group-f-m3-4b,perf-1b-cache-and-topology}.test.ts`

### Prerequisite Base & File Ownership Boundaries
- **Prerequisite Base:** `main` with `chore/wave-3-seam-prep` merged (defensive `default:` fallbacks in `packages/app/src/ui/{dom,feature-tree,timeline,state}.ts` so widening `FeatureKind` and `ExtrudeExtent` passes `npm run typecheck` across all 7 workspace packages).
- **Branch & Worktree:** `feat/wave-3-track-a` (inside Swarm `workspace: "share"` or `../sjcad-wave-3-track-a`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/document/feature-schema.ts`
  - `packages/kernel/src/document/document-session.ts`
  - `packages/kernel/src/document/document-persistence.ts`
  - `packages/kernel/src/document/timeline-reorder.ts`
  - `packages/kernel/src/document/parameter-bindings.ts`
  - `packages/kernel/tests/m3-4c-doc-*.test.ts`
  - `packages/kernel/tests/bench-group-f-f01.test.ts`
  - `packages/kernel/tests/timeline-reorder.test.ts` *(update exhaustive `featureNodeToInput` switch for the 6 new `FeatureKind`s)*
  - `packages/kernel/tests/bench-group-f.test.ts` *(update exhaustive `featureNodeToInput` switch for the 6 new `FeatureKind`s)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 3 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts` *(Coordinator wires new root re-exports in `chore/wave-3-close`; tests import directly from `../src/document/...` and `../src/features/index.js`)*
  - `packages/kernel/src/features/**` *(read-only Wave 2 Track B inputs — frozen during Wave 3)*
  - `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/src/surfacing/**`, `packages/kernel/src/sketch/**`
  - `packages/kernel/src/parameters/**`, `packages/kernel/src/document/feature-registry.ts`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/package.json`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement `M3.4c-DOC` inside the 5 owned `packages/kernel/src/document/*.ts` modules to wire all Wave 2 Track B `packages/kernel/src/features/**` builders into `DocumentSession`, persistence (`E-04`), timeline reorder, and parameter bindings — closing Milestone 3 with an executable `F-01` (`[value=100]`) coverage & 50-feature parametric part suite while preserving `PERF-1b` lazy caches, `SketchFeatureParams = SketchData` isolation, `F-07`/`F-08` determinism, `K-11` solid validity, and `P-13` zero leaks.

## Technical Specification

1. **Schema & First-Class `M3.4c` Feature Types (`packages/kernel/src/document/feature-schema.ts`):**
   - Add 6 first-class `FeatureKind` members: `'hole' | 'draft' | 'rib' | 'splitBody' | 'scaleBody' | 'moveCopyBody'`, complete with normalized param interfaces, `FeatureNode`, `FeatureInput`, `FeatureUpdatePatch`, `EvaluatedFeature`, and deterministic `normalize*Params` helpers (all `readonly`, `exactOptionalPropertyTypes`-clean, canonical `mm` & `rad`):
     - `hole`: target solid, placement (`SketchPlaneRef` + 2D center or explicit 3D origin/axis), hole kind (`simple`, `counterbore`, `countersink`), diameter, depth/through flag, optional counterbore/countersink specs, optional `HoleThreadSpec` (cosmetic or modeled, ISO metric `M1.6`–`M24` or custom pitch, RH/LH). Surface `readonly holeDroMetadata?: HoleDroMetadata | undefined` on the evaluated `hole` feature (`OR-04`).
     - `draft`: target solid, `TopoFaceSelector[]` faces to draft, `NeutralPlaneSpec` (referencing a datum plane, planar face selector, or explicit plane), signed `angleRad` validated strictly within `(-MAX_DRAFT_BUILDER_ANGLE_RAD, +MAX_DRAFT_BUILDER_ANGLE_RAD)` non-zero (`OR-03`).
     - `rib`: target solid, sketch feature ID (extracting the open 2D polyline chain `points2D` from the sketch entities before invoking `buildRibFeature`), `thickness`, optional `depth`, `directionMode` (`'normal' | 'parallel'`), and `sideMode` (`'left' | 'right' | 'both'`).
     - `splitBody`: target solid, `SplitBodyToolSpec` (datum/explicit plane or tool feature ID), `keepSides` (`'both' | 'positive' | 'negative'`), optional `keepTools`. When `keepSides === 'both'` yields multiple solids, store and expose all resulting solids cleanly on `EvaluatedFeature` (supporting deterministic topological naming and downstream consumption).
     - `scaleBody`: target solid, uniform positive `factor > 0` (matching frozen `ScaleBodyFeatureSpec` and `BRepKernel.scaleShape` `gp_Trsf`), anchor (`'centroid' | 'origin'` or explicit `Vec3`).
     - `moveCopyBody`: target solid, `MoveCopyTransformSpec` (translation, axis-angle rotation, Euler, or explicit 3×4 matrix), `copy: boolean` (move consumes source; copy preserves source).
   - **Backward-Compatible `KindSequenceCounters`:** Add the 6 new counters as **optional** properties (`readonly hole?: number | undefined`, `readonly draft?: number | undefined`, `readonly rib?: number | undefined`, `readonly splitBody?: number | undefined`, `readonly scaleBody?: number | undefined`, `readonly moveCopyBody?: number | undefined`) so existing `packages/app` literal-counter tests and `v0`/`v1` serialized documents stay 100% compatible without bumping `CURRENT_DOCUMENT_SCHEMA_VERSION = 1`.
   - **Widened `ExtrudeExtent` & `ExtrudeFeatureParams`:**
     - Widen `ExtrudeExtent` with `'upToFace'` (`targetFeatureId`, `face: TopoFaceSelector`), `'upToNext'` (`direction: 'normal' | 'reverse'`, plus `targetFeatureId` or deterministic fallback to `targetFeatureIds[0]` matching frozen `AdvancedExtrudeExtent` `{ kind: 'upToNext'; targetShapeId }`), and `'offsetFromFace'` (`targetFeatureId`, `face: TopoFaceSelector`, `offsetMm: number`).
     - Add optional `readonly taperAngleRad?: number | undefined` and `readonly thinFeature?: ThinExtrudeOptions | undefined` to `ExtrudeFeatureParams`.
   - **Widened `SweepFeatureParams`:**
     - Add optional `auxSpine?: SweepSpineRef | undefined`, `guideContact?: SweepGuideContactKind | undefined`, `curvilinearEquivalence?: boolean | undefined` (defaulting strictly to `false` per ADR `010` §5.3), and `twistAngleRad?: number | undefined` (with `mode?: SweepModeKind | undefined` already accepting `'auxiliary'`).
   - **Strict Sketch Seam Lock:** Keep `SketchFeatureParams = SketchData` completely untouched so Track A has zero semantic or type conflicts with Track B's `M4.1` splines/`G2` or Track D's `M4-UI`.

2. **`DocumentSession` Feature Evaluation, Caching & Lifecycle (`packages/kernel/src/document/document-session.ts`):**
   - Route feature evaluation through Wave 2 Track B's already-merged builders imported from `../features/index.js`:
     - `hole` -> `buildHoleFeature` + `extractHoleDroMetadata` (`OR-04` Bridgeport DRO coordinates, diameters, depths, thread callout; zero G-code tokens).
     - `draft` -> `buildDraftFeature` (`OR-03`), resolving `TopoFaceSelector`s via lazy `#getBodyTopology`.
     - `rib` -> `buildRibFeature`.
     - `extrude` -> route to `buildAdvancedExtrude` whenever `extent.kind` is `'upToFace' | 'upToNext' | 'offsetFromFace'` or `taperAngleRad !== undefined` or `thinFeature !== undefined` (preserving existing fast path for standard blind/symmetric/through extrudes).
     - `splitBody` -> `buildSplitBodyFeature`, `scaleBody` -> `buildScaleBodyFeature`, `moveCopyBody` -> `buildMoveCopyBodyFeature`.
     - `loft` -> delegate cleanly to `buildAdvancedLoftFeature` (or verify equivalence on `{ sections, isSolid, ruled, startVertex, endVertex }` matching `AdvancedLoftFeatureSpec`); `sweep` -> route to `buildAdvancedSweepFeature` when `mode === 'auxiliary'`, `auxSpine`, `guideContact`, `curvilinearEquivalence`, or `twistAngleRad` are set.
   - **Preserve `PERF-1b` Lazy Caches & Handle Discipline:**
     - Keep `#getBodyTopology(cached)` and `#getBodyMesh(cached, options)` strictly lazy and preserve `cloneMeshWithFaces` isolation so `P-03 <= 50 ms`, `P-04 <= 3 s`, `P-05 <= 100 ms`, and `P-16 <= 50 ms` do not regress.
     - Track and release every intermediate and cached `ShapeId` cleanly across edits, suppression, rollback, delete, `loadState`, error rollback, and `dispose()` so `P-13` holds (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
     - Validate `isValidShape` (`K-11`) on every active solid output, wire `TopologyTagTable` evolution, and fail loudly with `MISSING_TOPOLOGY_REF` / structured errors rather than silently substituting wrong faces.
   - **Timeline Controls:** Ensure `SET_FEATURE_SUPPRESSED` (including transitive `#suppressedByDep` cascade and upstream body un-consumption), `SET_ROLLBACK`, `REORDER_FEATURE`, `F-07` undo/redo determinism, and `F-08` warm vs cold rebuild equivalence work across all 23 `FeatureKind`s.

3. **Persistence, Timeline Reorder & Parameter Bindings (`document-persistence.ts`, `timeline-reorder.ts`, `parameter-bindings.ts`):**
   - `document-persistence.ts`:
     - Add the 6 new feature kinds to `ALL_FEATURE_KINDS` and add `'auxiliary'` to `SWEEP_MODES`.
     - Validate all new feature param schemas and widened `extrude` / `sweep` fields in `deserializeDocument` / `migrateDocumentPayload`, rejecting invalid/corrupt payloads with `DocumentMigrationError('INVALID_SCHEMA', ...)`.
     - Keep `validateKindSequenceCounters` backward-compatible with `v0`/`v1` documents omitting the 6 new optional counter keys (`E-04`), and keep `serializeDocument` deterministic (byte-identical across repeated calls).
   - `timeline-reorder.ts`:
     - Extend `getDirectFeatureDependencies` to report all upstream feature IDs for `hole`, `draft`, `rib`, `splitBody` (target + optional tool body / datum plane), `scaleBody`, `moveCopyBody`, widened `extrude` (`upToFace` / `upToNext` / `offsetFromFace` target solid feature ID), and widened `sweep` (`auxSpine` sketch or solid feature ID).
     - Guarantee `validateFeatureReorder` and `REORDER_FEATURE` reject any move that puts a feature before an upstream parent or after a downstream dependent with `TimelineReorderError('DEPENDENCY_ORDER_VIOLATION', ...)` without mutating `DocumentState` or the undo stack.
   - `parameter-bindings.ts`:
     - Extend `getExpectedBindingDimension`, `validateFeatureParameterBinding`, and `resolveFeatureWithBindings` to support parameter expression bindings targeting numeric fields on the new/widened features (e.g., `diameter`, `depth`, `counterbore.diameterMm`, `counterbore.depthMm`, `countersink.diameterMm`, `countersink.angleRad`, `angleRad`, `thickness`, `taperAngleRad`, `thinFeature.wallThicknessMm`, `extent.offsetMm`, uniform `factor`, `twistAngleRad`, and translation/rotation transform components) with strict `'length' | 'angle' | 'scalar'` unit validation.

4. **`F-01` Milestone 3 Close Suite (`packages/kernel/tests/bench-group-f-f01.test.ts` & `packages/kernel/tests/m3-4c-doc-*.test.ts`):**
   - Author targeted suites in `packages/kernel/tests/m3-4c-doc-*.test.ts` covering all 6 new `FeatureKind`s, widened extrude/sweep, `OR-03` draft & `OR-04` hole DRO metadata, parameter bindings driving new features, `REORDER_FEATURE` valid/invalid moves, suppress/rollback cascades, `E-04` `v0`/`v1` persistence round-trip, `F-07` undo/redo, `F-08` warm vs cold rebuild equivalence, `K-11` solid validity, and `P-13` `0` leaks.
   - Author `packages/kernel/tests/bench-group-f-f01.test.ts` containing a Vitest test titled `F-01: ... [value=100]` (leading `F-01` + `[value=100]` so `packages/kernel/scripts/run-benchmarks.mjs` auto-ingests `100 pct` with zero harness edits) that:
     1. Verifies `100%` of R6 §2.2 `MUST-MATCH` Solid + Param rows with executable assertions (primitives; extrude/revolve/sweep/loft; advanced extents `upToFace`/`upToNext`/`offsetFromFace`/`taper`/`thin`; loft/sweep guide curves & twist; constant + variable fillet & 3 chamfer modes; shell/boolean/mirror/linear & circular patterns; draft & rib; hole wizard + counterbore/countersink + cosmetic/modeled threads + `OR-04` DRO metadata; split/scale/move-copy body; user parameters & equations; suppress/reorder/rollback; persistent naming), AND
     2. Builds a genuine **50-feature parametric solid part** end-to-end inside `DocumentSession` exercising all categories above (including parameters/equations, suppress/rollback/reorder), asserting `K-11` validity (`isFeatureValid`) on every active solid, `F-07` undo/redo state-hash equality, `F-08` warm vs fresh cold rebuild equivalence, `E-04` JSON round-trip, and `P-13` `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.

## Non-Goals
- Do not edit `packages/app/**` or add UI PropertyManagers for `M3.4c` features (queued cleanly into Wave 4 after Wave 3 merges).
- Do not modify `packages/kernel/src/features/**`, `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, or `packages/kernel/src/index.ts`.
- Do not widen `SketchFeatureParams` beyond `SketchData` or touch `packages/kernel/src/sketch/**`.
- Do not modify `packages/kernel/src/bench/**`, `docs/benchmarks/**`, `docs/handoffs/CURRENT-STATE.md`, or `docs/roadmap/MASTER-ROADMAP.md`.

## Verification Protocol
- Run the full headless verification gate and confirm strict disjoint file ownership:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `packages/kernel/tests/boundaries.test.ts`, `document-session.test.ts`, `bench-group-e-persist.test.ts`, `bench-group-f.test.ts`, `bench-group-f-m3-4b.test.ts`, `perf-1b-cache-and-topology.test.ts`, `m3-4c-doc-*.test.ts`, and `bench-group-f-f01.test.ts` all pass with `0` failures and `0` skipped tests.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-3-track-a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-3-track-a`, write the session handoff report, and exit cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `bench-group-f-f01.test.ts` emits `F-01 ... [value=100]`, proves `100%` executable coverage of R6 §2.2 `MUST-MATCH` Solid + Param rows plus a valid 50-feature parametric solid part inside `DocumentSession` (including `OR-03` draft and `OR-04` hole DRO metadata), and passes `K-11`, `F-07`, `F-08`, `E-04`, and `P-13` (`0` JS/WASM leaks).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** All existing document, persistence (`v0`/`v1`), `PERF-1b` lazy-cache, `boundaries.test.ts`, and `@sjcad/app` tests pass with `0` regressions, `SketchFeatureParams = SketchData` and `PERF-1b` lazy `#getBodyTopology`/`#getBodyMesh` caches remain intact, and `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist (zero Forbidden Shared Files).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Invalid `M3.4c` inputs — missing upstream face selector (`MISSING_TOPOLOGY_REF` on `draft`/`upToFace`/`offsetFromFace`), out-of-range draft angle (`0` or `>= 45°`), illegal `REORDER_FEATURE` across a new dependency (e.g., moving `hole`, `draft`, `rib`, `splitBody`, `upToFace` extrude, or `auxSpine` sweep before its parent), unit-mismatched `parameterBindings`, and corrupted `M3.4c` JSON payloads (`DocumentMigrationError('INVALID_SCHEMA')`) — fail loudly with structured typed errors, zero state/undo corruption, and `0` leaked JS/WASM handles.
