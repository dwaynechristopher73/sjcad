/**
 * Binary Tajima `.DST` Exporter, CNC Clamp-Jig DXF Generator & Round-Trip Verifier
 * (`OR-17`, `ADR 022` §3.3, `R15` §3.3, `A8` §4–5 `H8-T5`).
 *
 * Targets programmable industrial pattern sewers (Juki AMS / Brother BAS) with:
 * - Exact `512`-byte ASCII header (`LA:`, `ST:`, `CO:`, `+X:`, `-X:`, `+Y:`, `-Y:`, `AX:`, `AY:`, `MX:`, `MY:`, `PD:******`, `0x1A` + `0x20` padding)
 * - `3`-byte balanced-ternary `0.1 mm` stitch records (`±1, ±3, ±9, ±27, ±81` = `±121` units = `±12.1 mm` max single step)
 * - Automatic multi-jump splitting (`0x83`) for moves `> 12.1 mm`
 * - `3`-stitch start/end back-tacks (configurable)
 * - Residual quantization error diffusion guaranteeing `<= 0.10 mm` per-stitch AND `<= 0.10 mm` total cumulative drift
 * - Exact EOF terminator `0x00 0x00 0xF3`
 * - Optional CNC Delrin/Acrylic clamp-jig DXF (`±6.0 mm` channel offset via `createClipper2PolygonKernel()`)
 * - Pure co-located `parseTajimaDst(bytes)` round-trip verifier
 *
 * ZERO-CIRCULAR-DEPENDENCY BOUNDARY: zero imports from `@sjcad/leather`.
 */

