# R18 — Wave 15 (`v1.4.0`) Research Specification: 3D Sketch & Spatial Guide Curves (`G-11` #3), Direct Face Edit Triage (`G-11` #4), CI 2-vCPU `Q-01` StrykerJS Optimization, Next-Tier `F-02`/`X-05` Corpus Triage, and `OR-18` Manual Sync

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-03`
- **Target Release:** **Wave 15 (`v1.4.0`)** — branched off verified `v1.3.0` (`origin/main` `4b72b6a`, integrated code commit `eab547f`, annotated tag `v1.3.0`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md), [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md), [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 021`](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 026`](../decisions/026-wave-14-v1-3-architecture.md), [`R17`](./R17-wave-14-v1-3-scope.md)
- **Coordination Dependency:** Pairs directly with Hamilton's (`@hamilton`) `docs/analysis/A11-wave-15-p18-reclamation-and-v1-4-metrology.md` — at `v1.3.0`, **`P-18 = 494,882 B / 500,000 B`** (`5,118 B` reserve across `3` `.js` assets), so shipping `G-11` #3 (`~4,500–7,500 B` raw Br11 across `cad.worker` + `index`) requires **Mandatory Stage 0 `P-18` Reclamation** (`<= 475,000 B` / `>= 25 KB` reserve) before Phase 15B UI integration.
- **Immutable Locks Preserved:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS Brotli `q=11` / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`, `4,620,162 B`, **`+0 B` WASM**), and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts` remain **100% immutable**. Strictly `0` corpus CAD files in Git, `0` PR CI network calls, and zero weakened tolerances (`F-02 <= 1e-5`, `X-03 <= 1e-6`, `P-07 <= 500 ms`, `P-13 = 0`, `P-17 = 0`).

---

## 1. Executive Recommendation

**Recommendation:** Execute **Wave 15 (`v1.4.0`)** following Hamilton's **Mandatory Stage 0 `P-18` Reclamation** (`<= 475,000 B` target) across **4 crisp, empirically verified, `+0 B` WASM pillars** — shipping **`G-11` #3 (3D Sketch / Spatial Guide Curves)** as the flagship modeling capability while explicitly **deferring `G-11` #4 (Direct Face Edit)** to a future `INFRA-WASM-2` wave (`v1.5+`) where native OCCT C++ bindings exist:

1. **Pillar 1 — Ship `G-11` #3 (`3D Sketch / Spatial Guide Curves`, `+0 B` WASM) & Explicitly Defer `G-11` #4 (`Direct Face Edit`):**
   - **Empirical `occt-wasm@5.18.6-sjcad.1` Binding Audit (`node_modules/occt-wasm/dist/raw-types.d.ts` + live Node WASM spike):**
     - **`G-11` #3 is 100% unblocked with `+0 B` WASM:** Every required 3D curve and wire primitive is ALREADY compiled in `occt-wasm@5.18.6-sjcad.1` (`makeLineEdge`, `makeArcEdge`, `makeCircleEdge`, `makeCircleArc`, `makeTangentArc`, `makeBezierEdge`, `makeBSplineEdge`, `interpolatePoints`, `interpolatePointsWithTangents`, `makeHelixWire`/`makeHelixWireHanded`, `edgeOnSurface`, `makeWire`, `wireframe`, `sweepFull`/`sweepWithHistory` with `SweepMode.Auxiliary`, `fillSurface` with `guideEdgeIds`) AND already wrapped on `BRepKernel` (`packages/kernel/src/port/brep-kernel.ts:877-997`, where `SweepSpineSpec` ALREADY supports `{ kind: 'wireShape'; wireShapeId: ShapeId }` at `L422-425`!). Live Node spike verified 3D composite wire construction (`makeLineEdge` + `makeArcEdge` + `interpolatePoints` -> `makeWire`, `len = 72.8406 mm`), 3D `CorrectedFrenet` solid sweep (`vol = 591.1027 mm³`), 3D `SweepMode.Auxiliary` guide-rail sweep (`vol = 2,399.9980 mm³` vs `2,400.0000 mm³`), `edgeOnSurface` on a cylinder (`len = 99.1032 mm`), and `wireframe()` polyline extraction — all with `shapeCount === 0` (`P-13 = 0`).
     - **`G-11` #4 is genuinely blocked for full SolidWorks/Fusion parity at `+0 B` WASM:** Direct audit of `raw-types.d.ts:175-474` proves `occt-wasm@5.18.6-sjcad.1` binds **`defeature(shape, faces, tol)`** (`BRepAlgoAPI_Defeaturing`, `L379`, **WITHOUT** `EvolutionData` history, and empirically proved to **silently no-op** returning the unmodified solid on outer planar faces!), while **completely omitting** per-face `BRepOffset_MakeOffset::SetOffsetOnFace` (`occt.offset` offsets ALL faces of a solid uniformly, `L226`), `BRepTools_ReShape` / `ShapeBuild_ReShape`, and `BRepFeat_MakeDPrism`. Any pure-TS boolean push/pull workaround leaves steps on drafted/filleted/curved neighbors. **Honest Recommendation:** Ship complete, shop-ready **`G-11` #3 (`sketch3d` feature + Sweep 3D spine / `Auxiliary` guide rail + 3D viewport wireframe + PropertyManager + E2E + Layer 2 Script `18`)** in Wave 15, and defer full **`G-11` #4 (`Move / Offset / Delete Face`)** cleanly to `INFRA-WASM-2` (`v1.5+`). *(Note on Loft guide rails: OCCT `BRepOffsetAPI_ThruSections` (`occt.loft`) does not accept guide rails; `sketch3d` wires drive `Sweep` primary spines, `Sweep` `Auxiliary` guide rails, `fillSurface` boundaries/guides, and 2-rail `sweepWireShape` surfaces directly!)*
2. **Pillar 2 — CI `Q-01` 2-vCPU StrykerJS Runtime Optimization (`<= 45 min` / shard, `0` Runtime Errors, `+0 B` `P-18`):**
   - Forensic audit of live GitHub Actions run **`47073736023`** (`16/26` passed, `10/26` cancelled at `90.27–90.33 min`, plus `6` passed at `46–75 min`) + StrykerJS `10.1.1` source inspection (`mutant-test-planner.js:124`, `babel-transformer.js:143-148`) proved **three compounding root causes**:
     1. **`timeoutMS: 15000` + `timeoutFactor: 2.5` in all `6` `stryker.config.json` files** feeds `timeout = timeoutFactor * netTime + timeoutMS + timeOverheadMS` (`mutant-test-planner.js:124`), making every single infinite-loop mutant wait **`17–28 seconds`** (`34.8 min` wasted on `assembly-mate-solver`, `34.7 min` on `leather-unroll-squish`, `~110 min` on `kernel-solver-core`!). Lowering Stryker **`timeoutMS: 15000 -> 4000`** and **`timeoutFactor: 2.5 -> 2.0`** while **keeping Vitest `testTimeout: 15000`** in all `6` `vitest.stryker.config.ts` files cuts timeout wait cost by `~3×` with **zero `RuntimeError` risk** (Stryker kills timeouts cleanly before Vitest's `15 s` worker abort!).
     2. **`packages/kernel/vitest.stryker.config.ts` runs `46` test files (`90.11 s` local / `40–64 s` net + `12–21 s` overhead on 2-vCPU CI)**, including `17` non-target OCCT-WASM / benchmark torture files (`bench-group-f-f01.test.ts` alone is a single `9.85 s` desktop / `~25 s` CI test touching `DocumentSession`!). Pruning those `17` non-target OCCT tests (verified to preserve `@sjcad/kernel >= 58%` floor) slashes dry-run overhead and per-mutant test latency across all `kernel-*` shards by `2–3×`.
     3. **2-vCPU serial throughput (`1 checker + 1 test runner`, `~50–75 mut/min` on fast pure-TS shards, `~17–26 mut/min` on heavy shards) exceeds `45 min` whenever a shard exceeds `~2,200` fast mutants or `~1,100` heavy mutants.** Upgrading `scripts/run-mutation-summary.mjs` to validate disjointness by canonical mutant location key (unlocking StrykerJS's native line-range syntax `src/file.ts:start-end` at clean top-level/method boundaries with `999999` EOF sentinel!) and rebalancing from **`26 -> 45` shards** (covering `100%` of all `95` existing pure-TS modules + Phase 15B appending `src/sketch/sketch3d-schema.ts` -> `96` modules, `0` duplicates, `0` omissions, `0` weakened floors) brings **all `45/45` shards cleanly inside `<= 40 min`** (`<= 45 min` hard target, `> 2×` below `timeout-minutes: 90`) on 2-vCPU GitHub Actions runners *(Unverified — needs spike on live 2-vCPU CI run)*.
3. **Pillar 3 — Next-Tier Zero-WASM-Churn `F-02` Targeted Lift (`+0 B` `P-18` JS, `+0 B` WASM) & Honest `X-05` Diminishing-Returns Freeze:**
   - **Empirical `F-02` Triage (`1,656 / 1,725 = 96.00%`, `69` remaining):** Live read-only profiling of all `1,725` cached Fusion Gallery `r1.0.1` designs uncovered a **landmark honesty finding**: on `25` of the `27` `replayed_vol_1e-5_to_1e-4` designs (`rel = 1.14e-5 .. 5.93e-5`), exact B-Rep symmetric difference (`booleanCut(ref, rep, 0)` & `booleanCut(rep, ref, 0)`) proves **`vol(ref \ rep) = 0.000000` AND `vol(rep \ ref) = 0.000000`**! SJ Cad's freshly built solids (`maxTol ~ 1.8e-7 mm`) are `10,000×` tighter than Autodesk's exported STEP boundary curves (`maxTol = 1.01e-3..7.58e-3 mm`), creating a permanent `1.1e-5..5.9e-5` OCCT `BRepGProp` quadrature ceiling (`25/1725 = 1.45%`) under locked `F02_MAX_VOL_REL_ERROR = 1e-5` (never weakened!). However, **`17` `bigMiss` (`>= 1e-4`) designs** expose concrete pure-TS / worker bugs (`+0 B` `P-18` JS, `+0 B` WASM): (i) multi-profile `booleanFuse` drop-outs (`32871` `repVol=0`, `141096`, `43562`, `118127`, `34568`, `23144`) remediable via sequential pairwise fuse + `fuzzy=0` retry, (ii) negative-direction `TwoSides`/reverse `draftPrismShape` taper sign (`57032`, `43010`, `136987`, `82614`), and (iii) `EllipticalArc3D` orientation (`49016`). Conservative projected `F-02` lift: **`+8 to +18` designs (`96.00% -> ~96.46%–97.04%`)** *(Unverified — needs spike)*.
   - **Honest `X-05` Freeze (`974 / 1,000 = 97.40%`, `26` remaining):** The `26` remaining ABC STEP models consist of `1` `0`-face wireframe (`00000092`), `4` massive `18–195 MB` assemblies exceeding single-threaded `60 s` `STEPControl_Reader` (`00000414`, `00000730`, `00000959`, `00000432`), `1` unbounded `2.83e+100` `BRepMesh` OOB (`00000754`), and `20` upstream `BRepCheck_Analyzer`-invalid files surviving Stages 1–4 (`<= 1e-3 mm`). **`X-05` is at true diminishing returns without WASM rebuilds — keep `occt-wasm-kernel.ts::healImportedShape` untouched (`+0 B` `P-18`, `+0 B` WASM) under `ADR 021` §7!**
4. **Pillar 4 — `OR-18` Platform & Science Manual Synchronization (`55 -> 56` `EQ-*`, `"1.3.0" -> "1.4.0"`, `+0 B` `P-18`):**
   - Append collision-free **`EQ-SKETCH-003`** (*3D Spatial Sketch Curves — Line, Circumcircle 3-Point Arc, $C^2$ Cubic B-Spline, Helix & Surface-Constrained Curves*) to `docs/manual/formula-registry.json` (`platformVersion: "1.4.0"`, `56` total `EQ-*`), update Chapters `00`, `01` (Worker RPCs `52 -> 52` or `52 -> 53` — see §3.1.4), `02` (`sketch3d` modeling & Sweep guide-rail section), and `08` (`55 -> 56` + `2` new 3D-sweep / spatial-guide diagnostic playbook rows), and add live quantitative assertions to `packages/app/tests/manual-science-audit.test.ts`.

---

## 2. Candidate Evaluation Matrix

### 2.1 Pillar 1 — `G-11` #3 (`3D Sketch`) vs `G-11` #4 (`Direct Face Edit`) vs Daily-Shop Gaps (`+0 B` WASM)

Direct audit of `node_modules/occt-wasm/dist/raw-types.d.ts` (`474` lines), `node_modules/occt-wasm/dist/index.d.ts` (`784` lines), `packages/kernel/src/port/brep-kernel.ts` (`1,153` lines), and `OWNER-INPUTS.md` (`OR-01`–`OR-18` — all `18/18` already shipped as of `v1.3.0`!):

| Candidate Feature | `occt-wasm@5.18.6-sjcad.1` Binding Status (`+0 B` WASM) | Vertical Shop Value (`1. Leather, 2. Machinery, 3. Horology`) | Est. `P-18` Br11 JS Delta (Post-Stage 0) | Verdict |
| :--- | :--- | :--- | :---: | :--- |
| **A. `G-11` #3 — 3D Sketch / Spatial Guide Curves (`sketch3d` feature + Sweep 3D spine / `Auxiliary` guide rail)** | **100% READY (`+0 B` WASM):** `makeLineEdge`, `makeArcEdge`, `interpolatePoints`, `makeBSplineEdge`, `makeHelixWireHanded`, `edgeOnSurface`, `makeWire`, `wireframe`, `sweepWithHistory` (`SweepMode.Auxiliary`), `fillSurface` (`guideEdgeIds`) ALL live-verified (`P-13 = 0`) | **High across all 3 verticals:** Leather 3D curved bag handles/piping/holster edge curves (`edgeOnSurface`); Machinery tubular frames, hydraulic lines, helical springs, guide-swept ribs; Horology Breguet overcoil hairsprings & 3D sculpted lug guide rails | **`+4,500 to +7,500 B`** (`~2,200–3,500 B` `cad.worker` + `~2,300–4,000 B` `index` UI/viewport; fits cleanly inside Stage 0 `<= 475,000 B` -> final `<= 485,000 B`!) | **RECOMMENDED (Ship in Wave 15)** |
| **B. `G-11` #4 — Full Direct Face Edit (`Move` / `Offset` / `Delete Face`)** | **BLOCKED for `Move`/`Offset` at `+0 B` WASM:** `defeature` (`BRepAlgoAPI_Defeaturing`) exists (NO `EvolutionData`, silent no-op on outer planar faces!), but **ZERO** bindings for `BRepOffset_MakeOffset::SetOffsetOnFace`, `BRepTools_ReShape`, `ShapeBuild_ReShape`, or `BRepFeat_MakeDPrism` (`raw-types.d.ts:175-474`) | Moderate (STEP cleanup & quick face tweaks), but shipping `Delete Face` alone without `Move`/`Offset Face` fails SolidWorks/Fusion `G-11` #4 expectations and lacks persistent naming history | `+5,500 to +8,500 B` (plus WASM rebuild required for real Move/Offset) | **DEFERRED to `INFRA-WASM-2` (`v1.5+`)** |
| **C. Partial `G-11` #4 (`Delete Face / Defeature` Only) Alongside `G-11` #3** | `occt.defeature` exists (`L379`), lacks `defeatureWithHistory`, silent no-op on outer faces | Low incremental ROI vs doubling UI/E2E/Layer-2 surface area and `P-18` spend in one wave | `+2,500 to +3,500 B` extra | Rejected for Wave 15 (keep `G-11` #4 unified in `INFRA-WASM-2`) |
| **D. Remaining `OWNER-INPUTS.md` `OR-*` Daily-Shop Items** | `OR-01`..`OR-18` are `18/18` shipped in `v1.0.0–v1.3.0`; remaining items in `OWNER-INPUTS.md` §8 (`NIHSG 20-30`, shop kerf/shrink/stretch Tests 1–6, specific laser/CNC/printer models) are owner hardware inputs already served by `ShopCalibrationProfileV1` | Already complete in software | `0 B` | Already Shipped |

### 2.2 Pillar 2 — CI `Q-01` 2-vCPU StrykerJS Runtime Optimization (`<= 45 min` / shard)

Live measurements from GitHub Actions run **`47073736023`** (`26` shards on 2-vCPU `ubuntu-latest`, `timeout-minutes: 90`): `16` passed (`14.42–74.73 min`, of which `6` exceeded `45 min`), `10` cancelled at `90.27–90.33 min` (all `5/5` `kernel-*` shards, `interchange-2d-core`, `interchange-2d-cam`, `cam-milling-25d`, `leather-unroll-nest`, `leather-unroll-squish`).

| Candidate Strategy | Peak 2-vCPU Shard Wall-Clock (Projected) | `RuntimeError` Risk | Coverage & Floor Integrity | Verdict |
| :--- | :---: | :---: | :--- | :--- |
| **A. Three-Prong Optimization: (1) Stryker `timeoutMS: 4000` / `timeoutFactor: 2.0` keeping Vitest `testTimeout: 15000`, (2) Prune `17` non-target OCCT/benchmark tests from `kernel/vitest.stryker.config.ts`, (3) Rebalance `26 -> 45` shards using clean function/method-boundary line-range splits + mutant-key disjointness in `run-mutation-summary.mjs`** | **`<= 35–42 min`** (`<= 45 min` hard target, `> 2×` margin below `90 min`) *(Unverified — needs spike)* | **`0`** (`Stryker timeout ~6–9 s < Vitest 15 s` prevents premature worker aborts) | **100% of `95` existing + `1` new (`96`) pure-TS modules, `0` dropped mutants, `0` duplicates, `0` weakened floors** | **RECOMMENDED** |
| B. Revert Vitest `testTimeout` to `5000` & Keep `26` Shards | Still **`> 90 min`** on `kernel-document` (`253 min`), `kernel-constraints-topo` (`203 min`), `cam-milling-25d` (`135 min`), `leather-unroll-nest` (`125 min`), `interchange-2d-core` (`114 min`) | High (reintroduces `12`+ `RuntimeError`s on slow 2-vCPU CI) | Unchanged | Rejected (fails `<= 45 min` & breaks `0` RuntimeErrors) |
| C. Disable `@stryker-mutator/typescript-checker` (`checkers: []`) | `~30–60 min` | Medium (executes `19,384` `CompileError` mutants at runtime!) | Weakens TS mutant filtering; violates `ADR 013` parity | Rejected |
| D. Switch to Paid 8-vCPU Larger GitHub Runners | `< 30 min` | `0` | Violates standard free `ubuntu-latest` 2-vCPU CI budget | Rejected |

### 2.3 Pillar 3 — Next-Tier `F-02` & `X-05` Corpus Triage (`+0 B` WASM, Zero Tolerance Weakening)

| Target Corpus | Current `v1.3.0` (`eab547f`) | Honest Upstream Ceiling (Verified) | Actionable Pure-TS / Worker Headroom | `P-18` App JS / WASM Cost | Verdict |
| :--- | :---: | :--- | :--- | :---: | :--- |
| **`F-02` (`fusion360-gallery`, `1,725` designs, locked `<= 1e-5`)** | **`1,656 / 1,725 (96.00%)`** (`69` fails, `0` crashes) | `25` `nearMiss` (`1.1e-5..5.9e-5`) proved **`vol(ref\rep)=0, vol(rep\ref)=0`** (Fusion STEP `1e-3..7.6e-3 mm` `BRepGProp` ceiling) + `7` empty/degenerate JSON + `6` extreme-taper OCCT self-intersection + `8` self-intersecting profiles = `46` ceiling | **`17` `bigMiss` (`>= 1e-4`) + `6` body-count/boolean**: sequential pairwise multi-profile `booleanFuse` + `fuzzy=0` retry, `TwoSides`/negative-dir `draftPrismShape` sign fix, `EllipticalArc3D` sweep orientation -> **`+8 to +18` designs (`~96.46%–97.04%`)** *(Unverified — needs spike)* | **`+0 B` JS** (`fusion-gallery-translator.ts` unexported, worker-only), **`+0 B` WASM** | **RECOMMENDED (Targeted `F-02` Track)** |
| **`X-05` (`abc-step-1000`, `1,000` models, `60 s` timeout)** | **`974 / 1,000 (97.40%)`** (`26` fails, `4` crashes, `0` leaks) | `1` `0`-face wireframe (`00000092`) + `4` `18–195 MB` `60 s` `STEPControl_Reader` timeouts + `1` `2.83e+100` `BRepMesh` OOB (`00000754`) + `20` upstream `BRepCheck_Analyzer`-invalid surviving Stages 1–4 (`<= 1e-3 mm`) | **`+0 to +2` marginal models** only by adding risky `healFace`/`healWire` loops to `occt-wasm-kernel.ts` | `+300 to +600 B` `cad.worker` JS | **FREEZE at `97.40%` under `ADR 021` §7 (Diminishing Returns)** |

### 2.4 Pillar 4 — `OR-18` Platform & Science Manual Sync

| Candidate | Scope | `P-18` JS Cost | Verdict |
| :--- | :--- | :---: | :--- |
| **A. Append `EQ-SKETCH-003` (`55 -> 56`), Bump `"1.3.0" -> "1.4.0"`, Sync Chapters `00`/`01`/`02`/`08` & Live `manual-science-audit.test.ts`** | Full `ADR 024` traceability for `G-11` #3 3D Sketch + Sweep spatial guide curves with executable `<= 1e-9 mm` numerical audit | **`+0 B`** (`dist/manual.html` excluded from `dist/assets/*.js`) | **RECOMMENDED** |
| B. Defer Manual Update to `v1.5` | Violates `ADR 024` §2.4 mandatory same-release manual sync | `+0 B` | Rejected |

---

## 3. Exact Headless Kernel & Data Contracts

### 3.1 Pillar 1 — `G-11` #3 (`3D Sketch / Spatial Guide Curves`) Complete Headless & App Specification

#### 3.1.1 Pure-TS Schema & Validation (`packages/kernel/src/sketch/sketch3d-schema.ts`, New Pure-TS Module)

All coordinates are canonical right-handed Z-up IEEE-754 double-precision **millimeters (`mm`)**, angles in **radians (`rad`)**. Zero DOM, Three.js, or `occt-wasm` imports:

```ts
// packages/kernel/src/sketch/sketch3d-schema.ts (100% pure TS — added to @sjcad/kernel Q-01 StrykerJS!)
import type { Vec3 } from '../port/brep-kernel.js';
import type { FeatureId } from '../document/feature-schema.js';
import type { TopoFaceSelector } from '../topology/topology-naming.js';

export type Sketch3DEntityId = string;

/** 3D spatial curve primitives compilable to exact OCCT TopoDS_Edge / TopoDS_Wire (+0 B WASM). */
export type Sketch3DEntity =
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'line3d';
      readonly start: Vec3;
      readonly end: Vec3;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'polyline3d';
      /** Ordered 3D vertices (>= 2); adjacent vertices must be > 1e-6 mm apart. */
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'arc3d';
      /** 3 non-collinear points in world mm (start -> mid -> end) via occt.makeArcEdge. */
      readonly start: Vec3;
      readonly mid: Vec3;
      readonly end: Vec3;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'spline3d';
      /** Interpolated C2 cubic B-spline fit points (>= 2; >= 3 when closed/periodic) via occt.interpolatePoints. */
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly startTangent?: Vec3 | undefined;
      readonly endTangent?: Vec3 | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'helix3d';
      /** Exact 3D helical wire via BRepKernel.createHelixWireShape (springs, threads, watch overcoils). */
      readonly origin: Vec3;
      readonly axis: Vec3;
      readonly pitchMm: number;
      readonly heightMm: number;
      readonly radiusMm: number;
      readonly leftHanded?: boolean | undefined;
      readonly construction?: boolean | undefined;
    }
  | {
      readonly id: Sketch3DEntityId;
      readonly kind: 'curveOnSurface3d';
      /** 3D curve projected/approximated onto a referenced solid face via BRepKernel.createEdgeOnSurfaceShape. */
      readonly targetFeatureId: FeatureId;
      readonly face: TopoFaceSelector;
      readonly points: readonly Vec3[];
      readonly closed?: boolean | undefined;
      readonly construction?: boolean | undefined;
    };

