import type {
  ActiveMoldCompensationMeta,
  AffineMatrix3x4,
  BoundingBox,
  DocumentCommand,
  DocumentEvaluation,
  DocumentMigrationErrorCode,
  EdgeDescriptor,
  FaceDescriptor,
  FeatureId,
  FeatureInput,
  M4SketchConstraint,
  M4SketchEntity,
  ParameterDimensionKind,
  ParameterErrorCode,
  ParameterUnit,
  PlanarFaceInfo,
  PrecisionProfileId,
  SheetMetalDfmWarning,
  SheetMetalMaterialPresetId,
  SketchDragTarget,
  SketchProfileRegion,
  SketchSolveResult,
  StepSchema,
  TessellatedMesh,
  TimelineReorderErrorCode,
  TopologyErrorCode,
  Vec3,
} from '@sjcad/kernel';
import type {
  AssemblyMateKindV2,
  BearingContaminationClassId,
  BearingHousingMaterialId,
  BearingLubricantId,
  BearingPresetId,
  BearingSourceTag,
  BearingWorkbenchMode,
  BellevilleCharacteristicRegime,
  BellevilleMaterialId,
  BoltLubricationPresetId,
  BoltPropertyClassId,
  CustomBearingHousingMaterialOverride,
  CustomBearingSpecOverride,
  CustomBellevilleMaterialOverride,
  CustomSpringWireMaterialOverride,
  DuplexBearingArrangement,
  GrashofLinkageClass,
  MateSolveStatus,
  PairContactStatus,
  RadialCamMotionLaw,
  SpringSourceTag,
  SpringsBenchMode,
  SpringWireMaterialId,
  TorsionLoadingDirection,
} from '@sjcad/assembly';
import type {
  AutomaticWindingMechanismKind,
  BearingHousingHoleZone,
  CalendarDriveKind,
  CalendarSpringAlloyId,
  CalendarTorqueBudgetStatus,
  CaliberChronometryPresetId,
  CaseRotorWorkbenchPresetId,
  ChronographClutchKind,
  ChronographClutchStatus,
  ColumnWheelStatus,
  ComplicationsWorkbenchPresetId,
  ElastomerCompoundId,
  HairspringCurveKind,
  HeartCamResetStatus,
  JumperSpringStatus,
  MainspringAlloyId,
  MicroScrewDesignation,
  QuicksetWindowStatus,
  ORingGlandOrientation,
  PmiToleranceStackLinkResult,
  RotorAlloyId,
  RotorBearingKind,
  WatchToothProfileMode,
  WaterResistanceScreeningTier,
} from '@sjcad/horology';
import type {
  BackPlotVerificationReport,
  BendingStressStatus,
  CamAxisTier,
  CamMaterialPresetId,
  CamSourceTag,
  CamWcsOffset,
  ChatterStabilityStatus,
  ChipThinningStatus,
  CornerEngagementStatus,
  CustomSpindleFrfInput,
  DeflectionStatus,
  DrillMechanicsStatus,
  EndmillSubstrateKind,
  HighSpeedMachineId,
  HighSpeedWorkbenchMode,
  HolemakingToolMaterialId,
  HolemakingWorkbenchMode,
  MillTurnBackPlotReport,
  MillTurnMachinePresetId,
  PeckCycleTier,
  PostDialectId,
  PostProcessOutput,
  RigidTapStatus,
  SpindlePowerTorqueStatus,
  TapChamferKind,
  TapStyleKind,
  ThreadMillClearanceStatus,
  ThreadMillDeflectionStatus,
  ThreadMillFeedStatus,
  ThreadSideKind,
  ThreadStandardPresetId,
  TrochoidalSlotStatus,
  TurningBackPlotReport,
  TurningDialectId,
  TurningMachineStyle,
  WorkholdingFixtureKind,
  WorkholdingFlipMode,
  WorkholdingMachineId,
  WorkholdingProbeBackPlotReport,
  WorkholdingProbeCycleKind,
  WorkholdingProbeDialect,
} from '@sjcad/cam';
import type {
  AnchorGoverningMode,
  AnchorStitchPatternKind,
  AnchorStructuralStatus,
  BeltMeasurementDatum,
  BeltSizeSystem,
  BeltStylePreset,
  BombeProfileKind,
  ChapeBarFitStatus,
  ClosureSourceTag,
  DevelopabilityClass,
  FastenerStackupResult,
  GrainLockMode,
  GussetConstructionKind,
  HandleArchBendStatus,
  HandleWrapGrainStatus,
  HideCutRegionId,
  HideMaterialProfile,
  LacingPatternKind,
  LeatherClosureWorkbenchMode,
  LeatherCutProcess,
  LeatherFastenerKind,
  LeatherFormingWorkbenchMode,
  LeatherProductionMode,
  MultiPlyClickerTonnageEvaluation,
  NeedleFitStatus,
  SeamStitchMode,
  SeamTensionBalanceStatus,
  SpecialtyCutListReport,
  SpecialtyLeatherConstructionMode,
  SquishElasticityPreset,
  SquishElasticityWeights,
  TurnedBagTemper,
  TurnedCornerStatus,
  UnrollAlgorithmUsed,
  WalletStyleKind,
  WatchStrapStyleKind,
  WetMoldCavityFitStatus,
  WetMoldPressForceStatus,
  WetMoldStretchStatus,
  ZipperCornerStatus,
  ZipperElementKind,
  ZipperGaugeClass,
  ZipperSliderParkStatus,
  ZipperTapeEngagementStatus,
} from '@sjcad/leather';
import type {
  BatchExportFormat,
  BatchExportManifest,
  CalibrationCouponId,
  CastingShrinkPresetId,
  ClickerDieBatchReport,
  ClickerDieReport,
  ClickerPressSpec,
  DrawingDisplayUnit,
  DrawingSheetFormatId,
  DrawingSheetOrientation,
  DxfAuditReport,
  Pmi3DAnnotationScene,
  DxfVersion,
  GdtCharacteristicId,
  GdtMaterialModifier,
  KerfPreset,
  LaserPalettePreset,
  MaterialCompensationCalibrationOverride,
  MaterialCompensationConfig,
  MaterialCompensationEvaluation,
  MaterialCompensationPresetV1,
  MultiSheetDrawingMode,
  OfflineAccuracyReportV1,
  OfflineArtifactFormat,
  OfflineVerificationCertificateV1,
  ProjectionAngleConvention,
  ResinPrinterPresetId,
  ResolvedMaterialCompensation,
  ShopCalibrationOverlayInput,
  StandardViewName,
  VirtualMachinePresetV1,
} from '@sjcad/interchange';
import type {
  CurvatureMetricChannel,
  SurfaceAnalysisMode,
} from '../viewport/surface-analysis-overlay.js';

export type UnrollSurfacePreset = 'dome' | 'saddle' | 'cone-frustum' | 'ruled-loft';
export type LeatherStudioTemplateKind =
  | 'belt'
  | 'wallet'
  | 'watch-strap'
  | 'gusset'
  | 'specialty-multi-ply'
  | 'production-grading-lacing'
  | 'forming-mold-seam'
  | 'closure-handle-anchor';
export type Tier1Export2DFormat = 'svg' | 'dxf' | 'clicker-die' | 'tiled-belt' | 'hpgl';
export type Tier1Export3DFormat = 'stl' | '3mf' | 'setup-sheet-md' | 'setup-sheet-json';
export type NurbsPreviewPreset = 'ruled' | 'lofted' | 'network';
export type HpglKnifeMode = 'none' | 'drag' | 'tangential';

export interface StudioMetadataPayload {
  readonly hides: readonly HideMaterialProfile[];
  readonly tanneries: Readonly<Record<string, string>>;
  readonly kerfPresets: readonly KerfPreset[];
  readonly clickerPresses: readonly ClickerPressSpec[];
  readonly laserBedMm: { readonly widthMm: number; readonly heightMm: number };
  readonly squishPresets: readonly SquishElasticityPreset[];
}

export interface UnrollSquishRequestParams {
  readonly surfacePreset: UnrollSurfacePreset;
  readonly elasticityPreset: SquishElasticityPreset;
  readonly hideId: string;
  readonly customWeights?: SquishElasticityWeights | undefined;
  readonly measuredStretchOverridePct?: number | null | undefined;
}

export interface UnrollSquishResultPayload {
  readonly patternId: string;
  readonly surfacePreset: UnrollSurfacePreset;
  readonly elasticityPreset: SquishElasticityPreset;
  readonly developabilityClass: DevelopabilityClass;
  readonly algorithmUsed: UnrollAlgorithmUsed;
  readonly area3DMm2: number;
  readonly area2DMm2: number;
  readonly areaDeltaPct: number;
  readonly maxBoundaryEdgeErrorMm: number;
  readonly maxArealStrainPct: number;
  readonly maxLinearStretchPct: number;
  readonly maxLinearCompressionPct: number;
  readonly invertedTriangleCount: number;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly vertices3D: Float32Array;
  readonly triangles: Uint32Array;
  readonly perTriangleArealStrain: Float32Array;
  readonly perTriangleMaxStretch: Float32Array;
  readonly perTriangleMinStretch: Float32Array;
  readonly squishBackCurve3D: Float32Array;
  readonly squishBack: {
    readonly sampleCount: number;
    readonly maxRoundTripErrorMm: number;
    readonly allInsideDomain: boolean;
    readonly maxBoundaryDistanceMm: number;
  };
  readonly hideValidation: {
    readonly hideId: string;
    readonly hideName: string;
    readonly tannage: string;
    readonly resolvedPreset: SquishElasticityPreset;
    readonly hasMeasuredStretchLimits: boolean;
    readonly withinLimits: boolean | null;
    readonly diagnostics: readonly string[];
  };
  readonly svgPreview: string;
  readonly warnings: readonly string[];
  readonly durationMs: number;
}

export interface LeatherSpecialtyRequestParams {
  readonly mode: SpecialtyLeatherConstructionMode;
  readonly bombeProfile?: BombeProfileKind | undefined;
  readonly primaryLengthMm: number;
  readonly finishedWidthMm: number;
  readonly primaryParamMm: number;
  readonly stitchPitchMm: number;
  readonly cutProcess?: LeatherCutProcess | undefined;
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
}

export interface LeatherSpecialtyCutListSummary {
  readonly mode: SpecialtyLeatherConstructionMode;
  readonly plyCount: number;
  readonly maxWidthDeltaMm: number;
  readonly maxLengthDeltaMm: number;
  readonly allMatingSeamsMatched: boolean;
  readonly totalAreaMm2: number;
  readonly totalCuttingRuleMm: number;
  readonly totalCuttingRuleIn: number;
  readonly tonnageStatus: SpecialtyCutListReport['tonnageStatus'];
  readonly requiredTonnageTons: number | null;
  readonly recommendedPress: string;
  readonly co2LaserBlocked: boolean;
  readonly safeCuttingFallback: SpecialtyCutListReport['safeCuttingFallback'];
  readonly blockingErrors: readonly string[];
  readonly recommendedCobraNeedleNm: number;
  readonly estimatedThreadLengthM: number;
  readonly cutListMarkdown: string;
}

export interface LeatherProductionRequestParams {
  readonly mode: LeatherProductionMode;
  readonly hideCutRegionId: HideCutRegionId;
  readonly fastenerKind: LeatherFastenerKind;
  readonly lacingPatternKind: LacingPatternKind;
  readonly minSize: number;
  readonly maxSize: number;
  readonly torsoTaperAngleDeg: number;
  readonly rawStackMm: number;
  readonly candidatePostLengthMm?: number | undefined;
  readonly hidePricePerSqFtUsd?: number | null | undefined;
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
}

