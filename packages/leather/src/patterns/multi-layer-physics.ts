/**
 * Multi-layer leather composite physics & geometry solvers (`LeatherLayerStackV2`).
 *
 * Implements:
 * 1. Ordered Z-stack schema (`face`, `interlining`, `core`, `hardware-backer`, `liner`)
 *    with per-ply grain orientation & attachment modes.
 * 2. Dissimilar-modulus neutral-axis shift solver (`computeDissimilarNeutralAxis`) +
 *    bimetallic curl tendency indicator (Volume 6 §3).
 * 3. Curved-lamination ("gluing on a curve") kinematics (`computeCurvedLaminationKinematics`)
 *    with 1.8% compressive buckle-risk flag & dry-hinge / mandrel guidance (Volume 5 §4).
 * 4. Raised *bombe* crown drape-expansion solver (`computeBombeDrapeExpansion`) for
 *    trapezoidal, circular-dome, and parabolic-dome fillers + longitudinal taper generator
 *    (Volume 7 §4).
 * 5. Floating drop-in vs. *double-colle* bag liner negative-ease solver
 *    (`computeDropInLinerNegativeEase`, Volume 7 §6).
 * 6. Beveled hardware backer patch & *remborde* corner-notch geometry helpers
 *    (`computeHardwareBackerPatch`, `computeRembordeCornerNotch`, Volumes 5 & 7).
 *
 * Pure headless TypeScript (zero DOM, Three.js, WebGL, or `occt-wasm` imports).
 * Canonical IEEE-754 double-precision millimeters (`mm`).
 */

import {
  computeStackThicknessBand,
  mmToOz,
  type LaminatedLayerSpec,
  type LaminatedStackThicknessBand,
} from '../hide-library.js';
import type { Point2D } from '../stitch-line.js';
import { LeatherPatternError } from './pattern-schema.js';

/** Compressive strain threshold (`1.8%`) above which flat-glued inner liners buckle into transverse ripples. */
export const CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD = 0.018;

/** Ordered structural roles within a multi-ply leather assembly. */
export type PlyRole = 'face' | 'interlining' | 'core' | 'hardware-backer' | 'liner';

/** Anisotropic grain-orientation schedule across face & liner plies (Volume 5 §2.2). */
export type GrainOrientationSchedule = '0/0' | '0/90' | 'opposing-belly-flip' | '90/90';

/** Lamination bonding mode controlling shear transfer across curves & bag cavities. */
export type PlyAttachmentMode = 'full-glue' | 'curved-mandrel' | 'dry-hinge' | 'floating-drop-in';

/** Single ordered ply inside `LeatherLayerStackV2`. */
export interface LayerPlyV2 {
  readonly id: string;
  readonly label: string;
  readonly role: PlyRole;
  /** Nominal ply thickness in mm (`> 0`). */
  readonly thicknessMm: number;
  /** Optional supplier thickness half-tolerance in mm (`>= 0`). */
  readonly toleranceMm?: number | undefined;
  /** Tensile elastic modulus in MPa (`> 0`, e.g. 60 MPa veg-tan FG, 15 MPa chrome TG, 193000 MPa 301 steel). */
  readonly elasticModulusMpa: number;
  /** Grain orientation relative to primary strap/panel axis in degrees (`0` = parallel to spine). */
  readonly grainAngleDeg?: number | undefined;
  /** Optional material catalog ID (`LEATHER_PHYSICS_CATALOG` or `TECHNICAL_CORE_AND_LINER_CATALOG`). */
  readonly materialId?: string | undefined;
  /** Whether leather ply is split-leveled (`±0.2 mm`) vs unsplit (`±0.4 mm`). */
  readonly isSplit?: boolean | undefined;
  /** True for hydrophilic veg-tan/cellulose plies that swell with moisture (bimetallic curl driver). */
  readonly isHygroscopic?: boolean | undefined;
  readonly burnishable?: boolean | undefined;
  readonly laserCutSafe?: boolean | undefined;
  readonly highWaxOilContent?: boolean | undefined;
  readonly chromeMetalCorrosionRisk?: boolean | undefined;
  readonly requiresDryFilmOrBacking?: boolean | undefined;
  readonly minSafeSkiveThicknessMm?: number | undefined;
}

/**
 * Multi-layer ordered Z-stack representation for 2-, 3-, and 4+ ply leather constructions.
 *
 * By default (`stackOrder: 'face-to-liner'`), `plies[0]` is the exterior **face** (outer bend)
 * and `plies[plies.length - 1]` is the interior **liner** (inner bend at `y = 0`).
 */
export interface LeatherLayerStackV2 {
  readonly id: string;
  readonly name: string;
  readonly plies: readonly LayerPlyV2[];
  /** Ordering convention of `plies` array (default `'face-to-liner'`). */
  readonly stackOrder?: 'face-to-liner' | 'liner-to-face' | undefined;
  readonly grainOrientation: GrainOrientationSchedule;
  readonly attachmentMode: PlyAttachmentMode;
  /** Optional width of unglued slip zone when `attachmentMode === 'dry-hinge'` (mm). */
  readonly dryHingeWidthMm?: number | undefined;
}

/** Evaluated transformed-section neutral axis & bimetallic curl diagnostics. */
export interface DissimilarNeutralAxisResult {
  readonly totalThicknessMm: number;
  /** Exact neutral axis height `y_NA` measured from the inner-bend (liner bottom) surface `y = 0` in mm. */
  readonly neutralAxisFromInnerMm: number;
  /** Dimensionless composite neutral-axis factor `k_eff = y_NA / T_total` in `(0, 1)`. */
  readonly effectiveNeutralAxisFactorK: number;
  /** Shift from geometric midpoint `y_NA - T_total / 2` in mm (`> 0` shifted toward outer face). */
  readonly neutralAxisShiftMm: number;
  /** Composite axial stiffness per unit width `sum(E_i * t_i)` in N/mm. */
  readonly compositeAxialStiffnessNPerMm: number;
  /** Transformed bending rigidity per unit width `sum(E_i * (t_i^3 / 12 + t_i * (y_i - y_NA)^2))` in N*mm. */
  readonly compositeBendingRigidityNmm: number;
  /** Ratio `max(E_i) / min(E_i)` across the stack. */
  readonly modulusRatio: number;
  /** Predicted curl direction driven by modulus asymmetry and hygroscopic mismatch. */
  readonly bimetallicCurlTendency: 'none' | 'toward-face' | 'toward-liner';
  readonly curlRiskLevel: 'low' | 'moderate' | 'high';
  readonly thicknessBand: LaminatedStackThicknessBand;
}

