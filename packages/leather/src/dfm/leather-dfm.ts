/**
 * 12-Rule Automated Leather Design-for-Manufacturing (DFM) Validation Engine
 * (`DFM-L01` through `DFM-L12`).
 *
 * Deterministically validates multi-layer leather stacks (`LeatherLayerStackV2`),
 * rigid steel/polymer cores, CO2 laser safety bans, edge-finishing compatibility,
 * curved-lamination buckle risk, skive floors, chrome-tan galvanic corrosion,
 * RFID Faraday coverage, adhesive/wax migration, Cobra Class 4 & hardware clearances,
 * and 20T / 40T Herman Schwabe clicker press tonnage in `< 2 ms`.
 *
 * Pure headless TypeScript (zero DOM, Three.js, WebGL, or `occt-wasm` imports).
 * Canonical IEEE-754 double-precision millimeters (`mm`).
 *
 * Grounded in SJ Cad Leather Knowledge Base Volume 8 §12.1.
 */

import {
  getCoreOrLinerById,
  getLeatherPhysicsById,
  type EdgeFinishingStrategy,
} from '../materials/material-physics.js';
import {
  computeCurvedLaminationKinematics,
  computeDissimilarNeutralAxis,
  CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD,
  type CurvedLaminationKinematicsResult,
  type DissimilarNeutralAxisResult,
  type LayerPlyV2,
  type LeatherLayerStackV2,
} from '../patterns/multi-layer-physics.js';
import { LeatherPatternError } from '../patterns/pattern-schema.js';
import {
  LEATHER_DFM_MESSAGES_DATA,
  type LeatherDFMMessageEntry,
  type LeatherDFMMessageKey,
} from './leather-dfm-catalog-data.js';

export interface LeatherDfmCatalogPack {
  readonly messages: Partial<Readonly<Record<LeatherDFMMessageKey, LeatherDFMMessageEntry>>>;
}

/**
 * Hydrate declarative DFM message & remediation templates from SW-precached
 * `/knowledge/leather-knowledge-v1.json` (`W12-R5b`).
 */
export function hydrateLeatherDfmCatalog(pack: LeatherDfmCatalogPack): void {
  Object.assign(LEATHER_DFM_MESSAGES_DATA, pack.messages);
}

function interpolateDfm(template: string, vars: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '');
}

function buildDfmIssue(
  ruleId: LeatherDFMRuleId,
  severity: LeatherDFMSeverity,
  messageKey: LeatherDFMMessageKey,
  vars: Readonly<Record<string, string>>,
  extras?: {
    readonly plyId?: string | undefined;
    readonly measuredValue?: number | undefined;
    readonly thresholdValue?: number | undefined;
  },
): LeatherDFMIssue {
  const entry = LEATHER_DFM_MESSAGES_DATA[messageKey];
  return {
    ruleId,
    severity,
    title: entry !== undefined ? entry.title : ruleId,
    message: entry !== undefined ? interpolateDfm(entry.message, vars) : ruleId,
    remedy: entry !== undefined ? interpolateDfm(entry.remedy, vars) : '',
    ...(extras?.plyId !== undefined ? { plyId: extras.plyId } : {}),
    ...(extras?.measuredValue !== undefined ? { measuredValue: extras.measuredValue } : {}),
    ...(extras?.thresholdValue !== undefined ? { thresholdValue: extras.thresholdValue } : {}),
  };
}

/** Cobra Class 4 published maximum sewing thickness ceiling (`7/8 in = 22.2 mm`, `OWNER-INPUTS.md` §2). */
export const COBRA_CLASS_4_MAX_STACK_MM = 22.2;
/** Mandatory minimum corner fillet radius on rigid metal/Kydex/G10 cores (`DFM-L02`). */
export const MIN_RIGID_CORE_CORNER_RADIUS_MM = 3.0;
/** Mandatory minimum distance past buckle fold before rigid core starts (`DFM-L03`). */
export const MIN_CORE_PAST_BUCKLE_FOLD_MM = 25.0;
/** Mandatory minimum radial enlargement on concentric core holes (`DFM-L03`). */
export const MIN_CORE_HOLE_RADIAL_CLEARANCE_MM = 0.5;
/** Mandatory minimum RFID Faraday shadow margin past ISO ID-1 card edges (`DFM-L09`). */
export const MIN_RFID_CARD_SHADOW_MARGIN_MM = 8.0;
/** Standard owner clicker press capacities in short tons (20T + Herman Schwabe 40T). */
export const OWNER_CLICKER_PRESS_20T = 20;
export const OWNER_CLICKER_PRESS_40T = 40;

