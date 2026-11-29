/**
 * Wave 10 Track B — `MG-4` Cast Belt Buckle Golden Acceptance (blank document -> foundry pattern files).
 *
 * Contract (track-b-golden-projects-core.md §1, R13 §3.2, A6 §4 / §5.2):
 * - Blank `DocumentSession` (`machining` profile) driven by `parameters` + `SET_FEATURE_PARAMETER_BINDING`,
 *   evaluated for `strapWidth` = 38.1 mm (1.5 in) AND 31.75 mm (1.25 in).
 * - Feature tree: outer frame sketch + blind extrude (62 × (strapWidth + 14) × 6 mm), inner window cut
 *   (split by tongue-pin crossbar), prong-rest notch cut, +Z pull draft (2.5°, neutral plane Z = 0),
 *   1.2 mm edge fillet.
 * - U-02 draft analysis (`computeDraftAngleMap`, min 2°, pull +Z): 0 undercut samples/faces on all mold walls.
 * - Diagnostic traps: undrafted / 1° walls fail the 2° minimum; reverse (-2.5°) draft flags undercuts.
 * - `evaluateCastingFlaskFit` recommends an owner flask with radial investment wall >= 10.0 mm; an oversized
 *   pattern yields `recommendedFlaskId === null` + warning.
 * - AP242 STEP (auditStepSyntax + K-08), binary STL + 3MF (unit="millimeter") at chord <= 0.010 mm for
 *   C83600 (1.0156), C65500 (1.0156) and ShopCalibrationProfileV1-style custom override (1.0142):
 *   X-10 watertight, positive volume, scaled bbox == nominal bbox × S within <= 1e-5 mm, K-08, P-13 = 0.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  CASTING_DRAFT_PRESETS_RAD,
  computeDraftAngleMap,
  createOcctWasmKernel,
  DocumentSession,
  type BRepKernel,
  type DocumentEvaluation,
  type FaceDescriptor,
  type FeatureId,
  type ShapeId,
  type SketchData,
  type TessellatedMesh,
  type TopoEdgeSelector,
  type TopoFaceSelector,
  type Vec3,
} from '@sjcad/kernel';
import {
  auditMeshWatertightness,
  auditStepSyntax,
  CASTING_SHRINK_PRESETS,
  decodeUtf8,
  evaluateCastingFlaskFit,
  exportStl,
  exportThreeMf,
  parseBinaryStl,
  PERFORATED_INVESTMENT_FLASKS,
  readStoredZip,
  resolveShrinkScale,
  type ShrinkScaleConfig,
} from '../../src/3d/index.js';

const TEST_TIMEOUT_MS = 60_000;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------------------
// MG-4 parametric constants (R13 §3.2)
// ---------------------------------------------------------------------------
const BUCKLE_LEN_MM = 62.0;
const FRAME_BAR_MM = 7.0;
const THICKNESS_MM = 6.0;
const STRAP_CLEARANCE_MM = 1.2;
const CROSSBAR_HALF_MM = 2.0; // 4.0 mm tongue-pin crossbar centred on X = 0
const NOTCH_HALF_WIDTH_MM = 2.0; // 4.0 mm wide prong-rest notch
const NOTCH_DEPTH_MM = 2.0; // 2.0 mm deep into the front frame bar
const DRAFT_DEG = 2.5;
const FILLET_R_MM = 1.2;
const STRAP_WIDTHS_MM = [38.1, 31.75] as const;

/** Chord tolerance for DLP resin pattern printing (inside 0.005–0.012 mm resin band, <= 0.010 mm gate). */
const CHORD_TOL_MM = 0.008;
const CHORD_GATE_MM = 0.01;
const SCALE_PARITY_GATE_MM = 1e-5;
const MIN_DRAFT_RAD = 2.0 * DEG;
const PULL_DIR: Vec3 = [0, 0, 1];

const SHRINK_CASES: readonly { readonly label: string; readonly config: ShrinkScaleConfig; readonly s: number }[] = [
  { label: 'C83600', config: { presetId: 'C83600' }, s: 1.0156 },
  { label: 'C65500', config: { presetId: 'C65500' }, s: 1.0156 },
  {
    label: 'ShopCalibrationProfileV1 custom 1.0142',
    config: { customScale: [1.0142, 1.0142, 1.0142], source: 'shop-measured' },
    s: 1.0142,
  },
];

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

