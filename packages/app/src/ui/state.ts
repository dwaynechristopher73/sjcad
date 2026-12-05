import type {
  BooleanOperationKind,
  BoundingBox,
  DisplayUnit,
  DocumentEvaluation,
  EvaluatedFeature,
  ExtrudeExtent,
  ExtrudeFeatureParams,
  FeatureId,
  FeatureInput,
  FeatureUpdatePatch,
  PrimitiveKind,
  RevolveAxis,
  RevolveFeatureParams,
  SketchEntityId,
  SketchLineEntity,
  SketchPointEntity,
  SketchProfileId,
  StepSchema,
  ThinWallSide,
  TopoFaceSelector,
  TopologyErrorCode,
  Vec2,
  Vec3,
} from '@sjcad/kernel';
import { formatLength, fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import type { SketchSessionSnapshot } from '../sketch/sketch-session.js';
import type { DisplayMode, PreviewPrimitive, WebGlStatus } from '../viewport/viewport.js';
import type { OriginPlaneVisibility } from '../viewport/reference-geometry.js';
import {
  computeDefaultBooleanDraft,
  computeDefaultChamferDraft,
  computeDefaultFilletDraft,
  computeDefaultShellDraft,
  createDressingDraftFromFeature,
  listActiveSolidFeatures,
  validateDressingDraft,
  type BooleanDraft,
  type ChamferDraft,
  type ChamferDraftMode,
  type DressingDraft,
  type FilletDraft,
  type ShellDraft,
} from './m3-dressing-drafts.js';
import {
  computeDefaultCircularPatternDraft,
  computeDefaultDatumAxisDraft,
  computeDefaultDatumPlaneDraft,
  computeDefaultLinearPatternDraft,
  computeDefaultLoftDraft,
  computeDefaultMirrorDraft,
  computeDefaultSketch3DDraft,
  computeDefaultSweepDraft,
  convertSketch3DDraftDisplayUnit,
  createConstructDraftFromFeature,
  listActiveDatumAxes,
  listActiveDatumPlanes,
  listActiveSketch3DFeatures,
  listPlaneRefChoices,
  validateConstructDraft,
  type AxisDirPreset,
  type CircularAxisChoice,
  type CircularPatternDraft,
  type ConstructDraft,
  type ConstructFeatureKind,
  type DatumAxisDraft,
  type DatumAxisDraftMode,
  type DatumPlaneDraft,
  type DatumPlaneDraftMode,
  type EvaluatedDatumAxisFeature,
  type EvaluatedDatumPlaneFeature,
  type EvaluatedSketch3DFeature,
  type LinearPatternDraft,
  type LoftDraft,
  type LoftSectionDraft,
  type MirrorDraft,
  type PlaneRefChoice,
  type Sketch3DDraft,
  type Sketch3DEntityKind,
  type Sketch3DPointDraft,
  type SweepDraft,
  type SweepLawDraftKind,
} from './m3-construct-drafts.js';
import {
  computeDefaultDirectEditDraft,
  computeDefaultDraftFeatureDraft,
  computeDefaultHoleDraft,
  computeDefaultMoldCompensationDraft,
  computeDefaultMoveCopyBodyDraft,
  computeDefaultRibDraft,
  computeDefaultScaleBodyDraft,
  computeDefaultSplitBodyDraft,
  convertDirectEditDraftDisplayUnit,
  createM34cDraftFromFeature,
  validateM34cDraft,
  type DirectEditDraft,
  type DraftFeatureDraft,
  type HoleDraft,
  type M34cDraft,
  type M34cFeatureKind,
  type MoldCompensationDraft,
  type MoveCopyBodyDraft,
  type RibDraft,
  type ScaleBodyDraft,
  type SplitBodyDraft,
} from './m34c-drafts.js';

export {
  computeDefaultBooleanDraft,
  computeDefaultChamferDraft,
  computeDefaultCircularPatternDraft,
  computeDefaultDatumAxisDraft,
  computeDefaultDatumPlaneDraft,
  computeDefaultDirectEditDraft,
  computeDefaultDraftFeatureDraft,
  computeDefaultFilletDraft,
  computeDefaultHoleDraft,
  computeDefaultLinearPatternDraft,
  computeDefaultLoftDraft,
  computeDefaultMirrorDraft,
  computeDefaultMoldCompensationDraft,
  computeDefaultMoveCopyBodyDraft,
  computeDefaultRibDraft,
  computeDefaultScaleBodyDraft,
  computeDefaultShellDraft,
  computeDefaultSketch3DDraft,
  computeDefaultSplitBodyDraft,
  computeDefaultSweepDraft,
  convertDirectEditDraftDisplayUnit,
  convertSketch3DDraftDisplayUnit,
  createConstructDraftFromFeature,
  createDressingDraftFromFeature,
  createM34cDraftFromFeature,
  listActiveDatumAxes,
  listActiveDatumPlanes,
  listActiveSketch3DFeatures,
  listActiveSolidFeatures,
  listPlaneRefChoices,
  validateConstructDraft,
  validateDressingDraft,
  validateM34cDraft,
  type AxisDirPreset,
  type BooleanDraft,
  type ChamferDraft,
  type ChamferDraftMode,
  type CircularAxisChoice,
  type CircularPatternDraft,
  type ConstructDraft,
  type ConstructFeatureKind,
  type DatumAxisDraft,
  type DatumAxisDraftMode,
  type DatumPlaneDraft,
  type DatumPlaneDraftMode,
  type DirectEditDraft,
  type DraftFeatureDraft,
  type DressingDraft,
  type EvaluatedDatumAxisFeature,
  type EvaluatedDatumPlaneFeature,
  type EvaluatedSketch3DFeature,
  type FilletDraft,
  type HoleDraft,
  type LinearPatternDraft,
  type LoftDraft,
  type LoftSectionDraft,
  type M34cDraft,
  type M34cFeatureKind,
  type MirrorDraft,
  type MoldCompensationDraft,
  type MoveCopyBodyDraft,
  type PlaneRefChoice,
  type RibDraft,
  type ScaleBodyDraft,
  type ShellDraft,
  type Sketch3DDraft,
  type Sketch3DEntityKind,
  type Sketch3DPointDraft,
  type SplitBodyDraft,
  type SweepDraft,
  type SweepLawDraftKind,
};

export type AppStatus = 'loading' | 'ready' | 'error';
export type AutosaveState = 'idle' | 'saving' | 'saved' | 'recovered' | 'error';
export type RibbonTab =
  | 'solid'
  | 'sketch'
  | 'leather'
  | 'assembly'
  | 'machinery'
  | 'horology'
  | 'cam'
  | 'inspect'
  | 'export';
export const RIBBON_TABS: readonly RibbonTab[] = [
  'solid',
  'sketch',
  'leather',
  'assembly',
  'machinery',
  'horology',
  'cam',
  'inspect',
  'export',
];
export type StepExportScope = 'visible' | 'selected';
export type SketchWorkbenchMode = 'inactive' | 'picking-plane' | 'editing';

export interface DocumentAlert {
  readonly code: string;
  readonly message: string;
}

export interface BoxDraft {
  readonly kind: 'box';
  readonly name: string;
  readonly width: string;
  readonly depth: string;
  readonly height: string;
  readonly originX: string;
  readonly originY: string;
  readonly originZ: string;
}

export interface CylinderDraft {
  readonly kind: 'cylinder';
  readonly name: string;
  readonly radius: string;
  readonly height: string;
  readonly originX: string;
  readonly originY: string;
  readonly originZ: string;
}

export interface SphereDraft {
  readonly kind: 'sphere';
  readonly name: string;
  readonly radius: string;
  readonly originX: string;
  readonly originY: string;
  readonly originZ: string;
}

export type PrimitiveDraft = BoxDraft | CylinderDraft | SphereDraft;

export type RevolveAxisChoice =
  | `line:${SketchEntityId}`
  | 'axis:sketch-y'
  | 'axis:sketch-x'
  | `datumAxis:${FeatureId}`;

export type ExtrudeExtentDraftKind =
  | 'blind'
  | 'symmetric'
  | 'through'
  | 'upToFace'
  | 'upToNext'
  | 'offsetFromFace';

export interface ExtrudeDraft {
  readonly kind: 'extrude';
  readonly name: string;
  readonly sketchFeatureId: FeatureId;
  readonly profileIds: readonly SketchProfileId[];
  readonly operation: BooleanOperationKind;
  readonly extentKind: ExtrudeExtentDraftKind;
  readonly direction: 'normal' | 'reverse' | 'both';
  readonly distance: string;
  readonly targetFeatureIds: readonly FeatureId[];
  readonly extentFaceSourceFeatureId?: FeatureId | undefined;
  readonly extentFace?: TopoFaceSelector | null | undefined;
  readonly offsetMm?: string | undefined;
  readonly taperAngleDeg?: string | undefined;
  readonly thinEnabled?: boolean | undefined;
  readonly thinWallThickness?: string | undefined;
  readonly thinSide?: ThinWallSide | undefined;
  readonly thinJoinType?: 'arc' | 'intersection' | undefined;
}

export interface RevolveDraft {
  readonly kind: 'revolve';
  readonly name: string;
  readonly sketchFeatureId: FeatureId;
  readonly profileIds: readonly SketchProfileId[];
  readonly axisChoice: RevolveAxisChoice;
  readonly angleDeg: string;
  readonly direction: 'positive' | 'negative' | 'symmetric';
  readonly operation: BooleanOperationKind;
  readonly targetFeatureIds: readonly FeatureId[];
}

export type FeatureDraft =
  | PrimitiveDraft
  | ExtrudeDraft
  | RevolveDraft
  | DressingDraft
  | ConstructDraft
  | M34cDraft;

export type LeftPanelMode =
  | { readonly kind: 'tree' }
  | {
      readonly kind: 'property-manager';
      readonly mode: 'create' | 'edit';
      readonly sessionKey: string;
      readonly featureId: FeatureId | null;
      readonly draft: FeatureDraft;
      readonly error: string | null;
      readonly errorCode?: TopologyErrorCode | null | undefined;
    };

export interface StepExportStatus {
  readonly state: 'idle' | 'exporting' | 'valid' | 'error';
  readonly message: string;
  readonly bytes: number | null;
}

export interface WorkbenchState {
  readonly appStatus: AppStatus;
  readonly busy: boolean;
  readonly autosaveState: AutosaveState;
  readonly documentAlert: DocumentAlert | null;
  readonly activeTab: RibbonTab;
  readonly displayUnit: DisplayUnit;
  readonly sketchMode: SketchWorkbenchMode;
  readonly planePickHint: string;
  readonly sketchSnapshot: SketchSessionSnapshot | null;
  readonly evaluation: DocumentEvaluation | null;
  readonly selectedFeatureId: FeatureId | null;
  readonly leftPanel: LeftPanelMode;
  readonly originPlanes: OriginPlaneVisibility;
  readonly displayMode: DisplayMode;
  readonly exportSchema: StepSchema;
  readonly exportScope: StepExportScope;
  readonly stepStatus: StepExportStatus;
  readonly webglStatus: WebGlStatus;
}

export type DraftValidationResult =
  | {
      readonly ok: true;
      readonly input: FeatureInput;
      readonly patch: FeatureUpdatePatch;
      readonly preview: PreviewPrimitive | null;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export function displayUnitLabel(unit: DisplayUnit): string {
  switch (unit) {
    case 'mm':
      return 'mm';
    case 'um':
      return 'µm';
    case 'in':
      return 'in';
  }
}

export function formatVolume(volumeMm3: number, unit: DisplayUnit): string {
  switch (unit) {
    case 'mm':
      return `${volumeMm3.toFixed(2)} mm³`;
    case 'um': {
      const um3 = volumeMm3 * 1e9;
      return Math.abs(um3) >= 1e9 ? `${um3.toExponential(2)} µm³` : `${um3.toFixed(1)} µm³`;
    }
    case 'in': {
      const in3 = volumeMm3 / (25.4 ** 3);
      return `${in3.toFixed(4)} in³`;
    }
  }
}

export function formatBoundingBoxDimensions(bbox: BoundingBox, unit: DisplayUnit): string {
  const dx = bbox.max[0] - bbox.min[0];
  const dy = bbox.max[1] - bbox.min[1];
  const dz = bbox.max[2] - bbox.min[2];
  if (unit === 'mm') {
    return `${dx.toFixed(1)} × ${dy.toFixed(1)} × ${dz.toFixed(1)}`;
  }
  const decimals = unit === 'um' ? 0 : 3;
  return `${fromCanonicalMm(dx, unit).toFixed(decimals)} × ${fromCanonicalMm(dy, unit).toFixed(decimals)} × ${fromCanonicalMm(dz, unit).toFixed(decimals)}`;
}

function parsePositive(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return `${label} is required`;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return `${label} must be a positive number`;
  }
  return value;
}

function parseFinite(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return `${label} is required`;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value)) {
    return `${label} must be a valid number`;
  }
  return value;
}

