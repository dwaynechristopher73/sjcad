/**
 * Pure TypeScript leathercraft sewing thread, lacing material, needle-point,
 * and Cobra Class 4 setup catalog (`W12-STITCHING-LACING-AND-STITCH-DFM`).
 *
 * Encodes exact formulas and datasheets from:
 * - `docs/knowledge/stitching-and-lacing/01-sewing-threads-materials-sizes-and-physics.md`
 * - `docs/knowledge/stitching-and-lacing/02-hand-and-machine-sewing-techniques.md`
 * - `docs/knowledge/stitching-and-lacing/03-leather-lacing-materials-types-and-engineering.md`
 * - `docs/knowledge/stitching-and-lacing/05-cad-architecture-for-worldclass-stitch-and-lace-design.md`
 * - `docs/knowledge/stitching-and-lacing/06-master-reference-tables-and-glossary.md`
 */

import { LeatherMathError, MM_PER_INCH } from '../stitch-line.js';
import {
  COBRA_CLASS_4_TIERS_DATA,
  LACE_CATALOG_DATA,
  NEEDLE_POINT_CATALOG_DATA,
  STITCH_LACE_DFM_MESSAGES_DATA,
  THREAD_CATALOG_DATA,
  type StitchLaceDfmMessageEntry,
  type StitchLaceDfmMessageKey,
} from './stitching-catalog-data.js';

// ---------------------------------------------------------------------------
// 1. Thread Fiber, Construction, Twist & Specification Schema
// ---------------------------------------------------------------------------

export type ThreadFiberClass =
  | 'linen'
  | 'cotton'
  | 'silk'
  | 'hemp'
  | 'sinew-natural'
  | 'sinew-artificial'
  | 'polyester-bonded'
  | 'polyester-braided-flat'
  | 'polyester-twisted-waxed'
  | 'nylon-66-bonded'
  | 'ptfe-eptfe'
  | 'para-aramid-kevlar'
  | 'meta-aramid-nomex'
  | 'uhmwpe-dyneema'
  | 'stainless-conductive'
  | 'metallic-lurex';

export type ThreadConstruction =
  | 'twisted-3ply'
  | 'cabled-3x3'
  | 'braided-flat'
  | 'braided-round'
  | 'monocord'
  | 'tape';

export type TwistDirection = 'Z' | 'S' | 'braided-zero-twist';

export type ThreadUvRating = 'poor' | 'moderate' | 'good' | 'excellent' | 'lifetime';

