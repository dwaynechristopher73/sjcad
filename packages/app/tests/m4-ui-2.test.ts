import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { DocumentEvaluation, EvaluatedFeature, KindSequenceCounters, TessellatedMesh } from '@sjcad/kernel';
import {
  computeDefaultDraftFeatureDraft,
  computeDefaultHoleDraft,
  computeDefaultMoveCopyBodyDraft,
  computeDefaultRibDraft,
  computeDefaultScaleBodyDraft,
  computeDefaultSplitBodyDraft,
  formatHoleDroPreview,
  UI_CASTING_DRAFT_PRESETS,
  UI_ISO_METRIC_THREAD_PRESETS,
  validateM34cDraft,
} from '../src/ui/m34c-drafts.js';
import {
  divergingScalarToRgb,
  draftZoneToRgb,
  SurfaceAnalysisOverlayController,
  zebraIntensityToRgb,
} from '../src/viewport/surface-analysis-overlay.js';
import {
  affineMatrix3x4ToThreeMatrix4,
  AssemblyViewportRenderer,
  tessellatedMeshToBufferGeometry,
} from '../src/viewport/assembly-renderer.js';

function makeCounters(): KindSequenceCounters {
  return {
    box: 2,
    cylinder: 1,
    sphere: 1,
    sketch: 1,
    extrude: 1,
    revolve: 1,
    fillet: 1,
    chamfer: 1,
    shell: 1,
    boolean: 1,
    datumPlane: 1,
    datumAxis: 1,
    mirror: 1,
    linearPattern: 1,
    circularPattern: 1,
    loft: 1,
    sweep: 1,
    hole: 1,
    draft: 1,
    rib: 1,
    splitBody: 1,
    scaleBody: 1,
    moveCopyBody: 1,
  };
}

