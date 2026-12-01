import type { TessellatedMesh, Vec3 } from '@sjcad/kernel';
import {
  auditMeshWatertightness,
  weldAndScaleMesh,
  weldedGeometryToTessellatedMesh,
  type MeshWatertightnessReport,
} from './mesh-watertight.js';
import {
  resolveExportScaleBridge,
  type MaterialCompensationConfig,
  type ResolvedMaterialCompensation,
} from './material-compensation.js';
import {
  type ResolvedShrinkScale,
  type ShrinkScaleConfig,
} from './shrink-presets.js';
import { createDeterministicZip } from './zip-writer.js';

/** Official OPC 3MF 3D Model MIME content type. */
export const THREEMF_MODEL_CONTENT_TYPE =
  'application/vnd.ms-package.3dmanufacturing-3dmodel+xml';

/** Single mesh object to include inside a 3MF package. */
export interface ThreeMfObjectInput {
  readonly name: string;
  readonly mesh: TessellatedMesh;
}

/** Options for deterministic watertight 3MF export. */
export interface ThreeMfExportOptions {
  /** Model title metadata written into `3D/3dmodel.model`. */
  readonly title?: string | undefined;
  /** Optional casting shrink preset or custom per-axis DLP calibration scale. */
  readonly shrink?: ShrinkScaleConfig | undefined;
  /** Optional bidirectional OR-16 material compensation config (Mode A, supports anisotropic [sx, sy, sz]). */
  readonly compensation?: MaterialCompensationConfig | undefined;
  /** If true (default), reject non-watertight meshes with a typed error. */
  readonly requireWatertight?: boolean | undefined;
  /** Optional vertex weld tolerance (mm). */
  readonly weldToleranceMm?: number | undefined;
}

/** Exported 3MF package artifact paired with per-object watertightness reports and shrink metadata. */
export interface ThreeMfExportResult {
  readonly mimeType: typeof THREEMF_MODEL_CONTENT_TYPE;
  readonly payload: Uint8Array;
  readonly objectCount: number;
  readonly totalVertexCount: number;
  readonly totalTriangleCount: number;
  readonly boundsMinMm: Vec3;
  readonly boundsMaxMm: Vec3;
  readonly shrink: ResolvedShrinkScale;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
  readonly watertightnessReports: readonly MeshWatertightnessReport[];
}

/** Typed error thrown when 3MF export fails validation or watertightness checks. */
export class ThreeMfExportError extends Error {
  readonly code: 'NON_WATERTIGHT_MESH' | 'INVALID_MESH';
  readonly report?: MeshWatertightnessReport | undefined;

  constructor(
    code: 'NON_WATERTIGHT_MESH' | 'INVALID_MESH',
    message: string,
    report?: MeshWatertightnessReport,
  ) {
    super(message);
    this.name = 'ThreeMfExportError';
    this.code = code;
    this.report = report;
  }
}

function escapeXml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function formatCoord(v: number): string {
  const clean = Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v;
  const fixed = clean.toFixed(6).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
  return fixed === '-0' ? '0' : fixed;
}

const CONTENT_TYPES_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
  '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
  `  <Default Extension="model" ContentType="${THREEMF_MODEL_CONTENT_TYPE}"/>`,
  '</Types>',
  '',
].join('\n');

const RELS_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
  '  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>',
  '</Relationships>',
  '',
].join('\n');

/**
 * Export one or more kernel `TessellatedMesh` solids into a byte-deterministic,
 * spec-compliant 3MF ZIP package (`[Content_Types].xml`, `_rels/.rels`, `3D/3dmodel.model`
 * with `unit="millimeter"`).
 */