/** Input specification for `computeCurvedLaminationKinematics`. */
export interface CurvedLaminationKinematicsInput {
  /** Total bend angle `theta` in radians (`> 0`, e.g. `Math.PI` for 180 deg, `2 * Math.PI` for belt loop). */
  readonly bendAngleRad: number;
  /** Inner mandrel / bend radius `R_inner` in mm (`> 0`). */
  readonly innerMandrelRadiusMm: number;
  /** Either supply a full `stack` OR `totalThicknessMm` (or `faceThicknessMm` + `linerThicknessMm`). */
  readonly stack?: LeatherLayerStackV2 | undefined;
  readonly totalThicknessMm?: number | undefined;
  readonly faceThicknessMm?: number | undefined;
  readonly linerThicknessMm?: number | undefined;
  /** Explicit neutral-axis factor `k` (auto-solved from `stack` if provided; otherwise defaults to `0.50`). */
  readonly neutralAxisFactorK?: number | undefined;
  readonly attachmentMode?: PlyAttachmentMode | undefined;
}

/** Evaluated curved-lamination differential lengths, strains, and buckling guidance. */
export interface CurvedLaminationKinematicsResult {
  readonly bendAngleRad: number;
  readonly innerMandrelRadiusMm: number;
  readonly outerRadiusMm: number;
  readonly neutralAxisRadiusMm: number;
  readonly totalThicknessMm: number;
  readonly effectiveNeutralAxisFactorK: number;
  /** Exact outer-vs-inner surface pre-bend length differential `theta * (R_outer - R_inner)` in mm. */
  readonly deltaLengthMm: number;
  /** Midplane-to-midplane differential `theta * (t_face + t_liner) / 2` in mm (when 2-ply thicknesses known). */
  readonly deltaLengthMidplaneMm: number;
  /** Required outer-face length increase relative to neutral axis `+theta * (1 - k) * T` in mm. */
  readonly faceLengthAdjustmentMm: number;
  /** Required inner-liner length reduction relative to neutral axis `-theta * k * T` in mm. */
  readonly linerLengthAdjustmentMm: number;
  /** Outer surface tensile strain when flat-glued & bent `(R_outer - R_NA) / R_NA` (`> 0`). */
  readonly outerTensileStrain: number;
  /** Inner surface compressive strain when flat-glued & bent `(R_inner - R_NA) / R_NA` (`< 0`). */
  readonly innerCompressiveStrain: number;
  /** True when `|innerCompressiveStrain| > 0.018` (`1.8%` compressive ripple limit). */
  readonly hasBuckleRisk: boolean;
  readonly buckleRiskLevel: 'low' | 'moderate' | 'critical';
  /** Minimum inner radius that can be flat-glued without exceeding `1.8%` inner strain. */
  readonly minSafeFlatGlueRadiusMm: number;
  /** Recommended mandrel forming radius for zero-wrinkle curved lamination in mm. */
  readonly recommendedMandrelRadiusMm: number;
  /** Recommended unglued dry-hinge mask zone width (`6–10 mm`) for fold joints. */
  readonly recommendedDryHingeWidthMm: number;
  readonly recommendedAttachmentMode: PlyAttachmentMode;
}

/** Supported analytical raised *bombe* crown cross-section profiles (Volume 7 §4). */
export type BombeProfileKind = 'trapezoidal' | 'circular-dome' | 'parabolic-dome';

/** Input specification for `computeBombeDrapeExpansion`. */
export interface BombeDrapeExpansionSpec {
  readonly profile: BombeProfileKind;
  /** Total base chord width `c` of the raised core (*ame*) in mm (`> 0`). */
  readonly coreWidthMm: number;
  /** Central crown rise height `h` in mm (`>= 0`). */
  readonly crownHeightMm: number;
  /** Horizontal beveled shoulder run `b` (`w_s`) per side in mm (required for `'trapezoidal'`). */
  readonly shoulderRunMm?: number | undefined;
  /** Optional finished strap width `W` in mm to report required face cut width. */
  readonly finishedStrapWidthMm?: number | undefined;
  /** Optional extra trim-after-glue (*surcoupe*) allowance per side in mm (default `0`). */
  readonly trimAllowancePerSideMm?: number | undefined;
}

/** Analytical crown drape-expansion result for raised *bombe* straps & dress belts. */
export interface BombeDrapeExpansionResult {
  readonly profile: BombeProfileKind;
  readonly coreWidthMm: number;
  readonly crownHeightMm: number;
  /** Exact analytical extra transverse drape width `Delta W` consumed by climbing over the core in mm. */
  readonly deltaWidthMm: number;
  /** Total draped arc length across the core base chord (`coreWidthMm + deltaWidthMm`) in mm. */
  readonly drapedCorePathLengthMm: number;
  /** Flat top plateau width `c - 2*b` for trapezoidal cores (undefined for domes). */
  readonly plateauWidthMm?: number | undefined;
  /** Shoulder bevel angle `atan2(h, b)` in degrees for trapezoidal cores. */
  readonly shoulderBevelAngleDeg?: number | undefined;
  /** Circular-arc dome radius `R_d = (c^2 + 4h^2) / (8h)` in mm for circular domes. */
  readonly domeRadiusMm?: number | undefined;
  /** Required flat face blank width when `finishedStrapWidthMm` is supplied. */
  readonly requiredFaceCutWidthMm?: number | undefined;
}

