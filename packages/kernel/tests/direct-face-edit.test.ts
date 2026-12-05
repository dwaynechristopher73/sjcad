import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import {
  deserializeDocument,
  DocumentMigrationError,
  serializeDocument,
} from '../src/document/document-persistence.js';
import { DocumentSession } from '../src/document/document-session.js';
import {
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  defaultFeatureName,
  type DocumentEvaluation,
} from '../src/document/feature-schema.js';
import {
  getExpectedBindingDimension,
  resolveFeatureWithBindings,
} from '../src/document/parameter-bindings.js';
import {
  getDirectFeatureDependencies,
  TimelineReorderError,
  validateFeatureReorder,
} from '../src/document/timeline-reorder.js';
import {
  computeAffineVolumeDeterminant,
  computeAnisotropicScaleMatrix,
  computePlanarFaceNormalOffsetMm,
  computeRotationNeutralPlaneNormal,
  normalizeDirectFaceEditParams,
  type DirectFaceEditFeatureParams,
} from '../src/features/direct-edit-schema.js';
import type { BRepKernel, ShapeId, TessellatedMesh, Vec3 } from '../src/port/brep-kernel.js';
import type { PrecisionProfileId } from '../src/precision/precision-profile.js';
import {
  TopologyOperationError,
  type FaceDescriptor,
  type TopoFaceSelector,
} from '../src/topology/topology-naming.js';

const DEG = Math.PI / 180;

function faceToSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: [face.normal[0], face.normal[1], face.normal[2]],
    centroidHint: [face.centroid[0], face.centroid[1], face.centroid[2]],
    areaHint: face.area,
  };
}

function findPlanarFaceByNormal(
  faces: readonly FaceDescriptor[],
  targetNormal: Vec3,
  dotMin = 0.999,
): FaceDescriptor {
  const found = faces.find(
    (f) =>
      f.surfaceKind === 'plane' &&
      f.normal[0] * targetNormal[0] +
        f.normal[1] * targetNormal[1] +
        f.normal[2] * targetNormal[2] >=
        dotMin,
  );
  if (found === undefined) {
    throw new Error(`No planar face matching normal [${targetNormal.join(', ')}]`);
  }
  return found;
}

function angleBetweenVec3(a: Vec3, b: Vec3): number {
  const la = Math.hypot(a[0], a[1], a[2]);
  const lb = Math.hypot(b[0], b[1], b[2]);
  const dot = Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb)));
  return Math.acos(dot);
}

/** Quantized edge-manifold watertightness audit on a triangle mesh (X-10 invariant). */
function auditWatertightMesh(mesh: TessellatedMesh): {
  readonly openEdges: number;
  readonly nonManifoldEdges: number;
  readonly isWatertight: boolean;
} {
  const quant = (v: number): number => Math.round(v * 1e4);
  const vertKey = (idx: number): string => {
    const o = idx * 3;
    return `${String(quant(mesh.positions[o]!))},${String(quant(mesh.positions[o + 1]!))},${String(quant(mesh.positions[o + 2]!))}`;
  };
  const edgeCounts = new Map<string, number>();
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const k0 = vertKey(mesh.indices[i]!);
    const k1 = vertKey(mesh.indices[i + 1]!);
    const k2 = vertKey(mesh.indices[i + 2]!);
    const pairs: readonly (readonly [string, string])[] = [
      [k0, k1],
      [k1, k2],
      [k2, k0],
    ];
    for (const [a, b] of pairs) {
      if (a === b) continue;
      const edgeKey = a < b ? `${a}|${b}` : `${b}|${a}`;
      edgeCounts.set(edgeKey, (edgeCounts.get(edgeKey) ?? 0) + 1);
    }
  }
  let openEdges = 0;
  let nonManifoldEdges = 0;
  for (const count of edgeCounts.values()) {
    if (count === 1) openEdges++;
    else if (count > 2) nonManifoldEdges++;
  }
  return {
    openEdges,
    nonManifoldEdges,
    isWatertight: mesh.triangleCount > 0 && openEdges === 0 && nonManifoldEdges === 0,
  };
}

function hashEvaluation(ev: DocumentEvaluation): string {
  const h = createHash('sha256');
  h.update(`v:${ev.totalVisibleVolume.toFixed(6)}|c:${String(ev.visibleFeatureCount)}`);
  for (const f of ev.features) {
    h.update(`|${f.id}:${f.kind}:${f.volume.toFixed(6)}:${String(f.suppressed)}`);
    if (f.boundingBox !== null) {
      h.update(
        `:${f.boundingBox.min.map((n) => n.toFixed(5)).join(',')}:${f.boundingBox.max.map((n) => n.toFixed(5)).join(',')}`,
      );
    }
  }
  return h.digest('hex');
}

