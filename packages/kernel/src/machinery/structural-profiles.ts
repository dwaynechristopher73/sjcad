import {
  validateVec3,
  type BRepKernel,
  type ShapeId,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import type { SketchProfileLoop, SketchProfileRegion, SketchProfileSegment } from '../sketch/profile-extractor.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';

/** Metric T-slot aluminum extrusion series compatible with MG-5 Voron frames. */
export type TSlotSeries = '2020' | '2040' | '4040';

/** Structural profile generator specs extruded along +Z by `lengthMm` (R8 §3.3, §4.2.3). */
export type StructuralProfileSpec =
  | {
      readonly kind: 'l_angle';
      readonly legAMm: number;
      readonly legBMm: number;
      readonly thicknessMm: number;
      readonly rootFilletMm?: number | undefined;
      readonly lengthMm: number;
      readonly origin?: Vec3 | undefined;
    }
  | {
      readonly kind: 'c_channel';
      readonly webHeightMm: number;
      readonly flangeWidthMm: number;
      readonly webThicknessMm: number;
      readonly flangeThicknessMm: number;
      readonly lengthMm: number;
      readonly origin?: Vec3 | undefined;
    }
  | {
      readonly kind: 'rect_tube';
      readonly widthMm: number;
      readonly heightMm: number;
      readonly wallThicknessMm: number;
      readonly outerCornerRadiusMm?: number | undefined;
      readonly lengthMm: number;
      readonly origin?: Vec3 | undefined;
    }
  | {
      readonly kind: 't_slot';
      readonly series: TSlotSeries;
      readonly lengthMm: number;
      readonly origin?: Vec3 | undefined;
    };

/** Structural profile build result with exact analytical cross-sectional area & volume. */
export interface StructuralProfileBuildResult {
  readonly shapeId: ShapeId;
  readonly kind: StructuralProfileSpec['kind'];
  readonly crossSectionAreaMm2: number;
  readonly analyticalVolumeMm3: number;
}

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

function makePolygonLoop(id: string, vertices: readonly Vec2[], expectCcw: boolean): SketchProfileLoop {
  const pts = [...vertices];
  const area = signedArea2D(pts);
  if ((expectCcw && area < 0) || (!expectCcw && area > 0)) {
    pts.reverse();
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const segments: SketchProfileSegment[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const start = pts[i]!;
    const end = pts[(i + 1) % pts.length]!;
    if (start[0] < minX) minX = start[0];
    if (start[1] < minY) minY = start[1];
    if (start[0] > maxX) maxX = start[0];
    if (start[1] > maxY) maxY = start[1];
    segments.push({ kind: 'line', sourceEntityId: `${id}:e${String(i)}`, start, end });
  }
  return {
    id,
    segments,
    signedArea: signedArea2D(pts),
    boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
  };
}

function makeCircleHoleLoop(id: string, center: Vec2, radius: number): SketchProfileLoop {
  return {
    id,
    segments: [{ kind: 'circle', sourceEntityId: `${id}:c`, center, radius, ccw: false }],
    signedArea: -Math.PI * radius * radius,
    boundingBox2D: {
      min: [center[0] - radius, center[1] - radius],
      max: [center[0] + radius, center[1] + radius],
    },
  };
}

/** Build a CCW rounded-rectangle loop centered at `(0, 0)` with exact circular corner arcs. */
function makeRoundedRectLoop(
  id: string,
  width: number,
  height: number,
  radius: number,
  expectCcw: boolean,
): SketchProfileLoop {
  const hw = 0.5 * width;
  const hh = 0.5 * height;
  if (radius <= 1e-6) {
    return makePolygonLoop(
      id,
      [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh],
      ],
      expectCcw,
    );
  }
  const r = Math.min(radius, hw - 1e-4, hh - 1e-4);
  const corners: readonly { readonly c: Vec2; readonly a0: number }[] = [
    { c: [hw - r, -hh + r], a0: -0.5 * Math.PI },
    { c: [hw - r, hh - r], a0: 0 },
    { c: [-hw + r, hh - r], a0: 0.5 * Math.PI },
    { c: [-hw + r, -hh + r], a0: Math.PI },
  ];

  // Build CCW segments (4 lines + 4 quarter-circle arcs)
  const ccwSegs: SketchProfileSegment[] = [];
  const lineStarts: readonly [Vec2, Vec2][] = [
    [[-hw + r, -hh], [hw - r, -hh]],
    [[hw, -hh + r], [hw, hh - r]],
    [[hw - r, hh], [-hw + r, hh]],
    [[-hw, hh - r], [-hw, -hh + r]],
  ];

  for (let i = 0; i < 4; i += 1) {
    const [ls, le] = lineStarts[i]!;
    if (Math.hypot(le[0] - ls[0], le[1] - ls[1]) > 1e-7) {
      ccwSegs.push({ kind: 'line', sourceEntityId: `${id}:l${String(i)}`, start: ls, end: le });
    }
    const corner = corners[i]!;
    const aStart = corner.a0;
    const aMid = aStart + 0.25 * Math.PI;
    const aEnd = aStart + 0.5 * Math.PI;
    ccwSegs.push({
      kind: 'arc',
      sourceEntityId: `${id}:a${String(i)}`,
      center: corner.c,
      radius: r,
      start: [corner.c[0] + r * Math.cos(aStart), corner.c[1] + r * Math.sin(aStart)],
      mid: [corner.c[0] + r * Math.cos(aMid), corner.c[1] + r * Math.sin(aMid)],
      end: [corner.c[0] + r * Math.cos(aEnd), corner.c[1] + r * Math.sin(aEnd)],
      startAngle: aStart,
      sweepAngle: 0.5 * Math.PI,
    });
  }

  const ccwArea = width * height - (4 - Math.PI) * r * r;
  if (expectCcw) {
    return {
      id,
      segments: ccwSegs,
      signedArea: ccwArea,
      boundingBox2D: { min: [-hw, -hh], max: [hw, hh] },
    };
  }

  // Reverse into CW hole loop
  const cwSegs: SketchProfileSegment[] = [];
  for (let i = ccwSegs.length - 1; i >= 0; i -= 1) {
    const s = ccwSegs[i]!;
    if (s.kind === 'line') {
      cwSegs.push({ kind: 'line', sourceEntityId: s.sourceEntityId, start: s.end, end: s.start });
    } else if (s.kind === 'arc') {
      cwSegs.push({
        kind: 'arc',
        sourceEntityId: s.sourceEntityId,
        center: s.center,
        radius: s.radius,
        start: s.end,
        mid: s.mid,
        end: s.start,
        startAngle: s.startAngle + s.sweepAngle,
        sweepAngle: -s.sweepAngle,
      });
    }
  }
  return {
    id,
    segments: cwSegs,
    signedArea: -ccwArea,
    boundingBox2D: { min: [-hw, -hh], max: [hw, hh] },
  };
}

/**
 * Build a canonical metric 20 mm-grid T-slot aluminum extrusion profile centered at `(0, 0)`:
 * - `2020`: `20 × 20 mm`, 1 slot per face (`6 mm` mouth, `11 mm` undercut cavity, `Ø5 mm` center bore)
 * - `2040`: `20 × 40 mm`, 1 slot on short faces, 2 slots on long faces, `2 × Ø5 mm` bores
 * - `4040`: `40 × 40 mm`, 2 slots per face (`8 mm` mouth, `14 mm` undercut cavity, `Ø10 mm` center bore)
 */
function buildTSlotProfileRegion(series: TSlotSeries): SketchProfileRegion {
  const width = series === '4040' ? 40 : 20;
  const height = series === '2020' ? 20 : 40;
  const hw = 0.5 * width;
  const hh = 0.5 * height;

  // T-slot cavity parameters (canonical metric 20-series 6 mm slot & 40-series 8 mm slot proportions)
  const mouthHalf = series === '4040' ? 4.0 : 3.0;
  const lipDepth = series === '4040' ? 2.5 : 1.8;
  const cavityHalf = series === '4040' ? 7.5 : 4.5;
  const cavityDepth = series === '4040' ? 7.5 : 4.5;

  // Emit notched side polyline moving along tangent `tHat` with inward normal `nIn`
  const addNotchedSide = (
    pts: Vec2[],
    start: Vec2,
    end: Vec2,
    slotCentersFrac: readonly number[],
  ): void => {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const span = Math.hypot(dx, dy);
    const tx = dx / span;
    const ty = dy / span;
    // For CCW boundary, inward normal is (-ty, tx)
    const nx = -ty;
    const ny = tx;

    const ptAt = (s: number, d: number): Vec2 => [
      start[0] + s * tx + d * nx,
      start[1] + s * ty + d * ny,
    ];

    pts.push(start);
    for (const frac of slotCentersFrac) {
      const sc = frac * span;
      pts.push(ptAt(sc - mouthHalf, 0));
      pts.push(ptAt(sc - mouthHalf, lipDepth));
      pts.push(ptAt(sc - cavityHalf, lipDepth));
      pts.push(ptAt(sc - cavityHalf, cavityDepth));
      pts.push(ptAt(sc + cavityHalf, cavityDepth));
      pts.push(ptAt(sc + cavityHalf, lipDepth));
      pts.push(ptAt(sc + mouthHalf, lipDepth));
      pts.push(ptAt(sc + mouthHalf, 0));
    }
  };

  const xSlots = [0.5];
  const ySlots = series === '2040' ? [0.25, 0.75] : [0.5];

  const verts: Vec2[] = [];
  addNotchedSide(verts, [-hw, -hh], [hw, -hh], xSlots);
  addNotchedSide(verts, [hw, -hh], [hw, hh], ySlots);
  addNotchedSide(verts, [hw, hh], [-hw, hh], xSlots);
  addNotchedSide(verts, [-hw, hh], [-hw, -hh], ySlots);

  const outerLoop = makePolygonLoop(`tslot:${series}:outer`, verts, true);
  const holeLoops: SketchProfileLoop[] = [];
  if (series === '2020') {
    holeLoops.push(makeCircleHoleLoop('tslot:2020:bore', [0, 0], 2.5));
  } else if (series === '2040') {
    holeLoops.push(makeCircleHoleLoop('tslot:2040:bore0', [0, -10], 2.5));
    holeLoops.push(makeCircleHoleLoop('tslot:2040:bore1', [0, 10], 2.5));
  } else {
    holeLoops.push(makeCircleHoleLoop('tslot:4040:bore', [0, 0], 5.0));
  }

  const netArea = outerLoop.signedArea + holeLoops.reduce((acc, h) => acc + h.signedArea, 0);
  return {
    id: `tslot:${series}:region`,
    outerLoop,
    holeLoops,
    area: netArea,
    depth: 0,
  };
}

/**
 * Generate a parametric industrial structural profile (`l_angle`, `c_channel`, `rect_tube`,
 * `2020`/`2040`/`4040` `t_slot`) extruded along `+Z` via pure `BRepKernel` (`P-13 = 0`).
 */
export function buildStructuralProfile(
  kernel: BRepKernel,
  spec: StructuralProfileSpec,
  profileId: PrecisionProfileId = 'machining',
): StructuralProfileBuildResult {
  assertPositiveFinite('structuralProfile.lengthMm', spec.lengthMm);
  const origin: Vec3 = spec.origin ?? [0, 0, 0];
  validateVec3('structuralProfile.origin', origin);

  const profile = getPrecisionProfile(profileId);
  const tolMm = profile.brepToleranceMm;

  let region: SketchProfileRegion;

  if (spec.kind === 'l_angle') {
    assertPositiveFinite('l_angle.legAMm', spec.legAMm);
    assertPositiveFinite('l_angle.legBMm', spec.legBMm);
    assertPositiveFinite('l_angle.thicknessMm', spec.thicknessMm);
    if (spec.thicknessMm >= spec.legAMm || spec.thicknessMm >= spec.legBMm) {
      throw new RangeError('l_angle thicknessMm must be strictly less than legAMm and legBMm');
    }
    const r = spec.rootFilletMm ?? 0;
    if (!Number.isFinite(r) || r < 0) {
      throw new RangeError(`l_angle.rootFilletMm must be non-negative, received ${String(r)}`);
    }
    const maxFillet = Math.min(spec.legAMm - spec.thicknessMm, spec.legBMm - spec.thicknessMm) - 1e-4;
    if (r > maxFillet) {
      throw new RangeError(
        `l_angle.rootFilletMm (${String(r)}) exceeds available inner leg clearance (${maxFillet.toFixed(3)})`,
      );
    }

    const t = spec.thicknessMm;
    const a = spec.legAMm;
    const b = spec.legBMm;

    if (r <= 1e-6) {
      const outerLoop = makePolygonLoop(
        'l_angle:outer',
        [
          [0, 0],
          [a, 0],
          [a, t],
          [t, t],
          [t, b],
          [0, b],
        ],
        true,
      );
      region = {
        id: 'l_angle:region',
        outerLoop,
        holeLoops: [],
        area: outerLoop.signedArea,
        depth: 0,
      };
    } else {
      // Exact quarter-circle inner root fillet centered at (t + r, t + r) from (t + r, t) -> (t, t + r)
      const cx = t + r;
      const cy = t + r;
      const aStart = -0.5 * Math.PI;
      const aMid = -0.75 * Math.PI;
      const segs: SketchProfileSegment[] = [
        { kind: 'line', sourceEntityId: 'la:0', start: [0, 0], end: [a, 0] },
        { kind: 'line', sourceEntityId: 'la:1', start: [a, 0], end: [a, t] },
        { kind: 'line', sourceEntityId: 'la:2', start: [a, t], end: [cx, t] },
        {
          kind: 'arc',
          sourceEntityId: 'la:fillet',
          center: [cx, cy],
          radius: r,
          start: [cx, t],
          mid: [cx + r * Math.cos(aMid), cy + r * Math.sin(aMid)],
          end: [t, cy],
          startAngle: aStart,
          sweepAngle: -0.5 * Math.PI,
        },
        { kind: 'line', sourceEntityId: 'la:4', start: [t, cy], end: [t, b] },
        { kind: 'line', sourceEntityId: 'la:5', start: [t, b], end: [0, b] },
        { kind: 'line', sourceEntityId: 'la:6', start: [0, b], end: [0, 0] },
      ];
      const exactArea = a * t + (b - t) * t + (1 - 0.25 * Math.PI) * r * r;
      region = {
        id: 'l_angle:region',
        outerLoop: {
          id: 'l_angle:outer',
          segments: segs,
          signedArea: exactArea,
          boundingBox2D: { min: [0, 0], max: [a, b] },
        },
        holeLoops: [],
        area: exactArea,
        depth: 0,
      };
    }
  } else if (spec.kind === 'c_channel') {
    assertPositiveFinite('c_channel.webHeightMm', spec.webHeightMm);
    assertPositiveFinite('c_channel.flangeWidthMm', spec.flangeWidthMm);
    assertPositiveFinite('c_channel.webThicknessMm', spec.webThicknessMm);
    assertPositiveFinite('c_channel.flangeThicknessMm', spec.flangeThicknessMm);
    if (spec.webThicknessMm >= spec.flangeWidthMm) {
      throw new RangeError('c_channel.webThicknessMm must be < flangeWidthMm');
    }
    if (2 * spec.flangeThicknessMm >= spec.webHeightMm) {
      throw new RangeError('c_channel 2*flangeThicknessMm must be < webHeightMm');
    }

    const h = spec.webHeightMm;
    const w = spec.flangeWidthMm;
    const tw = spec.webThicknessMm;
    const tf = spec.flangeThicknessMm;
    const outerLoop = makePolygonLoop(
      'c_channel:outer',
      [
        [0, 0],
        [w, 0],
        [w, tf],
        [tw, tf],
        [tw, h - tf],
        [w, h - tf],
        [w, h],
        [0, h],
      ],
      true,
    );
    region = {
      id: 'c_channel:region',
      outerLoop,
      holeLoops: [],
      area: outerLoop.signedArea,
      depth: 0,
    };
  } else if (spec.kind === 'rect_tube') {
    assertPositiveFinite('rect_tube.widthMm', spec.widthMm);
    assertPositiveFinite('rect_tube.heightMm', spec.heightMm);
    assertPositiveFinite('rect_tube.wallThicknessMm', spec.wallThicknessMm);
    if (
      2 * spec.wallThicknessMm >= spec.widthMm ||
      2 * spec.wallThicknessMm >= spec.heightMm
    ) {
      throw new RangeError('rect_tube 2*wallThicknessMm must be < widthMm and heightMm');
    }
    const rOut = spec.outerCornerRadiusMm ?? 0;
    if (!Number.isFinite(rOut) || rOut < 0) {
      throw new RangeError(`rect_tube.outerCornerRadiusMm must be non-negative, received ${String(rOut)}`);
    }
    const rIn = Math.max(0, rOut - spec.wallThicknessMm);
    const outerLoop = makeRoundedRectLoop('rect_tube:outer', spec.widthMm, spec.heightMm, rOut, true);
    const holeLoop = makeRoundedRectLoop(
      'rect_tube:inner',
      spec.widthMm - 2 * spec.wallThicknessMm,
      spec.heightMm - 2 * spec.wallThicknessMm,
      rIn,
      false,
    );
    region = {
      id: 'rect_tube:region',
      outerLoop,
      holeLoops: [holeLoop],
      area: outerLoop.signedArea + holeLoop.signedArea,
      depth: 0,
    };
  } else {
    region = buildTSlotProfileRegion(spec.series);
  }

  const frame: SketchPlaneFrame = {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };

  const temps: ShapeId[] = [];
  let resultId: ShapeId | undefined;
  try {
    const faceId = kernel.createPlanarFaceFromProfile(frame, region, tolMm);
    temps.push(faceId);
    const solidId = kernel.extrudeShape(faceId, [0, 0, spec.lengthMm]);
    temps.push(solidId);
    if (!kernel.isValidShape(solidId)) {
      throw new Error(`Structural profile "${spec.kind}" extrusion produced an invalid solid`);
    }
    resultId = solidId;
    return {
      shapeId: resultId,
      kind: spec.kind,
      crossSectionAreaMm2: region.area,
      analyticalVolumeMm3: region.area * spec.lengthMm,
    };
  } finally {
    for (const id of temps) {
      if (id !== resultId) {
        kernel.releaseShape(id);
      }
    }
  }
}
