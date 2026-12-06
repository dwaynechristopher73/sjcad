/**
 * Headless 3-Dialect Deterministic Lathe Post-Processor (`H-07` / `G-09`, `EQ-CAM-009`).
 *
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports).
 * Supports:
 * - `haas-lathe` (`.nc`): Haas NGC ST/TL series (`G18 G21/G20 G40 G80 G99`, `T0101`, `G50 S<max>` before `G96`, `G32`/`G76`, `G53 G00 X0 Z0`, `M30`)
 * - `fanuc-lathe` (`.nc`): Fanuc 0i-TF / Citizen-class Swiss (`G18 G21/G20 G40 G80 G99`, `T0101`, `G50 S<max>` before `G96`, `G32`/two-line `G76`, `G28 U0 W0`, `M30`)
 * - `linuxcnc-lathe` (`.ngc`): LinuxCNC / Tormach 15L Slant-PRO (explicit `G7`/`G8`, `G18 G21/G20 G40 G80 G90 G95`, `G96 D<max> S<Vc>`, `G33 K<pitch>`/`G76`, `G53 G00 X0 Z0`, `M30`)
 *
 * Guarantees `K-08` LF-only zero-timestamp byte determinism and `OR-08` `sourceTag: 'reference-default'` safety warnings.
 */

import { CamValidationError, type CamSourceTag } from '../library/tool-library.js';
import {
  validateTurningProgram,
  type TurningCoordinateMode,
  type TurningDialectId,
  type TurningOperationResult,
  type TurningProgram,
} from './turning-schema.js';

const MM_PER_INCH = 25.4;
const M_MIN_TO_SFM = 1000 / (MM_PER_INCH * 12); // exact 3.280839895013123

/** Canonical ordered list of supported lathe post-processor dialects. */
export const TURNING_DIALECT_ORDER: readonly TurningDialectId[] = [
  'haas-lathe',
  'fanuc-lathe',
  'linuxcnc-lathe',
];

/** Static metadata descriptor for a lathe post-processor dialect. */
export interface TurningDialectDescriptor {
  readonly id: TurningDialectId;
  readonly label: string;
  readonly fileExtension: '.nc' | '.ngc';
  readonly usesPercentDelimiters: boolean;
  readonly requiresExplicitG7G8: boolean;
  readonly feedPerRevCode: 'G99' | 'G95';
  readonly homeRetractLine: string;
  readonly sourceTag: CamSourceTag;
}

/** Dialect descriptor table (`sourceTag: 'reference-default'` per `OR-08`). */
export const TURNING_DIALECT_DESCRIPTORS: Readonly<Record<TurningDialectId, TurningDialectDescriptor>> = {
  'haas-lathe': {
    id: 'haas-lathe',
    label: 'Haas NGC Lathe (ST-10 / TL-1)',
    fileExtension: '.nc',
    usesPercentDelimiters: true,
    requiresExplicitG7G8: false,
    feedPerRevCode: 'G99',
    homeRetractLine: 'G53 G00 X0.0000 Z0.0000',
    sourceTag: 'reference-default',
  },
  'fanuc-lathe': {
    id: 'fanuc-lathe',
    label: 'Fanuc 0i-TF / Swiss Lathe',
    fileExtension: '.nc',
    usesPercentDelimiters: true,
    requiresExplicitG7G8: false,
    feedPerRevCode: 'G99',
    homeRetractLine: 'G28 U0.0000 W0.0000',
    sourceTag: 'reference-default',
  },
  'linuxcnc-lathe': {
    id: 'linuxcnc-lathe',
    label: 'LinuxCNC / Tormach 15L Slant-PRO Lathe',
    fileExtension: '.ngc',
    usesPercentDelimiters: false,
    requiresExplicitG7G8: true,
    feedPerRevCode: 'G95',
    homeRetractLine: 'G53 G00 X0.0000 Z0.0000',
    sourceTag: 'reference-default',
  },
};

/** Post-processor options for `postProcessTurningProgram`. */
export interface TurningPostOptions {
  readonly dialect: TurningDialectId;
  readonly units?: 'mm' | 'in' | undefined;
  readonly coordinateMode?: TurningCoordinateMode | undefined;
  readonly programNumber?: number | undefined;
  /** Emit dialect-native `G76` canned threading cycle instead of expanded `G32`/`G33` passes (default `false`). */
  readonly emitCannedThreadCycle?: boolean | undefined;
  readonly lineNumbers?: boolean | undefined;
}

