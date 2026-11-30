/**
 * Realistic 3D Parametric Leather Belt + Sculpted Buckle Assembly CAD Builder (`R14b`, `LG-1`).
 *
 * Replaces placeholder cubes/rectangles with an authentic multi-solid 3D B-Rep leather belt
 * assembly derived directly from `buildBeltPattern()` (`OR-09`) and `buildBuckle3D()` (`R14b`):
 *
 * - **`buckled-loop` (Studio Showcase Mode):** Realistic stadium/oval coiled 3D full-grain leather
 *   belt standing on its bottom edge (`Z ∈ [0, widthMm]`), buckled through a genuine sculpted 3D
 *   brass/nickel buckle (`heel-bar` / `center-bar` / `roller`), complete with skived chape turnback,
 *   wrapped 3D hollow leather keeper loop, domed Chicago screws/rivets, and a contoured overlapping
 *   tip (English-point / round / trapezoid) with real through-punched sizing holes.
 * - **`flat-pattern` (1:1 Manufacturing Mode):** Full cut length `L = F + S + T` lying flat on `XY`
 *   with every sizing hole, oblong buckle-prong slot, and fastener hole bored cleanly through the
 *   3D solid, paired with the mounted 3D sculpted buckle, chape, keeper loop, and fasteners.
 *
 * 100% headless pure TypeScript (zero DOM/Three.js imports) and strictly leak-free (`P-13 = 0`).
 */

import type {
  AffineMatrix3x4,
  BRepKernel,
  BoundingBox,
  PlanarCurve2DSegment,
  ShapeId,
  SketchPlaneFrame,
  Vec2,
} from '@sjcad/kernel';
import {
  getBuckleHardwareFinish,
  getLeatherColorSwatch,
  type BuckleHardwareFinish,
  type BuckleHardwareFinishId,
  type LeatherColorId,
  type LeatherColorSwatch,
} from '../hide-library.js';
import type { Point2D } from '../stitch-line.js';
import {
  buildBeltPattern,
  type BeltBuildResult,
  type BeltPatternSpec,
} from './belt-template.js';
import {
  IDENTITY_MATRIX_3X4,
  makeClosedFaceExtrude,
  placeSolidPart,
  polygonToCurveLoop,
  releaseShapeIds,
  reverseCurveLoop,
  XY_FRAME,
  XZ_FRAME,
} from './brep-3d-helpers.js';
import {
  buildBuckle3D,
  type Buckle3DBuildResult,
  type BuckleStyleKind,
} from './buckle-3d-builder.js';
import { LeatherPatternError } from './pattern-schema.js';

export type Belt3DDisplayMode = 'buckled-loop' | 'flat-pattern';

export interface Belt3DAssemblySpec {
  readonly belt: BeltPatternSpec;
  readonly leatherColorId?: LeatherColorId | undefined;
  readonly buckleStyle?: Exclude<BuckleStyleKind, 'watch-tang'> | undefined;
  readonly hardwareFinishId?: BuckleHardwareFinishId | undefined;
  readonly displayMode?: Belt3DDisplayMode | undefined;
}

export interface Belt3DAssemblyPart {
  readonly partId: string;
  readonly name: string;
  readonly role: 'strap' | 'chape' | 'keeper' | 'tip' | 'fastener' | 'buckle-frame' | 'buckle-roller' | 'buckle-tongue';
  readonly shapeId: ShapeId;
  readonly matrix3x4: AffineMatrix3x4;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly isValid: boolean;
  readonly volumeMm3: number;
  readonly boundingBox: BoundingBox;
}

export interface Belt3DAssemblyResult {
  readonly displayMode: Belt3DDisplayMode;
  readonly belt2D: BeltBuildResult;
  readonly leatherSwatch: LeatherColorSwatch;
  readonly hardwareFinish: BuckleHardwareFinish;
  readonly buckleStyle: Exclude<BuckleStyleKind, 'watch-tang'>;
  readonly parts: readonly Belt3DAssemblyPart[];
  readonly allValid: boolean;
  readonly totalVolumeMm3: number;
  releaseAll(): void;
}