export type EvaluatedSketchFeature = Extract<EvaluatedFeature, { readonly kind: 'sketch' }>;

export function isFeatureActive(feature: EvaluatedFeature): boolean {
  return !feature.suppressed && !feature.suppressedByDependency && !feature.rolledBack;
}

export function listSketchFeatures(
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
    if (f.kind === 'sketch' && isFeatureActive(f) && f.frame !== null && f.solveResult !== null) {
      result.push(f);
    }
  }
  return result;
}

export function listUpstreamSolidFeatures(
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
    if (
      f.kind !== 'sketch' &&
      f.kind !== 'sketch3d' &&
      f.kind !== 'datumPlane' &&
      f.kind !== 'datumAxis' &&
      isFeatureActive(f)
    ) {
      result.push(f);
    }
  }
  return result;
}

export function listSketchAxisChoices(
  sketch: EvaluatedSketchFeature | undefined,
  evaluation: DocumentEvaluation | null = null,
  beforeFeatureId: FeatureId | null = null,
): readonly {
  readonly value: RevolveAxisChoice;
  readonly label: string;
}[] {
  const choices: { readonly value: RevolveAxisChoice; readonly label: string }[] = [];
  if (sketch !== undefined && sketch.solveResult !== null) {
    const constructionLines: SketchLineEntity[] = [];
    const regularLines: SketchLineEntity[] = [];
    for (const e of sketch.solveResult.entities) {
      if (e.kind === 'line') {
        if (e.construction) {
          constructionLines.push(e);
        } else {
          regularLines.push(e);
        }
      }
    }
    for (const line of constructionLines) {
      choices.push({ value: `line:${line.id}`, label: `Centerline (${line.id})` });
    }
    for (const line of regularLines) {
      choices.push({ value: `line:${line.id}`, label: `Sketch Line (${line.id})` });
    }
  }
  for (const axis of listActiveDatumAxes(evaluation, beforeFeatureId)) {
    choices.push({ value: `datumAxis:${axis.id}`, label: `Datum Axis (${axis.name})` });
  }
  choices.push(
    { value: 'axis:sketch-y', label: 'Sketch Y Axis (vertical)' },
    { value: 'axis:sketch-x', label: 'Sketch X Axis (horizontal)' },
  );
  return choices;
}

