import {
  getPrecisionProfile,
  type PrecisionProfileId,
  type Vec3,
} from '@sjcad/kernel';

/** Current immutable schema version for Companion Manufacturing Setup Sheets. */
export const SETUP_SHEET_SCHEMA_VERSION = '1.0.0' as const;

/** Target shop handoff mode for a companion manufacturing setup sheet. */
export type SetupSheetMachineMode =
  | 'cnc-mill'
  | 'manual-knee-mill-dro'
  | 'turning-handoff'
  | 'casting-pattern';

/** Work coordinate system identifier (CNC G54-G59 or manual knee-mill DRO zero). */
export type WorkCoordinateSystemCode =
  | 'G54'
  | 'G55'
  | 'G56'
  | 'G57'
  | 'G58'
  | 'G59'
  | 'MANUAL-DRO-ZERO';

/** Raw stock specification for setup and machining handoff. */
export interface SetupSheetRawStock {
  readonly materialGrade: string;
  readonly stockForm: 'bar' | 'plate' | 'round' | 'casting-blank' | 'billet';
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly stockAllowanceMm?: number | undefined;
}

/** Work coordinate system / datum origin definition linked to XCAF datum faces. */
export interface SetupSheetDatum {
  readonly wcsCode: WorkCoordinateSystemCode;
  readonly originMm: Vec3;
  readonly description: string;
  readonly xcafDatumFaceNames: readonly string[];
}

/** Critical tolerance callout keyed by exact XCAF body or sub-shape face name (mitigates X-04). */
export interface SetupSheetToleranceCallout {
  readonly id: string;
  readonly xcafTargetName: string;
  readonly featureDescription: string;
  readonly nominalMm: number;
  readonly plusToleranceMm: number;
  readonly minusToleranceMm: number;
  readonly isoFitClass?: string | undefined;
  readonly inspectionMethod?: string | undefined;
}

/** Shop tool/operation step keyed to an optional XCAF body or face target. */
export interface SetupSheetOperation {
  readonly stepNumber: number;
  readonly operationName: string;
  readonly toolDescription: string;
  readonly xcafTargetName?: string | undefined;
  readonly toolNumber?: string | undefined;
  readonly toolDiameterMm?: number | undefined;
  readonly spindleRpm?: number | undefined;
  readonly feedRateMmPerMin?: number | undefined;
  readonly coolant?: 'mist' | 'flood' | 'air' | 'dry' | undefined;
  readonly notes?: string | undefined;
}

/** Raw hole definition in model coordinates used to generate a Bridgeport Series I DRO table. */
export interface DroHoleInput {
  readonly holeId: string;
  readonly worldPositionMm: readonly [number, number];
  readonly diameterMm: number;
  readonly depthMm: number;
  readonly through: boolean;
  /** Shop callout such as 'Drill Ø5.0 mm', 'Drill Ø4.2 mm + Tap M5x0.8', 'Ream Ø6.000 H7'. */
  readonly callout: string;
  readonly xcafFaceName?: string | undefined;
  readonly notes?: string | undefined;
}

/** Computed deterministic Bridgeport Series I DRO hole-table row relative to chosen datum zero. */
export interface DroHoleTableEntry {
  readonly sequenceNumber: number;
  readonly holeId: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly xIn: number;
  readonly yIn: number;
  readonly diameterMm: number;
  readonly depthMm: number;
  readonly through: boolean;
  readonly callout: string;
  readonly xcafFaceName: string | null;
  readonly notes: string | null;
}

/** Bridgeport Series I manual knee-mill DRO hole-coordinate table section (OR-04). */
export interface ManualKneeMillDroSection {
  readonly machineClass: string;
  readonly datumOriginMm: Vec3;
  readonly datumDescription: string;
  readonly backlashApproachRule: string;
  readonly totalTableTravelMm: number;
  readonly holes: readonly DroHoleTableEntry[];
}

/** Immutable Companion Manufacturing Setup Sheet schema (ADR 008 §3, X-04, OR-04). */
export interface ManufacturingSetupSheet {
  readonly schemaVersion: typeof SETUP_SHEET_SCHEMA_VERSION;
  readonly documentTitle: string;
  readonly partName: string;
  readonly xcafBodyName: string;
  readonly precisionProfileId: PrecisionProfileId;
  readonly brepToleranceMm: number;
  readonly machineMode: SetupSheetMachineMode;
  readonly rawStock: SetupSheetRawStock;
  readonly datum: SetupSheetDatum;
  readonly criticalTolerances: readonly SetupSheetToleranceCallout[];
  readonly operations: readonly SetupSheetOperation[];
  readonly manualDroSection: ManualKneeMillDroSection | null;
  readonly notes: readonly string[];
}

