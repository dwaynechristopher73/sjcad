/**
 * Pure-TS FIPS-180-4 SHA-256, `K-08` Deterministic `OfflineVerificationCertificateV1`
 * (JSON/Markdown/HTML, zero timestamps), and 1:1 Printable Reference Overlay SVG
 * (`50.00 mm` & `100.00 mm` calibration scale bars) (`OR-15`, `ADR 025` §3, `R16` §3.5).
 *
 * Zero `node:crypto`, DOM, or Three.js imports — identical byte output in Node & Web Workers.
 */

import { encodeUtf8 } from '../3d/zip-writer.js';
import {
  computeDocumentBounds,
  discretizeContour,
  formatFixedNumber,
  getCurveApproxToleranceMm,
  type Export2DDocument,
} from '../2d/export-2d-ir.js';
import type {
  OfflineAccuracyReportV1,
  OfflineVerificationCertificateV1,
} from './offline-verifier-types.js';

/** FIPS-180-4 SHA-256 initial hash values H0..H7. */
const SHA256_H0 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

/** FIPS-180-4 SHA-256 64 round constants K0..K63. */
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function rotr32(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

/**
 * Pure TypeScript FIPS-180-4 SHA-256 returning a 64-character lowercase hex digest.
 * Zero `node:crypto` or WebCrypto async dependency (`K-08` deterministic across Node & Workers).
 */
export function sha256Hex(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? encodeUtf8(input) : input;
  const len = bytes.length;
  const bitLenHi = Math.floor(len / 0x20000000);
  const bitLenLo = (len << 3) >>> 0;

  // Pad with 0x80, zero bytes, and 64-bit big-endian bit length to multiple of 64 bytes.
  const paddedLen = (((len + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes, 0);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  let h0 = SHA256_H0[0]!;
  let h1 = SHA256_H0[1]!;
  let h2 = SHA256_H0[2]!;
  let h3 = SHA256_H0[3]!;
  let h4 = SHA256_H0[4]!;
  let h5 = SHA256_H0[5]!;
  let h6 = SHA256_H0[6]!;
  let h7 = SHA256_H0[7]!;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i += 1) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i += 1) {
      const w15 = w[i - 15]!;
      const w2 = w[i - 2]!;
      const s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i]! + w[i]!) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatNum(v: number, digits = 4): string {
  if (!Number.isFinite(v)) {
    return 'Infinity';
  }
  const clean = Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v;
  return clean.toFixed(digits);
}

/**
 * Build a `K-08` deterministic, zero-timestamp LF-only JSON, Markdown, and self-contained
 * printable HTML `OfflineVerificationCertificateV1` from an `OfflineAccuracyReportV1`.
 */
export function buildOfflineVerificationCertificate(
  report: OfflineAccuracyReportV1,
): OfflineVerificationCertificateV1 {
  const json = `${JSON.stringify(report, null, 2)}\n`;

  const mdLines: string[] = [
    `# SJ Cad Offline Virtual Machine Verification Certificate`,
    '',
    `- **Overall Verdict:** \`${report.overallStatus}\``,
    `- **Machine:** ${report.machineDisplayName} (\`${report.machineProfileId}\`, class \`${report.machineClass}\`)`,
    `- **Calibration Provenance:** \`${report.calibrationProvenance}\``,
    `- **Precision Profile:** \`${report.precisionProfile}\``,
    `- **Artifact Format:** \`${report.artifactFormat}\``,
    `- **Max Dimensional Error:** \`${formatNum(report.maxDimensionalErrorMm, 6)} mm\``,
    `- **Artifact SHA-256:** \`${report.artifactSha256}\``,
  ];

  if (report.compensationApplied !== undefined) {
    const c = report.compensationApplied;
    mdLines.push(
      `- **Material Compensation:** \`${c.materialId}\` (\`${c.mode}\`, \`${c.source}\`, scale \`[${formatNum(c.scale[0], 6)}, ${formatNum(c.scale[1], 6)}, ${formatNum(c.scale[2], 6)}]\`)`,
    );
  }

  mdLines.push('', '## Dimensional Accuracy Comparison', '');
  if (report.dimensions.length === 0) {
    mdLines.push('_No dimensional axes recorded._');
  } else {
    mdLines.push('| Axis | Nominal CAD | Expected Output | Reconstructed Output | Abs Error | Tolerance | Pass |');
    mdLines.push('| :--- | ---: | ---: | ---: | ---: | ---: | :---: |');
    for (const d of report.dimensions) {
      mdLines.push(
        `| ${d.axis} | ${formatNum(d.nominalCadValue, 4)} | ${formatNum(d.expectedOutputValue, 4)} | ${formatNum(d.reconstructedOutputValue, 4)} | ${formatNum(d.absoluteError, 6)} | ${formatNum(d.tolerance, 6)} | ${d.passed ? 'PASS' : 'FAIL'} |`,
      );
    }
  }

  mdLines.push('', '## Preflight & Safety Checks', '');
  mdLines.push('| Check ID | Label | Status | Summary | Remediation |');
  mdLines.push('| :--- | :--- | :---: | :--- | :--- |');
  for (const ch of report.checks) {
    mdLines.push(
      `| \`${ch.id}\` | ${ch.label} | **${ch.status}** | ${ch.measuredSummary} | ${ch.remediation ?? '—'} |`,
    );
  }
  mdLines.push('');
  const markdown = mdLines.join('\n');

  const dimRowsHtml = report.dimensions
    .map(
      (d) =>
        `<tr><td>${escapeHtml(d.axis)}</td><td>${formatNum(d.nominalCadValue, 4)}</td><td>${formatNum(d.expectedOutputValue, 4)}</td><td>${formatNum(d.reconstructedOutputValue, 4)}</td><td>${formatNum(d.absoluteError, 6)}</td><td>${formatNum(d.tolerance, 6)}</td><td class="${d.passed ? 'st-pass' : 'st-fail'}">${d.passed ? 'PASS' : 'FAIL'}</td></tr>`,
    )
    .join('\n');

  const checkRowsHtml = report.checks
    .map(
      (ch) =>
        `<tr><td><code>${escapeHtml(ch.id)}</code></td><td>${escapeHtml(ch.label)}</td><td class="st-${ch.status.toLowerCase()}">${escapeHtml(ch.status)}</td><td>${escapeHtml(ch.measuredSummary)}</td><td>${escapeHtml(ch.remediation ?? '—')}</td></tr>`,
    )
    .join('\n');

  const compHtml =
    report.compensationApplied !== undefined
      ? `<p><strong>Material Compensation:</strong> <code>${escapeHtml(report.compensationApplied.materialId)}</code> (${escapeHtml(report.compensationApplied.mode)}, ${escapeHtml(report.compensationApplied.source)}, scale [${formatNum(report.compensationApplied.scale[0], 6)}, ${formatNum(report.compensationApplied.scale[1], 6)}, ${formatNum(report.compensationApplied.scale[2], 6)}])</p>`
      : '';

  const html = [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="UTF-8">',
    '<title>SJ Cad Offline Verification Certificate</title>',
    '<style>',
    'body{font-family:system-ui,sans-serif;margin:24px;color:#111;background:#fff}',
    'table{border-collapse:collapse;width:100%;margin:12px 0;font-size:13px}',
    'th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}',
    'th{background:#f4f4f4}',
    '.st-pass{color:#116611;font-weight:700}.st-warn{color:#995500;font-weight:700}.st-fail{color:#aa1111;font-weight:700}',
    'code{font-family:monospace;font-size:12px}',
    '</style>',
    '</head>',
    '<body>',
    '<h1>SJ Cad Offline Virtual Machine Verification Certificate</h1>',
    `<p><strong>Overall Verdict:</strong> <span class="st-${report.overallStatus.toLowerCase()}">${escapeHtml(report.overallStatus)}</span></p>`,
    `<p><strong>Machine:</strong> ${escapeHtml(report.machineDisplayName)} (<code>${escapeHtml(report.machineProfileId)}</code>, <code>${escapeHtml(report.machineClass)}</code>)</p>`,
    `<p><strong>Calibration Provenance:</strong> <code>${escapeHtml(report.calibrationProvenance)}</code> | <strong>Profile:</strong> <code>${escapeHtml(report.precisionProfile)}</code> | <strong>Format:</strong> <code>${escapeHtml(report.artifactFormat)}</code></p>`,
    `<p><strong>Max Dimensional Error:</strong> <code>${formatNum(report.maxDimensionalErrorMm, 6)} mm</code></p>`,
    `<p><strong>Artifact SHA-256:</strong> <code>${escapeHtml(report.artifactSha256)}</code></p>`,
    compHtml,
    '<h2>Dimensional Accuracy Comparison</h2>',
    '<table><thead><tr><th>Axis</th><th>Nominal CAD</th><th>Expected</th><th>Reconstructed</th><th>Abs Error</th><th>Tolerance</th><th>Status</th></tr></thead><tbody>',
    dimRowsHtml,
    '</tbody></table>',
    '<h2>Preflight &amp; Safety Checks</h2>',
    '<table><thead><tr><th>Check ID</th><th>Label</th><th>Status</th><th>Summary</th><th>Remediation</th></tr></thead><tbody>',
    checkRowsHtml,
    '</tbody></table>',
    '</body>',
    '</html>',
    '',
  ]
    .filter((line) => line !== '' || true)
    .join('\n');

  return {
    schemaVersion: '1.0.0',
    report,
    json,
    markdown,
    html,
  };
}

export interface PrintableReferenceOverlayOptions {
  /** Sheet margin in mm around geometry and calibration bars (default: 15 mm). */
  readonly marginMm?: number | undefined;
  /** Optional title printed on the calibration reference sheet. */
  readonly title?: string | undefined;
  /** Fixed decimal precision for mm coordinates (default: 4). */
  readonly digits?: number | undefined;
}

/**
 * Emit a 1:1 true-scale printable reference overlay SVG (`R16` §3.5, `H9-T2`)
 * containing the 2D pattern contours plus precision **`50.00 mm`** and **`100.00 mm`**
 * X/Y calibration scale bars with `10 mm` tick marks and origin crosshairs (`stroke-width="0.15"`).
 */
export function buildPrintableReferenceOverlaySvg(
  doc: Export2DDocument,
  options?: PrintableReferenceOverlayOptions,
): string {
  const marginMm = options?.marginMm ?? 15;
  const digits = options?.digits ?? 4;
  if (!Number.isFinite(marginMm) || marginMm < 5) {
    throw new RangeError(`marginMm must be a finite number >= 5, received ${String(marginMm)}.`);
  }

  const curveTolMm = getCurveApproxToleranceMm(doc.precisionProfile);
  const bounds = computeDocumentBounds(doc.layers, curveTolMm);
  const partW = Math.max(0, bounds.max[0] - bounds.min[0]);
  const partH = Math.max(0, bounds.max[1] - bounds.min[1]);

  // Reserve room for 100.00 mm X calibration bar at bottom and 100.00 mm Y calibration bar on left.
  const barReserveLeft = 22;
  const barReserveBottom = 26;
  const contentW = Math.max(partW, 100);
  const contentH = Math.max(partH, 100);

  const totalW = marginMm * 2 + barReserveLeft + contentW;
  const totalH = marginMm * 2 + barReserveBottom + contentH;
  const fmt = (n: number): string => formatFixedNumber(n, digits);

  const originX = marginMm + barReserveLeft;
  const originYBottom = totalH - marginMm - barReserveBottom;

  const toSvgX = (xMm: number): number => originX + (xMm - bounds.min[0]);
  const toSvgY = (yMm: number): number => originYBottom - (yMm - bounds.min[1]);

  const wStr = fmt(totalW);
  const hStr = fmt(totalH);
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${wStr}mm" height="${hStr}mm" viewBox="0 0 ${wStr} ${hStr}" data-sjcad-overlay="1:1-reference">`,
  ];

  // Pattern geometry group
  lines.push(
    '  <g id="overlay-pattern" data-operation="cut" stroke="#000000" stroke-width="0.15" fill="none" stroke-linecap="round" stroke-linejoin="round">',
  );
  for (const layer of doc.layers) {
    for (const contour of layer.contours) {
      const pts = discretizeContour(contour, curveTolMm);
      if (pts.length < 2) continue;
      const dParts: string[] = [`M ${fmt(toSvgX(pts[0]![0]))} ${fmt(toSvgY(pts[0]![1]))}`];
      for (let i = 1; i < pts.length; i += 1) {
        dParts.push(`L ${fmt(toSvgX(pts[i]![0]))} ${fmt(toSvgY(pts[i]![1]))}`);
      }
      if (contour.closed) {
        dParts.push('Z');
      }
      lines.push(`    <path id="${escapeHtml(contour.id)}" d="${dParts.join(' ')}"/>`);
    }
  }
  lines.push('  </g>');

  // Precision calibration scale bars (exact 50.00 mm and 100.00 mm on X and Y) + 10 mm ticks + origin crosshair
  const barX50Y = originYBottom + 10;
  const barX100Y = originYBottom + 18;
  const barY50X = originX - 8;
  const barY100X = originX - 15;

  lines.push(
    '  <g id="calibration-scale-bars" data-operation="construction" stroke="#0055CC" stroke-width="0.15" fill="none">',
  );
  // Origin crosshair at (originX, originYBottom)
  lines.push(
    `    <line id="origin-crosshair-x" x1="${fmt(originX - 4)}" y1="${fmt(originYBottom)}" x2="${fmt(originX + 4)}" y2="${fmt(originYBottom)}"/>`,
  );
  lines.push(
    `    <line id="origin-crosshair-y" x1="${fmt(originX)}" y1="${fmt(originYBottom - 4)}" x2="${fmt(originX)}" y2="${fmt(originYBottom + 4)}"/>`,
  );

  // Exact 50.00 mm X calibration bar
  lines.push(
    `    <line id="cal-bar-x-50mm" data-nominal-mm="50.00" x1="${fmt(originX)}" y1="${fmt(barX50Y)}" x2="${fmt(originX + 50)}" y2="${fmt(barX50Y)}"/>`,
  );
  for (let tick = 0; tick <= 50; tick += 10) {
    lines.push(
      `    <line x1="${fmt(originX + tick)}" y1="${fmt(barX50Y - 2)}" x2="${fmt(originX + tick)}" y2="${fmt(barX50Y + 2)}"/>`,
    );
  }

  // Exact 100.00 mm X calibration bar
  lines.push(
    `    <line id="cal-bar-x-100mm" data-nominal-mm="100.00" x1="${fmt(originX)}" y1="${fmt(barX100Y)}" x2="${fmt(originX + 100)}" y2="${fmt(barX100Y)}"/>`,
  );
  for (let tick = 0; tick <= 100; tick += 10) {
    lines.push(
      `    <line x1="${fmt(originX + tick)}" y1="${fmt(barX100Y - 2)}" x2="${fmt(originX + tick)}" y2="${fmt(barX100Y + 2)}"/>`,
    );
  }

  // Exact 50.00 mm Y calibration bar
  lines.push(
    `    <line id="cal-bar-y-50mm" data-nominal-mm="50.00" x1="${fmt(barY50X)}" y1="${fmt(originYBottom)}" x2="${fmt(barY50X)}" y2="${fmt(originYBottom - 50)}"/>`,
  );
  for (let tick = 0; tick <= 50; tick += 10) {
    lines.push(
      `    <line x1="${fmt(barY50X - 2)}" y1="${fmt(originYBottom - tick)}" x2="${fmt(barY50X + 2)}" y2="${fmt(originYBottom - tick)}"/>`,
    );
  }

  // Exact 100.00 mm Y calibration bar
  lines.push(
    `    <line id="cal-bar-y-100mm" data-nominal-mm="100.00" x1="${fmt(barY100X)}" y1="${fmt(originYBottom)}" x2="${fmt(barY100X)}" y2="${fmt(originYBottom - 100)}"/>`,
  );
  for (let tick = 0; tick <= 100; tick += 10) {
    lines.push(
      `    <line x1="${fmt(barY100X - 2)}" y1="${fmt(originYBottom - tick)}" x2="${fmt(barY100X + 2)}" y2="${fmt(originYBottom - tick)}"/>`,
    );
  }
  lines.push('  </g>');

  const titleText = options?.title ?? `${doc.name} — 1:1 Scale Calibration Overlay (Print at 100% / Actual Size)`;
  lines.push('  <g id="calibration-labels" data-operation="construction" fill="#0055CC" stroke="none">');
  lines.push(
    `    <text x="${fmt(originX)}" y="${fmt(marginMm - 4)}" font-family="sans-serif" font-size="3.5">${escapeHtml(titleText)}</text>`,
  );
  lines.push(
    `    <text x="${fmt(originX + 52)}" y="${fmt(barX50Y + 1)}" font-family="sans-serif" font-size="3.0">50.00 mm</text>`,
  );
  lines.push(
    `    <text x="${fmt(originX + 102)}" y="${fmt(barX100Y + 1)}" font-family="sans-serif" font-size="3.0">100.00 mm</text>`,
  );
  lines.push('  </g>');
  lines.push('</svg>');
  lines.push('');

  return lines.join('\n');
}
