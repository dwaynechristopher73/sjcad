/**
 * Volumetric `Float32Array` Z-Map Stock & Gouge Simulator (`M7.1`, `C-05`, `G-10` Rest Stock).
 *
 * Implements `A3` §3.3 memory-bounded Z-Map heightfield simulation:
 * - Deterministic `Float32Array(nx * ny)` (`4 B/cell`, zero per-step heap allocations).
 * - Default auto-resolution clamp `<= 16,000,000` cells (`<= 64 MiB`).
 * - Hard explicit opt-in ceiling `<= 25,000,000` cells (`<= 100 MiB`), rejecting `> 25M` with
 *   structured `CamValidationError('ZMAP_MEMORY_LIMIT_EXCEEDED')`.
 * - Swept-segment rasterization at `<= 0.5 * min(dx, dy)` step for flat, ball, bull-nose,
 *   chamfer, and drill profiles across `linear`, `arc-cw`, `arc-ccw`, and `drill-cycle` IR moves.
 * - `C-05` gouge verification against exact target heightfield + `ZMapStockSnapshot` export for
 *   `3d-rest` machining and downsampled `<= 256×256` preview mesh builder (`P-17 = 0`).
 */

import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import {
  CamValidationError,
  validateCamToolDefinition,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import {
  computeArcMoveGeometry,
  type CamOperationResult,
  type CamProgram,
  type ToolpathMove,
} from '../ir/cam-ir.js';

/** Default auto-clamped Z-Map cell ceiling (`16M` cells × `4 B` = `64 MiB`, `A3` §3.3). */
export const ZMAP_DEFAULT_MAX_CELLS = 16_000_000;
/** Hard explicit opt-in Z-Map cell ceiling (`25M` cells × `4 B` = `100 MiB`, `A3` §3.3). */
export const ZMAP_HARD_MAX_CELLS = 25_000_000;
/** Bytes per Z-Map cell (`Float32Array`). */
export const ZMAP_BYTES_PER_CELL = 4;

/** Configuration for allocating a memory-bounded `ZMapSimulator`. */
export interface ZMapSimulatorOptions {
  readonly stockBoundsMm: BoundingBox;
  readonly requestedPitchMm: number;
  /** Allow explicit opt-in grids above `16M` cells up to the `25M` (`100 MiB`) hard cap. */
  readonly allowExtendedMemory?: boolean | undefined;
  /** Optional explicit cell budget; throws `CamValidationError` if `> 25,000,000`. */
  readonly maxCells?: number | undefined;
  /** When true, reject oversized grids with `CamValidationError` instead of auto-clamping pitch. */
  readonly disableAutoClamp?: boolean | undefined;
}

/** Immutable snapshot of Z-Map stock heights for `3d-rest` machining (`G-10`) & preview meshing. */
export interface ZMapStockSnapshot {
  readonly nx: number;
  readonly ny: number;
  readonly originXMm: number;
  readonly originYMm: number;
  readonly pitchXMm: number;
  readonly pitchYMm: number;
  readonly minZMm: number;
  readonly maxZMm: number;
  readonly heights: Float32Array;
  readonly cellCount: number;
  readonly memoryBytes: number;
  readonly wasAutoClamped: boolean;
}

/** Single gouge violation detected when simulated stock falls below `targetZ - toleranceMm`. */
export interface CamGougeViolation {
  readonly xMm: number;
  readonly yMm: number;
  readonly targetZMm: number;
  readonly simulatedZMm: number;
  readonly gougeDepthMm: number;
  readonly moveIndex: number;
}

/** Complete `C-05` gouge and rest-material verification report. */
export interface ZMapGougeReport {
  readonly gougeCount: number;
  readonly maxGougeDepthMm: number;
  readonly maxRestStockMm: number;
  readonly meanRestStockMm: number;
  readonly checkedCellCount: number;
  readonly violations: readonly CamGougeViolation[];
}

/** Downsampled `<= 256×256` triangle mesh ready for zero-stall WebGL preview transfer (`P-17 = 0`). */
export interface ZMapPreviewMesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly gridX: number;
  readonly gridY: number;
  readonly triangleCount: number;
}

