/**
 * Sculpted 3D Parametric Mechanical Watch Case Builder (`R14b`, `HG-1`, `HG-3`, `LG-5`).
 *
 * Replaces rectangular lug extrusions and test-only case scripts with a reusable, clean-room
 * headless 3D B-Rep watch case assembly sized to house `HG-3` (`Ø36.60 × 4.50 mm` movement)
 * and pair directly with `LG-5` (`20 mm` / `22 mm` leather watch straps):
 *
 * - **Case Middle**: Revolved stepped circular case ring with `Ø36.65 mm` movement seat bore,
 *   4 sculpted tapered curved lugs with rounded tips (zero sharp rectangular blocks!),
 *   coaxial `Ø0.85 mm` spring-bar lug bores, and 3-o'clock crown-tube bore.
 * - **Stepped Chamfered Bezel**: Revolved sloped bezel ring seating cleanly atop the case middle.
 * - **Fluted Winding Crown & Tube**: Revolved knurled/fluted crown + stem tube at 3 o'clock (`+X`).
 * - **Exhibition Screw-Down Caseback**: Stepped screw-down caseback ring with open sapphire
 *   display aperture (showing the `HG-3` 17-jewel movement inside) and 6 radial wrench notches.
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
import { HorologyMathError } from '../iso-286.js';
import { buildWatchGear3D } from '../gears/watch-gear-builder.js';
import { buildFrictionJewelSolid } from '../jewels/jewel-bearings.js';
import { buildWatchMicroScrewSolid } from '../jewels/micro-fasteners.js';
import {
  buildMainspringBarrel,
  buildWatchArbor,
  buildWatchPlateOrBridge,
} from './movement-parts.js';

export type WatchCaseFinishId = 'brushed-steel' | 'rose-gold' | 'yellow-gold' | 'pvd-black' | 'titanium';

export interface WatchCase3DSpec {
  /** Case outer diameter in mm (default `40.0` mm, houses Ø36.60 mm HG-3 movement). */
  readonly caseDiameterMm?: number | undefined;
  /** Movement seat bore inner diameter in mm (default `36.65` mm). */
  readonly movementBoreDiameterMm?: number | undefined;
  /** Case middle wall height in mm (default `6.8` mm). */
  readonly caseMiddleHeightMm?: number | undefined;
  /** Inner lug-to-lug strap opening width in mm (`20.0` or `22.0`, default `20.0`). */
  readonly lugWidthMm?: number | undefined;
  /** Case metallic finish (default `'brushed-steel'`). */
  readonly finishId?: WatchCaseFinishId | undefined;
  /** Whether to include exhibition display aperture on the caseback (default `true`). */
  readonly exhibitionCaseback?: boolean | undefined;
}

export interface WatchCase3DPart {
  readonly partId: string;
  readonly name: string;
  readonly role: 'case-middle' | 'bezel' | 'crown' | 'caseback' | 'crystal';
  readonly shapeId: ShapeId;
  readonly matrix3x4: AffineMatrix3x4;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly isValid: boolean;
  readonly volumeMm3: number;
  readonly boundingBox: BoundingBox;
}

export interface WatchCase3DBuildResult {
  readonly caseDiameterMm: number;
  readonly movementBoreDiameterMm: number;
  readonly lugWidthMm: number;
  readonly totalHeightMm: number;
  readonly springBarAxisYMm: number;
  readonly springBarAxisZMm: number;
  readonly parts: readonly WatchCase3DPart[];
  readonly allValid: boolean;
  readonly totalVolumeMm3: number;
  releaseAll(): void;
}

const IDENTITY_MATRIX: AffineMatrix3x4 = Object.freeze([
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
]);

const XY_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 1, 0],
  normal: [0, 0, 1],
};

const XZ_FRAME: SketchPlaneFrame = {
  origin: [0, 0, 0],
  xAxis: [1, 0, 0],
  yAxis: [0, 0, 1],
  normal: [0, -1, 0],
};

const CASE_FINISH_PALETTE: Readonly<
  Record<WatchCaseFinishId, { readonly colorHex: string; readonly accentHex: string; readonly roughness: number; readonly metalness: number }>
> = Object.freeze({
  'brushed-steel': Object.freeze({ colorHex: '#C4CCD4', accentHex: '#DCE2E8', roughness: 0.28, metalness: 0.88 }),
  'rose-gold': Object.freeze({ colorHex: '#D49A7A', accentHex: '#E0AE92', roughness: 0.22, metalness: 0.90 }),
  'yellow-gold': Object.freeze({ colorHex: '#D8B458', accentHex: '#E6C775', roughness: 0.22, metalness: 0.90 }),
  'pvd-black': Object.freeze({ colorHex: '#2B2F36', accentHex: '#3D424C', roughness: 0.38, metalness: 0.72 }),
  titanium: Object.freeze({ colorHex: '#9BA3AD', accentHex: '#B2BAC4', roughness: 0.36, metalness: 0.82 }),
});

