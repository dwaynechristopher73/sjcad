# R11 — Wave 8 Architecture Research: `M7.2` 3+2 / 4 / 5-Axis Simultaneous CAM & Tri-Dexel Collision (`C-04`, `C-08`), `M7.3` Modular 8-Dialect Post-Processors & Back-Plot (`C-07`, `OR-08`), and `W8-UI` Multi-Axis CAM Workbench (`@sjcad/app`)

- **Author:** Benjamin Franklin (`@franklin-researcher`, SJ Cad Principal CAD/CAM Researcher)
- **Status:** Wave 8 Planning Research Specification (Authoritative Input to Hamilton `A4` Bundle/Hardware Cross-Check & Adams `ADR 018` / `WAVE-8-MANIFEST.md`)
- **Branch / Base:** `docs/plan-wave-8` (off clean `main` `2320aba` — Wave 7 `100%` complete green: Milestone 6 `100%` + `M7.1` CAM Core merged, `94/112` scorecard `94/94 PASS`, `658/658` Vitest, `54/54` Layer 2 `01`–`11`, `P-18 = 463,418 B / 500,000 B` across strictly `3` `.js` assets)
- **Verified Runtimes:** `occt-wasm@5.18.6-sjcad.1` (custom `wasm32` pthreads build, `4,620,162 B`, ADR `014`), `clipper2-ts@2.0.1-19`, Node `v26.13.1` — **all numeric claims empirically verified via live read-only Probes 1–4 (`0` tracked files modified, `P-13 = 0`)**
- **Aligned With:** `docs/architecture/NORTH-STAR.md` *(100% immutable)*, `docs/architecture/OWNER-INPUTS.md` (§2, §4, §7 `OR-08`), `docs/research/R4-manufacturing-and-cam.md`, `docs/research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md`, `docs/prompts/INBOX.md`, ADRs `008`, `009`, `011`, `012`, `013`, `014`, `017`

---

## 1. Executive Recommendation

1. **Zero WASM Rebuild & Zero New `BRepKernel` Methods:**
   - Live audit of `packages/kernel/src/port/brep-kernel.ts` (lines `764–1036`) and live **Probes 1A–1C** confirm **`0` new `BRepKernel` methods and `0` WASM rebuilds** are required to close Milestone 7 (`M7.2`, `M7.3`, `W8-UI`). Existing `createBox`, `createCylinder`, `createCone`, `rotateShape`, `translateShape`, `booleanFuse`, `createInterpolatedCurveShape`, `createWireFromEdgesShape`, `loftWiresShape(..., { isSolid: true, ruled: true })`, `getFaceDescriptors`, `getFaceSurfaceData`, `getFaceUvBounds`, `getFacePointOnSurface`, `getFaceSurfaceNormal`, `projectPointOnFace`, `tessellate`, `isValidShape`, and `getShapeMaxTolerances` cover 100% of 5-axis simultaneous toolpathing, NAS 979 composite cone frustum construction, and clean-room ISO 10791-7 Annex A S-piece construction at machine-epsilon accuracy (`7.11e-15 mm` ruling straightness, `1.43e-14 mm` projection error, `P-13 = 0`).

2. **Mandatory Pre-Wave 8 Seam Prep PR (`chore/wave-8-seam-prep`) Guaranteeing `A ∩ B = A ∩ C = B ∩ C = ∅`:**
   Before Wave 8 builder worktrees branch, `@coordinator` lands one bounded Seam Prep PR containing strictly:
   1. **Additive Multi-Axis `CamProgram` IR Seam (`packages/cam/src/ir/cam-ir.ts`, `packages/cam/src/library/tool-library.ts`, `packages/cam/src/sim/zmap-simulator.ts`):** Add `CamMachineRotaryTopology`, `CamMachineKinematicsConfig` (optional on `CamSetupSpec`), `'4-axis-indexed' | '3plus2-positional' | '5-axis-swarf' | '5-axis-surface'` to `CamStrategyKind`, widen `CamOperationResult.axisTier` to `CamAxisTier`, add optional `maxAxisStepDeg` to `CamOperationResult`, add additive `ToolpathMove` variants (`'workplane'`, `'rtcp'`, `'feed-mode'`), add optional `toolAxis`, `aDeg`, `bDeg`, `inverseTimeFeedPerMin` fields to existing `'rapid'`/`'linear'` moves (preserving existing `cAxisDeg`!), add 4 structured `CamValidationErrorCode` values (`UNSUPPORTED_DIALECT_FEATURE`, `KINEMATICS_LIMIT_EXCEEDED`, `TRIDEXEL_MEMORY_LIMIT_EXCEEDED`, `POST_BACKPLOT_MISMATCH`), and extend exhaustive switches in `computeToolpathMetrics()` and `ZMapSimulator.simulateMoves()`.
   2. **INBOX `@hamilton` #23 Resolution (`packages/cam/src/toolpaths/milling-25d.ts`):** Add multi-region helical entries for separated sub-regions behind large blocking islands in `generate2DAdaptiveToolpath()` (~50 LOC + targeted test), raising blocking-island pocket clearance from measured **`36.4%` to `> 90%`** while keeping `0` Z-Map gouges and `C-06 <= target + 2°`. Landing this in Seam Prep keeps Track A (`M7.2`) 100% strictly additive (`0` edits to `M7.1` files).
   3. **Acyclic Workspace Dependency & `P-18` Headroom Seam (`packages/app/package.json`, `package-lock.json`, plus any verified `P-18` Lever `1H-d` reclamation locked by Hamilton `A4`):** Add `"@sjcad/cam": "*"` to `packages/app/package.json` (acyclic DAG: `@sjcad/kernel <- @sjcad/interchange <- @sjcad/cam <- @sjcad/app`; `boundaries.test.ts` stays `5/5`, Single-Side Worker Guard in `m4-studio-and-heatmap.test.ts` already restricts `@sjcad/cam` exclusively to `cad.worker.ts`) and run `npm install --package-lock-only`.

3. **Four High-Leverage Empirical Findings from Probes 1–4 (Preventing Wave 8 Failures):**
   - **Finding 1 — Mandatory `4`-Decimal Rotary Formatting (`0.0001°`) for `C-07 <= 1e-3 mm` (Probe 2B):** Across 500 generic upper-hemisphere directions on all 4 rotary topologies (`ac-trunnion`, `bc-trunnion`, `bc-head-table`, `ab-head-head`), standard **`3`-decimal rotary output (`0.001°`)** causes non-TCPC forward-kinematic tip error of **`1.53e-3 – 1.90e-3 mm`** at `150 mm` pivot length — **FAILING `C-07 <= 1e-3 mm`!** Switching rotary word formatting to **`4` decimal places (`0.0001°`)** (alongside `4` decimal places `0.0001 mm` for `X/Y/Z`) cuts axis error to **`5.54e-5 – 6.89e-5 deg`** (`14.5×` under `1e-3 deg`) and non-TCPC tip error to **`2.32e-4 – 2.67e-4 mm`** (`3.7×` under `1e-3 mm`) across all 4 topologies.
   - **Finding 2 — Dual-Branch Signed-Tilt Pole Avoidance (Probe 2):** Crossing near the `Z`-axis pole (`[-0.05, 0.001, 1] -> [+0.05, 0.001, 1]`) causes naive `A >= 0` IK to swing **`|ΔC| = 177.71°`**, whereas evaluating both kinematic branches `(A, C)` and `(-A, C ± 180°)` within machine travel limits cuts the step to **`|ΔC| = 2.29°, |ΔA| = 5.73°`** (`FK err = 8.54e-7 deg`), cleanly subdivisible to `<= 1.0°/move`.
   - **Finding 3 — Inline 2-Span `Float32Array` Tri-Dexel Memory & Speed (Probe 3):** Representing orthogonal `X/Y/Z` dexel rays as a flat inline 2-span buffer (`Float32Array(totalRays * 4)` + `Uint8Array` span counts + sparse overflow `Map<rayIdx, number[]>`) consumes only **`1.31 MiB` (`@ 0.5 mm`, `81,003` rays)** and **`5.22 MiB` (`@ 0.25 mm`, `322,003` rays)** on `100×100×50 mm` stock and sweeps 200 tilted 5-axis cutter moves in **`2.7 – 4.3 ms`** — comfortably inside `<= 64 MiB` auto / `<= 128 MiB` hard memory caps.
   - **Finding 4 — Strict `01`–`11` Golden Byte-Identity (`top: 280px`) & Monolith Ban:** Live inspection of `packages/app/src/styles.css:3532–3539` shows `.ribbon-group-horology-overflow` at `left: 1120px; top: 184px; height: 60px;` (`184..244px`). Placing `.ribbon-group-cam-overflow` at **`left: 1120px; top: 280px; height: 60px; border-right: none; padding-right: 0;`** sits `36 px` below horology's scroll window and never widens `scrollWidth` past `assembly-overflow` (`left: 1320px`), guaranteeing **`0.0000%` drift on all `54/54` goldens `01`–`11`**. Equally critical for `P-18 <= 500,000 B`: isolate NAS 979 / ISO 10791-7 benchmark fixture builders into `packages/cam/src/benchmarks/multiaxis-benchmarks.ts` and **explicitly BAN importing it into `cad.worker.ts`**!

4. **Wave 8 Clean 3-Track Parallel Decomposition (`A ∩ B = A ∩ C = B ∩ C = ∅`):**
   - **Track A (`M7.2-MULTIAXIS-CAM` — `@sjcad/cam`, headless, `+0 B` App JS):** New `packages/cam/src/{kinematics,multiaxis,sim/tridexel*,benchmarks}/**` + `packages/cam/tests/m7-2-*.test.ts` closing **`C-01` (4/5-axis)**, **`C-04`** (NAS 979 & ISO 10791-7 S-piece virtual cut), and **`C-08`** (Tri-Dexel + BVH holder/shank/fixture `100%` seeded catch).
   - **Track B (`M7.3-POST-PROCESSORS` — `@sjcad/cam`, headless, `+0 B` App JS):** New `packages/cam/src/posts/**` + `packages/cam/tests/m7-3-*.test.ts` implementing the 8 table-driven pure-function `PostProcessor` dialects in **strict `OR-08` priority order** (Haas NGC & LinuxCNC/PathPilot first, then GRBL, Mach3/4, Fanuc, Siemens Sinumerik, Heidenhain TNC, and zero-duplication HPGL/PLT bridge) + independent forward-kinematic back-plot verifier closing **`C-07`**.
   - **Track C (`W8-UI-CAM` — `@sjcad/app` & `docs/handson/**`, sole UI track):** Consumes **already-merged `M7.1` APIs** (plus Pre-Wave 8 IR seams; with optional Wave 8 Close wiring of `M7.2`/`M7.3` OR strictly decoupled worker RPCs — see §3.5 & §6.2 for zero-coupling Track C architecture!) inside `cad.worker.ts` (enforcing Single-Side Worker Guard & monolith ban), ships hidden-by-default 3-tab `CamPanel` (`Setup & Toolpaths`, `Sim & Collision`, `Post & Back-Plot`), lean `cam-overlay.ts` (`LineSegments` + `<= 256×256` Z-Map/Tri-Dexel preview `BufferGeometry`), and 4-step Layer 2 Script `12-w8-cam-workbench.handson.ts`.

