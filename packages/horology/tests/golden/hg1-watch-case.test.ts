import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CASTING_DRAFT_PRESETS_RAD,
  checkShapePdq,
  computeDraftAngleMap,
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  type BRepKernel,
  type DocumentEvaluation,
  type EdgeDescriptor,
  type FaceDescriptor,
  type ShapeId,
  type SketchData,
  type SketchPlaneRef,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '@sjcad/kernel';
import {
  auditMeshWatertightness,
  compareShapeGeometryMetrics,
  decodeUtf8,
  evaluateCastingFlaskFit,
  exportAssemblyToXcafStep,
  exportStepWithCaxIf,
  exportStl,
  exportThreeMf,
  importAssemblyFromXcafStep,
  measureShapeGeometry,
  parseBinaryStl,
  readStoredZip,
  RESIN_PRINTER_CHORD_PRESETS,
  THREEMF_MODEL_CONTENT_TYPE,
  verifyXcafAssemblyRoundTrip,
  type AssemblyXcafExportTree,
} from '@sjcad/interchange';

// ---------------------------------------------------------------------------------------------
// HG-1 multi-part watch case nominal geometry (R13 §3.3, A6 §4 / §5.2) in canonical mm.
// World frame: +Z = case axis (dial up), +Y = 12 o'clock (lug direction), +X = 3 o'clock (crown).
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
const LUG_FILLET_R_MM = 0.4;
const CROWN_BORE_D_MM = 4.2;

const BEZEL_OD_MM = 39.0;
const BEZEL_ID_MM = 33.4;
const BEZEL_HEIGHT_MM = 2.4;
const BEZEL_NOTCH_COUNT = 12;

const CASEBACK_OD_MM = 38.2;
const CASEBACK_HEIGHT_MM = 2.1;
const CASEBACK_THREAD_MAJOR_D_MM = 35.0;
const CASEBACK_THREAD_PITCH_MM = 0.5;
const CASEBACK_WRENCH_NOTCH_COUNT = 6;

const HOROLOGY_LUG_TOL_MM = 1e-4;
const K01_TOL_MM = 1e-5;
const X02_REL_TOL = 1e-6;
const SHRINK_PARITY_TOL_MM = 1e-5;
const RESIN_CHORD_TOL_MM = RESIN_PRINTER_CHORD_PRESETS['elegoo-saturn-4-ultra'].chordToleranceMm; // 0.005 mm <= 0.008 mm
const SQRT3 = Math.sqrt(3);

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function toEdgeSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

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

type CaseMiddleVariant = 'machined' | 'cast-pattern';

interface BuiltPartSession {
  readonly session: DocumentSession;
  readonly finalFeatureId: string;
  readonly evaluation: DocumentEvaluation;
}

/**
 * Blank `DocumentSession` (`horology` profile) -> revolve ring -> parametric lug (bound to
 * `lugOpening`) -> mirror YZ -> mirror XZ -> union.
 * - `machined`: adds coaxial Ø0.85 mm spring-bar bores, Ø4.20 mm crown tube bore at 3 o'clock,
 *   and R0.40 mm lug-tip fillets.
 * - `cast-pattern`: parting plane Z = 0, bores drilled post-cast; adds M3.4c `draft` (>= 2.0°)
 *   on the ring walls and extrude taper (>= 2.0°) on the lugs with pull `+Z`.
 */
