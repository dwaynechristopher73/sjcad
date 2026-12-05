/**
 * Pure TypeScript state, validation & formatting helpers for the M4-UI Studio Drawers.
 * Zero runtime imports from `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/assembly`,
 * or `@sjcad/kernel` root barrel (Extended Single-Side Worker Import Guard).
 */

import type {
  DocumentEvaluation,
  EvaluatedFeature,
  EvaluatedParameter,
  FeatureId,
  ParameterUnit,
} from '@sjcad/kernel';
import {
  BUILTIN_CONSTANTS,
  BUILTIN_FUNCTION_NAMES,
  PARAMETER_UNIT_SUFFIXES,
} from '@sjcad/kernel/parameter-types';
import type { WorkerEvaluatedParameterRow } from '../worker/protocol.js';

export type StudioDrawerTab = 'params' | 'unroll' | 'leather' | 'export2d';

export interface BindableFieldOption {
  readonly targetPath: string;
  readonly label: string;
  readonly dimension: 'length' | 'angle' | 'scalar';
}

export interface ParameterRowSummary {
  readonly name: string;
  readonly expression: string;
  readonly unit: ParameterUnit | undefined;
  readonly evaluatedValue: number | null;
  readonly dimension: 'length' | 'angle' | 'scalar' | null;
  readonly formattedCanonical: string;
  readonly error: string | null;
}

export interface ReorderRangeSummary {
  readonly featureId: FeatureId;
  readonly currentIndex: number;
  readonly minTargetIndex: number;
  readonly maxTargetIndex: number;
  readonly canMoveEarlier: boolean;
  readonly canMoveLater: boolean;
}

export const SUPPORTED_PARAMETER_UNITS: readonly ParameterUnit[] = [
  ...(Array.from(PARAMETER_UNIT_SUFFIXES) as ParameterUnit[]),
  'scalar',
];

/**
 * List bindable numeric target paths for a given evaluated feature.
 * Mirrors `@sjcad/kernel` `getExpectedBindingDimension` for interactive binding UI.
 */
