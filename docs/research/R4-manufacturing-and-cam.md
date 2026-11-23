# R4 — Manufacturing Interchange (Laser, Plotter, STEP) & Multi-Axis CAM Architecture

> **Status:** Phase 0 Research Specification (Authoritative Input to ADR 008 and Milestones 3, 4, 5, and 7)
> **Aligned With:** [NORTH-STAR.md](../architecture/NORTH-STAR.md), [MASTER-ROADMAP.md](../roadmap/MASTER-ROADMAP.md), [ADR 001](../decisions/001-kernel-selection.md), [ADR 002](../decisions/002-app-stack.md), [ADR 003](../decisions/003-workbench-ui.md), [ADR 004](../decisions/004-autonomous-workflow-and-domain-architecture.md)
> **Verified Against:** `occt-wasm ^5.17.2` (`node_modules/occt-wasm/dist/*.d.ts`), `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/document/feature-schema.ts`

---

## 1. Executive Recommendation

SJ Cad adopts a **two-tier, strictly headless manufacturing architecture** inside `packages/kernel` (zero DOM, zero Three.js, off-thread Web Worker execution, canonical IEEE-754 double-precision `mm`, right-handed Z-up):

1. **Tier 1 — Production Universal Interchange (Milestones 3–5):**
   - **Build zero-dependency native serializers** in `packages/kernel/src/export/` for **1:1 true-scale SVG** (LightBurn/RDWorks/Inkscape), **DXF (`AC1009` R12 compatibility & `AC1015` R2000+)**, and **HPGL/PLT** (drag-knife, tangential-knife, pen/creaser plotters) driven by a unified analytic `Export2DDocument` intermediate representation. **Do not** use `occt-wasm`'s built-in `renderShapeSVG`/`toSVG` for manufacturing (it is a pixel-space inspection renderer without real-world `mm` scale, semantic layers, closed paths, or kerf).
   - **Use Clipper2 (`BSL-1.0`) behind an SJ Cad `Polygon2DKernel` port** (`packages/kernel/src/port/polygon-kernel.ts`) for robust integer-scaled (`1 nm` / `1e6` scale) 2D kerf offsetting, hole-collapse detection, and self-intersection trimming. Start with `clipper2-ts` (pure TS, zero WASM startup friction) in Milestone 3 and optionally swap to `clipper2-wasm` in Milestone 7 for high-density adaptive pocketing.
   - **Upgrade STEP export to `occt-wasm` `XCAFDocument`** (encapsulated exclusively in `packages/kernel/src/adapter/occt-wasm-kernel.ts`) to emit ISO-10303-21 **AP214** and **AP242** files with hierarchical assemblies, component placements, named bodies/faces, and sRGB colors — paired with a **Companion Manufacturing Setup Sheet** (`setup-sheet.json` + printable `setup-sheet.md`) that carries WCS/datum frames (`G54`–`G59`), raw stock bounds, material designations, and `horology`/`machining`/`leather` feature tolerances not exposed by `occt-wasm`'s XCAF API.
   - **For Ruida / LightBurn lasers:** Target **1:1 color-coded SVG and DXF** as the canonical, lossless interchange format; defer direct proprietary Ruida `.rd` binary packet generation behind an explicit spike (`Unverified — needs spike`).

2. **Tier 2 — Native In-Browser Multi-Axis CAM & Post-Processors (Milestone 7):**
   - **Reject embedding Kiri:Moto** (monolithic mesh-only architecture, no 5-axis simultaneous, no industrial CNC posts) and **reject relying solely on OpenCAMLib** (strictly 3-axis mesh drop-cutter/waterline, no 2.5D pocketing, no 5-axis).
   - **Build a modular headless CAM engine in `packages/kernel/src/cam/`** combining:
     - **2.5D & Laser/Knife Engine:** `Polygon2DKernel` (Clipper2) + exact analytic B-Rep arc/circle preservation (`G2`/`G3` without faceting) + adaptive/trochoidal engagement limiting + drag/tangential knife kinematics.
     - **3-Axis Surface Engine:** BVH-accelerated triangle/B-Rep drop-cutter & waterline (optionally accelerating mesh drop-cutter via `@opencamlib/opencamlib` behind a `MeshCamKernel` port after a bundling spike) with exact OCCT B-Rep `surfaceNormal`/`pointOnSurface` refinement for horology/machining finishes.
     - **4-Axis Indexed (3+1), 3+2 Positional & 5-Axis Simultaneous Engine:** Frame-transformed 2.5D/3-axis for indexed setups, plus direct B-Rep UV isoparametric/geodesic/swarf contact sampling emitting canonical `(X, Y, Z, I, J, K)` tool-tip + unit tool-axis vectors with BVH gouge/holder collision tilt avoidance and rotary inverse kinematics.
   - **Decouple Toolpath Math from Machine Dialects via Canonical Toolpath IR (`CamProgram` / `ToolpathMove`)** fed into deterministic, pure-function `PostProcessor` modules covering **GRBL**, **LinuxCNC**, **Mach3/4**, **Haas NGC**, **Fanuc**, **Siemens Sinumerik**, **Heidenhain TNC**, and **HPGL/PLT**.
   - **Run Volumetric Stock & Fixture Collision Simulation in Web Workers** using a **Z-map heightfield (`Float32Array`)** for interactive 2.5D/3-axis milling and a **Tri-Dexel** (3 orthogonal dexel grids) volume + BVH shank/holder/fixture collision detector for 4/5-axis undercuts and simultaneous machining.

---

## 2. Candidate Evaluation Matrix

### 2.1 2D Kerf Offsetting, Pocketing & Boolean Engine

| Candidate | License | Headless / Worker | Numeric Robustness & Precision | Performance | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`clipper2-ts`** *(pure TS port of Clipper2)* | `BSL-1.0` | Native ESM, zero WASM glue, Node + Worker | 64-bit integer (`BigInt`/scaled int); at `1e6` scale = `1e-6 mm` (`1 nm`), 100× finer than `horology` (`1e-4 mm`); exact self-intersection & hole-collapse handling | Fast for Tier-1 kerf & leather patterns (< 5 ms/sheet); moderate for 100k-seg adaptive CAM | **Recommended (M3–M5)** behind `Polygon2DKernel` port (`Unverified — needs spike` for exact npm package maintenance & `BigInt` perf) |
| **`clipper2-wasm`** *(C++ Clipper2 via Emscripten)* | `BSL-1.0` | ESM + WASM binary | Identical 64-bit integer Clipper2 math (`1 nm` resolution) | 10–30× faster than JS for dense 2.5D adaptive clearing & nesting | **Recommended upgrade (M7)** behind same `Polygon2DKernel` port (`Unverified — needs spike` for Vite ES Worker asset loading) |
| **`occt-wasm` `offsetWire2D`** | `LGPL-2.1` | Already bundled in `packages/kernel` | Exact analytic arcs/BSplines (`JoinType.Arc \| Tangent \| Intersection`), but sensitive to self-intersecting offsets, narrow bridges, and multi-island trimming | Moderate; WASM arena handle overhead per wire | **Supplementary only** (single-wire exact analytic preview; never primary for multi-loop kerf/pocketing) |
| **Custom floating-point JS offsetter** | Internal | Native ESM | High risk of NaN/sliver/self-intersection failures on acute corners & small holes | Fast | **Rejected** — fails production laser/CAM robustness |

### 2.2 Tier-1 2D Manufacturing Serializers (SVG / DXF / HPGL)

| Candidate | License | True-Scale `mm` & Layers | Arc/Spline Fidelity | Headless / Zero-DOM | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Custom headless writers in `packages/kernel/src/export/`** | Internal (MIT/proprietary) | 100% deterministic `mm` `viewBox`, LightBurn hex codes, R12 (`AC1009`) + R2000 (`AC1015`) `$INSUNITS=4`, HPGL `40 plu/mm` | Exact analytic `LINE`, `ARC`, `CIRCLE`, `LWPOLYLINE` bulge, `SPLINE` or bounded-chord biarc/polyline | 100% headless strict TS, zero deps | **Recommended** — full control over winding, cut order, kerf, and golden test determinism |
| **`occt-wasm` `renderShapeSVG` / `toSVG`** | `MIT OR Apache-2.0` / `LGPL-2.1` | **No** — pixel-space panels (`240px`), auto-scaled, no semantic layers, no `mm` viewBox | Discretized polylines (`wireframe`) only; no closed `Z` contours | Yes | **Rejected for manufacturing** (keep for agent/thumbnail previews only) |
| **Third-party npm DXF writers (`dxf-writer`, `@tarikjabiri/dxf`)** | MIT | Partial; R12 vs R2000 handle/subclass compliance varies | Frequently omit `$INSUNITS`, broken `SPLINE` knot vectors, or missing R12 fallback | Mixed CJS/ESM | **Rejected** — DXF R12/R2000 + SVG + HPGL emitters are compact (~400–700 LOC each) and mission-critical to own |

### 2.3 STEP Interchange (`occt-wasm ^5.17.2` Verified)

| Candidate | Names & Colors | Assembly Hierarchy & Placements | AP203 / AP214 / AP242 & Units | Materials & PMI/GD&T | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`occt-wasm` `exportStep` (current M1)** | No | Flat compound only | Yes (`unit`, `schema`) | No | **Supersede in M3.3** for multi-body & assembly documents |
| **`occt-wasm` `XCAFDocument` + Companion Setup Sheet** | **Yes** (part & sub-shape names + sRGB `Color3`) | **Yes** (`addShape({ assembly: true })`, `addChild({ location })`, `getReferredLabel`, `getLocation`) | **Yes** (`xcafExportSTEPWithOptions(docId, unit, schema)`) | **Via Setup Sheet** (JSON + Markdown keyed by XCAF names) | **Recommended** — maximizes verified `occt-wasm` XCAF API while cleanly supplying WCS, stock, material & precision tolerances |

### 2.4 Tier-2 In-Browser Multi-Axis CAM Kernels

