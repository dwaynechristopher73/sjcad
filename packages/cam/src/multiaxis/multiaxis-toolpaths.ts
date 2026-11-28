/**
 * Headless Multi-Axis CAM Toolpath Strategies (`M7.2`, `C-01`, `C-04`, `C-08`, `R11` §4.1.2):
 * `4-axis-indexed`, `3plus2-positional`, `5-axis-swarf`, and `5-axis-surface`.
 */

import type { BRepKernel, ShapeId, Vec3 } from '@sjcad/kernel';
import {
  CamValidationError,
  validateCamToolDefinition,
  validateNonNegativeFinite,
  validatePositiveStep,
  type CamToolDefinition,
} from '../library/tool-library.js';
import {
  computeToolpathMetrics,
  type CamAxisTier,
  type CamMachineKinematicsConfig,
  type CamOperationResult,
  type CamRotaryAxisName,
  type CamSetupSpec,
  type CamStrategyKind,
  type CamWcsFrame,
  type ToolpathMove,
} from '../ir/cam-ir.js';
import {
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  angleDegBetweenUnitAxes,
  decomposeTiltedWorkplane,
  normalizeUnitVec3,
  slerpUnitVec3,
  subdivideAndSolveFiveAxisMoves,
} from '../kinematics/multiaxis-kinematics.js';
import type { HolderCollisionDetector } from '../sim/tridexel-collision.js';

const D2R = Math.PI / 180;
const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

function rotateVec(v: Vec3, k: Vec3, rad: number): Vec3 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const kv = dot3(k, v);
  const kxv = cross3(k, v);
  return [
    v[0] * c + kxv[0] * s + k[0] * kv * (1 - c),
    v[1] * c + kxv[1] * s + k[1] * kv * (1 - c),
    v[2] * c + kxv[2] * s + k[2] * kv * (1 - c),
  ];
}

function toWcsPt(p: Vec3, f: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'>): Vec3 {
  return [
    f.originMm[0] + p[0] * f.xAxis[0] + p[1] * f.yAxis[0] + p[2] * f.zAxis[0],
    f.originMm[1] + p[0] * f.xAxis[1] + p[1] * f.yAxis[1] + p[2] * f.zAxis[1],
    f.originMm[2] + p[0] * f.xAxis[2] + p[1] * f.yAxis[2] + p[2] * f.zAxis[2],
  ];
}

function toWcsVec(v: Vec3, f: Pick<CamWcsFrame, 'xAxis' | 'yAxis' | 'zAxis'>): Vec3 {
  return [
    v[0] * f.xAxis[0] + v[1] * f.yAxis[0] + v[2] * f.zAxis[0],
    v[0] * f.xAxis[1] + v[1] * f.yAxis[1] + v[2] * f.zAxis[1],
    v[0] * f.xAxis[2] + v[1] * f.yAxis[2] + v[2] * f.zAxis[2],
  ];
}

function preamble(comment: string, setup: CamSetupSpec, tool: CamToolDefinition): ToolpathMove[] {
  return [
    { kind: 'comment', text: comment },
    { kind: 'wcs', gCodeOffset: setup.wcs.gCodeOffset },
    {
      kind: 'tool-change',
      toolNumber: tool.toolNumber,
      lengthOffsetRegister: tool.lengthOffsetRegister,
      diameterOffsetRegister: tool.diameterOffsetRegister,
      toolName: tool.name,
    },
    { kind: 'spindle', state: 'cw', rpm: tool.defaultSpindleRpm },
    { kind: 'coolant', mode: tool.defaultCoolant },
  ];
}