---

## 2. Candidate Evaluation Matrix

### 2.1 Multi-Axis `CamProgram` IR Representation (`packages/cam/src/ir/cam-ir.ts`)

| Candidate | `M7.1` Backward Compatibility | Track `A ∩ B = ∅` Decoupling | `P-18` Brotli Footprint | Controller / Back-Plot Fidelity | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Additive `ToolpathMove` extensions (`workplane`, `rtcp`, `feed-mode` + optional `toolAxis`/`aDeg`/`bDeg`/`inverseTimeFeedPerMin` on `rapid`/`linear`)** | **100% compatible** (keeps `cAxisDeg`, `ZMapSimulator`, all `M7.1` tests intact) | **Exact** (locked once in Pre-Wave 8 Seam Prep) | **Minimal** (`~+450 B` raw TS) | **Exact** (`XYZ+IJK` + optional pre-solved `A/B/C` + `G93` feed) | **RECOMMENDED** |
| Separate `MultiAxisProgram` parallel IR type | Breaks unified program assembly (`assembleCamProgram`) | Duplicates post-processor entrypoints | `+2–3 KB` duplicated code | High drift risk between 3-axis and 5-axis ops | **Rejected** |
| Embed raw controller G-code strings inside `ToolpathMove` | Violates `OR-08` non-lock-in & ADR `008` | Breaks controller independence | Bloats IR | Fails multi-dialect `C-07` | **Rejected** |

### 2.2 5-Axis Volumetric Stock & Holder/Fixture Collision Architecture (`C-04`, `C-08`)

| Candidate | Peak RAM (`100×100×50 mm` @ `0.25–0.5 mm`) | Undercut / 5-Axis Support | Holder / Shank / Fixture Catch (`C-08`) | `P-18` Bundle Cost | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Inline 2-Span `Float32Array` Tri-Dexel + Sparse Overflow Map + Flat SoA BVH Swept-Frustum/Capsule Collision** | **`1.31 MiB` (`0.5 mm`) / `5.22 MiB` (`0.25 mm`)** (hard cap `<= 64 MiB` auto / `<= 128 MiB` opt-in) | **Full** (exact X, Y, Z orthogonal spans) | **`100%`** exact flute/shank/stepped-holder vs part BVH + `CamFixtureKeepOutBox[]` + table | **`~4.5–5.5 KB`** Brotli (zero WASM deps) | **RECOMMENDED** |
| Dense 3D Voxel / SDF Grid (`400×400×200`) | `128 MiB` per scalar grid (`> 512 MiB` @ `0.15 mm`) | Yes | Approximate (voxel quantization misses sub-pitch shank grazes) | Similar | **Rejected** (RAM wall & poor thin-wall accuracy) |
| B-Rep Boolean Swept-Volume Subtraction in OCCT WASM | High WASM heap churn | Exact | Slow (`~150–400 ms/move` -> minutes per 5-axis pass, CI timeout kill) | `+0 B` | **Rejected** (violates interactive & CI runtime budgets) |
| Z-Map Only (`M7.1`) | `<= 64 MiB` | **No** (single Z height per XY cannot represent overhangs/side-walls) | Cannot detect undercut side-wall or tilted fixture strikes | `+0 B` | **Insufficient for `M7.2`** (keep for 2.5D/3-axis) |

### 2.3 Modular 8-Dialect Post-Processor Architecture (`M7.3`, `C-07`, `OR-08`)

| Candidate | `OR-08` Owner-First Ordering | `P-18` Brotli Efficiency | `K-08` Determinism & Zero Duplication | `C-07` Back-Plot Coverage | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Shared Compact G-Code Core Engine (`gcode-core.ts`) + Table-Driven Dialect Descriptors (Haas NGC & LinuxCNC/PathPilot first, then GRBL, Mach3/4, Fanuc, Siemens, Heidenhain) + Thin `@sjcad/interchange` HPGL Bridge** | **Strict** (Haas & LinuxCNC verified first, tagged `reference-default` / `TODO-OWNER`) | **Compact** (`~5–7 KB` Brotli total for all 8 dialects!) | **100%** (shared formatter, modal state tracker, safe retract sequencing, zero HPGL duplication) | **All 8 dialects** via independent parser + FK verifier | **RECOMMENDED** |
| 8 monolithic copy-pasted post-processor files | Yes | **Bloated** (`~16–22 KB` Brotli — threatens `P-18 <= 500,000 B`!) | High divergence & bug risk across dialects | Harder to maintain | **Rejected** |
| External JS post-processor library (e.g., Autodesk CPS runtime) | Proprietary / incompatible license | Huge runtime | Non-headless / license conflict | N/A | **Rejected** |

### 2.4 `W8-UI` Ribbon Placement & Viewport Overlay Architecture (`packages/app`)

| Candidate | `01`–`11` `54/54` Golden Diff | `P-17 = 0` Main-Thread Budget | `P-18 <= 500,000 B` Budget | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **`.ribbon-group-cam-overflow { position: absolute; left: 1120px; top: 280px; height: 60px; }` inside `ribbon-panel-inspect` + Hidden-by-Default 3-Tab `CamPanel` (`panel-helpers.ts`) + `THREE.LineSegments` / `BufferGeometry` `cam-overlay.ts` via Worker `Transferable` `Float32Array`** | **`0.0000%` byte-identical** (`36 px` below `horology-overflow` `184..244px`) | **`0` long tasks** (all CAM/Sim/Post runs off-thread in `cad.worker.ts`) | **Minimal** (`~+4.5–5.5 KB` `index` JS) | **RECOMMENDED** |
| Add a new top-level `CAM` ribbon tab | **FAILS** — changes header tabs pixel layout across all `54/54` goldens! | Same | Same | **Rejected** |
| Render each toolpath move as separate `THREE.Line` / `CylinderGeometry` meshes | Same | **FAILS `P-17`** (thousands of draw calls stall WebGL!) | Bloats Three.js imports | **Rejected** |

---

## 3. Exact Headless Kernel & Data Contracts

