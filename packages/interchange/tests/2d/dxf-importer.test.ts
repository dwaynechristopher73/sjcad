import { describe, expect, it } from 'vitest';
import {
  extractSketchProfiles,
  type SketchArcEntity,
  type SketchCircleEntity,
  type SketchEntity,
  type SketchLineEntity,
  type SketchPointEntity,
} from '@sjcad/kernel';
import {
  exportToDxf,
  importDxfToSketch,
  type Export2DDocument,
} from '../../src/2d/index.js';

function getPointMap(entities: readonly SketchEntity[]): Map<string, SketchPointEntity> {
  const map = new Map<string, SketchPointEntity>();
  for (const e of entities) {
    if (e.kind === 'point') {
      map.set(e.id, e);
    }
  }
  return map;
}

function makeRawDxf(insunits: number | null, entityLines: readonly string[]): string {
  const header: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1015'];
  if (insunits !== null) {
    header.push('9', '$INSUNITS', '70', String(insunits));
  }
  header.push('0', 'ENDSEC');
  return [
    ...header,
    '0',
    'SECTION',
    '2',
    'ENTITIES',
    ...entityLines,
    '0',
    'ENDSEC',
    '0',
    'EOF',
    '',
  ].join('\n');
}

interface FixtureCase {
  readonly id: string;
  readonly dxf: string;
  readonly verify: (res: ReturnType<typeof importDxfToSketch>) => number; // returns max geometric error in mm
}

