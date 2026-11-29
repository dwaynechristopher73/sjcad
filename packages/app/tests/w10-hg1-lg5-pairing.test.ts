import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  type BRepKernel,
  type ShapeId,
  type SketchData,
  type SketchPlaneRef,
} from '@sjcad/kernel';
import {
  buildWatchStrapPatterns,
  STANDARD_SPRING_BAR_DIAMETER_MM,
  type LeatherPattern2D,
  type WatchStrapStyleKind,
} from '@sjcad/leather';

// ---------------------------------------------------------------------------------------------
// Cross-Vertical HG-1 (Watch Case Lugs) <-> LG-5 (Watch Strap) Pairing Contract (R13 §3.3, A6 §4)
// World frame: +Z = case axis (dial up), +Y = 12 o'clock (tail lug), -Y = 6 o'clock (buckle lug).
// ---------------------------------------------------------------------------------------------
const CASE_OD_MM = 39.0;
const CASE_R_MM = CASE_OD_MM / 2;
const MOVEMENT_BORE_ID_MM = 36.65;
const BORE_R_MM = MOVEMENT_BORE_ID_MM / 2;
const CASE_HEIGHT_MM = 8.2;
const LUG_THICKNESS_X_MM = 2.2;
const LUG_ROOT_Y_MM = 15.6;
const LUG_TIP_Y_MM = 24.5;
const LUG_HEIGHT_MM = 5.6;
const SPRING_BAR_BORE_D_MM = 0.85;
const SPRING_BAR_AXIS_Y_MM = 22.5;
const SPRING_BAR_AXIS_Z_MM = 2.8;

const TARGET_LUG_CLEARANCE_MM = 0.3;
const MIN_CLEARANCE_MM = 0.2;
const MAX_CLEARANCE_MM = 0.4;
const HOROLOGY_LUG_TOL_MM = 1e-4;
const SKIVED_TURN_TAB_MM = 9.0; // watch-strap-template.ts:222 lugFoldAllowanceMm = pi*(D/2 + 0.6) + 9.0

interface PairingConfig {
  readonly label: string;
  readonly caseLugOpeningMm: number;
  readonly style: WatchStrapStyleKind;
  readonly buckleWidthMm: number;
}

const PAIRING_CONFIGS: readonly PairingConfig[] = [
  {
    label: 'Dress 20/18-class (20.00 mm HG-1 lugs <-> 19.70 mm LG-5 dress strap)',
    caseLugOpeningMm: 20.0,
    style: 'dress-standard',
    buckleWidthMm: 18.0,
  },
  {
    label: 'Heavy 22/20-class (22.00 mm HG-1 lugs <-> 21.70 mm LG-5 heavy strap)',
    caseLugOpeningMm: 22.0,
    style: 'heavy-tool',
    buckleWidthMm: 20.0,
  },
];

function rectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
  prefix: string,
): SketchData {
  const rect = createRectangleSketchPrimitives([originX, originY], width, height, {
    idPrefix: prefix,
    fixOrigin: true,
    constrainDimensions: true,
  });
  return { plane, entities: rect.entities, constraints: rect.constraints };
}

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

/**
 * Build the HG-1 CaseMiddle with 4 parametric lugs and coaxial Ø0.85 mm spring-bar bores in
 * `horology` profile, returning a caller-owned B-Rep `ShapeId` for geometric measurement and
 * 3D interference verification.
 */
