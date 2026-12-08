/**
 * Headless Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle Kinematics Engine
 * (`H-07` Phase 2, `EQ-CAM-010`).
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports), canonical mm.
 */

import type { PrecisionProfileId } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import { CamValidationError } from '../library/tool-library.js';
import {
  getTurningToleranceMm,
  validateTurningStock,
  type TurningStockSpec,
} from './turning-schema.js';
import {
  MILLTURN_MACHINE_PRESETS,
  validateLiveTool,
  validateMillTurnMachine,
  type AxialBoltCircleSpec,
  type CPolarPolygonSpec,
  type LiveToolSpec,
  type MillTurnMachineCapabilities,
  type MillTurnMachinePresetId,
  type MillTurnMove,
  type MillTurnOperationResult,
  type MillTurnProgram,
  type RadialCrossDrillSpec,
  type SwissSubSpindleTransferSpec,
  type YAxisSlotSpec,
} from './millturn-schema.js';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EPS = 1e-9;

function normZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function wrapDeltaDeg(deltaDeg: number): number {
  let w = (((deltaDeg + 180) % 360) + 360) % 360 - 180;
  if (w <= -180) w += 360;
  return normZero(w);
}

function normalizeAngle0To360(deg: number): number {
  const n = ((deg % 360) + 360) % 360;
  return normZero(n >= 360 - 1e-12 ? 0 : n);
}

function assertLiveRpm(rpm: number, tool: LiveToolSpec, machine: MillTurnMachineCapabilities): void {
  if (!Number.isFinite(rpm) || rpm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'liveRpm must be > 0', 'liveRpm');
  }
  const maxAllowed = Math.min(tool.maxRpm, machine.maxLiveToolRpm);
  if (rpm < tool.minRpm || rpm > maxAllowed) {
    throw new CamValidationError(
      'KINEMATICS_LIMIT_EXCEEDED',
      `liveRpm (${String(rpm)}) outside [${String(tool.minRpm)}, ${String(maxAllowed)}]`,
      'liveRpm',
    );
  }
}

function assertPositiveFeed(feed: number, field: string): void {
  if (!Number.isFinite(feed) || feed <= 0) {
    throw new CamValidationError('INVALID_OPERATION', `${field} must be > 0`, field);
  }
}

function computeStepLevels(startMm: number, endMm: number, stepdownMm: number): readonly number[] {
  if (!Number.isFinite(stepdownMm) || stepdownMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'stepdownMm must be > 0', 'stepdownMm');
  }
  const depth = startMm - endMm;
  const count = Math.max(1, Math.ceil(depth / stepdownMm - 1e-9));
  const levels: number[] = [];
  for (let i = 1; i <= count; i += 1) {
    levels.push(normZero(i === count ? endMm : startMm - (depth * i) / count));
  }
  return levels;
}

function liveOpPrelude(comment: string, tool: LiveToolSpec, rpm: number, unclampFirst = false): MillTurnMove[] {
  const out: MillTurnMove[] = [
    { kind: 'comment', text: comment },
    { kind: 'tool-change', toolNumber: tool.toolNumber, offsetRegister: tool.offsetRegister, text: tool.name },
    { kind: 'main-spindle-stop' },
    { kind: 'c-axis-mode', enabled: true },
  ];
  if (unclampFirst) out.push({ kind: 'c-axis-clamp', clamped: false });
  out.push(
    { kind: 'live-spindle-on', rpm, direction: tool.spindleDirection },
    { kind: 'coolant', coolant: 'flood' },
    { kind: 'feed-mode', feedMode: 'mm-per-min' },
  );
  return out;
}

function liveOpEpilogue(includeUnclamp = false): MillTurnMove[] {
  const out: MillTurnMove[] = [{ kind: 'live-spindle-off' }, { kind: 'coolant', coolant: 'off' }];
  if (includeUnclamp) out.push({ kind: 'c-axis-clamp', clamped: false });
  out.push({ kind: 'c-axis-mode', enabled: false });
  return out;
}

export interface PolarInterpolationPoint {
  readonly rMm: number;
  readonly cDeg: number;
  readonly continuousCDeg: number;
  readonly deltaCDeg: number;
}

/**
 * Convert Cartesian tool-center `(xcMm, ycMm)` into cylindrical `(rMm, cDeg)` with
 * continuous angular unwinding eliminating `+/-180 deg` wrap-around jumps (`EQ-CAM-010`).
 */
export function computePolarInterpolationPoint(
  xcMm: number,
  ycMm: number,
  prevCDeg?: number,
): PolarInterpolationPoint {
  if (!Number.isFinite(xcMm) || !Number.isFinite(ycMm)) {
    throw new CamValidationError('INVALID_OPERATION', 'Polar coordinates (xcMm, ycMm) must be finite', 'polarXcMm');
  }
  if (prevCDeg !== undefined && !Number.isFinite(prevCDeg)) {
    throw new CamValidationError('INVALID_OPERATION', 'prevCDeg must be finite', 'prevCDeg');
  }
  const rMm = Math.hypot(xcMm, ycMm);
  const rawDeg =
    rMm <= 1e-12
      ? prevCDeg !== undefined ? wrapDeltaDeg(prevCDeg) : 0
      : normZero(Math.atan2(ycMm, xcMm) * RAD2DEG);
  const cDeg = normZero(rawDeg <= -180 + 1e-12 ? 180 : rawDeg);
  if (prevCDeg === undefined) {
    return { rMm, cDeg, continuousCDeg: cDeg, deltaCDeg: 0 };
  }
  const deltaCDeg = wrapDeltaDeg(cDeg - prevCDeg);
  return { rMm, cDeg, continuousCDeg: normZero(prevCDeg + deltaCDeg), deltaCDeg };
}

/** Compute minimum safe polar radius `R_min = max(0.05 mm, F / omega_Cmax_rad_per_min)` (`EQ-CAM-010`). */
export function computePolarMinSafeRadiusMm(feedMmPerMin: number, maxCAxisDegPerMin: number): number {
  assertPositiveFeed(feedMmPerMin, 'feedMmPerMin');
  if (!Number.isFinite(maxCAxisDegPerMin) || maxCAxisDegPerMin <= 0) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'maxCAxisDegPerMin must be > 0', 'maxCAxisDegPerMin');
  }
  return Math.max(0.05, feedMmPerMin / (maxCAxisDegPerMin * DEG2RAD));
}

