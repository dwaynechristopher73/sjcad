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

/** Ordering strategy for Bridgeport Series I DRO hole tables (`OR-04`, A1 §3.1). */
export type DroGroupingMode = 'monotone-xy' | 'tool-grouped';

/** Canonical Bridgeport Series I knee-mill travel limits in mm (`30 x 12 x 16 in`, OWNER-INPUTS.md §2). */
export const BRIDGEPORT_SERIES_I_TRAVEL_MM = Object.freeze({
  xMm: 762,
  yMm: 305,
  zMm: 406,
} as const);

/** Owner's stocked perforated investment casting flasks (OWNER-INPUTS.md §2; radial wall margin is reference-default). */
export interface InvestmentFlaskSpec {
  readonly id: string;
  readonly label: string;
  readonly innerDiameterMm: number;
  readonly heightMm: number;
  readonly referenceRadialMarginMm: number;
  readonly referenceBaseTopMarginMm: number;
  readonly maxSafePatternDiameterMm: number;
  readonly maxSafePatternHeightMm: number;
  readonly source: 'reference-default';
}

const FLASK_ROWS: readonly (readonly [string, string, number, number, number])[] = [
  ['flask-2.5x4', '2.5 × 4 in', 63.5, 101.6, 75.0],
  ['flask-3x5', '3 × 5 in', 76.2, 127.0, 100.0],
  ['flask-4x6', '4 × 6 in', 101.6, 152.4, 125.0],
];

export const PERFORATED_INVESTMENT_FLASKS: readonly InvestmentFlaskSpec[] = Object.freeze(
  FLASK_ROWS.map(([id, label, idMm, hMm, maxH]) =>
    Object.freeze({
      id,
      label,
      innerDiameterMm: idMm,
      heightMm: hMm,
      referenceRadialMarginMm: 9.0,
      referenceBaseTopMarginMm: roundFixed(hMm - maxH, 1),
      maxSafePatternDiameterMm: roundFixed(idMm - 18.0, 1),
      maxSafePatternHeightMm: maxH,
      source: 'reference-default' as const,
    }),
  ),
);

/** Casting-pattern perforated flask fit advisory emitted in `'casting-pattern'` mode (`OR-03`, A1 §3.3). */
export interface CastingFlaskFitAdvisory {
  readonly patternBoundingDiameterMm: number;
  readonly patternHeightMm: number;
  readonly recommendedFlaskId: string | null;
  readonly recommendedFlaskLabel: string | null;
  readonly source: 'reference-default';
  readonly flasks: readonly {
    readonly id: string;
    readonly label: string;
    readonly fits: boolean;
    readonly radialClearanceMm: number;
    readonly heightClearanceMm: number;
  }[];
  readonly warning: string | null;
}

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
  readonly dxMm: number;
  readonly dyMm: number;
  readonly dxIn: number;
  readonly dyIn: number;
  readonly diameterMm: number;
  readonly depthMm: number;
  readonly through: boolean;
  readonly callout: string;
  readonly toolPass?: string | undefined;
  readonly xcafFaceName: string | null;
  readonly notes: string | null;
}

/** Single R8 collet tool-grouped pass in Bridgeport Series I operation sequence (A1 §3.1). */
export interface DroToolPassSchedule {
  readonly passNumber: number;
  readonly stage: 'spot' | 'through-drill' | 'tap-drill' | 'cbore-csink' | 'ream' | 'tap';
  readonly passLabel: string;
  readonly holeIds: readonly string[];
  readonly totalPassTravelMm: number;
}

/** Automatically detected concentric Bolt-Circle (PCD / BCD) pattern for native DRO calculators. */
export interface DroBoltCircleSummary {
  readonly id: string;
  readonly centerXMm: number;
  readonly centerYMm: number;
  readonly centerXIn: number;
  readonly centerYIn: number;
  readonly boltCircleDiameterMm: number;
  readonly boltCircleDiameterIn: number;
  readonly holeDiameterMm: number;
  readonly holeCount: number;
  readonly startAngleDeg: number;
  readonly stepAngleDeg: number | null;
  readonly holeIds: readonly string[];
}

