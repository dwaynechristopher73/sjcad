/**
 * Multi-Ply Specialty Leather Construction Pattern Synthesizer (`EQ-LEATH-012`).
 * Pure headless TypeScript (0 DOM/Three.js/OCCT imports), canonical IEEE-754 mm.
 */

import { ensurePolygonWinding } from '@sjcad/interchange';
import { COBRA_CLASS_4_MAX_STACK_MM, MIN_RFID_CARD_SHADOW_MARGIN_MM, validateLeatherStackDFM } from '../dfm/leather-dfm.js';
import { getCoreOrLinerById, getLeatherPhysicsById } from '../materials/material-physics.js';
import { generateStitchLine, type GeneratedStitchLine, type Point2D, type StitchHole } from '../stitch-line.js';
import { generateMysteryBraidBlank, generateQuiltingGrid } from '../stitching/generators.js';
import { solveMatingSeamParity, type MatingAlignmentNotch, type MatingSeamHole, type MatingSeamParityResult } from '../stitching/mating-parity.js';
import {
  computeCurvedLaminationKinematics, computeDissimilarNeutralAxis, computeDropInLinerNegativeEase, generateBombeLongitudinalProfile,
  type BombeLongitudinalProfileResult, type BombeProfileKind, type CurvedLaminationKinematicsResult, type DissimilarNeutralAxisResult,
  type DropInLinerNegativeEaseResult, type LayerPlyV2, type LeatherLayerStackV2,
} from './multi-layer-physics.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING, LeatherPatternError, type AlignmentNotch, type FoldCreaseSegment,
  type HardwareMarker, type LeatherPattern2D, type PatternStitchLine,
} from './pattern-schema.js';
import { ISO_ID1_CARD_MM } from './wallet-template.js';

export type SpecialtyLeatherConstructionMode =
  | 'bombe-strap' | 'curved-mandrel-strap' | 'drop-in-bag-liner' | 'quilted-panel' | 'mystery-braid-strap';
export type SpecialtyPlyRole =
  | 'face' | 'core' | 'liner' | 'gusset' | 'pre-quilt-oversize' | 'post-quilt-trim' | 'braid-blank' | 'assembly-jig';
export type NonLaserableMaterialClass = 'toxic-halogen-or-chrome' | 'melt-or-aramid-fiber' | 'metallic-foil' | 'metallic-wire';

export interface SpecialtySafetyIssue {
  readonly code: string; readonly severity: 'error' | 'warning'; readonly message: string; readonly suggestedFix: string;
  readonly measuredValue?: number | undefined; readonly thresholdValue?: number | undefined;
}
export interface SpecialtyRfidShieldingSpec {
  readonly enabled: boolean; readonly shieldMarginMm?: number | undefined; readonly cardWidthMm?: number | undefined;
  readonly cardHeightMm?: number | undefined; readonly continuousAcrossSpine?: boolean | undefined; readonly rfidShielded?: boolean | undefined;
}
export interface SpecialtyWaterproofMembraneSpec {
  readonly enabled: boolean; readonly materialName: string; readonly seamTapeAllowanceMm?: number | undefined; readonly stitchBelowWaterline?: boolean | undefined;
}
export interface SpecialtyMetallicLaceSpec {
  readonly material: '316L-stainless-wire' | 'cantle-wire'; readonly wireDiameterMm: number; readonly minBendRadiusMm: number;
  readonly arcSweepDeg?: number | undefined; readonly runLengthMm?: number | undefined;
}
export interface SpecialtyLeatherConstructionSpec {
  readonly mode: SpecialtyLeatherConstructionMode; readonly id?: string | undefined; readonly name?: string | undefined;
  readonly primaryLengthMm: number; readonly finishedWidthMm: number;
  readonly stitchPitchMm?: number | undefined; readonly stitchEdgeMarginMm?: number | undefined;
  readonly stack?: LeatherLayerStackV2 | undefined;
  readonly bombe?: { readonly profile: BombeProfileKind; readonly crownHeightMm: number; readonly coreWidthMm?: number | undefined; readonly shoulderRunMm?: number | undefined; readonly trimAllowancePerSideMm?: number | undefined; readonly lugClearanceMm?: number | undefined } | undefined;
  readonly curvedMandrel?: { readonly innerMandrelRadiusMm: number; readonly bendAngleDeg: number } | undefined;
  readonly dropInLiner?: { readonly attachmentMode: 'floating-drop-in' | 'full-glue-double-colle'; readonly gussetDepthMm: number; readonly widthEaseMm?: number | undefined; readonly heightEaseMm?: number | undefined; readonly topCollarBlendMm?: number | undefined; readonly seamAllowanceMm?: number | undefined } | undefined;
  readonly quilting?: { readonly cellWidthMm: number; readonly cellHeightMm?: number | undefined; readonly angleDeg?: number | undefined; readonly foamThicknessMm: number; readonly foamInsetMm?: number | undefined } | undefined;
  readonly mysteryBraid?: { readonly strandCount: 3 | 5 | 7; readonly solidEndMm?: number | undefined; readonly temper: 'veg-tan' | 'chrome-tan'; readonly reliefHoleDiameterMm?: number | undefined } | undefined;
  readonly rfidShielding?: SpecialtyRfidShieldingSpec | undefined;
  readonly waterproofMembrane?: SpecialtyWaterproofMembraneSpec | undefined;
  readonly metallicLace?: SpecialtyMetallicLaceSpec | undefined;
}
export interface SpecialtyPlyCompensationMetric {
  readonly plyId: string; readonly role: SpecialtyPlyRole; readonly label: string;
  readonly rawWidthMm: number; readonly rawLengthMm: number; readonly widthDeltaMm: number; readonly lengthDeltaMm: number;
  readonly stitchHoleCount: number; readonly cutProcessSafeForCo2Laser: boolean;
}
export interface SpecialtyLeatherConstructionResult {
  readonly schemaVersion: '1.0.0'; readonly mode: SpecialtyLeatherConstructionMode; readonly title: string;
  readonly patterns: readonly LeatherPattern2D[]; readonly plyMetrics: readonly SpecialtyPlyCompensationMetric[];
  readonly neutralAxis: DissimilarNeutralAxisResult;
  readonly bombeProfile?: BombeLongitudinalProfileResult | undefined;
  readonly curvedKinematics?: CurvedLaminationKinematicsResult | undefined;
  readonly dropInLiner?: DropInLinerNegativeEaseResult | undefined;
  readonly matingSeamParity?: MatingSeamParityResult | undefined;
  readonly quiltingShrinkFactor?: number | undefined; readonly mysteryBraidLengthFactor?: number | undefined;
  readonly metallicLaceLengthMm?: number | undefined; readonly metallicLace?: SpecialtyMetallicLaceSpec | undefined;
  readonly allMatingSeamsMatched: boolean; readonly blockingIssues: readonly SpecialtySafetyIssue[]; readonly diagnostics: readonly string[];
}

