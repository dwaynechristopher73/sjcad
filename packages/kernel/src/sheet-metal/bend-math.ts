import {
  SHEET_METAL_MATERIAL_PRESETS,
  SheetMetalError,
  type BendAllowanceMode,
  type FlangePositionMode,
  type HemStyle,
  type SheetMetalBendRule,
  type SheetMetalDfmWarning,
  type SheetMetalEdgeFlangeSpec,
  type SheetMetalHemSpec,
  type SheetMetalPartSpec,
} from './sheet-metal-schema.js';

/** Exact closed-form bend parameters in canonical IEEE-754 double-precision mm & radians. */
export interface ComputedBendParameters {
  readonly thicknessMm: number;
  readonly insideRadiusMm: number;
  readonly bendAngleRad: number;
  readonly kFactor: number;
  readonly neutralRadiusMm: number;
  readonly bendAllowanceMm: number;
  readonly ossbMm: number;
  readonly issbMm: number;
  readonly bendDeductionMm: number;
}

/** Exact closed-form hem bend parameters in canonical mm & radians. */
export interface ComputedHemParameters {
  readonly style: HemStyle;
  readonly thicknessMm: number;
  readonly insideRadiusMm: number;
  readonly bendAngleRad: number;
  readonly kFactor: number;
  readonly bendAllowanceMm: number;
  readonly flatAddMm: number;
  readonly legLengthMm: number;
}

const DEFAULT_CLOSED_HEM_K = 0.33;
const DEFAULT_TEARDROP_ANGLE_RAD = (195 * Math.PI) / 180;
const DEFAULT_ROLLED_ANGLE_RAD = 1.25 * Math.PI; // 225 deg

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `${label} must be a positive finite number, received ${String(value)}`,
    );
  }
}

function assertNonNegativeFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `${label} must be a non-negative finite number, received ${String(value)}`,
    );
  }
}

/** Resolve default air-bending K-factor from a material preset and insideRadius/thickness ratio. */
export function resolvePresetKFactor(
  rule: SheetMetalBendRule,
  insideRadiusMm: number,
): number {
  if (rule.kFactor !== undefined) {
    return rule.kFactor;
  }
  if (rule.materialPresetId !== undefined) {
    const preset = SHEET_METAL_MATERIAL_PRESETS[rule.materialPresetId];
    if (insideRadiusMm < rule.thicknessMm) {
      return preset.sharpBendKFactor;
    }
    if (insideRadiusMm > 2 * rule.thicknessMm) {
      return preset.largeRadiusKFactor;
    }
    return preset.defaultKFactor;
  }
  return 0.4;
}

/**
 * Compute exact closed-form sheet-metal bend parameters (`BA`, `OSSB`, `ISSB`, `BD`, `R_n`, `K_eff`)
 * in canonical IEEE-754 double-precision `mm` and `rad` (`U-07 <= 1e-6 mm`, precision `<= 1e-12 mm`).
 */
export function computeBendParameters(input: {
  readonly thicknessMm: number;
  readonly insideRadiusMm: number;
  readonly bendAngleRad: number;
  readonly mode: BendAllowanceMode;
  readonly kFactor?: number | undefined;
  readonly bendAllowanceMm?: number | undefined;
  readonly bendDeductionMm?: number | undefined;
}): ComputedBendParameters {
  const { thicknessMm: t, insideRadiusMm: ri, bendAngleRad: theta, mode } = input;
  assertPositiveFinite('thicknessMm', t);
  assertPositiveFinite('insideRadiusMm', ri);
  if (!Number.isFinite(theta) || theta <= 1e-9 || theta >= Math.PI - 1e-9) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `bendAngleRad must lie strictly in (0, π), received ${String(theta)}`,
    );
  }

  const halfTan = Math.tan(0.5 * theta);
  const ossbMm = halfTan * (ri + t);
  const issbMm = halfTan * ri;

  let bendAllowanceMm: number;
  let bendDeductionMm: number;
  let kFactor: number;

  if (mode === 'k_factor') {
    const k = input.kFactor;
    if (k === undefined || !Number.isFinite(k) || k <= 0 || k >= 1) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `kFactor must lie strictly in (0, 1), received ${String(k)}`,
      );
    }
    kFactor = k;
    bendAllowanceMm = theta * (ri + kFactor * t);
    bendDeductionMm = 2 * ossbMm - bendAllowanceMm;
  } else if (mode === 'bend_allowance') {
    const ba = input.bendAllowanceMm;
    if (ba === undefined || !Number.isFinite(ba) || ba <= 0) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `bendAllowanceMm must be a positive finite number, received ${String(ba)}`,
      );
    }
    bendAllowanceMm = ba;
    bendDeductionMm = 2 * ossbMm - bendAllowanceMm;
    kFactor = (bendAllowanceMm / theta - ri) / t;
  } else {
    const bd = input.bendDeductionMm;
    if (bd === undefined || !Number.isFinite(bd)) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `bendDeductionMm must be a finite number, received ${String(bd)}`,
      );
    }
    bendDeductionMm = bd;
    bendAllowanceMm = 2 * ossbMm - bendDeductionMm;
    if (bendAllowanceMm <= 0) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `bendDeductionMm (${String(bd)} mm) exceeds 2*OSSB (${String(2 * ossbMm)} mm), yielding non-positive BA`,
      );
    }
    kFactor = (bendAllowanceMm / theta - ri) / t;
  }

  const neutralRadiusMm = ri + kFactor * t;

  return {
    thicknessMm: t,
    insideRadiusMm: ri,
    bendAngleRad: theta,
    kFactor,
    neutralRadiusMm,
    bendAllowanceMm,
    ossbMm,
    issbMm,
    bendDeductionMm,
  };
}

