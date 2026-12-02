/**
 * Class 3 Offline Virtual Machine Verifier — 3D Printers (DLP/MSLA, FDM/FFF, SLS/MJF)
 * (`VM-3DP-01..05`, `OR-15`, `ADR 025` §3, `R16` §3.3, `A9` §2.3, §4.3 & `H9-T3`).
 *
 * Independently decodes raw Binary/ASCII STL bytes and 3MF OPC ZIP XML (`readStoredZip`)
 * bounded by `MAX_VERIFY_TRIANGLES = 2_000_000`, never trusting pre-serialization meshes.
 */

import type { BoundingBox, PrecisionProfileId, TessellatedMesh, Vec3 } from '@sjcad/kernel';
import { auditMeshWatertightness } from '../3d/mesh-watertight.js';
import {
  evaluateCastingFlaskFit,
  PERFORATED_INVESTMENT_FLASKS,
} from '../3d/setup-sheet.js';
import { decodeUtf8, encodeUtf8, readStoredZip } from '../3d/zip-writer.js';
import { sha256Hex } from './certificate.js';
import {
  computeOverallStatus,
  type OfflineAccuracyCheck,
  type OfflineAccuracyReportV1,
  type OfflineCompensationSummary,
  type OfflineDimensionComparison,
  type ShopCalibrationOverlayInput,
  type VirtualMachinePresetV1,
} from './offline-verifier-types.js';
import {
  mergeCalibrationIntoPreset,
  requireVirtualMachinePreset,
} from './virtual-machine-catalog.js';

/** Hard memory-safety cap on triangle count during offline STL/3MF re-parse (`A9` §2.3). */
export const MAX_VERIFY_TRIANGLES = 2_000_000;

export interface ParsedMeshArtifact {
  readonly mesh: TessellatedMesh;
  readonly formatDetected: 'stl-binary' | 'stl-ascii' | '3mf';
  readonly unit: string;
  readonly headerOrTitle: string;
  readonly metadata: Readonly<Record<string, string>>;
  readonly boundsMin: Vec3;
  readonly boundsMax: Vec3;
}

export interface VerifyMesh3dpInput {
  readonly format: 'stl' | '3mf';
  readonly artifactBytes: Uint8Array | string;
  readonly nominalBoundsMm: BoundingBox;
  readonly nominalVolumeMm3?: number | undefined;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  /** Tessellation chord tolerance used to emit the mesh (for `VM-3DP-03`). */
  readonly chordToleranceMm?: number | undefined;
  /** Expected `OR-16` material compensation scale applied to the emitted mesh. */
  readonly compensationApplied?: OfflineCompensationSummary | undefined;
  /** Optional perforated investment casting flask check (`'flask-2.5x4'` | `'flask-3x5'` | `'flask-4x6'`, or `true` for any flask). */
  readonly castingFlaskId?: string | undefined;
  readonly checkCastingFlaskFit?: boolean | undefined;
}

function computeMeshBounds(positions: Float32Array): { readonly min: Vec3; readonly max: Vec3 } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const x = positions[i]!;
    const y = positions[i + 1]!;
    const z = positions[i + 2]!;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }
  if (!Number.isFinite(minX)) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  return { min: [minX, minY, minZ], max: [maxX, maxY, maxZ] };
}

/**
 * Independently decode raw Binary or ASCII STL bytes/text into a `TessellatedMesh`,
 * enforcing exact `84 + 50 * triCount` binary sizing and `MAX_VERIFY_TRIANGLES`.
 */
