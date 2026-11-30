/**
 * ISO 15115 / FTC 16 CFR Part 24 extended leather physics catalog, rigid/semi-rigid
 * structural cores, and 10-domain technical liner registry.
 *
 * Pure headless TypeScript (zero DOM, Three.js, WebGL, or `occt-wasm` imports).
 * Canonical IEEE-754 double-precision millimeters (`mm`), MPa for reference elastic
 * moduli (explicitly tagged `'reference-default' | 'owner-measured'`).
 *
 * Grounded in SJ Cad Leather Knowledge Base Volumes 1, 5, 6, 7, and 8.
 */

import { LeatherMathError } from '../stitch-line.js';
import {
  EDGE_FINISHING_COPY_DATA,
  LEATHER_PHYSICS_CATALOG_DATA,
  TECHNICAL_CORE_AND_LINER_CATALOG_DATA,
  type EdgeFinishingCopyCatalog,
} from './material-physics-catalog-data.js';

/** ISO 15115 / FTC 16 CFR Part 24 legal leather grain grade classification. */
export type ExtendedLeatherGrainClass =
  | 'full-grain'
  | 'top-grain'
  | 'corrected-grain'
  | 'split'
  | 'nubuck'
  | 'suede';

/** Extended tannage chemistry classification covering veg, chrome, combo, bridle & shell. */
export type ExtendedLeatherTannage =
  | 'veg-tan'
  | 'veg-retan'
  | 'chrome-tan'
  | 'combination'
  | 'bridle'
  | 'shell-cordovan';

/** Surface finishing / currying classification driving bonding & edge-paint behavior. */
export type LeatherSurfaceFinish =
  | 'aniline'
  | 'semi-aniline'
  | 'pigmented-coated'
  | 'embossed'
  | 'nubuck'
  | 'hot-stuffed-waxy'
  | 'glazed'
  | 'sueded';

/** Explicit provenance tag distinguishing literature defaults from owner-measured shop data. */
export type MaterialPropertySourceTag = 'reference-default' | 'owner-measured';

/** Master edge-finishing strategies for single-ply, FG+FG, and FG+TG hybrid stacks. */
export type EdgeFinishingStrategy =
  | 'raw-burnish'
  | 'edge-paint-multi-coat'
  | 'remborde-turned'
  | 'recessed-step-liner';

/** Extended physical & manufacturing profile for a leather ply (ISO 15115 / FTC 16 CFR Part 24). */
export interface LeatherPhysicsProfile {
  readonly id: string;
  readonly name: string;
  readonly grainClass: ExtendedLeatherGrainClass;
  readonly tannage: ExtendedLeatherTannage;
  readonly surfaceFinish: LeatherSurfaceFinish;
  /** Reference tensile elastic modulus (MPa) driving dissimilar-modulus neutral-axis calculations. */
  readonly elasticModulusMpa: number;
  readonly sourceTag: MaterialPropertySourceTag;
  /** Minimum safe skived edge thickness (mm) before grain crack / stitch tear-out risk. */
  readonly minSafeSkiveThicknessMm: number;
  /** Whether a raw edge accepts traditional water/Tokonole friction burnishing cleanly. */
  readonly burnishable: boolean;
  /** Whether hot-stuffed waxes/oils require solvent deglazing or barrier interlining. */
  readonly highWaxOilContent: boolean;
  /** Whether residual chrome salts pose galvanic pitting/rust hazard to carbon/blued steel & watch cases. */
  readonly chromeMetalCorrosionRisk: boolean;
  /** Whether the material is safe to cut on a CO2 laser cutter without toxic halogen/cyanide fumes. */
  readonly laserCutSafe: boolean;
  /** Kinetic surface friction coefficient range `[min, max]` against typical mating surfaces. */
  readonly frictionCoeffRange: readonly [min: number, max: number];
  /** Ordered recommended edge-finishing strategies (primary first). */
  readonly recommendedEdgeStrategies: readonly EdgeFinishingStrategy[];
  /** Optional link to `OWNER_HIDE_LIBRARY` entry ID in `hide-library.ts`. */
  readonly hideMaterialId?: string | undefined;
  readonly iso15115Classification: string;
  readonly notes: string;
}

