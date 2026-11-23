import { describe, expect, it } from 'vitest';
import {
  createRectangleSketchPrimitives,
  type SketchEntity,
} from '../src/sketch/sketch-schema.js';
import { extractSketchProfiles } from '../src/sketch/profile-extractor.js';
import { PRECISION_PROFILES } from '../src/precision/precision-profile.js';

describe('DCEL Closed-Loop Profile Extractor (M2.2)', () => {
  const machTol = PRECISION_PROFILES.machining.loopWeldToleranceMm;
  const horologyTol = PRECISION_PROFILES.horology.loopWeldToleranceMm;

  it('splits a rectangle with an interior T-junction line into 2 exact regions (< 1e-9 mm^2)', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 40, 20, { idPrefix: 'r' });
    // Vertical interior line from x=15, y=0 to x=15, y=20 (T-junctions on bottom & top edges)
    // plus a dangling line extending outside to verify pruning.
    const entities: SketchEntity[] = [
      ...rect.entities,
      { id: 'split-p0', kind: 'point', x: 15, y: 0, construction: false },
      { id: 'split-p1', kind: 'point', x: 15, y: 20, construction: false },
      { id: 'split-line', kind: 'line', startPointId: 'split-p0', endPointId: 'split-p1', construction: false },
      { id: 'dangle-p', kind: 'point', x: 55, y: 10, construction: false },
      { id: 'dangle-line', kind: 'line', startPointId: rect.pointIds[1], endPointId: 'dangle-p', construction: false },
    ];

    const regions = extractSketchProfiles(entities, machTol);
    expect(regions).toHaveLength(2);

    const areas = regions.map((r) => r.area).sort((a, b) => a - b);
    expect(Math.abs(areas[0]! - 300)).toBeLessThan(1e-9);
    expect(Math.abs(areas[1]! - 500)).toBeLessThan(1e-9);
    expect(Math.abs(areas[0]! + areas[1]! - 800)).toBeLessThan(1e-9);

    for (const region of regions) {
      expect(region.outerLoop.signedArea).toBeGreaterThan(0);
      expect(region.holeLoops).toHaveLength(0);
      expect(region.depth).toBe(0);
    }
  });

  it('ignores construction geometry such as a construction diagonal inside a rectangle', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 30, 20, { idPrefix: 'c' });
    const entities: SketchEntity[] = [
      ...rect.entities,
      {
        id: 'diag',
        kind: 'line',
        startPointId: rect.pointIds[0],
        endPointId: rect.pointIds[2],
        construction: true,
      },
    ];

    const regions = extractSketchProfiles(entities, machTol);
    expect(regions).toHaveLength(1);
    expect(Math.abs(regions[0]!.area - 600)).toBeLessThan(1e-9);
    expect(regions[0]!.holeLoops).toHaveLength(0);
  });

  it('extracts a 40x30 mm bolt plate with 2 inner r=3 mm holes as 1 region with 2 CW holes', () => {
    const rect = createRectangleSketchPrimitives([0, 0], 40, 30, { idPrefix: 'bp' });
    const entities: SketchEntity[] = [
      ...rect.entities,
      { id: 'h1-c', kind: 'point', x: 10, y: 15, construction: false },
      { id: 'h1', kind: 'circle', centerPointId: 'h1-c', radius: 3, construction: false },
      { id: 'h2-c', kind: 'point', x: 30, y: 15, construction: false },
      { id: 'h2', kind: 'circle', centerPointId: 'h2-c', radius: 3, construction: false },
    ];

    const regions = extractSketchProfiles(entities, machTol);
    expect(regions).toHaveLength(1);

    const plate = regions[0]!;
    expect(plate.depth).toBe(0);
    expect(plate.outerLoop.signedArea).toBeGreaterThan(0);
    expect(Math.abs(plate.outerLoop.signedArea - 1200)).toBeLessThan(1e-9);
    expect(plate.holeLoops).toHaveLength(2);
    for (const hole of plate.holeLoops) {
      expect(hole.signedArea).toBeLessThan(0);
      expect(Math.abs(hole.signedArea + 9 * Math.PI)).toBeLessThan(1e-9);
      expect(hole.segments).toHaveLength(1);
      expect(hole.segments[0]!.kind).toBe('circle');
      if (hole.segments[0]!.kind === 'circle') {
        expect(hole.segments[0]!.ccw).toBe(false);
      }
    }
    const expectedNetArea = 1200 - 18 * Math.PI;
    expect(Math.abs(plate.area - expectedNetArea)).toBeLessThan(1e-9);
  });

  it('extracts concentric rings (R=20, r=10, inner island r=4) into 2 even-depth regions with strict winding', () => {
    const entities: SketchEntity[] = [
      { id: 'c0', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'outer', kind: 'circle', centerPointId: 'c0', radius: 20, construction: false },
      { id: 'mid', kind: 'circle', centerPointId: 'c0', radius: 10, construction: false },
      { id: 'inner', kind: 'circle', centerPointId: 'c0', radius: 4, construction: false },
    ];

    const regions = extractSketchProfiles(entities, horologyTol);
    expect(regions).toHaveLength(2);

    const annulus = regions.find((r) => r.depth === 0);
    const island = regions.find((r) => r.depth === 2);
    expect(annulus).toBeDefined();
    expect(island).toBeDefined();

    expect(annulus!.outerLoop.signedArea).toBeGreaterThan(0);
    expect(annulus!.holeLoops).toHaveLength(1);
    expect(annulus!.holeLoops[0]!.signedArea).toBeLessThan(0);
    expect(Math.abs(annulus!.area - (400 - 100) * Math.PI)).toBeLessThan(1e-9);

    expect(island!.outerLoop.signedArea).toBeGreaterThan(0);
    expect(island!.holeLoops).toHaveLength(0);
    expect(Math.abs(island!.area - 16 * Math.PI)).toBeLessThan(1e-9);
  });

  it('extracts a tangent stadium slot (2 parallel 20mm lines + 2 R=5mm tangent arcs) with area 200 + 25π (< 1e-9 mm^2)', () => {
    const entities: SketchEntity[] = [
      { id: 'p0', kind: 'point', x: -10, y: -5, construction: false },
      { id: 'p1', kind: 'point', x: 10, y: -5, construction: false },
      { id: 'p2', kind: 'point', x: 10, y: 5, construction: false },
      { id: 'p3', kind: 'point', x: -10, y: 5, construction: false },
      { id: 'cr', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'cl', kind: 'point', x: -10, y: 0, construction: false },
      { id: 'l-bot', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
      {
        id: 'arc-r',
        kind: 'arc',
        centerPointId: 'cr',
        startPointId: 'p1',
        endPointId: 'p2',
        radius: 5,
        ccw: true,
        construction: false,
      },
      { id: 'l-top', kind: 'line', startPointId: 'p2', endPointId: 'p3', construction: false },
      {
        id: 'arc-l',
        kind: 'arc',
        centerPointId: 'cl',
        startPointId: 'p3',
        endPointId: 'p0',
        radius: 5,
        ccw: true,
        construction: false,
      },
    ];

    const regions = extractSketchProfiles(entities, machTol);
    expect(regions).toHaveLength(1);

    const stadium = regions[0]!;
    expect(stadium.depth).toBe(0);
    expect(stadium.holeLoops).toHaveLength(0);
    expect(stadium.outerLoop.segments).toHaveLength(4);
    expect(stadium.outerLoop.signedArea).toBeGreaterThan(0);

    const expectedArea = 200 + 25 * Math.PI;
    expect(Math.abs(stadium.area - expectedArea)).toBeLessThan(1e-9);
    expect(Math.abs(stadium.outerLoop.boundingBox2D.min[0] - -15)).toBeLessThan(1e-9);
    expect(Math.abs(stadium.outerLoop.boundingBox2D.max[0] - 15)).toBeLessThan(1e-9);
    expect(Math.abs(stadium.outerLoop.boundingBox2D.min[1] - -5)).toBeLessThan(1e-9);
    expect(Math.abs(stadium.outerLoop.boundingBox2D.max[1] - 5)).toBeLessThan(1e-9);
  });
});
