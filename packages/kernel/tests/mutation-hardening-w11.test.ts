import { describe, expect, it } from 'vitest';
import {
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  DocumentMigrationError,
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  defaultFeatureName,
  deserializeDocument,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBooleanParams,
  normalizeChamferParams,
  normalizeCircularPatternParams,
  normalizeDatumAxisParams,
  normalizeDatumPlaneParams,
  normalizeDraftParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeHoleParams,
  normalizeLinearPatternParams,
  normalizeLoftParams,
  normalizeMirrorParams,
  normalizeMoveCopyBodyParams,
  normalizeRevolveParams,
  normalizeRibParams,
  normalizeScaleBodyParams,
  normalizeShellParams,
  normalizeSketchParams,
  normalizeSplitBodyParams,
  normalizeSweepParams,
  serializeDocument,
  type DocumentState,
  type FeatureKind,
  type FeatureNode,
  type HoleFeatureParams,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '../src/index.js';
import {
  getExpectedBindingDimension,
  resolveFeatureWithBindings,
  validateFeatureParameterBinding,
} from '../src/document/parameter-bindings.js';
import {
  ParameterError,
  evaluateParameterTable,
  type EvaluatedParameter,
} from '../src/parameters/index.js';
import {
  getDirectFeatureDependencies,
  getValidFeatureReorderRange,
  TimelineReorderError,
} from '../src/document/timeline-reorder.js';
import { computeSvd } from '../src/sketch/solver/linear-algebra.js';
import { extractSketchProfiles } from '../src/sketch/profile-extractor.js';
import { createRectangleSketchPrimitives, type SketchEntity } from '../src/sketch/sketch-schema.js';
import { PRECISION_PROFILES } from '../src/precision/precision-profile.js';

const FACE_SEL: TopoFaceSelector = {
  topoTag: 'face-1',
  faceIndex: 0,
  normalHint: [0, 0, 1],
  centroidHint: [0, 0, 10],
  areaHint: 100,
};

const EDGE_SEL: TopoEdgeSelector = {
  topoTag: 'edge-1',
  edgeIndex: 0,
  midPointHint: [5, 0, 10],
  tangentHint: [1, 0, 0],
  lengthHint: 10,
};

function makeEvalParams(): Readonly<Record<string, EvaluatedParameter>> {
  return evaluateParameterTable([
    { name: 'L', expression: '25 mm', unit: 'mm' },
    { name: 'L2', expression: '12 mm', unit: 'mm' },
    { name: 'ANG', expression: '30 deg', unit: 'deg' },
    { name: 'N', expression: '4', unit: 'scalar' },
    { name: 'F', expression: '0.5', unit: 'scalar' },
  ]).values;
}

function makeBaseDoc(
  features: readonly FeatureNode[],
  extra: Partial<DocumentState> = {},
): DocumentState {
  return {
    schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
    name: 'MutationHardeningW11',
    precisionProfile: 'machining',
    features,
    rollbackFeatureId: null,
    nextFeatureSequence: features.length + 1,
    nextKindSequence: {
      box: 1,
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
    },
    ...extra,
  };
}

function makeEnvelope(docObj: Record<string, unknown>): Record<string, unknown> {
  return {
    format: 'sjcad-document',
    schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
    document: docObj,
  };
}

function makeSampleSketch(): Extract<FeatureNode, { kind: 'sketch' }> {
  return {
    id: 'sk-1',
    name: 'Sketch 1',
    kind: 'sketch',
    visible: true,
    suppressed: false,
    params: {
      plane: { kind: 'origin', plane: 'XY', offset: 0 },
      entities: [
        { id: 'p1', kind: 'point', x: 0, y: 0, construction: false },
        { id: 'p2', kind: 'point', x: 10, y: 0, construction: false },
        { id: 'l1', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
        { id: 'c1', kind: 'circle', centerPointId: 'p1', radius: 5, construction: false },
        { id: 'a1', kind: 'arc', centerPointId: 'p1', startPointId: 'p2', endPointId: 'p2', radius: 6, ccw: true, construction: false },
      ],
      constraints: [
        { id: 'cd', kind: 'distance', pointAId: 'p1', targetKind: 'point', targetId: 'p2', value: 10, driving: true },
        { id: 'ch', kind: 'horizontalDistance', pointAId: 'p1', pointBId: 'p2', value: 10, driving: true },
        { id: 'cv', kind: 'verticalDistance', pointAId: 'p1', pointBId: 'p2', value: 4, driving: true },
        { id: 'cr', kind: 'radius', entityId: 'c1', value: 5, driving: true },
        { id: 'cdi', kind: 'diameter', entityId: 'c1', value: 10, driving: true },
        { id: 'ca', kind: 'angle', lineAId: 'l1', lineBId: 'l1', valueRad: 0.5, driving: true },
        { id: 'cf', kind: 'fix', pointId: 'p1', x: 0, y: 0, driving: true },
      ],
    },
  };
}

describe('Wave 11 Q-01 Mutation Hardening — parameter-bindings.ts', () => {
  const evalParams = makeEvalParams();

  it('validates & resolves bindings across primitives, sketch, extrude, revolve, fillet, chamfer, shell, datum, patterns & sweep', () => {
    const box: FeatureNode = {
      id: 'f-box',
      name: 'Box 1',
      kind: 'box',
      visible: true,
      suppressed: false,
      params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] },
    };
    expect(resolveFeatureWithBindings(box, [], evalParams)).toBe(box);
    const resolvedBox = resolveFeatureWithBindings(
      box,
      [
        { featureId: 'f-box', targetPath: 'width', expression: 'L' },
        { featureId: 'f-box', targetPath: 'depth', expression: 'L2' },
        { featureId: 'f-box', targetPath: 'height', expression: 'L' },
        { featureId: 'f-box', targetPath: 'origin.x', expression: 'L2' },
        { featureId: 'f-box', targetPath: 'origin.1', expression: 'L' },
        { featureId: 'f-box', targetPath: 'origin.z', expression: 'L2' },
      ],
      evalParams,
    );
    expect(resolvedBox.kind === 'box' && resolvedBox.params).toEqual({
      width: 25,
      depth: 12,
      height: 25,
      origin: [12, 25, 12],
    });
    expect(() => getExpectedBindingDimension(box, 'origin.3')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(box, 'bogus')).toThrow(ParameterError);
    expect(() =>
      validateFeatureParameterBinding(
        box,
        { featureId: 'f-box', targetPath: 'width', expression: 'ANG' },
        evalParams,
      ),
    ).toThrow(ParameterError);

    const cyl: FeatureNode = {
      id: 'f-cyl',
      name: 'Cyl 1',
      kind: 'cylinder',
      visible: true,
      suppressed: false,
      params: { radius: 5, height: 10, origin: [0, 0, 0] },
    };
    const resCyl = resolveFeatureWithBindings(
      cyl,
      [
        { featureId: 'f-cyl', targetPath: 'radius', expression: 'L2' },
        { featureId: 'f-cyl', targetPath: 'height', expression: 'L' },
        { featureId: 'f-cyl', targetPath: 'origin.0', expression: 'L2' },
        { featureId: 'f-cyl', targetPath: 'origin.y', expression: 'L' },
        { featureId: 'f-cyl', targetPath: 'origin.2', expression: 'L2' },
      ],
      evalParams,
    );
    expect(resCyl.kind === 'cylinder' && resCyl.params).toEqual({
      radius: 12,
      height: 25,
      origin: [12, 25, 12],
    });
    expect(() => getExpectedBindingDimension(cyl, 'width')).toThrow(ParameterError);

    const sph: FeatureNode = {
      id: 'f-sph',
      name: 'Sph 1',
      kind: 'sphere',
      visible: true,
      suppressed: false,
      params: { radius: 5, origin: [0, 0, 0] },
    };
    const resSph = resolveFeatureWithBindings(
      sph,
      [
        { featureId: 'f-sph', targetPath: 'radius', expression: 'L2' },
        { featureId: 'f-sph', targetPath: 'origin.z', expression: 'L' },
      ],
      evalParams,
    );
    expect(resSph.kind === 'sphere' && resSph.params).toEqual({ radius: 12, origin: [0, 0, 25] });
    expect(() => getExpectedBindingDimension(sph, 'height')).toThrow(ParameterError);

    const sk = makeSampleSketch();
    const resSk = resolveFeatureWithBindings(
      sk,
      [
        { featureId: 'sk-1', targetPath: 'plane.offset', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cd.value', expression: 'L' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.ch.value', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cv.value', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cr.value', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cdi.value', expression: 'L' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.ca.valueRad', expression: 'ANG' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cf.x', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.constraint.cf.y', expression: 'L' },
        { featureId: 'sk-1', targetPath: 'sketch.entity.p1.x', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.entity.p1.y', expression: 'L' },
        { featureId: 'sk-1', targetPath: 'sketch.entity.c1.radius', expression: 'L2' },
        { featureId: 'sk-1', targetPath: 'sketch.entity.a1.radius', expression: 'L' },
      ],
      evalParams,
    );
    expect(resSk.kind === 'sketch' && resSk.params.plane.offset).toBe(12);
    expect(getExpectedBindingDimension(sk, 'sketch.constraint.ca.value')).toBe('angle');
    expect(() => getExpectedBindingDimension(sk, 'sketch.constraint.missing.value')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'sketch.entity.missing.x')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'sketch.constraint.nodot')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'sketch.entity.nodot')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'sketch.constraint.cd.bad')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'sketch.entity.l1.radius')).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(sk, 'unknown.path')).toThrow(ParameterError);

    const extBlind: FeatureNode = {
      id: 'f-ext',
      name: 'Ext 1',
      kind: 'extrude',
      visible: true,
      suppressed: false,
      params: {
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: { kind: 'blind', distance: 10, direction: 'normal' },
        thinFeature: { wallThicknessMm: 2, side: 'outward' },
      },
    };
    const resExtBlind = resolveFeatureWithBindings(
      extBlind,
      [
        { featureId: 'f-ext', targetPath: 'extent.distance', expression: 'L' },
        { featureId: 'f-ext', targetPath: 'taperAngleRad', expression: 'ANG' },
        { featureId: 'f-ext', targetPath: 'thinFeature.wallThicknessMm', expression: 'L2' },
      ],
      evalParams,
    );
    expect(resExtBlind.kind === 'extrude' && resExtBlind.params.extent).toEqual({
      kind: 'blind',
      distance: 25,
      direction: 'normal',
    });
    expect(resExtBlind.kind === 'extrude' && resExtBlind.params.thinFeature?.wallThicknessMm).toBe(12);
    expect(() =>
      validateFeatureParameterBinding(
        extBlind,
        { featureId: 'f-ext', targetPath: 'taperAngleRad', expression: 'L' },
        evalParams,
      ),
    ).toThrow(ParameterError);

    const extSym: FeatureNode = {
      ...extBlind,
      params: { sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'symmetric', distance: 10 } },
    };
    const resExtSym = resolveFeatureWithBindings(
      extSym,
      [{ featureId: 'f-ext', targetPath: 'extent.distance', expression: 'L' }],
      evalParams,
    );
    expect(resExtSym.kind === 'extrude' && resExtSym.params.extent).toEqual({ kind: 'symmetric', distance: 25 });
    expect(() => getExpectedBindingDimension(extSym, 'thinFeature.wallThicknessMm')).toThrow(ParameterError);

    const extOff: FeatureNode = {
      ...extBlind,
      params: {
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: {
          kind: 'offsetFromFace',
          targetFeatureId: 'f-box',
          face: FACE_SEL,
          offsetMm: 5,
        },
      },
    };
    const resExtOff = resolveFeatureWithBindings(
      extOff,
      [{ featureId: 'f-ext', targetPath: 'extent.offsetMm', expression: 'L2' }],
      evalParams,
    );
    expect(resExtOff.kind === 'extrude' && resExtOff.params.extent.kind === 'offsetFromFace' && resExtOff.params.extent.offsetMm).toBe(12);
    expect(() => getExpectedBindingDimension(extOff, 'extent.distance')).toThrow(ParameterError);

    const rev: FeatureNode = {
      id: 'f-rev',
      name: 'Rev 1',
      kind: 'revolve',
      visible: true,
      suppressed: false,
      params: {
        sketchFeatureId: 'sk-1',
        operation: 'new',
        axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
        angleRad: 1,
        direction: 'positive',
      },
    };
    const resRev = resolveFeatureWithBindings(
      rev,
      [{ featureId: 'f-rev', targetPath: 'angleRad', expression: 'ANG' }],
      evalParams,
    );
    expect(resRev.kind === 'revolve' && resRev.params.angleRad).toBeCloseTo(Math.PI / 6, 9);
    expect(() => getExpectedBindingDimension(rev, 'distance')).toThrow(ParameterError);

    const filConst: FeatureNode = {
      id: 'f-fil',
      name: 'Fillet 1',
      kind: 'fillet',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: 2 },
    };
    const resFilC = resolveFeatureWithBindings(
      filConst,
      [{ featureId: 'f-fil', targetPath: 'radius', expression: 'L2' }],
      evalParams,
    );
    expect(resFilC.kind === 'fillet' && resFilC.params.radius).toBe(12);
    expect(() => getExpectedBindingDimension(filConst, 'radius.start')).toThrow(ParameterError);

    const filVar: FeatureNode = {
      ...filConst,
      params: {
        targetFeatureId: 'f-box',
        edges: [EDGE_SEL],
        radius: { start: 1, end: 2 },
      },
    };
    const resFilV = resolveFeatureWithBindings(
      filVar,
      [
        { featureId: 'f-fil', targetPath: 'radius.start', expression: 'L2' },
        { featureId: 'f-fil', targetPath: 'radius.end', expression: 'L' },
      ],
      evalParams,
    );
    expect(resFilV.kind === 'fillet' && resFilV.params.radius).toEqual({ start: 12, end: 25 });
    expect(() => getExpectedBindingDimension(filVar, 'radius')).toThrow(ParameterError);

    const chSym: FeatureNode = {
      id: 'f-ch',
      name: 'Ch 1',
      kind: 'chamfer',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'symmetric', distance: 1 } },
    };
    expect(
      resolveFeatureWithBindings(chSym, [{ featureId: 'f-ch', targetPath: 'mode.distance', expression: 'L2' }], evalParams),
    ).toMatchObject({ params: { mode: { kind: 'symmetric', distance: 12 } } });
    const chTwo: FeatureNode = {
      ...chSym,
      params: { targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'twoDistance', distance1: 1, distance2: 2 } },
    };
    expect(
      resolveFeatureWithBindings(
        chTwo,
        [
          { featureId: 'f-ch', targetPath: 'mode.distance1', expression: 'L2' },
          { featureId: 'f-ch', targetPath: 'mode.distance2', expression: 'L' },
        ],
        evalParams,
      ),
    ).toMatchObject({ params: { mode: { kind: 'twoDistance', distance1: 12, distance2: 25 } } });
    const chDA: FeatureNode = {
      ...chSym,
      params: { targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'distanceAngle', distance: 1, angleRad: 0.5 } },
    };
    const resChDA = resolveFeatureWithBindings(
      chDA,
      [
        { featureId: 'f-ch', targetPath: 'mode.distance', expression: 'L2' },
        { featureId: 'f-ch', targetPath: 'mode.angleRad', expression: 'ANG' },
      ],
      evalParams,
    );
    expect(resChDA.kind === 'chamfer' && resChDA.params.mode.kind === 'distanceAngle' && resChDA.params.mode.distance).toBe(12);
    expect(() => getExpectedBindingDimension(chSym, 'mode.angleRad')).toThrow(ParameterError);

    const sh: FeatureNode = {
      id: 'f-sh',
      name: 'Shell 1',
      kind: 'shell',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', facesToRemove: [], thickness: 2, direction: 'inward' },
    };
    expect(
      resolveFeatureWithBindings(sh, [{ featureId: 'f-sh', targetPath: 'thickness', expression: 'L2' }], evalParams),
    ).toMatchObject({ params: { thickness: 12 } });
    expect(() => getExpectedBindingDimension(sh, 'radius')).toThrow(ParameterError);

    const dpOff: FeatureNode = {
      id: 'f-dp',
      name: 'DP 1',
      kind: 'datumPlane',
      visible: true,
      suppressed: false,
      params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY', offset: 0 }, offset: 5 } },
    };
    expect(
      resolveFeatureWithBindings(dpOff, [{ featureId: 'f-dp', targetPath: 'definition.offset', expression: 'L' }], evalParams),
    ).toMatchObject({ params: { definition: { offset: 25 } } });
    expect(getExpectedBindingDimension(dpOff, 'plane.offset')).toBe('length');
    const dpNorm: FeatureNode = {
      ...dpOff,
      params: {
        definition: {
          kind: 'normalToEdgeAtParam',
          sourceFeatureId: 'f-box',
          edge: EDGE_SEL,
          normalizedParam: 0.25,
        },
      },
    };
    expect(
      resolveFeatureWithBindings(dpNorm, [{ featureId: 'f-dp', targetPath: 'definition.normalizedParam', expression: 'F' }], evalParams),
    ).toMatchObject({ params: { definition: { normalizedParam: 0.5 } } });
    expect(() => getExpectedBindingDimension(dpNorm, 'definition.offset')).toThrow(ParameterError);

    const mir: FeatureNode = {
      id: 'f-mir',
      name: 'Mir 1',
      kind: 'mirror',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', plane: { kind: 'origin', plane: 'YZ', offset: 0 } },
    };
    expect(
      resolveFeatureWithBindings(mir, [{ featureId: 'f-mir', targetPath: 'plane.offset', expression: 'L2' }], evalParams),
    ).toMatchObject({ params: { plane: { offset: 12 } } });
    expect(() => getExpectedBindingDimension(mir, 'bad')).toThrow(ParameterError);

    const linPat: FeatureNode = {
      id: 'f-lp',
      name: 'LP 1',
      kind: 'linearPattern',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        mode: 'bodies',
        direction1: [1, 0, 0],
        count1: 2,
        spacing1: 10,
        direction2: [0, 1, 0],
        count2: 2,
        spacing2: 10,
      },
    };
    const resLp = resolveFeatureWithBindings(
      linPat,
      [
        { featureId: 'f-lp', targetPath: 'spacing1', expression: 'L' },
        { featureId: 'f-lp', targetPath: 'count1', expression: 'N' },
        { featureId: 'f-lp', targetPath: 'spacing2', expression: 'L2' },
        { featureId: 'f-lp', targetPath: 'count2', expression: 'N' },
      ],
      evalParams,
    );
    expect(resLp.kind === 'linearPattern' && resLp.params).toMatchObject({
      spacing1: 25,
      count1: 4,
      spacing2: 12,
      count2: 4,
    });
    expect(() =>
      validateFeatureParameterBinding(
        linPat,
        { featureId: 'f-lp', targetPath: 'count1', expression: 'L' },
        evalParams,
      ),
    ).toThrow(ParameterError);
    expect(() => getExpectedBindingDimension(linPat, 'bad')).toThrow(ParameterError);

    const circSpan: FeatureNode = {
      id: 'f-cp',
      name: 'CP 1',
      kind: 'circularPattern',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        mode: 'bodies',
        axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
        count: 3,
        spacing: { kind: 'totalSpan', totalAngleRad: Math.PI },
      },
    };
    const resCpSpan = resolveFeatureWithBindings(
      circSpan,
      [
        { featureId: 'f-cp', targetPath: 'count', expression: 'N' },
        { featureId: 'f-cp', targetPath: 'spacing.totalAngleRad', expression: 'ANG' },
      ],
      evalParams,
    );
    expect(resCpSpan.kind === 'circularPattern' && resCpSpan.params.count).toBe(4);
    const circStep: FeatureNode = {
      ...circSpan,
      params: {
        targetFeatureId: 'f-box',
        mode: 'bodies',
        axis: { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] },
        count: 3,
        spacing: { kind: 'stepAngle', stepAngleRad: 0.5 },
      },
    };
    const resCpStep = resolveFeatureWithBindings(
      circStep,
      [{ featureId: 'f-cp', targetPath: 'spacing.stepAngleRad', expression: 'ANG' }],
      evalParams,
    );
    expect(resCpStep.kind === 'circularPattern' && resCpStep.params.spacing.kind === 'stepAngle').toBe(true);
    expect(() => getExpectedBindingDimension(circSpan, 'spacing.stepAngleRad')).toThrow(ParameterError);

    const swp: FeatureNode = {
      id: 'f-swp',
      name: 'Sweep 1',
      kind: 'sweep',
      visible: true,
      suppressed: false,
      params: {
        profileSketchFeatureId: 'sk-1',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' },
        law: { kind: 'linear', endFactor: 0.8 },
        twistAngleRad: 0.2,
      },
    };
    const resSwp = resolveFeatureWithBindings(
      swp,
      [
        { featureId: 'f-swp', targetPath: 'law.endFactor', expression: 'F' },
        { featureId: 'f-swp', targetPath: 'twistAngleRad', expression: 'ANG' },
      ],
      evalParams,
    );
    expect(resSwp.kind === 'sweep' && resSwp.params.law).toEqual({ kind: 'linear', endFactor: 0.5 });
    expect(() => getExpectedBindingDimension(swp, 'bad')).toThrow(ParameterError);
  });

  it('validates & resolves bindings across M3.4c features (hole, draft, rib, splitBody, scaleBody, moveCopyBody) and rejects non-bindable kinds', () => {
    const holePlane: FeatureNode = {
      id: 'f-h1',
      name: 'Hole 1',
      kind: 'hole',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        holeKind: 'counterbore',
        diameter: 6,
        depth: 15,
        placement: { kind: 'plane2D', plane: { kind: 'origin', plane: 'XY', offset: 0 }, center2D: [1, 2] },
        counterbore: { diameterMm: 10, depthMm: 4 },
        countersink: { diameterMm: 12, angleRad: Math.PI / 2 },
        threadSpec: { mode: 'cosmetic', designation: 'M6', threadDepthMm: 10 },
      },
    };
    const resH1 = resolveFeatureWithBindings(
      holePlane,
      [
        { featureId: 'f-h1', targetPath: 'diameter', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'depth', expression: 'L' },
        { featureId: 'f-h1', targetPath: 'counterbore.diameterMm', expression: 'L' },
        { featureId: 'f-h1', targetPath: 'counterbore.depthMm', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'countersink.diameterMm', expression: 'L' },
        { featureId: 'f-h1', targetPath: 'countersink.angleRad', expression: 'ANG' },
        { featureId: 'f-h1', targetPath: 'threadSpec.threadDepthMm', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'placement.plane.offset', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'placement.center2D.x', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'placement.center2D.1', expression: 'L' },
      ],
      evalParams,
    );
    expect(resH1.kind === 'hole' && resH1.params).toMatchObject({
      diameter: 12,
      depth: 25,
      counterbore: { diameterMm: 25, depthMm: 12 },
      threadSpec: { threadDepthMm: 12 },
      placement: { kind: 'plane2D', plane: { offset: 12 }, center2D: [12, 25] },
    });
    expect(getExpectedBindingDimension(holePlane, 'placement.center2D.0')).toBe('length');
    expect(getExpectedBindingDimension(holePlane, 'placement.center2D.y')).toBe('length');
    expect(() => getExpectedBindingDimension(holePlane, 'placement.center2D.z')).toThrow(ParameterError);

    const hole3D: FeatureNode = {
      ...holePlane,
      params: {
        targetFeatureId: 'f-box',
        holeKind: 'simple',
        diameter: 6,
        depth: 10,
        placement: { kind: 'explicit3D', origin: [0, 0, 0], axis: [0, 0, -1] },
      },
    };
    const resH3 = resolveFeatureWithBindings(
      hole3D,
      [
        { featureId: 'f-h1', targetPath: 'placement.origin.x', expression: 'L2' },
        { featureId: 'f-h1', targetPath: 'placement.origin.y', expression: 'L' },
        { featureId: 'f-h1', targetPath: 'placement.origin.z', expression: 'L2' },
      ],
      evalParams,
    );
    expect(resH3.kind === 'hole' && resH3.params.placement).toMatchObject({
      kind: 'explicit3D',
      origin: [12, 25, 12],
    });
    expect(() => getExpectedBindingDimension(hole3D, 'counterbore.diameterMm')).toThrow(ParameterError);

    const draft: FeatureNode = {
      id: 'f-dr',
      name: 'Draft 1',
      kind: 'draft',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        faces: [FACE_SEL],
        angleRad: 0.05,
        neutralPlane: { kind: 'origin', plane: 'XY', offset: 0 },
      },
    };
    const resDr = resolveFeatureWithBindings(
      draft,
      [
        { featureId: 'f-dr', targetPath: 'angleRad', expression: 'ANG' },
        { featureId: 'f-dr', targetPath: 'neutralPlane.offset', expression: 'L2' },
      ],
      evalParams,
    );
    expect(resDr.kind === 'draft' && resDr.params.neutralPlane).toMatchObject({ offset: 12 });
    const draftExp: FeatureNode = {
      ...draft,
      params: { ...draft.params, neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] } },
    };
    expect(() => getExpectedBindingDimension(draftExp, 'neutralPlane.offset')).toThrow(ParameterError);

    const rib: FeatureNode = {
      id: 'f-rib',
      name: 'Rib 1',
      kind: 'rib',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        sketchFeatureId: 'sk-1',
        thickness: 2,
        depth: 5,
        directionMode: 'normal',
        sideMode: 'both',
      },
    };
    expect(
      resolveFeatureWithBindings(
        rib,
        [
          { featureId: 'f-rib', targetPath: 'thickness', expression: 'L2' },
          { featureId: 'f-rib', targetPath: 'depth', expression: 'L' },
        ],
        evalParams,
      ),
    ).toMatchObject({ params: { thickness: 12, depth: 25 } });
    expect(() => getExpectedBindingDimension(rib, 'bad')).toThrow(ParameterError);

    const split: FeatureNode = {
      id: 'f-sp',
      name: 'Split 1',
      kind: 'splitBody',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'f-box',
        tool: { kind: 'planeRef', plane: { kind: 'origin', plane: 'XY', offset: 0 } },
      },
    };
    expect(
      resolveFeatureWithBindings(split, [{ featureId: 'f-sp', targetPath: 'tool.plane.offset', expression: 'L2' }], evalParams),
    ).toMatchObject({ params: { tool: { kind: 'planeRef', plane: { offset: 12 } } } });
    expect(() => getExpectedBindingDimension(split, 'bad')).toThrow(ParameterError);

    const scale: FeatureNode = {
      id: 'f-sc',
      name: 'Scale 1',
      kind: 'scaleBody',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', factor: 1, anchor: [1, 2, 3] },
    };
    expect(
      resolveFeatureWithBindings(
        scale,
        [
          { featureId: 'f-sc', targetPath: 'factor', expression: 'F' },
          { featureId: 'f-sc', targetPath: 'anchor.x', expression: 'L2' },
          { featureId: 'f-sc', targetPath: 'anchor.y', expression: 'L' },
          { featureId: 'f-sc', targetPath: 'anchor.z', expression: 'L2' },
        ],
        evalParams,
      ),
    ).toMatchObject({ params: { factor: 0.5, anchor: [12, 25, 12] } });
    expect(() => getExpectedBindingDimension(scale, 'bad')).toThrow(ParameterError);

    const mvTrans: FeatureNode = {
      id: 'f-mv',
      name: 'Move 1',
      kind: 'moveCopyBody',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'f-box', copy: false, transform: { kind: 'translation', offsetMm: [0, 0, 0] } },
    };
    expect(
      resolveFeatureWithBindings(
        mvTrans,
        [
          { featureId: 'f-mv', targetPath: 'transform.offsetMm.x', expression: 'L2' },
          { featureId: 'f-mv', targetPath: 'transform.offsetMm.y', expression: 'L' },
          { featureId: 'f-mv', targetPath: 'transform.offsetMm.z', expression: 'L2' },
        ],
        evalParams,
      ),
    ).toMatchObject({ params: { transform: { kind: 'translation', offsetMm: [12, 25, 12] } } });

    const mvRot: FeatureNode = {
      ...mvTrans,
      params: {
        targetFeatureId: 'f-box',
        copy: true,
        transform: { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0, 1], angleRad: 0.1 },
      },
    };
    expect(
      resolveFeatureWithBindings(
        mvRot,
        [
          { featureId: 'f-mv', targetPath: 'transform.angleRad', expression: 'ANG' },
          { featureId: 'f-mv', targetPath: 'transform.axisOrigin.x', expression: 'L2' },
        ],
        evalParams,
      ),
    ).toMatchObject({ params: { transform: { kind: 'rotation', axisOrigin: [12, 0, 0] } } });

    const mvEuler: FeatureNode = {
      ...mvTrans,
      params: { targetFeatureId: 'f-box', copy: false, transform: { kind: 'euler' } },
    };
    const resEuler = resolveFeatureWithBindings(
      mvEuler,
      [
        { featureId: 'f-mv', targetPath: 'transform.translationMm.x', expression: 'L2' },
        { featureId: 'f-mv', targetPath: 'transform.rotationRad.z', expression: 'ANG' },
        { featureId: 'f-mv', targetPath: 'transform.pivotMm.y', expression: 'L' },
      ],
      evalParams,
    );
    expect(resEuler.kind === 'moveCopyBody' && resEuler.params.transform.kind === 'euler').toBe(true);
    expect(() => getExpectedBindingDimension(mvEuler, 'transform.bad')).toThrow(ParameterError);

    const nonBindable: FeatureNode[] = [
      { id: 'b1', name: 'B', kind: 'boolean', visible: true, suppressed: false, params: { operation: 'union', baseFeatureId: 'f-box', toolFeatureIds: ['f-cyl'] } },
      { id: 'da1', name: 'DA', kind: 'datumAxis', visible: true, suppressed: false, params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } } },
      { id: 'lo1', name: 'LO', kind: 'loft', visible: true, suppressed: false, params: { sections: [{ sketchFeatureId: 'sk-1' }, { sketchFeatureId: 'sk-2' }] } },
    ];
    for (const f of nonBindable) {
      expect(() => getExpectedBindingDimension(f, 'x')).toThrow(ParameterError);
    }
  });
});