/** Specification for longitudinal *bombe* thickness taper profile (watch straps & dress belts). */
export interface BombeLongitudinalProfileSpec {
  readonly profile: BombeProfileKind;
  readonly coreWidthMm: number;
  readonly shoulderRunMm?: number | undefined;
  readonly totalLengthMm: number;
  /** Lug/buckle clearance before core starts (typically `8–10 mm` on watch straps). */
  readonly startClearanceMm: number;
  /** Ramp-up distance from `0` to `maxCrownHeightMm` in mm. */
  readonly rampUpLengthMm: number;
  /** Full-height plateau length before longitudinal taper begins in mm. */
  readonly plateauLengthMm: number;
  /** Longitudinal station `x` where crown finishes tapering down before first sizing hole in mm. */
  readonly taperEndXMm: number;
  readonly maxCrownHeightMm: number;
  /** Residual height at taper end (`0.0–0.4 mm`, default `0`). */
  readonly minTipHeightMm?: number | undefined;
  /** Station sampling pitch along strap length in mm (default `5.0 mm`). */
  readonly sampleStepMm?: number | undefined;
  /** Taper curve shape (`'linear'` or smooth cosine `'s-curve'`, default `'s-curve'`). */
  readonly taperCurve?: 'linear' | 's-curve' | undefined;
}

/** Single sampled station along a longitudinally tapered *bombe* strap. */
export interface BombeLongitudinalStation {
  readonly xMm: number;
  readonly crownHeightMm: number;
  readonly deltaWidthMm: number;
}

/** Complete longitudinal *bombe* taper profile & peak expansion summary. */
export interface BombeLongitudinalProfileResult {
  readonly stations: readonly BombeLongitudinalStation[];
  readonly maxCrownHeightMm: number;
  readonly maxDeltaWidthMm: number;
}

/** Specification for floating drop-in vs. *double-colle* bag liner negative-ease solver. */
export interface DropInLinerNegativeEaseSpec {
  readonly attachmentMode: 'floating-drop-in' | 'full-glue-double-colle';
  readonly shellWidthMm: number;
  readonly shellHeightMm: number;
  readonly gussetDepthMm: number;
  readonly shellThicknessMm: number;
  readonly linerThicknessMm: number;
  /** Optional structural stiffener core thickness in mm (default `0`). */
  readonly coreThicknessMm?: number | undefined;
  /** Total gusset corner bend angle in radians (default `Math.PI` for U-gusset; `2*Math.PI` for closed oval). */
  readonly cornerBendTotalAngleRad?: number | undefined;
  /** Extra horizontal width ease `E_w` for floating drop-in liners (default `3.0 mm`). */
  readonly widthEaseMm?: number | undefined;
  /** Extra vertical floor-suspension ease `E_h` for floating drop-in liners (default `4.0 mm`). */
  readonly heightEaseMm?: number | undefined;
  /** Extra gusset depth ease `E_d` for floating drop-in liners (default `0`). */
  readonly depthEaseMm?: number | undefined;
  /** Seam allowance in mm used to compute stiffener inset on *double-colle* bags (default `6.0 mm`). */
  readonly seamAllowanceMm?: number | undefined;
  /** Overcut trim allowance per edge on *double-colle* glued linings (default `3.0 mm`). */
  readonly overcutTrimAllowanceMm?: number | undefined;
  /** Top collar transition zone blending negative ease back to `0` at rim/zipper (default `25.0 mm`). */
  readonly topCollarBlendMm?: number | undefined;
}

/** Evaluated bag liner dimensions, gusset perimeter reduction, and stiffener inset. */
export interface DropInLinerNegativeEaseResult {
  readonly attachmentMode: 'floating-drop-in' | 'full-glue-double-colle';
  readonly totalWallThicknessMm: number;
  readonly linerWidthMm: number;
  readonly linerHeightMm: number;
  readonly linerGussetDepthMm: number;
  readonly widthReductionMm: number;
  readonly heightReductionMm: number;
  readonly gussetDepthReductionMm: number;
  /** Exact inner cavity gusset perimeter shrinkage `theta_total * t_wall` in mm. */
  readonly gussetPerimeterReductionMm: number;
  /** Recommended stiffener board edge inset (`seamAllowanceMm + 1.5 mm`) so turned corners never crush board. */
  readonly stiffenerEdgeInsetMm: number;
  readonly topCollarBlendMm: number;
}

/** Specification for an anti-telegraphing beveled hardware backer patch (Volume 7 §7). */
export interface HardwareBackerPatchSpec {
  readonly hardwareType:
    | 'magnetic-snap'
    | 'turn-lock'
    | 'bag-foot'
    | 'd-ring-tab'
    | 'sam-browne-stud';
  /** Metal washer or prong-footprint outer diameter in mm. */
  readonly washerDiameterMm: number;
  /** Radial margin past metal washer perimeter in mm (recommended `>= 6.0 mm`, default `7.0 mm`). */
  readonly radialMarginMm?: number | undefined;
  /** Backer disc thickness in mm (recommended `0.8–1.6 mm`, default `1.0 mm`). */
  readonly backerThicknessMm?: number | undefined;
  /** Feathered perimeter edge thickness in mm (default `0.3 mm`). */
  readonly bevelEdgeThicknessMm?: number | undefined;
  /** Bevel skive ring width in mm (default `4.0 mm`). */
  readonly bevelWidthMm?: number | undefined;
  readonly material?: 'bontex' | 'salpa' | 'veg-tan' | undefined;
  /** Polygon discretization vertex count for circular backer contour (default `32`). */
  readonly segments?: number | undefined;
}

/** Evaluated beveled hardware backer disc & optional prong cushion-cap geometry. */
export interface HardwareBackerPatchResult {
  readonly hardwareType: HardwareBackerPatchSpec['hardwareType'];
  readonly material: 'bontex' | 'salpa' | 'veg-tan';
  readonly outerDiameterMm: number;
  readonly radialMarginMm: number;
  readonly backerThicknessMm: number;
  readonly bevelEdgeThicknessMm: number;
  readonly bevelWidthMm: number;
  /** Recommended thin (`0.4 mm`) Salpa/Velodon prong-cover cap diameter in mm. */
  readonly cushionCapDiameterMm: number;
  /** CCW 2D circular cutting contour centered at `[0, 0]` in canonical mm. */
  readonly outerContour2D: readonly Point2D[];
  /** True when `radialMarginMm >= 6.0` and `bevelEdgeThicknessMm <= 0.4` prevent telegraphing. */
  readonly meetsAntiTelegraphingRule: boolean;
}

