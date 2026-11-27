/**
 * Pluggable Watch-Gear Profile Table Registry & Depthing Calculator (`M6.1` / `H-02`).
 *
 * Pre-`M6.1` FH Standards Gate (ADR 016, `OWNER-INPUTS.md` §4):
 * - Zero licensed NIHS, AFNOR, or copyrighted ISO table text is committed to Git.
 * - Ships with built-in `NIHS_20_02_CLASSICAL_REFERENCE` using public classical
 *   watchmaking cycloidal/ogival proportions, explicitly tagged
 *   `provenance: 'classical-reference'` and `normativelyVerified: false`.
 * - Supports runtime registration/injection of owner-licensed `NIHSG_20_30`
 *   (`SNG 282030`), `AFNOR_NF_S80_525`, or `CUSTOM_*` factor tables with zero
 *   algorithm changes.
 */

import type { ShapeId, Vec3 } from '@sjcad/kernel';
import { HorologyMathError } from '../iso-286.js';

export type WatchGearStandardId =
  | 'NIHS_20_02_CLASSICAL_REFERENCE'
  | 'NIHSG_20_30'
  | 'AFNOR_NF_S80_525'
  | `CUSTOM_${string}`;

export type ProfileTableProvenance = 'classical-reference' | 'owner-licensed-table';

export type WatchToothProfileMode = 'epicycloid' | 'ogival';
export type WatchGearRole = 'wheel' | 'pinion';
export type PinionOgiveStyle = 'full_ogive' | 'one_third_ogive' | 'semicircular';

/** Resolved dimensionless tooth proportions (multiples of module `m`) for one `(role, z, zMate)` cell. */
export interface WatchGearToothFactors {
  /** Addendum factor `ha* = ha / m`. */
  readonly addendumFactor: number;
  /** Dedendum factor `hf* = hf / m`. */
  readonly dedendumFactor: number;
  /** Tooth thickness fraction of circular pitch `p = pi * m` (e.g. `0.46` wheel, `0.36` pinion). */
  readonly toothThicknessPitchRatio: number;
  /** Optional ogival arc radius factor `rho / m` (when omitted in ogival mode, fitted to 3-point epicycloid). */
  readonly ogiveRadiusFactor?: number | undefined;
  /** Optional pinion ogive classification. */
  readonly pinionOgiveStyle?: PinionOgiveStyle | undefined;
  /** Minimum root fillet radius factor `r_f / m` (`0` = sharp corner; clamped to half root space). */
  readonly rootFilletFactor?: number | undefined;
}

/**
 * Pluggable watch-gear profile table (Pre-`M6.1` FH Standards Gate).
 * Zero licensed NIHS / AFNOR tables are ever committed to Git.
 * Owners inject licensed `NIHSG 20-30` / `SNG 282030` or `AFNOR NF S80-525` factor tables at runtime.
 */
export interface WatchGearProfileTable {
  readonly id: WatchGearStandardId;
  readonly label: string;
  readonly provenance: ProfileTableProvenance;
  readonly normativeCitation: string;
  /** True ONLY when backed by an owner-verified licensed standard table (`false` for classical-reference). */
  readonly normativelyVerified: boolean;
  resolveFactors(role: WatchGearRole, teeth: number, matingTeeth: number): WatchGearToothFactors;
}

/** Crossing-out spoke specification for watch wheels (planar cutouts inside rim). */
export interface WatchWheelSpokeSpec {
  readonly count: number;
  readonly spokeWidthMm: number;
  readonly hubDiameterMm: number;
  readonly rimWidthMm: number;
  /** Optional corner fillet radius inside cutouts in mm (`0` = sharp arc-line corners). */
  readonly cornerFilletMm?: number | undefined;
}

