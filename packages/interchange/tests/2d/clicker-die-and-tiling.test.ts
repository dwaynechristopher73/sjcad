import { describe, expect, it } from 'vitest';
import {
  auditDxf,
  DEFAULT_LASER_BED_MM,
  exportClickerDie,
  exportTiled2D,
  type Contour2D,
  type Export2DDocument,
} from '../../src/2d/index.js';

function makeClosedRect(id: string, x: number, y: number, w: number, h: number): Contour2D {
  return {
    id,
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [x, y], end: [x + w, y] },
      { kind: 'line', start: [x + w, y], end: [x + w, y + h] },
      { kind: 'line', start: [x + w, y + h], end: [x, y + h] },
      { kind: 'line', start: [x, y + h], end: [x, y] },
    ],
  };
}

describe('Clicker-Die Export (OR-02, OR-11) & Tiled Bed-Exceeding Export (OR-10)', () => {
  it('OR-02 / OR-11: enforces 0.00 mm kerf, emits valid R12/AC1015 die DXF, reports exact cutting-rule length, and reports unknown_factor when tonnage factor is absent', () => {
    const outer = makeClosedRect('wallet-body', 0, 0, 100, 50); // perimeter = 300 mm
    const punchHole: Contour2D = {
      id: 'snap-hole',
      role: 'hole',
      closed: true,
      nestingDepth: 1,
      parentContourId: 'wallet-body',
      curves: [{ kind: 'circle', center: [50, 25], radius: 5 }], // circumference = 10 * PI mm
    };

    const doc: Export2DDocument = {
      name: 'wallet-die',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [100, 50] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [outer, punchHole] }],
    };

    // Pass non-zero kerf to prove strict 0.00 mm enforcement + warning diagnostic
    const res = exportClickerDie(doc, { dxfVersion: 'AC1009', kerfWidthMm: 0.14 });
    expect(res.ok).toBe(true);
    expect(res.dxf).not.toBeNull();
    expect(res.report.kerfEnforcedMm).toBe(0);
    expect(res.report.closedContourCount).toBe(2);
    expect(res.report.openContourIds).toEqual([]);
    expect(res.diagnostics.some((d) => d.code === 'CLICKER_DIE_KERF_FORCED_ZERO')).toBe(true);

    // Exact total cutting-rule length in mm and inches
    const expectedMm = 300 + 10 * Math.PI;
    expect(Math.abs(res.report.totalRuleLengthMm - expectedMm)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(res.report.totalRuleLengthIn - expectedMm / 25.4)).toBeLessThanOrEqual(1e-9);
    expect(res.report.perContourRuleLengths).toHaveLength(2);

    // Missing die-maker tonnage factor MUST report 'unknown_factor' and null requiredTons (never fabricate)
    expect(res.report.tonnageStatus).toBe('unknown_factor');
    expect(res.report.tonnageFactorTonsPerInch).toBeNull();
    expect(res.report.requiredTons).toBeNull();
    expect(res.report.pressChecks).toEqual([]);

    // Structural DXF audit passes cleanly
    const audit = auditDxf(res.dxf!.content);
    expect(audit.errors).toEqual([]);
    expect(audit.version).toBe('AC1009');

    // Caller-supplied die-maker tonnage factor checks against owner's 20-ton & 40-ton Herman Schwabe presses
    const withFactor = exportClickerDie(doc, {
      dxfVersion: 'AC1015',
      tonnageFactorTonsPerInch: 1.5,
    });
    expect(withFactor.ok).toBe(true);
    expect(withFactor.report.tonnageStatus).toBe('within_capacity');
    expect(withFactor.report.requiredTons).toBeCloseTo((expectedMm / 25.4) * 1.5, 6);
    expect(withFactor.report.pressChecks).toHaveLength(2);
    expect(withFactor.report.pressChecks[0]!.fits).toBe(true); // 20-ton press
    expect(withFactor.report.pressChecks[1]!.fits).toBe(true); // 40-ton Herman Schwabe

    // Heavy factor exceeding 40-ton press -> exceeds_capacity
    const overloaded = exportClickerDie(doc, {
      dxfVersion: 'AC1015',
      tonnageFactorTonsPerInch: 4.0,
    });
    expect(overloaded.report.tonnageStatus).toBe('exceeds_capacity');
    expect(overloaded.report.pressChecks.every((p) => !p.fits)).toBe(true);
  });

  it('OR-02 edge trap: open contours passed to Clicker-Die export fail with structured OPEN_CUT_CONTOUR diagnostic', () => {
    const openContour: Contour2D = {
      id: 'broken-strap',
      role: 'outer',
      closed: true, // Claims closed, but has a 2 mm endpoint gap!
      nestingDepth: 0,
      curves: [
        { kind: 'line', start: [0, 0], end: [50, 0] },
        { kind: 'line', start: [50, 0], end: [50, 20] },
        { kind: 'line', start: [50, 20], end: [2, 0] },
      ],
    };

    const doc: Export2DDocument = {
      name: 'open-die',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [50, 20] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [openContour] }],
    };

    const res = exportClickerDie(doc);
    expect(res.ok).toBe(false);
    expect(res.dxf).toBeNull();
    expect(res.report.openContourIds).toEqual(['broken-strap']);
    expect(res.diagnostics).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          severity: 'error',
          code: 'OPEN_CUT_CONTOUR',
          contourId: 'broken-strap',
        }),
      ]),
    );
  });

  it('OR-10: splits a size-60 belt (1714.5 x 38.1 mm) cleanly across default 1016 x 610 mm laser bed with shared registration marks', () => {
    expect(DEFAULT_LASER_BED_MM.widthMm).toBe(1016);
    expect(DEFAULT_LASER_BED_MM.heightMm).toBe(610);

    const beltLengthMm = 1714.5; // US size 60 belt (REFERENCE-SPECS.md §1.2)
    const beltWidthMm = 38.1;    // 1.5 in belt
    const beltOuter = makeClosedRect('belt-60-outer', 0, 0, beltLengthMm, beltWidthMm);

    // 5 sizing holes at 1 in (25.4 mm) pitch near tip
    const beltHoles: Contour2D[] = [0, 1, 2, 3, 4].map((i) => ({
      id: `belt-hole-${String(i)}`,
      role: 'hole',
      closed: true,
      nestingDepth: 1,
      parentContourId: 'belt-60-outer',
      curves: [{ kind: 'circle', center: [1473.2 + i * 25.4, beltWidthMm / 2], radius: 2.4 }],
    }));

    const stitchTop: Contour2D = {
      id: 'stitch-top',
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [{ kind: 'line', start: [10, beltWidthMm - 3.5], end: [beltLengthMm - 10, beltWidthMm - 3.5] }],
    };

    const beltDoc: Export2DDocument = {
      name: 'size-60-belt',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [beltLengthMm, beltWidthMm] },
      layers: [
        { operation: 'cut', name: 'CUT', contours: [beltOuter, ...beltHoles] },
        { operation: 'stitch', name: 'STITCH', contours: [stitchTop] },
      ],
    };

    const tiled = exportTiled2D(beltDoc, {
      bedWidthMm: 1016,
      bedHeightMm: 610,
      overlapMm: 20,
      tileMarginMm: 5,
      kerf: { kerfWidthMm: 0.14 },
    });

    expect(tiled.exceededBed).toBe(true);
    expect(tiled.totalCols).toBe(2);
    expect(tiled.totalRows).toBe(1);
    expect(tiled.tiles).toHaveLength(2);
    expect(tiled.diagnostics.some((d) => d.code === 'TILE_PART_EXCEEDS_BED')).toBe(true);

    // Every tile fits strictly inside the 1016 x 610 mm laser bed and emits valid SVG + DXF
    for (const tile of tiled.tiles) {
      const tileW = tile.globalWindowMm.max[0] - tile.globalWindowMm.min[0];
      const tileH = tile.globalWindowMm.max[1] - tile.globalWindowMm.min[1];
      expect(tileW).toBeLessThanOrEqual(1016);
      expect(tileH).toBeLessThanOrEqual(610);

      expect(tile.svg.content).toContain('<svg ');
      expect(tile.svg.content).toContain('data-operation="construction"');
      expect(tile.svg.content).toContain('id="reg-mark-0-h"');

      const dxfAudit = auditDxf(tile.dxf.content);
      expect(dxfAudit.errors).toEqual([]);
      expect(dxfAudit.ok).toBe(true);
    }

    // Tile 0 and Tile 1 share exact identical global registration cross-hair coordinates in the 20 mm overlap band
    const tile0 = tiled.tiles[0]!;
    const tile1 = tiled.tiles[1]!;
    expect(tile0.registrationPointsGlobalMm).toHaveLength(2);
    expect(tile1.registrationPointsGlobalMm).toHaveLength(2);
    expect(tile1.registrationPointsGlobalMm).toEqual(tile0.registrationPointsGlobalMm);

    // Registration X coordinate lies strictly inside the overlap [tile1.minX, tile0.maxX]
    const overlapStart = tile1.globalWindowMm.min[0];
    const overlapEnd = tile0.globalWindowMm.max[0];
    expect(overlapEnd - overlapStart).toBeCloseTo(20, 4);
    for (const pt of tile0.registrationPointsGlobalMm) {
      expect(pt[0]).toBeGreaterThan(overlapStart);
      expect(pt[0]).toBeLessThan(overlapEnd);
    }

    // Verify 2D tiling (both width and height exceeding bed) and single-tile pass-through
    const bigPanelDoc: Export2DDocument = {
      name: 'hide-panel',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [1500, 900] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [makeClosedRect('panel', 0, 0, 1500, 900)] }],
    };
    const tiled2d = exportTiled2D(bigPanelDoc);
    expect(tiled2d.exceededBed).toBe(true);
    expect(tiled2d.totalCols).toBe(2);
    expect(tiled2d.totalRows).toBe(2);
    expect(tiled2d.tiles).toHaveLength(4);

    const smallDoc: Export2DDocument = {
      name: 'small-card',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [95, 60] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [makeClosedRect('card', 0, 0, 95, 60)] }],
    };
    const single = exportTiled2D(smallDoc);
    expect(single.exceededBed).toBe(false);
    expect(single.tiles).toHaveLength(1);
    expect(single.tiles[0]!.registrationPointsGlobalMm).toEqual([]);
  });
});