const TOXIC_LASER_RE = /\b(fkm|fluoroelastomer|pvc|vinyl|kydex|eptfe|ptfe|gore[- ]?tex|chrome[- ]?tan|poron|polyurethane|neoprene|g10|fr4)\b/i;
const FIBER_NON_LASER_RE = /\b(dyneema|uhmwpe|kevlar|aramid)\b/i;
const FOIL_NON_LASER_RE = /\b(cryptalloy|shieldex|faraday)\b/i;
const WIRE_NON_LASER_RE = /\b(316l|stainless|cantle[- ]?wire|wire)\b/i;

/** Classify toxic or non-laserable material tokens for `Trap L1` (`DFM-L04`). */
export function classifyNonLaserableMaterial(text: string): NonLaserableMaterialClass | null {
  if (WIRE_NON_LASER_RE.test(text)) return 'metallic-wire';
  if (FOIL_NON_LASER_RE.test(text)) return 'metallic-foil';
  if (FIBER_NON_LASER_RE.test(text)) return 'melt-or-aramid-fiber';
  if (TOXIC_LASER_RE.test(text)) return 'toxic-halogen-or-chrome';
  return null;
}

/** Determine whether a ply is safe for CO2 laser cutting (`Trap L1` / `DFM-L04`). */
export function isPlySafeForCo2Laser(ply: Pick<LayerPlyV2, 'id' | 'label' | 'materialId' | 'laserCutSafe'>): boolean {
  if (ply.laserCutSafe === false) return false;
  if (ply.materialId !== undefined) {
    if (getLeatherPhysicsById(ply.materialId)?.laserCutSafe === false) return false;
    if (getCoreOrLinerById(ply.materialId)?.laserCutSafe === false) return false;
    if (classifyNonLaserableMaterial(ply.materialId) !== null) return false;
  }
  return classifyNonLaserableMaterial(ply.label) === null && classifyNonLaserableMaterial(ply.id) === null;
}

const assertPositive = (v: number, label: string): void => {
  if (!Number.isFinite(v) || v <= 0) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `${label} must be > 0; got ${String(v)}.`);
};
const assertNonNegative = (v: number, label: string): void => {
  if (!Number.isFinite(v) || v < 0) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `${label} must be >= 0; got ${String(v)}.`);
};
const rectCCW = (x0: number, y0: number, w: number, h: number): readonly Point2D[] => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
const findPly = (stack: LeatherLayerStackV2, role: LayerPlyV2['role']): LayerPlyV2 => stack.plies.find((p) => p.role === role) ?? stack.plies[0]!;
const makePly = (id: string, label: string, role: LayerPlyV2['role'], thicknessMm: number, elasticModulusMpa: number, isHygroscopic?: boolean, ext?: { readonly materialId?: string; readonly laserCutSafe?: boolean }): LayerPlyV2 => ({
  id, label, role, thicknessMm, elasticModulusMpa, isSplit: true, laserCutSafe: ext?.laserCutSafe ?? true,
  ...(isHygroscopic !== undefined ? { isHygroscopic } : {}), ...(ext?.materialId !== undefined ? { materialId: ext.materialId } : {}),
});
const makeMetric = (p: LeatherPattern2D, role: SpecialtyPlyRole, rawWidthMm: number, rawLengthMm: number, widthDeltaMm: number, lengthDeltaMm: number, stitchHoleCount: number, cutProcessSafeForCo2Laser: boolean): SpecialtyPlyCompensationMetric => ({
  plyId: p.id, role, label: p.name, rawWidthMm, rawLengthMm, widthDeltaMm, lengthDeltaMm, stitchHoleCount, cutProcessSafeForCo2Laser,
});
const mapNotches = (prefix: string, notches: readonly MatingAlignmentNotch[], kind: AlignmentNotch['kind']): AlignmentNotch[] =>
  notches.map((n, i) => ({ id: `${prefix}-${String(i)}`, position: n.position, normal: n.normal, depthMm: 1.5, kind, arcLengthMm: n.arcLengthMm }));

function circleCW(center: Point2D, diameterMm: number, segs = 16): readonly Point2D[] {
  const r = diameterMm / 2;
  const pts: Point2D[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (-2 * Math.PI * i) / segs;
    pts.push([center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)]);
  }
  return ensurePolygonWinding(pts, false);
}

function makePattern(
  id: string, name: string, thicknessMm: number, cutContour: readonly Point2D[],
  ext: {
    readonly netContour?: readonly Point2D[]; readonly cutHoles?: readonly (readonly Point2D[])[];
    readonly stitchLines?: readonly PatternStitchLine[]; readonly hardwareMarkers?: readonly HardwareMarker[];
    readonly alignmentNotches?: readonly AlignmentNotch[]; readonly foldCreases?: readonly FoldCreaseSegment[];
    readonly metadata?: Readonly<Record<string, string | number | boolean>>;
  } = {},
): LeatherPattern2D {
  const cut = ensurePolygonWinding(cutContour, true);
  return {
    id, name, leatherThicknessMm: thicknessMm, netContour: ext.netContour ? ensurePolygonWinding(ext.netContour, true) : cut,
    cutContour: cut, cutHoles: ext.cutHoles ?? [], grainDirectionRad: 0, stitchLines: ext.stitchLines ?? [],
    skivingZones: [], hardwareMarkers: ext.hardwareMarkers ?? [], alignmentNotches: ext.alignmentNotches ?? [],
    ...(ext.foldCreases && ext.foldCreases.length > 0 ? { foldCreases: ext.foldCreases } : {}),
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING, ...(ext.metadata ? { metadata: ext.metadata } : {}),
  };
}

function matingHolesToStitchLine(holes: readonly MatingSeamHole[], totalLengthMm: number, targetPitchMm: number, edgeMarginMm: number): GeneratedStitchLine {
  const stitchHoles: StitchHole[] = holes.map((h) => {
    const rad = (h.slantAngleDeg * Math.PI) / 180;
    const dx = (h.tangent[0] * Math.cos(rad) + h.normal[0] * Math.sin(rad)) * 0.6;
    const dy = (h.tangent[1] * Math.cos(rad) + h.normal[1] * Math.sin(rad)) * 0.6;
    return {
      index: h.index, spanIndex: 0, arcLengthMm: h.arcLengthMm, position: h.position, tangent: h.tangent, normal: h.normal,
      style: 'french-slit', slantAngleRad: rad, holeSizeMm: 1.2,
      contour2D: [[h.position[0] - dx, h.position[1] - dy], [h.position[0] + dx, h.position[1] + dy]],
      isCornerAnchor: h.index === 0 || h.index === holes.length - 1,
    };
  });
  const intervals = Math.max(1, holes.length - 1);
  const effPitch = totalLengthMm / intervals;
  const dev = Math.abs(effPitch - targetPitchMm) / targetPitchMm;
  return {
    targetPitchMm, edgeMarginMm, closed: false, totalLengthMm, holeCount: stitchHoles.length, cornerAnchorCount: 2, holes: stitchHoles,
    spanSummaries: [{ spanIndex: 0, startArcLengthMm: 0, endArcLengthMm: totalLengthMm, lengthMm: totalLengthMm, intervalCount: intervals, effectivePitchMm: effPitch, pitchDeviationRatio: dev }],
    maxSpacingErrorMm: Math.abs(effPitch - targetPitchMm), maxPitchDeviationPct: dev * 100, centerlineSegments: [], warnings: [],
  };
}

