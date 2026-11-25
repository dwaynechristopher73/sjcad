import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type BRepKernel,
  type ShapeId,
  type StepSchema,
} from '@sjcad/kernel';
import {
  auditStepSyntax,
  compareShapeGeometryMetrics,
  exportStepWithCaxIf,
  extractCaxIfValidationProperties,
  importEditableStepBody,
  measureShapeGeometry,
  verifyCaxIfValidationConsistency,
  verifyStepRoundTripIdempotence,
} from '../../src/3d/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

interface SolidCase {
  readonly name: string;
  readonly build: (kernel: BRepKernel) => ShapeId;
}

/** Build a box with a centered cylindrical through-hole. */
function makeDrilledPlate(
  kernel: BRepKernel,
  width: number,
  depth: number,
  height: number,
  holeRadius: number,
): ShapeId {
  const plate = kernel.createBox({ width, depth, height });
  const hole = kernel.createCylinder({
    radius: holeRadius,
    height: height + 4,
    origin: [width * 0.5, depth * 0.5, -2],
  });
  try {
    return kernel.booleanCut(plate, [hole], 1e-3);
  } finally {
    kernel.releaseShape(hole);
    kernel.releaseShape(plate);
  }
}

/** Build an L-bracket by boolean-fusing two overlapping boxes. */
function makeLBracket(kernel: BRepKernel, w: number, d: number, h: number, t: number): ShapeId {
  const base = kernel.createBox({ width: w, depth: d, height: t });
  const wall = kernel.createBox({ width: t, depth: d, height: h });
  try {
    return kernel.booleanFuse(base, [wall], 1e-3);
  } finally {
    kernel.releaseShape(wall);
    kernel.releaseShape(base);
  }
}

/** Build a box with edge 0 filleted. */
function makeFilletedBox(
  kernel: BRepKernel,
  w: number,
  d: number,
  h: number,
  radius: number,
): ShapeId {
  const box = kernel.createBox({ width: w, depth: d, height: h });
  try {
    return kernel.filletShape(box, [{ edgeIndex: 0, radius }], 1e-3).shapeId;
  } finally {
    kernel.releaseShape(box);
  }
}

/** Build a box with edge 0 chamfered. */
function makeChamferedBox(
  kernel: BRepKernel,
  w: number,
  d: number,
  h: number,
  distance: number,
): ShapeId {
  const box = kernel.createBox({ width: w, depth: d, height: h });
  try {
    return kernel.chamferShape(box, [{ kind: 'symmetric', edgeIndex: 0, distance }], 1e-3).shapeId;
  } finally {
    kernel.releaseShape(box);
  }
}

/** Build a top-open shelled enclosure box. */
function makeShelledBox(
  kernel: BRepKernel,
  w: number,
  d: number,
  h: number,
  wallThickness: number,
): ShapeId {
  const box = kernel.createBox({ width: w, depth: d, height: h });
  try {
    const faces = kernel.getFaceDescriptors(box);
    // Find the top (+Z) face by maximum centroid Z
    let topFaceIndex = 0;
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const face of faces) {
      if (face.centroid[2] > maxZ) {
        maxZ = face.centroid[2];
        topFaceIndex = face.faceIndex;
      }
    }
    return kernel.shellShape(box, [topFaceIndex], wallThickness, {
      direction: 'inward',
      toleranceMm: 1e-3,
    }).shapeId;
  } finally {
    kernel.releaseShape(box);
  }
}