/** Bridgeport Series I manual knee-mill DRO hole-coordinate table section (OR-04). */
export interface ManualKneeMillDroSection {
  readonly machineClass: string;
  readonly groupingMode: DroGroupingMode;
  readonly datumOriginMm: Vec3;
  readonly datumDescription: string;
  readonly backlashApproachRule: string;
  readonly totalTableTravelMm: number;
  readonly holes: readonly DroHoleTableEntry[];
  readonly toolPasses: readonly DroToolPassSchedule[];
  readonly boltCircles: readonly DroBoltCircleSummary[];
  readonly travelWarnings: readonly string[];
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
  readonly castingFlaskAdvisory: CastingFlaskFitAdvisory | null;
  readonly warnings: readonly string[];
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
        readonly groupingMode?: DroGroupingMode | undefined;
        readonly holes: readonly DroHoleInput[];
      }
    | undefined;
  readonly notes?: readonly string[] | undefined;
}

const MM_PER_INCH = 25.4;
const DEFAULT_BRIDGEPORT_CLASS = 'Bridgeport Series I (9 x 42 in table, 2/3-axis DRO)';
const DEFAULT_BACKLASH_RULE =
  'Approach every coordinate monotonically in +X and +Y to eliminate leadscrew backlash before locking table gibs.';

const CNC_CODE_RE = /\b(?:G(?:0?[0-9]|[1-9]\d)|M(?:0[0-9]|19|30|48|49|98|99)|M([0-9]))\b/g;
const THREAD_BEFORE_RE =
  /(?:tap(?:ped|ping)?|thread(?:ed)?|shcs|bolt|screw|nut|washer|iso|hole|blind|thru|through|stud|clearance|cbore|csink|pitch|metric)\s*$/i;
const THREAD_AFTER_RE =
  /^\s*(?:[x×]\s*\d|tap|thread|shcs|bolt|screw|nut|washer|blind|thru|through|lh|rh|iso|clearance)/i;

/**
 * Scan text for forbidden CNC G-codes and M-codes while allowing valid metric thread callouts
 * such as `"Tap M6"`, `"M6x1"`, `"M5x0.8"`, and `"SHCS M8"` (A1 §3.1 Item 6).
 */
export function findForbiddenCncCodeTokens(text: string): readonly string[] {
  const hits: string[] = [];
  for (const m of text.matchAll(CNC_CODE_RE)) {
    const singleDigit = m[1];
    if (singleDigit === undefined) {
      hits.push(m[0]);
      continue;
    }
    const idx = m.index ?? 0;
    const before = text.slice(Math.max(0, idx - 24), idx);
    const after = text.slice(idx + m[0].length, idx + m[0].length + 24);
    if (Number(singleDigit) < 2 || (!THREAD_BEFORE_RE.test(before) && !THREAD_AFTER_RE.test(after))) {
      hits.push(m[0]);
    }
  }
  return hits;
}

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
  if (!Number.isFinite(value[0]) || !Number.isFinite(value[1]) || !Number.isFinite(value[2])) {
    throw new RangeError(
      `${label} must contain finite coordinates, received [${String(value[0])}, ${String(value[1])}, ${String(value[2])}]`,
    );
  }
}

interface ComputedDroHole {
  readonly hole: DroHoleInput;
  readonly xMm: number;
  readonly yMm: number;
  readonly xIn: number;
  readonly yIn: number;
  readonly rowBucket: number;
  readonly stageRank: number;
  readonly toolLabel: string;
}

function classifyToolGroup(hole: DroHoleInput): readonly [number, string] {
  const c = hole.callout.toLowerCase();
  const d = roundFixed(hole.diameterMm, 2).toFixed(2);
  if (c.includes('ream')) return [40, `Ream Ø${d} mm`];
  if (c.includes('cbore') || c.includes('counterbore')) return [30, `Drill Ø${d} mm + CBore`];
  if (c.includes('csink') || c.includes('countersink')) return [31, `Drill Ø${d} mm + CSink`];
  if (c.includes('tap')) return [20, `Tap Drill Ø${d} mm + Tap`];
  return [10, `Drill Ø${d} mm`];
}

function compareMonotoneXY(a: ComputedDroHole, b: ComputedDroHole): number {
  return (
    a.rowBucket - b.rowBucket ||
    a.xMm - b.xMm ||
    a.yMm - b.yMm ||
    a.hole.diameterMm - b.hole.diameterMm ||
    a.hole.holeId.localeCompare(b.hole.holeId)
  );
}

