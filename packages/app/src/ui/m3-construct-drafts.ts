import type {
  BooleanOperationKind,
  CircularPatternFeatureParams,
  CircularPatternSpacing,
  DatumAxisDefinition,
  DatumAxisFeatureParams,
  DatumPlaneDefinition,
  DatumPlaneFeatureParams,
  DisplayUnit,
  DocumentEvaluation,
  EvaluatedFeature,
  FeatureId,
  LinearPatternFeatureParams,
  LoftFeatureParams,
  LoftSectionRef,
  MirrorFeatureParams,
  OriginPlaneId,
  PatternAxisRef,
  PatternMode,
  SketchPlaneRef,
  SketchProfileId,
  SweepFeatureParams,
  SweepGuideContactKind,
  SweepLawSpec,
  SweepModeKind,
  SweepSpineRef,
  SweepTransitionKind,
  TopoEdgeSelector,
  TopoFaceSelector,
  Vec3,
} from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import { listActiveSolidFeatures } from './m3-dressing-drafts.js';
import type { DraftValidationResult, EvaluatedSketchFeature } from './state.js';

export type EvaluatedDatumPlaneFeature = Extract<
  EvaluatedFeature,
  { readonly kind: 'datumPlane' }
>;

export type EvaluatedDatumAxisFeature = Extract<
  EvaluatedFeature,
  { readonly kind: 'datumAxis' }
>;

export type PlaneRefChoice =
  | 'origin:XY'
  | 'origin:XZ'
  | 'origin:YZ'
  | `datumPlane:${FeatureId}`
  | 'planarFace';

export type AxisDirPreset = 'X' | 'Y' | 'Z' | 'custom';

export type CircularAxisChoice =
  | `datumAxis:${FeatureId}`
  | 'explicit:Z'
  | 'explicit:X'
  | 'explicit:Y'
  | 'explicit:custom';

export type DatumPlaneDraftMode = DatumPlaneDefinition['kind'];
export type DatumAxisDraftMode = DatumAxisDefinition['kind'];
export type SweepLawDraftKind = 'none' | 'constant' | 'linear' | 'sCurve';

export interface DatumPlaneDraft {
  readonly kind: 'datumPlane';
  readonly name: string;
  readonly mode: DatumPlaneDraftMode;
  readonly basePlaneChoice: PlaneRefChoice;
  readonly baseFaceSourceFeatureId: FeatureId;
  readonly baseFace: TopoFaceSelector | null;
  readonly offset: string;
  readonly flipNormal: boolean;
  readonly p1x: string;
  readonly p1y: string;
  readonly p1z: string;
  readonly p2x: string;
  readonly p2y: string;
  readonly p2z: string;
  readonly p3x: string;
  readonly p3y: string;
  readonly p3z: string;
  readonly planeAChoice: PlaneRefChoice;
  readonly planeAFaceSourceFeatureId: FeatureId;
  readonly planeAFace: TopoFaceSelector | null;
  readonly planeBChoice: PlaneRefChoice;
  readonly planeBFaceSourceFeatureId: FeatureId;
  readonly planeBFace: TopoFaceSelector | null;
  readonly edgeSourceFeatureId: FeatureId;
  readonly edge: TopoEdgeSelector | null;
  readonly normalizedParam: string;
  readonly pickingFaceSlot: 'none' | 'base' | 'planeA' | 'planeB';
}

export interface DatumAxisDraft {
  readonly kind: 'datumAxis';
  readonly name: string;
  readonly mode: DatumAxisDraftMode;
  readonly startX: string;
  readonly startY: string;
  readonly startZ: string;
  readonly endX: string;
  readonly endY: string;
  readonly endZ: string;
  readonly faceSourceFeatureId: FeatureId;
  readonly face: TopoFaceSelector | null;
  readonly planeAChoice: PlaneRefChoice;
  readonly planeAFaceSourceFeatureId: FeatureId;
  readonly planeAFace: TopoFaceSelector | null;
  readonly planeBChoice: PlaneRefChoice;
  readonly planeBFaceSourceFeatureId: FeatureId;
  readonly planeBFace: TopoFaceSelector | null;
  readonly pickingFaceSlot: 'none' | 'cylinder' | 'planeA' | 'planeB';
}

export interface MirrorDraft {
  readonly kind: 'mirror';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly planeChoice: PlaneRefChoice;
  readonly planeFaceSourceFeatureId: FeatureId;
  readonly planeFace: TopoFaceSelector | null;
  readonly keepOriginal: boolean;
  readonly operation: 'new' | 'join';
}

export interface LinearPatternDraft {
  readonly kind: 'linearPattern';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly dir1Preset: AxisDirPreset;
  readonly dir1X: string;
  readonly dir1Y: string;
  readonly dir1Z: string;
  readonly spacing1: string;
  readonly count1: string;
  readonly enableDir2: boolean;
  readonly dir2Preset: AxisDirPreset;
  readonly dir2X: string;
  readonly dir2Y: string;
  readonly dir2Z: string;
  readonly spacing2: string;
  readonly count2: string;
  readonly mode: PatternMode;
  readonly includeSeed: boolean;
}

export interface CircularPatternDraft {
  readonly kind: 'circularPattern';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly axisChoice: CircularAxisChoice;
  readonly originX: string;
  readonly originY: string;
  readonly originZ: string;
  readonly dirX: string;
  readonly dirY: string;
  readonly dirZ: string;
  readonly count: string;
  readonly spacingKind: CircularPatternSpacing['kind'];
  readonly angleDeg: string;
  readonly mode: PatternMode;
  readonly includeSeed: boolean;
}

export interface LoftSectionDraft {
  readonly sketchFeatureId: FeatureId;
  readonly profileId: SketchProfileId | '';
}

export interface LoftDraft {
  readonly kind: 'loft';
  readonly name: string;
  readonly sections: readonly LoftSectionDraft[];
  readonly ruled: boolean;
  readonly isSolid: boolean;
  readonly operation: BooleanOperationKind;
  readonly targetFeatureIds: readonly FeatureId[];
}

export interface SweepDraft {
  readonly kind: 'sweep';
  readonly name: string;
  readonly profileSketchFeatureId: FeatureId;
  readonly profileId: SketchProfileId | '';
  readonly spineKind: SweepSpineRef['kind'];
  readonly spineSketchFeatureId: FeatureId;
  readonly spineSourceFeatureId: FeatureId;
  readonly spineEdges: readonly TopoEdgeSelector[];
  readonly mode: SweepModeKind;
  readonly upX: string;
  readonly upY: string;
  readonly upZ: string;
  readonly auxSpineSketchFeatureId?: FeatureId | undefined;
  readonly guideContact?: SweepGuideContactKind | undefined;
  readonly curvilinearEquivalence?: boolean | undefined;
  readonly twistAngleDeg?: string | undefined;
  readonly transitionMode: SweepTransitionKind;
  readonly lawKind: SweepLawDraftKind;
  readonly lawStartFactor: string;
  readonly lawEndFactor: string;
  readonly operation: BooleanOperationKind;
  readonly targetFeatureIds: readonly FeatureId[];
}

