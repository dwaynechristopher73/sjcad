import {
  fromCanonicalMm,
  toCanonicalMm,
  type BooleanFeatureParams,
  type ChamferFeatureParams,
  type ChamferMode,
  type DisplayUnit,
  type DocumentEvaluation,
  type EvaluatedFeature,
  type FeatureId,
  type FilletFeatureParams,
  type FilletRadiusSpec,
  type ShellDirection,
  type ShellFeatureParams,
  type ShellJoinType,
  type StandaloneBooleanOp,
  type TopoEdgeSelector,
  type TopoFaceSelector,
} from '@sjcad/kernel';
import type { DraftValidationResult } from './state.js';

export type ChamferDraftMode = ChamferMode['kind'];

export interface FilletDraft {
  readonly kind: 'fillet';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly edges: readonly TopoEdgeSelector[];
  readonly radiusMode: 'constant' | 'variable';
  readonly radius: string;
  readonly radiusStart: string;
  readonly radiusEnd: string;
}

export interface ChamferDraft {
  readonly kind: 'chamfer';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly edges: readonly TopoEdgeSelector[];
  readonly mode: ChamferDraftMode;
  readonly distance: string;
  readonly distance2: string;
  readonly angleDeg: string;
  readonly referenceFace: TopoFaceSelector | null;
  readonly pickingRefFace: boolean;
}

export interface ShellDraft {
  readonly kind: 'shell';
  readonly name: string;
  readonly targetFeatureId: FeatureId;
  readonly facesToRemove: readonly TopoFaceSelector[];
  readonly thickness: string;
  readonly direction: ShellDirection;
  readonly joinType: ShellJoinType;
}

export interface BooleanDraft {
  readonly kind: 'boolean';
  readonly name: string;
  readonly operation: StandaloneBooleanOp;
  readonly targetFeatureId: FeatureId;
  readonly toolFeatureIds: readonly FeatureId[];
  readonly keepTools: boolean;
}

export type DressingDraft = FilletDraft | ChamferDraft | ShellDraft | BooleanDraft;

function isSolidFeature(feature: EvaluatedFeature): boolean {
  return (
    feature.kind !== 'sketch' &&
    feature.kind !== 'datumPlane' &&
    feature.kind !== 'datumAxis'
  );
}

function isActiveFeature(feature: EvaluatedFeature): boolean {
  return !feature.suppressed && !feature.suppressedByDependency && !feature.rolledBack;
}

function collectUpstreamSolids(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedFeature[] {
  if (evaluation === null) {
    return [];
  }
  const result: EvaluatedFeature[] = [];
  for (const feature of evaluation.features) {
    if (beforeFeatureId !== null && feature.id === beforeFeatureId) {
      break;
    }
    if (isSolidFeature(feature) && isActiveFeature(feature)) {
      result.push(feature);
    }
  }
  return result;
}

function collectConsumedSolidIds(
  evaluation: DocumentEvaluation,
  beforeFeatureId: FeatureId | null,
): ReadonlySet<FeatureId> {
  const consumed = new Set<FeatureId>();
  for (const feature of evaluation.features) {
    if (beforeFeatureId !== null && feature.id === beforeFeatureId) {
      break;
    }
    if (!isActiveFeature(feature)) {
      continue;
    }
    switch (feature.kind) {
      case 'extrude':
      case 'revolve':
        if (feature.params.operation !== 'new') {
          for (const tid of feature.params.targetFeatureIds ?? []) {
            consumed.add(tid);
          }
        }
        break;
      case 'fillet':
      case 'chamfer':
      case 'shell':
        consumed.add(feature.params.targetFeatureId);
        break;
      case 'boolean':
        consumed.add(feature.params.baseFeatureId);
        if (feature.params.keepTools !== true) {
          for (const tid of feature.params.toolFeatureIds) {
            consumed.add(tid);
          }
        }
        break;
      case 'mirror':
        if (feature.params.operation === 'join' || feature.params.keepOriginal === false) {
          consumed.add(feature.params.targetFeatureId);
        }
        break;
      case 'linearPattern':
      case 'circularPattern':
        if (feature.params.includeSeed !== false) {
          consumed.add(feature.params.targetFeatureId);
        }
        break;
      case 'loft':
      case 'sweep':
        if ((feature.params.operation ?? 'new') !== 'new') {
          for (const tid of feature.params.targetFeatureIds ?? []) {
            consumed.add(tid);
          }
        }
        break;
      default:
        break;
    }
  }
  return consumed;
}

/**
 * Lists solid features available as active targets (excluding sketch/datum features).
 * Prefers visible, non-consumed solids with rendered meshes when creating new features,
 * while preserving non-consumed upstream solid targets during edit mode.
 */
export function listActiveSolidFeatures(
  evaluation: DocumentEvaluation | null,
  beforeFeatureId: FeatureId | null = null,
): readonly EvaluatedFeature[] {
  if (evaluation === null) {
    return [];
  }
  const upstreamSolids = collectUpstreamSolids(evaluation, beforeFeatureId);
  if (upstreamSolids.length === 0) {
    return [];
  }
  const consumed = collectConsumedSolidIds(evaluation, beforeFeatureId);

  if (beforeFeatureId === null) {
    const activeWithMesh = upstreamSolids.filter(
      (solid) => !consumed.has(solid.id) && solid.mesh !== null,
    );
    if (activeWithMesh.length > 0) {
      return activeWithMesh;
    }
  }

  const nonConsumed = upstreamSolids.filter((solid) => !consumed.has(solid.id));
  if (nonConsumed.length > 0) {
    return nonConsumed;
  }

  return upstreamSolids;
}

function formatEditableLength(mm: number, unit: DisplayUnit): string {
  const decimals = unit === 'um' ? 1 : 3;
  return String(Number(fromCanonicalMm(mm, unit).toFixed(decimals)));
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

function parseNonNegative(label: string, raw: string): number | string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return `${label} is required`;
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return `${label} must be a non-negative number`;
  }
  return value;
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

export function computeDefaultFilletDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): FilletDraft {
  const nextIndex = evaluation?.state.nextKindSequence.fillet ?? 1;
  return {
    kind: 'fillet',
    name: `Fillet ${String(nextIndex)}`,
    targetFeatureId: pickDefaultSolidTargetId(evaluation, selectedFeatureId),
    edges: [],
    radiusMode: 'constant',
    radius: formatEditableLength(2, displayUnit),
    radiusStart: formatEditableLength(2, displayUnit),
    radiusEnd: formatEditableLength(4, displayUnit),
  };
}