/** Closed polygon sketch from fixed points (point coordinates are parameter-bindable). */
function polygonSketch(
  prefix: string,
  loops: readonly (readonly (readonly [number, number])[])[],
): SketchData {
  const entities: SketchData['entities'][number][] = [];
  loops.forEach((pts, li) => {
    const pid = (i: number): string => `${prefix}${String(li)}-p${String(i)}`;
    pts.forEach(([x, y], i) => {
      entities.push({ id: pid(i), kind: 'point', x, y, construction: false, fixed: true });
    });
    pts.forEach((_, i) => {
      entities.push({
        id: `${prefix}${String(li)}-l${String(i)}`,
        kind: 'line',
        startPointId: pid(i),
        endPointId: pid((i + 1) % pts.length),
        construction: false,
      });
    });
  });
  return { plane: { kind: 'origin', plane: 'XY' }, entities, constraints: [] };
}

interface PointBinding {
  readonly pointId: string;
  readonly axis: 'x' | 'y';
  readonly expression: string;
}

/** Rectangle point bindings in CCW order p0(-x,-y) p1(+x,-y) p2(+x,+y) p3(-x,+y). */
function rectBindings(
  prefix: string,
  x0: string,
  x1: string,
  y0: string,
  y1: string,
): readonly PointBinding[] {
  const p = (i: number): string => `${prefix}-p${String(i)}`;
  return [
    { pointId: p(0), axis: 'x', expression: x0 },
    { pointId: p(0), axis: 'y', expression: y0 },
    { pointId: p(1), axis: 'x', expression: x1 },
    { pointId: p(1), axis: 'y', expression: y0 },
    { pointId: p(2), axis: 'x', expression: x1 },
    { pointId: p(2), axis: 'y', expression: y1 },
    { pointId: p(3), axis: 'x', expression: x0 },
    { pointId: p(3), axis: 'y', expression: y1 },
  ];
}

function rect(x0: number, x1: number, y0: number, y1: number): readonly (readonly [number, number])[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
}

interface BuckleDims {
  readonly outerW: number;
  readonly windowHalfW: number;
}

function buckleDims(strapWidth: number): BuckleDims {
  return {
    outerW: strapWidth + 2 * FRAME_BAR_MM,
    windowHalfW: (strapWidth + STRAP_CLEARANCE_MM) / 2,
  };
}

interface BuckleDocument {
  readonly session: DocumentSession;
  readonly finalFeatureId: FeatureId;
  readonly draftFeatureId: FeatureId;
  readonly cutFeatureId: FeatureId;
  readonly filletedEdgeCount: number;
}

/**
 * Build the MG-4 buckle from a BLANK DocumentSession purely through serializable commands.
 * `draftAngleRad` overrides the bound draft for diagnostic traps (`null` => no draft feature at all).
 */