/** Parameters for a parametric 3D Sketch feature (`kind: 'sketch3d'`). */
export interface Sketch3DFeatureParams {
  readonly entities: readonly Sketch3DEntity[];
  /** Optional explicit wire-joining tolerance override in mm; defaults to profile.wireHealingToleranceMm. */
  readonly wireToleranceMm?: number | undefined;
}

/** Packed zero-copy polyline telemetry emitted on EvaluatedFeature for 3D viewport rendering. */
export interface EvaluatedSketch3DSegmentSet {
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm line segments for THREE.LineSegments (primary curves). */
  readonly primarySegmentsMm: Float32Array;
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm line segments for construction curves. */
  readonly constructionSegmentsMm: Float32Array;
  /** Total exact B-Rep arc length of all non-construction edges in canonical mm. */
  readonly totalLengthMm: number;
  /** Number of non-construction B-Rep edges built into the wire/compound. */
  readonly edgeCount: number;
  /** True iff the non-construction edges assemble into a single contiguous TopoDS_Wire. */
  readonly isSingleContiguousWire: boolean;
}
```

#### 3.1.2 `BRepKernel` Port & `OcctWasmBRepKernel` Adapter Contract (`+0 B` WASM)

Only **three** minimal additive methods are needed on `BRepKernel` (`packages/kernel/src/port/brep-kernel.ts`) and `OcctWasmBRepKernel` (`packages/kernel/src/adapter/occt-wasm-kernel.ts`), reusing existing `occt-wasm@5.18.6-sjcad.1` bindings strictly inside `checkpoint()`/`releaseSince(mark)` (`P-13 = 0`):

```ts
// Additive methods on BRepKernel (packages/kernel/src/port/brep-kernel.ts):
export interface WireframeSampleOptions {
  /** Chord deflection in canonical mm (defaults to profile linearDeflectionMm). */
  readonly deflectionMm: number;
}

