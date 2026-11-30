import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const SHOP_CATALOGS_JSON_PATH = resolve(__dirname, 'public/knowledge/shop-catalogs-v1.json');

export const KNOWLEDGE_HYDRATOR_SYMBOL_KEY = 'sjcad.knowledge.hydrators';

interface CatalogLeafStub {
  readonly suffix: string;
  readonly sectionKey: string;
  readonly code: string;
}

const REG_PREAMBLE = `const _r=(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={});`;

export const SHOP_CATALOG_LEAF_STUBS: readonly CatalogLeafStub[] = [
  {
    suffix: '/packages/cam/src/library/tool-library-catalog-data.ts',
    sectionKey: 'camTools',
    code: `${REG_PREAMBLE}
export const DEFAULT_CNC_ENVELOPE_DATA={};
export const DEFAULT_MATERIAL_PRESETS_DATA={};
export const STARTER_SHOP_TOOL_LIBRARY_DATA=[];
_r.camTools=(d)=>{
  Object.assign(DEFAULT_CNC_ENVELOPE_DATA,d.defaultCncEnvelope);
  Object.assign(DEFAULT_MATERIAL_PRESETS_DATA,d.defaultMaterialPresets);
  STARTER_SHOP_TOOL_LIBRARY_DATA.splice(0,STARTER_SHOP_TOOL_LIBRARY_DATA.length,...d.starterShopToolLibrary);
};`,
  },
  {
    suffix: '/packages/kernel/src/sketch/sketch-glyph-catalog-data.ts',
    sectionKey: 'sketchGlyphs',
    code: `${REG_PREAMBLE}
export const SKETCH_GLYPH_TABLE_DATA={};
_r.sketchGlyphs=(d)=>{
  Object.assign(SKETCH_GLYPH_TABLE_DATA,d);
};`,
  },
  {
    suffix: '/packages/interchange/src/3d/shrink-catalog-data.ts',
    sectionKey: 'shrinkPresets',
    code: `${REG_PREAMBLE}
export const RESIN_PRINTER_CHORD_PRESETS_DATA={};
export const CASTING_SHRINK_PRESETS_DATA={};
_r.shrinkPresets=(d)=>{
  Object.assign(RESIN_PRINTER_CHORD_PRESETS_DATA,d.resinPrinterChordPresets);
  Object.assign(CASTING_SHRINK_PRESETS_DATA,d.castingShrinkPresets);
};`,
  },
  {
    suffix: '/packages/leather/src/hide-catalog-data.ts',
    sectionKey: 'hideLibrary',
    code: `${REG_PREAMBLE}
export const OWNER_TANNERIES_DATA={};
export const OWNER_HIDE_LIBRARY_DATA=[];
_r.hideLibrary=(d)=>{
  Object.assign(OWNER_TANNERIES_DATA,d.ownerTanneries);
  OWNER_HIDE_LIBRARY_DATA.splice(0,OWNER_HIDE_LIBRARY_DATA.length,...d.ownerHideLibrary.map((h)=>({
    ...h,
    stretchAlongBackbonePct:h.stretchAlongBackbonePct??undefined,
    stretchAcrossBackbonePct:h.stretchAcrossBackbonePct??undefined,
    wetMoldingStretchLimitPct:h.wetMoldingStretchLimitPct??undefined,
  })));
};`,
  },
  {
    suffix: '/packages/interchange/src/2d/kerf-catalog-data.ts',
    sectionKey: 'kerfLibrary',
    code: `${REG_PREAMBLE}
export const DEFAULT_KERF_PRESETS_DATA=[];
_r.kerfLibrary=(d)=>{
  DEFAULT_KERF_PRESETS_DATA.splice(0,DEFAULT_KERF_PRESETS_DATA.length,...d.defaultKerfPresets);
};`,
  },
  {
    suffix: '/packages/interchange/src/3d/setup-sheet-template-data.ts',
    sectionKey: 'setupSheetTemplates',
    code: `${REG_PREAMBLE}
export const PERFORATED_INVESTMENT_FLASKS_DATA=[];
export const SETUP_SHEET_TEMPLATE_DATA={};
_r.setupSheetTemplates=(d)=>{
  PERFORATED_INVESTMENT_FLASKS_DATA.splice(0,PERFORATED_INVESTMENT_FLASKS_DATA.length,...d.perforatedInvestmentFlasks);
  Object.assign(SETUP_SHEET_TEMPLATE_DATA,d.templates);
};`,
  },
];