function computeTravel(items: readonly ComputedDroHole[]): number {
  let total = 0;
  let px = 0;
  let py = 0;
  for (const h of items) {
    total += Math.hypot(h.xMm - px, h.yMm - py);
    px = h.xMm;
    py = h.yMm;
  }
  return roundFixed(total, 3);
}

function buildToolPassSchedule(items: readonly ComputedDroHole[]): readonly DroToolPassSchedule[] {
  if (items.length === 0) return [];
  const all = [...items].sort(compareMonotoneXY);
  const passes: DroToolPassSchedule[] = [];
  const pushPass = (
    stage: DroToolPassSchedule['stage'],
    passLabel: string,
    group: readonly ComputedDroHole[],
  ): void => {
    passes.push({
      passNumber: passes.length + 1,
      stage,
      passLabel,
      holeIds: group.map((h) => h.hole.holeId),
      totalPassTravelMm: computeTravel(group),
    });
  };
  const pushMap = (
    map: Map<string, ComputedDroHole[]>,
    stage: DroToolPassSchedule['stage'],
    fmtLabel: (k: string) => string,
    numeric: boolean,
  ): void => {
    const keys = [...map.keys()].sort((a, b) => (numeric ? Number(a) - Number(b) : a.localeCompare(b)));
    for (const k of keys) pushPass(stage, fmtLabel(k), map.get(k)!);
  };
  const addTo = (map: Map<string, ComputedDroHole[]>, key: string, item: ComputedDroHole): void => {
    const arr = map.get(key);
    if (arr) arr.push(item);
    else map.set(key, [item]);
  };

  pushPass('spot', 'Center / Spot Drill (all holes)', all);

  const pilot = new Map<string, ComputedDroHole[]>();
  const tapDrill = new Map<string, ComputedDroHole[]>();
  const cbore: ComputedDroHole[] = [];
  const ream = new Map<string, ComputedDroHole[]>();
  const tap = new Map<string, ComputedDroHole[]>();

  for (const h of all) {
    const low = h.hole.callout.toLowerCase();
    const dk = roundFixed(h.hole.diameterMm, 3).toFixed(3);
    if (low.includes('tap')) {
      addTo(tapDrill, dk, h);
      const tm = /tap\s+([A-Za-z0-9.×x-]+)/i.exec(h.hole.callout);
      addTo(tap, tm ? tm[1]! : `Ø${dk}`, h);
    } else {
      addTo(pilot, dk, h);
    }
    if (/cbore|counterbore|csink|countersink/.test(low)) cbore.push(h);
    if (low.includes('ream')) addTo(ream, dk, h);
  }

  pushMap(pilot, 'through-drill', (k) => `Pilot / Through Drill Ø${Number(k).toFixed(2)} mm`, true);
  pushMap(tapDrill, 'tap-drill', (k) => `Tap Drill Ø${Number(k).toFixed(2)} mm`, true);
  if (cbore.length > 0) pushPass('cbore-csink', 'Counterbore / Countersink', cbore);
  pushMap(ream, 'ream', (k) => `Reamer Ø${Number(k).toFixed(3)} mm (mist)`, true);
  pushMap(tap, 'tap', (k) => `Tap ${k}`, false);

  return passes;
}

