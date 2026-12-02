/**
 * 1-Click Calibration Coupon Generator (`OR-15`, `MEASUREMENT-KIT.md`, `R16` §3.5, `H9-T3`).
 *
 * Pure headless builders emitting ready-to-export 2D (`Export2DDocument`) and watertight
 * 3D (`TessellatedMesh`) calibration coupons with exact nominal dimensions and zero OCCT dependency:
 *  - `'laser-kerf-test-1'`: `50.00 × 50.00 mm` plug + `50.00 × 50.00 mm` window (`0.00 mm` kerf).
 *  - `'mold-cast-bar-test-2'`: `50.00 × 12.00 × 3.00/6.00 mm` stepped bar with `Ø6.00 mm` bore & `2.0°` draft.
 *  - `'printer-xyz-cube-3dp'`: `20.00 × 20.00 × 20.00 mm` cube with `Ø10.00 mm` Z/X bores & `45°` overhang notch.
 *  - `'cnc-pocket-boss-test-6'`: `50.00 × 50.00 × 12.00 mm` CNC pocket/boss test coupon.
 */

import type { BoundingBox, TessellatedMesh, Vec2, Vec3 } from '@sjcad/kernel';
import type { Contour2D, Export2DDocument } from '../2d/export-2d-ir.js';

export type CalibrationCouponId =
  | 'laser-kerf-test-1'
  | 'mold-cast-bar-test-2'
  | 'printer-xyz-cube-3dp'
  | 'cnc-pocket-boss-test-6';

export interface CalibrationCouponSpec {
  readonly id: CalibrationCouponId;
  readonly displayName: string;
  readonly measurementKitRef: string;
  readonly nominalBoundsMm: BoundingBox;
  readonly nominalFeatures: Readonly<Record<string, number>>;
  readonly notes: string;
  readonly document2D?: Export2DDocument | undefined;
  readonly mesh3D?: TessellatedMesh | undefined;
}

function makeRectContour(
  id: string,
  role: 'outer' | 'hole',
  x0: number,
  y0: number,
  w: number,
  h: number,
): Contour2D {
  const x1 = x0 + w;
  const y1 = y0 + h;
  const pts: readonly Vec2[] =
    role === 'outer'
      ? [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
        ]
      : [
          [x0, y0],
          [x0, y1],
          [x1, y1],
          [x1, y0],
        ];
  return {
    id,
    role,
    nestingDepth: role === 'outer' ? 0 : 1,
    closed: true,
    curves: [
      { kind: 'line', start: pts[0]!, end: pts[1]! },
      { kind: 'line', start: pts[1]!, end: pts[2]! },
      { kind: 'line', start: pts[2]!, end: pts[3]! },
      { kind: 'line', start: pts[3]!, end: pts[0]! },
    ],
  };
}

/** Mutable triangle-mesh builder guaranteeing outward unit face normals & flat typed arrays. */
class IndexedMeshBuilder {
  readonly #verts: number[] = [];
  readonly #tris: number[] = [];

  addVertex(x: number, y: number, z: number): number {
    const idx = this.#verts.length / 3;
    this.#verts.push(x, y, z);
    return idx;
  }

  addTri(a: number, b: number, c: number): void {
    this.#tris.push(a, b, c);
  }

  addQuad(a: number, b: number, c: number, d: number): void {
    this.#tris.push(a, b, c, a, c, d);
  }

  build(): TessellatedMesh {
    const triCount = this.#tris.length / 3;
    const positions = new Float32Array(triCount * 9);
    const normals = new Float32Array(triCount * 9);
    const indices = new Uint32Array(triCount * 3);

    for (let t = 0; t < triCount; t += 1) {
      const ia = this.#tris[t * 3]! * 3;
      const ib = this.#tris[t * 3 + 1]! * 3;
      const ic = this.#tris[t * 3 + 2]! * 3;

      const ax = this.#verts[ia]!;
      const ay = this.#verts[ia + 1]!;
      const az = this.#verts[ia + 2]!;
      const bx = this.#verts[ib]!;
      const by = this.#verts[ib + 1]!;
      const bz = this.#verts[ib + 2]!;
      const cx = this.#verts[ic]!;
      const cy = this.#verts[ic + 1]!;
      const cz = this.#verts[ic + 2]!;

      const ux = bx - ax;
      const uy = by - ay;
      const uz = bz - az;
      const vx = cx - ax;
      const vy = cy - ay;
      const vz = cz - az;
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      const unx = nx / len;
      const uny = ny / len;
      const unz = nz / len;

      const base = t * 9;
      positions[base] = ax;
      positions[base + 1] = ay;
      positions[base + 2] = az;
      positions[base + 3] = bx;
      positions[base + 4] = by;
      positions[base + 5] = bz;
      positions[base + 6] = cx;
      positions[base + 7] = cy;
      positions[base + 8] = cz;

      for (let v = 0; v < 3; v += 1) {
        normals[base + v * 3] = unx;
        normals[base + v * 3 + 1] = uny;
        normals[base + v * 3 + 2] = unz;
        indices[t * 3 + v] = t * 3 + v;
      }
    }

    return {
      positions,
      normals,
      indices,
      vertexCount: triCount * 3,
      triangleCount: triCount,
    };
  }
}

