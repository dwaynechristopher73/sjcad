/**
 * Class 1 Offline Virtual Machine Verifier — CO2 Laser Cutter / Engraver
 * (`VM-LASER-01..06`, `OR-15`, `ADR 025` §3, `R16` §3.3, `A9` §4.1 & `H9-T2`).
 *
 * Independently re-parses raw emitted SVG and DXF bytes/text (never trusting
 * pre-serialization IR structs) and enforces scale, kerf, closed-path/duplicate-cut,
 * thin-web ligament, inner-before-outer + `DFM-L04` toxic-fume safety, and bed fit.
 */

import type { PrecisionProfileId, Vec2, Vec3 } from '@sjcad/kernel';
import { auditDxf } from '../2d/dxf-exporter.js';
import { importDxfToSketch } from '../2d/dxf-importer.js';
import {
  evaluateLeatherCamSafety,
  type LeatherCamPlyDescriptor,
} from '../2d/leather-cam-layers.js';
import { sha256Hex } from './certificate.js';
import {
  computeOverallStatus,
  type OfflineAccuracyCheck,
  type OfflineAccuracyReportV1,
  type OfflineCompensationSummary,
  type OfflineDimensionComparison,
  type ShopCalibrationOverlayInput,
  type VirtualMachinePresetV1,
} from './offline-verifier-types.js';
import {
  mergeCalibrationIntoPreset,
  requireVirtualMachinePreset,
} from './virtual-machine-catalog.js';

export interface Parsed2DLoop {
  readonly id: string;
  readonly operation: string;
  readonly layerName: string;
  readonly closed: boolean;
  readonly points: readonly Vec2[];
  readonly boundsMin: Vec2;
  readonly boundsMax: Vec2;
  readonly absAreaMm2: number;
  readonly emitIndex: number;
}

export interface ParsedSvgGeometry {
  readonly widthMm: number;
  readonly heightMm: number;
  readonly viewBox: readonly [number, number, number, number] | null;
  readonly hasMillimeterUnits: boolean;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly loops: readonly Parsed2DLoop[];
  readonly parseErrors: readonly string[];
}

export interface VerifyLaser2DInput {
  readonly format: 'svg' | 'dxf';
  readonly artifactText: string;
  readonly nominalBoundsMm: {
    readonly widthMm: number;
    readonly heightMm: number;
  };
  /** Optional nominal inner hole bounds (e.g., calibration window) for `-K/2` kerf check. */
  readonly nominalHoleBoundsMm?: {
    readonly widthMm: number;
    readonly heightMm: number;
  } | undefined;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  /** Expected laser kerf width in mm (0 for zero-kerf test coupon). */
  readonly expectedKerfMm?: number | undefined;
  /** Optional `OR-16` compensation applied during export. */
  readonly compensationApplied?: OfflineCompensationSummary | undefined;
  /** Optional multi-ply material stack for `DFM-L04` toxic-fume & chrome-tan HEPA check. */
  readonly plies?: readonly LeatherCamPlyDescriptor[] | undefined;
}

const SCALE_TOL_MM = 1e-3;
const GAP_TOL_MM = 1e-4;
const COINCIDENT_SEG_TOL_MM = 1e-3;

function dist2(a: Vec2, b: Vec2): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function computePointsBounds(pts: readonly Vec2[]): { readonly min: Vec2; readonly max: Vec2 } {
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  if (!Number.isFinite(minX)) {
    return { min: [0, 0], max: [0, 0] };
  }
  return { min: [minX, minY], max: [maxX, maxY] };
}

function polygonAbsArea(pts: readonly Vec2[]): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(sum) * 0.5;
}

function parseXmlAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const m = re.exec(tag);
  if (m === null) return null;
  return m[1] ?? m[2] ?? null;
}

function parseMmLength(raw: string | null): { readonly valueMm: number | null; readonly isMm: boolean } {
  if (raw === null) return { valueMm: null, isMm: false };
  const trimmed = raw.trim();
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)$/i.exec(trimmed);
  if (m === null) return { valueMm: null, isMm: false };
  const val = Number(m[1]);
  const unit = (m[2] ?? '').toLowerCase();
  if (!Number.isFinite(val)) return { valueMm: null, isMm: false };
  if (unit === 'mm') return { valueMm: val, isMm: true };
  if (unit === 'in') return { valueMm: val * 25.4, isMm: false };
  if (unit === 'cm') return { valueMm: val * 10, isMm: false };
  if (unit === 'px' || unit === '') return { valueMm: (val * 25.4) / 96, isMm: false };
  return { valueMm: null, isMm: false };
}

/** Sample SVG elliptical arc from `(x1, y1)` to `(x2, y2)` per W3C SVG 1.1 F.6.5–F.6.6. */
function sampleSvgArc(
  x1: number,
  y1: number,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  largeArc: number,
  sweep: number,
  x2: number,
  y2: number,
): Vec2[] {
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-12) return [];
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx < 1e-12 || ry < 1e-12) return [[x2, y2]];

  const phi = (phiDeg * Math.PI) / 180;
  const cosP = Math.cos(phi);
  const sinP = Math.sin(phi);
  const dx2 = (x1 - x2) * 0.5;
  const dy2 = (y1 - y2) * 0.5;
  const x1p = cosP * dx2 + sinP * dy2;
  const y1p = -sinP * dx2 + cosP * dy2;

  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) {
    const s = Math.sqrt(lam);
    rx *= s;
    ry *= s;
  }

  const num = Math.max(
    0,
    rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p,
  );
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const coef = (largeArc === sweep ? -1 : 1) * (den > 1e-18 ? Math.sqrt(num / den) : 0);
  const cxp = (coef * rx * y1p) / ry;
  const cyp = (-coef * ry * x1p) / rx;

  const cx = cosP * cxp - sinP * cyp + (x1 + x2) * 0.5;
  const cy = sinP * cxp + cosP * cyp + (y1 + y2) * 0.5;

  const vecAngle = (ux: number, uy: number, vx: number, vy: number): number => {
    const dot = ux * vx + uy * vy;
    const len = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    const ratio = len > 1e-18 ? Math.max(-1, Math.min(1, dot / len)) : 1;
    const sign = ux * vy - uy * vx < 0 ? -1 : 1;
    return sign * Math.acos(ratio);
  };

  const ux = (x1p - cxp) / rx;
  const uy = (y1p - cyp) / ry;
  const vx = (-x1p - cxp) / rx;
  const vy = (-y1p - cyp) / ry;
  const theta1 = vecAngle(1, 0, ux, uy);
  let dTheta = vecAngle(ux, uy, vx, vy);
  if (sweep === 0 && dTheta > 0) dTheta -= 2 * Math.PI;
  if (sweep === 1 && dTheta < 0) dTheta += 2 * Math.PI;

  const steps = Math.max(8, Math.ceil((Math.abs(dTheta) / (Math.PI * 2)) * 64));
  const pts: Vec2[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = theta1 + (dTheta * i) / steps;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    pts.push([
      cx + cosP * rx * ct - sinP * ry * st,
      cy + sinP * rx * ct + cosP * ry * st,
    ]);
  }
  return pts;
}

