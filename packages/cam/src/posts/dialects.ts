/**
 * Compact Table-Driven 8-Dialect Post-Processor Descriptors (`M7.3`, `OR-08`, `ADR 018`).
 *
 * Strictly ordered per `OWNER-INPUTS.md` §2 & §7 (`OR-08`):
 * Haas NGC (#1) -> LinuxCNC/PathPilot (#2) -> GRBL -> Mach3/4 -> Fanuc -> Siemens -> Heidenhain -> HPGL/PLT.
 */

import type { Vec3 } from '@sjcad/kernel';
import type { CamAxisTier, CamMachineKinematicsConfig, CamProgram } from '../ir/cam-ir.js';
import type { CamSourceTag } from '../library/tool-library.js';

export type PostDialectId =
  | 'haas-ngc'
  | 'linuxcnc-pathpilot'
  | 'grbl'
  | 'mach3-4'
  | 'fanuc'
  | 'siemens-sinumerik'
  | 'heidenhain-tnc'
  | 'hpgl-plt';

export const POST_DIALECT_ORDER: readonly PostDialectId[] = Object.freeze([
  'haas-ngc',
  'linuxcnc-pathpilot',
  'grbl',
  'mach3-4',
  'fanuc',
  'siemens-sinumerik',
  'heidenhain-tnc',
  'hpgl-plt',
] as const);

export const OR08_DEFAULT_OWNER_NOTE =
  'TODO-OWNER: Haas Mini Mill / Tormach 1100MX class default — verify machine envelope, tool-change retract, and dry-run at 25% rapid before first physical cut (OWNER-INPUTS §2/OR-08)';

export const OR08_REFERENCE_BANNER =
  'SJ CAD - REFERENCE-DEFAULT PROFILE - VERIFY BEFORE CUTTING';

export interface PostProcessOptions {
  readonly dialect: PostDialectId;
  readonly programNumber?: number | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly includeComments?: boolean | undefined;
  readonly lineNumbers?: boolean | undefined;
  readonly hsmMode?: 'off' | 'rough' | 'medium' | 'finish' | undefined;
  readonly hsmToleranceMm?: number | undefined;
  readonly safeRetractMode?: 'g53-z0' | 'g28-z0' | 'clearance-z' | undefined;
  readonly expandCannedCycles?: boolean | undefined;
  readonly kinematics?: CamMachineKinematicsConfig | undefined;
  readonly sourceTag?: CamSourceTag | undefined;
}

export interface PostProcessOutput {
  readonly dialect: PostDialectId;
  readonly displayName: string;
  readonly fileExtension: '.nc' | '.ngc' | '.tap' | '.mpf' | '.h' | '.plt';
  readonly code: string;
  readonly lineCount: number;
  readonly bytes: number;
  readonly warnings: readonly string[];
  readonly sourceTag: CamSourceTag;
  readonly or08OwnerNote: string;
}

export interface PostProcessor {
  readonly dialect: PostDialectId;
  readonly displayName: string;
  readonly defaultExtension: PostProcessOutput['fileExtension'];
  readonly supportedAxisTiers: readonly CamAxisTier[];
  validateProgram(program: CamProgram, options: PostProcessOptions): readonly string[];
  postProcess(program: CamProgram, options: PostProcessOptions): PostProcessOutput;
}

export interface BackPlotReconstructedPoint {
  readonly lineNumber: number;
  readonly motionKind: 'rapid' | 'linear' | 'arc-cw' | 'arc-ccw' | 'drill';
  readonly tipWcsMm: Vec3;
  readonly toolAxisWcs: Vec3;
  readonly feedMode: 'G94' | 'G93';
  readonly tcpcActive: boolean;
  readonly workplaneActive: boolean;
}

export interface BackPlotVerificationReport {
  readonly dialect: PostDialectId;
  readonly passed: boolean;
  readonly parsedMotionCount: number;
  readonly maxTipErrorMm: number;
  readonly maxAxisErrorDeg: number;
  readonly maxArcRadiusErrorMm: number;
  readonly safetyChecks: {
    readonly hasSafeStartupModalBlock: boolean;
    readonly hasExplicitUnitLock: boolean;
    readonly hasSafeZFirstRetractBeforeToolChange: boolean;
    readonly hasCleanProgramEnd: boolean;
    readonly hasBalancedTcpcAndWorkplaneCancel: boolean;
    readonly rotaryWithinLimits: boolean;
  };
  readonly parseErrors: readonly string[];
}

