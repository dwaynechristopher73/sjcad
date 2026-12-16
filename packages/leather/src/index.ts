import {
  getPrecisionProfile,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '@sjcad/kernel';

export type { PrecisionProfile, PrecisionProfileId };

/** Supported 3D-to-2D surface flattening strategies (Rhino UnrollSrf / Squish semantics). */
export type SurfaceUnrollMethod = 'developable' | 'squish';

/** Pricking-iron / awl hole geometry styles for leather stitch lines. */
export type StitchHoleStyle = 'french-slant' | 'diamond' | 'round' | 'olive';

/** Static package metadata for `@sjcad/leather`. */
export interface LeatherPackageMetadata {
  readonly name: '@sjcad/leather';
  readonly domain: 'leather';
  readonly version: '0.0.1';
  readonly defaultPrecisionProfile: PrecisionProfileId;
  readonly featureNamespace: 'leather';
  readonly capabilities: readonly string[];
}

export const LEATHER_PACKAGE_META: LeatherPackageMetadata = Object.freeze({
  name: '@sjcad/leather',
  domain: 'leather',
  version: '0.0.1',
  defaultPrecisionProfile: 'leather',
  featureNamespace: 'leather',
  capabilities: Object.freeze([
    'surface-unroll',
    'stitch-lines',
    'laminated-straps',
    'hide-library',
    '2d-nesting',
  ] as const),
});

/** Parametric stitch-line specification in canonical millimeters. */
export interface StitchLineSpec {
  readonly pitchMm: number;
  readonly edgeMarginMm: number;
  readonly holeStyle: StitchHoleStyle;
  readonly slantAngleDeg?: number;
  readonly cornerRedistribution: 'uniform' | 'anchor-corners';
}

/** Distortion & edge-length telemetry returned by surface unrolling/flattening. */
export interface SurfaceUnrollMetrics {
  readonly method: SurfaceUnrollMethod;
  readonly maxEdgeLengthErrorMm: number;
  readonly maxAreaStrainRatio: number;
  readonly withinProfileTolerance: boolean;
}

/** Hide sheet material specification for 2D leather pattern nesting. */
export interface LeatherHideSpec {
  readonly id: string;
  readonly name: string;
  readonly thicknessMm: number;
  readonly grainDirectionDeg: number;
  readonly usableAreaMm2: number;
}

/** Resolve the canonical precision profile used for leather surfacing and unrolling. */
export function getLeatherPrecisionProfile(
  profileId: PrecisionProfileId = LEATHER_PACKAGE_META.defaultPrecisionProfile,
): PrecisionProfile {
  return getPrecisionProfile(profileId);
}

export * from './stitch-line.js';
export * from './hide-library.js';
export * from './unroll/index.js';
export * from './patterns/index.js';
export * from './nesting/index.js';
export * from './materials/index.js';
export * from './dfm/index.js';
export * from './stitching/index.js';
export * from './production/index.js';
export * from './forming/index.js';
export * from './closures/index.js';