export interface ThreadSpec {
  readonly id: string;
  readonly label: string;
  readonly brand: string;
  readonly sizeCode: string;
  readonly fiber: ThreadFiberClass;
  readonly construction: ThreadConstruction;
  readonly twist: TwistDirection;
  /** Canonical ISO 1144 linear density (g / 1,000 m). */
  readonly tex: number;
  /** Visual cross-section width in mm (relaxed). */
  readonly diameterRelaxedMm: number;
  /** Width-to-thickness aspect ratio (`1.0` round, `1.8` Ritza flat braid). */
  readonly aspectRatioWH: number;
  /** Straight dry breaking tensile strength in Newtons. */
  readonly breakStrengthN: number;
  /** Loop/knot strength efficiency (`~0.75` nylon/poly, `~0.45` Kevlar). */
  readonly loopEfficiency: number;
  readonly elongationBreakPct: number;
  readonly meltOrCharTempC: number;
  /** `false` for linen, cotton, Kevlar, Nomex, stainless, and ePTFE (toxic pyrolysis!). */
  readonly heatSealable: boolean;
  readonly uvRating: ThreadUvRating;
  readonly recommendedHandPitchMm: readonly [min: number, max: number];
  readonly recommendedMachineNeedleNm: readonly [min: number, max: number];
  readonly standardSpoolLengthM: number;
  readonly colorHex: string;
  readonly pbrRoughness: number;
  readonly pbrMetalness: number;
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// 2. Premier Real-World Thread Catalog (W12-R5b Externalized Leaf)
// ---------------------------------------------------------------------------

export interface StitchingCatalogPack {
  readonly threadCatalog: Readonly<Record<string, ThreadSpec>>;
  readonly laceCatalog: Readonly<Record<string, LaceSpec>>;
  readonly needlePointCatalog: Readonly<Record<NeedlePointCode, NeedlePointSpec>>;
  readonly cobraClass4Tiers?: readonly CobraClass4TierSpec[] | undefined;
  readonly dfmMessages?:
    | Partial<Readonly<Record<StitchLaceDfmMessageKey, StitchLaceDfmMessageEntry>>>
    | undefined;
}

/**
 * Hydrate declarative stitching, lacing, needle-point, Cobra Class 4 tier, and
 * stitch/lace DFM message catalogs from SW-precached `/knowledge/leather-knowledge-v1.json` (`W12-R5b`).
 */
export function hydrateStitchingCatalog(pack: StitchingCatalogPack): void {
  THREAD_CATALOG = Object.freeze({ ...pack.threadCatalog });
  LACE_CATALOG = Object.freeze({ ...pack.laceCatalog });
  NEEDLE_POINT_CATALOG = Object.freeze({ ...pack.needlePointCatalog });

  if (pack.cobraClass4Tiers !== undefined) {
    COBRA_CLASS_4_TIERS = Object.freeze([...pack.cobraClass4Tiers]);
  }
  if (pack.dfmMessages !== undefined) {
    Object.assign(STITCH_LACE_DFM_MESSAGES_DATA, pack.dfmMessages);
  }
}

export let THREAD_CATALOG: Readonly<Record<string, ThreadSpec>> = Object.freeze(THREAD_CATALOG_DATA);


export function getThreadSpec(id: string): ThreadSpec | undefined {
  return Object.prototype.hasOwnProperty.call(THREAD_CATALOG, id)
    ? THREAD_CATALOG[id]
    : undefined;
}

export function listThreadSpecs(): readonly ThreadSpec[] {
  return Object.values(THREAD_CATALOG);
}

// ---------------------------------------------------------------------------
// 3. 7-System Thread Sizing Converter (`convertThreadSize`)
// ---------------------------------------------------------------------------

export type ThreadSizeInput =
  | { readonly system: 'tex'; readonly value: number }
  | { readonly system: 'dtex'; readonly value: number }
  | { readonly system: 'denier'; readonly value: number }
  | { readonly system: 'us-commercial'; readonly value: number }
  | { readonly system: 'ticket'; readonly value: number }
  | { readonly system: 'french-cable'; readonly value: 332 | 432 | 532 | 632 | 832 | 1032 }
  | { readonly system: 'japanese-bante'; readonly value: 0 | 1 | 5 | 8 | 20 }
  | { readonly system: 'linen-lea'; readonly lea: number; readonly plies: number }
  | { readonly system: 'diameter-mm'; readonly value: number };

export interface ThreadSizeConversion {
  /** ISO 1144 linear density (`g / 1,000 m`). */
  readonly tex: number;
  /** Decitex (`10 * Tex`). */
  readonly dtex: number;
  /** Filament Denier (`9 * Tex`). */
  readonly denier: number;
  /** Exact / standard US commercial size (`#46, #69, #92, #138, #207, #277, #346, #415, #554`). */
  readonly usCommercialSize: number;
  /** US Government letter / cord designation. */
  readonly usGovSize: string;
  /** Exact European Metric Ticket (`3000 / Tex`). */
  readonly ticketExact: number;
  /** Nearest standard commercial Ticket number (`60, 40, 30, 20, 15, 10, 8, 7, 5`). */
  readonly ticketStandard: number;
  /** Physics-derived bonded nylon/poly diameter (`0.0365 * sqrt(Tex)` mm). */
  readonly effectiveDiameterMm: number;
  /** Compressed clearance diameter (`0.85 * effectiveDiameterMm`). */
  readonly compressedDiameterMm: number;
  /** Nearest Fil Au Chinois French cable code (`332`..`1032`). */
  readonly nearestFrenchCable: 332 | 432 | 532 | 632 | 832 | 1032;
  /** Nearest Japanese Bante code (`#0`..`#20`). */
  readonly nearestJapaneseBante: 0 | 1 | 5 | 8 | 20;
  /** Equivalent ply count at standard `18`-lea Irish linen (`18/N`). */
  readonly equivalentLinen18Plies: number;
}

interface UsThreadAnchor {
  readonly tex: number;
  readonly us: number;
  readonly gov: string;
  readonly ticket: number;
}

const US_THREAD_TABLE: readonly UsThreadAnchor[] = Object.freeze([
  { tex: 45, us: 46, gov: 'B', ticket: 60 },
  { tex: 70, us: 69, gov: 'E', ticket: 40 },
  { tex: 90, us: 92, gov: 'F', ticket: 30 },
  { tex: 135, us: 138, gov: 'FF', ticket: 20 },
  { tex: 210, us: 207, gov: '3-cord', ticket: 15 },
  { tex: 270, us: 277, gov: '4-cord', ticket: 10 },
  { tex: 350, us: 346, gov: '5-cord', ticket: 8 },
  { tex: 400, us: 415, gov: '6-cord', ticket: 7 },
  { tex: 550, us: 554, gov: '8-cord', ticket: 5 },
]);

const FRENCH_CABLE_TABLE: readonly { readonly code: 332 | 432 | 532 | 632 | 832 | 1032; readonly tex: number }[] =
  Object.freeze([
    { code: 1032, tex: 60 },
    { code: 832, tex: 85 },
    { code: 632, tex: 115 },
    { code: 532, tex: 145 },
    { code: 432, tex: 190 },
    { code: 332, tex: 265 },
  ]);

const JAPANESE_BANTE_TABLE: readonly { readonly code: 0 | 1 | 5 | 8 | 20; readonly tex: number }[] =
  Object.freeze([
    { code: 20, tex: 52 },
    { code: 8, tex: 90 },
    { code: 5, tex: 135 },
    { code: 1, tex: 210 },
    { code: 0, tex: 310 },
  ]);

/** Exact linen lea constant: `1000 m * 453.59237 g/lb / (300 yd * 0.9144 m/yd)`. */
const LINEN_LEA_TEX_CONSTANT = (1000 * 453.59237) / (300 * 0.9144); // ~1653.5155 Tex at 1 lea

/** Empirical bonded nylon/polyester diameter factor (`d_mm ≈ 0.0365 * sqrt(Tex)`). */
export const THREAD_DIAMETER_TEX_FACTOR = 0.0365;

function nearestByTex<T extends { readonly tex: number }>(
  table: readonly T[],
  tex: number,
): T {
  let best = table[0]!;
  let bestDiff = Math.abs(best.tex - tex);
  for (let i = 1; i < table.length; i++) {
    const item = table[i]!;
    const diff = Math.abs(item.tex - tex);
    if (diff < bestDiff) {
      best = item;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * Convert any of the 7 global thread sizing systems (plus direct diameter in mm)
 * into a unified canonical representation anchored on ISO 1144 `Tex`.
 */
export function convertThreadSize(input: ThreadSizeInput): ThreadSizeConversion {
  let tex: number;

  switch (input.system) {
    case 'tex': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError('INVALID_WEIGHT', `Tex must be finite and > 0; got ${String(input.value)}.`);
      }
      tex = input.value;
      break;
    }
    case 'dtex': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError('INVALID_WEIGHT', `dtex must be finite and > 0; got ${String(input.value)}.`);
      }
      tex = input.value / 10;
      break;
    }
    case 'denier': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError('INVALID_WEIGHT', `Denier must be finite and > 0; got ${String(input.value)}.`);
      }
      tex = input.value / 9;
      break;
    }
    case 'us-commercial': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError(
          'INVALID_WEIGHT',
          `US commercial size must be finite and > 0; got ${String(input.value)}.`,
        );
      }
      const exact = US_THREAD_TABLE.find((row) => Math.abs(row.us - input.value) < 1e-6);
      tex = exact ? exact.tex : input.value / 0.99;
      break;
    }
    case 'ticket': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError('INVALID_WEIGHT', `Ticket number must be finite and > 0; got ${String(input.value)}.`);
      }
      tex = 3000 / input.value;
      break;
    }
    case 'french-cable': {
      const row = FRENCH_CABLE_TABLE.find((entry) => entry.code === input.value);
      if (!row) {
        throw new LeatherMathError('INVALID_WEIGHT', `Unsupported French cable code: ${String(input.value)}.`);
      }
      tex = row.tex;
      break;
    }
    case 'japanese-bante': {
      const row = JAPANESE_BANTE_TABLE.find((entry) => entry.code === input.value);
      if (!row) {
        throw new LeatherMathError('INVALID_WEIGHT', `Unsupported Japanese Bante code: ${String(input.value)}.`);
      }
      tex = row.tex;
      break;
    }
    case 'linen-lea': {
      if (
        !Number.isFinite(input.lea) ||
        input.lea <= 0 ||
        !Number.isFinite(input.plies) ||
        input.plies <= 0
      ) {
        throw new LeatherMathError(
          'INVALID_WEIGHT',
          `Linen lea (${String(input.lea)}) and plies (${String(input.plies)}) must be finite and > 0.`,
        );
      }
      tex = (LINEN_LEA_TEX_CONSTANT / input.lea) * input.plies;
      break;
    }
    case 'diameter-mm': {
      if (!Number.isFinite(input.value) || input.value <= 0) {
        throw new LeatherMathError('INVALID_WEIGHT', `Diameter must be finite and > 0; got ${String(input.value)}.`);
      }
      tex = (input.value / THREAD_DIAMETER_TEX_FACTOR) ** 2;
      break;
    }
  }

  const dtex = tex * 10;
  const denier = tex * 9;
  const ticketExact = 3000 / tex;
  const nearestUs = nearestByTex(US_THREAD_TABLE, tex);
  const usCommercialSize =
    Math.abs(nearestUs.tex - tex) <= Math.max(5, tex * 0.06)
      ? nearestUs.us
      : Math.round(tex * 0.99);
  const effectiveDiameterMm = THREAD_DIAMETER_TEX_FACTOR * Math.sqrt(tex);
  const compressedDiameterMm = 0.85 * effectiveDiameterMm;
  const nearestFrench = nearestByTex(FRENCH_CABLE_TABLE, tex).code;
  const nearestBante = nearestByTex(JAPANESE_BANTE_TABLE, tex).code;
  const singlePly18LeaTex = LINEN_LEA_TEX_CONSTANT / 18;
  const equivalentLinen18Plies = Math.max(1, Math.round(tex / singlePly18LeaTex));

  return {
    tex,
    dtex,
    denier,
    usCommercialSize,
    usGovSize: nearestUs.gov,
    ticketExact,
    ticketStandard: nearestUs.ticket,
    effectiveDiameterMm,
    compressedDiameterMm,
    nearestFrenchCable: nearestFrench,
    nearestJapaneseBante: nearestBante,
    equivalentLinen18Plies,
  };
}

