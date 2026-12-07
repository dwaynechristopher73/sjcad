import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { evaluateCubicBezier, type Curve2D } from '../../src/2d/export-2d-ir.js';
import {
  PDF_PT_PER_MM,
  arcToCubicBeziers,
  mmToPdfPt,
  parsePdf14Metrics,
  writeMultiPageVectorPdf14,
  writeVectorPdf14,
  type PdfStrokeStyle,
} from '../../src/2d/pdf-writer.js';

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function decodeAscii(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

const BLACK_STYLE: PdfStrokeStyle = {
  widthMm: 0.25,
  color: { r: 0, g: 0, b: 0 },
};

describe('Zero-dep 1:1 true-scale PDF 1.4 vector engine (EQ-INT-011, K-08)', () => {
  it('enforces exact ISO 32000-1 72/25.4 pt/mm conversion and normalizes negative zero', () => {
    expect(PDF_PT_PER_MM).toBeCloseTo(72 / 25.4, 15);
    expect(PDF_PT_PER_MM).toBeCloseTo(2.8346456692913384, 15);
    expect(mmToPdfPt(25.4)).toBeCloseTo(72, 14);
    expect(mmToPdfPt(297)).toBeCloseTo(841.8897637795276, 12);
    expect(Object.is(mmToPdfPt(-0), -0)).toBe(false);
    expect(mmToPdfPt(-0)).toBe(0);
    expect(() => mmToPdfPt(Number.NaN)).toThrow(/finite millimeter/);
    expect(() => mmToPdfPt(Number.POSITIVE_INFINITY)).toThrow(/finite millimeter/);
  });

  it('verifies ISO-A4, ISO-A3, ANSI-A, and ANSI-B /MediaBox exact dimensions <= 1e-9 mm via parsePdf14Metrics', () => {
    const sheets: readonly { readonly name: string; readonly w: number; readonly h: number }[] = [
      { name: 'ISO-A4', w: 297, h: 210 },
      { name: 'ISO-A3', w: 420, h: 297 },
      { name: 'ANSI-A', w: 279.4, h: 215.9 },
      { name: 'ANSI-B', w: 431.8, h: 279.4 },
    ];

    for (const s of sheets) {
      const pdf = writeVectorPdf14({
        widthMm: s.w,
        heightMm: s.h,
        title: `Sheet_${s.name}`,
        paths: [
          {
            curves: [{ kind: 'line', start: [10, 10], end: [s.w - 10, s.h - 10] }],
            style: BLACK_STYLE,
          },
        ],
      });

      const raw = decodeAscii(pdf);
      expect(raw).toContain('/Type /Catalog /Pages 2 0 R');
      expect(raw).toContain('/BaseFont /Helvetica /Encoding /WinAnsiEncoding');
      expect(raw).toContain('/BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding');
      expect(raw).toContain(`/Title (Sheet_${s.name})`);
      expect(raw).toContain('/Subject (SJ Cad 1:1 Technical Drawing)');

      const metrics = parsePdf14Metrics(pdf);
      expect(metrics.isPdf14).toBe(true);
      expect(metrics.header).toBe('%PDF-1.4');
      expect(metrics.byteLength).toBe(pdf.length);
      expect(metrics.hasCrLf).toBe(false);
      expect(metrics.xrefValid, metrics.xrefErrors.join('; ')).toBe(true);
      expect(metrics.xrefEntryCount).toBe(8);
      expect(metrics.xrefErrors).toEqual([]);
      expect(Math.abs(metrics.widthMm - s.w)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(metrics.heightMm - s.h)).toBeLessThanOrEqual(1e-9);
      expect(metrics.mediaBoxPt[0]).toBe(0);
      expect(metrics.mediaBoxPt[1]).toBe(0);
      expect(metrics.mediaBoxPt[2]).toBeCloseTo(s.w * PDF_PT_PER_MM, 8);
      expect(metrics.mediaBoxPt[3]).toBeCloseTo(s.h * PDF_PT_PER_MM, 8);
      expect(metrics.creationDate).toBe('D:20260101000000Z');
      expect(metrics.modDate).toBe('D:20260101000000Z');
      expect(metrics.producer).toBe('SJ Cad 1.8.0');
      expect(metrics.pageCount).toBe(1);
      expect(metrics.pageMediaBoxesMm).toHaveLength(1);
      expect(Math.abs(metrics.pageMediaBoxesMm[0]!.widthMm - s.w)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(metrics.pageMediaBoxesMm[0]!.heightMm - s.h)).toBeLessThanOrEqual(1e-9);
      expect(raw).toContain('%SJCAD-1.8.0\n');
      expect(raw).not.toContain('1.6.0');
      expect(metrics.trailerId).toMatch(/^[0-9A-F]{32}:[0-9A-F]{32}$/);
      const [idA, idB] = metrics.trailerId!.split(':');
      expect(idA).toBe(idB);
    }
  });

  it('verifies 100.000 x 60.000 mm physical calibration gauge box <= 1e-4 mm & WinAnsi escapes via independent read-back', () => {
    const x0 = 15;
    const y0 = 25;
    const gaugeW = 100;
    const gaugeH = 60;
    const pdf = writeVectorPdf14({
      widthMm: 297,
      heightMm: 210,
      title: 'Calibration_Gauge_100x60',
      author: 'SJ Cad Metrology',
      subject: '1:1 Physical Scale Verification',
      paths: [
        {
          curves: [
            {
              kind: 'polyline',
              points: [
                [x0, y0],
                [x0 + gaugeW, y0],
                [x0 + gaugeW, y0 + gaugeH],
                [x0, y0 + gaugeH],
              ],
              closed: true,
            },
          ],
          style: { widthMm: 0.35, color: { r: -0.5, g: 0.5, b: 1.5 } }, // tests clamping [0,1]
        },
      ],
      texts: [
        {
          text: 'Ø20° ±0.01 µm — – (ok\\1)\n\r\u2605',
          positionMm: [x0 + 50, y0 + 30],
          fontSizeMm: 3.0,
          bold: true,
          align: 'center',
        },
      ],
    });

    const raw = decodeAscii(pdf);
    expect(raw).toContain('1 J\n1 j\n');
    expect(raw).toContain('0.0000 0.5000 1.0000 RG\n');
    expect(raw).toContain('\nh\nS\nQ\n');
    expect(raw).toContain('/F2 ');
    // Exact WinAnsi octal escapes & backslash/parens escaping & CR/LF -> space & non-Latin1 -> ?
    expect(raw).toContain('(\\33020\\260 \\2610.01 \\265m \\227 \\226 \\(ok\\\\1\\)  ?) Tj');
    expect(raw).toContain('/Author (SJ Cad Metrology)');
    expect(raw).toContain('/Subject (1:1 Physical Scale Verification)');

    // Verify centered text X shift matches exact -0.5 * text.length * 0.56 * fontSizeMm
    const txtLen = 'Ø20° ±0.01 µm — – (ok\\1)\n\r\u2605'.length;
    const expectedTxPt = (x0 + 50 - 0.5 * txtLen * 0.56 * 3.0) * PDF_PT_PER_MM;
    const tmMatch = /1\.000000 0\.000000 0\.000000 1\.000000 ([-0-9.]+) ([-0-9.]+) Tm/.exec(raw);
    expect(tmMatch).not.toBeNull();
    expect(Number(tmMatch![1])).toBeCloseTo(expectedTxPt, 3);
    expect(Number(tmMatch![2])).toBeCloseTo((y0 + 30) * PDF_PT_PER_MM, 3);

    const metrics = parsePdf14Metrics(pdf);
    expect(metrics.xrefValid).toBe(true);
    expect(metrics.vectorBoundsMm).not.toBeNull();
    const b = metrics.vectorBoundsMm!;
    expect(Math.abs(b.min[0] - x0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(b.min[1] - y0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(b.max[0] - (x0 + gaugeW))).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(b.max[1] - (y0 + gaugeH))).toBeLessThanOrEqual(1e-4);
    expect(metrics.moveToCount).toBe(1);
    expect(metrics.lineToCount).toBe(3);
    expect(metrics.textCount).toBe(1);
  });

  it('converts circular arcs to cubic Beziers with <= 3.5e-7 * R radial error (EQ-INT-011)', () => {
    const radius = 50;
    const center = [10, -20] as const;

    const fullSegs = arcToCubicBeziers(center, radius, 0, 2 * Math.PI);
    expect(fullSegs.length).toBe(16);

    const cwSegs = arcToCubicBeziers(center, radius, Math.PI / 2, -Math.PI);
    expect(cwSegs.length).toBe(8);
    expect(cwSegs[0]!.p0[0]).toBeCloseTo(10, 9);
    expect(cwSegs[0]!.p0[1]).toBeCloseTo(30, 9);
    expect(cwSegs[7]!.p3[0]).toBeCloseTo(10, 9);
    expect(cwSegs[7]!.p3[1]).toBeCloseTo(-70, 9);

    expect(arcToCubicBeziers(center, radius, 0, 0)).toEqual([]);
    expect(arcToCubicBeziers(center, radius, 0, 1e-13)).toEqual([]);

    let maxRelErr = 0;
    for (const seg of [...fullSegs, ...cwSegs]) {
      for (let i = 0; i <= 20; i += 1) {
        const pt = evaluateCubicBezier(seg.p0, seg.p1, seg.p2, seg.p3, i / 20);
        const rActual = Math.hypot(pt[0] - center[0], pt[1] - center[1]);
        const relErr = Math.abs(rActual - radius) / radius;
        if (relErr > maxRelErr) maxRelErr = relErr;
      }
    }
    expect(maxRelErr).toBeLessThanOrEqual(1e-7);
    expect(maxRelErr).toBeLessThanOrEqual(3.5e-7);

    expect(() => arcToCubicBeziers([Number.NaN, 0], 10, 0, Math.PI)).toThrow(/finite center/);
    expect(() => arcToCubicBeziers([0, Number.NaN], 10, 0, Math.PI)).toThrow(/finite center/);
    expect(() => arcToCubicBeziers([0, 0], 0, 0, Math.PI)).toThrow(/finite center/);
    expect(() => arcToCubicBeziers([0, 0], -5, 0, Math.PI)).toThrow(/finite center/);
    expect(() => arcToCubicBeziers([0, 0], 10, Number.POSITIVE_INFINITY, Math.PI)).toThrow(/finite center/);
    expect(() => arcToCubicBeziers([0, 0], 10, 0, Number.NaN)).toThrow(/finite center/);
  });

  it('serializes all Curve2D kinds, dashes, fills, rotations, alignments deterministically (K-08)', () => {
    const curves: readonly Curve2D[] = [
      { kind: 'line', start: [20, 20], end: [120, 20] },
      { kind: 'arc', center: [70, 70], radius: 25, startAngle: 0, sweepAngle: Math.PI / 2 },
      { kind: 'arc', center: [70, 70], radius: 25, startAngle: 0, sweepAngle: 0 },
      { kind: 'circle', center: [140, 80], radius: 15 },
      { kind: 'cubic-bezier', p0: [20, 40], p1: [40, 80], p2: [80, 80], p3: [100, 40] },
      {
        kind: 'bspline',
        degree: 2,
        poles: [
          [20, 120],
          [60, 150],
          [100, 120],
        ],
        knots: [0, 1],
        multiplicities: [3, 3],
        periodic: false,
      },
      { kind: 'polyline', points: [[150, 20], [180, 40]], closed: false },
      { kind: 'polyline', points: [[150, 20]], closed: false },
    ];

    const build = (title = 'All_Primitives'): Uint8Array =>
      writeVectorPdf14({
        widthMm: 297,
        heightMm: 210,
        title,
        paths: [
          { curves: [], style: BLACK_STYLE },
          {
            curves,
            style: {
              widthMm: 0.2,
              color: { r: 0.1, g: 0.2, b: 0.8 },
              dashPatternMm: [2.0, 1.0],
            },
            closed: true,
            fillColor: { r: 0.9, g: 0.95, b: 1.0 },
          },
          {
            curves: [{ kind: 'line', start: [25, 25], end: [35, 35] }],
            style: { widthMm: 0.3, color: { r: 0, g: 0, b: 0 } },
          },
        ],
        fills: [
          {
            pointsMm: [
              [10, 10],
              [15, 12],
              [15, 8],
            ],
            fillColor: { r: 0.2, g: 0.3, b: 0.4 },
          },
          { pointsMm: [[0, 0], [1, 1]], fillColor: { r: 0, g: 0, b: 0 } },
        ],
        texts: [
          { text: '', positionMm: [10, 10], fontSizeMm: 2.5 },
          { text: 'LEFT', positionMm: [20, 160], fontSizeMm: 3.0, align: 'left' },
          { text: 'CENTER', positionMm: [100, 160], fontSizeMm: 3.0, align: 'center', bold: true },
          {
            text: 'RIGHT',
            positionMm: [200, 160],
            fontSizeMm: 2.8,
            align: 'right',
            rotationRad: Math.PI / 2,
            color: { r: 0.2, g: 0.2, b: 0.2 },
          },
        ],
      });

    const run1 = build('All_Primitives');
    const run2 = build('All_Primitives');
    const run3 = build('All_Primitives');
    const diffTitle = build('Different_Title');
    expect(sha256Hex(run1)).toBe(sha256Hex(run2));
    expect(sha256Hex(run2)).toBe(sha256Hex(run3));
    expect(parsePdf14Metrics(run1).trailerId).not.toBe(parsePdf14Metrics(diffTitle).trailerId);

    const raw = decodeAscii(run1);
    expect(raw).toContain(`[${(2 * PDF_PT_PER_MM).toFixed(4)} ${(1 * PDF_PT_PER_MM).toFixed(4)}] 0 d`);
    expect(raw).toContain('0.1000 0.2000 0.8000 RG');
    expect(raw).toContain('0.9000 0.9500 1.0000 rg');
    expect(raw).toContain('\nh\nB\nQ\n');
    expect(raw).toContain('\nS\nQ\n');
    expect(raw).toContain('0.2000 0.3000 0.4000 rg');
    expect(raw).toContain('\nh f\nQ\n');
    // Rotated 90 deg right-aligned text matrix: cos=0, sin=1, -sin=-1, cos=0
    expect(raw).toContain('0.000000 1.000000 -1.000000 0.000000 ');
    // Check right-aligned vertical Y shift: 160 - 5 * 0.56 * 2.8
    const expectedRightYPt = (160 - 5 * 0.56 * 2.8) * PDF_PT_PER_MM;
    expect(raw).toContain(`${(200 * PDF_PT_PER_MM).toFixed(5)} ${expectedRightYPt.toFixed(5)} Tm`);

    const metrics = parsePdf14Metrics(run1);
    expect(metrics.xrefValid).toBe(true);
    expect(metrics.curveToCount).toBe(21); // 4 arc (90/22.5) + 16 circle + 1 bezier
    expect(metrics.textCount).toBe(3);
    expect(metrics.vectorBoundsMm).not.toBeNull();
    expect(metrics.vectorBoundsMm!.max[0]).toBeCloseTo(180, 3);
    expect(metrics.vectorBoundsMm!.min[0]).toBeCloseTo(10, 3);
    expect(metrics.vectorBoundsMm!.min[1]).toBeCloseTo(8, 3);
    expect(metrics.vectorBoundsMm!.max[1]).toBeGreaterThan(130);
  });

  it('rejects invalid PDF inputs and detects every xref/MediaBox corruption mode via parsePdf14Metrics', () => {
    expect(() =>
      writeVectorPdf14({ widthMm: 0, heightMm: 210, title: 'BadW', paths: [] }),
    ).toThrow(/widthMm/);
    expect(() =>
      writeVectorPdf14({ widthMm: 297, heightMm: -10, title: 'BadH', paths: [] }),
    ).toThrow(/heightMm/);
    expect(() =>
      writeVectorPdf14({ widthMm: 297, heightMm: 210, title: 'BadTol', paths: [], curveToleranceMm: 0 }),
    ).toThrow(/curveToleranceMm/);
    expect(() =>
      writeVectorPdf14({
        widthMm: 297,
        heightMm: 210,
        title: 'BadStroke',
        paths: [
          {
            curves: [{ kind: 'line', start: [0, 0], end: [10, 10] }],
            style: { widthMm: 0, color: { r: 0, g: 0, b: 0 } },
          },
        ],
      }),
    ).toThrow(/widthMm/);
    expect(() =>
      writeVectorPdf14({
        widthMm: 297,
        heightMm: 210,
        title: 'BadFont',
        paths: [],
        texts: [{ text: 'X', positionMm: [10, 10], fontSizeMm: 0 }],
      }),
    ).toThrow(/fontSizeMm/);
    expect(() =>
      writeVectorPdf14({
        widthMm: 297,
        heightMm: 210,
        title: 'BadRot',
        paths: [],
        texts: [{ text: 'X', positionMm: [10, 10], fontSizeMm: 3, rotationRad: Number.NaN }],
      }),
    ).toThrow(/rotationRad/);

    expect(() => parsePdf14Metrics(new TextEncoder().encode('%PDF-1.4\n%%EOF\n'))).toThrow(/MediaBox/);

    const valid = writeVectorPdf14({ widthMm: 100, heightMm: 100, title: 'T', paths: [] });
    const text = decodeAscii(valid);
    expect(parsePdf14Metrics(valid).vectorBoundsMm).toBeNull();

    // 1. Out-of-range startxref offset
    const oobOffset = text.replace(/startxref\n\d+\n%%EOF/, 'startxref\n999999\n%%EOF');
    const oobM = parsePdf14Metrics(new TextEncoder().encode(oobOffset));
    expect(oobM.xrefValid).toBe(false);
    expect(oobM.xrefErrors[0]).toContain('Invalid startxref');

    // 2. startxref pointing to non-"xref" bytes
    const badOffset = text.replace(/startxref\n\d+\n%%EOF/, 'startxref\n12\n%%EOF');
    const badM = parsePdf14Metrics(new TextEncoder().encode(badOffset));
    expect(badM.xrefValid).toBe(false);
    expect(badM.xrefErrors[0]).toContain('do not begin with "xref"');

    // 3. Declared xref entry count mismatch
    const wrongCount = text.replace('xref\n0 8\n', 'xref\n0 9\n');
    const wcM = parsePdf14Metrics(new TextEncoder().encode(wrongCount));
    expect(wcM.xrefValid).toBe(false);
    expect(wcM.xrefErrors.some((e) => e.includes('count mismatch'))).toBe(true);

    // 4. Malformed xref entry line
    const malEntry = text.replace('0000000000 65535 f ', 'BAD_XREF_ENTRY');
    const malM = parsePdf14Metrics(new TextEncoder().encode(malEntry));
    expect(malM.xrefValid).toBe(false);
    expect(malM.xrefErrors.some((e) => e.includes('Malformed xref entry'))).toBe(true);

    // 5. Wrong object byte offset in xref
    const wrongObjOff = text.replace(/(\d{10}) 00000 n /, '0000000005 00000 n ');
    const woM = parsePdf14Metrics(new TextEncoder().encode(wrongObjOff));
    expect(woM.xrefValid).toBe(false);
    expect(woM.xrefErrors.some((e) => e.includes('points to'))).toBe(true);

    // 6. Missing startxref trailer
    const noTrailer = text.replace(/startxref[\s\S]*$/, '');
    const ntM = parsePdf14Metrics(new TextEncoder().encode(noTrailer));
    expect(ntM.xrefValid).toBe(false);
    expect(ntM.xrefErrors[0]).toContain('Missing startxref');
  });

  it('writes deterministic multi-page PDF 1.4 (2-page & 3-page mixed ISO/ANSI) with exact 6+2N xref, MediaBox <= 1e-9 mm & K-08 3x SHA-256 (EQ-INT-013)', () => {
    const buildPack = (pages: readonly { readonly w: number; readonly h: number; readonly label: string }[]): Uint8Array =>
      writeMultiPageVectorPdf14({
        title: 'MultiSheet_Pack',
        author: 'SJ Cad Metrology',
        pages: pages.map((p) => ({
          widthMm: p.w,
          heightMm: p.h,
          paths: [
            {
              curves: [{ kind: 'line', start: [10, 10], end: [p.w - 10, p.h - 10] }],
              style: BLACK_STYLE,
            },
          ],
          texts: [{ text: p.label, positionMm: [20, 20], fontSizeMm: 3.0, bold: true }],
        })),
      });

    // 2-page mixed ISO-A3 + ISO-A4 pack
    const twoPageSpecs = [
      { w: 420, h: 297, label: 'SHEET 1 OF 2' },
      { w: 297, h: 210, label: 'SHEET 2 OF 2' },
    ] as const;
    const p2a = buildPack(twoPageSpecs);
    const p2b = buildPack(twoPageSpecs);
    const p2c = buildPack(twoPageSpecs);
    expect(sha256Hex(p2a)).toBe(sha256Hex(p2b));
    expect(sha256Hex(p2b)).toBe(sha256Hex(p2c));

    const m2 = parsePdf14Metrics(p2a);
    expect(m2.isPdf14).toBe(true);
    expect(m2.hasCrLf).toBe(false);
    expect(m2.producer).toBe('SJ Cad 1.8.0');
    expect(m2.pageCount).toBe(2);
    expect(m2.pageMediaBoxesMm).toHaveLength(2);
    expect(m2.xrefValid, m2.xrefErrors.join('; ')).toBe(true);
    expect(m2.xrefEntryCount).toBe(6 + 2 * 2); // 10 entries (0 free + 9 objects)
    expect(Math.abs(m2.pageMediaBoxesMm[0]!.widthMm - 420)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(m2.pageMediaBoxesMm[0]!.heightMm - 297)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(m2.pageMediaBoxesMm[1]!.widthMm - 297)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(m2.pageMediaBoxesMm[1]!.heightMm - 210)).toBeLessThanOrEqual(1e-9);

    const raw2 = decodeAscii(p2a);
    expect(raw2).toContain('/Type /Pages /Kids [5 0 R 7 0 R] /Count 2');
    expect(raw2).toContain('/Info 9 0 R');
    expect(raw2).toContain('/Subject (SJ Cad 1:1 Multi-Sheet Technical Drawing)');
    expect(raw2).not.toContain('1.6.0');

    // 3-page mixed ISO-A4 + ANSI-A + ANSI-B pack
    const threePageSpecs = [
      { w: 297, h: 210, label: 'TILE 1/3' },
      { w: 279.4, h: 215.9, label: 'TILE 2/3' },
      { w: 431.8, h: 279.4, label: 'TILE 3/3' },
    ] as const;
    const p3 = buildPack(threePageSpecs);
    const m3 = parsePdf14Metrics(p3);
    expect(m3.pageCount).toBe(3);
    expect(m3.xrefValid).toBe(true);
    expect(m3.xrefEntryCount).toBe(6 + 2 * 3); // 12 entries
    expect(m3.pageMediaBoxesMm).toHaveLength(3);
    for (let i = 0; i < threePageSpecs.length; i += 1) {
      expect(Math.abs(m3.pageMediaBoxesMm[i]!.widthMm - threePageSpecs[i]!.w)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(m3.pageMediaBoxesMm[i]!.heightMm - threePageSpecs[i]!.h)).toBeLessThanOrEqual(1e-9);
    }

    // Input validation traps
    expect(() => writeMultiPageVectorPdf14({ title: 'Empty', pages: [] })).toThrow(/at least one page/);
    expect(() =>
      writeMultiPageVectorPdf14({
        title: 'BadTol',
        curveToleranceMm: 0,
        pages: [{ widthMm: 297, heightMm: 210, paths: [] }],
      }),
    ).toThrow(/curveToleranceMm/);
    expect(() =>
      writeMultiPageVectorPdf14({
        title: 'BadPageW',
        pages: [{ widthMm: -10, heightMm: 210, paths: [] }],
      }),
    ).toThrow(/widthMm/);

    // H15-T4 Trap #1 Negative Controls:
    // (a) MediaBox scale drift > 1e-4 mm (+0.5 pt = +0.176 mm) is caught loudly by parsePdf14Metrics
    const driftedText = raw2.replace(
      /\/MediaBox \[0 0 ([0-9.]+) ([0-9.]+)\]/,
      (_m, wPt: string, hPt: string) => `/MediaBox [0 0 ${(Number(wPt) + 0.5).toFixed(10)} ${hPt}]`,
    );
    const driftedMetrics = parsePdf14Metrics(new TextEncoder().encode(driftedText));
    expect(Math.abs(driftedMetrics.pageMediaBoxesMm[0]!.widthMm - 420)).toBeGreaterThan(1e-4);

    // (b) Broken multi-page xref offset for page 2 object (7 0 obj) is caught loudly
    const xrefIdx = raw2.indexOf('xref\n');
    const brokenMultiXref =
      raw2.slice(0, xrefIdx) +
      raw2.slice(xrefIdx).replace(/(\d{10} 00000 n \n){7}/, (block) => {
        const lines = block.trimEnd().split('\n');
        lines[6] = '0000000010 00000 n ';
        return `${lines.join('\n')}\n`;
      });
    const brokenMetrics = parsePdf14Metrics(new TextEncoder().encode(brokenMultiXref));
    expect(brokenMetrics.xrefValid).toBe(false);
    expect(brokenMetrics.xrefErrors.some((e) => e.includes('object 7'))).toBe(true);
  });
});
