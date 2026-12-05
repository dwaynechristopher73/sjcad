import {
  evaluateParameterExpression,
  normalizeFeatureParameterBinding,
  ParameterError,
  type EvaluatedParameter,
  type FeatureParameterBinding,
  type ParameterDimensionKind,
} from '../parameters/index.js';
import type { SketchConstraint, SketchEntity } from '../sketch/sketch-schema.js';
import { normalizeDirectFaceEditParams } from '../features/direct-edit-schema.js';
import { normalizeSketch3DParams, type Sketch3DEntity } from '../sketch/sketch3d-schema.js';
import {
  cloneFeatureNode,
  normalizeBoxParams,
  normalizeChamferParams,
  normalizeCircularPatternParams,
  normalizeCylinderParams,
  normalizeDatumPlaneParams,
  normalizeDraftParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeHoleParams,
  normalizeLinearPatternParams,
  normalizeMirrorParams,
  normalizeMoldCompensationParams,
  normalizeMoveCopyBodyParams,
  normalizeRevolveParams,
  normalizeRibParams,
  normalizeScaleBodyParams,
  normalizeShellParams,
  normalizeSketchParams,
  normalizeSphereParams,
  normalizeSplitBodyParams,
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

function parseAxisIndexWithPrefix(targetPath: string, prefix: string): 0 | 1 | 2 | null {
  if (!targetPath.startsWith(prefix)) {
    return null;
  }
  const suffix = targetPath.slice(prefix.length);
  switch (suffix) {
    case '0':
    case 'x':
      return 0;
    case '1':
    case 'y':
      return 1;
    case '2':
    case 'z':
      return 2;
    default:
      return null;
  }
}

function parseAxis2IndexWithPrefix(targetPath: string, prefix: string): 0 | 1 | null {
  if (!targetPath.startsWith(prefix)) {
    return null;
  }
  const suffix = targetPath.slice(prefix.length);
  switch (suffix) {
    case '0':
    case 'x':
      return 0;
    case '1':
    case 'y':
      return 1;
    default:
      return null;
  }
}

function parseOriginAxisIndex(targetPath: string): 0 | 1 | 2 | null {
  return parseAxisIndexWithPrefix(targetPath, 'origin.');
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

type ParsedSketch3DTarget =
  | { readonly kind: 'helixScalar'; readonly entityId: string; readonly field: 'pitchMm' | 'heightMm' | 'radiusMm' }
  | { readonly kind: 'vec3'; readonly entityId: string; readonly field: 'start' | 'end' | 'mid' | 'origin'; readonly axis: 0 | 1 | 2 }
  | { readonly kind: 'point'; readonly entityId: string; readonly pointIndex: number; readonly axis: 0 | 1 | 2 };

function parseAxisToken(token: string): 0 | 1 | 2 | null {
  if (token === 'x' || token === '0') return 0;
  if (token === 'y' || token === '1') return 1;
  if (token === 'z' || token === '2') return 2;
  return null;
}

function parseSketch3DTargetPath(targetPath: string): ParsedSketch3DTarget | null {
  const scalarMatch = /^entity\.(.+)\.(pitchMm|heightMm|radiusMm)$/.exec(targetPath);
  if (scalarMatch !== null) {
    return {
      kind: 'helixScalar',
      entityId: scalarMatch[1]!,
      field: scalarMatch[2] as 'pitchMm' | 'heightMm' | 'radiusMm',
    };
  }
  const vecMatch = /^entity\.(.+)\.(start|end|mid|origin)\.(x|y|z|0|1|2)$/.exec(targetPath);
  if (vecMatch !== null) {
    const axis = parseAxisToken(vecMatch[3]!);
    if (axis !== null) {
      return {
        kind: 'vec3',
        entityId: vecMatch[1]!,
        field: vecMatch[2] as 'start' | 'end' | 'mid' | 'origin',
        axis,
      };
    }
  }
  const ptMatch = /^entity\.(.+)\.points\.(\d+)\.(x|y|z|0|1|2)$/.exec(targetPath);
  if (ptMatch !== null) {
    const axis = parseAxisToken(ptMatch[3]!);
    if (axis !== null) {
      return {
        kind: 'point',
        entityId: ptMatch[1]!,
        pointIndex: Number(ptMatch[2]),
        axis,
      };
    }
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

    case 'sketch3d': {
      const parsed = parseSketch3DTargetPath(targetPath);
      if (parsed === null) {
        break;
      }
      const entity = feature.params.entities.find((e) => e.id === parsed.entityId);
      if (entity === undefined) {
        throw new ParameterError(
          'INVALID_BINDING_TARGET',
          `Sketch3D "${feature.id}" has no entity with id "${parsed.entityId}"`,
        );
      }
      if (parsed.kind === 'helixScalar' && entity.kind === 'helix3d') {
        return 'length';
      }
      if (parsed.kind === 'vec3') {
        if (
          (entity.kind === 'line3d' && (parsed.field === 'start' || parsed.field === 'end')) ||
          (entity.kind === 'arc3d' &&
            (parsed.field === 'start' || parsed.field === 'mid' || parsed.field === 'end')) ||
          (entity.kind === 'helix3d' && parsed.field === 'origin')
        ) {
          return 'length';
        }
      }
      if (
        parsed.kind === 'point' &&
        (entity.kind === 'polyline3d' ||
          entity.kind === 'spline3d' ||
          entity.kind === 'curveOnSurface3d') &&
        parsed.pointIndex >= 0 &&
        parsed.pointIndex < entity.points.length
      ) {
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
      if (targetPath === 'extent.offsetMm' && feature.params.extent.kind === 'offsetFromFace') {
        return 'length';
      }
      if (targetPath === 'taperAngleRad') {
        return 'angle';
      }
      if (
        targetPath === 'thinFeature.wallThicknessMm' &&
        feature.params.thinFeature !== undefined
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
      if (targetPath === 'twistAngleRad') {
        return 'angle';
      }
      break;

    case 'hole':
      if (targetPath === 'diameter' || targetPath === 'depth') {
        return 'length';
      }
      if (
        (targetPath === 'counterbore.diameterMm' || targetPath === 'counterbore.depthMm') &&
        feature.params.counterbore !== undefined
      ) {
        return 'length';
      }
      if (
        targetPath === 'countersink.diameterMm' &&
        feature.params.countersink !== undefined
      ) {
        return 'length';
      }
      if (targetPath === 'countersink.angleRad' && feature.params.countersink !== undefined) {
        return 'angle';
      }
      if (targetPath === 'threadSpec.threadDepthMm' && feature.params.threadSpec !== undefined) {
        return 'length';
      }
      if (feature.params.placement.kind === 'plane2D') {
        if (
          targetPath === 'placement.plane.offset' ||
          parseAxis2IndexWithPrefix(targetPath, 'placement.center2D.') !== null
        ) {
          return 'length';
        }
      } else if (parseAxisIndexWithPrefix(targetPath, 'placement.origin.') !== null) {
        return 'length';
      }
      break;

    case 'draft':
      if (targetPath === 'angleRad') {
        return 'angle';
      }
      if (
        targetPath === 'neutralPlane.offset' &&
        feature.params.neutralPlane.kind !== 'explicit'
      ) {
        return 'length';
      }
      break;

    case 'rib':
      if (targetPath === 'thickness' || targetPath === 'depth') {
        return 'length';
      }
      break;

    case 'splitBody':
      if (targetPath === 'tool.plane.offset' && feature.params.tool.kind === 'planeRef') {
        return 'length';
      }
      break;

    case 'scaleBody':
      if (targetPath === 'factor') {
        return 'scalar';
      }
      if (
        Array.isArray(feature.params.anchor) &&
        parseAxisIndexWithPrefix(targetPath, 'anchor.') !== null
      ) {
        return 'length';
      }
      break;

    case 'mold_compensation':
      if (
        targetPath === 'customScaleUniform' ||
        targetPath === 'customScaleX' ||
        targetPath === 'customScaleY' ||
        targetPath === 'customScaleZ'
      ) {
        return 'scalar';
      }
      break;

    case 'moveCopyBody': {
      const tr = feature.params.transform;
      if (
        tr.kind === 'translation' &&
        parseAxisIndexWithPrefix(targetPath, 'transform.offsetMm.') !== null
      ) {
        return 'length';
      }
      if (tr.kind === 'rotation') {
        if (targetPath === 'transform.angleRad') {
          return 'angle';
        }
        if (parseAxisIndexWithPrefix(targetPath, 'transform.axisOrigin.') !== null) {
          return 'length';
        }
      }
      if (tr.kind === 'euler') {
        if (
          parseAxisIndexWithPrefix(targetPath, 'transform.translationMm.') !== null ||
          parseAxisIndexWithPrefix(targetPath, 'transform.pivotMm.') !== null
        ) {
          return 'length';
        }
        if (parseAxisIndexWithPrefix(targetPath, 'transform.rotationRad.') !== null) {
          return 'angle';
        }
      }
      break;
    }

    case 'directEdit': {
      const p = feature.params;
      if (p.operation === 'offsetFace' && targetPath === 'distanceMm') {
        return 'length';
      }
      if (
        p.operation === 'moveFaceTranslate' &&
        parseAxisIndexWithPrefix(targetPath, 'deltaMm.') !== null
      ) {
        return 'length';
      }
      if (p.operation === 'moveFaceRotate') {
        if (targetPath === 'angleRad') {
          return 'angle';
        }
        if (parseAxisIndexWithPrefix(targetPath, 'axisOriginMm.') !== null) {
          return 'length';
        }
      }
      break;
    }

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
      if (targetPath === 'taperAngleRad') {
        return {
          ...feature,
          params: normalizeExtrudeParams({
            ...feature.params,
            taperAngleRad: value,
          }),
        };
      }
      if (
        targetPath === 'thinFeature.wallThicknessMm' &&
        feature.params.thinFeature !== undefined
      ) {
        return {
          ...feature,
          params: normalizeExtrudeParams({
            ...feature.params,
            thinFeature: { ...feature.params.thinFeature, wallThicknessMm: value },
          }),
        };
      }
      const extent = feature.params.extent;
      const nextExtent =
        extent.kind === 'blind'
          ? { kind: 'blind' as const, distance: value, direction: extent.direction }
          : extent.kind === 'symmetric'
            ? { kind: 'symmetric' as const, distance: value }
            : extent.kind === 'offsetFromFace'
              ? { ...extent, offsetMm: value }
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
      if (targetPath === 'twistAngleRad') {
        return {
          ...feature,
          params: normalizeSweepParams({
            ...feature.params,
            twistAngleRad: value,
          }),
        };
      }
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

    case 'hole': {
      const params = feature.params;
      if (targetPath === 'diameter') {
        return { ...feature, params: normalizeHoleParams({ ...params, diameter: value }) };
      }
      if (targetPath === 'depth') {
        return { ...feature, params: normalizeHoleParams({ ...params, depth: value }) };
      }
      if (targetPath === 'counterbore.diameterMm' && params.counterbore !== undefined) {
        return {
          ...feature,
          params: normalizeHoleParams({
            ...params,
            counterbore: { ...params.counterbore, diameterMm: value },
          }),
        };
      }
      if (targetPath === 'counterbore.depthMm' && params.counterbore !== undefined) {
        return {
          ...feature,
          params: normalizeHoleParams({
            ...params,
            counterbore: { ...params.counterbore, depthMm: value },
          }),
        };
      }
      if (targetPath === 'countersink.diameterMm' && params.countersink !== undefined) {
        return {
          ...feature,
          params: normalizeHoleParams({
            ...params,
            countersink: { ...params.countersink, diameterMm: value },
          }),
        };
      }
      if (targetPath === 'countersink.angleRad' && params.countersink !== undefined) {
        return {
          ...feature,
          params: normalizeHoleParams({
            ...params,
            countersink: { ...params.countersink, angleRad: value },
          }),
        };
      }
      if (targetPath === 'threadSpec.threadDepthMm' && params.threadSpec !== undefined) {
        return {
          ...feature,
          params: normalizeHoleParams({
            ...params,
            threadSpec: { ...params.threadSpec, threadDepthMm: value },
          }),
        };
      }
      if (params.placement.kind === 'plane2D') {
        if (targetPath === 'placement.plane.offset') {
          return {
            ...feature,
            params: normalizeHoleParams({
              ...params,
              placement: {
                ...params.placement,
                plane: { ...params.placement.plane, offset: value },
              },
            }),
          };
        }
        const c2Idx = parseAxis2IndexWithPrefix(targetPath, 'placement.center2D.');
        if (c2Idx !== null) {
          const nextCenter: [number, number] = [
            params.placement.center2D[0],
            params.placement.center2D[1],
          ];
          nextCenter[c2Idx] = value;
          return {
            ...feature,
            params: normalizeHoleParams({
              ...params,
              placement: { ...params.placement, center2D: nextCenter },
            }),
          };
        }
      } else {
        const oIdx = parseAxisIndexWithPrefix(targetPath, 'placement.origin.');
        if (oIdx !== null) {
          const nextOrigin: [number, number, number] = [
            params.placement.origin[0],
            params.placement.origin[1],
            params.placement.origin[2],
          ];
          nextOrigin[oIdx] = value;
          return {
            ...feature,
            params: normalizeHoleParams({
              ...params,
              placement: { ...params.placement, origin: nextOrigin },
            }),
          };
        }
      }
      return feature;
    }

    case 'draft': {
      if (targetPath === 'angleRad') {
        return {
          ...feature,
          params: normalizeDraftParams({
            ...feature.params,
            angleRad: value,
          }),
        };
      }
      if (
        targetPath === 'neutralPlane.offset' &&
        feature.params.neutralPlane.kind !== 'explicit'
      ) {
        return {
          ...feature,
          params: normalizeDraftParams({
            ...feature.params,
            neutralPlane: { ...feature.params.neutralPlane, offset: value },
          }),
        };
      }
      return feature;
    }

    case 'rib':
      return {
        ...feature,
        params: normalizeRibParams({
          ...feature.params,
          thickness: targetPath === 'thickness' ? value : feature.params.thickness,
          ...(targetPath === 'depth' ? { depth: value } : {}),
        }),
      };

    case 'splitBody':
      if (targetPath === 'tool.plane.offset' && feature.params.tool.kind === 'planeRef') {
        return {
          ...feature,
          params: normalizeSplitBodyParams({
            ...feature.params,
            tool: {
              kind: 'planeRef',
              plane: { ...feature.params.tool.plane, offset: value },
            },
          }),
        };
      }
      return feature;

    case 'scaleBody': {
      if (targetPath === 'factor') {
        return {
          ...feature,
          params: normalizeScaleBodyParams({
            ...feature.params,
            factor: value,
          }),
        };
      }
      const aIdx = parseAxisIndexWithPrefix(targetPath, 'anchor.');
      if (aIdx !== null && Array.isArray(feature.params.anchor)) {
        const nextAnchor: [number, number, number] = [
          feature.params.anchor[0],
          feature.params.anchor[1],
          feature.params.anchor[2],
        ];
        nextAnchor[aIdx] = value;
        return {
          ...feature,
          params: normalizeScaleBodyParams({
            ...feature.params,
            anchor: nextAnchor,
          }),
        };
      }
      return feature;
    }

    case 'mold_compensation': {
      if (targetPath === 'customScaleUniform') {
        const nextScale: readonly [number, number, number] = [value, value, value];
        return {
          ...feature,
          params: normalizeMoldCompensationParams({
            ...feature.params,
            scaleMode: 'custom-isotropic',
            resolvedScale: nextScale,
            customScale: nextScale,
          }),
        };
      }
      const axisIndex: 0 | 1 | 2 | null =
        targetPath === 'customScaleX'
          ? 0
          : targetPath === 'customScaleY'
            ? 1
            : targetPath === 'customScaleZ'
              ? 2
              : null;
      if (axisIndex !== null) {
        const base = feature.params.customScale ?? feature.params.resolvedScale;
        const nextScale: [number, number, number] = [base[0], base[1], base[2]];
        nextScale[axisIndex] = value;
        const isUniform =
          Math.abs(nextScale[0] - nextScale[1]) <= 1e-12 &&
          Math.abs(nextScale[1] - nextScale[2]) <= 1e-12;
        return {
          ...feature,
          params: normalizeMoldCompensationParams({
            ...feature.params,
            scaleMode: isUniform ? 'custom-isotropic' : 'custom-anisotropic',
            resolvedScale: nextScale,
            customScale: nextScale,
          }),
        };
      }
      return feature;
    }

    case 'moveCopyBody': {
      const tr = feature.params.transform;
      if (tr.kind === 'translation') {
        const idx = parseAxisIndexWithPrefix(targetPath, 'transform.offsetMm.');
        if (idx !== null) {
          const nextOffset: [number, number, number] = [
            tr.offsetMm[0],
            tr.offsetMm[1],
            tr.offsetMm[2],
          ];
          nextOffset[idx] = value;
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { kind: 'translation', offsetMm: nextOffset },
            }),
          };
        }
      } else if (tr.kind === 'rotation') {
        if (targetPath === 'transform.angleRad') {
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { ...tr, angleRad: value },
            }),
          };
        }
        const idx = parseAxisIndexWithPrefix(targetPath, 'transform.axisOrigin.');
        if (idx !== null) {
          const nextOrigin: [number, number, number] = [
            tr.axisOrigin[0],
            tr.axisOrigin[1],
            tr.axisOrigin[2],
          ];
          nextOrigin[idx] = value;
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { ...tr, axisOrigin: nextOrigin },
            }),
          };
        }
      } else if (tr.kind === 'euler') {
        const tIdx = parseAxisIndexWithPrefix(targetPath, 'transform.translationMm.');
        if (tIdx !== null) {
          const cur = tr.translationMm ?? [0, 0, 0];
          const next: [number, number, number] = [cur[0], cur[1], cur[2]];
          next[tIdx] = value;
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { ...tr, translationMm: next },
            }),
          };
        }
        const rIdx = parseAxisIndexWithPrefix(targetPath, 'transform.rotationRad.');
        if (rIdx !== null) {
          const cur = tr.rotationRad ?? [0, 0, 0];
          const next: [number, number, number] = [cur[0], cur[1], cur[2]];
          next[rIdx] = value;
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { ...tr, rotationRad: next },
            }),
          };
        }
        const pIdx = parseAxisIndexWithPrefix(targetPath, 'transform.pivotMm.');
        if (pIdx !== null) {
          const cur = tr.pivotMm ?? [0, 0, 0];
          const next: [number, number, number] = [cur[0], cur[1], cur[2]];
          next[pIdx] = value;
          return {
            ...feature,
            params: normalizeMoveCopyBodyParams({
              ...feature.params,
              transform: { ...tr, pivotMm: next },
            }),
          };
        }
      }
      return feature;
    }

    case 'sketch3d': {
      const parsed = parseSketch3DTargetPath(targetPath);
      if (parsed === null) {
        return feature;
      }
      const nextEntities: Sketch3DEntity[] = feature.params.entities.map((entity) => {
        if (entity.id !== parsed.entityId) {
          return entity;
        }
        if (parsed.kind === 'helixScalar' && entity.kind === 'helix3d') {
          return { ...entity, [parsed.field]: value };
        }
        if (parsed.kind === 'vec3') {
          if (entity.kind === 'line3d' && (parsed.field === 'start' || parsed.field === 'end')) {
            const nextVec: [number, number, number] = [...entity[parsed.field]];
            nextVec[parsed.axis] = value;
            return { ...entity, [parsed.field]: nextVec };
          }
          if (
            entity.kind === 'arc3d' &&
            (parsed.field === 'start' || parsed.field === 'mid' || parsed.field === 'end')
          ) {
            const nextVec: [number, number, number] = [...entity[parsed.field]];
            nextVec[parsed.axis] = value;
            return { ...entity, [parsed.field]: nextVec };
          }
          if (entity.kind === 'helix3d' && parsed.field === 'origin') {
            const nextVec: [number, number, number] = [...entity.origin];
            nextVec[parsed.axis] = value;
            return { ...entity, origin: nextVec };
          }
        }
        if (
          parsed.kind === 'point' &&
          (entity.kind === 'polyline3d' ||
            entity.kind === 'spline3d' ||
            entity.kind === 'curveOnSurface3d') &&
          parsed.pointIndex >= 0 &&
          parsed.pointIndex < entity.points.length
        ) {
          const nextPoints = entity.points.map((pt, idx) => {
            if (idx !== parsed.pointIndex) return pt;
            const copy: [number, number, number] = [pt[0], pt[1], pt[2]];
            copy[parsed.axis] = value;
            return copy;
          });
          return { ...entity, points: nextPoints };
        }
        return entity;
      });
      return {
        ...feature,
        params: normalizeSketch3DParams({
          ...feature.params,
          entities: nextEntities,
        }),
      };
    }

    case 'directEdit': {
      const p = feature.params;
      if (p.operation === 'offsetFace' && targetPath === 'distanceMm') {
        return {
          ...feature,
          params: normalizeDirectFaceEditParams({
            ...p,
            distanceMm: value,
          }),
        };
      }
      if (p.operation === 'moveFaceTranslate') {
        const idx = parseAxisIndexWithPrefix(targetPath, 'deltaMm.');
        if (idx !== null) {
          const nextDelta: [number, number, number] = [p.deltaMm[0], p.deltaMm[1], p.deltaMm[2]];
          nextDelta[idx] = value;
          return {
            ...feature,
            params: normalizeDirectFaceEditParams({
              ...p,
              deltaMm: nextDelta,
            }),
          };
        }
      }
      if (p.operation === 'moveFaceRotate') {
        if (targetPath === 'angleRad') {
          return {
            ...feature,
            params: normalizeDirectFaceEditParams({
              ...p,
              angleRad: value,
            }),
          };
        }
        const idx = parseAxisIndexWithPrefix(targetPath, 'axisOriginMm.');
        if (idx !== null) {
          const nextOrigin: [number, number, number] = [
            p.axisOriginMm[0],
            p.axisOriginMm[1],
            p.axisOriginMm[2],
          ];
          nextOrigin[idx] = value;
          return {
            ...feature,
            params: normalizeDirectFaceEditParams({
              ...p,
              axisOriginMm: nextOrigin,
            }),
          };
        }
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