// ---------------------------------------------------------------------------
// 4. Exact 3D Thread Consumption Equations (Hand Saddle & ISO 4915 301/304/401)
// ---------------------------------------------------------------------------

export type ThreadConsumptionMode =
  | 'hand-saddle'
  | 'machine-iso-301'
  | 'machine-iso-304'
  | 'machine-iso-401';

export interface ThreadConsumptionInput {
  readonly mode: ThreadConsumptionMode;
  /** Total seam arc length in mm. */
  readonly seamLengthMm: number;
  /** Stitch pitch in mm (`25.4 / SPI`). */
  readonly pitchMm: number;
  /** Total leather stack thickness along seam in mm. */
  readonly stackThicknessMm: number;
  /** Top / hand thread relaxed diameter in mm. */
  readonly topThreadDiameterMm: number;
  /** Bobbin / looper thread diameter in mm (defaults to `topThreadDiameterMm`). */
  readonly bobbinThreadDiameterMm?: number;
  /** Pricking-iron slit length in mm (for hand saddle stitch, default `1.5`). */
  readonly slitLengthMm?: number;
  /** Hole slant angle in degrees (for hand saddle stitch, default `42`). */
  readonly slantAngleDeg?: number;
  /** Lateral zigzag throw width in mm (for ISO 4915 `304`, default `3.0`). */
  readonly zigzagWidthMm?: number;
  /** Total back-tack intervals (start + end; default `5` hand, `6` machine). */
  readonly backTackStitches?: number;
  /** Tail allowance per end in mm (default `150` hand, `100` machine). */
  readonly tailAllowanceMm?: number;
  /** Shop wastage multiplier (default `1.05` hand, `1.15` machine). */
  readonly wasteFactor?: number;
}