function makeEval(): DocumentEvaluation {
  const box: EvaluatedFeature = {
    id: 'feat-1',
    name: 'Box 1',
    kind: 'box',
    params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 24000,
    boundingBox: { min: [0, 0, 0], max: [20, 30, 40] },
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
  return {
    state: {
      schemaVersion: 3,
      name: 'M34cTest',
      precisionProfile: 'machining',
      features: [{ id: 'feat-1', name: 'Box 1', kind: 'box', params: box.params, visible: true }],
      rollbackFeatureId: null,
      nextFeatureSequence: 2,
      nextKindSequence: makeCounters(),
    },
    features: [box],
    featureCount: 1,
    visibleFeatureCount: 1,
    totalVisibleVolume: 24000,
    boundingBox: { min: [0, 0, 0], max: [20, 30, 40] },
    totalVertexCount: 0,
    totalTriangleCount: 0,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: 'feat-1',
  };
}

function makeQuadMesh(): TessellatedMesh {
  return {
    positions: new Float32Array([
      0, 0, 0,
      10, 0, 0,
      10, 10, 0,
      0, 10, 0,
    ]),
    normals: new Float32Array([
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
    ]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    vertexCount: 4,
    triangleCount: 2,
  };
}

describe('ui/m34c-drafts (6 M3.4c Solid PMs + OR-04 DRO)', () => {
  it('exposes ISO M3-M12 thread presets and 1.5/2.0/3.0 deg casting draft presets locally', () => {
    expect(UI_ISO_METRIC_THREAD_PRESETS.map((p) => p.designation)).toEqual([
      'M3',
      'M4',
      'M5',
      'M6',
      'M8',
      'M10',
      'M12',
    ]);
    expect(UI_CASTING_DRAFT_PRESETS.map((p) => p.angleDeg)).toEqual([1.5, 2.0, 3.0]);
  });

  it('validates Hole counterbore + ISO M6 thread and emits G-code-free OR-04 DRO readout', () => {
    const ev = makeEval();
    const draft = {
      ...computeDefaultHoleDraft(ev, 'feat-1'),
      holeKind: 'counterbore' as const,
      threadEnabled: true,
      threadDesignation: 'M6' as const,
      threadMode: 'cosmetic' as const,
      cboreDiameter: '10',
      cboreDepth: '4',
      depth: '18',
    };

    const dro = formatHoleDroPreview(draft, 'mm');
    expect(dro.drillDiameterMm).toBe(5.0);
    expect(dro.callout).toContain('M6x1');
    expect(dro.callout).toContain('CBore');
    expect(dro.callout).not.toMatch(/\b[GM]\d+\b/);

    const valid = validateM34cDraft(draft, 'mm');
    expect(valid.ok).toBe(true);
    if (valid.ok && valid.input.kind === 'hole') {
      expect(valid.input.params.diameter).toBe(5.0);
      expect(valid.input.params.threadSpec?.designation).toBe('M6');
      expect(valid.input.params.counterbore).toEqual({ diameterMm: 10, depthMm: 4 });
    }

    // Edge trap: counterbore diameter <= tap-drill diameter fails cleanly
    const badCbore = validateM34cDraft({ ...draft, cboreDiameter: '4' }, 'mm');
    expect(badCbore.ok).toBe(false);
  });

  it('validates Draft, Rib, SplitBody, ScaleBody, and MoveCopyBody including edge traps', () => {
    const ev = makeEval();

    // Draft: missing faces and excessive angle >= 45 deg fail
    const draftDefault = computeDefaultDraftFeatureDraft(ev, 'feat-1');
    expect(validateM34cDraft(draftDefault, 'mm').ok).toBe(false);
    const draftWithFace = {
      ...draftDefault,
      faces: [
        {
          faceIndex: 2,
          topoTag: 'feat-1:f:2',
          normalHint: [1, 0, 0] as const,
          centroidHint: [20, 15, 20] as const,
        },
      ],
    };
    expect(validateM34cDraft({ ...draftWithFace, angleDeg: '45' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...draftWithFace, angleDeg: '0' }, 'mm').ok).toBe(false);
    const validDraft = validateM34cDraft({ ...draftWithFace, angleDeg: '3' }, 'mm');
    expect(validDraft.ok).toBe(true);

    // Rib: requires sketch
    const ribDefault = computeDefaultRibDraft(ev, 'feat-1');
    expect(validateM34cDraft(ribDefault, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...ribDefault, sketchFeatureId: 'sk-1' }, 'mm').ok).toBe(true);

    // SplitBody: valid default explicit mid-Z split
    const splitDefault = computeDefaultSplitBodyDraft(ev, 'feat-1');
    expect(validateM34cDraft(splitDefault, 'mm').ok).toBe(true);

    // ScaleBody: rejects <= 0 factor
    const scaleDefault = computeDefaultScaleBodyDraft(ev, 'feat-1');
    expect(validateM34cDraft({ ...scaleDefault, factor: '0' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft({ ...scaleDefault, factor: '-2' }, 'mm').ok).toBe(false);
    expect(validateM34cDraft(scaleDefault, 'mm').ok).toBe(true);

    // MoveCopyBody: translation vs euler rotation
    const mcDefault = computeDefaultMoveCopyBodyDraft(ev, 'feat-1');
    const mcTrans = validateM34cDraft(mcDefault, 'mm');
    expect(mcTrans.ok).toBe(true);
    if (mcTrans.ok && mcTrans.input.kind === 'moveCopyBody') {
      expect(mcTrans.input.params.transform.kind).toBe('translation');
    }
    const mcRot = validateM34cDraft({ ...mcDefault, rzDeg: '45' }, 'mm');
    expect(mcRot.ok).toBe(true);
    if (mcRot.ok && mcRot.input.kind === 'moveCopyBody') {
      expect(mcRot.input.params.transform.kind).toBe('euler');
    }
  });
});

describe('viewport/surface-analysis-overlay (5 U-02 Modes & GPU Disposal)', () => {
  it('maps zebra, diverging curvature/deviation, and OR-03 3-zone draft colors accurately', () => {
    expect(zebraIntensityToRgb(0.9)[0]).toBeGreaterThan(0.9);
    expect(zebraIntensityToRgb(0.1)[0]).toBeLessThan(0.15);

    const neg = divergingScalarToRgb(-1, 1);
    const zero = divergingScalarToRgb(0, 1);
    const pos = divergingScalarToRgb(1, 1);
    expect(neg[2]).toBeGreaterThan(neg[0]);
    expect(zero[1]).toBeGreaterThan(zero[0]);
    expect(pos[0]).toBeGreaterThan(pos[2]);

    const posDraft = draftZoneToRgb('positive');
    const neutDraft = draftZoneToRgb('neutral');
    const ucDraft = draftZoneToRgb('undercut');
    expect(posDraft[1]).toBeGreaterThan(posDraft[0]);
    expect(neutDraft[0]).toBeGreaterThan(neutDraft[2]);
    expect(ucDraft[0]).toBeGreaterThan(ucDraft[1]);
  });

  it('mounts, switches across all overlay primitives, and disposes cleanly', () => {
    const ctrl = new SurfaceAnalysisOverlayController();
    const quad = makeQuadMesh();
    const colors = new Float32Array(quad.vertexCount * 3).fill(0.5);

    ctrl.setNurbsPreviewSurface({
      positions: quad.positions,
      normals: quad.normals,
      indices: quad.indices,
      boundingBox: { min: [0, 0, 0], max: [10, 10, 0] },
    });
    expect(ctrl.getBounds()).toEqual({ min: [0, 0, 0], max: [10, 10, 0] });

    ctrl.setOverlay({
      mode: 'draft',
      positions: quad.positions,
      normals: quad.normals,
      indices: quad.indices,
      colors,
      pullDirection: [0, 0, 1],
      undercutPoints: new Float32Array([5, 5, 0]),
      boundingBox: { min: [0, 0, 0], max: [10, 10, 5] },
    });
    expect(ctrl.getBounds()?.max[2]).toBe(5);

    ctrl.setOverlay({
      mode: 'comb',
      combQuillSegments: new Float32Array([0, 0, 0, 0, 0, 5, 10, 0, 0, 10, 0, 5]),
      combEnvelopePoints: new Float32Array([0, 0, 5, 10, 0, 5]),
      boundingBox: { min: [0, 0, 0], max: [10, 0, 5] },
    });

    ctrl.dispose();
    expect(ctrl.getBounds()).toBeNull();
  });
});

describe('viewport/assembly-renderer (M5.1 THREE.InstancedMesh)', () => {
  it('batches 500 instances across prototypes, supports highlight/raycast, and disposes cleanly', () => {
    const m = affineMatrix3x4ToThreeMatrix4([1, 0, 0, 12, 0, 1, 0, 34, 0, 0, 1, 56]);
    expect(m.elements[12]).toBe(12);
    expect(m.elements[13]).toBe(34);
    expect(m.elements[14]).toBe(56);

    const mesh = makeQuadMesh();
    const geom = tessellatedMeshToBufferGeometry(mesh);
    expect(geom.getAttribute('position').count).toBe(4);
    geom.dispose();

    const renderer = new AssemblyViewportRenderer();
    const instances = Array.from({ length: 500 }, (_, i) => ({
      instanceId: `inst-${String(i)}`,
      matrix3x4: [1, 0, 0, (i % 10) * 15, 0, 1, 0, Math.floor(i / 10) * 15, 0, 0, 1, 0] as const,
    }));

    const stats = renderer.setAssemblyScene([
      { partId: 'quad-proto', mesh, defaultColorHex: '#38bdf8', instances },
    ]);
    expect(stats.prototypeCount).toBe(1);
    expect(stats.instanceCount).toBe(500);
    expect(stats.totalTriangleCount).toBe(1000);
    expect(stats.boundingBox).not.toBeNull();

    // Raycast directly downward onto instance 0 quad at (5, 5, 0)
    const raycaster = new THREE.Raycaster(
      new THREE.Vector3(5, 5, 20),
      new THREE.Vector3(0, 0, -1),
    );
    const hit = renderer.raycastInstance(raycaster);
    expect(hit).not.toBeNull();
    expect(hit?.partId).toBe('quad-proto');
    expect(hit?.instanceId).toBe('inst-0');

    // Highlight toggle does not throw
    renderer.setInstanceHighlight('inst-0');
    renderer.setInstanceHighlight(null);

    renderer.dispose();
    expect(renderer.getStats().instanceCount).toBe(0);
    expect(renderer.group.children.length).toBe(0);
  });
});
