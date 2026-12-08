/**
 * Independent 4-Axis (`X/Y/Z/C`) + Sub-Spindle (`B/Z2`) Mill-Turn G-Code Parser,
 * Workpiece-Frame FK Back-Plot, Across-Flats/Gouge Auditor & 8/8 Safety Interlock Verifier
 * (`H-07` Phase 2, `EQ-CAM-011`, Brief `H17-T3` Option B).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports;
 * ZERO imports from `millturn-post.ts` or `millturn-cy.ts`!).
 */

import {
  getTurningToleranceMm,
  type TurningCoordinateMode,
  type TurningDialectId,
} from './turning-schema.js';
import type {
  MillTurnAcrossFlatsMeta,
  MillTurnMove,
  MillTurnOperationResult,
  MillTurnProgram,
} from './millturn-schema.js';

const MM_PER_IN = 25.4;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface MillTurnBackPlotOptions {
  readonly dialect: TurningDialectId;
  readonly expectedUnits?: 'mm' | 'in' | undefined;
  readonly expectedCoordinateMode?: TurningCoordinateMode | undefined;
}

export interface MillTurnSafetyInterlocks {
  readonly hasSafeMillTurnStartup: boolean;
  readonly hasMainSpindleStoppedBeforeLiveEngage: boolean;
  readonly hasFeedPerMinuteForLiveTooling: boolean;
  readonly hasBalancedPolarModeCancel: boolean;
  readonly hasCAxisClampDuringDrillingAndYSlot: boolean;
  readonly hasYAxisWithinMachineEnvelope: boolean;
  readonly hasSynchronizedSubSpindleTransfer: boolean;
  readonly hasZeroCollisionsAndCleanEnd: boolean;
}

export interface MillTurnBackPlotReport {
  readonly passed: boolean;
  readonly dialect: TurningDialectId;
  readonly parsedUnits: 'mm' | 'in' | null;
  readonly parsedCoordinateMode: TurningCoordinateMode;
  readonly moveCount: number;
  readonly polarMoveCount: number;
  readonly subSpindleMoveCount: number;
  readonly maxTipErrorMm: number;
  readonly maxCAxisErrorDeg: number;
  readonly maxAcrossFlatsErrorMm: number;
  readonly maxObservedYAbsMm: number;
  readonly minObservedZMm: number;
  readonly gougeCount: number;
  readonly safety: MillTurnSafetyInterlocks;
  readonly failures: readonly string[];
}

interface ParsedMotion {
  readonly lineNumber: number;
  readonly motion: 'G00' | 'G01';
  readonly inPolarMode: boolean;
  readonly cBrakeClamped: boolean;
  readonly spindleSyncActive: boolean;
  readonly rMm: number;
  readonly yMm: number;
  readonly zMm: number;
  readonly cDeg: number;
  readonly polarXcMm?: number | undefined;
  readonly polarYcMm?: number | undefined;
  readonly subZMm: number;
}

interface DialectCodeTable {
  readonly feedMin: number;
  readonly feedRev: number;
  readonly cOnM: number;
  readonly cOffM: number | null;
  readonly clampOnM: number;
  readonly clampOffM: number;
  readonly liveCwM: number;
  readonly liveCcwM: number;
  readonly liveOffM: number;
  readonly polarOnG: number | null;
  readonly polarOffG: number | null;
  readonly syncOnG: number | null;
  readonly syncOffG: number | null;
  readonly syncOnM: number | null;
  readonly syncOffM: number | null;
  readonly colletOnM: number;
  readonly linuxDigitalIo: boolean;
}