export interface WatchGear3DParams {
  readonly profileTableId?: WatchGearStandardId | undefined;
  readonly customProfileTable?: WatchGearProfileTable | undefined;
  readonly mode: WatchToothProfileMode;
  readonly role: WatchGearRole;
  /** Module `m` in mm (supported down to `0.05 mm`). */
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

export interface WatchGearPairDepthingInput {
  readonly profileTableId?: WatchGearStandardId | undefined;
  readonly customProfileTable?: WatchGearProfileTable | undefined;
  readonly moduleMm: number;
  readonly wheelTeeth: number;
  readonly pinionTeeth: number;
  readonly depthingAdjustmentMm?: number | undefined;
  readonly wheelBacklashRatio?: number | undefined;
  readonly pinionBacklashRatio?: number | undefined;
  readonly wheelFactorOverrides?: Partial<WatchGearToothFactors> | undefined;
  readonly pinionFactorOverrides?: Partial<WatchGearToothFactors> | undefined;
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
  /** Initial meshing rotation phase (rad) for the pinion at `(+a_w, 0)` when wheel tooth 0 sits on `+X`. */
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

/** Validate tooth counts for watch wheel / pinion factor lookup. */
function assertValidWatchTeeth(role: WatchGearRole, teeth: number, matingTeeth: number): void {
  if (!Number.isInteger(teeth) || teeth < 5) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch ${role} tooth count (${String(teeth)}) must be an integer >= 5.`,
    );
  }
  if (!Number.isInteger(matingTeeth) || matingTeeth < 5) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch ${role} matingTeeth (${String(matingTeeth)}) must be an integer >= 5.`,
    );
  }
}