import type { Vec2 } from '@sjcad/kernel';
import { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';
import { exportToDxf, type DxfVersion } from './dxf-exporter.js';
import {
  computeDocumentBounds,
  getCurveApproxToleranceMm,
  type Contour2D,
  type Export2DDocument,
  type Export2DResult,
  type Layer2D,
} from './export-2d-ir.js';

/** Exact Tajima `.dst` binary header size in bytes. */
export const DST_HEADER_BYTES = 512;
/** Tajima `.dst` resolution: 10 integer units per millimeter (`0.1 mm` quantum). */
export const DST_UNITS_PER_MM = 10;
/** Maximum signed single-record balanced-ternary delta (`1 + 3 + 9 + 27 + 81 = 121` units = `12.1 mm`). */
export const DST_MAX_STEP_UNITS = 121;
/** Default CNC clamp-jig channel half-width (`±6.0 mm`) around stitch paths for Juki AMS / Brother BAS. */
export const DEFAULT_CLAMP_JIG_HALF_WIDTH_MM = 6.0;

export type DstRecordKind = 'stitch' | 'jump' | 'color-stop' | 'end';

export interface TajimaDstStitchRun {
  /** Ordered needle-drop points in canonical millimeters (`mm`). */
  readonly pointsMm: readonly Vec2[];
  /** Number of lock back-tack stitches at start and end of this run (default: `3`). */
  readonly backTackStitches?: number | undefined;
  /** Optional explicit color-change / stop before starting this run (default: `false`). */
  readonly colorChangeBefore?: boolean | undefined;
}

export interface TajimaDstExportOptions {
  /** Design label written to header `LA:` (sanitized to 16 ASCII chars). */
  readonly label?: string | undefined;
  /** Default back-tack stitch count at start/end of each run (default: `3`, `0` disables). */
  readonly defaultBackTackStitches?: number | undefined;
  /** Optional CNC Delrin/Acrylic clamp-jig DXF emission (`±6.0 mm` channel). */
  readonly generateClampJigDxf?: boolean | undefined;
  /** Half-width in mm of clamp-jig clearance channel around each stitch run (default: `6.0 mm`). */
  readonly clampJigHalfWidthMm?: number | undefined;
  /** Optional outer fixture plate margin in mm around jig channels (default: `18.0 mm`). */
  readonly clampJigPlateMarginMm?: number | undefined;
  /** DXF version for clamp jig (`'AC1015'` or `'AC1009'`, default `'AC1015'`). */
  readonly clampJigDxfVersion?: DxfVersion | undefined;
}

export interface TajimaDstExportResult {
  readonly bytes: Uint8Array;
  readonly headerBytes: 512;
  readonly stitchCount: number;
  readonly jumpCount: number;
  readonly colorChangeCount: number;
  readonly extentsMm: {
    readonly plusX: number;
    readonly minusX: number;
    readonly plusY: number;
    readonly minusY: number;
  };
  /** Maximum per-stitch quantization error against input target points in mm (`<= 0.10 mm`). */
  readonly maxPerStitchQuantizationErrorMm: number;
  /** Optional CNC Delrin/Acrylic clamp-jig DXF (`±6.0 mm` channel). */
  readonly clampJigDxf: Export2DResult | null;
}

export interface ParsedDstRecord {
  readonly kind: DstRecordKind;
  readonly dxUnits: number;
  readonly dyUnits: number;
  /** Accumulated absolute coordinate after this record in canonical millimeters (`mm`). */
  readonly xMm: number;
  readonly yMm: number;
}

export interface ParsedTajimaDstHeader {
  readonly label: string;
  readonly stitchCount: number;
  readonly colorChanges: number;
  readonly plusXUnits: number;
  readonly minusXUnits: number;
  readonly plusYUnits: number;
  readonly minusYUnits: number;
  readonly hasEofHeaderMarker: boolean;
}

export interface ParsedTajimaDst {
  readonly header: ParsedTajimaDstHeader;
  readonly records: readonly ParsedDstRecord[];
  /** Reconstructed needle-drop coordinates (`kind === 'stitch'`) in canonical millimeters (`mm`). */
  readonly needleDropsMm: readonly Vec2[];
  readonly stitchCount: number;
  readonly jumpCount: number;
  readonly colorStopCount: number;
  readonly hasValidEof: boolean;
}

/**
 * Encode one signed integer delta `d ∈ [-121, +121]` into its unique 5-trit balanced-ternary
 * representation `(t1, t3, t9, t27, t81)` where each `t_k ∈ {-1, 0, +1}`.
 */
function encodeBalancedTernary5(delta: number): readonly [number, number, number, number, number] {
  if (!Number.isInteger(delta) || delta < -DST_MAX_STEP_UNITS || delta > DST_MAX_STEP_UNITS) {
    throw new RangeError(
      `DST single-step delta must be an integer in [${-DST_MAX_STEP_UNITS}, ${DST_MAX_STEP_UNITS}], received ${String(delta)}.`,
    );
  }
  const trits: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  let rem = delta;
  for (let i = 0; i < 5; i += 1) {
    let mod = ((rem % 3) + 3) % 3;
    if (mod === 2) {
      mod = -1;
    }
    trits[i] = mod;
    rem = (rem - mod) / 3;
  }
  return trits;
}

/**
 * Encode a single 3-byte Tajima `.dst` record for `(dxUnits, dyUnits)` and record kind.
 */
export function encodeTajimaDstRecord(
  dxUnits: number,
  dyUnits: number,
  kind: Exclude<DstRecordKind, 'end'>,
): readonly [number, number, number] {
  const [x1, x3, x9, x27, x81] = encodeBalancedTernary5(dxUnits);
  const [y1, y3, y9, y27, y81] = encodeBalancedTernary5(dyUnits);

  let b0 = 0;
  let b1 = 0;
  let b2 = kind === 'jump' ? 0x83 : kind === 'color-stop' ? 0xc3 : 0x03;

  if (x1 > 0) b0 |= 0x01;
  else if (x1 < 0) b0 |= 0x02;
  if (x9 > 0) b0 |= 0x04;
  else if (x9 < 0) b0 |= 0x08;
  if (y9 < 0) b0 |= 0x10;
  else if (y9 > 0) b0 |= 0x20;
  if (y1 < 0) b0 |= 0x40;
  else if (y1 > 0) b0 |= 0x80;

  if (x3 > 0) b1 |= 0x01;
  else if (x3 < 0) b1 |= 0x02;
  if (x27 > 0) b1 |= 0x04;
  else if (x27 < 0) b1 |= 0x08;
  if (y27 < 0) b1 |= 0x10;
  else if (y27 > 0) b1 |= 0x20;
  if (y3 < 0) b1 |= 0x40;
  else if (y3 > 0) b1 |= 0x80;

  if (x81 > 0) b2 |= 0x04;
  else if (x81 < 0) b2 |= 0x08;
  if (y81 < 0) b2 |= 0x10;
  else if (y81 > 0) b2 |= 0x20;

  return [b0, b1, b2];
}

function decodeTajimaDstRecord(
  b0: number,
  b1: number,
  b2: number,
): { readonly kind: DstRecordKind; readonly dxUnits: number; readonly dyUnits: number } {
  if (b0 === 0x00 && b1 === 0x00 && b2 === 0xf3) {
    return { kind: 'end', dxUnits: 0, dyUnits: 0 };
  }

  let dx = 0;
  let dy = 0;

  if ((b0 & 0x01) !== 0) dx += 1;
  if ((b0 & 0x02) !== 0) dx -= 1;
  if ((b0 & 0x04) !== 0) dx += 9;
  if ((b0 & 0x08) !== 0) dx -= 9;
  if ((b0 & 0x10) !== 0) dy -= 9;
  if ((b0 & 0x20) !== 0) dy += 9;
  if ((b0 & 0x40) !== 0) dy -= 1;
  if ((b0 & 0x80) !== 0) dy += 1;

  if ((b1 & 0x01) !== 0) dx += 3;
  if ((b1 & 0x02) !== 0) dx -= 3;
  if ((b1 & 0x04) !== 0) dx += 27;
  if ((b1 & 0x08) !== 0) dx -= 27;
  if ((b1 & 0x10) !== 0) dy -= 27;
  if ((b1 & 0x20) !== 0) dy += 27;
  if ((b1 & 0x40) !== 0) dy -= 3;
  if ((b1 & 0x80) !== 0) dy += 3;

  if ((b2 & 0x04) !== 0) dx += 81;
  if ((b2 & 0x08) !== 0) dx -= 81;
  if ((b2 & 0x10) !== 0) dy -= 81;
  if ((b2 & 0x20) !== 0) dy += 81;

  const isStop = (b2 & 0xc0) === 0xc0;
  const isJump = !isStop && (b2 & 0x80) !== 0;
  const kind: DstRecordKind = isStop ? 'color-stop' : isJump ? 'jump' : 'stitch';
  return { kind, dxUnits: dx, dyUnits: dy };
}

function buildAsciiHeaderBytes(fields: {
  readonly label: string;
  readonly stitchCount: number;
  readonly colorChanges: number;
  readonly plusXUnits: number;
  readonly minusXUnits: number;
  readonly plusYUnits: number;
  readonly minusYUnits: number;
}): Uint8Array {
  const cleanLabel = fields.label
    .replace(/[^\x20-\x7e]/g, '')
    .slice(0, 16)
    .padEnd(16, ' ');
  const padNum = (n: number, width: number): string =>
    Math.min(Math.max(0, Math.round(n)), 10 ** width - 1)
      .toString(10)
      .padStart(width, ' ');

  const text =
    `LA:${cleanLabel}\r` +
    `ST:${padNum(fields.stitchCount, 7)}\r` +
    `CO:${padNum(fields.colorChanges, 3)}\r` +
    `+X:${padNum(fields.plusXUnits, 5)}\r` +
    `-X:${padNum(fields.minusXUnits, 5)}\r` +
    `+Y:${padNum(fields.plusYUnits, 5)}\r` +
    `-Y:${padNum(fields.minusYUnits, 5)}\r` +
    `AX:+    0\r` +
    `AY:+    0\r` +
    `MX:+    0\r` +
    `MY:+    0\r` +
    `PD:******\r`;

  const header = new Uint8Array(DST_HEADER_BYTES);
  header.fill(0x20);
  for (let i = 0; i < text.length && i < DST_HEADER_BYTES - 1; i += 1) {
    header[i] = text.charCodeAt(i) & 0x7f;
  }
  header[Math.min(text.length, DST_HEADER_BYTES - 1)] = 0x1a;
  return header;
}

function expandRunWithBackTacks(pointsMm: readonly Vec2[], backTackStitches: number): readonly Vec2[] {
  if (pointsMm.length <= 1 || backTackStitches <= 0) {
    return pointsMm;
  }
  const n = pointsMm.length;
  const bt = Math.min(backTackStitches, n - 1);
  const seq: Vec2[] = [];

  // Start lock back-tack: forward bt steps, back to index 0, then sew full run
  for (let i = 0; i <= bt; i += 1) {
    seq.push(pointsMm[i]!);
  }
  for (let i = bt - 1; i >= 0; i -= 1) {
    seq.push(pointsMm[i]!);
  }
  for (let i = 1; i < n; i += 1) {
    seq.push(pointsMm[i]!);
  }
  // End lock back-tack: reverse bt steps from final drop
  for (let i = n - 2; i >= n - 1 - bt; i -= 1) {
    seq.push(pointsMm[i]!);
  }
  return seq;
}

/**
 * Generate a CNC Delrin/Acrylic clamp-jig DXF (`±6.0 mm` channel offset via Clipper2)
 * around stitch runs for programmable pattern sewers (Juki AMS / Brother BAS).
 */
export function buildClampJigDxf(
  runs: readonly TajimaDstStitchRun[],
  options?: {
    readonly label?: string | undefined;
    readonly halfWidthMm?: number | undefined;
    readonly plateMarginMm?: number | undefined;
    readonly version?: DxfVersion | undefined;
  },
): Export2DResult {
  const halfWidthMm = options?.halfWidthMm ?? DEFAULT_CLAMP_JIG_HALF_WIDTH_MM;
  const plateMarginMm = options?.plateMarginMm ?? 18.0;
  if (!Number.isFinite(halfWidthMm) || halfWidthMm <= 0) {
    throw new RangeError(
      `clampJigHalfWidthMm must be a positive finite number, received ${String(halfWidthMm)}.`,
    );
  }
  if (!Number.isFinite(plateMarginMm) || plateMarginMm <= 0) {
    throw new RangeError(
      `clampJigPlateMarginMm must be a positive finite number, received ${String(plateMarginMm)}.`,
    );
  }

  const kernel = createClipper2PolygonKernel();
  const channelContours: Contour2D[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let rIdx = 0; rIdx < runs.length; rIdx += 1) {
    const run = runs[rIdx]!;
    if (run.pointsMm.length < 2) continue;
    const offsetRes = kernel.offset([run.pointsMm], halfWidthMm, {
      joinType: 'round',
      endType: 'round',
      arcToleranceMm: 0.05,
    });
    for (let pIdx = 0; pIdx < offsetRes.paths.length; pIdx += 1) {
      const poly = offsetRes.paths[pIdx]!;
      if (poly.length < 3) continue;
      for (const pt of poly) {
        if (pt[0] < minX) minX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] > maxY) maxY = pt[1];
      }
      channelContours.push({
        id: `clamp-channel-${rIdx}-${pIdx}`,
        role: 'hole',
        closed: true,
        nestingDepth: 1,
        parentContourId: 'clamp-plate-outer',
        curves: [{ kind: 'polyline', points: poly, closed: true }],
      });
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 20;
    maxY = 20;
  }

  const plateOuter: readonly Vec2[] = [
    [minX - plateMarginMm, minY - plateMarginMm],
    [maxX + plateMarginMm, minY - plateMarginMm],
    [maxX + plateMarginMm, maxY + plateMarginMm],
    [minX - plateMarginMm, maxY + plateMarginMm],
  ];

  const outerContour: Contour2D = {
    id: 'clamp-plate-outer',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [{ kind: 'polyline', points: plateOuter, closed: true }],
  };

  const layers: Layer2D[] = [
    {
      operation: 'cut',
      name: 'CLAMP_JIG_CUT',
      contours: [outerContour, ...channelContours],
      strokeHexOverride: '#FF0000',
      dxfAciOverride: 1,
    },
  ];
  const doc: Export2DDocument = {
    name: `${options?.label ?? 'tajima'}-clamp-jig`,
    precisionProfile: 'machining',
    units: 'mm',
    bounds: computeDocumentBounds(layers, getCurveApproxToleranceMm('machining')),
    layers,
  };

  return exportToDxf(doc, {
    version: options?.version ?? 'AC1015',
    outputUnits: 'mm',
  });
}

