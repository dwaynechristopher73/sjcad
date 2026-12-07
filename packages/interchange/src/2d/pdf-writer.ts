import type { Vec2 } from '@sjcad/kernel';
import {
  discretizeCurve,
  formatFixedNumber,
  normalizeZero,
  type Curve2D,
} from './export-2d-ir.js';
import type { Bounds2D } from './polygon-kernel.js';

/** Exact ISO 32000-1 PDF user-space scale factor: 72 pt/in / 25.4 mm/in = 2.8346456692913384 pt/mm (EQ-INT-011). */
export const PDF_PT_PER_MM = 72 / 25.4;

/** Maximum circular sub-arc sweep for cubic Bezier conversion (22.5 deg = pi/8 <= 30 deg -> radial error <= 6.6e-8 * R < 3.5e-7 * R). */
const MAX_ARC_SUBSWEEP_RAD = Math.PI / 8;

const FIXED_PDF_DATE = 'D:20260101000000Z';
const FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0';
const FIXED_PDF_HEADER = '%PDF-1.4\n%SJCAD-1.8.0\n';

export interface PdfCubicSegment {
  readonly p0: Vec2;
  readonly p1: Vec2;
  readonly p2: Vec2;
  readonly p3: Vec2;
}

export interface PdfRgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface PdfStrokeStyle {
  readonly widthMm: number;
  readonly color: PdfRgbColor;
  readonly dashPatternMm?: readonly number[] | undefined;
}

export interface PdfPathPrimitive {
  readonly curves: readonly Curve2D[];
  readonly style: PdfStrokeStyle;
  readonly closed?: boolean | undefined;
  readonly fillColor?: PdfRgbColor | undefined;
}

export interface PdfPolygonFillPrimitive {
  readonly pointsMm: readonly Vec2[];
  readonly fillColor: PdfRgbColor;
}

export interface PdfTextPrimitive {
  readonly text: string;
  readonly positionMm: Vec2;
  readonly fontSizeMm: number;
  readonly bold?: boolean | undefined;
  readonly align?: 'left' | 'center' | 'right' | undefined;
  readonly rotationRad?: number | undefined;
  readonly color?: PdfRgbColor | undefined;
}

export interface VectorPdf14Input {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly title: string;
  readonly author?: string | undefined;
  readonly subject?: string | undefined;
  readonly paths: readonly PdfPathPrimitive[];
  readonly fills?: readonly PdfPolygonFillPrimitive[] | undefined;
  readonly texts?: readonly PdfTextPrimitive[] | undefined;
  readonly curveToleranceMm?: number | undefined;
}

export interface Pdf14PageSpec {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly paths: readonly PdfPathPrimitive[];
  readonly fills?: readonly PdfPolygonFillPrimitive[] | undefined;
  readonly texts?: readonly PdfTextPrimitive[] | undefined;
  readonly curveToleranceMm?: number | undefined;
}

export interface MultiPageVectorPdf14Input {
  readonly title: string;
  readonly author?: string | undefined;
  readonly subject?: string | undefined;
  readonly pages: readonly Pdf14PageSpec[];
  readonly curveToleranceMm?: number | undefined;
}

export interface Pdf14Metrics {
  readonly header: string;
  readonly isPdf14: boolean;
  readonly byteLength: number;
  readonly pageCount: number;
  readonly pageMediaBoxesMm: readonly { readonly widthMm: number; readonly heightMm: number }[];
  readonly mediaBoxPt: readonly [number, number, number, number];
  readonly widthMm: number;
  readonly heightMm: number;
  readonly xrefOffset: number;
  readonly xrefValid: boolean;
  readonly xrefEntryCount: number;
  readonly xrefErrors: readonly string[];
  readonly vectorBoundsMm: Bounds2D | null;
  readonly moveToCount: number;
  readonly lineToCount: number;
  readonly curveToCount: number;
  readonly textCount: number;
  readonly creationDate: string | null;
  readonly modDate: string | null;
  readonly producer: string | null;
  readonly trailerId: string | null;
  readonly hasCrLf: boolean;
}