All contracts below live in `@sjcad/cam` (100% DOM/Three.js/WebGL/`occt-wasm`-free, `"lib": ["ES2023", "ESNext.Disposable"]`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`). Canonical units: **IEEE-754 double-precision millimeters (`mm`)**, Z-up right-handed; angles in **degrees** when suffixed `Deg` (matching CNC rotary axes `A/B/C` and `ToolpathMove.cAxisDeg`) and **radians** when suffixed `Rad`.

### 3.1 Pre-Wave 8 Seam Prep — Additive Extensions to `packages/cam/src/ir/cam-ir.ts` & `tool-library.ts`

```ts
// packages/cam/src/library/tool-library.ts (additive CamValidationErrorCode members)
export type CamValidationErrorCode =
  | 'INVALID_TOOL_GEOMETRY'
  | 'INVALID_STEP_PARAMETER'
  | 'INVALID_WCS_FRAME'
  | 'INVALID_STOCK'
  | 'EMPTY_OFFSET_COLLAPSE'
  | 'ZMAP_MEMORY_LIMIT_EXCEEDED'
  | 'INVALID_OPERATION'
  | 'INVALID_SURFACE'
  // Wave 8 Seam Prep additions:
  | 'UNSUPPORTED_DIALECT_FEATURE'
  | 'KINEMATICS_LIMIT_EXCEEDED'
  | 'TRIDEXEL_MEMORY_LIMIT_EXCEEDED'
  | 'POST_BACKPLOT_MISMATCH';

// packages/cam/src/ir/cam-ir.ts (100% additive multi-axis IR seam)
export type CamAxisTier =
  | '2.5-axis'
  | '3-axis'
  | '4-axis-indexed'
  | '5-axis-simultaneous';

export type CamMachineRotaryTopology =
  | '3-axis'
  | '4-axis-a'
  | '4-axis-b'
  | '4-axis-c'
  | '5-axis-ac-trunnion'
  | '5-axis-bc-trunnion'
  | '5-axis-bc-head-table'
  | '5-axis-ab-head-head';

export type CamRotaryAxisName = 'A' | 'B' | 'C';

export interface CamMachineKinematicsConfig {
  readonly topology: CamMachineRotaryTopology;
  readonly primaryAxis?: CamRotaryAxisName | undefined;
  readonly secondaryAxis?: CamRotaryAxisName | undefined;
  /** Inclusive travel limits `[minDeg, maxDeg]` for primary tilt/rotary axis (e.g. `[-110, 110]` on trunnion). */
  readonly primaryLimitsDeg?: readonly [number, number] | undefined;
  /** Inclusive travel limits `[minDeg, maxDeg]` for secondary rotary axis (undefined = continuous unwrapped). */
  readonly secondaryLimitsDeg?: readonly [number, number] | undefined;
  /** Distance from rotary pivot center to tool gauge line / tip in mm (used for non-TCPC pre-transform & FK). */
  readonly pivotToGaugeLengthMm?: number | undefined;
  /** Pivot center offset relative to setup WCS origin in mm (default `[0, 0, 0]`). */
  readonly pivotOffsetMm?: Vec3 | undefined;
  readonly maxRapidMmPerMin: number;
  /** Max allowed rotary/tool-axis angular change per move in degrees (default `1.0`, `C-04`). */
  readonly maxAxisStepDeg: number;
  readonly supportsTcpc: boolean;
  readonly supportsTiltedWorkPlane: boolean;
  readonly supportsInverseTimeFeed: boolean;
  readonly supportsArcPlanes: boolean;
  readonly sourceTag: CamSourceTag;
}

/** Optional `kinematics` field added to existing `CamSetupSpec` (100% backward compatible). */
export interface CamSetupSpec {
  // ... existing M7.1 fields unchanged ...
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
}

/** Extended `CamStrategyKind` (adds 4 Wave 8 M7.2 strategies). */
export type CamStrategyKind =
  | '2d-contour' | '2d-face' | '2d-pocket' | '2d-adaptive' | '2d-slot' | '2d-chamfer' | '2d-engrave'
  | 'drill' | 'tap' | 'bore' | 'thread-mill' | 'drag-knife' | 'tangential-knife' | 'laser-cut'
  | '3d-parallel' | '3d-waterline' | '3d-scallop' | '3d-pencil' | '3d-rest'
  // Wave 8 M7.2 additions:
  | '4-axis-indexed'
  | '3plus2-positional'
  | '5-axis-swarf'
  | '5-axis-surface';

/** Pre-solved rotary coordinates attached optionally to indexed/simultaneous IR moves. */
export interface CamRotaryAnglesDeg {
  readonly aDeg?: number | undefined;
  readonly bDeg?: number | undefined;
  readonly cDeg?: number | undefined;
}

/** Additive `ToolpathMove` variants & optional multi-axis fields on existing `rapid`/`linear`. */
export type ToolpathMove =
  // ... existing 'comment' | 'wcs' | 'tool-change' | 'spindle' | 'coolant' | 'arc-cw' | 'arc-ccw' | 'drill-cycle' unchanged ...
  | {
      readonly kind: 'workplane';
      readonly mode: 'activate' | 'cancel';
      readonly originMm: Vec3;
      readonly xAxis: Vec3;
      readonly yAxis: Vec3;
      readonly zAxis: Vec3;
      /** Intrinsic Z-Y-Z Euler angles `[I, J, K]` in degrees for Fanuc/Haas `G68.2`. */
      readonly eulerZYZDeg?: readonly [number, number, number] | undefined;
      /** Spatial X-Y-Z angles `[SPA, SPB, SPC]` in degrees for Heidenhain `PLANE SPATIAL` / Siemens `CYCLE800`. */
      readonly eulerXYZDeg?: readonly [number, number, number] | undefined;
      readonly rotaryDeg?: CamRotaryAnglesDeg | undefined;
    }
  | {
      readonly kind: 'rtcp';
      readonly enabled: boolean;
      readonly lengthOffsetRegister?: number | undefined;
    }
  | {
      readonly kind: 'feed-mode';
      readonly mode: 'units-per-min' | 'inverse-time';
    }
  | {
      readonly kind: 'rapid';
      readonly target: Vec3;
      /** Unit tool-axis vector `[i, j, k]` pointing from tool tip toward spindle nose (default `[0, 0, 1]`). */
      readonly toolAxis?: Vec3 | undefined;
      readonly aDeg?: number | undefined;
      readonly bDeg?: number | undefined;
      readonly cAxisDeg?: number | undefined;
    }
  | {
      readonly kind: 'linear';
      readonly target: Vec3;
      readonly feedMmPerMin: number;
      readonly role: LinearMoveRole;
      readonly toolAxis?: Vec3 | undefined;
      readonly aDeg?: number | undefined;
      readonly bDeg?: number | undefined;
      readonly cAxisDeg?: number | undefined;
      /** Inverse-time feed rate (`1/min` = `feedMmPerMin / segmentLengthMm`) for `G93` moves. */
      readonly inverseTimeFeedPerMin?: number | undefined;
    };
```

- **Undo/Redo & Serialization Contract (`NORTH-STAR.md` §4.3):** All `CamSetupSpec`, `CamMachineKinematicsConfig`, `CamToolDefinition`, operation parameter presets, and `PostProcessOptions` are pure JSON-serializable immutable values (no closures, no class instances, no WASM handles). Derived `CamProgram`s, Tri-Dexel/Z-Map snapshots, and posted machine code strings are pure deterministic computations cached by parameter signature and never mutate undo history.

### 3.2 `M7.2` Headless Multi-Axis Kinematics, 5-Axis Toolpaths & Tri-Dexel Collision Contracts (Track A)

New files strictly under `packages/cam/src/{kinematics,multiaxis,sim,benchmarks}/**`:

1. **`packages/cam/src/kinematics/multiaxis-kinematics.ts`:**
   ```ts
   export interface SolvedRotaryPose {
     readonly aDeg?: number | undefined;
     readonly bDeg?: number | undefined;
     readonly cDeg?: number | undefined;
     /** Machine XYZ coordinates (equal to `tipWcs` when `tcpcEnabled`, else pivot-compensated). */
     readonly machineXyzMm: Vec3;
     /** Reconstructed unit tool-axis vector in part WCS (for round-trip self-check). */
     readonly verifiedToolAxis: Vec3;
     readonly branchIndex: 0 | 1;
     readonly nearSingularity: boolean;
   }

   export interface TiltedWorkplaneDecomposition {
     readonly originMm: Vec3;
     readonly xAxis: Vec3;
     readonly yAxis: Vec3;
     readonly zAxis: Vec3;
     readonly quaternion: readonly [number, number, number, number]; // [w, x, y, z]
     readonly eulerZYZDeg: readonly [number, number, number];
     readonly eulerXYZDeg: readonly [number, number, number];
     readonly rotaryDeg: CamRotaryAnglesDeg;
   }

   export function solveForwardKinematics(
     machineXyzMm: Vec3,
     rotary: CamRotaryAnglesDeg,
     kinematics: CamMachineKinematicsConfig,
     tcpcEnabled: boolean,
   ): { readonly tipWcsMm: Vec3; readonly toolAxisWcs: Vec3 };

   export function solveInverseKinematics(
     tipWcsMm: Vec3,
     toolAxisWcs: Vec3,
     kinematics: CamMachineKinematicsConfig,
     prevRotary: CamRotaryAnglesDeg | null,
     tcpcEnabled: boolean,
   ): SolvedRotaryPose;

   export function decomposeTiltedWorkplane(
     frame: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'>,
     kinematics: CamMachineKinematicsConfig,
   ): TiltedWorkplaneDecomposition;

   /** Subdivide 5-axis moves so consecutive tool-axis and rotary steps stay `<= maxAxisStepDeg` (`<= 1.0 deg`). */
   export function subdivideAndSolveFiveAxisMoves(
     moves: readonly ToolpathMove[],
     kinematics: CamMachineKinematicsConfig,
     options?: { readonly maxAxisStepDeg?: number | undefined; readonly tcpcEnabled?: boolean | undefined },
   ): { readonly moves: readonly ToolpathMove[]; readonly maxAxisStepDeg: number; readonly maxRotaryStepDeg: number; readonly subdividedCount: number };
   ```

2. **`packages/cam/src/multiaxis/multiaxis-toolpaths.ts`:**
   - `generateIndexed4AxisOperation(...)` (`3+1` rotary indexing around `A`/`B`/`C`, rotating local 2.5D/3-axis child ops into WCS with safe clearance retract + `workplane` activate/cancel brackets).
   - `generateTiltedWorkplane3Plus2Operation(...)` (`3+2` positional setup using `decomposeTiltedWorkplane`, transforming local child moves into tilted workplane coordinates and bracketing with `workplane` activate/cancel).
   - `generate5AxisSwarfToolpath(kernel, shapeId, faceIndices, options)` (direct ruled side-wall alignment along exact OCCT `getFacePointOnSurface` rulings $\hat{\mathbf{r}}(u) = \text{norm}(\mathbf{p}(u, v_1) - \mathbf{p}(u, v_0))$, radially offset by cutter radius $R + \text{stockToLeave}$ along outward unit normal $\hat{\mathbf{n}}(u, v)$, checking ruling straightness & twist, with smooth `maxAxisStepDeg <= 1.0°` subdivision).
   - `generate5AxisSurfaceToolpath(kernel, shapeId, faceIndices, options)` (simultaneous UV isoparametric / flowline surfacing computing contact point $\mathbf{p}(u,v)$, outward normal $\hat{\mathbf{n}}(u,v)$, feed tangent $\hat{\mathbf{f}}$, nominal tool axis rotated by `leadAngleDeg` about $\hat{\mathbf{n}} \times \hat{\mathbf{f}}$ and `tiltAngleDeg` about $\hat{\mathbf{f}}$, SLERP-smoothed tool axis, and automatic holder-collision tilt-away via `HolderCollisionEngine`).

3. **`packages/cam/src/sim/tridexel-collision.ts` (`C-04`, `C-08`):**
   ```ts
   export const TRIDEXEL_DEFAULT_MAX_BYTES = 64 * 1024 * 1024;  // 64 MiB auto-clamp
   export const TRIDEXEL_HARD_MAX_BYTES = 128 * 1024 * 1024;    // 128 MiB explicit opt-in hard cap

   export interface TriDexelOptions {
     readonly stockBoundsMm: BoundingBox;
     readonly requestedPitchMm: number;
     readonly allowExtendedMemory?: boolean | undefined;
     readonly maxMemoryBytes?: number | undefined;
     readonly disableAutoClamp?: boolean | undefined;
   }

   export interface HolderCollisionEvent {
     readonly moveIndex: number;
     readonly subStepIndex: number;
     readonly component: 'flute-noncutting' | 'shank' | 'holder' | 'spindle';
     readonly obstacleKind: 'part' | 'fixture' | 'table' | 'stock-rapid';
     readonly obstacleId: string;
     readonly penetrationMm: number;
     readonly tipPositionMm: Vec3;
     readonly toolAxis: Vec3;
   }

   export interface CollisionCheckReport {
     readonly collisionCount: number;
     readonly maxPenetrationMm: number;
     readonly events: readonly HolderCollisionEvent[];
     readonly checkedSampleCount: number;
   }

   export interface VirtualCutDeviationReport {
     readonly sampleCount: number;
     readonly maxDeviationMm: number;
     readonly meanDeviationMm: number;
     readonly maxGougeMm: number;
     readonly maxRestMm: number;
     readonly maxAxisStepDeg: number;
     readonly passedTolerance: boolean;
   }
   ```
   - Exposes `TriDexelSimulator` (orthogonal `X/Y/Z` dexel arrays, tilted-cylinder/ball/bull-nose subtraction, `measureSurfaceDeviation(samplePointsWithNormals)` for `C-04` virtual cut metrology, and `buildPreviewMesh(maxGridDim = 128)` emitting a downsampled Transferable `Float32Array` surface point/quad mesh for `W8-UI`) AND `HolderCollisionDetector` (flat SoA triangle BVH over part mesh + `CamFixtureKeepOutBox[]` + machine table `Z <= tableZMm` check against exact tool flute/shank/stepped `CamHolderSegment[]` capsules, plus `computeTiltAwayAxis()` for automatic collision avoidance).

4. **`packages/cam/src/benchmarks/multiaxis-benchmarks.ts` (**BANNED FROM `cad.worker.ts`!**):**
   - Clean-room parametric B-Rep builders `buildNas979CompositeFrustum(kernel)` and `buildIso10791SPiece(kernel)` (zero licensed ISO standard text/tables) + `runC04VirtualCutBenchmark(kernel)` + `runC08SeededCollisionSuite(kernel)` strictly isolated from runtime worker imports to protect `P-18 <= 500,000 B`.

### 3.3 `M7.3` Modular Post-Processor & Forward-Kinematic Back-Plot Contracts (Track B)

New files strictly under `packages/cam/src/posts/**`:

```ts
export type PostDialectId =
  | 'haas-ngc'           // OR-08 Priority #1 (owner Haas Mini Mill class, TODO-OWNER)
  | 'linuxcnc-pathpilot' // OR-08 Priority #2 (owner Tormach 1100MX class, TODO-OWNER)
  | 'grbl'
  | 'mach3-4'
  | 'fanuc'
  | 'siemens-sinumerik'
  | 'heidenhain-tnc'
  | 'hpgl-plt';

export interface PostProcessOptions {
  readonly dialect: PostDialectId;
  readonly programNumber?: number | undefined; // default 1001
  readonly outputUnits?: 'mm' | 'in' | undefined; // default 'mm'
  readonly includeComments?: boolean | undefined; // default true
  readonly lineNumbers?: boolean | undefined; // default false (Heidenhain always uses 0..N block numbers)
  readonly hsmMode?: 'off' | 'rough' | 'medium' | 'finish' | undefined;
  readonly hsmToleranceMm?: number | undefined;
  /** Safe Z machine-home retract mode (`G53 G0 Z0` vs `G28 G91 Z0` vs setup `clearanceZMm`). */
  readonly safeRetractMode?: 'g53-z0' | 'g28-z0' | 'clearance-z' | undefined;
  /** Expand canned drill cycles to explicit G0/G1 moves (auto-enabled on GRBL!). */
  readonly expandCannedCycles?: boolean | undefined;
  /** Override machine kinematics (falls back to `program.setup.kinematics` or safe 3-axis default). */
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
  readonly sourceTag?: CamSourceTag | undefined; // defaults to 'reference-default' until owner CNC finalized
}

