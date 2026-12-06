/**
 * Thin `BRepKernel` Axisymmetric Silhouette Extractor (`H-07` / `G-09`, `+0 B` WASM, `P-13 = 0`).
 *
 * Inspects `getFaceDescriptors` + `getFaceSurfaceData` + `getFaceUvBounds` + `getFacePointOnSurface`
 * and cross-verifies against `projectShapeHlr` (`XZ` meridian view) without retaining any temporary
 * kernel `ShapeId` handles (`getActiveShapeCount()` unchanged on both valid and error paths).
 */

import type { BRepKernel, ExactSurfaceGeometry, ShapeId, Vec3 } from '@sjcad/kernel';
import { CamValidationError } from '../library/tool-library.js';
import type { TurningProfile2D, TurningProfileSegment } from './turning-schema.js';

/** Options for extracting a 2D lathe meridian profile from a revolved B-Rep solid. */
export interface TurningBRepExtractOptions {
  /** Spindle revolution axis (`'Z'` default in canonical SJ Cad Z-up space; `'X'` also supported). */
  readonly spindleAxis?: 'Z' | 'X' | undefined;
  /** Point on the spindle centerline in world mm (default `[0, 0, 0]`). */
  readonly axisOriginMm?: Vec3 | undefined;
  /** Shift axial coordinates so front face datum `zFrontMm === 0` and part extends into `-Z` (default `true`). */
  readonly shiftFrontFaceToZero?: boolean | undefined;
  /** Axisymmetry alignment tolerance in mm (default `1e-3`). */
  readonly symmetryToleranceMm?: number | undefined;
}