export interface LeatherProductionReportSummary {
  readonly mode: LeatherProductionMode;
  readonly patternCount: number;
  readonly hideCutRegionId: HideCutRegionId;
  readonly hidesRequired: number;
  readonly totalGrossHideSqFt: number;
  readonly netYieldPct: number;
  readonly interlockCapacityGainRatio: number;
  readonly stitchArcDifferentialMm: number | null;
  readonly fastenerPostFitStatus: FastenerStackupResult['postFitStatus'] | null;
  readonly recommendedPostMm: number | null;
  readonly fastenerSafetyFactor: number | null;
  readonly workingLaceStrandCount: number | null;
  readonly spliceCount: number | null;
  readonly spiralDiscDiameterMm: number | null;
  readonly totalCuttingRuleMm: number;
  readonly tonnageStatus: MultiPlyClickerTonnageEvaluation['tonnageStatus'];
  readonly costStatus: 'priced' | 'unpriced_todo_owner';
  readonly warnings: readonly string[];
  readonly productionSheetMarkdown: string;
}

export interface LeatherFormingRequestParams {
  readonly mode: LeatherFormingWorkbenchMode;
  readonly buckDepthMm?: number | undefined;
  readonly draftAngleDeg?: number | undefined;
  readonly cornerStitchRadiusMm?: number | undefined;
  readonly pipingCordDiameterMm?: number | undefined;
  readonly seamSkivePct?: number | undefined;
  readonly needleNm?: number | undefined;
  readonly topTensionN?: number | undefined;
  readonly bobbinTensionN?: number | undefined;
  readonly stitchMode?: SeamStitchMode | undefined;
  readonly temper?: TurnedBagTemper | undefined;
  readonly candidateCavityGapMm?: number | undefined;
  readonly stitchClearanceMm?: number | undefined;
  readonly measuredWetStretchLimitPct?: number | null | undefined;
  readonly formingPressureMpa?: number | null | undefined;
  readonly materialLabel?: string | undefined;
  readonly seamAllowanceMm?: number | undefined;
  readonly topEdgeRadiusMm?: number | undefined;
  readonly planCornerRadiusMm?: number | undefined;
  readonly dryThicknessMm?: number | undefined;
  readonly flangeSlipFraction?: number | undefined;
  readonly shellThicknessMm?: number | undefined;
  readonly linerThicknessMm?: number | undefined;
  readonly pipingWrapThicknessMm?: number | undefined;
  readonly stackThicknessMm?: number | undefined;
  readonly pitchMm?: number | undefined;
  readonly topThreadDiaMm?: number | undefined;
  readonly bobbinThreadDiaMm?: number | undefined;
  readonly topBreakStrengthN?: number | undefined;
  readonly bobbinBreakStrengthN?: number | undefined;
  readonly holeLengthMm?: number | undefined;
}

