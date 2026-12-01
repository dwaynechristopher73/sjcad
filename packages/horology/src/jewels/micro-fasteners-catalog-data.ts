import type {
  IsoMiniatureScrewDesignation,
  IsoMiniatureScrewEnvelope,
  WatchScrewDesignation,
  WatchScrewEnvelope,
} from './micro-fasteners.js';

export type RawScrewRow<T extends string> = readonly [
  designation: T,
  majorDiameterMm: number,
  pitchMm: number,
  headDiameterMm: number,
  headHeightMm: number,
  slotWidthMm: number,
  slotDepthMm: number,
  tapDrillMm: number,
  clearanceHoleMm: number,
  counterboreDiameterMm: number,
];

export const WATCH_SCREW_CITATION_DATA =
  'Nominal watch-screw envelope pending owner NIHS 06-10 purchase (OWNER-INPUTS.md §4)';
export const ISO_MINI_CITATION_DATA =
  'Nominal ISO miniature metric screw envelope (public geometry only; zero licensed tolerance text per OWNER-INPUTS.md §4)';

export const WATCH_SCREW_ROWS_DATA: readonly RawScrewRow<WatchScrewDesignation>[] = Object.freeze([
  ['S0.3', 0.30, 0.08, 0.60, 0.20, 0.08, 0.08, 0.22, 0.34, 0.70],
  ['S0.4', 0.40, 0.10, 0.80, 0.25, 0.10, 0.10, 0.30, 0.45, 0.90],
  ['S0.5', 0.50, 0.125, 0.95, 0.30, 0.12, 0.12, 0.38, 0.55, 1.05],
  ['S0.6', 0.60, 0.15, 1.15, 0.35, 0.15, 0.14, 0.45, 0.66, 1.25],
  ['S0.7', 0.70, 0.175, 1.30, 0.40, 0.17, 0.16, 0.53, 0.77, 1.45],
  ['S0.8', 0.80, 0.20, 1.50, 0.45, 0.20, 0.18, 0.60, 0.88, 1.65],
  ['S0.9', 0.90, 0.225, 1.65, 0.50, 0.22, 0.20, 0.68, 0.99, 1.80],
  ['S1.0', 1.00, 0.25, 1.80, 0.55, 0.25, 0.22, 0.75, 1.10, 2.00],
  ['S1.2', 1.20, 0.25, 2.15, 0.65, 0.30, 0.26, 0.95, 1.32, 2.35],
  ['S1.4', 1.40, 0.30, 2.50, 0.75, 0.35, 0.30, 1.10, 1.54, 2.75],
  ['S1.6', 1.60, 0.35, 2.80, 0.85, 0.40, 0.34, 1.25, 1.76, 3.05],
  ['S1.8', 1.80, 0.35, 3.10, 0.95, 0.45, 0.38, 1.45, 1.98, 3.40],
  ['S2.0', 2.00, 0.40, 3.40, 1.05, 0.50, 0.42, 1.60, 2.20, 3.75],
] as const);

export const ISO_MINI_ROWS_DATA: readonly RawScrewRow<IsoMiniatureScrewDesignation>[] =
  Object.freeze([
    ['M0.6', 0.60, 0.15, 1.10, 0.40, 0.15, 0.16, 0.45, 0.68, 1.25],
    ['M0.8', 0.80, 0.20, 1.45, 0.55, 0.20, 0.22, 0.60, 0.90, 1.65],
    ['M1.0', 1.00, 0.25, 1.80, 0.70, 0.25, 0.28, 0.75, 1.12, 2.05],
    ['M1.2', 1.20, 0.25, 2.15, 0.80, 0.30, 0.32, 0.95, 1.34, 2.40],
    ['M1.4', 1.40, 0.30, 2.50, 0.95, 0.35, 0.38, 1.10, 1.56, 2.80],
    ['M1.6', 1.60, 0.35, 2.90, 1.10, 0.40, 0.44, 1.25, 1.80, 3.25],
    ['M2.0', 2.00, 0.40, 3.60, 1.40, 0.50, 0.56, 1.60, 2.20, 4.00],
  ] as const);

function buildEnvelopeMap<T extends string>(
  rows: readonly RawScrewRow<T>[],
  citationNote: string,
): Readonly<Record<T, WatchScrewEnvelope | IsoMiniatureScrewEnvelope>> {
  const out = {} as Record<T, WatchScrewEnvelope | IsoMiniatureScrewEnvelope>;
  for (const row of rows) {
    const [
      designation,
      majorDiameterMm,
      pitchMm,
      headDiameterMm,
      headHeightMm,
      slotWidthMm,
      slotDepthMm,
      tapDrillMm,
      clearanceHoleMm,
      counterboreDiameterMm,
    ] = row;
    out[designation] = Object.freeze({
      designation,
      majorDiameterMm,
      pitchMm,
      headDiameterMm,
      headHeightMm,
      slotWidthMm,
      slotDepthMm,
      tapDrillMm,
      clearanceHoleMm,
      counterboreDiameterMm,
      sourceTag: 'reference-default' as const,
      citationNote,
    }) as WatchScrewEnvelope | IsoMiniatureScrewEnvelope;
  }
  return Object.freeze(out);
}

export const WATCH_SCREW_ENVELOPES_DATA: Readonly<
  Record<WatchScrewDesignation, WatchScrewEnvelope>
> = buildEnvelopeMap(WATCH_SCREW_ROWS_DATA, WATCH_SCREW_CITATION_DATA) as Readonly<
  Record<WatchScrewDesignation, WatchScrewEnvelope>
>;

export const ISO_MINIATURE_SCREW_ENVELOPES_DATA: Readonly<
  Record<IsoMiniatureScrewDesignation, IsoMiniatureScrewEnvelope>
> = buildEnvelopeMap(ISO_MINI_ROWS_DATA, ISO_MINI_CITATION_DATA) as Readonly<
  Record<IsoMiniatureScrewDesignation, IsoMiniatureScrewEnvelope>
>;
