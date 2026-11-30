import { describe, expect, it } from 'vitest';
import {
  getLaceSpec,
  getThreadSpec,
  type LaceSpec,
  type ThreadSpec,
} from '../../src/stitching/catalog.js';
import {
  computeSpiralLaceDiscRadius,
  computeStitchLaceBom,
  validateStitchAndLaceFeature,
} from '../../src/stitching/stitch-lace-dfm.js';
import type { Point2D } from '../../src/stitch-line.js';

describe('stitching/stitch-lace-dfm — All 7 Automated DFM Validators, Spiral Disc & BOM', () => {
  it('DFM-ST-01: catches perforation tear-out (> 0.45 error, > 0.40 warning) & transverse SPI > 6, passes clean seams', () => {
    // Pass
    const pass = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.4, // 0.35
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
    });
    expect(pass.byRule['DFM-ST-01'].length).toBe(0);
    expect(pass.passed).toBe(true);

    // Warning (0.425)
    const warn = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.7,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
    });
    expect(warn.byRule['DFM-ST-01'][0]?.severity).toBe('warning');
    expect(warn.passed).toBe(true);

    // Error (> 0.45) + transverse SPI > 6 error
    const fail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 3.0, // 8.47 SPI > 6
      holeLengthMm: 1.5, // 0.50 > 0.45
      edgeMarginMm: 4.0,
      stackThicknessMm: 4.5,
      isTransverseStructuralRow: true,
    });
    expect(fail.passed).toBe(false);
    expect(fail.byRule['DFM-ST-01'].filter((f) => f.severity === 'error').length).toBe(2);
  });

  it('DFM-ST-02: enforces hand d/pitch band, machine needle clearance, and HARD ERROR on S-twist single-needle', () => {
    const nylon277 = getThreadSpec('ae-nylon-277')!;
    const ritza08 = getThreadSpec('ritza-25-0.8')!;

    // Pass hand (0.8 / 4.0 = 0.20 in [0.10, 0.26])
    const handPass = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      thread: ritza08,
    });
    expect(handPass.byRule['DFM-ST-02'].length).toBe(0);

    // Warn hand too thick (0.8 / 2.7 = 0.296 > 0.26)
    const handWarn = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 2.7,
      holeLengthMm: 1.0,
      edgeMarginMm: 3.0,
      stackThicknessMm: 3.0,
      thread: ritza08,
    });
    expect(handWarn.byRule['DFM-ST-02'][0]?.severity).toBe('warning');

    // Pass machine (#277 d=0.59 -> min blade 1.534 mm; Nm 200 = 2.0 mm, Z-twist)
    const machPass = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 5.08,
      holeLengthMm: 1.6,
      edgeMarginMm: 4.5,
      stackThicknessMm: 6.0,
      thread: nylon277,
      needleNm: 200,
    });
    expect(machPass.byRule['DFM-ST-02'].length).toBe(0);
    expect(machPass.passed).toBe(true);

    // Fail machine: undersized needle (Nm 120 = 1.2 mm < 2.6 * 0.59) AND S-twist HARD ERROR
    const sTwistThread: ThreadSpec = { ...nylon277, id: 'custom-s-twist', twist: 'S' };
    const machFail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 5.08,
      holeLengthMm: 1.6,
      edgeMarginMm: 4.5,
      stackThicknessMm: 6.0,
      thread: sTwistThread,
      needleNm: 120,
      machineSingleNeedle: true,
    });
    expect(machFail.passed).toBe(false);
    expect(machFail.byRule['DFM-ST-02'].filter((f) => f.severity === 'error').length).toBe(2);
  });

  it('DFM-ST-03: enforces stitch, leather-lace, and metallic-lace edge-margin blowout floors', () => {
    // Stitch blowout: 0.7 * 6.0 = 4.2 mm > 3.0 mm
    const stitchFail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 5.0,
      holeLengthMm: 1.5,
      edgeMarginMm: 3.0,
      stackThicknessMm: 6.0,
    });
    expect(stitchFail.passed).toBe(false);
    expect(stitchFail.byRule['DFM-ST-03'].length).toBe(1);

    // Leather lace blowout: max(w_L=3.18, 3.0) = 3.18 mm
    const leatherLaceFail = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 4.0,
      holeLengthMm: 1.5,
      edgeMarginMm: 2.5,
      stackThicknessMm: 3.0,
      laceSpec: getLaceSpec('kangaroo-veg-1-8')!,
    });
    expect(leatherLaceFail.byRule['DFM-ST-03'][0]?.severity).toBe('error');

    // Metallic lace blowout: max(4.5, 1.25 * 4.76 + 0.5 * 6.0) = 8.95 mm
    const ssCantle = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    const metalFail = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 6.0,
      holeLengthMm: 2.0,
      holeStyle: 'grommet-eyelet-00',
      edgeMarginMm: 6.0,
      stackThicknessMm: 6.0,
      laceSpec: ssCantle,
    });
    expect(metalFail.byRule['DFM-ST-03'][0]?.severity).toBe('error');

    // Metallic lace pass at 9.2 mm margin
    const metalPass = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 6.0,
      holeLengthMm: 2.0,
      holeStyle: 'grommet-eyelet-00',
      edgeMarginMm: 9.2,
      stackThicknessMm: 6.0,
      laceSpec: ssCantle,
    });
    expect(metalPass.byRule['DFM-ST-03'].length).toBe(0);
    expect(metalPass.passed).toBe(true);
  });

  it('DFM-ST-04: detects internal steel core (< 3.0 mm) and hardware hole (< 2.0 mm) collisions', () => {
    const steelCore: readonly Point2D[] = [
      [10, 10],
      [200, 10],
      [200, 28],
      [10, 28],
    ];

    // Safe clearance (>= 3.5 mm from steel core, >= 3.0 mm from hardware hole)
    const pass = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 5.0,
      holeLengthMm: 1.5,
      edgeMarginMm: 4.5,
      stackThicknessMm: 6.0,
      holes: [
        { position: [50, 6.0], radiusMm: 0.4 }, // 4.0 - 0.4 = 3.6 mm from y=10 core edge
        { position: [60, 6.0], radiusMm: 0.4 },
      ],
      steelCorePolygon: steelCore,
      hardwareHoles: [{ center: [20, 19], radiusMm: 2.5, label: 'Chicago screw' }],
    });
    expect(pass.byRule['DFM-ST-04'].length).toBe(0);
    expect(pass.passed).toBe(true);

    // Fail both core (< 3.0 mm) and hardware (< 2.0 mm)
    const fail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 5.0,
      holeLengthMm: 1.5,
      edgeMarginMm: 4.5,
      stackThicknessMm: 6.0,
      holes: [
        { position: [50, 8.2], radiusMm: 0.5 }, // 1.3 mm from core -> HARD ERROR
        { position: [20, 15.0], radiusMm: 0.5 }, // 4.0 - 2.5 - 0.5 = 1.0 mm from screw -> HARD ERROR
      ],
      steelCorePolygon: steelCore,
      hardwareHoles: [{ center: [20, 19], radiusMm: 2.5, label: 'Chicago screw' }],
    });
    expect(fail.passed).toBe(false);
    expect(fail.byRule['DFM-ST-04'].filter((f) => f.severity === 'error').length).toBe(2);
  });

  it('DFM-ST-05: guards metallic bend radius, forbids slit/diamond holes on metal lace, and flags veg-tan corrosion', () => {
    const ssCantle = getLaceSpec('weaver-ss316l-3-16-cantle')!;
    const brassWire = getLaceSpec('brass-wire-0.8mm')!;
    const mildSteelForbidden: LaceSpec = {
      ...ssCantle,
      id: 'mild-steel-wire',
      vegTanCorrosionRisk: 'forbidden',
    };

    // Pass: 316L + grommet + 6 mm stack (>= 2*2.0) + localBendRadius 2.8 mm + veg-tan
    const pass = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 6.2,
      holeLengthMm: 2.4,
      holeStyle: 'grommet-eyelet-00',
      edgeMarginMm: 9.2,
      stackThicknessMm: 6.0,
      laceSpec: ssCantle,
      localBendRadiusMm: 2.8,
      hideTannage: 'veg-tan',
    });
    expect(pass.byRule['DFM-ST-05'].length).toBe(0);
    expect(pass.passed).toBe(true);

    // Fail: thin stack + tight bend radius + slit hole with bare metal + forbidden mild steel on veg-tan
    const fail = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 6.2,
      holeLengthMm: 2.4,
      holeStyle: 'thonging-slit-0',
      edgeMarginMm: 9.2,
      stackThicknessMm: 3.0,
      laceSpec: mildSteelForbidden,
      localBendRadiusMm: 1.1,
      hideTannage: 'veg-tan',
    });
    expect(fail.passed).toBe(false);
    expect(fail.byRule['DFM-ST-05'].filter((f) => f.severity === 'error').length).toBe(3);

    // Brass wire on veg-tan raises verdigris warning
    const verdigris = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      holeStyle: 'round',
      edgeMarginMm: 5.5,
      stackThicknessMm: 4.0,
      laceSpec: brassWire,
      hideTannage: 'veg-tan',
    });
    expect(verdigris.byRule['DFM-ST-05'].some((f) => f.severity === 'warning')).toBe(true);
  });

  it('DFM-ST-06: catches mating parity drift, Dyneema machine melt trap, PTFE toxic fume trap, and cotton on chrome-tan', () => {
    // Parity mismatch
    const parityFail = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 3.85,
      holeLengthMm: 1.3,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.0,
      matingSeamHoleCounts: { panelA: 90, panelB: 89 },
    });
    expect(parityFail.passed).toBe(false);
    expect(parityFail.byRule['DFM-ST-06'].length).toBe(1);

    // UHMWPE Dyneema high-speed machine melt trap
    const dyneemaFail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      thread: getThreadSpec('dyneema-uhmwpe-138')!,
      needleNm: 160,
      machineRpm: 800,
    });
    expect(dyneemaFail.passed).toBe(false);
    expect(dyneemaFail.byRule['DFM-ST-06'][0]?.title).toMatch(/UHMWPE/i);

    // PTFE Tenara heat-seal toxic fume trap
    const ptfeFail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      thread: getThreadSpec('gore-tenara-eptfe')!,
      needleNm: 160,
      terminationMethod: 'heat-seal',
    });
    expect(ptfeFail.passed).toBe(false);
    expect(ptfeFail.byRule['DFM-ST-06'][0]?.title).toMatch(/TOXIC FUME/i);

    // Cotton on chrome-tan structural seam
    const cottonFail = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 3.85,
      holeLengthMm: 1.3,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      thread: getThreadSpec('cotton-glazed-138')!,
      hideTannage: 'chrome-tan',
      isStructuralSeam: true,
    });
    expect(cottonFail.passed).toBe(false);
    expect(cottonFail.byRule['DFM-ST-06'][0]?.title).toMatch(/Cotton/i);

    // Clean pass with matching parity + bonded polyester on chrome-tan + back-stitch
    const pass = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      thread: getThreadSpec('ae-poly-138')!,
      needleNm: 160,
      hideTannage: 'chrome-tan',
      terminationMethod: 'back-stitch',
      matingSeamHoleCounts: { panelA: 90, panelB: 90 },
    });
    expect(pass.byRule['DFM-ST-06'].length).toBe(0);
    expect(pass.passed).toBe(true);
  });

  it('DFM-ST-07: emits 2-yard (1,800 mm) splice advisories and convex corner crowding warning', () => {
    const clean = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      holeWidthMm: 1.4,
      edgeMarginMm: 3.5,
      stackThicknessMm: 3.5,
      handThreadStrandLengthMm: 1500,
      laceStrandLengthMm: 1600,
      minCurvaturePitchMm: 2.5,
    });
    expect(clean.byRule['DFM-ST-07'].length).toBe(0);

    const flagged = validateStitchAndLaceFeature({
      mode: 'lacing',
      pitchMm: 4.0,
      holeLengthMm: 1.4,
      holeWidthMm: 2.0,
      edgeMarginMm: 4.0,
      stackThicknessMm: 3.5,
      laceSpec: getLaceSpec('kangaroo-veg-3-32')!,
      handThreadStrandLengthMm: 5800,
      laceStrandLengthMm: 4200,
      minCurvaturePitchMm: 2.1, // < 1.25 * 2.0 = 2.5 mm
    });
    expect(flagged.byRule['DFM-ST-07'].length).toBe(3);
    expect(flagged.byRule['DFM-ST-07'].every((f) => f.severity === 'warning')).toBe(true);
  });

  it('computes exact zero-waste spiral offcut lace-disc radius matching Volume 3 §5.2', () => {
    // Vol 3 §5.2: R_o = 75 mm, R_i = 20 mm, w_L = 2.4 mm -> L = pi*(75^2 - 20^2)/2.4 = 6,839.51 mm
    const expectedL = (Math.PI * (75 * 75 - 20 * 20)) / 2.4;
    const disc = computeSpiralLaceDiscRadius(expectedL, 2.4, 20);
    expect(disc.outerRadiusMm).toBeCloseTo(75.0, 9);
    expect(disc.outerDiameterMm).toBeCloseTo(150.0, 9);
    expect(disc.verifiedYieldLengthMm).toBeCloseTo(expectedL, 6);
  });

  it('produces complete production BOM for hand seams, 31-belt Cobra Class 4 stepped runs, leather discs & stainless hardware', () => {
    const bom = computeStitchLaceBom({
      batchQuantity: 31,
      stitchRuns: [
        {
          runId: 'belt-perimeter',
          mode: 'machine-iso-301',
          seamLengthMm: 2200,
          pitchMm: 25.4 / 5,
          stackThicknessMm: 6.4,
          topThread: getThreadSpec('ae-nylon-277')!,
          bobbinThread: getThreadSpec('ae-nylon-207')!,
        },
        {
          runId: 'keeper-hand-tack',
          mode: 'hand-saddle',
          seamLengthMm: 450,
          pitchMm: 3.85,
          stackThicknessMm: 4.5,
          topThread: getThreadSpec('ritza-25-0.8')!,
        },
      ],
      laceRuns: [
        {
          runId: 'wallet-double-loop',
          laceSpec: getLaceSpec('kangaroo-veg-3-32')!,
          requiredLengthMm: 2600,
          holeCount: 110,
        },
        {
          runId: 'cantle-armor',
          laceSpec: getLaceSpec('weaver-ss316l-3-16-cantle')!,
          requiredLengthMm: 1400,
          holeCount: 55,
        },
      ],
    });

    expect(bom.batchQuantity).toBe(31);
    expect(bom.threadItems.length).toBe(3); // #277 top, #207 bobbin, Ritza 0.8 hand
    const top277 = bom.threadItems.find((t) => t.threadId === 'ae-nylon-277')!;
    const bob207 = bom.threadItems.find((t) => t.threadId === 'ae-nylon-207')!;
    const handRitza = bom.threadItems.find((t) => t.threadId === 'ritza-25-0.8')!;

    expect(top277.machineTopLengthMm).toBeGreaterThan(200_000);
    expect(top277.recommendedCobraNeedleNm).toBe(200);
    expect(bob207.machineBobbinLengthMm).toBeGreaterThan(200_000);
    expect(bob207.estimatedBobbinChanges).toBeGreaterThan(5);
    expect(handRitza.totalHandSpliceCount).toBeGreaterThan(0);
    expect(handRitza.handSpliceScheduleMm.length).toBeGreaterThan(0);

    // Lace items: kangaroo gets spiral disc; stainless steel gets eyelets + crimp ferrules
    const rooItem = bom.laceItems.find((l) => l.laceId === 'kangaroo-veg-3-32')!;
    const ssItem = bom.laceItems.find((l) => l.laceId === 'weaver-ss316l-3-16-cantle')!;
    expect(rooItem.spiralDiscForSingleUnit).toBeDefined();
    expect(rooItem.spiralDiscForSingleUnit!.outerRadiusMm).toBeGreaterThan(45);
    expect(rooItem.spliceCount).toBe(31); // 2600 > 1800 -> 1 splice per unit * 31
    expect(ssItem.isMetallic).toBe(true);
    expect(ssItem.eyeletOrGrommetCount).toBe(55 * 31);
    expect(ssItem.crimpFerruleCount).toBe(2 * 31);
    expect(bom.totalEyeletCount).toBe(55 * 31);
    expect(bom.totalCrimpFerruleCount).toBe(2 * 31);
  });

  it('DFM-ST-04 exact 2.99 mm boundary & harmonized Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm) label (H8-T4)', () => {
    const steelCore: readonly [number, number][] = [
      [10, 10],
      [100, 10],
      [100, 30],
      [10, 30],
    ];
    // Hole at (50, 7.01) has exact distance 2.99 mm to steel core edge y = 10 -> HARD ERROR
    const fail299 = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      stackThicknessMm: 4.0,
      edgeMarginMm: 4.0,
      steelCorePolygon: steelCore,
      holes: [{ position: [50, 7.01] }],
    });
    const st04Fail = fail299.byRule['DFM-ST-04'];
    expect(st04Fail).toHaveLength(1);
    expect(st04Fail[0]?.severity).toBe('error');
    expect(st04Fail[0]?.title).toBe('Steel-Core 2D Hole-Edge Envelope (>= 3.0 mm)');
    expect(st04Fail[0]?.measuredValue).toBeCloseTo(2.99, 9);

    // Hole at (50, 7.00) has exact distance 3.00 mm -> PASS
    const pass300 = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      stackThicknessMm: 4.0,
      edgeMarginMm: 4.0,
      steelCorePolygon: steelCore,
      holes: [{ position: [50, 7.0] }],
    });
    expect(pass300.byRule['DFM-ST-04']).toHaveLength(0);
    expect(st04Fail[0]?.message).toContain('2.99 mm');
    expect(st04Fail[0]?.locationMm).toEqual([50, 7.01]);
    expect(st04Fail[0]?.suggestedFix).toContain('3.0 mm');

    // Multiple steelCorePolygons array & input validation traps
    const multiPolyFail = validateStitchAndLaceFeature({
      mode: 'machine',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      stackThicknessMm: 4.0,
      edgeMarginMm: 4.0,
      steelCorePolygons: [steelCore],
      holes: [{ position: [50, 7.5], radiusMm: 0.6 }],
    });
    expect(multiPolyFail.byRule['DFM-ST-04']).toHaveLength(1);
    expect(multiPolyFail.byRule['DFM-ST-04'][0]?.measuredValue).toBeCloseTo(1.9, 6);

    // Metallic lace stack thickness < 2 * R_min (without localBendRadiusMm) triggers DFM-ST-05
    const ssCable = getLaceSpec('ss316l-cable-7x7-1.2mm')!;
    const thinStackFail = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 6.0,
      holeLengthMm: 1.5,
      stackThicknessMm: 4.0, // < 2 * 7.2 = 14.4 mm
      edgeMarginMm: 8.0,
      laceSpec: ssCable,
    });
    expect(thinStackFail.byRule['DFM-ST-05'].some((f) => f.measuredValue === 4.0)).toBe(true);

    // Invalid core parameter throws
    expect(() =>
      validateStitchAndLaceFeature({
        mode: 'hand',
        pitchMm: 0,
        holeLengthMm: 1.2,
        stackThicknessMm: 3.0,
        edgeMarginMm: 3.5,
      }),
    ).toThrow(/pitchMm/);
    expect(() =>
      validateStitchAndLaceFeature({
        mode: 'hand',
        pitchMm: 4.0,
        holeLengthMm: 0,
        stackThicknessMm: 3.0,
        edgeMarginMm: 3.5,
      }),
    ).toThrow(/holeLengthMm/);
    expect(() =>
      validateStitchAndLaceFeature({
        mode: 'hand',
        pitchMm: 4.0,
        holeLengthMm: 1.2,
        stackThicknessMm: 0,
        edgeMarginMm: 3.5,
      }),
    ).toThrow(/stackThicknessMm/);
  });
});
