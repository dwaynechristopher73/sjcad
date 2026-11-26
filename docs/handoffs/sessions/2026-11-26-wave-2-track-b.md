# Session Handoff Report — `2026-11-26-wave-2-track-b`

- **Slice ID & Branch:** `M3.4c-BREP` (`feat/wave-2-track-b`, Wave 2 Track B off `main` `e2899c9`)
- **Completion Status:** `COMPLETE`
- **Estimated Context Used:** `~45%` (Hard ceiling: `70%`, Compaction used: `NO`)
- **HEAD Commit:** `<see git log / PR commit on feat/wave-2-track-b>`
- **North Star Alignment Check:** `PASS` (100% canonical `mm` Z-up, 3 precision profiles honored, zero DOM/Three.js imports, `occt-wasm` strictly isolated to `packages/kernel/src/adapter/occt-wasm-kernel.ts`)

## 1. Completed Deliverables
- **`packages/kernel/src/port/brep-kernel.ts`** *(additive only)*:
  - Extended `SweepModeKind` with `'auxiliary'`, `SweepSpineSpec` with `{ kind: 'wireShape'; wireShapeId }`, and `SweepOptions` with `auxSpine`, `guideContact` (`SweepGuideContactKind`), `curvilinearEquivalence` (defaults strictly to `false` per ADR `010` §5.3), and `twistAngleRad`.
  - Added types `NeutralPlaneSpec`, `ThreadGrooveParams`, `Offset2DJoinType`, `ThinWallSide`, `RibSideMode`.
  - Added 15 `BRepKernel` methods: `draftFacesShape`, `draftPrismShape`, `createThreadGrooveShape`, `createHelixWireShape`, `createBSplineWireShape`, `offsetProfileFace2D`, `createThinProfileFace2D`, `createOpenChainOffsetFace2D`, `splitShapeWithPlane`, `splitShapeWithTools`, `unwrapSolids`, `extractFaceShape`, `offsetFaceShape`, `scaleShape`, `transformShape`.