/** Specification for *remborde* turned-edge corner relief geometry (Volume 5 §6.2). */
export interface RembordeCornerNotchSpec {
  readonly cornerType: 'convex-radius' | 'sharp-90-miter' | 'concave-radius';
  /** Corner radius `R_c` in mm (`0` for `'sharp-90-miter'`). */
  readonly cornerRadiusMm: number;
  /** Folded turnback margin `w_turn` in mm (typically `5–8 mm`). */
  readonly turnAllowanceMm: number;
  /** Skived leather edge thickness `t_skived` in mm (typically `0.45–0.60 mm`). */
  readonly skivedThicknessMm: number;
  /** Clearance stopping notches shy of the fold crease line (default `1.0 mm`). */
  readonly foldClearanceMm?: number | undefined;
  /** Corner angular sweep in radians (default `Math.PI / 2` for a 90-degree corner). */
  readonly cornerSweepAngleRad?: number | undefined;
}

/** Evaluated *remborde* corner notch/miter relief parameters. */
export interface RembordeCornerNotchResult {
  readonly cornerType: RembordeCornerNotchSpec['cornerType'];
  /** Excess arc length compressed (convex) or opened (concave) across the turn margin: `sweep * w_turn`. */
  readonly excessArcLengthMm: number;
  /** Recommended number of V-notches (convex), relief slits (concave), or 1 diagonal miter cut. */
  readonly notchCount: number;
  /** Exact notch cut depth stopping `foldClearanceMm` shy of fold line (`w_turn - foldClearanceMm`). */
  readonly notchDepthMm: number;
  /** Width of each V-notch opening at the outer cut edge in mm (`0` for radial slits/miter). */
  readonly notchWidthAtOuterEdgeMm: number;
  /** Clearance from exact corner vertex on 45-degree miter cut (`max(0.8, 1.5 * t_skived)` mm). */
  readonly miterVertexClearanceMm: number;
  /** Angular placement stations (in radians within `[0, cornerSweepAngleRad]`) for symmetric notches. */
  readonly notchStationsRad: readonly number[];
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `${label} must be a positive finite number; received ${String(value)}.`,
    );
  }
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `${label} must be a non-negative finite number; received ${String(value)}.`,
    );
  }
}

/**
 * Normalize ply ordering so index `0` is strictly the bottom/inner-bend surface (`y = 0`)
 * and the final element is the top/outer-face surface (`y = T_total`).
 */
function normalizePliesInnerToOuter(
  plies: readonly LayerPlyV2[],
  stackOrder: 'face-to-liner' | 'liner-to-face',
): readonly LayerPlyV2[] {
  if (plies.length === 0) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      'LeatherLayerStackV2 requires at least one ply.',
    );
  }
  return stackOrder === 'face-to-liner' ? [...plies].reverse() : [...plies];
}

/**
 * Compute exact transformed-section dissimilar-modulus neutral axis (`y_NA`, `k_eff`),
 * bending rigidity, and bimetallic curl tendency for any N-ply leather/core stack (Volume 6 §3).
 *
 * Coordinate `y = 0` sits at the inner-bend (liner bottom) surface; `y = T_total` sits at
 * the outer-bend (face top) surface:
 * `y_NA = sum(E_i * t_i * y_i) / sum(E_i * t_i)`, `k_eff = y_NA / T_total`.
 */
export function computeDissimilarNeutralAxis(
  stackOrPlies: LeatherLayerStackV2 | readonly LayerPlyV2[],
  stackOrderOverride?: 'face-to-liner' | 'liner-to-face',
): DissimilarNeutralAxisResult {
  const rawPlies = Array.isArray(stackOrPlies) ? stackOrPlies : (stackOrPlies as LeatherLayerStackV2).plies;
  const order =
    stackOrderOverride ??
    (Array.isArray(stackOrPlies)
      ? 'face-to-liner'
      : ((stackOrPlies as LeatherLayerStackV2).stackOrder ?? 'face-to-liner'));

  const ordered = normalizePliesInnerToOuter(rawPlies, order);

  let totalThicknessMm = 0;
  let sumEt = 0;
  let sumEty = 0;
  let minE = Number.POSITIVE_INFINITY;
  let maxE = 0;

  const centroids: number[] = [];
  const stackSpecs: LaminatedLayerSpec[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const ply = ordered[i]!;
    assertPositiveFinite(ply.thicknessMm, `ply[${i}].thicknessMm`);
    assertPositiveFinite(ply.elasticModulusMpa, `ply[${i}].elasticModulusMpa`);

    const yCentroid = totalThicknessMm + ply.thicknessMm / 2;
    centroids.push(yCentroid);

    const et = ply.elasticModulusMpa * ply.thicknessMm;
    sumEt += et;
    sumEty += et * yCentroid;
    totalThicknessMm += ply.thicknessMm;

    if (ply.elasticModulusMpa < minE) minE = ply.elasticModulusMpa;
    if (ply.elasticModulusMpa > maxE) maxE = ply.elasticModulusMpa;

    if (ply.role === 'core' || ply.role === 'interlining' || ply.role === 'hardware-backer') {
      stackSpecs.push({
        label: ply.label,
        nominalOz: 1,
        isSplit: true,
        nonLeatherCoreThicknessMm: ply.thicknessMm,
        coreToleranceMm: ply.toleranceMm ?? 0,
      });
    } else if (ply.toleranceMm !== undefined) {
      stackSpecs.push({
        label: ply.label,
        nominalOz: 1,
        isSplit: ply.isSplit ?? true,
        nonLeatherCoreThicknessMm: ply.thicknessMm,
        coreToleranceMm: ply.toleranceMm,
      });
    } else {
      stackSpecs.push({
        label: ply.label,
        nominalOz: mmToOz(ply.thicknessMm),
        isSplit: ply.isSplit ?? true,
      });
    }
  }

  const neutralAxisFromInnerMm = sumEty / sumEt;
  const effectiveNeutralAxisFactorK = neutralAxisFromInnerMm / totalThicknessMm;
  const neutralAxisShiftMm = neutralAxisFromInnerMm - totalThicknessMm / 2;

  let compositeBendingRigidityNmm = 0;
  for (let i = 0; i < ordered.length; i++) {
    const ply = ordered[i]!;
    const dy = centroids[i]! - neutralAxisFromInnerMm;
    compositeBendingRigidityNmm +=
      ply.elasticModulusMpa * ((ply.thicknessMm ** 3) / 12 + ply.thicknessMm * dy * dy);
  }

  const modulusRatio = maxE / minE;
  const innerPly = ordered[0]!;
  const outerPly = ordered[ordered.length - 1]!;
  const hygroscopicMismatch =
    innerPly.isHygroscopic !== undefined &&
    outerPly.isHygroscopic !== undefined &&
    innerPly.isHygroscopic !== outerPly.isHygroscopic;

  let bimetallicCurlTendency: 'none' | 'toward-face' | 'toward-liner' = 'none';
  if (hygroscopicMismatch) {
    // Hydrophilic veg-tan swells on wetting and contracts on drying -> curls toward hygroscopic ply
    bimetallicCurlTendency = outerPly.isHygroscopic ? 'toward-face' : 'toward-liner';
  } else if (Math.abs(effectiveNeutralAxisFactorK - 0.5) > 0.04) {
    bimetallicCurlTendency = effectiveNeutralAxisFactorK > 0.5 ? 'toward-face' : 'toward-liner';
  }

  let curlRiskLevel: 'low' | 'moderate' | 'high' = 'low';
  if (
    (hygroscopicMismatch && modulusRatio >= 2.0) ||
    Math.abs(effectiveNeutralAxisFactorK - 0.5) > 0.1 ||
    modulusRatio >= 4.0
  ) {
    curlRiskLevel = 'high';
  } else if (
    hygroscopicMismatch ||
    Math.abs(effectiveNeutralAxisFactorK - 0.5) > 0.05 ||
    modulusRatio >= 2.0
  ) {
    curlRiskLevel = 'moderate';
  }

  const thicknessBand = computeStackThicknessBand(stackSpecs);

  return {
    totalThicknessMm,
    neutralAxisFromInnerMm,
    effectiveNeutralAxisFactorK,
    neutralAxisShiftMm,
    compositeAxialStiffnessNPerMm: sumEt,
    compositeBendingRigidityNmm,
    modulusRatio,
    bimetallicCurlTendency,
    curlRiskLevel,
    thicknessBand,
  };
}

