import { describe, expect, it } from 'vitest';
import {
  COBRA_CLASS_4_SPI_MAX,
  COBRA_CLASS_4_SPI_MIN,
  generateStitchLine,
  LeatherMathError,
  MACHINE_SPI_PRESETS,
  MM_PER_INCH,
  PRICKING_IRON_PITCHES_MM,
  pitchMmToSpi,
  sampleArcSegment,
  spiToPitchMm,
  type StitchArcSegment,
  type StitchPathSegment,
} from '../src/index.js';

describe('@sjcad/leather stitch-line engine (OR-01, L-01)', () => {
  it('L-01 stitch spacing along open & closed polylines with Cobra Class 4 SPI 3–22 stays <= 0.01 mm', () => {
    // Verify exact conversion and spacing across the full Cobra Class 4 range [3, 22].
    for (let spi = COBRA_CLASS_4_SPI_MIN; spi <= COBRA_CLASS_4_SPI_MAX; spi++) {
      const pitchMm = spiToPitchMm(spi);
      expect(pitchMm).toBeCloseTo(MM_PER_INCH / spi, 12);
      expect(pitchMmToSpi(pitchMm)).toBeCloseTo(spi, 12);

      // Exact 10-interval straight line -> 11 deterministic holes, zero spacing error.
      const spanLen = 10 * pitchMm;
      const result = generateStitchLine({
        points: [
          [0, 0],
          [spanLen, 0],
        ],
        pitch: { kind: 'machine-spi', spi },
        holeStyle: 'french-slit',
      });

      expect(result.holeCount).toBe(11);
      expect(result.machineSpi).toBe(spi);
      expect(result.maxSpacingErrorMm).toBeLessThanOrEqual(0.01);
      expect(result.maxSpacingErrorMm).toBeLessThan(1e-10);
      expect(result.holes[0]?.isCornerAnchor).toBe(true);
      expect(result.holes[10]?.isCornerAnchor).toBe(true);

      for (let i = 1; i < result.holes.length; i++) {
        const a = result.holes[i - 1]!.position;
        const b = result.holes[i]!.position;
        const spacing = Math.hypot(b[0] - a[0], b[1] - a[1]);
        expect(Math.abs(spacing - pitchMm)).toBeLessThanOrEqual(1e-10);
      }
    }
  });

  it('L-01 stitch spacing with all ADR 006 hand pricking-iron pitches (2.7–5.0 mm) & corner anchoring', () => {
    // Closed 100 x 60 mm wallet panel with 4 sharp 90° corners.
    const rect: readonly [number, number][] = [
      [0, 0],
      [100, 0],
      [100, 60],
      [0, 60],
    ];

    for (const pitchMm of PRICKING_IRON_PITCHES_MM) {
      const res = generateStitchLine({
        points: rect,
        closed: true,
        pitch: { kind: 'pricking-iron', pitchMm },
        holeStyle: 'diamond',
        distributionMode: 'anchor-corners',
      });

      expect(res.totalLengthMm).toBeCloseTo(320, 10);
      expect(res.cornerAnchorCount).toBe(4);
      expect(res.spanSummaries).toHaveLength(4);
      expect(res.maxSpacingErrorMm).toBeLessThanOrEqual(0.01);

      const expectedCount =
        2 * Math.round(100 / pitchMm) + 2 * Math.round(60 / pitchMm);
      expect(res.holeCount).toBe(expectedCount);

      // Every corner vertex must have an anchored hole at exact corner coordinates.
      const anchorPositions = res.holes
        .filter((h) => h.isCornerAnchor)
        .map((h) => h.position);
      expect(anchorPositions).toHaveLength(4);
      for (const corner of rect) {
        const matched = anchorPositions.some(
          (p) => Math.hypot(p[0] - corner[0], p[1] - corner[1]) < 1e-9,
        );
        expect(matched).toBe(true);
      }

      // Every diamond hole has a valid 4-point contour.
      for (const hole of res.holes) {
        expect(hole.contour2D).toHaveLength(4);
        expect(hole.diamondWidthMm).toBeCloseTo(hole.holeSizeMm * 0.45, 10);
      }
    }
  });

  it('L-01 arc-length parameterization over mixed line + circular arc stadium path (watch strap tip)', () => {
    // Rounded belt/strap end: straight sides 60 mm + semicircle R = 15 mm (exact length = 120 + pi*15).
    const r = 15;
    const segments: StitchPathSegment[] = [
      { kind: 'line', start: [0, -r], end: [60, -r] },
      {
        kind: 'arc',
        center: [60, 0],
        radiusMm: r,
        startAngleRad: -Math.PI / 2,
        endAngleRad: Math.PI / 2,
        ccw: true,
      },
      { kind: 'line', start: [60, r], end: [0, r] },
      {
        kind: 'arc',
        center: [0, 0],
        radiusMm: r,
        startAngleRad: Math.PI / 2,
        endAngleRad: (3 * Math.PI) / 2,
        ccw: true,
      },
    ];

    // Smooth tangent transitions (0° turn angle at all 4 joins) -> single closed periodic span.
    const res = generateStitchLine({
      segments,
      closed: true,
      pitch: { kind: 'pricking-iron', pitchMm: 3.38 },
      holeStyle: 'round',
      holeSizeMm: 1.0,
    });

    const expectedPerimeter = 120 + 2 * Math.PI * r;
    expect(res.totalLengthMm).toBeCloseTo(expectedPerimeter, 9);
    expect(res.cornerAnchorCount).toBe(0);
    expect(res.spanSummaries).toHaveLength(1);
    const expectedHoles = Math.round(expectedPerimeter / 3.38);
    expect(res.holeCount).toBe(expectedHoles);
    expect(res.maxSpacingErrorMm).toBeLessThanOrEqual(0.01);

    // Verify exact arc-length delta between every adjacent pair including wrap-around.
    const effPitch = expectedPerimeter / expectedHoles;
    for (let i = 0; i < res.holes.length; i++) {
      const a = res.holes[i]!.arcLengthMm;
      const b =
        i + 1 < res.holes.length
          ? res.holes[i + 1]!.arcLengthMm
          : res.holes[0]!.arcLengthMm + expectedPerimeter;
      expect(Math.abs(b - a - effPitch)).toBeLessThanOrEqual(1e-9);
      expect(res.holes[i]!.contour2D).toHaveLength(16);
    }

    // Arc sampler respects chord tolerance.
    const arcSeg = segments[1] as StitchArcSegment;
    const sampled = sampleArcSegment(arcSeg, 1e-3);
    expect(sampled.length).toBeGreaterThan(20);
    for (const pt of sampled) {
      expect(Math.hypot(pt[0] - 60, pt[1])).toBeCloseTo(r, 10);
    }
  });

  it('supports inward edge-margin offsets for dress (3.0–3.5 mm) and heavy (4.0–4.5 mm) belts', () => {
    // 100 x 38.1 mm (1.5 in) belt blank, 4.0 mm inward edge margin -> 92 x 30.1 mm centerline.
    const res = generateStitchLine({
      points: [
        [0, 0],
        [100, 0],
        [100, 38.1],
        [0, 38.1],
      ],
      closed: true,
      edgeMarginMm: MACHINE_SPI_PRESETS['heavy-belt-holster'].defaultEdgeMarginMm,
      pitch: { kind: 'machine-spi', spi: MACHINE_SPI_PRESETS['heavy-belt-holster'].defaultSpi },
    });

    expect(res.edgeMarginMm).toBe(4.0);
    expect(res.totalLengthMm).toBeCloseTo(2 * (92 + 30.1), 9);
    // Check corners lie exactly at [4,4], [96,4], [96,34.1], [4,34.1].
    const anchors = res.holes.filter((h) => h.isCornerAnchor).map((h) => h.position);
    expect(anchors).toHaveLength(4);
    expect(anchors[0]![0]).toBeCloseTo(4, 9);
    expect(anchors[0]![1]).toBeCloseTo(4, 9);
    expect(anchors[1]![0]).toBeCloseTo(96, 9);
    expect(anchors[1]![1]).toBeCloseTo(4, 9);
  });

  it('supports center-out-symmetric and fixed-pitch modes with exact symmetry', () => {
    const res = generateStitchLine({
      points: [
        [0, 0],
        [50, 0],
      ],
      pitch: { kind: 'pricking-iron', pitchMm: 4.0 },
      distributionMode: 'center-out-symmetric',
    });

    // Span 50 mm with 4.0 mm pitch -> anchored at 0 and 50, symmetric around 25.
    expect(res.holes[0]!.arcLengthMm).toBeCloseTo(0, 12);
    expect(res.holes[res.holes.length - 1]!.arcLengthMm).toBeCloseTo(50, 12);
    for (let i = 0; i < res.holes.length; i++) {
      const sLeft = res.holes[i]!.arcLengthMm;
      const sRight = res.holes[res.holes.length - 1 - i]!.arcLengthMm;
      expect(sLeft + sRight).toBeCloseTo(50, 10);
    }
    expect(res.maxSpacingErrorMm).toBeLessThanOrEqual(0.01);

    const fixed = generateStitchLine({
      points: [
        [0, 0],
        [20, 0],
      ],
      pitch: { kind: 'pricking-iron', pitchMm: 5.0 },
      distributionMode: 'fixed-pitch',
    });
    expect(fixed.holeCount).toBe(5);
    expect(fixed.holes.map((h) => h.arcLengthMm)).toEqual([0, 5, 10, 15, 20]);
  });

  it('throws structured LeatherMathError for out-of-range SPI (< 3 or > 22) and invalid inputs', () => {
    expect(() => spiToPitchMm(2.99)).toThrow(LeatherMathError);
    expect(() => spiToPitchMm(22.01)).toThrow(LeatherMathError);
    expect(() => spiToPitchMm(0)).toThrow(LeatherMathError);
    expect(() => spiToPitchMm(-5)).toThrow(LeatherMathError);
    expect(() => spiToPitchMm(Number.NaN)).toThrow(LeatherMathError);

    try {
      generateStitchLine({
        points: [
          [0, 0],
          [50, 0],
        ],
        pitch: { kind: 'machine-spi', spi: 2 },
      });
      expect.unreachable('should have thrown SPI_OUT_OF_RANGE');
    } catch (err) {
      expect(err).toBeInstanceOf(LeatherMathError);
      expect((err as LeatherMathError).code).toBe('SPI_OUT_OF_RANGE');
    }

    try {
      generateStitchLine({
        points: [
          [0, 0],
          [50, 0],
        ],
        pitch: { kind: 'machine-spi', spi: 25 },
      });
      expect.unreachable('should have thrown SPI_OUT_OF_RANGE');
    } catch (err) {
      expect(err).toBeInstanceOf(LeatherMathError);
      expect((err as LeatherMathError).code).toBe('SPI_OUT_OF_RANGE');
    }

    // Excessive inward edge margin collapsing a 10 x 10 mm square throws cleanly.
    expect(() =>
      generateStitchLine({
        points: [
          [0, 0],
          [10, 0],
          [10, 10],
          [0, 10],
        ],
        closed: true,
        edgeMarginMm: 6.0,
        pitch: { kind: 'pricking-iron', pitchMm: 3.0 },
      }),
    ).toThrow(LeatherMathError);
  });
});