/** Input payload for constructing a validated immutable ManufacturingSetupSheet. */
export interface ManufacturingSetupSheetInput {
  readonly documentTitle: string;
  readonly partName: string;
  readonly xcafBodyName: string;
  readonly precisionProfileId: PrecisionProfileId;
  readonly machineMode: SetupSheetMachineMode;
  readonly rawStock: SetupSheetRawStock;
  readonly datum: SetupSheetDatum;
  readonly criticalTolerances?: readonly SetupSheetToleranceCallout[] | undefined;
  readonly operations?: readonly SetupSheetOperation[] | undefined;
  readonly manualDro?:
    | {
        readonly machineClass?: string | undefined;
        readonly datumOriginMm?: Vec3 | undefined;
        readonly datumDescription?: string | undefined;
        readonly rowBucketToleranceMm?: number | undefined;
        readonly holes: readonly DroHoleInput[];
      }
    | undefined;
  readonly notes?: readonly string[] | undefined;
}

const MM_PER_INCH = 25.4;
const DEFAULT_BRIDGEPORT_CLASS = 'Bridgeport Series I (9 x 42 in table, 2/3-axis DRO)';
const DEFAULT_BACKLASH_RULE =
  'Approach every coordinate monotonically in +X and +Y to eliminate leadscrew backlash before locking table gibs.';
const GCODE_PATTERN = /\bG(?:0?[0-3]|1[7-9]|2[01]|28|4[0-9]|5[3-9]|7[0-6]|8[0-9]|9[0-9])\b/;

function roundFixed(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) || rounded === 0 ? 0 : rounded;
}