export interface ThreadConsumptionResult {
  readonly mode: ThreadConsumptionMode;
  readonly stitchIntervals: number;
  readonly effectiveIntervalsWithBackTack: number;
  /** Primary / top thread length in mm (equals `totalLengthMm` for hand saddle stitch). */
  readonly topOrPrimaryLengthMm: number;
  /** Bobbin / looper thread length in mm (`0` for hand saddle stitch). */
  readonly bobbinOrLooperLengthMm: number;
  /** Combined thread consumption in mm. */
  readonly totalLengthMm: number;
  /** Ratio `totalLengthMm / seamLengthMm`. */
  readonly consumptionRatio: number;
  /** Recommended hand splices obeying the `1,800 mm` (2-yard) rule. */
  readonly recommendedHandSpliceCount: number;
}

/**
 * Exact 3D parametric thread consumption engine from Volume 1 §8.
 */
export function estimateThreadConsumption(
  input: ThreadConsumptionInput,
): ThreadConsumptionResult {
  if (!Number.isFinite(input.seamLengthMm) || input.seamLengthMm <= 0) {
    throw new LeatherMathError('INVALID_PATH', `seamLengthMm must be > 0; got ${String(input.seamLengthMm)}.`);
  }
  if (!Number.isFinite(input.pitchMm) || input.pitchMm <= 0) {
    throw new LeatherMathError('INVALID_PITCH', `pitchMm must be > 0; got ${String(input.pitchMm)}.`);
  }
  if (!Number.isFinite(input.stackThicknessMm) || input.stackThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `stackThicknessMm must be > 0; got ${String(input.stackThicknessMm)}.`,
    );
  }
  if (!Number.isFinite(input.topThreadDiameterMm) || input.topThreadDiameterMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `topThreadDiameterMm must be > 0; got ${String(input.topThreadDiameterMm)}.`,
    );
  }

  const n = Math.max(1, Math.floor(input.seamLengthMm / input.pitchMm));
  const t = input.stackThicknessMm;
  const dTop = input.topThreadDiameterMm;
  const dBob = input.bobbinThreadDiameterMm ?? dTop;

  if (input.mode === 'hand-saddle') {
    const nBack = input.backTackStitches ?? 5;
    const lTail = input.tailAllowanceMm ?? 150;
    const waste = input.wasteFactor ?? 1.05;
    const slit = input.slitLengthMm ?? 1.5;
    const thetaRad = ((input.slantAngleDeg ?? 42) * Math.PI) / 180;
    const lSurf = Math.hypot(input.pitchMm, slit * Math.sin(thetaRad));
    const perInterval = 2 * lSurf + 2 * t + Math.PI * dTop;
    const total = ((n + nBack) * perInterval + 2 * lTail) * waste;
    const splices = total > 1800 ? Math.ceil(total / 1800) - 1 : 0;
    return {
      mode: input.mode,
      stitchIntervals: n,
      effectiveIntervalsWithBackTack: n + nBack,
      topOrPrimaryLengthMm: total,
      bobbinOrLooperLengthMm: 0,
      totalLengthMm: total,
      consumptionRatio: total / input.seamLengthMm,
      recommendedHandSpliceCount: splices,
    };
  }

  const nBack = input.backTackStitches ?? 6;
  const lTail = input.tailAllowanceMm ?? 100;
  const waste = input.wasteFactor ?? 1.15;

  if (input.mode === 'machine-iso-301') {
    const top = ((n + nBack) * (input.pitchMm + t + Math.PI * dTop) + lTail) * waste;
    const bob = ((n + nBack) * (input.pitchMm + t + Math.PI * dBob) + lTail) * waste;
    const total = top + bob;
    return {
      mode: input.mode,
      stitchIntervals: n,
      effectiveIntervalsWithBackTack: n + nBack,
      topOrPrimaryLengthMm: top,
      bobbinOrLooperLengthMm: bob,
      totalLengthMm: total,
      consumptionRatio: total / input.seamLengthMm,
      recommendedHandSpliceCount: 0,
    };
  }

  if (input.mode === 'machine-iso-304') {
    const wz = input.zigzagWidthMm ?? 3.0;
    const diag = Math.hypot(input.pitchMm, wz);
    const top = ((n + nBack) * (diag + t + Math.PI * dTop) + lTail) * waste;
    const bob = ((n + nBack) * (diag + t + Math.PI * dBob) + lTail) * waste;
    const total = top + bob;
    return {
      mode: input.mode,
      stitchIntervals: n,
      effectiveIntervalsWithBackTack: n + nBack,
      topOrPrimaryLengthMm: top,
      bobbinOrLooperLengthMm: bob,
      totalLengthMm: total,
      consumptionRatio: total / input.seamLengthMm,
      recommendedHandSpliceCount: 0,
    };
  }

  // ISO 4915 Class 401 — Two-Thread Chainstitch (Vol 1 §8.4)
  const needle = ((n + nBack) * (input.pitchMm + 2 * t + Math.PI * dTop) + lTail) * waste;
  const looper = ((n + nBack) * (2.5 * input.pitchMm + 2 * t + 4 * Math.PI * dBob) + lTail) * waste;
  const total = needle + looper;
  return {
    mode: input.mode,
    stitchIntervals: n,
    effectiveIntervalsWithBackTack: n + nBack,
    topOrPrimaryLengthMm: needle,
    bobbinOrLooperLengthMm: looper,
    totalLengthMm: total,
    consumptionRatio: total / input.seamLengthMm,
    recommendedHandSpliceCount: 0,
  };
}

