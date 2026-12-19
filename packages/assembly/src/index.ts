import {
  getPrecisionProfile,
  type PrecisionProfile,
  type PrecisionProfileId,
  type Vec3,
} from '@sjcad/kernel';

export type { PrecisionProfile, PrecisionProfileId, Vec3 };

/** Supported 3D assembly mate constraint kinds. */
export type AssemblyMateKind =
  | 'coincident'
  | 'concentric'
  | 'distance'
  | 'angle'
  | 'parallel'
  | 'perpendicular'
  | 'tangent'
  | 'rigid';

/** Static package metadata for `@sjcad/assembly`. */
export interface AssemblyPackageMetadata {
  readonly name: '@sjcad/assembly';
  readonly domain: 'assembly';
  readonly version: '0.0.1';
  readonly defaultPrecisionProfile: PrecisionProfileId;
  readonly featureNamespace: 'assembly';
  readonly capabilities: readonly string[];
}

export const ASSEMBLY_PACKAGE_META: AssemblyPackageMetadata = Object.freeze({
  name: '@sjcad/assembly',
  domain: 'assembly',
  version: '0.0.1',
  defaultPrecisionProfile: 'machining',
  featureNamespace: 'assembly',
  capabilities: Object.freeze([
    'instance-graph',
    'se3-mate-solver',
    'bom-generation',
    'interference-checks',
  ] as const),
});

/** Rigid body SE(3) transform in canonical millimeters (row-major 3x3 rotation + translation). */
export interface RigidTransformSE3 {
  readonly rotation: readonly [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  readonly translationMm: Vec3;
}

/** Instance node within a hierarchical multi-body assembly graph. */
export interface AssemblyInstanceNode {
  readonly instanceId: string;
  readonly partId: string;
  readonly name: string;
  readonly grounded: boolean;
  readonly transform: RigidTransformSE3;
}

/** Bill of Materials (BOM) aggregated row contract. */
export interface BomEntry {
  readonly partId: string;
  readonly name: string;
  readonly quantity: number;
  readonly massGrams?: number;
}

/** Resolve the canonical precision profile used for assembly mate solving and interference checks. */
export function getAssemblyPrecisionProfile(
  profileId: PrecisionProfileId = ASSEMBLY_PACKAGE_META.defaultPrecisionProfile,
): PrecisionProfile {
  return getPrecisionProfile(profileId);
}

export * from './se3.js';
export * from './mate-residuals.js';
export * from './assembly-schema.js';
export * from './assembly-dag.js';
export * from './mass-properties.js';
export * from './bom.js';
export * from './assembly-benchmark.js';
export * from './mate-schema.js';
export * from './mate-solver.js';
export * from './interference.js';
export * from './interference-benchmark.js';
export * from './exploded-view.js';
export * from './mechanisms/index.js';
export * from './springs/index.js';
export * from './bearings/index.js';
