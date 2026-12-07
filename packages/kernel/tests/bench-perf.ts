import { execFileSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  createDoglegSketchSolver,
  createOcctWasmKernel,
  createRectangleSketchPrimitives,
  DocumentSession,
  getMetricSpec,
  getPrecisionProfile,
  type BRepKernel,
  type FeatureInput,
  type FilletEdgeSpec,
  type MetricResult,
  type ShapeId,
  type SketchConstraint,
  type SketchEntity,
  type SketchPointEntity,
  type Vec3,
} from '../src/index.js';

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const KERNEL_INDEX_URL = pathToFileURL(resolve(THIS_DIR, '../src/index.ts')).href;

/** Compute median of a non-empty numeric sample array. */
export function computeMedian(values: readonly number[]): number {
  if (values.length === 0) {
    throw new RangeError('computeMedian requires at least one sample');
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Compute percentile `p` in [0, 1] using linear interpolation over sorted samples. */
export function computePercentile(values: readonly number[], p: number): number {
  if (values.length === 0) {
    throw new RangeError('computePercentile requires at least one sample');
  }
  if (!Number.isFinite(p) || p < 0 || p > 1) {
    throw new RangeError(`Percentile must be in [0, 1], received ${String(p)}`);
  }
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) {
    return sorted[0]!;
  }
  const pos = p * (sorted.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) {
    return sorted[lo]!;
  }
  const frac = pos - lo;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * frac;
}

function roundMs(value: number): number {
  return Number(value.toFixed(3));
}

function assertZeroLeaks(kernel: BRepKernel, label: string): void {
  const activeCount = kernel.getActiveShapeCount();
  const wasmCount = kernel.getWasmShapeCount();
  if (activeCount !== 0 || wasmCount !== 0) {
    throw new Error(
      `[P-13 leak detected in ${label}] activeShapeCount=${activeCount}, wasmShapeCount=${wasmCount}`,
    );
  }
}

function evaluateSpecTarget(id: MetricResult['id'], value: number): boolean {
  const spec = getMetricSpec(id);
  if (spec === undefined) {
    throw new Error(`Unregistered metric id in bench-perf.ts: ${id}`);
  }
  switch (spec.comparator) {
    case 'lte':
      return value <= spec.target;
    case 'gte':
      return value >= spec.target;
    case 'eq':
      return value === spec.target;
  }
}

/**
 * Build a single connected, 1-DOF triangulated Warren truss sketch with exact `targetVars`
 * free scalar variables (targetVars must be even and >= 6).
 *
 * Every vertex is coupled in a single connected component: fixing b_0 removes 2 DOFs and
 * each added triangle vertex adds 2 variables and 2 bar-length constraints, leaving exactly
 * 1 rotational DOF around b_0 so dragging the far tip moves the entire coupled mechanism.
 */
function buildCoupledTrussSketch(targetVars: number): {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly tipPointId: string;
  readonly tipInitialX: number;
  readonly tipInitialY: number;
} {
  if (targetVars < 6 || targetVars % 2 !== 0) {
    throw new RangeError(`targetVars must be an even integer >= 6, received ${targetVars}`);
  }
  const totalPoints = targetVars / 2;
  const bottomCount = Math.ceil(totalPoints / 2);
  const topCount = totalPoints - bottomCount;
  const pitch = 10;
  const height = 10;
  const diagLen = Math.hypot(pitch / 2, height);

  const entities: SketchEntity[] = [];
  const constraints: SketchConstraint[] = [];
  const bottomIds: string[] = [];
  const topIds: string[] = [];

  for (let i = 0; i < bottomCount; i += 1) {
    const id = `b_${i}`;
    bottomIds.push(id);
    const pt: SketchPointEntity = {
      id,
      kind: 'point',
      x: i * pitch,
      y: 0,
      construction: false,
      ...(i === 0 ? { fixed: true } : {}),
    };
    entities.push(pt);
  }

  for (let i = 0; i < topCount; i += 1) {
    const id = `t_${i}`;
    topIds.push(id);
    entities.push({
      id,
      kind: 'point',
      x: i * pitch + pitch / 2,
      y: height,
      construction: false,
    });
  }

  let cSeq = 0;
  const addDistance = (a: string, b: string, value: number): void => {
    cSeq += 1;
    constraints.push({
      id: `d_${cSeq}`,
      kind: 'distance',
      driving: true,
      pointAId: a,
      targetKind: 'point',
      targetId: b,
      value,
    });
  };

  for (let i = 0; i < bottomCount - 1; i += 1) {
    addDistance(bottomIds[i]!, bottomIds[i + 1]!, pitch);
  }
  for (let i = 0; i < topCount - 1; i += 1) {
    addDistance(topIds[i]!, topIds[i + 1]!, pitch);
  }
  for (let i = 0; i < topCount; i += 1) {
    addDistance(bottomIds[i]!, topIds[i]!, diagLen);
    if (i + 1 < bottomCount) {
      addDistance(topIds[i]!, bottomIds[i + 1]!, diagLen);
    }
  }

  const tipPointId = bottomIds[bottomCount - 1]!;
  const tipInitialX = (bottomCount - 1) * pitch;
  const tipInitialY = 0;

  return { entities, constraints, tipPointId, tipInitialX, tipInitialY };
}

function countTrussBranchFlips(entities: readonly SketchEntity[]): number {
  const pts = new Map<string, SketchPointEntity>();
  for (const ent of entities) {
    if (ent.kind === 'point') {
      pts.set(ent.id, ent);
    }
  }
  let flips = 0;
  let i = 0;
  while (true) {
    const b0 = pts.get(`b_${i}`);
    const b1 = pts.get(`b_${i + 1}`);
    const t0 = pts.get(`t_${i}`);
    if (b0 === undefined || b1 === undefined || t0 === undefined) {
      break;
    }
    const cross = (b1.x - b0.x) * (t0.y - b0.y) - (b1.y - b0.y) * (t0.x - b0.x);
    if (cross <= 0) {
      flips += 1;
    }
    i += 1;
  }
  return flips;
}

function measureDragSolve(
  targetVars: number,
  warmupRuns: number,
  measuredRuns: number,
  profileId: 'machining' | 'horology' = 'machining',
): {
  readonly samples: readonly number[];
  readonly median: number;
  readonly p95: number;
  readonly maxResidual: number;
  readonly branchFlips: number;
} {
  const solver = createDoglegSketchSolver();
  const profile = getPrecisionProfile(profileId);
  const truss = buildCoupledTrussSketch(targetVars);
  const radius = truss.tipInitialX;

  let currentEntities: readonly SketchEntity[] = truss.entities;
  const samples: number[] = [];
  const totalRuns = warmupRuns + measuredRuns;
  let maxResidual = 0;
  let branchFlips = 0;

  const dTheta = 1.0 / radius; // Realistic ~1 mm tip displacement per drag frame.

  for (let run = 0; run < totalRuns; run += 1) {
    const stepAngle = (run + 1) * dTheta;
    const targetX = radius * Math.cos(stepAngle);
    const targetY = radius * Math.sin(stepAngle);

    const t0 = performance.now();
    const solved = solver.solve(currentEntities, truss.constraints, {
      profile,
      dragTarget: {
        pointId: truss.tipPointId,
        targetX,
        targetY,
      },
    });
    const elapsedMs = performance.now() - t0;

    if (!solved.converged) {
      throw new Error(
        `Drag solve (${targetVars}-var, ${profileId}) failed to converge at run ${run}: status=${solved.status}, residual=${solved.maxResidual}`,
      );
    }
    if (solved.variableCount !== targetVars) {
      throw new Error(
        `Drag solve expected ${targetVars} variables, solver reported ${solved.variableCount}`,
      );
    }

    currentEntities = solved.entities;
    if (run >= warmupRuns) {
      samples.push(roundMs(elapsedMs));
      if (solved.maxResidual > maxResidual) {
        maxResidual = solved.maxResidual;
      }
      branchFlips += countTrussBranchFlips(solved.entities);
    }
  }

  return {
    samples,
    median: roundMs(computeMedian(samples)),
    p95: roundMs(computePercentile(samples, 0.95)),
    maxResidual,
    branchFlips,
  };
}

/**
 * S-05: Drag-solve latency (p95) on 150 and 400 coupled variables.
 * Targets (ADR 011): <= 4 ms at 150; <= 16 ms at 400.
 */
function benchmarkS05DragSolve(): MetricResult {
  const res150 = measureDragSolve(150, 5, 21, 'machining');
  const res400 = measureDragSolve(400, 5, 21, 'machining');

  const value = res400.p95;
  const pass = res150.p95 <= 4 && res400.p95 <= 16;

  return {
    id: 'S-05',
    value,
    pass,
    unit: 'ms',
    samples: res400.samples,
    notes: `stat=p95; 150-var p95=${res150.p95}ms med=${res150.median}ms (<=4ms); 400-var p95=${res400.p95}ms med=${res400.median}ms (<=16ms)`,
  };
}

/**
 * S-06: Large sketch 1,000 coupled variables drag-solve latency (p95, sparse pure-TS LDL^T).
 * Targets (ADR 020): p95 <= 50 ms at 1,000 coupled vars, residual <= 1e-6 mm, 0 branch flips.
 */
export function benchmarkS06LargeSketch(): MetricResult {
  const machining = measureDragSolve(1000, 5, 21, 'machining');
  const horology = measureDragSolve(1000, 5, 21, 'horology');

  const value = Math.max(machining.p95, horology.p95);
  const worstResidual = Math.max(machining.maxResidual, horology.maxResidual);
  const totalBranchFlips = machining.branchFlips + horology.branchFlips;
  const pass =
    evaluateSpecTarget('S-06', value) &&
    worstResidual <= 1e-6 &&
    totalBranchFlips === 0;

  return {
    id: 'S-06',
    value,
    pass,
    unit: 'ms',
    samples: horology.samples,
    notes:
      `stat=p95; 1000-var machining p95=${machining.p95}ms med=${machining.median}ms res=${machining.maxResidual.toExponential(2)}mm; ` +
      `horology p95=${horology.p95}ms med=${horology.median}ms res=${horology.maxResidual.toExponential(2)}mm; ` +
      `branchFlips=${totalBranchFlips}`,
  };
}

/**
 * P-02 (Node): Kernel WASM cold initialization latency in Node (<= 800 ms).
 * Each run executes in a fresh child Node process to prevent V8 module/WASM cache reuse.
 */
function benchmarkP02NodeColdInit(): MetricResult {
  const childScript = `
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      specifier.endsWith('.js') &&
      typeof context.parentURL === 'string' &&
      context.parentURL.startsWith('file://')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsCandidate = path.resolve(parentDir, specifier.slice(0, -3) + '.ts');
      if (existsSync(tsCandidate)) {
        return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
      }
    }
    return nextResolve(specifier, context);
  },
});

const { createOcctWasmKernel } = await import(${JSON.stringify(KERNEL_INDEX_URL)});
const t0 = performance.now();
const kernel = await createOcctWasmKernel();
const elapsedMs = performance.now() - t0;
const active = kernel.getActiveShapeCount();
const wasm = kernel.getWasmShapeCount();
kernel.dispose();
if (active !== 0 || wasm !== 0) {
  throw new Error('Leak on cold init: active=' + active + ', wasm=' + wasm);
}
process.stdout.write(String(elapsedMs));
`;

  const samples: number[] = [];
  const warmupRuns = 1;
  const measuredRuns = 5;

  for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
    const raw = execFileSync(process.execPath, ['--input-type=module', '-e', childScript], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    const elapsedMs = Number(raw);
    if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) {
      throw new Error(`P-02 child process returned invalid timing: "${raw}"`);
    }
    if (run >= warmupRuns) {
      samples.push(roundMs(elapsedMs));
    }
  }

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-02',
    value: median,
    pass: evaluateSpecTarget('P-02', median),
    unit: 'ms',
    samples,
    notes: `Node cold WASM init; p95=${p95}ms`,
  };
}

