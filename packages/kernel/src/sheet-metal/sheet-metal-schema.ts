import type { ShapeId } from '../port/brep-kernel.js';
import type { PrecisionProfileId } from '../precision/precision-profile.js';
import type { Vec2 } from '../sketch/sketch-schema.js';

/** Bend calculation input mode: dimensionless K-factor, direct BA, or direct BD. */
export type BendAllowanceMode = 'k_factor' | 'bend_allowance' | 'bend_deduction';

/** Flange attachment offset relative to the parent flange boundary edge. */
export type FlangePositionMode = 'material_inside' | 'material_outside' | 'bend_outside';

/** Bend relief cutout geometry where a flange meets a parent edge or adjacent wall. */
export type BendReliefKind = 'none' | 'rectangular' | 'obround' | 'tear';

/** Corner relief cutout geometry at the intersection of two adjacent bends. */
export type CornerReliefKind = 'none' | 'circular' | 'square' | 'bend_waist';

/** Supported sheet-metal hem profiles (R8 §3.3, §4.2.1). */
export type HemStyle = 'closed' | 'open' | 'teardrop' | 'rolled';

/** Reference air-bending sheet-metal material preset identifiers (A1 §3.2). */
export type SheetMetalMaterialPresetId =
  | 'mild_steel_crs'
  | 'stainless_304'
  | 'aluminum_5052_h32'
  | 'aluminum_6061_t6';

/** Published air-bending engineering reference defaults (override with shop Test 5 coupon). */
export interface SheetMetalMaterialPreset {
  readonly id: SheetMetalMaterialPresetId;
  readonly label: string;
  readonly defaultKFactor: number;
  readonly sharpBendKFactor: number;
  readonly largeRadiusKFactor: number;
  /** Minimum recommended inside bend radius as a multiple of sheet thickness T. */
  readonly minInsideRadiusMultipleT: number;
  /** Recommended air-bending V-die width as a multiple of sheet thickness T. */
  readonly recommendedVDieMultipleT: number;
  readonly source: 'reference-default';
  readonly notes: string;
}

/**
 * Reference air-bending alloy presets (A1 §3.2).
 * Explicitly tagged `source: 'reference-default'` because shop press-brake tooling
 * and empirical bend deductions remain `TODO-OWNER` until measured via bend coupon.
 */
export const SHEET_METAL_MATERIAL_PRESETS: Readonly<
  Record<SheetMetalMaterialPresetId, SheetMetalMaterialPreset>
> = Object.freeze({
  mild_steel_crs: Object.freeze({
    id: 'mild_steel_crs',
    label: 'Mild Steel (CRS 1008/1018 / A36)',
    defaultKFactor: 0.4,
    sharpBendKFactor: 0.33,
    largeRadiusKFactor: 0.44,
    minInsideRadiusMultipleT: 1.0,
    recommendedVDieMultipleT: 8.0,
    source: 'reference-default',
    notes: 'Baseline 1.0x bend force air-bending reference; override with shop 90 deg coupon.',
  }),
  stainless_304: Object.freeze({
    id: 'stainless_304',
    label: '304 Stainless Steel',
    defaultKFactor: 0.44,
    sharpBendKFactor: 0.42,
    largeRadiusKFactor: 0.45,
    minInsideRadiusMultipleT: 1.5,
    recommendedVDieMultipleT: 10.0,
    source: 'reference-default',
    notes: '~1.5x mild-steel press tonnage, 2-4 deg springback; avoid Ri < 1.5T.',
  }),
  aluminum_5052_h32: Object.freeze({
    id: 'aluminum_5052_h32',
    label: '5052-H32 Aluminum',
    defaultKFactor: 0.4,
    sharpBendKFactor: 0.38,
    largeRadiusKFactor: 0.42,
    minInsideRadiusMultipleT: 1.0,
    recommendedVDieMultipleT: 8.0,
    source: 'reference-default',
    notes: 'Formable aluminum alloy suited for bent hoppers and enclosures.',
  }),
  aluminum_6061_t6: Object.freeze({
    id: 'aluminum_6061_t6',
    label: '6061-T6 Aluminum',
    defaultKFactor: 0.45,
    sharpBendKFactor: 0.44,
    largeRadiusKFactor: 0.48,
    minInsideRadiusMultipleT: 2.0,
    recommendedVDieMultipleT: 10.0,
    source: 'reference-default',
    notes: 'High cracking risk if Ri < 2.0T; bend perpendicular to rolling grain.',
  }),
});

