import {
  getPrecisionProfile,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '@sjcad/kernel';

export type { PrecisionProfile, PrecisionProfileId };

/** Supported watchmaking gear tooth profile standards. */
export type WatchGearProfileKind = 'epicycloidal-nihs-20-02' | 'involute';

/** Supported mechanical escapement architectures. */
export type EscapementKind = 'swiss-lever' | 'co-axial' | 'chronometer-detent';

/** Static package metadata for `@sjcad/horology`. */
export interface HorologyPackageMetadata {
  readonly name: '@sjcad/horology';
  readonly domain: 'horology';
  readonly version: '0.0.1';
  readonly defaultPrecisionProfile: PrecisionProfileId;
  readonly featureNamespace: 'horology';
  readonly minSupportedModuleMm: number;
  readonly capabilities: readonly string[];
}

export const HOROLOGY_PACKAGE_META: HorologyPackageMetadata = Object.freeze({
  name: '@sjcad/horology',
  domain: 'horology',
  version: '0.0.1',
  defaultPrecisionProfile: 'horology',
  featureNamespace: 'horology',
  minSupportedModuleMm: 0.05,
  capabilities: Object.freeze([
    'epicycloidal-gears',
    'involute-gears',
    'iso-286-fits',
    'tolerance-stackup',
    'escapements',
  ] as const),
});

/** Parametric watch gear specification in canonical millimeters. */
export interface WatchGearSpec {
  readonly profile: WatchGearProfileKind;
  readonly moduleMm: number;
  readonly toothCount: number;
  readonly faceWidthMm: number;
  readonly boreDiameterMm?: number;
}

/** ISO 286 hole/shaft fit specification in canonical millimeters. */
export interface Iso286FitSpec {
  readonly nominalDiameterMm: number;
  readonly holeZone: string;
  readonly shaftZone: string;
}

/** Tolerance stack-up summary in canonical millimeters (worst-case and RSS). */
export interface ToleranceStackSummary {
  readonly nominalMm: number;
  readonly worstCasePlusMm: number;
  readonly worstCaseMinusMm: number;
  readonly rssToleranceMm: number;
}

/** Resolve the canonical precision profile used for micron-scale watchmaking geometry. */
export function getHorologyPrecisionProfile(
  profileId: PrecisionProfileId = HOROLOGY_PACKAGE_META.defaultPrecisionProfile,
): PrecisionProfile {
  return getPrecisionProfile(profileId);
}

export * from './iso-286.js';
export * from './tolerance-stack.js';
export * from './involute-gear.js';
export * from './gears/watch-gear-profiles.js';
export * from './gears/watch-gear-builder.js';
export * from './gears/involute-gear-builder.js';
export * from './horology-parts/movement-parts.js';
export * from './horology-parts/watch-case-builder.js';
export * from './quality/vda4955-report.js';
export * from './jewels/jewel-bearings.js';
export * from './jewels/micro-fasteners.js';
export * from './jewels/horology-assembly-fits.js';
export * from './kinematics/gear-train-kinematics.js';
export * from './kinematics/escapements.js';
export * from './kinematics/perpetual-calendar.js';
export * from './kinematics/hg3-movement.js';
export * from './kinematics/external-movement-specimens.js';
export * from './pmi-tolerance-link.js';
export * from './chronometry/index.js';
export * from './sealing/index.js';
export * from './winding/index.js';
export * from './complications/index.js';