/** Convert a canonical millimeter length or coordinate to exact ISO 32000-1 PDF points. */
export function mmToPdfPt(mm: number): number {
  if (!Number.isFinite(mm)) {
    throw new RangeError(`mmToPdfPt requires a finite millimeter value, received ${String(mm)}`);
  }
  return normalizeZero(mm * PDF_PT_PER_MM);
}

/**
 * Convert a circular arc into exact tangent-matching cubic Bezier segments with sub-arc sweep <= 30 deg.
 * Handle length k(delta) = (4/3) * tan(delta/4) guarantees maximum radial error <= 3.5e-7 * R (EQ-INT-011).
 */
export function arcToCubicBeziers(
  center: Vec2,
  radius: number,
  startAngleRad: number,
  sweepAngleRad: number,
): readonly PdfCubicSegment[] {
  if (
    !Number.isFinite(center[0]) ||
    !Number.isFinite(center[1]) ||
    !Number.isFinite(radius) ||
    radius <= 0 ||
    !Number.isFinite(startAngleRad) ||
    !Number.isFinite(sweepAngleRad)
  ) {
    throw new RangeError('arcToCubicBeziers requires finite center/angles and positive radius.');
  }
  if (Math.abs(sweepAngleRad) <= 1e-12) {
    return [];
  }

  const segCount = Math.max(1, Math.ceil(Math.abs(sweepAngleRad) / MAX_ARC_SUBSWEEP_RAD));
  const delta = sweepAngleRad / segCount;
  const k = (4 / 3) * Math.tan(delta / 4);
  const [cx, cy] = center;
  const segments: PdfCubicSegment[] = [];

  for (let i = 0; i < segCount; i += 1) {
    const a0 = startAngleRad + i * delta;
    const a1 = a0 + delta;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    segments.push({
      p0: [cx + radius * c0, cy + radius * s0],
      p1: [cx + radius * (c0 - k * s0), cy + radius * (s0 + k * c0)],
      p2: [cx + radius * (c1 + k * s1), cy + radius * (s1 - k * c1)],
      p3: [cx + radius * c1, cy + radius * s1],
    });
  }
  return segments;
}

/** Encode arbitrary text into a pure 7-bit ASCII PDF literal string using WinAnsi octal escapes. */
function encodePdfWinAnsiString(value: string): string {
  const out: string[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code === 0x0d || code === 0x0a) {
      out.push(' ');
    } else if (code === 0x28 || code === 0x29 || code === 0x5c) {
      out.push(`\\${value[i]!}`);
    } else if (code >= 0x20 && code <= 0x7e) {
      out.push(value[i]!);
    } else if (code === 0x2014) {
      // Em-dash in WinAnsiEncoding (0x97 = octal 227)
      out.push('\\227');
    } else if (code === 0x2013) {
      // En-dash in WinAnsiEncoding (0x96 = octal 226)
      out.push('\\226');
    } else if (code >= 0xa0 && code <= 0xff) {
      // Latin-1 supplement maps 1:1 in WinAnsiEncoding (e.g. Ø=0330, °=0260, µ=0265, ±=0261)
      out.push(`\\${code.toString(8).padStart(3, '0')}`);
    } else {
      out.push('?');
    }
  }
  return `(${out.join('')})`;
}

/** Estimate Helvetica text width in mm for deterministic alignment (zero external font dependencies). */
function estimateHelveticaWidthMm(text: string, fontSizeMm: number): number {
  return text.length * 0.56 * fontSizeMm;
}

/** Deterministic 32-hex-char trailer ID derived purely from PDF content bytes (K-08, zero Math.random/Date.now). */
function computeDeterministicHexId32(payload: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x243f6a88;
  let h4 = 0xb7e15162;
  for (let i = 0; i < payload.length; i += 1) {
    const c = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ ((c + i) & 0xff), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (c * 31 + i), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ ((c << 3) ^ i), 0x27d4eb2f) >>> 0;
  }
  return [h1, h2, h3, h4].map((v) => v.toString(16).toUpperCase().padStart(8, '0')).join('');
}