const perimStitch = (specId: string, name: string, pts: readonly Point2D[], pitchMm: number, edgeMarginMm: number): PatternStitchLine => ({
  specId, name,
  stitchLine: generateStitchLine({ points: pts, closed: true, pitch: { kind: 'pricking-iron', pitchMm }, holeStyle: 'french-slit', edgeMarginMm, distributionMode: 'anchor-corners' }),
});

/** Deterministic default `LeatherLayerStackV2` per specialty mode (zero catalog fetch required). */
export function buildDefaultSpecialtyStack(mode: SpecialtyLeatherConstructionMode): LeatherLayerStackV2 {
  const mk = (id: string, name: string, grainOrientation: LeatherLayerStackV2['grainOrientation'], attachmentMode: LeatherLayerStackV2['attachmentMode'], plies: readonly LayerPlyV2[]): LeatherLayerStackV2 => ({ id, name, grainOrientation, attachmentMode, plies });
  switch (mode) {
    case 'bombe-strap': return mk('default-bombe-stack', 'W&C Veg-Tan + Salpa Bombe Core + Zermatt Calf', '0/0', 'full-glue', [makePly('bombe-face', 'W&C Veg-Tan Face', 'face', 1.4, 60, true), makePly('bombe-core', 'Skived Salpa Bombe Core', 'core', 2.0, 25), makePly('bombe-liner', 'Zermatt Calf Liner', 'liner', 1.0, 15, false)]);
    case 'curved-mandrel-strap': return mk('default-curved-stack', 'W&C Veg-Tan 2.4 mm + Zermatt Calf 1.2 mm', '0/0', 'curved-mandrel', [makePly('curved-face', 'W&C Veg-Tan Face', 'face', 2.4, 60, true), makePly('curved-liner', 'Zermatt Calf Liner', 'liner', 1.2, 15, false)]);
    case 'drop-in-bag-liner': return mk('default-dropin-stack', 'Bridle Shell 2.4 mm + Chevre Drop-In Liner 1.2 mm', '0/90', 'floating-drop-in', [makePly('bag-shell', 'Bridle Exterior Shell', 'face', 2.4, 60, true), makePly('bag-liner', 'Chevre Drop-In Liner', 'liner', 1.2, 18, false)]);
    case 'quilted-panel': return mk('default-quilt-stack', 'Nappa Calf 1.2 mm + Poron Foam 3.0 mm + Backing 0.6 mm', '0/90', 'full-glue', [makePly('quilt-face', 'Nappa Calf Quilting Face', 'face', 1.2, 22, false), makePly('quilt-core', 'Poron XRD Cushion Core', 'core', 3.0, 2, undefined, { materialId: 'poron-xrd-foam', laserCutSafe: false }), makePly('quilt-liner', 'Cotton Twill Backing', 'liner', 0.6, 30)]);
    case 'mystery-braid-strap': return mk('default-braid-stack', 'W&C Veg-Tan 3.2 mm Braid Strap', '0/0', 'full-glue', [makePly('braid-strap', 'W&C Veg-Tan Braid Strap', 'face', 3.2, 58, true)]);
  }
}

function validateBase(spec: SpecialtyLeatherConstructionSpec, mode: SpecialtyLeatherConstructionMode) {
  assertPositive(spec.primaryLengthMm, 'primaryLengthMm');
  assertPositive(spec.finishedWidthMm, 'finishedWidthMm');
  const pitchMm = spec.stitchPitchMm ?? 3.85;
  const edgeMarginMm = spec.stitchEdgeMarginMm ?? 3.5;
  assertPositive(pitchMm, 'stitchPitchMm');
  assertPositive(edgeMarginMm, 'stitchEdgeMarginMm');
  if (2 * edgeMarginMm >= spec.finishedWidthMm) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `2 * stitchEdgeMarginMm must be < finishedWidthMm (${spec.finishedWidthMm}).`);
  }
  const stack = spec.stack ?? buildDefaultSpecialtyStack(mode);
  if (stack.plies.length === 0) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'stack.plies must be non-empty.');
  return { baseId: spec.id ?? `specialty-${mode}`, pitchMm, edgeMarginMm, stack, neutralAxis: computeDissimilarNeutralAxis(stack) };
}