/**
 * Helper: build a perforated plate with `cols * rows` rectangular through-pockets
 * yielding `6 + 4 * cols * rows` planar faces (e.g., 24x1 -> 102 faces, 25x2 -> 206 faces,
 * 31x4 -> 502 faces) via a single compound boolean cut for fast, deterministic setup.
 */
function buildPerforatedPlate(
  kernel: BRepKernel,
  cols: number,
  rows: number,
  origin: Vec3 = [0, 0, 0],
): { readonly shapeId: ShapeId; readonly faceCount: number } {
  const pocketW = 4;
  const pocketD = 4;
  const pitchX = 8;
  const pitchY = 8;
  const margin = 6;
  const plateW = cols * pitchX + margin * 2;
  const plateD = rows * pitchY + margin * 2;
  const plateH = 12;
  const fuzzyTol = getPrecisionProfile('machining').booleanFuzzyToleranceMm;

  const baseId = kernel.createBox({
    width: plateW,
    depth: plateD,
    height: plateH,
    origin,
  });

  const toolIds: ShapeId[] = [];
  let compoundId: ShapeId | null = null;
  try {
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const px = origin[0] + margin + c * pitchX + 2;
        const py = origin[1] + margin + r * pitchY + 2;
        toolIds.push(
          kernel.createBox({
            width: pocketW,
            depth: pocketD,
            height: plateH + 6,
            origin: [px, py, origin[2] - 3],
          }),
        );
      }
    }
    compoundId = kernel.makeCompound(toolIds);
    const plateId = kernel.booleanCut(baseId, [compoundId], fuzzyTol);
    const faceCount = kernel.getFaceDescriptors(plateId).length;
    return { shapeId: plateId, faceCount };
  } finally {
    if (compoundId !== null) {
      kernel.releaseShape(compoundId);
    }
    for (const tid of toolIds) {
      kernel.releaseShape(tid);
    }
    kernel.releaseShape(baseId);
  }
}