/** Canonical identifiers for all 12 automated leather DFM validation rules. */
export type LeatherDFMRuleId =
  | 'DFM-L01'
  | 'DFM-L02'
  | 'DFM-L03'
  | 'DFM-L04'
  | 'DFM-L05'
  | 'DFM-L06'
  | 'DFM-L07'
  | 'DFM-L08'
  | 'DFM-L09'
  | 'DFM-L10'
  | 'DFM-L11'
  | 'DFM-L12';

export const ALL_LEATHER_DFM_RULES: readonly LeatherDFMRuleId[] = Object.freeze([
  'DFM-L01',
  'DFM-L02',
  'DFM-L03',
  'DFM-L04',
  'DFM-L05',
  'DFM-L06',
  'DFM-L07',
  'DFM-L08',
  'DFM-L09',
  'DFM-L10',
  'DFM-L11',
  'DFM-L12',
] as const);

export type LeatherDFMSeverity = 'error' | 'warning';

export type LeatherProductCategory =
  | 'belt'
  | 'wallet'
  | 'bag'
  | 'watch-strap'
  | 'holster'
  | 'sheath'
  | 'watch-roll'
  | 'general';

export type LeatherCutProcess =
  | 'co2-laser'
  | 'clicker-die'
  | 'cnc-router'
  | 'waterjet'
  | 'fiber-laser'
  | 'knife-shear';

export type AdhesiveApplicationMethod =
  | 'solvent-contact-cement'
  | 'water-based-contact-cement'
  | 'pu-contact-cement'
  | 'dry-film'
  | 'fusible-backing'
  | 'floating-drop-in';

/** Rigid core geometric parameters audited by `DFM-L01`, `DFM-L02`, and `DFM-L03`. */
export interface DFMCoreGeometryInput {
  readonly isRigidCore?: boolean | undefined;
  /** Inward inset of core edge from finished strap/panel edge in mm. */
  readonly coreInsetMm?: number | undefined;
  /** Minimum mandatory needle clearance inside stitch line in mm (default `1.5 mm`, or `2.0 mm` for steel). */
  readonly minCoreStitchClearanceMm?: number | undefined;
  /** Optional strap/panel finished width in mm for computing recommended max core width. */
  readonly strapWidthMm?: number | undefined;
  /** Smallest corner fillet radius on the rigid core contour in mm (`>= 3.0 mm` required). */
  readonly minCoreCornerRadiusMm?: number | undefined;
  /** Distance from chape tail (`x = 0`) to start of rigid core in mm. */
  readonly coreStartFromChapeTailMm?: number | undefined;
  /** Buckle-fold station `F` in mm (core must start at `>= F + 25 mm`). */
  readonly buckleFoldMm?: number | undefined;
  /** Radial clearance between punched leather holes and concentric core cutouts in mm (`>= 0.5 mm`). */
  readonly coreHoleRadialClearanceMm?: number | undefined;
}

/** Skiving operation audited against material minimum skive floors (`DFM-L07`). */
export interface DFMSkiveOperationInput {
  readonly plyId: string;
  readonly zoneLabel?: string | undefined;
  readonly targetEdgeThicknessMm: number;
  /** Optional explicit override of material's `minSafeSkiveThicknessMm`. */
  readonly minSafeSkiveThicknessMm?: number | undefined;
}

/** Curved bend or fold zone audited for flat-glue inner compressive buckling (`DFM-L06`). */
export interface DFMBendZoneInput {
  readonly bendAngleRad: number;
  readonly innerMandrelRadiusMm: number;
}