/** Compute analytic tool-center polygon vertices for `sides in {2, 4, 6, 8}` (`<= 1e-12 mm` flat error). */
export function computePolygonAcrossFlatsVertices(
  sides: 2 | 4 | 6 | 8,
  acrossFlatsMm: number,
  toolRadiusMm: number,
  startAngleDeg = 0,
  stockRadiusMm?: number,
): readonly (readonly [number, number])[] {
  if (sides !== 2 && sides !== 4 && sides !== 6 && sides !== 8) {
    throw new CamValidationError('INVALID_OPERATION', `Polygon sides must be 2, 4, 6, or 8; received ${String(sides)}`, 'sides');
  }
  if (!Number.isFinite(acrossFlatsMm) || acrossFlatsMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'acrossFlatsMm must be > 0', 'acrossFlatsMm');
  }
  if (!Number.isFinite(toolRadiusMm) || toolRadiusMm < 0) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'toolRadiusMm must be >= 0', 'toolRadiusMm');
  }
  if (!Number.isFinite(startAngleDeg)) {
    throw new CamValidationError('INVALID_OPERATION', 'startAngleDeg must be finite', 'startAngleDeg');
  }

  const aOff = acrossFlatsMm / 2 + toolRadiusMm;
  const rotRad = startAngleDeg * DEG2RAD;

  if (sides === 2) {
    const halfChord =
      stockRadiusMm !== undefined && Number.isFinite(stockRadiusMm) && stockRadiusMm > acrossFlatsMm / 2
        ? stockRadiusMm + toolRadiusMm + 1.0
        : aOff * 1.6;
    const cosR = Math.cos(rotRad);
    const sinR = Math.sin(rotRad);
    const pts: readonly (readonly [number, number])[] = [
      [halfChord, aOff], [-halfChord, aOff], [-halfChord, -aOff], [halfChord, -aOff],
    ];
    return pts.map(([lx, ly]) => [normZero(lx * cosR - ly * sinR), normZero(lx * sinR + ly * cosR)]);
  }

  const rv = aOff / Math.cos(Math.PI / sides);
  const verts: Array<readonly [number, number]> = [];
  for (let k = 0; k < sides; k += 1) {
    const theta = rotRad + (2 * Math.PI * k) / sides + Math.PI / sides;
    verts.push([normZero(rv * Math.cos(theta)), normZero(rv * Math.sin(theta))]);
  }
  return verts;
}

