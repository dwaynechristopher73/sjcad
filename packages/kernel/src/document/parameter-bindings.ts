import {
  evaluateParameterExpression,
  normalizeFeatureParameterBinding,
  ParameterError,
  type EvaluatedParameter,
  type FeatureParameterBinding,
  type ParameterDimensionKind,
} from '../parameters/index.js';
import type { SketchConstraint, SketchEntity } from '../sketch/sketch-schema.js';
import {
  cloneFeatureNode,
  normalizeBoxParams,
  normalizeChamferParams,
  normalizeCircularPatternParams,
  normalizeCylinderParams,
  normalizeDatumPlaneParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeLinearPatternParams,
  normalizeMirrorParams,
  normalizeRevolveParams,
  normalizeShellParams,
  normalizeSketchParams,
  normalizeSphereParams,
  normalizeSweepParams,
  type FeatureNode,
} from './feature-schema.js';

type ExpectedTargetDimension = 'length' | 'angle' | 'scalar';

function assertCompatibleTargetDimension(
  actual: ParameterDimensionKind,
  expected: ExpectedTargetDimension,
  featureId: string,
  targetPath: string,
): void {
  if (expected === 'scalar') {
    if (actual !== 'scalar') {
      throw new ParameterError(
        'UNIT_MISMATCH',
        `Binding "${featureId}.${targetPath}" expects a dimensionless scalar value, received "${actual}"`,
      );
    }
    return;
  }
  if (expected === 'length') {
    if (actual !== 'length' && actual !== 'scalar') {
      throw new ParameterError(
        'UNIT_MISMATCH',
        `Binding "${featureId}.${targetPath}" expects a length (mm) or scalar value, received "${actual}"`,
      );
    }
    return;
  }
  if (actual !== 'angle' && actual !== 'scalar') {
    throw new ParameterError(
      'UNIT_MISMATCH',
      `Binding "${featureId}.${targetPath}" expects an angle (rad) or scalar value, received "${actual}"`,
    );
  }
}

function parseOriginAxisIndex(targetPath: string): 0 | 1 | 2 | null {
  switch (targetPath) {
    case 'origin.0':
    case 'origin.x':
      return 0;
    case 'origin.1':
    case 'origin.y':
      return 1;
    case 'origin.2':
    case 'origin.z':
      return 2;
    default:
      return null;
  }
}

function parseSketchTargetPath(
  targetPath: string,
):
  | { readonly kind: 'planeOffset' }
  | { readonly kind: 'constraint'; readonly constraintId: string; readonly field: string }
  | { readonly kind: 'entity'; readonly entityId: string; readonly field: string }
  | null {
  if (targetPath === 'plane.offset') {
    return { kind: 'planeOffset' };
  }
  const constraintPrefix = 'sketch.constraint.';
  if (targetPath.startsWith(constraintPrefix)) {
    const rest = targetPath.slice(constraintPrefix.length);
    const lastDot = rest.lastIndexOf('.');
    if (lastDot <= 0 || lastDot === rest.length - 1) {
      return null;
    }
    return {
      kind: 'constraint',
      constraintId: rest.slice(0, lastDot),
      field: rest.slice(lastDot + 1),
    };
  }
  const entityPrefix = 'sketch.entity.';
  if (targetPath.startsWith(entityPrefix)) {
    const rest = targetPath.slice(entityPrefix.length);
    const lastDot = rest.lastIndexOf('.');
    if (lastDot <= 0 || lastDot === rest.length - 1) {
      return null;
    }
    return {
      kind: 'entity',
      entityId: rest.slice(0, lastDot),
      field: rest.slice(lastDot + 1),
    };
  }
  return null;
}

/**
 * Determine the expected dimensional kind for `(feature, targetPath)`, throwing
 * `ParameterError('INVALID_BINDING_TARGET', ...)` when the path does not target a valid
 * bindable numeric field on `feature`.
 */