export function parseStlBytes(input: Uint8Array | string): ParsedMeshArtifact {
  const bytes = typeof input === 'string' ? encodeUtf8(input) : input;

  // Binary STL detection: only check binary layout for Uint8Array payloads (JS strings are ASCII STL).
  if (typeof input !== 'string' && bytes.byteLength >= 84) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const triCount = view.getUint32(80, true);
    const headerPrefix = decodeUtf8(bytes.subarray(0, Math.min(6, bytes.byteLength))).trimStart();
    const looksAsciiSolid = /^solid\b/i.test(headerPrefix);
    if (triCount > MAX_VERIFY_TRIANGLES && (!looksAsciiSolid || bytes.byteLength === 84 + triCount * 50)) {
      throw new RangeError(
        `STL triangle count ${String(triCount)} exceeds MAX_VERIFY_TRIANGLES (${String(MAX_VERIFY_TRIANGLES)}).`,
      );
    }
    if (triCount > 0 && bytes.byteLength === 84 + triCount * 50) {
      const header = decodeUtf8(bytes.subarray(0, 80)).replace(/\0+$/g, '').trim();
      const vertexCount = triCount * 3;
      const positions = new Float32Array(vertexCount * 3);
      const normals = new Float32Array(vertexCount * 3);
      const indices = new Uint32Array(vertexCount);

      let offset = 84;
      for (let t = 0; t < triCount; t += 1) {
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

      const bounds = computeMeshBounds(positions);
      return {
        mesh: { positions, normals, indices, vertexCount, triangleCount: triCount },
        formatDetected: 'stl-binary',
        unit: 'millimeter',
        headerOrTitle: header,
        metadata: {},
        boundsMin: bounds.min,
        boundsMax: bounds.max,
      };
    }
  }

  // ASCII STL parsing
  const text = typeof input === 'string' ? input : decodeUtf8(bytes);
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const firstNonEmpty = lines.find((l) => l.trim().length > 0)?.trim() ?? '';
  if (!/^solid\b/i.test(firstNonEmpty)) {
    throw new Error(
      `Invalid STL payload (${String(bytes.byteLength)} bytes): failed binary 84+50*N check and missing ASCII "solid" header.`,
    );
  }

  const posList: number[] = [];
  const normList: number[] = [];
  let curNormal: Vec3 = [0, 0, 1];
  let facetVerts = 0;
  let triCount = 0;
  let sawEndSolid = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    if (/^endsolid\b/i.test(line)) {
      sawEndSolid = true;
      break;
    }
    const fm = /^facet\s+normal\s+([+-]?\S+)\s+([+-]?\S+)\s+([+-]?\S+)/i.exec(line);
    if (fm !== null) {
      curNormal = [Number(fm[1]), Number(fm[2]), Number(fm[3])];
      facetVerts = 0;
      continue;
    }
    const vm = /^vertex\s+([+-]?\S+)\s+([+-]?\S+)\s+([+-]?\S+)/i.exec(line);
    if (vm !== null) {
      const vx = Number(vm[1]);
      const vy = Number(vm[2]);
      const vz = Number(vm[3]);
      if (!Number.isFinite(vx) || !Number.isFinite(vy) || !Number.isFinite(vz)) {
        throw new Error(`Non-finite vertex coordinate in ASCII STL: "${line}".`);
      }
      posList.push(vx, vy, vz);
      normList.push(curNormal[0], curNormal[1], curNormal[2]);
      facetVerts += 1;
      continue;
    }
    if (/^endfacet\b/i.test(line)) {
      if (facetVerts !== 3) {
        throw new Error(`ASCII STL facet had ${String(facetVerts)} vertices (expected 3).`);
      }
      triCount += 1;
      if (triCount > MAX_VERIFY_TRIANGLES) {
        throw new RangeError(
          `ASCII STL triangle count exceeds MAX_VERIFY_TRIANGLES (${String(MAX_VERIFY_TRIANGLES)}).`,
        );
      }
    }
  }

  if (!sawEndSolid || triCount === 0) {
    throw new Error('ASCII STL is empty or missing "endsolid" terminator.');
  }

  const vertexCount = triCount * 3;
  const positions = new Float32Array(posList);
  const normals = new Float32Array(normList);
  const indices = new Uint32Array(vertexCount);
  for (let i = 0; i < vertexCount; i += 1) indices[i] = i;
  const bounds = computeMeshBounds(positions);

  return {
    mesh: { positions, normals, indices, vertexCount, triangleCount: triCount },
    formatDetected: 'stl-ascii',
    unit: 'millimeter',
    headerOrTitle: firstNonEmpty.replace(/^solid\s*/i, '').trim(),
    metadata: {},
    boundsMin: bounds.min,
    boundsMax: bounds.max,
  };
}

/**
 * Independently decode a 3MF OPC ZIP archive via `readStoredZip()`, verifying required OPC parts,
 * `unit="millimeter"`, and parsing all `<vertex>` and `<triangle>` nodes within `MAX_VERIFY_TRIANGLES`.
 */