/** Generate a C-axis polar interpolation polygon operation (`G112`/`G12.1` or LinuxCNC `X-C`, `EQ-CAM-010`). */
export function generateCPolarPolygonOp(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  tool: LiveToolSpec,
  spec: CPolarPolygonSpec,
  profile: PrecisionProfileId,
): MillTurnOperationResult {
  validateMillTurnMachine(machine);
  validateTurningStock(stock);
  validateLiveTool(tool, machine);
  if (tool.orientation !== 'axial' || tool.kind !== 'live-endmill') {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'C-polar polygon milling requires an axial live-endmill', 'tool');
  }
  if (!Number.isFinite(spec.acrossFlatsMm) || spec.acrossFlatsMm <= 0 || spec.acrossFlatsMm >= stock.stockOdMm - EPS) {
    throw new CamValidationError('INVALID_OPERATION', 'acrossFlatsMm must satisfy 0 < AF < stockOdMm', 'acrossFlatsMm');
  }
  if (!Number.isFinite(spec.zStartMm) || !Number.isFinite(spec.zEndMm) || spec.zStartMm <= spec.zEndMm) {
    throw new CamValidationError('INVALID_OPERATION', 'zStartMm must be > zEndMm', 'zEndMm');
  }
  if (spec.zEndMm < stock.chuckClearanceZMm - EPS) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'zEndMm intrudes past chuckClearanceZMm', 'zEndMm');
  }
  if (spec.cornerRadiusMm !== undefined && (!Number.isFinite(spec.cornerRadiusMm) || spec.cornerRadiusMm < 0)) {
    throw new CamValidationError('INVALID_OPERATION', 'cornerRadiusMm must be >= 0', 'cornerRadiusMm');
  }
  assertLiveRpm(spec.liveRpm, tool, machine);
  assertPositiveFeed(spec.feedMmPerMin, 'feedMmPerMin');

  const toolR = tool.diameterMm / 2;
  const startAngleDeg = spec.startAngleDeg ?? 0;
  const vertices = computePolygonAcrossFlatsVertices(spec.sides, spec.acrossFlatsMm, toolR, startAngleDeg, stock.stockOdMm / 2);
  const minSafeR = computePolarMinSafeRadiusMm(spec.feedMmPerMin, machine.maxCAxisDegPerMin);
  const aOff = spec.acrossFlatsMm / 2 + toolR;
  if (aOff < minSafeR - EPS) {
    throw new CamValidationError(
      'KINEMATICS_LIMIT_EXCEEDED',
      `Polar apothem (${aOff.toFixed(4)} mm) violates C-axis pole-speed guard R_min (${minSafeR.toFixed(4)} mm)`,
      'acrossFlatsMm',
    );
  }

  const zLevels = computeStepLevels(spec.zStartMm, spec.zEndMm, spec.stepdownMm);
  const tolMm = getTurningToleranceMm(profile);
  const rClear = stock.stockOdMm / 2 + toolR + 1.0;
  const zClear = Math.max(spec.zStartMm + 2.0, 2.0);
  const useNativePolar = machine.polarInterpolationMode !== 'interpolated-xc';

  const moves: MillTurnMove[] = liveOpPrelude(
    `C-POLAR ${String(spec.sides)}-FLAT AF=${spec.acrossFlatsMm.toFixed(4)} MM (${machine.polarInterpolationMode})`,
    tool,
    spec.liveRpm,
    true,
  );
  const v0 = vertices[0]!;
  let polarState = computePolarInterpolationPoint(v0[0], v0[1]);
  moves.push({ kind: 'rapid', rMm: rClear, zMm: zClear, cDeg: polarState.continuousCDeg });
  if (useNativePolar) moves.push({ kind: 'polar-mode', enabled: true });

  let totalPathMm = 0;
  let minPolarR = aOff;
  const plungeFeed = Math.max(10, spec.feedMmPerMin * 0.5);

  for (const zDepth of zLevels) {
    moves.push(
      { kind: 'linear', rMm: polarState.rMm, zMm: zClear, cDeg: polarState.continuousCDeg, polarXcMm: v0[0], polarYcMm: v0[1], feedRate: spec.feedMmPerMin },
      { kind: 'linear', rMm: polarState.rMm, zMm: zDepth, cDeg: polarState.continuousCDeg, polarXcMm: v0[0], polarYcMm: v0[1], feedRate: plungeFeed },
    );
    totalPathMm += Math.abs(zClear - zDepth);

    let prevPt = v0;
    for (let i = 1; i <= vertices.length; i += 1) {
      const nextPt = vertices[i % vertices.length]!;
      let steps = 1;
      if (!useNativePolar) {
        const rEdgeMax = Math.max(Math.hypot(prevPt[0], prevPt[1]), Math.hypot(nextPt[0], nextPt[1]), 0.1);
        const edgeLen = Math.hypot(nextPt[0] - prevPt[0], nextPt[1] - prevPt[1]);
        const cosArg = Math.max(-1, Math.min(1, 1 - tolMm / rEdgeMax));
        const maxDeltaCRad = Math.max(1e-4, 2 * Math.acos(cosArg));
        // Peak angular step occurs at flat midpoint (r = aOff): dC_peak = (edgeLen / steps) / aOff
        const peakSweepRad = Math.max(edgeLen / Math.max(aOff, 0.05), Math.abs(computePolarInterpolationPoint(nextPt[0], nextPt[1], polarState.continuousCDeg).deltaCDeg) * DEG2RAD);
        steps = Math.max(2, Math.min(256, Math.ceil(peakSweepRad / maxDeltaCRad)));
      }
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const px = normZero(prevPt[0] + t * (nextPt[0] - prevPt[0]));
        const py = normZero(prevPt[1] + t * (nextPt[1] - prevPt[1]));
        polarState = computePolarInterpolationPoint(px, py, polarState.continuousCDeg);
        if (polarState.rMm < minPolarR) minPolarR = polarState.rMm;
        moves.push({
          kind: 'linear', rMm: polarState.rMm, zMm: zDepth, cDeg: polarState.continuousCDeg,
          polarXcMm: px, polarYcMm: py, feedRate: spec.feedMmPerMin,
        });
      }
      totalPathMm += Math.hypot(nextPt[0] - prevPt[0], nextPt[1] - prevPt[1]);
      prevPt = nextPt;
    }
  }

  moves.push({
    kind: 'linear', rMm: polarState.rMm, zMm: zClear, cDeg: polarState.continuousCDeg,
    polarXcMm: v0[0], polarYcMm: v0[1], feedRate: spec.feedMmPerMin,
  });
  if (useNativePolar) moves.push({ kind: 'polar-mode', enabled: false });
  moves.push({ kind: 'rapid', rMm: rClear, zMm: zClear }, ...liveOpEpilogue());

  return {
    operationId: `op-cpolar-${String(spec.sides)}flat`,
    name: `C-Polar ${String(spec.sides)}-Flat (${spec.acrossFlatsMm.toFixed(3)} mm AF)`,
    kind: 'millturn-c-polar-polygon',
    tool,
    moves,
    estimatedTimeSec: Number(((totalPathMm / spec.feedMmPerMin) * 60 + 4.0).toFixed(3)),
    cAxisIndexCount: 1,
    maxYExcursionMm: 0,
    minPolarRadiusMm: minPolarR,
    acrossFlatsMeta: {
      sides: spec.sides, acrossFlatsMm: spec.acrossFlatsMm, toolRadiusMm: toolR,
      startAngleDeg, zStartMm: spec.zStartMm, zEndMm: spec.zEndMm,
    },
    diagnostics: [`minSafePoleRadiusMm=${minSafeR.toFixed(4)}`, `apothemRadiusMm=${aOff.toFixed(4)}`, `mode=${machine.polarInterpolationMode}`],
  };
}

