import { describe, expect, it } from 'vitest';
import { DEFAULT_LASER_BED_MM, signedPolygonArea } from '@sjcad/interchange';
import { computeStackThicknessBand } from '../../src/hide-library.js';
import type { Point2D } from '../../src/stitch-line.js';
import {
  buildBeltPattern,
  buildBeltTiledExport,
  buildLaminatedPatternStack,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  createHardwareMarkerFromPreset,
  EU_BELT_SIZES_CM,
  evaluateSkivingZone,
  HARDWARE_PRESET_SPECS,
  ISO_ID1_CARD_MM,
  LeatherPatternError,
  leatherPatternToExport2DDocument,
  OWNER_BELT_WIDTHS_MM,
  STANDARD_SPRING_BAR_DIAMETER_MM,
  US_BANKNOTE_MM,
  US_BELT_SIZES_IN,
  type BeltHoleShape,
  type BeltKeeperLayout,
  type BeltTipShape,
  type HardwarePresetKind,
  type SkivingProfileKind,
} from '../../src/patterns/index.js';

describe('@sjcad/leather skiving, hardware, laminates, and parametric product templates (OR-06, OR-09, OR-10, OR-12)', () => {
  it('OR-06 evaluates all skiving profiles, all 11 hardware presets, and laminated multi-layer + steel-core stacks', () => {
    const panel: readonly Point2D[] = [
      [0, 0],
      [200, 0],
      [200, 38.1],
      [0, 38.1],
    ];

    // All 4 skiving profiles
    const skiveProfiles: readonly SkivingProfileKind[] = [
      'feathered-zero',
      'linear-bevel',
      'step-lap',
      'folded-edge',
    ];
    for (const profile of skiveProfiles) {
      const skive = evaluateSkivingZone(panel, {
        id: `skive-${profile}`,
        edgeIds: ['edge-0'],
        widthMm: 8.0,
        nominalThicknessMm: 2.0,
        targetEdgeThicknessMm: profile === 'feathered-zero' ? 0 : 0.6,
        profile,
        side: 'flesh',
      });
      expect(skive.zonePolygons).toBeDefined();
      expect(skive.zonePolygons!.length).toBeGreaterThan(0);
      expect(signedPolygonArea(skive.zonePolygons![0]!)).toBeCloseTo(200 * 8, 1);
      if (profile === 'folded-edge') {
        expect(skive.creaseSegments).toHaveLength(1);
      }
    }

    // All 11 hardware presets
    const presets = Object.keys(HARDWARE_PRESET_SPECS) as HardwarePresetKind[];
    expect(presets).toHaveLength(11);
    for (const preset of presets) {
      const hw = createHardwareMarkerFromPreset({
        id: `hw-${preset}`,
        preset,
        position: [100, 19],
        rotationDeg: 15,
      });
      expect(hw.cutContours).toBeDefined();
      expect(hw.cutContours!.length).toBeGreaterThanOrEqual(preset === 'snap-magnetic' ? 2 : 1);
      for (const ring of hw.cutContours!) {
        expect(signedPolygonArea(ring)).toBeLessThan(0); // CW cut hole
      }
      if (hw.capOuterDiameterMm !== undefined) {
        expect(hw.clearanceContours).toHaveLength(1);
        expect(signedPolygonArea(hw.clearanceContours![0]!)).toBeGreaterThan(0); // CCW clearance mark
      }
    }

    // Laminated tri-layer belt stack: 7 oz face + 0.6 mm spring-steel core + 7 oz cross-grain liner
    const stack = buildLaminatedPatternStack({
      baseId: 'gun-belt-lam',
      baseName: 'Steel-Core Gun Belt',
      netContour: panel,
      stitchEdgeMarginMm: 4.25,
      face: {
        label: 'W&C 7 oz Bridle Face',
        nominalOz: 7,
        isSplit: true,
        hideMaterialId: 'wickett-and-craig-veg-tan-bridle',
        grainDirectionRad: 0,
        roughCutAllowanceMm: 2.0,
      },
      core: {
        label: '301 Spring-Steel Core',
        material: 'spring-steel',
        thicknessMm: 0.6,
        toleranceMm: 0.05,
        minCoreStitchClearanceMm: 1.5,
      },
      liner: {
        label: 'Horween 7 oz Cross-Grain Liner',
        nominalOz: 7,
        isSplit: true,
        hideMaterialId: 'horween-veg-retan-full-grain',
        grainDirectionRad: Math.PI / 2,
        roughCutAllowanceMm: 2.0,
      },
    });

    expect(stack.layers).toHaveLength(3);
    expect(stack.coreStitchClearanceMm).toBeCloseTo(1.5, 9);
    const faceLayer = stack.layers.find((l) => l.role === 'face')!;
    const coreLayer = stack.layers.find((l) => l.role === 'core')!;
    const linerLayer = stack.layers.find((l) => l.role === 'liner')!;

    expect(signedPolygonArea(faceLayer.pattern.cutContour)).toBeGreaterThan(signedPolygonArea(panel));
    expect(signedPolygonArea(coreLayer.pattern.cutContour)).toBeLessThan(signedPolygonArea(panel));
    expect(linerLayer.pattern.grainDirectionRad).toBeCloseTo(Math.PI / 2, 9);

    // Matches hide-library computeStackThicknessBand identically
    const expectedBand = computeStackThicknessBand([
      { label: 'face', nominalOz: 7, isSplit: true },
      { label: 'core', nominalOz: 1, isSplit: true, nonLeatherCoreThicknessMm: 0.6, coreToleranceMm: 0.05 },
      { label: 'liner', nominalOz: 7, isSplit: true },
    ]);
    expect(stack.thicknessBand.nominalMm).toBeCloseTo(expectedBand.nominalMm, 9);
    expect(stack.thicknessBand.worstCaseMaxMm).toBeCloseTo(expectedBand.worstCaseMaxMm, 9);

    // Diagnostic trap: steel core inset violating stitch-line clearance throws CORE_STITCH_CLEARANCE_VIOLATION
    try {
      buildLaminatedPatternStack({
        baseId: 'bad-core',
        baseName: 'Bad Core',
        netContour: panel,
        stitchEdgeMarginMm: 4.5,
        face: { label: 'Face', nominalOz: 7, isSplit: true },
        core: {
          label: 'Too-Wide Steel Core',
          material: 'spring-steel',
          thicknessMm: 0.6,
          insetFromEdgeMm: 4.0, // inside/outside stitch line -> needle strike hazard!
          minCoreStitchClearanceMm: 1.5,
        },
      });
      expect.unreachable('Expected CORE_STITCH_CLEARANCE_VIOLATION');
    } catch (err) {
      expect(err).toBeInstanceOf(LeatherPatternError);
      expect((err as LeatherPatternError).code).toBe('CORE_STITCH_CLEARANCE_VIOLATION');
    }
  });

  it('OR-09 drives all owner belt widths, full US 26–60 & EU 70–130 size runs, dual presets, 3 hole shapes, 3+custom tips, and 3+custom keepers', () => {
    // Verify all 18 US sizes (26–60 in) match REFERENCE-SPECS.md §1.2 exact table (L = F + S + T)
    for (const sizeIn of US_BELT_SIZES_IN) {
      const belt = buildBeltPattern({
        sizeSystem: 'US',
        sizeValue: sizeIn,
        widthMm: 38.1,
        stylePreset: 'dress',
      });
      const expectedS = sizeIn * 25.4;
      const expectedL = 50.8 + expectedS + 139.7;
      expect(belt.sizeMmS).toBeCloseTo(expectedS, 9);
      expect(belt.cutLengthMmL).toBeCloseTo(expectedL, 9);
      expect(belt.adjustmentSpanMmA).toBeCloseTo(101.6, 9);
      expect(belt.holeCount).toBe(5);
    }

    // Spot-check table endpoints: US 26 -> 850.9 mm, US 60 -> 1714.5 mm
    expect(
      buildBeltPattern({ sizeSystem: 'US', sizeValue: 26, widthMm: 38.1, stylePreset: 'dress' })
        .cutLengthMmL,
    ).toBeCloseTo(850.9, 6);
    expect(
      buildBeltPattern({ sizeSystem: 'US', sizeValue: 60, widthMm: 38.1, stylePreset: 'heavy-gun' })
        .cutLengthMmL,
    ).toBeCloseTo(1714.5, 6);

    // Verify all 13 EU sizes (70–130 cm) match REFERENCE-SPECS.md §1.2 exact table
    for (const sizeCm of EU_BELT_SIZES_CM) {
      const belt = buildBeltPattern({
        sizeSystem: 'EU',
        sizeValue: sizeCm,
        widthMm: 35.0,
        stylePreset: 'dress',
      });
      expect(belt.sizeMmS).toBeCloseTo(sizeCm * 10, 9);
      expect(belt.cutLengthMmL).toBeCloseTo(50 + sizeCm * 10 + 150, 9);
      expect(belt.adjustmentSpanMmA).toBeCloseTo(100.0, 9);
    }

    // All 6 owner widths + heavy-gun 7 holes @ 19.05 mm (A = 114.3 mm)
    for (const widthMm of OWNER_BELT_WIDTHS_MM) {
      const heavy = buildBeltPattern({
        sizeSystem: 'US',
        sizeValue: 36,
        widthMm,
        stylePreset: 'heavy-gun',
      });
      expect(heavy.holeCount).toBe(7);
      expect(heavy.holePitchMm).toBeCloseTo(19.05, 9);
      expect(heavy.adjustmentSpanMmA).toBeCloseTo(114.3, 9);
      expect(heavy.stitchLine.holeCount).toBeGreaterThan(100);
    }

    // All 3 hole shapes, all 3+custom tip shapes, all 3+custom keeper layouts
    const holeShapes: readonly BeltHoleShape[] = ['oval-teardrop', 'round-3-16', 'round-5-32'];
    const tipShapes: readonly BeltTipShape[] = ['english-point', 'round', 'trapezoid', 'custom'];
    const keeperLayouts: readonly BeltKeeperLayout[] = [
      'fixed-stitched',
      'fixed-between-fasteners',
      'floating-only',
      'custom',
    ];

    for (const holeShape of holeShapes) {
      for (const tipShape of tipShapes) {
        const b = buildBeltPattern({
          sizeSystem: 'US',
          sizeValue: 34,
          widthMm: 38.1,
          stylePreset: 'dress',
          holeShape,
          tipShape,
          ...(tipShape === 'custom'
            ? {
                customTipProfile: (w, len) => [
                  [0, -w * 0.5],
                  [len * 0.6, -w * 0.35],
                  [len, 0],
                  [len * 0.6, w * 0.35],
                  [0, w * 0.5],
                ],
              }
            : {}),
        });
        expect(signedPolygonArea(b.primaryPattern.cutContour)).toBeGreaterThan(0);
      }
    }

    for (const keeperLayout of keeperLayouts) {
      const b = buildBeltPattern({
        sizeSystem: 'US',
        sizeValue: 38,
        widthMm: 38.1,
        stylePreset: 'heavy-gun',
        keeperLayout,
        ...(keeperLayout === 'custom' ? { customKeeperOffsetMm: 22.0 } : {}),
        laminate: {
          face: { label: 'Face 8oz', nominalOz: 8, isSplit: true },
          liner: { label: 'Liner 6oz', nominalOz: 6, isSplit: true },
          core: { label: 'Stainless Core', material: 'stainless-steel', thicknessMm: 0.5 },
        },
      });
      expect(b.laminateStack).toBeDefined();
      expect(b.patterns).toHaveLength(4); // face, core, liner, keeper
      if (keeperLayout === 'floating-only') {
        expect(b.keeperCenterXMm).toBeNull();
      } else {
        expect(b.keeperCenterXMm).not.toBeNull();
      }
    }
  });

  it('OR-10 tiles size-60 belt (1714.5 mm) over 1016 x 610 mm Trotec Speedy 400 bed with shared registration marks', () => {
    const res = buildBeltTiledExport({
      sizeSystem: 'US',
      sizeValue: 60,
      widthMm: 38.1,
      stylePreset: 'heavy-gun',
      tipShape: 'english-point',
    });

    expect(res.belt.cutLengthMmL).toBeCloseTo(1714.5, 6);
    expect(res.tiled.bedWidthMm).toBe(DEFAULT_LASER_BED_MM.widthMm);
    expect(res.tiled.bedHeightMm).toBe(DEFAULT_LASER_BED_MM.heightMm);
    expect(res.tiled.exceededBed).toBe(true);
    expect(res.tiled.totalCols).toBe(2);
    expect(res.tiled.totalRows).toBe(1);
    expect(res.tiled.tiles).toHaveLength(2);

    // Adjacent tiles MUST share identical global overlap registration points
    const t0 = res.tiled.tiles[0]!;
    const t1 = res.tiled.tiles[1]!;
    expect(t0.registrationPointsGlobalMm.length).toBeGreaterThanOrEqual(2);
    expect(t1.registrationPointsGlobalMm.length).toBeGreaterThanOrEqual(2);
    expect(t0.registrationPointsGlobalMm[0]![0]).toBeCloseTo(t1.registrationPointsGlobalMm[0]![0], 6);
    expect(t0.registrationPointsGlobalMm[0]![1]).toBeCloseTo(t1.registrationPointsGlobalMm[0]![1], 6);
    expect(t0.svg.content).toContain('<svg');
    expect(t1.dxf.content).toContain('EOF');
  });

  it('OR-12 builds all 3 wallet styles with ISO ID-1/US banknote clearance and 1:1 paired stitch counts', () => {
    const bifold = buildWalletPatterns({ style: 'bifold-turned' });
    expect(bifold.allMatingStitchCountsMatched).toBe(true);
    expect(bifold.turnedEdgeAllowanceMm).toBeGreaterThanOrEqual(5);
    expect(bifold.turnedEdgeAllowanceMm).toBeLessThanOrEqual(6);
    expect(bifold.cardSlotWidthMm).toBeGreaterThanOrEqual(98);
    expect(bifold.cardSlotWidthMm).toBeLessThanOrEqual(102);
    expect(bifold.outerWidthMm).toBeGreaterThan(US_BANKNOTE_MM.width + 20);
    expect(bifold.panels.length).toBeGreaterThanOrEqual(8); // outer + liner + 2 bases + 6 T-slots
    // Outer shell has folded-edge skiving & spine crease
    expect(bifold.panels[0]!.skivingZones).toHaveLength(1);
    expect(bifold.panels[0]!.foldCreases).toHaveLength(1);

    const slim = buildWalletPatterns({ style: 'slim-raw-edge' });
    expect(slim.allMatingStitchCountsMatched).toBe(true);
    expect(slim.turnedEdgeAllowanceMm).toBe(0);
    expect(slim.outerWidthMm).toBeGreaterThanOrEqual(92);
    expect(slim.outerWidthMm).toBeLessThanOrEqual(95);
    expect(slim.panels[0]!.skivingZones).toHaveLength(0);

    const custom = buildWalletPatterns({
      style: 'custom',
      outerWidthMm: 220,
      outerHeightMm: 92,
      cardSlotWidthMm: 101,
      tSlotRevealMm: 48,
      cardSlotsPerSide: 2,
      seamAllowanceMm: 3.5,
      turnedEdgeAllowanceMm: 5.0,
    });
    expect(custom.allMatingStitchCountsMatched).toBe(true);
    expect(custom.pairedSeamChecks.length).toBeGreaterThan(0);

    // Reject wallet narrower than ISO ID-1 card + margins
    expect(() =>
      buildWalletPatterns({
        style: 'custom',
        cardSlotWidthMm: ISO_ID1_CARD_MM.width, // leaves zero seam margin!
        seamAllowanceMm: 3.5,
      }),
    ).toThrow(LeatherPatternError);
  });

  it('OR-12 builds dress-standard and heavy-tool watch straps with lug spring-bar skiving, buckle tang slot, and Export2DDocument layers', () => {
    const dressFlat = buildWatchStrapPatterns({
      style: 'dress-standard',
      lugWidthMm: 20,
      buckleWidthMm: 16,
      paddingMode: 'flat',
      holeShape: 'oval-2x3mm',
    });
    expect(dressFlat.patterns).toHaveLength(4);
    expect(dressFlat.holePositionsFromLugFoldMm).toHaveLength(6);
    expect(dressFlat.tailPattern.skivingZones).toHaveLength(1);
    expect(dressFlat.bucklePattern.skivingZones).toHaveLength(2);
    expect(dressFlat.bucklePattern.hardwareMarkers[0]!.preset).toBe('buckle-prong-slot');
    expect(dressFlat.lugFoldAllowanceMm).toBeGreaterThan(STANDARD_SPRING_BAR_DIAMETER_MM * Math.PI);

    const dressPadded = buildWatchStrapPatterns({
      style: 'dress-standard',
      lugWidthMm: 20,
      buckleWidthMm: 18,
      paddingMode: 'padded',
      holeCount: 7,
    });
    expect(dressPadded.lugThicknessMm).toBeGreaterThanOrEqual(4.0);
    expect(dressPadded.tipThicknessMm).toBeLessThanOrEqual(2.5);

    const heavyTool = buildWatchStrapPatterns({
      style: 'heavy-tool',
      lugWidthMm: 22,
      buckleWidthMm: 20,
      paddingMode: 'padded',
      holeShape: 'round-2mm',
    });
    expect(heavyTool.lugThicknessMm).toBe(5.0);
    expect(heavyTool.holePositionsFromLugFoldMm).toHaveLength(7);

    // Verify full Export2DDocument semantic layer routing across cut, stitch, score, crease
    const doc = leatherPatternToExport2DDocument(dressFlat.patterns, {
      name: 'dress-watch-strap-20-16',
    });
    const ops = new Set(doc.layers.map((l) => l.operation));
    expect(ops.has('cut')).toBe(true);
    expect(ops.has('stitch')).toBe(true);
    expect(ops.has('score')).toBe(true);
    expect(ops.has('crease')).toBe(true);
  });
});
