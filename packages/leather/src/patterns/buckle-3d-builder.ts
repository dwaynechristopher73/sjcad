/**
 * Sculpted 3D Parametric B-Rep Belt & Watch Buckle CAD Builder (`R14b`, `MG-4`, `LG-1`, `LG-5`).
 *
 * Replaces flat rectangular block cutouts with genuine multi-solid, rounded, ergonomic 3D
 * hardware modeled directly from Buckleguy (`1035` Heel-Bar, `1382` Center-Bar, `B1187` Roller),
 * Ashland Leather, and Hirsch/Veblenist watch tang buckle benchmarks:
 *
 * - **`heel-bar`**: Curved-front rounded frame with filleted D-section rails, rear cylindrical
 *   heel bar, and articulated S-curved tapered prong with cylindrical pivot eye collar.
 * - **`center-bar`**: Ergonomic rounded garrison/dress frame with recessed central cylindrical
 *   crossbar, curved front bar with prong-rest saddle, and sculpted curved tongue.
 * - **`roller`**: Heavy bridle curved frame with rear heel bar, separate coaxial hollow brass
 *   roller sleeve spinning on the front pin, and S-curved tongue.
 * - **`watch-tang`**: Precision miniature watch-strap tang buckle (`14–24 mm`) with arched side
 *   rails, cylindrical spring-bar heel pin, and flat-tapered curved tongue.
 *
 * 100% headless pure TypeScript (zero DOM/Three.js imports) and strictly leak-free (`P-13 = 0`).
 */

import type {
  BRepKernel,
  BoundingBox,
  PlanarCurve2DSegment,
  ShapeId,
  Vec2,
} from '@sjcad/kernel';
import {
  getBuckleHardwareFinish,
  type BuckleHardwareFinish,
  type BuckleHardwareFinishId,
} from '../hide-library.js';
import {
  makeClosedFaceExtrude,
  placeSolidPart,
  releaseShapeIds,
  reverseCurveLoop,
  XY_FRAME,
  XZ_FRAME,
} from './brep-3d-helpers.js';
import { LeatherPatternError } from './pattern-schema.js';

export type BuckleStyleKind = 'heel-bar' | 'center-bar' | 'roller' | 'watch-tang';

export interface Buckle3DSpec {
  readonly style: BuckleStyleKind;
  /** Nominal leather strap width in canonical mm (e.g. `38.1`, `31.75`, `35`, `18`, `20`). */
  readonly strapWidthMm: number;
  /** Hardware metallic finish (defaults to `'natural-brass'`). */
  readonly finishId?: BuckleHardwareFinishId | undefined;
  /** Internal strap clearance across width in mm (default `1.4` belt, `0.6` watch-tang). */
  readonly strapClearanceMm?: number | undefined;
  /** Optional frame rail width in mm (auto-scaled from strapWidthMm if omitted). */
  readonly railWidthMm?: number | undefined;
  /** Optional frame thickness in Z in mm (auto-scaled from strapWidthMm if omitted). */
  readonly frameThicknessMm?: number | undefined;
  /** Optional overall outer length in X in mm (auto-scaled from style & strapWidthMm if omitted). */
  readonly outerLengthMm?: number | undefined;
  /** Optional front bar ergonomic arch bulge in mm (default `3.5` belt, `1.5` watch-tang). */
  readonly frontArchBulgeMm?: number | undefined;
  /** Whether to fillet outer frame edges for realistic rounded cast brass profile (default `true`). */
  readonly filletEdges?: boolean | undefined;
  /** Optional investment-casting draft angle in degrees on frame walls (default `0`). */
  readonly draftDeg?: number | undefined;
}

export interface Buckle3DPart {
  readonly partId: string;
  readonly name: string;
  readonly role: 'frame' | 'bar' | 'roller' | 'tongue';
  readonly shapeId: ShapeId;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly isValid: boolean;
  readonly volumeMm3: number;
  readonly boundingBox: BoundingBox;
}

