/**
 * Multi-Ply Specialty Leather Cut-List, Signed Area, Cutting-Rule Clicker-Press
 * Tonnage (`20T`/`40T` Herman Schwabe, Zero-Fabrication), Cobra Class 4 BOM &
 * `DFM-L04` CO2 Laser Safety Interlock (`EQ-LEATH-013`).
 * Pure headless TypeScript (0 DOM/Three.js/OCCT imports), canonical IEEE-754 mm.
 */

import { signedPolygonArea } from '@sjcad/interchange';
import {
  OWNER_CLICKER_PRESS_20T,
  OWNER_CLICKER_PRESS_40T,
  type LeatherCutProcess,
} from '../dfm/leather-dfm.js';
import { MM_PER_INCH, type Point2D } from '../stitch-line.js';
import { getThreadSpec, recommendCobraClass4Setup } from '../stitching/catalog.js';
import { computeStitchLaceBom } from '../stitching/stitch-lace-dfm.js';
import { LeatherPatternError, type LeatherPattern2D } from './pattern-schema.js';
import {
  classifyNonLaserableMaterial,
  type NonLaserableMaterialClass,
  type SpecialtyLeatherConstructionResult,
} from './specialty-construction.js';

/** Exact square millimeters per square foot: `(12 * 25.4)^2 = 92903.04`. */
export const MM2_PER_SQ_FT = 92903.04;

export type SpecialtyDisplayUnit = 'mm' | 'in' | 'um';

export interface SpecialtyCutListOptions {
  readonly cutProcess: LeatherCutProcess;
  readonly tonnageFactorTonsPerInch?: number | null | undefined;
  readonly batchQuantity?: number | undefined;
  readonly displayUnit?: SpecialtyDisplayUnit | undefined;
  readonly threadId?: string | undefined;
}

export interface SpecialtyCutListPlyRow {
  readonly plyId: string;
  readonly label: string;
  readonly role: string;
  readonly widthMm: number;
  readonly lengthMm: number;
  readonly areaMm2: number;
  readonly areaSqFt: number;
  readonly cuttingRuleLengthMm: number;
  readonly cuttingRuleLengthIn: number;
  readonly stitchHoleCount: number;
  readonly widthDeltaMm: number;
  readonly lengthDeltaMm: number;
  readonly laserSafe: boolean;
}

export interface MultiPlyClickerTonnageEvaluation {
  readonly totalRuleLengthIn: number;
  readonly tonnageStatus: 'unknown_factor' | 'fits-20t' | 'fits-40t-only' | 'exceeds-40t';
  readonly requiredTonnageTons: number | null;
  readonly recommendedPress: string;
}

export interface SpecialtyCutListReport {
  readonly schemaVersion: '1.0.0';
  readonly mode: SpecialtyLeatherConstructionResult['mode'];
  readonly title: string;
  readonly cutProcess: LeatherCutProcess;
  readonly batchQuantity: number;
  readonly plyRows: readonly SpecialtyCutListPlyRow[];
  readonly totalAreaMm2: number;
  readonly totalAreaSqFt: number;
  readonly totalCuttingRuleMm: number;
  readonly totalCuttingRuleIn: number;
  readonly totalStitchHoles: number;
  readonly co2LaserBlocked: boolean;
  readonly co2LaserBlockedPlies: readonly string[];
  readonly safeCuttingFallback: 'clicker-die-hardened' | 'knife-shear' | 'wire-cut' | null;
  readonly blockingErrors: readonly string[];
  readonly tonnageStatus: MultiPlyClickerTonnageEvaluation['tonnageStatus'];
  readonly requiredTonnageTons: number | null;
  readonly recommendedPress: string;
  readonly estimatedThreadLengthMm: number;
  readonly recommendedCobraNeedleNm: number;
  readonly cutListMarkdown: string;
}

/** Exact conversion from canonical `mm` to display unit (`0.000 um` parity). */
export function convertSpecialtyLengthFromMm(mm: number, unit: SpecialtyDisplayUnit): number {
  if (!Number.isFinite(mm)) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `Length must be finite; got ${String(mm)}.`);
  }
  return unit === 'in' ? mm / MM_PER_INCH : unit === 'um' ? mm * 1000 : mm;
}

/** Exact conversion from display unit back to canonical `mm` (`0.000 um` parity). */
export function convertSpecialtyLengthToMm(value: number, unit: SpecialtyDisplayUnit): number {
  if (!Number.isFinite(value)) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `Display value must be finite; got ${String(value)}.`);
  }
  return unit === 'in' ? value * MM_PER_INCH : unit === 'um' ? value / 1000 : value;
}

