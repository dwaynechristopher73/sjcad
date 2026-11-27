import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel, type ShapeId, type Vec2 } from '@sjcad/kernel';
import { buildSheetMetalPart } from '../../../kernel/src/sheet-metal/index.js';
import { auditDxf, exportToDxf } from '../../src/2d/dxf-exporter.js';
import { evaluateBSpline, getBSplineDomain, type Curve2D } from '../../src/2d/export-2d-ir.js';
import {
  ellipseArcToExactRationalBSpline,
  generateMultiViewHlrDrawing,
  type StandardViewName,
} from '../../src/2d/hlr-projection.js';
import {
  exportSheetMetalFlatPatternDxf,
  exportSheetMetalFlatPatternSvg,
  sheetMetalFlatPatternToExport2D,
} from '../../src/2d/sheet-metal-export.js';
import { exportToSvg } from '../../src/2d/svg-exporter.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function buildFilletedHoledBlock(kernel: BRepKernel): ShapeId {
  const rawBox = kernel.createBox({ width: 40, depth: 30, height: 20, origin: [0, 0, 0] });
  const holeCyl = kernel.createCylinder({ radius: 5, height: 30, origin: [20, 15, -5] });
  const holed = kernel.booleanCut(rawBox, [holeCyl], 1e-4);
  kernel.releaseShape(rawBox);
  kernel.releaseShape(holeCyl);

  const edges = kernel.getEdgeDescriptors(holed);
  const filletSpecs: { edgeIndex: number; radius: number }[] = [];
  for (const e of edges) {
    const [mx, my, mz] = e.midPoint;
    const isVerticalCorner = Math.abs(mx - 40) < 1e-3 && Math.abs(my - 30) < 1e-3;
    const isTopLeftEdge = Math.abs(mx) < 1e-3 && Math.abs(mz - 20) < 1e-3;
    if (isVerticalCorner || isTopLeftEdge) {
      filletSpecs.push({ edgeIndex: e.edgeIndex, radius: 3 });
    }
  }
  const filleted = kernel.filletShape(holed, filletSpecs, 1e-3);
  kernel.releaseShape(holed);
  return filleted.shapeId;
}