/**
 * P-03: Single feature rebuild (extrude + cut on 100-face body), p95 (<= 50 ms).
 */
function benchmarkP03SingleFeatureRebuild(kernel: BRepKernel): MetricResult {
  // 24 rectangular through-slots in a single plate -> 6 + 24*4 = 102 faces.
  const basePlate: FeatureInput = {
    kind: 'box',
    name: 'BasePlate',
    params: { width: 220, depth: 50, height: 12, origin: [0, 0, 0] },
  };
  const slotTool: FeatureInput = {
    kind: 'box',
    name: 'SlotTool',
    params: { width: 4, depth: 8, height: 20, origin: [10, 10, -4] },
  };
  const slotPattern: FeatureInput = {
    kind: 'linearPattern',
    name: 'SlotPattern',
    params: {
      targetFeatureId: 'feat-2',
      direction1: [1, 0, 0],
      count1: 24,
      spacing1: 8,
      mode: 'bodies',
      includeSeed: true,
    },
  };
  const hundredFaceBody: FeatureInput = {
    kind: 'boolean',
    name: 'Body100Faces',
    params: {
      operation: 'subtract',
      baseFeatureId: 'feat-1',
      toolFeatureIds: ['feat-3'],
    },
  };
  const rect = createRectangleSketchPrimitives([100, 30], 12, 10, {
    idPrefix: 'p03',
    fixOrigin: true,
    constrainDimensions: true,
  });
  const cutSketch: FeatureInput = {
    kind: 'sketch',
    name: 'CutSketch',
    params: {
      plane: { kind: 'origin', plane: 'XY', offset: 12 },
      entities: rect.entities,
      constraints: rect.constraints,
    },
  };
  const cutExtrude: FeatureInput = {
    kind: 'extrude',
    name: 'PocketCut',
    params: {
      sketchFeatureId: 'feat-5',
      extent: { kind: 'blind', distance: 4, direction: 'reverse' },
      operation: 'cut',
      targetFeatureIds: ['feat-4'],
    },
  };

  const session = new DocumentSession(
    kernel,
    [basePlate, slotTool, slotPattern, hundredFaceBody, cutSketch, cutExtrude],
    { documentName: 'P03Bench', precisionProfile: 'machining' },
  );

  const samples: number[] = [];
  let baseFaceCount = 0;
  try {
    session.evaluate();
    baseFaceCount = session.getFeatureFaces('feat-4').length;
    if (baseFaceCount < 100) {
      throw new Error(`P-03 expected >= 100 faces on base body, got ${baseFaceCount}`);
    }

    const warmupRuns = 1;
    const measuredRuns = 9;
    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      const nextDepth = 3 + ((run % 5) + 1) * 0.75;
      const t0 = performance.now();
      const evalRes = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: 'feat-6',
        patch: {
          kind: 'extrude',
          params: {
            sketchFeatureId: 'feat-5',
            extent: { kind: 'blind', distance: nextDepth, direction: 'reverse' },
            operation: 'cut',
            targetFeatureIds: ['feat-4'],
          },
        },
      });
      const elapsedMs = performance.now() - t0;
      if (evalRes.totalVisibleVolume <= 0) {
        throw new Error('P-03 rebuild produced non-positive volume');
      }
      if (run >= warmupRuns) {
        samples.push(roundMs(elapsedMs));
      }
    }
  } finally {
    session.dispose(false);
  }
  assertZeroLeaks(kernel, 'P-03');

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-03',
    value: p95,
    pass: evaluateSpecTarget('P-03', p95),
    unit: 'ms',
    samples,
    notes: `stat=p95; med=${median}ms; baseFaces=${baseFaceCount}`,
  };
}

