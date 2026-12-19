import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import {
  canonicalizeTopLevelIdentifiers,
  collectUnifiedChunkCopyBlocks,
  externalizeCamDialectDescriptors,
  externalizeCamPostFactory,
  externalizeStaticTableForId,
  externalizeThreeShaderChunks,
  externalizeUiDraftPresets,
  HOT_RAYCAST_METHODS,
  KNOWLEDGE_HYDRATOR_SYMBOL_KEY,
  optimizeChunkWithCopyBlocks,
  resolveKnowledgeStubSource,
  rewriteStaticCopyStrings,
  SHOP_CATALOG_LEAF_STUBS,
  SHOP_CATALOG_MAIN_URL,
  SHOP_CATALOG_WORKER_URL,
  splitShopCatalogsByRole,
  W15_STATIC_TABLE_SPECS,
  WAVE13_KNOWLEDGE_LEAF_STUBS,
  type ChunkCopyBlocksData,
} from '../knowledge-pack-vite-plugin.js';
import { ISO_FASTENER_ENVELOPES } from '../../kernel/src/machinery/fasteners.js';
import { ISO_DEEP_GROOVE_BEARINGS } from '../../kernel/src/machinery/bearings.js';
import { ISO_METRIC_THREADS } from '../../kernel/src/features/hole-thread-builder.js';
import { MACHINE_SPI_PRESETS } from '../../leather/src/stitch-line.js';
import { SQUISH_ELASTICITY_PRESETS } from '../../leather/src/unroll/unroll-schema.js';
import { DXF_LAYER_SPECS } from '../../interchange/src/2d/dxf-exporter.js';
import { LAYER_CUT_PRIORITY } from '../../interchange/src/2d/export-2d-ir.js';
import { DEFAULT_HPGL_TOOL_SLOTS } from '../../interchange/src/2d/hpgl-exporter.js';
import { DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS } from '../../cam/src/kinematics/multiaxis-kinematics.js';
import { OR08_DEFAULT_OWNER_NOTE } from '../../cam/src/posts/dialects.js';
import { DEFAULT_WCS_G54 } from '../../cam/src/ir/cam-ir.js';
import { TURNING_MACHINE_PRESETS, TURNING_TOOL_PRESETS } from '../../cam/src/turning/turning-schema.js';
import { LIVE_TOOL_PRESETS, MILLTURN_MACHINE_PRESETS } from '../../cam/src/turning/millturn-schema.js';
import { MILLTURN_DIALECT_DESCRIPTORS } from '../../cam/src/turning/millturn-post.js';
import { TURNING_DIALECT_DESCRIPTORS } from '../../cam/src/turning/turning-post.js';
import {
  KURT_D688_VISE_DEFAULTS_MM,
  WORKHOLDING_MACHINE_ENVELOPES,
} from '../../cam/src/workholding/multi-setup-workholding.js';
import {
  HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
  HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
} from '../../cam/src/highspeed/trochoidal-slot-rctf.js';
import {
  ENDMILL_SUBSTRATE_PROPERTIES,
  HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
} from '../../cam/src/highspeed/deflection-and-chatter-sld.js';
import { THREEMF_MODEL_CONTENT_TYPE } from '../../interchange/src/3d/threemf-exporter.js';
import { GDT_CHARACTERISTIC_IDS } from '../../interchange/src/2d/technical-drawing-gdt.js';
import { PMI_3D_CHARACTERISTIC_GLYPHS } from '../../interchange/src/3d/pmi-3d-annotations.js';
import {
  GDT_TO_XCAF_TOLERANCE_KIND,
  STEP_AP242_TOLERANCE_ENTITY_KEYWORDS,
  XCAF_TO_GDT_CHARACTERISTIC,
} from '../../interchange/src/3d/step-ap242-pmi.js';
import { DEFAULT_LEATHER_LAYER_MAPPING } from '../../leather/src/patterns/pattern-schema.js';
import {
  DRAWING_SHEET_PORTRAIT_MM,
  ISO_5455_SCALES,
} from '../../interchange/src/2d/technical-drawing-schema.js';
import { DEFAULT_CLICKER_PRESSES } from '../../interchange/src/2d/clicker-die.js';
import { LIGHTBURN_PALETTE, TROTEC_EPILOG_PALETTE } from '../../interchange/src/2d/svg-exporter.js';
import { ISO_286_MAIN_STEPS } from '../../horology/src/iso-286.js';
import {
  CALIBER_CHRONOMETRY_PRESETS,
  HAIRSPRING_ALLOY_CATALOG,
  ISO_3159_NON_ACCREDITATION_DISCLAIMER,
  ISO_3159_THRESHOLDS,
} from '../../horology/src/chronometry/balance-escapement-chronometry.js';
import { MAINSPRING_ALLOY_CATALOG } from '../../horology/src/chronometry/mainspring-barrel.js';
import {
  CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
  ELASTOMER_COMPOUND_CATALOG,
  WATCH_CASE_ALLOY_CATALOG,
} from '../../horology/src/sealing/case-oring-gland.js';
import {
  ROTOR_ALLOY_CATALOG,
  ROTOR_BEARING_CATALOG,
} from '../../horology/src/winding/automatic-rotor-and-magic-lever.js';
import { CASTING_DRAFT_PRESETS_RAD } from '../../kernel/src/features/draft-builder.js';
import { PARAMETER_UNIT_DEFINITIONS } from '../../kernel/src/parameters/parameter-types.js';
import { ALL_LEATHER_DFM_RULES } from '../../leather/src/dfm/leather-dfm.js';
import {
  LEATHER_FASTENER_CATALOG,
  STANDARD_CHICAGO_POST_LENGTHS_MM,
  STANDARD_RIVET_POST_LENGTHS_MM,
} from '../../leather/src/production/contoured-grading-and-lacing.js';
import { HIDE_CUT_REGION_CATALOG } from '../../leather/src/production/hide-yield-and-shop-costing.js';
import {
  BOLT_LUBRICATION_CATALOG,
  BOLT_PROPERTY_CLASS_CATALOG,
  CLAMPED_MEMBER_MATERIAL_CATALOG,
  PARALLEL_KEY_CATALOG,
  SHAFT_MATERIAL_CATALOG,
} from '../../assembly/src/mechanisms/bolted-joint-and-shaft-keyway.js';
import { PLANAR_MECHANISM_PRESETS } from '../../assembly/src/mechanisms/planar-kinematics.js';
import { SPRING_WIRE_MATERIAL_CATALOG } from '../../assembly/src/springs/helical-springs-fatigue-buckling.js';
import { BELLEVILLE_MATERIAL_CATALOG } from '../../assembly/src/springs/belleville-disc-springs.js';
import { ZIPPER_GAUGE_REFERENCE_CATALOG } from '../../leather/src/closures/zipper-channel-and-corners.js';
import { CHRONOGRAPH_FRICTION_CATALOG } from '../../horology/src/complications/chronograph-mechanics.js';
import {
  CALENDAR_SPRING_ALLOY_CATALOG,
  COMPLICATIONS_WORKBENCH_PRESETS,
} from '../../horology/src/complications/calendar-jumper-quickset.js';
import { THREAD_MILL_STANDARD_CATALOG } from '../../cam/src/holemaking/thread-milling-kinematics.js';
import {
  HOLEMAKING_MATERIAL_FACTORS_CATALOG,
  HOLEMAKING_TOOL_MATERIAL_CATALOG,
  MACHINE_SPINDLE_DECEL_REV_PER_S2,
} from '../../cam/src/holemaking/deep-hole-and-rigid-tap.js';
import { DEFAULT_LEATHER_DFM_PARAMS } from '../src/ui/leather-dfm-panel.js';
import { RIBBON_TABS } from '../src/ui/state.js';
import {
  UI_CASTING_SHRINK_PRESETS,
  UI_RESIN_CHORD_PRESETS,
  UI_SCALE_QUICK_PRESETS,
} from '../src/ui/shop-readiness.js';

const WATCH_CASE_BUILDER_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../horology/src/horology-parts/watch-case-builder.ts',
);

function loadCanonicalCaseFinishPalette(): Readonly<
  Record<string, { readonly colorHex: string; readonly accentHex: string; readonly roughness: number; readonly metalness: number }>
> {
  const src = readFileSync(WATCH_CASE_BUILDER_PATH, 'utf8');
  const m = /const CASE_FINISH_PALETTE[^=]*=\s*(Object\.freeze\(\{[\s\S]*?\}\));/.exec(src);
  if (m === null) {
    throw new Error('Could not locate CASE_FINISH_PALETTE in watch-case-builder.ts');
  }
  return (new Function(`return ${m[1]!};`) as () => Record<
    string,
    { readonly colorHex: string; readonly accentHex: string; readonly roughness: number; readonly metalness: number }
  >)();
}

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

function transpileTsToEsNext(src: string): string {
  return ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
}

function loadCanonicalConstFromTs(suffix: string, varName: string): unknown {
  const absPath = path.resolve(REPO_ROOT, suffix.slice(1));
  const js = transpileTsToEsNext(readFileSync(absPath, 'utf8'));
  const sf = ts.createSourceFile(absPath, js, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === varName && decl.initializer !== undefined) {
        const initText = js.slice(decl.initializer.getStart(sf), decl.initializer.getEnd());
        return (new Function(`return (${initText});`) as () => unknown)();
      }
    }
  }
  throw new Error(`Could not locate const ${varName} in ${suffix}`);
}
import {
  DEFAULT_CNC_ENVELOPE_DATA,
  DEFAULT_MATERIAL_PRESETS_DATA,
  STARTER_SHOP_TOOL_LIBRARY_DATA,
} from '../../cam/src/library/tool-library-catalog-data.js';
import { DIALECT_DESCRIPTORS as DIALECT_DESCRIPTORS_DATA } from '../../cam/src/posts/dialects.js';
import { SKETCH_GLYPH_TABLE_DATA } from '../../kernel/src/sketch/sketch-glyph-catalog-data.js';
import { SHEET_METAL_MATERIAL_PRESETS_DATA } from '../../kernel/src/sheet-metal/sheet-metal-catalog-data.js';
import {
  CASTING_SHRINK_PRESETS_DATA,
  RESIN_PRINTER_CHORD_PRESETS_DATA,
} from '../../interchange/src/3d/shrink-catalog-data.js';
import {
  BUCKLE_HARDWARE_FINISHES_DATA,
  LEATHER_COLOR_SWATCHES_DATA,
  OWNER_HIDE_LIBRARY_DATA,
  OWNER_TANNERIES_DATA,
  RAW_BUCKLE_FINISHES_DATA,
  RAW_LEATHER_SWATCHES_DATA,
} from '../../leather/src/hide-catalog-data.js';
import { HARDWARE_PRESET_SPECS_DATA } from '../../leather/src/patterns/hardware-catalog-data.js';
import { DEFAULT_KERF_PRESETS_DATA } from '../../interchange/src/2d/kerf-catalog-data.js';
import { LEATHER_CAM_LAYER_MAP_DATA } from '../../interchange/src/2d/leather-cam-catalog-data.js';
import {
  PERFORATED_INVESTMENT_FLASKS_DATA,
  SETUP_SHEET_TEMPLATE_DATA,
} from '../../interchange/src/3d/setup-sheet-template-data.js';
import {
  EXTERNAL_MOVEMENT_SPECIMENS_DATA,
  HG3_ENVELOPE_SPECS_DATA,
} from '../../horology/src/kinematics/external-movement-catalog-data.js';
import {
  IT_TABLE_UM_DATA,
  SHAFT_DEV_MAIN_UM_DATA,
  SHAFT_S_SUBSTEPS_UM_DATA,
} from '../../horology/src/iso-286-catalog-data.js';
import {
  ISO_MINI_CITATION_DATA,
  ISO_MINI_ROWS_DATA,
  ISO_MINIATURE_SCREW_ENVELOPES_DATA,
  WATCH_SCREW_CITATION_DATA,
  WATCH_SCREW_ENVELOPES_DATA,
  WATCH_SCREW_ROWS_DATA,
} from '../../horology/src/jewels/micro-fasteners-catalog-data.js';
import {
  CAM_DIALECT_OPTIONS,
  CAM_MATERIAL_OPTIONS,
  CAM_STRATEGY_OPTIONS,
  CAM_TOOL_OPTIONS,
  CAM_WCS_OPTIONS,
} from '../src/ui/cam-panel.js';
import {
  UI_CASTING_DRAFT_PRESETS,
  UI_ISO_METRIC_THREAD_PRESETS,
  UI_MOLD_COMP_QUICK_PRESETS,
} from '../src/ui/m34c-drafts.js';
import { hydrateUiIcons, type IconName } from '../src/ui/dom.js';
import { getUiSelectOptions, hydrateUiSelectOptions } from '../src/ui/panel-helpers.js';

const SHOP_CATALOG_JSON_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/knowledge/shop-catalogs-v1.json',
);

const REQUIRED_UI_ICONS: readonly IconName[] = [
  'box', 'cylinder', 'sphere', 'eye', 'eye-off', 'edit', 'trash', 'undo', 'redo', 'export',
  'plane', 'fit', 'shaded', 'wireframe', 'check', 'close', 'sketch', 'extrude', 'revolve',
  'fillet', 'chamfer', 'shell', 'boolean', 'datumPlane', 'datumAxis', 'mirror', 'linearPattern',
  'circularPattern', 'loft', 'sweep', 'inspect', 'part', 'select', 'line', 'rectangle', 'circle',
  'arc', 'point', 'construction', 'normal-to', 'dimension', 'file-new', 'file-open', 'file-save',
  'suppress', 'rollback-end',
];

interface ShopCatalogPack {
  readonly schemaVersion: number;
  readonly camTools: {
    readonly defaultCncEnvelope: typeof DEFAULT_CNC_ENVELOPE_DATA;
    readonly defaultMaterialPresets: typeof DEFAULT_MATERIAL_PRESETS_DATA;
    readonly starterShopToolLibrary: typeof STARTER_SHOP_TOOL_LIBRARY_DATA;
  };
  readonly sketchGlyphs: typeof SKETCH_GLYPH_TABLE_DATA;
  readonly shrinkPresets: {
    readonly resinPrinterChordPresets: typeof RESIN_PRINTER_CHORD_PRESETS_DATA;
    readonly castingShrinkPresets: typeof CASTING_SHRINK_PRESETS_DATA;
  };
  readonly hideLibrary: {
    readonly ownerTanneries: typeof OWNER_TANNERIES_DATA;
    readonly ownerHideLibrary: typeof OWNER_HIDE_LIBRARY_DATA;
    readonly rawLeatherSwatches: typeof RAW_LEATHER_SWATCHES_DATA;
    readonly rawBuckleFinishes: typeof RAW_BUCKLE_FINISHES_DATA;
  };
  readonly leatherHardware: typeof HARDWARE_PRESET_SPECS_DATA;
  readonly horologyMovements: {
    readonly externalMovementSpecimens: typeof EXTERNAL_MOVEMENT_SPECIMENS_DATA;
    readonly hg3EnvelopeSpecs: typeof HG3_ENVELOPE_SPECS_DATA;
  };
  readonly iso286Tables: {
    readonly itTableUm: typeof IT_TABLE_UM_DATA;
    readonly shaftDevMainUm: typeof SHAFT_DEV_MAIN_UM_DATA;
    readonly shaftSSubstepsUm: typeof SHAFT_S_SUBSTEPS_UM_DATA;
  };
  readonly microFasteners: {
    readonly watchScrewCitation: string;
    readonly isoMiniCitation: string;
    readonly watchScrewRows: typeof WATCH_SCREW_ROWS_DATA;
    readonly isoMiniRows: typeof ISO_MINI_ROWS_DATA;
  };
  readonly sheetMetalPresets: typeof SHEET_METAL_MATERIAL_PRESETS_DATA;
  readonly leatherCamLayers: typeof LEATHER_CAM_LAYER_MAP_DATA;
  readonly camDialects: typeof DIALECT_DESCRIPTORS_DATA;
  readonly kerfLibrary: {
    readonly defaultKerfPresets: typeof DEFAULT_KERF_PRESETS_DATA;
  };
  readonly setupSheetTemplates: {
    readonly perforatedInvestmentFlasks: typeof PERFORATED_INVESTMENT_FLASKS_DATA;
    readonly templates: typeof SETUP_SHEET_TEMPLATE_DATA;
  };
  readonly workerPresets: {
    readonly assemblyPresets: Record<string, unknown>;
    readonly hg2Handoff: Record<string, unknown>;
    readonly horologyFits: Record<string, unknown>;
    readonly horologyPartPresets: Record<string, unknown>;
    readonly hg2XcafRows: readonly unknown[];
    readonly defaultAssemblyMates: {
      readonly gearbox: readonly unknown[];
      readonly voron: readonly unknown[];
    };
  };
  readonly uiSelectOptions: Readonly<Record<string, readonly { readonly value: string; readonly label: string }[]>>;
  readonly uiDraftPresets?: {
    readonly moldCompQuickPresets: typeof UI_MOLD_COMP_QUICK_PRESETS;
    readonly isoMetricThreadPresets: typeof UI_ISO_METRIC_THREAD_PRESETS;
    readonly castingDraftPresets: typeof UI_CASTING_DRAFT_PRESETS;
  };
  readonly uiIcons: Readonly<Record<string, readonly string[]>>;
  readonly shaderChunks: Readonly<Record<string, string>>;
  readonly copyTable: readonly string[];
  readonly shortCopyTable?: readonly string[];
  readonly tinyCopyTable?: readonly string[];
  readonly isoFastenerEnvelopes?: typeof ISO_FASTENER_ENVELOPES;
  readonly isoDeepGrooveBearings?: typeof ISO_DEEP_GROOVE_BEARINGS;
  readonly machineSpiPresets?: typeof MACHINE_SPI_PRESETS;
  readonly squishElasticityPresets?: typeof SQUISH_ELASTICITY_PRESETS;
  readonly dxfLayerSpecs?: typeof DXF_LAYER_SPECS;
  readonly isoMetricThreads?: typeof ISO_METRIC_THREADS;
  readonly caseFinishPalette?: ReturnType<typeof loadCanonicalCaseFinishPalette>;
  readonly camDialectOptions?: typeof CAM_DIALECT_OPTIONS;
  readonly defaultHpglToolSlots?: typeof DEFAULT_HPGL_TOOL_SLOTS;
  readonly uiShopReadiness?: typeof UI_CASTING_SHRINK_PRESETS;
  readonly uiResinChordPresets?: typeof UI_RESIN_CHORD_PRESETS;
  readonly uiRibbonButtons?: readonly unknown[];
  readonly chunkCopyBlocksWorker?: ChunkCopyBlocksData;
  readonly chunkCopyBlocksMain?: ChunkCopyBlocksData;
}