- **`packages/kernel/src/adapter/occt-wasm-kernel.ts`** *(additive only; `#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `releaseShape`, and `dispose` preserved intact)*:
  - Implemented `SweepMode.Auxiliary` + `SweepContact` routing on `sweepWithHistory` (with `sweepFull` fallback only if history tracking throws on valid auxiliary geometry) and linear-spine helical twist guide synthesis via `makeHelixWireHanded` with `tol3d <= 1e-6`.
  - Implemented all 15 additive `OcctWasmBRepKernel` bindings wrapping `draftWithHistory`, `draftPrism`, `threadGroove` (with plane-mirror left-handed support), `makeHelixWireHanded`, `interpolatePoints`, `offsetWire2D` (canonical XY-plane offset + rigid frame placement), `halfSpace`, `split`, `scaleWithHistory`, and `transformWithHistory` with deterministic centroid-sorted fragment unwrapping and leak-free `try/finally` cleanup.
- **`packages/kernel/src/features/**`** *(100% pure `BRepKernel` consumers, zero `occt-wasm` imports)*:
  - `hole-thread-builder.ts`: `buildHoleFeature` (`simple`, `counterbore`, `countersink`, blind/through, cosmetic & modeled RH/LH threads, ISO metric coarse table `M1.6`–`M24` + custom pitch) and `extractHoleDroMetadata` (`OR-04` Bridgeport DRO compatible, 0 G-code tokens).
  - `draft-builder.ts`: `buildDraftFeature` (`OR-03`, strict `(-45°, +45°)` non-zero validation, `CASTING_DRAFT_PRESETS_RAD` for `MG-4`/`HG-1`).
  - `rib-builder.ts`: `buildRibFeature` (`normal` and `parallel` web stiffener modes, `'left' | 'right' | 'both'`, fused via `booleanOpWithHistory('union', ...)`).
  - `advanced-extrude-builder.ts`: `buildAdvancedExtrude` (`blind`, `upToFace` planar parallel/tilted & curved cylinder, `upToNext` join/cut, `offsetFromFace`, signed `taperAngleRad`, `thinFeature` `'inward' | 'outward' | 'midplane'`, plus `'new' | 'join' | 'cut' | 'intersect'`).
  - `body-ops-builder.ts`: `buildSplitBodyFeature` (planar `'both' | 'positive' | 'negative'` and tool-body split), `buildScaleBodyFeature` (`centroid`/`origin`/explicit anchor), `buildMoveCopyBodyFeature` (translation, rotation, Euler, explicit 3×4 matrix, move/copy).
  - `loft-sweep-advanced.ts`: `buildAdvancedLoftFeature`, `buildAdvancedSweepFeature`, and the reusable 20-case `M3_4C_F10_CORPUS`.
  - `index.ts`: Subpath barrel exporting all builders, types, presets, and `M3_4C_F10_CORPUS` (`packages/kernel/src/index.ts` intentionally untouched per Wave 2 Coordinator-only barrel rule).
- **Test Suites:**
  - `packages/kernel/tests/m3-4c-features.test.ts` (`18` tests covering all feature builders, direct additive port helpers, `OR-03`, `OR-04`, `K-11`, `P-13`, and DoD #3 diagnostic traps).
  - `packages/kernel/tests/m3-4c-loft-sweep-f10.test.ts` (`2` tests executing all `20/20` `F-10` corpus cases + `curvilinearEquivalence: false` missing-guide diagnostic trap with `0` leaks).

## 2. Verification Gate Results (`@verifier` / ADR 009 3-Layer Gate)
- **Layer 1 (Mandatory Headless Gate):**
  - `npm run typecheck`: `PASS` (`7/7` packages, `0` errors)
  - `npm run lint`: `PASS` (`eslint . --max-warnings=0`, `0` errors, `0` warnings)
  - `npm run test:unit`: `PASS` (`69/69` test files, `439/439` passed, `0` failed, `0` skipped — `@sjcad/kernel` `226`, `@sjcad/interchange` `37`, `@sjcad/leather` `13`, `@sjcad/horology` `14`, `@sjcad/assembly` `12`, `@sjcad/cam` `3`, `@sjcad/app` `134`; `boundaries.test.ts` `5/5` PASS)
  - `F-10` Loft/Sweep Corpus: `PASS` (`20/20` valid solids, `17/17` closed-form cases `<= 1e-6` relative volume error, including `SweepMode.Auxiliary` guide curves `none`/`contact` and `+90°`/`-180°` twist sweeps)
  - `npm run build`: `PASS` (`vite build` in `3.09s`)
  - `npm run check:bundle` (`P-18`): `PASS` (App JS `268,583 B` / `0.269 MB <= 0.500 MB`, Kernel WASM `4,738,664 B` / `4.739 MB <= 5.000 MB`)
  - WASM Handle Leak Check (`P-13`, `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`): `PASS` across every feature test, `F-10` case, and diagnostic trap
- **Layer 2 (Live Browser Playtest):** `N/A (kernel-only slice)`
- **Layer 3 (GitHub Actions CI — PR Merge Gate):** Pending PR CI run upon push/PR creation.

## 3. Architectural Notes, ADRs & Edge Cases Discovered
- **Referenced ADRs:** ADR `009`, ADR `010` §5 (`EvolutionData` & `curvilinearEquivalence: false` lock), ADR `011` (`F-10`, `K-11`, `P-03`, `P-07`, `P-13`, `G-03`), ADR `012` (Wave 2 disjoint ownership), ADR `013` (`Q-04` zero ESLint warnings, §7.1 `P-07 <= 1,100 ms`).
- **OCCT `offsetWire2D` Plane Normalization:** `BRepOffsetAPI_MakeOffset` operates reliably in canonical XY; `offsetProfileFace2D` and `createThinProfileFace2D` construct the loop in XY, run `offsetWire2D`, build the planar/annular face, and rigidly transform onto arbitrary 3D `SketchPlaneFrame`s with exact det=+1 isometry.
- **OCCT `SweepContact.ContactOnBorder` vs `SweepContact.Contact`:** Empirically confirmed on `occt-wasm@5.18.1` that closed solid sweeps with auxiliary guides use `SweepContact.None` (orientation/twist) or `SweepContact.Contact` (guide-following constant cross-section, achieving `~5.7e-12` Cavalieri volume error in `F10-16`), while `SweepContact.ContactOnBorder` requires open-wire section border contact and raises cleanly if a closed section cannot stay on the guide.
- **Cache Preservation:** Zero modifications to `#edgeAdjacencyCache`, `#surfaceFlagsCache`, `#runBooleanWithSimplifyFallback`, `releaseShape`, or `dispose`; `perf-1b-cache-and-topology.test.ts`, `bench-group-k`, `bench-group-f`, `bench-group-f-robustness`, and `property/booleans.prop.test.ts` all pass with `0` regressions.

## 4. Remaining Work
- None for Track B (`M3.4c-BREP`).

## 5. Recommendations for `@planner` / Coordinator
- In `chore/wave-2-close`, wire `export * from './features/index.js'` in `packages/kernel/src/index.ts` and register `m3-4c-loft-sweep-f10.test.ts` (`F-10`) in `run-benchmarks.mjs` ingestion.
- In Wave 3 `M3.4c-DOC`, wire these headless feature builders into `DocumentSession` and `feature-schema.ts` (consuming `extractHoleDroMetadata` directly for `MG-3` knee-mill DRO setup sheets and `buildDraftFeature` / `buildScaleBodyFeature` for `MG-4`/`HG-1` cast patterns).
