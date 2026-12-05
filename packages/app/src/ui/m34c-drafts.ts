/**
 * Draft state, defaults, DRO preview formatting, and validation for the 6 `M3.4c-DOC` solid features:
 * `hole`, `draft`, `rib`, `splitBody`, `scaleBody`, `moveCopyBody`.
 *
 * Uses lightweight local ISO metric thread & casting draft selector tables so main-thread UI never
 * imports `@sjcad/kernel` root barrel (`P-18` Extended Single-Side Worker Import Guard).
 */

import type {
  DirectFaceEditFeatureParams,
  DirectFaceEditKind,
  DirectFaceOffsetJoinType,
  DisplayUnit,
  DocumentEvaluation,
  DraftFeatureParams,
  DraftNeutralPlaneRef,
  EvaluatedFeature,
  FeatureId,
  HoleFeatureKind,
  HoleFeatureParams,
  HoleThreadMode,
  IsoMetricThreadDesignation,
  MoldCompensationFeatureParams,
  MoldCompensationRole,
  MoldCompensationScaleMode,
  MoveCopyBodyFeatureParams,
  OriginPlaneId,
  RibDirectionMode,
  RibFeatureParams,
  RibSideMode,
  ScaleBodyFeatureParams,
  SketchPlaneRef,
  SplitBodyDocToolSpec,
  SplitBodyFeatureParams,
  SplitKeepSides,
  TopoFaceSelector,
  Vec3,
} from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { listActiveSolidFeatures } from './m3-dressing-drafts.js';
import type { PlaneRefChoice } from './m3-construct-drafts.js';
import {
  parseDisplayLengthMm as parseDisplayLengthToMm,
  parseDisplayVec3Mm,
  parseFiniteNumber,
  parseVec3Numbers,
} from './panel-helpers.js';
import type { DraftValidationResult, EvaluatedSketchFeature } from './state.js';

export type M34cFeatureKind =
  | 'hole'
  | 'draft'
  | 'rib'
  | 'splitBody'
  | 'scaleBody'
  | 'moveCopyBody'
  | 'mold_compensation'
  | 'directEdit';

export interface UiMoldCompPreset {
  readonly id: string;
  readonly label: string;
  readonly behavior: 'shrinkage' | 'expansion' | 'stable';
  readonly scale: readonly [number, number, number];
  readonly deltaPct: string;
}

/** Curated bidirectional OR-16 material presets (exact reciprocal 1/(1+delta), zero @sjcad/interchange runtime import). */
export const UI_MOLD_COMP_QUICK_PRESETS: readonly UiMoldCompPreset[] = [
  { id: 'C83600', label: 'C83600 Red Brass (-1.54% → 1.0156×)', behavior: 'shrinkage', scale: [1.0156, 1.0156, 1.0156], deltaPct: '-1.54%' },
  { id: 'sterling-925', label: 'Sterling Silver 925 (-2.91% → 1.0300×)', behavior: 'shrinkage', scale: [1.03, 1.03, 1.03], deltaPct: '-2.91%' },
  { id: '316L', label: 'Stainless 316L (-2.10% → 1.0215×)', behavior: 'shrinkage', scale: [1.0215, 1.0215, 1.0215], deltaPct: '-2.10%' },
  { id: 'ceramic-porcelain', label: 'Porcelain Clay (-13.50% → 1.1561×)', behavior: 'shrinkage', scale: [1 / 0.865, 1 / 0.865, 1 / 0.865], deltaPct: '-13.50%' },
  { id: 'hydrocal-fgr95', label: 'Hydrocal FGR-95 (+0.15% → 0.9985×)', behavior: 'expansion', scale: [1 / 1.0015, 1 / 1.0015, 1 / 1.0015], deltaPct: '+0.15%' },
  { id: 'plaster-of-paris', label: 'Plaster of Paris (+0.20% → 0.9980×)', behavior: 'expansion', scale: [1 / 1.002, 1 / 1.002, 1 / 1.002], deltaPct: '+0.20%' },
  { id: 'bismuth-pure', label: 'Pure Bismuth (+1.10% → 0.9891×)', behavior: 'expansion', scale: [1 / 1.011, 1 / 1.011, 1 / 1.011], deltaPct: '+1.10%' },
  { id: 'none', label: 'Nominal 1:1 Stable (0.00% → 1.0000×)', behavior: 'stable', scale: [1, 1, 1], deltaPct: '0.00%' },
];

export function formatCompensatedDimensionParity(
  nominalMm: number,
  scale: number,
  unit: DisplayUnit,
): string {
  const canonicalMm = nominalMm * scale;
  const val = fromCanonicalMm(canonicalMm, unit);
  if (unit === 'um') return `${val.toFixed(1)} µm`;
  if (unit === 'in') return `${val.toFixed(4)} in`;
  return `${val.toFixed(3)} mm`;
}

export type AxisDirectionChoice = '-Z' | '+Z' | '-Y' | '+Y' | '-X' | '+X' | 'custom';

export interface UiIsoThreadPreset {
  readonly designation: IsoMetricThreadDesignation;
  readonly label: string;
  readonly majorDiameterMm: number;
  readonly pitchMm: number;
  readonly tapDrillDiameterMm: number;
}

/** Lightweight main-thread ISO metric coarse thread table (`M3`–`M12`) for Hole PM selector. */
export const UI_ISO_METRIC_THREAD_PRESETS: readonly UiIsoThreadPreset[] = [
  { designation: 'M3', label: 'M3 × 0.5 (Tap Ø2.5 mm)', majorDiameterMm: 3.0, pitchMm: 0.5, tapDrillDiameterMm: 2.5 },
  { designation: 'M4', label: 'M4 × 0.7 (Tap Ø3.3 mm)', majorDiameterMm: 4.0, pitchMm: 0.7, tapDrillDiameterMm: 3.3 },
  { designation: 'M5', label: 'M5 × 0.8 (Tap Ø4.2 mm)', majorDiameterMm: 5.0, pitchMm: 0.8, tapDrillDiameterMm: 4.2 },
  { designation: 'M6', label: 'M6 × 1.0 (Tap Ø5.0 mm)', majorDiameterMm: 6.0, pitchMm: 1.0, tapDrillDiameterMm: 5.0 },
  { designation: 'M8', label: 'M8 × 1.25 (Tap Ø6.8 mm)', majorDiameterMm: 8.0, pitchMm: 1.25, tapDrillDiameterMm: 6.8 },
  { designation: 'M10', label: 'M10 × 1.5 (Tap Ø8.5 mm)', majorDiameterMm: 10.0, pitchMm: 1.5, tapDrillDiameterMm: 8.5 },
  { designation: 'M12', label: 'M12 × 1.75 (Tap Ø10.2 mm)', majorDiameterMm: 12.0, pitchMm: 1.75, tapDrillDiameterMm: 10.2 },
];

