import type { ExternalMovementSpecimenDescriptor } from './external-movement-specimens.js';

export interface Hg3EnvelopeSpecs {
  readonly caliberName: string;
  readonly yardstickReference: string;
  readonly mainplateDiameterMm: number;
  readonly totalHeightMm: number;
  readonly mainplateThicknessMm: number;
  readonly bridgeThicknessMm: number;
  readonly bridgeBaseZMm: number;
  readonly jewelCount: number;
  readonly targetBeatRateVph: number;
  readonly mainspringTurns: number;
  readonly powerReserveHours: number;
}

/** Pure declarative external movement specimen descriptors (swapped by Vite knowledge-pack plugin). */
export const EXTERNAL_MOVEMENT_SPECIMENS_DATA: readonly ExternalMovementSpecimenDescriptor[] =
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
      cacheRelativePath: '.corpus-cache/openmovement-om10',
      licenseAckFilename: '.license-ack.json',
      pinnedRef: 'openmovement-om10-manual-local-v1',
      sha256Checksums: Object.freeze({
        'om10-assembly.step': 'PENDING_ONLINE_PIN',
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
      cacheRelativePath: '.corpus-cache/marco-lang-ml01',
      licenseAckFilename: '.license-ack.json',
      pinnedRef: 'marco-lang-ml01-manual-local-v1',
      sha256Checksums: Object.freeze({
        'ml01-assembly.stp': 'PENDING_ONLINE_PIN',
      }),
    }),
  ]);

/** Pure declarative HG-3 movement envelope yardstick specs (swapped by Vite knowledge-pack plugin). */
export const HG3_ENVELOPE_SPECS_DATA: Hg3EnvelopeSpecs = Object.freeze({
  caliberName: 'SJ-HG3-16.5L',
  yardstickReference: 'ETA 6497-1 envelope/part-count yardstick (clean-room original SJ Cad design)',
  mainplateDiameterMm: 36.6,
  totalHeightMm: 4.5,
  mainplateThicknessMm: 1.45,
  bridgeThicknessMm: 0.85,
  bridgeBaseZMm: 3.65,
  jewelCount: 17,
  targetBeatRateVph: 18000,
  mainspringTurns: 7,
  powerReserveHours: (7 * 80) / 12,
});
