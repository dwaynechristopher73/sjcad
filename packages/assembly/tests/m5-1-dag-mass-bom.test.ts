import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  type AffineMatrix3x4,
  type BRepKernel,
  type InertiaTensor3x3,
  type ShapeId,
  type Vec3,
} from '@sjcad/kernel';
import { createSE3, identitySE3, mulMat3, transposeMat3, type SE3Transform } from '../src/se3.js';
import {
  AssemblyDagError,
  type AssemblyDocument,
  type MaterialSpec,
  type PartDefinition,
} from '../src/assembly-schema.js';
import {
  affineMatrix3x4ToSE3,
  eulerXYZToRotationMatrix,
  flattenAssemblyInstances,
  instantiateAssemblyShapes,
  rotationMatrixToEulerXYZ,
  se3ToAffineMatrix3x4,
  validateAssemblyDocument,
} from '../src/assembly-dag.js';
import {
  computeAssemblyMassProperties,
  computeCachedPartMassProperties,
  computePartMassProperties,
} from '../src/mass-properties.js';
import { computeCachedPartBomMetrics, extractAssemblyBom } from '../src/bom.js';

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

function matMaxDiff(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let maxErr = 0;
  for (let i = 0; i < a.length; i += 1) {
    const err = Math.abs(a[i]! - b[i]!);
    if (err > maxErr) maxErr = err;
  }
  return maxErr;
}

function vecDist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function expectDagErrorCode(fn: () => unknown, expectedCode: AssemblyDagError['code']): void {
  let caught: unknown;
  try {
    fn();
  } catch (error: unknown) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(AssemblyDagError);
  expect((caught as AssemblyDagError).code).toBe(expectedCode);
}

const BRASS: MaterialSpec = {
  id: 'brass-cuzn37',
  name: 'CuZn37 Brass',
  densityGPerCm3: 8.44,
  colorSrgb: [0.85, 0.68, 0.25],
};

const STEEL: MaterialSpec = {
  id: 'steel-316l',
  name: '316L Stainless Steel',
  densityGPerCm3: 8.0,
  colorSrgb: [0.6, 0.62, 0.66],
};

const ALUMINUM: MaterialSpec = {
  id: 'alu-6061',
  name: '6061-T6 Aluminum',
  densityGPerCm3: 2.7,
  colorSrgb: [0.76, 0.78, 0.81],
};

