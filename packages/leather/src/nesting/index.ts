export type {
  GrainLockMode,
  HideDefectZone,
  NestablePartInput,
  NestedPartPlacement,
  NestingResult,
  NestingSheetSpec,
} from './nesting-schema.js';

export {
  asAxisAlignedRectangle,
  cleanRing,
  computeMultiPolygonArea,
  convexMinkowskiSum,
  createMulberry32,
  decomposeToConvexPolygons,
  isConvexCcw,
  negatePolygonCcw,
  normalizeAngleRad,
  polygonCentroid,
  transformPolygon,
  translateMultiPolygon,
  translatePolygon,
  triangulateSimplePolygon,
} from './geometry-2d.js';

export {
  computeAllowedRotations,
  computeExactIfp,
  computeExactNfp,
  computeGrainAlignmentErrorDeg,
  NfpCache,
  type ComputedIfp,
} from './nfp.js';

export { nestLeatherPatterns } from './nester.js';