function resolveRevolveAxisInfo(
  sketch: EvaluatedSketchFeature,
  choice: RevolveAxisChoice,
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null,
):
  | { readonly axis: RevolveAxis; readonly origin2D: Vec2 | null; readonly dir2D: Vec2 | null }
  | string {
  if (choice.startsWith('datumAxis:')) {
    const datumFeatureId = choice.slice('datumAxis:'.length);
    const activeAxes = listActiveDatumAxes(evaluation, beforeFeatureId);
    if (!activeAxes.some((a) => a.id === datumFeatureId)) {
      return `Selected Datum Axis "${datumFeatureId}" is inactive or unavailable`;
    }
    return {
      axis: { kind: 'datumAxis', datumFeatureId },
      origin2D: null,
      dir2D: null,
    };
  }
  if (choice === 'axis:sketch-y') {
    return {
      axis: { kind: 'explicit2D', point: [0, 0], direction: [0, 1] },
      origin2D: [0, 0],
      dir2D: [0, 1],
    };
  }
  if (choice === 'axis:sketch-x') {
    return {
      axis: { kind: 'explicit2D', point: [0, 0], direction: [1, 0] },
      origin2D: [0, 0],
      dir2D: [1, 0],
    };
  }
  if (sketch.solveResult === null) {
    return `Sketch "${sketch.name}" is inactive and cannot supply a revolve axis`;
  }
  const entityId = choice.slice('line:'.length);
  const line = sketch.solveResult.entities.find(
    (e): e is SketchLineEntity => e.id === entityId && e.kind === 'line',
  );
  if (line === undefined) {
    return `Selected revolve axis "${entityId}" was not found in sketch`;
  }
  const pA = sketch.solveResult.entities.find(
    (e): e is SketchPointEntity => e.id === line.startPointId && e.kind === 'point',
  );
  const pB = sketch.solveResult.entities.find(
    (e): e is SketchPointEntity => e.id === line.endPointId && e.kind === 'point',
  );
  if (pA === undefined || pB === undefined) {
    return `Revolve axis "${entityId}" has missing endpoints`;
  }
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  if (Math.hypot(dx, dy) < 1e-6) {
    return `Revolve axis "${entityId}" has zero length`;
  }
  return {
    axis: { kind: 'sketchLine', entityId },
    origin2D: [pA.x, pA.y],
    dir2D: [dx, dy],
  };
}