/** Structured DFM warning codes for sheet-metal manufacturability audits (A1 §3.2). */
export type SheetMetalDfmWarningCode =
  | 'TIGHT_INSIDE_RADIUS'
  | 'SHORT_FLANGE_LEG'
  | 'HOLE_NEAR_BEND'
  | 'MISSING_CORNER_RELIEF'
  | 'REFERENCE_K_FACTOR_UNMEASURED';

/** Structured DFM advisory emitted alongside sheet-metal builds. */
export interface SheetMetalDfmWarning {
  readonly code: SheetMetalDfmWarningCode;
  readonly severity: 'info' | 'warning';
  readonly featureId: string;
  readonly message: string;
}

/** Error codes thrown on invalid sheet-metal bend trees or parameters. */
export type SheetMetalErrorCode =
  | 'INVALID_BASE_POLYGON'
  | 'INVALID_BEND_PARAMETER'
  | 'CYCLIC_BEND_TREE'
  | 'UNKNOWN_PARENT_FLANGE'
  | 'INVALID_PARENT_EDGE'
  | 'DUPLICATE_FEATURE_ID'
  | 'DUPLICATE_EDGE_ATTACHMENT'
  | 'IMPOSSIBLE_FLANGE_LEG'
  | 'INVALID_CUTOUT'
  | 'INVALID_3D_SOLID';

/** Typed error for sheet-metal validation and 3D/2D construction failures. */
export class SheetMetalError extends Error {
  readonly code: SheetMetalErrorCode;

  constructor(code: SheetMetalErrorCode, message: string) {
    super(message);
    this.name = 'SheetMetalError';
    this.code = code;
  }
}

/** Global bend rule governing thickness, default inside radius, K-factor/BA/BD, and reliefs. */
export interface SheetMetalBendRule {
  readonly thicknessMm: number;
  readonly defaultInsideRadiusMm: number;
  readonly mode: BendAllowanceMode;
  /** Optional reference material preset (for default K-factor & DFM checks). */
  readonly materialPresetId?: SheetMetalMaterialPresetId | undefined;
  /** Dimensionless neutral-axis ratio in (0, 1); required when mode === 'k_factor'. */
  readonly kFactor?: number | undefined;
  /** Explicit bend allowance in mm when mode === 'bend_allowance'. */
  readonly bendAllowanceMm?: number | undefined;
  /** Explicit bend deduction in mm when mode === 'bend_deduction'. */
  readonly bendDeductionMm?: number | undefined;
  readonly reliefKind: BendReliefKind;
  readonly reliefWidthMm?: number | undefined;
  readonly reliefDepthMm?: number | undefined;
}

/** Parametric 2D cutout placed in the local 2D coordinate frame of a target flange. */
export interface SheetMetalCutoutSpec {
  readonly id: string;
  /** Target flange ID (`'base'` or an edge-flange ID). */
  readonly targetFlangeId: string;
  readonly shape:
    | { readonly kind: 'circle'; readonly center: Vec2; readonly radiusMm: number }
    | {
        readonly kind: 'rect';
        readonly center: Vec2;
        readonly widthMm: number;
        readonly heightMm: number;
        readonly cornerRadiusMm?: number | undefined;
      }
    | { readonly kind: 'polygon'; readonly vertices: readonly Vec2[] };
}

/** Parametric edge flange attached to an edge of `'base'` or an upstream edge flange. */
export interface SheetMetalEdgeFlangeSpec {
  readonly id: string;
  /** Parent flange ID (`'base'` or an upstream flange ID — forms a bend tree). */
  readonly parentFlangeId: string;
  /** 0-based boundary edge index of parent flange's 2D outline polygon. */
  readonly parentEdgeIndex: number;
  /** Exterior flange leg length from virtual sharp/outside mold line (mm). */
  readonly lengthMm: number;
  /** Bend angle from flat in canonical radians, strictly in (0, PI) (e.g. PI/2 for 90 deg). */
  readonly bendAngleRad: number;
  /** Bend direction relative to parent flange normal (`'up'` = +normal, `'down'` = -normal). */
  readonly direction: 'up' | 'down';
  readonly positionMode?: FlangePositionMode | undefined;
  readonly insideRadiusMm?: number | undefined;
  readonly kFactorOverride?: number | undefined;
  readonly bendAllowanceOverrideMm?: number | undefined;
  readonly bendDeductionOverrideMm?: number | undefined;
  /** Optional side-edge taper angles (rad) for trapezoidal hopper walls (`MG-1`) & miter clearances. */
  readonly startMiterAngleRad?: number | undefined;
  readonly endMiterAngleRad?: number | undefined;
  /** Optional corner miter gap in mm between adjacent flanges meeting at a corner. */
  readonly miterGapMm?: number | undefined;
  readonly reliefKind?: BendReliefKind | undefined;
  readonly reliefWidthMm?: number | undefined;
  readonly reliefDepthMm?: number | undefined;
}

