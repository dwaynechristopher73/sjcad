/**
 * Live end-to-end `@sjcad/leather` -> `@sjcad/interchange` integration suite for Golden Projects `LG-1`..`LG-5`.
 *
 * Lives inside `packages/leather/tests/interchange/` (not `packages/interchange/**`) to guarantee
 * a strictly acyclic workspace dependency graph (`@sjcad/leather -> @sjcad/interchange -> @sjcad/kernel`).
 */

import { describe, expect, it } from 'vitest';
import {
  auditDxf,
  exportClickerDie,
  exportTiled2D,
  exportToDxf,
  exportToSvg,
} from '@sjcad/interchange';
import { validateClickerDieBatch } from '../../../interchange/src/2d/clicker-die.js';
import { exportToHpgl, parseHpgl } from '../../../interchange/src/2d/hpgl-exporter.js';
import {
  buildBeltPattern,
  buildGussetPattern,
  buildWalletPatterns,
  buildWatchStrapPatterns,
  DEFAULT_LEATHER_LAYER_MAPPING,
  leatherPatternToExport2DDocument,
  unrollSurface,
  type LeatherPattern2D,
  type Point2D,
  type TriangulatedSurfaceMesh,
} from '../../src/index.js';

function buildDoublyCurvedHolsterMesh(): TriangulatedSurfaceMesh {
  // Parametric shallow molded holster shell over a curved blank (140 x 100 mm, mild dome curvature)
  const nx = 10;
  const ny = 8;
  const widthMm = 140;
  const heightMm = 100;
  const domeHeightMm = 12;

  const vertices: number[] = [];
  for (let j = 0; j <= ny; j += 1) {
    const v = j / ny;
    const y = (v - 0.5) * heightMm;
    for (let i = 0; i <= nx; i += 1) {
      const u = i / nx;
      const x = (u - 0.5) * widthMm;
      const z = domeHeightMm * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      vertices.push(x, y, z);
    }
  }

  const tris: number[] = [];
  const rowStride = nx + 1;
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const a = j * rowStride + i;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      tris.push(a, b, d, a, d, c);
    }
  }

  return {
    kind: 'mesh',
    patternId: 'lg4-holster-shell',
    vertices3D: new Float64Array(vertices),
    triangles: new Uint32Array(tris),
    grainDirection3D: [1, 0, 0],
  };
}

function assertHpglBackplotBoundsMatch(
  docBounds: { readonly min: readonly [number, number]; readonly max: readonly [number, number] },
  hpglContent: string,
  toleranceMm = 0.05,
): void {
  const parsed = parseHpgl(hpglContent);
  expect(parsed.errors).toEqual([]);
  expect(parsed.hasInit).toBe(true);
  expect(parsed.hasAbsoluteMode).toBe(true);
  expect(parsed.endsWithPenPark).toBe(true);
  expect(parsed.strokes.length).toBeGreaterThan(0);

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const stroke of parsed.strokes) {
    for (const pt of stroke.pointsMm) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }

  const expectedW = docBounds.max[0] - docBounds.min[0];
  const expectedH = docBounds.max[1] - docBounds.min[1];
  const actualW = maxX - minX;
  const actualH = maxY - minY;
  expect(Math.abs(actualW - expectedW)).toBeLessThanOrEqual(toleranceMm);
  expect(Math.abs(actualH - expectedH)).toBeLessThanOrEqual(toleranceMm);
}