/** Target surface height evaluator for gouge checking (`-Infinity` marks cells outside part footprint). */
export type TargetSurfaceHeightInput =
  | Float32Array
  | ((xMm: number, yMm: number) => number);

/**
 * Compute vertical offset from cutter tip `z_tip` to cutter bottom profile at radial distance `d`.
 * Returns `Infinity` when `d > toolRadius`.
 */
export function cutterTipOffsetZ(radialDistMm: number, tool: CamToolDefinition): number {
  const radius = tool.diameterMm * 0.5;
  if (radialDistMm > radius + 1e-9) {
    return Number.POSITIVE_INFINITY;
  }
  const d = Math.min(radius, Math.max(0, radialDistMm));
  switch (tool.kind) {
    case 'ball-endmill': {
      return radius - Math.sqrt(Math.max(0, radius * radius - d * d));
    }
    case 'bull-nose': {
      const rCorner = tool.cornerRadiusMm;
      const rFlat = Math.max(0, radius - rCorner);
      if (d <= rFlat) return 0;
      const dr = Math.min(rCorner, d - rFlat);
      return rCorner - Math.sqrt(Math.max(0, rCorner * rCorner - dr * dr));
    }
    case 'chamfer':
    case 'drill': {
      const tipDeg = tool.tipAngleDeg ?? (tool.kind === 'chamfer' ? 90 : 118);
      const halfRad = (tipDeg * 0.5 * Math.PI) / 180;
      const tanHalf = Math.tan(halfRad);
      return tanHalf > 1e-6 ? d / tanHalf : 0;
    }
    default:
      return 0;
  }
}

/** Compute effective Z-Map grid resolution respecting `<= 16M` auto / `<= 25M` hard caps (`A3` §3.3). */
export function resolveZMapGridDimensions(options: ZMapSimulatorOptions): {
  readonly nx: number;
  readonly ny: number;
  readonly pitchXMm: number;
  readonly pitchYMm: number;
  readonly cellCount: number;
  readonly memoryBytes: number;
  readonly wasAutoClamped: boolean;
} {
  const { min, max } = options.stockBoundsMm;
  const stockX = max[0] - min[0];
  const stockY = max[1] - min[1];
  const stockZ = max[2] - min[2];
  if (
    !Number.isFinite(stockX) ||
    !Number.isFinite(stockY) ||
    !Number.isFinite(stockZ) ||
    stockX <= 0 ||
    stockY <= 0 ||
    stockZ <= 0
  ) {
    throw new CamValidationError(
      'INVALID_STOCK',
      'Z-Map stockBoundsMm must have strictly positive finite X, Y, and Z spans.',
      'stockBoundsMm',
    );
  }
  validatePositiveStep('requestedPitchMm', options.requestedPitchMm);

  if (options.maxCells !== undefined) {
    if (!Number.isInteger(options.maxCells) || options.maxCells <= 0) {
      throw new CamValidationError(
        'ZMAP_MEMORY_LIMIT_EXCEEDED',
        `maxCells must be a positive integer, received ${String(options.maxCells)}.`,
        'maxCells',
      );
    }
    if (options.maxCells > ZMAP_HARD_MAX_CELLS) {
      throw new CamValidationError(
        'ZMAP_MEMORY_LIMIT_EXCEEDED',
        `Requested Z-Map maxCells (${String(options.maxCells)}) exceeds hard 100 MiB ceiling (${String(ZMAP_HARD_MAX_CELLS)} cells).`,
        'maxCells',
      );
    }
  }

  const effectiveLimit =
    options.maxCells !== undefined
      ? options.maxCells
      : options.allowExtendedMemory === true
        ? ZMAP_HARD_MAX_CELLS
        : ZMAP_DEFAULT_MAX_CELLS;

  const rawNx = Math.max(2, Math.floor(stockX / options.requestedPitchMm) + 1);
  const rawNy = Math.max(2, Math.floor(stockY / options.requestedPitchMm) + 1);
  const rawCells = rawNx * rawNy;

  if (rawCells > ZMAP_HARD_MAX_CELLS && options.disableAutoClamp === true) {
    throw new CamValidationError(
      'ZMAP_MEMORY_LIMIT_EXCEEDED',
      `Requested Z-Map grid (${String(rawNx)}x${String(rawNy)} = ${String(rawCells)} cells) exceeds hard 100 MiB limit (${String(ZMAP_HARD_MAX_CELLS)} cells).`,
      'requestedPitchMm',
    );
  }
  if (rawCells > effectiveLimit && options.disableAutoClamp === true) {
    throw new CamValidationError(
      'ZMAP_MEMORY_LIMIT_EXCEEDED',
      `Requested Z-Map grid (${String(rawNx)}x${String(rawNy)} = ${String(rawCells)} cells) exceeds active cell limit (${String(effectiveLimit)} cells).`,
      'requestedPitchMm',
    );
  }

  let pitch = options.requestedPitchMm;
  let wasAutoClamped = false;
  if (rawCells > effectiveLimit) {
    wasAutoClamped = true;
    pitch = Math.max(options.requestedPitchMm, Math.sqrt((stockX * stockY) / effectiveLimit));
  }

  let nx = Math.max(2, Math.floor(stockX / pitch) + 1);
  let ny = Math.max(2, Math.floor(stockY / pitch) + 1);
  while (nx * ny > effectiveLimit) {
    wasAutoClamped = true;
    pitch *= Math.sqrt((nx * ny) / effectiveLimit) * 1.002;
    nx = Math.max(2, Math.floor(stockX / pitch) + 1);
    ny = Math.max(2, Math.floor(stockY / pitch) + 1);
  }

  const pitchXMm = stockX / (nx - 1);
  const pitchYMm = stockY / (ny - 1);
  const cellCount = nx * ny;
  return {
    nx,
    ny,
    pitchXMm,
    pitchYMm,
    cellCount,
    memoryBytes: cellCount * ZMAP_BYTES_PER_CELL,
    wasAutoClamped,
  };
}