/** Parametric hem attached to an edge of `'base'` or an upstream edge flange. */
export interface SheetMetalHemSpec {
  readonly id: string;
  readonly parentFlangeId: string;
  readonly parentEdgeIndex: number;
  readonly style: HemStyle;
  readonly direction: 'up' | 'down';
  /** Return leg length in mm (flat leg past bend). */
  readonly legLengthMm: number;
  /** Gap between faces in mm (used by 'open'; 0 for 'closed'). */
  readonly gapMm?: number | undefined;
  /** Inside radius in mm (used by 'teardrop' and 'rolled'). */
  readonly insideRadiusMm?: number | undefined;
  /** Sweep angle in radians for 'teardrop' (default 195 deg) or 'rolled' (default 225 deg). */
  readonly rollAngleRad?: number | undefined;
  /** Optional explicit bend allowance override in mm (e.g. closed-hem shop factor). */
  readonly bendAllowanceOverrideMm?: number | undefined;
  readonly kFactorOverride?: number | undefined;
}

/** Complete parametric specification for a dual 3D/2D sheet-metal part. */
export interface SheetMetalPartSpec {
  readonly id: string;
  readonly name: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly bendRule: SheetMetalBendRule;
  /** Closed CCW 2D polygon defining the base flange in XY plane (mm). */
  readonly basePolygon: readonly Vec2[];
  readonly edgeFlanges: readonly SheetMetalEdgeFlangeSpec[];
  readonly hems?: readonly SheetMetalHemSpec[] | undefined;
  readonly cutouts?: readonly SheetMetalCutoutSpec[] | undefined;
  readonly cornerRelief?:
    | {
        readonly kind: CornerReliefKind;
        readonly sizeMm: number;
      }
    | undefined;
}

/** Pure-TS bend line metadata emitted onto flat pattern `crease` layer + annotations. */
export interface FlatPatternBendLine {
  readonly bendId: string;
  readonly start: Vec2;
  readonly end: Vec2;
  readonly direction: 'up' | 'down';
  readonly bendAngleRad: number;
  readonly insideRadiusMm: number;
  readonly kFactor: number;
  readonly bendAllowanceMm: number;
  readonly bendDeductionMm: number;
  readonly ossbMm: number;
  /** Parallel tangent lines offset +/- BA/2 from the bend centerline (for `construction` layer). */
  readonly tangentLineA: readonly [Vec2, Vec2];
  readonly tangentLineB: readonly [Vec2, Vec2];
}

/** Single hole/cutout loop inside a 2D sheet-metal flat pattern. */
export type FlatPatternHoleContour =
  | { readonly kind: 'circle'; readonly id: string; readonly center: Vec2; readonly radiusMm: number }
  | { readonly kind: 'polygon'; readonly id: string; readonly vertices: readonly Vec2[] };

/** Pure-TS 2D flat pattern output (converted to `Export2DDocument` in `@sjcad/interchange`). */
export interface SheetMetalFlatPattern {
  readonly partId: string;
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly thicknessMm: number;
  readonly outerContour: readonly Vec2[];
  readonly holeContours: readonly FlatPatternHoleContour[];
  readonly bendLines: readonly FlatPatternBendLine[];
  readonly totalFlatLengthXMm: number;
  readonly totalFlatWidthYMm: number;
  readonly flatAreaMm2: number;
  readonly dfmWarnings: readonly SheetMetalDfmWarning[];
}

/** Output of `buildSheetMetalPart`: manifold 3D bent solid + exact 2D flat pattern. */
export interface SheetMetalBuildResult {
  /** Caller-owned 3D bent B-Rep solid handle (`isValidShape === true`). */
  readonly bentSolidId: ShapeId;
  readonly flatPattern: SheetMetalFlatPattern;
}