export function parseThreeMfBytes(bytes: Uint8Array): ParsedMeshArtifact {
  const entries = readStoredZip(bytes);
  const byPath = new Map(entries.map((e) => [e.path, e]));

  if (!byPath.has('[Content_Types].xml')) {
    throw new Error('Invalid 3MF archive: missing [Content_Types].xml.');
  }
  if (!byPath.has('_rels/.rels')) {
    throw new Error('Invalid 3MF archive: missing _rels/.rels.');
  }
  const modelEntry = byPath.get('3D/3dmodel.model');
  if (modelEntry === undefined) {
    throw new Error('Invalid 3MF archive: missing 3D/3dmodel.model.');
  }

  const xml = decodeUtf8(modelEntry.data);
  const modelTagMatch = /<model\b[^>]*>/i.exec(xml);
  if (modelTagMatch === null) {
    throw new Error('Invalid 3MF model XML: missing <model> root tag.');
  }
  const unitMatch = /\bunit\s*=\s*"([^"]*)"/i.exec(modelTagMatch[0]);
  const unit = unitMatch?.[1]?.trim() ?? '';

  const metadata: Record<string, string> = {};
  const metaRe = /<metadata\s+name="([^"]*)"[^>]*>([^<]*)<\/metadata>/gi;
  let mm: RegExpExecArray | null;
  while ((mm = metaRe.exec(xml)) !== null) {
    metadata[mm[1]!] = mm[2]!.trim();
  }

  const posList: number[] = [];
  const idxList: number[] = [];
  let totalTris = 0;

  const meshBlockRe = /<mesh\b[^>]*>([\s\S]*?)<\/mesh>/gi;
  let meshMatch: RegExpExecArray | null;
  while ((meshMatch = meshBlockRe.exec(xml)) !== null) {
    const block = meshMatch[1]!;
    const baseVertex = posList.length / 3;

    const vertRe = /<vertex\b[^>]*\bx="([^"]+)"[^>]*\by="([^"]+)"[^>]*\bz="([^"]+)"[^>]*\/?>/gi;
    let vm: RegExpExecArray | null;
    let objVertCount = 0;
    while ((vm = vertRe.exec(block)) !== null) {
      const x = Number(vm[1]);
      const y = Number(vm[2]);
      const z = Number(vm[3]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new Error('Invalid 3MF XML: non-finite vertex coordinate.');
      }
      posList.push(x, y, z);
      objVertCount += 1;
    }

    const triRe = /<triangle\b[^>]*\bv1="(\d+)"[^>]*\bv2="(\d+)"[^>]*\bv3="(\d+)"[^>]*\/?>/gi;
    let tm: RegExpExecArray | null;
    while ((tm = triRe.exec(block)) !== null) {
      const v1 = Number.parseInt(tm[1]!, 10);
      const v2 = Number.parseInt(tm[2]!, 10);
      const v3 = Number.parseInt(tm[3]!, 10);
      if (v1 >= objVertCount || v2 >= objVertCount || v3 >= objVertCount) {
        throw new Error(
          `Invalid 3MF triangle index (${String(v1)}, ${String(v2)}, ${String(v3)}) >= vertexCount (${String(objVertCount)}).`,
        );
      }
      totalTris += 1;
      if (totalTris > MAX_VERIFY_TRIANGLES) {
        throw new RangeError(
          `3MF triangle count exceeds MAX_VERIFY_TRIANGLES (${String(MAX_VERIFY_TRIANGLES)}).`,
        );
      }
      idxList.push(baseVertex + v1, baseVertex + v2, baseVertex + v3);
    }
  }

  if (totalTris === 0) {
    throw new Error('Invalid 3MF model XML: zero triangles parsed.');
  }

  const positions = new Float32Array(posList);
  const indices = new Uint32Array(idxList);
  const normals = new Float32Array(positions.length);
  for (let t = 0; t < totalTris; t += 1) {
    const i0 = indices[t * 3]! * 3;
    const i1 = indices[t * 3 + 1]! * 3;
    const i2 = indices[t * 3 + 2]! * 3;
    const ux = positions[i1]! - positions[i0]!;
    const uy = positions[i1 + 1]! - positions[i0 + 1]!;
    const uz = positions[i1 + 2]! - positions[i0 + 2]!;
    const vx = positions[i2]! - positions[i0]!;
    const vy = positions[i2 + 1]! - positions[i0 + 1]!;
    const vz = positions[i2 + 2]! - positions[i0 + 2]!;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    for (const off of [i0, i1, i2]) {
      normals[off] = nx / len;
      normals[off + 1] = ny / len;
      normals[off + 2] = nz / len;
    }
  }

  const bounds = computeMeshBounds(positions);
  return {
    mesh: {
      positions,
      normals,
      indices,
      vertexCount: positions.length / 3,
      triangleCount: totalTris,
    },
    formatDetected: '3mf',
    unit,
    headerOrTitle: metadata['Title'] ?? '',
    metadata,
    boundsMin: bounds.min,
    boundsMax: bounds.max,
  };
}

