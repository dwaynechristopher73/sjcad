import { createHash } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '@sjcad/kernel';
import type {
  GdtDatumFeatureSpec,
  GdtFeatureControlFrameSpec,
  GdtFeatureOfSizeSpec,
} from '../../src/2d/technical-drawing-gdt.js';
import { generateMultiSheetTechnicalDrawing } from '../../src/2d/technical-drawing-gdt-brep.js';
import { exportStepAp242WithSemanticPmi } from '../../src/3d/step-ap242-pmi-brep.js';
import type { StepAp242PmiPayload } from '../../src/3d/step-ap242-pmi.js';
import {
  formatPmi3DCalloutText,
  verifyMbdSingleSourceParity,
} from '../../src/3d/pmi-3d-annotations.js';
import { extractPmi3DAnnotationsFromBRep } from '../../src/3d/pmi-3d-brep.js';

function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex');
}

/** Build an MG-3 Bridgeport fixture plate (80 x 50 x 12 mm) with a through-bore Ø12 mm at (40, 25). */
function buildMg3FixturePlateWithBore(kernel: BRepKernel): ShapeId {
  const plate = kernel.createBox({ width: 80, depth: 50, height: 12 });
  const bore = kernel.createCylinder({ radius: 6, height: 20, origin: [40, 25, -4] });
  try {
    return kernel.booleanCut(plate, [bore], 1e-3);
  } finally {
    kernel.releaseShape(bore);
    kernel.releaseShape(plate);
  }
}

/** Build an HG-1 horology watch bezel ring (OD Ø36.6 mm, ID Ø31.0 mm, height 3.2 mm). */
function buildHg1WatchBezel(kernel: BRepKernel): ShapeId {
  const outer = kernel.createCylinder({ radius: 18.3, height: 3.2 });
  const inner = kernel.createCylinder({ radius: 15.5, height: 8.0, origin: [0, 0, -2.4] });
  try {
    return kernel.booleanCut(outer, [inner], 1e-4);
  } finally {
    kernel.releaseShape(inner);
    kernel.releaseShape(outer);
  }
}