export type ConstructDraft =
  | DatumPlaneDraft
  | DatumAxisDraft
  | MirrorDraft
  | LinearPatternDraft
  | CircularPatternDraft
  | LoftDraft
  | SweepDraft;

export type ConstructFeatureKind = ConstructDraft['kind'];

function isActive(feature: EvaluatedFeature): boolean {
  return !feature.suppressed && !feature.suppressedByDependency && !feature.rolledBack;
}

function isSolidKind(kind: EvaluatedFeature['kind']): boolean {
  return kind !== 'sketch' && kind !== 'datumPlane' && kind !== 'datumAxis';
}

function collectUpstreamSolids(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedFeature[] {
  if (evaluation === null) {
    return [];
  }
  const result: EvaluatedFeature[] = [];
  for (const f of evaluation.features) {
    if (beforeFeatureId !== null && f.id === beforeFeatureId) {
      break;
    }
    if (isSolidKind(f.kind) && isActive(f)) {
      result.push(f);
    }
  }
  return result;
}

function collectActiveSketches(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedSketchFeature[] {
  if (evaluation === null) {
    return [];
  }
  const result: EvaluatedSketchFeature[] = [];
  for (const f of evaluation.features) {
    if (beforeFeatureId !== null && f.id === beforeFeatureId) {
      break;
    }
    if (f.kind === 'sketch' && isActive(f) && f.frame !== null && f.solveResult !== null) {
      result.push(f);
    }
  }
  return result;
}

/** Lists active upstream DatumPlane features (excluding suppressed/dependency-suppressed/rolledBack). */
export function listActiveDatumPlanes(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedDatumPlaneFeature[] {
  if (evaluation === null) {
    return [];
  }
  const result: EvaluatedDatumPlaneFeature[] = [];
  for (const f of evaluation.features) {
    if (beforeFeatureId !== null && f.id === beforeFeatureId) {
      break;
    }
    if (f.kind === 'datumPlane' && isActive(f) && f.frame !== null) {
      result.push(f);
    }
  }
  return result;
}

/** Lists active upstream DatumAxis features (excluding suppressed/dependency-suppressed/rolledBack). */
export function listActiveDatumAxes(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedDatumAxisFeature[] {
  if (evaluation === null) {
    return [];
  }
  const result: EvaluatedDatumAxisFeature[] = [];
  for (const f of evaluation.features) {
    if (beforeFeatureId !== null && f.id === beforeFeatureId) {
      break;
    }
    if (f.kind === 'datumAxis' && isActive(f) && f.axis !== null) {
      result.push(f);
    }
  }
  return result;
}

/** Builds select dropdown choices for any `PlaneRefChoice` slot (origin planes + active datum planes + planar face). */
export function listPlaneRefChoices(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly { readonly value: PlaneRefChoice; readonly label: string }[] {
  const choices: { readonly value: PlaneRefChoice; readonly label: string }[] = [
    { value: 'origin:XY', label: 'Top Plane (XY)' },
    { value: 'origin:XZ', label: 'Front Plane (XZ)' },
    { value: 'origin:YZ', label: 'Right Plane (YZ)' },
  ];
  for (const plane of listActiveDatumPlanes(evaluation, beforeFeatureId)) {
    choices.push({ value: `datumPlane:${plane.id}`, label: `Datum (${plane.name})` });
  }
  choices.push({ value: 'planarFace', label: 'Planar Face (3D Pick)' });
  return choices;
}

function formatEditableLength(mm: number, unit: DisplayUnit): string {
  const decimals = unit === 'um' ? 1 : 3;
  return String(Number(fromCanonicalMm(mm, unit).toFixed(decimals)));
}

function formatNum(value: number, decimals = 4): string {
  return String(Number(value.toFixed(decimals)));
}

function parseFinite(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return `${label} is required`;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return `${label} must be a finite number`;
  }
  return value;
}

function parsePositive(label: string, raw: string): number | string {
  const value = parseFinite(label, raw);
  if (typeof value === 'string') {
    return value;
  }
  if (value <= 0) {
    return `${label} must be a positive number`;
  }
  return value;
}

function parseIntegerInRange(
  label: string,
  raw: string,
  min: number,
  max: number,
): number | string {
  const value = parseFinite(label, raw);
  if (typeof value === 'string') {
    return value;
  }
  if (!Number.isInteger(value) || value < min || value > max) {
    return `${label} must be an integer between ${String(min)} and ${String(max)}`;
  }
  return value;
}

function parsePointMm(
  label: string,
  xRaw: string,
  yRaw: string,
  zRaw: string,
  unit: DisplayUnit,
): Vec3 | string {
  const x = parseFinite(`${label} X`, xRaw);
  if (typeof x === 'string') return x;
  const y = parseFinite(`${label} Y`, yRaw);
  if (typeof y === 'string') return y;
  const z = parseFinite(`${label} Z`, zRaw);
  if (typeof z === 'string') return z;
  return [toCanonicalMm(x, unit), toCanonicalMm(y, unit), toCanonicalMm(z, unit)];
}

function parseDirectionVec3(
  label: string,
  xRaw: string,
  yRaw: string,
  zRaw: string,
): Vec3 | string {
  const x = parseFinite(`${label} X`, xRaw);
  if (typeof x === 'string') return x;
  const y = parseFinite(`${label} Y`, yRaw);
  if (typeof y === 'string') return y;
  const z = parseFinite(`${label} Z`, zRaw);
  if (typeof z === 'string') return z;
  if (Math.hypot(x, y, z) <= 1e-12) {
    return `${label} vector must have non-zero length`;
  }
  return [x, y, z];
}

function dirPresetToVec3(
  label: string,
  preset: AxisDirPreset,
  xRaw: string,
  yRaw: string,
  zRaw: string,
): Vec3 | string {
  switch (preset) {
    case 'X':
      return [1, 0, 0];
    case 'Y':
      return [0, 1, 0];
    case 'Z':
      return [0, 0, 1];
    case 'custom':
      return parseDirectionVec3(label, xRaw, yRaw, zRaw);
  }
}

function detectDirPreset(v: Vec3): AxisDirPreset {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-12) {
    return 'custom';
  }
  const nx = v[0] / len;
  const ny = v[1] / len;
  const nz = v[2] / len;
  if (Math.abs(nx - 1) < 1e-9 && Math.abs(ny) < 1e-9 && Math.abs(nz) < 1e-9) return 'X';
  if (Math.abs(nx) < 1e-9 && Math.abs(ny - 1) < 1e-9 && Math.abs(nz) < 1e-9) return 'Y';
  if (Math.abs(nx) < 1e-9 && Math.abs(ny) < 1e-9 && Math.abs(nz - 1) < 1e-9) return 'Z';
  return 'custom';
}

function planeRefToChoice(ref: SketchPlaneRef): {
  readonly choice: PlaneRefChoice;
  readonly sourceFeatureId: FeatureId;
  readonly face: TopoFaceSelector | null;
} {
  if (ref.kind === 'origin') {
    return { choice: `origin:${ref.plane}`, sourceFeatureId: '', face: null };
  }
  if (ref.kind === 'datumPlane') {
    return { choice: `datumPlane:${ref.datumFeatureId}`, sourceFeatureId: '', face: null };
  }
  return {
    choice: 'planarFace',
    sourceFeatureId: ref.sourceFeatureId,
    face: ref.face,
  };
}

function resolvePlaneRefChoice(
  label: string,
  choice: PlaneRefChoice,
  sourceFeatureId: FeatureId,
  face: TopoFaceSelector | null,
  activeDatumPlanes: readonly EvaluatedDatumPlaneFeature[],
  upstreamSolids: readonly EvaluatedFeature[],
): SketchPlaneRef | string {
  if (choice === 'origin:XY' || choice === 'origin:XZ' || choice === 'origin:YZ') {
    return { kind: 'origin', plane: choice.slice('origin:'.length) as OriginPlaneId };
  }
  if (choice.startsWith('datumPlane:')) {
    const datumFeatureId = choice.slice('datumPlane:'.length);
    if (!activeDatumPlanes.some((p) => p.id === datumFeatureId)) {
      return `${label}: selected Datum Plane is inactive or unavailable`;
    }
    return { kind: 'datumPlane', datumFeatureId };
  }
  if (sourceFeatureId.length === 0 || !upstreamSolids.some((s) => s.id === sourceFeatureId)) {
    return `${label}: select an active target solid for planar face picking`;
  }
  if (face === null) {
    return `${label}: pick a planar face on the solid in the 3D viewport`;
  }
  return { kind: 'planarFace', sourceFeatureId, face };
}

function pickDefaultSolidTargetId(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): FeatureId {
  const activeSolids = listActiveSolidFeatures(evaluation, null);
  if (selectedFeatureId !== null && activeSolids.some((s) => s.id === selectedFeatureId)) {
    return selectedFeatureId;
  }
  const latest = activeSolids[activeSolids.length - 1];
  return latest?.id ?? '';
}

export function computeDefaultDatumPlaneDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): DatumPlaneDraft {
  const nextIndex = evaluation?.state.nextKindSequence.datumPlane ?? 1;
  const defaultSolid = pickDefaultSolidTargetId(evaluation, selectedFeatureId);
  const activePlanes = listActiveDatumPlanes(evaluation, null);
  const selectedPlane =
    selectedFeatureId !== null
      ? activePlanes.find((p) => p.id === selectedFeatureId)
      : undefined;
  const basePlaneChoice: PlaneRefChoice =
    selectedPlane !== undefined ? `datumPlane:${selectedPlane.id}` : 'origin:XY';
  const planeBChoice: PlaneRefChoice =
    activePlanes.length > 0 ? `datumPlane:${activePlanes[activePlanes.length - 1]!.id}` : 'origin:XZ';

  return {
    kind: 'datumPlane',
    name: `Datum Plane ${String(nextIndex)}`,
    mode: 'offsetFromPlane',
    basePlaneChoice,
    baseFaceSourceFeatureId: defaultSolid,
    baseFace: null,
    offset: formatEditableLength(25, displayUnit),
    flipNormal: false,
    p1x: formatEditableLength(0, displayUnit),
    p1y: formatEditableLength(0, displayUnit),
    p1z: formatEditableLength(0, displayUnit),
    p2x: formatEditableLength(20, displayUnit),
    p2y: formatEditableLength(0, displayUnit),
    p2z: formatEditableLength(0, displayUnit),
    p3x: formatEditableLength(0, displayUnit),
    p3y: formatEditableLength(20, displayUnit),
    p3z: formatEditableLength(0, displayUnit),
    planeAChoice: 'origin:XY',
    planeAFaceSourceFeatureId: defaultSolid,
    planeAFace: null,
    planeBChoice,
    planeBFaceSourceFeatureId: defaultSolid,
    planeBFace: null,
    edgeSourceFeatureId: defaultSolid,
    edge: null,
    normalizedParam: '0.5',
    pickingFaceSlot: 'none',
  };
}

export function computeDefaultDatumAxisDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): DatumAxisDraft {
  const nextIndex = evaluation?.state.nextKindSequence.datumAxis ?? 1;
  const defaultSolid = pickDefaultSolidTargetId(evaluation, selectedFeatureId);
  return {
    kind: 'datumAxis',
    name: `Datum Axis ${String(nextIndex)}`,
    mode: 'twoPoints',
    startX: formatEditableLength(0, displayUnit),
    startY: formatEditableLength(0, displayUnit),
    startZ: formatEditableLength(0, displayUnit),
    endX: formatEditableLength(0, displayUnit),
    endY: formatEditableLength(0, displayUnit),
    endZ: formatEditableLength(50, displayUnit),
    faceSourceFeatureId: defaultSolid,
    face: null,
    planeAChoice: 'origin:XY',
    planeAFaceSourceFeatureId: defaultSolid,
    planeAFace: null,
    planeBChoice: 'origin:XZ',
    planeBFaceSourceFeatureId: defaultSolid,
    planeBFace: null,
    pickingFaceSlot: 'none',
  };
}

export function computeDefaultMirrorDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): MirrorDraft {
  const nextIndex = evaluation?.state.nextKindSequence.mirror ?? 1;
  const defaultSolid = pickDefaultSolidTargetId(evaluation, selectedFeatureId);
  return {
    kind: 'mirror',
    name: `Mirror ${String(nextIndex)}`,
    targetFeatureId: defaultSolid,
    planeChoice: 'origin:YZ',
    planeFaceSourceFeatureId: defaultSolid,
    planeFace: null,
    keepOriginal: true,
    operation: 'new',
  };
}

export function computeDefaultLinearPatternDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): LinearPatternDraft {
  const nextIndex = evaluation?.state.nextKindSequence.linearPattern ?? 1;
  return {
    kind: 'linearPattern',
    name: `Linear Pattern ${String(nextIndex)}`,
    targetFeatureId: pickDefaultSolidTargetId(evaluation, selectedFeatureId),
    dir1Preset: 'X',
    dir1X: '1',
    dir1Y: '0',
    dir1Z: '0',
    spacing1: formatEditableLength(30, displayUnit),
    count1: '3',
    enableDir2: false,
    dir2Preset: 'Y',
    dir2X: '0',
    dir2Y: '1',
    dir2Z: '0',
    spacing2: formatEditableLength(30, displayUnit),
    count2: '2',
    mode: 'bodies',
    includeSeed: true,
  };
}

export function computeDefaultCircularPatternDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): CircularPatternDraft {
  const nextIndex = evaluation?.state.nextKindSequence.circularPattern ?? 1;
  const activeAxes = listActiveDatumAxes(evaluation, null);
  const latestAxis = activeAxes[activeAxes.length - 1];
  const axisChoice: CircularAxisChoice =
    latestAxis !== undefined ? `datumAxis:${latestAxis.id}` : 'explicit:Z';

  return {
    kind: 'circularPattern',
    name: `Circular Pattern ${String(nextIndex)}`,
    targetFeatureId: pickDefaultSolidTargetId(evaluation, selectedFeatureId),
    axisChoice,
    originX: formatEditableLength(0, displayUnit),
    originY: formatEditableLength(0, displayUnit),
    originZ: formatEditableLength(0, displayUnit),
    dirX: '0',
    dirY: '0',
    dirZ: '1',
    count: '4',
    spacingKind: 'equalFullCircle',
    angleDeg: '90',
    mode: 'bodies',
    includeSeed: true,
  };
}

