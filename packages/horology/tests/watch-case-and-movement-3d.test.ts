import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '@sjcad/kernel';
import {
  checkAssemblyInterference,
  identitySE3,
  type AssemblyDocument,
} from '@sjcad/assembly';
import { exportStepWithCaxIf } from '@sjcad/interchange';
import {
  buildHg3MovementAssembly,
  buildWatchCase3D,
  buildWatchMovement3D,
  HG3_ENVELOPE_SPECS,
} from '../src/index.js';

const MAT_STEEL = { id: '316l-steel', name: '316L Stainless Steel', densityGPerCm3: 8.0 };
const MAT_GERMAN_SILVER = { id: 'cuni18zn20', name: 'German Silver', densityGPerCm3: 8.7 };

function makeCaseMainplateAssemblyDoc(id: string, secondPartId: string): AssemblyDocument {
  return {
    id,
    name: id,
    precisionProfile: 'horology',
    rootAssemblyId: 'root',
    parts: {
      'case-middle': {
        id: 'case-middle',
        name: 'HG-1 Case Middle',
        partNumber: 'HG1-MID',
        material: MAT_STEEL,
      },
      [secondPartId]: {
        id: secondPartId,
        name: secondPartId,
        partNumber: 'HG3-MP',
        material: MAT_GERMAN_SILVER,
      },
    },
    assemblies: {
      root: {
        id: 'root',
        name: 'Root',
        children: [
          {
            id: 'inst-case',
            name: 'Case Middle',
            targetKind: 'part',
            targetId: 'case-middle',
            transform: identitySE3(),
            grounded: true,
            suppressed: false,
            visible: true,
          },
          {
            id: 'inst-mp',
            name: secondPartId,
            targetKind: 'part',
            targetId: secondPartId,
            transform: identitySE3(),
            grounded: false,
            suppressed: false,
            visible: true,
          },
        ],
      },
    },
  };
}