export interface DialectDescriptor {
  readonly dialect: PostDialectId;
  readonly displayName: string;
  readonly defaultExtension: PostProcessOutput['fileExtension'];
  readonly supportedAxisTiers: readonly CamAxisTier[];
  readonly syntax: 'iso' | 'heidenhain' | 'hpgl';
  readonly percentWrapper: boolean;
  readonly programHeaderStyle: 'o-number' | 'none' | 'begin-pgm';
  readonly startupModals: readonly string[];
  readonly unitMetric: 'G21' | 'G71' | 'MM';
  readonly unitInch: 'G20' | 'G70' | 'INCH';
  readonly extraStartupLines: readonly string[];
  readonly defaultRetractStyle: 'g53-z0' | 'g28-z0' | 'supa-z0' | 'heidenhain-m91';
  readonly toolChangeStyle: 'haas-fanuc' | 'linuxcnc-mach' | 'grbl-msg' | 'siemens' | 'heidenhain';
  readonly supportsCannedDrills: boolean;
  readonly twpStyle: 'haas-dwo-g682' | 'fanuc-g682' | 'siemens-cycle800' | 'heidenhain-spatial' | 'pre-transform' | 'none';
  readonly tcpcStyle: 'haas-g234' | 'g434' | 'siemens-traori' | 'heidenhain-tcpm' | 'pre-transform' | 'none';
  readonly hsmStyle: 'haas-g187' | 'linuxcnc-g64' | 'mach-g64' | 'fanuc-g051' | 'siemens-cycle832' | 'heidenhain-cyc32' | 'none';
  readonly mCodes: readonly [string, string, string, string, string, string]; // cw, ccw, off, flood, mist, coolOff
  readonly programEnd: 'M30' | 'M2';
  readonly commentStyle: 'paren' | 'semicolon';
}

const TIERS_ALL: readonly CamAxisTier[] = Object.freeze(['2.5-axis', '3-axis', '4-axis-indexed', '5-axis-simultaneous'] as const);
const TIERS_3AX: readonly CamAxisTier[] = Object.freeze(['2.5-axis', '3-axis'] as const);
const TIERS_2D: readonly CamAxisTier[] = Object.freeze(['2.5-axis'] as const);
const ISO_BASE = Object.freeze(['G90', 'G94', 'G17', 'G40', 'G49', 'G80'] as const);
const M_PAD = Object.freeze(['M03', 'M04', 'M05', 'M08', 'M07', 'M09'] as const);
const M_SHORT = Object.freeze(['M3', 'M4', 'M5', 'M8', 'M7', 'M9'] as const);
const EMPTY = Object.freeze([] as const);