export function computeDefaultLoftDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): LoftDraft {
  const nextIndex = evaluation?.state.nextKindSequence.loft ?? 1;
  const sketches = collectActiveSketches(evaluation, null);
  const withProfiles = sketches.filter((s) => s.profiles.length > 0);
  let sections: LoftSectionDraft[] = [];
  if (withProfiles.length >= 2) {
    const lastTwo = withProfiles.slice(-2);
    sections = lastTwo.map((s) => ({ sketchFeatureId: s.id, profileId: '' }));
  } else if (withProfiles.length === 1) {
    sections = [{ sketchFeatureId: withProfiles[0]!.id, profileId: '' }];
  }
  const defaultSolid = pickDefaultSolidTargetId(evaluation, selectedFeatureId);

  return {
    kind: 'loft',
    name: `Loft ${String(nextIndex)}`,
    sections,
    ruled: false,
    isSolid: true,
    operation: 'new',
    targetFeatureIds: defaultSolid.length > 0 ? [defaultSolid] : [],
  };
}

export function computeDefaultSweepDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): SweepDraft {
  const nextIndex = evaluation?.state.nextKindSequence.sweep ?? 1;
  const sketches = collectActiveSketches(evaluation, null);
  const withProfiles = sketches.filter((s) => s.profiles.length > 0);
  const selectedWithProfile =
    selectedFeatureId !== null
      ? withProfiles.find((s) => s.id === selectedFeatureId)
      : undefined;
  const profileSketch = selectedWithProfile ?? withProfiles[0] ?? sketches[0];
  const profileSketchFeatureId = profileSketch?.id ?? '';

  const otherSketches = sketches.filter((s) => s.id !== profileSketchFeatureId);
  // Prefer an open-path sketch (0 closed profiles) as spine, then any other active sketch.
  const openSpine = otherSketches.find((s) => s.profiles.length === 0);
  const spineSketch = openSpine ?? otherSketches[otherSketches.length - 1];
  const defaultSolid = pickDefaultSolidTargetId(evaluation, selectedFeatureId);

  return {
    kind: 'sweep',
    name: `Sweep ${String(nextIndex)}`,
    profileSketchFeatureId,
    profileId: '',
    spineKind: 'sketchEntities',
    spineSketchFeatureId: spineSketch?.id ?? '',
    spineSourceFeatureId: defaultSolid,
    spineEdges: [],
    mode: 'fixed',
    upX: '0',
    upY: '0',
    upZ: '1',
    auxSpineSketchFeatureId: '',
    guideContact: 'none',
    curvilinearEquivalence: false,
    twistAngleDeg: '0',
    transitionMode: 'transformed',
    lawKind: 'none',
    lawStartFactor: '1',
    lawEndFactor: '0.5',
    operation: 'new',
    targetFeatureIds: defaultSolid.length > 0 ? [defaultSolid] : [],
  };
}

