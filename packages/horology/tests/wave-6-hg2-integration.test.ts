import { describe, expect, it } from 'vitest';
import {
  checkShapePdq,
  createOcctWasmKernel,
  type PlanarCurve2DSegment,
  type ShapeId,
} from '@sjcad/kernel';
import {
  checkAssemblyInterference,
  computeAssemblyMassProperties,
  computeCachedPartBomMetrics,
  createSE3,
  eulerXYZToRotationMatrix,
  extractAssemblyBom,
  identityMat3,
  se3ToAffineMatrix3x4,
  type AssemblyDocument,
  type ComponentInstance,
  type PartDefinition,
  type PartMassProperties,
  type SE3Transform,
} from '@sjcad/assembly';
import {
  createManufacturingSetupSheet,
  exportAssemblyToXcafStep,
  findForbiddenCncCodeTokens,
  renderSetupSheetMarkdown,
  type AssemblyXcafExportTree,
} from '@sjcad/interchange';
import {
  analyzeVda4955SubThresholdFeatures,
  analyzeWatchGearPairDepthing,
  buildFrictionJewelSolid,
  buildSteadyPinSolid,
  buildWatchArbor,
  buildWatchGear3D,
  buildWatchMicroScrewSolid,
  buildWatchPlateOrBridge,
  evaluateJewelBearingFit,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  verifyWatchGearPairMeshCycle,
  type AxialEndshakeStackInput,
  type JewelBearingSpec,
  type SteadyPinPatternSpec,
  type WatchPlateScrewHoleSpec,
} from '../src/index.js';

function pose(x: number, y: number, z: number, rz = 0): SE3Transform {
  return createSE3(rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(0, 0, rz), [x, y, z]);
}

