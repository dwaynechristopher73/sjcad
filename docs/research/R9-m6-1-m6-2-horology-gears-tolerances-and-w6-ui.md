# R9 — Wave 6 Architecture Research: `M6.1`–`M6.2` Horology Gears, Jewels, Tolerances, `K-07`/`H-01`–`H-06`, `MG-2`/`HG-2` & `W6-UI` (`M5.2`/`M5.3` Workbench)

- **Author:** Benjamin Franklin (`@franklin-researcher`, SJ Cad Principal CAD/CAM Researcher)
- **Status:** Wave 6 Planning Research Specification (Ready for Hamilton `A2` Cross-Check & Adams `ADR 016` / `WAVE-6-MANIFEST.md`)
- **Branch / Base:** `docs/plan-wave-6` (branched from clean `main` `1f090cd`, Milestone 5 `100%` complete)
- **Verified Kernel Runtime:** `occt-wasm@5.18.6-sjcad.1` (custom reproducible `wasm32` pthreads build from ADR `014`, Node `v26.13.1`, empirically probed via real Node executions — zero guessed bindings)
- **Aligned With:** `docs/architecture/NORTH-STAR.md` *(100% immutable)*, `docs/architecture/OWNER-INPUTS.md` (§1, §3.5–§3.6, §4, §5.2–§5.3), `docs/research/R3-horology-and-assemblies.md`, ADRs `007`, `011`, `012`, `013`, `014`, `015`

---

## 1. Executive Recommendation

1. **Minimal Pre-Wave 6 Seam Prep — Add Strictly Two Arena-Scoped 2D Curve-Loop Port Methods to `BRepKernel` (Zero WASM Rebuild):**
   - Audit of `packages/kernel/src/port/brep-kernel.ts` shows that `BRepKernel` already exposes `createInterpolatedCurveShape`, `createNurbsEdgeShape`, `createWireFromEdgesShape`, `addFaceHolesShape`, `loftWiresShape`, `sweepWireShape`, `extrudeShape`, `locateShape`, `getMinimumDistance`, `measureOverlapVolume`, `getEdgeDescriptors`, `getFaceDescriptors`, `getShapeMaxTolerances`, `isValidShape`, and `exportStep`/`importStep`/`exportXcafStep`.
   - However, `createPlanarFaceFromProfile()` accepts only `line | arc | circle` (`SketchProfileSegment`), and assembling a 60-tooth watch wheel (`~360` edges) via individual JS-side edge `ShapeId` calls would allocate 360+ handle map entries per gear and lacks `healWire` + planar `makeFace` in one atomic arena.
   - **Recommendation:** Add **strictly two** arena-bracketed (`checkpoint()` / `releaseSince(mark)`, `P-13 = 0`) methods to `BRepKernel` / `OcctWasmBRepKernel` in Pre-Wave 6 Seam Prep:
     1. **`createPlanarFaceFromCurveLoops(frame, outerLoop, holeLoops, wireHealToleranceMm): ShapeId`** — builds exact closed planar B-Rep faces from `PlanarCurve2DSegment` loops (`line | arc | circle | interpolated`) -> `makeWire` -> `healWire(raw, wireHealToleranceMm)` -> `makeFace` -> `addHolesInFace` (`0` intermediate JS handles). Serves external spur gears, internal ring gears, spoked watch wheels, mainplates/bridges, and radial cams.
     2. **`createClosedWireFromCurves2D(frame, loop, wireHealToleranceMm): ShapeId`** — builds one healed closed 3D `Wire` on any `SketchPlaneFrame` from the same `PlanarCurve2DSegment[]` contract, feeding directly into the already-existing **`loftWiresShape(wireIds, { isSolid: true, ruled: false })`** for helical gears.
   - **Zero other port methods are needed:** `H-06` (`< 0.020 mm` VDA 4955 export warning report) runs 100% through existing read-only `getEdgeDescriptors(shapeId)` + `getFaceDescriptors(shapeId)` + `checkShapePdq()`.

