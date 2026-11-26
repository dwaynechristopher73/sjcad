import {
  createOcctWasmKernel,
  type BRepKernel,
  type MetricResult,
  type ShapeId,
  type XcafColor3,
  type XcafExportNode,
} from '@sjcad/kernel';
import { createSE3, identityMat3, type SE3Transform } from './se3.js';
import {
  eulerXYZToRotationMatrix,
  flattenAssemblyInstances,
  instantiateAssemblyShapes,
  resolvePrototypeShapeId,
  se3ToXcafLocation,
  validateAssemblyDocument,
  type PrototypeShapeLookup,
} from './assembly-dag.js';
import {
  computeAssemblyMassProperties,
  computeCachedPartMassProperties,
} from './mass-properties.js';
import { computeCachedPartBomMetrics, extractAssemblyBom } from './bom.js';
import type {
  AssemblyDocument,
  AssemblyNode,
  AssemblyNodeId,
  ComponentInstance,
  MaterialSpec,
  PartDefinition,
  PartDefinitionId,
} from './assembly-schema.js';

const BYTES_PER_GIB = 1024 ** 3;
const P12_MAX_HEAP_GB = 2.5;
const P14_MAX_EXPORT_MS = 20_000;
const P14_MAX_IMPORT_MS = 60_000;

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
  const rot = rx === 0 && ry === 0 && rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(rx, ry, rz);
  return createSE3(rot, [tx, ty, tz]);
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