export interface UiDraftAnglePreset {
  readonly id: 'watch' | 'brass' | 'sand';
  readonly label: string;
  readonly angleDeg: number;
}

/** Lightweight main-thread `OR-03` casting draft angle presets (`1.5°`, `2.0°`, `3.0°`). */
export const UI_CASTING_DRAFT_PRESETS: readonly UiDraftAnglePreset[] = [
  { id: 'watch', label: '1.5° Watch', angleDeg: 1.5 },
  { id: 'brass', label: '2.0° Brass', angleDeg: 2.0 },
  { id: 'sand', label: '3.0° Sand', angleDeg: 3.0 },
];

export interface HoleDraft {
  readonly kind: 'hole';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly holeKind: HoleFeatureKind;
  readonly diameter: string;
  readonly depth: string;
  readonly through: boolean;
  readonly cboreDiameter: string;
  readonly cboreDepth: string;
  readonly csinkDiameter: string;
  readonly csinkAngleDeg: string;
  readonly threadEnabled: boolean;
  readonly threadDesignation: IsoMetricThreadDesignation;
  readonly threadMode: HoleThreadMode;
  readonly originX: string;
  readonly originY: string;
  readonly originZ: string;
  readonly axisPreset: AxisDirectionChoice;
  readonly axisX: string;
  readonly axisY: string;
  readonly axisZ: string;
  readonly notes: string;
}

export interface DraftFeatureDraft {
  readonly kind: 'draft';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly faces: readonly TopoFaceSelector[];
  readonly angleDeg: string;
  readonly pullPreset: AxisDirectionChoice;
  readonly pullX: string;
  readonly pullY: string;
  readonly pullZ: string;
  readonly neutralPlaneChoice: Exclude<PlaneRefChoice, 'planarFace'> | 'explicit';
  readonly neutralOriginZ: string;
}

export interface RibDraft {
  readonly kind: 'rib';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly sketchFeatureId: FeatureId;
  readonly thickness: string;
  readonly depth: string;
  readonly sideMode: RibSideMode;
  readonly directionMode: RibDirectionMode;
  readonly flipDirection: boolean;
}

export interface SplitBodyDraft {
  readonly kind: 'splitBody';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly planeChoice: Exclude<PlaneRefChoice, 'planarFace'> | 'explicit';
  readonly explicitOriginX: string;
  readonly explicitOriginY: string;
  readonly explicitOriginZ: string;
  readonly explicitNormalX: string;
  readonly explicitNormalY: string;
  readonly explicitNormalZ: string;
  readonly keepSides: SplitKeepSides;
}

export interface ScaleBodyDraft {
  readonly kind: 'scaleBody';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly factor: string;
  readonly anchorMode: 'centroid' | 'origin' | 'custom';
  readonly anchorX: string;
  readonly anchorY: string;
  readonly anchorZ: string;
}

export interface MoveCopyBodyDraft {
  readonly kind: 'moveCopyBody';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly dx: string;
  readonly dy: string;
  readonly dz: string;
  readonly rxDeg: string;
  readonly ryDeg: string;
  readonly rzDeg: string;
  readonly copy: boolean;
}

export interface MoldCompensationDraft {
  readonly kind: 'mold_compensation';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly materialId: string;
  readonly role: MoldCompensationRole;
  readonly enabled: boolean;
  readonly scaleMode: MoldCompensationScaleMode;
  readonly scaleX: string;
  readonly scaleY: string;
  readonly scaleZ: string;
  readonly anchor: 'origin' | 'centroid';
  readonly keepNominalBody: boolean;
}

export interface DirectEditDraft {
  readonly kind: 'directEdit';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly operation: DirectFaceEditKind;
  readonly faces: readonly TopoFaceSelector[];
  readonly distance: string;
  readonly joinType: DirectFaceOffsetJoinType;
  readonly dx: string;
  readonly dy: string;
  readonly dz: string;
  readonly axisOriginX: string;
  readonly axisOriginY: string;
  readonly axisOriginZ: string;
  readonly axisDirX: string;
  readonly axisDirY: string;
  readonly axisDirZ: string;
  readonly angleDeg: string;
}

export type M34cDraft =
  | HoleDraft
  | DraftFeatureDraft
  | RibDraft
  | SplitBodyDraft
  | ScaleBodyDraft
  | MoveCopyBodyDraft
  | MoldCompensationDraft
  | DirectEditDraft;

export interface HoleDroPreview {
  readonly positionText: string;
  readonly drillDiameterMm: number;
  readonly depthText: string;
  readonly callout: string;
}

function formatEditableMm(mm: number, unit: DisplayUnit): string {
  const val = fromCanonicalMm(mm, unit);
  const digits = unit === 'in' ? 4 : unit === 'um' ? 1 : 3;
  return String(Number(val.toFixed(digits)));
}

function resolveAxisPresetVector(
  preset: AxisDirectionChoice,
  xStr: string,
  yStr: string,
  zStr: string,
  label: string,
): { readonly ok: true; readonly vec: Vec3 } | { readonly ok: false; readonly error: string } {
  switch (preset) {
    case '-Z':
      return { ok: true, vec: [0, 0, -1] };
    case '+Z':
      return { ok: true, vec: [0, 0, 1] };
    case '-Y':
      return { ok: true, vec: [0, -1, 0] };
    case '+Y':
      return { ok: true, vec: [0, 1, 0] };
    case '-X':
      return { ok: true, vec: [-1, 0, 0] };
    case '+X':
      return { ok: true, vec: [1, 0, 0] };
    case 'custom':
      return parseVec3Numbers(xStr, yStr, zStr, label, { requireNonZero: true });
  }
}