function buildBuckleDocument(
  kernel: BRepKernel,
  strapWidth: number,
  options: { readonly draftDeg: number | null; readonly fillet: boolean },
): BuckleDocument {
  const draftDegParam = options.draftDeg ?? DRAFT_DEG;
  const session = new DocumentSession(kernel, [], {
    documentName: 'MG-4 Cast Belt Buckle',
    precisionProfile: 'machining',
    parameters: [
      { name: 'strapWidth', expression: `${String(strapWidth)} mm`, unit: 'mm' },
      { name: 'frameBar', expression: `${String(FRAME_BAR_MM)} mm`, unit: 'mm' },
      { name: 'buckleLen', expression: `${String(BUCKLE_LEN_MM)} mm`, unit: 'mm' },
      { name: 'thickness', expression: `${String(THICKNESS_MM)} mm`, unit: 'mm' },
      { name: 'strapClr', expression: `${String(STRAP_CLEARANCE_MM)} mm`, unit: 'mm' },
      { name: 'crossbarHalf', expression: `${String(CROSSBAR_HALF_MM)} mm`, unit: 'mm' },
      { name: 'draftDeg', expression: `${String(draftDegParam)} deg`, unit: 'rad' },
      { name: 'filletR', expression: `${String(FILLET_R_MM)} mm`, unit: 'mm' },
    ],
  });

  try {
    const d = buckleDims(strapWidth);
    const halfL = BUCKLE_LEN_MM / 2;
    const winHalfL = halfL - FRAME_BAR_MM;

    // (1) Outer frame sketch + (2) blind extrude
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'sketch',
        name: 'Outer Frame Sketch',
        params: polygonSketch('of', [rect(-halfL, halfL, -d.outerW / 2, d.outerW / 2)]),
      },
    });
    const outerSketchId = 'feat-1';
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'extrude',
        name: 'Outer Frame Extrude',
        params: {
          sketchFeatureId: outerSketchId,
          extent: { kind: 'blind', distance: THICKNESS_MM, direction: 'normal' },
          operation: 'new',
        },
      },
    });
    const frameId = 'feat-2';

    // (3) Inner window sketch split by tongue-pin crossbar + through cut
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'sketch',
        name: 'Strap Window + Crossbar Sketch',
        params: polygonSketch('win', [
          rect(-winHalfL, -CROSSBAR_HALF_MM, -d.windowHalfW, d.windowHalfW),
          rect(CROSSBAR_HALF_MM, winHalfL, -d.windowHalfW, d.windowHalfW),
        ]),
      },
    });
    const windowSketchId = 'feat-3';
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'extrude',
        name: 'Strap Window Cut',
        params: {
          sketchFeatureId: windowSketchId,
          extent: { kind: 'through', direction: 'both' },
          operation: 'cut',
          targetFeatureIds: [frameId],
        },
      },
    });
    const windowCutId = 'feat-4';

    // (4) Prong-rest notch cut into the front frame bar
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'sketch',
        name: 'Prong Rest Notch Sketch',
        params: polygonSketch('nt', [
          rect(winHalfL - 1, winHalfL + NOTCH_DEPTH_MM, -NOTCH_HALF_WIDTH_MM, NOTCH_HALF_WIDTH_MM),
        ]),
      },
    });
    const notchSketchId = 'feat-5';
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'extrude',
        name: 'Prong Rest Notch Cut',
        params: {
          sketchFeatureId: notchSketchId,
          extent: { kind: 'through', direction: 'both' },
          operation: 'cut',
          targetFeatureIds: [windowCutId],
        },
      },
    });
    const notchCutId = 'feat-6';

    // Parameter bindings (frame outline, window, crossbar, extrude depth)
    const bindings: { featureId: FeatureId; targetPath: string; expression: string }[] = [];
    for (const b of rectBindings(
      'of0',
      '-buckleLen / 2',
      'buckleLen / 2',
      '-(strapWidth + 2 * frameBar) / 2',
      '(strapWidth + 2 * frameBar) / 2',
    )) {
      bindings.push({ featureId: outerSketchId, targetPath: `sketch.entity.${b.pointId}.${b.axis}`, expression: b.expression });
    }
    bindings.push({ featureId: frameId, targetPath: 'extent.distance', expression: 'thickness' });
    for (const b of rectBindings(
      'win0',
      '-(buckleLen / 2 - frameBar)',
      '-crossbarHalf',
      '-(strapWidth + strapClr) / 2',
      '(strapWidth + strapClr) / 2',
    )) {
      bindings.push({ featureId: windowSketchId, targetPath: `sketch.entity.${b.pointId}.${b.axis}`, expression: b.expression });
    }
    for (const b of rectBindings(
      'win1',
      'crossbarHalf',
      'buckleLen / 2 - frameBar',
      '-(strapWidth + strapClr) / 2',
      '(strapWidth + strapClr) / 2',
    )) {
      bindings.push({ featureId: windowSketchId, targetPath: `sketch.entity.${b.pointId}.${b.axis}`, expression: b.expression });
    }
    for (const b of bindings) {
      session.execute({ type: 'SET_FEATURE_PARAMETER_BINDING', binding: b });
    }

    let lastId: FeatureId = notchCutId;
    let draftFeatureId: FeatureId = notchCutId;

    // (5) +Z pull draft on every vertical mold wall (outer + window + crossbar + notch), neutral plane Z = 0
    if (options.draftDeg !== null) {
      const wallFaces = session
        .getFeatureFaces(notchCutId)
        .filter((f) => Math.abs(f.normal[2]) < 0.1)
        .map(toFaceSelector);
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'draft',
          name: `Casting Draft ${String(options.draftDeg)} deg`,
          params: {
            targetFeatureId: notchCutId,
            faces: wallFaces,
            angleRad: options.draftDeg * DEG,
            pullDirection: PULL_DIR,
            neutralPlane: { kind: 'origin', plane: 'XY' },
          },
        },
      });
      draftFeatureId = 'feat-7';
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: draftFeatureId, targetPath: 'angleRad', expression: 'draftDeg' },
      });
      lastId = draftFeatureId;
    }

    // (6) 1.2 mm edge fillet on the top (wax/resin flow & leather-contact) perimeter edges
    let filletedEdgeCount = 0;
    if (options.fillet) {
      const topEdges: TopoEdgeSelector[] = session
        .getFeatureEdges(lastId)
        .filter((e) => Math.abs(e.midPoint[2] - THICKNESS_MM) < 1e-6 && Math.abs(e.tangent[2]) < 1e-6)
        .map((e) => ({
          topoTag: e.topoTag,
          edgeIndex: e.edgeIndex,
          midPointHint: e.midPoint,
          tangentHint: e.tangent,
          lengthHint: e.length,
        }));
      filletedEdgeCount = topEdges.length;
      const filletId = `feat-${String(options.draftDeg !== null ? 8 : 7)}`;
      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Top Edge Fillet 1.2 mm',
          params: { targetFeatureId: lastId, edges: topEdges, radius: FILLET_R_MM },
        },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: filletId, targetPath: 'radius', expression: 'filletR' },
      });
      lastId = filletId;
    }

    return { session, finalFeatureId: lastId, draftFeatureId, cutFeatureId: notchCutId, filletedEdgeCount };
  } catch (err) {
    session.dispose(false);
    throw err;
  }
}

