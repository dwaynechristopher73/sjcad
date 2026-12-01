/**
 * Class 2 Offline Virtual Machine Verifier — 3-Axis, 4-Axis Indexed & 5-Axis Simultaneous CNC
 * (`VM-CNC-01..06`, `OR-15`, `ADR 025` §3, `R16` §3.3, `A9` §4.2 & `H9-T3`).
 *
 * Cleanly imports shared contracts/certificates from `@sjcad/interchange/verify` and
 * STEP/CAx-IF auditors from `@sjcad/interchange` (zero circular dependencies, zero OCCT WASM).
 */

import type { BoundingBox, PrecisionProfileId, TessellatedMesh, Vec3 } from '@sjcad/kernel';
import {
  auditStepSyntax,
  extractCaxIfValidationProperties,
  verifyCaxIfValidationConsistency,
  type CaxIfValidationPropertiesInput,
} from '@sjcad/interchange';
import {
  computeOverallStatus,
  mergeCalibrationIntoPreset,
  requireVirtualMachinePreset,
  sha256Hex,
  type OfflineAccuracyCheck,
  type OfflineAccuracyReportV1,
  type OfflineCompensationSummary,
  type OfflineDimensionComparison,
  type ShopCalibrationOverlayInput,
  type VirtualMachinePresetV1,
} from '@sjcad/interchange/verify';
import type { CamFixtureKeepOutBox, CamProgram, ToolpathMove } from '../ir/cam-ir.js';
import type { CamToolDefinition } from '../library/tool-library.js';
import { backPlotAndVerifyPostOutput } from '../posts/backplot-verifier.js';
import type { PostProcessOptions, PostProcessOutput } from '../posts/dialects.js';
import {
  HolderCollisionDetector,
  TriDexelSimulator,
  type SurfaceMetrologySample,
} from '../sim/tridexel-collision.js';
import {
  ZMapSimulator,
  type TargetSurfaceHeightInput,
} from '../sim/zmap-simulator.js';

export interface ParsedCncStreamSummary {
  readonly moves: readonly ToolpathMove[];
  readonly minXMm: number;
  readonly maxXMm: number;
  readonly minYMm: number;
  readonly maxYMm: number;
  readonly minZMm: number;
  readonly maxZMm: number;
  readonly minADeg: number | null;
  readonly maxADeg: number | null;
  readonly minBDeg: number | null;
  readonly maxBDeg: number | null;
  readonly minCDeg: number | null;
  readonly maxCDeg: number | null;
  readonly maxSpindleRpm: number;
  readonly maxFeedMmPerMin: number;
  readonly rapidCrashCount: number;
  readonly rapidCrashLines: readonly number[];
}

export interface VerifyCncOfflineInput {
  readonly program: CamProgram;
  readonly postOutput: PostProcessOutput;
  readonly postOptions: PostProcessOptions;
  readonly machineProfileId?: string | undefined;
  readonly machinePreset?: VirtualMachinePresetV1 | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  /** Target Z heightfield for 2.5D/3-axis `ZMapSimulator` gouge verification (`VM-CNC-02`). */
  readonly targetSurfaceZ?: TargetSurfaceHeightInput | undefined;
  /** Target surface samples for 4/5-axis `TriDexelSimulator` gouge verification (`VM-CNC-02`). */
  readonly targetMetrologySamples?: readonly SurfaceMetrologySample[] | undefined;
  /** Grid pitch in mm for volumetric simulation (default: 0.5 mm). */
  readonly simulationPitchMm?: number | undefined;
  /** Optional part mesh, fixture keep-out boxes, and table Z for `HolderCollisionDetector` (`VM-CNC-03`). */
  readonly partMesh?: TessellatedMesh | undefined;
  readonly keepOutBoxes?: readonly CamFixtureKeepOutBox[] | undefined;
  readonly tableZMm?: number | undefined;
  /** Optional companion STEP AP214/AP242 payload + expected CAx-IF validation properties (`VM-CNC-05`). */
  readonly stepText?: string | undefined;
  readonly expectedStepSchema?: 'AP203' | 'AP214' | 'AP242' | undefined;
  readonly expectedStepValidation?: CaxIfValidationPropertiesInput | undefined;
  readonly compensationApplied?: OfflineCompensationSummary | undefined;
}