/** Independent parser dialect code table (never imported from `millturn-post.ts`). */
const BP_DIALECT_CODES: Readonly<Record<TurningDialectId, DialectCodeTable>> = {
  'haas-lathe': {
    feedMin: 98, feedRev: 99, cOnM: 154, cOffM: 155, clampOnM: 14, clampOffM: 15,
    liveCwM: 133, liveCcwM: 134, liveOffM: 135, polarOnG: 112, polarOffG: 113,
    syncOnG: 199, syncOffG: 198, syncOnM: null, syncOffM: null, colletOnM: 110, linuxDigitalIo: false,
  },
  'fanuc-lathe': {
    feedMin: 98, feedRev: 99, cOnM: 28, cOffM: 29, clampOnM: 68, clampOffM: 69,
    liveCwM: 13, liveCcwM: 14, liveOffM: 15, polarOnG: 12.1, polarOffG: 13.1,
    syncOnG: null, syncOffG: null, syncOnM: 213, syncOffM: 214, colletOnM: 110, linuxDigitalIo: false,
  },
  'linuxcnc-lathe': {
    feedMin: 94, feedRev: 95, cOnM: 19, cOffM: null, clampOnM: 64, clampOffM: 65,
    liveCwM: 3, liveCcwM: 4, liveOffM: 5, polarOnG: null, polarOffG: null,
    syncOnG: null, syncOffG: null, syncOnM: 64, syncOffM: 65, colletOnM: 64, linuxDigitalIo: true,
  },
};

function stripComments(rawLine: string): string {
  const noParen = rawLine.replace(/\([^)]*\)/g, ' ');
  const semiIdx = noParen.indexOf(';');
  return (semiIdx >= 0 ? noParen.slice(0, semiIdx) : noParen).trim().toUpperCase();
}

function parseLine(cleanLine: string): {
  readonly gCodes: readonly number[];
  readonly mCodes: readonly number[];
  readonly values: ReadonlyMap<string, number>;
  readonly spindleSelect: number | null;
} {
  const gCodes: number[] = [];
  const mCodes: number[] = [];
  const values = new Map<string, number>();
  const spMatch = /\$(\d+)/.exec(cleanLine);
  const spindleSelect = spMatch !== null ? Number(spMatch[1]!) : null;
  const re = /([A-Z])\s*([+-]?(?:\d+\.?\d*|\.\d+))/g;
  let match: RegExpExecArray | null = re.exec(cleanLine);
  while (match !== null) {
    const num = Number(match[2]!);
    if (Number.isFinite(num)) {
      if (match[1] === 'G') gCodes.push(num);
      else if (match[1] === 'M') mCodes.push(num);
      else values.set(match[1]!, num);
    }
    match = re.exec(cleanLine);
  }
  return { gCodes, mCodes, values, spindleSelect };
}

function wrapAngleDiffDeg(aDeg: number, bDeg: number): number {
  let d = (((aDeg - bDeg + 180) % 360) + 360) % 360 - 180;
  if (d <= -180) d += 360;
  return Math.abs(d);
}

