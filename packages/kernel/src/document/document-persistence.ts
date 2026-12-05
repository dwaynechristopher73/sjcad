import { isPrecisionProfileId } from '../precision/precision-profile.js';
import {
  CURRENT_DOCUMENT_SCHEMA_VERSION,
  normalizeBooleanParams,
  normalizeBoxParams,
  normalizeChamferParams,
  normalizeCircularPatternParams,
  normalizeCylinderParams,
  normalizeDatumAxisParams,
  normalizeDatumPlaneParams,
  normalizeDraftParams,
  normalizeExtrudeParams,
  normalizeFilletParams,
  normalizeHoleParams,
  normalizeLinearPatternParams,
  normalizeLoftParams,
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
  type BooleanFeatureParams,
  type ChamferFeatureParams,
  type CircularPatternFeatureParams,
  type DatumAxisFeatureParams,
  type DatumPlaneFeatureParams,
  type DocumentState,
  type DraftFeatureParams,
  type ExtrudeFeatureParams,
  type FeatureKind,
  type FeatureNode,
  type FilletFeatureParams,
  type HoleFeatureParams,
  type KindSequenceCounters,
  type LinearPatternFeatureParams,
  type LoftFeatureParams,
  type MirrorFeatureParams,
  type MoldCompensationFeatureParams,
  type MoveCopyBodyFeatureParams,
  type RevolveFeatureParams,
  type RibFeatureParams,
  type ScaleBodyFeatureParams,
  type ShellFeatureParams,
  type SketchFeatureParams,
  type SplitBodyFeatureParams,
  type SweepFeatureParams,
} from './feature-schema.js';
import type { BoxParams, CylinderParams, SphereParams } from '../port/brep-kernel.js';
import {
  normalizeDirectFaceEditParams,
  type DirectFaceEditFeatureParams,
} from '../features/direct-edit-schema.js';
import {
  normalizeSketch3DParams,
  type Sketch3DFeatureParams,
} from '../sketch/sketch3d-schema.js';
import {
  cloneConfigurationTable,
  evaluateParameterTable,
  isParameterUnit,
  normalizeFeatureParameterBinding,
  normalizeUserParameterSpec,
  validateConfigurationRow,
  type DocumentConfigurationRow,
  type DocumentConfigurationTable,
  type FeatureParameterBinding,
  type ParameterTableEvaluation,
  type ParameterUnit,
  type UserParameterSpec,
} from '../parameters/index.js';
import { validateFeatureParameterBinding } from './parameter-bindings.js';

/** Canonical versioned serialization envelope for `.sjcad.json` files (zero volatile timestamps). */
export interface SerializedDocumentEnvelope {
  readonly format: 'sjcad-document';
  readonly schemaVersion: number;
  readonly document: DocumentState;
}

/** Structured error codes for document parsing, validation, and schema migration failures. */
export type DocumentMigrationErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_SCHEMA'
  | 'UNSUPPORTED_FUTURE_VERSION'
  | 'MIGRATION_FAILED';

/** Options for constructing a DocumentMigrationError. */
export interface DocumentMigrationErrorOptions {
  readonly sourceVersion?: number | undefined;
  readonly targetVersion?: number | undefined;
  readonly cause?: unknown;
}

/** Structured error raised when deserializing, validating, or migrating a persisted SJ Cad file. */
export class DocumentMigrationError extends Error {
  readonly code: DocumentMigrationErrorCode;
  readonly sourceVersion?: number | undefined;
  readonly targetVersion?: number | undefined;

  constructor(
    code: DocumentMigrationErrorCode,
    message: string,
    options?: DocumentMigrationErrorOptions,
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'DocumentMigrationError';
    this.code = code;
    this.sourceVersion = options?.sourceVersion;
    this.targetVersion = options?.targetVersion;
  }
}

/** Pure forward migration step upgrading a serialized document record from version `v` to `v + 1`. */
export type DocumentMigrator = (
  payload: Record<string, unknown>,
) => Record<string, unknown>;

const REQUIRED_KIND_SEQUENCE_KEYS = [
  'box',
  'cylinder',
  'sphere',
  'sketch',
  'extrude',
  'revolve',
  'fillet',
  'chamfer',
  'shell',
  'boolean',
  'datumPlane',
  'datumAxis',
  'mirror',
  'linearPattern',
  'circularPattern',
  'loft',
  'sweep',
] as const;

const OPTIONAL_KIND_SEQUENCE_KEYS = [
  'hole',
  'draft',
  'rib',
  'splitBody',
  'scaleBody',
  'moveCopyBody',
  'mold_compensation',
  'sketch3d',
  'directEdit',
] as const;

const ALL_FEATURE_KINDS: readonly FeatureKind[] = [
  ...REQUIRED_KIND_SEQUENCE_KEYS,
  ...OPTIONAL_KIND_SEQUENCE_KEYS,
];

const FEATURE_KIND_SET = new Set<string>(ALL_FEATURE_KINDS);
const ORIGIN_PLANES = new Set<string>(['XY', 'XZ', 'YZ']);
const BOOLEAN_OPERATIONS = new Set<string>(['new', 'join', 'cut', 'intersect']);
const STANDALONE_BOOLEAN_OPS = new Set<string>(['union', 'subtract', 'intersect']);
const EXTRUDE_BLIND_DIRS = new Set<string>(['normal', 'reverse']);
const EXTRUDE_THROUGH_DIRS = new Set<string>(['normal', 'reverse', 'both']);
const REVOLVE_DIRS = new Set<string>(['positive', 'negative', 'symmetric']);
const SHELL_DIRS = new Set<string>(['inward', 'outward']);
const SHELL_JOIN_TYPES = new Set<string>(['arc', 'intersection']);
const MIRROR_OPS = new Set<string>(['new', 'join']);
const PATTERN_MODES = new Set<string>(['bodies', 'fuse']);
const SWEEP_MODES = new Set<string>(['fixed', 'frenet', 'fixedUp', 'parallel', 'auxiliary']);
const SWEEP_GUIDE_CONTACTS = new Set<string>(['none', 'contact', 'contactOnBorder']);
const SWEEP_TRANSITIONS = new Set<string>(['transformed', 'rightCorner', 'roundCorner']);
const SWEEP_LAW_KINDS = new Set<string>(['none', 'linear', 'sCurve']);
const THIN_WALL_SIDES = new Set<string>(['inward', 'outward', 'midplane']);
const OFFSET_2D_JOIN_TYPES = new Set<string>(['arc', 'intersection']);
const HOLE_KINDS = new Set<string>(['simple', 'counterbore', 'countersink']);
const HOLE_THREAD_MODES = new Set<string>(['cosmetic', 'modeled']);
const RIB_DIRECTION_MODES = new Set<string>(['normal', 'parallel']);
const RIB_SIDE_MODES = new Set<string>(['left', 'right', 'both']);
const SPLIT_KEEP_SIDES = new Set<string>(['both', 'positive', 'negative']);
const SKETCH_ENTITY_KINDS = new Set<string>(['point', 'line', 'circle', 'arc']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isPositiveInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1;
}

function assertPlaneRefShape(plane: unknown, context: string): void {
  if (!isPlainRecord(plane)) {
    throw new RangeError(`${context} plane reference must be an object`);
  }
  const kind = plane['kind'];
  if (kind === 'origin') {
    if (typeof plane['plane'] !== 'string' || !ORIGIN_PLANES.has(plane['plane'])) {
      throw new RangeError(`${context} origin plane must be one of XY, XZ, YZ`);
    }
    return;
  }
  if (kind === 'datumPlane') {
    if (typeof plane['datumFeatureId'] !== 'string') {
      throw new RangeError(`${context} datumPlane reference requires string datumFeatureId`);
    }
    return;
  }
  if (kind === 'planarFace') {
    if (typeof plane['sourceFeatureId'] !== 'string' || !isPlainRecord(plane['face'])) {
      throw new RangeError(`${context} planarFace reference requires sourceFeatureId and face`);
    }
    return;
  }
  throw new RangeError(`${context} has invalid plane reference kind "${String(kind)}"`);
}

function assertVec3Array(value: unknown, label: string): void {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new RangeError(`${label} must be a 3-element coordinate tuple`);
  }
}

function assertVec2Array(value: unknown, label: string): void {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new RangeError(`${label} must be a 2-element coordinate tuple`);
  }
}

function assertStringArrayIfDefined(value: unknown, label: string): void {
  if (value === undefined) {
    return;
  }
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
    throw new RangeError(`${label} must be an array of strings`);
  }
}

