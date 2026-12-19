import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  ALL_ASSEMBLY_MATE_KINDS_V2,
  BALL_PRELOAD_LIFTOFF_MULTIPLIER,
  BEARING_CATALOG_PRESETS,
  BEARING_CONTAMINATION_PRESETS,
  BEARING_HOUSING_MATERIAL_CATALOG,
  BEARING_LUBRICANT_CATALOG,
  BEARING_WORKBENCH_PRESETS,
  BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO,
  BELLEVILLE_MATERIAL_CATALOG,
  BOLT_LUBRICATION_CATALOG,
  BOLT_PROPERTY_CLASS_CATALOG,
  BearingBenchError,
  CLAMPED_MEMBER_MATERIAL_CATALOG,
  DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS,
  EXPLODED_VIEW_SCHEMA_VERSION,
  MAX_EXPLODE_STEP_DISTANCE_MM,
  PARALLEL_KEY_CATALOG,
  PLANAR_MECHANISM_PRESETS,
  ROLLER_PRELOAD_LIFTOFF_MULTIPLIER,
  SHAFT_MATERIAL_CATALOG,
  SPRING_BENCH_PRESETS,
  SPRING_BUCKLING_FIXITY_ALPHA,
  SPRING_WIRE_MATERIAL_CATALOG,
  SpringBenchError,
  TORSION_UNWIND_YIELD_KNOCKDOWN,
  buildBearingLifeOverlay3D,
  buildBearingLifeSchematic2D,
  buildBearingWorkbench,
  buildMachineryMechanismsBenchReport,
  buildShaftPreloadOverlay3D,
  buildShaftPreloadSchematic2D,
  buildSpringsBenchReport,
  classifyGrashofFourBar,
  computeAlmenLaszloConstants,
  computeAssemblyMassProperties,
  computeBergstrasserFactor,
  computeFrustumMemberStiffnessNPerMm,
  computeIso281LifeFactorAIso,
  computeIso281ReferenceViscosityNu1,
  computeIso281ReliabilityFactorA1,
  computeLameInnerRingExpansionFactor,
  computeLameOuterRingContractionFactor,
  computeMetricTensileStressAreaMm2,
  computeTorsionCurvatureFactors,
  computeWahlFactor,
  computeWaltherViscosityMm2PerS,
  createSE3,
  deserializeExplodedViewSpec,
  evaluateBearingLifeIso281,
  evaluateBellevilleDiscPoint,
  evaluateBellevilleDiscSpring,
  evaluateBoltedJoint,
  evaluateExplodedView,
  evaluateHelicalCompressionSpring,
  evaluateHelicalTorsionSpring,
  evaluateRadialCamMotionLaw,
  evaluateShaftKeyway,
  evaluateShaftPreloadThermal,
  expSE3,
  expSO3,
  extractAssemblyBom,
  flattenAssemblyInstances,
  generateAutoExplodedView,
  identityMat3,
  logSE3,
  logSO3,
  renderBearingsBenchMarkdown,
  renderMachineryBenchMarkdown,
  renderSpringsBenchMarkdown,
  selectParallelKeyForShaft,
  serializeBearingsBenchJson,
  serializeExplodedViewSpec,
  serializeMachineryBenchJson,
  serializeSpringsBenchJson,
  solveCrankSliderPose,
  solveFourBarPose,
  sweepCrankSliderCycle,
  sweepFourBarCycle,
  synthesizeRadialDiscCam,
  type AssemblyDocument,
} from '@sjcad/assembly';
import {
  DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
  DEFAULT_CHIP_CLEAR_LIFT_MM,
  DEFAULT_CNC_ENVELOPE_MM,
  DEFAULT_MAX_RCTF_FACTOR,
  DEFAULT_WCS_G54,
  ENDMILL_SUBSTRATE_PROPERTIES,
  HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
  HighSpeedCamError,
  LIVE_TOOL_PRESETS,
  MILLTURN_DIALECT_ORDER,
  MILLTURN_MACHINE_PRESETS,
  POST_DIALECT_ORDER,
  STARTER_SHOP_TOOL_LIBRARY,
  TURNING_DIALECT_ORDER,
  WORKHOLDING_MACHINE_ENVELOPES,
  KURT_D688_VISE_DEFAULTS_MM,
  applySe3Point,
  assembleCamProgram,
  buildFixtureKeepOutBoxes,
  buildHighSpeedCamWorkbench,
  buildMultiSetupWorkholdingPlan,
  buildProperRotationX,
  buildProperRotationY,
  checkToolEnvelopeAgainstKeepOuts,
  computeAnalyticEngagementDeg,
  computeConstantChipAreaThreadPasses,
  computeCssSpindleRpm,
  computeFlipOpSe3Transform,
  computeInternalCornerEngagement,
  computeMaterialFeedsAndSpeeds,
  computePolarInterpolationPoint,
  computePolarMinSafeRadiusMm,
  computePolygonAcrossFlatsVertices,
  computeRadialChipThinningFactor,
  computeStylusCompensatedCoordMm,
  computeSwissSubSpindleTransferKinematics,
  computeSwissZones,
  computeTnrOffset,
  computeToolpathMetrics,
  createHybridSurfaceModelFromMesh,
  cutterTipOffsetZ,
  emitBridgeportEdgeFinderDroSheet,
  emitHaasRenishawProbeRoutine,
  emitLinuxCncG38ProbeRoutine,
  evaluateAltintasBudakSld,
  evaluateCantileverEndmillDeflection,
  evaluateDeflectionAndChatterSld,
  evaluateTrochoidalSlotKinematics,
  findLiveToolPreset,
  findStarterShopTool,
  findTurningToolPreset,
  format4dp,
  generate3DScallopToolpath,
  generateMillTurnProgram,
  generateTrochoidalSlotPlan,
  generateTurningProgram,
  generateWorkholdingProbeRoutine,
  generateYAxisSlotOp,
  getFluteCoreStiffnessFactor,
  invertSe3Transform,
  postProcessCamProgram,
  postProcessMillTurnProgram,
  postProcessTurningProgram,
  renderHighSpeedWorkbenchMarkdown,
  renderTrochoidalCalculationMarkdown,
  renderTrochoidalSlotSvg,
  serializeHighSpeedWorkbenchJson,
  serializeTrochoidalReportJson,
  solveForwardKinematics,
  solveInverseKinematics,
  solveThreePointCircleCenter,
  HOLEMAKING_MATERIAL_FACTORS_CATALOG,
  HOLEMAKING_TOOL_MATERIAL_CATALOG,
  HolemakingCamError,
  MACHINE_SPINDLE_DECEL_REV_PER_S2,
  THREAD_MILL_STANDARD_CATALOG,
  buildHolemakingSchematic2D,
  buildHolemakingWorkbench,
  buildThreadMillOverlaySegments,
  buildThreadMillSchematic2D,
  buildParabolicPeckSchedule,
  computeBasicThreadProfile,
  computeConstantAreaThreadMillPasses,
  computeTapDrillDiameterMm,
  computeThreeWireMeasurement,
  emitThreadMillNcOrDroSnippet,
  evaluateDeepHolePeckDrilling,
  evaluateRigidTapping,
  evaluateThreadMillKinematics,
  renderDeepHoleAndTapMarkdown,
  renderHolemakingWorkbenchMarkdown,
  renderThreadMillMarkdown,
  serializeDeepHoleAndTapJson,
  serializeHolemakingWorkbenchJson,
  serializeThreadMillJson,
  validateSe3Transform,
  verifyCncOfflineArtifact,
  verifyMillTurnBackPlot,
  verifyProbeRoutineBackPlot,
  verifyTurningBackPlot,
  wcsOffsetToRegisterIndex,
  type CamOperationResult,
  type CamSetupSpec,
  type PostProcessOptions,
  type ToolpathMove,
  type TurningProfile2D,
  type TurningStockSpec,
} from '@sjcad/cam';
import {
  BESSEL_J1_FIRST_ZERO_RAD,
  CALIBER_CHRONOMETRY_PRESETS,
  CASE_ROTOR_WORKBENCH_PRESETS,
  CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
  DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM,
  ELASTOMER_COMPOUND_CATALOG,
  GFMM_PER_NMM,
  HAIRSPRING_ALLOY_CATALOG,
  HG3_ENVELOPE_SPECS,
  ISO_3159_THRESHOLDS,
  MAINSPRING_ALLOY_CATALOG,
  MJ_PER_NMM,
  NIHS_20_02_CLASSICAL_REFERENCE,
  NMM_PER_GFMM,
  PERPETUAL_CALENDAR_MONTH_COUNT,
  POISE_NULL_AMPLITUDE_DEG,
  ROTOR_ALLOY_CATALOG,
  ROTOR_BEARING_CATALOG,
  STANDARD_GRAVITY_M_PER_S2,
  WATCH_CASE_ALLOY_CATALOG,
  analyzeAutomaticRotorWinding,
  analyzeBalanceHairspringOscillator,
  analyzeInvoluteGearPair,
  analyzeMainspringBarrel,
  analyzeSwissLeverEscapement,
  analyzeToleranceStack,
  analyzeWatchCaseORingGland,
  balanceInertiaGmm2ToKgM2,
  besselJ1,
  buildCalendarSchematic2D,
  buildChronographSchematic2D,
  buildDefaultMbdStackBindingsFromScene,
  buildHorologyComplicationsWorkbench,
  buildPerpetualCalendarCamProfile,
  CALENDAR_SPRING_ALLOY_CATALOG,
  CHRONOGRAPH_FRICTION_CATALOG,
  classifyWaterResistanceScreeningTier,
  COMPLICATIONS_WORKBENCH_PRESETS,
  computeCompositeRotorMassProperties,
  computeFrictionJewelPressFit,
  computeGentYoungsModulusMpa,
  computeGoingTrainPowerSummary,
  computeHydrostaticPressureMpa,
  computeInvoluteGearGeometry,
  computeTaperedBeamComplianceFactor,
  computeTimegrapherIndicatedAmplitudeDeg,
  convertPmiFrameToH04Contributor,
  createHg3GoingTrainSpec,
  evaluateBearingHousingHoleLimits,
  evaluateCalendarJumperQuickset,
  evaluateCalendarTorqueBudget,
  evaluateCaseRotorWorkbench,
  evaluateChronographClutch,
  evaluateChronographMechanics,
  evaluateColumnWheelIndexing,
  evaluateDateRingJumperSpring,
  evaluateEscapementAndTimegrapher,
  evaluateHeartCamZeroReset,
  evaluateHorologyChronometryWorkbench,
  evaluateIso286Fit,
  evaluateIso3159CoscAudit,
  evaluateIso3159CriteriaFromMetrics,
  evaluatePmiLinkedToleranceStack,
  evaluatePoiseErrorCurve,
  evaluateQuicksetDangerZone,
  evaluateWatchCaseORingDepthSweep,
  getIso286DiameterStep,
  hairspringStiffnessNmmToNm,
  HorologyComplicationsError,
  inverseInvolute,
  involute,
  renderAutomaticRotorMarkdown,
  renderCalendarJumperMarkdown,
  renderCaseORingGlandMarkdown,
  renderCaseRotorBenchMarkdown,
  renderChronographMarkdown,
  renderHorologyComplicationsWorkbenchMarkdown,
  resolveIso3159Category,
  serializeAutomaticRotorJson,
  serializeCalendarJumperJson,
  serializeCaseORingGlandJson,
  serializeCaseRotorBenchJson,
  serializeChronographJson,
  serializeHorologyComplicationsWorkbenchJson,
} from '@sjcad/horology';
import {
  ALL_CALIBRATION_COUPON_IDS,
  CASTING_SHRINK_PRESETS,
  DEFAULT_CLICKER_PRESSES,
  DEFAULT_HPGL_UNITS_PER_MM,
  DEFAULT_LASER_BED_MM,
  DST_HEADER_BYTES,
  DST_MAX_STEP_UNITS,
  DST_UNITS_PER_MM,
  GDT_TO_XCAF_TOLERANCE_KIND,
  ISO_5455_SCALES,
  LEATHER_CAM_LAYER_MAP,
  MAX_VERIFY_TRIANGLES,
  PDF_PT_PER_MM,
  PMI_3D_CHARACTERISTIC_GLYPHS,
  STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM,
  STEP_AP242_TOLERANCE_ENTITY_KEYWORDS,
  TILE_REGISTRATION_CROSSHAIR_SIZE_MM,
  XCAF_TO_GDT_CHARACTERISTIC,
  arcToCubicBeziers,
  auditStepAp242SemanticPmiText,
  buildBridgeportDroTable,
  buildOfflineVerificationCertificate,
  buildPmi3DAnnotationSceneFromFaces,
  buildPrintableReferenceOverlaySvg,
  clipCurvesToDetailCircle,
  compareStepAp242PmiRoundTrip,
  composeMultiSheetTechnicalDrawing,
  composeTechnicalDrawingSheet,
  computeCompoundCompensationChain,
  computeDeterministicLeaderLengthMm,
  computeDragKnifeArcCompensation,
  computeGdtBonusToleranceMm,
  computeGdtVirtualCondition,
  computeKerfFromCoupon,
  computeReciprocalScaleAxis,
  computeTileGridLayout,
  convertDrawingGdtToStepPmi,
  evaluateLeatherCamSafety,
  evaluateMaterialCompensation,
  exportClickerDie,
  exportLeatherCamDocument,
  exportStepAp242WithSemanticPmi,
  exportStl,
  exportTajimaDst,
  exportToSvg,
  extractPmi3DAnnotationsFromBRep,
  findForbiddenCncCodeTokens,
  formatPmi3DCalloutText,
  generateCalibrationCoupon,
  generateSectionHatchLines,
  getVirtualMachinePreset,
  listMaterialCompensationPresets,
  listVirtualMachinePresets,
  mergeCalibrationIntoPreset,
  mmToPdfPt,
  normalizeStepAp242PmiPayload,
  normalizeUnitVec3Strict,
  packDimensionLanes,
  parsePdf14Metrics,
  parseTajimaDst,
  projectPmi3DCalloutToScreen,
  projectPmi3DPointToScreen,
  renderBridgeportDroHoleTable,
  resolveAutoDrawingScale,
  resolveMaterialCompensationConfig,
  sha256Hex,
  tonnageFactorTonsPerInchToLbfPerMm,
  validateGdtFeatureControlFrame,
  verifyClickerDieArtifact,
  verifyLaser2DArtifact,
  verifyMbdSingleSourceParity,
  verifyMesh3dpArtifact,
  verifyStepAp242SemanticPmiRoundTrip,
  verifyTajimaDstArtifact,
  writeMultiPageVectorPdf14,
  writeVectorPdf14,
  type Export2DDocument,
  type GdtFeatureControlFrameSpec,
} from '@sjcad/interchange';
import {
  ISO_METRIC_THREADS,
  PRECISION_PROFILES,
  VDA_4955_DEFAULT_THRESHOLD_MM,
  computeAffineVolumeDeterminant,
  computeAnisotropicScaleMatrix,
  computeArc3DCircumcircle,
  computeBendParameters,
  computeHelix3DArcLength,
  computePlanarFaceNormalOffsetMm,
  computePolyline3DLength,
  computeRotationNeutralPlaneNormal,
  computeTwoFlangeFlatLength,
  createDoglegSketchSolver,
  createOcctWasmKernel,
  evaluateNurbsCurve,
  evaluateNurbsSurface,
  evaluateParameterTable,
  exportConfigurationsToCsv,
  fromCanonicalMm,
  generateBeltSizeFamilyConfigurations,
  getMetricSpec,
  getPdqThresholdMm,
  getPdqToleranceLimitMm,
  normalizeDirectFaceEditParams,
  normalizeMoldCompensationParams,
  normalizeSketch3DParams,
  parseConfigurationsFromCsv,
  resolveConfigurationParameters,
  toCanonicalMm,
  type ShapeId,
} from '@sjcad/kernel';
import {
  ALL_LEATHER_DFM_RULES,
  COBRA_CLASS_4_MAX_STACK_MM,
  COBRA_CLASS_4_SPI_MAX,
  COBRA_CLASS_4_SPI_MIN,
  CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD,
  DEFAULT_ANCHOR_KNOT_EFFICIENCY,
  DEFAULT_ANCHOR_LOAD_SHARE_FACTOR,
  DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA,
  DEFAULT_DRY_SHRINKAGE_FRACTION,
  DEFAULT_EU_BUCKLE_FOLD_MM,
  DEFAULT_HANDLE_CORD_FOOT_MM,
  DEFAULT_US_BUCKLE_FOLD_MM,
  DEFAULT_WET_COMPRESSION_RATIO,
  DEFAULT_WET_SLIDE_CLEARANCE_MM,
  DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM,
  DEVELOPABLE_CURVATURE_THRESHOLD,
  HIDE_CUT_REGION_CATALOG,
  KN_PER_US_SHORT_TON,
  LEATHER_FASTENER_CATALOG,
  LEATHER_OZ_TO_MM,
  LeatherClosureError,
  MIN_ZIPPER_TAPE_ENGAGEMENT_MM,
  MM2_PER_SQ_FT,
  REFERENCE_WET_STRETCH_CRACK_PCT,
  REFERENCE_WET_STRETCH_WARN_PCT,
  SQUISH_ELASTICITY_PRESETS,
  STANDARD_CHICAGO_POST_LENGTHS_MM,
  STANDARD_RIVET_POST_LENGTHS_MM,
  WARN_ZIPPER_TAPE_ENGAGEMENT_MM,
  ZIPPER_GAUGE_REFERENCE_CATALOG,
  buildBombeCrownPlyPatterns,
  buildContouredBeltPattern,
  buildCurvedMandrelPlyPatterns,
  buildDartedBagPanelAndPiping,
  buildDefaultSpecialtyStack,
  buildDropInBagLinerPatterns,
  buildGradedBeltSizeRun,
  buildHandleAndAnchorPatternSet,
  buildLacingAndSpiralDiscPatterns,
  buildLeatherClosureWorkbench,
  buildLeatherFormingWorkbench,
  buildLeatherProductionBom,
  buildLeatherProductionWorkbench,
  buildMysteryBraidPatterns,
  buildQuiltedPanelPatterns,
  buildSpecialtyCutListReport,
  buildSpecialtyLeatherConstruction,
  buildWetMoldPatternSet,
  buildZipperChannelPatternSet,
  classifyNonLaserableMaterial,
  computeBombeDrapeExpansion,
  computeContouredBeltArc,
  computeCurvedLaminationKinematics,
  computeDissimilarNeutralAxis,
  computePatternCuttingRuleMm,
  computePolygonPerimeterMm,
  computeSpiralLaceDiscRadius,
  computeStackThicknessBand,
  convertBeltDatum,
  convertSpecialtyLengthFromMm,
  convertSpecialtyLengthToMm,
  createConeFrustumInput,
  evaluateDRingChapeAnchor,
  evaluateGussetCornerDart,
  evaluateHardwareFastenerStackup,
  evaluateMultiPlyClickerTonnage,
  evaluateRolledHandleWrap,
  evaluateSeamTensionBalance,
  evaluateWetMoldTooling,
  evaluateZipperChannelAndCorners,
  generateTurksHeadGeometry,
  getHideCutRegion,
  isMaterialLaserSafe,
  isPlySafeForCo2Laser,
  leatherPatternToExport2DDocument,
  mm2ToSqFt,
  mmToOz,
  ozToMm,
  pitchMmToSpi,
  planHideStripYield,
  renderLeatherClosureWorkbenchMarkdown,
  renderLeatherFormingMarkdown,
  renderLeatherProductionMarkdown,
  renderWetMoldCalculationMarkdown,
  renderZipperChannelMarkdown,
  serializeLeatherClosureWorkbenchJson,
  serializeLeatherFormingJson,
  serializeLeatherProductionJson,
  serializeWetMoldReportJson,
  serializeZipperChannelJson,
  solveMatingSeamParity,
  spiToPitchMm,
  sqFtToMm2,
  unrollAnalyticSurface,
  validateLeatherStackDFM,
  validateStitchAndLaceFeature,
  type LeatherLayerStackV2,
} from '@sjcad/leather';
import {
  SHOP_CALIBRATION_SCHEMA_VERSION,
  createDefaultShopCalibrationProfile,
  parseShopCalibrationProfileJson,
  resolveMaterialCalibrationOverride,
  serializeShopCalibrationProfile,
  validateShopCalibrationProfile,
  type ShopCalibrationProfileV1,
} from '../src/persistence/shop-calibration-store.js';
import {
  HOVER_HELP_CATALOG_URL,
  HOVER_HELP_STORAGE_KEY,
  type HelpCatalogV1,
} from '../src/ui/hover-help.js';
import { filterOwnerCalibratedOverlay } from '../src/ui/offline-verifier-panel.js';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const REGISTRY_PATH = path.join(REPO_ROOT, 'docs', 'manual', 'formula-registry.json');
const BUILD_MANUAL_SCRIPT = path.join(REPO_ROOT, 'scripts', 'build-manual.mjs');

interface FormulaEntry {
  readonly id: string;
  readonly title: string;
  readonly chapter: string;
  readonly domain: string;
  readonly provenance: string;
  readonly formula: string;
  readonly units: string;
  readonly toleranceOrBound: string;
  readonly sourceFiles: readonly string[];
  readonly exportedSymbols: readonly string[];
  readonly verificationTests: readonly string[];
  readonly benchmarkIds: readonly string[];
  readonly calibrationTests: readonly string[];
}

interface FormulaRegistry {
  readonly schemaVersion: string;
  readonly platformVersion: string;
  readonly adr: string;
  readonly provenanceValues: readonly string[];
  readonly chapters: ReadonlyArray<{ readonly id: string; readonly file: string; readonly title: string }>;
  readonly formulas: readonly FormulaEntry[];
}

function loadRegistry(): FormulaRegistry {
  return JSON.parse(readFileSync(REGISTRY_PATH, 'utf8')) as FormulaRegistry;
}