/** Independently compute polygon flat normals and audit across-flats & gouges on parsed XY cuts. */
function auditPolygonFlatsAndGouges(
  meta: MillTurnAcrossFlatsMeta,
  cutPointsXY: readonly (readonly [number, number])[],
  tolMm: number,
  stockOdMm: number,
): { readonly maxAfErrorMm: number; readonly gougeCount: number } {
  if (cutPointsXY.length < 2) return { maxAfErrorMm: meta.acrossFlatsMm, gougeCount: 1 };
  const aOff = meta.acrossFlatsMm / 2 + meta.toolRadiusMm;
  const stockToolR = stockOdMm / 2 + meta.toolRadiusMm;
  const rotRad = meta.startAngleDeg * DEG2RAD;
  const normals: Array<readonly [number, number]> =
    meta.sides === 2
      ? [[-Math.sin(rotRad), Math.cos(rotRad)], [Math.sin(rotRad), -Math.cos(rotRad)]]
      : Array.from({ length: meta.sides }, (_, k) => {
          const phi = rotRad + (2 * Math.PI * (k + 1)) / meta.sides;
          return [Math.cos(phi), Math.sin(phi)] as const;
        });

  let gougeCount = 0;
  for (let i = 0; i < cutPointsXY.length - 1; i += 1) {
    const [x0, y0] = cutPointsXY[i]!;
    const [x1, y1] = cutPointsXY[i + 1]!;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const px = x0 + t * (x1 - x0);
      const py = y0 + t * (y1 - y0);
      let maxSigned = -Infinity;
      for (const [nx, ny] of normals) {
        const d = px * nx + py * ny - aOff;
        if (d > maxSigned) maxSigned = d;
      }
      const insideCyl = meta.sides !== 2 || Math.hypot(px, py) < stockToolR - tolMm - 1e-6;
      if (insideCyl && maxSigned < -(tolMm + 1e-6)) {
        gougeCount += 1;
        break;
      }
    }
  }

  let maxAfErrorMm = 0;
  for (const [nx, ny] of normals) {
    let matchedFlat = false;
    for (let i = 0; i < cutPointsXY.length - 1; i += 1) {
      const [x0, y0] = cutPointsXY[i]!;
      const [x1, y1] = cutPointsXY[i + 1]!;
      const segLen = Math.hypot(x1 - x0, y1 - y0);
      if (segLen <= 1e-6) continue;
      const normalDot = Math.abs(((x1 - x0) * nx + (y1 - y0) * ny) / segLen);
      const proj = 0.5 * (x0 + x1) * nx + 0.5 * (y0 + y1) * ny;
      if (normalDot < 0.08 && proj > 0) {
        matchedFlat = true;
        const err = Math.abs(2 * (proj - meta.toolRadiusMm) - meta.acrossFlatsMm);
        if (err > maxAfErrorMm) maxAfErrorMm = err;
      }
    }
    if (!matchedFlat) {
      maxAfErrorMm = Math.max(maxAfErrorMm, meta.acrossFlatsMm);
    }
  }
  return { maxAfErrorMm, gougeCount };
}

/**
 * Independently parse 3-dialect mill-turn G-code, reconstruct 4-axis + sub-spindle
 * workpiece-frame FK coordinates, audit across-flats & gouges, and verify all 8/8 safety interlocks.
 */