/** Validate resolved watch-gear tooth factors for physical consistency. */
export function validateWatchGearToothFactors(factors: WatchGearToothFactors): void {
  if (!Number.isFinite(factors.addendumFactor) || factors.addendumFactor <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear addendumFactor (${String(factors.addendumFactor)}) must be finite and > 0.`,
    );
  }
  if (!Number.isFinite(factors.dedendumFactor) || factors.dedendumFactor <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear dedendumFactor (${String(factors.dedendumFactor)}) must be finite and > 0.`,
    );
  }
  if (
    !Number.isFinite(factors.toothThicknessPitchRatio) ||
    factors.toothThicknessPitchRatio <= 0.05 ||
    factors.toothThicknessPitchRatio >= 0.95
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear toothThicknessPitchRatio (${String(factors.toothThicknessPitchRatio)}) must be in (0.05, 0.95).`,
    );
  }
  if (
    factors.ogiveRadiusFactor !== undefined &&
    (!Number.isFinite(factors.ogiveRadiusFactor) || factors.ogiveRadiusFactor <= 0)
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear ogiveRadiusFactor (${String(factors.ogiveRadiusFactor)}) must be finite and > 0.`,
    );
  }
  if (
    factors.rootFilletFactor !== undefined &&
    (!Number.isFinite(factors.rootFilletFactor) || factors.rootFilletFactor < 0)
  ) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear rootFilletFactor (${String(factors.rootFilletFactor)}) must be finite and >= 0.`,
    );
  }
}

function classicalWheelAddendumFactor(pinionTeeth: number): number {
  if (pinionTeeth <= 6) {
    return 1.2;
  }
  if (pinionTeeth === 7) {
    return 1.25;
  }
  if (pinionTeeth <= 9) {
    return 1.32;
  }
  if (pinionTeeth <= 11) {
    return 1.4;
  }
  return 1.45;
}

function classicalPinionAddendumFactor(pinionTeeth: number): number {
  if (pinionTeeth <= 7) {
    return 0.55;
  }
  if (pinionTeeth <= 10) {
    return 0.7;
  }
  return 0.82;
}

function classicalPinionOgiveStyle(pinionTeeth: number): PinionOgiveStyle {
  if (pinionTeeth <= 7) {
    return 'semicircular';
  }
  if (pinionTeeth <= 10) {
    return 'one_third_ogive';
  }
  return 'full_ogive';
}

/**
 * Built-in classical watchmaking reference profile table (public textbook proportions).
 * Explicitly tagged `provenance: 'classical-reference'` and `normativelyVerified: false`
 * pending owner FH standards procurement (`OWNER-INPUTS.md` §4).
 */
export const NIHS_20_02_CLASSICAL_REFERENCE: WatchGearProfileTable = Object.freeze({
  id: 'NIHS_20_02_CLASSICAL_REFERENCE',
  label: 'Classical Watchmaking Reference (Epicycloidal / Ogival)',
  provenance: 'classical-reference',
  normativeCitation:
    'Public classical watchmaking cycloidal proportions (unverified reference pending owner NIHS 20-02 / NIHSG 20-30 / AFNOR NF S80-525 procurement; OWNER-INPUTS.md §4).',
  normativelyVerified: false,
  resolveFactors(role: WatchGearRole, teeth: number, matingTeeth: number): WatchGearToothFactors {
    assertValidWatchTeeth(role, teeth, matingTeeth);
    if (role === 'wheel') {
      const ha = classicalWheelAddendumFactor(matingTeeth);
      const mateHa = classicalPinionAddendumFactor(matingTeeth);
      const hf = mateHa + 0.4;
      return {
        addendumFactor: ha,
        dedendumFactor: hf,
        toothThicknessPitchRatio: 0.46,
        rootFilletFactor: 0,
      };
    }
    const ha = classicalPinionAddendumFactor(teeth);
    const wheelHa = classicalWheelAddendumFactor(teeth);
    const hf = wheelHa + 0.25;
    const toothThicknessPitchRatio = teeth <= 7 ? 0.34 : teeth <= 10 ? 0.36 : 0.38;
    return {
      addendumFactor: ha,
      dedendumFactor: hf,
      toothThicknessPitchRatio,
      pinionOgiveStyle: classicalPinionOgiveStyle(teeth),
      rootFilletFactor: 0,
    };
  },
});

const profileTableRegistry = new Map<WatchGearStandardId, WatchGearProfileTable>([
  [NIHS_20_02_CLASSICAL_REFERENCE.id, NIHS_20_02_CLASSICAL_REFERENCE],
]);

/**
 * Register a runtime watch-gear profile table (e.g., an owner-licensed `NIHSG_20_30`
 * or `AFNOR_NF_S80_525` table) in the pluggable registry.
 */
export function registerWatchGearProfileTable(table: WatchGearProfileTable): void {
  if (!table || typeof table.id !== 'string' || table.id.trim().length === 0) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', 'Profile table id must be a non-empty string.');
  }
  if (typeof table.resolveFactors !== 'function') {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Profile table "${table.id}" must implement resolveFactors(role, teeth, matingTeeth).`,
    );
  }
  if (table.provenance === 'classical-reference' && table.normativelyVerified) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Classical-reference table "${table.id}" cannot claim normativelyVerified: true.`,
    );
  }
  profileTableRegistry.set(table.id, table);
}

/**
 * Remove a previously registered non-built-in profile table from the runtime registry.
 * Returns `true` if a table was removed, `false` if not present. Throws on attempts to remove the built-in reference.
 */
export function unregisterWatchGearProfileTable(id: WatchGearStandardId): boolean {
  if (id === NIHS_20_02_CLASSICAL_REFERENCE.id) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Cannot unregister built-in profile table "${NIHS_20_02_CLASSICAL_REFERENCE.id}".`,
    );
  }
  return profileTableRegistry.delete(id);
}