/** Structural category for non-leather cores, stiffeners, paddings, and technical liners. */
export type TechnicalMaterialCategory =
  | 'rigid-core'
  | 'semi-rigid-core'
  | 'padding-core'
  | 'anti-stretch-interlining'
  | 'technical-liner';

/** Core & 10-domain technical liner functional taxonomy (Volume 7 & Volume 8). */
export type TechnicalLinerDomain =
  | 'structural-core'
  | 'skin-contact'
  | 'rfid-faraday'
  | 'ballistic-cut'
  | 'waterproof-breathable'
  | 'non-marring-horology'
  | 'impact-cushion'
  | 'thermal-fr'
  | 'friction-engineered'
  | 'antimicrobial-medical'
  | 'heritage-woven-textile';

/** Manufacturing stitch interaction class for cores & interlinings. */
export type CoreStitchClass = 'sew-through' | 'needle-clear-inset' | 'floating-or-perimeter';

/** Approved cutting process tags used by CO2 laser safety routing (`DFM-L04`). */
export type ApprovedCutMethod =
  | 'co2-laser'
  | 'clicker-die'
  | 'cnc-router'
  | 'waterjet'
  | 'fiber-laser'
  | 'knife-shear';

/** Specification for a rigid/semi-rigid core, interlining, padding, or technical liner. */
export interface TechnicalCoreOrLinerSpec {
  readonly id: string;
  readonly name: string;
  readonly category: TechnicalMaterialCategory;
  readonly domain: TechnicalLinerDomain;
  readonly composition: string;
  readonly typicalThicknessRangeMm: readonly [min: number, max: number];
  /** Reference tensile elastic modulus (MPa). */
  readonly elasticModulusMpa: number;
  readonly sourceTag: MaterialPropertySourceTag;
  readonly stitchClass: CoreStitchClass;
  readonly skivable: boolean;
  readonly burnishable: boolean;
  readonly laserCutSafe: boolean;
  readonly laserBanReason?: string | undefined;
  readonly approvedCutMethods: readonly ApprovedCutMethod[];
  readonly chromeMetalCorrosionRisk: boolean;
  /** True for porous woven textiles / silvercloth that bleed liquid contact cement without dry-film or backing. */
  readonly requiresDryFilmOrBacking: boolean;
  readonly frictionCoeffRange: readonly [min: number, max: number];
  /** Minimum mandatory corner fillet radius (mm) for rigid cores (`DFM-L02`, default `3.0 mm`). */
  readonly minCornerRadiusMm?: number | undefined;
  /** Minimum mandatory needle-to-core clearance inside stitch line (mm) (`DFM-L01`). */
  readonly minStitchClearanceMm?: number | undefined;
  readonly notes: string;
}

/** Resolved edge-finishing pipeline recommendation for a face + liner pair. */
export interface EdgeFinishingPipelineRecommendation {
  readonly primaryStrategy: EdgeFinishingStrategy;
  readonly alternativeStrategies: readonly EdgeFinishingStrategy[];
  readonly burnishAllowed: boolean;
  readonly requiresEdgeDeglaze: boolean;
  readonly rationale: string;
  readonly recommendedSteps: readonly string[];
}


export interface MaterialPhysicsCatalogPack {
  readonly leatherPhysicsCatalog: readonly LeatherPhysicsProfile[];
  readonly technicalCoreAndLinerCatalog: readonly TechnicalCoreOrLinerSpec[];
  readonly edgeFinishingCopy?: Partial<EdgeFinishingCopyCatalog> | undefined;
}