function emitWorkplaneBracketedOperation(
  operationId: string,
  name: string,
  comment: string,
  strategy: CamStrategyKind,
  axisTier: CamAxisTier,
  tool: CamToolDefinition,
  setup: CamSetupSpec,
  kinematics: CamMachineKinematicsConfig,
  frame: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'>,
  localMoves: readonly ToolpathMove[],
): CamOperationResult {
  const decomp = decomposeTiltedWorkplane(frame, kinematics);
  const rotTag = {
    ...(decomp.rotaryDeg.aDeg !== undefined ? { aDeg: decomp.rotaryDeg.aDeg } : {}),
    ...(decomp.rotaryDeg.bDeg !== undefined ? { bDeg: decomp.rotaryDeg.bDeg } : {}),
    ...(decomp.rotaryDeg.cDeg !== undefined ? { cAxisDeg: decomp.rotaryDeg.cDeg } : {}),
  };
  const moves: ToolpathMove[] = [
    ...preamble(comment, setup, tool),
    { kind: 'rapid', target: [decomp.originMm[0], decomp.originMm[1], setup.clearanceZMm], toolAxis: [0, 0, 1] },
    {
      kind: 'workplane',
      mode: 'activate',
      originMm: decomp.originMm,
      xAxis: decomp.xAxis,
      yAxis: decomp.yAxis,
      zAxis: decomp.zAxis,
      eulerZYZDeg: decomp.eulerZYZDeg,
      eulerXYZDeg: decomp.eulerXYZDeg,
      rotaryDeg: decomp.rotaryDeg,
    },
  ];
  for (const m of localMoves) {
    if (m.kind === 'rapid') {
      moves.push({ kind: 'rapid', target: toWcsPt(m.target, decomp), toolAxis: decomp.zAxis, ...rotTag });
    } else if (m.kind === 'linear') {
      moves.push({
        kind: 'linear',
        target: toWcsPt(m.target, decomp),
        feedMmPerMin: m.feedMmPerMin,
        role: m.role,
        toolAxis: decomp.zAxis,
        ...rotTag,
      });
    } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
      moves.push({
        ...m,
        target: toWcsPt(m.target, decomp),
        centerOffset: toWcsVec(m.centerOffset, decomp),
      });
    } else if (m.kind === 'drill-cycle') {
      moves.push({ ...m, target: toWcsPt(m.target, decomp) });
    }
  }
  moves.push(
    {
      kind: 'workplane',
      mode: 'cancel',
      originMm: setup.wcs.originMm,
      xAxis: setup.wcs.xAxis,
      yAxis: setup.wcs.yAxis,
      zAxis: setup.wcs.zAxis,
    },
    { kind: 'rapid', target: [decomp.originMm[0], decomp.originMm[1], setup.clearanceZMm], toolAxis: [0, 0, 1] },
  );
  return {
    operationId,
    name,
    strategy,
    axisTier,
    tool,
    moves,
    ...computeToolpathMetrics(moves, kinematics.maxRapidMmPerMin),
    maxEngagementAngleDeg: 0,
    maxAxisStepDeg: 0,
    diagnostics: [],
  };
}

/** Options for `generateIndexed4AxisOperation` (`4-axis-indexed`). */
export interface Indexed4AxisOptions {
  readonly operationId: string;
  readonly name: string;
  readonly tool: CamToolDefinition;
  readonly setup: CamSetupSpec;
  readonly kinematics: CamMachineKinematicsConfig;
  readonly indexAngleDeg: number;
  readonly rotaryAxis?: CamRotaryAxisName | undefined;
  readonly originMm?: Vec3 | undefined;
  readonly localMoves: readonly ToolpathMove[];
}