export function verifyMillTurnBackPlot(
  gcode: string,
  program: MillTurnProgram,
  options: MillTurnBackPlotOptions,
): MillTurnBackPlotReport {
  const tolMm = getTurningToleranceMm(program.precisionProfile);
  const expectedMode: TurningCoordinateMode = options.expectedCoordinateMode ?? program.machine.defaultCoordinateMode;
  const dc = BP_DIALECT_CODES[options.dialect];
  const failures: string[] = [];

  let sawG18 = false, sawG40 = false, sawG80 = false, sawFeedCode = false, sawExplicitG7G8 = false;
  let parsedUnits: 'mm' | 'in' | null = null;
  let parsedMode: TurningCoordinateMode = expectedMode;
  let activeMotion: 'G00' | 'G01' = 'G00';
  let activePlane: 'G17' | 'G18' | 'G19' = 'G18';
  let activeFeedMode: 'mm-per-min' | 'mm-per-rev' | null = null;

  let mainSpindleRunning = false, sawMainStopBeforeLive = false, cAxisActive = false;
  let cBrakeClamped = false, liveSpindleRunning = false, polarActive = false;
  let spindleSyncActive = false, sawSubSyncOn = false, sawSubSyncOff = false;
  let sawSubWcs = false, sawSubColletClamp = false;
  let sawMainStopAtEnd = false, sawHomeRetractAtEnd = false, sawProgramEnd = false;

  let hasMainSpindleStoppedBeforeLiveEngage = true;
  let hasFeedPerMinuteForLiveTooling = true;
  let hasBalancedPolarModeCancel = true;
  let hasCAxisClampDuringDrillingAndYSlot = true;
  let hasYAxisWithinMachineEnvelope = true;
  let hasSynchronizedSubSpindleTransfer = true;

  let curR = 0, curY = 0, curZ = 0, curC = 0, curSubZ = 0;
  let maxObservedYAbsMm = 0, minObservedZMm = Infinity, polarMoveCount = 0, subSpindleMoveCount = 0;
  const parsedMotions: ParsedMotion[] = [];

  const rawLines = gcode.split('\n');
  for (let li = 0; li < rawLines.length; li += 1) {
    const clean = stripComments(rawLines[li]!);
    if (clean.length === 0 || clean === '%' || /^O\d+$/.test(clean)) continue;
    const { gCodes, mCodes, values, spindleSelect } = parseLine(clean);
    const hasG = (code: number): boolean => gCodes.some((g) => Math.abs(g - code) < 1e-6);
    const hasM = (code: number): boolean => mCodes.some((m) => Math.abs(m - code) < 1e-6);
    const pWord = values.get('P');

    if (hasG(18)) { sawG18 = true; activePlane = 'G18'; }
    if (hasG(17)) activePlane = 'G17';
    if (hasG(19)) activePlane = 'G19';
    if (hasG(40)) sawG40 = true;
    if (hasG(80)) sawG80 = true;
    if (hasG(21)) parsedUnits = 'mm';
    if (hasG(20)) parsedUnits = 'in';
    if (hasG(7)) { parsedMode = 'diameter'; sawExplicitG7G8 = true; }
    if (hasG(8)) { parsedMode = 'radius'; sawExplicitG7G8 = true; }
    if (hasG(dc.feedMin)) { activeFeedMode = 'mm-per-min'; sawFeedCode = true; }
    if (hasG(dc.feedRev)) { activeFeedMode = 'mm-per-rev'; sawFeedCode = true; }
    if (hasG(55) || hasG(56) || hasG(57) || hasG(58) || hasG(59)) {
      sawSubWcs = true;
      if (spindleSyncActive) {
        hasSynchronizedSubSpindleTransfer = false;
        failures.push(`Line ${String(li + 1)}: Sub-WCS selected while spindle sync active`);
      }
    }

    if (hasG(53) || hasG(28)) {
      if (polarActive) { hasBalancedPolarModeCancel = false; failures.push(`Line ${String(li + 1)}: Home retract in polar mode`); }
      sawHomeRetractAtEnd = true;
      continue;
    }

    if (values.has('T')) {
      if (polarActive) { hasBalancedPolarModeCancel = false; failures.push(`Line ${String(li + 1)}: Tool change in polar mode`); }
      if (liveSpindleRunning) { hasMainSpindleStoppedBeforeLiveEngage = false; failures.push(`Line ${String(li + 1)}: Tool change while live spindle running`); }
      if (activePlane !== 'G18') { hasYAxisWithinMachineEnvelope = false; failures.push(`Line ${String(li + 1)}: Tool change without G18 restore`); }
      sawMainStopBeforeLive = false;
      sawMainStopAtEnd = false;
      sawHomeRetractAtEnd = false;
    }

    const isLinuxLive = dc.linuxDigitalIo && spindleSelect === 1;
    if (!isLinuxLive && (hasM(3) || hasM(4))) {
      if (liveSpindleRunning) { hasMainSpindleStoppedBeforeLiveEngage = false; failures.push(`Line ${String(li + 1)}: Main spindle started while live spindle running`); }
      mainSpindleRunning = true;
      sawMainStopBeforeLive = false;
      sawMainStopAtEnd = false;
    }
    if (!isLinuxLive && hasM(5)) {
      mainSpindleRunning = false;
      sawMainStopBeforeLive = true;
      sawMainStopAtEnd = true;
      if (dc.linuxDigitalIo) cAxisActive = false;
    }

    if (hasM(dc.cOnM)) {
      if (mainSpindleRunning || !sawMainStopBeforeLive) {
        hasMainSpindleStoppedBeforeLiveEngage = false;
        failures.push(`Line ${String(li + 1)}: C-axis engaged without prior M05 main spindle stop`);
      }
      cAxisActive = true;
    }
    if (dc.cOffM !== null && hasM(dc.cOffM)) cAxisActive = false;

    const liveStartCmd = dc.linuxDigitalIo ? isLinuxLive && (hasM(dc.liveCwM) || hasM(dc.liveCcwM)) : hasM(dc.liveCwM) || hasM(dc.liveCcwM);
    const liveStopCmd = dc.linuxDigitalIo ? isLinuxLive && hasM(dc.liveOffM) : hasM(dc.liveOffM);
    if (liveStartCmd) {
      if (mainSpindleRunning || !sawMainStopBeforeLive) {
        hasMainSpindleStoppedBeforeLiveEngage = false;
        failures.push(`Line ${String(li + 1)}: Live spindle engaged without prior M05 main spindle stop`);
      }
      liveSpindleRunning = true;
    }
    if (liveStopCmd) {
      if (polarActive) { hasBalancedPolarModeCancel = false; failures.push(`Line ${String(li + 1)}: Live stop before polar cancel`); }
      liveSpindleRunning = false;
    }

    if (dc.linuxDigitalIo) {
      if (hasM(64) && pWord === 0) cBrakeClamped = true;
      if (hasM(65) && pWord === 0) cBrakeClamped = false;
      if (hasM(64) && pWord === 1) { spindleSyncActive = true; sawSubSyncOn = true; }
      if (hasM(65) && pWord === 1) { spindleSyncActive = false; sawSubSyncOff = true; }
      if (hasM(64) && pWord === 2) {
        sawSubColletClamp = true;
        if (!spindleSyncActive) { hasSynchronizedSubSpindleTransfer = false; failures.push(`Line ${String(li + 1)}: Sub-collet clamped without active sync`); }
      }
    } else {
      if (hasM(dc.clampOnM)) cBrakeClamped = true;
      if (hasM(dc.clampOffM)) cBrakeClamped = false;
      if (dc.polarOnG !== null && hasG(dc.polarOnG)) polarActive = true;
      if (dc.polarOffG !== null && hasG(dc.polarOffG)) polarActive = false;
      if ((dc.syncOnG !== null && hasG(dc.syncOnG)) || (dc.syncOnM !== null && hasM(dc.syncOnM))) { spindleSyncActive = true; sawSubSyncOn = true; }
      if ((dc.syncOffG !== null && hasG(dc.syncOffG)) || (dc.syncOffM !== null && hasM(dc.syncOffM))) { spindleSyncActive = false; sawSubSyncOff = true; }
      if (hasM(dc.colletOnM)) {
        sawSubColletClamp = true;
        if (!spindleSyncActive) { hasSynchronizedSubSpindleTransfer = false; failures.push(`Line ${String(li + 1)}: Sub-collet clamped without active sync`); }
      }
    }

    if (hasM(30) || hasM(2)) {
      if (polarActive) { hasBalancedPolarModeCancel = false; failures.push(`Line ${String(li + 1)}: Program ended in polar mode`); }
      sawProgramEnd = true;
    }

    if (hasG(0)) activeMotion = 'G00';
    else if (hasG(1)) activeMotion = 'G01';

    if (!(values.has('X') || values.has('Y') || values.has('Z') || values.has('C') || values.has('B'))) continue;

    if (polarActive && activeMotion === 'G00') {
      hasBalancedPolarModeCancel = false;
      failures.push(`Line ${String(li + 1)}: G00 rapid executed while polar mode active`);
    }

    const unitScale = parsedUnits === 'in' ? MM_PER_IN : 1;
    const coordScale = parsedMode === 'diameter' ? 2 : 1;

    if (values.has('B')) {
      subSpindleMoveCount += 1;
      curSubZ = values.get('B')! * unitScale;
      if (values.has('C')) curC = values.get('C')!;
      parsedMotions.push({ lineNumber: li + 1, motion: activeMotion, inPolarMode: false, cBrakeClamped, spindleSyncActive, rMm: curR, yMm: curY, zMm: curZ, cDeg: curC, subZMm: curSubZ });
      continue;
    }

    if (activeMotion === 'G01' && liveSpindleRunning && activeFeedMode !== 'mm-per-min') {
      hasFeedPerMinuteForLiveTooling = false;
      failures.push(`Line ${String(li + 1)}: Live G01 cut under ${String(activeFeedMode)} instead of mm/min`);
    }

    if (values.has('Y')) {
      curY = values.get('Y')! * unitScale;
      if (Math.abs(curY) > maxObservedYAbsMm) maxObservedYAbsMm = Math.abs(curY);
      if ((!program.machine.hasYAxis && Math.abs(curY) > 1e-6) || Math.abs(curY) > program.machine.yTravelHalfMm + 1e-5) {
        hasYAxisWithinMachineEnvelope = false;
        failures.push(`Line ${String(li + 1)}: Y=${curY.toFixed(4)} mm exceeds +/-${program.machine.yTravelHalfMm.toFixed(4)} mm`);
      }
    }

    if (polarActive) {
      polarMoveCount += 1;
      const xcMm = values.has('X') ? (values.get('X')! * unitScale) / coordScale : curR * Math.cos(curC * DEG2RAD);
      const ycMm = values.has('C') ? values.get('C')! * unitScale : curR * Math.sin(curC * DEG2RAD);
      if (values.has('Z')) curZ = values.get('Z')! * unitScale;
      if (curZ < minObservedZMm) minObservedZMm = curZ;
      curR = Math.hypot(xcMm, ycMm);
      curC = Math.atan2(ycMm, xcMm) * RAD2DEG;
      parsedMotions.push({ lineNumber: li + 1, motion: activeMotion, inPolarMode: true, cBrakeClamped, spindleSyncActive, rMm: curR, yMm: curY, zMm: curZ, cDeg: curC, polarXcMm: xcMm, polarYcMm: ycMm, subZMm: curSubZ });
    } else {
      if (values.has('X')) curR = (values.get('X')! * unitScale) / coordScale;
      if (values.has('Z')) { curZ = values.get('Z')! * unitScale; if (curZ < minObservedZMm) minObservedZMm = curZ; }
      if (values.has('C')) {
        const nextC = values.get('C')!;
        if (cBrakeClamped && Math.abs(nextC - curC) > 1e-4) {
          hasCAxisClampDuringDrillingAndYSlot = false;
          failures.push(`Line ${String(li + 1)}: C-axis indexed while C-brake clamped`);
        }
        curC = nextC;
      }
      parsedMotions.push({ lineNumber: li + 1, motion: activeMotion, inPolarMode: false, cBrakeClamped, spindleSyncActive, rMm: curR, yMm: curY, zMm: curZ, cDeg: curC, subZMm: curSubZ });
    }
  }

  const expectedMotions: Array<{ readonly op: MillTurnOperationResult; readonly move: MillTurnMove; readonly rMm: number; readonly yMm: number; readonly zMm: number; readonly cDeg: number; readonly subZMm: number }> = [];
  let eR = 0, eY = 0, eZ = 0, eC = 0, eSubZ = 0;
  for (const op of program.operations) {
    for (const m of op.moves) {
      if (m.kind === 'rapid' || m.kind === 'linear' || m.kind === 'parting-cutoff' || m.kind === 'sub-rapid' || m.kind === 'sub-linear') {
        if (m.rMm !== undefined) eR = m.rMm;
        if (m.yMm !== undefined) eY = m.yMm;
        if (m.zMm !== undefined) eZ = m.zMm;
        if (m.cDeg !== undefined) eC = m.cDeg;
        if (m.subZMm !== undefined) eSubZ = m.subZMm;
        if (m.subCDeg !== undefined) eC = m.subCDeg;
        expectedMotions.push({ op, move: m, rMm: eR, yMm: eY, zMm: eZ, cDeg: eC, subZMm: eSubZ });
      }
    }
  }

  if (parsedMotions.length !== expectedMotions.length) {
    failures.push(`Motion count mismatch: parsed ${String(parsedMotions.length)} vs expected ${String(expectedMotions.length)}`);
  }

  let maxTipErrorMm = 0, maxCAxisErrorDeg = 0;
  const polygonCutPoints = new Map<string, Array<readonly [number, number]>>();
  const pairCount = Math.min(parsedMotions.length, expectedMotions.length);

  for (let i = 0; i < pairCount; i += 1) {
    const pm = parsedMotions[i]!;
    const em = expectedMotions[i]!;

    if (
      pm.motion === 'G01' &&
      (em.op.kind === 'millturn-axial-bolt-circle' ||
        em.op.kind === 'millturn-radial-cross-drill' ||
        em.op.kind === 'millturn-y-axis-slot' ||
        (em.op.kind === 'millturn-swiss-subspindle-transfer' && em.move.kind === 'linear')) &&
      !pm.cBrakeClamped
    ) {
      hasCAxisClampDuringDrillingAndYSlot = false;
      failures.push(`Line ${String(pm.lineNumber)}: ${em.op.kind} cut without active C-brake clamp`);
    }

    if (em.move.kind === 'parting-cutoff') {
      if (!pm.spindleSyncActive) {
        hasSynchronizedSubSpindleTransfer = false;
        failures.push(`Line ${String(pm.lineNumber)}: Parting cutoff without active spindle sync`);
      }
      if (em.op.subSpindleMeta !== undefined) {
        const observedClr = pm.subZMm - pm.zMm;
        if (observedClr < em.op.subSpindleMeta.minTransferClearanceMm - 1e-4) {
          hasSynchronizedSubSpindleTransfer = false;
          failures.push(
            `Line ${String(pm.lineNumber)}: Observed sub-spindle collet/parting clearance ${observedClr.toFixed(4)} mm < ${em.op.subSpindleMeta.minTransferClearanceMm.toFixed(4)} mm`,
          );
        }
      }
    }

    if (em.move.kind === 'sub-rapid' || em.move.kind === 'sub-linear') {
      maxTipErrorMm = Math.max(maxTipErrorMm, Math.abs(pm.subZMm - em.subZMm));
      maxCAxisErrorDeg = Math.max(maxCAxisErrorDeg, wrapAngleDiffDeg(pm.cDeg, em.cDeg));
    } else if (em.move.polarXcMm !== undefined && em.move.polarYcMm !== undefined) {
      const fx = pm.inPolarMode && pm.polarXcMm !== undefined ? pm.polarXcMm : pm.rMm * Math.cos(pm.cDeg * DEG2RAD);
      const fy = pm.inPolarMode && pm.polarYcMm !== undefined ? pm.polarYcMm : pm.rMm * Math.sin(pm.cDeg * DEG2RAD);
      maxTipErrorMm = Math.max(maxTipErrorMm, Math.hypot(fx - em.move.polarXcMm, fy - em.move.polarYcMm, pm.zMm - em.zMm));
      maxCAxisErrorDeg = Math.max(maxCAxisErrorDeg, wrapAngleDiffDeg(Math.atan2(fy, fx) * RAD2DEG, em.cDeg));
      if (em.op.acrossFlatsMeta !== undefined && pm.motion === 'G01' && pm.zMm <= em.op.acrossFlatsMeta.zStartMm + 1e-6) {
        const pts = polygonCutPoints.get(em.op.operationId) ?? [];
        pts.push([fx, fy]);
        polygonCutPoints.set(em.op.operationId, pts);
      }
    } else {
      maxTipErrorMm = Math.max(maxTipErrorMm, Math.hypot(pm.rMm - em.rMm, pm.yMm - em.yMm, pm.zMm - em.zMm));
      if (em.move.cDeg !== undefined) maxCAxisErrorDeg = Math.max(maxCAxisErrorDeg, wrapAngleDiffDeg(pm.cDeg, em.cDeg));
    }
  }

  let maxAcrossFlatsErrorMm = 0, gougeCount = 0;
  for (const op of program.operations) {
    if (op.acrossFlatsMeta !== undefined) {
      const res = auditPolygonFlatsAndGouges(op.acrossFlatsMeta, polygonCutPoints.get(op.operationId) ?? [], tolMm, program.stock.stockOdMm);
      maxAcrossFlatsErrorMm = Math.max(maxAcrossFlatsErrorMm, res.maxAfErrorMm);
      gougeCount += res.gougeCount;
    }
  }

  const unitsOk = parsedUnits !== null && (options.expectedUnits === undefined || parsedUnits === options.expectedUnits);
  const modeOk = parsedMode === expectedMode && (dc.linuxDigitalIo ? sawExplicitG7G8 : true);
  const hasSafeMillTurnStartup = sawG18 && sawG40 && sawG80 && sawFeedCode && unitsOk && modeOk;
  if (!hasSafeMillTurnStartup) failures.push('Missing safe mill-turn startup modal group');
  if (polarActive) { hasBalancedPolarModeCancel = false; failures.push('Polar mode uncancelled at EOF'); }
  if (program.hasSubSpindleTransfer && (!sawSubSyncOn || !sawSubSyncOff || !sawSubColletClamp || !sawSubWcs || spindleSyncActive)) {
    hasSynchronizedSubSpindleTransfer = false;
    failures.push('Incomplete synchronized sub-spindle transfer sequence');
  }
  const chuckOk = !Number.isFinite(minObservedZMm) || minObservedZMm >= program.stock.chuckClearanceZMm - 1e-4;
  if (!chuckOk) failures.push(`Chuck collision: min Z=${minObservedZMm.toFixed(4)} < ${program.stock.chuckClearanceZMm.toFixed(4)}`);
  const cleanEndOk = sawProgramEnd && sawHomeRetractAtEnd && sawMainStopAtEnd && !liveSpindleRunning && !cAxisActive && !cBrakeClamped && activePlane === 'G18';
  if (!cleanEndOk) failures.push('Unclean program end state');
  const hasZeroCollisionsAndCleanEnd = chuckOk && gougeCount === 0 && cleanEndOk;

  if (maxTipErrorMm > tolMm + 1e-7) failures.push(`Max FK tip error ${maxTipErrorMm.toFixed(6)} > ${tolMm.toFixed(6)} mm`);
  if (maxCAxisErrorDeg > 1e-3 + 1e-9) failures.push(`Max C-axis error ${maxCAxisErrorDeg.toFixed(6)} > 1e-3 deg`);
  if (maxAcrossFlatsErrorMm > tolMm + 1e-7) failures.push(`Max across-flats error ${maxAcrossFlatsErrorMm.toFixed(6)} > ${tolMm.toFixed(6)} mm`);
  if (gougeCount > 0) failures.push(`Polygon gouge auditor detected ${String(gougeCount)} gouge(s)`);

  const safety: MillTurnSafetyInterlocks = {
    hasSafeMillTurnStartup, hasMainSpindleStoppedBeforeLiveEngage, hasFeedPerMinuteForLiveTooling,
    hasBalancedPolarModeCancel, hasCAxisClampDuringDrillingAndYSlot, hasYAxisWithinMachineEnvelope,
    hasSynchronizedSubSpindleTransfer, hasZeroCollisionsAndCleanEnd,
  };
  const allSafetyPass = Object.values(safety).every(Boolean);

  return {
    passed: allSafetyPass && failures.length === 0,
    dialect: options.dialect,
    parsedUnits,
    parsedCoordinateMode: parsedMode,
    moveCount: parsedMotions.length,
    polarMoveCount,
    subSpindleMoveCount,
    maxTipErrorMm,
    maxCAxisErrorDeg,
    maxAcrossFlatsErrorMm,
    maxObservedYAbsMm,
    minObservedZMm: Number.isFinite(minObservedZMm) ? minObservedZMm : 0,
    gougeCount,
    safety,
    failures,
  };
}
