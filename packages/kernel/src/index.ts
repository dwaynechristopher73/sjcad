export {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  validateVec3,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type CylinderParams,
  type ShapeId,
  type SphereParams,
  type StepExportOptions,
  type StepSchema,
  type TessellatedMesh,
  type TessellationOptions,
  type Vec3,
} from './port/brep-kernel.js';

export {
  createOcctWasmKernel,
  type OcctWasmKernelOptions,
} from './adapter/occt-wasm-kernel.js';

export {
  cloneBoundingBox,
  cloneDocumentState,
  cloneFeatureNode,
  defaultFeatureName,
  getFeatureSignature,
  mergeBoundingBoxes,
  normalizeBoxParams,
  normalizeCylinderParams,
  normalizeOrigin,
  normalizeSphereParams,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type EvaluatedFeature,
  type FeatureId,
  type FeatureInput,
  type FeatureNode,
  type FeatureUpdatePatch,
  type KindSequenceCounters,
  type NormalizedBoxParams,
  type NormalizedCylinderParams,
  type NormalizedPrimitiveParams,
  type NormalizedSphereParams,
  type PrimitiveKind,
} from './document/feature-schema.js';

export {
  DocumentSession,
  type DocumentSessionOptions,
} from './document/document-session.js';