/**
 * Build-only empty hydration store stubs for Wave 12 `OR-17` (`W12-R5b`) `@sjcad/leather`
 * `*-catalog-data.ts` leaf modules. Hydrated at runtime from `/knowledge/leather-knowledge-v1.json`
 * via `hydrateLeatherKnowledgeCatalog()` so `0 B` of catalog data ships inside `dist/assets/*.js`.
 */
export const LEATHER_KNOWLEDGE_LEAF_STUBS: readonly CatalogLeafStub[] = [
  {
    suffix: '/packages/leather/src/materials/material-physics-catalog-data.ts',
    sectionKey: 'materialPhysics',
    code: `export const LEATHER_PHYSICS_CATALOG_DATA=[];
export const TECHNICAL_CORE_AND_LINER_CATALOG_DATA=[];
export const EDGE_FINISHING_COPY_DATA={};`,
  },
  {
    suffix: '/packages/leather/src/dfm/leather-dfm-catalog-data.ts',
    sectionKey: 'leatherDfm',
    code: `export const LEATHER_DFM_MESSAGES_DATA={};`,
  },
  {
    suffix: '/packages/leather/src/stitching/stitching-catalog-data.ts',
    sectionKey: 'stitching',
    code: `export const THREAD_CATALOG_DATA={};
export const LACE_CATALOG_DATA={};
export const NEEDLE_POINT_CATALOG_DATA={};
export const COBRA_CLASS_4_TIERS_DATA=[];
export const STITCH_LACE_DFM_MESSAGES_DATA={};`,
  },
  {
    suffix: '/packages/leather/src/patterns/belt-sizing-catalog-data.ts',
    sectionKey: 'beltSizing',
    code: `export const BELT_SPECIALTY_PRESETS_DATA={};
export const BELT_SIZE_ROWS_DATA={mens:[],womens:[],youth:[],"big-and-tall":[]};
export const BELT_SIZING_NOTES_DATA={};`,
  },
];

/**
 * Resolve a build-only empty hydration store stub for a static `*-catalog-data.ts` leaf module.
 */
export function resolveKnowledgeStubSource(id: string): string | null {
  const clean = id.replaceAll('\\', '/').split('?')[0] ?? '';
  for (const entry of SHOP_CATALOG_LEAF_STUBS) {
    if (clean.endsWith(entry.suffix)) {
      return entry.code;
    }
  }
  for (const entry of LEATHER_KNOWLEDGE_LEAF_STUBS) {
    if (clean.endsWith(entry.suffix)) {
      return entry.code;
    }
  }
  return null;
}

const VIRTUAL_COPY_HELPER_ID = '\0sjcad-copy-helper';
const APP_COPY_TARGET_RE =
  /\/packages\/app\/src\/(?:ui\/[^/]+|worker\/cad[.-](?:worker|client)|sketch\/[^/]+|persistence\/[^/]+|viewport\/[^/]+|main)\.ts$/;
const HEADLESS_ERROR_TARGET_RE =
  /\/packages\/(?:kernel|interchange|leather|horology|assembly|cam)\/src\/(?!precision\/|.*-catalog-data\.ts).*\.ts$/;