/**
 * Exact closed-form developed flat length of two flanges meeting at a single bend:
 * `L_flat = L_1 + L_2 - BD = (L_1 - OSSB) + (L_2 - OSSB) + BA`.
 */
export function computeTwoFlangeFlatLength(
  leg1OutsideMm: number,
  leg2OutsideMm: number,
  bend: ComputedBendParameters,
): number {
  assertPositiveFinite('leg1OutsideMm', leg1OutsideMm);
  assertPositiveFinite('leg2OutsideMm', leg2OutsideMm);
  return leg1OutsideMm + leg2OutsideMm - bend.bendDeductionMm;
}

/**
 * Compute parent edge tangent line offset along the outward edge normal according to
 * SolidWorks / Fusion flange position semantics (R8 §4.2.1):
 * - `'material_inside'`: `-OSSB` (outer flange face aligns with parent edge)
 * - `'material_outside'`: `-ISSB` (inner flange face aligns with parent edge)
 * - `'bend_outside'`: `0` (bend starts outside the parent edge)
 */
export function computeParentEdgeTangentOffset(
  positionMode: FlangePositionMode,
  bend: ComputedBendParameters,
): number {
  switch (positionMode) {
    case 'material_inside':
      return -bend.ossbMm;
    case 'material_outside':
      return -bend.issbMm;
    case 'bend_outside':
      return 0;
  }
}

/** Resolve effective bend parameters for a specific edge flange combining global rule + overrides. */
export function resolveBendParametersForFlange(
  rule: SheetMetalBendRule,
  flange: SheetMetalEdgeFlangeSpec,
): ComputedBendParameters {
  const insideRadiusMm = flange.insideRadiusMm ?? rule.defaultInsideRadiusMm;
  if (flange.bendAllowanceOverrideMm !== undefined) {
    return computeBendParameters({
      thicknessMm: rule.thicknessMm,
      insideRadiusMm,
      bendAngleRad: flange.bendAngleRad,
      mode: 'bend_allowance',
      bendAllowanceMm: flange.bendAllowanceOverrideMm,
    });
  }
  if (flange.bendDeductionOverrideMm !== undefined) {
    return computeBendParameters({
      thicknessMm: rule.thicknessMm,
      insideRadiusMm,
      bendAngleRad: flange.bendAngleRad,
      mode: 'bend_deduction',
      bendDeductionMm: flange.bendDeductionOverrideMm,
    });
  }
  if (flange.kFactorOverride !== undefined) {
    return computeBendParameters({
      thicknessMm: rule.thicknessMm,
      insideRadiusMm,
      bendAngleRad: flange.bendAngleRad,
      mode: 'k_factor',
      kFactor: flange.kFactorOverride,
    });
  }
  return computeBendParameters({
    thicknessMm: rule.thicknessMm,
    insideRadiusMm,
    bendAngleRad: flange.bendAngleRad,
    mode: rule.mode,
    kFactor: rule.mode === 'k_factor' ? resolvePresetKFactor(rule, insideRadiusMm) : undefined,
    bendAllowanceMm: rule.bendAllowanceMm,
    bendDeductionMm: rule.bendDeductionMm,
  });
}

/**
 * Compute exact closed-form hem bend allowance and flat extension (R8 §4.2.1):
 * - `'open'`: `R_i = gap / 2`, `θ = π`, `BA = π * (gap/2 + K*t)`
 * - `'closed'`: `R_i = 0`, `θ = π`, `BA = π * K_closed * t` (default `K_closed = 0.33`)
 * - `'teardrop'`: `θ = rollAngleRad ?? 195°`, `BA = θ * (R_i + K*t)`
 * - `'rolled'`: `θ = rollAngleRad ?? 225°`, `BA = θ * (R_i + K*t)`
 */