export function listBindableFieldsForFeature(
  feature: EvaluatedFeature,
): readonly BindableFieldOption[] {
  switch (feature.kind) {
    case 'box':
      return [
        { targetPath: 'width', label: 'Width (X)', dimension: 'length' },
        { targetPath: 'depth', label: 'Depth (Y)', dimension: 'length' },
        { targetPath: 'height', label: 'Height (Z)', dimension: 'length' },
        { targetPath: 'origin.x', label: 'Origin X', dimension: 'length' },
        { targetPath: 'origin.y', label: 'Origin Y', dimension: 'length' },
        { targetPath: 'origin.z', label: 'Origin Z', dimension: 'length' },
      ];
    case 'cylinder':
      return [
        { targetPath: 'radius', label: 'Radius', dimension: 'length' },
        { targetPath: 'height', label: 'Height (Z)', dimension: 'length' },
        { targetPath: 'origin.x', label: 'Origin X', dimension: 'length' },
        { targetPath: 'origin.y', label: 'Origin Y', dimension: 'length' },
        { targetPath: 'origin.z', label: 'Origin Z', dimension: 'length' },
      ];
    case 'sphere':
      return [
        { targetPath: 'radius', label: 'Radius', dimension: 'length' },
        { targetPath: 'origin.x', label: 'Origin X', dimension: 'length' },
        { targetPath: 'origin.y', label: 'Origin Y', dimension: 'length' },
        { targetPath: 'origin.z', label: 'Origin Z', dimension: 'length' },
      ];
    case 'extrude':
      if (feature.params.extent.kind === 'blind' || feature.params.extent.kind === 'symmetric') {
        return [{ targetPath: 'extent.distance', label: 'Extrude Distance', dimension: 'length' }];
      }
      return [];
    case 'revolve':
      return [{ targetPath: 'angleRad', label: 'Revolve Angle', dimension: 'angle' }];
    case 'fillet':
      return typeof feature.params.radius === 'number'
        ? [{ targetPath: 'radius', label: 'Fillet Radius', dimension: 'length' }]
        : [
            { targetPath: 'radius.start', label: 'Start Radius', dimension: 'length' },
            { targetPath: 'radius.end', label: 'End Radius', dimension: 'length' },
          ];
    case 'chamfer':
      if (feature.params.mode.kind === 'symmetric') {
        return [{ targetPath: 'mode.distance', label: 'Chamfer Distance', dimension: 'length' }];
      }
      if (feature.params.mode.kind === 'twoDistance') {
        return [
          { targetPath: 'mode.distance1', label: 'Distance 1', dimension: 'length' },
          { targetPath: 'mode.distance2', label: 'Distance 2', dimension: 'length' },
        ];
      }
      return [
        { targetPath: 'mode.distance', label: 'Distance', dimension: 'length' },
        { targetPath: 'mode.angleRad', label: 'Angle', dimension: 'angle' },
      ];
    case 'shell':
      return [{ targetPath: 'thickness', label: 'Wall Thickness', dimension: 'length' }];
    case 'datumPlane':
      if (feature.params.definition.kind === 'offsetFromPlane') {
        return [{ targetPath: 'definition.offset', label: 'Plane Offset', dimension: 'length' }];
      }
      if (feature.params.definition.kind === 'normalToEdgeAtParam') {
        return [{ targetPath: 'definition.normalizedParam', label: 'Edge Param', dimension: 'scalar' }];
      }
      return [];
    case 'linearPattern':
      return [
        { targetPath: 'spacing1', label: 'Spacing 1', dimension: 'length' },
        { targetPath: 'count1', label: 'Count 1', dimension: 'scalar' },
      ];
    case 'circularPattern':
      return [{ targetPath: 'count', label: 'Instance Count', dimension: 'scalar' }];
    case 'sketch3d': {
      const opts: BindableFieldOption[] = [];
      for (const e of feature.params.entities) {
        if (e.kind === 'helix3d') {
          opts.push(
            { targetPath: `entity.${e.id}.pitchMm`, label: `${e.id} Pitch`, dimension: 'length' },
            { targetPath: `entity.${e.id}.heightMm`, label: `${e.id} Height`, dimension: 'length' },
            { targetPath: `entity.${e.id}.radiusMm`, label: `${e.id} Radius`, dimension: 'length' },
          );
        } else if (e.kind === 'line3d' || e.kind === 'arc3d') {
          for (const field of e.kind === 'arc3d' ? (['start', 'mid', 'end'] as const) : (['start', 'end'] as const)) {
            for (const ax of ['x', 'y', 'z'] as const) {
              opts.push({
                targetPath: `entity.${e.id}.${field}.${ax}`,
                label: `${e.id} ${field}.${ax.toUpperCase()}`,
                dimension: 'length',
              });
            }
          }
        } else {
          e.points.forEach((_, idx) => {
            for (const ax of ['x', 'y', 'z'] as const) {
              opts.push({
                targetPath: `entity.${e.id}.points.${String(idx)}.${ax}`,
                label: `${e.id} P${String(idx + 1)}.${ax.toUpperCase()}`,
                dimension: 'length',
              });
            }
          });
        }
      }
      return opts;
    }
    case 'directEdit': {
      const p = feature.params;
      if (p.operation === 'offsetFace') {
        return [{ targetPath: 'distanceMm', label: 'Offset Distance', dimension: 'length' }];
      }
      if (p.operation === 'moveFaceTranslate') {
        return [
          { targetPath: 'deltaMm.x', label: 'Delta X', dimension: 'length' },
          { targetPath: 'deltaMm.y', label: 'Delta Y', dimension: 'length' },
          { targetPath: 'deltaMm.z', label: 'Delta Z', dimension: 'length' },
        ];
      }
      if (p.operation === 'moveFaceRotate') {
        return [
          { targetPath: 'axisOriginMm.x', label: 'Pivot X', dimension: 'length' },
          { targetPath: 'axisOriginMm.y', label: 'Pivot Y', dimension: 'length' },
          { targetPath: 'axisOriginMm.z', label: 'Pivot Z', dimension: 'length' },
          { targetPath: 'angleRad', label: 'Rotation Angle', dimension: 'angle' },
        ];
      }
      return [];
    }
    default:
      return [];
  }
}

export function formatCanonicalParameterValue(param: EvaluatedParameter): string {
  if (param.dimension === 'length') {
    return `${param.value.toFixed(3).replace(/\.?0+$/, '')} mm`;
  }
  if (param.dimension === 'angle') {
    const deg = (param.value * 180) / Math.PI;
    return `${deg.toFixed(2).replace(/\.?0+$/, '')}° (${param.value.toFixed(4)} rad)`;
  }
  return param.value.toFixed(4).replace(/\.?0+$/, '');
}

const PARAMETER_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/**
 * Resolve the active document's parameter rows for display in the `Parameters (fx)` drawer.
 * Consumes worker-evaluated rows from `EVALUATED` responses (zero main-thread kernel evaluator import).
 */
