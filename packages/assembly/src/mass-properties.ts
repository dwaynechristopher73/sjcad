import type { BRepKernel, InertiaTensor3x3, ShapeId, Vec3 } from '@sjcad/kernel';
import { mulMat3, transformPointSE3, transposeMat3 } from './se3.js';
import {
  flattenAssemblyInstances,
  resolvePrototypeShapeId,
  validateMaterialSpec,
  type PrototypeShapeLookup,
} from './assembly-dag.js';
import {
  AssemblyDagError,
  type AssemblyDocument,
  type AssemblyMassProperties,
  type FlattenAssemblyOptions,
  type MaterialSpec,
  type PartDefinitionId,
  type PartMassProperties,
} from './assembly-schema.js';

/** Conversion factor from `g/cm^3` to canonical `g/mm^3` (`1 cm^3 = 1,000 mm^3`). */
const G_PER_CM3_TO_G_PER_MM3 = 1e-3;

/** Lookup map or plain record of `PartMassProperties` keyed by `PartDefinitionId`. */
export type PartMassPropertiesLookup =
  | ReadonlyMap<PartDefinitionId, PartMassProperties>
  | Readonly<Record<PartDefinitionId, PartMassProperties>>;

function resolvePartMassProperties(
  lookup: PartMassPropertiesLookup,
  partDefinitionId: PartDefinitionId,
): PartMassProperties | undefined {
  if (lookup instanceof Map) {
    return lookup.get(partDefinitionId);
  }
  const record = lookup as Readonly<Record<PartDefinitionId, PartMassProperties>>;
  return Object.prototype.hasOwnProperty.call(record, partDefinitionId)
    ? record[partDefinitionId]
    : undefined;
}

/**
 * Compute exact physical mass, surface area, local center of mass, and symmetric 3x3 inertia
 * tensor (`g*mm^2`) for a single B-Rep solid using `densityGPerCm3 * 1e-3` (`g/mm^3`).
 */
export function computePartMassProperties(
  kernel: BRepKernel,
  shapeId: ShapeId,
  material: MaterialSpec,
  partDefinitionId?: PartDefinitionId,
): PartMassProperties {
  validateMaterialSpec(material, 'computePartMassProperties.material');

  const volumeMm3 = kernel.getVolume(shapeId);
  const surfaceAreaMm2 = kernel.getSurfaceArea(shapeId);
  const centerOfMassMm = kernel.getCenterOfMass(shapeId);
  const unitInertia = kernel.getInertia(shapeId);

  const densityGPerMm3 = material.densityGPerCm3 * G_PER_CM3_TO_G_PER_MM3;
  const massGrams = volumeMm3 * densityGPerMm3;

  // Enforce exact tensor symmetry on the scaled 3x3 inertia matrix.
  const i00 = unitInertia[0] * densityGPerMm3;
  const i11 = unitInertia[4] * densityGPerMm3;
  const i22 = unitInertia[8] * densityGPerMm3;
  const i01 = 0.5 * (unitInertia[1] + unitInertia[3]) * densityGPerMm3;
  const i02 = 0.5 * (unitInertia[2] + unitInertia[6]) * densityGPerMm3;
  const i12 = 0.5 * (unitInertia[5] + unitInertia[7]) * densityGPerMm3;

  const inertiaTensorGmm2: InertiaTensor3x3 = [
    i00,
    i01,
    i02,
    i01,
    i11,
    i12,
    i02,
    i12,
    i22,
  ];

  return {
    ...(partDefinitionId !== undefined ? { partDefinitionId } : {}),
    volumeMm3,
    surfaceAreaMm2,
    densityGPerCm3: material.densityGPerCm3,
    massGrams,
    centerOfMassMm,
    inertiaTensorGmm2,
  };
}

/**
 * Query OCCT mass properties **once per unique active `PartDefinitionId`** so large assemblies
 * (e.g. 500 instances of 10 unique parts) perform O(uniqueParts) kernel calls instead of O(instances).
 */
export function computeCachedPartMassProperties(
  kernel: BRepKernel,
  doc: AssemblyDocument,
  prototypeShapes: PrototypeShapeLookup,
  options?: FlattenAssemblyOptions,
): ReadonlyMap<PartDefinitionId, PartMassProperties> {
  const flattened = flattenAssemblyInstances(doc, options);
  const cache = new Map<PartDefinitionId, PartMassProperties>();

  for (const instance of flattened) {
    if (cache.has(instance.partDefinitionId)) {
      continue;
    }
    const protoShapeId = resolvePrototypeShapeId(prototypeShapes, instance.partDefinitionId);
    if (protoShapeId === undefined) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `Missing prototype ShapeId for PartDefinition "${instance.partDefinitionId}" during mass property query.`,
        { partDefinitionId: instance.partDefinitionId },
      );
    }
    const partDef = doc.parts[instance.partDefinitionId]!;
    cache.set(
      instance.partDefinitionId,
      computePartMassProperties(kernel, protoShapeId, partDef.material, partDef.id),
    );
  }

  return cache;
}

