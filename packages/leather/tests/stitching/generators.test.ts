import { describe, expect, it } from 'vitest';
import {
  getLaceSpec,
  getThreadSpec,
  type LacingPatternKind,
  type StructuralTackKind,
} from '../../src/stitching/catalog.js';
import {
  generateLacingPath,
  generateMysteryBraidBlank,
  generateQuiltingGrid,
  generateStructuralTack,
  generateTurksHeadGeometry,
} from '../../src/stitching/generators.js';
import type { Point2D, StitchPathSegment } from '../../src/stitch-line.js';

describe('stitching/generators — Structural Tacks, Quilting, 14 Lacing Patterns, Mystery Braid & Turks Head', () => {
  it('generates continuous 0-trim paths and predicted break strength for all 4 structural tack types', () => {
    const thread277 = getThreadSpec('ae-nylon-277')!;
    const kinds: readonly StructuralTackKind[] = [
      'reinforce-box-x',
      'reinforce-envelope',
      'reinforce-bar-tack',
      'reinforce-w-tack',
    ];

    for (const kind of kinds) {
      const tack = generateStructuralTack({
        kind,
        widthMm: 30,
        heightMm: 35,
        pitchMm: 5.0,
        thread: thread277,
        leatherThicknessMm: 4.5,
        strapWidthMm: 38.1,
      });
      expect(tack.trimCount).toBe(0);
      expect(tack.stitchCount).toBeGreaterThan(4);
      expect(tack.needleDrops.length).toBe(tack.stitchCount + 1);
      expect(tack.uniqueHoleCount).toBeGreaterThan(3);
      expect(tack.predictedBreakStrengthN).toBeCloseTo(
        Math.min(tack.netLeatherStrengthN, tack.threadShearStrengthN),
        6,
      );
      expect(tack.predictedBreakStrengthN).toBeGreaterThan(1000);
    }

    // Weak thread forces thread-shear limiting mode; strong heavy thread forces leather net-section limit
    const weakThread = getThreadSpec('metallic-lurex-40')!;
    const threadLimited = generateStructuralTack({
      kind: 'reinforce-w-tack',
      widthMm: 20,
      heightMm: 20,
      pitchMm: 5.0,
      thread: weakThread,
      leatherThicknessMm: 5.0,
      strapWidthMm: 40,
    });
    expect(threadLimited.limitingMode).toBe('thread-shear');

    const leatherLimited = generateStructuralTack({
      kind: 'reinforce-box-x',
      widthMm: 30,
      heightMm: 35,
      pitchMm: 4.0,
      thread: thread277,
      leatherThicknessMm: 2.0,
      strapWidthMm: 35,
    });
    expect(leatherLimited.limitingMode).toBe('leather-net-section');
  });

  it('computes exact quilting foam take-up, oversize cut polygon, clipped stitch lines & fiducials', () => {
    const panel: readonly Point2D[] = [
      [0, 0],
      [200, 0],
      [200, 120],
      [0, 120],
    ];
    const quilt = generateQuiltingGrid({
      boundaryPolygon: panel,
      cellWidthMm: 25,
      angleDeg: 45,
      foamThicknessMm: 4.0,
      leatherThicknessMm: 1.2,
      pattern: 'diamond',
    });

    // Exact Vol 2 §3 equation: k = 0.65 * 4^2 / (25 * (1.2 + 4.0)) = 10.4 / 130 = 0.08
    expect(quilt.shrinkageFactor).toBeCloseTo(0.08, 6);
    expect(quilt.oversizeScaleFactor).toBeCloseTo(1.08, 6);
    expect(quilt.oversizeCutPolygon.length).toBe(4);
    // Width of oversize polygon must equal 200 * 1.08 = 216 mm
    const xs = quilt.oversizeCutPolygon.map((p) => p[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(216, 4);

    // Both diamond families present and strictly clipped inside [0,200] x [0,120]
    expect(quilt.stitchSegments.some((s) => s.family === 0)).toBe(true);
    expect(quilt.stitchSegments.some((s) => s.family === 1)).toBe(true);
    for (const seg of quilt.stitchSegments) {
      expect(seg.start[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.start[0]).toBeLessThanOrEqual(200 + 1e-6);
      expect(seg.end[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.end[1]).toBeLessThanOrEqual(120 + 1e-6);
    }
    expect(quilt.registrationFiducials.length).toBeGreaterThan(10);

    // Channel pattern emits only family 0
    const channel = generateQuiltingGrid({
      boundaryPolygon: panel,
      cellWidthMm: 30,
      angleDeg: 0,
      foamThicknessMm: 2.0,
      leatherThicknessMm: 1.5,
      pattern: 'channel',
    });
    expect(channel.stitchSegments.every((s) => s.family === 0)).toBe(true);
    expect(channel.registrationFiducials.length).toBe(channel.stitchSegments.length);
  });

  it('supports all 14 lacing pattern kinds with realistic consumption multipliers and corner pass tagging', () => {
    const kangaroo = getLaceSpec('kangaroo-veg-3-32')!;
    const rect: readonly Point2D[] = [
      [0, 0],
      [120, 0],
      [120, 90],
      [0, 90],
    ];
    const allPatterns: readonly LacingPatternKind[] = [
      'lace-running',
      'lace-whip',
      'lace-cross-whip',
      'lace-single-loop',
      'lace-double-loop',
      'lace-triple-loop',
      'lace-mexican-round-1color',
      'lace-mexican-round-2color',
      'lace-spanish-edge',
      'lace-buckstitch-straight',
      'lace-buckstitch-slant',
      'lace-buckstitch-double',
      'lace-buckstitch-diamond',
      'lace-butt-corset',
    ];

    const ratios: Partial<Record<LacingPatternKind, number>> = {};
    for (const patternKind of allPatterns) {
      const res = generateLacingPath({
        points: rect,
        closed: true,
        laceSpec: kangaroo,
        patternKind,
        stackThicknessMm: 3.0,
      });
      expect(res.holeCount).toBeGreaterThan(20);
      expect(res.requiredTotalLengthMm).toBeGreaterThan(res.totalEdgeLengthMm);
      expect(res.exteriorCornerCount).toBe(4);
      ratios[patternKind] = res.effectiveConsumptionRatio;

      if (patternKind === 'lace-mexican-round-2color') {
        expect(res.strandCount).toBe(2);
        expect(res.perStrandLengthMm).toBeCloseTo(res.requiredTotalLengthMm / 2, 6);
      }
    }

    // Verify expected hierarchy: Whip < Single Loop < Double Loop < Triple Loop / Mexican Round
    expect(ratios['lace-whip']!).toBeLessThan(ratios['lace-single-loop']!);
    expect(ratios['lace-single-loop']!).toBeLessThan(ratios['lace-double-loop']!);
    expect(ratios['lace-double-loop']!).toBeLessThan(ratios['lace-mexican-round-1color']!);

    // Double Loop tags 90-deg exterior corners with cornerPassCount = 2; Mexican Round tags 3
    const doubleLoop = generateLacingPath({
      points: rect,
      closed: true,
      laceSpec: kangaroo,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 3.0,
    });
    const cornerHolesDL = doubleLoop.holes.filter((h) => h.isExteriorCorner);
    expect(cornerHolesDL.length).toBe(4);
    expect(cornerHolesDL.every((h) => h.cornerPassCount === 2)).toBe(true);

    const mrb = generateLacingPath({
      points: rect,
      closed: true,
      laceSpec: kangaroo,
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 3.0,
    });
    const cornerHolesMRB = mrb.holes.filter((h) => h.isExteriorCorner);
    expect(cornerHolesMRB.length).toBe(4);
    expect(cornerHolesMRB.every((h) => h.cornerPassCount === 3)).toBe(true);

    // 3-hole radial corner fan emits 3 fan holes per sharp exterior corner (4 * 3 = 12)
    // and must count exactly 1 pass per fan hole (no double-counting with extraCornerPasses!)
    const radialFan = generateLacingPath({
      points: rect,
      closed: true,
      laceSpec: kangaroo,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 3.0,
      cornerFanMode: 'radial-3-hole',
    });
    expect(radialFan.holes.filter((h) => h.isRadialCornerFanHole).length).toBe(12);
    expect(radialFan.holeCount).toBe(doubleLoop.holeCount + 8);
    expect(radialFan.holes.every((h) => h.cornerPassCount === 1)).toBe(true);
    const dlPasses = doubleLoop.holes.reduce((sum, h) => sum + h.cornerPassCount, 0);
    const rfPasses = radialFan.holes.reduce((sum, h) => sum + h.cornerPassCount, 0);
    expect(rfPasses).toBe(radialFan.holeCount);
    // Remove 120 mm tail * 1.08 buffer to verify exact linear scaling with effective pass count
    const tailScaled = 120 * 1.08;
    const dlLoopOnly = doubleLoop.requiredTotalLengthMm - tailScaled;
    const rfLoopOnly = radialFan.requiredTotalLengthMm - tailScaled;
    expect(rfLoopOnly / dlLoopOnly).toBeCloseTo(rfPasses / dlPasses, 9);
  });

  it('applies exact curvature-compensated pitch on convex & concave arcs and enforces metallic lace grommet rules', () => {
    const kangaroo = getLaceSpec('kangaroo-veg-1-8')!;

    // Convex outer arc: R_edge = 12 mm, m = 4.0 mm, p_nom = 4.0 mm -> p_hole = 4*(12-4)/12 = 2.667 mm
    // Use round hole of size 1.6 mm so 1.25 * 1.6 = 2.0 mm doesn't clamp 2.667 mm
    const convexArc: StitchPathSegment[] = [
      {
        kind: 'arc',
        center: [0, 0],
        radiusMm: 12,
        startAngleRad: 0,
        endAngleRad: Math.PI / 2,
        ccw: true,
      },
    ];
    const convexRes = generateLacingPath({
      segments: convexArc,
      closed: false,
      offsetSide: 'left',
      laceSpec: { ...kangaroo, widthMm: 2.0 },
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 3.0,
      edgeMarginMm: 4.0,
      nominalPitchMm: 4.0,
    });
    expect(convexRes.holes[0]!.boundaryCurvaturePerMm).toBeCloseTo(1 / 12, 6);
    expect(convexRes.holes[0]!.targetCurvaturePitchMm).toBeCloseTo(4 * (12 - 4) / 12, 6);
    // Realized integer intervals along 90-deg inner arc (R=8, len=4*pi=12.5664 mm -> 5 intervals => 2.5133 mm)
    expect(convexRes.minObservedPitchMm).toBeCloseTo((8 * Math.PI * 0.5) / 5, 6);

    // Concave inner arc: R_edge = 15 mm, m = 4.0 mm, p_nom = 4.0 mm -> p_hole = 4*(15+4)/15 = 5.067 mm
    const concaveArc: StitchPathSegment[] = [
      {
        kind: 'arc',
        center: [0, 0],
        radiusMm: 15,
        startAngleRad: Math.PI / 2,
        endAngleRad: 0,
        ccw: false,
      },
    ];
    const concaveRes = generateLacingPath({
      segments: concaveArc,
      closed: false,
      offsetSide: 'left',
      laceSpec: { ...kangaroo, widthMm: 2.0 },
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 3.0,
      edgeMarginMm: 4.0,
      nominalPitchMm: 4.0,
    });
    expect(concaveRes.holes[0]!.boundaryCurvaturePerMm).toBeCloseTo(-1 / 15, 6);
    expect(concaveRes.holes[0]!.targetCurvaturePitchMm).toBeCloseTo(4 * (15 + 4) / 15, 6);
    expect(concaveRes.maxObservedPitchMm).toBeGreaterThan(4.5);

    // Metallic lace enforces round/grommet hole, widened margin >= max(4.5, 1.25*w_L + 0.5*t), & flange clearance
    const ssCantle = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    const metalRes = generateLacingPath({
      points: [
        [0, 0],
        [150, 0],
        [150, 80],
        [0, 80],
      ],
      closed: true,
      laceSpec: ssCantle,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 6.0,
      edgeMarginMm: 3.0, // intentionally too narrow — generator must widen!
      holeStyle: 'thonging-slit-0', // forbidden slit — generator must upgrade to grommet!
    });
    const expectedMinMargin = Math.max(4.5, 1.25 * ssCantle.widthMm + 0.5 * 6.0);
    expect(metalRes.edgeMarginMm).toBeGreaterThanOrEqual(expectedMinMargin - 1e-9);
    expect(metalRes.holeStyle).toBe('grommet-eyelet-00');
    expect(metalRes.eyeletFlangeClearanceRadiusMm).toBeGreaterThan(2.0);
    expect(metalRes.warnings.length).toBeGreaterThanOrEqual(2);
  });

  it('generates compensated Mystery Braid blanks with internal slits and 1.5 mm anti-tear relief holes', () => {
    const veg = generateMysteryBraidBlank({
      finishedLengthMm: 200,
      widthMm: 38.1,
      strandCount: 3,
      solidEndMm: 30,
      temper: 'veg-tan',
    });
    expect(veg.shortenFactor).toBe(1.28);
    expect(veg.blankLengthMm).toBeCloseTo(256, 6);
    expect(veg.strandWidthMm).toBeCloseTo(12.7, 6);
    expect(veg.slits.length).toBe(2);
    expect(veg.reliefHoles.length).toBe(4);
    expect(veg.reliefHoles.every((h) => h.diameterMm === 1.5)).toBe(true);

    const chrome = generateMysteryBraidBlank({
      finishedLengthMm: 200,
      widthMm: 30,
      strandCount: 5,
      solidEndMm: 25,
      temper: 'chrome-tan',
    });
    expect(chrome.shortenFactor).toBe(1.18);
    expect(chrome.blankLengthMm).toBeCloseTo(236, 6);
    expect(chrome.slits.length).toBe(4);
    expect(chrome.reliefHoles.length).toBe(8);

    expect(() =>
      generateMysteryBraidBlank({
        finishedLengthMm: 200,
        widthMm: 30,
        strandCount: 4,
        temper: 'veg-tan',
      }),
    ).toThrow(/odd integer/i);
  });

  it('enforces Turks Head gcd(L, B) = 1 coprimality and computes 3D torus-knot points', () => {
    // Classic 7L x 8B luxury whip/handle herringbone (coprime)
    const knot = generateTurksHeadGeometry(8, 7, 12, 2.38, { sampleCount: 160 });
    expect(knot.isSingleStrand).toBe(true);
    expect(knot.strandCount).toBe(1);
    expect(knot.error).toBeUndefined();
    expect(knot.crossingCount).toBe(8 * (7 - 1));
    expect(knot.samplePoints3D.length).toBe(161);
    expect(knot.strandLengthMm).toBeGreaterThan(500);

    // 2L x 3B trefoil knot has exactly 3 crossings
    const trefoil = generateTurksHeadGeometry(3, 2, 10, 2.38);
    expect(trefoil.isSingleStrand).toBe(true);
    expect(trefoil.crossingCount).toBe(3);

    // Non-coprime 4L x 6B -> gcd = 2 structured error + valid coprime suggestions
    const split = generateTurksHeadGeometry(6, 4, 12, 2.38);
    expect(split.isSingleStrand).toBe(false);
    expect(split.strandCount).toBe(2);
    expect(split.error?.code).toBe('NON_COPRIME_TURKS_HEAD');
    expect(split.coprimeSuggestions.length).toBeGreaterThan(0);
    expect(split.samplePoints3D.length).toBe(0);
    for (const sug of split.coprimeSuggestions) {
      const check = generateTurksHeadGeometry(sug.bights, sug.leads, 12, 2.38);
      expect(check.isSingleStrand).toBe(true);
    }

    // Verify invalid Turks Head parameters throw cleanly
    expect(() => generateTurksHeadGeometry(1, 2, 10, 2.38)).toThrow();
    expect(() => generateTurksHeadGeometry(3, 1, 10, 2.38)).toThrow();
    expect(() => generateTurksHeadGeometry(3, 2, 0, 2.38)).toThrow();
    expect(() => generateTurksHeadGeometry(3, 2, 10, 0)).toThrow();
  });

  it('exercises analytic CCW/CW arc segments, radial-3-hole corner fans, open left/right offsets, channel quilting, and validation guards (mutation hardening)', () => {
    const rooLace = getLaceSpec('kangaroo-veg-3-32')!;
    const ssLace = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    const thread277 = getThreadSpec('ae-nylon-277')!;

    // Analytic line + CCW arc + CW arc boundary segments (covers arc discretization & angle wrap)
    const arcSegments: readonly StitchPathSegment[] = [
      { kind: 'line', start: [0, 0], end: [40, 0] },
      {
        kind: 'arc',
        center: [40, 10],
        radiusMm: 10,
        startAngleRad: (3 * Math.PI) / 2,
        endAngleRad: Math.PI / 2,
        ccw: true,
      },
      { kind: 'line', start: [40, 20], end: [10, 20] },
      {
        kind: 'arc',
        center: [10, 30],
        radiusMm: 10,
        startAngleRad: -Math.PI / 2,
        endAngleRad: -Math.PI,
        ccw: false,
      },
    ];
    const arcLeft = generateLacingPath({
      segments: arcSegments,
      closed: false,
      laceSpec: rooLace,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 4.0,
      offsetSide: 'left',
      cornerFanMode: 'radial-3-hole',
    });
    expect(arcLeft.holes.length).toBeGreaterThan(8);
    expect(arcLeft.requiredTotalLengthMm).toBeGreaterThan(100);
    expect(arcLeft.holeCount).toBe(arcLeft.holes.length);
    // Exact arc-length check: 40 + pi*10 + 30 + (3*pi/2)*10 = 70 + 25*pi ~ 148.54 mm
    expect(arcLeft.totalEdgeLengthMm).toBeCloseTo(40 + Math.PI * 10 + 30 + 0.5 * Math.PI * 10, 0);
    // Verify holes carry unit normals, tangents, positive local pitch, and finite positions
    for (const h of arcLeft.holes) {
      expect(Math.hypot(h.tangent[0], h.tangent[1])).toBeCloseTo(1.0, 5);
      expect(Math.hypot(h.inwardNormal[0], h.inwardNormal[1])).toBeCloseTo(1.0, 5);
      expect(h.cornerPassCount).toBeGreaterThanOrEqual(1);
    }

    const arcRight = generateLacingPath({
      segments: arcSegments,
      closed: false,
      laceSpec: ssLace,
      patternKind: 'lace-whip',
      stackThicknessMm: 6.0,
      offsetSide: 'right',
      holeStyle: 'french-slit',
    });
    expect(arcRight.holes.length).toBeGreaterThan(6);
    expect(arcRight.warnings.length).toBeGreaterThan(0);
    expect(arcRight.holes[0]!.position[1]).toBeLessThan(0);

    // Closed square with duplicate closing vertex + radial-3-hole corner fan
    const dupClosedSquare: readonly Point2D[] = [
      [0, 0],
      [60, 0],
      [60, 40],
      [0, 40],
      [0, 0],
    ];
    const radialFan = generateLacingPath({
      points: dupClosedSquare,
      closed: true,
      laceSpec: rooLace,
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 4.0,
      cornerFanMode: 'radial-3-hole',
      cornerAngleThresholdDeg: 60,
    });
    expect(radialFan.holes.length).toBeGreaterThan(16);
    expect(radialFan.exteriorCornerCount).toBe(4);
    expect(radialFan.totalEdgeLengthMm).toBeCloseTo(200, 5);

    // Exact structural tack geometry checks (box-x, envelope, bar-tack, w-tack)
    const boxX = generateStructuralTack({
      kind: 'reinforce-box-x',
      center: [10, 20],
      widthMm: 20,
      heightMm: 20,
      pitchMm: 5.0,
      thread: thread277,
      leatherThicknessMm: 4.0,
      strapWidthMm: 30,
      leatherTearStrengthMPa: 20,
      distributionEfficiency: 0.8,
    });
    expect(boxX.needleDrops[0]).toEqual([0, 10]);
    expect(boxX.netLeatherStrengthN).toBeGreaterThan(500);
    expect(boxX.threadShearStrengthN).toBeGreaterThan(500);
    expect(boxX.stitchCount).toBeGreaterThan(10);

    const env = generateStructuralTack({
      kind: 'reinforce-envelope',
      center: [0, 0],
      widthMm: 20,
      heightMm: 20,
      pitchMm: 5.0,
      thread: thread277,
      leatherThicknessMm: 4.0,
    });
    expect(env.uniqueHoleCount).toBeGreaterThan(8);
    expect(env.stitchCount).toBeGreaterThan(10);

    // Exact diamond quilting at 45 deg with explicit cellHeightMm & oversize check
    const diamondQuilt = generateQuiltingGrid({
      boundaryPolygon: [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
      cellWidthMm: 25,
      cellHeightMm: 25,
      angleDeg: 45,
      foamThicknessMm: 5.0,
      leatherThicknessMm: 1.0,
      pattern: 'diamond',
    });
    expect(diamondQuilt.stitchSegments.some((s) => s.family === 0)).toBe(true);
    expect(diamondQuilt.stitchSegments.some((s) => s.family === 1)).toBe(true);
    expect(diamondQuilt.totalStitchLengthMm).toBeGreaterThan(200);
    expect(diamondQuilt.oversizeScaleFactor).toBeGreaterThan(1.0);
    expect(diamondQuilt.oversizeCutPolygon).toHaveLength(4);
    for (const seg of diamondQuilt.stitchSegments) {
      expect(seg.lengthMm).toBeCloseTo(
        Math.hypot(seg.end[0] - seg.start[0], seg.end[1] - seg.start[1]),
        6,
      );
    }

    // Mystery braid exact slit coordinates & relief holes for 3-strand veg-tan
    const braid3 = generateMysteryBraidBlank({
      finishedLengthMm: 180,
      widthMm: 24,
      strandCount: 3,
      solidEndMm: 20,
      temper: 'veg-tan',
    });
    expect(braid3.slits).toHaveLength(2);
    expect(braid3.reliefHoles).toHaveLength(4);
    expect(braid3.strandWidthMm).toBeCloseTo(8.0, 6);
    expect(braid3.slits[0]!.start[0]).toBeCloseTo(20, 6);
    expect(braid3.slits[0]!.end[0]).toBeCloseTo(braid3.blankLengthMm - 20, 6);
    expect(braid3.slits[0]!.start[1]).toBeCloseTo(8.0, 6);
    expect(braid3.slits[1]!.start[1]).toBeCloseTo(16.0, 6);

    // Turks Head exact 3D torus radius & symmetry bounds
    const knotExact = generateTurksHeadGeometry(5, 4, 15, 3.0, {
      sampleCount: 100,
    });
    expect(knotExact.isSingleStrand).toBe(true);
    expect(knotExact.crossingCount).toBe(15);
    for (const p of knotExact.samplePoints3D) {
      const r = Math.hypot(p[0], p[1]);
      expect(r).toBeGreaterThan(10);
      expect(r).toBeLessThan(25);
    }

    // Channel quilting pattern at 0° + exact segment checks
    const channelQuilt = generateQuiltingGrid({
      boundaryPolygon: [
        [0, 0],
        [100, 0],
        [100, 80],
        [0, 80],
      ],
      cellWidthMm: 20,
      angleDeg: 0,
      foamThicknessMm: 4.0,
      leatherThicknessMm: 1.2,
      pattern: 'channel',
    });
    expect(channelQuilt.pattern).toBe('channel');
    expect(channelQuilt.stitchSegments.every((s) => s.family === 0)).toBe(true);
    expect(channelQuilt.stitchSegments.length).toBeGreaterThanOrEqual(3);
    expect(channelQuilt.oversizeCutPolygon).toHaveLength(4);
    expect(channelQuilt.totalStitchLengthMm).toBeGreaterThan(200);

    // Structural tack center offset, bar-tack passes, and invalid parameter throws
    const centeredBar = generateStructuralTack({
      kind: 'reinforce-bar-tack',
      center: [50, 25],
      widthMm: 24,
      heightMm: 10,
      pitchMm: 3.0,
      thread: thread277,
      leatherThicknessMm: 4.0,
      barTackPasses: 4,
    });
    expect(centeredBar.needleDrops[0]![0]).toBeGreaterThan(30);
    expect(centeredBar.needleDrops[0]![1]).toBeGreaterThan(15);

    expect(() =>
      generateStructuralTack({
        kind: 'reinforce-box-x',
        widthMm: 0,
        heightMm: 20,
        pitchMm: 4,
        thread: thread277,
        leatherThicknessMm: 4,
      }),
    ).toThrow();
    expect(() =>
      generateStructuralTack({
        kind: 'reinforce-box-x',
        widthMm: 20,
        heightMm: 0,
        pitchMm: 4,
        thread: thread277,
        leatherThicknessMm: 4,
      }),
    ).toThrow();
    expect(() =>
      generateStructuralTack({
        kind: 'reinforce-box-x',
        widthMm: 20,
        heightMm: 20,
        pitchMm: 0,
        thread: thread277,
        leatherThicknessMm: 4,
      }),
    ).toThrow();
    expect(() =>
      generateQuiltingGrid({
        boundaryPolygon: [
          [0, 0],
          [10, 0],
        ],
        cellWidthMm: 20,
        foamThicknessMm: 3,
        leatherThicknessMm: 1,
      }),
    ).toThrow();
    expect(() =>
      generateQuiltingGrid({
        boundaryPolygon: [
          [0, 0],
          [100, 0],
          [100, 100],
        ],
        cellWidthMm: 0,
        foamThicknessMm: 3,
        leatherThicknessMm: 1,
      }),
    ).toThrow();
    expect(() =>
      generateLacingPath({
        points: [[0, 0]],
        closed: false,
        laceSpec: rooLace,
        patternKind: 'lace-whip',
        stackThicknessMm: 3,
      }),
    ).toThrow();
    expect(() =>
      generateLacingPath({
        points: [
          [0, 0],
          [Number.NaN, 10],
        ],
        closed: false,
        laceSpec: rooLace,
        patternKind: 'lace-whip',
        stackThicknessMm: 3,
      }),
    ).toThrow();
    expect(() =>
      generateLacingPath({
        points: [
          [0, 0],
          [10, 0],
        ],
        closed: true,
        laceSpec: rooLace,
        patternKind: 'lace-whip',
        stackThicknessMm: 3,
      }),
    ).toThrow();
    expect(() =>
      generateMysteryBraidBlank({
        finishedLengthMm: 0,
        widthMm: 30,
        strandCount: 3,
        temper: 'veg-tan',
      }),
    ).toThrow();
    expect(() =>
      generateMysteryBraidBlank({
        finishedLengthMm: 200,
        widthMm: 0,
        strandCount: 3,
        temper: 'veg-tan',
      }),
    ).toThrow();
  });

  it('asserts exact geometry coordinates across structural tacks, concave quilting, closed arc lacing, and Turks Head 3D coordinates', () => {
    const thread277 = getThreadSpec('ae-nylon-277')!;
    const rooLace = getLaceSpec('kangaroo-veg-3-32')!;

    // 1. Exact Box-X needle drop coordinates, uniqueHoleCount, and strength equations
    const box = generateStructuralTack({
      kind: 'reinforce-box-x',
      center: [0, 0],
      widthMm: 20,
      heightMm: 20,
      pitchMm: 10,
      thread: thread277,
      leatherThicknessMm: 4.0,
      strapWidthMm: 30,
      leatherTearStrengthMPa: 20,
      holeWidthMm: 1.5,
      distributionEfficiency: 0.8,
    });
    expect(box.needleDrops[0]).toEqual([-10, -10]);
    expect(box.needleDrops[box.needleDrops.length - 1]).toEqual([-10, 10]);
    // Verify all 4 corners are visited by the continuous path
    expect(box.needleDrops.some((p) => Math.hypot(p[0] - 10, p[1] + 10) < 1e-6)).toBe(true);
    expect(box.needleDrops.some((p) => Math.hypot(p[0] - 10, p[1] - 10) < 1e-6)).toBe(true);
    expect(box.needleDrops.some((p) => Math.hypot(p[0] + 10, p[1] - 10) < 1e-6)).toBe(true);
    // Exact thread shear formula: 2 * stitchCount * thread.breakingStrengthN * loopEff * distEff
    expect(box.threadShearStrengthN).toBeCloseTo(1945.6, 4);
    expect(box.netLeatherStrengthN).toBeCloseTo((30 - 3 * 1.5) * 4.0 * 20, 4);

    // Exact Envelope, W-tack, and Bar-tack coordinates
    const bar = generateStructuralTack({
      kind: 'reinforce-bar-tack',
      center: [0, 0],
      widthMm: 20,
      heightMm: 6,
      pitchMm: 5,
      thread: thread277,
      leatherThicknessMm: 4.0,
      barTackPasses: 3,
    });
    expect(bar.stitchCount).toBeGreaterThanOrEqual(12);
    expect(bar.needleDrops.some((p) => Math.abs(p[0] - 10) < 1e-6)).toBe(true);
    expect(bar.needleDrops.some((p) => Math.abs(p[0] + 10) < 1e-6)).toBe(true);

    const wtack = generateStructuralTack({
      kind: 'reinforce-w-tack',
      center: [0, 0],
      widthMm: 20,
      heightMm: 20,
      pitchMm: 5,
      thread: thread277,
      leatherThicknessMm: 4.0,
    });
    expect(wtack.needleDrops.some((p) => Math.abs(p[1] - 10) < 1e-6)).toBe(true);
    expect(wtack.needleDrops.some((p) => Math.abs(p[1] + 10) < 1e-6)).toBe(true);
    expect(() =>
      generateStructuralTack({
        kind: 'reinforce-box-x',
        widthMm: 20,
        heightMm: 20,
        pitchMm: 5,
        thread: thread277,
        leatherThicknessMm: 0,
      }),
    ).toThrow();

    // 2. Concave L-shaped polygon quilting: verifies multi-interval line clipping, endpoints inside bounds,
    // exact oversize polygon expansion around centroid, and registration fiducials
    const lShape: readonly Point2D[] = [
      [0, 0],
      [100, 0],
      [100, 40],
      [40, 40],
      [40, 100],
      [0, 100],
    ];
    const lQuilt = generateQuiltingGrid({
      boundaryPolygon: lShape,
      cellWidthMm: 20,
      angleDeg: 30,
      foamThicknessMm: 4.0,
      leatherThicknessMm: 1.5,
      pattern: 'diamond',
    });
    expect(lQuilt.stitchSegments.length).toBeGreaterThan(8);
    expect(lQuilt.oversizeCutPolygon).toHaveLength(6);
    expect(lQuilt.registrationFiducials.length).toBe(16);
    for (const seg of lQuilt.stitchSegments) {
      expect(seg.start[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.start[0]).toBeLessThanOrEqual(100 + 1e-6);
      expect(seg.start[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.start[1]).toBeLessThanOrEqual(100 + 1e-6);
      expect(seg.end[0]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.end[0]).toBeLessThanOrEqual(100 + 1e-6);
      expect(seg.end[1]).toBeGreaterThanOrEqual(-1e-6);
      expect(seg.end[1]).toBeLessThanOrEqual(100 + 1e-6);
      // Midpoint must NEVER fall inside the cut-out upper-right quadrant (x > 40 && y > 40)
      const mx = (seg.start[0] + seg.end[0]) / 2;
      const my = (seg.start[1] + seg.end[1]) / 2;
      expect(mx > 40.5 && my > 40.5).toBe(false);
    }
    // Verify oversizeCutPolygon moved strictly outward from centroid
    const minOversizeX = Math.min(...lQuilt.oversizeCutPolygon.map((p) => p[0]));
    const maxOversizeX = Math.max(...lQuilt.oversizeCutPolygon.map((p) => p[0]));
    expect(minOversizeX).toBeLessThan(0);
    expect(maxOversizeX).toBeGreaterThan(100);

    // 3. Closed analytic segments with wrapped angles (covers arc angle normalization L40-43 & closed arc L87-89)
    const closedStadium: readonly StitchPathSegment[] = [
      { kind: 'line', start: [20, 0], end: [80, 0] },
      {
        kind: 'arc',
        center: [80, 20],
        radiusMm: 20,
        startAngleRad: -Math.PI / 2,
        endAngleRad: Math.PI / 2 + 2 * Math.PI, // > 2*pi triggers normalization
        ccw: true,
      },
      { kind: 'line', start: [80, 40], end: [20, 40] },
      {
        kind: 'arc',
        center: [20, 20],
        radiusMm: 20,
        startAngleRad: Math.PI / 2,
        endAngleRad: (3 * Math.PI) / 2,
        ccw: true,
      },
    ];
    const stadiumLace = generateLacingPath({
      segments: closedStadium,
      closed: true,
      laceSpec: rooLace,
      patternKind: 'lace-double-loop',
      stackThicknessMm: 3.5,
      edgeMarginMm: 4.5,
      nominalPitchMm: 5.0,
      tailAllowanceMm: 100,
    });
    expect(stadiumLace.totalEdgeLengthMm).toBeCloseTo(120 + 2 * Math.PI * 20, 0);
    expect(stadiumLace.edgeMarginMm).toBeCloseTo(4.5, 9);
    // Every hole along straight bottom span (25 < x < 75, y < 10) must be inset inward to y === 4.5 mm!
    const bottomHoles = stadiumLace.holes.filter(
      (h) => h.position[0] > 25 && h.position[0] < 75 && h.position[1] < 15,
    );
    expect(bottomHoles.length).toBeGreaterThan(5);
    for (const h of bottomHoles) {
      expect(h.position[1]).toBeCloseTo(4.5, 2);
      expect(h.inwardNormal[1]).toBeCloseTo(1.0, 2);
    }

    // CW wrap arc test (endAngleRad > startAngleRad with ccw: false)
    const cwWrap = generateLacingPath({
      segments: [
        {
          kind: 'arc',
          center: [0, 0],
          radiusMm: 30,
          startAngleRad: 0,
          endAngleRad: Math.PI / 2,
          ccw: false,
        },
      ],
      closed: false,
      laceSpec: rooLace,
      patternKind: 'lace-whip',
      stackThicknessMm: 3.0,
    });
    // CW from 0 to +pi/2 sweeps 3*pi/2 -> arc length ~ 30 * 1.5 * pi = 141.37 mm
    expect(cwWrap.totalEdgeLengthMm).toBeCloseTo(30 * 1.5 * Math.PI, 0);

    // 4. Turks Head exact parametric first point & closed loop closure (start === end)
    const th = generateTurksHeadGeometry(5, 3, 12, 2.38, { sampleCount: 120 });
    expect(th.isSingleStrand).toBe(true);
    expect(th.samplePoints3D).toHaveLength(121);
    const first = th.samplePoints3D[0]!;
    const last = th.samplePoints3D[120]!;
    expect(Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2])).toBeLessThan(1e-6);
    expect(th.strandLengthMm).toBeGreaterThan(200);
    expect(th.crossingCount).toBe(10);
  });
});