/** RFID Faraday shielding geometry audited by `DFM-L09`. */
export interface DFMRfidShieldingInput {
  readonly enabled: boolean;
  /** Minimum shielding overhang past ISO ID-1 card (`85.60 × 53.98 mm`) perimeter in mm (`>= 8.0 mm`). */
  readonly rfidMarginPastCardMm: number;
  /** True if shielding foil is split/gapped across the wallet center spine fold. */
  readonly splitAcrossSpineFold?: boolean | undefined;
}

/** Hardware & sewing-machine clearance parameters audited by `DFM-L11`. */
export interface DFMHardwareFitInput {
  /** Override sewing-machine stack thickness ceiling (default `22.2 mm` Cobra Class 4). */
  readonly maxSewingStackMm?: number | undefined;
  /** Folded chape (doubled turnback) thickness in mm checked against `buckleSlotClearanceMm`. */
  readonly foldedChapeThicknessMm?: number | undefined;
  readonly buckleSlotClearanceMm?: number | undefined;
  /** Watch-strap lug fold thickness in mm checked against `watchCaseLugClearanceMm`. */
  readonly watchLugFoldThicknessMm?: number | undefined;
  readonly watchCaseLugClearanceMm?: number | undefined;
}

/** Clicker press cutting tonnage parameters audited by `DFM-L12`. */
export interface DFMClickerPressInput {
  /** Total linear cutting-rule perimeter length in mm. */
  readonly cuttingRuleLengthMm: number;
  /** Material shear force factor in `lbf/mm` of cutting rule. */
  readonly shearFactor: number;
  /** Ejection-rubber compression multiplier (typically `1.0–1.25`, default `1.15`). */
  readonly rubberFactor?: number | undefined;
  /** Assigned clicker press rated capacity in short tons (e.g. `20` or `40` Herman Schwabe). */
  readonly pressCapacityTons: number;
}

/** Complete input contract for `validateLeatherStackDFM`. */
export interface LeatherStackDFMInput {
  readonly stack: LeatherLayerStackV2;
  readonly productType?: LeatherProductCategory | undefined;
  /** Stitch-line inward edge margin in mm (used with `coreGeometry` for `DFM-L01`). */
  readonly stitchEdgeMarginMm?: number | undefined;
  /** Selected edge-finishing strategy (`DFM-L05`). */
  readonly edgeStrategy?: EdgeFinishingStrategy | undefined;
  /** Target cutting process(es) (`DFM-L04`). */
  readonly cutMethod?: LeatherCutProcess | undefined;
  readonly exportTargets?: readonly LeatherCutProcess[] | undefined;
  /** Adhesive application method (`DFM-L10`). */
  readonly adhesiveMethod?: AdhesiveApplicationMethod | undefined;
  /** True when the interior liner is light-colored (triggers wax-migration check on hot-stuffed faces). */
  readonly linerIsLightColored?: boolean | undefined;
  /** True when an explicit wax/oil barrier interlining (e.g. Velodon) separates face & liner. */
  readonly hasBarrierInterlining?: boolean | undefined;
  readonly coreGeometry?: DFMCoreGeometryInput | undefined;
  readonly bendZone?: DFMBendZoneInput | undefined;
  readonly skiveOperations?: readonly DFMSkiveOperationInput[] | undefined;
  readonly rfidShielding?: DFMRfidShieldingInput | undefined;
  readonly hardwareFit?: DFMHardwareFitInput | undefined;
  readonly clickerPress?: DFMClickerPressInput | undefined;
}

/** Single structured DFM finding emitted by `validateLeatherStackDFM`. */
export interface LeatherDFMIssue {
  readonly ruleId: LeatherDFMRuleId;
  readonly severity: LeatherDFMSeverity;
  readonly title: string;
  readonly message: string;
  readonly remedy: string;
  readonly plyId?: string | undefined;
  readonly measuredValue?: number | undefined;
  readonly thresholdValue?: number | undefined;
}

/** Deterministic validation report returned by `validateLeatherStackDFM`. */
export interface LeatherDFMReport {
  /** True when zero `'error'` severity issues occurred (warnings do not block pass). */
  readonly passed: boolean;
  readonly errorCount: number;
  readonly warningCount: number;
  readonly issues: readonly LeatherDFMIssue[];
  readonly evaluatedRules: readonly LeatherDFMRuleId[];
  readonly neutralAxis: DissimilarNeutralAxisResult;
  readonly curvedKinematics?: CurvedLaminationKinematicsResult | undefined;
  readonly clickerTonnageTons?: number | undefined;
}