export interface PostProcessOutput {
  readonly dialect: PostDialectId;
  readonly displayName: string;
  readonly fileExtension: '.nc' | '.ngc' | '.tap' | '.mpf' | '.h' | '.plt';
  readonly code: string; // deterministic LF-only, zero timestamps/host paths (K-08)
  readonly lineCount: number;
  readonly bytes: number;
  readonly warnings: readonly string[];
  readonly sourceTag: CamSourceTag;
  readonly or08OwnerNote: string;
}

export interface PostProcessor {
  readonly dialect: PostDialectId;
  readonly displayName: string;
  readonly defaultExtension: PostProcessOutput['fileExtension'];
  readonly supportedAxisTiers: readonly CamAxisTier[];
  validateProgram(program: CamProgram, options: PostProcessOptions): readonly string[];
  postProcess(program: CamProgram, options: PostProcessOptions): PostProcessOutput;
}

export interface BackPlotReconstructedPoint {
  readonly lineNumber: number;
  readonly motionKind: 'rapid' | 'linear' | 'arc-cw' | 'arc-ccw' | 'drill';
  readonly tipWcsMm: Vec3;
  readonly toolAxisWcs: Vec3;
  readonly feedMode: 'G94' | 'G93';
  readonly tcpcActive: boolean;
  readonly workplaneActive: boolean;
}

export interface BackPlotVerificationReport {
  readonly dialect: PostDialectId;
  readonly passed: boolean;
  readonly parsedMotionCount: number;
  readonly maxTipErrorMm: number;
  readonly maxAxisErrorDeg: number;
  readonly maxArcRadiusErrorMm: number;
  readonly safetyChecks: {
    readonly hasSafeStartupModalBlock: boolean;
    readonly hasExplicitUnitLock: boolean;
    readonly hasSafeZFirstRetractBeforeToolChange: boolean;
    readonly hasCleanProgramEnd: boolean;
    readonly hasBalancedTcpcAndWorkplaneCancel: boolean;
    readonly rotaryWithinLimits: boolean;
  };
  readonly parseErrors: readonly string[];
}