export interface Buckle3DBuildResult {
  readonly style: BuckleStyleKind;
  readonly strapWidthMm: number;
  readonly innerWindowWidthMm: number;
  readonly outerLengthMm: number;
  readonly outerWidthMm: number;
  readonly frameThicknessMm: number;
  /** X coordinate of the pivot/heel/center bar in local buckle coordinates (`0`). */
  readonly pivotBarXMm: number;
  /** X coordinate of the front bar/roller centerline (`< 0`). */
  readonly frontBarXMm: number;
  readonly finish: BuckleHardwareFinish;
  readonly parts: readonly Buckle3DPart[];
  readonly frameShapeId: ShapeId;
  readonly tongueShapeId: ShapeId;
  readonly rollerShapeId: ShapeId | null;
  readonly allValid: boolean;
  readonly totalVolumeMm3: number;
  releaseAll(): void;
}

/**
 * Build a smooth closed rounded rectangle with an arched left (`xMin`) front bar
 * using exact analytic line + circular arc segments.
 * `ccw = true` for outer boundary, `ccw = false` for inner cutout hole.
 */
function buildArchedRoundedRectLoop(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  frontCornerR: number,
  rearCornerR: number,
  frontBulgeMm: number,
  ccw: boolean,
): PlanarCurve2DSegment[] {
  const halfH = (yMax - yMin) * 0.5;
  const width = xMax - xMin;
  const rF = Math.max(0.4, Math.min(frontCornerR, halfH * 0.85, width * 0.42));
  const rR = Math.max(0.4, Math.min(rearCornerR, halfH * 0.85, width * 0.42));
  const bulge = Math.max(0, Math.min(frontBulgeMm, halfH * 0.45));

  // Corner points (CCW order starting bottom-left after front-bottom arc)
  const pBL_x: Vec2 = [xMin + rF, yMin];
  const pBR_x: Vec2 = [xMax - rR, yMin];
  const pBR_y: Vec2 = [xMax, yMin + rR];
  const pTR_y: Vec2 = [xMax, yMax - rR];
  const pTR_x: Vec2 = [xMax - rR, yMax];
  const pTL_x: Vec2 = [xMin + rF, yMax];
  const pTL_y: Vec2 = [xMin, yMax - rF];
  const pBL_y: Vec2 = [xMin, yMin + rF];

  const k = Math.SQRT1_2;
  const midBR: Vec2 = [xMax - rR + rR * k, yMin + rR - rR * k];
  const midTR: Vec2 = [xMax - rR + rR * k, yMax - rR + rR * k];
  const midTL: Vec2 = [xMin + rF - rF * k, yMax - rF + rF * k];
  const midBL: Vec2 = [xMin + rF - rF * k, yMin + rF - rF * k];
  const yMid = (yMin + yMax) * 0.5;

  const frontSegment: PlanarCurve2DSegment =
    bulge > 0.05
      ? { kind: 'arc', start: pTL_y, mid: [xMin - bulge, yMid], end: pBL_y }
      : { kind: 'line', start: pTL_y, end: pBL_y };

  const ccwSegs: PlanarCurve2DSegment[] = [
    { kind: 'line', start: pBL_x, end: pBR_x },
    { kind: 'arc', start: pBR_x, mid: midBR, end: pBR_y },
    { kind: 'line', start: pBR_y, end: pTR_y },
    { kind: 'arc', start: pTR_y, mid: midTR, end: pTR_x },
    { kind: 'line', start: pTR_x, end: pTL_x },
    { kind: 'arc', start: pTL_x, mid: midTL, end: pTL_y },
    frontSegment,
    { kind: 'arc', start: pBL_y, mid: midBL, end: pBL_x },
  ];

  return ccw ? ccwSegs : reverseCurveLoop(ccwSegs);
}

/**
 * Create a cylinder aligned along the Y axis centered at `(x, yMid, z)` spanning `lengthY`.
 */
