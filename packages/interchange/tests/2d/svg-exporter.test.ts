import { describe, expect, it } from 'vitest';
import {
  exportToSvg,
  getPaletteHex,
  LIGHTBURN_PALETTE,
  OPERATION_LAYERS,
  type Contour2D,
  type Export2DDocument,
  type Layer2D,
} from '../../src/2d/index.js';

function buildMultiLayerTestDoc(): Export2DDocument {
  const outerPlate: Contour2D = {
    id: 'outer-plate',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    // Intentionally CW input to verify winding normalization to CCW
    curves: [
      { kind: 'line', start: [10, 20], end: [10, 50] },
      { kind: 'line', start: [10, 50], end: [60, 50] },
      { kind: 'line', start: [60, 50], end: [60, 20] },
      { kind: 'line', start: [60, 20], end: [10, 20] },
    ],
  };

  const innerHole: Contour2D = {
    id: 'inner-hole',
    role: 'hole',
    closed: true,
    nestingDepth: 1,
    parentContourId: 'outer-plate',
    curves: [{ kind: 'circle', center: [35, 35], radius: 5 }],
  };

  const roundedCutout: Contour2D = {
    id: 'rounded-cutout',
    role: 'hole',
    closed: true,
    nestingDepth: 1,
    parentContourId: 'outer-plate',
    curves: [
      { kind: 'line', start: [15, 25], end: [25, 25] },
      { kind: 'arc', center: [25, 30], radius: 5, startAngle: -Math.PI / 2, sweepAngle: Math.PI },
      { kind: 'line', start: [25, 35], end: [15, 35] },
      { kind: 'arc', center: [15, 30], radius: 5, startAngle: Math.PI / 2, sweepAngle: Math.PI },
    ],
  };

  const bezierScore: Contour2D = {
    id: 'bezier-score',
    role: 'open',
    closed: false,
    nestingDepth: 0,
    curves: [
      {
        kind: 'cubic-bezier',
        p0: [12, 22],
        p1: [25, 45],
        p2: [45, 25],
        p3: [58, 48],
      },
    ],
  };

  const bsplineEngrave: Contour2D = {
    id: 'bspline-engrave',
    role: 'open',
    closed: false,
    nestingDepth: 0,
    curves: [
      {
        kind: 'bspline',
        degree: 3,
        poles: [
          [14, 24],
          [24, 42],
          [44, 26],
          [56, 46],
        ],
        knots: [0, 1],
        multiplicities: [4, 4],
        periodic: false,
      },
    ],
  };

  const layers: Layer2D[] = [
    // Deliberately put cut before engrave to verify cut-priority ordering
    { operation: 'cut', name: 'CUT', contours: [outerPlate, innerHole, roundedCutout] },
    { operation: 'score', name: 'SCORE', contours: [bezierScore] },
    { operation: 'engrave', name: 'ENGRAVE', contours: [bsplineEngrave] },
    {
      operation: 'stitch',
      name: 'STITCH',
      contours: [
        {
          id: 'stitch-line',
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'polyline', points: [[13, 23], [57, 23], [57, 47]], closed: false }],
        },
      ],
    },
    {
      operation: 'crease',
      name: 'CREASE',
      contours: [
        {
          id: 'crease-line',
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: [10, 35], end: [60, 35] }],
        },
      ],
    },
    {
      operation: 'knife',
      name: 'KNIFE',
      contours: [
        {
          id: 'knife-slit',
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: [45, 28], end: [52, 28] }],
        },
      ],
    },
    {
      operation: 'pen',
      name: 'PEN',
      contours: [
        {
          id: 'pen-mark',
          role: 'mark',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: [12, 48], end: [18, 48] }],
        },
      ],
    },
    {
      operation: 'construction',
      name: 'CONSTRUCTION',
      contours: [
        {
          id: 'datum-cross',
          role: 'mark',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: [30, 35], end: [40, 35] }],
        },
      ],
    },
  ];

  return {
    name: 'lightburn-multi-layer',
    precisionProfile: 'machining',
    units: 'mm',
    bounds: { min: [10, 20], max: [60, 50] },
    layers,
    annotations: [
      {
        text: 'PART A <1>',
        position: [15, 45],
        heightMm: 3.5,
        operation: 'construction',
      },
    ],
  };
}