function detectBoltCircles(items: readonly ComputedDroHole[]): readonly DroBoltCircleSummary[] {
  const byDia = new Map<number, ComputedDroHole[]>();
  for (const h of [...items].sort((a, b) => a.hole.holeId.localeCompare(b.hole.holeId))) {
    const key = Math.round(h.hole.diameterMm * 1000);
    const list = byDia.get(key);
    if (list) list.push(h);
    else byDia.set(key, [h]);
  }

  interface BcdCand {
    readonly cx: number;
    readonly cy: number;
    readonly r: number;
    readonly dia: number;
    readonly members: readonly ComputedDroHole[];
    readonly startDeg: number;
    readonly stepDeg: number;
  }

  const found: BcdCand[] = [];
  const used = new Set<string>();

  for (const dk of [...byDia.keys()].sort((a, b) => a - b)) {
    const grp = byDia.get(dk)!;
    if (grp.length < 3) continue;
    const cands: BcdCand[] = [];
    const seen = new Set<string>();
    const lim = Math.min(grp.length, 32);

    for (let i = 0; i < lim; i += 1) {
      for (let j = i + 1; j < lim; j += 1) {
        for (let k = j + 1; k < lim; k += 1) {
          const [a, b, c] = [grp[i]!, grp[j]!, grp[k]!];
          const det = 2 * (a.xMm * (b.yMm - c.yMm) + b.xMm * (c.yMm - a.yMm) + c.xMm * (a.yMm - b.yMm));
          if (Math.abs(det) <= 1e-9) continue;
          const s1 = a.xMm * a.xMm + a.yMm * a.yMm;
          const s2 = b.xMm * b.xMm + b.yMm * b.yMm;
          const s3 = c.xMm * c.xMm + c.yMm * c.yMm;
          const cx = (s1 * (b.yMm - c.yMm) + s2 * (c.yMm - a.yMm) + s3 * (a.yMm - b.yMm)) / det;
          const cy = (s1 * (c.xMm - b.xMm) + s2 * (a.xMm - c.xMm) + s3 * (b.xMm - a.xMm)) / det;
          const r = Math.hypot(a.xMm - cx, a.yMm - cy);
          if (!Number.isFinite(r) || r < 0.5) continue;

          const members = grp.filter((h) => Math.abs(Math.hypot(h.xMm - cx, h.yMm - cy) - r) <= 1e-3);
          if (members.length < 3) continue;

          const angs = members
            .map((m) => {
              let d = (Math.atan2(m.yMm - cy, m.xMm - cx) * 180) / Math.PI;
              if (d < 0) d += 360;
              return { m, d: Math.abs(d - 360) < 1e-6 ? 0 : d };
            })
            .sort((u, v) => u.d - v.d || u.m.hole.holeId.localeCompare(v.m.hole.holeId));

          const sig = angs.map((w) => w.m.hole.holeId).join('|');
          if (seen.has(sig)) continue;
          seen.add(sig);

          const gaps = angs.map((w, idx) =>
            idx + 1 < angs.length ? angs[idx + 1]!.d - w.d : angs[0]!.d + 360 - w.d,
          );
          const fullStep = 360 / angs.length;
          const uniformFull = gaps.every((g) => Math.abs(g - fullStep) <= 0.15);
          const inner = gaps.slice(0, -1);
          const avgIn = inner.reduce((acc, v) => acc + v, 0) / Math.max(1, inner.length);
          const uniformArc = inner.length >= 2 && avgIn >= 5 && inner.every((g) => Math.abs(g - avgIn) <= 0.15);
          if (!uniformFull && !uniformArc) continue;

          cands.push({
            cx,
            cy,
            r,
            dia: dk / 1000,
            members: angs.map((w) => w.m),
            startDeg: roundFixed(angs[0]!.d, 3),
            stepDeg: roundFixed(uniformFull ? fullStep : avgIn, 3),
          });
        }
      }
    }

    cands.sort((a, b) => b.members.length - a.members.length || a.cx - b.cx || a.cy - b.cy || a.r - b.r);
    for (const cand of cands) {
      if (cand.members.some((m) => used.has(m.hole.holeId))) continue;
      for (const m of cand.members) used.add(m.hole.holeId);
      found.push(cand);
    }
  }

  found.sort((a, b) => a.cx - b.cx || a.cy - b.cy || a.r - b.r);
  return found.map((d, idx) => {
    const bcdMm = roundFixed(2 * d.r, 4);
    const cxMm = roundFixed(d.cx, 4);
    const cyMm = roundFixed(d.cy, 4);
    return {
      id: `BCD-${String(idx + 1)}`,
      centerXMm: cxMm,
      centerYMm: cyMm,
      centerXIn: roundFixed(cxMm / MM_PER_INCH, 4),
      centerYIn: roundFixed(cyMm / MM_PER_INCH, 4),
      boltCircleDiameterMm: bcdMm,
      boltCircleDiameterIn: roundFixed(bcdMm / MM_PER_INCH, 4),
      holeDiameterMm: roundFixed(d.dia, 4),
      holeCount: d.members.length,
      startAngleDeg: d.startDeg,
      stepAngleDeg: d.stepDeg,
      holeIds: d.members.map((m) => m.hole.holeId),
    };
  });
}