function assertFeatureParamsRuntimeShape(kind: FeatureKind, params: Record<string, unknown>, id: string): void {
  switch (kind) {
    case 'box':
    case 'cylinder':
    case 'sphere':
      if (params['origin'] !== undefined) {
        assertVec3Array(params['origin'], `Feature "${id}" origin`);
      }
      return;

    case 'sketch': {
      assertPlaneRefShape(params['plane'], `Sketch "${id}"`);
      if (!Array.isArray(params['entities']) || !Array.isArray(params['constraints'])) {
        throw new RangeError(`Sketch "${id}" requires entities and constraints arrays`);
      }
      for (const ent of params['entities']) {
        if (
          !isPlainRecord(ent) ||
          typeof ent['id'] !== 'string' ||
          typeof ent['kind'] !== 'string' ||
          !SKETCH_ENTITY_KINDS.has(ent['kind']) ||
          typeof ent['construction'] !== 'boolean'
        ) {
          throw new RangeError(`Sketch "${id}" contains an invalid sketch entity`);
        }
      }
      for (const con of params['constraints']) {
        if (
          !isPlainRecord(con) ||
          typeof con['id'] !== 'string' ||
          typeof con['kind'] !== 'string'
        ) {
          throw new RangeError(`Sketch "${id}" contains an invalid sketch constraint`);
        }
      }
      return;
    }

    case 'extrude': {
      if (typeof params['sketchFeatureId'] !== 'string') {
        throw new RangeError(`Extrude "${id}" requires string sketchFeatureId`);
      }
      if (typeof params['operation'] !== 'string' || !BOOLEAN_OPERATIONS.has(params['operation'])) {
        throw new RangeError(`Extrude "${id}" has invalid boolean operation`);
      }
      const extent = params['extent'];
      if (!isPlainRecord(extent) || typeof extent['kind'] !== 'string') {
        throw new RangeError(`Extrude "${id}" requires an extent object`);
      }
      if (extent['kind'] === 'blind') {
        if (
          typeof extent['direction'] !== 'string' ||
          !EXTRUDE_BLIND_DIRS.has(extent['direction'])
        ) {
          throw new RangeError(`Extrude "${id}" blind extent has invalid direction`);
        }
      } else if (extent['kind'] === 'through') {
        if (
          typeof extent['direction'] !== 'string' ||
          !EXTRUDE_THROUGH_DIRS.has(extent['direction'])
        ) {
          throw new RangeError(`Extrude "${id}" through extent has invalid direction`);
        }
      } else if (extent['kind'] === 'upToFace') {
        if (typeof extent['targetFeatureId'] !== 'string' || !isPlainRecord(extent['face'])) {
          throw new RangeError(`Extrude "${id}" upToFace extent requires targetFeatureId and face`);
        }
        if (
          extent['direction'] !== undefined &&
          (typeof extent['direction'] !== 'string' || !EXTRUDE_BLIND_DIRS.has(extent['direction']))
        ) {
          throw new RangeError(`Extrude "${id}" upToFace extent has invalid direction`);
        }
      } else if (extent['kind'] === 'upToNext') {
        if (
          typeof extent['direction'] !== 'string' ||
          !EXTRUDE_BLIND_DIRS.has(extent['direction'])
        ) {
          throw new RangeError(`Extrude "${id}" upToNext extent has invalid direction`);
        }
        if (extent['targetFeatureId'] !== undefined && typeof extent['targetFeatureId'] !== 'string') {
          throw new RangeError(`Extrude "${id}" upToNext targetFeatureId must be a string`);
        }
      } else if (extent['kind'] === 'offsetFromFace') {
        if (
          typeof extent['targetFeatureId'] !== 'string' ||
          !isPlainRecord(extent['face']) ||
          typeof extent['offsetMm'] !== 'number'
        ) {
          throw new RangeError(
            `Extrude "${id}" offsetFromFace extent requires targetFeatureId, face, and numeric offsetMm`,
          );
        }
        if (
          extent['direction'] !== undefined &&
          (typeof extent['direction'] !== 'string' || !EXTRUDE_BLIND_DIRS.has(extent['direction']))
        ) {
          throw new RangeError(`Extrude "${id}" offsetFromFace extent has invalid direction`);
        }
      } else if (extent['kind'] !== 'symmetric') {
        throw new RangeError(`Extrude "${id}" has invalid extent kind "${String(extent['kind'])}"`);
      }
      if (params['taperAngleRad'] !== undefined && typeof params['taperAngleRad'] !== 'number') {
        throw new RangeError(`Extrude "${id}" taperAngleRad must be a number`);
      }
      if (params['thinFeature'] !== undefined) {
        const thin = params['thinFeature'];
        if (
          !isPlainRecord(thin) ||
          typeof thin['wallThicknessMm'] !== 'number' ||
          typeof thin['side'] !== 'string' ||
          !THIN_WALL_SIDES.has(thin['side'])
        ) {
          throw new RangeError(`Extrude "${id}" has invalid thinFeature specification`);
        }
        if (
          thin['joinType'] !== undefined &&
          (typeof thin['joinType'] !== 'string' || !OFFSET_2D_JOIN_TYPES.has(thin['joinType']))
        ) {
          throw new RangeError(`Extrude "${id}" thinFeature has invalid joinType`);
        }
      }
      assertStringArrayIfDefined(params['profileIds'], `Extrude "${id}" profileIds`);
      assertStringArrayIfDefined(params['targetFeatureIds'], `Extrude "${id}" targetFeatureIds`);
      return;
    }

    case 'revolve': {
      if (typeof params['sketchFeatureId'] !== 'string') {
        throw new RangeError(`Revolve "${id}" requires string sketchFeatureId`);
      }
      if (typeof params['operation'] !== 'string' || !BOOLEAN_OPERATIONS.has(params['operation'])) {
        throw new RangeError(`Revolve "${id}" has invalid boolean operation`);
      }
      if (typeof params['direction'] !== 'string' || !REVOLVE_DIRS.has(params['direction'])) {
        throw new RangeError(`Revolve "${id}" has invalid direction`);
      }
      const axis = params['axis'];
      if (!isPlainRecord(axis) || typeof axis['kind'] !== 'string') {
        throw new RangeError(`Revolve "${id}" requires an axis object`);
      }
      if (axis['kind'] === 'sketchLine') {
        if (typeof axis['entityId'] !== 'string') {
          throw new RangeError(`Revolve "${id}" sketchLine axis requires string entityId`);
        }
      } else if (axis['kind'] === 'datumAxis') {
        if (typeof axis['datumFeatureId'] !== 'string') {
          throw new RangeError(`Revolve "${id}" datumAxis requires string datumFeatureId`);
        }
      } else if (axis['kind'] === 'explicit2D') {
        assertVec2Array(axis['point'], `Revolve "${id}" axis.point`);
        assertVec2Array(axis['direction'], `Revolve "${id}" axis.direction`);
      } else {
        throw new RangeError(`Revolve "${id}" has invalid axis kind "${String(axis['kind'])}"`);
      }
      assertStringArrayIfDefined(params['profileIds'], `Revolve "${id}" profileIds`);
      assertStringArrayIfDefined(params['targetFeatureIds'], `Revolve "${id}" targetFeatureIds`);
      return;
    }

    case 'fillet': {
      if (typeof params['targetFeatureId'] !== 'string' || !Array.isArray(params['edges'])) {
        throw new RangeError(`Fillet "${id}" requires targetFeatureId and edges array`);
      }
      if (params['perEdgeRadii'] !== undefined && !Array.isArray(params['perEdgeRadii'])) {
        throw new RangeError(`Fillet "${id}" perEdgeRadii must be an array`);
      }
      return;
    }

    case 'chamfer': {
      if (typeof params['targetFeatureId'] !== 'string' || !Array.isArray(params['edges'])) {
        throw new RangeError(`Chamfer "${id}" requires targetFeatureId and edges array`);
      }
      const mode = params['mode'];
      if (
        !isPlainRecord(mode) ||
        (mode['kind'] !== 'symmetric' &&
          mode['kind'] !== 'twoDistance' &&
          mode['kind'] !== 'distanceAngle')
      ) {
        throw new RangeError(`Chamfer "${id}" has invalid chamfer mode`);
      }
      return;
    }

    case 'shell': {
      if (
        typeof params['targetFeatureId'] !== 'string' ||
        !Array.isArray(params['facesToRemove'])
      ) {
        throw new RangeError(`Shell "${id}" requires targetFeatureId and facesToRemove array`);
      }
      if (typeof params['direction'] !== 'string' || !SHELL_DIRS.has(params['direction'])) {
        throw new RangeError(`Shell "${id}" has invalid direction`);
      }
      if (
        params['joinType'] !== undefined &&
        (typeof params['joinType'] !== 'string' || !SHELL_JOIN_TYPES.has(params['joinType']))
      ) {
        throw new RangeError(`Shell "${id}" has invalid joinType`);
      }
      return;
    }

    case 'boolean': {
      if (
        typeof params['operation'] !== 'string' ||
        !STANDALONE_BOOLEAN_OPS.has(params['operation'])
      ) {
        throw new RangeError(`Boolean "${id}" has invalid operation`);
      }
      if (typeof params['baseFeatureId'] !== 'string') {
        throw new RangeError(`Boolean "${id}" requires string baseFeatureId`);
      }
      if (
        !Array.isArray(params['toolFeatureIds']) ||
        params['toolFeatureIds'].some((t) => typeof t !== 'string')
      ) {
        throw new RangeError(`Boolean "${id}" requires string[] toolFeatureIds`);
      }
      return;
    }

    case 'datumPlane': {
      const def = params['definition'];
      if (!isPlainRecord(def) || typeof def['kind'] !== 'string') {
        throw new RangeError(`DatumPlane "${id}" requires a definition object`);
      }
      if (def['kind'] === 'offsetFromPlane') {
        assertPlaneRefShape(def['basePlane'], `DatumPlane "${id}"`);
      } else if (def['kind'] === 'throughThreePoints') {
        assertVec3Array(def['p1'], `DatumPlane "${id}" p1`);
        assertVec3Array(def['p2'], `DatumPlane "${id}" p2`);
        assertVec3Array(def['p3'], `DatumPlane "${id}" p3`);
      } else if (def['kind'] === 'normalToEdgeAtParam') {
        if (typeof def['sourceFeatureId'] !== 'string' || !isPlainRecord(def['edge'])) {
          throw new RangeError(`DatumPlane "${id}" normalToEdgeAtParam requires sourceFeatureId and edge`);
        }
      } else if (def['kind'] === 'midPlane') {
        assertPlaneRefShape(def['planeA'], `DatumPlane "${id}" planeA`);
        assertPlaneRefShape(def['planeB'], `DatumPlane "${id}" planeB`);
      } else {
        throw new RangeError(`DatumPlane "${id}" has invalid definition kind "${String(def['kind'])}"`);
      }
      return;
    }

    case 'datumAxis': {
      const def = params['definition'];
      if (!isPlainRecord(def) || typeof def['kind'] !== 'string') {
        throw new RangeError(`DatumAxis "${id}" requires a definition object`);
      }
      if (def['kind'] === 'twoPoints') {
        assertVec3Array(def['start'], `DatumAxis "${id}" start`);
        assertVec3Array(def['end'], `DatumAxis "${id}" end`);
      } else if (def['kind'] === 'cylinderFaceAxis') {
        if (typeof def['sourceFeatureId'] !== 'string' || !isPlainRecord(def['face'])) {
          throw new RangeError(`DatumAxis "${id}" cylinderFaceAxis requires sourceFeatureId and face`);
        }
      } else if (def['kind'] === 'planeIntersection') {
        assertPlaneRefShape(def['planeA'], `DatumAxis "${id}" planeA`);
        assertPlaneRefShape(def['planeB'], `DatumAxis "${id}" planeB`);
      } else {
        throw new RangeError(`DatumAxis "${id}" has invalid definition kind "${String(def['kind'])}"`);
      }
      return;
    }

    case 'mirror': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`Mirror "${id}" requires string targetFeatureId`);
      }
      assertPlaneRefShape(params['plane'], `Mirror "${id}"`);
      if (
        params['operation'] !== undefined &&
        (typeof params['operation'] !== 'string' || !MIRROR_OPS.has(params['operation']))
      ) {
        throw new RangeError(`Mirror "${id}" has invalid operation`);
      }
      return;
    }

    case 'linearPattern': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`LinearPattern "${id}" requires string targetFeatureId`);
      }
      assertVec3Array(params['direction1'], `LinearPattern "${id}" direction1`);
      if (params['direction2'] !== undefined) {
        assertVec3Array(params['direction2'], `LinearPattern "${id}" direction2`);
      }
      if (typeof params['mode'] !== 'string' || !PATTERN_MODES.has(params['mode'])) {
        throw new RangeError(`LinearPattern "${id}" has invalid mode`);
      }
      return;
    }

    case 'circularPattern': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`CircularPattern "${id}" requires string targetFeatureId`);
      }
      if (typeof params['mode'] !== 'string' || !PATTERN_MODES.has(params['mode'])) {
        throw new RangeError(`CircularPattern "${id}" has invalid mode`);
      }
      const axis = params['axis'];
      if (!isPlainRecord(axis) || typeof axis['kind'] !== 'string') {
        throw new RangeError(`CircularPattern "${id}" requires an axis object`);
      }
      if (axis['kind'] === 'datumAxis') {
        if (typeof axis['datumFeatureId'] !== 'string') {
          throw new RangeError(`CircularPattern "${id}" datumAxis requires string datumFeatureId`);
        }
      } else if (axis['kind'] === 'explicit3D') {
        assertVec3Array(axis['origin'], `CircularPattern "${id}" axis.origin`);
        assertVec3Array(axis['direction'], `CircularPattern "${id}" axis.direction`);
      } else {
        throw new RangeError(`CircularPattern "${id}" has invalid axis kind`);
      }
      const spacing = params['spacing'];
      if (
        !isPlainRecord(spacing) ||
        (spacing['kind'] !== 'equalFullCircle' &&
          spacing['kind'] !== 'totalSpan' &&
          spacing['kind'] !== 'stepAngle')
      ) {
        throw new RangeError(`CircularPattern "${id}" has invalid spacing`);
      }
      return;
    }

    default:
      assertAdvancedFeatureParamsRuntimeShape(kind, params, id);
      return;
  }
}

