import { describe, expect, it } from 'vitest';
import type { XcafImportedDatum, XcafImportedGeomTolerance } from '@sjcad/kernel';
import type { GdtDatumFeatureSpec, GdtFeatureControlFrameSpec } from '../../src/2d/technical-drawing-gdt.js';
import {
  auditStepAp242SemanticPmiText,
  compareStepAp242PmiRoundTrip,
  convertDrawingGdtToStepPmi,
  GDT_TO_XCAF_TOLERANCE_KIND,
  normalizeStepAp242PmiPayload,
  STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM,
  STEP_AP242_TOLERANCE_ENTITY_KEYWORDS,
  XCAF_TO_GDT_CHARACTERISTIC,
  type StepAp242PmiPayload,
} from '../../src/3d/step-ap242-pmi.js';

function buildCompleteSamplePayload(): StepAp242PmiPayload {
  return {
    partName: 'MachinedPlate',
    precisionProfile: 'machining',
    datums: [
      { label: 'C', description: 'Tertiary left face', identification: 'C', faceIndex: 2 },
      { label: 'A', description: 'Primary bottom face', identification: 'A', faceIndex: 0 },
      { label: 'B', description: 'Secondary front face', identification: 'B', faceIndex: 1 },
    ],
    frames: [
      {
        id: 'F7_TOTAL_RUNOUT',
        characteristic: 'total-runout',
        toleranceMm: 0.02,
        datums: [{ label: 'A', modifier: 'RFS' }],
        faceIndex: 5,
      },
      {
        id: 'F1_FLAT',
        characteristic: 'flatness',
        toleranceMm: 0.01,
        diameterZone: false,
        modifier: 'RFS',
        faceIndex: 0,
      },
      {
        id: 'F2_PERP',
        characteristic: 'perpendicularity',
        toleranceMm: 0.025,
        datums: [{ label: 'A' }],
        faceIndex: 1,
      },
      {
        id: 'F3_PAR',
        characteristic: 'parallelism',
        toleranceMm: 0.02,
        modifier: 'LMC',
        datums: [{ label: 'A', modifier: 'RFS' }],
        faceIndex: 3,
      },
      {
        id: 'F4_POS',
        characteristic: 'position',
        toleranceMm: 0.05,
        diameterZone: true,
        modifier: 'MMC',
        datums: [
          { label: 'A', modifier: 'RFS' },
          { label: 'B', modifier: 'MMC' },
          { label: 'C', modifier: 'RFS' },
        ],
        faceIndex: 5,
      },
      {
        id: 'F5_CONC',
        characteristic: 'concentricity',
        toleranceMm: 0.0001,
        datums: [{ label: 'A', modifier: 'RFS' }],
        faceIndex: 5,
      },
      {
        id: 'F6_CIRC_RUNOUT',
        characteristic: 'circular-runout',
        toleranceMm: 0.015,
        datums: [{ label: 'A', modifier: 'RFS' }],
        faceIndex: 5,
      },
    ],
  };
}