function polyLoop(pts: readonly Vec2[]): PlanarCurve2DSegment[] {
  const segs: PlanarCurve2DSegment[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-6) {
      segs.push({ kind: 'line', start: a, end: b });
    }
  }
  return segs;
}

/**
 * Build one sculpted tapered curved lug solid in the +X/+Y quadrant (inner face flat at `x = lugWidth/2`
 * for exact 20/22 mm strap clearance, outer flank smoothly tapering & sweeping into a rounded tip!).
 */
function buildSculptedLugSolid(
  kernel: BRepKernel,
  caseRadiusMm: number,
  lugWidthMm: number,
  lugTipYMm: number,
  lugHeightMm: number,
): ShapeId {
  const xIn = lugWidthMm * 0.5;
  const rootY = Math.sqrt(Math.max(1, caseRadiusMm * caseRadiusMm - xIn * xIn)) - 2.4;
  const rootWidth = 3.2;
  const tipWidth = 1.9;
  const xOutRoot = xIn + rootWidth;
  const xOutTip = xIn + tipWidth;
  const tipR = tipWidth * 0.46;

  // Smooth CCW footprint in XY:
  // Straight inner strap face at x = xIn from rootY to (lugTipY - tipR),
  // rounded tip arc across [xIn, xOutTip], graceful curved outer flank back to (xOutRoot, rootY).
  const p0: Vec2 = [xIn, rootY];
  const p1: Vec2 = [xOutRoot, rootY];
  const pMidOut: Vec2 = [xIn + rootWidth * 0.78, rootY + (lugTipYMm - rootY) * 0.52];
  const pTipOut: Vec2 = [xOutTip, lugTipYMm - tipR];
  const pTipMid: Vec2 = [xIn + tipWidth * 0.5, lugTipYMm];
  const pTipIn: Vec2 = [xIn, lugTipYMm - tipR];

  const lugLoop: PlanarCurve2DSegment[] = [
    { kind: 'line', start: p0, end: p1 },
    { kind: 'arc', start: p1, mid: pMidOut, end: pTipOut },
    { kind: 'arc', start: pTipOut, mid: pTipMid, end: pTipIn },
    { kind: 'line', start: pTipIn, end: p0 },
  ];

  const face = kernel.createPlanarFaceFromCurveLoops(XY_FRAME, lugLoop, [], 1e-3);
  let extruded: ShapeId | null = null;
  let shifted: ShapeId | null = null;
  try {
    extruded = kernel.extrudeShape(face, [0, 0, lugHeightMm]);
    shifted = kernel.translateShape(extruded, [0, 0, 0.55]);
    const out = shifted;
    shifted = null;
    return out;
  } finally {
    if (shifted !== null) kernel.releaseShape(shifted);
    if (extruded !== null) kernel.releaseShape(extruded);
    kernel.releaseShape(face);
  }
}

/**
 * Build a fluted/knurled watch winding crown & stem tube along +X at `(caseR, 0, midZ)`.
 */
function buildFlutedCrownSolid(
  kernel: BRepKernel,
  caseRadiusMm: number,
  midZMm: number,
): ShapeId {
  const tubeR = 1.65;
  const crownR = 3.1;
  const crownLen = 2.6;
  const fluteCount = 16;

  // Revolved crown profile in XZ plane (revolved around Z, then rotated +90 deg around Y to point +X)
  const profile: Vec2[] = [
    [0.01, 0.0],
    [tubeR, 0.0],
    [tubeR, 1.3],
    [crownR - 0.35, 1.3],
    [crownR, 1.65],
    [crownR, 1.3 + crownLen - 0.45],
    [crownR - 0.55, 1.3 + crownLen],
    [0.01, 1.3 + crownLen],
  ];

  const face = kernel.createPlanarFaceFromCurveLoops(XZ_FRAME, polyLoop(profile), [], 1e-3);
  let rev: ShapeId | null = null;
  let knurled: ShapeId | null = null;
  let rot: ShapeId | null = null;
  const fluteTools: ShapeId[] = [];
  try {
    rev = kernel.revolveShape(face, [0, 0, 0], [0, 0, 1], 2 * Math.PI);
    // Cut 16 longitudinal knurling flutes around the outer crown rim
    for (let i = 0; i < fluteCount; i += 1) {
      const ang = (2 * Math.PI * i) / fluteCount;
      const fx = (crownR + 0.08) * Math.cos(ang);
      const fy = (crownR + 0.08) * Math.sin(ang);
      fluteTools.push(
        kernel.createCylinder({
          radius: 0.24,
          height: crownLen - 0.55,
          origin: [fx, fy, 1.55],
        }),
      );
    }
    knurled = kernel.booleanCut(rev, fluteTools, 1e-4);
    // Rotate +Z -> +X (+pi/2 around Y) and translate to 3 o'clock on case flank
    rot = kernel.rotateShape(knurled, [0, 0, 0], [0, 1, 0], Math.PI * 0.5);
    return kernel.translateShape(rot, [caseRadiusMm - 0.85, 0, midZMm]);
  } finally {
    if (rot !== null) kernel.releaseShape(rot);
    if (knurled !== null) kernel.releaseShape(knurled);
    for (const t of fluteTools) kernel.releaseShape(t);
    if (rev !== null) kernel.releaseShape(rev);
    kernel.releaseShape(face);
  }
}

