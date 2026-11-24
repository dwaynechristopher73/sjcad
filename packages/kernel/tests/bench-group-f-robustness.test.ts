import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  getPrecisionProfile,
  TopologyOperationError,
  type BRepKernel,
  type ChamferEdgeSpec,
  type FilletEdgeSpec,
  type RawEdgeDescriptor,
  type ShapeId,
} from '../src/index.js';
import {
  analyticPrimitiveVolume,
  generateBooleanRobustnessCorpus,
  generateFilletChamferTortureCorpus,
  generateShellTortureCorpus,
  type EdgeSelectionRule,
  type FilletChamferBaseKind,
  type PrimitiveSpec,
  type ShellBaseKind,
  type ShellRemoveFacesRule,
} from './helpers/robustness-generators.js';

function createPrimitiveShape(kernel: BRepKernel, spec: PrimitiveSpec): ShapeId {
  switch (spec.kind) {
    case 'box':
      return kernel.createBox(spec.params);
    case 'cylinder':
      return kernel.createCylinder(spec.params);
    case 'sphere':
      return kernel.createSphere(spec.params);
    case 'cone':
      return kernel.createCone(spec.params);
  }
}

function createFilletBaseShape(
  kernel: BRepKernel,
  kind: FilletChamferBaseKind,
  dims: readonly [number, number, number],
  fuzzyTolMm: number,
  simplifyTolRad: number,
): ShapeId {
  const [w, d, h] = dims;
  if (kind === 'box') {
    return kernel.createBox({ width: w, depth: d, height: h, origin: [0, 0, 0] });
  }
  if (kind === 'cylinder') {
    return kernel.createCylinder({ radius: w, height: h, origin: [0, 0, 0] });
  }
  if (kind === 'lBracket') {
    const base = kernel.createBox({ width: w, depth: d, height: h, origin: [0, 0, 0] });
    const cutter = kernel.createBox({
      width: w * 0.6,
      depth: d * 0.6,
      height: h + 2 * Math.max(0.2, h * 0.1),
      origin: [w * 0.5, d * 0.5, -Math.max(0.2, h * 0.1)],
    });
    try {
      const cut = kernel.booleanOpWithHistory('subtract', base, [cutter], {
        fuzzyToleranceMm: fuzzyTolMm,
        simplifyAngularToleranceRad: simplifyTolRad,
      });
      return cut.shapeId;
    } finally {
      kernel.releaseShape(base);
      kernel.releaseShape(cutter);
    }
  }

  // boredBlock
  const base = kernel.createBox({ width: w, depth: d, height: h, origin: [0, 0, 0] });
  const pad = Math.max(0.2, h * 0.1);
  const bore = kernel.createCylinder({
    radius: Math.min(w, d) * 0.22,
    height: h + 2 * pad,
    origin: [w * 0.5, d * 0.5, -pad],
  });
  try {
    const cut = kernel.booleanOpWithHistory('subtract', base, [bore], {
      fuzzyToleranceMm: fuzzyTolMm,
      simplifyAngularToleranceRad: simplifyTolRad,
    });
    return cut.shapeId;
  } finally {
    kernel.releaseShape(base);
    kernel.releaseShape(bore);
  }
}