function formatDim(mm: number, unit: SpecialtyDisplayUnit): string {
  const val = convertSpecialtyLengthFromMm(mm, unit);
  return unit === 'in' ? `${val.toFixed(6)} in` : unit === 'um' ? `${val.toFixed(1)} um` : `${val.toFixed(3)} mm`;
}

/** Closed-loop Euclidean perimeter of a 2D polygon ring in canonical `mm`. */
export function computePolygonPerimeterMm(ring: readonly Point2D[]): number {
  if (ring.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    if (!Number.isFinite(a[0]) || !Number.isFinite(a[1]) || !Number.isFinite(b[0]) || !Number.isFinite(b[1])) {
      throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', 'Polygon ring contains non-finite coordinates.');
    }
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  return total;
}

/** Exact linear steel cutting-rule length of a `LeatherPattern2D` in canonical `mm` (`OR-11`). */
export function computePatternCuttingRuleMm(pattern: LeatherPattern2D): number {
  let total = computePolygonPerimeterMm(pattern.cutContour);
  for (const hole of pattern.cutHoles) total += computePolygonPerimeterMm(hole);
  for (const hw of pattern.hardwareMarkers) {
    if (hw.cutContours !== undefined) {
      for (const ring of hw.cutContours) total += computePolygonPerimeterMm(ring);
    }
  }
  return total;
}

function computePatternNetAreaMm2(pattern: LeatherPattern2D): number {
  let area = Math.abs(signedPolygonArea(pattern.cutContour));
  for (const hole of pattern.cutHoles) area -= Math.abs(signedPolygonArea(hole));
  for (const hw of pattern.hardwareMarkers) {
    if (hw.cutContours !== undefined) {
      for (const ring of hw.cutContours) area -= Math.abs(signedPolygonArea(ring));
    }
  }
  return Math.max(0, area);
}

/**
 * Zero-Fabrication clicker-press tonnage evaluator against owner's 20-ton & 40-ton
 * Herman Schwabe clicker presses (`OR-02`/`OR-11`).
 */
export function evaluateMultiPlyClickerTonnage(
  totalRuleLengthMm: number,
  tonnageFactorTonsPerInch?: number | null,
): MultiPlyClickerTonnageEvaluation {
  if (!Number.isFinite(totalRuleLengthMm) || totalRuleLengthMm < 0) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `totalRuleLengthMm must be >= 0; got ${String(totalRuleLengthMm)}.`);
  }
  const totalRuleLengthIn = totalRuleLengthMm / MM_PER_INCH;
  if (tonnageFactorTonsPerInch === undefined || tonnageFactorTonsPerInch === null) {
    return {
      totalRuleLengthIn,
      tonnageStatus: 'unknown_factor',
      requiredTonnageTons: null,
      recommendedPress: 'Unverified (supply die-maker tonnageFactorTonsPerInch for 20T / 40T Herman Schwabe check)',
    };
  }
  if (!Number.isFinite(tonnageFactorTonsPerInch) || tonnageFactorTonsPerInch <= 0) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `tonnageFactorTonsPerInch must be > 0; got ${String(tonnageFactorTonsPerInch)}.`);
  }
  const requiredTonnageTons = totalRuleLengthIn * tonnageFactorTonsPerInch;
  if (requiredTonnageTons <= OWNER_CLICKER_PRESS_20T + 1e-12) {
    return { totalRuleLengthIn, tonnageStatus: 'fits-20t', requiredTonnageTons, recommendedPress: 'Shop 20-Ton Clicker Press (or Herman Schwabe 40-Ton)' };
  }
  if (requiredTonnageTons <= OWNER_CLICKER_PRESS_40T + 1e-12) {
    return { totalRuleLengthIn, tonnageStatus: 'fits-40t-only', requiredTonnageTons, recommendedPress: 'Herman Schwabe 40-Ton Clicker Press (exceeds 20-Ton)' };
  }
  return { totalRuleLengthIn, tonnageStatus: 'exceeds-40t', requiredTonnageTons, recommendedPress: 'Multi-Hit Split Die Required (exceeds Herman Schwabe 40-Ton)' };
}