/** Möller–Trumbore ray-triangle intersection returning positive ray distance `t` or `Infinity`. */
function rayTriangleDist(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): number {
  const e1x = bx - ax;
  const e1y = by - ay;
  const e1z = bz - az;
  const e2x = cx - ax;
  const e2y = cy - ay;
  const e2z = cz - az;
  const hx = dy * e2z - dz * e2y;
  const hy = dz * e2x - dx * e2z;
  const hz = dx * e2y - dy * e2x;
  const a = e1x * hx + e1y * hy + e1z * hz;
  if (Math.abs(a) < 1e-12) return Number.POSITIVE_INFINITY;
  const f = 1 / a;
  const sx = ox - ax;
  const sy = oy - ay;
  const sz = oz - az;
  const u = f * (sx * hx + sy * hy + sz * hz);
  if (u < -1e-6 || u > 1 + 1e-6) return Number.POSITIVE_INFINITY;
  const qx = sy * e1z - sz * e1y;
  const qy = sz * e1x - sx * e1z;
  const qz = sx * e1y - sy * e1x;
  const v = f * (dx * qx + dy * qy + dz * qz);
  if (v < -1e-6 || u + v > 1 + 1e-6) return Number.POSITIVE_INFINITY;
  const t = f * (e2x * qx + e2y * qy + e2z * qz);
  return t > 1e-5 ? t : Number.POSITIVE_INFINITY;
}

interface PrintabilityMetrics {
  readonly minWallMm: number;
  readonly overhangAreaFraction: number;
  readonly maxOverhangAngleDeg: number;
  readonly maxStaircaseStepMm: number;
}