/** Faces that are mold walls (exclude the parting-plane face lying on the neutral plane Z = 0, normal -Z). */
function moldWallFaceIndices(kernel: BRepKernel, shapeId: ShapeId): number[] {
  return kernel
    .getFaceDescriptors(shapeId)
    .filter((f) => !(f.normal[2] < -0.999 && Math.abs(f.centroid[2]) < 1e-6))
    .map((f) => f.faceIndex);
}

function meshBounds(mesh: TessellatedMesh): { min: Vec3; max: Vec3 } {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < mesh.vertexCount; i += 1) {
    for (let a = 0; a < 3; a += 1) {
      const v = mesh.positions[i * 3 + a]!;
      if (v < min[a]!) min[a] = v;
      if (v > max[a]!) max[a] = v;
    }
  }
  return { min, max };
}

/** Parse all `<vertex x= y= z=>` coordinates from a 3MF model XML and return the bounding box. */
function threeMfVertexBounds(modelXml: string): { min: Vec3; max: Vec3; count: number } {
  const re = /<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g;
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let count = 0;
  for (const m of modelXml.matchAll(re)) {
    const v = [Number(m[1]), Number(m[2]), Number(m[3])];
    for (let a = 0; a < 3; a += 1) {
      if (v[a]! < min[a]!) min[a] = v[a]!;
      if (v[a]! > max[a]!) max[a] = v[a]!;
    }
    count += 1;
  }
  return { min, max, count };
}

/**
 * Measured maximum chordal deviation: project every triangle centroid & edge midpoint of every
 * non-planar B-Rep face group back onto its exact B-Rep face surface.
 */
function measureMaxChordErrorMm(kernel: BRepKernel, shapeId: ShapeId, mesh: TessellatedMesh): number {
  const groups = mesh.faceGroups;
  if (groups === undefined) throw new Error('face-grouped tessellation required for chord measurement');
  const planar = new Set(
    kernel
      .getFaceDescriptors(shapeId)
      .filter((f) => f.surfaceKind === 'plane')
      .map((f) => f.faceIndex),
  );
  let maxErr = 0;
  const P = mesh.positions;
  const I = mesh.indices;
  for (let g = 0; g + 2 < groups.length; g += 3) {
    const triStart = groups[g]!;
    const triCount = groups[g + 1]!;
    const faceIndex = groups[g + 2]!;
    if (planar.has(faceIndex)) continue;
    for (let t = triStart; t < triStart + triCount; t += 1) {
      const a = I[t * 3]! * 3;
      const b = I[t * 3 + 1]! * 3;
      const c = I[t * 3 + 2]! * 3;
      const samples: Vec3[] = [
        [(P[a]! + P[b]! + P[c]!) / 3, (P[a + 1]! + P[b + 1]! + P[c + 1]!) / 3, (P[a + 2]! + P[b + 2]! + P[c + 2]!) / 3],
        [(P[a]! + P[b]!) / 2, (P[a + 1]! + P[b + 1]!) / 2, (P[a + 2]! + P[b + 2]!) / 2],
        [(P[b]! + P[c]!) / 2, (P[b + 1]! + P[c + 1]!) / 2, (P[b + 2]! + P[c + 2]!) / 2],
        [(P[c]! + P[a]!) / 2, (P[c + 1]! + P[a + 1]!) / 2, (P[c + 2]! + P[a + 2]!) / 2],
      ];
      for (const s of samples) {
        const q = kernel.projectPointOnFace(shapeId, s, faceIndex);
        const err = Math.hypot(q[0] - s[0], q[1] - s[1], q[2] - s[2]);
        if (err > maxErr) maxErr = err;
      }
    }
  }
  return maxErr;
}