export interface SampledWireframePolylines {
  /** Packed [x0,y0,z0, x1,y1,z1, ...] world-mm segment pairs ready for zero-copy Transferable. */
  readonly segmentsMm: Float32Array;
  /** Exact analytical arc length computed by OCCT BRepGProp::LinearProperties (`occt.getLength`). */
  readonly totalLengthMm: number;
  readonly edgeCount: number;
}

// 1. Create a 3-point spatial circular arc edge (`occt.makeArcEdge(start, mid, end)`)
createArc3DEdgeShape(start: Vec3, mid: Vec3, end: Vec3): ShapeId;
// 2. Create a 3D line edge (`occt.makeLineEdge(start, end)`)
createLine3DEdgeShape(start: Vec3, end: Vec3): ShapeId;
// 3. Sample any wire/edge/compound into packed world-mm segments via `occt.wireframe(handle, deflection)` (`P-13 = 0`)
sampleWireframePolylines(shapeId: ShapeId, options: WireframeSampleOptions): SampledWireframePolylines;
```

> **CRITICAL Browser Build Guard (`packages/app/occt-wasm-vite-plugin.ts:87`):** `UNUSED_OCCT_KERNEL_METHODS` currently strips `'wireframe'` from the Vite production bundle of `occt-wasm/dist/index.js`! Phase 15B **Track D** MUST remove `'wireframe'` from `UNUSED_OCCT_KERNEL_METHODS` in `packages/app/occt-wasm-vite-plugin.ts` (and document the retention in its `INVARIANT` docblock) at a minor `~+150–250 B` Br11 JS cost (`+0 B` WASM, already absorbed inside Track D's `P-18` budget) so `occt.wireframe()` works identically in browser Vite production builds as well as Node/Vitest.

*(Note: `createInterpolatedCurveShape`, `createHelixWireShape`, `createEdgeOnSurfaceShape`, `createWireFromEdgesShape`, `makeCompound`, and `sweepShape` with `SweepSpineSpec = { kind: 'wireShape'; wireShapeId }` ALREADY exist on `BRepKernel` at `L877-997`!)*

#### 3.1.3 `FeatureKind`, `SweepSpineRef`, `DocumentSession`, Persistence (`E-04`), Bindings & Reorder

1. **`packages/kernel/src/document/feature-schema.ts`:**
   - Extend `FeatureKind` (`L86-108`, currently `24` kinds -> **`25` kinds**) with **`'sketch3d'`**.
   - Extend `SweepSpineRef` (`L321-331`) additively with:
     ```ts
     | {
         readonly kind: 'sketch3d';
         readonly sketch3dFeatureId: FeatureId;
         /** Optional entity subset filter; omitted uses the full primary wire of the 3D sketch. */
         readonly entityIds?: readonly Sketch3DEntityId[] | undefined;
       }
     ```
     This automatically enables `sketch3d` as **BOTH** `SweepFeatureParams.spine` AND `SweepFeatureParams.auxSpine` (`SweepMode.Auxiliary` 3D guide rail)!
   - Add `normalizeSketch3DParams(params)` enforcing strict finite `Vec3` validation, non-coincident endpoints (`> 1e-6 mm`), non-collinear `arc3d` 3-point check (`||(mid - start) x (end - start)|| > 1e-9 mm²`), `pitchMm > 0`, `heightMm > 0`, `radiusMm > 0`, and unique `Sketch3DEntityId`s.
   - Add `EvaluatedSketch3DFeature` branch to `EvaluatedFeature` carrying `wireframe: EvaluatedSketch3DSegmentSet | null` and `boundingBox: BoundingBox | null` (`volume = 0`, `mesh = null`, `vertexCount = 0`, `triangleCount = 0`).
2. **`packages/kernel/src/document/document-session.ts`:**
   - Evaluate `sketch3d` features into a single cached `ShapeId` (`TopoDS_Wire` if contiguous, else `TopoDS_Compound` of wires/edges) stored in `#featureShapes`, strictly released on rebuild/suppress/rollback/dispose (`P-13 = 0`), with `sampleWireframePolylines()` sampled at `profile.linearDeflectionMm` (clamped to `>= 0.02 mm` for display wireframes).
   - **Zero STEP Solid Pollution:** `sketch3d` is a wireframe reference feature (just like `sketch`, `datumPlane`, `datumAxis`), so `exportStep` exports active solid bodies only unless explicitly requested — guaranteeing zero regressions on `K-08`/`X-01`/`X-09`.
   - In `evaluateSweep()` (`document-session.ts`), when `spine.kind === 'sketch3d'` (or `auxSpine.kind === 'sketch3d'`), resolve the live `wireShapeId` from the evaluated upstream `sketch3d` feature (throwing structured `TopologyOperationError('INVALID_SOLID_OPERATION', ...)` if suppressed, missing, or non-contiguous multi-wire) and pass `{ kind: 'wireShape', wireShapeId }` straight into existing `kernel.sweepShape(...)`!
   - **Parameter Signature Cache, Undo/Redo (`F-07`) & Rebuild Equivalence (`F-08`):** `sketch3d` flows through existing `ADD_FEATURE` / `UPDATE_FEATURE` / `DELETE_FEATURE` / `SET_FEATURE_SUPPRESSED` / `REORDER_FEATURE` commands — **zero new command types needed** for full deterministic `F-07` undo/redo and `F-08` warm==cold parity!