// ---------------------------------------------------------------------------
// 5. Lace Material Schema & Complete Catalog (Natural, Synthetic, Metallic)
// ---------------------------------------------------------------------------

export type LaceMaterialClass =
  | 'kangaroo-veg'
  | 'kangaroo-chrome'
  | 'calf-glazed'
  | 'goatskin'
  | 'latigo-cow'
  | 'veg-tan-bridle'
  | 'rawhide'
  | 'suede-deer'
  | 'pu-microfiber'
  | 'paracord-gutted'
  | 'poly-dacron-flat'
  | 'biothane-tpu'
  | 'kevlar-braid'
  | 'ss316l-braided-mesh'
  | 'ss304-braided-mesh'
  | 'ss316l-cable-7x19'
  | 'ss316l-cable-7x7'
  | 'ss316l-cable-nylon-jacket'
  | 'ss316l-wire-solid'
  | 'silver-925-wire'
  | 'brass-copper-wire'
  | 'titanium-wire'
  | 'ss316l-micro-chain';

export type LaceCrossSection =
  | 'flat-rect'
  | 'beveled-trapezoid'
  | 'domed-flat'
  | 'round-cord'
  | 'braided-mesh'
  | 'wire-rope'
  | 'chain';

export type LaceVegTanCorrosionRisk = 'none' | 'low-sweat' | 'verdigris' | 'forbidden';