function fmtPt(mm: number, digits = 5): string {
  return formatFixedNumber(mmToPdfPt(mm), digits);
}

function fmtColorComponent(c: number): string {
  const clamped = Math.max(0, Math.min(1, c));
  return formatFixedNumber(clamped, 4);
}

function appendCurveCommands(
  cmds: string[],
  curve: Curve2D,
  curveTolMm: number,
): boolean {
  switch (curve.kind) {
    case 'line': {
      cmds.push(`${fmtPt(curve.start[0])} ${fmtPt(curve.start[1])} m`);
      cmds.push(`${fmtPt(curve.end[0])} ${fmtPt(curve.end[1])} l`);
      return true;
    }
    case 'arc': {
      const segs = arcToCubicBeziers(curve.center, curve.radius, curve.startAngle, curve.sweepAngle);
      if (segs.length === 0) return false;
      const first = segs[0]!;
      cmds.push(`${fmtPt(first.p0[0])} ${fmtPt(first.p0[1])} m`);
      for (const s of segs) {
        cmds.push(
          `${fmtPt(s.p1[0])} ${fmtPt(s.p1[1])} ${fmtPt(s.p2[0])} ${fmtPt(s.p2[1])} ${fmtPt(s.p3[0])} ${fmtPt(s.p3[1])} c`,
        );
      }
      return true;
    }
    case 'circle': {
      const segs = arcToCubicBeziers(curve.center, curve.radius, 0, 2 * Math.PI);
      const first = segs[0]!;
      cmds.push(`${fmtPt(first.p0[0])} ${fmtPt(first.p0[1])} m`);
      for (const s of segs) {
        cmds.push(
          `${fmtPt(s.p1[0])} ${fmtPt(s.p1[1])} ${fmtPt(s.p2[0])} ${fmtPt(s.p2[1])} ${fmtPt(s.p3[0])} ${fmtPt(s.p3[1])} c`,
        );
      }
      cmds.push('h');
      return true;
    }
    case 'cubic-bezier': {
      cmds.push(`${fmtPt(curve.p0[0])} ${fmtPt(curve.p0[1])} m`);
      cmds.push(
        `${fmtPt(curve.p1[0])} ${fmtPt(curve.p1[1])} ${fmtPt(curve.p2[0])} ${fmtPt(curve.p2[1])} ${fmtPt(curve.p3[0])} ${fmtPt(curve.p3[1])} c`,
      );
      return true;
    }
    case 'bspline': {
      const pts = discretizeCurve(curve, curveTolMm);
      if (pts.length < 2) return false;
      cmds.push(`${fmtPt(pts[0]![0])} ${fmtPt(pts[0]![1])} m`);
      for (let i = 1; i < pts.length; i += 1) {
        cmds.push(`${fmtPt(pts[i]![0])} ${fmtPt(pts[i]![1])} l`);
      }
      return true;
    }
    case 'polyline': {
      if (curve.points.length < 2) return false;
      cmds.push(`${fmtPt(curve.points[0]![0])} ${fmtPt(curve.points[0]![1])} m`);
      for (let i = 1; i < curve.points.length; i += 1) {
        cmds.push(`${fmtPt(curve.points[i]![0])} ${fmtPt(curve.points[i]![1])} l`);
      }
      if (curve.closed) {
        cmds.push('h');
      }
      return true;
    }
  }
}