describe('SJ Cad Manual & Formula Registry Structural Audit (ADR 024)', () => {
  it('verifies every chapter, ADR, EQ-* ID, source file, exported symbol, and test file exists', () => {
    const registry = loadRegistry();
    expect(registry.schemaVersion).toBe('1.0.0');
    expect(registry.platformVersion).toBe('1.24.0');
    expect(registry.adr).toBe('docs/decisions/024-platform-science-manual-and-calculation-audit.md');
    expect(existsSync(path.join(REPO_ROOT, registry.adr))).toBe(true);
    expect(registry.chapters.length).toBeGreaterThanOrEqual(9);
    expect(registry.formulas.length).toBe(95);

    const allowedProvenance = new Set(registry.provenanceValues);
    const chapterTexts = new Map<string, string>();
    for (const ch of registry.chapters) {
      const absChapter = path.join(REPO_ROOT, ch.file);
      expect(existsSync(absChapter), `Missing chapter file: ${ch.file}`).toBe(true);
      chapterTexts.set(ch.file, readFileSync(absChapter, 'utf8'));
    }

    const seenIds = new Set<string>();
    const sourceTextCache = new Map<string, string>();

    for (const entry of registry.formulas) {
      expect(entry.id).toMatch(/^EQ-[A-Z]+-\d{3}$/);
      expect(seenIds.has(entry.id), `Duplicate formula ID: ${entry.id}`).toBe(false);
      seenIds.add(entry.id);

      expect(allowedProvenance.has(entry.provenance), `Invalid provenance on ${entry.id}`).toBe(true);
      const chapterContent = chapterTexts.get(entry.chapter);
      expect(chapterContent, `Unknown chapter ${entry.chapter} on ${entry.id}`).toBeDefined();
      expect(
        chapterContent!.includes(entry.id),
        `Formula ${entry.id} is not referenced in its chapter ${entry.chapter}`,
      ).toBe(true);

      expect(entry.sourceFiles.length).toBeGreaterThan(0);
      let combinedSource = '';
      for (const relSource of entry.sourceFiles) {
        const absSource = path.join(REPO_ROOT, relSource);
        expect(existsSync(absSource), `Missing source file ${relSource} for ${entry.id}`).toBe(true);
        let text = sourceTextCache.get(relSource);
        if (text === undefined) {
          text = readFileSync(absSource, 'utf8');
          sourceTextCache.set(relSource, text);
        }
        combinedSource += `\n${text}`;
      }

      for (const sym of entry.exportedSymbols) {
        const declRe = new RegExp(
          `export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|var|function|class|interface|type|enum)\\s+${sym}\\b`,
        );
        const reExportRe = new RegExp(`export\\s*\\{[^}]*\\b${sym}\\b[^}]*\\}`);
        expect(
          declRe.test(combinedSource) || reExportRe.test(combinedSource),
          `Exported symbol "${sym}" for ${entry.id} not found in [${entry.sourceFiles.join(', ')}]`,
        ).toBe(true);
      }

      expect(entry.verificationTests.length).toBeGreaterThan(0);
      for (const relTest of entry.verificationTests) {
        expect(
          existsSync(path.join(REPO_ROOT, relTest)),
          `Missing verification test ${relTest} for ${entry.id}`,
        ).toBe(true);
      }

      for (const benchId of entry.benchmarkIds) {
        const spec = getMetricSpec(benchId);
        expect(spec, `Unknown ADR 011 benchmark ID "${benchId}" on ${entry.id}`).toBeDefined();
        expect(
          spec!.tier,
          `DECLARED_GAP benchmark "${benchId}" must not be cited as an implemented formula benchmark on ${entry.id}`,
        ).not.toBe('DECLARED_GAP');
      }
    }
  });

  it('compiles a byte-deterministic, zero-CDN offline HTML manual containing every chapter and EQ-* ID', () => {
    const registry = loadRegistry();
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-manual-audit-'));
    try {
      const outA = path.join(tmpDir, 'manual-a.html');
      const outB = path.join(tmpDir, 'manual-b.html');
      execFileSync(process.execPath, [BUILD_MANUAL_SCRIPT, '--out', outA], { stdio: 'pipe' });
      execFileSync(process.execPath, [BUILD_MANUAL_SCRIPT, '--out', outB], { stdio: 'pipe' });

      const htmlA = readFileSync(outA, 'utf8');
      const htmlB = readFileSync(outB, 'utf8');
      expect(htmlA).toBe(htmlB);
      expect(htmlA).toContain('<!doctype html>');
      expect(htmlA).not.toMatch(/<(?:script|link)\b[^>]+https?:\/\//i);

      for (const ch of registry.chapters) {
        expect(htmlA).toContain(`id="ch-${ch.id}"`);
      }
      for (const entry of registry.formulas) {
        expect(htmlA).toContain(`id="${entry.id}"`);
      }
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Executable Science Audit — Live Quantitative Verification Across All 7 Packages', () => {
  it('EQ-CORE-001..004: verifies exact unit conversions, precision profile hierarchy, parameter DAG, and PDQ floors', () => {
    // EQ-CORE-001: exact 1 in = 25.4 mm, 1 mm = 1000 um
    expect(toCanonicalMm(1, 'in')).toBe(25.4);
    expect(fromCanonicalMm(25.4, 'in')).toBe(1);
    expect(fromCanonicalMm(1.2345, 'um')).toBeCloseTo(1234.5, 12);
    expect(Math.abs(toCanonicalMm(fromCanonicalMm(17.3456789, 'in'), 'in') - 17.3456789)).toBeLessThanOrEqual(
      1e-12,
    );

    // EQ-CORE-002: strict tolerance hierarchy & internalStop = 0.01 * solverTol
    const { horology, machining, leather } = PRECISION_PROFILES;
    expect(horology.brepToleranceMm).toBe(1e-4);
    expect(machining.brepToleranceMm).toBe(1e-3);
    expect(leather.brepToleranceMm).toBe(5e-2);
    for (const p of [horology, machining, leather]) {
      expect(p.solverInternalStopMm).toBeCloseTo(p.solverToleranceMm * 0.01, 15);
    }

    // EQ-CORE-003: dimensional algebra & cycle rejection
    const evalOk = evaluateParameterTable([
      { name: 'waist', expression: '34 in', unit: 'mm' },
      { name: 'fold', expression: '50.8 mm', unit: 'mm' },
      { name: 'tip', expression: '5.5 in', unit: 'mm' },
      { name: 'total', expression: 'fold + waist + tip', unit: 'mm' },
    ]);
    expect(evalOk.values['total']?.value).toBeCloseTo(50.8 + 34 * 25.4 + 5.5 * 25.4, 12);
    expect(() =>
      evaluateParameterTable([
        { name: 'a', expression: 'b + 1 mm', unit: 'mm' },
        { name: 'b', expression: 'a + 1 mm', unit: 'mm' },
      ]),
    ).toThrow(/cyclic/i);

    // EQ-CORE-004: PDQ profile floors
    expect(VDA_4955_DEFAULT_THRESHOLD_MM).toBe(0.02);
    expect(getPdqThresholdMm('horology')).toBe(0.001);
    expect(getPdqThresholdMm('machining')).toBe(0.02);
    expect(getPdqToleranceLimitMm('horology')).toBe(1e-4);
    expect(getPdqToleranceLimitMm('leather')).toBe(0.02);
  });

  it('EQ-SKETCH-001..002 & EQ-SURF-001: verifies 2D sketch solver convergence, NURBS circular arc curvature & cylindrical K, H', () => {
    // EQ-SKETCH-001 / EQ-SKETCH-002: 3-4-5 right triangle solved to <= 1e-6 mm with 0 DOF
    const solver = createDoglegSketchSolver();
    const solved = solver.solve(
      [
        { id: 'p0', kind: 'point', x: 0, y: 0, fixed: true, construction: false },
        { id: 'p1', kind: 'point', x: 2.2, y: 0.4, construction: false },
        { id: 'p2', kind: 'point', x: 0.3, y: 3.1, construction: false },
        { id: 'l1', kind: 'line', startPointId: 'p0', endPointId: 'p1', construction: false },
        { id: 'l2', kind: 'line', startPointId: 'p0', endPointId: 'p2', construction: false },
        { id: 'l3', kind: 'line', startPointId: 'p1', endPointId: 'p2', construction: false },
      ],
      [
        { id: 'c1', kind: 'horizontal', entityId: 'l1', driving: true },
        { id: 'c2', kind: 'vertical', entityId: 'l2', driving: true },
        { id: 'c3', kind: 'horizontalDistance', pointAId: 'p0', pointBId: 'p1', value: 3, signed: true, driving: true },
        { id: 'c4', kind: 'verticalDistance', pointAId: 'p0', pointBId: 'p2', value: 4, signed: true, driving: true },
      ],
      { profile: PRECISION_PROFILES.horology },
    );
    expect(solved.status).toBe('fully_constrained');
    expect(solved.dof).toBe(0);
    expect(solved.maxResidual).toBeLessThanOrEqual(PRECISION_PROFILES.horology.solverToleranceMm);
    const p1 = solved.entities.find((e) => e.id === 'p1' && e.kind === 'point');
    const p2 = solved.entities.find((e) => e.id === 'p2' && e.kind === 'point');
    expect(p1 && p1.kind === 'point' && p2 && p2.kind === 'point').toBe(true);
    if (p1?.kind === 'point' && p2?.kind === 'point') {
      expect(Math.hypot(p2.x - p1.x, p2.y - p1.y)).toBeCloseTo(5.0, 9);
    }

    // EQ-SURF-001: rational NURBS circular arc kappa = 1/R
    const r = 10;
    const w = Math.SQRT1_2;
    const sample = evaluateNurbsCurve(
      {
        degree: 2,
        poles: [
          [r, 0, 0],
          [r, r, 0],
          [0, r, 0],
        ],
        weights: [1, w, 1],
        knots: [0, 1],
        multiplicities: [3, 3],
      },
      0.5,
    );
    expect(Math.hypot(sample.point[0], sample.point[1])).toBeCloseTo(r, 12);
    expect(sample.curvature).toBeCloseTo(1 / r, 12);
    expect(sample.radiusOfCurvature).toBeCloseTo(r, 12);

    // EQ-SURF-001: degree-(2,1) rational cylindrical NURBS patch -> K = 0, |H| = 1/(2R)
    const surfSample = evaluateNurbsSurface(
      {
        degreeU: 2,
        degreeV: 1,
        poles: [
          [
            [r, 0, 0],
            [r, 0, 20],
          ],
          [
            [r, r, 0],
            [r, r, 20],
          ],
          [
            [0, r, 0],
            [0, r, 20],
          ],
        ],
        weights: [
          [1, 1],
          [w, w],
          [1, 1],
        ],
        knotsU: [0, 1],
        knotsV: [0, 1],
        multiplicitiesU: [3, 3],
        multiplicitiesV: [2, 2],
      },
      0.5,
      0.5,
    );
    expect(Math.abs(surfSample.gaussianCurvature)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(surfSample.meanCurvature)).toBeCloseTo(1 / (2 * r), 12);
  });

  it('EQ-LEATH-001..005: verifies developability threshold, analytic cylinder/cone unroll, SPI pitch, oz->mm, and thickness stacks', () => {
    expect(DEVELOPABLE_CURVATURE_THRESHOLD).toBe(1e-3);
    expect(SQUISH_ELASTICITY_PRESETS['leather-vegtan'].interiorStretchWeight).toBe(4.0);

    // Analytic cylinder unroll: exact area = R * deltaU * deltaV, 0 edge error
    const cyl = unrollAnalyticSurface({
      kind: 'cylinder',
      radius: 20,
      frame: {
        origin: [0, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        zAxis: [0, 0, 1],
      },
      uMin: 0,
      uMax: Math.PI,
      vMin: 0,
      vMax: 50,
    });
    expect(cyl.strain.area3DMm2).toBeCloseTo(20 * Math.PI * 50, 9);
    expect(cyl.strain.area2DMm2).toBeCloseTo(cyl.strain.area3DMm2, 9);
    expect(cyl.strain.maxBoundaryEdgeErrorMm).toBeLessThanOrEqual(1e-9);

    // Analytic cone frustum slant height & area
    const cone = unrollAnalyticSurface(
      createConeFrustumInput({
        bottomRadiusMm: 30,
        topRadiusMm: 15,
        heightMm: 40,
      }),
    );
    const slant = Math.hypot(40, 15);
    expect(cone.strain.area3DMm2).toBeCloseTo(Math.PI * (30 + 15) * slant, 9);
    expect(cone.strain.area2DMm2).toBeCloseTo(cone.strain.area3DMm2, 9);

    // Stitch SPI & Hide oz->mm
    expect(COBRA_CLASS_4_SPI_MIN).toBe(3);
    expect(COBRA_CLASS_4_SPI_MAX).toBe(22);
    expect(spiToPitchMm(5)).toBeCloseTo(5.08, 12);
    expect(pitchMmToSpi(5.08)).toBeCloseTo(5, 12);
    expect(LEATHER_OZ_TO_MM).toBeCloseTo(25.4 / 64, 15);
    expect(ozToMm(4)).toBeCloseTo(1.5875, 12);
    expect(mmToOz(1.5875)).toBeCloseTo(4, 12);

    const stack = computeStackThicknessBand([
      { label: 'Face', nominalOz: 5, isSplit: true },
      { label: 'Liner', nominalOz: 3, isSplit: true },
    ]);
    expect(stack.nominalMm).toBeCloseTo(ozToMm(8), 12);
    expect(stack.worstCaseHalfBandMm).toBeCloseTo(0.4, 12);
    expect(stack.rssHalfBandMm).toBeCloseTo(Math.hypot(0.2, 0.2), 12);
  });

  it('EQ-ASSY-001..004 & EQ-SM-001 & EQ-MACH-001: verifies SE(3) exp/log, 19 mates, bend math & ISO 68-1 threads', () => {
    expect(ALL_ASSEMBLY_MATE_KINDS_V2.length).toBe(19);
    expect(DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS.horology).toBe(1e-9);
    expect(DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS.machining).toBe(1e-7);

    // SE(3) exp/log exact round-trip including small-angle branch
    const omegaSmall: [number, number, number] = [1e-7, -2e-7, 3e-7];
    const wSmallOut = logSO3(expSO3(omegaSmall));
    for (let i = 0; i < 3; i += 1) {
      expect(wSmallOut[i]).toBeCloseTo(omegaSmall[i]!, 12);
    }
    const twist: [number, number, number, number, number, number] = [0.3, -0.5, 0.7, 12.5, -4.25, 8.0];
    const twistOut = logSE3(expSE3(twist));
    for (let i = 0; i < 6; i += 1) {
      expect(twistOut[i]).toBeCloseTo(twist[i]!, 11);
    }

    // EQ-ASSY-003: Steiner parallel-axis rollup for two 10g bodies at x = +/- 20 mm
    const massDoc = {
      id: 'audit-asm',
      name: 'Audit Steiner',
      precisionProfile: 'machining' as const,
      rootAssemblyId: 'root',
      parts: {
        p1: {
          id: 'p1',
          name: 'Block',
          partNumber: 'BLK-1',
          material: { id: 'steel', name: 'Steel', densityGPerCm3: 8.0, colorSrgb: [0.5, 0.5, 0.5] as [number, number, number] },
          prototypeRef: { kind: 'inline' as const, shapeKey: 's1' },
        },
      },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'i1',
              name: 'Left',
              targetKind: 'part' as const,
              targetId: 'p1',
              transform: createSE3(identityMat3(), [-20, 0, 0]),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'i2',
              name: 'Right',
              targetKind: 'part' as const,
              targetId: 'p1',
              transform: createSE3(identityMat3(), [20, 0, 0]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };
    const rollup = computeAssemblyMassProperties(massDoc, {
      p1: {
        partDefinitionId: 'p1',
        densityGPerCm3: 8.0,
        volumeMm3: 1250,
        surfaceAreaMm2: 600,
        massGrams: 10,
        centerOfMassMm: [0, 0, 0],
        inertiaTensorGmm2: [100, 0, 0, 0, 100, 0, 0, 0, 100],
      },
    });
    expect(rollup.massGrams).toBeCloseTo(20, 12);
    expect(rollup.centerOfMassMm[0]).toBeCloseTo(0, 12);
    // I_zz = 2 * (100 + 10 * 20^2) = 8200 g*mm^2
    expect(rollup.inertiaTensorGmm2[8]).toBeCloseTo(8200, 9);
    // I_xx = 2 * 100 = 200 g*mm^2 (offset strictly along X adds 0 to I_xx)
    expect(rollup.inertiaTensorGmm2[0]).toBeCloseTo(200, 9);

    // Sheet-metal 90° bend OSSB, BA, BD, L_flat & exact K-factor inversion
    const bend = computeBendParameters({
      thicknessMm: 2.0,
      insideRadiusMm: 2.0,
      bendAngleRad: Math.PI / 2,
      mode: 'k_factor',
      kFactor: 0.4,
    });
    expect(bend.ossbMm).toBeCloseTo(4.0, 12);
    expect(bend.bendAllowanceMm).toBeCloseTo((Math.PI / 2) * (2.0 + 0.4 * 2.0), 12);
    expect(bend.bendDeductionMm).toBeCloseTo(8.0 - bend.bendAllowanceMm, 12);
    expect(computeTwoFlangeFlatLength(50, 50, bend)).toBeCloseTo(100 - bend.bendDeductionMm, 12);
    const inv = computeBendParameters({
      thicknessMm: 2.0,
      insideRadiusMm: 2.0,
      bendAngleRad: Math.PI / 2,
      mode: 'bend_deduction',
      bendDeductionMm: bend.bendDeductionMm,
    });
    expect(inv.kFactor).toBeCloseTo(0.4, 12);

    // ISO 68-1 M6x1 thread triangle H = (sqrt(3)/2)*P, d2 = d - 0.75*H, d1 = d - 1.25*H
    const m6 = ISO_METRIC_THREADS.M6;
    const h = (Math.sqrt(3) / 2) * m6.pitchMm;
    expect(m6.pitchDiameterMm).toBeCloseTo(6 - 0.75 * h, 4);
    expect(m6.minorDiameterMm).toBeCloseTo(6 - 1.25 * h, 4);
  });

  it('EQ-HORO-001..007: verifies ISO 53 involute, ISO 286 fits, friction jewels, tolerance stack, HG-3 18k VPH & perpetual calendar', () => {
    // Involute & inverseInvolute
    const a20 = (20 * Math.PI) / 180;
    expect(inverseInvolute(involute(a20))).toBeCloseTo(a20, 12);
    const g1 = computeInvoluteGearGeometry({ teeth: 18, moduleMm: 1.5, pressureAngleDeg: 20 });
    expect(g1.minTeethNoUndercut).toBeCloseTo(2 / Math.sin(a20) ** 2, 10);
    expect(g1.hasUndercut).toBe(false);
    const pair = analyzeInvoluteGearPair(
      { teeth: 18, moduleMm: 1.5, pressureAngleDeg: 20 },
      { teeth: 42, moduleMm: 1.5, pressureAngleDeg: 20 },
    );
    expect(pair.operatingCenterDistanceMm).toBeCloseTo(45.0, 12);
    expect(pair.transverseContactRatio).toBeGreaterThan(1.4);

    // Watch-gear provenance gate
    expect(NIHS_20_02_CLASSICAL_REFERENCE.normativelyVerified).toBe(false);

    // ISO 286 normative factor & fits
    const step10 = getIso286DiameterStep(10);
    expect(step10.geometricMeanMm).toBeCloseTo(Math.sqrt(6 * 10), 12);
    expect(step10.standardToleranceFactorUm).toBeCloseTo(
      0.45 * Math.cbrt(step10.geometricMeanMm) + 0.001 * step10.geometricMeanMm,
      12,
    );
    const h7g6 = evaluateIso286Fit(10, 'H7', 'g6');
    expect(h7g6.classification).toBe('clearance');
    expect(h7g6.minClearanceUm).toBe(5);
    expect(h7g6.maxClearanceUm).toBe(29);
    const h7p6 = evaluateIso286Fit(12, 'H7', 'p6');
    expect(h7p6.classification).toBe('interference');
    expect(h7p6.minInterferenceUm).toBe(0);
    expect(h7p6.maxInterferenceUm).toBe(29);
    const k7 = evaluateBearingHousingHoleLimits(22, 'K7');
    expect(k7.upperDeviationUm).toBe(6);
    expect(k7.lowerDeviationUm).toBe(-15);

    // Friction jewel press-fit rule
    expect(DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM).toBe(0.01);
    const jewel = computeFrictionJewelPressFit(1.0);
    expect(jewel.holeDiameterMm).toBeCloseTo(0.99, 12);

    // Tolerance stack WC, RSS, Cp, Cpk
    const stack = analyzeToleranceStack({
      contributors: [
        { id: 'c1', label: 'A', nominalMm: 10, upperTolMm: 0.03, lowerTolMm: -0.03, direction: 1 },
        { id: 'c2', label: 'B', nominalMm: 9.8, upperTolMm: 0.04, lowerTolMm: -0.04, direction: -1 },
      ],
      lslMm: 0.1,
      uslMm: 0.3,
    });
    expect(stack.meanMm).toBeCloseTo(0.2, 12);
    expect(stack.worstCase.symmetricHalfBandMm).toBeCloseTo(0.07, 12);
    expect(stack.rss.halfBandMm).toBeCloseTo(0.05, 12);
    expect(stack.capability?.cp).toBeCloseTo(0.2 / (6 * (0.05 / 3)), 9);
    expect(stack.capability?.cpk).toBeCloseTo(stack.capability!.cp, 9);

    // HG-3 going train 18,000 A/h & Swiss lever draw & 48-month perpetual calendar
    expect(HG3_ENVELOPE_SPECS.targetBeatRateVph).toBe(18_000);
    const hg3Spec = createHg3GoingTrainSpec();
    expect(hg3Spec.stages.length).toBe(4);
    const lever = analyzeSwissLeverEscapement({});
    expect(lever.entryDrawMarginDeg).toBeGreaterThan(0);
    expect(lever.exitDrawMarginDeg).toBeGreaterThan(0);
    expect(PERPETUAL_CALENDAR_MONTH_COUNT).toBe(48);
    const cal = buildPerpetualCalendarCamProfile({});
    expect(cal.totalCycleDays).toBe(1461);
  });

  it('EQ-INT-001..005, EQ-CAM-001..006 & EQ-CAL-001: verifies kerf, HPGL, drag-knife, DRO, CAM kinematics & Test 6 safety gate', () => {
    // Interchange
    expect(computeKerfFromCoupon(50.28, 50.0)).toBeCloseTo(0.14, 12);
    expect(DEFAULT_HPGL_UNITS_PER_MM).toBe(40);
    expect(DEFAULT_LASER_BED_MM.widthMm).toBe(1016);
    expect(DEFAULT_CLICKER_PRESSES.map((p) => p.capacityTons)).toEqual([20, 40]);
    expect(CASTING_SHRINK_PRESETS.C83600.scaleFactor).toBe(1.0156);

    const dragArc = computeDragKnifeArcCompensation(10, 0.5);
    expect(dragArc.spindleRadiusMm).toBeCloseTo(Math.hypot(10, 0.5), 12);
    expect(dragArc.leadAngleRad).toBeCloseTo(Math.atan2(0.5, 10), 12);

    const dro = buildBridgeportDroTable(
      [
        {
          holeId: 'H1',
          worldPositionMm: [35.4, 10],
          diameterMm: 6,
          depthMm: 10,
          through: true,
          callout: 'Drill Ø6.0 mm',
        },
      ],
      [10, 10, 0],
    );
    expect(dro.holes[0]!.xMm).toBeCloseTo(25.4, 4);
    expect(dro.holes[0]!.xIn).toBeCloseTo(1.0, 4);
    expect(findForbiddenCncCodeTokens('MANUAL-DRO-ZERO Tap M6x1')).toEqual([]);

    // CAM
    expect(POST_DIALECT_ORDER.length).toBe(8);
    expect(DEFAULT_CNC_ENVELOPE_MM.maxSpindleRpm).toBe(10_000);
    const t2 = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-flat-6mm')!;
    const fs = computeMaterialFeedsAndSpeeds(t2, 'al-6061-t6');
    expect(fs.spindleRpm).toBe(10_000); // raw 10610 clamped to 10,000
    expect(fs.feedRateMmPerMin).toBe(Math.round(10_000 * 3 * 0.04));
    expect(computeAnalyticEngagementDeg(3, 3)).toBeCloseTo(90, 12);

    const t6 = STARTER_SHOP_TOOL_LIBRARY.find((t) => t.id === 'endmill-ball-6mm')!;
    expect(cutterTipOffsetZ(0, t6)).toBe(0);
    expect(cutterTipOffsetZ(3, t6)).toBeCloseTo(3, 12);
    expect(format4dp(-0.00001)).toBe('0.0000');

    // EQ-CAM-003: flat-plane constant-scallop stepover s_flat = 2*sqrt(2*R*h - h^2)
    const flatMesh = createHybridSurfaceModelFromMesh({
      positions: new Float32Array([0, 0, 0, 20, 0, 0, 20, 20, 0, 0, 20, 0]),
      normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      vertexCount: 4,
      triangleCount: 2,
    });
    const targetH = 0.05;
    const scallopRes = generate3DScallopToolpath(flatMesh, {
      operationId: 'audit-scallop',
      tool: t6,
      targetScallopHeightMm: targetH,
      toleranceMm: 0.01,
      machiningBoundsXY: { min: [2, 2], max: [18, 18] },
      clearanceZMm: 15,
      retractZMm: 5,
    });
    const expectedFlatStepover = 2 * Math.sqrt(2 * 3 * targetH - targetH * targetH);
    expect(scallopRes.maxEstimatedScallopMm).toBeLessThanOrEqual(targetH + 1e-6);
    expect(scallopRes.passCount).toBe(Math.max(1, Math.ceil((18 - 2) / expectedFlatStepover) + 1));

    // 5-axis A/C trunnion FK/IK round-trip
    const targetAxis: [number, number, number] = [0.25, -0.35, Math.sqrt(1 - 0.25 ** 2 - 0.35 ** 2)];
    const ik = solveInverseKinematics(
      [10, 20, 30],
      targetAxis,
      DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      { aDeg: 0, cDeg: 0 },
      true,
    );
    const fk = solveForwardKinematics(
      ik.machineXyzMm,
      { aDeg: ik.aDeg, bDeg: ik.bDeg, cDeg: ik.cDeg },
      DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
      true,
    );
    for (let i = 0; i < 3; i += 1) {
      expect(fk.toolAxisWcs[i]).toBeCloseTo(targetAxis[i]!, 9);
    }

    // EQ-CAL-001: Test 6 CNC Commissioning Safety Gate
    expect(SHOP_CALIBRATION_SCHEMA_VERSION).toBe('1.0.0');
    const baseProfile = createDefaultShopCalibrationProfile();
    expect(validateShopCalibrationProfile(baseProfile).ok).toBe(true);

    const unsafeCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: false, couponMaxErrorMm: 0.02 },
    };
    expect(validateShopCalibrationProfile(unsafeCnc).ok).toBe(false);

    const badCouponCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: true, couponMaxErrorMm: 0.06 },
    };
    expect(validateShopCalibrationProfile(badCouponCnc).ok).toBe(false);

    const safeCnc = {
      ...baseProfile,
      cnc: { ...baseProfile.cnc, sourceTag: 'owner-calibrated' as const, airCutVerified: true, couponMaxErrorMm: 0.03 },
    };
    expect(validateShopCalibrationProfile(safeCnc).ok).toBe(true);
  });

  it('EQ-CORE-006 & EQ-CORE-007: verifies 31-row configuration CSV round-trip and OR-14 Hover-Help catalog contract', () => {
    // EQ-CORE-006: 18 US + 13 EU = 31 belt sizes, override resolution, LF-only RFC 4180 CSV round-trip
    const beltTable = generateBeltSizeFamilyConfigurations({
      waistSizeParameterName: 'waistSize',
      beltWidthParameterName: 'beltWidth',
      beltWidthMm: 38.1,
    });
    expect(beltTable.rows).toHaveLength(31);
    const baseParams = [
      { name: 'waistSize', expression: '34 in', unit: 'mm' as const },
      { name: 'beltWidth', expression: '38.1 mm', unit: 'mm' as const },
    ];
    const us36 = beltTable.rows.find((r) => r.id === 'us-36')!;
    const resolved = resolveConfigurationParameters(baseParams, us36);
    const evalUs36 = evaluateParameterTable(resolved);
    expect(evalUs36.values['waistSize']?.value).toBeCloseTo(36 * 25.4, 12);

    const csv = exportConfigurationsToCsv(beltTable, baseParams);
    expect(csv).not.toContain('\r');
    const parsedRows = parseConfigurationsFromCsv(csv, baseParams);
    expect(parsedRows).toHaveLength(31);
    expect(parsedRows.map((r) => r.id)).toEqual(beltTable.rows.map((r) => r.id));

    // EQ-CORE-007: OR-14 Universal Hover-Help constants & 636-key external catalog (+0 B P-18 JS)
    expect(HOVER_HELP_STORAGE_KEY).toBe('sjcad:hover-help-enabled:v1');
    expect(HOVER_HELP_CATALOG_URL).toBe('/knowledge/hover-help-v1.json');
    const catalog = JSON.parse(
      readFileSync(path.join(REPO_ROOT, 'packages', 'app', 'public', 'knowledge', 'hover-help-v1.json'), 'utf8'),
    ) as HelpCatalogV1;
    expect(catalog.schemaVersion).toBe(1);
    expect(Object.keys(catalog.entries).length).toBeGreaterThanOrEqual(607);
    expect(Object.keys(catalog.prefixes).length).toBeGreaterThanOrEqual(29);
  });

  it('EQ-LEATH-007..011: verifies dissimilar k_eff, 1.8% buckle, bombe DeltaW, D1-D4, N_A===N_B, Turks Head, spiral disc & DFM-L01/ST-04/L04', () => {
    // EQ-LEATH-007: dissimilar-modulus neutral axis k_eff & curved lamination buckle strain threshold
    expect(CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD).toBe(0.018);
    const stack: LeatherLayerStackV2 = {
      id: 'audit-stack',
      name: 'Veg Face + Chrome Liner',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'face', label: 'Veg Face', role: 'face', thicknessMm: 2.0, elasticModulusMpa: 60 },
        { id: 'liner', label: 'Chrome Liner', role: 'liner', thicknessMm: 1.0, elasticModulusMpa: 15 },
      ],
    };
    // Liner y in [0, 1] -> y1 = 0.5; Face y in [1, 3] -> y2 = 2.0; T = 3.0
    const expectedYna = (60 * 2.0 * 2.0 + 15 * 1.0 * 0.5) / (60 * 2.0 + 15 * 1.0);
    const expectedKeff = expectedYna / 3.0;
    const na = computeDissimilarNeutralAxis(stack);
    expect(na.effectiveNeutralAxisFactorK).toBeCloseTo(expectedKeff, 12);

    const bendAngleRad = Math.PI;
    const rIn = 40;
    const curved = computeCurvedLaminationKinematics({ bendAngleRad, innerMandrelRadiusMm: rIn, stack });
    expect(curved.faceLengthAdjustmentMm).toBeCloseTo(bendAngleRad * (1 - expectedKeff) * 3.0, 12);
    expect(curved.linerLengthAdjustmentMm).toBeCloseTo(-bendAngleRad * expectedKeff * 3.0, 12);
    const expectedEpsIn = -(expectedKeff * 3.0) / (rIn + expectedKeff * 3.0);
    expect(curved.innerCompressiveStrain).toBeCloseTo(expectedEpsIn, 12);
    expect(Math.abs(curved.innerCompressiveStrain)).toBeGreaterThan(CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD);
    expect(curved.hasBuckleRisk).toBe(true);

    // EQ-LEATH-008: exact trapezoidal, circular-dome & parabolic-dome bombe crown drape DeltaW
    const trap = computeBombeDrapeExpansion({ profile: 'trapezoidal', coreWidthMm: 14, crownHeightMm: 2.0, shoulderRunMm: 3.0 });
    expect(trap.deltaWidthMm).toBeCloseTo(2 * (Math.hypot(3.0, 2.0) - 3.0), 12);

    const circ = computeBombeDrapeExpansion({ profile: 'circular-dome', coreWidthMm: 14, crownHeightMm: 2.0 });
    const rd = (14 * 14 + 4 * 2 * 2) / (8 * 2);
    const td = 2 * Math.asin(14 / (2 * rd));
    expect(circ.deltaWidthMm).toBeCloseTo(rd * td - 14, 12);

    const para = computeBombeDrapeExpansion({ profile: 'parabolic-dome', coreWidthMm: 14, crownHeightMm: 2.0 });
    const u = (4 * 2.0) / 14;
    const lPara = (14 / 2) * (Math.sqrt(1 + u * u) + Math.asinh(u) / u);
    expect(para.deltaWidthMm).toBeCloseTo(lPara - 14, 12);

    // EQ-LEATH-009: D1-D4 belt sizing & contoured frustum arc
    expect(DEFAULT_US_BUCKLE_FOLD_MM).toBeCloseTo(50.8, 12);
    expect(DEFAULT_EU_BUCKLE_FOLD_MM).toBe(50.0);
    const d1ToD3 = convertBeltDatum({
      valueMm: 36 * 25.4,
      fromDatum: 'D1_buckle_fold_to_center',
      toDatum: 'D3_end_to_end_overall',
      buckleFoldMm: DEFAULT_US_BUCKLE_FOLD_MM,
      tipLengthMm: 5.5 * 25.4,
    });
    expect(d1ToD3.convertedMm).toBeCloseTo(50.8 + 36 * 25.4 + 139.7, 12);
    const d3BackToD1 = convertBeltDatum({
      valueMm: d1ToD3.convertedMm,
      fromDatum: 'D3_end_to_end_overall',
      toDatum: 'D1_buckle_fold_to_center',
      buckleFoldMm: DEFAULT_US_BUCKLE_FOLD_MM,
      tipLengthMm: 5.5 * 25.4,
    });
    expect(d3BackToD1.convertedMm).toBeCloseTo(36 * 25.4, 12);

    const contoured = computeContouredBeltArc({
      waistCircumferenceMm: 900,
      overallLengthMm: 1100,
      widthMm: 35,
      torsoTaperAngleDeg: 10,
    });
    const expectedRUnroll = (900 / (2 * Math.PI)) / Math.sin((10 * Math.PI) / 180);
    expect(contoured.centerlineArcRadiusMm).toBeCloseTo(expectedRUnroll, 12);

    // EQ-LEATH-010: Mating-seam parity N_A === N_B, Turk's Head gcd(L,B)=1 & spiral lace disc
    const parity = solveMatingSeamParity({
      panelAPath: [[0, 0], [100, 0]],
      panelBPath: [[0, 0], [101, 0]],
      targetPitchMm: 4.0,
    });
    expect(parity.panelAHoles.length).toBe(parity.panelBHoles.length);
    expect(parity.sharedHoleCount).toBe(parity.panelAHoles.length);

    const thSingle = generateTurksHeadGeometry(5, 3, 10, 3);
    expect(thSingle.isSingleStrand).toBe(true);
    expect(thSingle.strandCount).toBe(1);
    const thMulti = generateTurksHeadGeometry(6, 4, 10, 3);
    expect(thMulti.isSingleStrand).toBe(false);
    expect(thMulti.strandCount).toBe(2);

    const spiral = computeSpiralLaceDiscRadius(2000, 3.0, 20.0);
    expect(spiral.outerRadiusMm).toBeCloseTo(Math.sqrt(20 * 20 + (2000 * 3.0) / Math.PI), 12);

    // EQ-LEATH-011: 12 stack rules, Cobra 22.2 mm, DFM-L01 (2.0 mm steel core) vs DFM-ST-04 (3.0 mm hole-edge), DFM-L04 PVC/Kydex ban
    expect(ALL_LEATHER_DFM_RULES).toHaveLength(12);
    expect(COBRA_CLASS_4_MAX_STACK_MM).toBe(22.2);
    expect(isMaterialLaserSafe('kydex-thermoplastic')).toBe(false);
    expect(isMaterialLaserSafe('steel-301-spring')).toBe(false);

    const steelCoreStack: LeatherLayerStackV2 = {
      id: 'steel-belt',
      name: 'Gun Belt Steel Core',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'face', label: 'Bridle Face', role: 'face', thicknessMm: 2.4, elasticModulusMpa: 60, laserCutSafe: true },
        { id: 'core', label: 'Spring Steel', role: 'core', thicknessMm: 0.5, elasticModulusMpa: 193_000, materialId: 'steel-301-spring', laserCutSafe: false },
        { id: 'liner', label: 'Bridle Liner', role: 'liner', thicknessMm: 2.0, elasticModulusMpa: 55, laserCutSafe: true },
      ],
    };
    // DFM-L01: 2.0 mm clearance passes when coreInset - stitchMargin === 2.0, fails at 1.9 mm
    const l01Pass = validateLeatherStackDFM({
      stack: steelCoreStack,
      stitchEdgeMarginMm: 3.0,
      coreGeometry: { isRigidCore: true, coreInsetMm: 5.0, minCoreStitchClearanceMm: 2.0 },
    });
    expect(l01Pass.issues.some((i) => i.ruleId === 'DFM-L01')).toBe(false);
    const l01Fail = validateLeatherStackDFM({
      stack: steelCoreStack,
      stitchEdgeMarginMm: 3.0,
      coreGeometry: { isRigidCore: true, coreInsetMm: 4.9, minCoreStitchClearanceMm: 2.0 },
    });
    expect(l01Fail.issues.some((i) => i.ruleId === 'DFM-L01')).toBe(true);

    // DFM-ST-04: 2D hole-edge clearance to steel core requires >= 3.0 mm (2.5 mm triggers hard error!)
    const st04Fail = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      edgeMarginMm: 3.5,
      stackThicknessMm: 4.0,
      holes: [{ position: [5.0, 2.5], radiusMm: 0.0 }],
      steelCorePolygon: [[0, 5], [10, 5], [10, 15], [0, 15]],
    });
    expect(st04Fail.findings.some((f) => f.code === 'DFM-ST-04' && f.severity === 'error')).toBe(true);
    const st04Pass = validateStitchAndLaceFeature({
      mode: 'hand',
      pitchMm: 4.0,
      holeLengthMm: 1.2,
      edgeMarginMm: 3.5,
      stackThicknessMm: 4.0,
      holes: [{ position: [5.0, 2.0], radiusMm: 0.0 }],
      steelCorePolygon: [[0, 5], [10, 5], [10, 15], [0, 15]],
    });
    expect(st04Pass.findings.some((f) => f.code === 'DFM-ST-04')).toBe(false);
  });

  it('EQ-INT-006 & EQ-CAL-002: verifies reciprocal S=1/(1+delta), expanding S<1, S^2 guard, anisotropic gp_GTrsf B-Rep scaling & calibration overrides', async () => {
    // 60 presets across 9 families all satisfy S_i === 1 / (1 + delta_i) within <= 1e-12 rel
    const allPresets = listMaterialCompensationPresets();
    expect(allPresets).toHaveLength(60);
    expect(new Set(allPresets.map((p) => p.family)).size).toBe(9);
    for (const preset of allPresets) {
      const ev = evaluateMaterialCompensation({ materialId: preset.id });
      for (let ax = 0; ax < 3; ax += 1) {
        const delta = preset.linearChangeFraction[ax]!;
        const expected = 1 / (1 + delta);
        expect(Math.abs(ev.recommendedScale[ax]! - expected) / expected).toBeLessThanOrEqual(1e-12);
      }
      if (preset.behavior === 'shrinkage') {
        expect(ev.recommendedScale[0]).toBeGreaterThan(1.0);
      } else if (preset.behavior === 'expansion') {
        // Negative-control trap (a): expanding material (delta > 0) scales strictly < 1.0!
        expect(ev.recommendedScale[0]).toBeLessThan(1.0);
        expect(ev.actionLabel).toBe('Scale DOWN (Expansion)');
      } else {
        expect(ev.recommendedScale).toEqual([1, 1, 1]);
        expect(ev.shouldSuggest).toBe(false);
      }
    }

    // Exact reciprocal vs naive 1 - delta on Porcelain (-13.5%) & Bismuth (+1.10%)
    expect(computeReciprocalScaleAxis(-0.135)).toBeCloseTo(1 / 0.865, 12);
    expect(computeReciprocalScaleAxis(0.011)).toBeCloseTo(1 / 1.011, 12);
    expect(computeReciprocalScaleAxis(0.011)).toBeLessThan(1.0);

    // Exact multi-stage compound product S_net = prod(1 / (1 + delta_k))
    const chain = computeCompoundCompensationChain(['injection-lost-wax', 'sterling-925']);
    const wax = allPresets.find((p) => p.id === 'injection-lost-wax')!;
    const ag925 = allPresets.find((p) => p.id === 'sterling-925')!;
    const expectedChainX = (1 / (1 + wax.linearChangeFraction[0])) * (1 / (1 + ag925.linearChangeFraction[0]));
    expect(Math.abs(chain.netScale[0] - expectedChainX) / expectedChainX).toBeLessThanOrEqual(1e-12);

    // Negative-control trap (b): Double-Compensation Guard blocks S^2 scaling to [1, 1, 1]
    const blocked = resolveMaterialCompensationConfig({
      enabled: true,
      materialId: 'sterling-925',
      alreadyCompensatedInTree: {
        featureId: 'feat-mold-1',
        featureName: 'Mold Compensation 1',
        materialId: 'sterling-925',
        role: 'positive-pattern',
        scale: [1.03, 1.03, 1.03],
      },
    });
    expect(blocked.doubleCompensationBlocked).toBe(true);
    expect(blocked.scale).toEqual([1, 1, 1]);

    // Mode B normalizeMoldCompensationParams + live OCCT anisotropic gp_GTrsf scaling (with strict P-13 = 0 cleanup)
    const normMold = normalizeMoldCompensationParams({
      targetFeatureId: 'feat-box-1',
      materialId: 'C83600',
      role: 'positive-pattern',
      scaleMode: 'auto-material',
      resolvedScale: [1.0156, 1.0156, 1.0156],
      anchor: 'origin',
      enabled: true,
      keepNominalBody: false,
    });
    expect(normMold.resolvedScale).toEqual([1.0156, 1.0156, 1.0156]);

    const kernel = await createOcctWasmKernel();
    const handles: ShapeId[] = [];
    try {
      const box = kernel.createBox({ width: 20, depth: 20, height: 20 });
      handles.push(box);
      const scaled = kernel.scaleShapeAnisotropic(box, [0, 0, 0], [1.004, 1.01, 1.01]);
      handles.push(scaled.shapeId);
      expect(kernel.isValidShape(scaled.shapeId)).toBe(true);
      const expectedVol = 8000 * 1.004 * 1.01 * 1.01;
      expect(Math.abs(kernel.getVolume(scaled.shapeId) - expectedVol) / expectedVol).toBeLessThanOrEqual(1e-8);
      const bb = kernel.getBoundingBox(scaled.shapeId);
      expect(Math.abs(bb.max[0] - bb.min[0] - 20.08)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(bb.max[1] - bb.min[1] - 20.2)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(bb.max[2] - bb.min[2] - 20.2)).toBeLessThanOrEqual(1e-6);
    } finally {
      for (const h of handles) {
        kernel.releaseShape(h);
      }
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);

    // EQ-CAL-002: ShopCalibrationProfileV1.materials.compensationOverrides bounds [0.50, 2.00] & serialization
    const baseCal = createDefaultShopCalibrationProfile();
    const withOverrides: ShopCalibrationProfileV1 = {
      ...baseCal,
      materials: {
        compensationOverrides: {
          'hydrocal-fgr95': { scale: 0.9985, behavior: 'expansion', sourceTag: 'owner-calibrated' },
          'inj-pa66-gf30': { scale: [1.004, 1.01, 1.01], behavior: 'shrinkage', sourceTag: 'owner-calibrated' },
        },
      },
    };
    const parsedCal = parseShopCalibrationProfileJson(serializeShopCalibrationProfile(withOverrides));
    expect(parsedCal.ok).toBe(true);
    const ov = resolveMaterialCalibrationOverride(withOverrides, 'hydrocal-fgr95');
    expect(ov?.scale).toEqual([0.9985, 0.9985, 0.9985]);
    expect(
      validateShopCalibrationProfile({
        ...baseCal,
        materials: {
          compensationOverrides: { bad: { scale: 0.49, behavior: 'expansion', sourceTag: 'owner-calibrated' } },
        },
      }).ok,
    ).toBe(false);
  });

  it('EQ-INT-007..009 & EQ-CAM-007: verifies DFM-L04 zero-byte PVC ban, clicker tonnage, .DST <=0.10 mm, Saturn 4 Ultra 0.019 mm, honest provenance, NIST SHA-256 & VM-CNC Stage B air-cut', () => {
    // EQ-INT-007: 8 leather CAM layers, DFM-L04 PVC/Kydex 0-byte refusal, chrome-tan HEPA, clicker tonnage bridge, .DST
    expect(Object.keys(LEATHER_CAM_LAYER_MAP)).toHaveLength(8);
    expect(tonnageFactorTonsPerInchToLbfPerMm(1)).toBeCloseTo(2000 / 25.4, 9);
    // Parity check <= 1e-9 tons across 20T / 40T press scale
    const lbfPerMm = tonnageFactorTonsPerInchToLbfPerMm(1.5);
    const backToTonsPerIn = (lbfPerMm * 25.4) / 2000;
    expect(Math.abs(backToTonsPerIn - 1.5)).toBeLessThanOrEqual(1e-9);

    const rectContour = {
      id: 'outer-rect',
      role: 'outer' as const,
      closed: true,
      nestingDepth: 0,
      curves: [
        { kind: 'line' as const, start: [0, 0] as const, end: [50, 0] as const },
        { kind: 'line' as const, start: [50, 0] as const, end: [50, 50] as const },
        { kind: 'line' as const, start: [50, 50] as const, end: [0, 50] as const },
        { kind: 'line' as const, start: [0, 50] as const, end: [0, 0] as const },
      ],
    };

    // Negative-control trap (c): DFM-L04 PVC/Kydex CO2 laser export emits 0 bytes!
    const pvcBlocked = exportLeatherCamDocument(
      {
        name: 'kydex-holster',
        precisionProfile: 'leather',
        plies: [{ plyId: 'shell', materialId: 'kydex-t-acrylic-pvc', laserCutSafe: false }],
        layers: [{ layer: 'cut', contours: [rectContour] }],
      },
      { targetProcess: 'co2-laser', format: 'svg', kerfWidthMm: 0.14 },
    );
    expect(pvcBlocked.ok).toBe(false);
    expect(pvcBlocked.payload).toBeNull();
    expect(pvcBlocked.blockedMaterialIds).toContain('kydex-t-acrylic-pvc');

    // Chrome-tan CO2 laser emits mandatory HEPA + activated carbon advisory
    const chromeSafety = evaluateLeatherCamSafety('co2-laser', [
      { plyId: 'face', materialId: 'chrome-calf', laserCutSafe: true, tannage: 'chrome-tan' },
    ]);
    expect(chromeSafety.allowed).toBe(true);
    expect(chromeSafety.advisories.some((a) => /HEPA/i.test(a) && /carbon/i.test(a))).toBe(true);

    // Tajima .DST: 512-byte header, 10 units/mm, 0x00 0x00 0xF3 EOF, <= 0.10 mm drift
    expect(DST_HEADER_BYTES).toBe(512);
    expect(DST_UNITS_PER_MM).toBe(10);
    expect(DST_MAX_STEP_UNITS).toBe(121);
    const stitchPts: readonly (readonly [number, number])[] = [
      [0, 0],
      [4.23, 0],
      [8.46, 0],
      [12.69, 0],
      [16.92, 0],
    ];
    const dst = exportTajimaDst([{ pointsMm: stitchPts }], { defaultBackTackStitches: 0 });
    expect(dst.bytes.length).toBeGreaterThan(DST_HEADER_BYTES);
    expect(dst.bytes[dst.bytes.length - 3]).toBe(0x00);
    expect(dst.bytes[dst.bytes.length - 2]).toBe(0x00);
    expect(dst.bytes[dst.bytes.length - 1]).toBe(0xf3);
    const parsedDst = parseTajimaDst(dst.bytes);
    expect(parsedDst.header.hasEofHeaderMarker).toBe(true);
    const dstReport = verifyTajimaDstArtifact({ dstBytes: dst.bytes, nominalStitchPointsMm: stitchPts });
    expect(dstReport.overallStatus).toBe('PASS');
    expect(dstReport.maxDimensionalErrorMm).toBeLessThanOrEqual(0.1);

    // EQ-INT-008 & EQ-INT-009: NIST SHA-256, 4 coupons, 15 presets, Saturn 4 Ultra 0.019 mm & honest virtual-reference-default provenance
    expect(MAX_VERIFY_TRIANGLES).toBe(2_000_000);
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(ALL_CALIBRATION_COUPON_IDS).toHaveLength(4);
    expect(listVirtualMachinePresets().length).toBeGreaterThanOrEqual(15);

    // Negative-control trap (d): filterOwnerCalibratedOverlay + Saturn 4 Ultra 0.019 mm & honest virtual-reference-default provenance
    const saturn = getVirtualMachinePreset('elegoo-saturn-4-ultra')!;
    expect(saturn.xyResolutionMm).toBe(0.019);
    const uncalProfile = createDefaultShopCalibrationProfile();
    const overlay = filterOwnerCalibratedOverlay(uncalProfile);
    expect(overlay).toEqual({});
    const mergedSaturn = mergeCalibrationIntoPreset(saturn, overlay);
    expect(mergedSaturn.sourceTag).toBe('reference-default');
    expect(mergedSaturn.xyResolutionMm).toBe(0.019);

    // Verify 3DP coupon on Saturn 4 Ultra preserves honest virtual-reference-default provenance & passes
    const cubeCoupon = generateCalibrationCoupon('printer-xyz-cube-3dp');
    const cubeStl = exportStl(cubeCoupon.mesh3D!, { format: 'binary', solidName: 'printer-xyz-cube-3dp' });
    const stlReport = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: cubeStl.payload as Uint8Array,
      nominalBoundsMm: cubeCoupon.nominalBoundsMm,
      machineProfileId: 'elegoo-saturn-4-ultra',
      calibration: overlay,
      chordToleranceMm: 0.004,
    });
    expect(stlReport.overallStatus).not.toBe('FAIL');
    expect(stlReport.maxDimensionalErrorMm).toBeLessThanOrEqual(1e-4);
    expect(stlReport.calibrationProvenance).toBe('virtual-reference-default');
    expect(stlReport.checks.some((c) => c.id === 'VM-3DP-01' && c.status === 'PASS')).toBe(true);
    expect(stlReport.checks.some((c) => c.id === 'VM-3DP-03' && c.status === 'PASS')).toBe(true);
    // Negative-control tamper trap: wrong nominal bounds must FAIL VM-3DP-02 (zero 0.000 mm fabrication)
    const stlTampered = verifyMesh3dpArtifact({
      format: 'stl',
      artifactBytes: cubeStl.payload as Uint8Array,
      nominalBoundsMm: { min: [0, 0, 0], max: [25, 20, 20] },
      machineProfileId: 'elegoo-saturn-4-ultra',
      calibration: overlay,
      chordToleranceMm: 0.004,
    });
    expect(stlTampered.overallStatus).toBe('FAIL');
    expect(stlTampered.maxDimensionalErrorMm).toBeGreaterThan(4.9);

    // Verify 2D Laser + Clicker Die + Certificate determinism + 1:1 printable overlay SVG
    const doc2d: Export2DDocument = {
      name: 'AuditSquare50',
      precisionProfile: 'leather',
      units: 'mm',
      bounds: { min: [0, 0], max: [50, 50] },
      layers: [{ operation: 'cut', name: 'CUT', contours: [rectContour] }],
      annotations: [],
    };
    const svgOut = exportToSvg(doc2d);
    const laserReport = verifyLaser2DArtifact({
      format: 'svg',
      artifactText: svgOut.content as string,
      nominalBoundsMm: { widthMm: 50, heightMm: 50 },
      expectedKerfMm: 0,
    });
    expect(laserReport.overallStatus).toBe('PASS');
    const certA = buildOfflineVerificationCertificate(laserReport);
    const certB = buildOfflineVerificationCertificate(laserReport);
    expect(certA.json).toBe(certB.json);
    const overlaySvg = buildPrintableReferenceOverlaySvg(doc2d);
    expect(overlaySvg).toContain('50.00');
    expect(overlaySvg).toContain('100.00');

    const dieOut = exportClickerDie(doc2d, { tonnageFactorTonsPerInch: 1.0 });
    expect(dieOut.ok).toBe(true);
    const dieVerify = verifyClickerDieArtifact({
      dxfText: dieOut.dxf!.content as string,
      nominalBoundsMm: { widthMm: 50, heightMm: 50 },
      tonnageFactorTonsPerInch: 1.0,
    });
    expect(dieVerify.report.overallStatus).toBe('PASS');

    // EQ-CAM-007: VM-CNC-01..06 + mandatory Stage B +50.00 mm air-cut banner when uncalibrated + tamper FAIL
    const mill = { ...findStarterShopTool('endmill-flat-6mm')!, defaultSpindleRpm: 5000 };
    const setup: CamSetupSpec = {
      id: 'audit-cnc',
      name: 'Audit Pocket',
      stock: { kind: 'box', boundingBoxMm: { min: [0, 0, -12], max: [50, 50, 0] }, materialId: 'al-6061-t6', sourceTag: 'reference-default' },
      wcs: DEFAULT_WCS_G54,
      clearanceZMm: 25,
      retractZMm: 5,
    };
    const moves: readonly ToolpathMove[] = [
      { kind: 'wcs', gCodeOffset: 'G54' },
      { kind: 'tool-change', toolNumber: mill.toolNumber, lengthOffsetRegister: mill.lengthOffsetRegister, diameterOffsetRegister: mill.diameterOffsetRegister, toolName: mill.name },
      { kind: 'spindle', state: 'cw', rpm: 5000 },
      { kind: 'coolant', mode: 'flood' },
      { kind: 'rapid', target: [15, 15, 25] },
      { kind: 'rapid', target: [15, 15, 5] },
      { kind: 'linear', target: [15, 15, -4], feedMmPerMin: 250, role: 'plunge' },
      { kind: 'linear', target: [35, 15, -4], feedMmPerMin: 800, role: 'cut' },
      { kind: 'linear', target: [35, 35, -4], feedMmPerMin: 800, role: 'cut' },
      { kind: 'linear', target: [15, 35, -4], feedMmPerMin: 800, role: 'cut' },
      { kind: 'linear', target: [15, 15, -4], feedMmPerMin: 800, role: 'cut' },
      { kind: 'rapid', target: [15, 15, 25] },
    ];
    const op: CamOperationResult = {
      operationId: 'op-1',
      name: 'Pocket',
      strategy: '2d-pocket',
      axisTier: '2.5-axis',
      tool: mill,
      moves,
      ...computeToolpathMetrics(moves),
      maxEngagementAngleDeg: 40,
      diagnostics: [],
    };
    const program = assembleCamProgram('AUDIT_CNC', 'Audit Pocket', setup, [op]);
    const postOptions: PostProcessOptions = { dialect: 'haas-ngc', programNumber: 1001 };
    const postOutput = postProcessCamProgram(program, postOptions);
    const cncReport = verifyCncOfflineArtifact({
      program,
      postOutput,
      postOptions,
      precisionProfile: 'machining',
      calibration: overlay,
    });
    expect(cncReport.overallStatus).not.toBe('FAIL');
    expect(cncReport.calibrationProvenance).toBe('virtual-reference-default');
    expect(
      cncReport.checks.some(
        (c) =>
          c.id === 'VM-CNC-06' &&
          c.status === 'WARN' &&
          /\+50\.00\s*mm/i.test(c.measuredSummary) &&
          /air-cut/i.test(c.measuredSummary),
      ),
    ).toBe(true);

    // Tampered G-code coordinate must FAIL VM-CNC-01
    const tamperedPost = { ...postOutput, code: postOutput.code.replace('X35.0000', 'X40.0000') };
    const tamperedCnc = verifyCncOfflineArtifact({
      program,
      postOutput: tamperedPost,
      postOptions,
      precisionProfile: 'machining',
      calibration: overlay,
    });
    expect(tamperedCnc.overallStatus).toBe('FAIL');
  });

  it('EQ-ASSY-005: verifies non-destructive parametric exploded-view kinematics, K-08 codec & canonical SE(3) zero-leakage', () => {
    expect(EXPLODED_VIEW_SCHEMA_VERSION).toBe('1.0.0');
    expect(MAX_EXPLODE_STEP_DISTANCE_MM).toBe(5000);

    const doc: AssemblyDocument = {
      id: 'audit-explode-asm',
      name: 'Audit Explode Assembly',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: {
        base: {
          id: 'base',
          name: 'Base',
          partNumber: 'PN-BASE',
          material: { id: 'al6061', name: 'Al 6061-T6', densityGPerCm3: 2.7, colorSrgb: [0.7, 0.75, 0.8] },
        },
        cap: {
          id: 'cap',
          name: 'Cap',
          partNumber: 'PN-CAP',
          material: { id: 'steel', name: 'Steel', densityGPerCm3: 7.85, colorSrgb: [0.4, 0.45, 0.5] },
        },
      },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'base-1',
              name: 'Base 1',
              targetKind: 'part',
              targetId: 'base',
              transform: createSE3(identityMat3(), [0, 0, 0]),
              grounded: true,
              visible: true,
              suppressed: false,
            },
            {
              id: 'cap-1',
              name: 'Cap 1',
              targetKind: 'part',
              targetId: 'cap',
              transform: createSE3(identityMat3(), [0, 0, 20]),
              grounded: false,
              visible: true,
              suppressed: false,
            },
          ],
        },
      },
    };
    const snapshotBefore = JSON.stringify(doc);
    const partMassProps = {
      base: {
        volumeMm3: 1000,
        surfaceAreaMm2: 600,
        densityGPerCm3: 2.7,
        massGrams: 2.7,
        centerOfMassMm: [0, 0, 0] as const,
        inertiaTensorGmm2: [45, 0, 0, 0, 45, 0, 0, 0, 45] as const,
      },
      cap: {
        volumeMm3: 500,
        surfaceAreaMm2: 400,
        densityGPerCm3: 7.85,
        massGrams: 3.925,
        centerOfMassMm: [0, 0, 0] as const,
        inertiaTensorGmm2: [20, 0, 0, 0, 20, 0, 0, 0, 20] as const,
      },
    };
    const partBomMetrics = {
      base: {
        unitMassGrams: 2.7,
        boundingBoxMm: { min: [-5, -5, -5] as const, max: [5, 5, 5] as const },
        massProperties: partMassProps.base,
      },
      cap: {
        unitMassGrams: 3.925,
        boundingBoxMm: { min: [-4, -4, -4] as const, max: [4, 4, 4] as const },
        massProperties: partMassProps.cap,
      },
    };
    const massBefore = computeAssemblyMassProperties(doc, partMassProps);
    const bomBefore = extractAssemblyBom(doc, partBomMetrics);
    const flatBefore = flattenAssemblyInstances(doc);

    const spec = generateAutoExplodedView(doc, undefined, { strategy: 'axial-z', spreadFactor: 0.5 });
    const roundTripped = deserializeExplodedViewSpec(serializeExplodedViewSpec(spec));
    expect(roundTripped).toEqual(spec);

    const atZero = evaluateExplodedView(doc, { ...spec, factor: 0 });
    expect(atZero.maxDisplacementMm).toBe(0);
    expect(atZero.traceSegmentsMm.length).toBe(0);
    for (const p of atZero.poses) {
      expect(p.explodedMatrix3x4).toEqual(p.canonicalMatrix3x4);
    }

    const atOne = evaluateExplodedView(doc, { ...spec, factor: 1, showTraceLines: true });
    expect(atOne.maxDisplacementMm).toBeGreaterThan(0);
    expect(atOne.traceSegmentsMm.length).toBe(6);
    const capPose = atOne.poses.find((p) => p.pathKey.endsWith('cap-1'))!;
    expect(capPose.explodedMatrix3x4[11]).toBeCloseTo(20 + capPose.deltaTranslationMm[2], 12);
    expect(capPose.explodedMatrix3x4[0]).toBe(1);
    expect(capPose.explodedMatrix3x4[5]).toBe(1);
    expect(capPose.explodedMatrix3x4[10]).toBe(1);

    expect(JSON.stringify(doc)).toBe(snapshotBefore);
    expect(computeAssemblyMassProperties(doc, partMassProps)).toEqual(massBefore);
    expect(extractAssemblyBom(doc, partBomMetrics)).toEqual(bomBefore);
    expect(flattenAssemblyInstances(doc)).toEqual(flatBefore);
  });

  it('EQ-SKETCH-003 (Wave 15 G-11 #3): verifies 3D spatial circumcircle arc, cylindrical helix arc length, 3D polyline length, and degenerate rejections', () => {
    // 1. 90-degree spatial arc of R = 25 mm tilted 45 degrees about X axis
    const R = 25;
    const c45 = Math.SQRT1_2;
    const s45 = Math.SQRT1_2;
    const p1: [number, number, number] = [R, 0, 0];
    const p2: [number, number, number] = [R * c45, R * s45 * c45, R * s45 * s45];
    const p3: [number, number, number] = [0, R * c45, R * s45];
    const arc = computeArc3DCircumcircle(p1, p2, p3);
    expect(Math.abs(arc.radiusMm - R)).toBeLessThanOrEqual(1e-9);
    expect(Math.hypot(arc.center[0], arc.center[1], arc.center[2])).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(arc.sweepAngleRad - Math.PI / 2)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(arc.arcLengthMm - (Math.PI / 2) * R)).toBeLessThanOrEqual(1e-9);

    // 2. Exact closed-form 3D cylindrical helix arc length: L = (H/P) * sqrt((2*pi*R)^2 + P^2)
    const helixLen = computeHelix3DArcLength(10, 5, 20);
    const expectedHelixLen = 4 * Math.hypot(20 * Math.PI, 5);
    expect(Math.abs(helixLen - expectedHelixLen)).toBeLessThanOrEqual(1e-9);

    // 3. Exact 3D polyline length (open & closed 3-4-5 spatial triangle)
    expect(
      Math.abs(
        computePolyline3DLength([
          [0, 0, 0],
          [3, 0, 0],
          [3, 4, 0],
        ]) - 7,
      ),
    ).toBeLessThanOrEqual(1e-12);
    expect(
      Math.abs(
        computePolyline3DLength(
          [
            [0, 0, 0],
            [3, 0, 0],
            [3, 4, 0],
          ],
          true,
        ) - 12,
      ),
    ).toBeLessThanOrEqual(1e-12);

    // 4. Negative controls: collinear arc3d and non-positive helix pitch rejected cleanly
    expect(() => computeArc3DCircumcircle([0, 0, 0], [5, 5, 5], [10, 10, 10])).toThrow(/collinear/i);
    expect(() => computeHelix3DArcLength(10, 0, 20)).toThrow(RangeError);
    expect(() =>
      normalizeSketch3DParams({
        entities: [{ id: 'a1', kind: 'arc3d', start: [0, 0, 0], mid: [1, 0, 0], end: [2, 0, 0] }],
      }),
    ).toThrow(/collinear/i);
  });

  it('EQ-BREP-001 & EQ-BREP-002 (Wave 16 G-11 #4 & OR-16): verifies direct face edit closed-form math, anisotropic gp_GTrsf affine matrix, determinant volume conservation, and negative controls', () => {
    // EQ-BREP-001: Planar normal-offset projection d_F = delta . n_hat (<= 1e-9 mm)
    expect(Math.abs(computePlanarFaceNormalOffsetMm([3, 4, 5], [0, 0, 1]) - 5)).toBeLessThanOrEqual(1e-9);
    expect(
      Math.abs(computePlanarFaceNormalOffsetMm([10, 0, 0], [Math.SQRT1_2, Math.SQRT1_2, 0]) - 10 * Math.SQRT1_2),
    ).toBeLessThanOrEqual(1e-9);
    expect(() => computePlanarFaceNormalOffsetMm([1, 2, 3], [0, 0, 0])).toThrow(RangeError);

    // EQ-BREP-001: Face rotation neutral-plane unit normal n_neutral = normalize(a x n) (<= 1e-12)
    const neutral = computeRotationNeutralPlaneNormal([1, 0, 0], [0, 0, 1]);
    expect(Math.hypot(neutral[0] - 0, neutral[1] - -1, neutral[2] - 0)).toBeLessThanOrEqual(1e-12);
    expect(() => computeRotationNeutralPlaneNormal([0, 0, 1], [0, 0, -1])).toThrow(RangeError);

    // EQ-BREP-001: Parameter normalization & negative controls
    const sampleFace = {
      faceIndex: 0,
      normalHint: [0, 0, 1] as const,
      centroidHint: [10, 10, 20] as const,
    };
    const normOffset = normalizeDirectFaceEditParams({
      operation: 'offsetFace',
      targetFeatureId: 'box-1',
      faces: [sampleFace],
      distanceMm: 5,
    });
    expect(normOffset.operation).toBe('offsetFace');
    if (normOffset.operation === 'offsetFace') {
      expect(normOffset.joinType).toBe('intersection');
    }
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'offsetFace',
        targetFeatureId: 'box-1',
        faces: [sampleFace],
        distanceMm: 0,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'moveFaceRotate',
        targetFeatureId: 'box-1',
        faces: [sampleFace],
        axisOriginMm: [0, 0, 0],
        axisDirection: [1, 0, 0],
        angleRad: (86 * Math.PI) / 180,
      }),
    ).toThrow(RangeError);
    expect(() =>
      normalizeDirectFaceEditParams({
        operation: 'deleteFace',
        targetFeatureId: 'box-1',
        faces: [sampleFace],
        heal: false,
      }),
    ).toThrow(RangeError);

    // EQ-BREP-002: Anisotropic 3x4 affine scale matrix & determinant volume conservation (<= 1e-12)
    const s: readonly [number, number, number] = [1.004, 1.01, 1.015];
    const anchor: readonly [number, number, number] = [10, 15, 20];
    const mat = computeAnisotropicScaleMatrix(s, anchor);
    expect(Math.abs(mat[0] - 1.004)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mat[3] - 10 * (1 - 1.004))).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mat[5] - 1.01)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mat[7] - 15 * (1 - 1.01))).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mat[10] - 1.015)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mat[11] - 20 * (1 - 1.015))).toBeLessThanOrEqual(1e-12);

    const det = computeAffineVolumeDeterminant(mat);
    const expectedDet = 1.004 * 1.01 * 1.015;
    expect(Math.abs(det - expectedDet)).toBeLessThanOrEqual(1e-12);
    expect(() => computeAnisotropicScaleMatrix([0, 1, 1], anchor)).toThrow(RangeError);
    expect(() => computeAffineVolumeDeterminant([1, 0, 0])).toThrow(RangeError);
  });

  it('EQ-INT-010 & EQ-INT-011 (Wave 17 D-02 / G-08): verifies ISO 5455 auto-scale, 45° scanline hatch & detail clip <= 1e-9 mm, exact 72/25.4 PDF_PT_PER_MM <= 1e-12, cubic Bézier radial error <= 1e-6 * R, and K-08 deterministic PDF 1.4', () => {
    // EQ-INT-010: ISO 5455 auto-scale solver
    expect(ISO_5455_SCALES).toEqual([10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01]);
    // 0.88 * min(380/160, 250/100) = 0.88 * 2.375 = 2.09 >= 2 -> 2:1
    expect(resolveAutoDrawingScale(380, 250, 160, 100)).toBe(2);
    // 0.88 * min(380/360, 220/200) = 0.88 * 1.055 = 0.929 < 1 -> 1:2 (0.5)
    expect(resolveAutoDrawingScale(380, 220, 360, 200)).toBe(0.5);

    // EQ-INT-010: 45-degree scanline hatch inside 40x40 square with 16x16 centered hole (0 bleed <= 1e-9 mm)
    const outer = [
      [0, 0],
      [40, 0],
      [40, 40],
      [0, 40],
    ] as const;
    const hole = [
      [12, 12],
      [28, 12],
      [28, 28],
      [12, 28],
    ] as const;
    const hatches = generateSectionHatchLines([outer, hole], 4, 45);
    expect(hatches.length).toBeGreaterThan(10);
    for (const [start, end] of hatches) {
      const mx = 0.5 * (start[0] + end[0]);
      const my = 0.5 * (start[1] + end[1]);
      expect(start[0]).toBeGreaterThanOrEqual(-1e-9);
      expect(start[0]).toBeLessThanOrEqual(40 + 1e-9);
      expect(end[1]).toBeGreaterThanOrEqual(-1e-9);
      expect(end[1]).toBeLessThanOrEqual(40 + 1e-9);
      const insideHole = mx > 12 + 1e-9 && mx < 28 - 1e-9 && my > 12 + 1e-9 && my < 28 - 1e-9;
      expect(insideHole).toBe(false);
    }

    // EQ-INT-010: Analytical line-circle detail clipping <= 1e-9 mm
    const clipped = clipCurvesToDetailCircle(
      [{ kind: 'line', start: [-30, 0], end: [30, 0] }],
      [0, 0],
      10,
      [0, 0],
      1,
    );
    expect(clipped).toHaveLength(1);
    expect(clipped[0]?.kind).toBe('line');
    if (clipped[0]?.kind === 'line') {
      expect(Math.abs(clipped[0].start[0] - -10)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(clipped[0].end[0] - 10)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(clipped[0].start[1])).toBeLessThanOrEqual(1e-9);
    }

    // EQ-INT-010: Greedy collision-free interval lane packing
    const lanes = packDimensionLanes([
      { id: 'd-overall', viewId: 'front', side: 'bottom', spanStartMm: 0, spanEndMm: 100, label: '100.00' },
      { id: 'd-inner', viewId: 'front', side: 'bottom', spanStartMm: 10, spanEndMm: 40, label: '30.00' },
    ]);
    const innerLane = lanes.find((l) => l.id === 'd-inner');
    const outerLane = lanes.find((l) => l.id === 'd-overall');
    expect(innerLane?.laneIndex).toBe(0);
    expect(outerLane?.laneIndex).toBe(1);
    expect(outerLane!.offsetMm).toBeGreaterThan(innerLane!.offsetMm);

    // EQ-INT-011: Exact ISO 32000-1 PDF_PT_PER_MM = 72 / 25.4 <= 1e-12
    expect(Math.abs(PDF_PT_PER_MM - 72 / 25.4)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(mmToPdfPt(25.4) - 72)).toBeLessThanOrEqual(1e-12);

    // EQ-INT-011: Cubic Bezier arc radial error <= 1e-6 * R on R = 100 mm full circle
    const R = 100;
    const cubics = arcToCubicBeziers([0, 0], R, 0, 2 * Math.PI);
    expect(cubics.length).toBeGreaterThanOrEqual(12);
    let maxRadialErr = 0;
    for (const seg of cubics) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const mt = 1 - t;
        const x =
          mt * mt * mt * seg.p0[0] +
          3 * mt * mt * t * seg.p1[0] +
          3 * mt * t * t * seg.p2[0] +
          t * t * t * seg.p3[0];
        const y =
          mt * mt * mt * seg.p0[1] +
          3 * mt * mt * t * seg.p1[1] +
          3 * mt * t * t * seg.p2[1] +
          t * t * t * seg.p3[1];
        const err = Math.abs(Math.hypot(x, y) - R);
        if (err > maxRadialErr) maxRadialErr = err;
      }
    }
    expect(maxRadialErr).toBeLessThanOrEqual(1e-6 * R);

    // EQ-INT-011 & K-08: Deterministic 1:1 PDF 1.4 round-trip via composeTechnicalDrawingSheet + writeVectorPdf14 + parsePdf14Metrics
    const pdfA = writeVectorPdf14({
      widthMm: 297,
      heightMm: 210,
      title: 'Audit Gauge',
      paths: [
        {
          curves: [
            { kind: 'line', start: [20, 20], end: [120, 20] },
            { kind: 'line', start: [120, 20], end: [120, 80] },
            { kind: 'line', start: [120, 80], end: [20, 80] },
            { kind: 'line', start: [20, 80], end: [20, 20] },
          ],
          style: { widthMm: 0.35, color: { r: 0, g: 0, b: 0 } },
        },
      ],
      fills: [],
      texts: [{ text: '100.00', positionMm: [70, 15], fontSizeMm: 3.5 }],
    });
    const pdfB = writeVectorPdf14({
      widthMm: 297,
      heightMm: 210,
      title: 'Audit Gauge',
      paths: [
        {
          curves: [
            { kind: 'line', start: [20, 20], end: [120, 20] },
            { kind: 'line', start: [120, 20], end: [120, 80] },
            { kind: 'line', start: [120, 80], end: [20, 80] },
            { kind: 'line', start: [20, 80], end: [20, 20] },
          ],
          style: { widthMm: 0.35, color: { r: 0, g: 0, b: 0 } },
        },
      ],
      fills: [],
      texts: [{ text: '100.00', positionMm: [70, 15], fontSizeMm: 3.5 }],
    });
    expect(Buffer.compare(Buffer.from(pdfA), Buffer.from(pdfB))).toBe(0);
    const metrics = parsePdf14Metrics(pdfA);
    expect(metrics.header).toBe('%PDF-1.4');
    expect(metrics.xrefValid).toBe(true);
    expect(Math.abs(metrics.widthMm - 297)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(metrics.heightMm - 210)).toBeLessThanOrEqual(1e-9);

    const sheet = composeTechnicalDrawingSheet({
      options: {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A4',
        titleBlock: { title: 'Audit', partNumber: 'AUD-1', revision: 'A', material: '6061-T6' },
      },
      views: [
        {
          id: 'front',
          label: 'FRONT',
          kind: 'orthographic',
          rawBoundsModelMm: { min: [0, 0], max: [50, 30] },
          visibleCurves: [{ kind: 'line', start: [0, 0], end: [50, 0] }],
          smoothCurves: [],
          hiddenCurves: [],
        },
      ],
      dimensions: [],
    });
    expect(sheet.pdfBytes.byteLength).toBeGreaterThan(200);
    expect(parsePdf14Metrics(sheet.pdfBytes).xrefValid).toBe(true);
  });

  it('EQ-CAM-008..009: verifies 2-axis turning CSS/TNR/constant-chip-area threading, Swiss Z-zones, and 3-dialect FK back-plot (H-07)', () => {
    // EQ-CAM-008: Constant Surface Speed G96 with mandatory G50 RPM clamp
    const rpm20 = computeCssSpindleRpm(150, 20, 6000);
    expect(Math.abs(rpm20 - (1000 * 150) / (Math.PI * 20))).toBeLessThanOrEqual(1e-12);
    expect(computeCssSpindleRpm(150, 0.2, 6000)).toBe(6000);

    // EQ-CAM-008: ISO 1832 Tool Nose Radius Compensation (Q=3) on 45-degree chamfer <= 1e-12 mm
    const rn = 0.4;
    const tnr45 = computeTnrOffset(rn, 3, Math.PI / 4);
    const expected45 = rn * (Math.SQRT1_2 - 1);
    expect(Math.abs(tnr45.dRMm - expected45)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(tnr45.dZMm - expected45)).toBeLessThanOrEqual(1e-12);

    // EQ-CAM-008: Constant-chip-area 60-deg threading equality <= 1e-12 mm^2
    const passes = computeConstantChipAreaThreadPasses({
      designation: 'M6x1.0',
      majorDiameterMm: 6.0,
      pitchMm: 1.0,
      zStartMm: -1.0,
      zEndMm: -8.0,
      passCount: 6,
      springPassCount: 2,
    });
    const roughPasses = passes.filter((p) => !p.isSpringPass);
    const springPasses = passes.filter((p) => p.isSpringPass);
    expect(roughPasses).toHaveLength(6);
    expect(springPasses).toHaveLength(2);
    const area0 = roughPasses[0]!.chipAreaMm2;
    for (const p of roughPasses) {
      expect(Math.abs(p.chipAreaMm2 - area0)).toBeLessThanOrEqual(1e-12);
    }

    // EQ-CAM-008: Swiss guide-bushing Z-zone partitioning L_zone <= 3 * D_stock
    const zones = computeSwissZones(0, -12, 2.5, 3.0);
    expect(zones.length).toBeGreaterThanOrEqual(2);
    for (const z of zones) {
      expect(z.lengthMm).toBeLessThanOrEqual(3.0 * 2.5 + 1e-9);
    }

    // EQ-CAM-009: 3-dialect Haas/Fanuc/LinuxCNC post + independent FK back-plot <= 1e-5 mm, 6/6 safety, K-08 3x SHA-256
    const profile: TurningProfile2D = {
      odSegments: [
        { kind: 'line', r0Mm: 0, z0Mm: 0, r1Mm: 0.4, z1Mm: 0 },
        { kind: 'line', r0Mm: 0.4, z0Mm: 0, r1Mm: 0.4, z1Mm: -3 },
        { kind: 'line', r0Mm: 0.4, z0Mm: -3, r1Mm: 0.8, z1Mm: -3 },
        { kind: 'line', r0Mm: 0.8, z0Mm: -3, r1Mm: 0.8, z1Mm: -10 },
      ],
      idSegments: [],
      zFrontMm: 0,
      zBackMm: -10,
      maxOdMm: 1.6,
      minIdMm: 0,
    };
    const stock: TurningStockSpec = {
      stockOdMm: 2.0,
      stockLengthMm: 25,
      frontFaceAllowanceMm: 0.2,
      chuckClearanceZMm: -16,
      machineStyle: 'swiss-guide-bushing',
      guideBushingMaxStickoutRatio: 3.0,
      materialId: 'brass-c36000',
      sourceTag: 'reference-default',
    };
    const program = generateTurningProgram({
      id: 'audit-swiss-arbor',
      precisionProfile: 'horology',
      profile,
      stock,
      odTool: findTurningToolPreset('turn-od-horology-r005')!,
      grooveTool: findTurningToolPreset('turn-groove-horology-02mm')!,
      threadTool: findTurningToolPreset('turn-thread-60deg')!,
      partingTool: findTurningToolPreset('turn-parting-horology-05mm')!,
      grooves: [{ zFrontMm: -4.0, zBackMm: -4.4, bottomRadiusMm: 0.6, topRadiusMm: 0.8 }],
      threads: [{ designation: 'S0.9x0.225', majorDiameterMm: 0.9, pitchMm: 0.225, zStartMm: -0.5, zEndMm: -2.5 }],
      parting: { zPartBackMm: -10, outerRadiusMm: 0.8, bladeDatumEdge: 'left' },
    });
    expect(program.swissZoneCount).toBeGreaterThanOrEqual(2);

    for (const dialect of TURNING_DIALECT_ORDER) {
      const p1 = postProcessTurningProgram(program, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const p2 = postProcessTurningProgram(program, { dialect, units: 'mm', coordinateMode: 'diameter' });
      const p3 = postProcessTurningProgram(program, { dialect, units: 'mm', coordinateMode: 'diameter' });
      expect(sha256Hex(p1.gcode)).toBe(sha256Hex(p2.gcode));
      expect(sha256Hex(p2.gcode)).toBe(sha256Hex(p3.gcode));
      expect(p1.sourceTag).toBe('reference-default');

      const bp = verifyTurningBackPlot(p1.gcode, program, {
        dialect,
        expectedUnits: 'mm',
        expectedCoordinateMode: 'diameter',
        partingBladeDatumEdge: 'left',
      });
      expect(bp.passed, `${dialect}: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-5);
      expect(bp.gougeCount).toBe(0);
      expect(bp.safety.hasG18PlaneAndSafeStartup).toBe(true);
      expect(bp.safety.hasExplicitUnitAndDiaRadMode).toBe(true);
      expect(bp.safety.hasG50SpindleClampBeforeCss).toBe(true);
      expect(bp.safety.hasFixedRpmDuringThreading).toBe(true);
      expect(bp.safety.hasZeroChuckJawCollisions).toBe(true);
      expect(bp.safety.hasCleanProgramEndAndRetract).toBe(true);
    }
  });

  it('EQ-INT-012..013: verifies ISO 1101 GD&T virtual condition/bonus <= 1e-12 mm, Bridgeport DRO zero-G-code, and Multi-Sheet PDF 1.4 K-08 determinism (D-02 Ph. 2)', () => {
    // EQ-INT-012: Internal H7 hole Ø10.000 +0.015/+0.000 with Position Ø0.050 (M) | A | B | C
    const holeFrame = {
      id: 'fcf-hole-1',
      viewId: 'top',
      characteristic: 'position' as const,
      toleranceMm: 0.05,
      diameterZone: true,
      modifier: 'MMC' as const,
      datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
      anchorModelMm: [20, 20] as [number, number],
      featureOfSize: {
        kind: 'internal-hole' as const,
        nominalMm: 10.0,
        upperDevMm: 0.015,
        lowerDevMm: 0.0,
        actualMm: 10.01,
      },
    };
    expect(() => validateGdtFeatureControlFrame(holeFrame, new Set(['A', 'B', 'C']))).not.toThrow();
    const vcHole = computeGdtVirtualCondition(holeFrame);
    expect(Math.abs(vcHole.mmcSizeMm - 10.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(vcHole.lmcSizeMm - 10.015)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(vcHole.virtualConditionMm - 9.95)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(vcHole.maxBonusToleranceMm - 0.015)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(vcHole.effectiveToleranceAtActualMm! - 0.06)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeGdtBonusToleranceMm(holeFrame) - 0.01)).toBeLessThanOrEqual(1e-12);

    // EQ-INT-012: External g6 shaft Ø10.000 -0.005/-0.014 with Position Ø0.050 (M)
    const vcShaft = computeGdtVirtualCondition({
      ...holeFrame,
      id: 'fcf-shaft-1',
      featureOfSize: {
        kind: 'external-shaft',
        nominalMm: 10.0,
        upperDevMm: -0.005,
        lowerDevMm: -0.014,
        actualMm: 9.99,
      },
    });
    expect(Math.abs(vcShaft.mmcSizeMm - 9.995)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(vcShaft.virtualConditionMm - 10.045)).toBeLessThanOrEqual(1e-12);

    // Negative control: flatness forbids datums & runout forbids MMC
    expect(() =>
      validateGdtFeatureControlFrame({
        id: 'bad-flat',
        viewId: 'front',
        characteristic: 'flatness',
        toleranceMm: 0.01,
        datums: [{ label: 'A' }],
        anchorModelMm: [0, 0],
      }),
    ).toThrow(RangeError);
    expect(() =>
      validateGdtFeatureControlFrame({
        id: 'bad-runout',
        viewId: 'front',
        characteristic: 'circular-runout',
        toleranceMm: 0.01,
        modifier: 'MMC',
        datums: [{ label: 'A' }],
        anchorModelMm: [0, 0],
      }),
    ).toThrow(RangeError);

    // Bridgeport Series I DRO exact 25.4 conversion & zero forbidden CNC tokens
    const droSection = buildBridgeportDroTable(
      [
        {
          holeId: 'H1',
          worldPositionMm: [35.4, 25.4],
          diameterMm: 6.0,
          depthMm: 12.0,
          through: true,
          callout: 'Drill Ø6.000 mm THRU',
        },
      ],
      [10.0, 0.0, 0.0],
    );
    const droRendered = renderBridgeportDroHoleTable(
      {
        enabled: true,
        datumLabel: 'DATUM A/B ZERO',
        datumOriginMm: droSection.datumOriginMm,
        machineClass: droSection.machineClass,
        displayUnit: 'mm',
        holes: droSection.holes,
        boltCircles: droSection.boltCircles,
      },
      [12, 260],
      200,
      'machining',
    );
    expect(droRendered.forbiddenCncTokens).toEqual([]);
    expect(findForbiddenCncCodeTokens(droRendered.tableText)).toEqual([]);
    expect(Math.abs(droSection.holes[0]!.xIn - 1.0)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(droSection.holes[0]!.yIn - 1.0)).toBeLessThanOrEqual(1e-9);

    // EQ-INT-013: Multi-sheet PDF 1.4 /Count N, 6+2N xref, /MediaBox <= 1e-9 mm, 'SJ Cad 1.8.0', K-08 3x SHA-256
    const tileLayout = computeTileGridLayout(500, 320, 277, 172, 10);
    expect(TILE_REGISTRATION_CROSSHAIR_SIZE_MM).toBe(5.0);
    expect(tileLayout.nx).toBe(Math.ceil((500 - 10) / (277 - 10)));
    expect(tileLayout.ny).toBe(Math.ceil((320 - 10) / (172 - 10)));

    const pdfSpec = {
      title: 'Audit Multi-Sheet',
      pages: [
        { widthMm: 420, heightMm: 297, paths: [], fills: [], texts: [{ text: 'SHEET 1', positionMm: [20, 20] as [number, number], fontSizeMm: 3.5 }] },
        { widthMm: 297, heightMm: 210, paths: [], fills: [], texts: [{ text: 'SHEET 2', positionMm: [20, 20] as [number, number], fontSizeMm: 3.5 }] },
      ],
    };
    const m1 = writeMultiPageVectorPdf14(pdfSpec);
    const m2 = writeMultiPageVectorPdf14(pdfSpec);
    const m3 = writeMultiPageVectorPdf14(pdfSpec);
    expect(sha256Hex(Buffer.from(m1).toString('latin1'))).toBe(sha256Hex(Buffer.from(m2).toString('latin1')));
    expect(sha256Hex(Buffer.from(m2).toString('latin1'))).toBe(sha256Hex(Buffer.from(m3).toString('latin1')));
    const metrics = parsePdf14Metrics(m1);
    expect(metrics.header).toBe('%PDF-1.4');
    expect(metrics.producer).toBe('SJ Cad 1.8.0');
    expect(metrics.pageCount).toBe(2);
    expect(metrics.xrefValid).toBe(true);
    expect(metrics.xrefEntryCount).toBe(6 + 2 * 2);
    expect(metrics.pageMediaBoxesMm).toHaveLength(2);
    expect(Math.abs(metrics.pageMediaBoxesMm[0]!.widthMm - 420)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(metrics.pageMediaBoxesMm[1]!.widthMm - 297)).toBeLessThanOrEqual(1e-9);

    // End-to-end composeMultiSheetTechnicalDrawing produces 2 sheets with 0 CNC tokens
    const primary = composeTechnicalDrawingSheet({
      options: {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A3',
        titleBlock: { title: 'Audit Pack', partNumber: 'AUD-19', revision: 'A', material: '6061-T6' },
      },
      views: [
        {
          id: 'front',
          label: 'FRONT',
          kind: 'orthographic',
          rawBoundsModelMm: { min: [0, 0], max: [60, 40] },
          visibleCurves: [{ kind: 'line', start: [0, 0], end: [60, 0] }],
          smoothCurves: [],
          hiddenCurves: [],
        },
      ],
      dimensions: [],
    });
    const pack = composeMultiSheetTechnicalDrawing(
      primary,
      {
        precisionProfile: 'machining',
        sheetFormat: 'ISO-A3',
        sheetMode: 'multi-sheet',
        titleBlock: { title: 'Audit Pack', partNumber: 'AUD-19', revision: 'A', material: '6061-T6' },
        datums: [{ id: 'dA', label: 'A', viewId: 'front', anchorModelMm: [30, 0], stemDirection: [0, -1] }],
        featureControlFrames: [{ id: 'f1', viewId: 'front', characteristic: 'flatness', toleranceMm: 0.01, anchorModelMm: [50, 0] }],
        droHoleTable: {
          enabled: true,
          datumLabel: 'DATUM A/B ZERO',
          datumOriginMm: droSection.datumOriginMm,
          machineClass: droSection.machineClass,
          displayUnit: 'mm',
          holes: droSection.holes,
        },
      },
      { front: { originSheetMm: [60, 120], viewScale: 1 } },
    );
    expect(pack.sheetCount).toBe(2);
    expect(pack.forbiddenCncTokenCount).toBe(0);
    expect(parsePdf14Metrics(pack.multiPagePdfBytes).pageCount).toBe(2);
  });

  it('EQ-INT-014: verifies live ISO 10303-242 STEP AP242 semantic PMI + X-02 CAx-IF GVP coexistence, K-08 3x parity & P-13 = 0', async () => {
    expect(STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM).toBe(1e-6);
    expect(Object.keys(GDT_TO_XCAF_TOLERANCE_KIND)).toHaveLength(7);
    expect(Object.keys(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS)).toHaveLength(7);
    for (const [gdtId, xcafKind] of Object.entries(GDT_TO_XCAF_TOLERANCE_KIND)) {
      expect(XCAF_TO_GDT_CHARACTERISTIC[xcafKind]).toBe(gdtId);
    }

    const converted = convertDrawingGdtToStepPmi(
      'AUDIT_PLATE',
      'horology',
      [
        { id: 'dA', label: 'A', viewId: 'front', anchorModelMm: [0, 0], stemDirection: [0, -1] },
        { id: 'dB', label: 'B', viewId: 'top', anchorModelMm: [0, 0], stemDirection: [0, -1] },
      ],
      [
        { id: 'FCF_FLAT', viewId: 'front', characteristic: 'flatness', toleranceMm: 0.0001, anchorModelMm: [0, 0] },
        {
          id: 'FCF_POS',
          viewId: 'top',
          characteristic: 'position',
          toleranceMm: 0.005,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A', modifier: 'RFS' }, { label: 'B', modifier: 'MMC' }],
          anchorModelMm: [0, 0],
        },
      ],
    );
    const normalized = normalizeStepAp242PmiPayload(converted);
    expect(normalized.datums.map((d) => d.name)).toEqual(['A', 'B']);
    expect(normalized.geomTolerances).toHaveLength(2);

    const kernel = await createOcctWasmKernel();
    const plate = kernel.createBox({ width: 60, depth: 40, height: 10 });
    try {
      const exp1 = exportStepAp242WithSemanticPmi(kernel, plate, {
        partName: 'AUDIT_PMI_PLATE',
        precisionProfile: 'horology',
        pmi: converted,
        includeCaxIf: true,
        verifyRoundTrip: true,
      });
      const exp2 = exportStepAp242WithSemanticPmi(kernel, plate, {
        partName: 'AUDIT_PMI_PLATE',
        precisionProfile: 'horology',
        pmi: converted,
        includeCaxIf: true,
      });
      const exp3 = exportStepAp242WithSemanticPmi(kernel, plate, {
        partName: 'AUDIT_PMI_PLATE',
        precisionProfile: 'horology',
        pmi: converted,
        includeCaxIf: true,
      });
      expect(exp1.syntaxAudit.valid).toBe(true);
      expect(exp1.pmiAudit.valid).toBe(true);
      expect(exp1.pmiAudit.hasCaxIfValidationProperties).toBe(true);
      expect(exp1.pmiAudit.hasMmcModifierEntity).toBe(true);
      expect(exp1.caxIfConsistency?.passed).toBe(true);
      expect(exp1.roundTrip?.passed).toBe(true);
      expect(exp1.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-6);

      const directAudit = auditStepAp242SemanticPmiText(exp1.stepText, converted);
      expect(directAudit.valid).toBe(true);
      const rt = verifyStepAp242SemanticPmiRoundTrip(kernel, exp1.stepText, converted, {
        expectedMetrics: exp1.metrics,
      });
      expect(rt.passed).toBe(true);
      const directDiff = compareStepAp242PmiRoundTrip(converted, rt.importedDatums, rt.importedTolerances);
      expect(directDiff.passed).toBe(true);
      expect(directDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-6);

      // K-08 3x SHA-256 byte determinism
      expect(sha256Hex(exp1.stepText)).toBe(sha256Hex(exp2.stepText));
      expect(sha256Hex(exp2.stepText)).toBe(sha256Hex(exp3.stepText));
    } finally {
      kernel.releaseShape(plate);
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });

  it('EQ-CAM-010..011: verifies live C/Y-axis mill-turn polar math, Y-envelope & sub-spindle rejections, 3-dialect K-08 determinism & 8/8 FK back-plot + tamper traps', () => {
    expect(Object.keys(MILLTURN_MACHINE_PRESETS)).toHaveLength(3);
    expect(LIVE_TOOL_PRESETS.length).toBeGreaterThanOrEqual(7);
    for (const preset of Object.values(MILLTURN_MACHINE_PRESETS)) {
      expect(preset.sourceTag).toBe('reference-default');
    }

    // EQ-CAM-010: polar inverse kinematics + continuous unwinding & pole-speed guard
    const p1 = computePolarInterpolationPoint(10, 0);
    expect(p1.rMm).toBeCloseTo(10, 12);
    expect(p1.continuousCDeg).toBeCloseTo(0, 12);
    const p2 = computePolarInterpolationPoint(-10, -1e-6, 179.9);
    expect(p2.continuousCDeg).toBeGreaterThan(180);
    expect(computePolarMinSafeRadiusMm(600, 18_000)).toBeCloseTo(600 / ((18_000 * Math.PI) / 180), 12);

    // Analytic across-flats polygon math <= 1e-12 mm
    const hexVerts = computePolygonAcrossFlatsVertices(6, 17.0, 3.0);
    expect(hexVerts).toHaveLength(6);
    const expectedApothem = 17.0 / 2 + 3.0;
    for (let i = 0; i < 6; i += 1) {
      const a = hexVerts[i]!;
      const b = hexVerts[(i + 1) % 6]!;
      const midX = (a[0] + b[0]) / 2;
      const midY = (a[1] + b[1]) / 2;
      expect(Math.abs(Math.hypot(midX, midY) - expectedApothem)).toBeLessThanOrEqual(1e-12);
    }

    const stock: TurningStockSpec = {
      stockOdMm: 25,
      stockLengthMm: 45,
      frontFaceAllowanceMm: 0.5,
      chuckClearanceZMm: -43,
      machineStyle: 'swiss-guide-bushing',
      guideBushingMaxStickoutRatio: 3.0,
      materialId: 'al-6061-t6',
      sourceTag: 'reference-default',
    };
    const axialEm = findLiveToolPreset('live-em-6mm-axial')!;
    const radialEm = findLiveToolPreset('live-em-4mm-radial')!;
    const chamferTool = findLiveToolPreset('live-chamfer-4mm-axial')!;

    // Negative controls: Y-envelope exceeded & sub-spindle collet-blade collision
    expect(() =>
      generateYAxisSlotOp(
        MILLTURN_MACHINE_PRESETS['haas-st10y-millturn'],
        stock,
        radialEm,
        {
          planeMode: 'radial-yz',
          cAngleDeg: 0,
          yCenterMm: 50.0,
          slotWidthMm: 4.0,
          zStartMm: -2,
          zEndMm: -15,
          floorRadiusOrZMm: 9.0,
          stepdownMm: 2.0,
          liveRpm: 3000,
          feedMmPerMin: 240,
        },
        'machining',
      ),
    ).toThrow(/Y-axis|envelope|exceed/i);

    expect(() =>
      computeSwissSubSpindleTransferKinematics(
        MILLTURN_MACHINE_PRESETS['fanuc-0itf-swiss-sub'],
        stock,
        {
          partLengthMm: 40,
          partingZBackMm: -40,
          partingBladeWidthMm: 2.0,
          bladeDatumEdge: 'left',
          gripLengthMm: 42.0,
          minTransferClearanceMm: 0.5,
          syncRpm: 1500,
          subWcsOffset: 'G55',
          backWorkKind: 'back-chamfer',
          backWorkDepthMm: 0.5,
        },
        'machining',
      ),
    ).toThrow(/clearance|collision|grip|overlap/i);

    // EQ-CAM-011: 3-dialect K-08 3x SHA-256 determinism & independent 8/8 FK back-plot + tamper trap
    const program = generateMillTurnProgram({
      id: 'audit-millturn-21',
      precisionProfile: 'machining',
      machine: 'haas-st10y-millturn',
      stock,
      cPolarPolygons: [
        {
          tool: axialEm,
          spec: {
            sides: 6,
            acrossFlatsMm: 17.0,
            zStartMm: 0,
            zEndMm: -8,
            stepdownMm: 4,
            liveRpm: 3000,
            feedMmPerMin: 300,
          },
        },
      ],
      yAxisSlots: [
        {
          tool: radialEm,
          spec: {
            planeMode: 'radial-yz',
            cAngleDeg: 0,
            yCenterMm: 3.5,
            slotWidthMm: 4.0,
            zStartMm: -10,
            zEndMm: -22,
            floorRadiusOrZMm: 10.0,
            stepdownMm: 2.5,
            liveRpm: 3200,
            feedMmPerMin: 260,
          },
        },
      ],
      subSpindleTransfer: {
        tool: chamferTool,
        spec: {
          partLengthMm: 40,
          partingZBackMm: -40,
          partingBladeWidthMm: 2.0,
          bladeDatumEdge: 'left',
          gripLengthMm: 10.0,
          minTransferClearanceMm: 0.5,
          syncRpm: 1500,
          subWcsOffset: 'G55',
          backWorkKind: 'back-chamfer',
          backWorkDepthMm: 0.5,
        },
      },
    });

    for (const dialect of MILLTURN_DIALECT_ORDER) {
      const pA = postProcessMillTurnProgram(program, { dialect, units: 'mm' });
      const pB = postProcessMillTurnProgram(program, { dialect, units: 'mm' });
      const pC = postProcessMillTurnProgram(program, { dialect, units: 'mm' });
      expect(pA.gcode).not.toContain('\r');
      expect(sha256Hex(pA.gcode)).toBe(sha256Hex(pB.gcode));
      expect(sha256Hex(pB.gcode)).toBe(sha256Hex(pC.gcode));

      const bp = verifyMillTurnBackPlot(pA.gcode, program, { dialect, expectedUnits: 'mm' });
      expect(bp.passed, `${dialect} back-plot failures: ${bp.failures.join('; ')}`).toBe(true);
      expect(bp.gougeCount).toBe(0);
      expect(bp.maxTipErrorMm).toBeLessThanOrEqual(1e-3);
      expect(bp.maxCAxisErrorDeg).toBeLessThanOrEqual(1e-3);
      expect(bp.maxAcrossFlatsErrorMm).toBeLessThanOrEqual(1e-3);
      expect(Object.values(bp.safety).every(Boolean)).toBe(true);
    }

    // Adversarial tamper trap: strip G113 polar cancel on Haas -> must fail back-plot
    const haasOut = postProcessMillTurnProgram(program, { dialect: 'haas-lathe', units: 'mm' });
    const tampered = haasOut.gcode.replace(/\bG113\b/g, '(STRIPPED)');
    const tamperedBp = verifyMillTurnBackPlot(tampered, program, { dialect: 'haas-lathe', expectedUnits: 'mm' });
    expect(tamperedBp.passed).toBe(false);
    expect(tamperedBp.safety.hasBalancedPolarModeCancel).toBe(false);
  });

  it('EQ-INT-015 & EQ-HORO-009: verifies 3D PMI B-Rep face anchors, screen projection, factor-of-2 Ø & MMC/LMC bonus math, PASS->FAIL flip & <= 1e-9 mm single-source MBD parity', async () => {
    expect(Object.keys(PMI_3D_CHARACTERISTIC_GLYPHS)).toHaveLength(7);

    // EQ-INT-015: strict unit normal & clip-to-screen projection (<= 1e-12 px)
    const unitN = normalizeUnitVec3Strict([3, 4, 0], 'auditNormal');
    expect(Math.abs(Math.hypot(unitN[0], unitN[1], unitN[2]) - 1)).toBeLessThanOrEqual(1e-12);

    const identVP = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const ptProj = projectPmi3DPointToScreen([0.5, -0.25, 0], identVP, 1000, 800);
    expect(ptProj.inFrustum).toBe(true);
    expect(Math.abs(ptProj.xPx - 750)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(ptProj.yPx - 500)).toBeLessThanOrEqual(1e-12);

    const calloutProj = projectPmi3DCalloutToScreen(
      [0, 0, 0],
      [0, 0, 0.5],
      [0, 0, 1],
      identVP,
      [0, 0, 10],
      1000,
      800,
    );
    expect(calloutProj.visible).toBe(true);
    expect(calloutProj.backFacing).toBe(false);
    expect(Math.abs(calloutProj.anchorPx[0] - 500)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(calloutProj.anchorPx[1] - 400)).toBeLessThanOrEqual(1e-12);

    // Live OCCT B-Rep fixture plate with bore -> face anchors, P-13 = 0, D-02 & X-04 parity <= 1e-9 mm
    const kernel = await createOcctWasmKernel();
    const plate = kernel.createBox({ width: 80, depth: 50, height: 12 });
    const bore = kernel.createCylinder({ radius: 6, height: 20, origin: [40, 25, -4] });
    const fixture = kernel.booleanCut(plate, [bore], 1e-3);
    kernel.releaseShape(plate);
    kernel.releaseShape(bore);
    try {
      const faces = kernel.getFaceDescriptors(fixture);
      const bbox = kernel.getBoundingBox(fixture);
      const leader0 = computeDeterministicLeaderLengthMm(bbox, 0);
      expect(leader0).toBeGreaterThanOrEqual(0.4);
      expect(leader0).toBeLessThanOrEqual(45.0);

      const scene = extractPmi3DAnnotationsFromBRep(kernel, fixture, {
        partName: 'AUDIT_MBD_PLATE',
        precisionProfile: 'machining',
      });
      expect(scene.datums.length).toBeGreaterThanOrEqual(3);
      expect(scene.callouts.length).toBeGreaterThanOrEqual(2);
      for (const d of scene.datums) {
        expect(Math.abs(Math.hypot(d.outwardNormal[0], d.outwardNormal[1], d.outwardNormal[2]) - 1)).toBeLessThanOrEqual(1e-9);
      }
      for (const c of scene.callouts) {
        expect(Math.abs(Math.hypot(c.outwardNormal[0], c.outwardNormal[1], c.outwardNormal[2]) - 1)).toBeLessThanOrEqual(1e-9);
        const formattedMm = formatPmi3DCalloutText(c, 'machining', 'mm');
        expect(formattedMm).toContain(c.glyph);
      }

      // Deterministic face-based rebuild matches extractPmi3DAnnotationsFromBRep identically
      const rebuilt = buildPmi3DAnnotationSceneFromFaces(scene.stepPmiPayload, faces, bbox);
      expect(rebuilt).toEqual(scene);

      // Single-source MBD parity across 3D PMI <-> D-02 2D GD&T <-> X-04 STEP AP242 PMI
      const drawingFrames: GdtFeatureControlFrameSpec[] = scene.stepPmiPayload.frames.map((f) => ({
        id: f.id,
        viewId: 'front',
        characteristic: f.characteristic,
        toleranceMm: f.toleranceMm,
        diameterZone: f.diameterZone,
        modifier: f.modifier,
        datums: f.datums,
        anchorModelMm: [0, 0],
      }));
      const parity = verifyMbdSingleSourceParity(scene, drawingFrames, scene.stepPmiPayload, 1e-9);
      expect(parity.passed).toBe(true);
      expect(parity.maxToleranceDriftMm).toBeLessThanOrEqual(1e-9);

      const stepExport = exportStepAp242WithSemanticPmi(kernel, fixture, {
        partName: 'AUDIT_MBD_PLATE',
        precisionProfile: 'machining',
        pmi: scene.stepPmiPayload,
        includeCaxIf: true,
        verifyRoundTrip: true,
      });
      expect(stepExport.pmiAudit.valid).toBe(true);
      expect(stepExport.roundTrip?.passed).toBe(true);
      expect(stepExport.roundTrip?.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-6);

      // EQ-HORO-009: Factor-of-2 Ø radial ±t/2, exact MMC/LMC bonus & strict 0 bonus on RFS/flatness/runout
      const definedDatums = new Set(['A', 'B', 'C']);
      const fosHole = {
        kind: 'internal-hole' as const,
        nominalMm: 10.0,
        upperDevMm: 0.02,
        lowerDevMm: 0.0,
        actualMm: 10.012,
      };
      const posMmc = convertPmiFrameToH04Contributor(
        {
          id: 'FCF_POS',
          characteristic: 'position',
          toleranceMm: 0.02,
          diameterZone: true,
          modifier: 'MMC',
          datums: [{ label: 'A' }, { label: 'B' }, { label: 'C' }],
        },
        { frameId: 'FCF_POS', nominalMm: 25.0, sensitivitySign: 1, featureOfSize: fosHole, bonusMode: 'at-actual' },
        definedDatums,
      );
      expect(Math.abs(posMmc.provenance.baseHalfBandMm - 0.01)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(posMmc.provenance.bonusMm - 0.006)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(posMmc.provenance.bilateralHalfBandMm - 0.016)).toBeLessThanOrEqual(1e-9);

      const posLmc = convertPmiFrameToH04Contributor(
        {
          id: 'FCF_POS_LMC',
          characteristic: 'position',
          toleranceMm: 0.02,
          diameterZone: true,
          modifier: 'LMC',
          datums: [{ label: 'A' }],
        },
        { frameId: 'FCF_POS_LMC', nominalMm: 0, sensitivitySign: 1, featureOfSize: fosHole, bonusMode: 'at-actual' },
        definedDatums,
      );
      expect(Math.abs(posLmc.provenance.bonusMm - 0.004)).toBeLessThanOrEqual(1e-9);

      const posRfs = convertPmiFrameToH04Contributor(
        {
          id: 'FCF_POS_RFS',
          characteristic: 'position',
          toleranceMm: 0.02,
          diameterZone: true,
          modifier: 'RFS',
          datums: [{ label: 'A' }],
        },
        { frameId: 'FCF_POS_RFS', nominalMm: 0, sensitivitySign: 1, featureOfSize: fosHole, bonusMode: 'at-actual' },
        definedDatums,
      );
      expect(posRfs.provenance.bonusMm).toBe(0);

      const flatFrame = convertPmiFrameToH04Contributor(
        { id: 'FCF_FLAT', characteristic: 'flatness', toleranceMm: 0.01, diameterZone: false, modifier: 'RFS' },
        { frameId: 'FCF_FLAT', nominalMm: 0, sensitivitySign: 1 },
        definedDatums,
      );
      expect(flatFrame.provenance.baseHalfBandMm).toBeCloseTo(0.005, 12);
      expect(flatFrame.provenance.bonusMm).toBe(0);

      const runoutFrame = convertPmiFrameToH04Contributor(
        {
          id: 'FCF_RUNOUT',
          characteristic: 'circular-runout',
          toleranceMm: 0.016,
          diameterZone: false,
          modifier: 'RFS',
          datums: [{ label: 'A' }],
        },
        { frameId: 'FCF_RUNOUT', nominalMm: 0, sensitivitySign: 1 },
        definedDatums,
      );
      expect(runoutFrame.provenance.baseHalfBandMm).toBeCloseTo(0.008, 12);
      expect(runoutFrame.provenance.bonusMm).toBe(0);

      // Live PASS -> FAIL capability flip when widening primary FCF tolerance
      const tightInput = buildDefaultMbdStackBindingsFromScene(scene, {
        gapAxis: 'Z',
        lslMm: 11.9,
        uslMm: 12.1,
      });
      const tightRes = evaluatePmiLinkedToleranceStack(tightInput);
      expect(tightRes.passedSpec).toBe(true);
      expect(tightRes.analysis.capability?.withinSpecWorstCase).toBe(true);

      const widePayload = {
        ...scene.stepPmiPayload,
        frames: scene.stepPmiPayload.frames.map((f) => ({ ...f, toleranceMm: 0.5 })),
      };
      const wideScene = buildPmi3DAnnotationSceneFromFaces(widePayload, faces, bbox);
      const wideRes = evaluatePmiLinkedToleranceStack(
        buildDefaultMbdStackBindingsFromScene(wideScene, {
          gapAxis: 'Z',
          lslMm: 11.9,
          uslMm: 12.1,
        }),
      );
      expect(wideRes.passedSpec).toBe(false);
      expect(wideRes.analysis.capability?.withinSpecWorstCase).toBe(false);
    } finally {
      kernel.releaseShape(fixture);
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });

  it('EQ-LEATH-012 & EQ-LEATH-013: verifies Multi-Ply Specialty Leather Construction Studio, Trap L1-L4 safety interlocks, 20T/40T clicker tonnage & 1:1 SVG/DXF K-08 determinism', () => {
    // 1. Bombe crown closed-form transverse expansion <= 1e-9 mm
    const bombe = buildBombeCrownPlyPatterns({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      stitchPitchMm: 3.85,
      bombe: { profile: 'trapezoidal', crownHeightMm: 2.0, coreWidthMm: 12, shoulderRunMm: 3.0, trimAllowancePerSideMm: 1.5 },
    });
    const expectedDeltaW = 2 * (Math.sqrt(4 + 9) - 3);
    expect(bombe.patterns).toHaveLength(3);
    expect(Math.abs((bombe.bombeProfile?.maxDeltaWidthMm ?? 0) - expectedDeltaW)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(bombe.plyMetrics[0]!.rawWidthMm - (20 + expectedDeltaW + 3.0))).toBeLessThanOrEqual(1e-9);
    expect(bombe.allMatingSeamsMatched).toBe(true);

    // 2. Curved-mandrel differential L_face - L_liner === theta * T <= 1e-9 mm + buckle dry-hinge crease
    const curved = buildCurvedMandrelPlyPatterns({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 115,
      finishedWidthMm: 20,
      stitchPitchMm: 3.85,
      curvedMandrel: { innerMandrelRadiusMm: 30, bendAngleDeg: 180 },
    });
    const expectedDiff = Math.PI * curved.neutralAxis.totalThicknessMm;
    expect(Math.abs(curved.plyMetrics[0]!.rawLengthMm - curved.plyMetrics[1]!.rawLengthMm - expectedDiff)).toBeLessThanOrEqual(1e-9);
    expect(curved.allMatingSeamsMatched).toBe(true);

    const sharpFold = buildCurvedMandrelPlyPatterns({
      mode: 'curved-mandrel-strap',
      primaryLengthMm: 115,
      finishedWidthMm: 20,
      curvedMandrel: { innerMandrelRadiusMm: 8, bendAngleDeg: 180 },
    });
    expect(sharpFold.curvedKinematics?.hasBuckleRisk).toBe(true);
    expect((sharpFold.patterns[1]?.foldCreases?.length ?? 0)).toBeGreaterThanOrEqual(2);

    // 3. Drop-in bag liner negative ease & N_A === N_B mating-seam parity + Trap L2 waterproof & Faraday interlocks
    const dropIn = buildDropInBagLinerPatterns({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      stitchPitchMm: 3.85,
      dropInLiner: { attachmentMode: 'floating-drop-in', gussetDepthMm: 80, widthEaseMm: 3.0, heightEaseMm: 4.0, topCollarBlendMm: 25 },
      rfidShielding: { enabled: true, shieldMarginMm: 9.0, continuousAcrossSpine: true },
      waterproofMembrane: { enabled: true, materialName: 'Gore-Tex ePTFE', seamTapeAllowanceMm: 20, stitchBelowWaterline: false },
    });
    expect(dropIn.allMatingSeamsMatched).toBe(true);
    expect(dropIn.matingSeamParity?.panelAHoles.length).toBe(dropIn.matingSeamParity?.panelBHoles.length);
    expect(dropIn.blockingIssues).toHaveLength(0);

    // Trap L2 negative controls: Faraday gap < 8 mm & waterproof stitch below waterline
    const badTrapL2 = buildSpecialtyLeatherConstruction({
      mode: 'drop-in-bag-liner',
      primaryLengthMm: 240,
      finishedWidthMm: 180,
      rfidShielding: { enabled: true, shieldMarginMm: 4.0, continuousAcrossSpine: false },
      waterproofMembrane: { enabled: true, materialName: 'ePTFE', seamTapeAllowanceMm: 12, stitchBelowWaterline: true },
    });
    expect(badTrapL2.blockingIssues.some((i) => i.code === 'DFM-RFID-GAP')).toBe(true);
    expect(badTrapL2.blockingIssues.some((i) => i.code === 'DFM-WATERPROOF-STITCH-LEAK')).toBe(true);

    // 4. Quilted panel & Mystery Braid + Trap L3 Cobra > 22.2 mm + Trap L4 316L wire R_min < 3d
    const quilt = buildQuiltedPanelPatterns({
      mode: 'quilted-panel',
      primaryLengthMm: 200,
      finishedWidthMm: 150,
      quilting: { cellWidthMm: 25, foamThicknessMm: 3.0, foamInsetMm: 4.0 },
    });
    expect(quilt.patterns).toHaveLength(3);
    expect(quilt.plyMetrics[2]!.cutProcessSafeForCo2Laser).toBe(false); // Poron XRD foam banned from CO2 laser

    const braid = buildMysteryBraidPatterns({
      mode: 'mystery-braid-strap',
      primaryLengthMm: 300,
      finishedWidthMm: 30,
      mysteryBraid: { strandCount: 3, solidEndMm: 30, temper: 'veg-tan', reliefHoleDiameterMm: 1.5 },
    });
    expect(Math.abs(braid.plyMetrics[0]!.rawLengthMm - 384)).toBeLessThanOrEqual(1e-9);

    const heavyStack: LeatherLayerStackV2 = {
      id: 'oversize-cobra',
      name: 'Oversize Stack',
      grainOrientation: '0/0',
      attachmentMode: 'full-glue',
      plies: [
        { id: 'f1', label: 'FKM Liner', role: 'face', thicknessMm: 12, elasticModulusMpa: 40, isSplit: false, laserCutSafe: false },
        { id: 'f2', label: 'PVC Core', role: 'core', thicknessMm: 11, elasticModulusMpa: 50, isSplit: false, laserCutSafe: false },
      ],
    };
    const trapL3L4 = buildSpecialtyLeatherConstruction({
      mode: 'bombe-strap',
      primaryLengthMm: 120,
      finishedWidthMm: 20,
      stack: heavyStack,
      metallicLace: { material: '316L-stainless-wire', wireDiameterMm: 1.0, minBendRadiusMm: 2.0 },
    });
    expect(trapL3L4.blockingIssues.some((i) => i.code === 'DFM-L11')).toBe(true);
    expect(trapL3L4.blockingIssues.some((i) => i.code === 'DFM-WIRE-KINK')).toBe(true);
    expect(classifyNonLaserableMaterial('FKM fluoroelastomer')).toBe('toxic-halogen-or-chrome');
    expect(isPlySafeForCo2Laser(heavyStack.plies[0]!)).toBe(false);

    // 5. EQ-LEATH-013: Trap L1 DFM-L04 CO2 laser hard-block, Zero-Fabrication 20T/40T tonnage, unit parity & K-08 3x SVG/DXF
    const blockedCut = buildSpecialtyCutListReport(trapL3L4, { cutProcess: 'co2-laser' });
    expect(blockedCut.co2LaserBlocked).toBe(true);
    expect(blockedCut.safeCuttingFallback).toBe('wire-cut');
    expect(blockedCut.tonnageStatus).toBe('unknown_factor');
    expect(blockedCut.requiredTonnageTons).toBeNull();

    const okCut1 = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', tonnageFactorTonsPerInch: 0.45, displayUnit: 'mm' });
    const okCut2 = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', tonnageFactorTonsPerInch: 0.45, displayUnit: 'mm' });
    const okCut3 = buildSpecialtyCutListReport(bombe, { cutProcess: 'clicker-die', tonnageFactorTonsPerInch: 0.45, displayUnit: 'mm' });
    expect(okCut1.co2LaserBlocked).toBe(false);
    expect(okCut1.tonnageStatus).toBe('fits-20t');
    expect(Math.abs(okCut1.totalAreaSqFt - okCut1.totalAreaMm2 / MM2_PER_SQ_FT)).toBeLessThanOrEqual(1e-12);
    expect(computePolygonPerimeterMm([[0, 0], [10, 0], [10, 5], [0, 5]])).toBeCloseTo(30, 12);
    expect(computePatternCuttingRuleMm(bombe.patterns[2]!)).toBeCloseTo(2 * (120 + 20), 9);
    expect(evaluateMultiPlyClickerTonnage(2540, 0.45).tonnageStatus).toBe('exceeds-40t');
    expect(Math.abs(convertSpecialtyLengthToMm(convertSpecialtyLengthFromMm(123.456, 'in'), 'in') - 123.456)).toBeLessThanOrEqual(1e-12);
    expect(sha256Hex(okCut1.cutListMarkdown)).toBe(sha256Hex(okCut2.cutListMarkdown));
    expect(sha256Hex(okCut2.cutListMarkdown)).toBe(sha256Hex(okCut3.cutListMarkdown));
    expect(buildDefaultSpecialtyStack('bombe-strap').plies).toHaveLength(3);

    // 1:1 SVG & Zero-Kerf Clicker-Die DXF <= 1e-4 mm & K-08 3x deterministic
    const doc = leatherPatternToExport2DDocument([bombe.patterns[2]!], {
      name: 'Audit Bombe Liner',
    });
    const svg1 = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
    const svg2 = exportToSvg(doc, { marginMm: 5, palette: 'lightburn-default' });
    expect(sha256Hex(svg1.content)).toBe(sha256Hex(svg2.content));
    const die1 = exportClickerDie(doc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    const die2 = exportClickerDie(doc, { dxfVersion: 'AC1015', tonnageFactorTonsPerInch: 0.45 });
    expect(die1.ok).toBe(true);
    expect(die1.dxf).not.toBeNull();
    expect(die1.report.kerfEnforcedMm).toBe(0);
    expect(sha256Hex(die1.dxf!.content)).toBe(sha256Hex(die2.dxf!.content));
    expect(Math.abs(die1.report.totalRuleLengthMm - 280)).toBeLessThanOrEqual(1e-4);
  });

  it('EQ-CAM-012 & EQ-CAM-013: verifies SE(3) det(R)=+1 flip-op datum transfer, 5 fixtures & 3 shop envelopes, 3-pt bore circumcenter, Haas 7/7 + M03 tamper, PathPilot +/-R_tip, Bridgeport OR-04 0 G/M tokens & K-08 3x determinism', () => {
    // 1. EQ-CAM-012: SE(3) proper rotation det(R)===+1, inverse round-trip <= 1e-12 mm, mirror reflection rejection
    const stock = { min: [0, 0, 0] as [number, number, number], max: [100, 60, 25] as [number, number, number] };
    expect(KURT_D688_VISE_DEFAULTS_MM.jawWidthMm).toBe(152.4);
    expect(WORKHOLDING_MACHINE_ENVELOPES['bridgeport-series-1'].xTravelMm).toBe(762);
    expect(WORKHOLDING_MACHINE_ENVELOPES['haas-mini-mill'].xTravelMm).toBe(406);
    expect(WORKHOLDING_MACHINE_ENVELOPES['tormach-1100mx'].xTravelMm).toBe(457);

    const rx = buildProperRotationX(180);
    const ry = buildProperRotationY(180);
    expect(rx[0]).toBe(1);
    expect(ry[4]).toBe(1);

    const tfFlipX = computeFlipOpSe3Transform(stock, 'flip-x-180-g55', 180, 1.0, 1.0);
    validateSe3Transform(tfFlipX);
    expect(Math.abs(tfFlipX.determinant - 1)).toBeLessThanOrEqual(1e-12);
    expect(tfFlipX.maxOrthonormalityError).toBeLessThanOrEqual(1e-12);
    const ptOp10: [number, number, number] = [22, 18, 25];
    const ptOp20 = applySe3Point(tfFlipX, ptOp10);
    const ptBack = applySe3Point(invertSe3Transform(tfFlipX), ptOp20);
    for (let i = 0; i < 3; i += 1) {
      expect(Math.abs(ptBack[i]! - ptOp10[i]!)).toBeLessThanOrEqual(1e-12);
    }
    expect(Math.abs(ptOp20[0] - ptOp10[0])).toBeLessThanOrEqual(1e-12);

    // Improper mirror reflection (det = -1) MUST throw INVALID_WCS_FRAME
    expect(() =>
      validateSe3Transform({
        rotation3x3: [-1, 0, 0, 0, 1, 0, 0, 0, 1],
        translationMm: [0, 0, 0],
        determinant: -1,
        maxOrthonormalityError: 0,
      }),
    ).toThrow(/det\(R\)/i);

    // 2. Fixture keep-outs, Z_clear collision detection & 3 shop envelopes
    const planOk = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'soft-jaws',
      machineId: 'haas-mini-mill',
      flipMode: 'flip-x-180-g55',
      stockBoundsMm: stock,
      jawStepOrParallelHeightMm: 6.35,
    });
    expect(planOk.passed).toBe(true);
    expect(planOk.fitsMachineEnvelope).toBe(true);
    expect(planOk.setups).toHaveLength(2);
    expect(planOk.setups.map((s) => s.wcsOffset)).toEqual(['G54', 'G55']);
    expect(planOk.collisions).toHaveLength(0);

    const keepOuts = buildFixtureKeepOutBoxes('kurt-d688-vise', stock, {
      jawWidthMm: 152.4,
      jawHeightMm: 44.45,
      jawStepOrParallelHeightMm: 25.4,
    });
    const clashFindings = checkToolEnvelopeAgainstKeepOuts(stock, keepOuts, {
      toolDiameterMm: 10,
      holderDiameterMm: 44,
      toolStickoutMm: 35,
      minPlannedCutZMm: 5,
      clearanceZMm: 10,
    });
    expect(clashFindings.some((f) => f.code === 'Z_CLEAR_BELOW_CLAMP')).toBe(true);
    expect(clashFindings.some((f) => f.code === 'WORKHOLDING_COLLISION')).toBe(true);

    const wideStock = { min: [0, 0, 0] as [number, number, number], max: [500, 100, 30] as [number, number, number] };
    const haasFail = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps',
      machineId: 'haas-mini-mill',
      flipMode: 'single-setup-g54',
      stockBoundsMm: wideStock,
    });
    const bpPass = buildMultiSetupWorkholdingPlan({
      fixtureKind: 'step-clamps',
      machineId: 'bridgeport-series-1',
      flipMode: 'single-setup-g54',
      stockBoundsMm: wideStock,
    });
    expect(haasFail.fitsMachineEnvelope).toBe(false);
    expect(bpPass.fitsMachineEnvelope).toBe(true);

    // 3. EQ-CAM-013: WCS bijection, signed +/-R_tip, analytic 3-point bore circumcenter <= 1e-9 mm
    expect(wcsOffsetToRegisterIndex('G54')).toBe(1);
    expect(wcsOffsetToRegisterIndex('G59')).toBe(6);
    expect(Math.abs(computeStylusCompensatedCoordMm(10, 1, 6.0) - 7.0)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(computeStylusCompensatedCoordMm(10, -1, 6.0) - 13.0)).toBeLessThanOrEqual(1e-12);

    const cx = 35.25;
    const cy = -18.5;
    const dBore = 24.0;
    const dTip = 6.0;
    const rCenter = 0.5 * (dBore - dTip);
    const pts = [15, 130, 255].map((a): [number, number] => [
      cx + rCenter * Math.cos((a * Math.PI) / 180),
      cy + rCenter * Math.sin((a * Math.PI) / 180),
    ]);
    const boreSol = solveThreePointCircleCenter(pts[0]!, pts[1]!, pts[2]!, dTip, 'internal');
    expect(Math.abs(boreSol.centerMm[0] - cx)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boreSol.centerMm[1] - cy)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(boreSol.compensatedDiameterMm - dBore)).toBeLessThanOrEqual(1e-9);
    expect(() => solveThreePointCircleCenter([0, 0], [5, 0], [10, 0], 6, 'internal')).toThrow(/collinear/i);

    // 4. Haas Renishaw 7/7 PASS + M03 tamper rejection, PathPilot G38.2+G10 L20, Bridgeport OR-04 0 G/M tokens, K-08 3x
    const haasReq = {
      dialect: 'haas-renishaw' as const,
      cycle: 'bore-boss-center' as const,
      wcsOffset: 'G55' as const,
      stylusOrEdgeFinderDiameterMm: 6.0,
      targetOriginMm: [50, 30, 25] as [number, number, number],
      featureSizeMm: 24.0,
      probeDepthZMm: -5.0,
      clearanceZMm: 40.0,
    };
    const haas1 = emitHaasRenishawProbeRoutine(haasReq);
    const haas2 = generateWorkholdingProbeRoutine(haasReq);
    const haas3 = emitHaasRenishawProbeRoutine(haasReq);
    expect(haas1.backPlot.passed).toBe(true);
    expect(Object.values(haas1.backPlot.safety).every(Boolean)).toBe(true);
    expect(sha256Hex(haas1.code)).toBe(sha256Hex(haas2.code));
    expect(sha256Hex(haas2.code)).toBe(sha256Hex(haas3.code));
    const tamperedHaas = verifyProbeRoutineBackPlot(haas1.code.replace('M05', 'M03 S1000'), haasReq);
    expect(tamperedHaas.passed).toBe(false);
    expect(tamperedHaas.safety.hasSpindleStoppedForProbe).toBe(false);

    const lcOut = emitLinuxCncG38ProbeRoutine({
      dialect: 'linuxcnc-g38',
      cycle: 'corner-xy-pickup',
      wcsOffset: 'G55',
      stylusOrEdgeFinderDiameterMm: 6.0,
      targetOriginMm: [0, 0, 25],
      featureSizeMm: 40.0,
      probeDepthZMm: -5.0,
      clearanceZMm: 40.0,
    });
    expect(lcOut.backPlot.passed).toBe(true);
    expect(lcOut.code).toContain('G38.2');
    expect(lcOut.code).toContain('G10 L20 P2 X-3.0000');

    const bpOut = emitBridgeportEdgeFinderDroSheet({
      dialect: 'bridgeport-edge-finder-dro',
      cycle: 'corner-xy-pickup',
      wcsOffset: 'G54',
      stylusOrEdgeFinderDiameterMm: 5.08,
      targetOriginMm: [0, 0, 25],
      featureSizeMm: 60.0,
      probeDepthZMm: -5.0,
      clearanceZMm: 40.0,
      workholdingPlan: planOk,
    });
    expect(bpOut.backPlot.passed).toBe(true);
    expect(bpOut.backPlot.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(bpOut.code)).toEqual([]);
    expect(bpOut.code).toContain('2.5400 mm');
    expect(bpOut.code).toContain('0.10000 in');
  });

  it('EQ-HORO-010 & EQ-HORO-011: verifies mainspring barrel 1/3 rule & 50% occupancy, Trap H1-H6, Bessel J_1 219.5406 deg null, acoustic lift inflation, ISO 3159 Cat 1/Cat 2 & K-08 3x determinism', () => {
    // 1. EQ-HORO-010 + Trap H1 & Trap H6: SI torque/energy parity & alloy provenance
    expect(MJ_PER_NMM).toBe(1.0);
    expect(NMM_PER_GFMM).toBeCloseTo(STANDARD_GRAVITY_M_PER_S2 * 1e-3, 15);
    for (const alloy of Object.values(MAINSPRING_ALLOY_CATALOG)) {
      expect(alloy.sourceTag).toBe('reference-default');
      expect(alloy.citationNote).toContain('TODO-OWNER');
    }

    const hg3Train = computeGoingTrainPowerSummary(CALIBER_CHRONOMETRY_PRESETS['hg3-18k'].barrel.goingTrain);
    expect(hg3Train.barrelToCenterRatio).toBeCloseTo(80 / 12, 12);
    expect(hg3Train.goingTrainEfficiency).toBeCloseTo(0.92 ** 4, 12);

    const hg3Barrel = analyzeMainspringBarrel(CALIBER_CHRONOMETRY_PRESETS['hg3-18k'].barrel);
    expect(hg3Barrel.passed).toBe(true);
    expect(hg3Barrel.arborToBarrelRatio).toBeCloseTo(1 / 3, 12);
    expect(hg3Barrel.minNeutralAxisRadiusMm).toBeCloseTo(5.0 / 2 + 0.155 / 2, 12);
    expect(hg3Barrel.effectivePowerReserveHours).toBeGreaterThanOrEqual(46.0);

    // 50% occupancy optimality proof vs 40% and 60%
    const b40 = analyzeMainspringBarrel({ ...CALIBER_CHRONOMETRY_PRESETS['hg3-18k'].barrel, annularOccupancyFraction: 0.4 });
    const b60 = analyzeMainspringBarrel({ ...CALIBER_CHRONOMETRY_PRESETS['hg3-18k'].barrel, annularOccupancyFraction: 0.6 });
    expect(hg3Barrel.usableTurns).toBeGreaterThan(b40.usableTurns);
    expect(hg3Barrel.usableTurns).toBeGreaterThan(b60.usableTurns);

    // Trap H1 Carbon Steel thick-blade small-arbor yield refusal (SF < 1.0)
    const yieldFail = analyzeMainspringBarrel({
      barrelInternalDiameterMm: 14.5,
      barrelInternalHeightMm: 2.2,
      arborDiameterMm: 3.2,
      bladeThicknessMm: 0.16,
      bladeHeightMm: 2.0,
      alloyId: 'carbon-c1095',
      bridleKind: 'fixed-bridle',
      goingTrain: { barrelToCenterRatio: 80 / 12, escapementPowerDemandUw: 1.5 },
    });
    expect(yieldFail.fatigueSafetyFactor).toBeLessThan(1.0);
    expect(yieldFail.passed).toBe(false);

    // 2. EQ-HORO-011 + Trap H2: SI inertia/stiffness scaling & axis-swap guard
    expect(balanceInertiaGmm2ToKgM2(2.5378957)).toBeCloseTo(2.5378957e-9, 18);
    expect(hairspringStiffnessNmmToNm(1.25e-3)).toBeCloseTo(1.25e-6, 18);
    const wristOsc = analyzeBalanceHairspringOscillator(CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].balance);
    expect(wristOsc.beatRateVph).toBeCloseTo(28_800, 2);
    expect(wristOsc.frequencyHz).toBeCloseTo(4.0, 4);
    expect(() =>
      analyzeBalanceHairspringOscillator({
        ...CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].balance,
        bladeHeightBMm: 0.03,
        radialThicknessHMm: 0.14,
      }),
    ).toThrow(/Trap H2/);

    // 3. Trap H3: Exact Bessel J_1 poise null at 219.540580 deg & sign reversal (+180 deg, -270/300 deg)
    expect(Math.abs(besselJ1(BESSEL_J1_FIRST_ZERO_RAD))).toBeLessThanOrEqual(1e-14);
    expect(POISE_NULL_AMPLITUDE_DEG).toBeCloseTo(219.54058, 4);
    const poiseCurve = evaluatePoiseErrorCurve(
      { ...CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].balance, poiseErrorUm: 1.0 },
      [180, POISE_NULL_AMPLITUDE_DEG, 270, 300],
    );
    expect(poiseCurve[0]!.verticalRateDeltaSPerDay).toBeGreaterThan(0);
    expect(Math.abs(poiseCurve[1]!.verticalRateDeltaSPerDay)).toBeLessThanOrEqual(1e-9);
    expect(poiseCurve[2]!.verticalRateDeltaSPerDay).toBeLessThan(0);
    expect(poiseCurve[3]!.verticalRateDeltaSPerDay).toBeLessThan(0);

    // 4. Trap H4: Acoustic lift-angle inflation (49 -> 52 deg at 270 deg => 286.531 deg) & escapement composition
    const liftInfl = computeTimegrapherIndicatedAmplitudeDeg(49, 52, 270, 4.0);
    expect(liftInfl.indicatedAmplitudeDeg).toBeCloseTo(286.5306, 2);
    expect(liftInfl.amplitudeErrorDeg).toBeCloseTo(16.5306, 2);
    const esc = evaluateEscapementAndTimegrapher(
      wristOsc,
      analyzeMainspringBarrel(CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].barrel),
      CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].timegrapher,
    );
    expect(esc.swissLever.hasPositiveDrawOnBothStones).toBe(true);
    expect(esc.balanceLiftAngleDeg).toBe(52);
    expect(esc.palletForkLiftAngleDeg).toBeCloseTo(10.5, 1);

    // 5. Trap H5 & Trap H6: ISO 3159 Cat 1 & Cat 2 7-criteria screening + K-08 3x determinism
    expect(resolveIso3159Category({ movementDiameterMm: 25.6 })).toBe('category-1');
    expect(resolveIso3159Category({ movementDiameterMm: 18.0 })).toBe('category-2');
    expect(ISO_3159_THRESHOLDS['category-1'].meanDailyRateMinSPerDay).toBe(-4.0);
    expect(ISO_3159_THRESHOLDS['category-2'].meanDailyRateMaxSPerDay).toBe(8.0);
    for (const hs of Object.values(HAIRSPRING_ALLOY_CATALOG)) {
      expect(hs.sourceTag).toBe('reference-default');
    }
    const cat2Border = evaluateIso3159CriteriaFromMetrics({
      category: 'category-2',
      meanDailyRateSPerDay: 7.5,
      meanDailyVariationSPerDay: 3.0,
      greatestDailyVariationSPerDay: 6.5,
      verticalMinusHorizontalSPerDay: 9.0,
      maxPositionalSpreadSPerDay: 14.0,
      thermalCoeffSPerDayPerC: 0.65,
      resumptionOfRateSPerDay: -5.5,
    });
    expect(cat2Border.allCriteriaPassed).toBe(true);
    const cat1Same = evaluateIso3159CriteriaFromMetrics({
      category: 'category-1',
      meanDailyRateSPerDay: 7.5,
      meanDailyVariationSPerDay: 3.0,
      greatestDailyVariationSPerDay: 6.5,
      verticalMinusHorizontalSPerDay: 9.0,
      maxPositionalSpreadSPerDay: 14.0,
      thermalCoeffSPerDayPerC: 0.65,
      resumptionOfRateSPerDay: -5.5,
    });
    expect(cat1Same.allCriteriaPassed).toBe(false);

    const coscDirect = evaluateIso3159CoscAudit(
      wristOsc,
      esc,
      CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].balance,
      CALIBER_CHRONOMETRY_PRESETS['wrist-28k8'].coscOptions,
    );
    expect(coscDirect.allCriteriaPassed).toBe(true);
    expect(coscDirect.sourceTag).toBe('reference-default');

    // K-08 3x byte-identical workbench execution
    const r1 = evaluateHorologyChronometryWorkbench(CALIBER_CHRONOMETRY_PRESETS['hg3-18k']);
    const r2 = evaluateHorologyChronometryWorkbench(CALIBER_CHRONOMETRY_PRESETS['hg3-18k']);
    const r3 = evaluateHorologyChronometryWorkbench(CALIBER_CHRONOMETRY_PRESETS['hg3-18k']);
    expect(r1.allPassed).toBe(true);
    expect(r1.barrel.effectivePowerReserveHours).toBeGreaterThanOrEqual(46.0);
    expect(sha256Hex(r1.timingSheetMarkdown)).toBe(sha256Hex(r2.timingSheetMarkdown));
    expect(sha256Hex(r2.timingSheetMarkdown)).toBe(sha256Hex(r3.timingSheetMarkdown));
    expect(sha256Hex(r1.reportJson)).toBe(sha256Hex(r2.reportJson));
    expect(sha256Hex(r2.reportJson)).toBe(sha256Hex(r3.reportJson));
  });

  it('verifies Wave 26 Option A Leathercraft Production Studio (EQ-LEATH-014 & EQ-LEATH-015: Trap L5-L10, 41.001264 mm stitch diff, 62.812919 mm kerf spiral disc, 4.60x Double Bend interlock, Zero-Fabrication BOM & K-08 3x)', () => {
    // 1. Trap L5 + Hamilton Reconciliation #1: US 36 / 10 deg contoured frustum & piecewise phi > pi AABB guard
    const belt = buildContouredBeltPattern({
      sizeSystem: 'US',
      nominalSize: 36,
      widthMm: 38.1,
      torsoTaperAngleDeg: 10,
    });
    expect(belt.centerlineArcRadiusMm).toBeCloseTo(838.081239, 5);
    expect(belt.camberRiseMm).toBeCloseTo(175.584653, 5);
    expect(belt.chordSpanMm).toBeCloseTo(1049.938208, 5);
    expect(belt.aabbHeightMm).toBeCloseTo(209.693528, 5);
    expect(belt.stitchArcDifferentialMm).toBeCloseTo(41.001264, 5);
    expect(belt.requiresLaserPassThroughTiling).toBe(true);

    const steepBelt = buildContouredBeltPattern({
      sizeSystem: 'US',
      nominalSize: 26,
      widthMm: 38.1,
      torsoTaperAngleDeg: 25,
    });
    expect(steepBelt.sweepAngleRad).toBeGreaterThan(Math.PI);
    expect(steepBelt.chordSpanMm).toBeCloseTo(2 * steepBelt.outerEdgeRadiusMm, 5);
    expect(steepBelt.aabbHeightMm).toBeCloseTo(
      steepBelt.outerEdgeRadiusMm * (1 - Math.cos(steepBelt.sweepAngleRad * 0.5)),
      5,
    );

    // 2. Trap L6: Fastener compression stackup PASS/FAIL flips across reference-default catalog
    expect(STANDARD_CHICAGO_POST_LENGTHS_MM).toContain(4.7625);
    expect(STANDARD_RIVET_POST_LENGTHS_MM).toContain(7.9375);
    for (const spec of Object.values(LEATHER_FASTENER_CATALOG)) {
      expect(spec.sourceTag).toBe('reference-default');
    }
    const chicagoPass = evaluateHardwareFastenerStackup({
      fastenerKind: 'chicago-screw',
      layerThicknessesMm: [3.2, 3.2],
      candidatePostLengthMm: 4.7625,
      strapWidthMm: 38.1,
      endDistanceMm: 12.0,
    });
    expect(chicagoPass.passed).toBe(true);
    expect(chicagoPass.postFitStatus).toBe('ok');
    expect(chicagoPass.compressedStackMm).toBeCloseTo(5.76, 6);

    const chicagoBottomed = evaluateHardwareFastenerStackup({
      fastenerKind: 'chicago-screw',
      layerThicknessesMm: [3.2, 3.2],
      candidatePostLengthMm: 6.35,
      strapWidthMm: 38.1,
      endDistanceMm: 12.0,
    });
    expect(chicagoBottomed.passed).toBe(false);
    expect(chicagoBottomed.postFitStatus).toBe('bottomed-out');

    // 3. Trap L7: 2-yard working-strand splice rule & kerf-compensated Archimedean spiral lace disc
    const lacingZeroKerf = buildLacingAndSpiralDiscPatterns({
      panelWidthMm: 220,
      panelHeightMm: 140,
      cornerRadiusMm: 10,
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 3.6,
      kerfMm: 0.0,
      laceWidthOverrideMm: 3.175,
      netLaceLengthOverrideMm: 3200,
    });
    const lacingLaserKerf = buildLacingAndSpiralDiscPatterns({
      panelWidthMm: 220,
      panelHeightMm: 140,
      cornerRadiusMm: 10,
      patternKind: 'lace-mexican-round-1color',
      stackThicknessMm: 3.6,
      kerfMm: 0.14,
      laceWidthOverrideMm: 3.175,
      netLaceLengthOverrideMm: 3200,
    });
    expect(lacingLaserKerf.workingStrandCount).toBe(2);
    expect(lacingLaserKerf.spliceCount).toBe(1);
    expect(lacingLaserKerf.grossLaceLengthMm).toBeCloseTo(3360.0, 6);
    expect(lacingZeroKerf.spiralDisc.outerRadiusMm).toBeCloseTo(61.609495, 5);
    expect(lacingLaserKerf.spiralDisc.outerRadiusMm).toBeCloseTo(62.812919, 5);
    expect(
      Math.abs(lacingLaserKerf.verifiedSpiralCutLengthMm - lacingLaserKerf.grossLaceLengthMm) /
        lacingLaserKerf.grossLaceLengthMm,
    ).toBeLessThanOrEqual(0.005);

    // 4. Trap L8 & Trap L9: Exact MM2_PER_SQ_FT, Full-Side 220 mm belly exclusion & 4.60x Double Bend interlock
    expect(sqFtToMm2(mm2ToSqFt(MM2_PER_SQ_FT))).toBeCloseTo(MM2_PER_SQ_FT, 10);
    for (const region of Object.values(HIDE_CUT_REGION_CATALOG)) {
      expect(region.sourceTag).toBe('reference-default');
    }
    const doubleBend = getHideCutRegion('double-bend');
    const fullSide = getHideCutRegion('full-side');
    expect(mm2ToSqFt(doubleBend.nominalLengthMm * doubleBend.nominalWidthMm)).toBeCloseTo(18.164099, 5);
    expect(mm2ToSqFt(fullSide.nominalLengthMm * fullSide.nominalWidthMm)).toBeCloseTo(24.864633, 5);

    const run36 = buildGradedBeltSizeRun({
      sizeSystem: 'US',
      minSize: 36,
      maxSize: 36,
      geometryKind: 'contoured',
      widthMm: 38.1,
      torsoTaperAngleDeg: 10,
    });
    const yieldDb = planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: run36 });
    expect(yieldDb.naiveAabbStripsPerHide).toBe(5);
    expect(yieldDb.stripsPerHideCapacity).toBe(23);
    expect(yieldDb.interlockCapacityGainRatio).toBeCloseTo(4.6, 5);

    const straightRun = buildGradedBeltSizeRun({
      sizeSystem: 'US',
      minSize: 36,
      maxSize: 36,
      geometryKind: 'straight',
      widthMm: 38.1,
    });
    const yieldFullSide = planHideStripYield({ hideCutRegionId: 'full-side', gradedRun: straightRun });
    expect(yieldFullSide.usableWidthMm).toBe(820);
    expect(yieldFullSide.stripsPerHideCapacity).toBe(19);

    // 5. Trap L10 & K-08 3x determinism: Zero-Fabrication BOM (unpriced_todo_owner & unknown_factor)
    const wb = buildLeatherProductionWorkbench({
      mode: 'graded-size-run',
      gradedRun: {
        sizeSystem: 'US',
        minSize: 32,
        maxSize: 40,
        geometryKind: 'contoured',
        widthMm: 38.1,
        torsoTaperAngleDeg: 10,
      },
    });
    const yieldRun = planHideStripYield({ hideCutRegionId: 'double-bend', gradedRun: wb.gradedRun! });
    const bom1 = buildLeatherProductionBom({ workbench: wb, hideYield: yieldRun });
    const bom2 = buildLeatherProductionBom({ workbench: wb, hideYield: yieldRun });
    const bom3 = buildLeatherProductionBom({ workbench: wb, hideYield: yieldRun });
    expect(bom1.costStatus).toBe('unpriced_todo_owner');
    expect(bom1.totalMaterialCostUsd).toBeNull();
    expect(bom1.clickerTonnage.tonnageStatus).toBe('unknown_factor');
    expect(bom1.clickerTonnage.requiredTonnageTons).toBeNull();
    const { productionSheetMarkdown, reportJson, ...bomCore } = bom1;
    expect(renderLeatherProductionMarkdown(bomCore)).toBe(productionSheetMarkdown);
    expect(serializeLeatherProductionJson(bomCore)).toBe(reportJson);
    expect(sha256Hex(bom1.productionSheetMarkdown)).toBe(sha256Hex(bom2.productionSheetMarkdown));
    expect(sha256Hex(bom2.productionSheetMarkdown)).toBe(sha256Hex(bom3.productionSheetMarkdown));
    expect(sha256Hex(bom1.reportJson)).toBe(sha256Hex(bom2.reportJson));
    expect(sha256Hex(bom2.reportJson)).toBe(sha256Hex(bom3.reportJson));
  });

  it('audits EQ-ASSY-006 & EQ-ASSY-007 (Wave 27 Option B Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench: Trap M4-M9 & K-08 3x)', () => {
    // 1. EQ-ASSY-006 Trap M4: Grashof 4-Bar 100/40/90/70 (mu_min=41.752205 deg) & jamming control 100/45/80/70 (29.737902 deg)
    const fbPreset = PLANAR_MECHANISM_PRESETS['grashof-crank-rocker'].fourBar;
    const fbClass = classifyGrashofFourBar(fbPreset);
    expect(fbClass.linkageClass).toBe('crank-rocker');
    expect(fbClass.analyticMinTransmissionDeg).toBeCloseTo(41.752205202, 6);
    const fbPose = solveFourBarPose(fbPreset, Math.PI / 3, 10, 0);
    expect(fbPose.closureResidualMm).toBeLessThanOrEqual(1e-12);
    expect((fbPose.theta3Rad * 180) / Math.PI).toBeCloseTo(23.095256209, 6);
    expect((fbPose.theta4Rad * 180) / Math.PI).toBeCloseTo(87.718322683, 6);
    expect(fbPose.omega3RadPerS).toBeCloseTo(-2.28799653, 6);
    expect(fbPose.omega4RadPerS).toBeCloseTo(3.797809665, 6);
    const fbSweep = sweepFourBarCycle(fbPreset, { omega2RadPerS: 10, stepCount: 72 });
    expect(fbSweep.minTransmissionAngleDeg).toBeCloseTo(41.752205202, 5);
    expect(fbSweep.transmissionStatus).toBe('ok');
    const trapM4 = sweepFourBarCycle({ groundMm: 100, crankMm: 45, couplerMm: 80, rockerMm: 70 });
    expect(trapM4.minTransmissionAngleDeg).toBeCloseTo(29.737902, 5);
    expect(trapM4.transmissionStatus).toBe('warning-below-40deg');

    // 2. EQ-ASSY-006 Trap M5: Offset crank-slider 30/100/20 exact stroke 61.370286 mm & QR 1.090006
    const csPreset = PLANAR_MECHANISM_PRESETS['offset-crank-slider'].crankSlider;
    const csSweep = sweepCrankSliderCycle(csPreset, { omega2RadPerS: 20, stepCount: 72 });
    expect(csSweep.strokeMm).toBeCloseTo(61.370286462, 6);
    expect(csSweep.strokeDeltaOverInlineMm).toBeCloseTo(1.370286462, 6);
    expect(csSweep.quickReturnRatio).toBeCloseTo(1.090005707, 6);
    const csPose = solveCrankSliderPose(csPreset, Math.PI / 4, 20, 0);
    expect(csPose.sliderPositionMm).toBeCloseTo(121.205843852, 6);
    expect(() => solveCrankSliderPose({ crankRadiusMm: 30, rodLengthMm: 100, offsetMm: 70 }, 0)).toThrow();

    // 3. EQ-ASSY-006 Trap M6: Radial disc cam motion laws & convex-nose undercut (-2.004599 mm)
    const lawHalf = evaluateRadialCamMotionLaw('cycloidal', 0.5, 20, (120 * Math.PI) / 180);
    expect(lawHalf.s).toBeCloseTo(10.0, 9);
    expect(lawHalf.dsDTheta).toBeCloseTo(19.098593, 5);
    const camOk = synthesizeRadialDiscCam(PLANAR_MECHANISM_PRESETS['radial-disc-cam'].radialCam);
    expect(camOk.passed).toBe(true);
    expect(camOk.maxAbsPressureAngleDeg).toBeCloseTo(17.846592, 5);
    expect(camOk.minConvexCamRadiusMm).toBeCloseTo(37.774146, 5);
    const camUndercut = synthesizeRadialDiscCam({
      baseRadiusMm: 18,
      rollerRadiusMm: 14,
      offsetMm: 0,
      omegaRadPerS: 10,
      segments: [
        { law: 'cycloidal', spanDeg: 45, liftDeltaMm: 20 },
        { law: 'dwell', spanDeg: 135, liftDeltaMm: 0 },
        { law: 'cycloidal', spanDeg: 45, liftDeltaMm: -20 },
        { law: 'dwell', spanDeg: 135, liftDeltaMm: 0 },
      ],
    });
    expect(camUndercut.hasUndercutOrCusp).toBe(true);
    expect(camUndercut.minConvexCamRadiusMm).toBeCloseTo(-2.004599, 5);
    expect(camUndercut.maxAbsPressureAngleDeg).toBeCloseTo(51.151272, 5);

    // 4. EQ-ASSY-007 Trap M7 & M8: M10x1.5 Cl.10.9 preload, frustum stiffness, dry-vs-moly 125% over-yield & Al stripping
    expect(computeMetricTensileStressAreaMm2(10, 1.5)).toBeCloseTo(57.989597, 5);
    expect(computeFrustumMemberStiffnessNPerMm(207000, 10, 15, 15) * 0.5).toBeCloseTo(1935997.227, 2);
    for (const c of [
      ...Object.values(BOLT_PROPERTY_CLASS_CATALOG),
      ...Object.values(BOLT_LUBRICATION_CATALOG),
      ...Object.values(CLAMPED_MEMBER_MATERIAL_CATALOG),
      ...PARALLEL_KEY_CATALOG,
      ...Object.values(SHAFT_MATERIAL_CATALOG),
    ]) {
      expect(c.sourceTag).toBe('reference-default');
    }
    const bjDry = evaluateBoltedJoint({
      nominalDiameterMm: 10,
      pitchMm: 1.5,
      propertyClass: '10.9',
      gripLengthMm: 30,
      memberMaterial: 'steel-1018',
      lubrication: 'dry-black-oxide',
      externalTensileLoadN: 20000,
      tappedHostMaterial: 'aluminum-6061-t6',
      threadEngagementLengthMm: 10,
    });
    expect(bjDry.jointStiffnessFactorC).toBeCloseTo(0.192106556, 6);
    expect(bjDry.separationSafetyFactorN0).toBeCloseTo(2.234114, 5);
    expect(bjDry.minThreadEngagementMm).toBeCloseTo(14.301159, 5);
    expect(bjDry.threadStrippingSafetyFactor).toBeCloseTo(0.699244, 5);
    expect(bjDry.threadStripStatus).toBe('stripping-risk');
    const bjMolyTrap = evaluateBoltedJoint({
      nominalDiameterMm: 10,
      pitchMm: 1.5,
      propertyClass: '10.9',
      gripLengthMm: 30,
      memberMaterial: 'steel-1018',
      lubrication: 'moly-anti-seize',
      appliedTorqueNm: bjDry.drySpecTorqueNm,
      externalTensileLoadN: 20000,
    });
    expect(bjMolyTrap.proofUtilizationPct).toBeCloseTo(125.0, 4);
    expect(bjMolyTrap.preloadStatus).toBe('over-yield-trap');
    expect(bjMolyTrap.soderbergFatigueFactor).toBeGreaterThanOrEqual(0);

    // 5. EQ-ASSY-007 Trap M9 & K-08 3x: 25 mm 1045 CD shaft wind-up 2.260845 deg/m & Al hub crushing 2.3736x
    expect(selectParallelKeyForShaft(25).widthBMm).toBe(8);
    const sk = evaluateShaftKeyway({
      outerDiameterMm: 25,
      unsupportedLengthMm: 500,
      torqueNm: 120,
      bendingMomentNm: 60,
      shaftMaterial: 'steel-1045-cd',
      hubMaterial: 'aluminum-6061-t6',
      keyEffectiveLengthMm: 32,
      hasKeyway: true,
      stiffnessTier: 'general-1.00-deg-m',
    });
    expect(sk.twistDegPerMeter).toBeCloseTo(2.260845, 5);
    expect(sk.stiffnessStatus).toBe('exceeds-stiffness-limit');
    expect(sk.keywayWeakeningFactorKw).toBeCloseTo(0.76, 6);
    expect(sk.keyShearSafetyFactor).toBeCloseTo(5.696523, 5);
    expect(sk.keyCrushingSafetyFactor).toBeCloseTo(2.4, 5);
    expect(sk.keyShearSafetyFactor / sk.keyCrushingSafetyFactor).toBeCloseTo(2.373551, 5);
    expect(sk.governingKeyMode).toBe('crushing');

    const r1 = buildMachineryMechanismsBenchReport({ title: 'Audit Bench', mode: 'bolted-joint-shaft', boltedJoint: bjDry, shaftKeyway: sk });
    const r2 = buildMachineryMechanismsBenchReport({ title: 'Audit Bench', mode: 'bolted-joint-shaft', boltedJoint: bjDry, shaftKeyway: sk });
    const r3 = buildMachineryMechanismsBenchReport({ title: 'Audit Bench', mode: 'bolted-joint-shaft', boltedJoint: bjDry, shaftKeyway: sk });
    const { calculationSheetMarkdown, reportJson, ...core } = r1;
    expect(renderMachineryBenchMarkdown(core, { title: 'Audit Bench', mode: 'bolted-joint-shaft', boltedJoint: bjDry, shaftKeyway: sk })).toBe(calculationSheetMarkdown);
    expect(serializeMachineryBenchJson(core, { title: 'Audit Bench', mode: 'bolted-joint-shaft', boltedJoint: bjDry, shaftKeyway: sk })).toBe(reportJson);
    expect(sha256Hex(r1.calculationSheetMarkdown)).toBe(sha256Hex(r2.calculationSheetMarkdown));
    expect(sha256Hex(r2.calculationSheetMarkdown)).toBe(sha256Hex(r3.calculationSheetMarkdown));
    expect(sha256Hex(r1.reportJson)).toBe(sha256Hex(r2.reportJson));
    expect(sha256Hex(r2.reportJson)).toBe(sha256Hex(r3.reportJson));
  });

  it('audits EQ-HORO-012 & EQ-HORO-013 (Wave 28 Option D Watch-Case O-Ring Sealing & Automatic Rotor / Magic-Lever Bench: Ref 1/2, Trap H7-H12, Hamilton Recs #1-#4, wrist-28k8 Coupling & K-08 3x)', () => {
    // 0. Provenance lock on all Wave 28 catalogs
    for (const c of [
      ...Object.values(ELASTOMER_COMPOUND_CATALOG),
      ...Object.values(WATCH_CASE_ALLOY_CATALOG),
      ...Object.values(ROTOR_ALLOY_CATALOG),
      ...Object.values(ROTOR_BEARING_CATALOG),
    ]) {
      expect(c.sourceTag).toBe('reference-default');
    }

    // 1. EQ-HORO-012 Ref 1 (200 m axial FKM 70A / 316L) & Rec #2a full contact width = 2*b_c
    expect(computeGentYoungsModulusMpa(70)).toBeCloseTo(5.520507, 5);
    expect(computeHydrostaticPressureMpa(200, 'seawater', 1)).toBeCloseTo(2.010363, 5);
    const ref1 = analyzeWatchCaseORingGland(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].sealing);
    expect(ref1.passed).toBe(true);
    expect(ref1.disclaimer).toBe(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
    expect(ref1.effectiveCordDiameterMm).toBeCloseTo(0.78838, 5);
    expect(ref1.effectiveSqueezeFraction * 100).toBeCloseTo(21.357714, 5);
    expect(ref1.coldEffectiveSqueezeFraction * 100).toBeCloseTo(20.982022, 5);
    expect(ref1.hotGlandFillFraction * 100).toBeCloseTo(78.967177, 5);
    expect(ref1.contactBandWidthMm).toBeCloseTo(0.391281, 5);
    expect(ref1.dryContactStressMpa).toBeCloseTo(1.814553, 5);
    expect(ref1.extrusionSafetyFactor).toBeCloseTo(5.195785, 5);
    expect(ref1.analyticalRatingTier).toBe('30-atm-300m-plus');
    expect(ref1.perScrewTorqueNmm).toBeCloseTo(19.107969, 5);
    const sweep = evaluateWatchCaseORingDepthSweep(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].sealing, [0, 100, 200, 300]);
    expect(sweep.maxPassingDepthM).toBe(300);
    expect(sweep.samples[0]?.extrusionSafetyFactor).toBe(Number.POSITIVE_INFINITY);

    // 2. EQ-HORO-012 Ref 2 (200 m radial crown-stem, Rec #2b D_g,mean = D_inst + h_g)
    const ref2 = analyzeWatchCaseORingGland({
      ...CASE_ROTOR_WORKBENCH_PRESETS['tool-300m-crown-stem'].sealing,
      targetDepthM: 200,
    });
    expect(ref2.passed).toBe(true);
    expect(ref2.effectiveSqueezeFraction * 100).toBeCloseTo(14.940661, 5);
    expect(ref2.hotGlandFillFraction * 100).toBeCloseTo(73.787638, 5);
    expect(ref2.extrusionSafetyFactor).toBeCloseTo(4.067738, 5);
    expect(ref2.crownStemDragTorqueNmm).toBeCloseTo(0.224262, 5);

    // 3. Trap H7(a) +12% stretch & Trap H7(b) +25% negative-squeeze open gap + Rec #2c nu=0.50 0/0 guard
    const trapH7a = analyzeWatchCaseORingGland({
      orientation: 'axial-caseback',
      cordDiameterMm: 0.8,
      ringInnerDiameterMm: 28.0,
      installedInnerDiameterMm: 31.36,
      glandDepthMm: 0.68,
      glandWidthMm: 1.05,
      cornerFilletRadiusMm: 0.08,
      elastomerId: 'fkm-70a',
      caseAlloyId: 'steel-316l',
      targetDepthM: 100,
      extrusionGapMm: 0.05,
    });
    expect(trapH7a.squeezeStatus).toBe('under-squeezed');
    expect(trapH7a.stretchCritical).toBe(true);
    expect(trapH7a.effectiveSqueezeFraction * 100).toBeCloseTo(10.095414, 5);
    const trapH7b = analyzeWatchCaseORingGland({
      orientation: 'axial-caseback',
      cordDiameterMm: 0.8,
      ringInnerDiameterMm: 26.0,
      installedInnerDiameterMm: 32.5,
      glandDepthMm: 0.72,
      glandWidthMm: 1.05,
      cornerFilletRadiusMm: 0.08,
      elastomerId: 'fkm-70a',
      caseAlloyId: 'steel-316l',
      measuredPoissonRatio: 0.5,
      targetDepthM: 50,
      extrusionGapMm: 0.05,
    });
    expect(trapH7b.squeezeStatus).toBe('no-contact-leak');
    expect(trapH7b.compressionLineLoadNPerMm).toBe(0);
    expect(trapH7b.maxAnalyticalSafeBar).toBe(0);
    expect(trapH7b.analyticalRatingTier).toBe('unrated');
    expect(Number.isNaN(trapH7b.maxAnalyticalSafeBar)).toBe(false);

    // 4. Trap H8(a) hot overfill > 90% & Trap H8(b) cold -30 C contraction
    const trapH8a = analyzeWatchCaseORingGland({
      orientation: 'axial-caseback',
      cordDiameterMm: 0.8,
      ringInnerDiameterMm: 31.0,
      installedInnerDiameterMm: 31.62,
      glandDepthMm: 0.64,
      glandWidthMm: 0.94,
      cornerFilletRadiusMm: 0.1,
      elastomerId: 'nbr-70a',
      caseAlloyId: 'steel-316l',
      measuredFluidSwellFraction: 0.1,
      hotServiceTempC: 63,
      targetDepthM: 100,
      extrusionGapMm: 0.05,
    });
    expect(trapH8a.hotGlandFillFraction * 100).toBeCloseTo(92.024874, 5);
    expect(trapH8a.fillStatus).toBe('severe-overfill-above-90pct');
    const trapH8b = analyzeWatchCaseORingGland({
      ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].sealing,
      caseAlloyId: 'titanium-gr5',
      glandDepthMm: 0.665,
      coldServiceTempC: -30,
    });
    expect(trapH8b.coldEffectiveSqueezeFraction * 100).toBeCloseTo(14.967175, 5);
    expect(trapH8b.coldStatus).toBe('below-elastomer-tmin-and-low-squeeze');

    // 5. Trap H9 (300 m NBR 60A extrusion blowout) & Rec #4 decoupled screening tier ('5-atm-50m')
    const trapH9 = analyzeWatchCaseORingGland(CASE_ROTOR_WORKBENCH_PRESETS['brass-stall-trap-demo'].sealing);
    expect(trapH9.contactSealingMarginMpa).toBeGreaterThan(0);
    expect(trapH9.extrusionSafetyFactor).toBeCloseTo(0.454593, 5);
    expect(trapH9.extrusionStatus).toBe('extrusion-blowout-fail');
    expect(trapH9.passed).toBe(false);
    expect(trapH9.analyticalRatingTier).toBe('5-atm-50m');
    expect(classifyWaterResistanceScreeningTier(9.139, true)).toBe('5-atm-50m');
    expect(classifyWaterResistanceScreeningTier(9.139, false)).toBe('unrated');

    // 6. EQ-HORO-013 Trap H10: live wrist-28k8 slip bridle coupling, NMM_PER_GFMM parity & 5,000 g shock
    expect(NMM_PER_GFMM * GFMM_PER_NMM).toBeCloseTo(1, 12);
    const diveWinding = analyzeAutomaticRotorWinding(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].winding);
    expect(diveWinding.passed).toBe(true);
    expect(diveWinding.targetBarrelTorqueNmm).toBeCloseTo(4.725741922, 6);
    expect(diveWinding.massProperties.totalMassG).toBeCloseTo(2.631736, 5);
    expect(diveWinding.massProperties.staticFirstMomentGmm).toBeCloseTo(16.581356, 5);
    expect(diveWinding.massProperties.centroidEccentricityMm).toBeCloseTo(6.300539, 5);
    expect(diveWinding.massProperties.momentOfInertiaGmm2).toBeCloseTo(277.697176, 5);
    expect(diveWinding.massProperties.maxGravitationalTorqueNmm).toBeCloseTo(
      diveWinding.massProperties.staticFirstMomentGmm * NMM_PER_GFMM,
      12,
    );
    expect(diveWinding.windTorqueSafetyFactor).toBeCloseTo(2.734395, 5);
    expect(diveWinding.stictionDeadZoneAngleDeg).toBeCloseTo(21.49601, 4);
    expect(diveWinding.effectiveTurnsPerDay).toBeCloseTo(531.857589, 4);
    expect(diveWinding.peakRotorAngularAccelRadPerS2).toBeCloseTo(663.766208, 3);
    expect(diveWinding.bearingShockSafetyFactor).toBeCloseTo(1.394888, 5);

    // 7. Trap H11(a)/(b)/(c): brass stall vs tungsten rescue & exact zero M_1 at theta_s=180 deg (Rec #3a)
    const stallBrass = analyzeAutomaticRotorWinding(CASE_ROTOR_WORKBENCH_PRESETS['brass-stall-trap-demo'].winding);
    expect(stallBrass.stalled).toBe(true);
    expect(stallBrass.stictionDeadZoneAngleDeg).toBeNull();
    expect(stallBrass.windTorqueSafetyFactor).toBeCloseTo(0.750805, 5);
    expect(stallBrass.passed).toBe(false);
    const rescueTungsten = analyzeAutomaticRotorWinding(CASE_ROTOR_WORKBENCH_PRESETS['dress-50m-twin-reverser'].winding);
    expect(rescueTungsten.stalled).toBe(false);
    expect(rescueTungsten.windTorqueSafetyFactor).toBeCloseTo(2.172479, 5);
    expect(rescueTungsten.stictionDeadZoneAngleDeg).toBeCloseTo(27.447307, 4);
    const symDisk = computeCompositeRotorMassProperties({
      ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].winding.rotor,
      sectorHalfAngleDeg: 180,
    });
    expect(symDisk.staticFirstMomentGmm).toBe(0);
    expect(symDisk.centroidEccentricityMm).toBe(0);
    expect(symDisk.maxGravitationalTorqueNmm).toBe(0);

    // 8. Trap H12(a) Magic-Lever pawl-skip (Rec #3b 180/pi) & Trap H12(b) unidirectional 90 deg TPD inflation
    const pawlSkipRes = analyzeAutomaticRotorWinding({
      ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].winding,
      magicLever: {
        ...CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever'].winding.magicLever!,
        camEccentricityMm: 0.25,
      },
    });
    expect(pawlSkipRes.pawlSkip).toBe(true);
    expect(pawlSkipRes.passed).toBe(false);
    expect(pawlSkipRes.reversalDeadAngleDeg).toBeCloseTo(72.57079, 4);
    const unidirDesk = analyzeAutomaticRotorWinding(CASE_ROTOR_WORKBENCH_PRESETS['unidirectional-90deg-desk'].winding);
    expect(unidirDesk.effectiveTurnsPerDay).toBeCloseTo(1364.210526, 4);

    // 9. K-08 3x byte-identical LF-only Markdown & JSON determinism across sealing, winding & workbench
    const { calculationSheetMarkdown: sMd, reportJson: sJson, ...sCore } = ref1;
    expect(renderCaseORingGlandMarkdown(sCore)).toBe(sMd);
    expect(serializeCaseORingGlandJson(sCore)).toBe(sJson);
    const { calculationSheetMarkdown: wMd, reportJson: wJson, ...wCore } = diveWinding;
    expect(renderAutomaticRotorMarkdown(wCore)).toBe(wMd);
    expect(serializeAutomaticRotorJson(wCore)).toBe(wJson);
    const wb1 = evaluateCaseRotorWorkbench(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever']);
    const wb2 = evaluateCaseRotorWorkbench(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever']);
    const wb3 = evaluateCaseRotorWorkbench(CASE_ROTOR_WORKBENCH_PRESETS['dive-200m-magic-lever']);
    const { benchSheetMarkdown, reportJson: wbJson, ...wbCore } = wb1;
    expect(renderCaseRotorBenchMarkdown(wbCore)).toBe(benchSheetMarkdown);
    expect(serializeCaseRotorBenchJson(wbCore)).toBe(wbJson);
    expect(sha256Hex(wb1.benchSheetMarkdown)).toBe(sha256Hex(wb2.benchSheetMarkdown));
    expect(sha256Hex(wb2.benchSheetMarkdown)).toBe(sha256Hex(wb3.benchSheetMarkdown));
    expect(sha256Hex(wb1.reportJson)).toBe(sha256Hex(wb2.reportJson));
    expect(sha256Hex(wb2.reportJson)).toBe(sha256Hex(wb3.reportJson));
  });

  it('EQ-LEATH-016 & EQ-LEATH-017: executes live wet-molding tooling compensation, Test 4 wall thinning, turned-bag corner darts, piping inversion & lockstitch/saddle-stitch tension balance (Trap L11-L16, Reconciliations #1-#3, K-08 3x)', () => {
    expect(KN_PER_US_SHORT_TON).toBeCloseTo(8.896443230521, 12);
    expect(REFERENCE_WET_STRETCH_WARN_PCT).toBe(18);
    expect(REFERENCE_WET_STRETCH_CRACK_PCT).toBe(25);
    expect(DEFAULT_WET_COMPRESSION_RATIO).toBe(0.15);
    expect(DEFAULT_WET_SLIDE_CLEARANCE_MM).toBe(0.35);
    expect(DEFAULT_DRY_SHRINKAGE_FRACTION).toBe(0.02);

    // 1. Baseline A (EQ-LEATH-016 PASS, LG-4 Holster Buck + Rec #1 finishedTrim & Zero-Fabrication)
    const baseAInput = {
      buckLengthMm: 120,
      buckWidthMm: 50,
      drawDepthMm: 16,
      topEdgeRadiusMm: 10,
      planCornerRadiusMm: 15,
      draftAngleDeg: 8,
      dryThicknessMm: 2.8,
    } as const;
    const baseA = evaluateWetMoldTooling(baseAInput);
    expect(baseA.passed).toBe(true);
    expect(baseA.sourceTag).toBe('reference-default');
    expect(baseA.cavityFitStatus).toBe('ok');
    expect(baseA.stretchStatus).toBe('ok');
    expect(baseA.measuredWithinOwnerLimit).toBeNull();
    expect(baseA.pressForceStatus).toBe('unmeasured_pressure_todo_owner');
    expect(baseA.requiredForceKn).toBeNull();
    expect(baseA.requiredPressTons).toBeNull();
    expect(baseA.compressedWetThicknessMm).toBeCloseTo(2.38, 6);
    expect(baseA.recommendedCavityGapMm).toBeCloseTo(2.73, 6);
    expect(baseA.baseFootprintLengthMm).toBeCloseTo(122.07768, 5);
    expect(baseA.femaleCavityLengthMm).toBeCloseTo(127.53768, 5);
    expect(baseA.femaleCavityWidthMm).toBeCloseTo(57.53768, 5);
    expect(baseA.sidewallArcLengthMm).toBeCloseTo(25.78335, 5);
    expect(baseA.peakMeridionalStretchPct).toBeCloseTo(17.765138, 5);
    expect(baseA.predictedMinWallThicknessMm).toBeCloseTo(2.139761, 5);
    expect(baseA.wallThinningPct).toBeCloseTo(23.579952, 5);
    expect(baseA.finishedTrimLengthMm).toBeCloseTo(140.07768, 5);
    expect(baseA.finishedTrimWidthMm).toBeCloseTo(70.07768, 5);
    expect(baseA.preMoldBlankLengthMm).toBeCloseTo(234.251734, 5);
    expect(baseA.preMoldBlankWidthMm).toBeCloseTo(162.823162, 5);
    expect(baseA.projectedBaseAreaMm2).toBeCloseTo(6136.701896, 4);
    expect(baseA.requiresFlangeReliefNotches).toBe(true);

    // 2. Trap L11(a) pinch-shear-fail & Trap L11(b) loose-wrinkle-warn
    const l11a = evaluateWetMoldTooling({ ...baseAInput, candidateCavityGapMm: 1.8 });
    expect(l11a.cavityFitStatus).toBe('pinch-shear-fail');
    expect(l11a.passed).toBe(false);
    expect(l11a.femaleCavityLengthMm).toBeCloseTo(125.67768, 5);
    const l11b = evaluateWetMoldTooling({ ...baseAInput, candidateCavityGapMm: 4.5 });
    expect(l11b.cavityFitStatus).toBe('loose-wrinkle-warn');
    expect(l11b.femaleCavityLengthMm).toBeCloseTo(131.07768, 5);

    // 3. Trap L12 deep-draw crack + Test 4 owner override
    const l12 = evaluateWetMoldTooling({
      buckLengthMm: 120,
      buckWidthMm: 50,
      drawDepthMm: 32,
      topEdgeRadiusMm: 3,
      planCornerRadiusMm: 6,
      draftAngleDeg: 2,
      dryThicknessMm: 3.6,
      flangeSlipFraction: 0.4,
    });
    expect(l12.stretchStatus).toBe('grain-crack-fail');
    expect(l12.presserFootCollision).toBe(true);
    expect(l12.passed).toBe(false);
    expect(l12.peakMeridionalStretchPct).toBeCloseTo(68.000305, 5);
    expect(l12.predictedMinWallThicknessMm).toBeCloseTo(1.557433, 5);
    expect(l12.wallThinningPct).toBeCloseTo(56.737977, 5);
    const l12Owner = evaluateWetMoldTooling({ ...baseAInput, measuredWetStretchLimitPct: 15.0 });
    expect(l12Owner.sourceTag).toBe('owner-measured');
    expect(l12Owner.measuredWithinOwnerLimit).toBe(false);
    expect(l12Owner.passed).toBe(false);

    // 4. Trap L13 Cobra Class 4 presser-foot collision + 20T/40T press force
    const l13 = evaluateWetMoldTooling({ ...baseAInput, stitchClearanceMm: 3.0, formingPressureMpa: 0.5 });
    expect(l13.minStitchClearanceMm).toBeCloseTo(4.8, 6);
    expect(l13.presserFootCollision).toBe(true);
    expect(l13.passed).toBe(false);
    expect(l13.finishedTrimLengthMm).toBeCloseTo(136.07768, 5);
    expect(l13.finishedTrimWidthMm).toBeCloseTo(66.07768, 5);
    expect(l13.requiredForceKn).toBeCloseTo(3.068351, 5);
    expect(l13.requiredPressTons).toBeCloseTo(0.344896, 5);
    expect(l13.pressForceStatus).toBe('fits_20t_and_40t');

    // 5. Baseline B + Trap L14(a)/(b) + Trap L15(a)/(b) (EQ-LEATH-017 + Rec #2)
    const baseB = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 25,
      seamAllowanceMm: 8,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      pipingCordDiameterMm: 2.5,
      pipingWrapThicknessMm: 0.8,
      seamSkiveReduction: 0.45,
      temper: 'firm-vegtan',
    });
    expect(baseB.passed).toBe(true);
    expect(baseB.turnStatus).toBe('ok');
    expect(baseB.pipingStripWidthMm).toBeCloseTo(26.367256, 5);
    expect(baseB.cornerExcessArcMm).toBeCloseTo(25.132741, 5);
    expect(baseB.cornerHoopCompressionRatio).toBeCloseTo(0.64, 6);
    expect(baseB.dartCountPerCorner).toBe(7);
    expect(baseB.dartAngularStepDeg).toBeCloseTo(12.857143, 5);
    expect(baseB.turnInversionIndex).toBeCloseTo(0.1958, 6);
    const l14a = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 6,
      seamAllowanceMm: 4.5,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      pipingCordDiameterMm: 3.0,
      pipingWrapThicknessMm: 1.0,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(l14a.pipingPinchFail).toBe(true);
    expect(l14a.passed).toBe(false);
    const l14b = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 5,
      seamAllowanceMm: 6,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(l14b.radiusCollapse).toBe(true);
    expect(l14b.turnStatus).toBe('corner-radius-collapse');
    expect(l14b.passed).toBe(false);
    const l15a = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      seamSkiveReduction: 0,
      temper: 'firm-vegtan',
    });
    expect(l15a.turnStatus).toBe('unturnable-crease-fail');
    expect(l15a.turnInversionIndex).toBeCloseTo(0.533333, 5);
    expect(l15a.requiredSkiveFractionForOk).toBeCloseTo(0.53125, 6);
    const l15b = evaluateGussetCornerDart({
      cornerStitchRadiusMm: 15,
      seamAllowanceMm: 7,
      shellThicknessMm: 2.8,
      linerThicknessMm: 1.2,
      seamSkiveReduction: 0.55,
      temper: 'firm-vegtan',
    });
    expect(l15b.turnStatus).toBe('ok');
    expect(l15b.turnInversionIndex).toBeCloseTo(0.24, 6);
    expect(l15b.passed).toBe(true);

    // 6. Trap L16 Cobra Class 4 #277/#207 Lockstitch vs Hand Saddle-Stitch (Rec #3)
    const cobraPass = evaluateSeamTensionBalance({
      stitchMode: 'machine-lockstitch-301',
      stackThicknessMm: 6.4,
      seamLengthMm: 100,
      pitchMm: 25.4 / 6,
      topThreadDiaMm: 0.59,
      bobbinThreadDiaMm: 0.5,
      topBreakStrengthN: 178,
      bobbinBreakStrengthN: 133,
      needleNm: 200,
      holeLengthMm: 1.4,
      topTensionN: 10.144828,
      bobbinTensionN: 10,
      holeDragCoeff: 0.35,
      leatherShearStrengthMpa: 15,
    });
    expect(cobraPass.passed).toBe(true);
    expect(cobraPass.needleFitStatus).toBe('ok');
    expect(cobraPass.tensionBalanceStatus).toBe('balanced');
    expect(cobraPass.targetCenteringTopTensionN).toBeCloseTo(10.144828, 5);
    expect(cobraPass.knotDepthFraction).toBeCloseTo(0.5, 5);
    expect(cobraPass.threadSeamCapacityN).toBeCloseTo(3976.7, 3);
    expect(cobraPass.leatherNetSeamCapacityN).toBeCloseTo(6425.19685, 3);
    expect(cobraPass.singleCutIntegrityRatio).toBe(0);

    const cobraTopTight = evaluateSeamTensionBalance({
      stitchMode: 'machine-lockstitch-301',
      stackThicknessMm: 6.4,
      seamLengthMm: 100,
      pitchMm: 25.4 / 6,
      topThreadDiaMm: 0.59,
      bobbinThreadDiaMm: 0.5,
      topBreakStrengthN: 178,
      bobbinBreakStrengthN: 133,
      needleNm: 200,
      topTensionN: 18,
      bobbinTensionN: 6,
    });
    expect(cobraTopTight.tensionBalanceStatus).toBe('knots-on-top');
    expect(cobraTopTight.knotDepthFraction).toBeCloseTo(0.252706, 5);
    expect(cobraTopTight.passed).toBe(false);

    const cobraSmallNeedle = evaluateSeamTensionBalance({
      stitchMode: 'machine-lockstitch-301',
      stackThicknessMm: 6.4,
      seamLengthMm: 100,
      pitchMm: 25.4 / 6,
      topThreadDiaMm: 0.59,
      bobbinThreadDiaMm: 0.5,
      topBreakStrengthN: 178,
      bobbinBreakStrengthN: 133,
      needleNm: 140,
      topTensionN: 4,
      bobbinTensionN: 12,
    });
    expect(cobraSmallNeedle.needleFitStatus).toBe('needle-too-small-fray-skip');
    expect(cobraSmallNeedle.tensionBalanceStatus).toBe('knots-on-bottom');
    expect(cobraSmallNeedle.passed).toBe(false);

    const saddle = evaluateSeamTensionBalance({
      stitchMode: 'hand-saddle-stitch',
      stackThicknessMm: 4.0,
      seamLengthMm: 100,
      pitchMm: 3.85,
      topThreadDiaMm: 0.6,
      bobbinThreadDiaMm: 0.6,
      topBreakStrengthN: 145,
      bobbinBreakStrengthN: 145,
      holeLengthMm: 1.2,
    });
    expect(saddle.passed).toBe(true);
    expect(saddle.governingFailureMode).toBe('leather-perforation-governed');
    expect(saddle.threadSeamCapacityN).toBeCloseTo(5800, 4);
    expect(saddle.leatherNetSeamCapacityN).toBeCloseTo(4129.87013, 4);
    expect(saddle.singleCutIntegrityRatio).toBe(1);

    // 7. 3-pattern & 2-pattern 2D CAM + K-08 3x byte-identical LF-only Markdown & JSON determinism
    const set = buildWetMoldPatternSet(baseAInput);
    expect(set.patterns).toHaveLength(3);
    expect(renderWetMoldCalculationMarkdown(baseA)).toBe(set.calculationSheetMarkdown);
    expect(serializeWetMoldReportJson(baseA)).toBe(set.reportJson);
    const darted = buildDartedBagPanelAndPiping({
      cornerStitchRadiusMm: 25,
      seamAllowanceMm: 8,
      shellThicknessMm: 1.6,
      linerThicknessMm: 0.8,
      pipingCordDiameterMm: 2.5,
      pipingWrapThicknessMm: 0.8,
      seamSkiveReduction: 0.45,
      temper: 'firm-vegtan',
    });
    expect(darted.patterns).toHaveLength(2);

    for (const mode of ['wet-mold-tooling', 'turned-gusset-darts', 'seam-tension-balance'] as const) {
      const r1 = buildLeatherFormingWorkbench({ mode });
      const r2 = buildLeatherFormingWorkbench({ mode });
      const r3 = buildLeatherFormingWorkbench({ mode });
      expect(renderLeatherFormingMarkdown(r1)).toBe(r1.calculationSheetMarkdown);
      expect(serializeLeatherFormingJson(r1)).toBe(r1.reportJson);
      expect(r1.calculationSheetMarkdown).not.toContain('\r');
      expect(sha256Hex(r1.calculationSheetMarkdown)).toBe(sha256Hex(r2.calculationSheetMarkdown));
      expect(sha256Hex(r2.calculationSheetMarkdown)).toBe(sha256Hex(r3.calculationSheetMarkdown));
      expect(sha256Hex(r1.reportJson)).toBe(sha256Hex(r2.reportJson));
      expect(sha256Hex(r2.reportJson)).toBe(sha256Hex(r3.reportJson));
    }
  });

  it('executes EQ-CAM-014 & EQ-CAM-015 live across BaseA1/A2/B1/B2, Trap C1-C6, Reconciliations #1-#3 & K-08 3x determinism', () => {
    expect(DEFAULT_MAX_RCTF_FACTOR).toBe(3.5);
    expect(DEFAULT_CHIP_CLEAR_LIFT_MM).toBe(0.25);
    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['al-6061-t6'].kc11Mpa).toBe(450);
    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['brass-c36000'].kc11Mpa).toBe(750);
    expect(HIGHSPEED_MATERIAL_KIENZLE_PRESETS['stainless-304-316l'].kc11Mpa).toBe(1900);
    expect(ENDMILL_SUBSTRATE_PROPERTIES.carbide.elasticModulusMpa).toBe(600000);
    expect(ENDMILL_SUBSTRATE_PROPERTIES.hss.elasticModulusMpa).toBe(210000);
    expect(getFluteCoreStiffnessFactor(4)).toBe(0.82);
    expect(HIGHSPEED_MACHINE_DYNAMICS_PRESETS['bridgeport-series-1'].isManualDroOnly).toBe(true);
    expect(() => computeRadialChipThinningFactor(10, 12)).toThrow(HighSpeedCamError);

    // 1. BaseA1 (Al 6061-T6 PASS) & BaseA2 (316L Stainless PASS)
    const baseA1Input = {
      toolDiameterMm: 10, fluteCount: 4, spindleRpm: 6400, slotWidthMm: 16, slotLengthMm: 60,
      axialDepthMm: 8.0, radialStepoverMm: 1.0, targetChipThicknessMm: 0.04,
      materialId: 'al-6061-t6' as const, machineId: 'haas-mini-mill' as const,
      applyRctf: true, internalCornerRadiusMm: 12.0,
    };
    const baseA1 = evaluateTrochoidalSlotKinematics(baseA1Input);
    expect(baseA1.passed).toBe(true);
    expect(baseA1.engagementAngleDeg).toBeCloseTo(36.869898, 5);
    expect(baseA1.rctfExact).toBeCloseTo(5 / 3, 6);
    expect(baseA1.programmedLinearFeedMmPerMin).toBeCloseTo(1706.666667, 4);
    expect(baseA1.trochoidalLoopCenterFeedMmPerMin).toBeCloseTo(640.0, 5);
    expect(baseA1.corner.cornerEngagementAngleDeg).toBeCloseTo(47.822581, 5);
    expect(baseA1.corner.throttledCornerFeedMmPerMin).toBeCloseTo(767.546008, 4);
    expect(baseA1.loopCount).toBe(44);
    expect(baseA1.mrrInstantaneousCm3PerMin).toBeCloseTo(13.653333, 5);
    expect(baseA1.mrrAverageCycleCm3PerMin).toBeCloseTo(8.864969, 5);

    const baseA2Input = {
      toolDiameterMm: 10, fluteCount: 4, spindleRpm: 2165, slotWidthMm: 14, slotLengthMm: 40,
      axialDepthMm: 10.0, radialStepoverMm: 0.8, targetChipThicknessMm: 0.024,
      materialId: 'stainless-304-316l' as const, machineId: 'haas-mini-mill' as const,
      applyRctf: true, internalCornerRadiusMm: null,
    };
    const baseA2 = evaluateTrochoidalSlotKinematics(baseA2Input);
    expect(baseA2.passed).toBe(true);
    expect(baseA2.programmedLinearFeedMmPerMin).toBeCloseTo(383.054202, 4);

    // 2. Trap C1 (a) Rubbing FAIL, (b) Servo Clamp WARN, (c) D/2 exact 1.0 & Trap C2 Corner Spike/Choke
    const c1a = evaluateTrochoidalSlotKinematics({ ...baseA2Input, applyRctf: false });
    expect(c1a.chipThinningStatus).toBe('rubbing-work-hardening-fail');
    expect(c1a.achievedMaxChipThicknessMm).toBeCloseTo(0.013022, 5);
    expect(c1a.passed).toBe(false);
    const c1b = evaluateTrochoidalSlotKinematics({ ...baseA1Input, radialStepoverMm: 0.1, internalCornerRadiusMm: null });
    expect(c1b.rctfClamped).toBe(true);
    expect(c1b.rctfApplied).toBe(3.5);
    expect(c1b.chipThinningStatus).toBe('rctf-or-feed-clamped-warn');
    expect(computeRadialChipThinningFactor(10, 5).rctfExact).toBe(1.0);
    const c2a = computeInternalCornerEngagement(10, 1, 7.5, baseA1.programmedLinearFeedMmPerMin, 48);
    expect(c2a.status).toBe('corner-peel-required-warn');
    expect(c2a.cornerEngagementAngleDeg).toBeCloseTo(63.896119, 5);
    const c2b = evaluateTrochoidalSlotKinematics({ ...baseA1Input, internalCornerRadiusMm: 5.1 });
    expect(c2b.corner.status).toBe('corner-choke-fail');
    expect(c2b.passed).toBe(false);

    // 3. BaseB1 (D10 4F Carbide) & BaseB2 (Stepped D3/D6) & Trap C3 (Carbide vs HSS exact 600/210 ratio)
    const baseB1Input = {
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 22, overallStickoutMm: 32, fluteCount: 4,
      axialDepthMm: 8.0, radialStepoverMm: 1.0, chipLoadMmPerTooth: baseA1.actualChipLoadMm, spindleRpm: 6400,
      materialId: 'al-6061-t6' as const, machineId: 'haas-mini-mill' as const, substrate: 'carbide' as const,
    };
    const baseB1 = evaluateDeflectionAndChatterSld(baseB1Input);
    expect(baseB1.passed).toBe(true);
    expect(baseB1.deflection.tipDeflectionUm).toBeCloseTo(16.180403, 4);
    expect(baseB1.deflection.wallTaperErrorUm).toBeCloseTo(6.300447, 4);
    expect(baseB1.sld.unconditionalStableDepthMm).toBeCloseTo(7.253495, 5);
    expect(baseB1.sld.criticalDepthAtOperatingRpmMm).toBeCloseTo(39.271815, 4);
    expect(baseB1.sld.sweetSpotRpm).toBe(10000);
    expect(baseB1.sld.nonCertificationDisclaimer).toBe(HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER);

    const baseB2 = evaluateCantileverEndmillDeflection({
      toolDiameterMm: 3, shankDiameterMm: 6, fluteLengthMm: 10, overallStickoutMm: 18, fluteCount: 3,
      axialDepthMm: 3, radialStepoverMm: 0.3, chipLoadMmPerTooth: 0.025, spindleRpm: 10000,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill', substrate: 'carbide',
    });
    expect(baseB2.tipDeflectionUm).toBeCloseTo(21.557898, 4);
    expect(baseB2.fluteShoulderStressMpa).toBeCloseTo(445.983105, 3);

    const c3Base = {
      toolDiameterMm: 6, shankDiameterMm: 6, fluteLengthMm: 30, overallStickoutMm: 50, fluteCount: 3,
      axialDepthMm: 15, radialStepoverMm: 0.9, chipLoadMmPerTooth: 0.035, spindleRpm: 3600,
      materialId: 'stainless-304-316l' as const, machineId: 'haas-mini-mill' as const,
    };
    const c3Carb = evaluateCantileverEndmillDeflection({ ...c3Base, substrate: 'carbide' });
    const c3Hss = evaluateCantileverEndmillDeflection({ ...c3Base, substrate: 'hss' });
    expect(c3Hss.tipDeflectionUm / c3Carb.tipDeflectionUm).toBeCloseTo(600 / 210, 6);
    expect(c3Carb.deflectionStatus).toBe('tolerance-exceeded-fail');
    expect(c3Carb.stressStatus).toBe('fracture-risk-fail');

    // 4. Trap C4 (Chatter FAIL -> Sweet-Spot Recovery) & Trap C5 (Tormach Overload & Harmonic Warning)
    const c4Fail = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 25, overallStickoutMm: 36, fluteCount: 4,
      axialDepthMm: 5, radialStepoverMm: 5, chipLoadMmPerTooth: 0.04, spindleRpm: 7000,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(c4Fail.sld.chatterStatus).toBe('chatter-unstable-fail');
    expect(c4Fail.passed).toBe(false);
    const c4Pass = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 25, overallStickoutMm: 36, fluteCount: 4,
      axialDepthMm: 5, radialStepoverMm: 5, chipLoadMmPerTooth: 0.04, spindleRpm: c4Fail.sld.sweetSpotRpm,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(c4Pass.sld.chatterStatus).toBe('stable-lobe-pocket');
    expect(c4Pass.passed).toBe(true);

    const c5a = evaluateDeflectionAndChatterSld({
      toolDiameterMm: 12, shankDiameterMm: 12, fluteLengthMm: 30, overallStickoutMm: 42, fluteCount: 4,
      axialDepthMm: 15, radialStepoverMm: 4, chipLoadMmPerTooth: 0.05, spindleRpm: 2500,
      materialId: 'stainless-304-316l', machineId: 'tormach-1100mx',
    });
    expect(c5a.deflection.powerTorqueStatus).toBe('spindle-overload-fail');
    expect(c5a.passed).toBe(false);
    const c5b = evaluateAltintasBudakSld({
      toolDiameterMm: 10, shankDiameterMm: 10, fluteLengthMm: 25, overallStickoutMm: 36, fluteCount: 4,
      axialDepthMm: 6, radialStepoverMm: 1, chipLoadMmPerTooth: 0.05, spindleRpm: 9000,
      materialId: 'al-6061-t6', machineId: 'haas-mini-mill',
    });
    expect(c5b.forcedHarmonicWarning).toBe(true);
    expect(c5b.dominantHarmonicRatio).toBeCloseTo(2.0, 6);

    // 5. Trap C6 (Bridgeport Zero-G-Code DRO & Tap-Test customFrf Override) + K-08 3x Determinism
    const c6a = generateTrochoidalSlotPlan({
      toolDiameterMm: 10, fluteCount: 4, spindleRpm: 1800, slotWidthMm: 16, slotLengthMm: 60,
      axialDepthMm: 5, radialStepoverMm: 1, targetChipThicknessMm: 0.03,
      materialId: 'al-6061-t6', machineId: 'bridgeport-series-1',
    });
    expect(c6a.fileExtension).toBe('.md');
    expect(c6a.forbiddenCncTokenCount).toBe(0);
    expect(findForbiddenCncCodeTokens(c6a.ncSnippet)).toEqual([]);
    expect(renderTrochoidalSlotSvg(c6a.analysis, {
      toolDiameterMm: 10, fluteCount: 4, spindleRpm: 1800, slotWidthMm: 16, slotLengthMm: 60,
      axialDepthMm: 5, radialStepoverMm: 1, targetChipThicknessMm: 0.03,
      materialId: 'al-6061-t6', machineId: 'bridgeport-series-1',
    })).toBe(c6a.svgPreview);
    expect(renderTrochoidalCalculationMarkdown(c6a.analysis)).toBe(c6a.calculationSheetMarkdown);
    expect(serializeTrochoidalReportJson(c6a.analysis)).toBe(c6a.reportJson);

    const c6b = evaluateAltintasBudakSld({
      ...baseB1Input,
      customFrf: { naturalFreqHz: 1350, dampingRatio: 0.042, modalStiffnessNPerM: 1.8e7 },
    });
    expect(c6b.frfCalibrated).toBe(true);
    expect(c6b.sourceTag).toBe('owner-calibrated');
    expect(c6b.nonCertificationDisclaimer).toBeNull();
    expect(c6b.unconditionalStableDepthMm).toBeCloseTo(10.477596, 5);
    expect(c6b.sweetSpotRpm).toBe(7250);

    for (const mode of ['trochoidal-slot-rctf', 'deflection-chatter-sld', 'full-highspeed-workbench'] as const) {
      const w1 = buildHighSpeedCamWorkbench({ mode, trochoidal: baseA1Input, overallStickoutMm: 32, fluteLengthMm: 22 });
      const w2 = buildHighSpeedCamWorkbench({ mode, trochoidal: baseA1Input, overallStickoutMm: 32, fluteLengthMm: 22 });
      const w3 = buildHighSpeedCamWorkbench({ mode, trochoidal: baseA1Input, overallStickoutMm: 32, fluteLengthMm: 22 });
      expect(renderHighSpeedWorkbenchMarkdown(w1)).toBe(w1.calculationSheetMarkdown);
      expect(serializeHighSpeedWorkbenchJson(w1)).toBe(w1.reportJson);
      expect(w1.calculationSheetMarkdown).not.toContain('\r');
      expect(sha256Hex(w1.calculationSheetMarkdown)).toBe(sha256Hex(w2.calculationSheetMarkdown));
      expect(sha256Hex(w2.calculationSheetMarkdown)).toBe(sha256Hex(w3.calculationSheetMarkdown));
      expect(sha256Hex(w1.reportJson)).toBe(sha256Hex(w2.reportJson));
      expect(sha256Hex(w2.reportJson)).toBe(sha256Hex(w3.reportJson));
    }
  });

  it('EQ-ASSY-008..009: verifies Helical Compression/Torsion Springs & Almen-Laszlo Belleville Disc Springs (BaseS1-S3, Trap S1-S6, Zero-Rate, Reconciliations #1-#2, K-08 3x)', () => {
    expect(Object.keys(SPRING_WIRE_MATERIAL_CATALOG)).toHaveLength(5);
    expect(Object.keys(BELLEVILLE_MATERIAL_CATALOG)).toHaveLength(5);
    expect(SPRING_BUCKLING_FIXITY_ALPHA['fixed-parallel-flat']).toBe(0.5);
    expect(TORSION_UNWIND_YIELD_KNOCKDOWN).toBe(0.6);
    expect(BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO).toBe(0.75);
    expect(() => computeWahlFactor(1.2)).toThrow(SpringBenchError);
    expect(computeWahlFactor(8)).toBeCloseTo(1.18401785714, 9);
    expect(computeBergstrasserFactor(8)).toBeCloseTo(1.17241379310, 9);
    expect(computeTorsionCurvatureFactors(6).innerKi).toBeCloseTo(1.14166666667, 9);

    // 1. BaseS1 Compression PASS
    const baseS1 = evaluateHelicalCompressionSpring(SPRING_BENCH_PRESETS.compressionBaseline);
    expect(baseS1.passed).toBe(true);
    expect(baseS1.sourceTag).toBe('reference-default');
    expect(baseS1.springRateNPerMm).toBeCloseTo(6.17980957031, 6);
    expect(baseS1.wahlFactorKw).toBeCloseTo(1.18401785714, 6);
    expect(baseS1.wahlShearStressMaxMpa).toBeCloseTo(381.595646714, 5);
    expect(baseS1.staticSafetyFactorWahl).toBeCloseTo(2.28295075495, 6);
    expect(baseS1.soderbergSafetyFactor).toBeCloseTo(1.44083996204, 6);
    expect(baseS1.goodmanSafetyFactor).toBeCloseTo(1.65523047924, 6);
    expect(baseS1.gerberSafetyFactor).toBeCloseTo(2.04348206560, 6);
    expect(baseS1.absoluteStableLengthMm).toBeCloseTo(103.847716507, 5);
    expect(baseS1.fundamentalSurgeFreqHz).toBeCloseTo(282.424809981, 5);
    expect(baseS1.bucklingStatus).toBe('unconditionally-stable');

    // 2. BaseS2 Torsion PASS (Hamilton Reconciliation #1c: fatigue-margin-warn, passed: true)
    const baseS2 = evaluateHelicalTorsionSpring(SPRING_BENCH_PRESETS.torsionBaseline);
    expect(baseS2.passed).toBe(true);
    expect(baseS2.fatigueStatus).toBe('fatigue-margin-warn');
    expect(baseS2.angularRateNmmPerRad).toBeCloseTo(516.239694660, 5);
    expect(baseS2.maxDeflectionDeg).toBeCloseTo(77.6907434164, 5);
    expect(baseS2.goodmanSafetyFactor).toBeCloseTo(1.09422169525, 6);
    expect(baseS2.arborClearanceMm).toBeCloseTo(1.18479161553, 6);

    // 3. Trap S1 (C=3 Wahl Yield + Basquin), Trap S2 (Exact Haringx Buckling), Trap S3 (6th Harmonic Surge), Trap S4a/S4b
    const trapS1 = evaluateHelicalCompressionSpring({
      wireDiameterMm: 4.0, meanCoilDiameterMm: 12.0, activeCoils: 6, freeLengthMm: 45.0,
      endType: 'squared-ground', endFixity: 'fixed-parallel-flat', materialId: 'music-wire-a228',
      minForceN: 200, maxForceN: 1100, excitationFreqHz: 5,
    });
    expect(trapS1.passed).toBe(false);
    expect(trapS1.indexStatus).toBe('tight-index-warn');
    expect(trapS1.staticStressStatus).toBe('yield-fail');
    expect(trapS1.staticSafetyFactorWahl).toBeCloseTo(0.980644053423, 6);
    expect(trapS1.estimatedLifeCycles).toBeCloseTo(193059.564984, 2);

    const trapS2 = evaluateHelicalCompressionSpring({
      wireDiameterMm: 1.5, meanCoilDiameterMm: 12.0, activeCoils: 20, freeLengthMm: 96.0,
      endType: 'squared-ground', endFixity: 'fixed-parallel-flat', materialId: 'music-wire-a228',
      minDeflectionMm: 4, maxDeflectionMm: 28, excitationFreqHz: 5, isGuided: false,
    });
    expect(trapS2.passed).toBe(false);
    expect(trapS2.bucklingStatus).toBe('buckling-fail');
    expect(trapS2.criticalBucklingDeflectionMm).toBeCloseTo(18.8667872941, 5);
    expect(trapS2.bucklingSafetyFactor).toBeCloseTo(0.673813831933, 6);
    const trapS2Guided = evaluateHelicalCompressionSpring({
      wireDiameterMm: 1.5, meanCoilDiameterMm: 12.0, activeCoils: 20, freeLengthMm: 96.0,
      endType: 'squared-ground', endFixity: 'fixed-parallel-flat', materialId: 'music-wire-a228',
      minDeflectionMm: 4, maxDeflectionMm: 28, excitationFreqHz: 5, isGuided: true,
    });
    expect(trapS2Guided.passed).toBe(true);
    expect(trapS2Guided.bucklingStatus).toBe('guided-constrained');

    const trapS3 = evaluateHelicalCompressionSpring({
      wireDiameterMm: 2.0, meanCoilDiameterMm: 20.0, activeCoils: 12, freeLengthMm: 60.0,
      endType: 'squared-ground', endFixity: 'fixed-parallel-flat', materialId: 'chrome-vanadium-a231',
      minDeflectionMm: 4, maxDeflectionMm: 14, excitationFreqHz: 24.5,
    });
    expect(trapS3.passed).toBe(false);
    expect(trapS3.surgeStatus).toBe('surge-resonance-fail');
    expect(trapS3.surgeHarmonicRatio).toBeCloseTo(6.00207792440, 5);

    const trapS4a = evaluateHelicalTorsionSpring({
      ...SPRING_BENCH_PRESETS.torsionBaseline, loadingDirection: 'unwind', maxTorqueNmm: 850,
    });
    expect(trapS4a.passed).toBe(false);
    expect(trapS4a.windingDirectionStatus).toBe('unwind-residual-stress-fail');
    expect(trapS4a.staticSafetyFactor).toBeCloseTo(0.757385315918, 6);

    const trapS4b = evaluateHelicalTorsionSpring({
      ...SPRING_BENCH_PRESETS.torsionBaseline, minTorqueNmm: 250, maxTorqueNmm: 750, arborDiameterMm: 9.75,
    });
    expect(trapS4b.passed).toBe(false);
    expect(trapS4b.arborStatus).toBe('arbor-bind-fail');
    expect(trapS4b.arborClearanceMm).toBeCloseTo(-0.0870908056933, 6);

    // 4. BaseS3 Belleville PASS, Zero-Rate Plateau, Trap S5a/S5b, Trap S6 & Owner-Calibrated Override
    const al = computeAlmenLaszloConstants(50, 25.4);
    expect(al.almenM).toBeCloseTo(0.682601577529, 8);
    expect(al.almenC1).toBeCloseTo(1.21257624012, 8);
    expect(al.almenC2).toBeCloseTo(1.36555273656, 8);

    const baseS3 = evaluateBellevilleDiscSpring(SPRING_BENCH_PRESETS.bellevilleBaseline);
    expect(baseS3.passed).toBe(true);
    expect(baseS3.fatigueStatus).toBe('fatigue-margin-warn');
    expect(baseS3.discForceAtMaxN).toBeCloseTo(3667.60243634, 4);
    expect(baseS3.stackForceLoadingN).toBeCloseTo(3781.03343952, 4);
    expect(baseS3.governingFatigueFactor).toBeCloseTo(1.21269469857, 6);

    const zeroRatePt = evaluateBellevilleDiscPoint(50, 25.4, 2.0, 2.0 * Math.SQRT2, 2.0 * Math.SQRT2, 206000, 0.3);
    expect(Math.abs(zeroRatePt.tangentStiffnessNPerMm)).toBeLessThanOrEqual(1e-12);

    const trapS5a = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50, innerDiameterMm: 25.4, thicknessMm: 1.25, freeConeHeightMm: 2.50,
      minDiscDeflectionMm: 0.20, maxDiscDeflectionMm: 1.80, materialId: '51CrV4-spring-steel',
    });
    expect(trapS5a.passed).toBe(false);
    expect(trapS5a.regime).toBe('snap-through-negative-rate');
    expect(trapS5a.snapThroughStatus).toBe('snap-through-unstable-fail');
    expect(trapS5a.discTangentStiffnessAtMaxNPerMm).toBeCloseTo(-548.853627038, 4);

    const trapS5b = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50, innerDiameterMm: 25.4, thicknessMm: 1.0, freeConeHeightMm: 3.20,
      minDiscDeflectionMm: 0.20, maxDiscDeflectionMm: 2.80, materialId: '51CrV4-spring-steel',
    });
    expect(trapS5b.passed).toBe(false);
    expect(trapS5b.regime).toBe('bistable-inversion');
    expect(trapS5b.snapValleyForceN).toBeCloseTo(-717.426991460, 4);

    const trapS6 = evaluateBellevilleDiscSpring({
      outerDiameterMm: 50, innerDiameterMm: 25.4, thicknessMm: 2.0, freeConeHeightMm: 1.40,
      minDiscDeflectionMm: 0.15, maxDiscDeflectionMm: 1.25, materialId: '51CrV4-spring-steel',
      parallelCount: 5, seriesCount: 2, coneFrictionMuM: 0.10, edgeFrictionMuR: 0.05,
      guideRodDiameterMm: 25.2, housingBoreDiameterMm: 50.2,
    });
    expect(trapS6.passed).toBe(false);
    expect(trapS6.frictionStatus).toBe('excessive-hysteresis-fail');
    expect(trapS6.deflectionStatus).toBe('bottoming-overload-fail');
    expect(trapS6.guideStatus).toBe('guide-bind-fail');
    expect(trapS6.stackForceLoadingN).toBeCloseTo(49639.5219400, 3);
    expect(trapS6.hysteresisBandwidthPct).toBeCloseTo(112.852664577, 4);

    // 5. Reconciliation #2: sourceTag reference-default -> owner-calibrated + K-08 3x determinism
    const calS3 = evaluateBellevilleDiscSpring({
      ...SPRING_BENCH_PRESETS.bellevilleBaseline,
      customMaterial: { yieldStrengthMpa: 1450 },
    });
    expect(calS3.sourceTag).toBe('owner-calibrated');

    const repInput = { title: 'Wave 31 Springs Audit', mode: 'belleville-disc-stack' as const, belleville: baseS3 };
    const r1 = buildSpringsBenchReport(repInput);
    const r2 = buildSpringsBenchReport(repInput);
    const r3 = buildSpringsBenchReport(repInput);
    expect(renderSpringsBenchMarkdown(repInput)).toBe(r1.calculationSheetMarkdown);
    expect(serializeSpringsBenchJson(repInput)).toBe(r1.reportJson);
    expect(r1.calculationSheetMarkdown).not.toContain('\r');
    expect(r1.calculationSheetMarkdown).toContain('reference-default');
    expect(sha256Hex(r1.calculationSheetMarkdown)).toBe(sha256Hex(r2.calculationSheetMarkdown));
    expect(sha256Hex(r2.calculationSheetMarkdown)).toBe(sha256Hex(r3.calculationSheetMarkdown));
    expect(sha256Hex(r1.reportJson)).toBe(sha256Hex(r2.reportJson));
    expect(sha256Hex(r2.reportJson)).toBe(sha256Hex(r3.reportJson));
  });

  it('31. verifies Wave 32 Option A Leather Zipper-Channel/Corners (EQ-LEATH-018) & Rolled-Handle/D-Ring Box-X Anchor (EQ-LEATH-019), Traps L17-L22, Reconciliations #1-#3 & K-08 3x', () => {
    // 1. Constants & Catalog Integrity
    expect(Object.keys(ZIPPER_GAUGE_REFERENCE_CATALOG)).toEqual(['size-3', 'size-5', 'size-8', 'size-10']);
    expect(MIN_ZIPPER_TAPE_ENGAGEMENT_MM).toBe(3.0);
    expect(WARN_ZIPPER_TAPE_ENGAGEMENT_MM).toBe(4.5);
    expect(DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM).toBe(3.2);
    expect(DEFAULT_HANDLE_CORD_FOOT_MM).toBe(2.5);
    expect(DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA).toBe(10.0);
    expect(DEFAULT_ANCHOR_KNOT_EFFICIENCY).toBe(0.7);
    expect(DEFAULT_ANCHOR_LOAD_SHARE_FACTOR).toBe(0.65);

    // 2. EQ-LEATH-018: BaseL1, sliderWindowClearanceMm (#3/#5/#8/#10) & Traps L17-L19
    const baseL1 = evaluateZipperChannelAndCorners({ gauge: 'size-5', cornerCenterlineRadiusMm: 25.0 });
    expect(baseL1.passed).toBe(true);
    expect(baseL1.sourceTag).toBe('reference-default');
    expect(baseL1.windowOpeningHeightMm).toBeCloseTo(10.8, 6);
    expect(baseL1.sliderWindowClearanceMm).toBeCloseTo(0.3, 6);
    expect(baseL1.stitchOffsetFromCenterlineMm).toBeCloseTo(8.4, 6);
    expect(baseL1.tapeEngagementPerSideMm).toBeCloseTo(6.6, 6);
    expect(baseL1.innerCornerToothGapMm).toBeCloseTo(0.5216, 6);
    expect(baseL1.minTeethSafeRadiusMm).toBeCloseTo(10.70769231, 6);
    expect(baseL1.endTabFoldAllowanceMm).toBeCloseTo(5.780530483, 6);
    expect(baseL1.endTabBlankLengthMm).toBeCloseTo(35.78053048, 6);

    expect(evaluateZipperChannelAndCorners({ gauge: 'size-3' }).sliderWindowClearanceMm).toBeCloseTo(1.0, 6);
    expect(evaluateZipperChannelAndCorners({ gauge: 'size-8' }).sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);
    expect(evaluateZipperChannelAndCorners({ gauge: 'size-10' }).sliderWindowClearanceMm).toBeCloseTo(-1.5, 6);

    const trapL17a = evaluateZipperChannelAndCorners({
      gauge: 'size-5', windowClearancePerSideMm: 2.0, stitchMarginFromWindowMm: 3.0,
      presserFootHalfWidthMm: 5.0, cornerCenterlineRadiusMm: null,
    });
    expect(trapL17a.passed).toBe(false);
    expect(trapL17a.presserFootCollision).toBe(true);
    expect(trapL17a.sourceTag).toBe('owner-measured');

    const trapL17b = evaluateZipperChannelAndCorners({
      gauge: 'size-5', windowClearancePerSideMm: 6.0, stitchMarginFromWindowMm: 4.5, cornerCenterlineRadiusMm: null,
    });
    expect(trapL17b.passed).toBe(false);
    expect(trapL17b.tapeEngagementStatus).toBe('tape-tearout-fail');
    expect(trapL17b.tapeEngagementPerSideMm).toBeCloseTo(1.6, 6);

    const trapL18a = evaluateZipperChannelAndCorners({ gauge: 'size-8', cornerCenterlineRadiusMm: 12.0 });
    expect(trapL18a.passed).toBe(false);
    expect(trapL18a.cornerStatus).toBe('teeth-jam-fail');
    expect(trapL18a.innerCornerToothGapMm).toBeCloseTo(0.0816666667, 6);

    const trapL18aCoil = evaluateZipperChannelAndCorners({ gauge: 'size-3', cornerCenterlineRadiusMm: 11.0 });
    expect(trapL18aCoil.passed).toBe(false);
    expect(trapL18aCoil.cornerStatus).toBe('inner-tape-collapse-fail');
    expect(trapL18aCoil.innerCornerToothGapMm).toBeCloseTo(0.2445454545, 6);

    const trapL18b = evaluateZipperChannelAndCorners({ gauge: 'size-8', cornerCenterlineRadiusMm: 18.0 });
    expect(trapL18b.passed).toBe(true);
    expect(trapL18b.cornerStatus).toBe('tape-ripple-warn');
    expect(trapL18b.sliderWindowClearanceMm).toBeCloseTo(-0.4, 6);

    const trapL19 = evaluateZipperChannelAndCorners({
      gauge: 'size-8', windowOpeningLengthMm: 28.0, endTabFoldThicknessMm: 1.6, cornerCenterlineRadiusMm: null,
    });
    expect(trapL19.passed).toBe(false);
    expect(trapL19.sliderParkStatus).toBe('slider-park-fail');
    expect(trapL19.endTabBlankLengthMm).toBeCloseTo(37.28849496, 6);

    // Singularity guard (Reconciliation #1)
    expect(() => evaluateZipperChannelAndCorners({ gauge: 'size-5', cornerCenterlineRadiusMm: 2.9 })).toThrow(LeatherClosureError);

    // 3. EQ-LEATH-019: BaseL2, BaseL3, Traps L20-L22 & Reconciliations #2-#3
    const baseL2 = evaluateRolledHandleWrap({ coreDiameterMm: 10.0, wrapThicknessMm: 1.6, archCenterlineRadiusMm: 75.0 });
    expect(baseL2.passed).toBe(true);
    expect(baseL2.handleBlankWidthMm).toBeCloseTo(48.93981996, 6);
    expect(baseL2.neutralAxisWidthPenaltyMm).toBeCloseTo(4.523893421, 6);
    expect(baseL2.outerGrainWrapStrainPct).toBeCloseTo(15.38461538, 6);
    expect(baseL2.archInnerCompressiveStrainPct).toBeCloseTo(-8.8, 6);

    const trapL20a = evaluateRolledHandleWrap({ coreDiameterMm: 6.0, wrapThicknessMm: 3.2, archCenterlineRadiusMm: 75.0 });
    expect(trapL20a.passed).toBe(false);
    expect(trapL20a.grainStatus).toBe('wrap-grain-crack-fail');
    expect(trapL20a.outerGrainWrapStrainPct).toBeCloseTo(39.63963964, 6);

    const trapL20b = evaluateRolledHandleWrap({ coreDiameterMm: 10.0, wrapThicknessMm: 1.6, archCenterlineRadiusMm: 30.0 });
    expect(trapL20b.passed).toBe(false);
    expect(trapL20b.archBendStatus).toBe('underside-buckle-fail');
    expect(trapL20b.archInnerCompressiveStrainPct).toBeCloseTo(-22.0, 6);
    expect(() => evaluateRolledHandleWrap({ coreDiameterMm: 10, wrapThicknessMm: 1.6, flangeEdgeMarginMm: 0 })).toThrow(LeatherClosureError);

    const baseL3 = evaluateDRingChapeAnchor({
      chapeWidthMm: 25.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4,
      dRingInnerWidthMm: 25.5, dRingBarDiameterMm: 4.5, designLoadN: 400.0,
    });
    expect(baseL3.passed).toBe(true);
    expect(baseL3.unfoldedChapeBlankLengthMm).toBeCloseTo(70.46150354, 6);
    expect(baseL3.totalActiveStitchSegments).toBe(34);
    expect(baseL3.topRowPerforationRatio).toBeCloseTo(0.28, 6);
    expect(baseL3.governingMode).toBe('d-ring-bearing-governed');
    expect(baseL3.structuralSafetyFactor).toBeCloseTo(2.8125, 6);

    const trapL21a = evaluateDRingChapeAnchor({
      chapeWidthMm: 16.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4,
      dRingInnerWidthMm: 16.5, dRingBarDiameterMm: 2.5, designLoadN: 600.0,
    });
    expect(trapL21a.passed).toBe(false);
    expect(trapL21a.governingMode).toBe('d-ring-bearing-governed');
    expect(trapL21a.structuralSafetyFactor).toBeCloseTo(0.6666666667, 6);

    const trapL21b = evaluateDRingChapeAnchor({
      chapeWidthMm: 26.5, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4,
      dRingInnerWidthMm: 25.0, dRingBarDiameterMm: 4.5, designLoadN: 400.0,
    });
    expect(trapL21b.passed).toBe(false);
    expect(trapL21b.barFitStatus).toBe('chape-jam-fail');

    const trapL22a = evaluateDRingChapeAnchor({
      chapeWidthMm: 25.0, chapeThicknessMm: 2.4, chapeFoldThicknessMm: 2.0,
      dRingInnerWidthMm: 25.5, dRingBarDiameterMm: 4.5, designLoadN: 600.0,
      stitchPitchMm: 25.4 / 12, needleHoleDiaMm: 1.8, threadBreakStrengthN: 178.0,
    });
    expect(trapL22a.passed).toBe(false);
    expect(trapL22a.governingMode).toBe('leather-perforation-governed');
    expect(trapL22a.structuralStatus).toBe('postage-stamp-perforation-fail');
    expect(trapL22a.topRowPerforationRatio).toBeCloseTo(0.72, 6);
    expect(trapL22a.leatherNetTearCapacityN).toBeCloseTo(369.6, 6);

    const trapL22b1 = evaluateDRingChapeAnchor({
      chapeWidthMm: 25.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 0.4,
      dRingInnerWidthMm: 25.5, dRingBarDiameterMm: 4.5, designLoadN: 400.0,
    });
    expect(trapL22b1.passed).toBe(false);
    expect(trapL22b1.governingMode).toBe('fold-crest-tensile-governed');
    expect(trapL22b1.foldCrestCapacityN).toBeCloseTo(440.0, 6);

    const trapL22b2 = evaluateDRingChapeAnchor({
      chapeWidthMm: 16.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4,
      dRingInnerWidthMm: 16.5, dRingBarDiameterMm: 4.5, designLoadN: 400.0,
      stitchPattern: 'double-bar', threadBreakStrengthN: 44.0,
    });
    expect(trapL22b2.passed).toBe(false);
    expect(trapL22b2.governingMode).toBe('thread-shear-governed');
    expect(trapL22b2.threadShearCapacityN).toBeCloseTo(160.16, 6);

    // 4. Pattern sets, DFM-L04 non-falsifying passed, and K-08 3x determinism
    const zipSet = buildZipperChannelPatternSet({ gauge: 'size-5', cornerCenterlineRadiusMm: 25.0 });
    expect(zipSet.patterns).toHaveLength(2);
    expect(renderZipperChannelMarkdown(zipSet.evaluation)).toBe(zipSet.calculationSheetMarkdown);
    expect(serializeZipperChannelJson(zipSet.evaluation)).toBe(zipSet.reportJson);
    const haSet = buildHandleAndAnchorPatternSet(
      { coreDiameterMm: 10.0, wrapThicknessMm: 1.6, archCenterlineRadiusMm: 75.0 },
      { chapeWidthMm: 25.0, chapeThicknessMm: 3.2, chapeFoldThicknessMm: 2.4, dRingInnerWidthMm: 25.5, dRingBarDiameterMm: 4.5, designLoadN: 400.0 },
    );
    expect(haSet.patterns).toHaveLength(2);

    const wb1 = buildLeatherClosureWorkbench({ mode: 'full-closure-workbench' });
    const wb2 = buildLeatherClosureWorkbench({ mode: 'full-closure-workbench' });
    const wb3 = buildLeatherClosureWorkbench({ mode: 'full-closure-workbench' });
    expect(wb1.patterns).toHaveLength(4);
    expect(wb1.passed).toBe(true);
    expect(wb1.co2LaserBlocked).toBe(false);
    expect(renderLeatherClosureWorkbenchMarkdown(wb1)).toBe(wb1.calculationSheetMarkdown);
    expect(serializeLeatherClosureWorkbenchJson(wb1)).toBe(wb1.reportJson);
    expect(wb1.calculationSheetMarkdown).not.toContain('\r');
    expect(sha256Hex(wb1.calculationSheetMarkdown)).toBe(sha256Hex(wb2.calculationSheetMarkdown));
    expect(sha256Hex(wb2.calculationSheetMarkdown)).toBe(sha256Hex(wb3.calculationSheetMarkdown));
    expect(sha256Hex(wb1.reportJson)).toBe(sha256Hex(wb2.reportJson));
    expect(sha256Hex(wb2.reportJson)).toBe(sha256Hex(wb3.reportJson));

    const dfmL04 = buildLeatherClosureWorkbench({
      mode: 'full-closure-workbench',
      zipper: { gauge: 'size-5', cornerCenterlineRadiusMm: 25.0, materialLabel: 'Chrome-tanned PVC laminate' },
    });
    expect(dfmL04.co2LaserBlocked).toBe(true);
    expect(dfmL04.passed).toBe(true);
  });

  it('audits EQ-HORO-014 & EQ-HORO-015: HG-3 Mechanical Chronograph & Calendar Jumper/Quickset/EoPR Torque (Trap H13-H18, 1:1 SVG/DXF, K-08 3x)', () => {
    expect(Object.keys(CHRONOGRAPH_FRICTION_CATALOG)).toHaveLength(4);
    expect(Object.keys(CALENDAR_SPRING_ALLOY_CATALOG)).toHaveLength(4);
    expect(Object.keys(COMPLICATIONS_WORKBENCH_PRESETS)).toHaveLength(5);

    const baseH1 = evaluateChronographMechanics();
    expect(baseH1.passed).toBe(true);
    expect(baseH1.sourceTag).toBe('reference-default');
    expect(baseH1.columnWheel.slotClearanceMm).toBeCloseTo(0.4149555922, 6);
    expect(baseH1.columnWheel.detentTorqueNmm).toBeCloseTo(2.850909091, 6);
    expect(baseH1.clutch.stutterJumpDeg).toBeCloseTo(1.176157130, 6);
    expect(baseH1.heartCam.minRestoringTorqueNmm).toBeCloseTo(0.3203149696, 6);
    expect(baseH1.heartCam.handPipeSlipSafetyFactor).toBeCloseTo(6.228118580, 6);

    const baseH1Vert = evaluateChronographMechanics({ clutch: { clutchKind: 'vertical-friction' } });
    expect(baseH1Vert.passed).toBe(true);
    expect(baseH1Vert.clutch.stutterJumpDeg).toBe(0);
    expect(baseH1Vert.clutch.clutchSlipSafetyFactor).toBeCloseTo(4.2, 6);

    expect(evaluateColumnWheelIndexing({ pillarWidthMm: 1.25, operatingLeverBeakWidthMm: 0.65 }).status).toBe('column-slot-jam-fail');
    const h13b = evaluateColumnWheelIndexing({ ratchetFlankAngleDeg: 78.0, frictionPairId: 'steel-steel-dry' });
    expect(h13b.status).toBe('ratchet-self-lock-fail');
    expect(h13b.detentTorqueNmm).toBeNull();
    expect(evaluateChronographClutch({ clutchKind: 'horizontal-lateral', moduleMm: 0.15, couplingWheelTeeth: 48, chronoRunnerTeeth: 48, depthingOffsetMm: 0.06, toothClashFactor: 1.0 }).status).toBe('horizontal-stutter-fail');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', axialClampForceN: 0.2 }).status).toBe('vertical-slip-fail');
    expect(evaluateChronographClutch({ clutchKind: 'vertical-friction', clampLiftTravelMm: 0.04, discAxialRunoutMm: 0.03 }).status).toBe('vertical-lift-drag-fail');
    const h15a = evaluateHeartCamZeroReset({ frictionPairId: 'steel-steel-dry' });
    expect(h15a.status).toBe('heart-cam-self-lock-fail');
    expect(h15a.selfLockStartAngleDeg).toBeCloseTo(128.4353614, 5);
    expect(h15a.handPipeSlipSafetyFactor).toBeNull();
    expect(evaluateHeartCamZeroReset({ hammerForceN: 4.0, handInertiaGmm2: 1.8, impactStopDurationS: 0.001, handPipeSlipTorqueNmm: 0.5 }).status).toBe('hand-pipe-slip-fail');
    expect(() => evaluateColumnWheelIndexing({ pillarCount: 4 })).toThrow(HorologyComplicationsError);

    const baseH2 = evaluateCalendarJumperQuickset();
    expect(baseH2.passed).toBe(true);
    expect(baseH2.jumper.yieldSafetyFactor).toBeCloseTo(3.527874564, 6);
    expect(baseH2.jumper.fatigueSafetyFactor).toBeCloseTo(2.341778806, 6);
    expect(baseH2.quickset.dangerZoneStartHour).toBeCloseTo(20.83828512, 6);
    expect(baseH2.torqueBudget.torqueBudgetSafetyFactor).toBeCloseTo(7.335029673, 6);
    expect(Math.abs(computeTaperedBeamComplianceFactor(0.999998) - 1.0000015000024)).toBeLessThanOrEqual(1e-12);

    const snail = evaluateCalendarJumperQuickset({ quickset: { calendarDriveKind: 'instantaneous-snail-cam', snailCamWindArcDeg: 90.0, quicksetTestHour: 12.0 } });
    expect(snail.passed).toBe(true);
    expect(snail.torqueBudget.torqueBudgetSafetyFactor).toBeCloseTo(30.06724769, 5);
    expect(evaluateDateRingJumperSpring({ springAlloyId: 'nickel-silver-cw409j', beamLengthMm: 5.5, beamRootWidthMm: 0.24 }).status).toBe('jumper-yield-fail');
    expect(evaluateDateRingJumperSpring({ springAlloyId: 'beryllium-copper-c17200', beamLengthMm: 6.2, beamRootWidthMm: 0.22, beamTaperRatio: 0.5 }).status).toBe('jumper-fatigue-fail');
    expect(evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: false }).status).toBe('danger-zone-jam-fail');
    const h17b = evaluateQuicksetDangerZone({ quicksetTestHour: 22.5, hasQuicksetSafetyClutch: true });
    expect(h17b.status).toBe('danger-zone-clutch-slip-warn');
    expect(h17b.passed).toBe(true);
    expect(evaluateQuicksetDangerZone({ drivingFingerRadiusMm: 4.02, quicksetTestHour: 6.0 }).status).toBe('finger-root-bottoming-fail');
    expect(evaluateCalendarTorqueBudget({ barrelTorqueEoprNmm: 1.2, dateRingSlidingDragNmm: 0.6 }, evaluateDateRingJumperSpring({ beamLengthMm: 6.5, beamRootWidthMm: 0.22 }), { beamLengthMm: 6.5, beamRootWidthMm: 0.22 }).status).toBe('midnight-torque-stall-fail');

    const chDoc = buildChronographSchematic2D();
    expect(Math.abs(chDoc.bounds.max[0] - chDoc.bounds.min[0] - 14.8)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(chDoc.bounds.max[1] - chDoc.bounds.min[1] - 5.6)).toBeLessThanOrEqual(1e-4);
    const calDoc = buildCalendarSchematic2D();
    expect(Math.abs(calDoc.bounds.max[0] - calDoc.bounds.min[0] - 26.05)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(calDoc.bounds.max[1] - calDoc.bounds.min[1] - 26.05)).toBeLessThanOrEqual(1e-4);

    const w1 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench' });
    const w2 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench' });
    const w3 = buildHorologyComplicationsWorkbench({ mode: 'full-complications-workbench' });
    expect(w1.allPassed).toBe(true);
    expect(renderChronographMarkdown(baseH1)).toBe(baseH1.calculationSheetMarkdown);
    expect(serializeChronographJson(baseH1)).toBe(baseH1.reportJson);
    expect(renderCalendarJumperMarkdown(baseH2)).toBe(baseH2.calculationSheetMarkdown);
    expect(serializeCalendarJumperJson(baseH2)).toBe(baseH2.reportJson);
    expect(renderHorologyComplicationsWorkbenchMarkdown(w1)).toBe(w1.calculationSheetMarkdown);
    expect(serializeHorologyComplicationsWorkbenchJson(w1)).toBe(w1.reportJson);
    for (const f of ['calculationSheetMarkdown', 'reportJson', 'schematicSvg', 'schematicDxf'] as const) {
      expect(w1[f]).not.toContain('\r');
      expect(sha256Hex(w1[f])).toBe(sha256Hex(w2[f]));
      expect(sha256Hex(w2[f])).toBe(sha256Hex(w3[f]));
    }
  });

  it('audits EQ-CAM-016 & EQ-CAM-017: Helical Thread-Milling Kinematics, Deep-Hole Peck Drilling & Rigid-Tapping Overtravel (BaseC1-C3, Trap C7-C12, Reconciliations #1-#2, K-08 3x)', () => {
    expect(Object.keys(THREAD_MILL_STANDARD_CATALOG)).toHaveLength(7);
    expect(Object.keys(HOLEMAKING_TOOL_MATERIAL_CATALOG)).toHaveLength(3);
    expect(Object.keys(HOLEMAKING_MATERIAL_FACTORS_CATALOG)).toHaveLength(3);
    expect(Object.keys(MACHINE_SPINDLE_DECEL_REV_PER_S2)).toHaveLength(3);
    // Hamilton Reconciliation #1: exact IEEE-754 UNF-3/8-24 pitch 25.4 / 24
    expect(THREAD_MILL_STANDARD_CATALOG['UNF-3/8-24'].pitchMm).toBe(25.4 / 24);

    const prof = computeBasicThreadProfile(10, 1.5, 60);
    expect(prof.fundamentalTriangleHeightMm).toBeCloseTo(1.299038106, 6);
    expect(prof.basicPitchDiameterMm).toBeCloseTo(9.025721421, 6);
    expect(prof.basicMinorDiameterMm).toBeCloseTo(8.376202368, 6);
    expect(computeConstantAreaThreadMillPasses(0.811898816, 2, 60, 'internal', 10, 8.376202368, 6.0)).toHaveLength(2);
    expect(computeThreeWireMeasurement(prof.basicPitchDiameterMm, 1.5, 60).measurementOverWiresMm).toBeCloseTo(10.32475953, 6);

    const baseC1Input = {
      majorDiameterMm: 10, pitchMm: 1.5, side: 'internal' as const, cutterDiameterMm: 6.0, neckDiameterMm: 4.0,
      fluteCount: 3, cutterStyle: 'multi-form' as const, threadLengthMm: 15, overallStickoutMm: 26,
      radialPasses: 2, springPasses: 1, spindleRpm: 4500, targetChipLoadMm: 0.03,
      materialId: 'al-6061-t6' as const, machineId: 'haas-mini-mill' as const, applyCenterlineFeedComp: true,
    };
    const baseC1 = evaluateThreadMillKinematics(baseC1Input);
    expect(baseC1.passed).toBe(true);
    expect(baseC1.feedCompFactor).toBeCloseTo(0.4, 6);
    expect(baseC1.programmedCenterlineFeedMmPerMin).toBeCloseTo(162.0, 6);
    expect(baseC1.pitchDiameterErrorUm).toBeCloseTo(13.26893466, 5);
    expect(baseC1.threeWire.measurementOverWiresMm).toBeCloseTo(10.32475953, 6);
    expect(buildThreadMillOverlaySegments(baseC1Input, baseC1).cutSegments.length).toBeGreaterThan(0);

    const baseC1Doc = buildThreadMillSchematic2D(baseC1Input, baseC1);
    expect(Math.abs(baseC1Doc.bounds.max[0] - baseC1Doc.bounds.min[0] - 18.5)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(baseC1Doc.bounds.max[1] - baseC1Doc.bounds.min[1] - 10.32476)).toBeLessThanOrEqual(1e-4);

    const baseC1ExtInput = { ...baseC1Input, side: 'external' as const, cutterDiameterMm: 8.0, neckDiameterMm: 5.5 };
    const baseC1Ext = evaluateThreadMillKinematics(baseC1ExtInput);
    expect(baseC1Ext.passed).toBe(true);
    expect(baseC1Ext.feedCompFactor).toBeCloseTo(1.980428681, 6);
    expect(baseC1Ext.programmedCenterlineFeedMmPerMin).toBeCloseTo(802.0736156, 5);
    const extDoc = buildThreadMillSchematic2D(baseC1ExtInput, baseC1Ext);
    expect(extDoc.bounds.max[0]).toBeGreaterThan(16.0);

    // Traps C7a/b/c, C8a/b, C9a/b/c + Reconciliation #1 internal stickout guard
    expect(() => evaluateThreadMillKinematics({ ...baseC1Input, overallStickoutMm: 10 })).toThrow(HolemakingCamError);
    expect(evaluateThreadMillKinematics({ ...baseC1Input, cutterDiameterMm: 8.5, neckDiameterMm: 5.5 }).clearanceStatus).toBe('cutter-entry-collision-fail');
    expect(evaluateThreadMillKinematics({ ...baseC1Input, cutterDiameterMm: 8.2, neckDiameterMm: 5.2, pilotBoreDiameterMm: 8.6 }).clearanceStatus).toBe('steep-helix-ramp-warn');
    expect(evaluateThreadMillKinematics({ ...baseC1Input, numberOfStarts: 2, cutterDiameterMm: 7.5, neckDiameterMm: 4.8, cutterStyle: 'single-form' }).clearanceStatus).toBe('steep-helix-ramp-fail');
    expect(evaluateThreadMillKinematics({ ...baseC1Input, cutterDiameterMm: 7.0, neckDiameterMm: 4.5, applyCenterlineFeedComp: false }).feedStatus).toBe('edge-chip-overload-fail');
    expect(evaluateThreadMillKinematics({ ...baseC1Input, materialId: 'stainless-304-316l', side: 'external', cutterDiameterMm: 10.0, neckDiameterMm: 6.5, radialPasses: 3, springPasses: 1, spindleRpm: 2000, targetChipLoadMm: 0.02, applyCenterlineFeedComp: false }).feedStatus).toBe('edge-rubbing-warn');
    const trapC9a = evaluateThreadMillKinematics({ ...baseC1Input, materialId: 'stainless-304-316l', neckDiameterMm: 3.6, threadLengthMm: 18, overallStickoutMm: 34, radialPasses: 1, springPasses: 0, spindleRpm: 1800, targetChipLoadMm: 0.025, pitchDiameterTolMm: 0.15 });
    expect(trapC9a.deflectionStatus).toBe('thread-deflection-fail');
    const trapC9b = evaluateThreadMillKinematics({ ...baseC1Input, materialId: 'stainless-304-316l', neckDiameterMm: 3.6, threadLengthMm: 18, overallStickoutMm: 34, radialPasses: 3, springPasses: 1, spindleRpm: 1800, targetChipLoadMm: 0.025, pitchDiameterTolMm: 0.15 });
    expect(trapC9b.deflectionStatus).toBe('marginal-pitch-tol-warn');
    expect(trapC9b.passed).toBe(true);
    expect(evaluateThreadMillKinematics({ ...baseC1Input, wireDiameterMm: 0.6 }).deflectionStatus).toBe('wire-size-out-of-range-fail');

    const ncHaas = emitThreadMillNcOrDroSnippet(baseC1Input, baseC1);
    expect(ncHaas.code).toContain('G03');
    expect(ncHaas.code).toContain('I-2.000 J0.000');

    // EQ-CAM-017: BaseC2/C2-deep, Trap C10a/b/c, BaseC3/C3-form/C3-cal, Trap C11a/b/c, Trap C12a/b/c
    const baseC2 = evaluateDeepHolePeckDrilling({ drillDiameterMm: 8.5, holeDepthMm: 25, drillOverhangMm: 45, feedPerRevMm: 0.15, spindleRpm: 3500, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', toolMaterialId: 'carbide-solid' });
    expect(baseC2.passed).toBe(true);
    expect(baseC2.peckTier).toBe('standard-g81');
    expect(evaluateDeepHolePeckDrilling({ drillDiameterMm: 6.0, holeDepthMm: 42, drillOverhangMm: 58, feedPerRevMm: 0.08, spindleRpm: 1600, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'carbide-solid' }).peckCount).toBe(17);
    expect(evaluateDeepHolePeckDrilling({ drillDiameterMm: 3.0, holeDepthMm: 24, drillOverhangMm: 65, feedPerRevMm: 0.07, spindleRpm: 2000, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2', piloted: false }).status).toBe('drill-buckling-fail');
    expect(evaluateDeepHolePeckDrilling({ drillDiameterMm: 12.0, holeDepthMm: 25, drillOverhangMm: 55, feedPerRevMm: 0.15, spindleRpm: 1200, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx', toolMaterialId: 'carbide-solid' }).status).toBe('drill-spindle-overload-fail');
    const c10c = evaluateDeepHolePeckDrilling({ drillDiameterMm: 4.0, holeDepthMm: 56, drillOverhangMm: 70, feedPerRevMm: 0.05, spindleRpm: 2500, materialId: 'al-6061-t6', machineId: 'haas-mini-mill', throughSpindleCoolant: false });
    expect(c10c.status).toBe('extreme-ld-risk-fail');
    expect(c10c.peckCount).toBe(37);
    expect(buildParabolicPeckSchedule(4.0, 56, 14, false).peckDepthsMm).toHaveLength(37);

    expect(computeTapDrillDiameterMm(10, 1.5, 'cutting-tap', 75)).toBeCloseTo(8.538582131, 6);
    expect(computeTapDrillDiameterMm(10, 1.5, 'forming-tap', 65)).toBeCloseTo(9.337, 6);
    const baseC3 = evaluateRigidTapping({ majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'bottoming', threadDepthMm: 15, holeDepthMm: 22, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'haas-mini-mill' });
    expect(baseC3.passed).toBe(true);
    expect(baseC3.overtravelDepthMm).toBeCloseTo(0.9375, 6);
    expect(baseC3.bottomClearanceMm).toBeCloseTo(3.0625, 6);
    const baseC3Doc = buildHolemakingSchematic2D(null, baseC3, 10);
    expect(Math.abs(baseC3Doc.bounds.max[0] - baseC3Doc.bounds.min[0] - 25.0)).toBeLessThanOrEqual(1e-4);
    expect(Math.abs(baseC3Doc.bounds.max[1] - baseC3Doc.bounds.min[1] - 27.0)).toBeLessThanOrEqual(1e-4);

    expect(evaluateRigidTapping({ majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'forming-tap', actualPilotDrillMm: 8.5, threadDepthMm: 15, holeDepthMm: 22, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'haas-mini-mill' }).status).toBe('tap-drill-undersize-seizure-fail');
    expect(evaluateRigidTapping({ majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', targetThreadPct: 82, threadDepthMm: 15, holeDepthMm: 24, spindleRpm: 300, materialId: 'stainless-304-316l', machineId: 'tormach-1100mx', toolMaterialId: 'hss-cobalt-m42' }).status).toBe('tap-spindle-overload-fail');
    expect(evaluateRigidTapping({ majorDiameterMm: 6, pitchMm: 1.0, tapStyle: 'cutting-tap', targetThreadPct: 84, threadDepthMm: 10, holeDepthMm: 18, spindleRpm: 300, materialId: 'stainless-304-316l', machineId: 'haas-mini-mill', toolMaterialId: 'hss-m2' }).status).toBe('tap-torsion-fail');
    expect(evaluateRigidTapping({ majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', threadDepthMm: 15, holeDepthMm: 19.5, spindleRpm: 1200, materialId: 'al-6061-t6', machineId: 'tormach-1100mx' }).status).toBe('blind-bottom-crash-fail');
    expect(evaluateRigidTapping({ majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', threadDepthMm: 15, holeDepthMm: 20.5, spindleRpm: 350, materialId: 'al-6061-t6', machineId: 'tormach-1100mx' }).status).toBe('ok');
    expect(evaluateRigidTapping({ majorDiameterMm: 10, pitchMm: 1.5, tapStyle: 'cutting-tap', tapChamfer: 'plug', threadDepthMm: 15, holeDepthMm: 25, spindleRpm: 250, materialId: 'al-6061-t6', machineId: 'bridgeport-series-1' }).status).toBe('manual-mill-no-rigid-tap-warn');
    const baseC3Cal = evaluateRigidTapping({ majorDiameterMm: 8, pitchMm: 1.25, tapStyle: 'cutting-tap', threadDepthMm: 15, holeDepthMm: 20.5, spindleRpm: 600, materialId: 'al-6061-t6', machineId: 'tormach-1100mx', spindleDecelRevPerS2: 60 });
    expect(baseC3Cal.sourceTag).toBe('owner-calibrated');
    expect(baseC3Cal.status).toBe('ok');

    // Workbench & K-08 3x determinism
    expect(renderThreadMillMarkdown(baseC1)).toContain('EQ-CAM-016');
    expect(serializeThreadMillJson(baseC1)).toContain('"feedCompFactor"');
    expect(renderDeepHoleAndTapMarkdown(baseC2, baseC3)).toContain('EQ-CAM-017');
    expect(serializeDeepHoleAndTapJson(baseC2, baseC3)).toContain('"overtravelDepthMm"');
    const hm1 = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench' });
    const hm2 = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench' });
    const hm3 = buildHolemakingWorkbench({ mode: 'full-holemaking-workbench' });
    expect(hm1.allPassed).toBe(true);
    expect(renderHolemakingWorkbenchMarkdown(hm1)).toBe(hm1.calculationSheetMarkdown);
    expect(serializeHolemakingWorkbenchJson(hm1)).toBe(hm1.reportJson);
    for (const f of ['ncSnippet', 'calculationSheetMarkdown', 'reportJson', 'schematicSvg', 'schematicDxf'] as const) {
      expect(hm1[f]).not.toContain('\r');
      expect(sha256Hex(hm1[f])).toBe(sha256Hex(hm2[f]));
      expect(sha256Hex(hm2[f])).toBe(sha256Hex(hm3[f]));
    }
  });

  it('EQ-ASSY-010..011: verifies Rolling-Element Bearing ISO 281 L10h/L_nmh fatigue & Duplex shaft preload/Lame press-fit/thermal bench across all 25 cases, Reconciliations #1/#2/#6 & K-08 3x', () => {
    // Reconciliation #1 CN clearances & Reconciliation #2 exact multipliers
    expect(BEARING_CATALOG_PRESETS['6204-2RS'].defaultRadialClearanceCNMm).toBe(0.012);
    expect(BEARING_CATALOG_PRESETS['6008'].defaultRadialClearanceCNMm).toBe(0.018);
    expect(BEARING_CATALOG_PRESETS['7206-B-40deg'].defaultRadialClearanceCNMm).toBe(0.015);
    expect(BEARING_CATALOG_PRESETS['7008-C-15deg'].defaultRadialClearanceCNMm).toBe(0.018);
    expect(BEARING_CATALOG_PRESETS['30206'].defaultRadialClearanceCNMm).toBe(0.025);
    expect(BEARING_CATALOG_PRESETS['NU206'].defaultRadialClearanceCNMm).toBe(0.030);
    expect(Object.keys(BEARING_LUBRICANT_CATALOG)).toHaveLength(6);
    expect(Object.keys(BEARING_CONTAMINATION_PRESETS)).toHaveLength(6);
    expect(Object.keys(BEARING_HOUSING_MATERIAL_CATALOG)).toHaveLength(5);
    expect(BALL_PRELOAD_LIFTOFF_MULTIPLIER).toBe(Math.pow(2, 3 / 2));
    expect(ROLLER_PRELOAD_LIFTOFF_MULTIPLIER).toBe(Math.pow(2, 10 / 9));

    // Reliability a1(R) 9-point Weibull check & Walther / nu1 / aISO primitives
    expect(computeIso281ReliabilityFactorA1(90)).toBeCloseTo(1.0, 9);
    expect(computeIso281ReliabilityFactorA1(95)).toBeCloseTo(0.637911663, 7);
    expect(computeIso281ReliabilityFactorA1(99)).toBeCloseTo(0.248331668, 7);
    expect(computeIso281ReliabilityFactorA1(99.95)).toBeCloseTo(0.07683227, 7);
    expect(computeWaltherViscosityMm2PerS(32.0, 5.4, 65)).toBeCloseTo(12.971533, 5);
    expect(computeIso281ReferenceViscosityNu1(54.0, 6000)).toBeCloseTo(7.905694, 5);
    expect(computeIso281LifeFactorAIso('radial-ball', 4.0, 10.0)).toBe(50.0);

    // EQ-ASSY-010: All 12 M1 cases + Fr===0 guard + 0/0 throw
    const baseB1In = BEARING_WORKBENCH_PRESETS.lifeBaseline;
    const baseB1 = evaluateBearingLifeIso281(baseB1In);
    expect(baseB1.passed).toBe(true);
    expect(baseB1.sourceTag).toBe('reference-default');
    expect(baseB1.basicRatingLifeL10hHours).toBeCloseTo(2347.5749, 3);
    expect(baseB1.viscosityRatioKappaRaw).toBeCloseTo(1.640784, 5);
    expect(baseB1.lifeModificationFactorAIso).toBeCloseTo(9.609473, 5);
    expect(baseB1.modifiedRatingLifeLnmhHours).toBeCloseTo(22558.958, 2);
    expect(baseB1.staticSafetyFactorS0).toBeCloseTo(7.090909, 5);
    const baseB1Sch = buildBearingLifeSchematic2D(baseB1In, baseB1);
    expect(baseB1Sch.widthMm).toBeCloseTo(15.0, 6);
    expect(baseB1Sch.heightMm).toBeCloseTo(68.0, 6);
    expect(buildBearingLifeOverlay3D(baseB1In, baseB1).every(Number.isFinite)).toBe(true);

    const baseB1Roller = evaluateBearingLifeIso281(BEARING_WORKBENCH_PRESETS.lifeRollerBaseline);
    expect(baseB1Roller.passed).toBe(true);
    expect(baseB1Roller.modifiedRatingLifeLnmhHours).toBeCloseTo(49121.0325, 2);

    const baseB1Cal = evaluateBearingLifeIso281({ ...baseB1In, measuredViscosityMm2PerS: 24.0 });
    expect(baseB1Cal.passed).toBe(true);
    expect(baseB1Cal.sourceTag).toBe('owner-measured');
    expect(baseB1Cal.modifiedRatingLifeLnmhHours).toBeCloseTo(43397.5589, 2);

    expect(evaluateBearingLifeIso281({ bearingId: '6008', radialLoadN: 1800, axialLoadN: 200, speedRpm: 150, lubricantId: 'lithium-spindle-grease', operatingTempC: 110 }).lubricationStatus).toBe('starved-boundary-fail');
    const trapB1b = evaluateBearingLifeIso281({ bearingId: '6204-2RS', radialLoadN: 1800, axialLoadN: 0, speedRpm: 1800, lubricantId: 'iso-vg-32', operatingTempC: 85, contaminationClass: 'severe-contamination', reliabilityPct: 95, targetLifeHours: 10000 });
    expect(trapB1b.lifeStatus).toBe('life-below-target-fail');
    expect(trapB1b.modifiedRatingLifeLnmhHours).toBeCloseTo(467.3525, 3);
    const trapB1c = evaluateBearingLifeIso281({ bearingId: '6204-2RS', radialLoadN: 1800, axialLoadN: 0, speedRpm: 1800, lubricantId: 'iso-vg-68', operatingTempC: 55, contaminationClass: 'high-cleanliness', reliabilityPct: 95, targetLifeHours: 10000 });
    expect(trapB1c.passed).toBe(true);
    expect(trapB1c.modifiedRatingLifeLnmhHours).toBeCloseTo(14269.6677, 2);
    expect(evaluateBearingLifeIso281({ bearingId: '6204-2RS', radialLoadN: 7200, axialLoadN: 1200, speedRpm: 600, lubricantId: 'iso-vg-68', operatingTempC: 50, targetLifeHours: 1000 }).staticSafetyStatus).toBe('brinelling-fail');
    expect(evaluateBearingLifeIso281({ bearingId: 'NU206', radialLoadN: 4000, axialLoadN: 500, speedRpm: 1500, lubricantId: 'iso-vg-68', operatingTempC: 60, targetLifeHours: 20000 }).axialCapacityStatus).toBe('non-locating-axial-fail');
    expect(evaluateBearingLifeIso281({ bearingId: '6204-2RS', radialLoadN: 1200, axialLoadN: 1500, speedRpm: 1800, lubricantId: 'iso-vg-68', operatingTempC: 55, targetLifeHours: 15000 }).equivalentDynamicLoadPN).toBeCloseTo(3657.0, 6);
    expect(evaluateBearingLifeIso281({ bearingId: '7008-C-15deg', radialLoadN: 900, axialLoadN: 300, speedRpm: 20000, lubricantId: 'lithium-spindle-grease', operatingTempC: 60 }).speedStatus).toBe('overspeed-fail');
    expect(evaluateBearingLifeIso281({ bearingId: '7008-C-15deg', radialLoadN: 80, axialLoadN: 50, speedRpm: 12000, lubricantId: 'iso-vg-32', operatingTempC: 50 }).skidStatus).toBe('skidding-risk-fail');
    expect(evaluateBearingLifeIso281({ bearingId: '7008-C-15deg', radialLoadN: 900, axialLoadN: 300, speedRpm: 20000, lubricantId: 'iso-vg-32', operatingTempC: 50 }).passed).toBe(true);
    expect(evaluateBearingLifeIso281({ ...baseB1In, radialLoadN: 0, axialLoadN: 800 }).equivalentDynamicLoadPN).toBeCloseTo(1024.0, 6);
    expect(() => evaluateBearingLifeIso281({ ...baseB1In, radialLoadN: 0, axialLoadN: 0 })).toThrow(BearingBenchError);

    // EQ-ASSY-011: All 13 M2 cases + Lame primitives
    expect(computeLameInnerRingExpansionFactor(40, 48.4, 0, 207000, 0.30)).toBeCloseTo(0.826446, 5);
    expect(computeLameOuterRingContractionFactor(59.6, 68, 108.8, 207000, 0.30)).toBeCloseTo(0.763084, 5);

    const baseB2In = BEARING_WORKBENCH_PRESETS.preloadBaseline;
    const baseB2 = evaluateShaftPreloadThermal(baseB2In);
    expect(baseB2.passed).toBe(true);
    expect(baseB2.sourceTag).toBe('reference-default');
    expect(baseB2.effectiveSpreadMm).toBeCloseTo(129.46, 6);
    expect(baseB2.operatingRadialClearanceMm * 1000).toBeCloseTo(6.0095, 3);
    expect(baseB2.thermalPreloadForceN).toBeCloseTo(576.8689, 3);
    expect(baseB2.preloadLiftoffForceN).toBeCloseTo(1631.6317, 3);
    expect(baseB2.bearingAAxialLoadN).toBeCloseTo(903.3499, 3);
    expect(baseB2.bearingBAxialLoadN).toBeCloseTo(303.3499, 3);
    const baseB2Sch = buildShaftPreloadSchematic2D(baseB2In, baseB2);
    expect(baseB2Sch.widthMm).toBeCloseTo(115.0, 6);
    expect(baseB2Sch.heightMm).toBeCloseTo(68.0, 6);
    expect(buildShaftPreloadOverlay3D(baseB2In, baseB2).every(Number.isFinite)).toBe(true);

    expect(evaluateShaftPreloadThermal({ ...baseB2In, arrangement: 'DF', innerRingTempC: 44, outerRingTempC: 42, shaftTempC: 43, housingTempC: 42 }).passed).toBe(true);
    const baseB2Al = evaluateShaftPreloadThermal({ ...baseB2In, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: 0.025, initialRadialClearanceMm: 0.025, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42 });
    expect(baseB2Al.passed).toBe(true);
    expect(baseB2Al.thermalPreloadStatus).toBe('thermal-preload-high-warn');
    const baseB2Cal = evaluateShaftPreloadThermal({ ...baseB2In, housingMaterialId: 'cast-iron-gg25', customMaterial: { housingAlphaPerK: 11.0e-6 } });
    expect(baseB2Cal.passed).toBe(true);
    expect(baseB2Cal.sourceTag).toBe('owner-measured');

    const trapB4aIn = { bearingId: '6008' as const, arrangement: 'DB' as const, bearingSpanMm: 100, overhangMm: 30, shaftMaterialId: 'steel-52100-4140' as const, housingMaterialId: 'steel-52100-4140' as const, shaftInterferenceMm: 0.024, housingInterferenceMm: 0.012, initialRadialClearanceMm: 0.018, innerRingTempC: 68, outerRingTempC: 50, shaftTempC: 66, housingTempC: 50, initialPreloadN: 0, externalRadialLoadN: 1500, externalAxialLoadN: 0 };
    expect(evaluateShaftPreloadThermal(trapB4aIn).clearanceStatus).toBe('radial-clearance-crush-fail');
    expect(evaluateShaftPreloadThermal({ ...trapB4aIn, initialRadialClearanceMm: 0.042 }).passed).toBe(true);
    const trapB4b = evaluateShaftPreloadThermal({ ...baseB2In, housingMaterialId: 'aluminum-6061-t6', housingInterferenceMm: 0.015, initialRadialClearanceMm: 0.020, innerRingTempC: 80, outerRingTempC: 75, shaftTempC: 78, housingTempC: 75, externalAxialLoadN: 400 });
    expect(trapB4b.housingFitStatus).toBe('housing-fit-loss-fail');
    expect(trapB4b.thermalPreloadStatus).toBe('thermal-seizure-fail');

    const trapB5aIn = { ...baseB2In, arrangement: 'DF' as const, bearingSpanMm: 120, innerRingTempC: 76, outerRingTempC: 54, shaftTempC: 74, housingTempC: 54, externalAxialLoadN: 400 };
    expect(evaluateShaftPreloadThermal(trapB5aIn).thermalPreloadStatus).toBe('thermal-seizure-fail');
    const trapB5b = evaluateShaftPreloadThermal({ ...trapB5aIn, arrangement: 'DB' });
    expect(trapB5b.passed).toBe(true);
    expect(trapB5b.thermalPreloadForceN).toBeCloseTo(787.8063, 3);
    const trapB5c = evaluateShaftPreloadThermal({ bearingId: '7206-B-40deg', arrangement: 'DF', bearingSpanMm: 45, overhangMm: 40, shaftMaterialId: 'steel-52100-4140', housingMaterialId: 'steel-52100-4140', shaftInterferenceMm: 0.008, housingInterferenceMm: 0, initialRadialClearanceMm: 0.015, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42, initialPreloadN: 400, externalRadialLoadN: 900, externalAxialLoadN: 300 });
    expect(trapB5c.spreadStatus).toBe('df-spread-collapse-fail');
    expect(trapB5c.bearingARadialReactionN).toBeNull();

    const trapB6a = evaluateShaftPreloadThermal({ ...baseB2In, externalAxialLoadN: 2400 });
    expect(trapB6a.liftoffStatus).toBe('preload-liftoff-fail');
    expect(trapB6a.bearingBAxialLoadN).toBe(0);
    const trapB6bIn = { bearingId: '30206' as const, arrangement: 'DB' as const, bearingSpanMm: 100, overhangMm: 40, shaftMaterialId: 'steel-52100-4140' as const, housingMaterialId: 'steel-52100-4140' as const, shaftInterferenceMm: 0.010, housingInterferenceMm: 0, initialRadialClearanceMm: 0.025, innerRingTempC: 50, outerRingTempC: 45, shaftTempC: 48, housingTempC: 45, initialPreloadN: 1400, externalRadialLoadN: 2000, externalAxialLoadN: 2400 };
    const trapB6b = evaluateShaftPreloadThermal(trapB6bIn);
    expect(trapB6b.passed).toBe(true);
    expect(buildShaftPreloadSchematic2D(trapB6bIn, trapB6b).widthMm).toBeCloseTo(117.25, 6);
    expect(evaluateShaftPreloadThermal({ ...baseB2In, arrangement: 'DT', bearingSpanMm: 40, overhangMm: 20, shaftInterferenceMm: 0.008, innerRingTempC: 45, outerRingTempC: 42, shaftTempC: 44, housingTempC: 42, initialPreloadN: 0, externalAxialLoadN: -300 }).liftoffStatus).toBe('dt-reverse-thrust-fail');

    // Workbench, Reconciliation #6 zero-G-code Markdown & K-08 3x determinism
    const wb1 = buildBearingWorkbench({ mode: 'full-bearing-workbench' });
    const wb2 = buildBearingWorkbench({ mode: 'full-bearing-workbench' });
    const wb3 = buildBearingWorkbench({ mode: 'full-bearing-workbench' });
    expect(wb1.passed).toBe(true);
    expect(renderBearingsBenchMarkdown(wb1.title, wb1.mode, wb1.life, wb1.preload)).toBe(wb1.calculationSheetMarkdown);
    expect(serializeBearingsBenchJson(wb1.title, wb1.mode, wb1.life, wb1.preload)).toBe(wb1.reportJson);
    expect(findForbiddenCncCodeTokens(wb1.calculationSheetMarkdown)).toEqual([]);
    for (const f of ['calculationSheetMarkdown', 'reportJson'] as const) {
      expect(wb1[f]).not.toContain('\r');
      expect(sha256Hex(wb1[f])).toBe(sha256Hex(wb2[f]));
      expect(sha256Hex(wb2[f])).toBe(sha256Hex(wb3[f]));
    }
  });
});