/**
 * Build a deterministic 100-feature parametric part combining base plate, datum planes,
 * sketches, extrude joins/cuts, and independent parametric bosses totaling exactly 100 features.
 */
function build100FeaturePartInputs(): readonly FeatureInput[] {
  const features: FeatureInput[] = [];

  // feat-1: base structural rail (500 x 80 x 12)
  features.push({
    kind: 'box',
    name: 'BaseRail',
    params: { width: 500, depth: 80, height: 12, origin: [0, 0, 0] },
  });

  // feat-2..feat-51: 25 sketch + extrude pairs (12 bosses joined, 13 standalone pads / ribs)
  // Keeping chained booleans on the main rail realistic (10 chained ops) + 15 multi-body parametric
  // sketch/extrude features + datum planes + primitives = 100 parametric features total.
  let currentRailId = 'feat-1';
  for (let i = 0; i < 10; i += 1) {
    const sketchNum = features.length + 1;
    const sketchId = `feat-${sketchNum}`;
    const rect = createRectangleSketchPrimitives([12 + i * 44, 12], 20, 16, {
      idPrefix: `rail-${i + 1}`,
      fixOrigin: true,
      constrainDimensions: true,
    });
    features.push({
      kind: 'sketch',
      name: `RailSketch_${i + 1}`,
      params: {
        plane: { kind: 'origin', plane: 'XY', offset: 12 },
        entities: rect.entities,
        constraints: rect.constraints,
      },
    });
    const extrudeId = `feat-${features.length + 1}`;
    const isCut = i % 2 === 1;
    features.push({
      kind: 'extrude',
      name: isCut ? `RailPocket_${i + 1}` : `RailBoss_${i + 1}`,
      params: {
        sketchFeatureId: sketchId,
        extent: {
          kind: 'blind',
          distance: isCut ? 6 : 8,
          direction: isCut ? 'reverse' : 'normal',
        },
        operation: isCut ? 'cut' : 'join',
        targetFeatureIds: [currentRailId],
      },
    });
    currentRailId = extrudeId;
  }

  // feat-22..feat-41: 10 offset datum planes + 10 datum axes (20 features)
  for (let i = 0; i < 10; i += 1) {
    features.push({
      kind: 'datumPlane',
      name: `StationPlane_${i + 1}`,
      params: {
        definition: {
          kind: 'offsetFromPlane',
          basePlane: { kind: 'origin', plane: 'YZ' },
          offset: 25 + i * 45,
        },
      },
    });
    features.push({
      kind: 'datumAxis',
      name: `StationAxis_${i + 1}`,
      params: {
        definition: {
          kind: 'twoPoints',
          start: [25 + i * 45, 0, 6],
          end: [25 + i * 45, 80, 6],
        },
      },
    });
  }

  // feat-42..feat-81: 20 sketch + new-body extrude brackets (40 features)
  for (let i = 0; i < 20; i += 1) {
    const sketchId = `feat-${features.length + 1}`;
    const rect = createRectangleSketchPrimitives(
      [10 + (i % 10) * 48, 42 + Math.floor(i / 10) * 20],
      14,
      12,
      {
        idPrefix: `brk-${i + 1}`,
        fixOrigin: true,
        constrainDimensions: true,
      },
    );
    features.push({
      kind: 'sketch',
      name: `BracketSketch_${i + 1}`,
      params: {
        plane: { kind: 'origin', plane: 'XY', offset: 12 },
        entities: rect.entities,
        constraints: rect.constraints,
      },
    });
    features.push({
      kind: 'extrude',
      name: `BracketPad_${i + 1}`,
      params: {
        sketchFeatureId: sketchId,
        extent: {
          kind: 'blind',
          distance: 5 + (i % 4),
          direction: 'normal',
        },
        operation: 'new',
      },
    });
  }

  // feat-82..feat-99: 18 parametric cylinder/box sub-components
  for (let i = 0; i < 18; i += 1) {
    if (i % 2 === 0) {
      features.push({
        kind: 'cylinder',
        name: `Pin_${i + 1}`,
        params: {
          radius: 3,
          height: 10,
          origin: [15 + i * 26, 70, 12],
        },
      });
    } else {
      features.push({
        kind: 'box',
        name: `Block_${i + 1}`,
        params: {
          width: 8,
          depth: 8,
          height: 6,
          origin: [15 + i * 26, 66, 12],
        },
      });
    }
  }

  // feat-100: final editable parametric boss on the rail (reused by P-05)
  features.push({
    kind: 'box',
    name: 'FinalCap',
    params: { width: 20, depth: 20, height: 10, origin: [470, 30, 12] },
  });

  if (features.length !== 100) {
    throw new Error(`Expected exactly 100 features, constructed ${features.length}`);
  }
  return features;
}

