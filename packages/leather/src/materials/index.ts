/**
 * Barrel exports for `@sjcad/leather` extended material-physics, core, and
 * 10-domain technical liner registries.
 */

export {
  getCoreOrLinerById,
  getLeatherPhysicsById,
  hydrateMaterialPhysicsCatalog,
  isMaterialLaserSafe,
  LEATHER_PHYSICS_CATALOG,
  listLeatherPhysicsByGrain,
  listLeatherPhysicsByTannage,
  listMaterialsByDomain,
  resolveEdgeFinishingPipeline,
  TECHNICAL_CORE_AND_LINER_CATALOG,
  type ApprovedCutMethod,
  type CoreStitchClass,
  type EdgeFinishingPipelineRecommendation,
  type EdgeFinishingStrategy,
  type ExtendedLeatherGrainClass,
  type ExtendedLeatherTannage,
  type LeatherPhysicsProfile,
  type LeatherSurfaceFinish,
  type MaterialPhysicsCatalogPack,
  type MaterialPropertySourceTag,
  type TechnicalCoreOrLinerSpec,
  type TechnicalLinerDomain,
  type TechnicalMaterialCategory,
} from './material-physics.js';
