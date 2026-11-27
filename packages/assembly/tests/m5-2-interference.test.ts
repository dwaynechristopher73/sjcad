import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId } from '@sjcad/kernel';
import { createSE3, identitySE3, type SE3Transform } from '../src/se3.js';
import {
  AssemblyDagError,
  type AssemblyDocument,
  type MaterialSpec,
} from '../src/assembly-schema.js';
import { applySolvedPosesToAssembly, eulerXYZToRotationMatrix } from '../src/assembly-dag.js';
import { solveAssemblyMatesV2 } from '../src/mate-solver.js';
import { checkAssemblyInterference } from '../src/interference.js';
import {
  buildVoronClashBenchmarkFixture,
  runM52InterferenceBenchmarks,
  runM52InterferenceBenchmarksDetailed,
} from '../src/interference-benchmark.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function makeTransform(
  tx: number,
  ty: number,
  tz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): SE3Transform {
  return createSE3(eulerXYZToRotationMatrix(rx, ry, rz), [tx, ty, tz]);
}

const STEEL: MaterialSpec = {
  id: 'steel-304',
  name: '304 Stainless Steel',
  densityGPerCm3: 8.0,
  colorSrgb: [0.6, 0.62, 0.66],
};

function makeTwoPartDoc(
  partIdA: string,
  partIdB: string,
  poseA: SE3Transform,
  poseB: SE3Transform,
): AssemblyDocument {
  const parts: Record<string, { id: string; name: string; material: MaterialSpec }> = {
    [partIdA]: { id: partIdA, name: partIdA, material: STEEL },
    [partIdB]: { id: partIdB, name: partIdB, material: STEEL },
  };
  return {
    id: 'pair-doc',
    name: 'Pair Interference Test',
    precisionProfile: 'machining',
    rootAssemblyId: 'root',
    parts,
    assemblies: {
      root: {
        id: 'root',
        name: 'Root',
        children: [
          {
            id: 'inst-a',
            name: 'InstA',
            targetKind: 'part',
            targetId: partIdA,
            transform: poseA,
            grounded: true,
            suppressed: false,
            visible: true,
          },
          {
            id: 'inst-b',
            name: 'InstB',
            targetKind: 'part',
            targetId: partIdB,
            transform: poseB,
            grounded: false,
            suppressed: false,
            visible: true,
          },
        ],
      },
    },
  };
}