/** Realistic multi-line OCCT V8.0.2 Part 21 AP242 STEP excerpt matching Stage 0B Spike A verbatim. */
function buildSyntheticAp242StepWithPmi(overrides?: {
  readonly schema?: string;
  readonly timestamp?: string;
  readonly extraDataLines?: readonly string[];
  readonly dropLinesContaining?: string;
}): string {
  const schema =
    overrides?.schema ??
    "AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF { 1 0 10303 442 1 1 4 }";
  const timestamp = overrides?.timestamp ?? '1970-01-01T00:00:00';
  const dataLines = [
    '/* OCCT V8.0.2 AP242 PMI block; comment with ; inside */',
    "#10 = PRODUCT('Machined''Plate','MachinedPlate','',(#12));",
    "#351 = DATUM_FEATURE('','',#4,.T.);",
    "#353 = DATUM('','',#4,.F.,'A');",
    "#355 = DATUM_FEATURE('','',#4,.T.);",
    "#357 = DATUM('B','',#4,.F.,'');",
    "#358 = DATUM('','',#4,.F.,'C');",
    "#363 = FLATNESS_TOLERANCE('','',#359,#361);",
    "#365 = DATUM_REFERENCE_COMPARTMENT('','',#4,.F.,#357,(SIMPLE_DATUM_REFERENCE_MODIFIER(.MAXIMUM_MATERIAL_REQUIREMENT.)));",
    "#366 = DATUM_SYSTEM('','',#4,.F.,(#364,#365));",
    '#371 = ( GEOMETRIC_TOLERANCE(\'\',\'\',#367,#369)\n' +
      'GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#366))\n' +
      'GEOMETRIC_TOLERANCE_WITH_MODIFIERS((.MAXIMUM_MATERIAL_REQUIREMENT.))\n' +
      'POSITION_TOLERANCE() );',
    "#372 = TOLERANCE_ZONE_FORM('cylindrical or circular');",
    "#373 = TOLERANCE_ZONE('','',#4,.F.,(#371),#372);",
    '#385 = ( GEOMETRIC_TOLERANCE(\'\',\'\',#381,#383)\n' +
      'GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#380))\n' +
      'GEOMETRIC_TOLERANCE_WITH_MODIFIERS((.LEAST_MATERIAL_REQUIREMENT.))\n' +
      'PARALLELISM_TOLERANCE() );',
    "#390 = ( GEOMETRIC_TOLERANCE('','',#386,#388) GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#389)) PERPENDICULARITY_TOLERANCE() );",
    "#395 = ( GEOMETRIC_TOLERANCE('','',#391,#393) GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#394)) CONCENTRICITY_TOLERANCE() );",
    "#400 = ( GEOMETRIC_TOLERANCE('','',#396,#398) GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#399)) CIRCULAR_RUNOUT_TOLERANCE() );",
    "#405 = ( GEOMETRIC_TOLERANCE('','',#401,#403) GEOMETRIC_TOLERANCE_WITH_DATUM_REFERENCE((#404)) TOTAL_RUNOUT_TOLERANCE() );",
    "#410 = PROPERTY_DEFINITION('geometric validation property','CAx-IF GVP v4.6',#4);",
    ...(overrides?.extraDataLines ?? []),
  ].filter((line) =>
    overrides?.dropLinesContaining === undefined
      ? true
      : !line.includes(overrides.dropLinesContaining),
  );

  return [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('SJ Cad STEP AP242 PMI'),'2;1');",
    `FILE_NAME('plate.step','${timestamp}',(''),(''),'Open CASCADE STEP translator','Open CASCADE','');`,
    `FILE_SCHEMA(('${schema}'));`,
    'ENDSEC;',
    'DATA;',
    ...dataLines,
    'ENDSEC;',
    'END-ISO-10303-21;',
  ].join('\r\n');
}