/** Generate a `4-axis-indexed` (`3+1`) operation around `A`/`B`/`C` with safe workplane brackets. */
export function generateIndexed4AxisOperation(options: Indexed4AxisOptions): CamOperationResult {
  validateCamToolDefinition(options.tool);
  if (!Number.isFinite(options.indexAngleDeg)) {
    throw new CamValidationError('INVALID_OPERATION', 'indexAngleDeg must be finite.', 'indexAngleDeg');
  }
  const axisName: CamRotaryAxisName =
    options.rotaryAxis ??
    (options.kinematics.topology === '4-axis-b' ? 'B' : options.kinematics.topology === '4-axis-c' ? 'C' : 'A');
  const av: Vec3 = axisName === 'A' ? [1, 0, 0] : axisName === 'B' ? [0, 1, 0] : [0, 0, 1];
  const rad = -options.indexAngleDeg * D2R;
  const frame: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'> = {
    originMm: options.originMm ?? options.setup.wcs.originMm,
    xAxis: normalizeUnitVec3(rotateVec([1, 0, 0], av, rad), 'indexed.xAxis'),
    yAxis: normalizeUnitVec3(rotateVec([0, 1, 0], av, rad), 'indexed.yAxis'),
    zAxis: normalizeUnitVec3(rotateVec([0, 0, 1], av, rad), 'indexed.zAxis'),
  };
  return emitWorkplaneBracketedOperation(
    options.operationId,
    options.name,
    `${options.name} (4-axis indexed ${axisName}=${options.indexAngleDeg.toFixed(3)} deg)`,
    '4-axis-indexed',
    '4-axis-indexed',
    options.tool,
    options.setup,
    options.kinematics,
    frame,
    options.localMoves,
  );
}

/** Options for `generateTiltedWorkplane3Plus2Operation` (`3plus2-positional`). */
export interface TiltedWorkplane3Plus2Options {
  readonly operationId: string;
  readonly name: string;
  readonly tool: CamToolDefinition;
  readonly setup: CamSetupSpec;
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
  readonly workplaneFrame: Pick<CamWcsFrame, 'originMm' | 'xAxis' | 'yAxis' | 'zAxis'>;
  readonly localMoves: readonly ToolpathMove[];
}

/** Generate a `3plus2-positional` tilted-workplane operation (`G68.2`/`CYCLE800`/`PLANE SPATIAL`). */
export function generateTiltedWorkplane3Plus2Operation(options: TiltedWorkplane3Plus2Options): CamOperationResult {
  validateCamToolDefinition(options.tool);
  const kin = options.kinematics ?? options.setup.kinematics ?? DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS;
  return emitWorkplaneBracketedOperation(
    options.operationId,
    options.name,
    `${options.name} (3+2 tilted workplane)`,
    '3plus2-positional',
    '5-axis-simultaneous',
    options.tool,
    options.setup,
    kin,
    options.workplaneFrame,
    options.localMoves,
  );
}

/** Options for `generate5AxisSwarfToolpath` (`5-axis-swarf`). */
export interface FiveAxisSwarfOptions {
  readonly operationId: string;
  readonly name: string;
  readonly tool: CamToolDefinition;
  readonly setup: CamSetupSpec;
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
  readonly rulingCount?: number | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly bottomOverhangMm?: number | undefined;
  readonly leadDistanceMm?: number | undefined;
  readonly maxAxisStepDeg?: number | undefined;
  readonly straightnessToleranceMm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly tcpcEnabled?: boolean | undefined;
}

/** Extended swarf operation result including analytic ruling & contact metrology. */
export interface SwarfOperationResult extends CamOperationResult {
  readonly maxRulingStraightnessErrMm: number;
  readonly maxAnalyticContactErrMm: number;
  readonly rulingSampleCount: number;
}