describe('Wave 11 Q-01 Mutation Hardening — feature-schema.ts normalizers & cloneFeatureNode', () => {
  it('validates all M3.4c normalizers and rejects invalid inputs with RangeError', () => {
    expect(() =>
      normalizeSweepParams({
        profileSketchFeatureId: 'sk-1',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' },
        twistAngleRad: Number.NaN,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSweepParams({
        profileSketchFeatureId: 'sk-1',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' },
        guideContact: 'invalid' as 'none',
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSweepParams({
        profileSketchFeatureId: 'sk-1',
        spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' },
        operation: 'cut',
        targetFeatureIds: [],
      }),
    ).toThrow(RangeError);
    const okSweep = normalizeSweepParams({
      profileSketchFeatureId: 'sk-1',
      profileId: 'prof-0',
      spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1', entityIds: ['l1'] },
      auxSpine: { kind: 'solidEdges', sourceFeatureId: 'f-box', edges: [EDGE_SEL] },
      mode: 'auxiliary',
      up: [0, 0, 1],
      guideContact: 'contactOnBorder',
      curvilinearEquivalence: true,
      twistAngleRad: 0.25,
      transitionMode: 'roundCorner',
      withContact: true,
      withCorrection: true,
      law: { kind: 'sCurve', endFactor: 0.7 },
      operation: 'cut',
      targetFeatureIds: ['f-box'],
    });
    expect(okSweep.guideContact).toBe('contactOnBorder');
    expect(okSweep.twistAngleRad).toBe(0.25);

    const validHole: HoleFeatureParams = {
      targetFeatureId: 'f-box',
      holeKind: 'counterbore',
      diameter: 5,
      depth: 12,
      through: false,
      placement: { kind: 'plane2D', plane: { kind: 'origin', plane: 'XY', offset: 0 }, center2D: [5, 5], flipAxis: true },
      counterbore: { diameterMm: 9, depthMm: 3 },
      countersink: { diameterMm: 10, angleRad: Math.PI / 2 },
      threadSpec: { mode: 'modeled', designation: 'M5', majorDiameterMm: 5, pitchMm: 0.8, threadDepthMm: 8, leftHanded: false, calloutOverride: 'M5x0.8' },
      xcafFaceName: 'Hole_M5',
      notes: 'Blind tap',
    };
    expect(normalizeHoleParams(validHole).xcafFaceName).toBe('Hole_M5');
    expect(normalizeHoleParams({ ...validHole, holeKind: 'simple', through: true, depth: undefined, counterbore: undefined, countersink: undefined, threadSpec: undefined }).through).toBe(true);
    expect(() => normalizeHoleParams({ ...validHole, targetFeatureId: '   ' })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'bad' as 'simple' })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, diameter: 0 })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, depth: 0 })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, through: true, depth: -1 })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, counterbore: undefined })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, counterbore: { diameterMm: 0, depthMm: 2 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, counterbore: { diameterMm: 8, depthMm: 0 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'simple', counterbore: { diameterMm: -1, depthMm: 2 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'simple', counterbore: { diameterMm: 8, depthMm: -1 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'countersink', countersink: undefined })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'countersink', countersink: { diameterMm: 0, angleRad: 1 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'countersink', countersink: { diameterMm: 8, angleRad: Math.PI } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'simple', countersink: { diameterMm: 0, angleRad: 1 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, holeKind: 'simple', countersink: { diameterMm: 8, angleRad: 0 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'bad' as 'cosmetic', designation: 'M5' } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'cosmetic', designation: 'M999' as 'M5' } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'cosmetic', majorDiameterMm: 0, pitchMm: 0.8 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'cosmetic', majorDiameterMm: 5, pitchMm: 0 } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'cosmetic' } })).toThrow(RangeError);
    expect(() => normalizeHoleParams({ ...validHole, threadSpec: { mode: 'cosmetic', designation: 'M5', threadDepthMm: 0 } })).toThrow(RangeError);

    const okDraft = normalizeDraftParams({
      targetFeatureId: 'f-box',
      faces: [FACE_SEL],
      angleRad: 0.05,
      perFaceAnglesRad: [0.06],
      pullDirection: [0, 0, 1],
      neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] },
    });
    expect(okDraft.perFaceAnglesRad).toEqual([0.06]);
    expect(() => normalizeDraftParams({ ...okDraft, targetFeatureId: '' })).toThrow(RangeError);
    expect(() => normalizeDraftParams({ ...okDraft, faces: [] })).toThrow(RangeError);
    expect(() => normalizeDraftParams({ ...okDraft, angleRad: 0 })).toThrow(RangeError);
    expect(() => normalizeDraftParams({ ...okDraft, angleRad: 1.5 })).toThrow(RangeError);
    expect(() => normalizeDraftParams({ ...okDraft, perFaceAnglesRad: [0.05, 0.05] })).toThrow(RangeError);
    expect(() => normalizeDraftParams({ ...okDraft, perFaceAnglesRad: [0] })).toThrow(RangeError);

    const okRib = normalizeRibParams({
      targetFeatureId: 'f-box',
      sketchFeatureId: 'sk-1',
      entityIds: ['l1'],
      thickness: 3,
      depth: 10,
      directionMode: 'parallel',
      sideMode: 'left',
      flipDirection: true,
      fillDirection2D: [1, 0],
      joinType: 'intersection',
    });
    expect(okRib.joinType).toBe('intersection');
    expect(() => normalizeRibParams({ ...okRib, targetFeatureId: '' })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, sketchFeatureId: '' })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, thickness: 0 })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, depth: 0 })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, directionMode: 'bad' as 'normal' })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, sideMode: 'bad' as 'both' })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, fillDirection2D: [0, 0] })).toThrow(RangeError);
    expect(() => normalizeRibParams({ ...okRib, joinType: 'bad' as 'arc' })).toThrow(RangeError);

    expect(
      normalizeSplitBodyParams({
        targetFeatureId: 'f-box',
        tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] },
        keepSides: 'positive',
        keepTools: true,
      }).keepSides,
    ).toBe('positive');
    expect(
      normalizeSplitBodyParams({
        targetFeatureId: 'f-box',
        tool: { kind: 'toolFeatures', toolFeatureIds: ['f-cyl'] },
      }).tool.kind,
    ).toBe('toolFeatures');
    expect(() => normalizeSplitBodyParams({ targetFeatureId: '', tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] } })).toThrow(RangeError);
    expect(() => normalizeSplitBodyParams({ targetFeatureId: 'f-box', tool: { kind: 'toolFeatures', toolFeatureIds: [] } })).toThrow(RangeError);
    expect(() => normalizeSplitBodyParams({ targetFeatureId: 'f-box', tool: { kind: 'toolFeatures', toolFeatureIds: ['  '] } })).toThrow(RangeError);
    expect(() => normalizeSplitBodyParams({ targetFeatureId: 'f-box', tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] }, keepSides: 'bad' as 'both' })).toThrow(RangeError);

    expect(normalizeScaleBodyParams({ targetFeatureId: 'f-box', factor: 1.5, anchor: 'centroid' }).anchor).toBe('centroid');
    expect(normalizeScaleBodyParams({ targetFeatureId: 'f-box', factor: 1.5, anchor: 'origin' }).anchor).toBe('origin');
    expect(normalizeScaleBodyParams({ targetFeatureId: 'f-box', factor: 1.5, anchor: [1, 2, 3] }).anchor).toEqual([1, 2, 3]);
    expect(() => normalizeScaleBodyParams({ targetFeatureId: '', factor: 1 })).toThrow(RangeError);
    expect(() => normalizeScaleBodyParams({ targetFeatureId: 'f-box', factor: 0 })).toThrow(RangeError);

    expect(
      normalizeMoveCopyBodyParams({
        targetFeatureId: 'f-box',
        copy: true,
        transform: { kind: 'matrix3x4', matrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] },
      }).copy,
    ).toBe(true);
    expect(() => normalizeMoveCopyBodyParams({ targetFeatureId: '', copy: false, transform: { kind: 'translation', offsetMm: [1, 0, 0] } })).toThrow(RangeError);
    expect(() => normalizeMoveCopyBodyParams({ targetFeatureId: 'f-box', copy: false, transform: { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0, 1], angleRad: Number.NaN } })).toThrow(RangeError);
    expect(() => normalizeMoveCopyBodyParams({ targetFeatureId: 'f-box', copy: false, transform: { kind: 'matrix3x4', matrix: [1, 0, 0] as unknown as [number, number, number, number, number, number, number, number, number, number, number, number] } })).toThrow(RangeError);
    expect(() => normalizeMoveCopyBodyParams({ targetFeatureId: 'f-box', copy: false, transform: { kind: 'matrix3x4', matrix: [1, 0, 0, 0, 0, Number.NaN, 0, 0, 0, 0, 1, 0] } })).toThrow(RangeError);

    const cloned = cloneFeatureNode({
      id: 'h1',
      name: 'H',
      kind: 'hole',
      visible: true,
      suppressed: false,
      params: validHole,
    });
    expect(cloned).toEqual({
      id: 'h1',
      name: 'H',
      kind: 'hole',
      visible: true,
      suppressed: false,
      params: validHole,
    });
    expect(cloned.params).not.toBe(validHole);
  });
});