function buildPageContentStream(
  page: Pdf14PageSpec,
  defaultCurveTolMm: number,
): { readonly mediaBoxStr: string; readonly streamBody: string } {
  if (!Number.isFinite(page.widthMm) || page.widthMm <= 0) {
    throw new RangeError(`PDF widthMm must be positive finite, received ${String(page.widthMm)}`);
  }
  if (!Number.isFinite(page.heightMm) || page.heightMm <= 0) {
    throw new RangeError(`PDF heightMm must be positive finite, received ${String(page.heightMm)}`);
  }
  const curveTolMm = page.curveToleranceMm ?? defaultCurveTolMm;
  if (!Number.isFinite(curveTolMm) || curveTolMm <= 0) {
    throw new RangeError(
      `PDF curveToleranceMm must be positive finite, received ${String(curveTolMm)}`,
    );
  }

  const widthPt = mmToPdfPt(page.widthMm);
  const heightPt = mmToPdfPt(page.heightMm);
  const mediaBoxStr = `[0 0 ${formatFixedNumber(widthPt, 10)} ${formatFixedNumber(heightPt, 10)}]`;

  const cmds: string[] = ['1 J', '1 j']; // round cap & round join

  for (const path of page.paths) {
    if (path.curves.length === 0) continue;
    if (!Number.isFinite(path.style.widthMm) || path.style.widthMm <= 0) {
      throw new RangeError(
        `PDF stroke widthMm must be positive finite, received ${String(path.style.widthMm)}`,
      );
    }
    cmds.push('q');
    cmds.push(`${fmtPt(path.style.widthMm, 4)} w`);
    cmds.push(
      `${fmtColorComponent(path.style.color.r)} ${fmtColorComponent(path.style.color.g)} ${fmtColorComponent(path.style.color.b)} RG`,
    );
    if (path.style.dashPatternMm !== undefined && path.style.dashPatternMm.length > 0) {
      const dashStr = path.style.dashPatternMm.map((d) => fmtPt(d, 4)).join(' ');
      cmds.push(`[${dashStr}] 0 d`);
    }
    if (path.fillColor !== undefined) {
      cmds.push(
        `${fmtColorComponent(path.fillColor.r)} ${fmtColorComponent(path.fillColor.g)} ${fmtColorComponent(path.fillColor.b)} rg`,
      );
    }
    let emitted = false;
    for (const curve of path.curves) {
      if (appendCurveCommands(cmds, curve, curveTolMm)) {
        emitted = true;
      }
    }
    if (emitted) {
      if (path.closed) {
        cmds.push('h');
      }
      cmds.push(path.fillColor !== undefined ? 'B' : 'S');
    }
    cmds.push('Q');
  }

  for (const fill of page.fills ?? []) {
    if (fill.pointsMm.length < 3) continue;
    cmds.push('q');
    cmds.push(
      `${fmtColorComponent(fill.fillColor.r)} ${fmtColorComponent(fill.fillColor.g)} ${fmtColorComponent(fill.fillColor.b)} rg`,
    );
    cmds.push(`${fmtPt(fill.pointsMm[0]![0])} ${fmtPt(fill.pointsMm[0]![1])} m`);
    for (let i = 1; i < fill.pointsMm.length; i += 1) {
      cmds.push(`${fmtPt(fill.pointsMm[i]![0])} ${fmtPt(fill.pointsMm[i]![1])} l`);
    }
    cmds.push('h f');
    cmds.push('Q');
  }

  for (const textItem of page.texts ?? []) {
    if (textItem.text.length === 0) continue;
    if (!Number.isFinite(textItem.fontSizeMm) || textItem.fontSizeMm <= 0) {
      throw new RangeError(
        `PDF fontSizeMm must be positive finite, received ${String(textItem.fontSizeMm)}`,
      );
    }
    const fontKey = textItem.bold ? '/F2' : '/F1';
    const fontPt = mmToPdfPt(textItem.fontSizeMm);
    const col = textItem.color ?? { r: 0, g: 0, b: 0 };
    const rot = textItem.rotationRad ?? 0;
    if (!Number.isFinite(rot)) {
      throw new RangeError(`PDF text rotationRad must be finite, received ${String(rot)}`);
    }
    const align = textItem.align ?? 'left';
    const estWidthMm = estimateHelveticaWidthMm(textItem.text, textItem.fontSizeMm);
    const localDxMm = align === 'center' ? -0.5 * estWidthMm : align === 'right' ? -estWidthMm : 0;
    const cosR = Math.cos(rot);
    const sinR = Math.sin(rot);
    const txMm = textItem.positionMm[0] + cosR * localDxMm;
    const tyMm = textItem.positionMm[1] + sinR * localDxMm;

    cmds.push('BT');
    cmds.push(
      `${fmtColorComponent(col.r)} ${fmtColorComponent(col.g)} ${fmtColorComponent(col.b)} rg`,
    );
    cmds.push(`${fontKey} ${formatFixedNumber(fontPt, 4)} Tf`);
    cmds.push(
      `${formatFixedNumber(cosR, 6)} ${formatFixedNumber(sinR, 6)} ${formatFixedNumber(-sinR, 6)} ${formatFixedNumber(cosR, 6)} ${fmtPt(txMm)} ${fmtPt(tyMm)} Tm`,
    );
    cmds.push(`${encodePdfWinAnsiString(textItem.text)} Tj`);
    cmds.push('ET');
  }

  return { mediaBoxStr, streamBody: `${cmds.join('\n')}\n` };
}