/**
 * Sample N perimeter points CCW around an axis-aligned rectangle `[x0, x1] × [y0, y1]`
 * with `m = N / 4` subdivisions per side, starting at the bottom-left corner `(x0, y0)`.
 * Ordering matches a CCW circle starting at angle `-3π/4` so radial quads never twist.
 */
function sampleRectPerimeterCcw(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  perSide: number,
): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < perSide; i += 1) {
    const t = i / perSide;
    pts.push([x0 + t * (x1 - x0), y0]);
  }
  for (let i = 0; i < perSide; i += 1) {
    const t = i / perSide;
    pts.push([x1, y0 + t * (y1 - y0)]);
  }
  for (let i = 0; i < perSide; i += 1) {
    const t = i / perSide;
    pts.push([x1 - t * (x1 - x0), y1]);
  }
  for (let i = 0; i < perSide; i += 1) {
    const t = i / perSide;
    pts.push([x0, y1 - t * (y1 - y0)]);
  }
  return pts;
}

/**
 * Sample N circle points CCW starting at `-3π/4` so point `k` aligns radially with
 * `sampleRectPerimeterCcw(..., N / 4)[k]`.
 */
function sampleCircleCcw(cx: number, cy: number, radius: number, count: number): Vec2[] {
  const pts: Vec2[] = [];
  const startAngle = (-3 * Math.PI) / 4;
  for (let i = 0; i < count; i += 1) {
    const a = startAngle + (i / count) * 2 * Math.PI;
    pts.push([cx + Math.cos(a) * radius, cy + Math.sin(a) * radius]);
  }
  return pts;
}

/**
 * Build Test 1 — Laser Kerf Calibration Coupon (`50.00 × 50.00 mm` plug + `50.00 × 50.00 mm` window,
 * `0.00 mm` kerf; `K = (H - P) / 2`).
 */
export function buildLaserKerfCoupon(): CalibrationCouponSpec {
  const doc: Export2DDocument = {
    name: 'laser-kerf-test-1',
    units: 'mm',
    precisionProfile: 'leather',
    bounds: { min: [0, 0], max: [130, 70] },
    layers: [
      {
        name: 'CUT',
        operation: 'cut',
        contours: [
          // 50.00 x 50.00 mm inner window inside 70.00 x 70.00 mm frame
          makeRectContour('window-50mm', 'hole', 10, 10, 50, 50),
          makeRectContour('window-frame-70mm', 'outer', 0, 0, 70, 70),
          // Separate 50.00 x 50.00 mm dropped calibration plug placed 10 mm to the right
          makeRectContour('plug-50mm', 'outer', 80, 10, 50, 50),
        ],
      },
    ],
    annotations: [
      { text: 'TEST 1: 50.00mm WINDOW & PLUG (0 KERF)', position: [2, 74], heightMm: 3, operation: 'engrave' },
    ],
  };

  return {
    id: 'laser-kerf-test-1',
    displayName: 'Laser Kerf Calibration Coupon (Test 1 — 50×50 mm)',
    measurementKitRef: 'MEASUREMENT-KIT.md Test 1',
    nominalBoundsMm: { min: [0, 0, 0], max: [130, 70, 0] },
    nominalFeatures: {
      windowWidthMm: 50,
      windowHeightMm: 50,
      plugWidthMm: 50,
      plugHeightMm: 50,
      kerfMm: 0,
    },
    notes: 'Cut at 0.00 mm kerf compensation; measure window H and dropped plug P to compute K = (H - P) / 2.',
    document2D: doc,
  };
}