function analyzeMeshPrintability(
  mesh: TessellatedMesh,
  boundsMin: Vec3,
  boundsMax: Vec3,
  maxOverhangDeg: number,
  layerHeightMm: number,
): PrintabilityMetrics {
  const { positions, indices, triangleCount } = mesh;
  const triNormals = new Float64Array(triangleCount * 3);
  const triCentroids = new Float64Array(triangleCount * 3);

  let totalArea = 0;
  let overhangArea = 0;
  let maxOverhangFoundDeg = 0;
  let maxStaircaseStepMm = 0;

  for (let t = 0; t < triangleCount; t += 1) {
    const i0 = indices[t * 3]! * 3;
    const i1 = indices[t * 3 + 1]! * 3;
    const i2 = indices[t * 3 + 2]! * 3;
    const ax = positions[i0]!;
    const ay = positions[i0 + 1]!;
    const az = positions[i0 + 2]!;
    const bx = positions[i1]!;
    const by = positions[i1 + 1]!;
    const bz = positions[i1 + 2]!;
    const cx = positions[i2]!;
    const cy = positions[i2 + 1]!;
    const cz = positions[i2 + 2]!;

    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const twiceArea = Math.hypot(nx, ny, nz);
    const area = twiceArea * 0.5;
    totalArea += area;

    const invLen = twiceArea > 1e-12 ? 1 / twiceArea : 0;
    const unx = nx * invLen;
    const uny = ny * invLen;
    const unz = nz * invLen;
    triNormals[t * 3] = unx;
    triNormals[t * 3 + 1] = uny;
    triNormals[t * 3 + 2] = unz;

    const centX = (ax + bx + cx) / 3;
    const centY = (ay + by + cy) / 3;
    const centZ = (az + bz + cz) / 3;
    triCentroids[t * 3] = centX;
    triCentroids[t * 3 + 1] = centY;
    triCentroids[t * 3 + 2] = centZ;

    // Overhang angle from vertical: 0 deg = vertical, 90 deg = horizontal downward ceiling.
    // Ignore build-plate contact faces at z <= minZ + 0.05 mm.
    const onBuildPlate = Math.max(az, bz, cz) <= boundsMin[2] + 0.05;
    if (!onBuildPlate && unz < -1e-6 && maxOverhangDeg < 89.9) {
      const overhangDeg = (Math.asin(Math.min(1, -unz)) * 180) / Math.PI;
      if (overhangDeg > maxOverhangFoundDeg) maxOverhangFoundDeg = overhangDeg;
      if (overhangDeg > maxOverhangDeg + 1e-4) {
        overhangArea += area;
      }
    }

    // Z-staircase step estimate on shallow sloped faces (5 deg < slopeFromHoriz < 30 deg)
    const absNz = Math.abs(unz);
    const slopeFromHorizDeg = (Math.acos(Math.min(1, absNz)) * 180) / Math.PI;
    if (slopeFromHorizDeg > 5 && slopeFromHorizDeg < 30) {
      const stepErr = layerHeightMm * absNz;
      if (stepErr > maxStaircaseStepMm) maxStaircaseStepMm = stepErr;
    }
  }

  // Opposing-face inward ray cast for slab wall thickness estimation (bounded subsample <= 400 rays)
  const stride = Math.max(1, Math.floor(triangleCount / 400));
  let minWallMm = Math.min(
    boundsMax[0] - boundsMin[0],
    boundsMax[1] - boundsMin[1],
    boundsMax[2] - boundsMin[2],
  );

  for (let t = 0; t < triangleCount; t += stride) {
    const ox = triCentroids[t * 3]!;
    const oy = triCentroids[t * 3 + 1]!;
    const oz = triCentroids[t * 3 + 2]!;
    const nx = triNormals[t * 3]!;
    const ny = triNormals[t * 3 + 1]!;
    const nz = triNormals[t * 3 + 2]!;
    if (nx === 0 && ny === 0 && nz === 0) continue;

    // Cast inward along -n
    const dx = -nx;
    const dy = -ny;
    const dz = -nz;
    let bestHit = Number.POSITIVE_INFINITY;
    for (let u = 0; u < triangleCount; u += 1) {
      if (u === t) continue;
      // Only consider opposing-facing back walls
      const dot = nx * triNormals[u * 3]! + ny * triNormals[u * 3 + 1]! + nz * triNormals[u * 3 + 2]!;
      if (dot > -0.5) continue;
      const i0 = indices[u * 3]! * 3;
      const i1 = indices[u * 3 + 1]! * 3;
      const i2 = indices[u * 3 + 2]! * 3;
      const dist = rayTriangleDist(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        positions[i0]!,
        positions[i0 + 1]!,
        positions[i0 + 2]!,
        positions[i1]!,
        positions[i1 + 1]!,
        positions[i1 + 2]!,
        positions[i2]!,
        positions[i2 + 1]!,
        positions[i2 + 2]!,
      );
      if (dist < bestHit) bestHit = dist;
    }
    if (Number.isFinite(bestHit) && bestHit < minWallMm) {
      minWallMm = bestHit;
    }
  }

  return {
    minWallMm,
    overhangAreaFraction: totalArea > 0 ? overhangArea / totalArea : 0,
    maxOverhangAngleDeg: maxOverhangFoundDeg,
    maxStaircaseStepMm,
  };
}

/**
 * Run Class 3 (`VM-3DP-01..05`) offline verification against raw emitted STL or 3MF bytes.
 */