describe('R14b Realistic 3D Mechanical Watch Case (HG-1) & Sculpted 17-Jewel Movement (HG-3) (H8-T2)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, 60_000);

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('builds sculpted Ø40 mm Watch Case (curved lugs, fluted crown, stepped bezel, exhibition caseback) with 0.025 mm radial seat clearance & K-08 STEP AP242 round-trip <= 1e-6 rel (P-13 = 0)', () => {
    const watchCase = buildWatchCase3D(kernel, {
      caseDiameterMm: 40.0,
      movementBoreDiameterMm: 36.65,
      lugWidthMm: 20.0,
      finishId: 'brushed-steel',
      exhibitionCaseback: true,
    });
    let mainplateOk: ShapeId | null = null;
    let reimportedStepId: ShapeId | null = null;
    try {
      expect(watchCase.allValid).toBe(true);
      expect(watchCase.parts).toHaveLength(4); // case-middle, bezel, crown, exhibition caseback
      expect(watchCase.totalVolumeMm3).toBeGreaterThan(2000);

      // Verify horology 1e-4 mm precision tolerances on every watch case solid
      for (const part of watchCase.parts) {
        const tols = kernel.getShapeMaxTolerances(part.shapeId);
        expect(tols.maxToleranceMm).toBeLessThanOrEqual(1e-4);
      }

      // Verify case-middle has cylindrical OD/ID/bores AND curved lug flanks (not plain extruded boxes)
      const caseMid = watchCase.parts.find((p) => p.role === 'case-middle')!;
      const midFaces = kernel.getFaceDescriptors(caseMid.shapeId);
      expect(midFaces.filter((f) => f.surfaceKind === 'cylinder').length).toBeGreaterThanOrEqual(8);

      // Verify fluted crown has 16 longitudinal knurling flutes
      const crown = watchCase.parts.find((p) => p.role === 'crown')!;
      const crownFaces = kernel.getFaceDescriptors(crown.shapeId);
      expect(crownFaces.filter((f) => f.surfaceKind === 'cylinder').length).toBeGreaterThanOrEqual(16);

      // H8-T2: Ø36.65 mm case bore seats HG-3 Ø36.60 mm mainplate with exact 0.025 mm radial clearance
      const radialClearanceMm =
        (watchCase.movementBoreDiameterMm - HG3_ENVELOPE_SPECS.mainplateDiameterMm) * 0.5;
      expect(Math.abs(radialClearanceMm - 0.025)).toBeLessThanOrEqual(1e-9);

      // Verify 0 solid interference when seating the Ø36.60 mm HG-3 mainplate inside Ø36.65 mm case bore
      mainplateOk = kernel.createCylinder({
        radius: HG3_ENVELOPE_SPECS.mainplateDiameterMm * 0.5,
        height: HG3_ENVELOPE_SPECS.mainplateThicknessMm,
        origin: [0, 0, 0.5],
      });
      const seatDoc = makeCaseMainplateAssemblyDoc('hg1-hg3-seat-check', 'hg3-mainplate');
      const seatReport = checkAssemblyInterference(
        kernel,
        seatDoc,
        new Map<string, ShapeId>([
          ['case-middle', caseMid.shapeId],
          ['hg3-mainplate', mainplateOk],
        ]),
        { includeClearPairs: true },
      );
      expect(seatReport.interferenceCount).toBe(0);
      expect(seatReport.minClearanceMm).not.toBeNull();
      expect(Math.abs(seatReport.minClearanceMm! - 0.025)).toBeLessThanOrEqual(1e-4);

      // H8-T2: K-08 STEP AP242 round-trip volume error <= 1e-6 rel on sculpted case middle
      const origVolMm3 = kernel.getVolume(caseMid.shapeId);
      const stepExport = exportStepWithCaxIf(kernel, caseMid.shapeId, {
        schema: 'AP242',
        bodyName: 'HG1_Watch_Case_Middle_40mm',
      });
      expect(stepExport.stepText).toContain('AP242');
      reimportedStepId = kernel.importStep(stepExport.stepText);
      expect(kernel.isValidShape(reimportedStepId)).toBe(true);
      const reimportedVolMm3 = kernel.getVolume(reimportedStepId);
      const relVolErr = Math.abs(reimportedVolMm3 - origVolMm3) / origVolMm3;
      expect(relVolErr).toBeLessThanOrEqual(1e-6);
    } finally {
      if (reimportedStepId !== null) kernel.releaseShape(reimportedStepId);
      if (mainplateOk !== null) kernel.releaseShape(mainplateOk);
      watchCase.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 90_000);

  it('negative-control trap: oversized Ø36.70 mm movement flags solid interference against Ø36.65 mm watch case seat (P-13 = 0)', () => {
    const watchCase = buildWatchCase3D(kernel, {
      caseDiameterMm: 40.0,
      movementBoreDiameterMm: 36.65,
      lugWidthMm: 20.0,
    });
    let oversizedMainplate: ShapeId | null = null;
    try {
      const caseMid = watchCase.parts.find((p) => p.role === 'case-middle')!;
      // Ø36.70 mm exceeds Ø36.65 mm case bore by 0.025 mm radially -> MUST flag interference!
      oversizedMainplate = kernel.createCylinder({
        radius: 36.7 / 2,
        height: HG3_ENVELOPE_SPECS.mainplateThicknessMm,
        origin: [0, 0, 0.5],
      });
      const clashDoc = makeCaseMainplateAssemblyDoc('hg1-oversized-movement-trap', 'oversized-mp');
      const clashReport = checkAssemblyInterference(
        kernel,
        clashDoc,
        new Map<string, ShapeId>([
          ['case-middle', caseMid.shapeId],
          ['oversized-mp', oversizedMainplate],
        ]),
      );
      expect(clashReport.interferenceCount).toBeGreaterThanOrEqual(1);
      expect(clashReport.pairs.some((p) => p.status === 'interference' && p.overlapVolumeMm3 > 0)).toBe(true);
    } finally {
      if (oversizedMainplate !== null) kernel.releaseShape(oversizedMainplate);
      watchCase.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 60_000);

  it('builds lean 3D Watch Movement visual assembly (17 jewels, Ø36.60 mm mainplate, all valid, P-13 = 0)', () => {
    const mv = buildWatchMovement3D(kernel, 0.8);
    try {
      expect(mv.allValid).toBe(true);
      expect(mv.mainplateDiameterMm).toBe(36.6);
      expect(mv.jewelCount).toBe(17);
      expect(mv.groups.length).toBeGreaterThanOrEqual(10);
      expect(mv.totalVolumeMm3).toBeGreaterThan(1000);
    } finally {
      mv.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 60_000);

  it('builds upgraded HG-3 movement with sculpted curved bridges (zero rectangular bridges) + 3-spoke balance wheel + 0 clashes', () => {
    const hg3 = buildHg3MovementAssembly(kernel, {
      kinematicSteps: 12,
      includeStepExport: false,
    });
    try {
      expect(hg3.allPrototypesValid).toBe(true);
      expect(hg3.staticInterference.interferenceCount).toBe(0);
      expect(hg3.jewelCount).toBe(17);

      // Every horological bridge must have curved circular-arc outer profiles (cylindrical wall faces >= 5)
      for (const bridgeKey of ['hg3-bridge-barrel', 'hg3-bridge-train', 'hg3-cock-balance']) {
        const shapeId = hg3.prototypeShapes.get(bridgeKey)!;
        expect(shapeId).toBeDefined();
        const curvedWalls = kernel
          .getFaceDescriptors(shapeId)
          .filter((f) => f.surfaceKind === 'cylinder');
        expect(curvedWalls.length).toBeGreaterThanOrEqual(5);
      }

      // 3-spoke oscillating balance wheel must exist and be valid with curved spoke sector cutouts
      const balWheelId = hg3.prototypeShapes.get('hg3-balance-wheel')!;
      expect(balWheelId).toBeDefined();
      expect(kernel.isValidShape(balWheelId)).toBe(true);
      const balFaces = kernel.getFaceDescriptors(balWheelId);
      expect(balFaces.filter((f) => f.surfaceKind === 'cylinder').length).toBeGreaterThanOrEqual(5);
    } finally {
      hg3.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 90_000);
});