function assertPositiveFinite(label: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive finite number, received ${String(value)}`);
  }
}

function assertFiniteVec3(label: string, value: Vec3): void {
  if (
    !Number.isFinite(value[0]) ||
    !Number.isFinite(value[1]) ||
    !Number.isFinite(value[2])
  ) {
    throw new RangeError(
      `${label} must contain finite coordinates, received [${String(value[0])}, ${String(value[1])}, ${String(value[2])}]`,
    );
  }
}

/**
 * Compute a deterministic Bridgeport Series I DRO hole-coordinate table ordered to minimize
 * leadscrew backlash and table travel (monotone +Y row buckets, monotone +X within each row).
 */
export function buildBridgeportDroTable(
  holes: readonly DroHoleInput[],
  datumOriginMm: Vec3,
  options?: {
    readonly machineClass?: string | undefined;
    readonly datumDescription?: string | undefined;
    readonly rowBucketToleranceMm?: number | undefined;
  },
): ManualKneeMillDroSection {
  assertFiniteVec3('datumOriginMm', datumOriginMm);
  const rowTol = options?.rowBucketToleranceMm ?? 0.05;
  assertPositiveFinite('rowBucketToleranceMm', rowTol);

  const [dx, dy] = datumOriginMm;

  const computed = holes.map((hole) => {
    if (hole.holeId.trim().length === 0) {
      throw new RangeError('DRO holeId must be non-empty');
    }
    if (!Number.isFinite(hole.worldPositionMm[0]) || !Number.isFinite(hole.worldPositionMm[1])) {
      throw new RangeError(`DRO hole "${hole.holeId}" has non-finite coordinates`);
    }
    assertPositiveFinite(`DRO hole "${hole.holeId}" diameterMm`, hole.diameterMm);
    assertPositiveFinite(`DRO hole "${hole.holeId}" depthMm`, hole.depthMm);
    if (hole.callout.trim().length === 0) {
      throw new RangeError(`DRO hole "${hole.holeId}" requires a non-empty drill/ream/tap callout`);
    }

    const xMm = roundFixed(hole.worldPositionMm[0] - dx, 4);
    const yMm = roundFixed(hole.worldPositionMm[1] - dy, 4);
    const xIn = roundFixed(xMm / MM_PER_INCH, 4);
    const yIn = roundFixed(yMm / MM_PER_INCH, 4);
    const rowBucket = Math.round(yMm / rowTol);

    return {
      hole,
      xMm,
      yMm,
      xIn,
      yIn,
      rowBucket,
    };
  });

  // Deterministic unidirectional (+Y rows, +X columns) ordering avoids backlash reversals.
  computed.sort((a, b) => {
    if (a.rowBucket !== b.rowBucket) {
      return a.rowBucket - b.rowBucket;
    }
    if (a.xMm !== b.xMm) {
      return a.xMm - b.xMm;
    }
    if (a.yMm !== b.yMm) {
      return a.yMm - b.yMm;
    }
    if (a.hole.diameterMm !== b.hole.diameterMm) {
      return a.hole.diameterMm - b.hole.diameterMm;
    }
    return a.hole.holeId.localeCompare(b.hole.holeId);
  });

  let totalTravel = 0;
  let prevX = 0;
  let prevY = 0;

  const orderedEntries: DroHoleTableEntry[] = computed.map((item, idx) => {
    totalTravel += Math.hypot(item.xMm - prevX, item.yMm - prevY);
    prevX = item.xMm;
    prevY = item.yMm;

    return {
      sequenceNumber: idx + 1,
      holeId: item.hole.holeId,
      xMm: item.xMm,
      yMm: item.yMm,
      xIn: item.xIn,
      yIn: item.yIn,
      diameterMm: roundFixed(item.hole.diameterMm, 4),
      depthMm: roundFixed(item.hole.depthMm, 4),
      through: item.hole.through,
      callout: item.hole.callout.trim(),
      xcafFaceName: item.hole.xcafFaceName?.trim() || null,
      notes: item.hole.notes?.trim() || null,
    };
  });

  return {
    machineClass: options?.machineClass ?? DEFAULT_BRIDGEPORT_CLASS,
    datumOriginMm: [roundFixed(datumOriginMm[0], 4), roundFixed(datumOriginMm[1], 4), roundFixed(datumOriginMm[2], 4)],
    datumDescription: options?.datumDescription ?? 'Manual DRO Zero (X=0.000, Y=0.000, Z=0.000)',
    backlashApproachRule: DEFAULT_BACKLASH_RULE,
    totalTableTravelMm: roundFixed(totalTravel, 3),
    holes: orderedEntries,
  };
}

/** Validate and construct an immutable Companion Manufacturing Setup Sheet. */
export function createManufacturingSetupSheet(
  input: ManufacturingSetupSheetInput,
): ManufacturingSetupSheet {
  if (input.documentTitle.trim().length === 0) {
    throw new RangeError('Setup sheet requires a non-empty documentTitle');
  }
  if (input.partName.trim().length === 0) {
    throw new RangeError('Setup sheet requires a non-empty partName');
  }
  if (input.xcafBodyName.trim().length === 0) {
    throw new RangeError('Setup sheet requires a non-empty xcafBodyName');
  }

  assertPositiveFinite('rawStock.widthMm', input.rawStock.widthMm);
  assertPositiveFinite('rawStock.depthMm', input.rawStock.depthMm);
  assertPositiveFinite('rawStock.heightMm', input.rawStock.heightMm);
  assertFiniteVec3('datum.originMm', input.datum.originMm);

  if (input.machineMode === 'manual-knee-mill-dro' && input.datum.wcsCode !== 'MANUAL-DRO-ZERO') {
    throw new RangeError(
      `Manual knee-mill DRO setup sheets must use wcsCode "MANUAL-DRO-ZERO" (no CNC G-code work offsets), received "${input.datum.wcsCode}"`,
    );
  }

  const profile = getPrecisionProfile(input.precisionProfileId);

  const tolerances = [...(input.criticalTolerances ?? [])].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  for (const tol of tolerances) {
    if (tol.xcafTargetName.trim().length === 0) {
      throw new RangeError(`Tolerance callout "${tol.id}" requires a non-empty xcafTargetName`);
    }
    if (!Number.isFinite(tol.nominalMm) || !Number.isFinite(tol.plusToleranceMm) || !Number.isFinite(tol.minusToleranceMm)) {
      throw new RangeError(`Tolerance callout "${tol.id}" contains non-finite values`);
    }
  }

  const operations = [...(input.operations ?? [])].sort((a, b) => a.stepNumber - b.stepNumber);
  if (input.machineMode === 'manual-knee-mill-dro') {
    for (const op of operations) {
      if (
        GCODE_PATTERN.test(op.operationName) ||
        GCODE_PATTERN.test(op.toolDescription) ||
        (op.notes !== undefined && GCODE_PATTERN.test(op.notes))
      ) {
        throw new RangeError(
          `Manual knee-mill DRO setup sheet operation #${String(op.stepNumber)} must not contain CNC G-code tokens`,
        );
      }
    }
  }

  const manualDroSection =
    input.manualDro !== undefined
      ? buildBridgeportDroTable(
          input.manualDro.holes,
          input.manualDro.datumOriginMm ?? input.datum.originMm,
          {
            machineClass: input.manualDro.machineClass,
            datumDescription: input.manualDro.datumDescription ?? input.datum.description,
            rowBucketToleranceMm: input.manualDro.rowBucketToleranceMm,
          },
        )
      : null;

  return {
    schemaVersion: SETUP_SHEET_SCHEMA_VERSION,
    documentTitle: input.documentTitle.trim(),
    partName: input.partName.trim(),
    xcafBodyName: input.xcafBodyName.trim(),
    precisionProfileId: profile.id,
    brepToleranceMm: profile.brepToleranceMm,
    machineMode: input.machineMode,
    rawStock: {
      materialGrade: input.rawStock.materialGrade.trim(),
      stockForm: input.rawStock.stockForm,
      widthMm: roundFixed(input.rawStock.widthMm, 4),
      depthMm: roundFixed(input.rawStock.depthMm, 4),
      heightMm: roundFixed(input.rawStock.heightMm, 4),
      ...(input.rawStock.stockAllowanceMm !== undefined
        ? { stockAllowanceMm: roundFixed(input.rawStock.stockAllowanceMm, 4) }
        : {}),
    },
    datum: {
      wcsCode: input.datum.wcsCode,
      originMm: [
        roundFixed(input.datum.originMm[0], 4),
        roundFixed(input.datum.originMm[1], 4),
        roundFixed(input.datum.originMm[2], 4),
      ],
      description: input.datum.description.trim(),
      xcafDatumFaceNames: [...input.datum.xcafDatumFaceNames],
    },
    criticalTolerances: tolerances,
    operations,
    manualDroSection,
    notes: [...(input.notes ?? [])],
  };
}