/** Sample stock height at `(xMm, yMm)` from a `ZMapStockSnapshot` using bilinear interpolation. */
export function sampleZMapStockHeight(
  snapshot: ZMapStockSnapshot,
  xMm: number,
  yMm: number,
): number {
  const fx = (xMm - snapshot.originXMm) / snapshot.pitchXMm;
  const fy = (yMm - snapshot.originYMm) / snapshot.pitchYMm;
  if (fx < 0 || fx > snapshot.nx - 1 || fy < 0 || fy > snapshot.ny - 1) {
    return snapshot.minZMm;
  }
  const ix0 = Math.min(snapshot.nx - 2, Math.max(0, Math.floor(fx)));
  const iy0 = Math.min(snapshot.ny - 2, Math.max(0, Math.floor(fy)));
  const tx = fx - ix0;
  const ty = fy - iy0;
  const row0 = iy0 * snapshot.nx;
  const row1 = (iy0 + 1) * snapshot.nx;
  const z00 = snapshot.heights[row0 + ix0]!;
  const z10 = snapshot.heights[row0 + ix0 + 1]!;
  const z01 = snapshot.heights[row1 + ix0]!;
  const z11 = snapshot.heights[row1 + ix0 + 1]!;
  const z0 = z00 + tx * (z10 - z00);
  const z1 = z01 + tx * (z11 - z01);
  return z0 + ty * (z1 - z0);
}

/**
 * Build a downsampled `<= 256×256` triangle preview mesh from any `ZMapStockSnapshot`
 * for zero-stall WebGL `Transferable` upload (`A3` §3.3, `P-17 = 0`).
 */