function buildRoundedRectLoop2D(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  radius: number,
  ccw: boolean,
): PlanarCurve2DSegment[] {
  const r = Math.max(0.3, Math.min(radius, (xMax - xMin) * 0.45, (yMax - yMin) * 0.45));
  const k = Math.SQRT1_2;
  const ccwSegs: PlanarCurve2DSegment[] = [
    { kind: 'line', start: [xMin + r, yMin], end: [xMax - r, yMin] },
    { kind: 'arc', start: [xMax - r, yMin], mid: [xMax - r + r * k, yMin + r - r * k], end: [xMax, yMin + r] },
    { kind: 'line', start: [xMax, yMin + r], end: [xMax, yMax - r] },
    { kind: 'arc', start: [xMax, yMax - r], mid: [xMax - r + r * k, yMax - r + r * k], end: [xMax - r, yMax] },
    { kind: 'line', start: [xMax - r, yMax], end: [xMin + r, yMax] },
    { kind: 'arc', start: [xMin + r, yMax], mid: [xMin + r - r * k, yMax - r + r * k], end: [xMin, yMax - r] },
    { kind: 'line', start: [xMin, yMax - r], end: [xMin, yMin + r] },
    { kind: 'arc', start: [xMin, yMin + r], mid: [xMin + r - r * k, yMin + r - r * k], end: [xMin + r, yMin] },
  ];
  return ccw ? ccwSegs : reverseCurveLoop(ccwSegs);
}

/**
 * Build a 3D hollow wrapped leather keeper loop around a cross-section of size `depthX × spanY`
 * extruded by `keeperWidthMm`.
 */
function buildHollowKeeperLoop3D(
  kernel: BRepKernel,
  frame: SketchPlaneFrame,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
  wallT: number,
  extrudeVec: readonly [number, number, number],
): ShapeId {
  const outer = buildRoundedRectLoop2D(
    uMin - wallT,
    uMax + wallT,
    vMin - wallT,
    vMax + wallT,
    wallT * 1.15,
    true,
  );
  const inner = buildRoundedRectLoop2D(
    uMin,
    uMax,
    vMin,
    vMax,
    Math.max(0.5, wallT * 0.4),
    false,
  );
  return makeClosedFaceExtrude(kernel, frame, outer, [inner], extrudeVec);
}

/**
 * Build a domed Chicago screw / solid brass rivet fastener head + post along `axis`.
 */
function buildDomedFastenerSolid(
  kernel: BRepKernel,
  capRadiusMm: number,
  capHeightMm: number,
  postRadiusMm: number,
  postSpanMm: number,
): ShapeId {
  const post = kernel.createCylinder({
    radius: postRadiusMm,
    height: postSpanMm,
    origin: [0, 0, -postSpanMm * 0.5],
  });
  let topCap: ShapeId | null = null;
  let botCap: ShapeId | null = null;
  try {
    topCap = kernel.createCone({
      bottomRadius: capRadiusMm,
      topRadius: capRadiusMm * 0.72,
      height: capHeightMm,
      origin: [0, 0, postSpanMm * 0.5 - 0.1],
    });
    botCap = kernel.createCone({
      bottomRadius: capRadiusMm * 0.72,
      topRadius: capRadiusMm,
      height: capHeightMm,
      origin: [0, 0, -postSpanMm * 0.5 - capHeightMm + 0.1],
    });
    return kernel.booleanFuse(post, [topCap, botCap], 1e-4);
  } finally {
    if (botCap !== null) kernel.releaseShape(botCap);
    if (topCap !== null) kernel.releaseShape(topCap);
    kernel.releaseShape(post);
  }
}

/**
 * Build a real contoured belt tip segment in the `XZ` plane (`u = X`, `v = Z ∈ [0, widthMm]`)
 * with exact English-point / round / trapezoid contour AND through-punched sizing holes,
 * extruded in `Y` by `thicknessMm`.
 */