export function defaultTargetIdsForSketch(
  sketch: EvaluatedSketchFeature | undefined,
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly FeatureId[] {
  const upstreamSolids = listUpstreamSolidFeatures(evaluation, beforeFeatureId);
  const plane = sketch?.params.plane;
  if (
    plane?.kind === 'planarFace' &&
    upstreamSolids.some((s) => s.id === plane.sourceFeatureId)
  ) {
    return [plane.sourceFeatureId];
  }
  const visibleSolid = [...upstreamSolids].reverse().find((s) => s.visible);
  if (visibleSolid !== undefined) {
    return [visibleSolid.id];
  }
  const fallback = upstreamSolids[upstreamSolids.length - 1];
  return fallback !== undefined ? [fallback.id] : [];
}

function formatEditableLength(mm: number, unit: DisplayUnit): string {
  const decimals = unit === 'um' ? 1 : 3;
  return String(Number(fromCanonicalMm(mm, unit).toFixed(decimals)));
}

export function validateDraft(
  draft: FeatureDraft,
  evaluation: DocumentEvaluation | null = null,
  displayUnit: DisplayUnit = 'mm',
  editingFeatureId: FeatureId | null = null,
): DraftValidationResult {
  if (
    draft.kind === 'fillet' ||
    draft.kind === 'chamfer' ||
    draft.kind === 'shell' ||
    draft.kind === 'boolean'
  ) {
    return validateDressingDraft(draft, evaluation, displayUnit, editingFeatureId);
  }
  if (
    draft.kind === 'datumPlane' ||
    draft.kind === 'datumAxis' ||
    draft.kind === 'mirror' ||
    draft.kind === 'linearPattern' ||
    draft.kind === 'circularPattern' ||
    draft.kind === 'loft' ||
    draft.kind === 'sweep' ||
    draft.kind === 'sketch3d'
  ) {
    return validateConstructDraft(draft, evaluation, displayUnit, editingFeatureId);
  }
  if (
    draft.kind === 'hole' ||
    draft.kind === 'draft' ||
    draft.kind === 'rib' ||
    draft.kind === 'splitBody' ||
    draft.kind === 'scaleBody' ||
    draft.kind === 'moveCopyBody' ||
    draft.kind === 'mold_compensation' ||
    draft.kind === 'directEdit'
  ) {
    return validateM34cDraft(draft, displayUnit);
  }

  const trimmedName = draft.name.trim();
  const optionalName = trimmedName.length > 0 ? { name: trimmedName } : {};

  if (draft.kind === 'extrude') {
    const sketches = listSketchFeatures(evaluation, editingFeatureId);
    const sketch = sketches.find((s) => s.id === draft.sketchFeatureId);
    if (sketch === undefined || sketch.frame === null) {
      return { ok: false, error: 'Create or select an active sketch with a closed profile first' };
    }
    if (sketch.profiles.length === 0) {
      return { ok: false, error: `Sketch "${sketch.name}" has no closed profiles to extrude` };
    }
    const selectedProfiles =
      draft.profileIds.length > 0
        ? sketch.profiles.filter((p) => draft.profileIds.includes(p.id))
        : sketch.profiles;
    if (selectedProfiles.length === 0) {
      return { ok: false, error: 'Select at least one closed profile' };
    }

    const upstreamSolids = listUpstreamSolidFeatures(evaluation, editingFeatureId);
    const validTargets = draft.targetFeatureIds.filter((id) =>
      upstreamSolids.some((s) => s.id === id),
    );
    const resolvedTargets =
      validTargets.length > 0
        ? validTargets
        : defaultTargetIdsForSketch(sketch, evaluation, editingFeatureId);

    const bbox = evaluation?.boundingBox;
    const diag =
      bbox !== null && bbox !== undefined
        ? Math.hypot(
            bbox.max[0] - bbox.min[0],
            bbox.max[1] - bbox.min[1],
            bbox.max[2] - bbox.min[2],
          )
        : 40;

    let extent: ExtrudeExtent;
    let previewDistance: number;
    let previewDirection: 'normal' | 'reverse' | 'symmetric' | 'both';

    if (draft.extentKind === 'through') {
      extent = { kind: 'through', direction: draft.direction };
      previewDistance = Math.max(diag * 1.1, 10);
      previewDirection = draft.direction;
    } else if (draft.extentKind === 'upToNext') {
      const dir = draft.direction === 'reverse' ? 'reverse' : 'normal';
      const targetId = resolvedTargets[0];
      if (targetId === undefined) {
        return { ok: false, error: 'Up To Next requires an active target solid body' };
      }
      extent = { kind: 'upToNext', direction: dir, targetFeatureId: targetId };
      previewDistance = Math.max(diag * 0.5, 10);
      previewDirection = dir;
    } else if (draft.extentKind === 'upToFace' || draft.extentKind === 'offsetFromFace') {
      const faceTargetId =
        draft.extentFaceSourceFeatureId !== undefined && draft.extentFaceSourceFeatureId.length > 0
          ? draft.extentFaceSourceFeatureId
          : resolvedTargets[0] ?? '';
      if (!upstreamSolids.some((s) => s.id === faceTargetId)) {
        return { ok: false, error: 'Select a target solid body for face extent picking' };
      }
      if (draft.extentFace === undefined || draft.extentFace === null) {
        return { ok: false, error: 'Pick a target face in the 3D viewport' };
      }
      const dir = draft.direction === 'reverse' ? 'reverse' : 'normal';
      if (draft.extentKind === 'upToFace') {
        extent = {
          kind: 'upToFace',
          targetFeatureId: faceTargetId,
          face: draft.extentFace,
          direction: dir,
        };
      } else {
        const rawOff = parseFinite('Offset From Face', draft.offsetMm ?? '0');
        if (typeof rawOff === 'string') {
          return { ok: false, error: rawOff };
        }
        extent = {
          kind: 'offsetFromFace',
          targetFeatureId: faceTargetId,
          face: draft.extentFace,
          offsetMm: toCanonicalMm(rawOff, displayUnit),
          direction: dir,
        };
      }
      previewDistance = Math.max(diag * 0.5, 10);
      previewDirection = dir;
    } else {
      const rawDist = parsePositive('Depth', draft.distance);
      if (typeof rawDist === 'string') {
        return { ok: false, error: rawDist };
      }
      const distanceMm = toCanonicalMm(rawDist, displayUnit);
      if (draft.extentKind === 'symmetric') {
        extent = { kind: 'symmetric', distance: distanceMm };
        previewDistance = distanceMm;
        previewDirection = 'symmetric';
      } else {
        const dir = draft.direction === 'reverse' ? 'reverse' : 'normal';
        extent = { kind: 'blind', distance: distanceMm, direction: dir };
        previewDistance = distanceMm;
        previewDirection = dir;
      }
    }

    let taperAngleRad: number | undefined;
    const rawTaper = (draft.taperAngleDeg ?? '').trim();
    if (rawTaper.length > 0) {
      const deg = Number(rawTaper);
      if (!Number.isFinite(deg)) {
        return { ok: false, error: 'Taper angle must be a valid finite number' };
      }
      if (Math.abs(deg) >= 85) {
        return { ok: false, error: 'Taper angle must be strictly within (-85°, +85°)' };
      }
      if (Math.abs(deg) > 1e-9) {
        taperAngleRad = (deg * Math.PI) / 180;
      }
    }

    let thinFeature: ExtrudeFeatureParams['thinFeature'];
    if (draft.thinEnabled === true) {
      const rawWall = parsePositive('Thin Wall Thickness', draft.thinWallThickness ?? '');
      if (typeof rawWall === 'string') {
        return { ok: false, error: rawWall };
      }
      thinFeature = {
        wallThicknessMm: toCanonicalMm(rawWall, displayUnit),
        side: draft.thinSide ?? 'inward',
        joinType: draft.thinJoinType ?? 'arc',
      };
    }

    const needsTargets =
      draft.operation !== 'new' ||
      draft.extentKind === 'through' ||
      draft.extentKind === 'upToNext';

    if (needsTargets && resolvedTargets.length === 0) {
      return {
        ok: false,
        error: 'No target solid body available for boolean or through-all operation',
      };
    }

    const params: ExtrudeFeatureParams = {
      sketchFeatureId: sketch.id,
      ...(draft.profileIds.length > 0 ? { profileIds: selectedProfiles.map((p) => p.id) } : {}),
      extent,
      operation: draft.operation,
      ...(needsTargets ? { targetFeatureIds: resolvedTargets } : {}),
      ...(taperAngleRad !== undefined ? { taperAngleRad } : {}),
      ...(thinFeature !== undefined ? { thinFeature } : {}),
    };

    return {
      ok: true,
      input: { kind: 'extrude', ...optionalName, params },
      patch: { kind: 'extrude', ...optionalName, params },
      preview: {
        kind: 'extrude',
        frame: sketch.frame,
        profiles: selectedProfiles,
        distance: previewDistance,
        direction: previewDirection,
        operation: draft.operation,
      },
    };
  }

  if (draft.kind === 'revolve') {
    const sketches = listSketchFeatures(evaluation, editingFeatureId);
    const sketch = sketches.find((s) => s.id === draft.sketchFeatureId);
    if (sketch === undefined || sketch.frame === null) {
      return { ok: false, error: 'Create or select an active sketch with a closed profile first' };
    }
    if (sketch.profiles.length === 0) {
      return { ok: false, error: `Sketch "${sketch.name}" has no closed profiles to revolve` };
    }
    const selectedProfiles =
      draft.profileIds.length > 0
        ? sketch.profiles.filter((p) => draft.profileIds.includes(p.id))
        : sketch.profiles;
    if (selectedProfiles.length === 0) {
      return { ok: false, error: 'Select at least one closed profile' };
    }

    const angleDeg = parsePositive('Angle', draft.angleDeg);
    if (typeof angleDeg === 'string') {
      return { ok: false, error: angleDeg };
    }
    if (angleDeg > 360) {
      return { ok: false, error: 'Angle must be at most 360°' };
    }
    const angleRad = (angleDeg * Math.PI) / 180;

    const axisInfo = resolveRevolveAxisInfo(
      sketch,
      draft.axisChoice,
      evaluation,
      editingFeatureId,
    );
    if (typeof axisInfo === 'string') {
      return { ok: false, error: axisInfo };
    }

    const needsTargets = draft.operation !== 'new';
    const upstreamSolids = listUpstreamSolidFeatures(evaluation, editingFeatureId);
    const validTargets = draft.targetFeatureIds.filter((id) =>
      upstreamSolids.some((s) => s.id === id),
    );
    const resolvedTargets =
      validTargets.length > 0
        ? validTargets
        : defaultTargetIdsForSketch(sketch, evaluation, editingFeatureId);
    if (needsTargets && resolvedTargets.length === 0) {
      return { ok: false, error: 'No target solid body available for boolean revolve operation' };
    }

    const params: RevolveFeatureParams = {
      sketchFeatureId: sketch.id,
      ...(draft.profileIds.length > 0 ? { profileIds: selectedProfiles.map((p) => p.id) } : {}),
      axis: axisInfo.axis,
      angleRad,
      direction: draft.direction,
      operation: draft.operation,
      ...(needsTargets ? { targetFeatureIds: resolvedTargets } : {}),
    };

    return {
      ok: true,
      input: { kind: 'revolve', ...optionalName, params },
      patch: { kind: 'revolve', ...optionalName, params },
      preview:
        axisInfo.origin2D !== null && axisInfo.dir2D !== null
          ? {
              kind: 'revolve',
              frame: sketch.frame,
              profiles: selectedProfiles,
              axisOrigin2D: axisInfo.origin2D,
              axisDir2D: axisInfo.dir2D,
              angleRad,
              direction: draft.direction,
              operation: draft.operation,
            }
          : null,
    };
  }

  const ox = parseFinite('Origin X', draft.originX);
  if (typeof ox === 'string') return { ok: false, error: ox };
  const oy = parseFinite('Origin Y', draft.originY);
  if (typeof oy === 'string') return { ok: false, error: oy };
  const oz = parseFinite('Origin Z', draft.originZ);
  if (typeof oz === 'string') return { ok: false, error: oz };

  const origin: Vec3 = [ox, oy, oz];

  switch (draft.kind) {
    case 'box': {
      const width = parsePositive('Width (X)', draft.width);
      if (typeof width === 'string') return { ok: false, error: width };
      const depth = parsePositive('Depth (Y)', draft.depth);
      if (typeof depth === 'string') return { ok: false, error: depth };
      const height = parsePositive('Height (Z)', draft.height);
      if (typeof height === 'string') return { ok: false, error: height };

      return {
        ok: true,
        input: { kind: 'box', ...optionalName, params: { width, depth, height, origin } },
        patch: { kind: 'box', ...optionalName, params: { width, depth, height, origin } },
        preview: { kind: 'box', width, depth, height, origin },
      };
    }

    case 'cylinder': {
      const radius = parsePositive('Radius', draft.radius);
      if (typeof radius === 'string') return { ok: false, error: radius };
      const height = parsePositive('Height (Z)', draft.height);
      if (typeof height === 'string') return { ok: false, error: height };

      return {
        ok: true,
        input: { kind: 'cylinder', ...optionalName, params: { radius, height, origin } },
        patch: { kind: 'cylinder', ...optionalName, params: { radius, height, origin } },
        preview: { kind: 'cylinder', radius, height, origin },
      };
    }

    case 'sphere': {
      const radius = parsePositive('Radius', draft.radius);
      if (typeof radius === 'string') return { ok: false, error: radius };

      return {
        ok: true,
        input: { kind: 'sphere', ...optionalName, params: { radius, origin } },
        patch: { kind: 'sphere', ...optionalName, params: { radius, origin } },
        preview: { kind: 'sphere', radius, origin },
      };
    }
  }
}

export function computeDefaultExtrudeDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit,
): ExtrudeDraft {
  const nextIndex = evaluation?.state.nextKindSequence.extrude ?? 1;
  const sketches = listSketchFeatures(evaluation);
  const selectedSketch = sketches.find((s) => s.id === selectedFeatureId);
  const latestWithProfile = [...sketches].reverse().find((s) => s.profiles.length > 0);
  const chosen = selectedSketch ?? latestWithProfile ?? sketches[sketches.length - 1];
  const targets = defaultTargetIdsForSketch(chosen, evaluation);

  return {
    kind: 'extrude',
    name: `Extrude ${String(nextIndex)}`,
    sketchFeatureId: chosen?.id ?? '',
    profileIds: [],
    operation: 'new',
    extentKind: 'blind',
    direction: 'normal',
    distance: formatEditableLength(10, displayUnit),
    targetFeatureIds: targets,
    extentFaceSourceFeatureId: targets[0] ?? '',
    extentFace: null,
    offsetMm: '0',
    taperAngleDeg: '0',
    thinEnabled: false,
    thinWallThickness: formatEditableLength(2, displayUnit),
    thinSide: 'inward',
    thinJoinType: 'arc',
  };
}