function finalizeResult(
  spec: SpecialtyLeatherConstructionSpec, mode: SpecialtyLeatherConstructionMode, title: string, baseId: string,
  stack: LeatherLayerStackV2, neutralAxis: DissimilarNeutralAxisResult, patterns: LeatherPattern2D[],
  plyMetrics: SpecialtyPlyCompensationMetric[], allMatingSeamsMatched: boolean,
  initialIssues: SpecialtySafetyIssue[], initialDiagnostics: string[],
  extras: Partial<Pick<SpecialtyLeatherConstructionResult, 'bombeProfile' | 'curvedKinematics' | 'dropInLiner' | 'matingSeamParity' | 'quiltingShrinkFactor' | 'mysteryBraidLengthFactor'>> = {},
): SpecialtyLeatherConstructionResult {
  const blockingIssues = [...initialIssues];
  const diagnostics = [...initialDiagnostics];
  const pushErr = (code: string, message: string, suggestedFix: string, measuredValue?: number, thresholdValue?: number): void => {
    blockingIssues.push({ code, severity: 'error', message, suggestedFix, ...(measuredValue !== undefined ? { measuredValue } : {}), ...(thresholdValue !== undefined ? { thresholdValue } : {}) });
  };

  // Trap L3: Cobra Class 4 <= 22.2 mm worst-case stack ceiling (incl. OR-13 tolerances)
  const dfm = validateLeatherStackDFM({ stack });
  const worstCaseMaxMm = neutralAxis.thicknessBand.worstCaseMaxMm;
  if (worstCaseMaxMm > COBRA_CLASS_4_MAX_STACK_MM + 1e-9) {
    pushErr('DFM-L11', `Worst-case stack (${worstCaseMaxMm.toFixed(2)} mm) exceeds Cobra Class 4 limit (${COBRA_CLASS_4_MAX_STACK_MM.toFixed(1)} mm).`, 'Skive or split plies so worst-case stack <= 22.2 mm.', worstCaseMaxMm, COBRA_CLASS_4_MAX_STACK_MM);
  }
  for (const iss of dfm.issues) if (iss.ruleId !== 'DFM-L11') diagnostics.push(`${iss.ruleId}: ${iss.message}`);

  // Trap L2a: Faraday RFID >= 8.0 mm continuous card-shadow perimeter
  if (spec.rfidShielding?.enabled === true) {
    const rfid = spec.rfidShielding;
    if (rfid.rfidShielded === false) {
      diagnostics.push('RFID shielding bypassed (rfidShielded=false exterior tap-to-pay slot).');
    } else {
      const cardW = rfid.cardWidthMm ?? ISO_ID1_CARD_MM.width;
      const cardH = rfid.cardHeightMm ?? ISO_ID1_CARD_MM.height;
      assertPositive(cardW, 'rfidShielding.cardWidthMm');
      assertPositive(cardH, 'rfidShielding.cardHeightMm');
      const marginMm = rfid.shieldMarginMm ?? Math.min((spec.primaryLengthMm - cardW) / 2, (spec.finishedWidthMm - cardH) / 2);
      assertNonNegative(marginMm, 'rfidShielding.shieldMarginMm');
      const continuous = rfid.continuousAcrossSpine !== false;
      if (marginMm < MIN_RFID_CARD_SHADOW_MARGIN_MM - 1e-9) {
        pushErr('DFM-RFID-GAP', `DFM-L07 / DFM-RFID-GAP: Faraday margin (${marginMm.toFixed(3)} mm) < ${MIN_RFID_CARD_SHADOW_MARGIN_MM.toFixed(1)} mm past ISO ID-1 card.`, 'Extend continuous Faraday shield >= 8.0–10.0 mm beyond all 4 card edges.', marginMm, MIN_RFID_CARD_SHADOW_MARGIN_MM);
      }
      if (!continuous) {
        pushErr('DFM-RFID-GAP', 'DFM-L07 / DFM-RFID-GAP: Faraday shield split across center spine fold.', 'Use one continuous unbroken Faraday foil across the spine fold.', 0, MIN_RFID_CARD_SHADOW_MARGIN_MM);
      }
      if (marginMm >= MIN_RFID_CARD_SHADOW_MARGIN_MM - 1e-9 && continuous) {
        const sW = cardW + 2 * marginMm;
        const sH = cardH + 2 * marginMm;
        const shield = makePattern(`${baseId}-rfid-shield`, 'Cryptalloy Faraday RFID Shield (Continuous)', 0.1, rectCCW(0, 0, sW, sH), {
          metadata: { role: 'core', laserCutSafe: false, materialName: 'Cryptalloy Faraday Foil', rfidMarginPastCardMm: marginMm },
        });
        patterns.push(shield);
        plyMetrics.push(makeMetric(shield, 'core', sH, sW, 2 * marginMm, 2 * marginMm, 0, false));
      }
    }
  }

  // Trap L2b: Waterproof membrane zero-stitch-penetration + 18-22 mm seam tape
  if (spec.waterproofMembrane?.enabled === true) {
    const wp = spec.waterproofMembrane;
    const tapeMm = wp.seamTapeAllowanceMm ?? 20.0;
    assertNonNegative(tapeMm, 'waterproofMembrane.seamTapeAllowanceMm');
    if (wp.stitchBelowWaterline === true) {
      pushErr('DFM-WATERPROOF-STITCH-LEAK', `Waterproof membrane (${wp.materialName}) forbids stitches below waterline.`, 'Use floating drop-in liner with zero stitches below waterline and 18–22 mm seam tape.', 1, 0);
    }
    if (tapeMm < 18 - 1e-9) {
      pushErr('DFM-WATERPROOF-STITCH-LEAK', `Waterproof membrane (${wp.materialName}) seam tape (${tapeMm.toFixed(2)} mm) < 18.0 mm minimum.`, 'Increase hot-melt seam tape allowance to 18–22 mm.', tapeMm, 18);
    }
  }

  // Trap L4: 316L/cantle metallic wire anti-kink R_min >= 3d + curvature-compensated length
  let metallicLaceLengthMm: number | undefined;
  if (spec.metallicLace !== undefined) {
    const ml = spec.metallicLace;
    assertPositive(ml.wireDiameterMm, 'metallicLace.wireDiameterMm');
    assertPositive(ml.minBendRadiusMm, 'metallicLace.minBendRadiusMm');
    const arcSweepDeg = ml.arcSweepDeg ?? 180;
    const runLengthMm = ml.runLengthMm ?? spec.primaryLengthMm;
    assertNonNegative(arcSweepDeg, 'metallicLace.arcSweepDeg');
    assertPositive(runLengthMm, 'metallicLace.runLengthMm');
    const minReq = 3 * ml.wireDiameterMm;
    if (ml.minBendRadiusMm < minReq - 1e-9) {
      pushErr('DFM-WIRE-KINK', `${ml.material} bend radius (${ml.minBendRadiusMm.toFixed(3)} mm) < 3d (${minReq.toFixed(3)} mm).`, `Increase bend radius to >= ${minReq.toFixed(2)} mm and cut with wire shears.`, ml.minBendRadiusMm, minReq);
    }
    metallicLaceLengthMm = runLengthMm + ((arcSweepDeg * Math.PI) / 180) * (ml.minBendRadiusMm + 0.5 * ml.wireDiameterMm);
    diagnostics.push(`Metallic lace (${ml.material}) non-laserable; compensated length = ${metallicLaceLengthMm.toFixed(3)} mm.`);
  }

  return {
    schemaVersion: '1.0.0', mode, title, patterns, plyMetrics, neutralAxis, ...extras,
    ...(metallicLaceLengthMm !== undefined ? { metallicLaceLengthMm } : {}),
    ...(spec.metallicLace !== undefined ? { metallicLace: spec.metallicLace } : {}),
    allMatingSeamsMatched, blockingIssues, diagnostics,
  };
}

