import { signedPolygonArea } from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import { leatherPatternToExport2DDocument } from '../../src/patterns/pattern-schema.js';
import {
  LEATHER_FASTENER_CATALOG,
  LeatherProductionError,
  STANDARD_CHICAGO_POST_LENGTHS_MM,
  STANDARD_RIVET_POST_LENGTHS_MM,
  buildContouredBeltPattern,
  buildGradedBeltSizeRun,
  buildLacingAndSpiralDiscPatterns,
  buildLeatherProductionWorkbench,
  evaluateHardwareFastenerStackup,
  type LeatherFastenerKind,
  type LeatherProductionErrorCode,
} from '../../src/production/index.js';

function expectProdError(fn: () => unknown, code: LeatherProductionErrorCode, msgSubstr?: string): void {
  try {
    fn();
    expect.unreachable(`Expected LeatherProductionError(${code})`);
  } catch (err) {
    expect(err).toBeInstanceOf(LeatherProductionError);
    const e = err as LeatherProductionError;
    expect(e.name).toBe('LeatherProductionError');
    expect(e.code).toBe(code);
    expect(e.message.length).toBeGreaterThan(5);
    if (msgSubstr !== undefined) expect(e.message).toContain(msgSubstr);
  }
}

describe('Wave 26 Track B — Contoured Frustum Belts, Fastener Stackup & Lacing/Spiral Disc CAM (EQ-LEATH-014)', () => {
  describe('Catalogs & Source-Tag Discipline', () => {
    it('exports all 5 commercial fasteners tagged reference-default with exact labels, TODO-OWNER notes and standard ladders', () => {
      const expectedLabels: Record<LeatherFastenerKind, string> = {
        'chicago-screw': 'Chicago Screw (3/16" Shank, 8-32 Brass/SS)',
        'double-cap-rivet': 'Double-Cap Tubular Rivet (Medium/Large 9 mm Cap)',
        'copper-rivet-burr': '#9 Copper Rivet & Burr (Heavy Harness / Saddlery)',
        'line-24-snap': 'Line 24 Heavy-Duty Snap (15 mm Cap, 8-10 oz)',
        'line-20-snap': 'Line 20 Medium Snap (12.5 mm Cap, 5-7 oz)',
      };
      const kinds = Object.keys(expectedLabels) as LeatherFastenerKind[];
      expect(Object.keys(LEATHER_FASTENER_CATALOG)).toEqual(kinds);
      for (const k of kinds) {
        const spec = LEATHER_FASTENER_CATALOG[k];
        expect(spec.kind).toBe(k);
        expect(spec.label).toBe(expectedLabels[k]);
        expect(spec.sourceTag).toBe('reference-default');
        expect(spec.citationNote).toContain('TODO-OWNER');
        expect(spec.shankDiameterMm).toBeGreaterThan(0);
        expect(spec.maxRatedStackMm).toBeGreaterThan(0);
        expect(spec.minEdgeDistanceRatio).toBeGreaterThanOrEqual(2.0);
      }
      expect(LEATHER_FASTENER_CATALOG['chicago-screw'].minProtrusionMm).toBe(-1.5);
      expect(LEATHER_FASTENER_CATALOG['chicago-screw'].maxProtrusionMm).toBe(-0.3);
      expect(LEATHER_FASTENER_CATALOG['copper-rivet-burr'].burrThicknessMm).toBe(1.2);
      expect(STANDARD_CHICAGO_POST_LENGTHS_MM).toEqual([3.175, 4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7]);
      expect(STANDARD_RIVET_POST_LENGTHS_MM).toEqual([4.7625, 6.35, 7.9375, 9.525, 11.1125, 12.7, 15.875]);
    });
  });

  describe('Trap L5 — Contoured Frustum Belt Concentric-Arc Synthesis & Hamilton Reconciliation #1 (phi > pi)', () => {
    it('matches exact US 36 / 10 deg analytical benchmark to <= 1e-6 mm including 41.001264 mm stitch-arc differential and exact 2D geometry', () => {
      const res = buildContouredBeltPattern({
        sizeSystem: 'US',
        nominalSize: 36,
        widthMm: 38.1,
        torsoTaperAngleDeg: 10,
        stitchEdgeMarginMm: 3.5,
        stitchPitchMm: 3.85,
      });

      expect(res.waistDatumMm).toBeCloseTo(914.4, 9);
      expect(res.overallCenterlineLengthMm).toBeCloseTo(1104.9, 9);
      expect(res.centerlineArcRadiusMm).toBeCloseTo(838.081239, 6);
      expect(res.innerEdgeRadiusMm).toBeCloseTo(819.031239, 6);
      expect(res.outerEdgeRadiusMm).toBeCloseTo(857.131239, 6);
      expect(res.sweepAngleRad).toBeCloseTo(1.31836861, 6);
      expect(res.camberRiseMm).toBeCloseTo(175.584653, 6);
      expect(res.chordSpanMm).toBeCloseTo(1049.938208, 6);
      expect(res.aabbHeightMm).toBeCloseTo(209.693528, 6);

      // Exact Trap L5 stitch-arc differential: phi * (W - 2m) = 41.001264 mm
      expect(res.innerStitchArcLengthMm).toBeCloseTo(1084.399368, 6);
      expect(res.outerStitchArcLengthMm).toBeCloseTo(1125.400632, 6);
      expect(res.stitchArcDifferentialMm).toBeCloseTo(41.001264, 6);
      expect(Math.abs(res.stitchArcDifferentialMm - res.sweepAngleRad * (38.1 - 7.0))).toBeLessThan(1e-9);
      expect(res.outerStitchHoleCount).toBeGreaterThan(res.innerStitchHoleCount);
      expect(res.requiresLaserPassThroughTiling).toBe(true);

      // Verify exact pattern metadata, CCW winding, bounding box, markers, creases, notches & stitch lines
      expect(res.pattern.id).toBe('contoured-belt-us-36-10deg');
      expect(res.pattern.name).toBe('Contoured Belt US 36 (10.0 deg, 38.1 mm)');
      expect(res.pattern.metadata?.['sizeSystem']).toBe('US');
      expect(res.pattern.metadata?.['nominalSize']).toBe(36);
      expect(res.pattern.metadata?.['laserCutSafe']).toBe(true);
      expect(signedPolygonArea(res.pattern.cutContour)).toBeGreaterThan(40_000);
      expect(res.pattern.cutContour.length).toBe(49 + 11 + 49); // 48+1 outer + 11 inner tip + 48+1 inner

      const xs = res.pattern.cutContour.map((p) => p[0]);
      const ys = res.pattern.cutContour.map((p) => p[1]);
      expect(Math.min(...xs)).toBeCloseTo(0, 1);
      expect(Math.max(...xs)).toBeCloseTo(res.chordSpanMm * 0.5 + res.centerlineArcRadiusMm * Math.sin(res.sweepAngleRad * 0.5), 4);
      expect(Math.min(...ys)).toBeGreaterThanOrEqual(-0.05);
      expect(Math.max(...ys)).toBeCloseTo(res.aabbHeightMm, 1);

      expect(res.pattern.stitchLines).toHaveLength(2);
      expect(res.pattern.stitchLines[0]!.specId).toBe('contoured-inner-stitch');
      expect(res.pattern.stitchLines[0]!.name).toBe('Contoured Inner Stitch Arc');
      expect(res.pattern.stitchLines[0]!.stitchLine.closed).toBe(false);
      expect(res.pattern.stitchLines[0]!.stitchLine.totalLengthMm).toBeCloseTo(res.innerStitchArcLengthMm, 4);
      expect(res.pattern.stitchLines[1]!.specId).toBe('contoured-outer-stitch');
      expect(res.pattern.stitchLines[1]!.name).toBe('Contoured Outer Stitch Arc');
      expect(res.pattern.stitchLines[1]!.stitchLine.totalLengthMm).toBeCloseTo(res.outerStitchArcLengthMm, 4);

      expect(res.pattern.hardwareMarkers).toHaveLength(6);
      const slot = res.pattern.hardwareMarkers[0]!;
      expect(slot.id).toBe('buckle-prong-slot');
      expect(slot.label).toBe('Buckle Prong Slot');
      const thetaFold = -res.sweepAngleRad * 0.5 + 50.8 / res.centerlineArcRadiusMm;
      expect(slot.rotationDeg).toBeCloseTo((-thetaFold * 180) / Math.PI, 6);
      expect(slot.position[0]).toBeCloseTo(res.chordSpanMm * 0.5 + res.centerlineArcRadiusMm * Math.sin(thetaFold), 4);
      expect(res.pattern.hardwareMarkers[1]!.id).toBe('size-hole-1');
      expect(res.pattern.hardwareMarkers[1]!.label).toBe('Sizing Hole 1');
      expect(res.pattern.hardwareMarkers[5]!.id).toBe('size-hole-5');
      expect(res.pattern.cutHoles).toHaveLength(6);

      const crease = res.pattern.foldCreases![0]!;
      expect(crease.id).toBe('buckle-fold-radial');
      expect(crease.label).toBe('Buckle Fold (50.8 mm)');
      expect(Math.hypot(crease.end[0] - crease.start[0], crease.end[1] - crease.start[1])).toBeCloseTo(38.1, 4);

      const notch = res.pattern.alignmentNotches[0]!;
      expect(notch.id).toBe('center-hole-tick');
      expect(notch.arcLengthMm).toBeCloseTo(50.8 + 914.4, 6);

      const doc = leatherPatternToExport2DDocument([res.pattern]);
      expect(doc.layers.some((l) => l.operation === 'cut')).toBe(true);
      expect(doc.layers.some((l) => l.operation === 'stitch')).toBe(true);
      expect(doc.layers.some((l) => l.operation === 'crease')).toBe(true);
    });

    it('enforces Hamilton Reconciliation #1 piecewise phi > pi AABB guard on US 26 @ 25 deg and tests round & trapezoid tips', () => {
      const res = buildContouredBeltPattern({
        sizeSystem: 'US',
        nominalSize: 26,
        widthMm: 38.1,
        torsoTaperAngleDeg: 25,
        tipShape: 'round',
      });

      expect(res.waistDatumMm).toBeCloseTo(660.4, 6);
      expect(res.overallCenterlineLengthMm).toBeCloseTo(850.9, 6);
      expect(res.sweepAngleRad).toBeGreaterThan(Math.PI);
      expect(res.sweepAngleRad).toBeCloseTo(3.421366, 5);

      const expectedChord = 2 * res.outerEdgeRadiusMm;
      const expectedHeight = res.outerEdgeRadiusMm * (1 - Math.cos(res.sweepAngleRad / 2));
      expect(res.chordSpanMm).toBeCloseTo(expectedChord, 6);
      expect(res.chordSpanMm).toBeCloseTo(535.5036, 3);
      expect(res.aabbHeightMm).toBeCloseTo(expectedHeight, 6);
      expect(res.aabbHeightMm).toBeCloseTo(305.0847, 3);

      const naiveChord = 2 * res.outerEdgeRadiusMm * Math.sin(res.sweepAngleRad / 2);
      const naiveHeight = res.outerEdgeRadiusMm - res.innerEdgeRadiusMm * Math.cos(res.sweepAngleRad / 2);
      expect(res.chordSpanMm - naiveChord).toBeGreaterThan(5.0);
      expect(res.aabbHeightMm - naiveHeight).toBeGreaterThan(5.0);
      expect(res.requiresLaserPassThroughTiling).toBe(false);
      expect(res.pattern.cutContour.length).toBe(49 + 11 + 49); // round tip has 13 pts -> 11 interior

      const xs = res.pattern.cutContour.map((p) => p[0]);
      const ys = res.pattern.cutContour.map((p) => p[1]);
      expect(Math.min(...xs)).toBeCloseTo(0, 0);
      expect(Math.max(...xs)).toBeCloseTo(res.chordSpanMm, 0);
      expect(Math.min(...ys)).toBeCloseTo(0, 0);
      expect(Math.max(...ys)).toBeCloseTo(res.aabbHeightMm, 0);

      // Trapezoid tip on EU 90 has 4 tip pts -> 2 interior tip pts
      const euTrap = buildContouredBeltPattern({
        sizeSystem: 'EU',
        nominalSize: 90,
        widthMm: 35,
        torsoTaperAngleDeg: 8,
        tipShape: 'trapezoid',
        buckleFoldMm: 50,
        tipLengthMm: 150,
        holeCount: 7,
        holePitchMm: 20,
        holeDiameterMm: 3.5,
        arcSteps: 8,
      });
      expect(euTrap.pattern.id).toBe('contoured-belt-eu-90-8deg');
      expect(euTrap.waistDatumMm).toBeCloseTo(900, 6);
      expect(euTrap.overallCenterlineLengthMm).toBeCloseTo(1100, 6);
      expect(euTrap.pattern.hardwareMarkers).toHaveLength(8);
      expect(euTrap.pattern.cutContour.length).toBe(9 + 2 + 9); // 8+1 outer + 2 trapezoid tip + 8+1 inner
      expect(signedPolygonArea(euTrap.pattern.cutContour)).toBeGreaterThan(35_000);
      expect(euTrap.requiresLaserPassThroughTiling).toBe(true);

      // Boundary valid holeCount = 1 and holeCount = 15
      expect(buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holeCount: 1 }).pattern.hardwareMarkers).toHaveLength(2);
      expect(buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holeCount: 15, holePitchMm: 10 }).pattern.hardwareMarkers).toHaveLength(16);
    });

    it('rejects frustum inner-radius collapse (R_in < 1.5 W), out-of-range alpha, and all invalid belt parameters', () => {
      // Exact frustum collapse: US 26 @ 25 deg has R_c = 248.70 mm; W = 130 mm -> R_in = 183.70 < 1.5*130 = 195 mm!
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 26, widthMm: 130, torsoTaperAngleDeg: 25 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'Frustum inner-radius collapse',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 1.9 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'torsoTaperAngleDeg',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 25.1 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'torsoTaperAngleDeg',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 25, widthMm: 38.1, torsoTaperAngleDeg: 10 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'US nominalSize',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'EU', nominalSize: 131, widthMm: 38.1, torsoTaperAngleDeg: 10 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'EU nominalSize',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 14, torsoTaperAngleDeg: 10 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'widthMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holeCount: 0 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'holeCount',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holeCount: 16 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'holeCount',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, stitchEdgeMarginMm: 38.1 * 0.4 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'stitchEdgeMarginMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holeDiameterMm: 38.1 * 0.5 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'holeDiameterMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, arcSteps: 7 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'arcSteps',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, stitchPitchMm: 0 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'stitchPitchMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, buckleFoldMm: 20 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'buckleFoldMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, tipLengthMm: 50 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'tipLengthMm',
      );
      expectProdError(
        () => buildContouredBeltPattern({ sizeSystem: 'US', nominalSize: 36, widthMm: 38.1, torsoTaperAngleDeg: 10, holePitchMm: 5 }),
        'INVALID_CONTOURED_BELT_PARAMS',
        'holePitchMm',
      );
    });
  });

  describe('Trap L6 — Hardware Fastener Compression Stackup, Post-Length Flips & Strap-End Tear-Out Mechanics', () => {
    it('proves all 5 fasteners and exact T_comp = 5.76 mm PASS/FAIL boundary flips and post ladders', () => {
      const chicagoPass = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 4.7625,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(chicagoPass.rawStackMm).toBeCloseTo(6.4, 9);
      expect(chicagoPass.compressedStackMm).toBeCloseTo(5.76, 9);
      expect(chicagoPass.effectiveGripBaseMm).toBeCloseTo(5.76, 9);
      expect(chicagoPass.minValidPostLengthMm).toBeCloseTo(4.26, 9);
      expect(chicagoPass.maxValidPostLengthMm).toBeCloseTo(5.46, 9);
      expect(chicagoPass.protrusionMm).toBeCloseTo(-0.9975, 6);
      expect(chicagoPass.recommendedStandardPostMm).toBe(4.7625);
      expect(chicagoPass.postFitStatus).toBe('ok');
      expect(chicagoPass.passed).toBe(true);
      expect(chicagoPass.backerPatch).toBeNull();
      expect(chicagoPass.warnings).toEqual([]);

      // Chicago-specific 3.175 mm ladder entry (not in rivet ladder!) for T_comp = 4.0 mm
      const chicagoSmallLadder = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [4.0],
        compressionRatio: 0.0,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(chicagoSmallLadder.recommendedStandardPostMm).toBe(3.175);
      expect(chicagoSmallLadder.selectedPostLengthMm).toBe(3.175);
      expect(chicagoSmallLadder.postFitStatus).toBe('ok');

      // Chicago bottomed-out & insufficient-clinch
      const chicagoBottomed = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 6.35,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(chicagoBottomed.protrusionMm).toBeCloseTo(0.59, 6);
      expect(chicagoBottomed.postFitStatus).toBe('bottomed-out');
      expect(chicagoBottomed.passed).toBe(false);
      expect(chicagoBottomed.warnings[0]).toContain('bottomed-out');

      const chicagoShort = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 3.175,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(chicagoShort.postFitStatus).toBe('insufficient-clinch');
      expect(chicagoShort.passed).toBe(false);

      // Double-cap rivet: 5/16" PASS vs 1/4" insufficient-clinch vs 3/8" post-buckling-bend
      const rivetPass = evaluateHardwareFastenerStackup({
        fastenerKind: 'double-cap-rivet',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 7.9375,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(rivetPass.minValidPostLengthMm).toBeCloseTo(7.26, 9);
      expect(rivetPass.maxValidPostLengthMm).toBeCloseTo(8.26, 9);
      expect(rivetPass.protrusionMm).toBeCloseTo(2.1775, 6);
      expect(rivetPass.recommendedStandardPostMm).toBe(7.9375);
      expect(rivetPass.postFitStatus).toBe('ok');
      expect(rivetPass.passed).toBe(true);

      const rivetShort = evaluateHardwareFastenerStackup({
        fastenerKind: 'double-cap-rivet',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 6.35,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(rivetShort.postFitStatus).toBe('insufficient-clinch');
      expect(rivetShort.passed).toBe(false);

      const rivetBuckle = evaluateHardwareFastenerStackup({
        fastenerKind: 'double-cap-rivet',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 9.525,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(rivetBuckle.postFitStatus).toBe('post-buckling-bend');
      expect(rivetBuckle.passed).toBe(false);

      // #9 Copper rivet & burr: 1.2 mm burr -> T_base = 6.96 mm, 3/8" (9.525 mm) -> p = +2.565 mm PASS
      const copperPass = evaluateHardwareFastenerStackup({
        fastenerKind: 'copper-rivet-burr',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        candidatePostLengthMm: 9.525,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(copperPass.effectiveGripBaseMm).toBeCloseTo(6.96, 6);
      expect(copperPass.protrusionMm).toBeCloseTo(2.565, 6);
      expect(copperPass.recommendedStandardPostMm).toBe(9.525);
      expect(copperPass.postFitStatus).toBe('ok');
      expect(copperPass.passed).toBe(true);

      // Line 24 & Line 20 snaps exceed max rated stack at T_comp = 5.76 mm; exact boundary at maxRatedStackMm passes
      const line24Fail = evaluateHardwareFastenerStackup({
        fastenerKind: 'line-24-snap',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(line24Fail.postFitStatus).toBe('exceeds-max-stack');
      expect(line24Fail.recommendedStandardPostMm).toBeNull();
      expect(line24Fail.selectedPostLengthMm).toBeCloseTo(7.76, 6); // fallback to idealPostMm
      expect(line24Fail.passed).toBe(false);

      const line24Edge = evaluateHardwareFastenerStackup({
        fastenerKind: 'line-24-snap',
        layerThicknessesMm: [4.8],
        compressionRatio: 0.0,
        strapWidthMm: 38.1,
        endDistanceMm: 7.2, // exact r_edge = 7.2 / 3.6 = 2.0
      });
      expect(line24Edge.postFitStatus).toBe('ok');
      expect(line24Edge.edgeDistanceRatio).toBeCloseTo(2.0, 9);
      expect(line24Edge.passed).toBe(true);
      expect(line24Edge.backerPatch).toBeNull();

      const line20Fail = evaluateHardwareFastenerStackup({
        fastenerKind: 'line-20-snap',
        layerThicknessesMm: [3.2, 3.2],
        compressionRatio: 0.1,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
      });
      expect(line20Fail.postFitStatus).toBe('exceeds-max-stack');
      expect(line20Fail.passed).toBe(false);
    });

    it('matches exact strap-end tear-out F_shear = 1,152.0 N, backer patch thresholds, and rejects invalid inputs', () => {
      const tearRef = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [4.0],
        compressionRatio: 0.0,
        candidatePostLengthMm: 3.175,
        strapWidthMm: 38.1,
        endDistanceMm: 12.0,
        fastenersAcrossWidth: 1,
        totalFastenerCount: 1,
        designLoadN: 576.0, // exact SF = 1152 / 576 = 2.0 boundary!
        shearTearStrengthMpa: 15.0,
        tensileStrengthMpa: 22.0,
        faceThicknessMm: 1.8, // exact >= 1.8 does NOT trigger backer patch
      });
      expect(tearRef.edgeDistanceRatio).toBeCloseTo(2.5, 9);
      expect(tearRef.shearTearAreaMm2).toBeCloseTo(76.8, 9);
      expect(tearRef.netTensileAreaMm2).toBeCloseTo(133.2, 9);
      expect(tearRef.shearCapacityN).toBeCloseTo(1152.0, 9);
      expect(tearRef.netTensileCapacityN).toBeCloseTo(2930.4, 9);
      expect(tearRef.governingCapacityN).toBeCloseTo(1152.0, 9);
      expect(tearRef.safetyFactor).toBeCloseTo(2.0, 9);
      expect(tearRef.backerPatch).toBeNull();
      expect(tearRef.passed).toBe(true);
      expect(tearRef.warnings).toEqual([]);

      // Thin face + low edge distance triggers backer patch & fails r_edge < 2.0 & SF < 2.0
      const thinSnap = evaluateHardwareFastenerStackup({
        fastenerKind: 'line-20-snap',
        layerThicknessesMm: [1.4, 1.4],
        compressionRatio: 0.1,
        strapWidthMm: 25.4,
        endDistanceMm: 5.0,
        faceThicknessMm: 1.4,
        designLoadN: 5000,
      });
      expect(thinSnap.postFitStatus).toBe('ok');
      expect(thinSnap.edgeDistanceRatio).toBeCloseTo(5.0 / 3.2, 6);
      expect(thinSnap.passed).toBe(false);
      expect(thinSnap.backerPatch!.hardwareType).toBe('magnetic-snap');
      expect(thinSnap.backerPatch!.outerDiameterMm).toBeCloseTo(24.0, 6); // max(10, 3.2*2.5=8) + 14 = 24
      expect(thinSnap.warnings.some((w) => w.includes('tear-out'))).toBe(true);
      expect(thinSnap.warnings.some((w) => w.includes('safety factor'))).toBe(true);
      expect(thinSnap.warnings.some((w) => w.includes('backer patch'))).toBe(true);

      // Chicago screw on thin stack (compressed < 2.2 mm) uses d-ring-tab backer with washer = 4.8 * 2.5 = 12 mm -> OD = 26 mm
      const thinChicago = evaluateHardwareFastenerStackup({
        fastenerKind: 'chicago-screw',
        layerThicknessesMm: [2.0],
        compressionRatio: 0.0,
        candidatePostLengthMm: 1.1,
        strapWidthMm: 4.0, // narrower than shank 4.8 -> netTensileAreaMm2 === 0
        endDistanceMm: 10.0,
      });
      expect(thinChicago.netTensileAreaMm2).toBe(0);
      expect(thinChicago.passed).toBe(false);
      expect(thinChicago.backerPatch!.hardwareType).toBe('d-ring-tab');
      expect(thinChicago.backerPatch!.outerDiameterMm).toBeCloseTo(26.0, 6);

      // Validation errors
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'bad' as LeatherFastenerKind, layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'fastenerKind',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [], strapWidthMm: 38.1, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'layerThicknessesMm',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [0], strapWidthMm: 38.1, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'layerThicknessesMm[0]',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], compressionRatio: 0.5, strapWidthMm: 38.1, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'compressionRatio',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 0, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'strapWidthMm',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'endDistanceMm',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], candidatePostLengthMm: 0, strapWidthMm: 38.1, endDistanceMm: 12 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'candidatePostLengthMm',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, fastenersAcrossWidth: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'fastenersAcrossWidth',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, totalFastenerCount: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'totalFastenerCount',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, designLoadN: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'designLoadN',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, shearTearStrengthMpa: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'shearTearStrengthMpa',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, tensileStrengthMpa: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'tensileStrengthMpa',
      );
      expectProdError(
        () => evaluateHardwareFastenerStackup({ fastenerKind: 'chicago-screw', layerThicknessesMm: [3.2], strapWidthMm: 38.1, endDistanceMm: 12, faceThicknessMm: 0 }),
        'INVALID_FASTENER_STACKUP_PARAMS',
        'faceThicknessMm',
      );
    });
  });

  describe('Trap L7 — 2-Yard Working-Strand Rule & Kerf-Compensated Archimedean Spiral Lace Disc', () => {
    it('matches exact 3,200 mm -> 2 strands / 1 splice / 3,360 mm and R_disc(0) vs R_disc(0.14) to <= 1e-6 mm with <= 0.5% arc parity', () => {
      const zeroKerf = buildLacingAndSpiralDiscPatterns({
        panelWidthMm: 180,
        panelHeightMm: 110,
        cornerRadiusMm: 8,
        patternKind: 'lace-double-loop',
        laceSpecId: 'kangaroo-veg-1-8',
        stackThicknessMm: 3.6,
        maxWorkingStrandMm: 1828.8,
        spliceOverlapMm: 60.0,
        endTailAllowanceMm: 50.0,
        kerfMm: 0.0,
        discCoreRadiusMm: 20.0,
        laceWidthOverrideMm: 3.175,
        netLaceLengthOverrideMm: 3200.0,
      });
      expect(zeroKerf.workingStrandCount).toBe(2);
      expect(zeroKerf.spliceCount).toBe(1);
      expect(zeroKerf.grossLaceLengthMm).toBeCloseTo(3360.0, 9);
      expect(zeroKerf.effectiveSpiralPitchMm).toBeCloseTo(3.175, 9);
      expect(zeroKerf.spiralDisc.outerRadiusMm).toBeCloseTo(61.609495, 6);
      expect(zeroKerf.warnings.some((w) => w.includes('2-Yard Rule'))).toBe(true);
      expect(zeroKerf.warnings.some((w) => w.includes('Kerf-compensated'))).toBe(false);

      // Slit hole contour geometry check on lace-double-loop (thonging-slit-0)
      const slitLine = zeroKerf.lacedPanelPattern.stitchLines[0]!.stitchLine;
      expect(slitLine.closed).toBe(true);
      expect(slitLine.spanSummaries).toHaveLength(1);
      expect(slitLine.spanSummaries[0]!.intervalCount).toBe(slitLine.holeCount);
      const h0 = slitLine.holes[0]!;
      expect(h0.style).toBe('french-slit');
      expect(h0.contour2D).toHaveLength(2);
      expect(Math.hypot(h0.contour2D[1]![0] - h0.contour2D[0]![0], h0.contour2D[1]![1] - h0.contour2D[0]![1])).toBeCloseTo(h0.holeSizeMm, 6);
      // Rounded panel contour bounds & CCW winding
      expect(signedPolygonArea(zeroKerf.lacedPanelPattern.cutContour)).toBeGreaterThan(180 * 110 - 100);
      expect(Math.min(...zeroKerf.lacedPanelPattern.cutContour.map((p) => p[0]))).toBeCloseTo(0, 6);
      expect(Math.max(...zeroKerf.lacedPanelPattern.cutContour.map((p) => p[0]))).toBeCloseTo(180, 6);
      expect(Math.min(...zeroKerf.lacedPanelPattern.cutContour.map((p) => p[1]))).toBeCloseTo(0, 6);
      expect(Math.max(...zeroKerf.lacedPanelPattern.cutContour.map((p) => p[1]))).toBeCloseTo(110, 6);

      const laserKerf = buildLacingAndSpiralDiscPatterns({
        panelWidthMm: 180,
        panelHeightMm: 110,
        cornerRadiusMm: 8,
        patternKind: 'lace-mexican-round-1color',
        laceSpecId: 'kangaroo-veg-1-8',
        stackThicknessMm: 3.6,
        maxWorkingStrandMm: 1828.8,
        spliceOverlapMm: 60.0,
        endTailAllowanceMm: 50.0,
        kerfMm: 0.14,
        discCoreRadiusMm: 20.0,
        laceWidthOverrideMm: 3.175,
        netLaceLengthOverrideMm: 3200.0,
      });
      expect(laserKerf.workingStrandCount).toBe(2);
      expect(laserKerf.spliceCount).toBe(1);
      expect(laserKerf.grossLaceLengthMm).toBeCloseTo(3360.0, 9);
      expect(laserKerf.effectiveSpiralPitchMm).toBeCloseTo(3.315, 9);
      expect(laserKerf.spiralDisc.outerRadiusMm).toBeCloseTo(62.812919, 6);
      expect(laserKerf.spiralDisc.outerRadiusMm - zeroKerf.spiralDisc.outerRadiusMm).toBeCloseTo(1.203424, 6);
      expect(laserKerf.warnings.some((w) => w.includes('Kerf-compensated'))).toBe(true);

      // Round hole contour check on mexican-round
      const roundHole = laserKerf.lacedPanelPattern.stitchLines[0]!.stitchLine.holes[0]!;
      expect(roundHole.style).toBe('round');
      expect(roundHole.contour2D).toHaveLength(12);
      expect(signedPolygonArea(roundHole.contour2D)).toBeGreaterThan(0);

      // Spiral geometry & polygonal arc-length check <= 0.5%
      const arcErrRatio =
        Math.abs(laserKerf.verifiedSpiralCutLengthMm - laserKerf.grossLaceLengthMm) /
        laserKerf.grossLaceLengthMm;
      expect(arcErrRatio).toBeLessThan(0.005);
      const c = laserKerf.spiralDisc.outerRadiusMm;
      expect(laserKerf.spiralPoints[0]![0]).toBeCloseTo(c + 20.0, 6);
      expect(laserKerf.spiralPoints[0]![1]).toBeCloseTo(c, 6);
      const lastPt = laserKerf.spiralPoints[laserKerf.spiralPoints.length - 1]!;
      expect(Math.hypot(lastPt[0] - c, lastPt[1] - c)).toBeCloseTo(c, 4);

      expect(laserKerf.lacedPanelPattern.id).toBe('laced-panel-lace-mexican-round-1color');
      expect(laserKerf.lacedPanelPattern.name).toContain('180x110 mm');
      expect(laserKerf.lacedPanelPattern.metadata?.['laserCutSafe']).toBe(true);
      expect(laserKerf.spiralDiscPattern.id).toBe('spiral-lace-disc-kangaroo-veg-1-8');
      expect(laserKerf.spiralDiscPattern.name).toContain('Spiral Lace Disc OD');
      expect(laserKerf.spiralDiscPattern.foldCreases![0]!.id).toBe('spiral-seg-0');
      expect(laserKerf.spiralDiscPattern.foldCreases!.length).toBe(laserKerf.spiralPoints.length - 1);
      expect(laserKerf.spiralDiscPattern.cutHoles).toHaveLength(1);
      expect(signedPolygonArea(laserKerf.spiralDiscPattern.cutHoles[0]!)).toBeLessThan(0); // CW interior hole
      expect(laserKerf.spiralDiscPattern.metadata?.['laserCutSafe']).toBe(true);
    });

    it('handles single-strand un-spliced runs, unrounded rects, chrome lace DFM-L04 flag, and invalid parameter guards', () => {
      const singleStrand = buildLacingAndSpiralDiscPatterns({
        panelWidthMm: 60,
        panelHeightMm: 40,
        cornerRadiusMm: 0,
        patternKind: 'lace-whip',
        laceSpecId: 'kangaroo-chrome-1-8',
        stackThicknessMm: 3.2,
        kerfMm: 0.0,
        discCoreRadiusMm: 0,
      });
      expect(singleStrand.netLaceLengthMm).toBeCloseTo(singleStrand.lacingPath.requiredTotalLengthMm, 9);
      expect(singleStrand.workingStrandCount).toBe(1);
      expect(singleStrand.spliceCount).toBe(0);
      expect(singleStrand.lacedPanelPattern.cutContour).toEqual([[0, 0], [60, 0], [60, 40], [0, 40]]);
      expect(singleStrand.spiralDiscPattern.cutHoles).toHaveLength(0);
      expect(singleStrand.spiralDiscPattern.metadata?.['laserCutSafe']).toBe(false);
      expect(singleStrand.warnings.some((w) => w.includes('2-Yard Rule'))).toBe(false);

      // Validation errors
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 10, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2 }),
        'INVALID_LACING_DISC_PARAMS',
        'panelWidthMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 10, patternKind: 'lace-whip', stackThicknessMm: 3.2 }),
        'INVALID_LACING_DISC_PARAMS',
        'panelHeightMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 60, cornerRadiusMm: 30, patternKind: 'lace-whip', stackThicknessMm: 3.2 }),
        'INVALID_LACING_DISC_PARAMS',
        'cornerRadiusMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, cornerRadiusMm: -1, patternKind: 'lace-whip', stackThicknessMm: 3.2 }),
        'INVALID_LACING_DISC_PARAMS',
        'cornerRadiusMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 0 }),
        'INVALID_LACING_DISC_PARAMS',
        'stackThicknessMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, maxWorkingStrandMm: 0 }),
        'INVALID_LACING_DISC_PARAMS',
        'maxWorkingStrandMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, maxWorkingStrandMm: 100, spliceOverlapMm: 100 }),
        'INVALID_LACING_DISC_PARAMS',
        'spliceOverlapMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, endTailAllowanceMm: -1 }),
        'INVALID_LACING_DISC_PARAMS',
        'endTailAllowanceMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, kerfMm: -0.1 }),
        'INVALID_LACING_DISC_PARAMS',
        'kerfMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, discCoreRadiusMm: -1 }),
        'INVALID_LACING_DISC_PARAMS',
        'discCoreRadiusMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', laceSpecId: 'bad-lace', stackThicknessMm: 3.2 }),
        'INVALID_LACING_DISC_PARAMS',
        'laceSpecId',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, laceWidthOverrideMm: 0 }),
        'INVALID_LACING_DISC_PARAMS',
        'laceWidthOverrideMm',
      );
      expectProdError(
        () => buildLacingAndSpiralDiscPatterns({ panelWidthMm: 100, panelHeightMm: 100, patternKind: 'lace-whip', stackThicknessMm: 3.2, netLaceLengthOverrideMm: 0 }),
        'INVALID_LACING_DISC_PARAMS',
        'netLaceLengthOverrideMm',
      );
    });
  });

  describe('Commercial Graded Size Runs & Unified Production Workbench', () => {
    it('grades straight & contoured US/EU runs with exact pattern geometry, tiling flags, and workbench dispatch across all 4 modes', () => {
      const usContoured = buildGradedBeltSizeRun({
        sizeSystem: 'US',
        minSize: 30,
        maxSize: 44,
        stepSize: 2,
        quantityPerSize: 2,
        geometryKind: 'contoured',
        widthMm: 38.1,
        torsoTaperAngleDeg: 10,
        fastener: {
          fastenerKind: 'chicago-screw',
          layerThicknessesMm: [3.2, 3.2],
          endDistanceMm: 12.0,
        },
      });
      expect(usContoured.entries).toHaveLength(8);
      expect(usContoured.totalBeltCount).toBe(16);
      expect(usContoured.representativePatterns).toHaveLength(3);
      expect(usContoured.tiledBeltCount).toBe(12); // US 34..44 = 6 sizes * 2 = 12 belts > 1016 mm
      expect(usContoured.warnings[0]).toContain('OR-10');
      expect(usContoured.fastenerAudit?.passed).toBe(true);

      // EU straight short run (no tiling warning!) + exact straight pattern geometry & bounds
      const euShortStraight = buildGradedBeltSizeRun({
        sizeSystem: 'EU',
        minSize: 70,
        maxSize: 80,
        geometryKind: 'straight',
        widthMm: 30,
        tipShape: 'round',
      });
      expect(euShortStraight.entries).toHaveLength(3);
      expect(euShortStraight.totalBeltCount).toBe(3);
      expect(euShortStraight.tiledBeltCount).toBe(0);
      expect(euShortStraight.warnings).toEqual([]);
      expect(euShortStraight.entries[0]!.label).toBe('EU 70');
      expect(euShortStraight.entries[0]!.cutLengthMm).toBeCloseTo(900, 6);
      expect(euShortStraight.entries[0]!.aabbHeightMm).toBe(30);
      expect(euShortStraight.fastenerAudit).toBeNull();
      const rep0 = euShortStraight.representativePatterns[0]!;
      expect(rep0.id).toBe('straight-belt-eu-70');
      expect(rep0.name).toBe('Straight Belt EU 70 (30.0 mm)');
      expect(rep0.metadata?.['laserCutSafe']).toBe(true);
      expect(Math.min(...rep0.cutContour.map((p) => p[0]))).toBeCloseTo(0, 6);
      expect(Math.max(...rep0.cutContour.map((p) => p[0]))).toBeCloseTo(900, 4);
      expect(Math.min(...rep0.cutContour.map((p) => p[1]))).toBeCloseTo(0, 6);
      expect(Math.max(...rep0.cutContour.map((p) => p[1]))).toBeCloseTo(30, 6);
      expect(signedPolygonArea(rep0.cutContour)).toBeGreaterThan(26_000);

      // Straight run with tiling > 1016 mm (EU 95 = 1150 mm)
      const euLongStraight = buildGradedBeltSizeRun({
        sizeSystem: 'EU',
        minSize: 95,
        maxSize: 95,
        quantityPerSize: 3,
        geometryKind: 'straight',
        widthMm: 35,
      });
      expect(euLongStraight.representativePatterns).toHaveLength(1);
      expect(euLongStraight.tiledBeltCount).toBe(3);
      expect(euLongStraight.warnings[0]).toContain('3/3');

      // Unified workbench dispatcher across all 4 modes
      const wb1 = buildLeatherProductionWorkbench({ mode: 'contoured-belt' });
      expect(wb1.title).toContain('Contoured Belt US 36');
      expect(wb1.patterns).toHaveLength(1);
      expect(wb1.warnings[0]).toContain('OR-10');

      const wb1Short = buildLeatherProductionWorkbench({
        mode: 'contoured-belt',
        contoured: { sizeSystem: 'US', nominalSize: 26, widthMm: 38.1, torsoTaperAngleDeg: 10 },
      });
      expect(wb1Short.warnings).toEqual([]);

      const wb2 = buildLeatherProductionWorkbench({ mode: 'graded-size-run' });
      expect(wb2.title).toBe('Graded Belt Run (US, contoured, 8 pcs)');
      expect(wb2.patterns).toHaveLength(3);

      const wb3 = buildLeatherProductionWorkbench({ mode: 'lacing-spiral-disc' });
      expect(wb3.title).toBe('Edge-Lacing & Spiral Disc CAM (lace-mexican-round-1color)');
      expect(wb3.patterns).toHaveLength(2);

      const wb4Default = buildLeatherProductionWorkbench({ mode: 'fastener-stackup' });
      expect(wb4Default.title).toContain('Fastener Stackup Audit');
      expect(wb4Default.patterns).toHaveLength(1);
      expect(wb4Default.fastenerAudit?.passed).toBe(true);
      const coupon = wb4Default.patterns[0]!;
      expect(coupon.id).toBe('fastener-coupon-chicago-screw');
      expect(coupon.name).toContain('Fastener Stackup Test Coupon');
      expect(coupon.metadata?.['fastenerKind']).toBe('chicago-screw');
      expect(coupon.metadata?.['postFitStatus']).toBe('ok');
      expect(coupon.metadata?.['laserCutSafe']).toBe(true);
      expect(coupon.hardwareMarkers[0]!.id).toBe('fastener-station');
      expect(coupon.hardwareMarkers[0]!.position).toEqual([12.0, 19.05]);
      expect(Math.max(...coupon.cutContour.map((p) => p[0]))).toBeCloseTo(60, 4);

      const wb4Backer = buildLeatherProductionWorkbench({
        mode: 'fastener-stackup',
        fastener: {
          fastenerKind: 'double-cap-rivet',
          layerThicknessesMm: [1.2],
          strapWidthMm: 25.4,
          endDistanceMm: 25.0, // 25 * 3 = 75 > 60 coupon length!
          faceThicknessMm: 1.2,
        },
      });
      expect(wb4Backer.patterns).toHaveLength(2);
      expect(Math.max(...wb4Backer.patterns[0]!.cutContour.map((p) => p[0]))).toBeCloseTo(75, 4);
      const bpPat = wb4Backer.patterns[1]!;
      expect(bpPat.id).toBe('fastener-backer-double-cap-rivet');
      expect(bpPat.name).toContain('Hardware Backer Patch');
      expect(bpPat.metadata?.['materialName']).toBe('salpa');
      expect(bpPat.metadata?.['laserCutSafe']).toBe(true);
      const bpOd = wb4Backer.fastenerAudit!.backerPatch!.outerDiameterMm;
      expect(Math.min(...bpPat.cutContour.map((p) => p[0]))).toBeCloseTo(0, 4);
      expect(Math.max(...bpPat.cutContour.map((p) => p[0]))).toBeCloseTo(bpOd, 4);
      expect(Math.min(...bpPat.cutContour.map((p) => p[1]))).toBeCloseTo(0, 4);
      expect(Math.max(...bpPat.cutContour.map((p) => p[1]))).toBeCloseTo(bpOd, 4);

      // Size-run validation guards
      expectProdError(
        () => buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 44, maxSize: 30, geometryKind: 'straight', widthMm: 38.1 }),
        'INVALID_SIZE_RUN_PARAMS',
        'minSize',
      );
      expectProdError(
        () => buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 30, maxSize: 36, stepSize: 0, geometryKind: 'straight', widthMm: 38.1 }),
        'INVALID_SIZE_RUN_PARAMS',
        'stepSize',
      );
      expectProdError(
        () => buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 30, maxSize: 36, quantityPerSize: 0, geometryKind: 'straight', widthMm: 38.1 }),
        'INVALID_SIZE_RUN_PARAMS',
        'quantityPerSize',
      );
      expectProdError(
        () => buildGradedBeltSizeRun({ sizeSystem: 'US', minSize: 30, maxSize: 36, geometryKind: 'contoured', widthMm: 38.1, torsoTaperAngleDeg: 30 }),
        'INVALID_SIZE_RUN_PARAMS',
        'torsoTaperAngleDeg',
      );
    });
  });
});