export function buildZMapPreviewMesh(
  snapshot: ZMapStockSnapshot,
  maxGridDim = 256,
): ZMapPreviewMesh {
  const cappedDim = Math.max(2, Math.min(256, Math.floor(maxGridDim)));
  const gridX = Math.min(snapshot.nx, cappedDim);
  const gridY = Math.min(snapshot.ny, cappedDim);
  const vertCount = gridX * gridY;
  const quadCount = (gridX - 1) * (gridY - 1);
  const triangleCount = quadCount * 2;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices = new Uint32Array(triangleCount * 3);

  const spanX = (snapshot.nx - 1) * snapshot.pitchXMm;
  const spanY = (snapshot.ny - 1) * snapshot.pitchYMm;
  const dx = spanX / (gridX - 1);
  const dy = spanY / (gridY - 1);

  for (let iy = 0; iy < gridY; iy += 1) {
    const sy = Math.min(snapshot.ny - 1, Math.round((iy * (snapshot.ny - 1)) / (gridY - 1)));
    const y = snapshot.originYMm + sy * snapshot.pitchYMm;
    for (let ix = 0; ix < gridX; ix += 1) {
      const sx = Math.min(snapshot.nx - 1, Math.round((ix * (snapshot.nx - 1)) / (gridX - 1)));
      const x = snapshot.originXMm + sx * snapshot.pitchXMm;
      const z = snapshot.heights[sy * snapshot.nx + sx]!;
      const vOff = (iy * gridX + ix) * 3;
      positions[vOff] = x;
      positions[vOff + 1] = y;
      positions[vOff + 2] = z;
    }
  }

  // Central-difference vertex normals
  for (let iy = 0; iy < gridY; iy += 1) {
    const iyPrev = Math.max(0, iy - 1);
    const iyNext = Math.min(gridY - 1, iy + 1);
    const stepY = Math.max(1e-6, (iyNext - iyPrev) * dy);
    for (let ix = 0; ix < gridX; ix += 1) {
      const ixPrev = Math.max(0, ix - 1);
      const ixNext = Math.min(gridX - 1, ix + 1);
      const stepX = Math.max(1e-6, (ixNext - ixPrev) * dx);
      const zL = positions[(iy * gridX + ixPrev) * 3 + 2]!;
      const zR = positions[(iy * gridX + ixNext) * 3 + 2]!;
      const zD = positions[(iyPrev * gridX + ix) * 3 + 2]!;
      const zU = positions[(iyNext * gridX + ix) * 3 + 2]!;
      const dzdx = (zR - zL) / stepX;
      const dzdy = (zU - zD) / stepY;
      const invLen = 1 / Math.hypot(-dzdx, -dzdy, 1);
      const vOff = (iy * gridX + ix) * 3;
      normals[vOff] = -dzdx * invLen;
      normals[vOff + 1] = -dzdy * invLen;
      normals[vOff + 2] = invLen;
    }
  }

  let idxPtr = 0;
  for (let iy = 0; iy < gridY - 1; iy += 1) {
    const row0 = iy * gridX;
    const row1 = (iy + 1) * gridX;
    for (let ix = 0; ix < gridX - 1; ix += 1) {
      const a = row0 + ix;
      const b = row0 + ix + 1;
      const c = row1 + ix;
      const d = row1 + ix + 1;
      indices[idxPtr] = a;
      indices[idxPtr + 1] = b;
      indices[idxPtr + 2] = d;
      indices[idxPtr + 3] = a;
      indices[idxPtr + 4] = d;
      indices[idxPtr + 5] = c;
      idxPtr += 6;
    }
  }

  return { positions, normals, indices, gridX, gridY, triangleCount };
}

/** Deterministic `Float32Array` Z-Map volumetric stock and gouge simulator. */
export class ZMapSimulator {
  readonly nx: number;
  readonly ny: number;
  readonly originXMm: number;
  readonly originYMm: number;
  readonly pitchXMm: number;
  readonly pitchYMm: number;
  readonly minZMm: number;
  readonly maxZMm: number;
  readonly cellCount: number;
  readonly memoryBytes: number;
  readonly wasAutoClamped: boolean;
  readonly heights: Float32Array;
  private stampCount = 0;

