import {
  getPrecisionProfile,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '@sjcad/kernel';

export type { PrecisionProfile, PrecisionProfileId };

/** Supported Tier-1 2D/3D manufacturing interchange formats. */
export type InterchangeFormat = 'svg' | 'dxf' | 'hpgl' | 'dst' | 'step' | 'stl' | '3mf';

/** Canonical color/layer-coded manufacturing operations for 2D shop interchange. */
export type InterchangeOperationLayer =
  | 'cut'
  | 'score'
  | 'engrave'
  | 'stitch'
  | 'pen'
  | 'knife'
  | 'crease'
  | 'construction';

/** Static package metadata for `@sjcad/interchange`. */
export interface InterchangePackageMetadata {
  readonly name: '@sjcad/interchange';
  readonly domain: 'interchange';
  readonly version: '0.0.1';
  readonly defaultPrecisionProfile: PrecisionProfileId;
  readonly supportedFormats: readonly InterchangeFormat[];
  readonly operationLayers: readonly InterchangeOperationLayer[];
}

export const INTERCHANGE_PACKAGE_META: InterchangePackageMetadata = Object.freeze({
  name: '@sjcad/interchange',
  domain: 'interchange',
  version: '0.0.1',
  defaultPrecisionProfile: 'machining',
  supportedFormats: Object.freeze(['svg', 'dxf', 'hpgl', 'dst', 'step', 'stl', '3mf'] as const),
  operationLayers: Object.freeze([
    'cut',
    'score',
    'engrave',
    'stitch',
    'pen',
    'knife',
    'crease',
    'construction',
  ] as const),
});

/** Configuration for a Tier-1 interchange export request. */
export interface InterchangeExportRequest {
  readonly format: InterchangeFormat;
  readonly precisionProfileId?: PrecisionProfileId;
  readonly kerfCompensationMm?: number;
  readonly includeSetupSheet?: boolean;
  readonly documentTitle?: string;
}

/** Headless output artifact emitted by an interchange exporter. */
export interface InterchangeExportArtifact {
  readonly format: InterchangeFormat;
  readonly filename: string;
  readonly mimeType: string;
  readonly payload: string | Uint8Array;
  readonly warnings: readonly string[];
}

/** Contract implemented by domain interchange exporters in subsequent waves. */
export interface InterchangeExporterContract<TInput = unknown> {
  readonly format: InterchangeFormat;
  export(input: TInput, request: InterchangeExportRequest): InterchangeExportArtifact;
}

/** Resolve the canonical precision profile used for interchange tolerance decisions. */
export function getInterchangePrecisionProfile(
  profileId: PrecisionProfileId = INTERCHANGE_PACKAGE_META.defaultPrecisionProfile,
): PrecisionProfile {
  return getPrecisionProfile(profileId);
}

export * from './2d/index.js';
export * from './3d/index.js';
export * from './batch/configuration-batch-export.js';
export * from './verify/index.js';