function selectEdgesForRule(
  kernel: BRepKernel,
  shapeId: ShapeId,
  rule: EdgeSelectionRule,
  dims: readonly [number, number, number],
): readonly RawEdgeDescriptor[] {
  const [w, d, h] = dims;
  const eps = Math.max(1e-3, Math.min(w, d, h) * 1e-3);
  const edges = kernel.getEdgeDescriptors(shapeId).filter((e) => !e.isSeam);

  switch (rule) {
    case 'singleTopEdge': {
      const topRight = edges.find(
        (e) => Math.abs(e.midPoint[2] - h) <= eps && Math.abs(e.midPoint[0] - w) <= eps,
      );
      if (topRight !== undefined) {
        return [topRight];
      }
      const anyTop = edges.find((e) => Math.abs(e.midPoint[2] - h) <= eps);
      return anyTop !== undefined ? [anyTop] : edges.slice(0, 1);
    }
    case 'twoParallelTopEdges':
      return edges.filter(
        (e) =>
          Math.abs(e.midPoint[2] - h) <= eps &&
          (Math.abs(e.midPoint[0] - w) <= eps || Math.abs(e.midPoint[0]) <= eps),
      );
    case 'threeEdgeCorner': {
      const topX = edges.find(
        (e) => Math.abs(e.midPoint[2] - h) <= eps && Math.abs(e.midPoint[0] - w) <= eps,
      );
      const topY = edges.find(
        (e) => Math.abs(e.midPoint[2] - h) <= eps && Math.abs(e.midPoint[1] - d) <= eps,
      );
      const vertCorner = edges.find(
        (e) =>
          Math.abs(e.tangent[2]) > 0.9 &&
          Math.abs(e.midPoint[0] - w) <= eps &&
          Math.abs(e.midPoint[1] - d) <= eps,
      );
      return [topX, topY, vertCorner].filter((e): e is RawEdgeDescriptor => e !== undefined);
    }
    case 'allTopEdges':
      return edges.filter((e) => Math.abs(e.midPoint[2] - h) <= eps);
    case 'allVerticalEdges':
      return edges.filter((e) => Math.abs(e.tangent[2]) > 0.9);
    case 'allBoxEdges':
      return edges;
    case 'cylinderTopRim':
      return edges.filter(
        (e) => e.curveKind === 'circle' && Math.abs(e.midPoint[2] - h) <= eps,
      );
    case 'concaveInnerEdge': {
      const targetX = w * 0.5;
      const targetY = d * 0.5;
      const vertical = edges.filter((e) => Math.abs(e.tangent[2]) > 0.9);
      vertical.sort((a, b) => {
        const da = Math.hypot(a.midPoint[0] - targetX, a.midPoint[1] - targetY);
        const db = Math.hypot(b.midPoint[0] - targetX, b.midPoint[1] - targetY);
        return da - db;
      });
      return vertical.slice(0, 1);
    }
    case 'boreTopRim':
      return edges.filter(
        (e) => e.curveKind === 'circle' && Math.abs(e.midPoint[2] - h) <= eps,
      );
  }
}

function pickTopReferenceFaceIndex(
  kernel: BRepKernel,
  shapeId: ShapeId,
  edge: RawEdgeDescriptor,
): number | undefined {
  const faces = kernel.getFaceDescriptors(shapeId);
  for (const fi of edge.adjacentFaceIndices) {
    const face = faces[fi];
    if (face !== undefined && face.normal[2] > 0.9) {
      return fi;
    }
  }
  return edge.adjacentFaceIndices[0];
}

function createShellBaseShape(
  kernel: BRepKernel,
  kind: ShellBaseKind,
  dims: readonly [number, number, number],
  preFilletRadiusMm: number | undefined,
  minFeatureSizeMm: number,
  fuzzyTolMm: number,
  simplifyTolRad: number,
): ShapeId {
  if (kind === 'box') {
    return createFilletBaseShape(kernel, 'box', dims, fuzzyTolMm, simplifyTolRad);
  }
  if (kind === 'cylinder') {
    return createFilletBaseShape(kernel, 'cylinder', dims, fuzzyTolMm, simplifyTolRad);
  }
  if (kind === 'filletedBox') {
    const raw = createFilletBaseShape(kernel, 'box', dims, fuzzyTolMm, simplifyTolRad);
    try {
      const verticalEdges = selectEdgesForRule(kernel, raw, 'allVerticalEdges', dims);
      const specs: FilletEdgeSpec[] = verticalEdges.map((e) => ({
        edgeIndex: e.edgeIndex,
        radius: preFilletRadiusMm ?? 1.0,
      }));
      return kernel.filletShape(raw, specs, minFeatureSizeMm).shapeId;
    } finally {
      kernel.releaseShape(raw);
    }
  }

  // filletedLBracket: pre-fillet the concave inner vertical edge
  const raw = createFilletBaseShape(kernel, 'lBracket', dims, fuzzyTolMm, simplifyTolRad);
  try {
    const innerEdges = selectEdgesForRule(kernel, raw, 'concaveInnerEdge', dims);
    const specs: FilletEdgeSpec[] = innerEdges.map((e) => ({
      edgeIndex: e.edgeIndex,
      radius: preFilletRadiusMm ?? 1.0,
    }));
    return kernel.filletShape(raw, specs, minFeatureSizeMm).shapeId;
  } finally {
    kernel.releaseShape(raw);
  }
}