  constructor(options: ZMapSimulatorOptions) {
    const dims = resolveZMapGridDimensions(options);
    this.nx = dims.nx;
    this.ny = dims.ny;
    this.originXMm = options.stockBoundsMm.min[0];
    this.originYMm = options.stockBoundsMm.min[1];
    this.pitchXMm = dims.pitchXMm;
    this.pitchYMm = dims.pitchYMm;
    this.minZMm = options.stockBoundsMm.min[2];
    this.maxZMm = options.stockBoundsMm.max[2];
    this.cellCount = dims.cellCount;
    this.memoryBytes = dims.memoryBytes;
    this.wasAutoClamped = dims.wasAutoClamped;
    this.heights = new Float32Array(dims.cellCount);
    this.heights.fill(this.maxZMm);
  }

  /** Total cutter stamps applied so far. */
  getStampCount(): number {
    return this.stampCount;
  }

  /** Reset all stock cells back to `maxZMm`. */
  reset(): void {
    this.heights.fill(this.maxZMm);
    this.stampCount = 0;
  }

  /** Sample bilinear stock height at `(xMm, yMm)`. */
  sampleHeight(xMm: number, yMm: number): number {
    return sampleZMapStockHeight(this.exportSnapshotView(), xMm, yMm);
  }

  /** Stamp a single cutter position `(cx, cy, tipZ)` into the heightfield. */
  stampCutter(cx: number, cy: number, tipZ: number, tool: CamToolDefinition): void {
    this.stampCount += 1;
    if (tipZ >= this.maxZMm) {
      return;
    }
    const radius = tool.diameterMm * 0.5;
    const rSq = radius * radius;
    const invPx = 1 / this.pitchXMm;
    const invPy = 1 / this.pitchYMm;
    const ixMin = Math.max(0, Math.floor((cx - radius - this.originXMm) * invPx));
    const ixMax = Math.min(this.nx - 1, Math.ceil((cx + radius - this.originXMm) * invPx));
    const iyMin = Math.max(0, Math.floor((cy - radius - this.originYMm) * invPy));
    const iyMax = Math.min(this.ny - 1, Math.ceil((cy + radius - this.originYMm) * invPy));
    if (ixMin > ixMax || iyMin > iyMax) return;

    const heights = this.heights;
    const nx = this.nx;
    const minZ = this.minZMm;
    const ox = this.originXMm;
    const oy = this.originYMm;
    const px = this.pitchXMm;
    const py = this.pitchYMm;

    if (tool.kind === 'flat-endmill' || tool.kind === 'tap' || tool.kind === 'boring-bar' || tool.kind === 'thread-mill') {
      const cutZ = Math.max(minZ, tipZ);
      for (let iy = iyMin; iy <= iyMax; iy += 1) {
        const dy = oy + iy * py - cy;
        const dy2 = dy * dy;
        if (dy2 > rSq) continue;
        const rowOff = iy * nx;
        for (let ix = ixMin; ix <= ixMax; ix += 1) {
          const dx = ox + ix * px - cx;
          if (dx * dx + dy2 <= rSq) {
            const idx = rowOff + ix;
            if (cutZ < heights[idx]!) {
              heights[idx] = cutZ;
            }
          }
        }
      }
      return;
    }

    if (tool.kind === 'ball-endmill') {
      const sphereCenterZ = tipZ + radius;
      for (let iy = iyMin; iy <= iyMax; iy += 1) {
        const dy = oy + iy * py - cy;
        const dy2 = dy * dy;
        if (dy2 > rSq) continue;
        const rowOff = iy * nx;
        for (let ix = ixMin; ix <= ixMax; ix += 1) {
          const dx = ox + ix * px - cx;
          const d2 = dx * dx + dy2;
          if (d2 <= rSq) {
            const cutZ = Math.max(minZ, sphereCenterZ - Math.sqrt(Math.max(0, rSq - d2)));
            const idx = rowOff + ix;
            if (cutZ < heights[idx]!) {
              heights[idx] = cutZ;
            }
          }
        }
      }
      return;
    }

    if (tool.kind === 'bull-nose') {
      const rCorner = tool.cornerRadiusMm;
      const rCornerSq = rCorner * rCorner;
      const rFlat = Math.max(0, radius - rCorner);
      const rFlatSq = rFlat * rFlat;
      const torusCenterZ = tipZ + rCorner;
      for (let iy = iyMin; iy <= iyMax; iy += 1) {
        const dy = oy + iy * py - cy;
        const dy2 = dy * dy;
        if (dy2 > rSq) continue;
        const rowOff = iy * nx;
        for (let ix = ixMin; ix <= ixMax; ix += 1) {
          const dx = ox + ix * px - cx;
          const d2 = dx * dx + dy2;
          if (d2 > rSq) continue;
          let cutZ: number;
          if (d2 <= rFlatSq) {
            cutZ = tipZ;
          } else {
            const dr = Math.min(rCorner, Math.sqrt(d2) - rFlat);
            cutZ = torusCenterZ - Math.sqrt(Math.max(0, rCornerSq - dr * dr));
          }
          if (cutZ < minZ) cutZ = minZ;
          const idx = rowOff + ix;
          if (cutZ < heights[idx]!) {
            heights[idx] = cutZ;
          }
        }
      }
      return;
    }

    // General profile (chamfer, drill, knife, laser)
    for (let iy = iyMin; iy <= iyMax; iy += 1) {
      const dy = oy + iy * py - cy;
      const dy2 = dy * dy;
      if (dy2 > rSq) continue;
      const rowOff = iy * nx;
      for (let ix = ixMin; ix <= ixMax; ix += 1) {
        const dx = ox + ix * px - cx;
        const d2 = dx * dx + dy2;
        if (d2 > rSq) continue;
        const offsetZ = cutterTipOffsetZ(Math.sqrt(d2), tool);
        const cutZ = Math.max(minZ, tipZ + offsetZ);
        const idx = rowOff + ix;
        if (cutZ < heights[idx]!) {
          heights[idx] = cutZ;
        }
      }
    }
  }

