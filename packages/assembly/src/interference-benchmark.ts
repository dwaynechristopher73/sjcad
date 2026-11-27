/**
 * 500-Part Voron-Class Exact B-Rep Interference Benchmark (`P-15`, `P-12`, `P-13 = 0`).
 *
 * Provides:
 * - `buildVoronClashBenchmarkFixture(kernel, 500)`: clean 500-part Voron-class assembly
 *   with `30 mm` hardware-bank spacing, **2 explicitly seeded clashes (`> 10 mm^3` each)**,
 *   and **10 explicitly seeded tangent contacts (`0` false clashes)**.
 * - `runM52InterferenceBenchmarks()`: dynamic `P-15` benchmark entrypoint (`1 warm-up + 5
 *   measured runs`, single OCCT kernel instance, `P-15 <= 10,000 ms` med, `P-12 <= 2.5 GB`,
 *   `P-13 = 0`) plus informational 1-run dense stress timing on Wave 4's original `482`-candidate
 *   `buildVoronClassAssemblyFixture(500)`.
 */

import {
  createOcctWasmKernel,
  type BRepKernel,
  type MetricResult,
  type ShapeId,
} from '@sjcad/kernel';
import { createSE3, identityMat3, type SE3Transform } from './se3.js';
import {
  eulerXYZToRotationMatrix,
  flattenAssemblyInstances,
  validateAssemblyDocument,
} from './assembly-dag.js';
import {
  buildVoronClassAssemblyFixture,
  type VoronAssemblyFixture,
} from './assembly-benchmark.js';
import type {
  AssemblyDocument,
  AssemblyNode,
  AssemblyNodeId,
  ComponentInstance,
  MaterialSpec,
  PartDefinition,
  PartDefinitionId,
} from './assembly-schema.js';
import { checkAssemblyInterference, type InterferenceReport } from './interference.js';

const BYTES_PER_GIB = 1024 ** 3;
const P15_MAX_MEDIAN_MS = 10_000;
const P12_MAX_HEAP_GB = 2.5;

/** High-resolution monotonic clock in milliseconds without DOM/Node type globals. */
function nowMs(): number {
  const perf = (globalThis as { readonly performance?: { readonly now?: () => number } })
    .performance;
  if (perf !== undefined && typeof perf.now === 'function') {
    return perf.now();
  }
  return Date.now();
}

function makeTransform(
  tx: number,
  ty: number,
  tz: number,
  rx = 0,
  ry = 0,
  rz = 0,
): SE3Transform {
  const rot =
    rx === 0 && ry === 0 && rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(rx, ry, rz);
  return createSE3(rot, [tx, ty, tz]);
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[idx]!;
}

function assertZeroKernelLeaks(kernel: BRepKernel, phase: string): void {
  const activeJs = kernel.getActiveShapeCount();
  const activeWasm = kernel.getWasmShapeCount();
  if (activeJs !== 0 || activeWasm !== 0) {
    throw new Error(
      `P-13 handle leak detected after ${phase}: activeJs=${String(activeJs)}, activeWasm=${String(activeWasm)}.`,
    );
  }
}

const MAT_ALU_6061: MaterialSpec = {
  id: 'alu-6061',
  name: '6061-T6 Aluminum',
  densityGPerCm3: 2.7,
  colorSrgb: [0.75, 0.77, 0.8],
};
const MAT_STEEL_304: MaterialSpec = {
  id: 'steel-304',
  name: '304 Stainless Steel',
  densityGPerCm3: 8.0,
  colorSrgb: [0.58, 0.6, 0.64],
};
const MAT_ABS_RED: MaterialSpec = {
  id: 'abs-red',
  name: 'Voron Accent ABS',
  densityGPerCm3: 1.04,
  colorSrgb: [0.78, 0.12, 0.14],
};
const MAT_ABS_BLACK: MaterialSpec = {
  id: 'abs-black',
  name: 'Structural ABS',
  densityGPerCm3: 1.04,
  colorSrgb: [0.16, 0.17, 0.19],
};
const MAT_CAST_ALU: MaterialSpec = {
  id: 'mic6-alu',
  name: 'MIC-6 Cast Aluminum',
  densityGPerCm3: 2.8,
  colorSrgb: [0.82, 0.84, 0.86],
};
const MAT_RUBBER: MaterialSpec = {
  id: 'epdm-rubber',
  name: 'EPDM Foot Rubber',
  densityGPerCm3: 1.15,
  colorSrgb: [0.1, 0.1, 0.12],
};