export function computeDefaultChamferDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): ChamferDraft {
  const nextIndex = evaluation?.state.nextKindSequence.chamfer ?? 1;
  return {
    kind: 'chamfer',
    name: `Chamfer ${String(nextIndex)}`,
    targetFeatureId: pickDefaultSolidTargetId(evaluation, selectedFeatureId),
    edges: [],
    mode: 'symmetric',
    distance: formatEditableLength(2, displayUnit),
    distance2: formatEditableLength(3, displayUnit),
    angleDeg: '45',
    referenceFace: null,
    pickingRefFace: false,
  };
}

export function computeDefaultShellDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
  displayUnit: DisplayUnit = 'mm',
): ShellDraft {
  const nextIndex = evaluation?.state.nextKindSequence.shell ?? 1;
  return {
    kind: 'shell',
    name: `Shell ${String(nextIndex)}`,
    targetFeatureId: pickDefaultSolidTargetId(evaluation, selectedFeatureId),
    facesToRemove: [],
    thickness: formatEditableLength(2, displayUnit),
    direction: 'inward',
    joinType: 'intersection',
  };
}

export function computeDefaultBooleanDraft(
  evaluation: DocumentEvaluation | null,
  selectedFeatureId: FeatureId | null,
): BooleanDraft {
  const nextIndex = evaluation?.state.nextKindSequence.boolean ?? 1;
  const activeSolids = listActiveSolidFeatures(evaluation, null);

  let targetFeatureId: FeatureId = '';
  let toolFeatureIds: readonly FeatureId[] = [];

  if (activeSolids.length === 1) {
    targetFeatureId = activeSolids[0]!.id;
  } else if (activeSolids.length >= 2) {
    const latestSolid = activeSolids[activeSolids.length - 1]!;
    const selectedSolid =
      selectedFeatureId !== null
        ? activeSolids.find((s) => s.id === selectedFeatureId)
        : undefined;

    if (selectedSolid !== undefined && selectedSolid.id !== latestSolid.id) {
      targetFeatureId = selectedSolid.id;
      toolFeatureIds = [latestSolid.id];
    } else {
      targetFeatureId = activeSolids[0]!.id;
      toolFeatureIds = [latestSolid.id];
    }
  }

  return {
    kind: 'boolean',
    name: `Boolean ${String(nextIndex)}`,
    operation: 'union',
    targetFeatureId,
    toolFeatureIds,
    keepTools: false,
  };
}