const VORON_PROTOTYPES: readonly PrototypeSpec[] = [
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

/** Handle-tracked Voron-class multi-level assembly fixture (`>= 10` prototypes, nested subassemblies). */
export interface VoronAssemblyFixture extends Disposable {
  readonly document: AssemblyDocument;
  readonly prototypeShapes: ReadonlyMap<PartDefinitionId, ShapeId>;
  readonly prototypeCount: number;
  readonly instanceCount: number;
  releasePrototypes(): void;
}

/**
 * Construct a realistic Voron-class (`MG-5`) multi-level assembly fixture with 12 distinct OCCT
 * solid prototypes across nested subassemblies (including diamond-reused corner/drive clusters)
 * totaling exactly `targetInstanceCount` active leaf instances (default `500`, also supports `2000`).
 */
export function buildVoronClassAssemblyFixture(
  kernel: BRepKernel,
  targetInstanceCount = 500,
): VoronAssemblyFixture {
  if (!Number.isInteger(targetInstanceCount) || targetInstanceCount < 20) {
    throw new RangeError(
      `targetInstanceCount must be an integer >= 20, received ${String(targetInstanceCount)}.`,
    );
  }

  const prototypeShapes = new Map<PartDefinitionId, ShapeId>();
  const parts: Record<PartDefinitionId, PartDefinition> = {};

  try {
    for (const spec of VORON_PROTOTYPES) {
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

  // Reusable nested sub-subassembly: 1 corner bracket + 2 M5 screws + 1 foot = 4 leaves.
  // Instanced 4 times (diamond DAG sharing) => 16 leaves.
  const cornerCluster: AssemblyNode = {
    id: 'sub-corner-cluster',
    name: 'CornerJointCluster',
    children: [
      {
        id: 'bracket',
        name: 'CornerBracket',
        targetKind: 'part',
        targetId: 'corner-bracket',
        transform: makeTransform(0, 0, 15),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'bolt-a',
        name: 'CornerM5BoltA',
        targetKind: 'part',
        targetId: 'm5-shcs',
        transform: makeTransform(14, 10, 18),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'bolt-b',
        name: 'CornerM5BoltB',
        targetKind: 'part',
        targetId: 'm5-shcs',
        transform: makeTransform(10, 10, 32, 0, Math.PI / 2, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'foot',
        name: 'RubberFoot',
        targetKind: 'part',
        targetId: 'taper-foot',
        transform: makeTransform(10, 10, 0),
        grounded: true,
        suppressed: false,
        visible: true,
      },
    ],
  };

  // Frame subassembly: 4 verticals + 8 horizontals + 4 corner clusters (4 * 4 = 16) = 28 leaves.
  const frameChildren: ComponentInstance[] = [
    {
      id: 'col-fl',
      name: 'ColumnFL',
      targetKind: 'part',
      targetId: 'ext-2020-v',
      transform: makeTransform(0, 0, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'col-fr',
      name: 'ColumnFR',
      targetKind: 'part',
      targetId: 'ext-2020-v',
      transform: makeTransform(430, 0, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'col-bl',
      name: 'ColumnBL',
      targetKind: 'part',
      targetId: 'ext-2020-v',
      transform: makeTransform(0, 430, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'col-br',
      name: 'ColumnBR',
      targetKind: 'part',
      targetId: 'ext-2020-v',
      transform: makeTransform(430, 430, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    // 4 bottom horizontals + 4 top horizontals
    {
      id: 'rail-bot-front',
      name: 'RailBottomFront',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 0, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-bot-back',
      name: 'RailBottomBack',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 430, 15),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-bot-left',
      name: 'RailBottomLeft',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 20, 15, 0, 0, Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-bot-right',
      name: 'RailBottomRight',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(450, 20, 15, 0, 0, Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-top-front',
      name: 'RailTopFront',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 0, 445),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-top-back',
      name: 'RailTopBack',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 430, 445),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-top-left',
      name: 'RailTopLeft',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(20, 20, 445, 0, 0, Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-top-right',
      name: 'RailTopRight',
      targetKind: 'part',
      targetId: 'ext-2020-h',
      transform: makeTransform(450, 20, 445, 0, 0, Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    // 4 diamond-shared corner clusters
    {
      id: 'corner-fl',
      name: 'CornerFL',
      targetKind: 'subassembly',
      targetId: 'sub-corner-cluster',
      transform: makeTransform(0, 0, 0),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'corner-fr',
      name: 'CornerFR',
      targetKind: 'subassembly',
      targetId: 'sub-corner-cluster',
      transform: makeTransform(430, 0, 0, 0, 0, Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'corner-br',
      name: 'CornerBR',
      targetKind: 'subassembly',
      targetId: 'sub-corner-cluster',
      transform: makeTransform(430, 430, 0, 0, 0, Math.PI),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'corner-bl',
      name: 'CornerBL',
      targetKind: 'subassembly',
      targetId: 'sub-corner-cluster',
      transform: makeTransform(0, 430, 0, 0, 0, -Math.PI / 2),
      grounded: true,
      suppressed: false,
      visible: true,
    },
  ];

  // Gantry subassembly: 3 rails + 3 carriages + 4 idlers + 4 spacers = 14 leaves.
  const gantryChildren: ComponentInstance[] = [
    {
      id: 'rail-x',
      name: 'GantryRailX',
      targetKind: 'part',
      targetId: 'gantry-rail',
      transform: makeTransform(35, 220, 320),
      grounded: false,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-yl',
      name: 'GantryRailYLeft',
      targetKind: 'part',
      targetId: 'gantry-rail',
      transform: makeTransform(25, 35, 310, 0, 0, Math.PI / 2),
      grounded: false,
      suppressed: false,
      visible: true,
    },
    {
      id: 'rail-yr',
      name: 'GantryRailYRight',
      targetKind: 'part',
      targetId: 'gantry-rail',
      transform: makeTransform(425, 35, 310, 0, 0, Math.PI / 2),
      grounded: false,
      suppressed: false,
      visible: true,
    },
    {
      id: 'carriage-x',
      name: 'ToolheadCarriage',
      targetKind: 'part',
      targetId: 'gantry-carriage',
      transform: makeTransform(208, 213, 326),
      grounded: false,
      suppressed: false,
      visible: true,
    },
    {
      id: 'carriage-yl',
      name: 'YCarriageLeft',
      targetKind: 'part',
      targetId: 'gantry-carriage',
      transform: makeTransform(16, 208, 316),
      grounded: false,
      suppressed: false,
      visible: true,
    },
    {
      id: 'carriage-yr',
      name: 'YCarriageRight',
      targetKind: 'part',
      targetId: 'gantry-carriage',
      transform: makeTransform(402, 208, 316),
      grounded: false,
      suppressed: false,
      visible: true,
    },
  ];

  for (let i = 0; i < 4; i += 1) {
    const x = i % 2 === 0 ? 45 : 405;
    const y = i < 2 ? 45 : 405;
    gantryChildren.push(
      {
        id: `idler-${String(i)}`,
        name: `GantryIdler_${String(i)}`,
        targetKind: 'part',
        targetId: 'idler-pulley',
        transform: makeTransform(x, y, 315),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: `spacer-${String(i)}`,
        name: `GantrySpacer_${String(i)}`,
        targetKind: 'part',
        targetId: 'spacer-m5',
        transform: makeTransform(x, y, 309),
        grounded: false,
        suppressed: false,
        visible: true,
      },
    );
  }

  // Z-Drive & Bed subassembly: 1 bed plate + 4 Z-drive blocks = 5 leaves.
  const zDriveChildren: ComponentInstance[] = [
    {
      id: 'bed',
      name: 'BuildPlate',
      targetKind: 'part',
      targetId: 'bed-plate',
      transform: makeTransform(75, 75, 85),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'z-fl',
      name: 'ZDriveFL',
      targetKind: 'part',
      targetId: 'z-drive-block',
      transform: makeTransform(25, 25, 22),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'z-fr',
      name: 'ZDriveFR',
      targetKind: 'part',
      targetId: 'z-drive-block',
      transform: makeTransform(379, 25, 22),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'z-bl',
      name: 'ZDriveBL',
      targetKind: 'part',
      targetId: 'z-drive-block',
      transform: makeTransform(25, 383, 22),
      grounded: true,
      suppressed: false,
      visible: true,
    },
    {
      id: 'z-br',
      name: 'ZDriveBR',
      targetKind: 'part',
      targetId: 'z-drive-block',
      transform: makeTransform(379, 383, 22),
      grounded: true,
      suppressed: false,
      visible: true,
    },
  ];

  // Fixed structural count so far: 28 (frame) + 14 (gantry) + 5 (zDrive) = 47 leaves.
  const fixedLeaves = 47;
  const remaining = Math.max(0, targetInstanceCount - fixedLeaves);
  const fastenerCycleIds: readonly PartDefinitionId[] = [
    'm5-shcs',
    'm3-shcs',
    'spacer-m5',
    'idler-pulley',
    'corner-bracket',
  ];

  // Partition remaining hardware cleanly across 4 fastener rail subassemblies.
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
      bankChildren.push({
        id: `hw-${String(idx)}`,
        name: `Hardware_${String(idx)}`,
        targetKind: 'part',
        targetId: partId,
        transform: makeTransform(
          col * 24,
          row * 24,
          0,
          0,
          0,
          ((idx % 4) * Math.PI) / 2,
        ),
        grounded: false,
        suppressed: false,
        visible: true,
      });
    }
    const bankAsmId = `sub-hardware-bank-${String(bank)}`;
    bankNodes[bankAsmId] = {
      id: bankAsmId,
      name: `HardwareBank_${String(bank)}`,
      children: bankChildren,
    };
    bankInstances.push({
      id: `bank-${String(bank)}`,
      name: `HardwareBank_${String(bank)}`,
      targetKind: 'subassembly',
      targetId: bankAsmId,
      transform: makeTransform(30, 30 + bank * 95, 420),
      grounded: false,
      suppressed: false,
      visible: true,
    });
  }

  const rootAssembly: AssemblyNode = {
    id: 'voron-root',
    name: 'VoronClassAssembly',
    children: [
      {
        id: 'frame-sub',
        name: 'FrameSubassembly',
        targetKind: 'subassembly',
        targetId: 'sub-frame',
        transform: makeTransform(0, 0, 0),
        grounded: true,
        suppressed: false,
        visible: true,
      },
      {
        id: 'gantry-sub',
        name: 'GantrySubassembly',
        targetKind: 'subassembly',
        targetId: 'sub-gantry',
        transform: makeTransform(0, 0, 0),
        grounded: false,
        suppressed: false,
        visible: true,
      },
      {
        id: 'zdrive-sub',
        name: 'ZDriveAndBedSubassembly',
        targetKind: 'subassembly',
        targetId: 'sub-zdrive',
        transform: makeTransform(0, 0, 0),
        grounded: true,
        suppressed: false,
        visible: true,
      },
      ...bankInstances.filter((inst) => (bankNodes[inst.targetId]?.children.length ?? 0) > 0),
    ],
  };

  const assemblies: Record<AssemblyNodeId, AssemblyNode> = {
    'voron-root': rootAssembly,
    'sub-frame': { id: 'sub-frame', name: 'FrameSubassembly', children: frameChildren },
    'sub-corner-cluster': cornerCluster,
    'sub-gantry': { id: 'sub-gantry', name: 'GantrySubassembly', children: gantryChildren },
    'sub-zdrive': { id: 'sub-zdrive', name: 'ZDriveAndBedSubassembly', children: zDriveChildren },
    ...bankNodes,
  };

  const document: AssemblyDocument = {
    id: `voron-class-${String(targetInstanceCount)}`,
    name: `Voron-Class ${String(targetInstanceCount)}-Part Assembly`,
    precisionProfile: 'machining',
    rootAssemblyId: 'voron-root',
    parts,
    assemblies,
  };

  validateAssemblyDocument(document);
  const actualCount = flattenAssemblyInstances(document).length;

  let released = false;
  const releasePrototypes = (): void => {
    if (released) {
      return;
    }
    released = true;
    for (const shapeId of prototypeShapes.values()) {
      kernel.releaseShape(shapeId);
    }
  };

  return {
    document,
    prototypeShapes,
    prototypeCount: prototypeShapes.size,
    instanceCount: actualCount,
    releasePrototypes,
    [Symbol.dispose]: releasePrototypes,
  };
}

/**
 * Convert an `AssemblyDocument` + prototype shape lookup into pure-assembly hierarchical
 * `XcafExportNode[]` for `kernel.exportXcafStep`, omitting suppressed branches.
 */
export function buildXcafExportNodesFromAssembly(
  doc: AssemblyDocument,
  prototypeShapes: PrototypeShapeLookup,
): readonly XcafExportNode[] {
  validateAssemblyDocument(doc);

  function buildChildren(
    asmId: AssemblyNodeId,
    inheritedColor: XcafColor3 | undefined,
  ): XcafExportNode[] {
    const asmNode = doc.assemblies[asmId]!;
    const out: XcafExportNode[] = [];

    for (const child of asmNode.children) {
      if (child.suppressed) {
        continue;
      }
      const nextColor = child.colorOverrideSrgb ?? inheritedColor;
      const location = se3ToXcafLocation(child.transform);

      if (child.targetKind === 'subassembly') {
        const nested = buildChildren(child.targetId, nextColor);
        if (nested.length === 0) {
          continue;
        }
        out.push({
          name: child.name,
          assembly: true,
          location,
          children: nested,
        });
      } else {
        const part = doc.parts[child.targetId]!;
        const shapeId = resolvePrototypeShapeId(prototypeShapes, part.id);
        if (shapeId === undefined) {
          throw new RangeError(`Missing prototype ShapeId for PartDefinition "${part.id}".`);
        }
        const color = nextColor ?? part.material.colorSrgb;
        out.push({
          shapeId,
          name: child.name,
          location,
          ...(color !== undefined ? { color } : {}),
        });
      }
    }

    return out;
  }

  const root = doc.assemblies[doc.rootAssemblyId]!;
  const rootChildren = buildChildren(root.id, undefined);
  return [
    {
      name: root.name,
      assembly: true,
      children: rootChildren,
    },
  ];
}

/** Detailed timing and heap telemetry from executing the `M5.1` assembly benchmarks. */
export interface M51AssemblyBenchmarkTelemetry {
  readonly part500InstanceCount: number;
  readonly part500PrototypeCount: number;
  readonly part500LocateMs: number;
  readonly part500MassAndBomMs: number;
  readonly part500TotalMassGrams: number;
  readonly part500PeakHeapBytes: number;
  readonly part500PeakHeapGb: number;
  readonly part500StepExportMs: number;
  readonly part500StepImportMs: number;
  readonly part500StepBytes: number;
  readonly part500ImportedShapeCount: number;
  readonly part2000InstanceCount: number;
  readonly part2000LocateMs: number;
  readonly part2000PeakHeapBytes: number;
  readonly part2000PeakHeapGb: number;
  readonly metrics: readonly MetricResult[];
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

/**
 * Execute the full `M5.1` assembly benchmark suite (500-part Voron-class `P-12` & `P-14` plus
 * 2,000-part report-only `A-04` `DECLARED-GAP`) and return detailed telemetry + `MetricResult[]`.
 */
export async function runM51AssemblyBenchmarksDetailed(): Promise<M51AssemblyBenchmarkTelemetry> {
  const kernel = await createOcctWasmKernel();
  try {
    // 1. 500-part Voron-class assembly benchmark (P-12 peak WASM linear heap + P-14 STEP AP242).
    const fixture500 = buildVoronClassAssemblyFixture(kernel, 500);
    let peakHeap500 = kernel.getWasmHeapBytes();
    let locate500Ms = 0;
    let massAndBomMs = 0;
    let totalMassGrams = 0;
    let exportMs = 0;
    let importMs = 0;
    let stepBytes = 0;
    let importedShapeCount = 0;

    try {
      const tLocate0 = nowMs();
      const located500 = instantiateAssemblyShapes(
        kernel,
        fixture500.document,
        fixture500.prototypeShapes,
      );
      locate500Ms = nowMs() - tLocate0;
      peakHeap500 = Math.max(peakHeap500, kernel.getWasmHeapBytes());

      try {
        const tRollup0 = nowMs();
        const cachedMass = computeCachedPartMassProperties(
          kernel,
          fixture500.document,
          fixture500.prototypeShapes,
        );
        const asmMass = computeAssemblyMassProperties(fixture500.document, cachedMass);
        const cachedBomMetrics = computeCachedPartBomMetrics(
          kernel,
          fixture500.document,
          fixture500.prototypeShapes,
        );
        const bom = extractAssemblyBom(fixture500.document, cachedBomMetrics);
        massAndBomMs = nowMs() - tRollup0;
        totalMassGrams = asmMass.massGrams;

        if (bom.totalInstanceCount !== fixture500.instanceCount) {
          throw new Error(
            `BOM instance count mismatch: expected ${String(fixture500.instanceCount)}, received ${String(bom.totalInstanceCount)}.`,
          );
        }

        const xcafNodes = buildXcafExportNodesFromAssembly(
          fixture500.document,
          fixture500.prototypeShapes,
        );
        const tExport0 = nowMs();
        const stepText = kernel.exportXcafStep(xcafNodes, { schema: 'AP242' });
        exportMs = nowMs() - tExport0;
        stepBytes = stepText.length;
        peakHeap500 = Math.max(peakHeap500, kernel.getWasmHeapBytes());

        const tImport0 = nowMs();
        const imported = kernel.importXcafStep(stepText);
        importMs = nowMs() - tImport0;
        peakHeap500 = Math.max(peakHeap500, kernel.getWasmHeapBytes());
        importedShapeCount = imported.shapeIds.length;
        try {
          if (imported.roots.length === 0 || imported.shapeIds.length !== fixture500.instanceCount) {
            throw new Error(
              `500-part STEP import mismatch: roots=${String(imported.roots.length)}, shapes=${String(imported.shapeIds.length)}, expected=${String(fixture500.instanceCount)}.`,
            );
          }
        } finally {
          for (let i = imported.shapeIds.length - 1; i >= 0; i -= 1) {
            kernel.releaseShape(imported.shapeIds[i]!);
          }
        }
      } finally {
        located500.releaseAll();
      }
    } finally {
      fixture500.releasePrototypes();
    }
    assertZeroKernelLeaks(kernel, '500-part P-12/P-14 benchmark');

    // 2. 2,000-part report-only capacity benchmark (A-04 DECLARED-GAP).
    const fixture2000 = buildVoronClassAssemblyFixture(kernel, 2000);
    let peakHeap2000 = kernel.getWasmHeapBytes();
    let locate2000Ms = 0;

    try {
      const t2000 = nowMs();
      const located2000 = instantiateAssemblyShapes(
        kernel,
        fixture2000.document,
        fixture2000.prototypeShapes,
      );
      locate2000Ms = nowMs() - t2000;
      peakHeap2000 = Math.max(peakHeap2000, kernel.getWasmHeapBytes());
      try {
        if (located2000.instances.length !== 2000) {
          throw new Error(
            `2,000-part A-04 count mismatch: expected 2000, received ${String(located2000.instances.length)}.`,
          );
        }
      } finally {
        located2000.releaseAll();
      }
    } finally {
      fixture2000.releasePrototypes();
    }
    assertZeroKernelLeaks(kernel, '2,000-part A-04 benchmark');

    const peakHeap500Gb = peakHeap500 / BYTES_PER_GIB;
    const peakHeap2000Gb = peakHeap2000 / BYTES_PER_GIB;
    const p14WorstMs = Math.max(exportMs, importMs);

    const p12Result: MetricResult = {
      id: 'P-12',
      value: Number(peakHeap500Gb.toFixed(6)),
      pass: peakHeap500Gb <= P12_MAX_HEAP_GB,
      unit: 'GB',
      notes: `500 instances (${String(fixture500.prototypeCount)} prototypes), peakHeapBytes=${String(peakHeap500)}, locateMs=${locate500Ms.toFixed(2)}`,
    };

    const p14Result: MetricResult = {
      id: 'P-14',
      value: Number(p14WorstMs.toFixed(3)),
      pass: exportMs <= P14_MAX_EXPORT_MS && importMs <= P14_MAX_IMPORT_MS,
      unit: 'ms',
      notes: `exportMs=${exportMs.toFixed(2)} (<=20000); importMs=${importMs.toFixed(2)} (<=60000); stepBytes=${String(stepBytes)}`,
    };

    const a04Result: MetricResult = {
      id: 'A-04',
      value: 2000,
      pass: true,
      unit: 'count',
      notes: `DECLARED-GAP report-only: 2,000-part DAG + locateShape buildMs=${locate2000Ms.toFixed(2)}, peakHeapGb=${peakHeap2000Gb.toFixed(4)}`,
    };

    return {
      part500InstanceCount: fixture500.instanceCount,
      part500PrototypeCount: fixture500.prototypeCount,
      part500LocateMs: locate500Ms,
      part500MassAndBomMs: massAndBomMs,
      part500TotalMassGrams: totalMassGrams,
      part500PeakHeapBytes: peakHeap500,
      part500PeakHeapGb: peakHeap500Gb,
      part500StepExportMs: exportMs,
      part500StepImportMs: importMs,
      part500StepBytes: stepBytes,
      part500ImportedShapeCount: importedShapeCount,
      part2000InstanceCount: fixture2000.instanceCount,
      part2000LocateMs: locate2000Ms,
      part2000PeakHeapBytes: peakHeap2000,
      part2000PeakHeapGb: peakHeap2000Gb,
      metrics: [p12Result, p14Result, a04Result],
    };
  } finally {
    kernel.dispose();
  }
}

/**
 * Dynamic `M5.1` assembly benchmark entrypoint wired into `packages/kernel/scripts/run-benchmarks.mjs`.
 * Returns real measured `MetricResult` entries for `P-12`, `P-14`, and report-only `A-04` (`P-13 = 0`).
 */
export async function runM51AssemblyBenchmarks(): Promise<readonly MetricResult[]> {
  const detail = await runM51AssemblyBenchmarksDetailed();
  return detail.metrics;
}