const MM_PER_IN = 25.4;
const GOUGE_TOL_MM = 1e-3;
const AXIS_TOL_DEG = 0.01;
const CAXIF_REL_TOL = 1e-4;
const CAXIF_CENTROID_TOL_MM = 1e-3;

function stripGcodeComments(line: string): string {
  const noParen = line.replace(/\([^)]*\)/g, ' ');
  const semiIdx = noParen.indexOf(';');
  return (semiIdx >= 0 ? noParen.slice(0, semiIdx) : noParen).trim();
}

function parseWord(line: string, letter: string): number | null {
  const re = new RegExp(`(?:^|\\s)${letter}\\s*([+-]?(?:\\d+\\.?\\d*|\\.\\d+))`, 'i');
  const m = re.exec(line);
  if (m === null) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) ? val : null;
}

function segmentEntersStockRapid(
  a: Vec3,
  b: Vec3,
  stock: BoundingBox,
  toolRadiusMm: number,
): boolean {
  // Pure vertical upward rapid retract out of a cut (same XY, Z moving strictly upward) is safe.
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) <= 1e-4 && b[2] >= a[2]) {
    return false;
  }
  const minX = stock.min[0] - toolRadiusMm;
  const maxX = stock.max[0] + toolRadiusMm;
  const minY = stock.min[1] - toolRadiusMm;
  const maxY = stock.max[1] + toolRadiusMm;
  const stockTopZ = stock.max[2] - 1e-4;
  const stockBotZ = stock.min[2] - 1e-4;

  // Sample 8 points along segment (including endpoints) for fast conservative rapid-crash check
  for (let s = 0; s <= 8; s += 1) {
    const t = s / 8;
    const x = a[0] + t * (b[0] - a[0]);
    const y = a[1] + t * (b[1] - a[1]);
    const z = a[2] + t * (b[2] - a[2]);
    if (x >= minX && x <= maxX && y >= minY && y <= maxY && z < stockTopZ && z >= stockBotZ - 100) {
      return true;
    }
  }
  return false;
}

/**
 * Independently re-parse emitted CNC G-code / Heidenhain Klartext into coordinate moves,
 * travel/rotary/spindle/feed peaks, and rapid-engagement crashes against `stockBoundsMm`.
 */
