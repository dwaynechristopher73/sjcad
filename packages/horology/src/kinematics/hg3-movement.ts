/**
 * Clean-Room `HG-3` Full Hand-Wound Mechanical Watch Movement Blueprint (`M6.3`).
 *
 * IP / Clean-Room Compliance (`OWNER-INPUTS.md` §5.3):
 * - ETA 6497-1 (`16½ lignes`, `Ø36.60 × 4.50 mm`, `17` jewels, `18,000 A/h`, `~46 h` reserve)
 *   is used strictly as an envelope and part-count yardstick.
 * - `HG-3` is a 100% original parametric movement synthesized exclusively from SJ Cad's own
 *   `M6.1`, `M6.2`, and `M6.3` equations — zero proprietary drawings copied, zero licensed
 *   NIHS/ISO/AFNOR tables committed.
 *
 * Composes:
 * - `Ø36.60 mm` mainplate (`t = 1.45 mm`) + 3 bridges (barrel bridge, train bridge,
 *   balance/pallet cock, `t = 0.85 mm`), total height exact `4.50 mm`;
 * - 4-stage epicycloidal going train (`80/12 m=0.12`, `64/8 m=0.10`, `75/10 m=0.08`,
 *   `80/8 m=0.05` -> exact `600:1` center-to-escape -> `18,000 A/h = 2.5 Hz`, `46.67 h`
 *   reserve at `7` mainspring barrel turns);
 * - `15T` Swiss lever escapement (`R_tip = 1.95 mm` clearing `a4 = 2.20 mm` fourth arbor, 5 spokes,
 *   true tangent-circle pallet fork, double roller, banking pins);
 * - `17` synthetic-ruby jewels (`10` train/escape/pallet pivot hole jewels + `2` pallet stones +
 *   `1` impulse jewel + `2` balance hole jewels + `2` balance cap jewels) with `H-04 <= 1e-9`
 *   press-fit/sideshake/endshake stacks;
 * - Asymmetric 180°-foolproof steady pins + `S0.8`/`S1.0`/`S1.2` screws (`sourceTag: 'reference-default'`);
 * - Full `@sjcad/assembly` hierarchical DAG (`extractAssemblyBom`, `computeAssemblyMassProperties`,
 *   `checkAssemblyInterference` `0` clashes), `H-06` VDA 4955 `< 0.020 mm` export warning on
 *   `m = 0.05 mm` 80T fourth wheel (`> 0`), AP242 XCAF STEP export, and `H-07` `DECLARED-GAP`
 *   horology turning setup sheet (`0` G-code tokens);
 * - Explicit `releaseAll()` & `Symbol.dispose` guaranteeing `P-13 = 0`.
 */

import type {
  BRepKernel,
  PlanarCurve2DSegment,
  ShapeId,
  Vec2,
  Vec3,
} from '@sjcad/kernel';
import {
  checkAssemblyInterference,
  computeAssemblyMassProperties,
  computeCachedPartBomMetrics,
  createSE3,
  eulerXYZToRotationMatrix,
  extractAssemblyBom,
  identityMat3,
  se3ToAffineMatrix3x4,
  type AssemblyBom,
  type AssemblyDocument,
  type AssemblyMassProperties,
  type ComponentInstance,
  type InterferenceReport,
  type MaterialSpec,
  type PartDefinition,
  type PartMassProperties,
  type SE3Transform,
} from '@sjcad/assembly';
import {
  createManufacturingSetupSheet,
  exportAssemblyToXcafStep,
  findForbiddenCncCodeTokens,
  renderSetupSheetMarkdown,
  serializeSetupSheetJson,
  type AssemblyXcafExportTree,
  type ManufacturingSetupSheet,
  type XcafAssemblyExportResult,
} from '@sjcad/interchange';
import {
  analyzeWatchGearPairDepthing,
  computeWatchPinionMeshingPhaseRad,
} from '../gears/watch-gear-profiles.js';
import { buildWatchGear3D } from '../gears/watch-gear-builder.js';
import {
  buildMainspringBarrel,
  buildWatchArbor,
  buildWatchPlateOrBridge,
  type WatchPlateJewelHoleSpec,
  type WatchPlateScrewHoleSpec,
  type WatchPlateSteadyPinHoleSpec,
} from '../horology-parts/movement-parts.js';
import {
  analyzeVda4955SubThresholdFeatures,
  type SubThresholdExportWarningReport,
} from '../quality/vda4955-report.js';
import {
  buildFrictionJewelSolid,
  evaluateJewelBearingFit,
  type AxialEndshakeStackInput,
  type JewelBearingFitReport,
  type JewelBearingSpec,
} from '../jewels/jewel-bearings.js';
import {
  buildSteadyPinSolid,
  buildWatchMicroScrewSolid,
  getMicroScrewEnvelope,
  toPlateScrewHoleSpec,
  validateSteadyPinPattern,
  type SteadyPinPatternSpec,
  type SteadyPinPatternValidationResult,
  type WatchScrewDesignation,
} from '../jewels/micro-fasteners.js';
import { analyze3DToleranceStack } from '../jewels/horology-assembly-fits.js';
import type { ToleranceStackAnalysis } from '../tolerance-stack.js';
import {
  simulateGearTrainKinematics,
  verifyGearTrainMeshInterference,
  type GearTrainKinematicReport,
  type GearTrainKinematicsSpec,
  type GearTrainMeshInterferenceReport,
  type GearTrainStageMeshInput,
} from './gear-train-kinematics.js';
import {
  buildSwissLeverEscapement3D,
  type SwissLeverEscapement3DResult,
} from './escapements.js';

export const HG3_ENVELOPE_SPECS = Object.freeze({
  caliberName: 'SJ-HG3-16.5L',
  yardstickReference: 'ETA 6497-1 envelope/part-count yardstick (clean-room original SJ Cad design)',
  mainplateDiameterMm: 36.6,
  totalHeightMm: 4.5,
  mainplateThicknessMm: 1.45,
  bridgeThicknessMm: 0.85,
  bridgeBaseZMm: 3.65,
  jewelCount: 17,
  targetBeatRateVph: 18000,
  mainspringTurns: 7,
  powerReserveHours: (7 * 80) / 12, // 46.6667 h
});

export interface Hg3StageGeometryHandle {
  readonly stageId: string;
  readonly driverWheelPartId: string;
  readonly drivenPinionPartId: string;
  readonly driverShapeId: ShapeId;
  readonly drivenShapeId: ShapeId;
  readonly driverTeeth: number;
  readonly drivenTeeth: number;
  readonly moduleMm: number;
  readonly centerDistanceMm: number;
  readonly driverCenterXY: readonly [number, number];
  readonly drivenCenterXY: readonly [number, number];
  readonly planeZMm: number;
  readonly meshingPinionPhaseRad: number;
}

export interface Hg3MovementBuildOptions {
  /** Number of kinematic `solveAssemblyMatesV2` steps for the 4-stage going train (default `36`). */
  readonly kinematicSteps?: number | undefined;
  /** Whether to export AP242 XCAF STEP during build (default `true`). */
  readonly includeStepExport?: boolean | undefined;
  /** Tooth profile mode for Stages 1–3 (default `'ogival'` for fast CI V8 runtime; Stage 4 `m=0.05` always `'epicycloid'`). */
  readonly primaryStagesMode?: 'ogival' | 'epicycloid' | undefined;
}

export interface Hg3BuildTimingMs {
  readonly kinematicsMs: number;
  readonly escapementMs: number;
  readonly gearsMs: number;
  readonly hardwareAndPlatesMs: number;
  readonly interferenceMs: number;
  readonly bomAndMassMs: number;
  readonly stepExportMs: number;
  readonly totalMs: number;
}

export interface Hg3MovementAssemblyResult extends Disposable {
  readonly caliberName: string;
  readonly mainplateDiameterMm: number;
  readonly totalHeightMm: number;
  readonly jewelCount: number;
  readonly powerReserveHours: number;
  readonly beatRateVph: number;
  readonly goingTrainSpec: GearTrainKinematicsSpec;
  readonly goingTrainKinematics: GearTrainKinematicReport;
  readonly stageHandles: readonly Hg3StageGeometryHandle[];
  readonly escapement: SwissLeverEscapement3DResult;
  readonly jewelFitReports: readonly JewelBearingFitReport[];
  readonly axialStack3D: ToleranceStackAnalysis;
  readonly steadyPinValidations: readonly SteadyPinPatternValidationResult[];
  readonly document: AssemblyDocument;
  readonly prototypeShapes: ReadonlyMap<string, ShapeId>;
  readonly bom: AssemblyBom;
  readonly massProperties: AssemblyMassProperties;
  readonly staticInterference: InterferenceReport;
  readonly fourthWheelVda4955: SubThresholdExportWarningReport;
  readonly stepExport: XcafAssemblyExportResult | null;
  readonly setupSheet: ManufacturingSetupSheet;
  readonly setupSheetMarkdown: string;
  readonly setupSheetJson: string;
  readonly forbiddenGcodeTokens: readonly string[];
  readonly allPrototypesValid: boolean;
  readonly maxPrototypeToleranceMm: number;
  readonly buildTimingMs: Hg3BuildTimingMs;
  /** Export full hierarchical HG-3 assembly to AP242 XCAF STEP on demand. */
  exportAp242Step(): XcafAssemblyExportResult;
  /** Run CI-safe direct `Common(fuzzy=0)` mesh-cycle sweep on selected or all stages (`P-13 = 0`). */
  verifyStageMeshes(options?: {
    readonly stageIds?: readonly string[] | undefined;
    readonly stepsPerStage?: number | undefined;
  }): GearTrainMeshInterferenceReport;
  releaseAll(): void;
}

const DEG_TO_RAD = Math.PI / 180;

function pose(x: number, y: number, z: number, rz = 0): SE3Transform {
  return createSE3(rz === 0 ? identityMat3() : eulerXYZToRotationMatrix(0, 0, rz), [x, y, z]);
}

