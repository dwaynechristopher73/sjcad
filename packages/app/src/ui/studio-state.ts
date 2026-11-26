/**
 * Pure TypeScript state, validation & formatting helpers for the M4-UI Studio Drawers.
 * Zero runtime imports from `@sjcad/leather` or `@sjcad/interchange` (Single-Side Worker Import Guard).
 */

import {
  evaluateParameterTable,
  getValidFeatureReorderRange,
  PARAMETER_UNIT_SUFFIXES,
  validateParameterName,
  type DocumentEvaluation,
  type EvaluatedFeature,
  type EvaluatedParameter,
  type FeatureId,
  type ParameterUnit,
} from '@sjcad/kernel';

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

/**
 * Evaluate the active document's parameter table cleanly for display in the `Parameters (fx)` drawer.
 */
export function buildParameterRows(
  evaluation: DocumentEvaluation | null,
): {
  readonly rows: readonly ParameterRowSummary[];
  readonly tableError: string | null;
} {
  const specs = evaluation?.state.parameters ?? [];
  if (specs.length === 0) {
    return { rows: [], tableError: null };
  }
  try {
    const table = evaluateParameterTable(specs);
    const rows: ParameterRowSummary[] = specs.map((spec) => {
      const evaluated = table.values[spec.name];
      if (evaluated === undefined) {
        return {
          name: spec.name,
          expression: spec.expression,
          unit: spec.unit,
          evaluatedValue: null,
          dimension: null,
          formattedCanonical: '—',
          error: 'Not evaluated',
        };
      }
      return {
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: evaluated.value,
        dimension: evaluated.dimension,
        formattedCanonical: formatCanonicalParameterValue(evaluated),
        error: null,
      };
    });
    return { rows, tableError: null };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      rows: specs.map((spec) => ({
        name: spec.name,
        expression: spec.expression,
        unit: spec.unit,
        evaluatedValue: null,
        dimension: null,
        formattedCanonical: 'ERR',
        error: message,
      })),
      tableError: message,
    };
  }
}

/**
 * Validate parameter form input before sending `SET_PARAMETER` to the worker.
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
  try {
    validateParameterName(name);
  } catch (error: unknown) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
  if (expression.length === 0) {
    return { ok: false, error: 'Parameter expression is required (e.g. 35 mm or W * 1.2)' };
  }
  return { ok: true, name, expression };
}

/**
 * Compute valid dependency-safe timeline reorder bounds for a feature in `evaluation`.
 */
export function computeReorderRangeSummary(
  evaluation: DocumentEvaluation | null,
  featureId: FeatureId | null,
): ReorderRangeSummary | null {
  if (evaluation === null || featureId === null) {
    return null;
  }
  const features = evaluation.state.features;
  const currentIndex = features.findIndex((f) => f.id === featureId);
  if (currentIndex === -1) {
    return null;
  }
  try {
    const [minTargetIndex, maxTargetIndex] = getValidFeatureReorderRange(features, featureId);
    return {
      featureId,
      currentIndex,
      minTargetIndex,
      maxTargetIndex,
      canMoveEarlier: currentIndex > minTargetIndex,
      canMoveLater: currentIndex < maxTargetIndex,
    };
  } catch {
    return null;
  }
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