/**
 * Compute exact curved-lamination ("gluing on a curve") pre-bend length differentials,
 * outer/inner surface strains, compressive buckle risk (`|eps_inner| > 1.8%`), and
 * mandrel / dry-hinge recommendations (Volumes 5 §4 & 6 §3).
 */
export function computeCurvedLaminationKinematics(
  input: CurvedLaminationKinematicsInput,
): CurvedLaminationKinematicsResult {
  assertPositiveFinite(input.bendAngleRad, 'bendAngleRad');
  assertPositiveFinite(input.innerMandrelRadiusMm, 'innerMandrelRadiusMm');

  let totalThicknessMm: number;
  let k: number;
  let midplaneSpacingMm: number;

  if (input.stack !== undefined) {
    const na = computeDissimilarNeutralAxis(input.stack);
    totalThicknessMm = na.totalThicknessMm;
    k = input.neutralAxisFactorK ?? na.effectiveNeutralAxisFactorK;
    const facePly = input.stack.plies.find((p) => p.role === 'face');
    const linerPly = input.stack.plies.find((p) => p.role === 'liner');
    midplaneSpacingMm =
      facePly !== undefined && linerPly !== undefined
        ? totalThicknessMm - 0.5 * (facePly.thicknessMm + linerPly.thicknessMm)
        : totalThicknessMm / 2;
  } else if (input.faceThicknessMm !== undefined && input.linerThicknessMm !== undefined) {
    assertPositiveFinite(input.faceThicknessMm, 'faceThicknessMm');
    assertPositiveFinite(input.linerThicknessMm, 'linerThicknessMm');
    totalThicknessMm = input.faceThicknessMm + input.linerThicknessMm;
    k = input.neutralAxisFactorK ?? 0.5;
    midplaneSpacingMm = (input.faceThicknessMm + input.linerThicknessMm) / 2;
  } else if (input.totalThicknessMm !== undefined) {
    assertPositiveFinite(input.totalThicknessMm, 'totalThicknessMm');
    totalThicknessMm = input.totalThicknessMm;
    k = input.neutralAxisFactorK ?? 0.5;
    midplaneSpacingMm = totalThicknessMm / 2;
  } else {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      'computeCurvedLaminationKinematics requires stack, totalThicknessMm, or faceThicknessMm + linerThicknessMm.',
    );
  }

  if (!Number.isFinite(k) || k <= 0 || k >= 1) {
    throw new LeatherPatternError(
      'INVALID_NEUTRAL_AXIS_FACTOR',
      `neutralAxisFactorK must be in (0, 1); received ${String(k)}.`,
    );
  }

  const innerRadius = input.innerMandrelRadiusMm;
  const outerRadius = innerRadius + totalThicknessMm;
  const neutralAxisRadius = innerRadius + k * totalThicknessMm;

  const deltaLengthMm = input.bendAngleRad * (outerRadius - innerRadius);
  const deltaLengthMidplaneMm = input.bendAngleRad * midplaneSpacingMm;
  const faceLengthAdjustmentMm = input.bendAngleRad * (1 - k) * totalThicknessMm;
  const linerLengthAdjustmentMm = -input.bendAngleRad * k * totalThicknessMm;

  const outerTensileStrain = (outerRadius - neutralAxisRadius) / neutralAxisRadius;
  const innerCompressiveStrain = (innerRadius - neutralAxisRadius) / neutralAxisRadius;
  const absInnerStrain = Math.abs(innerCompressiveStrain);

  const hasBuckleRisk = absInnerStrain > CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD;
  const buckleRiskLevel: 'low' | 'moderate' | 'critical' = hasBuckleRisk
    ? 'critical'
    : absInnerStrain > 0.012
      ? 'moderate'
      : 'low';

  const minSafeFlatGlueRadiusMm =
    k * totalThicknessMm * (1 / CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD - 1);

  // Recommended dry-hinge unglued mask width clamped cleanly to shop standard [6, 10] mm
  const recommendedDryHingeWidthMm = Math.min(
    10,
    Math.max(6, Math.round((6 + totalThicknessMm * 0.8) * 2) / 2),
  );

  // Recommend dry-hinge for sharp 180-deg folds (R <= 12 mm), curved-mandrel for moderate curves, full-glue if safe
  let recommendedAttachmentMode: PlyAttachmentMode = 'full-glue';
  if (hasBuckleRisk) {
    recommendedAttachmentMode = innerRadius <= 12 ? 'dry-hinge' : 'curved-mandrel';
  }

  return {
    bendAngleRad: input.bendAngleRad,
    innerMandrelRadiusMm: innerRadius,
    outerRadiusMm: outerRadius,
    neutralAxisRadiusMm: neutralAxisRadius,
    totalThicknessMm,
    effectiveNeutralAxisFactorK: k,
    deltaLengthMm,
    deltaLengthMidplaneMm,
    faceLengthAdjustmentMm,
    linerLengthAdjustmentMm,
    outerTensileStrain,
    innerCompressiveStrain,
    hasBuckleRisk,
    buckleRiskLevel,
    minSafeFlatGlueRadiusMm,
    recommendedMandrelRadiusMm: innerRadius,
    recommendedDryHingeWidthMm,
    recommendedAttachmentMode,
  };
}