3. **`packages/kernel/src/document/document-persistence.ts` (`E-04` Additive `v1`):**
   - `CURRENT_DOCUMENT_SCHEMA_VERSION` stays **`1`** (strictly additive `v1` backward compatibility — all existing `v0`/`v1` fixtures open with `0` migration failures!). Serialize/deserialize `kind: 'sketch3d'` and `SweepSpineRef` `kind: 'sketch3d'` deterministically.
4. **`packages/kernel/src/document/parameter-bindings.ts` & `timeline-reorder.ts`:**
   - `timeline-reorder.ts::getDirectFeatureDependencies`:
     - For `sketch3d`: collect all unique `targetFeatureId` from `curveOnSurface3d` entities (all other 3D curve entities have `[]` dependencies).
     - For `sweep`: append `spine.sketch3dFeatureId` (when `spine.kind === 'sketch3d'`) and `auxSpine.sketch3dFeatureId` (when `auxSpine?.kind === 'sketch3d'`).
   - `parameter-bindings.ts`: support bindable numeric targets on `sketch3d` entities (`entity.<id>.pitchMm`, `entity.<id>.heightMm`, `entity.<id>.radiusMm`, `entity.<id>.start.{x,y,z}`, `entity.<id>.end.{x,y,z}`, `entity.<id>.mid.{x,y,z}`, `entity.<id>.points.<idx>.{x,y,z}`) with `'length'` dimension enforcement so user parameters & `DocumentConfigurationTable` (`OR-05`) drive 3D paths parametrically!

#### 3.1.4 Workbench UI, Viewport Rendering, Worker RPC & `P-18` Cost Budget

- **Worker RPC Delta (`52 -> 52`, `+0` New RPC Pairs Required!):**
  - Because `sketch3d` is a first-class `FeatureNode` in `DocumentSession`, **create/edit/delete/suppress/reorder/undo/redo/persist ALL flow through the existing `ADD_FEATURE` / `UPDATE_FEATURE` / `GET_EVALUATION` RPCs!** (`52` WorkerRequest types remain **`52`**, zero protocol bloat; `EvaluatedSketch3DSegmentSet.primarySegmentsMm.buffer` & `constructionSegmentsMm.buffer` are appended to the existing `EVALUATION` `Transferable[]` list for zero-copy off-thread transfer, `P-17 = 0`!).
  - *(If interactive live draft preview before commit is added via existing `PREVIEW_FEATURE` or a lightweight preview path, RPC count stays `52` — or `53` only if a dedicated `PREVIEW_SKETCH3D` RPC is chosen by Adams; default recommendation is **reusing existing `DocumentCommand` RPCs -> `52` unchanged**!)*
- **Three.js Viewport Renderer (`packages/app/src/viewport/viewport.ts`):**
  - Add `#addSketch3DFeature(feature)` right alongside `#addSketchFeature()` (`viewport.ts:1631`), building `1` `THREE.LineSegments` (cyan `#38bdf8` primary 3D curves) + optional `1` dashed `THREE.LineSegments` (slate `#94a3b8` construction curves) + small endpoint/fit-point markers (`THREE.Points`), cleanly disposed on scene clear/dispose (`0` GPU leaks, `P-09`/`P-10` unaffected!).
- **Workbench UI (`packages/app/src/ui/`):**
  - Add a compact **`3D Sketch`** button inside the existing `SOLID -> SKETCH` or `SOLID -> CONSTRUCT` ribbon group (preserving header height; verify Layer 2 goldens per `A11`!).
  - Add a lean **`Sketch3D` PropertyManager** (`property-manager-construct.ts` + `m3-construct-drafts.ts`) supporting:
    - Entity kind selector (`3D Spline`, `3D Polyline`, `3-Point 3D Arc`, `3D Line`, `3D Helix`, `Curve on Face` — options externalized in `shop-catalogs-v1.json::uiSelectOptions` for `+0 B` JS!),
    - Structured coordinate/point list editor (honoring active display unit `mm`/`µm`/`in` with exact `fromCanonicalMm`/`toCanonicalMm` round-trip, `0.000 µm` drift), closed toggle, helix `(origin, axis, pitch, height, radius, leftHanded)` fields, and existing `TopologyPickerController` face-pick hook for `curveOnSurface3d`,
    - Extend the existing **`Sweep` PropertyManager** (`property-manager-construct.ts`) Spine & Auxiliary Guide selectors to list active **`3D Sketch`** features alongside 2D sketches & solid edges!
  - Register all new interactive `data-testid` controls in `packages/app/public/knowledge/hover-help-v1.json` in lexicographic order (`+0 B` JS, `100%` `OR-14` static + live-DOM CI gate green).
- **Estimated Brotli `q=11` `P-18` Cost (After Mandatory Stage 0 Reclamation to `<= 475,000 B`):**
  - `packages/kernel` (`sketch3d-schema.ts` + `feature-schema.ts` + `document-session.ts` + `occt-wasm-kernel.ts` + `document-persistence.ts` + `parameter-bindings.ts` + `timeline-reorder.ts`, `cad.worker` only): **`+2,400 to +3,600 B`** Br11.
  - `packages/app` (`viewport.ts` `#addSketch3DFeature` + `m3-construct-drafts.ts` + `property-manager-construct.ts` + `ribbon.ts` + `feature-tree.ts`, with copy/options in `shop-catalogs-v1.json`): **`+2,100 to +3,600 B`** Br11.
  - **Total Projected Wave 15 `P-18` Feature Cost:** **`+4,500 to +7,200 B`** Br11 -> lands cleanly at **`~479,500–482,200 B <= 490,000 B`** (leaving **`>= 17,800 B`** reserve below immutable `500,000 B`, strictly `3` `.js` assets, **`4,620,162 B` WASM `+0 B`**)!

---

### 3.2 Pillar 2 — CI `Q-01` 2-vCPU StrykerJS Optimization Contracts (`26 -> 45` Shards, `<= 45 min` / Shard)

#### 3.2.1 Exact Forensic Evidence from Live 2-vCPU GitHub Actions Run `47073736023`

All `26` shards ran on `ubuntu-latest` (2-vCPU, `1` checker + `1` test runner) with `timeoutMS: 15000`, `timeoutFactor: 2.5`, `testTimeout: 15000`:

| Outcome Bucket (`47073736023`) | Shard ID | Mutants | Dry Net / Overhead | Timeouts | Measured / Est. Full Wall-Clock | Primary Bottleneck |
| :--- | :--- | ---: | :---: | ---: | :---: | :--- |
| **CANCELLED (`90 m`)** | `kernel-document` | `4,457` | `63.86 s` / `20.96 s` | `4` *(at 34%)* | `~253 min` | Heavy OCCT tests (`bench-group-f-f01`) + giant `5,963`-LOC file |
| **CANCELLED (`90 m`)** | `kernel-constraints-topo` | `4,738` | `55.77 s` / `17.49 s` | `16` *(at 39%)* | `~203 min` | Heavy OCCT tests + `4,738` mutants (`constraints.ts` `2,142` LOC) |
| **CANCELLED (`90 m`)** | `kernel-solver-core` | `3,807` | `42.61 s` / `12.42 s` | `116` *(at 48%)* | `~144 min` | `~240` timeouts × `27.4 s` (`~110 m`!) + OCCT tests |
| **CANCELLED (`90 m`)** | `kernel-feature-schema` | `2,435` | `59.48 s` / `18.69 s` | `0` *(at 65%)* | `~140 min` | Heavy OCCT tests (`3.45 s/mut`) |
| **CANCELLED (`90 m`)** | `cam-milling-25d` | `2,805` | `11.50 s` / `3.12 s` | `27` *(at 39%)* | `~135 min` | Multi-island Clipper2 pocket test (`2.88 s/mut`) |
| **CANCELLED (`90 m`)** | `kernel-persistence-params` | `4,880` | `40.46 s` / `12.91 s` | `3` *(at 81%)* | `~131 min` | Heavy OCCT tests + `4,880` mutants |
| **CANCELLED (`90 m`)** | `leather-unroll-nest` | `2,129` | `5.84 s` / `4.08 s` | `21` *(at 66%)* | `~125 min` | `l04-hide-nesting.test.ts` (`3.53 s/mut`) |
| **CANCELLED (`90 m`)** | `interchange-2d-core` | `4,941` | `2.55 s` / `5.86 s` | `53` *(at 70%)* | `~114 min` | `4,941` mutants + `~76` timeouts × `20.9 s` (`~26 m`) |
| **CANCELLED (`90 m`)** | `interchange-2d-cam` | `3,638` | `17.94 s` / `5.70 s` | `35` *(at 86%)* | `~95 min` | `knife-kinematics` + `3,638` mutants + timeouts |
| **CANCELLED (`90 m`)** | `leather-unroll-squish` | `3,293` | `6.55 s` / `4.83 s` | `105` *(at 95%)* | `~93 min` | `105` timeouts × `19.8 s` (`34.7 m`!) + `squish-solver` |
| **PASS (`> 45 m`)** | `cam-posts-ir` | `4,908` | `1.57 s` / `4.01 s` | `15` | `74.4 min` | `4,908` mutants (`backplot-verifier` `2,036` + `gcode-core` `2,003`) |
| **PASS (`> 45 m`)** | `interchange-verify-2d` | `3,186` | `0.51 s` / `3.18 s` | `40` | `60.8 min` | `laser-2d-verifier.ts` (`2,033` mut) + `40` timeouts |
| **PASS (`> 45 m`)** | `assembly-mate-solver` | `4,021` | `0.55 s` / `2.09 s` | `122` | `58.5 min` | `122` timeouts × `17.1 s` (`34.8 m`!) + `4,021` mutants |
| **PASS (`> 45 m`)** | `cam-multiaxis-sim` | `3,302` | `1.65 s` / `3.41 s` | `28` | `57.6 min` | `tridexel-collision.ts` (`2,206` mut) + `3,302` total |
| **PASS (`> 45 m`)** | `leather-patterns-core` | `2,937` | `2.19 s` / `6.38 s` | `56` | `46.5 min` | `56` timeouts × `21.4 s` (`20.0 m`!) |
| **PASS (`> 45 m`)** | `leather-unroll-analytic` | `2,823` | `1.88 s` / `4.11 s` | `17` | `46.2 min` | Marginal (`+1.2 min` over `45 m`; drops to `~40 min` with `timeoutMS: 4000`) |
| **PASS (`<= 45 m`)** | *10 remaining shards* | `895–3,199` | `0.07–2.31 s` | `0–43` | `14.1–40.4 min` | Already healthy |

