import { describe, expect, it } from 'vitest';
import {
  buildBridgeportDroTable,
  createManufacturingSetupSheet,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  SETUP_SHEET_SCHEMA_VERSION,
  type DroHoleInput,
} from '../../src/3d/index.js';

describe('Companion Manufacturing Setup Sheet & Bridgeport Series I DRO Table (X-04, OR-04)', () => {
  const sampleHoles: readonly DroHoleInput[] = [
    {
      holeId: 'H4',
      worldPositionMm: [110, 60],
      diameterMm: 6.0,
      depthMm: 19.05,
      through: true,
      callout: 'Drill Ø5.8 mm + Ream Ø6.000 H7 (Dowel)',
      xcafFaceName: 'Face_Dowel_B',
    },
    {
      holeId: 'H2',
      worldPositionMm: [110, 20],
      diameterMm: 5.0,
      depthMm: 12.0,
      through: false,
      callout: 'Drill Ø4.2 mm + Tap M5x0.8',
      xcafFaceName: 'Face_Tap_M5_2',
    },
    {
      holeId: 'H3',
      worldPositionMm: [30, 60],
      diameterMm: 6.0,
      depthMm: 19.05,
      through: true,
      callout: 'Drill Ø5.8 mm + Ream Ø6.000 H7 (Dowel)',
      xcafFaceName: 'Face_Dowel_A',
    },
    {
      holeId: 'H1',
      worldPositionMm: [30, 20],
      diameterMm: 5.0,
      depthMm: 12.0,
      through: false,
      callout: 'Drill Ø4.2 mm + Tap M5x0.8',
      xcafFaceName: 'Face_Tap_M5_1',
    },
  ];

  it('builds a deterministic backlash-minimizing Bridgeport Series I DRO hole table relative to datum origin', () => {
    const datumOrigin = [10, 10, 0] as const;

    const table1 = buildBridgeportDroTable(sampleHoles, datumOrigin);
    // Reverse input order — output MUST remain 100% identical
    const table2 = buildBridgeportDroTable([...sampleHoles].reverse(), datumOrigin);

    expect(table1).toEqual(table2);
    expect(table1.machineClass).toContain('Bridgeport Series I');
    expect(table1.holes.map((h) => h.holeId)).toEqual(['H1', 'H2', 'H3', 'H4']);
    expect(table1.holes.map((h) => h.sequenceNumber)).toEqual([1, 2, 3, 4]);

    // Verify exact datum offset & mm -> inch conversion (25.4 mm/in)
    const h1 = table1.holes[0]!;
    expect(h1.xMm).toBe(20);
    expect(h1.yMm).toBe(10);
    expect(h1.xIn).toBeCloseTo(20 / 25.4, 4);
    expect(h1.yIn).toBeCloseTo(10 / 25.4, 4);
    expect(h1.through).toBe(false);

    const h4 = table1.holes[3]!;
    expect(h4.xMm).toBe(100);
    expect(h4.yMm).toBe(50);
    expect(h4.xIn).toBeCloseTo(100 / 25.4, 4);
    expect(h4.yIn).toBeCloseTo(50 / 25.4, 4);
    expect(h4.through).toBe(true);
    expect(table1.totalTableTravelMm).toBeGreaterThan(0);
  });

  it('emits deterministic JSON and printable Markdown for MG-3 manual knee-mill setup sheet with zero G-code', () => {
    const sheet = createManufacturingSetupSheet({
      documentTitle: 'MG-3 Knee-Mill Fixture Plate',
      partName: 'Bridgeport Sub-Plate 150x100',
      xcafBodyName: 'FixturePlate_MainBody',
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      rawStock: {
        materialGrade: '6061-T6 Aluminum Plate',
        stockForm: 'plate',
        widthMm: 152.4,
        depthMm: 101.6,
        heightMm: 19.05,
        stockAllowanceMm: 1.2,
      },
      datum: {
        wcsCode: 'MANUAL-DRO-ZERO',
        originMm: [10, 10, 0],
        description: 'Edge-find front-left corner of fixed vise jaw; touch off top face Z=0',
        xcafDatumFaceNames: ['Face_Datum_LeftX', 'Face_Datum_FrontY', 'Face_Datum_TopZ'],
      },
      criticalTolerances: [
        {
          id: 'TOL-01',
          xcafTargetName: 'Face_Dowel_A',
          featureDescription: 'Dowel locating bore A',
          nominalMm: 6.0,
          plusToleranceMm: 0.012,
          minusToleranceMm: 0,
          isoFitClass: 'H7',
          inspectionMethod: 'Go/No-Go pin gauge (6.000 / 6.012 mm)',
        },
      ],
      operations: [
        {
          stepNumber: 1,
          operationName: 'Spot drill all 4 hole locations',
          toolDescription: '90 deg Carbide Spot Drill',
          toolDiameterMm: 6.0,
          spindleRpm: 1800,
          coolant: 'mist',
          notes: 'Approach every DRO coordinate from -X/-Y moving +X/+Y',
        },
        {
          stepNumber: 2,
          operationName: 'Drill and tap M5 blind holes',
          toolDescription: '4.2 mm Jobber Drill + M5x0.8 Spiral-Point Tap',
          toolDiameterMm: 4.2,
          spindleRpm: 1500,
          coolant: 'mist',
          xcafTargetName: 'Face_Tap_M5_1',
        },
      ],
      manualDro: {
        holes: sampleHoles,
      },
      notes: ['Verify knee lock before reaming H7 dowel holes.'],
    });

    expect(sheet.schemaVersion).toBe(SETUP_SHEET_SCHEMA_VERSION);
    expect(sheet.precisionProfileId).toBe('machining');
    expect(sheet.brepToleranceMm).toBe(1e-3);

    const json1 = serializeSetupSheetJson(sheet);
    const json2 = serializeSetupSheetJson(sheet);
    expect(json1).toBe(json2);

    const md1 = renderSetupSheetMarkdown(sheet);
    const md2 = renderSetupSheetMarkdown(sheet);
    expect(md1).toBe(md2);

    // Printable Markdown contains key XCAF names, tolerances, and Bridgeport DRO table
    expect(md1).toContain('# Manufacturing Setup Sheet — Bridgeport Sub-Plate 150x100');
    expect(md1).toContain('`FixturePlate_MainBody`');
    expect(md1).toContain('`Face_Dowel_A`');
    expect(md1).toContain('Bridgeport Series I');
    expect(md1).toContain('| Seq | Hole ID | X (mm) | Y (mm) | X (in) | Y (in) |');
    expect(md1).toContain('| 1 | H1 | 20.000 | 10.000 |');
    expect(md1).toContain('THRU');
    expect(md1).toContain('BLIND');

    // Strictly NO CNC G-code tokens anywhere on a manual knee-mill DRO sheet
    const gcodeRe = /\bG(?:0?[0-3]|1[7-9]|2[01]|28|4[0-9]|5[3-9]|7[0-6]|8[0-9]|9[0-9])\b/;
    expect(gcodeRe.test(json1)).toBe(false);
    expect(gcodeRe.test(md1)).toBe(false);
  });

  it('rejects CNC G54 work offsets or G-code tokens when machineMode is manual-knee-mill-dro', () => {
    expect(() =>
      createManufacturingSetupSheet({
        documentTitle: 'Invalid Manual Sheet',
        partName: 'Plate',
        xcafBodyName: 'Body1',
        precisionProfileId: 'machining',
        machineMode: 'manual-knee-mill-dro',
        rawStock: {
          materialGrade: '1018 Steel',
          stockForm: 'plate',
          widthMm: 100,
          depthMm: 100,
          heightMm: 12,
        },
        datum: {
          wcsCode: 'G54',
          originMm: [0, 0, 0],
          description: 'Invalid G54 on manual mill',
          xcafDatumFaceNames: [],
        },
      }),
    ).toThrow(/MANUAL-DRO-ZERO/);

    expect(() =>
      createManufacturingSetupSheet({
        documentTitle: 'Invalid Manual Sheet 2',
        partName: 'Plate',
        xcafBodyName: 'Body1',
        precisionProfileId: 'machining',
        machineMode: 'manual-knee-mill-dro',
        rawStock: {
          materialGrade: '1018 Steel',
          stockForm: 'plate',
          widthMm: 100,
          depthMm: 100,
          heightMm: 12,
        },
        datum: {
          wcsCode: 'MANUAL-DRO-ZERO',
          originMm: [0, 0, 0],
          description: 'Front-left jaw corner',
          xcafDatumFaceNames: [],
        },
        operations: [
          {
            stepNumber: 1,
            operationName: 'Run G81 peck drill cycle',
            toolDescription: '5 mm drill',
          },
        ],
      }),
    ).toThrow(/G-code/);
  });

  it('supports CNC G54 setup sheets for horology micron-tolerance STEP AP242 handoffs', () => {
    const horologySheet = createManufacturingSetupSheet({
      documentTitle: 'HG-1 Watch Case Middle',
      partName: 'CaseMiddle_38mm',
      xcafBodyName: 'WatchCase_Middle',
      precisionProfileId: 'horology',
      machineMode: 'cnc-mill',
      rawStock: {
        materialGrade: '316L Stainless Bar',
        stockForm: 'round',
        widthMm: 42,
        depthMm: 42,
        heightMm: 12,
      },
      datum: {
        wcsCode: 'G54',
        originMm: [0, 0, 0],
        description: 'Center of movement bore, top bezel seating face Z=0',
        xcafDatumFaceNames: ['Face_BezelSeat', 'Face_MovementBore'],
      },
      criticalTolerances: [
        {
          id: 'H-TOL-1',
          xcafTargetName: 'Face_MovementBore',
          featureDescription: 'ETA 2824-2 casing bore',
          nominalMm: 25.6,
          plusToleranceMm: 0.005,
          minusToleranceMm: 0,
          isoFitClass: 'H6',
          inspectionMethod: 'Air gauge / bore micrometer',
        },
      ],
    });

    expect(horologySheet.brepToleranceMm).toBe(1e-4);
    expect(horologySheet.datum.wcsCode).toBe('G54');
    const md = renderSetupSheetMarkdown(horologySheet);
    expect(md).toContain('`G54`');
    expect(md).toContain('`horology`');
    expect(md).toContain('`Face_MovementBore`');
  });
});