| Candidate | License | 2.5D / Adaptive | 3-Axis Surface | 4-Axis / 5-Axis Simultaneous | B-Rep Awareness | Worker & Headless Fit | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`Clipper2` + Custom Headless B-Rep/Mesh CAM in `packages/kernel/src/cam/`** | Internal + `BSL-1.0` | **Full** (exact arcs + Clipper2 pockets/trochoidal) | **Full** (BVH drop-cutter + B-Rep refinement) | **Full** (3+1, 3+2, 5-axis `XYZ+IJK` via OCCT `surfaceNormal`/`pointOnSurface` + BVH collision) | **Native exact B-Rep** (`horology` `1e-4 mm`) | 100% strict TS + ES Worker | **Recommended Primary Architecture** |
| **`@opencamlib/opencamlib` (WASM)** | `LGPL-2.1` | No | **Strong** (`BatchDropCutter`, `Waterline` on meshes) | **No** (strictly 3-axis) | Mesh-only (STL/triangles) | Emscripten WASM (`Unverified — needs spike` for Vite ES Worker + Node ESM) | **Optional 3-Axis Accelerator** behind `MeshCamKernel` port |
| **`Kiri:Moto` (`GridSpace/grid-apps`)** | `MIT` | Good (mesh-sliced) | Good (mesh-based) | 4-axis rotary/indexed; **No true 5-axis simultaneous** | Mesh-only (`STL`/`OBJ`/`3MF`) | Monolithic app worker, not a strict-TS headless npm kernel | **Rejected as dependency** (architectural reference only) |

### 2.5 Volumetric Stock & Collision Simulation

| Representation | Memory @ Shop Resolution | 3-Axis Speed | Undercuts & 4/5-Axis | Exact Shank/Holder Collision | Recommendation |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Z-Map Heightfield (`Float32Array`)** | `1024×1024` = **4 MB** | Interactive (> 60 fps) | **No** (single Z per XY) | Pair with swept-cylinder vs Z-map check | **Recommended for 2.5D & 3-Axis** |
| **Tri-Dexel (3 orthogonal dexel grids: X, Y, Z)** | `512×512×3` (~12–30 MB typical) | Fast incremental Worker updates | **Yes** (arbitrary 4/5-axis & undercuts) | Exact swept-volume boolean + BVH fixture/holder check | **Recommended for 4-Axis & 5-Axis** |
| **Dense 3D Voxel Grid** | `512³ × 4B` = **512 MB** (prohibitive in browser) | Slow | Yes | Yes | **Rejected** (exceeds browser Worker memory budget) |
| **Sparse Block SDF / Octree** | Adaptive (~15–60 MB) | Moderate | Yes | Smooth distance queries | **Secondary fallback** if dual-contouring visualization is needed |

---

## 3. Exact Kernel & Data Contracts

