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

/** STL wire encoding format. */
export type StlFormat = 'binary' | 'ascii';

/** Options for deterministic watertight STL export. */
export interface StlExportOptions {
  readonly format?: StlFormat | undefined;
  /** Solid name embedded in ASCII header or binary 80-byte header. */
  readonly solidName?: string | undefined;
  /** Optional casting shrink preset or custom per-axis DLP calibration scale. */
  readonly shrink?: ShrinkScaleConfig | undefined;
  /** Optional bidirectional OR-16 material compensation config (Mode A, supports anisotropic [sx, sy, sz]). */
  readonly compensation?: MaterialCompensationConfig | undefined;
  /** If true (default), reject non-watertight meshes with a typed error. */
  readonly requireWatertight?: boolean | undefined;
  /** Optional vertex weld tolerance for watertightness audit (mm). */
  readonly weldToleranceMm?: number | undefined;
}

/** Exported STL artifact paired with watertightness audit and resolved shrink metadata. */
export interface StlExportResult {
  readonly format: StlFormat;
  readonly payload: Uint8Array | string;
  readonly triangleCount: number;
  readonly boundsMinMm: Vec3;
  readonly boundsMaxMm: Vec3;
  readonly shrink: ResolvedShrinkScale;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
  readonly watertightness: MeshWatertightnessReport;
}

/** Typed error thrown when STL export fails watertightness or input validation. */
export class StlExportError extends Error {
  readonly code: 'NON_WATERTIGHT_MESH' | 'INVALID_MESH';
  readonly report?: MeshWatertightnessReport | undefined;

  constructor(
    code: 'NON_WATERTIGHT_MESH' | 'INVALID_MESH',
    message: string,
    report?: MeshWatertightnessReport,
  ) {
    super(message);
    this.name = 'StlExportError';
    this.code = code;
    this.report = report;
  }
}

function sanitizeSolidName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]/g, '_').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 64) : 'sjcad_solid';
}

function formatAsciiFloat(v: number): string {
  const clean = Object.is(v, -0) || Math.abs(v) < 1e-15 ? 0 : v;
  return clean.toExponential(6);
}

function computeUnitNormal(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): Vec3 {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = cx - ax;
  const vy = cy - ay;
  const vz = cz - az;
  const nx = uy * vz - uz * vy;
  const ny = uz * vx - ux * vz;
  const nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len <= 1e-15 || !Number.isFinite(len)) {
    return [0, 0, 0];
  }
  return [nx / len, ny / len, nz / len];
}

function encodeAsciiBytes(text: string, maxLen: number): Uint8Array {
  const out = new Uint8Array(maxLen);
  const len = Math.min(text.length, maxLen);
  for (let i = 0; i < len; i += 1) {
    const code = text.charCodeAt(i);
    out[i] = code >= 0x20 && code <= 0x7e ? code : 0x5f;
  }
  return out;
}

/**
 * Export a kernel `TessellatedMesh` to deterministic binary or ASCII STL in millimeters,
 * with optional per-alloy casting shrink-scale compensation and mandatory watertightness audit.
 */