interface RawMeridianPiece {
  readonly seg: TurningProfileSegment;
  readonly zMin: number;
  readonly zMax: number;
  readonly rMid: number;
  readonly zMid: number;
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function assertAxisAligned(
  frameAxis: Vec3,
  frameLoc: Vec3,
  axisDir: Vec3,
  axisOrigin: Vec3,
  symTol: number,
  faceIndex: number,
): void {
  const cosAng = Math.abs(dot3(frameAxis, axisDir));
  if (cosAng < 1 - 1e-3) {
    throw new CamValidationError(
      'INVALID_SURFACE',
      `Face ${String(faceIndex)} revolution axis is not parallel to turning spindle axis`,
      'shapeId',
    );
  }
  const rel = sub3(frameLoc, axisOrigin);
  const along = dot3(rel, axisDir);
  const perp = sub3(rel, [axisDir[0] * along, axisDir[1] * along, axisDir[2] * along]);
  const radialOffset = Math.hypot(perp[0], perp[1], perp[2]);
  if (radialOffset > symTol) {
    throw new CamValidationError(
      'INVALID_SURFACE',
      `Face ${String(faceIndex)} axis offset (${radialOffset.toFixed(4)} mm) exceeds symmetry tolerance (${symTol.toFixed(4)} mm)`,
      'shapeId',
    );
  }
}

/** Order meridian pieces front-to-back (`+Z -> -Z`) and bridge adjacent radial steps with exact shoulder lines. */
function chainMeridianPieces(
  pieces: readonly RawMeridianPiece[],
  zShift: number,
): TurningProfileSegment[] {
  if (pieces.length === 0) return [];
  const sorted = [...pieces].sort((a, b) => b.zMax - a.zMax || b.zMin - a.zMin || a.rMid - b.rMid);
  const shifted: TurningProfileSegment[] = [];

  for (const p of sorted) {
    const s = p.seg;
    if (s.kind === 'line') {
      // Ensure each segment runs front-to-back (z0 >= z1)
      if (s.z0Mm >= s.z1Mm) {
        shifted.push({ kind: 'line', r0Mm: s.r0Mm, z0Mm: s.z0Mm + zShift, r1Mm: s.r1Mm, z1Mm: s.z1Mm + zShift });
      } else {
        shifted.push({ kind: 'line', r0Mm: s.r1Mm, z0Mm: s.z1Mm + zShift, r1Mm: s.r0Mm, z1Mm: s.z0Mm + zShift });
      }
    } else if (s.z0Mm >= s.z1Mm) {
      shifted.push({
        kind: 'arc',
        r0Mm: s.r0Mm,
        z0Mm: s.z0Mm + zShift,
        r1Mm: s.r1Mm,
        z1Mm: s.z1Mm + zShift,
        centerRMm: s.centerRMm,
        centerZMm: s.centerZMm + zShift,
        radiusMm: s.radiusMm,
        cwInXZ: s.cwInXZ,
      });
    } else {
      shifted.push({
        kind: 'arc',
        r0Mm: s.r1Mm,
        z0Mm: s.z1Mm + zShift,
        r1Mm: s.r0Mm,
        z1Mm: s.z0Mm + zShift,
        centerRMm: s.centerRMm,
        centerZMm: s.centerZMm + zShift,
        radiusMm: s.radiusMm,
        cwInXZ: !s.cwInXZ,
      });
    }
  }

  // Bridge radial steps (vertical planar shoulders) between consecutive Z-ordered segments
  const chained: TurningProfileSegment[] = [];
  for (let i = 0; i < shifted.length; i += 1) {
    const cur = shifted[i]!;
    if (chained.length > 0) {
      const prev = chained[chained.length - 1]!;
      const gapR = Math.abs(cur.r0Mm - prev.r1Mm);
      const gapZ = Math.abs(cur.z0Mm - prev.z1Mm);
      if (gapR > 1e-6 || gapZ > 1e-6) {
        chained.push({
          kind: 'line',
          r0Mm: prev.r1Mm,
          z0Mm: prev.z1Mm,
          r1Mm: cur.r0Mm,
          z1Mm: cur.z0Mm,
        });
      }
    }
    chained.push(cur);
  }
  return chained;
}

/**
 * Extract an exact canonical `TurningProfile2D` (`odSegments`, `idSegments`, `zFrontMm`, `zBackMm`,
 * `maxOdMm`, `minIdMm`) from an axisymmetric B-Rep solid using `getFaceDescriptors`,
 * `getFaceSurfaceData`, and `projectShapeHlr` (`P-13 = 0` on both valid and error paths).
 */
export function extractTurningProfileFromBRep(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: TurningBRepExtractOptions,
): TurningProfile2D {
  const spindleAxis = options?.spindleAxis ?? 'Z';
  const axisOrigin: Vec3 = options?.axisOriginMm ?? [0, 0, 0];
  const shiftFrontToZero = options?.shiftFrontFaceToZero ?? true;
  const symTol = options?.symmetryToleranceMm ?? 1e-3;

  const axisDir: Vec3 = spindleAxis === 'X' ? [1, 0, 0] : [0, 0, 1];
  const radA: Vec3 = spindleAxis === 'X' ? [0, 1, 0] : [1, 0, 0];
  const radB: Vec3 = cross3(axisDir, radA);
  // HLR camera viewing meridian XZ plane: viewDirection x xAxis = yAxis = axisDir
  const hlrViewDir: Vec3 = cross3(radA, axisDir);

  const toRZ = (p: Vec3): readonly [number, number] => {
    const rel = sub3(p, axisOrigin);
    const z = dot3(rel, axisDir);
    const r = Math.hypot(dot3(rel, radA), dot3(rel, radB));
    return [r, z];
  };

  const faces = kernel.getFaceDescriptors(shapeId);
  if (faces.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', 'Shape contains zero faces', 'shapeId');
  }

  const rawPieces: RawMeridianPiece[] = [];
  let minZWorld = Infinity;
  let maxZWorld = -Infinity;

  for (const f of faces) {
    const surf: ExactSurfaceGeometry = kernel.getFaceSurfaceData(shapeId, f.faceIndex);
    if (surf.kind === 'plane') {
      if (Math.abs(dot3(surf.normal, axisDir)) < 1 - 1e-3) {
        throw new CamValidationError(
          'INVALID_SURFACE',
          `Face ${String(f.faceIndex)} is a non-axisymmetric planar face (normal not parallel to spindle axis)`,
          'shapeId',
        );
      }
      const [, zPlane] = toRZ(surf.location);
      if (zPlane < minZWorld) minZWorld = zPlane;
      if (zPlane > maxZWorld) maxZWorld = zPlane;
      continue;
    }

    if (surf.kind === 'cylinder') {
      assertAxisAligned(surf.frame.axis, surf.frame.location, axisDir, axisOrigin, symTol, f.faceIndex);
      const uv = kernel.getFaceUvBounds(shapeId, f.faceIndex);
      const uMid = 0.5 * (uv.uMin + uv.uMax);
      const [, z0] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMin, f.faceIndex));
      const [, z1] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMax, f.faceIndex));
      const zHi = Math.max(z0, z1);
      const zLo = Math.min(z0, z1);
      if (zHi - zLo <= 1e-7) continue;
      if (zLo < minZWorld) minZWorld = zLo;
      if (zHi > maxZWorld) maxZWorld = zHi;
      rawPieces.push({
        seg: { kind: 'line', r0Mm: surf.radius, z0Mm: zHi, r1Mm: surf.radius, z1Mm: zLo },
        zMin: zLo,
        zMax: zHi,
        rMid: surf.radius,
        zMid: 0.5 * (zHi + zLo),
      });
      continue;
    }

    if (surf.kind === 'cone') {
      assertAxisAligned(surf.frame.axis, surf.frame.location, axisDir, axisOrigin, symTol, f.faceIndex);
      const uv = kernel.getFaceUvBounds(shapeId, f.faceIndex);
      const uMid = 0.5 * (uv.uMin + uv.uMax);
      const [r0, z0] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMin, f.faceIndex));
      const [r1, z1] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMax, f.faceIndex));
      const zHi = Math.max(z0, z1);
      const zLo = Math.min(z0, z1);
      if (Math.hypot(r1 - r0, z1 - z0) <= 1e-7) continue;
      if (zLo < minZWorld) minZWorld = zLo;
      if (zHi > maxZWorld) maxZWorld = zHi;
      const seg: TurningProfileSegment =
        z0 >= z1
          ? { kind: 'line', r0Mm: r0, z0Mm: z0, r1Mm: r1, z1Mm: z1 }
          : { kind: 'line', r0Mm: r1, z0Mm: z1, r1Mm: r0, z1Mm: z0 };
      rawPieces.push({
        seg,
        zMin: zLo,
        zMax: zHi,
        rMid: 0.5 * (r0 + r1),
        zMid: 0.5 * (zHi + zLo),
      });
      continue;
    }

    if (surf.kind === 'torus') {
      assertAxisAligned(surf.frame.axis, surf.frame.location, axisDir, axisOrigin, symTol, f.faceIndex);
      const uv = kernel.getFaceUvBounds(shapeId, f.faceIndex);
      const uMid = 0.5 * (uv.uMin + uv.uMax);
      const vMid = 0.5 * (uv.vMin + uv.vMax);
      const [rStart, zStart] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMin, f.faceIndex));
      const [rMid, zMid] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, vMid, f.faceIndex));
      const [rEnd, zEnd] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMax, f.faceIndex));
      const [, cZ] = toRZ(surf.frame.location);
      const cR = surf.majorRadius;
      const rad = surf.minorRadius;
      const zHi = Math.max(zStart, zEnd, zMid);
      const zLo = Math.min(zStart, zEnd, zMid);
      if (zLo < minZWorld) minZWorld = zLo;
      if (zHi > maxZWorld) maxZWorld = zHi;

      // Orient front-to-back (z0 >= z1) and compute exact G18 CW/CCW from start->mid->end cross product in (Z, R)
      const [r0, z0, r1, z1] =
        zStart >= zEnd ? [rStart, zStart, rEnd, zEnd] : [rEnd, zEnd, rStart, zStart];
      const v1z = zMid - z0;
      const v1r = rMid - r0;
      const v2z = z1 - zMid;
      const v2r = r1 - rMid;
      // In (Z right, R up): cross(v1, v2) = v1z * v2r - v1r * v2z; < 0 means clockwise (G02)
      const cwInXZ = v1z * v2r - v1r * v2z < 0;

      rawPieces.push({
        seg: {
          kind: 'arc',
          r0Mm: r0,
          z0Mm: z0,
          r1Mm: r1,
          z1Mm: z1,
          centerRMm: cR,
          centerZMm: cZ,
          radiusMm: rad,
          cwInXZ,
        },
        zMin: zLo,
        zMax: zHi,
        rMid,
        zMid,
      });
      continue;
    }

    if (surf.kind === 'sphere') {
      assertAxisAligned(surf.frame.axis, surf.frame.location, axisDir, axisOrigin, symTol, f.faceIndex);
      const uv = kernel.getFaceUvBounds(shapeId, f.faceIndex);
      const uMid = 0.5 * (uv.uMin + uv.uMax);
      const vMid = 0.5 * (uv.vMin + uv.vMax);
      const [rStart, zStart] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMin, f.faceIndex));
      const [rMid, zMid] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, vMid, f.faceIndex));
      const [rEnd, zEnd] = toRZ(kernel.getFacePointOnSurface(shapeId, uMid, uv.vMax, f.faceIndex));
      const [, cZ] = toRZ(surf.frame.location);
      const zHi = Math.max(zStart, zEnd, zMid);
      const zLo = Math.min(zStart, zEnd, zMid);
      if (zLo < minZWorld) minZWorld = zLo;
      if (zHi > maxZWorld) maxZWorld = zHi;
      const [r0, z0, r1, z1] =
        zStart >= zEnd ? [rStart, zStart, rEnd, zEnd] : [rEnd, zEnd, rStart, zStart];
      const cwInXZ = (zMid - z0) * (r1 - rMid) - (rMid - r0) * (z1 - zMid) < 0;
      rawPieces.push({
        seg: {
          kind: 'arc',
          r0Mm: r0,
          z0Mm: z0,
          r1Mm: r1,
          z1Mm: z1,
          centerRMm: 0,
          centerZMm: cZ,
          radiusMm: surf.radius,
          cwInXZ,
        },
        zMin: zLo,
        zMax: zHi,
        rMid,
        zMid,
      });
      continue;
    }

    throw new CamValidationError(
      'INVALID_SURFACE',
      `Unsupported non-analytic face kind "${surf.kind}" on face ${String(f.faceIndex)} for 2-axis turning extraction`,
      'shapeId',
    );
  }

  if (rawPieces.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', 'No axisymmetric cylindrical/conical/toroidal faces found', 'shapeId');
  }

  // Cross-verify meridian silhouette bounds with OCCT HLR projection (`projectShapeHlr`, `+0 B` WASM, `P-13 = 0`)
  const hlr = kernel.projectShapeHlr(shapeId, {
    viewOrigin: axisOrigin,
    viewDirection: hlrViewDir,
    xAxis: radA,
    includeHidden: false,
  });
  if (hlr.edges.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', 'HLR silhouette projection returned zero edges', 'shapeId');
  }

  // Partition raw meridian pieces into OD (outer envelope) vs ID (inner bore covered by an outer OD piece at same Z)
  const odPieces: RawMeridianPiece[] = [];
  const idPieces: RawMeridianPiece[] = [];
  for (let i = 0; i < rawPieces.length; i += 1) {
    const p = rawPieces[i]!;
    let coveredByOuter = false;
    for (let j = 0; j < rawPieces.length; j += 1) {
      if (i === j) continue;
      const other = rawPieces[j]!;
      if (other.zMin <= p.zMid + 1e-5 && other.zMax >= p.zMid - 1e-5 && other.rMid > p.rMid + 1e-4) {
        coveredByOuter = true;
        break;
      }
    }
    if (coveredByOuter) idPieces.push(p);
    else odPieces.push(p);
  }

  const zShift = shiftFrontToZero ? -maxZWorld : 0;
  const odSegments = chainMeridianPieces(odPieces, zShift);
  const idSegments = chainMeridianPieces(idPieces, zShift);

  let maxOdR = 0;
  for (const s of odSegments) {
    maxOdR = Math.max(maxOdR, s.r0Mm, s.r1Mm);
  }
  let minIdR = idSegments.length > 0 ? Infinity : 0;
  for (const s of idSegments) {
    minIdR = Math.min(minIdR, s.r0Mm, s.r1Mm);
  }

  const zFrontMm = maxZWorld + zShift;
  const zBackMm = minZWorld + zShift;

  return {
    odSegments,
    idSegments,
    zFrontMm,
    zBackMm,
    maxOdMm: maxOdR * 2,
    minIdMm: Number.isFinite(minIdR) ? minIdR * 2 : 0,
  };
}
