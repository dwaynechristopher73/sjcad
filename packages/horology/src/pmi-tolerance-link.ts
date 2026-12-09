/**
 * Deterministic 3D PMI -> `H-04` Linear Tolerance Stack-Up Link (`EQ-HORO-009`).
 *
 * Converts validated ISO 1101 / ASME Y14.5 / ISO 10303-242 Feature Control Frames into
 * bilateral `H-04` stack-up contributors enforcing:
 * - Factor-of-2 diametral `Ø` radial `±t/2` & planar bilateral `±t/2` base half-band (`Trap C1`)
 * - Exact `MMC`/`LMC` radial bonus `|D_actual - D_MMC| / 2` or `(D_max - D_min) / 2`
 * - Strict `0` bonus on `RFS`, `flatness`, `circular-runout`, `total-runout`, and `concentricity`
 *   (ASME Y14.5-2009 §7.6.4)
 * - Exact delegation to read-only `analyzeToleranceStack` (`<= 1e-9 mm` across horology/machining/leather)
 */

import type { BoundingBox, PrecisionProfileId, Vec3 } from '@sjcad/kernel';
import {
  computeGdtBonusToleranceMm,
  computeGdtVirtualCondition,
  normalizeStepAp242PmiPayload,
  validateGdtFeatureControlFrame,
  type GdtCharacteristicId,
  type GdtFeatureControlFrameSpec,
  type GdtFeatureOfSizeSpec,
  type GdtMaterialModifier,
  type StepAp242PmiPayload,
  type StepPmiFrameSpec,
} from '@sjcad/interchange';
import { HorologyMathError } from './iso-286.js';
import {
  analyzeToleranceStack,
  type ToleranceContributor,
  type ToleranceDistribution,
  type ToleranceStackAnalysis,
} from './tolerance-stack.js';

export type PmiBonusEvaluationMode = 'at-actual' | 'worst-case-max' | 'none';
export type PmiConversionKind = 'diametral-radial-half' | 'planar-bilateral-half';

/** Structurally compatible view of `Pmi3DCalloutAnchor` avoiding barrel coupling in Track B. */
export interface Pmi3DCalloutAnchorLike {
  readonly id: string;
  readonly characteristic: GdtCharacteristicId;
  readonly toleranceMm: number;
  readonly diameterZone: boolean;
  readonly modifier: GdtMaterialModifier;
  readonly outwardNormal: Vec3;
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
}

/** Structurally compatible view of `Pmi3DAnnotationScene` (`0` casts required once barreled). */
export interface Pmi3DAnnotationSceneLike {
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly boundingBoxMm: BoundingBox;
  readonly callouts: readonly Pmi3DCalloutAnchorLike[];
  readonly stepPmiPayload: StepAp242PmiPayload;
}

/** Per-frame stack-up loop binding connecting one 3D PMI FCF to an H-04 tolerance chain. */
export interface PmiToleranceLinkBinding {
  readonly frameId: string;
  readonly label?: string | undefined;
  /** Nominal linear dimension along the loop axis in canonical mm (defaults to 0 for pure geometric shift). */
  readonly nominalMm: number;
  /** Loop sign (`+1` increases closing gap, `-1` closes gap). */
  readonly sensitivitySign: 1 | -1;
  /** Optional explicit scalar sensitivity multiplier (default `1.0`, or `|dot(n_face, u_gap)|` when 3D projected). */
  readonly sensitivityMagnitude?: number | undefined;
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
  readonly bonusMode?: PmiBonusEvaluationMode | undefined;
  readonly distribution?: ToleranceDistribution | undefined;
  readonly processSigma?: number | undefined;
}