/** Deterministic lathe NC post-processing result. */
export interface TurningPostOutput {
  readonly dialect: TurningDialectId;
  readonly fileExtension: '.nc' | '.ngc';
  readonly units: 'mm' | 'in';
  readonly coordinateMode: TurningCoordinateMode;
  readonly sourceTag: CamSourceTag;
  readonly gcode: string;
  readonly lineCount: number;
  readonly byteLength: number;
  readonly warnings: readonly string[];
}

function normZero(v: number): number {
  return Math.abs(v) < 1e-12 ? 0 : v;
}

function fmt(value: number, decimals: number): string {
  const scale = 10 ** decimals;
  return normZero(Math.round(value * scale) / scale).toFixed(decimals);
}

function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

function sanitizeComment(text: string): string {
  const clean = text.replace(/[\r\n()]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `(${clean})`;
}

function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/** Emit a dialect-native canned `G76` threading cycle directly from exact `op.threadCycleMeta`. */
function emitCannedG76(
  dialect: TurningDialectId,
  op: TurningOperationResult,
  units: 'mm' | 'in',
  unitScale: number,
  coordScale: number,
  decimals: number,
): string[] {
  const meta = op.threadCycleMeta;
  if (meta === undefined) {
    throw new CamValidationError('INVALID_OPERATION', 'threadCycleMeta is required for canned G76 cycle', 'threadCycleMeta');
  }
  const pitch = meta.pitchMm / unitScale;
  const zEnd = meta.zEndMm / unitScale;
  const xMinor = (meta.minorRadiusMm * coordScale) / unitScale;
  const depthUnit = meta.totalDepthMm / unitScale;
  const firstUnit = meta.firstCutDepthMm / unitScale;

  if (dialect === 'haas-lathe') {
    return [
      `G76 X${fmt(xMinor, decimals)} Z${fmt(zEnd, decimals)} K${fmt(depthUnit, decimals)} D${fmt(firstUnit, decimals)} A60 F${fmt(pitch, decimals)}`,
    ];
  }
  if (dialect === 'fanuc-lathe') {
    const pCode = `${pad2(meta.springPassCount)}0060`;
    // Fanuc G76 integer P/Q use 0.001 mm increments in G21 (mm) and 0.0001 in increments in G20 (in)
    const incScale = units === 'in' ? 10_000 / MM_PER_INCH : 1000;
    const depthInc = Math.max(1, Math.round(meta.totalDepthMm * incScale));
    const firstInc = Math.max(1, Math.round(meta.firstCutDepthMm * incScale));
    const minCutInc = Math.max(units === 'in' ? 1 : 10, Math.round(firstInc * 0.25));
    const finishAllow = fmt(0.02 / unitScale, 4);
    return [
      `G76 P${pCode} Q${String(minCutInc)} R${finishAllow}`,
      `G76 X${fmt(xMinor, decimals)} Z${fmt(zEnd, decimals)} P${String(depthInc)} Q${String(firstInc)} F${fmt(pitch, decimals)}`,
    ];
  }
  // linuxcnc-lathe: G76 P<pitch> Z<zEnd> I<peakOffsetFromDriveLine> J<initialCut> R2.0 K<fullDepth> H<spring>
  // Drive line is at clearanceRadiusMm (> majorRadiusMm); I = majorRadiusMm - clearanceRadiusMm (< 0)
  // so driveLine + I - K === majorRadiusMm - totalDepthMm === minorRadiusMm!
  const peakOffset = (meta.majorRadiusMm - meta.clearanceRadiusMm) / unitScale;
  return [
    `G76 P${fmt(pitch, decimals)} Z${fmt(zEnd, decimals)} I${fmt(peakOffset, decimals)} J${fmt(firstUnit, decimals)} R2.0 K${fmt(depthUnit, decimals)} H${String(meta.springPassCount)}`,
  ];
}

/**
 * Deterministically lower a validated `TurningProgram` IR into lathe G-code (`EQ-CAM-009`).
 * Output is strictly LF-only (`\n`) with zero timestamps (`K-08` `3x` SHA-256 identical).
 */
export function postProcessTurningProgram(
  program: TurningProgram,
  options: TurningPostOptions,
): TurningPostOutput {
  validateTurningProgram(program);
  const desc = TURNING_DIALECT_DESCRIPTORS[options.dialect];
  if (desc === undefined) {
    throw new CamValidationError(
      'UNSUPPORTED_DIALECT_FEATURE',
      `Unsupported turning dialect: ${String(options.dialect)}`,
      'dialect',
    );
  }
  const units = options.units ?? 'mm';
  const coordinateMode: TurningCoordinateMode = options.coordinateMode ?? 'diameter';
  const progNum = options.programNumber ?? 1001;
  if (!Number.isInteger(progNum) || progNum < 1 || progNum > 9999) {
    throw new CamValidationError('INVALID_OPERATION', 'programNumber must be integer in 1..9999', 'programNumber');
  }

  const unitScale = units === 'in' ? MM_PER_INCH : 1;
  const coordScale = coordinateMode === 'diameter' ? 2 : 1;
  const decimals =
    units === 'in'
      ? 6
      : program.precisionProfile === 'horology'
        ? 5
        : 4;
  const feedDecimals = units === 'in' ? 6 : 4;

  const lines: string[] = [];
  const warnings: string[] = [...program.warnings];
  let nSeq = 10;
  const pushCode = (line: string): void => {
    if (options.lineNumbers && !line.startsWith('%') && !line.startsWith('O') && !line.startsWith('(')) {
      lines.push(`N${String(nSeq)} ${line}`);
      nSeq += 10;
    } else {
      lines.push(line);
    }
  };

  if (desc.usesPercentDelimiters) {
    pushCode('%');
    pushCode(`O${String(progNum).padStart(4, '0')}`);
  }

  pushCode(sanitizeComment(`SJ CAD H-07 TURNING PROGRAM: ${program.id}`));
  pushCode(sanitizeComment(`DIALECT: ${desc.label} | SOURCE-TAG: ${program.stock.sourceTag}`));
  pushCode(
    sanitizeComment(
      `UNITS: ${units.toUpperCase()} | MODE: ${coordinateMode.toUpperCase()} (${coordinateMode === 'diameter' ? 'G7 X=2R' : 'G8 X=R'}) | STYLE: ${program.stock.machineStyle.toUpperCase()}`,
    ),
  );
  pushCode(
    sanitizeComment(
      `OR-08 SAFETY: DRY-RUN REQUIRED BEFORE CUTTING - VERIFY CHUCK/COLLET CLEARANCE Z >= ${fmt(program.stock.chuckClearanceZMm / unitScale, decimals)} ${units.toUpperCase()}`,
    ),
  );

  // Safe startup block
  const unitCode = units === 'in' ? 'G20' : 'G21';
  if (desc.requiresExplicitG7G8) {
    const modeCode = coordinateMode === 'diameter' ? 'G7' : 'G8';
    pushCode(`${modeCode} G18 ${unitCode} G40 G80 G90 ${desc.feedPerRevCode}`);
  } else {
    pushCode(`G18 ${unitCode} G40 G80 ${desc.feedPerRevCode}`);
  }
  pushCode(program.wcsOffset);

  for (let opIdx = 0; opIdx < program.operations.length; opIdx += 1) {
    const op = program.operations[opIdx]!;
    if (opIdx > 0) {
      pushCode(desc.homeRetractLine);
    }

    const useCannedG76 = options.emitCannedThreadCycle === true && op.kind === 'turn-od-thread';
    let g76ApproachEmitted = false;
    let g76Emitted = false;
    let activeToolWritten = false;

    for (const m of op.moves) {
      if (m.kind === 'comment') {
        pushCode(sanitizeComment(m.text ?? ''));
      } else if (m.kind === 'tool-change') {
        const tNum = m.toolNumber ?? op.tool.toolNumber;
        const oNum = m.offsetRegister ?? op.tool.offsetRegister;
        if (options.dialect === 'linuxcnc-lathe') {
          pushCode(sanitizeComment(`TOOL T${pad2(tNum)}${pad2(oNum)}: ${m.text ?? op.tool.name}`));
          pushCode(`T${pad2(tNum)} M06 G43`);
        } else {
          pushCode(`T${pad2(tNum)}${pad2(oNum)} ${sanitizeComment(m.text ?? op.tool.name)}`);
        }
        activeToolWritten = true;
      } else if (m.kind === 'spindle-css') {
        const maxRpm = Math.round(m.maxRpmClamp ?? 0);
        const vcRaw = m.surfaceSpeedMPerMin ?? 0;
        if (maxRpm <= 0 || vcRaw <= 0) {
          throw new CamValidationError('INVALID_OPERATION', 'spindle-css requires maxRpmClamp > 0 and surfaceSpeedMPerMin > 0', 'maxRpmClamp');
        }
        const vcOut = units === 'in' ? vcRaw * M_MIN_TO_SFM : vcRaw;
        if (options.dialect === 'linuxcnc-lathe') {
          pushCode(`G96 D${String(maxRpm)} S${fmt(vcOut, 1)} M03`);
        } else {
          pushCode(`G50 S${String(maxRpm)}`);
          pushCode(`G96 S${fmt(vcOut, 1)} M03`);
        }
      } else if (m.kind === 'spindle-rpm') {
        const rpm = Math.round(m.rpm ?? 0);
        if (rpm <= 0) {
          throw new CamValidationError('INVALID_OPERATION', 'spindle-rpm requires rpm > 0', 'rpm');
        }
        pushCode(`G97 S${String(rpm)} M03`);
      } else if (m.kind === 'spindle-off') {
        pushCode('M05');
      } else if (m.kind === 'coolant') {
        if (m.coolant === 'off') pushCode('M09');
        else if (m.coolant === 'mist') pushCode('M07');
        else pushCode('M08');
      } else if (m.kind === 'rapid') {
        if (useCannedG76) {
          // Emit ONLY the initial safe-clearance drive-line rapid (>= majorRadius) before G76;
          // skip per-pass infeed/retract rapids so tool NEVER rapids inside part OD before G76!
          if (g76ApproachEmitted) continue;
          g76ApproachEmitted = true;
        }
        const parts = ['G00'];
        if (m.rMm !== undefined) parts.push(`X${fmt((m.rMm * coordScale) / unitScale, decimals)}`);
        if (m.zMm !== undefined) parts.push(`Z${fmt(m.zMm / unitScale, decimals)}`);
        pushCode(parts.join(' '));
      } else if (m.kind === 'linear') {
        const parts = ['G01'];
        if (m.rMm !== undefined) parts.push(`X${fmt((m.rMm * coordScale) / unitScale, decimals)}`);
        if (m.zMm !== undefined) parts.push(`Z${fmt(m.zMm / unitScale, decimals)}`);
        if (m.feedMmPerRev !== undefined) parts.push(`F${fmt(m.feedMmPerRev / unitScale, feedDecimals)}`);
        pushCode(parts.join(' '));
      } else if (m.kind === 'arc-cw' || m.kind === 'arc-ccw') {
        const code = m.kind === 'arc-cw' ? 'G02' : 'G03';
        const parts = [code];
        if (m.rMm !== undefined) parts.push(`X${fmt((m.rMm * coordScale) / unitScale, decimals)}`);
        if (m.zMm !== undefined) parts.push(`Z${fmt(m.zMm / unitScale, decimals)}`);
        if (m.centerOffsetRMm !== undefined) parts.push(`I${fmt(m.centerOffsetRMm / unitScale, decimals)}`);
        if (m.centerOffsetZMm !== undefined) parts.push(`K${fmt(m.centerOffsetZMm / unitScale, decimals)}`);
        if (m.feedMmPerRev !== undefined) parts.push(`F${fmt(m.feedMmPerRev / unitScale, feedDecimals)}`);
        pushCode(parts.join(' '));
      } else if (m.kind === 'thread-pass') {
        if (useCannedG76) {
          if (!g76Emitted) {
            for (const line of emitCannedG76(options.dialect, op, units, unitScale, coordScale, decimals)) {
              pushCode(line);
            }
            g76Emitted = true;
          }
          continue;
        }
        const xVal = ((m.rMm ?? 0) * coordScale) / unitScale;
        const zVal = (m.zMm ?? 0) / unitScale;
        const pitchVal = (m.pitchMm ?? 1.0) / unitScale;
        if (options.dialect === 'linuxcnc-lathe') {
          pushCode(`G33 X${fmt(xVal, decimals)} Z${fmt(zVal, decimals)} K${fmt(pitchVal, decimals)}`);
        } else {
          pushCode(`G32 X${fmt(xVal, decimals)} Z${fmt(zVal, decimals)} F${fmt(pitchVal, decimals)}`);
        }
      }
    }
    if (!activeToolWritten) {
      warnings.push(`Operation ${op.operationId} did not emit an explicit tool-change move.`);
    }
  }

  pushCode('M09');
  pushCode('M05');
  pushCode(desc.homeRetractLine);
  pushCode('M30');
  if (desc.usesPercentDelimiters) {
    pushCode('%');
  }

  const gcode = `${lines.join('\n')}\n`;
  return {
    dialect: options.dialect,
    fileExtension: desc.fileExtension,
    units,
    coordinateMode,
    sourceTag: program.stock.sourceTag,
    gcode,
    lineCount: lines.length,
    byteLength: utf8ByteLength(gcode),
    warnings,
  };
}