export interface LaceSpec {
  readonly id: string;
  readonly label: string;
  readonly material: LaceMaterialClass;
  readonly crossSection: LaceCrossSection;
  /** Canonical width in mm (e.g., `2.38`, `3.18`, `4.76`). */
  readonly widthMm: number;
  /** Compressed thickness in mm. */
  readonly thicknessMm: number;
  readonly breakStrengthN: number;
  /** Fractional working stretch (`-0.06` for wet-applied rawhide shrink-lock!). */
  readonly workingStretchPct: number;
  /** Minimum bend radius without kinking / filament fracture (critical for stainless steel!). */
  readonly minBendRadiusMm: number;
  /** `true` for bare metal lace / cable that saws through sharp slits. */
  readonly requiresEyeletOrRoundHole: boolean;
  readonly vegTanCorrosionRisk: LaceVegTanCorrosionRisk;
  /** Maximum practical hand-lacing strand length in mm (`1800` for leather 2-yard rule). */
  readonly maxRecommendedStrandMm: number;
  readonly colorHex: string;
  readonly pbrRoughness: number;
  readonly pbrMetalness: number;
}

const METALLIC_LACE_CLASSES: ReadonlySet<LaceMaterialClass> = new Set<LaceMaterialClass>([
  'ss316l-braided-mesh',
  'ss304-braided-mesh',
  'ss316l-cable-7x19',
  'ss316l-cable-7x7',
  'ss316l-cable-nylon-jacket',
  'ss316l-wire-solid',
  'silver-925-wire',
  'brass-copper-wire',
  'titanium-wire',
  'ss316l-micro-chain',
]);

export function isMetallicLace(lace: LaceSpec): boolean {
  return METALLIC_LACE_CLASSES.has(lace.material);
}


export let LACE_CATALOG: Readonly<Record<string, LaceSpec>> = Object.freeze(LACE_CATALOG_DATA);


export function getLaceSpec(id: string): LaceSpec | undefined {
  return Object.prototype.hasOwnProperty.call(LACE_CATALOG, id)
    ? LACE_CATALOG[id]
    : undefined;
}

export function listLaceSpecs(): readonly LaceSpec[] {
  return Object.values(LACE_CATALOG);
}

// ---------------------------------------------------------------------------
// 6. Expanded Punch Geometries & Stitch/Lace Pattern Taxonomy
// ---------------------------------------------------------------------------

export type ExpandedPunchGeometry =
  | 'french-slit'
  | 'french-slant'
  | 'reverse-french-slant'
  | 'diamond'
  | 'round'
  | 'oval'
  | 'thonging-slit-0'
  | 'thonging-slit-45'
  | 'thonging-slit-90'
  | 'grommet-eyelet-000'
  | 'grommet-eyelet-00'
  | 'grommet-eyelet-0'
  | 'needle-lr'
  | 'needle-ll'
  | 'needle-s'
  | 'needle-d'
  | 'needle-pcl'
  | 'needle-di';