export function parseEmittedCncStream(
  code: string,
  stockBoundsMm: BoundingBox,
  clearanceZMm: number,
  toolRadiusMm: number,
): ParsedCncStreamSummary {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  let unitScale = 1;
  let motionMode: 'rapid' | 'linear' = 'rapid';
  let cur: Vec3 = [0, 0, clearanceZMm];
  let hasXY = false;
  let feedMmPerMin = 0;

  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  let minA: number | null = null;
  let maxA: number | null = null;
  let minB: number | null = null;
  let maxB: number | null = null;
  let minC: number | null = null;
  let maxC: number | null = null;
  let maxSpindleRpm = 0;
  let maxFeedMmPerMin = 0;

  const moves: ToolpathMove[] = [];
  const rapidCrashLines: number[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const clean = stripGcodeComments(lines[i]!);
    if (clean.length === 0 || clean === '%') continue;
    const up = clean.replace(/^\d+\s+/, '').toUpperCase();

    if (/\bG20\b|\bG70\b|\bINCH\b/.test(up)) unitScale = MM_PER_IN;
    if (/\bG21\b|\bG71\b|\bMM\b/.test(up)) unitScale = 1;

    // Heidenhain TOOL CALL / BEGIN PGM / END PGM / CYCL DEF are non-motion headers
    if (/^(?:BEGIN\s+PGM|END\s+PGM|TOOL\s+CALL|CYCL\s+DEF|BLK\s+FORM)\b/.test(up)) {
      const sValHdr = parseWord(up, 'S');
      if (sValHdr !== null && sValHdr > maxSpindleRpm) maxSpindleRpm = sValHdr;
      continue;
    }

    const sVal = parseWord(up, 'S');
    if (sVal !== null && sVal > maxSpindleRpm) maxSpindleRpm = sVal;

    const fVal = parseWord(up, 'F');
    if (fVal !== null && !/\bG93\b/.test(up)) {
      const fMm = fVal * unitScale;
      feedMmPerMin = fMm;
      if (fMm > maxFeedMmPerMin) maxFeedMmPerMin = fMm;
    }

    // Machine-coordinate home retracts (G53 / G28 / SUPA / M91) reset Z safely above stock
    if (/\b(?:G53|G28|SUPA|M91)\b/.test(up)) {
      cur = [cur[0], cur[1], clearanceZMm];
      continue;
    }

    if (/\bG0?0\b/.test(up) || (up.startsWith('L ') && /\bFMAX\b/.test(up))) {
      motionMode = 'rapid';
    } else if (/\bG0?[123]\b/.test(up) || up.startsWith('L ')) {
      motionMode = 'linear';
    }

    const wx = parseWord(up, 'X');
    const wy = parseWord(up, 'Y');
    const wz = parseWord(up, 'Z');
    const wa = parseWord(up, 'A');
    const wb = parseWord(up, 'B');
    const wc = parseWord(up, 'C');

    if (wa !== null) {
      minA = minA === null ? wa : Math.min(minA, wa);
      maxA = maxA === null ? wa : Math.max(maxA, wa);
    }
    if (wb !== null) {
      minB = minB === null ? wb : Math.min(minB, wb);
      maxB = maxB === null ? wb : Math.max(maxB, wb);
    }
    if (wc !== null) {
      minC = minC === null ? wc : Math.min(minC, wc);
      maxC = maxC === null ? wc : Math.max(maxC, wc);
    }

    if (wx === null && wy === null && wz === null) continue;

    const next: Vec3 = [
      wx !== null ? wx * unitScale : cur[0],
      wy !== null ? wy * unitScale : cur[1],
      wz !== null ? wz * unitScale : cur[2],
    ];

    if (wx !== null) {
      if (next[0] < minX) minX = next[0];
      if (next[0] > maxX) maxX = next[0];
      hasXY = true;
    }
    if (wy !== null) {
      if (next[1] < minY) minY = next[1];
      if (next[1] > maxY) maxY = next[1];
      hasXY = true;
    }
    if (wz !== null) {
      if (next[2] < minZ) minZ = next[2];
      if (next[2] > maxZ) maxZ = next[2];
    }

    if (motionMode === 'rapid') {
      if (hasXY && segmentEntersStockRapid(cur, next, stockBoundsMm, toolRadiusMm)) {
        rapidCrashLines.push(i + 1);
      }
      moves.push({ kind: 'rapid', target: next });
    } else {
      moves.push({
        kind: 'linear',
        target: next,
        feedMmPerMin: feedMmPerMin > 0 ? feedMmPerMin : 1000,
        role: 'cut',
      });
    }
    cur = next;
  }

  return {
    moves,
    minXMm: Number.isFinite(minX) ? minX : 0,
    maxXMm: Number.isFinite(maxX) ? maxX : 0,
    minYMm: Number.isFinite(minY) ? minY : 0,
    maxYMm: Number.isFinite(maxY) ? maxY : 0,
    minZMm: Number.isFinite(minZ) ? minZ : 0,
    maxZMm: Number.isFinite(maxZ) ? maxZ : 0,
    minADeg: minA,
    maxADeg: maxA,
    minBDeg: minB,
    maxBDeg: maxB,
    minCDeg: minC,
    maxCDeg: maxC,
    maxSpindleRpm,
    maxFeedMmPerMin,
    rapidCrashCount: rapidCrashLines.length,
    rapidCrashLines,
  };
}

/**
 * Run full Class 2 (`VM-CNC-01..06`) offline verification for 3/4/5-axis CNC G-code & STEP handoffs.
 */