interface PrototypeSpec {
  readonly def: PartDefinition;
  readonly build: (kernel: BRepKernel) => ShapeId;
}

function buildCornerBracket(kernel: BRepKernel): ShapeId {
  const legA = kernel.createBox({ width: 28, depth: 20, height: 6 });
  const legB = kernel.createBox({ width: 6, depth: 20, height: 28 });
  try {
    return kernel.booleanFuse(legA, [legB], 1e-3);
  } finally {
    kernel.releaseShape(legB);
    kernel.releaseShape(legA);
  }
}

function buildGantryCarriage(kernel: BRepKernel): ShapeId {
  const body = kernel.createBox({ width: 34, depth: 26, height: 12 });
  const bore = kernel.createCylinder({ radius: 4, height: 16, origin: [17, 13, -2] });
  try {
    return kernel.booleanCut(body, [bore], 1e-3);
  } finally {
    kernel.releaseShape(bore);
    kernel.releaseShape(body);
  }
}

const CLASH_BENCH_PROTOTYPES: readonly PrototypeSpec[] = [
  {
    def: { id: 'ext-2020-v', name: 'Extrusion 2020 Vertical', partNumber: 'VRN-101', material: MAT_ALU_6061 },
    build: (k) => k.createBox({ width: 20, depth: 20, height: 450 }),
  },
  {
    def: { id: 'ext-2020-h', name: 'Extrusion 2020 Horizontal', partNumber: 'VRN-102', material: MAT_ALU_6061 },
    build: (k) => k.createBox({ width: 410, depth: 20, height: 20 }),
  },
  {
    def: { id: 'corner-bracket', name: 'Corner L-Bracket', partNumber: 'VRN-201', material: MAT_ABS_RED },
    build: buildCornerBracket,
  },
  {
    def: { id: 'gantry-rail', name: 'MGN12 Linear Rail', partNumber: 'VRN-301', material: MAT_STEEL_304 },
    build: (k) => k.createBox({ width: 380, depth: 12, height: 8 }),
  },
  {
    def: { id: 'gantry-carriage', name: 'MGN12H Carriage Block', partNumber: 'VRN-302', material: MAT_ABS_RED },
    build: buildGantryCarriage,
  },
  {
    def: { id: 'idler-pulley', name: 'GT2 20T Idler Pulley', partNumber: 'VRN-401', material: MAT_ALU_6061 },
    build: (k) => k.createCylinder({ radius: 8, height: 10 }),
  },
  {
    def: { id: 'spacer-m5', name: 'M5 Precision Spacer', partNumber: 'VRN-402', material: MAT_STEEL_304 },
    build: (k) => k.createCylinder({ radius: 4.5, height: 6 }),
  },
  {
    def: { id: 'm5-shcs', name: 'M5x14 SHCS Fastener', partNumber: 'VRN-501', material: MAT_STEEL_304 },
    build: (k) => k.createCylinder({ radius: 2.5, height: 14 }),
  },
  {
    def: { id: 'm3-shcs', name: 'M3x10 SHCS Fastener', partNumber: 'VRN-502', material: MAT_STEEL_304 },
    build: (k) => k.createCylinder({ radius: 1.5, height: 10 }),
  },
  {
    def: { id: 'bed-plate', name: 'MIC-6 Heated Build Plate', partNumber: 'VRN-601', material: MAT_CAST_ALU },
    build: (k) => k.createBox({ width: 300, depth: 300, height: 8 }),
  },
  {
    def: { id: 'z-drive-block', name: 'Z-Drive Motor Housing', partNumber: 'VRN-701', material: MAT_ABS_BLACK },
    build: (k) => k.createBox({ width: 46, depth: 42, height: 24 }),
  },
  {
    def: { id: 'taper-foot', name: 'Vibration Isolation Foot', partNumber: 'VRN-801', material: MAT_RUBBER },
    build: (k) => k.createCone({ bottomRadius: 14, topRadius: 10, height: 15 }),
  },
];

