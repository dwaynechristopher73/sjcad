/**
 * Out-of-Git External Horology Movement Specimens (`openmovement OM10` & `Marco Lang ML01`)
 * License Hygiene & Zero-Fabrication Local Cache Verification Helper (`M6.3`, `OWNER-INPUTS.md` §6).
 *
 * Strictly zero third-party STEP files and zero licensed NIHS/ISO/AFNOR tables are ever
 * committed to Git. This module is 100% pure headless TypeScript (zero `node:fs` or DOM
 * imports) so it compiles cleanly under `"types": []` and remains safe for worker bundles.
 *
 * Callers supply a thin `ExternalSpecimenCacheReader` pointing at ignored `.corpus-cache/<id>/`:
 * - When uncached (e.g., CI), returns `{ status: 'skipped_uncached', ... }` with zero
 *   fabricated metrics.
 * - When locally cached & license-acknowledged by the owner, imports each local STEP file
 *   via `kernel.importXcafStep()`, verifies `isValidShape`, `getShapeMaxTolerances`, and
 *   `H-06` VDA 4955 `< 0.020 mm` warnings, releasing all handles in `try/finally` (`P-13 = 0`).
 */

import {
  DEFAULT_CORPUS_CACHE_DIR,
  LICENSE_ACK_FILENAME,
  PENDING_SHA256_PIN,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import { HorologyMathError } from '../iso-286.js';
import {
  analyzeVda4955SubThresholdFeatures,
  type SubThresholdExportWarningReport,
} from '../quality/vda4955-report.js';

export const EXTERNAL_MOVEMENT_SPECIMEN_IDS = ['openmovement-om10', 'marco-lang-ml01'] as const;

export type ExternalMovementSpecimenId = (typeof EXTERNAL_MOVEMENT_SPECIMEN_IDS)[number];

export interface ExternalMovementSpecimenDescriptor {
  readonly id: ExternalMovementSpecimenId;
  readonly name: string;
  readonly description: string;
  readonly license: string;
  readonly licenseUrl: string;
  readonly licenseNotice: string;
  /** Mandatory physical manufacturing / ébauche compliance notice (e.g. OM10 engraving rule). */
  readonly ebaucheMarkingNotice: string | null;
  readonly redistributionAllowed: false;
  readonly ciAutomationAllowed: boolean;
  readonly cacheSubdir: string;
  readonly cacheRelativePath: string;
  readonly licenseAckFilename: string;
  readonly pinnedRef: string;
  readonly sha256Checksums: Readonly<Record<string, string>>;
}

export const EXTERNAL_MOVEMENT_SPECIMENS: readonly ExternalMovementSpecimenDescriptor[] =
  Object.freeze([
    Object.freeze({
      id: 'openmovement-om10' as const,
      name: 'OpenMovement Calibre OM10',
      description:
        'Open-source Swiss mechanical watch movement (STEP files downloadable free after account sign-up for manual local owner import/interference testing).',
      license: 'CC-BY-SA-3.0',
      licenseUrl: 'https://openmovement.org/general-conditions/',
      licenseNotice:
        'OpenMovement OM10 CAD data is licensed under Creative Commons Attribution-ShareAlike 3.0 Unported (CC-BY-SA-3.0) with zero warranty; certain 2D/3D manufacturing data may carry separate commercial terms. Never commit STEP files to Git; place strictly in ignored .corpus-cache/openmovement-om10/.',
      ebaucheMarkingNotice:
        'Mandatory OpenMovement ébauche marking rule: any physical movement manufactured from OM10 drawings must engrave the OM calibre number in the balance area alongside the manufacturer’s own name/stamp, preserve CC-BY-SA-3.0 attribution, and acknowledge zero warranty.',
      redistributionAllowed: false as const,
      ciAutomationAllowed: false,
      cacheSubdir: 'openmovement-om10',
      cacheRelativePath: `${DEFAULT_CORPUS_CACHE_DIR}/openmovement-om10`,
      licenseAckFilename: LICENSE_ACK_FILENAME,
      pinnedRef: 'openmovement-om10-manual-local-v1',
      sha256Checksums: Object.freeze({
        'om10-assembly.step': PENDING_SHA256_PIN,
      }),
    }),
    Object.freeze({
      id: 'marco-lang-ml01' as const,
      name: 'Marco Lang Zweigesicht-1 (Caliber ML01)',
      description:
        'Independent watchmaker movement CAD files (*.stp/*.step) freely downloadable for education and serviceability; manual local owner import test only.',
      license: 'SPDX Unverified (Educational / zero-warranty download — needs spike)',
      licenseUrl: 'https://www.marcolangwatches.com/cad/',
      licenseNotice:
        'Marco Lang Caliber ML01 files carry a zero-warranty educational/serviceability notice on marcolangwatches.com/cad/ with no verified explicit SPDX redistribution license. Strictly excluded from Git commits and automated CI fetching; manual local owner verification only.',
      ebaucheMarkingNotice: null,
      redistributionAllowed: false as const,
      ciAutomationAllowed: false,
      cacheSubdir: 'marco-lang-ml01',
      cacheRelativePath: `${DEFAULT_CORPUS_CACHE_DIR}/marco-lang-ml01`,
      licenseAckFilename: LICENSE_ACK_FILENAME,
      pinnedRef: 'marco-lang-ml01-manual-local-v1',
      sha256Checksums: Object.freeze({
        'ml01-assembly.stp': PENDING_SHA256_PIN,
      }),
    }),
  ]);

const SPECIMEN_BY_ID = new Map<string, ExternalMovementSpecimenDescriptor>(
  EXTERNAL_MOVEMENT_SPECIMENS.map((d) => [d.id, d]),
);

/** Look up an external horology specimen descriptor by canonical ID. */
export function getExternalMovementSpecimen(
  id: ExternalMovementSpecimenId,
): ExternalMovementSpecimenDescriptor {
  const desc = SPECIMEN_BY_ID.get(id);
  if (desc === undefined) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Unknown external movement specimen "${String(id)}".`,
    );
  }
  return desc;
}

/** Local `.license-ack.json` structure stored inside `.corpus-cache/<id>/`. */
export interface ExternalSpecimenLicenseAck {
  readonly specimenId: ExternalMovementSpecimenId;
  readonly license: string;
  readonly accepted: boolean;
  readonly acceptedAtIso: string;
  readonly ebaucheNoticeAcknowledged?: boolean | undefined;
}

/**
 * Pure filesystem-agnostic reader for `.corpus-cache/<id>/` so `@sjcad/horology`
 * stays 100% free of Node/DOM/storage imports.
 */
export interface ExternalSpecimenCacheReader {
  readLicenseAck(cacheSubdir: string): ExternalSpecimenLicenseAck | null;
  listStepFiles(cacheSubdir: string): readonly string[];
  readStepFile(cacheSubdir: string, filename: string): string | null;
}

export interface ExternalSpecimenFileMetrics {
  readonly filename: string;
  readonly importedShapeCount: number;
  readonly rootNodeCount: number;
  readonly allShapesValid: boolean;
  readonly maxToleranceMm: number;
  readonly vda4955SubThresholdEdgeCount: number;
  readonly vda4955SubThresholdFaceCount: number;
  readonly vda4955Reports: readonly SubThresholdExportWarningReport[];
}

export interface ExternalSpecimenVerificationResult {
  readonly status: 'verified' | 'skipped_uncached' | 'license_unacknowledged' | 'failed';
  readonly specimenId: ExternalMovementSpecimenId;
  readonly descriptor: ExternalMovementSpecimenDescriptor;
  readonly reason: string;
  readonly fileMetrics: readonly ExternalSpecimenFileMetrics[];
  readonly totalImportedShapes: number;
  readonly allValid: boolean | null;
  readonly maxToleranceMm: number | null;
  readonly activeShapeCountAfterCleanup: number;
  readonly wasmShapeCountAfterCleanup: number;
}

/**
 * Verify a locally cached out-of-git horology movement specimen (`openmovement-om10` or
 * `marco-lang-ml01`) with strict Zero-Fabrication semantics:
 * - If no local STEP files exist in `.corpus-cache/<id>/`, returns `status: 'skipped_uncached'`
 *   with `allValid: null` and `fileMetrics: []` (zero fabricated metrics).
 * - If STEP files exist without a valid accepted `.license-ack.json`, refuses import and
 *   returns `status: 'license_unacknowledged'`.
 * - Otherwise imports each STEP via `kernel.importXcafStep()`, inspects `isValidShape`,
 *   `getShapeMaxTolerances`, and `H-06` VDA 4955 warnings, and releases every imported handle
 *   inside `try/finally` (`P-13 = 0`).
 */
export function verifyExternalMovementSpecimen(
  kernel: BRepKernel,
  specimenId: ExternalMovementSpecimenId,
  cacheReader: ExternalSpecimenCacheReader,
): ExternalSpecimenVerificationResult {
  const descriptor = getExternalMovementSpecimen(specimenId);
  const rawFiles = cacheReader.listStepFiles(descriptor.cacheSubdir);
  const stepFiles = rawFiles.filter((f) => /\.(?:stp|step)$/i.test(f));

  if (stepFiles.length === 0) {
    return {
      status: 'skipped_uncached',
      specimenId,
      descriptor,
      reason: `External specimen "${specimenId}" not present in local ${descriptor.cacheRelativePath}/ (ADR 011 §6; third-party STEP files are never committed to Git).`,
      fileMetrics: [],
      totalImportedShapes: 0,
      allValid: null,
      maxToleranceMm: null,
      activeShapeCountAfterCleanup: kernel.getActiveShapeCount(),
      wasmShapeCountAfterCleanup: kernel.getWasmShapeCount(),
    };
  }

  const ack = cacheReader.readLicenseAck(descriptor.cacheSubdir);
  if (
    ack === null ||
    ack.specimenId !== specimenId ||
    !ack.accepted ||
    ack.license !== descriptor.license ||
    ack.acceptedAtIso.trim().length === 0
  ) {
    return {
      status: 'license_unacknowledged',
      specimenId,
      descriptor,
      reason: `Local STEP file(s) found for "${specimenId}" but valid accepted ${descriptor.licenseAckFilename} matching license "${descriptor.license}" is missing.`,
      fileMetrics: [],
      totalImportedShapes: 0,
      allValid: null,
      maxToleranceMm: null,
      activeShapeCountAfterCleanup: kernel.getActiveShapeCount(),
      wasmShapeCountAfterCleanup: kernel.getWasmShapeCount(),
    };
  }

  if (descriptor.ebaucheMarkingNotice !== null && ack.ebaucheNoticeAcknowledged !== true) {
    return {
      status: 'license_unacknowledged',
      specimenId,
      descriptor,
      reason: `Specimen "${specimenId}" requires explicit ebaucheNoticeAcknowledged: true in ${descriptor.licenseAckFilename} (OpenMovement mandatory ébauche marking compliance).`,
      fileMetrics: [],
      totalImportedShapes: 0,
      allValid: null,
      maxToleranceMm: null,
      activeShapeCountAfterCleanup: kernel.getActiveShapeCount(),
      wasmShapeCountAfterCleanup: kernel.getWasmShapeCount(),
    };
  }

  const fileMetrics: ExternalSpecimenFileMetrics[] = [];
  let totalImportedShapes = 0;
  let globalAllValid = true;
  let globalMaxTol = 0;

  for (const filename of stepFiles) {
    const stepText = cacheReader.readStepFile(descriptor.cacheSubdir, filename);
    if (stepText === null || stepText.trim().length === 0) {
      return {
        status: 'failed',
        specimenId,
        descriptor,
        reason: `Cached STEP file "${filename}" in ${descriptor.cacheRelativePath}/ is unreadable or empty.`,
        fileMetrics,
        totalImportedShapes,
        allValid: false,
        maxToleranceMm: fileMetrics.length > 0 ? globalMaxTol : null,
        activeShapeCountAfterCleanup: kernel.getActiveShapeCount(),
        wasmShapeCountAfterCleanup: kernel.getWasmShapeCount(),
      };
    }

    let importedShapeIds: readonly ShapeId[] = [];
    try {
      const imported = kernel.importXcafStep(stepText);
      importedShapeIds = imported.shapeIds;
      let fileAllValid = importedShapeIds.length > 0;
      let fileMaxTol = 0;
      let vdaEdges = 0;
      let vdaFaces = 0;
      const vdaReports: SubThresholdExportWarningReport[] = [];

      for (const shapeId of importedShapeIds) {
        const valid = kernel.isValidShape(shapeId);
        if (!valid) {
          fileAllValid = false;
        }
        const tol = kernel.getShapeMaxTolerances(shapeId);
        if (tol.maxToleranceMm > fileMaxTol) {
          fileMaxTol = tol.maxToleranceMm;
        }
        const vda = analyzeVda4955SubThresholdFeatures(kernel, shapeId);
        vdaEdges += vda.subThresholdEdgeCount;
        vdaFaces += vda.subThresholdFaceCount;
        vdaReports.push(vda);
      }

      totalImportedShapes += importedShapeIds.length;
      if (!fileAllValid) {
        globalAllValid = false;
      }
      if (fileMaxTol > globalMaxTol) {
        globalMaxTol = fileMaxTol;
      }

      fileMetrics.push({
        filename,
        importedShapeCount: importedShapeIds.length,
        rootNodeCount: imported.roots.length,
        allShapesValid: fileAllValid,
        maxToleranceMm: fileMaxTol,
        vda4955SubThresholdEdgeCount: vdaEdges,
        vda4955SubThresholdFaceCount: vdaFaces,
        vda4955Reports: vdaReports,
      });
    } finally {
      for (let i = importedShapeIds.length - 1; i >= 0; i -= 1) {
        kernel.releaseShape(importedShapeIds[i]!);
      }
    }
  }

  return {
    status: globalAllValid ? 'verified' : 'failed',
    specimenId,
    descriptor,
    reason: globalAllValid
      ? `Verified ${String(fileMetrics.length)} locally cached STEP file(s) (${String(totalImportedShapes)} solid(s), maxTol=${globalMaxTol.toExponential(2)} mm) with P-13 = 0 cleanup.`
      : `One or more imported shapes in "${specimenId}" failed B-Rep validity checks.`,
    fileMetrics,
    totalImportedShapes,
    allValid: globalAllValid,
    maxToleranceMm: globalMaxTol,
    activeShapeCountAfterCleanup: kernel.getActiveShapeCount(),
    wasmShapeCountAfterCleanup: kernel.getWasmShapeCount(),
  };
}
