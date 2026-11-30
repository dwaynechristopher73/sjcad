import type { InvestmentFlaskSpec } from './setup-sheet.js';

export interface SetupSheetTemplateStrings {
  readonly defaultBridgeportClass: string;
  readonly defaultBacklashRule: string;
  readonly defaultDatumDescription: string;
  readonly manualControlModeLine: string;
  readonly hdrTitlePrefix: string;
  readonly tblFieldValue: readonly [string, string];
  readonly secRawStock: readonly [string, string, string, string];
  readonly secDatum: string;
  readonly secTolerances: readonly [string, string, string, string];
  readonly secOperations: readonly [string, string, string, string];
  readonly secDro: readonly [string, string, string, string];
  readonly secDroPasses: readonly [string, string, string, string];
  readonly secDroBcd: readonly [string, string, string, string];
  readonly secFlask: readonly [string, string, string, string];
  readonly secWarnings: string;
  readonly secNotes: string;
}

export const PERFORATED_INVESTMENT_FLASKS_DATA: readonly InvestmentFlaskSpec[] = Object.freeze([
  Object.freeze({
    id: 'flask-2.5x4',
    label: '2.5 × 4 in',
    innerDiameterMm: 63.5,
    heightMm: 101.6,
    referenceRadialMarginMm: 9.0,
    referenceBaseTopMarginMm: 26.6,
    maxSafePatternDiameterMm: 45.5,
    maxSafePatternHeightMm: 75.0,
    source: 'reference-default' as const,
  }),
  Object.freeze({
    id: 'flask-3x5',
    label: '3 × 5 in',
    innerDiameterMm: 76.2,
    heightMm: 127.0,
    referenceRadialMarginMm: 9.0,
    referenceBaseTopMarginMm: 27.0,
    maxSafePatternDiameterMm: 58.2,
    maxSafePatternHeightMm: 100.0,
    source: 'reference-default' as const,
  }),
  Object.freeze({
    id: 'flask-4x6',
    label: '4 × 6 in',
    innerDiameterMm: 101.6,
    heightMm: 152.4,
    referenceRadialMarginMm: 9.0,
    referenceBaseTopMarginMm: 27.4,
    maxSafePatternDiameterMm: 83.6,
    maxSafePatternHeightMm: 125.0,
    source: 'reference-default' as const,
  }),
]);

export const SETUP_SHEET_TEMPLATE_DATA: SetupSheetTemplateStrings = Object.freeze({
  defaultBridgeportClass: 'Bridgeport Series I (9 x 42 in table, 2/3-axis DRO)',
  defaultBacklashRule:
    'Approach every coordinate monotonically in +X and +Y to eliminate leadscrew backlash before locking table gibs.',
  defaultDatumDescription: 'Manual DRO Zero (X=0.000, Y=0.000, Z=0.000)',
  manualControlModeLine:
    '- **Control Mode:** Manual Knee Mill with Digital Readout (No CNC Program Output)',
  hdrTitlePrefix: '# Manufacturing Setup Sheet — ',
  tblFieldValue: Object.freeze(['| Field | Value |', '| :--- | :--- |'] as const),
  secRawStock: Object.freeze([
    '## Raw Stock & Material',
    '',
    '| Property | Specification |',
    '| :--- | :--- |',
  ] as const),
  secDatum: '## Datum & Work Coordinate Origin',
  secTolerances: Object.freeze([
    '## Critical Tolerances (XCAF Keyed)',
    '',
    '| ID | XCAF Target | Feature | Nominal (mm) | Tolerance (mm) | Fit | Inspection |',
    '| :--- | :--- | :--- | :---: | :---: | :---: | :--- |',
  ] as const),
  secOperations: Object.freeze([
    '## Tool & Operation Sequence',
    '',
    '| Step | Operation | Tool | Ø (mm) | RPM | Feed (mm/min) | Coolant | XCAF Target | Notes |',
    '| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |',
  ] as const),
  secDro: Object.freeze([
    '## Manual Knee-Mill DRO Hole-Coordinate Table',
    '',
    '| Seq | Hole ID | X (mm) | Y (mm) | X (in) | Y (in) | ΔX (mm) | ΔY (mm) | Ø (mm) | Depth (mm) | Type | Callout | XCAF Face |',
    '| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |',
  ] as const),
  secDroPasses: Object.freeze([
    '### R8 Collet Tool-Grouped Pass Schedule',
    '',
    '| Pass | Stage | Operation | Holes | Travel (mm) |',
    '| :---: | :--- | :--- | :--- | :---: |',
  ] as const),
  secDroBcd: Object.freeze([
    '### DRO Bolt-Circle (BCD / PCD) Summary',
    '',
    '| ID | Center (mm) | BCD Ø (mm) | Hole Ø (mm) | Count | Start/Step (°) | Holes |',
    '| :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
  ] as const),
  secFlask: Object.freeze([
    '## Investment Casting Perforated Flask Advisory (`reference-default`)',
    '',
    '| Flask | Fits | Radial Clr (mm) | Height Clr (mm) |',
    '| :--- | :---: | :---: | :---: |',
  ] as const),
  secWarnings: '## Envelope & Setup Warnings',
  secNotes: '## Shop Notes',
});