/** 10 diverse solid models × 3 schemas (AP203, AP214, AP242) = 30 STEP exports for X-01. */
const X01_SOLID_CASES: readonly SolidCase[] = [
  { name: 'box-machining', build: (k) => k.createBox({ width: 50, depth: 30, height: 12 }) },
  { name: 'box-horology-micro', build: (k) => k.createBox({ width: 2.4, depth: 1.8, height: 0.6 }) },
  { name: 'cylinder-shaft', build: (k) => k.createCylinder({ radius: 6, height: 35 }) },
  { name: 'sphere-ball', build: (k) => k.createSphere({ radius: 9 }) },
  { name: 'cone-frustum', build: (k) => k.createCone({ bottomRadius: 12, topRadius: 4, height: 20 }) },
  { name: 'torus-ring', build: (k) => k.createTorus({ majorRadius: 18, minorRadius: 3.5 }) },
  { name: 'drilled-plate', build: (k) => makeDrilledPlate(k, 60, 40, 8, 6) },
  { name: 'l-bracket', build: (k) => makeLBracket(k, 40, 25, 30, 6) },
  { name: 'filleted-block', build: (k) => makeFilletedBox(k, 30, 20, 15, 2.5) },
  { name: 'shelled-enclosure', build: (k) => makeShelledBox(k, 40, 30, 20, 2.5) },
];

/** 20 diverse STEP editable body import cases for X-11. */
const X11_TWENTY_CASES: readonly SolidCase[] = [
  { name: '01-box-nominal', build: (k) => k.createBox({ width: 25, depth: 15, height: 10 }) },
  { name: '02-box-offset', build: (k) => k.createBox({ width: 18, depth: 22, height: 9, origin: [12, -5, 3] }) },
  { name: '03-box-horology', build: (k) => k.createBox({ width: 1.5, depth: 1.2, height: 0.4 }) },
  { name: '04-box-leather-panel', build: (k) => k.createBox({ width: 220, depth: 95, height: 3.2 }) },
  { name: '05-cylinder-nominal', build: (k) => k.createCylinder({ radius: 8, height: 24 }) },
  { name: '06-cylinder-offset', build: (k) => k.createCylinder({ radius: 5.5, height: 14, origin: [-10, 8, 2] }) },
  { name: '07-cylinder-arbor', build: (k) => k.createCylinder({ radius: 0.65, height: 4.5 }) },
  { name: '08-sphere-nominal', build: (k) => k.createSphere({ radius: 11 }) },
  { name: '09-sphere-offset', build: (k) => k.createSphere({ radius: 6.5, origin: [5, -7, 4] }) },
  { name: '10-cone-pointed', build: (k) => k.createCone({ bottomRadius: 9, topRadius: 0, height: 18 }) },
  { name: '11-cone-frustum', build: (k) => k.createCone({ bottomRadius: 14, topRadius: 6, height: 15 }) },
  { name: '12-torus-gasket', build: (k) => k.createTorus({ majorRadius: 20, minorRadius: 2.5 }) },
  { name: '13-torus-bezel', build: (k) => k.createTorus({ majorRadius: 18, minorRadius: 1.5, origin: [0, 0, 5] }) },
  { name: '14-drilled-plate-small', build: (k) => makeDrilledPlate(k, 40, 30, 6, 4) },
  { name: '15-drilled-plate-large', build: (k) => makeDrilledPlate(k, 100, 60, 12, 10) },
  { name: '16-l-bracket-thin', build: (k) => makeLBracket(k, 35, 20, 25, 5) },
  { name: '17-l-bracket-heavy', build: (k) => makeLBracket(k, 60, 40, 45, 10) },
  { name: '18-filleted-housing', build: (k) => makeFilletedBox(k, 36, 24, 16, 3) },
  { name: '19-chamfered-block', build: (k) => makeChamferedBox(k, 32, 24, 14, 2) },
  { name: '20-shelled-case', build: (k) => makeShelledBox(k, 44, 32, 18, 2.5) },
];