/** Mode 1: Raised *Bombé* Crown Multi-Ply Pattern Synthesizer (`EQ-LEATH-012`). */
export function buildBombeCrownPlyPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  const { baseId, pitchMm, edgeMarginMm, stack, neutralAxis } = validateBase(spec, 'bombe-strap');
  const L = spec.primaryLengthMm;
  const W = spec.finishedWidthMm;
  const profile: BombeProfileKind = spec.bombe?.profile ?? 'trapezoidal';
  const crownHeightMm = spec.bombe?.crownHeightMm ?? 2.0;
  const coreWidthMm = spec.bombe?.coreWidthMm ?? Math.max(4, W - 2 * edgeMarginMm - 1.0);
  const trimPerSide = spec.bombe?.trimAllowancePerSideMm ?? 1.5;
  const lugClearanceMm = spec.bombe?.lugClearanceMm ?? Math.min(10, L * 0.1);
  const shoulderRunMm = spec.bombe?.shoulderRunMm ?? (profile === 'trapezoidal' ? Math.min(3.0, coreWidthMm * 0.25) : undefined);

  assertNonNegative(crownHeightMm, 'bombe.crownHeightMm');
  assertPositive(coreWidthMm, 'bombe.coreWidthMm');
  assertNonNegative(trimPerSide, 'bombe.trimAllowancePerSideMm');
  assertNonNegative(lugClearanceMm, 'bombe.lugClearanceMm');
  if (coreWidthMm >= W || lugClearanceMm >= L * 0.45) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Invalid bombe coreWidthMm or lugClearanceMm.');
  if (profile === 'trapezoidal') {
    assertNonNegative(shoulderRunMm ?? -1, 'bombe.shoulderRunMm');
    if (2 * (shoulderRunMm ?? 0) > coreWidthMm + 1e-9) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', '2 * shoulderRunMm exceeds coreWidthMm.');
  } else if (profile === 'circular-dome' && crownHeightMm > coreWidthMm / 2 + 1e-9) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Circular-dome crownHeightMm exceeds coreWidthMm / 2.');
  }

  const usable = L - lugClearanceMm;
  const rampUp = Math.min(10, usable * 0.15);
  const plateau = usable * 0.45;
  const taperEndX = Math.min(L, lugClearanceMm + rampUp + plateau + usable * 0.25);
  const bombeProfile = generateBombeLongitudinalProfile({
    profile, coreWidthMm, ...(shoulderRunMm !== undefined ? { shoulderRunMm } : {}),
    totalLengthMm: L, startClearanceMm: lugClearanceMm, rampUpLengthMm: rampUp, plateauLengthMm: plateau,
    taperEndXMm: taperEndX, maxCrownHeightMm: crownHeightMm, sampleStepMm: Math.min(5.0, Math.max(0.5, plateau / 4)),
  });

  const peakFaceW = W + bombeProfile.maxDeltaWidthMm + 2 * trimPerSide;
  const midY = peakFaceW / 2;
  const bot: Point2D[] = [];
  const top: Point2D[] = [];
  for (const s of bombeProfile.stations) {
    const hw = (W + s.deltaWidthMm + 2 * trimPerSide) / 2;
    bot.push([s.xMm, midY - hw]);
    top.push([s.xMm, midY + hw]);
  }
  const facePly = findPly(stack, 'face');
  const corePly = findPly(stack, 'core');
  const linerPly = findPly(stack, 'liner');
  const faceNet = rectCCW(0, midY - W / 2, L, W);
  const faceStitch = perimStitch('perim', 'Face Perimeter', faceNet, pitchMm, edgeMarginMm);
  const linerRect = rectCCW(0, 0, L, W);
  const linerStitch = perimStitch('perim', 'Liner Perimeter', linerRect, pitchMm, edgeMarginMm);
  const coreLen = taperEndX - lugClearanceMm;

  const patterns: LeatherPattern2D[] = [
    makePattern(`${baseId}-face`, `${facePly.label} (Bombe Face Blank)`, facePly.thicknessMm, [...bot, ...top.reverse()], {
      netContour: faceNet, stitchLines: [faceStitch],
      alignmentNotches: [{ id: 'cl-start', position: [0, midY], normal: [1, 0], depthMm: 1.5, kind: 'center-v' }, { id: 'cl-end', position: [L, midY], normal: [-1, 0], depthMm: 1.5, kind: 'center-v' }],
      metadata: { role: 'face', laserCutSafe: isPlySafeForCo2Laser(facePly) },
    }),
    makePattern(`${baseId}-core`, `${corePly.label} (Skived Ame Core)`, corePly.thicknessMm, rectCCW(0, 0, coreLen, coreWidthMm), {
      foldCreases: [{ id: 'ramp-end', start: [rampUp, 0], end: [rampUp, coreWidthMm] }, { id: 'taper-start', start: [rampUp + plateau, 0], end: [rampUp + plateau, coreWidthMm] }],
      metadata: { role: 'core', laserCutSafe: isPlySafeForCo2Laser(corePly) },
    }),
    makePattern(`${baseId}-liner`, `${linerPly.label} (Flat Liner)`, linerPly.thicknessMm, linerRect, {
      stitchLines: [linerStitch],
      alignmentNotches: [{ id: 'cl-start', position: [0, W / 2], normal: [1, 0], depthMm: 1.5, kind: 'center-v' }, { id: 'cl-end', position: [L, W / 2], normal: [-1, 0], depthMm: 1.5, kind: 'center-v' }],
      metadata: { role: 'liner', laserCutSafe: isPlySafeForCo2Laser(linerPly) },
    }),
  ];
  const plyMetrics: SpecialtyPlyCompensationMetric[] = [
    makeMetric(patterns[0]!, 'face', peakFaceW, L, bombeProfile.maxDeltaWidthMm + 2 * trimPerSide, 0, faceStitch.stitchLine.holeCount, isPlySafeForCo2Laser(facePly)),
    makeMetric(patterns[1]!, 'core', coreWidthMm, coreLen, coreWidthMm - W, coreLen - L, 0, isPlySafeForCo2Laser(corePly)),
    makeMetric(patterns[2]!, 'liner', W, L, 0, 0, linerStitch.stitchLine.holeCount, isPlySafeForCo2Laser(linerPly)),
  ];
  return finalizeResult(spec, 'bombe-strap', spec.name ?? `Bombe Crown Strap (${profile})`, baseId, stack, neutralAxis, patterns, plyMetrics, faceStitch.stitchLine.holeCount === linerStitch.stitchLine.holeCount, [], [], { bombeProfile });
}