/** Resolve a registered watch-gear profile table by ID, throwing `HorologyMathError` if unknown. */
export function getWatchGearProfileTable(id: WatchGearStandardId): WatchGearProfileTable {
  const table = profileTableRegistry.get(id);
  if (table === undefined) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Unknown watch-gear profile table "${id}". Register it via registerWatchGearProfileTable() or pass customProfileTable.`,
    );
  }
  return table;
}

/** List all currently registered watch-gear profile tables in deterministic insertion order. */
export function listWatchGearProfileTables(): readonly WatchGearProfileTable[] {
  return [...profileTableRegistry.values()];
}

/** Resolve the effective profile table from optional `customProfileTable` or `profileTableId`. */
export function resolveEffectiveWatchProfileTable(
  profileTableId?: WatchGearStandardId,
  customProfileTable?: WatchGearProfileTable,
): WatchGearProfileTable {
  if (customProfileTable !== undefined) {
    if (customProfileTable.provenance === 'classical-reference' && customProfileTable.normativelyVerified) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `Classical-reference table "${customProfileTable.id}" cannot claim normativelyVerified: true.`,
      );
    }
    return customProfileTable;
  }
  return getWatchGearProfileTable(profileTableId ?? NIHS_20_02_CLASSICAL_REFERENCE.id);
}

/**
 * Exact initial meshing rotation phase (rad) for the pinion centered at `(+a_w, 0)`
 * when wheel tooth 0 is centered on `+X`:
 * - Even `Z_p`: `pi / Z_p` (aligns a pinion tooth space with `-X`)
 * - Odd `Z_p`: `0` (`-X` already lands on a pinion tooth space)
 */
export function computeWatchPinionMeshingPhaseRad(pinionTeeth: number): number {
  if (!Number.isInteger(pinionTeeth) || pinionTeeth < 5) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Pinion tooth count (${String(pinionTeeth)}) must be an integer >= 5.`,
    );
  }
  return pinionTeeth % 2 === 0 ? Math.PI / pinionTeeth : 0;
}

/**
 * Analyze center distance, depthing clearances, warnings, and exact meshing pinion phase
 * for a horological wheel-and-pinion pair.
 */