export function computeDefaultRevolveDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): RevolveDraft {
  const nextIndex = evaluation?.state.nextKindSequence.revolve ?? 1;
  const sketches = listSketchFeatures(evaluation);
  const selectedSketch = sketches.find((s) => s.id === selectedFeatureId);
  const latestWithProfile = [...sketches].reverse().find((s) => s.profiles.length > 0);
  const chosen = selectedSketch ?? latestWithProfile ?? sketches[sketches.length - 1];
  const choices = listSketchAxisChoices(chosen, evaluation);
  const defaultAxis = choices[0]?.value ?? 'axis:sketch-y';
  const targets = defaultTargetIdsForSketch(chosen, evaluation);

  return {
    kind: 'revolve',
    name: `Revolve ${String(nextIndex)}`,
    sketchFeatureId: chosen?.id ?? '',
    profileIds: [],
    axisChoice: defaultAxis,
    angleDeg: '360',
    direction: 'positive',
    operation: 'new',
    targetFeatureIds: targets,
  };
}

export function computeDefaultDraft(
  kind: PrimitiveKind,
  evaluation: DocumentEvaluation | null,
): PrimitiveDraft {
  const nextIndex = evaluation?.state.nextKindSequence[kind] ?? 1;
  const maxX = evaluation?.boundingBox?.max[0];

  switch (kind) {
    case 'box': {
      const originX = maxX !== undefined ? Math.ceil(maxX + 15) : 0;
      return {
        kind: 'box',
        name: `Box ${String(nextIndex)}`,
        width: '20',
        depth: '20',
        height: '20',
        originX: String(originX),
        originY: '0',
        originZ: '0',
      };
    }
    case 'cylinder': {
      const radius = 10;
      const originX = maxX !== undefined ? Math.ceil(maxX + radius + 15) : 0;
      return {
        kind: 'cylinder',
        name: `Cylinder ${String(nextIndex)}`,
        radius: String(radius),
        height: '30',
        originX: String(originX),
        originY: '15',
        originZ: '0',
      };
    }
    case 'sphere': {
      const radius = 10;
      const originX = maxX !== undefined ? Math.ceil(maxX + radius + 15) : 0;
      return {
        kind: 'sphere',
        name: `Sphere ${String(nextIndex)}`,
        radius: String(radius),
        originX: String(originX),
        originY: '15',
        originZ: String(radius),
      };
    }
  }
}