/** Explicit metrology conversion provenance proving exact factor-of-2 & MMC/LMC bonus math (`Trap C1`). */
export interface PmiLinkedContributorProvenance {
  readonly frameId: string;
  readonly characteristic: GdtCharacteristicId;
  readonly diameterZone: boolean;
  readonly modifier: GdtMaterialModifier;
  readonly conversionKind: PmiConversionKind;
  /** Original FCF tolerance zone value in canonical mm (`t`). */
  readonly statedToleranceMm: number;
  /** Base bilateral half-band in canonical mm (`t / 2` for both Ø diametral radial & planar zones). */
  readonly baseHalfBandMm: number;
  /** Exact radial/bilateral MMC/LMC bonus half-band in canonical mm (`0` on RFS/flatness/runout/concentricity). */
  readonly bonusMm: number;
  /** Total bilateral half-band fed into H-04 (`baseHalfBandMm + bonusMm`). */
  readonly bilateralHalfBandMm: number;
  /** Closed-form Virtual Condition diameter/width in mm when `featureOfSize` is supplied, else `null`. */
  readonly virtualConditionMm: number | null;
  readonly sensitivitySign: 1 | -1;
  readonly effectiveSensitivity: number;
  readonly varianceContributionPct: number;
}

export interface PmiToleranceStackLinkInput {
  readonly pmi: StepAp242PmiPayload | Pmi3DAnnotationSceneLike;
  readonly bindings: readonly PmiToleranceLinkBinding[];
  /** Optional 3D loop gap unit axis; weights scene callouts by `|dot(outwardNormal, u_gap)|` unless explicit `sensitivityMagnitude` is given. */
  readonly gapAxis3D?: Vec3 | undefined;
  /** Additional non-PMI linear contributors in the same H-04 loop. */
  readonly extraContributors?: readonly ToleranceContributor[] | undefined;
  readonly kFactor?: number | undefined;
  readonly assemblySigmaLevel?: number | undefined;
  readonly lslMm?: number | undefined;
  readonly uslMm?: number | undefined;
}

export interface PmiToleranceStackLinkResult {
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly provenance: readonly PmiLinkedContributorProvenance[];
  readonly contributors: readonly ToleranceContributor[];
  readonly analysis: ToleranceStackAnalysis;
  /** True iff capability is evaluated and `withinSpecWorstCase && withinSpecRss` (or `true` when no LSL/USL supplied). */
  readonly passedSpec: boolean;
}

/** Characteristics where ASME Y14.5-2009 / ISO 1101 strictly forbid MMC/LMC bonus tolerance (§7.6.4, §12.4). */
const NON_BONUS_CHARACTERISTICS: ReadonlySet<GdtCharacteristicId> = new Set([
  'flatness',
  'circular-runout',
  'total-runout',
  'concentricity',
]);

const MIN_AXIS_LENGTH = 1e-12;

function isPmiSceneLike(
  pmi: StepAp242PmiPayload | Pmi3DAnnotationSceneLike,
): pmi is Pmi3DAnnotationSceneLike {
  return 'stepPmiPayload' in pmi;
}

function normalizeUnitAxis(vec: Vec3, label: string): Vec3 {
  if (!Number.isFinite(vec[0]) || !Number.isFinite(vec[1]) || !Number.isFinite(vec[2])) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `${label} must contain finite 3D components.`,
    );
  }
  const len = Math.hypot(vec[0], vec[1], vec[2]);
  if (!Number.isFinite(len) || len <= MIN_AXIS_LENGTH) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `${label} must have non-zero length (> ${String(MIN_AXIS_LENGTH)}).`,
    );
  }
  return [vec[0] / len, vec[1] / len, vec[2] / len];
}

/**
 * Convert a single validated STEP AP242 / 3D PMI Feature Control Frame into an `H-04`
 * bilateral `ToleranceContributor` with explicit metrology provenance (`EQ-HORO-009`, `Trap C1`).
 */