function createYAxisCylinder(
  kernel: BRepKernel,
  x: number,
  yMin: number,
  z: number,
  radius: number,
  lengthY: number,
): ShapeId {
  const raw = kernel.createCylinder({ radius, height: lengthY, origin: [0, 0, 0] });
  // Rotating +Z by -pi/2 around +X maps +Z -> +Y
  return placeSolidPart(kernel, raw, {
    rotateAxis: [1, 0, 0],
    rotateAngleRad: -Math.PI * 0.5,
    translate: [x, yMin, z],
    releaseSource: true,
  });
}

/**
 * Create a hollow cylindrical tube (roller sleeve) aligned along Y.
 */
function createYAxisRollerTube(
  kernel: BRepKernel,
  x: number,
  yMin: number,
  z: number,
  outerRadius: number,
  innerRadius: number,
  lengthY: number,
): ShapeId {
  const outer = createYAxisCylinder(kernel, x, yMin, z, outerRadius, lengthY);
  let inner: ShapeId | null = null;
  try {
    inner = createYAxisCylinder(kernel, x, yMin - 1.0, z, innerRadius, lengthY + 2.0);
    return kernel.booleanCut(outer, [inner], 1e-4);
  } finally {
    if (inner !== null) kernel.releaseShape(inner);
    kernel.releaseShape(outer);
  }
}

/**
 * Build a sculpted S-curved belt buckle tongue/prong with cylindrical pivot eye collar
 * hinged on `x = 0, y = 0, z = barZ` and reaching to `x = frontBarX` where its rounded nose
 * rests cleanly atop the front bar/roller.
 */
function buildSculptedTongue(
  kernel: BRepKernel,
  options: {
    readonly pivotX: number;
    readonly frontBarX: number;
    readonly frontBulgeMm: number;
    readonly barZ: number;
    readonly barRadius: number;
    readonly frameTopZ: number;
    readonly tongueWidthY: number;
    readonly tongueThicknessZ: number;
  },
): ShapeId {
  const {
    pivotX,
    frontBarX,
    frontBulgeMm,
    barZ,
    barRadius,
    frameTopZ,
    tongueWidthY,
    tongueThicknessZ,
  } = options;

  const eyeOuterR = barRadius + tongueThicknessZ * 0.52;
  const eyeInnerR = barRadius + 0.12;
  const tipX = frontBarX - frontBulgeMm - tongueThicknessZ * 0.45;
  const spanX = Math.abs(pivotX - tipX);

  // Side profile in XZ plane (local u = X, v = Z; normal = -Y, so extruding +Y shifts along Y)
  // Smooth S-curve: leaves eye collar upward, arches gently across strap clearance, drops cleanly onto front bar
  const x0 = pivotX - eyeOuterR * 0.55;
  const x1 = pivotX - spanX * 0.35;
  const x2 = pivotX - spanX * 0.72;
  const x3 = tipX;

  const zRise = frameTopZ + tongueThicknessZ * 0.35;
  const zRest = frameTopZ + tongueThicknessZ * 0.12;
  const t = tongueThicknessZ;

  const topPts: Vec2[] = [
    [x0, barZ + eyeOuterR * 0.82],
    [x1, zRise + t * 0.55],
    [x2, zRise + t * 0.15],
    [x3, zRest + t * 0.25],
  ];
  const noseMid: Vec2 = [x3 - t * 0.42, zRest - t * 0.15];
  const botPts: Vec2[] = [
    [x3, zRest - t * 0.55],
    [x2, zRise - t * 0.72],
    [x1, zRise - t * 0.4],
    [x0, barZ + eyeOuterR * 0.05],
  ];

  const shaftLoop: PlanarCurve2DSegment[] = [
    { kind: 'interpolated', points: topPts },
    { kind: 'arc', start: topPts[topPts.length - 1]!, mid: noseMid, end: botPts[0]! },
    { kind: 'interpolated', points: botPts },
    { kind: 'line', start: botPts[botPts.length - 1]!, end: topPts[0]! },
  ];

  const eyeWidth = tongueWidthY * 1.15;
  let shaftRaw: ShapeId | null = null;
  let shaftCentered: ShapeId | null = null;
  let eyeTube: ShapeId | null = null;
  let fused: ShapeId | null = null;

  try {
    shaftRaw = makeClosedFaceExtrude(kernel, XZ_FRAME, shaftLoop, [], [0, tongueWidthY, 0]);
    shaftCentered = placeSolidPart(kernel, shaftRaw, { translate: [0, -tongueWidthY * 0.5, 0] });
    eyeTube = createYAxisRollerTube(
      kernel,
      pivotX,
      -eyeWidth * 0.5,
      barZ,
      eyeOuterR,
      eyeInnerR,
      eyeWidth,
    );
    fused = kernel.booleanFuse(shaftCentered, [eyeTube], 1e-4);

    const out = fused;
    fused = null;
    return out;
  } finally {
    if (fused !== null) kernel.releaseShape(fused);
    if (eyeTube !== null) kernel.releaseShape(eyeTube);
    if (shaftCentered !== null) kernel.releaseShape(shaftCentered);
    if (shaftRaw !== null) kernel.releaseShape(shaftRaw);
  }
}