export function createDraftFromFeature(
  feature: EvaluatedFeature,
  displayUnit: DisplayUnit = 'mm',
): FeatureDraft | null {
  switch (feature.kind) {
    case 'box':
      return {
        kind: 'box',
        name: feature.name,
        width: String(feature.params.width),
        depth: String(feature.params.depth),
        height: String(feature.params.height),
        originX: String(feature.params.origin[0]),
        originY: String(feature.params.origin[1]),
        originZ: String(feature.params.origin[2]),
      };
    case 'cylinder':
      return {
        kind: 'cylinder',
        name: feature.name,
        radius: String(feature.params.radius),
        height: String(feature.params.height),
        originX: String(feature.params.origin[0]),
        originY: String(feature.params.origin[1]),
        originZ: String(feature.params.origin[2]),
      };
    case 'sphere':
      return {
        kind: 'sphere',
        name: feature.name,
        radius: String(feature.params.radius),
        originX: String(feature.params.origin[0]),
        originY: String(feature.params.origin[1]),
        originZ: String(feature.params.origin[2]),
      };
    case 'extrude': {
      const ext = feature.params.extent;
      const taperDeg =
        feature.params.taperAngleRad !== undefined
          ? String(Number(((feature.params.taperAngleRad * 180) / Math.PI).toFixed(2)))
          : '0';
      const thin = feature.params.thinFeature;
      return {
        kind: 'extrude',
        name: feature.name,
        sketchFeatureId: feature.params.sketchFeatureId,
        profileIds: feature.params.profileIds ?? [],
        operation: feature.params.operation,
        extentKind: ext.kind,
        direction:
          ext.kind === 'symmetric'
            ? 'normal'
            : ext.kind === 'upToFace' || ext.kind === 'offsetFromFace'
              ? ext.direction ?? 'normal'
              : ext.direction,
        distance:
          ext.kind === 'blind' || ext.kind === 'symmetric'
            ? formatEditableLength(ext.distance, displayUnit)
            : formatEditableLength(10, displayUnit),
        targetFeatureIds: feature.params.targetFeatureIds ?? [],
        extentFaceSourceFeatureId:
          ext.kind === 'upToFace' || ext.kind === 'offsetFromFace'
            ? ext.targetFeatureId
            : (feature.params.targetFeatureIds?.[0] ?? ''),
        extentFace: ext.kind === 'upToFace' || ext.kind === 'offsetFromFace' ? ext.face : null,
        offsetMm:
          ext.kind === 'offsetFromFace' ? formatEditableLength(ext.offsetMm, displayUnit) : '0',
        taperAngleDeg: taperDeg,
        thinEnabled: thin !== undefined,
        thinWallThickness: formatEditableLength(thin?.wallThicknessMm ?? 2, displayUnit),
        thinSide: thin?.side ?? 'inward',
        thinJoinType: thin?.joinType ?? 'arc',
      };
    }
    case 'revolve': {
      let axisChoice: RevolveAxisChoice = 'axis:sketch-y';
      if (feature.params.axis.kind === 'sketchLine') {
        axisChoice = `line:${feature.params.axis.entityId}`;
      } else if (feature.params.axis.kind === 'datumAxis') {
        axisChoice = `datumAxis:${feature.params.axis.datumFeatureId}`;
      } else if (
        feature.params.axis.kind === 'explicit2D' &&
        Math.abs(feature.params.axis.direction[0]) > Math.abs(feature.params.axis.direction[1])
      ) {
        axisChoice = 'axis:sketch-x';
      }
      const deg = (feature.params.angleRad * 180) / Math.PI;
      return {
        kind: 'revolve',
        name: feature.name,
        sketchFeatureId: feature.params.sketchFeatureId,
        profileIds: feature.params.profileIds ?? [],
        axisChoice,
        angleDeg: String(Number(deg.toFixed(2))),
        direction: feature.params.direction,
        operation: feature.params.operation,
        targetFeatureIds: feature.params.targetFeatureIds ?? [],
      };
    }
    case 'fillet':
    case 'chamfer':
    case 'shell':
    case 'boolean':
      return createDressingDraftFromFeature(feature, displayUnit);
    case 'datumPlane':
    case 'datumAxis':
    case 'mirror':
    case 'linearPattern':
    case 'circularPattern':
    case 'loft':
    case 'sweep':
    case 'sketch3d':
      return createConstructDraftFromFeature(feature, displayUnit);
    case 'hole':
    case 'draft':
    case 'rib':
    case 'splitBody':
    case 'scaleBody':
    case 'moveCopyBody':
    case 'mold_compensation':
    case 'directEdit':
      return createM34cDraftFromFeature(feature, displayUnit);
    case 'sketch':
      return null;
    default:
      return null;
  }
}