export function createConstructDraftFromFeature(
  feature: EvaluatedFeature,
  displayUnit: DisplayUnit = 'mm',
): ConstructDraft | null {
  switch (feature.kind) {
    case 'datumPlane': {
      const base = computeDefaultDatumPlaneDraft(null, null, displayUnit);
      const def = feature.params.definition;
      switch (def.kind) {
        case 'offsetFromPlane': {
          const mapped = planeRefToChoice(def.basePlane);
          return {
            ...base,
            name: feature.name,
            mode: 'offsetFromPlane',
            basePlaneChoice: mapped.choice,
            baseFaceSourceFeatureId: mapped.sourceFeatureId,
            baseFace: mapped.face,
            offset: formatEditableLength(def.offset, displayUnit),
            flipNormal: def.flipNormal === true,
          };
        }
        case 'throughThreePoints':
          return {
            ...base,
            name: feature.name,
            mode: 'throughThreePoints',
            p1x: formatEditableLength(def.p1[0], displayUnit),
            p1y: formatEditableLength(def.p1[1], displayUnit),
            p1z: formatEditableLength(def.p1[2], displayUnit),
            p2x: formatEditableLength(def.p2[0], displayUnit),
            p2y: formatEditableLength(def.p2[1], displayUnit),
            p2z: formatEditableLength(def.p2[2], displayUnit),
            p3x: formatEditableLength(def.p3[0], displayUnit),
            p3y: formatEditableLength(def.p3[1], displayUnit),
            p3z: formatEditableLength(def.p3[2], displayUnit),
          };
        case 'midPlane': {
          const mapA = planeRefToChoice(def.planeA);
          const mapB = planeRefToChoice(def.planeB);
          return {
            ...base,
            name: feature.name,
            mode: 'midPlane',
            planeAChoice: mapA.choice,
            planeAFaceSourceFeatureId: mapA.sourceFeatureId,
            planeAFace: mapA.face,
            planeBChoice: mapB.choice,
            planeBFaceSourceFeatureId: mapB.sourceFeatureId,
            planeBFace: mapB.face,
          };
        }
        case 'normalToEdgeAtParam':
          return {
            ...base,
            name: feature.name,
            mode: 'normalToEdgeAtParam',
            edgeSourceFeatureId: def.sourceFeatureId,
            edge: def.edge,
            normalizedParam: formatNum(def.normalizedParam, 4),
          };
      }
    }

    case 'datumAxis': {
      const base = computeDefaultDatumAxisDraft(null, null, displayUnit);
      const def = feature.params.definition;
      switch (def.kind) {
        case 'twoPoints':
          return {
            ...base,
            name: feature.name,
            mode: 'twoPoints',
            startX: formatEditableLength(def.start[0], displayUnit),
            startY: formatEditableLength(def.start[1], displayUnit),
            startZ: formatEditableLength(def.start[2], displayUnit),
            endX: formatEditableLength(def.end[0], displayUnit),
            endY: formatEditableLength(def.end[1], displayUnit),
            endZ: formatEditableLength(def.end[2], displayUnit),
          };
        case 'cylinderFaceAxis':
          return {
            ...base,
            name: feature.name,
            mode: 'cylinderFaceAxis',
            faceSourceFeatureId: def.sourceFeatureId,
            face: def.face,
          };
        case 'planeIntersection': {
          const mapA = planeRefToChoice(def.planeA);
          const mapB = planeRefToChoice(def.planeB);
          return {
            ...base,
            name: feature.name,
            mode: 'planeIntersection',
            planeAChoice: mapA.choice,
            planeAFaceSourceFeatureId: mapA.sourceFeatureId,
            planeAFace: mapA.face,
            planeBChoice: mapB.choice,
            planeBFaceSourceFeatureId: mapB.sourceFeatureId,
            planeBFace: mapB.face,
          };
        }
      }
    }

    case 'mirror': {
      const mapped = planeRefToChoice(feature.params.plane);
      return {
        kind: 'mirror',
        name: feature.name,
        targetFeatureId: feature.params.targetFeatureId,
        planeChoice: mapped.choice,
        planeFaceSourceFeatureId: mapped.sourceFeatureId || feature.params.targetFeatureId,
        planeFace: mapped.face,
        keepOriginal: feature.params.keepOriginal !== false,
        operation: feature.params.operation ?? 'new',
      };
    }

    case 'linearPattern': {
      const p = feature.params;
      const dir1Preset = detectDirPreset(p.direction1);
      const enableDir2 = (p.count2 ?? 1) > 1 && p.direction2 !== undefined && p.spacing2 !== undefined;
      const dir2: Vec3 = p.direction2 ?? [0, 1, 0];
      const dir2Preset = detectDirPreset(dir2);
      return {
        kind: 'linearPattern',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        dir1Preset,
        dir1X: formatNum(p.direction1[0]),
        dir1Y: formatNum(p.direction1[1]),
        dir1Z: formatNum(p.direction1[2]),
        spacing1: formatEditableLength(p.spacing1, displayUnit),
        count1: String(p.count1),
        enableDir2,
        dir2Preset,
        dir2X: formatNum(dir2[0]),
        dir2Y: formatNum(dir2[1]),
        dir2Z: formatNum(dir2[2]),
        spacing2: formatEditableLength(p.spacing2 ?? 30, displayUnit),
        count2: String(p.count2 ?? 2),
        mode: p.mode,
        includeSeed: p.includeSeed !== false,
      };
    }

    case 'circularPattern': {
      const p = feature.params;
      let axisChoice: CircularAxisChoice = 'explicit:Z';
      let origin: Vec3 = [0, 0, 0];
      let dir: Vec3 = [0, 0, 1];
      if (p.axis.kind === 'datumAxis') {
        axisChoice = `datumAxis:${p.axis.datumFeatureId}`;
      } else {
        origin = p.axis.origin;
        dir = p.axis.direction;
        const isZeroOrigin =
          Math.abs(origin[0]) < 1e-9 &&
          Math.abs(origin[1]) < 1e-9 &&
          Math.abs(origin[2]) < 1e-9;
        const preset = detectDirPreset(dir);
        if (isZeroOrigin && preset !== 'custom') {
          axisChoice = `explicit:${preset}`;
        } else {
          axisChoice = 'explicit:custom';
        }
      }
      let angleDeg = '90';
      if (p.spacing.kind === 'totalSpan') {
        angleDeg = formatNum((p.spacing.totalAngleRad * 180) / Math.PI, 2);
      } else if (p.spacing.kind === 'stepAngle') {
        angleDeg = formatNum((p.spacing.stepAngleRad * 180) / Math.PI, 2);
      }
      return {
        kind: 'circularPattern',
        name: feature.name,
        targetFeatureId: p.targetFeatureId,
        axisChoice,
        originX: formatEditableLength(origin[0], displayUnit),
        originY: formatEditableLength(origin[1], displayUnit),
        originZ: formatEditableLength(origin[2], displayUnit),
        dirX: formatNum(dir[0]),
        dirY: formatNum(dir[1]),
        dirZ: formatNum(dir[2]),
        count: String(p.count),
        spacingKind: p.spacing.kind,
        angleDeg,
        mode: p.mode,
        includeSeed: p.includeSeed !== false,
      };
    }

    case 'loft': {
      const p = feature.params;
      return {
        kind: 'loft',
        name: feature.name,
        sections: p.sections.map((s) => ({
          sketchFeatureId: s.sketchFeatureId,
          profileId: s.profileId ?? '',
        })),
        ruled: p.ruled === true,
        isSolid: p.isSolid !== false,
        operation: p.operation ?? 'new',
        targetFeatureIds: p.targetFeatureIds ?? [],
      };
    }

    case 'sweep': {
      const p = feature.params;
      const up: Vec3 = p.up ?? [0, 0, 1];
      const law = p.law;
      const lawKind: SweepLawDraftKind = law?.kind ?? 'none';
      const lawEndFactor =
        law !== undefined && law.kind !== 'none' ? formatNum(law.endFactor, 4) : '0.5';
      return {
        kind: 'sweep',
        name: feature.name,
        profileSketchFeatureId: p.profileSketchFeatureId,
        profileId: p.profileId ?? '',
        spineKind: p.spine.kind,
        spineSketchFeatureId:
          p.spine.kind === 'sketchEntities' ? p.spine.sketchFeatureId : '',
        spineSourceFeatureId: p.spine.kind === 'solidEdges' ? p.spine.sourceFeatureId : '',
        spineEdges: p.spine.kind === 'solidEdges' ? [...p.spine.edges] : [],
        mode: p.mode ?? 'fixed',
        upX: formatNum(up[0]),
        upY: formatNum(up[1]),
        upZ: formatNum(up[2]),
        auxSpineSketchFeatureId:
          p.auxSpine?.kind === 'sketchEntities' ? p.auxSpine.sketchFeatureId : '',
        guideContact: p.guideContact ?? 'none',
        curvilinearEquivalence: p.curvilinearEquivalence === true,
        twistAngleDeg:
          p.twistAngleRad !== undefined
            ? formatNum((p.twistAngleRad * 180) / Math.PI, 2)
            : '0',
        transitionMode: p.transitionMode ?? 'transformed',
        lawKind,
        lawStartFactor: '1',
        lawEndFactor,
        operation: p.operation ?? 'new',
        targetFeatureIds: p.targetFeatureIds ?? [],
      };
    }

    default:
      return null;
  }
}