function vectorToAxisPreset(vec: Vec3): AxisDirectionChoice {
  const len = Math.hypot(vec[0], vec[1], vec[2]);
  if (len <= 1e-9) return 'custom';
  const nx = vec[0] / len;
  const ny = vec[1] / len;
  const nz = vec[2] / len;
  if (Math.abs(nx) < 1e-6 && Math.abs(ny) < 1e-6 && Math.abs(nz + 1) < 1e-6) return '-Z';
  if (Math.abs(nx) < 1e-6 && Math.abs(ny) < 1e-6 && Math.abs(nz - 1) < 1e-6) return '+Z';
  if (Math.abs(nx) < 1e-6 && Math.abs(ny + 1) < 1e-6 && Math.abs(nz) < 1e-6) return '-Y';
  if (Math.abs(nx) < 1e-6 && Math.abs(ny - 1) < 1e-6 && Math.abs(nz) < 1e-6) return '+Y';
  if (Math.abs(nx + 1) < 1e-6 && Math.abs(ny) < 1e-6 && Math.abs(nz) < 1e-6) return '-X';
  if (Math.abs(nx - 1) < 1e-6 && Math.abs(ny) < 1e-6 && Math.abs(nz) < 1e-6) return '+X';
  return 'custom';
}

function getDefaultTargetSolid(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
): EvaluatedFeature | null {
  const solids = listActiveSolidFeatures(evaluation);
  if (preferredFeatureId !== null) {
    const match = solids.find((s) => s.id === preferredFeatureId);
    if (match !== undefined) return match;
  }
  return solids[solids.length - 1] ?? null;
}

function listActiveSketches(evaluation: DocumentEvaluation | null): readonly EvaluatedSketchFeature[] {
  if (evaluation === null) return [];
  const out: EvaluatedSketchFeature[] = [];
  for (const f of evaluation.features) {
    if (f.kind === 'sketch' && !f.suppressed && !f.suppressedByDependency && !f.rolledBack) {
      out.push(f);
    }
  }
  return out;
}

export function lookupUiIsoThreadPreset(
  designation: IsoMetricThreadDesignation,
): UiIsoThreadPreset {
  return (
    UI_ISO_METRIC_THREAD_PRESETS.find((p) => p.designation === designation) ??
    UI_ISO_METRIC_THREAD_PRESETS[3]! // M6
  );
}

/**
 * Compute read-only Bridgeport Series I DRO readout (`OR-04`) for a Hole draft.
 * Strictly zero G-code tokens (`G0`/`G1`/`M3`/`M5`).
 */
export function formatHoleDroPreview(
  draft: HoleDraft,
  unit: DisplayUnit = 'mm',
): HoleDroPreview {
  const ox = toCanonicalMm(Number(draft.originX) || 0, unit);
  const oy = toCanonicalMm(Number(draft.originY) || 0, unit);
  const nominalDia = Math.max(0.1, toCanonicalMm(Number(draft.diameter) || 5, unit));
  const preset = draft.threadEnabled ? lookupUiIsoThreadPreset(draft.threadDesignation) : null;
  const drillDia = preset !== null ? preset.tapDrillDiameterMm : nominalDia;
  const depthMm = Math.max(0.1, toCanonicalMm(Number(draft.depth) || 15, unit));

  const fmt = (v: number): string => {
    const r = Number(v.toFixed(3));
    return Number.isInteger(r) ? r.toFixed(1) : String(r);
  };

  const parts: string[] = [`Drill Ø${fmt(drillDia)} mm`];
  if (preset !== null) {
    parts.push(`Tap ${preset.designation}x${String(preset.pitchMm)} (${draft.threadMode})`);
  }
  if (draft.holeKind === 'counterbore') {
    const cbDia = Math.max(drillDia + 0.5, toCanonicalMm(Number(draft.cboreDiameter) || 10, unit));
    const cbDep = Math.max(0.1, toCanonicalMm(Number(draft.cboreDepth) || 4, unit));
    parts.push(`CBore Ø${fmt(cbDia)} mm × ${fmt(cbDep)} mm`);
  } else if (draft.holeKind === 'countersink') {
    const csDia = Math.max(drillDia + 0.5, toCanonicalMm(Number(draft.csinkDiameter) || 10, unit));
    const csAng = Number(draft.csinkAngleDeg) || 90;
    parts.push(`CSink Ø${fmt(csDia)} mm × ${String(Math.round(csAng))}°`);
  }

  const oxIn = ox / 25.4;
  const oyIn = oy / 25.4;
  const depthIn = depthMm / 25.4;

  return {
    positionText: `X ${ox.toFixed(3)} mm (${oxIn.toFixed(4)} in) · Y ${oy.toFixed(3)} mm (${oyIn.toFixed(4)} in)`,
    drillDiameterMm: drillDia,
    depthText: draft.through ? 'THRU' : `${depthMm.toFixed(3)} mm (${depthIn.toFixed(4)} in) blind`,
    callout: parts.join(' + '),
  };
}

