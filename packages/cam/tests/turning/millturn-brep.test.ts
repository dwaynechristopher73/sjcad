import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type PlanarCurve2DSegment,
  type ShapeId,
  type SketchPlaneFrame,
} from '@sjcad/kernel';
import { extractTurningProfileFromBRep } from '../../src/turning/turning-profile-brep.js';
import {
  findLiveToolPreset,
  type MillTurnMachinePresetId,
} from '../../src/turning/millturn-schema.js';
import { generateMillTurnProgram } from '../../src/turning/millturn-cy.js';
import {
  MILLTURN_DIALECT_ORDER,
  postProcessMillTurnProgram,
} from '../../src/turning/millturn-post.js';
import { verifyMillTurnBackPlot } from '../../src/turning/millturn-backplot.js';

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
    kernel.releaseShape(trackedShapes.pop()!);
  }
  expect(kernel.getActiveShapeCount()).toBe(0);
});

afterAll(() => {
  kernel.dispose();
});

describe('H-07 Phase 2 Mill-Turn & Swiss Sub-Spindle OCCT B-Rep Metrology (P-13 = 0)', () => {
  it('extracts OCCT revolved watch winding stem -> C-polar square + Swiss sub-spindle transfer -> back-plot (<= 1e-4 mm, P-13 = 0)', () => {
    // Stepped watch winding stem Ø1.60 / Ø2.00 x 12.0 mm
    const stemLoop: readonly PlanarCurve2DSegment[] = [
      { kind: 'line', start: [0, 0], end: [0.8, 0] },
      { kind: 'line', start: [0.8, 0], end: [0.8, -4.0] },
      { kind: 'line', start: [0.8, -4.0], end: [1.0, -4.0] },
      { kind: 'line', start: [1.0, -4.0], end: [1.0, -12.0] },
      { kind: 'line', start: [1.0, -12.0], end: [0, -12.0] },
      { kind: 'line', start: [0, -12.0], end: [0, 0] },
    ];
    const stemId = buildRevolvedSolid(stemLoop, 1e-4);
    expect(kernel.isValidShape(stemId)).toBe(true);

    const beforeCount = kernel.getActiveShapeCount();
    const profile = extractTurningProfileFromBRep(kernel, stemId);
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(profile.zFrontMm).toBeCloseTo(0, 6);
    expect(profile.zBackMm).toBeCloseTo(-12.0, 6);
    expect(profile.maxOdMm).toBeCloseTo(2.0, 5);

    const partLen = profile.zFrontMm - profile.zBackMm;
    const prog = generateMillTurnProgram({
      id: 'BREP-HOROLOGY-STEM',
      precisionProfile: 'horology',
      machine: 'fanuc-0itf-swiss-sub',
      stock: {
        stockOdMm: profile.maxOdMm,
        stockLengthMm: 40.0,
        frontFaceAllowanceMm: 0.05,
        chuckClearanceZMm: profile.zBackMm - 4.0,
        machineStyle: 'swiss-guide-bushing',
        guideBushingMaxStickoutRatio: 2.5,
        materialId: 'brass-c36000',
        sourceTag: 'reference-default',
      },
      cPolarPolygons: [
        {
          tool: findLiveToolPreset('live-em-04mm-horology-axial')!,
          spec: {
            sides: 4,
            acrossFlatsMm: 0.9,
            zStartMm: profile.zFrontMm,
            zEndMm: -3.0,
            stepdownMm: 1.5,
            liveRpm: 6000,
            feedMmPerMin: 60,
          },
        },
      ],
      subSpindleTransfer: {
        tool: findLiveToolPreset('live-saw-03mm-horology-radial')!,
        spec: {
          partLengthMm: partLen,
          partingZBackMm: profile.zBackMm,
          partingBladeWidthMm: 0.5,
          bladeDatumEdge: 'left',
          gripLengthMm: 2.0,
          syncRpm: 3000,
          subWcsOffset: 'G55',
          backWorkKind: 'back-screw-slot',
          backWorkDepthMm: 0.3,
        },
      },
    });

    for (const dialect of ['fanuc-lathe', 'haas-lathe'] as const) {
      const post = postProcessMillTurnProgram(prog, { dialect });
      const report = verifyMillTurnBackPlot(post.gcode, prog, { dialect });
      expect(report.failures).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.maxTipErrorMm).toBeLessThanOrEqual(1e-4);
      expect(report.maxCAxisErrorDeg).toBeLessThanOrEqual(1e-3);
      expect(report.maxAcrossFlatsErrorMm).toBeLessThanOrEqual(1e-4);
      expect(report.gougeCount).toBe(0);
      expect(Object.values(report.safety).every(Boolean)).toBe(true);
    }
  });

  it('extracts OCCT revolved industrial flanged shaft -> full C/Y mill-turn + sub-spindle across all 3 dialects (<= 1e-3 mm, P-13 = 0)', () => {
    // Stepped flanged coupling Ø20 / Ø25 x 45 mm
    const flangeLoop: readonly PlanarCurve2DSegment[] = [
      { kind: 'line', start: [0, 0], end: [10.0, 0] },
      { kind: 'line', start: [10.0, 0], end: [10.0, -15.0] },
      { kind: 'line', start: [10.0, -15.0], end: [12.5, -15.0] },
      { kind: 'line', start: [12.5, -15.0], end: [12.5, -45.0] },
      { kind: 'line', start: [12.5, -45.0], end: [0, -45.0] },
      { kind: 'line', start: [0, -45.0], end: [0, 0] },
    ];
    const flangeId = buildRevolvedSolid(flangeLoop, 1e-3);
    expect(kernel.isValidShape(flangeId)).toBe(true);

    const beforeCount = kernel.getActiveShapeCount();
    const profile = extractTurningProfileFromBRep(kernel, flangeId);
    expect(kernel.getActiveShapeCount()).toBe(beforeCount);
    expect(profile.zFrontMm).toBeCloseTo(0, 6);
    expect(profile.zBackMm).toBeCloseTo(-45.0, 6);
    expect(profile.maxOdMm).toBeCloseTo(25.0, 5);

    const dialectMachines: Record<(typeof MILLTURN_DIALECT_ORDER)[number], MillTurnMachinePresetId> = {
      'haas-lathe': 'haas-st10y-millturn',
      'fanuc-lathe': 'fanuc-0itf-swiss-sub',
      'linuxcnc-lathe': 'linuxcnc-cy-millturn',
    };

    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const prog = generateMillTurnProgram({
        id: `BREP-FLANGE-${dialect.toUpperCase()}`,
        precisionProfile: 'machining',
        machine: dialectMachines[dialect],
        stock: {
          stockOdMm: profile.maxOdMm,
          stockLengthMm: 80.0,
          frontFaceAllowanceMm: 0.2,
          chuckClearanceZMm: profile.zBackMm - 10.0,
          machineStyle: 'conventional-chuck',
          materialId: 'al-6061-t6',
          sourceTag: 'reference-default',
        },
        cPolarPolygons: [
          {
            tool: findLiveToolPreset('live-em-6mm-axial')!,
            spec: { sides: 6, acrossFlatsMm: 17.0, zStartMm: 0, zEndMm: -10.0, stepdownMm: 5.0, liveRpm: 3200, feedMmPerMin: 280 },
          },
        ],
        axialBoltCircles: [
          {
            tool: findLiveToolPreset('live-drill-3mm-axial')!,
            spec: { holeCount: 4, boltCircleDiameterMm: 16.0, startAngleDeg: 0, zStartMm: 0, depthMm: 10.0, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2400, plungeFeedMmPerMin: 120 },
          },
        ],
        radialCrossDrills: [
          {
            tool: findLiveToolPreset('live-drill-25mm-radial')!,
            spec: { anglesDeg: [0, 180], zCenterMm: -25.0, depthFromOdMm: 12.5, peckDepthMm: 5.0, retractClearanceMm: 2.0, liveRpm: 2600, plungeFeedMmPerMin: 100 },
          },
        ],
        yAxisSlots: [
          {
            tool: findLiveToolPreset('live-em-4mm-radial')!,
            spec: { planeMode: 'radial-yz', cAngleDeg: 90, yCenterMm: 3.5, slotWidthMm: 4.0, zStartMm: -16.0, zEndMm: -35.0, floorRadiusOrZMm: 9.5, stepdownMm: 1.5, liveRpm: 3000, feedMmPerMin: 180 },
          },
        ],
        subSpindleTransfer: {
          tool: findLiveToolPreset('live-chamfer-4mm-axial')!,
          spec: {
            partLengthMm: profile.zFrontMm - profile.zBackMm,
            partingZBackMm: profile.zBackMm,
            partingBladeWidthMm: 2.0,
            bladeDatumEdge: 'left',
            gripLengthMm: 8.0,
            syncRpm: 1500,
            subWcsOffset: 'G55',
            backWorkKind: 'back-chamfer',
            backWorkDepthMm: 0.5,
          },
        },
      });

      const post = postProcessMillTurnProgram(prog, { dialect });
      const report = verifyMillTurnBackPlot(post.gcode, prog, { dialect });
      expect(report.failures).toEqual([]);
      expect(report.passed).toBe(true);
      expect(report.maxTipErrorMm).toBeLessThanOrEqual(1e-3);
      expect(report.maxCAxisErrorDeg).toBeLessThanOrEqual(1e-3);
      expect(report.maxAcrossFlatsErrorMm).toBeLessThanOrEqual(1e-3);
      expect(report.gougeCount).toBe(0);
      expect(Object.values(report.safety).every(Boolean)).toBe(true);
    }
  });
});