describe('STEP AP242 Semantic PMI Pure-TS Codec, Auditor & Round-Trip Comparator (X-04 / EQ-INT-014)', () => {
  it('maintains exact bidirectional mapping across all 7 ISO 1101 / OCCT characteristics and default tolerance constant', () => {
    expect(STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM).toBe(1e-6);
    const entries = Object.entries(GDT_TO_XCAF_TOLERANCE_KIND);
    expect(entries).toHaveLength(7);
    for (const [gdtId, xcafKind] of entries) {
      expect(XCAF_TO_GDT_CHARACTERISTIC[xcafKind]).toBe(gdtId);
      expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS[gdtId as keyof typeof GDT_TO_XCAF_TOLERANCE_KIND]).toMatch(
        /_TOLERANCE$/,
      );
    }
    expect(GDT_TO_XCAF_TOLERANCE_KIND['circular-runout']).toBe('circularRunout');
    expect(GDT_TO_XCAF_TOLERANCE_KIND['total-runout']).toBe('totalRunout');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS.flatness).toBe('FLATNESS_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS.perpendicularity).toBe('PERPENDICULARITY_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS.parallelism).toBe('PARALLELISM_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS.concentricity).toBe('CONCENTRICITY_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS.position).toBe('POSITION_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS['circular-runout']).toBe('CIRCULAR_RUNOUT_TOLERANCE');
    expect(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS['total-runout']).toBe('TOTAL_RUNOUT_TOLERANCE');
  });

  it('converts Wave 19 2D drawing GD&T specs into validated, deduplicated, deterministically ordered 3D PMI payloads', () => {
    const drawingDatums: readonly GdtDatumFeatureSpec[] = [
      { id: 'd_b', label: 'B', viewId: 'front', anchorModelMm: [0, 0], stemDirection: [0, -1] },
      { id: 'd_a1', label: 'A', viewId: 'front', anchorModelMm: [10, 0], stemDirection: [0, -1] },
      { id: 'd_a2', label: 'A', viewId: 'top', anchorModelMm: [10, 10], stemDirection: [1, 0] },
    ];
    const drawingFrames: readonly GdtFeatureControlFrameSpec[] = [
      {
        id: 'FCF_2',
        viewId: 'top',
        characteristic: 'position',
        toleranceMm: 0.05,
        diameterZone: true,
        modifier: 'MMC',
        datums: [
          { label: 'A', modifier: 'RFS' },
          { label: 'B', modifier: 'MMC' },
        ],
        anchorModelMm: [20, 20],
      },
      {
        id: 'FCF_1',
        viewId: 'front',
        characteristic: 'flatness',
        toleranceMm: 0.01,
        anchorModelMm: [5, 0],
      },
    ];

    const payload = convertDrawingGdtToStepPmi('  BridgePlate  ', 'horology', drawingDatums, drawingFrames, {
      datumFaceIndexByLabel: { A: 0, B: 3 },
      frameFaceIndexById: { FCF_1: 0, FCF_2: 6 },
    });

    expect(payload.partName).toBe('BridgePlate');
    expect(payload.precisionProfile).toBe('horology');
    expect(payload.datums).toEqual([
      { label: 'A', description: 'Datum A', identification: 'A', faceIndex: 0 },
      { label: 'B', description: 'Datum B', identification: 'B', faceIndex: 3 },
    ]);
    expect(payload.frames.map((f) => f.id)).toEqual(['FCF_1', 'FCF_2']);
    expect(payload.frames[0]?.faceIndex).toBe(0);
    expect(payload.frames[1]).toEqual({
      id: 'FCF_2',
      characteristic: 'position',
      toleranceMm: 0.05,
      diameterZone: true,
      modifier: 'MMC',
      datums: [
        { label: 'A', modifier: 'RFS' },
        { label: 'B', modifier: 'MMC' },
      ],
      faceIndex: 6,
    });

    // Without faceMap, faceIndex fields remain cleanly omitted
    const noMap = convertDrawingGdtToStepPmi('PlainPlate', 'leather', drawingDatums, drawingFrames);
    expect(noMap.datums[0]?.faceIndex).toBeUndefined();
    expect(noMap.frames[0]?.faceIndex).toBeUndefined();

    // Negative controls on convertDrawingGdtToStepPmi
    expect(() => convertDrawingGdtToStepPmi('   ', 'machining', drawingDatums, drawingFrames)).toThrow(
      RangeError,
    );
    expect(() =>
      convertDrawingGdtToStepPmi('Plate', 'invalid' as unknown as 'machining', drawingDatums, drawingFrames),
    ).toThrow(RangeError);
    expect(() =>
      convertDrawingGdtToStepPmi('Plate', 'machining', drawingDatums, drawingFrames, {
        datumFaceIndexByLabel: { A: -1 },
      }),
    ).toThrow(RangeError);
    expect(() =>
      convertDrawingGdtToStepPmi('Plate', 'machining', drawingDatums, drawingFrames, {
        frameFaceIndexById: { FCF_1: 1.5 },
      }),
    ).toThrow(RangeError);
  });

  it('normalizes PMI payloads deterministically regardless of input order and defaults concentricity Ø & RFS', () => {
    const unordered = buildCompleteSamplePayload();
    const reversed: StepAp242PmiPayload = {
      ...unordered,
      partName: '  MachinedPlate  ',
      datums: [...unordered.datums].reverse(),
      frames: [...unordered.frames].reverse(),
    };

    const normA = normalizeStepAp242PmiPayload(unordered);
    const normB = normalizeStepAp242PmiPayload(reversed);

    expect(normA).toEqual(normB);
    expect(normA.partName).toBe('MachinedPlate');
    expect(normA.datums.map((d) => d.name)).toEqual(['A', 'B', 'C']);
    expect(normA.datums.map((d) => d.faceIndex)).toEqual([0, 1, 2]);
    expect(normA.geomTolerances.map((t) => t.name)).toEqual([
      'F1_FLAT',
      'F2_PERP',
      'F3_PAR',
      'F4_POS',
      'F5_CONC',
      'F6_CIRC_RUNOUT',
      'F7_TOTAL_RUNOUT',
    ]);
    expect(normA.geomTolerances[0]?.faceIndex).toBe(0);
    expect(normA.geomTolerances[3]?.faceIndex).toBe(5);

    // Concentricity defaults diameterZone to true even when omitted
    const conc = normA.geomTolerances.find((t) => t.name === 'F5_CONC')!;
    expect(conc.kind).toBe('concentricity');
    expect(conc.diameterZone).toBe(true);
    expect(conc.modifier).toBe('RFS');
    expect(conc.valueMm).toBe(0.0001);

    // Position preserves exact [A:RFS, B:MMC, C:RFS] precedence and modifiers
    const pos = normA.geomTolerances.find((t) => t.name === 'F4_POS')!;
    expect(pos.diameterZone).toBe(true);
    expect(pos.modifier).toBe('MMC');
    expect(pos.datumNames).toEqual(['A', 'B', 'C']);
    expect(pos.datumRefs).toEqual([
      { name: 'A', modifier: 'RFS' },
      { name: 'B', modifier: 'MMC' },
      { name: 'C', modifier: 'RFS' },
    ]);

    // Datum defaults description to '' and identification to label when omitted; faceIndex omitted
    const minimal = normalizeStepAp242PmiPayload({
      partName: 'Minimal',
      precisionProfile: 'leather',
      datums: [{ label: 'A' }],
      frames: [{ id: ' F0 ', characteristic: 'flatness', toleranceMm: 0.05 }],
    });
    expect(minimal.datums).toEqual([{ name: 'A', description: '', identification: 'A' }]);
    expect('faceIndex' in minimal.datums[0]!).toBe(false);
    expect(minimal.geomTolerances[0]).toEqual({
      kind: 'flatness',
      valueMm: 0.05,
      name: 'F0',
      diameterZone: false,
      modifier: 'RFS',
      datumNames: [],
      datumRefs: [],
    });
    expect('faceIndex' in minimal.geomTolerances[0]!).toBe(false);
  });

  it('rejects every illegal ISO 1101 / ASME Y14.5 GD&T grammar trap with RangeError', () => {
    const validBase: StepAp242PmiPayload = {
      partName: 'TrapPart',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }, { label: 'B' }],
      frames: [],
    };

    // Empty partName & invalid precision profile
    expect(() => normalizeStepAp242PmiPayload({ ...validBase, partName: '' })).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        precisionProfile: 'aerospace' as unknown as 'machining',
      }),
    ).toThrow(RangeError);

    // Forbidden datum letters I, O, Q & duplicates & invalid faceIndex
    for (const forbidden of ['I', 'O', 'Q', 'a', 'AA', '']) {
      expect(() =>
        normalizeStepAp242PmiPayload({ ...validBase, datums: [{ label: forbidden }] }),
      ).toThrow(RangeError);
    }
    expect(() =>
      normalizeStepAp242PmiPayload({ ...validBase, datums: [{ label: 'A' }, { label: 'A' }] }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({ ...validBase, datums: [{ label: 'A', faceIndex: -1 }] }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({ ...validBase, datums: [{ label: 'A', faceIndex: 0.5 }] }),
    ).toThrow(RangeError);

    // Empty/duplicate frame ID & invalid frame faceIndex
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: '  ', characteristic: 'flatness', toleranceMm: 0.01 }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [
          { id: 'DUP', characteristic: 'flatness', toleranceMm: 0.01 },
          { id: 'DUP', characteristic: 'flatness', toleranceMm: 0.02 },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'BAD_FACE', characteristic: 'flatness', toleranceMm: 0.01, faceIndex: -2 }],
      }),
    ).toThrow(RangeError);

    // Flatness traps: forbids datum, forbids Ø, forbids MMC/LMC
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'F1', characteristic: 'flatness', toleranceMm: 0.01, datums: [{ label: 'A' }] }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'F2', characteristic: 'flatness', toleranceMm: 0.01, diameterZone: true }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'F3', characteristic: 'flatness', toleranceMm: 0.01, modifier: 'MMC' }],
      }),
    ).toThrow(RangeError);

    // Runout traps: forbids MMC and LMC
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [
          {
            id: 'R1',
            characteristic: 'circular-runout',
            toleranceMm: 0.01,
            modifier: 'MMC',
            datums: [{ label: 'A' }],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [
          {
            id: 'R2',
            characteristic: 'total-runout',
            toleranceMm: 0.01,
            modifier: 'LMC',
            datums: [{ label: 'A' }],
          },
        ],
      }),
    ).toThrow(RangeError);

    // Concentricity requires Ø; unknown datum D; duplicate datum ref [A, A]; <= 0 or NaN tolerance
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [
          {
            id: 'C1',
            characteristic: 'concentricity',
            toleranceMm: 0.002,
            diameterZone: false,
            datums: [{ label: 'A' }],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'P1', characteristic: 'position', toleranceMm: 0.05, datums: [{ label: 'D' }] }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [
          {
            id: 'P2',
            characteristic: 'position',
            toleranceMm: 0.05,
            datums: [{ label: 'A' }, { label: 'A' }],
          },
        ],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'Z1', characteristic: 'flatness', toleranceMm: 0 }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'Z2', characteristic: 'flatness', toleranceMm: -0.01 }],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeStepAp242PmiPayload({
        ...validBase,
        frames: [{ id: 'Z3', characteristic: 'flatness', toleranceMm: Number.NaN }],
      }),
    ).toThrow(RangeError);
  });

  it('audits multi-line OCCT V8.0.2 Part 21 STEP AP242 semantic PMI text and flags missing entities, duplicates, or wall-clock timestamps', () => {
    const payload = buildCompleteSamplePayload();
    const validStep = buildSyntheticAp242StepWithPmi();
    const audit = auditStepAp242SemanticPmiText(validStep, payload);

    expect(audit.valid).toBe(true);
    expect(audit.errors).toEqual([]);
    expect(audit.isAp242Schema).toBe(true);
    expect(audit.datumEntityCount).toBe(3);
    expect(audit.datumLetters).toEqual(['A', 'B', 'C']);
    expect(audit.toleranceEntityCount).toBe(7);
    expect(audit.detectedToleranceKeywords).toEqual([
      'CIRCULAR_RUNOUT_TOLERANCE',
      'CONCENTRICITY_TOLERANCE',
      'FLATNESS_TOLERANCE',
      'PARALLELISM_TOLERANCE',
      'PERPENDICULARITY_TOLERANCE',
      'POSITION_TOLERANCE',
      'TOTAL_RUNOUT_TOLERANCE',
    ]);
    expect(audit.hasMmcModifierEntity).toBe(true);
    expect(audit.hasLmcModifierEntity).toBe(true);
    expect(audit.hasDiameterZoneEntity).toBe(true);
    expect(audit.hasCaxIfValidationProperties).toBe(true);
    expect(audit.hasWallClockTimestamp).toBe(false);

    // Empty STEP fails cleanly with all default flags false/empty
    const emptyAudit = auditStepAp242SemanticPmiText('   ');
    expect(emptyAudit).toEqual({
      valid: false,
      isAp242Schema: false,
      datumEntityCount: 0,
      datumLetters: [],
      toleranceEntityCount: 0,
      detectedToleranceKeywords: [],
      hasMmcModifierEntity: false,
      hasLmcModifierEntity: false,
      hasDiameterZoneEntity: false,
      hasCaxIfValidationProperties: false,
      hasWallClockTimestamp: false,
      errors: ['STEP document is empty'],
    });

    // Comments containing fake DATUM/semicolons and strings containing semicolons/escaped quotes must not confuse parser
    const commentAndStringStep = [
      'ISO-10303-21;',
      'HEADER;',
      "FILE_NAME('a.step','1970-01-01T00:00:00',(''),(''),'','','');",
      "FILE_SCHEMA(('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING_MIM_LF'));",
      'ENDSEC;',
      'DATA;',
      "/* #999 = DATUM('','',#1,.F.,'Z'); */",
      "#10 = PRODUCT('semi;colon''quoted','x','',(#1));",
      "#20 = DATUM('','',#4,.F.,'A');",
      "#21 = DATUM('','',#4,.F.,'INVALID');",
      "#22 = DATUM('B''','desc,with,comma',#4,.F.,'');",
      "#30 = FLATNESS_TOLERANCE('','',#1,#2);",
      'ENDSEC;',
      'END-ISO-10303-21;',
    ].join('\n');
    const commentAudit = auditStepAp242SemanticPmiText(commentAndStringStep, {
      partName: 'PlainRfs',
      precisionProfile: 'machining',
      datums: [{ label: 'A' }],
      frames: [{ id: 'FL', characteristic: 'flatness', toleranceMm: 0.01 }],
    });
    expect(commentAudit.valid).toBe(true);
    expect(commentAudit.datumEntityCount).toBe(3);
    expect(commentAudit.datumLetters).toEqual(['A']);
    expect(commentAudit.toleranceEntityCount).toBe(1);
    expect(commentAudit.hasMmcModifierEntity).toBe(false);
    expect(commentAudit.hasLmcModifierEntity).toBe(false);
    expect(commentAudit.hasDiameterZoneEntity).toBe(false);
    expect(commentAudit.hasCaxIfValidationProperties).toBe(false);
    expect(commentAudit.hasWallClockTimestamp).toBe(false);

    // Missing HEADER section fails AP242 schema check cleanly
    const noHeaderAudit = auditStepAp242SemanticPmiText(
      "DATA;\n#1 = DATUM('','',#2,.F.,'A');\nENDSEC;",
    );
    expect(noHeaderAudit.valid).toBe(false);
    expect(noHeaderAudit.isAp242Schema).toBe(false);
    expect(noHeaderAudit.datumLetters).toEqual(['A']);

    // Frame-level MMC / LMC / concentricity Ø checks fail when respective tokens are stripped
    const noFrameMmc = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'MAXIMUM_MATERIAL_REQUIREMENT' }),
      {
        partName: 'FrameMmcOnly',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          {
            id: 'FM',
            characteristic: 'perpendicularity',
            toleranceMm: 0.02,
            modifier: 'MMC',
            datums: [{ label: 'A', modifier: 'RFS' }],
          },
        ],
      },
    );
    expect(noFrameMmc.valid).toBe(false);
    expect(noFrameMmc.errors.some((e) => e.includes('MAXIMUM_MATERIAL_REQUIREMENT'))).toBe(true);

    const noFrameLmc = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'LEAST_MATERIAL_REQUIREMENT' }),
      {
        partName: 'FrameLmcOnly',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          {
            id: 'FL',
            characteristic: 'perpendicularity',
            toleranceMm: 0.02,
            modifier: 'LMC',
            datums: [{ label: 'A', modifier: 'RFS' }],
          },
        ],
      },
    );
    expect(noFrameLmc.valid).toBe(false);
    expect(noFrameLmc.errors.some((e) => e.includes('LEAST_MATERIAL_REQUIREMENT'))).toBe(true);

    const noConcZone = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'TOLERANCE_ZONE_FORM' }),
      {
        partName: 'ConcOnly',
        precisionProfile: 'horology',
        datums: [{ label: 'A' }],
        frames: [
          {
            id: 'CC',
            characteristic: 'concentricity',
            toleranceMm: 0.001,
            datums: [{ label: 'A' }],
          },
        ],
      },
    );
    expect(noConcZone.valid).toBe(false);
    expect(noConcZone.errors.some((e) => e.includes('TOLERANCE_ZONE_FORM'))).toBe(true);

    // Non-AP242 schema fails
    const ap214Audit = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ schema: 'AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }' }),
    );
    expect(ap214Audit.valid).toBe(false);
    expect(ap214Audit.isAp242Schema).toBe(false);

    // Uncanonicalized wall-clock timestamp fails
    const clockAudit = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ timestamp: '2026-12-08T11:22:33' }),
    );
    expect(clockAudit.valid).toBe(false);
    expect(clockAudit.hasWallClockTimestamp).toBe(true);
    expect(clockAudit.errors.some((e) => e.includes('2026-12-08T11:22:33'))).toBe(true);

    // Missing DATA section & missing DATA ENDSEC fail
    expect(auditStepAp242SemanticPmiText('ISO-10303-21;\nHEADER;\nFILE_SCHEMA((\'AP242_MANAGED_MODEL_BASED_3D_ENGINEERING\'));\nENDSEC;\nEND-ISO-10303-21;').valid).toBe(false);
    expect(auditStepAp242SemanticPmiText('ISO-10303-21;\nHEADER;\nFILE_SCHEMA((\'AP242_MANAGED_MODEL_BASED_3D_ENGINEERING\'));\nENDSEC;\nDATA;\n#1 = DATUM(\'\',\'\',#2,.F.,\'A\');').valid).toBe(false);

    // Duplicate #entity ID fails
    const dupAudit = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ extraDataLines: ["#353 = CARTESIAN_POINT('',(0.,0.,0.));"] }),
      payload,
    );
    expect(dupAudit.valid).toBe(false);
    expect(dupAudit.errors.some((e) => e.includes('#353'))).toBe(true);

    // Stripped DATUM 'C' fails expected check
    const noDatumC = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: "'C'" }),
      payload,
    );
    expect(noDatumC.valid).toBe(false);
    expect(noDatumC.errors.some((e) => e.includes("'C'"))).toBe(true);

    // Missing tolerance entity keyword fails
    const noConc = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'CONCENTRICITY_TOLERANCE' }),
      payload,
    );
    expect(noConc.valid).toBe(false);
    expect(noConc.errors.some((e) => e.includes('CONCENTRICITY_TOLERANCE'))).toBe(true);

    // Missing MMC modifier fails (including when MMC is only on a datum ref!)
    const noMmc = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'MAXIMUM_MATERIAL_REQUIREMENT' }),
      {
        partName: 'DatumMmcOnly',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          {
            id: 'P1',
            characteristic: 'perpendicularity',
            toleranceMm: 0.02,
            datums: [{ label: 'A', modifier: 'MMC' }],
          },
        ],
      },
    );
    expect(noMmc.valid).toBe(false);
    expect(noMmc.errors.some((e) => e.includes('MAXIMUM_MATERIAL_REQUIREMENT'))).toBe(true);

    // Missing LMC modifier fails (including when LMC is only on a datum ref!)
    const noLmc = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'LEAST_MATERIAL_REQUIREMENT' }),
      {
        partName: 'DatumLmcOnly',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          {
            id: 'P2',
            characteristic: 'perpendicularity',
            toleranceMm: 0.02,
            datums: [{ label: 'A', modifier: 'LMC' }],
          },
        ],
      },
    );
    expect(noLmc.valid).toBe(false);
    expect(noLmc.errors.some((e) => e.includes('LEAST_MATERIAL_REQUIREMENT'))).toBe(true);

    // Missing cylindrical Ø zone fails
    const noZone = auditStepAp242SemanticPmiText(
      buildSyntheticAp242StepWithPmi({ dropLinesContaining: 'TOLERANCE_ZONE_FORM' }),
      payload,
    );
    expect(noZone.valid).toBe(false);
    expect(noZone.errors.some((e) => e.includes('TOLERANCE_ZONE_FORM'))).toBe(true);
  });

  it('compares round-tripped PMI by semantic signature (ignoring OCCT empty names) and catches drift, modifier, zone, or datum-order traps', () => {
    const expected: StepAp242PmiPayload = {
      partName: 'DualFcfBlock',
      precisionProfile: 'horology',
      datums: [{ label: 'A' }, { label: 'B' }],
      frames: [
        {
          id: 'FCF_AB',
          characteristic: 'position',
          toleranceMm: 0.05,
          diameterZone: true,
          modifier: 'MMC',
          datums: [
            { label: 'A', modifier: 'RFS' },
            { label: 'B', modifier: 'MMC' },
          ],
        },
        {
          id: 'FCF_BA',
          characteristic: 'perpendicularity',
          toleranceMm: 0.0001,
          diameterZone: false,
          modifier: 'LMC',
          datums: [
            { label: 'B', modifier: 'LMC' },
            { label: 'A', modifier: 'MMC' },
          ],
        },
        {
          id: 'FCF_FLAT',
          characteristic: 'flatness',
          toleranceMm: 0.002,
          diameterZone: false,
          modifier: 'RFS',
        },
      ],
    };

    const importedDatums: readonly XcafImportedDatum[] = [
      { name: 'A', description: '', identification: 'A' },
      { name: 'B', description: '', identification: 'B' },
    ];

    // Reversed order + empty OCCT names ('') + tiny 1e-7 mm numeric drift <= 1e-6 mm -> PASS
    const goodImported: readonly XcafImportedGeomTolerance[] = [
      {
        kind: 'flatness',
        valueMm: 0.002 + 1e-7,
        name: '',
        diameterZone: false,
        modifier: 'RFS',
        datumNames: [],
        datumRefs: [],
      },
      {
        kind: 'perpendicularity',
        valueMm: 0.0001,
        name: '',
        diameterZone: false,
        modifier: 'LMC',
        datumNames: ['B', 'A'],
        datumRefs: [
          { name: 'B', modifier: 'LMC' },
          { name: 'A', modifier: 'MMC' },
        ],
      },
      {
        kind: 'position',
        valueMm: 0.05 - 5e-8,
        name: '',
        diameterZone: true,
        modifier: 'MMC',
        datumNames: ['A', 'B'],
        datumRefs: [
          { name: 'A', modifier: 'RFS' },
          { name: 'B', modifier: 'MMC' },
        ],
      },
    ];

    const passDiff = compareStepAp242PmiRoundTrip(expected, importedDatums, goodImported);
    expect(passDiff.passed).toBe(true);
    expect(passDiff.expectedFrameCount).toBe(3);
    expect(passDiff.importedFrameCount).toBe(3);
    expect(passDiff.missingDatums).toEqual([]);
    expect(passDiff.mismatches).toEqual([]);
    expect(passDiff.maxToleranceValueErrorMm).toBeCloseTo(1e-7, 12);

    // Exact boundary 0 mm passes when exact, 1e-6 mm passes, 2e-6 mm fails
    const exactZeroPass = compareStepAp242PmiRoundTrip(
      {
        partName: 'ZeroBound',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          { id: 'F1', characteristic: 'perpendicularity', toleranceMm: 0.01, datums: [{ label: 'A' }] },
          { id: 'F2', characteristic: 'perpendicularity', toleranceMm: 0.05, datums: [{ label: 'A' }] },
        ],
      },
      [{ name: ' A ', description: '', identification: 'A' }],
      [
        { kind: 'perpendicularity', valueMm: 0.05, name: '', datumNames: [' A '] },
        { kind: 'perpendicularity', valueMm: 0.01, name: '', datumNames: ['A'] },
      ],
      0,
    );
    expect(exactZeroPass.passed).toBe(true);
    expect(exactZeroPass.maxToleranceValueErrorMm).toBe(0);

    // Same-signature duplicate frames with one missing must NOT reuse the same imported index
    const reuseTrap = compareStepAp242PmiRoundTrip(
      {
        partName: 'ReuseTrap',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          { id: 'F1', characteristic: 'perpendicularity', toleranceMm: 0.01, datums: [{ label: 'A' }] },
          { id: 'F2', characteristic: 'perpendicularity', toleranceMm: 0.01, datums: [{ label: 'A' }] },
        ],
      },
      [{ name: 'A', description: '', identification: 'A' }],
      [{ kind: 'perpendicularity', valueMm: 0.01, name: '', datumNames: ['A'] }],
      1e-6,
    );
    expect(reuseTrap.passed).toBe(false);
    expect(reuseTrap.mismatches.some((m) => m.includes('F2'))).toBe(true);

    // Max error tracks the largest error across frames (first frame has 5e-7, second has 0)
    const maxErrTrack = compareStepAp242PmiRoundTrip(
      {
        partName: 'MaxErrTrack',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [
          { id: 'F1', characteristic: 'flatness', toleranceMm: 0.01 },
          { id: 'F2', characteristic: 'perpendicularity', toleranceMm: 0.02, datums: [{ label: 'A' }] },
        ],
      },
      [{ name: 'A', description: '', identification: 'A' }],
      [
        { kind: 'flatness', valueMm: 0.01 + 5e-7, name: '', datumNames: [] },
        { kind: 'perpendicularity', valueMm: 0.02, name: '', datumNames: ['A'] },
      ],
      1e-6,
    );
    expect(maxErrTrack.passed).toBe(true);
    expect(maxErrTrack.maxToleranceValueErrorMm).toBeCloseTo(5e-7, 12);

    // Wrong datum reference length ([A] vs [A, B]) MUST fail!
    const wrongDatumLenFail = compareStepAp242PmiRoundTrip(expected, importedDatums, [
      goodImported[0]!,
      goodImported[1]!,
      {
        ...goodImported[2]!,
        datumNames: ['A'],
        datumRefs: [{ name: 'A', modifier: 'RFS' }],
      },
    ]);
    expect(wrongDatumLenFail.passed).toBe(false);

    // Exact boundary 1e-6 mm passes, 2e-6 mm fails
    const boundaryPass = compareStepAp242PmiRoundTrip(
      {
        partName: 'Boundary',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [{ id: 'F', characteristic: 'perpendicularity', toleranceMm: 0.01, datums: [{ label: 'A' }] }],
      },
      [{ name: 'A', description: '', identification: 'A' }],
      [{ kind: 'perpendicularity', valueMm: 0.01 + 1e-6, name: '', datumNames: ['A'] }],
      1e-6,
    );
    expect(boundaryPass.passed).toBe(true);

    const driftFail = compareStepAp242PmiRoundTrip(
      {
        partName: 'Drift',
        precisionProfile: 'machining',
        datums: [{ label: 'A' }],
        frames: [{ id: 'F', characteristic: 'perpendicularity', toleranceMm: 0.01, datums: [{ label: 'A' }] }],
      },
      [{ name: 'A', description: '', identification: 'A' }],
      [{ kind: 'perpendicularity', valueMm: 0.01 + 2e-6, name: '', datumNames: ['A'] }],
      1e-6,
    );
    expect(driftFail.passed).toBe(false);
    expect(driftFail.maxToleranceValueErrorMm).toBeCloseTo(2e-6, 12);
    expect(driftFail.mismatches[0]).toMatch(/value drift/i);

    // Reordered datums [B, A] instead of [A, B] MUST fail!
    const reorderedFail = compareStepAp242PmiRoundTrip(expected, importedDatums, [
      goodImported[0]!,
      goodImported[1]!,
      {
        ...goodImported[2]!,
        datumNames: ['B', 'A'],
        datumRefs: [
          { name: 'B', modifier: 'MMC' },
          { name: 'A', modifier: 'RFS' },
        ],
      },
    ]);
    expect(reorderedFail.passed).toBe(false);
    expect(reorderedFail.mismatches.some((m) => m.includes('FCF_AB'))).toBe(true);

    // Wrong per-datum modifier MUST fail!
    const wrongDatumModFail = compareStepAp242PmiRoundTrip(expected, importedDatums, [
      goodImported[0]!,
      goodImported[1]!,
      {
        ...goodImported[2]!,
        datumRefs: [
          { name: 'A', modifier: 'RFS' },
          { name: 'B', modifier: 'RFS' },
        ],
      },
    ]);
    expect(wrongDatumModFail.passed).toBe(false);

    // Wrong tolerance modifier (RFS instead of MMC) MUST fail!
    const wrongTolModFail = compareStepAp242PmiRoundTrip(expected, importedDatums, [
      goodImported[0]!,
      goodImported[1]!,
      { ...goodImported[2]!, modifier: 'RFS' },
    ]);
    expect(wrongTolModFail.passed).toBe(false);

    // Wrong diameterZone (false instead of true) MUST fail!
    const wrongZoneFail = compareStepAp242PmiRoundTrip(expected, importedDatums, [
      goodImported[0]!,
      goodImported[1]!,
      { ...goodImported[2]!, diameterZone: false },
    ]);
    expect(wrongZoneFail.passed).toBe(false);

    // Missing datum 'B' MUST fail!
    const missingDatumFail = compareStepAp242PmiRoundTrip(
      expected,
      [{ name: 'A', description: '', identification: 'A' }],
      goodImported,
    );
    expect(missingDatumFail.passed).toBe(false);
    expect(missingDatumFail.missingDatums).toEqual(['B']);

    // Count mismatch MUST fail!
    const countFail = compareStepAp242PmiRoundTrip(expected, importedDatums, goodImported.slice(0, 2));
    expect(countFail.passed).toBe(false);
    expect(countFail.importedFrameCount).toBe(2);

    // Invalid maxTolValueErrorMm throws RangeError
    expect(() => compareStepAp242PmiRoundTrip(expected, importedDatums, goodImported, -1e-6)).toThrow(
      RangeError,
    );
    expect(() =>
      compareStepAp242PmiRoundTrip(expected, importedDatums, goodImported, Number.NaN),
    ).toThrow(RangeError);
  });
});