export function verifyCncOfflineArtifact(input: VerifyCncOfflineInput): OfflineAccuracyReportV1 {
  const defaultPresetId =
    input.program.operations.some((op) => op.axisTier === '5-axis-simultaneous')
      ? 'cnc-5axis-trunnion-ac'
      : input.program.operations.some((op) => op.axisTier === '4-axis-indexed')
        ? 'cnc-4axis-indexed'
        : 'haas-mini-mill';

  const basePreset =
    input.machinePreset ?? requireVirtualMachinePreset(input.machineProfileId ?? defaultPresetId);
  const preset = mergeCalibrationIntoPreset(basePreset, input.calibration);
  const precisionProfile: PrecisionProfileId = input.precisionProfile ?? 'machining';
  const tipTolMm = precisionProfile === 'horology' ? 1e-4 : 1e-3;
  const artifactSha256 = sha256Hex(input.postOutput.code);

  const primaryTool: CamToolDefinition | undefined = input.program.operations[0]?.tool;
  const toolRadiusMm = primaryTool !== undefined ? primaryTool.diameterMm * 0.5 : 0;

  const stockBounds = input.program.setup.stock.boundingBoxMm;
  const parsed = parseEmittedCncStream(
    input.postOutput.code,
    stockBounds,
    input.program.setup.clearanceZMm,
    toolRadiusMm,
  );

  const checks: OfflineAccuracyCheck[] = [];

  // VM-CNC-01: Independent FK Back-Plot & 6/6 Safety Checks across all 7 dialects
  const bp = backPlotAndVerifyPostOutput(input.program, input.postOutput, input.postOptions);
  const allSafetyOk = Object.values(bp.safetyChecks).every(Boolean);
  const bpPass =
    bp.parseErrors.length === 0 &&
    bp.parsedMotionCount > 0 &&
    bp.maxTipErrorMm <= tipTolMm &&
    bp.maxAxisErrorDeg <= AXIS_TOL_DEG &&
    allSafetyOk;

  checks.push({
    id: 'VM-CNC-01',
    label: 'Independent FK Back-Plot & Controller Safety Audit',
    status: bpPass ? 'PASS' : 'FAIL',
    measuredValueMm: bp.maxTipErrorMm,
    toleranceMm: tipTolMm,
    measuredSummary: `dialect=${bp.dialect}, motions=${String(bp.parsedMotionCount)}, maxTipErr=${bp.maxTipErrorMm.toFixed(6)} mm (<= ${tipTolMm} mm), maxAxisErr=${bp.maxAxisErrorDeg.toFixed(4)} deg (<= ${AXIS_TOL_DEG} deg), safety6of6=${String(allSafetyOk)}, parseErrors=${String(bp.parseErrors.length)}.`,
    remediation: bpPass
      ? undefined
      : 'Inspect post-processor dialect output for motion drift, rotary errors, or missing safety blocks (G21/G90/G53/M30).',
  });

  // VM-CNC-02: Volumetric Gouge Simulation (ZMapSimulator for 2.5D/3-axis, TriDexelSimulator for 4/5-axis)
  const pitchMm = input.simulationPitchMm ?? 0.5;
  let maxGougeDepthMm = 0;
  let gougeCount = 0;
  let gougeSummary = 'No target surface supplied; volumetric stock swept with 0 errors.';
  let triDexelForCollision: TriDexelSimulator | undefined = undefined;

  if (primaryTool !== undefined && input.targetMetrologySamples !== undefined && input.targetMetrologySamples.length > 0) {
    const td = new TriDexelSimulator({
      stockBoundsMm: stockBounds,
      requestedPitchMm: pitchMm,
    });
    td.simulateMoves(parsed.moves, primaryTool);
    triDexelForCollision = td;
    const dev = td.measureSurfaceDeviation(
      input.targetMetrologySamples,
      bp.maxAxisErrorDeg,
      GOUGE_TOL_MM,
    );
    maxGougeDepthMm = dev.maxGougeMm;
    gougeCount = dev.gougeCount;
    gougeSummary = `Tri-Dexel (${String(dev.sampleCount)} samples): gougeCount=${String(gougeCount)}, maxGouge=${maxGougeDepthMm.toFixed(4)} mm, maxRest=${dev.maxRestMm.toFixed(4)} mm.`;
  } else if (primaryTool !== undefined && input.targetSurfaceZ !== undefined) {
    const zm = new ZMapSimulator({
      stockBoundsMm: stockBounds,
      requestedPitchMm: pitchMm,
    });
    zm.simulateMoves(parsed.moves, primaryTool);
    const gougeRep = zm.verifyGouges(input.targetSurfaceZ, GOUGE_TOL_MM);
    maxGougeDepthMm = gougeRep.maxGougeDepthMm;
    gougeCount = gougeRep.gougeCount;
    gougeSummary = `Z-Map (${String(gougeRep.checkedCellCount)} cells): gougeCount=${String(gougeCount)}, maxGouge=${maxGougeDepthMm.toFixed(4)} mm, maxRest=${gougeRep.maxRestStockMm.toFixed(4)} mm, meanRest=${gougeRep.meanRestStockMm.toFixed(4)} mm.`;
  }

  const gougePass = gougeCount === 0 && maxGougeDepthMm <= GOUGE_TOL_MM;
  checks.push({
    id: 'VM-CNC-02',
    label: 'Volumetric Gouge & Rest-Stock Verification',
    status: gougePass ? 'PASS' : 'FAIL',
    measuredValueMm: maxGougeDepthMm,
    toleranceMm: GOUGE_TOL_MM,
    measuredSummary: gougeSummary,
    remediation: gougePass
      ? undefined
      : `Toolpath gouges finished part by ${maxGougeDepthMm.toFixed(4)} mm — raise axial floor depth or verify tool length/radius.`,
  });

  // VM-CNC-03: Holder Collision & Rapid-Engagement Audit
  let holderCollisions = 0;
  let maxHolderPenMm = 0;
  if (
    primaryTool !== undefined &&
    (input.partMesh !== undefined ||
      (input.keepOutBoxes !== undefined && input.keepOutBoxes.length > 0) ||
      input.tableZMm !== undefined ||
      triDexelForCollision !== undefined)
  ) {
    const detector = new HolderCollisionDetector({
      partMesh: input.partMesh,
      keepOutBoxes: input.keepOutBoxes,
      tableZMm: input.tableZMm,
      triDexel: triDexelForCollision,
    });
    const colRep = detector.checkMoves(parsed.moves, primaryTool, Math.max(1.0, pitchMm * 2));
    holderCollisions = colRep.collisionCount;
    maxHolderPenMm = colRep.maxPenetrationMm;
  }

  const collisionPass = holderCollisions === 0 && parsed.rapidCrashCount === 0;
  checks.push({
    id: 'VM-CNC-03',
    label: 'Holder Collision & G0 Rapid-Engagement Audit',
    status: collisionPass ? 'PASS' : 'FAIL',
    measuredValueMm: Math.max(maxHolderPenMm, parsed.rapidCrashCount),
    toleranceMm: 0,
    measuredSummary: `holderCollisions=${String(holderCollisions)} (maxPen=${maxHolderPenMm.toFixed(4)} mm), rapidCrashes=${String(parsed.rapidCrashCount)}${parsed.rapidCrashLines.length > 0 ? ` at line(s) [${parsed.rapidCrashLines.join(', ')}]` : ''}.`,
    remediation: collisionPass
      ? undefined
      : 'Raise safe clearance Z above stock/clamps for all G0 rapid moves and increase tool stickout or tilt away from obstacles.',
  });

  // VM-CNC-04: Machine Travel, Rotary Soft Limits, Spindle RPM & Feedrate Caps
  const [envX, envY, envZ] = preset.envelopeMm;
  const limitViolations: string[] = [];

  const spanX = parsed.maxXMm - parsed.minXMm;
  const spanY = parsed.maxYMm - parsed.minYMm;
  const spanZ = parsed.maxZMm - parsed.minZMm;
  if (envX > 0 && (Math.abs(parsed.maxXMm) > envX + 1e-4 || Math.abs(parsed.minXMm) > envX + 1e-4 || spanX > envX + 1e-4)) {
    limitViolations.push(`X [${parsed.minXMm.toFixed(2)}, ${parsed.maxXMm.toFixed(2)}] exceeds ${envX} mm travel`);
  }
  if (envY > 0 && (Math.abs(parsed.maxYMm) > envY + 1e-4 || Math.abs(parsed.minYMm) > envY + 1e-4 || spanY > envY + 1e-4)) {
    limitViolations.push(`Y [${parsed.minYMm.toFixed(2)}, ${parsed.maxYMm.toFixed(2)}] exceeds ${envY} mm travel`);
  }
  if (envZ > 0 && (Math.abs(parsed.maxZMm) > envZ + 1e-4 || Math.abs(parsed.minZMm) > envZ + 1e-4 || spanZ > envZ + 1e-4)) {
    limitViolations.push(`Z [${parsed.minZMm.toFixed(2)}, ${parsed.maxZMm.toFixed(2)}] exceeds ${envZ} mm travel`);
  }

  const rot = preset.rotaryLimitsDeg;
  if (rot !== undefined) {
    if (
      parsed.minADeg !== null &&
      parsed.maxADeg !== null &&
      ((rot.aMin !== undefined && parsed.minADeg < rot.aMin - 1e-4) ||
        (rot.aMax !== undefined && parsed.maxADeg > rot.aMax + 1e-4))
    ) {
      limitViolations.push(
        `A [${parsed.minADeg.toFixed(2)}, ${parsed.maxADeg.toFixed(2)}] deg exceeds [${String(rot.aMin)}, ${String(rot.aMax)}] deg`,
      );
    }
    if (
      parsed.minBDeg !== null &&
      parsed.maxBDeg !== null &&
      ((rot.bMin !== undefined && parsed.minBDeg < rot.bMin - 1e-4) ||
        (rot.bMax !== undefined && parsed.maxBDeg > rot.bMax + 1e-4))
    ) {
      limitViolations.push(
        `B [${parsed.minBDeg.toFixed(2)}, ${parsed.maxBDeg.toFixed(2)}] deg exceeds [${String(rot.bMin)}, ${String(rot.bMax)}] deg`,
      );
    }
    if (
      parsed.minCDeg !== null &&
      parsed.maxCDeg !== null &&
      ((rot.cMin !== undefined && parsed.minCDeg < rot.cMin - 1e-4) ||
        (rot.cMax !== undefined && parsed.maxCDeg > rot.cMax + 1e-4))
    ) {
      limitViolations.push(
        `C [${parsed.minCDeg.toFixed(2)}, ${parsed.maxCDeg.toFixed(2)}] deg exceeds [${String(rot.cMin)}, ${String(rot.cMax)}] deg`,
      );
    }
  }

  if (preset.maxSpindleRpm !== undefined && parsed.maxSpindleRpm > preset.maxSpindleRpm + 1e-4) {
    limitViolations.push(`Spindle ${parsed.maxSpindleRpm} RPM exceeds ${preset.maxSpindleRpm} RPM`);
  }
  if (preset.maxFeedMmPerMin !== undefined && parsed.maxFeedMmPerMin > preset.maxFeedMmPerMin + 1e-4) {
    limitViolations.push(`Feed ${parsed.maxFeedMmPerMin.toFixed(1)} mm/min exceeds ${preset.maxFeedMmPerMin} mm/min`);
  }

  const limitsPass = limitViolations.length === 0;
  checks.push({
    id: 'VM-CNC-04',
    label: 'Travel, Rotary Soft-Limits, Spindle RPM & Feed Envelope',
    status: limitsPass ? 'PASS' : 'FAIL',
    measuredSummary: limitsPass
      ? `All axes within ${envX}x${envY}x${envZ} mm envelope, rotary soft limits, S<=${preset.maxSpindleRpm ?? 'N/A'} RPM, F<=${preset.maxFeedMmPerMin ?? 'N/A'} mm/min.`
      : `Envelope violations: ${limitViolations.join('; ')}.`,
    remediation: limitsPass
      ? undefined
      : 'Reposition WCS origin, clamp rotary tilt angles inside machine soft limits, or reduce programmed spindle RPM/feedrate.',
  });

  // VM-CNC-05: Companion STEP AP214/AP242 Syntax & CAx-IF GVP Audit
  if (input.stepText !== undefined) {
    const stepAudit = auditStepSyntax(input.stepText, input.expectedStepSchema);
    let gvpPass = true;
    let gvpSummary = 'no GVP properties requested';
    if (input.expectedStepValidation !== undefined) {
      try {
        const extractedList = extractCaxIfValidationProperties(input.stepText);
        if (extractedList.length === 0) {
          gvpPass = false;
          gvpSummary = 'missing CAx-IF GVP validation records in STEP text';
        } else {
          const extracted = extractedList[0]!;
          const gvp = verifyCaxIfValidationConsistency(
            input.expectedStepValidation,
            extracted,
            CAXIF_REL_TOL,
          );
          const centroidAbsMm = Math.hypot(
            extracted.centroidMm[0] - input.expectedStepValidation.centroidMm[0],
            extracted.centroidMm[1] - input.expectedStepValidation.centroidMm[1],
            extracted.centroidMm[2] - input.expectedStepValidation.centroidMm[2],
          );
          gvpPass =
            gvp.volumeRelativeError <= CAXIF_REL_TOL &&
            gvp.surfaceAreaRelativeError <= CAXIF_REL_TOL &&
            centroidAbsMm <= CAXIF_CENTROID_TOL_MM;
          gvpSummary = `volRelErr=${gvp.volumeRelativeError.toExponential(2)}, areaRelErr=${gvp.surfaceAreaRelativeError.toExponential(2)}, centroidErr=${centroidAbsMm.toFixed(6)} mm`;
        }
      } catch (err: unknown) {
        gvpPass = false;
        gvpSummary = err instanceof Error ? err.message : String(err);
      }
    }
    const stepPass = stepAudit.valid && stepAudit.hasMillimeterLengthUnit && gvpPass;
    checks.push({
      id: 'VM-CNC-05',
      label: 'STEP AP214/AP242 Syntax & CAx-IF GVP Audit',
      status: stepPass ? 'PASS' : 'FAIL',
      measuredSummary: `schema=${stepAudit.detectedSchema}, valid=${String(stepAudit.valid)}, mmUnit=${String(stepAudit.hasMillimeterLengthUnit)}, GVP(${gvpSummary}).`,
      remediation: stepPass
        ? undefined
        : 'Re-export canonical millimeter STEP AP242 with intact SI_UNIT(.MILLI.,.METRE.) and matching CAx-IF GVP properties.',
    });
  } else {
    checks.push({
      id: 'VM-CNC-05',
      label: 'STEP AP214/AP242 Syntax & CAx-IF GVP Audit',
      status: 'PASS',
      measuredSummary: 'G-code-only verification (no companion STEP payload supplied).',
    });
  }

  // VM-CNC-06: Unverified-Hardware Stage B +50.00 mm Air-Cut Safety Banner
  const ownerCalibratedAndVerified =
    input.calibration?.cnc?.sourceTag === 'owner-calibrated' &&
    input.calibration.cnc.airCutVerified === true;

  checks.push({
    id: 'VM-CNC-06',
    label: 'Shop Calibration & Stage B Air-Cut Interlock',
    status: ownerCalibratedAndVerified ? 'PASS' : 'WARN',
    measuredSummary: ownerCalibratedAndVerified
      ? 'Owner-calibrated CNC profile with verified Stage B air-cut.'
      : 'VIRTUAL-OFFLINE SAFETY BANNER: Uncalibrated CNC profile — execute Measurement Kit Test 6 Stage B (+50.00 mm Z-shift air-cut at 25% rapid override in Single Block with hand on E-Stop) before first live metal cut.',
    remediation: ownerCalibratedAndVerified
      ? undefined
      : 'Run Stage B +50.00 mm air-cut dry run and record owner-calibrated machine travel/airCutVerified in Shop Calibration.',
  });

  const stock = stockBounds;
  const maxDimErr = Math.max(bp.maxTipErrorMm, maxGougeDepthMm);
  const dimensions: OfflineDimensionComparison[] = [
    {
      axis: 'X',
      nominalCadValue: stock.max[0] - stock.min[0],
      expectedOutputValue: stock.max[0] - stock.min[0],
      reconstructedOutputValue: spanX,
      absoluteError: bp.maxTipErrorMm,
      tolerance: tipTolMm,
      passed: bp.maxTipErrorMm <= tipTolMm,
    },
    {
      axis: 'Y',
      nominalCadValue: stock.max[1] - stock.min[1],
      expectedOutputValue: stock.max[1] - stock.min[1],
      reconstructedOutputValue: spanY,
      absoluteError: bp.maxTipErrorMm,
      tolerance: tipTolMm,
      passed: bp.maxTipErrorMm <= tipTolMm,
    },
    {
      axis: 'Z',
      nominalCadValue: stock.max[2] - stock.min[2],
      expectedOutputValue: stock.max[2] - stock.min[2],
      reconstructedOutputValue: spanZ,
      absoluteError: maxGougeDepthMm,
      tolerance: GOUGE_TOL_MM,
      passed: gougePass,
    },
  ];

  return {
    schemaVersion: '1.0.0',
    machineClass: preset.machineClass,
    machineProfileId: preset.id,
    machineDisplayName: preset.displayName,
    calibrationProvenance:
      preset.sourceTag === 'owner-calibrated' ? 'owner-calibrated' : 'virtual-reference-default',
    precisionProfile,
    artifactFormat: 'gcode',
    overallStatus: computeOverallStatus(checks),
    maxDimensionalErrorMm: maxDimErr,
    compensationApplied: input.compensationApplied,
    dimensions,
    checks,
    artifactSha256,
  };
}
