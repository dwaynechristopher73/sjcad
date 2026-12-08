/**
 * Headless 3-Dialect Deterministic Mill-Turn & Swiss Sub-Spindle Post-Processor
 * (`H-07` Phase 2, `EQ-CAM-011`, `ADR 033` Reconciliation #5, `K-08`, `OR-08`).
 * Strictly headless pure TypeScript (zero DOM/Three.js/`occt-wasm` imports).
 * Guarantees LF-only (`\n`), zero timestamps (`K-08 3x` SHA-256 identical).
 */

import { CamValidationError, type CamSourceTag } from '../library/tool-library.js';
import type { TurningCoordinateMode, TurningDialectId } from './turning-schema.js';
import { validateMillTurnProgram, type MillTurnProgram } from './millturn-schema.js';

const MM_PER_INCH = 25.4;

export const MILLTURN_DIALECT_ORDER: readonly TurningDialectId[] = Object.freeze([
  'haas-lathe',
  'fanuc-lathe',
  'linuxcnc-lathe',
]);

export interface MillTurnDialectDescriptor {
  readonly id: TurningDialectId;
  readonly label: string;
  readonly fileExtension: '.nc' | '.ngc';
  readonly usesPercentDelimiters: boolean;
  readonly requiresExplicitG7G8: boolean;
  readonly feedPerMinCode: 'G98' | 'G94';
  readonly feedPerRevCode: 'G99' | 'G95';
  readonly polarOnCode: 'G112' | 'G12.1' | null;
  readonly polarOffCode: 'G113' | 'G13.1' | null;
  readonly cAxisOn: string;
  readonly cAxisOff: string;
  readonly cClampOn: string;
  readonly cClampOff: string;
  readonly liveOff: string;
  readonly syncOff: string;
  readonly colletOn: string;
  readonly colletOff: string;
  readonly homeRetractLine: string;
  readonly sourceTag: CamSourceTag;
}

/** Frozen 3-dialect descriptor table (`ADR 033` Reconciliation #5, `OR-08` `reference-default`). */
export const MILLTURN_DIALECT_DESCRIPTORS: Readonly<Record<TurningDialectId, MillTurnDialectDescriptor>> =
  Object.freeze({
    'haas-lathe': Object.freeze({
      id: 'haas-lathe', label: 'Haas NGC ST-Y Mill-Turn', fileExtension: '.nc',
      usesPercentDelimiters: true, requiresExplicitG7G8: false,
      feedPerMinCode: 'G98', feedPerRevCode: 'G99', polarOnCode: 'G112', polarOffCode: 'G113',
      cAxisOn: 'M154', cAxisOff: 'M155', cClampOn: 'M14', cClampOff: 'M15',
      liveOff: 'M135', syncOff: 'G198', colletOn: 'M110', colletOff: 'M111',
      homeRetractLine: 'G53 G00 X0.0000 Z0.0000', sourceTag: 'reference-default',
    }),
    'fanuc-lathe': Object.freeze({
      id: 'fanuc-lathe', label: 'Fanuc 0i-TF / Citizen-Class Swiss Mill-Turn', fileExtension: '.nc',
      usesPercentDelimiters: true, requiresExplicitG7G8: false,
      feedPerMinCode: 'G98', feedPerRevCode: 'G99', polarOnCode: 'G12.1', polarOffCode: 'G13.1',
      cAxisOn: 'M28', cAxisOff: 'M29', cClampOn: 'M68', cClampOff: 'M69',
      liveOff: 'M15', syncOff: 'M214', colletOn: 'M110', colletOff: 'M111',
      homeRetractLine: 'G28 U0.0000 W0.0000', sourceTag: 'reference-default',
    }),
    'linuxcnc-lathe': Object.freeze({
      id: 'linuxcnc-lathe', label: 'LinuxCNC C/Y Mill-Turn', fileExtension: '.ngc',
      usesPercentDelimiters: false, requiresExplicitG7G8: true,
      feedPerMinCode: 'G94', feedPerRevCode: 'G95', polarOnCode: null, polarOffCode: null,
      cAxisOn: 'M19 R0', cAxisOff: 'M05', cClampOn: 'M64 P0', cClampOff: 'M65 P0',
      liveOff: 'M5 $1', syncOff: 'M65 P1', colletOn: 'M64 P2', colletOff: 'M65 P2',
      homeRetractLine: 'G53 G00 X0.0000 Z0.0000', sourceTag: 'reference-default',
    }),
  });

export interface MillTurnPostOptions {
  readonly dialect: TurningDialectId;
  readonly units?: 'mm' | 'in' | undefined;
  readonly coordinateMode?: TurningCoordinateMode | undefined;
  readonly programNumber?: number | undefined;
  readonly lineNumbers?: boolean | undefined;
}