/**
 * P-04: Full rebuild of 100-feature parametric part (<= 3000 ms).
 */
function benchmarkP04Full100FeatureRebuild(kernel: BRepKernel): MetricResult {
  const inputs = build100FeaturePartInputs();
  const warmupRuns = 1;
  const measuredRuns = 5;
  const samples: number[] = [];

  for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
    const session = new DocumentSession(kernel, inputs, {
      documentName: 'P04Bench100',
      precisionProfile: 'machining',
    });
    try {
      const t0 = performance.now();
      const evaluated = session.evaluate();
      const elapsedMs = performance.now() - t0;
      if (evaluated.featureCount !== 100 || evaluated.totalVisibleVolume <= 0) {
        throw new Error(
          `P-04 invalid evaluation: features=${evaluated.featureCount}, vol=${evaluated.totalVisibleVolume}`,
        );
      }
      if (run >= warmupRuns) {
        samples.push(roundMs(elapsedMs));
      }
    } finally {
      session.dispose(false);
    }
    assertZeroLeaks(kernel, `P-04 run ${run}`);
  }

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-04',
    value: median,
    pass: evaluateSpecTarget('P-04', median),
    unit: 'ms',
    samples,
    notes: `100 features cold rebuild; p95=${p95}ms`,
  };
}