describe('M5.2 Exact 3-Stage B-Rep Interference Engine (A-05, MG-2, & P-15 functional)', () => {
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

  it('A-05: exact B-Rep interference overlap volume error vs closed form and zero tangent false clashes [value=1e-5]', () => {
    const boxProto = kernel.createBox({ width: 10, depth: 10, height: 10, origin: [0, 0, 0] });
    const cylProto = kernel.createCylinder({ radius: 10, height: 20, origin: [0, 0, 0] });
    const sphProto = kernel.createSphere({ radius: 10, origin: [0, 0, 0] });
    const protos = new Map<string, ShapeId>([
      ['box', boxProto],
      ['cyl', cylProto],
      ['sph', sphProto],
    ]);

    let maxVolErrMm3 = 0;

    try {
      // 1. Overlapping boxes (2 mm overlap -> exact 200.0 mm^3)
      const boxMacro = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(8, 0, 0)),
        protos,
      );
      expect(boxMacro.interferenceCount).toBe(1);
      expect(boxMacro.tangentContactCount).toBe(0);
      expect(boxMacro.pairs[0]!.status).toBe('interference');
      const errMacro = Math.abs(boxMacro.pairs[0]!.overlapVolumeMm3 - 200.0);
      expect(errMacro).toBeLessThanOrEqual(1e-5);
      expect(errMacro / 200.0).toBeLessThanOrEqual(1e-6);
      maxVolErrMm3 = Math.max(maxVolErrMm3, errMacro);

      // 2. Micro-overlapping boxes (1e-3 mm overlap -> exact 0.1 mm^3)
      const boxMicro = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(9.999, 0, 0)),
        protos,
      );
      expect(boxMicro.interferenceCount).toBe(1);
      const errMicro = Math.abs(boxMicro.pairs[0]!.overlapVolumeMm3 - 0.1);
      expect(errMicro).toBeLessThanOrEqual(1e-5);
      expect(errMicro / 0.1).toBeLessThanOrEqual(1e-6);
      maxVolErrMm3 = Math.max(maxVolErrMm3, errMicro);

      // 3. Curved overlapping cylinders (R=10, H=20, centers 18 mm -> exact lens 234.90362751040692 mm^3)
      const r = 10;
      const d = 18;
      const h = 20;
      const exactCylLens =
        (2 * r * r * Math.acos(d / (2 * r)) - 0.5 * d * Math.sqrt(4 * r * r - d * d)) * h;
      const cylOverlap = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('cyl', 'cyl', identitySE3(), makeTransform(18, 0, 0)),
        protos,
      );
      expect(cylOverlap.interferenceCount).toBe(1);
      const errCyl = Math.abs(cylOverlap.pairs[0]!.overlapVolumeMm3 - exactCylLens);
      expect(errCyl).toBeLessThanOrEqual(1e-5);
      expect(errCyl / exactCylLens).toBeLessThanOrEqual(1e-6);
      maxVolErrMm3 = Math.max(maxVolErrMm3, errCyl);

      // 4. Zero false clashes across planar-tangent boxes, tangent cylinders, and tangent spheres
      const boxTangent = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(10, 0, 0)),
        protos,
      );
      expect(boxTangent.interferenceCount).toBe(0);
      expect(boxTangent.tangentContactCount).toBe(1);
      expect(boxTangent.pairs[0]!.status).toBe('tangent_contact');
      expect(boxTangent.pairs[0]!.overlapVolumeMm3).toBe(0);

      const cylTangent = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('cyl', 'cyl', identitySE3(), makeTransform(20, 0, 0)),
        protos,
      );
      expect(cylTangent.interferenceCount).toBe(0);
      expect(cylTangent.tangentContactCount).toBe(1);
      expect(cylTangent.pairs[0]!.status).toBe('tangent_contact');

      const sphTangent = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('sph', 'sph', identitySE3(), makeTransform(20, 0, 0)),
        protos,
      );
      expect(sphTangent.interferenceCount).toBe(0);
      expect(sphTangent.tangentContactCount).toBe(1);
      expect(sphTangent.pairs[0]!.status).toBe('tangent_contact');

      // 5. Clearance violation (0.05 mm gap under 0.20 mm clearance limit) -> zero booleans!
      const clearance = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(10.05, 0, 0)),
        protos,
        { clearanceLimitMm: 0.2 },
      );
      expect(clearance.interferenceCount).toBe(0);
      expect(clearance.clearanceViolationCount).toBe(1);
      expect(clearance.exactBooleanEvaluations).toBe(0);
      expect(clearance.pairs[0]!.status).toBe('clearance_violation');
      expect(clearance.pairs[0]!.minDistanceMm).toBeCloseTo(0.05, 6);

      // 6. Pair filter suppresses excluded pairs & missing prototype throws without leaks
      const filtered = checkAssemblyInterference(
        kernel,
        makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(8, 0, 0)),
        protos,
        { pairFilter: () => false },
      );
      expect(filtered.broadPhaseCandidatePairs).toBe(0);
      expect(filtered.interferenceCount).toBe(0);

      expect(() =>
        checkAssemblyInterference(
          kernel,
          makeTwoPartDoc('box', 'missing-part', identitySE3(), makeTransform(8, 0, 0)),
          protos,
        ),
      ).toThrow(AssemblyDagError);
      expect(() =>
        checkAssemblyInterference(
          kernel,
          makeTwoPartDoc('box', 'box', identitySE3(), makeTransform(8, 0, 0)),
          protos,
          { clearanceLimitMm: -0.5 },
        ),
      ).toThrow(RangeError);
    } finally {
      kernel.releaseShape(sphProto);
      kernel.releaseShape(cylProto);
      kernel.releaseShape(boxProto);
    }

    expect(maxVolErrMm3).toBeLessThanOrEqual(1e-5);
  });

  it('solves MG-2 core two-stage gear reducer assembly poses and verifies zero B-Rep clashes with tangent pitch contact', () => {
    // Stage 1: module 2 mm, z1=16 (r1=16 mm) + z2=48 (r2=48 mm) => center distance 64 mm
    // Stage 2: module 2 mm, z3=18 (r3=18 mm) + z4=54 (r4=54 mm) => center distance 72 mm
    const housingProto = kernel.createBox({ width: 220, depth: 120, height: 10, origin: [-40, -60, -10] });
    const pinion1Proto = kernel.createCylinder({ radius: 16, height: 12, origin: [0, 0, 0] });
    const gear2Proto = kernel.createCylinder({ radius: 48, height: 12, origin: [0, 0, 0] });
    const pinion3Proto = kernel.createCylinder({ radius: 18, height: 12, origin: [0, 0, 0] });
    const gear4Proto = kernel.createCylinder({ radius: 54, height: 12, origin: [0, 0, 0] });

    const protos = new Map<string, ShapeId>([
      ['housing', housingProto],
      ['pinion1', pinion1Proto],
      ['gear2', gear2Proto],
      ['pinion3', pinion3Proto],
      ['gear4', gear4Proto],
    ]);

    try {
      const reducerDoc: AssemblyDocument = {
        id: 'mg2-reducer',
        name: 'MG-2 Two-Stage Gear Reducer Core',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {
          housing: { id: 'housing', name: 'Reducer Housing Base', material: STEEL },
          pinion1: { id: 'pinion1', name: 'Input Pinion Z16', material: STEEL },
          gear2: { id: 'gear2', name: 'Intermediate Gear Z48', material: STEEL },
          pinion3: { id: 'pinion3', name: 'Intermediate Pinion Z18', material: STEEL },
          gear4: { id: 'gear4', name: 'Output Gear Z54', material: STEEL },
        },
        assemblies: {
          root: {
            id: 'root',
            name: 'ReducerRoot',
            children: [
              { id: 'housing', name: 'Housing', targetKind: 'part', targetId: 'housing', transform: identitySE3(), grounded: true, suppressed: false, visible: true },
              { id: 'pinion1', name: 'Pinion1', targetKind: 'part', targetId: 'pinion1', transform: makeTransform(1.5, -1.0, 4.0, 0, 0, 0.9), grounded: false, suppressed: false, visible: true },
              { id: 'gear2', name: 'Gear2', targetKind: 'part', targetId: 'gear2', transform: makeTransform(62.5, 1.2, 5.0, 0, 0, -0.2), grounded: false, suppressed: false, visible: true },
              { id: 'pinion3', name: 'Pinion3', targetKind: 'part', targetId: 'pinion3', transform: makeTransform(65.0, -0.5, 18.0, 0, 0, -0.3), grounded: false, suppressed: false, visible: true },
              { id: 'gear4', name: 'Gear4', targetKind: 'part', targetId: 'gear4', transform: makeTransform(135.0, 0.8, 19.0, 0, 0, 0.05), grounded: false, suppressed: false, visible: true },
            ],
            mates: [
              {
                id: 'rev-1',
                kind: 'revolute',
                a: { bodyId: 'housing', origin: [0, 0, 2], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'pinion1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              },
              {
                id: 'drive-1',
                kind: 'limits',
                a: { bodyId: 'housing', origin: [0, 0, 2], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'pinion1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                limits: { kind: 'angular', min: 1.2, max: 1.2 },
              },
              {
                id: 'rev-2',
                kind: 'revolute',
                a: { bodyId: 'housing', origin: [64, 0, 2], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'gear2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              },
              {
                id: 'gr-1',
                kind: 'gear_ratio',
                a: { bodyId: 'pinion1', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'gear2', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                carrierBodyId: 'housing',
                gearRatio: -16 / 48,
              },
              {
                id: 'rigid-23',
                kind: 'rigid',
                a: { bodyId: 'gear2', origin: [0, 0, 14], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'pinion3', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              },
              {
                id: 'rev-4',
                kind: 'revolute',
                a: { bodyId: 'housing', origin: [136, 0, 16], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'gear4', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
              },
              {
                id: 'gr-2',
                kind: 'gear_ratio',
                a: { bodyId: 'pinion3', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                b: { bodyId: 'gear4', origin: [0, 0, 0], axis: [0, 0, 1], xAxis: [1, 0, 0] },
                carrierBodyId: 'housing',
                gearRatio: -18 / 54,
              },
            ],
          },
        },
      };

      const rootNode = reducerDoc.assemblies['root']!;
      const solveRes = solveAssemblyMatesV2(
        rootNode.children.map((c) => ({ id: c.id, grounded: c.grounded, initialPose: c.transform })),
        rootNode.mates!,
      );
      expect(solveRes.converged).toBe(true);
      expect(solveRes.maxLinearResidualMm).toBeLessThanOrEqual(1e-6);
      expect(solveRes.maxAngularResidualRad).toBeLessThanOrEqual(1e-6);

      const solvedDoc = applySolvedPosesToAssembly(reducerDoc, solveRes.poses);
      const report = checkAssemblyInterference(kernel, solvedDoc, protos);
      expect(report.interferenceCount).toBe(0);
      // Both meshing pitch cylinder pairs (pinion1/gear2 at 64 mm, pinion3/gear4 at 72 mm) register as tangent contacts, zero clashes!
      expect(report.tangentContactCount).toBe(2);
    } finally {
      kernel.releaseShape(gear4Proto);
      kernel.releaseShape(pinion3Proto);
      kernel.releaseShape(gear2Proto);
      kernel.releaseShape(pinion1Proto);
      kernel.releaseShape(housingProto);
    }
  });

  it(
    'executes 500-part Voron clash benchmark harness cleanly with exact seeded clash/tangent counts, <= 2.5 GB heap, and zero leaks',
    { timeout: 30_000 },
    async () => {
      // Direct fixture verification on shared kernel first
      const fixture = buildVoronClashBenchmarkFixture(kernel, 500);
      try {
        expect(fixture.instanceCount).toBe(500);
        expect(fixture.prototypeCount).toBe(12);
        const rep = checkAssemblyInterference(kernel, fixture.document, fixture.prototypeShapes);
        expect(rep.interferenceCount).toBe(2);
        expect(rep.tangentContactCount).toBe(10);
        expect(rep.broadPhaseCulledPairs / rep.totalPossiblePairs).toBeGreaterThan(0.99);
      } finally {
        fixture.releasePrototypes();
      }
      assertZeroLeaks(kernel);

      // Full dynamic benchmark entrypoint functional check (no desktop wall-clock assertion in CI Vitest)
      const detail = await runM52InterferenceBenchmarksDetailed();
      expect(detail.partCount).toBe(500);
      expect(detail.measuredRunsMs).toHaveLength(5);
      expect(detail.interferenceCount).toBe(2);
      expect(detail.tangentContactCount).toBe(10);
      expect(detail.broadPhaseCullRatio).toBeGreaterThan(0.99);
      expect(detail.peakHeapGb).toBeGreaterThan(0);
      expect(detail.peakHeapGb).toBeLessThanOrEqual(2.5);
      expect(Number.isFinite(detail.denseStressMs)).toBe(true);
      expect(detail.denseStressMs).toBeGreaterThan(0);

      const p15 = detail.metrics.find((m) => m.id === 'P-15');
      expect(p15).toBeDefined();
      expect(p15!.unit).toBe('ms');
      expect(Number.isFinite(p15!.value)).toBe(true);
      expect(p15!.value).toBeGreaterThan(0);
      expect(p15!.notes).toContain('p95Ms=');
      expect(p15!.notes).toContain('cullRatio=');
      expect(p15!.notes).toContain('dense482StressMs=');

      expect(typeof runM52InterferenceBenchmarks).toBe('function');
    },
  );
});