describe('STEP AP203/AP214/AP242 Round-Trip, CAx-IF GVP & XCAF Interchange', () => {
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

  it('X-01 30 STEP exports across AP203, AP214, and AP242 pass header/syntax audit and re-import cleanly with 0 errors', () => {
    const schemas: readonly StepSchema[] = ['AP203', 'AP214', 'AP242'];
    let verifiedCount = 0;

    for (const solidCase of X01_SOLID_CASES) {
      const shapeId = solidCase.build(kernel);
      try {
        const expected = measureShapeGeometry(kernel, shapeId);
        expect(expected.valid, solidCase.name).toBe(true);

        for (const schema of schemas) {
          const stepText = kernel.exportStep(shapeId, { schema });
          const audit = auditStepSyntax(stepText, schema);
          expect(audit.valid, `${solidCase.name} (${schema}): ${audit.errors.join('; ')}`).toBe(true);
          expect(audit.detectedSchema).toBe(schema);
          expect(audit.hasMillimeterLengthUnit).toBe(true);
          expect(audit.hasProductDefinition).toBe(true);
          expect(audit.entityCount).toBeGreaterThan(10);

          const imported = importEditableStepBody(kernel, stepText);
          try {
            const cmp = compareShapeGeometryMetrics(expected, imported.metrics, 1e-6);
            expect(cmp.passed, `${solidCase.name} (${schema}) geometry diff`).toBe(true);
            verifiedCount += 1;
          } finally {
            kernel.releaseShape(imported.shapeId);
          }
        }
      } finally {
        kernel.releaseShape(shapeId);
      }
    }

    expect(verifiedCount).toBe(30);
  });

  it('X-02 STEP AP242 CAx-IF GVP v4.6 properties on real OCCT solids are self-consistent <= 1e-6 and re-import cleanly', () => {
    const bracketId = makeDrilledPlate(kernel, 50, 30, 10, 5);
    try {
      const result = exportStepWithCaxIf(kernel, bracketId, {
        schema: 'AP242',
        bodyName: 'DrilledBracket',
        color: [0.25, 0.5, 0.75],
      });

      expect(result.consistency.passed).toBe(true);
      expect(result.consistency.volumeRelativeError).toBeLessThanOrEqual(1e-6);
      expect(result.consistency.surfaceAreaRelativeError).toBeLessThanOrEqual(1e-6);
      expect(result.consistency.centroidMaxError).toBeLessThanOrEqual(1e-6);

      // Re-audit syntax of post-processed STEP AP242
      const syntax = auditStepSyntax(result.stepText, 'AP242');
      expect(syntax.valid, syntax.errors.join('; ')).toBe(true);

      // Independent re-parse of CAx-IF properties
      const parsed = extractCaxIfValidationProperties(result.stepText);
      expect(parsed).toHaveLength(1);
      expect(parsed[0]!.productName).toBe('DrilledBracket');

      // Re-import the CAx-IF post-processed STEP back into OCCT and cross-check against GVP
      const reimported = importEditableStepBody(kernel, result.stepText);
      try {
        const gvpVsReimported = verifyCaxIfValidationConsistency(
          {
            volumeMm3: reimported.metrics.volumeMm3,
            surfaceAreaMm2: reimported.metrics.surfaceAreaMm2,
            centroidMm: reimported.metrics.centroidMm,
          },
          parsed[0]!,
          1e-6,
        );
        expect(gvpVsReimported.passed).toBe(true);
      } finally {
        kernel.releaseShape(reimported.shapeId);
      }
    } finally {
      kernel.releaseShape(bracketId);
    }
  });

  it('X-09 STEP export -> import -> export idempotence achieves <= 1e-6 mm equality and byte-identical 2nd pass', () => {
    const cases: readonly SolidCase[] = [
      { name: 'drilled-plate', build: (k) => makeDrilledPlate(k, 45, 30, 8, 5) },
      { name: 'filleted-block', build: (k) => makeFilletedBox(k, 30, 20, 12, 2) },
      { name: 'cylinder', build: (k) => k.createCylinder({ radius: 10, height: 25 }) },
    ];

    for (const solidCase of cases) {
      const shapeId = solidCase.build(kernel);
      try {
        for (const schema of ['AP203', 'AP214', 'AP242'] as const) {
          const report = verifyStepRoundTripIdempotence(kernel, shapeId, {
            schema,
            toleranceMm: 1e-6,
          });
          expect(report.passed, `${solidCase.name} (${schema})`).toBe(true);
          expect(report.secondPassByteIdentical, `${solidCase.name} (${schema}) byte stability`).toBe(true);
          expect(report.maxVolumeRelError).toBeLessThanOrEqual(1e-6);
          expect(report.maxAreaRelError).toBeLessThanOrEqual(1e-6);
          expect(report.maxCentroidErrorMm).toBeLessThanOrEqual(1e-6);
          expect(report.maxBoundsErrorMm).toBeLessThanOrEqual(1e-6);
        }
      } finally {
        kernel.releaseShape(shapeId);
      }
    }
  });

  it('X-11 20-case STEP editable body import achieves <= 1e-6 mm geometry error and supports downstream boolean and fillet edits', () => {
    expect(X11_TWENTY_CASES).toHaveLength(20);

    for (const solidCase of X11_TWENTY_CASES) {
      const originalId = solidCase.build(kernel);
      try {
        const expected = measureShapeGeometry(kernel, originalId);
        const stepText = kernel.exportStep(originalId, { schema: 'AP242' });
        const imported = importEditableStepBody(kernel, stepText);
        try {
          const cmp = compareShapeGeometryMetrics(expected, imported.metrics, 1e-6);
          expect(cmp.passed, `${solidCase.name}: volErr=${cmp.volumeRelError}, boundsErr=${cmp.boundsMaxErrorMm}`).toBe(true);
          expect(cmp.volumeRelError).toBeLessThanOrEqual(1e-6);
          expect(cmp.centroidErrorMm).toBeLessThanOrEqual(1e-6);
          expect(cmp.boundsMaxErrorMm).toBeLessThanOrEqual(1e-6);
        } finally {
          kernel.releaseShape(imported.shapeId);
        }
      } finally {
        kernel.releaseShape(originalId);
      }
    }

    // Verify real downstream B-Rep editing (boolean cut + edge fillet) on an imported STEP body
    const baseBoxId = kernel.createBox({ width: 40, depth: 30, height: 12 });
    let importedBoxId: ShapeId | null = null;
    let cutterId: ShapeId | null = null;
    let cutResultId: ShapeId | null = null;
    let filletedResultId: ShapeId | null = null;

    try {
      const stepText = kernel.exportStep(baseBoxId, { schema: 'AP242' });
      const imported = importEditableStepBody(kernel, stepText);
      importedBoxId = imported.shapeId;

      // Downstream boolean cut on imported STEP body
      cutterId = kernel.createCylinder({ radius: 4, height: 20, origin: [20, 15, -4] });
      cutResultId = kernel.booleanCut(importedBoxId, [cutterId], 1e-3);
      expect(kernel.isValidShape(cutResultId)).toBe(true);

      const expectedCutVol = 40 * 30 * 12 - Math.PI * 16 * 12;
      const actualCutVol = kernel.getVolume(cutResultId);
      expect(Math.abs(actualCutVol - expectedCutVol) / expectedCutVol).toBeLessThan(1e-6);

      // Downstream edge fillet on imported STEP body
      const filleted = kernel.filletShape(importedBoxId, [{ edgeIndex: 0, radius: 2 }], 1e-3);
      filletedResultId = filleted.shapeId;
      expect(kernel.isValidShape(filletedResultId)).toBe(true);
      expect(kernel.getVolume(filletedResultId)).toBeLessThan(40 * 30 * 12);
    } finally {
      if (filletedResultId !== null) kernel.releaseShape(filletedResultId);
      if (cutResultId !== null) kernel.releaseShape(cutResultId);
      if (cutterId !== null) kernel.releaseShape(cutterId);
      if (importedBoxId !== null) kernel.releaseShape(importedBoxId);
      kernel.releaseShape(baseBoxId);
    }
  });

  it('preserves XCAF named bodies, colors, face overrides, and hierarchy placements across STEP AP242 round-trip', () => {
    const plateId = kernel.createBox({ width: 30, depth: 20, height: 6 });
    const pinId = kernel.createCylinder({ radius: 3, height: 14 });
    let importedIds: readonly ShapeId[] = [];

    try {
      // Multi-root named bodies with colors + face sub-shape override
      const multiRootStep = kernel.exportXcafStep(
        [
          {
            shapeId: plateId,
            name: 'MainPlate',
            color: [0.2, 0.4, 0.8],
            faceOverrides: [{ faceIndex: 0, name: 'DatumFace_A', color: [1, 0, 0] }],
          },
          {
            shapeId: pinId,
            name: 'SteadyPin',
            color: [0.9, 0.6, 0.1],
          },
        ],
        { schema: 'AP242' },
      );

      // Byte-deterministic XCAF STEP output
      const multiRootStep2 = kernel.exportXcafStep(
        [
          {
            shapeId: plateId,
            name: 'MainPlate',
            color: [0.2, 0.4, 0.8],
            faceOverrides: [{ faceIndex: 0, name: 'DatumFace_A', color: [1, 0, 0] }],
          },
          {
            shapeId: pinId,
            name: 'SteadyPin',
            color: [0.9, 0.6, 0.1],
          },
        ],
        { schema: 'AP242' },
      );
      expect(multiRootStep).toBe(multiRootStep2);

      const imported = kernel.importXcafStep(multiRootStep);
      importedIds = imported.shapeIds;
      expect(imported.roots).toHaveLength(2);
      expect(imported.roots[0]!.name).toBe('MainPlate');
      expect(imported.roots[1]!.name).toBe('SteadyPin');
      expect(imported.roots[0]!.color).not.toBeNull();
      expect(imported.roots[0]!.color![0]).toBeCloseTo(0.2, 4);
      expect(imported.roots[1]!.color![0]).toBeCloseTo(0.9, 4);
      expect(imported.roots[0]!.shapeId).not.toBeNull();
      expect(imported.roots[1]!.shapeId).not.toBeNull();
      expect(kernel.getVolume(imported.roots[0]!.shapeId!)).toBeCloseTo(3600, 4);
      expect(kernel.getVolume(imported.roots[1]!.shapeId!)).toBeCloseTo(Math.PI * 9 * 14, 4);

      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      importedIds = [];

      // Hierarchical assembly with translated child placement
      const asmStep = kernel.exportXcafStep(
        [
          {
            shapeId: plateId,
            name: 'FixtureAssembly',
            color: [0.5, 0.5, 0.55],
            children: [
              {
                shapeId: pinId,
                name: 'LocatingPin_1',
                color: [0.85, 0.2, 0.2],
                location: { tx: 15, ty: 10, tz: 6 },
              },
            ],
          },
        ],
        { schema: 'AP242' },
      );

      const asmImported = kernel.importXcafStep(asmStep);
      importedIds = asmImported.shapeIds;
      expect(asmImported.roots).toHaveLength(1);
      expect(asmImported.roots[0]!.isAssembly).toBe(true);
      expect(asmImported.roots[0]!.children).toHaveLength(2);
      const pinNode = asmImported.roots[0]!.children.find((c) => c.name === 'LocatingPin_1');
      expect(pinNode).toBeDefined();
      expect(pinNode!.location[3]).toBeCloseTo(15, 5);
      expect(pinNode!.location[7]).toBeCloseTo(10, 5);
      expect(pinNode!.location[11]).toBeCloseTo(6, 5);
      expect(pinNode!.shapeId).not.toBeNull();
      const pinBounds = kernel.getBoundingBox(pinNode!.shapeId!);
      expect(pinBounds.min[0]).toBeCloseTo(12, 4);
      expect(pinBounds.max[0]).toBeCloseTo(18, 4);
      expect(pinBounds.min[2]).toBeCloseTo(6, 4);
      expect(pinBounds.max[2]).toBeCloseTo(20, 4);
    } finally {
      for (const id of importedIds) {
        kernel.releaseShape(id);
      }
      kernel.releaseShape(pinId);
      kernel.releaseShape(plateId);
    }
  });

  it('P-13 STEP and XCAF round-trip suite leaves 0 active JS and WASM shape handles', () => {
    const boxId = kernel.createBox({ width: 10, depth: 10, height: 10 });
    try {
      const report = verifyStepRoundTripIdempotence(kernel, boxId, { schema: 'AP242' });
      expect(report.passed).toBe(true);
    } finally {
      kernel.releaseShape(boxId);
    }
    assertZeroLeaks(kernel);
  });
});