describe('M5.1 Headless Assembly DAG, Mass Properties (A-06), BOM & Spike #2', () => {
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

  describe('SE3 <-> AffineMatrix3x4 & Rz*Ry*Rx Euler conversions', () => {
    it('round-trips SE3Transform <-> AffineMatrix3x4 and Euler XYZ including gimbal singularities', () => {
      const testCases: readonly [number, number, number, number, number, number][] = [
        [0, 0, 0, 0, 0, 0],
        [0.3, 0.5, 0.7, 12.5, -7.25, 4.0],
        [-1.1, -0.42, 2.35, -100.25, 45.5, 0.125],
        // Exact gimbal singularities ry = +pi/2 and ry = -pi/2
        [0.45, Math.PI / 2, 0.85, 10, 20, 30],
        [-0.7, -Math.PI / 2, 1.2, -5, 15, -25],
        // Near-singularity regimes where asin loses precision
        [0.35, Math.PI / 2 - 1e-7, -0.6, 1, 2, 3],
        [-0.9, -Math.PI / 2 + 1e-13, 0.4, 4, 5, 6],
      ];

      for (const [rx, ry, rz, tx, ty, tz] of testCases) {
        const t = makeTransform(tx, ty, tz, rx, ry, rz);
        const m = se3ToAffineMatrix3x4(t);
        const tBack = affineMatrix3x4ToSE3(m);
        expect(matMaxDiff(t.rotation, tBack.rotation)).toBeLessThanOrEqual(1e-15);
        expect(matMaxDiff(t.translation, tBack.translation)).toBeLessThanOrEqual(1e-15);

        const euler = rotationMatrixToEulerXYZ(t.rotation);
        const rRebuilt = eulerXYZToRotationMatrix(euler.rx, euler.ry, euler.rz);
        expect(matMaxDiff(t.rotation, rRebuilt)).toBeLessThanOrEqual(1e-12);
      }
    });

    it('rejects singular, non-orthonormal, reflection (det=-1), and non-finite matrices with INVALID_TRANSFORM', () => {
      // Singular matrix (zero row)
      const singular: AffineMatrix3x4 = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      expectDagErrorCode(() => affineMatrix3x4ToSE3(singular), 'INVALID_TRANSFORM');

      // Scaled matrix (not orthonormal)
      const scaled: AffineMatrix3x4 = [2, 0, 0, 1, 0, 1, 0, 2, 0, 0, 1, 3];
      expectDagErrorCode(() => affineMatrix3x4ToSE3(scaled), 'INVALID_TRANSFORM');

      // Improper rotation / reflection (det = -1)
      const reflection: AffineMatrix3x4 = [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      expectDagErrorCode(() => affineMatrix3x4ToSE3(reflection), 'INVALID_TRANSFORM');

      // Non-finite entry
      const nanMat: AffineMatrix3x4 = [1, 0, 0, Number.NaN, 0, 1, 0, 0, 0, 0, 1, 0];
      expectDagErrorCode(() => affineMatrix3x4ToSE3(nanMat), 'INVALID_TRANSFORM');
    });
  });

  describe('DAG validation, diamond sharing, flattening & edge traps', () => {
    function makeSimplePart(id: string, name: string, partNumber: string, material: MaterialSpec): PartDefinition {
      return { id, name, partNumber, material };
    }

    it('accepts diamond-shared valid subassemblies and computes exact summed BOM quantities & unique paths', () => {
      const doc: AssemblyDocument = {
        id: 'diamond-asm',
        name: 'Diamond Shared Assembly',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {
          'p-bolt': makeSimplePart('p-bolt', 'M5 Bolt', 'PN-002', STEEL),
          'p-plate': makeSimplePart('p-plate', 'Mount Plate', 'PN-001', ALUMINUM),
        },
        assemblies: {
          root: {
            id: 'root',
            name: 'Root',
            children: [
              {
                id: 'left-arm',
                name: 'LeftArm',
                targetKind: 'subassembly',
                targetId: 'sub-arm',
                transform: makeTransform(-50, 0, 0),
                grounded: true,
                suppressed: false,
                visible: true,
              },
              {
                id: 'right-arm',
                name: 'RightArm',
                targetKind: 'subassembly',
                targetId: 'sub-arm',
                transform: makeTransform(50, 0, 0, 0, 0, Math.PI),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
          'sub-arm': {
            id: 'sub-arm',
            name: 'ArmSubassembly',
            children: [
              {
                id: 'plate',
                name: 'ArmPlate',
                targetKind: 'part',
                targetId: 'p-plate',
                transform: makeTransform(0, 0, 10),
                grounded: false,
                suppressed: false,
                visible: true,
              },
              {
                id: 'bolt-kit-a',
                name: 'BoltKitA',
                targetKind: 'subassembly',
                targetId: 'sub-bolt-pair',
                transform: makeTransform(10, 0, 10),
                grounded: false,
                suppressed: false,
                visible: true,
              },
              {
                id: 'bolt-kit-b',
                name: 'BoltKitB',
                targetKind: 'subassembly',
                targetId: 'sub-bolt-pair',
                transform: makeTransform(-10, 0, 10),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
          'sub-bolt-pair': {
            id: 'sub-bolt-pair',
            name: 'BoltPair',
            children: [
              {
                id: 'b1',
                name: 'Bolt1',
                targetKind: 'part',
                targetId: 'p-bolt',
                transform: makeTransform(0, 5, 0),
                grounded: false,
                suppressed: false,
                visible: true,
              },
              {
                id: 'b2',
                name: 'Bolt2',
                targetKind: 'part',
                targetId: 'p-bolt',
                transform: makeTransform(0, -5, 0),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };

      expect(() => validateAssemblyDocument(doc)).not.toThrow();
      const flattened = flattenAssemblyInstances(doc);
      // 2 arms * (1 plate + 2 bolt kits * 2 bolts) = 10 leaves
      expect(flattened).toHaveLength(10);
      const uniquePaths = new Set(flattened.map((f) => f.pathKey));
      expect(uniquePaths.size).toBe(10);

      // Verify right-arm rotation by pi around Z flips local (+10, +5, +10) -> world (50 - 10, -5, 10) = (40, -5, 10)
      const rightBolt = flattened.find((f) => f.pathKey === 'right-arm/bolt-kit-a/b1');
      expect(rightBolt).toBeDefined();
      expect(vecDist(
        [rightBolt!.worldMatrix3x4[3], rightBolt!.worldMatrix3x4[7], rightBolt!.worldMatrix3x4[11]],
        [40, -5, 10],
      )).toBeLessThanOrEqual(1e-12);

      // Verify deterministic BOM sorting (PN-001 before PN-002) and exact diamond-summed quantities
      const bom = extractAssemblyBom(doc, {
        'p-bolt': { unitMassGrams: 4.5, boundingBoxMm: { min: [-2.5, -2.5, 0], max: [2.5, 2.5, 12] } },
        'p-plate': { unitMassGrams: 120.0, boundingBoxMm: { min: [0, 0, 0], max: [40, 20, 6] } },
      });
      expect(bom.totalUniqueParts).toBe(2);
      expect(bom.totalInstanceCount).toBe(10);
      expect(bom.rows[0]!.partNumber).toBe('PN-001');
      expect(bom.rows[0]!.quantity).toBe(2);
      expect(bom.rows[0]!.totalMassGrams).toBeCloseTo(240.0, 12);
      expect(bom.rows[1]!.partNumber).toBe('PN-002');
      expect(bom.rows[1]!.quantity).toBe(8);
      expect(bom.rows[1]!.totalMassGrams).toBeCloseTo(36.0, 12);
      expect(bom.totalMassGrams).toBeCloseTo(276.0, 12);
    });

    it('rejects direct self-loops and indirect subassembly cycles with CYCLE_DETECTED', () => {
      const selfLoopDoc: AssemblyDocument = {
        id: 'self-loop',
        name: 'Self Loop',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {},
        assemblies: {
          root: {
            id: 'root',
            name: 'Root',
            children: [
              {
                id: 'self',
                name: 'SelfRef',
                targetKind: 'subassembly',
                targetId: 'root',
                transform: identitySE3(),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };
      expectDagErrorCode(() => validateAssemblyDocument(selfLoopDoc), 'CYCLE_DETECTED');

      const threeCycleDoc: AssemblyDocument = {
        id: 'three-cycle',
        name: 'Three-Node Cycle',
        precisionProfile: 'machining',
        rootAssemblyId: 'a',
        parts: {},
        assemblies: {
          a: {
            id: 'a',
            name: 'A',
            children: [
              {
                id: 'to-b',
                name: 'ToB',
                targetKind: 'subassembly',
                targetId: 'b',
                transform: identitySE3(),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
          b: {
            id: 'b',
            name: 'B',
            children: [
              {
                id: 'to-c',
                name: 'ToC',
                targetKind: 'subassembly',
                targetId: 'c',
                transform: identitySE3(),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
          c: {
            id: 'c',
            name: 'C',
            children: [
              {
                id: 'to-a',
                name: 'ToA',
                targetKind: 'subassembly',
                targetId: 'a',
                transform: identitySE3(),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };
      expectDagErrorCode(() => validateAssemblyDocument(threeCycleDoc), 'CYCLE_DETECTED');
    });

    it('rejects missing references, negative/zero densities, and rolls back handles on error (P-13 = 0)', () => {
      const missingPartDoc: AssemblyDocument = {
        id: 'missing-part',
        name: 'Missing Part',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {},
        assemblies: {
          root: {
            id: 'root',
            name: 'Root',
            children: [
              {
                id: 'c1',
                name: 'Ghost',
                targetKind: 'part',
                targetId: 'does-not-exist',
                transform: identitySE3(),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };
      expectDagErrorCode(() => validateAssemblyDocument(missingPartDoc), 'MISSING_REFERENCE');

      const badDensityDoc: AssemblyDocument = {
        id: 'bad-density',
        name: 'Bad Density',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {
          p1: {
            id: 'p1',
            name: 'Part1',
            material: { id: 'm1', name: 'Negative', densityGPerCm3: -2.5 },
          },
        },
        assemblies: {
          root: { id: 'root', name: 'Root', children: [] },
        },
      };
      expectDagErrorCode(() => validateAssemblyDocument(badDensityDoc), 'INVALID_MATERIAL');

      // Partial instantiation failure must release already-allocated located handles (P-13 = 0).
      const twoPartDoc: AssemblyDocument = {
        id: 'rollback-doc',
        name: 'Rollback Check',
        precisionProfile: 'machining',
        rootAssemblyId: 'root',
        parts: {
          p1: makeSimplePart('p1', 'Part1', 'P1', STEEL),
          p2: makeSimplePart('p2', 'Part2', 'P2', BRASS),
        },
        assemblies: {
          root: {
            id: 'root',
            name: 'Root',
            children: [
              {
                id: 'i1',
                name: 'Inst1',
                targetKind: 'part',
                targetId: 'p1',
                transform: makeTransform(10, 0, 0),
                grounded: true,
                suppressed: false,
                visible: true,
              },
              {
                id: 'i2',
                name: 'Inst2',
                targetKind: 'part',
                targetId: 'p2',
                transform: makeTransform(20, 0, 0),
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };

      const proto1 = kernel.createBox({ width: 10, depth: 10, height: 10 });
      try {
        expectDagErrorCode(
          () => instantiateAssemblyShapes(kernel, twoPartDoc, new Map([['p1', proto1]])),
          'MISSING_REFERENCE',
        );
        // Only proto1 remains active; located handle for i1 was rolled back.
        expect(kernel.getActiveShapeCount()).toBe(1);
      } finally {
        kernel.releaseShape(proto1);
      }
      assertZeroLeaks(kernel);
    });
  });

  it('A-06: parallel-axis assembly mass, CoM, and 3x3 inertia tensor rollup vs closed form [value=1e-6]', () => {
    // Part 1: Box 20 x 30 x 40 mm in local frame [0..20, 0..30, 0..40] (brass, rho = 8.44 g/cm^3)
    // Part 2: Cylinder r = 10 mm, h = 50 mm in local frame z in [0..50] (steel, rho = 8.0 g/cm^3)
    const boxId = kernel.createBox({ width: 20, depth: 30, height: 40 });
    const cylId = kernel.createCylinder({ radius: 10, height: 50 });

    try {
      const tSub = makeTransform(25, -15, 10, 0.25, -0.35, 0.45);
      const tBoxLocal = makeTransform(10, 5, -8, 0.4, 0.2, -0.6);
      const tCylLocal = makeTransform(-30, 40, 12, -0.5, 0.7, 0.3);
      const tBox2World = makeTransform(-40, -25, 35, 0.8, -0.2, 1.1);

      const doc: AssemblyDocument = {
        id: 'a06-assembly',
        name: 'Parallel-Axis Verification Assembly',
        precisionProfile: 'horology',
        rootAssemblyId: 'root',
        parts: {
          box: { id: 'box', name: 'BrassBlock', partNumber: 'A06-1', material: BRASS },
          cyl: { id: 'cyl', name: 'SteelShaft', partNumber: 'A06-2', material: STEEL },
        },
        assemblies: {
          root: {
            id: 'root',
            name: 'Root',
            children: [
              {
                id: 'sub',
                name: 'RotatedSubassembly',
                targetKind: 'subassembly',
                targetId: 'sub1',
                transform: tSub,
                grounded: true,
                suppressed: false,
                visible: true,
              },
              {
                id: 'box-2',
                name: 'BrassBlockWorld',
                targetKind: 'part',
                targetId: 'box',
                transform: tBox2World,
                grounded: false,
                suppressed: false,
                visible: true,
              },
              {
                // Suppressed heavy cylinder — MUST be excluded from mass/CoM/inertia!
                id: 'cyl-suppressed',
                name: 'SuppressedShaft',
                targetKind: 'part',
                targetId: 'cyl',
                transform: makeTransform(500, -500, 500),
                grounded: false,
                suppressed: true,
                visible: true,
              },
            ],
          },
          sub1: {
            id: 'sub1',
            name: 'Sub1',
            children: [
              {
                id: 'box-1',
                name: 'SubBrassBlock',
                targetKind: 'part',
                targetId: 'box',
                transform: tBoxLocal,
                grounded: false,
                suppressed: false,
                visible: true,
              },
              {
                id: 'cyl-1',
                name: 'SubSteelShaft',
                targetKind: 'part',
                targetId: 'cyl',
                transform: tCylLocal,
                grounded: false,
                suppressed: false,
                visible: true,
              },
            ],
          },
        },
      };

      // Verify OCCT mass queries are cached per unique PartDefinitionId (2 queries for 3 active instances).
      let volumeCalls = 0;
      let inertiaCalls = 0;
      const countingKernel: BRepKernel = new Proxy(kernel, {
        get(target, prop, receiver) {
          if (prop === 'getVolume') {
            return (id: ShapeId) => {
              volumeCalls += 1;
              return target.getVolume(id);
            };
          }
          if (prop === 'getInertia') {
            return (id: ShapeId) => {
              inertiaCalls += 1;
              return target.getInertia(id);
            };
          }
          const value = Reflect.get(target, prop, receiver) as unknown;
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });

      const protoMap = new Map<string, ShapeId>([
        ['box', boxId],
        ['cyl', cylId],
      ]);
      const cachedPartProps = computeCachedPartMassProperties(countingKernel, doc, protoMap);
      expect(volumeCalls).toBe(2);
      expect(inertiaCalls).toBe(2);

      const measured = computeAssemblyMassProperties(doc, cachedPartProps);
      expect(measured.instanceCount).toBe(3);
      expect(measured.uniquePartCount).toBe(2);

      // Analytical closed-form reference computed independently from first principles.
      const w = 20;
      const d = 30;
      const h = 40;
      const vBox = w * d * h;
      const mBox = vBox * BRASS.densityGPerCm3 * 1e-3;
      const comBoxLocal: Vec3 = [w / 2, d / 2, h / 2];
      const iBoxLocal: InertiaTensor3x3 = [
        (mBox * (d * d + h * h)) / 12, 0, 0,
        0, (mBox * (w * w + h * h)) / 12, 0,
        0, 0, (mBox * (w * w + d * d)) / 12,
      ];

      const r = 10;
      const hc = 50;
      const vCyl = Math.PI * r * r * hc;
      const mCyl = vCyl * STEEL.densityGPerCm3 * 1e-3;
      const comCylLocal: Vec3 = [0, 0, hc / 2];
      const iCylXY = (mCyl * (3 * r * r + hc * hc)) / 12;
      const iCylZ = (mCyl * r * r) / 2;
      const iCylLocal: InertiaTensor3x3 = [
        iCylXY, 0, 0,
        0, iCylXY, 0,
        0, 0, iCylZ,
      ];

      const flattened = flattenAssemblyInstances(doc);
      expect(flattened).toHaveLength(3);

      const bodies = flattened.map((inst) => {
        const isBox = inst.partDefinitionId === 'box';
        const mass = isBox ? mBox : mCyl;
        const cLocal = isBox ? comBoxLocal : comCylLocal;
        const iLocal = isBox ? iBoxLocal : iCylLocal;
        const R = inst.worldTransform.rotation;
        const p = inst.worldTransform.translation;
        const cWorld: Vec3 = [
          R[0]! * cLocal[0] + R[1]! * cLocal[1] + R[2]! * cLocal[2] + p[0]!,
          R[3]! * cLocal[0] + R[4]! * cLocal[1] + R[5]! * cLocal[2] + p[1]!,
          R[6]! * cLocal[0] + R[7]! * cLocal[1] + R[8]! * cLocal[2] + p[2]!,
        ];
        return { mass, R, cWorld, iLocal };
      });

      const refMass = bodies.reduce((s, b) => s + b.mass, 0);
      const refCom: Vec3 = [
        bodies.reduce((s, b) => s + b.mass * b.cWorld[0], 0) / refMass,
        bodies.reduce((s, b) => s + b.mass * b.cWorld[1], 0) / refMass,
        bodies.reduce((s, b) => s + b.mass * b.cWorld[2], 0) / refMass,
      ];

      const refI = new Float64Array(9);
      for (const b of bodies) {
        const iRot = mulMat3(mulMat3(b.R, b.iLocal), transposeMat3(b.R));
        const dx = b.cWorld[0] - refCom[0];
        const dy = b.cWorld[1] - refCom[1];
        const dz = b.cWorld[2] - refCom[2];
        const dSq = dx * dx + dy * dy + dz * dz;
        const shift = [
          b.mass * (dSq - dx * dx), -b.mass * dx * dy, -b.mass * dx * dz,
          -b.mass * dx * dy, b.mass * (dSq - dy * dy), -b.mass * dy * dz,
          -b.mass * dx * dz, -b.mass * dy * dz, b.mass * (dSq - dz * dz),
        ];
        for (let k = 0; k < 9; k += 1) {
          refI[k] = refI[k]! + iRot[k]! + shift[k]!;
        }
      }

      const massRelErr = Math.abs(measured.massGrams - refMass) / refMass;
      const comErr = vecDist(measured.centerOfMassMm, refCom);
      const refINorm = Math.max(Math.abs(refI[0]!), Math.abs(refI[4]!), Math.abs(refI[8]!));
      let inertiaRelErr = 0;
      for (let k = 0; k < 9; k += 1) {
        const rel = Math.abs(measured.inertiaTensorGmm2[k]! - refI[k]!) / refINorm;
        if (rel > inertiaRelErr) inertiaRelErr = rel;
      }

      // Verify exact tensor symmetry too.
      expect(measured.inertiaTensorGmm2[1]).toBe(measured.inertiaTensorGmm2[3]);
      expect(measured.inertiaTensorGmm2[2]).toBe(measured.inertiaTensorGmm2[6]);
      expect(measured.inertiaTensorGmm2[5]).toBe(measured.inertiaTensorGmm2[7]);

      const maxRelErr = Math.max(massRelErr, comErr / 100, inertiaRelErr);
      expect(massRelErr).toBeLessThanOrEqual(1e-6);
      expect(comErr).toBeLessThanOrEqual(1e-6);
      expect(inertiaRelErr).toBeLessThanOrEqual(1e-6);
      expect(maxRelErr).toBeLessThanOrEqual(1e-6);

      // Cross-check single-part computePartMassProperties and cached BOM metrics consistency.
      const boxProps = computePartMassProperties(kernel, boxId, BRASS, 'box');
      expect(Math.abs(boxProps.massGrams - mBox) / mBox).toBeLessThanOrEqual(1e-9);
      const cachedBom = computeCachedPartBomMetrics(kernel, doc, protoMap);
      const bom = extractAssemblyBom(doc, cachedBom);
      expect(bom.totalInstanceCount).toBe(3);
      expect(Math.abs(bom.totalMassGrams - measured.massGrams) / measured.massGrams).toBeLessThanOrEqual(1e-12);
    } finally {
      kernel.releaseShape(cylId);
      kernel.releaseShape(boxId);
    }
  });

  it('ADR 007 Spike #2: booleanIntersect on locateShape() instances matches analytical overlap & deep transform without mutating shared prototype', () => {
    const proto = kernel.createBox({ width: 20, depth: 20, height: 20 });
    try {
      const protoVolBefore = kernel.getVolume(proto);
      const protoComBefore = kernel.getCenterOfMass(proto);
      const protoBoxBefore = kernel.getBoundingBox(proto);

      // Case 1: Axis-aligned translation overlap: [0..20]^3 ∩ [10..30]x[5..25]x[0..20] = 10 * 15 * 20 = 3000 mm^3
      const matA: AffineMatrix3x4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      const matB: AffineMatrix3x4 = [1, 0, 0, 10, 0, 1, 0, 5, 0, 0, 1, 0];
      const locA = kernel.locateShape(proto, matA);
      const locB = kernel.locateShape(proto, matB);
      const deepA = kernel.transformShape(proto, matA).shapeId;
      const deepB = kernel.transformShape(proto, matB).shapeId;

      try {
        const overlapLoc = kernel.booleanIntersect(locA, [locB], 0);
        const overlapDeep = kernel.booleanIntersect(deepA, [deepB], 0);
        try {
          const volLoc = kernel.getVolume(overlapLoc);
          const volDeep = kernel.getVolume(overlapDeep);
          const comLoc = kernel.getCenterOfMass(overlapLoc);
          const comDeep = kernel.getCenterOfMass(overlapDeep);

          expect(kernel.isValidShape(overlapLoc)).toBe(true);
          expect(Math.abs(volLoc - 3000)).toBeLessThanOrEqual(1e-6);
          expect(Math.abs(volLoc - volDeep)).toBeLessThanOrEqual(1e-9);
          expect(vecDist(comLoc, [15, 12.5, 10])).toBeLessThanOrEqual(1e-6);
          expect(vecDist(comLoc, comDeep)).toBeLessThanOrEqual(1e-9);
        } finally {
          kernel.releaseShape(overlapDeep);
          kernel.releaseShape(overlapLoc);
        }
      } finally {
        kernel.releaseShape(deepB);
        kernel.releaseShape(deepA);
        kernel.releaseShape(locB);
        kernel.releaseShape(locA);
      }

      // Case 2: Rotated + translated located pair compared against deep transformShape
      const matRotA = se3ToAffineMatrix3x4(makeTransform(0, 0, 0, 0, 0, 0));
      const matRotB = se3ToAffineMatrix3x4(makeTransform(8, 4, 2, 0.2, 0.3, 0.4));
      const locRotA = kernel.locateShape(proto, matRotA);
      const locRotB = kernel.locateShape(proto, matRotB);
      const deepRotA = kernel.transformShape(proto, matRotA).shapeId;
      const deepRotB = kernel.transformShape(proto, matRotB).shapeId;
      try {
        const overlapLocRot = kernel.booleanIntersect(locRotA, [locRotB], 0);
        const overlapDeepRot = kernel.booleanIntersect(deepRotA, [deepRotB], 0);
        try {
          expect(kernel.isValidShape(overlapLocRot)).toBe(true);
          const vLoc = kernel.getVolume(overlapLocRot);
          const vDeep = kernel.getVolume(overlapDeepRot);
          expect(vLoc).toBeGreaterThan(0);
          expect(Math.abs(vLoc - vDeep)).toBeLessThanOrEqual(1e-6);
          expect(
            vecDist(kernel.getCenterOfMass(overlapLocRot), kernel.getCenterOfMass(overlapDeepRot)),
          ).toBeLessThanOrEqual(1e-6);
        } finally {
          kernel.releaseShape(overlapDeepRot);
          kernel.releaseShape(overlapLocRot);
        }
      } finally {
        kernel.releaseShape(deepRotB);
        kernel.releaseShape(deepRotA);
        kernel.releaseShape(locRotB);
        kernel.releaseShape(locRotA);
      }

      // Shared prototype must remain completely unmutated.
      expect(kernel.getVolume(proto)).toBe(protoVolBefore);
      expect(vecDist(kernel.getCenterOfMass(proto), protoComBefore)).toBe(0);
      const protoBoxAfter = kernel.getBoundingBox(proto);
      expect(vecDist(protoBoxAfter.min, protoBoxBefore.min)).toBe(0);
      expect(vecDist(protoBoxAfter.max, protoBoxBefore.max)).toBe(0);
    } finally {
      kernel.releaseShape(proto);
    }
  });
});