/**
 * P-05: Edit last feature with warm evaluation cache (<= 100 ms).
 */
function benchmarkP05WarmCacheLastFeatureEdit(kernel: BRepKernel): MetricResult {
  const inputs = build100FeaturePartInputs();
  const session = new DocumentSession(kernel, inputs, {
    documentName: 'P05BenchWarmEdit',
    precisionProfile: 'machining',
  });

  const samples: number[] = [];
  try {
    const initial = session.evaluate();
    const lastId = initial.features[initial.features.length - 1]!.id;
    const warmupRuns = 1;
    const measuredRuns = 9;

    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      const height = 10 + ((run % 5) + 1) * 2;
      const t0 = performance.now();
      const res = session.execute({
        type: 'UPDATE_FEATURE',
        featureId: lastId,
        patch: {
          kind: 'box',
          params: { width: 20, depth: 20, height, origin: [470, 30, 12] },
        },
      });
      const elapsedMs = performance.now() - t0;
      if (res.featureCount !== 100) {
        throw new Error(`P-05 expected 100 features, got ${res.featureCount}`);
      }
      if (run >= warmupRuns) {
        samples.push(roundMs(elapsedMs));
      }
    }
  } finally {
    session.dispose(false);
  }
  assertZeroLeaks(kernel, 'P-05');

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-05',
    value: median,
    pass: evaluateSpecTarget('P-05', median),
    unit: 'ms',
    samples,
    notes: `100-feature warm edit feat-100; p95=${p95}ms`,
  };
}

/**
 * P-06: Fillet 50 edges on 200-face solid body (<= 1000 ms).
 */
function benchmarkP06Fillet50Edges(kernel: BRepKernel): MetricResult {
  const minFeatureSizeMm = getPrecisionProfile('machining').minFeatureSizeMm;
  const { shapeId: bodyId, faceCount } = buildPerforatedPlate(kernel, 25, 2);
  const samples: number[] = [];

  try {
    if (faceCount < 200) {
      throw new Error(`P-06 expected >= 200 faces, got ${faceCount}`);
    }
    const allEdges = kernel.getEdgeDescriptors(bodyId);
    // Select 50 vertical pocket/outer edges (parallel to Z, non-seam).
    const verticalEdges = allEdges.filter(
      (e) => !e.isSeam && Math.abs(e.tangent[2]) > 0.99 && e.length > 5,
    );
    if (verticalEdges.length < 50) {
      throw new Error(`P-06 expected >= 50 vertical edges, found ${verticalEdges.length}`);
    }

    // Pick 1 vertical edge per pocket (spaced every 4th edge so fillets never collide) plus outer corners.
    const selected: FilletEdgeSpec[] = [];
    for (let i = 0; i < verticalEdges.length && selected.length < 50; i += 4) {
      selected.push({ edgeIndex: verticalEdges[i]!.edgeIndex, radius: 0.5 });
    }
    for (let i = 1; i < verticalEdges.length && selected.length < 50; i += 4) {
      selected.push({ edgeIndex: verticalEdges[i]!.edgeIndex, radius: 0.5 });
    }
    if (selected.length !== 50) {
      throw new Error(`P-06 expected 50 selected edges, got ${selected.length}`);
    }

    const warmupRuns = 1;
    const measuredRuns = 5;
    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      const t0 = performance.now();
      const result = kernel.filletShape(bodyId, selected, minFeatureSizeMm);
      const elapsedMs = performance.now() - t0;
      try {
        if (!kernel.isValidShape(result.shapeId)) {
          throw new Error(`P-06 filleted solid failed isValidShape at run ${run}`);
        }
      } finally {
        kernel.releaseShape(result.shapeId);
      }
      if (run >= warmupRuns) {
        samples.push(roundMs(elapsedMs));
      }
    }
  } finally {
    kernel.releaseShape(bodyId);
  }
  assertZeroLeaks(kernel, 'P-06');

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-06',
    value: median,
    pass: evaluateSpecTarget('P-06', median),
    unit: 'ms',
    samples,
    notes: `50 edges on ${faceCount}-face solid; p95=${p95}ms`,
  };
}