/**
 * Safely apply perimeter edge rounding to a buckle frame solid with leak-free fallback.
 */
function tryFilletFrame(
  kernel: BRepKernel,
  frameId: ShapeId,
  filletRadiusMm: number,
): ShapeId {
  if (filletRadiusMm <= 0.15) return frameId;
  const edges = kernel.getEdgeDescriptors(frameId);
  // Fillet horizontal top/bottom perimeter edges (tangent.z near 0) for rounded cast-brass rails
  const targetSpecs = edges
    .filter((e) => Math.abs(e.tangent[2]) < 0.25 && e.length > filletRadiusMm * 1.2)
    .map((e) => ({ edgeIndex: e.edgeIndex, radius: filletRadiusMm }));

  if (targetSpecs.length === 0) return frameId;
  try {
    const res = kernel.filletShape(frameId, targetSpecs, 0.05);
    if (kernel.isValidShape(res.shapeId) && kernel.getVolume(res.shapeId) > 0) {
      kernel.releaseShape(frameId);
      return res.shapeId;
    }
    kernel.releaseShape(res.shapeId);
    return frameId;
  } catch {
    return frameId;
  }
}

/**
 * Build a genuine sculpted 3D parametric belt or watch buckle (`R14b`, `MG-4`).
 *
 * Local coordinate convention:
 * - Pivot bar (heel bar or center bar) lies along Y at `x = 0`.
 * - Front frame bar / roller extends in `-X` (`x = frontBarXMm < 0`).
 * - Rear frame tail (for `center-bar`) extends in `+X`.
 * - Strap opening spans `Y ∈ [-innerW/2, +innerW/2]`, thickness along `Z ∈ [-t/2, +t/2]`.
 *
 * Caller MUST call `releaseAll()` when finished (`P-13 = 0`).
 */
