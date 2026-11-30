import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  KNOWLEDGE_HYDRATOR_SYMBOL_KEY,
  resolveKnowledgeStubSource,
  rewriteStaticCopyStrings,
  SHOP_CATALOG_LEAF_STUBS,
} from '../knowledge-pack-vite-plugin.js';
import {
  DEFAULT_CNC_ENVELOPE_DATA,
  DEFAULT_MATERIAL_PRESETS_DATA,
  STARTER_SHOP_TOOL_LIBRARY_DATA,
} from '../../cam/src/library/tool-library-catalog-data.js';
import { SKETCH_GLYPH_TABLE_DATA } from '../../kernel/src/sketch/sketch-glyph-catalog-data.js';
import {
  CASTING_SHRINK_PRESETS_DATA,
  RESIN_PRINTER_CHORD_PRESETS_DATA,
} from '../../interchange/src/3d/shrink-catalog-data.js';
import {
  OWNER_HIDE_LIBRARY_DATA,
  OWNER_TANNERIES_DATA,
} from '../../leather/src/hide-catalog-data.js';
import { DEFAULT_KERF_PRESETS_DATA } from '../../interchange/src/2d/kerf-catalog-data.js';
import {
  PERFORATED_INVESTMENT_FLASKS_DATA,
  SETUP_SHEET_TEMPLATE_DATA,
} from '../../interchange/src/3d/setup-sheet-template-data.js';

const SHOP_CATALOG_JSON_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/knowledge/shop-catalogs-v1.json',
);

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
  };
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
  };
  readonly uiSelectOptions: Readonly<Record<string, readonly { readonly value: string; readonly label: string }[]>>;
  readonly copyTable: readonly string[];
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
}

describe('Wave 12 Stage 0 W12-R5a shop-catalogs-v1.json parity & hydration', () => {
  const rawJson = readFileSync(SHOP_CATALOG_JSON_PATH, 'utf8');
  const pack = JSON.parse(rawJson) as ShopCatalogPack;

  it('matches all 6 canonical Node *-catalog-data.ts leaves 1:1 with zero missing/NaN entries', () => {
    validateShopCatalogPackParity(pack);

    expect(pack.camTools.defaultCncEnvelope).toEqual(DEFAULT_CNC_ENVELOPE_DATA);
    expect(pack.camTools.defaultMaterialPresets).toEqual(DEFAULT_MATERIAL_PRESETS_DATA);
    expect(pack.camTools.starterShopToolLibrary).toEqual(STARTER_SHOP_TOOL_LIBRARY_DATA);
    expect(pack.sketchGlyphs).toEqual(SKETCH_GLYPH_TABLE_DATA);
    expect(pack.shrinkPresets.resinPrinterChordPresets).toEqual(RESIN_PRINTER_CHORD_PRESETS_DATA);
    expect(pack.shrinkPresets.castingShrinkPresets).toEqual(CASTING_SHRINK_PRESETS_DATA);
    expect(pack.hideLibrary.ownerTanneries).toEqual(OWNER_TANNERIES_DATA);
    expect(
      pack.hideLibrary.ownerHideLibrary.map((h) => ({
        ...h,
        stretchAlongBackbonePct: h.stretchAlongBackbonePct ?? undefined,
        stretchAcrossBackbonePct: h.stretchAcrossBackbonePct ?? undefined,
        wetMoldingStretchLimitPct: h.wetMoldingStretchLimitPct ?? undefined,
      })),
    ).toEqual(OWNER_HIDE_LIBRARY_DATA);
    expect(pack.kerfLibrary.defaultKerfPresets).toEqual(DEFAULT_KERF_PRESETS_DATA);
    expect(pack.setupSheetTemplates.perforatedInvestmentFlasks).toEqual(
      PERFORATED_INVESTMENT_FLASKS_DATA,
    );
    expect(pack.setupSheetTemplates.templates).toEqual(SETUP_SHEET_TEMPLATE_DATA);
  });

  it('intercepts all 6 *-catalog-data.ts leaves in knowledgePackVitePlugin and hydrates empty stores identically', () => {
    expect(SHOP_CATALOG_LEAF_STUBS).toHaveLength(6);
    expect(resolveKnowledgeStubSource('/repo/packages/cam/src/library/tool-library.ts')).toBeNull();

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

        // Execute the stub module in isolation by converting `export const X = ...` into a returned map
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

  it('fails loudly if any catalog ID is missing or contains a NaN/Infinity numeric field (negative trap)', () => {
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
  });

  it('validates workerPresets, uiSelectOptions, copyTable, and rewriteStaticCopyStrings safety invariants', () => {
    expect(pack.workerPresets.hg2XcafRows).toHaveLength(10);
    expect(Object.keys(pack.uiSelectOptions).length).toBeGreaterThanOrEqual(45);
    for (const [k, items] of Object.entries(pack.uiSelectOptions)) {
      expect(items.length, `uiSelectOptions.${k} must be non-empty`).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.value.length).toBeGreaterThan(0);
        expect(item.label.length).toBeGreaterThan(0);
      }
    }
    expect(pack.copyTable.length).toBeGreaterThan(1000);
    expect(new Set(pack.copyTable).size).toBe(pack.copyTable.length);
    for (const s of pack.copyTable) {
      expect(typeof s).toBe('string');
      expect(s.length).toBeGreaterThanOrEqual(12);
    }

    // rewriteStaticCopyStrings must keep module-top-level constants, case labels, and object keys untouched.
    const map = new Map<string, number>([
      ['Top level string must stay inline', 0],
      ['Runtime body string gets replaced', 1],
    ]);
    const sample = `
const TOP = 'Top level string must stay inline';
function run(x) {
  switch (x) { case 'Runtime body string gets replaced': return 'Runtime body string gets replaced'; }
}`;
    const rewritten = rewriteStaticCopyStrings(sample, 'app', map);
    expect(rewritten.count).toBe(1);
    expect(rewritten.code).toContain("const TOP = 'Top level string must stay inline';");
    expect(rewritten.code).toContain("case 'Runtime body string gets replaced':");
    expect(rewritten.code).toContain('return __sjT(1);');
  });
});