/**
 * Build a complete sculpted 3D mechanical wristwatch case (`HG-1`, `R14b`) sized to house `HG-3`.
 *
 * World frame: `+Z` = dial up, `+Y` = 12 o'clock lugs, `+X` = 3 o'clock fluted crown.
 * Movement seat spans `Z ∈ [0, caseMiddleHeightMm]` with inner bore `Ø36.65 mm`.
 *
 * Caller MUST invoke `releaseAll()` when finished (`P-13 = 0`).
 */
export function buildWatchCase3D(
  kernel: BRepKernel,
  spec: WatchCase3DSpec = {},
): WatchCase3DBuildResult {
  const caseD = spec.caseDiameterMm ?? 40.0;
  const boreD = spec.movementBoreDiameterMm ?? 36.65;
  const midH = spec.caseMiddleHeightMm ?? 6.8;
  const lugW = spec.lugWidthMm ?? 20.0;
  const finishId: WatchCaseFinishId = spec.finishId ?? 'brushed-steel';
  const exhibitionCaseback = spec.exhibitionCaseback ?? true;

  if (!Number.isFinite(caseD) || caseD < 28 || caseD > 52) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', `Watch caseDiameterMm (${String(caseD)}) must be in [28, 52] mm.`);
  }
  if (!Number.isFinite(boreD) || boreD <= 10 || boreD >= caseD - 1.5) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', `movementBoreDiameterMm (${String(boreD)}) must be < caseDiameterMm - 1.5 mm.`);
  }
  if (!Number.isFinite(lugW) || lugW < 12 || lugW > 28) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', `lugWidthMm (${String(lugW)}) must be in [12, 28] mm.`);
  }

  const palette = CASE_FINISH_PALETTE[finishId];
  const caseR = caseD * 0.5;
  const boreR = boreD * 0.5;
  const lugTipY = caseR + 4.8;
  const springBarAxisYMm = lugTipY - 2.0;
  const springBarAxisZMm = midH * 0.44;
  const bezelH = 2.1;
  const casebackH = 1.65;

  const ownedIds: ShapeId[] = [];
  const parts: WatchCase3DPart[] = [];

  const addPart = (
    partId: string,
    name: string,
    role: WatchCase3DPart['role'],
    shapeId: ShapeId,
    colorHex: string,
    roughness: number,
    metalness: number,
  ): void => {
    ownedIds.push(shapeId);
    parts.push({
      partId,
      name,
      role,
      shapeId,
      matrix3x4: IDENTITY_MATRIX,
      colorHex,
      roughness,
      metalness,
      isValid: kernel.isValidShape(shapeId),
      volumeMm3: kernel.getVolume(shapeId),
      boundingBox: kernel.getBoundingBox(shapeId),
    });
  };

  try {
    // 1. Sculpted Case Middle: stepped circular ring + 4 tapered rounded lugs + spring-bar & crown bores
    const ringProfile: Vec2[] = [
      [boreR, 0.0],
      [caseR - 0.45, 0.0],
      [caseR, 0.65],
      [caseR, midH - 0.65],
      [caseR - 0.35, midH],
      [boreR, midH],
    ];
    let ringFace: ShapeId | null = null;
    let ringSolid: ShapeId | null = null;
    let lugQ1: ShapeId | null = null;
    let lugQ2: ShapeId | null = null;
    let lugQ3: ShapeId | null = null;
    let lugQ4: ShapeId | null = null;
    let caseWithLugs: ShapeId | null = null;
    let movementBoreCut: ShapeId | null = null;
    let barBore12: ShapeId | null = null;
    let barBore6: ShapeId | null = null;
    let crownBore: ShapeId | null = null;
    let caseFinal: ShapeId | null = null;

    try {
      ringFace = kernel.createPlanarFaceFromCurveLoops(XZ_FRAME, polyLoop(ringProfile), [], 1e-3);
      ringSolid = kernel.revolveShape(ringFace, [0, 0, 0], [0, 0, 1], 2 * Math.PI);

      lugQ1 = buildSculptedLugSolid(kernel, caseR, lugW, lugTipY, midH - 1.1);
      lugQ2 = kernel.mirrorShape(lugQ1, [0, 0, 0], [1, 0, 0]).shapeId;
      lugQ3 = kernel.mirrorShape(lugQ1, [0, 0, 0], [0, 1, 0]).shapeId;
      lugQ4 = kernel.mirrorShape(lugQ2, [0, 0, 0], [0, 1, 0]).shapeId;
      caseWithLugs = kernel.booleanFuse(ringSolid, [lugQ1, lugQ2, lugQ3, lugQ4], 1e-4);

      // Re-bore the exact Ø`boreD` movement seat after lug fusion so lug roots never intrude into the movement cavity
      movementBoreCut = kernel.createCylinder({
        radius: boreR,
        height: midH + 2.0,
        origin: [0, 0, -1.0],
      });

      // Coaxial Ø0.85 mm spring-bar bores through 12-o'clock and 6-o'clock lugs + Ø3.6 mm crown tube bore
      const mkXBore = (radius: number, y: number, z: number, xStart: number, len: number): ShapeId => {
        const cyl = kernel.createCylinder({ radius, height: len, origin: [0, 0, 0] });
        let r: ShapeId | null = null;
        try {
          r = kernel.rotateShape(cyl, [0, 0, 0], [0, 1, 0], Math.PI * 0.5);
          return kernel.translateShape(r, [xStart, y, z]);
        } finally {
          if (r !== null) kernel.releaseShape(r);
          kernel.releaseShape(cyl);
        }
      };

      barBore12 = mkXBore(0.425, springBarAxisYMm, springBarAxisZMm, -(caseR + 2), 2 * (caseR + 2));
      barBore6 = mkXBore(0.425, -springBarAxisYMm, springBarAxisZMm, -(caseR + 2), 2 * (caseR + 2));
      crownBore = mkXBore(1.8, 0, midH * 0.5, boreR - 0.6, caseR - boreR + 2.0);
      caseFinal = kernel.booleanCut(
        caseWithLugs,
        [movementBoreCut, barBore12, barBore6, crownBore],
        1e-4,
      );

      const caseMidId = caseFinal;
      caseFinal = null;
      addPart('hg1-case-middle', `Watch Case Ø${caseD.toFixed(1)}`, 'case-middle', caseMidId, palette.colorHex, palette.roughness, palette.metalness);
    } finally {
      if (caseFinal !== null) kernel.releaseShape(caseFinal);
      if (crownBore !== null) kernel.releaseShape(crownBore);
      if (barBore6 !== null) kernel.releaseShape(barBore6);
      if (barBore12 !== null) kernel.releaseShape(barBore12);
      if (movementBoreCut !== null) kernel.releaseShape(movementBoreCut);
      if (caseWithLugs !== null) kernel.releaseShape(caseWithLugs);
      if (lugQ4 !== null) kernel.releaseShape(lugQ4);
      if (lugQ3 !== null) kernel.releaseShape(lugQ3);
      if (lugQ2 !== null) kernel.releaseShape(lugQ2);
      if (lugQ1 !== null) kernel.releaseShape(lugQ1);
      if (ringSolid !== null) kernel.releaseShape(ringSolid);
      if (ringFace !== null) kernel.releaseShape(ringFace);
    }

    // 2. Stepped Chamfered Bezel Ring sitting cleanly on top (Z = midH .. midH + bezelH)
    const bezelInnerR = Math.min(boreR - 1.4, caseR - 2.9);
    const bezelProfile: Vec2[] = [
      [bezelInnerR, midH],
      [caseR - 0.15, midH],
      [caseR - 0.15, midH + 0.75],
      [caseR - 1.15, midH + bezelH],
      [bezelInnerR + 0.25, midH + bezelH],
      [bezelInnerR, midH + bezelH - 0.35],
    ];
    const bzFace = kernel.createPlanarFaceFromCurveLoops(XZ_FRAME, polyLoop(bezelProfile), [], 1e-3);
    let bzSolid: ShapeId | null = null;
    try {
      bzSolid = kernel.revolveShape(bzFace, [0, 0, 0], [0, 0, 1], 2 * Math.PI);
    } finally {
      kernel.releaseShape(bzFace);
    }
    addPart('hg1-bezel', 'Bezel', 'bezel', bzSolid, palette.accentHex, Math.max(0.15, palette.roughness - 0.08), palette.metalness);

    // 3. Fluted Winding Crown at 3 o'clock (+X)
    const crownSolid = buildFlutedCrownSolid(kernel, caseR, midH * 0.5);
    addPart('hg1-crown', 'Fluted Crown', 'crown', crownSolid, palette.accentHex, Math.max(0.16, palette.roughness - 0.06), palette.metalness);

    // 4. Exhibition Screw-Down Caseback with 6 Wrench Notches (Z = -casebackH .. 0)
    const cbOuterR = caseR - 0.45;
    const cbWindowR = exhibitionCaseback ? boreR - 2.4 : 0.02;
    const cbProfile: Vec2[] = [
      [cbWindowR, -casebackH],
      [cbOuterR - 0.75, -casebackH],
      [cbOuterR, -casebackH + 0.65],
      [cbOuterR, 0.0],
      [cbWindowR, 0.0],
    ];
    let cbFace: ShapeId | null = null;
    let cbRev: ShapeId | null = null;
    const notchTools: ShapeId[] = [];
    let cbFinal: ShapeId | null = null;
    try {
      cbFace = kernel.createPlanarFaceFromCurveLoops(XZ_FRAME, polyLoop(cbProfile), [], 1e-3);
      cbRev = kernel.revolveShape(cbFace, [0, 0, 0], [0, 0, 1], 2 * Math.PI);
      const notchR = cbOuterR - 1.35;
      for (let i = 0; i < 6; i += 1) {
        const ang = (Math.PI * i) / 3;
        const box = kernel.createBox({
          width: 1.5,
          depth: 1.8,
          height: 0.75,
          origin: [notchR - 0.75, -0.9, -casebackH - 0.1],
        });
        try {
          notchTools.push(kernel.rotateShape(box, [0, 0, 0], [0, 0, 1], ang));
        } finally {
          kernel.releaseShape(box);
        }
      }
      cbFinal = kernel.booleanCut(cbRev, notchTools, 1e-4);
      const outCb = cbFinal;
      cbFinal = null;
      addPart(
        'hg1-caseback',
        exhibitionCaseback ? 'Exhibition Screw-Down Caseback (6 Notches)' : 'Solid Screw-Down Caseback',
        'caseback',
        outCb,
        palette.colorHex,
        palette.roughness,
        palette.metalness,
      );
    } finally {
      if (cbFinal !== null) kernel.releaseShape(cbFinal);
      for (const n of notchTools) kernel.releaseShape(n);
      if (cbRev !== null) kernel.releaseShape(cbRev);
      if (cbFace !== null) kernel.releaseShape(cbFace);
    }

    const totalVolumeMm3 = parts.reduce((sum, p) => sum + p.volumeMm3, 0);
    const allValid = parts.every((p) => p.isValid && p.volumeMm3 > 0);

    return {
      caseDiameterMm: caseD,
      movementBoreDiameterMm: boreD,
      lugWidthMm: lugW,
      totalHeightMm: midH + bezelH + casebackH,
      springBarAxisYMm,
      springBarAxisZMm,
      parts,
      allValid,
      totalVolumeMm3,
      releaseAll(): void {
        for (let i = ownedIds.length - 1; i >= 0; i -= 1) {
          kernel.releaseShape(ownedIds[i]!);
        }
        ownedIds.length = 0;
      },
    };
  } catch (error: unknown) {
    for (let i = ownedIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(ownedIds[i]!);
    }
    ownedIds.length = 0;
    throw error;
  }
}