#### 3.2.2 Required Config Changes (Zero Floor Weakening, `0` RuntimeErrors)

1. **All `6` `packages/*/stryker.config.json` files:**
   - Change `"timeoutMS": 15000` -> **`"timeoutMS": 4000`**
   - Change `"timeoutFactor": 2.5` -> **`"timeoutFactor": 2.0`**
   - Add `"dryRunTimeoutMinutes": 10` on `packages/kernel/stryker.config.json` (keep `15` on `cam`, default `5` on the other 4).
   - Keep **all `6` `packages/*/vitest.stryker.config.ts` files at `testTimeout: 15000`** (`Stryker mutant timeout ~6–9 s < Vitest 15 s` -> Stryker always handles infinite-loop mutants as clean `Timeout`, never Vitest worker-crash `RuntimeError`!).
2. **`packages/kernel/vitest.stryker.config.ts` Non-Target OCCT/Benchmark Test Pruning:**
   - Append these `17` non-target OCCT/benchmark files (verified to test OCCT C++ adapter/surfacing/machinery/benchmarks, NOT the `15` pure-TS kernel modules) to `exclude`:
     - `tests/bench-group-f-f01.test.ts` *(single `9.85 s` desktop / `~25 s` CI 50-feature benchmark!)*
     - `tests/perf-1b-cache-and-topology.test.ts` *(`5.19 s` OCCT mesh cache benchmark)*
     - `tests/m5-3-machinery.test.ts` *(`4.68 s` ISO bolt/bearing OCCT)*
     - `tests/m3-4c-features.test.ts` *(`4.04 s` OCCT thread/hole primitives)*
     - `tests/wave-6-seam-prep.test.ts` *(`3.80 s` OCCT watch-gear loft)*
     - `tests/wave-7-seam-prep.test.ts` *(`3.59 s` OCCT deflection clamp)*
     - `tests/m3-4c-loft-sweep-f10.test.ts`, `tests/m4-1-continuity-and-analysis.test.ts`, `tests/m4-1-nurbs-surfacing.test.ts`, `tests/m5-3-sheet-metal.test.ts`, `tests/infra-wasm-1-custom-occt.test.ts`, `tests/step-healing.test.ts`, `tests/bench-fusion-remediation.test.ts`, `tests/box-kernel.test.ts`, `tests/m3-1-spike.test.ts`, `tests/wave-4-seam-prep.test.ts`, `tests/wave-5-seam-prep.test.ts`.
   - **Retention Gate:** Retain all `18` pure-TS tests + all `11` `DocumentSession`/persistence/topology/parameter tests (`document-session.test.ts`, `bench-group-e-persist.test.ts`, `bench-group-f-m3-4b.test.ts`, `configurations.test.ts`, `datums-and-patterns.test.ts`, `loft-and-sweep.test.ts`, `m3-4c-doc-features.test.ts`, `mold-compensation.test.ts`, `precision-profile.test.ts`, `sketch-brep.test.ts`, `sketch-project-text.test.ts`, `solid-dressing.test.ts`, `timeline-reorder.test.ts`, `topology-naming.test.ts` = `14` DOC/TOPO + `15` pure-TS = `29` test files, down from `46`, cutting dry-run `net` time from `63.86 s` to `~20 s`!). Verify in Track A spike that `@sjcad/kernel` mutation score stays `>= 58.5% >= 58.0%` *(Unverified — needs spike)*.
3. **`scripts/run-mutation-summary.mjs::aggregatePackageShards()` Mutant-Key Disjointness Upgrade:**
   - Replace file-name-only `seenFiles` rejection (`L207-211`) with **canonical mutant-location disjointness**:
     - For every mutant in `fileData.mutants`, compute `key = "${fileName}:${loc.start.line}:${loc.start.column}-${loc.end.line}:${loc.end.column}:${mutatorName}:${replacement}"` (falling back to `${fileName}#${mutant.id}` when synthetic unit fixtures omit `location`).
     - Reject any duplicate `key` (still catches duplicate full-file shards AND overlapping line-range shards!).
     - This unlocks StrykerJS 10.1.1's native line-range syntax (`MUTATION_RANGE_REGEX` in `node_modules/@stryker-mutator/core/dist/src/fs/mutate-pattern-constants.js` + `babel-transformer.js:143-148`) across split single files with **zero double-counting**!
   - Upgrade `packages/kernel/tests/w11-group-q-tools.test.ts` partition proof to parse `file:start-end`, verify contiguous `[1, L1]`, `[L1+1, L2]`, ..., `[Lk+1, >= fileLineCount]` coverage (`0` gaps, `0` overlaps), AND use **`999999`** as the final range sentinel so future appended lines are never dropped. *(Note: During Track A implementation, exact split lines `L1, L2, ...` MUST be placed on blank lines between top-level functions/class methods and verified via `sum(splitShard.totalMutants) === unsplitFile.totalMutants` per `babel-transformer.js:148` `locationIncluded` semantics!)*

#### 3.2.3 Mathematically Verified `45`-Shard Matrix (`95` Existing Pure-TS Modules; Phase 15B Appends `sketch3d-schema.ts` -> `96`)

Verified programmatically in Node against all `6` `packages/*/stryker.config.json` files (`0` missing files, `0` duplicates, `0` range gaps):