export interface MillTurnPostOutput {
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

function fmt(value: number, decimals: number): string {
  const scale = 10 ** decimals;
  const rounded = Math.round(value * scale) / scale;
  return (Math.abs(rounded) < 1e-12 ? 0 : rounded).toFixed(decimals);
}

function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

function sanitizeComment(text: string): string {
  return `(${text.replace(/[\r\n()]+/g, ' ').replace(/\s+/g, ' ').trim()})`;
}

function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i += 1) {
    const c = str.charCodeAt(i);
    if (c < 0x80) bytes += 1;
    else if (c < 0x800) bytes += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { bytes += 4; i += 1; }
    else bytes += 3;
  }
  return bytes;
}

/** Deterministically lower a validated `MillTurnProgram` into 3-dialect CNC G-code (`EQ-CAM-011`). */
export function postProcessMillTurnProgram(
  program: MillTurnProgram,
  options: MillTurnPostOptions,
): MillTurnPostOutput {
  validateMillTurnProgram(program);
  const desc = MILLTURN_DIALECT_DESCRIPTORS[options.dialect];
  if (desc === undefined) {
    throw new CamValidationError('UNSUPPORTED_DIALECT_FEATURE', `Unsupported dialect: ${String(options.dialect)}`, 'dialect');
  }
  const units = options.units ?? 'mm';
  const coordinateMode = options.coordinateMode ?? program.machine.defaultCoordinateMode;
  const progNum = options.programNumber ?? 2001;
  if (!Number.isInteger(progNum) || progNum < 1 || progNum > 9999) {
    throw new CamValidationError('INVALID_OPERATION', 'programNumber must be an integer in 1..9999', 'programNumber');
  }

  const unitScale = units === 'in' ? MM_PER_INCH : 1;
  const coordScale = coordinateMode === 'diameter' ? 2 : 1;
  const decimals = units === 'in' ? 6 : program.precisionProfile === 'horology' ? 5 : 4;
  const feedDecimals = units === 'in' ? 6 : 4;

  const lines: string[] = [];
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

  pushCode(sanitizeComment(`SJ CAD H-07 MILL-TURN PROGRAM: ${program.id}`));
  pushCode(sanitizeComment(`DIALECT: ${desc.label} | SOURCE-TAG: ${program.machine.sourceTag}`));
  pushCode(
    sanitizeComment(
      `UNITS: ${units.toUpperCase()} | MODE: ${coordinateMode.toUpperCase()} | Y-TRAVEL: +/-${fmt(program.machine.yTravelHalfMm / unitScale, decimals)} ${units.toUpperCase()}`,
    ),
  );
  pushCode(
    sanitizeComment(
      `OR-08 SAFETY: DRY-RUN REQUIRED - VERIFY C-BRAKE, Y-LIMITS, CHUCK Z >= ${fmt(program.stock.chuckClearanceZMm / unitScale, decimals)}, AND SUB-SPINDLE SYNC`,
    ),
  );

  const unitCode = units === 'in' ? 'G20' : 'G21';
  pushCode(
    desc.requiresExplicitG7G8
      ? `${coordinateMode === 'diameter' ? 'G7' : 'G8'} G18 ${unitCode} G40 G80 G90 ${desc.feedPerMinCode}`
      : `G18 ${unitCode} G40 G80 ${desc.feedPerMinCode}`,
  );
  pushCode(program.wcsOffset);

  for (let opIdx = 0; opIdx < program.operations.length; opIdx += 1) {
    const op = program.operations[opIdx]!;
    if (opIdx > 0) pushCode(desc.homeRetractLine);

    let inPolarMode = false;
    for (const m of op.moves) {
      if (m.kind === 'comment') {
        pushCode(sanitizeComment(m.text ?? ''));
      } else if (m.kind === 'tool-change') {
        const tNum = m.toolNumber ?? op.tool.toolNumber;
        const oNum = m.offsetRegister ?? op.tool.offsetRegister;
        if (options.dialect === 'linuxcnc-lathe') {
          pushCode(sanitizeComment(`LIVE TOOL T${pad2(tNum)}${pad2(oNum)}: ${m.text ?? op.tool.name}`));
          pushCode(`T${pad2(tNum)} M06 G43`);
        } else {
          pushCode(`T${pad2(tNum)}${pad2(oNum)} ${sanitizeComment(m.text ?? op.tool.name)}`);
        }
      } else if (m.kind === 'main-spindle-stop') {
        pushCode('M05');
      } else if (m.kind === 'c-axis-mode') {
        pushCode(m.enabled ? desc.cAxisOn : desc.cAxisOff);
      } else if (m.kind === 'c-axis-clamp') {
        pushCode(m.clamped ? desc.cClampOn : desc.cClampOff);
      } else if (m.kind === 'live-spindle-on') {
        const rpm = Math.round(m.rpm ?? 0);
        if (rpm <= 0) throw new CamValidationError('INVALID_OPERATION', 'live-spindle-on requires rpm > 0', 'rpm');
        const ccw = m.direction === 'ccw';
        if (options.dialect === 'haas-lathe') pushCode(`${ccw ? 'M134' : 'M133'} P${String(rpm)}`);
        else if (options.dialect === 'fanuc-lathe') pushCode(`${ccw ? 'M14' : 'M13'} S${String(rpm)}`);
        else pushCode(`${ccw ? 'M4' : 'M3'} $1 S${String(rpm)}`);
      } else if (m.kind === 'live-spindle-off') {
        pushCode(desc.liveOff);
      } else if (m.kind === 'coolant') {
        pushCode(m.coolant === 'off' ? 'M09' : m.coolant === 'mist' ? 'M07' : 'M08');
      } else if (m.kind === 'plane-select') {
        pushCode(m.plane ?? 'G18');
      } else if (m.kind === 'feed-mode') {
        pushCode(m.feedMode === 'mm-per-rev' ? desc.feedPerRevCode : desc.feedPerMinCode);
      } else if (m.kind === 'polar-mode') {
        if (desc.polarOnCode !== null && desc.polarOffCode !== null) {
          inPolarMode = Boolean(m.enabled);
          pushCode(inPolarMode ? desc.polarOnCode : desc.polarOffCode);
        } else {
          inPolarMode = false;
        }
      } else if (m.kind === 'spindle-sync') {
        if (m.enabled) {
          const rpm = Math.round(m.rpm ?? 0);
          if (rpm <= 0) throw new CamValidationError('INVALID_OPERATION', 'spindle-sync requires rpm > 0', 'rpm');
          pushCode(`G97 S${String(rpm)} M03`);
          if (options.dialect === 'haas-lathe') {
            const qWord = m.cDeg !== undefined && Math.abs(m.cDeg) > 1e-6 ? ` Q${fmt(m.cDeg, 3)}` : '';
            pushCode(`G199 R${String(rpm)}${qWord}`);
          } else if (options.dialect === 'fanuc-lathe') {
            pushCode(`M213 S${String(rpm)}`);
          } else {
            pushCode('M64 P1');
          }
        } else {
          pushCode(desc.syncOff);
        }
      } else if (m.kind === 'sub-collet') {
        pushCode(m.enabled ? desc.colletOn : desc.colletOff);
      } else if (m.kind === 'sub-wcs') {
        pushCode(m.wcs ?? 'G55');
      } else if (m.kind === 'sub-rapid' || m.kind === 'sub-linear') {
        const parts = [m.kind === 'sub-rapid' ? 'G00' : 'G01'];
        if (m.subZMm !== undefined) parts.push(`B${fmt(m.subZMm / unitScale, decimals)}`);
        if (m.subCDeg !== undefined) parts.push(`C${fmt(m.subCDeg, 4)}`);
        if (m.kind === 'sub-linear' && m.feedRate !== undefined) parts.push(`F${fmt(m.feedRate / unitScale, feedDecimals)}`);
        pushCode(parts.join(' '));
      } else if (m.kind === 'rapid' || m.kind === 'linear' || m.kind === 'parting-cutoff') {
        const parts = [m.kind === 'rapid' ? 'G00' : 'G01'];
        if (inPolarMode && m.polarXcMm !== undefined && m.polarYcMm !== undefined) {
          parts.push(`X${fmt((m.polarXcMm * coordScale) / unitScale, decimals)}`, `C${fmt(m.polarYcMm / unitScale, decimals)}`);
          if (m.zMm !== undefined) parts.push(`Z${fmt(m.zMm / unitScale, decimals)}`);
        } else {
          if (m.rMm !== undefined) parts.push(`X${fmt((m.rMm * coordScale) / unitScale, decimals)}`);
          if (m.yMm !== undefined) parts.push(`Y${fmt(m.yMm / unitScale, decimals)}`);
          if (m.zMm !== undefined) parts.push(`Z${fmt(m.zMm / unitScale, decimals)}`);
          if (m.cDeg !== undefined) parts.push(`C${fmt(m.cDeg, 4)}`);
        }
        if (m.kind !== 'rapid' && m.feedRate !== undefined) parts.push(`F${fmt(m.feedRate / unitScale, feedDecimals)}`);
        pushCode(parts.join(' '));
      }
    }
  }

  pushCode('M09');
  pushCode('M05');
  pushCode(desc.homeRetractLine);
  pushCode('M30');
  if (desc.usesPercentDelimiters) pushCode('%');

  const gcode = `${lines.join('\n')}\n`;
  return {
    dialect: options.dialect,
    fileExtension: desc.fileExtension,
    units,
    coordinateMode,
    sourceTag: program.machine.sourceTag,
    gcode,
    lineCount: lines.length,
    byteLength: utf8ByteLength(gcode),
    warnings: [...program.warnings],
  };
}
