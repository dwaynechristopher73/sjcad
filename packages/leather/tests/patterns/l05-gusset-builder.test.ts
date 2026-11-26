import { describe, expect, it } from 'vitest';
import type { StitchPathSegment } from '../../src/stitch-line.js';
import {
  buildGussetPattern,
  LeatherPatternError,
  leatherPatternToExport2DDocument,
} from '../../src/patterns/index.js';

/** Build the R2 §5.1 U-shaped bag panel edge chain: 180 mm sides, 200 mm bottom, R = 30 mm corners. */
function buildR2UPanelChain(sideH = 180, bottomW = 200, radius = 30): readonly StitchPathSegment[] {
  return [
    { kind: 'line', start: [0, sideH], end: [0, radius] },
    {
      kind: 'arc',
      center: [radius, radius],
      radiusMm: radius,
      startAngleRad: Math.PI,
      endAngleRad: 1.5 * Math.PI,
      ccw: true,
    },
    { kind: 'line', start: [radius, 0], end: [bottomW - radius, 0] },
    {
      kind: 'arc',
      center: [bottomW - radius, radius],
      radiusMm: radius,
      startAngleRad: -0.5 * Math.PI,
      endAngleRad: 0,
      ccw: true,
    },
    { kind: 'line', start: [bottomW, radius], end: [bottomW, sideH] },
  ];
}