function lastEval(session: DocumentSession): DocumentEvaluation {
  return session.evaluate();
}

describe('MG-4 Cast Belt Buckle — blank DocumentSession -> U-02 draft, flask fit, AP242 STEP, shrink STL/3MF (Wave 10 Track B)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it(
    'builds the parametric buckle from a blank document and re-evaluates both 38.1 mm and 31.75 mm strapWidth via SET_PARAMETER with exact frame dimensions',
    () => {
      const doc = buildBuckleDocument(kernel, 38.1, { draftDeg: DRAFT_DEG, fillet: true });
      const handles: ShapeId[] = [];
      try {
        const { session } = doc;
        expect(doc.filletedEdgeCount).toBeGreaterThanOrEqual(4);

        for (const strapWidth of STRAP_WIDTHS_MM) {
          session.execute({
            type: 'SET_PARAMETER',
            parameter: { name: 'strapWidth', expression: `${String(strapWidth)} mm`, unit: 'mm' },
          });
          const evaluation = lastEval(session);
          expect(evaluation.state).toBeDefined();
          for (const id of ['feat-2', 'feat-4', 'feat-6', doc.draftFeatureId, doc.finalFeatureId]) {
            expect(session.isFeatureValid(id), `${id} valid @ strapWidth=${String(strapWidth)}`).toBe(true);
          }

          const d = buckleDims(strapWidth);
          // Pre-draft (feat-6) volume is exactly analytic: frame - 2 windows - notch remainder
          const winL = BUCKLE_LEN_MM / 2 - FRAME_BAR_MM - CROSSBAR_HALF_MM;
          const expectedCutVol =
            THICKNESS_MM *
            (BUCKLE_LEN_MM * d.outerW - 2 * winL * 2 * d.windowHalfW - NOTCH_DEPTH_MM * 2 * NOTCH_HALF_WIDTH_MM);
          const cutFeat = evaluation.features.find((f) => f.id === doc.cutFeatureId);
          expect(Math.abs((cutFeat?.volume ?? 0) - expectedCutVol) / expectedCutVol).toBeLessThan(1e-9);

          // Exact B-Rep bounding box of the final drafted + filleted pattern (draft tapers inward from Z = 0)
          const shapeId = kernel.importStep(session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' }));
          handles.push(shapeId);
          expect(kernel.isValidShape(shapeId)).toBe(true);
          const mesh = kernel.tessellate(shapeId, { linearDeflection: CHORD_TOL_MM });
          const bb = meshBounds(mesh);
          expect(Math.abs(bb.max[0] - bb.min[0] - BUCKLE_LEN_MM)).toBeLessThanOrEqual(1e-5);
          expect(Math.abs(bb.max[1] - bb.min[1] - d.outerW)).toBeLessThanOrEqual(1e-5);
          expect(Math.abs(bb.max[2] - bb.min[2] - THICKNESS_MM)).toBeLessThanOrEqual(1e-5);
          const finalFeat = evaluation.features.find((f) => f.id === doc.finalFeatureId);
          expect(finalFeat?.volume ?? 0).toBeGreaterThan(0);
          expect(finalFeat?.volume ?? 0).toBeLessThan(expectedCutVol);
        }
      } finally {
        for (const h of handles) kernel.releaseShape(h);
        doc.session.dispose(false);
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'U-02: drafted + filleted buckle has 0 undercut samples/faces and every mold wall meets the 2.0° minimum (>= 2.5° measured) for both strap widths',
    () => {
      expect(DRAFT_DEG * DEG).toBeGreaterThanOrEqual(CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware);
      for (const strapWidth of STRAP_WIDTHS_MM) {
        const doc = buildBuckleDocument(kernel, strapWidth, { draftDeg: DRAFT_DEG, fillet: true });
        let shapeId: ShapeId | null = null;
        try {
          shapeId = kernel.importStep(doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' }));
          const wallFaces = moldWallFaceIndices(kernel, shapeId);
          const allFaces = kernel.getFaceDescriptors(shapeId);
          // Exactly one parting-plane face (Z = 0) is excluded from mold-wall inspection
          expect(allFaces.length - wallFaces.length).toBe(1);

          const map = computeDraftAngleMap(kernel, shapeId, {
            pullDirection: PULL_DIR,
            minDraftAngleRad: MIN_DRAFT_RAD,
            faceIndices: wallFaces,
          });
          expect(map.sampleCount).toBeGreaterThan(wallFaces.length);
          expect(map.undercutCount).toBe(0);
          expect(map.hasUndercut).toBe(false);
          expect(map.undercutFaceIndices).toEqual([]);
          expect(map.worstUndercutAngleRad).toBeNull();
          expect(map.samples.every((s) => s.meetsMinDraft)).toBe(true);
          expect(map.faceSummaries.every((f) => f.meetsMinDraft && f.classification === 'positive')).toBe(true);
          // Drafted planar walls sit at exactly 2.5° (fillets blend tangentially from 2.5° up to 90°)
          expect(map.minDraftAngleObservedRad).toBeGreaterThanOrEqual(MIN_DRAFT_RAD);
          expect(Math.abs(map.minDraftAngleObservedRad - DRAFT_DEG * DEG)).toBeLessThanOrEqual(1e-6);
          expect(map.maxDraftAngleObservedRad).toBeCloseTo(Math.PI / 2, 9);
        } finally {
          if (shapeId !== null) kernel.releaseShape(shapeId);
          doc.session.dispose(false);
        }
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'diagnostic trap: undrafted and 1° walls fail the 2.0° minimum, and a reversed -2.5° draft is flagged as undercut by U-02',
    () => {
      const cases: readonly { readonly label: string; readonly draftDeg: number | null }[] = [
        { label: 'undrafted', draftDeg: null },
        { label: '1.0 deg', draftDeg: 1.0 },
        { label: 'reverse -2.5 deg', draftDeg: -DRAFT_DEG },
      ];
      for (const c of cases) {
        const doc = buildBuckleDocument(kernel, 38.1, { draftDeg: c.draftDeg, fillet: false });
        let shapeId: ShapeId | null = null;
        try {
          shapeId = kernel.importStep(doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' }));
          const descriptors = kernel.getFaceDescriptors(shapeId);
          const wallFaces = moldWallFaceIndices(kernel, shapeId);
          const sideWallCount = descriptors.filter(
            (f) => wallFaces.includes(f.faceIndex) && Math.abs(f.normal[2]) < 0.1,
          ).length;
          // 4 outer + 4 window A + (3 window B + 2 split front-bar walls + 3 notch walls) = 16 vertical mold walls
          expect(sideWallCount).toBe(16);

          const map = computeDraftAngleMap(kernel, shapeId, {
            pullDirection: PULL_DIR,
            minDraftAngleRad: MIN_DRAFT_RAD,
            faceIndices: wallFaces,
          });
          const failingFaces = map.faceSummaries.filter((f) => !f.meetsMinDraft);
          expect(failingFaces.length, c.label).toBe(sideWallCount);
          expect(map.samples.some((s) => !s.meetsMinDraft)).toBe(true);

          if (c.draftDeg !== null && c.draftDeg < 0) {
            expect(map.hasUndercut).toBe(true);
            expect(map.undercutFaceIndices.length).toBe(sideWallCount);
            expect(map.worstUndercutAngleRad).not.toBeNull();
            expect(Math.abs(map.worstUndercutAngleRad! + DRAFT_DEG * DEG)).toBeLessThanOrEqual(1e-6);
          } else {
            // Sub-minimum but non-negative draft => flagged neutral (fails min draft), not silently positive
            expect(failingFaces.every((f) => f.classification === 'neutral')).toBe(true);
            const expectedMin = (c.draftDeg ?? 0) * DEG;
            expect(Math.abs(map.minDraftAngleObservedRad - expectedMin)).toBeLessThanOrEqual(1e-6);
          }
        } finally {
          if (shapeId !== null) kernel.releaseShape(shapeId);
          doc.session.dispose(false);
        }
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'OR-03 flask fit: B-Rep pattern envelope fits an owner perforated flask with >= 10.0 mm radial investment wall; oversized pattern => null + warning',
    () => {
      for (const strapWidth of STRAP_WIDTHS_MM) {
        const doc = buildBuckleDocument(kernel, strapWidth, { draftDeg: DRAFT_DEG, fillet: true });
        let shapeId: ShapeId | null = null;
        try {
          shapeId = kernel.importStep(doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' }));
          const bb = meshBounds(kernel.tessellate(shapeId, { linearDeflection: CHORD_TOL_MM }));
          const widthMm = bb.max[0] - bb.min[0];
          const depthMm = bb.max[1] - bb.min[1];
          const heightMm = bb.max[2] - bb.min[2];
          const advisory = evaluateCastingFlaskFit({
            materialGrade: 'C83600 Leaded Red Brass (investment cast)',
            stockForm: 'casting-blank',
            widthMm,
            depthMm,
            heightMm,
          });
          expect(advisory.recommendedFlaskId).not.toBeNull();
          expect(advisory.warning).toBeNull();
          const rec = advisory.flasks.find((f) => f.id === advisory.recommendedFlaskId)!;
          expect(rec.fits).toBe(true);
          expect(rec.radialClearanceMm).toBeGreaterThanOrEqual(10.0);
          expect(PERFORATED_INVESTMENT_FLASKS.some((f) => f.id === rec.id)).toBe(true);
          expect(advisory.patternBoundingDiameterMm).toBeCloseTo(Math.hypot(widthMm, depthMm), 3);

          // The shrink-scaled printed pattern (× 1.0156) must still be accepted by the same owner flask
          const s = CASTING_SHRINK_PRESETS.C83600.scaleFactor;
          const scaled = evaluateCastingFlaskFit({
            materialGrade: 'C83600 scaled resin pattern',
            stockForm: 'casting-blank',
            widthMm: widthMm * s,
            depthMm: depthMm * s,
            heightMm: heightMm * s,
          });
          expect(scaled.recommendedFlaskId).toBe(advisory.recommendedFlaskId);
        } finally {
          if (shapeId !== null) kernel.releaseShape(shapeId);
          doc.session.dispose(false);
        }
      }

      // Diagnostic trap: oversized pattern (3× buckle) exceeds the largest stocked 4 × 6 in flask
      const oversized = evaluateCastingFlaskFit({
        materialGrade: 'C83600 oversized pattern',
        stockForm: 'casting-blank',
        widthMm: 3 * BUCKLE_LEN_MM,
        depthMm: 3 * (38.1 + 2 * FRAME_BAR_MM),
        heightMm: 3 * THICKNESS_MM,
      });
      expect(oversized.recommendedFlaskId).toBeNull();
      expect(oversized.recommendedFlaskLabel).toBeNull();
      expect(oversized.warning).not.toBeNull();
      expect(oversized.warning).toContain('4 × 6 in');
      expect(oversized.flasks.every((f) => !f.fits)).toBe(true);
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'AP242 STEP export is syntactically valid (mm units, product definition), K-08 byte-identical, and round-trips the evaluated volume',
    () => {
      for (const strapWidth of STRAP_WIDTHS_MM) {
        const doc = buildBuckleDocument(kernel, strapWidth, { draftDeg: DRAFT_DEG, fillet: true });
        let shapeId: ShapeId | null = null;
        try {
          const stepA = doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' });
          const stepB = doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' });
          expect(stepA).toBe(stepB);
          const audit = auditStepSyntax(stepA, 'AP242');
          expect(audit.valid, audit.errors.join('; ')).toBe(true);
          expect(audit.detectedSchema).toBe('AP242');
          expect(audit.hasMillimeterLengthUnit).toBe(true);
          expect(audit.hasProductDefinition).toBe(true);

          shapeId = kernel.importStep(stepA);
          expect(kernel.isValidShape(shapeId)).toBe(true);
          const evaluated = doc.session.evaluate().features.find((f) => f.id === doc.finalFeatureId)!;
          const vol = kernel.getVolume(shapeId);
          expect(Math.abs(vol - evaluated.volume) / evaluated.volume).toBeLessThanOrEqual(1e-6);
        } finally {
          if (shapeId !== null) kernel.releaseShape(shapeId);
          doc.session.dispose(false);
        }
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'X-10 / OR-03: binary STL + 3MF at chord <= 0.010 mm for C83600, C65500 and custom 1.0142 are watertight, scale-exact (<= 1e-5 mm) and K-08 deterministic',
    () => {
      for (const strapWidth of STRAP_WIDTHS_MM) {
        const doc = buildBuckleDocument(kernel, strapWidth, { draftDeg: DRAFT_DEG, fillet: true });
        let shapeId: ShapeId | null = null;
        try {
          shapeId = kernel.importStep(doc.session.exportStep({ featureId: doc.finalFeatureId, schema: 'AP242' }));
          const mesh = kernel.tessellateWithFaces(shapeId, { linearDeflection: CHORD_TOL_MM });
          const chordErr = measureMaxChordErrorMm(kernel, shapeId, mesh);
          expect(chordErr).toBeGreaterThan(0);
          expect(chordErr).toBeLessThanOrEqual(CHORD_GATE_MM);

          const d = buckleDims(strapWidth);
          // Nominal CAD envelope (origin-anchored): X ∈ [-31, 31], Y ∈ [-W/2, W/2], Z ∈ [0, 6]
          const nominalMin: Vec3 = [-BUCKLE_LEN_MM / 2, -d.outerW / 2, 0];
          const nominalMax: Vec3 = [BUCKLE_LEN_MM / 2, d.outerW / 2, THICKNESS_MM];
          const nominalVolume = kernel.getVolume(shapeId);

          for (const sc of SHRINK_CASES) {
            const resolved = resolveShrinkScale(sc.config);
            expect(resolved.scale).toEqual([sc.s, sc.s, sc.s]);
            expect(resolved.anchor).toBe('origin');

            // --- Binary STL ---
            const stlA = exportStl(mesh, { format: 'binary', solidName: `MG4_Buckle_${sc.label}`, shrink: sc.config });
            const stlB = exportStl(mesh, { format: 'binary', solidName: `MG4_Buckle_${sc.label}`, shrink: sc.config });
            expect(stlA.payload).toEqual(stlB.payload); // K-08
            expect(stlA.shrink.scale).toEqual([sc.s, sc.s, sc.s]);
            const w = stlA.watertightness;
            expect(w.isWatertight).toBe(true);
            expect(w.openBoundaryEdgeCount).toBe(0);
            expect(w.nonManifoldEdgeCount).toBe(0);
            expect(w.inconsistentWindingEdgeCount).toBe(0);
            expect(w.degenerateTriangleCount).toBe(0);
            expect(w.signedVolumeMm3).toBeGreaterThan(0);

            const reparsed = parseBinaryStl(stlA.payload as Uint8Array);
            const reAudit = auditMeshWatertightness(reparsed);
            expect(reAudit.isWatertight).toBe(true);
            expect(reAudit.openBoundaryEdgeCount).toBe(0);
            expect(reAudit.nonManifoldEdgeCount).toBe(0);
            expect(reAudit.signedVolumeMm3).toBeGreaterThan(0);
            // Mesh volume tracks B-Rep volume × S³ (chordal sag only on 1.2 mm fillets)
            const expectedVol = nominalVolume * sc.s ** 3;
            expect(Math.abs(reAudit.signedVolumeMm3 - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-3);

            const stlBounds = meshBounds(reparsed);
            for (let a = 0; a < 3; a += 1) {
              expect(Math.abs(stlBounds.min[a]! - nominalMin[a]! * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
              expect(Math.abs(stlBounds.max[a]! - nominalMax[a]! * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
              const lCad = nominalMax[a]! - nominalMin[a]!;
              expect(Math.abs(stlBounds.max[a]! - stlBounds.min[a]! - lCad * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
              expect(Math.abs(stlA.boundsMaxMm[a]! - stlA.boundsMinMm[a]! - lCad * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
            }

            // --- 3MF (unit="millimeter") ---
            const mfA = exportThreeMf(mesh, { title: `MG4 Buckle ${sc.label}`, shrink: sc.config });
            const mfB = exportThreeMf(mesh, { title: `MG4 Buckle ${sc.label}`, shrink: sc.config });
            expect(mfA.payload).toEqual(mfB.payload); // K-08
            expect(mfA.objectCount).toBe(1);
            const mw = mfA.watertightnessReports[0]!;
            expect(mw.isWatertight).toBe(true);
            expect(mw.openBoundaryEdgeCount).toBe(0);
            expect(mw.nonManifoldEdgeCount).toBe(0);
            expect(mw.signedVolumeMm3).toBeGreaterThan(0);

            const entries = readStoredZip(mfA.payload);
            const model = entries.find((e) => e.path === '3D/3dmodel.model');
            expect(model).toBeDefined();
            const modelXml = decodeUtf8(model!.data);
            expect(modelXml).toContain('<model unit="millimeter"');
            const mfBounds = threeMfVertexBounds(modelXml);
            expect(mfBounds.count).toBe(mfA.totalVertexCount);
            for (let a = 0; a < 3; a += 1) {
              expect(Math.abs(mfBounds.min[a]! - nominalMin[a]! * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
              expect(Math.abs(mfBounds.max[a]! - nominalMax[a]! * sc.s)).toBeLessThanOrEqual(SCALE_PARITY_GATE_MM);
            }
          }
        } finally {
          if (shapeId !== null) kernel.releaseShape(shapeId);
          doc.session.dispose(false);
        }
      }
      assertZeroLeaks(kernel);
    },
    TEST_TIMEOUT_MS,
  );
});