export interface WatchMovement3DInstance {
  readonly instanceId: string;
  readonly matrix3x4: AffineMatrix3x4;
}

export interface WatchMovement3DPartGroup {
  readonly partId: string;
  readonly name: string;
  readonly shapeId: ShapeId;
  readonly colorHex: string;
  readonly roughness: number;
  readonly metalness: number;
  readonly instances: readonly WatchMovement3DInstance[];
}

export interface WatchMovement3DBuildResult {
  readonly caliberName: string;
  readonly mainplateDiameterMm: number;
  readonly totalHeightMm: number;
  readonly jewelCount: number;
  readonly groups: readonly WatchMovement3DPartGroup[];
  readonly allValid: boolean;
  readonly totalVolumeMm3: number;
  releaseAll(): void;
}

function zPose(x: number, y: number, z: number): AffineMatrix3x4 {
  return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
}

function curvedBridgeLoop(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  rIn: number,
  bulgeSide: 'top' | 'right' | 'bottom',
  bulge: number,
): PlanarCurve2DSegment[] {
  const r = Math.min(rIn, (xMax - xMin) * 0.35, (yMax - yMin) * 0.35);
  const k = Math.SQRT1_2;
  const xm = (xMin + xMax) * 0.5;
  const ym = (yMin + yMax) * 0.5;
  return [
    bulgeSide === 'bottom'
      ? { kind: 'arc', start: [xMin + r, yMin], mid: [xm, yMin - bulge], end: [xMax - r, yMin] }
      : { kind: 'line', start: [xMin + r, yMin], end: [xMax - r, yMin] },
    { kind: 'arc', start: [xMax - r, yMin], mid: [xMax - r + r * k, yMin + r - r * k], end: [xMax, yMin + r] },
    bulgeSide === 'right'
      ? { kind: 'arc', start: [xMax, yMin + r], mid: [xMax + bulge, ym], end: [xMax, yMax - r] }
      : { kind: 'line', start: [xMax, yMin + r], end: [xMax, yMax - r] },
    { kind: 'arc', start: [xMax, yMax - r], mid: [xMax - r + r * k, yMax - r + r * k], end: [xMax - r, yMax] },
    bulgeSide === 'top'
      ? { kind: 'arc', start: [xMax - r, yMax], mid: [xm, yMax + bulge], end: [xMin + r, yMax] }
      : { kind: 'line', start: [xMax - r, yMax], end: [xMin + r, yMax] },
    { kind: 'arc', start: [xMin + r, yMax], mid: [xMin + r - r * k, yMax - r + r * k], end: [xMin, yMax - r] },
    { kind: 'line', start: [xMin, yMax - r], end: [xMin, yMin + r] },
    { kind: 'arc', start: [xMin, yMin + r], mid: [xMin + r - r * k, yMin + r - r * k], end: [xMin + r, yMin] },
  ];
}