export const DIALECT_DESCRIPTORS: Readonly<Record<PostDialectId, DialectDescriptor>> = Object.freeze({
  'haas-ngc': Object.freeze({ dialect: 'haas-ngc', displayName: 'Haas NGC (Owner Class Default)', defaultExtension: '.nc', supportedAxisTiers: TIERS_ALL, syntax: 'iso', percentWrapper: true, programHeaderStyle: 'o-number', startupModals: ISO_BASE, unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g53-z0', toolChangeStyle: 'haas-fanuc', supportsCannedDrills: true, twpStyle: 'haas-dwo-g682', tcpcStyle: 'haas-g234', hsmStyle: 'haas-g187', mCodes: M_PAD, programEnd: 'M30', commentStyle: 'paren' }),
  'linuxcnc-pathpilot': Object.freeze({ dialect: 'linuxcnc-pathpilot', displayName: 'LinuxCNC / PathPilot (Owner Class Default)', defaultExtension: '.ngc', supportedAxisTiers: TIERS_ALL, syntax: 'iso', percentWrapper: true, programHeaderStyle: 'none', startupModals: ISO_BASE, unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g53-z0', toolChangeStyle: 'linuxcnc-mach', supportsCannedDrills: true, twpStyle: 'pre-transform', tcpcStyle: 'g434', hsmStyle: 'linuxcnc-g64', mCodes: M_SHORT, programEnd: 'M30', commentStyle: 'paren' }),
  grbl: Object.freeze({ dialect: 'grbl', displayName: 'GRBL 1.1 (3-Axis Strict)', defaultExtension: '.nc', supportedAxisTiers: TIERS_3AX, syntax: 'iso', percentWrapper: false, programHeaderStyle: 'none', startupModals: Object.freeze(['G90', 'G94', 'G17'] as const), unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g53-z0', toolChangeStyle: 'grbl-msg', supportsCannedDrills: false, twpStyle: 'none', tcpcStyle: 'none', hsmStyle: 'none', mCodes: M_SHORT, programEnd: 'M2', commentStyle: 'paren' }),
  'mach3-4': Object.freeze({ dialect: 'mach3-4', displayName: 'Mach3 / Mach4', defaultExtension: '.tap', supportedAxisTiers: TIERS_ALL, syntax: 'iso', percentWrapper: false, programHeaderStyle: 'none', startupModals: Object.freeze(['G90', 'G94', 'G91.1', 'G17', 'G40', 'G49', 'G80'] as const), unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g53-z0', toolChangeStyle: 'linuxcnc-mach', supportsCannedDrills: true, twpStyle: 'pre-transform', tcpcStyle: 'pre-transform', hsmStyle: 'mach-g64', mCodes: M_SHORT, programEnd: 'M30', commentStyle: 'paren' }),
  fanuc: Object.freeze({ dialect: 'fanuc', displayName: 'Fanuc 0i / 30i-B', defaultExtension: '.nc', supportedAxisTiers: TIERS_ALL, syntax: 'iso', percentWrapper: true, programHeaderStyle: 'o-number', startupModals: ISO_BASE, unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g28-z0', toolChangeStyle: 'haas-fanuc', supportsCannedDrills: true, twpStyle: 'fanuc-g682', tcpcStyle: 'g434', hsmStyle: 'fanuc-g051', mCodes: M_PAD, programEnd: 'M30', commentStyle: 'paren' }),
  'siemens-sinumerik': Object.freeze({ dialect: 'siemens-sinumerik', displayName: 'Siemens Sinumerik 840D / ONE', defaultExtension: '.mpf', supportedAxisTiers: TIERS_ALL, syntax: 'iso', percentWrapper: false, programHeaderStyle: 'none', startupModals: Object.freeze(['G90', 'G94', 'G17', 'G40'] as const), unitMetric: 'G71', unitInch: 'G70', extraStartupLines: Object.freeze(['DIAMOF'] as const), defaultRetractStyle: 'supa-z0', toolChangeStyle: 'siemens', supportsCannedDrills: true, twpStyle: 'siemens-cycle800', tcpcStyle: 'siemens-traori', hsmStyle: 'siemens-cycle832', mCodes: M_SHORT, programEnd: 'M30', commentStyle: 'semicolon' }),
  'heidenhain-tnc': Object.freeze({ dialect: 'heidenhain-tnc', displayName: 'Heidenhain TNC 640 (Klartext)', defaultExtension: '.h', supportedAxisTiers: TIERS_ALL, syntax: 'heidenhain', percentWrapper: false, programHeaderStyle: 'begin-pgm', startupModals: EMPTY, unitMetric: 'MM', unitInch: 'INCH', extraStartupLines: EMPTY, defaultRetractStyle: 'heidenhain-m91', toolChangeStyle: 'heidenhain', supportsCannedDrills: false, twpStyle: 'heidenhain-spatial', tcpcStyle: 'heidenhain-tcpm', hsmStyle: 'heidenhain-cyc32', mCodes: M_SHORT, programEnd: 'M30', commentStyle: 'semicolon' }),
  'hpgl-plt': Object.freeze({ dialect: 'hpgl-plt', displayName: 'HPGL / PLT Plotter (40 plu/mm)', defaultExtension: '.plt', supportedAxisTiers: TIERS_2D, syntax: 'hpgl', percentWrapper: false, programHeaderStyle: 'none', startupModals: EMPTY, unitMetric: 'G21', unitInch: 'G20', extraStartupLines: EMPTY, defaultRetractStyle: 'g53-z0', toolChangeStyle: 'grbl-msg', supportsCannedDrills: false, twpStyle: 'none', tcpcStyle: 'none', hsmStyle: 'none', mCodes: M_SHORT, programEnd: 'M2', commentStyle: 'semicolon' }),
});