/**
 * Build Test 2 — Mold / Investment Casting Stepped Bar (`50.00 × 12.00 × 3.00/6.00 mm`)
 * with `Ø6.00 mm` vertical through-bore in the `6.00 mm` step and `2.0°` outward draft
 * on external walls (`1.0000×` unscaled watertight 2-manifold mesh).
 */
export function buildMoldCastBarCoupon(): CalibrationCouponSpec {
  const mb = new IndexedMeshBuilder();
  const perSide = 8;
  const ringN = perSide * 4; // 32 segments
  const draftTan = Math.tan((2 * Math.PI) / 180);
  const d6 = 6 * draftTan; // inset at Z = 6 mm
  const d3 = 3 * draftTan; // inset at Z = 3 mm

  // Left half (X: [0, 25], Y: [0, 12], Z: [0, 6]) with Ø6.00 mm through-bore at (12.5, 6.0)
  const leftBotOuterPts = sampleRectPerimeterCcw(0, 0, 25, 12, perSide);
  const leftTopOuterPts = sampleRectPerimeterCcw(d6, d6, 25 - d6, 12 - d6, perSide);
  // Intermediate Z=3 ring along left outer perimeter (seam edge X=25 connects cleanly to right half)
  const leftMidOuterPts = sampleRectPerimeterCcw(d3, d3, 25, 12 - d3, perSide);
  const borePts = sampleCircleCcw(12.5, 6.0, 3.0, ringN);

  const lBotOut: number[] = [];
  const lMidOut: number[] = [];
  const lTopOut: number[] = [];
  const boreBot: number[] = [];
  const boreTop: number[] = [];

  for (let i = 0; i < ringN; i += 1) {
    lBotOut.push(mb.addVertex(leftBotOuterPts[i]![0], leftBotOuterPts[i]![1], 0));
    lMidOut.push(mb.addVertex(leftMidOuterPts[i]![0], leftMidOuterPts[i]![1], 3));
    lTopOut.push(mb.addVertex(leftTopOuterPts[i]![0], leftTopOuterPts[i]![1], 6));
    boreBot.push(mb.addVertex(borePts[i]![0], borePts[i]![1], 0));
    boreTop.push(mb.addVertex(borePts[i]![0], borePts[i]![1], 6));
  }

  // Left bottom annulus (Z = 0, normal -Z -> clockwise when viewed from +Z)
  // Left top annulus (Z = 6, normal +Z -> CCW when viewed from +Z)
  // Bore inner wall (normal pointing inward toward center)
  for (let i = 0; i < ringN; i += 1) {
    const j = (i + 1) % ringN;
    mb.addQuad(lBotOut[i]!, boreBot[i]!, boreBot[j]!, lBotOut[j]!);
    mb.addQuad(lTopOut[i]!, lTopOut[j]!, boreTop[j]!, boreTop[i]!);
    mb.addQuad(boreBot[i]!, boreTop[i]!, boreTop[j]!, boreBot[j]!);
  }

  // Left outer walls: indices [perSide .. 2*perSide - 1] form the seam at X = 25 (going from (25,0) to (25,12)).
  // Lower wall (Z=0..3) is emitted on all edges EXCEPT the internal seam edge X=25;
  // Upper wall (Z=3..6) is emitted on ALL edges including the exposed step riser at X=25!
  for (let i = 0; i < ringN; i += 1) {
    const j = (i + 1) % ringN;
    const isSeamEdge = i >= perSide && i < 2 * perSide;
    if (!isSeamEdge) {
      mb.addQuad(lBotOut[i]!, lBotOut[j]!, lMidOut[j]!, lMidOut[i]!);
    }
    mb.addQuad(lMidOut[i]!, lMidOut[j]!, lTopOut[j]!, lTopOut[i]!);
  }

  // Right half (X: [25, 50], Y: [0, 12], Z: [0, 3]) sharing the exact perSide+1 seam vertices at X=25
  // Seam indices along X=25 from Y=0 to Y=12 are k = 0..perSide -> ring index `perSide + k`
  const rBotFar: number[] = [];
  const rTopFar: number[] = [];
  for (let k = 0; k <= perSide; k += 1) {
    const t = k / perSide;
    const yBot = t * 12;
    const yTop = d3 + t * (12 - 2 * d3);
    rBotFar.push(mb.addVertex(50, yBot, 0));
    rTopFar.push(mb.addVertex(50 - d3, yTop, 3));
  }

  for (let k = 0; k < perSide; k += 1) {
    const s0Bot = lBotOut[perSide + k]!;
    const s1Bot = lBotOut[perSide + k + 1]!;
    const s0Top = lMidOut[perSide + k]!;
    const s1Top = lMidOut[perSide + k + 1]!;
    const f0Bot = rBotFar[k]!;
    const f1Bot = rBotFar[k + 1]!;
    const f0Top = rTopFar[k]!;
    const f1Top = rTopFar[k + 1]!;

    // Bottom face (Z = 0, normal -Z)
    mb.addQuad(s0Bot, s1Bot, f1Bot, f0Bot);
    // Top face (Z = 3, normal +Z)
    mb.addQuad(s0Top, f0Top, f1Top, s1Top);
    // Far +X wall (X = 50 -> 50-d3, normal +X)
    mb.addQuad(f0Bot, f1Bot, f1Top, f0Top);
  }

  // Right half -Y wall (k = 0: seam (25,0) to far (50,0), normal -Y)
  mb.addQuad(lBotOut[perSide]!, rBotFar[0]!, rTopFar[0]!, lMidOut[perSide]!);
  // Right half +Y wall (k = perSide: far (50,12) to seam (25,12), normal +Y)
  mb.addQuad(rBotFar[perSide]!, lBotOut[2 * perSide]!, lMidOut[2 * perSide]!, rTopFar[perSide]!);

  return {
    id: 'mold-cast-bar-test-2',
    displayName: 'Mold & Investment Casting Stepped Bar (Test 2 — 50×12×3/6 mm)',
    measurementKitRef: 'MEASUREMENT-KIT.md Test 2',
    nominalBoundsMm: { min: [0, 0, 0], max: [50, 12, 6] },
    nominalFeatures: {
      lengthMm: 50,
      widthMm: 12,
      thinStepHeightMm: 3,
      thickStepHeightMm: 6,
      boreDiameterMm: 6,
      draftAngleDeg: 2,
    },
    notes: 'Export at 1.0000x unscaled for resin/wax print + cast, then measure finished metal to compute S_total = L_cad / L_measured.',
    mesh3D: mb.build(),
  };
}