function selectShellRemoveFaces(
  kernel: BRepKernel,
  shapeId: ShapeId,
  rule: ShellRemoveFacesRule,
): readonly number[] {
  if (rule === 'noneClosedHollow') {
    return [];
  }
  const faces = kernel.getFaceDescriptors(shapeId);
  const top = faces
    .filter((f) => f.normal[2] > 0.9)
    .sort((a, b) => b.centroid[2] - a.centroid[2])[0];
  const bottom = faces
    .filter((f) => f.normal[2] < -0.9)
    .sort((a, b) => a.centroid[2] - b.centroid[2])[0];
  const front = faces
    .filter((f) => f.normal[1] < -0.9)
    .sort((a, b) => a.centroid[1] - b.centroid[1])[0];
  const right = faces
    .filter((f) => f.normal[0] > 0.9)
    .sort((a, b) => b.centroid[0] - a.centroid[0])[0];

  switch (rule) {
    case 'topFace':
      return top !== undefined ? [top.faceIndex] : [];
    case 'topAndBottom':
      return [top, bottom]
        .filter((f): f is NonNullable<typeof f> => f !== undefined)
        .map((f) => f.faceIndex);
    case 'topAndFront':
      return [top, front]
        .filter((f): f is NonNullable<typeof f> => f !== undefined)
        .map((f) => f.faceIndex);
    case 'threeCornerFaces':
      return [top, front, right]
        .filter((f): f is NonNullable<typeof f> => f !== undefined)
        .map((f) => f.faceIndex);
  }
}