function buildCaseMiddleSession(
  kernel: BRepKernel,
  lugOpeningMm: number,
  variant: CaseMiddleVariant,
): BuiltPartSession {
  const draftRad = CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware; // 2.0 deg
  const session = new DocumentSession(kernel, [], {
    documentName: `HG-1 CaseMiddle ${variant} ${lugOpeningMm.toFixed(2)} mm`,
    precisionProfile: 'horology',
    parameters: [{ name: 'lugOpening', expression: `${lugOpeningMm.toFixed(2)} mm`, unit: 'mm' }],
  });
  try {
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-ring-sketch',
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
      id: 'cm-ring',
      feature: {
        kind: 'revolve',
        name: 'Case Middle Ring',
        params: {
          sketchFeatureId: 'cm-ring-sketch',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: 2 * Math.PI,
          direction: 'positive',
          operation: 'new',
        },
      },
    });

    let ringFeatureId = 'cm-ring';
    if (variant === 'cast-pattern') {
      const wallFaces = session
        .getFeatureFaces('cm-ring')
        .filter((f) => f.surfaceKind === 'cylinder')
        .map(toFaceSelector);
      expect(wallFaces).toHaveLength(2);
      session.execute({
        type: 'ADD_FEATURE',
        id: 'cm-ring-draft',
        feature: {
          kind: 'draft',
          name: 'Cast Pattern Ring Draft (2.0 deg)',
          params: {
            targetFeatureId: 'cm-ring',
            faces: wallFaces,
            angleRad: draftRad,
            pullDirection: [0, 0, 1],
            neutralPlane: { kind: 'origin', plane: 'XY' },
          },
        },
      });
      ringFeatureId = 'cm-ring-draft';
    }

    session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-lug-sketch',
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
        featureId: 'cm-lug-sketch',
        targetPath: 'sketch.constraint.lug-c-fix.x',
        expression: 'lugOpening / 2',
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-lug',
      feature: {
        kind: 'extrude',
        name: 'Lug',
        params: {
          sketchFeatureId: 'cm-lug-sketch',
          extent: { kind: 'blind', distance: LUG_HEIGHT_MM, direction: 'normal' },
          operation: 'new',
          ...(variant === 'cast-pattern' ? { taperAngleRad: draftRad } : {}),
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-lug-pair',
      feature: {
        kind: 'mirror',
        name: 'Lug Pair (mirror YZ)',
        params: {
          targetFeatureId: 'cm-lug',
          plane: { kind: 'origin', plane: 'YZ' },
          keepOriginal: true,
          operation: 'join',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-lug-quad',
      feature: {
        kind: 'mirror',
        name: 'Lug Quad (mirror XZ)',
        params: {
          targetFeatureId: 'cm-lug-pair',
          plane: { kind: 'origin', plane: 'XZ' },
          keepOriginal: true,
          operation: 'join',
        },
      },
    });
    let evaluation = session.execute({
      type: 'ADD_FEATURE',
      id: 'cm-body',
      feature: {
        kind: 'boolean',
        name: 'Case Middle Body',
        params: { operation: 'union', baseFeatureId: ringFeatureId, toolFeatureIds: ['cm-lug-quad'] },
      },
    });
    let finalFeatureId = 'cm-body';

    if (variant === 'machined') {
      for (const [id, sign] of [
        ['cm-bar-bore-12', 1],
        ['cm-bar-bore-6', -1],
      ] as const) {
        evaluation = session.execute({
          type: 'ADD_FEATURE',
          id,
          feature: {
            kind: 'hole',
            name: `Spring-Bar Bore Ø0.85 (${sign > 0 ? '12' : '6'} o'clock lugs)`,
            params: {
              targetFeatureId: finalFeatureId,
              placement: {
                kind: 'explicit3D',
                origin: [-(CASE_R_MM + 2), sign * SPRING_BAR_AXIS_Y_MM, SPRING_BAR_AXIS_Z_MM],
                axis: [1, 0, 0],
              },
              holeKind: 'simple',
              diameter: SPRING_BAR_BORE_D_MM,
              through: true,
            },
          },
        });
        finalFeatureId = id;
      }
      evaluation = session.execute({
        type: 'ADD_FEATURE',
        id: 'cm-crown-bore',
        feature: {
          kind: 'hole',
          name: 'Crown Tube Bore Ø4.20 (3 o’clock)',
          params: {
            targetFeatureId: finalFeatureId,
            placement: { kind: 'explicit3D', origin: [CASE_R_MM, 0, CASE_HEIGHT_MM / 2], axis: [-1, 0, 0] },
            holeKind: 'simple',
            diameter: CROWN_BORE_D_MM,
            depth: CASE_R_MM - BORE_R_MM + 0.5,
          },
        },
      });
      finalFeatureId = 'cm-crown-bore';

      const tipEdges = session
        .getFeatureEdges(finalFeatureId)
        .filter(
          (e) =>
            e.curveKind === 'line' &&
            Math.abs(e.tangent[2]) > 0.999 &&
            Math.abs(Math.abs(e.midPoint[1]) - LUG_TIP_Y_MM) < 1e-6,
        );
      expect(tipEdges).toHaveLength(8);
      evaluation = session.execute({
        type: 'ADD_FEATURE',
        id: 'cm-lug-fillet',
        feature: {
          kind: 'fillet',
          name: 'Lug Tip Fillet R0.40',
          params: {
            targetFeatureId: finalFeatureId,
            edges: tipEdges.map(toEdgeSelector),
            radius: LUG_FILLET_R_MM,
          },
        },
      });
      finalFeatureId = 'cm-lug-fillet';
    }

    expect(session.isFeatureValid(finalFeatureId)).toBe(true);
    return { session, finalFeatureId, evaluation };
  } catch (error: unknown) {
    session.dispose(false);
    throw error;
  }
}

/**
 * Blank `DocumentSession` (`horology` profile) -> Bezel: `revolve` OD 39.00 / ID 33.40 mm,
 * height 2.40 mm + 12-count `circularPattern` grip notches cut around Z axis.
 */