export function verifyMesh3dpArtifact(input: VerifyMesh3dpInput): OfflineAccuracyReportV1 {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'elegoo-saturn-4-ultra');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'machining';
  const rawBytes =
    typeof input.artifactBytes === 'string' ? encodeUtf8(input.artifactBytes) : input.artifactBytes;
  const artifactSha256 = sha256Hex(rawBytes);

  let parsed: ParsedMeshArtifact | null = null;
  let parseError: string | null = null;
  try {
    parsed = input.format === 'stl' ? parseStlBytes(input.artifactBytes) : parseThreeMfBytes(rawBytes);
  } catch (err: unknown) {
    parseError = err instanceof Error ? err.message : String(err);
  }

  if (parsed === null) {
    const failCheck: OfflineAccuracyCheck = {
      id: 'VM-3DP-01',
      label: 'Independent Mesh Re-Parse & Watertightness',
      status: 'FAIL',
      measuredSummary: `Failed to parse ${input.format.toUpperCase()} bytes: ${parseError ?? 'unknown error'}`,
      remediation: 'Re-export a valid binary/ASCII STL or millimeter 3MF archive.',
    };
    return {
      schemaVersion: '1.0.0',
      machineClass: preset.machineClass,
      machineProfileId: preset.id,
      machineDisplayName: preset.displayName,
      calibrationProvenance:
        preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
      precisionProfile,
      artifactFormat: input.format,
      overallStatus: 'FAIL',
      maxDimensionalErrorMm: Number.POSITIVE_INFINITY,
      compensationApplied: input.compensationApplied,
      dimensions: [],
      checks: [failCheck],
      artifactSha256,
    };
  }

  const checks: OfflineAccuracyCheck[] = [];

  // VM-3DP-01: Watertightness & unit check (3MF must explicitly declare unit="millimeter")
  const wt = auditMeshWatertightness(parsed.mesh);
  const unitOk = parsed.unit === 'millimeter';
  const wtPass =
    unitOk &&
    wt.isWatertight &&
    wt.openBoundaryEdgeCount === 0 &&
    wt.nonManifoldEdgeCount === 0 &&
    wt.inconsistentWindingEdgeCount === 0 &&
    wt.degenerateTriangleCount === 0 &&
    wt.signedVolumeMm3 > 0;
  checks.push({
    id: 'VM-3DP-01',
    label: 'Watertight 2-Manifold & Unit Integrity',
    status: wtPass ? 'PASS' : 'FAIL',
    measuredValueMm: wt.openBoundaryEdgeCount + wt.nonManifoldEdgeCount,
    toleranceMm: 0,
    measuredSummary: wtPass
      ? `Watertight 2-manifold (${String(wt.triangleCount)} tris, unit="${parsed.unit}", vol=${wt.signedVolumeMm3.toFixed(4)} mm^3, 0 defects).`
      : `Mesh integrity failure: unit="${parsed.unit}", openEdges=${String(wt.openBoundaryEdgeCount)}, nonManifold=${String(wt.nonManifoldEdgeCount)}, winding=${String(wt.inconsistentWindingEdgeCount)}, degen=${String(wt.degenerateTriangleCount)}, vol=${wt.signedVolumeMm3.toFixed(4)}.`,
    remediation: wtPass
      ? undefined
      : 'Repair open boundary edges, non-manifold edges, or incorrect 3MF unit declaration before slicing.',
  });

  // VM-3DP-02: Dimensional & OR-16 scale accuracy
  const compScale: Vec3 = input.compensationApplied?.scale ?? [1, 1, 1];
  const nomSizeX = input.nominalBoundsMm.max[0] - input.nominalBoundsMm.min[0];
  const nomSizeY = input.nominalBoundsMm.max[1] - input.nominalBoundsMm.min[1];
  const nomSizeZ = input.nominalBoundsMm.max[2] - input.nominalBoundsMm.min[2];
  const expX = nomSizeX * compScale[0];
  const expY = nomSizeY * compScale[1];
  const expZ = nomSizeZ * compScale[2];
  const recX = parsed.boundsMax[0] - parsed.boundsMin[0];
  const recY = parsed.boundsMax[1] - parsed.boundsMin[1];
  const recZ = parsed.boundsMax[2] - parsed.boundsMin[2];

  const chordTol = input.chordToleranceMm ?? 0;
  const boundsTol = Math.max(1e-4, 2 * chordTol);
  const errX = Math.abs(recX - expX);
  const errY = Math.abs(recY - expY);
  const errZ = Math.abs(recZ - expZ);
  const maxBoundsErr = Math.max(errX, errY, errZ);

  const dimensions: OfflineDimensionComparison[] = [
    { axis: 'X', nominalCadValue: nomSizeX, expectedOutputValue: expX, reconstructedOutputValue: recX, absoluteError: errX, tolerance: boundsTol, passed: errX <= boundsTol },
    { axis: 'Y', nominalCadValue: nomSizeY, expectedOutputValue: expY, reconstructedOutputValue: recY, absoluteError: errY, tolerance: boundsTol, passed: errY <= boundsTol },
    { axis: 'Z', nominalCadValue: nomSizeZ, expectedOutputValue: expZ, reconstructedOutputValue: recZ, absoluteError: errZ, tolerance: boundsTol, passed: errZ <= boundsTol },
  ];

  let volumePass = true;
  if (input.nominalVolumeMm3 !== undefined && input.nominalVolumeMm3 > 0) {
    const expVol = input.nominalVolumeMm3 * compScale[0] * compScale[1] * compScale[2];
    const volErr = Math.abs(wt.signedVolumeMm3 - expVol);
    const volTol = Math.max(1e-2, expVol * 0.005);
    volumePass = volErr <= volTol;
    dimensions.push({
      axis: 'Volume',
      nominalCadValue: input.nominalVolumeMm3,
      expectedOutputValue: expVol,
      reconstructedOutputValue: wt.signedVolumeMm3,
      absoluteError: volErr,
      tolerance: volTol,
      passed: volumePass,
    });
  }

  const dimPass = maxBoundsErr <= boundsTol && volumePass;
  checks.push({
    id: 'VM-3DP-02',
    label: 'Dimensional Bounds & OR-16 Scale Accuracy',
    status: dimPass ? 'PASS' : 'FAIL',
    measuredValueMm: maxBoundsErr,
    toleranceMm: boundsTol,
    measuredSummary: dimPass
      ? `Reconstructed ${recX.toFixed(4)} x ${recY.toFixed(4)} x ${recZ.toFixed(4)} mm matches expected ${expX.toFixed(4)} x ${expY.toFixed(4)} x ${expZ.toFixed(4)} mm (max err ${maxBoundsErr.toFixed(6)} mm).`
      : `Dimension/scale mismatch: reconstructed ${recX.toFixed(4)} x ${recY.toFixed(4)} x ${recZ.toFixed(4)} mm vs expected ${expX.toFixed(4)} x ${expY.toFixed(4)} x ${expZ.toFixed(4)} mm (max err ${maxBoundsErr.toFixed(4)} mm > ${boundsTol.toFixed(4)} mm).`,
    remediation: dimPass
      ? undefined
      : 'Verify OR-16 material compensation scale (check for missing scale or S^2 double-compensation).',
  });

  // VM-3DP-03: Chordal tessellation resolution vs printer XY pixel / nozzle
  const xyRes = preset.xyResolutionMm ?? 0.05;
  const idealChord = xyRes / 4;
  let chordStatus: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  if (input.chordToleranceMm !== undefined) {
    if (input.chordToleranceMm > xyRes + 1e-9) {
      chordStatus = 'FAIL';
    } else if (input.chordToleranceMm > idealChord + 1e-9) {
      chordStatus = 'WARN';
    }
  }
  checks.push({
    id: 'VM-3DP-03',
    label: 'Chordal Tolerance vs Printer XY Resolution',
    status: chordStatus,
    measuredValueMm: input.chordToleranceMm,
    toleranceMm: idealChord,
    measuredSummary:
      input.chordToleranceMm !== undefined
        ? `Chord tolerance ${input.chordToleranceMm.toFixed(4)} mm vs target <= ${idealChord.toFixed(5)} mm (XY res ${xyRes.toFixed(3)} mm).`
        : `No explicit chord tolerance supplied; printer XY resolution = ${xyRes.toFixed(3)} mm (recommended chord <= ${idealChord.toFixed(5)} mm).`,
    remediation:
      chordStatus === 'PASS'
        ? undefined
        : `Tighten mesh chordal tolerance to <= ${idealChord.toFixed(4)} mm to avoid visible faceting on ${preset.displayName}.`,
  });

  // VM-3DP-04: Printer build envelope & perforated investment casting flask clearance (>= 10 mm radial)
  const [envX, envY, envZ] = preset.envelopeMm;
  const fitsBuild0 = recX <= envX + 1e-6 && recY <= envY + 1e-6 && recZ <= envZ + 1e-6;
  const fitsBuild90 = recY <= envX + 1e-6 && recX <= envY + 1e-6 && recZ <= envZ + 1e-6;
  const fitsBuild = fitsBuild0 || fitsBuild90;

  let flaskPass = true;
  let flaskSummary = '';
  if (input.castingFlaskId !== undefined || input.checkCastingFlaskFit === true) {
    const patternDiamMm = Math.hypot(recX, recY);
    const advisory = evaluateCastingFlaskFit({
      materialGrade: 'castable-resin',
      stockForm: 'casting-blank',
      widthMm: recX,
      depthMm: recY,
      heightMm: recZ,
    });
    if (input.castingFlaskId !== undefined) {
      const targetFlask = advisory.flasks.find((f) => f.id === input.castingFlaskId);
      if (targetFlask === undefined) {
        const known = PERFORATED_INVESTMENT_FLASKS.map((f) => f.id).join(', ');
        flaskPass = false;
        flaskSummary = `Unknown casting flask "${input.castingFlaskId}" (known: ${known}).`;
      } else {
        flaskPass = targetFlask.fits && targetFlask.radialClearanceMm >= 10 - 1e-6;
        flaskSummary = `Flask ${targetFlask.label}: pattern dia=${patternDiamMm.toFixed(2)} mm, radial clearance=${targetFlask.radialClearanceMm.toFixed(2)} mm (>= 10.0 mm), height clearance=${targetFlask.heightClearanceMm.toFixed(2)} mm.`;
      }
    } else {
      const qualifyingFlask = advisory.flasks.find(
        (f) => f.fits && f.radialClearanceMm >= 10 - 1e-6,
      );
      flaskPass = qualifyingFlask !== undefined;
      flaskSummary =
        qualifyingFlask !== undefined
          ? `Fits perforated investment flask ${qualifyingFlask.label} (radial clearance=${qualifyingFlask.radialClearanceMm.toFixed(2)} mm >= 10.0 mm).`
          : `Pattern diameter ${patternDiamMm.toFixed(2)} mm fails mandatory >= 10.0 mm radial investment wall clearance across all stocked perforated flasks (2.5x4, 3x5, 4x6 in).`;
    }
  }

  const envelopePass = fitsBuild && flaskPass;
  checks.push({
    id: 'VM-3DP-04',
    label: 'Build Volume & Investment Flask Clearance',
    status: envelopePass ? 'PASS' : 'FAIL',
    measuredValueMm: Math.max(recX, recY, recZ),
    toleranceMm: Math.max(envX, envY, envZ),
    measuredSummary: [
      fitsBuild
        ? `Fits ${envX} x ${envY} x ${envZ} mm build volume (${fitsBuild0 ? '0 deg' : '90 deg'}).`
        : `Part ${recX.toFixed(2)} x ${recY.toFixed(2)} x ${recZ.toFixed(2)} mm exceeds ${envX} x ${envY} x ${envZ} mm printer build volume.`,
      flaskSummary,
    ]
      .filter((s) => s.length > 0)
      .join(' '),
    remediation: envelopePass
      ? undefined
      : 'Reorient, split into sub-parts, or select a larger printer / perforated investment flask with >= 10 mm wall margin.',
  });

  // VM-3DP-05: Printability DFM (min wall thickness, overhangs, Z-staircase)
  const minWallTarget = preset.minWallMm ?? 0.5;
  const maxOverhangDeg = preset.maxOverhangDeg ?? 45;
  const layerHeightMm = preset.layerHeightMm ?? 0.05;
  const dfm = analyzeMeshPrintability(
    parsed.mesh,
    parsed.boundsMin,
    parsed.boundsMax,
    maxOverhangDeg,
    layerHeightMm,
  );
  const wallFail = dfm.minWallMm < minWallTarget - 1e-4;
  const overhangWarn = dfm.overhangAreaFraction > 0.01;
  const dfmStatus: 'PASS' | 'WARN' | 'FAIL' = wallFail ? 'FAIL' : overhangWarn ? 'WARN' : 'PASS';
  checks.push({
    id: 'VM-3DP-05',
    label: 'Printability DFM (Wall, Overhang & Z-Staircase)',
    status: dfmStatus,
    measuredValueMm: dfm.minWallMm,
    toleranceMm: minWallTarget,
    measuredSummary: `minWall=${dfm.minWallMm.toFixed(3)} mm (min >= ${minWallTarget.toFixed(2)} mm), overhangArea=${(dfm.overhangAreaFraction * 100).toFixed(1)}% (max ${dfm.maxOverhangAngleDeg.toFixed(1)} deg vs ${maxOverhangDeg} deg), maxZStaircase=${dfm.maxStaircaseStepMm.toFixed(4)} mm.`,
    remediation: wallFail
      ? `Thicken thin walls to >= ${minWallTarget.toFixed(2)} mm for ${preset.displayName}.`
      : overhangWarn
        ? `Add supports or reorient faces exceeding ${maxOverhangDeg} deg overhang.`
        : undefined,
  });

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: input.format,
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxBoundsErr,
    compensationApplied: input.compensationApplied,
    dimensions,
    checks,
    artifactSha256,
  };
}