export function buildParameterRows(
  evaluation: DocumentEvaluation | null,
  workerEvaluatedParameters?: readonly WorkerEvaluatedParameterRow[] | undefined,
  workerTableError?: string | null | undefined,
): {
  readonly rows: readonly ParameterRowSummary[];
  readonly tableError: string | null;
} {
  const specs = evaluation?.state.parameters ?? [];
  if (specs.length === 0) {
    return { rows: [], tableError: null };
  }
  if (workerEvaluatedParameters !== undefined && workerEvaluatedParameters.length > 0) {
    const byName = new Map(workerEvaluatedParameters.map((row) => [row.name, row]));
    const rows: ParameterRowSummary[] = specs.map((spec) => {
      const evaluated = byName.get(spec.name);
      if (evaluated !== undefined) {
        return evaluated;
      }
      return {
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: null,
        dimension: null,
        formattedCanonical: '—',
        error: 'Not evaluated',
      };
    });
    return { rows, tableError: workerTableError ?? null };
  }
  if (workerTableError !== undefined && workerTableError !== null) {
    return {
      rows: specs.map((spec) => ({
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: null,
        dimension: null,
        formattedCanonical: 'ERR',
        error: workerTableError,
      })),
      tableError: workerTableError,
    };
  }
  return {
    rows: specs.map((spec) => ({
      name: spec.name,
      expression: spec.expression,
      unit: spec.unit,
      evaluatedValue: null,
      dimension: null,
      formattedCanonical: '—',
      error: null,
    })),
    tableError: null,
  };
}

/**
 * Validate parameter form input before sending `SET_PARAMETER` to the worker.
 * Lightweight local syntax/reserved-name check; `cad.worker.ts` remains authoritative on commit.
 */
export function validateParameterDraftInput(
  rawName: string,
  rawExpression: string,
): { readonly ok: true; readonly name: string; readonly expression: string } | { readonly ok: false; readonly error: string } {
  const name = rawName.trim();
  const expression = rawExpression.trim();
  if (name.length === 0) {
    return { ok: false, error: 'Parameter name is required (e.g. W, H, belt_width)' };
  }
  if (!PARAMETER_NAME_PATTERN.test(name)) {
    return {
      ok: false,
      error: `Invalid parameter name "${name}": must match /^[A-Za-z_][A-Za-z0-9_]*$/`,
    };
  }
  if (Object.prototype.hasOwnProperty.call(BUILTIN_CONSTANTS, name)) {
    return {
      ok: false,
      error: `Parameter name "${name}" conflicts with built-in constant "${name}"`,
    };
  }
  if (BUILTIN_FUNCTION_NAMES.has(name)) {
    return {
      ok: false,
      error: `Parameter name "${name}" conflicts with built-in function "${name}"`,
    };
  }
  if (expression.length === 0) {
    return { ok: false, error: 'Parameter expression is required (e.g. 35 mm or W * 1.2)' };
  }
  return { ok: true, name, expression };
}

/**
 * Compute valid dependency-safe timeline reorder bounds for a feature in `evaluation`,
 * reading worker-computed ranges from `EVALUATED` responses.
 */
export function computeReorderRangeSummary(
  evaluation: DocumentEvaluation | null,
  featureId: FeatureId | null,
  reorderRangesByFeature?: Readonly<Record<FeatureId, readonly [number, number]>> | undefined,
): ReorderRangeSummary | null {
  if (evaluation === null || featureId === null) {
    return null;
  }
  const features = evaluation.state.features;
  const currentIndex = features.findIndex((f) => f.id === featureId);
  if (currentIndex === -1) {
    return null;
  }
  const range = reorderRangesByFeature?.[featureId];
  const minTargetIndex = range !== undefined ? range[0] : 0;
  const maxTargetIndex = range !== undefined ? range[1] : Math.max(0, features.length - 1);
  return {
    featureId,
    currentIndex,
    minTargetIndex,
    maxTargetIndex,
    canMoveEarlier: currentIndex > minTargetIndex,
    canMoveLater: currentIndex < maxTargetIndex,
  };
}

/**
 * Parse an optional Clicker-Die tonnage factor string (`tons/in`) under strict Zero-Fabrication:
 * blank input returns `{ ok: true, value: null }` (never a fabricated default);
 * non-positive or non-numeric input returns `{ ok: false, error }`.
 */
export function parseOptionalTonnageFactorInput(
  raw: string,
):
  | { readonly ok: true; readonly value: number | null }
  | { readonly ok: false; readonly error: string } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: null };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return {
      ok: false,
      error: 'Tonnage factor must be blank (unknown_factor) or a positive finite number (tons/in).',
    };
  }
  return { ok: true, value: parsed };
}