interface ResolvedPlyFlags {
  readonly ply: LayerPlyV2;
  readonly isRigidCore: boolean;
  readonly laserCutSafe: boolean;
  readonly laserBanReason?: string | undefined;
  readonly burnishable: boolean;
  readonly highWaxOilContent: boolean;
  readonly chromeMetalCorrosionRisk: boolean;
  readonly requiresDryFilmOrBacking: boolean;
  readonly minSafeSkiveThicknessMm?: number | undefined;
  readonly minStitchClearanceMm?: number | undefined;
}

function resolvePlyFlags(ply: LayerPlyV2): ResolvedPlyFlags {
  const leatherRef = ply.materialId !== undefined ? getLeatherPhysicsById(ply.materialId) : undefined;
  const techRef = ply.materialId !== undefined ? getCoreOrLinerById(ply.materialId) : undefined;

  const isRigidCore =
    ply.role === 'core' &&
    (techRef !== undefined
      ? techRef.category === 'rigid-core' || techRef.stitchClass === 'needle-clear-inset'
      : true);

  const laserCutSafe =
    ply.laserCutSafe ?? leatherRef?.laserCutSafe ?? techRef?.laserCutSafe ?? true;
  const burnishable =
    ply.burnishable ?? leatherRef?.burnishable ?? techRef?.burnishable ?? (ply.role === 'face' || ply.role === 'liner');
  const highWaxOilContent = ply.highWaxOilContent ?? leatherRef?.highWaxOilContent ?? false;
  const chromeMetalCorrosionRisk =
    ply.chromeMetalCorrosionRisk ??
    leatherRef?.chromeMetalCorrosionRisk ??
    techRef?.chromeMetalCorrosionRisk ??
    false;
  const requiresDryFilmOrBacking =
    ply.requiresDryFilmOrBacking ?? techRef?.requiresDryFilmOrBacking ?? false;
  const minSafeSkiveThicknessMm =
    ply.minSafeSkiveThicknessMm ?? leatherRef?.minSafeSkiveThicknessMm;
  const minStitchClearanceMm = techRef?.minStitchClearanceMm;
  const laserBanReason = techRef?.laserBanReason;

  return {
    ply,
    isRigidCore,
    laserCutSafe,
    ...(laserBanReason !== undefined ? { laserBanReason } : {}),
    burnishable,
    highWaxOilContent,
    chromeMetalCorrosionRisk,
    requiresDryFilmOrBacking,
    ...(minSafeSkiveThicknessMm !== undefined ? { minSafeSkiveThicknessMm } : {}),
    ...(minStitchClearanceMm !== undefined ? { minStitchClearanceMm } : {}),
  };
}

/**
 * Execute all 12 Automated Leather DFM Rules (`DFM-L01`..`DFM-L12`) deterministically
 * over a multi-layer leather stack and manufacturing context.
 */