export function convertPmiFrameToH04Contributor(
  frame: StepPmiFrameSpec,
  binding: PmiToleranceLinkBinding,
  definedDatumLabels: ReadonlySet<string>,
): {
  readonly contributor: ToleranceContributor;
  readonly provenance: Omit<PmiLinkedContributorProvenance, 'varianceContributionPct'>;
} {
  const frameId = frame.id.trim();
  const bindingId = binding.frameId.trim();
  if (frameId.length === 0 || bindingId !== frameId) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `PMI binding frameId "${binding.frameId}" does not match frame id "${frame.id}".`,
    );
  }
  if (!Number.isFinite(binding.nominalMm)) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `PMI binding "${frameId}" nominalMm must be finite, received ${String(binding.nominalMm)}.`,
    );
  }
  if (binding.sensitivitySign !== 1 && binding.sensitivitySign !== -1) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `PMI binding "${frameId}" sensitivitySign must be +1 or -1.`,
    );
  }
  const mag = binding.sensitivityMagnitude ?? 1.0;
  if (!Number.isFinite(mag) || mag < 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `PMI binding "${frameId}" sensitivityMagnitude must be finite and >= 0.`,
    );
  }
  if (
    binding.bonusMode !== undefined &&
    binding.bonusMode !== 'at-actual' &&
    binding.bonusMode !== 'worst-case-max' &&
    binding.bonusMode !== 'none'
  ) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `Unsupported PMI bonusMode "${String(binding.bonusMode)}" on frame "${frameId}".`,
    );
  }

  const diameterZone = frame.characteristic === 'concentricity' ? true : frame.diameterZone === true;
  const modifier: GdtMaterialModifier = frame.modifier ?? 'RFS';
  const gdtFrame: GdtFeatureControlFrameSpec = {
    id: frameId,
    viewId: 'pmi-3d',
    characteristic: frame.characteristic,
    toleranceMm: frame.toleranceMm,
    diameterZone,
    modifier,
    datums: frame.datums,
    anchorModelMm: [0, 0],
    featureOfSize: binding.featureOfSize,
  };
  validateGdtFeatureControlFrame(gdtFrame, definedDatumLabels);

  const conversionKind: PmiConversionKind = diameterZone
    ? 'diametral-radial-half'
    : 'planar-bilateral-half';
  const baseHalfBandMm = frame.toleranceMm / 2;

  const fos = binding.featureOfSize;
  const bonusMode: PmiBonusEvaluationMode =
    binding.bonusMode ?? (fos?.actualMm !== undefined ? 'at-actual' : 'none');

  let virtualConditionMm: number | null = null;
  let maxBonusDiametralMm = 0;
  if (fos !== undefined) {
    const vc = computeGdtVirtualCondition(gdtFrame);
    virtualConditionMm = vc.virtualConditionMm;
    maxBonusDiametralMm = vc.maxBonusToleranceMm;
  }

  let bonusMm = 0;
  if (
    bonusMode !== 'none' &&
    modifier !== 'RFS' &&
    !NON_BONUS_CHARACTERISTICS.has(frame.characteristic)
  ) {
    if (fos === undefined) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `PMI frame "${frameId}" (${modifier}, bonusMode="${bonusMode}") requires featureOfSize limits.`,
      );
    }
    if (bonusMode === 'worst-case-max') {
      bonusMm = maxBonusDiametralMm / 2;
    } else {
      if (fos.actualMm === undefined) {
        throw new HorologyMathError(
          'INVALID_TOLERANCE_STACK',
          `PMI frame "${frameId}" (${modifier}, bonusMode="at-actual") requires featureOfSize.actualMm.`,
        );
      }
      bonusMm = computeGdtBonusToleranceMm(gdtFrame) / 2;
    }
  }

  const bilateralHalfBandMm = baseHalfBandMm + bonusMm;
  const effectiveSensitivity = binding.sensitivitySign * mag;

  const contributor: ToleranceContributor = {
    id: frameId,
    ...(binding.label !== undefined ? { label: binding.label } : {}),
    nominalMm: binding.nominalMm,
    upperTolMm: bilateralHalfBandMm,
    lowerTolMm: -bilateralHalfBandMm,
    direction: binding.sensitivitySign,
    sensitivityMagnitude: mag,
    ...(binding.distribution !== undefined ? { distribution: binding.distribution } : {}),
    ...(binding.processSigma !== undefined ? { processSigma: binding.processSigma } : {}),
  };

  return {
    contributor,
    provenance: {
      frameId,
      characteristic: frame.characteristic,
      diameterZone,
      modifier,
      conversionKind,
      statedToleranceMm: frame.toleranceMm,
      baseHalfBandMm,
      bonusMm,
      bilateralHalfBandMm,
      virtualConditionMm,
      sensitivitySign: binding.sensitivitySign,
      effectiveSensitivity,
    },
  };
}

/**
 * Evaluate a complete 3D PMI / STEP AP242 linked `H-04` tolerance stack-up (`EQ-HORO-009`),
 * delegating directly to read-only `analyzeToleranceStack` (`<= 1e-9 mm` across all 3 profiles).
 */