function buildSpokedBalanceRing(
  kernel: BRepKernel,
  outerR: number,
  innerR: number,
  hubR: number,
  boreR: number,
  thick: number,
): ShapeId {
  const holes: PlanarCurve2DSegment[][] = [[{ kind: 'circle', center: [0, 0], radius: boreR, ccw: false }]];
  const step = (2 * Math.PI) / 3;
  const ah = Math.asin(0.14 / hubR);
  const ar = Math.asin(0.14 / innerR);
  for (let i = 0; i < 3; i += 1) {
    const b = i * step;
    const am = b + step * 0.5;
    const pRE: Vec2 = [innerR * Math.cos(b + step - ar), innerR * Math.sin(b + step - ar)];
    const pRM: Vec2 = [innerR * Math.cos(am), innerR * Math.sin(am)];
    const pRS: Vec2 = [innerR * Math.cos(b + ar), innerR * Math.sin(b + ar)];
    const pHS: Vec2 = [hubR * Math.cos(b + ah), hubR * Math.sin(b + ah)];
    const pHM: Vec2 = [hubR * Math.cos(am), hubR * Math.sin(am)];
    const pHE: Vec2 = [hubR * Math.cos(b + step - ah), hubR * Math.sin(b + step - ah)];
    holes.push([
      { kind: 'arc', start: pRE, mid: pRM, end: pRS },
      { kind: 'line', start: pRS, end: pHS },
      { kind: 'arc', start: pHS, mid: pHM, end: pHE },
      { kind: 'line', start: pHE, end: pRE },
    ]);
  }
  const face = kernel.createPlanarFaceFromCurveLoops(
    XY_FRAME,
    [{ kind: 'circle', center: [0, 0], radius: outerR, ccw: true }],
    holes,
    1e-4,
  );
  try {
    return kernel.extrudeShape(face, [0, 0, thick]);
  } finally {
    kernel.releaseShape(face);
  }
}

