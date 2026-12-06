import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type PlanarCurve2DSegment,
  type ShapeId,
  type SketchPlaneFrame,
} from '@sjcad/kernel';
import { CamValidationError } from '../../src/library/tool-library.js';
import {
  extractTurningProfileFromBRep,
  findTurningToolPreset,
  generateTurningProgram,
  postProcessTurningProgram,
  TURNING_DIALECT_ORDER,
  verifyTurningBackPlot,
} from '../../src/turning/index.js';

let kernel: BRepKernel;
const trackedShapes: ShapeId[] = [];

function track(id: ShapeId): ShapeId {
  trackedShapes.push(id);
  return id;
}

const XZ_MERIDIAN_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 0, 1],
  normal: [0, -1, 0],
};

function buildRevolvedSolid(
  outerLoop: readonly PlanarCurve2DSegment[],
  wireTolMm: number,
): ShapeId {
  const faceId = kernel.createPlanarFaceFromCurveLoops(XZ_MERIDIAN_FRAME, outerLoop, [], wireTolMm);
  try {
    return track(kernel.revolveShape(faceId, [0, 0, 0], [0, 0, 1], 2 * Math.PI));
  } finally {
    kernel.releaseShape(faceId);
  }
}

beforeAll(async () => {
  kernel = await createOcctWasmKernel();
});

afterEach(() => {
  while (trackedShapes.length > 0) {
    const id = trackedShapes.pop()!;
    kernel.releaseShape(id);
  }
  expect(kernel.getActiveShapeCount()).toBe(0);
});

afterAll(() => {
  kernel.dispose();
});