function evaluateBridgeportTravelWarnings(
  holes: readonly DroHoleTableEntry[],
  rawStock?: SetupSheetRawStock,
): readonly string[] {
  const warnings: string[] = [];
  const check = (label: string, val: number, lim: number, axis: string): void => {
    if (val > lim) {
      warnings.push(
        `${label} (${val.toFixed(1)} mm) exceeds Bridgeport Series I ${axis}-travel (${String(lim)} mm) — requires secondary setup.`,
      );
    }
  };
  if (rawStock !== undefined) {
    check('Stock X', rawStock.widthMm, BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm, 'X');
    check('Stock Y', rawStock.depthMm, BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm, 'Y');
    check('Stock Z', rawStock.heightMm, BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm, 'Z');
  }
  if (holes.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxD = 0;
    for (const h of holes) {
      if (h.xMm < minX) minX = h.xMm;
      if (h.xMm > maxX) maxX = h.xMm;
      if (h.yMm < minY) minY = h.yMm;
      if (h.yMm > maxY) maxY = h.yMm;
      if (h.depthMm > maxD) maxD = h.depthMm;
    }
    check('Hole X-span', maxX - minX, BRIDGEPORT_SERIES_I_TRAVEL_MM.xMm, 'X');
    check('Hole Y-span', maxY - minY, BRIDGEPORT_SERIES_I_TRAVEL_MM.yMm, 'Y');
    check('Hole depth', maxD, BRIDGEPORT_SERIES_I_TRAVEL_MM.zMm, 'Z');
  }
  return warnings;
}

/** Evaluate perforated investment casting flask fit advisory (`OR-03`, A1 §3.3). */
export function evaluateCastingFlaskFit(rawStock: SetupSheetRawStock): CastingFlaskFitAdvisory {
  const dia = roundFixed(Math.hypot(rawStock.widthMm, rawStock.depthMm), 3);
  const h = roundFixed(rawStock.heightMm, 3);
  const flasks = PERFORATED_INVESTMENT_FLASKS.map((f) => ({
    id: f.id,
    label: f.label,
    fits: dia <= f.maxSafePatternDiameterMm + 1e-6 && h <= f.maxSafePatternHeightMm + 1e-6,
    radialClearanceMm: roundFixed(0.5 * (f.innerDiameterMm - dia), 3),
    heightClearanceMm: roundFixed(f.heightMm - h, 3),
  }));
  const best = flasks.find((f) => f.fits) ?? null;
  return {
    patternBoundingDiameterMm: dia,
    patternHeightMm: h,
    recommendedFlaskId: best?.id ?? null,
    recommendedFlaskLabel: best?.label ?? null,
    source: 'reference-default',
    flasks,
    warning:
      best === null
        ? `Pattern (Ø${dia.toFixed(1)} × ${h.toFixed(1)} mm) exceeds largest stocked flask (4 × 6 in).`
        : null,
  };
}

/**
 * Compute a deterministic Bridgeport Series I DRO hole-coordinate table ordered to minimize
 * leadscrew backlash and table travel (`monotone-xy` default or `tool-grouped` R8 collet passes),
 * including `ABS` & `INC` coordinates, Bolt-Circle (`BCD`/`PCD`) detection, and travel checks.
 */