/**
 * Lean, bundle-friendly 3D visual builder for the full `SJ-HG3-16.5L` 17-jewel hand-wound
 * mechanical watch movement (`Ø36.60 × 4.50 mm`): mainplate, 3 sculpted curved bridges,
 * mainspring barrel, 4-stage spoked brass going train, 3-spoke oscillating balance wheel,
 * 17 crimson synthetic-ruby jewels, arbors, and blued micro-screws (`P-13 = 0`).
 */
export function buildWatchMovement3D(
  kernel: BRepKernel,
  zOffsetMm = 0,
): WatchMovement3DBuildResult {
  const ownedIds: ShapeId[] = [];
  const groups: WatchMovement3DPartGroup[] = [];
  let totalVolumeMm3 = 0;
  let allValid = true;

  const pushGroup = (
    partId: string,
    name: string,
    shapeId: ShapeId,
    colorHex: string,
    roughness: number,
    metalness: number,
    instances: readonly WatchMovement3DInstance[],
  ): void => {
    ownedIds.push(shapeId);
    if (!kernel.isValidShape(shapeId)) allValid = false;
    totalVolumeMm3 += kernel.getVolume(shapeId) * instances.length;
    groups.push({ partId, name, shapeId, colorHex, roughness, metalness, instances });
  };

  try {
    const d2r = Math.PI / 180;
    const barrelXY: Vec2 = [-5.52, 0];
    const centerXY: Vec2 = [0, 0];
    const thirdXY: Vec2 = [3.6 * Math.cos(20 * d2r), 3.6 * Math.sin(20 * d2r)];
    const fourthXY: Vec2 = [thirdXY[0] + 3.4 * Math.cos(-25 * d2r), thirdXY[1] + 3.4 * Math.sin(-25 * d2r)];
    const escapeXY: Vec2 = [fourthXY[0] + 2.2 * Math.cos(-70 * d2r), fourthXY[1] + 2.2 * Math.sin(-70 * d2r)];
    const palletXY: Vec2 = [escapeXY[0] + 2.6 * Math.cos(-115 * d2r), escapeXY[1] + 2.6 * Math.sin(-115 * d2r)];
    const balanceXY: Vec2 = [palletXY[0] + 2.75 * Math.cos(-115 * d2r), palletXY[1] + 2.75 * Math.sin(-115 * d2r)];

    const jewelAxes: readonly Vec2[] = [centerXY, thirdXY, fourthXY, escapeXY, palletXY, balanceXY];
    const screws: readonly Vec2[] = [[-11.8, -1.6], [0.6, 5.8], [8.6, 5.2], [12.0, 1.8], [-3.8, -10.8], [7.2, -10.4]];

    // Mainplate + 3 sculpted curved horological bridges (German silver / rhodium)
    const mp = buildWatchPlateOrBridge(kernel, {
      kind: 'mainplate',
      thicknessMm: 1.45,
      outerLoop: [{ kind: 'circle', center: [0, 0], radius: 18.3, ccw: true }],
      jewelHoles: [
        { id: 'brl', centerXY: barrelXY, boreDiameterMm: 1.8 },
        ...jewelAxes.map((xy, i) => ({ id: `j${String(i)}`, centerXY: xy, boreDiameterMm: 1.05 })),
      ],
      steadyPins: [],
      screwHoles: screws.map((xy, i) => ({ id: `s${String(i)}`, centerXY: xy, boreDiameterMm: 1.0, role: 'tapped' as const })),
    });
    pushGroup('hg3-mainplate', 'Mainplate Ø36.60', mp.shapeId, '#c5c1ae', 0.34, 0.78, [
      { instanceId: 'mp-1', matrix3x4: zPose(0, 0, zOffsetMm) },
    ]);

    const brlBridge = buildWatchPlateOrBridge(kernel, {
      kind: 'bridge',
      thicknessMm: 0.85,
      outerLoop: curvedBridgeLoop(-13.5, 1.8, -3.2, 7.6, 1.3, 'top', 1.8),
      jewelHoles: [
        { id: 'b1', centerXY: barrelXY, boreDiameterMm: 1.8 },
        { id: 'b2', centerXY: centerXY, boreDiameterMm: 1.22 },
      ],
      steadyPins: [],
      screwHoles: screws.slice(0, 2).map((xy, i) => ({ id: `bs${String(i)}`, centerXY: xy, boreDiameterMm: 1.25, role: 'clearance' as const })),
    });
    pushGroup('hg3-bridge-barrel', 'Sculpted Barrel Bridge', brlBridge.shapeId, '#d6dbe2', 0.24, 0.86, [
      { instanceId: 'brg-brl', matrix3x4: zPose(0, 0, 3.65 + zOffsetMm) },
    ]);

    const trnBridge = buildWatchPlateOrBridge(kernel, {
      kind: 'bridge',
      thicknessMm: 0.85,
      outerLoop: curvedBridgeLoop(2.4, 13.6, -3.1, 6.8, 1.3, 'right', 1.6),
      jewelHoles: [thirdXY, fourthXY, escapeXY].map((xy, i) => ({ id: `t${String(i)}`, centerXY: xy, boreDiameterMm: 1.02 })),
      steadyPins: [],
      screwHoles: screws.slice(2, 4).map((xy, i) => ({ id: `ts${String(i)}`, centerXY: xy, boreDiameterMm: 1.05, role: 'clearance' as const })),
    });
    pushGroup('hg3-bridge-train', 'Sculpted Train Bridge', trnBridge.shapeId, '#d6dbe2', 0.24, 0.86, [
      { instanceId: 'brg-trn', matrix3x4: zPose(0, 0, 3.65 + zOffsetMm) },
    ]);

    const balCock = buildWatchPlateOrBridge(kernel, {
      kind: 'cock',
      thicknessMm: 0.85,
      outerLoop: curvedBridgeLoop(-5.5, 8.8, -13.5, -3.6, 1.3, 'bottom', 1.5),
      jewelHoles: [palletXY, balanceXY].map((xy, i) => ({ id: `c${String(i)}`, centerXY: xy, boreDiameterMm: 1.05 })),
      steadyPins: [],
      screwHoles: screws.slice(4, 6).map((xy, i) => ({ id: `cs${String(i)}`, centerXY: xy, boreDiameterMm: 0.9, role: 'clearance' as const })),
    });
    pushGroup('hg3-cock-balance', 'Sculpted Balance Cock', balCock.shapeId, '#d6dbe2', 0.24, 0.86, [
      { instanceId: 'cock-bal', matrix3x4: zPose(0, 0, 3.65 + zOffsetMm) },
    ]);

    // Mainspring Barrel + 4-stage spoked watch brass going train + steel pinions + 3-spoke balance wheel
    const barrelDrum = buildMainspringBarrel(kernel, {
      outerDiameterMm: 9.2,
      wallThicknessMm: 0.45,
      internalHeightMm: 0.85,
      floorThicknessMm: 0.23,
      arborBoreDiameterMm: 1.6,
    });
    pushGroup('hg3-barrel-drum', 'Mainspring Barrel Drum', barrelDrum.shapeId, '#d8b44c', 0.26, 0.86, [
      { instanceId: 'brl-drm', matrix3x4: zPose(barrelXY[0], barrelXY[1], 2.48 + zOffsetMm) },
    ]);

    const gearSpecs: readonly [string, string, number, number, number, number, number, Vec2, number, string, number, number, number][] = [
      ['hg3-barrel-80t', 'Barrel 80T', 0.12, 80, 12, 0.3, 1.6, barrelXY, 1.6, '#d4af37', 0, 0, 0],
      ['hg3-center-64t', 'Center 64T', 0.1, 64, 8, 0.24, 0.44, centerXY, 2.15, '#d4af37', 0.96, 0.36, 0.24],
      ['hg3-third-75t', 'Third 75T', 0.08, 75, 10, 0.22, 0.24, thirdXY, 2.62, '#d4af37', 0.78, 0.32, 0.2],
      ['hg3-fourth-80t', 'Fourth 80T', 0.05, 80, 8, 0.2, 0.24, fourthXY, 3.06, '#d4af37', 0.68, 0.26, 0.16],
      ['hg3-escape-15t', 'Escape 15T', 0.22, 15, 8, 0.22, 0.28, escapeXY, 2.15, '#b5c2d1', 0.7, 0.28, 0.18],
    ];
    for (const [id, name, mod, teeth, mate, th, bore, xy, z, col, hub, rim, spk] of gearSpecs) {
      const g = buildWatchGear3D(kernel, {
        mode: 'ogival',
        role: 'wheel',
        moduleMm: mod,
        teeth,
        matingTeeth: mate,
        thicknessMm: th,
        boreDiameterMm: bore,
        ...(hub > 0 ? { spokes: { count: 5, hubDiameterMm: hub, rimWidthMm: rim, spokeWidthMm: spk } } : {}),
      });
      pushGroup(id, name, g.shapeId, col, 0.24, 0.88, [{ instanceId: `${id}-i`, matrix3x4: zPose(xy[0], xy[1], z + zOffsetMm) }]);
    }

    const balWheel = buildSpokedBalanceRing(kernel, 2.35, 1.9, 0.44, 0.16, 0.26);
    pushGroup('hg3-balance-wheel', '3-Spoke Oscillating Balance Wheel', balWheel, '#e0bc52', 0.22, 0.90, [
      { instanceId: 'bal-whl', matrix3x4: zPose(balanceXY[0], balanceXY[1], 3.1 + zOffsetMm) },
    ]);

    // Stepped arbors, 17 crimson synthetic-ruby jewels, and blued steel bridge screws
    const arbor = buildWatchArbor(kernel, {
      steps: [
        { id: 'lp', diameterMm: 0.16, lengthMm: 1.15, role: 'pivot' },
        { id: 'st', diameterMm: 0.28, lengthMm: 1.85, role: 'wheel_seat' },
        { id: 'up', diameterMm: 0.16, lengthMm: 0.72, role: 'pivot' },
      ],
      origin: [0, 0, 0.42],
    });
    pushGroup('hg3-arbors', 'Stepped Steel Arbors', arbor.shapeId, '#9aa8ba', 0.26, 0.88,
      jewelAxes.map((xy, i) => ({ instanceId: `arb-${String(i)}`, matrix3x4: zPose(xy[0], xy[1], zOffsetMm) })),
    );

    const jewel = buildFrictionJewelSolid(kernel, {
      id: 'hg3-j', jewelOdMm: 1.0, jewelThicknessMm: 0.24, jewelHoleDiameterMm: 0.16, pivotDiameterMm: 0.15, hasOilSink: true,
    });
    pushGroup('hg3-jewels', '17 Synthetic-Ruby Jewels', jewel.shapeId, '#c81d4e', 0.14, 0.12, [
      ...jewelAxes.flatMap((xy, i) => [
        { instanceId: `jl-${String(i)}`, matrix3x4: zPose(xy[0], xy[1], 0.45 + zOffsetMm) },
        { instanceId: `ju-${String(i)}`, matrix3x4: zPose(xy[0], xy[1], 3.85 + zOffsetMm) },
      ]),
      { instanceId: 'jc-l', matrix3x4: zPose(balanceXY[0], balanceXY[1], 0.12 + zOffsetMm) },
      { instanceId: 'jc-u', matrix3x4: zPose(balanceXY[0], balanceXY[1], 4.22 + zOffsetMm) },
      { instanceId: 'jp-1', matrix3x4: zPose(palletXY[0] - 0.5, palletXY[1] + 0.5, 2.45 + zOffsetMm) },
      { instanceId: 'jp-2', matrix3x4: zPose(palletXY[0] + 0.5, palletXY[1] - 0.5, 2.45 + zOffsetMm) },
      { instanceId: 'ji-1', matrix3x4: zPose(balanceXY[0] + 0.45, balanceXY[1] + 0.35, 2.66 + zOffsetMm) },
    ]);

    const screw = buildWatchMicroScrewSolid(kernel, 'S1.0', 2.8);
    pushGroup('hg3-screws', 'Blued Steel Bridge Screws', screw.shapeId, '#2b5da8', 0.22, 0.86,
      screws.map((xy, i) => ({ instanceId: `scr-${String(i)}`, matrix3x4: zPose(xy[0], xy[1], 3.9 + zOffsetMm) })),
    );

    return {
      caliberName: 'SJ-HG3-16.5L',
      mainplateDiameterMm: 36.6,
      totalHeightMm: 4.5,
      jewelCount: 17,
      groups,
      allValid,
      totalVolumeMm3,
      releaseAll(): void {
        for (let i = ownedIds.length - 1; i >= 0; i -= 1) {
          kernel.releaseShape(ownedIds[i]!);
        }
        ownedIds.length = 0;
      },
    };
  } catch (error: unknown) {
    for (let i = ownedIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(ownedIds[i]!);
    }
    ownedIds.length = 0;
    throw error;
  }
}