export function exportStl(
  mesh: TessellatedMesh,
  options?: StlExportOptions,
): StlExportResult {
  const format: StlFormat = options?.format ?? 'binary';
  const solidName = sanitizeSolidName(options?.solidName ?? 'sjcad_solid');
  const { shrink, compensation } = resolveExportScaleBridge(
    options?.shrink,
    options?.compensation,
  );
  const requireWatertight = options?.requireWatertight ?? true;

  if (mesh.triangleCount <= 0 || mesh.indices.length < 3) {
    throw new StlExportError('INVALID_MESH', 'Cannot export STL from an empty triangle mesh');
  }

  const cleanedUnscaled = weldAndScaleMesh(mesh, undefined, options?.weldToleranceMm, true);
  const watertightness = auditMeshWatertightness(
    weldedGeometryToTessellatedMesh(cleanedUnscaled),
    {
      weldToleranceMm: options?.weldToleranceMm,
    },
  );

  if (requireWatertight && !watertightness.isWatertight) {
    throw new StlExportError(
      'NON_WATERTIGHT_MESH',
      `Refusing STL export for non-watertight mesh: ${watertightness.issues.join('; ')}`,
      watertightness,
    );
  }

  const welded = weldAndScaleMesh(mesh, shrink, options?.weldToleranceMm, true);
  const { vertices, indices, triangleCount } = welded;

  if (format === 'binary') {
    const totalBytes = 84 + triangleCount * 50;
    const buffer = new ArrayBuffer(totalBytes);
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);

    // Deterministic 80-byte ASCII header (never starts with "solid " so parsers always detect binary STL).
    const headerStr =
      compensation !== undefined
        ? `SJCAD BIN STL mm | ${solidName} | comp:${compensation.materialId}(${compensation.scale[0].toFixed(4)},${compensation.scale[1].toFixed(4)},${compensation.scale[2].toFixed(4)})`
        : `SJCAD BIN STL mm | ${solidName} | shrink:${shrink.presetId}(${shrink.source})`;
    bytes.set(encodeAsciiBytes(headerStr, 80), 0);
    view.setUint32(80, triangleCount, true);

    let offset = 84;
    for (let t = 0; t < triangleCount; t += 1) {
      const i0 = indices[t * 3]! * 3;
      const i1 = indices[t * 3 + 1]! * 3;
      const i2 = indices[t * 3 + 2]! * 3;

      const ax = vertices[i0]!;
      const ay = vertices[i0 + 1]!;
      const az = vertices[i0 + 2]!;
      const bx = vertices[i1]!;
      const by = vertices[i1 + 1]!;
      const bz = vertices[i1 + 2]!;
      const cx = vertices[i2]!;
      const cy = vertices[i2 + 1]!;
      const cz = vertices[i2 + 2]!;

      const [nx, ny, nz] = computeUnitNormal(ax, ay, az, bx, by, bz, cx, cy, cz);

      view.setFloat32(offset, nx, true);
      view.setFloat32(offset + 4, ny, true);
      view.setFloat32(offset + 8, nz, true);
      view.setFloat32(offset + 12, ax, true);
      view.setFloat32(offset + 16, ay, true);
      view.setFloat32(offset + 20, az, true);
      view.setFloat32(offset + 24, bx, true);
      view.setFloat32(offset + 28, by, true);
      view.setFloat32(offset + 32, bz, true);
      view.setFloat32(offset + 36, cx, true);
      view.setFloat32(offset + 40, cy, true);
      view.setFloat32(offset + 44, cz, true);
      view.setUint16(offset + 48, 0, true);
      offset += 50;
    }

    return {
      format: 'binary',
      payload: bytes,
      triangleCount,
      boundsMinMm: welded.boundsMin,
      boundsMaxMm: welded.boundsMax,
      shrink,
      ...(compensation !== undefined ? { compensation } : {}),
      watertightness,
    };
  }

  // Deterministic ASCII STL
  const lines: string[] = [`solid ${solidName}`];
  for (let t = 0; t < triangleCount; t += 1) {
    const i0 = indices[t * 3]! * 3;
    const i1 = indices[t * 3 + 1]! * 3;
    const i2 = indices[t * 3 + 2]! * 3;

    const ax = vertices[i0]!;
    const ay = vertices[i0 + 1]!;
    const az = vertices[i0 + 2]!;
    const bx = vertices[i1]!;
    const by = vertices[i1 + 1]!;
    const bz = vertices[i1 + 2]!;
    const cx = vertices[i2]!;
    const cy = vertices[i2 + 1]!;
    const cz = vertices[i2 + 2]!;

    const [nx, ny, nz] = computeUnitNormal(ax, ay, az, bx, by, bz, cx, cy, cz);

    lines.push(
      `  facet normal ${formatAsciiFloat(nx)} ${formatAsciiFloat(ny)} ${formatAsciiFloat(nz)}`,
      '    outer loop',
      `      vertex ${formatAsciiFloat(ax)} ${formatAsciiFloat(ay)} ${formatAsciiFloat(az)}`,
      `      vertex ${formatAsciiFloat(bx)} ${formatAsciiFloat(by)} ${formatAsciiFloat(bz)}`,
      `      vertex ${formatAsciiFloat(cx)} ${formatAsciiFloat(cy)} ${formatAsciiFloat(cz)}`,
      '    endloop',
      '  endfacet',
    );
  }
  lines.push(`endsolid ${solidName}`, '');

  return {
    format: 'ascii',
    payload: lines.join('\n'),
    triangleCount,
    boundsMinMm: welded.boundsMin,
    boundsMaxMm: welded.boundsMax,
    shrink,
    ...(compensation !== undefined ? { compensation } : {}),
    watertightness,
  };
}

/** Parse a binary STL payload back into a TessellatedMesh for independent verification. */
export function parseBinaryStl(bytes: Uint8Array): TessellatedMesh {
  if (bytes.byteLength < 84) {
    throw new StlExportError('INVALID_MESH', 'Binary STL payload shorter than 84-byte header');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangleCount = view.getUint32(80, true);
  const expectedLength = 84 + triangleCount * 50;
  if (bytes.byteLength !== expectedLength) {
    throw new StlExportError(
      'INVALID_MESH',
      `Binary STL byte length ${String(bytes.byteLength)} does not match expected ${String(expectedLength)} for ${String(triangleCount)} triangles`,
    );
  }

  const vertexCount = triangleCount * 3;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const indices = new Uint32Array(vertexCount);

  let offset = 84;
  for (let t = 0; t < triangleCount; t += 1) {
    const nx = view.getFloat32(offset, true);
    const ny = view.getFloat32(offset + 4, true);
    const nz = view.getFloat32(offset + 8, true);

    for (let v = 0; v < 3; v += 1) {
      const idx = t * 3 + v;
      const base = idx * 3;
      const vOff = offset + 12 + v * 12;
      positions[base] = view.getFloat32(vOff, true);
      positions[base + 1] = view.getFloat32(vOff + 4, true);
      positions[base + 2] = view.getFloat32(vOff + 8, true);
      normals[base] = nx;
      normals[base + 1] = ny;
      normals[base + 2] = nz;
      indices[idx] = idx;
    }
    offset += 50;
  }

  return {
    positions,
    normals,
    indices,
    vertexCount,
    triangleCount,
  };
}