export function computeHemParameters(
  rule: SheetMetalBendRule,
  hem: SheetMetalHemSpec,
): ComputedHemParameters {
  const t = rule.thicknessMm;
  assertPositiveFinite('thicknessMm', t);
  assertPositiveFinite(`hem "${hem.id}" legLengthMm`, hem.legLengthMm);

  let insideRadiusMm: number;
  let bendAngleRad: number;
  let kFactor: number;

  if (hem.style === 'closed') {
    const gap = hem.gapMm ?? 0;
    assertNonNegativeFinite(`hem "${hem.id}" gapMm`, gap);
    if (gap > 1e-9) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Closed hem "${hem.id}" requires gapMm === 0, received ${String(gap)}`,
      );
    }
    insideRadiusMm = 0;
    bendAngleRad = Math.PI;
    kFactor = hem.kFactorOverride ?? DEFAULT_CLOSED_HEM_K;
  } else if (hem.style === 'open') {
    const gap = hem.gapMm ?? t;
    assertPositiveFinite(`hem "${hem.id}" gapMm`, gap);
    insideRadiusMm = 0.5 * gap;
    bendAngleRad = Math.PI;
    kFactor = hem.kFactorOverride ?? resolvePresetKFactor(rule, insideRadiusMm);
  } else if (hem.style === 'teardrop') {
    insideRadiusMm = hem.insideRadiusMm ?? rule.defaultInsideRadiusMm;
    assertPositiveFinite(`hem "${hem.id}" insideRadiusMm`, insideRadiusMm);
    bendAngleRad = hem.rollAngleRad ?? DEFAULT_TEARDROP_ANGLE_RAD;
    if (!Number.isFinite(bendAngleRad) || bendAngleRad <= Math.PI || bendAngleRad >= 1.75 * Math.PI) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Teardrop hem "${hem.id}" rollAngleRad must lie in (π, 1.75π), received ${String(bendAngleRad)}`,
      );
    }
    kFactor = hem.kFactorOverride ?? resolvePresetKFactor(rule, insideRadiusMm);
  } else {
    insideRadiusMm = hem.insideRadiusMm ?? rule.defaultInsideRadiusMm;
    assertPositiveFinite(`hem "${hem.id}" insideRadiusMm`, insideRadiusMm);
    bendAngleRad = hem.rollAngleRad ?? DEFAULT_ROLLED_ANGLE_RAD;
    if (!Number.isFinite(bendAngleRad) || bendAngleRad <= Math.PI || bendAngleRad > 1.75 * Math.PI + 1e-9) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Rolled hem "${hem.id}" rollAngleRad must lie in (π, 1.75π], received ${String(bendAngleRad)}`,
      );
    }
    kFactor = hem.kFactorOverride ?? resolvePresetKFactor(rule, insideRadiusMm);
  }

  if (!Number.isFinite(kFactor) || kFactor <= 0 || kFactor >= 1) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `Hem "${hem.id}" kFactor must lie in (0, 1), received ${String(kFactor)}`,
    );
  }

  const bendAllowanceMm =
    hem.bendAllowanceOverrideMm !== undefined
      ? hem.bendAllowanceOverrideMm
      : bendAngleRad * (insideRadiusMm + kFactor * t);
  assertPositiveFinite(`hem "${hem.id}" bendAllowanceMm`, bendAllowanceMm);

  return {
    style: hem.style,
    thicknessMm: t,
    insideRadiusMm,
    bendAngleRad,
    kFactor,
    bendAllowanceMm,
    flatAddMm: bendAllowanceMm + hem.legLengthMm,
    legLengthMm: hem.legLengthMm,
  };
}

/**
 * Evaluate structured shop-readiness DFM advisories (A1 §3.2):
 * - Material preset minimum inside bend radius (`6061-T6: Ri < 2.0T`, `304 SS: Ri < 1.5T`, etc.)
 * - Minimum straight flange length (`>= 4T + R_i` for air-bending V-die bridging)
 * - Hole/cutout distance from bend tangent lines (`>= 2T + R_i`)
 * - Adjacent bends sharing a corner without corner relief
 */
export function evaluateSheetMetalDfm(
  spec: SheetMetalPartSpec,
  resolvedBends: ReadonlyMap<string, ComputedBendParameters>,
): readonly SheetMetalDfmWarning[] {
  const warnings: SheetMetalDfmWarning[] = [];
  const t = spec.bendRule.thicknessMm;
  const preset =
    spec.bendRule.materialPresetId !== undefined
      ? SHEET_METAL_MATERIAL_PRESETS[spec.bendRule.materialPresetId]
      : undefined;

  if (preset !== undefined && spec.bendRule.mode === 'k_factor') {
    warnings.push({
      code: 'REFERENCE_K_FACTOR_UNMEASURED',
      severity: 'info',
      featureId: spec.id,
      message: `Using reference-default air-bending preset "${preset.label}" (K=${String(preset.defaultKFactor)}, V=${String(preset.recommendedVDieMultipleT)}T). Calibrate with shop 90 deg bend coupon.`,
    });
  }

  const minRadiusMultiple = preset?.minInsideRadiusMultipleT ?? 0.8;

  for (const flange of spec.edgeFlanges) {
    const bend = resolvedBends.get(flange.id);
    if (bend === undefined) continue;

    if (bend.insideRadiusMm < minRadiusMultiple * t - 1e-9) {
      warnings.push({
        code: 'TIGHT_INSIDE_RADIUS',
        severity: 'warning',
        featureId: flange.id,
        message: `Flange "${flange.id}" inside radius (${bend.insideRadiusMm.toFixed(2)} mm) is below recommended minimum ${(minRadiusMultiple * t).toFixed(2)} mm (${String(minRadiusMultiple)}T${preset !== undefined ? ` for ${preset.label}` : ''}).`,
      });
    }

    const minFlangeLeg = 4 * t + bend.insideRadiusMm;
    if (flange.lengthMm < minFlangeLeg - 1e-9) {
      warnings.push({
        code: 'SHORT_FLANGE_LEG',
        severity: 'warning',
        featureId: flange.id,
        message: `Flange "${flange.id}" length (${flange.lengthMm.toFixed(2)} mm) is shorter than air-bending V-die minimum ${minFlangeLeg.toFixed(2)} mm (4T + Ri).`,
      });
    }
  }

  // Detect adjacent bends sharing a parent vertex without corner relief
  const edgesByParent = new Map<string, Set<number>>();
  for (const flange of spec.edgeFlanges) {
    let set = edgesByParent.get(flange.parentFlangeId);
    if (set === undefined) {
      set = new Set<number>();
      edgesByParent.set(flange.parentFlangeId, set);
    }
    set.add(flange.parentEdgeIndex);
  }
  const hasCornerRelief =
    spec.cornerRelief !== undefined && spec.cornerRelief.kind !== 'none' && spec.cornerRelief.sizeMm > 0;
  if (!hasCornerRelief) {
    const baseEdgeCount = spec.basePolygon.length;
    const baseAttached = edgesByParent.get('base');
    if (baseAttached !== undefined && baseAttached.size >= 2) {
      for (const edgeIdx of baseAttached) {
        const nextIdx = (edgeIdx + 1) % baseEdgeCount;
        if (baseAttached.has(nextIdx)) {
          warnings.push({
            code: 'MISSING_CORNER_RELIEF',
            severity: 'warning',
            featureId: 'base',
            message: `Adjacent bends on base edges ${String(edgeIdx)} and ${String(nextIdx)} have no corner relief configured.`,
          });
          break;
        }
      }
    }
  }

  // Check cutout proximity to bend tangent lines (local y=0 on edge flanges)
  for (const cutout of spec.cutouts ?? []) {
    if (cutout.targetFlangeId === 'base') continue;
    const bend = resolvedBends.get(cutout.targetFlangeId);
    if (bend === undefined) continue;
    const minDist = 2 * t + bend.insideRadiusMm;
    let closestToBend = Number.POSITIVE_INFINITY;
    if (cutout.shape.kind === 'circle') {
      closestToBend = cutout.shape.center[1] - cutout.shape.radiusMm;
    } else if (cutout.shape.kind === 'rect') {
      closestToBend = cutout.shape.center[1] - 0.5 * cutout.shape.heightMm;
    } else {
      for (const v of cutout.shape.vertices) {
        if (v[1] < closestToBend) closestToBend = v[1];
      }
    }
    if (closestToBend < minDist - 1e-9) {
      warnings.push({
        code: 'HOLE_NEAR_BEND',
        severity: 'warning',
        featureId: cutout.id,
        message: `Cutout "${cutout.id}" on flange "${cutout.targetFlangeId}" is ${closestToBend.toFixed(2)} mm from the bend tangent line (recommended >= ${minDist.toFixed(2)} mm = 2T + Ri).`,
      });
    }
  }

  return warnings;
}