/**
 * Exact analytical raised *bombe* crown drape-expansion solver (Volume 7 §4.1):
 * - `'trapezoidal'`: `Delta W = 2 * (sqrt(h^2 + b^2) - b)`
 * - `'circular-dome'`: `R_d = (c^2 + 4h^2)/(8h)`, `Delta W = 2 * R_d * asin(c / (2 * R_d)) - c`
 * - `'parabolic-dome'`: `a = 4h/c`, `Delta W = (c / 2) * (sqrt(1 + a^2) + asinh(a) / a) - c`
 */
export function computeBombeDrapeExpansion(
  spec: BombeDrapeExpansionSpec,
): BombeDrapeExpansionResult {
  assertPositiveFinite(spec.coreWidthMm, 'coreWidthMm');
  assertNonNegativeFinite(spec.crownHeightMm, 'crownHeightMm');

  const c = spec.coreWidthMm;
  const h = spec.crownHeightMm;
  const trimPerSide = spec.trimAllowancePerSideMm ?? 0;
  assertNonNegativeFinite(trimPerSide, 'trimAllowancePerSideMm');

  let deltaWidthMm: number;
  let plateauWidthMm: number | undefined;
  let shoulderBevelAngleDeg: number | undefined;
  let domeRadiusMm: number | undefined;

  if (spec.profile === 'trapezoidal') {
    if (spec.shoulderRunMm === undefined) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        'Trapezoidal bombe profile requires shoulderRunMm (b).',
      );
    }
    const b = spec.shoulderRunMm;
    assertNonNegativeFinite(b, 'shoulderRunMm');
    if (2 * b > c + 1e-9) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `2 * shoulderRunMm (${(2 * b).toFixed(2)} mm) exceeds coreWidthMm (${c.toFixed(2)} mm).`,
      );
    }
    plateauWidthMm = Math.max(0, c - 2 * b);
    deltaWidthMm = h === 0 ? 0 : 2 * (Math.hypot(h, b) - b);
    shoulderBevelAngleDeg =
      h === 0 ? 0 : b === 0 ? 90 : (Math.atan2(h, b) * 180) / Math.PI;
  } else if (spec.profile === 'circular-dome') {
    if (h > c / 2 + 1e-9) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `Circular dome crownHeightMm (${h.toFixed(2)} mm) cannot exceed half coreWidthMm (${(c / 2).toFixed(2)} mm).`,
      );
    }
    if (h === 0) {
      deltaWidthMm = 0;
    } else {
      const rd = (c * c + 4 * h * h) / (8 * h);
      domeRadiusMm = rd;
      const sinArg = Math.min(1, c / (2 * rd));
      const arcLength = 2 * rd * Math.asin(sinArg);
      deltaWidthMm = arcLength - c;
    }
  } else {
    // Exact closed-form parabolic arc length: y(x) = h * (1 - (2x/c)^2), x in [-c/2, c/2]
    if (h === 0) {
      deltaWidthMm = 0;
    } else {
      const a = (4 * h) / c;
      const arcLength = (c / 2) * (Math.hypot(1, a) + Math.asinh(a) / a);
      deltaWidthMm = arcLength - c;
    }
  }

  const requiredFaceCutWidthMm =
    spec.finishedStrapWidthMm !== undefined
      ? spec.finishedStrapWidthMm + deltaWidthMm + 2 * trimPerSide
      : undefined;

  return {
    profile: spec.profile,
    coreWidthMm: c,
    crownHeightMm: h,
    deltaWidthMm,
    drapedCorePathLengthMm: c + deltaWidthMm,
    ...(plateauWidthMm !== undefined ? { plateauWidthMm } : {}),
    ...(shoulderBevelAngleDeg !== undefined ? { shoulderBevelAngleDeg } : {}),
    ...(domeRadiusMm !== undefined ? { domeRadiusMm } : {}),
    ...(requiredFaceCutWidthMm !== undefined ? { requiredFaceCutWidthMm } : {}),
  };
}

/**
 * Generate a longitudinally tapered *bombe* crown profile `h(x)` and matching drape
 * expansion `Delta W(x)` for watch straps and luxury dress belts (Volume 7 §4.2).
 */