/** Parse SVG path `d` attribute into one or more polylines in SVG user units. */
function parseSvgPathD(d: string): { readonly points: Vec2[]; readonly closed: boolean }[] {
  const tokenRe = /([MmLlHhVvCcQqAaZz])|([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)/gi;
  const tokens: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = tokenRe.exec(d)) !== null) {
    tokens.push(match[0]);
  }

  const subpaths: { readonly points: Vec2[]; readonly closed: boolean }[] = [];
  let curPts: Vec2[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let cmd = '';
  let idx = 0;

  const nextNum = (): number => {
    const v = Number(tokens[idx]);
    idx += 1;
    return v;
  };
  const isCmd = (s: string | undefined): boolean => s !== undefined && /^[A-Za-z]$/.test(s);

  const flush = (closed: boolean): void => {
    if (curPts.length >= 2) {
      subpaths.push({ points: curPts, closed });
    }
    curPts = [];
  };

  while (idx < tokens.length) {
    const tok = tokens[idx]!;
    if (isCmd(tok)) {
      cmd = tok;
      idx += 1;
    }
    if (cmd === 'Z' || cmd === 'z') {
      if (curPts.length > 0 && dist2(curPts[curPts.length - 1]!, [sx, sy]) > 1e-9) {
        curPts.push([sx, sy]);
      }
      cx = sx;
      cy = sy;
      flush(true);
      cmd = '';
      continue;
    }

    if (cmd === 'M' || cmd === 'm') {
      flush(false);
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'm' ? cx + x : x;
      cy = cmd === 'm' ? cy + y : y;
      sx = cx;
      sy = cy;
      curPts = [[cx, cy]];
      cmd = cmd === 'm' ? 'l' : 'L';
    } else if (cmd === 'L' || cmd === 'l') {
      const x = nextNum();
      const y = nextNum();
      cx = cmd === 'l' ? cx + x : x;
      cy = cmd === 'l' ? cy + y : y;
      curPts.push([cx, cy]);
    } else if (cmd === 'H' || cmd === 'h') {
      const x = nextNum();
      cx = cmd === 'h' ? cx + x : x;
      curPts.push([cx, cy]);
    } else if (cmd === 'V' || cmd === 'v') {
      const y = nextNum();
      cy = cmd === 'v' ? cy + y : y;
      curPts.push([cx, cy]);
    } else if (cmd === 'C' || cmd === 'c') {
      const x1 = nextNum() + (cmd === 'c' ? cx : 0);
      const y1 = nextNum() + (cmd === 'c' ? cy : 0);
      const x2 = nextNum() + (cmd === 'c' ? cx : 0);
      const y2 = nextNum() + (cmd === 'c' ? cy : 0);
      const x3 = nextNum() + (cmd === 'c' ? cx : 0);
      const y3 = nextNum() + (cmd === 'c' ? cy : 0);
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= 16; s += 1) {
        const t = s / 16;
        const u = 1 - t;
        curPts.push([
          u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ]);
      }
      cx = x3;
      cy = y3;
    } else if (cmd === 'Q' || cmd === 'q') {
      const x1 = nextNum() + (cmd === 'q' ? cx : 0);
      const y1 = nextNum() + (cmd === 'q' ? cy : 0);
      const x2 = nextNum() + (cmd === 'q' ? cx : 0);
      const y2 = nextNum() + (cmd === 'q' ? cy : 0);
      const x0 = cx;
      const y0 = cy;
      for (let s = 1; s <= 12; s += 1) {
        const t = s / 12;
        const u = 1 - t;
        curPts.push([
          u * u * x0 + 2 * u * t * x1 + t * t * x2,
          u * u * y0 + 2 * u * t * y1 + t * t * y2,
        ]);
      }
      cx = x2;
      cy = y2;
    } else if (cmd === 'A' || cmd === 'a') {
      const rx = nextNum();
      const ry = nextNum();
      const rot = nextNum();
      const largeArc = nextNum();
      const sweep = nextNum();
      const x2 = nextNum() + (cmd === 'a' ? cx : 0);
      const y2 = nextNum() + (cmd === 'a' ? cy : 0);
      const arcPts = sampleSvgArc(cx, cy, rx, ry, rot, largeArc, sweep, x2, y2);
      for (const p of arcPts) curPts.push(p);
      cx = x2;
      cy = y2;
    } else {
      idx += 1;
    }
  }
  flush(false);
  return subpaths;
}

function parsePointsAttr(raw: string): Vec2[] {
  const nums = raw.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? [];
  const pts: Vec2[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number(nums[i]);
    const y = Number(nums[i + 1]);
    if (Number.isFinite(x) && Number.isFinite(y)) {
      pts.push([x, y]);
    }
  }
  return pts;
}

/**
 * Independently parse raw emitted SVG text into canonical mm loops, verifying root
 * `width`/`height` `mm` units and `viewBox` scale ratio.
 */