/** Mode 2: Curved-Mandrel Dissimilar-Modulus Lamination Synthesizer (`EQ-LEATH-012`). */
export function buildCurvedMandrelPlyPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  const { baseId, pitchMm, edgeMarginMm, stack, neutralAxis } = validateBase(spec, 'curved-mandrel-strap');
  const L0 = spec.primaryLengthMm;
  const W = spec.finishedWidthMm;
  const innerR = spec.curvedMandrel?.innerMandrelRadiusMm ?? 30;
  const bendAngleDeg = spec.curvedMandrel?.bendAngleDeg ?? 180;
  assertPositive(innerR, 'curvedMandrel.innerMandrelRadiusMm');
  if (!Number.isFinite(bendAngleDeg) || bendAngleDeg <= 0 || bendAngleDeg > 360) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `bendAngleDeg must be in (0, 360]; got ${String(bendAngleDeg)}.`);
  }

  const bendAngleRad = (bendAngleDeg * Math.PI) / 180;
  const curvedKinematics = computeCurvedLaminationKinematics({ bendAngleRad, innerMandrelRadiusMm: innerR, stack });
  const faceLen = L0 + curvedKinematics.faceLengthAdjustmentMm;
  const linerLen = L0 + curvedKinematics.linerLengthAdjustmentMm;
  if (linerLen <= 2 * edgeMarginMm) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Compensated liner length is too short for stitch margin.');

  const parity = solveMatingSeamParity({
    panelAPath: [[edgeMarginMm, edgeMarginMm], [faceLen - edgeMarginMm, edgeMarginMm]],
    panelBPath: [[edgeMarginMm, edgeMarginMm], [linerLen - edgeMarginMm, edgeMarginMm]],
    targetPitchMm: pitchMm, panelASlantDeg: 42, reverseSlantMirrorB: true, maxEaseStrainRatio: 0.25,
  });

  const facePly = findPly(stack, 'face');
  const linerPly = findPly(stack, 'liner');
  const dryHingeW = curvedKinematics.recommendedDryHingeWidthMm;
  const linerCreases: FoldCreaseSegment[] = curvedKinematics.hasBuckleRisk
    ? [{ id: 'dry-hinge-start', start: [linerLen / 2 - dryHingeW / 2, 0], end: [linerLen / 2 - dryHingeW / 2, W], label: `Dry-Hinge (${dryHingeW.toFixed(1)} mm)` }, { id: 'dry-hinge-end', start: [linerLen / 2 + dryHingeW / 2, 0], end: [linerLen / 2 + dryHingeW / 2, W] }]
    : [];

  const jigOuterR = curvedKinematics.outerRadiusMm + 6.0;
  const arcSegs = Math.max(12, Math.round((bendAngleDeg / 180) * 24));
  const isFullCircle = Math.abs(bendAngleDeg - 360) <= 1e-9;
  const jigPts: Point2D[] = [];
  for (let i = 0; i <= (isFullCircle ? arcSegs - 1 : arcSegs); i++) {
    const a = (bendAngleRad * i) / arcSegs;
    jigPts.push([jigOuterR * Math.cos(a), jigOuterR * Math.sin(a)]);
  }
  const jigHoles: readonly (readonly Point2D[])[] = isFullCircle ? [circleCW([0, 0], 2 * innerR, arcSegs)] : [];
  if (!isFullCircle) for (let i = arcSegs; i >= 0; i--) { const a = (bendAngleRad * i) / arcSegs; jigPts.push([innerR * Math.cos(a), innerR * Math.sin(a)]); }
  let jMinX = Infinity, jMaxX = -Infinity, jMinY = Infinity, jMaxY = -Infinity;
  for (const [x, y] of jigPts) { if (x < jMinX) jMinX = x; if (x > jMaxX) jMaxX = x; if (y < jMinY) jMinY = y; if (y > jMaxY) jMaxY = y; }

  const patterns: LeatherPattern2D[] = [
    makePattern(`${baseId}-face`, `${facePly.label} (Curved Outer Face)`, facePly.thicknessMm, rectCCW(0, 0, faceLen, W), {
      stitchLines: [{ specId: 'curved-seam', name: 'Face Matched Seam', stitchLine: matingHolesToStitchLine(parity.panelAHoles, parity.lengthAMm, pitchMm, edgeMarginMm) }],
      alignmentNotches: mapNotches('match-a', parity.alignmentNotchesA, 'registration'),
      metadata: { role: 'face', laserCutSafe: isPlySafeForCo2Laser(facePly) },
    }),
    makePattern(`${baseId}-liner`, `${linerPly.label} (Curved Inner Liner)`, linerPly.thicknessMm, rectCCW(0, 0, linerLen, W), {
      stitchLines: [{ specId: 'curved-seam', name: 'Liner Matched Seam', stitchLine: matingHolesToStitchLine(parity.panelBHoles, parity.lengthBMm, pitchMm, edgeMarginMm) }],
      alignmentNotches: mapNotches('match-b', parity.alignmentNotchesB, 'registration'),
      foldCreases: linerCreases,
      metadata: { role: 'liner', laserCutSafe: isPlySafeForCo2Laser(linerPly), hasDryHingeCrease: curvedKinematics.hasBuckleRisk },
    }),
    makePattern(`${baseId}-mandrel-jig`, `Mandrel Assembly Jig (R=${innerR.toFixed(1)} mm)`, 6.0, jigPts, {
      cutHoles: jigHoles,
      metadata: { role: 'assembly-jig', laserCutSafe: true, innerRadiusMm: innerR, neutralAxisRadiusMm: curvedKinematics.neutralAxisRadiusMm, outerRadiusMm: curvedKinematics.outerRadiusMm },
    }),
  ];
  const plyMetrics: SpecialtyPlyCompensationMetric[] = [
    makeMetric(patterns[0]!, 'face', W, faceLen, 0, curvedKinematics.faceLengthAdjustmentMm, parity.sharedHoleCount, isPlySafeForCo2Laser(facePly)),
    makeMetric(patterns[1]!, 'liner', W, linerLen, 0, curvedKinematics.linerLengthAdjustmentMm, parity.sharedHoleCount, isPlySafeForCo2Laser(linerPly)),
    makeMetric(patterns[2]!, 'assembly-jig', jMaxY - jMinY, jMaxX - jMinX, 0, 0, 0, true),
  ];
  const diags = curvedKinematics.hasBuckleRisk ? [`Buckle risk at R=${innerR.toFixed(1)} mm: emitted ${dryHingeW.toFixed(1)} mm dry-hinge glue-mask crease.`] : [];
  return finalizeResult(spec, 'curved-mandrel-strap', spec.name ?? `Curved-Mandrel Laminated Strap (R=${innerR.toFixed(1)} mm)`, baseId, stack, neutralAxis, patterns, plyMetrics, parity.panelAHoles.length === parity.panelBHoles.length, [], diags, { curvedKinematics, matingSeamParity: parity });
}