function assemblePdf14Bytes(
  objects: readonly string[],
  infoObjNum: number,
  trailerHash: string,
): Uint8Array {
  const parts: string[] = [FIXED_PDF_HEADER];
  const offsets: number[] = [0];
  let cursor = FIXED_PDF_HEADER.length;

  for (const obj of objects) {
    offsets.push(cursor);
    parts.push(obj);
    cursor += obj.length;
  }

  const xrefOffset = cursor;
  const xrefLines: string[] = [
    'xref',
    `0 ${String(objects.length + 1)}`,
    '0000000000 65535 f ',
  ];
  for (let i = 1; i < offsets.length; i += 1) {
    xrefLines.push(`${String(offsets[i]!).padStart(10, '0')} 00000 n `);
  }
  const trailer = [
    'trailer',
    `<< /Size ${String(objects.length + 1)} /Root 1 0 R /Info ${String(infoObjNum)} 0 R /ID [<${trailerHash}> <${trailerHash}>] >>`,
    'startxref',
    String(xrefOffset),
    '%%EOF',
    '',
  ].join('\n');

  parts.push(`${xrefLines.join('\n')}\n`);
  parts.push(trailer);

  const ascii = parts.join('');
  const bytes = new Uint8Array(ascii.length);
  for (let i = 0; i < ascii.length; i += 1) {
    bytes[i] = ascii.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Serialize 1:1 true-scale vector CAD geometry, filled polygons, and Helvetica text
 * into a deterministic, LF-only, zero-dependency PDF 1.4 byte array (EQ-INT-011, K-08).
 */
export function writeVectorPdf14(input: VectorPdf14Input): Uint8Array {
  const { mediaBoxStr, streamBody } = buildPageContentStream(input, input.curveToleranceMm ?? 1e-3);
  const trailerHash = computeDeterministicHexId32(`${mediaBoxStr}|${input.title}|${streamBody}`);

  const objects: readonly string[] = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n`,
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox ${mediaBoxStr} /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`,
    `5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`,
    `6 0 obj\n<< /Length ${String(streamBody.length)} >>\nstream\n${streamBody}endstream\nendobj\n`,
    `7 0 obj\n<< /Title ${encodePdfWinAnsiString(input.title)} /Author ${encodePdfWinAnsiString(input.author ?? '')} /Subject ${encodePdfWinAnsiString(input.subject ?? 'SJ Cad 1:1 Technical Drawing')} /Creator ${encodePdfWinAnsiString(FIXED_PDF_PRODUCER)} /Producer ${encodePdfWinAnsiString(FIXED_PDF_PRODUCER)} /CreationDate (${FIXED_PDF_DATE}) /ModDate (${FIXED_PDF_DATE}) >>\nendobj\n`,
  ];

  return assemblePdf14Bytes(objects, 7, trailerHash);
}

/**
 * Serialize a multi-page (N >= 1) 1:1 true-scale vector CAD drawing pack into a deterministic,
 * LF-only, zero-dependency PDF 1.4 byte array (EQ-INT-013, K-08).
 *
 * Deterministic 1-based object layout:
 * - `1`: /Catalog
 * - `2`: /Pages (`/Kids [5 0 R ... (3+2N) 0 R] /Count N`)
 * - `3`: /Font /F1 (/Helvetica), `4`: /Font /F2 (/Helvetica-Bold)
 * - Page p in 1..N: `3 + 2p` /Page, `4 + 2p` content stream
 * - `5 + 2N`: /Info (`FIXED_PDF_DATE`, `'SJ Cad 1.8.0'`), `6 + 2N` total xref entries.
 */
export function writeMultiPageVectorPdf14(input: MultiPageVectorPdf14Input): Uint8Array {
  if (input.pages.length === 0) {
    throw new RangeError('Multi-page PDF requires at least one page.');
  }
  const defaultCurveTolMm = input.curveToleranceMm ?? 1e-3;
  if (!Number.isFinite(defaultCurveTolMm) || defaultCurveTolMm <= 0) {
    throw new RangeError(
      `PDF curveToleranceMm must be positive finite, received ${String(defaultCurveTolMm)}`,
    );
  }

  const builtPages = input.pages.map((page) => buildPageContentStream(page, defaultCurveTolMm));
  const pageCount = builtPages.length;
  const kidsRefs: string[] = [];
  for (let p = 1; p <= pageCount; p += 1) {
    kidsRefs.push(`${String(3 + 2 * p)} 0 R`);
  }

  const objects: string[] = [
    `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`,
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRefs.join(' ')}] /Count ${String(pageCount)} >>\nendobj\n`,
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`,
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`,
  ];

  const hashParts: string[] = [input.title];
  for (let i = 0; i < pageCount; i += 1) {
    const p = i + 1;
    const pageObjNum = 3 + 2 * p;
    const streamObjNum = 4 + 2 * p;
    const { mediaBoxStr, streamBody } = builtPages[i]!;
    objects.push(
      `${String(pageObjNum)} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox ${mediaBoxStr} /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${String(streamObjNum)} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${String(streamObjNum)} 0 obj\n<< /Length ${String(streamBody.length)} >>\nstream\n${streamBody}endstream\nendobj\n`,
    );
    hashParts.push(mediaBoxStr, streamBody);
  }

  const infoObjNum = 5 + 2 * pageCount;
  objects.push(
    `${String(infoObjNum)} 0 obj\n<< /Title ${encodePdfWinAnsiString(input.title)} /Author ${encodePdfWinAnsiString(input.author ?? '')} /Subject ${encodePdfWinAnsiString(input.subject ?? 'SJ Cad 1:1 Multi-Sheet Technical Drawing')} /Creator ${encodePdfWinAnsiString(FIXED_PDF_PRODUCER)} /Producer ${encodePdfWinAnsiString(FIXED_PDF_PRODUCER)} /CreationDate (${FIXED_PDF_DATE}) /ModDate (${FIXED_PDF_DATE}) >>\nendobj\n`,
  );

  const trailerHash = computeDeterministicHexId32(hashParts.join('|'));
  return assemblePdf14Bytes(objects, infoObjNum, trailerHash);
}

/**
 * Independent read-back parser verifying PDF 1.4 header, exact /MediaBox mm dimensions,
 * byte-accurate xref table offsets, vector path coordinate bounds in mm, and K-08 determinism (EQ-INT-011).
 */
export function parsePdf14Metrics(pdfBytes: Uint8Array): Pdf14Metrics {
  const chars: string[] = new Array<string>(pdfBytes.length);
  for (let i = 0; i < pdfBytes.length; i += 1) {
    chars[i] = String.fromCharCode(pdfBytes[i]!);
  }
  const text = chars.join('');
  const firstNewline = text.indexOf('\n');
  const header = firstNewline >= 0 ? text.slice(0, firstNewline) : text;
  const isPdf14 = header === '%PDF-1.4';
  const hasCrLf = text.includes('\r');

  const mediaBoxRegex =
    /\/MediaBox\s*\[\s*([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s*\]/g;
  const pageMediaBoxesMm: { readonly widthMm: number; readonly heightMm: number }[] = [];
  let firstMediaBoxPt: readonly [number, number, number, number] | null = null;
  for (const match of text.matchAll(mediaBoxRegex)) {
    const mb0 = Number(match[1]);
    const mb1 = Number(match[2]);
    const mb2 = Number(match[3]);
    const mb3 = Number(match[4]);
    if (firstMediaBoxPt === null) {
      firstMediaBoxPt = [mb0, mb1, mb2, mb3];
    }
    pageMediaBoxesMm.push({
      widthMm: (mb2 - mb0) / PDF_PT_PER_MM,
      heightMm: (mb3 - mb1) / PDF_PT_PER_MM,
    });
  }
  if (firstMediaBoxPt === null) {
    throw new RangeError('PDF is missing a valid /MediaBox array.');
  }
  const mediaBoxPt = firstMediaBoxPt;
  const widthMm = pageMediaBoxesMm[0]!.widthMm;
  const heightMm = pageMediaBoxesMm[0]!.heightMm;
  const pagesCountMatch = /\/Type\s*\/Pages\b[\s\S]*?\/Count\s+(\d+)/.exec(text);
  const pageCount =
    pagesCountMatch !== null
      ? Number.parseInt(pagesCountMatch[1]!, 10)
      : pageMediaBoxesMm.length;

  const xrefErrors: string[] = [];
  const startxrefMatch = /startxref\n(\d+)\n%%EOF/.exec(text);
  let xrefOffset = -1;
  let xrefEntryCount = 0;
  if (startxrefMatch === null) {
    xrefErrors.push('Missing startxref/%%EOF trailer.');
  } else {
    xrefOffset = Number.parseInt(startxrefMatch[1]!, 10);
    if (!Number.isInteger(xrefOffset) || xrefOffset < 0 || xrefOffset >= text.length) {
      xrefErrors.push(`Invalid startxref byte offset ${String(xrefOffset)}.`);
    } else if (text.slice(xrefOffset, xrefOffset + 4) !== 'xref') {
      xrefErrors.push(`Bytes at startxref offset ${String(xrefOffset)} do not begin with "xref".`);
    } else {
      const xrefSlice = text.slice(xrefOffset);
      const trailerIdx = xrefSlice.indexOf('trailer');
      const tableText = trailerIdx >= 0 ? xrefSlice.slice(0, trailerIdx) : xrefSlice;
      const lines = tableText.split('\n').filter((line) => line.length > 0);
      if (lines.length < 3) {
        xrefErrors.push('Incomplete xref table.');
      } else {
        const headerParts = lines[1]!.trim().split(/\s+/);
        const startObj = Number.parseInt(headerParts[0] ?? '', 10);
        const declaredCount = Number.parseInt(headerParts[1] ?? '', 10);
        const entryLines = lines.slice(2);
        xrefEntryCount = entryLines.length;
        if (entryLines.length !== declaredCount) {
          xrefErrors.push(
            `xref entry count mismatch: declared ${String(declaredCount)}, found ${String(entryLines.length)}.`,
          );
        }
        for (let i = 0; i < entryLines.length; i += 1) {
          const entry = entryLines[i]!;
          const m = /^(\d{10}) (\d{5}) ([fn]) $/.exec(entry);
          if (m === null) {
            xrefErrors.push(`Malformed xref entry at index ${String(i)}: "${entry}".`);
            continue;
          }
          const objNum = startObj + i;
          const offset = Number.parseInt(m[1]!, 10);
          const kind = m[3]!;
          if (kind === 'n') {
            const expectedPrefix = `${String(objNum)} 0 obj`;
            const actual = text.slice(offset, offset + expectedPrefix.length);
            if (actual !== expectedPrefix) {
              xrefErrors.push(
                `xref offset ${String(offset)} for object ${String(objNum)} points to "${actual}" instead of "${expectedPrefix}".`,
              );
            }
          }
        }
      }
    }
  }

  // Parse vector coordinates from all content streams
  let minXPt = Number.POSITIVE_INFINITY;
  let minYPt = Number.POSITIVE_INFINITY;
  let maxXPt = Number.NEGATIVE_INFINITY;
  let maxYPt = Number.NEGATIVE_INFINITY;
  let hasVecPt = false;
  let moveToCount = 0;
  let lineToCount = 0;
  let curveToCount = 0;
  let textCount = 0;

  const trackPt = (xPt: number, yPt: number): void => {
    if (!Number.isFinite(xPt) || !Number.isFinite(yPt)) return;
    if (xPt < minXPt) minXPt = xPt;
    if (yPt < minYPt) minYPt = yPt;
    if (xPt > maxXPt) maxXPt = xPt;
    if (yPt > maxYPt) maxYPt = yPt;
    hasVecPt = true;
  };

  const streamRegex = /stream\n([\s\S]*?)endstream/g;
  let sm = streamRegex.exec(text);
  while (sm !== null) {
    const body = sm[1]!;
    const lines = body.split('\n');
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (line.length === 0) continue;
      if (line.endsWith(' m')) {
        const parts = line.split(/\s+/);
        if (parts.length === 3) {
          trackPt(Number(parts[0]), Number(parts[1]));
          moveToCount += 1;
        }
      } else if (line.endsWith(' l')) {
        const parts = line.split(/\s+/);
        if (parts.length === 3) {
          trackPt(Number(parts[0]), Number(parts[1]));
          lineToCount += 1;
        }
      } else if (line.endsWith(' c')) {
        const parts = line.split(/\s+/);
        if (parts.length === 7) {
          // Track on-curve endpoint (x3, y3) for exact curve bounds without handle overshoot
          trackPt(Number(parts[4]), Number(parts[5]));
          curveToCount += 1;
        }
      } else if (line.endsWith(' Tj')) {
        textCount += 1;
      }
    }
    sm = streamRegex.exec(text);
  }

  const vectorBoundsMm: Bounds2D | null = hasVecPt
    ? {
        min: [minXPt / PDF_PT_PER_MM, minYPt / PDF_PT_PER_MM],
        max: [maxXPt / PDF_PT_PER_MM, maxYPt / PDF_PT_PER_MM],
      }
    : null;

  const creationMatch = /\/CreationDate \(([^)]*)\)/.exec(text);
  const modMatch = /\/ModDate \(([^)]*)\)/.exec(text);
  const producerMatch = /\/Producer \(([^)]*)\)/.exec(text);
  const idMatch = /\/ID \[<([0-9A-Fa-f]+)> <([0-9A-Fa-f]+)>\]/.exec(text);

  return {
    header,
    isPdf14,
    byteLength: pdfBytes.length,
    pageCount,
    pageMediaBoxesMm,
    mediaBoxPt,
    widthMm,
    heightMm,
    xrefOffset,
    xrefValid: xrefErrors.length === 0,
    xrefEntryCount,
    xrefErrors,
    vectorBoundsMm,
    moveToCount,
    lineToCount,
    curveToCount,
    textCount,
    creationDate: creationMatch?.[1] ?? null,
    modDate: modMatch?.[1] ?? null,
    producer: producerMatch?.[1] ?? null,
    trailerId: idMatch !== null ? `${idMatch[1]}:${idMatch[2]}` : null,
    hasCrLf,
  };
}