describe('EQ-INT-015 OCCT B-Rep 3D PMI Face-Anchor Extraction & True-MBD Round-Trip (Trap C2 & Trap C3)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('MG-3 fixture plate (80x50x12, Ø12 bore at 40,25): exact B-Rep face anchors (<= 1e-6 mm), D-02 2D & X-04 STEP AP242 MBD parity (<= 1e-9 mm), K-08 3x SHA-256 & P-13 = 0', () => {
    const mg3 = buildMg3FixturePlateWithBore(kernel);
    try {
      const handlesBefore = kernel.getActiveShapeCount();
      const wasmBefore = kernel.getWasmShapeCount();
      const rawFaces = kernel.getFaceDescriptors(mg3);

      const boreFos: GdtFeatureOfSizeSpec = {
        kind: 'internal-hole',
        nominalMm: 12.0,
        upperDevMm: 0.018,
        lowerDevMm: 0.0,
        actualMm: 12.01,
      };

      // 1. Extract 3D PMI scene (auto-proposed [A][-Z], [B][-Y], [C][-X], bore position Ø0.050 [M])
      const scene1 = extractPmi3DAnnotationsFromBRep(kernel, mg3, {
        partName: 'MG3_BridgeportFixturePlate',
        precisionProfile: 'machining',
        featureOfSizeByFrameId: { FCF_POS_BORE: boreFos },
      });
      const scene2 = extractPmi3DAnnotationsFromBRep(kernel, mg3, {
        partName: 'MG3_BridgeportFixturePlate',
        precisionProfile: 'machining',
        featureOfSizeByFrameId: { FCF_POS_BORE: boreFos },
      });
      const scene3 = extractPmi3DAnnotationsFromBRep(kernel, mg3, {
        partName: 'MG3_BridgeportFixturePlate',
        precisionProfile: 'machining',
        featureOfSizeByFrameId: { FCF_POS_BORE: boreFos },
      });

      // Strictly read-only: zero leaked OCCT shapes created during extraction
      expect(kernel.getActiveShapeCount()).toBe(handlesBefore);
      expect(kernel.getWasmShapeCount()).toBe(wasmBefore);

      // K-08 3x deterministic JSON
      const s1Json = JSON.stringify(scene1);
      expect(JSON.stringify(scene2)).toBe(s1Json);
      expect(JSON.stringify(scene3)).toBe(s1Json);

      // Verify exact face anchors <= 1e-6 mm against analytical plate geometry & RawFaceDescriptors
      expect(scene1.datums.map((d) => d.label)).toEqual(['A', 'B', 'C']);
      const datumA = scene1.datums[0]!;
      expect(datumA.surfaceKind).toBe('plane');
      expect(Math.abs(datumA.anchorPointMm[2] - 0)).toBeLessThanOrEqual(1e-6);
      expect(datumA.outwardNormal[2]).toBeCloseTo(-1, 9);

      const boreCallout = scene1.callouts.find((c) => c.id === 'FCF_POS_BORE');
      expect(boreCallout).toBeDefined();
      expect(boreCallout!.surfaceKind).toBe('cylinder');
      expect(Math.abs(boreCallout!.anchorPointMm[0] - 40)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(boreCallout!.anchorPointMm[1] - 25)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(boreCallout!.anchorPointMm[2] - 6)).toBeLessThanOrEqual(1e-6);
      expect(boreCallout!.featureOfSize).toEqual(boreFos);
      expect(formatPmi3DCalloutText(boreCallout!, 'machining', 'mm')).toBe(
        '⌖ | Ø 0.050 Ⓜ | A | B | C',
      );

      // Verify every datum & callout matches its raw OCCT face centroid <= 1e-6 mm and |‖n‖ - 1| <= 1e-9
      for (const anchor of [...scene1.datums, ...scene1.callouts]) {
        expect(anchor.faceIndex).not.toBeNull();
        const raw = rawFaces[anchor.faceIndex!]!;
        const dist = Math.hypot(
          anchor.anchorPointMm[0] - raw.centroid[0],
          anchor.anchorPointMm[1] - raw.centroid[1],
          anchor.anchorPointMm[2] - raw.centroid[2],
        );
        expect(dist).toBeLessThanOrEqual(1e-6);
        const normErr = Math.abs(Math.hypot(...anchor.outwardNormal) - 1);
        expect(normErr).toBeLessThanOrEqual(1e-9);
      }

      // 2. Drive D-02 2D Multi-Sheet Drawing from the exact same canonical PMI payload
      const drawingDatums: readonly GdtDatumFeatureSpec[] = scene1.stepPmiPayload.datums.map(
        (d, idx) => ({
          id: `D-${d.label}`,
          label: d.label,
          viewId: 'front',
          anchorModelMm: [10 * idx, 0],
          stemDirection: [0, -1],
        }),
      );
      const drawingFrames: readonly GdtFeatureControlFrameSpec[] = scene1.stepPmiPayload.frames.map(
        (f, idx) => ({
          id: f.id,
          viewId: f.characteristic === 'position' ? 'top' : 'front',
          characteristic: f.characteristic,
          toleranceMm: f.toleranceMm,
          diameterZone: f.diameterZone,
          modifier: f.modifier,
          datums: f.datums,
          anchorModelMm: [15 + idx * 10, 10],
        }),
      );

      const drawingOpts = {
        precisionProfile: 'machining' as const,
        sheetMode: 'multi-sheet' as const,
        datums: drawingDatums,
        featureControlFrames: drawingFrames,
        titleBlock: {
          title: 'MG-3 Bridgeport Fixture Plate',
          partNumber: 'MG3-W22-001',
          revision: 'A',
          material: '6061-T6 Aluminum',
        },
      };

      const d02Run1 = generateMultiSheetTechnicalDrawing(kernel, mg3, drawingOpts);
      const d02Run2 = generateMultiSheetTechnicalDrawing(kernel, mg3, drawingOpts);
      const d02Run3 = generateMultiSheetTechnicalDrawing(kernel, mg3, drawingOpts);

      expect(d02Run1.gdtFrameCount).toBe(scene1.callouts.length);
      expect(d02Run1.datumFeatureCount).toBe(scene1.datums.length);

      // K-08 3x SHA-256 byte-identical SVG / DXF / PDF
      expect(sha256Hex(d02Run2.primary.svg)).toBe(sha256Hex(d02Run1.primary.svg));
      expect(sha256Hex(d02Run3.primary.svg)).toBe(sha256Hex(d02Run1.primary.svg));
      expect(sha256Hex(d02Run2.primary.dxf)).toBe(sha256Hex(d02Run1.primary.dxf));
      expect(sha256Hex(d02Run3.primary.dxf)).toBe(sha256Hex(d02Run1.primary.dxf));
      expect(sha256Hex(d02Run2.multiPagePdfBytes)).toBe(sha256Hex(d02Run1.multiPagePdfBytes));
      expect(sha256Hex(d02Run3.multiPagePdfBytes)).toBe(sha256Hex(d02Run1.multiPagePdfBytes));

      // 3. Drive X-04 STEP AP242 Semantic PMI export & full re-import round-trip from the SAME payload
      const stepRun1 = exportStepAp242WithSemanticPmi(kernel, mg3, {
        pmi: scene1.stepPmiPayload,
        includeCaxIf: true,
        verifyRoundTrip: true,
        maxTolValueErrorMm: 1e-6,
      });
      const stepRun2 = exportStepAp242WithSemanticPmi(kernel, mg3, {
        pmi: scene1.stepPmiPayload,
        includeCaxIf: true,
        verifyRoundTrip: false,
      });
      const stepRun3 = exportStepAp242WithSemanticPmi(kernel, mg3, {
        pmi: scene1.stepPmiPayload,
        includeCaxIf: true,
        verifyRoundTrip: false,
      });

      expect(stepRun1.syntaxAudit.valid).toBe(true);
      expect(stepRun1.pmiAudit.valid).toBe(true);
      expect(stepRun1.caxIfConsistency?.passed).toBe(true);
      expect(stepRun1.roundTrip?.passed).toBe(true);
      expect(stepRun1.roundTrip?.pmiDiff.maxToleranceValueErrorMm ?? 1).toBeLessThanOrEqual(1e-6);

      // K-08 3x SHA-256 byte-identical STEP AP242 output
      const stepHash1 = sha256Hex(stepRun1.stepText);
      expect(sha256Hex(stepRun2.stepText)).toBe(stepHash1);
      expect(sha256Hex(stepRun3.stepText)).toBe(stepHash1);

      // 4. Single-source MBD parity across 3D PMI <-> D-02 2D <-> X-04 STEP AP242 (<= 1e-9 mm)
      const parity = verifyMbdSingleSourceParity(scene1, drawingFrames, stepRun1.payload, 1e-9);
      expect(parity.passed).toBe(true);
      expect(parity.maxToleranceDriftMm).toBeLessThanOrEqual(1e-9);
      expect(parity.datumCount).toBe(3);
      expect(parity.frameCount).toBe(scene1.callouts.length);
    } finally {
      kernel.releaseShape(mg3);
    }
  });

  it('HG-1 watch bezel (Ø36.6 mm OD / Ø31.0 mm ID, horology 0.1 µm): exact cylindrical & planar face anchors, STEP AP242 round-trip & P-13 = 0', () => {
    const bezel = buildHg1WatchBezel(kernel);
    try {
      const faces = kernel.getFaceDescriptors(bezel);
      const bottomFace = faces.find((f) => f.surfaceKind === 'plane' && f.normal[2] < -0.999);
      const topFace = faces.find((f) => f.surfaceKind === 'plane' && f.normal[2] > 0.999);
      const cylFaces = faces.filter((f) => f.surfaceKind === 'cylinder').sort((a, b) => a.area - b.area);
      expect(bottomFace).toBeDefined();
      expect(topFace).toBeDefined();
      expect(cylFaces.length).toBeGreaterThanOrEqual(2);
      const innerSeatFace = cylFaces[0]!;
      const outerBezelFace = cylFaces[cylFaces.length - 1]!;

      const hg1Payload: StepAp242PmiPayload = {
        partName: 'HG1_WatchBezel_36_6mm',
        precisionProfile: 'horology',
        datums: [
          { label: 'A', description: 'Bottom case seating plane', faceIndex: bottomFace!.faceIndex },
          { label: 'B', description: 'Crystal inner seat bore', faceIndex: innerSeatFace.faceIndex },
        ],
        frames: [
          {
            id: 'HG1_FLAT_A',
            characteristic: 'flatness',
            toleranceMm: 0.001, // 1.0 µm
            diameterZone: false,
            modifier: 'RFS',
            faceIndex: bottomFace!.faceIndex,
          },
          {
            id: 'HG1_PAR_TOP',
            characteristic: 'parallelism',
            toleranceMm: 0.002, // 2.0 µm
            diameterZone: false,
            modifier: 'RFS',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: topFace!.faceIndex,
          },
          {
            id: 'HG1_CONC_OD',
            characteristic: 'concentricity',
            toleranceMm: 0.0025, // 2.5 µm (sub-micron display precision 0.1 µm)
            diameterZone: true,
            modifier: 'RFS',
            datums: [{ label: 'B', modifier: 'RFS' }],
            faceIndex: outerBezelFace.faceIndex,
          },
        ],
      };

      const scene = extractPmi3DAnnotationsFromBRep(kernel, bezel, {
        pmi: hg1Payload,
      });

      expect(scene.precisionProfile).toBe('horology');
      expect(scene.boundingBoxMm.max[0] - scene.boundingBoxMm.min[0]).toBeCloseTo(36.6, 5);
      expect(scene.boundingBoxMm.max[2] - scene.boundingBoxMm.min[2]).toBeCloseTo(3.2, 5);
      expect(scene.datums.map((d) => d.label)).toEqual(['A', 'B']);
      expect(scene.callouts.map((c) => c.id)).toEqual(['HG1_CONC_OD', 'HG1_FLAT_A', 'HG1_PAR_TOP']);

      // Analytical face centroids: bottom z=0, top z=3.2, outer cylinder center=(0,0,1.6)
      const flatCallout = scene.callouts.find((c) => c.id === 'HG1_FLAT_A')!;
      const parCallout = scene.callouts.find((c) => c.id === 'HG1_PAR_TOP')!;
      const concCallout = scene.callouts.find((c) => c.id === 'HG1_CONC_OD')!;

      expect(Math.abs(flatCallout.anchorPointMm[2] - 0)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(parCallout.anchorPointMm[2] - 3.2)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(concCallout.anchorPointMm[0] - 0)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(concCallout.anchorPointMm[1] - 0)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(concCallout.anchorPointMm[2] - 1.6)).toBeLessThanOrEqual(1e-6);

      for (const item of [...scene.datums, ...scene.callouts]) {
        expect(Math.abs(Math.hypot(...item.outwardNormal) - 1)).toBeLessThanOrEqual(1e-9);
      }

      // 0.1 µm horology formatting check
      expect(formatPmi3DCalloutText(concCallout, 'horology', 'um')).toBe('◎ | Ø 2.5 µm | B');

      // STEP AP242 semantic PMI round-trip at horology precision (<= 1e-6 mm) + CAx-IF GVP
      const stepExport = exportStepAp242WithSemanticPmi(kernel, bezel, {
        pmi: scene.stepPmiPayload,
        includeCaxIf: true,
        verifyRoundTrip: true,
        maxTolValueErrorMm: 1e-6,
      });
      expect(stepExport.roundTrip?.passed).toBe(true);
      expect(stepExport.caxIfConsistency?.passed).toBe(true);
      expect(stepExport.roundTrip?.pmiDiff.maxToleranceValueErrorMm ?? 1).toBeLessThanOrEqual(1e-6);
    } finally {
      kernel.releaseShape(bezel);
    }
  });
});