export function createDressingDraftFromFeature(
  feature: EvaluatedFeature,
  displayUnit: DisplayUnit = 'mm',
): DressingDraft | null {
  switch (feature.kind) {
    case 'fillet': {
      const r = feature.params.radius;
      if (typeof r === 'number') {
        const formatted = formatEditableLength(r, displayUnit);
        return {
          kind: 'fillet',
          name: feature.name,
          targetFeatureId: feature.params.targetFeatureId,
          edges: [...feature.params.edges],
          radiusMode: 'constant',
          radius: formatted,
          radiusStart: formatted,
          radiusEnd: formatted,
        };
      }
      return {
        kind: 'fillet',
        name: feature.name,
        targetFeatureId: feature.params.targetFeatureId,
        edges: [...feature.params.edges],
        radiusMode: 'variable',
        radius: formatEditableLength(r.start, displayUnit),
        radiusStart: formatEditableLength(r.start, displayUnit),
        radiusEnd: formatEditableLength(r.end, displayUnit),
      };
    }

    case 'chamfer': {
      const mode = feature.params.mode;
      if (mode.kind === 'symmetric') {
        const dist = formatEditableLength(mode.distance, displayUnit);
        return {
          kind: 'chamfer',
          name: feature.name,
          targetFeatureId: feature.params.targetFeatureId,
          edges: [...feature.params.edges],
          mode: 'symmetric',
          distance: dist,
          distance2: dist,
          angleDeg: '45',
          referenceFace: null,
          pickingRefFace: false,
        };
      }
      if (mode.kind === 'twoDistance') {
        return {
          kind: 'chamfer',
          name: feature.name,
          targetFeatureId: feature.params.targetFeatureId,
          edges: [...feature.params.edges],
          mode: 'twoDistance',
          distance: formatEditableLength(mode.distance1, displayUnit),
          distance2: formatEditableLength(mode.distance2, displayUnit),
          angleDeg: '45',
          referenceFace: mode.referenceFace ?? null,
          pickingRefFace: false,
        };
      }
      const deg = (mode.angleRad * 180) / Math.PI;
      return {
        kind: 'chamfer',
        name: feature.name,
        targetFeatureId: feature.params.targetFeatureId,
        edges: [...feature.params.edges],
        mode: 'distanceAngle',
        distance: formatEditableLength(mode.distance, displayUnit),
        distance2: formatEditableLength(mode.distance, displayUnit),
        angleDeg: String(Number(deg.toFixed(2))),
        referenceFace: mode.referenceFace ?? null,
        pickingRefFace: false,
      };
    }

    case 'shell':
      return {
        kind: 'shell',
        name: feature.name,
        targetFeatureId: feature.params.targetFeatureId,
        facesToRemove: [...feature.params.facesToRemove],
        thickness: formatEditableLength(feature.params.thickness, displayUnit),
        direction: feature.params.direction,
        joinType: feature.params.joinType ?? 'intersection',
      };

    case 'boolean':
      return {
        kind: 'boolean',
        name: feature.name,
        operation: feature.params.operation,
        targetFeatureId: feature.params.baseFeatureId,
        toolFeatureIds: [...feature.params.toolFeatureIds],
        keepTools: feature.params.keepTools === true,
      };

    default:
      return null;
  }
}