/**
 * Extended ISO 15115 / FTC 16 CFR Part 24 leather physics catalog.
 * All reference moduli carry `sourceTag: 'reference-default'` until shop-calibrated.
 */
export let LEATHER_PHYSICS_CATALOG: readonly LeatherPhysicsProfile[] = Object.freeze(
  LEATHER_PHYSICS_CATALOG_DATA,
);

/**
 * Rigid/semi-rigid structural cores, padding fillers, and 10-domain technical liners.
 */
export let TECHNICAL_CORE_AND_LINER_CATALOG: readonly TechnicalCoreOrLinerSpec[] = Object.freeze(
  TECHNICAL_CORE_AND_LINER_CATALOG_DATA,
);

/**
 * Hydrate declarative material-physics catalogs from SW-precached `/knowledge/leather-knowledge-v1.json`.
 */
export function hydrateMaterialPhysicsCatalog(pack: MaterialPhysicsCatalogPack): void {
  LEATHER_PHYSICS_CATALOG = Object.freeze([...pack.leatherPhysicsCatalog]);
  TECHNICAL_CORE_AND_LINER_CATALOG = Object.freeze([...pack.technicalCoreAndLinerCatalog]);
  if (pack.edgeFinishingCopy !== undefined) {
    Object.assign(EDGE_FINISHING_COPY_DATA, pack.edgeFinishingCopy);
  }
}