export function parseSvgGeometry(svgText: string): ParsedSvgGeometry {
  const parseErrors: string[] = [];
  const svgTagMatch = /<svg\b[^>]*>/i.exec(svgText);
  if (svgTagMatch === null) {
    return {
      widthMm: 0,
      heightMm: 0,
      viewBox: null,
      hasMillimeterUnits: false,
      scaleX: 1,
      scaleY: 1,
      loops: [],
      parseErrors: ['Missing root <svg> element.'],
    };
  }

  const svgTag = svgTagMatch[0];
  const wParsed = parseMmLength(parseXmlAttr(svgTag, 'width'));
  const hParsed = parseMmLength(parseXmlAttr(svgTag, 'height'));
  const hasMillimeterUnits = wParsed.isMm && hParsed.isMm;
  if (!hasMillimeterUnits) {
    parseErrors.push('Root <svg> width/height must explicitly declare millimeter ("mm") units.');
  }
  const widthMm = wParsed.valueMm ?? 0;
  const heightMm = hParsed.valueMm ?? 0;

  const vbAttr = parseXmlAttr(svgTag, 'viewBox');
  let viewBox: readonly [number, number, number, number] | null = null;
  let scaleX = 1;
  let scaleY = 1;
  if (vbAttr !== null) {
    const vbNums = vbAttr
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (vbNums.length === 4 && vbNums.every(Number.isFinite) && vbNums[2]! > 0 && vbNums[3]! > 0) {
      viewBox = [vbNums[0]!, vbNums[1]!, vbNums[2]!, vbNums[3]!];
      if (widthMm > 0 && heightMm > 0) {
        scaleX = widthMm / viewBox[2];
        scaleY = heightMm / viewBox[3];
      }
    } else {
      parseErrors.push(`Invalid SVG viewBox attribute "${vbAttr}".`);
    }
  } else {
    parseErrors.push('Missing SVG viewBox attribute.');
  }

  const vbX = viewBox?.[0] ?? 0;
  const vbY = viewBox?.[1] ?? 0;
  const vbH = viewBox?.[3] ?? heightMm;

  const mapPt = (p: Vec2): Vec2 => [
    (p[0] - vbX) * scaleX,
    (vbH - (p[1] - vbY)) * scaleY,
  ];

  const groupStack: { readonly operation: string; readonly layerName: string }[] = [];
  const loops: Parsed2DLoop[] = [];
  let emitIndex = 0;

  const tagRe = /<(\/)?([a-zA-Z][a-zA-Z0-9:-]*)([^>]*?)(\/)?>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(svgText)) !== null) {
    const isClosing = m[1] === '/';
    const tagName = m[2]!.toLowerCase();
    const attrs = m[3] ?? '';
    const isSelfClosing = m[4] === '/';

    if (tagName === 'g') {
      if (isClosing) {
        groupStack.pop();
      } else if (!isSelfClosing) {
        const parent = groupStack[groupStack.length - 1];
        const op = parseXmlAttr(attrs, 'data-operation') ?? parent?.operation ?? 'cut';
        const ln = parseXmlAttr(attrs, 'data-layer-name') ?? parseXmlAttr(attrs, 'id') ?? parent?.layerName ?? 'CUT';
        groupStack.push({ operation: op.toLowerCase(), layerName: ln });
      }
      continue;
    }
    if (isClosing) continue;

    const active = groupStack[groupStack.length - 1] ?? { operation: 'cut', layerName: 'CUT' };
    const idAttr = parseXmlAttr(attrs, 'id') ?? `${tagName}-${String(emitIndex)}`;

    const pushLoop = (rawPts: readonly Vec2[], closedFlag: boolean, subIdx = 0): void => {
      if (rawPts.length < 2) return;
      const pts = rawPts.map(mapPt);
      const isClosed = closedFlag || (pts.length >= 3 && dist2(pts[0]!, pts[pts.length - 1]!) <= GAP_TOL_MM);
      const cleanPts =
        isClosed && pts.length >= 2 && dist2(pts[0]!, pts[pts.length - 1]!) <= 1e-9
          ? pts.slice(0, -1)
          : pts;
      const b = computePointsBounds(cleanPts);
      loops.push({
        id: subIdx === 0 ? idAttr : `${idAttr}#${String(subIdx)}`,
        operation: active.operation,
        layerName: active.layerName,
        closed: isClosed,
        points: cleanPts,
        boundsMin: b.min,
        boundsMax: b.max,
        absAreaMm2: isClosed ? polygonAbsArea(cleanPts) : 0,
        emitIndex,
      });
      emitIndex += 1;
    };

    if (tagName === 'path') {
      const dAttr = parseXmlAttr(attrs, 'd');
      if (dAttr !== null) {
        const subs = parseSvgPathD(dAttr);
        subs.forEach((sub, sIdx) => pushLoop(sub.points, sub.closed, sIdx));
      }
    } else if (tagName === 'line') {
      const x1 = Number(parseXmlAttr(attrs, 'x1'));
      const y1 = Number(parseXmlAttr(attrs, 'y1'));
      const x2 = Number(parseXmlAttr(attrs, 'x2'));
      const y2 = Number(parseXmlAttr(attrs, 'y2'));
      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        pushLoop([[x1, y1], [x2, y2]], false);
      }
    } else if (tagName === 'polyline' || tagName === 'polygon') {
      const pAttr = parseXmlAttr(attrs, 'points');
      if (pAttr !== null) {
        pushLoop(parsePointsAttr(pAttr), tagName === 'polygon');
      }
    } else if (tagName === 'circle') {
      const cx = Number(parseXmlAttr(attrs, 'cx'));
      const cy = Number(parseXmlAttr(attrs, 'cy'));
      const r = Number(parseXmlAttr(attrs, 'r'));
      if ([cx, cy, r].every(Number.isFinite) && r > 0) {
        const pts: Vec2[] = [];
        for (let i = 0; i < 64; i += 1) {
          const a = (i / 64) * 2 * Math.PI;
          pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        pushLoop(pts, true);
      }
    } else if (tagName === 'rect') {
      const rx = Number(parseXmlAttr(attrs, 'x') ?? '0');
      const ry = Number(parseXmlAttr(attrs, 'y') ?? '0');
      const rw = Number(parseXmlAttr(attrs, 'width'));
      const rh = Number(parseXmlAttr(attrs, 'height'));
      if ([rx, ry, rw, rh].every(Number.isFinite) && rw > 0 && rh > 0) {
        pushLoop([[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]], true);
      }
    }
  }

  return {
    widthMm,
    heightMm,
    viewBox,
    hasMillimeterUnits,
    scaleX,
    scaleY,
    loops,
    parseErrors,
  };
}