describe('LG-1..LG-5 End-to-End @sjcad/leather -> @sjcad/interchange Production Pipeline', () => {
  it('LG-1: live buildBeltPattern (US 44 heavy-gun belt) -> SVG, DXF AC1009/AC1015, Tiled Laser Export, Clicker-Die, and HPGL', () => {
    const belt = buildBeltPattern({
      sizeSystem: 'US',
      sizeValue: 44,
      widthMm: 38.1,
      stylePreset: 'heavy-gun',
      holeShape: 'oval-teardrop',
      tipShape: 'english-point',
      keeperLayout: 'fixed-between-fasteners',
    });

    const doc = leatherPatternToExport2DDocument([belt.primaryPattern], {
      name: 'LG-1-us44-belt',
      includeAlignmentNotches: false,
    });

    // 1. LightBurn SVG
    const svg = exportToSvg(doc, { marginMm: 5 });
    expect(svg.content).toContain('<svg ');
    expect(svg.content).toContain('data-operation="cut"');
    expect(svg.content).toContain('data-operation="stitch"');

    // 2. DXF R12 & R2000+
    expect(auditDxf(exportToDxf(doc, { version: 'AC1009' }).content).errors).toEqual([]);
    expect(auditDxf(exportToDxf(doc, { version: 'AC1015' }).content).errors).toEqual([]);

    // 3. Tiled Laser Export across 1016 x 610 mm bed (size 44 = 1308.1 mm > 1016 mm -> 2 tiles)
    const tiled = exportTiled2D(doc, { bedWidthMm: 1016, bedHeightMm: 610, overlapMm: 20 });
    expect(tiled.exceededBed).toBe(true);
    expect(tiled.tiles.length).toBeGreaterThanOrEqual(2);
    for (const tile of tiled.tiles) {
      expect(auditDxf(tile.dxf.content).errors).toEqual([]);
    }

    // 4. Clicker-Die: 0 open endpoints, 0.00 mm kerf enforced, valid rule length, honest unknown_factor
    const die = exportClickerDie(doc);
    expect(die.ok).toBe(true);
    expect(die.report.kerfEnforcedMm).toBe(0);
    expect(die.report.openContourIds).toEqual([]);
    expect(die.report.totalRuleLengthMm).toBeGreaterThan(2600);
    expect(die.report.tonnageStatus).toBe('unknown_factor');
    expect(die.report.bedStatus).toBe('unknown_bed');

    // 5. HPGL back-plot dimensional fidelity within 0.05 mm
    const hpgl = exportToHpgl(doc);
    assertHpglBackplotBoundsMatch(doc.bounds, hpgl.content, 0.05);
  });

  it('LG-2: live buildWalletPatterns (multi-panel bifold) -> SVG, DXF, HPGL, and multi-die Clicker-Die batch', () => {
    const wallet = buildWalletPatterns({
      style: 'bifold-turned',
      cardSlotsPerSide: 2,
    });
    expect(wallet.panels.length).toBeGreaterThanOrEqual(4);
    expect(wallet.allMatingStitchCountsMatched).toBe(true);

    const panelDocs = wallet.panels.map((panel) =>
      leatherPatternToExport2DDocument([panel], {
        name: panel.name,
        includeAlignmentNotches: false,
      }),
    );

    for (const panelDoc of panelDocs) {
      expect(exportToSvg(panelDoc).content).toContain('<svg ');
      expect(auditDxf(exportToDxf(panelDoc, { version: 'AC1009' }).content).errors).toEqual([]);
      expect(auditDxf(exportToDxf(panelDoc, { version: 'AC1015' }).content).errors).toEqual([]);

      const hpgl = exportToHpgl(panelDoc);
      assertHpglBackplotBoundsMatch(panelDoc.bounds, hpgl.content, 0.05);

      const singleDie = exportClickerDie(panelDoc);
      expect(singleDie.ok).toBe(true);
      expect(singleDie.report.openContourIds).toEqual([]);
      expect(singleDie.report.kerfEnforcedMm).toBe(0);
    }

    // Multi-die batch check across all wallet panels against 20-ton & 40-ton Herman Schwabe presses
    const batchDefault = validateClickerDieBatch(panelDocs);
    expect(batchDefault.ok).toBe(true);
    expect(batchDefault.documentCount).toBe(panelDocs.length);
    expect(batchDefault.openContourIds).toEqual([]);
    expect(batchDefault.tonnageStatus).toBe('unknown_factor');
    expect(batchDefault.bedStatus).toBe('unknown_bed');
    expect(batchDefault.pressChecks).toEqual([]);

    const batchWithFactor = validateClickerDieBatch(panelDocs, { tonnageFactorTonsPerInch: 0.25 });
    expect(batchWithFactor.ok).toBe(true);
    expect(batchWithFactor.tonnageStatus).toBe('within_capacity');
    expect(batchWithFactor.pressChecks).toHaveLength(2);
    expect(batchWithFactor.pressChecks[1]!.pressName).toContain('Herman Schwabe');
    expect(batchWithFactor.pressChecks[1]!.fits).toBe(true);
  });

  it('LG-3: live buildGussetPattern (exterior-flush 120 mm bag gusset) -> SVG, DXF, Clicker-Die, and HPGL', () => {
    const gusset = buildGussetPattern({
      id: 'lg3-dopp-gusset',
      name: 'LG-3 Dopp Gusset',
      parentPoints: [
        [0, 140],
        [0, 0],
        [240, 0],
        [240, 140],
      ],
      constructionKind: 'exterior-flush',
      depthMm: 120,
      leatherThicknessMm: 2.2,
      seamAllowanceMm: 4.0,
      syncStitchSpec: {
        pitch: { kind: 'machine-spi', spi: 6 },
        edgeMarginMm: 4.0,
      },
    });
    expect(gusset.perimeterMismatchMm).toBeLessThanOrEqual(0.05);

    const doc = leatherPatternToExport2DDocument([gusset.pattern], {
      name: 'LG-3-gusset',
      includeAlignmentNotches: false,
    });

    expect(exportToSvg(doc).content).toContain('<svg ');
    expect(auditDxf(exportToDxf(doc, { version: 'AC1009' }).content).errors).toEqual([]);
    expect(auditDxf(exportToDxf(doc, { version: 'AC1015' }).content).errors).toEqual([]);

    const die = exportClickerDie(doc);
    expect(die.ok).toBe(true);
    expect(die.report.kerfEnforcedMm).toBe(0);
    expect(die.report.openContourIds).toEqual([]);

    const hpgl = exportToHpgl(doc);
    assertHpglBackplotBoundsMatch(doc.bounds, hpgl.content, 0.05);
  });

  it('LG-4: live unrollSurface (doubly-curved molded holster Squish) -> LeatherPattern2D -> SVG, DXF, Clicker-Die, and HPGL', () => {
    const mesh = buildDoublyCurvedHolsterMesh();
    const unrolled = unrollSurface(mesh, {
      mode: 'squish-lscm-arap',
      elasticityPreset: 'leather-vegtan',
      precisionProfile: 'leather',
    });
    expect(unrolled.strain.invertedTriangleCount).toBe(0);
    expect(unrolled.outerBoundary.length).toBeGreaterThan(0);

    // Assemble ordered closed flat outer boundary polygon from unrolled boundary edges
    const flatPolygon: Point2D[] = [];
    for (const edge of unrolled.outerBoundary) {
      for (const pt of edge.points) {
        const prev = flatPolygon[flatPolygon.length - 1];
        if (prev === undefined || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) > 1e-6) {
          flatPolygon.push([pt[0], pt[1]]);
        }
      }
    }
    if (
      flatPolygon.length > 1 &&
      Math.hypot(
        flatPolygon[0]![0] - flatPolygon[flatPolygon.length - 1]![0],
        flatPolygon[0]![1] - flatPolygon[flatPolygon.length - 1]![1],
      ) <= 1e-6
    ) {
      flatPolygon.pop();
    }
    expect(flatPolygon.length).toBeGreaterThanOrEqual(4);

    const holsterPattern: LeatherPattern2D = {
      id: 'lg4-holster-flat',
      name: 'LG-4 Molded Holster Flat',
      leatherThicknessMm: 3.4,
      netContour: flatPolygon,
      cutContour: flatPolygon,
      cutHoles: [],
      grainDirectionRad: unrolled.grainAngle2DRad,
      stitchLines: [],
      skivingZones: [],
      hardwareMarkers: [],
      alignmentNotches: [],
      layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    };

    const doc = leatherPatternToExport2DDocument([holsterPattern], {
      name: 'LG-4-holster-flat',
      includeAlignmentNotches: false,
    });

    expect(exportToSvg(doc).content).toContain('<svg ');
    expect(auditDxf(exportToDxf(doc, { version: 'AC1009' }).content).errors).toEqual([]);
    expect(auditDxf(exportToDxf(doc, { version: 'AC1015' }).content).errors).toEqual([]);

    const die = exportClickerDie(doc);
    expect(die.ok).toBe(true);
    expect(die.report.kerfEnforcedMm).toBe(0);
    expect(die.report.openContourIds).toEqual([]);
    expect(die.report.totalRuleLengthMm).toBeGreaterThan(400);

    const hpgl = exportToHpgl(doc);
    assertHpglBackplotBoundsMatch(doc.bounds, hpgl.content, 0.05);

    const hpglDrag = exportToHpgl(doc, {
      knifeCompensation: { mode: 'drag', bladeOffsetMm: 1.0 },
    });
    const parsedDrag = parseHpgl(hpglDrag.content);
    expect(parsedDrag.errors).toEqual([]);
    expect(parsedDrag.endsWithPenPark).toBe(true);
    expect(parsedDrag.strokesByPen[4]!.length).toBeGreaterThanOrEqual(1);
  });

  it('LG-5: live buildWatchStrapPatterns (20/18 mm dress strap) -> SVG, DXF, Clicker-Die batch, and HPGL', () => {
    const strap = buildWatchStrapPatterns({
      style: 'dress-standard',
      lugWidthMm: 20,
      buckleWidthMm: 18,
      paddingMode: 'padded',
      holeShape: 'round-2mm',
      tipShape: 'pointed',
    });

    const strapDocs = strap.patterns.map((pattern) =>
      leatherPatternToExport2DDocument([pattern], {
        name: pattern.name,
        includeAlignmentNotches: false,
      }),
    );

    for (const strapDoc of strapDocs) {
      expect(exportToSvg(strapDoc).content).toContain('<svg ');
      expect(auditDxf(exportToDxf(strapDoc, { version: 'AC1009' }).content).errors).toEqual([]);
      expect(auditDxf(exportToDxf(strapDoc, { version: 'AC1015' }).content).errors).toEqual([]);

      const die = exportClickerDie(strapDoc);
      expect(die.ok).toBe(true);
      expect(die.report.kerfEnforcedMm).toBe(0);
      expect(die.report.openContourIds).toEqual([]);

      const hpgl = exportToHpgl(strapDoc);
      assertHpglBackplotBoundsMatch(strapDoc.bounds, hpgl.content, 0.05);
    }

    const batch = validateClickerDieBatch(strapDocs, { tonnageFactorTonsPerInch: 0.4 });
    expect(batch.ok).toBe(true);
    expect(batch.documentCount).toBe(strap.patterns.length);
    expect(batch.tonnageStatus).toBe('within_capacity');
    expect(batch.pressChecks[0]!.fits).toBe(true); // 20-ton press easily cuts watch strap set
    expect(batch.pressChecks[1]!.fits).toBe(true); // 40-ton Herman Schwabe
  });
});