/**
 * P-07: Boolean operation between two ~500-face bodies (<= 500 ms).
 */
function benchmarkP07Boolean500FaceBodies(kernel: BRepKernel): MetricResult {
  const fuzzyTol = getPrecisionProfile('machining').booleanFuzzyToleranceMm;
  // 31 x 4 = 124 pockets -> 6 + 124*4 = 502 faces per body.
  const bodyA = buildPerforatedPlate(kernel, 31, 4, [0, 0, 0]);
  const bodyB = buildPerforatedPlate(kernel, 31, 4, [2, 2, 6]);
  const samples: number[] = [];

  try {
    if (bodyA.faceCount < 480 || bodyB.faceCount < 480) {
      throw new Error(
        `P-07 expected ~500-face bodies, got ${bodyA.faceCount} and ${bodyB.faceCount}`,
      );
    }

    const warmupRuns = 1;
    const measuredRuns = 5;
    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      const t0 = performance.now();
      const fusedId = kernel.booleanFuse(bodyA.shapeId, [bodyB.shapeId], fuzzyTol);
      const elapsedMs = performance.now() - t0;
      try {
        if (!kernel.isValidShape(fusedId)) {
          throw new Error(`P-07 boolean union failed isValidShape at run ${run}`);
        }
      } finally {
        kernel.releaseShape(fusedId);
      }
      if (run >= warmupRuns) {
        samples.push(roundMs(elapsedMs));
      }
    }
  } finally {
    kernel.releaseShape(bodyA.shapeId);
    kernel.releaseShape(bodyB.shapeId);
  }
  assertZeroLeaks(kernel, 'P-07');

  const median = roundMs(computeMedian(samples));
  const p95 = roundMs(computePercentile(samples, 0.95));

  return {
    id: 'P-07',
    value: median,
    pass: evaluateSpecTarget('P-07', median),
    unit: 'ms',
    samples,
    notes: `union ${bodyA.faceCount}-face + ${bodyB.faceCount}-face; p95=${p95}ms`,
  };
}

/**
 * P-08: Tessellation throughput (triangles/sec, comparator `gte`, unit `tri/s`).
 * Constructs fresh curved solids per run (outside the timer) so OCCT's per-shape
 * Poly_Triangulation cache cannot inflate runs 2..N.
 */
function benchmarkP08TessellationThroughput(kernel: BRepKernel): MetricResult {
  const tessOpts = {
    linearDeflection: 0.02,
    angularDeflection: 0.15,
  };
  const warmupRuns = 1;
  const measuredRuns = 5;
  const samples: number[] = [];
  let lastTriCount = 0;

  for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
    const parts: ShapeId[] = [];
    let compoundId: ShapeId | null = null;
    try {
      // Fresh curved solids (spheres + tori + cylinders) -> substantial triangle count per run.
      for (let i = 0; i < 4; i += 1) {
        parts.push(kernel.createSphere({ radius: 25, origin: [i * 60, 0, 0] }));
        parts.push(kernel.createTorus({ majorRadius: 20, minorRadius: 6, origin: [i * 60, 60, 0] }));
        parts.push(kernel.createCylinder({ radius: 15, height: 40, origin: [i * 60, 120, 0] }));
      }
      compoundId = kernel.makeCompound(parts);

      const t0 = performance.now();
      const mesh = kernel.tessellate(compoundId, tessOpts);
      const elapsedSec = (performance.now() - t0) / 1000;

      if (mesh.triangleCount <= 0 || elapsedSec <= 0) {
        throw new Error(
          `P-08 invalid tessellation result: tris=${mesh.triangleCount}, elapsedSec=${elapsedSec}`,
        );
      }
      lastTriCount = mesh.triangleCount;
      const triPerSec = Math.round(mesh.triangleCount / elapsedSec);
      if (run >= warmupRuns) {
        samples.push(triPerSec);
      }
    } finally {
      if (compoundId !== null) {
        kernel.releaseShape(compoundId);
      }
      for (const partId of parts) {
        kernel.releaseShape(partId);
      }
    }
    assertZeroLeaks(kernel, `P-08 run ${run}`);
  }

  const median = Math.round(computeMedian(samples));
  const p05 = Math.round(computePercentile(samples, 0.05));

  return {
    id: 'P-08',
    value: median,
    pass: evaluateSpecTarget('P-08', median),
    unit: 'tri/s',
    samples,
    notes: `${lastTriCount} tris/run; p05=${p05} tri/s`,
  };
}