interface RawSegment2D {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly layerName: string;
  readonly operation: string;
  readonly emitIndex: number;
}

function classifyDxfLayerOperation(layerName: string): string {
  const up = layerName.trim().toUpperCase();
  if (up.includes('CONSTRUCT')) return 'construction';
  if (up.includes('STITCH')) return 'stitch';
  if (up.includes('SCORE') || up.includes('SKIVE')) return 'score';
  if (up.includes('ENGRAVE')) return 'engrave';
  if (up.includes('CREASE')) return 'crease';
  if (up.includes('PEN')) return 'pen';
  if (up.includes('KNIFE')) return 'knife';
  return 'cut';
}

/** Independently extract layered 2D segments and loops from DXF ENTITIES section. */
export function parseDxfCutGeometry(dxfText: string): {
  readonly scaleToMm: number;
  readonly insunits: number | null;
  readonly auditErrors: readonly string[];
  readonly segments: readonly RawSegment2D[];
  readonly loops: readonly Parsed2DLoop[];
  readonly minBendRadiusMm: number | null;
  readonly totalCutLengthMm: number;
} {
  const audit = auditDxf(dxfText);
  const imported = importDxfToSketch(dxfText);
  const scale = imported.scaleToMm;

  const rawLines = dxfText.replace(/\r\n/g, '\n').split('\n');
  while (rawLines.length > 0 && rawLines[rawLines.length - 1] === '') rawLines.pop();
  const pairs: { readonly code: number; readonly value: string }[] = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i]!.trim(), 10);
    if (Number.isInteger(code)) {
      pairs.push({ code, value: rawLines[i + 1]!.trim() });
    }
  }

  const segments: RawSegment2D[] = [];
  const directLoops: Parsed2DLoop[] = [];
  let minBendRadiusMm: number | null = null;
  let totalCutLengthMm = 0;
  let emitIndex = 0;

  let inEntities = false;
  let i = 0;
  while (i < pairs.length) {
    const p = pairs[i]!;
    if (p.code === 0 && p.value === 'SECTION' && pairs[i + 1]?.code === 2) {
      inEntities = pairs[i + 1]!.value === 'ENTITIES';
      i += 2;
      continue;
    }
    if (p.code === 0 && p.value === 'ENDSEC') {
      inEntities = false;
      i += 1;
      continue;
    }
    if (!inEntities || p.code !== 0) {
      i += 1;
      continue;
    }

    const entityType = p.value;
    i += 1;
    const fields: { readonly code: number; readonly value: string }[] = [];
    while (i < pairs.length && pairs[i]!.code !== 0) {
      fields.push(pairs[i]!);
      i += 1;
    }

    const layerName = fields.find((f) => f.code === 8)?.value ?? '0';
    const operation = classifyDxfLayerOperation(layerName);
    const getNum = (code: number, fallback = 0): number => {
      const f = fields.find((x) => x.code === code);
      return f !== undefined ? Number(f.value) : fallback;
    };

    if (entityType === 'LINE') {
      const a: Vec2 = [getNum(10) * scale, getNum(20) * scale];
      const b: Vec2 = [getNum(11) * scale, getNum(21) * scale];
      segments.push({ a, b, layerName, operation, emitIndex });
      if (operation === 'cut') totalCutLengthMm += dist2(a, b);
      emitIndex += 1;
    } else if (entityType === 'CIRCLE') {
      const cx = getNum(10) * scale;
      const cy = getNum(20) * scale;
      const r = getNum(40) * scale;
      if (r > 0) {
        if (operation === 'cut') {
          totalCutLengthMm += 2 * Math.PI * r;
          minBendRadiusMm = minBendRadiusMm === null ? r : Math.min(minBendRadiusMm, r);
        }
        const pts: Vec2[] = [];
        for (let k = 0; k < 64; k += 1) {
          const ang = (k / 64) * 2 * Math.PI;
          pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
        }
        const b = computePointsBounds(pts);
        directLoops.push({
          id: `dxf-circle-${String(emitIndex)}`,
          operation,
          layerName,
          closed: true,
          points: pts,
          boundsMin: b.min,
          boundsMax: b.max,
          absAreaMm2: Math.PI * r * r,
          emitIndex,
        });
        for (let k = 0; k < pts.length; k += 1) {
          segments.push({ a: pts[k]!, b: pts[(k + 1) % pts.length]!, layerName, operation, emitIndex });
        }
        emitIndex += 1;
      }
    } else if (entityType === 'ARC') {
      const cx = getNum(10) * scale;
      const cy = getNum(20) * scale;
      const r = getNum(40) * scale;
      const startDeg = getNum(50);
      const endDeg = getNum(51);
      let sweepDeg = endDeg - startDeg;
      if (sweepDeg <= 0) sweepDeg += 360;
      const sweepRad = (sweepDeg * Math.PI) / 180;
      if (r > 0) {
        if (operation === 'cut') {
          totalCutLengthMm += r * sweepRad;
          minBendRadiusMm = minBendRadiusMm === null ? r : Math.min(minBendRadiusMm, r);
        }
        const steps = Math.max(8, Math.ceil((sweepDeg / 360) * 64));
        let prev: Vec2 = [
          cx + Math.cos((startDeg * Math.PI) / 180) * r,
          cy + Math.sin((startDeg * Math.PI) / 180) * r,
        ];
        for (let s = 1; s <= steps; s += 1) {
          const rad = ((startDeg + (sweepDeg * s) / steps) * Math.PI) / 180;
          const next: Vec2 = [cx + Math.cos(rad) * r, cy + Math.sin(rad) * r];
          segments.push({ a: prev, b: next, layerName, operation, emitIndex });
          prev = next;
        }
        emitIndex += 1;
      }
    } else if (entityType === 'LWPOLYLINE' || entityType === 'POLYLINE') {
      const flags = Math.round(getNum(70, 0));
      const closed = (flags & 1) !== 0;
      const verts: { x: number; y: number; bulge: number }[] = [];
      if (entityType === 'LWPOLYLINE') {
        let curX: number | null = null;
        let curY: number | null = null;
        let curBulge = 0;
        const flushVert = (): void => {
          if (curX !== null && curY !== null) {
            verts.push({ x: curX * scale, y: curY * scale, bulge: curBulge });
            curX = null;
            curY = null;
            curBulge = 0;
          }
        };
        for (const f of fields) {
          if (f.code === 10) {
            flushVert();
            curX = Number(f.value);
          } else if (f.code === 20) {
            curY = Number(f.value);
          } else if (f.code === 42) {
            curBulge = Number(f.value);
          }
        }
        flushVert();
      } else {
        // R12 POLYLINE followed by VERTEX ... SEQEND
        while (i < pairs.length) {
          const next = pairs[i]!;
          if (next.code === 0 && next.value === 'VERTEX') {
            i += 1;
            let vx = 0;
            let vy = 0;
            let vb = 0;
            while (i < pairs.length && pairs[i]!.code !== 0) {
              const vf = pairs[i]!;
              if (vf.code === 10) vx = Number(vf.value);
              else if (vf.code === 20) vy = Number(vf.value);
              else if (vf.code === 42) vb = Number(vf.value);
              i += 1;
            }
            verts.push({ x: vx * scale, y: vy * scale, bulge: vb });
          } else if (next.code === 0 && next.value === 'SEQEND') {
            i += 1;
            while (i < pairs.length && pairs[i]!.code !== 0) i += 1;
            break;
          } else {
            break;
          }
        }
      }

      if (verts.length >= 2) {
        const pts: Vec2[] = [];
        const segCount = closed ? verts.length : verts.length - 1;
        for (let v = 0; v < segCount; v += 1) {
          const v0 = verts[v]!;
          const v1 = verts[(v + 1) % verts.length]!;
          const p0: Vec2 = [v0.x, v0.y];
          const p1: Vec2 = [v1.x, v1.y];
          if (v === 0) pts.push(p0);
          if (Math.abs(v0.bulge) > 1e-9) {
            const chord = dist2(p0, p1);
            const theta = 4 * Math.atan(Math.abs(v0.bulge));
            const r = chord / (2 * Math.sin(theta * 0.5));
            if (operation === 'cut' && Number.isFinite(r) && r > 0) {
              totalCutLengthMm += r * theta;
              minBendRadiusMm = minBendRadiusMm === null ? r : Math.min(minBendRadiusMm, r);
            }
            const midX = (p0[0] + p1[0]) * 0.5;
            const midY = (p0[1] + p1[1]) * 0.5;
            const dx = (p1[0] - p0[0]) / chord;
            const dy = (p1[1] - p0[1]) / chord;
            const sag = Math.cos(theta * 0.5) * r;
            const sign = v0.bulge > 0 ? 1 : -1;
            const cx = midX - sign * dy * sag;
            const cy = midY + sign * dx * sag;
            const a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
            const signedSweep = sign * theta;
            const steps = Math.max(8, Math.ceil((theta / (2 * Math.PI)) * 64));
            let prev = p0;
            for (let s = 1; s <= steps; s += 1) {
              const ang = a0 + (signedSweep * s) / steps;
              const next: Vec2 = [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];
              segments.push({ a: prev, b: next, layerName, operation, emitIndex });
              pts.push(next);
              prev = next;
            }
          } else {
            segments.push({ a: p0, b: p1, layerName, operation, emitIndex });
            if (operation === 'cut') totalCutLengthMm += dist2(p0, p1);
            pts.push(p1);
          }
        }
        const loopClosed = closed || dist2(pts[0]!, pts[pts.length - 1]!) <= GAP_TOL_MM;
        const cleanPts =
          loopClosed && pts.length >= 2 && dist2(pts[0]!, pts[pts.length - 1]!) <= 1e-9
            ? pts.slice(0, -1)
            : pts;
        const b = computePointsBounds(cleanPts);
        directLoops.push({
          id: `dxf-lwpoly-${String(emitIndex)}`,
          operation,
          layerName,
          closed: loopClosed,
          points: cleanPts,
          boundsMin: b.min,
          boundsMax: b.max,
          absAreaMm2: loopClosed ? polygonAbsArea(cleanPts) : 0,
          emitIndex,
        });
        emitIndex += 1;
      }
    }
  }

  // Stitch loose LINE/ARC segments on each layer into closed/open loops when no direct LWPOLYLINE wrapped them
  const looseSegs = segments.filter(
    (s) => !directLoops.some((l) => l.emitIndex === s.emitIndex),
  );
  const stitched = stitchSegmentsToLoops(looseSegs);

  return {
    scaleToMm: scale,
    insunits: audit.insunits,
    auditErrors: audit.errors,
    segments,
    loops: [...directLoops, ...stitched].sort((a, b) => a.emitIndex - b.emitIndex),
    minBendRadiusMm,
    totalCutLengthMm,
  };
}

