import type { BRepKernel } from '@sjcad/kernel';
import {
  flattenAssemblyInstances,
  resolvePrototypeShapeId,
  type PrototypeShapeLookup,
} from './assembly-dag.js';
import { computePartMassProperties } from './mass-properties.js';
import {
  AssemblyDagError,
  type AssemblyBom,
  type AssemblyDocument,
  type BomRow,
  type FlattenAssemblyOptions,
  type PartBomMetrics,
  type PartDefinitionId,
} from './assembly-schema.js';

/** Lookup map or plain record of per-part BOM metrics keyed by `PartDefinitionId`. */
export type PartBomMetricsLookup =
  | ReadonlyMap<PartDefinitionId, PartBomMetrics>
  | Readonly<Record<PartDefinitionId, PartBomMetrics>>;

function resolvePartBomMetrics(
  lookup: PartBomMetricsLookup,
  partDefinitionId: PartDefinitionId,
): PartBomMetrics | undefined {
  if (lookup instanceof Map) {
    return lookup.get(partDefinitionId);
  }
  const record = lookup as Readonly<Record<PartDefinitionId, PartBomMetrics>>;
  return Object.prototype.hasOwnProperty.call(record, partDefinitionId)
    ? record[partDefinitionId]
    : undefined;
}

/** Deterministic locale-independent UTF-16 code-unit string comparison. */
function compareCodePointStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

/**
 * Query OCCT once per unique active `PartDefinitionId` to collect cached mass properties and
 * exact local bounding boxes for BOM extraction.
 */
export function computeCachedPartBomMetrics(
  kernel: BRepKernel,
  doc: AssemblyDocument,
  prototypeShapes: PrototypeShapeLookup,
  options?: FlattenAssemblyOptions,
): ReadonlyMap<PartDefinitionId, PartBomMetrics> {
  const flattened = flattenAssemblyInstances(doc, options);
  const cache = new Map<PartDefinitionId, PartBomMetrics>();

  for (const instance of flattened) {
    if (cache.has(instance.partDefinitionId)) {
      continue;
    }
    const protoShapeId = resolvePrototypeShapeId(prototypeShapes, instance.partDefinitionId);
    if (protoShapeId === undefined) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `Missing prototype ShapeId for PartDefinition "${instance.partDefinitionId}" during BOM metric query.`,
        { partDefinitionId: instance.partDefinitionId },
      );
    }
    const partDef = doc.parts[instance.partDefinitionId]!;
    const massProperties = computePartMassProperties(
      kernel,
      protoShapeId,
      partDef.material,
      partDef.id,
    );
    const boundingBoxMm = kernel.getBoundingBox(protoShapeId);
    cache.set(instance.partDefinitionId, {
      unitMassGrams: massProperties.massGrams,
      boundingBoxMm,
      massProperties,
    });
  }

  return cache;
}

/**
 * Extract a deterministic Bill of Materials (`A-07`) aggregating active (non-suppressed) leaf
 * occurrences across arbitrary subassembly nesting depths (including diamond-shared subassemblies)
 * by `partDefinitionId`, sorted deterministically by `partNumber`, then `name`, then `partDefinitionId`.
 */
export function extractAssemblyBom(
  doc: AssemblyDocument,
  partMetricsById: PartBomMetricsLookup,
  options?: FlattenAssemblyOptions,
): AssemblyBom {
  const flattened = flattenAssemblyInstances(doc, options);
  const countsByPartId = new Map<PartDefinitionId, number>();

  for (const instance of flattened) {
    countsByPartId.set(
      instance.partDefinitionId,
      (countsByPartId.get(instance.partDefinitionId) ?? 0) + 1,
    );
  }

  const rows: BomRow[] = [];
  let totalMassGrams = 0;

  for (const [partDefinitionId, quantity] of countsByPartId.entries()) {
    const partDef = doc.parts[partDefinitionId]!;
    const metrics = resolvePartBomMetrics(partMetricsById, partDefinitionId);
    if (metrics === undefined) {
      throw new AssemblyDagError(
        'MISSING_REFERENCE',
        `Missing PartBomMetrics for PartDefinition "${partDefinitionId}".`,
        { partDefinitionId },
      );
    }
    if (!Number.isFinite(metrics.unitMassGrams) || metrics.unitMassGrams < 0) {
      throw new AssemblyDagError(
        'INVALID_MATERIAL',
        `Invalid unitMassGrams (${String(metrics.unitMassGrams)}) for PartDefinition "${partDefinitionId}".`,
      );
    }

    const rowTotalMass = metrics.unitMassGrams * quantity;
    totalMassGrams += rowTotalMass;

    rows.push({
      partDefinitionId,
      name: partDef.name,
      partNumber: partDef.partNumber ?? '',
      materialId: partDef.material.id,
      materialName: partDef.material.name,
      quantity,
      unitMassGrams: metrics.unitMassGrams,
      totalMassGrams: rowTotalMass,
      boundingBoxMm: {
        min: [...metrics.boundingBoxMm.min],
        max: [...metrics.boundingBoxMm.max],
      },
    });
  }

  rows.sort(
    (a, b) =>
      compareCodePointStrings(a.partNumber, b.partNumber) ||
      compareCodePointStrings(a.name, b.name) ||
      compareCodePointStrings(a.partDefinitionId, b.partDefinitionId),
  );

  return {
    assemblyId: doc.id,
    assemblyName: doc.name,
    totalUniqueParts: rows.length,
    totalInstanceCount: flattened.length,
    totalMassGrams,
    rows,
  };
}