export function validateConstructDraft(
  draft: ConstructDraft,
  evaluation: DocumentEvaluation | null = null,
  displayUnit: DisplayUnit = 'mm',
  editingFeatureId: FeatureId | null = null,
): DraftValidationResult {
  const trimmedName = draft.name.trim();
  const optionalName = trimmedName.length > 0 ? { name: trimmedName } : {};
  const upstreamSolids = collectUpstreamSolids(evaluation, editingFeatureId);
  const activeDatumPlanes = listActiveDatumPlanes(evaluation, editingFeatureId);
  const activeDatumAxes = listActiveDatumAxes(evaluation, editingFeatureId);
  const activeSketches = collectActiveSketches(evaluation, editingFeatureId);
  const hasUpstreamSolid = (id: FeatureId): boolean =>
    id.length > 0 && upstreamSolids.some((s) => s.id === id);

  switch (draft.kind) {
    case 'datumPlane': {
      let definition: DatumPlaneDefinition;
      switch (draft.mode) {
        case 'offsetFromPlane': {
          const basePlane = resolvePlaneRefChoice(
            'Base Plane',
            draft.basePlaneChoice,
            draft.baseFaceSourceFeatureId,
            draft.baseFace,
            activeDatumPlanes,
            upstreamSolids,
          );
          if (typeof basePlane === 'string') {
            return { ok: false, error: basePlane };
          }
          const rawOffset = parseFinite('Offset', draft.offset);
          if (typeof rawOffset === 'string') {
            return { ok: false, error: rawOffset };
          }
          definition = {
            kind: 'offsetFromPlane',
            basePlane,
            offset: toCanonicalMm(rawOffset, displayUnit),
            ...(draft.flipNormal ? { flipNormal: true } : {}),
          };
          break;
        }
        case 'throughThreePoints': {
          const p1 = parsePointMm('Point 1', draft.p1x, draft.p1y, draft.p1z, displayUnit);
          if (typeof p1 === 'string') return { ok: false, error: p1 };
          const p2 = parsePointMm('Point 2', draft.p2x, draft.p2y, draft.p2z, displayUnit);
          if (typeof p2 === 'string') return { ok: false, error: p2 };
          const p3 = parsePointMm('Point 3', draft.p3x, draft.p3y, draft.p3z, displayUnit);
          if (typeof p3 === 'string') return { ok: false, error: p3 };

          const u: Vec3 = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]];
          const v: Vec3 = [p3[0] - p1[0], p3[1] - p1[1], p3[2] - p1[2]];
          const lenU = Math.hypot(u[0], u[1], u[2]);
          const lenV = Math.hypot(v[0], v[1], v[2]);
          if (lenU <= 1e-12 || lenV <= 1e-12) {
            return { ok: false, error: 'Three-point datum plane requires three distinct points' };
          }
          const cx = u[1] * v[2] - u[2] * v[1];
          const cy = u[2] * v[0] - u[0] * v[2];
          const cz = u[0] * v[1] - u[1] * v[0];
          const crossLen = Math.hypot(cx, cy, cz);
          if (crossLen <= 1e-9 * lenU * lenV || crossLen <= 1e-12) {
            return { ok: false, error: 'Three points must not be collinear' };
          }
          definition = { kind: 'throughThreePoints', p1, p2, p3 };
          break;
        }
        case 'midPlane': {
          const planeA = resolvePlaneRefChoice(
            'Plane A',
            draft.planeAChoice,
            draft.planeAFaceSourceFeatureId,
            draft.planeAFace,
            activeDatumPlanes,
            upstreamSolids,
          );
          if (typeof planeA === 'string') return { ok: false, error: planeA };
          const planeB = resolvePlaneRefChoice(
            'Plane B',
            draft.planeBChoice,
            draft.planeBFaceSourceFeatureId,
            draft.planeBFace,
            activeDatumPlanes,
            upstreamSolids,
          );
          if (typeof planeB === 'string') return { ok: false, error: planeB };
          definition = { kind: 'midPlane', planeA, planeB };
          break;
        }
        case 'normalToEdgeAtParam': {
          if (!hasUpstreamSolid(draft.edgeSourceFeatureId)) {
            return { ok: false, error: 'Select an active target solid for edge picking' };
          }
          if (draft.edge === null) {
            return { ok: false, error: 'Pick an edge on the target solid in the 3D viewport' };
          }
          const param = parseFinite('Normalized Parameter', draft.normalizedParam);
          if (typeof param === 'string') return { ok: false, error: param };
          if (param < 0 || param > 1) {
            return { ok: false, error: 'Normalized parameter must lie in [0, 1]' };
          }
          definition = {
            kind: 'normalToEdgeAtParam',
            sourceFeatureId: draft.edgeSourceFeatureId,
            edge: draft.edge,
            normalizedParam: param,
          };
          break;
        }
      }
      const params: DatumPlaneFeatureParams = { definition };
      return {
        ok: true,
        input: { kind: 'datumPlane', ...optionalName, params },
        patch: { kind: 'datumPlane', ...optionalName, params },
        preview: null,
      };
    }

    case 'datumAxis': {
      let definition: DatumAxisDefinition;
      switch (draft.mode) {
        case 'twoPoints': {
          const start = parsePointMm(
            'Start',
            draft.startX,
            draft.startY,
            draft.startZ,
            displayUnit,
          );
          if (typeof start === 'string') return { ok: false, error: start };
          const end = parsePointMm('End', draft.endX, draft.endY, draft.endZ, displayUnit);
          if (typeof end === 'string') return { ok: false, error: end };
          if (Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]) <= 1e-12) {
            return { ok: false, error: 'Start and end points must be distinct' };
          }
          definition = { kind: 'twoPoints', start, end };
          break;
        }
        case 'cylinderFaceAxis': {
          if (!hasUpstreamSolid(draft.faceSourceFeatureId)) {
            return { ok: false, error: 'Select an active target solid for face picking' };
          }
          if (draft.face === null) {
            return {
              ok: false,
              error: 'Pick a cylindrical or conical face in the 3D viewport',
            };
          }
          definition = {
            kind: 'cylinderFaceAxis',
            sourceFeatureId: draft.faceSourceFeatureId,
            face: draft.face,
          };
          break;
        }
        case 'planeIntersection': {
          const planeA = resolvePlaneRefChoice(
            'Plane A',
            draft.planeAChoice,
            draft.planeAFaceSourceFeatureId,
            draft.planeAFace,
            activeDatumPlanes,
            upstreamSolids,
          );
          if (typeof planeA === 'string') return { ok: false, error: planeA };
          const planeB = resolvePlaneRefChoice(
            'Plane B',
            draft.planeBChoice,
            draft.planeBFaceSourceFeatureId,
            draft.planeBFace,
            activeDatumPlanes,
            upstreamSolids,
          );
          if (typeof planeB === 'string') return { ok: false, error: planeB };
          definition = { kind: 'planeIntersection', planeA, planeB };
          break;
        }
      }
      const params: DatumAxisFeatureParams = { definition };
      return {
        ok: true,
        input: { kind: 'datumAxis', ...optionalName, params },
        patch: { kind: 'datumAxis', ...optionalName, params },
        preview: null,
      };
    }

    case 'mirror': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select an active target solid body to mirror' };
      }
      const plane = resolvePlaneRefChoice(
        'Mirror Plane',
        draft.planeChoice,
        draft.planeFaceSourceFeatureId,
        draft.planeFace,
        activeDatumPlanes,
        upstreamSolids,
      );
      if (typeof plane === 'string') {
        return { ok: false, error: plane };
      }
      const params: MirrorFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        plane,
        keepOriginal: draft.keepOriginal,
        operation: draft.operation,
      };
      return {
        ok: true,
        input: { kind: 'mirror', ...optionalName, params },
        patch: { kind: 'mirror', ...optionalName, params },
        preview: null,
      };
    }

    case 'linearPattern': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select an active target solid body to pattern' };
      }
      const direction1 = dirPresetToVec3(
        'Direction 1',
        draft.dir1Preset,
        draft.dir1X,
        draft.dir1Y,
        draft.dir1Z,
      );
      if (typeof direction1 === 'string') return { ok: false, error: direction1 };
      const rawSpacing1 = parsePositive('Spacing 1', draft.spacing1);
      if (typeof rawSpacing1 === 'string') return { ok: false, error: rawSpacing1 };
      const count1 = parseIntegerInRange('Count 1', draft.count1, 1, 200);
      if (typeof count1 === 'string') return { ok: false, error: count1 };

      let direction2: Vec3 | undefined;
      let spacing2: number | undefined;
      let count2 = 1;
      if (draft.enableDir2) {
        const d2 = dirPresetToVec3(
          'Direction 2',
          draft.dir2Preset,
          draft.dir2X,
          draft.dir2Y,
          draft.dir2Z,
        );
        if (typeof d2 === 'string') return { ok: false, error: d2 };
        const rawSpacing2 = parsePositive('Spacing 2', draft.spacing2);
        if (typeof rawSpacing2 === 'string') return { ok: false, error: rawSpacing2 };
        const c2 = parseIntegerInRange('Count 2', draft.count2, 1, 200);
        if (typeof c2 === 'string') return { ok: false, error: c2 };
        direction2 = d2;
        spacing2 = toCanonicalMm(rawSpacing2, displayUnit);
        count2 = c2;
      }

      const totalInstances = count1 * count2;
      if (totalInstances < 2 || totalInstances > 200) {
        return {
          ok: false,
          error: `Total instance count (Count 1 × Count 2 = ${String(totalInstances)}) must be in [2, 200]`,
        };
      }

      const params: LinearPatternFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        direction1,
        spacing1: toCanonicalMm(rawSpacing1, displayUnit),
        count1,
        ...(draft.enableDir2 && direction2 !== undefined && spacing2 !== undefined
          ? { direction2, spacing2, count2 }
          : {}),
        mode: draft.mode,
        includeSeed: draft.includeSeed,
      };
      return {
        ok: true,
        input: { kind: 'linearPattern', ...optionalName, params },
        patch: { kind: 'linearPattern', ...optionalName, params },
        preview: null,
      };
    }

    case 'circularPattern': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select an active target solid body to pattern' };
      }
      const count = parseIntegerInRange('Count', draft.count, 2, 200);
      if (typeof count === 'string') return { ok: false, error: count };

      let axis: PatternAxisRef;
      if (draft.axisChoice.startsWith('datumAxis:')) {
        const datumFeatureId = draft.axisChoice.slice('datumAxis:'.length);
        if (!activeDatumAxes.some((a) => a.id === datumFeatureId)) {
          return { ok: false, error: 'Selected Datum Axis is inactive or unavailable' };
        }
        axis = { kind: 'datumAxis', datumFeatureId };
      } else if (draft.axisChoice === 'explicit:X') {
        axis = { kind: 'explicit3D', origin: [0, 0, 0], direction: [1, 0, 0] };
      } else if (draft.axisChoice === 'explicit:Y') {
        axis = { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 1, 0] };
      } else if (draft.axisChoice === 'explicit:Z') {
        axis = { kind: 'explicit3D', origin: [0, 0, 0], direction: [0, 0, 1] };
      } else {
        const origin = parsePointMm(
          'Axis Origin',
          draft.originX,
          draft.originY,
          draft.originZ,
          displayUnit,
        );
        if (typeof origin === 'string') return { ok: false, error: origin };
        const direction = parseDirectionVec3('Axis Direction', draft.dirX, draft.dirY, draft.dirZ);
        if (typeof direction === 'string') return { ok: false, error: direction };
        axis = { kind: 'explicit3D', origin, direction };
      }

      let spacing: CircularPatternSpacing;
      if (draft.spacingKind === 'equalFullCircle') {
        spacing = { kind: 'equalFullCircle' };
      } else {
        const angleDeg = parseFinite('Angle', draft.angleDeg);
        if (typeof angleDeg === 'string') return { ok: false, error: angleDeg };
        if (Math.abs(angleDeg) <= 1e-9) {
          return { ok: false, error: 'Angle must be non-zero' };
        }
        const rad = (angleDeg * Math.PI) / 180;
        spacing =
          draft.spacingKind === 'totalSpan'
            ? { kind: 'totalSpan', totalAngleRad: rad }
            : { kind: 'stepAngle', stepAngleRad: rad };
      }

      const params: CircularPatternFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        axis,
        count,
        spacing,
        mode: draft.mode,
        includeSeed: draft.includeSeed,
      };
      return {
        ok: true,
        input: { kind: 'circularPattern', ...optionalName, params },
        patch: { kind: 'circularPattern', ...optionalName, params },
        preview: null,
      };
    }

    case 'loft': {
      if (draft.sections.length < 2) {
        return { ok: false, error: 'Loft requires at least 2 sketch profile sections' };
      }
      const sections: LoftSectionRef[] = [];
      for (let i = 0; i < draft.sections.length; i++) {
        const sec = draft.sections[i]!;
        const sketch = activeSketches.find((s) => s.id === sec.sketchFeatureId);
        if (sketch === undefined) {
          return { ok: false, error: `Section ${String(i + 1)}: select an active sketch` };
        }
        if (sketch.profiles.length === 0) {
          return {
            ok: false,
            error: `Section ${String(i + 1)} ("${sketch.name}") has no closed profiles`,
          };
        }
        if (
          sec.profileId.length > 0 &&
          !sketch.profiles.some((p) => p.id === sec.profileId)
        ) {
          return {
            ok: false,
            error: `Section ${String(i + 1)}: selected profile was not found in "${sketch.name}"`,
          };
        }
        sections.push({
          sketchFeatureId: sketch.id,
          ...(sec.profileId.length > 0 ? { profileId: sec.profileId } : {}),
        });
      }

      const needsTargets = draft.operation !== 'new';
      const validTargets = draft.targetFeatureIds.filter((id) => hasUpstreamSolid(id));
      if (needsTargets && validTargets.length === 0) {
        return { ok: false, error: 'Select a target solid body for boolean loft operation' };
      }

      const params: LoftFeatureParams = {
        sections,
        isSolid: draft.isSolid,
        ruled: draft.ruled,
        operation: draft.operation,
        ...(needsTargets ? { targetFeatureIds: validTargets } : {}),
      };
      return {
        ok: true,
        input: { kind: 'loft', ...optionalName, params },
        patch: { kind: 'loft', ...optionalName, params },
        preview: null,
      };
    }

    case 'sweep': {
      const profileSketch = activeSketches.find((s) => s.id === draft.profileSketchFeatureId);
      if (profileSketch === undefined) {
        return { ok: false, error: 'Select an active profile sketch with a closed profile' };
      }
      if (profileSketch.profiles.length === 0) {
        return {
          ok: false,
          error: `Profile sketch "${profileSketch.name}" has no closed profiles`,
        };
      }
      if (
        draft.profileId.length > 0 &&
        !profileSketch.profiles.some((p) => p.id === draft.profileId)
      ) {
        return { ok: false, error: 'Selected profile was not found in the profile sketch' };
      }

      let spine: SweepSpineRef;
      if (draft.spineKind === 'sketchEntities') {
        const spineSketch = activeSketches.find((s) => s.id === draft.spineSketchFeatureId);
        if (spineSketch === undefined) {
          return { ok: false, error: 'Select an active spine sketch' };
        }
        const hasCurves = spineSketch.solveResult?.entities.some(
          (e) => !e.construction && (e.kind === 'line' || e.kind === 'arc' || e.kind === 'circle'),
        );
        if (hasCurves !== true) {
          return {
            ok: false,
            error: `Spine sketch "${spineSketch.name}" has no non-construction curve entities`,
          };
        }
        spine = { kind: 'sketchEntities', sketchFeatureId: spineSketch.id };
      } else {
        if (!hasUpstreamSolid(draft.spineSourceFeatureId)) {
          return { ok: false, error: 'Select an active target solid for spine edge picking' };
        }
        if (draft.spineEdges.length === 0) {
          return { ok: false, error: 'Pick at least one spine edge in the 3D viewport' };
        }
        spine = {
          kind: 'solidEdges',
          sourceFeatureId: draft.spineSourceFeatureId,
          edges: [...draft.spineEdges],
        };
      }

      let up: Vec3 | undefined;
      if (draft.mode === 'fixedUp') {
        const parsedUp = parseDirectionVec3('Up Vector', draft.upX, draft.upY, draft.upZ);
        if (typeof parsedUp === 'string') return { ok: false, error: parsedUp };
        up = parsedUp;
      }

      let auxSpine: SweepSpineRef | undefined;
      const auxId = (draft.auxSpineSketchFeatureId ?? '').trim();
      if (draft.mode === 'auxiliary' && auxId.length === 0) {
        return { ok: false, error: 'Auxiliary Guide mode requires selecting an auxiliary guide sketch' };
      }
      if (auxId.length > 0) {
        const auxSketch = activeSketches.find((s) => s.id === auxId);
        if (auxSketch === undefined) {
          return { ok: false, error: 'Selected auxiliary guide sketch is inactive or unavailable' };
        }
        auxSpine = { kind: 'sketchEntities', sketchFeatureId: auxSketch.id };
      }

      let twistAngleRad: number | undefined;
      const rawTwist = (draft.twistAngleDeg ?? '').trim();
      if (rawTwist.length > 0) {
        const deg = Number(rawTwist);
        if (!Number.isFinite(deg)) {
          return { ok: false, error: 'Sweep twist angle must be a finite number' };
        }
        if (Math.abs(deg) > 1e-9) {
          twistAngleRad = (deg * Math.PI) / 180;
        }
      }

      let law: SweepLawSpec | undefined;
      if (draft.lawKind === 'constant') {
        const startFactor = parsePositive('Start Scale', draft.lawStartFactor);
        if (typeof startFactor === 'string') return { ok: false, error: startFactor };
        law = { kind: 'none' };
      } else if (draft.lawKind === 'linear' || draft.lawKind === 'sCurve') {
        const startFactor = parsePositive('Start Scale', draft.lawStartFactor);
        if (typeof startFactor === 'string') return { ok: false, error: startFactor };
        const endFactor = parsePositive('End Scale', draft.lawEndFactor);
        if (typeof endFactor === 'string') return { ok: false, error: endFactor };
        law = { kind: draft.lawKind, endFactor };
      }

      const needsTargets = draft.operation !== 'new';
      const validTargets = draft.targetFeatureIds.filter((id) => hasUpstreamSolid(id));
      if (needsTargets && validTargets.length === 0) {
        return { ok: false, error: 'Select a target solid body for boolean sweep operation' };
      }

      const params: SweepFeatureParams = {
        profileSketchFeatureId: profileSketch.id,
        ...(draft.profileId.length > 0 ? { profileId: draft.profileId } : {}),
        spine,
        mode: draft.mode,
        ...(up !== undefined ? { up } : {}),
        ...(auxSpine !== undefined ? { auxSpine } : {}),
        ...(draft.guideContact !== undefined && draft.guideContact !== 'none'
          ? { guideContact: draft.guideContact }
          : {}),
        ...(draft.curvilinearEquivalence === true ? { curvilinearEquivalence: true } : {}),
        ...(twistAngleRad !== undefined ? { twistAngleRad } : {}),
        transitionMode: draft.transitionMode,
        ...(law !== undefined ? { law } : {}),
        operation: draft.operation,
        ...(needsTargets ? { targetFeatureIds: validTargets } : {}),
      };
      return {
        ok: true,
        input: { kind: 'sweep', ...optionalName, params },
        patch: { kind: 'sweep', ...optionalName, params },
        preview: null,
      };
    }
  }
}