/** Handle-tracked 500-part Voron clash benchmark fixture with exact seeded clash/tangent counts. */
export interface VoronClashBenchmarkFixture extends VoronAssemblyFixture {
  readonly expectedClashCount: number;
  readonly expectedTangentCount: number;
}

/**
 * Build the primary `P-15` 500-part Voron-class clash benchmark fixture:
 * - Clean non-overlapping frame, gantry, Z-drive, and `30 mm`-pitched hardware banks
 * - **2 explicitly seeded clashes (`> 10 mm^3` each)**: one planar box-box overlap (`2,016 mm^3`)
 *   and one curved cylinder-cylinder lens overlap (`~104.64 mm^3`)
 * - **10 explicitly seeded tangent contacts (`0 mm^3` overlap)**: 4 planar face-to-face contacts,
 *   3 curved cylinder-to-cylinder contacts, and 3 axial cylinder end-cap contacts
 */
export function buildVoronClashBenchmarkFixture(
  kernel: BRepKernel,
  targetInstanceCount = 500,
): VoronClashBenchmarkFixture {
  if (!Number.isInteger(targetInstanceCount) || targetInstanceCount < 60) {
    throw new RangeError(
      `targetInstanceCount must be an integer >= 60, received ${String(targetInstanceCount)}.`,
    );
  }

  const prototypeShapes = new Map<PartDefinitionId, ShapeId>();
  const parts: Record<PartDefinitionId, PartDefinition> = {};

  try {
    for (const spec of CLASH_BENCH_PROTOTYPES) {
      const shapeId = spec.build(kernel);
      prototypeShapes.set(spec.def.id, shapeId);
      parts[spec.def.id] = spec.def;
    }
  } catch (error: unknown) {
    for (const shapeId of prototypeShapes.values()) {
      kernel.releaseShape(shapeId);
    }
    throw error;
  }

  // 1. Frame subassembly (16 leaves, clean 2 mm assembly clearance between extrusions/feet).
  const frameChildren: ComponentInstance[] = [
    { id: 'col-fl', name: 'ColumnFL', targetKind: 'part', targetId: 'ext-2020-v', transform: makeTransform(0, 0, 20), grounded: true, suppressed: false, visible: true },
    { id: 'col-fr', name: 'ColumnFR', targetKind: 'part', targetId: 'ext-2020-v', transform: makeTransform(434, 0, 20), grounded: true, suppressed: false, visible: true },
    { id: 'col-bl', name: 'ColumnBL', targetKind: 'part', targetId: 'ext-2020-v', transform: makeTransform(0, 434, 20), grounded: true, suppressed: false, visible: true },
    { id: 'col-br', name: 'ColumnBR', targetKind: 'part', targetId: 'ext-2020-v', transform: makeTransform(434, 434, 20), grounded: true, suppressed: false, visible: true },
    { id: 'foot-fl', name: 'FootFL', targetKind: 'part', targetId: 'taper-foot', transform: makeTransform(10, 10, 0), grounded: true, suppressed: false, visible: true },
    { id: 'foot-fr', name: 'FootFR', targetKind: 'part', targetId: 'taper-foot', transform: makeTransform(444, 10, 0), grounded: true, suppressed: false, visible: true },
    { id: 'foot-bl', name: 'FootBL', targetKind: 'part', targetId: 'taper-foot', transform: makeTransform(10, 444, 0), grounded: true, suppressed: false, visible: true },
    { id: 'foot-br', name: 'FootBR', targetKind: 'part', targetId: 'taper-foot', transform: makeTransform(444, 444, 0), grounded: true, suppressed: false, visible: true },
    { id: 'rail-bot-front', name: 'RailBottomFront', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(22, 0, 20), grounded: true, suppressed: false, visible: true },
    { id: 'rail-bot-back', name: 'RailBottomBack', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(22, 434, 20), grounded: true, suppressed: false, visible: true },
    { id: 'rail-bot-left', name: 'RailBottomLeft', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(20, 22, 20, 0, 0, Math.PI / 2), grounded: true, suppressed: false, visible: true },
    { id: 'rail-bot-right', name: 'RailBottomRight', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(454, 22, 20, 0, 0, Math.PI / 2), grounded: true, suppressed: false, visible: true },
    { id: 'rail-top-front', name: 'RailTopFront', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(22, 0, 450), grounded: true, suppressed: false, visible: true },
    { id: 'rail-top-back', name: 'RailTopBack', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(22, 434, 450), grounded: true, suppressed: false, visible: true },
    { id: 'rail-top-left', name: 'RailTopLeft', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(20, 22, 450, 0, 0, Math.PI / 2), grounded: true, suppressed: false, visible: true },
    { id: 'rail-top-right', name: 'RailTopRight', targetKind: 'part', targetId: 'ext-2020-h', transform: makeTransform(454, 22, 450, 0, 0, Math.PI / 2), grounded: true, suppressed: false, visible: true },
  ];

  // 2. Z-Drive & Bed subassembly (5 leaves, Z in [50, 108]).
  const zDriveChildren: ComponentInstance[] = [
    { id: 'bed', name: 'BuildPlate', targetKind: 'part', targetId: 'bed-plate', transform: makeTransform(77, 77, 100), grounded: true, suppressed: false, visible: true },
    { id: 'z-fl', name: 'ZDriveFL', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(30, 30, 50), grounded: true, suppressed: false, visible: true },
    { id: 'z-fr', name: 'ZDriveFR', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(378, 30, 50), grounded: true, suppressed: false, visible: true },
    { id: 'z-bl', name: 'ZDriveBL', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(30, 382, 50), grounded: true, suppressed: false, visible: true },
    { id: 'z-br', name: 'ZDriveBR', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(378, 382, 50), grounded: true, suppressed: false, visible: true },
  ];

  // 3. Gantry subassembly (14 leaves, Z in [280, 325]).
  const gantryChildren: ComponentInstance[] = [
    { id: 'rail-x', name: 'GantryRailX', targetKind: 'part', targetId: 'gantry-rail', transform: makeTransform(37, 220, 300), grounded: false, suppressed: false, visible: true },
    { id: 'rail-yl', name: 'GantryRailYLeft', targetKind: 'part', targetId: 'gantry-rail', transform: makeTransform(34, 37, 280, 0, 0, Math.PI / 2), grounded: false, suppressed: false, visible: true },
    { id: 'rail-yr', name: 'GantryRailYRight', targetKind: 'part', targetId: 'gantry-rail', transform: makeTransform(432, 37, 280, 0, 0, Math.PI / 2), grounded: false, suppressed: false, visible: true },
    { id: 'carriage-x', name: 'ToolheadCarriage', targetKind: 'part', targetId: 'gantry-carriage', transform: makeTransform(208, 213, 312), grounded: false, suppressed: false, visible: true },
    { id: 'carriage-yl', name: 'YCarriageLeft', targetKind: 'part', targetId: 'gantry-carriage', transform: makeTransform(22, 120, 292), grounded: false, suppressed: false, visible: true },
    { id: 'carriage-yr', name: 'YCarriageRight', targetKind: 'part', targetId: 'gantry-carriage', transform: makeTransform(398, 120, 292), grounded: false, suppressed: false, visible: true },
  ];
  for (let i = 0; i < 4; i += 1) {
    const x = i % 2 === 0 ? 60 : 390;
    const y = i < 2 ? 60 : 390;
    gantryChildren.push(
      { id: `idler-${String(i)}`, name: `GantryIdler_${String(i)}`, targetKind: 'part', targetId: 'idler-pulley', transform: makeTransform(x, y, 315), grounded: false, suppressed: false, visible: true },
      { id: `spacer-${String(i)}`, name: `GantrySpacer_${String(i)}`, targetKind: 'part', targetId: 'spacer-m5', transform: makeTransform(x, y, 300), grounded: false, suppressed: false, visible: true },
    );
  }

  // 4. Explicitly seeded clashes (2 pairs = 4 leaves, > 10 mm^3 each) + tangent contacts (10 pairs = 20 leaves) in Z in [155, 235].
  const seededChildren: ComponentInstance[] = [
    // Seeded Clash 1: planar box-box overlap (2 x 42 x 24 = 2,016 mm^3)
    { id: 'clash-box-a', name: 'SeededClashBoxA', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(50, 50, 160), grounded: false, suppressed: false, visible: true },
    { id: 'clash-box-b', name: 'SeededClashBoxB', targetKind: 'part', targetId: 'z-drive-block', transform: makeTransform(94, 50, 160), grounded: false, suppressed: false, visible: true },
    // Seeded Clash 2: curved cylinder-cylinder overlap (R=8, H=10, d=14 -> ~104.64 mm^3)
    { id: 'clash-cyl-a', name: 'SeededClashCylA', targetKind: 'part', targetId: 'idler-pulley', transform: makeTransform(200, 60, 160), grounded: false, suppressed: false, visible: true },
    { id: 'clash-cyl-b', name: 'SeededClashCylB', targetKind: 'part', targetId: 'idler-pulley', transform: makeTransform(214, 60, 160), grounded: false, suppressed: false, visible: true },
  ];

  // 4 planar face-to-face tangent bracket pairs (X step 80 mm, pair width 56 mm)
  for (let i = 0; i < 4; i += 1) {
    const xBase = 50 + i * 80;
    seededChildren.push(
      { id: `tan-planar-${String(i)}-a`, name: `TangentPlanar_${String(i)}_A`, targetKind: 'part', targetId: 'corner-bracket', transform: makeTransform(xBase, 150, 200), grounded: false, suppressed: false, visible: true },
      { id: `tan-planar-${String(i)}-b`, name: `TangentPlanar_${String(i)}_B`, targetKind: 'part', targetId: 'corner-bracket', transform: makeTransform(xBase + 28, 150, 200), grounded: false, suppressed: false, visible: true },
    );
  }
  // 3 curved cylinder-to-cylinder tangent pulley pairs (R=8, center spacing 16 mm)
  for (let j = 0; j < 3; j += 1) {
    const xBase = 60 + j * 80;
    seededChildren.push(
      { id: `tan-cyl-${String(j)}-a`, name: `TangentCyl_${String(j)}_A`, targetKind: 'part', targetId: 'idler-pulley', transform: makeTransform(xBase, 240, 200), grounded: false, suppressed: false, visible: true },
      { id: `tan-cyl-${String(j)}-b`, name: `TangentCyl_${String(j)}_B`, targetKind: 'part', targetId: 'idler-pulley', transform: makeTransform(xBase + 16, 240, 200), grounded: false, suppressed: false, visible: true },
    );
  }
  // 3 axial end-cap tangent spacer pairs (H=6, stacked at Z=200 and Z=206)
  for (let k = 0; k < 3; k += 1) {
    const xBase = 60 + k * 80;
    seededChildren.push(
      { id: `tan-axial-${String(k)}-a`, name: `TangentAxial_${String(k)}_A`, targetKind: 'part', targetId: 'spacer-m5', transform: makeTransform(xBase, 320, 200), grounded: false, suppressed: false, visible: true },
      { id: `tan-axial-${String(k)}-b`, name: `TangentAxial_${String(k)}_B`, targetKind: 'part', targetId: 'spacer-m5', transform: makeTransform(xBase, 320, 206), grounded: false, suppressed: false, visible: true },
    );
  }

  // 5. Clean 30 mm-pitched hardware banks above frame (Z = 520, 580, 640, 700).
  const fixedLeaves =
    frameChildren.length + zDriveChildren.length + gantryChildren.length + seededChildren.length;
  const remaining = Math.max(0, targetInstanceCount - fixedLeaves);
  const fastenerCycleIds: readonly PartDefinitionId[] = [
    'm5-shcs',
    'm3-shcs',
    'spacer-m5',
    'idler-pulley',
    'corner-bracket',
  ];

  const bankCount = 4;
  const bankNodes: Record<AssemblyNodeId, AssemblyNode> = {};
  const bankInstances: ComponentInstance[] = [];

  for (let bank = 0; bank < bankCount; bank += 1) {
    const startIdx = Math.floor((bank * remaining) / bankCount);
    const endIdx = Math.floor(((bank + 1) * remaining) / bankCount);
    const bankChildren: ComponentInstance[] = [];
    for (let idx = startIdx; idx < endIdx; idx += 1) {
      const localIdx = idx - startIdx;
      const partId = fastenerCycleIds[idx % fastenerCycleIds.length]!;
      const col = localIdx % 16;
      const row = Math.floor(localIdx / 16);
      // Center cylindrical prototypes inside each 30 mm cell so every cell stays strictly inside [0..28] x [0..20].
      const cellOffset = partId === 'corner-bracket' ? 0 : 10;
      bankChildren.push({
        id: `hw-${String(idx)}`,
        name: `Hardware_${String(idx)}`,
        targetKind: 'part',
        targetId: partId,
        transform: makeTransform(col * 30 + cellOffset, row * 30 + cellOffset, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      });
    }
    const bankAsmId = `sub-clash-bank-${String(bank)}`;
    bankNodes[bankAsmId] = {
      id: bankAsmId,
      name: `CleanHardwareBank_${String(bank)}`,
      children: bankChildren,
    };
    bankInstances.push({
      id: `bank-${String(bank)}`,
      name: `CleanHardwareBank_${String(bank)}`,
      targetKind: 'subassembly',
      targetId: bankAsmId,
      transform: makeTransform(30, 30, 520 + bank * 60),
      grounded: false,
      suppressed: false,
      visible: true,
    });
  }

  const rootAssembly: AssemblyNode = {
    id: 'voron-clash-root',
    name: 'VoronClashBenchmarkAssembly',
    children: [
      { id: 'frame-sub', name: 'FrameSubassembly', targetKind: 'subassembly', targetId: 'sub-frame', transform: makeTransform(0, 0, 0), grounded: true, suppressed: false, visible: true },
      { id: 'zdrive-sub', name: 'ZDriveAndBedSubassembly', targetKind: 'subassembly', targetId: 'sub-zdrive', transform: makeTransform(0, 0, 0), grounded: true, suppressed: false, visible: true },
      { id: 'gantry-sub', name: 'GantrySubassembly', targetKind: 'subassembly', targetId: 'sub-gantry', transform: makeTransform(0, 0, 0), grounded: false, suppressed: false, visible: true },
      { id: 'seeded-sub', name: 'SeededContactsSubassembly', targetKind: 'subassembly', targetId: 'sub-seeded', transform: makeTransform(0, 0, 0), grounded: false, suppressed: false, visible: true },
      ...bankInstances.filter((inst) => (bankNodes[inst.targetId]?.children.length ?? 0) > 0),
    ],
  };

  const assemblies: Record<AssemblyNodeId, AssemblyNode> = {
    'voron-clash-root': rootAssembly,
    'sub-frame': { id: 'sub-frame', name: 'FrameSubassembly', children: frameChildren },
    'sub-zdrive': { id: 'sub-zdrive', name: 'ZDriveAndBedSubassembly', children: zDriveChildren },
    'sub-gantry': { id: 'sub-gantry', name: 'GantrySubassembly', children: gantryChildren },
    'sub-seeded': { id: 'sub-seeded', name: 'SeededContactsSubassembly', children: seededChildren },
    ...bankNodes,
  };

  const doc: AssemblyDocument = {
    id: `voron-clash-${String(targetInstanceCount)}`,
    name: `Voron-Class ${String(targetInstanceCount)}-Part Clash Benchmark`,
    precisionProfile: 'machining',
    rootAssemblyId: 'voron-clash-root',
    parts,
    assemblies,
  };

  validateAssemblyDocument(doc);
  const actualCount = flattenAssemblyInstances(doc).length;

  let released = false;
  const releasePrototypes = (): void => {
    if (released) return;
    released = true;
    for (const shapeId of prototypeShapes.values()) {
      kernel.releaseShape(shapeId);
    }
  };

  return {
    document: doc,
    prototypeShapes,
    prototypeCount: prototypeShapes.size,
    instanceCount: actualCount,
    expectedClashCount: 2,
    expectedTangentCount: 10,
    releasePrototypes,
    [Symbol.dispose]: releasePrototypes,
  };
}

/** Detailed timing, culling, and heap telemetry from `runM52InterferenceBenchmarksDetailed`. */
export interface M52InterferenceBenchmarkTelemetry {
  readonly partCount: number;
  readonly measuredRunsMs: readonly number[];
  readonly medianMs: number;
  readonly p95Ms: number;
  readonly broadPhaseCullRatio: number;
  readonly broadPhaseCandidatePairs: number;
  readonly exactDistanceEvaluations: number;
  readonly exactBooleanEvaluations: number;
  readonly interferenceCount: number;
  readonly tangentContactCount: number;
  readonly peakHeapBytes: number;
  readonly peakHeapGb: number;
  readonly denseStressMs: number;
  readonly denseCandidatePairs: number;
  readonly denseInterferenceCount: number;
  readonly metrics: readonly MetricResult[];
}

/**
 * Execute the full `M5.2` 500-part exact B-Rep interference benchmark (`1 warm-up + 5 measured
 * runs` on `buildVoronClashBenchmarkFixture(kernel, 500)` + 1 informational dense stress run on
 * Wave 4's `482`-candidate `buildVoronClassAssemblyFixture(kernel, 500)`), verifying `P-15`,
 * `P-12 <= 2.5 GB`, and `P-13 = 0` leaks.
 */
export async function runM52InterferenceBenchmarksDetailed(): Promise<M52InterferenceBenchmarkTelemetry> {
  const kernel = await createOcctWasmKernel();
  try {
    let peakHeapBytes = kernel.getWasmHeapBytes();

    // 1. Primary P-15 fixture: 1 warm-up + 5 measured runs on clean 30 mm spacing + 2 clashes + 10 tangents.
    const clashFixture = buildVoronClashBenchmarkFixture(kernel, 500);
    const measuredRunsMs: number[] = [];
    let lastReport: InterferenceReport | null = null;

    try {
      // Warm-up run
      const warmReport = checkAssemblyInterference(
        kernel,
        clashFixture.document,
        clashFixture.prototypeShapes,
      );
      peakHeapBytes = Math.max(peakHeapBytes, kernel.getWasmHeapBytes());
      if (warmReport.interferenceCount !== clashFixture.expectedClashCount) {
        throw new Error(
          `P-15 warm-up clash mismatch: expected ${String(clashFixture.expectedClashCount)}, got ${String(warmReport.interferenceCount)}.`,
        );
      }
      if (warmReport.tangentContactCount !== clashFixture.expectedTangentCount) {
        throw new Error(
          `P-15 warm-up tangent mismatch: expected ${String(clashFixture.expectedTangentCount)}, got ${String(warmReport.tangentContactCount)}.`,
        );
      }
      for (const pair of warmReport.pairs) {
        if (pair.status === 'interference' && pair.overlapVolumeMm3 <= 10) {
          throw new Error(
            `Seeded clash "${pair.pathKeyA}" vs "${pair.pathKeyB}" volume (${String(pair.overlapVolumeMm3)} mm^3) must exceed 10 mm^3.`,
          );
        }
      }

      // 5 measured runs
      for (let run = 0; run < 5; run += 1) {
        const t0 = nowMs();
        const report = checkAssemblyInterference(
          kernel,
          clashFixture.document,
          clashFixture.prototypeShapes,
        );
        const dt = nowMs() - t0;
        measuredRunsMs.push(dt);
        lastReport = report;
        peakHeapBytes = Math.max(peakHeapBytes, kernel.getWasmHeapBytes());
      }
    } finally {
      clashFixture.releasePrototypes();
    }
    assertZeroKernelLeaks(kernel, 'P-15 primary 500-part Voron clash benchmark');

    const sortedRuns = [...measuredRunsMs].sort((a, b) => a - b);
    const medianMs = sortedRuns[Math.floor(sortedRuns.length / 2)]!;
    const p95Ms = percentile(sortedRuns, 0.95);
    const report = lastReport!;
    const broadPhaseCullRatio =
      report.totalPossiblePairs > 0
        ? report.broadPhaseCulledPairs / report.totalPossiblePairs
        : 1;

    // 2. Informational 1-run dense stress timing on Wave 4's original 482-candidate Voron fixture.
    const denseFixture = buildVoronClassAssemblyFixture(kernel, 500);
    let denseStressMs = 0;
    let denseCandidatePairs = 0;
    let denseInterferenceCount = 0;
    try {
      const tDense0 = nowMs();
      const denseReport = checkAssemblyInterference(
        kernel,
        denseFixture.document,
        denseFixture.prototypeShapes,
      );
      denseStressMs = nowMs() - tDense0;
      denseCandidatePairs = denseReport.broadPhaseCandidatePairs;
      denseInterferenceCount = denseReport.interferenceCount;
      peakHeapBytes = Math.max(peakHeapBytes, kernel.getWasmHeapBytes());
    } finally {
      denseFixture.releasePrototypes();
    }
    assertZeroKernelLeaks(kernel, 'P-15 informational dense 500-part stress check');

    const peakHeapGb = peakHeapBytes / BYTES_PER_GIB;
    const p15Metric: MetricResult = {
      id: 'P-15',
      value: Number(medianMs.toFixed(3)),
      pass: medianMs <= P15_MAX_MEDIAN_MS && peakHeapGb <= P12_MAX_HEAP_GB,
      unit: 'ms',
      notes: [
        `medianMs=${medianMs.toFixed(2)}`,
        `p95Ms=${p95Ms.toFixed(2)}`,
        `cullRatio=${(broadPhaseCullRatio * 100).toFixed(3)}%`,
        `candidates=${String(report.broadPhaseCandidatePairs)}/${String(report.totalPossiblePairs)}`,
        `distEvals=${String(report.exactDistanceEvaluations)}`,
        `boolEvals=${String(report.exactBooleanEvaluations)}`,
        `clashes=${String(report.interferenceCount)}`,
        `tangents=${String(report.tangentContactCount)}`,
        `peakHeapBytes=${String(peakHeapBytes)} (${peakHeapGb.toFixed(4)} GB <= 2.5 GB)`,
        `dense482StressMs=${denseStressMs.toFixed(2)} (candidates=${String(denseCandidatePairs)}, clashes=${String(denseInterferenceCount)})`,
      ].join('; '),
    };

    return {
      partCount: 500,
      measuredRunsMs,
      medianMs,
      p95Ms,
      broadPhaseCullRatio,
      broadPhaseCandidatePairs: report.broadPhaseCandidatePairs,
      exactDistanceEvaluations: report.exactDistanceEvaluations,
      exactBooleanEvaluations: report.exactBooleanEvaluations,
      interferenceCount: report.interferenceCount,
      tangentContactCount: report.tangentContactCount,
      peakHeapBytes,
      peakHeapGb,
      denseStressMs,
      denseCandidatePairs,
      denseInterferenceCount,
      metrics: [p15Metric],
    };
  } finally {
    kernel.dispose();
  }
}

/**
 * Dynamic `M5.2` interference benchmark entrypoint wired into `packages/kernel/scripts/run-benchmarks.mjs`
 * at Wave 5 close. Returns the measured `P-15` `MetricResult` (`P-12 <= 2.5 GB`, `P-13 = 0`).
 */
export async function runM52InterferenceBenchmarks(): Promise<readonly MetricResult[]> {
  const detail = await runM52InterferenceBenchmarksDetailed();
  return detail.metrics;
}
