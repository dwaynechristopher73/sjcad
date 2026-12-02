/**
 * Canonical TypeScript contracts for the `OR-15` Offline Virtual Machine
 * Accuracy & Preflight Verifier (`ADR 025` §3, `R16` §3.2, `A9` §4–5).
 *
 * 100% pure headless types — zero DOM, Three.js, browser-storage, or `node:*` imports.
 */

import type { PrecisionProfileId, Vec3 } from '@sjcad/kernel';

export type VirtualMachineClass =
  | 'laser-engraver'
  | 'cnc-3axis'
  | 'cnc-4axis'
  | 'cnc-5axis'
  | 'printer-dlp'
  | 'printer-fdm'
  | 'printer-sls'
  | 'clicker-die'
  | 'knife-plotter'
  | 'manual-dro'
  | 'embroidery-dst';

export type OfflineArtifactFormat =
  | 'svg'
  | 'dxf'
  | 'hpgl'
  | 'dst'
  | 'gcode'
  | 'step'
  | 'stl'
  | '3mf'
  | 'dro-sheet';

export type OfflineCheckStatus = 'PASS' | 'WARN' | 'FAIL';

export interface VirtualMachineRotaryLimitsDeg {
  readonly aMin?: number | undefined;
  readonly aMax?: number | undefined;
  readonly bMin?: number | undefined;
  readonly bMax?: number | undefined;
  readonly cMin?: number | undefined;
  readonly cMax?: number | undefined;
}

export interface VirtualMachinePresetV1 {
  readonly id: string;
  readonly displayName: string;
  readonly machineClass: VirtualMachineClass;
  readonly sourceTag: 'reference-default' | 'owner-calibrated';
  /** Machine travel / build envelope [X, Y, Z] in canonical mm (`0` denotes 2D or uncalibrated axis). */
  readonly envelopeMm: readonly [number, number, number];
  readonly rotaryLimitsDeg?: VirtualMachineRotaryLimitsDeg | undefined;
  readonly maxSpindleRpm?: number | undefined;
  readonly maxFeedMmPerMin?: number | undefined;
  readonly defaultKerfMm?: number | undefined;
  /** DLP pixel size, FDM nozzle diameter, plotter step (0.025 mm), or DST step (0.1 mm). */
  readonly xyResolutionMm?: number | undefined;
  readonly minWallMm?: number | undefined;
  readonly maxOverhangDeg?: number | undefined;
  readonly layerHeightMm?: number | undefined;
  /** Clicker press capacity in short tons (20T / 40T Herman Schwabe). */
  readonly pressCapacityTons?: number | undefined;
  readonly defaultDialect?: string | undefined;
  readonly notes: string;
}

export interface VirtualMachineCatalogV1 {
  readonly schemaVersion: 1;
  readonly presets: readonly VirtualMachinePresetV1[];
}

export interface OfflineAccuracyCheck {
  readonly id: string;
  readonly label: string;
  readonly status: OfflineCheckStatus;
  readonly measuredValueMm?: number | undefined;
  readonly toleranceMm?: number | undefined;
  readonly measuredSummary: string;
  readonly remediation?: string | undefined;
}

export interface OfflineDimensionComparison {
  readonly axis: 'X' | 'Y' | 'Z' | 'Diameter' | 'Volume';
  readonly nominalCadValue: number;
  readonly expectedOutputValue: number;
  readonly reconstructedOutputValue: number;
  readonly absoluteError: number;
  readonly tolerance: number;
  readonly passed: boolean;
}

export interface OfflineCompensationSummary {
  readonly materialId: string;
  readonly scale: Vec3;
  readonly mode: 'shrinkage' | 'expansion' | 'stable';
  readonly source: 'export-mode-a' | 'feature-tree-mode-b';
}

export interface OfflineAccuracyReportV1 {
  readonly schemaVersion: '1.0.0';
  readonly machineClass: VirtualMachineClass;
  readonly machineProfileId: string;
  readonly machineDisplayName: string;
  readonly calibrationProvenance: 'virtual-reference-default' | 'owner-calibrated';
  readonly precisionProfile: PrecisionProfileId;
  readonly artifactFormat: OfflineArtifactFormat;
  readonly overallStatus: OfflineCheckStatus;
  readonly maxDimensionalErrorMm: number;
  readonly compensationApplied?: OfflineCompensationSummary | undefined;
  readonly dimensions: readonly OfflineDimensionComparison[];
  readonly checks: readonly OfflineAccuracyCheck[];
  /** Lowercase hex FIPS-180-4 SHA-256 of verified output artifact bytes (`K-08`, zero timestamps). */
  readonly artifactSha256: string;
}

export interface OfflineVerificationCertificateV1 {
  readonly schemaVersion: '1.0.0';
  readonly report: OfflineAccuracyReportV1;
  readonly json: string;
  readonly markdown: string;
  readonly html: string;
}

/**
 * Pure structural subset of `ShopCalibrationProfileV1` used to overlay owner-calibrated
 * shop measurements onto reference-default virtual machine presets without importing `@sjcad/app`.
 */
export interface ShopCalibrationOverlayInput {
  readonly laser?: {
    readonly machineModel?: string | undefined;
    readonly bedWidthMm?: number | undefined;
    readonly bedDepthMm?: number | undefined;
    readonly kerfEntries?: readonly {
      readonly id?: string | undefined;
      readonly materialLabel?: string | undefined;
      readonly kerfMm: number;
      readonly sourceTag: 'reference-default' | 'owner-calibrated';
    }[] | undefined;
  } | undefined;
  readonly casting?: {
    readonly resinPrinterModel?: string | undefined;
    readonly xyPixelUm?: number | undefined;
  } | undefined;
  readonly cnc?: {
    readonly machineModel?: string | undefined;
    readonly preferredDialect?: string | undefined;
    readonly xTravelMm?: number | undefined;
    readonly yTravelMm?: number | undefined;
    readonly zTravelMm?: number | undefined;
    readonly maxSpindleRpm?: number | undefined;
    readonly maxFeedMmPerMin?: number | undefined;
    readonly airCutVerified?: boolean | undefined;
    readonly sourceTag: 'reference-default' | 'owner-calibrated';
  } | undefined;
  readonly clicker?: {
    readonly bedWidthMm?: number | undefined;
    readonly bedHeightMm?: number | undefined;
    readonly capacityTons?: number | undefined;
    readonly sourceTag?: 'reference-default' | 'owner-calibrated' | undefined;
  } | undefined;
}

/** Compute overall status from checks: `FAIL` if any FAIL, else `WARN` if any WARN, else `PASS`. */
export function computeOverallStatus(
  checks: readonly OfflineAccuracyCheck[],
): OfflineCheckStatus {
  let hasWarn = false;
  for (const check of checks) {
    if (check.status === 'FAIL') {
      return 'FAIL';
    }
    if (check.status === 'WARN') {
      hasWarn = true;
    }
  }
  return hasWarn ? 'WARN' : 'PASS';
}