function buildBuckledTipSegment3D(
  kernel: BRepKernel,
  belt2D: BeltBuildResult,
  widthMm: number,
  thicknessMm: number,
  tipSegmentLengthMm: number,
  yFrontFaceMm: number,
): ShapeId {
  const cutL = belt2D.cutLengthMmL;
  const cutStartX = Math.max(belt2D.buckleFoldMmF + 10, cutL - tipSegmentLengthMm);

  // Clip the 2D outer contour points with x >= cutStartX and map local X -> x - cutStartX
  const outer2D = belt2D.primaryPattern.netContour;
  const tipPts: Point2D[] = [];
  for (const pt of outer2D) {
    if (pt[0] >= cutStartX - 1e-6) {
      tipPts.push([pt[0] - cutStartX, pt[1]]);
    }
  }
  // Ensure clean closed left edge at x = 0 from [0, widthMm] to [0, 0]
  const loopPts: Point2D[] = [[0, 0], ...tipPts, [0, widthMm]];
  // Remove consecutive duplicate points
  const deduped: Point2D[] = [];
  for (const p of loopPts) {
    const prev = deduped[deduped.length - 1];
    if (prev === undefined || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-4) {
      deduped.push(p);
    }
  }
  const outerLoop = polygonToCurveLoop(deduped);

  // Collect CW sizing holes that fall strictly inside `[cutStartX + 4, cutL - 6]`
  const holeLoops: PlanarCurve2DSegment[][] = [];
  for (const holePos of belt2D.holePositionsXMm) {
    if (holePos > cutStartX + 5 && holePos < cutL - 8) {
      const localX = holePos - cutStartX;
      const holeR = 2.0;
      // Exact CW circle hole on XZ frame
      holeLoops.push([
        {
          kind: 'circle',
          center: [localX, widthMm * 0.5],
          radius: holeR,
          ccw: false,
        },
      ]);
    }
  }

  const extruded = makeClosedFaceExtrude(kernel, XZ_FRAME, outerLoop, holeLoops, [0, thicknessMm, 0]);
  return placeSolidPart(kernel, extruded, {
    translate: [0, yFrontFaceMm, 0],
    releaseSource: true,
  });
}

/**
 * Build the smooth stadium/oval coiled leather belt loop in the `XY` plane, extruded `+Z` by `widthMm`.
 *
 * The coil forms a realistic worn/studio-coiled leather belt of radius `coilR` and half-straight `halfS`,
 * with its front buckle-fold end terminating cleanly at `(xBuckle, +coilR)` and wrapping clockwise
 * around `+X -> -Y -> -X` to re-enter the buckle from `-X` along `y = +coilR + t + gap`.
 */
function buildCoiledBeltLoop3D(
  kernel: BRepKernel,
  options: {
    readonly widthMm: number;
    readonly thicknessMm: number;
    readonly coilRadiusMm: number;
    readonly halfStraightMm: number;
    readonly startXMm: number;
    readonly endXMm: number;
  },
): ShapeId {
  const { widthMm, thicknessMm: t, coilRadiusMm: R, halfStraightMm: S, startXMm, endXMm } = options;
  const rOut = R + t * 0.5;
  const rIn = R - t * 0.5;

  // Build exact closed ribbon profile in XY plane (CCW):
  // Outer wall runs from (startX, +rOut) -> (+S, +rOut) -> right semicircle (+S+rOut, 0) -> (+S, -rOut)
  //   -> (-S, -rOut) -> left semicircle (-S-rOut, 0) -> (-S, +rOut) -> (endX, +rOut)
  // Then end cap down to (endX, +rIn) and trace inner wall back to (startX, +rIn), closing cap!
  const pStartOut: Vec2 = [startXMm, rOut];
  const pStartIn: Vec2 = [startXMm, rIn];
  const pEndOut: Vec2 = [endXMm, rOut];
  const pEndIn: Vec2 = [endXMm, rIn];

  // Outer path goes clockwise around the belt loop, so to keep the thin ribbon CCW overall
  // we traverse: inner path clockwise (startIn -> +S -> bottom -> -S -> endIn), cap to endOut,
  // then outer path counter-clockwise back (endOut -> -S -> bottom -> +S -> startOut), cap to startIn!
  const segs: PlanarCurve2DSegment[] = [
    // Inner boundary going CW from buckle-fold (+X side) around right -> bottom -> left -> front-left
    { kind: 'line', start: pStartIn, end: [S, rIn] },
    { kind: 'arc', start: [S, rIn], mid: [S + rIn, 0], end: [S, -rIn] },
    { kind: 'line', start: [S, -rIn], end: [-S, -rIn] },
    { kind: 'arc', start: [-S, -rIn], mid: [-S - rIn, 0], end: [-S, rIn] },
    { kind: 'line', start: [-S, rIn], end: pEndIn },
    // Left-front end cap (inside -> outside)
    { kind: 'line', start: pEndIn, end: pEndOut },
    // Outer boundary returning CCW (left -> bottom -> right -> buckle-fold)
    { kind: 'line', start: pEndOut, end: [-S, rOut] },
    { kind: 'arc', start: [-S, rOut], mid: [-S - rOut, 0], end: [-S, -rOut] },
    { kind: 'line', start: [-S, -rOut], end: [S, -rOut] },
    { kind: 'arc', start: [S, -rOut], mid: [S + rOut, 0], end: [S, rOut] },
    { kind: 'line', start: [S, rOut], end: pStartOut },
    // Buckle-fold end cap (outside -> inside)
    { kind: 'line', start: pStartOut, end: pStartIn },
  ];

  return makeClosedFaceExtrude(kernel, XY_FRAME, segs, [], [0, 0, widthMm]);
}