export function generateBombeLongitudinalProfile(
  spec: BombeLongitudinalProfileSpec,
): BombeLongitudinalProfileResult {
  assertPositiveFinite(spec.totalLengthMm, 'totalLengthMm');
  assertNonNegativeFinite(spec.startClearanceMm, 'startClearanceMm');
  assertNonNegativeFinite(spec.rampUpLengthMm, 'rampUpLengthMm');
  assertNonNegativeFinite(spec.plateauLengthMm, 'plateauLengthMm');
  assertPositiveFinite(spec.taperEndXMm, 'taperEndXMm');
  assertNonNegativeFinite(spec.maxCrownHeightMm, 'maxCrownHeightMm');

  const minTipHeightMm = spec.minTipHeightMm ?? 0;
  assertNonNegativeFinite(minTipHeightMm, 'minTipHeightMm');
  if (minTipHeightMm > spec.maxCrownHeightMm) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `minTipHeightMm (${minTipHeightMm}) cannot exceed maxCrownHeightMm (${spec.maxCrownHeightMm}).`,
    );
  }

  const stepMm = spec.sampleStepMm ?? 5.0;
  assertPositiveFinite(stepMm, 'sampleStepMm');

  const rampStart = spec.startClearanceMm;
  const plateauStart = rampStart + spec.rampUpLengthMm;
  const taperStart = plateauStart + spec.plateauLengthMm;
  const taperEnd = spec.taperEndXMm;
  if (taperEnd < taperStart || taperEnd > spec.totalLengthMm) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `taperEndXMm (${taperEnd}) must lie in [taperStart=${taperStart}, totalLengthMm=${spec.totalLengthMm}].`,
    );
  }

  const curve = spec.taperCurve ?? 's-curve';
  const stations: BombeLongitudinalStation[] = [];
  let maxDeltaWidthMm = 0;

  const evalHeight = (x: number): number => {
    if (x <= rampStart) return 0;
    if (x < plateauStart && spec.rampUpLengthMm > 0) {
      const u = (x - rampStart) / spec.rampUpLengthMm;
      return spec.maxCrownHeightMm * u;
    }
    if (x <= taperStart) return spec.maxCrownHeightMm;
    if (x < taperEnd && taperEnd > taperStart) {
      const u = (x - taperStart) / (taperEnd - taperStart);
      const blend = curve === 's-curve' ? 0.5 * (1 + Math.cos(Math.PI * u)) : 1 - u;
      return minTipHeightMm + (spec.maxCrownHeightMm - minTipHeightMm) * blend;
    }
    return minTipHeightMm;
  };

  const count = Math.ceil(spec.totalLengthMm / stepMm);
  for (let i = 0; i <= count; i++) {
    const xMm = Math.min(spec.totalLengthMm, i * stepMm);
    const crownHeightMm = evalHeight(xMm);
    const expansion = computeBombeDrapeExpansion({
      profile: spec.profile,
      coreWidthMm: spec.coreWidthMm,
      crownHeightMm,
      shoulderRunMm: spec.shoulderRunMm,
    });
    if (expansion.deltaWidthMm > maxDeltaWidthMm) {
      maxDeltaWidthMm = expansion.deltaWidthMm;
    }
    stations.push({
      xMm,
      crownHeightMm,
      deltaWidthMm: expansion.deltaWidthMm,
    });
    if (xMm >= spec.totalLengthMm) break;
  }

  return {
    stations,
    maxCrownHeightMm: spec.maxCrownHeightMm,
    maxDeltaWidthMm,
  };
}

/**
 * Compute exact floating drop-in vs. *double-colle* glued bag liner dimensions and
 * gusset perimeter negative ease so interior bag linings never sag, bunch, or ripple
 * (Volume 7 §6.2).
 */
export function computeDropInLinerNegativeEase(
  spec: DropInLinerNegativeEaseSpec,
): DropInLinerNegativeEaseResult {
  assertPositiveFinite(spec.shellWidthMm, 'shellWidthMm');
  assertPositiveFinite(spec.shellHeightMm, 'shellHeightMm');
  assertPositiveFinite(spec.gussetDepthMm, 'gussetDepthMm');
  assertPositiveFinite(spec.shellThicknessMm, 'shellThicknessMm');
  assertPositiveFinite(spec.linerThicknessMm, 'linerThicknessMm');

  const coreThicknessMm = spec.coreThicknessMm ?? 0;
  assertNonNegativeFinite(coreThicknessMm, 'coreThicknessMm');
  const cornerBendTotalAngleRad = spec.cornerBendTotalAngleRad ?? Math.PI;
  assertNonNegativeFinite(cornerBendTotalAngleRad, 'cornerBendTotalAngleRad');
  const seamAllowanceMm = spec.seamAllowanceMm ?? 6.0;
  assertNonNegativeFinite(seamAllowanceMm, 'seamAllowanceMm');
  const topCollarBlendMm = spec.topCollarBlendMm ?? 25.0;
  assertNonNegativeFinite(topCollarBlendMm, 'topCollarBlendMm');

  const totalWallThicknessMm = spec.shellThicknessMm + coreThicknessMm + spec.linerThicknessMm;
  const stiffenerEdgeInsetMm = seamAllowanceMm + 1.5;

  if (spec.attachmentMode === 'floating-drop-in') {
    const widthEaseMm = spec.widthEaseMm ?? 3.0;
    const heightEaseMm = spec.heightEaseMm ?? 4.0;
    const depthEaseMm = spec.depthEaseMm ?? 0;
    assertNonNegativeFinite(widthEaseMm, 'widthEaseMm');
    assertNonNegativeFinite(heightEaseMm, 'heightEaseMm');
    assertNonNegativeFinite(depthEaseMm, 'depthEaseMm');

    const widthReductionMm = 2 * totalWallThicknessMm + widthEaseMm;
    const heightReductionMm = totalWallThicknessMm + heightEaseMm;
    const gussetDepthReductionMm = 2 * totalWallThicknessMm + depthEaseMm;
    const gussetPerimeterReductionMm = cornerBendTotalAngleRad * totalWallThicknessMm;

    const linerWidthMm = spec.shellWidthMm - widthReductionMm;
    const linerHeightMm = spec.shellHeightMm - heightReductionMm;
    const linerGussetDepthMm = spec.gussetDepthMm - gussetDepthReductionMm;

    if (linerWidthMm <= 0 || linerHeightMm <= 0 || linerGussetDepthMm <= 0) {
      throw new LeatherPatternError(
        'INVALID_GUSSET_PARAMS',
        'Bag shell dimensions are too small for computed drop-in liner negative ease.',
      );
    }

    return {
      attachmentMode: spec.attachmentMode,
      totalWallThicknessMm,
      linerWidthMm,
      linerHeightMm,
      linerGussetDepthMm,
      widthReductionMm,
      heightReductionMm,
      gussetDepthReductionMm,
      gussetPerimeterReductionMm,
      stiffenerEdgeInsetMm,
      topCollarBlendMm,
    };
  }

  // Full-glued (double-colle): liner cut with +overcut trim allowance per edge for surcoupe flush trim
  const overcut = spec.overcutTrimAllowanceMm ?? 3.0;
  assertNonNegativeFinite(overcut, 'overcutTrimAllowanceMm');
  return {
    attachmentMode: spec.attachmentMode,
    totalWallThicknessMm,
    linerWidthMm: spec.shellWidthMm + 2 * overcut,
    linerHeightMm: spec.shellHeightMm + 2 * overcut,
    linerGussetDepthMm: spec.gussetDepthMm + 2 * overcut,
    widthReductionMm: -2 * overcut,
    heightReductionMm: -2 * overcut,
    gussetDepthReductionMm: -2 * overcut,
    gussetPerimeterReductionMm: 0,
    stiffenerEdgeInsetMm,
    topCollarBlendMm: 0,
  };
}

