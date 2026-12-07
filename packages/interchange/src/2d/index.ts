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
  scaleExport2DDocument,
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
  tonnageFactorTonsPerInchToLbfPerMm,
  validateClickerDieBatch,
  type ClickerDieBatchItemReport,
  type ClickerDieBatchOptions,
  type ClickerDieBatchReport,
  type ClickerDieBedStatus,
  type ClickerDieContourRuleLength,
  type ClickerDieExportResult,
  type ClickerDieOptions,
  type ClickerDiePressCheck,
  type ClickerDieReport,
  type ClickerDieTonnageStatus,
  type ClickerPressSpec,
} from './clicker-die.js';

export {
  compensateContourForKnife,
  compensateDragKnifeContour,
  compensateTangentialKnifeContour,
  computeDragKnifeArcCompensation,
  DEFAULT_DRAG_CORNER_OVERCUT_MM,
  DEFAULT_DRAG_LOOP_OVERLAP_MM,
  DEFAULT_DRAG_SWIVEL_MAX_STEP_DEG,
  DEFAULT_DRAG_SWIVEL_THRESHOLD_DEG,
  DEFAULT_TANGENTIAL_CORNER_OVERCUT_MM,
  DEFAULT_TANGENTIAL_LIFT_THRESHOLD_DEG,
  DRAG_KNIFE_TIGHT_RADIUS_FACTOR,
  simulateDragKnifeTip,
  validateKnifeCompensationOptions,
  type DragKnifeArcCompensation,
  type DragKnifeCompensatedArcRecord,
  type DragKnifeCompensationResult,
  type DragKnifeOptions,
  type DragKnifeSimulationResult,
  type DragKnifeSwivelArc,
  type KnifeCompensationOptions,
  type KnifeCompensationResult,
  type SimulateDragKnifeTipOptions,
  type TangentialKnifeCompensationResult,
  type TangentialKnifeOptions,
  type TangentialKnifeStep,
  type TangentialZAction,
} from './knife-kinematics.js';

export {
  DEFAULT_HPGL_CHORD_TOLERANCE_MM,
  DEFAULT_HPGL_TOOL_SLOTS,
  DEFAULT_HPGL_UNITS_PER_MM,
  exportToHpgl,
  parseHpgl,
  type HpglExportOptions,
  type HpglParsedStroke,
  type HpglParseOptions,
  type HpglParseResult,
  type HpglToolSlotConfig,
} from './hpgl-exporter.js';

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

export * from './hlr-projection.js';
export * from './sheet-metal-export.js';
export * from './leather-cam-layers.js';
export * from './tajima-dst-exporter.js';
export * from './technical-drawing-schema.js';
export * from './technical-drawing-layout.js';
export * from './pdf-writer.js';
export * from './technical-drawing-brep.js';
export * from './technical-drawing-gdt.js';
export * from './technical-drawing-multisheet.js';
export * from './technical-drawing-gdt-brep.js';