function assertPositiveStrapThickness(thicknessMm: number): void {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0) {
    throw new LeatherPatternError(
      'INVALID_TEMPLATE_PARAMS',
      `Belt leatherThicknessMm (${String(thicknessMm)}) must be a finite positive number in mm.`,
    );
  }
}

/**
 * Build the studio buckled-loop 3D leather belt + sculpted buckle assembly (`R14b`, `LG-1`).
 * Exported standalone so Web Worker bundles can tree-shake `flat-pattern` code cleanly (`P-18`).
 */
export function buildBuckledLoopBelt3D(
  kernel: BRepKernel,
  spec: Omit<Belt3DAssemblySpec, 'displayMode'>,
): Belt3DAssemblyResult {
  if (spec.belt.leatherThicknessMm !== undefined) {
    assertPositiveStrapThickness(spec.belt.leatherThicknessMm);
  }
  const belt2D = buildBeltPattern(spec.belt);
  const leatherSwatch = getLeatherColorSwatch(spec.leatherColorId);
  const buckleStyle = spec.buckleStyle ?? (spec.belt.stylePreset === 'heavy-gun' ? 'roller' : 'heel-bar');
  const hardwareFinish = getBuckleHardwareFinish(
    spec.hardwareFinishId ?? (spec.leatherColorId === 'horween-black-latigo' ? 'pvd-black' : 'natural-brass'),
  );
  const widthMm = spec.belt.widthMm;
  const thicknessMm = belt2D.primaryPattern.leatherThicknessMm;
  assertPositiveStrapThickness(thicknessMm);

  const ownedIds: ShapeId[] = [];
  const parts: Belt3DAssemblyPart[] = [];
  let buckle: Buckle3DBuildResult | null = null;

  const pushPart = (
    partId: string,
    name: string,
    role: Belt3DAssemblyPart['role'],
    shapeId: ShapeId,
    colorHex: string,
    roughness: number,
    metalness: number,
    matrix3x4: AffineMatrix3x4 = IDENTITY_MATRIX_3X4,
    takeOwnership = true,
  ): void => {
    if (takeOwnership) ownedIds.push(shapeId);
    parts.push({
      partId,
      name,
      role,
      shapeId,
      matrix3x4,
      colorHex,
      roughness,
      metalness,
      isValid: kernel.isValidShape(shapeId),
      volumeMm3: kernel.getVolume(shapeId),
      boundingBox: kernel.getBoundingBox(shapeId),
    });
  };

  try {
    buckle = buildBuckle3D(kernel, {
      style: buckleStyle,
      strapWidthMm: widthMm,
      finishId: hardwareFinish.id,
      filletEdges: true,
    });
    const coilR = Math.max(54, widthMm * 1.48);
    const halfS = Math.max(46, widthMm * 1.25);
    const xBuckle = -14.0;
    const chapeLen = Math.min(belt2D.buckleFoldMmF, 52.0);
    const chapeThick = thicknessMm * 0.62;

    pushPart(
      'belt-coil-strap',
      `${leatherSwatch.name} Strap`,
      'strap',
      buildCoiledBeltLoop3D(kernel, {
        widthMm,
        thicknessMm,
        coilRadiusMm: coilR,
        halfStraightMm: halfS,
        startXMm: xBuckle,
        endXMm: xBuckle - 4.0,
      }),
      leatherSwatch.colorHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    pushPart(
      'belt-chape-turnback',
      'Chape Turnback',
      'chape',
      kernel.createBox({
        width: chapeLen,
        depth: chapeThick,
        height: widthMm,
        origin: [xBuckle, coilR - thicknessMm * 0.5 - chapeThick, 0],
      }),
      leatherSwatch.edgeHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const tipSegLen = Math.min(132, Math.max(96, belt2D.tipLengthMmT * 0.85));
    const yTipBack = coilR + thicknessMm * 0.5 + 1.2;
    const tipPlaced = placeSolidPart(
      kernel,
      buildBuckledTipSegment3D(kernel, belt2D, widthMm, thicknessMm, tipSegLen, yTipBack),
      { translate: [xBuckle - 16.0, 0, 0], releaseSource: true },
    );
    pushPart(
      'belt-contoured-tip',
      'Contoured Belt Tip',
      'tip',
      tipPlaced,
      leatherSwatch.colorHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const keeperX = xBuckle + 26.0;
    const keeperW = spec.belt.stylePreset === 'heavy-gun' ? 18.0 : 14.0;
    const keeperWall = Math.min(thicknessMm * 0.7, 2.7);
    pushPart(
      'belt-keeper-loop',
      'Keeper Loop',
      'keeper',
      buildHollowKeeperLoop3D(
        kernel,
        { origin: [keeperX - keeperW * 0.5, 0, 0], xAxis: [0, 1, 0], yAxis: [0, 0, 1], normal: [1, 0, 0] },
        coilR - thicknessMm * 0.5 - chapeThick - 0.8,
        yTipBack + thicknessMm + 0.8,
        -0.8,
        widthMm + 0.8,
        keeperWall,
        [keeperW, 0, 0],
      ),
      leatherSwatch.edgeHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const fastenerXs = [xBuckle + 14.0, xBuckle + 41.0];
    for (let i = 0; i < fastenerXs.length; i += 1) {
      const placedF = placeSolidPart(
        kernel,
        buildDomedFastenerSolid(
          kernel,
          spec.belt.stylePreset === 'heavy-gun' ? 4.8 : 4.2,
          1.3,
          2.1,
          thicknessMm + chapeThick + 0.4,
        ),
        {
          rotateAxis: [1, 0, 0],
          rotateAngleRad: -Math.PI * 0.5,
          translate: [fastenerXs[i]!, coilR - chapeThick * 0.5, widthMm * 0.5],
          releaseSource: true,
        },
      );
      pushPart(
        `belt-chape-fastener-${String(i + 1)}`,
        `Fastener ${String(i + 1)}`,
        'fastener',
        placedF,
        hardwareFinish.colorHex,
        hardwareFinish.roughness,
        hardwareFinish.metalness,
      );
    }

    const buckleMatrix: AffineMatrix3x4 = [
      1, 0, 0, xBuckle,
      0, 0, 1, coilR + thicknessMm * 0.55,
      0, -1, 0, widthMm * 0.5,
    ];
    for (const bPart of buckle.parts) {
      const role: Belt3DAssemblyPart['role'] =
        bPart.role === 'roller' ? 'buckle-roller' : bPart.role === 'tongue' ? 'buckle-tongue' : 'buckle-frame';
      pushPart(bPart.partId, bPart.name, role, bPart.shapeId, bPart.colorHex, bPart.roughness, bPart.metalness, buckleMatrix, false);
    }

    // Rotate assembled showcase belt 180 deg around Z so buckle, fasteners, keeper & English-point tip
    // sit on the front (-Y) side facing the default ISO 45°/31° workbench camera directly.
    const frontFacingParts: Belt3DAssemblyPart[] = parts.map((p) => {
      const m = p.matrix3x4;
      const rotZ180: AffineMatrix3x4 = [
        -m[0], -m[1], -m[2], -m[3],
        -m[4], -m[5], -m[6], -m[7],
        m[8], m[9], m[10], m[11],
      ];
      return { ...p, matrix3x4: rotZ180 };
    });

    const totalVolumeMm3 = frontFacingParts.reduce((sum, p) => sum + p.volumeMm3, 0);
    const allValid = frontFacingParts.every((p) => p.isValid && p.volumeMm3 > 0);
    const buckleRef = buckle;

    return {
      displayMode: 'buckled-loop',
      belt2D,
      leatherSwatch,
      hardwareFinish,
      buckleStyle,
      parts: frontFacingParts,
      allValid,
      totalVolumeMm3,
      releaseAll(): void {
        releaseShapeIds(kernel, ownedIds);
        buckleRef.releaseAll();
      },
    };
  } catch (error: unknown) {
    releaseShapeIds(kernel, ownedIds);
    if (buckle !== null) buckle.releaseAll();
    throw error;
  }
}

/**
 * Build a complete realistic 3D parametric leather belt + sculpted buckle assembly (`R14b`, `LG-1`).
 *
 * Caller MUST invoke `releaseAll()` when finished (`P-13 = 0`).
 */
export function buildBelt3DAssembly(
  kernel: BRepKernel,
  spec: Belt3DAssemblySpec,
): Belt3DAssemblyResult {
  if ((spec.displayMode ?? 'buckled-loop') === 'buckled-loop') {
    return buildBuckledLoopBelt3D(kernel, spec);
  }
  if (spec.belt.leatherThicknessMm !== undefined) {
    assertPositiveStrapThickness(spec.belt.leatherThicknessMm);
  }
  const belt2D = buildBeltPattern(spec.belt);
  const leatherSwatch = getLeatherColorSwatch(spec.leatherColorId);
  const buckleStyle = spec.buckleStyle ?? (spec.belt.stylePreset === 'heavy-gun' ? 'roller' : 'heel-bar');
  const hardwareFinish = getBuckleHardwareFinish(
    spec.hardwareFinishId ?? (spec.leatherColorId === 'horween-black-latigo' ? 'pvd-black' : 'natural-brass'),
  );
  const displayMode: Belt3DDisplayMode = 'flat-pattern';
  const widthMm = spec.belt.widthMm;
  const thicknessMm = belt2D.primaryPattern.leatherThicknessMm;
  assertPositiveStrapThickness(thicknessMm);

  const ownedIds: ShapeId[] = [];
  const parts: Belt3DAssemblyPart[] = [];
  let buckle: Buckle3DBuildResult | null = null;

  const pushPart = (
    partId: string,
    name: string,
    role: Belt3DAssemblyPart['role'],
    shapeId: ShapeId,
    colorHex: string,
    roughness: number,
    metalness: number,
    matrix3x4: AffineMatrix3x4 = IDENTITY_MATRIX_3X4,
    takeOwnership = true,
  ): void => {
    if (takeOwnership) ownedIds.push(shapeId);
    parts.push({
      partId,
      name,
      role,
      shapeId,
      matrix3x4,
      colorHex,
      roughness,
      metalness,
      isValid: kernel.isValidShape(shapeId),
      volumeMm3: kernel.getVolume(shapeId),
      boundingBox: kernel.getBoundingBox(shapeId),
    });
  };

  try {
    buckle = buildBuckle3D(kernel, {
      style: buckleStyle,
      strapWidthMm: widthMm,
      finishId: hardwareFinish.id,
      filletEdges: true,
    });

    // 1:1 FULL-LENGTH MANUFACTURING FLAT BELT + MOUNTED SCULPTED BUCKLE
    const outerLoop = polygonToCurveLoop(belt2D.primaryPattern.netContour);
    const holeLoops = belt2D.primaryPattern.cutHoles.map(polygonToCurveLoop);
    const strapSolid = makeClosedFaceExtrude(kernel, XY_FRAME, outerLoop, holeLoops, [0, 0, thicknessMm]);
    pushPart(
      'belt-strap-flat',
      `${belt2D.primaryPattern.name} (1:1 Full Strap)`,
      'strap',
      strapSolid,
      leatherSwatch.colorHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const chapeLen = belt2D.buckleFoldMmF;
    const chapeThick = thicknessMm * 0.65;
    pushPart(
      'belt-chape-flat',
      'Chape Turnback',
      'chape',
      kernel.createBox({
        width: chapeLen,
        depth: widthMm,
        height: chapeThick,
        origin: [belt2D.buckleFoldMmF, 0, -chapeThick],
      }),
      leatherSwatch.edgeHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const keeperX = belt2D.keeperCenterXMm ?? belt2D.buckleFoldMmF + 26;
    const keeperW = spec.belt.stylePreset === 'heavy-gun' ? 18.0 : 14.0;
    const keeperWall = Math.min(thicknessMm * 0.72, 2.8);
    pushPart(
      'belt-keeper-flat',
      'Keeper Loop',
      'keeper',
      buildHollowKeeperLoop3D(
        kernel,
        { origin: [keeperX - keeperW * 0.5, 0, 0], xAxis: [0, 1, 0], yAxis: [0, 0, 1], normal: [1, 0, 0] },
        -0.6,
        widthMm + 0.6,
        -chapeThick - 0.6,
        thicknessMm + 0.6,
        keeperWall,
        [keeperW, 0, 0],
      ),
      leatherSwatch.edgeHex,
      leatherSwatch.roughness,
      leatherSwatch.metalness,
    );

    const fastenerXs = [belt2D.buckleFoldMmF + 16.0, belt2D.buckleFoldMmF + 39.0];
    for (let i = 0; i < fastenerXs.length; i += 1) {
      const placed = placeSolidPart(
        kernel,
        buildDomedFastenerSolid(
          kernel,
          spec.belt.stylePreset === 'heavy-gun' ? 5.0 : 4.5,
          1.4,
          2.2,
          thicknessMm + chapeThick + 0.4,
        ),
        {
          translate: [
            fastenerXs[i]!,
            widthMm * 0.5,
            (thicknessMm - chapeThick) * 0.5,
          ],
          releaseSource: true,
        },
      );
      pushPart(
        `belt-fastener-${String(i + 1)}`,
        `Fastener ${String(i + 1)}`,
        'fastener',
        placed,
        hardwareFinish.colorHex,
        hardwareFinish.roughness,
        hardwareFinish.metalness,
      );
    }

    const buckleMatrix: AffineMatrix3x4 = [
      1, 0, 0, belt2D.buckleFoldMmF,
      0, 1, 0, widthMm * 0.5,
      0, 0, 1, thicknessMm * 0.5,
    ];
    for (const bPart of buckle.parts) {
      const role: Belt3DAssemblyPart['role'] =
        bPart.role === 'roller' ? 'buckle-roller' : bPart.role === 'tongue' ? 'buckle-tongue' : 'buckle-frame';
      pushPart(bPart.partId, bPart.name, role, bPart.shapeId, bPart.colorHex, bPart.roughness, bPart.metalness, buckleMatrix, false);
    }

    const totalVolumeMm3 = parts.reduce((sum, p) => sum + p.volumeMm3, 0);
    const allValid = parts.every((p) => p.isValid && p.volumeMm3 > 0);
    const buckleRef = buckle;

    return {
      displayMode,
      belt2D,
      leatherSwatch,
      hardwareFinish,
      buckleStyle,
      parts,
      allValid,
      totalVolumeMm3,
      releaseAll(): void {
        releaseShapeIds(kernel, ownedIds);
        buckleRef.releaseAll();
      },
    };
  } catch (error: unknown) {
    releaseShapeIds(kernel, ownedIds);
    if (buckle !== null) buckle.releaseAll();
    throw error;
  }
}