describe('Wave 16 Track B — Pure-TS Direct Face Edit & Affine Schema (EQ-BREP-001, EQ-BREP-002)', () => {
  it('EQ-BREP-001 computePlanarFaceNormalOffsetMm computes exact d_F = delta · n_hat & validates inputs', () => {
    expect(computePlanarFaceNormalOffsetMm([3, 4, 5], [0, 0, 1])).toBeCloseTo(5, 12);
    expect(computePlanarFaceNormalOffsetMm([3, 4, -5], [0, 0, 1])).toBeCloseTo(-5, 12);
    expect(computePlanarFaceNormalOffsetMm([7, -2, 0], [0, 0, 1])).toBeCloseTo(0, 12);
    // Unnormalized normal vector is normalized cleanly
    expect(computePlanarFaceNormalOffsetMm([3, 4, 5], [0, 0, 4])).toBeCloseTo(5, 12);
    // Oblique normal
    const invSqrt2 = Math.SQRT1_2;
    expect(computePlanarFaceNormalOffsetMm([10, 0, 0], [1, 1, 0])).toBeCloseTo(10 * invSqrt2, 12);
    expect(computePlanarFaceNormalOffsetMm([-6, 8, 2], [0, -1, 0])).toBeCloseTo(-8, 12);

    // Invalid inputs throw RangeError
    expect(() => computePlanarFaceNormalOffsetMm([Number.NaN, 0, 0], [0, 0, 1])).toThrow(RangeError);
    expect(() => computePlanarFaceNormalOffsetMm([0, Number.POSITIVE_INFINITY, 0], [0, 0, 1])).toThrow(
      RangeError,
    );
    expect(() => computePlanarFaceNormalOffsetMm([0, 0, Number.NEGATIVE_INFINITY], [0, 0, 1])).toThrow(
      RangeError,
    );
    expect(() => computePlanarFaceNormalOffsetMm([1, 2, 3], [0, 0, 0])).toThrow(RangeError);
    expect(() => computePlanarFaceNormalOffsetMm([1, 2, 3], [1e-10, 0, 0])).toThrow(RangeError);
    expect(() => computePlanarFaceNormalOffsetMm([1, 2, 3], [Number.NaN, 0, 1])).toThrow(RangeError);
  });

  it('EQ-BREP-001 computeRotationNeutralPlaneNormal computes exact normalized a x n & rejects parallel axes', () => {
    const n1 = computeRotationNeutralPlaneNormal([0, 1, 0], [0, 0, 1]);
    expect(n1[0]).toBeCloseTo(1, 12);
    expect(n1[1]).toBeCloseTo(0, 12);
    expect(n1[2]).toBeCloseTo(0, 12);

    const n2 = computeRotationNeutralPlaneNormal([1, 0, 0], [0, 0, 1]);
    expect(n2[0]).toBeCloseTo(0, 12);
    expect(n2[1]).toBeCloseTo(-1, 12);
    expect(n2[2]).toBeCloseTo(0, 12);

    const n3 = computeRotationNeutralPlaneNormal([0, 0, 2], [3, 0, 0]);
    expect(n3[0]).toBeCloseTo(0, 12);
    expect(n3[1]).toBeCloseTo(1, 12);
    expect(n3[2]).toBeCloseTo(0, 12);

    // Oblique non-orthogonal vectors produce a unit vector orthogonal to both
    const axis: Vec3 = [1, 1, 0];
    const normal: Vec3 = [0, 1, 1];
    const nOblique = computeRotationNeutralPlaneNormal(axis, normal);
    expect(Math.hypot(nOblique[0], nOblique[1], nOblique[2])).toBeCloseTo(1, 12);
    expect(nOblique[0] * axis[0] + nOblique[1] * axis[1] + nOblique[2] * axis[2]).toBeCloseTo(0, 12);
    expect(nOblique[0] * normal[0] + nOblique[1] * normal[1] + nOblique[2] * normal[2]).toBeCloseTo(
      0,
      12,
    );

    // Parallel, antiparallel, near-parallel (<= 1e-6), zero, and non-finite vectors throw RangeError
    expect(() => computeRotationNeutralPlaneNormal([0, 0, 1], [0, 0, 1])).toThrow(RangeError);
    expect(() => computeRotationNeutralPlaneNormal([0, 0, 1], [0, 0, -1])).toThrow(RangeError);
    expect(() => computeRotationNeutralPlaneNormal([0, 5e-7, 1], [0, 0, 1])).toThrow(RangeError);
    expect(() => computeRotationNeutralPlaneNormal([0, 0, 0], [0, 0, 1])).toThrow(RangeError);
    expect(() => computeRotationNeutralPlaneNormal([0, 1, 0], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeRotationNeutralPlaneNormal([Number.NaN, 1, 0], [0, 0, 1])).toThrow(RangeError);
  });

  it('EQ-BREP-002 computeAnisotropicScaleMatrix & computeAffineVolumeDeterminant satisfy exact affine invariants', () => {
    const anchor: Vec3 = [10, 15, 20];
    const scale: readonly [number, number, number] = [1.004, 1.01, 1.015];
    const m = computeAnisotropicScaleMatrix(scale, anchor);
    expect(m).toHaveLength(12);
    expect(m[0]).toBe(1.004);
    expect(m[1]).toBe(0);
    expect(m[2]).toBe(0);
    expect(m[3]).toBeCloseTo(10 * (1 - 1.004), 12);
    expect(m[4]).toBe(0);
    expect(m[5]).toBe(1.01);
    expect(m[6]).toBe(0);
    expect(m[7]).toBeCloseTo(15 * (1 - 1.01), 12);
    expect(m[8]).toBe(0);
    expect(m[9]).toBe(0);
    expect(m[10]).toBe(1.015);
    expect(m[11]).toBeCloseTo(20 * (1 - 1.015), 12);

    // Anchor is an exact fixed point: M * C = C
    const ax = m[0] * anchor[0] + m[1] * anchor[1] + m[2] * anchor[2] + m[3];
    const ay = m[4] * anchor[0] + m[5] * anchor[1] + m[6] * anchor[2] + m[7];
    const az = m[8] * anchor[0] + m[9] * anchor[1] + m[10] * anchor[2] + m[11];
    expect(ax).toBeCloseTo(anchor[0], 12);
    expect(ay).toBeCloseTo(anchor[1], 12);
    expect(az).toBeCloseTo(anchor[2], 12);

    // Exact determinant Sx * Sy * Sz
    expect(computeAffineVolumeDeterminant(m)).toBeCloseTo(1.004 * 1.01 * 1.015, 12);

    // Dense 3x3 non-diagonal matrix determinant exercising all 9 cofactor terms and signs
    // det([[2, 3, 5], [7, 11, 13], [17, 19, 23]]) = 2*(253-247) - 3*(161-221) + 5*(133-187) = 12 + 180 - 270 = -78
    const generalM = [2, 3, 5, 100, 7, 11, 13, -50, 17, 19, 23, 25];
    expect(computeAffineVolumeDeterminant(generalM)).toBe(-78);

    // Singular matrix determinant === 0
    expect(computeAffineVolumeDeterminant([1, 2, 3, 0, 2, 4, 6, 0, 3, 6, 9, 0])).toBe(0);

    // Validation traps
    expect(() => computeAnisotropicScaleMatrix([0, 1, 1], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeAnisotropicScaleMatrix([1, -0.5, 1], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeAnisotropicScaleMatrix([1, 1, 0], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeAnisotropicScaleMatrix([Number.NaN, 1, 1], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeAnisotropicScaleMatrix([1, Number.POSITIVE_INFINITY, 1], [0, 0, 0])).toThrow(
      RangeError,
    );
    expect(() => computeAnisotropicScaleMatrix([1, 1, Number.NaN], [0, 0, 0])).toThrow(RangeError);
    expect(() => computeAnisotropicScaleMatrix([1, 1, 1], [Number.NaN, 0, 0])).toThrow(RangeError);

    expect(() => computeAffineVolumeDeterminant([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])).toThrow(
      RangeError,
    );
    expect(() => computeAffineVolumeDeterminant([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0])).toThrow(
      RangeError,
    );
    expect(() =>
      computeAffineVolumeDeterminant([1, 0, 0, 0, 0, Number.NaN, 0, 0, 0, 0, 1, 0]),
    ).toThrow(RangeError);
  });

  it('normalizeDirectFaceEditParams validates all 4 operations, defaults, cloning & every rejection boundary', () => {
    const faceSel: TopoFaceSelector = {
      topoTag: 'feat-1:box:zMax',
      faceIndex: 5,
      normalHint: [0, 0, 1],
      centroidHint: [20, 15, 20],
      areaHint: 1200,
    };

    // 1. offsetFace default joinType -> 'intersection' & explicit 'arc'
    const offDefault = normalizeDirectFaceEditParams({
      operation: 'offsetFace',
      targetFeatureId: 'feat-1',
      faces: [faceSel],
      distanceMm: 5,
    });
    expect(offDefault.operation).toBe('offsetFace');
    if (offDefault.operation === 'offsetFace') {
      expect(offDefault.joinType).toBe('intersection');
      expect(offDefault.distanceMm).toBe(5);
      expect(offDefault.faces[0]).toEqual(faceSel);
      expect(offDefault.faces[0]).not.toBe(faceSel);
    }

    const offArc = normalizeDirectFaceEditParams({
      operation: 'offsetFace',
      targetFeatureId: 'feat-1',
      faces: [{ faceIndex: 0, normalHint: [0, 0, 1], centroidHint: [0, 0, 0], areaHint: 0 }],
      distanceMm: -2.5,
      joinType: 'arc',
    });
    expect(offArc.operation === 'offsetFace' && offArc.joinType).toBe('arc');

    // 2. moveFaceTranslate
    const moveT = normalizeDirectFaceEditParams({
      operation: 'moveFaceTranslate',
      targetFeatureId: 'feat-1',
      faces: [faceSel],
      deltaMm: [3, 4, 5],
    });
    expect(moveT.operation).toBe('moveFaceTranslate');
    if (moveT.operation === 'moveFaceTranslate') {
      expect(moveT.deltaMm).toEqual([3, 4, 5]);
      expect(moveT.joinType).toBe('intersection');
    }

    // 3. moveFaceRotate normalizes axisDirection to unit length
    const moveR = normalizeDirectFaceEditParams({
      operation: 'moveFaceRotate',
      targetFeatureId: 'feat-1',
      faces: [faceSel],
      axisOriginMm: [0, 0, 20],
      axisDirection: [0, 3, 4],
      angleRad: 10 * DEG,
    });
    expect(moveR.operation).toBe('moveFaceRotate');
    if (moveR.operation === 'moveFaceRotate') {
      expect(moveR.axisDirection[0]).toBeCloseTo(0, 12);
      expect(moveR.axisDirection[1]).toBeCloseTo(0.6, 12);
      expect(moveR.axisDirection[2]).toBeCloseTo(0.8, 12);
      expect(moveR.angleRad).toBeCloseTo(10 * DEG, 12);
    }

    // 4. deleteFace defaults heal -> true
    const del = normalizeDirectFaceEditParams({
      operation: 'deleteFace',
      targetFeatureId: 'feat-1',
      faces: [faceSel],
    });
    expect(del.operation === 'deleteFace' && del.heal).toBe(true);

    // Negative boundary controls
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: '   ',
        faces: [faceSel],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [{ ...faceSel, faceIndex: -1 }],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [{ ...faceSel, faceIndex: 1.5 }],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [{ ...faceSel, areaHint: -0.1 }],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [{ ...faceSel, areaHint: Number.NaN }],
        distanceMm: 1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        distanceMm: 0,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        distanceMm: 1e-6,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        distanceMm: Number.NaN,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        distanceMm: 2,
        joinType: 'tangent' as 'arc',
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceTranslate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        deltaMm: [0, 0, 0],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceTranslate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        deltaMm: [1e-7, 0, 0],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceRotate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        axisOriginMm: [0, 0, 0],
        axisDirection: [0, 0, 0],
        angleRad: 10 * DEG,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceRotate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        axisOriginMm: [0, 0, 0],
        axisDirection: [0, 1, 0],
        angleRad: 0,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceRotate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        axisOriginMm: [0, 0, 0],
        axisDirection: [0, 1, 0],
        angleRad: 85 * DEG,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceRotate',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        axisOriginMm: [0, 0, 0],
        axisDirection: [0, 1, 0],
        angleRad: -86 * DEG,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'deleteFace',
        targetFeatureId: 'feat-1',
        faces: [faceSel],
        heal: false,
      }),
    ).toThrow(RangeError);
  });
});

describe('Wave 16 Track B — Headless Direct Face Edit & GTransform OCCT Metrology (H12-T4)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('1. Multi-profile offsetFace (horology/machining/leather), cylindrical bore Ø10->Ø12, drafted & filleted solids + K-04/K-11', () => {
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];
    for (const profileId of profiles) {
      const session = new DocumentSession(kernel, [], { precisionProfile: profileId });
      try {
        const boxEv = session.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
        });
        const boxId = boxEv.lastAddedFeatureId!;
        const topFace = findPlanarFaceByNormal(session.getFeatureFaces(boxId), [0, 0, 1]);

        const offEv = session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'directEdit',
            params: {
              operation: 'offsetFace',
              targetFeatureId: boxId,
              faces: [faceToSelector(topFace)],
              distanceMm: 5.0,
              joinType: 'intersection',
            },
          },
        });
        const offId = offEv.lastAddedFeatureId!;
        const offFeat = offEv.features.find((f) => f.id === offId)!;
        expect(offFeat.kind).toBe('directEdit');
        expect(offFeat.name).toBe('Direct Edit 1');
        expect(offEv.visibleFeatureCount).toBe(1);
        expect(Math.abs(offFeat.volume - 30_000) / 30_000).toBeLessThanOrEqual(1e-9);
        const bb = offFeat.boundingBox!;
        expect(Math.abs(bb.max[2] - bb.min[2] - 25)).toBeLessThanOrEqual(1e-6);

        expect(session.isFeatureValid(offId)).toBe(true);
        const exported = session.exportStep({ schema: 'AP242' });
        const reimp = kernel.importStep(exported);
        try {
          expect(kernel.isValidShape(reimp)).toBe(true);
          const tols = kernel.getShapeMaxTolerances(reimp);
          expect(tols.maxToleranceMm).toBeLessThanOrEqual(1e-4);
        } finally {
          kernel.releaseShape(reimp);
        }
      } finally {
        session.dispose(false);
      }
    }

    // Cylindrical through-hole Ø10 -> Ø12 mm (-1.0 mm) + drafted & filleted solids
    const session = new DocumentSession(kernel, [], { precisionProfile: 'horology' });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const holeId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          params: {
            targetFeatureId: boxId,
            holeKind: 'simple',
            diameter: 10,
            through: true,
            placement: {
              kind: 'plane2D',
              plane: { kind: 'origin', plane: 'XY', offset: 20 },
              center2D: [20, 15],
            },
          },
        },
      }).lastAddedFeatureId!;
      const cylFaces = session.getFeatureFaces(holeId).filter((f) => f.surfaceKind === 'cylinder');
      expect(cylFaces.length).toBeGreaterThanOrEqual(1);

      const boreOffEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: holeId,
            faces: cylFaces.map(faceToSelector),
            distanceMm: -1.0,
          },
        },
      });
      const boreOffFeat = boreOffEv.features.find((f) => f.id === boreOffEv.lastAddedFeatureId)!;
      const expectedBoreVol = 40 * 30 * 20 - Math.PI * 36 * 20;
      expect(Math.abs(boreOffFeat.volume - expectedBoreVol) / expectedBoreVol).toBeLessThanOrEqual(
        1e-7,
      );

      // Drafted solid + planar face offset (0 step discontinuity, 6 faces)
      const draftBoxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [100, 0, 0] } },
      }).lastAddedFeatureId!;
      const rightFace = findPlanarFaceByNormal(session.getFeatureFaces(draftBoxId), [1, 0, 0]);
      const draftId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'draft',
          params: {
            targetFeatureId: draftBoxId,
            faces: [faceToSelector(rightFace)],
            angleRad: 5 * DEG,
            pullDirection: [0, 0, 1],
            neutralPlane: { kind: 'explicit', origin: [100, 0, 0], normal: [0, 0, 1] },
          },
        },
      }).lastAddedFeatureId!;
      const draftedTop = findPlanarFaceByNormal(session.getFeatureFaces(draftId), [0, 0, 1]);
      const draftOffEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: draftId,
            faces: [faceToSelector(draftedTop)],
            distanceMm: 4.0,
          },
        },
      });
      const draftOffId = draftOffEv.lastAddedFeatureId!;
      const expectedDraftVol = 30 * 24 * (40 - 12 * Math.tan(5 * DEG));
      expect(
        Math.abs(draftOffEv.features.find((f) => f.id === draftOffId)!.volume - expectedDraftVol) /
          expectedDraftVol,
      ).toBeLessThanOrEqual(1e-6);
      expect(session.getFeatureFaces(draftOffId).length).toBe(6);

      // Filleted solid + planar face offset (0 step discontinuity, 10 faces)
      const filletBoxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [200, 0, 0] } },
      }).lastAddedFeatureId!;
      const vertEdges = session
        .getFeatureEdges(filletBoxId)
        .filter((e) => Math.abs(e.tangent[2]) > 0.99);
      expect(vertEdges.length).toBe(4);
      const filletedId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: filletBoxId,
            edges: vertEdges.map((e) => ({
              topoTag: e.topoTag,
              edgeIndex: e.edgeIndex,
              midPointHint: e.midPoint,
              tangentHint: e.tangent,
              lengthHint: e.length,
            })),
            radius: 3.0,
          },
        },
      }).lastAddedFeatureId!;
      const filletedTop = findPlanarFaceByNormal(session.getFeatureFaces(filletedId), [0, 0, 1]);
      const filletedOffEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: filletedId,
            faces: [faceToSelector(filletedTop)],
            distanceMm: 5.0,
          },
        },
      });
      const filletedOffId = filletedOffEv.lastAddedFeatureId!;
      const expectedFilletVol = (40 * 30 - (4 - Math.PI) * 9) * 25;
      expect(
        Math.abs(
          filletedOffEv.features.find((f) => f.id === filletedOffId)!.volume - expectedFilletVol,
        ) / expectedFilletVol,
      ).toBeLessThanOrEqual(1e-6);
      expect(session.getFeatureFaces(filletedOffId).length).toBe(10);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('2. moveFaceTranslate (d = V · n), moveFaceRotate (10 deg wedge & normal), and deleteFace healing 4 fillets & through-hole', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      // A. moveFaceTranslate: [3, 4, 5] on +Z face -> d = 5.0 mm -> 30,000 mm³
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const topFace = findPlanarFaceByNormal(session.getFeatureFaces(boxId), [0, 0, 1]);
      const expectedProj = computePlanarFaceNormalOffsetMm([3, 4, 5], topFace.normal);
      expect(expectedProj).toBeCloseTo(5.0, 12);

      const moveTEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'moveFaceTranslate',
            targetFeatureId: boxId,
            faces: [faceToSelector(topFace)],
            deltaMm: [3, 4, 5],
          },
        },
      });
      const moveTId = moveTEv.lastAddedFeatureId!;
      expect(
        Math.abs(moveTEv.features.find((f) => f.id === moveTId)!.volume - 30_000) / 30_000,
      ).toBeLessThanOrEqual(1e-9);

      // B. moveFaceRotate: 10° around +Y through (0, 0, 20)
      const rotBoxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const rotTop = findPlanarFaceByNormal(session.getFeatureFaces(rotBoxId), [0, 0, 1]);
      const angleRad = 10 * DEG;
      const expectedNeutral = computeRotationNeutralPlaneNormal([0, 1, 0], rotTop.normal);
      expect(expectedNeutral[0]).toBeCloseTo(1, 12);

      const moveREv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'moveFaceRotate',
            targetFeatureId: rotBoxId,
            faces: [faceToSelector(rotTop)],
            axisOriginMm: [0, 0, 20],
            axisDirection: [0, 1, 0],
            angleRad,
          },
        },
      });
      const moveRId = moveREv.lastAddedFeatureId!;
      const expectedWedgeVol = 40 * 30 * 20 - 0.5 * 40 * (40 * Math.tan(angleRad)) * 30;
      expect(
        Math.abs(moveREv.features.find((f) => f.id === moveRId)!.volume - expectedWedgeVol) /
          expectedWedgeVol,
      ).toBeLessThanOrEqual(1e-6);

      const expectedRotNormal: Vec3 = [Math.sin(angleRad), 0, Math.cos(angleRad)];
      const rotFaces = session.getFeatureFaces(moveRId);
      const minAngErr = Math.min(...rotFaces.map((f) => angleBetweenVec3(f.normal, expectedRotNormal)));
      expect(minAngErr).toBeLessThanOrEqual(1e-6);

      // C. deleteFace healing 4x R3 fillets -> exact 24,000 mm³ & 6 faces
      const fBoxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const vertEdges = session
        .getFeatureEdges(fBoxId)
        .filter((e) => Math.abs(e.tangent[2]) > 0.99);
      const filletedId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: fBoxId,
            edges: vertEdges.map((e) => ({
              topoTag: e.topoTag,
              edgeIndex: e.edgeIndex,
              midPointHint: e.midPoint,
              tangentHint: e.tangent,
              lengthHint: e.length,
            })),
            radius: 3.0,
          },
        },
      }).lastAddedFeatureId!;
      const filletFaces = session
        .getFeatureFaces(filletedId)
        .filter((f) => f.surfaceKind === 'cylinder');
      expect(filletFaces.length).toBe(4);

      const delFilletEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'deleteFace',
            targetFeatureId: filletedId,
            faces: filletFaces.map(faceToSelector),
            heal: true,
          },
        },
      });
      const delFilletId = delFilletEv.lastAddedFeatureId!;
      expect(
        Math.abs(delFilletEv.features.find((f) => f.id === delFilletId)!.volume - 24_000) / 24_000,
      ).toBeLessThanOrEqual(1e-8);
      expect(session.getFeatureFaces(delFilletId).length).toBe(6);

      // D. deleteFace healing Ø10 through-hole -> exact 24,000 mm³ & 6 faces
      const hBoxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const holedId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          params: {
            targetFeatureId: hBoxId,
            holeKind: 'simple',
            diameter: 10,
            through: true,
            placement: {
              kind: 'plane2D',
              plane: { kind: 'origin', plane: 'XY', offset: 20 },
              center2D: [20, 15],
            },
          },
        },
      }).lastAddedFeatureId!;
      const holeFaces = session.getFeatureFaces(holedId).filter((f) => f.surfaceKind === 'cylinder');
      expect(holeFaces.length).toBe(1);

      const delHoleEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'deleteFace',
            targetFeatureId: holedId,
            faces: holeFaces.map(faceToSelector),
          },
        },
      });
      const delHoleId = delHoleEv.lastAddedFeatureId!;
      expect(
        Math.abs(delHoleEv.features.find((f) => f.id === delHoleId)!.volume - 24_000) / 24_000,
      ).toBeLessThanOrEqual(1e-8);
      expect(session.getFeatureFaces(delHoleId).length).toBe(6);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('3. F-06 persistent naming: downstream fillet survives offsetFace & deleted face triggers structured MISSING_TOPOLOGY_REF', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const topFace = findPlanarFaceByNormal(session.getFeatureFaces(boxId), [0, 0, 1]);

      const offId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: boxId,
            faces: [faceToSelector(topFace)],
            distanceMm: 5.0,
          },
        },
      }).lastAddedFeatureId!;

      // Offset face preserves parent persistent topoTag
      const offFaces = session.getFeatureFaces(offId);
      const offTop = findPlanarFaceByNormal(offFaces, [0, 0, 1]);
      expect(offTop.topoTag).toBe(topFace.topoTag);

      // Downstream fillet on top edge of offsetFace-edited solid survives parametric update
      const topEdge = session
        .getFeatureEdges(offId)
        .find((e) => Math.abs(e.midPoint[2] - 25) < 1e-3)!;
      expect(topEdge).toBeDefined();
      const filletId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          params: {
            targetFeatureId: offId,
            edges: [
              {
                topoTag: topEdge.topoTag,
                edgeIndex: topEdge.edgeIndex,
                midPointHint: topEdge.midPoint,
                tangentHint: topEdge.tangent,
                lengthHint: topEdge.length,
              },
            ],
            radius: 2.0,
          },
        },
      }).lastAddedFeatureId!;

      // Update offsetFace distance 5 -> 10 mm: downstream fillet rebinds via persistent edge tag!
      const updatedEv = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: offId,
        patch: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: boxId,
            faces: [faceToSelector(topFace)],
            distanceMm: 10.0,
          },
        },
      });
      const updatedFillet = updatedEv.features.find((f) => f.id === filletId)!;
      expect(updatedFillet.boundingBox!.max[2]).toBeCloseTo(30, 5);
      expect(updatedFillet.volume).toBeGreaterThan(35_000);
      expect(updatedFillet.volume).toBeLessThan(36_000);
    } finally {
      session.dispose(false);
    }

    // Deleted face MUST throw structured MISSING_TOPOLOGY_REF on downstream feature (0 silent wrong-face rebinds!)
    const delSession = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const boxId = delSession.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const holeId = delSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'hole',
          params: {
            targetFeatureId: boxId,
            holeKind: 'simple',
            diameter: 10,
            through: true,
            placement: {
              kind: 'plane2D',
              plane: { kind: 'origin', plane: 'XY', offset: 20 },
              center2D: [20, 15],
            },
          },
        },
      }).lastAddedFeatureId!;
      const holeFace = delSession.getFeatureFaces(holeId).find((f) => f.surfaceKind === 'cylinder')!;
      const holeSelector = faceToSelector(holeFace);

      const delId = delSession.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'deleteFace',
            targetFeatureId: holeId,
            faces: [holeSelector],
          },
        },
      }).lastAddedFeatureId!;

      let caught: unknown;
      try {
        delSession.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'directEdit',
            params: {
              operation: 'offsetFace',
              targetFeatureId: delId,
              faces: [holeSelector],
              distanceMm: 1.0,
            },
          },
        });
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(TopologyOperationError);
      expect((caught as TopologyOperationError).code).toBe('MISSING_TOPOLOGY_REF');
    } finally {
      delSession.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('4. K-08 STEP AP242 round-trip, X-10 watertight mesh, E-04 v1 persistence, F-07/F-08 parity, bindings, configs & reorder', () => {
    const session = new DocumentSession(kernel, [], {
      documentName: 'DirectEditPart',
      precisionProfile: 'machining',
    });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const topFace = findPlanarFaceByNormal(session.getFeatureFaces(boxId), [0, 0, 1]);

      const offEv = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: boxId,
            faces: [faceToSelector(topFace)],
            distanceMm: 5.0,
          },
        },
      });
      const offId = offEv.lastAddedFeatureId!;

      // K-08 deterministic STEP AP242 round-trip (X-01/X-02 <= 1e-6 rel)
      const stepA = session.exportStep({ schema: 'AP242' });
      const stepB = session.exportStep({ schema: 'AP242' });
      expect(stepA).toBe(stepB);
      const reimported = kernel.importStep(stepA);
      try {
        expect(kernel.isValidShape(reimported)).toBe(true);
        expect(Math.abs(kernel.getVolume(reimported) - 30_000) / 30_000).toBeLessThanOrEqual(1e-6);
      } finally {
        kernel.releaseShape(reimported);
      }

      // X-10 watertight triangle mesh
      const offFeat = offEv.features.find((f) => f.id === offId)!;
      expect(offFeat.mesh).not.toBeNull();
      const wt = auditWatertightMesh(offFeat.mesh!);
      expect(wt.isWatertight).toBe(true);
      expect(wt.openEdges).toBe(0);
      expect(wt.nonManifoldEdges).toBe(0);

      // E-04 v1 additive persistence round-trip (schemaVersion === 1)
      expect(CURRENT_DOCUMENT_SCHEMA_VERSION).toBe(1);
      const json = serializeDocument(offEv.state);
      const restored = deserializeDocument(json);
      expect(restored.schemaVersion).toBe(1);
      const coldSession = DocumentSession.fromJSON(kernel, json);
      try {
        const coldEv = coldSession.evaluate();
        // F-08 warm == cold rebuild parity
        expect(hashEvaluation(coldEv)).toBe(hashEvaluation(offEv));
      } finally {
        coldSession.dispose(false);
      }

      // Legacy v1 fixture without nextKindSequence.directEdit loads cleanly (0 breaks)
      const legacyParsed = JSON.parse(json) as {
        document: { features: unknown[]; nextKindSequence: Record<string, number> };
      };
      delete legacyParsed.document.nextKindSequence['directEdit'];
      legacyParsed.document.features = [legacyParsed.document.features[0]];
      const legacyState = deserializeDocument(JSON.stringify(legacyParsed));
      expect(legacyState.schemaVersion).toBe(1);

      // F-07 multi-step undo/redo hash parity
      const hashBeforeUpdate = hashEvaluation(offEv);
      const updEv = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: offId,
        patch: {
          kind: 'directEdit',
          params: {
            operation: 'offsetFace',
            targetFeatureId: boxId,
            faces: [faceToSelector(topFace)],
            distanceMm: 8.0,
          },
        },
      });
      const hashAfterUpdate = hashEvaluation(updEv);
      expect(hashAfterUpdate).not.toBe(hashBeforeUpdate);
      expect(hashEvaluation(session.undo())).toBe(hashBeforeUpdate);
      expect(hashEvaluation(session.redo())).toBe(hashAfterUpdate);

      // Parameter bindings + DocumentConfigurationTable driving distanceMm & angleRad
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'd_off', expression: '6 mm', unit: 'mm' },
      });
      const boundEv = session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: { featureId: offId, targetPath: 'distanceMm', expression: 'd_off' },
      });
      expect(
        Math.abs(boundEv.features.find((f) => f.id === offId)!.volume - 40 * 30 * 26) /
          (40 * 30 * 26),
      ).toBeLessThanOrEqual(1e-9);

      session.execute({
        type: 'UPSERT_CONFIGURATION',
        row: {
          id: 'cfg-tall',
          name: 'Tall',
          parameterOverrides: { d_off: '12 mm' },
        },
      });
      const cfgEv = session.execute({ type: 'SET_ACTIVE_CONFIGURATION', configurationId: 'cfg-tall' });
      expect(
        Math.abs(cfgEv.features.find((f) => f.id === offId)!.volume - 40 * 30 * 32) /
          (40 * 30 * 32),
      ).toBeLessThanOrEqual(1e-9);

      // Direct binding unit/path tests for moveFaceTranslate & moveFaceRotate
      const moveNode = {
        id: 'feat-mt',
        name: 'Direct Edit 2',
        kind: 'directEdit' as const,
        visible: true,
        params: normalizeDirectFaceEditParams({
          operation: 'moveFaceTranslate',
          targetFeatureId: boxId,
          faces: [faceToSelector(topFace)],
          deltaMm: [0, 0, 2],
        }),
      };
      expect(getExpectedBindingDimension(moveNode, 'deltaMm.z')).toBe('length');
      const boundMove = resolveFeatureWithBindings(
        moveNode,
        [{ featureId: 'feat-mt', targetPath: 'deltaMm.z', expression: 'dz' }],
        {
          dz: { name: 'dz', expression: '9 mm', value: 9, unit: 'mm', dimension: 'length', dependencies: [] },
        },
      );
      expect(
        boundMove.kind === 'directEdit' &&
          boundMove.params.operation === 'moveFaceTranslate' &&
          boundMove.params.deltaMm[2],
      ).toBe(9);

      const rotNode = {
        id: 'feat-mr',
        name: 'Direct Edit 3',
        kind: 'directEdit' as const,
        visible: true,
        params: normalizeDirectFaceEditParams({
          operation: 'moveFaceRotate',
          targetFeatureId: boxId,
          faces: [faceToSelector(topFace)],
          axisOriginMm: [0, 0, 20],
          axisDirection: [0, 1, 0],
          angleRad: 5 * DEG,
        }),
      };
      expect(getExpectedBindingDimension(rotNode, 'angleRad')).toBe('angle');
      expect(getExpectedBindingDimension(rotNode, 'axisOriginMm.x')).toBe('length');
      expect(() => getExpectedBindingDimension(rotNode, 'distanceMm')).toThrow();
      const boundRot = resolveFeatureWithBindings(
        rotNode,
        [
          { featureId: 'feat-mr', targetPath: 'angleRad', expression: 'a' },
          { featureId: 'feat-mr', targetPath: 'axisOriginMm.x', expression: 'ox' },
        ],
        {
          a: {
            name: 'a',
            expression: '12 deg',
            value: 12 * DEG,
            unit: 'rad',
            dimension: 'angle',
            dependencies: [],
          },
          ox: { name: 'ox', expression: '5 mm', value: 5, unit: 'mm', dimension: 'length', dependencies: [] },
        },
      );
      expect(
        boundRot.kind === 'directEdit' &&
          boundRot.params.operation === 'moveFaceRotate' &&
          boundRot.params.axisOriginMm[0],
      ).toBe(5);
      expect(
        boundRot.kind === 'directEdit' &&
          boundRot.params.operation === 'moveFaceRotate' &&
          boundRot.params.angleRad,
      ).toBeCloseTo(12 * DEG, 12);

      // Timeline reorder dependency guard + naming
      expect(defaultFeatureName('directEdit', 3)).toBe('Direct Edit 3');
      const offNode = cfgEv.state.features.find((f) => f.id === offId)!;
      expect(getDirectFeatureDependencies(offNode)).toEqual([boxId]);
      expect(() => validateFeatureReorder(cfgEv.state.features, offId, 0)).toThrow(
        TimelineReorderError,
      );

      // Persistence round-trip for all 4 directEdit operations + invalid schema rejection
      const delNode = {
        id: 'feat-del',
        name: 'Direct Edit 4',
        kind: 'directEdit' as const,
        visible: true,
        params: normalizeDirectFaceEditParams({
          operation: 'deleteFace',
          targetFeatureId: boxId,
          faces: [faceToSelector(topFace)],
          heal: true,
        }),
      };
      const allOpsState = deserializeDocument(
        serializeDocument({
          ...cfgEv.state,
          features: [...cfgEv.state.features, moveNode, rotNode, delNode],
        }),
      );
      expect(allOpsState.features.length).toBe(5);

      const badPayload = JSON.parse(json) as {
        document: { features: { params: Record<string, unknown> }[] };
      };
      badPayload.document.features[1]!.params['operation'] = 'bogusOp';
      expect(() => deserializeDocument(JSON.stringify(badPayload))).toThrow(DocumentMigrationError);

      // Mold compensation lineage propagates across downstream directEdit
      const moldSession = new DocumentSession(kernel);
      try {
        const mbId = moldSession.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'box', params: { width: 40, depth: 30, height: 20 } },
        }).lastAddedFeatureId!;
        const mcId = moldSession.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'mold_compensation',
            params: {
              targetFeatureId: mbId,
              materialId: 'inj-pa66-gf30',
              role: 'mold-cavity',
              enabled: true,
              scaleMode: 'custom-anisotropic',
              resolvedScale: [1.004, 1.01, 1.015],
              anchor: 'origin',
              keepNominalBody: false,
            },
          },
        }).lastAddedFeatureId!;
        // gp_GTrsf converts analytic planes into exact degree-1 B-spline surfaces; match by outward +Z normal
        const mcTop = moldSession.getFeatureFaces(mcId).find((f) => f.normal[2] > 0.999)!;
        expect(mcTop).toBeDefined();
        const deEv = moldSession.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'directEdit',
            params: {
              operation: 'offsetFace',
              targetFeatureId: mcId,
              faces: [faceToSelector(mcTop)],
              distanceMm: 2.0,
            },
          },
        });
        const deFeat = deEv.features.find((f) => f.id === deEv.lastAddedFeatureId)!;
        expect(deFeat.activeMoldCompensation?.featureId).toBe(mcId);
        expect(deFeat.activeMoldCompensation?.scale).toEqual([1.004, 1.01, 1.015]);
      } finally {
        moldSession.dispose(false);
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('5. Adversarial negative controls & direct BRepKernel adapter checks with strict P-13 = 0 on every error path', () => {
    const session = new DocumentSession(kernel, [], { precisionProfile: 'machining' });
    try {
      const boxId = session.execute({
        type: 'ADD_FEATURE',
        feature: { kind: 'box', params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] } },
      }).lastAddedFeatureId!;
      const topFace = findPlanarFaceByNormal(session.getFeatureFaces(boxId), [0, 0, 1]);
      const topSel = faceToSelector(topFace);

      const sketchId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch',
          params: {
            plane: { kind: 'origin', plane: 'XY', offset: 0 },
            entities: [],
            constraints: [],
          },
        },
      }).lastAddedFeatureId!;
      const sk3dId = session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'sketch3d',
          params: {
            entities: [{ id: 'l1', kind: 'line3d', start: [0, 0, 0], end: [10, 0, 0] }],
          },
        },
      }).lastAddedFeatureId!;

      const activeBefore = kernel.getActiveShapeCount();
      const wasmBefore = kernel.getWasmShapeCount();

      const expectThrowsNoLeak = (params: DirectFaceEditFeatureParams, expectedCode?: string) => {
        let caught: unknown;
        try {
          session.execute({ type: 'ADD_FEATURE', feature: { kind: 'directEdit', params } });
        } catch (err) {
          caught = err;
        }
        expect(caught).toBeDefined();
        if (expectedCode !== undefined) {
          expect(caught).toBeInstanceOf(TopologyOperationError);
          expect((caught as TopologyOperationError).code).toBe(expectedCode);
        }
        expect(kernel.getActiveShapeCount()).toBe(activeBefore);
        expect(kernel.getWasmShapeCount()).toBe(wasmBefore);
      };

      // (a) Unhealable outer box face deleteFace MUST throw cleanly (never silent no-op)
      expectThrowsNoLeak(
        { operation: 'deleteFace', targetFeatureId: boxId, faces: [topSel], heal: true },
        'INVALID_SOLID_OPERATION',
      );
      // (b) deleteFace with heal: false
      expectThrowsNoLeak({
        operation: 'deleteFace',
        targetFeatureId: boxId,
        faces: [topSel],
        heal: false,
      });
      // (c) Zero-distance offsetFace
      expectThrowsNoLeak({
        operation: 'offsetFace',
        targetFeatureId: boxId,
        faces: [topSel],
        distanceMm: 0,
      });
      // (d) Pure in-plane moveFaceTranslate
      expectThrowsNoLeak(
        { operation: 'moveFaceTranslate', targetFeatureId: boxId, faces: [topSel], deltaMm: [5, 0, 0] },
        'INVALID_SOLID_OPERATION',
      );
      // (e) Parallel rotation axis |A x n| <= 1e-6
      expectThrowsNoLeak(
        {
          operation: 'moveFaceRotate',
          targetFeatureId: boxId,
          faces: [topSel],
          axisOriginMm: [0, 0, 20],
          axisDirection: [0, 0, 1],
          angleRad: 10 * DEG,
        },
        'INVALID_SOLID_OPERATION',
      );
      // (f) |angleRad| >= 85 deg
      expectThrowsNoLeak({
        operation: 'moveFaceRotate',
        targetFeatureId: boxId,
        faces: [topSel],
        axisOriginMm: [0, 0, 20],
        axisDirection: [0, 1, 0],
        angleRad: 86 * DEG,
      });
      // (g) Non-solid targets: sketch & sketch3d
      expectThrowsNoLeak({
        operation: 'offsetFace',
        targetFeatureId: sketchId,
        faces: [topSel],
        distanceMm: 2,
      });
      expectThrowsNoLeak({
        operation: 'offsetFace',
        targetFeatureId: sk3dId,
        faces: [topSel],
        distanceMm: 2,
      });
      // (h) Stale face selector -> MISSING_TOPOLOGY_REF
      expectThrowsNoLeak(
        {
          operation: 'offsetFace',
          targetFeatureId: boxId,
          faces: [
            {
              topoTag: 'feat-999:deleted:face',
              faceIndex: 99,
              normalHint: [0.577, 0.577, 0.577],
              centroidHint: [999, 999, 999],
              areaHint: 1,
            },
          ],
          distanceMm: 2,
        },
        'MISSING_TOPOLOGY_REF',
      );
    } finally {
      session.dispose(false);
    }

    // Direct BRepKernel adapter validation & multi-solid compound + generalTransformShape checks
    const handles: ShapeId[] = [];
    const track = (id: ShapeId): ShapeId => {
      handles.push(id);
      return id;
    };
    try {
      const b1 = track(kernel.createBox({ width: 20, depth: 20, height: 20, origin: [0, 0, 0] }));
      const b2 = track(kernel.createBox({ width: 20, depth: 20, height: 20, origin: [50, 0, 0] }));
      const comp = track(kernel.makeCompound([b1, b2]));
      const compFaces = kernel.getFaceDescriptors(comp);
      const topB1 = compFaces.find((f) => f.normal[2] > 0.99 && f.centroid[0] < 25)!;
      const offComp = kernel.offsetFacesShape(comp, [topB1.faceIndex], [5], {
        toleranceMm: 1e-4,
        joinType: 'intersection',
      });
      track(offComp.shapeId);
      expect(kernel.isValidShape(offComp.shapeId)).toBe(true);
      expect(Math.abs(kernel.getVolume(offComp.shapeId) - 18_000) / 18_000).toBeLessThanOrEqual(
        1e-8,
      );

      // generalTransformShape with reflection (det < 0) fixes face orientations & singular matrix throws
      const reflected = kernel.generalTransformShape(b1, [
        -1.02, 0, 0, 0, 0, 1.01, 0, 0, 0, 0, 1.03, 0,
      ]);
      track(reflected.shapeId);
      expect(kernel.isValidShape(reflected.shapeId)).toBe(true);
      const expectedRefVol = 8000 * 1.02 * 1.01 * 1.03;
      expect(
        Math.abs(kernel.getVolume(reflected.shapeId) - expectedRefVol) / expectedRefVol,
      ).toBeLessThanOrEqual(1e-8);

      expect(() =>
        kernel.generalTransformShape(b1, [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]),
      ).toThrow(RangeError);
      expect(() => kernel.offsetFacesShape(b1, [99], [1], { toleranceMm: 1e-4 })).toThrow(
        TopologyOperationError,
      );
      expect(() => kernel.offsetFacesShape(b1, [0], [1, 2], { toleranceMm: 1e-4 })).toThrow(
        RangeError,
      );
      expect(() => kernel.offsetFacesShape(b1, [0], [1], { toleranceMm: 0 })).toThrow(RangeError);
      expect(() =>
        kernel.moveFacesShape(
          b1,
          [0],
          { mode: 'translate', deltaMm: [0, 0, 0] },
          { toleranceMm: 1e-4 },
        ),
      ).toThrow(RangeError);
      expect(() =>
        kernel.moveFacesShape(
          b1,
          [0],
          { mode: 'rotate', axisOriginMm: [0, 0, 0], axisDirection: [0, 1, 0], angleRad: 90 * DEG },
          { toleranceMm: 1e-4 },
        ),
      ).toThrow(RangeError);
      expect(() => kernel.deleteFacesHealShape(b1, [0], { toleranceMm: -1 })).toThrow(RangeError);
    } finally {
      for (const h of handles) {
        kernel.releaseShape(h);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
