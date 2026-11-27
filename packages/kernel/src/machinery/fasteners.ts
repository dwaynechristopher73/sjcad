import {
  ISO_METRIC_THREADS,
  type IsoMetricThreadDesignation,
} from '../features/hole-thread-builder.js';
import {
  validateVec3,
  type BRepKernel,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import type { SketchProfileLoop, SketchProfileRegion, SketchProfileSegment } from '../sketch/profile-extractor.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';

/** Supported ISO metric fastener kinds (R8 §3.3, §4.2.3). */
export type FastenerKind =
  | 'iso4017_hex_bolt'
  | 'iso4762_shcs'
  | 'iso4032_hex_nut'
  | 'iso7089_washer';

/** Supported ISO metric fastener designations (`M3`–`M24`). */
export type IsoFastenerDesignation = Exclude<
  IsoMetricThreadDesignation,
  'M1.6' | 'M2' | 'M2.5'
>;

/** Nominal public ISO 4017 / 4762 / 4032 / 7089 envelope dimensions in mm (no licensed tolerance text). */
export interface IsoFastenerEnvelope {
  readonly designation: IsoFastenerDesignation;
  /** ISO 4017 / ISO 4032 wrench across-flats width `s` (mm). */
  readonly hexAcrossFlatsMm: number;
  /** ISO 4017 hex bolt head height `k` (mm). */
  readonly hexBoltHeadHeightMm: number;
  /** ISO 4762 SHCS cylindrical head diameter `d_k` (mm). */
  readonly shcsHeadDiameterMm: number;
  /** ISO 4762 SHCS head height `k` (mm). */
  readonly shcsHeadHeightMm: number;
  /** ISO 4762 SHCS hex socket across-flats `s` (mm). */
  readonly shcsSocketAcrossFlatsMm: number;
  /** ISO 4032 hex nut height `m` (mm). */
  readonly hexNutHeightMm: number;
  /** ISO 7089 washer inner diameter `d_1` (mm). */
  readonly washerIdMm: number;
  /** ISO 7089 washer outer diameter `d_2` (mm). */
  readonly washerOdMm: number;
  /** ISO 7089 washer thickness `h` (mm). */
  readonly washerThicknessMm: number;
}

/**
 * Nominal ISO 4017/4762/4032/7089 metric fastener envelope table (`M3`–`M24`).
 * Nominal public envelope dimensions only (per OWNER-INPUTS.md §4 — zero copyrighted tolerance text).
 */
export const ISO_FASTENER_ENVELOPES: Readonly<
  Record<IsoFastenerDesignation, IsoFastenerEnvelope>
> = Object.freeze({
  M3: Object.freeze({
    designation: 'M3',
    hexAcrossFlatsMm: 5.5,
    hexBoltHeadHeightMm: 2.0,
    shcsHeadDiameterMm: 5.5,
    shcsHeadHeightMm: 3.0,
    shcsSocketAcrossFlatsMm: 2.5,
    hexNutHeightMm: 2.4,
    washerIdMm: 3.2,
    washerOdMm: 7.0,
    washerThicknessMm: 0.5,
  }),
  M4: Object.freeze({
    designation: 'M4',
    hexAcrossFlatsMm: 7.0,
    hexBoltHeadHeightMm: 2.8,
    shcsHeadDiameterMm: 7.0,
    shcsHeadHeightMm: 4.0,
    shcsSocketAcrossFlatsMm: 3.0,
    hexNutHeightMm: 3.2,
    washerIdMm: 4.3,
    washerOdMm: 9.0,
    washerThicknessMm: 0.8,
  }),
  M5: Object.freeze({
    designation: 'M5',
    hexAcrossFlatsMm: 8.0,
    hexBoltHeadHeightMm: 3.5,
    shcsHeadDiameterMm: 8.5,
    shcsHeadHeightMm: 5.0,
    shcsSocketAcrossFlatsMm: 4.0,
    hexNutHeightMm: 4.7,
    washerIdMm: 5.3,
    washerOdMm: 10.0,
    washerThicknessMm: 1.0,
  }),
  M6: Object.freeze({
    designation: 'M6',
    hexAcrossFlatsMm: 10.0,
    hexBoltHeadHeightMm: 4.0,
    shcsHeadDiameterMm: 10.0,
    shcsHeadHeightMm: 6.0,
    shcsSocketAcrossFlatsMm: 5.0,
    hexNutHeightMm: 5.2,
    washerIdMm: 6.4,
    washerOdMm: 12.0,
    washerThicknessMm: 1.6,
  }),
  M8: Object.freeze({
    designation: 'M8',
    hexAcrossFlatsMm: 13.0,
    hexBoltHeadHeightMm: 5.3,
    shcsHeadDiameterMm: 13.0,
    shcsHeadHeightMm: 8.0,
    shcsSocketAcrossFlatsMm: 6.0,
    hexNutHeightMm: 6.8,
    washerIdMm: 8.4,
    washerOdMm: 16.0,
    washerThicknessMm: 1.6,
  }),
  M10: Object.freeze({
    designation: 'M10',
    hexAcrossFlatsMm: 16.0,
    hexBoltHeadHeightMm: 6.4,
    shcsHeadDiameterMm: 16.0,
    shcsHeadHeightMm: 10.0,
    shcsSocketAcrossFlatsMm: 8.0,
    hexNutHeightMm: 8.4,
    washerIdMm: 10.5,
    washerOdMm: 20.0,
    washerThicknessMm: 2.0,
  }),
  M12: Object.freeze({
    designation: 'M12',
    hexAcrossFlatsMm: 18.0,
    hexBoltHeadHeightMm: 7.5,
    shcsHeadDiameterMm: 18.0,
    shcsHeadHeightMm: 12.0,
    shcsSocketAcrossFlatsMm: 10.0,
    hexNutHeightMm: 10.8,
    washerIdMm: 13.0,
    washerOdMm: 24.0,
    washerThicknessMm: 2.5,
  }),
  M14: Object.freeze({
    designation: 'M14',
    hexAcrossFlatsMm: 21.0,
    hexBoltHeadHeightMm: 8.8,
    shcsHeadDiameterMm: 21.0,
    shcsHeadHeightMm: 14.0,
    shcsSocketAcrossFlatsMm: 12.0,
    hexNutHeightMm: 12.8,
    washerIdMm: 15.0,
    washerOdMm: 28.0,
    washerThicknessMm: 2.5,
  }),
  M16: Object.freeze({
    designation: 'M16',
    hexAcrossFlatsMm: 24.0,
    hexBoltHeadHeightMm: 10.0,
    shcsHeadDiameterMm: 24.0,
    shcsHeadHeightMm: 16.0,
    shcsSocketAcrossFlatsMm: 14.0,
    hexNutHeightMm: 14.8,
    washerIdMm: 17.0,
    washerOdMm: 30.0,
    washerThicknessMm: 3.0,
  }),
  M18: Object.freeze({
    designation: 'M18',
    hexAcrossFlatsMm: 27.0,
    hexBoltHeadHeightMm: 11.5,
    shcsHeadDiameterMm: 27.0,
    shcsHeadHeightMm: 18.0,
    shcsSocketAcrossFlatsMm: 14.0,
    hexNutHeightMm: 15.8,
    washerIdMm: 19.0,
    washerOdMm: 34.0,
    washerThicknessMm: 3.0,
  }),
  M20: Object.freeze({
    designation: 'M20',
    hexAcrossFlatsMm: 30.0,
    hexBoltHeadHeightMm: 12.5,
    shcsHeadDiameterMm: 30.0,
    shcsHeadHeightMm: 20.0,
    shcsSocketAcrossFlatsMm: 17.0,
    hexNutHeightMm: 18.0,
    washerIdMm: 21.0,
    washerOdMm: 37.0,
    washerThicknessMm: 3.0,
  }),
  M22: Object.freeze({
    designation: 'M22',
    hexAcrossFlatsMm: 34.0,
    hexBoltHeadHeightMm: 14.0,
    shcsHeadDiameterMm: 33.0,
    shcsHeadHeightMm: 22.0,
    shcsSocketAcrossFlatsMm: 17.0,
    hexNutHeightMm: 19.4,
    washerIdMm: 23.0,
    washerOdMm: 39.0,
    washerThicknessMm: 3.0,
  }),
  M24: Object.freeze({
    designation: 'M24',
    hexAcrossFlatsMm: 36.0,
    hexBoltHeadHeightMm: 15.0,
    shcsHeadDiameterMm: 36.0,
    shcsHeadHeightMm: 24.0,
    shcsSocketAcrossFlatsMm: 19.0,
    hexNutHeightMm: 21.5,
    washerIdMm: 25.0,
    washerOdMm: 44.0,
    washerThicknessMm: 4.0,
  }),
});

/** Parametric specification for generating an ISO metric fastener solid via `BRepKernel`. */
export interface FastenerSpec {
  readonly kind: FastenerKind;
  readonly designation: IsoFastenerDesignation;
  /** Nominal under-head shank length in mm (required for bolts & SHCS). */
  readonly lengthMm?: number | undefined;
  /** Optional partial thread length from shank tip (mm, defaults to full shank). */
  readonly threadLengthMm?: number | undefined;
  /** `'cosmetic'` (default, clean nominal envelope) or `'modeled'` (3D helical groove cut). */
  readonly threadMode?: 'cosmetic' | 'modeled' | undefined;
  /** Bearing-face origin in canonical world mm (head extends along +Z, shank along -Z). */
  readonly origin?: Vec3 | undefined;
}

/** Result of generating an ISO fastener solid with exact cosmetic analytical volume. */
export interface FastenerBuildResult {
  readonly shapeId: ShapeId;
  readonly kind: FastenerKind;
  readonly designation: IsoFastenerDesignation;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly analyticalCosmeticVolumeMm3: number;
}

const SQRT3 = Math.sqrt(3);

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number, received ${String(value)}`);
  }
}

/** Regular hexagon area given across-flats width `s`: `A = (sqrt(3) / 2) * s^2`. */
function hexAreaFromAcrossFlats(acrossFlatsMm: number): number {
  return 0.5 * SQRT3 * acrossFlatsMm * acrossFlatsMm;
}

/** Build a CCW regular hexagon loop centered at `(0, 0)` with flat-to-flat width `acrossFlatsMm`. */
function makeHexLoop(id: string, acrossFlatsMm: number): SketchProfileLoop {
  const rCirc = acrossFlatsMm / SQRT3;
  const verts: Vec2[] = [];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < 6; i += 1) {
    // Vertices at 0, 60, 120, 180, 240, 300 deg so flats lie at y = +/- acrossFlats/2
    const ang = (Math.PI / 3) * i;
    const p: Vec2 = [rCirc * Math.cos(ang), rCirc * Math.sin(ang)];
    verts.push(p);
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  const segments: SketchProfileSegment[] = [];
  for (let i = 0; i < 6; i += 1) {
    segments.push({
      kind: 'line',
      sourceEntityId: `${id}:e${String(i)}`,
      start: verts[i]!,
      end: verts[(i + 1) % 6]!,
    });
  }
  return {
    id,
    segments,
    signedArea: hexAreaFromAcrossFlats(acrossFlatsMm),
    boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
  };
}

function makeCircleLoop(id: string, radius: number, ccw: boolean): SketchProfileLoop {
  return {
    id,
    segments: [{ kind: 'circle', sourceEntityId: `${id}:c`, center: [0, 0], radius, ccw }],
    signedArea: (ccw ? 1 : -1) * Math.PI * radius * radius,
    boundingBox2D: { min: [-radius, -radius], max: [radius, radius] },
  };
}

function xyFrame(origin: Vec3): SketchPlaneFrame {
  return {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
}

/**
 * Generate a parametric ISO metric fastener (`iso4017_hex_bolt`, `iso4762_shcs`,
 * `iso4032_hex_nut`, `iso7089_washer`, `M3`–`M24`) strictly through `BRepKernel` (`P-13 = 0`).
 */
export function buildIsoFastener(
  kernel: BRepKernel,
  spec: FastenerSpec,
  profileId: PrecisionProfileId = 'machining',
): FastenerBuildResult {
  const envelope = ISO_FASTENER_ENVELOPES[spec.designation];
  const thread = ISO_METRIC_THREADS[spec.designation];
  if (envelope === undefined || thread === undefined) {
    throw new RangeError(`Unsupported ISO fastener designation "${String(spec.designation)}"`);
  }

  const origin: Vec3 = spec.origin ?? [0, 0, 0];
  validateVec3('fastener.origin', origin);

  const profile = getPrecisionProfile(profileId);
  const tolMm = profile.brepToleranceMm;
  const fuzzyTol = profile.booleanFuzzyToleranceMm;
  const threadMode = spec.threadMode ?? 'cosmetic';

  const temps: ShapeId[] = [];
  let resultId: ShapeId | undefined;

  try {
    if (spec.kind === 'iso7089_washer') {
      const rOut = 0.5 * envelope.washerOdMm;
      const rIn = 0.5 * envelope.washerIdMm;
      const h = envelope.washerThicknessMm;
      const outerLoop = makeCircleLoop('washer:out', rOut, true);
      const holeLoop = makeCircleLoop('washer:in', rIn, false);
      const region: SketchProfileRegion = {
        id: 'washer:region',
        outerLoop,
        holeLoops: [holeLoop],
        area: outerLoop.signedArea + holeLoop.signedArea,
        depth: 0,
      };
      const face = kernel.createPlanarFaceFromProfile(xyFrame(origin), region, tolMm);
      temps.push(face);
      const solid = kernel.extrudeShape(face, [0, 0, h]);
      temps.push(solid);
      if (!kernel.isValidShape(solid)) {
        throw new Error(`ISO 7089 ${spec.designation} washer produced an invalid solid`);
      }
      resultId = solid;
      return {
        shapeId: resultId,
        kind: spec.kind,
        designation: spec.designation,
        majorDiameterMm: thread.majorDiameterMm,
        pitchMm: thread.pitchMm,
        analyticalCosmeticVolumeMm3: Math.PI * (rOut * rOut - rIn * rIn) * h,
      };
    }

    if (spec.kind === 'iso4032_hex_nut') {
      const s = envelope.hexAcrossFlatsMm;
      const m = envelope.hexNutHeightMm;
      const rTap = 0.5 * thread.tapDrillDiameterMm;
      const outerLoop = makeHexLoop('nut:hex', s);
      const holeLoop = makeCircleLoop('nut:bore', rTap, false);
      const region: SketchProfileRegion = {
        id: 'nut:region',
        outerLoop,
        holeLoops: [holeLoop],
        area: outerLoop.signedArea + holeLoop.signedArea,
        depth: 0,
      };
      const face = kernel.createPlanarFaceFromProfile(xyFrame(origin), region, tolMm);
      temps.push(face);
      let solid = kernel.extrudeShape(face, [0, 0, m]);
      temps.push(solid);

      if (threadMode === 'modeled') {
        const pitch = thread.pitchMm;
        const coverRadiusMm = rTap;
        const rootRadiusMm = 0.5 * thread.majorDiameterMm;
        const radialDepth = rootRadiusMm - coverRadiusMm;
        const rootHalfWidthMm = 0.0625 * pitch;
        const coverHalfWidthMm = Math.min(
          0.45 * pitch,
          Math.max(rootHalfWidthMm + 0.05 * pitch, rootHalfWidthMm + radialDepth / SQRT3),
        );
        const groove = kernel.createThreadGrooveShape(origin, [0, 0, 1], {
          pitchMm: pitch,
          lengthMm: m,
          coverRadiusMm,
          rootRadiusMm,
          coverHalfWidthMm,
          rootHalfWidthMm,
        });
        temps.push(groove);
        const threaded = kernel.booleanCut(solid, [groove], fuzzyTol);
        temps.push(threaded);
        solid = threaded;
      }

      if (!kernel.isValidShape(solid)) {
        throw new Error(`ISO 4032 ${spec.designation} hex nut produced an invalid solid`);
      }
      resultId = solid;
      return {
        shapeId: resultId,
        kind: spec.kind,
        designation: spec.designation,
        majorDiameterMm: thread.majorDiameterMm,
        pitchMm: thread.pitchMm,
        analyticalCosmeticVolumeMm3: (hexAreaFromAcrossFlats(s) - Math.PI * rTap * rTap) * m,
      };
    }

    // Bolts & SHCS require positive shank lengthMm
    const lengthMm = spec.lengthMm;
    if (lengthMm === undefined) {
      throw new RangeError(`${spec.kind} requires a positive lengthMm`);
    }
    assertPositiveFinite(`${spec.kind}.lengthMm`, lengthMm);

    const threadLen = spec.threadLengthMm ?? lengthMm;
    assertPositiveFinite(`${spec.kind}.threadLengthMm`, threadLen);
    if (threadLen > lengthMm + 1e-9) {
      throw new RangeError(
        `${spec.kind}.threadLengthMm (${String(threadLen)}) cannot exceed lengthMm (${String(lengthMm)})`,
      );
    }

    const rShank = 0.5 * thread.majorDiameterMm;
    const shankVol = Math.PI * rShank * rShank * lengthMm;

    // Build head along +Z ([0, headH]) and shank along -Z ([-lengthMm, 0])
    let headId: ShapeId;
    let headVol: number;

    if (spec.kind === 'iso4017_hex_bolt') {
      const s = envelope.hexAcrossFlatsMm;
      const k = envelope.hexBoltHeadHeightMm;
      const hexLoop = makeHexLoop('bolt:hex', s);
      const face = kernel.createPlanarFaceFromProfile(
        xyFrame(origin),
        { id: 'bolt:region', outerLoop: hexLoop, holeLoops: [], area: hexLoop.signedArea, depth: 0 },
        tolMm,
      );
      temps.push(face);
      headId = kernel.extrudeShape(face, [0, 0, k]);
      temps.push(headId);
      headVol = hexAreaFromAcrossFlats(s) * k;
    } else {
      // ISO 4762 SHCS: cylindrical head with hexagonal socket cut into top face
      const rHead = 0.5 * envelope.shcsHeadDiameterMm;
      const k = envelope.shcsHeadHeightMm;
      const sockS = envelope.shcsSocketAcrossFlatsMm;
      const sockDepth = 0.55 * k;
      const cylHead = kernel.createCylinder({
        radius: rHead,
        height: k,
        origin,
      });
      temps.push(cylHead);

      const sockLoop = makeHexLoop('shcs:socket', sockS);
      const sockOrigin: Vec3 = [origin[0], origin[1], origin[2] + k - sockDepth];
      const sockFace = kernel.createPlanarFaceFromProfile(
        xyFrame(sockOrigin),
        { id: 'shcs:sockRegion', outerLoop: sockLoop, holeLoops: [], area: sockLoop.signedArea, depth: 0 },
        tolMm,
      );
      temps.push(sockFace);
      const sockTool = kernel.extrudeShape(sockFace, [0, 0, sockDepth + 0.5]);
      temps.push(sockTool);

      headId = kernel.booleanCut(cylHead, [sockTool], fuzzyTol);
      temps.push(headId);
      headVol = Math.PI * rHead * rHead * k - hexAreaFromAcrossFlats(sockS) * sockDepth;
    }

    // Overlap shank slightly into head by 0.01 mm for clean booleanFuse while keeping exact volume
    const shankRaw = kernel.createCylinder({
      radius: rShank,
      height: lengthMm,
      origin: [origin[0], origin[1], origin[2] - lengthMm],
    });
    temps.push(shankRaw);

    let solid = kernel.booleanFuse(headId, [shankRaw], Math.max(fuzzyTol, 1e-4));
    temps.push(solid);

    if (threadMode === 'modeled') {
      const pitch = thread.pitchMm;
      const effectiveThreadLen = Math.min(threadLen, lengthMm - 0.1 * pitch);
      if (effectiveThreadLen > 0.5 * pitch) {
        const rootRadiusMm = 0.5 * thread.minorDiameterMm;
        const coverRadiusMm = rShank + 0.08 * pitch;
        const radialDepth = coverRadiusMm - rootRadiusMm;
        const rootHalfWidthMm = 0.0625 * pitch;
        const coverHalfWidthMm = Math.min(
          0.45 * pitch,
          Math.max(rootHalfWidthMm + 0.05 * pitch, rootHalfWidthMm + radialDepth / SQRT3),
        );
        const grooveOrigin: Vec3 = [origin[0], origin[1], origin[2] - lengthMm];
        const groove = kernel.createThreadGrooveShape(grooveOrigin, [0, 0, 1], {
          pitchMm: pitch,
          lengthMm: effectiveThreadLen,
          coverRadiusMm,
          rootRadiusMm,
          coverHalfWidthMm,
          rootHalfWidthMm,
        });
        temps.push(groove);
        const threaded = kernel.booleanCut(solid, [groove], fuzzyTol);
        temps.push(threaded);
        solid = threaded;
      }
    }

    if (!kernel.isValidShape(solid)) {
      throw new Error(`${spec.kind} ${spec.designation} produced an invalid solid`);
    }

    resultId = solid;
    return {
      shapeId: resultId,
      kind: spec.kind,
      designation: spec.designation,
      majorDiameterMm: thread.majorDiameterMm,
      pitchMm: thread.pitchMm,
      analyticalCosmeticVolumeMm3: headVol + shankVol,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultId) {
        kernel.releaseShape(id);
      }
    }
  }
}