/** Serialize a ManufacturingSetupSheet into deterministic, timestamp-free canonical JSON. */
export function serializeSetupSheetJson(sheet: ManufacturingSetupSheet): string {
  return `${JSON.stringify(sheet, null, 2)}\n`;
}

function fmtMm(v: number, decimals = 3): string {
  const clean = Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v;
  return clean.toFixed(decimals);
}

/** Render a ManufacturingSetupSheet as clean, shop-printable Markdown (with Bridgeport DRO table). */
export function renderSetupSheetMarkdown(sheet: ManufacturingSetupSheet): string {
  const lines: string[] = [];

  lines.push(`# Manufacturing Setup Sheet — ${sheet.partName}`);
  lines.push('');
  lines.push('| Field | Value |');
  lines.push('| :--- | :--- |');
  lines.push(`| Schema Version | \`${sheet.schemaVersion}\` |`);
  lines.push(`| Document | ${sheet.documentTitle} |`);
  lines.push(`| XCAF Body Name | \`${sheet.xcafBodyName}\` |`);
  lines.push(
    `| Precision Profile | \`${sheet.precisionProfileId}\` (B-Rep tol \`${String(sheet.brepToleranceMm)} mm\`) |`,
  );
  lines.push(`| Machine Mode | \`${sheet.machineMode}\` |`);
  lines.push('');

  lines.push('## Raw Stock & Material');
  lines.push('');
  lines.push('| Property | Specification |');
  lines.push('| :--- | :--- |');
  lines.push(`| Material Grade | ${sheet.rawStock.materialGrade} |`);
  lines.push(`| Stock Form | ${sheet.rawStock.stockForm} |`);
  lines.push(
    `| Blank Dimensions (X × Y × Z) | ${fmtMm(sheet.rawStock.widthMm)} × ${fmtMm(sheet.rawStock.depthMm)} × ${fmtMm(sheet.rawStock.heightMm)} mm |`,
  );
  if (sheet.rawStock.stockAllowanceMm !== undefined) {
    lines.push(`| Stock Allowance | ${fmtMm(sheet.rawStock.stockAllowanceMm)} mm |`);
  }
  lines.push('');

  lines.push('## Datum & Work Coordinate Origin');
  lines.push('');
  const [ox, oy, oz] = sheet.datum.originMm;
  lines.push(`- **Datum Code:** \`${sheet.datum.wcsCode}\``);
  lines.push(`- **Origin (mm):** \`X=${fmtMm(ox)}, Y=${fmtMm(oy)}, Z=${fmtMm(oz)}\``);
  lines.push(`- **Setup Reference:** ${sheet.datum.description}`);
  if (sheet.datum.xcafDatumFaceNames.length > 0) {
    lines.push(
      `- **XCAF Datum Faces:** ${sheet.datum.xcafDatumFaceNames.map((n) => `\`${n}\``).join(', ')}`,
    );
  }
  if (sheet.machineMode === 'manual-knee-mill-dro') {
    lines.push('- **Control Mode:** Manual Knee Mill with Digital Readout (No CNC Program Output)');
  }
  lines.push('');

  if (sheet.criticalTolerances.length > 0) {
    lines.push('## Critical Tolerances (XCAF Keyed)');
    lines.push('');
    lines.push('| ID | XCAF Target | Feature | Nominal (mm) | Tolerance (mm) | Fit | Inspection |');
    lines.push('| :--- | :--- | :--- | :---: | :---: | :---: | :--- |');
    for (const tol of sheet.criticalTolerances) {
      const tolRange = `+${fmtMm(tol.plusToleranceMm, 4)} / -${fmtMm(Math.abs(tol.minusToleranceMm), 4)}`;
      lines.push(
        `| ${tol.id} | \`${tol.xcafTargetName}\` | ${tol.featureDescription} | ${fmtMm(tol.nominalMm, 4)} | ${tolRange} | ${tol.isoFitClass ?? '—'} | ${tol.inspectionMethod ?? '—'} |`,
      );
    }
    lines.push('');
  }

  if (sheet.operations.length > 0) {
    lines.push('## Tool & Operation Sequence');
    lines.push('');
    lines.push('| Step | Operation | Tool | Ø (mm) | RPM | Feed (mm/min) | Coolant | XCAF Target | Notes |');
    lines.push('| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |');
    for (const op of sheet.operations) {
      lines.push(
        `| ${String(op.stepNumber)} | ${op.operationName} | ${op.toolNumber !== undefined ? `${op.toolNumber} ` : ''}${op.toolDescription} | ${op.toolDiameterMm !== undefined ? fmtMm(op.toolDiameterMm, 2) : '—'} | ${op.spindleRpm !== undefined ? String(op.spindleRpm) : '—'} | ${op.feedRateMmPerMin !== undefined ? fmtMm(op.feedRateMmPerMin, 1) : '—'} | ${op.coolant ?? '—'} | ${op.xcafTargetName !== undefined ? `\`${op.xcafTargetName}\`` : '—'} | ${op.notes ?? '—'} |`,
      );
    }
    lines.push('');
  }

  if (sheet.manualDroSection !== null) {
    const dro = sheet.manualDroSection;
    const [dx, dy, dz] = dro.datumOriginMm;
    lines.push('## Manual Knee-Mill DRO Hole-Coordinate Table');
    lines.push('');
    lines.push(`- **Machine Class:** ${dro.machineClass}`);
    lines.push(`- **DRO Zero Datum (mm):** \`X=${fmtMm(dx)}, Y=${fmtMm(dy)}, Z=${fmtMm(dz)}\` — ${dro.datumDescription}`);
    lines.push(`- **Backlash Approach Rule:** ${dro.backlashApproachRule}`);
    lines.push(`- **Estimated XY Table Travel:** ${fmtMm(dro.totalTableTravelMm, 2)} mm`);
    lines.push('');
    lines.push('| Seq | Hole ID | X (mm) | Y (mm) | X (in) | Y (in) | Ø (mm) | Depth (mm) | Type | Callout | XCAF Face |');
    lines.push('| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |');
    for (const h of dro.holes) {
      lines.push(
        `| ${String(h.sequenceNumber)} | ${h.holeId} | ${fmtMm(h.xMm, 3)} | ${fmtMm(h.yMm, 3)} | ${fmtMm(h.xIn, 4)} | ${fmtMm(h.yIn, 4)} | ${fmtMm(h.diameterMm, 3)} | ${fmtMm(h.depthMm, 3)} | ${h.through ? 'THRU' : 'BLIND'} | ${h.callout} | ${h.xcafFaceName !== null ? `\`${h.xcafFaceName}\`` : '—'} |`,
      );
    }
    lines.push('');
  }

  if (sheet.notes.length > 0) {
    lines.push('## Shop Notes');
    lines.push('');
    for (const note of sheet.notes) {
      lines.push(`- ${note}`);
    }
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}