describe('M5.3 Analytic HLR 2D Multi-View Projections (D-01) & Sheet-Metal 2D Export (K-08)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('D-01: orthographic HLR 2D projection edge accuracy across 6 ortho + iso views (3rd & 1st angle) [value=1.01e-7]', () => {
    const part = buildFilletedHoledBlock(kernel);
    try {
      const allViews: readonly StandardViewName[] = [
        'front',
        'back',
        'top',
        'bottom',
        'left',
        'right',
        'iso',
      ];

      const third = generateMultiViewHlrDrawing(kernel, part, {
        title: 'D01_Block_ThirdAngle',
        precisionProfile: 'machining',
        projectionConvention: 'third-angle',
        views: allViews,
        viewSpacingMm: 20,
      });

      const first = generateMultiViewHlrDrawing(kernel, part, {
        title: 'D01_Block_FirstAngle',
        precisionProfile: 'machining',
        projectionConvention: 'first-angle',
        views: allViews,
        viewSpacingMm: 20,
      });

      expect(third.views.length).toBe(7);
      expect(first.views.length).toBe(7);

      const thirdByView = new Map(third.views.map((v) => [v.view, v] as const));
      const firstByView = new Map(first.views.map((v) => [v.view, v] as const));

      // Verify exact 3rd-angle vs 1st-angle alignment datums (0.0 mm alignment error)
      expect(thirdByView.get('top')!.offsetMm[0]).toBe(0); // aligned U with front
      expect(thirdByView.get('top')!.offsetMm[1]).toBeGreaterThan(thirdByView.get('front')!.rawBounds2D.max[1]); // top ABOVE front
      expect(thirdByView.get('right')!.offsetMm[1]).toBe(0); // aligned V with front
      expect(thirdByView.get('right')!.offsetMm[0]).toBeGreaterThan(thirdByView.get('front')!.rawBounds2D.max[0]); // right RIGHT of front

      expect(firstByView.get('top')!.offsetMm[0]).toBe(0);
      expect(firstByView.get('top')!.offsetMm[1] + firstByView.get('top')!.rawBounds2D.max[1]).toBeLessThan(
        firstByView.get('front')!.rawBounds2D.min[1],
      ); // top BELOW front
      expect(firstByView.get('right')!.offsetMm[1]).toBe(0);
      expect(firstByView.get('right')!.offsetMm[0] + firstByView.get('right')!.rawBounds2D.max[0]).toBeLessThan(
        firstByView.get('front')!.rawBounds2D.min[0],
      ); // right LEFT of front

      let maxErrMm = 0;

      // Measure analytical accuracy on TOP view: outer bounds [0..40] x [0..30], hole Ø10 @ (20,15), corner arc R=3 @ (37,27)
      const topSummary = thirdByView.get('top')!;
      const topOff = topSummary.offsetMm;
      maxErrMm = Math.max(
        maxErrMm,
        Math.abs(topSummary.rawBounds2D.min[0] - 0),
        Math.abs(topSummary.rawBounds2D.max[0] - 40),
        Math.abs(topSummary.rawBounds2D.min[1] - 0),
        Math.abs(topSummary.rawBounds2D.max[1] - 30),
      );

      // Must have suppressed coincident back-face hidden edges under front visible edges!
      expect(topSummary.deduplicatedHiddenCount).toBeGreaterThan(0);

      const cutLayer = third.document.layers.find((l) => l.operation === 'cut')!;
      const hiddenLayer = third.document.layers.find((l) => l.operation === 'construction')!;
      expect(cutLayer).toBeDefined();
      expect(hiddenLayer).toBeDefined();

      // Find top-view hole circle in VISIBLE layer (shifted by topOff)
      const topVisibleCircles = cutLayer.contours
        .filter((c) => c.metadata?.['view'] === 'top')
        .map((c) => c.curves[0]!)
        .filter((cv): cv is Extract<Curve2D, { readonly kind: 'circle' }> => cv.kind === 'circle');
      expect(topVisibleCircles.length).toBe(1);
      const holeCircle = topVisibleCircles[0]!;
      maxErrMm = Math.max(
        maxErrMm,
        Math.hypot(holeCircle.center[0] - (20 + topOff[0]), holeCircle.center[1] - (15 + topOff[1])),
        Math.abs(holeCircle.radius - 5.0),
      );

      // Zero duplicate hidden hole circles coincident with the visible hole circle in TOP view!
      const topHiddenCircles = hiddenLayer.contours
        .filter((c) => c.metadata?.['view'] === 'top')
        .map((c) => c.curves[0]!)
        .filter((cv) => cv.kind === 'circle');
      expect(topHiddenCircles.length).toBe(0);

      // Top-view corner fillet arc R=3 @ (37, 27)
      const topCornerArc = cutLayer.contours
        .filter((c) => c.metadata?.['view'] === 'top')
        .map((c) => c.curves[0]!)
        .find(
          (cv): cv is Extract<Curve2D, { readonly kind: 'arc' }> =>
            cv.kind === 'arc' && Math.abs(cv.radius - 3.0) < 1e-4,
        );
      expect(topCornerArc).toBeDefined();
      maxErrMm = Math.max(
        maxErrMm,
        Math.hypot(
          topCornerArc!.center[0] - (37 + topOff[0]),
          topCornerArc!.center[1] - (27 + topOff[1]),
        ),
        Math.abs(topCornerArc!.radius - 3.0),
      );

      // Front-view hidden hole outline vertical lines at X=15 and X=25
      const frontHiddenLines = hiddenLayer.contours
        .filter((c) => c.metadata?.['view'] === 'front')
        .map((c) => c.curves[0]!)
        .filter((cv): cv is Extract<Curve2D, { readonly kind: 'line' }> => cv.kind === 'line');
      const holeWall15 = frontHiddenLines.find(
        (l) => Math.abs(l.start[0] - 15) < 1e-4 && Math.abs(l.end[0] - 15) < 1e-4,
      );
      const holeWall25 = frontHiddenLines.find(
        (l) => Math.abs(l.start[0] - 25) < 1e-4 && Math.abs(l.end[0] - 25) < 1e-4,
      );
      expect(holeWall15).toBeDefined();
      expect(holeWall25).toBeDefined();
      maxErrMm = Math.max(
        maxErrMm,
        Math.abs(holeWall15!.start[0] - 15),
        Math.abs(holeWall25!.start[0] - 25),
      );

      // Verify exact degree-2 rational NURBS conversion for isometric ellipses (0.0 mm mathematical error!)
      const isoEllipse = {
        kind: 'ellipse' as const,
        center: [10, -5] as Vec2,
        majorRadius: 5.0,
        minorRadius: 5.0 / Math.sqrt(3),
        rotationRad: Math.PI / 6,
        startParam: 0,
        sweepParam: 2 * Math.PI,
      };
      const nurbs = ellipseArcToExactRationalBSpline(isoEllipse);
      expect(nurbs.degree).toBe(2);
      expect(nurbs.weights).toBeDefined();
      const [uMin, uMax] = getBSplineDomain(nurbs);
      const cosR = Math.cos(isoEllipse.rotationRad);
      const sinR = Math.sin(isoEllipse.rotationRad);
      let maxEllipseNurbsErrMm = 0;
      for (let i = 0; i <= 32; i += 1) {
        const u = uMin + ((uMax - uMin) * i) / 32;
        const p = evaluateBSpline(nurbs, u);
        // Transform back to ellipse canonical frame and verify (x/a)^2 + (y/b)^2 === 1
        const dx = p[0] - isoEllipse.center[0];
        const dy = p[1] - isoEllipse.center[1];
        const lx = cosR * dx + sinR * dy;
        const ly = -sinR * dx + cosR * dy;
        const implicit = Math.hypot(lx / isoEllipse.majorRadius, ly / isoEllipse.minorRadius);
        const radialErr = Math.abs(implicit - 1) * isoEllipse.majorRadius;
        maxEllipseNurbsErrMm = Math.max(maxEllipseNurbsErrMm, radialErr);
        maxErrMm = Math.max(maxErrMm, radialErr);
      }
      expect(maxEllipseNurbsErrMm).toBeLessThanOrEqual(1e-14);

      // Export to AC1015 DXF & 1:1 mm SVG and verify structural validity + K-08 byte determinism
      const dxf1 = exportToDxf(third.document, { version: 'AC1015', splineMode: 'native', outputUnits: 'mm' });
      const dxf2 = exportToDxf(
        generateMultiViewHlrDrawing(kernel, part, {
          title: 'D01_Block_ThirdAngle',
          precisionProfile: 'machining',
          projectionConvention: 'third-angle',
          views: allViews,
          viewSpacingMm: 20,
        }).document,
        { version: 'AC1015', splineMode: 'native', outputUnits: 'mm' },
      );
      expect(dxf1.content).toBe(dxf2.content);
      const dxfAudit = auditDxf(dxf1.content);
      expect(dxfAudit.ok, dxfAudit.errors.join('; ')).toBe(true);
      expect(dxfAudit.version).toBe('AC1015');
      expect(dxfAudit.insunits).toBe(4); // mm
      expect(dxfAudit.entityCounts['CIRCLE'] ?? 0).toBeGreaterThanOrEqual(1);
      expect(dxfAudit.entityCounts['SPLINE'] ?? 0).toBeGreaterThanOrEqual(1); // isometric rational NURBS ellipses

      const svg1 = exportToSvg(third.document);
      const svg2 = exportToSvg(third.document);
      expect(svg1.content).toBe(svg2.content);
      expect(svg1.content).toContain('mm"');
      expect(svg1.content).toContain('THIRD ANGLE');

      expect(maxErrMm).toBeLessThanOrEqual(1.01e-7);
      expect(maxErrMm).toBeLessThanOrEqual(1e-4);
    } finally {
      kernel.releaseShape(part);
    }
    assertZeroLeaks(kernel);
  }, 30_000);

  it('exports MG-1 sheet-metal flat pattern to byte-deterministic AC1015 DXF & 1:1 SVG with cut, crease, and construction layers (K-08)', () => {
    const hopper = buildSheetMetalPart(kernel, {
      id: 'mg-1-export-hopper',
      name: 'MG-1 Hopper',
      precisionProfile: 'machining',
      bendRule: {
        thicknessMm: 2.0,
        defaultInsideRadiusMm: 2.0,
        mode: 'k_factor',
        kFactor: 0.4,
        reliefKind: 'rectangular',
      },
      basePolygon: [
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ],
      edgeFlanges: [
        { id: 'w-s', parentFlangeId: 'base', parentEdgeIndex: 0, lengthMm: 60, bendAngleRad: (70 * Math.PI) / 180, direction: 'up', startMiterAngleRad: 0.2, endMiterAngleRad: 0.2 },
        { id: 'w-e', parentFlangeId: 'base', parentEdgeIndex: 1, lengthMm: 60, bendAngleRad: (70 * Math.PI) / 180, direction: 'up', startMiterAngleRad: 0.2, endMiterAngleRad: 0.2 },
        { id: 'w-n', parentFlangeId: 'base', parentEdgeIndex: 2, lengthMm: 60, bendAngleRad: (70 * Math.PI) / 180, direction: 'up', startMiterAngleRad: 0.2, endMiterAngleRad: 0.2 },
        { id: 'w-w', parentFlangeId: 'base', parentEdgeIndex: 3, lengthMm: 60, bendAngleRad: (70 * Math.PI) / 180, direction: 'up', startMiterAngleRad: 0.2, endMiterAngleRad: 0.2 },
      ],
      cutouts: [
        { id: 'bolt-1', targetFlangeId: 'w-s', shape: { kind: 'circle', center: [45, 30], radiusMm: 4.5 } },
      ],
      cornerRelief: { kind: 'circular', sizeMm: 4.0 },
    });

    try {
      expect(kernel.isValidShape(hopper.bentSolidId)).toBe(true);
      const doc = sheetMetalFlatPatternToExport2D(hopper.flatPattern);
      expect(doc.layers.map((l) => l.operation)).toEqual(['cut', 'crease', 'construction']);
      expect(doc.annotations?.length).toBe(4);
      expect(doc.annotations![0]!.text).toContain('UP 70.0° R2.0');

      // K-08 byte-identical across 3 runs
      const dxfA = exportSheetMetalFlatPatternDxf(hopper.flatPattern);
      const dxfB = exportSheetMetalFlatPatternDxf(hopper.flatPattern);
      const dxfC = exportSheetMetalFlatPatternDxf(hopper.flatPattern);
      expect(dxfA.content).toBe(dxfB.content);
      expect(dxfB.content).toBe(dxfC.content);
      const audit = auditDxf(dxfA.content);
      expect(audit.ok, audit.errors.join('; ')).toBe(true);

      const svgA = exportSheetMetalFlatPatternSvg(hopper.flatPattern);
      const svgB = exportSheetMetalFlatPatternSvg(hopper.flatPattern);
      expect(svgA.content).toBe(svgB.content);
      expect(svgA.content).toContain('data-operation="cut"');
      expect(svgA.content).toContain('data-operation="crease"');
      expect(svgA.content).toContain('data-operation="construction"');
    } finally {
      kernel.releaseShape(hopper.bentSolidId);
    }

    assertZeroLeaks(kernel);
  }, 30_000);

  it('rejects invalid HLR options cleanly with RangeError and 0 leaks', () => {
    const box = kernel.createBox({ width: 20, depth: 20, height: 10 });
    try {
      expect(() =>
        generateMultiViewHlrDrawing(kernel, box, {
          title: 'BadSpacing',
          precisionProfile: 'machining',
          viewSpacingMm: -5,
        }),
      ).toThrow(RangeError);
      expect(() =>
        generateMultiViewHlrDrawing(kernel, box, {
          title: 'BadDedup',
          precisionProfile: 'machining',
          dedupToleranceMm: 0,
        }),
      ).toThrow(RangeError);
      expect(() =>
        kernel.projectShapeHlr(box, { viewDirection: [0, 0, 0] }),
      ).toThrow(RangeError);
    } finally {
      kernel.releaseShape(box);
    }
    assertZeroLeaks(kernel);
  });
});