/** Graph-stitch loose 2D segments into maximal chains/loops using exact `GAP_TOL_MM`. */
function stitchSegmentsToLoops(segs: readonly RawSegment2D[]): Parsed2DLoop[] {
  const used = new Uint8Array(segs.length);
  const loops: Parsed2DLoop[] = [];
  let loopIdx = 0;

  for (let i = 0; i < segs.length; i += 1) {
    if (used[i] === 1) continue;
    const first = segs[i]!;
    used[i] = 1;
    const pts: Vec2[] = [first.a, first.b];
    let minEmit = first.emitIndex;

    let extended = true;
    while (extended) {
      extended = false;
      const tail = pts[pts.length - 1]!;
      for (let j = 0; j < segs.length; j += 1) {
        if (used[j] === 1) continue;
        const cand = segs[j]!;
        if (cand.operation !== first.operation) continue;
        if (dist2(tail, cand.a) <= GAP_TOL_MM) {
          used[j] = 1;
          pts.push(cand.b);
          if (cand.emitIndex < minEmit) minEmit = cand.emitIndex;
          extended = true;
          break;
        }
        if (dist2(tail, cand.b) <= GAP_TOL_MM) {
          used[j] = 1;
          pts.push(cand.a);
          if (cand.emitIndex < minEmit) minEmit = cand.emitIndex;
          extended = true;
          break;
        }
      }
    }

    const closed = pts.length >= 4 && dist2(pts[0]!, pts[pts.length - 1]!) <= GAP_TOL_MM;
    const cleanPts = closed ? pts.slice(0, -1) : pts;
    const b = computePointsBounds(cleanPts);
    loops.push({
      id: `stitched-${String(loopIdx)}`,
      operation: first.operation,
      layerName: first.layerName,
      closed,
      points: cleanPts,
      boundsMin: b.min,
      boundsMax: b.max,
      absAreaMm2: closed ? polygonAbsArea(cleanPts) : 0,
      emitIndex: minEmit,
    });
    loopIdx += 1;
  }

  return loops;
}