2. **Three Critical Empirical Findings from Real `occt-wasm@5.18.6-sjcad.1` Probes (Override Earlier R3/ADR 007 Assumptions):**
   - **Finding A (`H-01` Flank Interpolation Bug Caught):** Calling `occt.interpolatePointsWithTangents(pts, startTan, endTan)` with unit tangents at `N = 9` (as drafted in R3 §4.3) produced **`0.04084 mm` flank error at `m = 10 mm`** (`4,084×` over `H-01 <= 1e-5 mm`!) and **`0.000204 mm` at `m = 0.05 mm`** (`20×` over!) because OCCT's `GeomAPI_Interpolate::Load(V1, V2, Scale=Standard_True)` rescales end tangents by global average chord length, causing severe endpoint overshoot (`142×` worse than untangented interpolation on identical points). Switching to **`occt.interpolatePoints(pts, false)`** (not-a-knot $C^2$ cubic B-spline) with **`N = 25` Chebyshev-roll samples** drops actual 3D OCCT B-Rep flank deviation to **`3.938e-8 mm` at `m = 0.05 mm`** and **`7.875e-6 mm` at `m = 10.0 mm`** — passing `H-01 <= 1e-5 mm` across the entire `m = 0.05–10 mm` sweep with `0` leaks.
   - **Finding B (`H-03` & `M6.3` Mesh-Cycle Speedup — `37×` Faster):** Calling `getMinimumDistance()` (`BRepExtrema_DistShapeShape`) across 12 mesh steps of a 60T (`382` faces) × 10T (`62` faces) watch gear pair took **`35,825 ms`** (`2,985 ms/step`, $O(F_1 F_2) = 23,684$ face-pair extrema). Calling **`measureOverlapVolume(wLoc, pLoc, volumeThreshold)`** (`booleanOp(Common, fuzzyValue: 0)`) directly on AABB-overlapping gear pairs took **`969.1 ms` total (`80.8 ms/step`, `37×` faster!)** with `0` interference on clean mesh, `3.59e-4 mm³` exact overlap detection on seeded clash, and `0` leaked handles.
   - **Finding C (ADR 007 Spike #3 Closed — Multi-Section `loft` Beats `sweepFull`):** Across `m = 0.05, 0.15, 0.50 mm` (`z = 20, β = 15°`), multi-section **`loft(K = max(5, ceil(|twist|/0.15) + 3), isSolid=true, ruled=false)`** achieved `maxTol = 1.00e-7 mm` (`5×–42×` tighter than `sweepFull`), `volRelErr = 1.18–1.31e-7` (`6×` better than `sweepFull`), and mid-plane flank deviation **`6.66e-7 mm`** (`4×` tighter than `sweepFull`'s `2.66e-6 mm`). Lock **multi-section `loft`** as the primary helical gear solid constructor.

3. **Pre-`M6.1` FH Standards Gate — Pluggable `WatchGearProfileTable` Architecture (Zero `NORTH-STAR.md` Edits, Zero Licensed Tables Committed):**
   - `NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525`/`526` remains pending owner FH email reply (`OWNER-INPUTS.md` §4 & §8 #1).
   - **Recommendation:** Implement a clean **pluggable `WatchGearProfileTable` registry** in `@sjcad/horology` supporting both **true theoretical epicycloid BSpline** (`epicycloid`) and **circular-arc ogive** (`ogival`) tooth generation:
     - Ships with built-in **`NIHS_20_02_CLASSICAL_REFERENCE`** (public textbook/classical watchmaking proportions, explicitly tagged `provenance: 'classical-reference'`, `normativelyVerified: false`, zero licensed standard text committed).
     - Accepts validated user/owner-injected **`NIHSG_20_30` / `SNG_282030` / `AFNOR_NF_S80_525`** profile-factor tables at runtime (`registerWatchGearProfileTable()` / `profileTable` parameter) with zero algorithm rewrites and zero changes to `docs/architecture/NORTH-STAR.md` §1.

4. **Reuse 100% of Wave 1 `AOT-MATH-1` `@sjcad/horology` Math & Close `M6.2` + `MG-2` + `HG-2`:**
   - Existing `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts` already pass `H-04` (`<= 1e-9`) and `H-05` (`100%` exact table match across `1–500 mm`) and provide the pure-TS ISO 53 involute math foundation. **Do not rewrite or duplicate any existing export.**
   - Extend `@sjcad/horology` with modular `M6.1` 3D B-Rep builders (involute spur/helical/internal, spoked watch wheels/pinions, depthing calculator, mainspring barrel, multi-step arbor, bridge/mainplate blank, `H-06` VDA 4955 `< 0.020 mm` export warning report) and `M6.2` modules (3D linear sensitivity projection on top of `analyzeToleranceStack`, optional ISO 286 bearing-housing hole zones `G`/`JS`/`K`/`M`/`N`/`P`, friction-jewel geometry & `sideshake`/`endshake` tolerance engine tagged `reference-default` pending `NIHS 04-04`, micro-fasteners `S 0.3`–`S 2.0` nominal envelopes tagged `reference-default` pending `NIHS 06-10`, steady-pin patterns, plus end-to-end **`MG-2`** and **`HG-2`** integration builders).

5. **Zero-Coupling `W6-UI` (`packages/app/**`, Consuming Exclusively Merged `main` `M5.2` + `M5.3` APIs — Locked Option A):**
   - Expose interactive **`Mates & Clash (M5.2)`**, **`Sheet Metal (M5.3)`**, and **`HLR 2D Drawing (M5.3)`** as **3 tabs inside one new hidden-by-default `MachineryPanel`** (`packages/app/src/ui/machinery-panel.ts`), triggered by a distinct `INSPECT` overflow class `.ribbon-group-machinery-overflow { position: absolute; left: 1500px; top: 4px; bottom: 4px; }` (past `assemblyGroup` at `left: 1320px` and past `09-01`'s scrolled right edge). Leave `packages/app/src/ui/assembly-panel.ts` **100% untouched** to guarantee `0.0000%` byte-identity on `01`–`09` goldens (including `09-01.png`) and minimize `P-18` JS cost.
   - Runs 100% off-thread in `cad.worker.ts` (preserving the 100% main-thread `@sjcad/kernel` root-barrel lock and lean worker setup-package composition), verified by Layer 2 hands-on script **`10-w6-mates-sheet-metal-hlr.handson.ts`**.

---

## 2. Candidate Evaluation Matrix

### 2.1 Involute Flank B-Rep Curve Fitting in `occt-wasm@5.18.6-sjcad.1` (`H-01`)

| Candidate | Measured Max 3D B-Rep Flank Deviation (`m = 0.05 mm`) | Measured Max 3D B-Rep Flank Deviation (`m = 10.0 mm`) | `H-01 <= 1e-5 mm` Across `m = 0.05–10 mm` | Build Time (`24T` Solid) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`interpolatePoints(pts, false)` (`N = 25`, Chebyshev-roll, no tangents)** | **`3.938e-8 mm`** | **`7.875e-6 mm`** | **PASS (`100%`, `1.27×–254×` margin)** | `~55 ms` | **Selected (Recommended)** |
| `interpolatePoints(pts, false)` (`N = 21`, Chebyshev-roll) | `7.687e-8 mm` | `1.537e-5 mm` | **FAIL at `m = 10 mm`** (`1.54×` over) | `~50 ms` | Rejected |
| `interpolatePoints(pts, false)` (`N = 15`, Chebyshev-roll) | `3.504e-7 mm` | `7.007e-5 mm` | **FAIL at `m >= 5 mm`** | `~45 ms` | Rejected |
| `interpolatePointsWithTangents(pts, T0, T1)` (`N = 9`, Chebyshev — R3 draft) | `2.042e-4 mm` | `4.084e-2 mm` | **FAIL (`20×–4,084×` over!)** | `~50 ms` | **Rejected (Empirical OCCT Trap)** |
| `interpolatePointsWithTangents(pts, T0, T1)` (`N = 15`, uniform roll) | `1.851e-4 mm` | `3.703e-2 mm` | **FAIL (`18×–3,700×` over!)** | `~55 ms` | Rejected |
| Dense `makeLineEdge` polyline (`>= 60` edges/flank) | `~1e-4 mm` | `~2e-2 mm` | Fails exact analytic B-Rep & bloats STEP | `> 250 ms` | Rejected |

### 2.2 Helical Gear 3D Solid Construction (ADR 007 Spike #3 — Closed Empirically)

| Candidate | `isValid` (`m = 0.05 / 0.15 / 0.50 mm`) | Max B-Rep Tol (`mm`) | Cavalieri Volume Rel Error | Mid-Plane (`z = b/2`) Flank Dev (`m = 0.5 mm`) | Build Latency (`20T, β = 15°`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Multi-Section `loftWiresShape(isSolid: true, ruled: false)`, adaptive `K = max(5, ceil(\|twist\|/0.15) + 3)`** | **`true / true / true`** | **`1.00e-7 mm`** (`5×–42×` tighter) | **`1.18–1.31e-7`** (`6×` better) | **`6.66e-7 mm`** (`4×` tighter) | `130–146 ms` | **Selected (Recommended)** |
| `sweepFull(SweepMode.Auxiliary, auxSpine: helix, curvilinearEquivalence: false)` | `true / true / true` | `5.23e-7 – 4.26e-6 mm` | `7.79e-7` | `2.66e-6 mm` | `80–101 ms` | Secondary fallback only |

### 2.3 Multi-Step Rotational Mesh-Cycle Interference Check (`H-03` & `M6.3`)

| Candidate | Measured 12-Step Latency (`60T × 10T`, `m = 0.05 mm`) | Exact Volumetric Overlap (`0` False Clashes) | Leaked Handles (`P-13`) | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **Direct `measureOverlapVolume` (`Common(fuzzyValue: 0)`) on AABB-overlapping pairs** | **`969.1 ms` (`80.8 ms/step`)** | **Exact** (`0` clean; `3.59e-4 mm³` on `0.05 mm` clash) | **`0`** | **Selected for `H-03` & `M6.3` Mesh Cycles** |
| `getMinimumDistance` (`BRepExtrema`) + `Common(fuzzyValue: 0)` | `35,825 ms` (`2,985 ms/step`, **`37×` slower**) | Exact | `0` | Use **only** when explicit clearance distance (`clearanceLimitMm > 0`) is requested |
| Triangle-Mesh BVH only | `< 10 ms` | Approximate (deflection false positives/negatives) | `0` | Viewport drag preview only; never authoritative |

### 2.4 Pre-`M6.1` FH Standards Gate Strategy (`NIHS 20-02` vs `NIHSG 20-30`)

| Candidate | Respects `NORTH-STAR.md` Immutability | License Hygiene (`OWNER-INPUTS.md` §4) | Unblocks `M6.1` / `HG-2` Now | Effort to Adopt Purchased `NIHSG 20-30` / `AFNOR NF S80-525` | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Pluggable `WatchGearProfileTable` Registry + `NIHS_20_02_CLASSICAL_REFERENCE` (`provenance: 'classical-reference'`, `normativelyVerified: false`)** | **100% (0 bytes changed)** | **100% (zero licensed tables committed)** | **Yes** | Drop-in JSON/TS table object (`0` algorithm changes) | **Selected (Recommended)** |
| Hard-code unverified secondary NIHS 20-02 tables as normative | Yes | Violates Honesty & License rules | Yes | High refactor + false normative claim | Rejected |
| Freeze all of `M6.1` until FH email & standards purchase completes | Yes | Yes | **No (blocks Wave 6)** | N/A | Rejected |

### 2.5 Pre-Wave 6 `BRepKernel` Seam Prep Footprint

| Candidate | New `BRepKernel` Methods | JS Handle Allocations (`60T` Wheel) | Supports Involute + Epicycloid + Helical + Internal + Spokes | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **2 Loop-Based Arena Methods (`createPlanarFaceFromCurveLoops` + `createClosedWireFromCurves2D`)** | **2** | **1** (for entire spoked gear face) | **Yes (100%)** | **Selected (Recommended)** |
| Individual edge port methods (`makeLineEdge`, `makeArcEdge`, `makeCircleEdge`, `healWire`, `makeFace`) | 5–6 | `~380+` per gear | Yes (verbose, high leak surface) | Rejected |
| Widen `SketchProfileSegment` in `profile-extractor.ts` with `interpolated` | 0–1 | 1 | High blast radius across `sketcher`, `extrude`, `revolve`, `document-session` | Rejected |

### 2.6 `W6-UI` Surface Architecture (Zero Cross-Track Coupling & Zero Golden Drift)

| Candidate | Cross-Track Coupling to W6 Tracks A/B | `01`–`09` Idle Golden Drift | Reuses Existing Wave 5 Panels/Styles | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **Option A (Locked): Single 3-tab hidden-by-default `MachineryPanel` (`Mates & Clash`, `Sheet Metal`, `HLR 2D Drawing`) via `.ribbon-group-machinery-overflow { left: 1500px }`; `assembly-panel.ts` 100% untouched** | **`0` (100% merged `main` APIs)** | **`0.0000%` (strictly guarantees `01`–`09` incl. `09-01.png` byte-identical)** | **Highest (lowest `P-18` delta)** | **Selected (Recommended)** |
| Sub-tabs inside existing `AssemblyWorkbenchPanel` + `MachineryPanel` | `0` | Risk of scrollbar/layout shift on `09-01.png` | High | Rejected (superseded by Option A) |
| New top-level Ribbon tabs (`ASSEMBLY`, `SHEET METAL`, `DRAWING`) | `0` | **Breaks `01`–`09` Ribbon golden screenshots!** | Low | Rejected |
| Bundle `M6.1` Horology UI into `W6-UI` | **Violates Wave 6 track disjointness** | N/A | N/A | Rejected (queue Horology UI into Wave 7 after W6 merges) |

---

## 3. Exact Headless Kernel & Data Contracts

All contracts obey `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, canonical IEEE-754 Z-up `mm` & `rad`, zero DOM/Three.js imports in headless packages, and `P-13 = 0` leak-free handle discipline.

### 3.1 Pre-Wave 6 Seam Prep: Minimal `BRepKernel` Extensions (`packages/kernel/src/port/brep-kernel.ts`)

```ts
/**
 * Exact 2D curve segment in a SketchPlaneFrame's local (u, v) plane (canonical mm)
 * for constructing high-precision closed planar B-Rep wires and faces (M6.1 gears,
 * watch wheels, cams, mainplates) inside a single arena-scoped kernel call.
 */
export type PlanarCurve2DSegment =
  | {
      readonly kind: 'line';
      readonly start: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'arc';
      readonly start: Vec2;
      readonly mid: Vec2;
      readonly end: Vec2;
    }
  | {
      readonly kind: 'circle';
      readonly center: Vec2;
      readonly radius: number;
      /** true = CCW (+normal outer boundary), false = CW (-normal hole boundary). */
      readonly ccw: boolean;
    }
  | {
      /**
       * Exact C2 not-a-knot cubic B-spline through `points` via `occt.interpolatePoints(pts, false)`.
       * NOTE (R9 Probe 3A): Do NOT pass unit end-tangents for involute flanks — OCCT's
       * `GeomAPI_Interpolate::Load(V1, V2, Scale=Standard_True)` introduces O(h^2) endpoint
       * overshoot (`4.08e-3 * m` error vs `7.88e-7 * m` untangented at N=25 Chebyshev-roll).
       */
      readonly kind: 'interpolated';
      readonly points: readonly Vec2[];
      readonly periodic?: boolean | undefined;
    };

/** Strictly additive Pre-Wave 6 Seam Prep methods on BRepKernel. */
export interface BRepKernelWave6SeamExtensions {
  /**
   * Build one closed, healed 3D TopoDS_Wire lying on `frame` from ordered 2D curve segments.
   * Executes inside `checkpoint()`/`releaseSince(mark)` (`P-13 = 0`); returns 1 caller-owned `ShapeId`.
   * Feeds directly into existing `loftWiresShape(wires, { isSolid: true, ruled: false })` for helical gears.
   */
  createClosedWireFromCurves2D(
    frame: SketchPlaneFrame,
    segments: readonly PlanarCurve2DSegment[],
    wireHealToleranceMm: number,
  ): ShapeId;

  /**
   * Build one exact planar TopoDS_Face on `frame` from a CCW `outerLoop` and zero or more CW `holeLoops`
   * (arbor bore, crossing-out spokes, internal ring teeth, jewel pockets).
   * Executes inside `checkpoint()`/`releaseSince(mark)` (`P-13 = 0`); returns 1 caller-owned `ShapeId`.
   * Feeds directly into existing `extrudeShape(faceId, [0, 0, thicknessMm])`.
   */
  createPlanarFaceFromCurveLoops(
    frame: SketchPlaneFrame,
    outerLoop: readonly PlanarCurve2DSegment[],
    holeLoops: readonly (readonly PlanarCurve2DSegment[])[],
    wireHealToleranceMm: number,
  ): ShapeId;
}
```

- **Adapter Implementation Contract (`packages/kernel/src/adapter/occt-wasm-kernel.ts`):**
  - Map 2D `(u, v)` -> 3D `frame.origin + u * frame.xAxis + v * frame.yAxis` (matching existing `#sketchToWorld`).
  - For `circle`: pass normal `+frame.normal` when `ccw === true` and `-frame.normal` when `ccw === false`.
  - For `arc`: use 3-point `this.#occt.makeArcEdge(pStart, pMid, pEnd)` (matching ADR `005` §4.3).
  - For `interpolated`: require `points.length >= 2`, call `this.#occt.interpolatePoints(pts3, seg.periodic === true)`.
  - Build `rawWire = this.#occt.makeWire(edgeHandles)` -> `healedWire = this.#occt.healWire(rawWire, wireHealToleranceMm)` -> `face = this.#occt.makeFace(healedWire)` -> if `holeLoops.length > 0`, `face = this.#occt.addHolesInFace(face, healedHoleWires)`.
  - Copy/protect the single returned `ShapeHandle` outside `checkpoint()` / `releaseSince(mark)` (exact same pattern as `createPlanarFaceFromProfile`), validating `this.#occt.isValid(result)` and `getSurfaceArea(face) > 0`.
  - Re-export `PlanarCurve2DSegment` from `packages/kernel/src/index.ts`.

---

### 3.2 `M6.1` Architecture (`@sjcad/horology` — Zero Duplication of Existing `involute-gear.ts`)

#### Existing `packages/horology/src/involute-gear.ts` Audit (REUSE — DO NOT DUPLICATE)
- **Already Implemented & Verified:** `involute()`, `inverseInvolute()` (`<= 1e-13 rad`), `computeInvoluteGearGeometry()` (external spur & helical transverse geometry, `z_min`, `x_min`, `topLandThicknessMm`, `diagnostics`), `analyzeInvoluteGearPair()` (`alpha_w`, `a_w`, `y`, `k`, `epsilon_alpha`, `radialClearanceMm`), `evaluateInvolutePointAtRadius()`, `sampleInvoluteFlank()` (`uniform-radius | chebyshev-roll | uniform-roll`).
- **What `M6.1` Adds (New Modules Only, Zero Breaking Changes to `involute-gear.ts`):**
  1. `packages/horology/src/gears/watch-gear-profiles.ts` — Pluggable `WatchGearProfileTable` + `NIHS_20_02_CLASSICAL_REFERENCE` + depthing calculator
  2. `packages/horology/src/gears/watch-gear-builder.ts` — 2D loop + 3D B-Rep watch wheel & pinion builder (`epicycloid` BSpline & `ogival` circular-arc modes + crossing-out spokes + bore)
  3. `packages/horology/src/gears/involute-gear-builder.ts` — 2D loop + 3D B-Rep builder wrapping existing `computeInvoluteGearGeometry()` for **external spur**, **external helical** (multi-section `loftWiresShape`), and **internal ring** (`computeInternalInvoluteGearGeometry()` + outer-circle / CW-inner-tooth `createPlanarFaceFromCurveLoops`), using `N = 25` Chebyshev-roll `interpolated` flanks (`H-01 <= 1e-5 mm` verified on actual 3D OCCT solids!)
  4. `packages/horology/src/horology-parts/movement-parts.ts` — Parametric 3D B-Rep builders for **mainspring barrel**, **multi-step watch arbor** (revolve/stack of pivots, shoulders, wheel seats, square), and **mainplate / bridge blank** (outline + jewel pockets + steady-pin holes + counterbored screw holes)
  5. `packages/horology/src/quality/vda4955-report.ts` — `H-06` VDA 4955 `< 0.020 mm` sub-threshold feature export warning report (separate from `X-13` PDQ!)

```ts
// packages/horology/src/gears/watch-gear-profiles.ts

export type WatchGearStandardId =
  | 'NIHS_20_02_CLASSICAL_REFERENCE'
  | 'NIHSG_20_30'
  | 'AFNOR_NF_S80_525'
  | `CUSTOM_${string}`;

export type ProfileTableProvenance =
  | 'classical-reference'
  | 'owner-licensed-table';

export type WatchToothProfileMode = 'epicycloid' | 'ogival';
export type WatchGearRole = 'wheel' | 'pinion';
export type PinionOgiveStyle = 'full_ogive' | 'one_third_ogive' | 'semicircular';

/** Resolved dimensionless tooth proportions (multiples of module m) for one (role, z, zMate) cell. */
export interface WatchGearToothFactors {
  /** Addendum factor ha* = ha / m (note NIHS tables often publish diametral f = 2 * ha*). */
  readonly addendumFactor: number;
  /** Dedendum factor hf* = hf / m. */
  readonly dedendumFactor: number;
  /** Tooth thickness fraction of circular pitch p = pi*m (e.g., 0.46 wheel, 0.34 pinion). */
  readonly toothThicknessPitchRatio: number;
  /** Optional ogival arc radius factor rho / m (when omitted in ogival mode, fitted to exact epicycloid 3-point chord/midpoint). */
  readonly ogiveRadiusFactor?: number | undefined;
  /** Optional pinion ogive classification. */
  readonly pinionOgiveStyle?: PinionOgiveStyle | undefined;
  /** Minimum root fillet radius factor r_f / m (0 = sharp corner; clamped to half root space). */
  readonly rootFilletFactor?: number | undefined;
}

/**
 * Pluggable watch-gear profile table (Pre-M6.1 FH Standards Gate).
 * Zero licensed NIHS / AFNOR tables are ever committed to Git.
 * Owners inject licensed NIHSG 20-30 / SNG 282030 or AFNOR NF S80-525 factor tables at runtime.
 */
export interface WatchGearProfileTable {
  readonly id: WatchGearStandardId;
  readonly label: string;
  readonly provenance: ProfileTableProvenance;
  readonly normativeCitation: string;
  /** True ONLY when backed by an owner-verified licensed standard table (false for classical-reference). */
  readonly normativelyVerified: boolean;
  resolveFactors(role: WatchGearRole, teeth: number, matingTeeth: number): WatchGearToothFactors;
}

/** Crossing-out spoke specification for watch wheels (planar cutouts inside rim). */
export interface WatchWheelSpokeSpec {
  readonly count: number; // typically 4, 5, or 6
  readonly spokeWidthMm: number;
  readonly hubDiameterMm: number;
  readonly rimWidthMm: number;
  /** Optional corner fillet radius inside cutouts in mm (0 = sharp arc-line corners). */
  readonly cornerFilletMm?: number | undefined;
}

export interface WatchGear3DParams {
  readonly profileTableId?: WatchGearStandardId | undefined;
  readonly customProfileTable?: WatchGearProfileTable | undefined;
  readonly mode: WatchToothProfileMode;
  readonly role: WatchGearRole;
  /** Module m in mm (supported down to 0.05 mm). */
  readonly moduleMm: number;
  readonly teeth: number;
  readonly matingTeeth: number;
  readonly thicknessMm: number;
  readonly backlashRatio?: number | undefined;
  readonly boreDiameterMm?: number | undefined;
  readonly spokes?: WatchWheelSpokeSpec | undefined;
  readonly phaseAngleRad?: number | undefined;
  readonly origin?: Vec3 | undefined;
  /** Explicit factor overrides (bypass table cell for custom R&D depthing). */
  readonly factorOverrides?: Partial<WatchGearToothFactors> | undefined;
}

export interface WatchGearPairDepthingAnalysis {
  readonly profileTableId: WatchGearStandardId;
  readonly provenance: ProfileTableProvenance;
  readonly normativelyVerified: boolean;
  readonly moduleMm: number;
  readonly wheelTeeth: number;
  readonly pinionTeeth: number;
  readonly gearRatio: number;
  readonly nominalCenterDistanceMm: number;
  readonly operatingCenterDistanceMm: number;
  readonly depthingAdjustmentMm: number;
  readonly wheelPitchDiameterMm: number;
  readonly wheelTipDiameterMm: number;
  readonly wheelRootDiameterMm: number;
  readonly pinionPitchDiameterMm: number;
  readonly pinionTipDiameterMm: number;
  readonly pinionRootDiameterMm: number;
  readonly radialClearanceWheelTipToPinionRootMm: number;
  readonly radialClearancePinionTipToWheelRootMm: number;
  /** Initial meshing rotation phase (rad) for the pinion at (+a_w, 0) when wheel tooth 0 sits on +X. */
  readonly meshingPinionPhaseRad: number;
  readonly warnings: readonly string[];
}

export interface WatchGearBuildResult {
  readonly shapeId: ShapeId;
  readonly profileTableId: WatchGearStandardId;
  readonly provenance: ProfileTableProvenance;
  readonly normativelyVerified: boolean;
  readonly mode: WatchToothProfileMode;
  readonly pitchRadiusMm: number;
  readonly tipRadiusMm: number;
  readonly rootRadiusMm: number;
  readonly tipLandWidthMm: number;
  readonly pointedTip: boolean;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}
```

```ts
// packages/horology/src/gears/involute-gear-builder.ts

export type InvoluteGearTopology = 'external_spur' | 'external_helical' | 'internal_ring';

export interface InvoluteGear3DParams extends InvoluteGearInput {
  readonly topology: InvoluteGearTopology;
  readonly faceWidthMm: number;
  /** Bore diameter in mm for external gears (0 or omitted = solid blank). */
  readonly boreDiameterMm?: number | undefined;
  /** Outer rim diameter in mm (required when topology === 'internal_ring', must exceed internal root diameter). */
  readonly outerRimDiameterMm?: number | undefined;
  /** Optional crossing-out spokes for external gears. */
  readonly spokes?: WatchWheelSpokeSpec | undefined;
  /** Number of Chebyshev-roll flank points per tooth flank (default 25 — empirically verified <= 7.88e-6 mm at m=10 mm). */
  readonly flankSampleCount?: number | undefined;
  /** Optional helical loft section count override (default: max(5, ceil(|totalTwistRad| / 0.15) + 3)). */
  readonly helicalSectionCount?: number | undefined;
  readonly phaseAngleRad?: number | undefined;
  readonly origin?: Vec3 | undefined;
}

export interface InvoluteGearBuildResult {
  readonly shapeId: ShapeId;
  readonly geometry: InvoluteGearGeometry;
  readonly topology: InvoluteGearTopology;
  readonly faceWidthMm: number;
  readonly helicalTwistRad: number;
  readonly helicalSectionCount: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}
```

```ts
// packages/horology/src/horology-parts/movement-parts.ts

export interface MainspringBarrelParams {
  readonly outerDiameterMm: number;
  readonly wallThicknessMm: number;
  readonly internalHeightMm: number;
  readonly floorThicknessMm: number;
  readonly arborBoreDiameterMm: number;
  /** Optional integral barrel drum teeth (watch epicycloidal/ogival or involute). */
  readonly gearTeeth?:
    | { readonly kind: 'watch'; readonly params: Omit<WatchGear3DParams, 'boreDiameterMm' | 'spokes' | 'origin'> }
    | { readonly kind: 'involute'; readonly params: Omit<InvoluteGear3DParams, 'boreDiameterMm' | 'spokes' | 'origin'> }
    | undefined;
  readonly origin?: Vec3 | undefined;
}

export interface ArborStepSpec {
  readonly id: string;
  readonly diameterMm: number;
  readonly lengthMm: number;
  readonly role: 'pivot' | 'shoulder' | 'wheel_seat' | 'pinion_body' | 'square';
}

export interface WatchArborParams {
  /** Ordered coaxial steps stacked along +Z from origin. */
  readonly steps: readonly ArborStepSpec[];
  readonly origin?: Vec3 | undefined;
}

export interface WatchPlateJewelHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  /** Reamed pocket diameter in mm (derived via computeJewelBearingFit or explicit). */
  readonly boreDiameterMm: number;
  /** Optional counterbore / sink diameter & depth from top face. */
  readonly sinkDiameterMm?: number | undefined;
  readonly sinkDepthMm?: number | undefined;
}

/**
 * Structural screw-hole specification for mainplates and bridges (zero cross-track import
 * of Track B's `WatchScrewDesignation` / `micro-fasteners.ts` — preserves Wave 6 `∩ = ∅` disjointness).
 */
export interface WatchPlateScrewHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  /** Through-bore or tap-drill diameter in mm (derived externally from nominal screw envelope or explicit). */
  readonly boreDiameterMm: number;
  readonly role: 'clearance' | 'tapped';
  /** Optional counterbore diameter and depth from top face in mm. */
  readonly counterboreDiameterMm?: number | undefined;
  readonly counterboreDepthMm?: number | undefined;
  /** Optional nominal fastener label (e.g. `'S1.0'`) for setup-sheet metadata only. */
  readonly fastenerLabel?: string | undefined;
}

export interface WatchPlateBridgeParams {
  readonly kind: 'mainplate' | 'bridge' | 'cock';
  readonly thicknessMm: number;
  /** Closed CCW outer boundary loop in local XY plane (supports circular movement plates or sculpted bridges). */
  readonly outerLoop: readonly PlanarCurve2DSegment[];
  readonly jewelHoles: readonly WatchPlateJewelHoleSpec[];
  readonly steadyPins?: readonly {
    readonly id: string;
    readonly centerXY: readonly [number, number];
    readonly diameterMm: number;
    readonly depthMm: number;
  }[] | undefined;
  readonly screwHoles?: readonly WatchPlateScrewHoleSpec[] | undefined;
  readonly origin?: Vec3 | undefined;
}
```

```ts
// packages/horology/src/quality/vda4955-report.ts  (H-06 — Distinct from X-13 PDQ!)

/**
 * H-06 VDA 4955 (< 0.020 mm) Sub-Threshold Feature Export Warning Report.
 *
 * Distinct from X-13 (`checkShapePdq`):
 * - In `horology` profile, `X-13` enforces `minFeatureSizeMm = 0.001 mm` so valid `m = 0.05 mm`
 *   watch gears PASS PDQ (`0` violations).
 * - However, downstream automotive/general STEP/IGES receivers enforcing default VDA 4955
 *   (`0.020 mm`) will flag or heal away watch-gear tip lands (`~0.0136 mm`) and micro fillets.
 * - `analyzeVda4955SubThresholdFeatures()` emits a deterministic non-blocking warning report
 *   listing exact counts and entity indices of edges `< thresholdMm` (`0.020 mm` default) and
 *   faces `< thresholdMm^2`, excluding parametric sphere/cone pole singularities (`<= 1e-12 mm`),
 *   with `0` handle leaks (`P-13 = 0`).
 */
export interface SubThresholdEdgeWarning {
  readonly edgeIndex: number;
  readonly curveKind: string;
  readonly lengthMm: number;
  readonly thresholdMm: number;
}

export interface SubThresholdFaceWarning {
  readonly faceIndex: number;
  readonly surfaceKind: string;
  readonly areaMm2: number;
  readonly thresholdMm2: number;
}

export interface SubThresholdExportWarningReport {
  readonly standard: 'VDA_4955';
  readonly thresholdMm: number; // default 0.020 mm
  readonly areaThresholdMm2: number; // default 4e-4 mm^2
  readonly hasWarnings: boolean;
  readonly subThresholdEdgeCount: number;
  readonly subThresholdFaceCount: number;
  readonly minEdgeLengthMm: number | null;
  readonly minFaceAreaMm2: number | null;
  readonly inspectedEdgeCount: number;
  readonly inspectedFaceCount: number;
  readonly edgeWarnings: readonly SubThresholdEdgeWarning[];
  readonly faceWarnings: readonly SubThresholdFaceWarning[];
  readonly advisoryMessage: string;
}
```

---

### 3.3 `M6.2` Architecture (Existing `iso-286.ts` & `tolerance-stack.ts` Audit + Jewels, Micro-Fasteners & `MG-2`/`HG-2`)

#### Line-by-Line Audit of Existing `M6.2` Modules (`packages/horology/src/`)
1. **`packages/horology/src/iso-286.ts` (`451` lines — `H-05` ALREADY PASSES!):**
   - Covers `(0, 500] mm` across all 13 ISO 286-1 steps, `IT5`–`IT18` (with recursive decade scaling), hole `H`, and shafts `f, g, h, js, k, m, n, p, s` (including exact sub-steps for `s` up to `500 mm`), plus `computeFrictionJewelPressFit()` (`OD - 0.01 mm` flagged `isDefaultRule: true`).
   - **Minimal Additive Extension (optional, backward-compatible):** Add hole letters `'F' | 'G' | 'JS' | 'K' | 'M' | 'N' | 'P'` (exact ISO 286-1 mirror rules with `Δ` shift for `K/M/N` `IT <= 8` where needed, or keep `H` as primary hole-basis and add `J7`/`K7`/`M7` bearing-housing fits for `MG-2` ISO 15 ball-bearing outer rings!). Keep all existing `H7/g6`, `H7/f7`, `H7/p6` tables 100% untouched.
2. **`packages/horology/src/tolerance-stack.ts` (`320` lines — `H-04` ALREADY PASSES!):**
   - Already implements exact Worst-Case, pure RSS, Modified RSS (`k = 1.5` Bender factor), `normal` & `uniform` distributions, custom `processSigma`, signed `direction` + `sensitivityMagnitude`, `varianceContributionsPct`, and `Cp`/`Cpu`/`Cpl`/`Cpk` against `LSL`/`USL` to `<= 1e-9`!
   - **Minimal Additive Extension:** Add `project3DToleranceContributors(contributors3D, gapUnitDirection): ToleranceContributor[]` projecting 3D vector sensitivities (`dG/dx_i = dot(axisVec_i, gapUnitDir)`) directly into existing `analyzeToleranceStack()` so 3D tolerance stacks require zero duplicated statistical math.

#### New `M6.2` Modules (`packages/horology/src/jewels/{jewel-bearings,micro-fasteners,horology-assembly-fits}.ts`)

```ts
// packages/horology/src/jewels/jewel-bearings.ts

export type HorologyReferenceTag = 'reference-default' | 'owner-verified-nihs';

/** Parametric synthetic-ruby friction-jewel bearing + mating pivot/plate stack specification (canonical mm). */
export interface JewelBearingSpec {
  readonly id: string;
  /** Nominal jewel outer diameter OD (e.g. 0.70 .. 2.20 mm, Seitz/NIHS 94-10 class). */
  readonly jewelOdMm: number;
  /** Jewel thickness along axis (e.g. 0.20 .. 0.45 mm). */
  readonly jewelThicknessMm: number;
  /** Jewel olive/straight bore diameter (pivot hole, e.g. 0.08 .. 0.30 mm). */
  readonly jewelHoleDiameterMm: number;
  /** Mating arbor pivot diameter (e.g. 0.07 .. 0.29 mm). */
  readonly pivotDiameterMm: number;
  /** Optional bilateral tolerances (mm); defaults to horology 1–2 µm shop class when omitted. */
  readonly jewelOdTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly reamedHoleTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly jewelHoleTolMm?: readonly [lower: number, upper: number] | undefined;
  readonly pivotDiaTolMm?: readonly [lower: number, upper: number] | undefined;
  /**
   * Press-fit nominal radial-diameter interference (default 0.010 mm per OWNER-INPUTS.md §3.6,
   * explicitly tagged `reference-default` until NIHS 04-04 / Seitz per-diameter spike closes).
   */
  readonly pressFitInterferenceMm?: number | undefined;
  /** Target radial sideshake (diametral clearance = jewelHole - pivotDia) bounds [min, max] mm (default [0.005, 0.015]). */
  readonly targetSideshakeMm?: readonly [min: number, max: number] | undefined;
  /** Target axial endshake bounds [min, max] mm (default [0.010, 0.030]). */
  readonly targetEndshakeMm?: readonly [min: number, max: number] | undefined;
  readonly hasOilSink?: boolean | undefined;
  readonly hasEndstone?: boolean | undefined;
}

export interface AxialEndshakeStackInput {
  readonly mainplateSeatZMm: number;
  readonly mainplateSeatTolMm: readonly [lower: number, upper: number];
  readonly bridgeStandHeightMm: number;
  readonly bridgeStandTolMm: readonly [lower: number, upper: number];
  readonly arborShoulderToShoulderMm: number;
  readonly arborShoulderTolMm: readonly [lower: number, upper: number];
  readonly lowerJewelProtrusionMm: number;
  readonly lowerJewelTolMm: readonly [lower: number, upper: number];
  readonly upperJewelProtrusionMm: number;
  readonly upperJewelTolMm: readonly [lower: number, upper: number];
  readonly targetEndshakeMm?: readonly [min: number, max: number] | undefined;
}

export interface JewelBearingFitReport {
  readonly specId: string;
  readonly sourceTag: HorologyReferenceTag;
  readonly citationNote: string;
  readonly pressFit: FrictionJewelPressFitResult;
  /** Press-fit interference tolerance stack (jewelOd - reamedHole), must stay > 0 in worst-case/RSS. */
  readonly pressFitStack: ToleranceStackAnalysis;
  /** Radial sideshake diametral clearance stack (jewelHole - pivotDia). */
  readonly sideshakeStack: ToleranceStackAnalysis;
  /** Optional axial endshake stack when plate/bridge/arbor heights are supplied. */
  readonly endshakeStack?: ToleranceStackAnalysis | undefined;
  readonly allWithinSpecRss: boolean;
  readonly allWithinSpecWorstCase: boolean;
  readonly warnings: readonly string[];
}
```

```ts
// packages/horology/src/jewels/micro-fasteners.ts

/** Nominal-envelope watchmaking miniature screws (S 0.3 .. S 2.0, tagged reference-default pending NIHS 06-10). */
export type WatchScrewDesignation =
  | 'S0.3' | 'S0.4' | 'S0.5' | 'S0.6' | 'S0.7' | 'S0.8' | 'S0.9'
  | 'S1.0' | 'S1.2' | 'S1.4' | 'S1.6' | 'S1.8' | 'S2.0';

export interface WatchScrewEnvelope {
  readonly designation: WatchScrewDesignation;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly headDiameterMm: number;
  readonly headHeightMm: number;
  readonly slotWidthMm: number;
  readonly slotDepthMm: number;
  readonly tapDrillMm: number;
  readonly clearanceHoleMm: number;
  readonly counterboreDiameterMm: number;
  readonly sourceTag: 'reference-default';
  readonly citationNote: string; // 'Nominal watch-screw envelope pending owner NIHS 06-10 purchase (OWNER-INPUTS.md §4)'
}

export interface SteadyPinPatternSpec {
  readonly pins: readonly {
    readonly id: string;
    readonly centerXY: readonly [number, number];
    readonly diameterMm: number; // typical 0.40 .. 1.00 mm
    readonly lengthMm: number;
    readonly fitDesignation?: string | undefined; // e.g. 'H7/m6' or 'H7/p6'
  }[];
  /** Minimum spacing validation (non-symmetric anti-reversal check for watch bridges). */
  readonly enforceAsymmetricFoolproof?: boolean | undefined;
}
```

```ts
// packages/horology/src/jewels/horology-assembly-fits.ts

/**
 * MG-2 Golden Project Closer (`OWNER-INPUTS.md` §5.2):
 * Two-stage industrial spur gear reducer connecting:
 * - `@sjcad/horology`: ISO 53 3D involute gears (Stage 1: m=1.5, Z=18->42; Stage 2: m=1.5, Z=20->48)
 *   + ISO 286 `H7/g6` shaft-in-bore clearance & `H7/p6` gear-hub press-fit verification (`H-05`)
 *   + axial shaft endplay tolerance stack (`H-04`)
 * - `@sjcad/kernel`: ISO 15 deep-groove ball bearings (`608`) & ISO 4762 fasteners (`M5`)
 * - `@sjcad/assembly`: `AssemblyDocument` DAG, `solveAssemblyMatesV2()` (`concentric`, `coincident`,
 *   `revolute`, `gear_ratio`), `checkAssemblyInterference()` (`A-05`, `0` clashes), `extractAssemblyBom()` (`A-07`),
 *   and `computeAssemblyMassProperties()` (`A-06`)
 * - `@sjcad/interchange`: AP242 XCAF STEP export + companion setup sheet.
 */

/**
 * HG-2 Golden Project Closer (`OWNER-INPUTS.md` §5.3):
 * Single horological wheel-and-pinion pair (`m = 0.05–0.15 mm`, e.g., `m = 0.05 mm`, `Z_w = 60`, `Z_p = 10`)
 * with stepped arbors, mainplate + bridge blanks, friction-jewel bearings & seats:
 * - Valid 3D B-Rep solids (`isValidShape === true`, `maxTol <= 1e-4 mm`)
 * - Press-fit (`0.01 mm` `reference-default`), radial sideshake, and axial endshake tolerance stacks (`H-04`)
 * - 12-step rotational mesh-cycle verification via `measureOverlapVolume` (`0` interference across full pitch; `H-03`)
 * - `H-06` VDA 4955 `< 0.020 mm` export warning report (`exact count > 0` on `m = 0.05 mm` wheel)
 * - Tier-1 STEP AP242 round-trip (`vol delta <= 1e-5 mm^3`) + companion horology setup sheet (`H-07` turning handoff).
 */
```

---

### 3.4 `W6-UI` Architecture (`packages/app/**`, 100% Zero Cross-Track Coupling to W6 Tracks A/B)

`W6-UI` consumes **EXCLUSIVELY already-merged `main` APIs** from Wave 5 (`@sjcad/assembly` `solveAssemblyMatesV2`, `checkAssemblyInterference`, `applySolvedPosesToAssembly`; `@sjcad/kernel` `buildSheetMetalPart`, `SHEET_METAL_MATERIAL_PRESETS`; `@sjcad/interchange` `generateMultiViewHlrDrawing`, `sheetMetalFlatPatternToExport2D`, plus lean worker setup-package composition from already-imported `exportStepWithCaxIf` + `createManufacturingSetupSheet` + `renderSetupSheetMarkdown` — avoiding extra `setup-package.ts` wrapper pull-in per Hamilton `A2` `P-18` budget!) inside **`packages/app/src/worker/cad.worker.ts`** (keeping `packages/app/src/**` main-thread 100% free of `@sjcad/kernel` root-barrel and domain runtime imports!).

#### Additive Worker Protocol RPCs (`packages/app/src/worker/protocol.ts`)

```ts
// Requests (additive to WorkerRequest union):
| {
    readonly id: number;
    readonly type: 'SOLVE_ASSEMBLY_MATES';
    /** Optional preset mate set or user-edited mate list; solves active assembly via solveAssemblyMatesV2(). */
    readonly mates?: readonly AssemblyMateSummaryInput[] | undefined;
    readonly applySolvedPoses?: boolean | undefined;
  }
| {
    readonly id: number;
    readonly type: 'RUN_ASSEMBLY_INTERFERENCE';
    readonly clearanceLimitMm?: number | undefined;
    readonly includeClearPairs?: boolean | undefined;
    /** Optional deterministic demo clash offset toggle for interactive clash inspection & Layer 2 verification. */
    readonly seedDemoClash?: boolean | undefined;
  }
| {
    readonly id: number;
    readonly type: 'BUILD_SHEET_METAL_PREVIEW';
    readonly params: SheetMetalPreviewRequestParams; // preset: 'l-bracket' | 'u-channel' | 'mg1-hopper', materialPresetId, thicknessMm, insideBendRadiusMm, bendAngleDeg, flangeLengthMm, kFactorOverride?
  }
| {
    readonly id: number;
    readonly type: 'EXPORT_SHEET_METAL_FLAT';
    readonly format: 'svg' | 'dxf';
    readonly includeBendTangents?: boolean | undefined;
    readonly includeBendCallouts?: boolean | undefined;
  }
| {
    readonly id: number;
    readonly type: 'GENERATE_HLR_PREVIEW';
    readonly params: HlrPreviewRequestParams; // source: 'active-document' | 'active-sheet-metal', convention: 'third-angle' | 'first-angle', views: StandardViewName[], includeHiddenLines: boolean
  }
| {
    readonly id: number;
    readonly type: 'EXPORT_HLR_OR_SETUP_PACKAGE';
    readonly format: 'hlr-svg' | 'hlr-dxf' | 'machining-setup-package';
    readonly params: HlrPreviewRequestParams;
  }

// Responses (additive to WorkerSuccessResponse union):
| { readonly id: number; readonly ok: true; readonly type: 'ASSEMBLY_MATES_SOLVED'; readonly result: AssemblyMateSolvePayload; readonly scene: AssemblyScenePayload | null; }
| { readonly id: number; readonly ok: true; readonly type: 'ASSEMBLY_INTERFERENCE_RESULT'; readonly result: AssemblyInterferencePayload; }
| { readonly id: number; readonly ok: true; readonly type: 'SHEET_METAL_PREVIEW_BUILT'; readonly result: SheetMetalPreviewPayload; } // 3D Transferable mesh + flatPatternSvg + bendTable + dfmWarnings + flatLengthMm + areaMm2
| { readonly id: number; readonly ok: true; readonly type: 'SHEET_METAL_FLAT_EXPORTED'; readonly result: { readonly filename: string; readonly mimeType: string; readonly payloadText: string; readonly bytes: number }; }
| { readonly id: number; readonly ok: true; readonly type: 'HLR_PREVIEW_GENERATED'; readonly result: HlrPreviewPayload; } // 1:1 inline SVG + per-view visible/hidden/dedup counts + bounds2D
| { readonly id: number; readonly ok: true; readonly type: 'HLR_PACKAGE_EXPORTED'; readonly result: { readonly filename: string; readonly mimeType: string; readonly payloadText: string; readonly bytes: number; readonly summary: string }; }
```

#### Locked Option A UI Surface (Strict `0.0000%` Idle & Active Golden Identity on `01`–`09`, incl. `09-01.png`)
- **Keep `packages/app/src/ui/assembly-panel.ts` 100% Untouched:** Zero edits to `AssemblyWorkbenchPanel` guarantee `0.0000%` pixel/scrollbar identity on `09-01.png` and reclaim `P-18` JS budget.
- **Single New Hidden-by-Default `MachineryPanel` (`packages/app/src/ui/machinery-panel.ts`):**
  - Opened via a compact button inside a distinct `INSPECT` overflow class **`.ribbon-group-machinery-overflow { position: absolute; left: 1500px; top: 4px; bottom: 4px; }`** (strictly past `assemblyGroup` at `left: 1320px` and past `09-01`'s scrolled right edge — guarantees `0.0000%` drift on all `01`–`09` goldens!).
  - Houses **3 tabs** inside the hidden-by-default drawer:
    1. **`Mates & Clash (M5.2)`:** Works against the active assembly session (or 1-click loads `gearbox-subassembly` with pre-populated `concentric` + `coincident` + `revolute` + `gear_ratio` mates); supports toggling mate suppression, adding a quick mate (`coincident`/`concentric`/`distance`/`revolute`/`gear_ratio`/`limits`), running `Solve Mates (SE3)` (displaying `status`, `maxLinearResidualMm`, `maxAngularResidualRad`, `remainingDof`, `redundantMateIds`, `minimalConflictingMateIds`), AND running `Exact B-Rep Clash Check` (with `clearanceLimitMm` input and `seedDemoClash` toggle, displaying `checkedPairs / culledPairs`, `interferenceCount`, `tangentContactCount`, `clearanceViolationCount`, `minClearanceMm`, and per-pair overlap volume `mm³` + centroid with click-to-highlight colliding instances in `CadViewport`).
    2. **`Sheet Metal (M5.3)`:** Preset selector (`L-Bracket 90°`, `U-Channel`, `MG-1 4-Wall Hopper`), alloy preset (`Mild Steel`, `304 SS`, `5052-H32`, `6061-T6`, displaying `Uncalibrated Reference Default — run MEASUREMENT-KIT Test 5` badge!), thickness, inside radius, bend angle, flange length, live 3D bent solid preview in `CadViewport`, live 1:1 flat-pattern SVG preview (`cut` + `crease` + `construction` layers), bend-allowance/deduction table (`BA`, `OSSB`, `BD`, `L_flat`), DFM warnings, and 1-click Flat Pattern `DXF` / `SVG` download.
    3. **`HLR 2D Drawing (M5.3)`:** Source toggle (`Active Document Solid` / `Active Sheet Metal Part`), projection convention (`Third-Angle ASME Y14.5` / `First-Angle ISO 128-30`), view checkboxes (`Front`, `Top`, `Right`, `Iso`), hidden-line toggle, `Generate Orthographic HLR` button, inline 1:1 SVG drawing preview with per-view edge counts (`visible`, `hidden`, `dedup`), and 1-click `HLR DXF`, `HLR SVG`, or lean worker-composed `Bridgeport DRO Setup Package (JSON/MD + AP242 + HLR)` export!
  - **Mandatory ADR `013` Layer 2 Hands-On Script:** `packages/app/handson/scripts/10-w6-mates-sheet-metal-hlr.handson.ts` (`4`–`5` real pointer/keyboard steps covering M5.2 Mate solve, M5.2 Interference detection with `seedDemoClash`, M5.3 Sheet-Metal MG-1 Hopper 3D+Flat Pattern, and M5.3 Orthographic HLR 2D SVG preview; `0` `window.__*` hooks; `01`–`09` goldens byte-identical).

---

## 4. Standards, Algorithms & Empirical Probe Evidence

### 4.1 Measured `occt-wasm@5.18.6-sjcad.1` Empirical Probe Outputs (2026-11-27, Node `v26.13.1`, Desktop)

All four probes were executed directly against workspace `node_modules/occt-wasm` (`5.18.6-sjcad.1`). Every run exited with **`occt.shapeCount === 0` (`P-13 = 0`)**.

#### Probe 1 & Probe 4 — `m = 0.05 mm` Watch Wheel (`Z = 60`, 5 Spokes, Bore `0.50 mm`, `t = 0.20 mm`) + Pinion (`Z = 10`, Bore `0.14 mm`)

| Mode | Part | `isValid` | `maxTolMm` | Volume (`mm³`) | Faces / Edges | Tip Width (`mm`) | STEP AP242 Round-Trip Vol Δ (`mm³`) | Min Edge (`mm`) | Edges `< 0.020 mm` (`H-06`) | Edges `< 0.001 mm` (`X-13` Horology) | Build (`ms`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`epicycloid` (BSpline)** | Wheel (`60T`, 5 spokes) | **`true`** | `1.00e-7` | `0.632372` | `382 / 1143` | `0.013649` | **`1.978e-12`** (`<= 1e-5`) | `0.013649` | **`120`** (60×2 tip arcs) | **`0`** | `237.0` |
| **`epicycloid` (BSpline)** | Pinion (`10T`) | **`true`** | `1.00e-7` | `0.024958` | `62 / 183` | `0.036879` | **`8.152e-14`** (`<= 1e-5`) | `0.034096` | **`0`** | **`0`** | `25.4` |
| **`ogive` (Circular Arc)** | Wheel (`60T`, 5 spokes) | **`true`** | `1.00e-7` | `0.632999` | `382 / 1143` | `0.013649` | **`1.684e-12`** (`<= 1e-5`) | `0.013649` | **`120`** (60×2 tip arcs) | **`0`** | `100.1` |
| **`ogive` (Circular Arc)** | Pinion (`10T`) | **`true`** | `1.00e-7` | `0.024976` | `62 / 183` | `0.036879` | **`1.553e-14`** (`<= 1e-5`) | `0.034146` | **`0`** | **`0`** | `13.3` |

- **12-Step Mesh Cycle (`a = 1.75 mm`, `θ_p = π/10 - 6·θ_w`, `0` overlap across full tooth pitch):**
  - With `distanceBetween` + `Common(fuzzy=0)`: `minDist = 0.0125 mm`, `maxOverlap = 0 mm³`, seeded clash (`a - 0.05 mm`) `= 3.5935e-4 mm³` (epicycloid) / `3.7624e-4 mm³` (ogive); elapsed **`35,825 ms` (epicycloid) / `20,632 ms` (ogive)**.
  - With direct **`Common(fuzzy=0)`** (Follow-up 2): `maxOverlap = 0 mm³`, elapsed **`969.1 ms` (`80.8 ms/step`, `37×` faster!)**, `leakedWasmHandles = 0`.
  - STEP AP242 export+reimport (both parts): `850 ms` (epicycloid) / `547.8 ms` (ogive).

#### Probe 2 — `K-07` Mixed-Scale Document (`m = 0.05 mm` Watch Wheel + `2,000 × 1,000 × 2 mm` Panel in One Kernel Session)

| Check | Expected | Measured | Error | Gate Status |
| :--- | :--- | :--- | :--- | :---: |
| Gear & Panel `isValidShape` | `true` / `true` | `true` / `true` | — | **PASS** |
| Max B-Rep Tolerance (Gear / Panel) | `<= 1e-4 mm` | `1.00e-7 mm` / `1.00e-7 mm` | — | **PASS** |
| Panel Dimensions (`2000 × 1000 × 2 mm`) | `<= 1e-5 mm` | Exact | `0 mm` | **PASS** |
| Panel Volume Relative Error | `<= 1e-7` | Exact | `1.16e-16` | **PASS** |
| Separated Distance (`+0.010 mm` above panel) | `0.010 mm`, `0` overlap | `0.009999999999999787 mm`, `0` overlap | **`2.13e-16 mm`** | **PASS** |
| Colliding Penetration (`0.050 mm` into panel) | `0.33309146 mm³` | `0.33309146 mm³` (`dist = 0`) | **`1.85e-11 mm³`** | **PASS** |
| Leaked WASM Handles (`P-13`) | `0` | `0` | — | **PASS** |

#### Probe 3A — `H-01` 3D B-Rep Extruded Involute Flank Deviation at 50 Radii (`z = 24, α = 20°, x = 0.15`) + Internal Ring

| Module `m` (`mm`) | `interpolatePointsWithTangents` (`N = 9` — REJECTED) | `interpolatePoints(pts, false)` (`N = 15`, Cheb) | `interpolatePoints(pts, false)` (`N = 21`, Cheb) | **`interpolatePoints(pts, false)` (`N = 25`, Cheb — LOCKED)** | `H-01 <= 1e-5 mm` |
| :---: | :---: | :---: | :---: | :---: | :---: |
| `0.05` | `2.042e-4 mm` (FAIL) | `3.504e-7 mm` | `7.687e-8 mm` | **`3.938e-8 mm`** | **PASS** |
| `0.10` | `4.084e-4 mm` (FAIL) | `7.007e-7 mm` | `1.537e-7 mm` | **`7.875e-8 mm`** | **PASS** |
| `0.25` | `1.021e-3 mm` (FAIL) | `1.752e-6 mm` | `3.844e-7 mm` | **`1.969e-7 mm`** | **PASS** |
| `1.00` | `4.084e-3 mm` (FAIL) | `7.007e-6 mm` | `1.537e-6 mm` | **`7.875e-7 mm`** | **PASS** |
| `5.00` | `2.042e-2 mm` (FAIL) | `3.504e-5 mm` (FAIL) | `7.687e-6 mm` | **`3.938e-6 mm`** | **PASS** |
| `10.00` | `4.084e-2 mm` (FAIL) | `7.007e-5 mm` (FAIL) | `1.537e-5 mm` (FAIL) | **`7.875e-6 mm`** | **PASS** |

- **Internal Ring Gear Probe (`m = 0.5 mm, z = 48, R_outer = 16.0 mm, t = 2.0 mm`):** `isValid = true`, `vol = 709.8397 mm³`, `leakedWasmHandles = 0`. *(Note: outer circle wire CCW `+Z`, inner tooth contour CW `-Z` or auto-oriented by `addHolesInFace`.)*

#### Probe 3B — ADR 007 Spike #3 Helical Gear `loft` vs `sweepFull` (`z = 20, β = 15°, twist = 7.41°`)

| Case (`m`, `faceWidth`) | Method | `isValid` | `maxTolMm` | Cavalieri Vol Rel Error | Mid-Plane Flank Dev (`m = 0.5`) | Latency (`ms`) |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `m = 0.05, b = 0.25` | **`loft K=5`** | `true` | **`1.00e-7`** | **`1.309e-7`** | — | `146.2` |
| `m = 0.05, b = 0.25` | `sweepFull` | `true` | `5.23e-7` | `7.787e-7` | — | `100.8` |
| `m = 0.15, b = 0.75` | **`loft K=5`** | `true` | **`1.00e-7`** | **`1.309e-7`** | — | `134.4` |
| `m = 0.15, b = 0.75` | `sweepFull` | `true` | `1.35e-6` | `7.787e-7` | — | `81.9` |
| `m = 0.50, b = 2.50` | **`loft K=5`** | `true` | **`1.00e-7`** | **`1.183e-7`** | **`6.660e-7 mm`** | `130.1` |
| `m = 0.50, b = 2.50` | `loft K=7` | `true` | `1.00e-7` | `1.209e-7` | `6.852e-7 mm` | `168.6` |
| `m = 0.50, b = 2.50` | `sweepFull` | `true` | `4.26e-6` | `7.787e-7` | `2.657e-6 mm` | `79.7` |

### 4.2 Standards & License Hygiene Matrix (`OWNER-INPUTS.md` §4)

| Standard | Scope in Wave 6 | License / Ownership Status | SJ Cad Engineering Rule |
| :--- | :--- | :--- | :--- |
| **`NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`)** | Watch wheel & pinion ogival/epicycloidal tooth factors (`M6.1`, `H-02`) | `Unverified — needs spike` (pending owner FH reply; `0` standards purchased) | Ship pluggable `WatchGearProfileTable` + `NIHS_20_02_CLASSICAL_REFERENCE` (`normativelyVerified: false`). Never commit licensed standard tables. Never edit `NORTH-STAR.md` §1 without owner ADR amendment. |
| **`AFNOR NF S80-525 / S80-526`** | Alternate current corrected cycloidal watch toothing | Listed current by AFNOR (`0` purchased) | Supported as drop-in `WatchGearProfileTable` (`id: 'AFNOR_NF_S80_525'`). |
| **`ISO 53 / DIN 867`** | Industrial & horological involute gears (`M6.1`, `H-01`) | Public mathematical definitions (`α = 20°`, `h_a* = 1.0`, `c* = 0.25`) | Implemented & verified `<= 7.88e-6 mm` on 3D OCCT solids across `m = 0.05–10 mm`. |
| **`ISO 286-1 / -2`** | Limits & fits `H7/g6`, `H7/f7`, `H7/p6` (`M6.2`, `H-05`) | Already implemented & `H-05` PASS (`packages/horology/src/iso-286.ts`) | Reuse 100%; extend optionally for bearing-housing hole zones (`JS7`, `K7`, `M7`). |
| **`NIHS 04-04` / Seitz Press-Fit** | Friction-jewel press-fit (`0.01 mm` default), sideshake, endshake (`M6.2`) | `0` purchased (`OWNER-INPUTS.md` §3.6 gives `0.01 mm` default) | Explicitly tag `sourceTag: 'reference-default'` with owner override hook until `NIHS 04-04` purchased. |
| **`NIHS 06-10`** | Miniature watch screws `S 0.3`–`S 2.0` (`M6.2`) | `0` purchased (`OWNER-INPUTS.md` §4) | Nominal geometry envelopes only, explicitly tagged `sourceTag: 'reference-default'`; zero licensed thread tolerances committed. |
| **`VDA 4955 / ISO 10303-59`** | `0.020 mm` sub-threshold feature export warning (`M6.1`, `H-06`) | Public threshold (`0.020 mm` already in `pdq-checker.ts`) | Dedicated `analyzeVda4955SubThresholdFeatures()` separate from `X-13` `horology` PDQ (`0.001 mm`). |

### 4.3 Algorithm Notes for Builders
- **Exact Shared-Vertex Closed Gear Wire:** Precompute tooth-0 canonical vertices in IEEE-754 double precision and generate tooth `k`'s closing root-arc end vertex from the **exact same expression** as tooth `(k + 1) % z`'s start vertex so adjacent edges share bit-identical coordinates (`maxTol = 1.00e-7 mm`).
- **Pointed Ogive Guard (`m = 0.05 mm`):** If tip chord `< 1e-3 mm` (`PRECISION_PROFILES.horology.minFeatureSizeMm`), omit the tip-land arc and meet the lower and upper addendum curves at a single shared apex `[r_tip, 0]` to prevent `X-13` `TINY_EDGE` failures.
- **Internal Ring Gear Wire Orientation:** Build the outer circular boundary with `ccw: true` (`+Z` normal) and reverse the internal tooth loop to strictly **CW** order (`holeLoops = [internalToothLoopCW]`), swapping addendum/dedendum clearances (`r_tip_internal = r_p - m*(h_a* - x)`, `r_root_internal = r_p + m*(h_a* + c* + x)`) so `addHolesInFace` produces a valid outward-oriented solid ring.
- **Watch Gear Meshing Phase (`HG-2`):** When wheel tooth 0 is centered on `+X` and pinion sits at `(+a_w, 0)` (facing `-X`), a pinion tooth space must point along `-X`:
  - If `Z_p` is **even**, `angle = π` lands on tooth `Z_p / 2`, so initial pinion phase is **`θ_p0 = π / Z_p`**.
  - If `Z_p` is **odd**, `angle = π` already lands on a tooth space, so **`θ_p0 = 0`**.
  - General exact formula: **`meshingPinionPhaseRad = (Z_p % 2 === 0) ? Math.PI / Z_p : 0`**, and at wheel angle `θ_w`, pinion angle is **`θ_p(θ_w) = meshingPinionPhaseRad - (Z_w / Z_p) * θ_w`**.

---

## 5. Golden Verification Strategy

| Metric / Project | Tier / Gate | Verification Method & Exact Oracle | Hard Pass Threshold |
| :--- | :---: | :--- | :--- |
| **`K-07`** | `MUST-MATCH` (`verify`) | Single `horology` kernel session containing `m = 0.05 mm` 60T watch gear + `2,000 × 1,000 × 2 mm` panel: both `isValidShape`, panel dim error vs `2000/1000/2`, exact `0.010 mm` separation via `getMinimumDistance`, exact `0.050 mm` penetration via `measureOverlapVolume` vs `vol_gear * (0.05 / 0.20)`. | Both valid; dim/dist err `<= 1e-5 mm`; overlap err `<= 1e-5 mm³`; `P-13 = 0` |
| **`H-01`** | `BEAT` (`verify`) | **Upgraded to real 3D B-Rep OCCT verification:** Build extruded involute solids (`z = 24, α = 20°, x = 0.15`) at `m = 0.05, 0.1, 0.25, 1.0, 5.0, 10.0 mm`, extract actual OCCT B-Rep `bspline` flank edges, evaluate 50 points vs closed-form involute curve, PLUS helical `loft` (`m = 0.05–0.50 mm`) volume vs Cavalieri & mid-plane flank deviation. | Max 3D flank deviation **`<= 1e-5 mm`** across all 6 modules (`<= 7.88e-6 mm` measured); `P-13 = 0` |
| **`H-02`** | `BEAT` (`verify`) | Verify pluggable `WatchGearProfileTable` registry (`NIHS_20_02_CLASSICAL_REFERENCE` + injected mock `NIHSG_20_30` & `AFNOR_NF_S80_525` tables), both `epicycloid` and `ogival` modes across `Z_p ∈ {6, 7, 8, 10, 12, 14, 16}` & `Z_w ∈ {30, 48, 60, 75, 80}`, valid 3D solids, exact depthing. *(Normative FH table sign-off tracked honestly as Pre-`M6.1` Owner Gate; never fake licensed table verification!)* | `100%` valid solids & table dispatch; explicit `provenance` / `normativelyVerified` tags verified; `P-13 = 0` |
| **`H-03`** | `BEAT` (`verify`) | Build `m = 0.05 mm` watch wheel (`Z = 60`, 5 spokes) + pinion (`Z = 10`) pair, assert `isValidShape`, `maxTol <= 1e-4 mm`, 12-step rotational mesh cycle via `measureOverlapVolume` (`0` overlap across all 12 steps + seeded `0.05 mm` clash detection `> 1e-4 mm³`), and STEP AP242 export -> `importStep` round-trip volume delta & `K-08` byte determinism. | Valid solids; `0` clean overlap; STEP vol delta **`<= 1e-5 mm³`**; `P-13 = 0` |
| **`H-04`** | `BEAT` (`verify`) | Existing `tolerance-stack.test.ts` (`<= 1e-9`) PLUS new 3D vector-projected sensitivity stack and jewel press-fit / sideshake / endshake stacks. | Error `<= 1e-9` vs closed form |
| **`H-05`** | `MUST-MATCH` (`verify`) | Existing `iso-286.test.ts` (`100%` exact table match across `1–500 mm`) PLUS `MG-2` `H7/g6` shaft/bore & `H7/p6` hub-fit integration assertions. | `100%` exact ISO 286 table match |
| **`H-06`** | `BEAT` (`verify`) | Run `analyzeVda4955SubThresholdFeatures()` on `m = 0.05 mm` 60T watch wheel (exact `120` sub-`0.020 mm` tip edges), `m = 0.05 mm` 10T pinion (`0` sub-`0.020 mm` edges), and analytical sphere/cone control (`0` false positives on degenerate UV pole edges!). Simultaneously verify `checkShapePdq(..., 'horology').ok === true`. | `100%` exact warning counts; `0` false positives; `P-13 = 0` |
| **`MG-2`** | Golden Project | End-to-end two-stage spur gear reducer (`@sjcad/horology` gears + `H7/g6` & `H7/p6` fits + `@sjcad/kernel` `608` bearings & `M5` screws + `@sjcad/assembly` `solveAssemblyMatesV2` + `checkAssemblyInterference` + BOM + mass + `@sjcad/interchange` AP242 XCAF STEP). | `A-02 <= 1e-6`, `0` clashes, exact BOM, valid AP242 STEP, `P-13 = 0` |
| **`HG-2`** | Golden Project | End-to-end `m = 0.05 mm` wheel (`60T`) & pinion (`10T`) with stepped arbors, mainplate/bridge blanks, jewel bearings & seats, press-fit/sideshake/endshake stacks, 12-step zero-interference cycle, `H-06` warning report, and AP242 STEP + horology setup sheet. | `0` mesh clashes, valid STEP round-trip `<= 1e-5 mm³`, `H-06` report emitted, `P-13 = 0` |
| **`W6-UI`** | `E-05`, `P-17`, `P-18`, `Q-05` | Vitest `w6-ui.test.ts`, Playwright `w6-ui.spec.ts`, Layer 2 hands-on **`10-w6-mates-sheet-metal-hlr.handson.ts`** (`PROVED_FAIL` blank-draw negative control + full `01`–`10` PASS with `01`–`09` byte-identical, `0` console/page/WebGL errors, `0` `window.__*` hooks, `P-18` within `@hamilton`'s `A2` JS budget!). | All 3 QA layers PASS |

---

## 6. Risks, Unknowns & Proposed ADR `016` Outline for `@adams`

### 6.1 Explicit Unknowns & `Unverified — needs spike` / `TODO-OWNER` Ledger
1. **`NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) Normative Table Status (`OWNER-INPUTS.md` §4 & §8 #1):** Still `Unverified — needs spike` pending owner FH reply & standards purchase. **Mitigation:** Pluggable `WatchGearProfileTable` + `NIHS_20_02_CLASSICAL_REFERENCE` (`normativelyVerified: false`) unblocks all `M6.1` geometry/kinematics without committing licensed text or editing `NORTH-STAR.md` §1; `H-02` scorecard notes explicitly distinguish classical-reference verification from licensed FH table sign-off.
2. **Per-Diameter Friction-Jewel Press-Fit & `NIHS 04-04` Endshake/Sideshake Tables (`OWNER-INPUTS.md` §3.6 & §4):** `Unverified — needs spike` until `NIHS 04-04` / Seitz chart acquired. **Mitigation:** `0.010 mm` default press-fit and `[0.005, 0.015] mm` sideshake / `[0.010, 0.030] mm` endshake defaults explicitly tagged `sourceTag: 'reference-default'` with caller overrides.
3. **`NIHS 06-10` Miniature Screw Thread Tolerances (`OWNER-INPUTS.md` §4):** `Unverified — needs spike` until `NIHS 06-10` purchased. **Mitigation:** Nominal geometry envelopes (`S 0.3`–`S 2.0`) explicitly tagged `sourceTag: 'reference-default'`.
4. **`P-18` App JS Brotli `q=11` Headroom (`448,792 B / 500,000 B` = `51.2 KB` remaining entering Wave 6):** Exact `W6-UI` JS budget and structural bundle reclamation levers are owned by **Alexander Hamilton (`@hamilton-analyst`, `A2`)** — Adams should lock Hamilton's exact `P-18` ceiling into ADR `016` and Pre-Wave 6 Seam Prep (if structural JS refactoring is needed alongside the 2 `BRepKernel` curve-loop methods).

### 6.2 Proposed ADR `016` Outline & Pairwise-Disjoint Wave 6 Track Split (for `@adams`)
1. **Decision 1 — Pre-Wave 6 Seam Prep PR (`chore/wave-6-seam-prep`):**
   - Add `PlanarCurve2DSegment`, `createClosedWireFromCurves2D()`, and `createPlanarFaceFromCurveLoops()` to `packages/kernel/src/{port/brep-kernel.ts,adapter/occt-wasm-kernel.ts,index.ts}` + unit tests (`packages/kernel/tests/wave-6-seam-prep.test.ts`).
   - Apply any `P-18` structural JS bundle reclamation recommended by Hamilton (`A2`) before Wave 6 branches.
   - Zero WASM rebuild required (`occt-wasm@5.18.6-sjcad.1` already empirically passes Probes 1–4 at `4.620 MB <= 5.0 MB`).
2. **Decision 2 — Wave 6 Parallel 3-Track Disjoint Execution (`∩ = ∅`, Zero Cross-Track Coupling):**
   - **Track A (`M6.1-GEARS`):** Owns `packages/horology/src/gears/**`, `packages/horology/src/horology-parts/**`, `packages/horology/src/quality/**`, `packages/horology/tests/m6-1-*.test.ts` (never edits `packages/horology/src/index.ts` or existing `involute-gear.ts` / `iso-286.ts` / `tolerance-stack.ts`!). Delivers `K-07`, 3D B-Rep `H-01`, pluggable `H-02`, `H-03` (`m = 0.05 mm` pair + 12-step `Common(fuzzy=0)` + STEP round-trip), helical `loft`, internal rings, barrel/arbor/plate-bridge, and `H-06` VDA 4955 report.
   - **Track B (`M6.2-JEWELS-FITS`):** Owns `packages/horology/src/jewels/{jewel-bearings,micro-fasteners,horology-assembly-fits}.ts` and `packages/horology/tests/m6-2-*.test.ts` (consumes existing `iso-286.ts`, `tolerance-stack.ts`, `involute-gear.ts`, Seam Prep's `createPlanarFaceFromCurveLoops`, `@sjcad/assembly`, and `@sjcad/interchange`; never touches Track A's `gears/**`, `horology-parts/**`, `quality/**`, or `packages/horology/src/index.ts`). Delivers friction-jewel bearings + radial `sideshake` / axial `endshake` stacks, 3D tolerance projection, nominal-envelope micro-fasteners (`S 0.3`–`S 2.0`), steady-pin patterns, end-to-end **`MG-2`** two-stage gear reducer, and `HG-2` jewel/arbor/plate tolerance subassembly (unified with Track A's watch gear builder in Wave 6 Close).
   - **Track C (`W6-UI`):** Owns `packages/app/**` (excluding `assembly-panel.ts` and `tsconfig*.json`) & `packages/app/handson/scripts/10-w6-mates-sheet-metal-hlr.handson.ts` (100% disjoint from Tracks A & B; zero imports from `@sjcad/horology`; consumes ONLY merged `main` `M5.2` + `M5.3` APIs off-thread in `cad.worker.ts` inside the 3-tab hidden-by-default `MachineryPanel`).
3. **Decision 3 — Wave 6 Close (`chore/wave-6-close`):**
   - Coordinator updates `packages/horology/src/index.ts`, wires `K-07`/`H-01` (3D B-Rep)/`H-02`/`H-03`/`H-06` into `packages/kernel/scripts/run-benchmarks.mjs`, verifies unified `HG-2` + `MG-2`, regenerates `SCORECARD.md` (`83 -> 87/112` measured!), and advances `NEXT-CHAT.md` to `M6.3` Movement Kinematics (`A-08`, `HG-3`) & Horology Workbench UI!