function build20CaseCorpus(): readonly FixtureCase[] {
  const cases: FixtureCase[] = [];

  // 1. Single LINE in mm ($INSUNITS=4)
  cases.push({
    id: '01-line-mm',
    dxf: makeRawDxf(4, ['0', 'LINE', '8', 'CUT', '10', '1.25', '20', '2.5', '11', '31.25', '21', '42.5']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('mm');
      const pts = getPointMap(res.entities);
      const lines = res.entities.filter((e): e is SketchLineEntity => e.kind === 'line');
      expect(lines).toHaveLength(1);
      const p0 = pts.get(lines[0]!.startPointId)!;
      const p1 = pts.get(lines[0]!.endPointId)!;
      return Math.max(
        Math.hypot(p0.x - 1.25, p0.y - 2.5),
        Math.hypot(p1.x - 31.25, p1.y - 42.5),
      );
    },
  });

  // 2. Single LINE in inches ($INSUNITS=1 -> x 25.4 mm)
  cases.push({
    id: '02-line-inches',
    dxf: makeRawDxf(1, ['0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '2.0', '21', '1.5']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('in');
      expect(res.scaleToMm).toBeCloseTo(25.4, 12);
      const pts = getPointMap(res.entities);
      const lines = res.entities.filter((e): e is SketchLineEntity => e.kind === 'line');
      expect(lines).toHaveLength(1);
      const p1 = pts.get(lines[0]!.endPointId)!;
      return Math.hypot(p1.x - 50.8, p1.y - 38.1);
    },
  });

  // 3. CIRCLE in mm
  cases.push({
    id: '03-circle-mm',
    dxf: makeRawDxf(4, ['0', 'CIRCLE', '8', 'CUT', '10', '12.5', '20', '-7.25', '40', '8.75']),
    verify: (res) => {
      const pts = getPointMap(res.entities);
      const circles = res.entities.filter((e): e is SketchCircleEntity => e.kind === 'circle');
      expect(circles).toHaveLength(1);
      const c = pts.get(circles[0]!.centerPointId)!;
      return Math.max(Math.hypot(c.x - 12.5, c.y + 7.25), Math.abs(circles[0]!.radius - 8.75));
    },
  });

  // 4. CIRCLE in inches ($INSUNITS=1)
  cases.push({
    id: '04-circle-inches',
    dxf: makeRawDxf(1, ['0', 'CIRCLE', '8', 'CUT', '10', '1.0', '20', '0.5', '40', '0.25']),
    verify: (res) => {
      const pts = getPointMap(res.entities);
      const circles = res.entities.filter((e): e is SketchCircleEntity => e.kind === 'circle');
      expect(circles).toHaveLength(1);
      const c = pts.get(circles[0]!.centerPointId)!;
      return Math.max(Math.hypot(c.x - 25.4, c.y - 12.7), Math.abs(circles[0]!.radius - 6.35));
    },
  });

  // 5. CCW Quarter ARC
  cases.push({
    id: '05-arc-quarter',
    dxf: makeRawDxf(4, ['0', 'ARC', '8', 'CUT', '10', '10', '20', '20', '40', '5', '50', '0', '51', '90']),
    verify: (res) => {
      const pts = getPointMap(res.entities);
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      expect(arcs).toHaveLength(1);
      const a = arcs[0]!;
      expect(a.ccw).toBe(true);
      const s = pts.get(a.startPointId)!;
      const e = pts.get(a.endPointId)!;
      return Math.max(
        Math.hypot(s.x - 15, s.y - 20),
        Math.hypot(e.x - 10, e.y - 25),
        Math.abs(a.radius - 5),
      );
    },
  });

  // 6. ARC wrapping across 0 degrees (270 -> 90 deg)
  cases.push({
    id: '06-arc-wrap',
    dxf: makeRawDxf(4, ['0', 'ARC', '8', 'CUT', '10', '0', '20', '0', '40', '10', '50', '270', '51', '90']),
    verify: (res) => {
      const pts = getPointMap(res.entities);
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      expect(arcs).toHaveLength(1);
      const s = pts.get(arcs[0]!.startPointId)!;
      const e = pts.get(arcs[0]!.endPointId)!;
      return Math.max(Math.hypot(s.x - 0, s.y + 10), Math.hypot(e.x - 0, e.y - 10));
    },
  });

  // 7. Closed LWPOLYLINE rectangle -> forms valid closed profile in @sjcad/kernel
  cases.push({
    id: '07-lwpoly-closed-rect',
    dxf: makeRawDxf(4, [
      '0', 'LWPOLYLINE', '8', 'CUT', '90', '4', '70', '1',
      '10', '0', '20', '0',
      '10', '50', '20', '0',
      '10', '50', '20', '30',
      '10', '0', '20', '30',
    ]),
    verify: (res) => {
      const lines = res.entities.filter((e) => e.kind === 'line');
      expect(lines).toHaveLength(4);
      const profiles = extractSketchProfiles(res.entities, 1e-4);
      expect(profiles).toHaveLength(1);
      return Math.abs(profiles[0]!.area - 1500);
    },
  });

  // 8. Open LWPOLYLINE zigzag
  cases.push({
    id: '08-lwpoly-open',
    dxf: makeRawDxf(4, [
      '0', 'LWPOLYLINE', '8', 'SCORE', '90', '3', '70', '0',
      '10', '0', '20', '0',
      '10', '10', '20', '5',
      '10', '20', '20', '0',
    ]),
    verify: (res) => {
      const lines = res.entities.filter((e): e is SketchLineEntity => e.kind === 'line');
      expect(lines).toHaveLength(2);
      // Shared middle point welded cleanly
      expect(lines[0]!.endPointId).toBe(lines[1]!.startPointId);
      const pts = getPointMap(res.entities);
      const mid = pts.get(lines[0]!.endPointId)!;
      return Math.hypot(mid.x - 10, mid.y - 5);
    },
  });

  // 9. LWPOLYLINE with positive semicircular bulge (b = 1 -> 180 deg CCW)
  cases.push({
    id: '09-lwpoly-bulge-ccw',
    dxf: makeRawDxf(4, [
      '0', 'LWPOLYLINE', '8', 'CUT', '90', '2', '70', '1',
      '10', '0', '20', '0', '42', '1',
      '10', '20', '20', '0', '42', '1',
    ]),
    verify: (res) => {
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      expect(arcs).toHaveLength(2);
      const pts = getPointMap(res.entities);
      const c0 = pts.get(arcs[0]!.centerPointId)!;
      return Math.max(Math.hypot(c0.x - 10, c0.y - 0), Math.abs(arcs[0]!.radius - 10));
    },
  });

  // 10. LWPOLYLINE with negative 90-degree CW bulge (b = -(sqrt(2) - 1))
  cases.push({
    id: '10-lwpoly-bulge-cw-90',
    dxf: makeRawDxf(4, [
      '0', 'LWPOLYLINE', '8', 'CUT', '90', '2', '70', '0',
      '10', '0', '20', '10', '42', String(-(Math.SQRT2 - 1)),
      '10', '10', '20', '0',
    ]),
    verify: (res) => {
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      expect(arcs).toHaveLength(1);
      expect(arcs[0]!.ccw).toBe(false);
      const pts = getPointMap(res.entities);
      const c = pts.get(arcs[0]!.centerPointId)!;
      return Math.max(Math.hypot(c.x - 0, c.y - 0), Math.abs(arcs[0]!.radius - 10));
    },
  });

  // 11. R12 POLYLINE / VERTEX / SEQEND closed triangle
  cases.push({
    id: '11-r12-polyline-triangle',
    dxf: makeRawDxf(4, [
      '0', 'POLYLINE', '8', 'CUT', '66', '1', '70', '1',
      '0', 'VERTEX', '8', 'CUT', '10', '0', '20', '0',
      '0', 'VERTEX', '8', 'CUT', '10', '10', '20', '0',
      '0', 'VERTEX', '8', 'CUT', '10', '5', '20', '8',
      '0', 'SEQEND', '8', 'CUT',
    ]),
    verify: (res) => {
      const profiles = extractSketchProfiles(res.entities, 1e-4);
      expect(profiles).toHaveLength(1);
      return Math.abs(profiles[0]!.area - 40);
    },
  });

  // 12. R12 POLYLINE with rounded-slot bulges
  cases.push({
    id: '12-r12-polyline-slot-bulges',
    dxf: makeRawDxf(4, [
      '0', 'POLYLINE', '8', 'CUT', '66', '1', '70', '1',
      '0', 'VERTEX', '8', 'CUT', '10', '0', '20', '0', '42', '0',
      '0', 'VERTEX', '8', 'CUT', '10', '20', '20', '0', '42', '1',
      '0', 'VERTEX', '8', 'CUT', '10', '20', '20', '10', '42', '0',
      '0', 'VERTEX', '8', 'CUT', '10', '0', '20', '10', '42', '1',
      '0', 'SEQEND', '8', 'CUT',
    ]),
    verify: (res) => {
      const lines = res.entities.filter((e) => e.kind === 'line');
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      expect(lines).toHaveLength(2);
      expect(arcs).toHaveLength(2);
      return Math.max(Math.abs(arcs[0]!.radius - 5), Math.abs(arcs[1]!.radius - 5));
    },
  });

  // 13. Unitless ($INSUNITS=0) surfaces explicit DXF_UNITLESS_ASSUMED_MM warning
  cases.push({
    id: '13-unitless-warning',
    dxf: makeRawDxf(0, ['0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '25', '21', '0']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('unitless');
      expect(res.diagnostics.some((d) => d.code === 'DXF_UNITLESS_ASSUMED_MM')).toBe(true);
      const pts = getPointMap(res.entities);
      const line = res.entities.find((e): e is SketchLineEntity => e.kind === 'line')!;
      return Math.hypot(pts.get(line.endPointId)!.x - 25, pts.get(line.endPointId)!.y);
    },
  });

  // 14. Centimeters ($INSUNITS=5 -> x 10 mm)
  cases.push({
    id: '14-units-cm',
    dxf: makeRawDxf(5, ['0', 'CIRCLE', '8', 'CUT', '10', '3.5', '20', '2.0', '40', '1.2']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('cm');
      const circle = res.entities.find((e): e is SketchCircleEntity => e.kind === 'circle')!;
      const c = getPointMap(res.entities).get(circle.centerPointId)!;
      return Math.max(Math.hypot(c.x - 35, c.y - 20), Math.abs(circle.radius - 12));
    },
  });

  // 15. Meters ($INSUNITS=6 -> x 1000 mm)
  cases.push({
    id: '15-units-meters',
    dxf: makeRawDxf(6, ['0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '0.125', '21', '0']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('m');
      const line = res.entities.find((e): e is SketchLineEntity => e.kind === 'line')!;
      return Math.abs(getPointMap(res.entities).get(line.endPointId)!.x - 125);
    },
  });

  // 16. Feet ($INSUNITS=2 -> x 304.8 mm)
  cases.push({
    id: '16-units-feet',
    dxf: makeRawDxf(2, ['0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '1.0', '21', '0']),
    verify: (res) => {
      expect(res.detectedUnits).toBe('ft');
      const line = res.entities.find((e): e is SketchLineEntity => e.kind === 'line')!;
      return Math.abs(getPointMap(res.entities).get(line.endPointId)!.x - 304.8);
    },
  });

  // 17. Construction layer preservation
  cases.push({
    id: '17-construction-layer',
    dxf: makeRawDxf(4, [
      '0', 'LINE', '8', 'CONSTRUCTION', '10', '0', '20', '0', '11', '10', '21', '10',
      '0', 'LINE', '8', 'CUT', '10', '0', '20', '0', '11', '10', '21', '0',
    ]),
    verify: (res) => {
      const lines = res.entities.filter((e): e is SketchLineEntity => e.kind === 'line');
      expect(lines).toHaveLength(2);
      expect(lines[0]!.construction).toBe(true);
      expect(lines[1]!.construction).toBe(false);
      return 0;
    },
  });

  // 18. Horology micro-scale round-trip via exportToDxf (AC1015, 0.05 mm watch feature)
  const horologyDoc: Export2DDocument = {
    name: 'horology-rt',
    precisionProfile: 'horology',
    units: 'mm',
    bounds: { min: [0, 0], max: [0.05, 0.05] },
    layers: [
      {
        operation: 'cut',
        name: 'CUT',
        contours: [
          {
            id: 'jewel-seat',
            role: 'hole',
            closed: true,
            nestingDepth: 0,
            curves: [{ kind: 'circle', center: [0.025, 0.025], radius: 0.025 }],
          },
        ],
      },
    ],
  };
  cases.push({
    id: '18-horology-ac1015-roundtrip',
    dxf: exportToDxf(horologyDoc, { version: 'AC1015', precisionDigits: 8 }).content,
    verify: (res) => {
      const c = res.entities.find((e): e is SketchCircleEntity => e.kind === 'circle')!;
      const pt = getPointMap(res.entities).get(c.centerPointId)!;
      return Math.max(Math.hypot(pt.x - 0.025, pt.y - 0.025), Math.abs(c.radius - 0.025));
    },
  });

  // 19. Leather macro-scale round-trip via exportToDxf (AC1015, 1714.5 x 38.1 mm belt)
  const beltDoc: Export2DDocument = {
    name: 'belt-rt',
    precisionProfile: 'leather',
    units: 'mm',
    bounds: { min: [0, 0], max: [1714.5, 38.1] },
    layers: [
      {
        operation: 'cut',
        name: 'CUT',
        contours: [
          {
            id: 'belt-outline',
            role: 'outer',
            closed: true,
            nestingDepth: 0,
            curves: [
              { kind: 'line', start: [0, 0], end: [1714.5, 0] },
              { kind: 'line', start: [1714.5, 0], end: [1714.5, 38.1] },
              { kind: 'line', start: [1714.5, 38.1], end: [0, 38.1] },
              { kind: 'line', start: [0, 38.1], end: [0, 0] },
            ],
          },
        ],
      },
    ],
  };
  cases.push({
    id: '19-leather-ac1015-roundtrip',
    dxf: exportToDxf(beltDoc, { version: 'AC1015', precisionDigits: 7 }).content,
    verify: (res) => {
      const profiles = extractSketchProfiles(res.entities, 1e-4);
      expect(profiles).toHaveLength(1);
      const expectedArea = 1714.5 * 38.1;
      // Scale area error back to linear equivalent
      return Math.abs(profiles[0]!.area - expectedArea) / (2 * (1714.5 + 38.1));
    },
  });

  // 20. Full AC1009 (R12) rounded-plate + hole round-trip via exportToDxf
  const roundedPlateDoc: Export2DDocument = {
    name: 'plate-r12-rt',
    precisionProfile: 'machining',
    units: 'mm',
    bounds: { min: [0, 0], max: [60, 20] },
    layers: [
      {
        operation: 'cut',
        name: 'CUT',
        contours: [
          {
            id: 'stadium',
            role: 'outer',
            closed: true,
            nestingDepth: 0,
            curves: [
              { kind: 'line', start: [10, 0], end: [50, 0] },
              { kind: 'arc', center: [50, 10], radius: 10, startAngle: -Math.PI / 2, sweepAngle: Math.PI },
              { kind: 'line', start: [50, 20], end: [10, 20] },
              { kind: 'arc', center: [10, 10], radius: 10, startAngle: Math.PI / 2, sweepAngle: Math.PI },
            ],
          },
          {
            id: 'hole',
            role: 'hole',
            closed: true,
            nestingDepth: 1,
            parentContourId: 'stadium',
            curves: [{ kind: 'circle', center: [30, 10], radius: 4 }],
          },
        ],
      },
    ],
  };
  cases.push({
    id: '20-r12-stadium-hole-roundtrip',
    dxf: exportToDxf(roundedPlateDoc, { version: 'AC1009', precisionDigits: 7 }).content,
    verify: (res) => {
      const circles = res.entities.filter((e): e is SketchCircleEntity => e.kind === 'circle');
      const arcs = res.entities.filter((e): e is SketchArcEntity => e.kind === 'arc');
      const lines = res.entities.filter((e) => e.kind === 'line');
      expect(circles).toHaveLength(1);
      expect(arcs).toHaveLength(2);
      expect(lines).toHaveLength(2);
      const pts = getPointMap(res.entities);
      const hc = pts.get(circles[0]!.centerPointId)!;
      return Math.max(
        Math.hypot(hc.x - 30, hc.y - 10),
        Math.abs(circles[0]!.radius - 4),
        Math.abs(arcs[0]!.radius - 10),
        Math.abs(arcs[1]!.radius - 10),
      );
    },
  });

  return cases;
}

describe('DXF-to-Sketch Importer (G-06, X-11)', () => {
  it('X-11 DXF import to sketch across 20-file fixture corpus achieves <= 1e-6 mm geometry error', () => {
    const corpus = build20CaseCorpus();
    expect(corpus).toHaveLength(20);

    let maxErrorMm = 0;
    for (const fixture of corpus) {
      const result = importDxfToSketch(fixture.dxf, { idPrefix: fixture.id });
      const errMm = fixture.verify(result);
      expect(errMm, `Fixture ${fixture.id} exceeded 1e-6 mm tolerance (got ${String(errMm)} mm)`).toBeLessThanOrEqual(
        1e-6,
      );
      if (errMm > maxErrorMm) {
        maxErrorMm = errMm;
      }
    }
    expect(maxErrorMm).toBeLessThanOrEqual(1e-6);
  });

  it('handles CRLF line endings, malformed entities, and unsupported entity types gracefully', () => {
    const crlfDxf = [
      '0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '99', '0', 'ENDSEC',
      '0', 'SECTION', '2', 'ENTITIES',
      '0', 'LINE', '8', '0', '10', '0', '20', '0', // missing end coords -> malformed
      '0', 'CIRCLE', '8', '0', '10', '5', '20', '5', '40', '-2', // negative radius -> malformed
      '0', 'ELLIPSE', '8', '0', '10', '0', '20', '0', // unsupported
      '0', 'LINE', '8', '0', '10', '0', '20', '0', '11', '10', '21', '0',
      '0', 'ENDSEC', '0', 'EOF',
    ].join('\r\n');

    const res = importDxfToSketch(crlfDxf);
    expect(res.detectedUnits).toBe('unknown');
    expect(res.diagnostics.some((d) => d.code === 'DXF_UNSUPPORTED_INSUNITS')).toBe(true);
    expect(res.diagnostics.filter((d) => d.code === 'DXF_MALFORMED_ENTITY_SKIPPED')).toHaveLength(2);
    expect(res.diagnostics.some((d) => d.code === 'DXF_UNSUPPORTED_ENTITY_SKIPPED')).toBe(true);
    expect(res.entities.filter((e) => e.kind === 'line')).toHaveLength(1);
  });
});