export function postProcessCamProgram(program: CamProgram, options: PostProcessOptions): PostProcessOutput;
export function backPlotAndVerifyPostOutput(
  program: CamProgram,
  output: PostProcessOutput,
  options: PostProcessOptions,
): BackPlotVerificationReport;
```

### 3.4 `W8-UI` Worker RPC & Viewport Overlay Contracts (Track C, `packages/app`)

- **Worker-Only Runtime Import Rule (`m4-studio-and-heatmap.test.ts`):** `@sjcad/cam` runtime imports live **exclusively** inside `packages/app/src/worker/cad.worker.ts`; UI files (`cam-panel.ts`, `cam-overlay.ts`, `protocol.ts`) import **types only**.
- **Strict Monolith Ban in `cad.worker.ts`:** NEVER import `packages/cam/src/benchmarks/multiaxis-benchmarks.ts` into `cad.worker.ts`.
- **Transferable Zero-Stall Buffers (`P-17 = 0`):**
  ```ts
  export interface CamToolpathOverlayPayload {
    /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` rapid moves (rendered dashed/amber). */
    readonly rapidSegments: Float32Array;
    /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` cutting moves (rendered cyan). */
    readonly cutSegments: Float32Array;
    /** Interleaved `[tipX,tipY,tipZ, tipX+L*i,tipY+L*j,tipZ+L*k, ...]` 5-axis orientation quills (emerald). */
    readonly axisTickSegments: Float32Array;
    /** Optional `[x,y,z, ...]` collision marker positions (crimson). */
    readonly collisionPoints?: Float32Array | undefined;
    readonly boundingBox: BoundingBox;
  }

  export interface CamStockPreviewPayload {
    readonly positions: Float32Array; // downsampled <= 256x256 (Z-Map) or <= 128x128 (Tri-Dexel)
    readonly normals: Float32Array;
    readonly indices: Uint32Array;
    readonly triangleCount: number;
    readonly memoryBytes: number;
  }
  ```

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 `M7.2` — Multi-Axis Kinematics, Pole Avoidance & 5-Axis Toolpath Algorithms

#### 4.1.1 Exact Kinematics Equations Across All 4 Rotary Topologies + `3+1` / `3+2`
Let $\hat{\mathbf{a}} = (i, j, k)^T$ (`\|\hat{\mathbf{a}}\|=1`) be the unit tool-axis vector in part WCS pointing from tool tip toward spindle nose, and let $R_x(\theta), R_y(\theta), R_z(\theta)$ denote standard right-handed rotation matrices.

| Topology | Primary / Secondary | Forward Kinematics $\hat{\mathbf{a}}(\theta_1, \theta_2)$ | Inverse Kinematics Branch 0 & Dual Branch 1 |
| :--- | :--- | :--- | :--- |
| **`5-axis-ac-trunnion`** (Table `Rx(A)·Rz(C)`) | `A` (`[-110°, +110°]`), `C` (unwrapped) | $R_z(-C) R_x(-A)\hat{\mathbf{z}} = (\sin A\sin C,\; \sin A\cos C,\; \cos A)^T$ | $A_0 = \arccos(k),\; C_0 = \operatorname{atan2}(i, j)$; Branch 1: $(-A_0,\; C_0 \pm 180^\circ)$ |
| **`5-axis-bc-trunnion`** (Table `Ry(B)·Rz(C)`) | `B` (`[-110°, +110°]`), `C` (unwrapped) | $R_z(-C) R_y(-B)\hat{\mathbf{z}} = (-\sin B\cos C,\; \sin B\sin C,\; \cos B)^T$ | $B_0 = \arccos(k),\; C_0 = \operatorname{atan2}(j, -i)$; Branch 1: $(-B_0,\; C_0 \pm 180^\circ)$ |
| **`5-axis-bc-head-table`** (Head `Ry(B)`, Table `Rz(C)`) | `B` (`[-110°, +110°]`), `C` (unwrapped) | $R_z(-C) R_y(B)\hat{\mathbf{z}} = (\sin B\cos C,\; -\sin B\sin C,\; \cos B)^T$ | $B_0 = \arccos(k),\; C_0 = \operatorname{atan2}(-j, i)$; Branch 1: $(-B_0,\; C_0 \pm 180^\circ)$ |
| **`5-axis-ab-head-head`** (Head `Rx(A)·Ry(B)`) | `A` (`[-110°, +110°]`), `B` (`[-110°, +110°]`) | $R_x(A) R_y(B)\hat{\mathbf{z}} = (\sin B,\; -\sin A\cos B,\; \cos A\cos B)^T$ | $B_0 = \arcsin(i),\; A_0 = \operatorname{atan2}(-j, k)$; Branch 1: $(A_0 \pm 180^\circ,\; 180^\circ - B_0)$ |
| **`4-axis-a` / `4-axis-b` / `4-axis-c`** (`3+1`) | Single rotary `A`/`B`/`C` | Single-axis rotation of $\hat{\mathbf{z}}$ (for `A`/`B`) or index rotation around `Z` (`C`) | Rejects off-plane $\hat{\mathbf{a}}$ with `KINEMATICS_LIMIT_EXCEEDED`; unwraps continuously |

- **Continuous Unwrapping & Dual-Branch Pole Singularity Avoidance:**
  1. At pole ($\sqrt{i^2 + j^2} < 10^{-9}$), retain previous secondary angle $C_{\text{prev}}$ identically (zero spurious table spin).
  2. Away from pole, compute both Branch 0 and Branch 1, unwrap each secondary angle by integer multiples of $360^\circ$ closest to the previous move, discard any branch violating `primaryLimitsDeg`/`secondaryLimitsDeg`, and select the valid branch minimizing weighted rotary step $|\Delta\theta_1| + |\Delta\theta_2|$ (Probe 2 proved this cuts near-pole `|ΔC|` from `177.71°` to `2.29°`!).
  3. **Angular Step Subdivision (`C-04 <= 1.0 deg`):** Whenever the geodesic angle $\arccos(\hat{\mathbf{a}}_k \cdot \hat{\mathbf{a}}_{k+1})$ OR solved rotary delta $\max(|\Delta\theta_1|, |\Delta\theta_2|)$ exceeds `maxAxisStepDeg` (`1.0°`), linearly interpolate tool tip $\mathbf{p}(t)$ and SLERP tool axis $\hat{\mathbf{a}}(t)$ into $N = \lceil \Delta / \text{maxAxisStepDeg} \rceil$ sub-moves, re-solving IK at each sub-step.
  4. **Non-TCPC Pivot Compensation:** When `tcpcEnabled === false`, transform workpiece-frame tip $\mathbf{p}_{\text{wcs}}$ to machine-frame coordinates $\mathbf{p}_{\text{mach}} = \mathbf{o}_{\text{pivot}} + R_{\text{table}}(\theta_1, \theta_2)(\mathbf{p}_{\text{wcs}} - \mathbf{o}_{\text{pivot}}) + L_{\text{pivot}}(\hat{\mathbf{z}} - R_{\text{head}}(\theta_1, \theta_2)\hat{\mathbf{z}})$, inverted identically in `solveForwardKinematics()`.
- **`3+2` Tilted Workplane Euler Decomposition (`G68.2` / `CYCLE800` / `PLANE SPATIAL`):**
  - Given right-handed frame $R = [\hat{\mathbf{x}}, \hat{\mathbf{y}}, \hat{\mathbf{z}}] \in SO(3)$:
    - **Intrinsic Z-Y-Z (`G68.2 I/J/K`):** $\beta = \arccos(R_{22}) \in [0, \pi]$; if $\sin\beta > 10^{-9}$, $\alpha = \operatorname{atan2}(R_{12}, R_{02})$, $\gamma = \operatorname{atan2}(R_{21}, -R_{20})$; else ($\beta \approx 0$), $\alpha = \operatorname{atan2}(R_{10}, R_{00})$, $\gamma = 0$.
    - **Intrinsic X-Y-Z (`PLANE SPATIAL SPA/SPB/SPC` & `CYCLE800`):** $\theta_y = \arcsin(\operatorname{clamp}(R_{02}, -1, 1))$; if $|\cos\theta_y| > 10^{-9}$, $\theta_x = \operatorname{atan2}(-R_{12}, R_{22})$, $\theta_z = \operatorname{atan2}(-R_{01}, R_{00})$; else gimbal-lock canonicalization $\theta_z = 0$, $\theta_x = \operatorname{atan2}(R_{21}, R_{11})$.

#### 4.1.2 5-Axis Toolpaths (Swarf, Simultaneous Surfacing & Automatic Tilt Avoidance)
1. **5-Axis Swarf Milling (`5-axis-swarf`):**
   - For each ruled side-wall B-Rep face (`cone`, `cylinder`, or ruled `bspline`), detect which UV parameter runs along the ruling (`v` vs `u`, verified `rulingIsV = true` on `loftWiresShape({ ruled: true })` in Probe 1B).
   - Sample $N_u$ rulings along the feed parameter; for each ruling $i$, evaluate lower boundary $\mathbf{p}_0 = \mathbf{p}(u_i, v_{\min})$, midpoint $\mathbf{p}_m$, upper boundary $\mathbf{p}_1 = \mathbf{p}(u_i, v_{\max})$, and outward normal $\hat{\mathbf{n}}_i = \text{getFaceSurfaceNormal}(u_i, v_{\text{mid}})$.
   - Verify ruling straightness $\|\mathbf{p}_m - \frac{1}{2}(\mathbf{p}_0 + \mathbf{p}_1)\| \le \text{toleranceMm}$ (else emit diagnostic warning for non-ruled twist).
   - Tool axis $\hat{\mathbf{a}}_i = \text{norm}(\mathbf{p}_1 - \mathbf{p}_0)$ (oriented upward $\hat{\mathbf{a}}_i \cdot \hat{\mathbf{z}} > 0$); cylindrical flank cutter tip position $\mathbf{p}_{\text{tip},i} = \mathbf{p}_0 + (R_{\text{tool}} + \text{stockToLeave})\,\hat{\mathbf{n}}_i - \text{bottomOverhangMm}\,\hat{\mathbf{a}}_i$.
   - Emit multi-pass axial depth cuts if ruling height exceeds `fluteLengthMm * 0.9`, bracketed by `rtcp { enabled: true }` and safe retracted `lead-in`/`lead-out`.
2. **5-Axis Simultaneous Surfacing (`5-axis-surface`):**
   - Sample contact point $\mathbf{p}(u,v)$, outward normal $\hat{\mathbf{n}}(u,v)$, and unit feed tangent $\hat{\mathbf{f}}$ along isoparametric flowlines (spaced by $\le \text{stepoverMm}$).
   - Construct local Darboux frame $(\hat{\mathbf{f}}, \hat{\mathbf{s}} = \text{norm}(\hat{\mathbf{n}} \times \hat{\mathbf{f}}), \hat{\mathbf{n}})$; rotate $\hat{\mathbf{n}}$ by `leadAngleDeg` around $\hat{\mathbf{s}}$ then `tiltAngleDeg` around $\hat{\mathbf{f}}$ to obtain nominal $\hat{\mathbf{a}}$.
   - Compute exact tool-tip position for Ball ($\mathbf{p}_{\text{tip}} = \mathbf{p} + R(\hat{\mathbf{n}} - \hat{\mathbf{a}})$) or Bull-Nose/Flat ($\mathbf{p}_{\text{tip}} = \mathbf{p} + r_c(\hat{\mathbf{n}} - \hat{\mathbf{a}}) + r_{\text{flat}}\,\text{norm}(\hat{\mathbf{n}} - (\hat{\mathbf{n}}\cdot\hat{\mathbf{a}})\hat{\mathbf{a}})$).
   - **Automatic Holder-Collision Tilt Avoidance:** Run `HolderCollisionDetector` at every sample; if shank or `holderProfile` collides with part/fixture/table, solve minimal away-tilt $\Delta\theta \in [1^\circ, \theta_{\max}]$ tilting $\hat{\mathbf{a}}$ toward the obstacle's repulsive normal (verified against part gouge!), then run a 3-point geodesic SLERP smoothing filter and enforce `maxAxisStepDeg <= 1.0°`.

#### 4.1.3 Virtual Cut Metrology Benchmarks (`C-04` — Zero Licensed ISO Text Committed)
- **NAS 979 Composite Cone Frustum (`buildNas979CompositeFrustum`):** Built purely from existing `BRepKernel` primitives (`createBox` `140×140×15 mm` square base + `45°`-rotated `92×92×10 mm` diamond boss + `Ø84×8 mm` circular boss + `15°`-tilted `15°`-half-angle cone frustum `R_bot=36 mm, H=30 mm` via `createCone`/`rotateShape`/`translateShape`/`booleanFuse`). Probe 1C verified `valid = true`, `146.0 ms`, `16` faces (`1` exact analytic cone), `maxTol = 5.01e-5 mm`, `P-13 = 0`.
- **Clean-Room ISO 10791-7 Annex A S-Piece (`buildIso10791SPiece`):** Clean-room parametric double-curved ruled thin-wall S-rib (`160 mm` length, `24 mm` S-amplitude, `30 mm` height, `4.0 mm` wall thickness, continuous wall twist oscillating `-12° -> +15° -> -12°`) built strictly via `createInterpolatedCurveShape` + `createWireFromEdgesShape` + `loftWiresShape([wBot, wTop], { isSolid: true, ruled: true })` (zero copyrighted ISO standard text or proprietary coordinate tables). Probe 1B verified `valid = true`, `vol = 22,933.77 mm³`, `65.4 ms`, `maxTol = 1.00e-7 mm`, `maxRulingStraightnessErr = 7.11e-15 mm`, `maxProjErr = 1.43e-14 mm`, `maxAxisStep = 0.3904 deg <= 1.0 deg`, `P-13 = 0`.

#### 4.1.4 Tri-Dexel Volumetric Stock & BVH Swept-Frustum Collision Engine (`C-08`)
- **Inline 2-Span `Float32Array` Tri-Dexel:** Three orthogonal ray grids (`Z`-rays `nx×ny`, `Y`-rays `nx×nz`, `X`-rays `ny×nz`). Every ray stores up to 2 disjoint material intervals `[a0, b0, a1, b1]` inline in a single contiguous `Float32Array(totalRays * 4)` + `Uint8Array(totalRays)` span count (overflowing to a sparse `Map<number, number[]>` only when a ray splits into `>= 3` spans). Auto-clamps pitch so `totalRays * 17 B <= 64 MiB` (`TRIDEXEL_DEFAULT_MAX_BYTES`), with explicit opt-in hard cap `128 MiB` (`TRIDEXEL_HARD_MAX_BYTES`, rejecting larger explicit requests with `TRIDEXEL_MEMORY_LIMIT_EXCEEDED`).
- **Tilted Cutter Subtraction:** For every `linear` / `arc` move with tool axis $\hat{\mathbf{a}}$, sweep tool tip along the move at step $\le 0.5\,\text{pitch}$; at each pose, intersect all orthogonal rays within the tilted tool's tight AABB against the exact tilted cylinder/hemisphere/torus equation (quadratic ray-cylinder intersection clipped to axial slab $s \in [0, L_{\text{flute}}]$) and subtract $[t_{\text{lo}}, t_{\text{hi}}]$ from the ray's interval list.
- **Stepped Holder / Shank / Fixture Collision (`C-08`):** Build a reusable flat TypedArray SoA 3D triangle BVH over the part mesh (plus `CamFixtureKeepOutBox[]` AABBs and machine table half-space $z \le z_{\text{table}}$). Model the tool assembly from tip along $\hat{\mathbf{a}}$ as a chain of capsules/cylinders: cutting flute $[0, L_{\text{flute}}]$ (checked against fixtures/table & rapid stock collisions), non-cutting shank $[L_{\text{flute}}, L_{\text{stickout}}]$ radius $r_{\text{shank}}$, and every `CamHolderSegment` in `tool.holderProfile` $[s_k, s_{k+1}]$ radius $d_k/2$ (checked against part BVH + fixtures + table + remaining Tri-Dexel stock). Exact segment-to-AABB and segment-to-triangle distance proves `100%` catch rate on seeded shank, holder, and fixture collisions (Probe 3B: `4/4 PASS`). Per `metric-registry.ts` (`C-08`), G-code Vericut sub-facet remains explicitly `DECLARED-GAP`.

#### 4.1.5 INBOX Triage (`@hamilton` #23) — Multi-Region Helical Entries in `milling-25d.ts`
- **Empirical Root Cause (Probe 4 & 4B):** In `packages/cam/src/toolpaths/milling-25d.ts:1468–1479`, `generate2DAdaptiveToolpath()` selects only **one** `entryCenter` from `ringsLevels[ringsLevels.length - 1]`. On the `50×36 mm` pocket with a `10×12 mm` central island, the single entry lands in the right lobe (`[37.15, 18.11]`), clearing `36.4%` (`44.0° <= 47.0°`, `0` gouges), while the left lobe (`[12.85, 17.89]`) is blocked from wavefront propagation because `emitTrochoidalPeelSlice` rightly rejects un-backed-off full-engagement cuts (`entryEng > maxAllowedEng`).
- **Exact Gouge-Free Multi-Region Algorithm (~50 LOC in Pre-Wave 8 Seam Prep):**
  1. Walk `ringsLevels` from deepest (`ringsLevels.length - 1`) upward to `1`: collect every positive-area (`signedPolygonArea > 0`) ring centroid `c` whose clearance to `safeBoundary.paths` is `>= 0.25 mm` and that is not already within `bestClearance` of a deeper candidate — ordering candidate lobes by descending clearance (for the `50×36 mm` + `10×12 mm` island pocket, Probe 4B immediately yields both lobes `[37.15, 18.11]` and `[12.85, 17.89]`!).
  2. For each depth level `z`, execute a `while` loop over candidate entry lobes (max `16` lobes): find the next candidate lobe whose centroid (and entry disk of radius `helixR`) is still uncut (`sampleBitmap(bm, c[0], c[1]) === 1`), rapid safely to `clearanceZMm -> [c[0]+helixR, c[1], retractZMm]`, execute `emitHelicalRampMoves(...)` -> concave Law-of-Cosines spiral -> Phase 3a/3b wavefront peel seeded at `c`, and finish with Phase 3c perimeter cleanup.
  3. **Safety Guarantee:** Every new entry is strictly inside `safeBoundary.paths` (already offset inward by `toolR + stockToLeave` via Clipper2), transitions between lobes exclusively at `clearanceZMm`, and clears against the same live `StockBitmap2D` so **`C-06 <= target + 2°` and `0` Z-Map gouges are preserved unconditionally** while raising blocking-island clearance from `36.4%` to **`> 90%`**.

---

### 4.2 `M7.3` — Modular 8-Dialect Post-Processors (`OR-08`) & Forward-Kinematic Back-Plot (`C-07`)

#### 4.2.1 Strict `OR-08` Owner-First Sequencing & Shop Safety Rules
Per `OWNER-INPUTS.md` §2 & §7 (`OR-08`), the owner's CNC target class is **Haas Mini Mill / Tormach 1100MX (`TODO-OWNER`)**. Therefore `M7.3` implements, tests, and tags dialects in strict priority order:

| Order | Dialect ID | Extension | `OR-08` / Provenance Tag | Safe Startup & Units | 3+2 Tilted Workplane | 5-Axis TCPC / Feed | Tool Change & Safe End |
| :---: | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **1** | **`haas-ngc`** | `.nc` | **Priority #1** (`sourceTag: 'reference-default'`, `TODO-OWNER`) | `%`, `O01001`, `G90 G94 G17 G40 G49 G80 G21` (`G20` in), optional `G187 P<1\|2\|3> E<tol>` | `G254` (DWO) / `G68.2 X.. Y.. Z.. I.. J.. K..` + `G53.1`; cancel `G255` + `G69` | `G234 H<n>` / `G49` cancel; `G93`/`G94` | `G53 G0 Z0.`, `T<n> M06`, `G43 H<n>`, `M05 M09`, `G53 G0 Z0.`, `M30`, `%` |
| **2** | **`linuxcnc-pathpilot`** | `.ngc` | **Priority #2** (`sourceTag: 'reference-default'`, `TODO-OWNER`) | `%`, `G90 G94 G17 G40 G49 G80 G21`, `G64 P<tol> Q<tol>` | `G10 L2 P0` / pre-transformed rotary index (`G0 A.. B.. C..`) | `G43.4` (`5axiskins` when `supportsTcpc`) or pre-transformed `G93` + `G43 H<n>` | `G53 G0 Z0.`, `T<n> M6 G43 H<n>`, `M5 M9`, `G53 G0 Z0.`, `M30`, `%` |
| **3** | **`grbl`** | `.nc` | Secondary (`3-axis` strict) | `G90 G94 G17 G21` (omits unsupported `G40`/`G49`/`G80`/`M6`/`G43`!) | **Reject** 4/5-axis & `workplane` with `UNSUPPORTED_DIALECT_FEATURE` | **Reject** `rtcp` / `5-axis`; auto-expand `drill-cycle` to explicit `G0`/`G1` peck moves | `G53 G0 Z0.` (or `clearanceZ`), comment tool prompt `(MSG, Tool T<n>)`, `M5 M9`, `M2` |
| **4** | **`mach3-4`** | `.tap` | Secondary | `G90 G94 G91.1 G17 G40 G49 G80 G21`, `G64` | Pre-transformed rotary index `G0 A.. B.. C..` | Pre-transformed non-TCPC XYZ + 4dp `A/B/C` + `G93` inverse-time feed | `G53 G0 Z0.`, `T<n> M6 G43 H<n>`, `M5 M9`, `G53 G0 Z0.`, `M30` |
| **5** | **`fanuc`** | `.nc` | Secondary | `%`, `O01001`, `G90 G94 G17 G40 G49 G80 G21`, optional `G05.1 Q1` | `G68.2 X.. Y.. Z.. I.. J.. K..` + `G53.1`; cancel `G69` | `G43.4 H<n>` / `G49` cancel; `G93`/`G94` | `G91 G28 Z0.`, `G90`, `T<n> M06`, `G43 H<n>`, `M05 M09`, `G91 G28 Z0.`, `M30`, `%` |
| **6** | **`siemens-sinumerik`** | `.mpf` | Secondary | `G90 G94 G17 G40 G71` (`G70` in), optional `CYCLE832(<tol>, 112001)` | `CYCLE800(1,"",0,57,X,Y,Z,SPA,SPB,SPC,0,0,0,0,1)` / `CYCLE800()` cancel | `TRAORI` / `TRAFOOF` (with 4dp `A/B/C` or `A3= B3= C3=` vector) | `SUPA G0 Z0 D0`, `T="T<n>" M6 D1`, `M5 M9`, `SUPA G0 Z0 D0`, `M30` |
| **7** | **`heidenhain-tnc`** | `.h` | Secondary (Klartext) | `0 BEGIN PGM SJCAD MM`, `CYCL DEF 247 DATUM SETTING Q339=1`, `CYCL DEF 32.0 TOLERANCE` | `PLANE SPATIAL SPA+.. SPB+.. SPC+.. TURN FMAX SEQ-` / `PLANE RESET TURN FMAX` | `FUNCTION TCPM F TCP AXIS POS PATHCTRL AXIS` (or `M128`/`M129`) | `L Z+0 R0 FMAX M91`, `TOOL CALL <n> Z S<rpm>`, `M5 M9`, `M30`, `END PGM SJCAD MM` |
| **8** | **`hpgl-plt`** | `.plt` | Secondary (**Zero-Duplication Bridge**) | Lowers 2D/knife `CamProgram` into `Export2DDocument` and delegates directly to **`@sjcad/interchange` `exportToHpgl()`** (`40 plu/mm`, `IN;PA;SP<n>;PU;PD;PU;SP0;`)! Rejects 3D/5-axis ops with `UNSUPPORTED_DIALECT_FEATURE`. | N/A | N/A | `PU;SP0;` via `exportToHpgl()` |

- **Mandatory Formatting & Safety Rules Across All 7 CNC Dialects:**
  1. **Exact Decimal Precision (`C-07` Probe 2B Proof):** Emit `X/Y/Z/I/J/K` to **`4` decimal places (`0.0001 mm` in metric, `0.0001 in` in inch)** and rotary `A/B/C` / Euler `SPA/SPB/SPC` to **`4` decimal places (`0.0001 deg`)** with `normalizeZero` (eliminating `-0.0000`).
  2. **Deterministic Byte Output (`K-08`):** Strict LF (`\n`), zero timestamps, zero host paths, zero random IDs.
  3. **Z-First Safe Retract Invariant:** Before every `tool-change`, `workplane` re-index, or program end, ALWAYS emit a Z-only retract (`G53 G0 Z0.` / `G91 G28 Z0.` / `SUPA G0 Z0 D0` / `L Z+0 R0 FMAX M91` or `clearanceZMm`) BEFORE any X/Y or rotary motion.
  4. **Balanced Modal Cleanup:** Every `G68.2`/`G254`/`CYCLE800`/`PLANE SPATIAL` MUST be cancelled (`G69`/`G255`/`CYCLE800()`/`PLANE RESET`) and every `G234`/`G43.4`/`TRAORI`/`M128`/`FUNCTION TCPM` MUST be cancelled (`G49`/`TRAFOOF`/`M129`) before tool change or `M30`.
  5. **G93 Clamping:** On inverse-time moves, compute $F_{\text{G93}} = \text{clamp}(F_{\text{mm/min}} / \max(\Delta s_{\text{3D}}, 10^{-4}),\; 0.01,\; 9999.999)$ and always restore `G94` before rapid/drill/end blocks.

#### 4.2.2 Independent Forward-Kinematic Back-Plot Verifier (`packages/cam/src/posts/backplot-verifier.ts`, `C-07`)
- Parses emitted machine code independently per dialect family (ISO G-code regex/tokenizer for Haas/LinuxCNC/GRBL/Mach/Fanuc/Siemens, Klartext parser for Heidenhain, and **`@sjcad/interchange` `parseHpgl()`** for HPGL/PLT — zero duplicate HPGL parser!).
- Tracks full modal controller state: active units (`G21`/`G20`), absolute/incremental (`G90`/`G91`), arc plane (`G17`/`G18`/`G19`), feed mode (`G94`/`G93`), active tilted workplane matrix $T_{\text{twp}} \in SE(3)$ (`G68.2`/`CYCLE800`/`PLANE SPATIAL`), active TCPC flag (`G234`/`G43.4`/`TRAORI`/`M128`/`FUNCTION TCPM`), current `X/Y/Z/A/B/C`, and canned drill state (`G81`/`G82`/`G83`/`G73`/`G84`/`G85`/`G80`).
- Reconstructs world-WCS tool-tip `XYZ` and unit tool-axis `IJK` for every move (including mid-arc sampling on `G2`/`G3` and `C`/`CC` verifying arc radius conservation `|r_start - r_end| <= 1e-4 mm`!), then aligns against the source `CamProgram` IR to verify:
  - **3-Axis / Analytic / TCPC Tip Error:** `<= 1e-4 mm` (`C-07`)
  - **5-Axis Non-TCPC Rotary Tip Error:** `<= 1e-3 mm` (`C-07`, proved `<= 2.67e-4 mm` with 4dp rotary in Probe 2B)
  - **5-Axis Tool-Axis Error:** `<= 1e-3 deg` (`C-07`, proved `<= 6.89e-5 deg` with 4dp rotary in Probe 2B)
  - **HPGL/PLT Quantization Error:** `<= 0.025 mm` (`1 plu` at `40 plu/mm`, matching `X-14`/`C-10 <= 0.05 mm`).

---

### 4.3 `W8-UI` — Multi-Axis CAM Workbench UI (`packages/app`)

1. **Zero-Drift Ribbon Entry (`packages/app/src/styles.css` & `ribbon.ts`):**
   - Add `open-cam-panel-btn` inside `ribbon-panel-inspect` wrapped in:
     ```css
     .ribbon-group-cam-overflow {
       position: absolute;
       left: 1120px;
       top: 280px;
       height: 60px;
       border-right: none;
       padding-right: 0;
     }
     ```
   - Verified coordinates: `machinery-overflow` = `top: 96..156px`; `horology-overflow` = `top: 184..244px`; `cam-overflow` = `top: 280..340px` (`36 px` clear gap below horology, `left: 1120px` inside `assembly-overflow`'s `left: 1320px`). Guarantees **`01`–`11` `54/54` goldens remain `0.0000%` byte-identical**.
   - Leave `assembly-panel.ts`, `machinery-panel.ts`, and `horology-panel.ts` **100% untouched**.
2. **Compact Hidden-by-Default 3-Tab `CamPanel` (`packages/app/src/ui/cam-panel.ts`, reusing `panel-helpers.ts`):**
   - **Tab 1 — `Setup & Toolpaths (M7.1/M7.2)` (`cam-tab-toolpaths`):** Starter shop tool selector (`STARTER_SHOP_TOOL_LIBRARY`), material preset (`Al 6061-T6`, `Brass C36000`, `304/316L Stainless` with amber `reference-default` badge), strategy selector (`2D Contour C-03`, `2D Adaptive C-06`, `3D Parallel Drop-Cutter C-02`, `3+2 Indexed`, `5-Axis Swarf`), WCS (`G54`–`G59`), stepdown/stepover/engagement inputs, `Generate Toolpath` button, live metrics readout (`moves`, `analytic arcs`, `cut length`, `est. cycle time`, `max axis step`).
   - **Tab 2 — `Sim & Collision (Z-Map / Tri-Dexel)` (`cam-tab-sim`):** Engine selector (`Z-Map 2.5D/3-Axis` / `Tri-Dexel + Holder BVH 5-Axis`), pitch control (with live auto-clamped RAM badge `<= 64 MiB`), optional seeded-collision demo toggle (fixture clamp box), `Run Stock & Collision Sim` button, live gouge count (`C-05`), holder/fixture collision count (`C-08`), and 3D stock mesh toggle (`<= 256×256` Z-Map / `<= 128×128` Tri-Dexel preview).
   - **Tab 3 — `Post & Back-Plot (M7.3 / OR-08)` (`cam-tab-post`):** Dialect selector ordered strictly per `OR-08` (`Haas NGC [Owner Class Default]`, `LinuxCNC / PathPilot [Owner Class Default]`, `GRBL 3-Axis`, `Mach3/4`, `Fanuc`, `Siemens Sinumerik`, `Heidenhain TNC`, `HPGL/PLT`), prominent amber `OR-08 reference-default (TODO-OWNER CNC)` badge, `Post-Process & Back-Plot` button, live `C-07` tip/axis error & safety-check badges, scrollable G-code preview (`<pre>`), and `.nc`/`.ngc`/`.h`/`.plt` download button.
3. **Lean Three.js Toolpath & Stock Overlay (`packages/app/src/viewport/cam-overlay.ts`):**
   - Zero `@sjcad/*` runtime imports. Renders `rapidSegments` (`THREE.LineSegments` amber `#fbbf24`), `cutSegments` (`THREE.LineSegments` cyan `#38bdf8`), `axisTickSegments` (`THREE.LineSegments` emerald `#4ade80`), optional `collisionPoints` (`THREE.Points` crimson `#f87171`), and optional stock preview mesh (`THREE.Mesh` using `BufferGeometry` + `MeshStandardMaterial` translucent steel-blue) — **at most 5 WebGL draw calls total** regardless of toolpath length (`P-17 = 0`), with strict `geometry.dispose()` / `material.dispose()` on clear/update.
4. **Layer 2 Hands-On Script (`packages/app/handson/scripts/12-w8-cam-workbench.handson.ts`, 4 Steps, `0` `window.__*` Hooks):**
   - `12-01`: Open CAM Workbench from `INSPECT` vertical overflow (`open-cam-panel-btn`), verify amber `reference-default` badge, generate default 2.5D Contour + Adaptive toolpath (or 3D Parallel) on active part, verify 3D cyan/amber toolpath overlay and `analyticArcCount > 0` (`C-03`).
   - `12-02`: Switch to `Sim & Collision` tab, run Z-Map / Tri-Dexel simulation with stock preview mesh, verify `gougeCount === 0` (`C-05`) and seeded fixture collision detection (`C-08` toggle) renders crimson collision marker & `collisionCount > 0`.
   - `12-03`: Switch to `Post & Back-Plot` tab, post-process with **`OR-08` Priority #1 Haas NGC** (and verify **Priority #2 LinuxCNC/PathPilot**), confirm `C-07` back-plot `PASS` (`tipErr <= 1e-4 mm`), zero unsafe modals, and live G-code preview.
   - `12-04`: Clear CAM overlay cleanly and close `CamPanel`, restoring default viewport with `0` console/page/WebGL errors.

---

## 5. Golden Verification Strategy & Empirical Probe Evidence

### 5.1 Live Read-Only Empirical Probe Summary (`Node v26.13.1`, `occt-wasm@5.18.6-sjcad.1`, `0` Tracked Files Modified)

| Probe | Target & Setup | Measured Empirical Result | Gate / Target | Status |
| :--- | :--- | :--- | :--- | :---: |
| **Probe 1A** | Standalone NAS 979 `15°`-tilted `15°`-half-angle cone frustum (`R_bot=54, H=40`) via `createCone` + `rotateShape` | `valid=true`, `maxTol=1.00e-7 mm`, build `6.5 ms`, `720`-ruling sample `37.9 ms`, **`maxRulingErr=1.51e-14 mm`**, `maxNormalOrthoErr=1.42e-14 deg`, **`maxAxisStep=0.1294 deg`** | `0` new `BRepKernel` methods; `C-04 <= 1.0 deg` | **PASS** |
| **Probe 1B** | Clean-room ISO 10791-7 Annex A S-piece (`160×24×30 mm`, `4 mm` wall, `-12°..+15°` twist) via `createInterpolatedCurveShape` + `loftWiresShape({ isSolid: true, ruled: true })` | `valid=true`, `vol=22,933.77 mm³`, `6` faces (`2` ruled B-spline flanks), `maxTol=1.00e-7 mm`, build `65.4 ms`, `rulingIsV=true`, `200`-ruling sample `189.6 ms`, **`maxRulingStraightnessErr=7.11e-15 mm`**, **`maxProjErr=1.43e-14 mm`**, **`maxAxisStep=0.3904 deg`** | `0` new `BRepKernel` methods; `C-04 <= 1.0 deg`; `0` licensed ISO text | **PASS** |
| **Probe 1C** | Full NAS 979 Composite Solid (Square `140×140` + `45°` Diamond `92×92` + Circle `Ø84` + `15°`-tilted Cone) via `booleanFuse` | `valid=true`, build `146.0 ms`, `16` faces (`1` analytic cone, `1` analytic cylinder), `maxTol=5.01e-5 mm`, **`P-13 = 0` (`active=0, wasm=0`)** | `maxTol <= 1e-3 mm`, `P-13 = 0` | **PASS** |
| **Probe 2** | Near-pole crossing `[-0.05, 0.001, 1] -> [+0.05, 0.001, 1]` on AC trunnion | Naive `A>=0`: `|ΔC| = 177.71°`; **Dual-branch `(-A, C±180°)`**: **`|ΔC| = 2.29°`, `|ΔA| = 5.73°`, `FK err = 8.54e-7 deg`** | Pole singularity free, subdividable `<= 1.0°` | **PASS** |
| **Probe 2B** | 500 generic directions across ALL 4 topologies (`ac-trunnion`, `bc-trunnion`, `bc-head-table`, `ab-head-head`), `3dp` vs `4dp` rotary quantization (`150 mm` pivot) | Exact FK err `<= 1.91e-6 deg`; **`3dp` rotary -> non-TCPC tip `1.53e-3 – 1.90e-3 mm` (FAILS `C-07`!)**; **`4dp` rotary -> axis `<= 6.89e-5 deg`, non-TCPC tip `<= 2.67e-4 mm`** | `C-07`: `<= 1e-3 mm` (5-axis), `<= 1e-3 deg` | **ACTIONABLE FINDING (`4dp` REQUIRED)** |
| **Probe 3** | Inline 2-span `Float32Array` Tri-Dexel (`100×100×50 mm`) @ `0.5 mm` and `0.25 mm` pitch | `@ 0.5 mm`: `81,003` rays, **`1.31 MiB`**, init `3.2 ms`, 200 tilted 5-axis sweeps `2.7 ms`; `@ 0.25 mm`: `322,003` rays, **`5.22 MiB`**, init `7.0 ms`, 200 sweeps `4.3 ms` | `<= 64 MiB` auto / `<= 128 MiB` hard | **PASS** |
| **Probe 3B** | Stepped holder (`DEFAULT_ER20_HOLDER`) + shank + flute swept-capsule vs fixture keep-out AABB | **`4/4 PASS`**: safe `0.000 mm`, seeded holder hit `7.000 mm`, tilted collision `9.338 mm`, tilted-away safe `0.000 mm` | `C-08 = 100%` catch, `0` false positives | **PASS** |
| **Probe 4 / 4B** | INBOX `@hamilton` #23 on live `generate2DAdaptiveToolpath` (`50×36 mm` pocket + `10×12 mm` central island) | Confirmed baseline **`36.4%`** cleared (`44.0° <= 47.0°`, `0` gouges); eroded Clipper2 ladder immediately yields **`2` disjoint entry lobes** (`[37.15, 18.11]` & `[12.85, 17.89]`, `109.3 mm²` each) | `> 90%` cleared, `C-06 <= 47°`, `0` gouges | **VERIFIED** |

### 5.2 Group `C` Benchmark Closure Matrix (`packages/kernel/src/bench/metric-registry.ts`)

| Metric | Exact Target | Wave 8 Owner | Verification Method |
| :--- | :--- | :---: | :--- |
| **`C-01`** | `100%` of `MUST-MATCH` CAM strategies (incl. 3+1, 3+2, 5-axis swarf & simultaneous surfacing) | Track A (`M7.2`) | Strategy registry & live execution of all 23 `CamStrategyKind` rows (`100%`) |
| **`C-04`** | NAS 979 cone frustum & ISO 10791-7 Annex A S-piece virtual cut: deviation `<= tolerance` (`0.05 mm` Tri-Dexel / `1e-3 mm` analytic contact) & **`maxAxisStepDeg <= 1.0 deg`** | Track A (`M7.2`) | Desktop `bench` + fast CI unit test (`0.5 mm` pitch in CI V8, `0.25 mm` on desktop `bench`), `P-13 = 0` |
| **`C-07`** | Golden files & forward-kinematic back-plot across all **8 dialects** (`<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis rotary, `<= 1e-3 deg` axis) | Track B (`M7.3`) | Deterministic snapshot + independent `backPlotAndVerifyPostOutput()` across 2.5D, 3+2, and 5-axis fixtures on all 8 dialects (`K-08` byte-identical across 2 runs) |
| **`C-08`** | `100%` of seeded holder/shank/fixture collisions caught (`0` false positives on cleared moves; Vericut G-code sub-facet remains `DECLARED-GAP`) | Track A (`M7.2`) | Seeded collision suite (flute rapid strike, shank graze, ER20 holder strike, fixture keep-out strike, table crash, plus automatic tilt-away recovery) |
| **`C-11`** | Physical cut accuracy on real CNC/laser machine | Preserved `DECLARED-GAP` | Not CI-testable; owner shop verification after CNC purchase |

---

## 6. Risks, Unknowns & Proposed ADR Outline (`ADR 018` for `@adams`)

### 6.1 Risks, Unknowns & Mitigations

| Risk / Unknown | Impact | Mitigation / Tag |
| :--- | :--- | :--- |
| **`P-18` Immutable `500,000 B` JS Ceiling (`36,582 B` remaining)** | Wiring `M7.1` + `M7.2` + `M7.3` + `W8-UI` into `cad.worker.ts` + `index` could breach `500,000 B` | Ban `multiaxis-benchmarks.ts` monolith from `cad.worker.ts`; use table-driven `gcode-core.ts` posts (`~5–7 KB` vs `~20 KB`); coordinate exact `build({ write: false })` budget & Lever `1H-d` trigger with **Hamilton (`A4`)** |
| **Track C (`W8-UI`) Decoupling from Parallel Tracks A (`M7.2`) & B (`M7.3`)** | If Track C calls `M7.2`/`M7.3` exports directly during parallel wave execution, it cannot compile against `main`! | **Two clean options for Adams (`ADR 018`):** *(Recommended)* Track C wires live merged `M7.1` toolpaths + Z-Map simulator + `CamPanel` 3-tab UI + `cam-overlay.ts` + Layer 2 Script `12` directly against `main` (with clean disabled/placeholder hooks for `M7.2`/`M7.3` until Wave 8 Close), OR split Wave 8 into **Wave 8A** (`M7.2` + `M7.3` parallel, `+0 B` JS) followed by **Wave 8B** (`W8-UI` consuming live merged `M7.1`+`M7.2`+`M7.3` end-to-end in Script `12`!). Recommend **Wave 8A (`M7.2` + `M7.3`) -> Wave 8B (`W8-UI`)** OR a single 3-track Wave 8 with `M7.2`/`M7.3` worker-wired in Wave 8 Close — flag for `@adams` + `@hamilton` alignment! |
| **Real Controller Hardware Dialect Quirks (`Haas G254/G268`, `LinuxCNC 5axiskins G43.4`, `Heidenhain TNC640 TCPM`)** | Machine-specific controller options/firmware vary (`Unverified — needs spike` on physical hardware until owner purchases CNC per `OR-08`) | Tag all machine profiles `sourceTag: 'reference-default'` (`TODO-OWNER`); expose explicit `CamMachineKinematicsConfig` toggles (`supportsTcpc`, `supportsTiltedWorkPlane`, `supportsInverseTimeFeed`) so every dialect falls back cleanly to pre-transformed 4dp `G93` motion when TCPC is absent |
| **CI 2-Core V8 Coverage Budget (`coverage < 7m30s` / `10m` hard cap)** | Fine `0.1 mm` Tri-Dexel grids or dense 5-axis OCCT sampling could slow V8 coverage | Cap CI unit Tri-Dexel pitch to `0.5 mm` (`1.31 MiB`, `2.7 ms` per 200 moves) and split NAS 979 / ISO 10791-7 tests across focused `it(...)` blocks with shared `beforeAll`/`afterAll` `P-13 = 0` teardown; run high-res `0.25 mm` virtual cut in desktop `bench` |
| **Licensed ISO 10791-7:2020 Text Hygiene** | Committing proprietary standard text/tables violates `NORTH-STAR` & `OWNER-INPUTS` §4 | Clean-room parametric S-rib equation (`buildIso10791SPiece`) with zero copied ISO standard tables or drawings |

### 6.2 Proposed Outline for `docs/decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md` (`@adams`)

1. **Title:** ADR 018: Wave 8 Architecture — Pre-Wave 8 Multi-Axis IR & `P-18` Seam Prep, `M7.2` 3+2/4/5-Axis CAM & Tri-Dexel Collision (`C-01`/`C-04`/`C-08`), `M7.3` `OR-08` 8-Dialect Post-Processors & Back-Plot (`C-07`), and `W8-UI` Multi-Axis CAM Workbench (`P-18 <= 500,000 B`)
2. **Decisions to Lock:**
   - **D1 — Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`):** Additive `CamProgram` IR multi-axis seam (`workplane`, `rtcp`, `feed-mode`, `toolAxis`/`aDeg`/`bDeg`/`inverseTimeFeedPerMin`, `CamMachineKinematicsConfig`), INBOX `@hamilton` #23 multi-region adaptive helical entries in `milling-25d.ts`, `"@sjcad/cam": "*"` in `packages/app/package.json` + lockfile sync, and Hamilton `A4` verified `P-18` reclamation (Lever `1H-d` / safe levers).
   - **D2 — `M7.2` Headless Multi-Axis CAM & Tri-Dexel Collision (`C-01`, `C-04`, `C-08`):** 4 rotary topologies + dual-branch pole avoidance + `maxAxisStepDeg <= 1.0°` subdivision, swarf & simultaneous surfacing via existing `BRepKernel` (`0` WASM rebuild), inline 2-span `Float32Array` Tri-Dexel (`<= 64 MiB` auto / `<= 128 MiB` hard) + SoA BVH stepped-holder/fixture collision (`100%` seeded catch), and strict `P-18` monolith ban on `benchmarks/multiaxis-benchmarks.ts`.
   - **D3 — `M7.3` `OR-08` Modular Post-Processors & Back-Plot (`C-07`):** Shared compact `gcode-core.ts` + table-driven descriptors prioritizing Haas NGC & LinuxCNC/PathPilot first (`reference-default` / `TODO-OWNER`), mandatory `4`-decimal linear & rotary formatting (`0.0001 mm` / `0.0001°`), zero-duplication `@sjcad/interchange` HPGL bridge, and independent forward-kinematic back-plot verifier (`<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis, `<= 1e-3 deg` axis).
   - **D4 — `W8-UI` Multi-Axis CAM Workbench & Execution Topology:** `.ribbon-group-cam-overflow` at `left: 1120px; top: 280px; height: 60px;` (`0.0000%` diff on `01`–`11`), hidden-by-default 3-tab `CamPanel` (`panel-helpers.ts`), `<= 5`-draw-call `cam-overlay.ts`, Worker-only `@sjcad/cam` execution, Layer 2 Script `12`, and wave sequencing choice (8A+8B vs 3-track + Wave 8 Close wiring) reconciling Hamilton `A4`'s measured `P-18 <= 496,000 B` ceiling.
   - **D5 — Dual Build-Gate Sign-Off & Preserved Declared Gaps:** Mandatory `@jay` (`CERTIFIED PASS`) + `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS` Brief `H4`) on every PR; preserve `C-08` Vericut sub-facet, `C-11`, `H-07`, `A-04`, `A-09`, `D-02`, `X-04`, `X-12` as honest `DECLARED-GAP`.