export function validateDressingDraft(
  draft: DressingDraft,
  evaluation: DocumentEvaluation | null = null,
  displayUnit: DisplayUnit = 'mm',
  editingFeatureId: FeatureId | null = null,
): DraftValidationResult {
  const trimmedName = draft.name.trim();
  const optionalName = trimmedName.length > 0 ? { name: trimmedName } : {};
  const upstreamSolids = collectUpstreamSolids(evaluation, editingFeatureId);
  const hasUpstreamSolid = (id: FeatureId): boolean =>
    id.length > 0 && upstreamSolids.some((s) => s.id === id);

  switch (draft.kind) {
    case 'fillet': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select a target solid body to fillet' };
      }
      if (draft.edges.length === 0) {
        return {
          ok: false,
          error: 'Select at least one edge on the target solid in the 3D viewport',
        };
      }

      let radius: FilletRadiusSpec;
      if (draft.radiusMode === 'constant') {
        const rawRadius = parsePositive('Radius', draft.radius);
        if (typeof rawRadius === 'string') {
          return { ok: false, error: rawRadius };
        }
        radius = toCanonicalMm(rawRadius, displayUnit);
      } else {
        const rawStart = parseNonNegative('Start radius', draft.radiusStart);
        if (typeof rawStart === 'string') {
          return { ok: false, error: rawStart };
        }
        const rawEnd = parseNonNegative('End radius', draft.radiusEnd);
        if (typeof rawEnd === 'string') {
          return { ok: false, error: rawEnd };
        }
        const startMm = toCanonicalMm(rawStart, displayUnit);
        const endMm = toCanonicalMm(rawEnd, displayUnit);
        if (Math.max(startMm, endMm) <= 0) {
          return { ok: false, error: 'At least one variable fillet radius must be positive' };
        }
        radius = { start: startMm, end: endMm };
      }

      const params: FilletFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        edges: [...draft.edges],
        radius,
      };
      return {
        ok: true,
        input: { kind: 'fillet', ...optionalName, params },
        patch: { kind: 'fillet', ...optionalName, params },
        preview: null,
      };
    }

    case 'chamfer': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select a target solid body to chamfer' };
      }
      if (draft.edges.length === 0) {
        return {
          ok: false,
          error: 'Select at least one edge on the target solid in the 3D viewport',
        };
      }

      let mode: ChamferMode;
      if (draft.mode === 'symmetric') {
        const rawDistance = parsePositive('Distance', draft.distance);
        if (typeof rawDistance === 'string') {
          return { ok: false, error: rawDistance };
        }
        mode = {
          kind: 'symmetric',
          distance: toCanonicalMm(rawDistance, displayUnit),
        };
      } else if (draft.mode === 'twoDistance') {
        const rawDist1 = parsePositive('Distance 1', draft.distance);
        if (typeof rawDist1 === 'string') {
          return { ok: false, error: rawDist1 };
        }
        const rawDist2 = parsePositive('Distance 2', draft.distance2);
        if (typeof rawDist2 === 'string') {
          return { ok: false, error: rawDist2 };
        }
        mode = {
          kind: 'twoDistance',
          distance1: toCanonicalMm(rawDist1, displayUnit),
          distance2: toCanonicalMm(rawDist2, displayUnit),
          ...(draft.referenceFace !== null ? { referenceFace: draft.referenceFace } : {}),
        };
      } else {
        const rawDist = parsePositive('Distance', draft.distance);
        if (typeof rawDist === 'string') {
          return { ok: false, error: rawDist };
        }
        const rawAngleDeg = parsePositive('Angle', draft.angleDeg);
        if (typeof rawAngleDeg === 'string') {
          return { ok: false, error: rawAngleDeg };
        }
        if (rawAngleDeg >= 90) {
          return { ok: false, error: 'Angle must be strictly between 0° and 90°' };
        }
        mode = {
          kind: 'distanceAngle',
          distance: toCanonicalMm(rawDist, displayUnit),
          angleRad: (rawAngleDeg * Math.PI) / 180,
          ...(draft.referenceFace !== null ? { referenceFace: draft.referenceFace } : {}),
        };
      }

      const params: ChamferFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        edges: [...draft.edges],
        mode,
      };
      return {
        ok: true,
        input: { kind: 'chamfer', ...optionalName, params },
        patch: { kind: 'chamfer', ...optionalName, params },
        preview: null,
      };
    }

    case 'shell': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select a target solid body to shell' };
      }
      const rawThickness = parsePositive('Wall thickness', draft.thickness);
      if (typeof rawThickness === 'string') {
        return { ok: false, error: rawThickness };
      }
      const params: ShellFeatureParams = {
        targetFeatureId: draft.targetFeatureId,
        facesToRemove: [...draft.facesToRemove],
        thickness: toCanonicalMm(rawThickness, displayUnit),
        direction: draft.direction,
        joinType: draft.joinType,
      };
      return {
        ok: true,
        input: { kind: 'shell', ...optionalName, params },
        patch: { kind: 'shell', ...optionalName, params },
        preview: null,
      };
    }

    case 'boolean': {
      if (!hasUpstreamSolid(draft.targetFeatureId)) {
        return { ok: false, error: 'Select a base solid body' };
      }
      const seen = new Set<FeatureId>();
      const validToolIds: FeatureId[] = [];
      for (const toolId of draft.toolFeatureIds) {
        if (toolId === draft.targetFeatureId || seen.has(toolId)) {
          continue;
        }
        if (hasUpstreamSolid(toolId)) {
          seen.add(toolId);
          validToolIds.push(toolId);
        }
      }
      if (validToolIds.length === 0) {
        return { ok: false, error: 'Select at least one tool solid body' };
      }
      const params: BooleanFeatureParams = {
        operation: draft.operation,
        baseFeatureId: draft.targetFeatureId,
        toolFeatureIds: validToolIds,
        keepTools: draft.keepTools,
      };
      return {
        ok: true,
        input: { kind: 'boolean', ...optionalName, params },
        patch: { kind: 'boolean', ...optionalName, params },
        preview: null,
      };
    }
  }
}