/**
 * Build 3D Printer XYZ Calibration Cube (`20.00 × 20.00 × 20.00 mm`) with `Ø10.00 mm` Z-bore,
 * `Ø10.00 mm` X-bore, and a `45°` overhang notch along the `-X` face (watertight 2-manifold).
 */
export function buildPrinterXyzCubeCoupon(): CalibrationCouponSpec {
  const mb = new IndexedMeshBuilder();
  const perSide = 8;
  const ringN = perSide * 4; // 32

  // Helper to build a planar square face with a circular blind bore recess of depth `depthMm`.
  // Outer square ring vertices are passed in CCW order when looking down the face outward normal.
  const addSquareWithBlindBore = (
    outerIds: readonly number[],
    center: Vec3,
    uAxis: Vec3,
    vAxis: Vec3,
    outNormal: Vec3,
    radius: number,
    depth: number,
  ): void => {
    const circle2D = sampleCircleCcw(0, 0, radius, ringN);
    const rimIds: number[] = [];
    const floorIds: number[] = [];
    for (let i = 0; i < ringN; i += 1) {
      const [cu, cv] = circle2D[i]!;
      const rx = center[0] + cu * uAxis[0] + cv * vAxis[0];
      const ry = center[1] + cu * uAxis[1] + cv * vAxis[1];
      const rz = center[2] + cu * uAxis[2] + cv * vAxis[2];
      rimIds.push(mb.addVertex(rx, ry, rz));
      floorIds.push(
        mb.addVertex(
          rx - depth * outNormal[0],
          ry - depth * outNormal[1],
          rz - depth * outNormal[2],
        ),
      );
    }
    const floorCenter = mb.addVertex(
      center[0] - depth * outNormal[0],
      center[1] - depth * outNormal[1],
      center[2] - depth * outNormal[2],
    );
    for (let i = 0; i < ringN; i += 1) {
      const j = (i + 1) % ringN;
      // Outer annulus (normal = +outNormal)
      mb.addQuad(outerIds[i]!, outerIds[j]!, rimIds[j]!, rimIds[i]!);
      // Cylindrical bore wall (normal pointing inward toward bore axis)
      mb.addQuad(rimIds[i]!, rimIds[j]!, floorIds[j]!, floorIds[i]!);
      // Bore floor disk (normal = +outNormal)
      mb.addTri(floorCenter, floorIds[i]!, floorIds[j]!);
    }
  };

  // Build unified cube surface grid with `perSide` subdivisions along X, Y, Z (`8 × 8` per face)
  // AND displace the `-X` face along Z rows to create an exact `45°` overhang notch:
  // at Z = 0, 2.5, 5.0 -> X = 0; Z = 7.5 -> X = 2.5; Z = 10.0 -> X = 5.0 (peak indent);
  // Z = 12.5 -> X = 2.5 (45 deg overhang!); Z = 15.0, 17.5, 20.0 -> X = 0.
  const notchXForK = (k: number): number => {
    if (k === 3 || k === 5) return 2.5;
    if (k === 4) return 5.0;
    return 0;
  };

  const step = 20 / perSide; // 2.5 mm

  // Create a shared vertex lookup on the boundary of the 20x20x20 cube grid (i, j, k in 0..perSide)
  const vMap = new Map<string, number>();
  const getV = (i: number, j: number, k: number): number => {
    const key = `${i},${j},${k}`;
    const existing = vMap.get(key);
    if (existing !== undefined) return existing;
    const x0 = notchXForK(k);
    const x = x0 + (i / perSide) * (20 - x0);
    const y = j * step;
    const z = k * step;
    const id = mb.addVertex(x, y, z);
    vMap.set(key, id);
    return id;
  };

  // 1. Bottom face (Z = 0, k = 0, normal -Z)
  for (let i = 0; i < perSide; i += 1) {
    for (let j = 0; j < perSide; j += 1) {
      mb.addQuad(getV(i, j, 0), getV(i, j + 1, 0), getV(i + 1, j + 1, 0), getV(i + 1, j, 0));
    }
  }

  // 2. -X face (i = 0, includes 45 deg overhang notch; normal mostly -X, downward 45 deg on k=4->5)
  for (let j = 0; j < perSide; j += 1) {
    for (let k = 0; k < perSide; k += 1) {
      mb.addQuad(getV(0, j, k), getV(0, j, k + 1), getV(0, j + 1, k + 1), getV(0, j + 1, k));
    }
  }

  // 3. -Y face (j = 0, normal -Y; matches notched i=0 edge seamlessly)
  for (let i = 0; i < perSide; i += 1) {
    for (let k = 0; k < perSide; k += 1) {
      mb.addQuad(getV(i, 0, k), getV(i + 1, 0, k), getV(i + 1, 0, k + 1), getV(i, 0, k + 1));
    }
  }

  // 4. +Y face (j = perSide, normal +Y; matches notched i=0 edge seamlessly)
  for (let i = 0; i < perSide; i += 1) {
    for (let k = 0; k < perSide; k += 1) {
      mb.addQuad(
        getV(i, perSide, k),
        getV(i, perSide, k + 1),
        getV(i + 1, perSide, k + 1),
        getV(i + 1, perSide, k),
      );
    }
  }

  // 5. Top face (Z = 20, k = perSide, normal +Z) with Ø10.00 mm Z-bore (depth 4 mm)
  // Perimeter CCW looking down from +Z starting at (0, 0, 20):
  const topPerimeter: number[] = [];
  for (let i = 0; i < perSide; i += 1) topPerimeter.push(getV(i, 0, perSide));
  for (let j = 0; j < perSide; j += 1) topPerimeter.push(getV(perSide, j, perSide));
  for (let i = perSide; i > 0; i -= 1) topPerimeter.push(getV(i, perSide, perSide));
  for (let j = perSide; j > 0; j -= 1) topPerimeter.push(getV(0, j, perSide));
  addSquareWithBlindBore(topPerimeter, [10, 10, 20], [1, 0, 0], [0, 1, 0], [0, 0, 1], 5.0, 4.0);

  // 6. +X face (X = 20, i = perSide, normal +X) with Ø10.00 mm X-bore (depth 4 mm)
  // Perimeter CCW looking from +X toward -X: uAxis = +Y, vAxis = +Z, starting at (20, 0, 0)
  const plusXPerimeter: number[] = [];
  for (let j = 0; j < perSide; j += 1) plusXPerimeter.push(getV(perSide, j, 0));
  for (let k = 0; k < perSide; k += 1) plusXPerimeter.push(getV(perSide, perSide, k));
  for (let j = perSide; j > 0; j -= 1) plusXPerimeter.push(getV(perSide, j, perSide));
  for (let k = perSide; k > 0; k -= 1) plusXPerimeter.push(getV(perSide, 0, k));
  addSquareWithBlindBore(plusXPerimeter, [20, 10, 10], [0, 1, 0], [0, 0, 1], [1, 0, 0], 5.0, 4.0);

  return {
    id: 'printer-xyz-cube-3dp',
    displayName: '3D Printer XYZ Calibration Cube (20×20×20 mm)',
    measurementKitRef: 'R16 §3.5 / 3DP Calibration Cube',
    nominalBoundsMm: { min: [0, 0, 0], max: [20, 20, 20] },
    nominalFeatures: {
      sizeXMm: 20,
      sizeYMm: 20,
      sizeZMm: 20,
      zBoreDiameterMm: 10,
      xBoreDiameterMm: 10,
      overhangNotchDeg: 45,
    },
    notes: 'Print flat on Z=0 build plate; verify 20.00 mm X/Y/Z outer axes, Ø10.00 mm Z/X bores, and 45 deg overhang quality.',
    mesh3D: mb.build(),
  };
}