describe('@sjcad/leather neutral-axis perimeter-matched gusset builder (L-05)', () => {
  it('L-05 exterior-flush and turned-interior gussets achieve <= 0.05 mm perimeter error and exact 1:1 stitch-hole count match', () => {
    const uChain = buildR2UPanelChain(180, 200, 30);
    // Exact parent perimeter: 2*(180-30) + (200-60) + pi*30 = 300 + 140 + 30*pi
    const expectedParentLen = 300 + 140 + Math.PI * 30;
    const t = 2.0;
    const k = 0.5;

    // 1. Exterior-flush (R2 §5.1 golden test)
    const extRes = buildGussetPattern({
      id: 'bag-gusset-ext',
      parentSegments: uChain,
      constructionKind: 'exterior-flush',
      depthMm: 120,
      leatherThicknessMm: t,
      neutralAxisFactor: k,
      seamAllowanceMm: 4.0,
      syncStitchSpec: {
        pitch: { kind: 'pricking-iron', pitchMm: 3.85 },
        edgeMarginMm: 4.0,
        holeStyle: 'french-slit',
      },
      includeAlignmentNotches: true,
    });

    const expectedExtLen = expectedParentLen + Math.PI * k * t;
    expect(extRes.parentPerimeterMm).toBeCloseTo(expectedParentLen, 9);
    expect(Math.abs(extRes.gussetLengthMm - expectedExtLen)).toBeLessThanOrEqual(0.01);
    expect(extRes.perimeterMismatchMm).toBeLessThanOrEqual(0.05);
    expect(extRes.gussetWidthMm).toBeCloseTo(120 + 8, 9);

    // Exact 1:1 stitch-hole pairing with parent panel
    expect(extRes.parentStitchLine).toBeDefined();
    expect(extRes.gussetLeftStitchLine).toBeDefined();
    expect(extRes.gussetRightStitchLine).toBeDefined();
    expect(extRes.gussetLeftStitchLine!.holeCount).toBe(extRes.parentStitchLine!.holeCount);
    expect(extRes.gussetRightStitchLine!.holeCount).toBe(extRes.parentStitchLine!.holeCount);

    // Center registration V-notch at exact L_gusset / 2 and corner ticks at both bottom bends
    expect(extRes.centerNotchStationMm).toBeCloseTo(extRes.gussetLengthMm * 0.5, 9);
    expect(extRes.cornerStationsMm).toHaveLength(2);
    const centerNotches = extRes.pattern.alignmentNotches.filter((n) => n.kind === 'center-v');
    expect(centerNotches).toHaveLength(2);
    expect(centerNotches[0]!.position[0]).toBeCloseTo(extRes.gussetLengthMm * 0.5, 9);

    // 2. Turned-interior gusset across full briefcase depth range 75–230 mm and k in [0.35, 0.55]
    const depths = [75, 102, 127, 152, 230] as const;
    const kValues = [0.35, 0.45, 0.5, 0.55] as const;

    for (const depthMm of depths) {
      for (const kVal of kValues) {
        const turned = buildGussetPattern({
          parentSegments: uChain,
          constructionKind: 'turned-interior',
          depthMm,
          leatherThicknessMm: 2.4,
          neutralAxisFactor: kVal,
          seamAllowanceMm: 5.0,
          syncStitchSpec: {
            pitch: { kind: 'machine-spi', spi: 6 },
            edgeMarginMm: 5.0,
          },
        });

        expect(turned.perimeterMismatchMm).toBeLessThanOrEqual(0.05);
        expect(turned.gussetLengthMm).toBeCloseTo(turned.parentStitchLine!.totalLengthMm, 9);
        expect(turned.gussetLeftStitchLine!.holeCount).toBe(turned.parentStitchLine!.holeCount);
        expect(turned.gussetRightStitchLine!.holeCount).toBe(turned.parentStitchLine!.holeCount);
        const expectedTurnedWidth = depthMm + 2 * 5.0 + 2 * ((Math.PI / 2) * kVal * 2.4);
        expect(turned.gussetWidthMm).toBeCloseTo(expectedTurnedWidth, 9);
        expect(turned.centerNotchStationMm).toBeCloseTo(turned.gussetLengthMm * 0.5, 9);
      }
    }
  });

  it('L-05 accordion gusset emits parameterized pleat fold crease lines on crease layer with 1:1 stitch pairing', () => {
    const acc = buildGussetPattern({
      id: 'briefcase-accordion',
      parentPoints: [
        [0, 280],
        [0, 0],
      ],
      constructionKind: 'accordion',
      depthMm: 140,
      leatherThicknessMm: 2.2,
      neutralAxisFactor: 0.48,
      seamAllowanceMm: 4.5,
      pleatCount: 2,
      syncStitchSpec: {
        pitch: { kind: 'pricking-iron', pitchMm: 4.0 },
        edgeMarginMm: 4.5,
      },
    });

    expect(acc.gussetLengthMm).toBeCloseTo(280, 9);
    expect(acc.perimeterMismatchMm).toBeLessThanOrEqual(0.05);
    // 2 pleats => 2*2 - 1 = 3 longitudinal valley/peak fold crease lines
    expect(acc.foldCreaseLines).toHaveLength(3);
    expect(acc.gussetLeftStitchLine!.holeCount).toBe(acc.parentStitchLine!.holeCount);

    const doc = leatherPatternToExport2DDocument([acc.pattern]);
    const creaseLayer = doc.layers.find((l) => l.operation === 'crease');
    expect(creaseLayer).toBeDefined();
    expect(creaseLayer!.contours).toHaveLength(3);
  });

  it('rejects out-of-range neutralAxisFactor k outside [0.35, 0.55] and invalid depths with structured errors', () => {
    const uChain = buildR2UPanelChain();
    for (const badK of [0.34, 0.56, 0, -0.5, Number.NaN]) {
      try {
        buildGussetPattern({
          parentSegments: uChain,
          constructionKind: 'exterior-flush',
          depthMm: 100,
          leatherThicknessMm: 2.0,
          neutralAxisFactor: badK,
          seamAllowanceMm: 4.0,
        });
        expect.unreachable(`Expected INVALID_NEUTRAL_AXIS_FACTOR for k=${String(badK)}`);
      } catch (err) {
        expect(err).toBeInstanceOf(LeatherPatternError);
        expect((err as LeatherPatternError).code).toBe('INVALID_NEUTRAL_AXIS_FACTOR');
      }
    }

    expect(() =>
      buildGussetPattern({
        parentSegments: uChain,
        constructionKind: 'exterior-flush',
        depthMm: 0,
        leatherThicknessMm: 2.0,
        seamAllowanceMm: 4.0,
      }),
    ).toThrow(LeatherPatternError);
  });
});
