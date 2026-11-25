import { describe, expect, it } from 'vitest';
import type { PrecisionProfileId } from '@sjcad/kernel';
import {
  approximateCurveWithBiarcs,
  auditDxf,
  exportToDxf,
  getCurveApproxToleranceMm,
  measureCurveApproximationError,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
} from '../../src/2d/index.js';

function buildDxfTestDocument(profile: PrecisionProfileId = 'machining'): Export2DDocument {
  const outer: Contour2D = {
    id: 'outer-part',
    role: 'outer',
    closed: true,
    nestingDepth: 0,
    curves: [
      { kind: 'line', start: [0, 0], end: [40, 0] },
      { kind: 'arc', center: [40, 10], radius: 10, startAngle: -Math.PI / 2, sweepAngle: Math.PI },
      { kind: 'line', start: [40, 20], end: [0, 20] },
      { kind: 'line', start: [0, 20], end: [0, 0] },
    ],
  };

  const hole: Contour2D = {
    id: 'hole-1',
    role: 'hole',
    closed: true,
    nestingDepth: 1,
    parentContourId: 'outer-part',
    curves: [{ kind: 'circle', center: [15, 10], radius: 4 }],
  };

  const splineCurve: Extract<Curve2D, { readonly kind: 'bspline' }> = {
    kind: 'bspline',
    degree: 3,
    poles: [
      [5, 3],
      [15, 17],
      [28, 3],
      [38, 17],
    ],
    knots: [0, 1],
    multiplicities: [4, 4],
    periodic: false,
  };

  const bezierCurve: Extract<Curve2D, { readonly kind: 'cubic-bezier' }> = {
    kind: 'cubic-bezier',
    p0: [4, 16],
    p1: [14, 2],
    p2: [26, 18],
    p3: [36, 4],
  };

  return {
    name: 'dxf-test-part',
    precisionProfile: profile,
    units: 'mm',
    bounds: { min: [0, 0], max: [50, 20] },
    layers: [
      { operation: 'cut', name: 'CUT', contours: [outer, hole] },
      {
        operation: 'score',
        name: 'SCORE',
        contours: [
          { id: 'spline-1', role: 'open', closed: false, nestingDepth: 0, curves: [splineCurve] },
          { id: 'bezier-1', role: 'open', closed: false, nestingDepth: 0, curves: [bezierCurve] },
        ],
      },
      {
        operation: 'engrave',
        name: 'ENGRAVE',
        contours: [
          {
            id: 'arc-1',
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'arc', center: [20, 10], radius: 6, startAngle: 0, sweepAngle: Math.PI / 2 }],
          },
        ],
      },
    ],
    annotations: [
      {
        text: 'REV 1',
        position: [2, 2],
        heightMm: 2.5,
        operation: 'engrave',
      },
    ],
  };
}