export function validateLeatherStackDFM(input: LeatherStackDFMInput): LeatherDFMReport {
  if (input.stack.plies.length === 0) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      'validateLeatherStackDFM requires a LeatherLayerStackV2 with at least one ply.',
    );
  }

  const issues: LeatherDFMIssue[] = [];
  const resolvedPlies = input.stack.plies.map(resolvePlyFlags);
  const neutralAxis = computeDissimilarNeutralAxis(input.stack);

  const corePly = resolvedPlies.find((p) => p.ply.role === 'core');
  const hasRigidCore =
    input.coreGeometry?.isRigidCore ?? (corePly !== undefined ? corePly.isRigidCore : false);

  // ── DFM-L01: Core-to-stitch needle clearance (HARD ERROR) ──────────────────
  if (
    input.coreGeometry?.coreInsetMm !== undefined &&
    input.stitchEdgeMarginMm !== undefined
  ) {
    const minClearance =
      input.coreGeometry.minCoreStitchClearanceMm ??
      corePly?.minStitchClearanceMm ??
      1.5;
    const actualClearance = input.coreGeometry.coreInsetMm - input.stitchEdgeMarginMm;
    if (actualClearance < minClearance - 1e-9) {
      const maxCoreWidthNote =
        input.coreGeometry.strapWidthMm !== undefined
          ? ` Max safe core width = ${(input.coreGeometry.strapWidthMm - 2 * (input.stitchEdgeMarginMm + minClearance)).toFixed(2)} mm.`
          : '';
      issues.push(
        buildDfmIssue(
          'DFM-L01',
          'error',
          'DFM-L01',
          {
            coreInsetMm: input.coreGeometry.coreInsetMm.toFixed(2),
            stitchEdgeMarginMm: input.stitchEdgeMarginMm.toFixed(2),
            actualClearance: actualClearance.toFixed(2),
            minClearance: minClearance.toFixed(2),
            minInsetMm: (input.stitchEdgeMarginMm + minClearance).toFixed(2),
            maxCoreWidthNote,
          },
          {
            plyId: corePly?.ply.id,
            measuredValue: actualClearance,
            thresholdValue: minClearance,
          },
        ),
      );
    }
  }

  // ── DFM-L02: Rigid core corner-radius guard (HARD ERROR) ───────────────────
  if (hasRigidCore && input.coreGeometry?.minCoreCornerRadiusMm !== undefined) {
    const r = input.coreGeometry.minCoreCornerRadiusMm;
    if (r < MIN_RIGID_CORE_CORNER_RADIUS_MM - 1e-9) {
      issues.push(
        buildDfmIssue(
          'DFM-L02',
          'error',
          'DFM-L02',
          {
            radiusMm: r.toFixed(2),
            minRadiusMm: MIN_RIGID_CORE_CORNER_RADIUS_MM.toFixed(1),
          },
          {
            plyId: corePly?.ply.id,
            measuredValue: r,
            thresholdValue: MIN_RIGID_CORE_CORNER_RADIUS_MM,
          },
        ),
      );
    }
  }

  // ── DFM-L03: Core fold & hole clearance (HARD ERROR) ───────────────────────
  if (hasRigidCore && input.coreGeometry !== undefined) {
    if (
      input.coreGeometry.coreStartFromChapeTailMm !== undefined &&
      input.coreGeometry.buckleFoldMm !== undefined
    ) {
      const minStart = input.coreGeometry.buckleFoldMm + MIN_CORE_PAST_BUCKLE_FOLD_MM;
      if (input.coreGeometry.coreStartFromChapeTailMm < minStart - 1e-9) {
        issues.push(
          buildDfmIssue(
            'DFM-L03',
            'error',
            'DFM-L03-fold',
            {
              coreStartMm: input.coreGeometry.coreStartFromChapeTailMm.toFixed(2),
              minStartMm: minStart.toFixed(2),
            },
            {
              plyId: corePly?.ply.id,
              measuredValue: input.coreGeometry.coreStartFromChapeTailMm,
              thresholdValue: minStart,
            },
          ),
        );
      }
    }

    if (
      input.coreGeometry.coreHoleRadialClearanceMm !== undefined &&
      input.coreGeometry.coreHoleRadialClearanceMm < MIN_CORE_HOLE_RADIAL_CLEARANCE_MM - 1e-9
    ) {
      issues.push(
        buildDfmIssue(
          'DFM-L03',
          'error',
          'DFM-L03-hole',
          {
            clearanceMm: input.coreGeometry.coreHoleRadialClearanceMm.toFixed(2),
            minClearanceMm: MIN_CORE_HOLE_RADIAL_CLEARANCE_MM.toFixed(2),
          },
          {
            plyId: corePly?.ply.id,
            measuredValue: input.coreGeometry.coreHoleRadialClearanceMm,
            thresholdValue: MIN_CORE_HOLE_RADIAL_CLEARANCE_MM,
          },
        ),
      );
    }
  }

  // ── DFM-L04: CO2 laser toxic-fume interlock (HARD ERROR) ───────────────────
  const targets = new Set<LeatherCutProcess>(input.exportTargets ?? []);
  if (input.cutMethod !== undefined) {
    targets.add(input.cutMethod);
  }
  if (targets.has('co2-laser')) {
    for (const rp of resolvedPlies) {
      if (!rp.laserCutSafe) {
        issues.push(
          buildDfmIssue(
            'DFM-L04',
            'error',
            'DFM-L04',
            {
              plyLabel: rp.ply.label,
              materialRef: rp.ply.materialId ?? rp.ply.id,
              banReasonNote: rp.laserBanReason !== undefined ? ` ${rp.laserBanReason}` : '',
            },
            { plyId: rp.ply.id },
          ),
        );
      }
    }
  }

  // ── DFM-L05: Edge-finish vs. tannage validator (WARNING) ───────────────────
  if (input.edgeStrategy === 'raw-burnish') {
    for (const rp of resolvedPlies) {
      if (
        !rp.burnishable &&
        (rp.ply.role === 'face' || rp.ply.role === 'liner' || rp.ply.role === 'interlining')
      ) {
        issues.push(
          buildDfmIssue('DFM-L05', 'warning', 'DFM-L05', { plyLabel: rp.ply.label }, { plyId: rp.ply.id }),
        );
      }
    }
  }

  // ── DFM-L06: Curved-lamination buckle risk (WARNING) ───────────────────────
  let curvedKinematics: CurvedLaminationKinematicsResult | undefined;
  if (input.bendZone !== undefined) {
    curvedKinematics = computeCurvedLaminationKinematics({
      bendAngleRad: input.bendZone.bendAngleRad,
      innerMandrelRadiusMm: input.bendZone.innerMandrelRadiusMm,
      stack: input.stack,
      attachmentMode: input.stack.attachmentMode,
    });
    if (
      input.stack.attachmentMode === 'full-glue' &&
      Math.abs(curvedKinematics.innerCompressiveStrain) >
        CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD
    ) {
      const absPct = Math.abs(curvedKinematics.innerCompressiveStrain) * 100;
      issues.push(
        buildDfmIssue(
          'DFM-L06',
          'warning',
          'DFM-L06',
          {
            mandrelMm: input.bendZone.innerMandrelRadiusMm.toFixed(1),
            absPct: absPct.toFixed(2),
            thresholdPct: (CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD * 100).toFixed(1),
            kEff: curvedKinematics.effectiveNeutralAxisFactorK.toFixed(3),
            recommendedMandrelMm: curvedKinematics.recommendedMandrelRadiusMm.toFixed(1),
            dryHingeMm: curvedKinematics.recommendedDryHingeWidthMm.toFixed(1),
          },
          {
            measuredValue: Math.abs(curvedKinematics.innerCompressiveStrain),
            thresholdValue: CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD,
          },
        ),
      );
    }
  }

  // ── DFM-L07: Top-grain minimum skive floor (WARNING) ───────────────────────
  if (input.skiveOperations !== undefined) {
    for (const skive of input.skiveOperations) {
      const rp = resolvedPlies.find((p) => p.ply.id === skive.plyId);
      const floor = skive.minSafeSkiveThicknessMm ?? rp?.minSafeSkiveThicknessMm;
      if (floor !== undefined && skive.targetEdgeThicknessMm < floor - 1e-9) {
        issues.push(
          buildDfmIssue(
            'DFM-L07',
            'warning',
            'DFM-L07',
            {
              plyLabel: rp?.ply.label ?? skive.plyId,
              zoneNote: skive.zoneLabel !== undefined ? ` (${skive.zoneLabel})` : '',
              targetMm: skive.targetEdgeThicknessMm.toFixed(2),
              floorMm: floor.toFixed(2),
            },
            {
              plyId: skive.plyId,
              measuredValue: skive.targetEdgeThicknessMm,
              thresholdValue: floor,
            },
          ),
        );
      }
    }
  }

  // ── DFM-L08: Chrome-tan metal corrosion / galvanic guard (WARNING) ─────────
  const metalContactProduct =
    input.productType === 'holster' ||
    input.productType === 'sheath' ||
    input.productType === 'watch-roll';
  if (metalContactProduct) {
    for (const rp of resolvedPlies) {
      if (rp.chromeMetalCorrosionRisk) {
        issues.push(
          buildDfmIssue(
            'DFM-L08',
            'warning',
            'DFM-L08',
            { plyLabel: rp.ply.label, productType: input.productType },
            { plyId: rp.ply.id },
          ),
        );
      }
    }
  }

  // ── DFM-L09: RFID Faraday shadow & overlap check (WARNING) ─────────────────
  if (input.rfidShielding?.enabled === true) {
    if (input.rfidShielding.rfidMarginPastCardMm < MIN_RFID_CARD_SHADOW_MARGIN_MM - 1e-9) {
      issues.push(
        buildDfmIssue(
          'DFM-L09',
          'warning',
          'DFM-L09-margin',
          {
            marginMm: input.rfidShielding.rfidMarginPastCardMm.toFixed(2),
            minMarginMm: MIN_RFID_CARD_SHADOW_MARGIN_MM.toFixed(1),
          },
          {
            measuredValue: input.rfidShielding.rfidMarginPastCardMm,
            thresholdValue: MIN_RFID_CARD_SHADOW_MARGIN_MM,
          },
        ),
      );
    }
    if (input.rfidShielding.splitAcrossSpineFold === true) {
      issues.push(buildDfmIssue('DFM-L09', 'warning', 'DFM-L09-spine', {}));
    }
  }

  // ── DFM-L10: Adhesive bleed & wax-migration guard (WARNING) ────────────────
  const adhesiveIsSafeForTextiles =
    input.adhesiveMethod === 'dry-film' ||
    input.adhesiveMethod === 'fusible-backing' ||
    input.adhesiveMethod === 'floating-drop-in' ||
    input.stack.attachmentMode === 'floating-drop-in';

  for (const rp of resolvedPlies) {
    if (rp.requiresDryFilmOrBacking && !adhesiveIsSafeForTextiles) {
      issues.push(
        buildDfmIssue('DFM-L10', 'warning', 'DFM-L10-textile', { plyLabel: rp.ply.label }, { plyId: rp.ply.id }),
      );
    }
  }

  const facePly = resolvedPlies.find((p) => p.ply.role === 'face');
  const linerPly = resolvedPlies.find((p) => p.ply.role === 'liner');
  const hasVelodonOrBarrier =
    input.hasBarrierInterlining === true ||
    resolvedPlies.some(
      (p) => p.ply.role === 'interlining' || p.ply.materialId === 'velodon-reinforcement',
    );
  if (
    facePly !== undefined &&
    facePly.highWaxOilContent &&
    linerPly !== undefined &&
    input.linerIsLightColored === true &&
    linerPly.ply.thicknessMm < 1.2 &&
    !hasVelodonOrBarrier
  ) {
    issues.push(
      buildDfmIssue(
        'DFM-L10',
        'warning',
        'DFM-L10-wax',
        {
          faceLabel: facePly.ply.label,
          linerLabel: linerPly.ply.label,
          linerThicknessMm: linerPly.ply.thicknessMm.toFixed(2),
        },
        {
          plyId: linerPly.ply.id,
          measuredValue: linerPly.ply.thicknessMm,
          thresholdValue: 1.2,
        },
      ),
    );
  }

  // ── DFM-L11: Total stack vs. Cobra Class 4 & hardware fit ceiling (ERROR) ──
  const maxSewingStackMm = input.hardwareFit?.maxSewingStackMm ?? COBRA_CLASS_4_MAX_STACK_MM;
  const worstCaseMaxMm = neutralAxis.thicknessBand.worstCaseMaxMm;
  if (worstCaseMaxMm > maxSewingStackMm + 1e-9) {
    issues.push(
      buildDfmIssue(
        'DFM-L11',
        'error',
        'DFM-L11-stack',
        {
          worstCaseMaxMm: worstCaseMaxMm.toFixed(2),
          maxSewingStackMm: maxSewingStackMm.toFixed(1),
          excessMm: (worstCaseMaxMm - maxSewingStackMm).toFixed(2),
        },
        { measuredValue: worstCaseMaxMm, thresholdValue: maxSewingStackMm },
      ),
    );
  }

  if (
    input.hardwareFit?.foldedChapeThicknessMm !== undefined &&
    input.hardwareFit.buckleSlotClearanceMm !== undefined &&
    input.hardwareFit.foldedChapeThicknessMm > input.hardwareFit.buckleSlotClearanceMm + 1e-9
  ) {
    const excess =
      input.hardwareFit.foldedChapeThicknessMm - input.hardwareFit.buckleSlotClearanceMm;
    issues.push(
      buildDfmIssue(
        'DFM-L11',
        'error',
        'DFM-L11-chape',
        {
          foldedMm: input.hardwareFit.foldedChapeThicknessMm.toFixed(2),
          clearanceMm: input.hardwareFit.buckleSlotClearanceMm.toFixed(2),
          excessMm: excess.toFixed(2),
        },
        {
          measuredValue: input.hardwareFit.foldedChapeThicknessMm,
          thresholdValue: input.hardwareFit.buckleSlotClearanceMm,
        },
      ),
    );
  }

  if (
    input.hardwareFit?.watchLugFoldThicknessMm !== undefined &&
    input.hardwareFit.watchCaseLugClearanceMm !== undefined &&
    input.hardwareFit.watchLugFoldThicknessMm > input.hardwareFit.watchCaseLugClearanceMm + 1e-9
  ) {
    const excess =
      input.hardwareFit.watchLugFoldThicknessMm - input.hardwareFit.watchCaseLugClearanceMm;
    issues.push(
      buildDfmIssue(
        'DFM-L11',
        'error',
        'DFM-L11-lug',
        {
          lugFoldMm: input.hardwareFit.watchLugFoldThicknessMm.toFixed(2),
          clearanceMm: input.hardwareFit.watchCaseLugClearanceMm.toFixed(2),
          excessMm: excess.toFixed(2),
        },
        {
          measuredValue: input.hardwareFit.watchLugFoldThicknessMm,
          thresholdValue: input.hardwareFit.watchCaseLugClearanceMm,
        },
      ),
    );
  }

  // ── DFM-L12: Clicker press 20T / 40T Herman Schwabe tonnage gate (WARNING) ─
  let clickerTonnageTons: number | undefined;
  if (input.clickerPress !== undefined) {
    const { cuttingRuleLengthMm, shearFactor, pressCapacityTons } = input.clickerPress;
    const rubberFactor = input.clickerPress.rubberFactor ?? 1.15;
    if (
      !Number.isFinite(cuttingRuleLengthMm) ||
      cuttingRuleLengthMm <= 0 ||
      !Number.isFinite(shearFactor) ||
      shearFactor <= 0 ||
      !Number.isFinite(rubberFactor) ||
      rubberFactor <= 0 ||
      !Number.isFinite(pressCapacityTons) ||
      pressCapacityTons <= 0
    ) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        'clickerPress parameters (cuttingRuleLengthMm, shearFactor, rubberFactor, pressCapacityTons) must be positive finite numbers.',
      );
    }
    clickerTonnageTons = (cuttingRuleLengthMm * shearFactor * rubberFactor) / 2000;
    if (clickerTonnageTons > pressCapacityTons + 1e-9) {
      const msgKey: LeatherDFMMessageKey =
        pressCapacityTons < OWNER_CLICKER_PRESS_40T &&
        clickerTonnageTons <= OWNER_CLICKER_PRESS_40T
          ? 'DFM-L12-route-40t'
          : 'DFM-L12-two-hit';
      issues.push(
        buildDfmIssue(
          'DFM-L12',
          'warning',
          msgKey,
          {
            tonnageTons: clickerTonnageTons.toFixed(2),
            pressCapacityTons: pressCapacityTons.toFixed(1),
            pressCapacityRaw: String(pressCapacityTons),
          },
          { measuredValue: clickerTonnageTons, thresholdValue: pressCapacityTons },
        ),
      );
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    passed: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    evaluatedRules: ALL_LEATHER_DFM_RULES,
    neutralAxis,
    ...(curvedKinematics !== undefined ? { curvedKinematics } : {}),
    ...(clickerTonnageTons !== undefined ? { clickerTonnageTons } : {}),
  };
}