function assertNoNonFiniteNumbers(value: unknown, pathLabel: string): void {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new RangeError(`Non-finite numeric value at ${pathLabel}: ${String(value)}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      assertNoNonFiniteNumbers(value[i], `${pathLabel}[${String(i)}]`);
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      assertNoNonFiniteNumbers(v, `${pathLabel}.${k}`);
    }
  }
}

function validateShopCatalogPackParity(pack: ShopCatalogPack): void {
  if (pack.schemaVersion !== 1) {
    throw new Error(`Unsupported shop-catalogs schemaVersion: ${String(pack.schemaVersion)}`);
  }
  assertNoNonFiniteNumbers(pack, 'shop-catalogs-v1');

  const expectedToolIds = STARTER_SHOP_TOOL_LIBRARY_DATA.map((t) => t.id);
  const actualToolIds = pack.camTools.starterShopToolLibrary.map((t) => t.id);
  for (const id of expectedToolIds) {
    if (!actualToolIds.includes(id)) {
      throw new Error(`Missing CAM starter tool id "${id}" in shop-catalogs-v1.json`);
    }
  }

  for (const id of Object.keys(CASTING_SHRINK_PRESETS_DATA)) {
    if (!(id in pack.shrinkPresets.castingShrinkPresets)) {
      throw new Error(`Missing casting shrink preset "${id}" in shop-catalogs-v1.json`);
    }
  }

  for (const id of Object.keys(RESIN_PRINTER_CHORD_PRESETS_DATA)) {
    if (!(id in pack.shrinkPresets.resinPrinterChordPresets)) {
      throw new Error(`Missing resin printer preset "${id}" in shop-catalogs-v1.json`);
    }
  }

  const actualHideIds = new Set(pack.hideLibrary.ownerHideLibrary.map((h) => h.id));
  for (const hide of OWNER_HIDE_LIBRARY_DATA) {
    if (!actualHideIds.has(hide.id)) {
      throw new Error(`Missing owner hide id "${hide.id}" in shop-catalogs-v1.json`);
    }
  }

  const actualKerfIds = new Set(pack.kerfLibrary.defaultKerfPresets.map((k) => k.id));
  for (const kerf of DEFAULT_KERF_PRESETS_DATA) {
    if (!actualKerfIds.has(kerf.id)) {
      throw new Error(`Missing default kerf preset id "${kerf.id}" in shop-catalogs-v1.json`);
    }
  }

  for (const ch of Object.keys(SKETCH_GLYPH_TABLE_DATA)) {
    if (!(ch in pack.sketchGlyphs)) {
      throw new Error(`Missing sketch glyph "${ch}" in shop-catalogs-v1.json`);
    }
  }

  for (const key of Object.keys(HARDWARE_PRESET_SPECS_DATA)) {
    if (!(key in pack.leatherHardware)) {
      throw new Error(`Missing leatherHardware preset "${key}" in shop-catalogs-v1.json`);
    }
  }

  for (const key of Object.keys(SHEET_METAL_MATERIAL_PRESETS_DATA)) {
    if (!(key in pack.sheetMetalPresets)) {
      throw new Error(`Missing sheetMetalPresets "${key}" in shop-catalogs-v1.json`);
    }
  }

  for (const key of Object.keys(LEATHER_CAM_LAYER_MAP_DATA)) {
    if (!(key in pack.leatherCamLayers)) {
      throw new Error(`Missing leatherCamLayers "${key}" in shop-catalogs-v1.json`);
    }
  }

  for (const key of Object.keys(DIALECT_DESCRIPTORS_DATA)) {
    if (!(key in pack.camDialects)) {
      throw new Error(`Missing camDialects "${key}" in shop-catalogs-v1.json`);
    }
  }

  for (const icon of REQUIRED_UI_ICONS) {
    const paths = pack.uiIcons[icon];
    if (!Array.isArray(paths) || paths.length === 0 || paths.some((d) => typeof d !== 'string' || d.length === 0)) {
      throw new Error(`Missing or malformed uiIcons.${icon} in shop-catalogs-v1.json`);
    }
  }
}

describe('Wave 12/13 Stage 0 shop-catalogs-v1.json parity & hydration', () => {
  const rawJson = readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8');
  const pack = JSON.parse(rawJson) as ShopCatalogPack;

  it('matches all 13 canonical Node *-catalog-data.ts leaves 1:1 with zero missing/NaN entries', () => {
    validateShopCatalogPackParity(pack);

    expect(pack.camTools.defaultCncEnvelope).toEqual(DEFAULT_CNC_ENVELOPE_DATA);
    expect(pack.camTools.defaultMaterialPresets).toEqual(DEFAULT_MATERIAL_PRESETS_DATA);
    expect(pack.camTools.starterShopToolLibrary).toEqual(STARTER_SHOP_TOOL_LIBRARY_DATA);
    expect(pack.sketchGlyphs).toEqual(SKETCH_GLYPH_TABLE_DATA);
    expect(pack.shrinkPresets.resinPrinterChordPresets).toEqual(RESIN_PRINTER_CHORD_PRESETS_DATA);
    expect(pack.shrinkPresets.castingShrinkPresets).toEqual(CASTING_SHRINK_PRESETS_DATA);
    expect(pack.hideLibrary.ownerTanneries).toEqual(OWNER_TANNERIES_DATA);
    expect(pack.hideLibrary.rawLeatherSwatches).toEqual(RAW_LEATHER_SWATCHES_DATA);
    expect(pack.hideLibrary.rawBuckleFinishes).toEqual(RAW_BUCKLE_FINISHES_DATA);
    expect(
      pack.hideLibrary.ownerHideLibrary.map((h) => ({
        ...h,
        stretchAlongBackbonePct: h.stretchAlongBackbonePct ?? undefined,
        stretchAcrossBackbonePct: h.stretchAcrossBackbonePct ?? undefined,
        wetMoldingStretchLimitPct: h.wetMoldingStretchLimitPct ?? undefined,
      })),
    ).toEqual(OWNER_HIDE_LIBRARY_DATA);
    expect(pack.leatherHardware).toEqual(HARDWARE_PRESET_SPECS_DATA);
    expect(pack.horologyMovements.externalMovementSpecimens).toEqual(EXTERNAL_MOVEMENT_SPECIMENS_DATA);
    expect(pack.horologyMovements.hg3EnvelopeSpecs).toEqual(HG3_ENVELOPE_SPECS_DATA);
    expect(pack.iso286Tables.itTableUm).toEqual(IT_TABLE_UM_DATA);
    expect(pack.iso286Tables.shaftDevMainUm).toEqual(SHAFT_DEV_MAIN_UM_DATA);
    expect(pack.iso286Tables.shaftSSubstepsUm).toEqual(SHAFT_S_SUBSTEPS_UM_DATA);
    expect(pack.microFasteners.watchScrewCitation).toBe(WATCH_SCREW_CITATION_DATA);
    expect(pack.microFasteners.isoMiniCitation).toBe(ISO_MINI_CITATION_DATA);
    expect(pack.microFasteners.watchScrewRows).toEqual(WATCH_SCREW_ROWS_DATA);
    expect(pack.microFasteners.isoMiniRows).toEqual(ISO_MINI_ROWS_DATA);
    expect(pack.sheetMetalPresets).toEqual(SHEET_METAL_MATERIAL_PRESETS_DATA);
    expect(pack.leatherCamLayers).toEqual(LEATHER_CAM_LAYER_MAP_DATA);
    expect(pack.camDialects).toEqual(DIALECT_DESCRIPTORS_DATA);
    expect(pack.kerfLibrary.defaultKerfPresets).toEqual(DEFAULT_KERF_PRESETS_DATA);
    expect(pack.setupSheetTemplates.perforatedInvestmentFlasks).toEqual(
      PERFORATED_INVESTMENT_FLASKS_DATA,
    );
    expect(pack.setupSheetTemplates.templates).toEqual(SETUP_SHEET_TEMPLATE_DATA);
  });

  it('intercepts all 12 *-catalog-data.ts leaves + dialects.ts in knowledgePackVitePlugin and hydrates empty stores identically', () => {
    expect(SHOP_CATALOG_LEAF_STUBS).toHaveLength(12);
    expect(resolveKnowledgeStubSource('/repo/packages/cam/src/library/tool-library.ts')).toBeNull();
    const dialectTransform = externalizeCamDialectDescriptors(
      'export const DIALECT_DESCRIPTORS = Object.freeze({ "haas-ngc": { displayName: "Haas NGC (Owner Class Default)" } });',
    );
    expect(dialectTransform).not.toContain('Haas NGC (Owner Class Default)');
    expect(dialectTransform).toContain('.camDialects=');
    const factoryTransform = externalizeCamPostFactory(
      'const d = DIALECT_DESCRIPTORS[dialect]; return Object.freeze({ dialect: d.dialect, displayName: d.displayName, defaultExtension: d.defaultExtension, supportedAxisTiers: d.supportedAxisTiers, });',
    );
    expect(factoryTransform).toContain('get displayName()');
    expect(factoryTransform).toContain('get supportedAxisTiers()');

    const sym = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
    const prevReg = (globalThis as Record<symbol, unknown>)[sym];
    const testReg: Record<string, (data: unknown) => void> = {};
    (globalThis as Record<symbol, unknown>)[sym] = testReg;

    try {
      for (const entry of SHOP_CATALOG_LEAF_STUBS) {
        const stub = resolveKnowledgeStubSource(`/abs/repo${entry.suffix}?v=1`);
        expect(stub).not.toBeNull();
        expect(stub).not.toContain('endmill-flat-3mm');
        expect(stub).not.toContain('Horween Veg-Retan');
        expect(stub).not.toContain('C83600 Leaded Red Brass');
        expect(stub).not.toContain('OpenMovement Calibre OM10');
        expect(stub).not.toContain('Haas NGC (Owner Class Default)');

        const exportedNames: string[] = [];
        const runnable = stub!.replace(/export const ([A-Za-z0-9_]+)\s*=/g, (_m, name: string) => {
          exportedNames.push(name);
          return `const ${name} =`;
        });
        const fn = new Function(`${runnable}\nreturn { ${exportedNames.join(', ')} };`) as () => Record<
          string,
          unknown
        >;
        const exportsObj = fn();

        const hydrator = testReg[entry.sectionKey];
        expect(typeof hydrator).toBe('function');
        hydrator!(pack[entry.sectionKey as keyof ShopCatalogPack]);

        if (entry.sectionKey === 'camTools') {
          expect(exportsObj['DEFAULT_CNC_ENVELOPE_DATA']).toEqual(DEFAULT_CNC_ENVELOPE_DATA);
          expect(exportsObj['DEFAULT_MATERIAL_PRESETS_DATA']).toEqual(DEFAULT_MATERIAL_PRESETS_DATA);
          expect(exportsObj['STARTER_SHOP_TOOL_LIBRARY_DATA']).toEqual(
            STARTER_SHOP_TOOL_LIBRARY_DATA,
          );
        } else if (entry.sectionKey === 'sketchGlyphs') {
          expect(exportsObj['SKETCH_GLYPH_TABLE_DATA']).toEqual(SKETCH_GLYPH_TABLE_DATA);
        } else if (entry.sectionKey === 'shrinkPresets') {
          expect(exportsObj['RESIN_PRINTER_CHORD_PRESETS_DATA']).toEqual(
            RESIN_PRINTER_CHORD_PRESETS_DATA,
          );
          expect(exportsObj['CASTING_SHRINK_PRESETS_DATA']).toEqual(CASTING_SHRINK_PRESETS_DATA);
        } else if (entry.sectionKey === 'hideLibrary') {
          expect(exportsObj['OWNER_TANNERIES_DATA']).toEqual(OWNER_TANNERIES_DATA);
          expect(exportsObj['OWNER_HIDE_LIBRARY_DATA']).toEqual(OWNER_HIDE_LIBRARY_DATA);
          expect(exportsObj['RAW_LEATHER_SWATCHES_DATA']).toEqual(RAW_LEATHER_SWATCHES_DATA);
          expect(exportsObj['LEATHER_COLOR_SWATCHES_DATA']).toEqual(LEATHER_COLOR_SWATCHES_DATA);
          expect(exportsObj['RAW_BUCKLE_FINISHES_DATA']).toEqual(RAW_BUCKLE_FINISHES_DATA);
          expect(exportsObj['BUCKLE_HARDWARE_FINISHES_DATA']).toEqual(BUCKLE_HARDWARE_FINISHES_DATA);
        } else if (entry.sectionKey === 'leatherHardware') {
          expect(exportsObj['HARDWARE_PRESET_SPECS_DATA']).toEqual(HARDWARE_PRESET_SPECS_DATA);
        } else if (entry.sectionKey === 'horologyMovements') {
          expect(exportsObj['EXTERNAL_MOVEMENT_SPECIMENS_DATA']).toEqual(
            EXTERNAL_MOVEMENT_SPECIMENS_DATA,
          );
          expect(exportsObj['HG3_ENVELOPE_SPECS_DATA']).toEqual(HG3_ENVELOPE_SPECS_DATA);
        } else if (entry.sectionKey === 'iso286Tables') {
          expect(exportsObj['IT_TABLE_UM_DATA']).toEqual(IT_TABLE_UM_DATA);
          expect(exportsObj['SHAFT_DEV_MAIN_UM_DATA']).toEqual(SHAFT_DEV_MAIN_UM_DATA);
          expect(exportsObj['SHAFT_S_SUBSTEPS_UM_DATA']).toEqual(SHAFT_S_SUBSTEPS_UM_DATA);
        } else if (entry.sectionKey === 'microFasteners') {
          expect(exportsObj['WATCH_SCREW_ROWS_DATA']).toEqual(WATCH_SCREW_ROWS_DATA);
          expect(exportsObj['ISO_MINI_ROWS_DATA']).toEqual(ISO_MINI_ROWS_DATA);
          expect(exportsObj['WATCH_SCREW_ENVELOPES_DATA']).toEqual(WATCH_SCREW_ENVELOPES_DATA);
          expect(exportsObj['ISO_MINIATURE_SCREW_ENVELOPES_DATA']).toEqual(
            ISO_MINIATURE_SCREW_ENVELOPES_DATA,
          );
        } else if (entry.sectionKey === 'sheetMetalPresets') {
          expect(exportsObj['SHEET_METAL_MATERIAL_PRESETS_DATA']).toEqual(
            SHEET_METAL_MATERIAL_PRESETS_DATA,
          );
        } else if (entry.sectionKey === 'leatherCamLayers') {
          expect(exportsObj['LEATHER_CAM_LAYER_MAP_DATA']).toEqual(LEATHER_CAM_LAYER_MAP_DATA);
        } else if (entry.sectionKey === 'kerfLibrary') {
          expect(exportsObj['DEFAULT_KERF_PRESETS_DATA']).toEqual(DEFAULT_KERF_PRESETS_DATA);
        } else if (entry.sectionKey === 'setupSheetTemplates') {
          expect(exportsObj['PERFORATED_INVESTMENT_FLASKS_DATA']).toEqual(
            PERFORATED_INVESTMENT_FLASKS_DATA,
          );
          expect(exportsObj['SETUP_SHEET_TEMPLATE_DATA']).toEqual(SETUP_SHEET_TEMPLATE_DATA);
        }
      }
    } finally {
      if (prevReg === undefined) {
        delete (globalThis as Record<symbol, unknown>)[sym];
      } else {
        (globalThis as Record<symbol, unknown>)[sym] = prevReg;
      }
    }
  });

  it('fails loudly if any catalog ID, icon, option, or shaderChunk is missing or malformed (negative trap)', () => {
    const missingToolPack: ShopCatalogPack = {
      ...pack,
      camTools: {
        ...pack.camTools,
        starterShopToolLibrary: pack.camTools.starterShopToolLibrary.filter(
          (t) => t.id !== 'endmill-flat-6mm',
        ),
      },
    };
    expect(() => validateShopCatalogPackParity(missingToolPack)).toThrow(
      /Missing CAM starter tool id "endmill-flat-6mm"/,
    );

    const nanToolPack: ShopCatalogPack = {
      ...pack,
      camTools: {
        ...pack.camTools,
        starterShopToolLibrary: pack.camTools.starterShopToolLibrary.map((t, idx) =>
          idx === 0 ? { ...t, diameterMm: Number.NaN } : t,
        ),
      },
    };
    expect(() => validateShopCatalogPackParity(nanToolPack)).toThrow(/Non-finite numeric value/);

    const missingIconPack: ShopCatalogPack = {
      ...pack,
      uiIcons: Object.fromEntries(Object.entries(pack.uiIcons).filter(([k]) => k !== 'extrude')),
    };
    expect(() => validateShopCatalogPackParity(missingIconPack)).toThrow(
      /Missing or malformed uiIcons\.extrude/,
    );

    expect(() => hydrateUiIcons(null)).toThrow(/Invalid uiIcons/);
    expect(() => hydrateUiIcons({})).toThrow(/Empty uiIcons/);
    expect(() => hydrateUiIcons({ box: [] })).toThrow(/Malformed uiIcons\.box/);
    expect(() => hydrateUiSelectOptions(null)).toThrow(/Invalid uiSelectOptions/);
    expect(() => getUiSelectOptions('nonexistent-w13-key')).toThrow(
      /Missing required uiSelectOptions\.nonexistent-w13-key/,
    );
    expect(() =>
      externalizeThreeShaderChunks('const ShaderChunk = {\n\tunknown_missing_chunk: x,\n};'),
    ).toThrow(/Missing ShaderChunk "unknown_missing_chunk"/);
  });

  it('validates workerPresets, uiSelectOptions, uiIcons, shaderChunks, copyTable, and rewriteStaticCopyStrings safety invariants', () => {
    expect(pack.workerPresets.hg2XcafRows).toHaveLength(10);
    expect(pack.workerPresets.defaultAssemblyMates.gearbox).toHaveLength(6);
    expect(WAVE13_KNOWLEDGE_LEAF_STUBS).toHaveLength(2);
    for (const entry of WAVE13_KNOWLEDGE_LEAF_STUBS) {
      expect(resolveKnowledgeStubSource(`/repo${entry.suffix}`)).toBe(entry.code);
    }
    expect(pack.workerPresets.defaultAssemblyMates.voron).toHaveLength(3);

    expect(Object.keys(pack.uiSelectOptions).length).toBeGreaterThanOrEqual(85);
    expect(pack.uiSelectOptions['cam-tool-select']).toEqual(CAM_TOOL_OPTIONS);
    expect(pack.uiSelectOptions['cam-material-select']).toEqual(CAM_MATERIAL_OPTIONS);
    expect(pack.uiSelectOptions['cam-strategy-select']).toEqual(CAM_STRATEGY_OPTIONS);
    expect(pack.uiSelectOptions['cam-wcs-select']).toEqual(CAM_WCS_OPTIONS);
    expect(pack.uiSelectOptions['cam-dialect-select']).toEqual(CAM_DIALECT_OPTIONS);
    expect(pack.uiSelectOptions['ribbon-constraint-defs']).toHaveLength(10);
    for (const [k, items] of Object.entries(pack.uiSelectOptions)) {
      expect(items.length, `uiSelectOptions.${k} must be non-empty`).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.value.length).toBeGreaterThan(0);
        expect(item.label.length).toBeGreaterThan(0);
      }
    }

    expect(Object.keys(pack.uiIcons)).toHaveLength(REQUIRED_UI_ICONS.length);
    hydrateUiIcons(pack.uiIcons);

    expect(Object.keys(pack.shaderChunks)).toHaveLength(34);
    for (const [k, glsl] of Object.entries(pack.shaderChunks)) {
      expect(typeof glsl, `shaderChunks.${k}`).toBe('string');
      expect(glsl.length, `shaderChunks.${k}`).toBeGreaterThan(0);
    }

    expect(pack.copyTable.length).toBeGreaterThan(1000);
    expect(new Set(pack.copyTable).size).toBe(pack.copyTable.length);
    for (const s of pack.copyTable) {
      expect(typeof s).toBe('string');
      expect(s.length).toBeGreaterThanOrEqual(12);
    }
    expect(Array.isArray(pack.shortCopyTable)).toBe(true);
    const shortTbl = pack.shortCopyTable ?? [];
    expect(shortTbl.length).toBeGreaterThan(100);
    expect(new Set(shortTbl).size).toBe(shortTbl.length);
    for (const s of shortTbl) {
      expect(typeof s).toBe('string');
      expect(s.length).toBeGreaterThanOrEqual(6);
      expect(s.length).toBeLessThanOrEqual(11);
    }

    // rewriteStaticCopyStrings must keep module-top-level constants, case labels, and object keys untouched,
    // while decoding JS hex escapes (`\xB0`) and rewriting static template literal quasis safely.
    const map = new Map<string, number>([
      ['Top level string must stay inline', 0],
      ['Runtime body string gets replaced', 1],
      ['Draft angle within (-45°, +45°)', 2],
      ['Value must be > 0, got ', 3],
      [' in canonical mm.', 4],
    ]);
    const sample = `
const TOP = 'Top level string must stay inline';
function run(x) {
  switch (x) {
    case 'Runtime body string gets replaced':
      return 'Runtime body string gets replaced';
    default:
      return \`Value must be > 0, got \${x} in canonical mm.\` + "Draft angle within (-45\\xB0, +45\\xB0)";
  }
}`;
    const rewritten = rewriteStaticCopyStrings(sample, 'app', map);
    expect(rewritten.count).toBe(4);
    expect(rewritten.code).toContain("const TOP = 'Top level string must stay inline';");
    expect(rewritten.code).toContain("case 'Runtime body string gets replaced':");
    expect(rewritten.code).toContain('return __sjT(1);');
    expect(rewritten.code).toContain('`${__sjT(3)}${x}${__sjT(4)}` + __sjT(2)');

    // W14-S1: uiDraftPresets matches Node m34c-drafts.ts 1:1 & externalizeUiDraftPresets stubs cleanly
    expect(pack.uiDraftPresets).toBeDefined();
    expect(pack.uiDraftPresets?.moldCompQuickPresets).toEqual(UI_MOLD_COMP_QUICK_PRESETS);
    expect(pack.uiDraftPresets?.isoMetricThreadPresets).toEqual(UI_ISO_METRIC_THREAD_PRESETS);
    expect(pack.uiDraftPresets?.castingDraftPresets).toEqual(UI_CASTING_DRAFT_PRESETS);
    expect(pack.uiSelectOptions['asm-explode-strategy']?.map((o) => o.value)).toEqual([
      'auto',
      'axial-z',
      'radial',
    ]);
    const stubbedDrafts = externalizeUiDraftPresets(
      'export const UI_MOLD_COMP_QUICK_PRESETS = [{ id: "C83600" }];\nexport const UI_ISO_METRIC_THREAD_PRESETS = [{ designation: "M3" }];\nexport const UI_CASTING_DRAFT_PRESETS = [{ id: "watch" }];',
    );
    expect(stubbedDrafts).not.toContain('C83600');
    expect(stubbedDrafts).toContain('.uiDraftPresets=');
  });

  it('enforces W15-R1 1:1 Node vs Vite-stub hydration parity across all 10 externalized tables, UI_SCALE_QUICK_PRESETS, uiSelectOptions, tinyCopyTable, and chunkCopyBlocks', () => {
    // 1. Explicitly confirm function-bearing / import-time-indexed tables are NEVER externalized
    const externalizedNames = new Set(W15_STATIC_TABLE_SPECS.map((s) => s.varName));
    expect(externalizedNames.has('LACING_PATTERN_PHYSICS')).toBe(false);
    expect(externalizedNames.has('NIHS_20_02_CLASSICAL_REFERENCE')).toBe(false);
    expect(externalizedNames.has('PRECISION_PROFILES')).toBe(false);

    // 2. Assert 1:1 JSON parity for all 10 mandated tables + UI_RESIN_CHORD_PRESETS
    const canonicalCaseFinishPalette = loadCanonicalCaseFinishPalette();
    const tableExpectations: readonly (readonly [string, unknown, unknown])[] = [
      ['isoFastenerEnvelopes', pack.isoFastenerEnvelopes, ISO_FASTENER_ENVELOPES],
      ['isoDeepGrooveBearings', pack.isoDeepGrooveBearings, ISO_DEEP_GROOVE_BEARINGS],
      ['machineSpiPresets', pack.machineSpiPresets, MACHINE_SPI_PRESETS],
      ['squishElasticityPresets', pack.squishElasticityPresets, SQUISH_ELASTICITY_PRESETS],
      ['dxfLayerSpecs', pack.dxfLayerSpecs, DXF_LAYER_SPECS],
      ['isoMetricThreads', pack.isoMetricThreads, ISO_METRIC_THREADS],
      ['caseFinishPalette', pack.caseFinishPalette, canonicalCaseFinishPalette],
      ['camDialectOptions', pack.camDialectOptions, CAM_DIALECT_OPTIONS],
      ['defaultHpglToolSlots', pack.defaultHpglToolSlots, DEFAULT_HPGL_TOOL_SLOTS],
      ['uiShopReadiness', pack.uiShopReadiness, UI_CASTING_SHRINK_PRESETS],
      ['uiResinChordPresets', pack.uiResinChordPresets, UI_RESIN_CHORD_PRESETS],
    ];
    for (const [sectionKey, actual, expected] of tableExpectations) {
      expect(actual, `shop-catalogs-v1.json::${sectionKey} must match Node export 1:1`).toEqual(
        expected,
      );
    }

    // 3. Execute every W15_STATIC_TABLE_SPECS Vite-stub hydrator in isolation and prove 1:1 parity
    //    (including explicit UI_SCALE_QUICK_PRESETS derivation with zero undefined entries!)
    const sym = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
    const prevReg = (globalThis as Record<symbol, unknown>)[sym];
    try {
      const freshReg: Record<string, (data: unknown) => void> = {};
      (globalThis as Record<symbol, unknown>)[sym] = freshReg;

      const stubSample = (spec: (typeof W15_STATIC_TABLE_SPECS)[number]): string => {
        const extras = (spec.extraEmptyArrays ?? [])
          .map((e) => `export const ${e} = ['placeholder'];`)
          .join('\n');
        const init =
          spec.kind === 'object'
            ? '{ a: 1 }'
            : spec.kind === 'array'
              ? '[1]'
              : spec.kind === 'set'
                ? 'new Set(["placeholder"])'
                : '"placeholder"';
        const raw = `export const ${spec.varName} = ${init};\n${extras}\n`;
        return externalizeStaticTableForId(raw, `/repo${spec.suffix}`);
      };

      const expectedBySection: Readonly<Record<string, unknown>> = {
        isoFastenerEnvelopes: ISO_FASTENER_ENVELOPES,
        isoDeepGrooveBearings: ISO_DEEP_GROOVE_BEARINGS,
        machineSpiPresets: MACHINE_SPI_PRESETS,
        squishElasticityPresets: SQUISH_ELASTICITY_PRESETS,
        dxfLayerSpecs: DXF_LAYER_SPECS,
        isoMetricThreads: ISO_METRIC_THREADS,
        caseFinishPalette: canonicalCaseFinishPalette,
        camDialectOptions: CAM_DIALECT_OPTIONS,
        defaultHpglToolSlots: DEFAULT_HPGL_TOOL_SLOTS,
        uiShopReadiness: UI_CASTING_SHRINK_PRESETS,
        uiResinChordPresets: UI_RESIN_CHORD_PRESETS,
        uiRibbonButtons: pack.uiRibbonButtons,
        // W18-R4 extended static tables (12 exported + 13 canonical TS-AST verified)
        default5AxisKinematics: DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS,
        drawingSheetPortraitMm: DRAWING_SHEET_PORTRAIT_MM,
        iso5455Scales: ISO_5455_SCALES,
        defaultClickerPresses: DEFAULT_CLICKER_PRESSES,
        defaultWcsG54: DEFAULT_WCS_G54,
        lightburnPalette: LIGHTBURN_PALETTE,
        trotecEpilogPalette: TROTEC_EPILOG_PALETTE,
        iso286MainSteps: ISO_286_MAIN_STEPS,
        castingDraftPresetsRad: CASTING_DRAFT_PRESETS_RAD,
        usThreadTable: loadCanonicalConstFromTs('/packages/leather/src/stitching/catalog.ts', 'US_THREAD_TABLE'),
        frenchCableTable: loadCanonicalConstFromTs('/packages/leather/src/stitching/catalog.ts', 'FRENCH_CABLE_TABLE'),
        japaneseBanteTable: loadCanonicalConstFromTs('/packages/leather/src/stitching/catalog.ts', 'JAPANESE_BANTE_TABLE'),
        allLeatherDfmRules: ALL_LEATHER_DFM_RULES,
        occtHlrCategories: loadCanonicalConstFromTs('/packages/kernel/src/adapter/occt-wasm-kernel.ts', 'HLR_CATEGORIES'),
        defaultLeatherDfmParams: DEFAULT_LEATHER_DFM_PARAMS,
        viewCubeFaces: loadCanonicalConstFromTs('/packages/app/src/ui/view-cube.ts', 'CUBE_FACES'),
        viewCubeQuickViews: loadCanonicalConstFromTs('/packages/app/src/ui/view-cube.ts', 'QUICK_VIEWS'),
        uiRibbonTabs: loadCanonicalConstFromTs('/packages/app/src/ui/ribbon.ts', 'RIBBON_TAB_SPECS'),
        pmKindLabels: loadCanonicalConstFromTs('/packages/app/src/ui/property-manager.ts', 'KIND_LABELS'),
        originPlaneSpecs: loadCanonicalConstFromTs('/packages/app/src/ui/feature-tree.ts', 'ORIGIN_PLANES'),
        uiRibbonTabIds: RIBBON_TABS,
        sketchConstraintGlyphs: loadCanonicalConstFromTs('/packages/app/src/sketch/sketch-overlay.ts', 'CONSTRAINT_GLYPH_MAP'),
        sketchDofStrokeColors: loadCanonicalConstFromTs('/packages/app/src/sketch/sketch-overlay.ts', 'DOF_STROKE_COLOR'),
        sketchConstraintStateColors: loadCanonicalConstFromTs('/packages/app/src/sketch/sketch-overlay.ts', 'CONSTRAINT_STATE_COLOR'),
        viewportSketchFrustums: loadCanonicalConstFromTs('/packages/app/src/viewport/viewport.ts', 'SKETCH_FRUSTUM_BY_PROFILE'),
        turningToolPresets: TURNING_TOOL_PRESETS,
        turningDialectDescriptors: TURNING_DIALECT_DESCRIPTORS,
        gdtCharacteristicIds: GDT_CHARACTERISTIC_IDS,
        turningMachinePresets: TURNING_MACHINE_PRESETS,
        millturnMachinePresets: MILLTURN_MACHINE_PRESETS,
        liveToolPresets: LIVE_TOOL_PRESETS,
        gdtToXcafToleranceKind: GDT_TO_XCAF_TOLERANCE_KIND,
        xcafToGdtCharacteristic: XCAF_TO_GDT_CHARACTERISTIC,
        stepAp242ToleranceEntityKeywords: STEP_AP242_TOLERANCE_ENTITY_KEYWORDS,
        millturnDialectDescriptors: MILLTURN_DIALECT_DESCRIPTORS,
        bpDialectCodes: loadCanonicalConstFromTs('/packages/cam/src/turning/millturn-backplot.ts', 'BP_DIALECT_CODES'),
        pmi3dCharacteristicGlyphs: PMI_3D_CHARACTERISTIC_GLYPHS,
        defaultLeatherLayerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
        // W24-R3 Wave 24 Stage 0A verified zero-init-deref bundled tables (50 -> 58)
        axisPresetVecs: loadCanonicalConstFromTs('/packages/app/src/ui/m34c-drafts.ts', 'AXIS_PRESET_VECS'),
        specialtyDefaults: loadCanonicalConstFromTs('/packages/app/src/ui/studio-drawer.ts', 'SPECIALTY_DEFAULTS'),
        emptyBrepEvolution: loadCanonicalConstFromTs('/packages/kernel/src/document/document-session.ts', 'EMPTY_BREP_EVOLUTION'),
        autosaveLabels: loadCanonicalConstFromTs('/packages/app/src/ui/ribbon.ts', 'AUTOSAVE_LABELS'),
        bpQuadrantShift: loadCanonicalConstFromTs('/packages/cam/src/turning/turning-backplot.ts', 'BP_QUADRANT_SHIFT'),
        quadrantTipShift: loadCanonicalConstFromTs('/packages/cam/src/turning/turning-2axis.ts', 'QUADRANT_TIP_SHIFT'),
        layerCutPriority: LAYER_CUT_PRIORITY,
        categoryPrecedence: loadCanonicalConstFromTs('/packages/interchange/src/2d/hlr-projection.ts', 'CATEGORY_PRECEDENCE'),
        // W25-R1 Wave 25 Stage 0A verified zero-init-deref bundled tables (58 -> 67)
        workholdingMachineEnvelopes: WORKHOLDING_MACHINE_ENVELOPES,
        kurtD688ViseDefaultsMm: KURT_D688_VISE_DEFAULTS_MM,
        workholdingWcsOrder: loadCanonicalConstFromTs('/packages/cam/src/workholding/multi-setup-workholding.ts', 'WCS_ORDER'),
        probingWcsToIndex: loadCanonicalConstFromTs('/packages/cam/src/workholding/probing-and-pickup.ts', 'WCS_TO_INDEX'),
        sketchPointerTools: loadCanonicalConstFromTs('/packages/app/src/ui/sketch-advanced-popover.ts', 'POINTER_TOOLS'),
        metallicLaceClasses: Array.from(
          loadCanonicalConstFromTs('/packages/leather/src/stitching/catalog.ts', 'METALLIC_LACE_CLASSES') as Set<string>,
        ),
        slitOrDiamondStyles: Array.from(
          loadCanonicalConstFromTs('/packages/leather/src/stitching/stitch-lace-dfm.ts', 'SLIT_OR_DIAMOND_STYLES') as Set<string>,
        ),
        threemfContentTypesXml: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
          '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
          `  <Default Extension="model" ContentType="${THREEMF_MODEL_CONTENT_TYPE}"/>`,
          '</Types>',
          '',
        ].join('\n'),
        threemfRelsXml: loadCanonicalConstFromTs('/packages/interchange/src/3d/threemf-exporter.ts', 'RELS_XML'),
        // W26-R1 Wave 26 Stage 0A verified zero-init-deref Wave 25 horology static tables (67 -> 72)
        caliberChronometryPresets: CALIBER_CHRONOMETRY_PRESETS,
        mainspringAlloyCatalog: MAINSPRING_ALLOY_CATALOG,
        iso3159Thresholds: ISO_3159_THRESHOLDS,
        hairspringAlloyCatalog: HAIRSPRING_ALLOY_CATALOG,
        chronoPresetUiDefaults: loadCanonicalConstFromTs('/packages/app/src/ui/horology-panel.ts', 'CHRONO_PRESET_UI_DEFAULTS'),
        // W27-R1 Wave 27 Stage 0A verified zero-init-deref static tables (72 -> 77)
        leatherFastenerCatalog: LEATHER_FASTENER_CATALOG,
        hideCutRegionCatalog: HIDE_CUT_REGION_CATALOG,
        standardChicagoPostLengthsMm: STANDARD_CHICAGO_POST_LENGTHS_MM,
        standardRivetPostLengthsMm: STANDARD_RIVET_POST_LENGTHS_MM,
        sjcadDocumentFilter: loadCanonicalConstFromTs('/packages/app/src/persistence/file-io.ts', 'SJCAD_DOCUMENT_FILTER'),
        // W28-R1a Wave 28 Stage 0A verified zero-init-deref Wave 27 assembly static tables (77 -> 83)
        boltPropertyClassCatalog: BOLT_PROPERTY_CLASS_CATALOG,
        boltLubricationCatalog: BOLT_LUBRICATION_CATALOG,
        clampedMemberMaterialCatalog: CLAMPED_MEMBER_MATERIAL_CATALOG,
        parallelKeyCatalog: PARALLEL_KEY_CATALOG,
        shaftMaterialCatalog: SHAFT_MATERIAL_CATALOG,
        planarMechanismPresets: PLANAR_MECHANISM_PRESETS,
        // W29-R1a Wave 29 Stage 0A verified zero-init-deref Wave 28 horology static tables & UI defaults (83 -> 89)
        elastomerCompoundCatalog: ELASTOMER_COMPOUND_CATALOG,
        watchCaseAlloyCatalog: WATCH_CASE_ALLOY_CATALOG,
        caseSealingDisclaimer: CASE_SEALING_NON_CERTIFICATION_DISCLAIMER,
        rotorAlloyCatalog: ROTOR_ALLOY_CATALOG,
        rotorBearingCatalog: ROTOR_BEARING_CATALOG,
        caseRotorPresetUiDefaults: loadCanonicalConstFromTs(
          '/packages/app/src/ui/horology-panel.ts',
          'CASE_ROTOR_PRESET_UI_DEFAULTS',
        ),
        // W30-R1a Wave 30 Stage 0A verified zero-init-deref domain tables/strings (89 -> 92)
        parameterUnitDefinitions: PARAMETER_UNIT_DEFINITIONS,
        iso3159Disclaimer: ISO_3159_NON_ACCREDITATION_DISCLAIMER,
        or08DefaultOwnerNote: OR08_DEFAULT_OWNER_NOTE,
        // W31-R1a Wave 31 Stage 0A verified zero-init-deref Wave 30 CAM tables/strings (92 -> 96)
        highspeedMachineDynamicsPresets: HIGHSPEED_MACHINE_DYNAMICS_PRESETS,
        highspeedMaterialKienzlePresets: HIGHSPEED_MATERIAL_KIENZLE_PRESETS,
        endmillSubstrateProperties: ENDMILL_SUBSTRATE_PROPERTIES,
        highspeedFrfDisclaimer: HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER,
        // W32-R1a Wave 32 Stage 0A verified zero-init-deref Wave 31 spring catalogs (96 -> 98)
        springWireMaterialCatalog: SPRING_WIRE_MATERIAL_CATALOG,
        bellevilleMaterialCatalog: BELLEVILLE_MATERIAL_CATALOG,
        // W33-R1a Wave 33 Stage 0A verified zero-init-deref Wave 32 zipper gauge catalog (98 -> 99)
        zipperGaugeReferenceCatalog: ZIPPER_GAUGE_REFERENCE_CATALOG,
        // W34-R1a Wave 34 Stage 0A verified zero-init-deref Wave 33 horology complications tables (99 -> 103)
        chronographFrictionCatalog: CHRONOGRAPH_FRICTION_CATALOG,
        calendarSpringAlloyCatalog: CALENDAR_SPRING_ALLOY_CATALOG,
        complicationsWorkbenchPresets: COMPLICATIONS_WORKBENCH_PRESETS,
        complicationsPresetUiDefaults: loadCanonicalConstFromTs(
          '/packages/app/src/ui/horology-panel.ts',
          'COMPLICATIONS_PRESET_UI_DEFAULTS',
        ),
        // W35-R1a Wave 35 Stage 0A verified zero-init-deref Wave 34 CAM holemaking tables (103 -> 107)
        threadMillStandardCatalog: THREAD_MILL_STANDARD_CATALOG,
        holemakingToolMaterialCatalog: HOLEMAKING_TOOL_MATERIAL_CATALOG,
        holemakingMaterialFactorsCatalog: HOLEMAKING_MATERIAL_FACTORS_CATALOG,
        machineSpindleDecelRevPerS2: MACHINE_SPINDLE_DECEL_REV_PER_S2,
      };

      const packRecord = pack as unknown as Record<string, unknown>;
      for (const spec of W15_STATIC_TABLE_SPECS) {
        const stubbed = stubSample(spec);
        expect(stubbed).not.toContain('placeholder');
        expect(stubbed).toContain(`.${spec.sectionKey}=`);

        const exportsObj: Record<string, unknown> = {};
        const cjs = stubbed
          .replace(
            /export const ([A-Za-z0-9_]+)\s*=\s*([^;]+);/g,
            'const $1 = $2; exports.$1 = $1;',
          )
          .replace(
            /export let ([A-Za-z0-9_]+)\s*=\s*([^;]+);/g,
            'let $1 = $2; Object.defineProperty(exports, "$1", { get: () => $1 });',
          );
        const runner = new Function('exports', cjs) as (exp: Record<string, unknown>) => void;
        runner(exportsObj);

        const hydrate = freshReg[spec.sectionKey];
        expect(typeof hydrate, `Missing hydrator for ${spec.sectionKey}`).toBe('function');
        hydrate!(packRecord[spec.sectionKey]);

        const actualVal =
          spec.kind === 'set' ? Array.from(exportsObj[spec.varName] as Set<unknown>) : exportsObj[spec.varName];
        expect(actualVal, `Hydrated ${spec.varName} parity`).toEqual(
          expectedBySection[spec.sectionKey],
        );
        if (spec.sectionKey === 'uiShopReadiness') {
          const quick = exportsObj['UI_SCALE_QUICK_PRESETS'] as readonly unknown[];
          expect(Array.isArray(quick)).toBe(true);
          expect(quick).toHaveLength(UI_SCALE_QUICK_PRESETS.length);
          expect(quick.every((item) => item !== undefined)).toBe(true);
          expect(quick).toEqual(UI_SCALE_QUICK_PRESETS);
        }
        if (spec.sectionKey === 'stepAp242ToleranceEntityKeywords') {
          const allKw = exportsObj['ALL_TOLERANCE_KEYWORDS'] as readonly unknown[];
          expect(Array.isArray(allKw)).toBe(true);
          expect(allKw).toHaveLength(7);
          expect(allKw).toEqual(Object.values(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS));
        }
      }
    } finally {
      if (prevReg === undefined) {
        delete (globalThis as Record<symbol, unknown>)[sym];
      } else {
        (globalThis as Record<symbol, unknown>)[sym] = prevReg;
      }
    }

    // 4. Verify W15-R1 new uiSelectOptions, uiRibbonButtons, tinyCopyTable, and chunkCopyBlocks bounds
    for (const key of [
      'sketch-polygon-mode',
      'sketch-text-mode',
      'ribbon-precision-profile',
      'ribbon-display-unit',
      'ribbon-export-schema',
      'ribbon-export-scope',
      'pmc-opts-sketch3d-kind',
      'mach-d02-gdt-char',
      'mach-d02-gdt-modifier',
      'mach-d02-sheet-mode',
      'mach-d02-preview-sheet',
    ]) {
      expect(pack.uiSelectOptions[key]?.length, `Missing uiSelectOptions.${key}`).toBeGreaterThan(0);
    }
    expect(pack.uiSelectOptions['pmc-opts-19']?.some((o) => o.value === 'sketch3d')).toBe(true);
    expect(pack.uiSelectOptions['pmc-opts-sketch3d-kind']?.map((o) => o.value)).toEqual([
      'spline3d',
      'polyline3d',
      'arc3d',
      'line3d',
      'helix3d',
      'curveOnSurface3d',
    ]);
    expect(pack.uiRibbonButtons?.length).toBeGreaterThanOrEqual(46);

    const tinyTbl = pack.tinyCopyTable ?? [];
    expect(tinyTbl.length).toBeGreaterThan(50);
    expect(new Set(tinyTbl).size).toBe(tinyTbl.length);
    for (const s of tinyTbl) {
      expect(s.length).toBeGreaterThanOrEqual(4);
      expect(s.length).toBeLessThanOrEqual(5);
    }

    const totalStringCount = pack.copyTable.length + (pack.shortCopyTable?.length ?? 0) + tinyTbl.length;
    expect('chunkCopyBlocks' in (pack as unknown as Record<string, unknown>)).toBe(false);
    for (const [label, blockPack] of [
      ['chunkCopyBlocksWorker', pack.chunkCopyBlocksWorker],
      ['chunkCopyBlocksMain', pack.chunkCopyBlocksMain],
    ] as const) {
      expect(blockPack, `Missing ${label}`).toBeDefined();
      const objCount = blockPack!.o?.length ?? 0;
      const subRows = blockPack!.s ?? [];
      const totalNegCount = objCount + subRows.length;
      const usedNeg = new Set<number>();
      const checkIdx = (idx: number, maxNeg: number): void => {
        if (idx >= 0) {
          expect(idx, `${label} string index out of bounds`).toBeLessThan(totalStringCount);
        } else {
          const pos = -idx - 1;
          expect(pos, `${label} obj/sub index out of bounds`).toBeLessThan(maxNeg);
          usedNeg.add(pos);
        }
      };
      for (let j = 0; j < subRows.length; j++) {
        for (const idx of subRows[j]!) {
          // Strict topological ordering: sub-array row j may only reference d.o or earlier d.s[0..j-1]
          checkIdx(idx, objCount + j);
        }
      }
      for (const row of blockPack!.b) {
        expect(row.length).toBeGreaterThan(0);
        for (const idx of row) checkIdx(idx, totalNegCount);
      }
      for (const idx of blockPack!.k) checkIdx(idx, totalNegCount);
      // W27-R4: zero dead unreferenced d.o or d.s entries
      expect(usedNeg.size, `${label} has dead unreferenced d.o/d.s entries`).toBe(totalNegCount);
      for (const idx of blockPack!.p ?? []) {
        expect(idx, `${label} prop index must be non-negative`).toBeGreaterThanOrEqual(0);
        expect(idx, `${label} prop index out of bounds`).toBeLessThan(totalStringCount);
      }
    }

    // 5. Negative-control trap: assert any missing key or divergent entry fails loudly
    const assertW15Parity = (
      section: Record<string, unknown>,
      expected: Record<string, unknown>,
      name: string,
    ): void => {
      for (const k of Object.keys(expected)) {
        if (!(k in section)) throw new Error(`Missing W15 key "${k}" in ${name}`);
        if (JSON.stringify(section[k]) !== JSON.stringify(expected[k])) {
          throw new Error(`Divergent W15 entry "${k}" in ${name}`);
        }
      }
    };
    const brokenThreads = { ...pack.isoMetricThreads };
    delete (brokenThreads as Record<string, unknown>)['M3'];
    expect(() =>
      assertW15Parity(
        brokenThreads as unknown as Record<string, unknown>,
        ISO_METRIC_THREADS as unknown as Record<string, unknown>,
        'isoMetricThreads',
      ),
    ).toThrow(/Missing W15 key "M3"/);
    const mutatedFinish = {
      ...pack.caseFinishPalette,
      'brushed-steel': { ...pack.caseFinishPalette!['brushed-steel']!, roughness: 0.99 },
    };
    expect(() =>
      assertW15Parity(
        mutatedFinish as unknown as Record<string, unknown>,
        canonicalCaseFinishPalette as unknown as Record<string, unknown>,
        'caseFinishPalette',
      ),
    ).toThrow(/Divergent W15 entry "brushed-steel"/);
  }, 30_000);

  it('collectUnifiedChunkCopyBlocks uses two-pass table finalization so worker short/tiny indices never shift when main appends copyTable', () => {
    const workerCode = 'export function wFn(x){return[x?"alpha1":"beta22","gamma3","delta4"];}';
    const mainCode = 'export function mFn(x){return[x?"a very long main-only banner string":"another long main-only copy label"];}';
    const res = collectUnifiedChunkCopyBlocks(
      [
        { fileName: 'cad.worker-test.js', code: workerCode, role: 'worker' },
        { fileName: 'index-test.js', code: mainCode, role: 'main' },
      ],
      { copyTable: ['existing long copy string'], shortCopyTable: [], tinyCopyTable: [] },
    );

    expect(res.copyTable.length).toBeGreaterThanOrEqual(3);
    expect(res.byRole.worker).toBeDefined();
    expect(res.byRole.main).toBeDefined();

    // Optimize worker chunk using finalized unified tables: worker block MUST match (no index shift!)
    const optimizedWorker = optimizeChunkWithCopyBlocks('cad.worker-test.js', workerCode, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
      chunkCopyBlocksMain: res.byRole.main,
    });
    expect(optimizedWorker).toContain('_B[0]');
    expect(optimizedWorker).not.toContain('"alpha1"');
    expect(optimizedWorker).not.toContain('"beta22"');

    // Verify all decoded worker block entries match original literals (strings or d.o/d.s tuples)
    const allStrings = [...res.copyTable, ...res.shortCopyTable, ...res.tinyCopyTable];
    const objs: unknown[] = [...(res.byRole.worker!.o ?? [])];
    for (const sub of res.byRole.worker!.s ?? []) {
      objs.push(sub.map((i) => (i < 0 ? objs[-i - 1] : allStrings[i])));
    }
    const decodedWorkerTokens = res.byRole.worker!.b[0]!.flatMap((idx) =>
      idx < 0 ? (objs[-idx - 1] as string[]) : [allStrings[idx]],
    );
    expect(new Set(decodedWorkerTokens)).toEqual(new Set(['alpha1', 'beta22', 'gamma3', 'delta4']));
  });

  it('optimizeChunkWithCopyBlocks preserves exact runtime output for packed templates, obj-spread, arr-spread, and arg-spread', () => {
    const src = [
      'function run(name, val, dyn) {',
      '  const msg = `Feature "${name}" depth=${val} mm (inner=${`[${val}]`})`;',
      '  const obj = { ok: true, kind: "extrude", unit: "mm", value: val, profile: "horology", mode: "solid" };',
      '  const arr = ["alpha", "beta", "gamma", dyn];',
      '  const pair = [msg, obj, arr, Math.max(10, 20, 30, val)];',
      '  return pair;',
      '}',
    ].join('\n');
    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-rt.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('cad.worker-rt.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
    });
    expect(opt).toContain('_f(');
    expect(opt).toContain('...');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runOpt = new Function(`${opt}\nreturn run;`)() as (
        n: string,
        v: number,
        d: string,
      ) => [string, Record<string, unknown>, unknown[], number];
      const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
      reg['chunkCopyBlocksWorker']!(res.byRole.worker);
      const out = runOpt('Plate', 12.5, 'tail');
      expect(out[0]).toBe('Feature "Plate" depth=12.5 mm (inner=[12.5])');
      expect(out[1]).toEqual({
        ok: true,
        kind: 'extrude',
        unit: 'mm',
        value: 12.5,
        profile: 'horology',
        mode: 'solid',
      });
      expect(Object.keys(out[1])).toEqual(['ok', 'kind', 'unit', 'value', 'profile', 'mode']);
      expect(out[2]).toEqual(['alpha', 'beta', 'gamma', 'tail']);
      expect(out[3]).toBe(30);
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W18-R4 externalizes all extended static tables with 1:1 Node vs shop-catalogs-v1.json parity', () => {
    const rawPack = JSON.parse(readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8')) as Record<string, unknown>;
    const transformedByPath = new Map<string, string>();
    for (const spec of W15_STATIC_TABLE_SPECS) {
      expect(rawPack[spec.sectionKey], `Missing W18-R4 section ${spec.sectionKey}`).toBeDefined();
      const absPath = path.resolve(REPO_ROOT, spec.suffix.slice(1));
      let transformed = transformedByPath.get(absPath);
      if (transformed === undefined) {
        const jsCode = transpileTsToEsNext(readFileSync(absPath, 'utf8'));
        transformed = externalizeStaticTableForId(jsCode, absPath);
        transformedByPath.set(absPath, transformed);
      }
      expect(transformed, `Expected ${spec.varName} to externalize in ${spec.suffix}`).toContain(
        `.${spec.sectionKey}=(d)=>{`,
      );
    }
    expect(rawPack['default5AxisKinematics']).toEqual(DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS);
    expect(rawPack['drawingSheetPortraitMm']).toEqual(DRAWING_SHEET_PORTRAIT_MM);
    expect(rawPack['iso5455Scales']).toEqual(ISO_5455_SCALES);
    expect(rawPack['defaultClickerPresses']).toEqual(DEFAULT_CLICKER_PRESSES);
    expect(rawPack['defaultWcsG54']).toEqual(DEFAULT_WCS_G54);
    expect(rawPack['lightburnPalette']).toEqual(LIGHTBURN_PALETTE);
    expect(rawPack['trotecEpilogPalette']).toEqual(TROTEC_EPILOG_PALETTE);
    expect(rawPack['iso286MainSteps']).toEqual(ISO_286_MAIN_STEPS);
    expect(rawPack['castingDraftPresetsRad']).toEqual(CASTING_DRAFT_PRESETS_RAD);
    expect(rawPack['allLeatherDfmRules']).toEqual(ALL_LEATHER_DFM_RULES);
    expect(rawPack['defaultLeatherDfmParams']).toEqual(DEFAULT_LEATHER_DFM_PARAMS);
    expect(rawPack['uiRibbonTabIds']).toEqual(RIBBON_TABS);
    expect(rawPack['turningMachinePresets']).toEqual(TURNING_MACHINE_PRESETS);
    expect(rawPack['millturnMachinePresets']).toEqual(MILLTURN_MACHINE_PRESETS);
    expect(rawPack['liveToolPresets']).toEqual(LIVE_TOOL_PRESETS);
    expect(rawPack['gdtToXcafToleranceKind']).toEqual(GDT_TO_XCAF_TOLERANCE_KIND);
    expect(rawPack['xcafToGdtCharacteristic']).toEqual(XCAF_TO_GDT_CHARACTERISTIC);
    expect(rawPack['stepAp242ToleranceEntityKeywords']).toEqual(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS);
    expect(rawPack['millturnDialectDescriptors']).toEqual(MILLTURN_DIALECT_DESCRIPTORS);
    expect(rawPack['pmi3dCharacteristicGlyphs']).toEqual(PMI_3D_CHARACTERISTIC_GLYPHS);
    expect(rawPack['defaultLeatherLayerMapping']).toEqual(DEFAULT_LEATHER_LAYER_MAPPING);
    // W24-R3 Wave 24 Stage 0A 1:1 parity assertions (50 -> 58)
    expect(rawPack['axisPresetVecs']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/m34c-drafts.ts', 'AXIS_PRESET_VECS'),
    );
    expect(rawPack['specialtyDefaults']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/studio-drawer.ts', 'SPECIALTY_DEFAULTS'),
    );
    expect(rawPack['emptyBrepEvolution']).toEqual(
      loadCanonicalConstFromTs('/packages/kernel/src/document/document-session.ts', 'EMPTY_BREP_EVOLUTION'),
    );
    expect(rawPack['autosaveLabels']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/ribbon.ts', 'AUTOSAVE_LABELS'),
    );
    expect(rawPack['bpQuadrantShift']).toEqual(
      loadCanonicalConstFromTs('/packages/cam/src/turning/turning-backplot.ts', 'BP_QUADRANT_SHIFT'),
    );
    expect(rawPack['quadrantTipShift']).toEqual(
      loadCanonicalConstFromTs('/packages/cam/src/turning/turning-2axis.ts', 'QUADRANT_TIP_SHIFT'),
    );
    expect(rawPack['layerCutPriority']).toEqual(LAYER_CUT_PRIORITY);
    expect(rawPack['categoryPrecedence']).toEqual(
      loadCanonicalConstFromTs('/packages/interchange/src/2d/hlr-projection.ts', 'CATEGORY_PRECEDENCE'),
    );
    // W25-R1 Wave 25 Stage 0A 1:1 parity assertions (58 -> 67)
    expect(rawPack['workholdingMachineEnvelopes']).toEqual(WORKHOLDING_MACHINE_ENVELOPES);
    expect(rawPack['kurtD688ViseDefaultsMm']).toEqual(KURT_D688_VISE_DEFAULTS_MM);
    expect(rawPack['workholdingWcsOrder']).toEqual(
      loadCanonicalConstFromTs('/packages/cam/src/workholding/multi-setup-workholding.ts', 'WCS_ORDER'),
    );
    expect(rawPack['probingWcsToIndex']).toEqual(
      loadCanonicalConstFromTs('/packages/cam/src/workholding/probing-and-pickup.ts', 'WCS_TO_INDEX'),
    );
    expect(rawPack['sketchPointerTools']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/sketch-advanced-popover.ts', 'POINTER_TOOLS'),
    );
    expect(rawPack['metallicLaceClasses']).toEqual(
      Array.from(
        loadCanonicalConstFromTs('/packages/leather/src/stitching/catalog.ts', 'METALLIC_LACE_CLASSES') as Set<string>,
      ),
    );
    expect(rawPack['slitOrDiamondStyles']).toEqual(
      Array.from(
        loadCanonicalConstFromTs('/packages/leather/src/stitching/stitch-lace-dfm.ts', 'SLIT_OR_DIAMOND_STYLES') as Set<string>,
      ),
    );
    expect(rawPack['threemfContentTypesXml']).toEqual(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
        '  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
        `  <Default Extension="model" ContentType="${THREEMF_MODEL_CONTENT_TYPE}"/>`,
        '</Types>',
        '',
      ].join('\n'),
    );
    expect(rawPack['threemfRelsXml']).toEqual(
      loadCanonicalConstFromTs('/packages/interchange/src/3d/threemf-exporter.ts', 'RELS_XML'),
    );
    // W26-R1 Wave 26 Stage 0A 1:1 parity assertions (67 -> 72)
    expect(rawPack['caliberChronometryPresets']).toEqual(CALIBER_CHRONOMETRY_PRESETS);
    expect(rawPack['mainspringAlloyCatalog']).toEqual(MAINSPRING_ALLOY_CATALOG);
    expect(rawPack['iso3159Thresholds']).toEqual(ISO_3159_THRESHOLDS);
    expect(rawPack['hairspringAlloyCatalog']).toEqual(HAIRSPRING_ALLOY_CATALOG);
    expect(rawPack['chronoPresetUiDefaults']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/horology-panel.ts', 'CHRONO_PRESET_UI_DEFAULTS'),
    );
    // W27-R1 Wave 27 Stage 0A 1:1 parity assertions (72 -> 77)
    expect(rawPack['leatherFastenerCatalog']).toEqual(LEATHER_FASTENER_CATALOG);
    expect(rawPack['hideCutRegionCatalog']).toEqual(HIDE_CUT_REGION_CATALOG);
    expect(rawPack['standardChicagoPostLengthsMm']).toEqual(STANDARD_CHICAGO_POST_LENGTHS_MM);
    expect(rawPack['standardRivetPostLengthsMm']).toEqual(STANDARD_RIVET_POST_LENGTHS_MM);
    expect(rawPack['sjcadDocumentFilter']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/persistence/file-io.ts', 'SJCAD_DOCUMENT_FILTER'),
    );
    // W28-R1a Wave 28 Stage 0A 1:1 parity assertions (77 -> 83)
    expect(rawPack['boltPropertyClassCatalog']).toEqual(BOLT_PROPERTY_CLASS_CATALOG);
    expect(rawPack['boltLubricationCatalog']).toEqual(BOLT_LUBRICATION_CATALOG);
    expect(rawPack['clampedMemberMaterialCatalog']).toEqual(CLAMPED_MEMBER_MATERIAL_CATALOG);
    expect(rawPack['parallelKeyCatalog']).toEqual(PARALLEL_KEY_CATALOG);
    expect(rawPack['shaftMaterialCatalog']).toEqual(SHAFT_MATERIAL_CATALOG);
    expect(rawPack['planarMechanismPresets']).toEqual(PLANAR_MECHANISM_PRESETS);
    // W29-R1a Wave 29 Stage 0A 1:1 parity assertions (83 -> 89)
    expect(rawPack['elastomerCompoundCatalog']).toEqual(ELASTOMER_COMPOUND_CATALOG);
    expect(rawPack['watchCaseAlloyCatalog']).toEqual(WATCH_CASE_ALLOY_CATALOG);
    expect(rawPack['caseSealingDisclaimer']).toEqual(CASE_SEALING_NON_CERTIFICATION_DISCLAIMER);
    expect(rawPack['rotorAlloyCatalog']).toEqual(ROTOR_ALLOY_CATALOG);
    expect(rawPack['rotorBearingCatalog']).toEqual(ROTOR_BEARING_CATALOG);
    expect(rawPack['caseRotorPresetUiDefaults']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/horology-panel.ts', 'CASE_ROTOR_PRESET_UI_DEFAULTS'),
    );
    // W30-R1a Wave 30 Stage 0A 1:1 parity assertions (89 -> 92)
    expect(rawPack['parameterUnitDefinitions']).toEqual(PARAMETER_UNIT_DEFINITIONS);
    expect(rawPack['iso3159Disclaimer']).toEqual(ISO_3159_NON_ACCREDITATION_DISCLAIMER);
    expect(rawPack['or08DefaultOwnerNote']).toEqual(OR08_DEFAULT_OWNER_NOTE);
    const dialectsAbs = path.resolve(REPO_ROOT, 'packages/cam/src/posts/dialects.ts');
    const dialectsChained = externalizeStaticTableForId(
      externalizeCamDialectDescriptors(transpileTsToEsNext(readFileSync(dialectsAbs, 'utf8'))),
      dialectsAbs,
    );
    expect(dialectsChained).toContain('.camDialects=(d)=>{');
    expect(dialectsChained).toContain('.or08DefaultOwnerNote=(d)=>{');
    expect(dialectsChained).toContain('export let OR08_DEFAULT_OWNER_NOTE = "";');
    // W31-R1a Wave 31 Stage 0A 1:1 parity assertions (92 -> 96)
    expect(rawPack['highspeedMachineDynamicsPresets']).toEqual(HIGHSPEED_MACHINE_DYNAMICS_PRESETS);
    expect(rawPack['highspeedMaterialKienzlePresets']).toEqual(HIGHSPEED_MATERIAL_KIENZLE_PRESETS);
    expect(rawPack['endmillSubstrateProperties']).toEqual(ENDMILL_SUBSTRATE_PROPERTIES);
    expect(rawPack['highspeedFrfDisclaimer']).toEqual(HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER);
    // W32-R1a Wave 32 Stage 0A 1:1 parity assertions (96 -> 98)
    expect(rawPack['springWireMaterialCatalog']).toEqual(SPRING_WIRE_MATERIAL_CATALOG);
    expect(rawPack['bellevilleMaterialCatalog']).toEqual(BELLEVILLE_MATERIAL_CATALOG);
    // W33-R1a Wave 33 Stage 0A 1:1 parity assertion (98 -> 99)
    expect(rawPack['zipperGaugeReferenceCatalog']).toEqual(ZIPPER_GAUGE_REFERENCE_CATALOG);
    // W34-R1a Wave 34 Stage 0A 1:1 parity assertions (99 -> 103)
    expect(rawPack['chronographFrictionCatalog']).toEqual(CHRONOGRAPH_FRICTION_CATALOG);
    expect(rawPack['calendarSpringAlloyCatalog']).toEqual(CALENDAR_SPRING_ALLOY_CATALOG);
    expect(rawPack['complicationsWorkbenchPresets']).toEqual(COMPLICATIONS_WORKBENCH_PRESETS);
    expect(rawPack['complicationsPresetUiDefaults']).toEqual(
      loadCanonicalConstFromTs('/packages/app/src/ui/horology-panel.ts', 'COMPLICATIONS_PRESET_UI_DEFAULTS'),
    );
    // W35-R1a Wave 35 Stage 0A 1:1 parity assertions (103 -> 107)
    expect(rawPack['threadMillStandardCatalog']).toEqual(THREAD_MILL_STANDARD_CATALOG);
    expect(
      (rawPack['threadMillStandardCatalog'] as Record<string, { pitchMm: number }>)['UNF-3/8-24']?.pitchMm,
    ).toBe(25.4 / 24);
    expect(rawPack['holemakingToolMaterialCatalog']).toEqual(HOLEMAKING_TOOL_MATERIAL_CATALOG);
    expect(rawPack['holemakingMaterialFactorsCatalog']).toEqual(HOLEMAKING_MATERIAL_FACTORS_CATALOG);
    expect(rawPack['machineSpindleDecelRevPerS2']).toEqual(MACHINE_SPINDLE_DECEL_REV_PER_S2);
    expect(W15_STATIC_TABLE_SPECS).toHaveLength(107);
    const specVarNames = new Set(W15_STATIC_TABLE_SPECS.map((s) => s.varName));
    for (const excluded of [
      'CASE_ROTOR_WORKBENCH_PRESETS',
      'DEFAULT_SWEEP_DEPTHS_M',
      'UI_MOLD_COMP_QUICK_PRESETS',
      'UI_ISO_METRIC_THREAD_PRESETS',
      'UI_CASTING_DRAFT_PRESETS',
      'CAM_TOOL_OPTIONS',
      'CAM_MATERIAL_OPTIONS',
      'CAM_STRATEGY_OPTIONS',
      'CAM_WCS_OPTIONS',
      'UI_SCALE_QUICK_PRESETS',
      'SPRING_BENCH_PRESETS',
      'SPRING_BUCKLING_FIXITY_ALPHA',
      'MIN_ZIPPER_TAPE_ENGAGEMENT_MM',
      'WARN_ZIPPER_TAPE_ENGAGEMENT_MM',
      'DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM',
      'DEFAULT_HANDLE_CORD_FOOT_MM',
      'DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA',
      'DEFAULT_ANCHOR_KNOT_EFFICIENCY',
      'DEFAULT_ANCHOR_LOAD_SHARE_FACTOR',
    ]) {
      expect(specVarNames.has(excluded), `Excluded/already-handled table ${excluded} must remain excluded`).toBe(false);
    }
    for (const banned of [
      'DIALECT_DESCRIPTORS',
      'ALL_ASSEMBLY_MATE_KINDS_V2',
      'XCAF_GEOM_TOL_CODE_TO_KIND',
      'REQUIRED_KIND_SEQUENCE_KEYS',
      'OPTIONAL_KIND_SEQUENCE_KEYS',
      'PRESET_DIRECTIONS',
      'NIHS_20_02_CLASSICAL_REFERENCE',
      'LACING_PATTERN_PHYSICS',
      'PRECISION_PROFILES',
      'DEFAULT_POISE_AMPLITUDES_DEG',
    ]) {
      expect(specVarNames.has(banned), `Banned table ${banned} must never enter W15_STATIC_TABLE_SPECS`).toBe(false);
    }
    const pmiAbs = path.resolve(REPO_ROOT, 'packages/interchange/src/3d/step-ap242-pmi.ts');
    const pmiTransformed =
      transformedByPath.get(pmiAbs) ?? externalizeStaticTableForId(transpileTsToEsNext(readFileSync(pmiAbs, 'utf8')), pmiAbs);
    expect(pmiTransformed).toContain('const ALL_TOLERANCE_KEYWORDS = [];');
    expect(pmiTransformed).toContain('ALL_TOLERANCE_KEYWORDS.splice(0,ALL_TOLERANCE_KEYWORDS.length,...Object.values(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS))');
  }, 30_000);

  it('W20-R4 property-access externalization (_P[i]) preserves reads, writes, method this-binding, optional chains, chains, destructuring, new, and exclusions', () => {
    const src = [
      'const EAGER_HEX = Array.from({ length: 4 }, (_, i) => i.toString(16).padStart(2, "0"));',
      'class BaseBox {',
      '  #secretField = 7;',
      '  constructor(v) { this.precisionProfile = v; }',
      '  computeOffset(delta) { return this.#secretField + delta; }',
      '}',
      'class SubBox extends BaseBox {',
      '  readAll(target, maybeObj, delta) {',
      '    const direct = target.precisionProfile;',
      '    const chained = target.nestedDescriptor.targetFeatureId;',
      '    const methodVal = target.formatNominalValue(delta);',
      '    const optProp = maybeObj?.precisionProfile ?? "none";',
      '    const optMethod = maybeObj?.formatNominalValue(delta) ?? -1;',
      '    target.mutableCounter += 3;',
      '    let destr = "";',
      '    ({ sourceLabel: target.assignedTarget } = { sourceLabel: "copied" });',
      '    destr = target.assignedTarget;',
      '    delete target.ephemeralField;',
      '    const made = new target.ItemBuilder(delta);',
      '    const superVal = super.computeOffset(delta);',
      '    const stdVal = Number.isFinite(delta) ? Math.hypot(3, 4) : 0;',
      '    return { direct, chained, methodVal, optProp, optMethod, counter: target.mutableCounter, destr, hasEph: "ephemeralField" in target, made: made.value, superVal, stdVal };',
      '  }',
      '}',
      'function run(maybeObj, delta) {',
      '  const target = {',
      '    precisionProfile: "horology",',
      '    nestedDescriptor: { targetFeatureId: "feat-1" },',
      '    scaleFactor: 10,',
      '    formatNominalValue(d) { return this.scaleFactor * d; },',
      '    mutableCounter: 5,',
      '    assignedTarget: "",',
      '    ephemeralField: 99,',
      '    ItemBuilder: class { constructor(v) { this.value = v + 1; } },',
      '  };',
      '  return new SubBox("horology").readAll(target, maybeObj, delta);',
      '}',
    ].join('\n');

    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-w20r4.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    expect(res.byRole.worker?.p?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(res.byRole.worker?.b?.length ?? 0).toBeGreaterThanOrEqual(1);
    const opt = optimizeChunkWithCopyBlocks('cad.worker-w20r4.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
    });
    expect(opt).toContain('_P[');
    expect(opt).toContain('?.[_P[');
    expect(opt).toContain('_B[');
    expect(opt).toContain('this.#secretField');
    expect(opt).toContain('super.computeOffset');
    expect(opt).toContain('i.toString(16).padStart(2, "0")');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runRef = new Function(`${src}\nreturn run;`)() as (m: unknown, d: number) => Record<string, unknown>;
      const runOpt = new Function(`${opt}\nreturn run;`)() as (m: unknown, d: number) => Record<string, unknown>;
      const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
      reg['chunkCopyBlocksWorker']!(res.byRole.worker);

      const maybeWithThis = {
        precisionProfile: 'machining',
        bias: 2,
        formatNominalValue(d: number) {
          return d + this.bias;
        },
      };
      for (const maybe of [null, maybeWithThis]) {
        expect(runOpt(maybe, 4)).toEqual(runRef(maybe, 4));
      }
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W18-R4 obj-keys and straight-line sequential _[p++] preserve exact Object.keys order, destructuring, branches, loops, and optional chains', () => {
    const src = [
      'function run(flag, maybeObj, alphaKey, betaKey, gammaKey, deltaVal) {',
      '  const tags = [];',
      '  tags.push("first-item");',
      '  tags.push("second-item");',
      '  tags.push("third-item");',
      '  tags.push("fourth-item");',
      '  tags.push("fifth-item");',
      '  if (flag) {',
      '    tags.push("branch-a");',
      '    tags.push("branch-b");',
      '    tags.push("branch-c");',
      '    tags.push("branch-d");',
      '  }',
      '  const optHit = maybeObj?.tag("opt-branch-label") ?? "fallback-label";',
      '  const scHit = flag && ("short-circuit-label");',
      '  const nested = { alphaKey, betaKey, gammaKey, deltaLabel: deltaVal, innerObj: { firstField: alphaKey, secondField: betaKey, thirdField: gammaKey } };',
      '  let aOut = "", bOut = "", cOut = "";',
      '  ({ alphaKey: aOut, betaKey: bOut, gammaKey: cOut } = nested);',
      '  const loopOut = [];',
      '  for (let i = 0; i < 2; i++) {',
      '    loopOut.push([i, "loop-a", "loop-b", "loop-c", "loop-d", "loop-e"]);',
      '  }',
      '  return { tags, optHit, scHit, nested, destructured: [aOut, bOut, cOut], loopOut };',
      '}',
    ].join('\n');

    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-w18r4.js', code: src, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('index-w18r4.js', src, 'main', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksMain: res.byRole.main,
    });
    expect(opt).toContain('_o(');
    expect(opt).toContain('++]');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runRef = new Function(`${src}\nreturn run;`)() as (...args: unknown[]) => Record<string, unknown>;
      const runOpt = new Function(`${opt}\nreturn run;`)() as (...args: unknown[]) => Record<string, unknown>;
      const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
      reg['chunkCopyBlocksMain']!(res.byRole.main);

      for (const flag of [false, true]) {
        for (const maybe of [null, { tag: (s: string) => `hit:${s}` }]) {
          const expected = runRef(flag, maybe, 'A', 'B', 'C', 42);
          const actual = runOpt(flag, maybe, 'A', 'B', 'C', 42);
          expect(actual).toEqual(expected);
          expect(Object.keys(actual)).toEqual(Object.keys(expected));
          expect(Object.keys(actual['nested'] as Record<string, unknown>)).toEqual(
            Object.keys(expected['nested'] as Record<string, unknown>),
          );
        }
      }
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W25-R4 AST soundness: preserves short-circuit ternary RHS, arrow/catch param shadowing, and non-numeric for += 1', () => {
    // Repro 1: short-circuit RHS containing ternary condition (`a ??= fn("beta_two") ? 1 : 2`)
    // Repro 2a: expression-bodied arrow with unused parameter named `p`
    // Repro 2b: catch clause with unused binding named `p`
    // Repro 3: non-numeric `for (let s = obj.str; s.length < 5; s += 1)` MUST NOT become `s++`
    const src = [
      'function runSoundness(a, fn, items, obj, shouldThrow) {',
      '  const x = "alpha_one";',
      '  a ??= fn("beta_two") ? 1 : 2;',
      '  const y = "gamma_three";',
      '  const mapped = items.map((p, item) => [item.firstField, item.secondField, item.thirdField, item.fourthField]);',
      '  let caught = null;',
      '  try {',
      '    if (shouldThrow) throw new Error("boom_error_token");',
      '  } catch (p) {',
      '    caught = ["catch_alpha", "catch_beta", "catch_gamma", "catch_delta"];',
      '  }',
      '  const concatSteps = [];',
      '  for (let s = obj.str; s.length < 5; s += 1) {',
      '    concatSteps.push(s);',
      '  }',
      '  let numSum = 0;',
      '  for (let i = 0; i < 4; i += 1) {',
      '    numSum += i;',
      '  }',
      '  return { x, a, y, mapped, caught, concatSteps, numSum };',
      '}',
    ].join('\n');

    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-w25r4.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('cad.worker-w25r4.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
    });

    // Repro 3 static proof: non-numeric `s += 1` preserved while numeric `i += 1` becomes `i++`
    expect(opt).toContain('s += 1');
    expect(opt).not.toContain('s++');
    expect(opt).toContain('i++');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runRef = new Function(`${src}\nreturn runSoundness;`)() as (
        ...args: unknown[]
      ) => Record<string, unknown>;
      const runOpt = new Function(`${opt}\nreturn runSoundness;`)() as (
        ...args: unknown[]
      ) => Record<string, unknown>;
      const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
      reg['chunkCopyBlocksWorker']!(res.byRole.worker);

      const items = [
        { firstField: 'f1', secondField: 'f2', thirdField: 'f3', fourthField: 'f4' },
      ];
      const obj = { str: 'ab' };
      const fn = (tok: string): boolean => tok === 'beta_two';

      // Repro 1: when `a = 99` (`??=` skips RHS), `y` MUST remain `"gamma_three"` (no cursor desync!)
      const resShortCircuited = runOpt(99, fn, items, obj, true);
      expect(resShortCircuited).toEqual(runRef(99, fn, items, obj, true));
      expect(resShortCircuited['y']).toBe('gamma_three');
      expect(resShortCircuited['concatSteps']).toEqual(['ab', 'ab1', 'ab11']);
      expect(resShortCircuited['numSum']).toBe(6);

      // Also verify when `a = null` (`??=` evaluates RHS) and `shouldThrow = false`
      const resEvaluated = runOpt(null, fn, items, obj, false);
      expect(resEvaluated).toEqual(runRef(null, fn, items, obj, false));
      expect(resEvaluated['a']).toBe(1);
      expect(resEvaluated['y']).toBe('gamma_three');
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W26-R4 AST soundness: _v/_w sequential binding and _i sub-array cursors preserve hoisting, this/arguments/new, multi-call independence, and HOT_RAYCAST_METHODS exclusion', () => {
    const workerSrc = [
      'const EAGER_CAPTURED = hoistedRef;',
      'function hoistedRef() { return "hoisted_ok"; }',
      'function CtorBox(tag) {',
      '  this.firstLabel = "ctor_alpha";',
      '  this.secondLabel = "ctor_beta";',
      '  this.tag = tag;',
      '}',
      'function usesArgs() {',
      '  return [arguments[0], "args_alpha", "args_beta", "args_gamma"];',
      '}',
      'class ColdWorkerClass {',
      '  compute(flag) {',
      '    const out = ["cls_a", "cls_b", "cls_c"];',
      '    if (flag) {',
      '      out.push("branch_one", "branch_two", "branch_three", "branch_four");',
      '    }',
      '    return out;',
      '  }',
      '}',
      'function runW26(flag) {',
      '  const box = new CtorBox("t1");',
      '  const cls = new ColdWorkerClass();',
      '  const res = {',
      '    hoisted: EAGER_CAPTURED(),',
      '    boxLabels: [box.firstLabel, box.secondLabel, box.tag],',
      '    argsRes: usesArgs("x"),',
      '    clsRun1: cls.compute(flag),',
      '    clsRun2: cls.compute(!flag),',
      '  };',
      '  return res;',
      '}',
    ].join('\n');

    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-w26r4.js', code: workerSrc, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('cad.worker-w26r4.js', workerSrc, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
    });

    // Hoisted function must remain `function hoistedRef` (no TDZ), and CtorBox/usesArgs must not become arrow functions
    expect(opt).toContain('function hoistedRef');
    expect(opt).toContain('_v(');
    expect(opt).toContain('_w(');
    expect(opt).toContain('_i(');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runRef = new Function(`${workerSrc}\nreturn runW26;`)() as (f: boolean) => Record<string, unknown>;
      const runOpt = new Function(`${opt}\nreturn runW26;`)() as (f: boolean) => Record<string, unknown>;
      const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
      reg['chunkCopyBlocksWorker']!(res.byRole.worker);

      expect(runOpt(true)).toEqual(runRef(true));
      expect(runOpt(false)).toEqual(runRef(false));
      expect(runOpt(true)).toEqual(runRef(true));
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }

    // Main-chunk hot-path guard proof: HOT_RAYCAST_METHODS must remain 100% free of _B[ / _b[ / _i(
    const mainSrc = [
      'class RaycasterHot {',
      '  raycast(mesh) {',
      '    return [mesh.firstProp, mesh.secondProp, mesh.thirdProp, "hot_alpha", "hot_beta", "hot_gamma"];',
      '  }',
      '  coldPanelRender(v) {',
      '    return [v.alphaField, v.betaField, v.gammaField, "cold_one", "cold_two", "cold_three"];',
      '  }',
      '}',
    ].join('\n');
    const mainRes = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-w26r4.js', code: mainSrc, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const mainOpt = optimizeChunkWithCopyBlocks('index-w26r4.js', mainSrc, 'main', {
      copyTable: mainRes.copyTable,
      shortCopyTable: mainRes.shortCopyTable,
      tinyCopyTable: mainRes.tinyCopyTable,
      chunkCopyBlocksMain: mainRes.byRole.main,
    });
    const raycastSlice = mainOpt.slice(mainOpt.indexOf('raycast('), mainOpt.indexOf('coldPanelRender('));
    expect(raycastSlice).not.toContain('_B[');
    expect(raycastSlice).not.toContain('_b[');
    expect(raycastSlice).not.toContain('_i(');
    expect(raycastSlice).toContain('"hot_alpha"');

    // Top-level-await soundness: `_v`/`_w` functions declared AFTER `await hydrate()` runs must receive their exact populated `_B[i]` row
    const tlaSrc = [
      'function beforeAwait() { return ["before_one", "before_two", "before_three"]; }',
      '__triggerHydrate();',
      'function afterAwait() { return ["after_one", "after_two", "after_three"]; }',
      'class AfterAwaitClass { read() { return ["cls_after_1", "cls_after_2", "cls_after_3"]; } }',
    ].join('\n');
    const tlaRes = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-tla.js', code: tlaSrc, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const tlaOpt = optimizeChunkWithCopyBlocks('index-tla.js', tlaSrc, 'main', {
      copyTable: tlaRes.copyTable,
      shortCopyTable: tlaRes.shortCopyTable,
      tinyCopyTable: tlaRes.tinyCopyTable,
      chunkCopyBlocksMain: tlaRes.byRole.main,
    });
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...tlaRes.copyTable,
        ...tlaRes.shortCopyTable,
        ...tlaRes.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const trigger = () => {
        const reg = (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!;
        reg['chunkCopyBlocksMain']!(tlaRes.byRole.main);
      };
      const out = new Function(
        '__triggerHydrate',
        `${tlaOpt}\nreturn { b: beforeAwait(), a: afterAwait(), c: new AfterAwaitClass().read() };`,
      )(trigger) as { b: string[]; a: string[]; c: string[] };
      expect(out).toEqual({
        b: ['before_one', 'before_two', 'before_three'],
        a: ['after_one', 'after_two', 'after_three'],
        c: ['cls_after_1', 'cls_after_2', 'cls_after_3'],
      });
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W26-R4 AST soundness (H22-T1 review): preserves preambleSyms non-shadowing, transitive BFS hoisting, default-param special bindings, and extends heritage bases', async () => {
    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];

    // 1. preambleSyms exclusion: force fmtSym === '$b' inside a wrapped class that uses `_b` and a packed template literal
    const preambleSrc = [
      'const _f = 1, $f = 2, _t = 3, $t = 4, $a = 5;',
      'class ShadowProbe {',
      '  render(val) {',
      '    const _b = "local_b_marker";',
      '    return [`prefix_alpha_${val}_suffix_beta`, _b, "extra_one", "extra_two"];',
      '  }',
      '}',
    ].join('\n');
    const preRes = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-preamble.js', code: preambleSrc, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const preOpt = optimizeChunkWithCopyBlocks('index-preamble.js', preambleSrc, 'main', {
      copyTable: preRes.copyTable,
      shortCopyTable: preRes.shortCopyTable,
      tinyCopyTable: preRes.tinyCopyTable,
      chunkCopyBlocksMain: preRes.byRole.main,
    });
    expect(preOpt).toMatch(/\b(?:const|let)\s+\$b=/);
    expect(preOpt).not.toMatch(/_w\(\d+,\$b=>/);

    // 2. Transitive BFS hoisting (`[1].map(x => A(x)) -> B`, `[1].map(A) -> B`, and post-await `boot() -> helper()`)
    const bfsSrc = [
      'const mappedArrow = [1].map(x => callArrowA(x));',
      'const mappedDirect = [2].map(callDirectA);',
      'function callArrowA(x) { return leafB(x); }',
      'function callDirectA(x) { return leafC(x); }',
      'function leafB(x) { return [x, "leaf_b_one", "leaf_b_two", "leaf_b_three"]; }',
      'function leafC(x) { return [x, "leaf_c_one", "leaf_c_two", "leaf_c_three"]; }',
      'await __triggerHydrate();',
      'const postBootOut = postAwaitBoot();',
      'function postAwaitBoot() { return postAwaitHelper(); }',
      'function postAwaitHelper() { const a = "post_one", b = "post_two", c = "post_three"; return [a, b, c]; }',
    ].join('\n');
    const bfsRes = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-bfs.js', code: bfsSrc, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const bfsOpt = optimizeChunkWithCopyBlocks('index-bfs.js', bfsSrc, 'main', {
      copyTable: bfsRes.copyTable,
      shortCopyTable: bfsRes.shortCopyTable,
      tinyCopyTable: bfsRes.tinyCopyTable,
      chunkCopyBlocksMain: bfsRes.byRole.main,
    });
    expect(bfsOpt).toContain('function leafB');
    expect(bfsOpt).toContain('function leafC');
    expect(bfsOpt).toContain('function postAwaitHelper');

    // 3. Default-parameter special bindings (`this`, `arguments`, `new.target`) + 4. `extends` heritage base function
    const bindingSrc = [
      'function paramThis(x = this.tag) {',
      '  return [x, "pt_alpha", "pt_beta", "pt_gamma"];',
      '}',
      'function paramArgs(x = arguments.length) {',
      '  return [x, "pa_alpha", "pa_beta", "pa_gamma"];',
      '}',
      'function paramNewTarget(x = new.target ? "ctor" : "call") {',
      '  return { x, a: "nt_alpha", b: "nt_beta", c: "nt_gamma" };',
      '}',
      'let baseCalls = [];',
      'function ExtendableBase(val) {',
      '  baseCalls.push(val, "base_alpha", "base_beta", "base_gamma");',
      '}',
      'class DerivedChild extends ExtendableBase {',
      '  constructor(val) { super(val); this.val = val; }',
      '  describe() {',
      '    return [this.val, baseCalls.length, "child_alpha", "child_beta"];',
      '  }',
      '}',
    ].join('\n');
    const bindRes = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-bind.js', code: bindingSrc, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const bindOpt = optimizeChunkWithCopyBlocks('cad.worker-bind.js', bindingSrc, 'worker', {
      copyTable: bindRes.copyTable,
      shortCopyTable: bindRes.shortCopyTable,
      tinyCopyTable: bindRes.tinyCopyTable,
      chunkCopyBlocksWorker: bindRes.byRole.worker,
    });
    expect(bindOpt).toContain('function paramThis(');
    expect(bindOpt).toContain('function paramArgs(');
    expect(bindOpt).toMatch(/let paramNewTarget=_v\([^=]+=>function\(/);
    expect(bindOpt).toContain('function ExtendableBase(');

    try {
      // Execute test 1 (preambleSyms)
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...preRes.copyTable,
        ...preRes.shortCopyTable,
        ...preRes.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runPre = new Function(`${preOpt}\nreturn () => new ShadowProbe().render(7);`)() as () => string[];
      (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksMain']!(
        preRes.byRole.main,
      );
      expect(runPre()).toEqual(['prefix_alpha_7_suffix_beta', 'local_b_marker', 'extra_one', 'extra_two']);

      // Execute test 2 (transitive BFS hoisting pre- and post-hydration)
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...bfsRes.copyTable,
        ...bfsRes.shortCopyTable,
        ...bfsRes.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const bfsTrigger = async () => {
        (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksMain']!(
          bfsRes.byRole.main,
        );
      };
      const AsyncFn = Object.getPrototypeOf(async function () {}).constructor as new (
        ...args: string[]
      ) => (fn: () => Promise<void>) => Promise<Record<string, unknown>>;
      const bfsOut = await new AsyncFn(
        '__triggerHydrate',
        `${bfsOpt}\nreturn { mappedArrow, mappedDirect, postBootOut };`,
      )(bfsTrigger);
      expect(bfsOut).toEqual({
        mappedArrow: [[1, 'leaf_b_one', 'leaf_b_two', 'leaf_b_three']],
        mappedDirect: [[2, 'leaf_c_one', 'leaf_c_two', 'leaf_c_three']],
        postBootOut: ['post_one', 'post_two', 'post_three'],
      });

      // Execute tests 3 & 4 (default-param special bindings & extends heritage base)
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...bindRes.copyTable,
        ...bindRes.shortCopyTable,
        ...bindRes.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runBind = new Function(
        `${bindOpt}\nreturn () => ({ t: paramThis.call({ tag: "ctx" }), a: paramArgs(), n1: paramNewTarget(), n2: new paramNewTarget(), d: new DerivedChild(99).describe() });`,
      )() as () => Record<string, unknown>;
      (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksWorker']!(
        bindRes.byRole.worker,
      );
      expect(runBind()).toEqual({
        t: ['ctx', 'pt_alpha', 'pt_beta', 'pt_gamma'],
        a: [0, 'pa_alpha', 'pa_beta', 'pa_gamma'],
        n1: { x: 'call', a: 'nt_alpha', b: 'nt_beta', c: 'nt_gamma' },
        n2: { x: 'ctor', a: 'nt_alpha', b: 'nt_beta', c: 'nt_gamma' },
        d: [99, 4, 'child_alpha', 'child_beta'],
      });
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W27-R4 lossless d.o dead-entry pruning, d.s sub-array hydration, _.a slot keys, expr-iife (_e), direct member-assign LHS, and shop-catalogs-v1.json <= 1,650,000 B', () => {
    // 1. Live shop-catalogs-v1.json raw size budget & zero dead d.o/d.s entries
    const rawJsonText = readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8');
    expect(Buffer.byteLength(rawJsonText, 'utf8')).toBeLessThanOrEqual(1_650_000);
    const livePack = JSON.parse(rawJsonText) as {
      readonly copyTable: readonly string[];
      readonly shortCopyTable?: readonly string[];
      readonly tinyCopyTable?: readonly string[];
      readonly chunkCopyBlocksWorker?: ChunkCopyBlocksData;
      readonly chunkCopyBlocksMain?: ChunkCopyBlocksData;
      readonly chunkCopyBlocks?: unknown;
    };
    expect(livePack.chunkCopyBlocks).toBeUndefined();
    const liveAllStrings = [
      ...livePack.copyTable,
      ...(livePack.shortCopyTable ?? []),
      ...(livePack.tinyCopyTable ?? []),
    ];
    for (const [roleLabel, section] of [
      ['chunkCopyBlocksWorker', livePack.chunkCopyBlocksWorker],
      ['chunkCopyBlocksMain', livePack.chunkCopyBlocksMain],
    ] as const) {
      expect(section, `Missing ${roleLabel}`).toBeDefined();
      expect((section!.s?.length ?? 0), `${roleLabel} must populate compact d.s sub-array table`).toBeGreaterThan(100);
      // Verify 100% lossless topological hydration of d.o + d.s -> d.b / d.k
      const hydratedObjs: unknown[] = [...(section!.o ?? [])];
      const objCount = hydratedObjs.length;
      const subRows = section!.s ?? [];
      const refSet = new Set<number>();
      const decode = (id: number, maxNeg: number): unknown => {
        if (id >= 0) {
          expect(id).toBeLessThan(liveAllStrings.length);
          return liveAllStrings[id];
        }
        const pos = -id - 1;
        expect(pos).toBeLessThan(maxNeg);
        refSet.add(pos);
        return hydratedObjs[pos];
      };
      for (let j = 0; j < subRows.length; j++) {
        hydratedObjs.push(subRows[j]!.map((id) => decode(id, objCount + j)));
      }
      for (const row of section!.b) {
        for (const id of row) expect(decode(id, hydratedObjs.length)).not.toBeUndefined();
      }
      for (const id of section!.k) {
        expect(decode(id, hydratedObjs.length)).not.toBeUndefined();
      }
      expect(refSet.size, `${roleLabel} must have 0 dead unreferenced d.o/d.s entries`).toBe(hydratedObjs.length);
    }

    // 2. Synthetic round-trip soundness proof: d.o + d.s, direct member-assign LHS, destructuring barrier,
    //    expr-iife (_e) on ternary/short-circuit, _.a slot keys, typeof predicates, and numeric tolerance aliases
    const src = [
      'function runW27(flag, rawVal, arrIn, objIn) {',
      '  const target = {};',
      '  target.firstField = "val_alpha";',
      '  target.secondField = "val_beta";',
      '  target.thirdField = "val_gamma";',
      '  target.fourthField = "val_delta";',
      '  let destrVal = "";',
      '  const holder = { propTarget: "" };',
      '  [holder.propTarget = "default_arr_item"] = arrIn;',
      '  ({ sourceKey: destrVal = "default_obj_item" } = objIn);',
      '  const branchOut = flag',
      '    ? { alphaKey: "t_one", betaKey: "t_two", gammaKey: "t_three", deltaKey: "t_four", eps: 1e-6 }',
      '    : { alphaKey: "f_one", betaKey: "f_two", gammaKey: "f_three", deltaKey: "f_four", eps: 1e-9 };',
      '  const scOut = flag && ["sc_alpha", "sc_beta", "sc_gamma", "sc_delta", rawVal];',
      '  const kindTag = typeof rawVal === "string" ? "is_str" : typeof rawVal === "number" ? "is_num" : "is_other";',
      '  const items = [1, 2].map((x) => ({ firstProp: x, secondProp: "m_one", thirdProp: "m_two", fourthProp: "m_three" }));',
      '  return { target, holder, destrVal, branchOut, scOut, kindTag, items };',
      '}',
    ].join('\n');

    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-w27r4.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const workerData = res.byRole.worker!;
    expect((workerData.s?.length ?? 0)).toBeGreaterThan(0);

    const opt = optimizeChunkWithCopyBlocks('cad.worker-w27r4.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: workerData,
    });
    expect(opt).toContain('d.s?.forEach(');
    expect(opt).toContain('_e(');

    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevA = (globalThis as Record<string, unknown>)['__sjA'];
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    try {
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      const runRef = new Function(`${src}\nreturn runW27;`)() as (...args: unknown[]) => Record<string, unknown>;
      const runOpt = new Function(`${opt}\nreturn runW27;`)() as (...args: unknown[]) => Record<string, unknown>;
      (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksWorker']!(
        workerData,
      );

      for (const flag of [false, true]) {
        for (const rawVal of ['hello', 42, null]) {
          for (const arrIn of [[], ['override_arr']]) {
            for (const objIn of [{}, { sourceKey: 'override_obj' }]) {
              expect(runOpt(flag, rawVal, arrIn, objIn)).toEqual(runRef(flag, rawVal, arrIn, objIn));
            }
          }
        }
      }
    } finally {
      (globalThis as Record<string, unknown>)['__sjA'] = prevA;
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
    }
  });

  it('W28-R4 HOT_RAYCAST_METHODS (18 -> 21) protects hitTestEdge, setEdges, and setFaces with 0 _B[/_b[/_K[/_P[/_i( lookups', () => {
    expect(HOT_RAYCAST_METHODS.size).toBe(21);
    for (const m of ['setHoveredFace', 'setHoveredEdge', 'hitTestEdge', 'setEdges', 'setFaces']) {
      expect(HOT_RAYCAST_METHODS.has(m), `HOT_RAYCAST_METHODS missing ${m}`).toBe(true);
    }

    const src = [
      'class TopologyPickerHot {',
      '  hitTestEdge(mesh) {',
      '    return [mesh.firstProp, mesh.secondProp, mesh.thirdProp, "edge_alpha", "edge_beta", "edge_gamma"];',
      '  }',
      '  setEdges(mesh) {',
      '    return [mesh.edgePropA, mesh.edgePropB, mesh.edgePropC, "set_edge_1", "set_edge_2", "set_edge_3"];',
      '  }',
      '  setFaces(mesh) {',
      '    return [mesh.facePropA, mesh.facePropB, mesh.facePropC, "set_face_1", "set_face_2", "set_face_3"];',
      '  }',
      '  coldHelper(v) {',
      '    return [v.alphaField, v.betaField, v.gammaField, "cold_one", "cold_two", "cold_three"];',
      '  }',
      '}',
    ].join('\n');
    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'index-w28r4.js', code: src, role: 'main' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('index-w28r4.js', src, 'main', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksMain: res.byRole.main,
    });
    const hotSlice = opt.slice(opt.indexOf('hitTestEdge('), opt.indexOf('coldHelper('));
    for (const forbidden of ['_B[', '_b[', '_K[', '_P[', '_i(']) {
      expect(hotSlice, `Forbidden ${forbidden} inside HOT_RAYCAST_METHODS`).not.toContain(forbidden);
    }
    expect(hotSlice).toContain('"edge_alpha"');
    expect(hotSlice).toContain('"set_edge_1"');
    expect(hotSlice).toContain('"set_face_1"');

    // Audit built dist/assets/index-*.js whenever production build exists
    const assetsDir = path.resolve(REPO_ROOT, 'packages/app/dist/assets');
    if (existsSync(assetsDir)) {
      const indexFile = readdirSync(assetsDir).find((f) => /^index-.*\.js$/.test(f));
      if (indexFile !== undefined) {
        const bundle = readFileSync(path.join(assetsDir, indexFile), 'utf8');
        const sf = ts.createSourceFile(indexFile, bundle, ts.ScriptTarget.ES2022, true, ts.ScriptKind.JS);
        let auditedCount = 0;
        const scan = (node: ts.Node): void => {
          if (
            ts.isMethodDeclaration(node) &&
            ts.isIdentifier(node.name) &&
            HOT_RAYCAST_METHODS.has(node.name.text) &&
            node.body !== undefined
          ) {
            auditedCount++;
            const bodyText = bundle.slice(node.body.getStart(sf), node.body.getEnd());
            for (const forbidden of ['_B[', '_b[', '_K[', '_P[', '_i(']) {
              expect(bodyText, `Built ${indexFile} ${node.name.text}() contains ${forbidden}`).not.toContain(forbidden);
            }
          }
          ts.forEachChild(node, scan);
        };
        scan(sf);
        expect(auditedCount).toBeGreaterThanOrEqual(21);
      }
    }
  });

  it('W28-R4 lexical-only collectAstIdentifiers & disjoint _/q pools preserve { q: 1 } / obj.q / { q } shorthand soundness and <= 1,650,000 B catalog cap', () => {
    const rawCatalogBytes = readFileSync(
      path.resolve(REPO_ROOT, 'packages/app/public/knowledge/shop-catalogs-v1.json'),
    ).byteLength;
    expect(rawCatalogBytes).toBeLessThanOrEqual(1_650_000);

    const src = [
      'function propOnly(obj) {',
      '  const o = { q: obj.q, first: "alpha_one", second: "beta_two", third: "gamma_three" };',
      '  return [o.q, o.first, o.second, o.third];',
      '}',
      'function shorthandAndLocal(q) {',
      '  const o = { q, first: "delta_four", second: "epsilon_five", third: "zeta_six" };',
      '  return [q, o.q, o.first, o.second, o.third];',
      '}',
    ].join('\n');
    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'worker-w28r4-scope.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const opt = optimizeChunkWithCopyBlocks('worker-w28r4-scope.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: res.byRole.worker,
    });
    const symKey = Symbol.for('sjcad.knowledge.hydrators');
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
    try {
      const reg: Record<string, (d: unknown) => void> = {};
      (globalThis as Record<symbol, unknown>)[symKey] = reg;
      (globalThis as Record<string, unknown>)['__sjA'] = [...res.copyTable, ...res.shortCopyTable, ...res.tinyCopyTable];
      const factory = new Function(`${opt}\nreturn { propOnly, shorthandAndLocal };`) as () => {
        propOnly: (obj: { q: number }) => unknown[];
        shorthandAndLocal: (q: number) => unknown[];
      };
      const mod = factory();
      reg['chunkCopyBlocksWorker']!(res.byRole.worker);
      expect(mod.propOnly({ q: 42 })).toEqual([42, 'alpha_one', 'beta_two', 'gamma_three']);
      expect(mod.shorthandAndLocal(99)).toEqual([99, 99, 'delta_four', 'epsilon_five', 'zeta_six']);
    } finally {
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
      (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
    }
  });

  it('W29-R4 cursor-fused obj/tmpl, 1-prop objects, prop-opt short-circuit, destructuring keys, 1-item _u wrap, and _w class slots preserve bit-exact JS semantics', () => {
    const src = [
      'function singlePropFn(obj) {',
      '  return obj.uniqueLongField;',
      '}',
      'function singleBranchedFn(flag, obj) {',
      '  return flag ? obj?.branchedField : obj.branchedField;',
      '}',
      'function singleObjKeysFn(a, b) {',
      '  return { alphaKey: a, betaKey: b };',
      '}',
      'function nestedFusedAndOpt(srcObj, maybeObj, flag) {',
      '  const { firstDestruct: d1 = "fallback_default", secondDestruct: d2 } = srcObj.nestedProfile.innerBag;',
      '  const optVal = maybeObj?.optionalLongKey ?? "none_value";',
      '  const nested = {',
      '    outerWrap: { innerLeft: srcObj.leftValue, innerRight: `tag:${srcObj.rightValue}:${d2}` },',
      '    singleOnly: { solitaryKey: d1 },',
      '    ...(flag ? { condKeyA: optVal, condKeyB: "branch_hit" } : {}),',
      '  };',
      '  const arr = [1, 2].map((x) => x * 2);',
      '  return { nested, optVal, arr };',
      '}',
      'class W29Class {',
      '  onlySeq(x) {',
      '    return { fieldAlpha: x.propAlpha, fieldBeta: x.propBeta };',
      '  }',
      '  mixed(x, flag) {',
      '    return flag ? x?.optGamma : { fieldDelta: x.propDelta, fieldEps: "eps_val" };',
      '  }',
      '}',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w29r4.js' : 'index-w29r4.js';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      const packData = role === 'worker' ? res.byRole.worker : res.byRole.main;
      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: packData } : { chunkCopyBlocksMain: packData }),
      });

      const symKey = Symbol.for('sjcad.knowledge.hydrators');
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        const reg: Record<string, (d: unknown) => void> = {};
        (globalThis as Record<symbol, unknown>)[symKey] = reg;
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refMod = new Function(
          `${src}\nreturn { singlePropFn, singleBranchedFn, singleObjKeysFn, nestedFusedAndOpt, W29Class };`,
        )() as Record<string, unknown>;
        const optMod = new Function(
          `${opt}\nreturn { singlePropFn, singleBranchedFn, singleObjKeysFn, nestedFusedAndOpt, W29Class };`,
        )() as Record<string, unknown>;
        const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
        reg[secKey]!(packData);

        const refSingle = refMod['singlePropFn'] as (o: unknown) => unknown;
        const optSingle = optMod['singlePropFn'] as (o: unknown) => unknown;
        expect(optSingle({ uniqueLongField: 77 })).toBe(refSingle({ uniqueLongField: 77 }));

        const refBr = refMod['singleBranchedFn'] as (f: boolean, o: unknown) => unknown;
        const optBr = optMod['singleBranchedFn'] as (f: boolean, o: unknown) => unknown;
        expect(optBr(true, null)).toBe(refBr(true, null));
        expect(optBr(true, { branchedField: 'ok' })).toBe(refBr(true, { branchedField: 'ok' }));
        expect(optBr(false, { branchedField: 'direct' })).toBe(refBr(false, { branchedField: 'direct' }));

        const refObj = refMod['singleObjKeysFn'] as (a: number, b: number) => unknown;
        const optObj = optMod['singleObjKeysFn'] as (a: number, b: number) => unknown;
        expect(optObj(1, 2)).toEqual(refObj(1, 2));

        const refNested = refMod['nestedFusedAndOpt'] as (s: unknown, m: unknown, f: boolean) => unknown;
        const optNested = optMod['nestedFusedAndOpt'] as (s: unknown, m: unknown, f: boolean) => unknown;
        for (const srcObj of [
          { nestedProfile: { innerBag: { secondDestruct: 'B' } }, leftValue: 10, rightValue: 20 },
          { nestedProfile: { innerBag: { firstDestruct: 'A', secondDestruct: 'B2' } }, leftValue: 30, rightValue: 40 },
        ]) {
          for (const maybeObj of [null, undefined, { optionalLongKey: 'present' }]) {
            for (const flag of [false, true]) {
              expect(optNested(srcObj, maybeObj, flag)).toEqual(refNested(srcObj, maybeObj, flag));
            }
          }
        }

        const RefCls = refMod['W29Class'] as new () => {
          onlySeq: (x: unknown) => unknown;
          mixed: (x: unknown, f: boolean) => unknown;
        };
        const OptCls = optMod['W29Class'] as new () => {
          onlySeq: (x: unknown) => unknown;
          mixed: (x: unknown, f: boolean) => unknown;
        };
        const rInst = new RefCls();
        const oInst = new OptCls();
        expect(oInst.onlySeq({ propAlpha: 1, propBeta: 2 })).toEqual(rInst.onlySeq({ propAlpha: 1, propBeta: 2 }));
        expect(oInst.mixed(null, true)).toEqual(rInst.mixed(null, true));
        expect(oInst.mixed({ optGamma: 'g' }, true)).toEqual(rInst.mixed({ optGamma: 'g' }, true));
        expect(oInst.mixed({ propDelta: 'd' }, false)).toEqual(rInst.mixed({ propDelta: 'd' }, false));
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }
  });

  it('W30-R4 lossless 2-3 char d.o strings, 1-prop 4-char obj-keys, main q.t, opt-chain base, else-if/loop seq, lazy 2-char new/throw factories, and nested/anon arrow preserve bit-exact JS semantics', () => {
    const src = [
      'const singleVarArrow = (x) => { return x.soleLongProperty; };',
      'const retVarArrow = (a, b) => { return { kind: a, name: b, tag: `${a}-${b}` }; };',
      'function runW30(srcObj, mode, limit) {',
      '  const m1 = new Map();',
      '  const m2 = new Map([["mm", 1], ["in", 2]]);',
      '  const m3 = new Map();',
      '  const m4 = new Map();',
      '  const s1 = new Set();',
      '  const s2 = new Set(["arc", "cut", "ok"]);',
      '  const s3 = new Set();',
      '  const s4 = new Set();',
      '  const f1 = new Float64Array(2);',
      '  const f2 = new Float64Array([1, 2]);',
      '  const f3 = new Float64Array(1);',
      '  const f4 = new Float64Array(1);',
      '  const a1 = new Array(2);',
      '  const a2 = new Array(2);',
      '  const a3 = new Array(2);',
      '  const a4 = new Array(2);',
      '  m1.set("ok", f1.length + f2[1] + f3.length + f4.length + a1.length + a2.length + a3.length + a4.length + m3.size + m4.size + s1.size + s3.size + s4.size);',
      '  const baseOpt = srcObj.outerHolder.innerHolder?.leafValue ?? "arc";',
      '  const tailOpt = srcObj.maybeBranch?.nestedDeep.leafValue ?? "cut";',
      '  let branchTag = "mm";',
      '  if (mode === "arc") branchTag = `${srcObj.firstLabel}:${srcObj.secondLabel}`;',
      '  else if (mode === "cut") branchTag = `${srcObj.secondLabel}:${srcObj.firstLabel}`;',
      '  else branchTag = srcObj.fallbackLabel;',
      '  let acc = 0;',
      '  for (let i = 0; i < (limit > 0 ? srcObj.loopBound : 0); i += 1) {',
      '    if (i % 2 === 0) acc += srcObj.evenStep;',
      '  }',
      '  function nestedSum(v) { return v + srcObj.evenStep; }',
      '  const mapped = [1, 2].map(function (v) { return nestedSum(v); });',
      '  if (mode === "err1") throw new LateCustomError("boom1");',
      '  if (mode === "err2") throw new LateCustomError("boom2");',
      '  if (mode === "err3") throw new LateCustomError("boom3");',
      '  return {',
      '    kind: mode,',
      '    m1Val: m1.get("ok"),',
      '    m2Size: m2.size,',
      '    s2HasArc: s2.has("arc"),',
      '    baseOpt,',
      '    tailOpt,',
      '    branchTag,',
      '    acc,',
      '    mapped,',
      '    sameTypeEq: (acc + 0) === 0,',
      '  };',
      '}',
      'class LateCustomError extends Error {',
      '  constructor(msg) { super(msg); this.customTag = "late_err"; }',
      '}',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w30r4.js' : 'index-w30r4.js';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      for (const s of res.tinyCopyTable) {
        expect(s.length).toBeGreaterThanOrEqual(4);
        expect(s.length).toBeLessThanOrEqual(5);
      }
      const packData = role === 'worker' ? res.byRole.worker : res.byRole.main;
      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: packData } : { chunkCopyBlocksMain: packData }),
      });

      const symKey = Symbol.for('sjcad.knowledge.hydrators');
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        const reg: Record<string, (d: unknown) => void> = {};
        (globalThis as Record<symbol, unknown>)[symKey] = reg;
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refMod = new Function(
          `${src}\nreturn { singleVarArrow, retVarArrow, runW30, LateCustomError };`,
        )() as Record<string, unknown>;
        const optMod = new Function(
          `${opt}\nreturn { singleVarArrow, retVarArrow, runW30, LateCustomError };`,
        )() as Record<string, unknown>;
        const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
        reg[secKey]!(packData);

        const refSingle = refMod['singleVarArrow'] as (x: unknown) => unknown;
        const optSingle = optMod['singleVarArrow'] as (x: unknown) => unknown;
        expect(optSingle({ soleLongProperty: 123 })).toBe(refSingle({ soleLongProperty: 123 }));

        const refRet = refMod['retVarArrow'] as (a: string, b: string) => unknown;
        const optRet = optMod['retVarArrow'] as (a: string, b: string) => unknown;
        expect(optRet('arc', 'mm')).toEqual(refRet('arc', 'mm'));

        const refRun = refMod['runW30'] as (o: unknown, m: string, l: number) => unknown;
        const optRun = optMod['runW30'] as (o: unknown, m: string, l: number) => unknown;
        const objs = [
          {
            outerHolder: { innerHolder: { leafValue: 'leaf_hit' } },
            maybeBranch: null,
            firstLabel: 'L1',
            secondLabel: 'L2',
            fallbackLabel: 'FB',
            loopBound: 4,
            evenStep: 3,
          },
          {
            outerHolder: { innerHolder: null },
            maybeBranch: { nestedDeep: { leafValue: 'deep_hit' } },
            firstLabel: 'A',
            secondLabel: 'B',
            fallbackLabel: 'C',
            loopBound: 0,
            evenStep: 5,
          },
        ];
        for (const o of objs) {
          for (const mode of ['arc', 'cut', 'other']) {
            for (const lim of [0, 3]) {
              expect(optRun(o, mode, lim)).toEqual(refRun(o, mode, lim));
            }
          }
        }
        expect(() => optRun(objs[0], 'err1', 1)).toThrow('boom1');
        expect(() => optRun(objs[0], 'err2', 1)).toThrow('boom2');
        expect(() => optRun(objs[0], 'err3', 1)).toThrow('boom3');
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }
  });

  it('W31-R4 lossless IEEE-754 numeric literals, negative numeric literals, 1-char d.o strings, 2-3 char 1-prop obj-keys, and concise-arrow paren elision preserve bit-exact JS semantics', () => {
    const src = [
      'function runW31(x, arr) {',
      '  const a = [x + 10, x * 25.4, x + 1e-6, x + 0.0025, x + -12.5, x + -1e-4, -0, x + 1024];',
      '  const b = { id: x + 12, min: x - 0.5, 10: "prop_key_10" };',
      '  const c = { id: x * 2 };',
      '  const d = { min: x + 3 };',
      '  const sep = [String(x), String(arr[10] ?? 0), String(a[1])].join(",") + ";" + ":" + " ";',
      '  const mapped = [1, 2, 3].map((v) => ({ id: v + 10 }));',
      '  const commaArrow = ((v) => (v + 1, v * 2))(x);',
      '  return { a, b, c, d, sep, mapped, commaArrow, negZero: Object.is(a[6], -0) };',
      '}',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w31r4.js' : 'index-w31r4.js';
      const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      const data = res.byRole[role]!;
      expect((data.o ?? []).includes(25.4)).toBe(true);
      expect((data.o ?? []).includes(-12.5)).toBe(true);
      expect((data.o ?? []).includes(',')).toBe(true);
      expect((data.o ?? []).includes('id')).toBe(true);

      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: data } : { chunkCopyBlocksMain: data }),
      });

      const symKey = Symbol.for('sjcad.knowledge.hydrators');
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        (globalThis as Record<symbol, unknown>)[symKey] = {};
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refRun = new Function(`${src}\nreturn runW31;`)() as (x: number, arr: number[]) => unknown;
        const optRun = new Function(`${opt}\nreturn runW31;`)() as (x: number, arr: number[]) => unknown;
        (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]![secKey]!(data);
        for (const x of [-5, 0, 7.5]) {
          expect(optRun(x, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 99])).toEqual(
            refRun(x, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 99]),
          );
        }
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }
  });

  it('W32-R4 lossless template String() unwrap, lazy class new/throw factories, 2-char slot keys, fused q() dispatch, and mixed static obj-keys preserve bit-exact JS semantics', () => {
    const src = [
      'function runW32(a, b, sym, customStr) {',
      '  const order = [];',
      '  const track = (tag, v) => { order.push(tag); return v; };',
      '  const t1 = `val=${String(a)}:${String(b)}:${String(sym)}:${String(-0)}:${String()}`;',
      '  const shadow = ((String) => `shadow=${String(a)}:${String(b)}`)(customStr);',
      '  const rec = {',
      '    kind: "blind",',
      '    firstDyn: track("d1", a),',
      '    flagOff: false,',
      '    secondDyn: track("d2", b),',
      '    zeroNeg: -0,',
      '    tol: 1e-6,',
      '    emptyNull: null,',
      '  };',
      '  const spreadRec = { ...{ baseTag: "b" }, mode: "auto", xVal: track("s1", a + 1), enabled: true, yVal: track("s2", b + 2) };',
      '  const made = [new BoxW32(a), new BoxW32(b), new BoxW32(a + 1), new BoxW32(b + 1), new BoxW32(a + 2), new BoxW32(b + 2), new BoxW32(a + 3), new BoxW32(b + 3)];',
      '  const singleRet = [1, 2].map((v) => { return v * 3; });',
      '  const objRet = [1, 2].map((v) => { return { k: v, z: 0 }; });',
      '  return { t1, shadow, rec, recKeys: Object.keys(rec), negZeroOk: Object.is(rec.zeroNeg, -0), spreadRec, spreadKeys: Object.keys(spreadRec), order, madeVals: made.map((m) => m.v), madeInst: made.every((m) => m instanceof BoxW32), singleRet, objRet };',
      '}',
      'class BoxW32 { constructor(v) { this.v = v; } }',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w32r4.js' : 'index-w32r4.js';
      const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      const data = res.byRole[role]!;
      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: data } : { chunkCopyBlocksMain: data }),
      });

      const symKey = Symbol.for('sjcad.knowledge.hydrators');
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        (globalThis as Record<symbol, unknown>)[symKey] = {};
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refRun = new Function(`${src}\nreturn runW32;`)() as (
          a: unknown,
          b: unknown,
          sym: symbol,
          customStr: (x: unknown) => string,
        ) => unknown;
        const optRun = new Function(`${opt}\nreturn runW32;`)() as (
          a: unknown,
          b: unknown,
          sym: symbol,
          customStr: (x: unknown) => string,
        ) => unknown;
        (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]![secKey]!(data);
        const testSym = Symbol('w32');
        const customStr = (x: unknown): string => `CUSTOM(${String(x)})`;
        for (const [a, b] of [
          [42, null],
          [-0, undefined],
          [Number.NaN, { toString: () => 'objStr' }],
        ] as const) {
          expect(optRun(a, b, testSym, customStr)).toEqual(refRun(a, b, testSym, customStr));
        }
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }
  });

  it('W31/W32 Option 1 Two-Tier shop-catalogs Role-Split enforces main <= 650 KB, worker <= 1,150 KB, 0 unclassified keys, and exact union coverage', () => {
    expect(SHOP_CATALOG_MAIN_URL).toBe('/knowledge/shop-catalogs-main-v1.json');
    expect(SHOP_CATALOG_WORKER_URL).toBe('/knowledge/shop-catalogs-worker-v1.json');
    const rawCatalog = JSON.parse(readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8')) as Record<string, unknown>;
    const split = splitShopCatalogsByRole(rawCatalog);

    const allKeys = Object.keys(rawCatalog).sort();
    const mainKeys = Object.keys(split.main);
    const workerKeys = Object.keys(split.worker);
    const unionKeys = Array.from(new Set([...mainKeys, ...workerKeys])).sort();
    expect(unionKeys).toEqual(allKeys);

    // Every main-only key is absent from worker, and every worker-only key is absent from main
    for (const k of split.mainOnlyKeys) {
      expect(k in split.main).toBe(true);
      expect(k in split.worker).toBe(false);
    }
    for (const k of split.workerOnlyKeys) {
      expect(k in split.worker).toBe(true);
      expect(k in split.main).toBe(false);
    }
    for (const k of split.sharedKeys) {
      expect(k in split.main).toBe(true);
      expect(k in split.worker).toBe(true);
    }

    // Required hydrator sections present on each thread
    for (const reqMain of [
      'schemaVersion',
      'copyTable',
      'shortCopyTable',
      'tinyCopyTable',
      'chunkCopyBlocksMain',
      'uiSelectOptions',
      'shaderChunks',
      'uiIcons',
      'uiDraftPresets',
      'sjcadDocumentFilter',
      'parameterUnitDefinitions',
      'sketchGlyphs',
    ]) {
      expect(reqMain in split.main, `Missing main catalog section ${reqMain}`).toBe(true);
    }
    for (const reqWorker of [
      'schemaVersion',
      'copyTable',
      'shortCopyTable',
      'tinyCopyTable',
      'chunkCopyBlocksWorker',
      'workerPresets',
      'camDialects',
      'camTools',
      'sketchGlyphs',
      'parameterUnitDefinitions',
      'highspeedMachineDynamicsPresets',
      'highspeedMaterialKienzlePresets',
      'endmillSubstrateProperties',
      'highspeedFrfDisclaimer',
      'springWireMaterialCatalog',
      'bellevilleMaterialCatalog',
      'zipperGaugeReferenceCatalog',
    ]) {
      expect(reqWorker in split.worker, `Missing worker catalog section ${reqWorker}`).toBe(true);
    }
    for (const stub of SHOP_CATALOG_LEAF_STUBS) {
      expect(stub.sectionKey in split.worker, `Missing leaf stub ${stub.sectionKey} in worker`).toBe(true);
    }
    for (const spec of W15_STATIC_TABLE_SPECS) {
      if (spec.suffix.startsWith('/packages/app/')) {
        expect(spec.sectionKey in split.main, `Missing app W15 spec ${spec.sectionKey} in main`).toBe(true);
      } else {
        expect(spec.sectionKey in split.worker, `Missing domain W15 spec ${spec.sectionKey} in worker`).toBe(true);
      }
    }

    // Strict per-role byte ceilings
    const mainBytes = Buffer.byteLength(JSON.stringify(split.main), 'utf8');
    const workerBytes = Buffer.byteLength(JSON.stringify(split.worker), 'utf8');
    expect(mainBytes).toBeLessThanOrEqual(650_000);
    expect(workerBytes).toBeLessThanOrEqual(1_150_000);

    // Unclassified key guard throws immediately
    expect(() => splitShopCatalogsByRole({ ...rawCatalog, rogueUnclassifiedSection: 1 })).toThrow(
      /Unclassified shop-catalogs-v1\.json key/,
    );

    // When production dist/ exists, verify emitted runtime artifacts & absence of monolithic copy
    const distKnowledgeDir = path.resolve(REPO_ROOT, 'packages/app/dist/knowledge');
    if (existsSync(distKnowledgeDir)) {
      const distMainPath = path.join(distKnowledgeDir, 'shop-catalogs-main-v1.json');
      const distWorkerPath = path.join(distKnowledgeDir, 'shop-catalogs-worker-v1.json');
      const distMonoPath = path.join(distKnowledgeDir, 'shop-catalogs-v1.json');
      expect(existsSync(distMainPath)).toBe(true);
      expect(existsSync(distWorkerPath)).toBe(true);
      expect(existsSync(distMonoPath)).toBe(false);
      expect(readFileSync(distMainPath).byteLength).toBeLessThanOrEqual(650_000);
      expect(readFileSync(distWorkerPath).byteLength).toBeLessThanOrEqual(1_150_000);
    }
  });

  it('W33-R4 Option 2 Role-Pruned copyTable preserves exact array lengths, 0 empty-string derefs across {b,k,s,p,r} and live built __sjT/__sjS calls, and conservative fallback when r is absent', () => {
    const rawCatalog = JSON.parse(readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8')) as Record<string, unknown>;
    const split = splitShopCatalogsByRole(rawCatalog);

    const rawCopy = rawCatalog['copyTable'] as readonly string[];
    const rawShort = rawCatalog['shortCopyTable'] as readonly string[];
    const rawTiny = rawCatalog['tinyCopyTable'] as readonly string[];
    const rawAll = [...rawCopy, ...rawShort, ...rawTiny];

    // 1. Exact array-length invariance on both roles (baked __sjT/__sjS/__sjA indices stay 100% invariant)
    for (const [role, rolePack] of [
      ['main', split.main],
      ['worker', split.worker],
    ] as const) {
      const rc = rolePack['copyTable'] as readonly string[];
      const rs = rolePack['shortCopyTable'] as readonly string[];
      const rt = rolePack['tinyCopyTable'] as readonly string[];
      expect(rc.length, `${role} copyTable length invariant`).toBe(rawCopy.length);
      expect(rs.length, `${role} shortCopyTable length invariant`).toBe(rawShort.length);
      expect(rt.length, `${role} tinyCopyTable length invariant`).toBe(rawTiny.length);
      // Significant Option 2 blanking occurred
      const blankedCount =
        rc.filter((s) => s === '').length +
        rs.filter((s) => s === '').length +
        rt.filter((s) => s === '').length;
      expect(blankedCount, `${role} must blank unused cross-thread copyTable slots`).toBeGreaterThan(2000);

      // 2. Every flat index in chunkCopyBlocks.{b,k,s,p,r} resolves to an identical non-empty string
      const section = rolePack[role === 'main' ? 'chunkCopyBlocksMain' : 'chunkCopyBlocksWorker'] as ChunkCopyBlocksData;
      expect(Array.isArray(section.r), `${role} chunkCopyBlocks must emit Pass-1 direct refs r`).toBe(true);
      const roleAll = [...rc, ...rs, ...rt];
      const refIds = new Set<number>();
      for (const row of section.b) for (const id of row) if (id >= 0) refIds.add(id);
      for (const id of section.k) if (id >= 0) refIds.add(id);
      for (const row of section.s ?? []) for (const id of row) if (id >= 0) refIds.add(id);
      for (const id of section.p ?? []) if (id >= 0) refIds.add(id);
      for (const id of section.r ?? []) if (id >= 0) refIds.add(id);
      for (const id of refIds) {
        expect(roleAll[id], `${role} flat ref ${String(id)} matches canonical`).toBe(rawAll[id]);
        expect(roleAll[id]!.length, `${role} flat ref ${String(id)} non-empty`).toBeGreaterThan(0);
      }
    }

    // 3. Built dist/assets/{index,cad.worker}-*.js live unshadowed __sjT/__sjS call audit (0 empty-string derefs)
    const assetsDir = path.resolve(REPO_ROOT, 'packages/app/dist/assets');
    if (existsSync(assetsDir)) {
      const addShadow = (
        bn: ts.BindingName,
        base: ReadonlySet<string>,
        cur: Set<string> | null,
        watch: ReadonlySet<string>,
      ): Set<string> | null => {
        if (ts.isIdentifier(bn)) {
          if (watch.has(bn.text)) {
            const out = cur ?? new Set(base);
            out.add(bn.text);
            return out;
          }
          return cur;
        }
        let out = cur;
        for (const el of bn.elements) if (ts.isBindingElement(el)) out = addShadow(el.name, base, out, watch);
        return out;
      };
      for (const [role, fileRe, rolePack] of [
        ['main', /^index-.*\.js$/, split.main],
        ['worker', /^cad\.worker-.*\.js$/, split.worker],
      ] as const) {
        const assetName = readdirSync(assetsDir).find((f) => fileRe.test(f));
        if (assetName === undefined) continue;
        const code = readFileSync(path.join(assetsDir, assetName), 'utf8');
        const sf = ts.createSourceFile(assetName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
        const sjT = new Set<string>();
        const sjS = new Set<string>();
        for (const st of sf.statements) {
          if (ts.isVariableStatement(st)) {
            for (const d of st.declarationList.declarations) {
              if (ts.isIdentifier(d.name) && d.initializer !== undefined) {
                const txt = code.slice(d.initializer.getStart(sf), d.initializer.getEnd());
                if (txt.includes('globalThis.__sjT(')) sjT.add(d.name.text);
                if (txt.includes('globalThis.__sjS(')) sjS.add(d.name.text);
              }
            }
          }
        }
        const watch = new Set([...sjT, ...sjS]);
        const roleCopy = rolePack['copyTable'] as readonly string[];
        const roleShort = rolePack['shortCopyTable'] as readonly string[];
        const checkIdx = (expr: ts.Expression, isShort: boolean): void => {
          if (ts.isNumericLiteral(expr)) {
            const idx = Number(expr.text);
            const arr = isShort ? roleShort : roleCopy;
            const canonArr = isShort ? rawShort : rawCopy;
            expect(arr[idx], `${role} ${isShort ? '__sjS' : '__sjT'}(${String(idx)}) non-empty & exact`).toBe(
              canonArr[idx],
            );
            expect(arr[idx]!.length).toBeGreaterThan(0);
          } else if (ts.isParenthesizedExpression(expr)) {
            checkIdx(expr.expression, isShort);
          } else if (ts.isConditionalExpression(expr)) {
            checkIdx(expr.whenTrue, isShort);
            checkIdx(expr.whenFalse, isShort);
          }
        };
        const walk = (n: ts.Node, shad: ReadonlySet<string>): void => {
          let ns = shad;
          if (ts.isFunctionLike(n)) {
            let a: Set<string> | null = null;
            for (const p of n.parameters) a = addShadow(p.name, shad, a, watch);
            if ((ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n)) && n.name && watch.has(n.name.text)) {
              a ??= new Set(shad);
              a.add(n.name.text);
            }
            if (a !== null) ns = a;
          } else if (ts.isCatchClause(n) && n.variableDeclaration !== undefined) {
            const a = addShadow(n.variableDeclaration.name, shad, null, watch);
            if (a !== null) ns = a;
          } else if (ts.isBlock(n) || ts.isCaseClause(n) || ts.isDefaultClause(n)) {
            let a: Set<string> | null = null;
            for (const st of n.statements) {
              if (ts.isVariableStatement(st)) {
                for (const d of st.declarationList.declarations) a = addShadow(d.name, shad, a, watch);
              } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name && watch.has(st.name.text)) {
                a ??= new Set(shad);
                a.add(st.name.text);
              }
            }
            if (a !== null) ns = a;
          } else if (
            (ts.isForStatement(n) || ts.isForInStatement(n) || ts.isForOfStatement(n)) &&
            n.initializer !== undefined &&
            ts.isVariableDeclarationList(n.initializer)
          ) {
            let a: Set<string> | null = null;
            for (const d of n.initializer.declarations) a = addShadow(d.name, shad, a, watch);
            if (a !== null) ns = a;
          }
          if (ts.isCallExpression(n) && n.arguments.length >= 1) {
            if (ts.isIdentifier(n.expression) && !ns.has(n.expression.text) && watch.has(n.expression.text)) {
              checkIdx(n.arguments[0]!, sjS.has(n.expression.text));
            }
          }
          ts.forEachChild(n, (c) => walk(c, ns));
        };
        walk(sf, new Set());
      }
    }

    // 4. Synthetic fixture verifying both exact r-present pruning AND conservative r-absent fallback
    const synthBase = {
      schemaVersion: 1,
      copyTable: ['main_only_str_00', 'worker_only_str_1', 'shared_str_both_2', 'direct_main_ref_3', 'unblocked_dead_4'],
      shortCopyTable: ['mShort0', 'wShort1'],
      tinyCopyTable: ['tiny'],
      chunkCopyBlocksMain: { b: [[0, 2]], k: [5], o: [3], r: [3] },
      chunkCopyBlocksWorker: { b: [[1, 2]], k: [6], r: [] },
    };
    const exactSplit = splitShopCatalogsByRole(synthBase);
    expect(exactSplit.main['copyTable']).toEqual(['main_only_str_00', '', 'shared_str_both_2', 'direct_main_ref_3', '']);
    expect(exactSplit.main['shortCopyTable']).toEqual(['mShort0', '']);
    expect(exactSplit.main['tinyCopyTable']).toEqual(['']);
    expect(exactSplit.worker['copyTable']).toEqual(['', 'worker_only_str_1', 'shared_str_both_2', '', '']);
    expect(exactSplit.worker['shortCopyTable']).toEqual(['', 'wShort1']);
    expect(exactSplit.worker['tinyCopyTable']).toEqual(['']);

    // Without `r`, conservative fallback keeps oInts (3) and unblocked (4, 7) on both threads while still blanking exclusive other-role slots
    const legacySplit = splitShopCatalogsByRole({
      ...synthBase,
      chunkCopyBlocksMain: { b: [[0, 2]], k: [5], o: [3] },
      chunkCopyBlocksWorker: { b: [[1, 2]], k: [6] },
    });
    expect(legacySplit.main['copyTable']).toEqual(['main_only_str_00', '', 'shared_str_both_2', 'direct_main_ref_3', 'unblocked_dead_4']);
    expect(legacySplit.worker['copyTable']).toEqual(['', 'worker_only_str_1', 'shared_str_both_2', 'direct_main_ref_3', 'unblocked_dead_4']);
    expect(legacySplit.main['tinyCopyTable']).toEqual(['tiny']);
    expect(legacySplit.worker['tinyCopyTable']).toEqual(['tiny']);
  });

  it('W33-R4 lossless AST passes preserve pre-wrapped cursor/callable factories, outerSub tail, Math.PI constants, single-return object arrows, and 1-dynamic mixed object packing', () => {
    const src = [
      'function runW33(flag, dynVal, deg, rad) {',
      '  const header = "horology-stage0a-header";',
      '  const footer = "horology-stage0a-footer";',
      '  const staticArr = ["alpha-item", "beta-item", "gamma-item"];',
      '  const singleDynObj = { kind: "line", closed: true, version: 2, payload: dynVal };',
      '  let branchMsg = "default-branch-message";',
      '  let branchObj = null;',
      '  if (flag) {',
      '    const a = "branch-true-label-one";',
      '    const b = "branch-true-label-two";',
      '    branchMsg = `${a}:${dynVal}:${b}`;',
      '    branchObj = { status: "active-flag", mode: "strict-check", tag: dynVal };',
      '  } else {',
      '    const c = "branch-false-label-one";',
      '    const d = "branch-false-label-two";',
      '    branchMsg = `${c}|${dynVal}|${d}`;',
      '    branchObj = { status: "inactive-flag", mode: "relaxed-check", tag: dynVal };',
      '  }',
      '  const angles = [',
      '    deg * (Math.PI / 180), deg * (Math.PI / 180), deg * (Math.PI / 180), deg * (Math.PI / 180),',
      '    deg * (Math.PI / 180), deg * (Math.PI / 180), deg * (Math.PI / 180), deg * (Math.PI / 180),',
      '    rad * (180 / Math.PI), rad * (180 / Math.PI), rad * (180 / Math.PI), rad * (180 / Math.PI),',
      '    rad * (180 / Math.PI), rad * (180 / Math.PI), rad * (180 / Math.PI), rad * (180 / Math.PI),',
      '    (2 * Math.PI) + (Math.PI / 2), (2 * Math.PI) + (Math.PI / 2), (2 * Math.PI) + (Math.PI / 2),',
      '    (2 * Math.PI) + (Math.PI / 2), (2 * Math.PI) + (Math.PI / 2), (2 * Math.PI) + (Math.PI / 2),',
      '  ];',
      '  const mkPair = (k) => { return { k, label: "pair-label-text" }; };',
      '  const reusedTmpl = (x) => `reused-prefix-${x}-reused-suffix`;',
      '  return {',
      '    header,',
      '    footer,',
      '    isArr: Array.isArray(staticArr),',
      '    staticArr,',
      '    singleDynObj,',
      '    keys: Object.keys(singleDynObj),',
      '    branchMsg,',
      '    branchObj,',
      '    reused: [reusedTmpl(1), reusedTmpl(2)],',
      '    pair: mkPair(dynVal),',
      '    angles,',
      '  };',
      '}',
    ].join('\n');
    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-w33r4.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const workerData = res.byRole.worker!;
    expect(workerData.f).toBeDefined();
    expect(workerData.s?.length ?? 0).toBeGreaterThan(workerData.c ?? 0);
    const opt = optimizeChunkWithCopyBlocks('cad.worker-w33r4.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: workerData,
    });
    expect(opt).toContain('a.at(-1)()');
    expect(opt).toContain('g=>_e(z,g)');
    expect(opt).toContain('_.c(k)');
    expect(opt).toContain('_.d(x)');

    const symKey = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
    try {
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      const refRun = new Function(`${src}\nreturn runW33;`)() as (...args: unknown[]) => unknown;
      const optRun = new Function(`${opt}\nreturn runW33;`)() as (...args: unknown[]) => unknown;
      (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksWorker']!(
        workerData,
      );
      for (const flag of [true, false]) {
        expect(optRun(flag, 42, 37.5, 1.25)).toEqual(refRun(flag, 42, 37.5, 1.25));
      }
    } finally {
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
      (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
    }
  });

  it('never shadows outer $_ or $p helpers when all 54 single-char identifiers and _p are occupied inside a wrapped function', () => {
    const singleChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$'.split('');
    const decls = [
      ...singleChars.map((ch, idx) => `  let ${ch} = ${String(idx)};`),
      '  let _p = 54;',
    ].join('\n');
    const sumExpr = [...singleChars, '_p'].join(' + ');
    const src = [
      'function $_(x) { return `outer-dollar-underscore:${x}`; }',
      'function $p(x) { return `outer-dollar-p:${x}`; }',
      'function crowdedBackplot(input) {',
      decls,
      '  const msg1 = "Chronograph column-wheel backplot verification header alpha";',
      '  const msg2 = "Chronograph column-wheel backplot verification header beta";',
      '  const msg3 = "Chronograph column-wheel backplot verification header gamma";',
      '  const msg4 = "Chronograph column-wheel backplot verification header delta";',
      '  const msg5 = "Chronograph column-wheel backplot verification header epsilon";',
      '  let branchNote = "Chronograph fallback branch verification message off-path";',
      '  if (input) {',
      '    branchNote = "Chronograph active branch verification message on-path";',
      '  }',
      '  const repeated = input ? msg1 : msg2;',
      '  return {',
      '    sum: ' + sumExpr + ',',
      '    fromOuterV: $_(input),',
      '    fromOuterP: $p(input),',
      '    branchNote,',
      '    repeated,',
      '    msgs: [msg1, msg2, msg3, msg4, msg5, msg1],',
      '  };',
      '}',
      'export { crowdedBackplot };',
    ].join('\n');
    const res = collectUnifiedChunkCopyBlocks(
      [{ fileName: 'cad.worker-vname-hygiene.js', code: src, role: 'worker' }],
      { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
    );
    const workerData = res.byRole.worker!;
    const opt = optimizeChunkWithCopyBlocks('cad.worker-vname-hygiene.js', src, 'worker', {
      copyTable: res.copyTable,
      shortCopyTable: res.shortCopyTable,
      tinyCopyTable: res.tinyCopyTable,
      chunkCopyBlocksWorker: workerData,
    });
    expect(opt).toContain('$_1');
    expect(opt).toContain('$p1');
    expect(opt).not.toMatch(/[,(]\$_[,)]/);
    expect(opt).not.toMatch(/[,(]\$p[,)]|let \$p\s*=/);

    const symKey = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
    const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
    const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
    try {
      (globalThis as Record<symbol, unknown>)[symKey] = {};
      (globalThis as Record<string, unknown>)['__sjA'] = [
        ...res.copyTable,
        ...res.shortCopyTable,
        ...res.tinyCopyTable,
      ];
      const stripExport = (code: string) => code.replace(/export\s*\{[^}]*\};?/g, '');
      const refRun = new Function(`${stripExport(src)}\nreturn crowdedBackplot;`)() as (v: string) => unknown;
      const optRun = new Function(`${stripExport(opt)}\nreturn crowdedBackplot;`)() as (v: string) => unknown;
      (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]!['chunkCopyBlocksWorker']!(
        workerData,
      );
      for (const sample of ['haas-ngc', '']) {
        expect(optRun(sample)).toEqual(refRun(sample));
      }
    } finally {
      (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
      (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
    }
  });

  it('W34-R4 lossless AST passes preserve zero-JSON cursor prop-read, multi-segment chain-read, optional-chain tail opt-read, tern/qq/eq-prim, object-literal method names, and TOFIXED/TRIM/LEN aliases across edge cases', () => {
    const src = [
      'function runW34(obj, maybeObj, flag, val, strVal, arrVal) {',
      '  const singleRead = obj.primaryMetric;',
      '  const deepRead = obj.outerSection.innerProfile.leafValue;',
      '  const optTail = maybeObj?.optionalLeaf;',
      '  const optMidSafe = maybeObj?.nestedMid.afterMid;',
      '  const optDeepSafe = maybeObj?.nestedMid.afterMid.length === 0;',
      '  const optTrimSafe = maybeObj?.optionalLeaf.trim();',
      '  const ternStr = flag ? "PASS_STATUS" : "FAIL_STATUS";',
      '  const ternNum = flag ? 12.5 : -3.25;',
      '  const qqStr = val ?? "default_label";',
      '  const qqNum = val ?? 42;',
      '  const eqMatch = strVal === "alpha_token";',
      '  const neqNested = obj.primaryMetric !== "beta_token";',
      '  const eqTypeof = typeof strVal === "string" && typeof val !== "undefined";',
      '  const isNanEq = val === 10;',
      '  const fmt0 = [1.234, 2.345, 3.456, 4.567, 5.678, 6.789].map((x) => x.toFixed(0));',
      '  const fmt2 = [1.234, 2.345, 3.456, 4.567, 5.678, 6.789].map((x) => x.toFixed(2));',
      '  const fmt3 = [1.234, 2.345, 3.456, 4.567, 5.678, 6.789].map((x) => x.toFixed(3));',
      '  const trimmed = [strVal.trim(), "  a  ".trim(), " b ".trim(), " c ".trim(), " d ".trim(), " e ".trim()];',
      '  const emptyChecks = [',
      '    arrVal.length === 0, arrVal.length !== 0, arrVal.length > 0,',
      '    strVal.length === 0, strVal.length !== 0, strVal.length > 0,',
      '    fmt0.length === 0, fmt2.length !== 0, fmt3.length > 0,',
      '    trimmed.length === 0, trimmed.length !== 0, trimmed.length > 0,',
      '    obj.primaryMetric.length === 0, obj.primaryMetric.length !== 0, obj.primaryMetric.length > 0,',
      '  ];',
      '  const litWithMethod = {',
      '    computeSummary(extra) {',
      '      return `${this.tag}:${extra}:${obj.primaryMetric}`;',
      '    },',
      '    tag: "lit_tag",',
      '  };',
      '  return {',
      '    singleRead,',
      '    deepRead,',
      '    optTail,',
      '    optMidSafe,',
      '    optDeepSafe,',
      '    optTrimSafe,',
      '    ternStr,',
      '    ternNum,',
      '    qqStr,',
      '    qqNum,',
      '    eqMatch,',
      '    neqNested,',
      '    eqTypeof,',
      '    isNanEq,',
      '    fmt0,',
      '    fmt2,',
      '    fmt3,',
      '    trimmed,',
      '    emptyChecks,',
      '    methodOut: litWithMethod.computeSummary(flag ? "T" : "F"),',
      '    clsLeading: new W34LeadingClass(obj.primaryMetric, obj.secondaryMetric).resetAndRead(flag),',
      '    nonSeqFallback: flag ? obj.primaryMetric : obj.secondaryMetric,',
      '  };',
      '}',
      'class W34LeadingClass {',
      '  constructor(a, b) { this.primaryMetric = a; this.secondaryMetric = b; }',
      '  resetAndRead(flag) {this.primaryMetric || (this.primaryMetric = "reset_val"); return flag ? this.primaryMetric : this.secondaryMetric;}',
      '}',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w34r4.js' : 'index-w34r4.js';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      const packData = (role === 'worker' ? res.byRole.worker : res.byRole.main)!;
      expect(packData.f).toBeDefined();
      expect(packData.f!.length).toBe(12);
      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: packData } : { chunkCopyBlocksMain: packData }),
      });
      // Confirm zero-JSON cursor prop-read dispatch and extended pre-wrapped callable builders emitted
      expect(opt).toContain('typeof k=="string"?v[0][k]:k(...v)');

      const symKey = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        (globalThis as Record<symbol, unknown>)[symKey] = {};
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refRun = new Function(`${src}\nreturn runW34;`)() as (...args: unknown[]) => unknown;
        const optRun = new Function(`${opt}\nreturn runW34;`)() as (...args: unknown[]) => unknown;
        const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
        (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]![secKey]!(packData);

        const baseObj = {
          primaryMetric: 'alpha_token',
          secondaryMetric: 'beta_token',
          outerSection: { innerProfile: { leafValue: 99.5 } },
        };
        const cases: readonly unknown[][] = [
          [baseObj, null, true, null, 'alpha_token', []],
          [baseObj, undefined, false, undefined, '', [1, 2]],
          [baseObj, { optionalLeaf: '  leaf  ', nestedMid: { afterMid: '' } }, true, 0, '  hello  ', [1]],
          [baseObj, { optionalLeaf: 'x', nestedMid: { afterMid: 'abc' } }, false, '', 'other', []],
          [baseObj, null, false, false, 'beta_token', [1, 2, 3]],
          [baseObj, null, true, Number.NaN, 'alpha_token', []],
          [baseObj, null, true, 10, 'alpha_token', [0]],
        ];
        for (const args of cases) {
          expect(optRun(...args)).toEqual(refRun(...args));
        }
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }
  });

  it('preserves exact runtime semantics across W35-R4 method-call, prop-write, fused prop-eq/prop-qq, chain-method, composable aliases, and top-level canonicalization', () => {
    const src = [
      'function runW35(obj, list, mapObj, flag) {',
      '  const target = { statusLabel: "init", activeFlag: false, retryCount: 0, nullableVal: null, nested: { computePair(a, b) { return this.scaleFactor * (a + b); }, resetCode() { return this.codeValue; }, scaleFactor: 3, codeValue: "OK" } };',
      '  if (flag) target.statusLabel = "updated_ok";',
      '  target.activeFlag = true;',
      '  target.retryCount = obj.retryCount ?? 0;',
      '  const isReady = target.activeFlag === true && target.nullableVal === null && obj.statusLabel !== "bad_state";',
      '  const fallbackVal = obj.nullableVal ?? null;',
      '  const fallbackBool = obj.optionalFlag ?? false;',
      '  const fallbackStr = obj.missingName ?? "default_name";',
      '  const methodWithArgs = obj.formatRecord("pre", 42);',
      '  const methodZeroArgs = obj.snapshotValue();',
      '  const chainedWithArgs = target.nested.computePair(4, 5);',
      '  const chainedZeroArgs = target.nested.resetCode();',
      '  const dynamicWrite = (target.dynamicSlot = methodWithArgs + ":" + methodZeroArgs);',
      '  const spreadArgs = ["a", "b"];',
      '  const spreadCall = obj.joinTokens(...spreadArgs);',
      '  const out = [];',
      '  for (let i = 0; i < 26; i++) {',
      '    out.push(i);',
      '  }',
      '  const mapChecks = [];',
      '  for (let i = 0; i < 6; i++) {',
      '    mapObj.set("k" + i, i * 2);',
      '    if (mapObj.has("k" + i)) mapChecks.push(mapObj.get("k" + i));',
      '  }',
      '  const joined = [list.join(","), list.join("-"), list.join(":"), list.join("|"), list.join("/")];',
      '  const mapped = [list.map((x) => x + 1), list.map((x) => x + 2), list.map((x) => x + 3), list.map((x) => x + 4), list.map((x) => x + 5)];',
      '  const sorted = [...list].sort((a, b) => a - b);',
      '  const lenChecks = out.length + mapChecks.length + joined.length + mapped.length + sorted.length;',
      '  return { statusLabel: target.statusLabel, activeFlag: target.activeFlag, retryCount: target.retryCount, nullableVal: target.nullableVal, dynamicSlot: target.dynamicSlot, isReady, fallbackVal, fallbackBool, fallbackStr, methodWithArgs, methodZeroArgs, chainedWithArgs, chainedZeroArgs, dynamicWrite, spreadCall, outLen: out.length, mapChecks, joined, mapped, sorted, lenChecks };',
      '}',
      'class W35HotGuard {',
      '  raycast(raycaster, intersects) {',
      '    if (this.statusLabel === "hit") intersects.push(raycaster.distanceValue);',
      '    return intersects.length;',
      '  }',
      '}',
    ].join('\n');

    for (const role of ['worker', 'main'] as const) {
      const fileName = role === 'worker' ? 'cad.worker-w35r4.js' : 'index-w35r4.js';
      const res = collectUnifiedChunkCopyBlocks(
        [{ fileName, code: src, role }],
        { copyTable: [], shortCopyTable: [], tinyCopyTable: [] },
      );
      const packData = (role === 'worker' ? res.byRole.worker : res.byRole.main)!;
      expect(packData.f).toBeDefined();
      expect(packData.f!.length).toBe(12);
      expect(packData.g).toBeDefined();
      expect(packData.g!.length).toBe(9);
      const opt = optimizeChunkWithCopyBlocks(fileName, src, role, {
        copyTable: res.copyTable,
        shortCopyTable: res.shortCopyTable,
        tinyCopyTable: res.tinyCopyTable,
        ...(role === 'worker' ? { chunkCopyBlocksWorker: packData } : { chunkCopyBlocksMain: packData }),
      });
      if (role === 'main') {
        const raycastIdx = opt.indexOf('raycast(');
        expect(raycastIdx).toBeGreaterThan(-1);
        const raycastSlice = opt.slice(raycastIdx, raycastIdx + 120);
        expect(raycastSlice).not.toMatch(/\b(?:_B|_b|_K|_P)\[|_i\(/);
      }
      const symKey = Symbol.for(KNOWLEDGE_HYDRATOR_SYMBOL_KEY);
      const prevReg = (globalThis as Record<symbol, unknown>)[symKey];
      const prevAll = (globalThis as Record<string, unknown>)['__sjA'];
      try {
        (globalThis as Record<symbol, unknown>)[symKey] = {};
        (globalThis as Record<string, unknown>)['__sjA'] = [
          ...res.copyTable,
          ...res.shortCopyTable,
          ...res.tinyCopyTable,
        ];
        const refRun = new Function(`${src}\nreturn { runW35, W35HotGuard };`)() as {
          runW35: (...args: unknown[]) => unknown;
          W35HotGuard: new () => { statusLabel?: string; raycast: (r: { distanceValue: number }, i: number[]) => number };
        };
        const optRun = new Function(`${opt}\nreturn { runW35, W35HotGuard };`)() as {
          runW35: (...args: unknown[]) => unknown;
          W35HotGuard: new () => { statusLabel?: string; raycast: (r: { distanceValue: number }, i: number[]) => number };
        };
        const secKey = role === 'worker' ? 'chunkCopyBlocksWorker' : 'chunkCopyBlocksMain';
        (globalThis as Record<symbol, Record<string, (d: unknown) => void>>)[symKey]![secKey]!(packData);

        const mkObj = (overrides: Record<string, unknown>) => ({
          tagPrefix: 'T',
          retryCount: undefined as number | undefined,
          statusLabel: 'ok_state',
          nullableVal: undefined as string | null | undefined,
          optionalFlag: undefined as boolean | undefined,
          missingName: undefined as string | undefined,
          formatRecord(p: string, n: number) {
            return `${this.tagPrefix}:${p}:${String(n)}`;
          },
          snapshotValue() {
            return `${this.tagPrefix}:snap`;
          },
          joinTokens(...parts: string[]) {
            return `${this.tagPrefix}:${parts.join('+')}`;
          },
          ...overrides,
        });
        for (const flag of [true, false]) {
          const oRef = mkObj(flag ? { retryCount: 7, nullableVal: 'present', optionalFlag: true } : {});
          const oOpt = mkObj(flag ? { retryCount: 7, nullableVal: 'present', optionalFlag: true } : {});
          expect(optRun.runW35(oOpt, [3, 1, 2], new Map<string, number>(), flag)).toEqual(
            refRun.runW35(oRef, [3, 1, 2], new Map<string, number>(), flag),
          );
        }
        const gRef = new refRun.W35HotGuard();
        const gOpt = new optRun.W35HotGuard();
        gRef.statusLabel = 'hit';
        gOpt.statusLabel = 'hit';
        expect(gOpt.raycast({ distanceValue: 12.5 }, [])).toBe(gRef.raycast({ distanceValue: 12.5 }, []));
      } finally {
        (globalThis as Record<symbol, unknown>)[symKey] = prevReg;
        (globalThis as Record<string, unknown>)['__sjA'] = prevAll;
      }
    }

    // Verify canonicalizeTopLevelIdentifiers preserves exports, shorthand properties, destructuring keys, and inner shadowing
    const topSrc = [
      'const longAlphaValue = 11;',
      'const longBetaHelper = (longAlphaValue) => ({ longAlphaValue, sum: longAlphaValue + longBetaConst });',
      'const longBetaConst = 7;',
      'export function runCanon(input) {',
      '  const { longAlphaValue: extracted } = { longAlphaValue };',
      '  return { longAlphaValue, extracted, nested: longBetaHelper(input) };',
      '}',
    ].join('\n');
    const canon = canonicalizeTopLevelIdentifiers('index-canon.js', topSrc, 1);
    expect(canon).not.toBe(topSrc);
    expect(canon).toContain('export function runCanon');
    const execTop = (code: string) =>
      new Function(`${code.replace('export function runCanon', 'function runCanon')}\nreturn runCanon;`)() as (
        n: number,
      ) => unknown;
    expect(execTop(canon)(5)).toEqual(execTop(topSrc)(5));
  });
});
