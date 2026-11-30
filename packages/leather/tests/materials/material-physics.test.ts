import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  hydrateLeatherKnowledgeCatalog,
  type LeatherKnowledgePackV1,
} from '../../src/dfm/index.js';
import {
  BELT_SPECIALTY_PRESETS,
} from '../../src/patterns/belt-sizing-engine.js';
import {
  LACE_CATALOG,
  NEEDLE_POINT_CATALOG,
  THREAD_CATALOG,
} from '../../src/stitching/catalog.js';
import {
  getCoreOrLinerById,
  getLeatherPhysicsById,
  isMaterialLaserSafe,
  LEATHER_PHYSICS_CATALOG,
  listLeatherPhysicsByGrain,
  listLeatherPhysicsByTannage,
  listMaterialsByDomain,
  resolveEdgeFinishingPipeline,
  TECHNICAL_CORE_AND_LINER_CATALOG,
  type TechnicalLinerDomain,
} from '../../src/materials/index.js';

describe('material-physics catalog & lookup helpers', () => {
  it('covers all ISO 15115 grain classes and extended tannage classes with explicit sourceTag', () => {
    const requiredGrains = [
      'full-grain',
      'top-grain',
      'corrected-grain',
      'split',
      'nubuck',
      'suede',
    ] as const;
    for (const grain of requiredGrains) {
      const entries = listLeatherPhysicsByGrain(grain);
      expect(entries.length).toBeGreaterThanOrEqual(1);
    }

    const requiredTannages = [
      'veg-tan',
      'veg-retan',
      'chrome-tan',
      'combination',
      'bridle',
      'shell-cordovan',
    ] as const;
    for (const tannage of requiredTannages) {
      const entries = listLeatherPhysicsByTannage(tannage);
      expect(entries.length).toBeGreaterThanOrEqual(1);
    }

    for (const profile of LEATHER_PHYSICS_CATALOG) {
      expect(['reference-default', 'owner-measured']).toContain(profile.sourceTag);
      expect(profile.elasticModulusMpa).toBeGreaterThan(0);
      expect(profile.minSafeSkiveThicknessMm).toBeGreaterThan(0);
      expect(profile.frictionCoeffRange[0]).toBeLessThan(profile.frictionCoeffRange[1]);
      expect(profile.recommendedEdgeStrategies.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('registers all 10 rigid/semi-rigid cores and all 16 technical liners across 10 domains', () => {
    const requiredCoreAndLinerIds = [
      // Cores & padding fillers
      'steel-301-spring',
      'steel-1095-spring',
      'kydex-thermoplastic',
      'g10-fr4',
      'velodon-reinforcement',
      'salpa-bonded-leather',
      'bontex-cellulose',
      'veg-tan-ame-filler',
      'cork-filler',
      'poron-xrd-foam',
      // 10 Technical liner domains
      'zermatt-haas-calf',
      'fkm-fluoroelastomer',
      'cryptalloy-rfid-foil',
      'shieldex-rfid-fabric',
      'kevlar-aramid-liner',
      'dyneema-uhmwpe-liner',
      'gore-tex-eptfe',
      'alcantara-microsuede',
      'pacific-silvercloth',
      'merino-wool-felt',
      'nomex-fr-liner',
      'glazed-veg-quickdraw',
      'silicone-grip-neoprene',
      'silver-ion-antimicrobial',
      'irish-linen-woven',
      'silk-moire-taffeta',
    ] as const;

    for (const id of requiredCoreAndLinerIds) {
      const item = getCoreOrLinerById(id);
      expect(item, `Missing catalog item "${id}"`).toBeDefined();
      expect(item?.sourceTag).toBe('reference-default');
      expect(item?.elasticModulusMpa).toBeGreaterThan(0);
    }

    const allTenTechnicalDomains: readonly TechnicalLinerDomain[] = [
      'skin-contact',
      'rfid-faraday',
      'ballistic-cut',
      'waterproof-breathable',
      'non-marring-horology',
      'impact-cushion',
      'thermal-fr',
      'friction-engineered',
      'antimicrobial-medical',
      'heritage-woven-textile',
    ];
    for (const domain of allTenTechnicalDomains) {
      expect(listMaterialsByDomain(domain).length).toBeGreaterThanOrEqual(1);
    }

    expect(TECHNICAL_CORE_AND_LINER_CATALOG.length).toBeGreaterThanOrEqual(26);
  });

  it('enforces CO2 laser toxic-fume safety flags accurately and rejects unknown IDs', () => {
    // Hard-banned halogen / toxic / reflective materials
    expect(isMaterialLaserSafe('kydex-thermoplastic')).toBe(false);
    expect(isMaterialLaserSafe('g10-fr4')).toBe(false);
    expect(isMaterialLaserSafe('fkm-fluoroelastomer')).toBe(false);
    expect(isMaterialLaserSafe('gore-tex-eptfe')).toBe(false);
    expect(isMaterialLaserSafe('silicone-grip-neoprene')).toBe(false);
    expect(isMaterialLaserSafe('steel-301-spring')).toBe(false);
    expect(isMaterialLaserSafe('steel-1095-spring')).toBe(false);

    // Safe organic / non-halogen materials
    expect(isMaterialLaserSafe('wickett-and-craig-veg-tan-bridle')).toBe(true);
    expect(isMaterialLaserSafe('velodon-reinforcement')).toBe(true);
    expect(isMaterialLaserSafe('salpa-bonded-leather')).toBe(true);
    expect(isMaterialLaserSafe('alcantara-microsuede')).toBe(true);
    expect(isMaterialLaserSafe('merino-wool-felt')).toBe(true);
    expect(isMaterialLaserSafe('zermatt-haas-calf')).toBe(true);

    // Object overload works directly
    const kydex = getCoreOrLinerById('kydex-thermoplastic')!;
    expect(isMaterialLaserSafe(kydex)).toBe(false);

    // Unknown material must throw instead of silently passing
    expect(() => isMaterialLaserSafe('mystery-pvc-sheet')).toThrow(/Unknown material ID/);
  });

  it('flags heritage woven textiles and Pacific Silvercloth with requiresDryFilmOrBacking=true', () => {
    expect(getCoreOrLinerById('irish-linen-woven')?.requiresDryFilmOrBacking).toBe(true);
    expect(getCoreOrLinerById('silk-moire-taffeta')?.requiresDryFilmOrBacking).toBe(true);
    expect(getCoreOrLinerById('pacific-silvercloth')?.requiresDryFilmOrBacking).toBe(true);
    expect(getCoreOrLinerById('alcantara-microsuede')?.requiresDryFilmOrBacking).toBe(false);
  });

  it('resolves edge-finishing pipelines for FG+FG, FG+TG veg-retan, FG+chrome TG, nubuck, and technical liners', () => {
    const bridleFg = getLeatherPhysicsById('wickett-and-craig-veg-tan-bridle')!;
    const tasmanFg = getLeatherPhysicsById('tasman-veg-tan-full-grain')!;
    const wynyTg = getLeatherPhysicsById('wyny-veg-retan-top-grain')!;
    const epsomTg = getLeatherPhysicsById('epsom-embossed-tg')!;
    const nubuckTg = getLeatherPhysicsById('nubuck-top-grain')!;
    const zermatt = getCoreOrLinerById('zermatt-haas-calf')!;
    const linen = getCoreOrLinerById('irish-linen-woven')!;

    // FG veg + FG veg -> raw-burnish allowed, high-wax deglaze noted
    const fgFg = resolveEdgeFinishingPipeline(bridleFg, tasmanFg);
    expect(fgFg.primaryStrategy).toBe('raw-burnish');
    expect(fgFg.burnishAllowed).toBe(true);
    expect(fgFg.requiresEdgeDeglaze).toBe(true);

    // FG veg + TG veg-retan (WYNY) -> burnish allowed
    const fgTgVeg = resolveEdgeFinishingPipeline(tasmanFg, wynyTg);
    expect(fgTgVeg.primaryStrategy).toBe('raw-burnish');
    expect(fgTgVeg.burnishAllowed).toBe(true);
    expect(fgTgVeg.requiresEdgeDeglaze).toBe(false);

    // FG veg + Chrome TG (Epsom) -> burnish FORBIDDEN, edge-paint-multi-coat primary
    const fgTgChrome = resolveEdgeFinishingPipeline(bridleFg, epsomTg);
    expect(fgTgChrome.primaryStrategy).toBe('edge-paint-multi-coat');
    expect(fgTgChrome.burnishAllowed).toBe(false);
    expect(fgTgChrome.requiresEdgeDeglaze).toBe(true);
    expect(fgTgChrome.alternativeStrategies).toContain('remborde-turned');
    expect(fgTgChrome.alternativeStrategies).toContain('recessed-step-liner');

    // Nubuck + FG -> remborde-turned primary, burnish forbidden
    const nubuckPipe = resolveEdgeFinishingPipeline(nubuckTg, tasmanFg);
    expect(nubuckPipe.primaryStrategy).toBe('remborde-turned');
    expect(nubuckPipe.burnishAllowed).toBe(false);

    // FG + Zermatt / Irish linen -> burnish forbidden
    expect(resolveEdgeFinishingPipeline(bridleFg, zermatt).burnishAllowed).toBe(false);
    const linenPipe = resolveEdgeFinishingPipeline(tasmanFg, linen);
    expect(linenPipe.primaryStrategy).toBe('remborde-turned');
    expect(linenPipe.burnishAllowed).toBe(false);
  });

  it('maintains 1:1 ID parity & hydration equivalence with packages/app/public/knowledge/leather-knowledge-v1.json (W12-R5b / H8-T3)', () => {
    let dir = path.dirname(fileURLToPath(import.meta.url));
    let jsonPath = '';
    for (let depth = 0; depth < 8; depth += 1) {
      const candidate = path.join(
        dir,
        'packages',
        'app',
        'public',
        'knowledge',
        'leather-knowledge-v1.json',
      );
      if (existsSync(candidate)) {
        jsonPath = candidate;
        break;
      }
      dir = path.dirname(dir);
    }
    expect(jsonPath.length).toBeGreaterThan(0);
    const pack = JSON.parse(readFileSync(jsonPath, 'utf8')) as LeatherKnowledgePackV1;
    expect(pack.schemaVersion).toBe('1.0.0');

    // Verify all 13 LEATHER_PHYSICS_CATALOG IDs including all 6 Track A hide-library FK targets
    const jsonLeatherIds = pack.materialPhysics.leatherPhysicsCatalog.map((e) => e.id);
    const tsLeatherIds = LEATHER_PHYSICS_CATALOG.map((e) => e.id);
    expect(jsonLeatherIds).toEqual(tsLeatherIds);
    expect(jsonLeatherIds).toHaveLength(13);
    for (const trackATargetId of [
      'horween-veg-retan-full-grain',
      'shell-cordovan-fg',
      'wickett-and-craig-veg-tan-bridle',
      'oak-bark-bridle-fg',
      'box-calf-chrome-fg',
      'buttero-veg-tan-fg',
    ]) {
      expect(jsonLeatherIds).toContain(trackATargetId);
      expect(getLeatherPhysicsById(trackATargetId)).toBeDefined();
    }

    // Verify 1:1 IDs for technical cores/liners, threads, laces, needle points, belt presets
    expect(pack.materialPhysics.technicalCoreAndLinerCatalog.map((e) => e.id)).toEqual(
      TECHNICAL_CORE_AND_LINER_CATALOG.map((e) => e.id),
    );
    expect(Object.keys(pack.stitching.threadCatalog)).toEqual(Object.keys(THREAD_CATALOG));
    expect(Object.keys(pack.stitching.laceCatalog)).toEqual(Object.keys(LACE_CATALOG));
    expect(Object.keys(pack.stitching.needlePointCatalog)).toEqual(
      Object.keys(NEEDLE_POINT_CATALOG),
    );
    expect(Object.keys(pack.beltSizing.specialtyPresets)).toEqual(
      Object.keys(BELT_SPECIALTY_PRESETS),
    );

    // Verify hydrateLeatherKnowledgeCatalog round-trip preserves frozen exports & exact values
    const origLeather = [...LEATHER_PHYSICS_CATALOG];
    const origTech = [...TECHNICAL_CORE_AND_LINER_CATALOG];
    const origBridle = getLeatherPhysicsById('wickett-and-craig-veg-tan-bridle')!;
    const origTasman = getLeatherPhysicsById('tasman-veg-tan-full-grain')!;
    const origEpsom = getLeatherPhysicsById('epsom-embossed-tg')!;
    const origNubuck = getLeatherPhysicsById('nubuck-top-grain')!;
    const origLinen = getCoreOrLinerById('irish-linen-woven')!;

    // Verify exact rationale & step lists across all 4 edge-finishing branches + deglaze toggle
    const fgSame = resolveEdgeFinishingPipeline(origBridle, origTasman);
    expect(fgSame.rationale).toContain(origBridle.name);
    expect(fgSame.recommendedSteps).toHaveLength(5);
    expect(fgSame.recommendedSteps[1]).toContain('Tokonole');

    const fgNoWax = resolveEdgeFinishingPipeline(origTasman, origTasman);
    expect(fgNoWax.requiresEdgeDeglaze).toBe(false);
    expect(fgNoWax.recommendedSteps).toHaveLength(4);

    const mixedNoWax = resolveEdgeFinishingPipeline(origTasman, origEpsom);
    expect(mixedNoWax.requiresEdgeDeglaze).toBe(false);
    expect(mixedNoWax.recommendedSteps).toHaveLength(3);
    expect(mixedNoWax.rationale).toContain(origEpsom.name);

    const mixedWax = resolveEdgeFinishingPipeline(origBridle, origEpsom);
    expect(mixedWax.requiresEdgeDeglaze).toBe(true);
    expect(mixedWax.recommendedSteps).toHaveLength(4);
    expect(mixedWax.recommendedSteps[1]).toContain('Deglaze');

    const nubuckRes = resolveEdgeFinishingPipeline(origTasman, origNubuck);
    expect(nubuckRes.primaryStrategy).toBe('remborde-turned');
    expect(nubuckRes.rationale).toContain('Nubuck');
    expect(nubuckRes.recommendedSteps).toHaveLength(2);

    const linenRes = resolveEdgeFinishingPipeline(origTasman, origLinen);
    expect(linenRes.rationale).toContain(origLinen.domain);
    expect(linenRes.recommendedSteps).toHaveLength(2);

    // Mutate via hydration and verify observable change, then restore canonical pack cleanly
    try {
      hydrateLeatherKnowledgeCatalog({
        ...pack,
        materialPhysics: {
          leatherPhysicsCatalog: [origBridle],
          technicalCoreAndLinerCatalog: [origLinen],
          edgeFinishingCopy: { nubuckRationale: 'CUSTOM_NUBUCK_TEST' },
        },
      });
      expect(LEATHER_PHYSICS_CATALOG).toHaveLength(1);
      expect(TECHNICAL_CORE_AND_LINER_CATALOG).toHaveLength(1);
      expect(resolveEdgeFinishingPipeline(origNubuck, origBridle).rationale).toBe(
        'CUSTOM_NUBUCK_TEST',
      );
    } finally {
      hydrateLeatherKnowledgeCatalog(pack);
    }

    expect(Object.isFrozen(LEATHER_PHYSICS_CATALOG)).toBe(true);
    expect(Object.isFrozen(THREAD_CATALOG)).toBe(true);
    expect(Object.isFrozen(LACE_CATALOG)).toBe(true);
    expect(LEATHER_PHYSICS_CATALOG).toHaveLength(origLeather.length);
    expect(TECHNICAL_CORE_AND_LINER_CATALOG).toHaveLength(origTech.length);
    expect(getLeatherPhysicsById('shell-cordovan-fg')?.burnishable).toBe(true);
  });
});