export function evaluatePmiLinkedToleranceStack(
  input: PmiToleranceStackLinkInput,
): PmiToleranceStackLinkResult {
  let scene: Pmi3DAnnotationSceneLike | null = null;
  let stepPayload: StepAp242PmiPayload;
  if (isPmiSceneLike(input.pmi)) {
    scene = input.pmi;
    stepPayload = input.pmi.stepPmiPayload;
  } else {
    stepPayload = input.pmi;
  }
  const normalizedBundle = normalizeStepAp242PmiPayload(stepPayload);

  if (input.bindings.length === 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'evaluatePmiLinkedToleranceStack requires at least one PMI binding.',
    );
  }

  const uGap =
    input.gapAxis3D !== undefined ? normalizeUnitAxis(input.gapAxis3D, 'gapAxis3D') : null;

  const definedDatumLabels = new Set(stepPayload.datums.map((d) => d.label));
  const frameById = new Map<string, StepPmiFrameSpec>();
  for (const frame of stepPayload.frames) {
    frameById.set(frame.id.trim(), frame);
  }

  const calloutById = new Map<string, Pmi3DCalloutAnchorLike>();
  if (scene !== null) {
    for (const callout of scene.callouts) {
      calloutById.set(callout.id.trim(), callout);
    }
  }

  const seenBindingIds = new Set<string>();
  const pmiContributors: ToleranceContributor[] = [];
  const rawProvenance: Omit<PmiLinkedContributorProvenance, 'varianceContributionPct'>[] = [];

  for (const binding of input.bindings) {
    const id = binding.frameId.trim();
    if (seenBindingIds.has(id)) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Duplicate PMI binding frameId "${id}" in stack-up input.`,
      );
    }
    seenBindingIds.add(id);

    const frame = frameById.get(id);
    if (frame === undefined) {
      throw new HorologyMathError(
        'INVALID_TOLERANCE_STACK',
        `Unknown PMI frameId "${id}" not found in semantic PMI payload.`,
      );
    }

    const callout = calloutById.get(id);
    let sensitivityMagnitude = binding.sensitivityMagnitude;
    if (sensitivityMagnitude === undefined && uGap !== null && callout !== undefined) {
      const unitN = normalizeUnitAxis(callout.outwardNormal, `callout(${id}).outwardNormal`);
      sensitivityMagnitude = Math.abs(
        unitN[0] * uGap[0] + unitN[1] * uGap[1] + unitN[2] * uGap[2],
      );
    }

    const resolvedBinding: PmiToleranceLinkBinding = {
      ...binding,
      frameId: id,
      ...(sensitivityMagnitude !== undefined ? { sensitivityMagnitude } : {}),
      ...(binding.featureOfSize !== undefined
        ? { featureOfSize: binding.featureOfSize }
        : callout?.featureOfSize !== undefined
          ? { featureOfSize: callout.featureOfSize }
          : {}),
    };

    const converted = convertPmiFrameToH04Contributor(frame, resolvedBinding, definedDatumLabels);
    pmiContributors.push(converted.contributor);
    rawProvenance.push(converted.provenance);
  }

  const contributors: readonly ToleranceContributor[] = [
    ...pmiContributors,
    ...(input.extraContributors ?? []),
  ];

  const analysis = analyzeToleranceStack({
    contributors,
    ...(input.kFactor !== undefined ? { kFactor: input.kFactor } : {}),
    ...(input.assemblySigmaLevel !== undefined
      ? { assemblySigmaLevel: input.assemblySigmaLevel }
      : {}),
    ...(input.lslMm !== undefined ? { lslMm: input.lslMm } : {}),
    ...(input.uslMm !== undefined ? { uslMm: input.uslMm } : {}),
  });

  const provenance: PmiLinkedContributorProvenance[] = rawProvenance.map((item) => ({
    ...item,
    varianceContributionPct: analysis.varianceContributionsPct[item.frameId] ?? 0,
  }));

  const passedSpec =
    analysis.capability !== undefined
      ? analysis.capability.withinSpecWorstCase && analysis.capability.withinSpecRss
      : true;

  return {
    partName: normalizedBundle.partName,
    precisionProfile: stepPayload.precisionProfile,
    provenance,
    contributors,
    analysis,
    passedSpec,
  };
}

/**
 * Deterministically build a one-click MBD `H-04` tolerance stack-up input from a
 * `Pmi3DAnnotationSceneLike` along canonical `'X' | 'Y' | 'Z'` loop axis (`EQ-HORO-009`).
 */
export function buildDefaultMbdStackBindingsFromScene(
  scene: Pmi3DAnnotationSceneLike,
  options: {
    readonly gapAxis: 'X' | 'Y' | 'Z';
    readonly fosActualMm?: number | undefined;
    readonly lslMm?: number | undefined;
    readonly uslMm?: number | undefined;
  },
): PmiToleranceStackLinkInput {
  if (options.gapAxis !== 'X' && options.gapAxis !== 'Y' && options.gapAxis !== 'Z') {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `Unsupported gapAxis "${String(options.gapAxis)}" (expected 'X' | 'Y' | 'Z').`,
    );
  }
  if (scene.callouts.length === 0) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'Cannot build MBD tolerance stack bindings from a scene with zero callouts.',
    );
  }
  const { min, max } = scene.boundingBoxMm;
  if (
    !Number.isFinite(min[0]) ||
    !Number.isFinite(min[1]) ||
    !Number.isFinite(min[2]) ||
    !Number.isFinite(max[0]) ||
    !Number.isFinite(max[1]) ||
    !Number.isFinite(max[2]) ||
    max[0] < min[0] ||
    max[1] < min[1] ||
    max[2] < min[2]
  ) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      'Scene boundingBoxMm must have finite coordinates with max >= min.',
    );
  }
  if (
    options.fosActualMm !== undefined &&
    (!Number.isFinite(options.fosActualMm) || options.fosActualMm <= 0)
  ) {
    throw new HorologyMathError(
      'INVALID_TOLERANCE_STACK',
      `fosActualMm must be positive finite, received ${String(options.fosActualMm)}.`,
    );
  }

  const axisIdx = options.gapAxis === 'X' ? 0 : options.gapAxis === 'Y' ? 1 : 2;
  const gapAxis3D: Vec3 = axisIdx === 0 ? [1, 0, 0] : axisIdx === 1 ? [0, 1, 0] : [0, 0, 1];
  const nominalSpanMm = max[axisIdx]! - min[axisIdx]!;

  const projections = scene.callouts.map((callout) => {
    const unitN = normalizeUnitAxis(callout.outwardNormal, `callout(${callout.id}).outwardNormal`);
    return callout.diameterZone ? 1.0 : Math.abs(unitN[axisIdx]!);
  });
  const hasActiveProjection = projections.some((p) => p > 1e-6);

  let primaryNominalIdx = 0;
  let primaryProj = hasActiveProjection ? -1 : 1.0;
  if (hasActiveProjection) {
    for (let i = 0; i < projections.length; i += 1) {
      if (projections[i]! > primaryProj + 1e-12) {
        primaryProj = projections[i]!;
        primaryNominalIdx = i;
      }
    }
  }

  const bindings: PmiToleranceLinkBinding[] = scene.callouts.map((callout, index) => {
    let featureOfSize = callout.featureOfSize;
    let bonusMode: PmiBonusEvaluationMode = 'none';
    if (featureOfSize !== undefined) {
      if (options.fosActualMm !== undefined) {
        featureOfSize = { ...featureOfSize, actualMm: options.fosActualMm };
        bonusMode = 'at-actual';
      } else if (featureOfSize.actualMm !== undefined) {
        bonusMode = 'at-actual';
      }
    }

    const explicitSensitivity =
      callout.diameterZone || !hasActiveProjection ? 1.0 : undefined;
    const nominalMm = index === primaryNominalIdx ? nominalSpanMm / primaryProj : 0;

    return {
      frameId: callout.id,
      label: `${callout.id} (${callout.characteristic})`,
      nominalMm,
      sensitivitySign: 1,
      ...(explicitSensitivity !== undefined ? { sensitivityMagnitude: explicitSensitivity } : {}),
      ...(featureOfSize !== undefined ? { featureOfSize } : {}),
      bonusMode,
    };
  });

  return {
    pmi: scene,
    bindings,
    gapAxis3D,
    ...(options.lslMm !== undefined ? { lslMm: options.lslMm } : {}),
    ...(options.uslMm !== undefined ? { uslMm: options.uslMm } : {}),
  };
}