export function analyzeWatchGearPairDepthing(
  input: WatchGearPairDepthingInput,
): WatchGearPairDepthingAnalysis {
  const { moduleMm, wheelTeeth, pinionTeeth } = input;
  if (!Number.isFinite(moduleMm) || moduleMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Watch gear moduleMm (${String(moduleMm)}) must be finite and > 0 mm.`,
    );
  }
  assertValidWatchTeeth('wheel', wheelTeeth, pinionTeeth);
  assertValidWatchTeeth('pinion', pinionTeeth, wheelTeeth);

  const depthingAdjustmentMm = input.depthingAdjustmentMm ?? 0;
  if (!Number.isFinite(depthingAdjustmentMm)) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `depthingAdjustmentMm (${String(depthingAdjustmentMm)}) must be finite.`,
    );
  }

  const table = resolveEffectiveWatchProfileTable(input.profileTableId, input.customProfileTable);
  const baseWheel = table.resolveFactors('wheel', wheelTeeth, pinionTeeth);
  const basePinion = table.resolveFactors('pinion', pinionTeeth, wheelTeeth);

  const wheelBacklash = input.wheelBacklashRatio ?? 0;
  const pinionBacklash = input.pinionBacklashRatio ?? 0;
  if (!Number.isFinite(wheelBacklash) || wheelBacklash < 0 || !Number.isFinite(pinionBacklash) || pinionBacklash < 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Backlash ratios must be finite and >= 0.',
    );
  }

  const wheelFactors: WatchGearToothFactors = {
    ...baseWheel,
    ...input.wheelFactorOverrides,
    toothThicknessPitchRatio:
      (input.wheelFactorOverrides?.toothThicknessPitchRatio ?? baseWheel.toothThicknessPitchRatio) -
      wheelBacklash,
  };
  const pinionFactors: WatchGearToothFactors = {
    ...basePinion,
    ...input.pinionFactorOverrides,
    toothThicknessPitchRatio:
      (input.pinionFactorOverrides?.toothThicknessPitchRatio ?? basePinion.toothThicknessPitchRatio) -
      pinionBacklash,
  };
  validateWatchGearToothFactors(wheelFactors);
  validateWatchGearToothFactors(pinionFactors);

  const wheelPitchRadiusMm = 0.5 * moduleMm * wheelTeeth;
  const pinionPitchRadiusMm = 0.5 * moduleMm * pinionTeeth;
  const wheelTipRadiusMm = wheelPitchRadiusMm + wheelFactors.addendumFactor * moduleMm;
  const wheelRootRadiusMm = wheelPitchRadiusMm - wheelFactors.dedendumFactor * moduleMm;
  const pinionTipRadiusMm = pinionPitchRadiusMm + pinionFactors.addendumFactor * moduleMm;
  const pinionRootRadiusMm = pinionPitchRadiusMm - pinionFactors.dedendumFactor * moduleMm;

  if (wheelRootRadiusMm <= 0 || pinionRootRadiusMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Degenerate root radius (wheelRoot=${wheelRootRadiusMm.toFixed(6)} mm, pinionRoot=${pinionRootRadiusMm.toFixed(6)} mm).`,
    );
  }

  const nominalCenterDistanceMm = wheelPitchRadiusMm + pinionPitchRadiusMm;
  const operatingCenterDistanceMm = nominalCenterDistanceMm + depthingAdjustmentMm;
  if (operatingCenterDistanceMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Operating center distance (${operatingCenterDistanceMm.toFixed(6)} mm) must be > 0.`,
    );
  }

  const radialClearanceWheelTipToPinionRootMm =
    operatingCenterDistanceMm - wheelTipRadiusMm - pinionRootRadiusMm;
  const radialClearancePinionTipToWheelRootMm =
    operatingCenterDistanceMm - pinionTipRadiusMm - wheelRootRadiusMm;

  const warnings: string[] = [];
  if (!table.normativelyVerified) {
    warnings.push(
      `Profile table "${table.id}" is ${table.provenance} (normativelyVerified: false); verify against owner-licensed FH/AFNOR standard before production release.`,
    );
  }
  if (radialClearanceWheelTipToPinionRootMm <= 0) {
    warnings.push(
      `Wheel-tip to pinion-root interference: clearance ${radialClearanceWheelTipToPinionRootMm.toFixed(6)} mm <= 0.`,
    );
  }
  if (radialClearancePinionTipToWheelRootMm <= 0) {
    warnings.push(
      `Pinion-tip to wheel-root interference: clearance ${radialClearancePinionTipToWheelRootMm.toFixed(6)} mm <= 0.`,
    );
  }
  const combinedThicknessRatio =
    wheelFactors.toothThicknessPitchRatio + pinionFactors.toothThicknessPitchRatio;
  if (combinedThicknessRatio >= 1.0 - 1e-6) {
    warnings.push(
      `Combined pitch-circle tooth thickness ratio (${combinedThicknessRatio.toFixed(4)}) >= 1.0; zero or negative circumferential backlash.`,
    );
  }

  return {
    profileTableId: table.id,
    provenance: table.provenance,
    normativelyVerified: table.normativelyVerified,
    moduleMm,
    wheelTeeth,
    pinionTeeth,
    gearRatio: wheelTeeth / pinionTeeth,
    nominalCenterDistanceMm,
    operatingCenterDistanceMm,
    depthingAdjustmentMm,
    wheelPitchDiameterMm: 2 * wheelPitchRadiusMm,
    wheelTipDiameterMm: 2 * wheelTipRadiusMm,
    wheelRootDiameterMm: 2 * wheelRootRadiusMm,
    pinionPitchDiameterMm: 2 * pinionPitchRadiusMm,
    pinionTipDiameterMm: 2 * pinionTipRadiusMm,
    pinionRootDiameterMm: 2 * pinionRootRadiusMm,
    radialClearanceWheelTipToPinionRootMm,
    radialClearancePinionTipToWheelRootMm,
    meshingPinionPhaseRad: computeWatchPinionMeshingPhaseRad(pinionTeeth),
    warnings,
  };
}