describe('Group F — Fillet/Chamfer, Boolean & Shell Robustness Torture Suites (INFRA-BENCH-2)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('F-03: 40-case fillet and chamfer torture corpus >= 90% valid succeed, 100% failures return structured TopologyOperationError, 0 crashes/leaks', { timeout: 60_000 }, () => {
    const corpus = generateFilletChamferTortureCorpus();
    expect(corpus.length).toBe(40);

    let feasibleTotal = 0;
    let feasibleSucceeded = 0;
    let impossibleTotal = 0;
    let impossibleStructuredErrors = 0;
    let totalFailures = 0;
    let structuredFailures = 0;
    let invalidSolids = 0;
    let uncaughtCrashes = 0;
    const diagnostics: string[] = [];

    for (const tc of corpus) {
      const profile = getPrecisionProfile(tc.profileId);
      if (tc.expectSuccess) {
        feasibleTotal += 1;
      } else {
        impossibleTotal += 1;
      }

      const baseShape = createFilletBaseShape(
        kernel,
        tc.baseKind,
        tc.dims,
        profile.booleanFuzzyToleranceMm,
        profile.booleanSimplifyAngularTolRad,
      );
      const createdShapes: ShapeId[] = [baseShape];

      try {
        const baseVol = kernel.getVolume(baseShape);
        let resultId: ShapeId;

        if (tc.op.kind === 'fillet') {
          const selected = selectEdgesForRule(kernel, baseShape, tc.op.selection, tc.dims);
          expect(selected.length, `${tc.id}: edge selection returned 0 edges`).toBeGreaterThan(0);
          const radius = tc.op.radius;
          const specs: FilletEdgeSpec[] = selected.map((e) => ({
            edgeIndex: e.edgeIndex,
            radius,
          }));
          resultId = kernel.filletShape(baseShape, specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(resultId);
        } else if (tc.op.kind === 'chainedFillet') {
          const { stage1Selection, stage1Radius, stage2Selection, stage2Radius } = tc.op;
          const stage1Edges = selectEdgesForRule(
            kernel,
            baseShape,
            stage1Selection,
            tc.dims,
          );
          expect(stage1Edges.length, `${tc.id}: stage1 selection empty`).toBeGreaterThan(0);
          const stage1Specs: FilletEdgeSpec[] = stage1Edges.map((e) => ({
            edgeIndex: e.edgeIndex,
            radius: stage1Radius,
          }));
          const midId = kernel.filletShape(baseShape, stage1Specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(midId);
          expect(kernel.isValidShape(midId), `${tc.id}: stage1 invalid`).toBe(true);

          const stage2Edges = selectEdgesForRule(kernel, midId, stage2Selection, tc.dims);
          expect(stage2Edges.length, `${tc.id}: stage2 selection empty`).toBeGreaterThan(0);
          const stage2Specs: FilletEdgeSpec[] = stage2Edges.map((e) => ({
            edgeIndex: e.edgeIndex,
            radius: stage2Radius,
          }));
          resultId = kernel.filletShape(midId, stage2Specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(resultId);
        } else if (tc.op.kind === 'chamferSymmetric') {
          const selected = selectEdgesForRule(kernel, baseShape, tc.op.selection, tc.dims);
          expect(selected.length, `${tc.id}: edge selection empty`).toBeGreaterThan(0);
          const distance = tc.op.distance;
          const specs: ChamferEdgeSpec[] = selected.map((e) => ({
            kind: 'symmetric',
            edgeIndex: e.edgeIndex,
            distance,
          }));
          resultId = kernel.chamferShape(baseShape, specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(resultId);
        } else if (tc.op.kind === 'chamferTwoDistance') {
          const selected = selectEdgesForRule(kernel, baseShape, tc.op.selection, tc.dims);
          expect(selected.length, `${tc.id}: edge selection empty`).toBeGreaterThan(0);
          const { distance1, distance2, useReferenceFace } = tc.op;
          const specs: ChamferEdgeSpec[] = selected.map((e) => {
            const refFace = useReferenceFace
              ? pickTopReferenceFaceIndex(kernel, baseShape, e)
              : undefined;
            return {
              kind: 'twoDistance',
              edgeIndex: e.edgeIndex,
              distance1,
              distance2,
              ...(refFace !== undefined ? { referenceFaceIndex: refFace } : {}),
            };
          });
          resultId = kernel.chamferShape(baseShape, specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(resultId);
        } else {
          const selected = selectEdgesForRule(kernel, baseShape, tc.op.selection, tc.dims);
          expect(selected.length, `${tc.id}: edge selection empty`).toBeGreaterThan(0);
          const { distance, angleRad, useReferenceFace } = tc.op;
          const specs: ChamferEdgeSpec[] = selected.map((e) => {
            const refFace = useReferenceFace
              ? pickTopReferenceFaceIndex(kernel, baseShape, e)
              : undefined;
            return {
              kind: 'distanceAngle',
              edgeIndex: e.edgeIndex,
              distance,
              angleRad,
              ...(refFace !== undefined ? { referenceFaceIndex: refFace } : {}),
            };
          });
          resultId = kernel.chamferShape(baseShape, specs, profile.minFeatureSizeMm).shapeId;
          createdShapes.push(resultId);
        }

        // Validate output solid integrity
        const valid = kernel.isValidShape(resultId);
        const outVol = kernel.getVolume(resultId);
        if (!valid || !Number.isFinite(outVol) || outVol <= 0 || outVol === baseVol) {
          invalidSolids += 1;
          diagnostics.push(
            `${tc.id} (${tc.label}): invalid output (valid=${String(valid)}, baseVol=${String(baseVol)}, outVol=${String(outVol)})`,
          );
        } else if (tc.expectSuccess) {
          feasibleSucceeded += 1;
        } else {
          // Impossible oversized case unexpectedly succeeded
          diagnostics.push(
            `${tc.id} (${tc.label}): expected failure on oversized op, but succeeded with vol=${String(outVol)}`,
          );
        }
      } catch (err: unknown) {
        totalFailures += 1;
        if (
          err instanceof TopologyOperationError &&
          (err.code === 'FAULTY_EDGES' || err.code === 'INVALID_SOLID_OPERATION')
        ) {
          structuredFailures += 1;
          if (!tc.expectSuccess) {
            impossibleStructuredErrors += 1;
          } else {
            diagnostics.push(`${tc.id} (${tc.label}): feasible case threw ${err.code}: ${err.message}`);
          }
        } else {
          uncaughtCrashes += 1;
          diagnostics.push(
            `${tc.id} (${tc.label}): unstructured crash: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`,
          );
        }
      } finally {
        for (const sid of createdShapes) {
          kernel.releaseShape(sid);
        }
      }
    }

    expect(feasibleTotal + impossibleTotal).toBe(40);
    expect(uncaughtCrashes, `Uncaught crashes: ${diagnostics.join('; ')}`).toBe(0);
    expect(invalidSolids, `Invalid solids produced: ${diagnostics.join('; ')}`).toBe(0);
    expect(
      structuredFailures,
      `Every failure must return structured TopologyOperationError (FAULTY_EDGES/INVALID_SOLID_OPERATION): ${diagnostics.join('; ')}`,
    ).toBe(totalFailures);
    expect(
      impossibleStructuredErrors,
      `All intentionally impossible oversized cases must fail cleanly with structured TopologyOperationError: ${diagnostics.join('; ')}`,
    ).toBe(impossibleTotal);

    const feasibleSuccessRatePct = (feasibleSucceeded / feasibleTotal) * 100;
    expect(
      feasibleSuccessRatePct,
      `F-03 feasible success rate ${feasibleSuccessRatePct.toFixed(1)}% < 90%: ${diagnostics.join('; ')}`,
    ).toBeGreaterThanOrEqual(90);

    // Strict P-13 handle hygiene
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-04: 500-case deterministic boolean robustness corpus >= 99% valid, 0 silent invalid solids, 0 leaked handles', { timeout: 60_000 }, () => {
    const corpus = generateBooleanRobustnessCorpus(500, 0xf040_2026);
    expect(corpus.length).toBe(500);

    let validCount = 0;
    let silentInvalidCount = 0;
    let unstructuredCrashCount = 0;
    const categoryCounts = new Map<string, number>();
    const failures: string[] = [];

    for (const tc of corpus) {
      categoryCounts.set(tc.category, (categoryCounts.get(tc.category) ?? 0) + 1);
      const profile = getPrecisionProfile(tc.profileId);

      const baseId = createPrimitiveShape(kernel, tc.base);
      const toolIds: ShapeId[] = [];
      let resultId: ShapeId | undefined;

      try {
        for (const toolSpec of tc.tools) {
          toolIds.push(createPrimitiveShape(kernel, toolSpec));
        }

        const evo = kernel.booleanOpWithHistory(tc.operation, baseId, toolIds, {
          fuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
        });
        resultId = evo.shapeId;

        const isValid = kernel.isValidShape(resultId);
        const vol = kernel.getVolume(resultId);
        const baseVol = analyticPrimitiveVolume(tc.base);
        const toolsVolSum = tc.tools.reduce((acc, t) => acc + analyticPrimitiveVolume(t), 0);
        const tolVol = 1e-2 * Math.max(1, baseVol + toolsVolSum);

        let volumeSane = Number.isFinite(vol) && (tc.expectPositiveVolume ? vol > 0 : vol >= 0);
        if (volumeSane) {
          if (tc.operation === 'union') {
            volumeSane = vol >= baseVol - tolVol && vol <= baseVol + toolsVolSum + tolVol;
          } else if (tc.operation === 'subtract') {
            volumeSane = vol <= baseVol + tolVol;
          } else {
            // OCCT BRepAlgoAPI_Common(base, [t1, t2, ...]) computes base ∩ (t1 ∪ t2 ∪ ...)
            volumeSane = vol <= Math.min(baseVol, toolsVolSum) + tolVol;
          }
        }

        if (!isValid || !volumeSane) {
          silentInvalidCount += 1;
          failures.push(
            `${tc.id}: silent invalid solid (isValid=${String(isValid)}, vol=${String(vol)}, baseVol=${String(baseVol)})`,
          );
        } else {
          validCount += 1;
        }
      } catch (err: unknown) {
        if (err instanceof TopologyOperationError) {
          failures.push(`${tc.id}: structured ${err.code}: ${err.message}`);
        } else {
          unstructuredCrashCount += 1;
          failures.push(
            `${tc.id}: unstructured crash: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`,
          );
        }
      } finally {
        if (resultId !== undefined) {
          kernel.releaseShape(resultId);
        }
        for (const tid of toolIds) {
          kernel.releaseShape(tid);
        }
        kernel.releaseShape(baseId);
      }
    }

    // Verify all 5 boolean torture categories are represented
    expect(categoryCounts.size).toBe(5);
    expect(unstructuredCrashCount, `Unstructured crashes: ${failures.slice(0, 5).join('; ')}`).toBe(0);
    expect(silentInvalidCount, `Silent invalid solids: ${failures.slice(0, 5).join('; ')}`).toBe(0);

    const validRatePct = (validCount / corpus.length) * 100;
    expect(
      validRatePct,
      `F-04 valid rate ${validRatePct.toFixed(2)}% < 99% (${failures.slice(0, 8).join('; ')})`,
    ).toBeGreaterThanOrEqual(99);

    // Strict P-13 handle hygiene
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });

  it('F-05: 30-case shell and offset torture corpus >= 95% feasible succeed, infeasible throw structured TopologyOperationError, 0 silent no-ops/leaks', { timeout: 60_000 }, () => {
    const corpus = generateShellTortureCorpus();
    expect(corpus.length).toBe(30);

    let feasibleTotal = 0;
    let feasibleSucceeded = 0;
    let infeasibleTotal = 0;
    let infeasibleStructuredErrors = 0;
    let silentNoOps = 0;
    let invalidSolids = 0;
    let unstructuredCrashes = 0;
    const diagnostics: string[] = [];

    for (const tc of corpus) {
      const profile = getPrecisionProfile(tc.profileId);
      if (tc.expectSuccess) {
        feasibleTotal += 1;
      } else {
        infeasibleTotal += 1;
      }

      const baseShape = createShellBaseShape(
        kernel,
        tc.baseKind,
        tc.dims,
        tc.preFilletRadiusMm,
        profile.minFeatureSizeMm,
        profile.booleanFuzzyToleranceMm,
        profile.booleanSimplifyAngularTolRad,
      );
      let resultId: ShapeId | undefined;

      try {
        const baseVol = kernel.getVolume(baseShape);
        const baseBBox = kernel.getBoundingBox(baseShape);
        const baseFaceCount = kernel.getFaceDescriptors(baseShape).length;
        const removeFaceIndices = selectShellRemoveFaces(kernel, baseShape, tc.removeRule);
        if (tc.removeRule !== 'noneClosedHollow') {
          expect(
            removeFaceIndices.length,
            `${tc.id}: expected face indices to remove for rule ${tc.removeRule}`,
          ).toBeGreaterThan(0);
        }

        const shellRes = kernel.shellShape(baseShape, removeFaceIndices, tc.thicknessMm, {
          direction: tc.direction,
          toleranceMm: profile.shellToleranceMm,
          joinType: tc.joinType,
          booleanFuzzyToleranceMm: profile.booleanFuzzyToleranceMm,
          simplifyAngularToleranceRad: profile.booleanSimplifyAngularTolRad,
        });
        resultId = shellRes.shapeId;

        const isValid = kernel.isValidShape(resultId);
        const outVol = kernel.getVolume(resultId);
        const outBBox = kernel.getBoundingBox(resultId);
        const outFaceCount = kernel.getFaceDescriptors(resultId).length;
        const volDeltaRel = Math.abs(outVol - baseVol) / Math.max(1e-9, baseVol);

        // Check for silent no-op (unchanged volume & face count)
        if (volDeltaRel <= 1e-6 && outFaceCount === baseFaceCount) {
          silentNoOps += 1;
          diagnostics.push(`${tc.id} (${tc.label}): silent no-op shell`);
          continue;
        }

        // Check geometric sanity & direction sign:
        // - Inward shell removes interior volume (0 < outVol < baseVol)
        // - Outward shell builds a hollow wall outside the original boundary (outVol > 0 and expanded bbox)
        const baseSpanSum =
          baseBBox.max[0] - baseBBox.min[0] +
          (baseBBox.max[1] - baseBBox.min[1]) +
          (baseBBox.max[2] - baseBBox.min[2]);
        const outSpanSum =
          outBBox.max[0] - outBBox.min[0] +
          (outBBox.max[1] - outBBox.min[1]) +
          (outBBox.max[2] - outBBox.min[2]);
        const dirSane =
          tc.direction === 'inward'
            ? outVol > 0 && outVol < baseVol
            : outVol > 0 && outSpanSum > baseSpanSum + tc.thicknessMm;

        if (!isValid || !Number.isFinite(outVol) || !dirSane) {
          invalidSolids += 1;
          diagnostics.push(
            `${tc.id} (${tc.label}): invalid shell (valid=${String(isValid)}, baseVol=${String(baseVol)}, outVol=${String(outVol)}, dir=${tc.direction})`,
          );
        } else if (tc.expectSuccess) {
          feasibleSucceeded += 1;
        } else {
          diagnostics.push(
            `${tc.id} (${tc.label}): infeasible collapsing shell unexpectedly succeeded (baseVol=${String(baseVol)}, outVol=${String(outVol)})`,
          );
        }
      } catch (err: unknown) {
        if (
          err instanceof TopologyOperationError &&
          (err.code === 'INVALID_SOLID_OPERATION' || err.code === 'FAULTY_EDGES')
        ) {
          if (!tc.expectSuccess) {
            infeasibleStructuredErrors += 1;
          } else {
            diagnostics.push(`${tc.id} (${tc.label}): feasible case threw ${err.code}: ${err.message}`);
          }
        } else {
          unstructuredCrashes += 1;
          diagnostics.push(
            `${tc.id} (${tc.label}): unstructured crash: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`,
          );
        }
      } finally {
        if (resultId !== undefined) {
          kernel.releaseShape(resultId);
        }
        kernel.releaseShape(baseShape);
      }
    }

    expect(feasibleTotal + infeasibleTotal).toBe(30);
    expect(silentNoOps, `Silent no-ops detected: ${diagnostics.join('; ')}`).toBe(0);
    expect(invalidSolids, `Invalid solids detected: ${diagnostics.join('; ')}`).toBe(0);
    expect(unstructuredCrashes, `Unstructured crashes detected: ${diagnostics.join('; ')}`).toBe(0);
    expect(
      infeasibleStructuredErrors,
      `Every infeasible collapsing shell must throw structured TopologyOperationError: ${diagnostics.join('; ')}`,
    ).toBe(infeasibleTotal);

    const feasibleSuccessRatePct = (feasibleSucceeded / feasibleTotal) * 100;
    expect(
      feasibleSuccessRatePct,
      `F-05 feasible success rate ${feasibleSuccessRatePct.toFixed(1)}% < 95%: ${diagnostics.join('; ')}`,
    ).toBeGreaterThanOrEqual(95);

    // Strict P-13 handle hygiene
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