describe('1:1 LightBurn SVG Exporter (X-07, K-08)', () => {
  it('X-07 SVG 1:1 true scale: mm viewBox bounds <= 1e-4 mm, zero <g transform>, closed Z paths, inverted arc sweep-flag, and exact LightBurn palette', () => {
    const doc = buildMultiLayerTestDoc();
    const res = exportToSvg(doc, { marginMm: 5.0 });

    expect(res.mimeType).toBe('image/svg+xml');
    expect(res.diagnostics).toEqual([]);

    // 1. Explicit 1:1 mm width/height/viewBox matching (50 + 10) x (30 + 10) = 60 x 40 mm
    const svgHeaderMatch = /<svg[^>]*width="([\d.]+)mm"[^>]*height="([\d.]+)mm"[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(
      res.content,
    );
    expect(svgHeaderMatch).not.toBeNull();
    const wMm = Number(svgHeaderMatch![1]);
    const hMm = Number(svgHeaderMatch![2]);
    const vbW = Number(svgHeaderMatch![3]);
    const vbH = Number(svgHeaderMatch![4]);
    expect(Math.abs(wMm - 60)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(hMm - 40)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(vbW - wMm)).toBeLessThanOrEqual(1e-6);
    expect(Math.abs(vbH - hMm)).toBeLessThanOrEqual(1e-6);

    // 2. Zero <g transform=...> wrappers anywhere
    expect(res.content).not.toMatch(/<g[^>]*\btransform=/);

    // 3. Exact ADR 008 LightBurn hex palette across all 8 semantic operation layers
    for (const op of OPERATION_LAYERS) {
      const hex = LIGHTBURN_PALETTE[op];
      expect(res.content).toContain(`data-operation="${op}"`);
      expect(res.content).toContain(`stroke="${hex}"`);
    }
    expect(getPaletteHex('cut', 'trotec-epilog')).toBe('#FF0000');
    expect(getPaletteHex('engrave', 'trotec-epilog')).toBe('#000000');

    // 4. Inner holes ordered BEFORE outer contour on cut layer
    const innerHoleIdx = res.content.indexOf('id="inner-hole"');
    const roundedHoleIdx = res.content.indexOf('id="rounded-cutout"');
    const outerPlateIdx = res.content.indexOf('id="outer-plate"');
    expect(innerHoleIdx).toBeGreaterThan(0);
    expect(roundedHoleIdx).toBeGreaterThan(0);
    expect(outerPlateIdx).toBeGreaterThan(innerHoleIdx);
    expect(outerPlateIdx).toBeGreaterThan(roundedHoleIdx);

    // 5. Cut priority order: engrave before score before cut
    expect(res.content.indexOf('data-operation="engrave"')).toBeLessThan(
      res.content.indexOf('data-operation="score"'),
    );
    expect(res.content.indexOf('data-operation="score"')).toBeLessThan(
      res.content.indexOf('data-operation="cut"'),
    );

    // 6. 100% closed paths end with explicit Z (outer-plate and rounded-cutout) and circle uses <circle>
    const outerPathMatch = /id="outer-plate"[^>]*d="([^"]+)"/.exec(res.content);
    expect(outerPathMatch).not.toBeNull();
    expect(outerPathMatch![1]!.trim().endsWith('Z')).toBe(true);

    const roundedPathMatch = /id="rounded-cutout"[^>]*d="([^"]+)"/.exec(res.content);
    expect(roundedPathMatch).not.toBeNull();
    expect(roundedPathMatch![1]!.trim().endsWith('Z')).toBe(true);
    // Rounded hole normalized to CW (sweepAngle < 0 in CAD => SVG sweep-flag = 1)
    expect(roundedPathMatch![1]).toMatch(/A 5\.00000 5\.00000 0 0 1/);

    // 7. Baked CAD +Y-up to SVG +Y-down coordinates for circle center (35, 35):
    // x_svg = (35 - 10) + 5 = 30.0, y_svg = (50 - 35) + 5 = 20.0
    const circleMatch = /<circle id="inner-hole"[^>]*cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/.exec(
      res.content,
    );
    expect(circleMatch).not.toBeNull();
    expect(Math.abs(Number(circleMatch![1]) - 30)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(Number(circleMatch![2]) - 20)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(Number(circleMatch![3]) - 5)).toBeLessThanOrEqual(1e-4);

    // 8. Verify CAD CCW open arc emits inverted SVG sweep-flag = 0
    const ccwArcDoc: Export2DDocument = {
      name: 'ccw-arc',
      precisionProfile: 'machining',
      units: 'mm',
      bounds: { min: [0, 0], max: [10, 10] },
      layers: [
        {
          operation: 'score',
          name: 'SCORE',
          contours: [
            {
              id: 'ccw-quarter',
              role: 'open',
              closed: false,
              nestingDepth: 0,
              curves: [
                { kind: 'arc', center: [0, 0], radius: 10, startAngle: 0, sweepAngle: Math.PI / 2 },
              ],
            },
          ],
        },
      ],
    };
    const arcSvg = exportToSvg(ccwArcDoc, { marginMm: 0 });
    expect(arcSvg.content).toMatch(/A 10\.00000 10\.00000 0 0 0/);
  });

  it('K-08 SVG export determinism: 3 consecutive runs emit 100% byte-identical UTF-8 output', () => {
    const doc = buildMultiLayerTestDoc();
    const opts = {
      palette: 'lightburn-default' as const,
      marginMm: 5,
      kerf: { kerfWidthMm: 0.14 },
    };
    const run1 = exportToSvg(doc, opts).content;
    const run2 = exportToSvg(doc, opts).content;
    const run3 = exportToSvg(doc, opts).content;

    expect(run1.length).toBeGreaterThan(200);
    expect(run2).toBe(run1);
    expect(run3).toBe(run1);
  });
});