/**
 * Export ordered stitch runs (in canonical `mm`) to binary Tajima `.dst` (`Uint8Array`)
 * using exact residual quantization error diffusion (`<= 0.10 mm` per-stitch and cumulative drift)
 * and automatic multi-jump splitting (`0x83`) for hops `> 12.1 mm`.
 */
export function exportTajimaDst(
  runs: readonly TajimaDstStitchRun[],
  options?: TajimaDstExportOptions,
): TajimaDstExportResult {
  if (runs.length === 0) {
    throw new RangeError('exportTajimaDst requires at least one stitch run.');
  }
  const defaultBackTack = options?.defaultBackTackStitches ?? 3;
  if (!Number.isInteger(defaultBackTack) || defaultBackTack < 0) {
    throw new RangeError(
      `defaultBackTackStitches must be a non-negative integer, received ${String(defaultBackTack)}.`,
    );
  }

  for (let r = 0; r < runs.length; r += 1) {
    const run = runs[r]!;
    if (run.pointsMm.length === 0) {
      throw new RangeError(`Stitch run ${r} must contain at least one point.`);
    }
    for (const pt of run.pointsMm) {
      if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
        throw new RangeError(`Non-finite stitch coordinate in run ${r}: [${pt[0]}, ${pt[1]}].`);
      }
    }
  }

  const recordBytes: number[] = [];
  let curXUnits = 0;
  let curYUnits = 0;
  let maxXUnits = 0;
  let minXUnits = 0;
  let maxYUnits = 0;
  let minYUnits = 0;
  let stitchCount = 0;
  let jumpCount = 0;
  let colorChangeCount = 0;
  let maxErrMm = 0;

  const emitRecord = (dx: number, dy: number, kind: Exclude<DstRecordKind, 'end'>): void => {
    const [b0, b1, b2] = encodeTajimaDstRecord(dx, dy, kind);
    recordBytes.push(b0, b1, b2);
    curXUnits += dx;
    curYUnits += dy;
    if (curXUnits > maxXUnits) maxXUnits = curXUnits;
    if (curXUnits < minXUnits) minXUnits = curXUnits;
    if (curYUnits > maxYUnits) maxYUnits = curYUnits;
    if (curYUnits < minYUnits) minYUnits = curYUnits;
    if (kind === 'stitch') stitchCount += 1;
    else if (kind === 'jump') jumpCount += 1;
    else colorChangeCount += 1;
  };

  /**
   * Move from current quantized `(curXUnits, curYUnits)` to exact quantized `(targetXUnits, targetYUnits)`
   * using multi-jump `0x83` splitting whenever `|dx| > 121` or `|dy| > 121`.
   */
  const moveToQuantized = (
    targetXUnits: number,
    targetYUnits: number,
    finalKind: 'stitch' | 'jump',
  ): void => {
    let remX = targetXUnits - curXUnits;
    let remY = targetYUnits - curYUnits;

    while (Math.abs(remX) > DST_MAX_STEP_UNITS || Math.abs(remY) > DST_MAX_STEP_UNITS) {
      const stepX = Math.max(-DST_MAX_STEP_UNITS, Math.min(DST_MAX_STEP_UNITS, remX));
      const stepY = Math.max(-DST_MAX_STEP_UNITS, Math.min(DST_MAX_STEP_UNITS, remY));
      emitRecord(stepX, stepY, 'jump');
      remX -= stepX;
      remY -= stepY;
    }

    emitRecord(remX, remY, finalKind);
  };

  for (let rIdx = 0; rIdx < runs.length; rIdx += 1) {
    const run = runs[rIdx]!;
    if (rIdx > 0 && run.colorChangeBefore === true) {
      emitRecord(0, 0, 'color-stop');
    }
    const bt = run.backTackStitches ?? defaultBackTack;
    if (!Number.isInteger(bt) || bt < 0) {
      throw new RangeError(`backTackStitches in run ${rIdx} must be a non-negative integer.`);
    }
    const expanded = expandRunWithBackTacks(run.pointsMm, bt);

    for (let i = 0; i < expanded.length; i += 1) {
      const pt = expanded[i]!;
      // Residual error diffusion: quantize absolute target coordinates in 0.1 mm units
      // so every step delta cancels prior quantization error (zero cumulative drift!).
      const targetXUnits = Math.round(pt[0] * DST_UNITS_PER_MM);
      const targetYUnits = Math.round(pt[1] * DST_UNITS_PER_MM);

      const errMm = Math.hypot(
        targetXUnits / DST_UNITS_PER_MM - pt[0],
        targetYUnits / DST_UNITS_PER_MM - pt[1],
      );
      if (errMm > maxErrMm) maxErrMm = errMm;

      if (i === 0 && (targetXUnits !== curXUnits || targetYUnits !== curYUnits)) {
        // Travel via jump(s) to run start, then drop needle at start coordinate
        moveToQuantized(targetXUnits, targetYUnits, 'jump');
        emitRecord(0, 0, 'stitch');
      } else {
        moveToQuantized(targetXUnits, targetYUnits, 'stitch');
      }
    }
  }

  // Exact Tajima EOF marker: 0x00 0x00 0xF3
  recordBytes.push(0x00, 0x00, 0xf3);

  const plusXUnits = Math.max(0, maxXUnits);
  const minusXUnits = Math.max(0, -minXUnits);
  const plusYUnits = Math.max(0, maxYUnits);
  const minusYUnits = Math.max(0, -minYUnits);

  const header = buildAsciiHeaderBytes({
    label: options?.label ?? 'SJCAD_STITCH',
    stitchCount,
    colorChanges: colorChangeCount,
    plusXUnits,
    minusXUnits,
    plusYUnits,
    minusYUnits,
  });

  const bytes = new Uint8Array(DST_HEADER_BYTES + recordBytes.length);
  bytes.set(header, 0);
  bytes.set(recordBytes, DST_HEADER_BYTES);

  const clampJigDxf =
    options?.generateClampJigDxf === true
      ? buildClampJigDxf(runs, {
          label: options.label,
          halfWidthMm: options.clampJigHalfWidthMm,
          plateMarginMm: options.clampJigPlateMarginMm,
          version: options.clampJigDxfVersion,
        })
      : null;

  return {
    bytes,
    headerBytes: DST_HEADER_BYTES,
    stitchCount,
    jumpCount,
    colorChangeCount,
    extentsMm: {
      plusX: plusXUnits / DST_UNITS_PER_MM,
      minusX: minusXUnits / DST_UNITS_PER_MM,
      plusY: plusYUnits / DST_UNITS_PER_MM,
      minusY: minusYUnits / DST_UNITS_PER_MM,
    },
    maxPerStitchQuantizationErrorMm: maxErrMm,
    clampJigDxf,
  };
}

