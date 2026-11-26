import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  deserializeDocument,
  DocumentMigrationError,
  DocumentSession,
  serializeDocument,
  type BRepKernel,
  type DocumentEvaluation,
  type EdgeDescriptor,
  type SketchData,
  type SketchPlaneRef,
  type TopoEdgeSelector,
} from '../src/index.js';
import { ParameterError } from '../src/parameters/index.js';

function makeRectSketch(
  plane: SketchPlaneRef,
  originX: number,
  originY: number,
  width: number,
  height: number,
  idPrefix: string,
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

function toEdgeSelector(edge: EdgeDescriptor): TopoEdgeSelector {
  return {
    topoTag: edge.topoTag,
    edgeIndex: edge.edgeIndex,
    midPointHint: edge.midPoint,
    tangentHint: edge.tangent,
    lengthHint: edge.length,
  };
}

function relativeError(actual: number, expected: number): number {
  return Math.abs(actual - expected) / Math.max(1e-12, Math.abs(expected));
}

function hashDocEvaluation(evaluation: DocumentEvaluation): string {
  const hash = createHash('sha256');
  hash.update(serializeDocument(evaluation.state));
  hash.update(
    JSON.stringify({
      totalVisibleVolume: evaluation.totalVisibleVolume,
      boundingBox: evaluation.boundingBox,
      features: evaluation.features.map((f) => ({
        id: f.id,
        kind: f.kind,
        volume: f.volume,
        boundingBox: f.boundingBox,
        vertexCount: f.vertexCount,
        triangleCount: f.triangleCount,
      })),
    }),
  );
  return hash.digest('hex');
}

describe('Group F — M3.4b User Parameters, Equations, OR-05 Product-Family Sizing & Persistence', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('F-09: user parameters & equations drive sketch dimensions and solid features with closed-form volume accuracy (<= 1e-7), structural cycle & diagnostic rejection, undo/redo, and warm==cold parity [value=100]', () => {
    const session = new DocumentSession(
      kernel,
      [
        {
          kind: 'sketch',
          name: 'Plate Sketch',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, 20, 10, 'plate'),
        },
        {
          kind: 'extrude',
          name: 'Plate Body',
          params: {
            sketchFeatureId: 'feat-1',
            extent: { kind: 'blind', distance: 5, direction: 'normal' },
            operation: 'new',
          },
        },
        {
          kind: 'box',
          name: 'Independent Anchor',
          params: { width: 8, depth: 8, height: 4, origin: [-40, 0, 0] },
        },
      ],
      { documentName: 'F09ParametricPart', precisionProfile: 'machining' },
    );

    try {
      session.evaluate();

      // Add fillet on top-right edge of extruded plate
      const plateEdges = session.getFeatureEdges('feat-2');
      const topRightEdge = plateEdges.find(
        (e) =>
          e.topoTag.includes('feat-2:capEnd') &&
          e.topoTag.includes('feat-2:wall:feat-1:plate-l1'),
      );
      expect(topRightEdge).toBeDefined();

      session.execute({
        type: 'ADD_FEATURE',
        feature: {
          kind: 'fillet',
          name: 'Edge Blend',
          params: {
            targetFeatureId: 'feat-2',
            edges: [toEdgeSelector(topRightEdge!)],
            radius: 1.0,
          },
        },
      });

      // Define user parameters with mixed units (in, mm, deg) and equations
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'baseWidth', expression: '2 in', unit: 'in', comment: '2 inches = 50.8 mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'aspectRatio', expression: '0.5' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'plateDepth', expression: 'baseWidth * aspectRatio' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'plateThick', expression: '10 mm' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'edgeFilletR', expression: 'min(plateThick / 4, 2.5 mm)' },
      });
      session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'revolveAngle', expression: '90 deg', unit: 'deg' },
      });

      // Bind sketch dimensions, extrude depth, and fillet radius to parameter expressions
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: {
          featureId: 'feat-1',
          targetPath: 'sketch.constraint.plate-c-width.value',
          expression: 'baseWidth',
        },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: {
          featureId: 'feat-1',
          targetPath: 'sketch.constraint.plate-c-height.value',
          expression: 'plateDepth',
        },
      });
      session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: {
          featureId: 'feat-2',
          targetPath: 'extent.distance',
          expression: 'plateThick',
        },
      });
      const eval1 = session.execute({
        type: 'SET_FEATURE_PARAMETER_BINDING',
        binding: {
          featureId: 'feat-4',
          targetPath: 'radius',
          expression: 'edgeFilletR',
        },
      });

      const w1 = 2 * 25.4; // 50.8 mm
      const d1 = w1 * 0.5; // 25.4 mm
      const t1 = 10.0;
      const r1 = 2.5;
      const anchorVol = 8 * 8 * 4;
      const expectedPlateVol1 = w1 * d1 * t1 - (1 - Math.PI / 4) * r1 * r1 * d1;
      const plateFeat1 = eval1.features.find((f) => f.id === 'feat-4')!;
      expect(relativeError(plateFeat1.volume, expectedPlateVol1)).toBeLessThanOrEqual(1e-7);
      expect(relativeError(eval1.totalVisibleVolume, expectedPlateVol1 + anchorVol)).toBeLessThanOrEqual(
        1e-7,
      );

      // Verify evaluated parameters & resolved sketch/extrude params match canonical mm/rad
      const evalParams = session.getEvaluatedParameters();
      expect(evalParams.values['baseWidth']!.value).toBeCloseTo(w1, 12);
      expect(evalParams.values['revolveAngle']!.value).toBeCloseTo(Math.PI / 2, 12);
      const evalSketch1 = eval1.features.find((f) => f.id === 'feat-1')!;
      expect(evalSketch1.kind).toBe('sketch');
      if (evalSketch1.kind === 'sketch') {
        const widthCon = evalSketch1.params.constraints.find((c) => c.id === 'plate-c-width');
        expect(widthCon?.kind === 'horizontalDistance' && widthCon.value).toBeCloseTo(w1, 12);
      }

      // Capture warm anchor mesh before parameter change (anchor is unbound & must stay intact)
      const anchorMeshBefore = session.tessellateFeatureWithFaces('feat-3');

      // Update upstream parameter `baseWidth` -> cascades through `plateDepth`, sketch, extrude, and fillet
      const eval2 = session.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'baseWidth', expression: '3 in', unit: 'in' },
      });
      const w2 = 3 * 25.4; // 76.2 mm
      const d2 = w2 * 0.5; // 38.1 mm
      const expectedPlateVol2 = w2 * d2 * t1 - (1 - Math.PI / 4) * r1 * r1 * d2;
      const plateFeat2 = eval2.features.find((f) => f.id === 'feat-4')!;
      expect(relativeError(plateFeat2.volume, expectedPlateVol2)).toBeLessThanOrEqual(1e-7);

      const anchorMeshAfter = session.tessellateFeatureWithFaces('feat-3');
      expect(anchorMeshAfter.triangleCount).toBe(anchorMeshBefore.triangleCount);
      expect(anchorMeshAfter.positions).toEqual(anchorMeshBefore.positions);

      // Edge / Diagnostic Traps: state and undo stack MUST remain uncorrupted on all invalid commands
      const snapBeforeErrors = session.toJSON();
      const hashBeforeErrors = hashDocEvaluation(eval2);

      // 1. Direct & indirect cyclic parameter references
      let cycleErr: unknown;
      try {
        session.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'baseWidth', expression: 'plateDepth + 1 mm' },
        });
      } catch (err: unknown) {
        cycleErr = err;
      }
      expect(cycleErr).toBeInstanceOf(ParameterError);
      expect((cycleErr as ParameterError).code).toBe('CYCLIC_REFERENCE');
      expect((cycleErr as ParameterError).cyclePath).toEqual([
        'baseWidth',
        'plateDepth',
        'baseWidth',
      ]);

      // 2. Unit mismatch (10 mm + 30 deg)
      let unitErr: unknown;
      try {
        session.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'badSum', expression: '10 mm + 30 deg' },
        });
      } catch (err: unknown) {
        unitErr = err;
      }
      expect(unitErr).toBeInstanceOf(ParameterError);
      expect((unitErr as ParameterError).code).toBe('UNIT_MISMATCH');

      // 3. Unit mismatch on feature binding (angle bound to length target)
      let bindingUnitErr: unknown;
      try {
        session.execute({
          type: 'SET_FEATURE_PARAMETER_BINDING',
          binding: { featureId: 'feat-3', targetPath: 'width', expression: 'revolveAngle' },
        });
      } catch (err: unknown) {
        bindingUnitErr = err;
      }
      expect(bindingUnitErr).toBeInstanceOf(ParameterError);
      expect((bindingUnitErr as ParameterError).code).toBe('UNIT_MISMATCH');

      // 4. Division by zero
      let divErr: unknown;
      try {
        session.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'badDiv', expression: '10 mm / (aspectRatio - 0.5)' },
        });
      } catch (err: unknown) {
        divErr = err;
      }
      expect(divErr).toBeInstanceOf(ParameterError);
      expect((divErr as ParameterError).code).toBe('DIVIDE_BY_ZERO');

      // 5. Deleting a parameter referenced by another parameter or active binding
      let delParamErr: unknown;
      try {
        session.execute({ type: 'DELETE_PARAMETER', name: 'baseWidth' });
      } catch (err: unknown) {
        delParamErr = err;
      }
      expect(delParamErr).toBeInstanceOf(ParameterError);
      expect((delParamErr as ParameterError).code).toBe('PARAMETER_IN_USE');
      expect((delParamErr as ParameterError).referencingItems).toContain('plateDepth');

      let delBoundOnlyErr: unknown;
      try {
        session.execute({ type: 'DELETE_PARAMETER', name: 'edgeFilletR' });
      } catch (err: unknown) {
        delBoundOnlyErr = err;
      }
      expect(delBoundOnlyErr).toBeInstanceOf(ParameterError);
      expect((delBoundOnlyErr as ParameterError).code).toBe('PARAMETER_IN_USE');
      expect((delBoundOnlyErr as ParameterError).referencingItems).toEqual(['feat-4.radius']);

      // Confirm ZERO corruption after all failed commands
      expect(session.toJSON()).toBe(snapBeforeErrors);
      expect(hashDocEvaluation(session.evaluate())).toBe(hashBeforeErrors);

      // Explicit unbindReferences allows deleting leaf parameter bound only to features
      const afterUnbindDel = session.execute({
        type: 'DELETE_PARAMETER',
        name: 'edgeFilletR',
        unbindReferences: true,
      });
      expect(afterUnbindDel.state.parameters?.some((p) => p.name === 'edgeFilletR')).toBe(false);
      expect(
        afterUnbindDel.state.parameterBindings?.some(
          (b) => b.featureId === 'feat-4' && b.targetPath === 'radius',
        ),
      ).toBe(false);

      // F-07: Undo restores edgeFilletR parameter, binding, and exact geometry hash
      const undone = session.undo();
      expect(hashDocEvaluation(undone)).toBe(hashBeforeErrors);

      // Undo baseWidth edit back to 2 in, then redo back to 3 in
      const undoneWidth = session.undo();
      expect(
        relativeError(
          undoneWidth.features.find((f) => f.id === 'feat-4')!.volume,
          expectedPlateVol1,
        ),
      ).toBeLessThanOrEqual(1e-7);
      const redoneWidth = session.redo();
      expect(hashDocEvaluation(redoneWidth)).toBe(hashBeforeErrors);

      // E-04 & F-08: Persistence round-trip (serialize -> deserialize -> fromJSON) matches 100%
      const json1 = session.toJSON();
      const json2 = session.toJSON();
      expect(json1).toBe(json2);

      const restored = DocumentSession.fromJSON(kernel, json1);
      try {
        const restoredEval = restored.evaluate();
        expect(restoredEval.state).toEqual(deserializeDocument(json1));
        expect(hashDocEvaluation(restoredEval)).toBe(hashBeforeErrors);
        expect(restored.toJSON()).toBe(json1);
      } finally {
        restored.dispose(false);
      }

      // Angle parameter binding (deg -> canonical rad) driving a real B-Rep Revolve feature
      const revSession = new DocumentSession(
        kernel,
        [
          {
            kind: 'sketch',
            name: 'Revolve Profile',
            params: makeRectSketch({ kind: 'origin', plane: 'XZ' }, 5, 0, 4, 6, 'rev'),
          },
          {
            kind: 'revolve',
            name: 'Parametric Sector',
            params: {
              sketchFeatureId: 'feat-1',
              axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
              angleRad: Math.PI / 2,
              direction: 'positive',
              operation: 'new',
            },
          },
        ],
        {
          documentName: 'ParametricRevolveAngle',
          precisionProfile: 'machining',
          parameters: [{ name: 'sweepDeg', expression: '90 deg', unit: 'deg' }],
          parameterBindings: [
            { featureId: 'feat-2', targetPath: 'angleRad', expression: 'sweepDeg' },
          ],
        },
      );
      try {
        // Volume of rectangular torus sector r in [5, 9], h = 6: pi * (9^2 - 5^2) * 6 * (angle / 2pi)
        const fullRingVol = Math.PI * (81 - 25) * 6;
        const eval90 = revSession.evaluate();
        expect(relativeError(eval90.totalVisibleVolume, fullRingVol * 0.25)).toBeLessThanOrEqual(
          1e-7,
        );
        const eval180 = revSession.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'sweepDeg', expression: '180 deg', unit: 'deg' },
        });
        expect(relativeError(eval180.totalVisibleVolume, fullRingVol * 0.5)).toBeLessThanOrEqual(
          1e-7,
        );
      } finally {
        revSession.dispose(false);
      }
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-09 / OR-05: single parametric leather belt model sweeps US 26–60 in and EU 70–130 cm sizes by parameter updates alone with closed-form B-Rep volume accuracy (<= 1e-7)', () => {
    // Single LG-1 parametric leather belt strap with 5 punched sizing holes patterned along strap length:
    // - Strap sketch: width = strapTotalLengthMm, height = strapWidthMm
    // - Extrude: depth = thicknessMm
    // - Punch cylinder: radius = holeRadiusMm, centered at center-hole x = foldAllowanceMm + waistLengthMm - 2 * holePitchMm
    // - Linear pattern of punch holes: count1 = holeCount, spacing1 = holePitchMm
    // - Boolean subtract: strap - patterned holes
    const beltSession = new DocumentSession(
      kernel,
      [
        {
          kind: 'sketch',
          name: 'Belt Strap Profile',
          params: makeRectSketch({ kind: 'origin', plane: 'XY' }, 0, 0, 1000, 38.1, 'belt'),
        },
        {
          kind: 'extrude',
          name: 'Belt Strap Blank',
          params: {
            sketchFeatureId: 'feat-1',
            extent: { kind: 'blind', distance: 3.6, direction: 'normal' },
            operation: 'new',
          },
        },
        {
          kind: 'cylinder',
          name: 'Sizing Hole Punch',
          params: { radius: 2.4, height: 12, origin: [800, 19.05, -2] },
        },
        {
          kind: 'linearPattern',
          name: 'Sizing Hole Pattern',
          params: {
            targetFeatureId: 'feat-3',
            direction1: [1, 0, 0],
            spacing1: 25.4,
            count1: 5,
            mode: 'bodies',
            includeSeed: true,
          },
        },
        {
          kind: 'boolean',
          name: 'Punched Belt Strap',
          params: {
            operation: 'subtract',
            baseFeatureId: 'feat-2',
            toolFeatureIds: ['feat-4'],
          },
        },
      ],
      {
        documentName: 'LG1_ParametricBeltFamily',
        precisionProfile: 'leather',
        parameters: [
          { name: 'waistSizeIn', expression: '32 in', unit: 'in', comment: 'Buckle fold to center hole' },
          { name: 'foldAllowance', expression: '2.0 in', unit: 'in' },
          { name: 'tipLength', expression: '5.5 in', unit: 'in' },
          { name: 'strapLength', expression: 'foldAllowance + waistSizeIn + tipLength' },
          { name: 'strapWidthMm', expression: '38.1 mm', unit: 'mm' },
          { name: 'thicknessMm', expression: '3.6 mm', unit: 'mm' },
          { name: 'holePitchMm', expression: '25.4 mm', unit: 'mm' },
          { name: 'holeCount', expression: '5' },
          { name: 'holeRadiusMm', expression: '2.4 mm', unit: 'mm' },
          {
            name: 'firstHoleX',
            expression: 'foldAllowance + waistSizeIn - ((holeCount - 1) / 2) * holePitchMm',
          },
          { name: 'strapCenterY', expression: 'strapWidthMm / 2' },
        ],
        parameterBindings: [
          {
            featureId: 'feat-1',
            targetPath: 'sketch.constraint.belt-c-width.value',
            expression: 'strapLength',
          },
          {
            featureId: 'feat-1',
            targetPath: 'sketch.constraint.belt-c-height.value',
            expression: 'strapWidthMm',
          },
          {
            featureId: 'feat-2',
            targetPath: 'extent.distance',
            expression: 'thicknessMm',
          },
          {
            featureId: 'feat-3',
            targetPath: 'radius',
            expression: 'holeRadiusMm',
          },
          {
            featureId: 'feat-3',
            targetPath: 'origin.x',
            expression: 'firstHoleX',
          },
          {
            featureId: 'feat-3',
            targetPath: 'origin.y',
            expression: 'strapCenterY',
          },
          {
            featureId: 'feat-4',
            targetPath: 'spacing1',
            expression: 'holePitchMm',
          },
          {
            featureId: 'feat-4',
            targetPath: 'count1',
            expression: 'holeCount',
          },
        ],
      },
    );

    try {
      // Sweep US sizes 26–60 in (dress 1.5 in / 38.1 mm width, 5 holes @ 1 in pitch)
      const usSizesIn = [26, 32, 38, 44, 52, 60] as const;
      for (const sizeIn of usSizesIn) {
        const evalRes = beltSession.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'waistSizeIn', expression: `${String(sizeIn)} in`, unit: 'in' },
        });
        const expectedLenMm = (2.0 + sizeIn + 5.5) * 25.4;
        const expectedWidthMm = 38.1;
        const expectedThickMm = 3.6;
        const expectedVol =
          expectedLenMm * expectedWidthMm * expectedThickMm -
          5 * Math.PI * 2.4 * 2.4 * expectedThickMm;

        expect(beltSession.isFeatureValid('feat-5')).toBe(true);
        expect(relativeError(evalRes.totalVisibleVolume, expectedVol)).toBeLessThanOrEqual(1e-7);
        expect(evalRes.boundingBox).not.toBeNull();
        expect(Math.abs(evalRes.boundingBox!.max[0] - expectedLenMm)).toBeLessThan(1e-4);
        expect(Math.abs(evalRes.boundingBox!.max[1] - expectedWidthMm)).toBeLessThan(1e-4);
        expect(Math.abs(evalRes.boundingBox!.max[2] - expectedThickMm)).toBeLessThan(1e-4);
      }

      // Switch to EU sizing (70–130 cm, 35 mm dress width, 50 mm fold, 150 mm tip, 25.0 mm pitch, 7 holes heavy style)
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'strapWidthMm', expression: '35 mm', unit: 'mm' },
      });
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'foldAllowance', expression: '50 mm', unit: 'mm' },
      });
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'tipLength', expression: '150 mm', unit: 'mm' },
      });
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'holePitchMm', expression: '25 mm', unit: 'mm' },
      });
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'holeCount', expression: '7' },
      });
      beltSession.execute({
        type: 'SET_PARAMETER',
        parameter: { name: 'thicknessMm', expression: '4.0 mm', unit: 'mm' },
      });

      const euSizesCm = [70, 85, 100, 115, 130] as const;
      for (const sizeCm of euSizesCm) {
        const evalRes = beltSession.execute({
          type: 'SET_PARAMETER',
          parameter: { name: 'waistSizeIn', expression: `${String(sizeCm)} cm` },
        });
        const expectedLenMm = 50 + sizeCm * 10 + 150;
        const expectedWidthMm = 35;
        const expectedThickMm = 4.0;
        const expectedVol =
          expectedLenMm * expectedWidthMm * expectedThickMm -
          7 * Math.PI * 2.4 * 2.4 * expectedThickMm;

        expect(beltSession.isFeatureValid('feat-5')).toBe(true);
        expect(relativeError(evalRes.totalVisibleVolume, expectedVol)).toBeLessThanOrEqual(1e-7);
        expect(Math.abs(evalRes.boundingBox!.max[0] - expectedLenMm)).toBeLessThan(1e-4);
      }
    } finally {
      beltSession.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-09 / E-04: rejects corrupted or cyclic parameter payloads in deserializeDocument with DocumentMigrationError(INVALID_SCHEMA) while keeping v0/v1 without parameters backward-compatible', () => {
    const baseSession = new DocumentSession(
      kernel,
      [{ kind: 'box', name: 'Block', params: { width: 10, depth: 10, height: 10 } }],
      { documentName: 'PersistParamValidation', precisionProfile: 'machining' },
    );

    try {
      const cleanJson = baseSession.toJSON();
      const cleanState = deserializeDocument(cleanJson);
      // Documents without parameters omit optional fields cleanly
      expect(cleanState.parameters).toBeUndefined();
      expect(cleanState.parameterBindings).toBeUndefined();
      expect(serializeDocument(cleanState)).toBe(cleanJson);

      const corruptedPayloads: readonly unknown[] = [
        // Cyclic parameters
        {
          ...cleanState,
          parameters: [
            { name: 'a', expression: 'b + 1' },
            { name: 'b', expression: 'a + 1' },
          ],
        },
        // Duplicate parameter names
        {
          ...cleanState,
          parameters: [
            { name: 'w', expression: '10 mm' },
            { name: 'w', expression: '20 mm' },
          ],
        },
        // Unit mismatch in parameter expression
        {
          ...cleanState,
          parameters: [{ name: 'bad', expression: '10 mm + 45 deg' }],
        },
        // Binding referencing unknown feature
        {
          ...cleanState,
          parameters: [{ name: 'w', expression: '15 mm' }],
          parameterBindings: [{ featureId: 'feat-missing', targetPath: 'width', expression: 'w' }],
        },
        // Binding referencing unknown parameter
        {
          ...cleanState,
          parameters: [{ name: 'w', expression: '15 mm' }],
          parameterBindings: [{ featureId: 'feat-1', targetPath: 'width', expression: 'nope' }],
        },
        // Duplicate bindings for same (featureId, targetPath)
        {
          ...cleanState,
          parameters: [{ name: 'w', expression: '15 mm' }],
          parameterBindings: [
            { featureId: 'feat-1', targetPath: 'width', expression: 'w' },
            { featureId: 'feat-1', targetPath: 'width', expression: 'w * 2' },
          ],
        },
        // Non-array parameters field
        {
          ...cleanState,
          parameters: { w: '10 mm' },
        },
      ];

      for (const payload of corruptedPayloads) {
        let caught: unknown;
        try {
          deserializeDocument(JSON.stringify(payload));
        } catch (err: unknown) {
          caught = err;
        }
        expect(caught).toBeInstanceOf(DocumentMigrationError);
        expect((caught as DocumentMigrationError).code).toBe('INVALID_SCHEMA');
      }
    } finally {
      baseSession.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