function assertAdvancedFeatureParamsRuntimeShape(
  kind: FeatureKind,
  params: Record<string, unknown>,
  id: string,
): void {
  switch (kind) {
    case 'loft': {
      if (!Array.isArray(params['sections'])) {
        throw new RangeError(`Loft "${id}" requires sections array`);
      }
      for (const sec of params['sections']) {
        if (!isPlainRecord(sec) || typeof sec['sketchFeatureId'] !== 'string') {
          throw new RangeError(`Loft "${id}" contains an invalid section reference`);
        }
      }
      if (params['startVertex'] !== undefined) {
        assertVec3Array(params['startVertex'], `Loft "${id}" startVertex`);
      }
      if (params['endVertex'] !== undefined) {
        assertVec3Array(params['endVertex'], `Loft "${id}" endVertex`);
      }
      if (
        params['operation'] !== undefined &&
        (typeof params['operation'] !== 'string' || !BOOLEAN_OPERATIONS.has(params['operation']))
      ) {
        throw new RangeError(`Loft "${id}" has invalid boolean operation`);
      }
      assertStringArrayIfDefined(params['targetFeatureIds'], `Loft "${id}" targetFeatureIds`);
      return;
    }

    case 'sweep': {
      if (typeof params['profileSketchFeatureId'] !== 'string') {
        throw new RangeError(`Sweep "${id}" requires string profileSketchFeatureId`);
      }
      const spine = params['spine'];
      if (!isPlainRecord(spine) || typeof spine['kind'] !== 'string') {
        throw new RangeError(`Sweep "${id}" requires a spine object`);
      }
      if (spine['kind'] === 'sketchEntities') {
        if (typeof spine['sketchFeatureId'] !== 'string') {
          throw new RangeError(`Sweep "${id}" sketchEntities spine requires string sketchFeatureId`);
        }
        assertStringArrayIfDefined(spine['entityIds'], `Sweep "${id}" spine.entityIds`);
      } else if (spine['kind'] === 'sketch3d') {
        if (typeof spine['sketch3dFeatureId'] !== 'string') {
          throw new RangeError(`Sweep "${id}" sketch3d spine requires string sketch3dFeatureId`);
        }
        assertStringArrayIfDefined(spine['entityIds'], `Sweep "${id}" spine.entityIds`);
      } else if (spine['kind'] === 'solidEdges') {
        if (typeof spine['sourceFeatureId'] !== 'string' || !Array.isArray(spine['edges'])) {
          throw new RangeError(`Sweep "${id}" solidEdges spine requires sourceFeatureId and edges`);
        }
      } else {
        throw new RangeError(`Sweep "${id}" has invalid spine kind`);
      }
      if (params['auxSpine'] !== undefined) {
        const aux = params['auxSpine'];
        if (!isPlainRecord(aux) || typeof aux['kind'] !== 'string') {
          throw new RangeError(`Sweep "${id}" auxSpine must be a valid spine object`);
        }
        if (aux['kind'] === 'sketchEntities') {
          if (typeof aux['sketchFeatureId'] !== 'string') {
            throw new RangeError(
              `Sweep "${id}" sketchEntities auxSpine requires string sketchFeatureId`,
            );
          }
          assertStringArrayIfDefined(aux['entityIds'], `Sweep "${id}" auxSpine.entityIds`);
        } else if (aux['kind'] === 'sketch3d') {
          if (typeof aux['sketch3dFeatureId'] !== 'string') {
            throw new RangeError(
              `Sweep "${id}" sketch3d auxSpine requires string sketch3dFeatureId`,
            );
          }
          assertStringArrayIfDefined(aux['entityIds'], `Sweep "${id}" auxSpine.entityIds`);
        } else if (aux['kind'] === 'solidEdges') {
          if (typeof aux['sourceFeatureId'] !== 'string' || !Array.isArray(aux['edges'])) {
            throw new RangeError(
              `Sweep "${id}" solidEdges auxSpine requires sourceFeatureId and edges`,
            );
          }
        } else {
          throw new RangeError(`Sweep "${id}" has invalid auxSpine kind`);
        }
      }
      if (
        params['guideContact'] !== undefined &&
        (typeof params['guideContact'] !== 'string' ||
          !SWEEP_GUIDE_CONTACTS.has(params['guideContact']))
      ) {
        throw new RangeError(`Sweep "${id}" has invalid guideContact`);
      }
      if (
        params['curvilinearEquivalence'] !== undefined &&
        typeof params['curvilinearEquivalence'] !== 'boolean'
      ) {
        throw new RangeError(`Sweep "${id}" curvilinearEquivalence must be a boolean`);
      }
      if (params['twistAngleRad'] !== undefined && typeof params['twistAngleRad'] !== 'number') {
        throw new RangeError(`Sweep "${id}" twistAngleRad must be a number`);
      }
      if (
        params['mode'] !== undefined &&
        (typeof params['mode'] !== 'string' || !SWEEP_MODES.has(params['mode']))
      ) {
        throw new RangeError(`Sweep "${id}" has invalid mode`);
      }
      if (params['up'] !== undefined) {
        assertVec3Array(params['up'], `Sweep "${id}" up`);
      }
      if (
        params['transitionMode'] !== undefined &&
        (typeof params['transitionMode'] !== 'string' ||
          !SWEEP_TRANSITIONS.has(params['transitionMode']))
      ) {
        throw new RangeError(`Sweep "${id}" has invalid transitionMode`);
      }
      if (params['law'] !== undefined) {
        if (
          !isPlainRecord(params['law']) ||
          typeof params['law']['kind'] !== 'string' ||
          !SWEEP_LAW_KINDS.has(params['law']['kind'])
        ) {
          throw new RangeError(`Sweep "${id}" has invalid law`);
        }
      }
      if (
        params['operation'] !== undefined &&
        (typeof params['operation'] !== 'string' || !BOOLEAN_OPERATIONS.has(params['operation']))
      ) {
        throw new RangeError(`Sweep "${id}" has invalid boolean operation`);
      }
      assertStringArrayIfDefined(params['targetFeatureIds'], `Sweep "${id}" targetFeatureIds`);
      return;
    }

    case 'hole': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`Hole "${id}" requires string targetFeatureId`);
      }
      if (typeof params['holeKind'] !== 'string' || !HOLE_KINDS.has(params['holeKind'])) {
        throw new RangeError(`Hole "${id}" has invalid holeKind`);
      }
      if (typeof params['diameter'] !== 'number') {
        throw new RangeError(`Hole "${id}" requires numeric diameter`);
      }
      if (params['depth'] !== undefined && typeof params['depth'] !== 'number') {
        throw new RangeError(`Hole "${id}" depth must be a number`);
      }
      if (params['through'] !== undefined && typeof params['through'] !== 'boolean') {
        throw new RangeError(`Hole "${id}" through must be a boolean`);
      }
      const placement = params['placement'];
      if (!isPlainRecord(placement) || typeof placement['kind'] !== 'string') {
        throw new RangeError(`Hole "${id}" requires a placement object`);
      }
      if (placement['kind'] === 'plane2D') {
        assertPlaneRefShape(placement['plane'], `Hole "${id}" placement`);
        assertVec2Array(placement['center2D'], `Hole "${id}" placement.center2D`);
        if (placement['flipAxis'] !== undefined && typeof placement['flipAxis'] !== 'boolean') {
          throw new RangeError(`Hole "${id}" placement.flipAxis must be a boolean`);
        }
      } else if (placement['kind'] === 'explicit3D') {
        assertVec3Array(placement['origin'], `Hole "${id}" placement.origin`);
        assertVec3Array(placement['axis'], `Hole "${id}" placement.axis`);
      } else {
        throw new RangeError(`Hole "${id}" has invalid placement kind`);
      }
      if (params['counterbore'] !== undefined) {
        const cb = params['counterbore'];
        if (
          !isPlainRecord(cb) ||
          typeof cb['diameterMm'] !== 'number' ||
          typeof cb['depthMm'] !== 'number'
        ) {
          throw new RangeError(`Hole "${id}" has invalid counterbore specification`);
        }
      }
      if (params['countersink'] !== undefined) {
        const cs = params['countersink'];
        if (
          !isPlainRecord(cs) ||
          typeof cs['diameterMm'] !== 'number' ||
          typeof cs['angleRad'] !== 'number'
        ) {
          throw new RangeError(`Hole "${id}" has invalid countersink specification`);
        }
      }
      if (params['threadSpec'] !== undefined) {
        const th = params['threadSpec'];
        if (
          !isPlainRecord(th) ||
          typeof th['mode'] !== 'string' ||
          !HOLE_THREAD_MODES.has(th['mode'])
        ) {
          throw new RangeError(`Hole "${id}" has invalid threadSpec`);
        }
        if (th['designation'] !== undefined && typeof th['designation'] !== 'string') {
          throw new RangeError(`Hole "${id}" threadSpec.designation must be a string`);
        }
        if (th['majorDiameterMm'] !== undefined && typeof th['majorDiameterMm'] !== 'number') {
          throw new RangeError(`Hole "${id}" threadSpec.majorDiameterMm must be a number`);
        }
        if (th['pitchMm'] !== undefined && typeof th['pitchMm'] !== 'number') {
          throw new RangeError(`Hole "${id}" threadSpec.pitchMm must be a number`);
        }
        if (th['threadDepthMm'] !== undefined && typeof th['threadDepthMm'] !== 'number') {
          throw new RangeError(`Hole "${id}" threadSpec.threadDepthMm must be a number`);
        }
        if (th['leftHanded'] !== undefined && typeof th['leftHanded'] !== 'boolean') {
          throw new RangeError(`Hole "${id}" threadSpec.leftHanded must be a boolean`);
        }
        if (th['calloutOverride'] !== undefined && typeof th['calloutOverride'] !== 'string') {
          throw new RangeError(`Hole "${id}" threadSpec.calloutOverride must be a string`);
        }
      }
      if (params['xcafFaceName'] !== undefined && typeof params['xcafFaceName'] !== 'string') {
        throw new RangeError(`Hole "${id}" xcafFaceName must be a string`);
      }
      if (params['notes'] !== undefined && typeof params['notes'] !== 'string') {
        throw new RangeError(`Hole "${id}" notes must be a string`);
      }
      return;
    }

    case 'draft': {
      if (typeof params['targetFeatureId'] !== 'string' || !Array.isArray(params['faces'])) {
        throw new RangeError(`Draft "${id}" requires targetFeatureId and faces array`);
      }
      for (const face of params['faces']) {
        if (!isPlainRecord(face)) {
          throw new RangeError(`Draft "${id}" contains an invalid face selector`);
        }
      }
      if (typeof params['angleRad'] !== 'number') {
        throw new RangeError(`Draft "${id}" requires numeric angleRad`);
      }
      if (params['perFaceAnglesRad'] !== undefined) {
        if (
          !Array.isArray(params['perFaceAnglesRad']) ||
          params['perFaceAnglesRad'].some((a) => typeof a !== 'number')
        ) {
          throw new RangeError(`Draft "${id}" perFaceAnglesRad must be a number array`);
        }
      }
      if (params['pullDirection'] !== undefined) {
        assertVec3Array(params['pullDirection'], `Draft "${id}" pullDirection`);
      }
      const np = params['neutralPlane'];
      if (!isPlainRecord(np) || typeof np['kind'] !== 'string') {
        throw new RangeError(`Draft "${id}" requires a neutralPlane object`);
      }
      if (np['kind'] === 'explicit') {
        assertVec3Array(np['origin'], `Draft "${id}" neutralPlane.origin`);
        assertVec3Array(np['normal'], `Draft "${id}" neutralPlane.normal`);
      } else {
        assertPlaneRefShape(np, `Draft "${id}" neutralPlane`);
      }
      return;
    }

    case 'rib': {
      if (
        typeof params['targetFeatureId'] !== 'string' ||
        typeof params['sketchFeatureId'] !== 'string'
      ) {
        throw new RangeError(`Rib "${id}" requires string targetFeatureId and sketchFeatureId`);
      }
      assertStringArrayIfDefined(params['entityIds'], `Rib "${id}" entityIds`);
      if (typeof params['thickness'] !== 'number') {
        throw new RangeError(`Rib "${id}" requires numeric thickness`);
      }
      if (params['depth'] !== undefined && typeof params['depth'] !== 'number') {
        throw new RangeError(`Rib "${id}" depth must be a number`);
      }
      if (
        typeof params['directionMode'] !== 'string' ||
        !RIB_DIRECTION_MODES.has(params['directionMode'])
      ) {
        throw new RangeError(`Rib "${id}" has invalid directionMode`);
      }
      if (typeof params['sideMode'] !== 'string' || !RIB_SIDE_MODES.has(params['sideMode'])) {
        throw new RangeError(`Rib "${id}" has invalid sideMode`);
      }
      if (params['flipDirection'] !== undefined && typeof params['flipDirection'] !== 'boolean') {
        throw new RangeError(`Rib "${id}" flipDirection must be a boolean`);
      }
      if (params['fillDirection2D'] !== undefined) {
        assertVec2Array(params['fillDirection2D'], `Rib "${id}" fillDirection2D`);
      }
      if (
        params['joinType'] !== undefined &&
        (typeof params['joinType'] !== 'string' || !OFFSET_2D_JOIN_TYPES.has(params['joinType']))
      ) {
        throw new RangeError(`Rib "${id}" has invalid joinType`);
      }
      return;
    }

    case 'splitBody': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`SplitBody "${id}" requires string targetFeatureId`);
      }
      const tool = params['tool'];
      if (!isPlainRecord(tool) || typeof tool['kind'] !== 'string') {
        throw new RangeError(`SplitBody "${id}" requires a tool object`);
      }
      if (tool['kind'] === 'planeRef') {
        assertPlaneRefShape(tool['plane'], `SplitBody "${id}" tool`);
      } else if (tool['kind'] === 'plane') {
        assertVec3Array(tool['origin'], `SplitBody "${id}" tool.origin`);
        assertVec3Array(tool['normal'], `SplitBody "${id}" tool.normal`);
      } else if (tool['kind'] === 'toolFeatures') {
        if (
          !Array.isArray(tool['toolFeatureIds']) ||
          tool['toolFeatureIds'].some((tid) => typeof tid !== 'string')
        ) {
          throw new RangeError(`SplitBody "${id}" toolFeatures requires string[] toolFeatureIds`);
        }
      } else {
        throw new RangeError(`SplitBody "${id}" has invalid tool kind`);
      }
      if (
        params['keepSides'] !== undefined &&
        (typeof params['keepSides'] !== 'string' || !SPLIT_KEEP_SIDES.has(params['keepSides']))
      ) {
        throw new RangeError(`SplitBody "${id}" has invalid keepSides`);
      }
      if (params['keepTools'] !== undefined && typeof params['keepTools'] !== 'boolean') {
        throw new RangeError(`SplitBody "${id}" keepTools must be a boolean`);
      }
      return;
    }

    case 'scaleBody': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`ScaleBody "${id}" requires string targetFeatureId`);
      }
      if (typeof params['factor'] !== 'number') {
        throw new RangeError(`ScaleBody "${id}" requires numeric factor`);
      }
      if (params['anchor'] !== undefined) {
        const anchor = params['anchor'];
        if (anchor !== 'centroid' && anchor !== 'origin') {
          assertVec3Array(anchor, `ScaleBody "${id}" anchor`);
        }
      }
      return;
    }

    case 'mold_compensation': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`MoldCompensation "${id}" requires string targetFeatureId`);
      }
      if (typeof params['materialId'] !== 'string') {
        throw new RangeError(`MoldCompensation "${id}" requires string materialId`);
      }
      if (
        params['role'] !== 'mold-cavity' &&
        params['role'] !== 'positive-pattern' &&
        params['role'] !== 'direct-part'
      ) {
        throw new RangeError(`MoldCompensation "${id}" has invalid role "${String(params['role'])}"`);
      }
      if (params['stageIds'] !== undefined) {
        if (
          !Array.isArray(params['stageIds']) ||
          params['stageIds'].some((s: unknown) => typeof s !== 'string')
        ) {
          throw new RangeError(`MoldCompensation "${id}" stageIds must be a string array`);
        }
      }
      if (typeof params['enabled'] !== 'boolean') {
        throw new RangeError(`MoldCompensation "${id}" requires boolean enabled`);
      }
      if (
        params['scaleMode'] !== 'auto-material' &&
        params['scaleMode'] !== 'custom-isotropic' &&
        params['scaleMode'] !== 'custom-anisotropic'
      ) {
        throw new RangeError(
          `MoldCompensation "${id}" has invalid scaleMode "${String(params['scaleMode'])}"`,
        );
      }
      assertVec3Array(params['resolvedScale'], `MoldCompensation "${id}" resolvedScale`);
      if (params['customScale'] !== undefined) {
        assertVec3Array(params['customScale'], `MoldCompensation "${id}" customScale`);
      }
      if (params['anchor'] !== 'origin' && params['anchor'] !== 'centroid') {
        throw new RangeError(
          `MoldCompensation "${id}" has invalid anchor "${String(params['anchor'])}"`,
        );
      }
      if (typeof params['keepNominalBody'] !== 'boolean') {
        throw new RangeError(`MoldCompensation "${id}" requires boolean keepNominalBody`);
      }
      return;
    }

    case 'sketch3d': {
      if (!Array.isArray(params['entities']) || params['entities'].length === 0) {
        throw new RangeError(`Sketch3D "${id}" requires non-empty entities array`);
      }
      if (params['wireToleranceMm'] !== undefined && typeof params['wireToleranceMm'] !== 'number') {
        throw new RangeError(`Sketch3D "${id}" wireToleranceMm must be numeric`);
      }
      for (const rawEntity of params['entities']) {
        if (!isPlainRecord(rawEntity) || typeof rawEntity['id'] !== 'string') {
          throw new RangeError(`Sketch3D "${id}" entity must be an object with string id`);
        }
        const eKind = rawEntity['kind'];
        if (
          rawEntity['construction'] !== undefined &&
          typeof rawEntity['construction'] !== 'boolean'
        ) {
          throw new RangeError(`Sketch3D "${id}" entity construction must be boolean`);
        }
        if (eKind === 'line3d') {
          assertVec3Array(rawEntity['start'], `Sketch3D "${id}" line3d start`);
          assertVec3Array(rawEntity['end'], `Sketch3D "${id}" line3d end`);
        } else if (eKind === 'arc3d') {
          assertVec3Array(rawEntity['start'], `Sketch3D "${id}" arc3d start`);
          assertVec3Array(rawEntity['mid'], `Sketch3D "${id}" arc3d mid`);
          assertVec3Array(rawEntity['end'], `Sketch3D "${id}" arc3d end`);
        } else if (eKind === 'polyline3d' || eKind === 'spline3d' || eKind === 'curveOnSurface3d') {
          if (!Array.isArray(rawEntity['points'])) {
            throw new RangeError(`Sketch3D "${id}" ${eKind} requires points array`);
          }
          for (const pt of rawEntity['points']) {
            assertVec3Array(pt, `Sketch3D "${id}" ${eKind} point`);
          }
          if (rawEntity['closed'] !== undefined && typeof rawEntity['closed'] !== 'boolean') {
            throw new RangeError(`Sketch3D "${id}" ${eKind} closed must be boolean`);
          }
          if (eKind === 'spline3d') {
            if (rawEntity['startTangent'] !== undefined) {
              assertVec3Array(rawEntity['startTangent'], `Sketch3D "${id}" spline3d startTangent`);
            }
            if (rawEntity['endTangent'] !== undefined) {
              assertVec3Array(rawEntity['endTangent'], `Sketch3D "${id}" spline3d endTangent`);
            }
          } else if (eKind === 'curveOnSurface3d') {
            if (typeof rawEntity['targetFeatureId'] !== 'string') {
              throw new RangeError(
                `Sketch3D "${id}" curveOnSurface3d requires string targetFeatureId`,
              );
            }
            const face = rawEntity['face'];
            if (!isPlainRecord(face) || typeof face['faceIndex'] !== 'number') {
              throw new RangeError(`Sketch3D "${id}" curveOnSurface3d requires face selector`);
            }
            assertVec3Array(face['normalHint'], `Sketch3D "${id}" face.normalHint`);
            assertVec3Array(face['centroidHint'], `Sketch3D "${id}" face.centroidHint`);
          }
        } else if (eKind === 'helix3d') {
          assertVec3Array(rawEntity['origin'], `Sketch3D "${id}" helix3d origin`);
          assertVec3Array(rawEntity['axis'], `Sketch3D "${id}" helix3d axis`);
          if (
            typeof rawEntity['pitchMm'] !== 'number' ||
            typeof rawEntity['heightMm'] !== 'number' ||
            typeof rawEntity['radiusMm'] !== 'number'
          ) {
            throw new RangeError(
              `Sketch3D "${id}" helix3d requires numeric pitchMm, heightMm, and radiusMm`,
            );
          }
          if (
            rawEntity['leftHanded'] !== undefined &&
            typeof rawEntity['leftHanded'] !== 'boolean'
          ) {
            throw new RangeError(`Sketch3D "${id}" helix3d leftHanded must be boolean`);
          }
        } else {
          throw new RangeError(`Sketch3D "${id}" has unsupported entity kind "${String(eKind)}"`);
        }
      }
      return;
    }

    case 'directEdit': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`DirectEdit "${id}" requires string targetFeatureId`);
      }
      if (!Array.isArray(params['faces']) || params['faces'].length === 0) {
        throw new RangeError(`DirectEdit "${id}" requires non-empty faces array`);
      }
      for (const face of params['faces']) {
        if (!isPlainRecord(face) || typeof face['faceIndex'] !== 'number') {
          throw new RangeError(`DirectEdit "${id}" face selector must be an object with numeric faceIndex`);
        }
        assertVec3Array(face['normalHint'], `DirectEdit "${id}" face.normalHint`);
        assertVec3Array(face['centroidHint'], `DirectEdit "${id}" face.centroidHint`);
        if (face['areaHint'] !== undefined && typeof face['areaHint'] !== 'number') {
          throw new RangeError(`DirectEdit "${id}" face.areaHint must be numeric`);
        }
        if (face['topoTag'] !== undefined && typeof face['topoTag'] !== 'string') {
          throw new RangeError(`DirectEdit "${id}" face.topoTag must be a string`);
        }
      }
      const op = params['operation'];
      if (op === 'offsetFace') {
        if (typeof params['distanceMm'] !== 'number') {
          throw new RangeError(`DirectEdit "${id}" offsetFace requires numeric distanceMm`);
        }
        if (
          params['joinType'] !== undefined &&
          (typeof params['joinType'] !== 'string' || !SHELL_JOIN_TYPES.has(params['joinType']))
        ) {
          throw new RangeError(`DirectEdit "${id}" has invalid joinType "${String(params['joinType'])}"`);
        }
      } else if (op === 'moveFaceTranslate') {
        assertVec3Array(params['deltaMm'], `DirectEdit "${id}" deltaMm`);
        if (
          params['joinType'] !== undefined &&
          (typeof params['joinType'] !== 'string' || !SHELL_JOIN_TYPES.has(params['joinType']))
        ) {
          throw new RangeError(`DirectEdit "${id}" has invalid joinType "${String(params['joinType'])}"`);
        }
      } else if (op === 'moveFaceRotate') {
        assertVec3Array(params['axisOriginMm'], `DirectEdit "${id}" axisOriginMm`);
        assertVec3Array(params['axisDirection'], `DirectEdit "${id}" axisDirection`);
        if (typeof params['angleRad'] !== 'number') {
          throw new RangeError(`DirectEdit "${id}" moveFaceRotate requires numeric angleRad`);
        }
      } else if (op === 'deleteFace') {
        if (params['heal'] !== undefined && typeof params['heal'] !== 'boolean') {
          throw new RangeError(`DirectEdit "${id}" deleteFace heal must be boolean`);
        }
      } else {
        throw new RangeError(`DirectEdit "${id}" has unsupported operation "${String(op)}"`);
      }
      return;
    }

    case 'moveCopyBody': {
      if (typeof params['targetFeatureId'] !== 'string') {
        throw new RangeError(`MoveCopyBody "${id}" requires string targetFeatureId`);
      }
      if (typeof params['copy'] !== 'boolean') {
        throw new RangeError(`MoveCopyBody "${id}" requires boolean copy flag`);
      }
      const tr = params['transform'];
      if (!isPlainRecord(tr) || typeof tr['kind'] !== 'string') {
        throw new RangeError(`MoveCopyBody "${id}" requires a transform object`);
      }
      if (tr['kind'] === 'translation') {
        assertVec3Array(tr['offsetMm'], `MoveCopyBody "${id}" transform.offsetMm`);
      } else if (tr['kind'] === 'rotation') {
        assertVec3Array(tr['axisOrigin'], `MoveCopyBody "${id}" transform.axisOrigin`);
        assertVec3Array(tr['axisDirection'], `MoveCopyBody "${id}" transform.axisDirection`);
        if (typeof tr['angleRad'] !== 'number') {
          throw new RangeError(`MoveCopyBody "${id}" rotation requires numeric angleRad`);
        }
      } else if (tr['kind'] === 'euler') {
        if (tr['translationMm'] !== undefined) {
          assertVec3Array(tr['translationMm'], `MoveCopyBody "${id}" transform.translationMm`);
        }
        if (tr['rotationRad'] !== undefined) {
          assertVec3Array(tr['rotationRad'], `MoveCopyBody "${id}" transform.rotationRad`);
        }
        if (tr['pivotMm'] !== undefined) {
          assertVec3Array(tr['pivotMm'], `MoveCopyBody "${id}" transform.pivotMm`);
        }
      } else if (tr['kind'] === 'matrix3x4') {
        if (!Array.isArray(tr['matrix']) || tr['matrix'].length !== 12) {
          throw new RangeError(`MoveCopyBody "${id}" matrix3x4 requires 12 numeric elements`);
        }
      } else {
        throw new RangeError(`MoveCopyBody "${id}" has invalid transform kind`);
      }
      return;
    }
  }
}