export interface LeatherFormingReportSummary {
  readonly mode: LeatherFormingWorkbenchMode;
  readonly patternCount: number;
  readonly passed: boolean;
  readonly co2LaserBlocked: boolean;
  readonly totalCuttingRuleMm: number;
  readonly cavityFitStatus: WetMoldCavityFitStatus | null;
  readonly stretchStatus: WetMoldStretchStatus | null;
  readonly peakMeridionalStretchPct: number | null;
  readonly wallThinningPct: number | null;
  readonly predictedMinWallThicknessMm: number | null;
  readonly presserFootCollision: boolean | null;
  readonly measuredWithinOwnerLimit: boolean | null;
  readonly pressForceStatus: WetMoldPressForceStatus | null;
  readonly turnStatus: TurnedCornerStatus | null;
  readonly dartCountPerCorner: number | null;
  readonly pipingStripWidthMm: number | null;
  readonly pipingPinchFail: boolean | null;
  readonly turnInversionIndex: number | null;
  readonly needleFitStatus: NeedleFitStatus | null;
  readonly tensionBalanceStatus: SeamTensionBalanceStatus | null;
  readonly knotDepthFraction: number | null;
  readonly targetCenteringTopTensionN: number | null;
  readonly singleCutIntegrityRatio: number | null;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export type LeatherClosurePresserFootPreset = 'narrow-zipper-3.2' | 'standard-harness-5.0';

export interface LeatherClosureRequestParams {
  readonly mode: LeatherClosureWorkbenchMode;
  readonly zipperGauge?: ZipperGaugeClass | undefined;
  readonly zipperElementKind?: ZipperElementKind | undefined;
  readonly presserFoot?: LeatherClosurePresserFootPreset | undefined;
  readonly presserFootHalfWidthMm?: number | undefined;
  readonly cornerCenterlineRadiusMm?: number | null | undefined;
  readonly windowClearancePerSideMm?: number | undefined;
  readonly stitchMarginFromWindowMm?: number | undefined;
  readonly windowOpeningLengthMm?: number | undefined;
  readonly endTabFoldThicknessMm?: number | undefined;
  readonly sliderWidthMm?: number | undefined;
  readonly handleCoreDiameterMm?: number | undefined;
  readonly handleWrapThicknessMm?: number | undefined;
  readonly handleArchRadiusMm?: number | null | undefined;
  readonly handleLengthMm?: number | undefined;
  readonly cordFootHalfWidthMm?: number | undefined;
  readonly chapeWidthMm?: number | undefined;
  readonly chapeThicknessMm?: number | undefined;
  readonly chapeFoldThicknessMm?: number | undefined;
  readonly dRingInnerWidthMm?: number | undefined;
  readonly dRingBarDiameterMm?: number | undefined;
  readonly anchorStitchPattern?: AnchorStitchPatternKind | undefined;
  readonly designLoadN?: number | undefined;
  readonly anchorStitchPitchMm?: number | undefined;
  readonly anchorNeedleHoleDiaMm?: number | undefined;
  readonly anchorThreadBreakStrengthN?: number | undefined;
  readonly materialLabel?: string | undefined;
}

export interface LeatherClosureReportSummary {
  readonly mode: LeatherClosureWorkbenchMode;
  readonly patternCount: number;
  readonly passed: boolean;
  readonly co2LaserBlocked: boolean;
  readonly totalCuttingRuleMm: number;
  readonly zipperSourceTag: ClosureSourceTag | null;
  readonly zipperGauge: ZipperGaugeClass | null;
  readonly windowOpeningHeightMm: number | null;
  readonly sliderWindowClearanceMm: number | null;
  readonly tapeEngagementPerSideMm: number | null;
  readonly tapeEngagementStatus: ZipperTapeEngagementStatus | null;
  readonly presserFootCollision: boolean | null;
  readonly innerCornerToothGapMm: number | null;
  readonly cornerStatus: ZipperCornerStatus | null;
  readonly sliderParkStatus: ZipperSliderParkStatus | null;
  readonly endTabBlankLengthMm: number | null;
  readonly handleSourceTag: ClosureSourceTag | null;
  readonly handleBlankWidthMm: number | null;
  readonly outerGrainWrapStrainPct: number | null;
  readonly handleGrainStatus: HandleWrapGrainStatus | null;
  readonly archInnerCompressiveStrainPct: number | null;
  readonly handleArchStatus: HandleArchBendStatus | null;
  readonly anchorSourceTag: ClosureSourceTag | null;
  readonly barLateralClearanceMm: number | null;
  readonly barFitStatus: ChapeBarFitStatus | null;
  readonly unfoldedChapeBlankLengthMm: number | null;
  readonly totalActiveStitchSegments: number | null;
  readonly topRowPerforationRatio: number | null;
  readonly governingCapacityN: number | null;
  readonly governingMode: AnchorGoverningMode | null;
  readonly structuralSafetyFactor: number | null;
  readonly structuralStatus: AnchorStructuralStatus | null;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface LeatherPatternRequestParams {
  readonly kind: LeatherStudioTemplateKind;
  readonly hideId: string;
  readonly beltSizeSystem?: BeltSizeSystem | undefined;
  readonly beltSizeValue?: number | undefined;
  readonly beltWidthMm?: number | undefined;
  readonly beltStyle?: BeltStylePreset | undefined;
  readonly leatherColorId?: string | undefined;
  readonly buckleStyle?: 'heel-bar' | 'center-bar' | 'roller' | undefined;
  readonly hardwareFinishId?: string | undefined;
  readonly walletStyle?: WalletStyleKind | undefined;
  readonly watchStrapStyle?: WatchStrapStyleKind | undefined;
  readonly gussetKind?: GussetConstructionKind | undefined;
  readonly gussetDepthMm?: number | undefined;
  readonly specialty?: LeatherSpecialtyRequestParams | undefined;
  readonly production?: LeatherProductionRequestParams | undefined;
  readonly forming?: LeatherFormingRequestParams | undefined;
  readonly closure?: LeatherClosureRequestParams | undefined;
  readonly dfmEval?: LeatherDfmEvalRequestParams | undefined;
}

export interface LeatherPatternResultPayload {
  readonly kind: LeatherStudioTemplateKind;
  readonly title: string;
  readonly hideId: string;
  readonly hideName: string;
  readonly patternCount: number;
  readonly partNames: readonly string[];
  readonly stitchHoleCount: number;
  readonly boundsWidthMm: number;
  readonly boundsHeightMm: number;
  readonly tiledInfo: {
    readonly tileCount: number;
    readonly bedWidthMm: number;
    readonly bedHeightMm: number;
    readonly registrationMarkCount: number;
  } | null;
  readonly svgPreview: string;
  readonly preview3D?: readonly InstancedPreviewPrototypePayload[] | undefined;
  readonly dfmResult?: LeatherDfmEvalResultPayload | undefined;
  readonly specialtyReport?: LeatherSpecialtyCutListSummary | undefined;
  readonly productionReport?: LeatherProductionReportSummary | undefined;
  readonly formingReport?: LeatherFormingReportSummary | undefined;
  readonly closureReport?: LeatherClosureReportSummary | undefined;
  readonly notes: readonly string[];
}

export interface LeatherDfmEvalRequestParams {
  readonly faceId: string;
  readonly faceThicknessMm: number;
  readonly coreId: string;
  readonly coreThicknessMm: number;
  readonly coreEdgeClearanceMm: number;
  readonly coreHoleClearanceMm: number;
  readonly linerId: string;
  readonly linerThicknessMm: number;
  readonly cutProcess: LeatherCutProcess;
  readonly beltDatum: BeltMeasurementDatum;
  readonly beltInputMm: number;
  readonly beltWidthMm: number;
  readonly threadId: string;
  readonly stitchPitchMm: number;
  readonly stitchKind: 'hand-saddle' | 'machine-lockstitch';
  readonly laceId: string;
  readonly lacePattern: 'whipstitch' | 'double-loop' | 'mexican-round-braid';
  readonly laceBendRadiusMm?: number | undefined;
  readonly tonnageFactorTonsPerInch?: number | undefined;
  readonly include3DPreview?: boolean | undefined;
}

export interface LeatherDfmIssuePayload {
  readonly ruleId: string;
  readonly severity: 'error' | 'warning' | 'info';
  readonly label: string;
  readonly message: string;
  readonly remedy: string;
  readonly measuredValue?: number | undefined;
  readonly thresholdValue?: number | undefined;
}

export interface StitchLacePreview3DPayload {
  readonly stitchInstanceMatrices: Float32Array;
  readonly stitchCount: number;
  readonly stitchColorHex: string;
  readonly stitchRadiusMm: number;
  readonly lacePositions: Float32Array;
  readonly laceNormals: Float32Array;
  readonly laceIndices: Uint32Array;
  readonly laceColorHex: string;
  readonly laceIsMetallic: boolean;
}

export interface LeatherDfmEvalResultPayload {
  readonly totalThicknessMm: number;
  readonly effectiveNeutralAxisK: number;
  readonly neutralAxisOffsetMm: number;
  readonly beltDatumMm: {
    readonly d1Mm: number;
    readonly d2Mm: number;
    readonly d3Mm: number;
    readonly d4Mm: number;
    readonly cutLengthMm: number;
    readonly needsPassThroughTiling: boolean;
  };
  readonly dfmIssues: readonly LeatherDfmIssuePayload[];
  readonly errorCount: number;
  readonly warningCount: number;
  readonly co2LaserBlocked: boolean;
  readonly co2LaserBlockedPlies: readonly string[];
  readonly chromeTanAdvisory: string | null;
  readonly clickerTonnageTons: number;
  readonly clickerPressRecommendation: string;
  readonly cobraClass4Setup: {
    readonly needleSizeMetric: number;
    readonly needleSizeSinger: number;
    readonly needlePointCode: string;
    readonly spiRange: string;
    readonly notes: string;
  } | null;
  readonly bomSummary: {
    readonly threadId: string;
    readonly threadLengthM: number;
    readonly stitchCount: number;
    readonly laceId: string | null;
    readonly laceLengthM: number;
  };
  readonly preview3D?: StitchLacePreview3DPayload | undefined;
}

export type LeatherCamExportFormatKind = 'svg' | 'dxf' | 'clicker-die' | 'dst';

export interface LeatherCamExportRequestParams {
  readonly format: LeatherCamExportFormatKind;
  readonly targetProcess: 'co2-laser' | 'clicker-die' | 'drag-knife' | 'industrial-sewing';
  readonly faceId: string;
  readonly faceThicknessMm: number;
  readonly coreId: string;
  readonly coreThicknessMm: number;
  readonly linerId: string;
  readonly linerThicknessMm: number;
  readonly tonnageFactorTonsPerInch?: number | undefined;
  readonly stitchPitchMm?: number | undefined;
  readonly beltWidthMm?: number | undefined;
  readonly beltDatum?: BeltMeasurementDatum | undefined;
  readonly beltInputMm?: number | undefined;
  readonly beltLengthMm?: number | undefined;
}

export interface LeatherCamExportResultPayload {
  readonly ok: boolean;
  readonly format: LeatherCamExportFormatKind;
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadText: string | null;
  readonly payloadBytes: ArrayBuffer | null;
  readonly byteLength: number;
  readonly blockedByRule: string | null;
  readonly advisories: readonly string[];
  readonly summary: string;
}

export interface LeatherNestingRequestParams {
  readonly hideId: string;
  readonly sheetWidthMm: number;
  readonly sheetHeightMm: number;
  readonly includeScars: boolean;
  readonly grainLock: GrainLockMode;
  readonly quantityMultiplier: number;
  readonly partSpacingMm: number;
  readonly randomSeed: number;
}

export interface LeatherNestingResultPayload {
  readonly hideId: string;
  readonly hideName: string;
  readonly placedCount: number;
  readonly unplacedCount: number;
  readonly sheetsUsed: number;
  readonly utilizationPct: number;
  readonly bboxUtilizationPct: number;
  readonly maxGrainErrorDeg: number;
  readonly verifiedNonOverlapping: boolean;
  readonly verifiedWithinUsableBounds: boolean;
  readonly scarZoneCount: number;
  readonly elapsedMs: number;
  readonly svgPreview: string;
  readonly warnings: readonly string[];
}

export interface Tier1Export2DRequestParams {
  readonly format: Tier1Export2DFormat;
  readonly svgPalette?: LaserPalettePreset | undefined;
  readonly kerfPresetId?: string | undefined;
  readonly dxfVersion?: DxfVersion | undefined;
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
  readonly hpglKnifeMode?: HpglKnifeMode | undefined;
  readonly hpglBladeOffsetMm?: number | undefined;
  readonly leatherCam?: LeatherCamExportRequestParams | undefined;
  readonly compensation?: MaterialCompensationConfig | undefined;
}

export interface HpglExportSummary {
  readonly unitsPerMm: number;
  readonly penCount: number;
  readonly strokeCount: number;
  readonly backPlotErrors: number;
  readonly warningCodes: readonly string[];
}

export interface Tier1Export2DResultPayload {
  readonly format: Tier1Export2DFormat;
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadText: string;
  readonly leatherCamResult?: LeatherCamExportResultPayload | undefined;
  readonly bytes: number;
  readonly sourceLabel: string;
  readonly contourCount: number;
  readonly dxfAudit?: DxfAuditReport | undefined;
  readonly clickerDieReport?: ClickerDieReport | undefined;
  readonly hpglSummary?: HpglExportSummary | undefined;
  readonly tiledSummary?: {
    readonly tileCount: number;
    readonly bedWidthMm: number;
    readonly bedHeightMm: number;
    readonly registrationMarkCount: number;
  } | undefined;
  readonly warnings: readonly string[];
}

export interface ClickerDieBatchRequestParams {
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
  readonly pressBedWidthMm?: number | null | undefined;
  readonly pressBedHeightMm?: number | null | undefined;
}

export interface ClickerDieBatchResultPayload {
  readonly report: ClickerDieBatchReport;
  readonly sourceLabels: readonly string[];
}

export interface NurbsPreviewResultPayload {
  readonly preset: NurbsPreviewPreset;
  readonly title: string;
  readonly notes: string;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly boundingBox: BoundingBox | null;
}

export interface SurfaceAnalysisRequestParams {
  readonly mode: SurfaceAnalysisMode;
  readonly featureId?: FeatureId | undefined;
  readonly nurbsPreset?: NurbsPreviewPreset | undefined;
  readonly stripeCount?: number | undefined;
  readonly stripeAxis?: Vec3 | undefined;
  readonly curvatureChannel?: CurvatureMetricChannel | undefined;
  readonly combScale?: number | undefined;
  readonly minDraftAngleDeg?: number | undefined;
  readonly pullDirection?: Vec3 | undefined;
}

export interface SurfaceAnalysisResultPayload {
  readonly mode: SurfaceAnalysisMode;
  readonly sourceLabel: string;
  readonly sampleCount: number;
  readonly summary: string;
  readonly positions?: Float32Array | undefined;
  readonly normals?: Float32Array | undefined;
  readonly indices?: Uint32Array | undefined;
  readonly colors?: Float32Array | undefined;
  readonly combQuillSegments?: Float32Array | undefined;
  readonly combEnvelopePoints?: Float32Array | undefined;
  readonly samplePoints?: Float32Array | undefined;
  readonly samplePointColors?: Float32Array | undefined;
  readonly pullDirection?: Vec3 | undefined;
  readonly undercutPoints?: Float32Array | undefined;
  readonly boundingBox?: BoundingBox | null | undefined;
  readonly draftStats?: {
    readonly positiveCount: number;
    readonly neutralCount: number;
    readonly undercutCount: number;
    readonly undercutFaceCount: number;
    readonly hasUndercut: boolean;
    readonly worstUndercutDeg: number | null;
  } | undefined;
  readonly deviationStats?: {
    readonly minMm: number;
    readonly maxMm: number;
    readonly meanMm: number;
    readonly rmsMm: number;
  } | undefined;
}

export interface InstancedPreviewPrototypePayload {
  readonly partId: string;
  readonly mesh: TessellatedMesh;
  readonly defaultColorHex: string;
  readonly roughness?: number | undefined;
  readonly metalness?: number | undefined;
  readonly instances: readonly {
    readonly instanceId: string;
    readonly matrix3x4: AffineMatrix3x4;
    readonly colorHex?: string | undefined;
  }[];
}

export interface InstancedPreviewResultPayload {
  readonly prototypes: readonly InstancedPreviewPrototypePayload[];
  readonly totalInstances: number;
  readonly totalTriangles: number;
}

export type AssemblyPresetId = 'voron-3level-mini' | 'gearbox-subassembly';

export interface AssemblyTreeNodePayload {
  readonly pathKey: string;
  readonly instanceId: string;
  readonly parentAssemblyId: string;
  readonly name: string;
  readonly targetKind: 'part' | 'subassembly';
  readonly targetId: string;
  readonly materialName?: string | undefined;
  readonly colorHex?: string | undefined;
  readonly visible: boolean;
  readonly suppressed: boolean;
  readonly grounded: boolean;
  readonly children: readonly AssemblyTreeNodePayload[];
}

export interface AssemblyBomRowPayload {
  readonly partDefinitionId: string;
  readonly partNumber: string;
  readonly name: string;
  readonly materialName: string;
  readonly quantity: number;
  readonly unitMassGrams: number;
  readonly totalMassGrams: number;
}

export interface AssemblyMassSummaryPayload {
  readonly totalMassGrams: number;
  readonly volumeMm3: number;
  readonly surfaceAreaMm2: number;
  readonly centerOfMassMm: Vec3;
  readonly inertiaDiagonalGmm2: Vec3;
  readonly activeInstanceCount: number;
  readonly uniquePartCount: number;
}

export interface AssemblyScenePayload {
  readonly presetId: AssemblyPresetId;
  readonly assemblyId: string;
  readonly assemblyName: string;
  readonly tree: readonly AssemblyTreeNodePayload[];
  readonly bom: readonly AssemblyBomRowPayload[];
  readonly mass: AssemblyMassSummaryPayload;
  readonly prototypes: readonly InstancedPreviewPrototypePayload[];
  readonly totalInstances: number;
  readonly totalTriangles: number;
}

export interface AssemblyStepExportPayload {
  readonly filename: string;
  readonly stepText: string;
  readonly bytes: number;
  readonly leafCount: number;
  readonly schema: StepSchema;
}

export type AssemblyExplodeStrategy = 'auto' | 'axial-z' | 'radial';

export interface AssemblyExplodePosePayload {
  readonly pathKey: string;
  readonly canonicalMatrix3x4: AffineMatrix3x4;
  readonly explodedMatrix3x4: AffineMatrix3x4;
  readonly deltaTranslationMm: Vec3;
  readonly traceStartMm: Vec3;
  readonly traceEndMm: Vec3;
}

export interface AssemblyExplodeEvaluatedPayload {
  readonly factor: number;
  readonly strategy: AssemblyExplodeStrategy;
  readonly showTraceLines: boolean;
  readonly poses: readonly AssemblyExplodePosePayload[];
  readonly traceSegmentsMm: Float32Array;
  readonly maxDisplacementMm: number;
}

export type QuickAddMateKind =
  | 'coincident'
  | 'concentric'
  | 'distance'
  | 'revolute'
  | 'gear_ratio'
  | 'limits';

export interface AssemblyMateSummaryInput {
  readonly id: string;
  readonly kind: AssemblyMateKindV2;
  readonly label: string;
  readonly bodyA: string;
  readonly bodyB: string;
  readonly suppressed: boolean;
  readonly distanceMm?: number | undefined;
  readonly gearRatio?: number | undefined;
  readonly limitMin?: number | undefined;
  readonly limitMax?: number | undefined;
}

export interface AssemblyMateSolvePayload {
  readonly presetId: AssemblyPresetId;
  readonly status: 'solved' | 'underconstrained' | 'conflicting';
  readonly rawStatus: MateSolveStatus;
  readonly converged: boolean;
  readonly iterations: number;
  readonly maxLinearResidualMm: number;
  readonly maxAngularResidualRad: number;
  readonly remainingDof: number;
  readonly redundantMateIds: readonly string[];
  readonly minimalConflictingMateIds: readonly string[];
  readonly mates: readonly AssemblyMateSummaryInput[];
  readonly diagnostics: readonly string[];
}

export interface AssemblyInterferencePairPayload {
  readonly pathKeyA: string;
  readonly pathKeyB: string;
  readonly partDefinitionIdA: string;
  readonly partDefinitionIdB: string;
  readonly status: PairContactStatus;
  readonly minDistanceMm: number;
  readonly overlapVolumeMm3: number;
  readonly overlapCentroidMm: Vec3 | null;
}

export interface AssemblyInterferencePayload {
  readonly presetId: AssemblyPresetId;
  readonly clearanceLimitMm: number;
  readonly seedDemoClash: boolean;
  readonly checkedPairs: number;
  readonly culledPairs: number;
  readonly totalPossiblePairs: number;
  readonly interferenceCount: number;
  readonly tangentContactCount: number;
  readonly clearanceViolationCount: number;
  readonly minClearanceMm: number | null;
  readonly pairs: readonly AssemblyInterferencePairPayload[];
}

export type SheetMetalPresetId = 'l-bracket' | 'u-channel' | 'mg1-hopper';

export interface SheetMetalPreviewRequestParams {
  readonly preset: SheetMetalPresetId;
  readonly materialPresetId: SheetMetalMaterialPresetId;
  readonly thicknessMm: number;
  readonly insideBendRadiusMm: number;
  readonly bendAngleDeg: number;
  readonly flangeLengthMm: number;
  readonly kFactorOverride?: number | null | undefined;
}

export interface SheetMetalBendRowPayload {
  readonly bendId: string;
  readonly direction: 'up' | 'down';
  readonly angleDeg: number;
  readonly insideRadiusMm: number;
  readonly kFactor: number;
  readonly bendAllowanceMm: number;
  readonly ossbMm: number;
  readonly bendDeductionMm: number;
}

export interface SheetMetalPreviewPayload {
  readonly partId: string;
  readonly partName: string;
  readonly preset: SheetMetalPresetId;
  readonly materialPresetId: SheetMetalMaterialPresetId;
  readonly materialLabel: string;
  readonly materialSource: 'reference-default' | 'shop-measured';
  readonly thicknessMm: number;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly boundingBox: BoundingBox | null;
  readonly flatPatternSvg: string;
  readonly bendTable: readonly SheetMetalBendRowPayload[];
  readonly totalFlatLengthXMm: number;
  readonly totalFlatWidthYMm: number;
  readonly areaMm2: number;
  readonly holeCount: number;
  readonly dfmWarnings: readonly SheetMetalDfmWarning[];
}

export interface SheetMetalFlatExportPayload {
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadText: string;
  readonly bytes: number;
}

export type HlrSourceKind =
  | 'active-document'
  | 'active-sheet-metal'
  | 'active-assembly'
  | 'mechanisms-bench'
  | 'springs-belleville-bench'
  | 'bearing-life-preload-bench';

export type MachineryMechanismsMode =
  | 'four-bar'
  | 'crank-slider'
  | 'radial-cam'
  | 'bolted-joint-shaft';

export interface MachineryMechanismsRequestParams {
  readonly mode: MachineryMechanismsMode;
  readonly camLaw: RadialCamMotionLaw;
  readonly crankRpm: number;
  readonly boltClass: BoltPropertyClassId;
  readonly boltLubrication: BoltLubricationPresetId;
  readonly boltExternalLoadN: number;
  readonly shaftDiameterMm: number;
  readonly shaftTorqueNm: number;
}

export interface MachineryMechanismsReportPayload {
  readonly mode: MachineryMechanismsMode;
  readonly passed: boolean;
  readonly grashofClass: GrashofLinkageClass | null;
  readonly minTransmissionAngleDeg: number | null;
  readonly crankSliderStrokeMm: number | null;
  readonly quickReturnRatio: number | null;
  readonly camMaxPressureAngleDeg: number | null;
  readonly camMinConvexRadiusMm: number | null;
  readonly camHasUndercut: boolean;
  readonly boltStiffnessFactorC: number | null;
  readonly boltSeparationFactorN0: number | null;
  readonly boltProofUtilizationPct: number | null;
  readonly boltMinEngagementAlMm: number | null;
  readonly shaftTwistDegPerM: number | null;
  readonly keyShearSafetyFactor: number | null;
  readonly keyCrushingSafetyFactor: number | null;
  readonly governingKeyMode: 'crushing' | 'shear' | 'none';
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
}

export interface MachinerySpringsRequestParams {
  readonly mode: SpringsBenchMode;
  readonly wireMaterialId: SpringWireMaterialId;
  readonly bellevilleMaterialId: BellevilleMaterialId;
  readonly torsionDirection: TorsionLoadingDirection;
  readonly wireDiameterMm: number;
  readonly meanCoilDiameterMm: number;
  readonly freeLengthMm: number;
  readonly bellevilleOuterDiameterMm: number;
  readonly bellevilleH0OverTRatio: number;
  readonly bellevilleParallelCount: number;
  readonly customWireMaterial?: CustomSpringWireMaterialOverride | null | undefined;
  readonly customBellevilleMaterial?: CustomBellevilleMaterialOverride | null | undefined;
  readonly isGuided?: boolean | undefined;
  readonly activeCoils?: number | undefined;
  readonly minDeflectionMm?: number | undefined;
  readonly maxDeflectionMm?: number | undefined;
  readonly excitationFreqHz?: number | undefined;
  readonly minTorqueNmm?: number | undefined;
  readonly maxTorqueNmm?: number | undefined;
  readonly arborDiameterMm?: number | null | undefined;
  readonly bellevilleInnerDiameterMm?: number | undefined;
  readonly bellevilleThicknessMm?: number | undefined;
  readonly bellevilleMinDeflectionMm?: number | undefined;
  readonly bellevilleMaxDeflectionMm?: number | undefined;
  readonly bellevilleSeriesCount?: number | undefined;
  readonly coneFrictionMuM?: number | undefined;
  readonly edgeFrictionMuR?: number | undefined;
  readonly guideRodDiameterMm?: number | null | undefined;
  readonly housingBoreDiameterMm?: number | null | undefined;
}

export interface MachinerySpringsReportPayload {
  readonly mode: SpringsBenchMode;
  readonly passed: boolean;
  readonly sourceTag: SpringSourceTag;
  readonly springRateNPerMm: number | null;
  readonly wahlFactorKw: number | null;
  readonly staticSafetyFactor: number;
  readonly fatigueSafetyFactor: number;
  readonly bucklingSafetyFactor: number | null;
  readonly surgeHarmonicRatio: number | null;
  readonly arborClearanceMm: number | null;
  readonly bellevilleRegime: BellevilleCharacteristicRegime | null;
  readonly stackForceLoadingN: number | null;
  readonly hysteresisBandwidthPct: number | null;
  readonly outerEnvelopeWidthMm: number;
  readonly outerEnvelopeHeightMm: number;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface MachineryBearingsRequestParams {
  readonly mode: BearingWorkbenchMode;
  readonly bearingId: BearingPresetId;
  readonly lubricantId: BearingLubricantId;
  readonly arrangement: DuplexBearingArrangement;
  readonly housingMaterialId: BearingHousingMaterialId;
  readonly radialLoadN: number;
  readonly axialLoadN: number;
  readonly speedRpm: number;
  readonly operatingTempC: number;
  readonly bearingSpanMm: number;
  readonly shaftInterferenceMm: number;
  readonly housingInterferenceMm: number;
  readonly initialPreloadN: number;
  readonly reliabilityPct?: number | undefined;
  readonly contaminationClass?: BearingContaminationClassId | undefined;
  readonly targetLifeHours?: number | undefined;
  readonly innerRingTempC?: number | undefined;
  readonly outerRingTempC?: number | undefined;
  readonly shaftTempC?: number | undefined;
  readonly housingTempC?: number | undefined;
  readonly overhangMm?: number | undefined;
  readonly initialRadialClearanceMm?: number | undefined;
  readonly measuredViscosityMm2PerS?: number | undefined;
  readonly customBearing?: CustomBearingSpecOverride | null | undefined;
  readonly customThermalMaterial?: CustomBearingHousingMaterialOverride | null | undefined;
}

export interface MachineryBearingsReportPayload {
  readonly mode: BearingWorkbenchMode;
  readonly passed: boolean;
  readonly sourceTag: BearingSourceTag;
  readonly equivalentDynamicLoadPN: number | null;
  readonly basicLifeL10hHours: number | null;
  readonly modifiedLifeLnmhHours: number | null;
  readonly viscosityRatioKappa: number | null;
  readonly lifeFactorAIso: number | null;
  readonly staticSafetyFactorS0: number | null;
  readonly speedRatio: number | null;
  readonly effectiveSpreadMm: number | null;
  readonly operatingRadialClearanceMm: number | null;
  readonly effectiveHousingInterferenceMm: number | null;
  readonly thermalPreloadForceN: number | null;
  readonly preloadLiftoffForceN: number | null;
  readonly bearingAAxialLoadN: number | null;
  readonly bearingBAxialLoadN: number | null;
  readonly outerEnvelopeWidthMm: number;
  readonly outerEnvelopeHeightMm: number;
  readonly warnings: readonly string[];
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export type DrawingSectionAxis = 'X' | 'Y' | 'Z';

export interface Pmi3DStackLinkRequestParams {
  readonly enabled: true;
  readonly gapAxis: 'X' | 'Y' | 'Z';
  readonly lslMm: number;
  readonly uslMm: number;
  readonly fosActualMm?: number | undefined;
  readonly showDatums: boolean;
}

export interface TechnicalDrawingRequestParams {
  readonly enabled: boolean;
  readonly sheetFormat: DrawingSheetFormatId;
  readonly orientation?: DrawingSheetOrientation | undefined;
  readonly scale: number | 'auto';
  readonly displayUnit: DrawingDisplayUnit;
  readonly autoDimensions: boolean;
  readonly sectionEnabled: boolean;
  readonly sectionAxis: DrawingSectionAxis;
  readonly sectionOffsetMm: number;
  readonly detailEnabled: boolean;
  readonly detailCenterXMm: number;
  readonly detailCenterYMm: number;
  readonly detailRadiusMm: number;
  readonly detailScaleMultiplier: number;
  readonly title: string;
  readonly partNumber: string;
  readonly revision: string;
  readonly material?: string | undefined;
  readonly gdtEnabled?: boolean | undefined;
  readonly gdtCharacteristic?: GdtCharacteristicId | undefined;
  readonly gdtToleranceMm?: number | undefined;
  readonly gdtModifier?: GdtMaterialModifier | undefined;
  readonly gdtIncludeDatums?: boolean | undefined;
  readonly droHoleTableEnabled?: boolean | undefined;
  readonly multiSheetMode?: MultiSheetDrawingMode | undefined;
  readonly previewSheetIndex?: number | undefined;
  readonly pmi3d?: Pmi3DStackLinkRequestParams | undefined;
}

export interface HlrPreviewRequestParams {
  readonly source: HlrSourceKind;
  readonly convention: ProjectionAngleConvention;
  readonly views: readonly StandardViewName[];
  readonly includeHiddenLines: boolean;
  readonly drawingSheet?: TechnicalDrawingRequestParams | undefined;
  readonly mechanisms?: MachineryMechanismsRequestParams | undefined;
  readonly springs?: MachinerySpringsRequestParams | undefined;
  readonly bearings?: MachineryBearingsRequestParams | undefined;
}

export interface HlrViewSummaryPayload {
  readonly view: StandardViewName;
  readonly visibleEdgeCount: number;
  readonly hiddenEdgeCount: number;
  readonly deduplicatedHiddenCount: number;
}

export interface TechnicalDrawingMetaPayload {
  readonly sheetFormat: DrawingSheetFormatId;
  readonly scaleLabel: string;
  readonly displayUnit: DrawingDisplayUnit;
  readonly viewCount: number;
  readonly dimensionCount: number;
  readonly sectionHatchLineCount: number;
  readonly bomRowCount: number;
  readonly sheetCount?: number | undefined;
  readonly previewSheetIndex?: number | undefined;
  readonly gdtFrameCount?: number | undefined;
  readonly datumFeatureCount?: number | undefined;
  readonly droHoleCount?: number | undefined;
}

export interface HlrPreviewPayload {
  readonly title: string;
  readonly source: HlrSourceKind;
  readonly convention: ProjectionAngleConvention;
  readonly includeHiddenLines: boolean;
  readonly svgPreview: string;
  readonly views: readonly HlrViewSummaryPayload[];
  readonly bounds2D: {
    readonly widthMm: number;
    readonly heightMm: number;
  };
  readonly totalVisibleEdges: number;
  readonly totalHiddenEdges: number;
  readonly drawingMeta?: TechnicalDrawingMetaPayload | undefined;
  readonly pmi3dScene?: Pmi3DAnnotationScene | undefined;
  readonly pmiStackResult?: PmiToleranceStackLinkResult | undefined;
  readonly mechanismsReport?: MachineryMechanismsReportPayload | undefined;
  readonly springsReport?: MachinerySpringsReportPayload | undefined;
  readonly bearingsReport?: MachineryBearingsReportPayload | undefined;
}

export type HlrPackageExportFormat =
  | 'hlr-svg'
  | 'hlr-dxf'
  | 'machining-setup-package'
  | 'drawing-svg'
  | 'drawing-dxf'
  | 'drawing-pdf'
  | 'step-ap242-pmi';

export interface HlrPackageExportPayload {
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadText: string;
  readonly payloadBytes?: Uint8Array | undefined;
  readonly bytes: number;
  readonly summary: string;
}

export interface Tier1Export3DRequestParams {
  readonly format: Tier1Export3DFormat;
  readonly featureId?: FeatureId | undefined;
  readonly shrinkPresetId?: CastingShrinkPresetId | undefined;
  readonly customShrinkLCadMm?: number | undefined;
  readonly customShrinkLMetalMm?: number | undefined;
  readonly resinChordPresetId?: ResinPrinterPresetId | undefined;
  readonly machineMode?: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern' | undefined;
  readonly materialId?: string | undefined;
  readonly compensation?: MaterialCompensationConfig | undefined;
  readonly allowDoubleCompensationOverride?: boolean | undefined;
}

export interface Tier1Export3DResultPayload {
  readonly format: Tier1Export3DFormat;
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadBytes?: Uint8Array | undefined;
  readonly payloadText?: string | undefined;
  readonly bytes: number;
  readonly summary: string;
  readonly watertight?: boolean | undefined;
  readonly triangleCount?: number | undefined;
  readonly shrinkSummary?: string | undefined;
  readonly machineMode?: 'manual-knee-mill-dro' | 'cnc-mill' | 'casting-pattern' | undefined;
  readonly droHoleCount?: number | undefined;
  readonly warnings?: readonly string[] | undefined;
  readonly compensation?: ResolvedMaterialCompensation | undefined;
  readonly doubleCompensationBlocked?: boolean | undefined;
}

export type HorologyPartKind =
  | 'watch-wheel'
  | 'watch-pinion'
  | 'involute-spur'
  | 'involute-helical'
  | 'involute-internal'
  | 'mainspring-barrel'
  | 'stepped-arbor'
  | 'mainplate-blank'
  | 'friction-jewel'
  | 'micro-screw'
  | 'watch-case'
  | 'hg3-movement'
  | 'watch-complete';

export interface HorologyPartRequestParams {
  readonly kind: HorologyPartKind;
  readonly toothMode?: WatchToothProfileMode | undefined;
  readonly moduleMm: number;
  readonly teeth: number;
  readonly matingTeeth: number;
  readonly thicknessMm: number;
  readonly spokesEnabled?: boolean | undefined;
  readonly helixAngleDeg?: number | undefined;
  readonly jewelOdMm?: number | undefined;
  readonly jewelHoleMm?: number | undefined;
  readonly jewelPivotMm?: number | undefined;
  readonly jewelThicknessMm?: number | undefined;
  readonly screwDesignation?: MicroScrewDesignation | undefined;
  readonly screwLengthMm?: number | undefined;
}

export interface HorologyVda4955Summary {
  readonly thresholdMm: number;
  readonly hasWarnings: boolean;
  readonly subThresholdEdgeCount: number;
  readonly subThresholdFaceCount: number;
  readonly minEdgeLengthMm: number | null;
  readonly advisoryMessage: string;
}

export interface HorologyPartPayload {
  readonly partId: string;
  readonly title: string;
  readonly kind: HorologyPartKind;
  readonly colorHex: string;
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly boundingBox: BoundingBox;
  readonly linearDeflectionMm: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
  readonly provenance: 'classical-reference' | 'owner-licensed-table' | 'reference-default' | 'analytic';
  readonly normativelyVerified: boolean;
  readonly provenanceNote: string;
  readonly depthingSummary: string | null;
  readonly vda4955: HorologyVda4955Summary;
  readonly prototypes?: readonly InstancedPreviewPrototypePayload[] | undefined;
}

export interface HorologyStepExportPayload {
  readonly filename: string;
  readonly mimeType: string;
  readonly stepText: string;
  readonly bytes: number;
  readonly schema: StepSchema;
  readonly vda4955: HorologyVda4955Summary;
}

export interface HorologyChronometryRequestParams {
  readonly enabled: true;
  readonly presetId: CaliberChronometryPresetId;
  readonly alloyId: MainspringAlloyId;
  readonly hairspringCurveKind: HairspringCurveKind;
  readonly barrelInternalDiameterMm: number;
  readonly poiseErrorUm: number;
  readonly beatErrorMs: number;
  readonly balanceLiftAngleDeg: number;
}

export interface HorologyChronometryPayload {
  readonly presetId: CaliberChronometryPresetId;
  readonly usableTurns: number;
  readonly torquePlateauNmm: number;
  readonly fatigueSafetyFactor: number;
  readonly effectivePowerReserveHours: number;
  readonly reserveLimiter: 'kinematic-turns' | 'energy-budget';
  readonly beatRateVph: number;
  readonly frequencyHz: number;
  readonly poiseNullAmplitudeDeg: number;
  readonly poiseDeltaAt270DegSPerDay: number;
  readonly balanceLiftAngleDeg: number;
  readonly palletForkLiftAngleDeg: number;
  readonly hasPositiveDrawOnBothStones: boolean;
  readonly beatErrorMs: number;
  readonly beatErrorSeverity: 'ok' | 'warning' | 'fail';
  readonly predictedAmplitudeFullWindDeg: number;
  readonly coscMeanDailyRateSPerDay: number;
  readonly coscMaxSpreadSPerDay: number;
  readonly coscVerticalMinusHorizontalSPerDay: number;
  readonly coscThermalCoeffSPerDayPerC: number;
  readonly coscAllPassed: boolean;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  readonly timingSheetMarkdown: string;
}

export interface HorologyCaseRotorRequestParams {
  readonly enabled: true;
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly orientation: ORingGlandOrientation;
  readonly elastomerId: ElastomerCompoundId;
  readonly targetDepthM: number;
  readonly cordDiameterMm: number;
  readonly extrusionGapMm: number;
  readonly rotorAlloyId: RotorAlloyId;
  readonly mechanismKind: AutomaticWindingMechanismKind;
  readonly bearingKind: RotorBearingKind;
}

export interface HorologyCaseRotorPayload {
  readonly presetId: CaseRotorWorkbenchPresetId;
  readonly analyticalRatingTier: WaterResistanceScreeningTier;
  readonly effectiveSqueezePct: number;
  readonly coldEffectiveSqueezePct: number;
  readonly hotGlandFillPct: number;
  readonly extrusionSafetyFactor: number;
  readonly contactSealingMarginMpa: number;
  readonly sealingPassed: boolean;
  readonly rotorTotalMassG: number;
  readonly rotorCentroidMm: number;
  readonly rotorInertiaGmm2: number;
  readonly maxGravitationalTorqueNmm: number;
  readonly windTorqueSafetyFactor: number;
  readonly stictionDeadZoneAngleDeg: number | null;
  readonly stalled: boolean;
  readonly pawlSkip: boolean;
  readonly effectiveTurnsPerDay: number;
  readonly rotorRevsToFullWind: number;
  readonly bearingShockSafetyFactor: number;
  readonly windingPassed: boolean;
  readonly allPassed: boolean;
  readonly disclaimer: string;
  readonly warnings: readonly string[];
  readonly benchSheetMarkdown: string;
}

export interface HorologyComplicationsRequestParams {
  readonly enabled: boolean;
  readonly presetId: ComplicationsWorkbenchPresetId;
  readonly clutchKind: ChronographClutchKind;
  readonly calendarDriveKind: CalendarDriveKind;
  readonly springAlloyId: CalendarSpringAlloyId;
  readonly heartMinRadiusMm: number;
  readonly heartMaxRadiusMm: number;
  readonly jumperBeamLengthMm: number;
  readonly hammerForceN: number;
  readonly quicksetTestHour: number;
}

export interface HorologyComplicationsPayload {
  readonly presetId: ComplicationsWorkbenchPresetId;
  readonly clutchKind: ChronographClutchKind;
  readonly calendarDriveKind: CalendarDriveKind;
  readonly springAlloyId: CalendarSpringAlloyId;
  readonly columnWheelStatus: ColumnWheelStatus;
  readonly clutchStatus: ChronographClutchStatus;
  readonly heartCamStatus: HeartCamResetStatus;
  readonly clutchStutterDeg: number;
  readonly heartCamSelfLockAtNose: boolean;
  readonly heartCamResetSafetyFactor: number;
  readonly handPipeSlipSafetyFactor: number | null;
  readonly chronographPassed: boolean;
  readonly jumperStatus: JumperSpringStatus;
  readonly quicksetStatus: QuicksetWindowStatus;
  readonly torqueBudgetStatus: CalendarTorqueBudgetStatus;
  readonly jumperYieldSafetyFactor: number;
  readonly jumperFatigueSafetyFactor: number;
  readonly dangerZoneStartHour: number;
  readonly dangerZoneEndHour: number;
  readonly inDangerZone: boolean;
  readonly calendarTorqueSafetyFactor: number;
  readonly calendarPassed: boolean;
  readonly schematicSvgBytes: number;
  readonly schematicDxfValid: boolean;
  readonly allPassed: boolean;
  readonly warnings: readonly string[];
  readonly benchSheetMarkdown: string;
}

export interface HorologyFitsRequestParams {
  readonly jewelOdMm: number;
  readonly jewelHoleMm: number;
  readonly pivotDiameterMm: number;
  readonly jewelThicknessMm?: number | undefined;
  readonly pressFitInterferenceMm?: number | undefined;
  readonly isoNominalMm: number;
  readonly isoFitDesignation: string;
  readonly bearingHousingZone: BearingHousingHoleZone;
  readonly screwDesignation: MicroScrewDesignation;
  readonly symmetricPinFaultDemo: boolean;
  readonly chronometry?: HorologyChronometryRequestParams | undefined;
  readonly caseRotor?: HorologyCaseRotorRequestParams | undefined;
  readonly complications?: HorologyComplicationsRequestParams | undefined;
}

export interface HorologyFitsPayload {
  readonly jewel: {
    readonly sourceTag: 'reference-default' | 'owner-verified-nihs';
    readonly citationNote: string;
    readonly reamedHoleMm: number;
    readonly interferenceUm: number;
    readonly pressFitMinUm: number;
    readonly pressFitMaxUm: number;
    readonly sideshakeNominalUm: number;
    readonly sideshakeWcMinUm: number;
    readonly sideshakeWcMaxUm: number;
    readonly sideshakeRssMinUm: number;
    readonly sideshakeRssMaxUm: number;
    readonly sideshakeCp: number | null;
    readonly sideshakeCpk: number | null;
    readonly endshakeNominalUm: number;
    readonly endshakeWcMinUm: number;
    readonly endshakeWcMaxUm: number;
    readonly endshakeRssMinUm: number;
    readonly endshakeRssMaxUm: number;
    readonly endshakeCp: number | null;
    readonly endshakeCpk: number | null;
    readonly allWithinSpecRss: boolean;
    readonly allWithinSpecWorstCase: boolean;
    readonly warnings: readonly string[];
  };
  readonly iso286: {
    readonly designation: string;
    readonly nominalDiameterMm: number;
    readonly classification: string;
    readonly holeZone: string;
    readonly holeMinMm: number;
    readonly holeMaxMm: number;
    readonly shaftZone: string;
    readonly shaftMinMm: number;
    readonly shaftMaxMm: number;
    readonly minClearanceUm: number;
    readonly maxClearanceUm: number;
    readonly minInterferenceUm: number;
    readonly maxInterferenceUm: number;
  };
  readonly bearingHousing: {
    readonly zone: BearingHousingHoleZone;
    readonly nominalDiameterMm: number;
    readonly upperDeviationUm: number;
    readonly lowerDeviationUm: number;
    readonly minDiameterMm: number;
    readonly maxDiameterMm: number;
    readonly toleranceUm: number;
  };
  readonly screw: {
    readonly designation: MicroScrewDesignation;
    readonly majorDiameterMm: number;
    readonly pitchMm: number;
    readonly headDiameterMm: number;
    readonly headHeightMm: number;
    readonly tapDrillMm: number;
    readonly clearanceHoleMm: number;
    readonly counterboreDiameterMm: number;
    readonly sourceTag: 'reference-default';
    readonly citationNote: string;
  };
  readonly steadyPins: {
    readonly valid: boolean;
    readonly pinCount: number;
    readonly is180DegSymmetric: boolean;
    readonly minCenterDistanceMm: number | null;
    readonly minEdgeClearanceMm: number | null;
    readonly errors: readonly string[];
    readonly warnings: readonly string[];
  };
  readonly stack3D: {
    readonly nominalMm: number;
    readonly worstCaseMinMm: number;
    readonly worstCaseMaxMm: number;
    readonly rssMinMm: number;
    readonly rssMaxMm: number;
    readonly cpk: number | null;
  };
  readonly chronometry?: HorologyChronometryPayload | undefined;
  readonly caseRotor?: HorologyCaseRotorPayload | undefined;
  readonly complications?: HorologyComplicationsPayload | undefined;
}

export interface Hg2PairRequestParams {
  readonly moduleMm?: number | undefined;
  readonly wheelTeeth?: number | undefined;
  readonly pinionTeeth?: number | undefined;
  readonly toothMode?: WatchToothProfileMode | undefined;
}

export interface Hg2PairPayload {
  readonly prototypes: readonly InstancedPreviewPrototypePayload[];
  readonly totalInstances: number;
  readonly totalTriangles: number;
  readonly boundingBox: BoundingBox;
  readonly linearDeflectionMm: number;
  readonly moduleMm: number;
  readonly wheelTeeth: number;
  readonly pinionTeeth: number;
  readonly centerDistanceMm: number;
  readonly gearRatio: number;
  readonly depthingSummary: string;
  readonly provenance: 'classical-reference' | 'owner-licensed-table';
  readonly normativelyVerified: boolean;
  readonly vda4955: HorologyVda4955Summary;
  readonly wheelJewelSummary: string;
  readonly pinionJewelSummary: string;
}

export interface Hg2MeshCyclePayload {
  readonly steps: number;
  readonly centerDistanceMm: number;
  readonly gearRatio: number;
  readonly maxOverlapVolumeMm3: number;
  readonly interferenceStepCount: number;
  readonly passed: boolean;
  readonly durationMs: number;
}

export interface Hg2HandoffExportPayload {
  readonly stepFilename: string;
  readonly stepBytes: number;
  readonly setupFilename: string;
  readonly setupSheetMarkdown: string;
  readonly bundleFilename: string;
  readonly bundleJson: string;
  readonly bundleBytes: number;
  readonly forbiddenTokenCount: number;
  readonly forbiddenTokens: readonly string[];
  readonly vda4955: HorologyVda4955Summary;
  readonly summary: string;
}

export type CamTurningOpPresetId =
  | 'turn-swiss-complete'
  | 'turn-od-rough'
  | 'turn-od-finish'
  | 'turn-od-groove'
  | 'turn-od-thread'
  | 'turn-parting'
  | 'millturn-c-polar-hex'
  | 'millturn-axial-bolt-circle'
  | 'millturn-radial-cross-drill'
  | 'millturn-y-axis-slot'
  | 'millturn-swiss-subspindle-complete';

export interface CamMillTurnGenerateParams {
  readonly machinePresetId: MillTurnMachinePresetId;
  readonly featureSizeMm: number;
  readonly liveToolDiameterMm: number;
  readonly cutDepthMm: number;
  readonly featureCount: number;
  readonly liveRpm: number;
  readonly includeSubSpindleTransfer: boolean;
}

export type CamUiStrategyId =
  | '2d-contour'
  | '2d-adaptive'
  | '3d-parallel'
  | '3plus2-positional'
  | '5-axis-swarf'
  | 'workholding-and-probing'
  | 'highspeed-trochoidal-sld'
  | 'holemaking-thread-tap'
  | CamTurningOpPresetId;

export interface CamWorkholdingGenerateParams {
  readonly enabled: true;
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machineId: WorkholdingMachineId;
  readonly flipMode: WorkholdingFlipMode;
  readonly jawStepOrParallelHeightMm: number;
  readonly probeDialect: WorkholdingProbeDialect;
  readonly probeCycle: WorkholdingProbeCycleKind;
  readonly stylusOrEdgeFinderDiameterMm: number;
}

export interface CamWorkholdingSummaryMeta {
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machineId: WorkholdingMachineId;
  readonly flipMode: WorkholdingFlipMode;
  readonly setupCount: number;
  readonly wcsList: readonly CamWcsOffset[];
  readonly totalKeepOutCount: number;
  readonly fitsMachineEnvelope: boolean;
  readonly collisionCount: number;
  readonly jawGripDepthMm: number;
  readonly recommendedClearanceZMm: number;
  readonly passed: boolean;
}

export interface CamHighSpeedGenerateParams {
  readonly enabled: true;
  readonly mode: HighSpeedWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly substrate: EndmillSubstrateKind;
  readonly slotWidthMm: number;
  readonly slotLengthMm: number;
  readonly internalCornerRadiusMm: number | null;
  readonly overallStickoutMm: number;
  readonly applyRctf: boolean;
  readonly spindleRpm?: number | undefined;
  readonly targetChipThicknessMm?: number | undefined;
  readonly shankDiameterMm?: number | undefined;
  readonly fluteLengthMm?: number | undefined;
  readonly maxAllowedDeflectionMm?: number | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly customFrf?: CustomSpindleFrfInput | null | undefined;
}

export interface CamHighSpeedSummaryMeta {
  readonly mode: HighSpeedWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly substrate: EndmillSubstrateKind;
  readonly isManualDroOnly: boolean;
  readonly rctfExact: number;
  readonly rctfApplied: number;
  readonly engagementAngleDeg: number;
  readonly programmedLinearFeedMmPerMin: number;
  readonly trochoidalLoopCenterFeedMmPerMin: number;
  readonly achievedMaxChipThicknessMm: number;
  readonly chipThinningStatus: ChipThinningStatus;
  readonly cornerEngagementAngleDeg: number;
  readonly throttledCornerFeedMmPerMin: number;
  readonly cornerStatus: CornerEngagementStatus;
  readonly slotStatus: TrochoidalSlotStatus;
  readonly loopCount: number;
  readonly mrrInstantaneousCm3PerMin: number;
  readonly mrrAverageCycleCm3PerMin: number;
  readonly tipDeflectionUm: number;
  readonly wallTaperErrorUm: number;
  readonly bendingSafetyFactor: number;
  readonly deflectionStatus: DeflectionStatus;
  readonly stressStatus: BendingStressStatus;
  readonly powerTorqueStatus: SpindlePowerTorqueStatus;
  readonly unconditionalStableDepthMm: number;
  readonly criticalDepthAtOperatingRpmMm: number;
  readonly chatterMarginRatio: number;
  readonly sweetSpotRpm: number;
  readonly sweetSpotDepthMm: number;
  readonly forcedHarmonicWarning: boolean;
  readonly chatterStatus: ChatterStabilityStatus;
  readonly frfCalibrated: boolean;
  readonly nonCertificationDisclaimer: string | null;
  readonly forbiddenCncTokenCount: number;
  readonly passed: boolean;
  readonly calculationSheetMarkdown: string;
}

export interface CamHighSpeedPostParams {
  readonly enabled: true;
  readonly machineId?: HighSpeedMachineId | undefined;
  readonly mode?: HighSpeedWorkbenchMode | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly generateSnapshot?: CamGenerateRequestParams | undefined;
}

export interface CamHighSpeedPostReport {
  readonly machineId: HighSpeedMachineId;
  readonly isManualDroOnly: boolean;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  readonly forbiddenCncTokenCount: number;
  readonly passed: boolean;
  readonly frfCalibrated: boolean;
  readonly sweetSpotRpm: number;
  readonly rctfApplied: number;
  readonly cornerStatus: CornerEngagementStatus;
  readonly chatterStatus: ChatterStabilityStatus;
  readonly deflectionUm: number;
  readonly svgPreview: string;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface CamHolemakingGenerateParams {
  readonly enabled: true;
  readonly mode: HolemakingWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly threadPresetId: ThreadStandardPresetId;
  readonly side: ThreadSideKind;
  readonly tapStyle: TapStyleKind;
  readonly cutterDiameterMm: number;
  readonly holeDepthMm: number;
  readonly tapSpindleRpm: number;
  readonly applyCenterlineFeedComp: boolean;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly threadLengthMm?: number | undefined;
  readonly actualPilotDrillMm?: number | undefined;
  readonly spindleDecelRevPerS2?: number | undefined;
  readonly tapTorqueFactorOverride?: number | undefined;
  readonly radialPasses?: number | undefined;
  readonly springPasses?: number | undefined;
  readonly overallStickoutMm?: number | undefined;
  readonly neckDiameterMm?: number | undefined;
  readonly wireDiameterMm?: number | undefined;
  readonly throughSpindleCoolant?: boolean | undefined;
  readonly piloted?: boolean | undefined;
  readonly toolMaterialId?: HolemakingToolMaterialId | undefined;
  readonly tapChamfer?: TapChamferKind | undefined;
  readonly isBlindHole?: boolean | undefined;
}

export interface CamHolemakingSummaryMeta {
  readonly mode: HolemakingWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly materialId: CamMaterialPresetId;
  readonly threadPresetId: ThreadStandardPresetId;
  readonly side: ThreadSideKind;
  readonly tapStyle: TapStyleKind;
  readonly isManualDroOnly: boolean;
  readonly sourceTag: CamSourceTag;
  readonly feedCompFactor: number;
  readonly programmedCenterlineFeedMmPerMin: number;
  readonly achievedEdgeChipLoadMm: number;
  readonly tipDeflectionUm: number;
  readonly pitchDiameterErrorUm: number;
  readonly measurementOverWiresMm: number;
  readonly clearanceStatus: ThreadMillClearanceStatus;
  readonly feedStatus: ThreadMillFeedStatus;
  readonly deflectionStatus: ThreadMillDeflectionStatus;
  readonly aspectRatioLd: number;
  readonly peckTier: PeckCycleTier;
  readonly peckCount: number;
  readonly bucklingSafetyFactor: number;
  readonly torsionSafetyFactor: number;
  readonly drillStatus: DrillMechanicsStatus;
  readonly recommendedTapDrillMm: number;
  readonly actualThreadPct: number;
  readonly overtravelDepthMm: number;
  readonly bottomClearanceMm: number | null;
  readonly minSafeBlindHoleDepthMm: number;
  readonly tapStatus: RigidTapStatus;
  readonly forbiddenCncTokenCount: number;
  readonly allPassed: boolean;
  readonly calculationSheetMarkdown: string;
}

export interface CamHolemakingPostParams {
  readonly enabled: true;
  readonly machineId?: HighSpeedMachineId | undefined;
  readonly mode?: HolemakingWorkbenchMode | undefined;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly generateSnapshot?: CamGenerateRequestParams | undefined;
}

export interface CamHolemakingPostReport {
  readonly mode: HolemakingWorkbenchMode;
  readonly machineId: HighSpeedMachineId;
  readonly isManualDroOnly: boolean;
  readonly sourceTag: CamSourceTag;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  readonly forbiddenCncTokenCount: number;
  readonly allPassed: boolean;
  readonly feedCompFactor: number;
  readonly feedStatus: ThreadMillFeedStatus;
  readonly tapStatus: RigidTapStatus;
  readonly overtravelDepthMm: number;
  readonly bottomClearanceMm: number | null;
  readonly measurementOverWiresMm: number;
  readonly schematicSvg: string;
  readonly schematicDxf: string;
  readonly calculationSheetMarkdown: string;
  readonly reportJson: string;
}

export interface CamTurningGenerateParams {
  readonly enabled: true;
  readonly operation: CamTurningOpPresetId;
  readonly machineStyle: TurningMachineStyle;
  readonly stockOdMm: number;
  readonly chuckClearanceZMm: number;
  readonly threadPitchMm: number;
  readonly grooveBladeWidthMm: number;
  readonly cssMPerMin: number;
  readonly maxRpmG50: number;
  readonly millTurn?: CamMillTurnGenerateParams | undefined;
}

export type CamSimEngineId = 'zmap' | 'tridexel';

export interface CamToolpathOverlayPayload {
  /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` rapid moves (amber). */
  readonly rapidSegments: Float32Array;
  /** Interleaved `[x0,y0,z0, x1,y1,z1, ...]` cutting moves (cyan). */
  readonly cutSegments: Float32Array;
  /** Interleaved `[tipX,tipY,tipZ, tipX+L*i,tipY+L*j,tipZ+L*k, ...]` 5-axis orientation quills (emerald). */
  readonly axisTickSegments: Float32Array;
  /** Optional `[x,y,z, ...]` collision marker positions (crimson). */
  readonly collisionPoints?: Float32Array | undefined;
  readonly boundingBox: BoundingBox;
}

export interface CamStockPreviewPayload {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly indices: Uint32Array;
  readonly triangleCount: number;
  readonly memoryBytes: number;
}

export interface CamGenerateRequestParams {
  readonly toolId: string;
  readonly materialId: CamMaterialPresetId;
  readonly strategy: CamUiStrategyId;
  readonly wcsOffset: CamWcsOffset;
  readonly stepdownMm: number;
  readonly stepoverMm: number;
  readonly targetEngagementDeg: number;
  readonly turning?: CamTurningGenerateParams | undefined;
  readonly workholding?: CamWorkholdingGenerateParams | undefined;
  readonly highSpeed?: CamHighSpeedGenerateParams | undefined;
  readonly holemaking?: CamHolemakingGenerateParams | undefined;
}

export type CamGeometrySource = 'active-document' | 'demo-fallback';

export interface CamTurningSummaryMeta {
  readonly machineStyle: TurningMachineStyle;
  readonly swissZoneCount: number;
  readonly operationCount: number;
  readonly stockOdMm: number;
  readonly chuckClearanceZMm: number;
  readonly millTurnMode?: boolean | undefined;
  readonly liveOpCount?: number | undefined;
  readonly hasSubSpindleTransfer?: boolean | undefined;
  readonly cAxisIndexCount?: number | undefined;
}

export interface CamGenerateResultPayload {
  readonly programId: string;
  readonly strategy: CamUiStrategyId;
  readonly axisTier: CamAxisTier;
  readonly toolId: string;
  readonly toolName: string;
  readonly materialId: CamMaterialPresetId;
  readonly materialName: string;
  readonly wcsOffset: CamWcsOffset;
  readonly spindleRpm: number;
  readonly feedRateMmPerMin: number;
  readonly moveCount: number;
  readonly linearMoveCount: number;
  readonly analyticArcCount: number;
  readonly totalCutLengthMm: number;
  readonly rapidLengthMm: number;
  readonly estimatedTimeSec: number;
  readonly maxEngagementAngleDeg: number;
  readonly maxAxisStepDeg: number;
  readonly sourceTag: CamSourceTag;
  readonly warnings: readonly string[];
  readonly overlay: CamToolpathOverlayPayload;
  readonly geometrySource?: CamGeometrySource | undefined;
  readonly geometrySourceLabel?: string | undefined;
  readonly effectiveStepoverMm?: number | undefined;
  readonly turningMeta?: CamTurningSummaryMeta | undefined;
  readonly workholdingMeta?: CamWorkholdingSummaryMeta | undefined;
  readonly highSpeedMeta?: CamHighSpeedSummaryMeta | undefined;
  readonly holemakingMeta?: CamHolemakingSummaryMeta | undefined;
}

export interface CamSimRequestParams {
  readonly engine: CamSimEngineId;
  readonly requestedPitchMm: number;
  readonly seedFixtureCollision: boolean;
  readonly includeStockPreview: boolean;
}

export interface CamSimResultPayload {
  readonly engine: CamSimEngineId;
  readonly effectivePitchMm: number;
  readonly memoryBytes: number;
  readonly wasAutoClamped: boolean;
  readonly gougeCount: number;
  readonly maxGougeDepthMm: number;
  readonly collisionCount: number;
  readonly maxPenetrationMm: number;
  readonly checkedSampleCount: number;
  readonly collisionSummary: string;
  readonly collisionPoints: Float32Array;
  readonly stockPreview: CamStockPreviewPayload | null;
}

export interface CamPostRequestParams {
  readonly dialect: PostDialectId;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly programNumber?: number | undefined;
  readonly safeRetractMode?: 'g53-z0' | 'g28-z0' | 'clearance-z' | undefined;
  readonly turningDialect?: TurningDialectId | undefined;
  readonly emitCannedThreadCycle?: boolean | undefined;
  readonly probingTarget?: WorkholdingProbeDialect | undefined;
  readonly probingCycle?: WorkholdingProbeCycleKind | undefined;
  readonly probingStylusDiameterMm?: number | undefined;
  readonly highSpeedPost?: CamHighSpeedPostParams | undefined;
  readonly holemakingPost?: CamHolemakingPostParams | undefined;
}

export interface CamPostResultPayload {
  readonly dialect: PostDialectId | TurningDialectId | WorkholdingProbeDialect;
  readonly displayName: string;
  readonly fileExtension: PostProcessOutput['fileExtension'] | '.md';
  readonly filename: string;
  readonly code: string;
  readonly lineCount: number;
  readonly bytes: number;
  readonly sourceTag: CamSourceTag;
  readonly or08OwnerNote: string;
  readonly warnings: readonly string[];
  readonly backPlot: BackPlotVerificationReport;
  readonly turningBackPlot?: TurningBackPlotReport | undefined;
  readonly millTurnBackPlot?: MillTurnBackPlotReport | undefined;
  readonly probingBackPlot?: WorkholdingProbeBackPlotReport | undefined;
  readonly highSpeedPostReport?: CamHighSpeedPostReport | undefined;
  readonly holemakingPostReport?: CamHolemakingPostReport | undefined;
}

export interface ConfigurationCsvImportRequestParams {
  readonly csvText?: string | undefined;
  readonly mode?: 'replace' | 'merge' | undefined;
  readonly preset?: 'belt-family-31' | undefined;
}

export interface ConfigurationCsvExportPayload {
  readonly filename: string;
  readonly csvText: string;
  readonly rowCount: number;
}

export interface BatchExportRequestParams {
  readonly formats: readonly BatchExportFormat[];
  readonly includeIndividualArtifacts?: boolean | undefined;
  readonly configurationIds?: readonly string[] | undefined;
  readonly shrinkPresetId?: CastingShrinkPresetId | undefined;
}

export interface BatchExportArtifactTransfer {
  readonly filename: string;
  readonly mimeType: string;
  readonly bytes: ArrayBuffer;
}

export interface BatchExportResultPayload {
  readonly zipFilename: string;
  readonly zipBytes: ArrayBuffer | null;
  readonly manifest: BatchExportManifest;
  readonly manifestJson: string;
  readonly artifacts?: readonly BatchExportArtifactTransfer[] | undefined;
}

export interface VerifyMachineArtifactRequestParams {
  readonly machinePresetId: string;
  readonly format: OfflineArtifactFormat;
  readonly artifactBytes?: Uint8Array | undefined;
  readonly artifactText?: string | undefined;
  readonly calibration?: ShopCalibrationOverlayInput | null | undefined;
  readonly materialId?: string | undefined;
  readonly compensation?: MaterialCompensationConfig | undefined;
  readonly kerfMm?: number | undefined;
  readonly resinChordPresetId?: ResinPrinterPresetId | undefined;
  readonly includeOverlaySvg?: boolean | undefined;
  readonly castingFlaskId?: string | undefined;
}

export interface VerifyMachineArtifactResultPayload {
  readonly report: OfflineAccuracyReportV1;
  readonly certificate: OfflineVerificationCertificateV1;
  readonly overlaySvg: string | null;
  readonly preset: VirtualMachinePresetV1;
  readonly stageBAirCutBanner: string | null;
  readonly durationMs: number;
}

export interface GenerateCalibrationCouponRequestParams {
  readonly couponId: CalibrationCouponId;
  readonly format?: 'svg' | 'dxf' | 'stl' | '3mf' | undefined;
}

export interface GenerateCalibrationCouponResultPayload {
  readonly couponId: CalibrationCouponId;
  readonly title: string;
  readonly filename: string;
  readonly mimeType: string;
  readonly payloadText?: string | undefined;
  readonly payloadBytes?: Uint8Array | undefined;
  readonly bytes: number;
  readonly nominalSummary: string;
  readonly notes: string;
}

export interface EvaluateMaterialCompensationRequestParams {
  readonly materialId?: string | undefined;
  readonly stageIds?: readonly string[] | undefined;
  readonly featureId?: FeatureId | undefined;
  readonly calibrationOverride?: MaterialCompensationCalibrationOverride | undefined;
  readonly includeCatalog?: boolean | undefined;
  readonly includeVirtualMachines?: boolean | undefined;
}

export interface EvaluateMaterialCompensationResultPayload {
  readonly evaluation: MaterialCompensationEvaluation;
  readonly activeMoldCompensation: ActiveMoldCompensationMeta | null;
  readonly doubleCompensationBlocked: boolean;
  readonly doubleCompensationWarning: string | null;
  readonly materials?: readonly MaterialCompensationPresetV1[] | undefined;
  readonly virtualMachines?: readonly VirtualMachinePresetV1[] | undefined;
}

export type WorkerRequest =
  | {
      readonly id: number;
      readonly type: 'INIT';
      readonly initialFeatures?: readonly FeatureInput[] | undefined;
      readonly documentName?: string | undefined;
      readonly precisionProfile?: PrecisionProfileId | undefined;
      readonly initialDocumentJson?: string | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EXECUTE';
      readonly command: DocumentCommand;
    }
  | {
      readonly id: number;
      readonly type: 'UNDO';
    }
  | {
      readonly id: number;
      readonly type: 'REDO';
    }
  | {
      readonly id: number;
      readonly type: 'SERIALIZE_DOCUMENT';
    }
  | {
      readonly id: number;
      readonly type: 'LOAD_DOCUMENT';
      readonly json: string;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_STEP';
      readonly featureId?: FeatureId | undefined;
      readonly schema?: StepSchema | undefined;
      readonly compensation?: MaterialCompensationConfig | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_PLANAR_FACES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_EDGES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'INSPECT_FACES';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'SOLVE_SKETCH_PREVIEW';
      readonly entities: readonly M4SketchEntity[];
      readonly constraints: readonly M4SketchConstraint[];
      readonly precisionProfile: PrecisionProfileId;
      readonly dragTarget?: SketchDragTarget | undefined;
      readonly extractProfiles?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'GET_STUDIO_METADATA';
    }
  | {
      readonly id: number;
      readonly type: 'GET_VALID_REORDER_RANGE';
      readonly featureId: FeatureId;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_UNROLL_SQUISH';
      readonly params: UnrollSquishRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'BUILD_LEATHER_PATTERN';
      readonly params: LeatherPatternRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_LEATHER_NESTING';
      readonly params: LeatherNestingRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_TIER1_2D';
      readonly params: Tier1Export2DRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_TIER1_3D';
      readonly params: Tier1Export3DRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'VALIDATE_CLICKER_DIE_BATCH';
      readonly params: ClickerDieBatchRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'PREVIEW_NURBS_SURFACE';
      readonly preset: NurbsPreviewPreset;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_SURFACE_ANALYSIS';
      readonly params: SurfaceAnalysisRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'BUILD_INSTANCED_PREVIEW';
      readonly instanceCount?: number | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'LOAD_ASSEMBLY_PRESET';
      readonly presetId?: AssemblyPresetId | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'UPDATE_ASSEMBLY_INSTANCE';
      readonly parentAssemblyId: string;
      readonly instanceId: string;
      readonly visible?: boolean | undefined;
      readonly suppressed?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_ASSEMBLY_STEP';
      readonly schema?: StepSchema | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'CLEAR_ASSEMBLY';
    }
  | {
      readonly id: number;
      readonly type: 'SOLVE_ASSEMBLY_MATES';
      readonly mates?: readonly AssemblyMateSummaryInput[] | undefined;
      readonly applySolvedPoses?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_ASSEMBLY_INTERFERENCE';
      readonly clearanceLimitMm?: number | undefined;
      readonly includeClearPairs?: boolean | undefined;
      readonly seedDemoClash?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EVALUATE_ASSEMBLY_EXPLODE';
      readonly factor: number;
      readonly strategy?: AssemblyExplodeStrategy | undefined;
      readonly showTraceLines?: boolean | undefined;
      readonly spreadFactor?: number | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'BUILD_SHEET_METAL_PREVIEW';
      readonly params: SheetMetalPreviewRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'CLEAR_SHEET_METAL_PREVIEW';
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_SHEET_METAL_FLAT';
      readonly format: 'svg' | 'dxf';
      readonly includeBendTangents?: boolean | undefined;
      readonly includeBendCallouts?: boolean | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'GENERATE_HLR_PREVIEW';
      readonly params: HlrPreviewRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_HLR_OR_SETUP_PACKAGE';
      readonly format: HlrPackageExportFormat;
      readonly params: HlrPreviewRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'BUILD_HOROLOGY_PART';
      readonly params: HorologyPartRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'CLEAR_HOROLOGY_PREVIEW';
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_HOROLOGY_STEP';
      readonly schema?: StepSchema | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EVALUATE_HOROLOGY_FITS';
      readonly params: HorologyFitsRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'BUILD_HG2_PAIR';
      readonly params?: Hg2PairRequestParams | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_HG2_MESH_CYCLE';
      readonly steps?: number | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_HG2_HANDOFF';
      readonly schema?: StepSchema | undefined;
    }
  | {
      readonly id: number;
      readonly type: 'GENERATE_CAM_TOOLPATH';
      readonly params: CamGenerateRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'RUN_CAM_SIMULATION';
      readonly params: CamSimRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'POST_PROCESS_CAM_PROGRAM';
      readonly params: CamPostRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'CLEAR_CAM_OVERLAY';
    }
  | {
      readonly id: number;
      readonly type: 'IMPORT_CONFIGURATION_CSV';
      readonly params: ConfigurationCsvImportRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'EXPORT_CONFIGURATION_CSV';
    }
  | {
      readonly id: number;
      readonly type: 'BATCH_EXPORT_CONFIGURATIONS';
      readonly params: BatchExportRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'VERIFY_MACHINE_ARTIFACT';
      readonly params: VerifyMachineArtifactRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'GENERATE_CALIBRATION_COUPON';
      readonly params: GenerateCalibrationCouponRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'EVALUATE_MATERIAL_COMPENSATION';
      readonly params: EvaluateMaterialCompensationRequestParams;
    }
  | {
      readonly id: number;
      readonly type: 'DISPOSE';
    };

export interface WorkerEvaluatedParameterRow {
  readonly name: string;
  readonly expression: string;
  readonly unit: ParameterUnit | undefined;
  readonly evaluatedValue: number | null;
  readonly dimension: ParameterDimensionKind | null;
  readonly formattedCanonical: string;
  readonly error: string | null;
}

export interface WorkerEvaluationExtras {
  readonly serializedDocumentJson?: string | undefined;
  readonly evaluatedParameters?: readonly WorkerEvaluatedParameterRow[] | undefined;
  readonly parameterTableError?: string | null | undefined;
  readonly reorderRangesByFeature?:
    | Readonly<Record<FeatureId, readonly [number, number]>>
    | undefined;
}

export type WorkerSuccessResponse =
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'EVALUATED';
      readonly evaluation: DocumentEvaluation;
      readonly wasmInitMs?: number | undefined;
      readonly serializedDocumentJson?: string | undefined;
      readonly evaluatedParameters?: readonly WorkerEvaluatedParameterRow[] | undefined;
      readonly parameterTableError?: string | null | undefined;
      readonly reorderRangesByFeature?:
        | Readonly<Record<FeatureId, readonly [number, number]>>
        | undefined;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'STEP_EXPORTED';
      readonly stepText: string;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'PLANAR_FACES_INSPECTED';
      readonly featureId: FeatureId;
      readonly faces: readonly PlanarFaceInfo[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'EDGES_INSPECTED';
      readonly featureId: FeatureId;
      readonly edges: readonly EdgeDescriptor[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'FACES_INSPECTED';
      readonly featureId: FeatureId;
      readonly faces: readonly FaceDescriptor[];
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SKETCH_SOLVED';
      readonly solveResult: SketchSolveResult<M4SketchEntity>;
      readonly profiles: readonly SketchProfileRegion[] | null;
      readonly durationMs: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DOCUMENT_SERIALIZED';
      readonly json: string;
      readonly schemaVersion: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'STUDIO_METADATA';
      readonly metadata: StudioMetadataPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'VALID_REORDER_RANGE';
      readonly featureId: FeatureId;
      readonly currentIndex: number;
      readonly minTargetIndex: number;
      readonly maxTargetIndex: number;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'UNROLL_SQUISH_RESULT';
      readonly result: UnrollSquishResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'LEATHER_PATTERN_BUILT';
      readonly result: LeatherPatternResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'LEATHER_NESTING_RESULT';
      readonly result: LeatherNestingResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'TIER1_2D_EXPORTED';
      readonly result: Tier1Export2DResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'TIER1_3D_EXPORTED';
      readonly result: Tier1Export3DResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CLICKER_DIE_BATCH_VALIDATED';
      readonly result: ClickerDieBatchResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'NURBS_SURFACE_PREVIEWED';
      readonly result: NurbsPreviewResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SURFACE_ANALYSIS_RESULT';
      readonly result: SurfaceAnalysisResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'INSTANCED_PREVIEW_BUILT';
      readonly result: InstancedPreviewResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_UPDATED';
      readonly result: AssemblyScenePayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_STEP_EXPORTED';
      readonly result: AssemblyStepExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_CLEARED';
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_MATES_SOLVED';
      readonly result: AssemblyMateSolvePayload;
      readonly scene: AssemblyScenePayload | null;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_INTERFERENCE_RESULT';
      readonly result: AssemblyInterferencePayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'ASSEMBLY_EXPLODE_EVALUATED';
      readonly result: AssemblyExplodeEvaluatedPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SHEET_METAL_PREVIEW_BUILT';
      readonly result: SheetMetalPreviewPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SHEET_METAL_PREVIEW_CLEARED';
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'SHEET_METAL_FLAT_EXPORTED';
      readonly result: SheetMetalFlatExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HLR_PREVIEW_GENERATED';
      readonly result: HlrPreviewPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HLR_PACKAGE_EXPORTED';
      readonly result: HlrPackageExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HOROLOGY_PART_BUILT';
      readonly result: HorologyPartPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HOROLOGY_PREVIEW_CLEARED';
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HOROLOGY_STEP_EXPORTED';
      readonly result: HorologyStepExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HOROLOGY_FITS_EVALUATED';
      readonly result: HorologyFitsPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HG2_PAIR_BUILT';
      readonly result: Hg2PairPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HG2_MESH_CYCLE_RESULT';
      readonly result: Hg2MeshCyclePayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'HG2_HANDOFF_EXPORTED';
      readonly result: Hg2HandoffExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CAM_TOOLPATH_GENERATED';
      readonly result: CamGenerateResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CAM_SIMULATION_COMPLETE';
      readonly result: CamSimResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CAM_POST_PROCESSED';
      readonly result: CamPostResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CAM_OVERLAY_CLEARED';
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CONFIGURATION_CSV_EXPORTED';
      readonly result: ConfigurationCsvExportPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CONFIGURATIONS_BATCH_EXPORTED';
      readonly result: BatchExportResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'MACHINE_ARTIFACT_VERIFIED';
      readonly result: VerifyMachineArtifactResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'CALIBRATION_COUPON_GENERATED';
      readonly result: GenerateCalibrationCouponResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'MATERIAL_COMPENSATION_EVALUATED';
      readonly result: EvaluateMaterialCompensationResultPayload;
    }
  | {
      readonly id: number;
      readonly ok: true;
      readonly type: 'DISPOSED';
    };

export interface WorkerTopologyErrorDetails {
  readonly code: TopologyErrorCode;
  readonly faultyEdgeIndices?: readonly number[] | undefined;
  readonly faultyEdgeTags?: readonly string[] | undefined;
  readonly featureId?: string | undefined;
}

export interface WorkerMigrationErrorDetails {
  readonly code: DocumentMigrationErrorCode;
  readonly sourceVersion?: number | undefined;
  readonly targetVersion?: number | undefined;
}

export interface WorkerParameterErrorDetails {
  readonly code: ParameterErrorCode;
  readonly parameterName?: string | undefined;
  readonly cyclePath?: readonly string[] | undefined;
  readonly referencingItems?: readonly string[] | undefined;
}

export interface WorkerTimelineReorderErrorDetails {
  readonly code: TimelineReorderErrorCode;
  readonly featureId?: FeatureId | undefined;
  readonly targetIndex?: number | undefined;
  readonly blockingFeatureIds?: readonly FeatureId[] | undefined;
  readonly validRange?: readonly [number, number] | undefined;
}

export interface WorkerErrorResponse {
  readonly id: number;
  readonly ok: false;
  readonly error: string;
  readonly topologyError?: WorkerTopologyErrorDetails | undefined;
  readonly migrationError?: WorkerMigrationErrorDetails | undefined;
  readonly parameterError?: WorkerParameterErrorDetails | undefined;
  readonly timelineReorderError?: WorkerTimelineReorderErrorDetails | undefined;
}

export type WorkerResponse = WorkerSuccessResponse | WorkerErrorResponse;