/**
 * Build Test 6 — CNC Pocket & Boss Test Coupon (`50.00 × 50.00 × 12.00 mm`)
 * with a `30.00 × 30.00 × 4.00 mm` central pocket and `14.00 × 14.00 × 4.00 mm` raised central boss.
 */
export function buildCncPocketBossCoupon(): CalibrationCouponSpec {
  const mb = new IndexedMeshBuilder();

  // Structured 5x5 XY grid covering X and Y stops: [0, 10, 18, 32, 40, 50]
  // Outer rim: outside [10, 40] -> Z = 12 mm
  // Pocket moat: inside [10, 40] excluding [18, 32] -> Z = 8 mm (4 mm pocket depth)
  // Central boss: inside [18, 32] -> Z = 12 mm (4 mm boss height from pocket floor)
  const stops = [0, 10, 18, 32, 40, 50] as const;
  const n = stops.length - 1; // 5 cells per axis

  const cellTopZ = (ix: number, iy: number): number => {
    const inPocket = ix >= 1 && ix <= 3 && iy >= 1 && iy <= 3;
    const inBoss = ix === 2 && iy === 2;
    return inPocket && !inBoss ? 8 : 12;
  };

  // Bottom face Z = 0 on the 5x5 grid
  const botV = (ix: number, iy: number): number => {
    const key = `b:${ix},${iy}`;
    let id = cache.get(key);
    if (id === undefined) {
      id = mb.addVertex(stops[ix]!, stops[iy]!, 0);
      cache.set(key, id);
    }
    return id;
  };
  const zV = (ix: number, iy: number, z: number): number => {
    const key = `z:${ix},${iy},${z}`;
    let id = cache.get(key);
    if (id === undefined) {
      id = mb.addVertex(stops[ix]!, stops[iy]!, z);
      cache.set(key, id);
    }
    return id;
  };
  const cache = new Map<string, number>();

  for (let ix = 0; ix < n; ix += 1) {
    for (let iy = 0; iy < n; iy += 1) {
      const z = cellTopZ(ix, iy);
      // Bottom cell (normal -Z)
      mb.addQuad(botV(ix, iy), botV(ix, iy + 1), botV(ix + 1, iy + 1), botV(ix + 1, iy));
      // Top cell (normal +Z)
      mb.addQuad(zV(ix, iy, z), zV(ix + 1, iy, z), zV(ix + 1, iy + 1, z), zV(ix, iy + 1, z));

      // Outer vertical walls on the 4 perimeter sides (Z=0 -> Z=12)
      if (ix === 0) {
        mb.addQuad(botV(0, iy), zV(0, iy, z), zV(0, iy + 1, z), botV(0, iy + 1));
      }
      if (ix === n - 1) {
        mb.addQuad(botV(n, iy), botV(n, iy + 1), zV(n, iy + 1, z), zV(n, iy, z));
      }
      if (iy === 0) {
        mb.addQuad(botV(ix, 0), botV(ix + 1, 0), zV(ix + 1, 0, z), zV(ix, 0, z));
      }
      if (iy === n - 1) {
        mb.addQuad(botV(ix, n), zV(ix, n, z), zV(ix + 1, n, z), botV(ix + 1, n));
      }

      // Internal vertical step walls wherever adjacent cell heights differ (Z=8 <-> Z=12)
      if (ix + 1 < n) {
        const zRight = cellTopZ(ix + 1, iy);
        if (z > zRight) {
          // Wall faces +X at x = stops[ix + 1]
          mb.addQuad(
            zV(ix + 1, iy, zRight),
            zV(ix + 1, iy + 1, zRight),
            zV(ix + 1, iy + 1, z),
            zV(ix + 1, iy, z),
          );
        } else if (z < zRight) {
          // Wall faces -X at x = stops[ix + 1]
          mb.addQuad(
            zV(ix + 1, iy, z),
            zV(ix + 1, iy, zRight),
            zV(ix + 1, iy + 1, zRight),
            zV(ix + 1, iy + 1, z),
          );
        }
      }
      if (iy + 1 < n) {
        const zUp = cellTopZ(ix, iy + 1);
        if (z > zUp) {
          // Wall faces +Y at y = stops[iy + 1]
          mb.addQuad(
            zV(ix, iy + 1, zUp),
            zV(ix, iy + 1, z),
            zV(ix + 1, iy + 1, z),
            zV(ix + 1, iy + 1, zUp),
          );
        } else if (z < zUp) {
          // Wall faces -Y at y = stops[iy + 1]
          mb.addQuad(
            zV(ix, iy + 1, z),
            zV(ix + 1, iy + 1, z),
            zV(ix + 1, iy + 1, zUp),
            zV(ix, iy + 1, zUp),
          );
        }
      }
    }
  }

  const doc2D: Export2DDocument = {
    name: 'cnc-pocket-boss-test-6',
    units: 'mm',
    precisionProfile: 'machining',
    bounds: { min: [0, 0], max: [50, 50] },
    layers: [
      {
        name: 'CUT',
        operation: 'cut',
        contours: [
          makeRectContour('outer-50mm', 'outer', 0, 0, 50, 50),
          makeRectContour('pocket-30mm', 'hole', 10, 10, 30, 30),
          makeRectContour('boss-14mm', 'outer', 18, 18, 14, 14),
        ],
      },
    ],
  };

  return {
    id: 'cnc-pocket-boss-test-6',
    displayName: 'CNC Pocket & Boss Test Coupon (Test 6 — 50×50×12 mm)',
    measurementKitRef: 'MEASUREMENT-KIT.md Test 6',
    nominalBoundsMm: { min: [0, 0, 0], max: [50, 50, 12] },
    nominalFeatures: {
      stockWidthMm: 50,
      stockDepthMm: 50,
      stockHeightMm: 12,
      pocketWidthMm: 30,
      pocketDepthMm: 4,
      bossWidthMm: 14,
      bossHeightMm: 4,
    },
    notes: 'Run Stage B +50.00 mm Z-shift air-cut at 25% rapid override before cutting metal; inspect 50.00 mm outer, 30.00 mm pocket, and 14.00 mm boss.',
    document2D: doc2D,
    mesh3D: mb.build(),
  };
}

/** Generate any of the 4 standard `MEASUREMENT-KIT.md` / `R16` §3.5 calibration coupons by ID. */
export function generateCalibrationCoupon(id: CalibrationCouponId): CalibrationCouponSpec {
  switch (id) {
    case 'laser-kerf-test-1':
      return buildLaserKerfCoupon();
    case 'mold-cast-bar-test-2':
      return buildMoldCastBarCoupon();
    case 'printer-xyz-cube-3dp':
      return buildPrinterXyzCubeCoupon();
    case 'cnc-pocket-boss-test-6':
      return buildCncPocketBossCoupon();
  }
}

/** List all 4 available calibration coupon identifiers. */
export const ALL_CALIBRATION_COUPON_IDS: readonly CalibrationCouponId[] = Object.freeze([
  'laser-kerf-test-1',
  'mold-cast-bar-test-2',
  'printer-xyz-cube-3dp',
  'cnc-pocket-boss-test-6',
] as const);
