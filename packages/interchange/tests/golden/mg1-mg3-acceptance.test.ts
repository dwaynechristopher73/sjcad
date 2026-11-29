/**
 * Wave 10 Track B — Unified `MG-1` (Sheet-Metal Hopper) & `MG-3` (Bridgeport DRO Fixture Plate)
 * Golden Acceptance Suite (`track-b-golden-projects-core.md` §5, `A6` §4 & §5.2).
 *
 * - `MG-1`: Sheet-metal hopper with default K-factor AND calibrated `kFactorOverride`:
 *   - `U-07` bend allowance, bend deduction, and developed flat length vs closed form `<= 1e-6 mm`
 *   - `kFactorOverride` shifts flat length by exact closed-form `2 * theta * (K_cal - K_def) * t`
 *   - `X-06` `auditDxf` 0 errors on AC1015 DXF; 1:1 SVG semantic layers; `K-08` byte determinism; `P-13 = 0`.
 * - `MG-3`: Blank `DocumentSession` (`box` + `hole` features within Bridgeport `762 × 305 × 406 mm` travel)
 *   -> `buildMachiningSetupPackage` (`manual-knee-mill-dro`):
 *   - AP242 STEP (`auditStepSyntax` + CAx-IF GVP `<= 1e-6`), 1:1 HLR SVG/DXF, DRO Markdown & JSON
 *   - Hole coordinate parity `<= 1e-5 mm` vs model & B-Rep cylinder axes, bolt circle detected, 0 travel warnings
 *   - Strictly 0 `G0`/`G1`/`M3` (and all CNC G/M-code) tokens in MD and JSON (`findForbiddenCncCodeTokens` + regex)
 *   - `K-08` determinism, `P-13 = 0`.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  buildSheetMetalPart,
  computeBendParameters,
  createOcctWasmKernel,
  DocumentSession,
  SHEET_METAL_MATERIAL_PRESETS,
  type BRepKernel,
  type FaceDescriptor,
  type FeatureId,
  type ShapeId,
  type SheetMetalPartSpec,
  type TopoFaceSelector,
} from '@sjcad/kernel';
import {
  auditDxf,
  exportSheetMetalFlatPatternDxf,
  exportSheetMetalFlatPatternSvg,
  sheetMetalFlatPatternToExport2D,
} from '../../src/2d/index.js';
import {
  auditStepSyntax,
  BRIDGEPORT_SERIES_I_TRAVEL_MM,
  buildMachiningSetupPackage,
  findForbiddenCncCodeTokens,
  type DroHoleInput,
} from '../../src/3d/index.js';

const TEST_TIMEOUT_MS = 60_000;
const DEG = Math.PI / 180;

/** Strict regex guarding against accidental CNC motion/spindle codes (`G0`/`G1`/`M3`/`M06`/etc.) in manual DRO output. */
const FORBIDDEN_CNC_REGEX = /\b(?:G0?[0-3]|G1[7-9]|G2[018]|G4[0-9]|G5[3-9]|G8[0-9]|M0?[3-5]|M06|M0?[89]|M30)\b/;

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function makeMg1HopperSpec(kFactorOverride?: number): SheetMetalPartSpec {
  const bendAngleRad = 70 * DEG;
  const makeFlange = (id: string, parentEdgeIndex: number) => ({
    id,
    parentFlangeId: 'base',
    parentEdgeIndex,
    lengthMm: 60.0,
    bendAngleRad,
    direction: 'up' as const,
    positionMode: 'material_inside' as const,
    startMiterAngleRad: 0.18,
    endMiterAngleRad: 0.18,
    ...(kFactorOverride !== undefined ? { kFactorOverride } : {}),
  });

  return {
    id: kFactorOverride !== undefined ? 'mg1-hopper-calibrated' : 'mg1-hopper-default',
    name: 'MG-1 Sheet Metal Hopper',
    precisionProfile: 'machining',
    bendRule: {
      thicknessMm: 2.0,
      defaultInsideRadiusMm: 2.0,
      mode: 'k_factor',
      materialPresetId: 'mild_steel_crs',
      kFactor: SHEET_METAL_MATERIAL_PRESETS.mild_steel_crs.defaultKFactor, // 0.40
      reliefKind: 'rectangular',
    },
    basePolygon: [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    edgeFlanges: [
      makeFlange('wall-s', 0),
      makeFlange('wall-e', 1),
      makeFlange('wall-n', 2),
      makeFlange('wall-w', 3),
    ],
    cutouts: [
      { id: 'bolt-s1', targetFlangeId: 'wall-s', shape: { kind: 'circle', center: [25, 30], radiusMm: 4.5 } },
      { id: 'bolt-s2', targetFlangeId: 'wall-s', shape: { kind: 'circle', center: [70, 30], radiusMm: 4.5 } },
      { id: 'bolt-n1', targetFlangeId: 'wall-n', shape: { kind: 'circle', center: [25, 30], radiusMm: 4.5 } },
      { id: 'bolt-n2', targetFlangeId: 'wall-n', shape: { kind: 'circle', center: [70, 30], radiusMm: 4.5 } },
    ],
    cornerRelief: { kind: 'circular', sizeMm: 4.0 },
  };
}

describe('MG-1 & MG-3 Golden Acceptance — Calibrated Sheet-Metal Hopper & Bridgeport DRO Fixture Plate (Wave 10 Track B)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  // -------------------------------------------------------------------------
  // MG-1: Sheet-Metal Hopper with default K-factor AND calibrated kFactorOverride
  // -------------------------------------------------------------------------
  it(
    'MG-1: hopper flat-pattern DXF/SVG achieves U-07 <= 1e-6 mm closed-form parity for default K=0.40 and calibrated kFactorOverride=0.44, X-06 0 DXF errors, K-08 determinism, and P-13 = 0',
    () => {
      const t = 2.0;
      const ri = 2.0;
      const theta = 70 * DEG;
      const baseSpan = 100.0;
      const flangeLen = 60.0;
      const kDefault = 0.4;
      const kCalibrated = 0.44; // ShopCalibrationProfileV1 Test 5 press-brake coupon override

      const defaultHopper = buildSheetMetalPart(kernel, makeMg1HopperSpec());
      const calibratedHopper = buildSheetMetalPart(kernel, makeMg1HopperSpec(kCalibrated));

      try {
        expect(kernel.isValidShape(defaultHopper.bentSolidId)).toBe(true);
        expect(kernel.isValidShape(calibratedHopper.bentSolidId)).toBe(true);

        const cases = [
          { label: 'default K=0.40', hopper: defaultHopper, k: kDefault },
          { label: 'calibrated kFactorOverride=0.44', hopper: calibratedHopper, k: kCalibrated },
        ] as const;

        const dxfOutputs: string[] = [];
        const svgOutputs: string[] = [];

        for (const c of cases) {
          const fp = c.hopper.flatPattern;

          // Closed-form U-07 bend math
          const expectedBa = theta * (ri + c.k * t);
          const expectedOssb = Math.tan(0.5 * theta) * (ri + t);
          const expectedBd = 2 * expectedOssb - expectedBa;
          const expectedFlatSpan = baseSpan + 2 * flangeLen - 2 * expectedBd;

          const kernelBend = computeBendParameters({
            thicknessMm: t,
            insideRadiusMm: ri,
            bendAngleRad: theta,
            mode: 'k_factor',
            kFactor: c.k,
          });
          expect(Math.abs(kernelBend.bendAllowanceMm - expectedBa)).toBeLessThanOrEqual(1e-12);
          expect(Math.abs(kernelBend.bendDeductionMm - expectedBd)).toBeLessThanOrEqual(1e-12);

          // Verify every bend line against closed-form U-07 <= 1e-6 mm
          expect(fp.bendLines.length).toBe(4);
          for (const bl of fp.bendLines) {
            expect(Math.abs(bl.kFactor - c.k)).toBeLessThanOrEqual(1e-12);
            expect(Math.abs(bl.bendAllowanceMm - expectedBa)).toBeLessThanOrEqual(1e-6);
            expect(Math.abs(bl.bendDeductionMm - expectedBd)).toBeLessThanOrEqual(1e-6);
            expect(Math.abs(bl.ossbMm - expectedOssb)).toBeLessThanOrEqual(1e-6);
          }

          // Developed overall X and Y spans match closed form within <= 1e-6 mm
          expect(Math.abs(fp.totalFlatLengthXMm - expectedFlatSpan), c.label).toBeLessThanOrEqual(1e-6);
          expect(Math.abs(fp.totalFlatWidthYMm - expectedFlatSpan), c.label).toBeLessThanOrEqual(1e-6);
          expect(fp.holeContours.length).toBe(4);

          // Export 2D IR layers & annotations
          const doc = sheetMetalFlatPatternToExport2D(fp);
          expect(doc.layers.map((l) => l.operation)).toEqual(['cut', 'crease', 'construction']);
          expect(doc.annotations?.length).toBe(4);

          // X-06 AC1015 DXF audit (0 errors) + K-08 byte-identical across repeated exports
          const dxfA = exportSheetMetalFlatPatternDxf(fp);
          const dxfB = exportSheetMetalFlatPatternDxf(fp);
          expect(dxfA.content).toBe(dxfB.content);
          const audit = auditDxf(dxfA.content);
          expect(audit.ok, `${c.label}: ${audit.errors.join('; ')}`).toBe(true);
          expect(audit.errors).toEqual([]);
          expect(audit.insunits).toBe(4); // millimeters
          expect(audit.measurement).toBe(1); // metric
          dxfOutputs.push(dxfA.content);

          // 1:1 mm SVG export + K-08 byte-identical
          const svgA = exportSheetMetalFlatPatternSvg(fp);
          const svgB = exportSheetMetalFlatPatternSvg(fp);
          expect(svgA.content).toBe(svgB.content);
          expect(svgA.content).toContain('data-operation="cut"');
          expect(svgA.content).toContain('data-operation="crease"');
          expect(svgA.content).toContain('data-operation="construction"');
          svgOutputs.push(svgA.content);
        }

        // Verify calibrated kFactorOverride actually changes flat length by exact closed-form delta:
        // ΔL = 2 * ΔBA = 2 * theta * (K_cal - K_def) * t
        const expectedDeltaMm = 2 * theta * (kCalibrated - kDefault) * t;
        expect(expectedDeltaMm).toBeGreaterThan(0.15); // ~0.1955 mm physical shift
        const actualDeltaX =
          calibratedHopper.flatPattern.totalFlatLengthXMm - defaultHopper.flatPattern.totalFlatLengthXMm;
        const actualDeltaY =
          calibratedHopper.flatPattern.totalFlatWidthYMm - defaultHopper.flatPattern.totalFlatWidthYMm;
        expect(Math.abs(actualDeltaX - expectedDeltaMm)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(actualDeltaY - expectedDeltaMm)).toBeLessThanOrEqual(1e-6);

        // Exported DXF & SVG bytes genuinely reflect the calibrated K-factor shift
        expect(dxfOutputs[0]).not.toBe(dxfOutputs[1]);
        expect(svgOutputs[0]).not.toBe(svgOutputs[1]);
      } finally {
        kernel.releaseShape(defaultHopper.bentSolidId);
        kernel.releaseShape(calibratedHopper.bentSolidId);
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  // -------------------------------------------------------------------------
  // MG-3: Blank DocumentSession -> Bridgeport Series I DRO Setup Package
  // -------------------------------------------------------------------------
  it(
    'MG-3: blank DocumentSession (box + holes within Bridgeport 762×305×406 mm) -> MachiningSetupPackage (AP242 STEP + HLR SVG + DRO MD/JSON) with <= 1e-5 mm hole parity, 0 CNC G/M tokens, 0 travel warnings, and P-13 = 0',
    () => {
      const plateW = 180.0;
      const plateD = 120.0;
      const plateH = 19.05; // 3/4 in 6061-T6 fixture plate
      expect(plateW).toBeLessThanOrEqual(BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm);
      expect(plateD).toBeLessThanOrEqual(BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm);
      expect(plateH).toBeLessThanOrEqual(BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm);

      // Start from a BLANK DocumentSession (machining profile)
      const session = new DocumentSession(kernel, [], {
        documentName: 'MG-3 Bridgeport Fixture Plate',
        precisionProfile: 'machining',
      });

      const holeSpecs: readonly {
        readonly name: string;
        readonly centerXY: readonly [number, number];
        readonly holeKind: 'simple' | 'counterbore';
        readonly diameter: number;
        readonly depth?: number;
        readonly through?: boolean;
        readonly counterbore?: { readonly diameterMm: number; readonly depthMm: number };
        readonly threadSpec?: {
          readonly mode: 'cosmetic';
          readonly designation?: 'M6' | 'M5';
          readonly majorDiameterMm?: number;
          readonly pitchMm?: number;
          readonly calloutOverride?: string;
        };
      }[] = [
        // 4-hole Ø60 mm bolt circle centered at (90, 60) — M6 tapped
        {
          name: 'BC-1 M6 Tap',
          centerXY: [120, 60],
          holeKind: 'simple',
          diameter: 5.0,
          depth: 14.0,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
        {
          name: 'BC-2 M6 Tap',
          centerXY: [90, 90],
          holeKind: 'simple',
          diameter: 5.0,
          depth: 14.0,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
        {
          name: 'BC-3 M6 Tap',
          centerXY: [60, 60],
          holeKind: 'simple',
          diameter: 5.0,
          depth: 14.0,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
        {
          name: 'BC-4 M6 Tap',
          centerXY: [90, 30],
          holeKind: 'simple',
          diameter: 5.0,
          depth: 14.0,
          threadSpec: { mode: 'cosmetic', designation: 'M6', calloutOverride: 'Drill Ø5.0 mm + Tap M6' },
        },
        // 2x M8 SHCS counterbored through hold-down holes
        {
          name: 'CB-1 M8 Hold-Down',
          centerXY: [25, 25],
          holeKind: 'counterbore',
          diameter: 8.5,
          through: true,
          counterbore: { diameterMm: 14.0, depthMm: 8.5 },
        },
        {
          name: 'CB-2 M8 Hold-Down',
          centerXY: [155, 95],
          holeKind: 'counterbore',
          diameter: 8.5,
          through: true,
          counterbore: { diameterMm: 14.0, depthMm: 8.5 },
        },
        // 2x Ø6.000 H7 reamed dowel locating bores (unthreaded simple through holes)
        {
          name: 'DW-1 H7 Dowel',
          centerXY: [25, 95],
          holeKind: 'simple',
          diameter: 6.0,
          through: true,
        },
        {
          name: 'DW-2 H7 Dowel',
          centerXY: [155, 25],
          holeKind: 'simple',
          diameter: 6.0,
          through: true,
        },
      ];

      let bodyId: ShapeId | null = null;
      try {
        // 1. Add base plate box
        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'box',
            name: 'Fixture Plate Stock',
            params: { width: plateW, depth: plateD, height: plateH, origin: [0, 0, 0] },
          },
        });
        expect(session.isFeatureValid('feat-1')).toBe(true);

        // Verify top face selector works for DocumentSession hole chain
        const topFace = session.getFeatureFaces('feat-1').find((f) => f.normal[2] > 0.99);
        expect(topFace).toBeDefined();
        const topFaceSel = toFaceSelector(topFace!);
        expect(topFaceSel.normalHint[2]).toBeGreaterThan(0.99);

        // 2. Chain all 8 parametric Hole features on the plate
        let prevId: FeatureId = 'feat-1';
        const expectedByHoleId = new Map<string, { readonly x: number; readonly y: number; readonly d: number }>();

        for (let i = 0; i < holeSpecs.length; i += 1) {
          const hs = holeSpecs[i]!;
          const fid: FeatureId = `feat-${String(i + 2)}`;
          session.execute({
            type: 'ADD_FEATURE',
            feature: {
              kind: 'hole',
              name: hs.name,
              params: {
                targetFeatureId: prevId,
                placement: {
                  kind: 'explicit3D',
                  origin: [hs.centerXY[0], hs.centerXY[1], plateH],
                  axis: [0, 0, -1],
                },
                holeKind: hs.holeKind,
                diameter: hs.diameter,
                ...(hs.depth !== undefined ? { depth: hs.depth } : {}),
                ...(hs.through !== undefined ? { through: hs.through } : {}),
                ...(hs.counterbore !== undefined ? { counterbore: hs.counterbore } : {}),
                ...(hs.threadSpec !== undefined ? { threadSpec: hs.threadSpec } : {}),
              },
            },
          });
          expect(session.isFeatureValid(fid), `${hs.name} valid`).toBe(true);
          expectedByHoleId.set(fid, { x: hs.centerXY[0], y: hs.centerXY[1], d: hs.diameter });
          prevId = fid;
        }

        // 3. Harvest evaluated DocumentSession holeDroMetadata directly from the model
        const evaluation = session.evaluate();
        const droHoles: DroHoleInput[] = [];
        for (const feat of evaluation.features) {
          if (feat.kind === 'hole' && feat.holeDroMetadata !== undefined) {
            droHoles.push(feat.holeDroMetadata);
          }
        }
        expect(droHoles.length).toBe(holeSpecs.length);

        // 4. Transfer final B-Rep solid to buildMachiningSetupPackage (manual-knee-mill-dro)
        const docStep = session.exportStep({ featureId: prevId, schema: 'AP242' });
        bodyId = kernel.importStep(docStep);
        expect(kernel.isValidShape(bodyId)).toBe(true);

        const buildPkg = () =>
          buildMachiningSetupPackage(kernel, {
            shapeId: bodyId!,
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
                widthMm: plateW,
                depthMm: plateD,
                heightMm: plateH,
              },
              datum: {
                wcsCode: 'MANUAL-DRO-ZERO',
                originMm: [0, 0, 0],
                description: 'Edge-find front-left corner on fixed vise jaw; zero X/Y DRO and top Z=0',
                xcafDatumFaceNames: ['Face_LeftX', 'Face_FrontY', 'Face_TopZ'],
              },
              manualDro: {
                groupingMode: 'tool-grouped',
                holes: droHoles,
              },
              notes: ['Manual Bridgeport Series I DRO workflow — mist coolant for Tap M6 and H7 ream.'],
            },
          });

        const pkgA = buildPkg();
        const pkgB = buildPkg();

        // K-08 byte determinism across repeated runs
        expect(pkgA.setupSheetJson).toBe(pkgB.setupSheetJson);
        expect(pkgA.setupSheetMarkdown).toBe(pkgB.setupSheetMarkdown);
        expect(pkgA.hlrSvg).toBe(pkgB.hlrSvg);
        expect(pkgA.hlrDxf).toBe(pkgB.hlrDxf);

        // AP242 STEP + CAx-IF GVP validation
        const stepAudit = auditStepSyntax(pkgA.stepText, 'AP242');
        expect(stepAudit.valid, stepAudit.errors.join('; ')).toBe(true);
        expect(stepAudit.detectedSchema).toBe('AP242');
        expect(stepAudit.hasMillimeterLengthUnit).toBe(true);
        expect(stepAudit.hasProductDefinition).toBe(true);
        expect(pkgA.caxIfConsistency?.passed).toBe(true);
        expect(pkgA.caxIfConsistency!.maxRelativeError).toBeLessThanOrEqual(1e-6);

        // HLR SVG & DXF validation
        expect(pkgA.hlrSvg).not.toBeNull();
        expect(pkgA.hlrSvg!).toContain('<svg');
        expect(pkgA.hlrSvg!).toContain('THIRD ANGLE');
        expect(pkgA.hlrDxf).not.toBeNull();
        const hlrDxfAudit = auditDxf(pkgA.hlrDxf!);
        expect(hlrDxfAudit.ok, hlrDxfAudit.errors.join('; ')).toBe(true);

        // DRO table hole-coordinate parity <= 1e-5 mm vs DocumentSession model AND B-Rep cylinder faces
        const dro = pkgA.setupSheet.manualDroSection!;
        expect(dro).not.toBeNull();
        expect(dro.holes.length).toBe(holeSpecs.length);
        expect(dro.travelWarnings).toEqual([]);
        expect(pkgA.setupSheet.warnings).toEqual([]);

        const cylFaceCentroids = kernel
          .getFaceDescriptors(bodyId)
          .filter((f) => f.surfaceKind === 'cylinder')
          .map((f) => f.centroid);
        expect(cylFaceCentroids.length).toBeGreaterThanOrEqual(holeSpecs.length);

        let maxCoordParityErrMm = 0;
        for (const row of dro.holes) {
          const expected = expectedByHoleId.get(row.holeId);
          expect(expected, `DRO row ${row.holeId} matches model`).toBeDefined();
          const errX = Math.abs(row.xMm - expected!.x);
          const errY = Math.abs(row.yMm - expected!.y);
          const errD = Math.abs(row.diameterMm - expected!.d);
          expect(errX).toBeLessThanOrEqual(1e-5);
          expect(errY).toBeLessThanOrEqual(1e-5);
          expect(errD).toBeLessThanOrEqual(1e-5);
          maxCoordParityErrMm = Math.max(maxCoordParityErrMm, errX, errY);

          // Confirm a matching cylindrical B-Rep bore face exists at (xMm, yMm) within <= 1e-5 mm
          const minBrepDist = Math.min(
            ...cylFaceCentroids.map((c) => Math.hypot(c[0] - row.xMm, c[1] - row.yMm)),
          );
          expect(minBrepDist, `B-Rep bore center parity for ${row.holeId}`).toBeLessThanOrEqual(1e-5);
        }
        expect(maxCoordParityErrMm).toBeLessThanOrEqual(1e-5);

        // Bolt-circle (BCD Ø60 mm @ (90, 60), 4 holes) auto-detected
        expect(dro.boltCircles.length).toBe(1);
        expect(dro.boltCircles[0]!.boltCircleDiameterMm).toBeCloseTo(60.0, 4);
        expect(dro.boltCircles[0]!.centerXMm).toBeCloseTo(90.0, 4);
        expect(dro.boltCircles[0]!.centerYMm).toBeCloseTo(60.0, 4);
        expect(dro.boltCircles[0]!.holeCount).toBe(4);

        // Strictly 0 CNC G0/G1/M3 (or any G/M-code) tokens in DRO Markdown and JSON
        expect(findForbiddenCncCodeTokens(pkgA.setupSheetMarkdown)).toEqual([]);
        expect(findForbiddenCncCodeTokens(pkgA.setupSheetJson)).toEqual([]);
        expect(FORBIDDEN_CNC_REGEX.exec(pkgA.setupSheetMarkdown)).toBeNull();
        expect(FORBIDDEN_CNC_REGEX.exec(pkgA.setupSheetJson)).toBeNull();
        // Legitimate metric thread callouts remain intact
        expect(pkgA.setupSheetMarkdown).toContain('Tap M6');
      } finally {
        if (bodyId !== null) kernel.releaseShape(bodyId);
        session.dispose(false);
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );
});