All interfaces below are **100% headless** (`packages/kernel/src/`, `"lib": ["ES2023", "ESNext.Disposable"]`, `"types": []`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`). Canonical units are **millimeters (`mm`)**, angles in **radians** unless explicitly suffixed `Deg`, right-handed Z-up (`Vec3 = readonly [number, number, number]`).

### 3.1 Shared Precision, Geometry & Semantic Layer Types (`packages/kernel/src/export/export-2d-schema.ts`)

```typescript
import type { BoundingBox, FeatureId, ShapeId, StepExportOptions, Vec3 } from '../port/brep-kernel.js';

/** Canonical domain precision profiles shared across R1–R4 (NORTH-STAR.md). */
export type PrecisionProfileId = 'horology' | 'machining' | 'leather';

/** Immutable 2D Cartesian coordinate or vector in canonical millimeters (+X right, +Y up). */
export type Vec2 = readonly [number, number];

/** Unit-length 3D direction vector in canonical Z-up coordinates. */
export type UnitVec3 = readonly [number, number, number];

/** Row-major 3x4 affine transform: [r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz]. */
export type Mat3x4 = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

/** sRGB color components in [0, 1] matching XCAF/STEP and CSS hex conversion. */
export type ColorRgb = readonly [number, number, number];

/** Canonical SJ Cad semantic 2D manufacturing operation layers. */
export type OperationLayer =
  | 'cut'
  | 'score'
  | 'engrave'
  | 'stitch'
  | 'pen'
  | 'knife'
  | 'crease'
  | 'construction';

/** Analytic 2D curve primitives preserved losslessly until target format lowering. */
export type Curve2D =
  | { readonly kind: 'line'; readonly start: Vec2; readonly end: Vec2 }
  | {
      readonly kind: 'arc';
      readonly center: Vec2;
      readonly radius: number;
      /** Start angle in radians measured CCW from +X. */
      readonly startAngle: number;
      /** Signed sweep angle in radians (>0 CCW, <0 CW); |sweepAngle| <= 2*PI. */
      readonly sweepAngle: number;
    }
  | { readonly kind: 'circle'; readonly center: Vec2; readonly radius: number }
  | {
      readonly kind: 'cubic-bezier';
      readonly p0: Vec2;
      readonly p1: Vec2;
      readonly p2: Vec2;
      readonly p3: Vec2;
    }
  | {
      readonly kind: 'bspline';
      readonly degree: number;
      readonly poles: readonly Vec2[];
      readonly weights?: readonly number[] | undefined;
      readonly knots: readonly number[];
      readonly multiplicities: readonly number[];
      readonly periodic: boolean;
    }
  | { readonly kind: 'polyline'; readonly points: readonly Vec2[]; readonly closed: boolean };

/** Topological role of a 2D contour for kerf offset direction and cut ordering. */
export type ContourRole = 'outer' | 'hole' | 'open' | 'mark';

/** Ordered sequence of analytic 2D curves forming a single continuous path or closed loop. */
export interface Contour2D {
  readonly id: string;
  readonly role: ContourRole;
  readonly closed: boolean;
  /** Nesting depth: 0 = outermost part boundary, 1 = hole in outer, 2 = island in hole, etc. */
  readonly nestingDepth: number;
  /** Enclosing contour ID when nestingDepth > 0 (enforces inner-before-outer cutting). */
  readonly parentContourId?: string | undefined;
  /** Curves ordered head-to-tail; closed outer contours normalized CCW, holes CW in CAD (+Y up). */
  readonly curves: readonly Curve2D[];
  /** Optional stitch/feature metadata (e.g. pricking-iron slit angle or punch diameter). */
  readonly metadata?: Readonly<Record<string, string | number | boolean>> | undefined;
}

/** Named semantic operation layer in a 2D manufacturing sheet. */
export interface Layer2D {
  readonly operation: OperationLayer;
  readonly name: string;
  readonly contours: readonly Contour2D[];
  /** Optional explicit hex override; defaults to active palette preset (e.g. LightBurn C00–C06, T1). */
  readonly strokeHexOverride?: string | undefined;
  /** Optional DXF AutoCAD Color Index override (1–255). */
  readonly dxfAciOverride?: number | undefined;
  /** Optional HPGL pen/tool slot override (1–8). */
  readonly hpglPenOverride?: number | undefined;
}

/** Optional 2D annotation text placed on construction/pen/engrave layers. */
export interface TextAnnotation2D {
  readonly text: string;
  readonly position: Vec2;
  readonly heightMm: number;
  readonly rotationRad?: number | undefined;
  readonly operation: 'pen' | 'engrave' | 'construction';
}

/** Canonical headless 2D manufacturing document consumed by SVG, DXF, and HPGL exporters. */
export interface Export2DDocument {
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly units: 'mm';
  /** Exact 2D bounding box of all output geometry in CAD (+Y up) mm coordinates. */
  readonly bounds: { readonly min: Vec2; readonly max: Vec2 };
  readonly layers: readonly Layer2D[];
  readonly annotations?: readonly TextAnnotation2D[] | undefined;
  /** Source feature or pattern identifiers for traceability. */
  readonly sourceFeatureIds?: readonly FeatureId[] | undefined;
}
```

### 3.2 Tier-1 Exporter Options (`SVG`, `DXF`, `HPGL/PLT`) (`packages/kernel/src/export/export-options.ts`)

```typescript
import type { OperationLayer } from './export-2d-schema.js';

export type LaserPalettePreset = 'lightburn-default' | 'trotec-epilog' | 'rdworks-default';
export type KerfJoinMode = 'round' | 'miter' | 'bevel';

/** Kerf compensation configuration applied prior to serialization. */
export interface KerfCompensationOptions {
  /** Total kerf width in mm (half-kerf = kerfWidthMm / 2 applied outward to outer, inward to hole). */
  readonly kerfWidthMm: number;
  /** Which operations receive kerf compensation (default: ['cut']). */
  readonly applyToOperations?: readonly OperationLayer[] | undefined;
  /** Corner join style for outward offsets (default: 'round'). */
  readonly joinMode?: KerfJoinMode | undefined;
  /** Miter limit multiple when joinMode === 'miter' (default: 2.0). */
  readonly miterLimit?: number | undefined;
}

/** Options for 1:1 true-scale production SVG export. */
export interface SvgExportOptions {
  readonly palette?: LaserPalettePreset | undefined;
  /** Uniform white-space border around geometry in mm (default: 5.0). */
  readonly marginMm?: number | undefined;
  /** Hairline stroke width in mm (default: 0.05; Trotec uses 0.01). */
  readonly strokeWidthMm?: number | undefined;
  /** Decimal digits for mm coordinates (default: horology=5, machining=4, leather=3). */
  readonly precisionDigits?: number | undefined;
  /** Maximum chord error in mm when lowering BSplines to cubic Beziers/polylines. */
  readonly curveToleranceMm?: number | undefined;
  readonly kerf?: KerfCompensationOptions | undefined;
  /** Emit inner holes before enclosing outer contours (default: true). */
  readonly orderInnerBeforeOuter?: boolean | undefined;
  /** Include non-output construction layer (default: true -> LightBurn T1 #F36926). */
  readonly includeConstruction?: boolean | undefined;
}

export type DxfVersion = 'AC1009' | 'AC1015';
export type DxfSplineMode = 'native' | 'biarc' | 'polyline';

/** Options for production DXF R12 (AC1009) and R2000+ (AC1015) export. */
export interface DxfExportOptions {
  /** 'AC1009' (R12 legacy compatibility) or 'AC1015' (R2000+ default). */
  readonly version: DxfVersion;
  /**
   * How NURBS/BSplines are emitted. Forced to 'biarc' or 'polyline' when version === 'AC1009'
   * because R12 does not support SPLINE entities.
   */
  readonly splineMode?: DxfSplineMode | undefined;
  /** Maximum chord error in mm for biarc/polyline approximation (derived from PrecisionProfileId if omitted). */
  readonly chordToleranceMm?: number | undefined;
  /** Use LWPOLYLINE with bulges in AC1015 (default: true); ignored in AC1009 (uses LINE/ARC/POLYLINE). */
  readonly preferLwPolyline?: boolean | undefined;
  readonly kerf?: KerfCompensationOptions | undefined;
  readonly orderInnerBeforeOuter?: boolean | undefined;
  readonly includeConstruction?: boolean | undefined;
  /** Output unit header: 'mm' ($INSUNITS=4, $MEASUREMENT=1) or 'in' ($INSUNITS=1, $MEASUREMENT=0). */
  readonly outputUnits?: 'mm' | 'in' | undefined;
}

/** Drag-knife kinematic compensation parameters (swivel blade trailing spindle center). */
export interface DragKnifeOptions {
  readonly mode: 'drag';
  /** Distance from spindle swivel axis to blade cutting tip in mm (e.g. 0.25–2.0 mm). */
  readonly bladeOffsetMm: number;
  /** Extra linear overshoot past corner vertices in mm to guarantee clean fiber separation (default: 0.15). */
  readonly cornerOvercutMm?: number | undefined;
  /** Minimum corner deflection angle in degrees that triggers a swivel arc (default: 10). */
  readonly swivelAngleThresholdDeg?: number | undefined;
  /** Optional closed-loop start/end overlap in mm (default: 0.5). */
  readonly loopOverlapMm?: number | undefined;
}

/** Powered tangential / oscillating knife parameters (active 4th C-axis orientation). */
export interface TangentialKnifeOptions {
  readonly mode: 'tangential';
  /** Corner angle change in degrees above which blade lifts before rotating C-axis (default: 20). */
  readonly liftAngleThresholdDeg: number;
  /** Optional overcut past corner before lifting in mm (default: 0.2). */
  readonly cornerOvercutMm?: number | undefined;
}

export type KnifeCompensationOptions = DragKnifeOptions | TangentialKnifeOptions;

/** Per-tool HPGL plotter channel parameters. */
export interface HpglToolSlotConfig {
  readonly penNumber: number; // 1..8 -> SP<n>;
  readonly velocityCmPerSec?: number | undefined; // VS<v>;
  readonly forceGrams?: number | undefined; // FS<f>;
}

/** Options for HPGL/PLT (40 plotter units / mm = 1016 units / inch) export. */
export interface HpglExportOptions {
  /** Plotter units per mm (standard HPGL = 40; 1 plu = 0.025 mm). */
  readonly unitsPerMm?: number | undefined;
  /** Maximum chord error in mm when linearizing arcs/splines to PA/PD vectors (default: 0.025). */
  readonly chordToleranceMm?: number | undefined;
  readonly knifeCompensation?: KnifeCompensationOptions | undefined;
  /** Map semantic operations to HPGL pen/tool slots. */
  readonly toolSlotMap?: Readonly<Partial<Record<OperationLayer, HpglToolSlotConfig>>> | undefined;
  readonly originOffsetMm?: readonly [number, number] | undefined;
  readonly orderInnerBeforeOuter?: boolean | undefined;
}

/** Structured diagnostic returned alongside every 2D export (e.g. collapsed kerf holes, tight drag-knife radii). */
export interface ExportDiagnostic {
  readonly severity: 'info' | 'warning' | 'error';
  readonly code:
    | 'KERF_FEATURE_COLLAPSED'
    | 'OPEN_CUT_CONTOUR'
    | 'DRAG_KNIFE_TIGHT_RADIUS'
    | 'R12_SPLINE_LOWERED'
    | 'DEGENERATE_CURVE_SKIPPED';
  readonly message: string;
  readonly contourId?: string | undefined;
}

export interface Export2DResult {
  readonly content: string;
  readonly mimeType: 'image/svg+xml' | 'application/dxf' | 'application/vnd.hp-hpgl';
  readonly diagnostics: readonly ExportDiagnostic[];
  readonly stats: {
    readonly contourCount: number;
    readonly closedContourCount: number;
    readonly totalPathLengthMm: number;
    readonly boundingBoxMm: { readonly min: readonly [number, number]; readonly max: readonly [number, number] };
  };
}
```

### 3.3 XCAF STEP AP214/AP242 & Manufacturing Setup Sheet (`packages/kernel/src/export/step-setup-sheet.ts`)

```typescript
import type { BoundingBox, FeatureId, ShapeId, StepExportOptions, Vec3 } from '../port/brep-kernel.js';
import type { ColorRgb, Mat3x4, PrecisionProfileId, UnitVec3 } from './export-2d-schema.js';

/** Hierarchical node written into occt-wasm XCAFDocument for AP214/AP242 STEP export. */
export interface StepAssemblyNode {
  readonly id: string;
  readonly name: string;
  readonly shapeId?: ShapeId | undefined;
  readonly color?: ColorRgb | undefined;
  readonly transform?: Mat3x4 | undefined;
  readonly children?: readonly StepAssemblyNode[] | undefined;
  /** Optional named/colored sub-shapes (e.g. datum faces, jewel seats) on leaf part nodes. */
  readonly taggedSubShapes?: readonly {
    readonly shapeId: ShapeId;
    readonly name: string;
    readonly color?: ColorRgb | undefined;
  }[] | undefined;
}

export interface StepAssemblyExportOptions extends StepExportOptions {
  /** Output length unit written to STEP header (default: 'mm'). */
  readonly unit?: 'mm' | 'in' | undefined;
  /** Root assembly name written to XCAF root label. */
  readonly rootName: string;
}

/** Work Coordinate System (G54–G59 / extended G54.1 Pn) frame relative to CAD world Z-up origin. */
export interface WcsDatumFrame {
  readonly id: string;
  readonly gCodeOffset: 'G54' | 'G55' | 'G56' | 'G57' | 'G58' | 'G59' | `G54.1 P${number}`;
  readonly label: string;
  /** Origin of WCS in CAD world mm. */
  readonly originMm: Vec3;
  /** Right-handed orthonormal basis vectors in CAD world coordinates. */
  readonly xAxis: UnitVec3;
  readonly yAxis: UnitVec3;
  readonly zAxis: UnitVec3;
  /** Primary datum callouts (A/B/C) referencing XCAF body/face names. */
  readonly datumRefs?: Readonly<Partial<Record<'A' | 'B' | 'C', string>>> | undefined;
}

/** Raw machining stock specification (bar, plate, cylinder, or near-net casting/B-Rep). */
export interface StockDefinition {
  readonly kind: 'box' | 'cylinder' | 'from-shape';
  readonly materialName: string;
  readonly materialGrade?: string | undefined; // e.g. 'CuZn39Pb3 (Brass 360)', '6061-T6', '316L', 'Veg-Tan 2.0mm'
  /** Exact stock bounding box in WCS or world mm. */
  readonly boundingBoxMm: BoundingBox;
  /** Cylinder diameter & length when kind === 'cylinder'. */
  readonly cylinderDiameterMm?: number | undefined;
  readonly cylinderLengthMm?: number | undefined;
  /** Per-side machining allowance added beyond finished part extents in mm. */
  readonly allowanceMm?: {
    readonly xPlus: number;
    readonly xMinus: number;
    readonly yPlus: number;
    readonly yMinus: number;
    readonly zTop: number;
    readonly zBottom: number;
  } | undefined;
}

/** Critical manufacturing tolerance callout linked to XCAF body/face names. */
export interface CriticalFeatureTolerance {
  readonly id: string;
  /** Must match XCAF sub-shape or body name in the companion STEP file. */
  readonly targetStepEntityName: string;
  readonly featureDescription: string;
  readonly calloutType:
    | 'diameter'
    | 'distance'
    | 'flatness'
    | 'parallelism'
    | 'perpendicularity'
    | 'concentricity'
    | 'true-position'
    | 'surface-finish-ra';
  readonly nominalMm: number;
  readonly upperTolMm: number;
  readonly lowerTolMm: number;
  readonly datumRef?: string | undefined;
  readonly inspectionNote?: string | undefined;
}

/** Companion machine-readable + printable Setup Sheet shipped alongside AP214/AP242 STEP files. */
export interface ManufacturingSetupSheet {
  readonly schemaVersion: '1.0.0';
  readonly documentName: string;
  readonly companionStepFilename: string;
  readonly stepSchema: 'AP203' | 'AP214' | 'AP242';
  readonly precisionProfile: PrecisionProfileId;
  readonly canonicalUnits: 'mm';
  readonly displayUnits: 'mm' | 'um' | 'in';
  readonly generatedAtIso: string;
  readonly partBoundsMm: BoundingBox;
  readonly stock: StockDefinition;
  readonly setups: readonly {
    readonly setupNumber: number;
    readonly name: string;
    readonly wcs: WcsDatumFrame;
    readonly workholdingNote: string;
    readonly machiningAxisCount: '2.5D' | '3-axis' | '3+1' | '3+2' | '5-axis';
    readonly notes?: readonly string[] | undefined;
  }[];
  readonly criticalTolerances: readonly CriticalFeatureTolerance[];
  readonly sourceFeatureIds: readonly FeatureId[];
}
```

### 3.4 Tier-2 Multi-Axis CAM, Canonical Toolpath IR & Post-Processor Contracts (`packages/kernel/src/cam/cam-schema.ts`)

```typescript
import type { FeatureId, Vec3 } from '../port/brep-kernel.js';
import type { PrecisionProfileId, UnitVec3 } from '../export/export-2d-schema.js';
import type { KnifeCompensationOptions } from '../export/export-options.js';
import type { StockDefinition, WcsDatumFrame } from '../export/step-setup-sheet.js';

export type CamToolKind =
  | 'flat-endmill'
  | 'ball-endmill'
  | 'bull-endmill'
  | 'chamfer-mill'
  | 'drill'
  | 'tap'
  | 'micro-endmill'
  | 'laser-beam'
  | 'drag-knife'
  | 'tangential-knife'
  | 'pen';

/** Parametric cutting tool & holder definition for toolpath math and collision checking. */
export interface ToolDefinition {
  readonly id: string;
  readonly toolNumber: number; // T<n>
  readonly lengthOffsetRegister: number; // H<n>
  readonly diameterOffsetRegister: number; // D<n>
  readonly name: string;
  readonly kind: CamToolKind;
  readonly diameterMm: number;
  readonly cornerRadiusMm?: number | undefined; // 0 for flat, D/2 for ball, r for bull-nose
  readonly tipAngleDeg?: number | undefined; // e.g. 118° drill, 90° chamfer
  readonly fluteLengthMm: number;
  readonly shoulderLengthMm: number;
  readonly shankDiameterMm: number;
  readonly overallStickoutMm: number;
  readonly fluteCount?: number | undefined;
  /** Axisymmetric holder profile segments (bottom-to-top) for 3/4/5-axis collision checks. */
  readonly holderProfile?: readonly { readonly heightMm: number; readonly diameterMm: number }[] | undefined;
  /** Default cutting speeds & feeds. */
  readonly defaults: {
    readonly spindleRpm: number;
    readonly feedCutMmPerMin: number;
    readonly feedPlungeMmPerMin: number;
    readonly feedRampMmPerMin?: number | undefined;
    readonly coolant: 'off' | 'flood' | 'mist' | 'air' | 'through-spindle';
  };
}

export type CoolantMode = 'off' | 'flood' | 'mist' | 'air' | 'through-spindle';

/** Top-level CAM Setup referencing target bodies, raw stock, fixtures, and WCS. */
export interface CamSetup {
  readonly id: string;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly targetFeatureIds: readonly FeatureId[];
  readonly fixtureFeatureIds?: readonly FeatureId[] | undefined;
  readonly stock: StockDefinition;
  readonly wcs: WcsDatumFrame;
  readonly clearanceHeightMm: number;
  readonly retractHeightMm: number;
  readonly operations: readonly CamOperation[];
}

export interface CamOperationBase {
  readonly id: string;
  readonly name: string;
  readonly toolId: string;
  readonly enabled: boolean;
  /** Radial & axial stock left for subsequent finishing passes (mm). */
  readonly stockToLeaveRadialMm: number;
  readonly stockToLeaveAxialMm: number;
  /** Chordal discretization tolerance in mm (defaults from PrecisionProfileId). */
  readonly toleranceMm: number;
  readonly coolant: CoolantMode;
  readonly spindleRpm: number;
  readonly feedCutMmPerMin: number;
  readonly feedPlungeMmPerMin: number;
}

/** Discriminated union of all Tier-2 CAM machining operations (2.5D through 5-axis simultaneous). */
export type CamOperation =
  | (CamOperationBase & {
      readonly kind: '2d-contour';
      readonly contourIds: readonly string[];
      readonly side: 'outside' | 'inside' | 'center';
      readonly stepdownMm: number;
      readonly topZMm: number;
      readonly bottomZMm: number;
      readonly leadInRadiusMm?: number | undefined;
      readonly tabs?: { readonly count: number; readonly widthMm: number; readonly heightMm: number } | undefined;
    })
  | (CamOperationBase & {
      readonly kind: '2d-pocket' | '2d-adaptive';
      readonly boundaryContourIds: readonly string[];
      readonly stepdownMm: number;
      readonly stepoverMm: number;
      readonly topZMm: number;
      readonly bottomZMm: number;
      /** Max cutter engagement angle in degrees for adaptive/trochoidal clearing (e.g. 40°). */
      readonly maxEngagementDeg?: number | undefined;
      readonly rampStyle: 'helix' | 'zig-zag' | 'plunge';
    })
  | (CamOperationBase & {
      readonly kind: 'drill';
      readonly holes: readonly { readonly center: Vec3; readonly depthMm: number }[];
      readonly cycle: 'spot' | 'standard' | 'peck' | 'chip-break' | 'rigid-tap';
      readonly peckDepthMm?: number | undefined;
      readonly threadPitchMm?: number | undefined;
    })
  | (CamOperationBase & {
      readonly kind: '3d-parallel' | '3d-waterline' | '3d-scallop';
      readonly stepoverMm: number;
      readonly stepdownMm?: number | undefined;
      readonly targetScallopHeightMm?: number | undefined;
      readonly passAngleDeg?: number | undefined;
      readonly boundaryIds?: readonly string[] | undefined;
    })
  | (CamOperationBase & {
      readonly kind: '4-axis-indexed' | '3plus2-positional';
      /** Local tilted work plane relative to setup WCS. */
      readonly indexedFrame: {
        readonly originMm: Vec3;
        readonly zAxis: UnitVec3;
        readonly xAxis: UnitVec3;
      };
      readonly childOperations: readonly CamOperation[];
    })
  | (CamOperationBase & {
      readonly kind: '5-axis-surface' | '5-axis-swarf';
      readonly targetFaceRefs: readonly string[];
      readonly stepoverMm: number;
      readonly leadAngleDeg: number;
      readonly tiltAngleDeg: number;
      readonly collisionAvoidance: 'tilt-away' | 'retract' | 'report-only';
      readonly maxAxisStepDeg: number;
    })
  | (CamOperationBase & {
      readonly kind: 'laser-vector' | 'knife-vector';
      readonly contourIds: readonly string[];
      readonly powerPercent?: number | undefined;
      readonly passes?: number | undefined;
      readonly kerfWidthMm?: number | undefined;
      readonly knifeCompensation?: KnifeCompensationOptions | undefined;
    });

/**
 * Controller-agnostic Canonical Toolpath IR move union.
 * All positions are Tool Tip Center Points (TCP) in the active WCS in canonical mm.
 * Multi-axis moves carry unit tool-axis vector IJK pointing from tool tip toward spindle nose.
 */
export type ToolpathMove =
  | { readonly kind: 'comment'; readonly text: string }
  | { readonly kind: 'wcs'; readonly gCodeOffset: WcsDatumFrame['gCodeOffset'] }
  | {
      readonly kind: 'tool-change';
      readonly toolNumber: number;
      readonly lengthOffsetRegister: number;
      readonly diameterOffsetRegister: number;
      readonly toolName: string;
    }
  | { readonly kind: 'spindle'; readonly state: 'cw' | 'ccw' | 'off'; readonly rpm: number }
  | { readonly kind: 'coolant'; readonly mode: CoolantMode }
  | { readonly kind: 'dwell'; readonly seconds: number }
  | {
      readonly kind: 'rotary-index';
      /** Target tool plane orientation in Setup WCS (post-processor lowers to G68.2/G254/CYCLE800/PLANE SPATIAL or A/B/C). */
      readonly originMm: Vec3;
      readonly xAxis: UnitVec3;
      readonly zAxis: UnitVec3;
      readonly cancel?: boolean | undefined;
    }
  | { readonly kind: 'rapid'; readonly target: Vec3; readonly toolAxis?: UnitVec3 | undefined }
  | {
      readonly kind: 'linear';
      readonly target: Vec3;
      readonly feedMmPerMin: number;
      readonly motionRole: 'lead-in' | 'cut' | 'plunge' | 'ramp' | 'lead-out' | 'link';
    }
  | {
      readonly kind: 'arc';
      readonly plane: 'G17' | 'G18' | 'G19';
      readonly direction: 'cw' | 'ccw';
      readonly target: Vec3;
      /** Incremental center offset from move start point (I, J, K). */
      readonly centerOffset: Vec3;
      readonly feedMmPerMin: number;
    }
  | {
      readonly kind: 'multi-axis';
      /** Tool-tip position in WCS (mm). */
      readonly target: Vec3;
      /** Unit vector pointing from tool tip up along tool axis (+Z in tool frame). */
      readonly toolAxis: UnitVec3;
      readonly feedMmPerMin: number;
      readonly tcpcEnabled: boolean;
    }
  | {
      readonly kind: 'laser-power';
      readonly powerPercent: number; // 0..100
      readonly enabled: boolean;
    }
  | {
      readonly kind: 'canned-drill';
      readonly cycle: 'spot' | 'standard' | 'peck' | 'chip-break' | 'rigid-tap';
      readonly target: Vec3;
      readonly retractZMm: number;
      readonly peckDepthMm?: number | undefined;
      readonly dwellSec?: number | undefined;
      readonly feedMmPerMin: number;
    };

/** Complete evaluated CAM program ready for simulation and deterministic post-processing. */
export interface CamProgram {
  readonly programId: string;
  readonly programNumber: number; // e.g. O1001 for Fanuc/Haas
  readonly setupId: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly units: 'mm';
  readonly toolsUsed: readonly ToolDefinition[];
  readonly operations: readonly {
    readonly operationId: string;
    readonly operationName: string;
    readonly moves: readonly ToolpathMove[];
    readonly estimatedTimeSec: number;
    readonly totalCutLengthMm: number;
  }[];
}

export type PostProcessorDialectId =
  | 'grbl'
  | 'linuxcnc'
  | 'mach3'
  | 'mach4'
  | 'haas-ngc'
  | 'fanuc'
  | 'siemens-sinumerik'
  | 'heidenhain-tnc'
  | 'hpgl-plt';

export type MachineRotaryTopology =
  | '3-axis'
  | '4-axis-a'
  | '4-axis-b'
  | '5-axis-ac-trunnion'
  | '5-axis-bc-trunnion'
  | '5-axis-bc-head-table'
  | '5-axis-ab-head-head';

/** Kinematic configuration for multi-axis inverse kinematics and post-processing. */
export interface MachineKinematicsConfig {
  readonly topology: MachineRotaryTopology;
  readonly pivotToGaugeLengthMm?: number | undefined;
  readonly primaryAxisName?: 'A' | 'B' | 'C' | undefined;
  readonly secondaryAxisName?: 'A' | 'B' | 'C' | undefined;
  readonly primaryLimitsDeg?: readonly [number, number] | undefined;
  readonly secondaryLimitsDeg?: readonly [number, number] | undefined;
  readonly maxRapidMmPerMin: number;
  readonly supportsTcpc: boolean;
  readonly supportsTiltedWorkPlane: boolean;
  readonly supportsInverseTimeFeed: boolean;
  readonly arcPlaneSupport: boolean;
}

export interface PostProcessOptions {
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly lineNumbers?: boolean | undefined;
  readonly lineNumberIncrement?: number | undefined;
  readonly includeComments?: boolean | undefined;
  readonly hsmSmoothingMode?: 'rough' | 'medium' | 'finish' | 'off' | undefined;
  readonly machine: MachineKinematicsConfig;
}

export interface PostProcessResult {
  readonly dialect: PostProcessorDialectId;
  readonly fileExtension: '.nc' | '.ngc' | '.tap' | '.mpf' | '.h' | '.plt';
  readonly code: string;
  readonly lineCount: number;
  readonly warnings: readonly string[];
}

/** Pure, stateless, deterministic Post-Processor contract in packages/kernel/src/cam/posts/. */
export interface PostProcessor {
  readonly dialect: PostProcessorDialectId;
  readonly displayName: string;
  readonly defaultExtension: PostProcessResult['fileExtension'];
  validateProgram(program: CamProgram, options: PostProcessOptions): readonly string[];
  postProcess(program: CamProgram, options: PostProcessOptions): PostProcessResult;
}
```

### 3.5 `BRepKernel` Port Additions Required (`packages/kernel/src/port/brep-kernel.ts`)

To preserve strict adapter isolation (ADR 001), all `occt-wasm` XCAF/projection/section/surface calls are exposed only through SJ Cad-owned methods on `BRepKernel`:

```typescript
export interface ProjectedEdgesResult {
  readonly visibleOutline: ShapeId;
  readonly visibleSmooth: ShapeId;
  readonly visibleSharp: ShapeId;
  readonly hiddenOutline: ShapeId;
  readonly hiddenSmooth: ShapeId;
  readonly hiddenSharp: ShapeId;
}

export interface BRepKernelManufacturingExtensions {
  // Tier-1 STEP XCAF + Round-Trip
  exportStepAssembly(root: StepAssemblyNode, options: StepAssemblyExportOptions): string;
  importStep(stepText: string): ShapeId;
  importStepAssembly(stepText: string): {
    readonly rootName: string;
    readonly parts: readonly {
      readonly name: string;
      readonly color: ColorRgb | null;
      readonly transform: Mat3x4;
      readonly shapeId: ShapeId;
    }[];
  };
  // Tier-1 Exact 2D Extraction (for SVG / DXF / HPGL)
  sectionPlane(shapeId: ShapeId, origin: Vec3, normal: Vec3): ShapeId;
  projectEdgesHlr(shapeId: ShapeId, viewOrigin: Vec3, viewDirection: Vec3, xAxis?: Vec3): ProjectedEdgesResult;
  extractCurves2D(wireOrEdgeCompoundId: ShapeId, planeOrigin: Vec3, planeNormal: Vec3, planeX: Vec3): readonly Curve2D[];
  // Tier-2 CAM B-Rep Surface Queries
  sampleSurfacePointAndNormal(faceId: ShapeId, u: number, v: number): { readonly point: Vec3; readonly normal: UnitVec3 };
  distanceBetween(shapeA: ShapeId, shapeB: ShapeId): number;
}
```

> **DocumentSession & Undo/Redo Invariant:** `CamSetup`, `CamOperation`, and `ToolDefinition` assignments live inside serializable `DocumentState` and mutate exclusively through `DocumentCommand` (`ADD_CAM_SETUP`, `UPDATE_CAM_OPERATION`, `DELETE_CAM_OPERATION`, etc.). Evaluated `CamProgram` toolpaths and `Export2DResult` outputs are pure, deterministic derived artifacts cached by parameter signature (never mutating undo history on export).

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Laser Cutters (LightBurn & RDWorks / Ruida)

#### 4.1.1 1:1 True-Scale SVG Specification
1. **Explicit Physical Dimensions (Zero DPI Ambiguity):**
   - Never rely on CSS 96 DPI vs Illustrator 72 DPI pixel scaling. Always emit explicit `mm` units on `width`/`height` matching the numeric `viewBox` 1:1:
     ```xml
     <svg xmlns="http://www.w3.org/2000/svg"
          width="142.500mm" height="88.000mm"
          viewBox="0 0 142.500 88.000">
     ```
2. **CAD `+Y`-Up to SVG `+Y`-Down Transform (Zero Mirroring Error):**
   - Given geometry bounds $[x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}]$ and uniform margin $m \ge 0$:
     $$W = (x_{\max} - x_{\min}) + 2m, \qquad H = (y_{\max} - y_{\min}) + 2m$$
     $$x_{\text{svg}} = (x - x_{\min}) + m, \qquad y_{\text{svg}} = (y_{\max} - y) + m$$
   - **Bake coordinates directly into primitives** (`<path>`, `<circle>`, `<line>`). Do **not** wrap output in `<g transform="scale(1,-1)">` because legacy RDWorks/plotter SVG importers misparse nested affine transforms and invert text/arc flags.
   - **Arc Sweep-Flag Inversion Rule:** Because $y \mapsto y_{\max} - y + m$ reflects the 2D plane:
     - CAD CCW arc ($\Delta\theta > 0$) $\implies$ SVG `sweep-flag = 0`.
     - CAD CW arc ($\Delta\theta < 0$) $\implies$ SVG `sweep-flag = 1`.
     - `large-arc-flag = |Δθ| > π ? 1 : 0`.
     - Full circles ($|\Delta\theta| \approx 2\pi$) MUST emit `<circle cx="..." cy="..." r="..."/>` (or two $180^\circ$ `A` commands when kerf-merged into a compound `<path>`), never a single zero-chord `A` arc.
3. **Deterministic LightBurn Color Palette & DXF ACI Mapping:**
   LightBurn automatically assigns imported SVG/DXF vectors to layer channels by exact RGB/hex match. Verified LightBurn palette hex values:

   | SJ Cad `OperationLayer` | LightBurn Layer | Verified Hex | RGB | DXF Layer Name | DXF ACI | Default Kerf | Cut Priority |
   | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
   | `engrave` | `C02` (Red) | `#FF0000` | `255, 0, 0` | `ENGRAVE` | `1` (Red) | `0` | 1 (First) |
   | `score` | `C01` (Blue) | `#0000FF` | `0, 0, 255` | `SCORE` | `5` (Blue) | `0` | 2 |
   | `crease` | `C04` (Yellow) | `#D0D000` | `208, 208, 0` | `CREASE` | `2` (Yellow) | `0` | 3 |
   | `pen` | `C06` (Cyan) | `#00E0E0` | `0, 224, 224` | `PEN` | `4` (Cyan) | `0` | 4 |
   | `stitch` | `C03` (Green) | `#00E000` | `0, 224, 0` | `STITCH` | `3` (Green) | `0` | 5 |
   | `knife` | `C05` (Orange) | `#FF8000` | `255, 128, 0` | `KNIFE` | `30` (Orange) | Optional | 6 |
   | `cut` | `C00` (Black) | `#000000` | `0, 0, 0` | `CUT` | `7` (Blk/Wht) | `±k/2` | 7 (Last) |
   | `construction` | `T1` (Tool 1, non-output) | `#F36926` | `243, 105, 38` | `CONSTRUCTION` | `8` (Gray) | `0` | Non-output |

   *(Secondary preset `trotec-epilog`: swaps `cut` to `#FF0000` `stroke-width="0.01mm"` and `engrave` to `#000000`; `T2` `#0C96D9` is reserved for sheet/hide boundary frames.)*

4. **Closed-Path Integrity, Winding & Cut Ordering:**
   - Every closed contour MUST end with explicit SVG `Z` (`closepath`), `fill="none"`, and matching start/end vertices within `1e-6 mm` (eliminating LightBurn "open shape" join failures).
   - **Signed-Area Winding Normalization (in canonical CAD `+Y`-up space):**
     $$A = \frac{1}{2}\sum_{i=0}^{n-1}(x_i y_{i+1} - x_{i+1} y_i)$$
     - `role === 'outer'` (even `nestingDepth`) $\implies$ force **CCW** ($A > 0$).
     - `role === 'hole'` (odd `nestingDepth`) $\implies$ force **CW** ($A < 0$).
   - **Inner-Holes-Before-Outer-Cut Ordering:** Sort contours within every cutting layer by descending `nestingDepth` (deepest holes first, outer perimeter `depth = 0` last), with nearest-neighbor greedy travel optimization within each depth band.

5. **Exact Kerf Compensation Math:**
   - Let laser beam kerf width be $k \ge 0$ (e.g. $0.15\text{ mm}$ CO₂ on leather/plywood; $0.03\text{ mm}$ fiber on horology brass). Half-kerf is $\delta = k / 2$.
   - **Exterior contour (`role === 'outer'`):** Offset **outward** by $+\delta$ (part grows in programmed path by $k/2$ per side so finished cut equals exact CAD dimension).
   - **Interior hole (`role === 'hole'`):** Offset **inward** by $-\delta$ (programmed hole shrinks by $k/2$ per side so finished hole equals exact CAD diameter).
   - **Center-line operations (`score`, `engrave`, `stitch`, `pen`, `crease`, `construction`) and `role === 'open'`:** Offset is strictly **$0$**.
   - **Robust Execution:** Execute multi-loop offsets via `Polygon2DKernel` (Clipper2 `InflatePaths` with `JoinType.Round` by default, scale `1e6` = `1 nm`). Detect collapsed holes (e.g. circle diameter $\le k$) or merged narrow bridges (web width $\le k$) and emit `KERF_FEATURE_COLLAPSED` diagnostics rather than silently dropping geometry. For pure analytic `circle` contours with no neighboring collisions, apply exact analytic $r' = r \pm \delta$ to preserve true `<circle>` / DXF `CIRCLE` entities.

#### 4.1.2 DXF Specification (`AC1009` R12 vs `AC1015` R2000+)

| Feature | `AC1009` (AutoCAD R12 Compatibility) | `AC1015` (AutoCAD R2000+ Production Default) |
| :--- | :--- | :--- |
| **`$ACADVER`** | `AC1009` | `AC1015` |
| **Units Header** | `$MEASUREMENT = 1` (metric); note R12 lacks `$INSUNITS` formally, emit `$LUNITS = 2` (decimal) & `$MEASUREMENT = 1` | `$INSUNITS = 4` (`mm`) or `1` (`in`), `$MEASUREMENT = 1` (`mm`) or `0` (`in`), `$LUNITS = 2` |
| **Required Sections** | `HEADER`, `TABLES` (`LTYPE`, `LAYER`), `ENTITIES`, `EOF` | `HEADER`, `CLASSES`, `TABLES` (`VPORT`, `LTYPE`, `LAYER`, `STYLE`, `APPID`, `DIMSTYLE`, `BLOCK_RECORD`), `BLOCKS`, `ENTITIES`, `OBJECTS`, `EOF` |
| **Handles & Subclass Markers** | **Omitted** (no group `5` handles, no group `100` markers) | **Mandatory** monotonic hex handles (`5`) on every record + `100` (`AcDbEntity`, `AcDbPolyline`, `AcDbCircle`, etc.) + `330` owner pointers |
| **Closed Contours** | `POLYLINE` (`66=1`, `70=1`) + `VERTEX` (with `42` bulge) + `SEQEND`, or exploded `LINE`/`ARC` | `LWPOLYLINE` (`70=1` closed, `90=N` vertex count, `10`/`20` coords, `42` bulge = $\tan(\Delta\theta/4)$) |
| **Circles & Arcs** | Native `CIRCLE` & `ARC` (angles in degrees, strictly CCW; swap start/end if CW) | Native `CIRCLE` & `ARC` |
| **BSplines / NURBS** | **Forbidden** — automatically lowered to tangent-continuous **biarcs** (default) or **polylines** within profile chord tolerance | Native `SPLINE` (degree, knot vector `40`, control points `10/20`, weights `41`) **or** configurable `biarc`/`polyline` lowering |
| **Default Chord Tolerance** | `horology`: `0.001 mm` \| `machining`: `0.01 mm` \| `leather`: `0.05 mm` | Same when `splineMode !== 'native'` |
| **Colors & Layers** | Named `LAYER` table entries with ACI `62` (`1–255`), entities use `BYLAYER` (`62=256`) or explicit ACI | Named `LAYER` table entries with ACI `62` + optional TrueColor `420` (`0x00RRGGBB`) for LightBurn exact hex fidelity |

> **Ruida `.rd` Binary Format Caveat (`Unverified — needs spike`):** Ruida DSP controllers (RDC6442/6445) consume a proprietary scrambled binary format (`.rd`) using model-dependent byte-swizzling XOR masks (e.g. `0x88` generic, `0x11` 634XG, `0x33` 6300, `0x77` 6511) and 16-bit packet checksums over UDP port `50200`. Because firmware variants change swizzle/opcode semantics without public specs, **SJ Cad Tier-1 targets LightBurn and RDWorks via lossless color-coded SVG/DXF**, and any future direct `.rd` binary exporter in Tier-2 requires an isolated hardware-validated spike.

---

### 4.2 Knife & Pen Plotters / Leather Cutting Tables (HPGL/PLT & Kinematics)

#### 4.2.1 Exact HPGL/PLT Command Grammar
- **Canonical Resolution:** Exactly **`40` plotter units per millimeter (`plu/mm`)** $\equiv$ `1016 plu/inch` (`1 plu = 0.025 mm`).
- **Coordinate Quantization:** $X_{\text{plu}} = \operatorname{round}((x - x_{\text{origin}}) \cdot 40)$, $Y_{\text{plu}} = \operatorname{round}((y - y_{\text{origin}}) \cdot 40)$ (maximum quantization error $\le 0.0125\text{ mm}$, well within `leather` `0.05 mm` profile). Right-handed `+X` right, `+Y` up (no Y-flip required).
- **Mandatory File Structure:**
  ```hpgl
  IN;
  PA;
  SP1;VS20;FS80;
  PU400,400;
  PD2400,400,2400,1600,400,1600,400,400;
  PU;
  SP0;
  ```
  - `IN;` Initialize plotter | `PA;` Absolute coordinates | `SP<n>;` Select tool/pen (`1`–`8`; `SP0;` parks tool) | `VS<v>;` Velocity (cm/s) | `FS<f>;` Force (grams / machine units, optional per controller) | `PU[x,y];` Pen Up (rapid) | `PD[x,y,...];` Pen Down (cut/draw).
- **Default Leather Plotter Tool-Slot Mapping:** `pen` $\to$ `SP1`, `crease` $\to$ `SP2`, `stitch` (punch/mark) $\to$ `SP3`, `knife`/`cut` $\to$ `SP4`.

#### 4.2.2 Drag-Knife Swivel & Overcut Mathematics
Let a trailing swivel blade have offset $r_b > 0$ from spindle axis $\mathbf{C}$ to cutting tip $\mathbf{T}$ (typically $0.25\text{ mm}$ vinyl plotter, $1.5\text{–}3.8\text{ mm}$ CNC drag-knife). For a desired tip trajectory $\mathbf{p}(s)$ with unit forward tangent $\hat{\mathbf{t}}(s)$:

1. **Fundamental Kinematic Equation:**
   $$\mathbf{C}(s) = \mathbf{p}(s) + r_b\,\hat{\mathbf{t}}(s)$$
2. **Straight Segment ($\mathbf{p}_0 \to \mathbf{p}_1$, $\hat{\mathbf{t}}_1 = \frac{\mathbf{p}_1 - \mathbf{p}_0}{\|\mathbf{p}_1 - \mathbf{p}_0\|}$):**
   - Spindle travels to $\mathbf{C}_{\text{end}} = \mathbf{p}_1 + (r_b + \delta_{\text{over}})\,\hat{\mathbf{t}}_1$, where $\delta_{\text{over}} \ge 0$ is optional overcut (`0.1–0.3 mm` for vegetable-tanned leather).
3. **Sharp Corner Swivel ($\hat{\mathbf{t}}_1 \to \hat{\mathbf{t}}_2$ at vertex $\mathbf{p}_1$):**
   - Signed deflection angle: $\Delta\theta = \operatorname{atan2}(\hat{\mathbf{t}}_1 \times \hat{\mathbf{t}}_2, \hat{\mathbf{t}}_1 \cdot \hat{\mathbf{t}}_2)$.
   - When $|\Delta\theta| > \theta_{\text{swivel}}$ (default $10^\circ$):
     1. Complete segment to $\mathbf{p}_1 + (r_b + \delta_{\text{over}})\hat{\mathbf{t}}_1$ (if $\delta_{\text{over}} > 0$, retract back to $\mathbf{p}_1 + r_b \hat{\mathbf{t}}_1$ or pivot at swivel Z).
     2. Insert a **circular swivel arc** of radius $r_b$ centered at corner vertex $\mathbf{p}_1$, sweeping $\Delta\theta$ from $\mathbf{C}_{\text{in}} = \mathbf{p}_1 + r_b \hat{\mathbf{t}}_1$ to $\mathbf{C}_{\text{out}} = \mathbf{p}_1 + r_b \hat{\mathbf{t}}_2$ (sampled at $\le 5^\circ$/step for HPGL or emitted as `G2`/`G3` in CNC).
     3. Resume linear cut along $\hat{\mathbf{t}}_2$.
   - *Verification Property:* During the swivel arc, $\|\mathbf{C}(\theta) - \mathbf{p}_1\| = r_b$ constantly, so the blade tip pivots cleanly in place at $\mathbf{p}_1$ without dragging across the cut line!
4. **Circular Arc Compensation (Exact Pythagorean Relation):**
   - For a desired circular tip arc of radius $R$ centered at $\mathbf{O}$ with radial normal $\hat{\mathbf{n}}(\phi)$ and travel tangent $\hat{\mathbf{t}}(\phi) \perp \hat{\mathbf{n}}(\phi)$:
     $$\mathbf{C}(\phi) = \mathbf{O} + R\hat{\mathbf{n}}(\phi) + r_b\hat{\mathbf{t}}(\phi) \implies R_{\text{spindle}} = \sqrt{R^2 + r_b^2}, \qquad \alpha_{\text{lead}} = \operatorname{atan2}(r_b, R)$$
   - The spindle traces a concentric arc of radius $\sqrt{R^2 + r_b^2}$ phase-advanced by $\alpha_{\text{lead}}$ in the direction of travel. Emit `DRAG_KNIFE_TIGHT_RADIUS` warning whenever $R < 1.5\,r_b$.
5. **Closed-Loop Entry/Exit:** Pre-orient blade along $\hat{\mathbf{t}}_0$ on approach (or add `loopOverlapMm` past start point) so the initial cut closes cleanly without leaving an uncut tab.

#### 4.2.3 Tangential / Oscillating Knife Rules (Flatbed Leather Cutters — Zünd, Kongsberg, Summa)
- Blade axis coincides with spindle axis ($r_b = 0$) and is actively rotated by C-axis: $C(s) = \operatorname{atan2}(t_y(s), t_x(s))$ unwrapped continuously to avoid $\pm 180^\circ$ jumps.
- When corner angle $|\Delta\theta| > \theta_{\text{lift}}$ (default $20^\circ$): overcut by $\delta_{\text{over}}$, lift to $z_{\text{retract}}$, rotate $C$ to $\theta_2$, plunge to $z_{\text{cut}}$ at $\mathbf{p}_1$, continue.

---

### 4.3 STEP AP214 / AP242 & Companion Manufacturing Setup Sheets

#### 4.3.1 Verified `occt-wasm ^5.17.2` Capability Audit
Directly audited against `node_modules/occt-wasm/dist/index.d.ts`, `types.d.ts`, and `xcaf-document.d.ts`:

| Capability | `occt-wasm ^5.17.2` API | Verified Status |
| :--- | :--- | :--- |
| AP203 / AP214 / AP242 schema selection | `exportStep(shape, { schema, unit })` and `XCAFDocument.exportSTEP({ schema, unit })` | **Supported** (defaults: `AP214`, `mm`) |
| Unit header & scaling (`mm`, `inch`, `um`, etc.) | `LengthUnit = "mm" \| "cm" \| "m" \| "km" \| "inch" \| "ft" \| "mi" \| "mil" \| "um" \| "uin"` | **Supported** |
| Named solids & assemblies | `XCAFDocument.addShape(s, { name, color, assembly })`, `addChild(parent, s, { name, color, location })` | **Supported** |
| Per-face / per-edge colors & names | `XCAFDocument.addSubShape(label, faceHandle, { name, color })` | **Supported** |
| Hierarchical assembly transforms | `Location { tx, ty, tz, rx, ry, rz }` (radians) & `getLocation()` (`3x4` row-major) | **Supported** |
| Round-trip STEP re-import (geometry + metadata) | `importStep(data)` and `importXCAFFromSTEP(stepData)` | **Supported** |
| Materials & densities (`XCAFDoc_MaterialTool`) | *Not bound in `xcaf-document.d.ts` / `raw-types.d.ts`* | **Not Exposed** $\to$ Setup Sheet |
| AP242 Semantic PMI / GD&T (`XCAFDoc_DimTolTool`) | *Not bound in `xcaf-document.d.ts` / `raw-types.d.ts`* | **Not Exposed** $\to$ Setup Sheet |
| STEP Layers (`XCAFDoc_LayerTool`) | *Not bound in `xcaf-document.d.ts` / `raw-types.d.ts`* | **Not Exposed** $\to$ Setup Sheet |

#### 4.3.2 External CAM Handoff Package (Fusion 360, Mastercam, FreeCAD, Vectric, SolidCAM)
Exporting a CNC handoff package emits three deterministic artifacts (individually or bundled as a ZIP):
1. **`<part>.step`** — ISO-10303-21 **AP242** (or AP214 for legacy CAM) via `XCAFDocument`, with named part bodies, optional raw-stock body on a distinct translucent color (`[0.6, 0.8, 1.0]`), and color-coded critical tolerance faces (e.g., horology jewel press-fit bores tagged `TOL_JEWEL_BORE_01`).
2. **`<part>.setup-sheet.json`** — Strict `ManufacturingSetupSheet` schema (`G54`–`G59` WCS frames, stock dimensions/allowances, material grade, critical tolerances mapped to exact STEP entity names).
3. **`<part>.setup-sheet.md`** — Human-readable shop traveler rendered deterministically from the JSON schema (print-ready tables for machinists).

---

### 4.4 Tier-2 Multi-Axis CAM Algorithms, Post-Processors & Simulation

#### 4.4.1 Toolpath Generation Pipeline (`packages/kernel/src/cam/`)
1. **2.5D Operations (Contour, Pocket, Adaptive/Trochoidal, Face, Drill/Helical Bore):**
   - Extract exact 2D planar loops from selected B-Rep faces/sketches (`extractCurves2D`).
   - Run Clipper2 inward/outward offsets (`toolRadius + stockToLeaveRadialMm`). For circular contours and arcs, retain exact analytical arcs so post-processors emit smooth `G2`/`G3` rather than jagged polygons.
   - **Adaptive/Trochoidal Clearing:** Maintain a 2D remaining-stock polygon (Clipper2) and compute tool engagement angle $\alpha_e$; insert trochoidal arc loops whenever $\alpha_e > \alpha_{\max}$ (e.g. $40^\circ$) to prevent full-slot tool breakage (critical for horology micro-endmills `Ø0.3–1.0 mm`).
   - **Entry/Exit:** Helical ramp (`G2`/`G3` with Z interpolation) or zig-zag ramp into pockets; tangential arc lead-in/lead-out on finish walls.
2. **3-Axis Surface Machining (Waterline, Parallel, Scallop):**
   - Tessellate part solids to profile-tuned deflection (`horology`: `0.001 mm`, `machining`: `0.005 mm`) and build a flat `Float32Array` SAH-BVH in the Worker.
   - **Drop-Cutter (Parallel / Scallop):** For flat, ball, and bull-nose (toroidal) cutters, compute analytical cutter-triangle contact height $z_{\text{contact}}(x, y)$ across triangle faces, edges, and vertices (via custom TS/WASM kernel or `@opencamlib/opencamlib`). Refine finish contact points against exact OCCT NURBS faces (`projectPointOnFace` / `surfaceNormal`) when `precisionProfile === 'horology'`.
   - **Waterline (Constant-Z):** Slice part at $Z_k$ via `sectionPlane` (analytic) or mesh slicing, offset outward by effective cutter radius at $Z_k$, and stitch into continuous climb-milling loops.
3. **4-Axis Indexed (3+1) & 3+2 Positional:**
   - Transform target geometry into each `indexedFrame` local coordinate system, run 2.5D/3-axis toolpathing natively in that frame, and bracket the operation in `CamProgram` with `rotary-index` IR nodes.
4. **5-Axis Simultaneous (Surface Flowline / Geodesic & Swarf):**
   - Sample contact point $\mathbf{p}(u, v)$, unit surface normal $\hat{\mathbf{n}}(u, v)$, and feed tangent $\hat{\mathbf{f}}$ directly from OCCT B-Rep faces (`sampleSurfacePointAndNormal`).
   - Compute nominal tool axis $\hat{\mathbf{a}}$ by rotating $\hat{\mathbf{n}}$ forward by `leadAngleDeg` around $(\hat{\mathbf{n}} \times \hat{\mathbf{f}})$ and sideways by `tiltAngleDeg` around $\hat{\mathbf{f}}$.
   - **Gouge & Holder Collision Avoidance:** Test tool tip + shank + segmented holder cylinder stack against the BVH of part + fixtures (`distanceBetween` / BVH capsule-triangle distance). If clearance $< c_{\min}$, solve minimal tilt adjustment $\Delta\hat{\mathbf{a}}$ away from obstacle normal, smooth $\hat{\mathbf{a}}(s)$ with angular jerk limiting, and subdivide any segment exceeding `maxAxisStepDeg` (default `1.0°`) to prevent machine linear-interpolation gouging on rotary moves.
   - **Rotary Inverse Kinematics & Singularity Handling (in Post-Processor):** Map `(X, Y, Z, I, J, K)` to machine angles (e.g. AC trunnion: $A = \arccos(K)$, $C = \operatorname{atan2}(I, -J)$) with continuous branch selection (`C` unwrapping across $\pm 180^\circ$), pole-singularity smoothing ($|K| > 0.9999$), and inverse-time feed `G93` ($F_{\text{inv}} = \frac{F_{\text{mm/min}}}{\Delta s_{\text{3D}}}$) when TCPC is disabled.

#### 4.4.2 Controller Post-Processor Dialect Matrix

| Controller | Ext | WCS | Units & Plane | Arcs | HSM / Smoothing | 3+2 Tilted Work Plane | 5-Axis TCPC / RTCP | Inverse-Time / Feed | Tool & Program Framing |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **GRBL (1.1 / grblHAL)** | `.nc` | `G54–G59` | `G21`/`G20`, `G17` | `G2/G3 I J` (incremental) | N/A | N/A (3-axis) or manual `A` (grblHAL) | No | `G93` (grblHAL) / `G94` | No `M6` on stock GRBL 1.1 (split files or pause `M0`); `%` optional |
| **LinuxCNC** | `.ngc` | `G54–G59.3` | `G21`/`G20`, `G17–G19` | `G2/G3 I J K` | `G64 P<tol> Q<tol>` | Custom `G10 L2` / kinematics | `G43.4` (`5axiskins` / switchable) *(`Unverified — needs spike` per kinematics module)* | `G93` / `G94` | `T<n> M6 G43 H<n>`, `M2`/`M30`, `%` |
| **Mach3 / Mach4** | `.tap` | `G54–G59` (`G59 P<n>`) | `G21`/`G20`, `G17–G19` | `G2/G3 I J` (`G91.1` inc) | `G64` (CV) / `G61` (exact) | Manual rotary `A/B/C` | No native TCPC (pre-transform in post) | `G93` / `G94` | `T<n> M6 G43 H<n>`, `M30` |
| **Haas NGC** | `.nc` | `G54–G59`, `G154 P1–P99` | `G21`/`G20`, `G17–G19` | `G2/G3 I J K` | `G187 P1` (rough) / `P2` (med) / `P3` (finish) `E<tol>` | `G254` (DWO on) / `G255` (off) & `G268` / `G269` (TWP) | `G234 H<n>` (TCPC on) / `G49` (off) | `G93` / `G94` | `%`, `O<00001>`, `T<n> M06`, `G43 H<n>`, `M30`, `%` |
| **Fanuc (0i/30i/31i)** | `.nc` | `G54–G59`, `G54.1 P1–P48` | `G21`/`G20`, `G17–G19` | `G2/G3 I J K` | `G5.1 Q1 R<1-10>` (AICC) / `G5.1 Q0` | `G68.2 X.. Y.. Z.. I.. J.. K..` + `G53.1` / `G69` cancel | `G43.4 H<n>` (or `G43.5` vector) / `G49` cancel | `G93` / `G94` | `%`, `O<0001>`, `T<n> M06`, `M30`, `%` |
| **Siemens Sinumerik (840D / ONE)** | `.mpf` | `G54–G59`, `G505–G599` | `G71` (`mm`)/`G70`, `G17` | `G2/G3 I=AC(..) J=AC(..)` or `CR=` | `CYCLE832(<tol>, _FINISH, 1)` | `CYCLE800(...)` (swivel frame) | `TRAORI` / `TRAFOOF` (+ `A3= B3= C3=` tool vector or rotary) | `G94` (with `TRAORI`) | `T="<name>" M6 D1`, `M30` |
| **Heidenhain TNC (530/640/TNC7)** | `.h` | `CYCL DEF 247 DATUM SETTING Q339=<n>` | `BEGIN PGM <name> MM` | `CC X.. Y..` + `C X.. Y.. DR+`/`DR-` | `CYCL DEF 32.0 TOLERANCE` + `CYCL DEF 32.1 T<tol>` | `PLANE SPATIAL SPA.. SPB.. SPC.. TURN FMAX SEQ-` / `PLANE RESET` | `FUNCTION TCPM F TCP AXIS POS PATHCTRL AXIS` (TNC640) or `M128`/`M129` | `F<mm/min>` (`FMAX` rapid) | `TOOL CALL <n> Z S<rpm>`, `M30`, `END PGM` |
| **LightBurn / Ruida** | `.svg` / `.dxf` | Origin (User/Absolute) | `mm` | Native SVG `A` / DXF `ARC` | Controller hardware | N/A | N/A | Layer speed/power | Vector interchange (direct `.rd` binary is `Unverified — needs spike`) |
| **HPGL / PLT** | `.plt` | P1 origin | `40 plu/mm` | Linearized `PD` (or `AA`/`AR` optional) | N/A | N/A | N/A | `VS<cm/s>; FS<force>;` | `IN; PA; SP<n>; ... PU; SP0;` |

#### 4.4.3 Volumetric Stock Removal & Collision Simulation (Web Worker)
- **2.5D / 3-Axis Engine (Z-Map):** Allocate a flat `Float32Array(nx * ny)` initialized to stock top `zMax` (grid pitch chosen from stock size & precision profile, e.g. `1024×1024` = `4 MB`). For each toolpath move, rasterize the swept tool footprint (`flat`/`ball`/`bull` analytic bottom profile) using `z[i] = min(z[i], z_tool(dx, dy))`. Flag rapid collisions whenever a `rapid` move drops below `z[i]` and flag gouges whenever `z[i]` drops below target B-Rep surface Z minus tolerance. Stream incremental dirty-tile mesh patches to Three.js via Transferable `Float32Array`s.
- **4-Axis & 5-Axis Engine (Tri-Dexel + BVH):** Maintain three orthogonal dexel span arrays (along X, Y, Z axes; each cell holds sorted `[start, end]` material intervals) representing arbitrary 3D undercuts and rotary cuts in ~12–30 MB. Subtract swept cutter volumes along each `(X,Y,Z,I,J,K)` move, and check shank, holder profile, and spindle bounding volumes against fixture & remaining-stock BVHs to report exact collision move index and penetration depth.

---

## 5. Golden Verification Strategy

All tests execute headlessly in **Vitest (`packages/kernel/tests/`)** with **zero skipped tests**, **zero weakened tolerances**, and strict `kernel.getActiveShapeCount() === 0` assertions after every test:

1. **1:1 True-Scale SVG Golden Suite (`svg-export.test.ts`):**
   - Verify root `<svg width="...mm" height="...mm" viewBox="0 0 ... ...">` matches exact bounds `+ 2 * marginMm` to `1e-4 mm` with zero `transform=` attributes.
   - Verify Y-flip coordinate mapping and arc `sweep-flag` inversion (re-parse emitted `<path d="..."/>`, invert Y-flip back to CAD space, assert start/end/midpoint match source analytic arc to `< 1e-4 mm`, and confirm **zero mirroring** on an asymmetric L-shaped leather wallet panel with circular snap hole).
   - Verify exact LightBurn hex codes (`#000000`, `#0000FF`, `#FF0000`, `#00E000`, `#D0D000`, `#FF8000`, `#00E0E0`, `#F36926`), explicit `Z` closure on every closed loop, and **inner hole paths strictly preceding enclosing outer path** in XML document order.
   - Verify kerf math on a `50 × 30 mm` plate with a `Ø10 mm` center hole at `kerfWidthMm = 0.20 mm`: emitted outer contour spans `50.20 × 30.20 mm` (`±1e-4 mm`) and emitted inner hole diameter is `9.80 mm` (`±1e-4 mm`), while `score`/`stitch` layers remain at exact `0.00 mm` offset; verify a `Ø0.15 mm` hole triggers `KERF_FEATURE_COLLAPSED`.
2. **DXF R12 (`AC1009`) & R2000 (`AC1015`) Structural Parser Suite (`dxf-export.test.ts`):**
   - Parse emitted DXF files with a strict in-test DXF group-code validator:
     - `AC1009`: assert `$ACADVER === 'AC1009'`, `$MEASUREMENT === 1`, **zero `SPLINE` entities**, **zero `LWPOLYLINE` entities**, zero group-code `100` subclass markers, and biarc/polyline deviation from source NURBS curve $\le$ profile chord tolerance (`0.001 mm` horology / `0.05 mm` leather).
     - `AC1015`: assert `$ACADVER === 'AC1015'`, `$INSUNITS === 4`, `$MEASUREMENT === 1`, unique monotonic hex handles (`5`), valid `100` subclass markers, closed `LWPOLYLINE` (`70=1`) with exact bulge $\tan(\Delta\theta/4)$, and valid `LAYER` table ACI assignments.
3. **HPGL/PLT & Drag-Knife Kinematic Suite (`hpgl-export.test.ts`):**
   - Assert header `IN;PA;`, tool selection `SP<n>;`, footer `PU;SP0;`, and exact `40 plu/mm` scaling (`100.0 mm` square $\to$ `4000 plu` exact).
   - Simulate a trailing drag-knife ($r_b = 1.5\text{ mm}$) forward along the emitted spindle path for a `40 × 40 mm` square and a `Ø20 mm` circle: assert the reconstructed **blade tip trajectory** matches the nominal square (sharp $90^\circ$ corners within `0.05 mm` with zero corner rounding) and exact circle radius `10.0 mm` (verifying $R_{\text{spindle}} = \sqrt{10^2 + 1.5^2} \approx 10.1119\text{ mm}$).
4. **STEP AP214/AP242 XCAF Round-Trip & Setup Sheet Suite (`step-xcaf.test.ts`):**
   - Build a 2-body named assembly (e.g., horology mainplate + press-fit jewel bushing with distinct sRGB colors and non-identity component placement), export with `schema: 'AP242'` and `unit: 'mm'`, verify `ISO-10303-21;` and `AP242` `FILE_SCHEMA` header.
   - Re-import via `importStepAssembly`: assert part count, part names, sRGB colors (within `1/255`), component placements (`<= 1e-6 mm`), individual solid volumes (relative error `< 1e-6`), and exact AABBs (`< 1e-4 mm`).
   - Verify every `CriticalFeatureTolerance.targetStepEntityName` in `ManufacturingSetupSheet` exists in the exported XCAF STEP labels, and assert `kernel.getActiveShapeCount() === 0`.
5. **Tier-2 CAM IR & Deterministic Post-Processor Snapshot Suite (`cam-posts.test.ts`, Milestone 7):**
   - Run canonical fixture `CamProgram`s (2.5D watch plate pocket + drilled holes; 3+2 indexed block; 5-axis simultaneous impeller blade) through every `PostProcessor` (`grbl`, `linuxcnc`, `mach4`, `haas-ngc`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`) and assert:
     - Exact deterministic golden file snapshots (line-by-line stability).
     - Controller-specific modal invariants (e.g., Haas `G187`/`G254`/`G234`/`G49`, Fanuc `G68.2`/`G53.1`/`G43.4`/`G69`, Siemens `CYCLE800`/`TRAORI`/`TRAFOOF`, Heidenhain `PLANE SPATIAL`/`FUNCTION TCPM`, GRBL zero unsupported `G43`/`M6` leaks).
     - Forward-kinematic round-trip: parse emitted `X Y Z A B C` lines back through machine forward kinematics and confirm tool-tip position matches canonical IR within `precisionProfile` tolerance (`1e-4 mm` horology / `1e-3 mm` machining).

---

## 6. Risks, Unknowns & Proposed ADR Outline

### 6.1 Risks & Explicitly Tagged Spikes

| Risk / Unknown | Impact | Mitigation / Action |
| :--- | :--- | :--- |
| **`clipper2-ts` vs `clipper2-wasm` npm packaging & ES Worker loading** (`Unverified — needs spike`) | Bundler friction or slow JS offsetting on dense CAM toolpaths | Run a 30-min Vitest + Vite ES Worker spike before M3.2; isolate behind `Polygon2DKernel` port so JS/WASM backend is hot-swappable |
| **`@opencamlib/opencamlib` Emscripten ESM & Worker compatibility** (`Unverified — needs spike`) | May require Emscripten module shim or fail under strict ES Worker without COOP/COEP | Optional accelerator only; validate in an M7.1 spike before adopting, with custom TypeScript BVH drop-cutter as guaranteed zero-risk baseline |
| **Ruida `.rd` proprietary binary protocol & controller model swizzle tables** (`Unverified — needs spike`) | Corrupted jobs or wrong laser power on real Ruida hardware | Keep LightBurn/RDWorks SVG & DXF as Tier-1 production handoff; gate direct `.rd` binary export behind physical/emulator validation spike |
| **LinuxCNC 5-axis TCPC (`G43.4` / `switchkins`) dialect variations** (`Unverified — needs spike`) | Machine-specific kinematics HAL configurations vary widely | Parameterize `PostProcessOptions.machine` (`supportsTcpc`, `supportsInverseTimeFeed`) so LinuxCNC defaults cleanly to pre-transformed `G93` rotary moves unless TCPC is opted in |
| **XCAF STEP material & semantic PMI gap in `occt-wasm ^5.17.2`** | External CAM cannot auto-read tolerances/materials solely from STEP | Mitigated by Companion `ManufacturingSetupSheet` JSON + Markdown linked by exact XCAF entity names; monitor future `occt-wasm` releases for `XCAFDoc_MaterialTool`/`DimTolTool` |
| **WASM arena handle leaks during HLR projection & XCAF traversal** | `projectEdges` allocates 6 handles; `XCAFDocument.getLabelInfo` returns owned `shapeHandle` | Always bracket HLR/section/XCAF routines with `occt.checkpoint()` / `releaseSince(mark)` and explicit `try/finally` `doc.close()`; enforce `getActiveShapeCount() === 0` in every Vitest suite |

### 6.2 Proposed Outline for `docs/decisions/008-manufacturing-and-cam.md`

1. **Title:** ADR 008: Two-Tier Manufacturing Interchange (SVG/DXF/HPGL/XCAF STEP) & Headless Multi-Axis CAM Architecture
2. **Context:** Unify shop-ready outputs across leathercraft (laser & knife/pen plotters), horology (micron-precision wire/CNC/STEP), and industrial machinery (assemblies & multi-axis CNC) while preserving strict headless `packages/kernel` isolation, canonical IEEE-754 `mm`, and Web Worker execution.
3. **Decisions to Lock:**
   - **D1 — Headless `Export2DDocument` & Custom Zero-Dep Serializers:** Own 1:1 true-scale SVG (baked Y-flip, LightBurn palette, hole-before-outer order), DXF (`AC1009` R12 + `AC1015` R2000+ with `$INSUNITS=4`), and HPGL/PLT (`40 plu/mm`, drag/tangential knife math) inside `packages/kernel/src/export/`. Ban `occt-wasm` `toSVG` from manufacturing output.
   - **D2 — `Polygon2DKernel` Port Backed by Clipper2 (`BSL-1.0`):** Standardize on 64-bit integer Clipper2 (`1e6` scale = `1 nm`) behind a kernel port for kerf compensation, leather nesting, and Tier-2 2.5D pocketing/adaptive clearing.
   - **D3 — XCAF AP214/AP242 STEP + Companion Setup Sheet:** Upgrade `BRepKernel` to expose `XCAFDocument` assembly/name/color STEP export and round-trip import, paired with a deterministic JSON + Markdown `ManufacturingSetupSheet` carrying WCS (`G54`–`G59`), stock, material, and precision-profile tolerances.
   - **D4 — Hybrid Tier-2 Multi-Axis CAM & Canonical Toolpath IR:** Implement headless 2.5D/3/4/5-axis toolpathing in `packages/kernel/src/cam/` (Clipper2 + OCCT B-Rep surface sampling + BVH collision avoidance) emitting a controller-agnostic `CamProgram`/`ToolpathMove` IR (`XYZ+IJK`).
   - **D5 — Stateless Modular Post-Processor Engine:** Implement pure-function `PostProcessor` modules for GRBL, LinuxCNC, Mach3/4, Haas NGC, Fanuc, Siemens Sinumerik, Heidenhain TNC, and HPGL/PLT, validated by golden G-code snapshots and kinematic round-trip checks.
   - **D6 — Dual-Mode Worker Stock Simulation:** Use Z-map (`Float32Array`) for 2.5D/3-axis interactive simulation and Tri-Dexel + BVH holder/fixture collision detection for 4/5-axis simulation.
4. **Consequences & Verification Gates:** Defines M3.2, M3.3, M4.4, M5.3, and M7.1–M7.3 golden Vitest gates with zero skipped tests and zero leaked WASM handles.