/**
 * P-16: Undo / redo latency with warm cache (<= 50 ms).
 */
function benchmarkP16WarmUndoRedo(kernel: BRepKernel): MetricResult {
  const inputs = build100FeaturePartInputs().slice(0, 40);
  const session = new DocumentSession(kernel, inputs, {
    documentName: 'P16BenchUndoRedo',
    precisionProfile: 'machining',
  });

  const undoSamples: number[] = [];
  const redoSamples: number[] = [];
  const allSamples: number[] = [];

  try {
    const initial = session.evaluate();
    const lastFeature = initial.features[initial.features.length - 1]!;
    // Push one reversible mutation onto the undo stack while all 40 features are warm-cached.
    session.execute({
      type: 'TOGGLE_FEATURE_VISIBILITY',
      featureId: lastFeature.id,
    });
    // Also add a geometric edit on a second reversible command for a real warm-cache undo/redo test.
    session.execute({
      type: 'ADD_FEATURE',
      feature: {
        kind: 'box',
        name: 'UndoRedoCap',
        params: { width: 15, depth: 15, height: 10, origin: [460, 10, 12] },
      },
    });

    const warmupRuns = 1;
    const measuredRuns = 5;
    for (let run = 0; run < warmupRuns + measuredRuns; run += 1) {
      const tUndo0 = performance.now();
      const undone = session.undo();
      const undoMs = performance.now() - tUndo0;

      const tRedo0 = performance.now();
      const redone = session.redo();
      const redoMs = performance.now() - tRedo0;

      if (undone.featureCount !== 40 || redone.featureCount !== 41) {
        throw new Error(
          `P-16 unexpected feature counts after undo/redo: ${undone.featureCount}/${redone.featureCount}`,
        );
      }

      if (run >= warmupRuns) {
        const u = roundMs(undoMs);
        const r = roundMs(redoMs);
        undoSamples.push(u);
        redoSamples.push(r);
        allSamples.push(u, r);
      }
    }
  } finally {
    session.dispose(false);
  }
  assertZeroLeaks(kernel, 'P-16');

  const median = roundMs(computeMedian(allSamples));
  const p95 = roundMs(computePercentile(allSamples, 0.95));
  const undoMed = roundMs(computeMedian(undoSamples));
  const redoMed = roundMs(computeMedian(redoSamples));

  return {
    id: 'P-16',
    value: median,
    pass: evaluateSpecTarget('P-16', median),
    unit: 'ms',
    samples: allSamples,
    notes: `undo med=${undoMed}ms; redo med=${redoMed}ms; p95=${p95}ms`,
  };
}

/**
 * Execute all timed performance benchmarks (S-05, S-06, P-02 Node, P-03..P-08, P-16).
 * Enforces 1 warm-up + >= 5 measured runs and P-13 zero shape-handle leaks on teardown.
 */
export async function runTimedPerfBenchmarks(): Promise<readonly MetricResult[]> {
  const results: MetricResult[] = [];

  // 1. Pure-TS 2D sketch solver drag latency (no WASM kernel needed)
  results.push(benchmarkS05DragSolve());
  results.push(benchmarkS06LargeSketch());

  // 2. Cold WASM initialization in isolated Node child processes
  results.push(benchmarkP02NodeColdInit());

  // 3. Shared OCCT WASM kernel for B-Rep & DocumentSession benchmarks (strict P-13 leak check after every benchmark)
  const kernel = await createOcctWasmKernel();
  try {
    assertZeroLeaks(kernel, 'initial');
    results.push(benchmarkP03SingleFeatureRebuild(kernel));
    results.push(benchmarkP04Full100FeatureRebuild(kernel));
    results.push(benchmarkP05WarmCacheLastFeatureEdit(kernel));
    results.push(benchmarkP06Fillet50Edges(kernel));
    results.push(benchmarkP07Boolean500FaceBodies(kernel));
    results.push(benchmarkP08TessellationThroughput(kernel));
    results.push(benchmarkP16WarmUndoRedo(kernel));
    assertZeroLeaks(kernel, 'final');
  } finally {
    kernel.dispose();
  }

  return results;
}