/** Generate a live-tool axial bolt-circle peck drilling operation with mandatory C-brake clamping (`EQ-CAM-010`). */
export function generateAxialBoltCircleOp(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  tool: LiveToolSpec,
  spec: AxialBoltCircleSpec,
  _profile: PrecisionProfileId,
): MillTurnOperationResult {
  validateMillTurnMachine(machine);
  validateTurningStock(stock);
  validateLiveTool(tool, machine);
  if (tool.orientation !== 'axial') {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'Axial bolt-circle drilling requires an axial live tool', 'tool');
  }
  if (!Number.isInteger(spec.holeCount) || spec.holeCount < 1) {
    throw new CamValidationError('INVALID_OPERATION', 'holeCount must be an integer >= 1', 'holeCount');
  }
  if (!Number.isFinite(spec.boltCircleDiameterMm) || spec.boltCircleDiameterMm <= 0 || spec.boltCircleDiameterMm >= stock.stockOdMm - tool.diameterMm + EPS) {
    throw new CamValidationError('INVALID_OPERATION', 'boltCircleDiameterMm must lie in (0, stockOdMm - toolDia)', 'boltCircleDiameterMm');
  }
  if (!Number.isFinite(spec.depthMm) || spec.depthMm <= 0 || !Number.isFinite(spec.zStartMm) || !Number.isFinite(spec.startAngleDeg)) {
    throw new CamValidationError('INVALID_OPERATION', 'Invalid axial BCD depth/start parameters', 'depthMm');
  }
  const zBottom = spec.zStartMm - spec.depthMm;
  if (zBottom < stock.chuckClearanceZMm - EPS) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Drill bottom Z intrudes past chuckClearanceZMm', 'depthMm');
  }
  if (!Number.isFinite(spec.peckDepthMm) || spec.peckDepthMm <= 0 || spec.peckDepthMm > 2.5 * tool.diameterMm + EPS) {
    throw new CamValidationError('INVALID_OPERATION', 'peckDepthMm must satisfy 0 < Q <= 2.5 * D_t', 'peckDepthMm');
  }
  if (!Number.isFinite(spec.retractClearanceMm) || spec.retractClearanceMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'retractClearanceMm must be > 0', 'retractClearanceMm');
  }
  assertLiveRpm(spec.liveRpm, tool, machine);
  assertPositiveFeed(spec.plungeFeedMmPerMin, 'plungeFeedMmPerMin');

  const rHole = spec.boltCircleDiameterMm / 2;
  const zRetract = spec.zStartMm + spec.retractClearanceMm;
  const peckLevels = computeStepLevels(spec.zStartMm, zBottom, spec.peckDepthMm);
  const moves = liveOpPrelude(`AXIAL BCD ${String(spec.holeCount)}x ON Ø${spec.boltCircleDiameterMm.toFixed(3)} MM`, tool, spec.liveRpm);

  let totalPlungeMm = 0;
  for (let k = 0; k < spec.holeCount; k += 1) {
    const cDeg = normalizeAngle0To360(spec.startAngleDeg + (360 * k) / spec.holeCount);
    moves.push({ kind: 'c-axis-clamp', clamped: false }, { kind: 'rapid', rMm: rHole, zMm: zRetract, cDeg }, { kind: 'c-axis-clamp', clamped: true });
    for (const zPeck of peckLevels) {
      moves.push({ kind: 'linear', rMm: rHole, zMm: zPeck, cDeg, feedRate: spec.plungeFeedMmPerMin }, { kind: 'rapid', rMm: rHole, zMm: zRetract, cDeg });
      totalPlungeMm += Math.abs(zRetract - zPeck);
    }
    moves.push({ kind: 'c-axis-clamp', clamped: false });
  }
  moves.push(...liveOpEpilogue());

  return {
    operationId: `op-axial-bcd-${String(spec.holeCount)}h`,
    name: `Axial Bolt Circle (${String(spec.holeCount)}x Ø${tool.diameterMm.toFixed(2)} on BCD ${spec.boltCircleDiameterMm.toFixed(2)})`,
    kind: 'millturn-axial-bolt-circle',
    tool,
    moves,
    estimatedTimeSec: Number(((totalPlungeMm / spec.plungeFeedMmPerMin) * 60 + spec.holeCount * 1.5).toFixed(3)),
    cAxisIndexCount: spec.holeCount,
    maxYExcursionMm: 0,
    minPolarRadiusMm: null,
    diagnostics: [`holeCount=${String(spec.holeCount)}`, `pecksPerHole=${String(peckLevels.length)}`],
  };
}

/** Generate a live-tool radial cross-drilling operation with mandatory C-brake clamping (`EQ-CAM-010`). */
export function generateRadialCrossDrillOp(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  tool: LiveToolSpec,
  spec: RadialCrossDrillSpec,
  _profile: PrecisionProfileId,
): MillTurnOperationResult {
  validateMillTurnMachine(machine);
  validateTurningStock(stock);
  validateLiveTool(tool, machine);
  if (tool.orientation !== 'radial') {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', 'Radial cross-drilling requires a radial live tool', 'tool');
  }
  if (spec.anglesDeg.length === 0 || spec.anglesDeg.some((a) => !Number.isFinite(a))) {
    throw new CamValidationError('INVALID_OPERATION', 'anglesDeg must be a non-empty list of finite angles', 'anglesDeg');
  }
  if (!Number.isFinite(spec.zCenterMm) || spec.zCenterMm - tool.diameterMm / 2 < stock.chuckClearanceZMm - EPS) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Radial drill zCenterMm intrudes past chuckClearanceZMm', 'zCenterMm');
  }
  const maxDepth = spec.throughHole ? stock.stockOdMm : stock.stockOdMm / 2;
  if (!Number.isFinite(spec.depthFromOdMm) || spec.depthFromOdMm <= 0 || spec.depthFromOdMm > maxDepth + EPS) {
    throw new CamValidationError('INVALID_OPERATION', `depthFromOdMm must lie in (0, ${maxDepth.toFixed(3)}]`, 'depthFromOdMm');
  }
  if (!Number.isFinite(spec.peckDepthMm) || spec.peckDepthMm <= 0 || spec.peckDepthMm > 2.5 * tool.diameterMm + EPS) {
    throw new CamValidationError('INVALID_OPERATION', 'peckDepthMm must satisfy 0 < Q <= 2.5 * D_t', 'peckDepthMm');
  }
  if (!Number.isFinite(spec.retractClearanceMm) || spec.retractClearanceMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'retractClearanceMm must be > 0', 'retractClearanceMm');
  }
  assertLiveRpm(spec.liveRpm, tool, machine);
  assertPositiveFeed(spec.plungeFeedMmPerMin, 'plungeFeedMmPerMin');

  const rStart = stock.stockOdMm / 2;
  const rRetract = rStart + spec.retractClearanceMm;
  const rTarget = normZero(rStart - spec.depthFromOdMm);
  const peckRadii = computeStepLevels(rStart, rTarget, spec.peckDepthMm);
  const moves = liveOpPrelude(`RADIAL CROSS-DRILL ${String(spec.anglesDeg.length)}x AT Z=${spec.zCenterMm.toFixed(3)} MM`, tool, spec.liveRpm);

  let totalPlungeMm = 0;
  for (const rawAngle of spec.anglesDeg) {
    const cDeg = normalizeAngle0To360(rawAngle);
    moves.push({ kind: 'c-axis-clamp', clamped: false }, { kind: 'rapid', rMm: rRetract, zMm: spec.zCenterMm, cDeg }, { kind: 'c-axis-clamp', clamped: true });
    for (const rPeck of peckRadii) {
      moves.push({ kind: 'linear', rMm: rPeck, zMm: spec.zCenterMm, cDeg, feedRate: spec.plungeFeedMmPerMin }, { kind: 'rapid', rMm: rRetract, zMm: spec.zCenterMm, cDeg });
      totalPlungeMm += Math.abs(rRetract - rPeck);
    }
    moves.push({ kind: 'c-axis-clamp', clamped: false });
  }
  moves.push(...liveOpEpilogue());

  return {
    operationId: `op-radial-drill-${String(spec.anglesDeg.length)}h`,
    name: `Radial Cross-Drill (${String(spec.anglesDeg.length)}x Ø${tool.diameterMm.toFixed(2)})`,
    kind: 'millturn-radial-cross-drill',
    tool,
    moves,
    estimatedTimeSec: Number(((totalPlungeMm / spec.plungeFeedMmPerMin) * 60 + spec.anglesDeg.length * 1.5).toFixed(3)),
    cAxisIndexCount: spec.anglesDeg.length,
    maxYExcursionMm: 0,
    minPolarRadiusMm: null,
    diagnostics: [`angles=${String(spec.anglesDeg.length)}`, `targetRadiusMm=${rTarget.toFixed(4)}`],
  };
}