describe('R12 (AC1009) & R2000+ (AC1015) DXF Exporter (X-06, K-08)', () => {
  it('X-06 DXF R2000+ (AC1015) and R12 (AC1009) structural audit passes with 0 errors and biarc deviation <= profile chord tolerance', () => {
    const doc = buildDxfTestDocument('machining');

    // 1. AC1015 (R2000+ default)
    const r2000 = exportToDxf(doc, { version: 'AC1015' });
    expect(r2000.mimeType).toBe('application/dxf');
    const r2000Audit = auditDxf(r2000.content);
    expect(r2000Audit.errors).toEqual([]);
    expect(r2000Audit.ok).toBe(true);
    expect(r2000Audit.version).toBe('AC1015');
    expect(r2000Audit.insunits).toBe(4);
    expect(r2000Audit.measurement).toBe(1);
    expect(r2000Audit.entityCounts['LWPOLYLINE']).toBeGreaterThanOrEqual(1);
    expect(r2000Audit.entityCounts['CIRCLE']).toBe(1);
    expect(r2000Audit.entityCounts['SPLINE']).toBe(2);
    expect(r2000Audit.entityCounts['ARC']).toBe(1);
    expect(r2000Audit.uniqueHandleCount).toBeGreaterThan(10);

    // 2. AC1015 inch output units
    const r2000In = exportToDxf(doc, { version: 'AC1015', outputUnits: 'in' });
    const r2000InAudit = auditDxf(r2000In.content);
    expect(r2000InAudit.errors).toEqual([]);
    expect(r2000InAudit.insunits).toBe(1);
    expect(r2000InAudit.measurement).toBe(0);

    // 3. AC1009 (R12 compatibility): zero handles/subclass markers/LWPOLYLINE/SPLINE + automatic spline lowering
    const r12 = exportToDxf(doc, { version: 'AC1009' });
    const r12Audit = auditDxf(r12.content);
    expect(r12Audit.errors).toEqual([]);
    expect(r12Audit.ok).toBe(true);
    expect(r12Audit.version).toBe('AC1009');
    expect(r12Audit.measurement).toBe(1);
    expect(r12Audit.uniqueHandleCount).toBe(0);
    expect(r12Audit.entityCounts['LWPOLYLINE']).toBeUndefined();
    expect(r12Audit.entityCounts['SPLINE']).toBeUndefined();
    expect(r12Audit.entityCounts['POLYLINE']).toBeGreaterThanOrEqual(3);
    expect(r12Audit.entityCounts['CIRCLE']).toBe(1);
    expect(r12.diagnostics.filter((d) => d.code === 'R12_SPLINE_LOWERED')).toHaveLength(2);

    // 4. Biarc lowering accuracy across ALL 3 PrecisionProfiles (horology, machining, leather)
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];
    const cubic: Extract<Curve2D, { readonly kind: 'cubic-bezier' }> = {
      kind: 'cubic-bezier',
      p0: [0, 0],
      p1: [15, 25],
      p2: [35, -10],
      p3: [50, 15],
    };
    const bspline: Extract<Curve2D, { readonly kind: 'bspline' }> = {
      kind: 'bspline',
      degree: 3,
      poles: [
        [0, 0],
        [10, 20],
        [25, -5],
        [40, 18],
        [55, 5],
      ],
      knots: [0, 0.5, 1],
      multiplicities: [4, 1, 4],
      periodic: false,
    };

    for (const profile of profiles) {
      const tol = getCurveApproxToleranceMm(profile);
      const cubicBiarcs = approximateCurveWithBiarcs(cubic, tol);
      expect(cubicBiarcs.some((s) => s.kind === 'arc')).toBe(true);
      expect(measureCurveApproximationError(cubic, cubicBiarcs)).toBeLessThanOrEqual(tol);

      const splineBiarcs = approximateCurveWithBiarcs(bspline, tol);
      expect(splineBiarcs.some((s) => s.kind === 'arc')).toBe(true);
      expect(measureCurveApproximationError(bspline, splineBiarcs)).toBeLessThanOrEqual(tol);
    }
  });

  it('K-08 DXF export determinism: 3 consecutive runs emit 100% byte-identical AC1015 and AC1009 ASCII DXF', () => {
    const doc = buildDxfTestDocument('horology');

    const a1 = exportToDxf(doc, { version: 'AC1015', kerf: { kerfWidthMm: 0.1 } }).content;
    const a2 = exportToDxf(doc, { version: 'AC1015', kerf: { kerfWidthMm: 0.1 } }).content;
    const a3 = exportToDxf(doc, { version: 'AC1015', kerf: { kerfWidthMm: 0.1 } }).content;
    expect(a2).toBe(a1);
    expect(a3).toBe(a1);

    const r1 = exportToDxf(doc, { version: 'AC1009', splineMode: 'biarc' }).content;
    const r2 = exportToDxf(doc, { version: 'AC1009', splineMode: 'biarc' }).content;
    const r3 = exportToDxf(doc, { version: 'AC1009', splineMode: 'biarc' }).content;
    expect(r2).toBe(r1);
    expect(r3).toBe(r1);
  });
});