export function formatFeatureSummary(
  feature: EvaluatedFeature,
  unit: DisplayUnit = 'mm',
): string {
  switch (feature.kind) {
    case 'box':
      if (unit === 'mm') {
        return `${String(feature.params.width)} × ${String(feature.params.depth)} × ${String(feature.params.height)} mm`;
      }
      return `${formatLength(feature.params.width, unit)} × ${formatLength(feature.params.depth, unit)} × ${formatLength(feature.params.height, unit)}`;
    case 'cylinder':
      if (unit === 'mm') {
        return `R${String(feature.params.radius)} × H${String(feature.params.height)} mm`;
      }
      return `R${formatLength(feature.params.radius, unit)} × H${formatLength(feature.params.height, unit)}`;
    case 'sphere':
      return unit === 'mm'
        ? `R${String(feature.params.radius)} mm`
        : `R${formatLength(feature.params.radius, unit)}`;
    case 'sketch': {
      const planeLabel =
        feature.params.plane.kind === 'origin'
          ? feature.params.plane.plane
          : feature.params.plane.kind === 'datumPlane'
            ? 'Datum'
            : 'Face';
      if (feature.solveResult === null) {
        return feature.rolledBack
          ? `${planeLabel} (rolled back)`
          : `${planeLabel} (suppressed)`;
      }
      return `${planeLabel} (${String(feature.profiles.length)} profiles, ${String(feature.solveResult.dof)} DOF)`;
    }
    case 'sketch3d': {
      if (feature.wireframe === null) {
        return feature.rolledBack ? '3D (rolled back)' : '3D (suppressed)';
      }
      const primaryKind = feature.params.entities[0]?.kind ?? 'curve';
      return `${primaryKind} · ${formatLength(feature.wireframe.totalLengthMm, unit)} (${String(feature.wireframe.edgeCount)} edge${feature.wireframe.edgeCount === 1 ? '' : 's'})`;
    }
    case 'extrude': {
      const ext = feature.params.extent;
      let extentLabel: string;
      if (ext.kind === 'through') {
        extentLabel = `Through (${ext.direction})`;
      } else if (ext.kind === 'blind' || ext.kind === 'symmetric') {
        extentLabel = `${formatLength(ext.distance, unit)} (${ext.kind})`;
      } else {
        extentLabel = (ext as { readonly kind: string }).kind;
      }
      return `${feature.params.operation} · ${extentLabel}`;
    }
    case 'revolve': {
      const deg = Math.round((feature.params.angleRad * 180) / Math.PI);
      return `${feature.params.operation} · ${String(deg)}° (${feature.params.direction})`;
    }
    case 'fillet': {
      const r = feature.params.radius;
      const label =
        typeof r === 'number'
          ? `R${formatLength(r, unit)}`
          : `R${formatLength(r.start, unit)}→${formatLength(r.end, unit)}`;
      return `${label} (${String(feature.params.edges.length)} edges)`;
    }
    case 'chamfer': {
      const mode = feature.params.mode;
      if (mode.kind === 'symmetric') {
        return `${formatLength(mode.distance, unit)} × 45° (${String(feature.params.edges.length)} edges)`;
      }
      if (mode.kind === 'twoDistance') {
        return `${formatLength(mode.distance1, unit)} × ${formatLength(mode.distance2, unit)} (${String(feature.params.edges.length)} edges)`;
      }
      const deg = Math.round((mode.angleRad * 180) / Math.PI);
      return `${formatLength(mode.distance, unit)} × ${String(deg)}° (${String(feature.params.edges.length)} edges)`;
    }
    case 'shell':
      return `${formatLength(feature.params.thickness, unit)} ${feature.params.direction} (${String(feature.params.facesToRemove.length)} open)`;
    case 'boolean':
      return `${feature.params.operation} (${String(feature.params.toolFeatureIds.length)} tool${feature.params.toolFeatureIds.length === 1 ? '' : 's'})`;
    case 'datumPlane':
      return feature.params.definition.kind;
    case 'datumAxis':
      return feature.params.definition.kind;
    case 'mirror':
      return `${feature.params.operation ?? 'new'} mirror`;
    case 'linearPattern': {
      const total = feature.params.count1 * (feature.params.count2 ?? 1);
      return `${String(total)}× (${feature.params.mode})`;
    }
    case 'circularPattern':
      return `${String(feature.params.count)}× ${feature.params.spacing.kind} (${feature.params.mode})`;
    case 'loft':
      return `${String(feature.params.sections.length)} sections${feature.params.ruled === true ? ' (ruled)' : ''}`;
    case 'sweep':
      return `${feature.params.mode ?? 'fixed'} · ${feature.params.spine.kind}`;
    case 'hole': {
      const thr = feature.params.threadSpec?.designation;
      return `${feature.params.holeKind} Ø${formatLength(feature.params.diameter, unit)}${thr !== undefined ? ` ${thr}` : ''}`;
    }
    case 'draft': {
      const deg = ((feature.params.angleRad * 180) / Math.PI).toFixed(1);
      return `${deg}° (${String(feature.params.faces.length)} face${feature.params.faces.length === 1 ? '' : 's'})`;
    }
    case 'rib':
      return `${formatLength(feature.params.thickness, unit)} ${feature.params.directionMode}`;
    case 'splitBody':
      return `keep ${feature.params.keepSides ?? 'both'}`;
    case 'scaleBody':
      return `${String(feature.params.factor)}× uniform`;
    case 'moveCopyBody':
      return feature.params.copy ? 'copy body' : 'move body';
    case 'mold_compensation': {
      if (!feature.params.enabled) {
        return `${feature.params.materialId} (disabled 1:1)`;
      }
      const [sx, sy, sz] = feature.params.resolvedScale;
      const isAniso = Math.abs(sx - sy) > 1e-6 || Math.abs(sx - sz) > 1e-6;
      return isAniso
        ? `${feature.params.materialId} (${sx.toFixed(4)}/${sy.toFixed(4)}/${sz.toFixed(4)}×)`
        : `${feature.params.materialId} (${sx.toFixed(4)}×)`;
    }
    case 'directEdit': {
      const p = feature.params;
      const n = p.faces.length;
      const fTxt = `${String(n)} face${n === 1 ? '' : 's'}`;
      if (p.operation === 'offsetFace') {
        return `Offset ${formatLength(p.distanceMm, unit)} (${fTxt})`;
      }
      if (p.operation === 'moveFaceTranslate') {
        return `Move [${formatLength(p.deltaMm[0], unit)}, ${formatLength(p.deltaMm[1], unit)}, ${formatLength(p.deltaMm[2], unit)}] (${fTxt})`;
      }
      if (p.operation === 'moveFaceRotate') {
        return `Rotate ${((p.angleRad * 180) / Math.PI).toFixed(1)}° (${fTxt})`;
      }
      return `Delete & Heal (${fTxt})`;
    }
    default:
      return (feature as { readonly kind: string }).kind;
  }
}

export function reconcileSelectedFeature(
  evaluation: DocumentEvaluation,
  currentSelected: FeatureId | null,
): FeatureId | null {
  if (evaluation.lastAddedFeatureId !== null) {
    return evaluation.lastAddedFeatureId;
  }
  if (
    currentSelected !== null &&
    evaluation.features.some((feature) => feature.id === currentSelected)
  ) {
    return currentSelected;
  }
  const last = evaluation.features[evaluation.features.length - 1];
  return last?.id ?? null;
}