/** Generate a Y-axis off-center `G17`/`G19` slot operation with strict `KINEMATICS_LIMIT_EXCEEDED` guards (`EQ-CAM-010`). */
export function generateYAxisSlotOp(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  tool: LiveToolSpec,
  spec: YAxisSlotSpec,
  _profile: PrecisionProfileId,
): MillTurnOperationResult {
  validateMillTurnMachine(machine);
  validateTurningStock(stock);
  validateLiveTool(tool, machine);

  if (!machine.hasYAxis || machine.yTravelHalfMm <= 0) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Machine "${machine.id}" has no Y-axis`, 'hasYAxis');
  }
  if (!Number.isFinite(spec.yCenterMm) || !Number.isFinite(spec.slotWidthMm) || !Number.isFinite(spec.cAngleDeg)) {
    throw new CamValidationError('INVALID_OPERATION', 'Y-axis slot coordinates must be finite', 'yCenterMm');
  }
  if (spec.slotWidthMm < tool.diameterMm - EPS) {
    throw new CamValidationError('INVALID_OPERATION', 'slotWidthMm must be >= tool.diameterMm', 'slotWidthMm');
  }
  const maxYExtent = Math.abs(spec.yCenterMm) + spec.slotWidthMm / 2;
  if (maxYExtent > machine.yTravelHalfMm + EPS) {
    throw new CamValidationError(
      'KINEMATICS_LIMIT_EXCEEDED',
      `|Y_c| + W/2 (${maxYExtent.toFixed(4)} mm) exceeds yTravelHalfMm (${machine.yTravelHalfMm.toFixed(4)} mm)`,
      'yCenterMm',
    );
  }
  const expectedOrientation = spec.planeMode === 'radial-yz' ? 'radial' : 'axial';
  if (tool.orientation !== expectedOrientation) {
    throw new CamValidationError('INVALID_TOOL_GEOMETRY', `Y-axis ${spec.planeMode} slot requires a ${expectedOrientation} live tool`, 'tool');
  }
  assertLiveRpm(spec.liveRpm, tool, machine);
  assertPositiveFeed(spec.feedMmPerMin, 'feedMmPerMin');

  const cDeg = normalizeAngle0To360(spec.cAngleDeg);
  const halfSide = Math.max(0, (spec.slotWidthMm - tool.diameterMm) / 2);
  const yOffsets: readonly number[] =
    halfSide > 1e-6
      ? [normZero(spec.yCenterMm), normZero(spec.yCenterMm - halfSide), normZero(spec.yCenterMm + halfSide)]
      : [normZero(spec.yCenterMm)];
  const maxToolCenterY = Math.max(...yOffsets.map((y) => Math.abs(y)));
  const plungeFeed = Math.max(10, spec.feedMmPerMin * 0.5);

  const moves: MillTurnMove[] = [
    { kind: 'comment', text: `Y-AXIS ${spec.planeMode.toUpperCase()} SLOT Y=${spec.yCenterMm.toFixed(3)} W=${spec.slotWidthMm.toFixed(3)} MM` },
    { kind: 'tool-change', toolNumber: tool.toolNumber, offsetRegister: tool.offsetRegister, text: tool.name },
    { kind: 'main-spindle-stop' },
    { kind: 'c-axis-mode', enabled: true },
    { kind: 'c-axis-clamp', clamped: false },
  ];

  let totalPathMm = 0;
  if (spec.planeMode === 'radial-yz') {
    if (!Number.isFinite(spec.zStartMm) || !Number.isFinite(spec.zEndMm) || spec.zStartMm <= spec.zEndMm) {
      throw new CamValidationError('INVALID_OPERATION', 'radial-yz slot requires zStartMm > zEndMm', 'zEndMm');
    }
    if (spec.zEndMm < stock.chuckClearanceZMm - EPS) {
      throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Slot zEndMm intrudes past chuckClearanceZMm', 'zEndMm');
    }
    const rStart = stock.stockOdMm / 2;
    if (!Number.isFinite(spec.floorRadiusOrZMm) || spec.floorRadiusOrZMm < 0 || spec.floorRadiusOrZMm >= rStart - EPS) {
      throw new CamValidationError('INVALID_OPERATION', 'radial-yz floorRadiusOrZMm must lie in [0, stockOdMm/2)', 'floorRadiusOrZMm');
    }
    const rClear = rStart + 2.0;
    const rLevels = computeStepLevels(rStart, spec.floorRadiusOrZMm, spec.stepdownMm);
    moves.push(
      { kind: 'rapid', rMm: rClear, yMm: spec.yCenterMm, zMm: spec.zStartMm, cDeg },
      { kind: 'c-axis-clamp', clamped: true },
      { kind: 'plane-select', plane: 'G19' },
      { kind: 'live-spindle-on', rpm: spec.liveRpm, direction: tool.spindleDirection },
      { kind: 'coolant', coolant: 'flood' },
      { kind: 'feed-mode', feedMode: 'mm-per-min' },
    );
    for (const rDepth of rLevels) {
      for (const yPass of yOffsets) {
        moves.push(
          { kind: 'linear', rMm: rClear, yMm: yPass, zMm: spec.zStartMm, feedRate: spec.feedMmPerMin },
          { kind: 'linear', rMm: rDepth, yMm: yPass, zMm: spec.zStartMm, feedRate: plungeFeed },
          { kind: 'linear', rMm: rDepth, yMm: yPass, zMm: spec.zEndMm, feedRate: spec.feedMmPerMin },
          { kind: 'linear', rMm: rClear, yMm: yPass, zMm: spec.zEndMm, feedRate: spec.feedMmPerMin },
        );
        totalPathMm += Math.abs(rClear - rDepth) * 2 + Math.abs(spec.zStartMm - spec.zEndMm);
      }
    }
    moves.push({ kind: 'rapid', rMm: rClear, yMm: 0, zMm: spec.zStartMm });
  } else {
    if (!Number.isFinite(spec.zStartMm) || !Number.isFinite(spec.floorRadiusOrZMm) || spec.zStartMm <= spec.floorRadiusOrZMm) {
      throw new CamValidationError('INVALID_OPERATION', 'face-xy slot requires zStartMm > floorRadiusOrZMm', 'floorRadiusOrZMm');
    }
    if (spec.floorRadiusOrZMm < stock.chuckClearanceZMm - EPS) {
      throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Slot floor Z intrudes past chuckClearanceZMm', 'floorRadiusOrZMm');
    }
    const rSpan = Math.max(tool.diameterMm, stock.stockOdMm / 2);
    const zClear = spec.zStartMm + 2.0;
    const zLevels = computeStepLevels(spec.zStartMm, spec.floorRadiusOrZMm, spec.stepdownMm);
    moves.push(
      { kind: 'rapid', rMm: rSpan, yMm: spec.yCenterMm, zMm: zClear, cDeg },
      { kind: 'c-axis-clamp', clamped: true },
      { kind: 'plane-select', plane: 'G17' },
      { kind: 'live-spindle-on', rpm: spec.liveRpm, direction: tool.spindleDirection },
      { kind: 'coolant', coolant: 'flood' },
      { kind: 'feed-mode', feedMode: 'mm-per-min' },
    );
    for (const zDepth of zLevels) {
      for (const yPass of yOffsets) {
        moves.push(
          { kind: 'linear', rMm: rSpan, yMm: yPass, zMm: zClear, feedRate: spec.feedMmPerMin },
          { kind: 'linear', rMm: rSpan, yMm: yPass, zMm: zDepth, feedRate: plungeFeed },
          { kind: 'linear', rMm: 0, yMm: yPass, zMm: zDepth, feedRate: spec.feedMmPerMin },
          { kind: 'linear', rMm: 0, yMm: yPass, zMm: zClear, feedRate: spec.feedMmPerMin },
        );
        totalPathMm += Math.abs(zClear - zDepth) * 2 + rSpan;
      }
    }
    moves.push({ kind: 'rapid', rMm: rSpan + 1.0, yMm: 0, zMm: zClear });
  }

  moves.push({ kind: 'plane-select', plane: 'G18' }, ...liveOpEpilogue(true));

  return {
    operationId: `op-yaxis-slot-${spec.planeMode}`,
    name: `Y-Axis Slot (${spec.planeMode}, Y=${spec.yCenterMm.toFixed(2)} mm, W=${spec.slotWidthMm.toFixed(2)} mm)`,
    kind: 'millturn-y-axis-slot',
    tool,
    moves,
    estimatedTimeSec: Number(((totalPathMm / spec.feedMmPerMin) * 60 + 3.0).toFixed(3)),
    cAxisIndexCount: 1,
    maxYExcursionMm: maxToolCenterY,
    minPolarRadiusMm: null,
    diagnostics: [`plane=${spec.planeMode === 'radial-yz' ? 'G19' : 'G17'}`, `maxYExtentMm=${maxYExtent.toFixed(4)}`],
  };
}

/** Exact Swiss sub-spindle axial datum sign-flip (`Z_sub = L_part - Z_main`, `A17` Trap B3). */
export function mapMainZToSubSpindleZ(zMainFromFrontMm: number, partLengthMm: number): number {
  if (!Number.isFinite(zMainFromFrontMm) || !Number.isFinite(partLengthMm) || partLengthMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'zMainFromFrontMm must be finite and partLengthMm > 0', 'partLengthMm');
  }
  return normZero(partLengthMm - zMainFromFrontMm);
}

export interface SwissSubSpindleTransferKinematics {
  readonly gripZMm: number;
  readonly partingCutZMm: number;
  readonly transferClearanceMm: number;
  readonly backFaceDatumZMm: number;
  readonly syncRpm: number;
}

/** Compute & validate Swiss sub-spindle synchronized pick-off & parting kinematics (`EQ-CAM-010`). */
export function computeSwissSubSpindleTransferKinematics(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  spec: SwissSubSpindleTransferSpec,
  profile: PrecisionProfileId,
): SwissSubSpindleTransferKinematics {
  validateMillTurnMachine(machine);
  validateTurningStock(stock);
  if (!machine.hasSubSpindle) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `Machine "${machine.id}" has no sub-spindle`, 'hasSubSpindle');
  }
  if (!Number.isFinite(spec.partLengthMm) || spec.partLengthMm <= 0 || !Number.isFinite(spec.partingZBackMm) || !Number.isFinite(spec.partingBladeWidthMm) || spec.partingBladeWidthMm <= 0) {
    throw new CamValidationError('INVALID_OPERATION', 'Invalid partLengthMm, partingZBackMm, or partingBladeWidthMm', 'partLengthMm');
  }
  const minGrip = profile === 'horology' ? 0.8 : 1.5;
  if (!Number.isFinite(spec.gripLengthMm) || spec.gripLengthMm < minGrip - EPS || spec.gripLengthMm >= spec.partLengthMm - EPS) {
    throw new CamValidationError('INVALID_OPERATION', `gripLengthMm must lie in [${String(minGrip)}, ${String(spec.partLengthMm)})`, 'gripLengthMm');
  }
  const maxSync = Math.min(machine.maxMainSpindleRpm, machine.maxSubSpindleRpm);
  if (!Number.isFinite(spec.syncRpm) || spec.syncRpm <= 0 || spec.syncRpm > maxSync) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', `syncRpm (${String(spec.syncRpm)}) exceeds sync cap (${String(maxSync)})`, 'syncRpm');
  }
  if (!Number.isFinite(spec.backWorkDepthMm) || spec.backWorkDepthMm <= 0 || spec.backWorkDepthMm >= spec.partLengthMm) {
    throw new CamValidationError('INVALID_OPERATION', 'backWorkDepthMm must lie in (0, partLengthMm)', 'backWorkDepthMm');
  }

  const zFrontMm = spec.partingZBackMm + spec.partLengthMm;
  const partingCutZMm = normZero((spec.bladeDatumEdge ?? 'left') === 'left' ? spec.partingZBackMm - spec.partingBladeWidthMm : spec.partingZBackMm);
  const gripZMm = normZero(zFrontMm - spec.gripLengthMm);
  const transferClearanceMm = normZero(gripZMm - partingCutZMm);
  const minSafe = spec.minTransferClearanceMm ?? 0.5;

  if (partingCutZMm < stock.chuckClearanceZMm - EPS) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'partingCutZMm intrudes past chuckClearanceZMm', 'partingZBackMm');
  }
  if (transferClearanceMm < minSafe - EPS) {
    throw new CamValidationError('KINEMATICS_LIMIT_EXCEEDED', 'Sub-spindle collet/blade transfer clearance violated', 'gripLengthMm');
  }

  return {
    gripZMm,
    partingCutZMm,
    transferClearanceMm,
    backFaceDatumZMm: mapMainZToSubSpindleZ(spec.partLengthMm, spec.partLengthMm),
    syncRpm: spec.syncRpm,
  };
}

/** Generate a Swiss sub-spindle pick-off, parting cutoff, safe `Z2` retract & `G55` back-work op (`EQ-CAM-010`). */
export function generateSwissSubSpindleTransferOp(
  machine: MillTurnMachineCapabilities,
  stock: TurningStockSpec,
  tool: LiveToolSpec,
  spec: SwissSubSpindleTransferSpec,
  profile: PrecisionProfileId,
): MillTurnOperationResult {
  const kin = computeSwissSubSpindleTransferKinematics(machine, stock, spec, profile);
  const activeTool = spec.backWorkTool ?? tool;
  validateLiveTool(activeTool, machine);

  const phaseDeg = normalizeAngle0To360(spec.phaseOffsetDeg ?? 0);
  const backRpm = spec.backWorkRpm ?? Math.min(activeTool.maxRpm, machine.maxLiveToolRpm, profile === 'horology' ? 4000 : 2500);
  assertLiveRpm(backRpm, activeTool, machine);
  const backFeed = spec.backWorkFeedMmPerMin ?? (profile === 'horology' ? 30 : 120);
  assertPositiveFeed(backFeed, 'backWorkFeedMmPerMin');

  const rClear = stock.stockOdMm / 2 + 1.5;
  const zFrontMm = spec.partingZBackMm + spec.partLengthMm;
  const subHomeZ = normZero(zFrontMm + Math.max(20.0, spec.partLengthMm + 10.0));
  const backCutZ = normZero(-spec.backWorkDepthMm);
  const backClearZ = profile === 'horology' ? 1.0 : 2.0;

  const moves: MillTurnMove[] = [
    { kind: 'comment', text: `SWISS SUB-SPINDLE TRANSFER L=${spec.partLengthMm.toFixed(3)} GRIP=${kin.gripZMm.toFixed(3)} CUT=${kin.partingCutZMm.toFixed(3)}` },
    { kind: 'tool-change', toolNumber: activeTool.toolNumber, offsetRegister: activeTool.offsetRegister, text: activeTool.name },
    { kind: 'sub-collet', enabled: false },
    { kind: 'spindle-sync', enabled: true, rpm: kin.syncRpm, cDeg: phaseDeg },
    { kind: 'sub-rapid', subZMm: normZero(zFrontMm + 5.0), subCDeg: phaseDeg },
    { kind: 'sub-linear', subZMm: kin.gripZMm, subCDeg: phaseDeg, feedRate: 200 },
    { kind: 'sub-collet', enabled: true },
    { kind: 'feed-mode', feedMode: 'mm-per-rev' },
    { kind: 'coolant', coolant: 'flood' },
    { kind: 'rapid', rMm: rClear, zMm: kin.partingCutZMm },
    { kind: 'parting-cutoff', rMm: 0, zMm: kin.partingCutZMm, feedRate: profile === 'horology' ? 0.02 : 0.05 },
    { kind: 'rapid', rMm: rClear, zMm: kin.partingCutZMm },
    { kind: 'spindle-sync', enabled: false },
    { kind: 'sub-rapid', subZMm: subHomeZ, subCDeg: phaseDeg },
    { kind: 'main-spindle-stop' },
    { kind: 'sub-wcs', wcs: spec.subWcsOffset },
    { kind: 'comment', text: `SUB-SPINDLE ${spec.subWcsOffset} BACK-WORK: ${spec.backWorkKind.toUpperCase()}` },
    { kind: 'c-axis-mode', enabled: true },
    { kind: 'c-axis-clamp', clamped: false },
  ];

  if (spec.backWorkKind === 'back-screw-slot') {
    const rSlot = stock.stockOdMm / 2 + activeTool.diameterMm / 2 + 0.5;
    moves.push(
      { kind: 'rapid', rMm: rSlot, zMm: backClearZ, cDeg: 0 },
      { kind: 'c-axis-clamp', clamped: true },
      { kind: 'live-spindle-on', rpm: backRpm, direction: activeTool.spindleDirection },
      { kind: 'feed-mode', feedMode: 'mm-per-min' },
      { kind: 'linear', rMm: rSlot, zMm: backCutZ, cDeg: 0, feedRate: backFeed * 0.5 },
      { kind: 'linear', rMm: 0, zMm: backCutZ, cDeg: 0, feedRate: backFeed },
      { kind: 'rapid', rMm: 0, zMm: backClearZ, cDeg: 0 },
    );
  } else if (spec.backWorkKind === 'back-center-drill') {
    moves.push(
      { kind: 'rapid', rMm: 0, zMm: backClearZ, cDeg: 0 },
      { kind: 'c-axis-clamp', clamped: true },
      { kind: 'live-spindle-on', rpm: backRpm, direction: activeTool.spindleDirection },
      { kind: 'feed-mode', feedMode: 'mm-per-min' },
      { kind: 'linear', rMm: 0, zMm: backCutZ, cDeg: 0, feedRate: backFeed },
      { kind: 'rapid', rMm: 0, zMm: backClearZ, cDeg: 0 },
    );
  } else {
    const rCham = Math.max(0, stock.stockOdMm / 2 - spec.backWorkDepthMm);
    moves.push(
      { kind: 'rapid', rMm: rCham, zMm: backClearZ, cDeg: 0 },
      { kind: 'c-axis-clamp', clamped: true },
      { kind: 'live-spindle-on', rpm: backRpm, direction: activeTool.spindleDirection },
      { kind: 'feed-mode', feedMode: 'mm-per-min' },
      { kind: 'linear', rMm: rCham, zMm: 0, cDeg: 0, feedRate: backFeed },
      { kind: 'linear', rMm: stock.stockOdMm / 2, zMm: backCutZ, cDeg: 0, feedRate: backFeed },
      { kind: 'rapid', rMm: rClear, zMm: backClearZ, cDeg: 0 },
    );
  }

  moves.push(...liveOpEpilogue(true), { kind: 'sub-wcs', wcs: 'G54' }, { kind: 'sub-collet', enabled: false });

  return {
    operationId: `op-subspindle-${spec.backWorkKind}`,
    name: `Swiss Sub-Spindle Transfer + ${spec.backWorkKind}`,
    kind: 'millturn-swiss-subspindle-transfer',
    tool: activeTool,
    moves,
    estimatedTimeSec: Number((12.0 + (spec.backWorkDepthMm / backFeed) * 60).toFixed(3)),
    cAxisIndexCount: 1,
    maxYExcursionMm: 0,
    minPolarRadiusMm: null,
    subSpindleMeta: {
      partLengthMm: spec.partLengthMm, partingZBackMm: spec.partingZBackMm,
      gripZMm: kin.gripZMm, partingCutZMm: kin.partingCutZMm,
      transferClearanceMm: kin.transferClearanceMm, minTransferClearanceMm: spec.minTransferClearanceMm ?? 0.5,
      backFaceDatumZMm: kin.backFaceDatumZMm, syncRpm: kin.syncRpm, subWcsOffset: spec.subWcsOffset,
    },
    diagnostics: [`gripZMm=${kin.gripZMm.toFixed(4)}`, `partingCutZMm=${kin.partingCutZMm.toFixed(4)}`, `transferClearanceMm=${kin.transferClearanceMm.toFixed(4)}`],
  };
}

export interface GenerateMillTurnProgramInput {
  readonly id: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly wcsOffset?: CamWcsOffset | undefined;
  readonly machine: MillTurnMachinePresetId | MillTurnMachineCapabilities;
  readonly stock: TurningStockSpec;
  readonly cPolarPolygons?: readonly { readonly tool: LiveToolSpec; readonly spec: CPolarPolygonSpec }[] | undefined;
  readonly axialBoltCircles?: readonly { readonly tool: LiveToolSpec; readonly spec: AxialBoltCircleSpec }[] | undefined;
  readonly radialCrossDrills?: readonly { readonly tool: LiveToolSpec; readonly spec: RadialCrossDrillSpec }[] | undefined;
  readonly yAxisSlots?: readonly { readonly tool: LiveToolSpec; readonly spec: YAxisSlotSpec }[] | undefined;
  readonly subSpindleTransfer?: { readonly tool: LiveToolSpec; readonly spec: SwissSubSpindleTransferSpec } | undefined;
}

/** Validate and assemble a complete deterministic `MillTurnProgram` (`EQ-CAM-010`). */
export function generateMillTurnProgram(input: GenerateMillTurnProgramInput): MillTurnProgram {
  const machine: MillTurnMachineCapabilities =
    typeof input.machine === 'string' ? MILLTURN_MACHINE_PRESETS[input.machine] : input.machine;
  if (machine === undefined) {
    throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `Unknown machine preset: ${String(input.machine)}`, 'machine');
  }
  validateMillTurnMachine(machine);
  validateTurningStock(input.stock);

  const operations: MillTurnOperationResult[] = [];
  for (const item of input.cPolarPolygons ?? []) operations.push(generateCPolarPolygonOp(machine, input.stock, item.tool, item.spec, input.precisionProfile));
  for (const item of input.axialBoltCircles ?? []) operations.push(generateAxialBoltCircleOp(machine, input.stock, item.tool, item.spec, input.precisionProfile));
  for (const item of input.radialCrossDrills ?? []) operations.push(generateRadialCrossDrillOp(machine, input.stock, item.tool, item.spec, input.precisionProfile));
  for (const item of input.yAxisSlots ?? []) operations.push(generateYAxisSlotOp(machine, input.stock, item.tool, item.spec, input.precisionProfile));
  if (input.subSpindleTransfer !== undefined) {
    operations.push(generateSwissSubSpindleTransferOp(machine, input.stock, input.subSpindleTransfer.tool, input.subSpindleTransfer.spec, input.precisionProfile));
  }
  if (operations.length === 0) {
    throw new CamValidationError('INVALID_OPERATION', 'At least one mill-turn operation must be specified', 'operations');
  }

  const warnings: string[] = [];
  if (machine.sourceTag === 'reference-default') {
    warnings.push(`OR-08: Machine preset "${machine.id}" carries reference-default M-codes & travel limits; dry-run verify before cutting.`);
  }
  return {
    id: input.id,
    precisionProfile: input.precisionProfile,
    wcsOffset: input.wcsOffset ?? 'G54',
    machine,
    stock: input.stock,
    operations,
    totalEstimatedTimeSec: Number(operations.reduce((acc, op) => acc + op.estimatedTimeSec, 0).toFixed(3)),
    hasSubSpindleTransfer: input.subSpindleTransfer !== undefined,
    warnings,
  };
}
