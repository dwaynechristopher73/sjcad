import { describe, expect, it } from 'vitest';
import {
  LACE_CATALOG,
  NEEDLE_POINT_CATALOG,
  THREAD_CATALOG,
  convertThreadSize,
  estimateThreadConsumption,
  getLaceSpec,
  getThreadSpec,
  hydrateStitchingCatalog,
  isMetallicLace,
  listLaceSpecs,
  listThreadSpecs,
  recommendCobraClass4Setup,
  type NeedlePointCode,
  type ThreadFiberClass,
} from '../../src/stitching/catalog.js';

describe('stitching/catalog — Thread, Lace, Needle & Cobra Class 4 Catalogs', () => {
  it('covers all 16 ThreadFiberClass values and premier real-world leathercraft brands', () => {
    const allFibers: readonly ThreadFiberClass[] = [
      'linen',
      'cotton',
      'silk',
      'hemp',
      'sinew-natural',
      'sinew-artificial',
      'polyester-bonded',
      'polyester-braided-flat',
      'polyester-twisted-waxed',
      'nylon-66-bonded',
      'ptfe-eptfe',
      'para-aramid-kevlar',
      'meta-aramid-nomex',
      'uhmwpe-dyneema',
      'stainless-conductive',
      'metallic-lurex',
    ];
    const catalogFibers = new Set(listThreadSpecs().map((t) => t.fiber));
    for (const fiber of allFibers) {
      expect(catalogFibers.has(fiber)).toBe(true);
    }

    const requiredIds = [
      'fac-332',
      'fac-432',
      'fac-532',
      'fac-632',
      'ritza-25-0.6',
      'ritza-25-0.8',
      'ritza-25-1.0',
      'vinymo-mbt-5',
      'vinymo-mbt-8',
      'meisi-m40',
      'meisi-m50',
      'ae-nylon-69',
      'ae-nylon-138',
      'ae-nylon-207',
      'ae-nylon-277',
      'ae-nylon-346',
      'ae-poly-69',
      'ae-poly-138',
      'ae-poly-207',
      'ae-poly-277',
      'ae-poly-346',
      'gore-tenara-eptfe',
      'kevlar-138',
      'nomex-138',
      'dyneema-uhmwpe-138',
      'cotton-glazed-138',
      'silk-buttonhole-30',
      'stainless-conductive-316l',
    ];
    for (const id of requiredIds) {
      const spec = getThreadSpec(id);
      expect(spec).toBeDefined();
      expect(Object.isFrozen(spec)).toBe(true);
    }

    expect(Object.isFrozen(THREAD_CATALOG)).toBe(true);
    expect(getThreadSpec('fac-532')?.diameterRelaxedMm).toBe(0.57);
    expect(getThreadSpec('ritza-25-0.8')?.aspectRatioWH).toBe(1.8);
    expect(getThreadSpec('ritza-25-0.8')?.twist).toBe('braided-zero-twist');
    expect(getThreadSpec('gore-tenara-eptfe')?.heatSealable).toBe(false);
    expect(getThreadSpec('dyneema-uhmwpe-138')?.meltOrCharTempC).toBeLessThanOrEqual(145);
    expect(getThreadSpec('kevlar-138')?.loopEfficiency).toBeCloseTo(0.45, 2);
  });

  it('converts accurately across all 7 global thread sizing systems plus direct diameter', () => {
    // Tex 270 <-> #277 <-> 2430 denier <-> 2700 dtex <-> Tkt ~11.11 (std 10) <-> ~0.600 mm
    const fromTex = convertThreadSize({ system: 'tex', value: 270 });
    expect(fromTex.tex).toBe(270);
    expect(fromTex.dtex).toBe(2700);
    expect(fromTex.denier).toBe(2430);
    expect(fromTex.usCommercialSize).toBe(277);
    expect(fromTex.usGovSize).toBe('4-cord');
    expect(fromTex.ticketExact).toBeCloseTo(3000 / 270, 6);
    expect(fromTex.ticketStandard).toBe(10);
    expect(fromTex.effectiveDiameterMm).toBeCloseTo(0.0365 * Math.sqrt(270), 6);
    expect(fromTex.compressedDiameterMm).toBeCloseTo(0.85 * fromTex.effectiveDiameterMm, 6);

    // Round-trips from dtex, denier, US commercial, ticket, French cable, Japanese Bante, Linen Lea, diameter
    expect(convertThreadSize({ system: 'dtex', value: 1350 }).usCommercialSize).toBe(138);
    expect(convertThreadSize({ system: 'denier', value: 1890 }).tex).toBe(210);
    expect(convertThreadSize({ system: 'us-commercial', value: 346 }).tex).toBe(350);
    expect(convertThreadSize({ system: 'ticket', value: 20 }).tex).toBe(150);
    expect(convertThreadSize({ system: 'french-cable', value: 532 }).tex).toBe(145);
    expect(convertThreadSize({ system: 'japanese-bante', value: 5 }).usCommercialSize).toBe(138);
    expect(convertThreadSize({ system: 'linen-lea', lea: 18, plies: 3 }).tex).toBeCloseTo(275.59, 1);
    expect(convertThreadSize({ system: 'diameter-mm', value: 0.6 }).tex).toBeCloseTo(270.22, 1);
  });

  it('matches Volume 1 §8 exact 3D thread consumption sanity checks for hand saddle & ISO 4915 301/304/401', () => {
    // Vol 1 §8.1: Heavy 2-ply gun belt hand saddle stitch -> ~5,865 mm (5.87 m)
    const hand = estimateThreadConsumption({
      mode: 'hand-saddle',
      seamLengthMm: 1000,
      pitchMm: 5.0,
      stackThicknessMm: 6.4,
      topThreadDiameterMm: 0.8,
      slitLengthMm: 2.0,
      slantAngleDeg: 42,
      backTackStitches: 6,
      tailAllowanceMm: 150,
      wasteFactor: 1.05,
    });
    // Vol 1 §8.1 exact closed form:
    // l_surf = hypot(5.0, 2.0 * sin(42 deg)) = 5.17600 mm -> total = 5866.3974 mm
    const expectedHand =
      ((200 + 6) * (2 * Math.hypot(5.0, 2.0 * Math.sin((42 * Math.PI) / 180)) + 2 * 6.4 + Math.PI * 0.8) +
        2 * 150) *
      1.05;
    expect(hand.stitchIntervals).toBe(200);
    expect(hand.totalLengthMm).toBeCloseTo(expectedHand, 6);
    expect(hand.bobbinOrLooperLengthMm).toBe(0);
    expect(hand.recommendedHandSpliceCount).toBe(3);

    // Vol 1 §8.2: Cobra Class 4 ISO 301 dress belt -> top ~2,991 mm, bobbin ~2,904 mm, total ~5,895 mm
    const iso301 = estimateThreadConsumption({
      mode: 'machine-iso-301',
      seamLengthMm: 1000,
      pitchMm: 25.4 / 6,
      stackThicknessMm: 4.5,
      topThreadDiameterMm: 0.51,
      bobbinThreadDiameterMm: 0.41,
      backTackStitches: 6,
      tailAllowanceMm: 100,
      wasteFactor: 1.15,
    });
    expect(iso301.topOrPrimaryLengthMm).toBeCloseTo(2991, 0);
    expect(iso301.bobbinOrLooperLengthMm).toBeCloseTo(2904, 0);
    expect(iso301.totalLengthMm).toBeCloseTo(5895, 0);

    // ISO 304 zigzag consumes strictly more thread than straight ISO 301
    const iso304 = estimateThreadConsumption({
      mode: 'machine-iso-304',
      seamLengthMm: 1000,
      pitchMm: 25.4 / 6,
      stackThicknessMm: 4.5,
      topThreadDiameterMm: 0.51,
      zigzagWidthMm: 4.0,
    });
    expect(iso304.totalLengthMm).toBeGreaterThan(iso301.totalLengthMm);

    // ISO 401 two-thread chainstitch looper consumes much more than needle thread
    const iso401 = estimateThreadConsumption({
      mode: 'machine-iso-401',
      seamLengthMm: 500,
      pitchMm: 4.0,
      stackThicknessMm: 3.0,
      topThreadDiameterMm: 0.41,
    });
    expect(iso401.bobbinOrLooperLengthMm).toBeGreaterThan(iso401.topOrPrimaryLengthMm);
    expect(iso401.consumptionRatio).toBeGreaterThan(4.5);
  });

  it('includes all natural, synthetic, and stainless/metallic laces with exact metallurgy and physics', () => {
    const requiredLaceIds = [
      'kangaroo-veg-3-32',
      'kangaroo-veg-1-8',
      'kangaroo-chrome-1-8',
      'calf-glazed-3-32',
      'goatskin-1-8',
      'latigo-cow-1-8',
      'veg-tan-bridle-3-16',
      'rawhide-3-16',
      'suede-deer-1-8',
      'pu-microfiber-1-8',
      'paracord-550-gutted',
      'poly-dacron-flat',
      'biothane-tpu',
      'kevlar-braid-lace',
      'weaver-ss316l-3-16-cantle',
      'ss304-braided-mesh-3-16',
      'ss316l-cable-7x19-1mm',
      'ss316l-cable-7x7-1.2mm',
      'ss316l-cable-nylon-jacket',
      'ss316l-wire-solid-0.8mm',
      'silver-925-wire-0.8mm',
      'brass-wire-0.8mm',
      'titanium-wire-0.8mm',
      'ss316l-micro-chain',
    ];
    expect(Object.isFrozen(LACE_CATALOG)).toBe(true);
    expect(listLaceSpecs().length).toBeGreaterThanOrEqual(requiredLaceIds.length);
    for (const id of requiredLaceIds) {
      const spec = getLaceSpec(id);
      expect(spec).toBeDefined();
      expect(Object.isFrozen(spec)).toBe(true);
    }

    // Rawhide shrink-lock negative stretch
    expect(getLaceSpec('rawhide-3-16')?.workingStretchPct).toBe(-0.06);

    // Metallic lace physics
    const cantle = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    expect(isMetallicLace(cantle)).toBe(true);
    expect(cantle.widthMm).toBeCloseTo(4.76, 2);
    expect(cantle.minBendRadiusMm).toBe(2.0);
    expect(cantle.requiresEyeletOrRoundHole).toBe(true);
    expect(cantle.vegTanCorrosionRisk).toBe('none');
    expect(cantle.pbrMetalness).toBeGreaterThan(0.9);

    const cable7x19 = getLaceSpec('ss316l-cable-7x19-1mm')!;
    expect(cable7x19.minBendRadiusMm).toBe(4.0);
    const cable7x7 = getLaceSpec('ss316l-cable-7x7-1.2mm')!;
    expect(cable7x7.minBendRadiusMm).toBeCloseTo(7.2, 2);
    expect(getLaceSpec('brass-wire-0.8mm')?.vegTanCorrosionRisk).toBe('verdigris');
    expect(getLaceSpec('ss304-braided-mesh-3-16')?.vegTanCorrosionRisk).toBe('low-sweat');
    expect(isMetallicLace(getLaceSpec('kangaroo-veg-3-32')!)).toBe(false);
  });

  it('provides all 10 leather needle point profiles and Cobra Class 4 System 794 setup recommendations', () => {
    const codes: readonly NeedlePointCode[] = [
      'LR',
      'LL',
      'S',
      'D',
      'DH',
      'VR',
      'PCL',
      'DI',
      'SD1',
      'R',
    ];
    for (const code of codes) {
      expect(NEEDLE_POINT_CATALOG[code].code).toBe(code);
    }
    expect(NEEDLE_POINT_CATALOG.LR.cutAngleDeg).toBe(45);
    expect(NEEDLE_POINT_CATALOG.PCL.cutAngleDeg).toBe(90);
    expect(NEEDLE_POINT_CATALOG.PCL.tearOutRisk).toBe('high');
    expect(NEEDLE_POINT_CATALOG.PCL.crownMultiplier).toBe(0.95);
    expect(NEEDLE_POINT_CATALOG.S.tearOutRisk).toBe('lowest');

    // Gun belt 6.4 mm stack -> #277 top / #207 stepped bobbin, System 794 Nm 200-230, LR, 5-6 SPI
    const gunBelt = recommendCobraClass4Setup({ stackThicknessMm: 6.4 });
    expect(gunBelt.needleSystem).toBe('794');
    expect(gunBelt.topThreadUsSize).toBe(277);
    expect(gunBelt.bobbinThreadUsSize).toBe(207);
    expect(gunBelt.needleNmRange).toEqual([200, 230]);
    expect(gunBelt.recommendedPoint).toBe('LR');
    expect(gunBelt.spiRange).toEqual([5, 6]);

    // Heavy harness exceeding 22.2 mm throat emits warning
    const oversize = recommendCobraClass4Setup({
      stackThicknessMm: 24.0,
      preferredAppearance: 'heavy-hard',
    });
    expect(oversize.recommendedPoint).toBe('D');
    expect(oversize.warnings.length).toBeGreaterThan(0);

    // Cover all preferredAppearance branches, steppedBobbin=false, explicit topThreadUsSize, and invalid inputs
    const straight = recommendCobraClass4Setup({
      stackThicknessMm: 4.2,
      preferredAppearance: 'straight',
      steppedBobbin: false,
    });
    expect(straight.recommendedPoint).toBe('S');
    expect(straight.bobbinThreadUsSize).toBe(straight.topThreadUsSize);

    const decorative = recommendCobraClass4Setup({
      stackThicknessMm: 2.5,
      preferredAppearance: 'decorative',
      topThreadUsSize: 138,
    });
    expect(decorative.recommendedPoint).toBe('PCL');
    expect(decorative.topThreadUsSize).toBe(138);
    expect(decorative.defaultPitchMm).toBeCloseTo(25.4 / decorative.defaultSpi, 9);

    expect(() => recommendCobraClass4Setup({ stackThicknessMm: 0 })).toThrow();
    expect(() => recommendCobraClass4Setup({ stackThicknessMm: -2 })).toThrow();
    expect(() => convertThreadSize({ system: 'tex', value: 0 })).toThrow();
    expect(() => convertThreadSize({ system: 'denier', value: -10 })).toThrow();
    expect(() => convertThreadSize({ system: 'ticket', value: 0 })).toThrow();
    expect(() => convertThreadSize({ system: 'us-commercial', value: 0 })).toThrow();
    expect(() => convertThreadSize({ system: 'diameter-mm', value: 0 })).toThrow();
    expect(() =>
      estimateThreadConsumption({
        mode: 'machine-iso-301',
        seamLengthMm: 0,
        pitchMm: 4.0,
        stackThicknessMm: 3.0,
        topThreadDiameterMm: 0.6,
      }),
    ).toThrow();
    expect(() =>
      estimateThreadConsumption({
        mode: 'machine-iso-301',
        seamLengthMm: 100,
        pitchMm: 0,
        stackThicknessMm: 3.0,
        topThreadDiameterMm: 0.6,
      }),
    ).toThrow();
    expect(() =>
      estimateThreadConsumption({
        mode: 'machine-iso-301',
        seamLengthMm: 100,
        pitchMm: 4.0,
        stackThicknessMm: 0,
        topThreadDiameterMm: 0.6,
      }),
    ).toThrow();

    // Verify hydrateStitchingCatalog updates live bindings and restores cleanly
    const origThreads = { ...THREAD_CATALOG };
    const origLaces = { ...LACE_CATALOG };
    const origNeedles = { ...NEEDLE_POINT_CATALOG };
    const sampleThread = getThreadSpec('fac-532')!;
    const sampleLace = getLaceSpec('kangaroo-veg-3-32')!;
    try {
      hydrateStitchingCatalog({
        threadCatalog: { 'fac-532': sampleThread },
        laceCatalog: { 'kangaroo-veg-3-32': sampleLace },
        needlePointCatalog: origNeedles,
      });
      expect(listThreadSpecs()).toHaveLength(1);
      expect(listLaceSpecs()).toHaveLength(1);
    } finally {
      hydrateStitchingCatalog({
        threadCatalog: origThreads,
        laceCatalog: origLaces,
        needlePointCatalog: origNeedles,
      });
    }
    expect(listThreadSpecs().length).toBeGreaterThan(20);
  });
});
