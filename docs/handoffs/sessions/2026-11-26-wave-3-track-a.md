# Session Handoff Report — `2026-11-26-wave-3-track-a`

- **Slice ID & Branch:** `M3.4c-DOC` (`feat/wave-3-track-a`, Wave 3 Track A off `main` `b49eea8`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~52%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `<see PR HEAD on feat/wave-3-track-a>`
- **North Star Alignment Check:** `PASS` (100% canonical `mm` right-handed Z-up, 3 precision profiles honored, deterministic undo/redo & serialization, strict headless kernel separation, `SketchFeatureParams = SketchData` untouched)

## 1. Completed Deliverables
- **`packages/kernel/src/document/feature-schema.ts`:**
  - Widened `FeatureKind` from 17 to 23 first-class kinds by adding `'hole' | 'draft' | 'rib' | 'splitBody' | 'scaleBody' | 'moveCopyBody'`, with full readonly param interfaces (`HolePlacement`, `HoleFeatureParams`, `DraftNeutralPlaneRef`, `DraftFeatureParams`, `RibFeatureParams`, `SplitBodyDocToolSpec`, `SplitBodyFeatureParams`, `EvaluatedSplitBodyFragment`, `ScaleBodyFeatureParams`, `MoveCopyBodyFeatureParams`), `FeatureNode`, `FeatureInput`, `FeatureUpdatePatch`, `EvaluatedFeature` (including `holeDroMetadata`/`threadMetadata` on `hole` and `fragmentCount`/`fragments` on `splitBody`), `normalize*Params`, `cloneFeatureNode`, `cloneDocumentState`, `defaultFeatureName`, and `getFeatureSignature`.
  - Kept `KindSequenceCounters` 100% backward-compatible with `v0`/`v1` documents and `@sjcad/app` literal-counter tests by making the 6 new counters optional (`hole?`, `draft?`, `rib?`, `splitBody?`, `scaleBody?`, `moveCopyBody?`) without bumping `CURRENT_DOCUMENT_SCHEMA_VERSION = 1`.
  - Widened `ExtrudeExtent` with `'upToFace'`, `'upToNext'`, and `'offsetFromFace'`, added optional `taperAngleRad` & `thinFeature` to `ExtrudeFeatureParams`, and widened `SweepFeatureParams` with optional `auxSpine`, `guideContact`, `curvilinearEquivalence` (defaulting strictly to `false` per ADR `010` §5.3), and `twistAngleRad`.
  - Preserved `SketchFeatureParams = SketchData` completely untouched.
- **`packages/kernel/src/document/document-session.ts`:**
  - Wired all Wave 2 Track B builders (`buildHoleFeature` + `extractHoleDroMetadata`, `buildDraftFeature`, `buildRibFeature` with deterministic open 2D polyline chain extraction, `buildAdvancedExtrude`, `buildSplitBodyFeature` with multi-solid fragment tracking/lazy meshing/deterministic `splitN` topology tags, `buildScaleBodyFeature`, `buildMoveCopyBodyFeature` move/copy source consumption semantics, `buildAdvancedLoftFeature`, and `buildAdvancedSweepFeature`).
  - Preserved `PERF-1b`'s lazy `#getBodyTopology`/`#getBodyMesh` caches, `cloneMeshWithFaces` isolation, and standard fast-path extrude/sweep paths.
  - Added `#releaseCachedBody` deduplicated multi-handle cleanup across eviction, suppression, rollback, delete, `loadState`, error rollback, and `dispose()` so `P-13` (`0` JS/WASM leaks) holds strictly across single-solid and multi-fragment `splitBody` lifecycles.
- **`packages/kernel/src/document/document-persistence.ts`:**
  - Added the 6 new `FeatureKind`s to `ALL_FEATURE_KINDS` and `'auxiliary'` to `SWEEP_MODES`, added strict runtime shape validation for all 6 new kinds and widened `extrude`/`sweep` fields (throwing `DocumentMigrationError('INVALID_SCHEMA')` on corrupt payloads), and kept `validateKindSequenceCounters` & `migrateV0ToV1` backward-compatible with `v0`/`v1` payloads omitting the 6 optional counters (`E-04`).
- **`packages/kernel/src/document/timeline-reorder.ts`:**
  - Extended `getDirectFeatureDependencies` across all 23 feature kinds (including `hole` target + placement plane ref, `draft` target + neutral plane ref, `rib` target + sketch, `splitBody` target + plane ref / tool features, `scaleBody`/`moveCopyBody` target, widened `extrude` `upToFace`/`upToNext`/`offsetFromFace` targets, and widened `sweep` `auxSpine`), enforcing `TimelineReorderError('DEPENDENCY_ORDER_VIOLATION')` with zero state/undo mutation on illegal moves.
- **`packages/kernel/src/document/parameter-bindings.ts`:**
  - Extended `getExpectedBindingDimension`, `validateFeatureParameterBinding`, and `applySingleBindingValue` across all new/widened numeric fields (`diameter`, `depth`, `counterbore.*`, `countersink.*`, `threadSpec.threadDepthMm`, `placement.*`, `angleRad`, `neutralPlane.offset`, `thickness`, `taperAngleRad`, `thinFeature.wallThicknessMm`, `extent.offsetMm`, `factor`, `anchor.*`, `twistAngleRad`, `transform.*`) with strict `'length' | 'angle' | 'scalar'` unit enforcement.
- **Test Suites:**
  - `packages/kernel/tests/m3-4c-doc-features.test.ts` (`5` comprehensive tests covering all 6 new feature kinds, widened extrude/sweep, `OR-03` draft, `OR-04` hole DRO metadata with 0 G-code tokens, parameter bindings, `REORDER_FEATURE`, suppress/rollback cascades, `E-04` `v0`/`v1` persistence & corrupt schema traps, `F-07`, `F-08`, `K-11`, and `P-13`).
  - `packages/kernel/tests/bench-group-f-f01.test.ts` (`1` test emitting `F-01: ... [value=100]` verifying 100% of R6 §2.2 Solid + Param `MUST-MATCH` rows + a genuine 50-feature parametric solid part spanning all 23 `FeatureKind`s with `K-11`, `F-07`, `F-08`, `E-04`, `OR-03`, `OR-04`, and `P-13` `0` leaks).
  - Updated exhaustive `featureNodeToInput` switches in `packages/kernel/tests/timeline-reorder.test.ts` and `packages/kernel/tests/bench-group-f.test.ts`.
  - **Coordinator-Authorized 2-Line Allowlist Extension (Board #11):** Updated `packages/kernel/tests/mutation-hardening.test.ts:1612-1613` (`'upToFace'` -> `'weird'`, matching line 1669 `axis: { kind: 'weird' }`) because `HARDEN-1` previously used `'upToFace'` as its placeholder for an unsupported `ExtrudeExtent` kind before `M3.4c-DOC` implemented `'upToFace'`. Verified unowned by Tracks B/C/D (`∩ = ∅` preserved).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (`npm run verify` — Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` packages, `18/18` tsconfigs, `0` errors)
  - `npm run lint`: `PASS` (`eslint --max-warnings=0`, `0` errors, `0` warnings)
  - `npm run test:unit`: `PASS` (`84/84` files, `496/496` passed, `0` failed, `0` skipped — `@sjcad/kernel` `250/250`, `@sjcad/interchange` `37/37`, `@sjcad/leather` `43/43`, `@sjcad/horology` `14/14`, `@sjcad/assembly` `12/12`, `@sjcad/cam` `3/3`, `@sjcad/app` `137/137`; `boundaries.test.ts` `5/5` PASS)
  - `npm run build`: `PASS` (`vite build` in `2.97s`)
  - `npm run check:bundle` (`P-18`): `PASS` (`App JS 316,476 B / 0.316 MB <= 0.500 MB`, `Kernel WASM 4,738,664 B / 4.739 MB <= 5.000 MB`, Combined `5.055 MB`)
  - `npm run test:e2e`: `PASS` (`14/14` Playwright E2E passed in `1.1m`, `0` console/page/WebGL errors)
  - WASM Handle Leak Check (`P-13`, `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS` across all new and existing suites
- **Layer 2 (Live Browser Playtest):** `N/A (kernel-only slice)` (`0` edits to `packages/app/**` or `docs/handson/**`)
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR CI run upon push/PR creation.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **Referenced ADRs:** ADR `009`, ADR `010` §5 (`EvolutionData` & `curvilinearEquivalence: false` lock), ADR `011` (`F-01`, `F-07`, `F-08`, `F-09`, `F-10`, `E-04`, `K-11`, `P-03`–`P-05`, `P-13`, `P-16`, `G-03`), ADR `012` (Wave 3 disjoint file ownership), ADR `013` (`Q-04` zero ESLint warnings, `PERF-1b` cache preservation).
- **Multi-Solid `splitBody` Handle Lifecycle:** When `keepSides === 'both'` yields multiple fragments, `DocumentSession` stores individual fragment `ShapeId`s alongside a compound `ShapeId` so both compound inspection/downstream consumption (`getFeatureFaces`, `exportStep`) and per-fragment `EvaluatedSplitBodyFragment` access work cleanly, with `#releaseCachedBody` deduplicating releases so single-fragment and multi-fragment modes both maintain strict `P-13` zero leaks.
- **Canonical State Comparison for `F-08`:** `serializeDocument(state)` canonicalizes nested `SketchConstraint` object keys alphabetically; hashing `serializeDocument(evaluation.state)` alongside exact volumes, bounding boxes, vertex/triangle counts, `holeDroMetadata`, and `fragmentCount` verifies true warm-vs-cold equivalence cleanly.

## 4. Remaining Work
- None for Track A (`M3.4c-DOC`).

## 5. Recommendations for `@planner` / Coordinator
- In `chore/wave-3-close`, wire new `M3.4c-DOC` schema types and normalizers into `packages/kernel/src/index.ts`, run `npm run bench` to auto-ingest `F-01 = 100 pct` into `docs/benchmarks/SCORECARD.md` (closing Milestone 3!), and queue UI PropertyManagers for `hole`, `draft`, `rib`, `splitBody`, `scaleBody`, `moveCopyBody`, and advanced extrude/sweep options into Wave 4.
