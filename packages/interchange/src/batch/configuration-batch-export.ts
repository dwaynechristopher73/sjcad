import {
  DocumentSession,
  evaluateParameterTable,
  resolveEffectiveParameters,
  serializeDocument,
  type BoundingBox,
  type BRepKernel,
  type DocumentConfigurationRow,
  type DocumentEvaluation,
  type PrecisionProfileId,
  type TessellatedMesh,
} from '@sjcad/kernel';
import {
  exportClickerDie,
  exportTiled2D,
  exportToDxf,
  exportToHpgl,
  exportToSvg,
  type ClickerDieOptions,
  type DxfExportOptions,
  type Export2DDocument,
  type HpglExportOptions,
  type SvgExportOptions,
  type TiledExportOptions,
} from '../2d/index.js';
import {
  computeCrc32,
  createDeterministicZip,
  encodeUtf8,
  exportStl,
  exportThreeMf,
  type ShrinkScaleConfig,
  type ZipEntryInput,
} from '../3d/index.js';

/** Hard ZIP payload ceiling (256 MiB) before directing user to Shop Output Folder (A6 §3.2). */
export const MAX_BATCH_ZIP_BYTES = 256 * 1024 * 1024;

export type BatchExportFormat =
  | 'step-ap214'
  | 'step-ap242'
  | 'stl-binary'
  | '3mf'
  | 'svg-laser'
  | 'dxf-ac1015'
  | 'dxf-clicker-die'
  | 'svg-tiled-belt'
  | 'hpgl';

export type BatchExportErrorCode =
  | 'EMPTY_CONFIGURATIONS'
  | 'UNKNOWN_CONFIGURATION'
  | 'MISSING_2D_RENDERER'
  | 'NO_VISIBLE_SOLID'
  | 'CONFIGURATION_EVALUATION_FAILED'
  | 'MAX_ZIP_SIZE_EXCEEDED';

export class BatchExportError extends Error {
  readonly code: BatchExportErrorCode;
  readonly configurationId?: string | undefined;
  readonly estimatedBytes?: number | undefined;
  readonly maxBytes?: number | undefined;

  constructor(
    code: BatchExportErrorCode,
    message: string,
    details?: {
      readonly configurationId?: string | undefined;
      readonly estimatedBytes?: number | undefined;
      readonly maxBytes?: number | undefined;
    },
  ) {
    super(message);
    this.name = 'BatchExportError';
    this.code = code;
    this.configurationId = details?.configurationId;
    this.estimatedBytes = details?.estimatedBytes;
    this.maxBytes = details?.maxBytes;
  }
}

export interface BatchExportArtifact {
  readonly configurationId: string;
  readonly configurationName: string;
  readonly format: BatchExportFormat;
  readonly filename: string;
  readonly mimeType: string;
  readonly data: Uint8Array | string;
  readonly bytes: number;
  readonly crc32Hex: string;
}

export interface BatchExportManifestFileEntry {
  readonly filename: string;
  readonly format: BatchExportFormat;
  readonly bytes: number;
  readonly crc32Hex: string;
}

export interface BatchExportManifestEntry {
  readonly configurationId: string;
  readonly configurationName: string;
  readonly resolvedParameters: Readonly<Record<string, number>>;
  readonly totalVisibleVolumeMm3: number;
  readonly boundingBox: BoundingBox | null;
  readonly files: readonly BatchExportManifestFileEntry[];
}

export interface BatchExportManifest {
  readonly schemaVersion: '1.0.0';
  readonly documentName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly configurationCount: number;
  readonly artifactCount: number;
  readonly entries: readonly BatchExportManifestEntry[];
}

export interface Render2DForConfigurationContext {
  readonly configuration: DocumentConfigurationRow;
  readonly resolvedParameters: Readonly<Record<string, number>>;
  readonly documentName: string;
  readonly precisionProfile: PrecisionProfileId;
}

export interface ExportConfigurationsBatchOptions {
  readonly session: DocumentSession;
  readonly kernel: BRepKernel;
  readonly formats: readonly BatchExportFormat[];
  readonly configurationIds?: readonly string[] | undefined;
  readonly render2dForConfiguration?:
    | ((ctx: Render2DForConfigurationContext) => readonly Export2DDocument[])
    | undefined;
  readonly shrink?: ShrinkScaleConfig | undefined;
  readonly chordToleranceMm?: number | undefined;
  readonly svgOptions?: SvgExportOptions | undefined;
  readonly dxfOptions?: DxfExportOptions | undefined;
  readonly clickerDieOptions?: ClickerDieOptions | undefined;
  readonly tiledOptions?: TiledExportOptions | undefined;
  readonly hpglOptions?: HpglExportOptions | undefined;
  readonly packZip?: boolean | undefined;
  readonly maxZipBytes?: number | undefined;
}