function validateAndNormalizeFeatureNode(
  rawFeature: unknown,
  index: number,
  seenIds: Set<string>,
  sourceVersion: number,
  targetVersion: number,
): FeatureNode {
  if (!isPlainRecord(rawFeature)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document feature at index ${String(index)} must be an object`,
      { sourceVersion, targetVersion },
    );
  }

  const rawId = rawFeature['id'];
  if (typeof rawId !== 'string' || rawId.trim().length === 0) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document feature at index ${String(index)} must have a non-empty string id`,
      { sourceVersion, targetVersion },
    );
  }
  if (seenIds.has(rawId)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document contains duplicate feature id "${rawId}"`,
      { sourceVersion, targetVersion },
    );
  }
  seenIds.add(rawId);

  const rawName = rawFeature['name'];
  if (typeof rawName !== 'string' || rawName.trim().length === 0) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" must have a non-empty string name`,
      { sourceVersion, targetVersion },
    );
  }

  const rawKind = rawFeature['kind'];
  if (typeof rawKind !== 'string' || !FEATURE_KIND_SET.has(rawKind)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" has unsupported kind "${String(rawKind)}"`,
      { sourceVersion, targetVersion },
    );
  }
  const kind = rawKind as FeatureKind;

  const rawVisible = rawFeature['visible'];
  if (typeof rawVisible !== 'boolean') {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" must have a boolean visible flag`,
      { sourceVersion, targetVersion },
    );
  }

  const rawSuppressed = rawFeature['suppressed'];
  if (rawSuppressed !== undefined && typeof rawSuppressed !== 'boolean') {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" suppressed flag must be a boolean when provided`,
      { sourceVersion, targetVersion },
    );
  }
  const suppressed = rawSuppressed === true;

  const rawParams = rawFeature['params'];
  if (!isPlainRecord(rawParams)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" params must be an object`,
      { sourceVersion, targetVersion },
    );
  }

  try {
    assertFeatureParamsRuntimeShape(kind, rawParams, rawId);
    switch (kind) {
      case 'box':
        return {
          id: rawId,
          name: rawName,
          kind: 'box',
          params: normalizeBoxParams(rawParams as unknown as BoxParams),
          visible: rawVisible,
          suppressed,
        };
      case 'cylinder':
        return {
          id: rawId,
          name: rawName,
          kind: 'cylinder',
          params: normalizeCylinderParams(rawParams as unknown as CylinderParams),
          visible: rawVisible,
          suppressed,
        };
      case 'sphere':
        return {
          id: rawId,
          name: rawName,
          kind: 'sphere',
          params: normalizeSphereParams(rawParams as unknown as SphereParams),
          visible: rawVisible,
          suppressed,
        };
      case 'sketch':
        return {
          id: rawId,
          name: rawName,
          kind: 'sketch',
          params: normalizeSketchParams(rawParams as unknown as SketchFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'extrude':
        return {
          id: rawId,
          name: rawName,
          kind: 'extrude',
          params: normalizeExtrudeParams(rawParams as unknown as ExtrudeFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'revolve':
        return {
          id: rawId,
          name: rawName,
          kind: 'revolve',
          params: normalizeRevolveParams(rawParams as unknown as RevolveFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'fillet':
        return {
          id: rawId,
          name: rawName,
          kind: 'fillet',
          params: normalizeFilletParams(rawParams as unknown as FilletFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'chamfer':
        return {
          id: rawId,
          name: rawName,
          kind: 'chamfer',
          params: normalizeChamferParams(rawParams as unknown as ChamferFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'shell':
        return {
          id: rawId,
          name: rawName,
          kind: 'shell',
          params: normalizeShellParams(rawParams as unknown as ShellFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'boolean':
        return {
          id: rawId,
          name: rawName,
          kind: 'boolean',
          params: normalizeBooleanParams(rawParams as unknown as BooleanFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'datumPlane':
        return {
          id: rawId,
          name: rawName,
          kind: 'datumPlane',
          params: normalizeDatumPlaneParams(rawParams as unknown as DatumPlaneFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'datumAxis':
        return {
          id: rawId,
          name: rawName,
          kind: 'datumAxis',
          params: normalizeDatumAxisParams(rawParams as unknown as DatumAxisFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'mirror':
        return {
          id: rawId,
          name: rawName,
          kind: 'mirror',
          params: normalizeMirrorParams(rawParams as unknown as MirrorFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'linearPattern':
        return {
          id: rawId,
          name: rawName,
          kind: 'linearPattern',
          params: normalizeLinearPatternParams(rawParams as unknown as LinearPatternFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'circularPattern':
        return {
          id: rawId,
          name: rawName,
          kind: 'circularPattern',
          params: normalizeCircularPatternParams(
            rawParams as unknown as CircularPatternFeatureParams,
          ),
          visible: rawVisible,
          suppressed,
        };
      case 'loft':
        return {
          id: rawId,
          name: rawName,
          kind: 'loft',
          params: normalizeLoftParams(rawParams as unknown as LoftFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'sweep':
        return {
          id: rawId,
          name: rawName,
          kind: 'sweep',
          params: normalizeSweepParams(rawParams as unknown as SweepFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'hole':
        return {
          id: rawId,
          name: rawName,
          kind: 'hole',
          params: normalizeHoleParams(rawParams as unknown as HoleFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'draft':
        return {
          id: rawId,
          name: rawName,
          kind: 'draft',
          params: normalizeDraftParams(rawParams as unknown as DraftFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'rib':
        return {
          id: rawId,
          name: rawName,
          kind: 'rib',
          params: normalizeRibParams(rawParams as unknown as RibFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'splitBody':
        return {
          id: rawId,
          name: rawName,
          kind: 'splitBody',
          params: normalizeSplitBodyParams(rawParams as unknown as SplitBodyFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'scaleBody':
        return {
          id: rawId,
          name: rawName,
          kind: 'scaleBody',
          params: normalizeScaleBodyParams(rawParams as unknown as ScaleBodyFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'moveCopyBody':
        return {
          id: rawId,
          name: rawName,
          kind: 'moveCopyBody',
          params: normalizeMoveCopyBodyParams(rawParams as unknown as MoveCopyBodyFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'mold_compensation':
        return {
          id: rawId,
          name: rawName,
          kind: 'mold_compensation',
          params: normalizeMoldCompensationParams(
            rawParams as unknown as MoldCompensationFeatureParams,
          ),
          visible: rawVisible,
          suppressed,
        };
      case 'sketch3d':
        return {
          id: rawId,
          name: rawName,
          kind: 'sketch3d',
          params: normalizeSketch3DParams(rawParams as unknown as Sketch3DFeatureParams),
          visible: rawVisible,
          suppressed,
        };
      case 'directEdit':
        return {
          id: rawId,
          name: rawName,
          kind: 'directEdit',
          params: normalizeDirectFaceEditParams(
            rawParams as unknown as DirectFaceEditFeatureParams,
          ),
          visible: rawVisible,
          suppressed,
        };
    }
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Feature "${rawId}" (${kind}) has invalid parameters: ${detail}`,
      { sourceVersion, targetVersion, cause: error },
    );
  }
}

function validateKindSequenceCounters(
  rawCounters: unknown,
  sourceVersion: number,
  targetVersion: number,
): KindSequenceCounters {
  if (!isPlainRecord(rawCounters)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      'Document nextKindSequence must be an object',
      { sourceVersion, targetVersion },
    );
  }

  const requiredNormalized: Record<(typeof REQUIRED_KIND_SEQUENCE_KEYS)[number], number> = {
    box: 1,
    cylinder: 1,
    sphere: 1,
    sketch: 1,
    extrude: 1,
    revolve: 1,
    fillet: 1,
    chamfer: 1,
    shell: 1,
    boolean: 1,
    datumPlane: 1,
    datumAxis: 1,
    mirror: 1,
    linearPattern: 1,
    circularPattern: 1,
    loft: 1,
    sweep: 1,
  };

  for (const kind of REQUIRED_KIND_SEQUENCE_KEYS) {
    const val = rawCounters[kind];
    if (!isPositiveInt(val)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document nextKindSequence.${kind} must be a positive integer, received ${String(val)}`,
        { sourceVersion, targetVersion },
      );
    }
    requiredNormalized[kind] = val;
  }

  const optionalNormalized: Partial<Record<(typeof OPTIONAL_KIND_SEQUENCE_KEYS)[number], number>> =
    {};
  for (const kind of OPTIONAL_KIND_SEQUENCE_KEYS) {
    const val = rawCounters[kind];
    if (val === undefined) {
      continue;
    }
    if (!isPositiveInt(val)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document nextKindSequence.${kind} must be a positive integer, received ${String(val)}`,
        { sourceVersion, targetVersion },
      );
    }
    optionalNormalized[kind] = val;
  }

  return {
    ...requiredNormalized,
    ...optionalNormalized,
  };
}

function validateAndNormalizeDocumentState(
  rawDoc: Record<string, unknown>,
  sourceVersion: number,
  expectedVersion: number,
): DocumentState {
  const schemaVersion = rawDoc['schemaVersion'];
  if (!isNonNegativeInt(schemaVersion) || schemaVersion !== expectedVersion) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document schemaVersion must equal ${String(expectedVersion)}, received ${String(schemaVersion)}`,
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  const rawName = rawDoc['name'];
  if (typeof rawName !== 'string' || rawName.trim().length === 0) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      'Document name must be a non-empty string',
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  const rawProfile = rawDoc['precisionProfile'];
  if (typeof rawProfile !== 'string' || !isPrecisionProfileId(rawProfile)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document precisionProfile must be one of horology, machining, leather; received "${String(rawProfile)}"`,
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  const rawNextSeq = rawDoc['nextFeatureSequence'];
  if (!isPositiveInt(rawNextSeq)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document nextFeatureSequence must be a positive integer, received ${String(rawNextSeq)}`,
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  const nextKindSequence = validateKindSequenceCounters(
    rawDoc['nextKindSequence'],
    sourceVersion,
    expectedVersion,
  );

  const rawFeatures = rawDoc['features'];
  if (!Array.isArray(rawFeatures)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      'Document features must be an array',
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  const seenIds = new Set<string>();
  const features: FeatureNode[] = rawFeatures.map((feat, idx) =>
    validateAndNormalizeFeatureNode(feat, idx, seenIds, sourceVersion, expectedVersion),
  );

  const rawRollback = rawDoc['rollbackFeatureId'];
  let rollbackFeatureId: string | null;
  if (rawRollback === null) {
    rollbackFeatureId = null;
  } else if (typeof rawRollback === 'string' && rawRollback.trim().length > 0) {
    if (!seenIds.has(rawRollback)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document rollbackFeatureId "${rawRollback}" does not match any feature in the tree`,
        { sourceVersion, targetVersion: expectedVersion },
      );
    }
    rollbackFeatureId = rawRollback;
  } else {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Document rollbackFeatureId must be null or an existing feature id, received ${String(rawRollback)}`,
      { sourceVersion, targetVersion: expectedVersion },
    );
  }

  let parameters: UserParameterSpec[] | undefined;
  let evaluatedParameters: ParameterTableEvaluation = { values: {}, evaluationOrder: [] };
  const rawParameters = rawDoc['parameters'];
  if (rawParameters !== undefined) {
    if (!Array.isArray(rawParameters)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Document parameters must be an array when provided',
        { sourceVersion, targetVersion: expectedVersion },
      );
    }
    const normalizedParams: UserParameterSpec[] = [];
    for (let idx = 0; idx < rawParameters.length; idx++) {
      const entry: unknown = rawParameters[idx];
      if (!isPlainRecord(entry)) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameter at index ${String(idx)} must be an object`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      if (typeof entry['name'] !== 'string' || typeof entry['expression'] !== 'string') {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameter at index ${String(idx)} requires string name and expression`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      if (
        entry['unit'] !== undefined &&
        (typeof entry['unit'] !== 'string' || !isParameterUnit(entry['unit']))
      ) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameter "${entry['name']}" has unsupported unit "${String(entry['unit'])}"`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      if (entry['comment'] !== undefined && typeof entry['comment'] !== 'string') {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameter "${entry['name']}" comment must be a string when provided`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      try {
        normalizedParams.push(
          normalizeUserParameterSpec({
            name: entry['name'],
            expression: entry['expression'],
            ...(entry['unit'] !== undefined ? { unit: entry['unit'] as ParameterUnit } : {}),
            ...(entry['comment'] !== undefined ? { comment: entry['comment'] } : {}),
          }),
        );
      } catch (error: unknown) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Invalid document parameter "${entry['name']}": ${detail}`,
          { sourceVersion, targetVersion: expectedVersion, cause: error },
        );
      }
    }

    try {
      evaluatedParameters = evaluateParameterTable(normalizedParams);
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document parameter table validation failed: ${detail}`,
        { sourceVersion, targetVersion: expectedVersion, cause: error },
      );
    }

    if (normalizedParams.length > 0) {
      parameters = normalizedParams;
    }
  }

  let parameterBindings: FeatureParameterBinding[] | undefined;
  const rawBindings = rawDoc['parameterBindings'];
  if (rawBindings !== undefined) {
    if (!Array.isArray(rawBindings)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Document parameterBindings must be an array when provided',
        { sourceVersion, targetVersion: expectedVersion },
      );
    }
    const featureById = new Map<string, FeatureNode>(features.map((f) => [f.id, f]));
    const seenBindingKeys = new Set<string>();
    const normalizedBindings: FeatureParameterBinding[] = [];

    for (let idx = 0; idx < rawBindings.length; idx++) {
      const entry: unknown = rawBindings[idx];
      if (!isPlainRecord(entry)) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameterBinding at index ${String(idx)} must be an object`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      if (
        typeof entry['featureId'] !== 'string' ||
        typeof entry['targetPath'] !== 'string' ||
        typeof entry['expression'] !== 'string'
      ) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameterBinding at index ${String(idx)} requires string featureId, targetPath, and expression`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }

      let normalized: FeatureParameterBinding;
      try {
        normalized = normalizeFeatureParameterBinding({
          featureId: entry['featureId'],
          targetPath: entry['targetPath'],
          expression: entry['expression'],
        });
      } catch (error: unknown) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Invalid document parameterBinding at index ${String(idx)}: ${detail}`,
          { sourceVersion, targetVersion: expectedVersion, cause: error },
        );
      }

      const targetFeature = featureById.get(normalized.featureId);
      if (targetFeature === undefined) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameterBinding references unknown featureId "${normalized.featureId}"`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }

      const bindingKey = `${normalized.featureId}::${normalized.targetPath}`;
      if (seenBindingKeys.has(bindingKey)) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document contains duplicate parameterBinding for "${normalized.featureId}.${normalized.targetPath}"`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      seenBindingKeys.add(bindingKey);

      try {
        validateFeatureParameterBinding(targetFeature, normalized, evaluatedParameters.values);
      } catch (error: unknown) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document parameterBinding "${normalized.featureId}.${normalized.targetPath}" failed validation: ${detail}`,
          { sourceVersion, targetVersion: expectedVersion, cause: error },
        );
      }

      normalizedBindings.push(normalized);
    }

    if (normalizedBindings.length > 0) {
      normalizedBindings.sort((a, b) =>
        a.featureId !== b.featureId
          ? a.featureId.localeCompare(b.featureId)
          : a.targetPath.localeCompare(b.targetPath),
      );
      parameterBindings = normalizedBindings;
    }
  }

  let configurations: DocumentConfigurationTable | undefined;
  const rawConfigs = rawDoc['configurations'];
  if (rawConfigs !== undefined) {
    if (!isPlainRecord(rawConfigs)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Document configurations must be an object when provided',
        { sourceVersion, targetVersion: expectedVersion },
      );
    }
    const rawActiveId = rawConfigs['activeConfigurationId'];
    if (rawActiveId !== null && typeof rawActiveId !== 'string') {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Document configurations.activeConfigurationId must be a string or null',
        { sourceVersion, targetVersion: expectedVersion },
      );
    }
    const rawRows = rawConfigs['rows'];
    if (!Array.isArray(rawRows)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Document configurations.rows must be an array',
        { sourceVersion, targetVersion: expectedVersion },
      );
    }

    const parsedRows: DocumentConfigurationRow[] = [];
    for (let idx = 0; idx < rawRows.length; idx++) {
      const entry: unknown = rawRows[idx];
      if (!isPlainRecord(entry)) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document configuration row at index ${String(idx)} must be an object`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      const rawOverrides = entry['parameterOverrides'];
      if (
        typeof entry['id'] !== 'string' ||
        typeof entry['name'] !== 'string' ||
        !isPlainRecord(rawOverrides)
      ) {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document configuration row at index ${String(idx)} requires string id, string name, and object parameterOverrides`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      const parameterOverrides: Record<string, string> = {};
      for (const [k, v] of Object.entries(rawOverrides)) {
        if (typeof v !== 'string') {
          throw new DocumentMigrationError(
            'INVALID_SCHEMA',
            `Document configuration row "${entry['id']}" override "${k}" must be a string`,
            { sourceVersion, targetVersion: expectedVersion },
          );
        }
        parameterOverrides[k] = v;
      }
      let suppressedFeatureIds: string[] | undefined;
      if (entry['suppressedFeatureIds'] !== undefined) {
        if (
          !Array.isArray(entry['suppressedFeatureIds']) ||
          entry['suppressedFeatureIds'].some((item: unknown) => typeof item !== 'string')
        ) {
          throw new DocumentMigrationError(
            'INVALID_SCHEMA',
            `Document configuration row "${entry['id']}" suppressedFeatureIds must be an array of strings`,
            { sourceVersion, targetVersion: expectedVersion },
          );
        }
        suppressedFeatureIds = entry['suppressedFeatureIds'] as string[];
      }
      if (entry['description'] !== undefined && typeof entry['description'] !== 'string') {
        throw new DocumentMigrationError(
          'INVALID_SCHEMA',
          `Document configuration row "${entry['id']}" description must be a string`,
          { sourceVersion, targetVersion: expectedVersion },
        );
      }
      parsedRows.push({
        id: entry['id'],
        name: entry['name'],
        parameterOverrides,
        ...(suppressedFeatureIds !== undefined ? { suppressedFeatureIds } : {}),
        ...(entry['description'] !== undefined ? { description: entry['description'] } : {}),
      });
    }

    try {
      configurations = cloneConfigurationTable({
        activeConfigurationId: rawActiveId,
        rows: parsedRows,
      });
      if (configurations !== undefined) {
        const featureById = new Map<string, FeatureNode>(features.map((f) => [f.id, f]));
        for (const row of configurations.rows) {
          const rowEval = validateConfigurationRow(row, parameters);
          if (parameterBindings !== undefined && parameterBindings.length > 0) {
            const suppressedSet = new Set<string>(row.suppressedFeatureIds ?? []);
            for (const binding of parameterBindings) {
              if (suppressedSet.has(binding.featureId)) {
                continue;
              }
              const target = featureById.get(binding.featureId);
              if (target !== undefined) {
                validateFeatureParameterBinding(target, binding, rowEval.values);
              }
            }
          }
        }
      }
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document configurations validation failed: ${detail}`,
        { sourceVersion, targetVersion: expectedVersion, cause: error },
      );
    }
  }

  return {
    schemaVersion,
    name: rawName,
    precisionProfile: rawProfile,
    features,
    rollbackFeatureId,
    nextFeatureSequence: rawNextSeq,
    nextKindSequence,
    ...(parameters !== undefined ? { parameters } : {}),
    ...(parameterBindings !== undefined ? { parameterBindings } : {}),
    ...(configurations !== undefined ? { configurations } : {}),
  };
}

/**
 * Built-in `v0 -> v1` migrator upgrading legacy unversioned SJ Cad DocumentState objects
 * (missing `schemaVersion`, `rollbackFeatureId`, per-feature `suppressed`, or newer
 * `nextKindSequence` counters) into canonical `v1`.
 */
function migrateV0ToV1(payload: Record<string, unknown>): Record<string, unknown> {
  const upgradedFeatures = Array.isArray(payload['features'])
    ? payload['features'].map((entry: unknown) => {
        if (!isPlainRecord(entry)) {
          return entry;
        }
        return {
          ...entry,
          suppressed: entry['suppressed'] === undefined ? false : entry['suppressed'],
        };
      })
    : payload['features'];

  let upgradedCounters: unknown = payload['nextKindSequence'];
  if (isPlainRecord(upgradedCounters)) {
    const filled: Record<string, unknown> = { ...upgradedCounters };
    for (const kind of REQUIRED_KIND_SEQUENCE_KEYS) {
      if (filled[kind] === undefined) {
        filled[kind] = 1;
      }
    }
    upgradedCounters = filled;
  }

  return {
    ...payload,
    schemaVersion: 1,
    rollbackFeatureId:
      payload['rollbackFeatureId'] === undefined ? null : payload['rollbackFeatureId'],
    features: upgradedFeatures,
    nextKindSequence: upgradedCounters,
  };
}

const BUILTIN_MIGRATORS: Readonly<Record<number, DocumentMigrator>> = {
  0: migrateV0ToV1,
};

/**
 * Validate and forward-migrate a parsed `.sjcad.json` envelope or legacy unversioned `v0`
 * DocumentState payload to `targetVersion` (defaults to `CURRENT_DOCUMENT_SCHEMA_VERSION`).
 */
export function migrateDocumentPayload(
  raw: unknown,
  migrators?: Readonly<Record<number, DocumentMigrator>>,
  targetVersion: number = CURRENT_DOCUMENT_SCHEMA_VERSION,
): DocumentState {
  if (!isNonNegativeInt(targetVersion)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      `Target schemaVersion must be a non-negative integer, received ${String(targetVersion)}`,
      { targetVersion },
    );
  }

  if (!isPlainRecord(raw)) {
    throw new DocumentMigrationError(
      'INVALID_SCHEMA',
      'Serialized document payload must be a JSON object',
      { targetVersion },
    );
  }

  let sourceVersion: number;
  let workingDoc: Record<string, unknown>;

  if ('format' in raw) {
    if (raw['format'] !== 'sjcad-document') {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Unsupported document format "${String(raw['format'])}"; expected "sjcad-document"`,
        { targetVersion },
      );
    }
    const envVersion = raw['schemaVersion'];
    if (!isNonNegativeInt(envVersion)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Envelope schemaVersion must be a non-negative integer, received ${String(envVersion)}`,
        { targetVersion },
      );
    }
    const innerDoc = raw['document'];
    if (!isPlainRecord(innerDoc)) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        'Envelope document field must be an object',
        { sourceVersion: envVersion, targetVersion },
      );
    }
    if (
      'schemaVersion' in innerDoc &&
      innerDoc['schemaVersion'] !== undefined &&
      innerDoc['schemaVersion'] !== envVersion
    ) {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Envelope schemaVersion (${String(envVersion)}) does not match embedded schemaVersion (${String(innerDoc['schemaVersion'])})`,
        { sourceVersion: envVersion, targetVersion },
      );
    }
    sourceVersion = envVersion;
    workingDoc = { ...innerDoc, schemaVersion: sourceVersion };
  } else {
    const rawVersion = raw['schemaVersion'];
    if (rawVersion === undefined) {
      // Legacy unversioned v0 DocumentState snapshot.
      sourceVersion = 0;
    } else if (isNonNegativeInt(rawVersion)) {
      sourceVersion = rawVersion;
    } else {
      throw new DocumentMigrationError(
        'INVALID_SCHEMA',
        `Document schemaVersion must be a non-negative integer, received ${String(rawVersion)}`,
        { targetVersion },
      );
    }
    workingDoc = { ...raw };
  }

  if (sourceVersion > targetVersion) {
    throw new DocumentMigrationError(
      'UNSUPPORTED_FUTURE_VERSION',
      `Document schemaVersion ${String(sourceVersion)} is newer than supported version ${String(targetVersion)}`,
      { sourceVersion, targetVersion },
    );
  }

  const effectiveMigrators: Record<number, DocumentMigrator> = {
    ...BUILTIN_MIGRATORS,
    ...(migrators ?? {}),
  };

  let currentVersion = sourceVersion;
  while (currentVersion < targetVersion) {
    const stepMigrator = effectiveMigrators[currentVersion];
    if (typeof stepMigrator !== 'function') {
      throw new DocumentMigrationError(
        'MIGRATION_FAILED',
        `No migrator registered to upgrade document from schemaVersion ${String(currentVersion)} to ${String(currentVersion + 1)}`,
        { sourceVersion, targetVersion },
      );
    }

    let nextPayload: Record<string, unknown>;
    try {
      nextPayload = stepMigrator({ ...workingDoc });
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new DocumentMigrationError(
        'MIGRATION_FAILED',
        `Migration from schemaVersion ${String(currentVersion)} to ${String(currentVersion + 1)} failed: ${detail}`,
        { sourceVersion, targetVersion, cause: error },
      );
    }

    if (!isPlainRecord(nextPayload)) {
      throw new DocumentMigrationError(
        'MIGRATION_FAILED',
        `Migrator for schemaVersion ${String(currentVersion)} must return an object`,
        { sourceVersion, targetVersion },
      );
    }

    currentVersion += 1;
    if (nextPayload['schemaVersion'] === undefined) {
      workingDoc = { ...nextPayload, schemaVersion: currentVersion };
    } else if (nextPayload['schemaVersion'] !== currentVersion) {
      throw new DocumentMigrationError(
        'MIGRATION_FAILED',
        `Migrator produced unexpected schemaVersion ${String(nextPayload['schemaVersion'])} (expected ${String(currentVersion)})`,
        { sourceVersion, targetVersion },
      );
    } else {
      workingDoc = { ...nextPayload };
    }
  }

  return validateAndNormalizeDocumentState(workingDoc, sourceVersion, targetVersion);
}

function canonicalizeJsonValue(value: unknown): unknown {
  if (typeof value === 'number') {
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeJsonValue);
  }
  if (isPlainRecord(value)) {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(value).sort();
    for (const key of keys) {
      const entry = value[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeJsonValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Serialize a DocumentState into a deterministic, canonical `.sjcad.json` envelope string.
 * Contains zero volatile wall-clock timestamps so repeated calls produce byte-identical output.
 */
export function serializeDocument(state: DocumentState): string {
  const targetVersion =
    isNonNegativeInt(state.schemaVersion)
      ? state.schemaVersion
      : CURRENT_DOCUMENT_SCHEMA_VERSION;
  const normalized = validateAndNormalizeDocumentState(
    state as unknown as Record<string, unknown>,
    targetVersion,
    targetVersion,
  );
  const envelope: SerializedDocumentEnvelope = {
    format: 'sjcad-document',
    schemaVersion: normalized.schemaVersion,
    document: normalized,
  };
  return `${JSON.stringify(canonicalizeJsonValue(envelope), null, 2)}\n`;
}

/**
 * Parse, migrate, and validate a `.sjcad.json` (or legacy `v0` JSON) string into a normalized
 * DocumentState. Throws `DocumentMigrationError` on malformed JSON, corrupted schema, or
 * unsupported future versions.
 */
export function deserializeDocument(
  json: string,
  migrators?: Readonly<Record<number, DocumentMigrator>>,
  targetVersion: number = CURRENT_DOCUMENT_SCHEMA_VERSION,
): DocumentState {
  if (typeof json !== 'string') {
    throw new DocumentMigrationError(
      'INVALID_JSON',
      'Serialized document input must be a JSON string',
      { targetVersion },
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json) as unknown;
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new DocumentMigrationError(
      'INVALID_JSON',
      `Failed to parse document JSON: ${detail}`,
      { targetVersion, cause: error },
    );
  }

  return migrateDocumentPayload(parsed, migrators, targetVersion);
}