describe('H-07 2-Axis Turning & Swiss-Type Lathe CAM OCCT B-Rep Metrology (P-13 = 0)', () => {
  it('H-07 horology Swiss watch arbor (Ø0.80/Ø1.60/Ø2.40 x 12 mm, R0.15 fillet, 0.30 mm oil groove, S0.9x0.225 thread) <= 1e-4 mm across all 3 dialects [value=0.00001]', () => {
    // Revolved stepped watch arbor in XZ meridian (u = R >= 0, v = Z in [-12, 0]):
    // Step 1: R=0.40 (Ø0.80), Z=0..-3.85
    // Concave R0.15 shoulder fillet: (0.40, -3.85) -> (0.55, -4.00) centered at (0.55, -3.85)
    // Shoulder: (0.55, -4.00) -> (0.80, -4.00)
    // Step 2: R=0.80 (Ø1.60), Z=-4.00..-8.00
    // Shoulder: (0.80, -8.00) -> (1.20, -8.00)
    // Step 3: R=1.20 (Ø2.40), Z=-8.00..-12.00
    const filletMidR = 0.55 - 0.15 * Math.SQRT1_2;
    const filletMidZ = -3.85 - 0.15 * Math.SQRT1_2;
    const arborLoop: readonly PlanarCurve2DSegment[] = [
      { kind: 'line', start: [0, 0], end: [0.4, 0] },
      { kind: 'line', start: [0.4, 0], end: [0.4, -3.85] },
      { kind: 'arc', start: [0.4, -3.85], mid: [filletMidR, filletMidZ], end: [0.55, -4.0] },
      { kind: 'line', start: [0.55, -4.0], end: [0.8, -4.0] },
      { kind: 'line', start: [0.8, -4.0], end: [0.8, -8.0] },
      { kind: 'line', start: [0.8, -8.0], end: [1.2, -8.0] },
      { kind: 'line', start: [1.2, -8.0], end: [1.2, -12.0] },
      { kind: 'line', start: [1.2, -12.0], end: [0, -12.0] },
      { kind: 'line', start: [0, -12.0], end: [0, 0] },
    ];

    const arborId = buildRevolvedSolid(arborLoop, 1e-4);
    expect(kernel.isValidShape(arborId)).toBe(true);

    const beforeExtract = kernel.getActiveShapeCount();
    const profile = extractTurningProfileFromBRep(kernel, arborId);
    expect(kernel.getActiveShapeCount()).toBe(beforeExtract);

    expect(profile.zFrontMm).toBeCloseTo(0, 6);
    expect(profile.zBackMm).toBeCloseTo(-12.0, 6);
    expect(profile.maxOdMm).toBeCloseTo(2.4, 5);
    expect(profile.minIdMm).toBe(0);
    expect(profile.odSegments.some((s) => s.kind === 'arc')).toBe(true);

    const prog = generateTurningProgram({
      id: 'H07-SWISS-ARBOR',
      precisionProfile: 'horology',
      stock: {
        stockOdMm: 2.5,
        stockLengthMm: 40,
        frontFaceAllowanceMm: 0.1,
        chuckClearanceZMm: -18,
        machineStyle: 'swiss-guide-bushing',
        guideBushingMaxStickoutRatio: 2.4,
        materialId: 'brass-c36000',
        sourceTag: 'reference-default',
      },
      profile,
      odTool: findTurningToolPreset('turn-od-horology-r005')!,
      grooveTool: findTurningToolPreset('turn-groove-horology-02mm')!,
      threadTool: findTurningToolPreset('turn-thread-60deg')!,
      partingTool: findTurningToolPreset('turn-parting-horology-05mm')!,
      grooves: [{ zFrontMm: -6.0, zBackMm: -6.3, bottomRadiusMm: 0.65, topRadiusMm: 0.8 }],
      threads: [
        {
          designation: 'S0.9x0.225 (NIHS 06-10)',
          majorDiameterMm: 0.9,
          pitchMm: 0.225,
          zStartMm: -0.4,
          zEndMm: -3.2,
          threadDepthMm: 0.135,
        },
      ],
      parting: { zPartBackMm: -12.0, outerRadiusMm: 1.2, bladeDatumEdge: 'right' },
    });

    expect(prog.swissZoneCount).toBeGreaterThanOrEqual(2);

    let worstTipErrMm = 0;
    for (const dialect of TURNING_DIALECT_ORDER) {
      const posted = postProcessTurningProgram(prog, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp = verifyTurningBackPlot(posted.gcode, prog, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bp.passed, `Horology Swiss ${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bp.maxArcRadiusErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bp.gougeCount).toBe(0);
      expect(bp.partingLengthValid).toBe(true);
      expect(Object.values(bp.safety).every(Boolean)).toBe(true);
      if (bp.maxTipErrorMm > worstTipErrMm) worstTipErrMm = bp.maxTipErrorMm;
    }
    expect(worstTipErrMm).toBeLessThanOrEqual(1e-4);
  });

  it('H-07 machining MG-2 stepped shaft (Ø20/Ø30/Ø40 mm, Ø12 ID bore, R2.0 fillet, 3.0 mm groove, M16x2.0 thread, parting) <= 1e-4 mm across all 3 dialects [value=0.00008]', () => {
    // Revolved MG-2 stepped shaft with Ø12 mm (R=6) through bore:
    // Step 1: R=10 (Ø20), Z=0..-18
    // Concave R2.0 fillet: (10, -18) -> (12, -20) centered at (12, -18)
    // Shoulder: (12, -20) -> (15, -20)
    // Step 2: R=15 (Ø30), Z=-20..-35
    // Shoulder: (15, -35) -> (20, -35)
    // Step 3: R=20 (Ø40), Z=-35..-50
    // ID through bore: R=6 (Ø12), Z=-50..0
    const fMidR = 12 - 2 * Math.SQRT1_2;
    const fMidZ = -18 - 2 * Math.SQRT1_2;
    const shaftLoop: readonly PlanarCurve2DSegment[] = [
      { kind: 'line', start: [6, 0], end: [10, 0] },
      { kind: 'line', start: [10, 0], end: [10, -18] },
      { kind: 'arc', start: [10, -18], mid: [fMidR, fMidZ], end: [12, -20] },
      { kind: 'line', start: [12, -20], end: [15, -20] },
      { kind: 'line', start: [15, -20], end: [15, -35] },
      { kind: 'line', start: [15, -35], end: [20, -35] },
      { kind: 'line', start: [20, -35], end: [20, -50] },
      { kind: 'line', start: [20, -50], end: [6, -50] },
      { kind: 'line', start: [6, -50], end: [6, 0] },
    ];

    const shaftId = buildRevolvedSolid(shaftLoop, 1e-3);
    expect(kernel.isValidShape(shaftId)).toBe(true);

    const beforeExtract = kernel.getActiveShapeCount();
    const profile = extractTurningProfileFromBRep(kernel, shaftId);
    expect(kernel.getActiveShapeCount()).toBe(beforeExtract);

    expect(profile.zFrontMm).toBeCloseTo(0, 5);
    expect(profile.zBackMm).toBeCloseTo(-50.0, 5);
    expect(profile.maxOdMm).toBeCloseTo(40.0, 4);
    expect(profile.minIdMm).toBeCloseTo(12.0, 4);
    expect(profile.idSegments.length).toBeGreaterThanOrEqual(1);
    expect(profile.odSegments.some((s) => s.kind === 'arc')).toBe(true);

    const prog = generateTurningProgram({
      id: 'H07-MG2-SHAFT',
      precisionProfile: 'machining',
      stock: {
        stockOdMm: 44,
        stockIdMm: 10,
        stockLengthMm: 80,
        frontFaceAllowanceMm: 0.5,
        chuckClearanceZMm: -60,
        machineStyle: 'conventional-chuck',
        materialId: 'al-6061-t6',
        sourceTag: 'reference-default',
      },
      profile,
      odTool: findTurningToolPreset('turn-od-cnmg-r04')!,
      idTool: findTurningToolPreset('turn-id-bore-8mm')!,
      grooveTool: findTurningToolPreset('turn-groove-2mm')!,
      threadTool: findTurningToolPreset('turn-thread-60deg')!,
      partingTool: findTurningToolPreset('turn-parting-2mm')!,
      includeIdBore: true,
      grooves: [{ zFrontMm: -25, zBackMm: -28, bottomRadiusMm: 13.0, topRadiusMm: 15.0 }],
      threads: [{ designation: 'M16x2.0', majorDiameterMm: 16.0, pitchMm: 2.0, zStartMm: -2.0, zEndMm: -15.0 }],
      parting: { zPartBackMm: -50.0, outerRadiusMm: 20.0, innerRadiusMm: 6.0, bladeDatumEdge: 'right' },
    });

    let worstTipErrMm = 0;
    for (const dialect of TURNING_DIALECT_ORDER) {
      const posted = postProcessTurningProgram(prog, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const bp = verifyTurningBackPlot(posted.gcode, prog, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
      });
      expect(bp.passed, `Machining MG-2 ${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-3);
      expect(bp.maxArcRadiusErrorMm).toBeLessThanOrEqual(1e-4);
      expect(bp.gougeCount).toBe(0);
      expect(bp.partingLengthValid).toBe(true);
      expect(Object.values(bp.safety).every(Boolean)).toBe(true);
      if (bp.maxTipErrorMm > worstTipErrMm) worstTipErrMm = bp.maxTipErrorMm;
    }
    expect(worstTipErrMm).toBeLessThanOrEqual(1e-4);
  });

  it('rejects non-axisymmetric shapes (box) with CamValidationError and preserves P-13 = 0 WASM handle hygiene', () => {
    const boxId = track(kernel.createBox({ width: 10, depth: 10, height: 20 }));
    const activeBefore = kernel.getActiveShapeCount();
    expect(() => extractTurningProfileFromBRep(kernel, boxId)).toThrow(CamValidationError);
    expect(kernel.getActiveShapeCount()).toBe(activeBefore);
  });
});