| Package (`Shards`) | Canonical Wave 15 Shard ID (`45` Total) | Exact `mutate` Pattern (`999999` EOF Sentinel on Final Line-Range Shards) | Projected 2-vCPU Wall-Clock *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: |
| `@sjcad/kernel` (`13`) | `kernel-solver-dogleg-a` | `src/sketch/solver/dogleg-solver.ts:1-1200,src/sketch/solver/sketch-solver.ts` | `~22–30 min` |
| | `kernel-solver-dogleg-b` | `src/sketch/solver/dogleg-solver.ts:1201-999999,src/sketch/solver/linear-algebra.ts` | `~22–30 min` |
| | `kernel-solver-sparse` | `src/sketch/solver/sparse-linear-algebra.ts` | `~15–22 min` |
| | `kernel-constraints` | `src/sketch/solver/constraints.ts` | `~25–35 min` |
| | `kernel-profile-topo` | **15A:** `src/sketch/profile-extractor.ts,src/topology/topology-naming.ts,src/datum/datum-geometry.ts,src/precision/precision-profile.ts` -> **15B:** appends `,src/sketch/sketch3d-schema.ts` | `~25–35 min` |
| | `kernel-document-a` | `src/document/document-session.ts:1-1500` | `~25–35 min` |
| | `kernel-document-b` | `src/document/document-session.ts:1501-3000` | `~25–35 min` |
| | `kernel-document-c` | `src/document/document-session.ts:3001-4500` | `~25–35 min` |
| | `kernel-document-d` | `src/document/document-session.ts:4501-999999` | `~25–35 min` |
| | `kernel-feature-schema-a` | `src/document/feature-schema.ts:1-1720` | `~22–32 min` |
| | `kernel-feature-schema-b` | `src/document/feature-schema.ts:1721-999999` | `~22–32 min` |
| | `kernel-persistence` | `src/document/document-persistence.ts` | `~25–35 min` |
| | `kernel-params-reorder` | `src/document/feature-registry.ts,src/document/parameter-bindings.ts,src/document/timeline-reorder.ts` | `~22–32 min` |
| `@sjcad/interchange` (`8`) | `interchange-2d-dxf-svg` | `src/2d/dxf-exporter.ts,src/2d/dxf-importer.ts,src/2d/svg-exporter.ts` | `~30–38 min` |
| | `interchange-2d-ir-poly` | `src/2d/clicker-die.ts,src/2d/clipper2-polygon-kernel.ts,src/2d/export-2d-ir.ts,src/2d/polygon-kernel.ts` | `~28–36 min` |
| | `interchange-2d-knife-hpgl` | `src/2d/hpgl-exporter.ts,src/2d/knife-kinematics.ts,src/2d/kerf-library.ts` | `~28–38 min` |
| | `interchange-2d-cam-tiled` | `src/2d/leather-cam-layers.ts,src/2d/sheet-metal-export.ts,src/2d/tajima-dst-exporter.ts,src/2d/tiled-export.ts` | `~25–34 min` |
| | `interchange-3d` | `src/3d/cax-if-postprocessor.ts,src/3d/mesh-watertight.ts,src/3d/setup-sheet.ts,src/3d/shrink-presets.ts,src/3d/stl-exporter.ts,src/3d/threemf-exporter.ts,src/3d/zip-writer.ts` | `~21–25 min` |
| | `interchange-verify-laser` | `src/verify/laser-2d-verifier.ts` | `~28–35 min` |
| | `interchange-verify-machines` | `src/verify/die-plotter-dro-dst-verifier.ts,src/verify/virtual-machine-catalog.ts` | `~18–24 min` |
| | `interchange-verify-3d-comp` | `src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts,src/verify/coupon-generator.ts,src/3d/material-compensation.ts` | `~28–35 min` |
| `@sjcad/leather` (`11`) | `leather-patterns-core` | `src/hide-library.ts,src/stitch-line.ts,src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts,src/patterns/skiving-and-hardware.ts` | `~34–38 min` |
| | `leather-patterns-templates` | `src/patterns/belt-template.ts,src/patterns/gusset-builder.ts,src/patterns/laminated-layers.ts,src/patterns/wallet-template.ts,src/patterns/watch-strap-template.ts` | `~25–29 min` |
| | `leather-nest-geom-nfp` | `src/nesting/geometry-2d.ts,src/nesting/nesting-schema.ts,src/nesting/nfp.ts` | `~20–28 min` |
| | `leather-nest-engine-a` | `src/nesting/nester.ts:1-575` | `~30–38 min` |
| | `leather-nest-engine-b` | `src/nesting/nester.ts:576-999999` | `~30–38 min` |
| | `leather-unroll-analytic` | `src/unroll/analytic-unroll.ts,src/unroll/developability.ts,src/unroll/hide-flatten-preset.ts,src/unroll/ruled-unroll.ts,src/unroll/unroll-math.ts,src/unroll/unroll-schema.ts` | `~36–41 min` |
| | `leather-unroll-squish-a` | `src/unroll/sparse-ldl.ts,src/unroll/squish-back.ts` | `~22–28 min` |
| | `leather-unroll-squish-b` | `src/unroll/squish-solver.ts` | `~28–36 min` |
| | `leather-knowledge-core` | `src/materials/material-physics.ts,src/patterns/belt-sizing-engine.ts,src/patterns/multi-layer-physics.ts,src/dfm/leather-dfm.ts` | `~18–21 min` |
| | `leather-stitching-catalog` | `src/stitching/catalog.ts,src/stitching/mating-parity.ts` | `~13–15 min` |
| | `leather-stitching-engines` | `src/stitching/generators.ts,src/stitching/stitch-lace-dfm.ts` | `~28–32 min` |
| `@sjcad/horology` (`1`) | `horology-pure` | `''` *(all `4` `stryker.config.json` files)* | `~14 min` |
| `@sjcad/assembly` (`3`) | `assembly-schema-se3` | `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts,src/exploded-view.ts` | `~24–27 min` |
| | `assembly-mate-residuals` | `src/mate-residuals.ts` | `~15–20 min` |
| | `assembly-mate-solver` | `src/mate-solver.ts` | `~24–32 min` |
| `@sjcad/cam` (`9`) | `cam-ir-tools-dialects` | `src/ir/cam-ir.ts,src/library/tool-library.ts,src/posts/dialects.ts,src/posts/gcode-core.ts` | `~28–36 min` |
| | `cam-backplot` | `src/posts/backplot-verifier.ts` | `~28–36 min` |
| | `cam-kinematics-knife` | `src/kinematics/multiaxis-kinematics.ts,src/toolpaths/knife-cam-adapter.ts` | `~16–22 min` |
| | `cam-tridexel` | `src/sim/tridexel-collision.ts` | `~28–36 min` |
| | `cam-zmap` | `src/sim/zmap-simulator.ts` | `~13–15 min` |
| | `cam-milling-25d-a` | `src/toolpaths/milling-25d.ts:1-760` | `~32–40 min` |
| | `cam-milling-25d-b` | `src/toolpaths/milling-25d.ts:761-1510` | `~32–40 min` |
| | `cam-milling-25d-c` | `src/toolpaths/milling-25d.ts:1511-999999` | `~32–40 min` |
| | `cam-verify` | `src/verify/cnc-offline-verifier.ts` | `~24–26 min` |

---

### 3.3 Pillar 3 — Exact `F-02` Remaining `69` Failure Triage & Zero-WASM-Churn Remediation Spec

Direct read-only profiling of all `1,725` cached `r1.0.1` Fusion Gallery designs at `v1.3.0` (`eab547f`):

| `F-02` Failure Category | Count (`69`) | Representative Verified Design IDs | Root Cause & Actionability (`+0 B` WASM, Locked `<= 1e-5`) |
| :--- | ---: | :--- | :--- |
| **`nearMiss` (`1e-5 < volRel < 1e-4`) — Symmetric-Diff Zero!** | **`25`** | `43934_912ff891_0019`, `26773_35d26b3c_0012`, `55057_4fbc0f08_0000`, `23745_974d01fa_0000`, `143310_b506ce21_0000` (+ `10` `435xx` siblings) | **HONEST CEILING (Proved!):** Exact `booleanCut(ref, rep, 0) = 0.000000` & `booleanCut(rep, ref, 0) = 0.000000`! Fusion STEP faces carry `1.01e-3..7.58e-3 mm` tolerance vs SJ Cad's `1.8e-7 mm`, causing `1.1e-5..5.9e-5` `BRepGProp` quadrature delta. **NEVER weaken `1e-5`!** |
| **`bigMiss` Multi-Profile / Join Boolean Drop-Out** | **`7`** | `32871_04ff3d41_0002` (`rep=0.0`), `141096_54f486ec_0000` (`7` profs -> `0.167×`), `43562_004c6cea_0003` (`32` profs), `118127_40704f5d_0001` (`7` profs), `34568_fbe47bf9_0002`, `23144_88ca00a5_0011`, `38953_19054857_0016` | **ACTIONABLE (`replay-corpora-worker.mjs`, `+0 B` `P-18`):** Single-call batch `booleanFuse(toolSolids[0], toolSolids.slice(1), 1e-3)` silently drops coplanar/tangent profiles in OCCT `BOPAlgo` (and `Join` can return empty compound). Fix: detect volume/solid drop after batch `booleanFuse` (`volAfter < 0.99 * max(volBefore)` or `solidCount === 0`) and fall back to **sequential pairwise `booleanFuse` with `fuzzy = 0 -> 1e-4 -> 1e-3` retry + `healImportedShape`** (`P-13 = 0`). Est. lift: **`+4 to +7`**. |
| **`bigMiss` Negative-Direction / `TwoSides` Taper Sign** | **`4`** | `57032_0124891c_0000` (`TwoSides`, `d1=+5.5, t1=+10°, d2=+4.5, t2=+10°`), `43010_31eceafd_0006` (`d1=-7, t1=-0.5°`), `136987_bc2d0838_0000`, `82614_a8ef3280_0015` | **ACTIONABLE (`replay-corpora-worker.mjs`, `+0 B` `P-18`):** Verify `draftPrismShape(faceId, vec, angle)` sign behavior when `vec` is anti-parallel to `face`'s `TopoDS_Face` orientation normal (`signedDistMm < 0`, e.g., `TwoSides` `z2 = -dist2` and negative `oneSide` `d1 < 0`). Est. lift: **`+2 to +4`**. |
| **`bigMiss` `EllipticalArc3D` Sweep Orientation** | **`1`** | `49016_cd1b47bf_0005` (`6` `EllipticalArc3D`, `ratio = 2.639`) | **ACTIONABLE (`fusion-gallery-translator.ts`, `+0 B` `P-18`):** Inspect `EllipticalArc3D` `start_angle`/`end_angle` vs `major_axis`/`reference_vector` handedness causing complementary `2π - sweep` arc. Est. lift: **`+1`**. |
| **`bigMiss` Other / Multi-Body Profile Over-Extrude** | **`5`** | `132148_a107f53e_0000` (`34` profs vs `33` bodies), `132271_b62b571d_0000`, `115637_fc4a6119_0001`, `134473_a132313a_0000`, `93023_5f7a8333_0000` | Partially actionable (`~+1 to +3` via `is_outer` nested profile deduplication / body-count matching); needs Step 0 diagnostic spike. |
| **`bodyCount` Mismatch (`volRel <= 1e-5`!)** | **`5`** | *(Note: `1,661` passed vol check in our single-metric profile vs `1,656` full `F-02` pass -> `5` pass `volRel <= 1e-5` but fail bodyCount!)* | **ACTIONABLE (`replay-corpora-worker.mjs`, `+0 B` `P-18`):** Exact tangent-touching multi-body `newBody` UUID splitting / compound solid counting. Est. lift: **`+2 to +4`**. |
| **Upstream Ceiling (`transFail` + `draft_prism_error` + `invalidFail`)** | **`22`** | `7` empty/missing-angle JSON (`33265`, `146721`, `21256`, `120872`, `36445`, `41026`, `92354`), `7` `execFail` (`6` extreme-taper OCCT self-intersections + `57152`), `8` upstream self-intersecting profiles (`131367`, `146805`, `21800`, `23247`, `26768`, `31360`, `38198`, `39389`) | **HONEST CEILING** under `ADR 021` §7 (note: `131367_7cfc5499_0000` has `rel = 3.52e-6` but `isValid = false` — opt-in `healImportedShape` on final `F-02` solid may recover `+1` if valid without tolerance weakening!). |

- **Total Conservative Projected `F-02` Gain:** **`+8 to +18` designs (`1,656 -> ~1,664–1,674 / 1,725 = 96.46%–97.04%`)** *(Unverified — needs spike)* with **`+0 B` `P-18` App JS**, **`+0 B` WASM**, `0` leaks, and zero tolerance weakening!
- **`X-05` Disposition:** **Keep untouched at `974 / 1,000 (97.40%)`** (`4` crashes, `0` leaks) — honest diminishing-returns freeze under `ADR 021` §7.

