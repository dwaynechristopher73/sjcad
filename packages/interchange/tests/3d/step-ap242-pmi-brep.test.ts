import { createHash } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type AffineMatrix3x4,
  type BRepKernel,
  type ShapeId,
} from '@sjcad/kernel';
import {
  extractCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
} from '../../src/3d/cax-if-postprocessor.js';
import { auditStepSyntax, measureShapeGeometry } from '../../src/3d/step-roundtrip.js';
import {
  auditStepAp242SemanticPmiText,
  compareStepAp242PmiRoundTrip,
  type StepAp242PmiPayload,
} from '../../src/3d/step-ap242-pmi.js';
import {
  exportStepAp242WithSemanticPmi,
  verifyStepAp242SemanticPmiRoundTrip,
} from '../../src/3d/step-ap242-pmi-brep.js';

function sha256Hex(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function findPlanarFaceIndex(
  kernel: BRepKernel,
  shapeId: ShapeId,
  normal: readonly [number, number, number],
): number {
  const faces = kernel.getFaceDescriptors(shapeId);
  const found = faces.find(
    (f) =>
      f.surfaceKind === 'plane' &&
      f.normal[0] * normal[0] + f.normal[1] * normal[1] + f.normal[2] * normal[2] >= 0.999,
  );
  if (found === undefined) {
    throw new Error(`Planar face not found for normal [${normal.join(', ')}]`);
  }
  return found.faceIndex;
}

function findCylindricalFaceIndex(kernel: BRepKernel, shapeId: ShapeId): number {
  const faces = kernel.getFaceDescriptors(shapeId);
  const cyls = faces.filter((f) => f.surfaceKind === 'cylinder');
  if (cyls.length === 0) {
    throw new Error('Cylindrical face not found on solid');
  }
  // Smallest area cylinder = inner bore when outer body is also cylindrical (e.g. horology mainplate)
  cyls.sort((a, b) => a.area - b.area);
  return cyls[0]!.faceIndex;
}

/** Build an MG-3 machined fixture plate (120 x 80 x 15 mm) with 4-hole bolt pattern. */
function buildMg3FixturePlate(kernel: BRepKernel): ShapeId {
  const plate = kernel.createBox({ width: 120, depth: 80, height: 15 });
  const holeCenters: readonly (readonly [number, number])[] = [
    [25, 20],
    [95, 20],
    [95, 60],
    [25, 60],
  ];
  const holes: ShapeId[] = [];
  try {
    for (const [hx, hy] of holeCenters) {
      holes.push(
        kernel.createCylinder({
          radius: 5,
          height: 25,
          origin: [hx, hy, -5],
        }),
      );
    }
    return kernel.booleanCut(plate, holes, 1e-3);
  } finally {
    for (const h of holes) {
      kernel.releaseShape(h);
    }
    kernel.releaseShape(plate);
  }
}

/** Build an HG-2 horology mainplate (Ø30 mm x 2.0 mm) with Ø1.200 mm jewel seat bore. */
function buildHg2HorologyMainplate(kernel: BRepKernel): ShapeId {
  const disc = kernel.createCylinder({ radius: 15, height: 2 });
  const jewelBore = kernel.createCylinder({ radius: 0.6, height: 6, origin: [0, 0, -2] });
  try {
    return kernel.booleanCut(disc, [jewelBore], 1e-4);
  } finally {
    kernel.releaseShape(disc);
    kernel.releaseShape(jewelBore);
  }
}

describe('X-04 STEP AP242 Semantic PMI B-Rep Verification & Brief H16-T4 Metrology Traps', () => {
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

  it('X-04: STEP AP242 semantic PMI round-trip across all 7 GD&T characteristics, Ø, RFS/MMC/LMC, [A][B][C], 0.1 µm horology & CAx-IF GVP [value=1e-9]', () => {
    // 1. MG-3 Machined Fixture Plate (120 x 80 x 15 mm, 4-hole bolt circle, machining profile)
    const mg3Plate = buildMg3FixturePlate(kernel);
    // 2. HG-2 Horology Mainplate (Ø30 mm x 2.0 mm w/ Ø1.200 mm jewel bore, horology 0.1 µm profile)
    const hg2Plate = buildHg2HorologyMainplate(kernel);
    // 3. Leather Panel (200 x 120 x 2.4 mm, leather 0.05 mm profile)
    const leatherPanel = kernel.createBox({ width: 200, depth: 120, height: 2.4 });

    let maxObservedTolErrorMm = 0;

    try {
      const fA = findPlanarFaceIndex(kernel, mg3Plate, [0, 0, -1]);
      const fB = findPlanarFaceIndex(kernel, mg3Plate, [0, -1, 0]);
      const fC = findPlanarFaceIndex(kernel, mg3Plate, [-1, 0, 0]);
      const fTop = findPlanarFaceIndex(kernel, mg3Plate, [0, 0, 1]);
      const fSide = findPlanarFaceIndex(kernel, mg3Plate, [1, 0, 0]);
      const fBore = findCylindricalFaceIndex(kernel, mg3Plate);

      const mg3Payload: StepAp242PmiPayload = {
        partName: 'MG3_FixturePlate',
        precisionProfile: 'machining',
        datums: [
          { label: 'A', description: 'Bottom mounting plane', identification: 'A', faceIndex: fA },
          { label: 'B', description: 'Front bank edge', identification: 'B', faceIndex: fB },
          { label: 'C', description: 'Left stop edge', identification: 'C', faceIndex: fC },
        ],
        frames: [
          {
            id: 'MG3_01_FLAT',
            characteristic: 'flatness',
            toleranceMm: 0.01,
            diameterZone: false,
            modifier: 'RFS',
            faceIndex: fA,
          },
          {
            id: 'MG3_02_PERP_AB',
            characteristic: 'perpendicularity',
            toleranceMm: 0.025,
            diameterZone: false,
            modifier: 'RFS',
            datums: [
              { label: 'A', modifier: 'RFS' },
              { label: 'B', modifier: 'MMC' },
            ],
            faceIndex: fSide,
          },
          {
            id: 'MG3_03_PERP_BA',
            characteristic: 'perpendicularity',
            toleranceMm: 0.012,
            diameterZone: false,
            modifier: 'LMC',
            datums: [
              { label: 'B', modifier: 'LMC' },
              { label: 'A', modifier: 'MMC' },
            ],
            faceIndex: fB,
          },
          {
            id: 'MG3_04_PAR',
            characteristic: 'parallelism',
            toleranceMm: 0.02,
            diameterZone: false,
            modifier: 'LMC',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: fTop,
          },
          {
            id: 'MG3_05_POS_ABC',
            characteristic: 'position',
            toleranceMm: 0.05,
            diameterZone: true,
            modifier: 'MMC',
            datums: [
              { label: 'A', modifier: 'RFS' },
              { label: 'B', modifier: 'MMC' },
              { label: 'C', modifier: 'RFS' },
            ],
            faceIndex: fBore,
          },
          {
            id: 'MG3_06_CONC',
            characteristic: 'concentricity',
            toleranceMm: 0.002,
            diameterZone: true,
            modifier: 'RFS',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: fBore,
          },
          {
            id: 'MG3_07_CRUN',
            characteristic: 'circular-runout',
            toleranceMm: 0.015,
            diameterZone: false,
            modifier: 'RFS',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: fBore,
          },
          {
            id: 'MG3_08_TRUN',
            characteristic: 'total-runout',
            toleranceMm: 0.02,
            diameterZone: false,
            modifier: 'RFS',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: fBore,
          },
        ],
      };

      const mg3Export = exportStepAp242WithSemanticPmi(kernel, mg3Plate, {
        pmi: mg3Payload,
        includeCaxIf: true,
        verifyRoundTrip: true,
        maxTolValueErrorMm: 1e-6,
      });

      expect(mg3Export.syntaxAudit.valid).toBe(true);
      expect(mg3Export.syntaxAudit.detectedSchema).toBe('AP242');
      expect(mg3Export.pmiAudit.valid).toBe(true);
      expect(mg3Export.pmiAudit.datumLetters).toEqual(['A', 'B', 'C']);
      expect(mg3Export.pmiAudit.datumEntityCount).toBe(3);
      expect(mg3Export.pmiAudit.detectedToleranceKeywords).toEqual([
        'CIRCULAR_RUNOUT_TOLERANCE',
        'CONCENTRICITY_TOLERANCE',
        'FLATNESS_TOLERANCE',
        'PARALLELISM_TOLERANCE',
        'PERPENDICULARITY_TOLERANCE',
        'POSITION_TOLERANCE',
        'TOTAL_RUNOUT_TOLERANCE',
      ]);
      expect(mg3Export.pmiAudit.hasMmcModifierEntity).toBe(true);
      expect(mg3Export.pmiAudit.hasLmcModifierEntity).toBe(true);
      expect(mg3Export.pmiAudit.hasDiameterZoneEntity).toBe(true);
      expect(mg3Export.pmiAudit.hasCaxIfValidationProperties).toBe(true);
      expect(mg3Export.pmiAudit.hasWallClockTimestamp).toBe(false);
      expect(mg3Export.caxIfConsistency?.passed).toBe(true);
      expect(mg3Export.caxIfConsistency?.maxRelativeError).toBeLessThanOrEqual(1e-6);

      expect(mg3Export.roundTrip?.passed).toBe(true);
      expect(mg3Export.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-9);
      expect(mg3Export.roundTrip?.geometryComparison?.passed).toBe(true);
      maxObservedTolErrorMm = Math.max(
        maxObservedTolErrorMm,
        mg3Export.roundTrip!.pmiDiff.maxToleranceValueErrorMm,
      );

      // Verify HG-2 horology mainplate at 0.0001 mm (0.1 µm) precision floor!
      const hgFaceA = findPlanarFaceIndex(kernel, hg2Plate, [0, 0, -1]);
      const hgJewelBore = findCylindricalFaceIndex(kernel, hg2Plate);
      const hg2Payload: StepAp242PmiPayload = {
        partName: 'HG2_Mainplate',
        precisionProfile: 'horology',
        datums: [
          { label: 'A', description: 'Mainplate reference plane', identification: 'A', faceIndex: hgFaceA },
        ],
        frames: [
          {
            id: 'HG2_FLAT_01UM',
            characteristic: 'flatness',
            toleranceMm: 0.0001,
            diameterZone: false,
            modifier: 'RFS',
            faceIndex: hgFaceA,
          },
          {
            id: 'HG2_CONC_JEWEL_01UM',
            characteristic: 'concentricity',
            toleranceMm: 0.0001,
            diameterZone: true,
            modifier: 'RFS',
            datums: [{ label: 'A', modifier: 'RFS' }],
            faceIndex: hgJewelBore,
          },
        ],
      };

      const hg2Export = exportStepAp242WithSemanticPmi(kernel, hg2Plate, {
        pmi: hg2Payload,
        includeCaxIf: true,
        verifyRoundTrip: true,
        maxTolValueErrorMm: 1e-6,
      });
      expect(hg2Export.syntaxAudit.valid).toBe(true);
      expect(hg2Export.pmiAudit.valid).toBe(true);
      expect(hg2Export.roundTrip?.passed).toBe(true);
      expect(hg2Export.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-9);
      expect(hg2Export.caxIfConsistency?.passed).toBe(true);
      maxObservedTolErrorMm = Math.max(
        maxObservedTolErrorMm,
        hg2Export.roundTrip!.pmiDiff.maxToleranceValueErrorMm,
      );

      // Verify Leather profile (0.05 mm) auto-proposed PMI export + round-trip
      const leatherExport = exportStepAp242WithSemanticPmi(kernel, leatherPanel, {
        partName: 'LeatherGussetPanel',
        precisionProfile: 'leather',
        includeCaxIf: true,
        verifyRoundTrip: true,
      });
      expect(leatherExport.syntaxAudit.valid).toBe(true);
      expect(leatherExport.pmiAudit.valid).toBe(true);
      expect(leatherExport.roundTrip?.passed).toBe(true);
      expect(leatherExport.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-9);
      maxObservedTolErrorMm = Math.max(
        maxObservedTolErrorMm,
        leatherExport.roundTrip!.pmiDiff.maxToleranceValueErrorMm,
      );

      // Certified bound matching [value=1e-9] literal in test title (<< 1e-6 mm X-04 gate)
      expect(maxObservedTolErrorMm).toBeLessThanOrEqual(1e-9);
    } finally {
      kernel.releaseShape(leatherPanel);
      kernel.releaseShape(hg2Plate);
      kernel.releaseShape(mg3Plate);
    }
  });

  it('Brief H16-T4 Trap #2: verifies X-04 PMI + X-02 CAx-IF GVP coexistence, A-07 assembly placement <= 1e-6 mm, and mutation/strip negative controls', () => {
    const basePart = buildMg3FixturePlate(kernel);
    const pinPart = kernel.createCylinder({ radius: 4, height: 18 });
    const importedIds: ShapeId[] = [];
    try {
      // 1. Export combined X-04 + X-02 CAx-IF GVP using auto-proposal on bore plate
      const exported = exportStepAp242WithSemanticPmi(kernel, basePart, {
        partName: 'CaxIfCoexistencePlate',
        precisionProfile: 'machining',
        includeCaxIf: true,
        verifyRoundTrip: true,
      });
      expect(exported.syntaxAudit.valid).toBe(true);
      expect(exported.syntaxAudit.errors).toEqual([]);
      expect(exported.pmiAudit.valid).toBe(true);
      expect(exported.pmiAudit.hasCaxIfValidationProperties).toBe(true);
      expect(exported.caxIfConsistency?.passed).toBe(true);
      expect(exported.caxIfConsistency?.maxRelativeError).toBeLessThanOrEqual(1e-6);
      expect(exported.roundTrip?.passed).toBe(true);

      // Negative control 2a: mutating a PMI tolerance value by +0.001 mm in the STEP text MUST fail X-04!
      const mutatedStep = exported.stepText.replace(
        /LENGTH_MEASURE\s*\(\s*(?:0\.05|5(?:\.0*)?[eE]-0?2)\s*\)/,
        'LENGTH_MEASURE(0.051)',
      );
      expect(mutatedStep).not.toBe(exported.stepText);
      const mutatedCheck = verifyStepAp242SemanticPmiRoundTrip(kernel, mutatedStep, exported.payload, {
        expectedMetrics: exported.metrics,
        maxTolValueErrorMm: 1e-6,
      });
      expect(mutatedCheck.passed).toBe(false);
      expect(mutatedCheck.pmiDiff.passed).toBe(false);
      expect(mutatedCheck.pmiDiff.maxToleranceValueErrorMm).toBeGreaterThan(5e-4);

      // Negative control 2b: stripping a DATUM entity from the STEP text MUST fail Part 21 audit!
      const strippedDatumStep = exported.stepText.replace(
        /#\d+\s*=\s*DATUM\s*\([^;]*'C'\s*\)\s*;/,
        '',
      );
      expect(strippedDatumStep).not.toBe(exported.stepText);
      const strippedAudit = auditStepAp242SemanticPmiText(strippedDatumStep, exported.payload);
      expect(strippedAudit.valid).toBe(false);
      expect(strippedAudit.errors.some((e) => e.includes("'C'"))).toBe(true);

      // 2. Combined A-07 assembly hierarchy placement (<= 1e-6 mm) + semantic PMI on child solid
      const asmBlock = kernel.createBox({ width: 80, depth: 60, height: 15 });
      const pinPlacement: AffineMatrix3x4 = [1, 0, 0, 25, 0, 1, 0, 20, 0, 0, 1, 15];
      const basePlacement: AffineMatrix3x4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      const fAsmA = findPlanarFaceIndex(kernel, asmBlock, [0, 0, -1]);
      const fAsmTop = findPlanarFaceIndex(kernel, asmBlock, [0, 0, 1]);

      let asmStep = '';
      try {
        asmStep = kernel.exportXcafStep(
          [
            {
              name: 'FixtureWithPinAssembly',
              assembly: true,
              children: [
                {
                  shapeId: asmBlock,
                  name: 'FixturePlate',
                  locationMatrix: basePlacement,
                  datums: [{ name: 'A', description: 'Base datum', identification: 'A', faceIndex: fAsmA }],
                  geomTolerances: [
                    { kind: 'flatness', valueMm: 0.01, faceIndex: fAsmA, name: 'ASM_FLAT_A' },
                    {
                      kind: 'parallelism',
                      valueMm: 0.05,
                      diameterZone: false,
                      modifier: 'RFS',
                      datumRefs: [{ name: 'A', modifier: 'RFS' }],
                      faceIndex: fAsmTop,
                      name: 'ASM_PAR_TOP',
                    },
                  ],
                },
                {
                  shapeId: pinPart,
                  name: 'DowelPin',
                  locationMatrix: pinPlacement,
                },
              ],
            },
          ],
          { schema: 'AP242' },
        );
      } finally {
        kernel.releaseShape(asmBlock);
      }

      expect(auditStepSyntax(asmStep, 'AP242').valid).toBe(true);
      const importedAsm = kernel.importXcafStep(asmStep);
      importedIds.push(...importedAsm.shapeIds);

      expect(importedAsm.roots).toHaveLength(1);
      const asmRoot = importedAsm.roots[0]!;
      expect(asmRoot.isAssembly).toBe(true);
      expect(asmRoot.children).toHaveLength(2);
      const pinChild = asmRoot.children.find((c) => c.name === 'DowelPin')!;
      for (let k = 0; k < 12; k += 1) {
        expect(Math.abs(pinChild.location[k]! - pinPlacement[k]!)).toBeLessThanOrEqual(1e-6);
      }
      const asmPmiDiff = compareStepAp242PmiRoundTrip(
        {
          partName: 'FixturePlate',
          precisionProfile: 'machining',
          datums: [{ label: 'A' }],
          frames: [
            { id: 'ASM_FLAT_A', characteristic: 'flatness', toleranceMm: 0.01 },
            {
              id: 'ASM_PAR_TOP',
              characteristic: 'parallelism',
              toleranceMm: 0.05,
              diameterZone: false,
              modifier: 'RFS',
              datums: [{ label: 'A', modifier: 'RFS' }],
            },
          ],
        },
        importedAsm.datums ?? [],
        importedAsm.geomTolerances ?? [],
        1e-6,
      );
      expect(asmPmiDiff.passed).toBe(true);
      expect(asmPmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-9);
    } finally {
      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      kernel.releaseShape(pinPart);
      kernel.releaseShape(basePart);
    }
  });

  it('Brief H16-T4 Trap #3: proves K-08 3x SHA-256 byte determinism, X-09 export->import->export idempotence <= 1e-6 mm, and P-13 = 0 on error paths', () => {
    const plate = buildMg3FixturePlate(kernel);
    let importedShapeId: ShapeId | null = null;
    try {
      const fA = findPlanarFaceIndex(kernel, plate, [0, 0, -1]);
      const fB = findPlanarFaceIndex(kernel, plate, [0, -1, 0]);
      const fBore = findCylindricalFaceIndex(kernel, plate);

      // Input-order-permuted payloads must yield byte-identical STEP AP242 output (K-08!)
      const payloadOrder1: StepAp242PmiPayload = {
        partName: 'DeterministicPlate',
        precisionProfile: 'machining',
        datums: [
          { label: 'A', faceIndex: fA },
          { label: 'B', faceIndex: fB },
        ],
        frames: [
          { id: 'F1', characteristic: 'flatness', toleranceMm: 0.01, faceIndex: fA },
          {
            id: 'F2',
            characteristic: 'position',
            toleranceMm: 0.05,
            diameterZone: true,
            modifier: 'MMC',
            datums: [
              { label: 'A', modifier: 'RFS' },
              { label: 'B', modifier: 'MMC' },
            ],
            faceIndex: fBore,
          },
        ],
      };
      const payloadOrder2: StepAp242PmiPayload = {
        ...payloadOrder1,
        datums: [...payloadOrder1.datums].reverse(),
        frames: [...payloadOrder1.frames].reverse(),
      };

      const run1 = exportStepAp242WithSemanticPmi(kernel, plate, { pmi: payloadOrder1 });
      const run2 = exportStepAp242WithSemanticPmi(kernel, plate, { pmi: payloadOrder1 });
      const run3 = exportStepAp242WithSemanticPmi(kernel, plate, { pmi: payloadOrder2 });

      const h1 = sha256Hex(run1.stepText);
      const h2 = sha256Hex(run2.stepText);
      const h3 = sha256Hex(run3.stepText);
      expect(h1).toBe(h2);
      expect(h1).toBe(h3);

      // X-09 idempotence: export -> import -> re-export -> verify geometry & PMI <= 1e-6 mm
      const imp1 = kernel.importXcafStep(run1.stepText);
      expect(imp1.shapeIds.length).toBe(1);
      importedShapeId = imp1.shapeIds[0]!;

      const impMetrics = measureShapeGeometry(kernel, importedShapeId);
      const gvpExtracted = extractCaxIfValidationProperties(run1.stepText);
      expect(gvpExtracted.length).toBe(1);
      const gvpCheck = verifyCaxIfValidationConsistency(
        {
          volumeMm3: impMetrics.volumeMm3,
          surfaceAreaMm2: impMetrics.surfaceAreaMm2,
          centroidMm: impMetrics.centroidMm,
        },
        gvpExtracted[0]!,
        1e-6,
      );
      expect(gvpCheck.passed).toBe(true);

      // Re-export the imported body with its re-read semantic PMI (resolved onto imported faces)
      const fImpA = findPlanarFaceIndex(kernel, importedShapeId, [0, 0, -1]);
      const fImpB = findPlanarFaceIndex(kernel, importedShapeId, [0, -1, 0]);
      const fImpBore = findCylindricalFaceIndex(kernel, importedShapeId);
      const pass2Payload: StepAp242PmiPayload = {
        ...payloadOrder1,
        datums: [
          { label: 'A', faceIndex: fImpA },
          { label: 'B', faceIndex: fImpB },
        ],
        frames: [
          { ...payloadOrder1.frames[0]!, faceIndex: fImpA },
          { ...payloadOrder1.frames[1]!, faceIndex: fImpBore },
        ],
      };
      const pass2 = exportStepAp242WithSemanticPmi(kernel, importedShapeId, {
        pmi: pass2Payload,
        includeCaxIf: true,
        verifyRoundTrip: true,
      });
      expect(pass2.roundTrip?.passed).toBe(true);
      expect(pass2.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-9);
      expect(pass2.roundTrip?.geometryComparison?.passed).toBe(true);

      // Error-path handle hygiene (P-13 = 0)
      const activeBeforeError = kernel.getActiveShapeCount();
      const wasmBeforeError = kernel.getWasmShapeCount();
      expect(() =>
        exportStepAp242WithSemanticPmi(kernel, plate, {
          pmi: {
            partName: 'IllegalFlatness',
            precisionProfile: 'machining',
            datums: [{ label: 'A' }],
            frames: [{ id: 'BAD', characteristic: 'flatness', toleranceMm: 0.01, datums: [{ label: 'A' }] }],
          },
        }),
      ).toThrow(RangeError);
      expect(() =>
        verifyStepAp242SemanticPmiRoundTrip(kernel, 'NOT A STEP FILE', payloadOrder1),
      ).toThrow();
      expect(kernel.getActiveShapeCount()).toBe(activeBeforeError);
      expect(kernel.getWasmShapeCount()).toBe(wasmBeforeError);
    } finally {
      if (importedShapeId !== null) {
        kernel.releaseShape(importedShapeId);
      }
      kernel.releaseShape(plate);
    }
  });
});