/**
 * Generate a beveled anti-telegraphing hardware backer patch disc & prong cushion-cap
 * specification for magnetic snaps, turn-locks, bag feet, and studs (Volume 7 §7).
 */
export function computeHardwareBackerPatch(
  spec: HardwareBackerPatchSpec,
): HardwareBackerPatchResult {
  assertPositiveFinite(spec.washerDiameterMm, 'washerDiameterMm');
  const radialMarginMm = spec.radialMarginMm ?? 7.0;
  const backerThicknessMm = spec.backerThicknessMm ?? 1.0;
  const bevelEdgeThicknessMm = spec.bevelEdgeThicknessMm ?? 0.3;
  const bevelWidthMm = spec.bevelWidthMm ?? 4.0;
  const material = spec.material ?? 'salpa';
  const segments = spec.segments ?? 32;

  assertPositiveFinite(radialMarginMm, 'radialMarginMm');
  assertPositiveFinite(backerThicknessMm, 'backerThicknessMm');
  assertNonNegativeFinite(bevelEdgeThicknessMm, 'bevelEdgeThicknessMm');
  assertPositiveFinite(bevelWidthMm, 'bevelWidthMm');
  if (!Number.isInteger(segments) || segments < 8) {
    throw new LeatherPatternError(
      'INVALID_HARDWARE_MARKER',
      `segments must be an integer >= 8; received ${String(segments)}.`,
    );
  }

  const outerDiameterMm = spec.washerDiameterMm + 2 * radialMarginMm;
  const radius = outerDiameterMm / 2;
  const outerContour2D: Point2D[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (2 * Math.PI * i) / segments;
    outerContour2D.push([radius * Math.cos(theta), radius * Math.sin(theta)]);
  }

  const cushionCapDiameterMm = spec.washerDiameterMm + 4.0;
  const meetsAntiTelegraphingRule =
    radialMarginMm >= 6.0 && bevelEdgeThicknessMm <= 0.4 && backerThicknessMm >= 0.8;

  return {
    hardwareType: spec.hardwareType,
    material,
    outerDiameterMm,
    radialMarginMm,
    backerThicknessMm,
    bevelEdgeThicknessMm,
    bevelWidthMm,
    cushionCapDiameterMm,
    outerContour2D,
    meetsAntiTelegraphingRule,
  };
}

/**
 * Compute *remborde* turned-edge corner relief V-notches, miter vertex clearance, or
 * concave relief slits (Volume 5 §6.2).
 */
export function computeRembordeCornerNotch(
  spec: RembordeCornerNotchSpec,
): RembordeCornerNotchResult {
  assertNonNegativeFinite(spec.cornerRadiusMm, 'cornerRadiusMm');
  assertPositiveFinite(spec.turnAllowanceMm, 'turnAllowanceMm');
  assertPositiveFinite(spec.skivedThicknessMm, 'skivedThicknessMm');

  const foldClearanceMm = spec.foldClearanceMm ?? 1.0;
  const sweepRad = spec.cornerSweepAngleRad ?? Math.PI / 2;
  assertPositiveFinite(foldClearanceMm, 'foldClearanceMm');
  assertPositiveFinite(sweepRad, 'cornerSweepAngleRad');

  if (foldClearanceMm >= spec.turnAllowanceMm) {
    throw new LeatherPatternError(
      'INVALID_SKIVING_ZONE',
      `foldClearanceMm (${foldClearanceMm}) must be less than turnAllowanceMm (${spec.turnAllowanceMm}).`,
    );
  }

  const excessArcLengthMm = sweepRad * spec.turnAllowanceMm;
  const notchDepthMm = spec.turnAllowanceMm - foldClearanceMm;
  const miterVertexClearanceMm = Math.max(0.8, 1.5 * spec.skivedThicknessMm);

  if (spec.cornerType === 'sharp-90-miter') {
    return {
      cornerType: spec.cornerType,
      excessArcLengthMm,
      notchCount: 1,
      notchDepthMm,
      notchWidthAtOuterEdgeMm: 0,
      miterVertexClearanceMm,
      notchStationsRad: [sweepRad / 2],
    };
  }

  // Choose 3-5 symmetric relief notches/slits scaled by corner radius and sweep
  const rawCount = Math.round(3 + spec.cornerRadiusMm / 6);
  const notchCount = Math.min(5, Math.max(3, rawCount));
  const notchStationsRad: number[] = [];
  for (let i = 1; i <= notchCount; i++) {
    notchStationsRad.push((sweepRad * i) / (notchCount + 1));
  }

  const notchWidthAtOuterEdgeMm =
    spec.cornerType === 'convex-radius' ? excessArcLengthMm / notchCount : 0;

  return {
    cornerType: spec.cornerType,
    excessArcLengthMm,
    notchCount,
    notchDepthMm,
    notchWidthAtOuterEdgeMm,
    miterVertexClearanceMm,
    notchStationsRad,
  };
}