export function buildBuckle3D(
  kernel: BRepKernel,
  spec: Buckle3DSpec,
): Buckle3DBuildResult {
  if (!Number.isFinite(spec.strapWidthMm) || spec.strapWidthMm < 8 || spec.strapWidthMm > 75) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Buckle strapWidthMm (${String(spec.strapWidthMm)}) must be within [8, 75] mm.`,
    );
  }
  if (
    spec.strapClearanceMm !== undefined &&
    (!Number.isFinite(spec.strapClearanceMm) || spec.strapClearanceMm < 0)
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Buckle strapClearanceMm (${String(spec.strapClearanceMm)}) must be finite and >= 0.`,
    );
  }
  if (
    spec.draftDeg !== undefined &&
    (!Number.isFinite(spec.draftDeg) || spec.draftDeg < 0 || spec.draftDeg >= 45)
  ) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Buckle draftDeg (${String(spec.draftDeg)}) must be within [0, 45) degrees.`,
    );
  }

  const isWatch = spec.style === 'watch-tang';
  const finish = getBuckleHardwareFinish(spec.finishId ?? (isWatch ? 'brushed-stainless' : 'natural-brass'));
  const strapClearanceMm = spec.strapClearanceMm ?? (isWatch ? 0.6 : 1.4);
  const innerW = spec.strapWidthMm + strapClearanceMm;
  const railW =
    spec.railWidthMm ??
    (isWatch ? Math.max(2.0, spec.strapWidthMm * 0.12) : Math.max(5.2, spec.strapWidthMm * 0.165));
  const frameT =
    spec.frameThicknessMm ??
    (isWatch ? Math.max(2.2, railW * 0.95) : Math.max(5.0, railW * 0.92));
  const outerW = innerW + 2 * railW;
  const frontBulgeMm =
    spec.frontArchBulgeMm ?? (isWatch ? 1.4 : spec.style === 'roller' ? 2.6 : 3.8);

  const defaultOuterLen =
    spec.style === 'center-bar'
      ? Math.max(54, spec.strapWidthMm * 1.62)
      : spec.style === 'roller'
        ? Math.max(48, spec.strapWidthMm * 1.45)
        : spec.style === 'watch-tang'
          ? Math.max(16, spec.strapWidthMm * 0.92)
          : Math.max(46, spec.strapWidthMm * 1.38);
  const outerLen = spec.outerLengthMm ?? defaultOuterLen;

  // Locate pivot bar at x = 0; compute frame X bounds
  let xMin: number;
  let xMax: number;
  let frontBarXMm: number;
  const pivotBarXMm = 0;

  if (spec.style === 'center-bar') {
    xMin = -outerLen * 0.52;
    xMax = outerLen * 0.48;
    frontBarXMm = xMin + railW * 0.5;
  } else {
    // Heel-bar, roller, and watch-tang pivot at rear bar x = 0
    xMax = railW * 0.65;
    xMin = xMax - outerLen;
    frontBarXMm = xMin + railW * 0.5;
  }

  const barRadius = isWatch ? Math.max(0.85, frameT * 0.32) : Math.max(2.1, frameT * 0.36);
  const halfT = frameT * 0.5;
  const parts: Buckle3DPart[] = [];
  const ownedIds: ShapeId[] = [];

  const registerPart = (
    partId: string,
    name: string,
    role: Buckle3DPart['role'],
    shapeId: ShapeId,
    colorHexOverride?: string,
  ): Buckle3DPart => {
    ownedIds.push(shapeId);
    const part: Buckle3DPart = {
      partId,
      name,
      role,
      shapeId,
      colorHex: colorHexOverride ?? finish.colorHex,
      roughness: finish.roughness,
      metalness: finish.metalness,
      isValid: kernel.isValidShape(shapeId),
      volumeMm3: kernel.getVolume(shapeId),
      boundingBox: kernel.getBoundingBox(shapeId),
    };
    parts.push(part);
    return part;
  };

  let frameShapeId: ShapeId | null = null;
  let tongueShapeId: ShapeId | null = null;
  let rollerShapeId: ShapeId | null = null;

  try {
    // 1. Build sculpted outer frame body (unified curved arched frame for heel-bar, center-bar, roller & watch-tang)
    const isRoller = spec.style === 'roller';
    const isCenter = spec.style === 'center-bar';
    const outerFrontR = isWatch
      ? Math.min(railW * 2.0, outerW * 0.25)
      : Math.min(railW * (isRoller ? 1.45 : 1.7), outerW * 0.26);
    const outerRearR = isCenter ? outerFrontR : Math.min(railW * 0.7, outerW * 0.14);
    const outerLoop = buildArchedRoundedRectLoop(
      xMin,
      xMax,
      -outerW * 0.5,
      outerW * 0.5,
      outerFrontR,
      outerRearR,
      frontBulgeMm,
      true,
    );
    const innerLoop = buildArchedRoundedRectLoop(
      xMin + railW,
      isCenter ? xMax - railW : xMax - railW * 0.6,
      -innerW * 0.5,
      innerW * 0.5,
      Math.max(0.6, outerFrontR - railW * 0.74),
      Math.max(0.5, outerRearR - railW * 0.42),
      frontBulgeMm * 0.74,
      false,
    );

    const cuts: ShapeId[] = [];
    const pins: ShapeId[] = [];
    let rawFrame: ShapeId | null = null;
    let centered: ShapeId | null = null;
    let baseFrame: ShapeId | null = null;

    try {
      rawFrame = makeClosedFaceExtrude(kernel, XY_FRAME, outerLoop, [innerLoop], [0, 0, frameT]);
      centered = placeSolidPart(kernel, rawFrame, { translate: [0, 0, -halfT] });

      // Apply optional investment-casting draft on clean closed-loop vertical planar walls BEFORE
      // rear/front bar boolean cuts and edge filleting (`MG-4` / `OR-03` / `H8-T2`).
      if (spec.draftDeg !== undefined && spec.draftDeg > 1e-3) {
        // Draft all vertical side walls (both planar rails and tangent cylindrical corners)
        // so C1 tangency is preserved cleanly across small watch-tang corner radii.
        const verticalFaces = kernel
          .getFaceDescriptors(centered)
          .filter(
            (f) =>
              (f.surfaceKind === 'plane' || f.surfaceKind === 'cylinder') &&
              Math.abs(f.normal[2]) < 0.05,
          )
          .map((f) => f.faceIndex);
        if (verticalFaces.length === 0) {
          throw new LeatherPatternError(
            'INVALID_TEMPLATE_PARAMS',
            `Buckle style "${spec.style}" has no vertical planar faces eligible for ${String(spec.draftDeg)} deg casting draft.`,
          );
        }
        let draftedShapeId: ShapeId | null = null;
        try {
          const drafted = kernel.draftFacesShape(
            centered,
            verticalFaces,
            (spec.draftDeg * Math.PI) / 180,
            [0, 0, 1],
            { origin: [0, 0, -halfT], normal: [0, 0, 1] },
          );
          draftedShapeId = drafted.shapeId;
          if (!kernel.isValidShape(draftedShapeId) || kernel.getVolume(draftedShapeId) <= 0) {
            throw new LeatherPatternError(
              'INVALID_TEMPLATE_PARAMS',
              `Casting draft (${String(spec.draftDeg)} deg) produced an invalid solid for buckle style "${spec.style}".`,
            );
          }
          kernel.releaseShape(centered);
          centered = draftedShapeId;
          draftedShapeId = null;
        } catch (err: unknown) {
          if (draftedShapeId !== null) kernel.releaseShape(draftedShapeId);
          if (err instanceof LeatherPatternError) throw err;
          const detail = err instanceof Error ? err.message : String(err);
          throw new LeatherPatternError(
            'INVALID_TEMPLATE_PARAMS',
            `Failed to apply ${String(spec.draftDeg)} deg casting draft to buckle style "${spec.style}": ${detail}`,
          );
        }
      }

      if (!isCenter) {
        cuts.push(
          kernel.createBox({
            width: railW * 1.7,
            depth: innerW,
            height: frameT + 2.0,
            origin: [pivotBarXMm - railW * 0.75, -innerW * 0.5, -halfT - 1.0],
          }),
        );
      }
      const rollerSpanY = innerW;
      if (isRoller) {
        cuts.push(
          kernel.createBox({
            width: railW * 2.4 + frontBulgeMm,
            depth: rollerSpanY,
            height: frameT + 2.0,
            origin: [xMin - frontBulgeMm - 1.0, -rollerSpanY * 0.5, -halfT - 1.0],
          }),
        );
      }
      baseFrame = cuts.length > 0 ? kernel.booleanCut(centered, cuts, 1e-4) : centered;
      if (cuts.length === 0) centered = null;

      const filleted =
        spec.filletEdges !== false
          ? tryFilletFrame(kernel, baseFrame, Math.min(railW * 0.34, frameT * 0.34))
          : baseFrame;
      baseFrame = null;

      try {
        pins.push(
          createYAxisCylinder(
            kernel,
            pivotBarXMm,
            -(innerW * 0.5 + railW * 0.46),
            isCenter ? -frameT * 0.08 : 0,
            barRadius,
            innerW + railW * 0.92,
          ),
        );
        if (isRoller) {
          frontBarXMm = xMin + railW * 0.5 - frontBulgeMm * 0.25;
          pins.push(
            createYAxisCylinder(
              kernel,
              frontBarXMm,
              -(innerW * 0.5 + railW * 0.45),
              0,
              barRadius * 0.85,
              innerW + railW * 0.9,
            ),
          );
          const rollerSleeveLengthY = innerW - Math.min(0.6, strapClearanceMm * 0.5);
          rollerShapeId = createYAxisRollerTube(
            kernel,
            frontBarXMm,
            -rollerSleeveLengthY * 0.5,
            0,
            Math.max(frameT * 0.54, barRadius * 1.55),
            barRadius * 0.92,
            rollerSleeveLengthY,
          );
        }
        frameShapeId = kernel.booleanFuse(filleted, pins, 1e-4);
      } finally {
        kernel.releaseShape(filleted);
      }
    } finally {
      releaseShapeIds(kernel, pins);
      releaseShapeIds(kernel, cuts);
      if (baseFrame !== null) kernel.releaseShape(baseFrame);
      if (centered !== null) kernel.releaseShape(centered);
      if (rawFrame !== null) kernel.releaseShape(rawFrame);
    }

    const framePart = registerPart(`buckle-${spec.style}-frame`, 'Frame', 'frame', frameShapeId!);

    if (rollerShapeId !== null) {
      registerPart(`buckle-${spec.style}-roller`, 'Roller', 'roller', rollerShapeId);
    }

    // 2. Sculpted articulated S-curved tongue/prong
    const tongueWidthY = isWatch
      ? Math.max(2.0, spec.strapWidthMm * 0.13)
      : Math.max(3.6, Math.min(5.2, spec.strapWidthMm * 0.125));
    const tongueThicknessZ = isWatch ? Math.max(1.1, frameT * 0.45) : Math.max(2.6, frameT * 0.46);
    tongueShapeId = buildSculptedTongue(kernel, {
      pivotX: pivotBarXMm,
      frontBarX: frontBarXMm,
      frontBulgeMm: spec.style === 'roller' ? 0 : frontBulgeMm * 0.9,
      barZ: spec.style === 'center-bar' ? -frameT * 0.08 : 0,
      barRadius,
      frameTopZ: spec.style === 'roller' ? Math.max(halfT, barRadius * 1.55) : halfT,
      tongueWidthY,
      tongueThicknessZ,
    });

    const tonguePart = registerPart(`buckle-${spec.style}-tongue`, 'Tongue', 'tongue', tongueShapeId);

    const totalVolumeMm3 = parts.reduce((sum, p) => sum + p.volumeMm3, 0);
    const allValid = parts.every((p) => p.isValid && p.volumeMm3 > 0);

    return {
      style: spec.style,
      strapWidthMm: spec.strapWidthMm,
      innerWindowWidthMm: innerW,
      outerLengthMm: outerLen + frontBulgeMm,
      outerWidthMm: outerW,
      frameThicknessMm: frameT,
      pivotBarXMm,
      frontBarXMm,
      finish,
      parts,
      frameShapeId: framePart.shapeId,
      tongueShapeId: tonguePart.shapeId,
      rollerShapeId,
      allValid,
      totalVolumeMm3,
      releaseAll(): void {
        releaseShapeIds(kernel, ownedIds);
      },
    };
  } catch (error: unknown) {
    releaseShapeIds(kernel, ownedIds);
    if (frameShapeId !== null && !parts.some((p) => p.shapeId === frameShapeId)) {
      kernel.releaseShape(frameShapeId);
    }
    if (rollerShapeId !== null && !parts.some((p) => p.shapeId === rollerShapeId)) {
      kernel.releaseShape(rollerShapeId);
    }
    if (tongueShapeId !== null && !parts.some((p) => p.shapeId === tongueShapeId)) {
      kernel.releaseShape(tongueShapeId);
    }
    throw error;
  }
}
