# Wave 6 — Track A (`M6.1-HOROLOGY-GEARS`): Parametric 3D Involute & Pluggable Watch Gears (`H-01`/`H-02`/`H-03`), Mixed-Scale (`K-07`), Movement Blanks & VDA 4955 Report (`H-06`)

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (100% immutable charter: canonical `mm`/`rad`, right-handed Z-up, `horology` profile `brepTol = 1e-4 mm` / `minFeatureSizeMm = 0.001 mm`, strict headless separation — zero Three.js/DOM/browser-storage/`occt-wasm` imports in `@sjcad/horology`)
- `docs/architecture/OWNER-INPUTS.md` (§3.5 watch materials, §4 Pre-`M6.1` FH Standards Gate & license rule — zero licensed NIHS/ISO/AFNOR tables committed, §5.3 `HG-2`)
- `docs/research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md` (§2.1–§2.5 empirical findings, §3.1–§3.2 exact TypeScript contracts, §4.1–§4.3 Probes 1–4 & shared-vertex/pointed-ogive/internal-ring/meshing-phase algorithms, §5 `K-07`/`H-01`/`H-02`/`H-03`/`H-06` oracles)
- `docs/analysis/A2-wave-6-bundle-reclamation-and-horology-readiness.md` (§3.2 `K-07` planar-panel guardrail & `H-03` direct `Common(fuzzy=0)` rule, §3.3 CI 2-core V8 coverage `30_000–45_000 ms` timeout splitting)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/016-m6-horology-and-wave-6-architecture.md`, and `docs/prompts/waves/wave-6/WAVE-6-MANIFEST.md`
- Existing verified seams on `main` (after `chore/wave-6-seam-prep`):
  - `packages/horology/src/involute-gear.ts` *(read-only)*: `involute`, `inverseInvolute`, `computeInvoluteGearGeometry`, `analyzeInvoluteGearPair`, `evaluateInvolutePointAtRadius`, `sampleInvoluteFlank`, `InvoluteGearInput`, `InvoluteGearGeometry`
  - `packages/horology/src/iso-286.ts` *(read-only)*: `HorologyMathError`
  - `packages/kernel/src/port/brep-kernel.ts` *(read-only)*: `PlanarCurve2DSegment`, `createPlanarFaceFromCurveLoops`, `createClosedWireFromCurves2D`, `extrudeShape`, `loftWiresShape`, `revolveShape`, `booleanFuse`, `booleanCut`, `locateShape`, `createBox`, `createCylinder`, `getMinimumDistance`, `measureOverlapVolume`, `getEdgeDescriptors`, `getFaceDescriptors`, `getEdgeNurbsData`, `getShapeMaxTolerances`, `isValidShape`, `getVolume`, `getBoundingBox`, `exportStep`, `importStep`, `releaseShape`, `getActiveShapeCount`, `getWasmShapeCount`
  - `packages/kernel/src/quality/pdq-checker.ts` *(read-only)*: `checkShapePdq`, `VDA_4955_DEFAULT_THRESHOLD_MM`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-6-track-a` (Swarm `workspace: "share"` or `../sjcad-wave-6-track-a`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-a.md`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/horology/src/gears/watch-gear-profiles.ts` *(new)*
  - `packages/horology/src/gears/watch-gear-builder.ts` *(new)*
  - `packages/horology/src/gears/involute-gear-builder.ts` *(new)*
  - `packages/horology/src/horology-parts/movement-parts.ts` *(new)*
  - `packages/horology/src/quality/vda4955-report.ts` *(new)*
  - `packages/horology/tests/m6-1-*.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by Tracks B/C — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/horology/src/index.ts` *(Coordinator wires re-exports in `chore/wave-6-close`; tests import directly from new module paths)*
  - `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/jewels/**`, `packages/horology/package.json`, `packages/horology/tsconfig*.json`, `packages/horology/vitest.config.ts`, `packages/horology/tests/{involute-gear,iso-286,tolerance-stack,smoke}.test.ts`
  - `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`, `wasm/**`, root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, deliver the complete headless `M6.1` Horology Gear & Movement Blank Suite inside `@sjcad/horology` — shipping real 3D B-Rep spur, multi-section `loft` helical, and internal involute gears (`H-01 <= 1e-5 mm` across `m = 0.05–10 mm`), pluggable watch-gear profile tables (`H-02`, zero licensed tables committed, `NORTH-STAR.md` untouched), `m = 0.05 mm` meshing watch wheel & pinion pairs with 12-step direct `Common(fuzzy=0)` mesh-cycle verification & STEP AP242 round-trip (`H-03 <= 1e-5 mm³`), mixed-scale document validation (`K-07 <= 1e-5 mm`), barrel/arbor/mainplate/bridge blank generators, and the `< 0.020 mm` VDA 4955 export warning report (`H-06`) with `P-13 = 0` leaks and `+0 B` App JS delta.

## Technical Specification

1. **Pluggable `WatchGearProfileTable` Registry & Depthing Calculator (`packages/horology/src/gears/watch-gear-profiles.ts`):**
   - Implement the `R9` §3.2 contracts: `WatchGearStandardId`, `ProfileTableProvenance`, `WatchToothProfileMode` (`'epicycloid' | 'ogival'`), `WatchGearRole`, `PinionOgiveStyle`, `WatchGearToothFactors`, `WatchGearProfileTable`, `WatchWheelSpokeSpec`, `WatchGear3DParams`, `WatchGearPairDepthingAnalysis`, `WatchGearBuildResult`.
   - Ship built-in **`NIHS_20_02_CLASSICAL_REFERENCE`** (public textbook/classical watchmaking proportions across standard wheel/pinion tooth counts, explicitly tagged `provenance: 'classical-reference'`, `normativelyVerified: false`, zero licensed NIHS/AFNOR tables committed).
   - Provide runtime `registerWatchGearProfileTable(table)`, `getWatchGearProfileTable(id)`, and `listWatchGearProfileTables()` so owner-licensed `NIHSG_20_30` (`SNG 282030`) or `AFNOR_NF_S80_525` factor tables drop in at runtime with zero algorithm changes.
   - Implement `analyzeWatchGearPairDepthing(...)` computing operating center distance, clearances, warnings, and exact meshing pinion phase `meshingPinionPhaseRad = (Z_p % 2 === 0) ? Math.PI / Z_p : 0` (`R9` §4.3).

2. **3D B-Rep Watch Wheel/Pinion & ISO 53 Involute Gear Builders (`packages/horology/src/gears/{watch-gear-builder,involute-gear-builder}.ts`):**
   - **Shared-Vertex Precision Rule (`R9` §4.3):** Generate tooth `k`'s closing root-arc end vertex from the identical IEEE-754 expression as tooth `(k + 1) % z`'s start vertex so healed closed wires hit `maxTol <= 1e-6 mm` (`<= 1e-4 mm` horology budget).
   - **`watch-gear-builder.ts`:** Build 2D `PlanarCurve2DSegment[]` loops + 3D B-Rep solids via `createPlanarFaceFromCurveLoops` -> `extrudeShape` for both **`epicycloid`** (`interpolated` BSpline flanks) and **`ogival`** (circular-arc addendum fitted via 3-point chord/midpoint or `ogiveRadiusFactor`), supporting arbor bores and crossing-out spokes (`WatchWheelSpokeSpec`). Enforce the **pointed-ogive guard**: if tip chord `< 1e-3 mm` (`PRECISION_PROFILES.horology.minFeatureSizeMm`), omit the tip-land arc and meet addendum curves at a single shared apex `[r_tip, 0]` so `X-13` `TINY_EDGE` stays `0`.
   - **`involute-gear-builder.ts`:** Wrap existing read-only `computeInvoluteGearGeometry()` & `sampleInvoluteFlank()` (never duplicate `involute-gear.ts` math!):
     - **External Spur (`external_spur`):** Default **`flankSampleCount = 25`** with `spacing: 'chebyshev-roll'` emitted as `PlanarCurve2DSegment` `{ kind: 'interpolated', points }` -> `createPlanarFaceFromCurveLoops` -> `extrudeShape`, achieving **`H-01 <= 1e-5 mm`** across `m = 0.05–10 mm` (empirically `<= 7.88e-6 mm` at `m = 10 mm`).
     - **External Helical (`external_helical`):** Use ADR `007` Spike #3 winner — multi-section **`loftWiresShape(wires, { isSolid: true, ruled: false })`** with `K = helicalSectionCount ?? Math.max(5, Math.ceil(Math.abs(totalTwistRad) / 0.15) + 3)` closed wires built via `createClosedWireFromCurves2D` (releasing all wire handles in `try/finally`, subtracting optional bore cleanly, `P-13 = 0`).
     - **Internal Ring (`internal_ring`):** Export `computeInternalInvoluteGearGeometry()` (`r_tip_internal = r_p - m*(h_a* - x)`, `r_root_internal = r_p + m*(h_a* + c* + x)`); build CCW outer circle (`outerRimDiameterMm`) + strictly CW inner tooth loop (`holeLoops = [internalToothLoopCW]`) via `createPlanarFaceFromCurveLoops` -> `extrudeShape`.
   - Export `verifyWatchGearPairMeshCycle(kernel, wheelShapeId, pinionShapeId, options)` running a deterministic `steps`-step (default `12`) rotational sweep (`θ_p(θ_w) = meshingPinionPhaseRad - (Z_w / Z_p) * θ_w`) using **`locateShape` + direct `measureOverlapVolume(wLoc, pLoc, volumeThresholdMm3)` (`Common(fuzzy=0)`)** — **never** calling `getMinimumDistance()` inside the loop (`37×` CI speedup per `R9` & `A2` §3.2!) and releasing all located handles in `try/finally` (`P-13 = 0`).

3. **Horology Movement Blank Generators (`packages/horology/src/horology-parts/movement-parts.ts`):**
   - Implement pure-`BRepKernel` parametric builders (zero imports from Track B's `jewels/**` — use structural `WatchPlateScrewHoleSpec { id, centerXY, boreDiameterMm, counterboreDiameterMm?, counterboreDepthMm?, label? }` instead of importing `WatchScrewDesignation`!):
     - `buildMainspringBarrel(kernel, params)` (hollow drum + floor + arbor bore + optional integral gear teeth, `isValidShape === true`, `P-13 = 0`).
     - `buildWatchArbor(kernel, params)` (coaxial stacked pivots, shoulders, wheel seats, pinion body, square along `+Z`, `isValidShape === true`, `P-13 = 0`).
     - `buildWatchPlateOrBridge(kernel, params)` (`mainplate | bridge | cock` from CCW `outerLoop` + jewel bores/sinks + steady-pin holes + counterbored screw holes via `createPlanarFaceFromCurveLoops` + `extrudeShape` + `booleanCut`, `isValidShape === true`, `P-13 = 0`).

4. **`H-06` VDA 4955 `< 0.020 mm` Sub-Threshold Feature Export Warning Report (`packages/horology/src/quality/vda4955-report.ts`):**
   - Implement `analyzeVda4955SubThresholdFeatures(kernel, shapeId, thresholdMm = VDA_4955_DEFAULT_THRESHOLD_MM): SubThresholdExportWarningReport` (`R9` §3.2) strictly through read-only `getEdgeDescriptors(shapeId)` + `getFaceDescriptors(shapeId)` (`P-13 = 0`).
   - Count edges with `length < thresholdMm` (`0.020 mm` default) and faces with `area < thresholdMm^2` (`4e-4 mm²`), explicitly excluding analytical sphere/cone UV pole/apex singularities (`length <= 1e-12 mm` adjacent to 1 `sphere` or `cone` face, matching `pdq-checker.ts`) so zero false positives fire on analytical spheres/cones while exact `120` tip edges fire on an `m = 0.05 mm` 60T watch wheel (and `checkShapePdq(kernel, wheelId, 'horology').ok === true`).

5. **CI-Safe Vitest Suites & Auto-Ingested `verify` Gates (`packages/horology/tests/m6-1-*.test.ts`):**
   - Split multi-solid OCCT assertions across separate `it(...)` blocks with explicit **`{ timeout: 30_000 }`** or **`{ timeout: 45_000 }`** (`A2` §3.3 CI 2-core V8 coverage budget!) and assert `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` (`P-13 = 0`) after every test.
   - Emit leading-ID + `[value=<num>]` titles for deterministic `verify` gates **`H-01`**, **`H-02`**, **`H-03`**, **`K-07`**, and **`H-06`**:
     - `H-01: 3D B-Rep extruded spur & loft helical involute flank deviation at 50 radii across m = 0.05–10 mm [value=<maxDevMm>]` (`<= 1e-5 mm`, extracting actual OCCT B-Rep `bspline` flank edges via `getEdgeNurbsData` & evaluating 50 radii vs `evaluateInvolutePointAtRadius`, plus helical `loft` Cavalieri volume & mid-plane flank checks and valid internal ring gear, `{ timeout: 30_000 }`).
     - `H-02: pluggable WatchGearProfileTable coverage (classical-reference + injected NIHSG_20_30/AFNOR_NF_S80_525, epicycloid & ogival) [value=100]` (verify valid 3D solids across `Z_p ∈ {6, 8, 10, 12}` & `Z_w ∈ {30, 60, 80}` + `provenance`/`normativelyVerified` tags, `{ timeout: 30_000 }`).
     - `H-03: m = 0.05 mm watch gear pair (60T spoked wheel x 10T pinion) valid solids, 12-step zero-interference cycle, seeded clash & STEP AP242 round-trip [value=<maxStepVolDeltaMm3>]` (`<= 1e-5 mm³`, `0` clean overlap across 12 steps via direct `measureOverlapVolume`, seeded `0.05 mm` clash `> 1e-4 mm³`, `K-08` deterministic STEP, split sweep & STEP blocks `{ timeout: 45_000 }`).
     - `K-07: mixed-scale horology doc (m = 0.05 mm watch gear + planar 2000x1000x2 mm panel) validity, dim accuracy & exact interference [value=<maxErrMm>]` (`<= 1e-5 mm`, keep panel strictly planar `12` tris per `A2` §3.2, verify `0.010 mm` separation & `0.050 mm` penetration volume error `<= 1e-5 mm³`, `{ timeout: 30_000 }`).
     - `H-06: VDA 4955 sub-0.020 mm export warning report exact counts on m = 0.05 mm wheel/pinion & zero sphere/cone pole false positives [value=100]` (assert `120` sub-`0.020 mm` edges on 60T wheel, `0` on 10T pinion, `0` on sphere/cone, AND `checkShapePdq(..., 'horology').ok === true`, `{ timeout: 30_000 }`).
   - Add unit tests for `buildMainspringBarrel`, `buildWatchArbor`, and `buildWatchPlateOrBridge` (`isValidShape === true`, expected volumes/bores, `P-13 = 0`).

## Non-Goals
- Do not modify `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/package.json`, `packages/horology/src/jewels/**`, `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, or `packages/app/**`.
- Do not commit any licensed NIHS, AFNOR, or copyrighted ISO table text, and do not edit `docs/architecture/NORTH-STAR.md`.
- Do not call `getMinimumDistance()` inside the 12-step `H-03` mesh-cycle loop or use `interpolatePointsWithTangents` for gear flanks.

## Verification Protocol
- Run full headless checks and verify diff isolation:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- Confirm `boundaries.test.ts` (`5/5`), `packages/app/dist/assets/` JS size changes by `+0 B` (`<= 430,000 B`), `P-13 = 0` leaks across every test, and all `m6-1-*.test.ts` blocks pass cleanly well within their `30_000–45_000 ms` timeouts.
- Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-6-track-a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md` recording measured `H-01` 3D flank deviation across `m = 0.05–10 mm`, `H-03` 12-step sweep latency & STEP round-trip delta, `K-07` error, and `H-06` warning counts.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass (`0` errors, `0` warnings, `0` skipped); `m6-1-*.test.ts` passes `H-01` (`<= 1e-5 mm` on real 3D OCCT extruded spur + helical `loft` + valid internal ring across `m = 0.05–10 mm`), `H-02` (pluggable `WatchGearProfileTable` classical-reference + injected `NIHSG_20_30`/`AFNOR_NF_S80_525` in `epicycloid` & `ogival` modes), `H-03` (`m = 0.05 mm` 60T×10T valid solids, 12-step direct `Common(fuzzy=0)` `0` overlap + seeded clash, STEP AP242 delta `<= 1e-5 mm³`), `K-07` (`<= 1e-5 mm` planar `2000×1000×2 mm` panel + `0.05 mm` gear), `H-06` (`120` exact sub-`0.020 mm` edges on 60T wheel, `0` pole false positives, `X-13` horology PDQ PASS), barrel/arbor/plate builders, and `P-13 = 0`.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `@sjcad/horology` stays 100% headless (`boundaries.test.ts` `5/5` PASS, `0` `occt-wasm` imports), zero licensed NIHS/ISO/AFNOR table text committed, `NORTH-STAR.md` & `packages/horology/src/{index,involute-gear,iso-286,tolerance-stack}.ts` untouched, App JS delta is `+0 B` (`<= 430,000 B`), and `git diff --name-only main..HEAD` touches exclusively Track A's Owned Allowlist.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Pointed watch-gear tips (`< 1e-3 mm` tip chord) collapse cleanly to a shared apex without `X-13` `TINY_EDGE` failures; invalid modules (`<= 0`), degenerate internal outer rim (`outerRimDiameterMm <= rootDiameterMm`), oversized bore/spoke intersections, or unknown `profileTableId` throw structured `HorologyMathError`s without leaking any WASM shape handles (`P-13 = 0`).
