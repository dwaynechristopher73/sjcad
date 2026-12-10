import { signedPolygonArea } from '@sjcad/interchange';
import { describe, expect, it } from 'vitest';
import {
  computeBombeDrapeExpansion,
  type LayerPlyV2,
  type LeatherLayerStackV2,
} from '../../src/patterns/multi-layer-physics.js';
import { LeatherPatternError } from '../../src/patterns/pattern-schema.js';
import {
  buildBombeCrownPlyPatterns,
  buildCurvedMandrelPlyPatterns,
  buildDefaultSpecialtyStack,
  buildDropInBagLinerPatterns,
  buildMysteryBraidPatterns,
  buildQuiltedPanelPatterns,
  buildSpecialtyLeatherConstruction,
  classifyNonLaserableMaterial,
  isPlySafeForCo2Laser,
  type SpecialtyLeatherConstructionMode,
} from '../../src/patterns/specialty-construction.js';
import type { Point2D } from '../../src/stitch-line.js';

function polygonBounds(ring: readonly Point2D[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

function countDuplicateCutSegments(rings: readonly (readonly Point2D[])[]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= 1e-9) continue;
      const p1 = `${a[0].toFixed(4)},${a[1].toFixed(4)}`;
      const p2 = `${b[0].toFixed(4)},${b[1].toFixed(4)}`;
      const key = p1 < p2 ? `${p1}|${p2}` : `${p2}|${p1}`;
      if (seen.has(key)) duplicates += 1;
      else seen.add(key);
    }
  }
  return duplicates;
}