  /** Sweep a sequence of `ToolpathMove`s using `tool` at `<= 0.5 * min(dx, dy)` step resolution. */
  simulateMoves(moves: readonly ToolpathMove[], tool: CamToolDefinition): void {
    validateCamToolDefinition(tool);
    const maxStep = 0.5 * Math.min(this.pitchXMm, this.pitchYMm);
    let pos: Vec3 = [0, 0, this.maxZMm + 10];
    let hasPos = false;

    for (const move of moves) {
      switch (move.kind) {
        case 'rapid': {
          pos = move.target;
          hasPos = true;
          break;
        }
        case 'linear': {
          if (!hasPos) {
            this.stampCutter(move.target[0], move.target[1], move.target[2], tool);
          } else {
            const dx = move.target[0] - pos[0];
            const dy = move.target[1] - pos[1];
            const dz = move.target[2] - pos[2];
            const planarLen = Math.hypot(dx, dy);
            const steps = Math.max(1, Math.ceil(planarLen / Math.max(1e-4, maxStep)));
            for (let s = 0; s <= steps; s += 1) {
              const t = s / steps;
              this.stampCutter(pos[0] + t * dx, pos[1] + t * dy, pos[2] + t * dz, tool);
            }
          }
          pos = move.target;
          hasPos = true;
          break;
        }
        case 'arc-cw':
        case 'arc-ccw': {
          if (hasPos && move.plane === 'XY') {
            const geom = computeArcMoveGeometry(pos, move);
            const planarArcLen = geom.radiusMm * Math.abs(geom.sweepAngleRad);
            const steps = Math.max(4, Math.ceil(planarArcLen / Math.max(1e-4, maxStep)));
            const dz = move.target[2] - pos[2];
            for (let s = 0; s <= steps; s += 1) {
              const t = s / steps;
              const ang = geom.startAngleRad + t * geom.sweepAngleRad;
              const sx = geom.center[0] + geom.radiusMm * Math.cos(ang);
              const sy = geom.center[1] + geom.radiusMm * Math.sin(ang);
              const sz = pos[2] + t * dz;
              this.stampCutter(sx, sy, sz, tool);
            }
          } else {
            this.stampCutter(move.target[0], move.target[1], move.target[2], tool);
          }
          pos = move.target;
          hasPos = true;
          break;
        }
        case 'drill-cycle': {
          this.stampCutter(move.target[0], move.target[1], move.target[2], tool);
          pos = [move.target[0], move.target[1], move.retractZMm];
          hasPos = true;
          break;
        }
        case 'comment':
        case 'wcs':
        case 'workplane':
        case 'rtcp':
        case 'feed-mode':
        case 'tool-change':
        case 'spindle':
        case 'coolant':
          break;
      }
    }
  }

