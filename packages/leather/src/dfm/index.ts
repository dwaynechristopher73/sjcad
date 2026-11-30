/**
 * Barrel exports for `@sjcad/leather` 12-rule automated leather DFM validator.
 */

import {
  hydrateMaterialPhysicsCatalog,
  type MaterialPhysicsCatalogPack,
} from '../materials/material-physics.js';
import {
  hydrateBeltSizingCatalog,
  type BeltSizingCatalogPack,
} from '../patterns/belt-sizing-engine.js';
import {
  hydrateStitchingCatalog,
  type StitchingCatalogPack,
} from '../stitching/catalog.js';
import { hydrateLeatherDfmCatalog, type LeatherDfmCatalogPack } from './leather-dfm.js';

export interface LeatherKnowledgePackV1 {
  readonly schemaVersion: '1.0.0';
  readonly materialPhysics: MaterialPhysicsCatalogPack;
  readonly leatherDfm: LeatherDfmCatalogPack;
  readonly stitching: StitchingCatalogPack;
  readonly beltSizing: BeltSizingCatalogPack;
}

/**
 * Hydrate all 4 declarative `@sjcad/leather` knowledge catalog sections in one call
 * from SW-precached `/knowledge/leather-knowledge-v1.json` (`W12-R5b`).
 */
export function hydrateLeatherKnowledgeCatalog(pack: LeatherKnowledgePackV1): void {
  hydrateMaterialPhysicsCatalog(pack.materialPhysics);
  hydrateLeatherDfmCatalog(pack.leatherDfm);
  hydrateStitchingCatalog(pack.stitching);
  hydrateBeltSizingCatalog(pack.beltSizing);
}

export {
  ALL_LEATHER_DFM_RULES,
  COBRA_CLASS_4_MAX_STACK_MM,
  hydrateLeatherDfmCatalog,
  MIN_CORE_HOLE_RADIAL_CLEARANCE_MM,
  MIN_CORE_PAST_BUCKLE_FOLD_MM,
  MIN_RFID_CARD_SHADOW_MARGIN_MM,
  MIN_RIGID_CORE_CORNER_RADIUS_MM,
  OWNER_CLICKER_PRESS_20T,
  OWNER_CLICKER_PRESS_40T,
  validateLeatherStackDFM,
  type AdhesiveApplicationMethod,
  type DFMBendZoneInput,
  type DFMClickerPressInput,
  type DFMCoreGeometryInput,
  type DFMHardwareFitInput,
  type DFMRfidShieldingInput,
  type DFMSkiveOperationInput,
  type LeatherCutProcess,
  type LeatherDfmCatalogPack,
  type LeatherDFMIssue,
  type LeatherDFMReport,
  type LeatherDFMRuleId,
  type LeatherDFMSeverity,
  type LeatherProductCategory,
  type LeatherStackDFMInput,
} from './leather-dfm.js';
