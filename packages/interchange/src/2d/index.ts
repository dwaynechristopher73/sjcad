export {
  CLIPPER_SCALE,
  computePolygonsBounds,
  ensurePolygonWinding,
  MAX_ABS_SCALED_COORD,
  signedPolygonArea,
  type Bounds2D,
  type MultiPolygon2D,
  type PointInPolygonClassification,
  type Polygon2D,
  type Polygon2DKernel,
  type PolygonBooleanOp,
  type PolygonEndType,
  type PolygonFillRule,
  type PolygonJoinType,
  type PolygonOffsetDiagnostic,
  type PolygonOffsetOptions,
  type PolygonOffsetResult,
} from './polygon-kernel.js';

export { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';

export {
  approximateCurveWithBiarcs,
  computeContourLength,
  computeCurveLength,
  computeCurvesBounds,
  computeDocumentBounds,
  curveEndPoint,
  curveStartPoint,
  discretizeContour,
  discretizeCurve,
  dist2D,
  evaluateBSpline,
  evaluateCubicBezier,
  evaluateCubicBezierDerivative,
  expandBSplineKnots,
  formatFixedNumber,
  getBSplineDomain,
  getCurveApproxToleranceMm,
  getDefaultExportDigits,
  isContourClosed,
  LAYER_CUT_PRIORITY,
  measureCurveApproximationError,
  normalizeContourWinding,
  normalizeZero,
  OPERATION_LAYERS,
  polygonToContour2D,
  reverseContour,
  reverseCurve,
  signedContourArea,
  sortContoursInnerBeforeOuter,
  type Contour2D,
  type ContourRole,
  type Curve2D,
  type Export2DDocument,
  type Export2DResult,
  type Export2DStats,
  type ExportDiagnostic,
  type ExportDiagnosticCode,
  type KerfCompensationOptions,
  type KerfJoinMode,
  type LaserPalettePreset,
  type Layer2D,
  type LineOrArcCurve2D,
  type OperationLayer,
  type TextAnnotation2D,
} from './export-2d-ir.js';

export {
  applyKerfCompensation,
  computeKerfFromCoupon,
  createDefaultKerfLibrary,
  DEFAULT_KERF_PRESETS,
  KerfLibrary,
  type ApplyKerfResult,
  type KerfPreset,
  type KerfPresetKey,
  type KerfSourceTag,
} from './kerf-library.js';

export {
  exportToSvg,
  getPaletteHex,
  LIGHTBURN_PALETTE,
  RDWORKS_PALETTE,
  TROTEC_EPILOG_PALETTE,
  type SvgExportOptions,
} from './svg-exporter.js';

export {
  auditDxf,
  DXF_LAYER_SPECS,
  exportToDxf,
  type DxfAuditReport,
  type DxfExportOptions,
  type DxfLayerSpec,
  type DxfSplineMode,
  type DxfVersion,
} from './dxf-exporter.js';

export {
  DEFAULT_CLICKER_PRESSES,
  exportClickerDie,
  type ClickerDieContourRuleLength,
  type ClickerDieExportResult,
  type ClickerDieOptions,
  type ClickerDiePressCheck,
  type ClickerDieReport,
  type ClickerDieTonnageStatus,
  type ClickerPressSpec,
} from './clicker-die.js';

export {
  DEFAULT_LASER_BED_MM,
  exportTiled2D,
  type ExportTile,
  type TiledExportOptions,
  type TiledExportResult,
} from './tiled-export.js';

export {
  importDxfToSketch,
  type DxfDetectedUnits,
  type DxfImportDiagnostic,
  type DxfImportDiagnosticCode,
  type DxfImportOptions,
  type DxfImportResult,
} from './dxf-importer.js';