/** Generate a `5-axis-swarf` flank-milling toolpath directly from exact OCCT ruled B-Rep faces. */
export function generate5AxisSwarfToolpath(
  kernel: BRepKernel,
  shapeId: ShapeId,
  faceIndices: readonly number[],
  options: FiveAxisSwarfOptions,
): SwarfOperationResult {
  validateCamToolDefinition(options.tool);
  if (faceIndices.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', '5-axis swarf requires >= 1 faceIndex.', 'faceIndices');
  }
  const rulingCount = Math.max(4, Math.floor(options.rulingCount ?? 90));
  const stockToLeaveMm = options.stockToLeaveMm ?? 0;
  const overhang = options.bottomOverhangMm ?? 0;
  const leadDist = options.leadDistanceMm ?? Math.max(2, options.tool.diameterMm * 0.5);
  const straightTol = options.straightnessToleranceMm ?? 0.02;
  validateNonNegativeFinite('stockToLeaveMm', stockToLeaveMm);
  validateNonNegativeFinite('bottomOverhangMm', overhang);
  validatePositiveStep('leadDistanceMm', leadDist);

  const kin = options.kinematics ?? options.setup.kinematics ?? DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS;
  const maxStep = Math.min(options.maxAxisStepDeg ?? kin.maxAxisStepDeg, kin.maxAxisStepDeg);
  const feed = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;
  const rOff = options.tool.diameterMm * 0.5 + stockToLeaveMm;

  const rawMoves: ToolpathMove[] = [
    ...preamble(`${options.name} (5-axis swarf)`, options.setup, options.tool),
    { kind: 'rtcp', enabled: true, lengthOffsetRegister: options.tool.lengthOffsetRegister },
  ];
  const diagnostics: string[] = [];
  let maxStraightErr = 0;
  let maxContactErr = 0;
  let totalRulings = 0;

  for (const fi of faceIndices) {
    const uv = kernel.getFaceUvBounds(shapeId, fi);
    const uM = 0.5 * (uv.uMin + uv.uMax);
    const vM = 0.5 * (uv.vMin + uv.vMax);
    const lineErr = (a: Vec3, q: Vec3, m: Vec3, b: Vec3): number =>
      dist3(m, [0.5 * (a[0] + b[0]), 0.5 * (a[1] + b[1]), 0.5 * (a[2] + b[2])]) +
      dist3(q, [0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1], 0.75 * a[2] + 0.25 * b[2]]);
    const errV = lineErr(
      kernel.getFacePointOnSurface(shapeId, uM, uv.vMin, fi),
      kernel.getFacePointOnSurface(shapeId, uM, uv.vMin + 0.25 * (uv.vMax - uv.vMin), fi),
      kernel.getFacePointOnSurface(shapeId, uM, vM, fi),
      kernel.getFacePointOnSurface(shapeId, uM, uv.vMax, fi),
    );
    const errU = lineErr(
      kernel.getFacePointOnSurface(shapeId, uv.uMin, vM, fi),
      kernel.getFacePointOnSurface(shapeId, uv.uMin + 0.25 * (uv.uMax - uv.uMin), vM, fi),
      kernel.getFacePointOnSurface(shapeId, uM, vM, fi),
      kernel.getFacePointOnSurface(shapeId, uv.uMax, vM, fi),
    );
    const isV = errV <= errU;
    const [fMin, fMax, rMin, rMax] = isV ? [uv.uMin, uv.uMax, uv.vMin, uv.vMax] : [uv.vMin, uv.vMax, uv.uMin, uv.uMax];
    const rMid = 0.5 * (rMin + rMax);
    const pt = (f: number, r: number): Vec3 =>
      isV ? kernel.getFacePointOnSurface(shapeId, f, r, fi) : kernel.getFacePointOnSurface(shapeId, r, f, fi);
    const nrm = (f: number, r: number): Vec3 =>
      isV ? kernel.getFaceSurfaceNormal(shapeId, f, r, fi) : kernel.getFaceSurfaceNormal(shapeId, r, f, fi);

    const rulings: { p0: Vec3; p1: Vec3; ax: Vec3; n: Vec3 }[] = [];
    let maxH = 0;
    for (let i = 0; i <= rulingCount; i += 1) {
      const fVal = fMin + (i / rulingCount) * (fMax - fMin);
      let p0 = pt(fVal, rMin);
      const pm = pt(fVal, rMid);
      let p1 = pt(fVal, rMax);
      let d: Vec3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const h = Math.hypot(d[0], d[1], d[2]);
      if (h < 1e-6) continue;
      if (d[2] < 0) { [p0, p1] = [p1, p0]; d = [-d[0], -d[1], -d[2]]; }
      const ax: Vec3 = [d[0] / h, d[1] / h, d[2] / h];
      const se = dist3(pm, [0.5 * (p0[0] + p1[0]), 0.5 * (p0[1] + p1[1]), 0.5 * (p0[2] + p1[2])]);
      if (se > maxStraightErr) maxStraightErr = se;
      if (h > maxH) maxH = h;
      const rn = nrm(fVal, rMid);
      const nd = dot3(rn, ax);
      const n = normalizeUnitVec3([rn[0] - nd * ax[0], rn[1] - nd * ax[1], rn[2] - nd * ax[2]], 'swarf.normal');
      rulings.push({ p0, p1, ax, n });
    }
    if (rulings.length < 2) continue;
    totalRulings += rulings.length;
    if (maxStraightErr > straightTol) {
      diagnostics.push(`Face ${String(fi)} straightness ${maxStraightErr.toFixed(4)} mm > ${straightTol.toFixed(4)} mm.`);
    }

    const passes = Math.max(1, Math.ceil(maxH / Math.max(0.5, options.tool.fluteLengthMm * 0.9)));
    const tipAt = (r: { p0: Vec3; p1: Vec3; ax: Vec3; n: Vec3 }, frac: number, extraN: number): Vec3 => [
      r.p0[0] + (r.p1[0] - r.p0[0]) * frac + (rOff + extraN) * r.n[0] - overhang * r.ax[0],
      r.p0[1] + (r.p1[1] - r.p0[1]) * frac + (rOff + extraN) * r.n[1] - overhang * r.ax[1],
      r.p0[2] + (r.p1[2] - r.p0[2]) * frac + (rOff + extraN) * r.n[2] - overhang * r.ax[2],
    ];

    for (let pass = 0; pass < passes; pass += 1) {
      const frac = 1 - (pass + 1) / passes;
      const leadIn = tipAt(rulings[0]!, frac, leadDist);
      rawMoves.push(
        { kind: 'rapid', target: [leadIn[0], leadIn[1], options.setup.clearanceZMm], toolAxis: rulings[0]!.ax },
        { kind: 'linear', target: leadIn, feedMmPerMin: options.tool.defaultPlungeFeedMmPerMin, role: 'lead-in', toolAxis: rulings[0]!.ax },
      );
      for (const r of rulings) {
        const tip = tipAt(r, frac, 0);
        const rel: Vec3 = [0.5 * (r.p0[0] + r.p1[0]) - tip[0], 0.5 * (r.p0[1] + r.p1[1]) - tip[1], 0.5 * (r.p0[2] + r.p1[2]) - tip[2]];
        const axProj = dot3(rel, r.ax);
        const perp = Math.hypot(rel[0] - axProj * r.ax[0], rel[1] - axProj * r.ax[1], rel[2] - axProj * r.ax[2]);
        const ce = Math.abs(perp - rOff);
        if (ce > maxContactErr) maxContactErr = ce;
        rawMoves.push({ kind: 'linear', target: tip, feedMmPerMin: feed, role: 'cut', toolAxis: r.ax });
      }
      const last = rulings[rulings.length - 1]!;
      const leadOut = tipAt(last, frac, leadDist);
      rawMoves.push(
        { kind: 'linear', target: leadOut, feedMmPerMin: feed, role: 'lead-out', toolAxis: last.ax },
        { kind: 'rapid', target: [leadOut[0], leadOut[1], options.setup.clearanceZMm], toolAxis: last.ax },
      );
    }
  }

  rawMoves.push({ kind: 'rtcp', enabled: false });
  const solved = subdivideAndSolveFiveAxisMoves(rawMoves, kin, {
    maxAxisStepDeg: maxStep,
    tcpcEnabled: options.tcpcEnabled ?? kin.supportsTcpc,
  });
  return {
    operationId: options.operationId,
    name: options.name,
    strategy: '5-axis-swarf',
    axisTier: '5-axis-simultaneous',
    tool: options.tool,
    moves: solved.moves,
    ...computeToolpathMetrics(solved.moves, kin.maxRapidMmPerMin),
    maxEngagementAngleDeg: 0,
    maxAxisStepDeg: solved.maxAxisStepDeg,
    diagnostics,
    maxRulingStraightnessErrMm: maxStraightErr,
    maxAnalyticContactErrMm: maxContactErr,
    rulingSampleCount: totalRulings,
  };
}