export function getExpectedBindingDimension(
  feature: FeatureNode,
  targetPath: string,
): ExpectedTargetDimension {
  const originIdx = parseOriginAxisIndex(targetPath);

  switch (feature.kind) {
    case 'box':
      if (targetPath === 'width' || targetPath === 'depth' || targetPath === 'height' || originIdx !== null) {
        return 'length';
      }
      break;

    case 'cylinder':
      if (targetPath === 'radius' || targetPath === 'height' || originIdx !== null) {
        return 'length';
      }
      break;

    case 'sphere':
      if (targetPath === 'radius' || originIdx !== null) {
        return 'length';
      }
      break;

    case 'sketch': {
      const parsed = parseSketchTargetPath(targetPath);
      if (parsed === null) {
        break;
      }
      if (parsed.kind === 'planeOffset') {
        return 'length';
      }
      if (parsed.kind === 'constraint') {
        const constraint = feature.params.constraints.find((c) => c.id === parsed.constraintId);
        if (constraint === undefined) {
          throw new ParameterError(
            'INVALID_BINDING_TARGET',
            `Sketch "${feature.id}" has no constraint with id "${parsed.constraintId}"`,
          );
        }
        if (
          (constraint.kind === 'distance' ||
            constraint.kind === 'horizontalDistance' ||
            constraint.kind === 'verticalDistance' ||
            constraint.kind === 'radius' ||
            constraint.kind === 'diameter') &&
          parsed.field === 'value'
        ) {
          return 'length';
        }
        if (constraint.kind === 'angle' && (parsed.field === 'valueRad' || parsed.field === 'value')) {
          return 'angle';
        }
        if (constraint.kind === 'fix' && (parsed.field === 'x' || parsed.field === 'y')) {
          return 'length';
        }
        break;
      }
      const entity = feature.params.entities.find((e) => e.id === parsed.entityId);
      if (entity === undefined) {
        throw new ParameterError(
          'INVALID_BINDING_TARGET',
          `Sketch "${feature.id}" has no entity with id "${parsed.entityId}"`,
        );
      }
      if (entity.kind === 'point' && (parsed.field === 'x' || parsed.field === 'y')) {
        return 'length';
      }
      if ((entity.kind === 'circle' || entity.kind === 'arc') && parsed.field === 'radius') {
        return 'length';
      }
      break;
    }

    case 'extrude':
      if (
        targetPath === 'extent.distance' &&
        (feature.params.extent.kind === 'blind' || feature.params.extent.kind === 'symmetric')
      ) {
        return 'length';
      }
      break;

    case 'revolve':
      if (targetPath === 'angleRad') {
        return 'angle';
      }
      break;

    case 'fillet':
      if (targetPath === 'radius' && typeof feature.params.radius === 'number') {
        return 'length';
      }
      if (
        (targetPath === 'radius.start' || targetPath === 'radius.end') &&
        typeof feature.params.radius !== 'number'
      ) {
        return 'length';
      }
      break;

    case 'chamfer':
      if (
        targetPath === 'mode.distance' &&
        (feature.params.mode.kind === 'symmetric' || feature.params.mode.kind === 'distanceAngle')
      ) {
        return 'length';
      }
      if (
        (targetPath === 'mode.distance1' || targetPath === 'mode.distance2') &&
        feature.params.mode.kind === 'twoDistance'
      ) {
        return 'length';
      }
      if (targetPath === 'mode.angleRad' && feature.params.mode.kind === 'distanceAngle') {
        return 'angle';
      }
      break;

    case 'shell':
      if (targetPath === 'thickness') {
        return 'length';
      }
      break;

    case 'datumPlane':
      if (
        (targetPath === 'definition.offset' || targetPath === 'plane.offset') &&
        feature.params.definition.kind === 'offsetFromPlane'
      ) {
        return 'length';
      }
      if (
        targetPath === 'definition.normalizedParam' &&
        feature.params.definition.kind === 'normalToEdgeAtParam'
      ) {
        return 'scalar';
      }
      break;

    case 'mirror':
      if (targetPath === 'plane.offset') {
        return 'length';
      }
      break;

    case 'linearPattern':
      if (targetPath === 'spacing1' || targetPath === 'spacing2') {
        return 'length';
      }
      if (targetPath === 'count1' || targetPath === 'count2') {
        return 'scalar';
      }
      break;

    case 'circularPattern':
      if (targetPath === 'count') {
        return 'scalar';
      }
      if (
        targetPath === 'spacing.totalAngleRad' &&
        feature.params.spacing.kind === 'totalSpan'
      ) {
        return 'angle';
      }
      if (
        targetPath === 'spacing.stepAngleRad' &&
        feature.params.spacing.kind === 'stepAngle'
      ) {
        return 'angle';
      }
      break;

    case 'sweep':
      if (
        targetPath === 'law.endFactor' &&
        feature.params.law !== undefined &&
        feature.params.law.kind !== 'none'
      ) {
        return 'scalar';
      }
      break;

    case 'boolean':
    case 'datumAxis':
    case 'loft':
      break;
  }

  throw new ParameterError(
    'INVALID_BINDING_TARGET',
    `Unsupported parameter binding targetPath "${targetPath}" for feature "${feature.id}" (${feature.kind})`,
  );
}