/**
 * Compute exact assembly mass, volume, surface area, world center of mass, and world 3x3
 * inertia tensor about the assembly center of mass via rigid rotation and the parallel-axis
 * theorem (`R3` §4.6, ADR `011` `A-06 <= 1e-6`):
 *
 *   M_k = rho_k * V_k
 *   c_{W,k} = R_k * c_{L,k} + p_k
 *   c_asm = (sum_k M_k * c_{W,k}) / (sum_k M_k)
 *   I_asm = sum_k [ R_k * I_{L,k} * R_k^T + M_k * (||d_k||^2 * I_3 - d_k * d_k^T) ]
 *           where d_k = c_{W,k} - c_asm and I_{L,k} = rho_k * I_{geom,k}.
 */
export function computeAssemblyMassProperties(
  doc: AssemblyDocument,
  partPropsById: PartMassPropertiesLookup,
  options?: FlattenAssemblyOptions,
): AssemblyMassProperties {
  const flattened = flattenAssemblyInstances(doc, options);
  if (flattened.length === 0) {
    return {
      volumeMm3: 0,
      surfaceAreaMm2: 0,
      massGrams: 0,
      centerOfMassMm: [0, 0, 0],
      inertiaTensorGmm2: [0, 0, 0, 0, 0, 0, 0, 0, 0],
      instanceCount: 0,
      uniquePartCount: 0,
    };
  }

  const uniqueParts = new Set<PartDefinitionId>();
  const resolvedInstances: {
    readonly partProps: PartMassProperties;
    readonly rotation: Float64Array;
    readonly worldCom: Vec3;
  }[] = [];

  let totalVolume = 0;
  let totalArea = 0;
  let totalMass = 0;
  let weightedComX = 0;
  let weightedComY = 0;
  let weightedComZ = 0;

  for (const instance of flattened) {
    const partProps = resolvePartMassProperties(partPropsById, instance.partDefinitionId);
    if (partProps === undefined) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `Missing PartMassProperties for PartDefinition "${instance.partDefinitionId}".`,
        { partDefinitionId: instance.partDefinitionId },
      );
    }
    if (!Number.isFinite(partProps.massGrams) || partProps.massGrams < 0) {
      throw new AssemblyDagError(
        'INVALID_MATERIAL',
        `Invalid massGrams (${String(partProps.massGrams)}) for PartDefinition "${instance.partDefinitionId}".`,
      );
    }

    uniqueParts.add(instance.partDefinitionId);
    const worldCom = transformPointSE3(instance.worldTransform, partProps.centerOfMassMm);
    resolvedInstances.push({
      partProps,
      rotation: instance.worldTransform.rotation,
      worldCom,
    });

    totalVolume += partProps.volumeMm3;
    totalArea += partProps.surfaceAreaMm2;
    totalMass += partProps.massGrams;
    weightedComX += partProps.massGrams * worldCom[0];
    weightedComY += partProps.massGrams * worldCom[1];
    weightedComZ += partProps.massGrams * worldCom[2];
  }

  const comX = totalMass > 0 ? weightedComX / totalMass : 0;
  const comY = totalMass > 0 ? weightedComY / totalMass : 0;
  const comZ = totalMass > 0 ? weightedComZ / totalMass : 0;

  let i00 = 0;
  let i01 = 0;
  let i02 = 0;
  let i11 = 0;
  let i12 = 0;
  let i22 = 0;

  for (const item of resolvedInstances) {
    const { partProps, rotation, worldCom } = item;
    // Rotate local inertia tensor into world orientation: I_rot = R * I_local * R^T.
    const rTimesI = mulMat3(rotation, partProps.inertiaTensorGmm2);
    const rT = transposeMat3(rotation);
    const iRot = mulMat3(rTimesI, rT);

    // Parallel-axis shift by d = c_{W,k} - c_asm.
    const dx = worldCom[0] - comX;
    const dy = worldCom[1] - comY;
    const dz = worldCom[2] - comZ;
    const dSq = dx * dx + dy * dy + dz * dz;
    const m = partProps.massGrams;

    i00 += iRot[0]! + m * (dSq - dx * dx);
    i11 += iRot[4]! + m * (dSq - dy * dy);
    i22 += iRot[8]! + m * (dSq - dz * dz);
    i01 += 0.5 * (iRot[1]! + iRot[3]!) - m * dx * dy;
    i02 += 0.5 * (iRot[2]! + iRot[6]!) - m * dx * dz;
    i12 += 0.5 * (iRot[5]! + iRot[7]!) - m * dy * dz;
  }

  return {
    volumeMm3: totalVolume,
    surfaceAreaMm2: totalArea,
    massGrams: totalMass,
    centerOfMassMm: [comX, comY, comZ],
    inertiaTensorGmm2: [i00, i01, i02, i01, i11, i12, i02, i12, i22],
    instanceCount: flattened.length,
    uniquePartCount: uniqueParts.size,
  };
}