/** Options for `generate5AxisSurfaceToolpath` (`5-axis-surface`). */
export interface FiveAxisSurfaceOptions {
  readonly operationId: string;
  readonly name: string;
  readonly tool: CamToolDefinition;
  readonly setup: CamSetupSpec;
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
  readonly stepoverMm: number;
  readonly chordStepMm?: number | undefined;
  readonly leadAngleDeg?: number | undefined;
  readonly tiltAngleDeg?: number | undefined;
  readonly stockToLeaveMm?: number | undefined;
  readonly maxAxisStepDeg?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly collisionDetector?: HolderCollisionDetector | undefined;
  readonly maxTiltAwayDeg?: number | undefined;
  readonly tcpcEnabled?: boolean | undefined;
  readonly uRangeFrac?: readonly [number, number] | undefined;
  readonly vRangeFrac?: readonly [number, number] | undefined;
}

/** Extended 5-axis surfacing result including tilt-away & analytic contact metrics. */
export interface Surface5AxisOperationResult extends CamOperationResult {
  readonly tiltAwayCount: number;
  readonly maxAnalyticContactErrMm: number;
}

function contactTip(
  p: Vec3, n: Vec3, a: Vec3, tool: CamToolDefinition, stock: number,
): readonly [Vec3, number] {
  const r = tool.diameterMm * 0.5;
  const po: Vec3 = [p[0] + stock * n[0], p[1] + stock * n[1], p[2] + stock * n[2]];
  if (tool.kind === 'ball-endmill') {
    const tip: Vec3 = [po[0] + r * (n[0] - a[0]), po[1] + r * (n[1] - a[1]), po[2] + r * (n[2] - a[2])];
    return [tip, Math.abs(dist3([tip[0] + r * a[0], tip[1] + r * a[1], tip[2] + r * a[2]], po) - r)];
  }
  const rc = tool.kind === 'bull-nose' ? tool.cornerRadiusMm : 0;
  const rf = Math.max(0, r - rc);
  const nd = dot3(n, a);
  const px = n[0] - nd * a[0], py = n[1] - nd * a[1], pz = n[2] - nd * a[2];
  const pl = Math.hypot(px, py, pz);
  const up: Vec3 = pl > 1e-9 ? [px / pl, py / pl, pz / pl] : [0, 0, 0];
  const tip: Vec3 = [
    po[0] + rc * (n[0] - a[0]) + rf * up[0],
    po[1] + rc * (n[1] - a[1]) + rf * up[1],
    po[2] + rc * (n[2] - a[2]) + rf * up[2],
  ];
  const tc: Vec3 = [tip[0] + rc * a[0] - rf * up[0], tip[1] + rc * a[1] - rf * up[1], tip[2] + rc * a[2] - rf * up[2]];
  return [tip, Math.abs(dist3(tc, po) - rc)];
}