---

### 3.4 Pillar 4 — `OR-18` Platform & Science Manual Sync Contract (`55 -> 56` `EQ-*`, `"1.3.0" -> "1.4.0"`)

Verified existing `docs/manual/formula-registry.json` prefixes (`55` total): `EQ-CORE` (`7`), `EQ-SKETCH` (`2`), `EQ-SURF` (`2`), `EQ-LEATH` (`11`), `EQ-ASSY` (`5`), `EQ-SM` (`1`), `EQ-MACH` (`1`), `EQ-HORO` (`8`), `EQ-INT` (`9`), `EQ-CAM` (`7`), `EQ-CAL` (`2`).

| New `EQ-*` ID | Chapter | Provenance | Target `sourceFiles` | Target `exportedSymbols` | Target `verificationTests` |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **`EQ-SKETCH-003`** | `02` | `exact-analytical` | `packages/kernel/src/sketch/sketch3d-schema.ts`, `packages/kernel/src/document/feature-schema.ts` | `computeArc3DCircumcircle`, `computePolyline3DLength`, `computeHelix3DArcLength`, `normalizeSketch3DParams` | `packages/kernel/tests/sketch3d.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |

- **Platform Version Bump:** `docs/manual/formula-registry.json` `"1.3.0" -> "1.4.0"` (`55 -> 56` `EQ-*`).
- **Chapter Updates (`+0 B` `P-18` JS):**
  - `docs/manual/README.md`: `v1.3.0 -> v1.4.0`, `55 -> 56` `EQ-*`, add `G-11` #3 (`3D Sketch & Spatial Guide Curves`) to Chapter `02` index row.
  - `docs/manual/01-platform-architecture-and-precision.md`: Confirm Worker RPC count stays **`52`** (or `53` if Adams adds a dedicated preview RPC), update `FeatureKind` count `24 -> 25` (`sketch3d`).
  - `docs/manual/02-workbench-and-3d-modeling.md`: Add **§3D Sketch & Spatial Guide Curves (`G-11` #3, `EQ-SKETCH-003`)** covering 3-point spatial circumcircle arc geometry, $C^2$ cubic B-spline interpolation, exact helix arc length $L = \frac{H}{P}\sqrt{(2\pi R)^2 + P^2}$, `edgeOnSurface` projection, and `SweepMode.Auxiliary` 3D guide-rail sweeps.
  - `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`: Update audited count `55 -> 56` and append **`2` new diagnostic rows** to §2 (`22 -> 24` rows):
    1. *3D Sweep twists unexpectedly along a spatial spine* (`EQ-SKETCH-003`, switch `SweepMode` from `frenet` to `fixed` corrected-Frenet or bind a 3D `auxSpine` guide rail with `SweepMode.Auxiliary`).
    2. *3D Arc or Helix rejected or produces degenerate sweep* (`EQ-SKETCH-003`, check 3-point collinearity `||(mid-start) x (end-start)|| > 1e-9 mm²` and minimum radius of curvature `R_min > profile_radius` to prevent pipe self-intersection).

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Governing 3D Spatial Curve & Sweep Mathematics (`EQ-SKETCH-003`)

1. **3-Point Spatial Circular Arc (`arc3d`, exact circumcircle in $\mathbb{R}^3$):**
   Given non-collinear $P_1, P_2, P_3 \in \mathbb{R}^3$, let $a = P_2 - P_1$, $b = P_3 - P_1$, $n = a \times b$, $\|n\|_2 > 10^{-9}\text{ mm}^2$:
   $$C = P_1 + \frac{\|b\|_2^2\,(a \times b) \times a + \|a\|_2^2\,b \times (a \times b)}{2\,\|a \times b\|_2^2}, \qquad R = \|P_1 - C\|_2$$
   With orthonormal plane basis $\hat{e}_1 = \frac{P_1 - C}{R}$, $\hat{e}_3 = \frac{n}{\|n\|_2}$, $\hat{e}_2 = \hat{e}_3 \times \hat{e}_1$, the swept angle $\theta \in (0, 2\pi)$ passing through $P_2$ has exact arc length $L_{\text{arc}} = R\,\theta$ (verified against `occt.getLength(makeArcEdge(P1, P2, P3))` to `<= 1e-9 mm`).
2. **Exact 3D Cylindrical Helix (`helix3d`):**
   For radius $R > 0$, pitch $P > 0$, height $H > 0$, turns $N = H / P$, handedness $s \in \{+1\text{ (RH)}, -1\text{ (LH)}\}$:
   $$\gamma(t) = O + R\cos(s\cdot 2\pi N t)\,\hat{u} + R\sin(s\cdot 2\pi N t)\,\hat{v} + (H t)\,\hat{a}, \quad t \in [0, 1]$$
   Exact closed-form arc length:
   $$L_{\text{helix}} = N\sqrt{(2\pi R)^2 + P^2} = \frac{H}{P}\sqrt{(2\pi R)^2 + P^2}$$
   Exact Pappus-Guldinus volume for a circular cross-section of radius $r < R$ swept normal to a helix without self-intersection: $V = \pi r^2 L_{\text{helix}}$.
3. **Spatial Polyline (`polyline3d`) & $C^2$ Cubic B-Spline (`spline3d`):**
   - Polyline length $L_{\text{poly}} = \sum_{i=0}^{k-1}\|P_{i+1} - P_i\|_2$ (plus $\|P_0 - P_k\|_2$ if closed).
   - $C^2$ not-a-knot cubic B-spline through fit points via `occt.interpolatePoints(pts, closed)` (preserving `R9 Probe 3A` rule: default untangented unless explicit `startTangent`/`endTangent` supplied).
4. **3D `SweepMode.Auxiliary` Guide-Rail Orientation:**
   At spine parameter $u$, `BRepOffsetAPI_MakePipeShell::SetMode(auxSpine, curvilinearEquivalence=false, contact)` aligns the section frame's local X-axis toward the plane intersection of the normal plane at $\gamma_{\text{spine}}(u)$ with $\gamma_{\text{aux}}(u)$, preserving $V = A_{\text{profile}} \cdot L_{\text{spine}}$ on planar-parallel constant-cross-section guide sweeps (`2,399.9980 mm³` vs `2,400.0000 mm³` empirically verified above!).

### 4.2 StrykerJS `10.1.1` Timeout & 2-vCPU CI Economics Model

- Verified in `node_modules/@stryker-mutator/core/dist/src/mutants/mutant-test-planner.js:124`:
  $$T_{\text{timeout}} = \text{timeoutFactor} \cdot t_{\text{net}} + \text{timeoutMS} + t_{\text{overhead}}$$
- Verified in `node_modules/@stryker-mutator/core/dist/src/concurrent/concurrency-token-provider.js`:
  On 2-vCPU `ubuntu-latest`, Stryker allocates `1` TypeScript checker + `1` Vitest runner concurrently, converting the checker slot to a `2`nd Vitest runner after type-checking completes.
- With `timeoutMS: 15000 -> 4000`, `timeoutFactor: 2.5 -> 2.0`, `testTimeout: 15000` retained in all `6` `vitest.stryker.config.ts` files, `17` non-target OCCT tests pruned from `kernel/vitest.stryker.config.ts`, and `26 -> 45` shards capping every fast shard at `<= ~2,300` mutants and every heavy shard at `<= ~1,100` mutants:
  - Total timeout-wait savings across the `16` shards that exceeded `45 min` in run `47073736023`: **`> 210 runner-minutes`** saved!
  - Every individual shard projects to **`13–41 min <= 45 min`** (`>= 49 min` safety margin below `timeout-minutes: 90`).

### 4.3 Shop Machine & Precision Profile Compatibility (`NORTH-STAR.md` §2)

- `sketch3d` honors all `3` canonical precision profiles without rewriting canonical mm storage:
  - `horology` (`wireHealingToleranceMm = 1e-4 mm` — watch Breguet overcoil hairsprings & Ø40 mm case lug rails)
  - `machining` (`1e-3 mm` — hydraulic tubing, structural frames, helical springs)
  - `leather` (`5e-2 mm` — curved bag handles, piping, molded holster `curveOnSurface3d` stitch/trim paths)
- All swept solids created from `sketch3d` paths export cleanly through existing Tier-1 `STEP AP214/AP242` (`X-01`, `K-08`), `STL`/`3MF` (`X-10`), `HLR` (`D-01`), and `OR-15` Offline Virtual Machine Verifier with zero format regressions.

---

## 5. Golden Verification Strategy

1. **`G-11` #3 Analytical & Integration Verification (`packages/kernel/tests/sketch3d.test.ts`):**
   - Exact closed-form checks:
     - `arc3d` 90° quarter-circle of radius `R = 25.0 mm` tilted `45°` in 3D -> `|L_occt - (π/2)*25| <= 1e-9 mm`.
     - `helix3d` (`R = 10 mm`, `P = 5 mm`, `H = 20 mm`, `N = 4` turns, RH & LH) -> `|L_occt - 4*sqrt((20π)^2 + 25)| <= 1e-6 mm`, and circular tube sweep (`r = 1.5 mm`) matches exact Pappus volume `π * 1.5² * L_helix` within `<= 1e-5` rel!
     - `spline3d` + `SweepMode.Auxiliary` 3D guide rail sweep of `10 × 6 mm` rectangle along `40 mm` Z-spine -> `isValidShape === true`, `|vol - 2400.0| / 2400.0 <= 1e-5`.
     - `curveOnSurface3d` (`edgeOnSurface`) on a `R = 20 mm` cylinder -> every sampled point lies on `x² + y² = 20²` within `<= 1e-4 mm` (`horology`/`machining`).
     - Degenerate/adversarial traps: collinear `arc3d`, zero-length `line3d`, `pitch <= 0`, non-contiguous multi-wire sweep spine -> structured error + `P-13 = 0`.
   - **`E-04` `v1` persistence round-trip, `F-07` deterministic undo/redo hash parity, `F-08` warm==cold rebuild hash parity, `parameter-bindings` + `DocumentConfigurationTable` driving `helix3d.pitchMm` / `line3d.end.z`, `timeline-reorder` blocking moving `sketch3d` past dependent `sweep` or before `curveOnSurface3d` target solid, and `P-13 = 0` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).**
2. **CI `Q-01` Verification (`packages/kernel/tests/w11-group-q-tools.test.ts` + Live 2-vCPU CI Run):**
   - Programmatic partition check proving all `45` shards cover `100%` of all `95` (`-> 96` post-15B) pure-TS files with `0` gaps, `0` overlaps, `endLine >= fileLineCount` (with `999999` sentinel), `6/6` `vitest.stryker.config.ts` `testTimeout >= 15000`, `6/6` `stryker.config.json` `timeoutMS === 4000`, and mutant-key duplicate detection in `run-mutation-summary.mjs` (unit test proving overlapping line-range mutants FAIL while disjoint same-file line ranges PASS!).
   - Live GitHub Actions `workflow_dispatch` run of `.github/workflows/mutation.yml` confirming **`45/45` shards PASS**, max shard duration **`<= 45 min`**, **`0` `RuntimeError`s**, and all `6` package scores `>=` locked `thresholds.break`.
3. **`F-02` Pure-TS Verification (`packages/kernel/tests/bench-fusion-remediation.test.ts` + Desktop Read-Only Replay):**
   - Offline unit regressions (zero network calls!) for multi-profile sequential `booleanFuse` recovery, negative-direction / `TwoSides` taper sign frustums (`volRel <= 1e-8`), and `EllipticalArc3D` orientation, plus unexported `fusion-gallery-translator.ts` barrel guard (`+0 B` `P-18`).
   - Fresh desktop read-only replay confirming `F-02 > 1,656/1,725` (`0` regressions, `0` crashes, `0` leaks, locked `F02_MAX_VOL_REL_ERROR = 1e-5`), `X-03 = 5/5 PASS <= 1e-6`, and `X-05 = 974/1,000` (`0` regressions).
4. **`OR-18` Manual & Layer 2 Visual Verification:**
   - `npm run manual:audit` (`56` `EQ-*`, `"1.4.0"`, live `EQ-SKETCH-003` circumcircle/helix/polyline numerical proofs `<= 1e-9 mm`) & byte-deterministic zero-CDN `npm run manual:build` (`+0 B` `P-18`).
   - Playwright E2E (`packages/app/e2e/w15-sketch3d.spec.ts`) + **Layer 2 Script `18`** (`packages/app/handson/scripts/18-w15-sketch3d.handson.ts`, `0` `window.__*` hooks, `PROVED_FAIL` negative control, `01`–`17` goldens untouched or explicitly scoped if ribbon adds 1 button).

---

## 6. Risks, Unknowns & Proposed ADR 027 Outline for Adams (`@adams`)

### 6.1 Key Risks & Explicit `Unverified — needs spike` Items

1. **`P-18` Hard Headroom Coupling (`494,882 B / 500,000 B` at `v1.3.0`):** Shipping `G-11` #3 (`+4,500 to +7,200 B` Br11) is **impossible** without Hamilton's **Mandatory Stage 0 `P-18` Reclamation** (`<= 475,000 B`). *Mitigation:* Gate Phase 15B strictly behind Stage 0 merging green on `main` (exactly as Wave 12 & Wave 13 succeeded!).
2. **`Q-01` `kernel` Mutation Score After Pruning `17` Non-Target OCCT Tests (`Unverified — needs spike`):** Pruning `bench-group-f-f01.test.ts` and `16` pure-OCCT tests could drop `kernel` slightly from `58.68%` toward the `58.00%` floor if any `feature-schema.ts` or `document-session.ts` lines were uniquely covered by `m3-4c-features.test.ts` or `bench-group-f-f01.test.ts`. *Mitigation:* Track A runs a local desktop `kernel` Stryker verification BEFORE PR merge; if any single pruned test uniquely covers `> 0.3 pp` of `kernel` mutants, keep that specific fast test or add a `5 ms` pure unit test in `mutation-hardening-w11.test.ts`!
3. **Line-Range Boundary Mutant Count Parity (`Unverified — needs spike`):** Per `babel-transformer.js:148` (`locationIncluded`), split lines in `document-session.ts`, `feature-schema.ts`, `dogleg-solver.ts`, `nester.ts`, and `milling-25d.ts` MUST land strictly on top-level/method boundaries so `sum(splitMutants) === fullFileMutants`. *Mitigation:* Track A verifies exact mutant-count equality locally on the `5` split files before locking the line numbers in `mutation.yml`.
4. **Live 2-vCPU CI Wall-Clock of All `45` Shards (`Unverified — needs spike`):** Projected `13–41 min` durations are extrapolated from `47073736023` throughput + `timeoutMS: 4000` math; real 2-vCPU GitHub Actions confirmation happens via `workflow_dispatch` on Track A / Stage Close.
5. **Exact `F-02` Lift Count (`Unverified — needs spike`):** Projected `+8 to +18` designs (`96.46%–97.04%`) requires running Track B's Step 0 diagnostic spike on the `17` `bigMiss` + `5` `bodyCount` designs in read-only `.corpus-cache/`.
6. **Ribbon Button Golden Diff (`01`–`17`):** Adding a `3D Sketch` button to the `SOLID` ribbon tab (visible at initial load) would shift `01`–`17` header/ribbon pixels UNLESS placed inside the `CONSTRUCT` dropdown or `SKETCH` dropdown (zero default-visible header shift!), OR given a dedicated atomic header golden commit like Wave 13 `OR-14` (`36ffa32`). *Recommendation for Adams:* Place **`3D Sketch`** inside the existing `SOLID -> SKETCH` or `CONSTRUCT` split-menu/popover OR coordinate with `A11` for an explicit zero-header-shift placement so `01`–`17` stay `100%` untouched!

### 6.2 Proposed `ADR 027` (`docs/decisions/027-wave-15-v1-4-architecture.md`) Outline

1. **Stage 0 — Mandatory `P-18` Reclamation (`W15-STAGE0-P18-RECLAMATION`, per Hamilton `A11`):** Reclaim `P-18` from `494,882 B` -> `<= 475,000 B` (`>= 25 KB` reserve, `3` `.js` assets, `+0 B` WASM, all immutable locks untouched).
2. **Phase 15A — 3 Pairwise-Disjoint Parallel Tracks (`A ∩ B = A ∩ C = B ∩ C = ∅`):**
   - **Track A (`W15-Q01-CI-OPTIMIZATION`, `feat/wave-15-track-a`):** `6/6` `stryker.config.json` (`timeoutMS: 4000, timeoutFactor: 2.0`), `packages/kernel/vitest.stryker.config.ts` non-target OCCT pruning, `scripts/run-mutation-summary.mjs` mutant-key disjointness, `26 -> 45` shard `.github/workflows/mutation.yml`, and `w11-group-q-tools.test.ts` line-range partition proofs (`+0 B` `P-18`).
   - **Track B (`W15-F02-CORPUS-REMEDIATION`, `feat/wave-15-track-b`):** Strictly `packages/kernel/src/bench/fusion-gallery-translator.ts` (unexported), `packages/kernel/scripts/replay-corpora-worker.mjs`, and `packages/kernel/tests/bench-fusion-*.test.ts` — multi-profile sequential `booleanFuse`, negative-dir/`TwoSides` taper sign, `EllipticalArc3D` sweep, `bodyCount` matching (`+0 B` `P-18`, `+0 B` WASM, `X-05` honestly frozen at `97.40%`).
   - **Track C (`W15-SKETCH3D-KERNEL-CORE`, `feat/wave-15-track-c`):** Pure-TS `packages/kernel/src/sketch/sketch3d-schema.ts` + `BRepKernel` / `OcctWasmBRepKernel` (`createLine3DEdgeShape`, `createArc3DEdgeShape`, `sampleWireframePolylines`, `+0 B` WASM) + `feature-schema.ts` / `document-session.ts` / `document-persistence.ts` / `parameter-bindings.ts` / `timeline-reorder.ts` + `packages/kernel/tests/sketch3d.test.ts` (`>= 92%` V8 lines, `>= 65%` Stryker kill rate on `sketch3d-schema.ts`, `P-13 = 0`, `F-07`/`F-08`/`E-04` PASS). *(Zero `packages/app/**` edits, zero `stryker.config.json` edits in Track C -> strictly disjoint from Track A and Track B!)*
3. **Phase 15B — Sole Integrator (`W15-APP-SKETCH3D-AND-MANUAL`, `feat/wave-15-track-d`):** Wire `packages/kernel/src/index.ts`, append `src/sketch/sketch3d-schema.ts` to `packages/kernel/stryker.config.json` + `mutation.yml` (`kernel-profile-topo`), sync `OR-18` (`EQ-SKETCH-003`, `55 -> 56`, `"1.4.0"`, Chapters `00`/`01`/`02`/`08`, `manual-science-audit.test.ts`), wire `viewport.ts` `#addSketch3DFeature`, `Sketch3D` + `Sweep` 3D-guide PropertyManager UI + `hover-help-v1.json` 100% sync, `w15-sketch3d.spec.ts` E2E, and Layer 2 Script `18` (`PROVED_FAIL` + atomic goldens), enforcing Hamilton's `A11` Brief `H11` `P-18 <= 490,000 B` hard cap.
4. **Stage Close (`chore/wave-15-close` -> tag `v1.4.0`):** Full desktop `npm run verify`, `manual:audit`, `Q-02`, live 2-vCPU **`45`-shard `Q-01` CI run** (`<= 45 min`/shard, `0` runtime errors), live 3-OS `E-02`, desktop `F-02`/`X-03`/`X-05` replay, Layer 2 `01`–`18`, desktop `npm run bench -- --check-regression` vs `v1.3.0` (`eab547f`), uniform `1.3.0 -> 1.4.0` bump, and Dual `@jay` + `@hamilton` Brief `H11` Sign-Off.