/** Check whether two 2D segments are collinear and overlap over a non-trivial length (> 1e-3 mm). */
function segmentsOverlapCollinear(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): boolean {
  const ux = a2[0] - a1[0];
  const uy = a2[1] - a1[1];
  const lenA = Math.hypot(ux, uy);
  const vx = b2[0] - b1[0];
  const vy = b2[1] - b1[1];
  const lenB = Math.hypot(vx, vy);
  if (lenA <= 1e-6 || lenB <= 1e-6) return false;

  const dirX = ux / lenA;
  const dirY = uy / lenA;
  // Cross product of unit directions must be ~0 (parallel)
  if (Math.abs(dirX * (vy / lenB) - dirY * (vx / lenB)) > 1e-4) return false;
  // Perpendicular distance from b1 to line a1->a2 must be <= COINCIDENT_SEG_TOL_MM
  const perpDist = Math.abs((b1[0] - a1[0]) * dirY - (b1[1] - a1[1]) * dirX);
  if (perpDist > COINCIDENT_SEG_TOL_MM) return false;

  // Project b1 and b2 onto a1->a2 parameter [0, lenA]
  const t1 = (b1[0] - a1[0]) * dirX + (b1[1] - a1[1]) * dirY;
  const t2 = (b2[0] - a1[0]) * dirX + (b2[1] - a1[1]) * dirY;
  const lo = Math.max(0, Math.min(t1, t2));
  const hi = Math.min(lenA, Math.max(t1, t2));
  return hi - lo > COINCIDENT_SEG_TOL_MM;
}

function pointToSegmentDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 <= 1e-18) return dist2(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function segmentToSegmentDist(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): number {
  return Math.min(
    pointToSegmentDist(a1, b1, b2),
    pointToSegmentDist(a2, b1, b2),
    pointToSegmentDist(b1, a1, a2),
    pointToSegmentDist(b2, a1, a2),
  );
}

function loopToSegments(loop: Parsed2DLoop): readonly (readonly [Vec2, Vec2])[] {
  const segs: [Vec2, Vec2][] = [];
  const n = loop.points.length;
  const count = loop.closed ? n : n - 1;
  for (let i = 0; i < count; i += 1) {
    const a = loop.points[i]!;
    const b = loop.points[(i + 1) % n]!;
    if (dist2(a, b) > 1e-9) {
      segs.push([a, b]);
    }
  }
  return segs;
}

function loopContainsBounds(outer: Parsed2DLoop, inner: Parsed2DLoop): boolean {
  return (
    outer.absAreaMm2 > inner.absAreaMm2 + 1e-4 &&
    inner.boundsMin[0] >= outer.boundsMin[0] - 1e-4 &&
    inner.boundsMax[0] <= outer.boundsMax[0] + 1e-4 &&
    inner.boundsMin[1] >= outer.boundsMin[1] - 1e-4 &&
    inner.boundsMax[1] <= outer.boundsMax[1] + 1e-4
  );
}

/**
 * Run Class 1 (`VM-LASER-01..06`) offline verification against raw emitted SVG or DXF text.
 */
export function verifyLaser2DArtifact(input: VerifyLaser2DInput): OfflineAccuracyReportV1 {
  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? 'trotec-speedy-400');
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'leather';
  const expectedKerfMm = input.expectedKerfMm ?? preset.defaultKerfMm ?? 0;
  const compScale: Vec3 = input.compensationApplied?.scale ?? [1, 1, 1];

  const artifactSha256 = sha256Hex(input.artifactText);

  let loops: readonly Parsed2DLoop[] = [];
  let cutSegments: readonly (readonly [Vec2, Vec2])[] = [];
  let unitValid = true;
  let parseErrors: readonly string[] = [];

  if (input.format === 'svg') {
    const parsed = parseSvgGeometry(input.artifactText);
    unitValid = parsed.hasMillimeterUnits && parsed.viewBox !== null;
    parseErrors = parsed.parseErrors;
    loops = parsed.loops;
    cutSegments = loops
      .filter((l) => l.operation === 'cut')
      .flatMap((l) => loopToSegments(l));
  } else {
    const parsed = parseDxfCutGeometry(input.artifactText);
    unitValid = parsed.insunits === 4 || parsed.insunits === null;
    parseErrors = parsed.auditErrors;
    loops = parsed.loops;
    cutSegments = parsed.segments
      .filter((s) => s.operation === 'cut')
      .map((s) => [s.a, s.b] as const);
  }

  const cutLoops = loops.filter((l) => l.operation === 'cut');
  const allCutPts = cutLoops.flatMap((l) => l.points);
  const cutBounds = computePointsBounds(allCutPts);
  const recW = allCutPts.length > 0 ? cutBounds.max[0] - cutBounds.min[0] : 0;
  const recH = allCutPts.length > 0 ? cutBounds.max[1] - cutBounds.min[1] : 0;

  const nominalW = input.nominalBoundsMm.widthMm;
  const nominalH = input.nominalBoundsMm.heightMm;
  const expectedOuterW = nominalW * compScale[0] + expectedKerfMm;
  const expectedOuterH = nominalH * compScale[1] + expectedKerfMm;

  const errX = Math.abs(recW - expectedOuterW);
  const errY = Math.abs(recH - expectedOuterH);
  const maxDimErr = Math.max(errX, errY);

  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: nominalW,
      expectedOutputValue: expectedOuterW,
      reconstructedOutputValue: recW,
      absoluteError: errX,
      tolerance: SCALE_TOL_MM,
      passed: errX <= SCALE_TOL_MM,
    },
    {
      axis: 'Y',
      nominalCadValue: nominalH,
      expectedOutputValue: expectedOuterH,
      reconstructedOutputValue: recH,
      absoluteError: errY,
      tolerance: SCALE_TOL_MM,
      passed: errY <= SCALE_TOL_MM,
    },
  ];

  const checks: OfflineAccuracyCheck[] = [];

  // VM-LASER-01: True 1:1 scale & unit integrity
  const scalePassed = unitValid && parseErrors.length === 0 && cutLoops.length > 0 && maxDimErr <= SCALE_TOL_MM;
  checks.push({
    id: 'VM-LASER-01',
    label: 'True 1:1 Scale & Unit Integrity',
    status: scalePassed ? 'PASS' : 'FAIL',
    measuredValueMm: maxDimErr,
    toleranceMm: SCALE_TOL_MM,
    measuredSummary: scalePassed
      ? `Reconstructed ${recW.toFixed(4)} x ${recH.toFixed(4)} mm (max err ${maxDimErr.toFixed(6)} mm <= 0.001 mm).`
      : `Scale/unit mismatch: unitsValid=${String(unitValid)}, parseErrors=${String(parseErrors.length)}, reconstructed ${recW.toFixed(4)} x ${recH.toFixed(4)} mm vs expected ${expectedOuterW.toFixed(4)} x ${expectedOuterH.toFixed(4)} mm (err ${maxDimErr.toFixed(4)} mm).`,
    remediation: scalePassed
      ? undefined
      : 'Ensure SVG declares explicit mm width/height/viewBox (or DXF $INSUNITS=4) and verify export scale & kerf settings.',
  });

  // VM-LASER-02: Kerf compensation audit (+K/2 outer, optional -K/2 inner hole)
  const observedOuterKerfX = recW - nominalW * compScale[0];
  const observedOuterKerfY = recH - nominalH * compScale[1];
  let maxKerfErr = Math.max(
    Math.abs(observedOuterKerfX - expectedKerfMm),
    Math.abs(observedOuterKerfY - expectedKerfMm),
  );
  let kerfDetail = `Outer kerf offset X=${observedOuterKerfX.toFixed(4)} mm, Y=${observedOuterKerfY.toFixed(4)} mm vs expected ${expectedKerfMm.toFixed(4)} mm`;

  if (input.nominalHoleBoundsMm !== undefined) {
    const outerLoop = [...cutLoops].sort((a, b) => b.absAreaMm2 - a.absAreaMm2)[0];
    const holeLoop = cutLoops.find((l) => outerLoop !== undefined && l !== outerLoop && loopContainsBounds(outerLoop, l));
    if (holeLoop !== undefined) {
      const holeW = holeLoop.boundsMax[0] - holeLoop.boundsMin[0];
      const holeH = holeLoop.boundsMax[1] - holeLoop.boundsMin[1];
      const expHoleW = input.nominalHoleBoundsMm.widthMm * compScale[0] - expectedKerfMm;
      const expHoleH = input.nominalHoleBoundsMm.heightMm * compScale[1] - expectedKerfMm;
      const holeErr = Math.max(Math.abs(holeW - expHoleW), Math.abs(holeH - expHoleH));
      if (holeErr > maxKerfErr) maxKerfErr = holeErr;
      kerfDetail += `; hole ${holeW.toFixed(4)} x ${holeH.toFixed(4)} mm vs ${expHoleW.toFixed(4)} x ${expHoleH.toFixed(4)} mm`;
    }
  }

  const kerfPassed = cutLoops.length > 0 && maxKerfErr <= SCALE_TOL_MM;
  checks.push({
    id: 'VM-LASER-02',
    label: 'Kerf Compensation Audit',
    status: kerfPassed ? 'PASS' : 'FAIL',
    measuredValueMm: maxKerfErr,
    toleranceMm: SCALE_TOL_MM,
    measuredSummary: `${kerfDetail} (max err ${maxKerfErr.toFixed(6)} mm).`,
    remediation: kerfPassed
      ? undefined
      : `Re-export with configured kerf (${expectedKerfMm.toFixed(3)} mm) or calibrate via Measurement Kit Test 1.`,
  });

  // VM-LASER-03: Closed-path continuity & duplicate coincident cut segments
  const openLoops = cutLoops.filter((l) => !l.closed);
  let duplicateCutSegments = 0;
  for (let i = 0; i < cutSegments.length; i += 1) {
    const [a1, a2] = cutSegments[i]!;
    for (let j = i + 1; j < cutSegments.length; j += 1) {
      const [b1, b2] = cutSegments[j]!;
      if (segmentsOverlapCollinear(a1, a2, b1, b2)) {
        duplicateCutSegments += 1;
      }
    }
  }
  const pathClean = openLoops.length === 0 && duplicateCutSegments === 0;
  checks.push({
    id: 'VM-LASER-03',
    label: 'Closed-Path & Duplicate Cut Audit',
    status: pathClean ? 'PASS' : 'FAIL',
    measuredValueMm: openLoops.length + duplicateCutSegments,
    toleranceMm: 0,
    measuredSummary: `openGaps=${String(openLoops.length)}, duplicateCutSegments=${String(duplicateCutSegments)} across ${String(cutLoops.length)} cut loop(s).`,
    remediation: pathClean
      ? undefined
      : 'Close all cut contour endpoints within 0.0001 mm and deduplicate overlapping cut vectors to prevent double-burn char.',
  });

  // VM-LASER-04: Kerf-collapse & thin-web ligament check between distinct cut loops
  let minWebMm = Number.POSITIVE_INFINITY;
  for (let i = 0; i < cutLoops.length; i += 1) {
    const segsA = loopToSegments(cutLoops[i]!);
    for (let j = i + 1; j < cutLoops.length; j += 1) {
      const segsB = loopToSegments(cutLoops[j]!);
      for (const [a1, a2] of segsA) {
        for (const [b1, b2] of segsB) {
          const d = segmentToSegmentDist(a1, a2, b1, b2);
          if (d < minWebMm) minWebMm = d;
        }
      }
    }
  }

  let webStatus: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  let webSummary = 'Single cut loop; no adjacent thin-web ligament.';
  if (Number.isFinite(minWebMm)) {
    webSummary = `Minimum inter-loop ligament web = ${minWebMm.toFixed(4)} mm (kerf = ${expectedKerfMm.toFixed(4)} mm).`;
    if (expectedKerfMm > 0 && minWebMm <= expectedKerfMm + 1e-9) {
      webStatus = 'FAIL';
    } else if (expectedKerfMm > 0 && minWebMm < 2.5 * expectedKerfMm) {
      webStatus = 'WARN';
    }
  }
  checks.push({
    id: 'VM-LASER-04',
    label: 'Kerf-Collapse & Thin-Web Ligament Check',
    status: webStatus,
    measuredValueMm: Number.isFinite(minWebMm) ? minWebMm : undefined,
    toleranceMm: expectedKerfMm > 0 ? 2.5 * expectedKerfMm : undefined,
    measuredSummary: webSummary,
    remediation:
      webStatus === 'PASS'
        ? undefined
        : `Increase spacing between adjacent cut paths above ${(2.5 * expectedKerfMm).toFixed(3)} mm to prevent kerf vaporization.`,
  });

  // VM-LASER-05: Operation layer validity, inner-before-outer order, & DFM-L04 toxic-fume safety
  let orderViolations = 0;
  for (const outer of cutLoops) {
    for (const inner of cutLoops) {
      if (outer !== inner && loopContainsBounds(outer, inner) && inner.emitIndex > outer.emitIndex) {
        orderViolations += 1;
      }
    }
  }
  const safety =
    input.plies !== undefined && input.plies.length > 0
      ? evaluateLeatherCamSafety('co2-laser', input.plies)
      : { allowed: true, blockedPlyIds: [], blockedMaterialIds: [], advisories: [] };

  let layerStatus: 'PASS' | 'WARN' | 'FAIL' = 'PASS';
  const layerNotes: string[] = [];
  if (!safety.allowed) {
    layerStatus = 'FAIL';
    layerNotes.push(safety.reason ?? 'DFM-L04 CO2 laser toxic-fume refusal.');
  } else {
    if (safety.advisories.length > 0) {
      layerStatus = 'WARN';
      layerNotes.push(...safety.advisories);
    }
    if (orderViolations > 0) {
      layerStatus = 'WARN';
      layerNotes.push(
        `${String(orderViolations)} inner hole loop(s) emitted after enclosing outer perimeter.`,
      );
    }
  }
  checks.push({
    id: 'VM-LASER-05',
    label: 'Operation Layers, Cut Order & DFM-L04 Fume Safety',
    status: layerStatus,
    measuredSummary:
      layerNotes.length > 0
        ? layerNotes.join(' | ')
        : `All ${String(cutLoops.length)} cut loop(s) ordered inner-before-outer with safe laser material stack.`,
    remediation:
      layerStatus === 'FAIL'
        ? 'Remove chlorinated/fluorinated/banned plies (PVC, Kydex, FKM, ePTFE, Neoprene, G10, spring steel) or route to clicker-die / knife-plotter / CNC.'
        : layerStatus === 'WARN'
          ? 'Enable active HEPA + activated-carbon fume extraction for chrome-tan leather and emit inner holes before outer perimeter.'
          : undefined,
  });

  // VM-LASER-06: Virtual bed envelope fit (0 deg or 90 deg) with OR-10 tiling guidance
  const bedX = preset.envelopeMm[0];
  const bedY = preset.envelopeMm[1];
  const fits0 = recW <= bedX + 1e-6 && recH <= bedY + 1e-6;
  const fits90 = recH <= bedX + 1e-6 && recW <= bedY + 1e-6;
  const fitsBed = bedX <= 0 || bedY <= 0 || fits0 || fits90;
  checks.push({
    id: 'VM-LASER-06',
    label: 'Virtual Laser Bed Envelope Fit',
    status: fitsBed ? 'PASS' : 'FAIL',
    measuredValueMm: Math.max(recW, recH),
    toleranceMm: Math.max(bedX, bedY),
    measuredSummary: fitsBed
      ? `Part ${recW.toFixed(2)} x ${recH.toFixed(2)} mm fits ${bedX} x ${bedY} mm bed (${fits0 ? '0 deg' : '90 deg rotated'}).`
      : `Part ${recW.toFixed(2)} x ${recH.toFixed(2)} mm exceeds ${bedX} x ${bedY} mm bed envelope (both 0 deg and 90 deg).`,
    remediation: fitsBed
      ? undefined
      : 'Enable OR-10 pass-through split-and-register tiling (exportTiled2D) with registration fiducials before cutting.',
  });

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: input.format,
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxDimErr,
    compensationApplied: input.compensationApplied,
    dimensions,
    checks,
    artifactSha256,
  };
}