  /** Simulate a single `CamOperationResult`. */
  simulateOperation(operation: CamOperationResult): void {
    this.simulateMoves(operation.moves, operation.tool);
  }

  /** Simulate every operation in a `CamProgram` in sequence. */
  simulateProgram(program: CamProgram): void {
    for (const op of program.operations) {
      this.simulateOperation(op);
    }
  }

  /**
   * Verify simulated stock against exact target surface heights (`C-05`).
   * Any cell with `targetZ - heights[i] > toleranceMm` is reported as a `CamGougeViolation`.
   */
  verifyGouges(
    targetSurfaceZ: TargetSurfaceHeightInput,
    toleranceMm: number,
    options?: {
      readonly moves?: readonly ToolpathMove[] | undefined;
      readonly tool?: CamToolDefinition | undefined;
      readonly maxViolations?: number | undefined;
    },
  ): ZMapGougeReport {
    validatePositiveStep('toleranceMm', toleranceMm);
    const isArray = targetSurfaceZ instanceof Float32Array;
    if (isArray && targetSurfaceZ.length !== this.cellCount) {
      throw new CamValidationError(
        'INVALID_SURFACE',
        `Target height array length (${String(targetSurfaceZ.length)}) does not match Z-Map cellCount (${String(this.cellCount)}).`,
        'targetSurfaceZ',
      );
    }
    const maxViolations = options?.maxViolations ?? 256;
    const violations: CamGougeViolation[] = [];
    let gougeCount = 0;
    let maxGougeDepthMm = 0;
    let maxRestStockMm = 0;
    let restSum = 0;
    let checkedCellCount = 0;

    const heights = this.heights;
    const nx = this.nx;
    const ny = this.ny;
    const ox = this.originXMm;
    const oy = this.originYMm;
    const px = this.pitchXMm;
    const py = this.pitchYMm;

    for (let iy = 0; iy < ny; iy += 1) {
      const y = oy + iy * py;
      const rowOff = iy * nx;
      for (let ix = 0; ix < nx; ix += 1) {
        const idx = rowOff + ix;
        const x = ox + ix * px;
        const targetZ = isArray ? targetSurfaceZ[idx]! : targetSurfaceZ(x, y);
        if (!Number.isFinite(targetZ)) {
          continue;
        }
        checkedCellCount += 1;
        const simZ = heights[idx]!;
        const gougeMm = targetZ - simZ;
        if (gougeMm > maxGougeDepthMm) {
          maxGougeDepthMm = gougeMm;
        }
        if (gougeMm > toleranceMm) {
          gougeCount += 1;
          if (violations.length < maxViolations) {
            const moveIndex =
              options?.moves !== undefined && options.tool !== undefined
                ? findResponsibleMoveIndex(x, y, simZ, options.moves, options.tool)
                : -1;
            violations.push({
              xMm: x,
              yMm: y,
              targetZMm: targetZ,
              simulatedZMm: simZ,
              gougeDepthMm: gougeMm,
              moveIndex,
            });
          }
        }
        const restMm = Math.max(0, simZ - targetZ);
        if (restMm > maxRestStockMm) maxRestStockMm = restMm;
        restSum += restMm;
      }
    }

    return {
      gougeCount,
      maxGougeDepthMm: Math.max(0, maxGougeDepthMm),
      maxRestStockMm,
      meanRestStockMm: checkedCellCount > 0 ? restSum / checkedCellCount : 0,
      checkedCellCount,
      violations,
    };
  }