export function exportThreeMf(
  input: TessellatedMesh | readonly ThreeMfObjectInput[],
  options?: ThreeMfExportOptions,
): ThreeMfExportResult {
  const objects: readonly ThreeMfObjectInput[] = Array.isArray(input)
    ? input
    : [{ name: options?.title ?? 'SJCadModel', mesh: input }];

  if (objects.length === 0) {
    throw new ThreeMfExportError('INVALID_MESH', '3MF export requires at least one mesh object');
  }

  const { shrink, compensation } = resolveExportScaleBridge(
    options?.shrink,
    options?.compensation,
  );
  const requireWatertight = options?.requireWatertight ?? true;
  const title = options?.title ?? objects[0]!.name;

  const watertightnessReports: MeshWatertightnessReport[] = [];
  const objectXmlBlocks: string[] = [];
  const buildItems: string[] = [];

  let totalVertexCount = 0;
  let totalTriangleCount = 0;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;

  for (let idx = 0; idx < objects.length; idx += 1) {
    const obj = objects[idx]!;
    if (obj.mesh.triangleCount <= 0 || obj.mesh.indices.length < 3) {
      throw new ThreeMfExportError(
        'INVALID_MESH',
        `Cannot export empty mesh "${obj.name}" to 3MF`,
      );
    }

    const cleanedUnscaled = weldAndScaleMesh(obj.mesh, undefined, options?.weldToleranceMm, true);
    const report = auditMeshWatertightness(
      weldedGeometryToTessellatedMesh(cleanedUnscaled),
      {
        weldToleranceMm: options?.weldToleranceMm,
      },
    );
    watertightnessReports.push(report);

    if (requireWatertight && !report.isWatertight) {
      throw new ThreeMfExportError(
        'NON_WATERTIGHT_MESH',
        `Refusing 3MF export for non-watertight mesh "${obj.name}": ${report.issues.join('; ')}`,
        report,
      );
    }

    const welded = weldAndScaleMesh(obj.mesh, shrink, options?.weldToleranceMm, true);
    const objectId = idx + 1;

    totalVertexCount += welded.vertexCount;
    totalTriangleCount += welded.triangleCount;

    if (welded.boundsMin[0] < minX) minX = welded.boundsMin[0];
    if (welded.boundsMin[1] < minY) minY = welded.boundsMin[1];
    if (welded.boundsMin[2] < minZ) minZ = welded.boundsMin[2];
    if (welded.boundsMax[0] > maxX) maxX = welded.boundsMax[0];
    if (welded.boundsMax[1] > maxY) maxY = welded.boundsMax[1];
    if (welded.boundsMax[2] > maxZ) maxZ = welded.boundsMax[2];

    const vertexLines: string[] = [];
    for (let v = 0; v < welded.vertexCount; v += 1) {
      const base = v * 3;
      vertexLines.push(
        `          <vertex x="${formatCoord(welded.vertices[base]!)}" y="${formatCoord(welded.vertices[base + 1]!)}" z="${formatCoord(welded.vertices[base + 2]!)}"/>`,
      );
    }

    const triLines: string[] = [];
    for (let t = 0; t < welded.triangleCount; t += 1) {
      const base = t * 3;
      triLines.push(
        `          <triangle v1="${String(welded.indices[base]!)}" v2="${String(welded.indices[base + 1]!)}" v3="${String(welded.indices[base + 2]!)}"/>`,
      );
    }

    objectXmlBlocks.push(
      [
        `    <object id="${String(objectId)}" name="${escapeXml(obj.name)}" type="model">`,
        '      <mesh>',
        '        <vertices>',
        ...vertexLines,
        '        </vertices>',
        '        <triangles>',
        ...triLines,
        '        </triangles>',
        '      </mesh>',
        '    </object>',
      ].join('\n'),
    );
    buildItems.push(`    <item objectid="${String(objectId)}"/>`);
  }

  const [sx, sy, sz] = shrink.scale;
  const compMetaLines =
    compensation !== undefined
      ? [
          `  <metadata name="sjcad:compensation">${escapeXml(
            JSON.stringify({
              materialId: compensation.materialId,
              behavior: compensation.behavior,
              role: compensation.role,
              scale: compensation.scale,
              provenance: compensation.provenance,
              doubleCompensationBlocked: compensation.doubleCompensationBlocked,
            }),
          )}</metadata>`,
        ]
      : [];
  const modelXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">',
    `  <metadata name="Title">${escapeXml(title)}</metadata>`,
    '  <metadata name="Application">SJ Cad</metadata>',
    `  <metadata name="SJCad.ShrinkPreset">${escapeXml(shrink.presetId)}</metadata>`,
    `  <metadata name="SJCad.ShrinkSource">${escapeXml(shrink.source)}</metadata>`,
    `  <metadata name="SJCad.ShrinkScale">${formatCoord(sx)},${formatCoord(sy)},${formatCoord(sz)}</metadata>`,
    ...compMetaLines,
    '  <resources>',
    ...objectXmlBlocks,
    '  </resources>',
    '  <build>',
    ...buildItems,
    '  </build>',
    '</model>',
    '',
  ].join('\n');

  const payload = createDeterministicZip([
    { path: '[Content_Types].xml', data: CONTENT_TYPES_XML },
    { path: '_rels/.rels', data: RELS_XML },
    { path: '3D/3dmodel.model', data: modelXml },
  ]);

  return {
    mimeType: THREEMF_MODEL_CONTENT_TYPE,
    payload,
    objectCount: objects.length,
    totalVertexCount,
    totalTriangleCount,
    boundsMinMm: [minX, minY, minZ],
    boundsMaxMm: [maxX, maxY, maxZ],
    shrink,
    ...(compensation !== undefined ? { compensation } : {}),
    watertightnessReports,
  };
}