function buildHg1CaseMiddleWithLugs(kernel: BRepKernel, lugOpeningMm: number): ShapeId {
  const session = new DocumentSession(kernel, [], {
    documentName: `HG-1 Pairing Lugs ${lugOpeningMm.toFixed(2)} mm`,
    precisionProfile: 'horology',
    parameters: [{ name: 'lugOpening', expression: `${lugOpeningMm.toFixed(2)} mm`, unit: 'mm' }],
  });
  try {
    session.execute({
      type: 'ADD_FEATURE',
      id: 'ring-sk',
      feature: {
        kind: 'sketch',
        name: 'Case Ring Section',
        params: rectSketch(
          { kind: 'origin', plane: 'XZ' },
          BORE_R_MM,
          0,
          CASE_R_MM - BORE_R_MM,
          CASE_HEIGHT_MM,
          'ring',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'ring',
      feature: {
        kind: 'revolve',
        name: 'Case Ring',
        params: {
          sketchFeatureId: 'ring-sk',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: 2 * Math.PI,
          direction: 'positive',
          operation: 'new',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'lug-sk',
      feature: {
        kind: 'sketch',
        name: 'Lug Footprint',
        params: rectSketch(
          { kind: 'origin', plane: 'XY' },
          lugOpeningMm / 2,
          LUG_ROOT_Y_MM,
          LUG_THICKNESS_X_MM,
          LUG_TIP_Y_MM - LUG_ROOT_Y_MM,
          'lug',
        ),
      },
    });
    session.execute({
      type: 'SET_FEATURE_PARAMETER_BINDING',
      binding: {
        featureId: 'lug-sk',
        targetPath: 'sketch.constraint.lug-c-fix.x',
        expression: 'lugOpening / 2',
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'lug',
      feature: {
        kind: 'extrude',
        name: 'Lug',
        params: {
          sketchFeatureId: 'lug-sk',
          extent: { kind: 'blind', distance: LUG_HEIGHT_MM, direction: 'normal' },
          operation: 'new',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'lug-pair',
      feature: {
        kind: 'mirror',
        name: 'Lug Pair YZ',
        params: {
          targetFeatureId: 'lug',
          plane: { kind: 'origin', plane: 'YZ' },
          keepOriginal: true,
          operation: 'join',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'lug-quad',
      feature: {
        kind: 'mirror',
        name: 'Lug Quad XZ',
        params: {
          targetFeatureId: 'lug-pair',
          plane: { kind: 'origin', plane: 'XZ' },
          keepOriginal: true,
          operation: 'join',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'body',
      feature: {
        kind: 'boolean',
        name: 'Case Middle With Lugs',
        params: { operation: 'union', baseFeatureId: 'ring', toolFeatureIds: ['lug-quad'] },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bar-12',
      feature: {
        kind: 'hole',
        name: '12 o-clock Spring-Bar Bore',
        params: {
          targetFeatureId: 'body',
          placement: {
            kind: 'explicit3D',
            origin: [-(CASE_R_MM + 2), SPRING_BAR_AXIS_Y_MM, SPRING_BAR_AXIS_Z_MM],
            axis: [1, 0, 0],
          },
          holeKind: 'simple',
          diameter: SPRING_BAR_BORE_D_MM,
          through: true,
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bar-6',
      feature: {
        kind: 'hole',
        name: '6 o-clock Spring-Bar Bore',
        params: {
          targetFeatureId: 'bar-12',
          placement: {
            kind: 'explicit3D',
            origin: [-(CASE_R_MM + 2), -SPRING_BAR_AXIS_Y_MM, SPRING_BAR_AXIS_Z_MM],
            axis: [1, 0, 0],
          },
          holeKind: 'simple',
          diameter: SPRING_BAR_BORE_D_MM,
          through: true,
        },
      },
    });
    expect(session.isFeatureValid('bar-6')).toBe(true);
    const stepText = session.exportStep({ featureId: 'bar-6', schema: 'AP242' });
    return kernel.importStep(stepText);
  } finally {
    session.dispose(false);
  }
}

/** Measure exact inner lug-to-lug opening from B-Rep planar lug faces at 12 and 6 o'clock. */
function measureCaseLugOpenings(
  kernel: BRepKernel,
  shapeId: ShapeId,
): { readonly topOpeningMm: number; readonly bottomOpeningMm: number; readonly innerFaceCount: number } {
  const faces = kernel.getFaceDescriptors(shapeId);
  const topPos: number[] = [];
  const topNeg: number[] = [];
  const botPos: number[] = [];
  const botNeg: number[] = [];
  for (const face of faces) {
    if (face.surfaceKind !== 'plane' || Math.abs(face.normal[0]) < 0.999999) continue;
    const absY = Math.abs(face.centroid[1]);
    if (absY < LUG_ROOT_Y_MM || absY > LUG_TIP_Y_MM) continue;
    const surf = kernel.getFaceSurfaceData(shapeId, face.faceIndex);
    if (surf.kind !== 'plane') continue;
    const planeX = surf.location[0];
    const isInner = (planeX > 0 && face.normal[0] < 0) || (planeX < 0 && face.normal[0] > 0);
    if (!isInner) continue;
    if (face.centroid[1] > 0) {
      if (planeX > 0) topPos.push(planeX);
      else topNeg.push(planeX);
    } else {
      if (planeX > 0) botPos.push(planeX);
      else botNeg.push(planeX);
    }
  }
  return {
    topOpeningMm: Math.min(...topPos) - Math.max(...topNeg),
    bottomOpeningMm: Math.min(...botPos) - Math.max(...botNeg),
    innerFaceCount: topPos.length + topNeg.length + botPos.length + botNeg.length,
  };
}

/**
 * Measure the strap lug-end width directly from the 2D `netContour` vertices in the lug-fold
 * region (`x <= lugFoldAllowanceMm + 1e-6`), rather than reading the input config field.
 */
function measureStrapLugEndWidthMm(pattern: LeatherPattern2D, lugFoldAllowanceMm: number): number {
  const lugEndPoints = pattern.netContour.filter(([x]) => x <= lugFoldAllowanceMm + 1e-6);
  expect(lugEndPoints.length).toBeGreaterThanOrEqual(4);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of lugEndPoints) {
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return maxY - minY;
}

describe('W10 Track B — Cross-Vertical HG-1 (Watch Case Lugs) <-> LG-5 (Watch Strap) Pairing', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, 60_000);

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  for (const cfg of PAIRING_CONFIGS) {
    it(
      `${cfg.label}: lug clearance in [0.20, 0.40] mm, Ø1.50 spring-bar fold tunnel clearance in [0.20, 0.40] mm, 0 3D B-Rep interference (P-13 = 0)`,
      () => {
        const strapTargetLugWidthMm = Number((cfg.caseLugOpeningMm - TARGET_LUG_CLEARANCE_MM).toFixed(4));
        const strap = buildWatchStrapPatterns({
          style: cfg.style,
          lugWidthMm: strapTargetLugWidthMm,
          buckleWidthMm: cfg.buckleWidthMm,
          springBarDiameterMm: STANDARD_SPRING_BAR_DIAMETER_MM,
        });

        let caseId: ShapeId | null = null;
        let tailProxyId: ShapeId | null = null;
        let buckleProxyId: ShapeId | null = null;
        try {
          caseId = buildHg1CaseMiddleWithLugs(kernel, cfg.caseLugOpeningMm);
          const openings = measureCaseLugOpenings(kernel, caseId);
          expect(openings.innerFaceCount).toBe(4);
          expect(Math.abs(openings.topOpeningMm - cfg.caseLugOpeningMm)).toBeLessThanOrEqual(
            HOROLOGY_LUG_TOL_MM,
          );
          expect(Math.abs(openings.bottomOpeningMm - cfg.caseLugOpeningMm)).toBeLessThanOrEqual(
            HOROLOGY_LUG_TOL_MM,
          );

          // 1. Measure strap lug-end widths directly from 2D pattern contours (tail & buckle pieces)
          const tailWidthMm = measureStrapLugEndWidthMm(strap.tailPattern, strap.lugFoldAllowanceMm);
          const buckleWidthMm = measureStrapLugEndWidthMm(strap.bucklePattern, strap.lugFoldAllowanceMm);

          const topClearanceMm = openings.topOpeningMm - tailWidthMm;
          const bottomClearanceMm = openings.bottomOpeningMm - buckleWidthMm;
          expect(topClearanceMm).toBeGreaterThanOrEqual(MIN_CLEARANCE_MM);
          expect(topClearanceMm).toBeLessThanOrEqual(MAX_CLEARANCE_MM);
          expect(bottomClearanceMm).toBeGreaterThanOrEqual(MIN_CLEARANCE_MM);
          expect(bottomClearanceMm).toBeLessThanOrEqual(MAX_CLEARANCE_MM);
          expect(Math.abs(topClearanceMm - TARGET_LUG_CLEARANCE_MM)).toBeLessThanOrEqual(
            HOROLOGY_LUG_TOL_MM,
          );
          expect(Math.abs(bottomClearanceMm - TARGET_LUG_CLEARANCE_MM)).toBeLessThanOrEqual(
            HOROLOGY_LUG_TOL_MM,
          );

          // 2. Spring-bar fold tunnel contract (A6 §4: Ø1.70–1.90 mm for Ø1.50 mm spring bar -> [0.20, 0.40] mm clearance).
          // Derived from watch-strap-template.ts: lugFoldAllowanceMm = pi*(D_bar/2 + 0.6) + 9.0 (skived overlap tab = 9.0 mm)
          // and tail/buckle lug-fold skiving zone targetEdgeThicknessMm = 0.40 mm:
          //   neutralBendRadiusMm = (lugFoldAllowanceMm - 9.0) / pi = 1.35 mm
          //   tunnelInnerDiameterMm = 2 * (neutralBendRadiusMm - skivedEdgeThicknessMm) = 1.90 mm.
          const tailSkive = strap.tailPattern.skivingZones.find((z) => z.id === 'tail-lug-fold-skive');
          const buckleSkive = strap.bucklePattern.skivingZones.find((z) => z.id === 'buckle-lug-fold-skive');
          expect(tailSkive).toBeDefined();
          expect(buckleSkive).toBeDefined();
          const skivedThicknessMm = tailSkive!.targetEdgeThicknessMm;
          expect(buckleSkive!.targetEdgeThicknessMm).toBeCloseTo(skivedThicknessMm, 9);

          const neutralBendRadiusMm = (strap.lugFoldAllowanceMm - SKIVED_TURN_TAB_MM) / Math.PI;
          const tunnelInnerDiameterMm = 2 * (neutralBendRadiusMm - skivedThicknessMm);
          const springBarClearanceMm = tunnelInnerDiameterMm - STANDARD_SPRING_BAR_DIAMETER_MM;
          expect(tunnelInnerDiameterMm).toBeGreaterThanOrEqual(1.7 - 1e-9);
          expect(tunnelInnerDiameterMm).toBeLessThanOrEqual(1.9 + 1e-9);
          expect(springBarClearanceMm).toBeGreaterThanOrEqual(MIN_CLEARANCE_MM - 1e-9);
          expect(springBarClearanceMm).toBeLessThanOrEqual(MAX_CLEARANCE_MM + 1e-9);

          // 3. 3D B-Rep interference check: strap 3D lug-end proxies mounted at 12 & 6 o'clock
          // centered on the spring-bar axis (Y = ±22.5, Z = 2.8) must have strictly 0 overlap with the case lugs.
          const foldOuterRadiusMm = tunnelInnerDiameterMm / 2 + skivedThicknessMm; // 1.35 mm
          const proxyHeightMm = 2 * foldOuterRadiusMm; // 2.70 mm (< LUG_HEIGHT_MM = 5.6 mm)
          const proxyLenMm = 24.0;
          const proxyZMin = SPRING_BAR_AXIS_Z_MM - proxyHeightMm / 2;

          tailProxyId = kernel.createBox({
            width: tailWidthMm,
            depth: proxyLenMm,
            height: proxyHeightMm,
            origin: [-tailWidthMm / 2, SPRING_BAR_AXIS_Y_MM - foldOuterRadiusMm, proxyZMin],
          });
          buckleProxyId = kernel.createBox({
            width: buckleWidthMm,
            depth: proxyLenMm,
            height: proxyHeightMm,
            origin: [-buckleWidthMm / 2, -(SPRING_BAR_AXIS_Y_MM - foldOuterRadiusMm) - proxyLenMm, proxyZMin],
          });

          const tailOverlap = kernel.measureOverlapVolume(caseId, tailProxyId, 1e-9);
          expect(tailOverlap.hasOverlap).toBe(false);
          expect(tailOverlap.volumeMm3).toBe(0);

          const buckleOverlap = kernel.measureOverlapVolume(caseId, buckleProxyId, 1e-9);
          expect(buckleOverlap.hasOverlap).toBe(false);
          expect(buckleOverlap.volumeMm3).toBe(0);

          // Exact B-Rep minimum clearance from strap side wall to lug inner wall equals half of total lug clearance (0.15 mm)
          const minDistTailMm = kernel.getMinimumDistance(caseId, tailProxyId);
          const minDistBuckleMm = kernel.getMinimumDistance(caseId, buckleProxyId);
          expect(Math.abs(minDistTailMm - topClearanceMm / 2)).toBeLessThanOrEqual(HOROLOGY_LUG_TOL_MM);
          expect(Math.abs(minDistBuckleMm - bottomClearanceMm / 2)).toBeLessThanOrEqual(HOROLOGY_LUG_TOL_MM);
        } finally {
          if (buckleProxyId !== null) kernel.releaseShape(buckleProxyId);
          if (tailProxyId !== null) kernel.releaseShape(tailProxyId);
          if (caseId !== null) kernel.releaseShape(caseId);
        }
        assertZeroLeaks(kernel);
      },
      90_000,
    );
  }
});