describe('Wave 11 Q-01 Mutation Hardening — document-persistence.ts M3.4c, parameters, bindings & configurations', () => {
  it('round-trips and rejects malformed sweep, hole, draft, rib, splitBody, scaleBody, moveCopyBody, parameters, bindings, and configurations', () => {
    const box: FeatureNode = {
      id: 'f-box',
      name: 'Box 1',
      kind: 'box',
      visible: true,
      suppressed: false,
      params: { width: 40, depth: 30, height: 20, origin: [0, 0, 0] },
    };
    const sk = makeSampleSketch();
    const validDoc = makeBaseDoc(
      [
        box,
        sk,
        {
          id: 'f-swp',
          name: 'Sweep 1',
          kind: 'sweep',
          visible: true,
          suppressed: false,
          params: {
            profileSketchFeatureId: 'sk-1',
            spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1', entityIds: ['l1'] },
            auxSpine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1', entityIds: ['l1'] },
            guideContact: 'contact',
            curvilinearEquivalence: false,
            twistAngleRad: 0.1,
            mode: 'auxiliary',
            up: [0, 0, 1],
            transitionMode: 'transformed',
            law: { kind: 'linear', endFactor: 0.9 },
            operation: 'new',
          },
        },
        {
          id: 'f-hole',
          name: 'Hole 1',
          kind: 'hole',
          visible: true,
          suppressed: false,
          params: {
            targetFeatureId: 'f-box',
            holeKind: 'counterbore',
            diameter: 5,
            depth: 10,
            through: false,
            placement: { kind: 'plane2D', plane: { kind: 'origin', plane: 'XY', offset: 0 }, center2D: [10, 10], flipAxis: false },
            counterbore: { diameterMm: 9, depthMm: 3 },
            countersink: { diameterMm: 10, angleRad: Math.PI / 2 },
            threadSpec: { mode: 'cosmetic', designation: 'M5', majorDiameterMm: 5, pitchMm: 0.8, threadDepthMm: 8, leftHanded: false, calloutOverride: 'M5' },
            xcafFaceName: 'H1',
            notes: 'n1',
          },
        },
        {
          id: 'f-draft',
          name: 'Draft 1',
          kind: 'draft',
          visible: true,
          suppressed: false,
          params: {
            targetFeatureId: 'f-box',
            faces: [FACE_SEL],
            angleRad: 0.05,
            perFaceAnglesRad: [0.05],
            pullDirection: [0, 0, 1],
            neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] },
          },
        },
        {
          id: 'f-rib',
          name: 'Rib 1',
          kind: 'rib',
          visible: true,
          suppressed: false,
          params: {
            targetFeatureId: 'f-box',
            sketchFeatureId: 'sk-1',
            entityIds: ['l1'],
            thickness: 2,
            depth: 6,
            directionMode: 'normal',
            sideMode: 'both',
            flipDirection: false,
            fillDirection2D: [0, 1],
            joinType: 'arc',
          },
        },
        {
          id: 'f-split',
          name: 'Split 1',
          kind: 'splitBody',
          visible: true,
          suppressed: false,
          params: {
            targetFeatureId: 'f-box',
            tool: { kind: 'planeRef', plane: { kind: 'origin', plane: 'XY', offset: 10 } },
            keepSides: 'both',
            keepTools: false,
          },
        },
        {
          id: 'f-scale',
          name: 'Scale 1',
          kind: 'scaleBody',
          visible: true,
          suppressed: false,
          params: { targetFeatureId: 'f-box', factor: 1.02, anchor: 'centroid' },
        },
        {
          id: 'f-move',
          name: 'Move 1',
          kind: 'moveCopyBody',
          visible: true,
          suppressed: false,
          params: {
            targetFeatureId: 'f-box',
            copy: true,
            transform: { kind: 'euler', translationMm: [1, 2, 3], rotationRad: [0, 0, 0.1], pivotMm: [0, 0, 0] },
          },
        },
      ],
      {
        parameters: [
          { name: 'W', expression: '40 mm', unit: 'mm', comment: 'width' },
          { name: 'D', expression: '30 mm', unit: 'mm' },
        ],
        parameterBindings: [
          { featureId: 'f-box', targetPath: 'width', expression: 'W' },
          { featureId: 'f-box', targetPath: 'depth', expression: 'D' },
        ],
        configurations: {
          activeConfigurationId: 'cfg-lg',
          rows: [
            { id: 'cfg-sm', name: 'Small', parameterOverrides: { W: '20 mm' }, suppressedFeatureIds: ['f-draft'], description: 'Small size' },
            { id: 'cfg-lg', name: 'Large', parameterOverrides: { W: '60 mm' } },
          ],
        },
      },
    );

    const rawJson = serializeDocument(validDoc);
    const roundTripped = deserializeDocument(rawJson);
    expect(roundTripped.features.length).toBe(9);
    expect(roundTripped.configurations?.activeConfigurationId).toBe('cfg-lg');

    const baseObj = JSON.parse(rawJson).document as Record<string, unknown>;
    const expectSchemaError = (mutator: (doc: Record<string, unknown>) => void) => {
      const cloned = structuredClone(baseObj);
      mutator(cloned);
      expect(() => deserializeDocument(JSON.stringify(makeEnvelope(cloned)))).toThrow(
        DocumentMigrationError,
      );
    };

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['auxSpine'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['auxSpine'] = { kind: 'sketchEntities', sketchFeatureId: 123 }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['auxSpine'] = { kind: 'solidEdges', sourceFeatureId: 123 }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['auxSpine'] = { kind: 'unknown' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['guideContact'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['curvilinearEquivalence'] = 'yes'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['twistAngleRad'] = '0.1'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['mode'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['transitionMode'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['law'] = { kind: 'bad' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[2]!['params']!['operation'] = 'bad'; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['targetFeatureId'] = 1; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['holeKind'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['diameter'] = '5'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['depth'] = '10'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['through'] = 'no'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['placement'] = { kind: 'bad' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['placement'] = { kind: 'plane2D', plane: { kind: 'origin', plane: 'XY', offset: 0 }, center2D: [0, 0], flipAxis: 'yes' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['counterbore'] = { diameterMm: '9', depthMm: 3 }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['countersink'] = { diameterMm: 9, angleRad: '1' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'bad' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 5 }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 'M5', majorDiameterMm: '5' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 'M5', pitchMm: '0.8' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 'M5', threadDepthMm: '8' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 'M5', leftHanded: 'no' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['threadSpec'] = { mode: 'cosmetic', designation: 'M5', calloutOverride: 1 }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['xcafFaceName'] = 1; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[3]!['params']!['notes'] = 1; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[4]!['params']!['faces'] = ['bad']; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[4]!['params']!['angleRad'] = '0.05'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[4]!['params']!['perFaceAnglesRad'] = ['0.05']; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[4]!['params']!['neutralPlane'] = 'bad'; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['thickness'] = '2'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['depth'] = '6'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['directionMode'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['sideMode'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['flipDirection'] = 'no'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[5]!['params']!['joinType'] = 'bad'; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[6]!['params']!['tool'] = { kind: 'bad' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[6]!['params']!['tool'] = { kind: 'toolFeatures', toolFeatureIds: [1] }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[6]!['params']!['keepSides'] = 'bad'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[6]!['params']!['keepTools'] = 'no'; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[7]!['params']!['factor'] = '1.02'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[7]!['params']!['anchor'] = 'bad'; });

    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[8]!['params']!['copy'] = 'yes'; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[8]!['params']!['transform'] = { kind: 'bad' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[8]!['params']!['transform'] = { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0, 1], angleRad: '0.1' }; });
    expectSchemaError((d) => { (d['features'] as Record<string, Record<string, unknown>>[])[8]!['params']!['transform'] = { kind: 'matrix3x4', matrix: [1, 2] }; });

    expectSchemaError((d) => { d['parameters'] = ['not-an-object']; });
    expectSchemaError((d) => { d['parameters'] = [{ name: 1, expression: '10 mm' }]; });
    expectSchemaError((d) => { d['parameters'] = [{ name: 'A', expression: '10 mm', unit: 'parsecs' }]; });
    expectSchemaError((d) => { d['parameters'] = [{ name: 'A', expression: '10 mm', comment: 123 }]; });
    expectSchemaError((d) => { d['parameters'] = [{ name: 'A', expression: 'B' }, { name: 'B', expression: 'A' }]; });

    expectSchemaError((d) => { d['parameterBindings'] = 'bad'; });
    expectSchemaError((d) => { d['parameterBindings'] = ['bad']; });
    expectSchemaError((d) => { d['parameterBindings'] = [{ featureId: 1, targetPath: 'width', expression: 'W' }]; });
    expectSchemaError((d) => { d['parameterBindings'] = [{ featureId: 'missing', targetPath: 'width', expression: 'W' }]; });
    expectSchemaError((d) => {
      d['parameterBindings'] = [
        { featureId: 'f-box', targetPath: 'width', expression: 'W' },
        { featureId: 'f-box', targetPath: 'width', expression: 'W' },
      ];
    });
    expectSchemaError((d) => { d['parameterBindings'] = [{ featureId: 'f-box', targetPath: 'bogus', expression: 'W' }]; });

    expectSchemaError((d) => { d['configurations'] = 'bad'; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: 123, rows: [] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: 'bad' }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: ['bad'] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: [{ id: 1, name: 'x', parameterOverrides: {} }] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: [{ id: 'c1', name: 'x', parameterOverrides: { W: 10 } }] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: [{ id: 'c1', name: 'x', parameterOverrides: {}, suppressedFeatureIds: [1] }] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: null, rows: [{ id: 'c1', name: 'x', parameterOverrides: {}, description: 1 }] }; });
    expectSchemaError((d) => { d['configurations'] = { activeConfigurationId: 'nonexistent', rows: [{ id: 'c1', name: 'x', parameterOverrides: { W: '20 mm' } }] }; });
  });
});

describe('Wave 11 Q-01 Mutation Hardening — feature-schema.ts core normalizers, names, signatures & bboxes', () => {
  it('validates core M1-M3 normalizers (sketch, extrude, revolve, fillet, chamfer, shell, boolean, datums, patterns, loft, sweep)', () => {
    // normalizeSketchParams & clonePlaneRef / cloneSketchEntity
    expect(
      normalizeSketchParams({
        plane: { kind: 'datumPlane', datumFeatureId: 'dp-1', offset: 2 },
        entities: [{ id: 'p1', kind: 'point', x: 1, y: 2, construction: false, fixed: true }],
        constraints: [],
      }).plane,
    ).toEqual({ kind: 'datumPlane', datumFeatureId: 'dp-1', offset: 2 });
    expect(
      normalizeSketchParams({
        plane: { kind: 'planarFace', sourceFeatureId: 'f-box', face: FACE_SEL, offset: 0 },
        entities: [],
        constraints: [],
      }).plane.kind,
    ).toBe('planarFace');
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'origin', plane: 'XY', offset: Number.NaN },
        entities: [],
        constraints: [],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'datumPlane', datumFeatureId: '   ' },
        entities: [],
        constraints: [],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'planarFace', sourceFeatureId: ' ', face: FACE_SEL },
        entities: [],
        constraints: [],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'origin', plane: 'XY' },
        entities: [{ id: 'p1', kind: 'point', x: Number.NaN, y: 0, construction: false }],
        constraints: [],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'origin', plane: 'XY' },
        entities: [{ id: 'c1', kind: 'circle', centerPointId: 'p1', radius: 0, construction: false }],
        constraints: [],
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeSketchParams({
        plane: { kind: 'origin', plane: 'XY' },
        entities: [{ id: 'a1', kind: 'arc', centerPointId: 'p1', startPointId: 'p2', endPointId: 'p2', radius: -1, ccw: true, construction: false }],
        constraints: [],
      }),
    ).toThrow(RangeError);

    // normalizeExtrudeParams (all 6 extents, taper, thinFeature)
    expect(
      normalizeExtrudeParams({
        sketchFeatureId: 'sk-1',
        profileIds: ['p0'],
        operation: 'cut',
        targetFeatureIds: ['f-box'],
        extent: { kind: 'through', direction: 'reverse' },
        taperAngleRad: 0.1,
        thinFeature: { wallThicknessMm: 1.5, side: 'midplane', joinType: 'intersection' },
      }).thinFeature?.joinType,
    ).toBe('intersection');
    expect(
      normalizeExtrudeParams({
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: { kind: 'upToFace', targetFeatureId: 'f-box', face: FACE_SEL, direction: 'normal' },
      }).extent.kind,
    ).toBe('upToFace');
    expect(
      normalizeExtrudeParams({
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: { kind: 'upToNext', direction: 'normal', targetFeatureId: 'f-box' },
      }).extent.kind,
    ).toBe('upToNext');
    expect(
      normalizeExtrudeParams({
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: { kind: 'offsetFromFace', targetFeatureId: 'f-box', face: FACE_SEL, offsetMm: 3, direction: 'normal' },
      }).extent.kind,
    ).toBe('offsetFromFace');
    expect(() => normalizeExtrudeParams({ sketchFeatureId: '', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 0, direction: 'normal' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'symmetric', distance: -1 } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'cut', extent: { kind: 'blind', distance: 5, direction: 'normal' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'through', direction: 'normal' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'upToFace', targetFeatureId: '', face: FACE_SEL } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'upToNext', direction: 'normal', targetFeatureId: '' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'upToNext', direction: 'normal' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: '', face: FACE_SEL, offsetMm: 2 } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 'f-box', face: FACE_SEL, offsetMm: Number.NaN } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, taperAngleRad: 1.5 })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 0, side: 'inward' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 1, side: 'bad' as 'inward' } })).toThrow(RangeError);
    expect(() => normalizeExtrudeParams({ sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 1, side: 'inward', joinType: 'bad' as 'arc' } })).toThrow(RangeError);

    // normalizeRevolveParams
    expect(
      normalizeRevolveParams({
        sketchFeatureId: 'sk-1',
        profileIds: ['p0'],
        axis: { kind: 'sketchLine', entityId: 'l1' },
        angleRad: Math.PI,
        direction: 'positive',
        operation: 'join',
        targetFeatureIds: ['f-box'],
      }).axis.kind,
    ).toBe('sketchLine');
    expect(
      normalizeRevolveParams({
        sketchFeatureId: 'sk-1',
        axis: { kind: 'datumAxis', datumFeatureId: 'da-1' },
        angleRad: Math.PI,
        direction: 'symmetric',
        operation: 'new',
      }).axis.kind,
    ).toBe('datumAxis');
    expect(() => normalizeRevolveParams({ sketchFeatureId: '', axis: { kind: 'sketchLine', entityId: 'l1' }, angleRad: 1, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'sketchLine', entityId: '' }, angleRad: 1, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'datumAxis', datumFeatureId: '' }, angleRad: 1, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 0] }, angleRad: 1, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'sketchLine', entityId: 'l1' }, angleRad: 0, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'sketchLine', entityId: 'l1' }, angleRad: 7, direction: 'positive', operation: 'new' })).toThrow(RangeError);
    expect(() => normalizeRevolveParams({ sketchFeatureId: 'sk-1', axis: { kind: 'sketchLine', entityId: 'l1' }, angleRad: 1, direction: 'positive', operation: 'cut' })).toThrow(RangeError);

    // normalizeFilletParams, normalizeChamferParams, normalizeShellParams, normalizeBooleanParams
    expect(normalizeFilletParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: { start: 0, end: 2 }, perEdgeRadii: [1.5] }).perEdgeRadii).toEqual([1.5]);
    expect(() => normalizeFilletParams({ targetFeatureId: '', edges: [EDGE_SEL], radius: 1 })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [], radius: 1 })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: 0 })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: { start: 0, end: 0 } })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: { start: -1, end: 2 } })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], radius: 1, perEdgeRadii: [1, 2] })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [{ ...EDGE_SEL, edgeIndex: -1 }], radius: 1 })).toThrow(RangeError);
    expect(() => normalizeFilletParams({ targetFeatureId: 'f-box', edges: [{ ...EDGE_SEL, lengthHint: -1 }], radius: 1 })).toThrow(RangeError);

    expect(normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'twoDistance', distance1: 1, distance2: 2, referenceFace: FACE_SEL } }).mode.kind).toBe('twoDistance');
    expect(normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'distanceAngle', distance: 1, angleRad: 0.5, referenceFace: FACE_SEL } }).mode.kind).toBe('distanceAngle');
    expect(() => normalizeChamferParams({ targetFeatureId: '', edges: [EDGE_SEL], mode: { kind: 'symmetric', distance: 1 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [], mode: { kind: 'symmetric', distance: 1 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'symmetric', distance: 0 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'twoDistance', distance1: 0, distance2: 2 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'twoDistance', distance1: 1, distance2: 0 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'distanceAngle', distance: 0, angleRad: 0.5 } })).toThrow(RangeError);
    expect(() => normalizeChamferParams({ targetFeatureId: 'f-box', edges: [EDGE_SEL], mode: { kind: 'distanceAngle', distance: 1, angleRad: Math.PI / 2 } })).toThrow(RangeError);

    expect(normalizeShellParams({ targetFeatureId: 'f-box', facesToRemove: [FACE_SEL], thickness: 2, direction: 'inward', joinType: 'arc' }).joinType).toBe('arc');
    expect(() => normalizeShellParams({ targetFeatureId: '', facesToRemove: [], thickness: 2, direction: 'inward' })).toThrow(RangeError);
    expect(() => normalizeShellParams({ targetFeatureId: 'f-box', facesToRemove: [], thickness: 0, direction: 'inward' })).toThrow(RangeError);
    expect(() => normalizeShellParams({ targetFeatureId: 'f-box', facesToRemove: [{ ...FACE_SEL, areaHint: -1 }], thickness: 2, direction: 'inward' })).toThrow(RangeError);

    expect(normalizeBooleanParams({ operation: 'subtract', baseFeatureId: 'f-box', toolFeatureIds: ['f-cyl'], keepTools: true }).keepTools).toBe(true);
    expect(() => normalizeBooleanParams({ operation: 'union', baseFeatureId: '', toolFeatureIds: ['f-cyl'] })).toThrow(RangeError);
    expect(() => normalizeBooleanParams({ operation: 'union', baseFeatureId: 'f-box', toolFeatureIds: [] })).toThrow(RangeError);
    expect(() => normalizeBooleanParams({ operation: 'union', baseFeatureId: 'f-box', toolFeatureIds: ['  '] })).toThrow(RangeError);

    // Datums, Mirror, Linear/Circular Patterns, Loft, Sweep
    expect(normalizeDatumPlaneParams({ definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 5, flipNormal: true } }).definition.kind).toBe('offsetFromPlane');
    expect(normalizeDatumPlaneParams({ definition: { kind: 'throughThreePoints', p1: [0, 0, 0], p2: [1, 0, 0], p3: [0, 1, 0] } }).definition.kind).toBe('throughThreePoints');
    expect(normalizeDatumPlaneParams({ definition: { kind: 'midPlane', planeA: { kind: 'origin', plane: 'XY' }, planeB: { kind: 'origin', plane: 'XY', offset: 10 } } }).definition.kind).toBe('midPlane');
    expect(() => normalizeDatumPlaneParams({ definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: Number.NaN } })).toThrow(RangeError);
    expect(() => normalizeDatumPlaneParams({ definition: { kind: 'normalToEdgeAtParam', sourceFeatureId: '', edge: EDGE_SEL, normalizedParam: 0.5 } })).toThrow(RangeError);
    expect(() => normalizeDatumPlaneParams({ definition: { kind: 'normalToEdgeAtParam', sourceFeatureId: 'f-box', edge: EDGE_SEL, normalizedParam: -0.1 } })).toThrow(RangeError);
    expect(() => normalizeDatumPlaneParams({ definition: { kind: 'normalToEdgeAtParam', sourceFeatureId: 'f-box', edge: EDGE_SEL, normalizedParam: 1.1 } })).toThrow(RangeError);

    expect(normalizeDatumAxisParams({ definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } }).definition.kind).toBe('twoPoints');
    expect(normalizeDatumAxisParams({ definition: { kind: 'cylinderFaceAxis', sourceFeatureId: 'f-cyl', face: FACE_SEL } }).definition.kind).toBe('cylinderFaceAxis');
    expect(normalizeDatumAxisParams({ definition: { kind: 'planeIntersection', planeA: { kind: 'origin', plane: 'XY' }, planeB: { kind: 'origin', plane: 'XZ' } } }).definition.kind).toBe('planeIntersection');
    expect(() => normalizeDatumAxisParams({ definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 0] } })).toThrow(RangeError);
    expect(() => normalizeDatumAxisParams({ definition: { kind: 'cylinderFaceAxis', sourceFeatureId: '', face: FACE_SEL } })).toThrow(RangeError);

    expect(normalizeMirrorParams({ targetFeatureId: 'f-box', plane: { kind: 'origin', plane: 'YZ' }, keepOriginal: true, operation: 'join' }).keepOriginal).toBe(true);
    expect(() => normalizeMirrorParams({ targetFeatureId: '', plane: { kind: 'origin', plane: 'YZ' } })).toThrow(RangeError);

    expect(normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2, direction2: [0, 1, 0], spacing2: 5, count2: 1, includeSeed: true }).includeSeed).toBe(true);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: '', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [0, 0, 0], spacing1: 10, count1: 2 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 0, count1: 2 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 0 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 1, count2: 1 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 201 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2, count2: 0 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2, count2: 2 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2, count2: 2, direction2: [0, 1, 0], spacing2: 0 })).toThrow(RangeError);
    expect(() => normalizeLinearPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2, count2: 1, spacing2: 0 })).toThrow(RangeError);

    expect(normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 4, spacing: { kind: 'equalFullCircle' }, includeSeed: false }).includeSeed).toBe(false);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: '', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 4, spacing: { kind: 'equalFullCircle' } })).toThrow(RangeError);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: '' }, count: 4, spacing: { kind: 'equalFullCircle' } })).toThrow(RangeError);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 1, spacing: { kind: 'equalFullCircle' } })).toThrow(RangeError);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 201, spacing: { kind: 'equalFullCircle' } })).toThrow(RangeError);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 4, spacing: { kind: 'totalSpan', totalAngleRad: 0 } })).toThrow(RangeError);
    expect(() => normalizeCircularPatternParams({ targetFeatureId: 'f-box', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da-1' }, count: 4, spacing: { kind: 'stepAngle', stepAngleRad: 0 } })).toThrow(RangeError);

    expect(
      normalizeLoftParams({
        sections: [{ sketchFeatureId: 'sk-1', profileId: 'p0' }],
        startVertex: [0, 0, 0],
        endVertex: [0, 0, 20],
        isSolid: true,
        ruled: true,
        operation: 'join',
        targetFeatureIds: ['f-box'],
      }).ruled,
    ).toBe(true);
    expect(() => normalizeLoftParams({ sections: [{ sketchFeatureId: 'sk-1' }] })).toThrow(RangeError);
    expect(() => normalizeLoftParams({ sections: [], startVertex: [0, 0, 0] })).toThrow(RangeError);
    expect(() => normalizeLoftParams({ sections: [{ sketchFeatureId: '' }, { sketchFeatureId: 'sk-2' }] })).toThrow(RangeError);
    expect(() => normalizeLoftParams({ sections: [{ sketchFeatureId: 'sk-1' }, { sketchFeatureId: 'sk-2' }], operation: 'cut' })).toThrow(RangeError);

    expect(() => normalizeSweepParams({ profileSketchFeatureId: '', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' } })).toThrow(RangeError);
    expect(() => normalizeSweepParams({ profileSketchFeatureId: 'sk-1', spine: { kind: 'sketchEntities', sketchFeatureId: '' } })).toThrow(RangeError);
    expect(() => normalizeSweepParams({ profileSketchFeatureId: 'sk-1', spine: { kind: 'solidEdges', sourceFeatureId: '', edges: [EDGE_SEL] } })).toThrow(RangeError);
    expect(() => normalizeSweepParams({ profileSketchFeatureId: 'sk-1', spine: { kind: 'solidEdges', sourceFeatureId: 'f-box', edges: [] } })).toThrow(RangeError);
    expect(() => normalizeSweepParams({ profileSketchFeatureId: 'sk-1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' }, law: { kind: 'linear', endFactor: 0 } })).toThrow(RangeError);
    expect(normalizeSweepParams({ profileSketchFeatureId: 'sk-1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' }, law: { kind: 'none' } }).law).toEqual({ kind: 'none' });
  });

  it('verifies defaultFeatureName, getFeatureSignature, cloneDocumentState, cloneBoundingBox & mergeBoundingBoxes across all 23 FeatureKinds', () => {
    const expectedNames: ReadonlyArray<readonly [FeatureKind, string]> = [
      ['box', 'Box 3'],
      ['cylinder', 'Cylinder 3'],
      ['sphere', 'Sphere 3'],
      ['sketch', 'Sketch 3'],
      ['extrude', 'Extrude 3'],
      ['revolve', 'Revolve 3'],
      ['fillet', 'Fillet 3'],
      ['chamfer', 'Chamfer 3'],
      ['shell', 'Shell 3'],
      ['boolean', 'Boolean 3'],
      ['datumPlane', 'Datum Plane 3'],
      ['datumAxis', 'Datum Axis 3'],
      ['mirror', 'Mirror 3'],
      ['linearPattern', 'Linear Pattern 3'],
      ['circularPattern', 'Circular Pattern 3'],
      ['loft', 'Loft 3'],
      ['sweep', 'Sweep 3'],
      ['hole', 'Hole 3'],
      ['draft', 'Draft 3'],
      ['rib', 'Rib 3'],
      ['splitBody', 'Split Body 3'],
      ['scaleBody', 'Scale Body 3'],
      ['moveCopyBody', 'Move/Copy Body 3'],
    ];
    for (const [kind, label] of expectedNames) {
      expect(defaultFeatureName(kind, 3)).toBe(label);
    }

    const allNodes: FeatureNode[] = [
      { id: 'f1', name: 'B', kind: 'box', visible: true, suppressed: false, params: { width: 10, depth: 20, height: 30, origin: [1, 2, 3] } },
      { id: 'f2', name: 'C', kind: 'cylinder', visible: true, suppressed: false, params: { radius: 5, height: 15, origin: [1, 2, 3] } },
      { id: 'f3', name: 'S', kind: 'sphere', visible: true, suppressed: false, params: { radius: 7, origin: [1, 2, 3] } },
      makeSampleSketch(),
      { id: 'f5', name: 'E', kind: 'extrude', visible: true, suppressed: false, params: { sketchFeatureId: 'sk-1', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' } } },
      { id: 'f6', name: 'R', kind: 'revolve', visible: true, suppressed: false, params: { sketchFeatureId: 'sk-1', operation: 'new', axis: { kind: 'sketchLine', entityId: 'l1' }, angleRad: 1, direction: 'positive' } },
      { id: 'f7', name: 'Fi', kind: 'fillet', visible: true, suppressed: false, params: { targetFeatureId: 'f1', edges: [EDGE_SEL], radius: 1 } },
      { id: 'f8', name: 'Ch', kind: 'chamfer', visible: true, suppressed: false, params: { targetFeatureId: 'f1', edges: [EDGE_SEL], mode: { kind: 'symmetric', distance: 1 } } },
      { id: 'f9', name: 'Sh', kind: 'shell', visible: true, suppressed: false, params: { targetFeatureId: 'f1', facesToRemove: [], thickness: 1, direction: 'inward' } },
      { id: 'f10', name: 'Bo', kind: 'boolean', visible: true, suppressed: false, params: { operation: 'union', baseFeatureId: 'f1', toolFeatureIds: ['f2'] } },
      { id: 'f11', name: 'DP', kind: 'datumPlane', visible: true, suppressed: false, params: { definition: { kind: 'offsetFromPlane', basePlane: { kind: 'origin', plane: 'XY' }, offset: 5 } } },
      { id: 'f12', name: 'DA', kind: 'datumAxis', visible: true, suppressed: false, params: { definition: { kind: 'twoPoints', start: [0, 0, 0], end: [0, 0, 10] } } },
      { id: 'f13', name: 'Mi', kind: 'mirror', visible: true, suppressed: false, params: { targetFeatureId: 'f1', plane: { kind: 'origin', plane: 'YZ' } } },
      { id: 'f14', name: 'LP', kind: 'linearPattern', visible: true, suppressed: false, params: { targetFeatureId: 'f1', mode: 'bodies', direction1: [1, 0, 0], spacing1: 10, count1: 2 } },
      { id: 'f15', name: 'CP', kind: 'circularPattern', visible: true, suppressed: false, params: { targetFeatureId: 'f1', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'f12' }, count: 3, spacing: { kind: 'equalFullCircle' } } },
      { id: 'f16', name: 'Lo', kind: 'loft', visible: true, suppressed: false, params: { sections: [{ sketchFeatureId: 'sk-1' }, { sketchFeatureId: 'sk-1' }] } },
      { id: 'f17', name: 'Sw', kind: 'sweep', visible: true, suppressed: false, params: { profileSketchFeatureId: 'sk-1', spine: { kind: 'sketchEntities', sketchFeatureId: 'sk-1' } } },
      { id: 'f18', name: 'Ho', kind: 'hole', visible: true, suppressed: false, params: { targetFeatureId: 'f1', holeKind: 'simple', diameter: 4, depth: 8, placement: { kind: 'explicit3D', origin: [0, 0, 0], axis: [0, 0, 1] } } },
      { id: 'f19', name: 'Dr', kind: 'draft', visible: true, suppressed: false, params: { targetFeatureId: 'f1', faces: [FACE_SEL], angleRad: 0.05, neutralPlane: { kind: 'origin', plane: 'XY' } } },
      { id: 'f20', name: 'Ri', kind: 'rib', visible: true, suppressed: false, params: { targetFeatureId: 'f1', sketchFeatureId: 'sk-1', thickness: 2, directionMode: 'normal', sideMode: 'both' } },
      { id: 'f21', name: 'Sp', kind: 'splitBody', visible: true, suppressed: false, params: { targetFeatureId: 'f1', tool: { kind: 'planeRef', plane: { kind: 'origin', plane: 'XY' } } } },
      { id: 'f22', name: 'Sc', kind: 'scaleBody', visible: true, suppressed: false, params: { targetFeatureId: 'f1', factor: 1.5 } },
      { id: 'f23', name: 'Mv', kind: 'moveCopyBody', visible: true, suppressed: false, params: { targetFeatureId: 'f1', copy: false, transform: { kind: 'translation', offsetMm: [1, 2, 3] } } },
    ];
    for (const node of allNodes) {
      const sigActive = getFeatureSignature(node);
      const sigSup = getFeatureSignature({ ...node, suppressed: true });
      expect(sigActive.startsWith(`${node.kind}:`)).toBe(true);
      expect(sigSup).toBe(`${sigActive}|sup:1`);
    }
    expect(getFeatureSignature(allNodes[0]!)).toBe('box:10:20:30:1:2:3');
    expect(getFeatureSignature(allNodes[1]!)).toBe('cylinder:5:15:1:2:3');
    expect(getFeatureSignature(allNodes[2]!)).toBe('sphere:7:1:2:3');

    const fullDoc = makeBaseDoc(allNodes, {
      parameters: [{ name: 'P', expression: '10 mm', unit: 'mm' }],
      parameterBindings: [{ featureId: 'f1', targetPath: 'width', expression: 'P' }],
    });
    const clonedDoc = cloneDocumentState(fullDoc);
    expect(clonedDoc).toEqual(fullDoc);
    expect(clonedDoc.features).not.toBe(fullDoc.features);

    const b1 = { min: [0, 5, -2] as const, max: [10, 15, 8] as const };
    const b2 = { min: [-3, 2, 1] as const, max: [6, 20, 12] as const };
    const b3 = { min: [1, 6, -5] as const, max: [14, 10, 3] as const };
    expect(cloneBoundingBox(b1)).toEqual(b1);
    expect(cloneBoundingBox(b1)).not.toBe(b1);
    expect(mergeBoundingBoxes([])).toBeNull();
    expect(mergeBoundingBoxes([b1])).toEqual(b1);
    expect(mergeBoundingBoxes([b1, b2, b3])).toEqual({
      min: [-3, 2, -5],
      max: [14, 20, 12],
    });
  });

  it('hardens document-persistence validation branches for extrude extents, splitBody, scaleBody, mold_compensation, and moveCopyBody (Wave 15 Q-01)', () => {
    const parseDoc = (features: readonly Record<string, unknown>[]) =>
      deserializeDocument(
        JSON.stringify(
          makeEnvelope({
            schemaVersion: CURRENT_DOCUMENT_SCHEMA_VERSION,
            name: 'PersistHardeningW15',
            precisionProfile: 'machining',
            features,
            rollbackFeatureId: null,
            nextFeatureSequence: features.length + 1,
            nextKindSequence: {
              box: 1,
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
              mold_compensation: 1,
            },
          }),
        ),
      );

    const makeNode = (id: string, kind: string, params: Record<string, unknown>) => ({
      id,
      name: id,
      kind,
      visible: true,
      suppressed: false,
      params,
    });

    const expectReject = (feature: Record<string, unknown>, pattern: RegExp) => {
      expect(() => parseDoc([feature])).toThrow(pattern);
    };

    // Valid round-trips for extrude extents (upToFace, upToNext, offsetFromFace, thinFeature, taperAngleRad)
    const validExtrudes = [
      makeNode('e-utf', 'extrude', {
        sketchFeatureId: 'sk-1',
        operation: 'new',
        extent: { kind: 'upToFace', targetFeatureId: 'b-1', face: FACE_SEL, direction: 'normal' },
        taperAngleRad: 0.05,
        thinFeature: { wallThicknessMm: 2, side: 'outward', joinType: 'arc' },
        profileIds: ['p1'],
        targetFeatureIds: ['b-1'],
      }),
      makeNode('e-utn', 'extrude', {
        sketchFeatureId: 'sk-1',
        operation: 'cut',
        extent: { kind: 'upToNext', direction: 'reverse', targetFeatureId: 'b-1' },
        targetFeatureIds: ['b-1'],
      }),
      makeNode('e-off', 'extrude', {
        sketchFeatureId: 'sk-1',
        operation: 'join',
        extent: { kind: 'offsetFromFace', targetFeatureId: 'b-1', face: FACE_SEL, offsetMm: 3, direction: 'normal' },
        thinFeature: { wallThicknessMm: 1.5, side: 'midplane', joinType: 'intersection' },
        targetFeatureIds: ['b-1'],
      }),
    ];
    expect(parseDoc(validExtrudes).features).toHaveLength(3);

    // Invalid extrude branches
    expectReject(
      makeNode('e1', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToFace', targetFeatureId: 123, face: FACE_SEL } }),
      /upToFace extent requires targetFeatureId and face/,
    );
    expectReject(
      makeNode('e2', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToFace', targetFeatureId: 'b', face: null } }),
      /upToFace extent requires targetFeatureId and face/,
    );
    expectReject(
      makeNode('e3', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToFace', targetFeatureId: 'b', face: FACE_SEL, direction: 'both' } }),
      /upToFace extent has invalid direction/,
    );
    expectReject(
      makeNode('e4', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToFace', targetFeatureId: 'b', face: FACE_SEL, direction: 42 } }),
      /upToFace extent has invalid direction/,
    );
    expectReject(
      makeNode('e5', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToNext', direction: 'bad' } }),
      /upToNext extent has invalid direction/,
    );
    expectReject(
      makeNode('e6', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToNext', direction: 9 } }),
      /upToNext extent has invalid direction/,
    );
    expectReject(
      makeNode('e7', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'upToNext', direction: 'normal', targetFeatureId: 99 } }),
      /upToNext targetFeatureId must be a string/,
    );
    expectReject(
      makeNode('e8', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 1, face: FACE_SEL, offsetMm: 2 } }),
      /offsetFromFace extent requires/,
    );
    expectReject(
      makeNode('e9', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 'b', face: 'bad', offsetMm: 2 } }),
      /offsetFromFace extent requires/,
    );
    expectReject(
      makeNode('e10', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 'b', face: FACE_SEL, offsetMm: '2' } }),
      /offsetFromFace extent requires/,
    );
    expectReject(
      makeNode('e11', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 'b', face: FACE_SEL, offsetMm: 2, direction: 'bad' } }),
      /offsetFromFace extent has invalid direction/,
    );
    expectReject(
      makeNode('e12', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'offsetFromFace', targetFeatureId: 'b', face: FACE_SEL, offsetMm: 2, direction: 5 } }),
      /offsetFromFace extent has invalid direction/,
    );
    expectReject(
      makeNode('e13', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, taperAngleRad: 'bad' }),
      /taperAngleRad must be a number/,
    );
    expectReject(
      makeNode('e14', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: 'bad' }),
      /invalid thinFeature specification/,
    );
    expectReject(
      makeNode('e15', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: '2', side: 'inward' } }),
      /invalid thinFeature specification/,
    );
    expectReject(
      makeNode('e16', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 2, side: 'bad' } }),
      /invalid thinFeature specification/,
    );
    expectReject(
      makeNode('e17', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 2, side: 'inward', joinType: 'bad' } }),
      /thinFeature has invalid joinType/,
    );
    expectReject(
      makeNode('e18', 'extrude', { sketchFeatureId: 'sk', operation: 'new', extent: { kind: 'blind', distance: 5, direction: 'normal' }, thinFeature: { wallThicknessMm: 2, side: 'inward', joinType: 7 } }),
      /thinFeature has invalid joinType/,
    );

    // splitBody valid & invalid branches
    const validSplits = [
      makeNode('sp1', 'splitBody', { targetFeatureId: 'b-1', tool: { kind: 'planeRef', plane: { kind: 'origin', plane: 'XY' } }, keepSides: 'both', keepTools: false }),
      makeNode('sp2', 'splitBody', { targetFeatureId: 'b-1', tool: { kind: 'plane', origin: [0, 0, 5], normal: [0, 0, 1] }, keepSides: 'positive', keepTools: true }),
      makeNode('sp3', 'splitBody', { targetFeatureId: 'b-1', tool: { kind: 'toolFeatures', toolFeatureIds: ['b-2'] }, keepSides: 'negative' }),
    ];
    expect(parseDoc(validSplits).features).toHaveLength(3);
    expectReject(makeNode('sp-e1', 'splitBody', { targetFeatureId: 1, tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] } }), /requires string targetFeatureId/);
    expectReject(makeNode('sp-e2', 'splitBody', { targetFeatureId: 'b', tool: null }), /requires a tool object/);
    expectReject(makeNode('sp-e3', 'splitBody', { targetFeatureId: 'b', tool: { kind: 42 } }), /requires a tool object/);
    expectReject(makeNode('sp-e4', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'plane', origin: [0, 0], normal: [0, 0, 1] } }), /tool\.origin/);
    expectReject(makeNode('sp-e5', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'plane', origin: [0, 0, 0], normal: 'bad' } }), /tool\.normal/);
    expectReject(makeNode('sp-e6', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'toolFeatures', toolFeatureIds: 'bad' } }), /toolFeatures requires string\[\]/);
    expectReject(makeNode('sp-e7', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'toolFeatures', toolFeatureIds: [123] } }), /toolFeatures requires string\[\]/);
    expectReject(makeNode('sp-e8', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'unknownTool' } }), /invalid tool kind/);
    expectReject(makeNode('sp-e9', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] }, keepSides: 'bad' }), /invalid keepSides/);
    expectReject(makeNode('sp-e10', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] }, keepSides: 5 }), /invalid keepSides/);
    expectReject(makeNode('sp-e11', 'splitBody', { targetFeatureId: 'b', tool: { kind: 'plane', origin: [0, 0, 0], normal: [0, 0, 1] }, keepTools: 'yes' }), /keepTools must be a boolean/);

    // scaleBody valid & invalid branches
    const validScales = [
      makeNode('sc1', 'scaleBody', { targetFeatureId: 'b-1', factor: 1.05, anchor: 'centroid' }),
      makeNode('sc2', 'scaleBody', { targetFeatureId: 'b-1', factor: 0.95, anchor: 'origin' }),
      makeNode('sc3', 'scaleBody', { targetFeatureId: 'b-1', factor: 1.1, anchor: [1, 2, 3] }),
    ];
    expect(parseDoc(validScales).features).toHaveLength(3);
    expectReject(makeNode('sc-e1', 'scaleBody', { targetFeatureId: 9, factor: 1.1 }), /requires string targetFeatureId/);
    expectReject(makeNode('sc-e2', 'scaleBody', { targetFeatureId: 'b', factor: '1.1' }), /requires numeric factor/);
    expectReject(makeNode('sc-e3', 'scaleBody', { targetFeatureId: 'b', factor: 1.1, anchor: 'bad' }), /anchor/);
    expectReject(makeNode('sc-e4', 'scaleBody', { targetFeatureId: 'b', factor: 1.1, anchor: [1, 2] }), /anchor/);

    // mold_compensation valid & invalid branches
    const baseMold = {
      targetFeatureId: 'b-1',
      materialId: 'c83600-bronze',
      role: 'mold-cavity',
      stageIds: ['wax', 'metal'],
      enabled: true,
      scaleMode: 'auto-material',
      resolvedScale: [1.02, 1.02, 1.02],
      customScale: [1.01, 1.01, 1.01],
      anchor: 'centroid',
      keepNominalBody: false,
    };
    expect(
      parseDoc([
        makeNode('mc1', 'mold_compensation', baseMold),
        makeNode('mc2', 'mold_compensation', { ...baseMold, role: 'positive-pattern', scaleMode: 'custom-isotropic', anchor: 'origin' }),
        makeNode('mc3', 'mold_compensation', { ...baseMold, role: 'direct-part', scaleMode: 'custom-anisotropic', stageIds: undefined, customScale: undefined }),
      ]).features,
    ).toHaveLength(3);
    expectReject(makeNode('mc-e1', 'mold_compensation', { ...baseMold, targetFeatureId: 1 }), /requires string targetFeatureId/);
    expectReject(makeNode('mc-e2', 'mold_compensation', { ...baseMold, materialId: 1 }), /requires string materialId/);
    expectReject(makeNode('mc-e3', 'mold_compensation', { ...baseMold, role: 'bad-role' }), /invalid role/);
    expectReject(makeNode('mc-e4', 'mold_compensation', { ...baseMold, stageIds: 'not-array' }), /stageIds must be a string array/);
    expectReject(makeNode('mc-e5', 'mold_compensation', { ...baseMold, stageIds: [123] }), /stageIds must be a string array/);
    expectReject(makeNode('mc-e6', 'mold_compensation', { ...baseMold, enabled: 'true' }), /requires boolean enabled/);
    expectReject(makeNode('mc-e7', 'mold_compensation', { ...baseMold, scaleMode: 'bad-mode' }), /invalid scaleMode/);
    expectReject(makeNode('mc-e8', 'mold_compensation', { ...baseMold, resolvedScale: [1, 2] }), /resolvedScale/);
    expectReject(makeNode('mc-e9', 'mold_compensation', { ...baseMold, customScale: [1, 2] }), /customScale/);
    expectReject(makeNode('mc-e10', 'mold_compensation', { ...baseMold, anchor: 'bad-anchor' }), /invalid anchor/);
    expectReject(makeNode('mc-e11', 'mold_compensation', { ...baseMold, keepNominalBody: 1 }), /requires boolean keepNominalBody/);

    // moveCopyBody valid & invalid branches
    const validMoves = [
      makeNode('mv1', 'moveCopyBody', { targetFeatureId: 'b-1', copy: false, transform: { kind: 'translation', offsetMm: [1, 2, 3] } }),
      makeNode('mv2', 'moveCopyBody', { targetFeatureId: 'b-1', copy: true, transform: { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0, 1], angleRad: 0.5 } }),
      makeNode('mv3', 'moveCopyBody', { targetFeatureId: 'b-1', copy: false, transform: { kind: 'euler', translationMm: [1, 0, 0], rotationRad: [0, 0, 0.2], pivotMm: [5, 5, 0] } }),
      makeNode('mv4', 'moveCopyBody', { targetFeatureId: 'b-1', copy: false, transform: { kind: 'matrix3x4', matrix: [1, 0, 0, 10, 0, 1, 0, 0, 0, 0, 1, 0] } }),
    ];
    expect(parseDoc(validMoves).features).toHaveLength(4);
    expectReject(makeNode('mv-e1', 'moveCopyBody', { targetFeatureId: 1, copy: false, transform: { kind: 'translation', offsetMm: [1, 0, 0] } }), /requires string targetFeatureId/);
    expectReject(makeNode('mv-e2', 'moveCopyBody', { targetFeatureId: 'b', copy: 'no', transform: { kind: 'translation', offsetMm: [1, 0, 0] } }), /requires boolean copy flag/);
    expectReject(makeNode('mv-e3', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: null }), /requires a transform object/);
    expectReject(makeNode('mv-e4', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 5 } }), /requires a transform object/);
    expectReject(makeNode('mv-e5', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'translation', offsetMm: [1, 2] } }), /transform\.offsetMm/);
    expectReject(makeNode('mv-e6', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'rotation', axisOrigin: [0, 0], axisDirection: [0, 0, 1], angleRad: 1 } }), /transform\.axisOrigin/);
    expectReject(makeNode('mv-e7', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0], angleRad: 1 } }), /transform\.axisDirection/);
    expectReject(makeNode('mv-e8', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'rotation', axisOrigin: [0, 0, 0], axisDirection: [0, 0, 1], angleRad: '1' } }), /rotation requires numeric angleRad/);
    expectReject(makeNode('mv-e9', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'euler', translationMm: [1] } }), /transform\.translationMm/);
    expectReject(makeNode('mv-e10', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'euler', rotationRad: [1] } }), /transform\.rotationRad/);
    expectReject(makeNode('mv-e11', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'euler', pivotMm: [1] } }), /transform\.pivotMm/);
    expectReject(makeNode('mv-e12', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'matrix3x4', matrix: [1, 0, 0] } }), /matrix3x4 requires 12/);
    expectReject(makeNode('mv-e13', 'moveCopyBody', { targetFeatureId: 'b', copy: false, transform: { kind: 'badTransform' } }), /invalid transform kind/);
  });

  it('hardens timeline-reorder dependency edges and linear-algebra zero-matrix SVD path (Wave 15 Q-01)', () => {
    const box: FeatureNode = { id: 'b1', name: 'Box 1', kind: 'box', visible: true, suppressed: false, params: { width: 10, depth: 10, height: 10, origin: [0, 0, 0] } };
    const sk: FeatureNode = { ...makeSampleSketch(), id: 'sk1' };
    const extUpToNextWithTarget: FeatureNode = {
      id: 'e1',
      name: 'Extrude 1',
      kind: 'extrude',
      visible: true,
      suppressed: false,
      params: { sketchFeatureId: 'sk1', operation: 'cut', extent: { kind: 'upToNext', direction: 'normal', targetFeatureId: 'b1' }, targetFeatureIds: ['b1', 'b1', 'unknown-id'] },
    };
    const extUpToNextNoTarget: FeatureNode = {
      id: 'e2',
      name: 'Extrude 2',
      kind: 'extrude',
      visible: true,
      suppressed: false,
      params: { sketchFeatureId: 'sk1', operation: 'new', extent: { kind: 'upToNext', direction: 'normal' } },
    };
    const cpDatum: FeatureNode = {
      id: 'cp1',
      name: 'CP 1',
      kind: 'circularPattern',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'b1', mode: 'bodies', axis: { kind: 'datumAxis', datumFeatureId: 'da1' }, count: 3, spacing: { kind: 'equalFullCircle' } },
    };
    const draftExplicit: FeatureNode = {
      id: 'dr1',
      name: 'Draft 1',
      kind: 'draft',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'b1', faces: [FACE_SEL], angleRad: 0.05, neutralPlane: { kind: 'explicit', origin: [0, 0, 0], normal: [0, 0, 1] } },
    };
    const splitPlane: FeatureNode = {
      id: 'sp1',
      name: 'Split 1',
      kind: 'splitBody',
      visible: true,
      suppressed: false,
      params: { targetFeatureId: 'b1', tool: { kind: 'plane', origin: [0, 0, 5], normal: [0, 0, 1] } },
    };
    const mold: FeatureNode = {
      id: 'mc1',
      name: 'Mold 1',
      kind: 'mold_compensation',
      visible: true,
      suppressed: false,
      params: {
        targetFeatureId: 'e1',
        materialId: 'c83600',
        role: 'mold-cavity',
        enabled: true,
        scaleMode: 'auto-material',
        resolvedScale: [1.02, 1.02, 1.02],
        anchor: 'centroid',
        keepNominalBody: false,
      },
    };
    const boolDiamond: FeatureNode = {
      id: 'bo1',
      name: 'Bool 1',
      kind: 'boolean',
      visible: true,
      suppressed: false,
      params: { operation: 'union', baseFeatureId: 'e1', toolFeatureIds: ['mc1', 'b1'] },
    };

    expect(getDirectFeatureDependencies(extUpToNextWithTarget)).toEqual(['sk1', 'b1', 'b1', 'b1', 'unknown-id']);
    expect(getDirectFeatureDependencies(extUpToNextNoTarget)).toEqual(['sk1']);
    expect(getDirectFeatureDependencies(cpDatum)).toEqual(['b1', 'da1']);
    expect(getDirectFeatureDependencies(draftExplicit)).toEqual(['b1']);
    expect(getDirectFeatureDependencies(splitPlane)).toEqual(['b1']);
    expect(getDirectFeatureDependencies(mold)).toEqual(['e1']);

    // Diamond dependency graph (b1 -> e1 -> mc1 -> bo1 AND b1 -> bo1) exercises visited deduplication
    const features = [box, sk, extUpToNextWithTarget, mold, boolDiamond];
    expect(getValidFeatureReorderRange(features, 'b1')).toEqual([0, 1]);
    expect(getValidFeatureReorderRange(features, 'bo1')).toEqual([4, 4]);
    expect(() => getValidFeatureReorderRange(features, 'missing-feat')).toThrow(TimelineReorderError);

    // Zero-matrix SVD exercises computeTallJacobiSvd maxAbs === 0 and createIdentityMatrix
    const zeroSvd = computeSvd(new Float64Array(6), 3, 2, { fullU: true });
    expect(Array.from(zeroSvd.s)).toEqual([0, 0]);
    expect(zeroSvd.uCols).toBe(3);
    expect(Array.from(zeroSvd.u)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    expect(Array.from(zeroSvd.v)).toEqual([1, 0, 0, 1]);

    const zeroThinSvd = computeSvd(new Float64Array(6), 3, 2, { fullU: false });
    expect(zeroThinSvd.uCols).toBe(2);
    expect(Array.from(zeroThinSvd.u)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(Array.from(zeroThinSvd.v)).toEqual([1, 0, 0, 1]);
  });
});

