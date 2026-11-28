import {
  getPrecisionProfile,
  type PrecisionProfile,
  type PrecisionProfileId,
} from '@sjcad/kernel';

export type { PrecisionProfile, PrecisionProfileId };

/** Supported CNC/plotter machining axis tiers. */
export type CamAxisTier = '2.5-axis' | '3-axis' | '4-axis-indexed' | '5-axis-simultaneous';

/** Supported CNC/laser/plotter post-processor controller dialects. */
export type PostProcessorDialect =
  | 'grbl'
  | 'linuxcnc'
  | 'mach4'
  | 'haas'
  | 'fanuc'
  | 'siemens'
  | 'heidenhain'
  | 'lightburn'
  | 'hpgl';

/** Static package metadata for `@sjcad/cam`. */
export interface CamPackageMetadata {
  readonly name: '@sjcad/cam';
  readonly domain: 'cam';
  readonly version: '0.0.1';
  readonly defaultPrecisionProfile: PrecisionProfileId;
  readonly featureNamespace: 'cam';
  readonly supportedAxisTiers: readonly CamAxisTier[];
  readonly postProcessorDialects: readonly PostProcessorDialect[];
}

export const CAM_PACKAGE_META: CamPackageMetadata = Object.freeze({
  name: '@sjcad/cam',
  domain: 'cam',
  version: '0.0.1',
  defaultPrecisionProfile: 'machining',
  featureNamespace: 'cam',
  supportedAxisTiers: Object.freeze([
    '2.5-axis',
    '3-axis',
    '4-axis-indexed',
    '5-axis-simultaneous',
  ] as const),
  postProcessorDialects: Object.freeze([
    'grbl',
    'linuxcnc',
    'mach4',
    'haas',
    'fanuc',
    'siemens',
    'heidenhain',
    'lightburn',
    'hpgl',
  ] as const),
});

/** Cutting tool geometry definition in canonical millimeters. */
export interface CamToolSpec {
  readonly toolNumber: number;
  readonly kind: 'flat-endmill' | 'ball-endmill' | 'bull-nose' | 'drill' | 'v-bit' | 'laser' | 'drag-knife';
  readonly diameterMm: number;
  readonly fluteLengthMm?: number;
}

/** High-level CAM machining operation contract. */
export interface CamOperationSpec {
  readonly id: string;
  readonly axisTier: CamAxisTier;
  readonly tool: CamToolSpec;
  readonly stepoverMm: number;
  readonly stepdownMm: number;
  readonly feedRateMmPerMin: number;
  readonly spindleRpm: number;
}

/** Resolve the canonical precision profile used for CAM toolpath chordal tolerances. */
export function getCamPrecisionProfile(
  profileId: PrecisionProfileId = CAM_PACKAGE_META.defaultPrecisionProfile,
): PrecisionProfile {
  return getPrecisionProfile(profileId);
}

export * from './library/tool-library.js';
export * from './ir/cam-ir.js';
export * from './toolpaths/milling-25d.js';
export * from './toolpaths/knife-cam-adapter.js';
export * from './toolpaths/drop-cutter-3axis.js';
export * from './sim/zmap-simulator.js';
