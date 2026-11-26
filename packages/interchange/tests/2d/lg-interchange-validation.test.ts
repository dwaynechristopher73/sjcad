/**
 * Pure `Export2DDocument` interchange validation for Leather Golden Projects `LG-1`..`LG-5`
 * and Clicker-Die press-envelope / multi-die batch validation (`OR-02`, `OR-11`).
 *
 * Strictly zero leather-package imports (preserves acyclic package dependency graph).
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CLICKER_PRESSES,
  exportClickerDie,
  validateClickerDieBatch,
  type ClickerPressSpec,
} from '../../src/2d/clicker-die.js';
import { auditDxf, exportToDxf } from '../../src/2d/dxf-exporter.js';
import type { Contour2D, Export2DDocument } from '../../src/2d/export-2d-ir.js';
import { exportToHpgl, parseHpgl } from '../../src/2d/hpgl-exporter.js';
import { exportToSvg } from '../../src/2d/svg-exporter.js';

function makeClosedRect(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  role: 'outer' | 'hole' = 'outer',
  nestingDepth = 0,
  parentContourId?: string,
): Contour2D {
  return {
    id,
    role,
    closed: true,
    nestingDepth,
    parentContourId,
    curves: [
      { kind: 'line', start: [x, y], end: [x + w, y] },
      { kind: 'line', start: [x + w, y], end: [x + w, y + h] },
      { kind: 'line', start: [x + w, y + h], end: [x, y + h] },
      { kind: 'line', start: [x, y + h], end: [x, y] },
    ],
  };
}

function makeLg1BeltDoc(): Export2DDocument {
  // Size 36 US dress belt (1104.9 x 38.1 mm), 5 holes @ 25.4 mm pitch, stitch lines
  const L = 1104.9;
  const W = 38.1;
  const holes: Contour2D[] = [0, 1, 2, 3, 4].map((i) => ({
    id: `lg1-hole-${String(i)}`,
    role: 'hole',
    closed: true,
    nestingDepth: 1,
    parentContourId: 'lg1-belt-outer',
    curves: [{ kind: 'circle', center: [914.4 - 50.8 + i * 25.4, W / 2], radius: 2.4 }],
  }));
  return {
    name: 'LG-1-belt-us36',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [0, 0], max: [L, W] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [makeClosedRect('lg1-belt-outer', 0, 0, L, W), ...holes] },
      {
        operation: 'stitch',
        name: 'STITCH',
        contours: [
          {
            id: 'lg1-stitch-bottom',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [15, 3.25], end: [L - 25, 3.25] }],
          },
          {
            id: 'lg1-stitch-top',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [15, W - 3.25], end: [L - 25, W - 3.25] }],
          },
        ],
      },
      {
        operation: 'crease',
        name: 'CREASE',
        contours: [
          {
            id: 'lg1-buckle-fold',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [50.8, 0], end: [50.8, W] }],
          },
        ],
      },
    ],
  };
}

function makeLg2WalletPanelDocs(): readonly Export2DDocument[] {
  const outerShell: Export2DDocument = {
    name: 'LG-2-wallet-outer',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [0, 0], max: [216, 90] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [makeClosedRect('lg2-outer', 0, 0, 216, 90)] },
      {
        operation: 'crease',
        name: 'CREASE',
        contours: [
          {
            id: 'lg2-center-fold',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [108, 0], end: [108, 90] }],
          },
        ],
      },
    ],
  };

  const innerPocket: Export2DDocument = {
    name: 'LG-2-wallet-pocket',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [230, 0], max: [330, 82] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [makeClosedRect('lg2-pocket', 230, 0, 100, 82)] },
    ],
  };

  const cardSlot: Export2DDocument = {
    name: 'LG-2-wallet-slot',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [340, 0], max: [440, 48] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [makeClosedRect('lg2-slot', 340, 0, 100, 48)] },
    ],
  };

  return [outerShell, innerPocket, cardSlot];
}

function makeLg3GussetBagDoc(): Export2DDocument {
  // Gusset strip 760 x 120 mm with rounded corner arcs & center registration crease
  return {
    name: 'LG-3-gusset-panel',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [0, 0], max: [760, 120] },
    layers: [
      {
        operation: 'cut',
        name: 'CUT',
        contours: [
          {
            id: 'lg3-gusset-outer',
            role: 'outer',
            closed: true,
            nestingDepth: 0,
            curves: [
              { kind: 'line', start: [10, 0], end: [750, 0] },
              { kind: 'arc', center: [750, 10], radius: 10, startAngle: -Math.PI / 2, sweepAngle: Math.PI / 2 },
              { kind: 'line', start: [760, 10], end: [760, 110] },
              { kind: 'arc', center: [750, 110], radius: 10, startAngle: 0, sweepAngle: Math.PI / 2 },
              { kind: 'line', start: [750, 120], end: [10, 120] },
              { kind: 'arc', center: [10, 110], radius: 10, startAngle: Math.PI / 2, sweepAngle: Math.PI / 2 },
              { kind: 'line', start: [0, 110], end: [0, 10] },
              { kind: 'arc', center: [10, 10], radius: 10, startAngle: Math.PI, sweepAngle: Math.PI / 2 },
            ],
          },
        ],
      },
      {
        operation: 'crease',
        name: 'CREASE',
        contours: [
          {
            id: 'lg3-center-reg',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: [380, 0], end: [380, 120] }],
          },
        ],
      },
    ],
  };
}

function makeLg4MoldedHolsterFlatDoc(): Export2DDocument {
  // Curved molded holster flat pattern with cubic-bezier belly and belt-slot cutouts
  const holsterContour: Contour2D = {
    id: 'lg4-holster-outer',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [0, 0], end: [180, 0] },
      { kind: 'cubic-bezier', p0: [180, 0], p1: [215, 35], p2: [205, 115], p3: [165, 145] },
      { kind: 'line', start: [165, 145], end: [25, 145] },
      { kind: 'cubic-bezier', p0: [25, 145], p1: [-15, 105], p2: [-10, 40], p3: [0, 0] },
    ],
  };
  const beltSlotLeft = makeClosedRect('lg4-slot-l', 18, 45, 8, 40, 'hole', 1, 'lg4-holster-outer');
  const beltSlotRight = makeClosedRect('lg4-slot-r', 155, 45, 8, 40, 'hole', 1, 'lg4-holster-outer');
  return {
    name: 'LG-4-molded-holster',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [-15, 0], max: [215, 145] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [holsterContour, beltSlotLeft, beltSlotRight] },
      {
        operation: 'stitch',
        name: 'STITCH',
        contours: [
          {
            id: 'lg4-retention-stitch',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'cubic-bezier', p0: [55, 15], p1: [95, 50], p2: [110, 95], p3: [125, 130] }],
          },
        ],
      },
    ],
  };
}

function makeLg5WatchStrapDoc(): Export2DDocument {
  // 20 -> 18 mm tapered watch strap tail piece (115 mm long) with 6 x Ø2 mm sizing holes & skive mark
  const strapOuter: Contour2D = {
    id: 'lg5-strap-tail',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [0, 0], end: [100, 1] },
      { kind: 'line', start: [100, 1], end: [115, 10] },
      { kind: 'line', start: [115, 10], end: [100, 19] },
      { kind: 'line', start: [100, 19], end: [0, 20] },
      { kind: 'line', start: [0, 20], end: [0, 0] },
    ],
  };
  const holes: Contour2D[] = [0, 1, 2, 3, 4, 5].map((i) => ({
    id: `lg5-hole-${String(i)}`,
    role: 'hole',
    closed: true,
    nestingDepth: 1,
    parentContourId: 'lg5-strap-tail',
    curves: [{ kind: 'circle', center: [52 + i * 6.5, 10], radius: 1.0 }],
  }));
  return {
    name: 'LG-5-watch-strap-20-18',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [0, 0], max: [115, 20] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [strapOuter, ...holes] },
      {
        operation: 'score',
        name: 'SKIVE',
        contours: [makeClosedRect('lg5-lug-skive', 0, 0, 14, 20)],
      },
    ],
  };
}

describe('LG-1..LG-5 Pure Interchange Validation & Clicker-Die Press Envelope / Batch Checks (OR-02, OR-11)', () => {
  it('validates LG-1..LG-5 across LightBurn SVG, DXF AC1009/AC1015, HPGL (drag & tangential), and Clicker-Die', () => {
    const walletDocs = makeLg2WalletPanelDocs();
    const goldenDocs: readonly Export2DDocument[] = [
      makeLg1BeltDoc(),
      walletDocs[0]!,
      makeLg3GussetBagDoc(),
      makeLg4MoldedHolsterFlatDoc(),
      makeLg5WatchStrapDoc(),
    ];

    for (const doc of goldenDocs) {
      // 1. LightBurn 1:1 SVG
      const svg = exportToSvg(doc, { marginMm: 5 });
      expect(svg.mimeType).toBe('image/svg+xml');
      expect(svg.content).toContain('<svg ');
      expect(svg.content).toContain('mm"');
      expect(svg.content).not.toMatch(/<g[^>]*\btransform=/);

      // 2. DXF AC1009 (R12) & AC1015 (R2000+)
      const dxf12 = exportToDxf(doc, { version: 'AC1009' });
      const audit12 = auditDxf(dxf12.content);
      expect(audit12.ok, `${doc.name} AC1009`).toBe(true);
      expect(audit12.errors).toEqual([]);

      const dxf15 = exportToDxf(doc, { version: 'AC1015' });
      const audit15 = auditDxf(dxf15.content);
      expect(audit15.ok, `${doc.name} AC1015`).toBe(true);
      expect(audit15.errors).toEqual([]);

      // 3. HPGL drag-knife & tangential-knife
      const hpglDrag = exportToHpgl(doc, {
        knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.0 },
      });
      const parsedDrag = parseHpgl(hpglDrag.content);
      expect(parsedDrag.errors, `${doc.name} HPGL drag`).toEqual([]);
      expect(parsedDrag.hasInit).toBe(true);
      expect(parsedDrag.hasAbsoluteMode).toBe(true);
      expect(parsedDrag.endsWithPenPark).toBe(true);
      expect(parsedDrag.strokes.length).toBeGreaterThan(0);

      const hpglTan = exportToHpgl(doc, {
        knifeCompensation: { mode: 'tangential', liftAngleThresholdDeg: 20, cornerOvercutMm: 0.2 },
      });
      const parsedTan = parseHpgl(hpglTan.content);
      expect(parsedTan.errors, `${doc.name} HPGL tangential`).toEqual([]);
      expect(parsedTan.endsWithPenPark).toBe(true);

      // 4. Single Clicker-Die export (Zero-Fabrication default)
      const die = exportClickerDie(doc);
      expect(die.ok, `${doc.name} clicker die`).toBe(true);
      expect(die.report.kerfEnforcedMm).toBe(0);
      expect(die.report.openContourIds).toEqual([]);
      expect(die.report.totalRuleLengthMm).toBeGreaterThan(0);
      expect(die.report.tonnageStatus).toBe('unknown_factor');
      expect(die.report.bedStatus).toBe('unknown_bed');
      expect(die.report.pressChecks).toEqual([]);
    }

    // LG-5 Ø2 mm strap holes (R = 1.0 mm) with r_b = 1.0 mm trigger DRAG_KNIFE_TIGHT_RADIUS (R < 1.5 * r_b)
    const lg5Hpgl = exportToHpgl(makeLg5WatchStrapDoc(), {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.0 },
    });
    expect(lg5Hpgl.diagnostics.some((d) => d.code === 'DRAG_KNIFE_TIGHT_RADIUS')).toBe(true);
  });

  it('OR-02 / OR-11: enforces Zero-Fabrication on DEFAULT_CLICKER_PRESSES, evaluates 0°/90° bed envelopes, and validates multi-die batches', () => {
    // Zero-Fabrication check: owner default presses MUST NOT fabricate bed dimensions
    expect(DEFAULT_CLICKER_PRESSES).toHaveLength(2);
    expect(DEFAULT_CLICKER_PRESSES[0]!.capacityTons).toBe(20);
    expect(DEFAULT_CLICKER_PRESSES[1]!.capacityTons).toBe(40);
    expect(DEFAULT_CLICKER_PRESSES[1]!.name).toContain('Herman Schwabe');
    for (const press of DEFAULT_CLICKER_PRESSES) {
      expect(press.bedWidthMm).toBeUndefined();
      expect(press.bedHeightMm).toBeUndefined();
    }

    const walletBatch = makeLg2WalletPanelDocs();

    // 1. Batch with omitted tonnage factor & default presses -> unknown_factor + unknown_bed + pressChecks: []
    const unknownBatch = validateClickerDieBatch(walletBatch);
    expect(unknownBatch.ok).toBe(true);
    expect(unknownBatch.documentCount).toBe(3);
    expect(unknownBatch.closedContourCount).toBe(3);
    expect(unknownBatch.openContourIds).toEqual([]);
    const expectedTotalMm = 2 * (216 + 90) + 2 * (100 + 82) + 2 * (100 + 48); // 612 + 364 + 296 = 1272 mm
    expect(unknownBatch.totalRuleLengthMm).toBeCloseTo(expectedTotalMm, 9);
    expect(unknownBatch.totalRuleLengthIn).toBeCloseTo(expectedTotalMm / 25.4, 9);
    expect(unknownBatch.tonnageStatus).toBe('unknown_factor');
    expect(unknownBatch.bedStatus).toBe('unknown_bed');
    expect(unknownBatch.requiredTons).toBeNull();
    expect(unknownBatch.tonnageFactorTonsPerInch).toBeNull();
    expect(unknownBatch.pressChecks).toEqual([]);

    // 2. Caller-supplied press bed dimensions: test 0°, 90° rotation, and exceeds_bed
    const customPresses: readonly ClickerPressSpec[] = [
      { name: 'Compact 20-Ton', capacityTons: 20, bedWidthMm: 100, bedHeightMm: 220 }, // 216 x 90 fits at 90 deg!
      { name: 'Herman Schwabe 40-Ton (Test Envelope)', capacityTons: 40, bedWidthMm: 500, bedHeightMm: 300 },
    ];

    // Single outer wallet panel (216 x 90 mm): requires 90° rotation on 100x220 bed, 0° fit on 500x300 bed
    const singleRotated = exportClickerDie(walletBatch[0]!, {
      tonnageFactorTonsPerInch: 0.5,
      presses: customPresses,
    });
    expect(singleRotated.ok).toBe(true);
    expect(singleRotated.report.bedStatus).toBe('fits_bed');
    expect(singleRotated.report.pressChecks[0]!.bedStatus).toBe('fits_bed');
    expect(singleRotated.report.pressChecks[0]!.fitsBed).toBe(true);
    expect(singleRotated.report.pressChecks[0]!.requires90DegRotation).toBe(true);
    expect(singleRotated.report.pressChecks[1]!.bedStatus).toBe('fits_bed');
    expect(singleRotated.report.pressChecks[1]!.fitsBed).toBe(true);
    expect(singleRotated.report.pressChecks[1]!.requires90DegRotation).toBe(false);

    // Bed-status works even when tonnageFactorTonsPerInch is omitted (while keeping pressChecks: [])
    const bedOnlyNoFactor = exportClickerDie(walletBatch[0]!, { presses: customPresses });
    expect(bedOnlyNoFactor.report.bedStatus).toBe('fits_bed');
    expect(bedOnlyNoFactor.report.tonnageStatus).toBe('unknown_factor');
    expect(bedOnlyNoFactor.report.pressChecks).toEqual([]);

    // Oversized die (belt 1104.9 x 38.1 mm) exceeds 500 x 300 bed -> exceeds_bed
    const oversizedBelt = exportClickerDie(makeLg1BeltDoc(), {
      tonnageFactorTonsPerInch: 0.2,
      presses: customPresses,
    });
    expect(oversizedBelt.report.bedStatus).toBe('exceeds_bed');
    expect(oversizedBelt.report.pressChecks.every((p) => p.bedStatus === 'exceeds_bed')).toBe(true);
    expect(oversizedBelt.report.pressChecks.every((p) => p.fitsBed === false)).toBe(true);

    // 3. Batch tonnage split: 1272 mm = 50.0787 in; at 0.55 tons/in => 27.54 tons -> exceeds 20-ton, fits 40-ton Herman Schwabe
    const splitBatch = validateClickerDieBatch(walletBatch, {
      tonnageFactorTonsPerInch: 0.55,
      presses: customPresses,
    });
    expect(splitBatch.tonnageStatus).toBe('within_capacity');
    expect(splitBatch.requiredTons).toBeCloseTo((expectedTotalMm / 25.4) * 0.55, 6);
    expect(splitBatch.pressChecks[0]!.fits).toBe(false); // 20-ton exceeded
    expect(splitBatch.pressChecks[0]!.marginTons).toBeLessThan(0);
    expect(splitBatch.pressChecks[1]!.fits).toBe(true); // 40-ton Herman Schwabe fits
    expect(splitBatch.pressChecks[1]!.marginTons).toBeGreaterThan(0);
    expect(splitBatch.bedStatus).toBe('fits_bed'); // Aggregate 440 x 90 fits 500 x 300 bed

    // 4. Batch exceeding 40-ton Herman Schwabe -> exceeds_capacity
    const overloadedBatch = validateClickerDieBatch(walletBatch, {
      tonnageFactorTonsPerInch: 1.0, // ~50.08 tons > 40 tons
    });
    expect(overloadedBatch.tonnageStatus).toBe('exceeds_capacity');
    expect(overloadedBatch.pressChecks.every((p) => !p.fits)).toBe(true);

    // 5. Edge traps: invalid tonnage factor & invalid press bed throw RangeError; open contour fails batch
    expect(() => validateClickerDieBatch(walletBatch, { tonnageFactorTonsPerInch: 0 })).toThrow(RangeError);
    expect(() => validateClickerDieBatch(walletBatch, { tonnageFactorTonsPerInch: Number.NaN })).toThrow(RangeError);
    expect(() =>
      exportClickerDie(walletBatch[0]!, {
        presses: [{ name: 'Bad Bed', capacityTons: 20, bedWidthMm: -10, bedHeightMm: 100 }],
      }),
    ).toThrow(RangeError);

    const brokenDoc: Export2DDocument = {
      name: 'broken-die',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [50, 20] },
      layers: [
        {
          operation: 'cut',
          name: 'CUT',
          contours: [
            {
              id: 'open-cut-loop',
              role: 'outer',
              closed: false,
              nestingDepth: 0,
              curves: [{ kind: 'line', start: [0, 0], end: [50, 20] }],
            },
          ],
        },
      ],
    };
    const failedBatch = validateClickerDieBatch([walletBatch[0]!, brokenDoc]);
    expect(failedBatch.ok).toBe(false);
    expect(failedBatch.openContourIds).toEqual(['open-cut-loop']);
    expect(failedBatch.diagnostics.some((d) => d.code === 'OPEN_CUT_CONTOUR')).toBe(true);
  });
});
