export {
  validateBoxParams,
  validateCylinderParams,
  validateSphereParams,
  validateVec3,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type CylinderParams,
  type PlanarFaceInfo,
  type ShapeId,
  type SphereParams,
  type StepExportOptions,
  type StepSchema,
  type TessellatedMesh,
  type TessellatedMeshWithFaces,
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
  normalizeExtrudeParams,
  normalizeOrigin,
  normalizeRevolveParams,
  normalizeSketchParams,
  normalizeSphereParams,
  type BooleanOperationKind,
  type DocumentCommand,
  type DocumentEvaluation,
  type DocumentState,
  type DocumentStepExportOptions,
  type EvaluatedFeature,
  type ExtrudeExtent,
  type ExtrudeFeatureParams,
  type FeatureId,
  type FeatureInput,
  type FeatureKind,
  type FeatureNode,
  type FeatureUpdatePatch,
  type KindSequenceCounters,
  type NormalizedBoxParams,
  type NormalizedCylinderParams,
  type NormalizedPrimitiveParams,
  type NormalizedSphereParams,
  type PrimitiveKind,
  type RevolveAxis,
  type RevolveFeatureParams,
  type SketchFeatureParams,
} from './document/feature-schema.js';

export {
  formatLength,
  fromCanonicalMm,
  getPrecisionProfile,
  isPrecisionProfileId,
  PRECISION_PROFILES,
  toCanonicalMm,
  type DisplayUnit,
  type PrecisionProfile,
  type PrecisionProfileId,
  type ProfileTessellationDefaults,
} from './precision/precision-profile.js';

export {
  DocumentSession,
  type DocumentSessionOptions,
} from './document/document-session.js';

export {
  createRectangleSketchPrimitives,
  resolveOriginPlaneFrame,
  type CreateRectangleSketchOptions,
  type OriginPlaneId,
  type PlanarFaceSelector,
  type RectangleSketchPrimitives,
  type SketchArcEntity,
  type SketchCircleEntity,
  type SketchConstraint,
  type SketchConstraintId,
  type SketchData,
  type SketchEntity,
  type SketchEntityId,
  type SketchLineEntity,
  type SketchPlaneFrame,
  type SketchPlaneRef,
  type SketchPointEntity,
  type SketchPointId,
  type TangentMode,
  type Vec2,
} from './sketch/sketch-schema.js';

export {
  extractSketchProfiles,
  type SketchProfileId,
  type SketchProfileLoop,
  type SketchProfileRegion,
  type SketchProfileSegment,
} from './sketch/profile-extractor.js';

export {
  type SketchDragTarget,
  type SketchSolveOptions,
  type SketchSolver,
  type SketchSolveResult,
  type SketchSolveStatus,
} from './sketch/solver/sketch-solver.js';

export { createDoglegSketchSolver } from './sketch/solver/dogleg-solver.js';