/** Mode 3: Drop-In / *Doublé-Collé* Bag Liner w/ Mating-Seam Integer Parity (`EQ-LEATH-012`). */
export function buildDropInBagLinerPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  const { baseId, pitchMm, edgeMarginMm, stack, neutralAxis } = validateBase(spec, 'drop-in-bag-liner');
  const shellW = spec.primaryLengthMm, shellH = spec.finishedWidthMm;
  const attachmentMode = spec.dropInLiner?.attachmentMode ?? 'floating-drop-in';
  const gussetDepthMm = spec.dropInLiner?.gussetDepthMm ?? 80;
  const widthEaseMm = spec.dropInLiner?.widthEaseMm ?? 3.0, heightEaseMm = spec.dropInLiner?.heightEaseMm ?? 4.0;
  const topCollarBlendMm = spec.dropInLiner?.topCollarBlendMm ?? 25.0, seamAllowanceMm = spec.dropInLiner?.seamAllowanceMm ?? 6.0;
  assertPositive(gussetDepthMm, 'dropInLiner.gussetDepthMm');
  assertNonNegative(widthEaseMm, 'dropInLiner.widthEaseMm');
  assertNonNegative(heightEaseMm, 'dropInLiner.heightEaseMm');
  assertNonNegative(topCollarBlendMm, 'dropInLiner.topCollarBlendMm');
  assertNonNegative(seamAllowanceMm, 'dropInLiner.seamAllowanceMm');
  if (topCollarBlendMm >= shellH) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `topCollarBlendMm (${topCollarBlendMm}) must be < finishedWidthMm (${shellH}).`);

  const facePly = findPly(stack, 'face');
  const linerPly = findPly(stack, 'liner');
  const coreThicknessMm = stack.plies.filter((p) => p.role !== 'face' && p.role !== 'liner').reduce((s, p) => s + p.thicknessMm, 0);

  let dropInLiner: DropInLinerNegativeEaseResult;
  try {
    dropInLiner = computeDropInLinerNegativeEase({ attachmentMode, shellWidthMm: shellW, shellHeightMm: shellH, gussetDepthMm, shellThicknessMm: facePly.thicknessMm, linerThicknessMm: linerPly.thicknessMm, coreThicknessMm, widthEaseMm, heightEaseMm, topCollarBlendMm, seamAllowanceMm });
  } catch (err) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', err instanceof Error ? err.message : 'Invalid drop-in liner params.');
  }
  if (attachmentMode === 'floating-drop-in' && topCollarBlendMm >= dropInLiner.linerHeightMm) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'topCollarBlendMm must be < linerHeightMm.');
  }

  const linerContour: readonly Point2D[] =
    attachmentMode === 'floating-drop-in' && topCollarBlendMm > 0
      ? (() => {
          const dx = (shellW - dropInLiner.linerWidthMm) / 2;
          const cy = dropInLiner.linerHeightMm - topCollarBlendMm;
          return [[dx, 0], [shellW - dx, 0], [shellW - dx, cy], [shellW, dropInLiner.linerHeightMm], [0, dropInLiner.linerHeightMm], [dx, cy]];
        })()
      : rectCCW(0, 0, dropInLiner.linerWidthMm, dropInLiner.linerHeightMm);

  const shellUPath: readonly Point2D[] = [[edgeMarginMm, shellH], [edgeMarginMm, edgeMarginMm], [shellW - edgeMarginMm, edgeMarginMm], [shellW - edgeMarginMm, shellH]];
  const gussetLen = 2 * (shellH - edgeMarginMm) + (shellW - 2 * edgeMarginMm) - dropInLiner.gussetPerimeterReductionMm;
  if (gussetLen <= pitchMm) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Shortened gusset length is too small for stitch pitch.');

  const parity = solveMatingSeamParity({ panelAPath: shellUPath, panelBPath: [[0, edgeMarginMm], [gussetLen, edgeMarginMm]], targetPitchMm: pitchMm, panelASlantDeg: 42, reverseSlantMirrorB: true, maxEaseStrainRatio: 0.1 });
  const wp = spec.waterproofMembrane;
  const wpOn = wp?.enabled === true;
  const linerLaserSafe = isPlySafeForCo2Laser(linerPly) && (!wpOn || classifyNonLaserableMaterial(wp.materialName) === null);
  const tapeMm = wp?.seamTapeAllowanceMm ?? 20.0;

  const patterns: LeatherPattern2D[] = [
    makePattern(`${baseId}-shell`, `${facePly.label} (Exterior Shell)`, facePly.thicknessMm, rectCCW(0, 0, shellW, shellH), {
      stitchLines: [{ specId: 'shell-gusset-seam', name: 'Shell U-Seam', stitchLine: matingHolesToStitchLine(parity.panelAHoles, parity.lengthAMm, pitchMm, edgeMarginMm) }],
      alignmentNotches: mapNotches('q-shell', parity.alignmentNotchesA, 'center-v'),
      metadata: { role: 'face', laserCutSafe: isPlySafeForCo2Laser(facePly) },
    }),
    makePattern(`${baseId}-liner`, wpOn ? `${linerPly.label} (${wp.materialName})` : `${linerPly.label} (Drop-In Liner)`, linerPly.thicknessMm, linerContour, {
      foldCreases: wpOn ? [{ id: 'seam-tape', start: [tapeMm, tapeMm], end: [Math.max(tapeMm + 1, shellW - tapeMm), tapeMm], label: `Seam Tape (${tapeMm.toFixed(1)} mm)` }] : [],
      metadata: { role: 'liner', laserCutSafe: linerLaserSafe, ...(wpOn ? { materialName: wp.materialName, waterproofNoStitchBelowWaterline: true } : {}) },
    }),
    makePattern(`${baseId}-gusset`, `${linerPly.label} (Inner Gusset)`, linerPly.thicknessMm, rectCCW(0, 0, gussetLen, dropInLiner.linerGussetDepthMm), {
      stitchLines: [{ specId: 'shell-gusset-seam', name: 'Gusset Seam (Reverse Slant)', stitchLine: matingHolesToStitchLine(parity.panelBHoles, parity.lengthBMm, pitchMm, edgeMarginMm) }],
      alignmentNotches: mapNotches('q-gusset', parity.alignmentNotchesB, 'center-v'),
      metadata: { role: 'gusset', laserCutSafe: linerLaserSafe, ...(wpOn ? { materialName: wp.materialName } : {}) },
    }),
  ];
  const plyMetrics: SpecialtyPlyCompensationMetric[] = [
    makeMetric(patterns[0]!, 'face', shellH, shellW, 0, 0, parity.sharedHoleCount, isPlySafeForCo2Laser(facePly)),
    makeMetric(patterns[1]!, 'liner', dropInLiner.linerHeightMm, dropInLiner.linerWidthMm, -dropInLiner.heightReductionMm, -dropInLiner.widthReductionMm, 0, linerLaserSafe),
    makeMetric(patterns[2]!, 'gusset', dropInLiner.linerGussetDepthMm, gussetLen, -dropInLiner.gussetDepthReductionMm, -dropInLiner.gussetPerimeterReductionMm, parity.sharedHoleCount, linerLaserSafe),
  ];
  return finalizeResult(spec, 'drop-in-bag-liner', spec.name ?? `Drop-In Bag Liner (${attachmentMode})`, baseId, stack, neutralAxis, patterns, plyMetrics, parity.panelAHoles.length === parity.panelBHoles.length, [], [], { dropInLiner, matingSeamParity: parity });
}

/** Mode 4: Foam-Compensated Quilted Panel Synthesizer (`EQ-LEATH-012`). */
export function buildQuiltedPanelPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  const { baseId, pitchMm, edgeMarginMm, stack, neutralAxis } = validateBase(spec, 'quilted-panel');
  const W = spec.primaryLengthMm, H = spec.finishedWidthMm;
  const cellW = spec.quilting?.cellWidthMm ?? 25.0, cellH = spec.quilting?.cellHeightMm ?? cellW;
  const angleDeg = spec.quilting?.angleDeg ?? 45.0, foamT = spec.quilting?.foamThicknessMm ?? 3.0, foamInsetMm = spec.quilting?.foamInsetMm ?? 4.0;
  assertPositive(cellW, 'quilting.cellWidthMm');
  assertPositive(cellH, 'quilting.cellHeightMm');
  assertNonNegative(foamT, 'quilting.foamThicknessMm');
  assertNonNegative(foamInsetMm, 'quilting.foamInsetMm');
  if (!Number.isFinite(angleDeg)) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'quilting.angleDeg must be finite.');

  const effFoamInset = Math.max(4.0, foamInsetMm);
  const coreInset = edgeMarginMm + effFoamInset;
  const coreW = W - 2 * coreInset, coreH = H - 2 * coreInset;
  if (coreW <= 0 || coreH <= 0) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Panel too small for edgeMargin + foam inset.');

  const facePly = findPly(stack, 'face');
  const corePly = findPly(stack, 'core');
  const finRect = rectCCW(0, 0, W, H);
  const grid = generateQuiltingGrid({ boundaryPolygon: finRect, cellWidthMm: cellW, cellHeightMm: cellH, angleDeg, foamThicknessMm: foamT, leatherThicknessMm: facePly.thicknessMm, pattern: 'diamond' });
  const preW = W * grid.oversizeScaleFactor;
  const preH = H * grid.oversizeScaleFactor;

  const stitchLines: PatternStitchLine[] = [perimStitch('perim', 'Post-Quilt Perimeter', finRect, pitchMm, edgeMarginMm)];
  for (let i = 0; i < grid.stitchSegments.length; i++) {
    const seg = grid.stitchSegments[i]!;
    if (seg.lengthMm < pitchMm * 0.5) continue;
    stitchLines.push({ specId: `quilt-${String(i)}`, name: `Quilt Track ${String(i + 1)}`, stitchLine: generateStitchLine({ points: [seg.start, seg.end], closed: false, pitch: { kind: 'pricking-iron', pitchMm }, holeStyle: 'french-slit' }) });
  }
  const postHoles = stitchLines.reduce((s, ps) => s + ps.stitchLine.holeCount, 0);

  const patterns: LeatherPattern2D[] = [
    makePattern(`${baseId}-pre-quilt`, `${facePly.label} (Pre-Quilt Oversize Blank)`, facePly.thicknessMm, grid.oversizeCutPolygon, { netContour: finRect, metadata: { role: 'pre-quilt-oversize', laserCutSafe: isPlySafeForCo2Laser(facePly) } }),
    makePattern(`${baseId}-post-quilt`, `${facePly.label} (Post-Quilt Final Trim)`, facePly.thicknessMm, finRect, {
      stitchLines, alignmentNotches: grid.registrationFiducials.slice(0, 8).map((pt, idx) => ({ id: `fid-${String(idx)}`, position: pt, normal: [0, 1], depthMm: 1.0, kind: 'registration' })),
      metadata: { role: 'post-quilt-trim', laserCutSafe: isPlySafeForCo2Laser(facePly) },
    }),
    makePattern(`${baseId}-foam-core`, `${corePly.label} (Recessed Foam Core)`, foamT > 0 ? foamT : corePly.thicknessMm, rectCCW(coreInset, coreInset, coreW, coreH), { metadata: { role: 'core', laserCutSafe: isPlySafeForCo2Laser(corePly), foamInsetFromStitchMm: effFoamInset } }),
  ];
  const plyMetrics: SpecialtyPlyCompensationMetric[] = [
    makeMetric(patterns[0]!, 'pre-quilt-oversize', preH, preW, preH - H, preW - W, 0, isPlySafeForCo2Laser(facePly)),
    makeMetric(patterns[1]!, 'post-quilt-trim', H, W, 0, 0, postHoles, isPlySafeForCo2Laser(facePly)),
    makeMetric(patterns[2]!, 'core', coreH, coreW, coreH - H, coreW - W, 0, isPlySafeForCo2Laser(corePly)),
  ];
  const issues: SpecialtySafetyIssue[] = foamInsetMm < 4.0
    ? [{ code: 'DFM-QUILT-FOAM-INSET', severity: 'warning', message: `foamInsetMm (${foamInsetMm.toFixed(2)} mm) < 4.0 mm; clamped to 4.0 mm.`, suggestedFix: 'Keep foam recessed >= 4.0 mm inside stitch margin.', measuredValue: foamInsetMm, thresholdValue: 4.0 }]
    : [];
  return finalizeResult(spec, 'quilted-panel', spec.name ?? `Quilted Leather Panel (${cellW.toFixed(0)} mm Diamond)`, baseId, stack, neutralAxis, patterns, plyMetrics, true, issues, [], { quiltingShrinkFactor: grid.shrinkageFactor });
}

