import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  TopologyOperationError,
  type BRepKernel,
  type DocumentEvaluation,
  type EdgeDescriptor,
  type FaceDescriptor,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type PrecisionProfileId,
  type SketchData,
  type SketchPlaneRef,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '../src/index.js';

/** Deterministic Mulberry32 PRNG for reproducible command and edit scripts. */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
  idPrefix = 'r',
): SketchData {
  const rect = createRectangleSketchPrimitives([originX, originY], width, height, {
    idPrefix,
    fixOrigin: true,
    constrainDimensions: true,
  });
  return {
    plane,
    entities: rect.entities,
    constraints: rect.constraints,
  };
}

function makeCircleSketch(
  plane: SketchPlaneRef,
  cx: number,
  cy: number,
  radius: number,
  prefix = 'c',
): SketchData {
  return {
    plane,
    entities: [
      { id: `${prefix}-center`, kind: 'point', x: cx, y: cy, construction: false, fixed: true },
      {
        id: `${prefix}-circle`,
        kind: 'circle',
        centerPointId: `${prefix}-center`,
        radius,
        construction: false,
      },
    ],
    constraints: [
      { id: `${prefix}-rad`, kind: 'radius', entityId: `${prefix}-circle`, value: radius, driving: true },
    ],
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

function toFaceSelector(face: FaceDescriptor): TopoFaceSelector {
  return {
    topoTag: face.topoTag,
    faceIndex: face.faceIndex,
    normalHint: face.normal,
    centroidHint: face.centroid,
    areaHint: face.area,
  };
}

function normalizeZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

function feedTypedArray(
  hash: ReturnType<typeof createHash>,
  arr: Float32Array | Uint32Array | Int32Array | undefined,
): void {
  if (arr === undefined) {
    hash.update('null|');
    return;
  }
  hash.update(`len=${String(arr.length)}|`);
  hash.update(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength));
  hash.update('|');
}

interface HashOptions {
  readonly includeCounters: boolean;
  readonly includeTopologyTags: boolean;
  readonly includeStepBytes: boolean;
}

/**
 * Compute a deterministic SHA-256 hash over the document state, evaluated geometry
 * (volumes, bounding boxes, exact mesh typed-array buffers, sketch profiles, datum frames),
 * and optionally persistent topology tags and canonical STEP AP242 export bytes.
 */
function hashSessionEvaluation(
  session: DocumentSession,
  evaluation: DocumentEvaluation,
  options: HashOptions,
): string {
  const hash = createHash('sha256');

  const statePayload = options.includeCounters
    ? evaluation.state
    : {
        name: evaluation.state.name,
        precisionProfile: evaluation.state.precisionProfile,
        features: evaluation.state.features,
      };
  hash.update(JSON.stringify(statePayload));
  hash.update('|eval:');
  hash.update(
    JSON.stringify({
      featureCount: evaluation.featureCount,
      visibleFeatureCount: evaluation.visibleFeatureCount,
      totalVisibleVolume: normalizeZero(evaluation.totalVisibleVolume),
      boundingBox: evaluation.boundingBox,
    }),
  );

  for (const feat of evaluation.features) {
    hash.update(`|feat:${feat.id}:${feat.kind}:${feat.name}:${String(feat.visible)}:`);
    if (feat.kind === 'sketch') {
      hash.update(
        JSON.stringify({
          frame: feat.frame,
          status: feat.solveResult?.status ?? null,
          dof: feat.solveResult?.dof ?? null,
          entities: feat.solveResult?.entities ?? null,
          profiles: feat.profiles.map((p) => ({
            id: p.id,
            depth: p.depth,
            area: normalizeZero(p.area),
            outerSignedArea: normalizeZero(p.outerLoop.signedArea),
            holeCount: p.holeLoops.length,
          })),
        }),
      );
    } else if (feat.kind === 'datumPlane') {
      hash.update(JSON.stringify(feat.frame));
    } else if (feat.kind === 'datumAxis') {
      hash.update(JSON.stringify(feat.axis));
    } else {
      hash.update(
        JSON.stringify({
          volume: normalizeZero(feat.volume),
          boundingBox: feat.boundingBox,
          vertexCount: feat.vertexCount,
          triangleCount: feat.triangleCount,
        }),
      );
      if (feat.mesh !== null) {
        hash.update(`|mesh:faces=${String(feat.mesh.faceCount)}|`);
        feedTypedArray(hash, feat.mesh.positions);
        feedTypedArray(hash, feat.mesh.normals);
        feedTypedArray(hash, feat.mesh.indices);
        feedTypedArray(hash, feat.mesh.faceGroups);
      } else {
        hash.update('|mesh:null|');
      }

      if (options.includeTopologyTags) {
        const faces = session.getFeatureFaces(feat.id).map((f) => ({
          faceIndex: f.faceIndex,
          topoTag: f.topoTag,
          surfaceKind: f.surfaceKind,
          normal: f.normal.map(normalizeZero),
          centroid: f.centroid.map(normalizeZero),
          area: normalizeZero(f.area),
        }));
        const edges = session.getFeatureEdges(feat.id).map((e) => ({
          edgeIndex: e.edgeIndex,
          topoTag: e.topoTag,
          curveKind: e.curveKind,
          midPoint: e.midPoint.map(normalizeZero),
          tangent: e.tangent.map(normalizeZero),
          length: normalizeZero(e.length),
          adjacentFaceIndices: e.adjacentFaceIndices,
          isSeam: e.isSeam,
        }));
        hash.update(JSON.stringify({ faces, edges }));
      }
    }
  }

  if (options.includeStepBytes && evaluation.visibleFeatureCount > 0) {
    hash.update('|step:');
    hash.update(session.exportStep({ schema: 'AP242' }));
  }

  return hash.digest('hex');
}

function featureNodeToInput(node: FeatureNode): FeatureInput {
  switch (node.kind) {
    case 'box':
      return { kind: 'box', name: node.name, visible: node.visible, params: node.params };
    case 'cylinder':
      return { kind: 'cylinder', name: node.name, visible: node.visible, params: node.params };
    case 'sphere':
      return { kind: 'sphere', name: node.name, visible: node.visible, params: node.params };
    case 'sketch':
      return { kind: 'sketch', name: node.name, visible: node.visible, params: node.params };
    case 'extrude':
      return { kind: 'extrude', name: node.name, visible: node.visible, params: node.params };
    case 'revolve':
      return { kind: 'revolve', name: node.name, visible: node.visible, params: node.params };
    case 'fillet':
      return { kind: 'fillet', name: node.name, visible: node.visible, params: node.params };
    case 'chamfer':
      return { kind: 'chamfer', name: node.name, visible: node.visible, params: node.params };
    case 'shell':
      return { kind: 'shell', name: node.name, visible: node.visible, params: node.params };
    case 'boolean':
      return { kind: 'boolean', name: node.name, visible: node.visible, params: node.params };
    case 'datumPlane':
      return { kind: 'datumPlane', name: node.name, visible: node.visible, params: node.params };
    case 'datumAxis':
      return { kind: 'datumAxis', name: node.name, visible: node.visible, params: node.params };
    case 'mirror':
      return { kind: 'mirror', name: node.name, visible: node.visible, params: node.params };
    case 'linearPattern':
      return { kind: 'linearPattern', name: node.name, visible: node.visible, params: node.params };
    case 'circularPattern':
      return {
        kind: 'circularPattern',
        name: node.name,
        visible: node.visible,
        params: node.params,
      };
    case 'loft':
      return { kind: 'loft', name: node.name, visible: node.visible, params: node.params };
    case 'sweep':
      return { kind: 'sweep', name: node.name, visible: node.visible, params: node.params };
    case 'hole':
      return { kind: 'hole', name: node.name, visible: node.visible, params: node.params };
    case 'draft':
      return { kind: 'draft', name: node.name, visible: node.visible, params: node.params };
    case 'rib':
      return { kind: 'rib', name: node.name, visible: node.visible, params: node.params };
    case 'splitBody':
      return { kind: 'splitBody', name: node.name, visible: node.visible, params: node.params };
    case 'scaleBody':
      return { kind: 'scaleBody', name: node.name, visible: node.visible, params: node.params };
    case 'moveCopyBody':
      return { kind: 'moveCopyBody', name: node.name, visible: node.visible, params: node.params };
    case 'mold_compensation':
      return { kind: 'mold_compensation', name: node.name, visible: node.visible, params: node.params };
    case 'sketch3d':
      return { kind: 'sketch3d', name: node.name, visible: node.visible, params: node.params };
    case 'directEdit':
      return { kind: 'directEdit', name: node.name, visible: node.visible, params: node.params };
  }
}

/** Rebuild a brand-new cache-free DocumentSession containing the exact final features of `state`. */
function buildFreshSessionFromState(
  kernel: BRepKernel,
  state: DocumentEvaluation['state'],
): { readonly session: DocumentSession; readonly evaluation: DocumentEvaluation } {
  const fresh = new DocumentSession(kernel, [], {
    documentName: state.name,
    precisionProfile: state.precisionProfile,
  });
  let evalResult = fresh.evaluate();
  for (const node of state.features) {
    evalResult = fresh.execute({
      type: 'ADD_FEATURE',
      id: node.id,
      feature: featureNodeToInput(node),
    });
  }
  return { session: fresh, evaluation: evalResult };
}

describe('Group F — Persistent Naming, Undo/Redo Determinism & Cache Equivalence (INFRA-BENCH-1b)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('F-06: persistent naming stability across 100 scripted upstream edits under downstream fillet', { timeout: 60_000 }, () => {
    const rng = createSeededRng(0xf060_2026);

    let totalEdits = 0;
    let validRebinds = 0;
    let explicitMissingRefs = 0;
    let silentWrongRebinds = 0;

    // -------------------------------------------------------------------------
    // Phase 1 (40 edits): Surviving edge & top face under upstream sketch, extrude,
    // and boolean bore edits (adding/moving faces/edges and shifting TopExp indices).
    // -------------------------------------------------------------------------
    {
      let curW = 22;
      let curH = 16;
      let curD = 8;
      let curR = 2.0;
      let curCx = 6.0;
      let curCy = 8.0;
      const filletR = 0.75;
      const bossR = 1.2;
      const bossH = 2.0;

      const plateInit = createRectangleSketchPrimitives([0, 0], curW, curH, {
        idPrefix: 'plate',
        fixOrigin: true,
        constrainDimensions: true,
      });

      const session = new DocumentSession(
        kernel,
        [
          {
            kind: 'sketch',
            name: 'Base Plate Sketch',
            params: {
              plane: { kind: 'origin', plane: 'XY' },
              entities: plateInit.entities,
              constraints: plateInit.constraints,
            },
          },
          {
            kind: 'extrude',
            name: 'Base Plate',
            params: {
              sketchFeatureId: 'feat-1',
              extent: { kind: 'blind', distance: curD, direction: 'normal' },
              operation: 'new',
            },
          },
          {
            kind: 'cylinder',
            name: 'Upstream Bore Tool',
            params: { radius: curR, height: 24, origin: [curCx, curCy, -2] },
          },
          {
            kind: 'boolean',
            name: 'Bored Plate',
            params: {
              operation: 'subtract',
              baseFeatureId: 'feat-2',
              toolFeatureIds: ['feat-3'],
            },
          },
        ],
        { documentName: 'F-06-Phase1', precisionProfile: 'machining' },
      );

      try {
        session.evaluate();

        // Bind downstream fillet to top-right edge (capEnd ∩ plate-l1)
        const targetEdge = session
          .getFeatureEdges('feat-4')
          .find(
            (e) =>
              e.topoTag.includes('feat-2:capEnd') &&
              e.topoTag.includes('feat-2:wall:feat-1:plate-l1'),
          );
        expect(targetEdge).toBeDefined();

        // Bind downstream top face (capEnd)
        const targetTopFace = session
          .getFeatureFaces('feat-4')
          .find((f) => f.topoTag === 'feat-2:capEnd');
        expect(targetTopFace).toBeDefined();

        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            name: 'Downstream Edge Fillet',
            params: {
              targetFeatureId: 'feat-4',
              edges: [toEdgeSelector(targetEdge!)],
              radius: filletR,
            },
          },
        });

        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            name: 'Downstream Top Face Sketch',
            params: makeCircleSketch(
              {
                kind: 'planarFace',
                sourceFeatureId: 'feat-5',
                face: toFaceSelector(targetTopFace!),
              },
              0,
              0,
              bossR,
              'boss',
            ),
          },
        });

        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            name: 'Downstream Top Boss',
            params: {
              sketchFeatureId: 'feat-6',
              extent: { kind: 'blind', distance: bossH, direction: 'normal' },
              operation: 'join',
              targetFeatureIds: ['feat-5'],
            },
          },
        });

        for (let step = 0; step < 40; step += 1) {
          const op = step % 4;
          let evalRes: DocumentEvaluation;

          if (op === 0) {
            // Shift sketch width dramatically (moves target edge far from original hint!)
            curW = Number((18 + rng() * 18).toFixed(2));
            const updatedConstraints = plateInit.constraints.map((c) =>
              c.id === 'plate-c-width' && c.kind === 'horizontalDistance'
                ? { ...c, value: curW }
                : c.id === 'plate-c-height' && c.kind === 'verticalDistance'
                  ? { ...c, value: curH }
                  : c,
            );
            evalRes = session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-1',
              patch: {
                kind: 'sketch',
                params: {
                  plane: { kind: 'origin', plane: 'XY' },
                  entities: plateInit.entities,
                  constraints: updatedConstraints,
                },
              },
            });
          } else if (op === 1) {
            // Change sketch height (alters filleted edge length!)
            curH = Number((14 + rng() * 14).toFixed(2));
            const updatedConstraints = plateInit.constraints.map((c) =>
              c.id === 'plate-c-width' && c.kind === 'horizontalDistance'
                ? { ...c, value: curW }
                : c.id === 'plate-c-height' && c.kind === 'verticalDistance'
                  ? { ...c, value: curH }
                  : c,
            );
            evalRes = session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-1',
              patch: {
                kind: 'sketch',
                params: {
                  plane: { kind: 'origin', plane: 'XY' },
                  entities: plateInit.entities,
                  constraints: updatedConstraints,
                },
              },
            });
          } else if (op === 2) {
            // Change extrude depth (shifts Z of both top face & filleted edge!)
            curD = Number((6 + rng() * 8).toFixed(2));
            evalRes = session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-2',
              patch: {
                kind: 'extrude',
                params: {
                  sketchFeatureId: 'feat-1',
                  extent: { kind: 'blind', distance: curD, direction: 'normal' },
                  operation: 'new',
                },
              },
            });
          } else {
            // Move & resize upstream bore cylinder (keeps bore away from center boss and edges)
            curR = Number((1.0 + rng() * 1.5).toFixed(2));
            curCx = Number((3.5 + rng() * 2.5).toFixed(2));
            curCy = Number((3.5 + rng() * 2.5).toFixed(2));
            evalRes = session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-3',
              patch: {
                kind: 'cylinder',
                params: { radius: curR, height: 24, origin: [curCx, curCy, -2] },
              },
            });
          }

          totalEdits += 1;

          expect(session.isFeatureValid('feat-5')).toBe(true);
          expect(session.isFeatureValid('feat-7')).toBe(true);

          // Verify the fillet blend face bound to the EXACT intended top-right edge (never a wrong edge)
          const filletFaces = session.getFeatureFaces('feat-5');
          const blendFaces = filletFaces.filter((f) => f.topoTag.startsWith('feat-5:blend:'));
          const boundToIntendedEdge =
            blendFaces.length === 1 &&
            blendFaces[0]!.topoTag.includes('feat-2:capEnd') &&
            blendFaces[0]!.topoTag.includes('feat-2:wall:feat-1:plate-l1') &&
            blendFaces[0]!.centroid[0] > curW - filletR - 0.1 &&
            blendFaces[0]!.centroid[2] > curD - filletR - 0.1;

          // Verify analytical volume confirms exact intended edge of length curH was filleted
          const filletFeat = evalRes.features.find((f) => f.id === 'feat-5');
          const expectedFilletVol =
            curW * curH * curD -
            Math.PI * curR * curR * curD -
            (1 - Math.PI / 4) * filletR * filletR * curH;
          const volMatches =
            filletFeat !== undefined &&
            filletFeat.kind === 'fillet' &&
            Math.abs(filletFeat.volume - expectedFilletVol) <= 1e-2;

          // Verify downstream top-face boss stayed on z = curD..curD+bossH
          const bossFeat = evalRes.features.find((f) => f.id === 'feat-7');
          const bossTopMatches =
            bossFeat !== undefined &&
            bossFeat.kind === 'extrude' &&
            bossFeat.boundingBox !== null &&
            Math.abs(bossFeat.boundingBox.max[2] - (curD + bossH)) <= 1e-3;

          if (boundToIntendedEdge && volMatches && bossTopMatches) {
            validRebinds += 1;
          } else {
            silentWrongRebinds += 1;
          }
        }
      } finally {
        session.dispose(false);
      }
    }

    // -------------------------------------------------------------------------
    // Phase 2 (30 edits): Upstream boolean pockets/slots splitting faces & edges
    // under a downstream fillet (adds new edges & #split0/#split1 tags).
    // Every edit must either validly rebind to the true edge/split-descendant OR
    // throw explicit TopologyOperationError('MISSING_TOPOLOGY_REF').
    // -------------------------------------------------------------------------
    {
      const session = new DocumentSession(
        kernel,
        [
          { kind: 'box', name: 'Main Block', params: { width: 24, depth: 20, height: 10 } },
          {
            kind: 'box',
            name: 'Upstream Notch Cutter',
            params: { width: 4, depth: 4, height: 4, origin: [4, 4, 8] },
          },
          {
            kind: 'boolean',
            name: 'Notched Block',
            params: {
              operation: 'subtract',
              baseFeatureId: 'feat-1',
              toolFeatureIds: ['feat-2'],
            },
          },
        ],
        { documentName: 'F-06-Phase2', precisionProfile: 'machining' },
      );

      try {
        session.evaluate();
        const topRightEdge = session
          .getFeatureEdges('feat-3')
          .find((e) => e.topoTag === 'edge(feat-1:box:xMax,feat-1:box:zMax)#0');
        expect(topRightEdge).toBeDefined();

        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            name: 'Top-Right Edge Fillet',
            params: {
              targetFeatureId: 'feat-3',
              edges: [toEdgeSelector(topRightEdge!)],
              radius: 0.6,
            },
          },
        });

        for (let step = 0; step < 30; step += 1) {
          let cutterParams: { width: number; depth: number; height: number; origin: [number, number, number] };
          if (step < 15) {
            // Cut a through-slot across top face (splitting zMax into #split0/#split1)
            // OR notch into the middle of the xMax edge (splitting target edge into 2 descendants)
            if (step % 2 === 0) {
              const sx = 6 + rng() * 8;
              const sw = 2.5 + rng() * 3;
              cutterParams = { width: sw, depth: 24, height: 5, origin: [sx, -2, 7] };
            } else {
              const sy = 5 + rng() * 6;
              const sd = 2.5 + rng() * 3;
              cutterParams = { width: 6, depth: sd, height: 5, origin: [20, sy, 7] };
            }
          } else {
            // Varied interior / opposite-wall pockets adding extra edges and shifting all indices
            const px = 2 + rng() * 14;
            const py = 2 + rng() * 12;
            const pw = 2 + rng() * 4;
            const pd = 2 + rng() * 4;
            const ph = 3 + rng() * 5;
            cutterParams = { width: pw, depth: pd, height: ph, origin: [px, py, 10 - ph + 1] };
          }

          totalEdits += 1;
          try {
            session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-2',
              patch: { kind: 'box', params: cutterParams },
            });

            expect(session.isFeatureValid('feat-4')).toBe(true);
            const blendFaces = session
              .getFeatureFaces('feat-4')
              .filter((f) => f.topoTag.startsWith('feat-4:blend:'));

            // Must bind ONLY to the true xMax/zMax edge or its genuine split descendant
            const isValidEdge =
              blendFaces.length >= 1 &&
              blendFaces.every(
                (bf) =>
                  bf.topoTag.includes('feat-1:box:xMax') &&
                  bf.topoTag.includes('feat-1:box:zMax') &&
                  bf.centroid[0] > 23.0 &&
                  bf.centroid[2] > 9.0,
              );

            if (isValidEdge) {
              validRebinds += 1;
            } else {
              silentWrongRebinds += 1;
            }
          } catch (err: unknown) {
            if (err instanceof TopologyOperationError && err.code === 'MISSING_TOPOLOGY_REF') {
              explicitMissingRefs += 1;
            } else {
              throw err;
            }
          }
        }
      } finally {
        session.dispose(false);
      }
    }

    // -------------------------------------------------------------------------
    // Phase 3 (30 edits): Destructive upstream cuts that completely remove the
    // referenced edge/face while leaving parallel decoy edges/faces.
    // Every edit MUST throw TopologyOperationError('MISSING_TOPOLOGY_REF') with 0 silent rebinds.
    // -------------------------------------------------------------------------
    {
      const session = new DocumentSession(
        kernel,
        [
          { kind: 'box', name: 'Block', params: { width: 24, depth: 20, height: 10 } },
          {
            kind: 'box',
            name: 'Destructive Cutter',
            params: { width: 3, depth: 3, height: 4, origin: [2, 2, 7] },
          },
          {
            kind: 'boolean',
            name: 'Cut Block',
            params: {
              operation: 'subtract',
              baseFeatureId: 'feat-1',
              toolFeatureIds: ['feat-2'],
            },
          },
        ],
        { documentName: 'F-06-Phase3', precisionProfile: 'machining' },
      );

      try {
        session.evaluate();
        const topRightEdge = session
          .getFeatureEdges('feat-3')
          .find((e) => e.topoTag === 'edge(feat-1:box:xMax,feat-1:box:zMax)#0');
        expect(topRightEdge).toBeDefined();

        session.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            name: 'Target Edge Fillet',
            params: {
              targetFeatureId: 'feat-3',
              edges: [toEdgeSelector(topRightEdge!)],
              radius: 0.6,
            },
          },
        });

        for (let step = 0; step < 30; step += 1) {
          totalEdits += 1;
          const destructiveParams =
            step < 15
              ? // Completely remove the +X side (cutX in [8..19], leaving parallel decoy edges at x=0 and x=cutX)
                {
                  width: 20,
                  depth: 30,
                  height: 20,
                  origin: [Number((8 + rng() * 11).toFixed(2)), -5, -5] as [number, number, number],
                }
              : // Completely remove the +Z top face (cutZ in [3..7.5], leaving parallel decoy edges at z=0 and z=cutZ)
                {
                  width: 34,
                  depth: 30,
                  height: 15,
                  origin: [-5, -5, Number((3 + rng() * 4.5).toFixed(2))] as [number, number, number],
                };

          try {
            session.execute({
              type: 'UPDATE_FEATURE',
              featureId: 'feat-2',
              patch: { kind: 'box', params: destructiveParams },
            });
            // If execution succeeded even though the referenced edge was destroyed, that is a silent wrong rebind!
            silentWrongRebinds += 1;
          } catch (err: unknown) {
            if (err instanceof TopologyOperationError && err.code === 'MISSING_TOPOLOGY_REF') {
              explicitMissingRefs += 1;
            } else {
              throw err;
            }
          }
        }
      } finally {
        session.dispose(false);
      }
    }

    expect(totalEdits).toBe(100);
    expect(silentWrongRebinds).toBe(0);
    expect(validRebinds + explicitMissingRefs).toBe(100);
    expect(validRebinds).toBeGreaterThanOrEqual(40);
    expect(explicitMissingRefs).toBeGreaterThanOrEqual(30);
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-07: 1,000 seeded random command sequences produce 100% identical document and geometry hashes after undo-all and redo-all', { timeout: 120_000 }, () => {
    const rng = createSeededRng(0xf070_2026);
    const profiles: readonly PrecisionProfileId[] = ['horology', 'machining', 'leather'];
    const hashOpts: HashOptions = {
      includeCounters: true,
      includeTopologyTags: true,
      includeStepBytes: false,
    };

    let sequencesVerified = 0;

    for (let seq = 0; seq < 1000; seq += 1) {
      const startProfile = profiles[seq % profiles.length]!;
      const initW = Number((6 + rng() * 14).toFixed(2));
      const initD = Number((5 + rng() * 12).toFixed(2));
      const initH = Number((4 + rng() * 10).toFixed(2));

      const session = new DocumentSession(
        kernel,
        [
          {
            kind: 'box',
            name: 'Seed Box',
            params: { width: initW, depth: initD, height: initH, origin: [0, 0, 0] },
          },
        ],
        {
          documentName: `F-07-Seq-${String(seq)}`,
          precisionProfile: startProfile,
        },
      );

      try {
        const initialEval = session.evaluate();
        const initialHash = hashSessionEvaluation(session, initialEval, hashOpts);

        const cmdCount = 2 + Math.floor(rng() * 4); // 2..5 random commands per sequence
        let lastEval = initialEval;
        let executedCount = 0;

        for (let step = 0; step < cmdCount; step += 1) {
          const features = lastEval.state.features;
          // Identify features referenced by downstream features so DELETE_FEATURE only deletes leaves
          const referencedIds = new Set<FeatureId>();
          for (const f of features) {
            if (f.kind === 'extrude') {
              referencedIds.add(f.params.sketchFeatureId);
              for (const tid of f.params.targetFeatureIds ?? []) {
                referencedIds.add(tid);
              }
            } else if (f.kind === 'boolean') {
              referencedIds.add(f.params.baseFeatureId);
              for (const tid of f.params.toolFeatureIds) {
                referencedIds.add(tid);
              }
            } else if (f.kind === 'sketch' && f.params.plane.kind === 'datumPlane') {
              referencedIds.add(f.params.plane.datumFeatureId);
            }
          }
          const deletableLeaves = features.filter((f) => !referencedIds.has(f.id));
          const roll = rng();

          if (roll < 0.42 || features.length === 0) {
            // ADD_FEATURE across diverse feature kinds
            const kindRoll = rng();
            if (kindRoll < 0.4) {
              const ox = Number((15 + step * 12 + rng() * 4).toFixed(2));
              lastEval = session.execute({
                type: 'ADD_FEATURE',
                feature: {
                  kind: 'box',
                  params: {
                    width: Number((3 + rng() * 6).toFixed(2)),
                    depth: Number((3 + rng() * 6).toFixed(2)),
                    height: Number((3 + rng() * 6).toFixed(2)),
                    origin: [ox, Number((rng() * 5).toFixed(2)), 0],
                  },
                },
              });
            } else if (kindRoll < 0.62) {
              const ox = Number((15 + step * 12 + rng() * 4).toFixed(2));
              lastEval = session.execute({
                type: 'ADD_FEATURE',
                feature: {
                  kind: 'cylinder',
                  params: {
                    radius: Number((0.25 + rng() * 0.35).toFixed(2)),
                    height: Number((2 + rng() * 4).toFixed(2)),
                    origin: [ox, -12, 0],
                  },
                },
              });
            } else if (kindRoll < 0.76) {
              lastEval = session.execute({
                type: 'ADD_FEATURE',
                feature: {
                  kind: 'datumPlane',
                  params: {
                    definition: {
                      kind: 'offsetFromPlane',
                      basePlane: { kind: 'origin', plane: 'XY' },
                      offset: Number((2 + rng() * 10).toFixed(2)),
                    },
                  },
                },
              });
            } else if (kindRoll < 0.9) {
              const sw = Number((4 + rng() * 6).toFixed(2));
              const sh = Number((4 + rng() * 6).toFixed(2));
              lastEval = session.execute({
                type: 'ADD_FEATURE',
                feature: {
                  kind: 'sketch',
                  params: makeRectSketch(
                    { kind: 'origin', plane: 'XY' },
                    Number((-20 - step * 8).toFixed(2)),
                    0,
                    sw,
                    sh,
                    `sk${String(step)}`,
                  ),
                },
              });
            } else {
              // Extrude an existing sketch if present, otherwise add a watch-scale sphere
              const existingSketch = features.find((f) => f.kind === 'sketch');
              if (existingSketch !== undefined) {
                lastEval = session.execute({
                  type: 'ADD_FEATURE',
                  feature: {
                    kind: 'extrude',
                    params: {
                      sketchFeatureId: existingSketch.id,
                      extent: {
                        kind: 'blind',
                        distance: Number((2 + rng() * 5).toFixed(2)),
                        direction: 'normal',
                      },
                      operation: 'new',
                    },
                  },
                });
              } else {
                lastEval = session.execute({
                  type: 'ADD_FEATURE',
                  feature: {
                    kind: 'sphere',
                    params: {
                      radius: Number((0.2 + rng() * 0.25).toFixed(2)),
                      origin: [Number((20 + step * 10).toFixed(2)), 15, 5],
                    },
                  },
                });
              }
            }
            executedCount += 1;
          } else if (roll < 0.68) {
            // UPDATE_FEATURE on a random editable feature
            const editable = features.filter(
              (f) =>
                f.kind === 'box' ||
                f.kind === 'cylinder' ||
                f.kind === 'sphere' ||
                f.kind === 'datumPlane',
            );
            if (editable.length > 0) {
              const target = editable[Math.floor(rng() * editable.length)]!;
              if (target.kind === 'box') {
                lastEval = session.execute({
                  type: 'UPDATE_FEATURE',
                  featureId: target.id,
                  patch: {
                    kind: 'box',
                    name: `${target.name} r${String(step)}`,
                    params: {
                      width: Number((3 + rng() * 10).toFixed(2)),
                      depth: Number((3 + rng() * 10).toFixed(2)),
                      height: Number((3 + rng() * 10).toFixed(2)),
                      origin: target.params.origin,
                    },
                  },
                });
              } else if (target.kind === 'cylinder') {
                lastEval = session.execute({
                  type: 'UPDATE_FEATURE',
                  featureId: target.id,
                  patch: {
                    kind: 'cylinder',
                    params: {
                      radius: Number((0.2 + rng() * 0.35).toFixed(2)),
                      height: Number((2 + rng() * 4).toFixed(2)),
                      origin: target.params.origin,
                    },
                  },
                });
              } else if (target.kind === 'sphere') {
                lastEval = session.execute({
                  type: 'UPDATE_FEATURE',
                  featureId: target.id,
                  patch: {
                    kind: 'sphere',
                    params: {
                      radius: Number((0.2 + rng() * 0.25).toFixed(2)),
                      origin: target.params.origin,
                    },
                  },
                });
              } else {
                lastEval = session.execute({
                  type: 'UPDATE_FEATURE',
                  featureId: target.id,
                  patch: {
                    kind: 'datumPlane',
                    params: {
                      definition: {
                        kind: 'offsetFromPlane',
                        basePlane: { kind: 'origin', plane: 'XY' },
                        offset: Number((1 + rng() * 12).toFixed(2)),
                      },
                    },
                  },
                });
              }
              executedCount += 1;
            }
          } else if (roll < 0.82) {
            // TOGGLE_FEATURE_VISIBILITY
            const target = features[Math.floor(rng() * features.length)]!;
            lastEval = session.execute({
              type: 'TOGGLE_FEATURE_VISIBILITY',
              featureId: target.id,
            });
            executedCount += 1;
          } else if (roll < 0.92 && deletableLeaves.length > 0) {
            // DELETE_FEATURE on a leaf node
            const target = deletableLeaves[Math.floor(rng() * deletableLeaves.length)]!;
            lastEval = session.execute({
              type: 'DELETE_FEATURE',
              featureId: target.id,
            });
            executedCount += 1;
          } else {
            // SET_PRECISION_PROFILE (switch to a different profile)
            const otherProfiles = profiles.filter((p) => p !== lastEval.state.precisionProfile);
            const nextProfile = otherProfiles[Math.floor(rng() * otherProfiles.length)]!;
            lastEval = session.execute({
              type: 'SET_PRECISION_PROFILE',
              profile: nextProfile,
            });
            executedCount += 1;
          }
        }

        const afterCommandsHash = hashSessionEvaluation(session, lastEval, hashOpts);

        // Undo ALL commands back to initial state
        let undoCount = 0;
        let currEval = lastEval;
        while (currEval.canUndo) {
          currEval = session.undo();
          undoCount += 1;
        }
        expect(undoCount, `seq ${String(seq)}: undo count mismatch`).toBe(executedCount);
        expect(currEval.canUndo).toBe(false);
        const afterUndoAllHash = hashSessionEvaluation(session, currEval, hashOpts);
        expect(
          afterUndoAllHash,
          `seq ${String(seq)}: state & geometry hash after undo-all must equal initial hash`,
        ).toBe(initialHash);

        // Redo ALL commands back to final state
        let redoCount = 0;
        while (currEval.canRedo) {
          currEval = session.redo();
          redoCount += 1;
        }
        expect(redoCount, `seq ${String(seq)}: redo count mismatch`).toBe(executedCount);
        expect(currEval.canRedo).toBe(false);
        const afterRedoAllHash = hashSessionEvaluation(session, currEval, hashOpts);
        expect(
          afterRedoAllHash,
          `seq ${String(seq)}: state & geometry hash after redo-all must equal post-commands hash`,
        ).toBe(afterCommandsHash);

        sequencesVerified += 1;
      } finally {
        session.dispose(false);
      }

      if ((seq + 1) % 200 === 0) {
        expect(kernel.getActiveShapeCount()).toBe(0);
        expect(kernel.getWasmShapeCount()).toBe(0);
      }
    }

    expect(sequencesVerified).toBe(1000);
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-08: cached incremental evaluation matches fresh clean rebuild with 100% identical state and geometry hashes', { timeout: 60_000 }, () => {
    const compareFullOpts: HashOptions = {
      includeCounters: false,
      includeTopologyTags: true,
      includeStepBytes: true,
    };

    // -------------------------------------------------------------------------
    // Scenario 1 (horology): Sketch -> Extrude -> DatumPlane -> Cut -> Fillet ->
    // incremental edits + undo/redo vs fresh rebuild from scratch.
    // -------------------------------------------------------------------------
    {
      const inc = new DocumentSession(kernel, [], {
        documentName: 'F-08-Horology',
        precisionProfile: 'horology',
      });
      let fresh: DocumentSession | null = null;

      try {
        const skBase = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, 12, 10, 'hplate'),
          },
        }).lastAddedFeatureId!;
        const extBase = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: skBase,
              extent: { kind: 'blind', distance: 2.5, direction: 'normal' },
              operation: 'new',
            },
          },
        }).lastAddedFeatureId!;
        const topPlane = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'origin', plane: 'XY' },
                offset: 2.5,
              },
            },
          },
        }).lastAddedFeatureId!;
        const skHole = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeCircleSketch(
              { kind: 'datumPlane', datumFeatureId: topPlane },
              6,
              5,
              1.5,
              'hhole',
            ),
          },
        }).lastAddedFeatureId!;
        const cutHole = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'extrude',
            params: {
              sketchFeatureId: skHole,
              extent: { kind: 'blind', distance: 1.0, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: [extBase],
            },
          },
        }).lastAddedFeatureId!;

        const cornerEdge = inc
          .getFeatureEdges(cutHole)
          .find(
            (e) =>
              e.topoTag.includes(`${extBase}:capEnd`) &&
              e.topoTag.includes(`${extBase}:wall:${skBase}:hplate-l1`),
          );
        expect(cornerEdge).toBeDefined();

        const filletId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'fillet',
            params: {
              targetFeatureId: cutHole,
              edges: [toEdgeSelector(cornerEdge!)],
              radius: 0.25,
            },
          },
        }).lastAddedFeatureId!;

        // Perform warm-cache incremental edits (modifying upstream sketch, downstream cut depth,
        // toggling visibility, undoing/redoing, and updating fillet radius)
        inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: skBase,
          patch: {
            kind: 'sketch',
            params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, 15, 10, 'hplate'),
          },
        });
        inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: cutHole,
          patch: {
            kind: 'extrude',
            params: {
              sketchFeatureId: skHole,
              extent: { kind: 'blind', distance: 1.5, direction: 'reverse' },
              operation: 'cut',
              targetFeatureIds: [extBase],
            },
          },
        });
        inc.execute({ type: 'TOGGLE_FEATURE_VISIBILITY', featureId: filletId, visible: false });
        inc.undo();
        inc.redo();
        inc.execute({ type: 'TOGGLE_FEATURE_VISIBILITY', featureId: filletId, visible: true });
        const incFinal = inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: filletId,
          patch: {
            kind: 'fillet',
            params: {
              targetFeatureId: cutHole,
              edges: [toEdgeSelector(cornerEdge!)],
              radius: 0.35,
            },
          },
        });

        const built = buildFreshSessionFromState(kernel, incFinal.state);
        fresh = built.session;

        const incHash = hashSessionEvaluation(inc, incFinal, compareFullOpts);
        const freshHash = hashSessionEvaluation(fresh, built.evaluation, compareFullOpts);
        expect(incHash).toBe(freshHash);
      } finally {
        fresh?.dispose(false);
        inc.dispose(false);
      }
    }

    // -------------------------------------------------------------------------
    // Scenario 2 (machining): Primitives + Boolean + Chamfer + LinearPattern +
    // Delete & Upstream parameter edits vs fresh clean rebuild.
    // -------------------------------------------------------------------------
    {
      const inc = new DocumentSession(kernel, [], {
        documentName: 'F-08-Machining',
        precisionProfile: 'machining',
      });
      let fresh: DocumentSession | null = null;

      try {
        const boxId = inc.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'box', params: { width: 30, depth: 20, height: 12, origin: [0, 0, 0] } },
        }).lastAddedFeatureId!;
        const cylId = inc.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'cylinder', params: { radius: 4, height: 16, origin: [15, 10, -2] } },
        }).lastAddedFeatureId!;
        const tempSphereId = inc.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'sphere', params: { radius: 5, origin: [-25, 0, 5] } },
        }).lastAddedFeatureId!;
        const boolId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'boolean',
            params: { operation: 'subtract', baseFeatureId: boxId, toolFeatureIds: [cylId] },
          },
        }).lastAddedFeatureId!;

        const topEdge = inc
          .getFeatureEdges(boolId)
          .find((e) => e.topoTag === `edge(${boxId}:box:xMax,${boxId}:box:zMax)#0`);
        expect(topEdge).toBeDefined();

        const chamferId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'chamfer',
            params: {
              targetFeatureId: boolId,
              edges: [toEdgeSelector(topEdge!)],
              mode: { kind: 'symmetric', distance: 1.5 },
            },
          },
        }).lastAddedFeatureId!;

        const pinId = inc.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'cylinder', params: { radius: 2, height: 6, origin: [45, 5, 0] } },
        }).lastAddedFeatureId!;
        const patternId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'linearPattern',
            params: {
              targetFeatureId: pinId,
              direction1: [0, 1, 0],
              spacing1: 8,
              count1: 3,
              mode: 'bodies',
              includeSeed: true,
            },
          },
        }).lastAddedFeatureId!;

        // Incremental mutations: delete temp sphere, update box & chamfer & pattern
        inc.execute({ type: 'DELETE_FEATURE', featureId: tempSphereId });
        inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: boxId,
          patch: { kind: 'box', params: { width: 34, depth: 22, height: 12, origin: [0, 0, 0] } },
        });
        inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: chamferId,
          patch: {
            kind: 'chamfer',
            params: {
              targetFeatureId: boolId,
              edges: [toEdgeSelector(topEdge!)],
              mode: { kind: 'symmetric', distance: 2.0 },
            },
          },
        });
        const incFinal = inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: patternId,
          patch: {
            kind: 'linearPattern',
            params: {
              targetFeatureId: pinId,
              direction1: [0, 1, 0],
              spacing1: 10,
              count1: 4,
              mode: 'bodies',
              includeSeed: true,
            },
          },
        });

        const built = buildFreshSessionFromState(kernel, incFinal.state);
        fresh = built.session;

        // Compare full document state, evaluated volumes/bboxes, exact mesh buffers, and all
        // face/edge topology descriptors; also verify single-solid STEP bytes on chamferId.
        // (Multi-body compound STEP export currently retains OCCT sub-product & NAUO counters.)
        const incHash = hashSessionEvaluation(inc, incFinal, {
          ...compareFullOpts,
          includeStepBytes: false,
        });
        const freshHash = hashSessionEvaluation(fresh, built.evaluation, {
          ...compareFullOpts,
          includeStepBytes: false,
        });
        expect(incHash).toBe(freshHash);
        expect(inc.exportStep({ featureId: chamferId, schema: 'AP242' })).toBe(
          fresh.exportStep({ featureId: chamferId, schema: 'AP242' }),
        );
      } finally {
        fresh?.dispose(false);
        inc.dispose(false);
      }
    }

    // -------------------------------------------------------------------------
    // Scenario 3 (leather + profile switch): Shell + Loft + Profile switch
    // vs fresh clean rebuild.
    // -------------------------------------------------------------------------
    {
      const inc = new DocumentSession(kernel, [], {
        documentName: 'F-08-Leather',
        precisionProfile: 'machining',
      });
      let fresh: DocumentSession | null = null;

      try {
        const trayBoxId = inc.execute({
          type: 'ADD_FEATURE',
          feature: { kind: 'box', params: { width: 60, depth: 40, height: 20, origin: [0, 0, 0] } },
        }).lastAddedFeatureId!;
        const topFace = inc
          .getFeatureFaces(trayBoxId)
          .find((f) => f.topoTag === `${trayBoxId}:box:zMax`);
        expect(topFace).toBeDefined();

        const shellId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'shell',
            params: {
              targetFeatureId: trayBoxId,
              facesToRemove: [toFaceSelector(topFace!)],
              thickness: 2.5,
              direction: 'inward',
            },
          },
        }).lastAddedFeatureId!;

        // Add a two-section loft alongside the shelled tray
        const loftSk1 = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 80, 0, 30, 20, 'loft1'),
          },
        }).lastAddedFeatureId!;
        const loftPlane2 = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'datumPlane',
            params: {
              definition: {
                kind: 'offsetFromPlane',
                basePlane: { kind: 'origin', plane: 'XY' },
                offset: 25,
              },
            },
          },
        }).lastAddedFeatureId!;
        const loftSk2 = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'sketch',
            params: makeRectSketch(
              { kind: 'datumPlane', datumFeatureId: loftPlane2 },
              85,
              5,
              20,
              10,
              'loft2',
            ),
          },
        }).lastAddedFeatureId!;
        const loftId = inc.execute({
          type: 'ADD_FEATURE',
          feature: {
            kind: 'loft',
            params: {
              sections: [{ sketchFeatureId: loftSk1 }, { sketchFeatureId: loftSk2 }],
              isSolid: true,
              ruled: false,
              operation: 'new',
            },
          },
        }).lastAddedFeatureId!;

        // Switch precision profile to leather & tweak shell thickness incrementally
        inc.execute({ type: 'SET_PRECISION_PROFILE', profile: 'leather' });
        const incFinal = inc.execute({
          type: 'UPDATE_FEATURE',
          featureId: shellId,
          patch: {
            kind: 'shell',
            params: {
              targetFeatureId: trayBoxId,
              facesToRemove: [toFaceSelector(topFace!)],
              thickness: 3.0,
              direction: 'inward',
            },
          },
        });

        const built = buildFreshSessionFromState(kernel, incFinal.state);
        fresh = built.session;

        const incHash = hashSessionEvaluation(inc, incFinal, {
          ...compareFullOpts,
          includeStepBytes: false,
        });
        const freshHash = hashSessionEvaluation(fresh, built.evaluation, {
          ...compareFullOpts,
          includeStepBytes: false,
        });
        expect(incHash).toBe(freshHash);
        expect(inc.exportStep({ featureId: shellId, schema: 'AP242' })).toBe(
          fresh.exportStep({ featureId: shellId, schema: 'AP242' }),
        );
        expect(inc.exportStep({ featureId: loftId, schema: 'AP242' })).toBe(
          fresh.exportStep({ featureId: loftId, schema: 'AP242' }),
        );
      } finally {
        fresh?.dispose(false);
        inc.dispose(false);
      }
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