export type LacingPatternKind =
  | 'lace-running'
  | 'lace-whip'
  | 'lace-cross-whip'
  | 'lace-single-loop'
  | 'lace-double-loop'
  | 'lace-triple-loop'
  | 'lace-mexican-round-1color'
  | 'lace-mexican-round-2color'
  | 'lace-spanish-edge'
  | 'lace-buckstitch-straight'
  | 'lace-buckstitch-slant'
  | 'lace-buckstitch-double'
  | 'lace-buckstitch-diamond'
  | 'lace-butt-corset';

export type StructuralTackKind =
  | 'reinforce-box-x'
  | 'reinforce-envelope'
  | 'reinforce-bar-tack'
  | 'reinforce-w-tack';

export type StitchOrLacePatternKind =
  // Hand & Machine Stitching
  | 'hand-saddle-cast'
  | 'hand-saddle-uncast'
  | 'hand-running'
  | 'hand-backstitch'
  | 'hand-box-90-miter'
  | 'hand-baseball-butt'
  | 'hand-cross-butt'
  | 'hand-blind-butt'
  | 'machine-iso-301-lockstitch'
  | 'machine-iso-304-zigzag'
  | 'machine-iso-401-chain'
  // Structural Reinforcements
  | StructuralTackKind
  // Decorative & Quilting
  | 'decor-diamond-quilt'
  | 'decor-channel-tuck'
  | 'decor-western-scallop'
  | 'decor-double-row-staggered'
  // Edge & Surface Lacing
  | LacingPatternKind
  // Structural Braids
  | 'braid-mystery-slits'
  | 'braid-turks-head';

// ---------------------------------------------------------------------------
// 7. Schmetz / Groz-Beckert Leather Needle Point Catalog
// ---------------------------------------------------------------------------

export type NeedlePointCode =
  | 'LR'
  | 'LL'
  | 'S'
  | 'D'
  | 'DH'
  | 'VR'
  | 'PCL'
  | 'DI'
  | 'SD1'
  | 'R';

export interface NeedlePointSpec {
  readonly code: NeedlePointCode;
  readonly fullName: string;
  /** Blade slit angle relative to feed direction in degrees (`45`, `135`, `0`, `90`, `NaN` for round). */
  readonly cutAngleDeg: number;
  readonly stitchAppearance: 'slanted-elevated' | 'straight-recessed' | 'straight-elevated-pearls' | 'straight-open' | 'round-displaced';
  readonly tearOutRisk: 'lowest' | 'very-low' | 'low' | 'low-moderate' | 'moderate' | 'high';
  readonly recommendedForThickVegTan: boolean;
  /** Crown height multiplier (`h_crown = crownMultiplier * d_thread`). */
  readonly crownMultiplier: number;
  readonly idealApplications: string;
}


export let NEEDLE_POINT_CATALOG: Readonly<Record<NeedlePointCode, NeedlePointSpec>> = Object.freeze(NEEDLE_POINT_CATALOG_DATA);


// ---------------------------------------------------------------------------
// 8. Cobra Class 4 (`System 794`) Setup Recommendation Engine
// ---------------------------------------------------------------------------

export interface CobraClass4SetupInput {
  /** Total leather stack thickness in mm (`<= 22.2 mm` Class 4 throat limit). */
  readonly stackThicknessMm: number;
  /** Optional desired top thread US size (`69, 138, 207, 277, 346, 415`). */
  readonly topThreadUsSize?: number;
  /** Optional desired stitch appearance. */
  readonly preferredAppearance?: 'slanted' | 'straight' | 'decorative' | 'heavy-hard';
  /** Whether to step bobbin thread down by one size (recommended for clean tension). */
  readonly steppedBobbin?: boolean;
}

export interface CobraClass4SetupRecommendation {
  readonly machineModel: 'Cobra Class 4';
  readonly needleSystem: '794';
  readonly productTierLabel: string;
  readonly topThreadUsSize: number;
  readonly bobbinThreadUsSize: number;
  readonly topThreadTex: number;
  readonly bobbinThreadTex: number;
  readonly needleUsRange: readonly [min: number, max: number];
  readonly needleNmRange: readonly [min: number, max: number];
  readonly recommendedNeedleNm: number;
  readonly recommendedPoint: NeedlePointCode;
  readonly spiRange: readonly [min: number, max: number];
  readonly defaultSpi: number;
  readonly defaultPitchMm: number;
  readonly edgeMarginRangeMm: readonly [min: number, max: number];
  readonly defaultEdgeMarginMm: number;
  readonly warnings: readonly string[];
}