describe('specialty-construction (EQ-LEATH-012 — 5-Mode Multi-Ply Synthesizer & Trap L2-L4)', () => {
  it('builds exact deterministic default stacks across all 5 specialty modes', () => {
    const bombe = buildDefaultSpecialtyStack('bombe-strap');
    expect(bombe.id).toBe('default-bombe-stack');
    expect(bombe.name).toBe('W&C Veg-Tan + Salpa Bombe Core + Zermatt Calf');
    expect(bombe.grainOrientation).toBe('0/0');
    expect(bombe.attachmentMode).toBe('full-glue');
    expect(bombe.plies.map((p) => [p.id, p.label, p.role, p.thicknessMm, p.elasticModulusMpa, p.isSplit, p.isHygroscopic, p.laserCutSafe])).toEqual([
      ['bombe-face', 'W&C Veg-Tan Face', 'face', 1.4, 60, true, true, true],
      ['bombe-core', 'Skived Salpa Bombe Core', 'core', 2.0, 25, true, undefined, true],
      ['bombe-liner', 'Zermatt Calf Liner', 'liner', 1.0, 15, true, false, true],
    ]);

    const curved = buildDefaultSpecialtyStack('curved-mandrel-strap');
    expect(curved.id).toBe('default-curved-stack');
    expect(curved.name).toBe('W&C Veg-Tan 2.4 mm + Zermatt Calf 1.2 mm');
    expect(curved.grainOrientation).toBe('0/0');
    expect(curved.attachmentMode).toBe('curved-mandrel');
    expect(curved.plies.map((p) => [p.id, p.label, p.role, p.thicknessMm, p.elasticModulusMpa, p.isHygroscopic])).toEqual([
      ['curved-face', 'W&C Veg-Tan Face', 'face', 2.4, 60, true],
      ['curved-liner', 'Zermatt Calf Liner', 'liner', 1.2, 15, false],
    ]);

    const dropin = buildDefaultSpecialtyStack('drop-in-bag-liner');
    expect(dropin.id).toBe('default-dropin-stack');
    expect(dropin.name).toBe('Bridle Shell 2.4 mm + Chevre Drop-In Liner 1.2 mm');
    expect(dropin.grainOrientation).toBe('0/90');
    expect(dropin.attachmentMode).toBe('floating-drop-in');
    expect(dropin.plies.map((p) => [p.id, p.label, p.role, p.thicknessMm, p.elasticModulusMpa, p.isHygroscopic])).toEqual([
      ['bag-shell', 'Bridle Exterior Shell', 'face', 2.4, 60, true],
      ['bag-liner', 'Chevre Drop-In Liner', 'liner', 1.2, 18, false],
    ]);

    const quilt = buildDefaultSpecialtyStack('quilted-panel');
    expect(quilt.id).toBe('default-quilt-stack');
    expect(quilt.name).toBe('Nappa Calf 1.2 mm + Poron Foam 3.0 mm + Backing 0.6 mm');
    expect(quilt.grainOrientation).toBe('0/90');
    expect(quilt.attachmentMode).toBe('full-glue');
    expect(quilt.plies.map((p) => [p.id, p.label, p.role, p.thicknessMm, p.elasticModulusMpa, p.isHygroscopic, p.materialId, p.laserCutSafe])).toEqual([
      ['quilt-face', 'Nappa Calf Quilting Face', 'face', 1.2, 22, false, undefined, true],
      ['quilt-core', 'Poron XRD Cushion Core', 'core', 3.0, 2, undefined, 'poron-xrd-foam', false],
      ['quilt-liner', 'Cotton Twill Backing', 'liner', 0.6, 30, undefined, undefined, true],
    ]);

    const braid = buildDefaultSpecialtyStack('mystery-braid-strap');
    expect(braid.id).toBe('default-braid-stack');
    expect(braid.name).toBe('W&C Veg-Tan 3.2 mm Braid Strap');
    expect(braid.grainOrientation).toBe('0/0');
    expect(braid.attachmentMode).toBe('full-glue');
    expect(braid.plies.map((p) => [p.id, p.label, p.role, p.thicknessMm, p.elasticModulusMpa, p.isHygroscopic])).toEqual([
      ['braid-strap', 'W&C Veg-Tan Braid Strap', 'face', 3.2, 58, true],
    ]);
  });

  it('classifies toxic/non-laserable materials accurately (Trap L1 helpers)', () => {
    expect(classifyNonLaserableMaterial('FKM Fluoroelastomer')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Kydex PVC Core')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Gore-Tex')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('GoreTex')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Gore Tex')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Chrome-Tan Calf')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('ChromeTan Calf')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Poron XRD Polyurethane Foam')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Neoprene Core')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('G10 FR4 Rigid Stiffener')).toBe('toxic-halogen-or-chrome');
    expect(classifyNonLaserableMaterial('Dyneema UHMWPE Liner')).toBe('melt-or-aramid-fiber');
    expect(classifyNonLaserableMaterial('Kevlar Aramid Backer')).toBe('melt-or-aramid-fiber');
    expect(classifyNonLaserableMaterial('316L Stainless Wire')).toBe('metallic-wire');
    expect(classifyNonLaserableMaterial('Cantle-Wire')).toBe('metallic-wire');
    expect(classifyNonLaserableMaterial('CantleWire')).toBe('metallic-wire');
    expect(classifyNonLaserableMaterial('Cryptalloy Faraday Foil')).toBe('metallic-foil');
    expect(classifyNonLaserableMaterial('Shieldex Conductive Textile')).toBe('metallic-foil');
    expect(classifyNonLaserableMaterial('W&C Veg-Tan Bridle')).toBeNull();

    expect(isPlySafeForCo2Laser({ id: 'p1', label: 'Veg-Tan', laserCutSafe: false })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'kydex-core', label: 'Core' })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'p2', label: 'Core', materialId: 'kydex-t-15' })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'p3', label: 'Calf', materialId: 'chrome-tan-calf' })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'p3b', label: 'Core', materialId: 'g10-fr4' })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'p3c', label: 'Foam', materialId: 'poron-xrd-foam' })).toBe(false);
    expect(isPlySafeForCo2Laser({ id: 'p4', label: 'W&C Veg-Tan', materialId: 'wc-english-bridle' })).toBe(true);
  });

  it('Mode 1 (bombe-strap): matches closed-form DeltaW_trap, DeltaW_circ, DeltaW_para within <= 1e-9 mm and verifies defaults & creases', () => {
    const trapRes = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      stitchPitchMm: 3.38,
      stitchEdgeMarginMm: 3.0,
      bombe: {
        profile: 'trapezoidal',
        crownHeightMm: 2.0,
        coreWidthMm: 12.0,
        shoulderRunMm: 3.0,
        trimAllowancePerSideMm: 1.5,
        lugClearanceMm: 10.0,
      },
    });

    expect(trapRes.schemaVersion).toBe('1.0.0');
    expect(trapRes.title).toBe('Bombe Crown Strap (trapezoidal)');
    expect(trapRes.diagnostics).toEqual([]);
    const expectedDeltaTrap = 2 * (Math.hypot(2.0, 3.0) - 3.0);
    expect(Math.abs(trapRes.bombeProfile!.maxDeltaWidthMm - expectedDeltaTrap)).toBeLessThanOrEqual(1e-9);
    const faceBounds = polygonBounds(trapRes.patterns[0]!.cutContour);
    const expectedPeakFaceW = 20 + expectedDeltaTrap + 3.0;
    expect(Math.abs(faceBounds.height - expectedPeakFaceW)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(faceBounds.width - 120)).toBeLessThanOrEqual(1e-9);
    expect(trapRes.patterns[0]!.id).toBe('specialty-bombe-strap-face');
    expect(trapRes.patterns[0]!.name).toBe('W&C Veg-Tan Face (Bombe Face Blank)');
    expect(trapRes.patterns[0]!.metadata).toEqual({ role: 'face', laserCutSafe: true });
    expect(trapRes.patterns[0]!.alignmentNotches).toEqual([
      { id: 'cl-start', position: [0, expectedPeakFaceW / 2], normal: [1, 0], depthMm: 1.5, kind: 'center-v' },
      { id: 'cl-end', position: [120, expectedPeakFaceW / 2], normal: [-1, 0], depthMm: 1.5, kind: 'center-v' },
    ]);

    const coreBounds = polygonBounds(trapRes.patterns[1]!.cutContour);
    // usable = 110, rampUp = min(10, 16.5) = 10, plateau = 49.5, taperEndX = 10 + 10 + 49.5 + 27.5 = 97 -> coreLen = 87
    expect(coreBounds.width).toBeCloseTo(87.0, 9);
    expect(coreBounds.height).toBeCloseTo(12.0, 9);
    expect(trapRes.patterns[1]!.id).toBe('specialty-bombe-strap-core');
    expect(trapRes.patterns[1]!.name).toBe('Skived Salpa Bombe Core (Skived Ame Core)');
    expect(trapRes.patterns[1]!.metadata).toEqual({ role: 'core', laserCutSafe: true });
    expect(trapRes.patterns[1]!.foldCreases).toEqual([
      { id: 'ramp-end', start: [10, 0], end: [10, 12] },
      { id: 'taper-start', start: [59.5, 0], end: [59.5, 12] },
    ]);

    const linerBounds = polygonBounds(trapRes.patterns[2]!.cutContour);
    expect(Math.abs(linerBounds.height - 20)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(linerBounds.width - 120)).toBeLessThanOrEqual(1e-9);
    expect(trapRes.patterns[2]!.id).toBe('specialty-bombe-strap-liner');
    expect(trapRes.patterns[2]!.name).toBe('Zermatt Calf Liner (Flat Liner)');
    expect(trapRes.patterns[2]!.metadata).toEqual({ role: 'liner', laserCutSafe: true });
    expect(trapRes.patterns[2]!.alignmentNotches).toEqual([
      { id: 'cl-start', position: [0, 10], normal: [1, 0], depthMm: 1.5, kind: 'center-v' },
      { id: 'cl-end', position: [120, 10], normal: [-1, 0], depthMm: 1.5, kind: 'center-v' },
    ]);

    expect(trapRes.plyMetrics[0]!.widthDeltaMm).toBeCloseTo(expectedDeltaTrap + 3.0, 9);
    expect(trapRes.plyMetrics[1]!.widthDeltaMm).toBeCloseTo(12 - 20, 9);
    expect(trapRes.plyMetrics[1]!.lengthDeltaMm).toBeCloseTo(87 - 120, 9);
    expect(trapRes.plyMetrics[2]!.widthDeltaMm).toBe(0);
    expect(trapRes.plyMetrics[2]!.lengthDeltaMm).toBe(0);
    expect(trapRes.allMatingSeamsMatched).toBe(true);
    expect(trapRes.plyMetrics[0]!.stitchHoleCount).toBe(trapRes.plyMetrics[2]!.stitchHoleCount);
    expect(trapRes.plyMetrics[0]!.stitchHoleCount).toBeGreaterThan(20);
    expect(trapRes.blockingIssues).toHaveLength(0);
    for (const p of trapRes.patterns) {
      expect(signedPolygonArea(p.cutContour)).toBeGreaterThan(0);
      expect(countDuplicateCutSegments([p.cutContour])).toBe(0);
    }

    // Default bombe parameters (no `bombe` block supplied)
    const defRes = buildBombeCrownPlyPatterns({ mode: 'bombe-strap', primaryLengthMm: 80, finishedWidthMm: 22 });
    // default edgeMargin = 3.5 -> coreWidth = max(4, 22 - 7 - 1) = 14, shoulderRun = min(3, 3.5) = 3, lugClearance = min(10, 8) = 8
    expect(defRes.plyMetrics[1]!.rawWidthMm).toBeCloseTo(14.0, 9);
    expect(defRes.bombeProfile!.maxDeltaWidthMm).toBeCloseTo(2 * (Math.hypot(2.0, 3.0) - 3.0), 9);

    // Circular-dome exact boundary (crownHeightMm === coreWidthMm / 2) & closed-form check
    const circRes = buildBombeCrownPlyPatterns({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      bombe: { profile: 'circular-dome', crownHeightMm: 2.0, coreWidthMm: 12.0, trimAllowancePerSideMm: 1.5 },
    });
    const rd = (12 * 12 + 4 * 4) / (8 * 2);
    const expectedDeltaCirc = 2 * rd * Math.asin(12 / (2 * rd)) - 12;
    expect(Math.abs(circRes.bombeProfile!.maxDeltaWidthMm - expectedDeltaCirc)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(circRes.plyMetrics[0]!.rawWidthMm - (20 + expectedDeltaCirc + 3.0))).toBeLessThanOrEqual(1e-9);
    expect(circRes.title).toBe('Bombe Crown Strap (circular-dome)');

    const circMaxH = buildBombeCrownPlyPatterns({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      bombe: { profile: 'circular-dome', crownHeightMm: 6.0, coreWidthMm: 12.0 },
    });
    expect(circMaxH.bombeProfile!.maxDeltaWidthMm).toBeCloseTo(Math.PI * 6 - 12, 9);

    // Parabolic-dome closed-form check
    const paraRes = buildBombeCrownPlyPatterns({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      bombe: { profile: 'parabolic-dome', crownHeightMm: 2.0, coreWidthMm: 12.0, trimAllowancePerSideMm: 1.5 },
    });
    const alpha = (4 * 2) / 12;
    const expectedDeltaPara = (12 / 2) * (Math.hypot(1, alpha) + Math.asinh(alpha) / alpha) - 12;
    expect(Math.abs(paraRes.bombeProfile!.maxDeltaWidthMm - expectedDeltaPara)).toBeLessThanOrEqual(1e-9);
    const refPara = computeBombeDrapeExpansion({ profile: 'parabolic-dome', coreWidthMm: 12, crownHeightMm: 2 });
    expect(Math.abs(paraRes.bombeProfile!.maxDeltaWidthMm - refPara.deltaWidthMm)).toBeLessThanOrEqual(1e-9);
  });

  it('Mode 2 (curved-mandrel-strap): proves L_face - L_liner === theta * T (<= 1e-9 mm), slit geometry, jig & R=8 mm buckle crease', () => {
    const res = buildSpecialtyLeatherConstruction({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 130,
      finishedWidthMm: 22,
      stitchPitchMm: 3.38,
      stitchEdgeMarginMm: 3.0,
      curvedMandrel: { innerMandrelRadiusMm: 30, bendAngleDeg: 180 },
    });

    expect(res.title).toBe('Curved-Mandrel Laminated Strap (R=30.0 mm)');
    const expectedKeff = (15 * 1.2 * 0.6 + 60 * 2.4 * 2.4) / (3.6 * (15 * 1.2 + 60 * 2.4));
    expect(Math.abs(res.neutralAxis.effectiveNeutralAxisFactorK - expectedKeff)).toBeLessThanOrEqual(1e-12);

    const faceLen = polygonBounds(res.patterns[0]!.cutContour).width;
    const linerLen = polygonBounds(res.patterns[1]!.cutContour).width;
    const expectedDiff = Math.PI * 3.6;
    expect(Math.abs(faceLen - linerLen - expectedDiff)).toBeLessThanOrEqual(1e-9);
    expect(res.plyMetrics[0]!.lengthDeltaMm).toBeCloseTo(Math.PI * (1 - expectedKeff) * 3.6, 9);
    expect(res.plyMetrics[1]!.lengthDeltaMm).toBeCloseTo(-Math.PI * expectedKeff * 3.6, 9);

    // Verify matingHolesToStitchLine geometry: exact 1.2 mm slanted slit, corner anchors, spacing error
    const faceSl = res.patterns[0]!.stitchLines[0]!.stitchLine;
    const linerSl = res.patterns[1]!.stitchLines[0]!.stitchLine;
    expect(faceSl.holes.length).toBe(linerSl.holes.length);
    expect(faceSl.holes[0]!.isCornerAnchor).toBe(true);
    expect(faceSl.holes[1]!.isCornerAnchor).toBe(false);
    expect(faceSl.holes[faceSl.holes.length - 1]!.isCornerAnchor).toBe(true);
    expect(faceSl.warnings).toEqual([]);
    const h0 = faceSl.holes[0]!;
    const slitLen = Math.hypot(h0.contour2D[1]![0] - h0.contour2D[0]![0], h0.contour2D[1]![1] - h0.contour2D[0]![1]);
    expect(slitLen).toBeCloseTo(1.2, 9);
    const slitAngleDeg = (Math.atan2(h0.contour2D[1]![1] - h0.contour2D[0]![1], h0.contour2D[1]![0] - h0.contour2D[0]![0]) * 180) / Math.PI;
    expect(slitAngleDeg).toBeCloseTo(42, 6);
    const lh0 = linerSl.holes[0]!;
    const lSlitAngleDeg = (Math.atan2(lh0.contour2D[1]![1] - lh0.contour2D[0]![1], lh0.contour2D[1]![0] - lh0.contour2D[0]![0]) * 180) / Math.PI;
    expect(lSlitAngleDeg).toBeCloseTo(-42, 6);
    expect(faceSl.maxSpacingErrorMm).toBeCloseTo(Math.abs(faceSl.spanSummaries[0]!.effectivePitchMm - 3.38), 9);
    expect(faceSl.maxPitchDeviationPct).toBeCloseTo((faceSl.maxSpacingErrorMm / 3.38) * 100, 9);

    // Verify Mandrel Assembly Jig annular arc geometry
    const jig = res.patterns[2]!;
    expect(jig.id).toBe('specialty-curved-mandrel-strap-mandrel-jig');
    expect(jig.name).toBe('Mandrel Assembly Jig (R=30.0 mm)');
    expect(jig.metadata).toEqual({
      role: 'assembly-jig',
      laserCutSafe: true,
      innerRadiusMm: 30,
      neutralAxisRadiusMm: 30 + expectedKeff * 3.6,
      outerRadiusMm: 33.6,
    });
    expect(jig.cutContour.length).toBe(50); // 2 * (24 + 1)
    const jigOuterR = 33.6 + 6.0;
    const jigB = polygonBounds(jig.cutContour);
    expect(jigB.maxX).toBeCloseTo(jigOuterR, 9);
    expect(jigB.minX).toBeCloseTo(-jigOuterR, 9);
    expect(jigB.maxY).toBeCloseTo(jigOuterR, 9);
    expect(jigB.minY).toBeCloseTo(0, 9);
    expect(signedPolygonArea(jig.cutContour)).toBeGreaterThan(0);
    expect(res.patterns[0]!.alignmentNotches.map((n) => n.id)).toEqual(['match-a-0', 'match-a-1', 'match-a-2']);
    expect(res.patterns[1]!.alignmentNotches.map((n) => n.id)).toEqual(['match-b-0', 'match-b-1', 'match-b-2']);
    expect(res.blockingIssues).toHaveLength(0);

    // Sharp buckle fold R = 8 mm -> compressive strain > 1.8% -> dry-hinge glue-mask crease
    const sharpRes = buildCurvedMandrelPlyPatterns({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 130,
      finishedWidthMm: 22,
      curvedMandrel: { innerMandrelRadiusMm: 8, bendAngleDeg: 180 },
    });
    expect(sharpRes.curvedKinematics!.hasBuckleRisk).toBe(true);
    const linerCreases = sharpRes.patterns[1]!.foldCreases!;
    const dw = sharpRes.curvedKinematics!.recommendedDryHingeWidthMm;
    const sLinerLen = sharpRes.plyMetrics[1]!.rawLengthMm;
    expect(linerCreases).toEqual([
      { id: 'dry-hinge-start', start: [sLinerLen / 2 - dw / 2, 0], end: [sLinerLen / 2 - dw / 2, 22], label: `Dry-Hinge (${dw.toFixed(1)} mm)` },
      { id: 'dry-hinge-end', start: [sLinerLen / 2 + dw / 2, 0], end: [sLinerLen / 2 + dw / 2, 22] },
    ]);
    expect(sharpRes.patterns[1]!.metadata?.['hasDryHingeCrease']).toBe(true);
    expect(sharpRes.diagnostics).toEqual([`Buckle risk at R=8.0 mm: emitted ${dw.toFixed(1)} mm dry-hinge glue-mask crease.`]);

    // Large gentle radius R = 500 mm + bendAngleDeg = 360 full closed annulus (0 dup cut segments, CW inner hole!)
    const gentleRes = buildCurvedMandrelPlyPatterns({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 130,
      finishedWidthMm: 22,
      curvedMandrel: { innerMandrelRadiusMm: 500, bendAngleDeg: 360 },
    });
    expect(gentleRes.curvedKinematics!.hasBuckleRisk).toBe(false);
    expect(gentleRes.patterns[1]!.foldCreases).toBeUndefined();
    expect(gentleRes.diagnostics).toEqual([]);
    const fullJig = gentleRes.patterns[2]!;
    expect(fullJig.cutHoles).toHaveLength(1);
    expect(signedPolygonArea(fullJig.cutContour)).toBeGreaterThan(0);
    expect(signedPolygonArea(fullJig.cutHoles[0]!)).toBeLessThan(0);
    expect(countDuplicateCutSegments([fullJig.cutContour, ...fullJig.cutHoles])).toBe(0);
    expect(gentleRes.plyMetrics[2]!.rawLengthMm).toBeCloseTo(2 * (503.6 + 6.0), 6);
    expect(gentleRes.plyMetrics[2]!.rawWidthMm).toBeCloseTo(2 * (503.6 + 6.0), 6);

    // 90-degree arc jig reports true X/Y span (single quadrant, not 2*jigOuterR)
    const arc90 = buildCurvedMandrelPlyPatterns({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 130,
      finishedWidthMm: 22,
      curvedMandrel: { innerMandrelRadiusMm: 30, bendAngleDeg: 90 },
    });
    expect(arc90.patterns[2]!.cutHoles).toHaveLength(0);
    expect(arc90.plyMetrics[2]!.rawLengthMm).toBeCloseTo(39.6, 6);
    expect(arc90.plyMetrics[2]!.rawWidthMm).toBeCloseTo(39.6, 6);
  });

  it('Mode 3 (drop-in-bag-liner): proves negative ease, core thickness, linear collar blend, gusset shrinkage & exact N_A === N_B parity', () => {
    const res = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      stitchPitchMm: 3.85,
      stitchEdgeMarginMm: 3.5,
      dropInLiner: {
        attachmentMode: 'floating-drop-in',
        gussetDepthMm: 80,
        widthEaseMm: 3.0,
        heightEaseMm: 4.0,
        topCollarBlendMm: 25.0,
      },
    });

    expect(res.title).toBe('Drop-In Bag Liner (floating-drop-in)');
    expect(res.diagnostics).toEqual([]);
    expect(Math.abs(res.dropInLiner!.linerWidthMm - 229.8)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(res.dropInLiner!.linerHeightMm - 172.4)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(res.dropInLiner!.gussetPerimeterReductionMm - Math.PI * 3.6)).toBeLessThanOrEqual(1e-9);

    // Verify 6-vertex collar polygon exact coordinates
    const linerPts = res.patterns[1]!.cutContour;
    expect(linerPts.length).toBe(6);
    expect(signedPolygonArea(linerPts)).toBeGreaterThan(0);
    const dx = (240 - 229.8) / 2;
    const collarY = 172.4 - 25.0;
    expect(linerPts.some((p) => Math.abs(p[0] - dx) <= 1e-9 && Math.abs(p[1] - collarY) <= 1e-9)).toBe(true);
    expect(linerPts.some((p) => Math.abs(p[0] - (240 - dx)) <= 1e-9 && Math.abs(p[1] - collarY) <= 1e-9)).toBe(true);
    expect(linerPts.some((p) => Math.abs(p[0] - 240) <= 1e-9 && Math.abs(p[1] - 172.4) <= 1e-9)).toBe(true);

    // Exact gusset length = 2*(180 - 3.5) + (240 - 7) - pi*3.6
    const expectedGussetLen = 2 * (180 - 3.5) + (240 - 7) - Math.PI * 3.6;
    expect(res.plyMetrics[2]!.rawLengthMm).toBeCloseTo(expectedGussetLen, 9);
    expect(res.plyMetrics[1]!.widthDeltaMm).toBeCloseTo(-7.6, 9);
    expect(res.plyMetrics[1]!.lengthDeltaMm).toBeCloseTo(-10.2, 9);
    expect(res.plyMetrics[2]!.widthDeltaMm).toBeCloseTo(-7.2, 9);
    expect(res.plyMetrics[2]!.lengthDeltaMm).toBeCloseTo(-Math.PI * 3.6, 9);
    expect(res.patterns[0]!.alignmentNotches.map((n) => n.id)).toEqual(['q-shell-0', 'q-shell-1', 'q-shell-2']);
    expect(res.patterns[2]!.alignmentNotches.map((n) => n.id)).toEqual(['q-gusset-0', 'q-gusset-1', 'q-gusset-2']);

    const parity = res.matingSeamParity!;
    expect(res.allMatingSeamsMatched).toBe(true);
    expect(parity.panelAHoles.length).toBe(parity.sharedIntervalCount + 1);
    expect(parity.panelBHoles.length).toBe(parity.panelAHoles.length);
    expect(parity.panelBSlantDeg).toBe(-parity.panelASlantDeg);

    // 3-ply stack with stiffener core verifies coreThicknessMm summation (t_wall = 2.4 + 1.0 + 1.2 = 4.6 mm)
    const withCore = buildDropInBagLinerPatterns({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      stack: {
        id: 'bag-3ply',
        name: '3-Ply Bag Stack',
        grainOrientation: '0/90',
        attachmentMode: 'floating-drop-in',
        plies: [
          { id: 'f', label: 'Shell', role: 'face', thicknessMm: 2.4, elasticModulusMpa: 60, isSplit: true, laserCutSafe: true },
          { id: 'c', label: 'Salpa Stiffener', role: 'core', thicknessMm: 1.0, elasticModulusMpa: 25, isSplit: true, laserCutSafe: true },
          { id: 'l', label: 'Liner', role: 'liner', thicknessMm: 1.2, elasticModulusMpa: 18, isSplit: true, laserCutSafe: true },
        ],
      },
      dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 80, topCollarBlendMm: 0 },
    });
    expect(withCore.dropInLiner!.totalWallThicknessMm).toBeCloseTo(4.6, 9);
    expect(withCore.patterns[1]!.cutContour.length).toBe(4);

    // Full-glue double-colle mode
    const gluedRes = buildDropInBagLinerPatterns({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      dropInLiner: { attachmentMode: 'full-glue-double-colle', gussetDepthMm: 80, topCollarBlendMm: 0 },
    });
    expect(gluedRes.dropInLiner!.gussetPerimeterReductionMm).toBe(0);
    expect(gluedRes.patterns[1]!.cutContour.length).toBe(4);
    expect(gluedRes.dropInLiner!.linerWidthMm).toBeGreaterThan(240);
  });

  it('Mode 4 (quilted-panel): proves (1 + k_quilt) oversize, diamond tracks, fiducials & >= 4.0 mm recessed Poron core', () => {
    const res = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 200,
      finishedWidthMm: 150,
      stitchPitchMm: 3.85,
      stitchEdgeMarginMm: 3.5,
      quilting: { cellWidthMm: 25, foamThicknessMm: 3.0, foamInsetMm: 4.0 },
    });

    expect(res.title).toBe('Quilted Leather Panel (25 mm Diamond)');
    expect(res.allMatingSeamsMatched).toBe(true);
    expect(res.diagnostics).toEqual([]);
    const kq = res.quiltingShrinkFactor!;
    expect(kq).toBeGreaterThan(0);
    const preBounds = polygonBounds(res.patterns[0]!.cutContour);
    expect(Math.abs(preBounds.width - 200 * (1 + kq))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(preBounds.height - 150 * (1 + kq))).toBeLessThanOrEqual(1e-9);
    expect(res.plyMetrics[0]!.lengthDeltaMm).toBeCloseTo(200 * kq, 9);
    expect(res.plyMetrics[0]!.widthDeltaMm).toBeCloseTo(150 * kq, 9);

    const postBounds = polygonBounds(res.patterns[1]!.cutContour);
    expect(Math.abs(postBounds.width - 200)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(postBounds.height - 150)).toBeLessThanOrEqual(1e-9);
    expect(res.patterns[1]!.stitchLines.length).toBeGreaterThan(2);
    expect(res.patterns[1]!.alignmentNotches.length).toBeGreaterThan(0);
    expect(res.patterns[1]!.alignmentNotches[0]!.id).toBe('fid-0');
    expect(res.plyMetrics[1]!.stitchHoleCount).toBeGreaterThan(50);

    const coreBounds = polygonBounds(res.patterns[2]!.cutContour);
    const expectedCoreInset = 3.5 + 4.0;
    expect(coreBounds.minX).toBeCloseTo(expectedCoreInset, 9);
    expect(coreBounds.minY).toBeCloseTo(expectedCoreInset, 9);
    expect(Math.abs(coreBounds.width - (200 - 2 * expectedCoreInset))).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(coreBounds.height - (150 - 2 * expectedCoreInset))).toBeLessThanOrEqual(1e-9);
    expect(res.patterns[2]!.leatherThicknessMm).toBe(3.0);
    expect(res.patterns[2]!.metadata).toEqual({ role: 'core', laserCutSafe: false, foamInsetFromStitchMm: 4.0 });
    expect(res.plyMetrics[2]!.cutProcessSafeForCo2Laser).toBe(false);
    expect(res.blockingIssues).toHaveLength(0);

    // Zero foam thickness falls back to core ply thickness & foamInsetMm < 4.0 emits warning + clamps
    const warnRes = buildQuiltedPanelPatterns({
      mode: 'quilted-panel',
      primaryLengthMm: 200,
      finishedWidthMm: 150,
      quilting: { cellWidthMm: 25, foamThicknessMm: 0, foamInsetMm: 1.5 },
    });
    expect(warnRes.patterns[2]!.leatherThicknessMm).toBe(3.0);
    expect(warnRes.blockingIssues).toEqual([
      {
        code: 'DFM-QUILT-FOAM-INSET',
        severity: 'warning',
        message: 'foamInsetMm (1.50 mm) < 4.0 mm; clamped to 4.0 mm.',
        suggestedFix: 'Keep foam recessed >= 4.0 mm inside stitch margin.',
        measuredValue: 1.5,
        thresholdValue: 4.0,
      },
    ]);
    expect(polygonBounds(warnRes.patterns[2]!.cutContour).width).toBeCloseTo(200 - 15, 9);
  });

  it('Mode 5 (mystery-braid-strap): proves 1.28x/1.18x blank, CW Ø1.5 mm relief holes, micro-slot slits & 0 dup segments', () => {
    const vegRes = buildSpecialtyLeatherConstruction({
      mode: 'mystery-braid-strap',
      primaryLengthMm: 300,
      finishedWidthMm: 30,
      mysteryBraid: { strandCount: 3, solidEndMm: 30, temper: 'veg-tan', reliefHoleDiameterMm: 1.5 },
    });
    expect(vegRes.title).toBe('3-Strand Mystery Braid (veg-tan)');
    expect(vegRes.allMatingSeamsMatched).toBe(true);
    expect(vegRes.diagnostics).toEqual([]);
    expect(vegRes.mysteryBraidLengthFactor).toBe(1.28);
    const blankPat = vegRes.patterns[0]!;
    expect(blankPat.id).toBe('specialty-mystery-braid-strap-blank');
    expect(blankPat.name).toBe('W&C Veg-Tan Braid Strap (3-Strand Mystery Braid, veg-tan)');
    expect(blankPat.metadata).toEqual({
      role: 'braid-blank',
      laserCutSafe: true,
      temper: 'veg-tan',
      strandCount: 3,
      slitCount: 2,
      reliefHoleCount: 4,
      reliefHoleDiameterMm: 1.5,
    });
    const bounds = polygonBounds(blankPat.cutContour);
    expect(Math.abs(bounds.width - 384)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bounds.height - 30)).toBeLessThanOrEqual(1e-9);
    expect(signedPolygonArea(blankPat.cutContour)).toBeGreaterThan(0);
    expect(blankPat.cutHoles).toHaveLength(4);
    for (const hole of blankPat.cutHoles) {
      expect(signedPolygonArea(hole)).toBeLessThan(0);
      const hb = polygonBounds(hole);
      expect(Math.abs(hb.width - 1.5)).toBeLessThanOrEqual(1e-9);
    }
    expect(blankPat.hardwareMarkers).toHaveLength(2);
    const hw0 = blankPat.hardwareMarkers[0]!;
    expect(hw0.id).toBe('slit-0');
    expect(hw0.label).toBe('Braid Internal Slit 1');
    expect(hw0.position[0]).toBeCloseTo(192, 9);
    expect(hw0.position[1]).toBeCloseTo(10, 9);
    expect(hw0.slotLengthMm).toBeCloseTo(384 - 60 - 1.6, 9);
    const slotB = polygonBounds(hw0.cutContours![0]!);
    expect(slotB.minX).toBeCloseTo(30.8, 9);
    expect(slotB.maxX).toBeCloseTo(353.2, 9);
    expect(slotB.height).toBeCloseTo(0.1, 9);
    expect(blankPat.foldCreases).toEqual([
      { id: 'solid-end-start', start: [30, 0], end: [30, 30], label: 'Solid End' },
      { id: 'solid-end-finish', start: [354, 0], end: [354, 30], label: 'Solid End' },
    ]);
    expect(vegRes.plyMetrics[0]!.lengthDeltaMm).toBeCloseTo(84, 9);
    expect(vegRes.plyMetrics[0]!.cutProcessSafeForCo2Laser).toBe(true);
    const allCutRings = [
      blankPat.cutContour,
      ...blankPat.cutHoles,
      ...blankPat.hardwareMarkers.flatMap((hw) => hw.cutContours ?? []),
    ];
    expect(countDuplicateCutSegments(allCutRings)).toBe(0);

    // Chrome-tan 5-strand -> 1.18x & flagged laser-unsafe
    const chromeRes = buildMysteryBraidPatterns({
      mode: 'mystery-braid-strap',
      primaryLengthMm: 300,
      finishedWidthMm: 45,
      mysteryBraid: { strandCount: 5, solidEndMm: 25, temper: 'chrome-tan' },
    });
    expect(chromeRes.mysteryBraidLengthFactor).toBe(1.18);
    expect(Math.abs(chromeRes.plyMetrics[0]!.rawLengthMm - 354)).toBeLessThanOrEqual(1e-9);
    expect(chromeRes.patterns[0]!.cutHoles).toHaveLength(8);
    expect(chromeRes.patterns[0]!.hardwareMarkers).toHaveLength(4);
    expect(chromeRes.plyMetrics[0]!.cutProcessSafeForCo2Laser).toBe(false);

    // 7-strand veg-tan defaults check
    const sevenRes = buildMysteryBraidPatterns({
      mode: 'mystery-braid-strap',
      primaryLengthMm: 300,
      finishedWidthMm: 70,
      mysteryBraid: { strandCount: 7, temper: 'veg-tan' },
    });
    expect(sevenRes.patterns[0]!.cutHoles).toHaveLength(12);
    expect(sevenRes.patterns[0]!.hardwareMarkers).toHaveLength(6);
  });

  it('Trap L2: enforces Faraday >= 8.0 mm continuous card-shadow & waterproof zero-stitch-penetration with exact boundaries & negative controls', () => {
    // Valid Faraday shield at exact 8.0 mm boundary + auto-computed margin when omitted
    const exactBoundaryRfid = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 85.6 + 16.0,
      finishedWidthMm: 53.98 + 16.0,
      rfidShielding: { enabled: true },
    });
    expect(exactBoundaryRfid.blockingIssues).toHaveLength(0);
    const exactShield = exactBoundaryRfid.patterns.find((p) => p.id.endsWith('-rfid-shield'))!;
    expect(exactShield.id).toBe('specialty-quilted-panel-rfid-shield');
    expect(exactShield.name).toBe('Cryptalloy Faraday RFID Shield (Continuous)');
    expect(exactShield.metadata?.['role']).toBe('core');
    expect(exactShield.metadata?.['laserCutSafe']).toBe(false);
    expect(exactShield.metadata?.['materialName']).toBe('Cryptalloy Faraday Foil');
    expect(exactShield.metadata?.['rfidMarginPastCardMm']).toBeCloseTo(8.0, 12);
    const exactB = polygonBounds(exactShield.cutContour);
    expect(exactB.width).toBeCloseTo(101.6, 9);
    expect(exactB.height).toBeCloseTo(69.98, 9);
    expect(exactBoundaryRfid.plyMetrics[exactBoundaryRfid.plyMetrics.length - 1]!.widthDeltaMm).toBeCloseTo(16.0, 9);
    expect(exactBoundaryRfid.plyMetrics[exactBoundaryRfid.plyMetrics.length - 1]!.lengthDeltaMm).toBeCloseTo(16.0, 9);

    // Auto-computed margin fails when panel height margin < 8.0 mm
    const autoMarginFail = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 120,
      finishedWidthMm: 65, // (65 - 53.98)/2 = 5.51 mm < 8.0 mm
      rfidShielding: { enabled: true },
    });
    expect(autoMarginFail.blockingIssues[0]!.code).toBe('DFM-RFID-GAP');
    expect(autoMarginFail.blockingIssues[0]!.measuredValue).toBeCloseTo(5.51, 6);
    expect(autoMarginFail.blockingIssues[0]!.thresholdValue).toBe(8.0);
    expect(autoMarginFail.blockingIssues[0]!.suggestedFix.length).toBeGreaterThan(10);

    // Negative control 1: explicit Faraday margin < 8.0 mm -> DFM-RFID-GAP error, no shield emitted
    const gapMargin = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 220,
      finishedWidthMm: 100,
      rfidShielding: { enabled: true, shieldMarginMm: 6.5, continuousAcrossSpine: true },
    });
    expect(gapMargin.blockingIssues.some((i) => i.code === 'DFM-RFID-GAP' && i.severity === 'error' && i.message.includes('DFM-L07'))).toBe(true);
    expect(gapMargin.patterns.find((p) => p.id.endsWith('-rfid-shield'))).toBeUndefined();

    // Negative control 2: Split across spine -> DFM-RFID-GAP error, no shield emitted
    const spineGap = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 220,
      finishedWidthMm: 100,
      rfidShielding: { enabled: true, shieldMarginMm: 10.0, continuousAcrossSpine: false },
    });
    expect(spineGap.blockingIssues.some((i) => i.code === 'DFM-RFID-GAP' && i.measuredValue === 0)).toBe(true);
    expect(spineGap.patterns.find((p) => p.id.endsWith('-rfid-shield'))).toBeUndefined();

    // Explicit opt-out tap-to-pay slot (`rfidShielded: false`) -> 0 errors, diagnostic logged
    const optOut = buildSpecialtyLeatherConstruction({
      mode: 'quilted-panel',
      primaryLengthMm: 220,
      finishedWidthMm: 100,
      rfidShielding: { enabled: true, rfidShielded: false },
    });
    expect(optOut.blockingIssues).toHaveLength(0);
    expect(optOut.diagnostics[0]).toContain('rfidShielded=false');
    expect(optOut.patterns.find((p) => p.id.endsWith('-rfid-shield'))).toBeUndefined();

    // Valid waterproof ePTFE Gore-Tex drop-in liner at exact 18.0 mm seam tape floor
    const wpPass = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 80 },
      waterproofMembrane: { enabled: true, materialName: 'ePTFE Gore-Tex', seamTapeAllowanceMm: 18, stitchBelowWaterline: false },
    });
    expect(wpPass.blockingIssues).toHaveLength(0);
    expect(wpPass.patterns[1]!.name).toBe('Chevre Drop-In Liner (ePTFE Gore-Tex)');
    expect(wpPass.patterns[1]!.stitchLines).toHaveLength(0);
    expect(wpPass.patterns[1]!.foldCreases).toEqual([
      { id: 'seam-tape', start: [18, 18], end: [222, 18], label: 'Seam Tape (18.0 mm)' },
    ]);
    expect(wpPass.patterns[1]!.metadata).toEqual({
      role: 'liner',
      laserCutSafe: false,
      materialName: 'ePTFE Gore-Tex',
      waterproofNoStitchBelowWaterline: true,
    });
    expect(wpPass.plyMetrics[1]!.cutProcessSafeForCo2Laser).toBe(false);

    // Negative control 3: stitchBelowWaterline: true -> DFM-WATERPROOF-STITCH-LEAK error
    const wpLeak = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      waterproofMembrane: { enabled: true, materialName: 'ePTFE Gore-Tex', seamTapeAllowanceMm: 20, stitchBelowWaterline: true },
    });
    expect(wpLeak.blockingIssues[0]).toMatchObject({
      code: 'DFM-WATERPROOF-STITCH-LEAK',
      severity: 'error',
      measuredValue: 1,
      thresholdValue: 0,
    });

    // Negative control 4: seamTapeAllowanceMm < 18 -> DFM-WATERPROOF-STITCH-LEAK error
    const wpThinTape = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      waterproofMembrane: { enabled: true, materialName: 'TPU Membrane', seamTapeAllowanceMm: 12, stitchBelowWaterline: false },
    });
    expect(wpThinTape.blockingIssues[0]).toMatchObject({
      code: 'DFM-WATERPROOF-STITCH-LEAK',
      severity: 'error',
      measuredValue: 12,
      thresholdValue: 18,
    });
  });

  it('Trap L3 & L4: enforces Cobra Class 4 <= 22.2 mm stack guard, non-DFM-L11 diagnostics & 316L wire R_min >= 3d closure', () => {
    const heavyPlies: readonly LayerPlyV2[] = [
      { id: 'f', label: 'Heavy Harness Face', role: 'face', thicknessMm: 11.0, elasticModulusMpa: 60, isSplit: false, laserCutSafe: true, requiresDryFilmOrBacking: true },
      { id: 'l', label: 'Heavy Harness Liner', role: 'liner', thicknessMm: 11.0, elasticModulusMpa: 55, isSplit: false, laserCutSafe: true },
    ];
    const heavyStack: LeatherLayerStackV2 = {
      id: 'heavy',
      name: 'Over-22.2mm Harness Stack',
      plies: heavyPlies,
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
    };
    const overCobra = buildSpecialtyLeatherConstruction({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 220,
      finishedWidthMm: 38,
      stack: heavyStack,
      curvedMandrel: { innerMandrelRadiusMm: 50, bendAngleDeg: 90 },
    });
    expect(overCobra.blockingIssues[0]).toMatchObject({
      code: 'DFM-L11',
      severity: 'error',
      thresholdValue: 22.2,
    });
    expect(overCobra.blockingIssues[0]!.measuredValue).toBeGreaterThan(22.2);
    // Non-DFM-L11 DFM warning (`DFM-L10`) forwarded into diagnostics
    expect(overCobra.diagnostics.some((d) => d.startsWith('DFM-L10:'))).toBe(true);

    // Trap L4 negative control: 316L wire R_min = 2.5d < 3d -> DFM-WIRE-KINK
    const kinkFail = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      metallicLace: { material: '316L-stainless-wire', wireDiameterMm: 1.0, minBendRadiusMm: 2.5, arcSweepDeg: 180, runLengthMm: 120 },
    });
    expect(kinkFail.blockingIssues[0]).toMatchObject({
      code: 'DFM-WIRE-KINK',
      severity: 'error',
      measuredValue: 2.5,
      thresholdValue: 3.0,
    });

    // Trap L4 exact boundary: R_min === 3d passes + default arcSweepDeg=180 / runLengthMm=primaryLengthMm
    const exactBoundaryWire = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      metallicLace: { material: 'cantle-wire', wireDiameterMm: 1.0, minBendRadiusMm: 3.0 },
    });
    expect(exactBoundaryWire.blockingIssues).toHaveLength(0);
    expect(exactBoundaryWire.metallicLaceLengthMm).toBeCloseTo(120 + Math.PI * 3.5, 9);
    expect(exactBoundaryWire.diagnostics[0]).toContain('cantle-wire');
    expect(exactBoundaryWire.diagnostics[0]).toContain((120 + Math.PI * 3.5).toFixed(3));
  });

  it('throws LeatherPatternError(INVALID_TEMPLATE_PARAMS) with clear messages on all invalid/impossible inputs', () => {
    const expectInvalid = (fn: () => unknown): void => {
      try {
        fn();
        expect.unreachable('Expected LeatherPatternError');
      } catch (err) {
        expect(err).toBeInstanceOf(LeatherPatternError);
        expect((err as LeatherPatternError).code).toBe('INVALID_TEMPLATE_PARAMS');
        expect((err as LeatherPatternError).message.length).toBeGreaterThan(5);
      }
    };

    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 0, finishedWidthMm: 20 }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: Number.NaN, finishedWidthMm: 20 }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: -5 }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 7, stitchEdgeMarginMm: 3.5 }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, stitchPitchMm: 0 }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, bombe: { profile: 'trapezoidal', crownHeightMm: -1, coreWidthMm: 10 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, bombe: { profile: 'trapezoidal', crownHeightMm: 2, coreWidthMm: 20 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, bombe: { profile: 'trapezoidal', crownHeightMm: 2, coreWidthMm: 10, lugClearanceMm: 54 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, bombe: { profile: 'trapezoidal', crownHeightMm: 2, coreWidthMm: 10, shoulderRunMm: 6 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, bombe: { profile: 'circular-dome', crownHeightMm: 7, coreWidthMm: 12 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'curved-mandrel-strap', primaryLengthMm: 120, finishedWidthMm: 20, curvedMandrel: { innerMandrelRadiusMm: 20, bendAngleDeg: 0 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'curved-mandrel-strap', primaryLengthMm: 120, finishedWidthMm: 20, curvedMandrel: { innerMandrelRadiusMm: 20, bendAngleDeg: 361 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'curved-mandrel-strap', primaryLengthMm: 10, finishedWidthMm: 20, curvedMandrel: { innerMandrelRadiusMm: 20, bendAngleDeg: 360 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'drop-in-bag-liner', primaryLengthMm: 240, finishedWidthMm: 180, dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 80, topCollarBlendMm: 180 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'drop-in-bag-liner', primaryLengthMm: 8, finishedWidthMm: 8, stitchEdgeMarginMm: 1, dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 5, topCollarBlendMm: 1 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'drop-in-bag-liner', primaryLengthMm: 100, finishedWidthMm: 100, dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 40, topCollarBlendMm: 95 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'quilted-panel', primaryLengthMm: 15, finishedWidthMm: 100, stitchEdgeMarginMm: 3.5, quilting: { cellWidthMm: 10, foamThicknessMm: 2 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'quilted-panel', primaryLengthMm: 100, finishedWidthMm: 15, stitchEdgeMarginMm: 3.5, quilting: { cellWidthMm: 10, foamThicknessMm: 2 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'quilted-panel', primaryLengthMm: 100, finishedWidthMm: 100, quilting: { cellWidthMm: 0, foamThicknessMm: 2 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'quilted-panel', primaryLengthMm: 100, finishedWidthMm: 100, quilting: { cellWidthMm: 20, angleDeg: Number.NaN, foamThicknessMm: 2 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'mystery-braid-strap', primaryLengthMm: 300, finishedWidthMm: 30, mysteryBraid: { strandCount: 4 as 3, temper: 'veg-tan' } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'mystery-braid-strap', primaryLengthMm: 300, finishedWidthMm: 30, mysteryBraid: { strandCount: 1 as 3, temper: 'veg-tan' } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'mystery-braid-strap', primaryLengthMm: 300, finishedWidthMm: 30, mysteryBraid: { strandCount: 3.5 as 3, temper: 'veg-tan' } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'mystery-braid-strap', primaryLengthMm: 300, finishedWidthMm: 30, mysteryBraid: { strandCount: 3, temper: 'veg-tan', reliefHoleDiameterMm: 10 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'mystery-braid-strap', primaryLengthMm: 20, finishedWidthMm: 30, mysteryBraid: { strandCount: 3, solidEndMm: 30, temper: 'veg-tan' } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, metallicLace: { material: '316L-stainless-wire', wireDiameterMm: 0, minBendRadiusMm: 3 } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'bombe-strap', primaryLengthMm: 120, finishedWidthMm: 20, stack: { id: 'e', name: 'empty', plies: [], grainOrientation: '0/0', attachmentMode: 'full-glue' } }));
    expectInvalid(() => buildSpecialtyLeatherConstruction({ mode: 'invalid-mode' as SpecialtyLeatherConstructionMode, primaryLengthMm: 120, finishedWidthMm: 20 }));
  });
});