describe('Wave 16 Q-01 Pure-TS Score Protection — profile-extractor.ts', () => {
  const machTol = PRECISION_PROFILES.machining.loopWeldToleranceMm;
  const horologyTol = PRECISION_PROFILES.horology.loopWeldToleranceMm;
  const leatherTol = PRECISION_PROFILES.leather.loopWeldToleranceMm;

  it('extracts concentric/separated/nested circles, exact arc midpoints, long-line split dedupe, and sub-1 mm^2 watch-scale loops', () => {
    // 1. Concentric circles (d = 0) + separated circle (d > r1 + r2) + nested non-concentric circle (d < |r1 - r2|)
    // Guards intersectCircularCircular (d > tol && d <= r1+r2+tol && d >= |r1-r2|-tol) and isLoopStrictlyContainedIn
    const circleEntities: SketchEntity[] = [
      { id: 'c-o', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'c-out', kind: 'circle', centerPointId: 'c-o', radius: 10, construction: false },
      { id: 'c-in', kind: 'circle', centerPointId: 'c-o', radius: 5, construction: false },
      { id: 'c-sep-p', kind: 'point', x: 30, y: 0, construction: false },
      { id: 'c-sep', kind: 'circle', centerPointId: 'c-sep-p', radius: 4, construction: false },
      { id: 'c-nest-p', kind: 'point', x: 30.5, y: 0, construction: false },
      { id: 'c-nest', kind: 'circle', centerPointId: 'c-nest-p', radius: 1.5, construction: false },
    ];
    const circleRegions = extractSketchProfiles(circleEntities, machTol);
    expect(circleRegions).toHaveLength(2);
    const circleAreas = circleRegions.map((r) => r.area).sort((a, b) => a - b);
    expect(circleAreas[0]!).toBeCloseTo(Math.PI * (16 - 2.25), 6);
    expect(circleAreas[1]!).toBeCloseTo(Math.PI * (100 - 25), 6);
    expect(circleRegions.every((r) => r.holeLoops.length === 1)).toBe(true);

    // 2. Two identical-area squares + concentric identical-radius guard for isLoopStrictlyContainedIn area tolerance
    const sqA = createRectangleSketchPrimitives([0, 0], 10, 10, { idPrefix: 'sqa' });
    const sqB = createRectangleSketchPrimitives([20, 0], 10, 10, { idPrefix: 'sqb' });
    const sqRegions = extractSketchProfiles([...sqA.entities, ...sqB.entities], machTol);
    expect(sqRegions).toHaveLength(2);
    expect(sqRegions.every((r) => r.holeLoops.length === 0 && Math.abs(r.area - 100) < 1e-6)).toBe(true);

    // 3. Semicircle D-shape arc verifying exact arc segment midpoint (midAngle = startAngle + 0.5 * sweepAngle)
    const arcEntities: SketchEntity[] = [
      { id: 'ac', kind: 'point', x: 0, y: 0, construction: false },
      { id: 'as', kind: 'point', x: 10, y: 0, construction: false },
      { id: 'ae', kind: 'point', x: -10, y: 0, construction: false },
      {
        id: 'arc1',
        kind: 'arc',
        centerPointId: 'ac',
        startPointId: 'as',
        endPointId: 'ae',
        radius: 10,
        ccw: true,
        construction: false,
      },
      { id: 'chord', kind: 'line', startPointId: 'ae', endPointId: 'as', construction: false },
    ];
    const arcRegions = extractSketchProfiles(arcEntities, machTol);
    expect(arcRegions).toHaveLength(1);
    expect(arcRegions[0]!.area).toBeCloseTo(0.5 * Math.PI * 100, 5);
    const arcSeg = arcRegions[0]!.outerLoop.segments.find((s) => s.kind === 'arc');
    expect(arcSeg).toBeDefined();
    if (arcSeg?.kind === 'arc') {
      expect(arcSeg.mid[0]).toBeCloseTo(0, 6);
      expect(arcSeg.mid[1]).toBeCloseTo(10, 6);
    }

    // 4. Long line (L = 1000 mm) split by two closely spaced vertical ribs under leather tolerance (0.05 mm):
    // guards dedupeSortedNumbers(prim.splits, toleranceMm / prim.length) vs toleranceMm * prim.length
    const longRect = createRectangleSketchPrimitives([0, 0], 1000, 10, { idPrefix: 'lr' });
    const longEntities: SketchEntity[] = [
      ...longRect.entities,
      { id: 's1a', kind: 'point', x: 100, y: 0, construction: false },
      { id: 's1b', kind: 'point', x: 100, y: 10, construction: false },
      { id: 's1', kind: 'line', startPointId: 's1a', endPointId: 's1b', construction: false },
      { id: 's2a', kind: 'point', x: 102, y: 0, construction: false },
      { id: 's2b', kind: 'point', x: 102, y: 10, construction: false },
      { id: 's2', kind: 'line', startPointId: 's2a', endPointId: 's2b', construction: false },
    ];
    const longRegions = extractSketchProfiles(longEntities, leatherTol);
    expect(longRegions).toHaveLength(3);
    const longAreas = longRegions.map((r) => r.area).sort((a, b) => a - b);
    expect(longAreas[0]!).toBeCloseTo(20, 4);
    expect(longAreas[1]!).toBeCloseTo(1000, 4);
    expect(longAreas[2]!).toBeCloseTo(8980, 4);

    // 5. Watch-scale sub-1 mm^2 square (0.5 x 0.5 = 0.25 mm^2) under horology tolerance (1e-4 mm):
    // guards minAreaSq = toleranceMm * toleranceMm vs toleranceMm / toleranceMm (= 1.0)
    const microSq = createRectangleSketchPrimitives([0, 0], 0.5, 0.5, { idPrefix: 'ms' });
    const microRegions = extractSketchProfiles(microSq.entities, horologyTol);
    expect(microRegions).toHaveLength(1);
    expect(microRegions[0]!.area).toBeCloseTo(0.25, 9);
  });
});