export interface BatchExportResult {
  readonly zipFilename: string;
  readonly zipBytes: Uint8Array | null;
  readonly manifest: BatchExportManifest;
  readonly manifestJson: string;
  readonly artifacts: readonly BatchExportArtifact[];
}

const THREE_D_FORMATS = new Set<BatchExportFormat>([
  'step-ap214',
  'step-ap242',
  'stl-binary',
  '3mf',
]);

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function slugify(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.length > 0 ? cleaned : fallback;
}

function toCrc32Hex(data: Uint8Array | string): { readonly bytes: number; readonly crc32Hex: string } {
  const buf = typeof data === 'string' ? encodeUtf8(data) : data;
  return {
    bytes: buf.byteLength,
    crc32Hex: computeCrc32(buf).toString(16).padStart(8, '0'),
  };
}

function mergeBoundingBoxes(boxes: readonly BoundingBox[]): BoundingBox | null {
  if (boxes.length === 0) return null;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    for (let i = 0; i < 3; i += 1) {
      if (b.min[i]! < min[i]!) min[i] = b.min[i]!;
      if (b.max[i]! > max[i]!) max[i] = b.max[i]!;
    }
  }
  return { min, max };
}

function estimateStoredZipBytes(entries: readonly ZipEntryInput[]): number {
  let total = 22;
  for (const entry of entries) {
    const normalizedPath = entry.path.replaceAll('\\', '/').replace(/^\/+/, '');
    const nameLen = encodeUtf8(normalizedPath).byteLength;
    const dataLen = typeof entry.data === 'string' ? encodeUtf8(entry.data).byteLength : entry.data.byteLength;
    total += 30 + nameLen + dataLen + 46 + nameLen;
  }
  return total;
}