/** Generate a `5-axis-surface` Darboux lead/tilt simultaneous finishing toolpath with tilt-away & SLERP smoothing. */
export function generate5AxisSurfaceToolpath(
  kernel: BRepKernel,
  shapeId: ShapeId,
  faceIndices: readonly number[],
  options: FiveAxisSurfaceOptions,
): Surface5AxisOperationResult {
  validateCamToolDefinition(options.tool);
  validatePositiveStep('stepoverMm', options.stepoverMm);
  if (faceIndices.length === 0) {
    throw new CamValidationError('INVALID_SURFACE', '5-axis surface requires >= 1 faceIndex.', 'faceIndices');
  }
  const stock = options.stockToLeaveMm ?? 0;
  validateNonNegativeFinite('stockToLeaveMm', stock);
  const chordStep = options.chordStepMm ?? Math.max(1.0, options.stepoverMm);
  validatePositiveStep('chordStepMm', chordStep);

  const leadRad = (options.leadAngleDeg ?? 0) * D2R;
  const tiltRad = (options.tiltAngleDeg ?? 0) * D2R;
  const kin = options.kinematics ?? options.setup.kinematics ?? DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS;
  const maxStep = Math.min(options.maxAxisStepDeg ?? kin.maxAxisStepDeg, kin.maxAxisStepDeg);
  const feed = options.feedRateMmPerMin ?? options.tool.defaultFeedRateMmPerMin;

  const rawMoves: ToolpathMove[] = [
    ...preamble(`${options.name} (5-axis simultaneous surface)`, options.setup, options.tool),
    { kind: 'rtcp', enabled: true, lengthOffsetRegister: options.tool.lengthOffsetRegister },
  ];
  let tiltAwayCount = 0;
  let maxContactErr = 0;
  const diagnostics: string[] = [];

  for (const fi of faceIndices) {
    const uv = kernel.getFaceUvBounds(shapeId, fi);
    const u0 = uv.uMin + (options.uRangeFrac?.[0] ?? 0) * (uv.uMax - uv.uMin);
    const u1 = uv.uMin + (options.uRangeFrac?.[1] ?? 1) * (uv.uMax - uv.uMin);
    const v0 = uv.vMin + (options.vRangeFrac?.[0] ?? 0) * (uv.vMax - uv.vMin);
    const v1 = uv.vMin + (options.vRangeFrac?.[1] ?? 1) * (uv.vMax - uv.vMin);
    const uM = 0.5 * (u0 + u1), vM = 0.5 * (v0 + v1);

    const safeNormal = (u: number, v: number): Vec3 => {
      const n0 = kernel.getFaceSurfaceNormal(shapeId, u, v, fi);
      return Math.hypot(n0[0], n0[1], n0[2]) > 1e-9
        ? normalizeUnitVec3(n0, 'surface.normal')
        : normalizeUnitVec3(kernel.getFaceSurfaceNormal(shapeId, u + (uM - u) * 1e-3, v + (vM - v) * 1e-3, fi), 'surface.normal');
    };

    const uSpan = Math.max(1, dist3(kernel.getFacePointOnSurface(shapeId, u0, vM, fi), kernel.getFacePointOnSurface(shapeId, u1, vM, fi)));
    const vSpan = Math.max(1, dist3(kernel.getFacePointOnSurface(shapeId, uM, v0, fi), kernel.getFacePointOnSurface(shapeId, uM, v1, fi)));
    const nFlow = Math.max(2, Math.min(80, Math.ceil(vSpan / options.stepoverMm) + 1));
    const nAlong = Math.max(4, Math.min(120, Math.ceil(uSpan / chordStep) + 1));

    for (let iv = 0; iv < nFlow; iv += 1) {
      const v = v0 + (iv / (nFlow - 1)) * (v1 - v0);
      const pts: Vec3[] = [];
      const nrms: Vec3[] = [];
      for (let iu = 0; iu < nAlong; iu += 1) {
        const frac = iv % 2 === 1 ? 1 - iu / (nAlong - 1) : iu / (nAlong - 1);
        const u = u0 + frac * (u1 - u0);
        pts.push(kernel.getFacePointOnSurface(shapeId, u, v, fi));
        nrms.push(safeNormal(u, v));
      }

      const axes: Vec3[] = [];
      for (let k = 0; k < pts.length; k += 1) {
        const p = pts[k]!;
        const n = nrms[k]!;
        const pPrev = pts[Math.max(0, k - 1)]!;
        const pNext = pts[Math.min(pts.length - 1, k + 1)]!;
        const rawF: Vec3 = [pNext[0] - pPrev[0], pNext[1] - pPrev[1], pNext[2] - pPrev[2]];
        const fn = dot3(rawF, n);
        const fx = rawF[0] - fn * n[0], fy = rawF[1] - fn * n[1], fz = rawF[2] - fn * n[2];
        const fl = Math.hypot(fx, fy, fz);
        const f: Vec3 = fl > 1e-9 ? [fx / fl, fy / fl, fz / fl] : Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
        const s = normalizeUnitVec3(cross3(n, f), 'darboux.side');
        let ax = n;
        if (Math.abs(leadRad) > 1e-12) ax = rotateVec(ax, s, leadRad);
        if (Math.abs(tiltRad) > 1e-12) ax = rotateVec(ax, f, tiltRad);
        ax = normalizeUnitVec3(ax, 'surface.axis');
        if (options.collisionDetector !== undefined) {
          const [tip] = contactTip(p, n, ax, options.tool, stock);
          const tr = options.collisionDetector.computeTiltAwayAxis(tip, ax, n, options.tool, { maxTiltDeg: options.maxTiltAwayDeg ?? 45 });
          if (tr.tiltedDeg > 0) { ax = tr.axis; tiltAwayCount += 1; }
          else if (!tr.collisionFree) diagnostics.push(`Unresolved holder collision at flowline ${String(iv)}:${String(k)}.`);
        }
        axes.push(ax);
      }

      const smoothed = [...axes];
      for (let k = 1; k < axes.length - 1; k += 1) {
        const cand = slerpUnitVec3(axes[k]!, slerpUnitVec3(axes[k - 1]!, axes[k + 1]!, 0.5), 0.35);
        if (angleDegBetweenUnitAxes(cand, nrms[k]!) < 80) {
          if (
            options.collisionDetector === undefined ||
            options.collisionDetector.checkPose(contactTip(pts[k]!, nrms[k]!, cand, options.tool, stock)[0], cand, options.tool).events.length === 0
          ) {
            smoothed[k] = cand;
          }
        }
      }

      const [firstTip] = contactTip(pts[0]!, nrms[0]!, smoothed[0]!, options.tool, stock);
      if (iv === 0) {
        rawMoves.push(
          { kind: 'rapid', target: [firstTip[0], firstTip[1], options.setup.clearanceZMm], toolAxis: smoothed[0]! },
          { kind: 'linear', target: firstTip, feedMmPerMin: options.tool.defaultPlungeFeedMmPerMin, role: 'lead-in', toolAxis: smoothed[0]! },
        );
      } else {
        rawMoves.push({ kind: 'linear', target: firstTip, feedMmPerMin: feed, role: 'link', toolAxis: smoothed[0]! });
      }
      for (let k = 0; k < pts.length; k += 1) {
        const [tip, ce] = contactTip(pts[k]!, nrms[k]!, smoothed[k]!, options.tool, stock);
        if (ce > maxContactErr) maxContactErr = ce;
        rawMoves.push({ kind: 'linear', target: tip, feedMmPerMin: feed, role: 'cut', toolAxis: smoothed[k]! });
      }
    }
    const tail = rawMoves[rawMoves.length - 1];
    if (tail?.kind === 'linear') {
      rawMoves.push({ kind: 'rapid', target: [tail.target[0], tail.target[1], options.setup.clearanceZMm], toolAxis: tail.toolAxis ?? [0, 0, 1] });
    }
  }

  rawMoves.push({ kind: 'rtcp', enabled: false });
  const solved = subdivideAndSolveFiveAxisMoves(rawMoves, kin, {
    maxAxisStepDeg: maxStep,
    tcpcEnabled: options.tcpcEnabled ?? kin.supportsTcpc,
  });
  return {
    operationId: options.operationId,
    name: options.name,
    strategy: '5-axis-surface',
    axisTier: '5-axis-simultaneous',
    tool: options.tool,
    moves: solved.moves,
    ...computeToolpathMetrics(solved.moves, kin.maxRapidMmPerMin),
    maxEngagementAngleDeg: 0,
    maxAxisStepDeg: solved.maxAxisStepDeg,
    diagnostics,
    tiltAwayCount,
    maxAnalyticContactErrMm: maxContactErr,
  };
}