function isEligibleCopyString(val: string, mode: 'app' | 'headless-errors'): boolean {
  if (val.length < (mode === 'app' ? 12 : 16)) return false;
  if (!val.includes(' ')) return false;
  if (/^(?:https?:|data:|\/|#|\.|\[|[a-z]+\/[a-z])/.test(val)) return false;
  if (val.includes('[data-')) return false;
  // Never replace CSS class lists (lowercase hyphen/space tokens only)
  if (/^[a-z0-9_-]+(?: [a-z0-9_-]+)+$/.test(val)) return false;
  return true;
}

function skipJsCommentOrTemplate(code: string, i: number): number {
  const ch = code[i];
  if (ch === '/' && code[i + 1] === '/') {
    const nl = code.indexOf('\n', i + 2);
    return nl === -1 ? code.length : nl + 1;
  }
  if (ch === '/' && code[i + 1] === '*') {
    const end = code.indexOf('*/', i + 2);
    return end === -1 ? code.length : end + 2;
  }
  if (ch === '`') {
    let j = i + 1;
    let tplDepth = 0;
    while (j < code.length) {
      const c = code[j]!;
      if (c === '\\') {
        j += 2;
        continue;
      }
      if (c === '$' && code[j + 1] === '{') {
        tplDepth++;
        j += 2;
        continue;
      }
      if (c === '{' && tplDepth > 0) {
        tplDepth++;
        j++;
        continue;
      }
      if (c === '}' && tplDepth > 0) {
        tplDepth--;
        j++;
        continue;
      }
      if (c === '`' && tplDepth === 0) {
        return j + 1;
      }
      j++;
    }
    return code.length;
  }
  return -1;
}

function readPrevWord(code: string, idx: number): string {
  let j = idx - 1;
  while (j >= 0 && /\s/.test(code[j]!)) j--;
  let end = j + 1;
  while (j >= 0 && /[A-Za-z0-9_$]/.test(code[j]!)) j--;
  return code.slice(j + 1, end);
}

function nextNonSpaceChar(code: string, idx: number): string {
  let j = idx;
  while (j < code.length && /\s/.test(code[j]!)) j++;
  return code[j] ?? '';
}

function prevNonSpaceChar(code: string, idx: number): string {
  let j = idx - 1;
  while (j >= 0 && /\s/.test(code[j]!)) j--;
  return j >= 0 ? code[j]! : '';
}

/**
 * Scan transpiled JS code and replace eligible static copy string literals that appear inside
 * function/method bodies (for `mode === 'app'`) or inside `throw new <Error>(` calls (for
 * `mode === 'headless-errors'`) using `copyMap`, returning the rewritten code and matched strings.
 */
export function rewriteStaticCopyStrings(
  code: string,
  mode: 'app' | 'headless-errors',
  copyMap: ReadonlyMap<string, number>,
  collect?: Set<string>,
): { readonly code: string; readonly count: number } {
  const parts: string[] = [];
  let cursor = 0;
  let count = 0;
  const braceIsFnStack: boolean[] = [];
  let fnDepth = 0;

  let i = 0;
  const len = code.length;
  while (i < len) {
    const skipped = skipJsCommentOrTemplate(code, i);
    if (skipped !== -1) {
      i = skipped;
      continue;
    }
    const ch = code[i]!;
    if (ch === '{') {
      const prevCh = prevNonSpaceChar(code, i);
      const prevWord = readPrevWord(code, i);
      const isFnOpen =
        prevCh === ')' ||
        (prevCh === '>' && code.slice(Math.max(0, i - 4), i).includes('=>')) ||
        prevWord === 'try' ||
        prevWord === 'else' ||
        prevWord === 'finally' ||
        prevWord === 'do';
      const activeFn = fnDepth > 0 || isFnOpen;
      braceIsFnStack.push(activeFn);
      if (activeFn) fnDepth++;
      i++;
      continue;
    }
    if (ch === '}') {
      const wasFn = braceIsFnStack.pop();
      if (wasFn) fnDepth--;
      i++;
      continue;
    }
    // Skip regex literals cleanly when `/` follows an operator/punctuation/keyword
    if (ch === '/' && code[i + 1] !== '/' && code[i + 1] !== '*') {
      const prevCh = prevNonSpaceChar(code, i);
      const prevWord = readPrevWord(code, i);
      if (
        prevCh === '' ||
        '=(,[!:;&|?{}~^+-*%<>'.includes(prevCh) ||
        prevWord === 'return' ||
        prevWord === 'throw' ||
        prevWord === 'case' ||
        prevWord === 'typeof'
      ) {
        let j = i + 1;
        let inClass = false;
        let closed = false;
        while (j < len) {
          const rc = code[j]!;
          if (rc === '\\') {
            j += 2;
            continue;
          }
          if (rc === '\n' || rc === '\r') break;
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) {
            j++;
            while (j < len && /[a-z]/i.test(code[j]!)) j++;
            closed = true;
            break;
          }
          j++;
        }
        if (closed) {
          i = j;
          continue;
        }
      }
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let valid = true;
      while (j < len) {
        const sc = code[j]!;
        if (sc === '\\') {
          j += 2;
          continue;
        }
        if (sc === '\n' || sc === '\r') {
          valid = false;
          break;
        }
        if (sc === quote) {
          j++;
          break;
        }
        j++;
      }
      if (valid && j <= len && code[j - 1] === quote) {
        const rawLit = code.slice(i, j);
        const prevWord = readPrevWord(code, i);
        const nextCh = nextNonSpaceChar(code, j);
        const canReplacePos =
          prevWord !== 'case' &&
          prevWord !== 'from' &&
          prevWord !== 'import' &&
          prevWord !== 'export' &&
          nextCh !== ':';

        if (canReplacePos) {
          let isTarget = false;
          if (mode === 'app') {
            isTarget = fnDepth > 0;
          } else if (fnDepth > 0) {
            // Strictly inside post-INIT function bodies (throws, diagnostics, or long prose >= 26 chars).
            const before = code.slice(Math.max(0, i - 140), i);
            const rawLen = j - i - 2;
            isTarget =
              /throw\s+new\s+[A-Za-z0-9_$]*Error\s*\([\s\S]{0,60}$/.test(before) ||
              /(?:warnings|errors|notes|issues|diagnostics|findings)\.push\s*\(\s*$/.test(before) ||
              /(?:error|message|advisoryMessage|citationNote|reason|description|summary|label|title|detail|hint|remediation|note)\s*:\s*$/.test(
                before,
              ) ||
              (rawLen >= 26 && !/[<>]|ISO-10303|ENDSEC|HEADER|xmlns|G90|M30/.test(rawLit));
          }

          if (isTarget) {
            let decoded: string | null = null;
            try {
              decoded =
                quote === '"'
                  ? (JSON.parse(rawLit) as string)
                  : (JSON.parse(
                      `"${rawLit.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`,
                    ) as string);
            } catch {
              decoded = null;
            }
            if (decoded !== null && isEligibleCopyString(decoded, mode)) {
              if (collect !== undefined) {
                collect.add(decoded);
              }
              const idx = copyMap.get(decoded);
              if (idx !== undefined) {
                parts.push(code.slice(cursor, i), `__sjT(${String(idx)})`);
                cursor = j;
                count++;
              }
            }
          }
        }
      }
      i = j;
      continue;
    }
    i++;
  }

  if (count === 0) {
    return { code, count: 0 };
  }
  parts.push(code.slice(cursor));
  return { code: parts.join(''), count };
}

let cachedCopyMap: Map<string, number> | null = null;

function getCopyTableMap(): Map<string, number> {
  if (cachedCopyMap !== null) return cachedCopyMap;
  const pack = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as {
    readonly copyTable?: readonly string[];
  };
  const map = new Map<string, number>();
  if (Array.isArray(pack.copyTable)) {
    for (let i = 0; i < pack.copyTable.length; i += 1) {
      map.set(pack.copyTable[i]!, i);
    }
  }
  cachedCopyMap = map;
  return map;
}

/**
 * Vite build-only plugin pair (ADR 022 `W12-R5a`):
 *  1. `load` (`enforce: 'pre'`): swaps pure declarative `*-catalog-data.ts` leaves with tiny
 *     runtime hydration stores so `0 B` of static reference catalogs enter `dist/assets/*.js`.
 *  2. `transform` (post-TS): swaps committed static copy literals from `/knowledge/shop-catalogs-v1.json`
 *     (`copyTable`) into compact `globalThis.__sjT(i)` lookups hydrated before UI/worker execution.
 */
export function knowledgePackVitePlugin(): Plugin[] {
  return [
    {
      name: 'sjcad-knowledge-pack-vite-plugin',
      apply: 'build',
      enforce: 'pre',
      resolveId(id) {
        if (id === VIRTUAL_COPY_HELPER_ID) return VIRTUAL_COPY_HELPER_ID;
        return null;
      },
      load(id) {
        if (id === VIRTUAL_COPY_HELPER_ID) {
          return 'export const __sjT=(i)=>globalThis.__sjT(i);';
        }
        const stub = resolveKnowledgeStubSource(id);
        if (stub === null) {
          return null;
        }
        return {
          code: stub,
          moduleSideEffects: true,
        };
      },
    },
    {
      name: 'sjcad-knowledge-copy-table-plugin',
      apply: 'build',
      transform(code, id) {
        const clean = id.replaceAll('\\', '/').split('?')[0] ?? '';
        const mode = APP_COPY_TARGET_RE.test(clean)
          ? 'app'
          : HEADLESS_ERROR_TARGET_RE.test(clean)
            ? 'headless-errors'
            : null;
        if (mode === null) return null;
        const copyMap = getCopyTableMap();
        if (copyMap.size === 0) return null;
        const { code: nextCode, count } = rewriteStaticCopyStrings(code, mode, copyMap);
        if (count === 0) return null;
        return {
          code: `import{__sjT}from${JSON.stringify(VIRTUAL_COPY_HELPER_ID)};\n${nextCode}`,
          map: null,
        };
      },
    },
  ];
}