/**
 * Pure Tajima `.dst` binary round-trip parser reconstructing exact `(x, y)` mm
 * needle drops, jump records, header metadata, and EOF verification (`H8-T5`).
 */
export function parseTajimaDst(bytes: Uint8Array): ParsedTajimaDst {
  if (bytes.length < DST_HEADER_BYTES + 3) {
    throw new RangeError(
      `Invalid Tajima .dst payload: expected at least ${DST_HEADER_BYTES + 3} bytes, received ${bytes.length}.`,
    );
  }
  const bodyLen = bytes.length - DST_HEADER_BYTES;
  if (bodyLen % 3 !== 0) {
    throw new RangeError(
      `Invalid Tajima .dst body length: ${bodyLen} bytes is not a multiple of 3.`,
    );
  }

  let headerText = '';
  let hasEofHeaderMarker = false;
  for (let i = 0; i < DST_HEADER_BYTES; i += 1) {
    const code = bytes[i]!;
    if (code === 0x1a) {
      hasEofHeaderMarker = true;
      break;
    }
    headerText += String.fromCharCode(code);
  }

  const readField = (prefix: string): string => {
    const re = new RegExp(`(?:^|\\r|\\n)${prefix.replace('+', '\\+')}([^\\r\\n]*)`);
    const match = re.exec(headerText);
    return match?.[1]?.trim() ?? '';
  };

  const header: ParsedTajimaDstHeader = {
    label: readField('LA:'),
    stitchCount: Number.parseInt(readField('ST:') || '0', 10),
    colorChanges: Number.parseInt(readField('CO:') || '0', 10),
    plusXUnits: Number.parseInt(readField('+X:') || '0', 10),
    minusXUnits: Number.parseInt(readField('-X:') || '0', 10),
    plusYUnits: Number.parseInt(readField('+Y:') || '0', 10),
    minusYUnits: Number.parseInt(readField('-Y:') || '0', 10),
    hasEofHeaderMarker,
  };

  const records: ParsedDstRecord[] = [];
  const needleDropsMm: Vec2[] = [];
  let xUnits = 0;
  let yUnits = 0;
  let stitchCount = 0;
  let jumpCount = 0;
  let colorStopCount = 0;
  let hasValidEof = false;

  for (let offset = DST_HEADER_BYTES; offset + 2 < bytes.length; offset += 3) {
    const decoded = decodeTajimaDstRecord(bytes[offset]!, bytes[offset + 1]!, bytes[offset + 2]!);
    if (decoded.kind === 'end') {
      hasValidEof = true;
      records.push({
        kind: 'end',
        dxUnits: 0,
        dyUnits: 0,
        xMm: xUnits / DST_UNITS_PER_MM,
        yMm: yUnits / DST_UNITS_PER_MM,
      });
      break;
    }

    xUnits += decoded.dxUnits;
    yUnits += decoded.dyUnits;
    const xMm = xUnits / DST_UNITS_PER_MM;
    const yMm = yUnits / DST_UNITS_PER_MM;

    records.push({
      kind: decoded.kind,
      dxUnits: decoded.dxUnits,
      dyUnits: decoded.dyUnits,
      xMm,
      yMm,
    });

    if (decoded.kind === 'stitch') {
      stitchCount += 1;
      needleDropsMm.push([xMm, yMm]);
    } else if (decoded.kind === 'jump') {
      jumpCount += 1;
    } else {
      colorStopCount += 1;
    }
  }

  return {
    header,
    records,
    needleDropsMm,
    stitchCount,
    jumpCount,
    colorStopCount,
    hasValidEof,
  };
}