/** Mode 5: Single-Piece Mystery Braid Blank Synthesizer (`EQ-LEATH-012`). */
export function buildMysteryBraidPatterns(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  const { baseId, stack, neutralAxis } = validateBase(spec, 'mystery-braid-strap');
  const L = spec.primaryLengthMm, W = spec.finishedWidthMm;
  const strandCount = spec.mysteryBraid?.strandCount ?? 3, solidEndMm = spec.mysteryBraid?.solidEndMm ?? 30;
  const temper = spec.mysteryBraid?.temper ?? 'veg-tan', reliefDia = spec.mysteryBraid?.reliefHoleDiameterMm ?? 1.5;
  if (!Number.isInteger(strandCount) || strandCount < 3 || strandCount % 2 === 0) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `mysteryBraid.strandCount must be odd >= 3; got ${String(strandCount)}.`);
  assertPositive(solidEndMm, 'mysteryBraid.solidEndMm');
  assertPositive(reliefDia, 'mysteryBraid.reliefHoleDiameterMm');
  if (reliefDia >= W / strandCount) throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'reliefHoleDiameterMm must be < strand width.');

  let blank;
  try {
    blank = generateMysteryBraidBlank({ finishedLengthMm: L, widthMm: W, strandCount, solidEndMm, temper, reliefHoleDiameterMm: reliefDia });
  } catch (err) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', err instanceof Error ? err.message : 'Invalid mystery braid params.');
  }

  const facePly = findPly(stack, 'face');
  const laserSafe = temper !== 'chrome-tan' && isPlySafeForCo2Laser(facePly);
  const gap = reliefDia / 2 + 0.05;
  const hwMarkers: HardwareMarker[] = blank.slits.map((slit) => {
    const x0 = slit.start[0] + gap;
    const x1 = slit.end[0] - gap;
    const slot = ensurePolygonWinding([[x0, slit.yMm - 0.05], [x1, slit.yMm - 0.05], [x1, slit.yMm + 0.05], [x0, slit.yMm + 0.05]], false);
    return { id: `slit-${String(slit.index)}`, label: `Braid Internal Slit ${String(slit.index + 1)}`, preset: 'custom-oblong', position: [(x0 + x1) / 2, slit.yMm], rotationDeg: 0, primaryDiameterMm: 0.1, slotLengthMm: x1 - x0, cutContours: [slot] };
  });

  const patterns: LeatherPattern2D[] = [
    makePattern(`${baseId}-blank`, `${facePly.label} (${String(strandCount)}-Strand Mystery Braid, ${temper})`, facePly.thicknessMm, blank.outlinePolygon, {
      cutHoles: blank.reliefHoles.map((rh) => circleCW(rh.center, rh.diameterMm, 16)),
      hardwareMarkers: hwMarkers,
      foldCreases: [{ id: 'solid-end-start', start: [solidEndMm, 0], end: [solidEndMm, W], label: 'Solid End' }, { id: 'solid-end-finish', start: [blank.blankLengthMm - solidEndMm, 0], end: [blank.blankLengthMm - solidEndMm, W], label: 'Solid End' }],
      metadata: { role: 'braid-blank', laserCutSafe: laserSafe, temper, strandCount, slitCount: blank.slits.length, reliefHoleCount: blank.reliefHoles.length, reliefHoleDiameterMm: reliefDia },
    }),
  ];
  const plyMetrics: SpecialtyPlyCompensationMetric[] = [makeMetric(patterns[0]!, 'braid-blank', W, blank.blankLengthMm, 0, blank.blankLengthMm - L, 0, laserSafe)];
  return finalizeResult(spec, 'mystery-braid-strap', spec.name ?? `${String(strandCount)}-Strand Mystery Braid (${temper})`, baseId, stack, neutralAxis, patterns, plyMetrics, true, [], [], { mysteryBraidLengthFactor: blank.shortenFactor });
}

/** Validated unified dispatcher across all 5 specialty multi-ply leather constructions. */
export function buildSpecialtyLeatherConstruction(spec: SpecialtyLeatherConstructionSpec): SpecialtyLeatherConstructionResult {
  switch (spec.mode) {
    case 'bombe-strap': return buildBombeCrownPlyPatterns(spec);
    case 'curved-mandrel-strap': return buildCurvedMandrelPlyPatterns(spec);
    case 'drop-in-bag-liner': return buildDropInBagLinerPatterns(spec);
    case 'quilted-panel': return buildQuiltedPanelPatterns(spec);
    case 'mystery-braid-strap': return buildMysteryBraidPatterns(spec);
    default: {
      const unknownMode: never = spec.mode;
      throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `Unsupported specialty mode: ${String(unknownMode)}.`);
    }
  }
}