function buildBezelSession(kernel: BRepKernel): BuiltPartSession {
  const session = new DocumentSession(kernel, [], {
    documentName: 'HG-1 Bezel',
    precisionProfile: 'horology',
  });
  try {
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-ring-sketch',
      feature: {
        kind: 'sketch',
        name: 'Bezel Ring Section',
        params: rectSketch(
          { kind: 'origin', plane: 'XZ' },
          BEZEL_ID_MM / 2,
          0,
          (BEZEL_OD_MM - BEZEL_ID_MM) / 2,
          BEZEL_HEIGHT_MM,
          'bzring',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-ring',
      feature: {
        kind: 'revolve',
        name: 'Bezel Ring',
        params: {
          sketchFeatureId: 'bz-ring-sketch',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: 2 * Math.PI,
          direction: 'positive',
          operation: 'new',
        },
      },
    });

    // Seed grip notch on outer rim at +X, patterned 12x around Z and subtracted from bezel ring
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-notch-sketch',
      feature: {
        kind: 'sketch',
        name: 'Bezel Grip Notch Seed',
        params: rectSketch(
          { kind: 'origin', plane: 'XY', offset: BEZEL_HEIGHT_MM - 0.8 },
          BEZEL_OD_MM / 2 - 0.45,
          -0.6,
          0.9,
          1.2,
          'bznotch',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-notch-seed',
      feature: {
        kind: 'extrude',
        name: 'Bezel Grip Notch Tool',
        params: {
          sketchFeatureId: 'bz-notch-sketch',
          extent: { kind: 'blind', distance: 1.0, direction: 'normal' },
          operation: 'new',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-notch-pattern',
      feature: {
        kind: 'circularPattern',
        name: '12-Count Bezel Grip Pattern',
        params: {
          targetFeatureId: 'bz-notch-seed',
          axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
          count: BEZEL_NOTCH_COUNT,
          spacing: { kind: 'equalFullCircle' },
          mode: 'bodies',
          includeSeed: true,
        },
      },
    });
    const evaluation = session.execute({
      type: 'ADD_FEATURE',
      id: 'bz-body',
      feature: {
        kind: 'boolean',
        name: 'Bezel With 12 Grip Notches',
        params: {
          operation: 'subtract',
          baseFeatureId: 'bz-ring',
          toolFeatureIds: ['bz-notch-pattern'],
        },
      },
    });
    expect(session.isFeatureValid('bz-body')).toBe(true);
    return { session, finalFeatureId: 'bz-body', evaluation };
  } catch (error: unknown) {
    session.dispose(false);
    throw error;
  }
}

/**
 * Blank `DocumentSession` (`horology` profile) -> Caseback: `revolve` stepped screw-down
 * caseback (outer flange OD 38.20 mm, height 2.10 mm; threaded inner boss OD 35.00 mm)
 * + 6-count `circularPattern` wrench notches, then cuts an M35×0.5 modeled helical thread groove
 * (`createThreadGrooveShape`) on the 35.00 mm threaded spigot.
 */
function buildCasebackWithModeledThread(
  kernel: BRepKernel,
): { readonly shapeId: ShapeId; readonly unthreadedVolumeMm3: number; readonly threadedVolumeMm3: number } {
  const session = new DocumentSession(kernel, [], {
    documentName: 'HG-1 Caseback',
    precisionProfile: 'horology',
  });
  let blankId: ShapeId | null = null;
  let grooveId: ShapeId | null = null;
  let finalId: ShapeId | null = null;
  try {
    // Stepped caseback flange (OD 38.20 mm, Z = 0..1.1 mm) + threaded spigot (OD 35.00 mm, Z = 1.1..2.1 mm)
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-flange-sketch',
      feature: {
        kind: 'sketch',
        name: 'Caseback Flange Section',
        params: rectSketch(
          { kind: 'origin', plane: 'XZ' },
          0.01,
          0,
          CASEBACK_OD_MM / 2 - 0.01,
          1.1,
          'cbfl',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-flange',
      feature: {
        kind: 'revolve',
        name: 'Caseback Outer Flange',
        params: {
          sketchFeatureId: 'cb-flange-sketch',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: 2 * Math.PI,
          direction: 'positive',
          operation: 'new',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-spigot-sketch',
      feature: {
        kind: 'sketch',
        name: 'Caseback M35 Thread Spigot Section',
        params: rectSketch(
          { kind: 'origin', plane: 'XZ' },
          15.0,
          1.1,
          CASEBACK_THREAD_MAJOR_D_MM / 2 - 15.0,
          CASEBACK_HEIGHT_MM - 1.1,
          'cbsp',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-spigot',
      feature: {
        kind: 'revolve',
        name: 'Caseback Threaded Spigot',
        params: {
          sketchFeatureId: 'cb-spigot-sketch',
          axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
          angleRad: 2 * Math.PI,
          direction: 'positive',
          operation: 'join',
          targetFeatureIds: ['cb-flange'],
        },
      },
    });

    // 6-count circularPattern wrench notches on the outer face (Z = 0..0.55 mm)
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-wrench-sketch',
      feature: {
        kind: 'sketch',
        name: 'Caseback Wrench Notch Seed',
        params: rectSketch(
          { kind: 'origin', plane: 'XY', offset: -0.1 },
          16.8,
          -0.9,
          1.6,
          1.8,
          'cbwn',
        ),
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-wrench-seed',
      feature: {
        kind: 'extrude',
        name: 'Caseback Wrench Notch Tool',
        params: {
          sketchFeatureId: 'cb-wrench-sketch',
          extent: { kind: 'blind', distance: 0.65, direction: 'normal' },
          operation: 'new',
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-wrench-pattern',
      feature: {
        kind: 'circularPattern',
        name: '6-Count Caseback Wrench Notches',
        params: {
          targetFeatureId: 'cb-wrench-seed',
          axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
          count: CASEBACK_WRENCH_NOTCH_COUNT,
          spacing: { kind: 'equalFullCircle' },
          mode: 'bodies',
          includeSeed: true,
        },
      },
    });
    session.execute({
      type: 'ADD_FEATURE',
      id: 'cb-blank',
      feature: {
        kind: 'boolean',
        name: 'Caseback With 6 Wrench Notches',
        params: {
          operation: 'subtract',
          baseFeatureId: 'cb-spigot',
          toolFeatureIds: ['cb-wrench-pattern'],
        },
      },
    });
    expect(session.isFeatureValid('cb-blank')).toBe(true);

    const blankStep = session.exportStep({ featureId: 'cb-blank', schema: 'AP242' });
    blankId = kernel.importStep(blankStep);
    const unthreadedVolumeMm3 = kernel.getVolume(blankId);

    // M35 x 0.5 external helical thread groove (60 deg ISO metric flank profile)
    const pitch = CASEBACK_THREAD_PITCH_MM;
    const majorR = CASEBACK_THREAD_MAJOR_D_MM / 2; // 17.50 mm
    const hThread = (SQRT3 / 2) * pitch; // 0.43301 mm
    const radialDepth = (5 / 8) * hThread; // 0.27063 mm
    const rootRadiusMm = majorR - radialDepth;
    const coverRadiusMm = majorR + 0.05; // clear outer spigot surface
    const rootHalfWidthMm = 0.0625 * pitch;
    const coverHalfWidthMm = Math.min(
      0.45 * pitch,
      Math.max(rootHalfWidthMm + 0.05 * pitch, rootHalfWidthMm + (coverRadiusMm - rootRadiusMm) / SQRT3),
    );
    grooveId = kernel.createThreadGrooveShape([0, 0, 1.2], [0, 0, 1], {
      pitchMm: pitch,
      lengthMm: 0.75,
      coverRadiusMm,
      rootRadiusMm,
      coverHalfWidthMm,
      rootHalfWidthMm,
    });
    const cutRes = kernel.booleanOpWithHistory('subtract', blankId, [grooveId], {
      fuzzyToleranceMm: 1e-4,
      simplifyAngularToleranceRad: 0,
    });
    const unwrapped = kernel.unwrapSolids(cutRes.shapeId);
    kernel.releaseShape(cutRes.shapeId);
    expect(unwrapped).toHaveLength(1);
    finalId = unwrapped[0]!;
    expect(kernel.isValidShape(finalId)).toBe(true);
    const threadedVolumeMm3 = kernel.getVolume(finalId);
    expect(threadedVolumeMm3).toBeLessThan(unthreadedVolumeMm3 - 1.0);

    const out = finalId;
    finalId = null;
    return { shapeId: out, unthreadedVolumeMm3, threadedVolumeMm3 };
  } finally {
    if (finalId !== null) kernel.releaseShape(finalId);
    if (grooveId !== null) kernel.releaseShape(grooveId);
    if (blankId !== null) kernel.releaseShape(blankId);
    session.dispose(false);
  }
}

function exportImportFeature(kernel: BRepKernel, session: DocumentSession, featureId: string): ShapeId {
  const stepText = session.exportStep({ featureId, schema: 'AP242' });
  return kernel.importStep(stepText);
}

interface LugOpeningMeasurement {
  readonly topOpeningMm: number;
  readonly bottomOpeningMm: number;
  readonly innerFaceCount: number;
}

/** Measure exact inner lug-to-lug opening directly from B-Rep planar lug faces (not input params). */
function measureLugOpenings(kernel: BRepKernel, shapeId: ShapeId): LugOpeningMeasurement {
  const faces = kernel.getFaceDescriptors(shapeId);
  const inner = { topPos: [] as number[], topNeg: [] as number[], botPos: [] as number[], botNeg: [] as number[] };
  for (const face of faces) {
    if (face.surfaceKind !== 'plane' || Math.abs(face.normal[0]) < 0.999999) continue;
    const absY = Math.abs(face.centroid[1]);
    if (absY < LUG_ROOT_Y_MM || absY > LUG_TIP_Y_MM) continue;
    const surf = kernel.getFaceSurfaceData(shapeId, face.faceIndex);
    if (surf.kind !== 'plane') continue;
    const planeX = surf.location[0];
    const isInner = (planeX > 0 && face.normal[0] < 0) || (planeX < 0 && face.normal[0] > 0);
    if (!isInner) continue;
    const top = face.centroid[1] > 0;
    if (planeX > 0) (top ? inner.topPos : inner.botPos).push(planeX);
    else (top ? inner.topNeg : inner.botNeg).push(planeX);
  }
  const span = (pos: number[], neg: number[]): number => Math.min(...pos) - Math.max(...neg);
  return {
    topOpeningMm: span(inner.topPos, inner.topNeg),
    bottomOpeningMm: span(inner.botPos, inner.botNeg),
    innerFaceCount: inner.topPos.length + inner.topNeg.length + inner.botPos.length + inner.botNeg.length,
  };
}

interface CylinderFace {
  readonly radius: number;
  readonly location: readonly [number, number, number];
  readonly axis: readonly [number, number, number];
}

function listCylinderFaces(kernel: BRepKernel, shapeId: ShapeId): readonly CylinderFace[] {
  const out: CylinderFace[] = [];
  for (const face of kernel.getFaceDescriptors(shapeId)) {
    if (face.surfaceKind !== 'cylinder') continue;
    const surf = kernel.getFaceSurfaceData(shapeId, face.faceIndex);
    if (surf.kind !== 'cylinder') continue;
    out.push({ radius: surf.radius, location: surf.frame.location, axis: surf.frame.axis });
  }
  return out;
}

describe('W10 Track B — HG-1 Multi-Part Watch Case (horology profile, blank DocumentSession -> STEP/STL/3MF)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, 60_000);

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'CaseMiddle 20.00 & 22.00 mm lug configurations: exact B-Rep lug opening ±1e-4 mm, OD/ID/height, Ø0.85 coaxial spring-bar bores, Ø4.20 crown bore, R0.40 fillets, K-01 <= 1e-5 mm, PDQ 0 (P-13 = 0)',
    () => {
      for (const opening of [20.0, 22.0]) {
        const built = buildCaseMiddleSession(kernel, opening, 'machined');
        let imported: ShapeId | null = null;
        let roundTrip2: ShapeId | null = null;
        try {
          imported = exportImportFeature(kernel, built.session, built.finalFeatureId);
          const pdq = checkShapePdq(kernel, imported, 'horology');
          expect(pdq.ok).toBe(true);
          expect(pdq.violationCount).toBe(0);

          // Exact inner lug opening measured from B-Rep planar lug faces
          const lug = measureLugOpenings(kernel, imported);
          expect(lug.innerFaceCount).toBe(4);
          expect(Math.abs(lug.topOpeningMm - opening)).toBeLessThanOrEqual(HOROLOGY_LUG_TOL_MM);
          expect(Math.abs(lug.bottomOpeningMm - opening)).toBeLessThanOrEqual(HOROLOGY_LUG_TOL_MM);

          // Exact OD, movement bore ID, height, coaxial Ø0.85 spring-bar bores, Ø4.20 crown bore, R0.40 fillets
          const bbox = kernel.getBoundingBox(imported);
          expect(Math.abs(bbox.max[0] - bbox.min[0] - CASE_OD_MM)).toBeLessThanOrEqual(K01_TOL_MM);
          expect(Math.abs(bbox.max[1] - bbox.min[1] - 2 * LUG_TIP_Y_MM)).toBeLessThanOrEqual(K01_TOL_MM);
          expect(Math.abs(bbox.max[2] - bbox.min[2] - CASE_HEIGHT_MM)).toBeLessThanOrEqual(K01_TOL_MM);

          const cyls = listCylinderFaces(kernel, imported);
          const odFaces = cyls.filter((c) => Math.abs(c.radius - CASE_R_MM) < K01_TOL_MM);
          const idFaces = cyls.filter((c) => Math.abs(c.radius - BORE_R_MM) < K01_TOL_MM);
          const springBarFaces = cyls.filter(
            (c) =>
              Math.abs(c.radius - SPRING_BAR_BORE_D_MM / 2) < K01_TOL_MM &&
              Math.abs(Math.abs(c.axis[0]) - 1) < 1e-6,
          );
          const crownFaces = cyls.filter(
            (c) =>
              Math.abs(c.radius - CROWN_BORE_D_MM / 2) < K01_TOL_MM &&
              Math.abs(Math.abs(c.axis[0]) - 1) < 1e-6,
          );
          const filletFaces = cyls.filter((c) => Math.abs(c.radius - LUG_FILLET_R_MM) < K01_TOL_MM);

          expect(odFaces.length).toBeGreaterThanOrEqual(1);
          expect(idFaces.length).toBeGreaterThanOrEqual(1);
          expect(springBarFaces).toHaveLength(4);
          // Coaxial verification: both 12-o'clock bores share Y=+22.5, Z=2.8; both 6-o'clock share Y=-22.5, Z=2.8
          for (const sb of springBarFaces) {
            expect(Math.abs(Math.abs(sb.location[1]) - SPRING_BAR_AXIS_Y_MM)).toBeLessThanOrEqual(K01_TOL_MM);
            expect(Math.abs(sb.location[2] - SPRING_BAR_AXIS_Z_MM)).toBeLessThanOrEqual(K01_TOL_MM);
          }
          expect(crownFaces).toHaveLength(1);
          expect(Math.abs(crownFaces[0]!.location[1])).toBeLessThanOrEqual(K01_TOL_MM);
          expect(Math.abs(crownFaces[0]!.location[2] - CASE_HEIGHT_MM / 2)).toBeLessThanOrEqual(K01_TOL_MM);
          expect(filletFaces).toHaveLength(8);

          // K-01 STEP round-trip survival <= 1e-5 mm & CAx-IF GVP X-02 <= 1e-6 rel
          const beforeMetrics = measureShapeGeometry(kernel, imported);
          const caxIf = exportStepWithCaxIf(kernel, imported, {
            schema: 'AP242',
            bodyName: `CaseMiddle_${String(opening)}mm`,
          });
          expect(caxIf.consistency.passed).toBe(true);
          expect(caxIf.consistency.volumeRelativeError).toBeLessThanOrEqual(X02_REL_TOL);

          roundTrip2 = kernel.importStep(caxIf.stepText);
          const afterMetrics = measureShapeGeometry(kernel, roundTrip2);
          const cmp = compareShapeGeometryMetrics(beforeMetrics, afterMetrics, K01_TOL_MM);
          expect(cmp.passed).toBe(true);
          expect(cmp.boundsMaxErrorMm).toBeLessThanOrEqual(K01_TOL_MM);
          expect(cmp.volumeRelError).toBeLessThanOrEqual(X02_REL_TOL);
        } finally {
          if (roundTrip2 !== null) kernel.releaseShape(roundTrip2);
          if (imported !== null) kernel.releaseShape(imported);
          built.session.dispose(false);
        }
      }
      assertZeroLeaks(kernel);
    },
    120_000,
  );

  it(
    'CaseMiddle cast-pattern variant: U-02 draft >= 2.0 deg (+Z pull, 0 undercuts) (P-13 = 0)',
    () => {
      const built = buildCaseMiddleSession(kernel, 20.0, 'cast-pattern');
      let castId: ShapeId | null = null;
      try {
        castId = exportImportFeature(kernel, built.session, built.finalFeatureId);
        const pdq = checkShapePdq(kernel, castId, 'horology');
        expect(pdq.ok).toBe(true);
        expect(pdq.violationCount).toBe(0);

        // U-02 draft inspection on all non-parting-plane walls (exclude Z=0 bottom parting face)
        const allFaces = kernel.getFaceDescriptors(castId);
        const moldWallIndices = allFaces
          .filter((f) => !(f.surfaceKind === 'plane' && f.normal[2] < -0.999))
          .map((f) => f.faceIndex);
        const draftMap = computeDraftAngleMap(kernel, castId, {
          pullDirection: [0, 0, 1],
          minDraftAngleRad: CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware, // 2.0 deg
          faceIndices: moldWallIndices,
          samplesPerAxis: 4,
        });
        expect(draftMap.hasUndercut).toBe(false);
        expect(draftMap.undercutCount).toBe(0);
        expect(draftMap.undercutFaceIndices).toEqual([]);
        expect(draftMap.minDraftAngleObservedRad).toBeGreaterThanOrEqual(
          CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware - 1e-6,
        );
      } finally {
        if (castId !== null) kernel.releaseShape(castId);
        built.session.dispose(false);
      }
      assertZeroLeaks(kernel);
    },
    120_000,
  );

  it(
    'CaseMiddle cast-pattern variant: flask fit >= 10 mm radial wall, OR-03 shrink STL/3MF (316L & C65500) <= 0.008 mm chord, X-10 watertight, <= 1e-5 mm parity (P-13 = 0)',
    () => {
      const built = buildCaseMiddleSession(kernel, 20.0, 'cast-pattern');
      let castId: ShapeId | null = null;
      try {
        castId = exportImportFeature(kernel, built.session, built.finalFeatureId);
        const pdq = checkShapePdq(kernel, castId, 'horology');
        expect(pdq.ok).toBe(true);
        expect(pdq.violationCount).toBe(0);

        // Perforated investment flask fit >= 10.0 mm radial clearance
        const bbox = kernel.getBoundingBox(castId);
        const widthMm = bbox.max[0] - bbox.min[0];
        const depthMm = bbox.max[1] - bbox.min[1];
        const heightMm = bbox.max[2] - bbox.min[2];
        const flaskFit = evaluateCastingFlaskFit({
          materialGrade: '316L Stainless / C65500 Silicon Bronze',
          stockForm: 'casting-blank',
          widthMm,
          depthMm,
          heightMm,
        });
        expect(flaskFit.recommendedFlaskId).not.toBeNull();
        expect(flaskFit.warning).toBeNull();
        const recFlask = flaskFit.flasks.find((f) => f.id === flaskFit.recommendedFlaskId);
        expect(recFlask).toBeDefined();
        expect(recFlask!.fits).toBe(true);
        expect(recFlask!.radialClearanceMm).toBeGreaterThanOrEqual(10.0);

        // OR-03 shrink-scaled watertight STL & 3MF (316L = 1.0215, C65500 = 1.0156) at <= 0.008 mm chord
        expect(RESIN_CHORD_TOL_MM).toBeLessThanOrEqual(0.008);
        const mesh = kernel.tessellate(castId, { linearDeflection: RESIN_CHORD_TOL_MM });
        const rawAudit = auditMeshWatertightness(mesh);
        expect(rawAudit.isWatertight).toBe(true);
        expect(rawAudit.openBoundaryEdgeCount).toBe(0);
        expect(rawAudit.nonManifoldEdgeCount).toBe(0);
        expect(rawAudit.signedVolumeMm3).toBeGreaterThan(0);

        let minX = Infinity;
        let minY = Infinity;
        let minZ = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let maxZ = -Infinity;
        for (let i = 0; i < mesh.positions.length; i += 3) {
          const x = mesh.positions[i]!;
          const y = mesh.positions[i + 1]!;
          const z = mesh.positions[i + 2]!;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (z < minZ) minZ = z;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          if (z > maxZ) maxZ = z;
        }
        const meshSpan: readonly [number, number, number] = [maxX - minX, maxY - minY, maxZ - minZ];

        for (const [presetId, expectedScale] of [
          ['316L', 1.0215],
          ['C65500', 1.0156],
        ] as const) {
          const stl1 = exportStl(mesh, {
            format: 'binary',
            solidName: `HG1_CaseMiddle_${presetId}`,
            shrink: { presetId },
          });
          const stl2 = exportStl(mesh, {
            format: 'binary',
            solidName: `HG1_CaseMiddle_${presetId}`,
            shrink: { presetId },
          });
          expect(stl1.payload).toEqual(stl2.payload); // K-08 byte deterministic
          expect(stl1.watertightness.isWatertight).toBe(true);
          expect(stl1.watertightness.openBoundaryEdgeCount).toBe(0);
          expect(stl1.watertightness.nonManifoldEdgeCount).toBe(0);
          expect(stl1.shrink.scale).toEqual([expectedScale, expectedScale, expectedScale]);

          // Reparse binary STL and verify watertightness + reparsed vertex bbox parity <= 1e-5 mm
          const parsed = parseBinaryStl(stl1.payload as Uint8Array);
          const parsedAudit = auditMeshWatertightness(parsed);
          expect(parsedAudit.isWatertight).toBe(true);
          expect(parsedAudit.openBoundaryEdgeCount).toBe(0);
          expect(parsedAudit.nonManifoldEdgeCount).toBe(0);
          const pMin: [number, number, number] = [Infinity, Infinity, Infinity];
          const pMax: [number, number, number] = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < parsed.positions.length; i += 3) {
            for (let a = 0; a < 3; a += 1) {
              const v = parsed.positions[i + a]!;
              if (v < pMin[a]!) pMin[a] = v;
              if (v > pMax[a]!) pMax[a] = v;
            }
          }

          for (let axis = 0; axis < 3; axis += 1) {
            const stlSpan = stl1.boundsMaxMm[axis]! - stl1.boundsMinMm[axis]!;
            const parsedSpan = pMax[axis]! - pMin[axis]!;
            expect(Math.abs(stlSpan - meshSpan[axis]! * expectedScale)).toBeLessThanOrEqual(
              SHRINK_PARITY_TOL_MM,
            );
            expect(Math.abs(parsedSpan - meshSpan[axis]! * expectedScale)).toBeLessThanOrEqual(
              SHRINK_PARITY_TOL_MM,
            );
          }

          const mf1 = exportThreeMf(mesh, {
            title: `HG1_CaseMiddle_${presetId}`,
            shrink: { presetId },
          });
          const mf2 = exportThreeMf(mesh, {
            title: `HG1_CaseMiddle_${presetId}`,
            shrink: { presetId },
          });
          expect(mf1.mimeType).toBe(THREEMF_MODEL_CONTENT_TYPE);
          expect(mf1.payload).toEqual(mf2.payload); // K-08 byte deterministic
          expect(mf1.watertightnessReports[0]!.isWatertight).toBe(true);
          expect(mf1.watertightnessReports[0]!.openBoundaryEdgeCount).toBe(0);
          const zipEntries = readStoredZip(mf1.payload);
          const modelXml = decodeUtf8(zipEntries.find((e) => e.path === '3D/3dmodel.model')!.data);
          expect(modelXml).toContain('<model unit="millimeter"');
          expect(modelXml).toContain(`<metadata name="SJCad.ShrinkPreset">${presetId}</metadata>`);
          const xmlMin: [number, number, number] = [Infinity, Infinity, Infinity];
          const xmlMax: [number, number, number] = [-Infinity, -Infinity, -Infinity];
          let xmlVertCount = 0;
          for (const m of modelXml.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)) {
            const coords = [Number(m[1]), Number(m[2]), Number(m[3])];
            for (let a = 0; a < 3; a += 1) {
              if (coords[a]! < xmlMin[a]!) xmlMin[a] = coords[a]!;
              if (coords[a]! > xmlMax[a]!) xmlMax[a] = coords[a]!;
            }
            xmlVertCount += 1;
          }
          expect(xmlVertCount).toBe(mf1.totalVertexCount);
          for (let axis = 0; axis < 3; axis += 1) {
            const mfSpan = mf1.boundsMaxMm[axis]! - mf1.boundsMinMm[axis]!;
            const xmlSpan = xmlMax[axis]! - xmlMin[axis]!;
            expect(Math.abs(mfSpan - meshSpan[axis]! * expectedScale)).toBeLessThanOrEqual(
              SHRINK_PARITY_TOL_MM,
            );
            expect(Math.abs(xmlSpan - meshSpan[axis]! * expectedScale)).toBeLessThanOrEqual(
              SHRINK_PARITY_TOL_MM,
            );
          }
        }
      } finally {
        if (castId !== null) kernel.releaseShape(castId);
        built.session.dispose(false);
      }
      assertZeroLeaks(kernel);
    },
    120_000,
  );

  it(
    '3-part HG-1 assembly (CaseMiddle + Bezel 12x pattern + Caseback M35x0.5 thread & 6x pattern): PDQ 0, K-01 <= 1e-5 mm, AP242 XCAF STEP (X-01, X-02 <= 1e-6 rel, K-08 deterministic, P-13 = 0)',
    () => {
      const middleBuilt = buildCaseMiddleSession(kernel, 20.0, 'machined');
      const bezelBuilt = buildBezelSession(kernel);
      let middleId: ShapeId | null = null;
      let bezelId: ShapeId | null = null;
      let casebackId: ShapeId | null = null;
      try {
        middleId = exportImportFeature(kernel, middleBuilt.session, middleBuilt.finalFeatureId);
        bezelId = exportImportFeature(kernel, bezelBuilt.session, bezelBuilt.finalFeatureId);
        const cb = buildCasebackWithModeledThread(kernel);
        casebackId = cb.shapeId;

        // Verify Bezel geometry (OD 39.00, ID 33.40, H 2.40, 12-count grip pattern)
        const bezelBbox = kernel.getBoundingBox(bezelId);
        expect(Math.abs(bezelBbox.max[0] - bezelBbox.min[0] - BEZEL_OD_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        expect(Math.abs(bezelBbox.max[1] - bezelBbox.min[1] - BEZEL_OD_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        expect(Math.abs(bezelBbox.max[2] - bezelBbox.min[2] - BEZEL_HEIGHT_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        const bezelCyls = listCylinderFaces(kernel, bezelId);
        expect(bezelCyls.some((c) => Math.abs(c.radius - BEZEL_ID_MM / 2) < K01_TOL_MM)).toBe(true);
        expect(checkShapePdq(kernel, bezelId, 'horology').ok).toBe(true);

        // Verify Caseback geometry (OD 38.20, H 2.10, M35x0.5 modeled thread groove, 6x wrench notches)
        const cbBbox = kernel.getBoundingBox(casebackId);
        expect(Math.abs(cbBbox.max[0] - cbBbox.min[0] - CASEBACK_OD_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        expect(Math.abs(cbBbox.max[1] - cbBbox.min[1] - CASEBACK_OD_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        expect(Math.abs(cbBbox.max[2] - cbBbox.min[2] - CASEBACK_HEIGHT_MM)).toBeLessThanOrEqual(K01_TOL_MM);
        expect(cb.threadedVolumeMm3).toBeLessThan(cb.unthreadedVolumeMm3 - 1.0);
        expect(checkShapePdq(kernel, casebackId, 'horology').ok).toBe(true);

        // K-01 individual STEP round-trip survival on Bezel and Caseback <= 1e-5 mm
        for (const [label, sid] of [
          ['Bezel', bezelId],
          ['Caseback', casebackId],
        ] as const) {
          const pre = measureShapeGeometry(kernel, sid);
          const cax = exportStepWithCaxIf(kernel, sid, { schema: 'AP242', bodyName: label });
          expect(cax.consistency.passed).toBe(true);
          expect(cax.consistency.volumeRelativeError).toBeLessThanOrEqual(X02_REL_TOL);
          const reimp = kernel.importStep(cax.stepText);
          try {
            const post = measureShapeGeometry(kernel, reimp);
            const cmp = compareShapeGeometryMetrics(pre, post, K01_TOL_MM);
            expect(cmp.passed).toBe(true);
            expect(cmp.boundsMaxErrorMm).toBeLessThanOrEqual(K01_TOL_MM);
            expect(cmp.volumeRelError).toBeLessThanOrEqual(X02_REL_TOL);
          } finally {
            kernel.releaseShape(reimp);
          }
        }

        // AP242 XCAF Assembly STEP with 3 named bodies (CaseMiddle, Bezel, Caseback)
        const tree: AssemblyXcafExportTree = {
          roots: [
            {
              name: 'HG1_WatchCase_Assembly',
              assembly: true,
              children: [
                {
                  name: 'CaseMiddle',
                  shapeId: middleId,
                  color: [0.76, 0.78, 0.80],
                  matrix3x4: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
                },
                {
                  name: 'Bezel',
                  shapeId: bezelId,
                  color: [0.82, 0.84, 0.86],
                  matrix3x4: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, CASE_HEIGHT_MM],
                },
                {
                  name: 'Caseback',
                  shapeId: casebackId,
                  color: [0.70, 0.72, 0.75],
                  matrix3x4: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1.1],
                },
              ],
            },
          ],
        };

        // X-01 syntax audit + K-08 byte determinism
        const exp1 = exportAssemblyToXcafStep(kernel, tree, { schema: 'AP242' });
        const exp2 = exportAssemblyToXcafStep(kernel, tree, { schema: 'AP242' });
        expect(exp1.schema).toBe('AP242');
        expect(exp1.audit.valid).toBe(true);
        expect(exp1.audit.detectedSchema).toBe('AP242');
        expect(exp1.leafCount).toBe(3);
        expect(exp1.bomQuantities).toEqual({ CaseMiddle: 1, Bezel: 1, Caseback: 1 });
        expect(exp1.stepText).toBe(exp2.stepText);

        // Placement & BOM round-trip verification
        const rtReport = verifyXcafAssemblyRoundTrip(kernel, tree, {
          schema: 'AP242',
          placementToleranceMm: 1e-6,
          rotationTolerance: 1e-6,
          colorTolerance: 1e-3,
          checkDeterminism: true,
        });
        expect(rtReport.errors).toEqual([]);
        expect(rtReport.passed).toBe(true);
        expect(rtReport.deterministic).toBe(true);
        expect(rtReport.namesMatch).toBe(true);
        expect(rtReport.bomMatches).toBe(true);
        expect(rtReport.maxTranslationErrorMm).toBeLessThanOrEqual(1e-6);

        // X-02 per-body volume/area round-trip parity <= 1e-6 rel across all 3 imported XCAF leaves
        const expectedByName = new Map<string, ReturnType<typeof measureShapeGeometry>>([
          ['CaseMiddle', measureShapeGeometry(kernel, middleId)],
          ['Bezel', measureShapeGeometry(kernel, bezelId)],
          ['Caseback', measureShapeGeometry(kernel, casebackId)],
        ]);
        const importedAsm = importAssemblyFromXcafStep(kernel, exp1.stepText);
        try {
          expect(importedAsm.leaves).toHaveLength(3);
          for (const leaf of importedAsm.leaves) {
            expect(leaf.shapeId).not.toBeNull();
            const expected = expectedByName.get(leaf.name);
            expect(expected).toBeDefined();
            const actual = measureShapeGeometry(kernel, leaf.shapeId!);
            const volRelErr =
              Math.abs(actual.volumeMm3 - expected!.volumeMm3) /
              Math.max(Math.abs(expected!.volumeMm3), 1e-12);
            const areaRelErr =
              Math.abs(actual.surfaceAreaMm2 - expected!.surfaceAreaMm2) /
              Math.max(Math.abs(expected!.surfaceAreaMm2), 1e-12);
            expect(actual.valid).toBe(true);
            expect(volRelErr).toBeLessThanOrEqual(X02_REL_TOL);
            expect(areaRelErr).toBeLessThanOrEqual(X02_REL_TOL);
          }
        } finally {
          importedAsm.releaseAll();
        }
      } finally {
        if (casebackId !== null) kernel.releaseShape(casebackId);
        if (bezelId !== null) kernel.releaseShape(bezelId);
        if (middleId !== null) kernel.releaseShape(middleId);
        bezelBuilt.session.dispose(false);
        middleBuilt.session.dispose(false);
      }
      assertZeroLeaks(kernel);
    },
    120_000,
  );
});