export function computeDefaultHoleDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): HoleDraft {
  const nextIdx = evaluation?.state.nextKindSequence.hole ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  const bbox = target?.boundingBox ?? { min: [0, 0, 0], max: [20, 30, 40] };
  const cx = 0.5 * (bbox.min[0] + bbox.max[0]);
  const cy = 0.5 * (bbox.min[1] + bbox.max[1]);
  const topZ = bbox.max[2];
  return {
    kind: 'hole',
    name: `Hole ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    holeKind: 'simple',
    diameter: formatEditableMm(5, unit),
    depth: formatEditableMm(15, unit),
    through: false,
    cboreDiameter: formatEditableMm(10, unit),
    cboreDepth: formatEditableMm(4, unit),
    csinkDiameter: formatEditableMm(10, unit),
    csinkAngleDeg: '90',
    threadEnabled: false,
    threadDesignation: 'M6',
    threadMode: 'cosmetic',
    originX: formatEditableMm(cx, unit),
    originY: formatEditableMm(cy, unit),
    originZ: formatEditableMm(topZ, unit),
    axisPreset: '-Z',
    axisX: '0',
    axisY: '0',
    axisZ: '-1',
    notes: '',
  };
}

export function computeDefaultDraftFeatureDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
): DraftFeatureDraft {
  const nextIdx = evaluation?.state.nextKindSequence.draft ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  return {
    kind: 'draft',
    name: `Draft ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    faces: [],
    angleDeg: '2',
    pullPreset: '+Z',
    pullX: '0',
    pullY: '0',
    pullZ: '1',
    neutralPlaneChoice: 'origin:XY',
    neutralOriginZ: '0',
  };
}

export function computeDefaultRibDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): RibDraft {
  const nextIdx = evaluation?.state.nextKindSequence.rib ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  const sketches = listActiveSketches(evaluation);
  return {
    kind: 'rib',
    name: `Rib ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    sketchFeatureId: sketches[sketches.length - 1]?.id ?? '',
    thickness: formatEditableMm(3, unit),
    depth: '',
    sideMode: 'both',
    directionMode: 'normal',
    flipDirection: false,
  };
}

export function computeDefaultSplitBodyDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): SplitBodyDraft {
  const nextIdx = evaluation?.state.nextKindSequence.splitBody ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  const bbox = target?.boundingBox ?? { min: [0, 0, 0], max: [20, 30, 40] };
  const midZ = 0.5 * (bbox.min[2] + bbox.max[2]);
  return {
    kind: 'splitBody',
    name: `SplitBody ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    planeChoice: 'explicit',
    explicitOriginX: formatEditableMm(0, unit),
    explicitOriginY: formatEditableMm(0, unit),
    explicitOriginZ: formatEditableMm(midZ, unit),
    explicitNormalX: '0',
    explicitNormalY: '0',
    explicitNormalZ: '1',
    keepSides: 'both',
  };
}

function formatLosslessDisplayMm(mm: number, unit: DisplayUnit): string {
  const v = fromCanonicalMm(mm, unit);
  const rounded = Number(v.toPrecision(14));
  return String(Object.is(rounded, -0) ? 0 : rounded);
}

function convertDisplayLengthString(raw: string, fromUnit: DisplayUnit, toUnit: DisplayUnit): string {
  if (fromUnit === toUnit) return raw;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return raw;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return raw;
  return formatLosslessDisplayMm(toCanonicalMm(n, fromUnit), toUnit);
}

/** Losslessly convert all length/coordinate strings in a `DirectEditDraft` between display units (`0.000 um` drift). */
export function convertDirectEditDraftDisplayUnit(
  draft: DirectEditDraft,
  fromUnit: DisplayUnit,
  toUnit: DisplayUnit,
): DirectEditDraft {
  if (fromUnit === toUnit) return draft;
  const cvt = (raw: string): string => convertDisplayLengthString(raw, fromUnit, toUnit);
  return {
    ...draft,
    distance: cvt(draft.distance),
    dx: cvt(draft.dx),
    dy: cvt(draft.dy),
    dz: cvt(draft.dz),
    axisOriginX: cvt(draft.axisOriginX),
    axisOriginY: cvt(draft.axisOriginY),
    axisOriginZ: cvt(draft.axisOriginZ),
  };
}

export function computeDefaultDirectEditDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): DirectEditDraft {
  const nextIdx = evaluation?.state.nextKindSequence.directEdit ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  return {
    kind: 'directEdit',
    name: `DirectEdit ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    operation: 'offsetFace',
    faces: [],
    distance: formatLosslessDisplayMm(5, unit),
    joinType: 'intersection',
    dx: '0',
    dy: '0',
    dz: formatLosslessDisplayMm(5, unit),
    axisOriginX: '0',
    axisOriginY: '0',
    axisOriginZ: '0',
    axisDirX: '1',
    axisDirY: '0',
    axisDirZ: '0',
    angleDeg: '10',
  };
}

export function computeDefaultMoldCompensationDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
): MoldCompensationDraft {
  const nextIdx = evaluation?.state.nextKindSequence.mold_compensation ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  const preset = UI_MOLD_COMP_QUICK_PRESETS[0]!;
  return {
    kind: 'mold_compensation',
    name: `MoldComp ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    materialId: preset.id,
    role: 'positive-pattern',
    enabled: true,
    scaleMode: 'auto-material',
    scaleX: String(preset.scale[0]),
    scaleY: String(preset.scale[1]),
    scaleZ: String(preset.scale[2]),
    anchor: 'centroid',
    keepNominalBody: false,
  };
}

export function computeDefaultScaleBodyDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): ScaleBodyDraft {
  const nextIdx = evaluation?.state.nextKindSequence.scaleBody ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  return {
    kind: 'scaleBody',
    name: `ScaleBody ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    factor: '1.0',
    anchorMode: 'centroid',
    anchorX: formatEditableMm(0, unit),
    anchorY: formatEditableMm(0, unit),
    anchorZ: formatEditableMm(0, unit),
  };
}

export function computeDefaultMoveCopyBodyDraft(
  evaluation: DocumentEvaluation | null,
  preferredFeatureId: FeatureId | null,
  unit: DisplayUnit = 'mm',
): MoveCopyBodyDraft {
  const nextIdx = evaluation?.state.nextKindSequence.moveCopyBody ?? 1;
  const target = getDefaultTargetSolid(evaluation, preferredFeatureId);
  return {
    kind: 'moveCopyBody',
    name: `MoveCopyBody ${String(nextIdx)}`,
    targetFeatureId: target?.id ?? '',
    dx: formatEditableMm(30, unit),
    dy: formatEditableMm(0, unit),
    dz: formatEditableMm(0, unit),
    rxDeg: '0',
    ryDeg: '0',
    rzDeg: '0',
    copy: true,
  };
}

export function createM34cDraftFromFeature(
  feature: Extract<EvaluatedFeature, { readonly kind: M34cFeatureKind }>,
  unit: DisplayUnit = 'mm',
): M34cDraft {
  switch (feature.kind) {
    case 'hole': {
      const p = feature.params;
      const origin: Vec3 =
        p.placement.kind === 'explicit3D'
          ? p.placement.origin
          : [p.placement.center2D[0], p.placement.center2D[1], 0];
      const axis: Vec3 =
        p.placement.kind === 'explicit3D' ? p.placement.axis : [0, 0, -1];
      const preset = vectorToAxisPreset(axis);
      const csAngleDeg =
        p.countersink !== undefined
          ? String(Number(((p.countersink.angleRad * 180) / Math.PI).toFixed(2)))
          : '90';
      return {
        kind: 'hole',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        holeKind: p.holeKind,
        diameter: formatEditableMm(p.diameter, unit),
        depth: formatEditableMm(p.depth ?? 15, unit),
        through: p.through === true,
        cboreDiameter: formatEditableMm(p.counterbore?.diameterMm ?? p.diameter * 1.8, unit),
        cboreDepth: formatEditableMm(p.counterbore?.depthMm ?? 4, unit),
        csinkDiameter: formatEditableMm(p.countersink?.diameterMm ?? p.diameter * 1.8, unit),
        csinkAngleDeg: csAngleDeg,
        threadEnabled: p.threadSpec !== undefined,
        threadDesignation: p.threadSpec?.designation ?? 'M6',
        threadMode: p.threadSpec?.mode ?? 'cosmetic',
        originX: formatEditableMm(origin[0], unit),
        originY: formatEditableMm(origin[1], unit),
        originZ: formatEditableMm(origin[2], unit),
        axisPreset: preset,
        axisX: String(axis[0]),
        axisY: String(axis[1]),
        axisZ: String(axis[2]),
        notes: p.notes ?? '',
      };
    }

    case 'draft': {
      const p = feature.params;
      const pull: Vec3 = p.pullDirection ?? [0, 0, 1];
      let neutralPlaneChoice: DraftFeatureDraft['neutralPlaneChoice'] = 'origin:XY';
      let neutralOriginZ = '0';
      if (p.neutralPlane.kind === 'origin') {
        neutralPlaneChoice = `origin:${p.neutralPlane.plane}`;
      } else if (p.neutralPlane.kind === 'datumPlane') {
        neutralPlaneChoice = `datumPlane:${p.neutralPlane.datumFeatureId}`;
      } else if (p.neutralPlane.kind === 'explicit') {
        neutralPlaneChoice = 'explicit';
        neutralOriginZ = formatEditableMm(p.neutralPlane.origin[2], unit);
      }
      return {
        kind: 'draft',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        faces: [...p.faces],
        angleDeg: String(Number(((p.angleRad * 180) / Math.PI).toFixed(2))),
        pullPreset: vectorToAxisPreset(pull),
        pullX: String(pull[0]),
        pullY: String(pull[1]),
        pullZ: String(pull[2]),
        neutralPlaneChoice,
        neutralOriginZ,
      };
    }

    case 'rib': {
      const p = feature.params;
      return {
        kind: 'rib',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        sketchFeatureId: p.sketchFeatureId,
        thickness: formatEditableMm(p.thickness, unit),
        depth: p.depth !== undefined ? formatEditableMm(p.depth, unit) : '',
        sideMode: p.sideMode,
        directionMode: p.directionMode,
        flipDirection: p.flipDirection === true,
      };
    }

    case 'splitBody': {
      const p = feature.params;
      let planeChoice: SplitBodyDraft['planeChoice'] = 'explicit';
      let origin: Vec3 = [0, 0, 20];
      let normal: Vec3 = [0, 0, 1];
      if (p.tool.kind === 'planeRef') {
        if (p.tool.plane.kind === 'origin') {
          planeChoice = `origin:${p.tool.plane.plane}`;
        } else if (p.tool.plane.kind === 'datumPlane') {
          planeChoice = `datumPlane:${p.tool.plane.datumFeatureId}`;
        }
      } else if (p.tool.kind === 'plane') {
        origin = p.tool.origin;
        normal = p.tool.normal;
      }
      return {
        kind: 'splitBody',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        planeChoice,
        explicitOriginX: formatEditableMm(origin[0], unit),
        explicitOriginY: formatEditableMm(origin[1], unit),
        explicitOriginZ: formatEditableMm(origin[2], unit),
        explicitNormalX: String(normal[0]),
        explicitNormalY: String(normal[1]),
        explicitNormalZ: String(normal[2]),
        keepSides: p.keepSides ?? 'both',
      };
    }

    case 'scaleBody': {
      const p = feature.params;
      const anchorMode =
        p.anchor === undefined || p.anchor === 'centroid'
          ? 'centroid'
          : p.anchor === 'origin'
            ? 'origin'
            : 'custom';
      const pt: Vec3 =
        p.anchor !== undefined && typeof p.anchor !== 'string' ? p.anchor : [0, 0, 0];
      return {
        kind: 'scaleBody',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        factor: String(p.factor),
        anchorMode,
        anchorX: formatEditableMm(pt[0], unit),
        anchorY: formatEditableMm(pt[1], unit),
        anchorZ: formatEditableMm(pt[2], unit),
      };
    }

    case 'moveCopyBody': {
      const p = feature.params;
      let tr: Vec3 = [0, 0, 0];
      let rotDeg: Vec3 = [0, 0, 0];
      if (p.transform.kind === 'translation') {
        tr = p.transform.offsetMm;
      } else if (p.transform.kind === 'euler') {
        tr = p.transform.translationMm ?? [0, 0, 0];
        const r = p.transform.rotationRad ?? [0, 0, 0];
        rotDeg = [
          Number(((r[0] * 180) / Math.PI).toFixed(2)),
          Number(((r[1] * 180) / Math.PI).toFixed(2)),
          Number(((r[2] * 180) / Math.PI).toFixed(2)),
        ];
      }
      return {
        kind: 'moveCopyBody',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        dx: formatEditableMm(tr[0], unit),
        dy: formatEditableMm(tr[1], unit),
        dz: formatEditableMm(tr[2], unit),
        rxDeg: String(rotDeg[0]),
        ryDeg: String(rotDeg[1]),
        rzDeg: String(rotDeg[2]),
        copy: p.copy,
      };
    }

    case 'mold_compensation': {
      const p = feature.params;
      return {
        kind: 'mold_compensation',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        materialId: p.materialId,
        role: p.role,
        enabled: p.enabled,
        scaleMode: p.scaleMode,
        scaleX: String(p.resolvedScale[0]),
        scaleY: String(p.resolvedScale[1]),
        scaleZ: String(p.resolvedScale[2]),
        anchor: p.anchor,
        keepNominalBody: p.keepNominalBody,
      };
    }

    case 'directEdit': {
      const p = feature.params;
      const base: DirectEditDraft = {
        kind: 'directEdit',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        operation: p.operation,
        faces: [...p.faces],
        distance: formatLosslessDisplayMm(5, unit),
        joinType: 'intersection',
        dx: '0',
        dy: '0',
        dz: formatLosslessDisplayMm(5, unit),
        axisOriginX: '0',
        axisOriginY: '0',
        axisOriginZ: '0',
        axisDirX: '1',
        axisDirY: '0',
        axisDirZ: '0',
        angleDeg: '10',
      };
      if (p.operation === 'offsetFace') {
        return {
          ...base,
          distance: formatLosslessDisplayMm(p.distanceMm, unit),
          joinType: p.joinType ?? 'intersection',
        };
      }
      if (p.operation === 'moveFaceTranslate') {
        return {
          ...base,
          dx: formatLosslessDisplayMm(p.deltaMm[0], unit),
          dy: formatLosslessDisplayMm(p.deltaMm[1], unit),
          dz: formatLosslessDisplayMm(p.deltaMm[2], unit),
          joinType: p.joinType ?? 'intersection',
        };
      }
      if (p.operation === 'moveFaceRotate') {
        const deg = Number(((p.angleRad * 180) / Math.PI).toPrecision(12));
        return {
          ...base,
          axisOriginX: formatLosslessDisplayMm(p.axisOriginMm[0], unit),
          axisOriginY: formatLosslessDisplayMm(p.axisOriginMm[1], unit),
          axisOriginZ: formatLosslessDisplayMm(p.axisOriginMm[2], unit),
          axisDirX: String(p.axisDirection[0]),
          axisDirY: String(p.axisDirection[1]),
          axisDirZ: String(p.axisDirection[2]),
          angleDeg: String(Object.is(deg, -0) ? 0 : deg),
        };
      }
      return base;
    }
  }
}

function parsePlaneRefChoice(
  choice: Exclude<PlaneRefChoice, 'planarFace'>,
): SketchPlaneRef {
  if (choice.startsWith('origin:')) {
    return { kind: 'origin', plane: choice.slice('origin:'.length) as OriginPlaneId };
  }
  return { kind: 'datumPlane', datumFeatureId: choice.slice('datumPlane:'.length) };
}

export function validateM34cDraft(
  draft: M34cDraft,
  unit: DisplayUnit = 'mm',
): DraftValidationResult {
  const name = draft.name.trim();
  if (name.length === 0) {
    return { ok: false, error: 'Feature name is required.' };
  }
  if (draft.targetFeatureId.trim().length === 0) {
    return { ok: false, error: 'Select a target solid body.' };
  }

  switch (draft.kind) {
    case 'hole': {
      const origRes = parseDisplayVec3Mm(draft.originX, draft.originY, draft.originZ, unit, 'Origin');
      if (!origRes.ok) return origRes;

      const axisRes = resolveAxisPresetVector(
        draft.axisPreset,
        draft.axisX,
        draft.axisY,
        draft.axisZ,
        'Drill axis',
      );
      if (!axisRes.ok) return axisRes;

      const diaRes = parseDisplayLengthToMm(draft.diameter, unit, 'Diameter', true);
      if (!diaRes.ok) return diaRes;

      let depthMm: number | undefined;
      if (!draft.through) {
        const depRes = parseDisplayLengthToMm(draft.depth, unit, 'Depth', true);
        if (!depRes.ok) return depRes;
        depthMm = depRes.mm;
      }

      const preset = draft.threadEnabled ? lookupUiIsoThreadPreset(draft.threadDesignation) : null;
      const effectiveBoreDia = preset !== null ? preset.tapDrillDiameterMm : diaRes.mm;

      let counterbore: HoleFeatureParams['counterbore'];
      if (draft.holeKind === 'counterbore') {
        const cbDia = parseDisplayLengthToMm(draft.cboreDiameter, unit, 'Counterbore diameter', true);
        if (!cbDia.ok) return cbDia;
        const cbDep = parseDisplayLengthToMm(draft.cboreDepth, unit, 'Counterbore depth', true);
        if (!cbDep.ok) return cbDep;
        if (cbDia.mm <= effectiveBoreDia) {
          return {
            ok: false,
            error: `Counterbore diameter (${cbDia.mm.toFixed(2)} mm) must exceed bore diameter (${effectiveBoreDia.toFixed(2)} mm).`,
          };
        }
        if (depthMm !== undefined && cbDep.mm >= depthMm) {
          return {
            ok: false,
            error: `Counterbore depth (${cbDep.mm.toFixed(2)} mm) must be less than hole depth (${depthMm.toFixed(2)} mm).`,
          };
        }
        counterbore = { diameterMm: cbDia.mm, depthMm: cbDep.mm };
      }

      let countersink: HoleFeatureParams['countersink'];
      if (draft.holeKind === 'countersink') {
        const csDia = parseDisplayLengthToMm(draft.csinkDiameter, unit, 'Countersink diameter', true);
        if (!csDia.ok) return csDia;
        const csAng = parseFiniteNumber(draft.csinkAngleDeg, 'Countersink angle');
        if (!csAng.ok) return csAng;
        if (csAng.value <= 1 || csAng.value >= 179) {
          return { ok: false, error: 'Countersink angle must be strictly between 1° and 179°.' };
        }
        if (csDia.mm <= effectiveBoreDia) {
          return {
            ok: false,
            error: `Countersink diameter (${csDia.mm.toFixed(2)} mm) must exceed bore diameter (${effectiveBoreDia.toFixed(2)} mm).`,
          };
        }
        countersink = { diameterMm: csDia.mm, angleRad: (csAng.value * Math.PI) / 180 };
      }

      const notes = draft.notes.trim();
      const params: HoleFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        placement: {
          kind: 'explicit3D',
          origin: origRes.vec,
          axis: axisRes.vec,
        },
        holeKind: draft.holeKind,
        diameter: effectiveBoreDia,
        ...(depthMm !== undefined ? { depth: depthMm } : {}),
        through: draft.through,
        ...(counterbore !== undefined ? { counterbore } : {}),
        ...(countersink !== undefined ? { countersink } : {}),
        ...(draft.threadEnabled
          ? {
              threadSpec: {
                mode: draft.threadMode,
                designation: draft.threadDesignation,
              },
            }
          : {}),
        ...(notes.length > 0 ? { notes } : {}),
      };
      return {
        ok: true,
        input: { kind: 'hole', name, params },
        patch: { kind: 'hole', name, params },
        preview: null,
      };
    }

    case 'draft': {
      if (draft.faces.length === 0) {
        return { ok: false, error: 'Pick at least one side face to draft in the 3D viewport.' };
      }
      const angRes = parseFiniteNumber(draft.angleDeg, 'Draft angle');
      if (!angRes.ok) return angRes;
      if (Math.abs(angRes.value) < 0.01 || Math.abs(angRes.value) >= 45) {
        return {
          ok: false,
          error: 'Draft angle must be non-zero and strictly within (-45°, +45°).',
        };
      }
      const pullRes = resolveAxisPresetVector(
        draft.pullPreset,
        draft.pullX,
        draft.pullY,
        draft.pullZ,
        'Pull direction',
      );
      if (!pullRes.ok) return pullRes;

      let neutralPlane: DraftNeutralPlaneRef;
      if (draft.neutralPlaneChoice === 'explicit') {
        const nz = parseDisplayLengthToMm(draft.neutralOriginZ, unit, 'Neutral plane Z', false);
        if (!nz.ok) return nz;
        neutralPlane = {
          kind: 'explicit',
          origin: [0, 0, nz.mm],
          normal: pullRes.vec,
        };
      } else {
        neutralPlane = parsePlaneRefChoice(draft.neutralPlaneChoice);
      }

      const params: DraftFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        faces: draft.faces,
        angleRad: (angRes.value * Math.PI) / 180,
        pullDirection: pullRes.vec,
        neutralPlane,
      };
      return {
        ok: true,
        input: { kind: 'draft', name, params },
        patch: { kind: 'draft', name, params },
        preview: null,
      };
    }

    case 'rib': {
      if (draft.sketchFeatureId.trim().length === 0) {
        return { ok: false, error: 'Select an open 2D sketch profile for the rib.' };
      }
      const thickRes = parseDisplayLengthToMm(draft.thickness, unit, 'Rib thickness', true);
      if (!thickRes.ok) return thickRes;
      let depthMm: number | undefined;
      if (draft.depth.trim().length > 0) {
        const depRes = parseDisplayLengthToMm(draft.depth, unit, 'Rib depth', true);
        if (!depRes.ok) return depRes;
        depthMm = depRes.mm;
      }
      const params: RibFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        sketchFeatureId: draft.sketchFeatureId,
        thickness: thickRes.mm,
        ...(depthMm !== undefined ? { depth: depthMm } : {}),
        directionMode: draft.directionMode,
        sideMode: draft.sideMode,
        flipDirection: draft.flipDirection,
      };
      return {
        ok: true,
        input: { kind: 'rib', name, params },
        patch: { kind: 'rib', name, params },
        preview: null,
      };
    }

    case 'splitBody': {
      let tool: SplitBodyDocToolSpec;
      if (draft.planeChoice === 'explicit') {
        const origRes = parseDisplayVec3Mm(
          draft.explicitOriginX,
          draft.explicitOriginY,
          draft.explicitOriginZ,
          unit,
          'Split origin',
        );
        if (!origRes.ok) return origRes;
        const normRes = parseVec3Numbers(
          draft.explicitNormalX,
          draft.explicitNormalY,
          draft.explicitNormalZ,
          'Split normal',
          { requireNonZero: true, zeroError: 'Split plane normal must be non-zero.' },
        );
        if (!normRes.ok) return normRes;
        tool = { kind: 'plane', origin: origRes.vec, normal: normRes.vec };
      } else {
        tool = {
          kind: 'planeRef',
          plane: parsePlaneRefChoice(draft.planeChoice),
        };
      }
      const params: SplitBodyFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        tool,
        keepSides: draft.keepSides,
      };
      return {
        ok: true,
        input: { kind: 'splitBody', name, params },
        patch: { kind: 'splitBody', name, params },
        preview: null,
      };
    }

    case 'scaleBody': {
      const fRes = parseFiniteNumber(draft.factor, 'Scale factor');
      if (!fRes.ok) return fRes;
      if (fRes.value <= 0) {
        return { ok: false, error: 'Scale factor must be a positive finite number (> 0).' };
      }
      let anchor: ScaleBodyFeatureParams['anchor'] = 'centroid';
      if (draft.anchorMode === 'origin') {
        anchor = 'origin';
      } else if (draft.anchorMode === 'custom') {
        const aRes = parseDisplayVec3Mm(draft.anchorX, draft.anchorY, draft.anchorZ, unit, 'Anchor');
        if (!aRes.ok) return aRes;
        anchor = aRes.vec;
      }
      const params: ScaleBodyFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        factor: fRes.value,
        anchor,
      };
      return {
        ok: true,
        input: { kind: 'scaleBody', name, params },
        patch: { kind: 'scaleBody', name, params },
        preview: null,
      };
    }

    case 'moveCopyBody': {
      const trRes = parseDisplayVec3Mm(draft.dx, draft.dy, draft.dz, unit, 'Translate');
      if (!trRes.ok) return trRes;
      const rotRes = parseVec3Numbers(draft.rxDeg, draft.ryDeg, draft.rzDeg, 'Rotate');
      if (!rotRes.ok) return rotRes;
      const [rx, ry, rz] = rotRes.vec;

      const hasRotation = Math.abs(rx) > 1e-9 || Math.abs(ry) > 1e-9 || Math.abs(rz) > 1e-9;
      const params: MoveCopyBodyFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        transform: hasRotation
          ? {
              kind: 'euler',
              translationMm: trRes.vec,
              rotationRad: [(rx * Math.PI) / 180, (ry * Math.PI) / 180, (rz * Math.PI) / 180],
            }
          : {
              kind: 'translation',
              offsetMm: trRes.vec,
            },
        copy: draft.copy,
      };
      return {
        ok: true,
        input: { kind: 'moveCopyBody', name, params },
        patch: { kind: 'moveCopyBody', name, params },
        preview: null,
      };
    }

    case 'mold_compensation': {
      const sxRes = parseFiniteNumber(draft.scaleX, 'Scale X');
      if (!sxRes.ok) return sxRes;
      let sx = sxRes.value;
      let sy = sx;
      let sz = sx;
      if (draft.scaleMode === 'auto-material') {
        const match = UI_MOLD_COMP_QUICK_PRESETS.find((p) => p.id === draft.materialId);
        if (match !== undefined) {
          [sx, sy, sz] = match.scale;
        }
      } else if (draft.scaleMode === 'custom-anisotropic') {
        const syRes = parseFiniteNumber(draft.scaleY, 'Scale Y');
        if (!syRes.ok) return syRes;
        const szRes = parseFiniteNumber(draft.scaleZ, 'Scale Z');
        if (!szRes.ok) return szRes;
        sy = syRes.value;
        sz = szRes.value;
      }
      for (const s of [sx, sy, sz]) {
        if (!Number.isFinite(s) || s < 0.5 || s > 2.0) {
          return {
            ok: false,
            error: 'Mold compensation scale factors must be finite numbers within [0.50, 2.00].',
          };
        }
      }
      const params: MoldCompensationFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        materialId: draft.materialId,
        role: draft.role,
        enabled: draft.enabled,
        scaleMode: draft.scaleMode,
        resolvedScale: [sx, sy, sz],
        ...(draft.scaleMode !== 'auto-material' ? { customScale: [sx, sy, sz] as const } : {}),
        anchor: draft.anchor,
        keepNominalBody: draft.keepNominalBody,
      };
      return {
        ok: true,
        input: { kind: 'mold_compensation', name, params },
        patch: { kind: 'mold_compensation', name, params },
        preview: null,
      };
    }

    case 'directEdit': {
      if (draft.faces.length === 0) {
        return { ok: false, error: 'Pick at least one face on the target solid in the 3D viewport.' };
      }
      let params: DirectFaceEditFeatureParams;
      switch (draft.operation) {
        case 'offsetFace': {
          const distRes = parseDisplayLengthToMm(draft.distance, unit, 'Offset distance', false);
          if (!distRes.ok) return distRes;
          if (Math.abs(distRes.mm) <= 1e-6) {
            return { ok: false, error: 'Offset distance must be non-zero (|d| > 1e-6 mm).' };
          }
          params = {
            operation: 'offsetFace',
            targetFeatureId: draft.targetFeatureId,
            faces: draft.faces,
            distanceMm: distRes.mm,
            joinType: draft.joinType,
          };
          break;
        }
        case 'moveFaceTranslate': {
          const vecRes = parseDisplayVec3Mm(draft.dx, draft.dy, draft.dz, unit, 'Translation');
          if (!vecRes.ok) return vecRes;
          if (Math.hypot(vecRes.vec[0], vecRes.vec[1], vecRes.vec[2]) <= 1e-6) {
            return { ok: false, error: 'Translation vector must be non-zero (||delta|| > 1e-6 mm).' };
          }
          params = {
            operation: 'moveFaceTranslate',
            targetFeatureId: draft.targetFeatureId,
            faces: draft.faces,
            deltaMm: vecRes.vec,
            joinType: draft.joinType,
          };
          break;
        }
        case 'moveFaceRotate': {
          const origRes = parseDisplayVec3Mm(
            draft.axisOriginX,
            draft.axisOriginY,
            draft.axisOriginZ,
            unit,
            'Pivot',
          );
          if (!origRes.ok) return origRes;
          const axisRes = parseVec3Numbers(
            draft.axisDirX,
            draft.axisDirY,
            draft.axisDirZ,
            'Rotation axis',
            { requireNonZero: true, zeroError: 'Rotation axis direction must be non-zero.' },
          );
          if (!axisRes.ok) return axisRes;
          const angRes = parseFiniteNumber(draft.angleDeg, 'Rotation angle');
          if (!angRes.ok) return angRes;
          if (Math.abs(angRes.value) <= 1e-6 || Math.abs(angRes.value) >= 85) {
            return {
              ok: false,
              error: 'Rotation angle must be non-zero and strictly within (-85°, +85°).',
            };
          }
          params = {
            operation: 'moveFaceRotate',
            targetFeatureId: draft.targetFeatureId,
            faces: draft.faces,
            axisOriginMm: origRes.vec,
            axisDirection: axisRes.vec,
            angleRad: (angRes.value * Math.PI) / 180,
          };
          break;
        }
        case 'deleteFace': {
          params = {
            operation: 'deleteFace',
            targetFeatureId: draft.targetFeatureId,
            faces: draft.faces,
            heal: true,
          };
          break;
        }
      }
      return {
        ok: true,
        input: { kind: 'directEdit', name, params },
        patch: { kind: 'directEdit', name, params },
        preview: null,
      };
    }
  }
}