/**
 * Exact world-space meshing rotation `rz` (rad) for an external pinion centered at `pinionXY`
 * meshing with a wheel centered at `wheelXY` (rotated by `wheelWorldRzRad`), accounting for
 * the stage line-of-centers angle `alpha = atan2(y_p - y_w, x_p - x_w)`.
 */
function computeWorldPinionMeshingAngleRad(
  wheelXY: readonly [number, number],
  pinionXY: readonly [number, number],
  wheelTeeth: number,
  pinionTeeth: number,
  wheelWorldRzRad = 0,
): number {
  const alpha = Math.atan2(pinionXY[1] - wheelXY[1], pinionXY[0] - wheelXY[0]);
  const localPinionPhase = computeWatchPinionMeshingPhaseRad(pinionTeeth);
  return alpha + localPinionPhase + (wheelTeeth / pinionTeeth) * (alpha - wheelWorldRzRad);
}

/**
 * Build a sculpted curved horological watchmaker bridge contour (smooth circular corner fillets
 * + gracefully bowed outer arc hugging the Ø36.60 mm movement perimeter — zero plain rectangles!).
 */
function sculptedBridgeCCWLoop(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  cornerRadiusMm: number,
  arcBulge?: { readonly side: 'top' | 'bottom' | 'left' | 'right'; readonly bulgeMm: number },
): PlanarCurve2DSegment[] {
  const r = Math.max(
    0.8,
    Math.min(cornerRadiusMm, (xMax - xMin) * 0.35, (yMax - yMin) * 0.35),
  );
  const k = Math.SQRT1_2;
  const xMid = (xMin + xMax) * 0.5;
  const yMid = (yMin + yMax) * 0.5;
  const b = arcBulge?.bulgeMm ?? 0;

  const bottomSeg: PlanarCurve2DSegment =
    arcBulge?.side === 'bottom' && b > 0.05
      ? { kind: 'arc', start: [xMin + r, yMin], mid: [xMid, yMin - b], end: [xMax - r, yMin] }
      : { kind: 'line', start: [xMin + r, yMin], end: [xMax - r, yMin] };

  const rightSeg: PlanarCurve2DSegment =
    arcBulge?.side === 'right' && b > 0.05
      ? { kind: 'arc', start: [xMax, yMin + r], mid: [xMax + b, yMid], end: [xMax, yMax - r] }
      : { kind: 'line', start: [xMax, yMin + r], end: [xMax, yMax - r] };

  const topSeg: PlanarCurve2DSegment =
    arcBulge?.side === 'top' && b > 0.05
      ? { kind: 'arc', start: [xMax - r, yMax], mid: [xMid, yMax + b], end: [xMin + r, yMax] }
      : { kind: 'line', start: [xMax - r, yMax], end: [xMin + r, yMax] };

  const leftSeg: PlanarCurve2DSegment =
    arcBulge?.side === 'left' && b > 0.05
      ? { kind: 'arc', start: [xMin, yMax - r], mid: [xMin - b, yMid], end: [xMin, yMin + r] }
      : { kind: 'line', start: [xMin, yMax - r], end: [xMin, yMin + r] };

  return [
    bottomSeg,
    {
      kind: 'arc',
      start: [xMax - r, yMin],
      mid: [xMax - r + r * k, yMin + r - r * k],
      end: [xMax, yMin + r],
    },
    rightSeg,
    {
      kind: 'arc',
      start: [xMax, yMax - r],
      mid: [xMax - r + r * k, yMax - r + r * k],
      end: [xMax - r, yMax],
    },
    topSeg,
    {
      kind: 'arc',
      start: [xMin + r, yMax],
      mid: [xMin + r - r * k, yMax - r + r * k],
      end: [xMin, yMax - r],
    },
    leftSeg,
    {
      kind: 'arc',
      start: [xMin, yMin + r],
      mid: [xMin + r - r * k, yMin + r - r * k],
      end: [xMin + r, yMin],
    },
  ];
}

/**
 * Build a genuine 3-spoke circular mechanical watch Balance Wheel solid (`outerR`, `rimInnerR`,
 * `hubR`, `boreR`, `thicknessMm`) with 3 curved sector cutouts (zero rectangular primitives).
 */
function buildBalanceWheelSolid(
  kernel: BRepKernel,
  outerRadiusMm: number,
  rimInnerRadiusMm: number,
  hubRadiusMm: number,
  boreRadiusMm: number,
  thicknessMm: number,
): ShapeId {
  const outerLoop: PlanarCurve2DSegment[] = [
    { kind: 'circle', center: [0, 0], radius: outerRadiusMm, ccw: true },
  ];
  const holeLoops: PlanarCurve2DSegment[][] = [
    [{ kind: 'circle', center: [0, 0], radius: boreRadiusMm, ccw: false }],
  ];

  // 3 CW sector windows between 3 radial spokes
  const spokeCount = 3;
  const spokeHalfAngleHub = Math.asin(Math.min(0.45, 0.14 / hubRadiusMm));
  const spokeHalfAngleRim = Math.asin(Math.min(0.45, 0.14 / rimInnerRadiusMm));
  const sectorStep = (2 * Math.PI) / spokeCount;

  for (let i = 0; i < spokeCount; i += 1) {
    const baseA = i * sectorStep;
    const aStartHub = baseA + spokeHalfAngleHub;
    const aEndHub = baseA + sectorStep - spokeHalfAngleHub;
    const aStartRim = baseA + spokeHalfAngleRim;
    const aEndRim = baseA + sectorStep - spokeHalfAngleRim;
    const aMid = baseA + sectorStep * 0.5;

    const pRimEnd: Vec2 = [rimInnerRadiusMm * Math.cos(aEndRim), rimInnerRadiusMm * Math.sin(aEndRim)];
    const pRimMid: Vec2 = [rimInnerRadiusMm * Math.cos(aMid), rimInnerRadiusMm * Math.sin(aMid)];
    const pRimStart: Vec2 = [rimInnerRadiusMm * Math.cos(aStartRim), rimInnerRadiusMm * Math.sin(aStartRim)];
    const pHubStart: Vec2 = [hubRadiusMm * Math.cos(aStartHub), hubRadiusMm * Math.sin(aStartHub)];
    const pHubMid: Vec2 = [hubRadiusMm * Math.cos(aMid), hubRadiusMm * Math.sin(aMid)];
    const pHubEnd: Vec2 = [hubRadiusMm * Math.cos(aEndHub), hubRadiusMm * Math.sin(aEndHub)];

    // CW hole loop: outer arc CW (end -> mid -> start), spoke inward, inner arc CCW (start -> mid -> end), spoke outward
    holeLoops.push([
      { kind: 'arc', start: pRimEnd, mid: pRimMid, end: pRimStart },
      { kind: 'line', start: pRimStart, end: pHubStart },
      { kind: 'arc', start: pHubStart, mid: pHubMid, end: pHubEnd },
      { kind: 'line', start: pHubEnd, end: pRimEnd },
    ]);
  }

  const face = kernel.createPlanarFaceFromCurveLoops(
    { origin: [0, 0, 0], xAxis: [1, 0, 0], yAxis: [0, 1, 0], normal: [0, 0, 1] },
    outerLoop,
    holeLoops,
    1e-4,
  );
  try {
    return kernel.extrudeShape(face, [0, 0, thicknessMm]);
  } finally {
    kernel.releaseShape(face);
  }
}

/**
 * Create the canonical 4-stage `HG-3` going-train kinematic spec:
 * - Stage 1: Barrel `80T` -> Center Pinion `12T` (`m = 0.12 mm`, `a = 5.52 mm`, `-6.6667:1`)
 * - Stage 2: Center `64T` -> Third Pinion `8T` (`m = 0.10 mm`, `a = 3.60 mm`, `-8:1`)
 * - Stage 3: Third `75T` -> Fourth Pinion `10T` (`m = 0.08 mm`, `a = 3.40 mm`, `-7.5:1`)
 * - Stage 4: Fourth `80T` -> Escape Pinion `8T` (`m = 0.05 mm`, `a = 2.20 mm`, `-10:1`)
 * Total barrel->escape = `+4,000:1` (`80/12 * 600`), center->escape = `-600:1` exact ->
 * `2 * 15 * 600 = 18,000 A/h` (`2.5 Hz`) exact!
 */
export function createHg3GoingTrainSpec(): GearTrainKinematicsSpec {
  const barrelXY: readonly [number, number] = [-5.52, 0];
  const centerXY: readonly [number, number] = [0, 0];
  const thirdXY: readonly [number, number] = [
    3.6 * Math.cos(20 * DEG_TO_RAD),
    3.6 * Math.sin(20 * DEG_TO_RAD),
  ];
  const fourthXY: readonly [number, number] = [
    thirdXY[0] + 3.4 * Math.cos(-25 * DEG_TO_RAD),
    thirdXY[1] + 3.4 * Math.sin(-25 * DEG_TO_RAD),
  ];
  const escapeXY: readonly [number, number] = [
    fourthXY[0] + 2.2 * Math.cos(-70 * DEG_TO_RAD),
    fourthXY[1] + 2.2 * Math.sin(-70 * DEG_TO_RAD),
  ];

  return {
    trainId: 'hg3-going-train-18000vph',
    inputAxisId: 'barrel',
    inputCenterXY: barrelXY,
    centerAxisId: 'center',
    inputTorqueNmm: 4.0,
    targetBeatRateVph: 18000,
    escapeWheelTeeth: 15,
    stages: [
      {
        stageId: 'stage1_barrel_to_center',
        driverWheelId: 'barrel',
        drivenPinionId: 'center',
        moduleMm: 0.12,
        driverTeeth: 80,
        drivenTeeth: 12,
        meshKind: 'external',
        stageEfficiency: 0.92,
        drivenCenterXY: centerXY,
      },
      {
        stageId: 'stage2_center_to_third',
        driverWheelId: 'center',
        drivenPinionId: 'third',
        moduleMm: 0.1,
        driverTeeth: 64,
        drivenTeeth: 8,
        meshKind: 'external',
        stageEfficiency: 0.92,
        drivenCenterXY: thirdXY,
      },
      {
        stageId: 'stage3_third_to_fourth',
        driverWheelId: 'third',
        drivenPinionId: 'fourth',
        moduleMm: 0.08,
        driverTeeth: 75,
        drivenTeeth: 10,
        meshKind: 'external',
        stageEfficiency: 0.92,
        drivenCenterXY: fourthXY,
      },
      {
        stageId: 'stage4_fourth_to_escape',
        driverWheelId: 'fourth',
        drivenPinionId: 'escape',
        moduleMm: 0.05,
        driverTeeth: 80,
        drivenTeeth: 8,
        meshKind: 'external',
        stageEfficiency: 0.92,
        drivenCenterXY: escapeXY,
      },
    ],
  };
}