describe('Wave 6 Combined HG-2 Integration (Track A Epicycloidal Gears/Plates/H-06 + Track B Jewels/Micro-Fasteners + Assembly/Interchange)', () => {
  it(
    'closes HG-2 end-to-end through @sjcad/horology root barrel with 0 clashes, H-06 VDA 4955 advisory, AP242 STEP & 0 G-code turning handoff',
    async () => {
      const kernel = await createOcctWasmKernel();
      const prototypes = new Map<string, ShapeId>();

      try {
        // 1. Track A depthing & m = 0.05 mm 60T spoked epicycloidal watch wheel x 10T pinion.
        const moduleMm = 0.05;
        const wheelTeeth = 60;
        const pinionTeeth = 10;
        const depthing = analyzeWatchGearPairDepthing({
          moduleMm,
          wheelTeeth,
          pinionTeeth,
        });
        const centerDistMm = depthing.operatingCenterDistanceMm;
        expect(centerDistMm).toBeGreaterThan(1.7);

        const wheel = buildWatchGear3D(kernel, {
          mode: 'epicycloid',
          role: 'wheel',
          moduleMm,
          teeth: wheelTeeth,
          matingTeeth: pinionTeeth,
          thicknessMm: 0.20,
          boreDiameterMm: 0.50,
          spokes: {
            count: 5,
            hubDiameterMm: 0.84,
            rimWidthMm: 0.24,
            spokeWidthMm: 0.16,
          },
        });
        prototypes.set('hg2-epi-wheel-60t', wheel.shapeId);
        expect(wheel.isValid).toBe(true);
        expect(wheel.maxToleranceMm).toBeLessThanOrEqual(1e-4);

        const pinion = buildWatchGear3D(kernel, {
          mode: 'epicycloid',
          role: 'pinion',
          moduleMm,
          teeth: pinionTeeth,
          matingTeeth: wheelTeeth,
          thicknessMm: 0.20,
          boreDiameterMm: 0.16,
        });
        prototypes.set('hg2-epi-pinion-10t', pinion.shapeId);
        expect(pinion.isValid).toBe(true);
        expect(pinion.maxToleranceMm).toBeLessThanOrEqual(1e-4);

        // 2. Track A 12-step direct Common(fuzzy=0) mesh cycle + H-06 VDA 4955 report + X-13 horology PDQ.
        const meshCycle = verifyWatchGearPairMeshCycle(kernel, wheel.shapeId, pinion.shapeId, {
          wheelTeeth,
          pinionTeeth,
          centerDistanceMm: centerDistMm,
          steps: 12,
          pinionInitialPhaseRad: depthing.meshingPinionPhaseRad,
        });
        expect(meshCycle.passed).toBe(true);
        expect(meshCycle.interferenceStepCount).toBe(0);
        expect(meshCycle.maxOverlapVolumeMm3).toBe(0);

        const wheelVda = analyzeVda4955SubThresholdFeatures(kernel, wheel.shapeId);
        expect(wheelVda.hasWarnings).toBe(true);
        expect(wheelVda.subThresholdEdgeCount).toBe(120);
        expect(checkShapePdq(kernel, wheel.shapeId, 'horology').ok).toBe(true);
        expect(checkShapePdq(kernel, pinion.shapeId, 'horology').ok).toBe(true);

        // 3. Track B friction-jewel press-fit / sideshake / endshake verification + 3D jewel solids.
        const wheelJewelSpec: JewelBearingSpec = {
          id: 'hg2-int-wheel-jewel',
          jewelOdMm: 1.00,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.140,
          pivotDiameterMm: 0.130,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        };
        const wheelEndshake: AxialEndshakeStackInput = {
          mainplateSeatZMm: 0.60,
          mainplateSeatTolMm: [-0.002, 0.002],
          bridgeStandHeightMm: 1.20,
          bridgeStandTolMm: [-0.002, 0.002],
          arborShoulderToShoulderMm: 1.30,
          arborShoulderTolMm: [-0.002, 0.002],
          lowerJewelProtrusionMm: 0.24,
          lowerJewelTolMm: [-0.001, 0.001],
          upperJewelProtrusionMm: 0.24,
          upperJewelTolMm: [-0.001, 0.001],
        };
        const pinionJewelSpec: JewelBearingSpec = {
          id: 'hg2-int-pinion-jewel',
          jewelOdMm: 0.80,
          jewelThicknessMm: 0.22,
          jewelHoleDiameterMm: 0.120,
          pivotDiameterMm: 0.110,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        };
        const pinionEndshake: AxialEndshakeStackInput = {
          mainplateSeatZMm: 0.60,
          mainplateSeatTolMm: [-0.002, 0.002],
          bridgeStandHeightMm: 1.20,
          bridgeStandTolMm: [-0.002, 0.002],
          arborShoulderToShoulderMm: 1.34,
          arborShoulderTolMm: [-0.002, 0.002],
          lowerJewelProtrusionMm: 0.22,
          lowerJewelTolMm: [-0.001, 0.001],
          upperJewelProtrusionMm: 0.22,
          upperJewelTolMm: [-0.001, 0.001],
        };

        const wheelFit = evaluateJewelBearingFit(wheelJewelSpec, wheelEndshake);
        const pinionFit = evaluateJewelBearingFit(pinionJewelSpec, pinionEndshake);
        expect(wheelFit.sourceTag).toBe('reference-default');
        expect(wheelFit.allWithinSpecWorstCase).toBe(true);
        expect(wheelFit.allWithinSpecRss).toBe(true);
        expect(pinionFit.allWithinSpecWorstCase).toBe(true);
        expect(pinionFit.allWithinSpecRss).toBe(true);

        const wheelJewel = buildFrictionJewelSolid(kernel, wheelJewelSpec);
        prototypes.set('hg2-wheel-jewel', wheelJewel.shapeId);
        const pinionJewel = buildFrictionJewelSolid(kernel, pinionJewelSpec);
        prototypes.set('hg2-pinion-jewel', pinionJewel.shapeId);
        expect(wheelJewel.isValid).toBe(true);
        expect(pinionJewel.isValid).toBe(true);

        // 4. Track B asymmetric steady pins & S0.8 bridge screws adapted directly into Track A's WatchPlateScrewHoleSpec!
        const steadyPinSpec: SteadyPinPatternSpec = {
          pins: [
            { id: 'pin-a', centerXY: [-2.2, 2.4], diameterMm: 0.45, lengthMm: 2.0, fitDesignation: 'H7/m6' },
            { id: 'pin-b', centerXY: [3.6, -2.0], diameterMm: 0.60, lengthMm: 2.0, fitDesignation: 'H7/p6' },
          ],
          enforceAsymmetricFoolproof: true,
        };
        const pinCheck = validateSteadyPinPattern(steadyPinSpec);
        expect(pinCheck.valid).toBe(true);
        expect(pinCheck.is180DegSymmetric).toBe(false);

        const screwHoles: readonly WatchPlateScrewHoleSpec[] = [
          toPlateScrewHoleSpec({ id: 'bridge-s1', centerXY: [-2.4, -2.4], designation: 'S0.8', role: 'clearance' }),
          toPlateScrewHoleSpec({ id: 'bridge-s2', centerXY: [3.6, 2.4], designation: 'S0.8', role: 'clearance' }),
        ];

        const pinASolid = buildSteadyPinSolid(kernel, 0.45, 2.0);
        prototypes.set('hg2-pin-a', pinASolid.shapeId);
        const pinBSolid = buildSteadyPinSolid(kernel, 0.60, 2.0);
        prototypes.set('hg2-pin-b', pinBSolid.shapeId);
        const screwSolid = buildWatchMicroScrewSolid(kernel, 'S0.8', 2.2);
        prototypes.set('hg2-screw-s08', screwSolid.shapeId);
        expect(pinASolid.isValid && pinBSolid.isValid && screwSolid.isValid).toBe(true);

        // 5. Track A watch arbors + mainplate & bridge blanks (composed directly with Track B specs).
        const wheelArbor = buildWatchArbor(kernel, {
          steps: [
            { id: 'lower-pivot', diameterMm: 0.130, lengthMm: 0.53, role: 'pivot' },
            { id: 'wheel-seat', diameterMm: 0.490, lengthMm: 1.04, role: 'wheel_seat' },
            { id: 'upper-pivot', diameterMm: 0.130, lengthMm: 0.48, role: 'pivot' },
          ],
          origin: [0, 0, 0.15],
        });
        prototypes.set('hg2-wheel-arbor', wheelArbor.shapeId);

        const pinionArbor = buildWatchArbor(kernel, {
          steps: [
            { id: 'lower-pivot', diameterMm: 0.110, lengthMm: 0.53, role: 'pivot' },
            { id: 'pinion-seat', diameterMm: 0.152, lengthMm: 1.04, role: 'pinion_body' },
            { id: 'upper-pivot', diameterMm: 0.110, lengthMm: 0.48, role: 'pivot' },
          ],
          origin: [0, 0, 0.15],
        });
        prototypes.set('hg2-pinion-arbor', pinionArbor.shapeId);
        expect(wheelArbor.isValid && pinionArbor.isValid).toBe(true);

        const plateOuterLoop: readonly PlanarCurve2DSegment[] = [
          { kind: 'circle', center: [0.8, 0], radius: 5.2, ccw: true },
        ];
        const sharedJewelHoles = [
          { id: 'wheel-jewel-seat', centerXY: [0, 0] as const, boreDiameterMm: wheelJewelSpec.jewelOdMm + 0.01 },
          { id: 'pinion-jewel-seat', centerXY: [centerDistMm, 0] as const, boreDiameterMm: pinionJewelSpec.jewelOdMm + 0.01 },
        ];
        const sharedPinHoles = steadyPinSpec.pins.map((p) => ({
          id: p.id,
          centerXY: p.centerXY,
          diameterMm: p.diameterMm + 0.01,
          depthMm: 0.60,
        }));

        const mainplate = buildWatchPlateOrBridge(kernel, {
          kind: 'mainplate',
          thicknessMm: 0.60,
          outerLoop: plateOuterLoop,
          jewelHoles: sharedJewelHoles,
          steadyPins: sharedPinHoles,
          screwHoles: screwHoles.map((s) => ({
            ...s,
            boreDiameterMm: s.boreDiameterMm + 0.02,
            counterboreDiameterMm: undefined,
            counterboreDepthMm: undefined,
          })),
        });
        prototypes.set('hg2-mainplate', mainplate.shapeId);

        const bridge = buildWatchPlateOrBridge(kernel, {
          kind: 'bridge',
          thicknessMm: 0.50,
          outerLoop: plateOuterLoop,
          jewelHoles: sharedJewelHoles,
          steadyPins: sharedPinHoles.map((p) => ({ ...p, depthMm: 0.50 })),
          screwHoles: screwHoles.map((s) => ({
            ...s,
            boreDiameterMm: s.boreDiameterMm + 0.02,
            counterboreDiameterMm: undefined,
            counterboreDepthMm: undefined,
          })),
        });
        prototypes.set('hg2-bridge', bridge.shapeId);
        expect(mainplate.isValid && bridge.isValid).toBe(true);

        // 6. Compose full @sjcad/assembly document (14 instances), verify 0 clashes, BOM, mass, AP242 STEP & H-07 setup sheet.
        const matBrass = { id: 'cuzn37-brass', name: 'CuZn37 Brass', densityGPerCm3: 8.45 };
        const matSteel = { id: '20ap-steel', name: '20AP Pivot Steel', densityGPerCm3: 7.85 };
        const matRuby = { id: 'synthetic-ruby', name: 'Synthetic Ruby', densityGPerCm3: 3.98 };
        const matGermanSilver = { id: 'german-silver', name: 'CuNi18Zn20 German Silver', densityGPerCm3: 8.70 };
        const parts: Record<string, PartDefinition> = {
          'hg2-epi-wheel-60t': { id: 'hg2-epi-wheel-60t', name: 'Epicycloidal Wheel 60T m=0.05', partNumber: 'HG2-WHL-60T', material: matBrass },
          'hg2-epi-pinion-10t': { id: 'hg2-epi-pinion-10t', name: 'Epicycloidal Pinion 10T m=0.05', partNumber: 'HG2-PIN-10T', material: matSteel },
          'hg2-wheel-arbor': { id: 'hg2-wheel-arbor', name: 'Stepped Wheel Arbor', partNumber: 'HG2-ARB-001', material: matSteel },
          'hg2-pinion-arbor': { id: 'hg2-pinion-arbor', name: 'Stepped Pinion Arbor', partNumber: 'HG2-ARB-002', material: matSteel },
          'hg2-wheel-jewel': { id: 'hg2-wheel-jewel', name: 'Friction Jewel OD 1.00 (Ruby)', partNumber: 'HG2-JWL-100', material: matRuby },
          'hg2-pinion-jewel': { id: 'hg2-pinion-jewel', name: 'Friction Jewel OD 0.80 (Ruby)', partNumber: 'HG2-JWL-080', material: matRuby },
          'hg2-mainplate': { id: 'hg2-mainplate', name: 'Watch Mainplate Blank', partNumber: 'HG2-PLT-001', material: matGermanSilver },
          'hg2-bridge': { id: 'hg2-bridge', name: 'Train Wheel Bridge', partNumber: 'HG2-BRG-001', material: matGermanSilver },
          'hg2-pin-a': { id: 'hg2-pin-a', name: 'Steady Pin A Ø0.45', partNumber: 'HG2-SPN-045', material: matSteel },
          'hg2-pin-b': { id: 'hg2-pin-b', name: 'Steady Pin B Ø0.60', partNumber: 'HG2-SPN-060', material: matSteel },
          'hg2-screw-s08': { id: 'hg2-screw-s08', name: 'Watch Bridge Screw S0.8', partNumber: 'HG2-SCR-S08', material: matSteel },
        };

        const children: ComponentInstance[] = [
          { id: 'mainplate', name: 'Mainplate', targetKind: 'part', targetId: 'hg2-mainplate', transform: pose(0, 0, 0), grounded: true, suppressed: false, visible: true },
          { id: 'bridge', name: 'Train Bridge', targetKind: 'part', targetId: 'hg2-bridge', transform: pose(0, 0, 1.80), grounded: true, suppressed: false, visible: true },
          { id: 'wheel-60t', name: 'Epicycloidal Wheel 60T', targetKind: 'part', targetId: 'hg2-epi-wheel-60t', transform: pose(0, 0, 1.10), grounded: false, suppressed: false, visible: true },
          { id: 'pinion-10t', name: 'Epicycloidal Pinion 10T', targetKind: 'part', targetId: 'hg2-epi-pinion-10t', transform: pose(centerDistMm, 0, 1.10, depthing.meshingPinionPhaseRad), grounded: false, suppressed: false, visible: true },
          { id: 'wheel-arbor', name: 'Wheel Arbor', targetKind: 'part', targetId: 'hg2-wheel-arbor', transform: pose(0, 0, 0), grounded: false, suppressed: false, visible: true },
          { id: 'pinion-arbor', name: 'Pinion Arbor', targetKind: 'part', targetId: 'hg2-pinion-arbor', transform: pose(centerDistMm, 0, 0), grounded: false, suppressed: false, visible: true },
          { id: 'wjewel-lo', name: 'Wheel Lower Jewel', targetKind: 'part', targetId: 'hg2-wheel-jewel', transform: pose(0, 0, 0.18), grounded: false, suppressed: false, visible: true },
          { id: 'wjewel-hi', name: 'Wheel Upper Jewel', targetKind: 'part', targetId: 'hg2-wheel-jewel', transform: pose(0, 0, 1.93), grounded: false, suppressed: false, visible: true },
          { id: 'pjewel-lo', name: 'Pinion Lower Jewel', targetKind: 'part', targetId: 'hg2-pinion-jewel', transform: pose(centerDistMm, 0, 0.19), grounded: false, suppressed: false, visible: true },
          { id: 'pjewel-hi', name: 'Pinion Upper Jewel', targetKind: 'part', targetId: 'hg2-pinion-jewel', transform: pose(centerDistMm, 0, 1.94), grounded: false, suppressed: false, visible: true },
          { id: 'pin-a', name: 'Steady Pin A', targetKind: 'part', targetId: 'hg2-pin-a', transform: pose(-2.2, 2.4, 0.15), grounded: false, suppressed: false, visible: true },
          { id: 'pin-b', name: 'Steady Pin B', targetKind: 'part', targetId: 'hg2-pin-b', transform: pose(3.6, -2.0, 0.15), grounded: false, suppressed: false, visible: true },
          { id: 'screw-1', name: 'Bridge Screw 1', targetKind: 'part', targetId: 'hg2-screw-s08', transform: pose(-2.4, -2.4, 2.32), grounded: false, suppressed: false, visible: true },
          { id: 'screw-2', name: 'Bridge Screw 2', targetKind: 'part', targetId: 'hg2-screw-s08', transform: pose(3.6, 2.4, 2.32), grounded: false, suppressed: false, visible: true },
        ];

        const doc: AssemblyDocument = {
          id: 'hg-2-combined-watch-train',
          name: 'HG-2 Combined Watch Wheel-Pinion Train Subassembly',
          precisionProfile: 'horology',
          rootAssemblyId: 'root',
          parts,
          assemblies: {
            root: { id: 'root', name: 'HG-2 Combined Watch Train', children },
          },
        };

        // Non-gear pairs checked via 3-stage checkAssemblyInterference; gear-gear certified by 12-step Common(fuzzy=0) above.
        const gearInstanceIds = new Set(['wheel-60t', 'pinion-10t']);
        const nonGearInterference = checkAssemblyInterference(kernel, doc, prototypes, {
          pairFilter: (aPath, bPath) => !(gearInstanceIds.has(aPath) && gearInstanceIds.has(bPath)),
        });
        expect(nonGearInterference.interferenceCount).toBe(0);

        const bomMetrics = computeCachedPartBomMetrics(kernel, doc, prototypes);
        const bom = extractAssemblyBom(doc, bomMetrics);
        expect(bom.totalInstanceCount).toBe(14);
        expect(bom.rows).toHaveLength(11);

        const massCache = new Map<string, PartMassProperties>();
        for (const [partId, entry] of bomMetrics.entries()) {
          if (entry.massProperties !== undefined) {
            massCache.set(partId, entry.massProperties);
          }
        }
        const mass = computeAssemblyMassProperties(doc, massCache);
        expect(mass.volumeMm3).toBeGreaterThan(0);
        expect(mass.massGrams).toBeGreaterThan(0);

        const xcafTree: AssemblyXcafExportTree = {
          roots: [
            {
              name: doc.name,
              assembly: true,
              children: children.map((child) => ({
                name: child.name,
                shapeId: prototypes.get(child.targetId)!,
                matrix3x4: se3ToAffineMatrix3x4(child.transform),
              })),
            },
          ],
        };
        const stepExport = exportAssemblyToXcafStep(kernel, xcafTree, { schema: 'AP242' });
        expect(stepExport.leafCount).toBe(14);
        expect(stepExport.audit.valid).toBe(true);
        expect(stepExport.stepText).toContain('ISO-10303-21;');

        const setupSheet = createManufacturingSetupSheet({
          documentTitle: 'HG-2 Combined Watch Wheel-Pinion Train',
          partName: 'HG-2 Epicycloidal Wheel/Pinion & Jeweled Plate Set',
          xcafBodyName: 'Mainplate',
          precisionProfileId: 'horology',
          machineMode: 'turning-handoff',
          rawStock: {
            materialGrade: 'CuNi18Zn20 German Silver / CuZn37 Brass / 20AP Pivot Steel',
            stockForm: 'round',
            widthMm: 12.0,
            depthMm: 12.0,
            heightMm: 3.0,
          },
          datum: {
            wcsCode: 'MANUAL-DRO-ZERO',
            originMm: [0, 0, 0],
            description: 'Wheel arbor rotational axis (X=0, Y=0); mainplate lower datum Z=0.',
            xcafDatumFaceNames: ['Mainplate', 'Train Bridge'],
          },
          criticalTolerances: [
            {
              id: 'TOL-JWL-WHEEL-PRESS',
              xcafTargetName: 'Mainplate',
              featureDescription: `Wheel Jewel Reamed Pocket (${wheelFit.sourceTag}, 0.010 mm press-fit)`,
              nominalMm: wheelFit.pressFit.holeDiameterMm,
              plusToleranceMm: 0.0015,
              minusToleranceMm: -0.0015,
              inspectionMethod: 'Seitz jewel gauge / optical comparator',
            },
            {
              id: 'TOL-VDA-4955',
              xcafTargetName: 'Epicycloidal Wheel 60T',
              featureDescription: wheelVda.advisoryMessage,
              nominalMm: wheelVda.minEdgeLengthMm ?? 0.0136,
              plusToleranceMm: 0.001,
              minusToleranceMm: -0.001,
              inspectionMethod: 'Configure downstream STEP importer healing <= 0.001 mm',
            },
          ],
          operations: [
            {
              stepNumber: 1,
              operationName: 'Swiss-type turning handoff for arbors & pinion (H-07 DECLARED-GAP)',
              toolDescription: 'Subcontract Swiss-type sliding-head lathe + Jacot pivot burnisher',
              notes: 'H-07 DECLARED-GAP: Tier-1 STEP AP242 + dimensional setup sheet handoff.',
            },
          ],
          notes: [
            'H-07 DECLARED-GAP: Swiss-type turning G-code CAM omitted by ADR 011/016.',
            wheelVda.advisoryMessage,
          ],
        });

        const markdown = renderSetupSheetMarkdown(setupSheet);
        expect(markdown).toContain('H-07 DECLARED-GAP');
        expect(markdown).toContain('VDA 4955');
        expect(findForbiddenCncCodeTokens(markdown)).toEqual([]);
      } finally {
        for (const id of Array.from(prototypes.values()).reverse()) {
          kernel.releaseShape(id);
        }
        prototypes.clear();
        expect(kernel.getActiveShapeCount()).toBe(0);
        expect(kernel.getWasmShapeCount()).toBe(0);
        kernel.dispose();
      }
    },
    45_000,
  );
});
