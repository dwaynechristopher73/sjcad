import {
  validateVec3,
  type BRepKernel,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import type { SketchProfileLoop, SketchProfileSegment } from '../sketch/profile-extractor.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';

/** Standard ISO 15 deep-groove ball bearing dimension series. */
export type BearingSeries = '6000' | '6200' | '6300';

/** Nominal ISO 15 boundary dimensions in canonical millimeters (public envelopes only). */
export interface DeepGrooveBearingEntry {
  readonly designation: string;
  readonly series: BearingSeries;
  readonly boreDiameterMm: number;
  readonly outerDiameterMm: number;
  readonly widthMm: number;
  readonly ballCount: number;
}

/**
 * ISO 15 nominal boundary dimensions for common deep-groove ball bearings
 * (`608`, `6000`–`6005`, `6200`–`6206`, `6300`–`6305`, R8 §4.2.3).
 * Nominal envelope parameters only (no licensed tolerance-grade tables per OWNER-INPUTS.md §4).
 */
export const ISO_DEEP_GROOVE_BEARINGS: Readonly<Record<string, DeepGrooveBearingEntry>> =
  Object.freeze({
    '608': Object.freeze({ designation: '608', series: '6000', boreDiameterMm: 8, outerDiameterMm: 22, widthMm: 7, ballCount: 7 }),
    '6000': Object.freeze({ designation: '6000', series: '6000', boreDiameterMm: 10, outerDiameterMm: 26, widthMm: 8, ballCount: 7 }),
    '6001': Object.freeze({ designation: '6001', series: '6000', boreDiameterMm: 12, outerDiameterMm: 28, widthMm: 8, ballCount: 8 }),
    '6002': Object.freeze({ designation: '6002', series: '6000', boreDiameterMm: 15, outerDiameterMm: 32, widthMm: 9, ballCount: 9 }),
    '6003': Object.freeze({ designation: '6003', series: '6000', boreDiameterMm: 17, outerDiameterMm: 35, widthMm: 10, ballCount: 10 }),
    '6004': Object.freeze({ designation: '6004', series: '6000', boreDiameterMm: 20, outerDiameterMm: 42, widthMm: 12, ballCount: 9 }),
    '6005': Object.freeze({ designation: '6005', series: '6000', boreDiameterMm: 25, outerDiameterMm: 47, widthMm: 12, ballCount: 10 }),

    '6200': Object.freeze({ designation: '6200', series: '6200', boreDiameterMm: 10, outerDiameterMm: 30, widthMm: 9, ballCount: 7 }),
    '6201': Object.freeze({ designation: '6201', series: '6200', boreDiameterMm: 12, outerDiameterMm: 32, widthMm: 10, ballCount: 7 }),
    '6202': Object.freeze({ designation: '6202', series: '6200', boreDiameterMm: 15, outerDiameterMm: 35, widthMm: 11, ballCount: 8 }),
    '6203': Object.freeze({ designation: '6203', series: '6200', boreDiameterMm: 17, outerDiameterMm: 40, widthMm: 12, ballCount: 8 }),
    '6204': Object.freeze({ designation: '6204', series: '6200', boreDiameterMm: 20, outerDiameterMm: 47, widthMm: 14, ballCount: 8 }),
    '6205': Object.freeze({ designation: '6205', series: '6200', boreDiameterMm: 25, outerDiameterMm: 52, widthMm: 15, ballCount: 9 }),
    '6206': Object.freeze({ designation: '6206', series: '6200', boreDiameterMm: 30, outerDiameterMm: 62, widthMm: 16, ballCount: 9 }),

    '6300': Object.freeze({ designation: '6300', series: '6300', boreDiameterMm: 10, outerDiameterMm: 35, widthMm: 11, ballCount: 6 }),
    '6301': Object.freeze({ designation: '6301', series: '6300', boreDiameterMm: 12, outerDiameterMm: 37, widthMm: 12, ballCount: 7 }),
    '6302': Object.freeze({ designation: '6302', series: '6300', boreDiameterMm: 15, outerDiameterMm: 42, widthMm: 13, ballCount: 7 }),
    '6303': Object.freeze({ designation: '6303', series: '6300', boreDiameterMm: 17, outerDiameterMm: 47, widthMm: 14, ballCount: 7 }),
    '6304': Object.freeze({ designation: '6304', series: '6300', boreDiameterMm: 20, outerDiameterMm: 52, widthMm: 15, ballCount: 7 }),
    '6305': Object.freeze({ designation: '6305', series: '6300', boreDiameterMm: 25, outerDiameterMm: 62, widthMm: 17, ballCount: 7 }),
  });

/** Specification for generating an ISO 15 deep-groove ball bearing solid via `BRepKernel`. */
export interface DeepGrooveBearingSpec {
  /** Standard designation such as '608', '6000'..'6005', '6200'..'6206', '6300'..'6305' (or custom). */
  readonly designation: string;
  /** Optional custom bore diameter override (mm). */
  readonly boreDiameterMm?: number | undefined;
  /** Optional custom outer diameter override (mm). */
  readonly outerDiameterMm?: number | undefined;
  /** Optional custom axial width override (mm). */
  readonly widthMm?: number | undefined;
  /** `'simplified_rings'` (default, single manifold revolved solid) or `'with_balls'` (compound with rolling elements). */
  readonly detailLevel?: 'simplified_rings' | 'with_balls' | undefined;
  /** Bearing axis base center in world mm (bearing occupies z in [origin.z, origin.z + widthMm]). */
  readonly origin?: Vec3 | undefined;
}

/** Resolved bearing geometry metadata paired with caller-owned `ShapeId`. */
export interface DeepGrooveBearingBuildResult {
  readonly shapeId: ShapeId;
  readonly designation: string;
  readonly boreDiameterMm: number;
  readonly outerDiameterMm: number;
  readonly widthMm: number;
  readonly analyticalVolumeMm3: number;
}

const TWO_PI = 2 * Math.PI;

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number, received ${String(value)}`);
  }
}

function signedArea2D(pts: readonly Vec2[]): number {
  let a = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const p0 = pts[i]!;
    const p1 = pts[(i + 1) % pts.length]!;
    a += p0[0] * p1[1] - p1[0] * p0[1];
  }
  return 0.5 * a;
}

/** Exact volume of revolution around Z axis (u = radial distance >= 0, v = axial Z) via Pappus/Green theorem. */
function revolvedPolygonVolumeMm3(ccwPoints: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < ccwPoints.length; i += 1) {
    const [r0, z0] = ccwPoints[i]!;
    const [r1, z1] = ccwPoints[(i + 1) % ccwPoints.length]!;
    // Green's theorem: 2*pi * integral(r dr dz) = (pi / 3) * sum((r0^2 + r0*r1 + r1^2) * (z1 - z0))
    sum += (r0 * r0 + r0 * r1 + r1 * r1) * (z1 - z0);
  }
  return Math.abs((Math.PI / 3) * sum);
}

function makeRevolveFace(
  kernel: BRepKernel,
  id: string,
  origin: Vec3,
  polygonRZ: readonly Vec2[],
  tolMm: number,
): ShapeId {
  const pts = [...polygonRZ];
  if (signedArea2D(pts) < 0) {
    pts.reverse();
  }
  let minU = Number.POSITIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  let maxU = Number.NEGATIVE_INFINITY;
  let maxV = Number.NEGATIVE_INFINITY;
  const segments: SketchProfileSegment[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const start = pts[i]!;
    const end = pts[(i + 1) % pts.length]!;
    if (start[0] < minU) minU = start[0];
    if (start[1] < minV) minV = start[1];
    if (start[0] > maxU) maxU = start[0];
    if (start[1] > maxV) maxV = start[1];
    segments.push({ kind: 'line', sourceEntityId: `${id}:e${String(i)}`, start, end });
  }
  const outerLoop: SketchProfileLoop = {
    id: `${id}:loop`,
    segments,
    signedArea: signedArea2D(pts),
    boundingBox2D: { min: [minU, minV], max: [maxU, maxV] },
  };
  const xzFrame: SketchPlaneFrame = {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 0, 1],
    normal: [0, -1, 0],
  };
  return kernel.createPlanarFaceFromProfile(
    xzFrame,
    { id: `${id}:region`, outerLoop, holeLoops: [], area: outerLoop.signedArea, depth: 0 },
    tolMm,
  );
}

/**
 * Generate a parametric ISO 15 deep-groove ball bearing solid (`608`, `6000`–`6305`, or custom)
 * strictly through `BRepKernel` (`revolveShape`, `createSphere`, `makeCompound`), leaking `0` handles (`P-13 = 0`).
 */
export function buildDeepGrooveBearing(
  kernel: BRepKernel,
  spec: DeepGrooveBearingSpec,
  profileId: PrecisionProfileId = 'machining',
): DeepGrooveBearingBuildResult {
  const entry = ISO_DEEP_GROOVE_BEARINGS[spec.designation];
  const boreDiameterMm = spec.boreDiameterMm ?? entry?.boreDiameterMm;
  const outerDiameterMm = spec.outerDiameterMm ?? entry?.outerDiameterMm;
  const widthMm = spec.widthMm ?? entry?.widthMm;
  const ballCount = entry?.ballCount ?? 8;

  if (boreDiameterMm === undefined || outerDiameterMm === undefined || widthMm === undefined) {
    throw new RangeError(
      `Unknown ISO 15 bearing designation "${spec.designation}" without explicit boreDiameterMm/outerDiameterMm/widthMm`,
    );
  }
  assertPositiveFinite('bearing.boreDiameterMm', boreDiameterMm);
  assertPositiveFinite('bearing.outerDiameterMm', outerDiameterMm);
  assertPositiveFinite('bearing.widthMm', widthMm);
  if (outerDiameterMm <= boreDiameterMm + 1e-3) {
    throw new RangeError(
      `bearing.outerDiameterMm (${String(outerDiameterMm)}) must exceed boreDiameterMm (${String(boreDiameterMm)})`,
    );
  }

  const origin: Vec3 = spec.origin ?? [0, 0, 0];
  validateVec3('bearing.origin', origin);

  const profile = getPrecisionProfile(profileId);
  const tolMm = profile.brepToleranceMm;
  const detail = spec.detailLevel ?? 'simplified_rings';

  const rIn = 0.5 * boreDiameterMm;
  const rOut = 0.5 * outerDiameterMm;
  const radialSpan = rOut - rIn;
  const B = widthMm;

  // Nominal shoulder chamfer c ~ min(0.06 * radialSpan, 0.08 * B, 1.0 mm)
  const c = Math.min(0.06 * radialSpan, 0.08 * B, 1.0);
  const rPitch = 0.5 * (rIn + rOut);

  const temps: ShapeId[] = [];
  let resultId: ShapeId | undefined;

  try {
    if (detail === 'simplified_rings') {
      // Single manifold revolved ring envelope with recessed axial shield faces & corner chamfers
      const shieldRecess = Math.min(0.14 * B, 0.8);
      const rInnerLand = rIn + 0.28 * radialSpan;
      const rOuterLand = rOut - 0.28 * radialSpan;

      const section: readonly Vec2[] = [
        [rIn + c, 0],
        [rInnerLand, 0],
        [rInnerLand, shieldRecess],
        [rOuterLand, shieldRecess],
        [rOuterLand, 0],
        [rOut - c, 0],
        [rOut, c],
        [rOut, B - c],
        [rOut - c, B],
        [rOuterLand, B],
        [rOuterLand, B - shieldRecess],
        [rInnerLand, B - shieldRecess],
        [rInnerLand, B],
        [rIn + c, B],
        [rIn, B - c],
        [rIn, c],
      ];

      const faceId = makeRevolveFace(kernel, `bearing:${spec.designation}`, origin, section, tolMm);
      temps.push(faceId);
      const solidId = kernel.revolveShape(faceId, origin, [0, 0, 1], TWO_PI);
      temps.push(solidId);

      if (!kernel.isValidShape(solidId)) {
        throw new Error(`Bearing "${spec.designation}" revolution produced an invalid B-Rep solid`);
      }

      resultId = solidId;
      return {
        shapeId: resultId,
        designation: spec.designation,
        boreDiameterMm,
        outerDiameterMm,
        widthMm,
        analyticalVolumeMm3: revolvedPolygonVolumeMm3(section),
      };
    }

    // Detailed mode: separate inner ring + outer ring + rolling ball array in a compound
    const rInnerOuter = rIn + 0.26 * radialSpan;
    const rOuterInner = rOut - 0.26 * radialSpan;
    const ballRadius = Math.min(0.22 * radialSpan, 0.32 * B);

    const innerSec: readonly Vec2[] = [
      [rIn + c, 0],
      [rInnerOuter, 0],
      [rInnerOuter, B],
      [rIn + c, B],
      [rIn, B - c],
      [rIn, c],
    ];
    const outerSec: readonly Vec2[] = [
      [rOuterInner, 0],
      [rOut - c, 0],
      [rOut, c],
      [rOut, B - c],
      [rOut - c, B],
      [rOuterInner, B],
    ];

    const innerFace = makeRevolveFace(kernel, `bearing:${spec.designation}:in`, origin, innerSec, tolMm);
    temps.push(innerFace);
    const innerRing = kernel.revolveShape(innerFace, origin, [0, 0, 1], TWO_PI);
    temps.push(innerRing);

    const outerFace = makeRevolveFace(kernel, `bearing:${spec.designation}:out`, origin, outerSec, tolMm);
    temps.push(outerFace);
    const outerRing = kernel.revolveShape(outerFace, origin, [0, 0, 1], TWO_PI);
    temps.push(outerRing);

    const members: ShapeId[] = [innerRing, outerRing];
    for (let i = 0; i < ballCount; i += 1) {
      const ang = (TWO_PI * i) / ballCount;
      const ball = kernel.createSphere({
        radius: ballRadius,
        origin: [
          origin[0] + rPitch * Math.cos(ang),
          origin[1] + rPitch * Math.sin(ang),
          origin[2] + 0.5 * B,
        ],
      });
      temps.push(ball);
      members.push(ball);
    }

    const compoundId = kernel.makeCompound(members);
    temps.push(compoundId);
    if (!kernel.isValidShape(compoundId)) {
      throw new Error(`Bearing "${spec.designation}" (with_balls) produced an invalid compound`);
    }

    const exactVol =
      revolvedPolygonVolumeMm3(innerSec) +
      revolvedPolygonVolumeMm3(outerSec) +
      ballCount * ((4 / 3) * Math.PI * ballRadius * ballRadius * ballRadius);

    resultId = compoundId;
    return {
      shapeId: resultId,
      designation: spec.designation,
      boreDiameterMm,
      outerDiameterMm,
      widthMm,
      analyticalVolumeMm3: exactVol,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultId) {
        kernel.releaseShape(id);
      }
    }
  }
}