function selectSafeFallback(
  classes: readonly NonLaserableMaterialClass[],
): 'clicker-die-hardened' | 'knife-shear' | 'wire-cut' {
  if (classes.includes('metallic-wire')) return 'wire-cut';
  if (
    classes.includes('melt-or-aramid-fiber') &&
    !classes.includes('toxic-halogen-or-chrome') &&
    !classes.includes('metallic-foil')
  ) {
    return 'knife-shear';
  }
  return 'clicker-die-hardened';
}

/**
 * Build deterministic `K-08` multi-ply cut-list, cutting-rule clicker tonnage,
 * Cobra Class 4 thread/needle BOM, `Trap L1` `DFM-L04` CO2 laser interlock &
 * LF-only zero-timestamp Markdown sheet (`EQ-LEATH-013`).
 */
export function buildSpecialtyCutListReport(
  result: SpecialtyLeatherConstructionResult,
  options: SpecialtyCutListOptions,
): SpecialtyCutListReport {
  const batchQuantity = options.batchQuantity ?? 1;
  if (!Number.isInteger(batchQuantity) || batchQuantity < 1) {
    throw new LeatherPatternError('INVALID_TEMPLATE_PARAMS', `batchQuantity must be an integer >= 1; got ${String(batchQuantity)}.`);
  }
  const displayUnit: SpecialtyDisplayUnit = options.displayUnit ?? 'mm';

  const plyRows: SpecialtyCutListPlyRow[] = [];
  const nonLaserablePlies: string[] = [];
  const nonLaserClasses: NonLaserableMaterialClass[] = [];
  let singleAreaMm2 = 0;
  let totalRuleMm = 0;
  let singleHoles = 0;
  let totalSeamLenMm = 0;
  let pitchSum = 0;
  let pitchCount = 0;

  for (let i = 0; i < result.patterns.length; i++) {
    const p = result.patterns[i]!;
    const m = result.plyMetrics[i];
    const areaMm2 = computePatternNetAreaMm2(p);
    const ruleMm = computePatternCuttingRuleMm(p);
    const metaMat = typeof p.metadata?.['materialName'] === 'string' ? p.metadata['materialName'] : '';
    const text = `${p.id} ${p.name} ${metaMat}`;
    const matClass = classifyNonLaserableMaterial(text);
    const laserSafe = m?.cutProcessSafeForCo2Laser !== false && p.metadata?.['laserCutSafe'] !== false && matClass === null;

    if (!laserSafe) {
      nonLaserablePlies.push(p.id);
      if (matClass !== null) nonLaserClasses.push(matClass);
    }

    let holeCount = 0;
    for (const ps of p.stitchLines) {
      holeCount += ps.stitchLine.holeCount;
      totalSeamLenMm += ps.stitchLine.totalLengthMm;
      pitchSum += ps.stitchLine.targetPitchMm;
      pitchCount += 1;
    }
    singleAreaMm2 += areaMm2;
    totalRuleMm += ruleMm;
    singleHoles += holeCount;

    plyRows.push({
      plyId: p.id,
      label: m?.label ?? p.name,
      role: m?.role ?? String(p.metadata?.['role'] ?? 'ply'),
      widthMm: m?.rawWidthMm ?? 0,
      lengthMm: m?.rawLengthMm ?? 0,
      areaMm2,
      areaSqFt: areaMm2 / MM2_PER_SQ_FT,
      cuttingRuleLengthMm: ruleMm,
      cuttingRuleLengthIn: ruleMm / MM_PER_INCH,
      stitchHoleCount: holeCount,
      widthDeltaMm: m?.widthDeltaMm ?? 0,
      lengthDeltaMm: m?.lengthDeltaMm ?? 0,
      laserSafe,
    });
  }

  if (result.metallicLace !== undefined) {
    nonLaserablePlies.push(`metallic-lace:${result.metallicLace.material}`);
    nonLaserClasses.push('metallic-wire');
  }

  const totalAreaMm2 = singleAreaMm2 * batchQuantity;
  const totalAreaSqFt = totalAreaMm2 / MM2_PER_SQ_FT;
  const totalStitchHoles = singleHoles * batchQuantity;
  const tonnage = evaluateMultiPlyClickerTonnage(totalRuleMm, options.tonnageFactorTonsPerInch);

  const co2LaserBlocked = options.cutProcess === 'co2-laser' && nonLaserablePlies.length > 0;
  const co2LaserBlockedPlies = co2LaserBlocked ? nonLaserablePlies : [];
  const safeCuttingFallback = co2LaserBlocked ? selectSafeFallback(nonLaserClasses) : null;

  const blockingErrors: string[] = [];
  if (co2LaserBlocked) {
    blockingErrors.push(
      `DFM-L04 / UNSAFE_LASER_MATERIAL: CO2 laser blocked for [${co2LaserBlockedPlies.join(', ')}]; use ${safeCuttingFallback}.`,
    );
  }
  for (const issue of result.blockingIssues) {
    if (issue.severity === 'error') blockingErrors.push(`${issue.code}: ${issue.message}`);
  }

  const threadSpec = getThreadSpec(options.threadId ?? 'ae-poly-138') ?? getThreadSpec('ae-poly-138');
  const stackThicknessMm = result.neutralAxis.totalThicknessMm;
  const cobraSetup = recommendCobraClass4Setup({ stackThicknessMm });
  const estimatedThreadLengthMm =
    totalSeamLenMm > 0 && threadSpec !== undefined
      ? computeStitchLaceBom({
          stitchRuns: [{ runId: `${result.mode}-seam`, mode: 'machine-iso-301', seamLengthMm: totalSeamLenMm, pitchMm: pitchCount > 0 ? pitchSum / pitchCount : 3.85, stackThicknessMm, topThread: threadSpec }],
          batchQuantity,
        }).totalThreadLengthMm
      : 0;

  const lines: string[] = [
    `# Specialty Leather Cut-List — ${result.title}`,
    '',
    `- Mode: \`${result.mode}\` | Cut Process: \`${options.cutProcess}\` | Batch: \`${String(batchQuantity)}\` | Unit: \`${displayUnit}\``,
    `- Stack: \`${formatDim(stackThicknessMm, displayUnit)}\` (k_eff = ${result.neutralAxis.effectiveNeutralAxisFactorK.toFixed(6)})`,
    `- Cobra Class 4: System 794 Nm \`${String(cobraSetup.recommendedNeedleNm)}\` | Thread BOM: \`${(estimatedThreadLengthMm / 1000).toFixed(3)} m\``,
    `- Cutting Rule: \`${formatDim(totalRuleMm, displayUnit)}\` (${tonnage.totalRuleLengthIn.toFixed(4)} in) | Tonnage: \`${tonnage.tonnageStatus}\`${tonnage.requiredTonnageTons !== null ? ` (${tonnage.requiredTonnageTons.toFixed(2)} tons)` : ''}`,
    `- Recommended Press: ${tonnage.recommendedPress}`,
    `- CO2 Laser Interlock: \`${co2LaserBlocked ? `BLOCKED (fallback: ${safeCuttingFallback})` : 'CLEAR'}\``,
    '',
    '| Ply ID | Role | Length | Width | Area (mm^2) | Rule Length | Holes | Laser Safe |',
    '| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :---: |',
    ...plyRows.map(
      (r) => `| ${r.plyId} | ${r.role} | ${formatDim(r.lengthMm, displayUnit)} | ${formatDim(r.widthMm, displayUnit)} | ${r.areaMm2.toFixed(2)} | ${formatDim(r.cuttingRuleLengthMm, displayUnit)} | ${String(r.stitchHoleCount)} | ${r.laserSafe ? 'YES' : 'NO'} |`,
    ),
    '',
    `- Total Area (Batch ${String(batchQuantity)}): \`${totalAreaMm2.toFixed(2)} mm^2\` (\`${totalAreaSqFt.toFixed(4)} ft^2\`)`,
    `- Total Stitch Holes (Batch ${String(batchQuantity)}): \`${String(totalStitchHoles)}\``,
  ];
  if (blockingErrors.length > 0) {
    lines.push('', '## Blocking Safety Errors', ...blockingErrors.map((e) => `- ${e}`));
  }

  return {
    schemaVersion: '1.0.0',
    mode: result.mode,
    title: result.title,
    cutProcess: options.cutProcess,
    batchQuantity,
    plyRows,
    totalAreaMm2,
    totalAreaSqFt,
    totalCuttingRuleMm: totalRuleMm,
    totalCuttingRuleIn: tonnage.totalRuleLengthIn,
    totalStitchHoles,
    co2LaserBlocked,
    co2LaserBlockedPlies,
    safeCuttingFallback,
    blockingErrors,
    tonnageStatus: tonnage.tonnageStatus,
    requiredTonnageTons: tonnage.requiredTonnageTons,
    recommendedPress: tonnage.recommendedPress,
    estimatedThreadLengthMm,
    recommendedCobraNeedleNm: cobraSetup.recommendedNeedleNm,
    cutListMarkdown: `${lines.join('\n')}\n`,
  };
}
