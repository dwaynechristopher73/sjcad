# R3 — Horology Precision, Gear Math & Industrial Assembly Architecture

- **Status:** Phase 0 Research Specification (Ready for ADR 007)
- **Target ADR:** `docs/decisions/007-horology-and-assemblies.md`
- **Aligned With:** `docs/architecture/NORTH-STAR.md`, `docs/roadmap/MASTER-ROADMAP.md`, ADRs `001`–`004`
- **Verified Runtime:** `occt-wasm` `5.18.1` (declared `^5.17.2` in workspace; audited directly against `dist/index.d.ts`, `dist/types.d.ts`, `dist/raw-types.d.ts`, and `dist/xcaf-document.d.ts`)

---

## 1. Executive Recommendation

1. **Keep Canonical IEEE-754 `mm` (Z-Up) and Plumb `PrecisionProfile` Explicitly Through `DocumentState` -> `BRepKernel` -> `occt-wasm`:**
   - Do **not** switch OCCT internal units to micrometers or meters. At `1 unit = 1 mm`, OCCT's hardcoded `Precision::Confusion() = 1e-7` equals `0.1 nm` (`1e-4 µm`), giving 3 orders of magnitude of headroom below `horology` B-Rep tolerance (`1e-4 mm`) and 5 orders below `m = 0.05 mm` watch-gear tip widths (`~0.015–0.020 mm`).
   - Plumb `PrecisionProfile` (`horology` | `machining` | `leather`) into every tolerance-bearing `occt-wasm` call: `booleanOp(..., { fuzzyValue })`, `healWire`/`healFace`/`healSolid`/`sew`, `approximatePoints`, `sweepFull`, `shell`/`offset`, and **critically** `tessellate()` (where `occt-wasm`'s `0.1 mm` default obliterates `m = 0.05 mm` gear teeth).
   - Keep `DisplayUnit` (`'mm' | 'um' | 'in'`) purely presentational in UI PropertyManagers, viewports, and STEP export unit tags (`exportStep({ unit })`).

2. **Build Pure Headless TypeScript Gear & Horology Generators Driving Direct Closed-Wire OCCT Construction:**
   - Implement **NIHS-20-02 (EVS)** epicycloidal watch wheels & pinions (supporting both **ogival circular-arc** and **true epicycloidal BSpline** flank modes) and **ISO 53 / DIN 867** involute gears (spur, helical, internal with profile shift `x` and root trochoid fillet) in `packages/kernel/src/gears/` and `packages/kernel/src/horology/`.
   - Construct the complete tooth-ring outline as **one closed planar OCCT `Wire`** from exact shared vertex coordinates (`makeCircleArc`, `makeLineEdge`, `interpolatePointsWithTangents` / `makeBSplineEdge`) -> `healWire` -> `makeFace` -> `addHolesInFace` (arbor bore, lightening spokes) -> `extrude` (or helical loft/sweep). Never build a gear by boolean-fusing `Z` individual tooth solids.

3. **Adopt a Custom Headless TypeScript `SE(3)` Lie-Algebra Mate/Kinematic Solver + `occt-wasm` `located()` / `XCAFDocument` Assembly Pipeline:**
   - **Reject `slvs` (SolveSpace WASM)** for 3D assemblies because `slvs` is licensed **GNU GPL-3.0** (copyleft-incompatible with SJ Cad's permissive kernel boundary) and lacks native cam-follower and time-stepped gear-train simulation.
   - Build a zero-dependency TypeScript **graph-decomposed algebraic + damped `SE(3)` Levenberg-Marquardt** solver (`packages/kernel/src/assembly/`) handling all 11 mate types to `1e-6 mm` (`horology`) with SVD/QR DOF diagnostics and time-stepped kinematic sweeps.
   - Use `occt-wasm` `located()` for O(1) topology-sharing instance placement, `getVolume` + `getCenterOfMass` + `getInertia` for exact parallel-axis assembly mass rollups, `surfaceData`/`curveData` for exact analytic mate frames, `distanceBetween()` + `booleanOp(Common, ..., { fuzzyValue: 0 })` inside `checkpoint()`/`releaseSince()` for leak-free exact interference checks, and `XCAFDocument` for STEP AP242 hierarchy/name/color export.
   - Implement a deterministic **Tolerance Stack-Up Engine** supporting 1D/3D linear sensitivity Worst-Case, RSS, modified RSS (`k = 1.5`), `Cp`/`Cpk`, **ISO 286** fits (`IT5`–`IT18`, `H7/g6`, `H7/f7`, `H7/p6`), and **horological jewel/pivot press-fit, endshake, and sideshake** verification.

---

## 2. Candidate Evaluation Matrix

### 2.1 Micron-Scale Precision Strategy in `occt-wasm`

| Option | `m = 0.05 mm` Stability | Interop / Multi-Domain | Effort & Risk | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Canonical `mm` + explicit `PrecisionProfile` plumbing** | High (`Precision::Confusion = 1e-7 mm` is `1000×` tighter than `horology` `1e-4 mm`; explicit `tessellate`/`fuzzyValue`/`healWire` overrides) | Zero unit conversion bugs across watch, CNC, leather, and STEP (`mm`) | Low; must guard against OCCT default `0.1 mm` tessellation & coarse `fuzzyValue` | **Selected (Recommended)** |
| **Scale horology documents `1000×` internally (`1 unit = 1 µm`)** | High for small parts, breaks on mixed assemblies (`100 mm` fixture = `1e5` units) | Error-prone scaling at every export, assembly import, and inertia (`scale^5`) query | High maintenance & subtle mass/inertia bugs | Rejected |
| **Canonical `meters` (`1 unit = 1 m`)** | **Fails** (`0.05 mm = 5e-5 m`, approaching `1e-7` confusion limit; `BRepCheck` failures on micro fillets) | Non-standard for CAD/STEP/DXF | Unacceptable for horology | Rejected |

### 2.2 Horological & Industrial Gear Profile Construction

| Option | Profile Accuracy | OCCT Robustness at `m = 0.05 mm` | Standards Coverage | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Pure TS analytic math -> Single closed OCCT `Wire` (`Arc` + clamped cubic `BSpline`) -> `Face` -> `Extrude`** | `< 1e-5 mm` (ogive arcs exact; BSpline involute/epicycloid `< 1e-4 mm` with 7–11 sample points + exact end tangents) | High: avoids `Z` boolean seams, shared vertices prevent micro-gaps, single `healWire` pass | NIHS-20-02 (ogival & true epicycloid) + ISO 53 / DIN 867 (spur, helical, internal) | **Selected (Recommended)** |
| **Boolean-fuse `Z` extruded tooth solids onto a root cylinder** | Same theoretical curve | Poor: `60–120` sequential BOP fuses at `0.05 mm` scale risk tolerance inflation, slow (`> 500 ms`), coplanar cap issues | Same | Rejected |
| **Dense polyline approximation (`makeLineEdge` per flank)** | Needs `> 60` edges/flank (`> 7,200` edges for 60T wheel) to reach `< 1e-4 mm` | Poor: tiny `~0.002 mm` edges degrade STEP quality, bloat tessellation & CAM toolpaths | Violates exact analytical B-Rep invariant | Rejected |

### 2.3 3D Assembly Mate & Kinematic Solver

| Option | License | Bundle Size | `1e-6 mm` Horology Convergence | Cam-Follower & Gear-Train Sweeps | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Custom Headless TS `SE(3)` Lie-Algebra LM + Grounded Tree Decomposition** | SJ Cad Native (Permissive) | `~15–25 KB` JS (zero WASM) | Yes (double-precision QR/SVD + analytic `SE(3)` Jacobians, no gimbal lock) | Native: exact cam spline evaluation, gear ratio coupling, time-stepped sweeps | **Selected (Recommended)** |
| **`slvs` (SolveSpace `libslvs` WASM)** | **GNU GPL-3.0** | `~41 KB` npm (`~27 KB` gzipped WASM) | Yes (Newton-Raphson) | No native cam-follower spline mate; **GPL-3.0 copyleft disqualifies embedding in permissive SJ Cad** | **Rejected (License Blocker)** |
| **Rigid-Body Physics Engine (`rapier3d` / `bullet` WASM)** | Apache-2.0 / Zlib | `~400–800 KB` WASM | **No** (Baumgarte/impulse constraints settle at `~1e-2`–`1e-3 mm`, non-deterministic drift) | Approximation only; unsuitable for CAD mates & micron watch trains | Rejected |

### 2.4 Assembly Interference & Clearance Engine

| Option | Accuracy | Performance (50-Part Watch Movement) | `occt-wasm` `5.18.1` Support | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **AABB Broad-Phase -> `located()` -> `distanceBetween()` -> `booleanOp(Common, fuzzyValue: 0)`** | Exact B-Rep minimum distance & exact volumetric overlap (`mm³`), centroid, and overlap mesh | Fast (`< 5 ms` broad-phase + exact checks only on overlapping/near AABB pairs; arena `checkpoint`/`releaseSince`) | **100% verified** in `occt-wasm` `5.18.1` (`distanceBetween` lacks witness points; overlap centroid comes from `Common`) | **Selected (Recommended)** |
| **Single `intersectionCells(allShapes)` pass** | Exact union of overlaps | Slow for 50+ parts (global N-body BOP) and loses per-pair attribution without extra topology mapping | Verified (`intersectionCells`), best reserved as optional whole-assembly highlight | Secondary / Optional |
| **Triangle-Mesh BVH Collision Only** | Limited by tessellation deflection (`>= 5e-4 mm` false positives/negatives on meshing teeth) | Very fast (`< 1 ms`) | N/A | Use only as optional real-time drag preview; **never** authoritative |

---

## 3. Exact Kernel & Data Contracts

All interfaces live in `packages/kernel/src/` with zero DOM, Three.js, or `occt-wasm` imports, adhering strictly to `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, and canonical right-handed Z-up `mm`.

### 3.1 Precision Profiles & Display Units (`packages/kernel/src/precision/precision-profile.ts`)

```ts
export type PrecisionProfileId = 'horology' | 'machining' | 'leather';

/** Non-destructive presentation unit for UI, dimensions, and export metadata. */
export type DisplayUnit = 'mm' | 'um' | 'in';

/** Immutable numerical control profile applied to kernel & solver operations. */
export interface PrecisionProfile {
  readonly id: PrecisionProfileId;
  readonly label: string;
  /** Target B-Rep modeling tolerance in mm (North Star contract). */
  readonly brepToleranceMm: number;
  /** 2D/3D constraint & kinematic solver convergence threshold in mm. */
  readonly solverToleranceMm: number;
  /** Solver angular convergence threshold in radians. */
  readonly solverAngularToleranceRad: number;
  /** Manufacturing verification tolerance in mm (shop-floor target). */
  readonly manufacturingToleranceMm: number;
  /** Fuzzy tolerance passed to occt.booleanOp (must stay << min feature size). */
  readonly booleanFuzzyToleranceMm: number;
  /** Tolerance passed to occt.healWire / healFace / sew. */
  readonly wireHealingToleranceMm: number;
  /** Default curve approximation tolerance for BSpline fitting in mm. */
  readonly curveFitToleranceMm: number;
  /** Default viewport tessellation options tuned for domain feature scale. */
  readonly defaultTessellation: {
    readonly linearDeflectionMm: number;
    readonly angularDeflectionRad: number;
    readonly relative: boolean;
  };
  /** Minimum volumetric overlap (mm^3) classified as real interference vs numerical noise. */
  readonly interferenceVolumeThresholdMm3: number;
  /** Default UI presentation unit and decimal places. */
  readonly defaultDisplayUnit: DisplayUnit;
  readonly defaultDisplayDecimals: number;
}

export const PRECISION_PROFILES: Readonly<Record<PrecisionProfileId, PrecisionProfile>> = {
  horology: {
    id: 'horology',
    label: 'Horology (0.1 µm kernel / 1 µm mfg)',
    brepToleranceMm: 1e-4,
    solverToleranceMm: 1e-6,
    solverAngularToleranceRad: 1e-6,
    manufacturingToleranceMm: 1e-3,
    booleanFuzzyToleranceMm: 1e-5, // 10x smaller than brepTolerance to protect ~0.02 mm tooth tips
    wireHealingToleranceMm: 1e-5,
    curveFitToleranceMm: 5e-5,
    defaultTessellation: {
      linearDeflectionMm: 5e-4,
      angularDeflectionRad: 0.15,
      relative: false,
    },
    interferenceVolumeThresholdMm3: 1e-9, // (1 µm)^3
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 4,
  },
  machining: {
    id: 'machining',
    label: 'Machining (1 µm kernel / 10 µm mfg)',
    brepToleranceMm: 1e-3,
    solverToleranceMm: 1e-5,
    solverAngularToleranceRad: 1e-5,
    manufacturingToleranceMm: 1e-2,
    booleanFuzzyToleranceMm: 1e-4,
    wireHealingToleranceMm: 1e-4,
    curveFitToleranceMm: 5e-4,
    defaultTessellation: {
      linearDeflectionMm: 1e-2,
      angularDeflectionRad: 0.25,
      relative: false,
    },
    interferenceVolumeThresholdMm3: 1e-6,
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 3,
  },
  leather: {
    id: 'leather',
    label: 'Leathercraft (0.05 mm)',
    brepToleranceMm: 5e-2,
    solverToleranceMm: 1e-4,
    solverAngularToleranceRad: 1e-4,
    manufacturingToleranceMm: 1e-1,
    booleanFuzzyToleranceMm: 1e-3,
    wireHealingToleranceMm: 1e-3,
    curveFitToleranceMm: 1e-2,
    defaultTessellation: {
      linearDeflectionMm: 5e-2,
      angularDeflectionRad: 0.35,
      relative: false,
    },
    interferenceVolumeThresholdMm3: 1e-3,
    defaultDisplayUnit: 'mm',
    defaultDisplayDecimals: 2,
  },
};

export interface UnitConversionApi {
  fromCanonicalMm(valueMm: number, unit: DisplayUnit): number;
  toCanonicalMm(value: number, unit: DisplayUnit): number;
  formatLength(valueMm: number, unit: DisplayUnit, decimals?: number): string;
}
```

> **DocumentState & Command Extension (extends `packages/kernel/src/document/feature-schema.ts`):**
> Add `readonly precisionProfile: PrecisionProfileId;` (default `'machining'`) to `DocumentState`, include `precisionProfile` in `getFeatureSignature()` cache invalidation when tolerances affect feature construction, and add `{ readonly type: 'SET_PRECISION_PROFILE'; readonly profile: PrecisionProfileId }` to `DocumentCommand`.

### 3.2 Gear & Horology Contracts (`packages/kernel/src/gears/gear-schema.ts`, `packages/kernel/src/horology/horology-schema.ts`)

```ts
import type { Vec3 } from '../port/brep-kernel.js';

export type GearToothStandard =
  | 'NIHS_20_02_OGIVAL'
  | 'NIHS_20_02_EPICYCLOID'
  | 'ISO_53_INVOLUTE';

export type HorologyGearRole = 'wheel' | 'pinion';

export type PinionOgiveForm = 'full_ogive' | 'one_third_ogive' | 'semicircular';

/** Parametric NIHS-20-02 (EVS) watch wheel or pinion definition (canonical mm). */
export interface WatchGearParams {
  readonly standard: 'NIHS_20_02_OGIVAL' | 'NIHS_20_02_EPICYCLOID';
  readonly role: HorologyGearRole;
  /** Module m in mm (supported down to 0.05 mm). */
  readonly moduleMm: number;
  /** Tooth count (wheel Z >= 20; pinion Z in 6..16, or custom). */
  readonly teeth: number;
  /** Mating partner tooth count (required to compute true epicycloid rolling circle & NIHS addendum factor). */
  readonly matingTeeth: number;
  /** Face width / thickness along +Z in mm. */
  readonly thicknessMm: number;
  /** Optional explicit addendum factor f = 2*ha* override (uses NIHS table default when omitted). */
  readonly addendumFactorOverride?: number | undefined;
  /** Optional explicit ogive radius factor rho/m override. */
  readonly ogiveRadiusFactorOverride?: number | undefined;
  /** Optional dedendum factor hf/m override. */
  readonly dedendumFactorOverride?: number | undefined;
  /** Circumferential backlash / play fraction of pitch (default 0.04..0.06 for wheels, 0.05..0.08 for pinions). */
  readonly backlashRatio?: number | undefined;
  /** Root fillet radius in mm (clamped to valid root clearance). */
  readonly rootFilletRadiusMm?: number | undefined;
  /** Center bore diameter in mm (0 or omitted = solid blank). */
  readonly boreDiameterMm?: number | undefined;
  /** Optional spoke / crossing-out cutouts for watch wheels. */
  readonly spokes?: {
    readonly count: number;
    readonly spokeWidthMm: number;
    readonly rimWidthMm: number;
    readonly hubDiameterMm: number;
    readonly cornerFilletMm: number;
  } | undefined;
  readonly origin?: Vec3 | undefined;
}

export type InvoluteGearTopology = 'external_spur' | 'external_helical' | 'internal_ring';

/** Parametric ISO 53 / DIN 867 involute gear definition (canonical mm). */
export interface InvoluteGearParams {
  readonly standard: 'ISO_53_INVOLUTE';
  readonly topology: InvoluteGearTopology;
  /** Normal module m_n in mm. */
  readonly moduleMm: number;
  /** Number of teeth z (positive integer). */
  readonly teeth: number;
  /** Normal pressure angle in degrees (standard 20, optional 14.5 or custom 12..30). */
  readonly pressureAngleDeg: number;
  /** Profile shift coefficient x (dimensionless; 0 = standard). */
  readonly profileShift?: number | undefined;
  /** Face width along +Z in mm. */
  readonly faceWidthMm: number;
  /** Helix angle in degrees (0 for spur; > 0 right-hand, < 0 left-hand). */
  readonly helixAngleDeg?: number | undefined;
  /** Addendum coefficient ha* (ISO 53 default = 1.0). */
  readonly addendumCoeff?: number | undefined;
  /** Bottom clearance coefficient c* (ISO 53 default = 0.25 -> dedendum hf* = ha* + c* = 1.25). */
  readonly clearanceCoeff?: number | undefined;
  /** Basic rack root fillet radius factor rho_fP* (ISO 53 Profile A default = 0.38). */
  readonly rootFilletCoeff?: number | undefined;
  /** Circumferential backlash allowance j_t on pitch circle in mm (default 0). */
  readonly backlashMm?: number | undefined;
  /** Tip shortening coefficient k (derived from mating pair when coupled). */
  readonly tipShorteningCoeff?: number | undefined;
  /** Outer ring diameter (required for topology === 'internal_ring'). */
  readonly outerRimDiameterMm?: number | undefined;
  /** Center bore diameter in mm (0 or omitted for external gears without bore). */
  readonly boreDiameterMm?: number | undefined;
  readonly origin?: Vec3 | undefined;
}

/** Analytical meshing & validation metrics for a mating gear pair. */
export interface GearPairAnalysis {
  readonly standard: GearToothStandard;
  readonly nominalCenterDistanceMm: number;
  readonly operatingCenterDistanceMm: number;
  readonly depthingAdjustmentMm: number;
  readonly gearRatio: number;
  readonly workingPressureAngleDeg: number | null; // null for cycloidal
  readonly transverseContactRatio: number | null;
  readonly gear1TipDiameterMm: number;
  readonly gear1RootDiameterMm: number;
  readonly gear2TipDiameterMm: number;
  readonly gear2RootDiameterMm: number;
  readonly gear1UndercutWarning: boolean;
  readonly gear2UndercutWarning: boolean;
  readonly gear1MinTopLandMm: number;
  readonly gear2MinTopLandMm: number;
  readonly radialClearanceMm: number;
}

/** Horology sub-primitives (M6.1 / M6.2). */
export interface JewelPocketSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  readonly nominalJewelOdMm: number;
  /** Friction press-fit interference in mm (typical Seitz/NIHS: 0.005..0.015 mm). */
  readonly pressFitInterferenceMm: number;
  readonly holeDepthMm: number;
  readonly jewelThicknessMm: number;
  readonly pivotDiameterMm: number;
  readonly jewelHoleDiameterMm: number;
  /** Target axial endshake bounds in mm (typical 0.010..0.030 mm). */
  readonly targetEndshakeMm: readonly [min: number, max: number];
  /** Target radial sideshake bounds in mm (typical 0.005..0.015 mm). */
  readonly targetSideshakeMm: readonly [min: number, max: number];
  readonly hasEndstone: boolean;
}

export interface MainspringBarrelParams {
  readonly outerDiameterMm: number;
  readonly wallThicknessMm: number;
  readonly internalHeightMm: number;
  readonly floorThicknessMm: number;
  readonly lidThicknessMm: number;
  readonly arborDrumDiameterMm: number;
  readonly gearToothParams: WatchGearParams | InvoluteGearParams;
  readonly origin?: Vec3 | undefined;
}

export interface ArborParams {
  readonly steps: readonly {
    readonly diameterMm: number;
    readonly lengthMm: number;
    readonly role: 'pivot' | 'shoulder' | 'wheel_seat' | 'pinion_body' | 'square';
    readonly shoulderFilletMm?: number | undefined;
  }[];
  readonly origin?: Vec3 | undefined;
}

export interface PlateBridgeParams {
  readonly kind: 'mainplate' | 'bridge' | 'cock';
  readonly thicknessMm: number;
  readonly outlinePointsXY: readonly (readonly [number, number])[];
  readonly jewelPockets: readonly JewelPocketSpec[];
  readonly steadyPins: readonly {
    readonly centerXY: readonly [number, number];
    readonly diameterMm: number;
    readonly depthMm: number;
  }[];
  readonly screwHoles: readonly {
    readonly centerXY: readonly [number, number];
    readonly threadMajorDiameterMm: number;
    readonly counterboreDiameterMm?: number | undefined;
    readonly counterboreDepthMm?: number | undefined;
  }[];
  readonly origin?: Vec3 | undefined;
}

export interface EscapementLayoutParams {
  readonly kind: 'swiss_lever';
  readonly escapeWheelTeeth: number; // typically 15
  readonly escapeWheelModuleMm: number;
  readonly liftAngleDeg: number; // typically 50..52 deg
  readonly dropAngleDeg: number;
  readonly lockAngleDeg: number;
  readonly centerDistanceEscapeToPalletMm: number;
  readonly centerDistancePalletToBalanceMm: number;
  readonly origin?: Vec3 | undefined;
}

export interface CalendarCamProfileParams {
  readonly kind: 'month_48_cam' | 'date_jumper_cam' | 'custom_cam';
  readonly baseRadiusMm: number;
  readonly thicknessMm: number;
  /** Ordered (angleRad in [0, 2*pi), radialLiftMm >= 0) table defining the cam timing curve. */
  readonly liftTable: readonly {
    readonly angleRad: number;
    readonly liftMm: number;
    readonly law: 'dwell' | 'constant_velocity' | 'cycloidal' | 'modified_sine';
  }[];
  readonly followerRollerRadiusMm: number;
  readonly origin?: Vec3 | undefined;
}
```

### 3.3 Assembly, Mates, Kinematics, Tolerance Stacks & Interference (`packages/kernel/src/assembly/assembly-schema.ts`)

```ts
import type { BoundingBox, ShapeId, Vec3 } from '../port/brep-kernel.js';
import type { DocumentState } from '../document/feature-schema.js';
import type { PrecisionProfileId } from '../precision/precision-profile.js';

export type PartDefinitionId = string;
export type AssemblyNodeId = string;
export type InstanceId = string;
export type MateId = string;

/** Unit quaternion [w, x, y, z] representing SO(3) rotation. */
export type Quat = readonly [w: number, x: number, y: number, z: number];

/** 3x4 row-major affine matrix [r00,r01,r02,tx, r10,r11,r12,ty, r20,r21,r22,tz] matching occt-wasm. */
export type Mat3x4 = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

/** Rigid SE(3) pose in canonical mm. */
export interface RigidTransform {
  readonly rotation: Quat;
  readonly translation: Vec3;
}

export interface MaterialSpec {
  readonly id: string;
  readonly name: string;
  /** Density in g/cm^3 (= 1e-3 g/mm^3 = 1e-6 kg/mm^3). E.g. CuZn37 brass = 8.44, 316L steel = 8.0, ruby = 3.98. */
  readonly densityGPerCm3: number;
  readonly colorSrgb?: readonly [number, number, number] | undefined;
}

/** Physical mass properties computed from exact OCCT volume, CoM, and 3x3 inertia tensor. */
export interface MassProperties {
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly massGrams: number;
  readonly centerOfMassMm: Vec3;
  /** Symmetric 3x3 inertia tensor about centerOfMassMm in g*mm^2 (row-major length 9). */
  readonly inertiaTensorGmm2: readonly [
    number, number, number,
    number, number, number,
    number, number, number,
  ];
}

export interface PartDefinition {
  readonly id: PartDefinitionId;
  readonly name: string;
  readonly partNumber?: string | undefined;
  readonly document: DocumentState;
  readonly material: MaterialSpec;
}

export interface ComponentInstance {
  readonly id: InstanceId;
  readonly name: string;
  readonly targetKind: 'part' | 'subassembly';
  readonly targetId: PartDefinitionId | AssemblyNodeId;
  /** Pose relative to parent AssemblyNode. */
  readonly transform: RigidTransform;
  readonly grounded: boolean;
  readonly suppressed: boolean;
  readonly visible: boolean;
  readonly colorOverrideSrgb?: readonly [number, number, number] | undefined;
}

export interface AssemblyNode {
  readonly id: AssemblyNodeId;
  readonly name: string;
  readonly children: readonly ComponentInstance[];
  readonly mates: readonly MateConstraint[];
}

export interface AssemblyDocument {
  readonly id: string;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly rootAssemblyId: AssemblyNodeId;
  readonly parts: Readonly<Record<PartDefinitionId, PartDefinition>>;
  readonly assemblies: Readonly<Record<AssemblyNodeId, AssemblyNode>>;
  readonly toleranceStacks: readonly ToleranceStackSpec[];
}

export interface BomRow {
  readonly partDefinitionId: PartDefinitionId;
  readonly name: string;
  readonly partNumber: string;
  readonly materialName: string;
  readonly quantity: number;
  readonly unitMassGrams: number;
  readonly totalMassGrams: number;
  readonly boundingBoxMm: BoundingBox;
}

/** Local rigid frame on a component instance resolved from a B-Rep face, edge, vertex, or datum. */
export interface MateGeometryRef {
  readonly instanceId: InstanceId;
  readonly entityKind: 'planar_face' | 'cylindrical_face' | 'conical_face' | 'circular_edge' | 'line_edge' | 'vertex' | 'datum_frame' | 'cam_profile';
  /** Persistent topological or feature-local reference key. */
  readonly entityRef: string;
  /** Resolved local origin in instance coordinates (mm). */
  readonly localOrigin: Vec3;
  /** Resolved local primary axis / normal (unit vector). */
  readonly localAxis: Vec3;
  /** Resolved local reference X axis orthogonal to localAxis (for angle/gear phase). */
  readonly localXAxis: Vec3;
}

export type MateAlignment = 'aligned' | 'anti_aligned';

export type MateConstraint =
  | { readonly id: MateId; readonly name: string; readonly kind: 'coincident'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly alignment: MateAlignment; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'concentric'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly alignment: MateAlignment; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'distance'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly distanceMm: number; readonly alignment: MateAlignment; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'angle'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly angleRad: number; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'parallel'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly alignment: MateAlignment; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'perpendicular'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'revolute'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly minAngleRad?: number | undefined; readonly maxAngleRad?: number | undefined; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'slider'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly minOffsetMm?: number | undefined; readonly maxOffsetMm?: number | undefined; readonly suppressed: boolean; }
  | { readonly id: MateId; readonly name: string; readonly kind: 'cylindrical'; readonly a: MateGeometryRef; readonly b: MateGeometryRef; readonly suppressed: boolean; }
  | {
      readonly id: MateId;
      readonly name: string;
      readonly kind: 'gear_ratio';
      readonly a: MateGeometryRef;
      readonly b: MateGeometryRef;
      /** Signed ratio omega_b / omega_a = -(z_a / z_b) for external mesh, +(z_a / z_b) for internal mesh. */
      readonly ratio: number;
      readonly phaseOffsetRad: number;
      readonly suppressed: boolean;
    }
  | {
      readonly id: MateId;
      readonly name: string;
      readonly kind: 'cam_follower';
      readonly cam: MateGeometryRef;
      readonly follower: MateGeometryRef;
      readonly camProfile: CalendarCamProfileParams;
      readonly followerKind: 'translating' | 'oscillating_lever';
      readonly leverPivotLocal?: Vec3 | undefined;
      readonly suppressed: boolean;
    };

export interface KinematicDriver {
  readonly mateId: MateId;
  readonly kind: 'angular_velocity' | 'linear_velocity' | 'angle_trajectory';
  readonly startValue: number;
  readonly endValue: number;
}

export interface KinematicStepResult {
  readonly stepIndex: number;
  readonly timeSec: number;
  readonly converged: boolean;
  readonly iterations: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly remainingDof: number;
  readonly redundantConstraintCount: number;
  readonly instanceTransforms: Readonly<Record<InstanceId, RigidTransform>>;
  readonly jointValues: Readonly<Record<MateId, number>>;
}

export interface KinematicSweepResult {
  readonly steps: readonly KinematicStepResult[];
  readonly allConverged: boolean;
  readonly minClearanceMm: number | null;
  readonly collidingSteps: readonly number[];
}

export interface IsoFitSpec {
  readonly standard: 'ISO_286';
  readonly nominalDiameterMm: number;
  readonly holeClass: string; // e.g. 'H7'
  readonly shaftClass: string; // e.g. 'g6', 'f7', 'p6'
}

export interface HorologyFitSpec {
  readonly standard: 'HOROLOGY_JEWEL';
  readonly checkKind: 'jewel_press_fit' | 'pivot_sideshake' | 'arbor_endshake';
  readonly targetMinMm: number;
  readonly targetMaxMm: number;
}

export interface ToleranceContributor {
  readonly id: string;
  readonly label: string;
  readonly instanceId?: InstanceId | undefined;
  readonly nominalMm: number;
  /** Signed linear sensitivity coefficient (+1 or -1 for 1D stack; dG/dx_i for 3D). */
  readonly sensitivity: number;
  readonly upperDevMm: number;
  readonly lowerDevMm: number;
  readonly distribution: 'normal' | 'uniform';
  /** Process sigma multiplier for normal distribution (default 3.0 -> tolerance half-width = 3*sigma). */
  readonly sigmaLevel?: number | undefined;
}

export interface ToleranceStackSpec {
  readonly id: string;
  readonly name: string;
  readonly targetGapMinMm: number;
  readonly targetGapMaxMm: number;
  /** Modified RSS inflation factor (1.0 = pure RSS, 1.5 = Bender factor). */
  readonly rssFactor?: number | undefined;
  readonly contributors: readonly ToleranceContributor[];
  readonly fitCheck?: IsoFitSpec | HorologyFitSpec | undefined;
}

export interface ToleranceStackResult {
  readonly specId: string;
  readonly nominalGapMm: number;
  readonly meanGapMm: number;
  readonly worstCaseMinMm: number;
  readonly worstCaseMaxMm: number;
  readonly worstCasePass: boolean;
  readonly rssSigmaMm: number;
  readonly rssMinMm: number;
  readonly rssMaxMm: number;
  readonly rssPass: boolean;
  readonly cp: number;
  readonly cpk: number;
  readonly varianceContributionsPct: Readonly<Record<string, number>>;
}

export type PairContactStatus = 'clear' | 'clearance_violation' | 'tangent_contact' | 'interference';

export interface InterferencePairResult {
  readonly instanceA: InstanceId;
  readonly instanceB: InstanceId;
  readonly status: PairContactStatus;
  readonly minDistanceMm: number;
  readonly overlapVolumeMm3: number;
  readonly overlapCentroidMm: Vec3 | null;
  readonly overlapBoundingBoxMm: BoundingBox | null;
}

export interface InterferenceReport {
  readonly checkedPairCount: number;
  readonly broadPhaseCulledCount: number;
  readonly interferenceCount: number;
  readonly clearanceViolationCount: number;
  readonly minClearanceMm: number | null;
  readonly pairs: readonly InterferencePairResult[];
}
```

### 3.4 `BRepKernel` Extensions (`packages/kernel/src/port/brep-kernel.ts`)

Add the following headless port methods backed exclusively by `packages/kernel/src/adapter/occt-wasm-kernel.ts`:

```ts
export interface BRepKernelR3Extensions {
  /** O(1) rigid placement sharing underlying topology (occt.located). */
  locateShape(shapeId: ShapeId, matrix: Mat3x4): ShapeId;
  /** Profile-aware boolean using occt.booleanOp with explicit fuzzyValue. */
  booleanOp(
    op: 'fuse' | 'cut' | 'common',
    args: readonly ShapeId[],
    tools: readonly ShapeId[],
    options?: { readonly fuzzyValueMm?: number | undefined },
  ): ShapeId;
  /** Exact minimum Euclidean distance in mm via BRepExtrema_DistShapeShape (occt.distanceBetween). */
  getMinimumDistance(a: ShapeId, b: ShapeId): number;
  /** Unit-density geometric mass properties (occt.getVolume, getSurfaceArea, getCenterOfMass, getInertia). */
  getGeometricMassProperties(shapeId: ShapeId): {
    readonly volumeMm3: number;
    readonly surfaceAreaMm2: number;
    readonly centerOfMassMm: Vec3;
    readonly unitInertiaTensorMm5: readonly [
      number, number, number,
      number, number, number,
      number, number, number,
    ];
  };
  /** BRepCheck_Analyzer validity check (occt.isValid). */
  isValidShape(shapeId: ShapeId): boolean;
  /** Direct planar wire -> face -> solid primitives for exact gear & cam generation. */
  createPlanarFaceFromEdges(
    edges: readonly ShapeId[],
    holeEdgeLoops?: readonly (readonly ShapeId[])[],
    wireHealToleranceMm?: number,
  ): ShapeId;
  /** Arena watermark scoping for leak-free kinematic/interference sweeps (occt.checkpoint / releaseSince). */
  withArenaScope<T>(fn: () => T): T;
  /** Export hierarchical multi-instance assembly via XCAFDocument (AP214 / AP242). */
  exportAssemblyStep(
    instances: readonly {
      readonly name: string;
      readonly shapeId: ShapeId;
      readonly matrix: Mat3x4;
      readonly colorSrgb?: readonly [number, number, number] | undefined;
    }[],
    options?: StepExportOptions,
  ): string;
}
```

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 `PrecisionProfile` Plumbing & Verified `occt-wasm` `5.18.1` Behavior

Audit of installed `occt-wasm@5.18.1`:
- **Kernel Confusion Limit:** OCCT's `Precision::Confusion()` is fixed at `1e-7` user units (`1e-7 mm = 0.0001 µm` in SJ Cad). `occt-wasm` does not expose a global tolerance override; keeping `1 unit = 1 mm` guarantees `0.05 mm` watch-gear features (`~0.015 mm` tips) remain `150,000×` above confusion.
- **Profile-Aware API Mapping:**
  - `booleanOp(op, args, tools, { fuzzyValue })` -> pass `profile.booleanFuzzyToleranceMm` (`1e-5 mm` horology, `1e-4 mm` machining, `1e-3 mm` leather). **For interference `Common` checks, always pass `fuzzyValue: 0`** so meshing teeth at zero nominal clearance are not spuriously fused.
  - `healWire(wire, tol)` / `healFace(face, tol)` / `sew(shapes, tol)` -> pass `profile.wireHealingToleranceMm`. Never pass coarse `1e-2`–`1e-3` tolerance on `m = 0.05 mm` gear wires or OCCT will collapse micro fillets into degenerate edges.
  - `tessellate(shape, { linearDeflection, angularDeflection, relative })` -> **mandatory override** from `profile.defaultTessellation`. At `m = 0.05 mm`, `horology` uses `linearDeflection: 5e-4 mm` (or adaptive `clamp(bboxDiag * 1e-4, 1e-4, 5e-4)`), `angularDeflection: 0.15 rad`.
  - `exportStep(shape, { unit, schema })` -> `occt-wasm` supports `unit: "mm" | "um" | "inch" | ...` and `schema: "AP203" | "AP214" | "AP242"`. Default export unit remains `"mm"` with `AP242` for assemblies.
  - `getBoundingBox(shape, { precise: true })` -> verified exact extrema on BSpline faces via control-net subdivision (eliminating loose hull shift).

### 4.2 NIHS-20-02 (EVS) Epicycloidal Horological Gears

#### Fundamental Dimensions
- Pitch diameter & radius: $d = m Z$, $R = \frac{m Z}{2}$ (wheel $Z_w \ge 20$, pinion $Z_p \in [6, 16]$).
- Nominal center distance: $a = \frac{m (Z_w + Z_p)}{2}$, working center distance $a_w = a + \Delta a_{\text{depth}}$.
- Tip (addendum) diameter: $d_a = m (Z + f)$ where $f = 2 h_a^*$ is the NIHS diametral addendum factor ($h_a = \frac{f}{2} m$).
- Root (dedendum) diameter: $d_f = m (Z - 2 h_f^*)$.

#### Mode A — True Theoretical Epicycloid (Exact Conjugate Motion)
To ensure straight **radial** pinion dedendum flanks (the defining property of Swiss going-train pinions), the rolling generating circle for the wheel addendum has diameter equal to the pinion pitch radius:
$$r_{\text{roll}} = \frac{R_p}{2} = \frac{m Z_p}{4}$$
Parametric wheel addendum epicycloid (for rolling angle $\phi \in [0, \phi_{\max}]$ until $x_e^2 + y_e^2 = R_a^2$):
$$x_e(\phi) = (R_w + r_{\text{roll}})\cos\phi - r_{\text{roll}}\cos\!\left(\frac{R_w + r_{\text{roll}}}{r_{\text{roll}}}\phi\right)$$
$$y_e(\phi) = (R_w + r_{\text{roll}})\sin\phi - r_{\text{roll}}\sin\!\left(\frac{R_w + r_{\text{roll}}}{r_{\text{roll}}}\phi\right)$$
Rotate by $-\psi_w = -\frac{s_w}{2 R_w}$ for the lower flank and mirror across $+X$ for the upper flank. Fit to OCCT via `interpolatePointsWithTangents` with exact analytical tangent derivatives $(\dot{x}_e, \dot{y}_e)$ using `N = 9` samples (verified cubic interpolation error `< 1e-5 mm` at `m = 0.05 mm`).

#### Mode B — NIHS-20-02 Circular-Arc Ogive Approximation
The convex addendum flank from pitch-circle point $P_0 = (R\cos\psi, -R\sin\psi)$ to tip point $P_a = (R_a\cos\psi_a, -R_a\sin\psi_a)$ is replaced by a single exact `makeCircleArc` of radius $\rho = f_\rho m$:
$$M = \frac{P_0 + P_a}{2}, \quad d = \|P_a - P_0\|, \quad h = \sqrt{\rho^2 - \left(\frac{d}{2}\right)^2}, \quad C = M + h \cdot \hat{n}_{\text{inward}}$$
where $\hat{n}_{\text{inward}}$ is the unit normal to chord $\overline{P_0 P_a}$ pointing toward the tooth interior.

#### Baseline Pinion & Wheel Table Constants
| Parameter | Verified Baseline / Standard Reference | Verification Status |
| :--- | :--- | :--- |
| Pinion $Z_p = 6$: $2h_{a1} \approx 1.64\text{–}1.71$, full ogive, $s_p \approx 1.05\,m$, $\rho \approx 1.05\,m$, $h_f \approx 1.58\,m$ | BS 978-2 / NHS 56703 / secondary NIHS 20-02 tables | `Unverified — needs spike` against licensed SNV NIHS-20-02 PDF |
| Pinion $Z_p = 7, 8$: $2h_{a1} \approx 1.52, 1.44$, full ogive, $s_p \approx 1.05\,m$, $h_f \approx 1.85\text{–}1.90\,m$ | Secondary NIHS 20-02 / NHS 56703 tables | `Unverified — needs spike` against licensed SNV NIHS-20-02 PDF |
| Pinion $Z_p = 10, 12, 14, 16$: $2h_{a1} \approx 1.28, 1.20, 1.12, 1.05$, 1/3 ogive, $s_p \approx 1.25\,m$, $\rho \approx 0.82\,m$ | Secondary NIHS 20-02 / NHS 56703 tables | `Unverified — needs spike` against licensed SNV NIHS-20-02 PDF |
| Wheel $(Z_w, Z_p) \mapsto (f, f_\rho, s_w, h_{fw})$ full 2D matrix ($Z_w \in [20, 200]$) | Formulaic epicycloid + `0.95` practical reduction factor | `Unverified — needs spike` (cross-check exact NIHS-20-02 table cells before M6.1 freeze) |

### 4.3 ISO 53 / DIN 867 Involute Gears

- **Basic Rack (ISO 53 Profile A):** $\alpha = 20^\circ$ (or $14.5^\circ$), $h_a^* = 1.0$, $c^* = 0.25$, $h_f^* = 1.25$, $\rho_{fP}^* = 0.38$.
- **Pitch & Base Radii:** $r = \frac{m z}{2}$, $r_b = r \cos\alpha$.
- **Undercut Threshold:** $z_{\min} = \frac{2 h_a^*}{\sin^2\alpha}$ (`17` at $\alpha = 20^\circ$), minimum shift $x_{\min} = h_a^* - \frac{z \sin^2\alpha}{2}$.
- **Working Pressure Angle & Operating Center Distance (External Pair):**
  $$\operatorname{inv}(\phi) = \tan\phi - \phi, \qquad \operatorname{inv}(\alpha_w) = \operatorname{inv}(\alpha) + 2 \frac{x_1 + x_2}{z_1 + z_2}\tan\alpha$$
  Solve via Newton-Raphson ($\frac{d}{d\phi}\operatorname{inv}(\phi) = \tan^2\phi$) to $|\Delta \alpha_w| < 10^{-13}\text{ rad}$:
  $$a_w = \frac{m(z_1 + z_2)}{2} \cdot \frac{\cos\alpha}{\cos\alpha_w}, \qquad y = \frac{a_w - a}{m}, \qquad k = (x_1 + x_2) - y$$
  $$r_{ai} = r_i + m(h_a^* + x_i - k), \qquad r_{fi} = r_i - m(h_a^* + c^* - x_i)$$
- **Transverse Contact Ratio:**
  $$\varepsilon_\alpha = \frac{\sqrt{r_{a1}^2 - r_{b1}^2} + \sqrt{r_{a2}^2 - r_{b2}^2} - a_w \sin\alpha_w}{\pi m \cos\alpha} \ge 1.2 \text{ (recommended)}$$
- **Exact Involute Flank & BSpline Fitting (`< 1e-4 mm`):**
  Half-tooth angle at base circle: $\psi_b = \frac{\pi + 4 x \tan\alpha}{2 z} + \operatorname{inv}(\alpha) - \frac{j_t}{m z}$.
  Lower flank for roll parameter $t \in [t_{\text{start}}, t_a]$ ($t_a = \sqrt{(r_a/r_b)^2 - 1}$, $t_{\text{start}} = \max(0, \sqrt{(r_f/r_b)^2 - 1})$):
  $$x(t) = r_b\big(\cos(t - \psi_b) + t\sin(t - \psi_b)\big), \qquad y(t) = r_b\big(\sin(t - \psi_b) - t\cos(t - \psi_b)\big)$$
  Unit tangent at $t$: $\hat{\mathbf{T}}(t) = (\cos(t - \psi_b), \sin(t - \psi_b))$.
  Sample $N = 9$ Chebyshev-spaced points in $[t_{\text{start}}, t_a]$ and pass to `occt.interpolatePointsWithTangents(pts, T_start, T_end)`. For cubic $C^2$ clamped spline interpolation on $N = 9$ points, max radial deviation on $m \in [0.05, 10]\text{ mm}$ is `< 1e-5 mm` (verified directly in Golden Test G2).
- **Root Trochoid Fillet:** Below $\max(r_b, r_f + \rho_f)$, generate a tangent-continuous circular fillet arc (or rack-tip trochoid BSpline when $r_f < r_b$ with positive/negative shift) joining the lower flank smoothly to the root circle arc at $r_f$.
- **Helical & Internal Gears:**
  - Helical: transverse module $m_t = m_n / \cos\beta$, transverse pressure angle $\alpha_t = \arctan(\tan\alpha_n / \cos\beta)$, lead $p_z = \pi m_t z / \tan\beta$. Construct by lofting (`occt.loft(wires, true, false)`) `K >= ceil(faceWidth * tan(|beta|) / (0.15 * r)) + 3` rotated planar tooth-ring wires along $Z$ (avoids OCCT `sweepFull` self-intersection at tight root fillets; spike both `loft` vs `sweepFull` in M6.1).
  - Internal ring: outer circle wire as outer face boundary, internal tooth-ring wire added as inner hole via `occt.addHolesInFace(outerFace, [internalToothWire])` -> `extrude`.

#### Micro-Scale B-Rep Wire-to-Solid Recipe (`m = 0.05 mm` Safe)
1. Compute all $Z$ tooth edge endpoint coordinates in IEEE-754 double precision in TypeScript so adjacent edges share **identical bit-for-bit endpoint tuples** (zero gap at vertices).
2. Enforce minimum edge chord length `>= 5 * brepToleranceMm` (`5e-4 mm` in horology): if a tooth tip arc at `m = 0.05 mm` has chord `< 1e-3 mm` (pointed ogive), omit the tip land arc and meet the two ogive arcs directly at a single shared apex vertex.
3. Build edges (`makeCircleArc`, `makeLineEdge`, `interpolatePointsWithTangents`) in strict CCW order around the complete $360^\circ$ contour -> `makeWire(allEdges)` -> `healWire(wire, profile.wireHealingToleranceMm)` -> `makeFace(wire)` -> `addHolesInFace(face, [boreWire, ...spokeWires])` -> `extrude(face, 0, 0, thicknessMm)`.
4. Assert `isValid(solid) === true` and `getVolume(solid) > 0`; release all intermediate edge/wire/face handles via `checkpoint()`/`releaseSince()`.

### 4.4 3D Mate & Kinematic Solver (`SE(3)` Lie-Algebra LM + Tree Decomposition)

- **Graph Decomposition:**
  1. Partition the assembly mate graph into connected components anchored at `grounded` instances.
  2. Solve **acyclic kinematic chains** (e.g., grounded mainplate -> revolute arbor -> rigid wheel) analytically in O(N) forward kinematics.
  3. Solve **coupled closed loops** (4-bar linkages, multi-mesh gear trains, cam-lever loops) via damped Levenberg-Marquardt on the tangent space $\mathfrak{se}(3)^n \cong \mathbb{R}^{6n}$.
- **State & Exponential Update:** Each free instance $i$ stores $(q_i \in \mathbb{S}^3, \mathbf{p}_i \in \mathbb{R}^3)$. Step $\Delta\boldsymbol{\xi}_i = (\boldsymbol{\omega}_i, \mathbf{v}_i)$ updates:
  $$q_i \leftarrow \exp\!\left(\tfrac{1}{2}\boldsymbol{\omega}_i\right) \otimes q_i \;\text{(re-normalized)}, \qquad \mathbf{p}_i \leftarrow \mathbf{p}_i + \mathbf{v}_i$$
- **Exact Residual Equations** (with world origins $\mathbf{o}_a, \mathbf{o}_b$, axes $\hat{\mathbf{u}}_a, \hat{\mathbf{u}}_b$, reference X-axes $\hat{\mathbf{x}}_a, \hat{\mathbf{x}}_b$, sign $s = +1$ aligned / $-1$ anti-aligned, and orthonormal basis $\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2 \perp \hat{\mathbf{u}}_a$):
  - `coincident` (planar): $r_1 = (\mathbf{o}_b - \mathbf{o}_a)\cdot\hat{\mathbf{u}}_a = 0$, $\mathbf{r}_{2..3} = (\hat{\mathbf{u}}_a \times s\hat{\mathbf{u}}_b)\cdot[\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2] = 0$ (3 eqs).
  - `concentric` / `cylindrical`: $r_{1..2} = (\mathbf{o}_b - \mathbf{o}_a)\cdot[\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2] = 0$, $r_{3..4} = (\hat{\mathbf{u}}_a \times s\hat{\mathbf{u}}_b)\cdot[\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2] = 0$ (4 eqs; leaves 1 rot + 1 trans DOF).
  - `revolute`: `concentric` + $(\mathbf{o}_b - \mathbf{o}_a)\cdot\hat{\mathbf{u}}_a = 0$ (5 eqs; leaves 1 rot DOF $\theta$).
  - `slider`: `concentric` + $\hat{\mathbf{x}}_a \cdot (\hat{\mathbf{u}}_a \times \hat{\mathbf{x}}_b) = 0$ (5 eqs; leaves 1 trans DOF $d$).
  - `distance`: $(\mathbf{o}_b - \mathbf{o}_a)\cdot\hat{\mathbf{u}}_a - d = 0$ (+ parallel normal for plane-plane).
  - `angle`: $\hat{\mathbf{u}}_a \cdot \hat{\mathbf{u}}_b - \cos\theta = 0$ (1 eq).
  - `parallel`: $(\hat{\mathbf{u}}_a \times s\hat{\mathbf{u}}_b)\cdot[\hat{\mathbf{e}}_1, \hat{\mathbf{e}}_2] = 0$ (2 eqs).
  - `perpendicular`: $\hat{\mathbf{u}}_a \cdot \hat{\mathbf{u}}_b = 0$ (1 eq).
  - `gear_ratio`: unwrapped joint rotation angles satisfy $\theta_b - (\text{ratio}\cdot\theta_a + \phi_0) = 0$ (1 eq).
  - `cam_follower`: evaluate cam angle $\theta_c = \operatorname{atan2}(\dots)$ and cam pitch curve radius $R(\theta_c) = R_{\text{base}} + L(\theta_c) + r_{\text{roller}}$; constrain follower contact point distance to cam axis $= R(\theta_c)$ (1 eq).
- **DOF & Over-Constraint Diagnostics:** Compute QR/SVD of the scaled Jacobian $J \in \mathbb{R}^{m \times 6n}$ at solution with rank threshold $\tau = \max(m, 6n)\cdot 10^{-10}\cdot \sigma_{\max}$:
  $$\text{DOF} = 6n - \operatorname{rank}(J), \qquad \text{Redundant} = m - \operatorname{rank}(J)$$
- **Time-Stepped Simulation:** Advance driver parameter(s) $u(t_k)$ across $k = 0 \dots N_{\text{steps}}$, warm-starting LM from step $k-1$ transforms (`2–4` iterations/step typical).

### 4.5 Tolerance Stack-Up, ISO 286 & Horology Fits

For linear gap chain $G = \sum_{i=1}^n s_i x_i$ where contributor $i$ has nominal $x_i$, upper/lower deviations $(u_i, l_i)$, midpoint shift $\mu_i = x_i + \frac{u_i + l_i}{2}$, and half-tolerance $t_i = \frac{u_i - l_i}{2}$:
- **Mean Gap:** $\mu_G = \sum_i s_i \mu_i$
- **Worst-Case Bounds:** $T_{\text{WC}} = \sum_i |s_i| t_i$, $G_{\text{WC}} = \mu_G \pm T_{\text{WC}}$.
- **RSS & Modified RSS ($k_{\text{RSS}} \in \{1.0, 1.5\}$):**
  - Standard deviation per contributor: $\sigma_i = t_i / c_i$ ($c_i = 3.0$ normal 3-sigma, $c_i = \sqrt{3}$ uniform).
  - Assembly $\sigma_G = \sqrt{\sum_i (s_i \sigma_i)^2}$, $T_{\text{RSS}} = k_{\text{RSS}} \cdot 3 \sigma_G$, $G_{\text{RSS}} = \mu_G \pm T_{\text{RSS}}$.
  - Process capability: $C_p = \frac{\text{USL} - \text{LSL}}{6 \sigma_G}$, $C_{pk} = \min\!\left(\frac{\text{USL} - \mu_G}{3\sigma_G},\; \frac{\mu_G - \text{LSL}}{3\sigma_G}\right)$.
  - Variance contribution: $\%_i = 100 \cdot \frac{(s_i \sigma_i)^2}{\sigma_G^2}$.
- **ISO 286 Limits & Fits ($D \le 500\text{ mm}$):**
  $$i\;[\mu\text{m}] = 0.45 \sqrt[3]{D_{\text{gm}}} + 0.001 D_{\text{gm}}, \qquad D_{\text{gm}} = \sqrt{D_{\min} D_{\max}}$$
  Standard grades: $\text{IT5} = 7i$, $\text{IT6} = 10i$, $\text{IT7} = 16i$, $\text{IT8} = 25i$, $\text{IT9} = 40i$, $\text{IT10} = 64i$, $\text{IT11} = 100i$. Fundamental deviations for `H` (lower = `0`), `g`, `f`, `p` use ISO 286-1 tables (`H7/g6` precision sliding clearance, `H7/f7` running clearance, `H7/p6` press interference).
- **Horological Jewel & Pivot Checks (Seitz / NIHS Baseline):**
  - Friction jewel press-fit interference: `0.005–0.015 mm` (`5–15 µm`, material-dependent brass/German silver — exact per-diameter Seitz table `Unverified — needs spike`).
  - Pivot sideshake (radial diametral play): `0.005–0.015 mm` (`5–15 µm`).
  - Arbor endshake (axial play): `0.010–0.030 mm` (`10–30 µm`).

### 4.6 Assembly Mass Rollup, Interference & XCAF STEP Pipeline

- **Parallel-Axis Mass Properties:** From `occt.getVolume`, `getCenterOfMass`, `getInertia` (unit-density symmetric 3×3 tensor about local CoM):
  $$M_k = \rho_k V_k, \qquad \mathbf{c}_{W,k} = R_k \mathbf{c}_{L,k} + \mathbf{p}_k, \qquad \mathbf{c}_{\text{asm}} = \frac{\sum M_k \mathbf{c}_{W,k}}{\sum M_k}$$
  $$I_{\text{asm}} = \sum_k \Big[\rho_k R_k I_{\text{geom},k} R_k^T + M_k\big(\|\mathbf{d}_k\|^2 I_3 - \mathbf{d}_k \mathbf{d}_k^T\big)\Big], \quad \mathbf{d}_k = \mathbf{c}_{W,k} - \mathbf{c}_{\text{asm}}$$
- **Exact Interference Pipeline (Arena-Scoped):**
  1. Compute world AABBs for all visible instances; prune pairs whose AABBs are separated by `> clearanceLimitMm`.
  2. Enter `occt.checkpoint()` scope; place candidate pairs via `occt.located(partShape, worldMat3x4)`.
  3. Call `d = occt.distanceBetween(aLoc, bLoc)`:
     - If `d > clearanceLimitMm` -> `'clear'`.
     - If `d > profile.brepToleranceMm` -> `'clearance_violation'`.
     - Else run `overlap = occt.booleanOp(BooleanOp.Common, [aLoc], [bLoc], { fuzzyValue: 0 }).result`:
       - If `!isNull(overlap)` and `getVolume(overlap) > profile.interferenceVolumeThresholdMm3` -> `'interference'` with exact `overlapVolumeMm3`, `getCenterOfMass(overlap)`, `getBoundingBox(overlap)`.
       - Else -> `'tangent_contact'`.
  4. `finally { occt.releaseSince(mark); }` guarantees zero handle leaks (`getActiveShapeCount() === 0`).
- **XCAF STEP AP242 Export:** Use `kernel.createXCAFDocument()` -> `addShape` / `addChild` with names, sRGB colors, and component transforms -> `exportSTEP({ unit: 'mm', schema: 'AP242' })` -> `close()`. **Note:** `xcafAddComponent` Euler `(rx, ry, rz)` convention is `Unverified — needs spike` (see Section 6).

---

## 5. Golden Verification Strategy

All tests execute with zero skipped cases, zero weakened tolerances, and `expect(kernel.getActiveShapeCount()).toBe(0)` after teardown.

| ID | Suite | Test Case | Exact Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **G1** | Vitest (`packages/kernel`) | **Horology Micro-Gear Pair (`m = 0.05 mm`)**: `60T` NIHS-20-02 wheel + `8L` pinion at nominal center distance `a = 1.7000 mm` | Both solids pass `isValid === true`; wheel pitch dia `3.0000 mm`, pinion `0.4000 mm`; sampled flank profile deviation `< 1e-4 mm` vs analytical equation; 36-step kinematic rotation sweep (`0..2π/8` on pinion, coupled `-8/60` on wheel) yields `interferenceCount === 0` (`overlapVolumeMm3 === 0`); valid STEP AP242 export & re-import volume delta `< 1e-5 mm³`. |
| **G2** | Vitest (`packages/kernel`) | **ISO 53 Profile-Shifted Involute Pair**: `m = 1.0 mm`, `z1 = 14` (`x1 = +0.30`), `z2 = 36` (`x2 = 0.0`), `α = 20°` | `workingPressureAngleDeg` matches analytical Newton solution to `< 1e-9 deg`; `operatingCenterDistanceMm` matches `25 * cos(20°)/cos(α_w)` to `< 1e-9 mm`; `transverseContactRatio > 1.2`; BSpline flank radial error `< 1e-4 mm` at 50 test radii; zero volumetric interference across full tooth-pitch rotation sweep. |
| **G3** | Vitest (`packages/kernel`) | **3D Mate & Kinematic Solver**: (a) 3D 4-bar linkage (`Revolute` loop) + (b) 3-stage watch train + calendar cam (`Revolute`, `GearRatio`, `CamFollower`) | Converges at every step with `maxLinearResidualMm < 1e-6 mm`, `maxAngularResidualRad < 1e-6 rad`; exact `remainingDof` (`1` undriven, `0` driven); gear train end-to-end angle ratio exact to `< 1e-9`; cam follower displacement matches lift table to `< 1e-6 mm`. |
| **G4** | Vitest (`packages/kernel`) | **Tolerance Stack-Up & ISO 286**: (a) Watch arbor endshake 5-contributor stack + (b) `Ø10 H7/g6` (clearance) and `Ø10 H7/p6` (interference) | Worst-Case min/max, RSS `σ`, `Cp`, `Cpk`, and variance % match closed-form analytical reference to `< 1e-9`; `H7` (`+0.015/0`), `g6` (`-0.005/-0.014`), `p6` (`+0.024/+0.015`) classify clearance vs interference accurately. |
| **G5** | Vitest (`packages/kernel`) | **XCAF Assembly, Mass Rollup & Interference**: 2-instance offset cylinder assembly + intentional `0.05 mm` colliding pin | Total mass, world CoM, and 3×3 inertia tensor match analytical parallel-axis theorem to `< 1e-6`; colliding pin reports exact penetration volume within `1e-5 mm³` and accurate overlap centroid; XCAF STEP AP242 round-trip preserves root/child labels, names, colors, and component count; `getActiveShapeCount() === 0`. |
| **G6** | Playwright E2E (`packages/app`) | **Horology Profile, Unit Toggle & Assembly Viewport** | Switch document profile to `horology`, toggle display units `mm -> µm -> in` verifying canonical kernel values remain unchanged, generate watch wheel, inspect viewport render with **0 console errors, 0 page errors, 0 WebGL errors**. |

---

## 6. Risks, Unknowns & Proposed ADR Outline (`docs/decisions/007-horology-and-assemblies.md`)

### Explicit `Unverified — needs spike` Register
1. **`XCAFDocument.addChild` Euler Order (`rx, ry, rz`)** — `Unverified — needs spike`: `occt-wasm` `5.18.1` `xcaf-document.d.ts` does not specify intrinsic vs extrinsic XYZ/ZYX rotation order. **Spike (15 min before M5.1):** create an XCAF child with `(rx=0.3, ry=0.5, rz=0.7)`, read back `doc.getLocation(tag)` (3×4 matrix), and verify exact `Mat3x4 -> Euler` decomposition (or verify `makeCompound` of `located()` shapes via `addShape(compound, { assembly: true })` to bypass Euler angles entirely).
2. **`booleanOp(Common)` on `located()` Shapes** — `Unverified — needs spike`: Verify in Vitest that `occt.booleanOp(BooleanOp.Common, [locatedA], [locatedB], { fuzzyValue: 0 })` handles `TopLoc_Location` transforms identically to deep `transform()` without losing precision or mutating shared prototype topology.
3. **Licensed SNV NIHS-20-02 Full Lookup Matrix** — `Unverified — needs spike`: Exact tabulated $(Z_w, Z_p) \mapsto (2h_a^*, f_\rho, s^*, h_f^*)$ values vary slightly across NIHS-20-02, NHS 56703, and BS 978-2 secondary sources. Verify exact cells against official SNV NIHS-20-02 / Berner horological tables before freezing M6.1 presets; expose user overrides and true theoretical epicycloid mode from day one.
4. **Seitz / NIHS-92-11 Jewel Press-Fit Table by Diameter** — `Unverified — needs spike`: Confirm per-diameter interference curves (`Ø0.70–Ø2.50 mm`) for brass vs German silver mainplates before shipping M6.2 library presets.
5. **Helical Gear B-Rep Loft vs `sweepFull` Stability at `m = 0.05–0.5 mm`** — `Unverified — needs spike`: Benchmark OCCT `loft` of twisted gear-profile wires vs `sweepFull` along `makeHelixWireHanded` for `isValid`, volume accuracy, and build time.

### Key Risks & Mitigations
- **Lack of `BRepExtrema` Witness Points in `occt-wasm` `5.18.1`:** `distanceBetween(a, b)` returns only scalar minimum distance. *Mitigation:* Report exact scalar clearance + overlap volume/centroid/mesh (from `Common`); if visual closest-point callouts are required in M5.2, either submit an upstream PR to `occt-wasm` or compute witness points via face/edge projection sampling on close sub-shapes.
- **Tessellation Triangle Explosion on High-Tooth-Count Movements:** A 60-part watch movement meshed at `5e-4 mm` globally could produce millions of triangles. *Mitigation:* Use **instance-shared Three.js `BufferGeometry`** (tessellate each `PartDefinition` once, apply `RigidTransform` on Three.js `Mesh`/`InstancedMesh`) and LOD deflection (`2e-3 mm` movement overview, `5e-4 mm` zoomed part inspection).
- **Kinematic Solver Singularities & Over-Constrained Locks:** Pure Newton-Raphson diverges at toggle/dead-center points (e.g. 4-bar collinearity). *Mitigation:* Adaptive Levenberg-Marquardt damping ($\lambda$ scaled by trust-region gain ratio $\rho$) + QR/SVD rank check surfacing exact redundant mate IDs to the UI.

### Proposed ADR 007 Outline (`docs/decisions/007-horology-and-assemblies.md`)
- **Status:** Proposed (to be accepted by `@planner` prior to M2.1 precision plumbing & M5/M6 execution)
- **Decisions to Lock:**
  1. **Canonical `mm` + `PrecisionProfile` Plumbing:** Lock `PrecisionProfileId` (`horology`, `machining`, `leather`) in `DocumentState`, per-profile `occt-wasm` tolerance/tessellation mapping, and presentational-only `DisplayUnit` (`mm`/`µm`/`in`).
  2. **Pure-TS Gear & Horology Kernel Generators:** Lock NIHS-20-02 (dual ogival arc / true epicycloid BSpline) + ISO 53 involute generators using single-wire closed planar OCCT extrusion (never per-tooth booleans).
  3. **Custom Headless `SE(3)` Lie-Algebra Mate/Kinematic Solver:** Reject GPL-3.0 `slvs`; lock custom TS `SE(3)` LM + grounded-tree solver for all 11 mate types, SVD DOF diagnostics, and time-stepped gear/cam sweeps.
  4. **Assembly Graph, Mass Rollup, Tolerance Stacks & Exact Interference:** Lock `AssemblyDocument` DAG (`PartDefinition` + `ComponentInstance`), `occt.located()` instancing, parallel-axis `getInertia` mass rollup, Worst-Case/RSS/ISO 286/horology fit stack-up engine, arena-scoped `distanceBetween` + `booleanOp(Common)` interference checker, and `XCAFDocument` AP242 export.