export function buildBridgeportDroTable(
  holes: readonly DroHoleInput[],
  datumOriginMm: Vec3,
  options?: {
    readonly machineClass?: string | undefined;
    readonly datumDescription?: string | undefined;
    readonly rowBucketToleranceMm?: number | undefined;
    readonly groupingMode?: DroGroupingMode | undefined;
    readonly rawStock?: SetupSheetRawStock | undefined;
  },
): ManualKneeMillDroSection {
  assertFiniteVec3('datumOriginMm', datumOriginMm);
  const rowTol = options?.rowBucketToleranceMm ?? 0.05;
  assertPositiveFinite('rowBucketToleranceMm', rowTol);
  const groupingMode: DroGroupingMode = options?.groupingMode ?? 'monotone-xy';
  const [dx, dy] = datumOriginMm;

  const computed: ComputedDroHole[] = holes.map((hole) => {
    if (hole.holeId.trim().length === 0) throw new RangeError('DRO holeId must be non-empty');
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
    const [stageRank, toolLabel] = classifyToolGroup(hole);
    return {
      hole,
      xMm,
      yMm,
      xIn: roundFixed(xMm / MM_PER_INCH, 4),
      yIn: roundFixed(yMm / MM_PER_INCH, 4),
      rowBucket: Math.round(yMm / rowTol),
      stageRank,
      toolLabel,
    };
  });

  computed.sort(
    groupingMode === 'tool-grouped'
      ? (a, b) =>
          a.stageRank - b.stageRank ||
          a.hole.diameterMm - b.hole.diameterMm ||
          a.toolLabel.localeCompare(b.toolLabel) ||
          compareMonotoneXY(a, b)
      : compareMonotoneXY,
  );

  let totalTravel = 0;
  let prevX = 0;
  let prevY = 0;

  const orderedEntries: DroHoleTableEntry[] = computed.map((item, idx) => {
    const stepX = roundFixed(item.xMm - prevX, 4);
    const stepY = roundFixed(item.yMm - prevY, 4);
    totalTravel += Math.hypot(stepX, stepY);
    prevX = item.xMm;
    prevY = item.yMm;

    return {
      sequenceNumber: idx + 1,
      holeId: item.hole.holeId,
      xMm: item.xMm,
      yMm: item.yMm,
      xIn: item.xIn,
      yIn: item.yIn,
      dxMm: stepX,
      dyMm: stepY,
      dxIn: roundFixed(stepX / MM_PER_INCH, 4),
      dyIn: roundFixed(stepY / MM_PER_INCH, 4),
      diameterMm: roundFixed(item.hole.diameterMm, 4),
      depthMm: roundFixed(item.hole.depthMm, 4),
      through: item.hole.through,
      callout: item.hole.callout.trim(),
      ...(groupingMode === 'tool-grouped' ? { toolPass: item.toolLabel } : {}),
      xcafFaceName: item.hole.xcafFaceName?.trim() || null,
      notes: item.hole.notes?.trim() || null,
    };
  });

  return {
    machineClass: options?.machineClass ?? DEFAULT_BRIDGEPORT_CLASS,
    groupingMode,
    datumOriginMm: [
      roundFixed(datumOriginMm[0], 4),
      roundFixed(datumOriginMm[1], 4),
      roundFixed(datumOriginMm[2], 4),
    ],
    datumDescription: options?.datumDescription ?? 'Manual DRO Zero (X=0.000, Y=0.000, Z=0.000)',
    backlashApproachRule: DEFAULT_BACKLASH_RULE,
    totalTableTravelMm: roundFixed(totalTravel, 3),
    holes: orderedEntries,
    toolPasses: buildToolPassSchedule(computed),
    boltCircles: detectBoltCircles(computed),
    travelWarnings: evaluateBridgeportTravelWarnings(orderedEntries, options?.rawStock),
  };
}