  /** Return a zero-copy view snapshot of current heights (internal / read-only use). */
  private exportSnapshotView(): ZMapStockSnapshot {
    return {
      nx: this.nx,
      ny: this.ny,
      originXMm: this.originXMm,
      originYMm: this.originYMm,
      pitchXMm: this.pitchXMm,
      pitchYMm: this.pitchYMm,
      minZMm: this.minZMm,
      maxZMm: this.maxZMm,
      heights: this.heights,
      cellCount: this.cellCount,
      memoryBytes: this.memoryBytes,
      wasAutoClamped: this.wasAutoClamped,
    };
  }

  /** Export a detached `ZMapStockSnapshot` copy suitable for `3d-rest` machining (`G-10`). */
  exportSnapshot(): ZMapStockSnapshot {
    return {
      nx: this.nx,
      ny: this.ny,
      originXMm: this.originXMm,
      originYMm: this.originYMm,
      pitchXMm: this.pitchXMm,
      pitchYMm: this.pitchYMm,
      minZMm: this.minZMm,
      maxZMm: this.maxZMm,
      heights: new Float32Array(this.heights),
      cellCount: this.cellCount,
      memoryBytes: this.memoryBytes,
      wasAutoClamped: this.wasAutoClamped,
    };
  }

  /** Build a downsampled `<= 256×256` preview mesh ready for main-thread WebGL display. */
  buildPreviewMesh(maxGridDim = 256): ZMapPreviewMesh {
    return buildZMapPreviewMesh(this.exportSnapshotView(), maxGridDim);
  }
}

function findResponsibleMoveIndex(
  xMm: number,
  yMm: number,
  simZMm: number,
  moves: readonly ToolpathMove[],
  tool: CamToolDefinition,
): number {
  const r = tool.diameterMm * 0.5;
  let pos: Vec3 = [0, 0, 1e6];
  let hasPos = false;
  let bestIdx = -1;
  let bestDiff = Number.POSITIVE_INFINITY;

  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i]!;
    if (m.kind === 'rapid') {
      pos = m.target;
      hasPos = true;
      continue;
    }
    if (m.kind === 'linear' && hasPos) {
      const dx = m.target[0] - pos[0];
      const dy = m.target[1] - pos[1];
      const lenSq = dx * dx + dy * dy;
      const t = lenSq <= 1e-18 ? 0 : Math.max(0, Math.min(1, ((xMm - pos[0]) * dx + (yMm - pos[1]) * dy) / lenSq));
      const px = pos[0] + t * dx;
      const py = pos[1] + t * dy;
      const pz = pos[2] + t * (m.target[2] - pos[2]);
      const d = Math.hypot(xMm - px, yMm - py);
      if (d <= r + 0.05) {
        const cutZ = pz + cutterTipOffsetZ(d, tool);
        const diff = Math.abs(cutZ - simZMm);
        if (diff < bestDiff) {
          bestDiff = diff;
          bestIdx = i;
        }
      }
      pos = m.target;
      continue;
    }
    if ((m.kind === 'arc-cw' || m.kind === 'arc-ccw') && hasPos) {
      const d = Math.hypot(xMm - m.target[0], yMm - m.target[1]);
      if (d <= r + Math.hypot(m.centerOffset[0], m.centerOffset[1]) * 2 + 0.1) {
        bestIdx = i;
      }
      pos = m.target;
      continue;
    }
    if (m.kind === 'drill-cycle') {
      const d = Math.hypot(xMm - m.target[0], yMm - m.target[1]);
      if (d <= r + 0.05) {
        bestIdx = i;
      }
      pos = [m.target[0], m.target[1], m.retractZMm];
      hasPos = true;
    }
  }
  return bestIdx;
}

/** Factory helper creating a memory-bounded `ZMapSimulator`. */
export function createZMapSimulator(options: ZMapSimulatorOptions): ZMapSimulator {
  return new ZMapSimulator(options);
}