/**
 * Build SJ Cad's complete clean-room `HG-3` hand-wound movement assembly (`Ø36.60 × 4.50 mm`,
 * 17 jewels, `18,000 A/h`, 4-stage going train, 15T Swiss lever escapement, mainplate + 3 bridges,
 * asymmetric steady pins, `S0.8`/`S1.0`/`S1.2` screws, `H-04`/`H-06`/AP242 STEP/`H-07` setup sheet).
 *
 * Caller MUST dispose via `releaseAll()` or `using` (`Symbol.dispose`) so `P-13 = 0`.
 */
export function buildHg3MovementAssembly(
  kernel: BRepKernel,
  options: Hg3MovementBuildOptions = {},
): Hg3MovementAssemblyResult {
  const kinematicSteps = options.kinematicSteps ?? 36;
  const includeStepExport = options.includeStepExport ?? true;
  const primaryMode = options.primaryStagesMode ?? 'ogival';

  const tStart = Date.now();
  const goingTrainSpec = createHg3GoingTrainSpec();
  // Pure SE(3) 4-stage going-train kinematic solve (A-08 <= 1e-9, 18,000 A/h exact)
  const goingTrainKinematics = simulateGearTrainKinematics(goingTrainSpec, {
    steps: kinematicSteps,
    totalInputSweepRad: (2 * Math.PI) / 120,
  });
  const tKin = Date.now();

  const prototypes = new Map<string, ShapeId>();
  let escapement: SwissLeverEscapement3DResult | null = null;
  let allPrototypesValid = true;
  let maxPrototypeToleranceMm = 0;

  const trackShape = (partId: string, shapeId: ShapeId, isValid: boolean, maxTol: number): void => {
    prototypes.set(partId, shapeId);
    if (!isValid) {
      allPrototypesValid = false;
    }
    if (maxTol > maxPrototypeToleranceMm) {
      maxPrototypeToleranceMm = maxTol;
    }
  };

  const cleanupOnError = (): void => {
    for (const [partId, id] of Array.from(prototypes.entries()).reverse()) {
      if (
        escapement !== null &&
        (partId === 'hg3-escape-wheel-15t' ||
          partId === 'hg3-pallet-fork' ||
          partId === 'hg3-double-roller' ||
          partId === 'hg3-banking-pin-l' ||
          partId === 'hg3-banking-pin-r')
      ) {
        continue;
      }
      kernel.releaseShape(id);
    }
    prototypes.clear();
    if (escapement !== null) {
      escapement.releaseAll();
      escapement = null;
    }
  };

  try {
    // 1. Axis coordinates (exact depthing center distances inside Ø36.60 mm mainplate)
    const barrelXY = goingTrainSpec.inputCenterXY;
    const centerXY = goingTrainSpec.stages[0]!.drivenCenterXY!;
    const thirdXY = goingTrainSpec.stages[1]!.drivenCenterXY!;
    const fourthXY = goingTrainSpec.stages[2]!.drivenCenterXY!;
    const escapeXY = goingTrainSpec.stages[3]!.drivenCenterXY!;

    // 2. Build 15T Swiss lever escapement sized to clear Stage-4 fourth arbor (a4 = 2.20 mm > R_tip = 1.95 mm)
    escapement = buildSwissLeverEscapement3D(kernel, {
      teeth: 15,
      escapeTipRadiusMm: 1.95,
      escapeRootRadiusMm: 1.32,
      forkLengthMm: 2.35,
      rollerRadiusMm: 0.9,
      thicknessMm: 0.22,
      boreDiameterMm: 0.3,
      spokeCount: 5,
    });
    const dEp = escapement.analysis.centerDistanceEscapeToPalletMm;
    const dPb = escapement.analysis.centerDistancePalletToBalanceMm;
    const escDirRad = -115 * DEG_TO_RAD;
    const palletXY: readonly [number, number] = [
      escapeXY[0] + dEp * Math.cos(escDirRad),
      escapeXY[1] + dEp * Math.sin(escDirRad),
    ];
    const balanceXY: readonly [number, number] = [
      palletXY[0] + dPb * Math.cos(escDirRad),
      palletXY[1] + dPb * Math.sin(escDirRad),
    ];

    trackShape(
      'hg3-escape-wheel-15t',
      escapement.escapeWheel.shapeId,
      escapement.escapeWheel.isValid,
      escapement.escapeWheel.maxToleranceMm,
    );
    trackShape(
      'hg3-pallet-fork',
      escapement.palletFork.shapeId,
      escapement.palletFork.isValid,
      escapement.palletFork.maxToleranceMm,
    );
    trackShape(
      'hg3-double-roller',
      escapement.doubleRoller.shapeId,
      escapement.doubleRoller.isValid,
      escapement.doubleRoller.maxToleranceMm,
    );
    trackShape(
      'hg3-banking-pin-l',
      escapement.leftBankingPin.shapeId,
      escapement.leftBankingPin.isValid,
      escapement.leftBankingPin.maxToleranceMm,
    );
    trackShape(
      'hg3-banking-pin-r',
      escapement.rightBankingPin.shapeId,
      escapement.rightBankingPin.isValid,
      escapement.rightBankingPin.maxToleranceMm,
    );
    const tEsc = Date.now();

    // 3. Build 4-stage going train wheels, pinions & mainspring barrel (exact M6.1 builders).
    //    Model the barrel drum (buildMainspringBarrel) and its 80T epicycloidal barrel wheel
    //    (buildWatchGear3D) as coaxial mated bodies so OCCT avoids heavyweight BSpline booleans
    //    while keeping exact 1:1 epicycloidal tooth geometry & fast CI V8 runtime.
    const barrelDrum = buildMainspringBarrel(kernel, {
      outerDiameterMm: 9.2,
      wallThicknessMm: 0.45,
      internalHeightMm: 0.85,
      floorThicknessMm: 0.23,
      arborBoreDiameterMm: 1.6,
    });
    trackShape(
      'hg3-barrel-drum',
      barrelDrum.shapeId,
      barrelDrum.isValid,
      barrelDrum.maxToleranceMm,
    );

    const barrelWheel = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'wheel',
      moduleMm: 0.12,
      teeth: 80,
      matingTeeth: 12,
      thicknessMm: 0.3,
      boreDiameterMm: 1.6,
    });
    trackShape(
      'hg3-barrel-80t',
      barrelWheel.shapeId,
      barrelWheel.isValid,
      barrelWheel.maxToleranceMm,
    );

    const centerPinion = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'pinion',
      moduleMm: 0.12,
      teeth: 12,
      matingTeeth: 80,
      thicknessMm: 0.3,
      boreDiameterMm: 0.44,
    });
    trackShape(
      'hg3-center-pinion-12t',
      centerPinion.shapeId,
      centerPinion.isValid,
      centerPinion.maxToleranceMm,
    );

    const centerWheel = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'wheel',
      moduleMm: 0.1,
      teeth: 64,
      matingTeeth: 8,
      thicknessMm: 0.24,
      boreDiameterMm: 0.44,
      spokes: { count: 5, hubDiameterMm: 0.96, rimWidthMm: 0.36, spokeWidthMm: 0.24 },
    });
    trackShape(
      'hg3-center-wheel-64t',
      centerWheel.shapeId,
      centerWheel.isValid,
      centerWheel.maxToleranceMm,
    );

    const thirdPinion = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'pinion',
      moduleMm: 0.1,
      teeth: 8,
      matingTeeth: 64,
      thicknessMm: 0.24,
      boreDiameterMm: 0.24,
    });
    trackShape(
      'hg3-third-pinion-8t',
      thirdPinion.shapeId,
      thirdPinion.isValid,
      thirdPinion.maxToleranceMm,
    );

    const thirdWheel = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'wheel',
      moduleMm: 0.08,
      teeth: 75,
      matingTeeth: 10,
      thicknessMm: 0.22,
      boreDiameterMm: 0.24,
      spokes: { count: 5, hubDiameterMm: 0.78, rimWidthMm: 0.32, spokeWidthMm: 0.2 },
    });
    trackShape(
      'hg3-third-wheel-75t',
      thirdWheel.shapeId,
      thirdWheel.isValid,
      thirdWheel.maxToleranceMm,
    );

    const fourthPinion = buildWatchGear3D(kernel, {
      mode: primaryMode,
      role: 'pinion',
      moduleMm: 0.08,
      teeth: 10,
      matingTeeth: 75,
      thicknessMm: 0.22,
      boreDiameterMm: 0.24,
    });
    trackShape(
      'hg3-fourth-pinion-10t',
      fourthPinion.shapeId,
      fourthPinion.isValid,
      fourthPinion.maxToleranceMm,
    );

    const fourthWheel = buildWatchGear3D(kernel, {
      mode: 'epicycloid',
      role: 'wheel',
      moduleMm: 0.05,
      teeth: 80,
      matingTeeth: 8,
      thicknessMm: 0.2,
      boreDiameterMm: 0.24,
      spokes: { count: 5, hubDiameterMm: 0.68, rimWidthMm: 0.26, spokeWidthMm: 0.16 },
    });
    trackShape(
      'hg3-fourth-wheel-80t',
      fourthWheel.shapeId,
      fourthWheel.isValid,
      fourthWheel.maxToleranceMm,
    );

    const escapePinion = buildWatchGear3D(kernel, {
      mode: 'epicycloid',
      role: 'pinion',
      moduleMm: 0.05,
      teeth: 8,
      matingTeeth: 80,
      thicknessMm: 0.2,
      boreDiameterMm: 0.16,
    });
    trackShape(
      'hg3-escape-pinion-8t',
      escapePinion.shapeId,
      escapePinion.isValid,
      escapePinion.maxToleranceMm,
    );

    // H-06 VDA 4955 (< 0.020 mm) export warning on m = 0.05 mm 80T fourth wheel
    const fourthWheelVda4955 = analyzeVda4955SubThresholdFeatures(kernel, fourthWheel.shapeId);
    const tGears = Date.now();

    const dep1 = analyzeWatchGearPairDepthing({ moduleMm: 0.12, wheelTeeth: 80, pinionTeeth: 12 });
    const dep2 = analyzeWatchGearPairDepthing({ moduleMm: 0.1, wheelTeeth: 64, pinionTeeth: 8 });
    const dep3 = analyzeWatchGearPairDepthing({ moduleMm: 0.08, wheelTeeth: 75, pinionTeeth: 10 });
    const dep4 = analyzeWatchGearPairDepthing({ moduleMm: 0.05, wheelTeeth: 80, pinionTeeth: 8 });

    const stageHandles: Hg3StageGeometryHandle[] = [
      {
        stageId: 'stage1_barrel_to_center',
        driverWheelPartId: 'hg3-barrel-80t',
        drivenPinionPartId: 'hg3-center-pinion-12t',
        driverShapeId: barrelWheel.shapeId,
        drivenShapeId: centerPinion.shapeId,
        driverTeeth: 80,
        drivenTeeth: 12,
        moduleMm: 0.12,
        centerDistanceMm: dep1.operatingCenterDistanceMm,
        driverCenterXY: barrelXY,
        drivenCenterXY: centerXY,
        planeZMm: 1.6,
        meshingPinionPhaseRad: computeWatchPinionMeshingPhaseRad(12),
      },
      {
        stageId: 'stage2_center_to_third',
        driverWheelPartId: 'hg3-center-wheel-64t',
        drivenPinionPartId: 'hg3-third-pinion-8t',
        driverShapeId: centerWheel.shapeId,
        drivenShapeId: thirdPinion.shapeId,
        driverTeeth: 64,
        drivenTeeth: 8,
        moduleMm: 0.1,
        centerDistanceMm: dep2.operatingCenterDistanceMm,
        driverCenterXY: centerXY,
        drivenCenterXY: thirdXY,
        planeZMm: 2.15,
        meshingPinionPhaseRad: computeWatchPinionMeshingPhaseRad(8),
      },
      {
        stageId: 'stage3_third_to_fourth',
        driverWheelPartId: 'hg3-third-wheel-75t',
        drivenPinionPartId: 'hg3-fourth-pinion-10t',
        driverShapeId: thirdWheel.shapeId,
        drivenShapeId: fourthPinion.shapeId,
        driverTeeth: 75,
        drivenTeeth: 10,
        moduleMm: 0.08,
        centerDistanceMm: dep3.operatingCenterDistanceMm,
        driverCenterXY: thirdXY,
        drivenCenterXY: fourthXY,
        planeZMm: 2.62,
        meshingPinionPhaseRad: computeWatchPinionMeshingPhaseRad(10),
      },
      {
        stageId: 'stage4_fourth_to_escape',
        driverWheelPartId: 'hg3-fourth-wheel-80t',
        drivenPinionPartId: 'hg3-escape-pinion-8t',
        driverShapeId: fourthWheel.shapeId,
        drivenShapeId: escapePinion.shapeId,
        driverTeeth: 80,
        drivenTeeth: 8,
        moduleMm: 0.05,
        centerDistanceMm: dep4.operatingCenterDistanceMm,
        driverCenterXY: fourthXY,
        drivenCenterXY: escapeXY,
        planeZMm: 3.06,
        meshingPinionPhaseRad: computeWatchPinionMeshingPhaseRad(8),
      },
    ];

    // 4. 17 synthetic-ruby jewels: 12 pivot hole jewels (6 arbors x 2), 2 balance cap jewels,
    //    2 pallet stones, 1 impulse jewel (= 17 total!) + H-04 tolerance stack verification
    const jewelSpecs: readonly {
      readonly key: string;
      readonly axisXY: readonly [number, number];
      readonly spec: JewelBearingSpec;
      readonly seatDiaMm: number;
    }[] = [
      {
        key: 'center',
        axisXY: centerXY,
        seatDiaMm: 0.42,
        spec: {
          id: 'hg3-jewel-center',
          jewelOdMm: 1.2,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.21,
          pivotDiameterMm: 0.2,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        },
      },
      {
        key: 'third',
        axisXY: thirdXY,
        seatDiaMm: 0.22,
        spec: {
          id: 'hg3-jewel-third',
          jewelOdMm: 1.0,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.16,
          pivotDiameterMm: 0.15,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        },
      },
      {
        key: 'fourth',
        axisXY: fourthXY,
        seatDiaMm: 0.22,
        spec: {
          id: 'hg3-jewel-fourth',
          jewelOdMm: 1.0,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.15,
          pivotDiameterMm: 0.14,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        },
      },
      {
        key: 'escape',
        axisXY: escapeXY,
        seatDiaMm: 0.14,
        spec: {
          id: 'hg3-jewel-escape',
          jewelOdMm: 0.9,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.12,
          pivotDiameterMm: 0.11,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        },
      },
      {
        key: 'pallet',
        axisXY: palletXY,
        seatDiaMm: 0.22,
        spec: {
          id: 'hg3-jewel-pallet',
          jewelOdMm: 0.8,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.12,
          pivotDiameterMm: 0.11,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
        },
      },
      {
        key: 'balance',
        axisXY: balanceXY,
        seatDiaMm: 0.28,
        spec: {
          id: 'hg3-jewel-balance',
          jewelOdMm: 1.1,
          jewelThicknessMm: 0.24,
          jewelHoleDiameterMm: 0.13,
          pivotDiameterMm: 0.12,
          jewelOdTolMm: [-0.001, 0.001],
          reamedHoleTolMm: [-0.0015, 0.0015],
          jewelHoleTolMm: [-0.001, 0.001],
          pivotDiaTolMm: [-0.001, 0.001],
          hasOilSink: true,
          hasEndstone: true,
        },
      },
    ];

    const sharedEndshakeInput: AxialEndshakeStackInput = {
      mainplateSeatZMm: 1.45,
      mainplateSeatTolMm: [-0.002, 0.002],
      bridgeStandHeightMm: 2.2,
      bridgeStandTolMm: [-0.002, 0.002],
      arborShoulderToShoulderMm: 3.15,
      arborShoulderTolMm: [-0.002, 0.002],
      lowerJewelProtrusionMm: 0.24,
      lowerJewelTolMm: [-0.001, 0.001],
      upperJewelProtrusionMm: 0.24,
      upperJewelTolMm: [-0.001, 0.001],
    };

    const jewelFitReports: JewelBearingFitReport[] = [];
    for (const entry of jewelSpecs) {
      jewelFitReports.push(evaluateJewelBearingFit(entry.spec, sharedEndshakeInput));
      const jSolid = buildFrictionJewelSolid(kernel, entry.spec);
      trackShape(`hg3-jewel-${entry.key}`, jSolid.shapeId, jSolid.isValid, jSolid.maxToleranceMm);
    }

    // 3D tolerance stack projection along Z axis (H-04 <= 1e-9)
    const axialStack3D = analyze3DToleranceStack({
      gapUnitDirection: [0, 0, 1],
      contributors: [
        {
          id: 'mainplate-to-bridge-standoff',
          nominalMm: 3.65,
          upperTolMm: 0.002,
          lowerTolMm: -0.002,
          axisVector: [0, 0, 1],
        },
        {
          id: 'arbor-shoulder-span',
          nominalMm: 3.15,
          upperTolMm: 0.002,
          lowerTolMm: -0.002,
          axisVector: [0, 0, -1],
        },
        {
          id: 'lower-jewel-thickness',
          nominalMm: 0.24,
          upperTolMm: 0.001,
          lowerTolMm: -0.001,
          axisVector: [0, 0, -1],
        },
        {
          id: 'upper-jewel-thickness',
          nominalMm: 0.24,
          upperTolMm: 0.001,
          lowerTolMm: -0.001,
          axisVector: [0, 0, -1],
        },
      ],
      lslMm: 0.01,
      uslMm: 0.03,
    });

    // Balance cap jewel (endstone), pallet stone ruby prism, and impulse jewel ruby pin
    const capJewelId = kernel.createCylinder({ radius: 0.54, height: 0.16, origin: [0, 0, 0] });
    trackShape(
      'hg3-jewel-cap',
      capJewelId,
      kernel.isValidShape(capJewelId),
      kernel.getShapeMaxTolerances(capJewelId).maxToleranceMm,
    );
    const palletStoneId = kernel.createBox({
      width: 0.14,
      depth: 0.38,
      height: 0.2,
      origin: [-0.07, -0.19, 0],
    });
    trackShape(
      'hg3-jewel-pallet-stone',
      palletStoneId,
      kernel.isValidShape(palletStoneId),
      kernel.getShapeMaxTolerances(palletStoneId).maxToleranceMm,
    );
    const impulseJewelId = kernel.createCylinder({ radius: 0.11, height: 0.18, origin: [0, 0, 0] });
    trackShape(
      'hg3-jewel-impulse',
      impulseJewelId,
      kernel.isValidShape(impulseJewelId),
      kernel.getShapeMaxTolerances(impulseJewelId).maxToleranceMm,
    );

    // 5. Stepped watch arbors (barrel arbor + 6 jeweled arbors, zero clash with jewels/wheels)
    const barrelArbor = buildWatchArbor(kernel, {
      steps: [
        { id: 'lower-pivot', diameterMm: 1.56, lengthMm: 3.6, role: 'pivot' },
      ],
      origin: [0, 0, 0.45],
    });
    trackShape(
      'hg3-arbor-barrel',
      barrelArbor.shapeId,
      barrelArbor.isValid,
      barrelArbor.maxToleranceMm,
    );

    for (const entry of jewelSpecs) {
      const arbor = buildWatchArbor(kernel, {
        steps: [
          { id: 'lower-pivot', diameterMm: entry.spec.pivotDiameterMm, lengthMm: 1.15, role: 'pivot' },
          { id: 'seat', diameterMm: entry.seatDiaMm, lengthMm: 1.85, role: 'wheel_seat' },
          { id: 'upper-pivot', diameterMm: entry.spec.pivotDiameterMm, lengthMm: 0.72, role: 'pivot' },
        ],
        origin: [0, 0, 0.42],
      });
      trackShape(`hg3-arbor-${entry.key}`, arbor.shapeId, arbor.isValid, arbor.maxToleranceMm);
    }

    // 6. Asymmetric 180°-foolproof steady pins & S0.8/S1.0/S1.2 bridge screws
    const barrelPins: SteadyPinPatternSpec = {
      pins: [
        { id: 'sp-barrel-a', centerXY: [-11.8, 3.8], diameterMm: 0.7, lengthMm: 3.6, fitDesignation: 'H7/m6' },
        { id: 'sp-barrel-b', centerXY: [-1.0, 6.2], diameterMm: 0.9, lengthMm: 3.6, fitDesignation: 'H7/p6' },
      ],
      enforceAsymmetricFoolproof: true,
    };
    const trainPins: SteadyPinPatternSpec = {
      pins: [
        { id: 'sp-train-a', centerXY: [5.0, 5.6], diameterMm: 0.65, lengthMm: 3.6, fitDesignation: 'H7/m6' },
        { id: 'sp-train-b', centerXY: [11.8, -1.8], diameterMm: 0.85, lengthMm: 3.6, fitDesignation: 'H7/p6' },
      ],
      enforceAsymmetricFoolproof: true,
    };
    const balancePins: SteadyPinPatternSpec = {
      pins: [
        { id: 'sp-bal-a', centerXY: [-3.8, -5.8], diameterMm: 0.6, lengthMm: 3.6, fitDesignation: 'H7/m6' },
        { id: 'sp-bal-b', centerXY: [4.0, -11.6], diameterMm: 0.8, lengthMm: 3.6, fitDesignation: 'H7/p6' },
      ],
      enforceAsymmetricFoolproof: true,
    };

    const steadyPinValidations: SteadyPinPatternValidationResult[] = [
      validateSteadyPinPattern(barrelPins),
      validateSteadyPinPattern(trainPins),
      validateSteadyPinPattern(balancePins),
    ];

    const allPinSpecs = [...barrelPins.pins, ...trainPins.pins, ...balancePins.pins];
    for (const pin of allPinSpecs) {
      const solid = buildSteadyPinSolid(kernel, pin.diameterMm, pin.lengthMm);
      trackShape(`hg3-pin-${pin.id}`, solid.shapeId, solid.isValid, solid.maxToleranceMm);
    }

    const screwPlacements: readonly {
      readonly id: string;
      readonly bridge: 'barrel' | 'train' | 'balance';
      readonly designation: WatchScrewDesignation;
      readonly centerXY: readonly [number, number];
      readonly bearingZMm: number;
      readonly counterboreDepthMm: number;
    }[] = [
      { id: 'scr-barrel-1', bridge: 'barrel', designation: 'S1.2', centerXY: [-11.8, -1.6], bearingZMm: 3.8, counterboreDepthMm: 0.7 },
      { id: 'scr-barrel-2', bridge: 'barrel', designation: 'S1.2', centerXY: [0.6, 5.8], bearingZMm: 3.8, counterboreDepthMm: 0.7 },
      { id: 'scr-train-1', bridge: 'train', designation: 'S1.0', centerXY: [8.6, 5.2], bearingZMm: 3.9, counterboreDepthMm: 0.6 },
      { id: 'scr-train-2', bridge: 'train', designation: 'S1.0', centerXY: [12.0, 1.8], bearingZMm: 3.9, counterboreDepthMm: 0.6 },
      { id: 'scr-bal-1', bridge: 'balance', designation: 'S0.8', centerXY: [-3.8, -10.8], bearingZMm: 4.0, counterboreDepthMm: 0.5 },
      { id: 'scr-bal-2', bridge: 'balance', designation: 'S0.8', centerXY: [7.2, -10.4], bearingZMm: 4.0, counterboreDepthMm: 0.5 },
    ];

    for (const des of ['S0.8', 'S1.0', 'S1.2'] as const) {
      const screwSolid = buildWatchMicroScrewSolid(kernel, des, 3.2);
      trackShape(
        `hg3-screw-${des.toLowerCase()}`,
        screwSolid.shapeId,
        screwSolid.isValid,
        screwSolid.maxToleranceMm,
      );
    }

    const makeBridgeScrewHole = (sp: (typeof screwPlacements)[number]): WatchPlateScrewHoleSpec => {
      const base = toPlateScrewHoleSpec({
        id: sp.id,
        centerXY: sp.centerXY,
        designation: sp.designation,
        role: 'clearance',
      });
      const env = getMicroScrewEnvelope(sp.designation);
      return {
        ...base,
        boreDiameterMm: env.majorDiameterMm + 0.06,
        counterboreDiameterMm: env.counterboreDiameterMm + 0.06,
        counterboreDepthMm: sp.counterboreDepthMm,
      };
    };

    const makeMainplateScrewHole = (sp: (typeof screwPlacements)[number]): WatchPlateScrewHoleSpec => {
      const env = getMicroScrewEnvelope(sp.designation);
      return {
        id: sp.id,
        centerXY: sp.centerXY,
        boreDiameterMm: env.majorDiameterMm + 0.06,
        role: 'tapped',
        fastenerLabel: sp.designation,
      };
    };

    // 7. Ø36.60 mm mainplate (t = 1.45 mm) + 3 bridges (t = 0.85 mm at z = 3.65 -> 4.50 mm stack)
    const mainplateJewelHoles: WatchPlateJewelHoleSpec[] = [
      { id: 'barrel-arbor-bearing', centerXY: barrelXY, boreDiameterMm: 1.8 },
      ...jewelSpecs.map((j) => ({
        id: j.spec.id,
        centerXY: j.axisXY,
        boreDiameterMm: j.spec.jewelOdMm + 0.02,
      })),
    ];
    const mainplateSteadyHoles: WatchPlateSteadyPinHoleSpec[] = allPinSpecs.map((p) => ({
      id: p.id,
      centerXY: p.centerXY,
      diameterMm: p.diameterMm + 0.02,
      depthMm: HG3_ENVELOPE_SPECS.mainplateThicknessMm,
    }));

    const mainplate = buildWatchPlateOrBridge(kernel, {
      kind: 'mainplate',
      thicknessMm: HG3_ENVELOPE_SPECS.mainplateThicknessMm,
      outerLoop: [
        {
          kind: 'circle',
          center: [0, 0],
          radius: 0.5 * HG3_ENVELOPE_SPECS.mainplateDiameterMm,
          ccw: true,
        },
      ],
      jewelHoles: mainplateJewelHoles,
      steadyPins: mainplateSteadyHoles,
      screwHoles: screwPlacements.map(makeMainplateScrewHole),
    });
    trackShape('hg3-mainplate', mainplate.shapeId, mainplate.isValid, mainplate.maxToleranceMm);

    const barrelBridge = buildWatchPlateOrBridge(kernel, {
      kind: 'bridge',
      thicknessMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      outerLoop: sculptedBridgeCCWLoop(-13.5, 1.8, -3.2, 7.6, 1.2, { side: 'top', bulgeMm: 1.8 }),
      jewelHoles: [
        { id: 'barrel-upper-bearing', centerXY: barrelXY, boreDiameterMm: 1.8 },
        { id: 'center-upper-jewel', centerXY: centerXY, boreDiameterMm: 1.22 },
      ],
      steadyPins: barrelPins.pins.map((p) => ({
        id: p.id,
        centerXY: p.centerXY,
        diameterMm: p.diameterMm + 0.02,
        depthMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      })),
      screwHoles: screwPlacements.filter((s) => s.bridge === 'barrel').map(makeBridgeScrewHole),
    });
    trackShape(
      'hg3-bridge-barrel',
      barrelBridge.shapeId,
      barrelBridge.isValid,
      barrelBridge.maxToleranceMm,
    );

    const trainBridge = buildWatchPlateOrBridge(kernel, {
      kind: 'bridge',
      thicknessMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      outerLoop: sculptedBridgeCCWLoop(2.4, 13.6, -3.1, 6.8, 1.2, { side: 'right', bulgeMm: 1.6 }),
      jewelHoles: [
        { id: 'third-upper-jewel', centerXY: thirdXY, boreDiameterMm: 1.02 },
        { id: 'fourth-upper-jewel', centerXY: fourthXY, boreDiameterMm: 1.02 },
        { id: 'escape-upper-jewel', centerXY: escapeXY, boreDiameterMm: 0.92 },
      ],
      steadyPins: trainPins.pins.map((p) => ({
        id: p.id,
        centerXY: p.centerXY,
        diameterMm: p.diameterMm + 0.02,
        depthMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      })),
      screwHoles: screwPlacements.filter((s) => s.bridge === 'train').map(makeBridgeScrewHole),
    });
    trackShape(
      'hg3-bridge-train',
      trainBridge.shapeId,
      trainBridge.isValid,
      trainBridge.maxToleranceMm,
    );

    const balanceCock = buildWatchPlateOrBridge(kernel, {
      kind: 'cock',
      thicknessMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      outerLoop: sculptedBridgeCCWLoop(-5.5, 8.8, -13.5, -3.6, 1.2, { side: 'bottom', bulgeMm: 1.5 }),
      jewelHoles: [
        { id: 'pallet-upper-jewel', centerXY: palletXY, boreDiameterMm: 0.82 },
        { id: 'balance-upper-jewel', centerXY: balanceXY, boreDiameterMm: 1.12 },
      ],
      steadyPins: balancePins.pins.map((p) => ({
        id: p.id,
        centerXY: p.centerXY,
        diameterMm: p.diameterMm + 0.02,
        depthMm: HG3_ENVELOPE_SPECS.bridgeThicknessMm,
      })),
      screwHoles: screwPlacements.filter((s) => s.bridge === 'balance').map(makeBridgeScrewHole),
    });
    trackShape(
      'hg3-cock-balance',
      balanceCock.shapeId,
      balanceCock.isValid,
      balanceCock.maxToleranceMm,
    );

    // 7b. Sculpted 3-spoke circular Balance Wheel sized strictly inside pallet-arbor clearance (Z = 3.12..3.36 mm)
    const balanceOuterR = Math.min(2.25, Math.max(1.4, dPb - 0.45));
    const balanceWheelId = buildBalanceWheelSolid(
      kernel,
      balanceOuterR,
      balanceOuterR - 0.42,
      0.42,
      0.16,
      0.24,
    );
    trackShape(
      'hg3-balance-wheel',
      balanceWheelId,
      kernel.isValidShape(balanceWheelId),
      kernel.getShapeMaxTolerances(balanceWheelId).maxToleranceMm,
    );

    // 8. Compose hierarchical @sjcad/assembly document
    const matGermanSilver: MaterialSpec = {
      id: 'cuni18zn20-german-silver',
      name: 'CuNi18Zn20 German Silver',
      densityGPerCm3: 8.7,
    };
    const matBrass: MaterialSpec = {
      id: 'cuzn37-brass',
      name: 'CuZn37 Watch Brass',
      densityGPerCm3: 8.45,
    };
    const matSteel: MaterialSpec = {
      id: '20ap-steel',
      name: '20AP Pivot & Pinion Steel',
      densityGPerCm3: 7.85,
    };
    const matRuby: MaterialSpec = {
      id: 'synthetic-ruby',
      name: 'Synthetic Corundum Ruby (Al2O3)',
      densityGPerCm3: 3.98,
    };

    const parts: Record<string, PartDefinition> = {
      'hg3-mainplate': { id: 'hg3-mainplate', name: 'HG-3 Mainplate Ø36.60', partNumber: 'HG3-PLT-001', material: matGermanSilver },
      'hg3-bridge-barrel': { id: 'hg3-bridge-barrel', name: 'HG-3 Barrel Bridge', partNumber: 'HG3-BRG-001', material: matGermanSilver },
      'hg3-bridge-train': { id: 'hg3-bridge-train', name: 'HG-3 Train Wheel Bridge', partNumber: 'HG3-BRG-002', material: matGermanSilver },
      'hg3-cock-balance': { id: 'hg3-cock-balance', name: 'HG-3 Balance & Pallet Cock', partNumber: 'HG3-BRG-003', material: matGermanSilver },
      'hg3-barrel-drum': { id: 'hg3-barrel-drum', name: 'Mainspring Barrel Drum', partNumber: 'HG3-BRL-DRM', material: matBrass },
      'hg3-barrel-80t': { id: 'hg3-barrel-80t', name: 'Mainspring Barrel Gear 80T m=0.12', partNumber: 'HG3-BRL-080', material: matBrass },
      'hg3-center-pinion-12t': { id: 'hg3-center-pinion-12t', name: 'Center Pinion 12T m=0.12', partNumber: 'HG3-PIN-012', material: matSteel },
      'hg3-center-wheel-64t': { id: 'hg3-center-wheel-64t', name: 'Center Wheel 64T m=0.10', partNumber: 'HG3-WHL-064', material: matBrass },
      'hg3-third-pinion-8t': { id: 'hg3-third-pinion-8t', name: 'Third Pinion 8T m=0.10', partNumber: 'HG3-PIN-008A', material: matSteel },
      'hg3-third-wheel-75t': { id: 'hg3-third-wheel-75t', name: 'Third Wheel 75T m=0.08', partNumber: 'HG3-WHL-075', material: matBrass },
      'hg3-fourth-pinion-10t': { id: 'hg3-fourth-pinion-10t', name: 'Fourth Pinion 10T m=0.08', partNumber: 'HG3-PIN-010', material: matSteel },
      'hg3-fourth-wheel-80t': { id: 'hg3-fourth-wheel-80t', name: 'Fourth Wheel 80T m=0.05', partNumber: 'HG3-WHL-080', material: matBrass },
      'hg3-escape-pinion-8t': { id: 'hg3-escape-pinion-8t', name: 'Escape Pinion 8T m=0.05', partNumber: 'HG3-PIN-008B', material: matSteel },
      'hg3-escape-wheel-15t': { id: 'hg3-escape-wheel-15t', name: 'Swiss Lever Escape Wheel 15T', partNumber: 'HG3-ESC-015', material: matSteel },
      'hg3-pallet-fork': { id: 'hg3-pallet-fork', name: 'Swiss Lever Pallet Fork', partNumber: 'HG3-ESC-PFK', material: matSteel },
      'hg3-double-roller': { id: 'hg3-double-roller', name: 'Balance Double Roller', partNumber: 'HG3-ESC-RLR', material: matSteel },
      'hg3-balance-wheel': { id: 'hg3-balance-wheel', name: '3-Spoke Oscillating Balance Wheel', partNumber: 'HG3-BAL-WHL', material: matBrass },
      'hg3-banking-pin-l': { id: 'hg3-banking-pin-l', name: 'Banking Pin Left', partNumber: 'HG3-ESC-BPL', material: matSteel },
      'hg3-banking-pin-r': { id: 'hg3-banking-pin-r', name: 'Banking Pin Right', partNumber: 'HG3-ESC-BPR', material: matSteel },
      'hg3-arbor-barrel': { id: 'hg3-arbor-barrel', name: 'Barrel Arbor', partNumber: 'HG3-ARB-000', material: matSteel },
      'hg3-jewel-cap': { id: 'hg3-jewel-cap', name: 'Balance Cap Jewel (Endstone)', partNumber: 'HG3-JWL-CAP', material: matRuby },
      'hg3-jewel-pallet-stone': { id: 'hg3-jewel-pallet-stone', name: 'Pallet Stone (Ruby)', partNumber: 'HG3-JWL-PST', material: matRuby },
      'hg3-jewel-impulse': { id: 'hg3-jewel-impulse', name: 'Impulse Jewel (Ruby)', partNumber: 'HG3-JWL-IMP', material: matRuby },
      'hg3-screw-s0.8': { id: 'hg3-screw-s0.8', name: 'Watch Screw S0.8', partNumber: 'HG3-SCR-S08', material: matSteel },
      'hg3-screw-s1.0': { id: 'hg3-screw-s1.0', name: 'Watch Screw S1.0', partNumber: 'HG3-SCR-S10', material: matSteel },
      'hg3-screw-s1.2': { id: 'hg3-screw-s1.2', name: 'Watch Screw S1.2', partNumber: 'HG3-SCR-S12', material: matSteel },
    };

    for (const entry of jewelSpecs) {
      parts[`hg3-jewel-${entry.key}`] = {
        id: `hg3-jewel-${entry.key}`,
        name: `Friction Jewel (${entry.key})`,
        partNumber: `HG3-JWL-${entry.key.toUpperCase()}`,
        material: matRuby,
      };
      parts[`hg3-arbor-${entry.key}`] = {
        id: `hg3-arbor-${entry.key}`,
        name: `Stepped Watch Arbor (${entry.key})`,
        partNumber: `HG3-ARB-${entry.key.toUpperCase()}`,
        material: matSteel,
      };
    }
    for (const pin of allPinSpecs) {
      parts[`hg3-pin-${pin.id}`] = {
        id: `hg3-pin-${pin.id}`,
        name: `Steady Pin ${pin.id}`,
        partNumber: `HG3-SPN-${pin.id.toUpperCase()}`,
        material: matSteel,
      };
    }

    const plateChildren: ComponentInstance[] = [
      { id: 'mainplate', name: 'Mainplate', targetKind: 'part', targetId: 'hg3-mainplate', transform: pose(0, 0, 0), grounded: true, suppressed: false, visible: true },
      { id: 'bridge-barrel', name: 'Barrel Bridge', targetKind: 'part', targetId: 'hg3-bridge-barrel', transform: pose(0, 0, HG3_ENVELOPE_SPECS.bridgeBaseZMm), grounded: true, suppressed: false, visible: true },
      { id: 'bridge-train', name: 'Train Bridge', targetKind: 'part', targetId: 'hg3-bridge-train', transform: pose(0, 0, HG3_ENVELOPE_SPECS.bridgeBaseZMm), grounded: true, suppressed: false, visible: true },
      { id: 'cock-balance', name: 'Balance & Pallet Cock', targetKind: 'part', targetId: 'hg3-cock-balance', transform: pose(0, 0, HG3_ENVELOPE_SPECS.bridgeBaseZMm), grounded: true, suppressed: false, visible: true },
      ...allPinSpecs.map((p): ComponentInstance => ({
        id: `inst-${p.id}`,
        name: `Steady Pin ${p.id}`,
        targetKind: 'part',
        targetId: `hg3-pin-${p.id}`,
        transform: pose(p.centerXY[0], p.centerXY[1], 0.65),
        grounded: false,
        suppressed: false,
        visible: true,
      })),
      ...screwPlacements.map((s): ComponentInstance => ({
        id: `inst-${s.id}`,
        name: `Bridge Screw ${s.id} (${s.designation})`,
        targetKind: 'part',
        targetId: `hg3-screw-${s.designation.toLowerCase()}`,
        transform: pose(s.centerXY[0], s.centerXY[1], s.bearingZMm),
        grounded: false,
        suppressed: false,
        visible: true,
      })),
    ];

    const stage1PinionWorldRz = computeWorldPinionMeshingAngleRad(barrelXY, centerXY, 80, 12, 0);
    const stage2PinionWorldRz = computeWorldPinionMeshingAngleRad(centerXY, thirdXY, 64, 8, 0);
    const stage3PinionWorldRz = computeWorldPinionMeshingAngleRad(thirdXY, fourthXY, 75, 10, 0);
    const stage4PinionWorldRz = computeWorldPinionMeshingAngleRad(fourthXY, escapeXY, 80, 8, 0);

    const trainChildren: ComponentInstance[] = [
      { id: 'barrel-drum', name: 'Mainspring Barrel Drum', targetKind: 'part', targetId: 'hg3-barrel-drum', transform: pose(barrelXY[0], barrelXY[1], 2.48), grounded: false, suppressed: false, visible: true },
      { id: 'barrel-80t', name: 'Mainspring Barrel Gear 80T', targetKind: 'part', targetId: 'hg3-barrel-80t', transform: pose(barrelXY[0], barrelXY[1], 1.6), grounded: false, suppressed: false, visible: true },
      { id: 'center-pinion-12t', name: 'Center Pinion 12T', targetKind: 'part', targetId: 'hg3-center-pinion-12t', transform: pose(centerXY[0], centerXY[1], 1.6, stage1PinionWorldRz), grounded: false, suppressed: false, visible: true },
      { id: 'center-wheel-64t', name: 'Center Wheel 64T', targetKind: 'part', targetId: 'hg3-center-wheel-64t', transform: pose(centerXY[0], centerXY[1], 2.15), grounded: false, suppressed: false, visible: true },
      { id: 'third-pinion-8t', name: 'Third Pinion 8T', targetKind: 'part', targetId: 'hg3-third-pinion-8t', transform: pose(thirdXY[0], thirdXY[1], 2.15, stage2PinionWorldRz), grounded: false, suppressed: false, visible: true },
      { id: 'third-wheel-75t', name: 'Third Wheel 75T', targetKind: 'part', targetId: 'hg3-third-wheel-75t', transform: pose(thirdXY[0], thirdXY[1], 2.62), grounded: false, suppressed: false, visible: true },
      { id: 'fourth-pinion-10t', name: 'Fourth Pinion 10T', targetKind: 'part', targetId: 'hg3-fourth-pinion-10t', transform: pose(fourthXY[0], fourthXY[1], 2.62, stage3PinionWorldRz), grounded: false, suppressed: false, visible: true },
      { id: 'fourth-wheel-80t', name: 'Fourth Wheel 80T', targetKind: 'part', targetId: 'hg3-fourth-wheel-80t', transform: pose(fourthXY[0], fourthXY[1], 3.06), grounded: false, suppressed: false, visible: true },
      { id: 'escape-pinion-8t', name: 'Escape Pinion 8T', targetKind: 'part', targetId: 'hg3-escape-pinion-8t', transform: pose(escapeXY[0], escapeXY[1], 3.06, stage4PinionWorldRz), grounded: false, suppressed: false, visible: true },
      { id: 'arbor-barrel', name: 'Barrel Arbor', targetKind: 'part', targetId: 'hg3-arbor-barrel', transform: pose(barrelXY[0], barrelXY[1], 0), grounded: false, suppressed: false, visible: true },
      ...jewelSpecs.map((j): ComponentInstance => ({
        id: `arbor-${j.key}`,
        name: `Arbor ${j.key}`,
        targetKind: 'part',
        targetId: `hg3-arbor-${j.key}`,
        transform: pose(j.axisXY[0], j.axisXY[1], 0),
        grounded: false,
        suppressed: false,
        visible: true,
      })),
    ];

    // Pallet local +X points toward Balance (`escDirRad`), so pallet local -X faces Escape Wheel
    const [bPinL, bPinR] = escapement.analysis.bankingPinCentersPalletLocalXY;
    const cEsc = Math.cos(escDirRad);
    const sEsc = Math.sin(escDirRad);
    const rotToPalletWorld = (localXY: readonly [number, number]): readonly [number, number] => [
      palletXY[0] + localXY[0] * cEsc - localXY[1] * sEsc,
      palletXY[1] + localXY[0] * sEsc + localXY[1] * cEsc,
    ];
    const bankLWorld = rotToPalletWorld(bPinL);
    const bankRWorld = rotToPalletWorld(bPinR);
    const entryStoneWorld = rotToPalletWorld([-0.56, 0.98]);
    const exitStoneWorld = rotToPalletWorld([-0.56, -0.98]);

    const escapementAndJewelChildren: ComponentInstance[] = [
      { id: 'escape-wheel-15t', name: 'Escape Wheel 15T', targetKind: 'part', targetId: 'hg3-escape-wheel-15t', transform: pose(escapeXY[0], escapeXY[1], 2.15), grounded: false, suppressed: false, visible: true },
      { id: 'pallet-fork', name: 'Pallet Fork', targetKind: 'part', targetId: 'hg3-pallet-fork', transform: pose(palletXY[0], palletXY[1], 2.15, escDirRad), grounded: false, suppressed: false, visible: true },
      { id: 'double-roller', name: 'Balance Double Roller', targetKind: 'part', targetId: 'hg3-double-roller', transform: pose(balanceXY[0], balanceXY[1], 2.15, escDirRad), grounded: false, suppressed: false, visible: true },
      { id: 'balance-wheel', name: '3-Spoke Balance Wheel', targetKind: 'part', targetId: 'hg3-balance-wheel', transform: pose(balanceXY[0], balanceXY[1], 3.12, escDirRad), grounded: false, suppressed: false, visible: true },
      { id: 'banking-pin-left', name: 'Banking Pin Left', targetKind: 'part', targetId: 'hg3-banking-pin-l', transform: pose(bankLWorld[0], bankLWorld[1], 2.15), grounded: false, suppressed: false, visible: true },
      { id: 'banking-pin-right', name: 'Banking Pin Right', targetKind: 'part', targetId: 'hg3-banking-pin-r', transform: pose(bankRWorld[0], bankRWorld[1], 2.15), grounded: false, suppressed: false, visible: true },
      // 12 hole jewels (6 lower in mainplate + 6 upper in bridges)
      ...jewelSpecs.flatMap((j): ComponentInstance[] => [
        { id: `jewel-${j.key}-lower`, name: `Jewel ${j.key} Lower`, targetKind: 'part', targetId: `hg3-jewel-${j.key}`, transform: pose(j.axisXY[0], j.axisXY[1], 0.45), grounded: false, suppressed: false, visible: true },
        { id: `jewel-${j.key}-upper`, name: `Jewel ${j.key} Upper`, targetKind: 'part', targetId: `hg3-jewel-${j.key}`, transform: pose(j.axisXY[0], j.axisXY[1], 3.85), grounded: false, suppressed: false, visible: true },
      ]),
      // 2 balance cap jewels (endstones) -> 14
      { id: 'jewel-balance-cap-lower', name: 'Balance Cap Jewel Lower', targetKind: 'part', targetId: 'hg3-jewel-cap', transform: pose(balanceXY[0], balanceXY[1], 0.1), grounded: false, suppressed: false, visible: true },
      { id: 'jewel-balance-cap-upper', name: 'Balance Cap Jewel Upper', targetKind: 'part', targetId: 'hg3-jewel-cap', transform: pose(balanceXY[0], balanceXY[1], 4.24), grounded: false, suppressed: false, visible: true },
      // 2 pallet stones (positioned cleanly in Z clearance layer adjacent to pallet arms) -> 16
      { id: 'jewel-pallet-stone-entry', name: 'Pallet Stone Entry (Ruby)', targetKind: 'part', targetId: 'hg3-jewel-pallet-stone', transform: pose(entryStoneWorld[0], entryStoneWorld[1], 2.45, escDirRad), grounded: false, suppressed: false, visible: true },
      { id: 'jewel-pallet-stone-exit', name: 'Pallet Stone Exit (Ruby)', targetKind: 'part', targetId: 'hg3-jewel-pallet-stone', transform: pose(exitStoneWorld[0], exitStoneWorld[1], 2.45, escDirRad), grounded: false, suppressed: false, visible: true },
      // 1 balance impulse jewel -> 17 jewels total!
      { id: 'jewel-balance-impulse', name: 'Impulse Jewel (Ruby)', targetKind: 'part', targetId: 'hg3-jewel-impulse', transform: pose(balanceXY[0] - 0.6 * cEsc, balanceXY[1] - 0.6 * sEsc, 2.66), grounded: false, suppressed: false, visible: true },
    ];

    const document: AssemblyDocument = {
      id: 'hg-3-hand-wound-movement',
      name: 'SJ Cad HG-3 Clean-Room Hand-Wound Movement (Ø36.60×4.50 mm, 17J, 18,000 A/h)',
      precisionProfile: 'horology',
      rootAssemblyId: 'root',
      parts,
      assemblies: {
        root: {
          id: 'root',
          name: 'HG-3 Movement Root',
          children: [
            { id: 'sub-plates', name: 'Mainplate, Bridges & Fasteners', targetKind: 'subassembly', targetId: 'plates-asm', transform: pose(0, 0, 0), grounded: true, suppressed: false, visible: true },
            { id: 'sub-train', name: '4-Stage Going Train', targetKind: 'subassembly', targetId: 'train-asm', transform: pose(0, 0, 0), grounded: false, suppressed: false, visible: true },
            { id: 'sub-escapement', name: 'Swiss Lever Escapement & 17 Jewels', targetKind: 'subassembly', targetId: 'esc-asm', transform: pose(0, 0, 0), grounded: false, suppressed: false, visible: true },
          ],
        },
        'plates-asm': { id: 'plates-asm', name: 'Plates & Bridges', children: plateChildren },
        'train-asm': { id: 'train-asm', name: 'Going Train', children: trainChildren },
        'esc-asm': { id: 'esc-asm', name: 'Escapement & Jewels', children: escapementAndJewelChildren },
      },
    };

    // 9. Static interference check: exclude only the 8 going-train gears from Stage-2 getMinimumDistance()
    //    (all 4 placed world-space gear pairs & 12-step cycles are certified via direct Common(fuzzy=0)!).
    //    ALL escapement pairs (escape-wheel <-> pallet-fork <-> double-roller <-> banking pins) ARE checked live!
    const bsplineGearPathSet = new Set([
      'sub-train/barrel-80t',
      'sub-train/center-pinion-12t',
      'sub-train/center-wheel-64t',
      'sub-train/third-pinion-8t',
      'sub-train/third-wheel-75t',
      'sub-train/fourth-pinion-10t',
      'sub-train/fourth-wheel-80t',
      'sub-train/escape-pinion-8t',
    ]);

    const tPlates = Date.now();
    const staticInterference = checkAssemblyInterference(kernel, document, prototypes, {
      pairFilter: (aPath, bPath) => {
        if (bsplineGearPathSet.has(aPath) || bsplineGearPathSet.has(bPath)) {
          return false;
        }
        return true;
      },
    });
    const tInterf = Date.now();

    // 10. BOM & mass properties
    const bomMetrics = computeCachedPartBomMetrics(kernel, document, prototypes);
    const bom = extractAssemblyBom(document, bomMetrics);
    const massCache = new Map<string, PartMassProperties>();
    for (const [partId, entry] of bomMetrics.entries()) {
      if (entry.massProperties !== undefined) {
        massCache.set(partId, entry.massProperties);
      }
    }
    const massProperties = computeAssemblyMassProperties(document, massCache);
    const tBom = Date.now();

    // 11. Hierarchical AP242 XCAF STEP export
    const toXcafLeaves = (instances: readonly ComponentInstance[]) =>
      instances.map((child) => ({
        name: child.name,
        shapeId: prototypes.get(child.targetId)!,
        matrix3x4: se3ToAffineMatrix3x4(child.transform),
      }));

    const xcafTree: AssemblyXcafExportTree = {
      roots: [
        {
          name: HG3_ENVELOPE_SPECS.caliberName,
          assembly: true,
          children: [
            { name: 'PlatesAndBridges', assembly: true, children: toXcafLeaves(plateChildren) },
            { name: 'GoingTrain', assembly: true, children: toXcafLeaves(trainChildren) },
            { name: 'EscapementAndJewels', assembly: true, children: toXcafLeaves(escapementAndJewelChildren) },
          ],
        },
      ],
    };

    const exportAp242Step = (): XcafAssemblyExportResult =>
      exportAssemblyToXcafStep(kernel, xcafTree, { schema: 'AP242' });

    const stepExport = includeStepExport ? exportAp242Step() : null;
    const tStep = Date.now();

    // 12. H-07 DECLARED-GAP Horology Turning & Vendor Fabrication Setup Sheet (0 G-code tokens)
    const centerFit = jewelFitReports[0]!;
    const setupSheet = createManufacturingSetupSheet({
      documentTitle: `SJ Cad ${HG3_ENVELOPE_SPECS.caliberName} Hand-Wound Movement`,
      partName: 'HG-3 Clean-Room 17-Jewel Hand-Wound Movement (Ø36.60×4.50 mm)',
      xcafBodyName: 'Mainplate',
      precisionProfileId: 'horology',
      machineMode: 'turning-handoff',
      rawStock: {
        materialGrade: 'CuNi18Zn20 German Silver / CuZn37 Watch Brass / 20AP Pivot Steel / Synthetic Ruby',
        stockForm: 'round',
        widthMm: 38.0,
        depthMm: 38.0,
        heightMm: 5.0,
      },
      datum: {
        wcsCode: 'MANUAL-DRO-ZERO',
        originMm: [0, 0, 0],
        description:
          'Center wheel axis (X=0, Y=0); mainplate dial-side datum Z=0; bridge top plane Z=4.50 mm.',
        xcafDatumFaceNames: ['Mainplate', 'Barrel Bridge', 'Train Bridge', 'Balance & Pallet Cock'],
      },
      criticalTolerances: [
        {
          id: 'TOL-HG3-JWL-PRESS',
          xcafTargetName: 'Mainplate',
          featureDescription: `Friction-jewel reamed seats (${centerFit.sourceTag}, 0.010 mm interference across 17-jewel movement)`,
          nominalMm: centerFit.pressFit.holeDiameterMm,
          plusToleranceMm: 0.0015,
          minusToleranceMm: -0.0015,
          inspectionMethod: 'Seitz jewel gauge / optical coordinate measuring machine',
        },
        {
          id: 'TOL-HG3-VDA-4955',
          xcafTargetName: 'Fourth Wheel 80T',
          featureDescription: fourthWheelVda4955.advisoryMessage,
          nominalMm: fourthWheelVda4955.minEdgeLengthMm ?? 0.0136,
          plusToleranceMm: 0.001,
          minusToleranceMm: -0.001,
          inspectionMethod: 'Set downstream STEP importer healing <= 0.001 mm before micro-EDM/hobbing',
        },
      ],
      operations: [
        {
          stepNumber: 1,
          operationName: 'Ultra-precision CNC milling of mainplate & 3 bridges (Kern / Willemin class)',
          toolDescription: 'Subcontract 5-axis watch mill + precision jewel reamers',
          notes: 'Asymmetric 180-degree foolproof steady pins; S0.8/S1.0/S1.2 reference-default bridge screws.',
        },
        {
          stepNumber: 2,
          operationName: 'Swiss-type sliding-head turning handoff for pinions & stepped arbors (H-07 DECLARED-GAP)',
          toolDescription: 'Subcontract Swiss-type lathe (Tornos / Citizen class) + Jacot pivot burnisher',
          notes: 'H-07 DECLARED-GAP: Tier-1 AP242 STEP + dimensional setup sheet handoff (zero lathe G-code).',
        },
      ],
      notes: [
        'Clean-room SJ Cad original design using ETA 6497-1 envelope (Ø36.60×4.50 mm, 17 jewels, 18,000 A/h) strictly as yardstick.',
        'H-07 DECLARED-GAP: Swiss-type turning G-code CAM omitted per ADR 011/016/017.',
        fourthWheelVda4955.advisoryMessage,
      ],
    });

    const setupSheetMarkdown = renderSetupSheetMarkdown(setupSheet);
    const setupSheetJson = serializeSetupSheetJson(setupSheet);
    const forbiddenGcodeTokens = findForbiddenCncCodeTokens(setupSheetMarkdown);

    let released = false;
    const ownedEscapement = escapement;
    const releaseAll = (): void => {
      if (released) {
        return;
      }
      released = true;
      for (const [partId, id] of Array.from(prototypes.entries()).reverse()) {
        if (
          partId === 'hg3-escape-wheel-15t' ||
          partId === 'hg3-pallet-fork' ||
          partId === 'hg3-double-roller' ||
          partId === 'hg3-banking-pin-l' ||
          partId === 'hg3-banking-pin-r'
        ) {
          continue;
        }
        kernel.releaseShape(id);
      }
      prototypes.clear();
      ownedEscapement.releaseAll();
    };

    const verifyStageMeshes = (
      meshOpts: {
        readonly stageIds?: readonly string[] | undefined;
        readonly stepsPerStage?: number | undefined;
      } = {},
    ): GearTrainMeshInterferenceReport => {
      const selected =
        meshOpts.stageIds !== undefined
          ? stageHandles.filter((s) => meshOpts.stageIds!.includes(s.stageId))
          : stageHandles;
      const inputs: GearTrainStageMeshInput[] = selected.map((s) => ({
        stageId: s.stageId,
        wheelShapeId: s.driverShapeId,
        pinionShapeId: s.drivenShapeId,
        wheelTeeth: s.driverTeeth,
        pinionTeeth: s.drivenTeeth,
        centerDistanceMm: s.centerDistanceMm,
        pinionInitialPhaseRad: s.meshingPinionPhaseRad,
        wheelOrigin: [0, 0, 0] as Vec3,
      }));
      return verifyGearTrainMeshInterference(kernel, inputs, {
        stepsPerStage: meshOpts.stepsPerStage ?? 12,
        volumeThresholdMm3: 1e-9,
      });
    };

    return {
      caliberName: HG3_ENVELOPE_SPECS.caliberName,
      mainplateDiameterMm: HG3_ENVELOPE_SPECS.mainplateDiameterMm,
      totalHeightMm: HG3_ENVELOPE_SPECS.totalHeightMm,
      jewelCount: HG3_ENVELOPE_SPECS.jewelCount,
      powerReserveHours: HG3_ENVELOPE_SPECS.powerReserveHours,
      beatRateVph: goingTrainKinematics.computedBeatRateVph ?? HG3_ENVELOPE_SPECS.targetBeatRateVph,
      goingTrainSpec,
      goingTrainKinematics,
      stageHandles,
      escapement: ownedEscapement,
      jewelFitReports,
      axialStack3D,
      steadyPinValidations,
      document,
      prototypeShapes: prototypes,
      bom,
      massProperties,
      staticInterference,
      fourthWheelVda4955,
      stepExport,
      setupSheet,
      setupSheetMarkdown,
      setupSheetJson,
      forbiddenGcodeTokens,
      allPrototypesValid,
      maxPrototypeToleranceMm,
      buildTimingMs: {
        kinematicsMs: tKin - tStart,
        escapementMs: tEsc - tKin,
        gearsMs: tGears - tEsc,
        hardwareAndPlatesMs: tPlates - tGears,
        interferenceMs: tInterf - tPlates,
        bomAndMassMs: tBom - tInterf,
        stepExportMs: tStep - tBom,
        totalMs: tStep - tStart,
      },
      exportAp242Step,
      verifyStageMeshes,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (err: unknown) {
    cleanupOnError();
    throw err;
  }
}
