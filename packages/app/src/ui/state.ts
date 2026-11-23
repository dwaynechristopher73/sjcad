import {
  formatLength,
  fromCanonicalMm,
  type BoundingBox,
  type DisplayUnit,
  type DocumentEvaluation,
  type EvaluatedFeature,
  type FeatureId,
  type FeatureInput,
  type FeatureUpdatePatch,
  type PrimitiveKind,
  type StepSchema,
  type Vec3,
} from '@sjcad/kernel';
import type { SketchSessionSnapshot } from '../sketch/sketch-session.js';
import type { DisplayMode, PreviewPrimitive, WebGlStatus } from '../viewport/viewport.js';
import type { OriginPlaneVisibility } from '../viewport/reference-geometry.js';

export type AppStatus = 'loading' | 'ready' | 'error';
export type RibbonTab = 'solid' | 'sketch' | 'inspect' | 'export';
export type StepExportScope = 'visible' | 'selected';
export type SketchWorkbenchMode = 'inactive' | 'picking-plane' | 'editing';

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

export type LeftPanelMode =
  | { readonly kind: 'tree' }
  | {
      readonly kind: 'property-manager';
      readonly mode: 'create' | 'edit';
      readonly sessionKey: string;
      readonly featureId: FeatureId | null;
      readonly draft: PrimitiveDraft;
      readonly error: string | null;
    };

export interface StepExportStatus {
  readonly state: 'idle' | 'exporting' | 'valid' | 'error';
  readonly message: string;
  readonly bytes: number | null;
}

export interface WorkbenchState {
  readonly appStatus: AppStatus;
  readonly busy: boolean;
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
      readonly preview: PreviewPrimitive;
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

export function validateDraft(draft: PrimitiveDraft): DraftValidationResult {
  const ox = parseFinite('Origin X', draft.originX);
  if (typeof ox === 'string') return { ok: false, error: ox };
  const oy = parseFinite('Origin Y', draft.originY);
  if (typeof oy === 'string') return { ok: false, error: oy };
  const oz = parseFinite('Origin Z', draft.originZ);
  if (typeof oz === 'string') return { ok: false, error: oz };

  const origin: Vec3 = [ox, oy, oz];
  const trimmedName = draft.name.trim();
  const optionalName = trimmedName.length > 0 ? { name: trimmedName } : {};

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

export function createDraftFromFeature(feature: EvaluatedFeature): PrimitiveDraft | null {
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
    case 'sketch':
    case 'extrude':
    case 'revolve':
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
        feature.params.plane.kind === 'origin' ? feature.params.plane.plane : 'Face';
      return `${planeLabel} (${String(feature.profiles.length)} profiles, ${String(feature.solveResult.dof)} DOF)`;
    }
    case 'extrude': {
      const extentLabel =
        feature.params.extent.kind === 'through'
          ? `Through (${feature.params.extent.direction})`
          : `${formatLength(feature.params.extent.distance, unit)} (${feature.params.extent.kind})`;
      return `${feature.params.operation} · ${extentLabel}`;
    }
    case 'revolve': {
      const deg = Math.round((feature.params.angleRad * 180) / Math.PI);
      return `${feature.params.operation} · ${String(deg)}° (${feature.params.direction})`;
    }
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