function interpolateCopy(template: string, vars: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

/** Look up an extended leather physics profile by ID. */
export function getLeatherPhysicsById(id: string): LeatherPhysicsProfile | undefined {
  return LEATHER_PHYSICS_CATALOG.find((entry) => entry.id === id);
}

/** List extended leather physics profiles matching a legal ISO 15115 grain class. */
export function listLeatherPhysicsByGrain(
  grainClass: ExtendedLeatherGrainClass,
): readonly LeatherPhysicsProfile[] {
  return LEATHER_PHYSICS_CATALOG.filter((entry) => entry.grainClass === grainClass);
}

/** List extended leather physics profiles matching a tannage class. */
export function listLeatherPhysicsByTannage(
  tannage: ExtendedLeatherTannage,
): readonly LeatherPhysicsProfile[] {
  return LEATHER_PHYSICS_CATALOG.filter((entry) => entry.tannage === tannage);
}

/** Look up a rigid/semi-rigid core, padding filler, or technical liner by ID. */
export function getCoreOrLinerById(id: string): TechnicalCoreOrLinerSpec | undefined {
  return TECHNICAL_CORE_AND_LINER_CATALOG.find((entry) => entry.id === id);
}

/** List all core or technical liner specs belonging to a given functional domain. */
export function listMaterialsByDomain(
  domain: TechnicalLinerDomain,
): readonly TechnicalCoreOrLinerSpec[] {
  return TECHNICAL_CORE_AND_LINER_CATALOG.filter((entry) => entry.domain === domain);
}

/**
 * Determine whether a material (by catalog ID or profile object) is safe for CO2 laser cutting.
 * Throws `LeatherMathError('INVALID_WEIGHT', ...)` if an unknown string ID is supplied so
 * unverified materials never silently pass safety checks.
 */
export function isMaterialLaserSafe(
  materialOrId: string | LeatherPhysicsProfile | TechnicalCoreOrLinerSpec,
): boolean {
  if (typeof materialOrId !== 'string') {
    return materialOrId.laserCutSafe;
  }
  const leather = getLeatherPhysicsById(materialOrId);
  if (leather !== undefined) {
    return leather.laserCutSafe;
  }
  const technical = getCoreOrLinerById(materialOrId);
  if (technical !== undefined) {
    return technical.laserCutSafe;
  }
  throw new LeatherMathError(
    'INVALID_WEIGHT',
    `Unknown material ID "${materialOrId}" cannot be cleared for CO2 laser safety.`,
  );
}

function isLeatherPhysicsProfile(
  spec: LeatherPhysicsProfile | TechnicalCoreOrLinerSpec,
): spec is LeatherPhysicsProfile {
  return 'grainClass' in spec;
}

/**
 * Resolve the recommended edge-finishing pipeline for any `face + liner` pair,
 * handling FG+FG, FG+TG hybrids, mixed veg/chrome conflicts, nubuck nap protection,
 * hot-stuffed wax deglazing, and non-burnishable technical liners (Volumes 5 & 6).
 */
export function resolveEdgeFinishingPipeline(
  face: LeatherPhysicsProfile,
  liner: LeatherPhysicsProfile | TechnicalCoreOrLinerSpec,
): EdgeFinishingPipelineRecommendation {
  const bothBurnishable = face.burnishable && liner.burnishable;
  const requiresEdgeDeglaze =
    face.highWaxOilContent || (isLeatherPhysicsProfile(liner) && liner.highWaxOilContent);
  const hasNubuck =
    face.grainClass === 'nubuck' ||
    (isLeatherPhysicsProfile(liner) && liner.grainClass === 'nubuck');
  const linerIsTextileOrSynthetic = !isLeatherPhysicsProfile(liner) && !liner.burnishable;
  const copy = EDGE_FINISHING_COPY_DATA;

  if (bothBurnishable) {
    const isHybridGrain =
      isLeatherPhysicsProfile(liner) && face.grainClass !== liner.grainClass;
    const steps = copy.bothBurnishableSteps;
    return {
      primaryStrategy: 'raw-burnish',
      alternativeStrategies: ['edge-paint-multi-coat', 'remborde-turned', 'recessed-step-liner'],
      burnishAllowed: true,
      requiresEdgeDeglaze,
      rationale: interpolateCopy(
        isHybridGrain ? copy.bothBurnishableHybridRationale : copy.bothBurnishableSameRationale,
        {
          faceName: face.name,
          faceGrain: face.grainClass,
          linerName: liner.name,
          linerGrain: isLeatherPhysicsProfile(liner) ? liner.grainClass : '',
        },
      ),
      recommendedSteps: [
        ...(steps[0] !== undefined ? [steps[0]] : []),
        ...(requiresEdgeDeglaze ? [copy.bothBurnishableDeglazeStep] : []),
        ...steps.slice(1),
      ],
    };
  }

  if (hasNubuck) {
    return {
      primaryStrategy: 'remborde-turned',
      alternativeStrategies: ['edge-paint-multi-coat', 'recessed-step-liner'],
      burnishAllowed: false,
      requiresEdgeDeglaze,
      rationale: copy.nubuckRationale,
      recommendedSteps: [...copy.nubuckSteps],
    };
  }

  if (linerIsTextileOrSynthetic) {
    return {
      primaryStrategy: 'remborde-turned',
      alternativeStrategies: ['edge-paint-multi-coat', 'recessed-step-liner'],
      burnishAllowed: false,
      requiresEdgeDeglaze,
      rationale: interpolateCopy(copy.textileRationale, {
        linerName: liner.name,
        linerDomain: liner.domain,
      }),
      recommendedSteps: [...copy.textileSteps],
    };
  }

  // Mixed tannage (e.g. Veg-Tan FG + Chrome-Tan TG/Zermatt, or Chrome + Chrome)
  const mixedSteps = copy.mixedChromeSteps;
  return {
    primaryStrategy: 'edge-paint-multi-coat',
    alternativeStrategies: ['remborde-turned', 'recessed-step-liner'],
    burnishAllowed: false,
    requiresEdgeDeglaze,
    rationale: interpolateCopy(copy.mixedChromeRationale, {
      faceName: face.name,
      linerName: liner.name,
    }),
    recommendedSteps: [
      ...(mixedSteps[0] !== undefined ? [mixedSteps[0]] : []),
      ...(requiresEdgeDeglaze ? [copy.mixedChromeDeglazeStep] : []),
      ...mixedSteps.slice(1),
    ],
  };
}