/** Validate a single FeatureParameterBinding against its target feature and evaluated parameter table. */
export function validateFeatureParameterBinding(
  feature: FeatureNode,
  binding: FeatureParameterBinding,
  evaluatedParams: Readonly<Record<string, EvaluatedParameter>>,
): { readonly normalized: FeatureParameterBinding; readonly value: number } {
  const normalized = normalizeFeatureParameterBinding(binding);
  const expectedDim = getExpectedBindingDimension(feature, normalized.targetPath);
  const evaluated = evaluateParameterExpression(
    normalized.expression,
    evaluatedParams,
    `${feature.id}.${normalized.targetPath}`,
  );
  assertCompatibleTargetDimension(
    evaluated.dimension,
    expectedDim,
    feature.id,
    normalized.targetPath,
  );
  return { normalized, value: evaluated.value };
}

function applySingleBindingValue(feature: FeatureNode, targetPath: string, value: number): FeatureNode {
  const originIdx = parseOriginAxisIndex(targetPath);

  switch (feature.kind) {
    case 'box': {
      const nextOrigin: [number, number, number] = [
        feature.params.origin[0],
        feature.params.origin[1],
        feature.params.origin[2],
      ];
      if (originIdx !== null) {
        nextOrigin[originIdx] = value;
      }
      return {
        ...feature,
        params: normalizeBoxParams({
          width: targetPath === 'width' ? value : feature.params.width,
          depth: targetPath === 'depth' ? value : feature.params.depth,
          height: targetPath === 'height' ? value : feature.params.height,
          origin: nextOrigin,
        }),
      };
    }

    case 'cylinder': {
      const nextOrigin: [number, number, number] = [
        feature.params.origin[0],
        feature.params.origin[1],
        feature.params.origin[2],
      ];
      if (originIdx !== null) {
        nextOrigin[originIdx] = value;
      }
      return {
        ...feature,
        params: normalizeCylinderParams({
          radius: targetPath === 'radius' ? value : feature.params.radius,
          height: targetPath === 'height' ? value : feature.params.height,
          origin: nextOrigin,
        }),
      };
    }

    case 'sphere': {
      const nextOrigin: [number, number, number] = [
        feature.params.origin[0],
        feature.params.origin[1],
        feature.params.origin[2],
      ];
      if (originIdx !== null) {
        nextOrigin[originIdx] = value;
      }
      return {
        ...feature,
        params: normalizeSphereParams({
          radius: targetPath === 'radius' ? value : feature.params.radius,
          origin: nextOrigin,
        }),
      };
    }

    case 'sketch': {
      const parsed = parseSketchTargetPath(targetPath)!;
      if (parsed.kind === 'planeOffset') {
        return {
          ...feature,
          params: normalizeSketchParams({
            ...feature.params,
            plane: { ...feature.params.plane, offset: value },
          }),
        };
      }
      if (parsed.kind === 'constraint') {
        const nextConstraints: SketchConstraint[] = feature.params.constraints.map((c) => {
          if (c.id !== parsed.constraintId) {
            return c;
          }
          if (
            c.kind === 'distance' ||
            c.kind === 'horizontalDistance' ||
            c.kind === 'verticalDistance' ||
            c.kind === 'radius' ||
            c.kind === 'diameter'
          ) {
            return { ...c, value };
          }
          if (c.kind === 'angle') {
            return { ...c, valueRad: value };
          }
          if (c.kind === 'fix') {
            return parsed.field === 'x' ? { ...c, x: value } : { ...c, y: value };
          }
          return c;
        });
        return {
          ...feature,
          params: normalizeSketchParams({
            ...feature.params,
            constraints: nextConstraints,
          }),
        };
      }
      const nextEntities: SketchEntity[] = feature.params.entities.map((e) => {
        if (e.id !== parsed.entityId) {
          return e;
        }
        if (e.kind === 'point') {
          return parsed.field === 'x' ? { ...e, x: value } : { ...e, y: value };
        }
        if (e.kind === 'circle' || e.kind === 'arc') {
          return { ...e, radius: value };
        }
        return e;
      });
      return {
        ...feature,
        params: normalizeSketchParams({
          ...feature.params,
          entities: nextEntities,
        }),
      };
    }

    case 'extrude': {
      const extent = feature.params.extent;
      const nextExtent =
        extent.kind === 'blind'
          ? { kind: 'blind' as const, distance: value, direction: extent.direction }
          : extent.kind === 'symmetric'
            ? { kind: 'symmetric' as const, distance: value }
            : extent;
      return {
        ...feature,
        params: normalizeExtrudeParams({
          ...feature.params,
          extent: nextExtent,
        }),
      };
    }

    case 'revolve':
      return {
        ...feature,
        params: normalizeRevolveParams({
          ...feature.params,
          angleRad: value,
        }),
      };

    case 'fillet': {
      const curRadius = feature.params.radius;
      const nextRadius =
        typeof curRadius === 'number'
          ? value
          : targetPath === 'radius.start'
            ? { start: value, end: curRadius.end }
            : { start: curRadius.start, end: value };
      return {
        ...feature,
        params: normalizeFilletParams({
          ...feature.params,
          radius: nextRadius,
        }),
      };
    }

    case 'chamfer': {
      const mode = feature.params.mode;
      let nextMode = mode;
      if (mode.kind === 'symmetric') {
        nextMode = { kind: 'symmetric', distance: value };
      } else if (mode.kind === 'twoDistance') {
        nextMode =
          targetPath === 'mode.distance1'
            ? { ...mode, distance1: value }
            : { ...mode, distance2: value };
      } else {
        nextMode =
          targetPath === 'mode.distance'
            ? { ...mode, distance: value }
            : { ...mode, angleRad: value };
      }
      return {
        ...feature,
        params: normalizeChamferParams({
          ...feature.params,
          mode: nextMode,
        }),
      };
    }

    case 'shell':
      return {
        ...feature,
        params: normalizeShellParams({
          ...feature.params,
          thickness: value,
        }),
      };

    case 'datumPlane': {
      const def = feature.params.definition;
      if (def.kind === 'offsetFromPlane') {
        return {
          ...feature,
          params: normalizeDatumPlaneParams({
            definition: { ...def, offset: value },
          }),
        };
      }
      if (def.kind === 'normalToEdgeAtParam') {
        return {
          ...feature,
          params: normalizeDatumPlaneParams({
            definition: { ...def, normalizedParam: value },
          }),
        };
      }
      return feature;
    }

    case 'mirror':
      return {
        ...feature,
        params: normalizeMirrorParams({
          ...feature.params,
          plane: { ...feature.params.plane, offset: value },
        }),
      };

    case 'linearPattern':
      return {
        ...feature,
        params: {
          ...feature.params,
          spacing1: targetPath === 'spacing1' ? value : feature.params.spacing1,
          count1: targetPath === 'count1' ? value : feature.params.count1,
          ...(targetPath === 'spacing2' ? { spacing2: value } : {}),
          ...(targetPath === 'count2' ? { count2: value } : {}),
        },
      };

    case 'circularPattern': {
      let nextSpacing = feature.params.spacing;
      if (
        targetPath === 'spacing.totalAngleRad' &&
        feature.params.spacing.kind === 'totalSpan'
      ) {
        nextSpacing = { kind: 'totalSpan', totalAngleRad: value };
      } else if (
        targetPath === 'spacing.stepAngleRad' &&
        feature.params.spacing.kind === 'stepAngle'
      ) {
        nextSpacing = { kind: 'stepAngle', stepAngleRad: value };
      }
      return {
        ...feature,
        params: normalizeCircularPatternParams({
          ...feature.params,
          count: targetPath === 'count' ? value : feature.params.count,
          spacing: nextSpacing,
        }),
      };
    }

    case 'sweep': {
      const law = feature.params.law;
      if (law !== undefined && law.kind !== 'none') {
        return {
          ...feature,
          params: normalizeSweepParams({
            ...feature.params,
            law: { kind: law.kind, endFactor: value },
          }),
        };
      }
      return feature;
    }

    case 'boolean':
    case 'datumAxis':
    case 'loft':
      return feature;
  }
}

/**
 * Resolve all parameter bindings targeting `feature` into an effective normalized `FeatureNode`.
 * Fast-paths to returning `feature` directly (zero allocations) when `bindings` is empty.
 */
export function resolveFeatureWithBindings(
  feature: FeatureNode,
  bindings: readonly FeatureParameterBinding[],
  evaluatedParams: Readonly<Record<string, EvaluatedParameter>>,
): FeatureNode {
  if (bindings.length === 0) {
    return feature;
  }
  let resolved = cloneFeatureNode(feature);
  for (const binding of bindings) {
    const { normalized, value } = validateFeatureParameterBinding(
      resolved,
      binding,
      evaluatedParams,
    );
    resolved = applySingleBindingValue(resolved, normalized.targetPath, value);
  }
  if (resolved.kind === 'linearPattern') {
    return {
      ...resolved,
      params: normalizeLinearPatternParams(resolved.params),
    };
  }
  return resolved;
}