function resolveBatchRows(
  baseEval: DocumentEvaluation,
  requestedIds: readonly string[] | undefined,
): readonly DocumentConfigurationRow[] {
  const rows = baseEval.state.configurations?.rows ?? [];
  if (rows.length === 0) {
    throw new BatchExportError(
      'EMPTY_CONFIGURATIONS',
      'Document has no configuration rows defined for batch export.',
    );
  }
  if (requestedIds === undefined || requestedIds.length === 0) {
    return rows;
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const selected: DocumentConfigurationRow[] = [];
  for (const id of requestedIds) {
    const row = byId.get(id);
    if (row === undefined) {
      throw new BatchExportError(
        'UNKNOWN_CONFIGURATION',
        `Requested configuration "${id}" does not exist in document table.`,
        { configurationId: id },
      );
    }
    selected.push(row);
  }
  return selected;
}

/**
 * Zero-dependency, domain-agnostic configuration batch export orchestrator (`R13` §2.3, `A6` §3.2).
 *
 * - Handles 3D B-Rep formats directly via `@sjcad/kernel` + `@sjcad/interchange`.
 * - Handles 2D production formats via caller-injected `render2dForConfiguration` callback (`0` workspace cycles).
 * - Evaluates configurations strictly sequentially (`1` active at a time) inside `kernel.checkpoint()` /
 *   `kernel.releaseSince(mark)` without mutating `session`'s undo stack or `activeConfigurationId` (`P-13 = 0`).
 * - Packs deterministic lexicographically-sorted artifacts + `batch-manifest.json` (`K-08`) via
 *   `createDeterministicZip()`, enforcing `MAX_BATCH_ZIP_BYTES = 256 MiB`.
 */
export function exportConfigurationsBatch(
  options: ExportConfigurationsBatchOptions,
): BatchExportResult {
  const { session, kernel, formats } = options;
  if (formats.length === 0) {
    throw new BatchExportError(
      'CONFIGURATION_EVALUATION_FAILED',
      'At least one batch export format must be specified.',
    );
  }

  const needs3d = formats.some((f) => THREE_D_FORMATS.has(f));
  const needs2d = formats.some((f) => !THREE_D_FORMATS.has(f));
  if (needs2d && options.render2dForConfiguration === undefined) {
    throw new BatchExportError(
      'MISSING_2D_RENDERER',
      '2D batch export formats require a render2dForConfiguration callback.',
    );
  }

  const baseEval = session.evaluate();
  const baseState = baseEval.state;
  const originalActiveConfigId = baseState.configurations?.activeConfigurationId ?? null;
  const rows = resolveBatchRows(baseEval, options.configurationIds);
  const docName = baseState.name || 'Part1';
  const docSlug = slugify(docName, 'part1');
  const maxZipBytes = options.maxZipBytes ?? MAX_BATCH_ZIP_BYTES;

  const allArtifacts: BatchExportArtifact[] = [];
  const manifestEntries: BatchExportManifestEntry[] = [];

  try {
    for (const row of rows) {
      const effectiveParams = resolveEffectiveParameters(baseState.parameters, row);
      const paramEval =
        effectiveParams.length > 0
          ? evaluateParameterTable(effectiveParams)
          : { values: {}, evaluationOrder: [] };
      const resolvedParameters: Record<string, number> = {};
      for (const name of Object.keys(paramEval.values).sort(compareAscii)) {
        resolvedParameters[name] = paramEval.values[name]!.value;
      }

      const rowArtifacts: BatchExportArtifact[] = [];
      let totalVisibleVolumeMm3 = 0;
      let boundingBox: BoundingBox | null = null;

      const pushArtifact = (
        format: BatchExportFormat,
        filename: string,
        mimeType: string,
        data: Uint8Array | string,
      ): void => {
        const { bytes, crc32Hex } = toCrc32Hex(data);
        const artifact: BatchExportArtifact = {
          configurationId: row.id,
          configurationName: row.name,
          format,
          filename,
          mimeType,
          data,
          bytes,
          crc32Hex,
        };
        rowArtifacts.push(artifact);
        allArtifacts.push(artifact);
      };

      const checkpointKernel = kernel as BRepKernel & {
        readonly checkpoint?: () => number;
        readonly releaseSince?: (mark: number) => void;
      };
      const mark =
        typeof checkpointKernel.checkpoint === 'function' ? checkpointKernel.checkpoint() : null;
      let tempSession: DocumentSession | null = null;
      try {
        if (needs3d) {
          const rowJson = serializeDocument({
            ...baseState,
            configurations: {
              activeConfigurationId: row.id,
              rows: baseState.configurations!.rows,
            },
          });
          let rowEval: DocumentEvaluation;
          try {
            tempSession = DocumentSession.fromJSON(kernel, rowJson);
            rowEval = tempSession.evaluate();
          } catch (error: unknown) {
            const detail = error instanceof Error ? error.message : String(error);
            throw new BatchExportError(
              'CONFIGURATION_EVALUATION_FAILED',
              `Configuration "${row.id}" failed 3D evaluation: ${detail}`,
              { configurationId: row.id },
            );
          }

          const visibleSolids = rowEval.features.filter(
            (f) =>
              f.mesh !== null &&
              f.visible &&
              !f.suppressed &&
              !f.suppressedByDependency &&
              !f.rolledBack,
          );
          if (visibleSolids.length === 0) {
            throw new BatchExportError(
              'NO_VISIBLE_SOLID',
              `Configuration "${row.id}" produced no visible solid body for 3D export.`,
              { configurationId: row.id },
            );
          }

          totalVisibleVolumeMm3 = rowEval.totalVisibleVolume;
          const boxes: BoundingBox[] = [];
          for (const f of visibleSolids) {
            if (f.boundingBox !== null) boxes.push(f.boundingBox);
          }
          boundingBox = mergeBoundingBoxes(boxes);

          const resolveMesh = (featureId: string, fallback: TessellatedMesh): TessellatedMesh => {
            if (options.chordToleranceMm === undefined) return fallback;
            return tempSession!.tessellateFeatureWithFaces(featureId, {
              linearDeflection: options.chordToleranceMm,
              angularDeflection: 0.15,
            });
          };

          const basePrefix = `${docSlug}/${row.id}/${docSlug}-${row.id}`;
          for (const format of formats) {
            if (format === 'step-ap214' || format === 'step-ap242') {
              const schema = format === 'step-ap242' ? 'AP242' : 'AP214';
              const stepText = tempSession.exportStep({ schema });
              pushArtifact(
                format,
                `${basePrefix}-${schema.toLowerCase()}.step`,
                'application/step',
                stepText,
              );
            } else if (format === 'stl-binary') {
              const primary = visibleSolids[0]!;
              const mesh = resolveMesh(primary.id, primary.mesh!);
              const stl = exportStl(mesh, {
                format: 'binary',
                solidName: `${docSlug}-${row.id}`,
                ...(options.shrink !== undefined ? { shrink: options.shrink } : {}),
                requireWatertight: false,
              });
              const payload =
                stl.payload instanceof Uint8Array ? stl.payload : encodeUtf8(stl.payload);
              pushArtifact(format, `${basePrefix}.stl`, 'application/octet-stream', payload);
            } else if (format === '3mf') {
              const threeMf = exportThreeMf(
                visibleSolids.map((s) => ({
                  name: `${s.name}-${row.id}`,
                  mesh: resolveMesh(s.id, s.mesh!),
                })),
                {
                  title: `${docName} (${row.name})`,
                  ...(options.shrink !== undefined ? { shrink: options.shrink } : {}),
                  requireWatertight: false,
                },
              );
              pushArtifact(
                format,
                `${basePrefix}.3mf`,
                'model/3mf',
                new Uint8Array(threeMf.payload),
              );
            }
          }
        }

        if (needs2d && options.render2dForConfiguration !== undefined) {
          const docs = options.render2dForConfiguration({
            configuration: row,
            resolvedParameters,
            documentName: docName,
            precisionProfile: baseState.precisionProfile,
          });
          for (let dIdx = 0; dIdx < docs.length; dIdx += 1) {
            const doc2d = docs[dIdx]!;
            const docPartSlug =
              docs.length > 1 ? `-${slugify(doc2d.name, `part${String(dIdx + 1)}`)}` : '';
            const basePrefix = `${docSlug}/${row.id}/${docSlug}-${row.id}${docPartSlug}`;
            for (const format of formats) {
              if (format === 'svg-laser') {
                const svg = exportToSvg(doc2d, options.svgOptions);
                pushArtifact(format, `${basePrefix}.svg`, svg.mimeType, svg.content);
              } else if (format === 'dxf-ac1015') {
                const dxf = exportToDxf(doc2d, {
                  version: 'AC1015',
                  ...options.dxfOptions,
                });
                pushArtifact(format, `${basePrefix}.dxf`, dxf.mimeType, dxf.content);
              } else if (format === 'dxf-clicker-die') {
                const die = exportClickerDie(doc2d, options.clickerDieOptions);
                const content = die.dxf?.content ?? '';
                pushArtifact(format, `${basePrefix}-clicker-die.dxf`, 'application/dxf', content);
              } else if (format === 'svg-tiled-belt') {
                const tiled = exportTiled2D(doc2d, options.tiledOptions);
                for (const tile of tiled.tiles) {
                  const tileSuffix =
                    tiled.tiles.length > 1 ? `-tile${String(tile.tileIndex + 1)}` : '-tiled';
                  pushArtifact(
                    format,
                    `${basePrefix}${tileSuffix}.svg`,
                    tile.svg.mimeType,
                    tile.svg.content,
                  );
                }
              } else if (format === 'hpgl') {
                const hpgl = exportToHpgl(doc2d, options.hpglOptions);
                pushArtifact(format, `${basePrefix}.plt`, hpgl.mimeType, hpgl.content);
              }
            }
          }
        }
      } finally {
        if (tempSession !== null) {
          tempSession.dispose(false);
        }
        if (mark !== null && typeof checkpointKernel.releaseSince === 'function') {
          checkpointKernel.releaseSince(mark);
        }
      }

      rowArtifacts.sort((a, b) => compareAscii(a.filename, b.filename));
      manifestEntries.push({
        configurationId: row.id,
        configurationName: row.name,
        resolvedParameters,
        totalVisibleVolumeMm3,
        boundingBox,
        files: rowArtifacts.map((a) => ({
          filename: a.filename,
          format: a.format,
          bytes: a.bytes,
          crc32Hex: a.crc32Hex,
        })),
      });
    }
  } finally {
    // Guarantee caller's activeConfigurationId stays strictly unchanged even after mid-batch failure.
    const currentId = session.evaluate().state.configurations?.activeConfigurationId ?? null;
    if (currentId !== originalActiveConfigId) {
      session.execute({
        type: 'SET_ACTIVE_CONFIGURATION',
        configurationId: originalActiveConfigId,
      });
    }
  }

  allArtifacts.sort((a, b) => compareAscii(a.filename, b.filename));
  const manifest: BatchExportManifest = {
    schemaVersion: '1.0.0',
    documentName: docName,
    precisionProfile: baseState.precisionProfile,
    configurationCount: manifestEntries.length,
    artifactCount: allArtifacts.length,
    entries: manifestEntries,
  };
  const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;

  const zipFilename = `${docSlug}-batch.zip`;
  let zipBytes: Uint8Array | null = null;
  if (options.packZip !== false) {
    const zipEntries: ZipEntryInput[] = [
      ...allArtifacts.map((a) => ({ path: a.filename, data: a.data })),
      { path: 'batch-manifest.json', data: manifestJson },
    ].sort((a, b) => compareAscii(a.path, b.path));

    const estimatedZipBytes = estimateStoredZipBytes(zipEntries);
    if (estimatedZipBytes > maxZipBytes) {
      throw new BatchExportError(
        'MAX_ZIP_SIZE_EXCEEDED',
        `Batch ZIP archive (${String(estimatedZipBytes)} bytes) exceeds ${String(maxZipBytes)} bytes. Select a Shop Output Folder to write files directly to disk without packing a single ZIP.`,
        { estimatedBytes: estimatedZipBytes, maxBytes: maxZipBytes },
      );
    }
    zipBytes = createDeterministicZip(zipEntries);
  }

  return {
    zipFilename,
    zipBytes,
    manifest,
    manifestJson,
    artifacts: allArtifacts,
  };
}
