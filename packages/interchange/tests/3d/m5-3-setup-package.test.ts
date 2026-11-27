import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  buildHoleFeature,
  createOcctWasmKernel,
  type BRepKernel,
  type HoleFeatureSpec,
  type ShapeId,
} from '@sjcad/kernel';
import { auditDxf } from '../../src/2d/dxf-exporter.js';
import { buildMachiningSetupPackage } from '../../src/3d/setup-package.js';
import {
  createManufacturingSetupSheet,
  findForbiddenCncCodeTokens,
  renderSetupSheetMarkdown,
} from '../../src/3d/setup-sheet.js';
import { auditStepSyntax } from '../../src/3d/step-roundtrip.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('M5.3 Bridgeport Series I DRO Upgrades & MG-3 MachiningSetupPackage (OR-04, OR-03, MG-3)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('builds complete MG-3 Bridgeport Knee-Mill Fixture Plate (10 holes incl. 4-hole bolt circle + Tap M6) into a deterministic MachiningSetupPackage with 0 CNC G/M-code tokens and 0 leaks', () => {
    // 180 x 120 x 19.05 mm 6061-T6 fixture plate on Bridgeport Series I
    const plateH = 19.05;
    let bodyId: ShapeId = kernel.createBox({
      width: 180,
      depth: 120,
      height: plateH,
      origin: [0, 0, 0],
    });

    // 10 realistic fixture holes:
    // - 4x M6x1 tapped holes on a Ø60 mm bolt circle centered at (90, 60) -> (120,60), (90,90), (60,60), (90,30)
    // - 2x M8 counterbored hold-down clamp holes at (25, 25) and (155, 95)
    // - 2x Ø6.0 mm H7 dowel reamed bores at (25, 95) and (155, 25)
    // - 2x M5x0.8 tapped accessory holes at (50, 20) and (130, 100)
    const holeFeatures: readonly {
      readonly holeId: string;
      readonly spec: HoleFeatureSpec;
      readonly resolvedDepthMm: number;
    }[] = [
      // 4-hole BCD Ø60 mm centered at (90, 60) — using explicit "Tap M6" callout (must NOT false-positive!)
      {
        holeId: 'BC-1',
        resolvedDepthMm: 14,
        spec: {
          kind: 'simple',
          origin: [120, 60, plateH],
          axis: [0, 0, -1],
          diameterMm: 5.0,
          depthMm: 14,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
      },
      {
        holeId: 'BC-2',
        resolvedDepthMm: 14,
        spec: {
          kind: 'simple',
          origin: [90, 90, plateH],
          axis: [0, 0, -1],
          diameterMm: 5.0,
          depthMm: 14,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
      },
      {
        holeId: 'BC-3',
        resolvedDepthMm: 14,
        spec: {
          kind: 'simple',
          origin: [60, 60, plateH],
          axis: [0, 0, -1],
          diameterMm: 5.0,
          depthMm: 14,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
      },
      {
        holeId: 'BC-4',
        resolvedDepthMm: 14,
        spec: {
          kind: 'simple',
          origin: [90, 30, plateH],
          axis: [0, 0, -1],
          diameterMm: 5.0,
          depthMm: 14,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
      },
      // 2x Counterbored through holes for SHCS M8
      {
        holeId: 'CB-1',
        resolvedDepthMm: plateH,
        spec: {
          kind: 'counterbore',
          origin: [25, 25, plateH],
          axis: [0, 0, -1],
          diameterMm: 8.5,
          through: true,
          counterbore: { diameterMm: 14.0, depthMm: 8.5 },
          notes: 'SHCS M8 hold-down clearance',
        },
      },
      {
        holeId: 'CB-2',
        resolvedDepthMm: plateH,
        spec: {
          kind: 'counterbore',
          origin: [155, 95, plateH],
          axis: [0, 0, -1],
          diameterMm: 8.5,
          through: true,
          counterbore: { diameterMm: 14.0, depthMm: 8.5 },
          notes: 'SHCS M8 hold-down clearance',
        },
      },
      // 2x Reamed Ø6.0 mm H7 dowel locating bores
      {
        holeId: 'DW-1',
        resolvedDepthMm: plateH,
        spec: {
          kind: 'simple',
          origin: [25, 95, plateH],
          axis: [0, 0, -1],
          diameterMm: 6.0,
          through: true,
          threadSpec: { mode: 'cosmetic', majorDiameterMm: 6.0, pitchMm: 1.0, calloutOverride: 'Drill Ø5.8 mm + Ream Ø6.000 H7' },
        },
      },
      {
        holeId: 'DW-2',
        resolvedDepthMm: plateH,
        spec: {
          kind: 'simple',
          origin: [155, 25, plateH],
          axis: [0, 0, -1],
          diameterMm: 6.0,
          through: true,
          threadSpec: { mode: 'cosmetic', majorDiameterMm: 6.0, pitchMm: 1.0, calloutOverride: 'Drill Ø5.8 mm + Ream Ø6.000 H7' },
        },
      },
      // 2x M5x0.8 tapped holes
      {
        holeId: 'TP-1',
        resolvedDepthMm: 12,
        spec: {
          kind: 'simple',
          origin: [50, 20, plateH],
          axis: [0, 0, -1],
          diameterMm: 4.2,
          depthMm: 12,
          threadSpec: { mode: 'cosmetic', designation: 'M5' },
        },
      },
      {
        holeId: 'TP-2',
        resolvedDepthMm: 12,
        spec: {
          kind: 'simple',
          origin: [130, 100, plateH],
          axis: [0, 0, -1],
          diameterMm: 4.2,
          depthMm: 12,
          threadSpec: { mode: 'cosmetic', designation: 'M5' },
        },
      },
    ];

    try {
      for (const hf of holeFeatures) {
        const next = buildHoleFeature(kernel, bodyId, hf.spec, 'machining');
        kernel.releaseShape(bodyId);
        bodyId = next.shapeId;
      }
      expect(kernel.isValidShape(bodyId)).toBe(true);

      const pkg1 = buildMachiningSetupPackage(kernel, {
        shapeId: bodyId,
        holeFeatures,
        stepSchema: 'AP242',
        includeCaxIfGvp: true,
        includeHlrDrawing: true,
        hlrOptions: {
          views: ['front', 'top', 'right', 'iso'],
          projectionConvention: 'third-angle',
        },
        setupSheetInput: {
          documentTitle: 'MG-3 Bridgeport Fixture Plate',
          partName: 'MG3 Knee Mill Fixture Plate',
          xcafBodyName: 'MG3_FixturePlate_Body',
          precisionProfileId: 'machining',
          machineMode: 'manual-knee-mill-dro',
          rawStock: {
            materialGrade: '6061-T6 Aluminum Plate',
            stockForm: 'plate',
            widthMm: 180,
            depthMm: 120,
            heightMm: plateH,
          },
          datum: {
            wcsCode: 'MANUAL-DRO-ZERO',
            originMm: [0, 0, 0],
            description: 'Edge-find front-left corner of fixed vise jaw; zero X/Y DRO and top Z=0',
            xcafDatumFaceNames: ['Face_LeftX', 'Face_FrontY', 'Face_TopZ'],
          },
          manualDro: {
            groupingMode: 'tool-grouped',
            holes: [],
          },
          notes: [
            'Use mist coolant during M5x0.8 and Tap M6 tapping and H7 reaming passes.',
          ],
        },
      });

      // K-08 determinism check
      const pkg2 = buildMachiningSetupPackage(kernel, {
        shapeId: bodyId,
        holeFeatures,
        stepSchema: 'AP242',
        includeCaxIfGvp: true,
        includeHlrDrawing: true,
        hlrOptions: {
          views: ['front', 'top', 'right', 'iso'],
          projectionConvention: 'third-angle',
        },
        setupSheetInput: {
          documentTitle: 'MG-3 Bridgeport Fixture Plate',
          partName: 'MG3 Knee Mill Fixture Plate',
          xcafBodyName: 'MG3_FixturePlate_Body',
          precisionProfileId: 'machining',
          machineMode: 'manual-knee-mill-dro',
          rawStock: {
            materialGrade: '6061-T6 Aluminum Plate',
            stockForm: 'plate',
            widthMm: 180,
            depthMm: 120,
            heightMm: plateH,
          },
          datum: {
            wcsCode: 'MANUAL-DRO-ZERO',
            originMm: [0, 0, 0],
            description: 'Edge-find front-left corner of fixed vise jaw; zero X/Y DRO and top Z=0',
            xcafDatumFaceNames: ['Face_LeftX', 'Face_FrontY', 'Face_TopZ'],
          },
          manualDro: {
            groupingMode: 'tool-grouped',
            holes: [],
          },
          notes: [
            'Use mist coolant during M5x0.8 and Tap M6 tapping and H7 reaming passes.',
          ],
        },
      });

      expect(pkg1.setupSheetJson).toBe(pkg2.setupSheetJson);
      expect(pkg1.setupSheetMarkdown).toBe(pkg2.setupSheetMarkdown);
      expect(pkg1.hlrDxf).toBe(pkg2.hlrDxf);
      expect(pkg1.hlrSvg).toBe(pkg2.hlrSvg);

      // 1. AP242 STEP + CAx-IF GVP <= 1e-6
      const stepAudit = auditStepSyntax(pkg1.stepText, 'AP242');
      expect(stepAudit.valid, stepAudit.errors.join('; ')).toBe(true);
      expect(stepAudit.hasMillimeterLengthUnit).toBe(true);
      expect(pkg1.caxIfConsistency?.passed).toBe(true);
      expect(pkg1.caxIfConsistency!.maxRelativeError).toBeLessThanOrEqual(1e-6);

      // 2. Bridgeport DRO sheet: 10 holes, tool-grouped passes, ABS & INC columns, BCD Ø60 mm detected!
      const dro = pkg1.setupSheet.manualDroSection!;
      expect(dro.holes.length).toBe(10);
      expect(dro.groupingMode).toBe('tool-grouped');
      expect(dro.toolPasses.length).toBeGreaterThanOrEqual(5);
      expect(dro.toolPasses[0]!.stage).toBe('spot');
      expect(dro.toolPasses[0]!.holeIds.length).toBe(10);

      // Verify INC step deltas telescope exactly to each ABS coordinate
      let sumDx = 0;
      let sumDy = 0;
      for (const h of dro.holes) {
        sumDx += h.dxMm;
        sumDy += h.dyMm;
        expect(sumDx).toBeCloseTo(h.xMm, 3);
        expect(sumDy).toBeCloseTo(h.yMm, 3);
        expect(h.dxIn).toBeCloseTo(h.dxMm / 25.4, 3);
        expect(h.dyIn).toBeCloseTo(h.dyMm / 25.4, 3);
      }

      // Automatic Bolt-Circle (BCD Ø60 mm centered at (90, 60), 4 holes, 90° step)
      expect(dro.boltCircles.length).toBe(1);
      const bcd = dro.boltCircles[0]!;
      expect(bcd.centerXMm).toBeCloseTo(90, 3);
      expect(bcd.centerYMm).toBeCloseTo(60, 3);
      expect(bcd.boltCircleDiameterMm).toBeCloseTo(60, 3);
      expect(bcd.holeCount).toBe(4);
      expect(bcd.stepAngleDeg).toBeCloseTo(90, 2);

      // Zero CNC G-code or M-code tokens anywhere in JSON or Markdown while Tap M6 & M5x0.8 are preserved!
      expect(pkg1.setupSheetMarkdown).toContain('Tap M6');
      expect(pkg1.setupSheetMarkdown).toContain('M5x0.8');
      expect(pkg1.setupSheetMarkdown).toContain('DRO Bolt-Circle (BCD / PCD) Summary');
      expect(pkg1.setupSheetMarkdown).toContain('R8 Collet Tool-Grouped Pass Schedule');
      expect(findForbiddenCncCodeTokens(pkg1.setupSheetJson)).toEqual([]);
      expect(findForbiddenCncCodeTokens(pkg1.setupSheetMarkdown)).toEqual([]);

      // 3. Valid 1:1 HLR DXF & SVG
      expect(pkg1.hlrDxf).not.toBeNull();
      expect(pkg1.hlrSvg).not.toBeNull();
      const dxfAudit = auditDxf(pkg1.hlrDxf!);
      expect(dxfAudit.ok, dxfAudit.errors.join('; ')).toBe(true);
      expect(pkg1.hlrSvg!).toContain('THIRD ANGLE');
    } finally {
      kernel.releaseShape(bodyId);
    }

    assertZeroLeaks(kernel);
  }, 30_000);

  it('rejects CNC G54/M03/M06 codes in DRO mode while allowing Tap M6 / M5x0.8 / SHCS M8, flags Bridgeport > 305 mm Y-travel, and emits casting-pattern flask advisories', () => {
    // Safe CNC token filter checks
    expect(findForbiddenCncCodeTokens('Drill Ø5.0 mm + Tap M6')).toEqual([]);
    expect(findForbiddenCncCodeTokens('Drill Ø4.2 mm + Tap M5x0.8 + SHCS M8')).toEqual([]);
    expect(findForbiddenCncCodeTokens('G54 work offset')).toEqual(['G54']);
    expect(findForbiddenCncCodeTokens('M03 S1200 spindle CW')).toEqual(['M03']);
    expect(findForbiddenCncCodeTokens('M06 T2 tool change')).toEqual(['M06']);
    expect(findForbiddenCncCodeTokens('M3 S1500 start spindle')).toEqual(['M3']);

    // Injecting M03 or M06 into manual-knee-mill-dro sheet MUST throw!
    for (const badText of ['Run M03 S1200', 'Execute M06 tool change', 'Set G54 datum']) {
      expect(() =>
        createManufacturingSetupSheet({
          documentTitle: 'Bad Manual DRO',
          partName: 'Plate',
          xcafBodyName: 'Body',
          precisionProfileId: 'machining',
          machineMode: 'manual-knee-mill-dro',
          rawStock: { materialGrade: '1018', stockForm: 'plate', widthMm: 100, depthMm: 100, heightMm: 10 },
          datum: { wcsCode: 'MANUAL-DRO-ZERO', originMm: [0, 0, 0], description: 'Corner', xcafDatumFaceNames: [] },
          operations: [{ stepNumber: 1, operationName: badText, toolDescription: 'Spot drill' }],
        }),
      ).toThrow(/CNC G-code\/M-code/);
    }

    // Bridgeport Y-travel overflow (> 305 mm / 12 in) emits explicit warning
    const oversized = createManufacturingSetupSheet({
      documentTitle: 'Oversized Plate',
      partName: 'Long Y Plate',
      xcafBodyName: 'PlateBody',
      precisionProfileId: 'machining',
      machineMode: 'manual-knee-mill-dro',
      rawStock: { materialGrade: '6061-T6', stockForm: 'plate', widthMm: 200, depthMm: 350, heightMm: 19 },
      datum: { wcsCode: 'MANUAL-DRO-ZERO', originMm: [0, 0, 0], description: 'Front-left', xcafDatumFaceNames: [] },
      manualDro: {
        holes: [
          { holeId: 'H1', worldPositionMm: [20, 10], diameterMm: 5, depthMm: 10, through: true, callout: 'Drill Ø5.0 mm + Tap M6' },
          { holeId: 'H2', worldPositionMm: [20, 330], diameterMm: 5, depthMm: 10, through: true, callout: 'Drill Ø5.0 mm + Tap M6' },
        ],
      },
    });
    expect(oversized.warnings.some((w) => w.includes('305 mm'))).toBe(true);
    expect(oversized.manualDroSection!.travelWarnings.length).toBeGreaterThanOrEqual(2);
    expect(renderSetupSheetMarkdown(oversized)).toContain('Envelope & Setup Warnings');

    // Casting-pattern perforated flask fit advisory (OR-03)
    const watchCaseCasting = createManufacturingSetupSheet({
      documentTitle: 'HG-1 Watch Case Casting Pattern',
      partName: 'WatchCase_40mm',
      xcafBodyName: 'CaseBody',
      precisionProfileId: 'horology',
      machineMode: 'casting-pattern',
      rawStock: { materialGrade: 'C83600 Red Brass', stockForm: 'casting-blank', widthMm: 38, depthMm: 38, heightMm: 12 },
      datum: { wcsCode: 'MANUAL-DRO-ZERO', originMm: [0, 0, 0], description: 'Sprue base', xcafDatumFaceNames: [] },
    });
    expect(watchCaseCasting.castingFlaskAdvisory).not.toBeNull();
    expect(watchCaseCasting.castingFlaskAdvisory!.source).toBe('reference-default');
    // hypot(38, 38) = 53.74 mm > 45.5 (2.5x4) and <= 58.2 (3x5) -> recommends 3 x 5 in flask!
    expect(watchCaseCasting.castingFlaskAdvisory!.recommendedFlaskId).toBe('flask-3x5');
    expect(watchCaseCasting.castingFlaskAdvisory!.warning).toBeNull();
    expect(renderSetupSheetMarkdown(watchCaseCasting)).toContain('3 × 5 in');

    // Oversized casting pattern (> 4x6 in flask) emits warning
    const hugeCasting = createManufacturingSetupSheet({
      documentTitle: 'Oversized Casting',
      partName: 'BigBracket',
      xcafBodyName: 'BigBody',
      precisionProfileId: 'machining',
      machineMode: 'casting-pattern',
      rawStock: { materialGrade: 'C65500 Silicon Bronze', stockForm: 'casting-blank', widthMm: 80, depthMm: 80, heightMm: 30 },
      datum: { wcsCode: 'MANUAL-DRO-ZERO', originMm: [0, 0, 0], description: 'Base', xcafDatumFaceNames: [] },
    });
    expect(hugeCasting.castingFlaskAdvisory!.recommendedFlaskId).toBeNull();
    expect(hugeCasting.warnings.some((w) => w.includes('4 × 6 in'))).toBe(true);
  });
});