/** Validate and construct an immutable Companion Manufacturing Setup Sheet. */
export function createManufacturingSetupSheet(
  input: ManufacturingSetupSheetInput,
): ManufacturingSetupSheet {
  if (input.documentTitle.trim().length === 0) throw new RangeError('Setup sheet requires a non-empty documentTitle');
  if (input.partName.trim().length === 0) throw new RangeError('Setup sheet requires a non-empty partName');
  if (input.xcafBodyName.trim().length === 0) throw new RangeError('Setup sheet requires a non-empty xcafBodyName');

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
  const tolerances = [...(input.criticalTolerances ?? [])].sort((a, b) => a.id.localeCompare(b.id));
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
    const check = (label: string, text: string | undefined): void => {
      if (text === undefined) return;
      const bad = findForbiddenCncCodeTokens(text);
      if (bad.length > 0) {
        throw new RangeError(
          `Manual knee-mill DRO ${label} must not contain CNC G-code/M-code tokens (${bad.join(', ')})`,
        );
      }
    };
    check('datum', input.datum.description);
    for (const op of operations) {
      check(`operation #${String(op.stepNumber)}`, op.operationName);
      check(`operation #${String(op.stepNumber)}`, op.toolDescription);
      check(`operation #${String(op.stepNumber)}`, op.notes);
    }
    for (const h of input.manualDro?.holes ?? []) {
      check(`hole "${h.holeId}"`, h.callout);
      check(`hole "${h.holeId}"`, h.notes);
    }
    for (const note of input.notes ?? []) check('note', note);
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
            groupingMode: input.manualDro.groupingMode,
            rawStock: input.rawStock,
          },
        )
      : null;

  const castingFlaskAdvisory =
    input.machineMode === 'casting-pattern' ? evaluateCastingFlaskFit(input.rawStock) : null;

  const warnings: string[] = [
    ...(manualDroSection !== null
      ? manualDroSection.travelWarnings
      : input.machineMode === 'manual-knee-mill-dro'
        ? evaluateBridgeportTravelWarnings([], input.rawStock)
        : []),
    ...(castingFlaskAdvisory?.warning ? [castingFlaskAdvisory.warning] : []),
  ];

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
    castingFlaskAdvisory,
    warnings,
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
  const lines: string[] = [
    `# Manufacturing Setup Sheet — ${sheet.partName}`,
    '',
    '| Field | Value |',
    '| :--- | :--- |',
    `| Schema Version | \`${sheet.schemaVersion}\` |`,
    `| Document | ${sheet.documentTitle} |`,
    `| XCAF Body Name | \`${sheet.xcafBodyName}\` |`,
    `| Precision Profile | \`${sheet.precisionProfileId}\` (B-Rep tol \`${String(sheet.brepToleranceMm)} mm\`) |`,
    `| Machine Mode | \`${sheet.machineMode}\` |`,
    '',
    '## Raw Stock & Material',
    '',
    '| Property | Specification |',
    '| :--- | :--- |',
    `| Material Grade | ${sheet.rawStock.materialGrade} |`,
    `| Stock Form | ${sheet.rawStock.stockForm} |`,
    `| Blank Dimensions (X × Y × Z) | ${fmtMm(sheet.rawStock.widthMm)} × ${fmtMm(sheet.rawStock.depthMm)} × ${fmtMm(sheet.rawStock.heightMm)} mm |`,
  ];
  if (sheet.rawStock.stockAllowanceMm !== undefined) {
    lines.push(`| Stock Allowance | ${fmtMm(sheet.rawStock.stockAllowanceMm)} mm |`);
  }

  const [ox, oy, oz] = sheet.datum.originMm;
  lines.push(
    '',
    '## Datum & Work Coordinate Origin',
    '',
    `- **Datum Code:** \`${sheet.datum.wcsCode}\``,
    `- **Origin (mm):** \`X=${fmtMm(ox)}, Y=${fmtMm(oy)}, Z=${fmtMm(oz)}\``,
    `- **Setup Reference:** ${sheet.datum.description}`,
  );
  if (sheet.datum.xcafDatumFaceNames.length > 0) {
    lines.push(`- **XCAF Datum Faces:** ${sheet.datum.xcafDatumFaceNames.map((n) => `\`${n}\``).join(', ')}`);
  }
  if (sheet.machineMode === 'manual-knee-mill-dro') {
    lines.push('- **Control Mode:** Manual Knee Mill with Digital Readout (No CNC Program Output)');
  }
  lines.push('');

  if (sheet.criticalTolerances.length > 0) {
    lines.push(
      '## Critical Tolerances (XCAF Keyed)',
      '',
      '| ID | XCAF Target | Feature | Nominal (mm) | Tolerance (mm) | Fit | Inspection |',
      '| :--- | :--- | :--- | :---: | :---: | :---: | :--- |',
    );
    for (const tol of sheet.criticalTolerances) {
      lines.push(
        `| ${tol.id} | \`${tol.xcafTargetName}\` | ${tol.featureDescription} | ${fmtMm(tol.nominalMm, 4)} | +${fmtMm(tol.plusToleranceMm, 4)} / -${fmtMm(Math.abs(tol.minusToleranceMm), 4)} | ${tol.isoFitClass ?? '—'} | ${tol.inspectionMethod ?? '—'} |`,
      );
    }
    lines.push('');
  }

  if (sheet.operations.length > 0) {
    lines.push(
      '## Tool & Operation Sequence',
      '',
      '| Step | Operation | Tool | Ø (mm) | RPM | Feed (mm/min) | Coolant | XCAF Target | Notes |',
      '| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :--- | :--- |',
    );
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
    lines.push(
      '## Manual Knee-Mill DRO Hole-Coordinate Table',
      '',
      `- **Machine Class:** ${dro.machineClass}`,
      `- **Ordering Mode:** \`${dro.groupingMode}\``,
      `- **DRO Zero Datum (mm):** \`X=${fmtMm(dx)}, Y=${fmtMm(dy)}, Z=${fmtMm(dz)}\` — ${dro.datumDescription}`,
      `- **Backlash Approach Rule:** ${dro.backlashApproachRule}`,
      `- **Estimated XY Table Travel:** ${fmtMm(dro.totalTableTravelMm, 2)} mm`,
      '',
      '| Seq | Hole ID | X (mm) | Y (mm) | X (in) | Y (in) | ΔX (mm) | ΔY (mm) | Ø (mm) | Depth (mm) | Type | Callout | XCAF Face |',
      '| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |',
    );
    for (const h of dro.holes) {
      lines.push(
        `| ${String(h.sequenceNumber)} | ${h.holeId} | ${fmtMm(h.xMm, 3)} | ${fmtMm(h.yMm, 3)} | ${fmtMm(h.xIn, 4)} | ${fmtMm(h.yIn, 4)} | ${fmtMm(h.dxMm, 3)} | ${fmtMm(h.dyMm, 3)} | ${fmtMm(h.diameterMm, 3)} | ${fmtMm(h.depthMm, 3)} | ${h.through ? 'THRU' : 'BLIND'} | ${h.callout} | ${h.xcafFaceName !== null ? `\`${h.xcafFaceName}\`` : '—'} |`,
      );
    }
    lines.push('');

    if (dro.toolPasses.length > 0 && dro.groupingMode === 'tool-grouped') {
      lines.push(
        '### R8 Collet Tool-Grouped Pass Schedule',
        '',
        '| Pass | Stage | Operation | Holes | Travel (mm) |',
        '| :---: | :--- | :--- | :--- | :---: |',
      );
      for (const p of dro.toolPasses) {
        lines.push(`| ${String(p.passNumber)} | \`${p.stage}\` | ${p.passLabel} | ${p.holeIds.join(', ')} | ${fmtMm(p.totalPassTravelMm, 2)} |`);
      }
      lines.push('');
    }

    if (dro.boltCircles.length > 0) {
      lines.push(
        '### DRO Bolt-Circle (BCD / PCD) Summary',
        '',
        '| ID | Center (mm) | BCD Ø (mm) | Hole Ø (mm) | Count | Start/Step (°) | Holes |',
        '| :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
      );
      for (const bc of dro.boltCircles) {
        lines.push(
          `| ${bc.id} | (${fmtMm(bc.centerXMm, 3)}, ${fmtMm(bc.centerYMm, 3)}) | ${fmtMm(bc.boltCircleDiameterMm, 3)} | ${fmtMm(bc.holeDiameterMm, 3)} | ${String(bc.holeCount)} | ${fmtMm(bc.startAngleDeg, 2)} / ${bc.stepAngleDeg !== null ? fmtMm(bc.stepAngleDeg, 2) : '—'} | ${bc.holeIds.join(', ')} |`,
        );
      }
      lines.push('');
    }
  }

  if (sheet.castingFlaskAdvisory !== null) {
    const adv = sheet.castingFlaskAdvisory;
    lines.push(
      '## Investment Casting Perforated Flask Advisory (`reference-default`)',
      '',
      `- **Pattern Envelope:** Ø${fmtMm(adv.patternBoundingDiameterMm, 2)} × ${fmtMm(adv.patternHeightMm, 2)} mm`,
      `- **Recommended Flask:** ${adv.recommendedFlaskLabel ?? 'NONE'}`,
      '',
      '| Flask | Fits | Radial Clr (mm) | Height Clr (mm) |',
      '| :--- | :---: | :---: | :---: |',
    );
    for (const f of adv.flasks) {
      lines.push(`| ${f.label} | ${f.fits ? 'PASS' : 'NO'} | ${fmtMm(f.radialClearanceMm, 2)} | ${fmtMm(f.heightClearanceMm, 2)} |`);
    }
    lines.push('');
  }

  if (sheet.warnings.length > 0) {
    lines.push('## Envelope & Setup Warnings', '');
    for (const w of sheet.warnings) lines.push(`- **WARNING:** ${w}`);
    lines.push('');
  }

  if (sheet.notes.length > 0) {
    lines.push('## Shop Notes', '');
    for (const note of sheet.notes) lines.push(`- ${note}`);
    lines.push('');
  }

  return `${lines.join('\n')}\n`;
}