export interface CobraClass4TierSpec {
  readonly label: string;
  readonly maxStackMm: number;
  readonly topUs: number;
  readonly steppedBobUs: number;
  readonly topTex: number;
  readonly steppedBobTex: number;
  readonly needleUs: readonly [number, number];
  readonly needleNm: readonly [number, number];
  readonly spi: readonly [number, number];
  readonly marginMm: readonly [number, number];
}


let COBRA_CLASS_4_TIERS: readonly CobraClass4TierSpec[] = Object.freeze(COBRA_CLASS_4_TIERS_DATA);


/**
 * Recommend an exact Cobra Class 4 (`System 794`) thread, needle, point, SPI,
 * and edge-margin setup from stack thickness or explicit top-thread US size
 * (Volume 6 Chart B).
 */
export function recommendCobraClass4Setup(
  input: CobraClass4SetupInput,
): CobraClass4SetupRecommendation {
  if (!Number.isFinite(input.stackThicknessMm) || input.stackThicknessMm <= 0) {
    throw new LeatherMathError(
      'INVALID_HOLE_PARAMS',
      `stackThicknessMm must be finite and > 0; got ${String(input.stackThicknessMm)}.`,
    );
  }

  const warnings: string[] = [];
  if (input.stackThicknessMm > 22.2) {
    warnings.push(
      `Stack thickness ${input.stackThicknessMm.toFixed(2)} mm exceeds Cobra Class 4 max presser-foot clearance (22.2 mm / 7/8").`,
    );
  }
  if (input.stackThicknessMm < 2.5) {
    warnings.push(
      `Stack thickness ${input.stackThicknessMm.toFixed(2)} mm is very thin for a 441-class machine; consider Cobra Class 26 or hand saddle stitching.`,
    );
  }

  let tier: CobraClass4TierSpec = COBRA_CLASS_4_TIERS[COBRA_CLASS_4_TIERS.length - 1]!;
  if (input.topThreadUsSize !== undefined) {
    let bestDiff = Infinity;
    for (const candidate of COBRA_CLASS_4_TIERS) {
      const diff = Math.abs(candidate.topUs - input.topThreadUsSize);
      if (diff < bestDiff) {
        bestDiff = diff;
        tier = candidate;
      }
    }
  } else {
    for (const candidate of COBRA_CLASS_4_TIERS) {
      if (input.stackThicknessMm <= candidate.maxStackMm) {
        tier = candidate;
        break;
      }
    }
  }

  const stepped = input.steppedBobbin ?? true;
  const bobbinUs = stepped ? tier.steppedBobUs : tier.topUs;
  const bobbinTex = stepped ? tier.steppedBobTex : tier.topTex;
  const appearance = input.preferredAppearance ?? 'slanted';

  let recommendedPoint: NeedlePointCode;
  switch (appearance) {
    case 'straight':
      recommendedPoint = 'S';
      break;
    case 'decorative':
      recommendedPoint = 'PCL';
      if (tier.spi[1] > 6) {
        warnings.push('PCL perpendicular needle carries high perforation risk; keep SPI <= 6.');
      }
      break;
    case 'heavy-hard':
      recommendedPoint = 'D';
      break;
    case 'slanted':
    default:
      recommendedPoint = tier.topUs >= 346 ? 'S' : 'LR';
      break;
  }

  const defaultSpi = Math.round((tier.spi[0] + tier.spi[1]) / 2);
  const defaultEdgeMarginMm = (tier.marginMm[0] + tier.marginMm[1]) / 2;
  const recommendedNeedleNm =
    input.stackThicknessMm >= tier.maxStackMm * 0.85 ? tier.needleNm[1] : tier.needleNm[0];

  return {
    machineModel: 'Cobra Class 4',
    needleSystem: '794',
    productTierLabel: tier.label,
    topThreadUsSize: tier.topUs,
    bobbinThreadUsSize: bobbinUs,
    topThreadTex: tier.topTex,
    bobbinThreadTex: bobbinTex,
    needleUsRange: tier.needleUs,
    needleNmRange: tier.needleNm,
    recommendedNeedleNm,
    recommendedPoint,
    spiRange: tier.spi,
    defaultSpi,
    defaultPitchMm: MM_PER_INCH / defaultSpi,
    edgeMarginRangeMm: tier.marginMm,
    defaultEdgeMarginMm,
    warnings,
  };
}
